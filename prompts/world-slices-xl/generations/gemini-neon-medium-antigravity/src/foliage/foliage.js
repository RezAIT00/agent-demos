import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  NUM_WEDGES,
  WEDGE_HALF_ANGLE,
  R_INNER_LOCAL,
  R_OUTER_LOCAL,
  localToPolar,
  worldToWedgeLocal,
  wedgeLocalToWorld,
} from '../core/coords.js';
import { hash2, hash3, createPRNG } from '../core/prng.js';
import { registerDeferredCSM } from '../core/textures.js';
import { getRenderedMeshHeight, getWaterLevel, getSurfaceBiome } from '../terrain/heightfield.js';

// ---------------------------------------------------------------------------
// Constants & State
// ---------------------------------------------------------------------------

const CELL_SIZE = 180; // ~180 m x 180 m spatial cells per wedge
const LOD0_MAX = 135;
const LOD1_MIN = 100;
const LOD1_MAX = 695;
const LOD2_MIN = 605;
const LOD2_MAX = 5200;

export const SPECIES_LIST = [
  'pine_cedar',
  'sakura',
  'bamboo',
  'date_palm',
  'rainforest_broadleaf',
  'rainforest_palm',
  'cypress',
  'acacia',
  'juniper',
  'lupin',
  'spinifex',
  'rice_shoot',
  'shrub',
];

const _floraQueue = Array.from({ length: NUM_WEDGES }, () => []);
const _grassZones = Array.from({ length: NUM_WEDGES }, () => []);
const _petalStreams = Array.from({ length: NUM_WEDGES }, () => []);

let _wedgeGroups = null;
let _initialized = false;

// Per-wedge spatial cell meshes: _wedgeCells[wedgeIdx] = [{ cx, cz, center, radius, boundsBox, meshes: [{ lod, mesh }] }]
const _wedgeCells = Array.from({ length: NUM_WEDGES }, () => []);
// Per-wedge concentric grass rings: _wedgeGrassRings[wedgeIdx] = [{ mesh, rMin, rMax, cellStep, maxCount, seed }]
const _wedgeGrassRings = Array.from({ length: NUM_WEDGES }, () => []);
// Petal stream meshes
const _petalMeshes = [];

// Shared shader uniforms (pure function of t and camera)
const _sharedUniforms = {
  uTime: { value: 0 },
  uMainCamWorldPos: { value: new THREE.Vector3(0, 1500, 4000) },
};

const _lodMaterials = new Map();
let _grassMaterial = null;
let _petalMaterial = null;
const _speciesGeoms = new Map();

const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _tmpSphere = new THREE.Sphere();
const _tmpVec = new THREE.Vector3();
const _tmpCamLocal = { x: 0, y: 0, z: 0 };
const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

// ---------------------------------------------------------------------------
// Registry API (M3 <-> M4)
// ---------------------------------------------------------------------------

export function registerFlora(wedgeIdx, species, xLocal, zLocal, scale = 1.0, yaw = 0.0) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES) return null;
  if (!Number.isFinite(xLocal) || !Number.isFinite(zLocal)) return null;
  const sp = SPECIES_LIST.includes(species) ? species : 'shrub';
  const entry = {
    species: sp,
    x: xLocal,
    z: zLocal,
    scale: Math.max(0.15, scale),
    yaw,
  };
  _floraQueue[wedgeIdx].push(entry);
  return entry;
}

export function registerFloraCluster(
  wedgeIdx,
  species,
  centerX,
  centerZ,
  radius,
  count,
  minScale = 0.75,
  maxScale = 1.25,
  seed = 1337
) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES) return 0;
  const rng = createPRNG((seed | 0) + wedgeIdx * 997);
  let added = 0;
  for (let i = 0; i < count; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * radius;
    const x = centerX + Math.cos(ang) * dist;
    const z = centerZ + Math.sin(ang) * dist;
    const { r, phi } = localToPolar(x, z);
    if (r < R_INNER_LOCAL + 2 || r > R_OUTER_LOCAL - 2 || Math.abs(phi) > WEDGE_HALF_ANGLE - 0.004) {
      continue;
    }
    const sc = minScale + (maxScale - minScale) * rng();
    const yaw = rng() * Math.PI * 2;
    registerFlora(wedgeIdx, species, x, z, sc, yaw);
    added++;
  }
  return added;
}

export function registerGrassZone(
  wedgeIdx,
  type = 'lush',
  rMin = 100,
  rMax = 2100,
  phiMin = -WEDGE_HALF_ANGLE,
  phiMax = WEDGE_HALF_ANGLE,
  density = 0.85
) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES) return null;
  const entry = {
    type,
    rMin,
    rMax,
    phiMin,
    phiMax,
    density: Math.max(0.05, Math.min(1.0, density)),
  };
  _grassZones[wedgeIdx].push(entry);
  return entry;
}

export function registerPetalStream(wedgeIdx, originLocal, targetDir, count = 220) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES) return null;
  const origin = new THREE.Vector3(
    originLocal?.x ?? 0,
    originLocal?.y ?? 30,
    originLocal?.z ?? -1400
  );
  const dir = new THREE.Vector3(
    targetDir?.x ?? 1,
    targetDir?.y ?? -0.25,
    targetDir?.z ?? 0.2
  ).normalize();
  const entry = {
    wedgeIdx,
    origin,
    dir,
    count: Math.max(10, Math.min(800, count | 0)),
  };
  _petalStreams[wedgeIdx].push(entry);
  return entry;
}

// ---------------------------------------------------------------------------
// Geometry Helpers & Multi-Part Sculpted Botanical Species (NO Simple Cones!)
// ---------------------------------------------------------------------------

function _prepPart(geom, r, g, b, windBase, windGain, seed = 0) {
  const nonIdx = geom.index ? geom.toNonIndexed() : geom;
  if (nonIdx !== geom) geom.dispose();
  if (!nonIdx.attributes.normal) nonIdx.computeVertexNormals();

  const pos = nonIdx.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const winds = new Float32Array(count);

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const ySpan = Math.max(0.01, maxY - minY);

  for (let i = 0; i < count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const h = hash3(
      Math.round(vx * 13),
      Math.round(vy * 13),
      Math.round(vz * 13),
      seed
    );
    const shade = 0.88 + 0.24 * h;
    colors[i * 3] = Math.min(1, r * shade);
    colors[i * 3 + 1] = Math.min(1, g * shade);
    colors[i * 3 + 2] = Math.min(1, b * shade);

    const tY = (vy - minY) / ySpan;
    winds[i] = Math.max(0, windBase + windGain * tY);
  }

  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  nonIdx.setAttribute('aWind', new THREE.BufferAttribute(winds, 1));
  if (!nonIdx.attributes.uv) {
    nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return nonIdx;
}

function _makeTrunkSegment(rBot, rTop, h, segs = 6, bendX = 0, bendZ = 0) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, segs, 3);
  g.translate(0, h * 0.5, 0);
  if (bendX !== 0 || bendZ !== 0) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = Math.max(0, pos.getY(i) / h);
      const t2 = t * t;
      pos.setX(i, pos.getX(i) + bendX * t2);
      pos.setZ(i, pos.getZ(i) + bendZ * t2);
    }
    g.computeVertexNormals();
  }
  return g;
}

function _makeSculptedFoliagePad(rx, ry, rz, detail = 1, seed = 10) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const n = hash3(
      Math.round(x * 100),
      Math.round(y * 100),
      Math.round(z * 100),
      seed
    );
    const warp = 0.84 + 0.34 * n;
    x *= rx * warp;
    y *= ry * (0.9 + 0.2 * n);
    z *= rz * warp;
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function _makeCrossImpostor(width, height, barkR, barkG, barkB, leafR, leafG, leafB, trunkRatio = 0.28) {
  const parts = [];
  // Simple trunk post
  const tH = height * trunkRatio;
  if (tH > 0.2) {
    const trunk = new THREE.CylinderGeometry(width * 0.05, width * 0.08, tH + 0.6, 4, 1);
    trunk.translate(0, tH * 0.5 - 0.3, 0);
    parts.push(_prepPart(trunk, barkR, barkG, barkB, 0.0, 0.12, 701));
  }
  // 3 crossed sculpted canopy facets (non-plane 3D faceted puff + crossed cards so readable from every angle including top-down!)
  const crownH = height * (1 - trunkRatio * 0.65);
  const crownY = height * (trunkRatio * 0.65) + crownH * 0.45;
  for (let k = 0; k < 3; k++) {
    const ang = (k * Math.PI) / 3;
    const card = new THREE.BoxGeometry(width, crownH, Math.max(0.25, width * 0.14), 1, 1, 1);
    card.rotateY(ang);
    card.translate(0, crownY, 0);
    parts.push(_prepPart(card, leafR, leafG, leafB, 0.25, 0.55, 710 + k * 13));
  }
  const cap = new THREE.IcosahedronGeometry(width * 0.44, 0);
  cap.scale(1.0, (crownH / width) * 0.85, 1.0);
  cap.translate(0, crownY + crownH * 0.1, 0);
  parts.push(_prepPart(cap, leafR * 1.05, leafG * 1.06, leafB * 1.04, 0.35, 0.55, 750));
  return mergeGeometries(parts, false);
}

function _buildSpeciesGeometries(species) {
  const rng = createPRNG(species.length * 131 + species.charCodeAt(0) * 37);

  if (species === 'pine_cedar') {
    // LOD0: curved trunk + 5 tiered asymmetric bough whorls (needle pads, NEVER a cone)
    const p0 = [];
    const trunk = _makeTrunkSegment(0.42, 0.11, 10.5, 7, 0.35, -0.18);
    trunk.translate(0, -0.5, 0);
    p0.push(_prepPart(trunk, 0.34, 0.23, 0.16, 0.0, 0.18, 11));

    const tiers = [
      { y: 3.4, r: 2.8, count: 4 },
      { y: 5.2, r: 2.5, count: 4 },
      { y: 7.0, r: 2.0, count: 4 },
      { y: 8.7, r: 1.45, count: 3 },
      { y: 10.1, r: 0.95, count: 2 },
    ];
    for (let ti = 0; ti < tiers.length; ti++) {
      const tr = tiers[ti];
      for (let bi = 0; bi < tr.count; bi++) {
        const ang = (bi / tr.count) * Math.PI * 2 + ti * 0.7 + (rng() - 0.5) * 0.4;
        const bx = Math.cos(ang) * tr.r * 0.55 + 0.18 * (ti / 4);
        const bz = Math.sin(ang) * tr.r * 0.55 - 0.1 * (ti / 4);
        const pad = _makeSculptedFoliagePad(tr.r * 0.62, 0.45, tr.r * 0.52, 1, 100 + ti * 17 + bi);
        pad.rotateY(ang);
        pad.rotateZ(-0.14);
        pad.translate(bx, tr.y + (rng() - 0.5) * 0.35, bz);
        p0.push(_prepPart(pad, 0.14, 0.29, 0.15, 0.15 + ti * 0.15, 0.35, 120 + ti * 10 + bi));
      }
    }
    const lod0 = mergeGeometries(p0, false);

    // LOD1: trunk + 3 bough masses
    const p1 = [];
    const t1 = _makeTrunkSegment(0.42, 0.14, 9.8, 5, 0.25, -0.1);
    t1.translate(0, -0.5, 0);
    p1.push(_prepPart(t1, 0.34, 0.23, 0.16, 0, 0.15, 12));
    for (let k = 0; k < 3; k++) {
      const rad = 2.5 - k * 0.65;
      const pad = _makeSculptedFoliagePad(rad, 0.8, rad * 0.92, 0, 150 + k);
      pad.translate(0.12 * k, 4.2 + k * 2.4, -0.06 * k);
      p1.push(_prepPart(pad, 0.14, 0.29, 0.15, 0.25 + k * 0.2, 0.35, 160 + k));
    }
    const lod1 = mergeGeometries(p1, false);
    const lod2 = _makeCrossImpostor(4.8, 11.2, 0.34, 0.23, 0.16, 0.14, 0.28, 0.15, 0.3);
    return [lod0, lod1, lod2];
  }

  if (species === 'sakura') {
    // Gnarled trunk + spreading fork limbs + billowing pink cherry blossoms
    const p0 = [];
    const trunk = _makeTrunkSegment(0.36, 0.22, 3.3, 7, 0.35, 0.1);
    trunk.translate(0, -0.5, 0);
    p0.push(_prepPart(trunk, 0.28, 0.20, 0.18, 0, 0.1, 20));

    const branchDirs = [
      { ang: 0.2, tilt: 0.58, len: 2.9, r: 1.85 },
      { ang: 2.1, tilt: 0.65, len: 2.7, r: 1.75 },
      { ang: 4.1, tilt: 0.52, len: 3.0, r: 1.9 },
      { ang: 5.4, tilt: 0.42, len: 2.4, r: 1.6 },
    ];
    for (let i = 0; i < branchDirs.length; i++) {
      const b = branchDirs[i];
      const br = _makeTrunkSegment(0.16, 0.07, b.len, 5);
      br.rotateZ(-b.tilt);
      br.rotateY(b.ang);
      br.translate(0.32, 2.7, 0.08);
      p0.push(_prepPart(br, 0.28, 0.20, 0.18, 0.1, 0.15, 25 + i));

      const tipX = 0.32 + Math.cos(b.ang) * Math.sin(b.tilt) * b.len;
      const tipY = 2.7 + Math.cos(b.tilt) * b.len;
      const tipZ = 0.08 - Math.sin(b.ang) * Math.sin(b.tilt) * b.len;

      const puffA = _makeSculptedFoliagePad(b.r, b.r * 0.55, b.r * 0.9, 1, 200 + i);
      puffA.translate(tipX, tipY + 0.35, tipZ);
      p0.push(_prepPart(puffA, 0.95, 0.72, 0.80, 0.35, 0.55, 210 + i));

      const puffB = _makeSculptedFoliagePad(b.r * 0.75, b.r * 0.48, b.r * 0.75, 1, 220 + i);
      puffB.translate(tipX * 0.65, tipY + 0.85, tipZ * 0.65);
      p0.push(_prepPart(puffB, 0.98, 0.83, 0.88, 0.45, 0.55, 230 + i));
    }
    const crownCap = _makeSculptedFoliagePad(2.2, 0.95, 2.1, 1, 240);
    crownCap.translate(0.25, 5.6, 0.05);
    p0.push(_prepPart(crownCap, 0.96, 0.76, 0.83, 0.45, 0.55, 245));
    const lod0 = mergeGeometries(p0, false);

    const p1 = [];
    const t1 = _makeTrunkSegment(0.35, 0.18, 3.6, 5, 0.25, 0.05);
    t1.translate(0, -0.5, 0);
    p1.push(_prepPart(t1, 0.28, 0.20, 0.18, 0, 0.1, 21));
    for (let k = 0; k < 3; k++) {
      const ang = k * 2.1;
      const puff = _makeSculptedFoliagePad(2.3, 1.05, 2.1, 0, 260 + k);
      puff.translate(Math.cos(ang) * 1.1, 4.5 + (k % 2) * 0.6, Math.sin(ang) * 1.1);
      p1.push(_prepPart(puff, 0.96, 0.76, 0.83, 0.35, 0.55, 270 + k));
    }
    const lod1 = mergeGeometries(p1, false);
    const lod2 = _makeCrossImpostor(6.4, 6.8, 0.28, 0.20, 0.18, 0.95, 0.74, 0.82, 0.36);
    return [lod0, lod1, lod2];
  }

  if (species === 'bamboo') {
    const p0 = [];
    const offsets = [
      { x: -0.25, z: -0.15, h: 9.5, leanX: -0.35, leanZ: 0.2 },
      { x: 0.22, z: -0.18, h: 10.6, leanX: 0.4, leanZ: -0.25 },
      { x: -0.1, z: 0.28, h: 8.6, leanX: -0.2, leanZ: 0.35 },
      { x: 0.3, z: 0.2, h: 7.8, leanX: 0.3, leanZ: 0.15 },
    ];
    for (let i = 0; i < offsets.length; i++) {
      const o = offsets[i];
      const culm = _makeTrunkSegment(0.085, 0.04, o.h, 5, o.leanX, o.leanZ);
      culm.translate(o.x, -0.4, o.z);
      p0.push(_prepPart(culm, 0.38, 0.56, 0.24, 0.05, 0.75, 300 + i));
      // Node rings
      for (let ny = 1.6; ny < o.h - 1.2; ny += 1.6) {
        const t = ny / o.h;
        const ring = new THREE.TorusGeometry(0.075 * (1 - t * 0.4), 0.015, 4, 6);
        ring.rotateX(Math.PI / 2);
        ring.translate(o.x + o.leanX * t * t, ny - 0.4, o.z + o.leanZ * t * t);
        p0.push(_prepPart(ring, 0.28, 0.42, 0.18, 0.05, 0.75 * t, 310 + i));
      }
      // Feathery upper bamboo leaves
      for (let l = 0; l < 2; l++) {
        const ly = o.h * (0.72 + l * 0.2);
        const t = ly / o.h;
        const leaf = _makeSculptedFoliagePad(1.05, 0.38, 0.85, 0, 320 + i * 5 + l);
        leaf.rotateY(i * 1.4 + l);
        leaf.translate(o.x + o.leanX * t * t, ly - 0.4, o.z + o.leanZ * t * t);
        p0.push(_prepPart(leaf, 0.32, 0.55, 0.22, 0.5, 0.55, 330 + i * 5 + l));
      }
    }
    const lod0 = mergeGeometries(p0, false);

    const p1 = [];
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      const culm = _makeTrunkSegment(0.09, 0.045, 9.6, 4, Math.cos(a) * 0.3, Math.sin(a) * 0.3);
      culm.translate(Math.cos(a) * 0.22, -0.4, Math.sin(a) * 0.22);
      p1.push(_prepPart(culm, 0.38, 0.56, 0.24, 0.05, 0.75, 340 + i));
    }
    const top = _makeSculptedFoliagePad(1.4, 1.3, 1.4, 0, 345);
    top.translate(0, 8.2, 0);
    p1.push(_prepPart(top, 0.32, 0.55, 0.22, 0.45, 0.55, 348));
    const lod1 = mergeGeometries(p1, false);
    const lod2 = _makeCrossImpostor(2.6, 10.2, 0.38, 0.56, 0.24, 0.32, 0.55, 0.22, 0.45);
    return [lod0, lod1, lod2];
  }

  if (species === 'date_palm' || species === 'rainforest_palm') {
    const isRain = species === 'rainforest_palm';
    const h = isRain ? 13.5 : 11.2;
    const frondCount = isRain ? 8 : 9;
    const p0 = [];
    const trunk = _makeTrunkSegment(0.32, 0.16, h, 6, isRain ? 0.65 : 0.9, isRain ? -0.3 : 0.4);
    trunk.translate(0, -0.5, 0);
    p0.push(_prepPart(trunk, 0.42, 0.31, 0.22, 0.0, 0.35, 400));

    const crownX = isRain ? 0.65 : 0.9;
    const crownY = h - 0.5;
    const crownZ = isRain ? -0.3 : 0.4;

    for (let f = 0; f < frondCount; f++) {
      const ang = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.18;
      const tierLift = f % 2 === 0 ? 0.25 : -0.18;
      // Arching segmented palm frond blade (3 segments curving outward & down)
      const fLen = isRain ? 3.8 : 3.4;
      const frond = new THREE.BoxGeometry(0.82, 0.08, fLen, 2, 1, 4);
      const pos = frond.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const z = pos.getZ(i) + fLen * 0.5; // 0..fLen
        const t = z / fLen;
        const archY = Math.sin(t * Math.PI * 0.72) * 0.75 - t * t * 1.15 + tierLift * t;
        const taper = Math.sin(Math.max(0.08, t) * Math.PI) * 1.15;
        pos.setX(i, pos.getX(i) * taper);
        pos.setY(i, pos.getY(i) + archY);
        pos.setZ(i, z);
      }
      frond.computeVertexNormals();
      frond.rotateY(ang);
      frond.translate(crownX, crownY, crownZ);
      p0.push(
        _prepPart(
          frond,
          isRain ? 0.18 : 0.28,
          isRain ? 0.44 : 0.45,
          isRain ? 0.15 : 0.19,
          0.35,
          0.65,
          410 + f
        )
      );
    }
    const lod0 = mergeGeometries(p0, false);

    const p1 = [];
    const t1 = _makeTrunkSegment(0.32, 0.16, h, 5, isRain ? 0.65 : 0.9, isRain ? -0.3 : 0.4);
    t1.translate(0, -0.5, 0);
    p1.push(_prepPart(t1, 0.42, 0.31, 0.22, 0, 0.35, 401));
    for (let f = 0; f < 5; f++) {
      const ang = (f / 5) * Math.PI * 2;
      const frond = _makeSculptedFoliagePad(0.75, 0.25, 2.2, 0, 430 + f);
      frond.rotateX(0.35);
      frond.rotateY(ang);
      frond.translate(crownX + Math.sin(ang) * 1.6, crownY - 0.1, crownZ + Math.cos(ang) * 1.6);
      p1.push(_prepPart(frond, isRain ? 0.18 : 0.28, isRain ? 0.44 : 0.45, 0.18, 0.4, 0.55, 440 + f));
    }
    const lod1 = mergeGeometries(p1, false);
    const lod2 = _makeCrossImpostor(5.8, h + 1.0, 0.42, 0.31, 0.22, 0.24, 0.44, 0.18, 0.72);
    return [lod0, lod1, lod2];
  }

  if (species === 'rainforest_broadleaf') {
    const p0 = [];
    const trunk = _makeTrunkSegment(0.78, 0.34, 9.2, 7, 0.3, -0.2);
    trunk.translate(0, -0.6, 0);
    p0.push(_prepPart(trunk, 0.36, 0.27, 0.20, 0, 0.1, 500));
    // Buttress roots
    for (let r = 0; r < 4; r++) {
      const ang = (r / 4) * Math.PI * 2 + 0.3;
      const fin = new THREE.BoxGeometry(0.18, 2.6, 1.3);
      fin.rotateY(ang);
      fin.translate(Math.sin(ang) * 0.55, 0.6, Math.cos(ang) * 0.55);
      p0.push(_prepPart(fin, 0.34, 0.25, 0.18, 0, 0.02, 505 + r));
    }
    const lobes = [
      { x: 0.2, y: 11.2, z: -0.1, rx: 4.1, ry: 2.3, rz: 3.9 },
      { x: -2.4, y: 10.1, z: 1.5, rx: 2.8, ry: 1.8, rz: 2.6 },
      { x: 2.6, y: 10.3, z: -1.4, rx: 2.7, ry: 1.7, rz: 2.8 },
      { x: 0.4, y: 12.8, z: 0.3, rx: 2.5, ry: 1.6, rz: 2.5 },
    ];
    for (let i = 0; i < lobes.length; i++) {
      const l = lobes[i];
      const puff = _makeSculptedFoliagePad(l.rx, l.ry, l.rz, 1, 510 + i);
      puff.translate(l.x, l.y, l.z);
      p0.push(_prepPart(puff, 0.14, 0.36, 0.16, 0.28, 0.45, 520 + i));
    }
    const lod0 = mergeGeometries(p0, false);

    const p1 = [];
    const t1 = _makeTrunkSegment(0.75, 0.35, 9.2, 5);
    t1.translate(0, -0.6, 0);
    p1.push(_prepPart(t1, 0.36, 0.27, 0.20, 0, 0.1, 501));
    const c1 = _makeSculptedFoliagePad(4.8, 2.7, 4.6, 0, 530);
    c1.translate(0.2, 11.2, -0.1);
    p1.push(_prepPart(c1, 0.14, 0.36, 0.16, 0.3, 0.45, 532));
    const lod1 = mergeGeometries(p1, false);
    const lod2 = _makeCrossImpostor(8.8, 14.2, 0.36, 0.27, 0.20, 0.14, 0.36, 0.16, 0.55);
    return [lod0, lod1, lod2];
  }

  if (species === 'cypress') {
    // Organic flame-shaped stacked tufted masses (NOT a cone!)
    const p0 = [];
    const trunk = _makeTrunkSegment(0.22, 0.10, 4.0, 6);
    trunk.translate(0, -0.5, 0);
    p0.push(_prepPart(trunk, 0.32, 0.22, 0.16, 0, 0.1, 600));
    const tufts = [
      { y: 2.8, r: 0.92, h: 1.5 },
      { y: 4.5, r: 1.05, h: 1.8 },
      { y: 6.4, r: 0.96, h: 1.8 },
      { y: 8.2, r: 0.78, h: 1.6 },
      { y: 9.8, r: 0.55, h: 1.4 },
      { y: 11.1, r: 0.32, h: 1.0 },
    ];
    for (let i = 0; i < tufts.length; i++) {
      const tf = tufts[i];
      const m = _makeSculptedFoliagePad(tf.r, tf.h, tf.r * 0.95, 1, 610 + i);
      m.rotateY(i * 1.1);
      m.translate((rng() - 0.5) * 0.12, tf.y, (rng() - 0.5) * 0.12);
      p0.push(_prepPart(m, 0.13, 0.26, 0.14, 0.12 + i * 0.12, 0.3, 620 + i));
    }
    const lod0 = mergeGeometries(p0, false);

    const p1 = [];
    const t1 = _makeTrunkSegment(0.22, 0.1, 3.8, 4);
    t1.translate(0, -0.5, 0);
    p1.push(_prepPart(t1, 0.32, 0.22, 0.16, 0, 0.1, 601));
    for (let i = 0; i < 3; i++) {
      const m = _makeSculptedFoliagePad(1.0 - i * 0.24, 2.3 - i * 0.3, 1.0 - i * 0.24, 0, 630 + i);
      m.translate(0, 3.5 + i * 3.1, 0);
      p1.push(_prepPart(m, 0.13, 0.26, 0.14, 0.2 + i * 0.2, 0.3, 640 + i));
    }
    const lod1 = mergeGeometries(p1, false);
    const lod2 = _makeCrossImpostor(2.2, 12.2, 0.32, 0.22, 0.16, 0.13, 0.26, 0.14, 0.22);
    return [lod0, lod1, lod2];
  }

  if (species === 'acacia') {
    // Iconic flat-topped Maasai savannah umbrella acacia
    const p0 = [];
    const trunk = _makeTrunkSegment(0.36, 0.20, 4.2, 6, 0.35, -0.15);
    trunk.translate(0, -0.5, 0);
    p0.push(_prepPart(trunk, 0.31, 0.23, 0.18, 0, 0.1, 700));
    const limbs = [
      { ang: 0.3, tilt: 0.72, len: 3.4, rx: 3.8, rz: 3.2 },
      { ang: 2.35, tilt: 0.68, len: 3.2, rx: 3.4, rz: 3.0 },
      { ang: 4.35, tilt: 0.75, len: 3.5, rx: 3.6, rz: 3.1 },
    ];
    for (let i = 0; i < limbs.length; i++) {
      const lm = limbs[i];
      const br = _makeTrunkSegment(0.15, 0.06, lm.len, 5);
      br.rotateZ(-lm.tilt);
      br.rotateY(lm.ang);
      br.translate(0.32, 3.6, -0.14);
      p0.push(_prepPart(br, 0.31, 0.23, 0.18, 0.1, 0.12, 705 + i));

      const tx = 0.32 + Math.cos(lm.ang) * Math.sin(lm.tilt) * lm.len;
      const ty = 3.6 + Math.cos(lm.tilt) * lm.len;
      const tz = -0.14 - Math.sin(lm.ang) * Math.sin(lm.tilt) * lm.len;
      const disc = _makeSculptedFoliagePad(lm.rx, 0.46, lm.rz, 1, 710 + i);
      disc.translate(tx, ty + 0.15, tz);
      p0.push(_prepPart(disc, 0.34, 0.41, 0.19, 0.25, 0.35, 720 + i));
    }
    const topDisc = _makeSculptedFoliagePad(4.6, 0.52, 4.3, 1, 730);
    topDisc.translate(0.2, 6.45, -0.1);
    p0.push(_prepPart(topDisc, 0.38, 0.45, 0.21, 0.3, 0.35, 735));
    const lod0 = mergeGeometries(p0, false);

    const p1 = [];
    const t1 = _makeTrunkSegment(0.36, 0.16, 5.4, 5, 0.25, -0.1);
    t1.translate(0, -0.5, 0);
    p1.push(_prepPart(t1, 0.31, 0.23, 0.18, 0, 0.1, 701));
    const d1 = _makeSculptedFoliagePad(5.8, 0.65, 5.4, 0, 740);
    d1.translate(0.2, 6.2, -0.1);
    p1.push(_prepPart(d1, 0.36, 0.43, 0.20, 0.28, 0.35, 742));
    const lod1 = mergeGeometries(p1, false);
    const lod2 = _makeCrossImpostor(10.8, 7.0, 0.31, 0.23, 0.18, 0.36, 0.43, 0.20, 0.68);
    return [lod0, lod1, lod2];
  }

  if (species === 'juniper') {
    const p0 = [];
    const trunk = _makeTrunkSegment(0.24, 0.10, 2.4, 5, 0.45, 0.25);
    trunk.translate(0, -0.35, 0);
    p0.push(_prepPart(trunk, 0.38, 0.30, 0.24, 0, 0.08, 800));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.5;
      const pad = _makeSculptedFoliagePad(1.25 - i * 0.12, 0.68, 1.15 - i * 0.1, 1, 810 + i);
      pad.translate(Math.cos(a) * 0.65 + 0.2, 1.8 + i * 0.48, Math.sin(a) * 0.65);
      p0.push(_prepPart(pad, 0.28, 0.38, 0.24, 0.15, 0.28, 820 + i));
    }
    const lod0 = mergeGeometries(p0, false);

    const p1 = [];
    const t1 = _makeTrunkSegment(0.24, 0.12, 2.3, 4);
    t1.translate(0, -0.35, 0);
    p1.push(_prepPart(t1, 0.38, 0.30, 0.24, 0, 0.08, 801));
    const m1 = _makeSculptedFoliagePad(1.75, 1.1, 1.65, 0, 830);
    m1.translate(0.2, 2.3, 0.1);
    p1.push(_prepPart(m1, 0.28, 0.38, 0.24, 0.2, 0.25, 832));
    const lod1 = mergeGeometries(p1, false);
    const lod2 = _makeCrossImpostor(3.4, 3.8, 0.38, 0.30, 0.24, 0.28, 0.38, 0.24, 0.4);
    return [lod0, lod1, lod2];
  }

  if (species === 'lupin') {
    // Purple Iceland lupin flower spikes + green basal rosette
    const p0 = [];
    const base = _makeSculptedFoliagePad(0.65, 0.22, 0.65, 0, 900);
    base.translate(0, 0.14, 0);
    p0.push(_prepPart(base, 0.24, 0.42, 0.20, 0.05, 0.25, 902));
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2 + 0.2;
      const dist = s === 0 ? 0 : 0.26;
      const h = 0.65 + (s % 2) * 0.18;
      const spike = new THREE.CylinderGeometry(0.03, 0.11, h, 5, 2);
      spike.translate(Math.cos(a) * dist, 0.24 + h * 0.5, Math.sin(a) * dist);
      p0.push(_prepPart(spike, 0.45, 0.28, 0.68, 0.25, 0.55, 910 + s));
    }
    const lod0 = mergeGeometries(p0, false);

    const p1 = [];
    const puff = _makeSculptedFoliagePad(0.75, 0.48, 0.75, 0, 920);
    puff.translate(0, 0.42, 0);
    p1.push(_prepPart(puff, 0.44, 0.29, 0.66, 0.2, 0.4, 922));
    const lod1 = mergeGeometries(p1, false);
    const lod2 = _makeCrossImpostor(1.4, 1.0, 0.24, 0.42, 0.2, 0.45, 0.29, 0.66, 0.15);
    return [lod0, lod1, lod2];
  }

  if (species === 'spinifex') {
    // Radiating spiky desert grass hummock
    const p0 = [];
    const dome = _makeSculptedFoliagePad(0.75, 0.42, 0.75, 0, 1000);
    dome.translate(0, 0.28, 0);
    p0.push(_prepPart(dome, 0.58, 0.50, 0.26, 0.05, 0.3, 1001));
    for (let b = 0; b < 12; b++) {
      const a = (b / 12) * Math.PI * 2;
      const tilt = 0.45 + (b % 3) * 0.25;
      const spike = new THREE.CylinderGeometry(0.012, 0.045, 0.95, 3, 1);
      spike.translate(0, 0.45, 0);
      spike.rotateZ(tilt);
      spike.rotateY(a);
      p0.push(_prepPart(spike, 0.72, 0.62, 0.34, 0.1, 0.45, 1010 + b));
    }
    const lod0 = mergeGeometries(p0, false);
    const lod1 = _prepPart(_makeSculptedFoliagePad(0.85, 0.48, 0.85, 0, 1030).translate(0, 0.32, 0), 0.65, 0.56, 0.30, 0.1, 0.3, 1032);
    const lod2 = _makeCrossImpostor(1.6, 0.9, 0.58, 0.50, 0.26, 0.66, 0.56, 0.30, 0.1);
    return [lod0, lod1, lod2];
  }

  if (species === 'rice_shoot') {
    const p0 = [];
    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * Math.PI * 2;
      const blade = new THREE.BoxGeometry(0.05, 0.72, 0.02, 1, 3, 1);
      blade.translate(0, 0.36, 0);
      const pos = blade.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        pos.setX(i, pos.getX(i) + y * y * 0.35);
      }
      blade.computeVertexNormals();
      blade.rotateY(a);
      p0.push(_prepPart(blade, 0.34, 0.68, 0.22, 0.0, 0.85, 1100 + b));
    }
    const lod0 = mergeGeometries(p0, false);
    const lod1 = _prepPart(_makeSculptedFoliagePad(0.32, 0.36, 0.32, 0, 1110).translate(0, 0.32, 0), 0.34, 0.68, 0.22, 0.1, 0.6, 1112);
    const lod2 = _makeCrossImpostor(0.65, 0.7, 0.34, 0.68, 0.22, 0.34, 0.68, 0.22, 0.1);
    return [lod0, lod1, lod2];
  }

  // Default: 'shrub'
  const p0 = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const cl = _makeSculptedFoliagePad(0.82, 0.65, 0.78, 1, 1200 + i);
    cl.translate(Math.cos(a) * 0.42, 0.58 + (i % 2) * 0.22, Math.sin(a) * 0.42);
    p0.push(_prepPart(cl, 0.22, 0.39, 0.18, 0.1, 0.35, 1210 + i));
  }
  const lod0 = mergeGeometries(p0, false);
  const lod1 = _prepPart(_makeSculptedFoliagePad(1.15, 0.85, 1.15, 0, 1220).translate(0, 0.65, 0), 0.22, 0.39, 0.18, 0.1, 0.35, 1222);
  const lod2 = _makeCrossImpostor(2.2, 1.6, 0.3, 0.22, 0.16, 0.22, 0.39, 0.18, 0.15);
  return [lod0, lod1, lod2];
}

function _getSpeciesGeometries(species) {
  if (!_speciesGeoms.has(species)) {
    _speciesGeoms.set(species, _buildSpeciesGeometries(species));
  }
  return _speciesGeoms.get(species);
}

// ---------------------------------------------------------------------------
// Custom Foliage, Grass & Petal Shaders (registerDeferredCSM)
// ---------------------------------------------------------------------------

function _setupDeferredCSM(mat, patchFn, cacheKey) {
  mat.onBeforeCompile = (shader, renderer) => {
    if (patchFn) patchFn(shader, renderer);
  };
  mat.customProgramCacheKey = () => `nocsm_${cacheKey}`;
  registerDeferredCSM(mat, patchFn, cacheKey);
  return mat;
}

function _getLodMaterial(lodTier) {
  if (_lodMaterials.has(lodTier)) return _lodMaterials.get(lodTier);

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: lodTier === 2 ? 0.92 : 0.84,
    metalness: 0.02,
    side: lodTier === 2 ? THREE.DoubleSide : THREE.FrontSide,
  });

  const fadeInStart = lodTier === 0 ? -10.0 : lodTier === 1 ? 105.0 : 610.0;
  const fadeInEnd = lodTier === 0 ? -5.0 : lodTier === 1 ? 135.0 : 685.0;
  const fadeOutStart = lodTier === 0 ? 105.0 : lodTier === 1 ? 610.0 : 4800.0;
  const fadeOutEnd = lodTier === 0 ? 135.0 : lodTier === 1 ? 685.0 : 5200.0;

  _setupDeferredCSM(
    mat,
    (shader) => {
      shader.uniforms.uTime = _sharedUniforms.uTime;
      shader.uniforms.uMainCamWorldPos = _sharedUniforms.uMainCamWorldPos;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute float aWind;
          uniform float uTime;
          uniform vec3 uMainCamWorldPos;
          varying float vLodAlpha;
          `
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec4 instOriginW = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            float instPhase = fract(sin(dot(instOriginW.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.28318;
            float camDistF = distance(instOriginW.xyz, uMainCamWorldPos);
          #else
            float instPhase = 0.0;
            float camDistF = 0.0;
          #endif

          // Dual-frequency deterministic vertex wind sway
          float w1 = sin(uTime * 1.55 + instPhase + position.x * 0.45);
          float w2 = cos(uTime * 3.65 + instPhase * 1.7 + position.z * 0.7);
          float sway = (w1 * 0.65 + w2 * 0.35) * 0.16 * aWind;
          transformed.x += sway;
          transformed.z += sway * 0.55;

          float visIn = smoothstep(${fadeInStart.toFixed(1)}, ${fadeInEnd.toFixed(1)}, camDistF);
          float visOut = 1.0 - smoothstep(${fadeOutStart.toFixed(1)}, ${fadeOutEnd.toFixed(1)}, camDistF);
          vLodAlpha = clamp(visIn * visOut, 0.0, 1.0);
          `
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vLodAlpha;
          float bayer4x4(vec2 p) {
            int x = int(mod(p.x, 4.0));
            int y = int(mod(p.y, 4.0));
            int idx = x + y * 4;
            if (idx == 0) return 0.0625; if (idx == 1) return 0.5625; if (idx == 2) return 0.1875; if (idx == 3) return 0.6875;
            if (idx == 4) return 0.8125; if (idx == 5) return 0.3125; if (idx == 6) return 0.9375; if (idx == 7) return 0.4375;
            if (idx == 8) return 0.2500; if (idx == 9) return 0.7500; if (idx == 10) return 0.1250; if (idx == 11) return 0.6250;
            if (idx == 12) return 1.0000; if (idx == 13) return 0.5000; if (idx == 14) return 0.8750; return 0.3750;
          }
          `
        )
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          if (vLodAlpha <= 0.001 || (vLodAlpha < 0.999 && vLodAlpha < bayer4x4(gl_FragCoord.xy))) {
            discard;
          }
          `
        );
    },
    `foliage_lod_${lodTier}`
  );

  _lodMaterials.set(lodTier, mat);
  return mat;
}

function _buildGrassBladeGeometry() {
  const parts = [];
  // 3-blade tuft geometry (curved tapered grass blades, double-sided)
  for (let b = 0; b < 3; b++) {
    const ang = (b / 3) * Math.PI * 2 + 0.35;
    const g = new THREE.PlaneGeometry(0.11, 0.65, 1, 3);
    g.translate(0, 0.325, 0);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = y / 0.65;
      // Taper width toward tip & arch outward
      pos.setX(i, pos.getX(i) * (1.0 - t * 0.82));
      pos.setZ(i, t * t * 0.18);
    }
    g.computeVertexNormals();
    g.rotateY(ang);
    g.translate(Math.sin(ang) * 0.06, -0.04, Math.cos(ang) * 0.06);
    parts.push(_prepPart(g, 1.0, 1.0, 1.0, 0.0, 1.0, 1400 + b));
  }
  return mergeGeometries(parts, false);
}

function _getGrassMaterial() {
  if (_grassMaterial) return _grassMaterial;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  _setupDeferredCSM(
    mat,
    (shader) => {
      shader.uniforms.uTime = _sharedUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute float aWind;
          uniform float uTime;
          `
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec4 gWorld = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            float gPhase = gWorld.x * 0.25 + gWorld.z * 0.21;
          #else
            float gPhase = 0.0;
          #endif
          float gust = sin(uTime * 2.1 + gPhase) * 0.65 + sin(uTime * 4.4 + gPhase * 1.9) * 0.35;
          transformed.x += gust * 0.14 * aWind;
          transformed.z += gust * 0.09 * aWind;
          `
        );
    },
    'foliage_grass_rings'
  );

  _grassMaterial = mat;
  return mat;
}

function _getPetalMaterial() {
  if (_petalMaterial) return _petalMaterial;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xfad2e0,
    emissive: 0x3a1420,
    emissiveIntensity: 0.2,
    roughness: 0.65,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  _setupDeferredCSM(
    mat,
    (shader) => {
      shader.uniforms.uTime = _sharedUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec4 aPetalData;
          attribute vec3 aPetalDir;
          uniform float uTime;
          `
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float life = fract(aPetalData.w + uTime * aPetalData.z);
          float flutter = uTime * 3.2 + aPetalData.x * 6.2831;
          // Spin petal locally
          float ca = cos(flutter);
          float sa = sin(flutter);
          vec3 spun = vec3(transformed.x * ca - transformed.z * sa, transformed.y, transformed.x * sa + transformed.z * ca);
          // Drift along wind/stream direction with spiral swirl
          vec3 drift = aPetalDir * (life * aPetalData.y);
          drift.x += sin(life * 9.0 + aPetalData.x * 12.0) * 3.5;
          drift.y += cos(life * 7.0 + aPetalData.x * 9.0) * 1.8 - life * 8.5;
          drift.z += cos(life * 8.0 + aPetalData.x * 15.0) * 3.5;
          transformed = spun + drift;
          `
        );
    },
    'foliage_sakura_petals'
  );

  _petalMaterial = mat;
  return mat;
}

// ---------------------------------------------------------------------------
// Initialization & Spatial-Grid Chunked Instancing
// ---------------------------------------------------------------------------

function _buildPetalStreams(wedgeIdx, group) {
  const streams = _petalStreams[wedgeIdx];
  if (!streams.length) return;

  const petalGeomBase = new THREE.CircleGeometry(0.14, 5);
  petalGeomBase.scale(1.0, 0.65, 1.0);
  petalGeomBase.rotateX(Math.PI * 0.35);

  const mat = _getPetalMaterial();
  for (let s = 0; s < streams.length; s++) {
    const st = streams[s];
    const g = petalGeomBase.clone();
    const count = st.count;
    const mesh = new THREE.InstancedMesh(g, mat, count);
    mesh.frustumCulled = false;

    const pData = new Float32Array(count * 4);
    const pDir = new Float32Array(count * 3);
    const rng = createPRNG(wedgeIdx * 5003 + s * 733 + 17);

    for (let i = 0; i < count; i++) {
      _dummy.position.set(
        st.origin.x + (rng() - 0.5) * 42,
        st.origin.y + (rng() - 0.5) * 14,
        st.origin.z + (rng() - 0.5) * 42
      );
      _dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      const sc = 0.7 + rng() * 0.9;
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);

      pData[i * 4] = rng(); // seed
      pData[i * 4 + 1] = 45 + rng() * 95; // travel distance
      pData[i * 4 + 2] = 0.045 + rng() * 0.055; // speed
      pData[i * 4 + 3] = rng(); // initial phase

      pDir[i * 3] = st.dir.x + (rng() - 0.5) * 0.25;
      pDir[i * 3 + 1] = st.dir.y + (rng() - 0.5) * 0.12;
      pDir[i * 3 + 2] = st.dir.z + (rng() - 0.5) * 0.25;
    }

    g.setAttribute('aPetalData', new THREE.InstancedBufferAttribute(pData, 4));
    g.setAttribute('aPetalDir', new THREE.InstancedBufferAttribute(pDir, 3));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = `sakura_petals_${wedgeIdx}_${s}`;
    group.add(mesh);
    _petalMeshes.push(mesh);
  }
  petalGeomBase.dispose();
}

function _buildGrassRingsForWedge(wedgeIdx, group) {
  const bladeGeom = _buildGrassBladeGeometry();
  const mat = _getGrassMaterial();

  const ringSpecs = [
    { rMin: 0, rMax: 25, cellStep: 1.35, maxCount: 2400, seed: 3101 + wedgeIdx * 41 },
    { rMin: 25, rMax: 65, cellStep: 2.75, maxCount: 2200, seed: 3201 + wedgeIdx * 41 },
    { rMin: 65, rMax: 130, cellStep: 5.5, maxCount: 1600, seed: 3301 + wedgeIdx * 41 },
  ];

  const rings = [];
  for (let r = 0; r < ringSpecs.length; r++) {
    const sp = ringSpecs[r];
    const mesh = new THREE.InstancedMesh(bladeGeom, mat, sp.maxCount);
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    // Initialize instanceColor buffer
    for (let i = 0; i < sp.maxCount; i++) {
      _tmpColor.setRGB(0.3, 0.5, 0.2);
      mesh.setColorAt(i, _tmpColor);
    }
    mesh.instanceColor.needsUpdate = true;
    mesh.name = `grass_ring_${wedgeIdx}_r${r}`;
    group.add(mesh);
    rings.push({ ...sp, mesh });
  }
  _wedgeGrassRings[wedgeIdx] = rings;
}

export function initFoliage(wedgeGroups) {
  if (_initialized) return;
  _wedgeGroups = wedgeGroups;

  const matLod0 = _getLodMaterial(0);
  const matLod1 = _getLodMaterial(1);
  const matLod2 = _getLodMaterial(2);
  const lodMats = [matLod0, matLod1, matLod2];

  for (let w = 0; w < NUM_WEDGES; w++) {
    const group = wedgeGroups && wedgeGroups[w] ? wedgeGroups[w] : new THREE.Group();
    const items = _floraQueue[w];

    // Group items by 180m x 180m spatial cell -> species
    const cellMap = new Map();
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const cx = Math.floor(it.x / CELL_SIZE);
      const cz = Math.floor(it.z / CELL_SIZE);
      const key = `${cx}_${cz}`;
      let cell = cellMap.get(key);
      if (!cell) {
        cell = { cx, cz, bySpecies: new Map() };
        cellMap.set(key, cell);
      }
      let spList = cell.bySpecies.get(it.species);
      if (!spList) {
        spList = [];
        cell.bySpecies.set(it.species, spList);
      }
      spList.push(it);
    }

    const builtCells = [];
    for (const cell of cellMap.values()) {
      const cellCenter = new THREE.Vector3(
        (cell.cx + 0.5) * CELL_SIZE,
        0,
        (cell.cz + 0.5) * CELL_SIZE
      );
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

      const cellMeshes = [];
      for (const [species, list] of cell.bySpecies.entries()) {
        const geoms = _getSpeciesGeometries(species);
        const count = list.length;

        // Precompute transforms grounded on getRenderedMeshHeight
        const matrices = new Float32Array(count * 16);
        const colors = new Float32Array(count * 3);

        for (let i = 0; i < count; i++) {
          const it = list[i];
          const gy = getRenderedMeshHeight(w, it.x, it.z);
          _dummy.position.set(it.x, gy, it.z);
          _dummy.rotation.set(0, it.yaw, 0);
          _dummy.scale.setScalar(it.scale);
          _dummy.updateMatrix();
          _dummy.matrix.toArray(matrices, i * 16);

          if (it.x < minX) minX = it.x;
          if (it.x > maxX) maxX = it.x;
          if (gy < minY) minY = gy;
          if (gy > maxY) maxY = gy;
          if (it.z < minZ) minZ = it.z;
          if (it.z > maxZ) maxZ = it.z;

          // Subtle natural per-instance hue/value variation
          const h1 = hash2(Math.round(it.x * 3), Math.round(it.z * 3), w * 131 + 17);
          const h2 = hash2(Math.round(it.x * 3), Math.round(it.z * 3), w * 131 + 59);
          colors[i * 3] = 0.86 + 0.24 * h1;
          colors[i * 3 + 1] = 0.88 + 0.22 * h2;
          colors[i * 3 + 2] = 0.85 + 0.22 * (1 - h1);
        }

        // Create 3-tier InstancedMeshes per species in this cell
        for (let lod = 0; lod < 3; lod++) {
          const im = new THREE.InstancedMesh(geoms[lod], lodMats[lod], count);
          im.castShadow = lod < 2;
          im.receiveShadow = lod < 2;
          im.frustumCulled = false; // Cell-level frustum culling handled in updateFoliage
          for (let i = 0; i < count; i++) {
            _dummy.matrix.fromArray(matrices, i * 16);
            im.setMatrixAt(i, _dummy.matrix);
            _tmpColor.setRGB(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]);
            im.setColorAt(i, _tmpColor);
          }
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) im.instanceColor.needsUpdate = true;
          im.name = `flora_w${w}_${cell.cx}_${cell.cz}_${species}_L${lod}`;
          group.add(im);
          cellMeshes.push({ lod, mesh: im });
        }
      }

      const cxMid = 0.5 * (minX + maxX);
      const cyMid = 0.5 * (minY + maxY) + 6;
      const czMid = 0.5 * (minZ + maxZ);
      const rad = Math.hypot(maxX - cxMid, maxY - cyMid + 16, maxZ - czMid) + 18;
      cellCenter.set(cxMid, cyMid, czMid);

      builtCells.push({
        cx: cell.cx,
        cz: cell.cz,
        center: cellCenter,
        radius: rad,
        meshes: cellMeshes,
      });
    }

    _wedgeCells[w] = builtCells;
    _buildGrassRingsForWedge(w, group);
    _buildPetalStreams(w, group);
  }

  _initialized = true;
}

// ---------------------------------------------------------------------------
// Deterministic Grass Ring Color Palette
// ---------------------------------------------------------------------------

function _getGrassColor(zoneType, hashVal, out) {
  switch (zoneType) {
    case 'savannah':
      out.setRGB(0.68 + 0.14 * hashVal, 0.56 + 0.1 * hashVal, 0.25 + 0.08 * hashVal);
      break;
    case 'moss':
      out.setRGB(0.28 + 0.12 * hashVal, 0.42 + 0.14 * hashVal, 0.18 + 0.06 * hashVal);
      break;
    case 'rice':
      out.setRGB(0.24 + 0.1 * hashVal, 0.58 + 0.14 * hashVal, 0.16 + 0.06 * hashVal);
      break;
    case 'lupin':
      out.setRGB(0.42 + 0.16 * hashVal, 0.28 + 0.08 * hashVal, 0.62 + 0.18 * hashVal);
      break;
    case 'spinifex':
      out.setRGB(0.62 + 0.14 * hashVal, 0.54 + 0.1 * hashVal, 0.26 + 0.08 * hashVal);
      break;
    case 'lush':
    default:
      out.setRGB(0.22 + 0.12 * hashVal, 0.46 + 0.16 * hashVal, 0.16 + 0.08 * hashVal);
      break;
  }
}

function _matchGrassZone(wedgeIdx, r, phi) {
  const zones = _grassZones[wedgeIdx];
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (r >= z.rMin && r <= z.rMax && phi >= z.phiMin && phi <= z.phiMax) {
      return z;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Per-Frame Update (100% Pure Function of t and camera)
// ---------------------------------------------------------------------------

export function updateFoliage(t, camera) {
  _sharedUniforms.uTime.value = t;
  if (!camera || !_initialized) return;

  _sharedUniforms.uMainCamWorldPos.value.copy(camera.position);

  camera.updateMatrixWorld();
  _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_projScreenMatrix);

  const camX = camera.position.x;
  const camY = camera.position.y;
  const camZ = camera.position.z;

  for (let w = 0; w < NUM_WEDGES; w++) {
    // 1. Spatial-cell frustum & LOD range culling
    const cells = _wedgeCells[w];
    for (let c = 0; c < cells.length; c++) {
      const cell = cells[c];
      wedgeLocalToWorld(w, cell.center, t, _tmpVec);
      _tmpSphere.set(_tmpVec, cell.radius);

      const inFrustum = _frustum.intersectsSphere(_tmpSphere);
      if (!inFrustum) {
        for (let m = 0; m < cell.meshes.length; m++) {
          cell.meshes[m].mesh.visible = false;
        }
        continue;
      }

      const centerDist = Math.hypot(_tmpVec.x - camX, _tmpVec.y - camY, _tmpVec.z - camZ);
      const minDist = Math.max(0, centerDist - cell.radius);
      const maxDist = centerDist + cell.radius;

      for (let m = 0; m < cell.meshes.length; m++) {
        const entry = cell.meshes[m];
        if (entry.lod === 0) {
          entry.mesh.visible = minDist <= LOD0_MAX;
        } else if (entry.lod === 1) {
          entry.mesh.visible = maxDist >= LOD1_MIN && minDist <= LOD1_MAX;
        } else {
          entry.mesh.visible = maxDist >= LOD2_MIN && minDist <= LOD2_MAX;
        }
      }
    }

    // 2. Deterministic 3 concentric grass/crop rings snapped to fixed wedge-local grid (ix, iz)
    const rings = _wedgeGrassRings[w];
    if (!rings.length) continue;

    worldToWedgeLocal(w, camera.position, t, _tmpCamLocal);
    const { r: camR, phi: camPhi } = localToPolar(_tmpCamLocal.x, _tmpCamLocal.z);

    // Quick coarse bounds check against wedge + 140m margin
    const nearWedge =
      camR >= R_INNER_LOCAL - 140 &&
      camR <= R_OUTER_LOCAL + 140 &&
      Math.abs(camPhi) <= WEDGE_HALF_ANGLE + 140 / Math.max(100, camR);

    let showRings = nearWedge && _grassZones[w].length > 0;
    if (showRings) {
      const gCam = getRenderedMeshHeight(w, _tmpCamLocal.x, _tmpCamLocal.z);
      if (_tmpCamLocal.y - gCam > 145) showRings = false;
    }

    if (!showRings) {
      for (let rIdx = 0; rIdx < rings.length; rIdx++) {
        rings[rIdx].mesh.count = 0;
        rings[rIdx].mesh.visible = false;
      }
      continue;
    }

    for (let rIdx = 0; rIdx < rings.length; rIdx++) {
      const ring = rings[rIdx];
      const step = ring.cellStep;
      const rInner = ring.rMin;
      const rOuter = ring.rMax;
      const ixMin = Math.floor((_tmpCamLocal.x - rOuter) / step);
      const ixMax = Math.ceil((_tmpCamLocal.x + rOuter) / step);
      const izMin = Math.floor((_tmpCamLocal.z - rOuter) / step);
      const izMax = Math.ceil((_tmpCamLocal.z + rOuter) / step);

      let count = 0;
      const maxC = ring.maxCount;
      const mesh = ring.mesh;

      for (let iz = izMin; iz <= izMax && count < maxC; iz++) {
        for (let ix = ixMin; ix <= ixMax && count < maxC; ix++) {
          const h0 = hash2(ix, iz, ring.seed);
          const h1 = hash2(ix, iz, ring.seed + 19);
          const gx = (ix + 0.15 + 0.7 * h0) * step;
          const gz = (iz + 0.15 + 0.7 * h1) * step;

          const dist = Math.hypot(gx - _tmpCamLocal.x, gz - _tmpCamLocal.z);
          if (dist < rInner || dist >= rOuter) continue;

          const { r, phi } = localToPolar(gx, gz);
          if (r < R_INNER_LOCAL + 2 || r > R_OUTER_LOCAL - 2 || Math.abs(phi) > WEDGE_HALF_ANGLE - 0.004) {
            continue;
          }

          const zone = _matchGrassZone(w, r, phi);
          if (!zone) continue;

          const hDen = hash2(ix, iz, ring.seed + 53);
          if (hDen > zone.density) continue;

          const waterY = getWaterLevel(w, gx, gz);
          if (waterY !== null && zone.type !== 'rice') continue;
          if (zone.type === 'rice' && waterY === null) continue;

          const gy = waterY !== null ? waterY - 0.12 : getRenderedMeshHeight(w, gx, gz);
          // Avoid steep vertical cliff faces
          if (zone.type !== 'rice') {
            const biome = getSurfaceBiome(w, gx, gz);
            if (biome.slope > 0.34) continue;
          }

          // Smooth outer-edge taper so blades shrink cleanly to 0 at ring boundary
          const edgeTaper = Math.min(1.0, (rOuter - dist) / 4.5);
          const baseScale = (0.85 + 0.55 * h0) * (rIdx === 0 ? 0.95 : rIdx === 1 ? 1.25 : 1.7) * edgeTaper;
          if (baseScale < 0.05) continue;

          _dummy.position.set(gx, gy, gz);
          _dummy.rotation.set(0, h1 * Math.PI * 2, 0);
          _dummy.scale.set(baseScale, baseScale * (0.85 + 0.4 * hDen), baseScale);
          _dummy.updateMatrix();
          mesh.setMatrixAt(count, _dummy.matrix);

          _getGrassColor(zone.type, h0, _tmpColor);
          mesh.setColorAt(count, _tmpColor);
          count++;
        }
      }

      mesh.count = count;
      mesh.visible = count > 0;
      if (count > 0) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  }
}

export function getFoliageStats() {
  let totalFlora = 0;
  let totalCells = 0;
  for (let w = 0; w < NUM_WEDGES; w++) {
    totalFlora += _floraQueue[w].length;
    totalCells += _wedgeCells[w].length;
  }
  return { totalFlora, totalCells, petalStreams: _petalMeshes.length };
}

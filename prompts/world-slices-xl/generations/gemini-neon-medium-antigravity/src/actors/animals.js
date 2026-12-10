import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  NUM_WEDGES,
  wedgeLocalToWorld,
} from '../core/coords.js';
import { hash2, hash3 } from '../core/prng.js';
import { registerDeferredCSM } from '../core/textures.js';
import { getRenderedMeshHeight, getWaterLevel } from '../terrain/heightfield.js';

export const ANIMAL_SPECIES = [
  'elephant',
  'giraffe',
  'zebra',
  'wildebeest',
  'lion',
  'lion_cub',
  'hippo',
  'crocodile',
  'camel',
  'horse_icelandic',
  'sheep',
  'cow_indian',
  'donkey',
  'kangaroo',
  'monkey',
  'puffin',
  'vulture',
  'condor',
  'cockatoo',
  'toucan',
  'macaw',
  'raven',
  'lizard',
  'koi',
  'sea_turtle',
  'fish_tropical',
  'jellyfish',
  'aardvark',
];

const _animalQueues = Array.from({ length: NUM_WEDGES }, () => []);
const _wedgeAnimalBatches = Array.from({ length: NUM_WEDGES }, () => []);
const _speciesGeoms = new Map();
let _animalMaterial = null;
let _initialized = false;

const _sharedUniforms = {
  uTime: { value: 0 },
};

const _dummy = new THREE.Object3D();
const _tmpVec = new THREE.Vector3();

// ---------------------------------------------------------------------------
// Registry API (M3 <-> M4)
// ---------------------------------------------------------------------------

/**
 * desc: {
 *   species: string,
 *   pathFn?: (t) => { x, z, y?, yaw?, pitch? },
 *   x?: number, z?: number, y?: number,
 *   speed?: number,
 *   phase?: number,
 *   scale?: number,
 *   baseYaw?: number,
 *   hasRider?: boolean,
 * }
 */
export function registerAnimal(wedgeIdx, desc = {}) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES) return null;
  const species = ANIMAL_SPECIES.includes(desc.species) ? desc.species : 'sheep';
  const entry = {
    wedgeIdx,
    species,
    pathFn: typeof desc.pathFn === 'function' ? desc.pathFn : null,
    x: desc.x ?? 0,
    z: desc.z ?? 0,
    y: desc.y,
    speed: desc.speed ?? 0.8,
    phase: desc.phase ?? hash2(Math.round((desc.x ?? 0) * 5), Math.round((desc.z ?? 0) * 5), wedgeIdx * 113 + 7) * Math.PI * 2,
    scale: desc.scale ?? 1.0,
    baseYaw: desc.baseYaw ?? 0,
    hasRider: Boolean(desc.hasRider ?? desc.extra?.hasRider),
  };
  _animalQueues[wedgeIdx].push(entry);
  return entry;
}

// ---------------------------------------------------------------------------
// Sculpted Multi-Part Animal Geometry Helpers (NO boxes!)
// ---------------------------------------------------------------------------
// aJoint = vec4(partId, pivotY, pivotZ, sideSign)
//   partId:
//     0 = torso
//     1 = FL leg, 2 = FR leg, 3 = BL leg, 4 = BR leg
//     5 = neck/head
//     6 = tail
//     7 = elephant trunk
//     8 = L ear/wing/flipper, 9 = R ear/wing/flipper
//     10 = aquatic spine / jellyfish bell

function _tagAnimalPart(geom, partId, pivotY, pivotZ, sideSign, r, g, b, seed = 1) {
  const nonIdx = geom.index ? geom.toNonIndexed() : geom;
  if (nonIdx !== geom) geom.dispose();
  if (!nonIdx.attributes.normal) nonIdx.computeVertexNormals();

  const pos = nonIdx.attributes.position;
  const count = pos.count;
  const joints = new Float32Array(count * 4);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    joints[i * 4] = partId;
    joints[i * 4 + 1] = pivotY;
    joints[i * 4 + 2] = pivotZ;
    joints[i * 4 + 3] = sideSign;

    const n = hash3(
      Math.round(pos.getX(i) * 20),
      Math.round(pos.getY(i) * 20),
      Math.round(pos.getZ(i) * 20),
      seed
    );
    const sh = 0.90 + 0.20 * n;
    colors[i * 3] = Math.min(1, r * sh);
    colors[i * 3 + 1] = Math.min(1, g * sh);
    colors[i * 3 + 2] = Math.min(1, b * sh);
  }

  nonIdx.setAttribute('aJoint', new THREE.BufferAttribute(joints, 4));
  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (!nonIdx.attributes.uv) {
    nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return nonIdx;
}

function _ellipsoid(rx, ry, rz, segW = 8, segH = 6) {
  const g = new THREE.SphereGeometry(1, segW, segH);
  g.scale(rx, ry, rz);
  return g;
}

function _limb(rTop, rBot, len, seg = 6) {
  const g = new THREE.CylinderGeometry(rTop, rBot, len, seg, 1);
  g.translate(0, -len * 0.5, 0);
  return g;
}

function _buildQuadruped({
  bodyRx, bodyRy, bodyRz, bodyY,
  legRTop, legRBot, legLen, legX, legZf, legZb,
  neckLen, neckTilt, headRx, headRy, headRz, headY, headZ,
  tailLen = 0.7, tailR = 0.04, tailTilt = 0.5,
  colBody, colBelly, colAccent,
  hasHorns = false, hornLen = 0.4,
  hasMane = false, hasHump = false,
  hasSaddle = false, hasRider = false,
  earRx = 0.08, earRy = 0.14, earRz = 0.04,
}) {
  const parts = [];
  const [br, bg, bb] = colBody;
  const [ar, ag, ab] = colAccent || colBody;
  const [lr, lg, lb] = colBelly || colBody;

  // Torso
  const torso = _ellipsoid(bodyRx, bodyRy, bodyRz, 10, 7);
  torso.translate(0, bodyY, 0);
  parts.push(_tagAnimalPart(torso, 0, bodyY, 0, 0, br, bg, bb, 10));

  // Optional camel / zebu hump
  if (hasHump) {
    const hump = _ellipsoid(bodyRx * 0.68, bodyRy * 0.72, bodyRz * 0.42, 8, 6);
    hump.translate(0, bodyY + bodyRy * 0.85, 0.08 * bodyRz);
    parts.push(_tagAnimalPart(hump, 0, bodyY, 0, 0, br * 0.95, bg * 0.95, bb * 0.95, 11));
  }

  // Optional saddle blanket + rider silhouette (for Egyptian camels!)
  if (hasSaddle) {
    const saddle = _ellipsoid(bodyRx * 0.88, bodyRy * 0.25, bodyRz * 0.35, 7, 5);
    saddle.translate(0, bodyY + bodyRy * 1.15, 0);
    parts.push(_tagAnimalPart(saddle, 0, bodyY, 0, 0, 0.76, 0.18, 0.16, 12));
  }
  if (hasRider) {
    const rLegs = _ellipsoid(0.32, 0.30, 0.22, 6, 5);
    rLegs.translate(0, bodyY + bodyRy * 1.32, 0);
    parts.push(_tagAnimalPart(rLegs, 0, bodyY, 0, 0, 0.18, 0.28, 0.46, 13));
    const rTorso = new THREE.CylinderGeometry(0.15, 0.14, 0.48, 7, 1);
    rTorso.translate(0, bodyY + bodyRy * 1.32 + 0.36, 0);
    parts.push(_tagAnimalPart(rTorso, 0, bodyY, 0, 0, 0.88, 0.72, 0.45, 14));
    const rHead = new THREE.SphereGeometry(0.11, 7, 6);
    rHead.translate(0, bodyY + bodyRy * 1.32 + 0.70, 0.02);
    parts.push(_tagAnimalPart(rHead, 0, bodyY, 0, 0, 0.86, 0.68, 0.54, 15));
    const hat = new THREE.CylinderGeometry(0.17, 0.18, 0.05, 8, 1);
    hat.translate(0, bodyY + bodyRy * 1.32 + 0.78, 0.02);
    parts.push(_tagAnimalPart(hat, 0, bodyY, 0, 0, 0.86, 0.78, 0.58, 16));
  }

  // 4 Legs
  const hipY = bodyY - bodyRy * 0.25;
  const legDefs = [
    { id: 1, x: -legX, z: legZf },
    { id: 2, x: legX, z: legZf },
    { id: 3, x: -legX, z: legZb },
    { id: 4, x: legX, z: legZb },
  ];
  for (const l of legDefs) {
    const lgMesh = _limb(legRTop, legRBot, legLen, 6);
    lgMesh.translate(l.x, hipY, l.z);
    parts.push(_tagAnimalPart(lgMesh, l.id, hipY, l.z, l.x < 0 ? -1 : 1, lr, lg, lb, 20 + l.id));
  }

  // Neck
  const neckPivotY = bodyY + bodyRy * 0.35;
  const neckPivotZ = bodyRz * 0.68;
  const neck = new THREE.CylinderGeometry(headRx * 0.68, headRx * 0.92, neckLen, 7, 1);
  neck.translate(0, neckLen * 0.5, 0);
  neck.rotateX(neckTilt);
  neck.translate(0, neckPivotY, neckPivotZ);
  parts.push(_tagAnimalPart(neck, 5, neckPivotY, neckPivotZ, 0, br, bg, bb, 30));

  // Head + Snout
  const head = _ellipsoid(headRx, headRy, headRz, 8, 6);
  head.translate(0, headY, headZ);
  parts.push(_tagAnimalPart(head, 5, neckPivotY, neckPivotZ, 0, br, bg, bb, 31));

  // Ears
  for (let s = -1; s <= 1; s += 2) {
    const ear = _ellipsoid(earRx, earRy, earRz, 5, 4);
    ear.rotateZ(s * 0.35);
    ear.translate(s * (headRx * 0.95), headY + headRy * 0.75, headZ - headRz * 0.25);
    parts.push(_tagAnimalPart(ear, 5, neckPivotY, neckPivotZ, s, ar, ag, ab, 32 + s));
  }

  // Mane
  if (hasMane) {
    const mane = _ellipsoid(headRx * 1.45, headRy * 1.5, headRz * 1.15, 8, 6);
    mane.translate(0, headY - headRy * 0.1, headZ - headRz * 0.45);
    parts.push(_tagAnimalPart(mane, 5, neckPivotY, neckPivotZ, 0, ar, ag, ab, 35));
  }

  // Horns
  if (hasHorns) {
    for (let s = -1; s <= 1; s += 2) {
      const horn = new THREE.CylinderGeometry(0.015, 0.048, hornLen, 5, 1);
      horn.translate(0, hornLen * 0.5, 0);
      horn.rotateZ(s * 0.65);
      horn.rotateX(0.35);
      horn.translate(s * headRx * 0.72, headY + headRy * 0.85, headZ - headRz * 0.2);
      parts.push(_tagAnimalPart(horn, 5, neckPivotY, neckPivotZ, s, ar, ag, ab, 37 + s));
    }
  }

  // Tail
  const tailPivotY = bodyY + bodyRy * 0.35;
  const tailPivotZ = -bodyRz * 0.88;
  const tail = new THREE.CylinderGeometry(tailR * 0.45, tailR, tailLen, 5, 1);
  tail.translate(0, -tailLen * 0.5, 0);
  tail.rotateX(-tailTilt);
  tail.translate(0, tailPivotY, tailPivotZ);
  parts.push(_tagAnimalPart(tail, 6, tailPivotY, tailPivotZ, 0, ar, ag, ab, 40));

  return mergeGeometries(parts, false);
}

function _buildBird({
  bodyRx, bodyRy, bodyRz, bodyY,
  wingLen, wingChord, wingX,
  neckH, headR, beakLen, beakR,
  colBody, colBelly, colWing, colBeak,
  crest = false, longTail = false,
}) {
  const parts = [];
  const [br, bg, bb] = colBody;
  const [lr, lg, lb] = colBelly || colBody;
  const [wr, wg, wb] = colWing || colBody;
  const [kr, kg, kb] = colBeak;

  const body = _ellipsoid(bodyRx, bodyRy, bodyRz, 8, 6);
  body.translate(0, bodyY, 0);
  parts.push(_tagAnimalPart(body, 0, bodyY, 0, 0, br, bg, bb, 100));

  const belly = _ellipsoid(bodyRx * 0.86, bodyRy * 0.72, bodyRz * 0.86, 7, 5);
  belly.translate(0, bodyY - bodyRy * 0.32, 0.02);
  parts.push(_tagAnimalPart(belly, 0, bodyY, 0, 0, lr, lg, lb, 101));

  // Legs
  for (let s = -1; s <= 1; s += 2) {
    const leg = new THREE.CylinderGeometry(0.015, 0.012, bodyY * 0.72, 4, 1);
    leg.translate(s * bodyRx * 0.45, bodyY * 0.36, 0);
    parts.push(_tagAnimalPart(leg, 0, bodyY, 0, s, kr * 0.8, kg * 0.7, kb * 0.5, 103 + s));
  }

  // Head & Beak
  const headY = bodyY + bodyRy * 0.7 + neckH;
  const headZ = bodyRz * 0.75;
  const head = _ellipsoid(headR, headR * 0.95, headR * 1.05, 7, 6);
  head.translate(0, headY, headZ);
  parts.push(_tagAnimalPart(head, 5, bodyY + bodyRy * 0.4, headZ * 0.7, 0, br, bg, bb, 105));

  const beak = new THREE.ConeGeometry(beakR, beakLen, 6, 1);
  beak.rotateX(Math.PI / 2);
  beak.translate(0, headY - headR * 0.1, headZ + headR * 0.7 + beakLen * 0.45);
  parts.push(_tagAnimalPart(beak, 5, bodyY + bodyRy * 0.4, headZ * 0.7, 0, kr, kg, kb, 106));

  if (crest) {
    const cr = new THREE.ConeGeometry(headR * 0.4, headR * 1.4, 5, 1);
    cr.rotateX(-0.45);
    cr.translate(0, headY + headR * 1.1, headZ - headR * 0.2);
    parts.push(_tagAnimalPart(cr, 5, bodyY + bodyRy * 0.4, headZ * 0.7, 0, 0.96, 0.85, 0.18, 107));
  }

  // Tail feathers
  const tLen = longTail ? bodyRz * 2.1 : bodyRz * 1.0;
  const tail = new THREE.BoxGeometry(bodyRx * 0.9, 0.03, tLen);
  tail.rotateX(0.18);
  tail.translate(0, bodyY, -bodyRz * 0.8 - tLen * 0.4);
  parts.push(_tagAnimalPart(tail, 6, bodyY, -bodyRz * 0.8, 0, wr, wg, wb, 108));

  // Wings (partId 8 = Left, 9 = Right)
  for (let s = -1; s <= 1; s += 2) {
    const pid = s < 0 ? 8 : 9;
    const inner = new THREE.BoxGeometry(wingLen * 0.55, 0.04, wingChord);
    inner.translate(s * (wingX + wingLen * 0.275), bodyY + bodyRy * 0.2, 0.02);
    parts.push(_tagAnimalPart(inner, pid, bodyY + bodyRy * 0.2, 0, s, wr, wg, wb, 110 + pid));

    const outer = new THREE.BoxGeometry(wingLen * 0.48, 0.028, wingChord * 0.72);
    outer.rotateY(-s * 0.16);
    outer.translate(s * (wingX + wingLen * 0.76), bodyY + bodyRy * 0.19, -wingChord * 0.12);
    parts.push(_tagAnimalPart(outer, pid, bodyY + bodyRy * 0.2, 0, s, wr * 0.85, wg * 0.85, wb * 0.85, 120 + pid));
  }

  return mergeGeometries(parts, false);
}

function _buildSpeciesGeometry(species) {
  switch (species) {
    case 'elephant': {
      // Real 3.0 m shoulder height!
      const parts = [];
      const torso = _ellipsoid(1.12, 1.15, 1.85, 10, 8);
      torso.translate(0, 2.25, 0);
      parts.push(_tagAnimalPart(torso, 0, 2.25, 0, 0, 0.40, 0.39, 0.38, 1));

      const hipY = 1.75;
      for (const [id, lx, lz] of [[1, -0.58, 1.05], [2, 0.58, 1.05], [3, -0.58, -1.05], [4, 0.58, -1.05]]) {
        const leg = _limb(0.32, 0.26, 1.78, 7);
        leg.translate(lx, hipY, lz);
        parts.push(_tagAnimalPart(leg, id, hipY, lz, lx < 0 ? -1 : 1, 0.38, 0.37, 0.36, 2 + id));
      }

      // Head
      const head = _ellipsoid(0.66, 0.72, 0.68, 9, 7);
      head.translate(0, 2.75, 1.92);
      parts.push(_tagAnimalPart(head, 5, 2.5, 1.65, 0, 0.41, 0.40, 0.39, 8));

      // Large flapping ears (partId 8 & 9)
      for (let s = -1; s <= 1; s += 2) {
        const pid = s < 0 ? 8 : 9;
        const ear = _ellipsoid(0.08, 0.74, 0.56, 6, 5);
        ear.rotateY(s * 0.35);
        ear.translate(s * 0.74, 2.78, 1.68);
        parts.push(_tagAnimalPart(ear, pid, 2.78, 1.68, s, 0.42, 0.40, 0.39, 10 + pid));
      }

      // Curved ivory tusks
      for (let s = -1; s <= 1; s += 2) {
        const tusk = new THREE.CylinderGeometry(0.025, 0.085, 1.25, 6, 3);
        tusk.rotateX(1.18);
        tusk.rotateY(s * 0.18);
        tusk.translate(s * 0.28, 2.25, 2.65);
        parts.push(_tagAnimalPart(tusk, 5, 2.5, 1.65, s, 0.94, 0.90, 0.78, 14 + s));
      }

      // Segmented trunk (partId 7, pivot at (0, 2.42, 2.46))
      const trunk = new THREE.CylinderGeometry(0.09, 0.19, 1.85, 7, 5);
      trunk.translate(0, -0.92, 0);
      trunk.rotateX(-0.22);
      trunk.translate(0, 2.42, 2.46);
      parts.push(_tagAnimalPart(trunk, 7, 2.42, 2.46, 0, 0.40, 0.39, 0.38, 18));

      const tail = new THREE.CylinderGeometry(0.03, 0.05, 1.15, 5, 1);
      tail.translate(0, -0.57, 0);
      tail.rotateX(-0.25);
      tail.translate(0, 2.35, -1.78);
      parts.push(_tagAnimalPart(tail, 6, 2.35, -1.78, 0, 0.35, 0.34, 0.33, 19));

      return { geom: mergeGeometries(parts, false), gait: 1, pattern: 0 };
    }

    case 'giraffe':
      return {
        geom: _buildQuadruped({
          bodyRx: 0.48, bodyRy: 0.56, bodyRz: 0.98, bodyY: 2.35,
          legRTop: 0.12, legRBot: 0.06, legLen: 2.15, legX: 0.28, legZf: 0.65, legZb: -0.65,
          neckLen: 2.35, neckTilt: 0.32, headRx: 0.18, headRy: 0.18, headRz: 0.32, headY: 4.55, headZ: 1.55,
          tailLen: 0.95, tailR: 0.03,
          colBody: [0.88, 0.74, 0.46], colBelly: [0.90, 0.80, 0.56], colAccent: [0.42, 0.26, 0.14],
          hasHorns: true, hornLen: 0.22,
        }),
        gait: 0,
        pattern: 2, // giraffe spots!
      };

    case 'zebra':
      return {
        geom: _buildQuadruped({
          bodyRx: 0.36, bodyRy: 0.38, bodyRz: 0.78, bodyY: 1.12,
          legRTop: 0.09, legRBot: 0.05, legLen: 0.96, legX: 0.20, legZf: 0.52, legZb: -0.52,
          neckLen: 0.68, neckTilt: 0.52, headRx: 0.14, headRy: 0.16, headRz: 0.26, headY: 1.62, headZ: 0.95,
          colBody: [0.92, 0.92, 0.90], colBelly: [0.90, 0.90, 0.88], colAccent: [0.15, 0.15, 0.16],
          hasMane: false,
        }),
        gait: 0,
        pattern: 1, // zebra stripes!
      };

    case 'wildebeest':
      return {
        geom: _buildQuadruped({
          bodyRx: 0.40, bodyRy: 0.42, bodyRz: 0.82, bodyY: 1.15,
          legRTop: 0.09, legRBot: 0.048, legLen: 0.98, legX: 0.22, legZf: 0.55, legZb: -0.55,
          neckLen: 0.52, neckTilt: 0.75, headRx: 0.18, headRy: 0.22, headRz: 0.26, headY: 1.42, headZ: 0.98,
          colBody: [0.30, 0.28, 0.26], colBelly: [0.24, 0.22, 0.20], colAccent: [0.16, 0.14, 0.12],
          hasHorns: true, hornLen: 0.42, hasMane: true,
        }),
        gait: 0,
        pattern: 0,
      };

    case 'lion':
      return {
        geom: _buildQuadruped({
          bodyRx: 0.34, bodyRy: 0.34, bodyRz: 0.76, bodyY: 0.92,
          legRTop: 0.095, legRBot: 0.06, legLen: 0.76, legX: 0.20, legZf: 0.50, legZb: -0.50,
          neckLen: 0.42, neckTilt: 0.68, headRx: 0.18, headRy: 0.18, headRz: 0.22, headY: 1.18, headZ: 0.88,
          tailLen: 0.85, tailR: 0.032,
          colBody: [0.76, 0.60, 0.34], colBelly: [0.78, 0.65, 0.40], colAccent: [0.38, 0.24, 0.12],
          hasMane: true,
        }),
        gait: 0,
        pattern: 0,
      };

    case 'lion_cub':
      return {
        geom: _buildQuadruped({
          bodyRx: 0.18, bodyRy: 0.18, bodyRz: 0.40, bodyY: 0.48,
          legRTop: 0.055, legRBot: 0.038, legLen: 0.40, legX: 0.11, legZf: 0.26, legZb: -0.26,
          neckLen: 0.22, neckTilt: 0.62, headRx: 0.11, headRy: 0.11, headRz: 0.13, headY: 0.62, headZ: 0.45,
          tailLen: 0.42, tailR: 0.02,
          colBody: [0.80, 0.64, 0.38], colBelly: [0.84, 0.72, 0.48], colAccent: [0.55, 0.42, 0.24],
        }),
        gait: 5,
        pattern: 0,
      };

    case 'hippo':
      return {
        geom: _buildQuadruped({
          bodyRx: 0.72, bodyRy: 0.64, bodyRz: 1.25, bodyY: 1.02,
          legRTop: 0.21, legRBot: 0.17, legLen: 0.68, legX: 0.42, legZf: 0.72, legZb: -0.72,
          neckLen: 0.38, neckTilt: 1.1, headRx: 0.42, headRy: 0.34, headRz: 0.54, headY: 1.15, headZ: 1.48,
          tailLen: 0.35, tailR: 0.035,
          colBody: [0.42, 0.36, 0.38], colBelly: [0.48, 0.38, 0.38], colAccent: [0.32, 0.28, 0.30],
        }),
        gait: 0,
        pattern: 0,
      };

    case 'camel':
      return {
        geom: _buildQuadruped({
          bodyRx: 0.42, bodyRy: 0.48, bodyRz: 0.92, bodyY: 1.48,
          legRTop: 0.095, legRBot: 0.058, legLen: 1.25, legX: 0.24, legZf: 0.58, legZb: -0.58,
          neckLen: 1.15, neckTilt: 0.45, headRx: 0.15, headRy: 0.16, headRz: 0.28, headY: 2.38, headZ: 1.32,
          tailLen: 0.6, tailR: 0.028,
          colBody: [0.76, 0.60, 0.38], colBelly: [0.78, 0.64, 0.44], colAccent: [0.64, 0.48, 0.30],
          hasHump: true, hasSaddle: true, hasRider: false,
        }),
        gait: 0,
        pattern: 0,
      };

    case 'horse_icelandic':
      return {
        geom: _buildQuadruped({
          bodyRx: 0.35, bodyRy: 0.38, bodyRz: 0.76, bodyY: 1.06,
          legRTop: 0.085, legRBot: 0.05, legLen: 0.88, legX: 0.20, legZf: 0.50, legZb: -0.50,
          neckLen: 0.66, neckTilt: 0.52, headRx: 0.13, headRy: 0.15, headRz: 0.25, headY: 1.56, headZ: 0.92,
          tailLen: 0.72, tailR: 0.045,
          colBody: [0.46, 0.28, 0.18], colBelly: [0.42, 0.26, 0.16], colAccent: [0.18, 0.14, 0.12],
          hasMane: true,
        }),
        gait: 0,
        pattern: 0,
      };

    case 'sheep':
      return {
        geom: _buildQuadruped({
          bodyRx: 0.34, bodyRy: 0.32, bodyRz: 0.52, bodyY: 0.58,
          legRTop: 0.045, legRBot: 0.03, legLen: 0.44, legX: 0.16, legZf: 0.32, legZb: -0.32,
          neckLen: 0.25, neckTilt: 0.65, headRx: 0.10, headRy: 0.11, headRz: 0.16, headY: 0.76, headZ: 0.62,
          tailLen: 0.22, tailR: 0.04,
          colBody: [0.90, 0.88, 0.82], colBelly: [0.22, 0.20, 0.18], colAccent: [0.22, 0.20, 0.18],
        }),
        gait: 0,
        pattern: 0,
      };

    case 'cow_indian':
      return {
        geom: _buildQuadruped({
          bodyRx: 0.38, bodyRy: 0.42, bodyRz: 0.86, bodyY: 1.08,
          legRTop: 0.08, legRBot: 0.048, legLen: 0.88, legX: 0.22, legZf: 0.54, legZb: -0.54,
          neckLen: 0.52, neckTilt: 0.78, headRx: 0.15, headRy: 0.18, headRz: 0.26, headY: 1.38, headZ: 0.98,
          tailLen: 0.72, tailR: 0.025,
          colBody: [0.86, 0.82, 0.74], colBelly: [0.82, 0.78, 0.70], colAccent: [0.42, 0.38, 0.32],
          hasHump: true, hasHorns: true, hornLen: 0.32,
        }),
        gait: 0,
        pattern: 0,
      };

    case 'donkey':
      return {
        geom: _buildQuadruped({
          bodyRx: 0.28, bodyRy: 0.30, bodyRz: 0.62, bodyY: 0.86,
          legRTop: 0.068, legRBot: 0.042, legLen: 0.72, legX: 0.16, legZf: 0.40, legZb: -0.40,
          neckLen: 0.52, neckTilt: 0.58, headRx: 0.11, headRy: 0.13, headRz: 0.22, headY: 1.24, headZ: 0.74,
          tailLen: 0.52, tailR: 0.022,
          colBody: [0.54, 0.50, 0.46], colBelly: [0.68, 0.64, 0.58], colAccent: [0.36, 0.32, 0.28],
          earRx: 0.05, earRy: 0.22, earRz: 0.04,
        }),
        gait: 0,
        pattern: 0,
      };

    case 'aardvark':
      return {
        geom: _buildQuadruped({
          bodyRx: 0.24, bodyRy: 0.24, bodyRz: 0.56, bodyY: 0.42,
          legRTop: 0.065, legRBot: 0.045, legLen: 0.32, legX: 0.14, legZf: 0.32, legZb: -0.32,
          neckLen: 0.24, neckTilt: 1.15, headRx: 0.08, headRy: 0.08, headRz: 0.24, headY: 0.42, headZ: 0.74,
          tailLen: 0.62, tailR: 0.085, tailTilt: 0.9,
          colBody: [0.56, 0.44, 0.38], colBelly: [0.48, 0.38, 0.32], colAccent: [0.62, 0.48, 0.42],
          earRx: 0.04, earRy: 0.18, earRz: 0.03,
        }),
        gait: 5,
        pattern: 0,
      };

    case 'kangaroo': {
      // Upright hind posture + long tail counterweight + bounding gait
      const parts = [];
      const torso = _ellipsoid(0.28, 0.46, 0.34, 8, 6);
      torso.rotateX(0.32);
      torso.translate(0, 0.88, 0);
      parts.push(_tagAnimalPart(torso, 0, 0.85, 0, 0, 0.68, 0.42, 0.26, 50));

      const neck = new THREE.CylinderGeometry(0.11, 0.15, 0.40, 6, 1);
      neck.rotateX(0.2);
      neck.translate(0, 1.38, 0.16);
      parts.push(_tagAnimalPart(neck, 5, 1.22, 0.1, 0, 0.70, 0.44, 0.28, 51));

      const head = _ellipsoid(0.11, 0.12, 0.20, 7, 5);
      head.translate(0, 1.56, 0.28);
      parts.push(_tagAnimalPart(head, 5, 1.22, 0.1, 0, 0.72, 0.46, 0.30, 52));

      for (let s = -1; s <= 1; s += 2) {
        const ear = _ellipsoid(0.035, 0.14, 0.03, 5, 4);
        ear.rotateZ(s * 0.2);
        ear.translate(s * 0.08, 1.72, 0.22);
        parts.push(_tagAnimalPart(ear, 5, 1.22, 0.1, s, 0.68, 0.42, 0.26, 53 + s));

        // Small forepaws
        const arm = _limb(0.048, 0.032, 0.34, 5);
        arm.rotateX(-0.65);
        arm.translate(s * 0.20, 1.15, 0.18);
        parts.push(_tagAnimalPart(arm, s < 0 ? 1 : 2, 1.15, 0.18, s, 0.68, 0.42, 0.26, 55 + s));

        // Muscular hind haunches + long feet
        const leg = _limb(0.14, 0.06, 0.62, 6);
        leg.rotateX(-0.25);
        leg.translate(s * 0.20, 0.62, -0.05);
        parts.push(_tagAnimalPart(leg, s < 0 ? 3 : 4, 0.62, -0.05, s, 0.66, 0.40, 0.24, 57 + s));

        const foot = new THREE.BoxGeometry(0.08, 0.06, 0.42);
        foot.translate(s * 0.20, 0.04, 0.14);
        parts.push(_tagAnimalPart(foot, s < 0 ? 3 : 4, 0.62, -0.05, s, 0.56, 0.36, 0.22, 59 + s));
      }

      // Long counterweight tail
      const tail = new THREE.CylinderGeometry(0.04, 0.13, 1.15, 6, 1);
      tail.translate(0, -0.57, 0);
      tail.rotateX(-1.12);
      tail.translate(0, 0.58, -0.22);
      parts.push(_tagAnimalPart(tail, 6, 0.58, -0.22, 0, 0.64, 0.39, 0.24, 61));

      return { geom: mergeGeometries(parts, false), gait: 2, pattern: 0 };
    }

    case 'monkey': {
      const parts = [];
      const torso = _ellipsoid(0.14, 0.20, 0.16, 7, 5);
      torso.translate(0, 0.32, 0);
      parts.push(_tagAnimalPart(torso, 0, 0.32, 0, 0, 0.58, 0.46, 0.34, 70));
      const head = _ellipsoid(0.10, 0.10, 0.11, 7, 5);
      head.translate(0, 0.56, 0.08);
      parts.push(_tagAnimalPart(head, 5, 0.48, 0.05, 0, 0.72, 0.58, 0.48, 71));
      for (let s = -1; s <= 1; s += 2) {
        const arm = _limb(0.036, 0.025, 0.28, 5);
        arm.translate(s * 0.13, 0.42, 0.10);
        parts.push(_tagAnimalPart(arm, s < 0 ? 1 : 2, 0.42, 0.10, s, 0.56, 0.44, 0.32, 72 + s));
        const leg = _limb(0.045, 0.03, 0.22, 5);
        leg.translate(s * 0.10, 0.22, -0.06);
        parts.push(_tagAnimalPart(leg, s < 0 ? 3 : 4, 0.22, -0.06, s, 0.56, 0.44, 0.32, 74 + s));
      }
      const tail = new THREE.CylinderGeometry(0.015, 0.025, 0.55, 5, 2);
      tail.translate(0, 0.27, 0);
      tail.rotateX(-0.5);
      tail.translate(0, 0.24, -0.14);
      parts.push(_tagAnimalPart(tail, 6, 0.24, -0.14, 0, 0.52, 0.40, 0.28, 76));
      return { geom: mergeGeometries(parts, false), gait: 5, pattern: 0 };
    }

    case 'crocodile':
    case 'lizard': {
      const isCroc = species === 'crocodile';
      const sc = isCroc ? 1.0 : 0.28;
      const parts = [];
      const body = _ellipsoid(0.32 * sc, 0.16 * sc, 1.25 * sc, 8, 5);
      body.translate(0, 0.22 * sc, 0);
      parts.push(_tagAnimalPart(body, 10, 0.22 * sc, 0, 0, isCroc ? 0.26 : 0.48, isCroc ? 0.34 : 0.42, isCroc ? 0.20 : 0.26, 80));

      const snout = _ellipsoid(0.20 * sc, 0.11 * sc, 0.68 * sc, 7, 5);
      snout.translate(0, 0.22 * sc, 1.58 * sc);
      parts.push(_tagAnimalPart(snout, 10, 0.22 * sc, 0, 0, isCroc ? 0.24 : 0.54, isCroc ? 0.32 : 0.44, isCroc ? 0.18 : 0.26, 81));

      const tail = new THREE.ConeGeometry(0.24 * sc, 1.95 * sc, 6, 4);
      tail.rotateX(-Math.PI / 2);
      tail.translate(0, 0.18 * sc, -2.05 * sc);
      parts.push(_tagAnimalPart(tail, 10, 0.18 * sc, 0, 0, isCroc ? 0.25 : 0.46, isCroc ? 0.33 : 0.40, isCroc ? 0.19 : 0.25, 82));

      for (const [id, lx, lz] of [[1, -0.34 * sc, 0.68 * sc], [2, 0.34 * sc, 0.68 * sc], [3, -0.34 * sc, -0.68 * sc], [4, 0.34 * sc, -0.68 * sc]]) {
        const leg = _limb(0.08 * sc, 0.05 * sc, 0.24 * sc, 5);
        leg.rotateZ((lx < 0 ? -1 : 1) * 0.55);
        leg.translate(lx, 0.20 * sc, lz);
        parts.push(_tagAnimalPart(leg, id, 0.20 * sc, lz, lx < 0 ? -1 : 1, isCroc ? 0.24 : 0.44, isCroc ? 0.32 : 0.38, isCroc ? 0.18 : 0.22, 84 + id));
      }
      return { geom: mergeGeometries(parts, false), gait: 4, pattern: 0 };
    }

    case 'puffin':
      return {
        geom: _buildBird({
          bodyRx: 0.13, bodyRy: 0.16, bodyRz: 0.18, bodyY: 0.22,
          wingLen: 0.24, wingChord: 0.16, wingX: 0.11,
          neckH: 0.08, headR: 0.09, beakLen: 0.12, beakR: 0.048,
          colBody: [0.12, 0.12, 0.14], colBelly: [0.95, 0.95, 0.94],
          colWing: [0.12, 0.12, 0.14], colBeak: [0.96, 0.42, 0.10],
        }),
        gait: 3,
        pattern: 0,
      };

    case 'vulture':
      return {
        geom: _buildBird({
          bodyRx: 0.22, bodyRy: 0.24, bodyRz: 0.42, bodyY: 0.44,
          wingLen: 0.95, wingChord: 0.38, wingX: 0.18,
          neckH: 0.16, headR: 0.09, beakLen: 0.14, beakR: 0.04,
          colBody: [0.22, 0.18, 0.16], colBelly: [0.28, 0.23, 0.20],
          colWing: [0.18, 0.15, 0.14], colBeak: [0.76, 0.62, 0.52],
        }),
        gait: 3,
        pattern: 0,
      };

    case 'condor':
      return {
        geom: _buildBird({
          bodyRx: 0.24, bodyRy: 0.22, bodyRz: 0.52, bodyY: 0.45,
          wingLen: 1.45, wingChord: 0.44, wingX: 0.20,
          neckH: 0.18, headR: 0.10, beakLen: 0.14, beakR: 0.045,
          colBody: [0.14, 0.14, 0.16], colBelly: [0.88, 0.88, 0.90],
          colWing: [0.15, 0.15, 0.17], colBeak: [0.68, 0.52, 0.48],
        }),
        gait: 3,
        pattern: 0,
      };

    case 'cockatoo':
      return {
        geom: _buildBird({
          bodyRx: 0.11, bodyRy: 0.14, bodyRz: 0.20, bodyY: 0.22,
          wingLen: 0.34, wingChord: 0.16, wingX: 0.10,
          neckH: 0.07, headR: 0.075, beakLen: 0.07, beakR: 0.035,
          colBody: [0.94, 0.94, 0.92], colBelly: [0.96, 0.96, 0.94],
          colWing: [0.92, 0.92, 0.88], colBeak: [0.20, 0.20, 0.22],
          crest: true,
        }),
        gait: 3,
        pattern: 0,
      };

    case 'toucan':
      return {
        geom: _buildBird({
          bodyRx: 0.12, bodyRy: 0.14, bodyRz: 0.22, bodyY: 0.22,
          wingLen: 0.30, wingChord: 0.15, wingX: 0.11,
          neckH: 0.06, headR: 0.08, beakLen: 0.24, beakR: 0.055,
          colBody: [0.10, 0.10, 0.12], colBelly: [0.95, 0.80, 0.14],
          colWing: [0.12, 0.12, 0.14], colBeak: [0.96, 0.54, 0.08],
        }),
        gait: 3,
        pattern: 0,
      };

    case 'macaw':
      return {
        geom: _buildBird({
          bodyRx: 0.11, bodyRy: 0.13, bodyRz: 0.22, bodyY: 0.22,
          wingLen: 0.42, wingChord: 0.18, wingX: 0.10,
          neckH: 0.07, headR: 0.075, beakLen: 0.08, beakR: 0.038,
          colBody: [0.88, 0.14, 0.12], colBelly: [0.90, 0.18, 0.14],
          colWing: [0.12, 0.38, 0.86], colBeak: [0.90, 0.85, 0.72],
          longTail: true,
        }),
        gait: 3,
        pattern: 0,
      };

    case 'raven':
      return {
        geom: _buildBird({
          bodyRx: 0.11, bodyRy: 0.13, bodyRz: 0.24, bodyY: 0.22,
          wingLen: 0.44, wingChord: 0.18, wingX: 0.10,
          neckH: 0.07, headR: 0.072, beakLen: 0.09, beakR: 0.03,
          colBody: [0.10, 0.11, 0.13], colBelly: [0.12, 0.12, 0.15],
          colWing: [0.11, 0.12, 0.14], colBeak: [0.14, 0.14, 0.16],
        }),
        gait: 3,
        pattern: 0,
      };

    case 'koi': {
      const parts = [];
      const body = _ellipsoid(0.10, 0.12, 0.34, 8, 6);
      parts.push(_tagAnimalPart(body, 10, 0, 0, 0, 0.94, 0.42, 0.12, 130));
      const tail = new THREE.BoxGeometry(0.02, 0.18, 0.20);
      tail.translate(0, 0, -0.38);
      parts.push(_tagAnimalPart(tail, 10, 0, 0, 0, 0.96, 0.94, 0.90, 131));
      for (let s = -1; s <= 1; s += 2) {
        const fin = new THREE.BoxGeometry(0.14, 0.015, 0.10);
        fin.rotateY(s * 0.45);
        fin.translate(s * 0.12, -0.04, 0.08);
        parts.push(_tagAnimalPart(fin, 10, 0, 0, s, 0.96, 0.92, 0.88, 132 + s));
      }
      return { geom: mergeGeometries(parts, false), gait: 4, pattern: 3 };
    }

    case 'fish_tropical': {
      const parts = [];
      const body = _ellipsoid(0.05, 0.12, 0.18, 7, 5);
      parts.push(_tagAnimalPart(body, 10, 0, 0, 0, 0.95, 0.72, 0.14, 140));
      const tail = new THREE.BoxGeometry(0.015, 0.14, 0.10);
      tail.translate(0, 0, -0.20);
      parts.push(_tagAnimalPart(tail, 10, 0, 0, 0, 0.16, 0.56, 0.88, 141));
      return { geom: mergeGeometries(parts, false), gait: 4, pattern: 4 };
    }

    case 'sea_turtle': {
      const parts = [];
      const shell = _ellipsoid(0.46, 0.18, 0.58, 9, 6);
      parts.push(_tagAnimalPart(shell, 0, 0, 0, 0, 0.24, 0.40, 0.22, 150));
      const head = _ellipsoid(0.12, 0.10, 0.18, 7, 5);
      head.translate(0, 0.02, 0.66);
      parts.push(_tagAnimalPart(head, 5, 0, 0.5, 0, 0.34, 0.46, 0.26, 151));
      for (let s = -1; s <= 1; s += 2) {
        const pid = s < 0 ? 8 : 9;
        const fFlip = _ellipsoid(0.36, 0.03, 0.14, 6, 4);
        fFlip.rotateY(-s * 0.42);
        fFlip.translate(s * 0.56, -0.02, 0.26);
        parts.push(_tagAnimalPart(fFlip, pid, 0, 0.26, s, 0.32, 0.44, 0.25, 152 + pid));
        const rFlip = _ellipsoid(0.16, 0.025, 0.12, 5, 4);
        rFlip.rotateY(s * 0.5);
        rFlip.translate(s * 0.30, -0.04, -0.52);
        parts.push(_tagAnimalPart(rFlip, 0, 0, 0, s, 0.30, 0.42, 0.24, 155 + s));
      }
      return { geom: mergeGeometries(parts, false), gait: 4, pattern: 0 };
    }

    case 'jellyfish': {
      const parts = [];
      const bell = new THREE.SphereGeometry(0.28, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
      bell.scale(1.0, 0.78, 1.0);
      parts.push(_tagAnimalPart(bell, 10, 0, 0, 0, 0.82, 0.68, 0.98, 160));
      for (let t = 0; t < 6; t++) {
        const a = (t / 6) * Math.PI * 2;
        const tent = new THREE.CylinderGeometry(0.018, 0.006, 0.72, 4, 3);
        tent.translate(Math.cos(a) * 0.14, -0.36, Math.sin(a) * 0.14);
        parts.push(_tagAnimalPart(tent, 6, 0, 0, 0, 0.94, 0.58, 0.88, 162 + t));
      }
      return { geom: mergeGeometries(parts, false), gait: 4, pattern: 5 };
    }

    default:
      return _buildSpeciesGeometry('sheep');
  }
}

function _getSpeciesSpec(species, hasRider = false) {
  const key = species === 'camel' && hasRider ? 'camel_rider' : species;
  if (!_speciesGeoms.has(key)) {
    if (key === 'camel_rider') {
      const spec = {
        geom: _buildQuadruped({
          bodyRx: 0.42, bodyRy: 0.48, bodyRz: 0.92, bodyY: 1.48,
          legRTop: 0.095, legRBot: 0.058, legLen: 1.25, legX: 0.24, legZf: 0.58, legZb: -0.58,
          neckLen: 1.15, neckTilt: 0.45, headRx: 0.15, headRy: 0.16, headRz: 0.28, headY: 2.38, headZ: 1.32,
          tailLen: 0.6, tailR: 0.028,
          colBody: [0.76, 0.60, 0.38], colBelly: [0.78, 0.64, 0.44], colAccent: [0.64, 0.48, 0.30],
          hasHump: true, hasSaddle: true, hasRider: true,
        }),
        gait: 0,
        pattern: 0,
      };
      _speciesGeoms.set(key, spec);
    } else {
      _speciesGeoms.set(key, _buildSpeciesGeometry(species));
    }
  }
  return _speciesGeoms.get(key);
}

// ---------------------------------------------------------------------------
// Articulated Wildlife Shader (registerDeferredCSM)
// ---------------------------------------------------------------------------

function _getAnimalMaterial() {
  if (_animalMaterial) return _animalMaterial;

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.03,
  });

  const patchFn = (shader) => {
    shader.uniforms.uTime = _sharedUniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aJoint;
        attribute float aPhase;
        attribute float aSpeed;
        attribute float aGait;
        attribute float aPattern;
        uniform float uTime;
        varying vec3 vAnimalLocalPos;
        varying float vPattern;
        varying float vAnimPhase;

        vec3 aRotX(vec3 p, float py, float pz, float ang) {
          float c = cos(ang); float s = sin(ang);
          float dy = p.y - py; float dz = p.z - pz;
          return vec3(p.x, py + dy * c - dz * s, pz + dy * s + dz * c);
        }
        vec3 aRotZ(vec3 p, float px, float py, float ang) {
          float c = cos(ang); float s = sin(ang);
          float dx = p.x - px; float dy = p.y - py;
          return vec3(px + dx * c - dy * s, py + dx * s + dy * c, p.z);
        }
        `
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vAnimalLocalPos = position;
        vPattern = aPattern;
        vAnimPhase = aPhase;

        int part = int(aJoint.x + 0.5);
        float pivY = aJoint.y;
        float pivZ = aJoint.z;
        float side = aJoint.w;
        int gait = int(aGait + 0.5);
        float moveAmp = smoothstep(0.02, 0.25, aSpeed);
        float cyc = uTime * max(0.35, aSpeed) * 3.8 + aPhase;

        if (gait == 0 || gait == 1) {
          // Quadruped & Elephant
          float stride = sin(cyc) * 0.42 * moveAmp;
          if (part == 1 || part == 4) transformed = aRotX(transformed, pivY, pivZ, stride);
          if (part == 2 || part == 3) transformed = aRotX(transformed, pivY, pivZ, -stride);
          if (part == 5) {
            float graze = (1.0 - moveAmp) * (0.28 + 0.14 * sin(uTime * 1.1 + aPhase));
            transformed = aRotX(transformed, pivY, pivZ, graze + 0.06 * sin(cyc));
          }
          if (part == 6) {
            transformed = aRotZ(transformed, 0.0, pivY, sin(uTime * 2.4 + aPhase) * 0.22);
          }
          if (gait == 1 && part == 7) {
            // Swinging elephant trunk weighted by distance from root
            float distT = clamp((pivY - transformed.y) / 1.8, 0.0, 1.0);
            transformed.x += sin(uTime * 1.5 + aPhase) * 0.38 * distT;
            transformed.z += cos(uTime * 1.2 + aPhase) * 0.28 * distT;
          }
          if (gait == 1 && (part == 8 || part == 9)) {
            float flap = 0.18 + 0.16 * sin(uTime * 1.6 + aPhase);
            transformed = aRotZ(transformed, side * 0.65, pivY, side * flap);
          }
          transformed.y += abs(cos(cyc)) * 0.04 * moveAmp;
        } else if (gait == 2) {
          // Kangaroo bounding tuck + tail counterweight
          float hop = sin(uTime * max(0.4, aSpeed) * 2.4 + aPhase);
          if (part == 3 || part == 4) transformed = aRotX(transformed, pivY, pivZ, hop * 0.48 * moveAmp);
          if (part == 6) transformed = aRotX(transformed, pivY, pivZ, -hop * 0.35 * moveAmp);
        } else if (gait == 3) {
          // Bird wingbeat / soaring
          if (part == 8 || part == 9) {
            float soarMod = 0.35 + 0.65 * max(0.0, sin(uTime * 0.55 + aPhase));
            float flap = sin(uTime * 6.8 + aPhase) * 0.65 * soarMod * moveAmp;
            transformed = aRotZ(transformed, side * 0.15, pivY, -side * flap);
          }
          if (part == 5) {
            transformed = aRotX(transformed, pivY, pivZ, 0.12 * sin(uTime * 1.8 + aPhase));
          }
        } else if (gait == 4) {
          // Aquatic / Reptile swim + Jellyfish pulse
          if (aPattern > 4.5) {
            // Jellyfish radial bell pulse
            float pulse = 1.0 + 0.18 * sin(uTime * 2.6 + aPhase);
            if (part == 10) {
              transformed.xz *= pulse;
              transformed.y *= (1.0 / sqrt(pulse));
            } else if (part == 6) {
              transformed.x += sin(uTime * 2.6 - transformed.y * 5.0 + aPhase) * 0.06;
            }
          } else if (part == 8 || part == 9) {
            // Sea turtle sweeping flippers
            float stroke = sin(uTime * 2.2 + aPhase) * 0.55;
            transformed = aRotZ(transformed, side * 0.35, pivY, -side * stroke);
          } else if (part == 10) {
            // Fish / Koi / Croc / Lizard lateral undulation
            float tailWeight = smoothstep(0.6, -1.5, transformed.z);
            transformed.x += sin(uTime * 5.2 - transformed.z * 3.8 + aPhase) * (0.08 + 0.14 * tailWeight);
          }
        } else {
          // Idle / resting breathing
          if (part == 0) transformed.y += sin(uTime * 1.6 + aPhase) * 0.012;
          if (part == 6) transformed = aRotZ(transformed, 0.0, pivY, sin(uTime * 1.8 + aPhase) * 0.14);
        }
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vAnimalLocalPos;
        varying float vPattern;
        varying float vAnimPhase;
        `
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vPattern > 0.5 && vPattern < 1.5) {
          // Zebra stripes
          float st = sin(vAnimalLocalPos.z * 26.0 + abs(vAnimalLocalPos.x) * 8.0 + sin(vAnimalLocalPos.y * 6.0) * 1.5);
          float band = smoothstep(-0.15, 0.15, st);
          diffuseColor.rgb = mix(vec3(0.11, 0.11, 0.12), vec3(0.92, 0.91, 0.88), band);
        } else if (vPattern >= 1.5 && vPattern < 2.5) {
          // Giraffe blotches
          float cx = floor(vAnimalLocalPos.x * 5.5);
          float cy = floor(vAnimalLocalPos.y * 4.5);
          float cz = floor(vAnimalLocalPos.z * 5.5);
          float h = fract(sin(dot(vec3(cx, cy, cz), vec3(12.98, 78.23, 37.71))) * 43758.54);
          if (h > 0.42 && vAnimalLocalPos.y > 0.9) {
            diffuseColor.rgb *= vec3(0.56, 0.36, 0.22);
          }
        } else if (vPattern >= 2.5 && vPattern < 3.5) {
          // Koi calico patches
          float k = sin(vAnimalLocalPos.z * 16.0 + vAnimPhase * 3.0) * cos(vAnimalLocalPos.x * 24.0);
          if (k > 0.25) diffuseColor.rgb = vec3(0.94, 0.32, 0.08);
          else if (k < -0.45) diffuseColor.rgb = vec3(0.14, 0.14, 0.16);
          else diffuseColor.rgb = vec3(0.95, 0.94, 0.92);
        } else if (vPattern >= 3.5 && vPattern < 4.5) {
          // Tropical reef fish bands
          float tb = sin(vAnimalLocalPos.z * 32.0 + vAnimPhase * 2.0);
          diffuseColor.rgb = mix(vec3(0.96, 0.72, 0.12), vec3(0.14, 0.48, 0.88), smoothstep(-0.2, 0.2, tb));
        } else if (vPattern >= 4.5) {
          // Jellyfish translucent bioluminescent tint
          diffuseColor.rgb = mix(vec3(0.58, 0.78, 0.98), vec3(0.96, 0.56, 0.86), 0.5 + 0.5 * sin(vAnimalLocalPos.y * 8.0));
        }
        `
      );
  };

  mat.onBeforeCompile = (shader, renderer) => patchFn(shader, renderer);
  mat.customProgramCacheKey = () => 'nocsm_animals_rig';
  registerDeferredCSM(mat, patchFn, 'animals_rig');
  _animalMaterial = mat;
  return mat;
}

// ---------------------------------------------------------------------------
// Init & Update
// ---------------------------------------------------------------------------

export function initAnimals(wedgeGroups) {
  if (_initialized) return;
  const mat = _getAnimalMaterial();

  for (let w = 0; w < NUM_WEDGES; w++) {
    const group = wedgeGroups && wedgeGroups[w] ? wedgeGroups[w] : new THREE.Group();
    const list = _animalQueues[w];
    if (!list.length) continue;

    // Group by (species, hasRider)
    const byKey = new Map();
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      const key = it.species === 'camel' && it.hasRider ? 'camel_rider' : it.species;
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push(it);
    }

    const batches = [];
    for (const [key, items] of byKey.entries()) {
      const sample = items[0];
      const spec = _getSpeciesSpec(sample.species, sample.hasRider);
      const geom = spec.geom.clone();
      const count = items.length;

      const phases = new Float32Array(count);
      const speeds = new Float32Array(count);
      const gaits = new Float32Array(count);
      const patterns = new Float32Array(count);

      const mesh = new THREE.InstancedMesh(geom, mat, count);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

      for (let i = 0; i < count; i++) {
        const a = items[i];
        phases[i] = a.phase;
        speeds[i] = a.speed;
        gaits[i] = spec.gait;
        patterns[i] = spec.pattern;

        const p = a.pathFn ? a.pathFn(0) : { x: a.x, z: a.z, y: a.y, yaw: a.baseYaw };
        const x = p.x ?? a.x;
        const z = p.z ?? a.z;
        const y = p.y !== undefined ? p.y : a.y !== undefined ? a.y : getRenderedMeshHeight(w, x, z);

        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;

        _dummy.position.set(x, y, z);
        _dummy.rotation.set(0, p.yaw ?? a.baseYaw, 0);
        _dummy.scale.setScalar(a.scale);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      }

      geom.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
      geom.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speeds, 1));
      geom.setAttribute('aGait', new THREE.InstancedBufferAttribute(gaits, 1));
      geom.setAttribute('aPattern', new THREE.InstancedBufferAttribute(patterns, 1));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.name = `animals_w${w}_${key}`;
      group.add(mesh);

      const center = new THREE.Vector3(0.5 * (minX + maxX), 25, 0.5 * (minZ + maxZ));
      const radius = Math.hypot(maxX - center.x, maxZ - center.z) + 280;

      batches.push({
        mesh,
        items,
        spec,
        center,
        radius,
        hasDynamic: items.some((it) => it.pathFn !== null || (it.species === 'kangaroo' && it.speed > 0.1)),
      });
    }

    _wedgeAnimalBatches[w] = batches;
  }

  _initialized = true;
}

export function updateAnimals(t, camera) {
  _sharedUniforms.uTime.value = t;
  if (!_initialized) return;

  const camX = camera ? camera.position.x : 0;
  const camY = camera ? camera.position.y : 0;
  const camZ = camera ? camera.position.z : 0;

  for (let w = 0; w < NUM_WEDGES; w++) {
    const batches = _wedgeAnimalBatches[w];
    for (let b = 0; b < batches.length; b++) {
      const batch = batches[b];
      if (camera) {
        wedgeLocalToWorld(w, batch.center, t, _tmpVec);
        const d = Math.hypot(_tmpVec.x - camX, _tmpVec.y - camY, _tmpVec.z - camZ);
        const vis = d - batch.radius < 1400;
        batch.mesh.visible = vis;
        if (!vis) continue;
      }

      if (!batch.hasDynamic) continue;

      const items = batch.items;
      const mesh = batch.mesh;
      for (let i = 0; i < items.length; i++) {
        const a = items[i];
        const p = a.pathFn ? a.pathFn(t) : { x: a.x, z: a.z, y: a.y, yaw: a.baseYaw };
        const x = p.x ?? a.x;
        const z = p.z ?? a.z;

        let y;
        if (p.y !== undefined) {
          y = p.y;
        } else if (a.y !== undefined) {
          y = a.y;
        } else {
          const gy = getRenderedMeshHeight(w, x, z);
          if (a.species === 'hippo' || a.species === 'crocodile') {
            const wy = getWaterLevel(w, x, z);
            const sub = a.species === 'hippo' ? 0.95 : 0.14;
            y = wy !== null ? Math.max(gy, wy - sub) : gy;
          } else {
            y = gy;
          }
        }

        let pitch = p.pitch ?? 0;
        if (a.species === 'kangaroo' && a.speed > 0.1) {
          const hopWave = Math.abs(Math.sin(t * a.speed * 2.4 + a.phase));
          y += hopWave * 1.15 * a.scale;
          pitch = (0.5 - hopWave) * 0.28;
        }

        let yaw = p.yaw;
        if (yaw === undefined && a.pathFn) {
          const pNext = a.pathFn(t + 0.05);
          const dx = (pNext.x ?? x) - x;
          const dz = (pNext.z ?? z) - z;
          yaw = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : a.baseYaw;
        } else if (yaw === undefined) {
          yaw = a.baseYaw;
        }

        _dummy.position.set(x, y, z);
        _dummy.rotation.set(pitch, yaw, 0);
        _dummy.scale.setScalar(a.scale);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

export function getAnimalsStats() {
  let count = 0;
  for (let w = 0; w < NUM_WEDGES; w++) count += _animalQueues[w].length;
  return { totalAnimals: count };
}

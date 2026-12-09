import * as THREE from 'three';
import {
  NUM_WEDGES,
  WEDGE_HALF_ANGLE,
  R_INNER_LOCAL,
  R_OUTER_LOCAL,
  SLAB_BOTTOM,
  polarToLocal,
} from '../core/coords.js';
import { fbm2D, fbm3D, createPRNG, nextFrame } from '../core/prng.js';
import { getMaterialTextures, attachCSM } from '../core/textures.js';
import {
  getBoundarySamples,
  getWaterLevel,
  evalCountryDetailAnalytical,
} from './heightfield.js';

const WALL_NY = 22;
const UNDERSIDE_NR = 44;
const UNDERSIDE_NPHI = 32;

const _alcovesByWedge = Array.from({ length: NUM_WEDGES }, () => []);
const _cutFaceStates = new Array(NUM_WEDGES).fill(null);
const _cutFaceMaterials = new Array(NUM_WEDGES).fill(null);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

// ---------------------------------------------------------------------------
// Buried Secret Alcove Registry (M1 <-> M4)
// ---------------------------------------------------------------------------

/**
 * Register a buried cut-face secret chamber.
 * face: 'ccw' (phi=-pi/8) | 'cw' (phi=+pi/8) | 'outer' (r=2200)
 * rCenter: radial coordinate (m) for ccw/cw, or phiCenter (rad) / rCenter for outer
 * yCenter: vertical center (m)
 * width: horizontal opening width (m)
 * height: vertical opening height (m)
 * depth: recessed depth into the wedge rock (m)
 */
export function registerCutFaceAlcove(desc) {
  if (!desc || typeof desc.wedgeIdx !== 'number') return null;
  const i = desc.wedgeIdx;
  if (i < 0 || i >= NUM_WEDGES) return null;

  const entry = {
    wedgeIdx: i,
    face: desc.face || 'cw',
    rCenter: desc.rCenter ?? 1400,
    phiCenter: desc.phiCenter ?? 0,
    yCenter: desc.yCenter ?? -45,
    width: Math.max(4, desc.width ?? 18),
    height: Math.max(4, desc.height ?? 14),
    depth: Math.max(4, desc.depth ?? 14),
  };
  _alcovesByWedge[i].push(entry);

  // If cut faces are already built for this wedge, immediately rebuild the affected face
  if (_cutFaceStates[i]) {
    _rebuildSingleFace(i, entry.face);
  }
  return entry;
}

export function getCutFaceAlcoves(wedgeIdx) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES) return [];
  return _alcovesByWedge[wedgeIdx];
}

// ---------------------------------------------------------------------------
// Jagged Multi-Tiered Broken-Rock Underside Height
// ---------------------------------------------------------------------------

export function getUndersideHeight(wedgeIdx, xLocal, zLocal) {
  const r = Math.hypot(xLocal, -zLocal);
  const tInner = smoothstep(R_INNER_LOCAL, 380, r);
  const tOuter = 1 - smoothstep(1950, R_OUTER_LOCAL, r);

  // Base thickness tapers smoothly near core (y ~ -485) and jagged overhangs at outer rim
  const baseBottom = lerp(-485, SLAB_BOTTOM, tInner);
  const macro = fbm2D(xLocal * 0.0032, zLocal * 0.0032, 3, 2.05, 0.52, 4100 + wedgeIdx * 31);
  const spires = fbm2D(xLocal * 0.011, zLocal * 0.011, 3, 2.1, 0.5, 4200 + wedgeIdx * 31);

  // Multi-tiered rock cleavage steps
  const stepped = Math.round((macro * 0.65 + spires * 0.35) * 4) / 4;
  const spireDepth = (stepped * 62 - Math.abs(spires) * 28) * (0.45 + 0.55 * tInner) * (0.75 + 0.25 * tOuter);
  return clamp(baseBottom + spireDepth, -620, -475);
}

// ---------------------------------------------------------------------------
// Geological Cross-Section Shader (attachCSM)
// ---------------------------------------------------------------------------

// [baseRock, midStrata, deepRock, topSoil]
const COUNTRY_GEOLOGY_MATS = [
  ['rock_volcanic', 'rock_basalt', 'rock_granite', 'soil_dark'], // 0: Japan
  ['rock_limestone', 'rock_sandstone', 'rock_granite', 'sand_gold'], // 1: Egypt
  ['rock_basalt', 'rock_volcanic', 'rock_granite', 'moss_iceland'], // 2: Iceland
  ['rock_granite', 'soil_laterite', 'rock_basalt', 'soil_dark'], // 3: Brazil
  ['rock_red_canyon', 'rock_sandstone', 'rock_limestone', 'soil_laterite'], // 4: USA
  ['rock_sandstone', 'soil_dark', 'rock_granite', 'soil_laterite'], // 5: India
  ['rock_sandstone', 'soil_laterite', 'rock_basalt', 'soil_laterite'], // 6: Australia
  ['rock_volcanic', 'soil_laterite', 'rock_basalt', 'grass_savannah'], // 7: Kenya
];

// Dip slopes and palette accents per country
const COUNTRY_STRATA_CFG = [
  { dipX: 0.08, dipZ: -0.05, bandFreq: 0.065, c1: [0.18, 0.16, 0.17], c2: [0.30, 0.26, 0.24], c3: [0.12, 0.11, 0.13] }, // Japan
  { dipX: 0.02, dipZ: 0.02, bandFreq: 0.055, c1: [0.85, 0.78, 0.62], c2: [0.78, 0.63, 0.44], c3: [0.58, 0.48, 0.38] }, // Egypt
  { dipX: -0.07, dipZ: 0.04, bandFreq: 0.07, c1: [0.22, 0.24, 0.27], c2: [0.34, 0.31, 0.29], c3: [0.14, 0.15, 0.18] }, // Iceland
  { dipX: 0.04, dipZ: -0.04, bandFreq: 0.048, c1: [0.58, 0.32, 0.22], c2: [0.54, 0.52, 0.50], c3: [0.34, 0.32, 0.33] }, // Brazil
  { dipX: 0.01, dipZ: 0.015, bandFreq: 0.085, c1: [0.86, 0.80, 0.68], c2: [0.76, 0.36, 0.22], c3: [0.46, 0.25, 0.19] }, // USA Grand Canyon
  { dipX: 0.015, dipZ: -0.01, bandFreq: 0.06, c1: [0.48, 0.38, 0.28], c2: [0.66, 0.54, 0.40], c3: [0.36, 0.32, 0.30] }, // India
  { dipX: -0.02, dipZ: 0.02, bandFreq: 0.06, c1: [0.68, 0.32, 0.20], c2: [0.52, 0.28, 0.20], c3: [0.28, 0.22, 0.22] }, // Australia
  { dipX: 0.03, dipZ: 0.02, bandFreq: 0.06, c1: [0.62, 0.30, 0.19], c2: [0.36, 0.28, 0.24], c3: [0.20, 0.18, 0.19] }, // Kenya
];

function createCutFaceMaterial(wedgeIdx, csm = null) {
  if (_cutFaceMaterials[wedgeIdx]) return _cutFaceMaterials[wedgeIdx];

  const matNames = COUNTRY_GEOLOGY_MATS[wedgeIdx] || COUNTRY_GEOLOGY_MATS[0];
  const cfg = COUNTRY_STRATA_CFG[wedgeIdx] || COUNTRY_STRATA_CFG[0];
  const baseTex = getMaterialTextures(matNames[0]);
  const midTex = getMaterialTextures(matNames[1]);
  const soilTex = getMaterialTextures(matNames[3]);

  const material = new THREE.MeshStandardMaterial({
    map: baseTex.map,
    normalMap: baseTex.normalMap,
    roughnessMap: baseTex.roughnessMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.88,
    metalness: 0.04,
  });

  attachCSM(
    material,
    csm,
    (shader) => {
      shader.uniforms.uMidTex = { value: midTex.map };
      shader.uniforms.uSoilTex = { value: soilTex.map };
      shader.uniforms.uDip = { value: new THREE.Vector2(cfg.dipX, cfg.dipZ) };
      shader.uniforms.uBandFreq = { value: cfg.bandFreq };
      shader.uniforms.uCol1 = { value: new THREE.Vector3(...cfg.c1) };
      shader.uniforms.uCol2 = { value: new THREE.Vector3(...cfg.c2) };
      shader.uniforms.uCol3 = { value: new THREE.Vector3(...cfg.c3) };
      shader.uniforms.uPulse = { value: 0.0 };
      material.userData.cutFaceUniforms = shader.uniforms;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec3 aGeoInfo; // x: depthBelowTop, y: wetnessMask, z: alcoveOcclusion
          varying vec3 vGeoInfo;
          varying vec3 vLocalPos;
          `
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vGeoInfo = aGeoInfo;
          vLocalPos = position;
          `
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uMidTex;
          uniform sampler2D uSoilTex;
          uniform vec2 uDip;
          uniform float uBandFreq;
          uniform vec3 uCol1;
          uniform vec3 uCol2;
          uniform vec3 uCol3;
          uniform float uPulse;
          varying vec3 vGeoInfo;
          varying vec3 vLocalPos;

          float cfHash3(vec3 p) {
            p = fract(p * 0.1031);
            p += dot(p, p.yzx + 33.33);
            return fract((p.x + p.y) * p.z);
          }

          vec3 cfHash33(vec3 p) {
            p = vec3(dot(p, vec3(127.1, 311.7, 74.7)),
                     dot(p, vec3(269.5, 183.3, 246.1)),
                     dot(p, vec3(113.5, 271.9, 124.6)));
            return fract(sin(p) * 43758.5453123);
          }

          float cfNoise(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mix(cfHash3(i), cfHash3(i + vec3(1,0,0)), f.x),
                  mix(cfHash3(i + vec3(0,1,0)), cfHash3(i + vec3(1,1,0)), f.x), f.y),
              mix(mix(cfHash3(i + vec3(0,0,1)), cfHash3(i + vec3(1,0,1)), f.x),
                  mix(cfHash3(i + vec3(0,1,1)), cfHash3(i + vec3(1,1,1)), f.x), f.y),
              f.z
            );
          }

          float cfFbm(vec3 p) {
            float s = 0.0;
            float a = 0.5;
            for (int i = 0; i < 4; i++) {
              s += a * cfNoise(p);
              p *= 2.07;
              a *= 0.5;
            }
            return s;
          }

          // 3D Voronoi edge distance for organic magma crack veins
          float cfVoronoiEdge(vec3 p) {
            vec3 n = floor(p);
            vec3 f = fract(p);
            float d1 = 8.0;
            float d2 = 8.0;
            for (int k = -1; k <= 1; k++) {
              for (int j = -1; j <= 1; j++) {
                for (int i = -1; i <= 1; i++) {
                  vec3 g = vec3(float(i), float(j), float(k));
                  vec3 o = cfHash33(n + g);
                  vec3 r = g + o - f;
                  float d = dot(r, r);
                  if (d < d1) {
                    d2 = d1;
                    d1 = d;
                  } else if (d < d2) {
                    d2 = d;
                  }
                }
              }
            }
            return sqrt(d2) - sqrt(d1);
          }
          `
        )
        .replace(
          '#include <map_fragment>',
          `
          float depthTop = vGeoInfo.x;
          float wetMask = vGeoInfo.y;
          float rHoriz = length(vLocalPos.xz);

          // Triplanar wall UV projection based on wall orientation
          vec2 wallUV = vec2(vLocalPos.x + vLocalPos.z, vLocalPos.y) * 0.028;
          vec2 fineUV = wallUV * 4.5;

          vec3 rockBase = texture2D(map, wallUV).rgb;
          vec3 rockMid = texture2D(uMidTex, fineUV * 0.65).rgb;
          vec3 soilCol = texture2D(uSoilTex, fineUV).rgb;

          // Wavy geological strata with dip angle + unconformity noise
          float warp = cfFbm(vLocalPos * 0.018) * 26.0 + cfFbm(vLocalPos * 0.075) * 6.0;
          float strataCoord = (vLocalPos.y + vLocalPos.x * uDip.x + vLocalPos.z * uDip.y + warp) * uBandFreq;
          float bandA = 0.5 + 0.5 * sin(strataCoord * 3.14159);
          float bandB = 0.5 + 0.5 * cos(strataCoord * 6.28318 + warp * 0.15);
          float stepBand = mix(bandA, smoothstep(0.35, 0.65, bandB), 0.45);

          vec3 strataTint = mix(uCol1, uCol2, stepBand);
          strataTint = mix(strataTint, uCol3, smoothstep(140.0, 380.0, depthTop));

          vec3 wallCol = mix(rockBase, rockMid, bandB * 0.6) * (0.55 + 0.75 * strataTint);

          // Top soil horizon (0..12 m) & dark root fibers in top 0..16 m
          float soilBlend = 1.0 - smoothstep(2.0, 14.0, depthTop);
          wallCol = mix(wallCol, soilCol * 0.85, soilBlend * 0.82);

          float rootZone = 1.0 - smoothstep(1.0, 16.0, depthTop);
          float rootStrand = smoothstep(0.68, 0.82, cfFbm(vec3(vLocalPos.x * 0.6, vLocalPos.y * 0.18, vLocalPos.z * 0.6)));
          wallCol = mix(wallCol, vec3(0.18, 0.12, 0.07), rootZone * rootStrand * 0.65);

          // Pebbles / clasts & fine vertical cracks
          float pebbles = smoothstep(0.66, 0.76, cfNoise(vLocalPos * 1.35));
          wallCol *= (0.9 + 0.22 * pebbles);

          float crack = 1.0 - smoothstep(0.03, 0.11, cfVoronoiEdge(vLocalPos * 0.065));
          wallCol *= (1.0 - 0.36 * crack);

          // Wet seepage streaks below water tables
          float seep = wetMask * smoothstep(0.45, 0.75, cfNoise(vec3(vLocalPos.x * 0.18, vLocalPos.y * 0.03, vLocalPos.z * 0.18)));
          wallCol *= (1.0 - 0.42 * seep);

          // Mantle darkening & glowing Voronoi magma veins (y < -390 m or r < 350 m)
          float mantleY = smoothstep(-350.0, -520.0, vLocalPos.y);
          float mantleR = 1.0 - smoothstep(80.0, 350.0, rHoriz);
          float mantleMask = clamp(max(mantleY, mantleR * 0.85), 0.0, 1.0);

          vec3 darkMantle = vec3(0.06, 0.05, 0.06) * (0.7 + 0.6 * rockBase);
          wallCol = mix(wallCol, darkMantle, mantleMask * 0.92);

          // Close-up micro-grain (< 250 m)
          float camD = length(vViewPosition);
          float closeF = 1.0 - smoothstep(35.0, 240.0, camD);
          float grain = 0.86 + 0.28 * cfNoise(vLocalPos * 2.4);
          wallCol *= mix(1.0, grain, 0.35 + 0.65 * closeF);

          diffuseColor.rgb *= wallCol;
          `
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
          #include <emissivemap_fragment>
          float rMagma = length(vLocalPos.xz);
          float mY = smoothstep(-380.0, -550.0, vLocalPos.y);
          float mR = 1.0 - smoothstep(45.0, 340.0, rMagma);
          float mMask = clamp(max(mY, mR * 0.92), 0.0, 1.0);
          if (mMask > 0.01) {
            float veinEdge = cfVoronoiEdge(vLocalPos * 0.022 + vec3(0.0, uPulse * 0.02, 0.0));
            float veinGlow = 1.0 - smoothstep(0.015, 0.14, veinEdge);
            float hotCore = 1.0 - smoothstep(0.0, 0.055, veinEdge);
            vec3 magmaCol = mix(vec3(1.1, 0.28, 0.02), vec3(1.9, 1.1, 0.45), hotCore);
            totalEmissiveRadiance += magmaCol * veinGlow * mMask * (1.2 + 0.35 * sin(uPulse + rMagma * 0.02));
          }
          `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          float seepR = vGeoInfo.y * smoothstep(0.45, 0.75, cfNoise(vec3(vLocalPos.x * 0.18, vLocalPos.y * 0.03, vLocalPos.z * 0.18)));
          roughnessFactor = mix(roughnessFactor, 0.22, seepR * 0.85);
          `
        );
    },
    `cutface_${wedgeIdx}`
  );

  _cutFaceMaterials[wedgeIdx] = material;
  return material;
}

// ---------------------------------------------------------------------------
// Wall Mesh Construction (with Exact 1:1 Top Sealing + Recessed Alcoves)
// ---------------------------------------------------------------------------

function _buildWallGeometry(wedgeIdx, faceName, topSamples, alcoves) {
  const isOuter = faceName === 'outer';
  const isInner = faceName === 'inner';
  const isCCW = faceName === 'ccw';
  const isCW = faceName === 'cw';

  // Horizontal param s: r for ccw/cw, phi for outer/inner
  const getS = (sample) => (isOuter || isInner ? sample.phi : sample.r);

  // Build sorted horizontal column list by inserting exact alcove [sMin, sMax] boundaries
  const baseCols = topSamples.map((pt) => {
    const yBot = getUndersideHeight(wedgeIdx, pt.x, pt.z);
    const wLevel = getWaterLevel(wedgeIdx, pt.x, pt.z);
    return {
      s: getS(pt),
      r: pt.r,
      phi: pt.phi,
      x: pt.x,
      z: pt.z,
      yTop: pt.y,
      yBot,
      wet: wLevel !== null ? 1.0 : 0.0,
    };
  });

  // Sort alcoves & prepare bounds in wall's horizontal coordinate s
  const wallAlcoves = (alcoves || []).map((a) => {
    const halfS =
      isOuter || isInner
        ? (a.width * 0.5) / Math.max(50, a.rCenter || R_OUTER_LOCAL)
        : a.width * 0.5;
    const sCenter = isOuter || isInner ? a.phiCenter : a.rCenter;
    return {
      ...a,
      sMin: sCenter - halfS,
      sMax: sCenter + halfS,
      yMin: a.yCenter - a.height * 0.5,
      yMax: a.yCenter + a.height * 0.5,
    };
  });

  // Insert exact sMin/sMax breakpoints via linear interpolation along boundary edges
  const cols = [...baseCols];
  const insertS = (sTarget) => {
    for (let k = 0; k < cols.length; k++) {
      if (Math.abs(cols[k].s - sTarget) < 1e-4) return;
    }
    for (let k = 0; k < cols.length - 1; k++) {
      const a = cols[k];
      const b = cols[k + 1];
      if (sTarget > a.s && sTarget < b.s) {
        const t = (sTarget - a.s) / (b.s - a.s);
        const r = lerp(a.r, b.r, t);
        const phi = lerp(a.phi, b.phi, t);
        const x = lerp(a.x, b.x, t);
        const z = lerp(a.z, b.z, t);
        const yTop = lerp(a.yTop, b.yTop, t);
        const yBot = lerp(a.yBot, b.yBot, t);
        cols.splice(k + 1, 0, {
          s: sTarget,
          r,
          phi,
          x,
          z,
          yTop,
          yBot,
          wet: Math.max(a.wet, b.wet),
        });
        return;
      }
    }
  };

  for (let a = 0; a < wallAlcoves.length; a++) {
    insertS(wallAlcoves[a].sMin);
    insertS(wallAlcoves[a].sMax);
  }

  const positions = [];
  const normals = [];
  const uvs = [];
  const geoInfo = [];
  const indices = [];

  const getWallOutwardDir = (c) => {
    if (isCCW) return { nx: -Math.cos(WEDGE_HALF_ANGLE), nz: Math.sin(WEDGE_HALF_ANGLE) };
    if (isCW) return { nx: Math.cos(WEDGE_HALF_ANGLE), nz: Math.sin(WEDGE_HALF_ANGLE) };
    if (isOuter) return { nx: Math.sin(c.phi), nz: -Math.cos(c.phi) };
    return { nx: -Math.sin(c.phi), nz: Math.cos(c.phi) };
  };

  const pushVert = (x, y, z, nx, ny, nz, u, v, depthTop, wet) => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
    uvs.push(u, v);
    geoInfo.push(depthTop, wet, 0);
    return idx;
  };

  // Helper to emit a quad (a=topL, b=topR, c=botL, d=botR) oriented to match target normal
  const emitOrientedQuad = (a, b, c, d, tx, ty, tz) => {
    const ax = positions[a * 3], ay = positions[a * 3 + 1], az = positions[a * 3 + 2];
    const bx = positions[b * 3], by = positions[b * 3 + 1], bz = positions[b * 3 + 2];
    const cx = positions[c * 3], cy = positions[c * 3 + 1], cz = positions[c * 3 + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const dot = nx * tx + ny * ty + nz * tz;
    if (dot >= 0) {
      indices.push(a, b, c);
      indices.push(b, d, c);
    } else {
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  };

  // Helper to emit a quad (a=topL, b=topR, c=botL, d=botR) respecting wall facing
  const emitWallQuad = (a, b, c, d, flip = false) => {
    const needFlip = isCW || isInner ? !flip : flip;
    if (!needFlip) {
      indices.push(a, b, c);
      indices.push(b, d, c);
    } else {
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  };

  // Emit vertical strip for each span [col k, col k+1]
  for (let k = 0; k < cols.length - 1; k++) {
    const c0 = cols[k];
    const c1 = cols[k + 1];
    const sMid = 0.5 * (c0.s + c1.s);

    const n0 = getWallOutwardDir(c0);
    const n1 = getWallOutwardDir(c1);

    // Check if this span lies inside an alcove horizontally
    let hitAlcove = null;
    for (let a = 0; a < wallAlcoves.length; a++) {
      const alc = wallAlcoves[a];
      if (sMid > alc.sMin && sMid < alc.sMax) {
        hitAlcove = alc;
        break;
      }
    }

    const u0 = (c0.s - cols[0].s) / Math.max(1e-4, cols[cols.length - 1].s - cols[0].s);
    const u1 = (c1.s - cols[0].s) / Math.max(1e-4, cols[cols.length - 1].s - cols[0].s);

    if (!hitAlcove) {
      // Standard full-height vertical strip with WALL_NY subdivisions
      // Denser subdivisions near top 40m for curved soil/water relief
      const colVerts0 = [];
      const colVerts1 = [];
      for (let iy = 0; iy <= WALL_NY; iy++) {
        const tRaw = iy / WALL_NY;
        const t = tRaw * tRaw * 0.45 + tRaw * 0.55;
        const y0 = lerp(c0.yTop, c0.yBot, t);
        const y1 = lerp(c1.yTop, c1.yBot, t);
        const d0 = c0.yTop - y0;
        const d1 = c1.yTop - y1;
        const wet0 = c0.wet * smoothstep(80, 0, d0);
        const wet1 = c1.wet * smoothstep(80, 0, d1);

        colVerts0.push(pushVert(c0.x, y0, c0.z, n0.nx, 0, n0.nz, u0, t, d0, wet0));
        colVerts1.push(pushVert(c1.x, y1, c1.z, n1.nx, 0, n1.nz, u1, t, d1, wet1));
      }
      for (let iy = 0; iy < WALL_NY; iy++) {
        emitWallQuad(colVerts0[iy], colVerts1[iy], colVerts0[iy + 1], colVerts1[iy + 1]);
      }
    } else {
      // Span overlaps alcove horizontally -> split vertically around [alc.yMin, alc.yMax]
      const yCeil0 = Math.min(c0.yTop, hitAlcove.yMax);
      const yCeil1 = Math.min(c1.yTop, hitAlcove.yMax);
      const yFloor0 = Math.max(c0.yBot, hitAlcove.yMin);
      const yFloor1 = Math.max(c1.yBot, hitAlcove.yMin);

      // 1) Upper wall above alcove (if top surface is higher than alcove ceiling)
      if (c0.yTop > yCeil0 + 0.1 || c1.yTop > yCeil1 + 0.1) {
        const segs = 4;
        const up0 = [];
        const up1 = [];
        for (let iy = 0; iy <= segs; iy++) {
          const t = iy / segs;
          const y0 = lerp(c0.yTop, yCeil0, t);
          const y1 = lerp(c1.yTop, yCeil1, t);
          up0.push(pushVert(c0.x, y0, c0.z, n0.nx, 0, n0.nz, u0, t * 0.1, c0.yTop - y0, c0.wet));
          up1.push(pushVert(c1.x, y1, c1.z, n1.nx, 0, n1.nz, u1, t * 0.1, c1.yTop - y1, c1.wet));
        }
        for (let iy = 0; iy < segs; iy++) {
          emitWallQuad(up0[iy], up1[iy], up0[iy + 1], up1[iy + 1]);
        }
      }

      // 2) Lower wall below alcove
      const segsLow = 14;
      const lo0 = [];
      const lo1 = [];
      for (let iy = 0; iy <= segsLow; iy++) {
        const t = iy / segsLow;
        const y0 = lerp(yFloor0, c0.yBot, t);
        const y1 = lerp(yFloor1, c1.yBot, t);
        lo0.push(pushVert(c0.x, y0, c0.z, n0.nx, 0, n0.nz, u0, 0.2 + t * 0.8, c0.yTop - y0, 0));
        lo1.push(pushVert(c1.x, y1, c1.z, n1.nx, 0, n1.nz, u1, 0.2 + t * 0.8, c1.yTop - y1, 0));
      }
      for (let iy = 0; iy < segsLow; iy++) {
        emitWallQuad(lo0[iy], lo1[iy], lo0[iy + 1], lo1[iy + 1]);
      }

      // 3) Recessed alcove interior walls (back, floor, ceiling, and side walls at sMin/sMax)
      const depth = hitAlcove.depth;
      const bx0 = c0.x - n0.nx * depth;
      const bz0 = c0.z - n0.nz * depth;
      const bx1 = c1.x - n1.nx * depth;
      const bz1 = c1.z - n1.nz * depth;
      const nMidX = 0.5 * (n0.nx + n1.nx);
      const nMidZ = 0.5 * (n0.nz + n1.nz);
      const dSx = c1.x - c0.x;
      const dSz = c1.z - c0.z;

      // Back wall (faces outward toward gap)
      const bt0 = pushVert(bx0, yCeil0, bz0, n0.nx, 0, n0.nz, u0, 0.1, c0.yTop - yCeil0, c0.wet);
      const bt1 = pushVert(bx1, yCeil1, bz1, n1.nx, 0, n1.nz, u1, 0.1, c1.yTop - yCeil1, c1.wet);
      const bb0 = pushVert(bx0, yFloor0, bz0, n0.nx, 0, n0.nz, u0, 0.2, c0.yTop - yFloor0, c0.wet);
      const bb1 = pushVert(bx1, yFloor1, bz1, n1.nx, 0, n1.nz, u1, 0.2, c1.yTop - yFloor1, c1.wet);
      emitOrientedQuad(bt0, bt1, bb0, bb1, nMidX, 0, nMidZ);

      // Alcove Floor (normal +Y)
      const flFront0 = pushVert(c0.x, yFloor0, c0.z, 0, 1, 0, u0, 0.0, c0.yTop - yFloor0, c0.wet);
      const flFront1 = pushVert(c1.x, yFloor1, c1.z, 0, 1, 0, u1, 0.0, c1.yTop - yFloor1, c1.wet);
      const flBack0 = pushVert(bx0, yFloor0, bz0, 0, 1, 0, u0, 0.1, c0.yTop - yFloor0, c0.wet);
      const flBack1 = pushVert(bx1, yFloor1, bz1, 0, 1, 0, u1, 0.1, c1.yTop - yFloor1, c1.wet);
      emitOrientedQuad(flBack0, flBack1, flFront0, flFront1, 0, 1, 0);

      // Alcove Ceiling (normal -Y, only if underground: yMax < yTop)
      if (c0.yTop > hitAlcove.yMax + 0.1 || c1.yTop > hitAlcove.yMax + 0.1) {
        const ceFront0 = pushVert(c0.x, yCeil0, c0.z, 0, -1, 0, u0, 0.0, c0.yTop - yCeil0, 0);
        const ceFront1 = pushVert(c1.x, yCeil1, c1.z, 0, -1, 0, u1, 0.0, c1.yTop - yCeil1, 0);
        const ceBack0 = pushVert(bx0, yCeil0, bz0, 0, -1, 0, u0, 0.1, c0.yTop - yCeil0, 0);
        const ceBack1 = pushVert(bx1, yCeil1, bz1, 0, -1, 0, u1, 0.1, c1.yTop - yCeil1, 0);
        emitOrientedQuad(ceFront0, ceFront1, ceBack0, ceBack1, 0, -1, 0);
      }

      // Left side wall of alcove at c0 (faces inward along +dS)
      if (Math.abs(c0.s - hitAlcove.sMin) < 0.05) {
        const lenS = Math.hypot(dSx, dSz) || 1;
        const tx = dSx / lenS;
        const tz = dSz / lenS;
        const stF = pushVert(c0.x, yCeil0, c0.z, tx, 0, tz, 0, 0.1, c0.yTop - yCeil0, c0.wet);
        const stB = pushVert(bx0, yCeil0, bz0, tx, 0, tz, 0.1, 0.1, c0.yTop - yCeil0, c0.wet);
        const sbF = pushVert(c0.x, yFloor0, c0.z, tx, 0, tz, 0, 0.2, c0.yTop - yFloor0, c0.wet);
        const sbB = pushVert(bx0, yFloor0, bz0, tx, 0, tz, 0.1, 0.2, c0.yTop - yFloor0, c0.wet);
        emitOrientedQuad(stB, stF, sbB, sbF, tx, 0, tz);
      }

      // Right side wall of alcove at c1 (faces inward along -dS)
      if (Math.abs(c1.s - hitAlcove.sMax) < 0.05) {
        const lenS = Math.hypot(dSx, dSz) || 1;
        const tx = -dSx / lenS;
        const tz = -dSz / lenS;
        const stF = pushVert(c1.x, yCeil1, c1.z, tx, 0, tz, 0, 0.1, c1.yTop - yCeil1, c1.wet);
        const stB = pushVert(bx1, yCeil1, bz1, tx, 0, tz, 0.1, 0.1, c1.yTop - yCeil1, c1.wet);
        const sbF = pushVert(c1.x, yFloor1, c1.z, tx, 0, tz, 0, 0.2, c1.yTop - yFloor1, c1.wet);
        const sbB = pushVert(bx1, yFloor1, bz1, tx, 0, tz, 0.1, 0.2, c1.yTop - yFloor1, c1.wet);
        emitOrientedQuad(stF, stB, sbF, sbB, tx, 0, tz);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('aGeoInfo', new THREE.Float32BufferAttribute(geoInfo, 3));
  geom.setIndex(indices);
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

// ---------------------------------------------------------------------------
// Underside Broken-Rock Geometry (Sealed 1:1 with bottom of 4 walls)
// ---------------------------------------------------------------------------

function _buildUndersideGeometry(wedgeIdx, boundary) {
  const { ccw, cw, outer, inner } = boundary;
  const nrFull = ccw.length; // 241
  const npFull = outer.length; // 177
  const stepR = 4; // 240 / 4 = 60
  const stepP = 4; // 176 / 4 = 44

  const positions = [];
  const uvs = [];
  const geoInfo = [];
  const indices = [];

  const pushPt = (x, y, z, u, v) => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    uvs.push(u, v);
    geoInfo.push(560, 0, 0);
    return idx;
  };

  // Emit interior coarse grid for ir in [stepR .. nrFull-1-stepR], ip in [stepP .. npFull-1-stepP]
  const rIndices = [];
  for (let ir = stepR; ir <= nrFull - 1 - stepR; ir += stepR) rIndices.push(ir);
  const pIndices = [];
  for (let ip = stepP; ip <= npFull - 1 - stepP; ip += stepP) pIndices.push(ip);

  const nrInt = rIndices.length;
  const npInt = pIndices.length;
  const intGrid = new Int32Array(nrInt * npInt);

  for (let i = 0; i < nrInt; i++) {
    const ir = rIndices[i];
    const r = ccw[ir].r;
    const v = ir / (nrFull - 1);
    for (let j = 0; j < npInt; j++) {
      const ip = pIndices[j];
      const phi = outer[ip].phi;
      const u = ip / (npFull - 1);
      const p = polarToLocal(r, phi);
      const y = getUndersideHeight(wedgeIdx, p.x, p.z);
      intGrid[i * npInt + j] = pushPt(p.x, y, p.z, u, v);
    }
  }

  // Interior quads (facing -Y downward)
  for (let i = 0; i < nrInt - 1; i++) {
    for (let j = 0; j < npInt - 1; j++) {
      const a = intGrid[i * npInt + j];
      const b = intGrid[i * npInt + j + 1];
      const c = intGrid[(i + 1) * npInt + j];
      const d = intGrid[(i + 1) * npInt + j + 1];
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // 1:1 exact perimeter vertices matching wall bottoms
  const edgeInner = new Int32Array(npFull);
  const edgeOuter = new Int32Array(npFull);
  for (let ip = 0; ip < npFull; ip++) {
    const u = ip / (npFull - 1);
    const pIn = inner[ip];
    edgeInner[ip] = pushPt(pIn.x, getUndersideHeight(wedgeIdx, pIn.x, pIn.z), pIn.z, u, 0);
    const pOut = outer[ip];
    edgeOuter[ip] = pushPt(pOut.x, getUndersideHeight(wedgeIdx, pOut.x, pOut.z), pOut.z, u, 1);
  }

  const edgeCCW = new Int32Array(nrFull);
  const edgeCW = new Int32Array(nrFull);
  edgeCCW[0] = edgeInner[0];
  edgeCCW[nrFull - 1] = edgeOuter[0];
  edgeCW[0] = edgeInner[npFull - 1];
  edgeCW[nrFull - 1] = edgeOuter[npFull - 1];
  for (let ir = 1; ir < nrFull - 1; ir++) {
    const v = ir / (nrFull - 1);
    const pL = ccw[ir];
    edgeCCW[ir] = pushPt(pL.x, getUndersideHeight(wedgeIdx, pL.x, pL.z), pL.z, 0, v);
    const pR = cw[ir];
    edgeCW[ir] = pushPt(pR.x, getUndersideHeight(wedgeIdx, pR.x, pR.z), pR.z, 1, v);
  }

  const emitDownTri = (a, b, c) => {
    const ax = positions[a * 3], az = positions[a * 3 + 2];
    const bx = positions[b * 3], bz = positions[b * 3 + 2];
    const cx = positions[c * 3], cz = positions[c * 3 + 2];
    const crossY = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    // Outward normal is -Y -> crossY must be <= 0; wait: (B-A)x(C-A) y = (bz-az)*(cx-ax)-(bx-ax)*(cz-az)
    if (crossY <= 0) {
      indices.push(a, b, c);
    } else {
      indices.push(a, c, b);
    }
  };

  // Stitch inner ring (ir=0 -> intGrid row 0 at ir=stepR)
  for (let j = 0; j < npInt - 1; j++) {
    const ip0 = pIndices[j];
    const ip1 = pIndices[j + 1];
    const ipMid = (ip0 + ip1) >> 1;
    const in0 = intGrid[j];
    const in1 = intGrid[j + 1];
    for (let ip = ip0; ip < ipMid; ip++) emitDownTri(edgeInner[ip], edgeInner[ip + 1], in0);
    emitDownTri(edgeInner[ipMid], in1, in0);
    for (let ip = ipMid; ip < ip1; ip++) emitDownTri(edgeInner[ip], edgeInner[ip + 1], in1);
  }

  // Stitch outer ring (ir=nrFull-1 -> intGrid last row)
  for (let j = 0; j < npInt - 1; j++) {
    const ip0 = pIndices[j];
    const ip1 = pIndices[j + 1];
    const ipMid = (ip0 + ip1) >> 1;
    const in0 = intGrid[(nrInt - 1) * npInt + j];
    const in1 = intGrid[(nrInt - 1) * npInt + j + 1];
    for (let ip = ip0; ip < ipMid; ip++) emitDownTri(edgeOuter[ip], in0, edgeOuter[ip + 1]);
    emitDownTri(edgeOuter[ipMid], in0, in1);
    for (let ip = ipMid; ip < ip1; ip++) emitDownTri(edgeOuter[ip], in1, edgeOuter[ip + 1]);
  }

  // Stitch CCW ring (ip=0 -> intGrid col 0)
  for (let i = 0; i < nrInt - 1; i++) {
    const ir0 = rIndices[i];
    const ir1 = rIndices[i + 1];
    const irMid = (ir0 + ir1) >> 1;
    const in0 = intGrid[i * npInt];
    const in1 = intGrid[(i + 1) * npInt];
    for (let ir = ir0; ir < irMid; ir++) emitDownTri(edgeCCW[ir], in0, edgeCCW[ir + 1]);
    emitDownTri(edgeCCW[irMid], in0, in1);
    for (let ir = irMid; ir < ir1; ir++) emitDownTri(edgeCCW[ir], in1, edgeCCW[ir + 1]);
  }

  // Stitch CW ring (ip=npFull-1 -> intGrid last col)
  for (let i = 0; i < nrInt - 1; i++) {
    const ir0 = rIndices[i];
    const ir1 = rIndices[i + 1];
    const irMid = (ir0 + ir1) >> 1;
    const in0 = intGrid[i * npInt + npInt - 1];
    const in1 = intGrid[(i + 1) * npInt + npInt - 1];
    for (let ir = ir0; ir < irMid; ir++) emitDownTri(edgeCW[ir], edgeCW[ir + 1], in0);
    emitDownTri(edgeCW[irMid], in1, in0);
    for (let ir = irMid; ir < ir1; ir++) emitDownTri(edgeCW[ir], edgeCW[ir + 1], in1);
  }

  // 4 Corner sectors connecting (0..stepR) x (0..stepP) etc. cleanly
  const c00 = intGrid[0];
  for (let ip = 0; ip < stepP; ip++) emitDownTri(edgeInner[ip], edgeInner[ip + 1], c00);
  for (let ir = 0; ir < stepR; ir++) emitDownTri(edgeCCW[ir], c00, edgeCCW[ir + 1]);

  const c01 = intGrid[npInt - 1];
  for (let ip = npFull - 1 - stepP; ip < npFull - 1; ip++) emitDownTri(edgeInner[ip], edgeInner[ip + 1], c01);
  for (let ir = 0; ir < stepR; ir++) emitDownTri(edgeCW[ir], edgeCW[ir + 1], c01);

  const c10 = intGrid[(nrInt - 1) * npInt];
  for (let ip = 0; ip < stepP; ip++) emitDownTri(edgeOuter[ip], c10, edgeOuter[ip + 1]);
  for (let ir = nrFull - 1 - stepR; ir < nrFull - 1; ir++) emitDownTri(edgeCCW[ir], c10, edgeCCW[ir + 1]);

  const c11 = intGrid[nrInt * npInt - 1];
  for (let ip = npFull - 1 - stepP; ip < npFull - 1; ip++) emitDownTri(edgeOuter[ip], c11, edgeOuter[ip + 1]);
  for (let ir = nrFull - 1 - stepR; ir < nrFull - 1; ir++) emitDownTri(edgeCW[ir], edgeCW[ir + 1], c11);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('aGeoInfo', new THREE.Float32BufferAttribute(geoInfo, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
  return geom;
}

// ---------------------------------------------------------------------------
// Instanced Hanging Roots & Dripping Water Streaks under Underside
// ---------------------------------------------------------------------------

function _buildUndersideDetails(wedgeIdx) {
  const rng = createPRNG(77000 + wedgeIdx * 913);
  const group = new THREE.Group();
  group.name = `underside_details_${wedgeIdx}`;

  // 1) Hanging roots (tapering dark woody tendrils)
  const rootCount = wedgeIdx === 1 || wedgeIdx === 4 ? 45 : 110;
  const rootGeom = new THREE.ConeGeometry(0.65, 1.0, 5, 1, false);
  rootGeom.rotateX(Math.PI); // tip pointing downward
  rootGeom.translate(0, -0.5, 0);

  const rootMat = new THREE.MeshStandardMaterial({
    color: 0x3b281a,
    roughness: 0.92,
    metalness: 0.02,
  });

  const rootsMesh = new THREE.InstancedMesh(rootGeom, rootMat, rootCount);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < rootCount; i++) {
    const r = lerp(380, R_OUTER_LOCAL - 50, Math.sqrt(rng()));
    const phi = lerp(-WEDGE_HALF_ANGLE + 0.02, WEDGE_HALF_ANGLE - 0.02, rng());
    const p = polarToLocal(r, phi);
    const yBot = getUndersideHeight(wedgeIdx, p.x, p.z);
    const len = lerp(6, 26, rng());
    const rad = lerp(0.5, 1.6, rng());

    dummy.position.set(p.x, yBot + 1.5, p.z);
    dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
    dummy.scale.set(rad, len, rad);
    dummy.updateMatrix();
    rootsMesh.setMatrixAt(i, dummy.matrix);
  }
  rootsMesh.instanceMatrix.needsUpdate = true;
  group.add(rootsMesh);

  // 2) Dripping water streaks beneath rivers/wet sectors
  const dropCount = 70;
  const dropGeom = new THREE.CylinderGeometry(0.08, 0.03, 1.0, 4);
  const dropMat = new THREE.MeshStandardMaterial({
    color: 0xcbe8f5,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.68,
  });
  const dropsMesh = new THREE.InstancedMesh(dropGeom, dropMat, dropCount);
  const dropMeta = [];
  let placed = 0;
  let attempts = 0;

  while (placed < dropCount && attempts < dropCount * 12) {
    attempts++;
    const r = lerp(450, R_OUTER_LOCAL - 30, rng());
    const phi = lerp(-WEDGE_HALF_ANGLE + 0.015, WEDGE_HALF_ANGLE - 0.015, rng());
    const p = polarToLocal(r, phi);
    const { waterY } = evalCountryDetailAnalytical(wedgeIdx, r, phi);
    if (waterY === null && rng() > 0.22) continue;

    const yBot = getUndersideHeight(wedgeIdx, p.x, p.z);
    const len = lerp(0.6, 1.8, rng());
    const phase = rng();
    const fallDist = lerp(18, 52, rng());

    dropMeta.push({ x: p.x, y0: yBot - 1.0, z: p.z, len, phase, fallDist });
    dummy.position.set(p.x, yBot - 1.0 - phase * fallDist, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, len, 1);
    dummy.updateMatrix();
    dropsMesh.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  dropsMesh.count = placed;
  dropsMesh.instanceMatrix.needsUpdate = true;
  dropsMesh.userData.dropMeta = dropMeta;
  group.add(dropsMesh);

  return { group, dropsMesh, dropMeta };
}

// ---------------------------------------------------------------------------
// Public Build / Rebuild / Update API
// ---------------------------------------------------------------------------

function _rebuildSingleFace(wedgeIdx, faceName) {
  const st = _cutFaceStates[wedgeIdx];
  if (!st) return;

  const boundary = getBoundarySamples(wedgeIdx);
  const samples = boundary[faceName];
  if (!samples) return;

  const alcoves = _alcovesByWedge[wedgeIdx].filter((a) => a.face === faceName);
  const newGeom = _buildWallGeometry(wedgeIdx, faceName, samples, alcoves);
  const mesh = st.faceMeshes[faceName];
  if (mesh) {
    mesh.geometry.dispose();
    mesh.geometry = newGeom;
  }
}

export function buildWedgeCutFaces(wedgeIdx, csm = null) {
  if (_cutFaceStates[wedgeIdx]) return _cutFaceStates[wedgeIdx].group;

  const boundary = getBoundarySamples(wedgeIdx);
  const material = createCutFaceMaterial(wedgeIdx, csm);
  const group = new THREE.Group();
  group.name = `cutfaces_wedge_${wedgeIdx}`;

  const faceNames = ['ccw', 'cw', 'outer', 'inner'];
  const faceMeshes = {};

  for (let f = 0; f < faceNames.length; f++) {
    const faceName = faceNames[f];
    const alcoves = _alcovesByWedge[wedgeIdx].filter((a) => a.face === faceName);
    const geom = _buildWallGeometry(wedgeIdx, faceName, boundary[faceName], alcoves);
    const mesh = new THREE.Mesh(geom, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `cutface_${wedgeIdx}_${faceName}`;
    group.add(mesh);
    faceMeshes[faceName] = mesh;
  }

  // Jagged broken-rock underside
  const underGeom = _buildUndersideGeometry(wedgeIdx, boundary);
  const underMesh = new THREE.Mesh(underGeom, material);
  underMesh.castShadow = true;
  underMesh.receiveShadow = true;
  underMesh.name = `underside_${wedgeIdx}`;
  group.add(underMesh);

  // Hanging roots & dripping water streaks
  const details = _buildUndersideDetails(wedgeIdx);
  group.add(details.group);

  _cutFaceStates[wedgeIdx] = {
    group,
    material,
    faceMeshes,
    underMesh,
    details,
  };
  return group;
}

export function buildAllCutFaces(wedgeGroups, csm = null) {
  const out = [];
  for (let i = 0; i < NUM_WEDGES; i++) {
    const cfGroup = buildWedgeCutFaces(i, csm);
    if (wedgeGroups && wedgeGroups[i]) {
      wedgeGroups[i].add(cfGroup);
    }
    out.push(cfGroup);
  }
  return out;
}

export async function initCutFaces(options = {}) {
  const { wedgeGroups = null, csm = null } = options;
  const out = [];
  for (let i = 0; i < NUM_WEDGES; i++) {
    const cfGroup = buildWedgeCutFaces(i, csm);
    if (wedgeGroups && wedgeGroups[i]) {
      wedgeGroups[i].add(cfGroup);
    }
    out.push(cfGroup);
    await nextFrame();
  }
  return out;
}

const _tmpDummy = new THREE.Object3D();

/**
 * Deterministic pure f(t) update for dripping water streaks & subtle mantle vein pulse.
 */
export function updateCutFaces(t = 0) {
  for (let i = 0; i < NUM_WEDGES; i++) {
    const st = _cutFaceStates[i];
    if (!st) continue;

    const u = st.material?.userData?.cutFaceUniforms;
    if (u && u.uPulse) {
      u.uPulse.value = t * 1.4;
    }

    const { dropsMesh, dropMeta } = st.details;
    if (dropsMesh && dropMeta) {
      for (let k = 0; k < dropMeta.length; k++) {
        const d = dropMeta[k];
        const prog = (d.phase + t * 0.45) % 1.0;
        const y = d.y0 - prog * prog * d.fallDist;
        _tmpDummy.position.set(d.x, y, d.z);
        _tmpDummy.rotation.set(0, 0, 0);
        _tmpDummy.scale.set(1, d.len * (0.7 + 0.6 * prog), 1);
        _tmpDummy.updateMatrix();
        dropsMesh.setMatrixAt(k, _tmpDummy.matrix);
      }
      dropsMesh.instanceMatrix.needsUpdate = true;
    }
  }
}

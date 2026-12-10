import * as THREE from 'three';
import {
  hash2,
  tileableNoise2D,
  tileableFbm2D,
  nextFrame,
} from './prng.js';

export const TEX_SIZE = 512;
export const MAX_ANISOTROPY = 4;

export const MATERIAL_NAMES = [
  'rock_volcanic',
  'rock_limestone',
  'rock_sandstone',
  'rock_granite',
  'rock_red_canyon',
  'rock_basalt',
  'soil_dark',
  'soil_laterite',
  'sand_gold',
  'sand_black',
  'snow',
  'grass_lush',
  'grass_savannah',
  'moss_iceland',
  'marble_white_inlay',
  'tile_kawara',
  'tile_chevron',
  'mosaic_copacabana',
  'brick_mud',
  'timber_dark',
  'thatch',
  'concrete_road',
  'glass_tower_lit',
];

const _textureCache = new Map();
const _deferredCSM = [];
let _initPromise = null;

// ---------------------------------------------------------------------------
// CSM Chaining Helpers (SPEC.md §3.3 C1 Fix)
// ---------------------------------------------------------------------------

/**
 * Safely chain CSM.setupMaterial(material) with a custom onBeforeCompile patchFn
 * and a unique customProgramCacheKey.
 * If csm is null/undefined, applies patchFn directly and registers for deferred CSM setup.
 */
export function attachCSM(material, csm, patchFn = null, cacheKey = 'default') {
  if (!material) return material;

  if (!csm) {
    if (patchFn) {
      material.onBeforeCompile = (shader, renderer) => {
        patchFn(shader, renderer);
      };
    }
    material.customProgramCacheKey = () => `nocsm_${cacheKey}`;
    registerDeferredCSM(material, patchFn, cacheKey);
    return material;
  }

  // Ensure clean base before CSM.setupMaterial overwrites onBeforeCompile
  csm.setupMaterial(material);
  const csmCompile = material.onBeforeCompile;

  material.onBeforeCompile = (shader, renderer) => {
    if (typeof csmCompile === 'function') {
      csmCompile.call(material, shader, renderer);
    }
    if (typeof patchFn === 'function') {
      patchFn(shader, renderer);
    }
  };

  material.customProgramCacheKey = () => `csm_${cacheKey}`;
  material.needsUpdate = true;
  return material;
}

export function registerDeferredCSM(material, patchFn = null, cacheKey = 'default') {
  if (!material) return;
  for (let i = 0; i < _deferredCSM.length; i++) {
    if (_deferredCSM[i].material === material) {
      _deferredCSM[i].patchFn = patchFn;
      _deferredCSM[i].cacheKey = cacheKey;
      return;
    }
  }
  _deferredCSM.push({ material, patchFn, cacheKey });
}

export function applyAllDeferredCSM(csm) {
  if (!csm) return;
  while (_deferredCSM.length > 0) {
    const { material, patchFn, cacheKey } = _deferredCSM.shift();
    attachCSM(material, csm, patchFn, cacheKey);
  }
}

export const applyDeferredCSM = applyAllDeferredCSM;

// ---------------------------------------------------------------------------
// Helper math & seamless texture synthesis
// ---------------------------------------------------------------------------

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clamp255(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

/**
 * Tileable Voronoi cellular distance (returns { f1, f2, edge, cellId }) over integer period.
 */
function tileableVoronoi(u, v, period, seed) {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;

  let d1 = 1e9;
  let d2 = 1e9;
  let cellId = 0;

  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const cx = (((ix + ox) % period) + period) % period;
      const cy = (((iy + oy) % period) + period) % period;
      const rx = hash2(cx, cy, seed);
      const ry = hash2(cx, cy, seed + 7919);
      const dx = ox + rx - fx;
      const dy = oy + ry - fy;
      const d = Math.hypot(dx, dy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        cellId = hash2(cx, cy, seed + 19937);
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  return { f1: d1, f2: d2, edge: d2 - d1, cellId };
}

function configureTexture(tex, isColor = true) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = MAX_ANISOTROPY;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Build albedo DataTexture, Sobel normalMap DataTexture, and roughnessMap DataTexture
 * from a per-pixel evaluator that fills heightBuf, albedoBuf (RGB), roughBuf (0..1).
 */
function buildPBRSet(size, normalStrength, evaluator) {
  const n = size * size;
  const heightBuf = new Float32Array(n);
  const colorData = new Uint8Array(n * 4);
  const roughData = new Uint8Array(n * 4);
  const normalData = new Uint8Array(n * 4);

  const out = { r: 128, g: 128, b: 128, h: 0.5, rough: 0.7 };
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      evaluator(u, v, x, y, out);
      const idx = y * size + x;
      const idx4 = idx * 4;
      heightBuf[idx] = out.h;
      colorData[idx4] = clamp255(out.r);
      colorData[idx4 + 1] = clamp255(out.g);
      colorData[idx4 + 2] = clamp255(out.b);
      colorData[idx4 + 3] = 255;

      const rv = clamp255(clamp01(out.rough) * 255);
      roughData[idx4] = rv;
      roughData[idx4 + 1] = rv;
      roughData[idx4 + 2] = rv;
      roughData[idx4 + 3] = 255;
    }
  }

  // Tileable Sobel normal map derivation
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const tl = heightBuf[ym * size + xm];
      const t = heightBuf[ym * size + x];
      const tr = heightBuf[ym * size + xp];
      const l = heightBuf[y * size + xm];
      const r = heightBuf[y * size + xp];
      const bl = heightBuf[yp * size + xm];
      const b = heightBuf[yp * size + x];
      const br = heightBuf[yp * size + xp];

      const dx = tr + 2 * r + br - (tl + 2 * l + bl);
      const dy = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dx * normalStrength;
      let ny = -dy * normalStrength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx4 = (y * size + x) * 4;
      normalData[idx4] = clamp255((nx * 0.5 + 0.5) * 255);
      normalData[idx4 + 1] = clamp255((ny * 0.5 + 0.5) * 255);
      normalData[idx4 + 2] = clamp255((nz * 0.5 + 0.5) * 255);
      normalData[idx4 + 3] = 255;
    }
  }

  const map = configureTexture(
    new THREE.DataTexture(colorData, size, size, THREE.RGBAFormat),
    true
  );
  const normalMap = configureTexture(
    new THREE.DataTexture(normalData, size, size, THREE.RGBAFormat),
    false
  );
  const roughnessMap = configureTexture(
    new THREE.DataTexture(roughData, size, size, THREE.RGBAFormat),
    false
  );

  return { map, normalMap, roughnessMap };
}

// ---------------------------------------------------------------------------
// Material Evaluators (23 procedural PBR materials)
// ---------------------------------------------------------------------------

function createMaterialSet(name) {
  const S = TEX_SIZE;
  switch (name) {
    case 'rock_volcanic':
      return buildPBRSet(S, 3.2, (u, v, x, y, out) => {
        const f = tileableFbm2D(u * 8, v * 8, 8, 5, 2.0, 0.52, 101);
        const vor = tileableVoronoi(u, v, 10, 202);
        const crack = 1 - smoothstep(0.02, 0.14, vor.edge);
        const pores = tileableNoise2D(u * 48, v * 48, 48, 48, 303);
        const porePit = pores < 0.28 ? (0.28 - pores) * 1.4 : 0;
        const h = clamp01(0.55 * f + 0.25 * (1 - crack) - 0.3 * porePit);
        const shade = 0.72 + 0.36 * f - 0.28 * crack - 0.2 * porePit;
        out.r = 46 * shade;
        out.g = 42 * shade;
        out.b = 45 * shade;
        out.h = h;
        out.rough = clamp01(0.84 + 0.12 * porePit - 0.08 * (f - 0.5));
      });

    case 'rock_limestone':
      return buildPBRSet(S, 2.5, (u, v, x, y, out) => {
        const strata = tileableFbm2D(u * 4, v * 14, 4, 4, 2.0, 0.5, 401);
        const fine = tileableFbm2D(u * 16, v * 16, 16, 4, 2.0, 0.5, 402);
        const vor = tileableVoronoi(u, v, 7, 403);
        const seam = 1 - smoothstep(0.015, 0.08, vor.edge);
        const h = clamp01(0.5 * strata + 0.35 * fine - 0.25 * seam);
        const tone = 0.8 + 0.26 * strata + 0.12 * fine - 0.22 * seam;
        out.r = 216 * tone;
        out.g = 198 * tone;
        out.b = 158 * tone;
        out.h = h;
        out.rough = clamp01(0.78 + 0.16 * seam - 0.1 * (fine - 0.5));
      });

    case 'rock_sandstone':
      return buildPBRSet(S, 2.8, (u, v, x, y, out) => {
        const warp = tileableFbm2D(u * 4, v * 4, 4, 3, 2.0, 0.5, 501) * 0.25;
        const band = 0.5 + 0.5 * Math.sin((v + warp) * Math.PI * 16);
        const grain = tileableFbm2D(u * 24, v * 24, 24, 4, 2.0, 0.5, 502);
        const h = clamp01(0.45 * band + 0.55 * grain);
        const warm = 0.78 + 0.24 * band + 0.16 * (grain - 0.5);
        out.r = 212 * warm;
        out.g = 148 * warm;
        out.b = 98 * warm;
        out.h = h;
        out.rough = clamp01(0.82 + 0.12 * (1 - band));
      });

    case 'rock_granite':
      return buildPBRSet(S, 3.0, (u, v, x, y, out) => {
        const macro = tileableFbm2D(u * 6, v * 6, 6, 4, 2.0, 0.5, 601);
        const speckle = tileableNoise2D(u * 56, v * 56, 56, 56, 602);
        const mica = tileableNoise2D(u * 72, v * 72, 72, 72, 603);
        const darkFleck = speckle < 0.25 ? 0.55 : speckle > 0.78 ? 1.18 : 0.92;
        const h = clamp01(0.5 * macro + 0.35 * speckle + 0.15 * mica);
        out.r = (138 + 25 * macro) * darkFleck;
        out.g = (135 + 24 * macro) * darkFleck;
        out.b = (132 + 22 * macro) * darkFleck;
        out.h = h;
        out.rough = clamp01(speckle > 0.78 ? 0.52 : 0.78 + 0.14 * (1 - macro));
      });

    case 'rock_red_canyon':
      return buildPBRSet(S, 3.3, (u, v, x, y, out) => {
        const warp = tileableFbm2D(u * 5, v * 5, 5, 3, 2.0, 0.5, 701) * 0.14;
        const bandA = 0.5 + 0.5 * Math.sin((v + warp) * Math.PI * 22);
        const bandB = 0.5 + 0.5 * Math.sin((v * 2.0 - warp) * Math.PI * 10);
        const detail = tileableFbm2D(u * 18, v * 18, 18, 4, 2.0, 0.5, 702);
        const h = clamp01(0.45 * bandA + 0.2 * bandB + 0.35 * detail);
        out.r = lerp(148, 214, bandA * 0.65 + detail * 0.35);
        out.g = lerp(66, 118, bandB * 0.5 + detail * 0.35);
        out.b = lerp(42, 74, bandA * 0.4 + detail * 0.3);
        out.h = h;
        out.rough = clamp01(0.8 + 0.15 * (1 - bandA));
      });

    case 'rock_basalt':
      return buildPBRSet(S, 3.6, (u, v, x, y, out) => {
        // Columnar hexagonal fractures
        const vor = tileableVoronoi(u, v, 10, 801);
        const bevel = smoothstep(0.02, 0.11, vor.edge);
        const micro = tileableFbm2D(u * 20, v * 20, 20, 4, 2.0, 0.5, 802);
        const cellTone = 0.85 + 0.3 * vor.cellId;
        const h = clamp01(0.62 * bevel + 0.38 * micro);
        out.r = (58 + 18 * micro) * cellTone * (0.65 + 0.35 * bevel);
        out.g = (61 + 19 * micro) * cellTone * (0.65 + 0.35 * bevel);
        out.b = (68 + 20 * micro) * cellTone * (0.65 + 0.35 * bevel);
        out.h = h;
        out.rough = clamp01(0.76 + 0.18 * (1 - bevel));
      });

    case 'soil_dark':
      return buildPBRSet(S, 2.6, (u, v, x, y, out) => {
        const clods = tileableFbm2D(u * 14, v * 14, 14, 5, 2.0, 0.55, 901);
        const grit = tileableNoise2D(u * 48, v * 48, 48, 48, 902);
        const h = clamp01(0.68 * clods + 0.32 * grit);
        const shade = 0.72 + 0.42 * h;
        out.r = 72 * shade;
        out.g = 52 * shade;
        out.b = 38 * shade;
        out.h = h;
        out.rough = clamp01(0.88 + 0.1 * (1 - clods));
      });

    case 'soil_laterite':
      return buildPBRSet(S, 2.7, (u, v, x, y, out) => {
        const f = tileableFbm2D(u * 12, v * 12, 12, 5, 2.0, 0.52, 1001);
        const pebble = tileableVoronoi(u, v, 18, 1002);
        const stone = 1 - smoothstep(0.08, 0.22, pebble.f1);
        const h = clamp01(0.65 * f + 0.35 * stone);
        out.r = lerp(158, 194, f) + 18 * stone;
        out.g = lerp(74, 102, f) + 12 * stone;
        out.b = lerp(42, 62, f) + 10 * stone;
        out.h = h;
        out.rough = clamp01(0.85 + 0.1 * (1 - stone));
      });

    case 'sand_gold':
      return buildPBRSet(S, 1.8, (u, v, x, y, out) => {
        const warp = tileableFbm2D(u * 4, v * 4, 4, 3, 2.0, 0.5, 1101) * 0.2;
        const ripple = 0.5 + 0.5 * Math.sin((u * 12 + v * 4 + warp) * Math.PI * 2);
        const grain = tileableNoise2D(u * 64, v * 64, 64, 64, 1102);
        const h = clamp01(0.62 * ripple + 0.38 * grain);
        out.r = 222 + 18 * ripple - 10 * (1 - grain);
        out.g = 186 + 16 * ripple - 10 * (1 - grain);
        out.b = 124 + 12 * ripple - 8 * (1 - grain);
        out.h = h;
        out.rough = clamp01(0.78 + 0.14 * (1 - ripple));
      });

    case 'sand_black':
      return buildPBRSet(S, 2.0, (u, v, x, y, out) => {
        const warp = tileableFbm2D(u * 5, v * 5, 5, 3, 2.0, 0.5, 1201) * 0.18;
        const ripple = 0.5 + 0.5 * Math.sin((v * 10 + u * 3 + warp) * Math.PI * 2);
        const grain = tileableNoise2D(u * 64, v * 64, 64, 64, 1202);
        const sparkle = grain > 0.92 ? 0.25 : 0;
        const h = clamp01(0.55 * ripple + 0.45 * grain);
        out.r = 30 + 16 * ripple + 14 * grain;
        out.g = 32 + 16 * ripple + 14 * grain;
        out.b = 36 + 18 * ripple + 16 * grain;
        out.h = h;
        out.rough = clamp01(0.72 - sparkle + 0.14 * (1 - ripple));
      });

    case 'snow':
      return buildPBRSet(S, 1.3, (u, v, x, y, out) => {
        const drift = tileableFbm2D(u * 6, v * 6, 6, 4, 2.0, 0.5, 1301);
        const sparkle = tileableNoise2D(u * 64, v * 64, 64, 64, 1302);
        const h = clamp01(0.75 * drift + 0.25 * sparkle);
        out.r = 235 + 18 * drift;
        out.g = 240 + 14 * drift;
        out.b = 248 + 7 * drift;
        out.h = h;
        out.rough = clamp01(sparkle > 0.88 ? 0.35 : 0.62 + 0.15 * (1 - drift));
      });

    case 'grass_lush':
      return buildPBRSet(S, 2.3, (u, v, x, y, out) => {
        const patch = tileableFbm2D(u * 6, v * 6, 6, 4, 2.0, 0.5, 1401);
        const blades = tileableFbm2D(u * 28, v * 28, 28, 3, 2.0, 0.55, 1402);
        const h = clamp01(0.4 * patch + 0.6 * blades);
        out.r = lerp(52, 88, patch * 0.6 + blades * 0.4);
        out.g = lerp(96, 142, patch * 0.55 + blades * 0.45);
        out.b = lerp(38, 62, patch * 0.5 + blades * 0.3);
        out.h = h;
        out.rough = clamp01(0.84 + 0.12 * (1 - blades));
      });

    case 'grass_savannah':
      return buildPBRSet(S, 2.2, (u, v, x, y, out) => {
        const patch = tileableFbm2D(u * 6, v * 6, 6, 4, 2.0, 0.5, 1501);
        const straw = tileableFbm2D(u * 32, v * 16, 32, 3, 2.0, 0.5, 1502);
        const h = clamp01(0.45 * patch + 0.55 * straw);
        out.r = lerp(156, 206, patch * 0.5 + straw * 0.5);
        out.g = lerp(128, 172, patch * 0.5 + straw * 0.5);
        out.b = lerp(64, 96, patch * 0.4 + straw * 0.4);
        out.h = h;
        out.rough = clamp01(0.86 + 0.1 * (1 - straw));
      });

    case 'moss_iceland':
      return buildPBRSet(S, 2.8, (u, v, x, y, out) => {
        const pillow = tileableVoronoi(u, v, 9, 1601);
        const tuft = tileableFbm2D(u * 24, v * 24, 24, 4, 2.0, 0.5, 1602);
        const dome = clamp01(1 - pillow.f1 * 1.4);
        const h = clamp01(0.55 * dome + 0.45 * tuft);
        out.r = lerp(58, 108, dome * 0.55 + tuft * 0.45);
        out.g = lerp(88, 134, dome * 0.5 + tuft * 0.5);
        out.b = lerp(42, 62, tuft);
        out.h = h;
        out.rough = clamp01(0.88 + 0.08 * (1 - dome));
      });

    case 'marble_white_inlay':
      return buildPBRSet(S, 0.9, (u, v, x, y, out) => {
        // Cream-white marble base with subtle grey-gold veining + floral pietra dura inlay
        const veinNoise = tileableFbm2D(u * 5, v * 5, 5, 4, 2.0, 0.5, 1701);
        const vein = Math.pow(1 - Math.abs(Math.sin((u * 3 + v * 2 + veinNoise * 1.8) * Math.PI)), 7);
        let r = lerp(244, 218, vein * 0.45);
        let g = lerp(240, 212, vein * 0.45);
        let b = lerp(234, 204, vein * 0.45);
        let h = 0.52 - 0.04 * vein;
        let rough = 0.24 + 0.1 * vein;

        // Symmetric pietra dura panel border & central lotus vine (repeating 2x2 per tile)
        const pu = ((u * 2) % 1) - 0.5;
        const pv = ((v * 2) % 1) - 0.5;
        const radial = Math.hypot(pu, pv);
        const ang = Math.atan2(pv, pu);

        // Border frame inlay
        const borderDist = Math.max(Math.abs(pu), Math.abs(pv));
        if (borderDist > 0.44 && borderDist < 0.475) {
          r = 44; g = 66; b = 96; // lapis lazuli border
          h = 0.5; rough = 0.22;
        }
        // Central lotus flower petals (8 petals)
        const petalShape = 0.14 + 0.06 * Math.cos(ang * 8);
        if (radial < petalShape && radial > 0.04) {
          const rim = smoothstep(petalShape - 0.015, petalShape, radial);
          r = lerp(188, 128, rim); // carnelian red-orange petals
          g = lerp(62, 42, rim);
          b = lerp(44, 34, rim);
          h = 0.54; rough = 0.2;
        } else if (radial <= 0.04) {
          r = 210; g = 168; b = 68; // gold jasper center
          h = 0.55; rough = 0.18;
        }
        // Symmetrical leafy stems along diagonals
        const stem = Math.abs(Math.abs(pu) - Math.abs(pv) * 0.72);
        if (radial > 0.16 && radial < 0.39 && stem < 0.015) {
          r = 42; g = 108; b = 66; // malachite green vine
          h = 0.53; rough = 0.22;
        }

        out.r = r; out.g = g; out.b = b; out.h = h; out.rough = rough;
      });

    case 'tile_kawara':
      return buildPBRSet(S, 3.0, (u, v, x, y, out) => {
        // Overlapping corrugated Japanese dark clay roof tiles
        const cols = 12;
        const rows = 10;
        const cu = (u * cols) % 1;
        const cv = (v * rows) % 1;
        const colIdx = Math.floor(u * cols);
        const rowIdx = Math.floor(v * rows);
        const arch = Math.sin(cu * Math.PI);
        const step = 1 - cv * 0.65;
        const lip = cv > 0.9 ? 0.2 : 0;
        const varTone = 0.9 + 0.2 * hash2(colIdx, rowIdx, 1801);
        const h = clamp01(0.55 * arch + 0.35 * step - lip);
        out.r = 54 * varTone * (0.75 + 0.25 * arch);
        out.g = 58 * varTone * (0.75 + 0.25 * arch);
        out.b = 64 * varTone * (0.75 + 0.25 * arch);
        out.h = h;
        out.rough = clamp01(0.48 + 0.18 * (1 - arch));
      });

    case 'tile_chevron':
      return buildPBRSet(S, 1.8, (u, v, x, y, out) => {
        // Sydney Opera House cream chevron-laid ceramic tiles
        const chevronU = u * 12;
        const chevronV = (v + Math.abs(((u * 6) % 1) - 0.5) * 0.6) * 16;
        const fu = chevronU % 1;
        const fv = chevronV % 1;
        const grout = fu < 0.06 || fv < 0.06 ? 1 : 0;
        const tileId = hash2(Math.floor(chevronU), Math.floor(chevronV), 1901);
        const isMatte = tileId > 0.65;
        const tone = isMatte ? 0.93 : 1.0;
        const h = grout ? 0.25 : 0.65 + 0.05 * tileId;
        out.r = (grout ? 185 : 242 * tone);
        out.g = (grout ? 178 : 234 * tone);
        out.b = (grout ? 166 : 216 * tone);
        out.h = h;
        out.rough = grout ? 0.85 : isMatte ? 0.56 : 0.22;
      });

    case 'mosaic_copacabana':
      return buildPBRSet(S, 2.0, (u, v, x, y, out) => {
        // Iconic bold black-and-white Portuguese pavement wave pattern
        const wave = 0.22 * Math.sin(u * Math.PI * 4);
        const band = ((v * 3 + wave) % 1 + 1) % 1;
        const isBlack = band < 0.5;
        const cobble = tileableVoronoi(u, v, 34, 2001);
        const mortar = 1 - smoothstep(0.03, 0.12, cobble.edge);
        const toneVar = 0.92 + 0.16 * cobble.cellId;
        const base = isBlack ? 38 : 236;
        const col = lerp(base * toneVar, 128, mortar * 0.75);
        out.r = col;
        out.g = col * (isBlack ? 1.0 : 0.98);
        out.b = col * (isBlack ? 1.03 : 0.95);
        out.h = clamp01(0.7 * (1 - mortar) + 0.15 * cobble.cellId);
        out.rough = clamp01(0.68 + 0.22 * mortar);
      });

    case 'brick_mud':
      return buildPBRSet(S, 2.5, (u, v, x, y, out) => {
        const rows = 12;
        const cols = 6;
        const row = Math.floor(v * rows);
        const shift = (row % 2) * 0.5;
        const bu = (u * cols + shift) % 1;
        const bv = (v * rows) % 1;
        const mortar = bu < 0.06 || bv < 0.1 ? 1 : 0;
        const grain = tileableFbm2D(u * 24, v * 24, 24, 3, 2.0, 0.5, 2101);
        const brickTone = 0.86 + 0.26 * hash2(Math.floor(u * cols + shift), row, 2102);
        const h = clamp01((mortar ? 0.25 : 0.68) + 0.18 * grain);
        out.r = (mortar ? 164 : 186 * brickTone) + 18 * (grain - 0.5);
        out.g = (mortar ? 138 : 148 * brickTone) + 14 * (grain - 0.5);
        out.b = (mortar ? 104 : 102 * brickTone) + 10 * (grain - 0.5);
        out.h = h;
        out.rough = clamp01(0.88 + 0.08 * mortar);
      });

    case 'timber_dark':
      return buildPBRSet(S, 2.2, (u, v, x, y, out) => {
        const planks = 6;
        const pu = (u * planks) % 1;
        const pIdx = Math.floor(u * planks);
        const seam = pu < 0.04 ? 1 : 0;
        const grain = tileableFbm2D(u * 36, v * 4, 36, 4, 2.0, 0.5, 2201);
        const ring = 0.5 + 0.5 * Math.sin((u * 40 + grain * 2.5) * Math.PI);
        const plankTone = 0.84 + 0.3 * hash2(pIdx, 0, 2202);
        const h = clamp01((seam ? 0.15 : 0.55) + 0.25 * ring + 0.15 * grain);
        out.r = (seam ? 28 : 88 * plankTone) * (0.78 + 0.28 * ring);
        out.g = (seam ? 20 : 56 * plankTone) * (0.78 + 0.28 * ring);
        out.b = (seam ? 14 : 36 * plankTone) * (0.78 + 0.28 * ring);
        out.h = h;
        out.rough = clamp01(0.68 + 0.18 * (1 - ring) + 0.14 * seam);
      });

    case 'thatch':
      return buildPBRSet(S, 2.7, (u, v, x, y, out) => {
        const reeds = tileableFbm2D(u * 48, v * 8, 48, 4, 2.0, 0.55, 2301);
        const tier = ((v * 6) % 1);
        const overhang = tier > 0.88 ? 0.35 : 0;
        const h = clamp01(0.65 * reeds + 0.35 * (1 - tier) - overhang);
        out.r = lerp(128, 198, reeds) * (1 - 0.35 * overhang);
        out.g = lerp(102, 162, reeds) * (1 - 0.35 * overhang);
        out.b = lerp(52, 86, reeds) * (1 - 0.35 * overhang);
        out.h = h;
        out.rough = clamp01(0.9 + 0.08 * overhang);
      });

    case 'concrete_road':
      return buildPBRSet(S, 1.8, (u, v, x, y, out) => {
        const grit = tileableFbm2D(u * 28, v * 28, 28, 4, 2.0, 0.5, 2401);
        const wear = tileableFbm2D(u * 6, v * 6, 6, 3, 2.0, 0.5, 2402);
        const h = clamp01(0.55 * grit + 0.3 * wear);
        let r = 74 + 26 * grit + 14 * (wear - 0.5);
        let g = 76 + 26 * grit + 14 * (wear - 0.5);
        let b = 80 + 26 * grit + 14 * (wear - 0.5);
        // Subtle edge curbs & dashed center markings along v
        if (u < 0.04 || u > 0.96) {
          r += 48; g += 46; b += 42;
        } else if (Math.abs(u - 0.5) < 0.018 && ((v * 4) % 1) < 0.55) {
          r = 216; g = 204; b = 158;
        }
        out.r = r; out.g = g; out.b = b; out.h = h;
        out.rough = clamp01(0.82 + 0.1 * (1 - wear));
      });

    case 'glass_tower_lit':
      return buildPBRSet(S, 1.4, (u, v, x, y, out) => {
        // Multi-floor lit glass curtain wall with mullions, ceiling strips & human silhouettes
        const floors = 8;
        const bays = 8;
        const fy = (v * floors) % 1;
        const fx = (u * bays) % 1;
        const floorIdx = Math.floor(v * floors);
        const bayIdx = Math.floor(u * bays);
        const mullion = fx < 0.09 || fx > 0.91 || fy < 0.14 || fy > 0.92;
        const cellRand = hash2(bayIdx, floorIdx, 2501);
        const isLit = cellRand > 0.28;

        if (mullion) {
          out.r = 42; out.g = 48; out.b = 56;
          out.h = 0.72;
          out.rough = 0.42;
          return;
        }

        if (!isLit) {
          // Dark tinted sky-reflecting glass
          const skyGrad = 0.6 + 0.4 * fy;
          out.r = 34 * skyGrad;
          out.g = 48 * skyGrad;
          out.b = 68 * skyGrad;
          out.h = 0.35;
          out.rough = 0.12;
          return;
        }

        // Warm or cool office interior
        const warm = hash2(bayIdx, floorIdx, 2502) > 0.45;
        let r = warm ? 248 : 206;
        let g = warm ? 214 : 230;
        let b = warm ? 156 : 246;
        const ceilingBoost = fy > 0.76 ? 1.12 : 0.85 + 0.2 * fy;
        r *= ceilingBoost; g *= ceilingBoost; b *= ceilingBoost;

        // Occasional human silhouette standing inside window
        const hasPerson = hash2(bayIdx, floorIdx, 2503) > 0.56;
        if (hasPerson) {
          const px = 0.3 + 0.4 * hash2(bayIdx, floorIdx, 2504);
          const torso = Math.abs(fx - px) < 0.08 && fy > 0.14 && fy < 0.56;
          const head = Math.hypot((fx - px) * 1.4, fy - 0.63) < 0.065;
          if (torso || head) {
            r *= 0.24; g *= 0.24; b *= 0.28;
          }
        }

        out.r = r; out.g = g; out.b = b;
        out.h = 0.32;
        out.rough = 0.14;
      });

    default:
      return buildPBRSet(S, 2.0, (u, v, x, y, out) => {
        const f = tileableFbm2D(u * 8, v * 8, 8, 4, 2.0, 0.5, 999);
        out.r = 128 + 40 * f;
        out.g = 128 + 40 * f;
        out.b = 128 + 40 * f;
        out.h = f;
        out.rough = 0.75;
      });
  }
}

/**
 * Retrieve cached { map, normalMap, roughnessMap } for a named material.
 * Generates lazily on demand if initTextures() has not yet built this entry.
 */
export function getMaterialTextures(name) {
  if (!_textureCache.has(name)) {
    _textureCache.set(name, createMaterialSet(name));
  }
  return _textureCache.get(name);
}

/**
 * Pre-generate all 23 procedural PBR texture sets in batches, yielding via nextFrame()
 * to keep startup responsive and stay under < 120 MB GPU texture budget.
 */
export function initTextures(batchSize = 3) {
  if (_initPromise) return _initPromise;
  _initPromise = (async () => {
    for (let i = 0; i < MATERIAL_NAMES.length; i += batchSize) {
      const end = Math.min(MATERIAL_NAMES.length, i + batchSize);
      for (let j = i; j < end; j++) {
        getMaterialTextures(MATERIAL_NAMES[j]);
      }
      await nextFrame();
    }
    return _textureCache;
  })();
  return _initPromise;
}

/**
 * Compute approximate GPU texture memory footprint in MB (including mipmaps).
 */
export function getTextureMemoryMB() {
  const bytesPerTex = TEX_SIZE * TEX_SIZE * 4 * (4 / 3);
  return (_textureCache.size * 3 * bytesPerTex) / (1024 * 1024);
}

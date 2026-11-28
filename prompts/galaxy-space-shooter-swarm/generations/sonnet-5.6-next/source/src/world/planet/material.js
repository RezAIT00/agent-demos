// ASCENDANT WP-B - terrain material: per-vertex (temp, hum, aux, height) + normals -> fragment biome palette, tiled procedural detail
// (macro/meso/micro) with analytic-derivative bump, slope rock, snowline, shorelines/water, type emissives (lava, crystal, toxic, bioluminescence).
// View-space maths only. Chunk-local positions + per-chunk uniforms (uOrigin, uOffA) keep every float small.
import * as THREE from 'three';
import { SHARED_GLSL } from '../../core/engine.js';
import { ATMOS_GLSL } from '../atmosphere.js';
import { hash32 } from '../../core/rng.js';
import { CLOUD_GLSL } from '../../atmo/cloudglsl.js';   // WP-C: asc_cloudShadow(viewPos)
import { COAST_GLSL } from '../../atmo/coast.js';       // WP-C: asc_waterTint / asc_shoreFoam (+ uWaterP)
import { FRAG_BODY } from './frag.js';

export const TYPE_CODE = { terran: 0, ocean: 1, desert: 2, ice: 3, lava: 4, jungle: 5, crystal: 6, toxic: 7, barren: 8 };

const C = (r, g, b) => [r, g, b];
// role colours (linear albedo). em = HDR emissive accent.
const BASE = {
  grass: C(0.105, 0.20, 0.052), savanna: C(0.31, 0.255, 0.105), forest: C(0.040, 0.100, 0.040), sand: C(0.55, 0.43, 0.25), rock: C(0.21, 0.185, 0.155), rock2: C(0.33, 0.255, 0.18),
  tundra: C(0.25, 0.27, 0.20), snow: C(0.88, 0.90, 0.95), shore: C(0.55, 0.48, 0.33), seabed: C(0.26, 0.28, 0.21), water: C(0.015, 0.17, 0.25), deep: C(0.002, 0.014, 0.05),
  acc: C(0.5, 0.5, 0.5), accEm: C(0, 0, 0),
};
const PAL = {
  terran: {},
  ocean: { grass: C(0.06, 0.17, 0.05), shore: C(0.78, 0.72, 0.56), seabed: C(0.55, 0.50, 0.38), water: C(0.01, 0.30, 0.32), deep: C(0.0, 0.035, 0.13), forest: C(0.02, 0.09, 0.04) },
  desert: { grass: C(0.30, 0.20, 0.08), savanna: C(0.46, 0.27, 0.11), forest: C(0.16, 0.11, 0.05), sand: C(0.66, 0.38, 0.16), rock: C(0.36, 0.16, 0.09), rock2: C(0.60, 0.36, 0.20), tundra: C(0.52, 0.38, 0.26), snow: C(0.82, 0.74, 0.62), shore: C(0.70, 0.45, 0.22), seabed: C(0.55, 0.38, 0.2), acc: C(0.86, 0.82, 0.74), water: C(0.1, 0.2, 0.22), deep: C(0.01, 0.04, 0.07) },
  ice: { grass: C(0.50, 0.62, 0.74), savanna: C(0.62, 0.72, 0.82), forest: C(0.30, 0.42, 0.55), sand: C(0.78, 0.84, 0.90), rock: C(0.13, 0.15, 0.19), rock2: C(0.22, 0.25, 0.30), tundra: C(0.68, 0.78, 0.88), snow: C(0.93, 0.96, 1.0), shore: C(0.8, 0.88, 0.95), seabed: C(0.4, 0.5, 0.6), water: C(0.03, 0.2, 0.34), deep: C(0.0, 0.04, 0.12), acc: C(0.55, 0.78, 1.0), accEm: C(0.2, 0.7, 2.0) },
  lava: { grass: C(0.055, 0.05, 0.05), savanna: C(0.10, 0.06, 0.05), forest: C(0.03, 0.028, 0.03), sand: C(0.14, 0.09, 0.065), rock: C(0.02, 0.018, 0.018), rock2: C(0.07, 0.03, 0.02), tundra: C(0.08, 0.075, 0.075), snow: C(0.42, 0.40, 0.39), shore: C(0.07, 0.05, 0.045), seabed: C(0.04, 0.03, 0.03), water: C(0.2, 0.04, 0.0), deep: C(0.1, 0.01, 0.0), acc: C(0.1, 0.02, 0.01), accEm: C(15, 3.4, 0.30) },
  jungle: { grass: C(0.03, 0.15, 0.055), savanna: C(0.12, 0.22, 0.055), forest: C(0.008, 0.065, 0.032), sand: C(0.36, 0.30, 0.15), rock: C(0.10, 0.12, 0.10), rock2: C(0.20, 0.17, 0.12), tundra: C(0.1, 0.2, 0.12), shore: C(0.42, 0.38, 0.22), seabed: C(0.12, 0.2, 0.16), water: C(0.02, 0.22, 0.20), deep: C(0.0, 0.05, 0.06), acc: C(0.1, 0.3, 0.25), accEm: C(0.1, 2.2, 1.6) },
  crystal: { grass: C(0.22, 0.10, 0.42), savanna: C(0.14, 0.28, 0.42), forest: C(0.07, 0.04, 0.19), sand: C(0.58, 0.48, 0.74), rock: C(0.11, 0.09, 0.21), rock2: C(0.28, 0.19, 0.48), tundra: C(0.45, 0.55, 0.75), snow: C(0.82, 0.87, 1.0), shore: C(0.6, 0.55, 0.85), seabed: C(0.2, 0.15, 0.35), water: C(0.08, 0.05, 0.3), deep: C(0.02, 0.0, 0.12), acc: C(0.4, 0.75, 1.0), accEm: C(0.5, 2.6, 4.5) },
  toxic: { grass: C(0.27, 0.25, 0.06), savanna: C(0.33, 0.20, 0.07), forest: C(0.10, 0.11, 0.05), sand: C(0.46, 0.38, 0.17), rock: C(0.16, 0.11, 0.14), rock2: C(0.30, 0.18, 0.22), tundra: C(0.25, 0.24, 0.10), shore: C(0.36, 0.33, 0.14), seabed: C(0.12, 0.13, 0.05), water: C(0.09, 0.22, 0.035), deep: C(0.012, 0.07, 0.015), acc: C(0.3, 0.45, 0.08), accEm: C(0.5, 2.2, 0.2) },
  barren: { grass: C(0.21, 0.195, 0.175), savanna: C(0.24, 0.215, 0.18), forest: C(0.14, 0.13, 0.12), sand: C(0.30, 0.27, 0.22), rock: C(0.12, 0.11, 0.10), rock2: C(0.30, 0.26, 0.21), tundra: C(0.25, 0.23, 0.2), snow: C(0.55, 0.53, 0.5), shore: C(0.2, 0.18, 0.16), seabed: C(0.1, 0.09, 0.09), water: C(0.05, 0.05, 0.05), deep: C(0.01, 0.01, 0.01) },
};

/** WP-C3: night-side city lights. desc.colony (true / false / 0..1) wins; otherwise ~1 in 3 life-rich terran/ocean/jungle worlds (seeded by desc.seed). */
export function cityStrength(desc) {
  if (desc.colony === false || desc.colony === 0) return 0;
  if (desc.colony) return typeof desc.colony === 'number' ? desc.colony : 1;
  if (desc.type !== 'terran' && desc.type !== 'ocean' && desc.type !== 'jungle') return 0;
  const life = desc.climate && desc.climate.life != null ? desc.climate.life : 0;
  return life > 0.8 && hash32((desc.seed || 0) >>> 0, 'colony') % 3 === 0 ? 1 : 0;
}

export function paletteFor(desc) {
  const p = Object.assign({}, BASE, PAL[desc.type] || {});
  const pal = desc.palette;
  if (pal && pal.length >= 2) { // D1 palette: [primary life colour, secondary/dry, accent...] tints the vegetation/accent roles
    const a = pal[0], b = pal[1];
    const tint = (c, t, k) => c.map((v, i) => v * (1 - k) + t[i] * k);
    p.grass = tint(p.grass, a, 0.45); p.forest = tint(p.forest, a, 0.35); p.savanna = tint(p.savanna, b, 0.35); p.sand = tint(p.sand, b, 0.3);
    if (pal[2]) { p.acc = pal[2].slice(); p.accEm = pal[2].map((v) => v * 2.5); }
  }
  if (desc.ocean) { p.water = desc.ocean.color.slice(); p.deep = desc.ocean.deep.slice(); }
  return p;
}

const VERT = /* glsl */ `
attribute vec4 aEnv;
uniform vec3 uOrigin;
uniform float uRadius;          // planet radius (m): lets skirt vertices be projected back onto the surface for noise coordinates
varying vec3 vViewPos;
varying vec3 vNormV;
varying vec3 vUpV;
varying vec4 vEnv;
varying vec3 vLocal;
varying vec3 vPL;
void main() {
  vec3 Pp = uOrigin + position;
  vPL = Pp * ((uRadius + aEnv.w) / max(length(Pp), 1.0));   // planet-local metres projected onto the SURFACE (skirt vertices hang below the border: they must share its noise coordinates or chunk seams show as dark lines); km-scale patterns + WP-C3 city lights
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mv.xyz;
  vNormV = normalize(normalMatrix * normal);
  vUpV = normalize(normalMatrix * normalize(uOrigin + position));
  vEnv = aEnv;
  vLocal = position;
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = `
precision highp float;
precision highp int;
${SHARED_GLSL}
${ATMOS_GLSL}
${CLOUD_GLSL}
${COAST_GLSL}
${FRAG_BODY}
`;

// Uniforms declared by SHARED_GLSL / ATMOS_GLSL (names owned by A / C). They live in engine.shared once the owner installed them; until then (dev scenes)
// we MUST still provide neutral values - an undeclared sampler would default to unit 0 and form a feedback loop with the HDR target.
const SHARED_DECLS = [];
{
  const re = /uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?(float|int|bool|vec2|vec3|vec4|mat3|mat4|sampler2D|sampler3D)\s+(\w+)\s*;/g;
  const src = SHARED_GLSL + ATMOS_GLSL + CLOUD_GLSL + COAST_GLSL;
  let m;
  while ((m = re.exec(src))) SHARED_DECLS.push({ type: m[1], name: m[2] });
}
function neutral(type) {
  switch (type) {
    case 'float': case 'int': return 0;
    case 'bool': return false;
    case 'vec2': return new THREE.Vector2();
    case 'vec3': return new THREE.Vector3();
    case 'vec4': return new THREE.Vector4(0, 0, 0, 0); // NB: Vector4() defaults to w=1 (would switch the atmosphere ON with zeroed params)
    case 'mat3': return new THREE.Matrix3();
    case 'mat4': return new THREE.Matrix4();
    default: return null; // sampler -> three binds its empty texture
  }
}
/** Point the material at the live engine.shared uniform objects (also picks up modules installed after the planet was created). */
export function bindSharedUniforms(material, engine) {
  const u = material.uniforms, s = engine.shared;
  for (const d of SHARED_DECLS) {
    const live = s[d.name];
    if (live) { if (u[d.name] !== live) u[d.name] = live; } else if (!u[d.name]) u[d.name] = { value: neutral(d.type) };
  }
}

export function createTerrainMaterial(engine, desc, terrain, opts = {}) {
  const pal = paletteFor(desc);
  const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  const uniforms = Object.assign({}, engine.shared, {
    uOffA: { value: new THREE.Vector3() }, uOrigin: { value: new THREE.Vector3() }, uL2V: { value: new THREE.Matrix3() },
    uSea: { value: terrain.seaLevel == null ? -1e9 : terrain.seaLevel }, uAmp: { value: terrain.amplitude }, uPix: { value: 0.0035 },
    uCity: { value: cityStrength(desc) }, uRadius: { value: desc.radius || 1e6 },
    uDebug: { value: opts.debug || 0 }, uType: { value: TYPE_CODE[desc.type] != null ? TYPE_CODE[desc.type] : 0 }, uWaterMode: { value: opts.waterMode != null ? opts.waterMode : 1 },
  });
  for (const k of ['grass', 'savanna', 'forest', 'sand', 'rock', 'rock2', 'tundra', 'snow', 'shore', 'seabed', 'water', 'deep', 'acc', 'accEm']) {
    uniforms['u' + k[0].toUpperCase() + k.slice(1)] = { value: v3(pal[k]) };
  }
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
  bindSharedUniforms(mat, engine);
  return mat;
}

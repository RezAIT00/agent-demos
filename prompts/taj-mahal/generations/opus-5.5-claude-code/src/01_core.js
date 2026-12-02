// ============================================================================
//  Agra, 1653 — a floating voxel diorama.  Everything is generated in code.
// ============================================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const CAPTURE = new URLSearchParams(location.search).has('capture');
const DURATION = 14.0;
const scene = new THREE.Scene();
const UPDATERS = [];          // functions (t) -> pose dynamic things for time t
const REFL_HIDE = [];         // objects hidden while rendering reflections

// ---------------------------------------------------------------- utilities
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry32(1653);
const R = (a = 0, b = 1) => a + (b - a) * rng();
const RI = (a, b) => Math.floor(R(a, b + 1));
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
function hash3(x, y, z) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const hash2 = (x, z) => hash3(x, 7919, z);
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, oct = 4) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f + i * 17.3, z * f - i * 9.1); n += a; f *= 2.03; a *= 0.5; }
  return s / n;
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fract = (x) => x - Math.floor(x);
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- palette
// index 0 = air.  Each entry: sRGB colour, per-voxel variation, roughness, metalness, glow
const PAL = [null];
const PALN = {};
function mat(name, hex, v = 0.05, r = 0.85, m = 0, e = 0) {
  const c = new THREE.Color(hex);
  PAL.push({ r: c.r, g: c.g, b: c.b, v, rough: r, metal: m, glow: e });
  PALN[name] = PAL.length - 1;
  return PAL.length - 1;
}
const C = {
  marble: mat('marble', '#f5f1ec', 0.022, 0.32),
  marble2: mat('marble2', '#ebe5dc', 0.03, 0.36),
  marbleLine: mat('marbleLine', '#a8a29a', 0.03, 0.4),
  inlay: mat('inlay', '#3b3431', 0.06, 0.35),
  pietraR: mat('pietraR', '#b0412f', 0.08, 0.35),
  pietraG: mat('pietraG', '#4a7a42', 0.08, 0.35),
  gold: mat('gold', '#f0c060', 0.03, 0.32, 0.65),
  goldDull: mat('goldDull', '#d6a040', 0.05, 0.4, 0.5),
  sand: mat('sand', '#a8624a', 0.06, 0.88),
  sand2: mat('sand2', '#934f3c', 0.06, 0.88),
  sand3: mat('sand3', '#bb7358', 0.06, 0.88),
  sandWhite: mat('sandWhite', '#ece3d3', 0.03, 0.5),
  buff: mat('buff', '#cfb08a', 0.06, 0.9),
  buff2: mat('buff2', '#bd9c76', 0.06, 0.9),
  earth: mat('earth', '#b49871', 0.07, 0.95),
  lane: mat('lane', '#c7ac84', 0.05, 0.95),
  mud: mat('mud', '#8c7458', 0.07, 0.95),
  sandbank: mat('sandbank', '#d2bb93', 0.05, 0.95),
  grass: mat('grass', '#6f8f3c', 0.09, 0.95),
  grass2: mat('grass2', '#5f8233', 0.09, 0.95),
  hedge: mat('hedge', '#3f6a2c', 0.08, 0.95),
  cypress: mat('cypress', '#2d4d2a', 0.08, 0.95),
  neem: mat('neem', '#4d7330', 0.1, 0.95),
  neem2: mat('neem2', '#5d8436', 0.1, 0.95),
  banyan: mat('banyan', '#3d6228', 0.1, 0.95),
  trunk: mat('trunk', '#5b4330', 0.08, 0.95),
  flowerO: mat('flowerO', '#ee8c16', 0.08, 0.9),
  flowerR: mat('flowerR', '#d3304a', 0.08, 0.9),
  flowerP: mat('flowerP', '#f0b8c8', 0.06, 0.9),
  flowerY: mat('flowerY', '#f4d84e', 0.06, 0.9),
  rock1: mat('rock1', '#8d4b33', 0.08, 0.95),
  rock2: mat('rock2', '#a96a44', 0.08, 0.95),
  rock3: mat('rock3', '#6c4a36', 0.08, 0.95),
  rock4: mat('rock4', '#d0a77c', 0.07, 0.95),
  rock5: mat('rock5', '#8a7d72', 0.07, 0.95),
  rock6: mat('rock6', '#b65a3d', 0.08, 0.95),
  rock7: mat('rock7', '#c9a060', 0.07, 0.95),
  soil: mat('soil', '#7a5a3e', 0.08, 0.95),
  ochre: mat('ochre', '#d6a24f', 0.05, 0.9),
  pink: mat('pink', '#dc9c8a', 0.05, 0.9),
  rose: mat('rose', '#c9806e', 0.05, 0.9),
  sandH: mat('sandH', '#c58a5c', 0.05, 0.9),
  white: mat('white', '#e9dfc9', 0.04, 0.85),
  saffronW: mat('saffronW', '#dfa864', 0.05, 0.9),
  terracotta: mat('terracotta', '#b8694a', 0.06, 0.9),
  yellowW: mat('yellowW', '#e3c27a', 0.05, 0.9),
  trim: mat('trim', '#efe6d2', 0.03, 0.85),
  wood: mat('wood', '#6e4a2c', 0.08, 0.85),
  woodD: mat('woodD', '#4d3320', 0.08, 0.85),
  bamboo: mat('bamboo', '#c7a764', 0.08, 0.8),
  window: mat('window', '#2b211b', 0.04, 0.7),
  door: mat('door', '#5a3a22', 0.06, 0.8),
  clothR: mat('clothR', '#c8302c', 0.04, 0.9),
  clothS: mat('clothS', '#eba424', 0.04, 0.9),
  clothB: mat('clothB', '#2e4f9e', 0.04, 0.9),
  clothG: mat('clothG', '#2f8a58', 0.04, 0.9),
  clothP: mat('clothP', '#d64f8c', 0.04, 0.9),
  clothY: mat('clothY', '#f0d040', 0.04, 0.9),
  clothV: mat('clothV', '#7a3a9a', 0.04, 0.9),
  clothW: mat('clothW', '#f1ece2', 0.03, 0.9),
  stripe: mat('stripe', '#f2ece0', 0.03, 0.6),
  coal: mat('coal', '#3a2a22', 0.05, 0.9),
  fire: mat('fire', '#ff9a3a', 0.05, 0.9, 0, 1.4),
  ghat: mat('ghat', '#d4b994', 0.05, 0.85),
  ghat2: mat('ghat2', '#c2a37c', 0.05, 0.85),
  wetstone: mat('wetstone', '#8f7a62', 0.05, 0.6),
  elephant: mat('elephant', '#a39a93', 0.05, 0.9),
  elephantD: mat('elephantD', '#8c837d', 0.05, 0.9),
  ivory: mat('ivory', '#f2ead8', 0.02, 0.5),
  camel: mat('camel', '#c49a62', 0.05, 0.95),
  bullock: mat('bullock', '#e2dcd0', 0.04, 0.9),
  horse: mat('horse', '#5a3a26', 0.05, 0.85),
  horseW: mat('horseW', '#e6e0d6', 0.04, 0.85),
  copper: mat('copper', '#b06a3a', 0.05, 0.5, 0.7),
  hayB: mat('hayB', '#d8be72', 0.08, 0.95),
};

// ---------------------------------------------------------------- voxel grid
class Grid {
  constructor(nx, ny, nz, ox, oy, oz, s = 1, solidBelow = false) {
    Object.assign(this, { nx, ny, nz, ox, oy, oz, s, solidBelow });
    this.d = new Uint8Array(nx * ny * nz);
  }
  get(i, j, k) {
    if (j < 0) return this.solidBelow ? 255 : 0;
    if (i < 0 || k < 0 || i >= this.nx || j >= this.ny || k >= this.nz) return 0;
    return this.d[(j * this.nz + k) * this.nx + i];
  }
  set(i, j, k, v) {
    if (i < 0 || j < 0 || k < 0 || i >= this.nx || j >= this.ny || k >= this.nz) return;
    this.d[(j * this.nz + k) * this.nx + i] = v;
  }
  setIfEmpty(i, j, k, v) { if (this.get(i, j, k) === 0) this.set(i, j, k, v); }
  box(i0, j0, k0, i1, j1, k1, v) { // inclusive-exclusive cell ranges
    for (let j = j0; j < j1; j++) for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) this.set(i, j, k, v);
  }
  // world <-> cell helpers
  ci(x) { return Math.floor((x - this.ox) / this.s + 1e-6); }
  cj(y) { return Math.floor((y - this.oy) / this.s + 1e-6); }
  ck(z) { return Math.floor((z - this.oz) / this.s + 1e-6); }
  wx(i) { return this.ox + (i + 0.5) * this.s; }
  wy(j) { return this.oy + (j + 0.5) * this.s; }
  wz(k) { return this.oz + (k + 0.5) * this.s; }
  // world-space box [x0,x1)x[y0,y1)x[z0,z1)
  wbox(x0, y0, z0, x1, y1, z1, v) {
    this.box(this.ci(x0), this.cj(y0), this.ck(z0), this.ci(x1), this.cj(y1), this.ck(z1), v);
  }
  wset(x, y, z, v) { this.set(this.ci(x), this.cj(y), this.ck(z), v); }
  wget(x, y, z) { return this.get(this.ci(x), this.cj(y), this.ck(z)); }
}

// ---------------------------------------------------------------- mesher
// Face-culled voxel mesh with per-vertex ambient occlusion and per-voxel colour jitter.
const FACEDEF = [
  // normal, U, V, origin offset
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], o: [1, 0, 0] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], o: [0, 0, 0] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], o: [0, 1, 0] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], o: [0, 0, 0] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], o: [0, 0, 1] },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0], o: [0, 0, 0] },
];
const AOV = [0.38, 0.6, 0.8, 1.0];

function meshGrid(g, opts = {}) {
  const { nx, ny, nz } = g;
  const d = g.d;
  let cap = 1 << 16, nv = 0, ni = 0;
  let pos = new Int16Array(cap * 3), nor = new Int8Array(cap * 3), col = new Uint8Array(cap * 4), mt = new Uint8Array(cap * 4);
  let idx = new Uint32Array(cap * 1.5);
  const grow = () => {
    cap *= 2;
    const p2 = new Int16Array(cap * 3); p2.set(pos); pos = p2;
    const n2 = new Int8Array(cap * 3); n2.set(nor); nor = n2;
    const c2 = new Uint8Array(cap * 4); c2.set(col); col = c2;
    const m2 = new Uint8Array(cap * 4); m2.set(mt); mt = m2;
    const i2 = new Uint32Array(cap * 1.5); i2.set(idx); idx = i2;
  };
  const sx = 1, sz = nx, sy = nx * nz;
  const solid = (i, j, k) => {
    if (j < 0) return g.solidBelow ? 1 : 0;
    if (i < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return 0;
    return d[j * sy + k * sz + i] !== 0 ? 1 : 0;
  };
  const jit = opts.jitter ?? 1;
  const lowF = opts.lowFreq ?? 0.12;
  const ao = [0, 0, 0, 0];
  for (let j = 0; j < ny; j++) {
    for (let k = 0; k < nz; k++) {
      let base = j * sy + k * sz;
      for (let i = 0; i < nx; i++) {
        const m = d[base + i];
        if (m === 0 || m === 255) continue;
        const P = PAL[m];
        const h = hash3(i + (opts.seed || 0), j, k);
        const lf = vnoise(i * lowF + 3.1, (k + j * 0.7) * lowF);
        const f = 1 + jit * P.v * ((h - 0.5) * 2 + (lf - 0.5) * 1.2);
        const cr = Math.round(clamp(P.r * f, 0, 1) * 255);
        const cg = Math.round(clamp(P.g * f, 0, 1) * 255);
        const cb = Math.round(clamp(P.b * f, 0, 1) * 255);
        for (let fi = 0; fi < 6; fi++) {
          const F = FACEDEF[fi];
          const ni_ = i + F.n[0], nj = j + F.n[1], nk = k + F.n[2];
          if (solid(ni_, nj, nk)) continue;
          if (opts.skipDown && fi === 3) continue;
          if (nv + 4 > cap) grow();
          // AO
          for (let c = 0; c < 4; c++) {
            const cu = (c === 1 || c === 2) ? 1 : 0, cv = (c >= 2) ? 1 : 0;
            const du = cu ? 1 : -1, dv = cv ? 1 : -1;
            const s1 = solid(ni_ + F.u[0] * du, nj + F.u[1] * du, nk + F.u[2] * du);
            const s2 = solid(ni_ + F.v[0] * dv, nj + F.v[1] * dv, nk + F.v[2] * dv);
            const cc = solid(ni_ + F.u[0] * du + F.v[0] * dv, nj + F.u[1] * du + F.v[1] * dv, nk + F.u[2] * du + F.v[2] * dv);
            ao[c] = (s1 && s2) ? 0 : 3 - (s1 + s2 + cc);
            const vx = i + F.o[0] + F.u[0] * cu + F.v[0] * cv;
            const vy = j + F.o[1] + F.u[1] * cu + F.v[1] * cv;
            const vz = k + F.o[2] + F.u[2] * cu + F.v[2] * cv;
            const p = (nv + c) * 3;
            pos[p] = vx; pos[p + 1] = vy; pos[p + 2] = vz;
            nor[p] = F.n[0] * 127; nor[p + 1] = F.n[1] * 127; nor[p + 2] = F.n[2] * 127;
            const q = (nv + c) * 4;
            col[q] = cr; col[q + 1] = cg; col[q + 2] = cb; col[q + 3] = Math.round(AOV[ao[c]] * 255);
            mt[q] = Math.round(P.rough * 255); mt[q + 1] = Math.round(P.metal * 255); mt[q + 2] = Math.round(Math.min(P.glow, 1) * 255); mt[q + 3] = 0;
          }
          if (ao[0] + ao[2] < ao[1] + ao[3]) {
            idx[ni++] = nv + 1; idx[ni++] = nv + 2; idx[ni++] = nv + 3;
            idx[ni++] = nv + 1; idx[ni++] = nv + 3; idx[ni++] = nv;
          } else {
            idx[ni++] = nv; idx[ni++] = nv + 1; idx[ni++] = nv + 2;
            idx[ni++] = nv; idx[ni++] = nv + 2; idx[ni++] = nv + 3;
          }
          nv += 4;
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, nv * 3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor.slice(0, nv * 3), 3, true));
  geo.setAttribute('vcol', new THREE.BufferAttribute(col.slice(0, nv * 4), 4, true));
  geo.setAttribute('vmat', new THREE.BufferAttribute(mt.slice(0, nv * 4), 4, true));
  geo.setIndex(new THREE.BufferAttribute(idx.slice(0, ni), 1));
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  geo.userData.faces = nv / 4;
  return geo;
}

// ---------------------------------------------------------------- voxel material (rounded bevel + AO)
function voxelMaterial(mode, o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: o.rough ?? 0.85, metalness: 0, vertexColors: false });
  const merged = mode === 'merged';
  const bevW = (o.bevelW ?? 0.16).toFixed(3), bevK = (o.bevelK ?? 0.9).toFixed(3);
  const pixA = (o.pixA ?? 0.12).toFixed(3), pixB = (o.pixB ?? 0.42).toFixed(3), edgeD = (o.edge ?? 0.13).toFixed(3);
  const center = merged ? '' : ' + 0.5';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
${merged ? 'attribute vec4 vcol; attribute vec4 vmat;' : ''}
varying vec3 vVC; varying float vAO; varying vec3 vMT; varying vec3 vGP; varying vec3 vON;
varying vec3 vAX; varying vec3 vAY; varying vec3 vAZ;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vGP = position; vON = normal;
${merged ? 'vVC = pow(vcol.rgb, vec3(2.2)); vAO = vcol.a; vMT = vmat.rgb;' : `vVC = vec3(1.0); vAO = 1.0; vMT = vec3(${(o.rough ?? 0.85).toFixed(3)}, ${(o.metal ?? 0).toFixed(3)}, ${(o.glow ?? 0).toFixed(3)});`}
mat3 bm_ = normalMatrix;
#ifdef USE_INSTANCING
  bm_ = normalMatrix * mat3(instanceMatrix);
#endif
vAX = bm_ * vec3(1.0, 0.0, 0.0); vAY = bm_ * vec3(0.0, 1.0, 0.0); vAZ = bm_ * vec3(0.0, 0.0, 1.0);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vVC; varying float vAO; varying vec3 vMT; varying vec3 vGP; varying vec3 vON;
varying vec3 vAX; varying vec3 vAY; varying vec3 vAZ;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= vVC;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = vMT.r;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
metalnessFactor = vMT.g;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec3 an = abs(normalize(vON));
  vec3 f = fract(vGP${center}) - 0.5;
  vec3 fw = fwidth(vGP);
  float pix = max(max(fw.x, fw.y), fw.z);
  float fade = 1.0 - smoothstep(${pixA}, ${pixB}, pix);
  vec3 e = smoothstep(vec3(0.5 - ${bevW}), vec3(0.5), abs(f)) * sign(f) * (vec3(1.0) - an);
  vec3 bv = (normalize(vAX) * e.x + normalize(vAY) * e.y + normalize(vAZ) * e.z) * fade;
  normal = normalize(normal + bv * ${bevK});
  float edg = max(max(abs(e.x), abs(e.y)), abs(e.z));
  diffuseColor.rgb *= 1.0 - ${edgeD} * edg * fade;
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vMT.b * 3.0;`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
reflectedLight.indirectDiffuse *= vAO;
reflectedLight.indirectSpecular *= vAO;
reflectedLight.directDiffuse *= mix(1.0, vAO, 0.45);
reflectedLight.directSpecular *= mix(1.0, vAO, 0.45);`);
  };
  m.customProgramCacheKey = () => 'vox-' + mode + bevW + bevK + pixA + pixB + edgeD + (o.rough ?? 0.85) + (o.metal ?? 0) + (o.glow ?? 0);
  return m;
}

// small helper to mesh a tiny model grid built by a callback
function buildModel(nx, ny, nz, fn, opts = {}) {
  const g = new Grid(nx, ny, nz, 0, 0, 0, 1);
  fn(g);
  return meshGrid(g, opts);
}

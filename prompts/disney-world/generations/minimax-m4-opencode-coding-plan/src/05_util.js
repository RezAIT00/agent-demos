import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const QS = new URLSearchParams(location.search);
const RENDER = QS.has('render');
const SS = Math.max(1, parseFloat(QS.get('ss') || '1'));
const NOPOST = QS.has('nopost');
const LOOP = 12, FPS = 30;
const TAU = Math.PI * 2;
const STEPS = [];    // build steps run after the island fill: { name, fn }
const UPDATERS = []; // fn(t) pose everything for loop time t (seconds, 0..12)

// ---------------------------------------------------------------- random / noise (all seeded, nothing at runtime)
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20261204);
const rnd = (a = 1, b) => (b === undefined ? rng() * a : a + rng() * (b - a));
const rndi = (a, b) => Math.floor(a + rng() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const hash2 = (x, z) => hash3(x, 91, z);
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, o = 4) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < o; i++) { s += a * vnoise(x * f + i * 17.3, z * f + i * 9.1); n += a; a *= 0.5; f *= 2; }
  return s / n;
}
function vnoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const h = (a, b, c) => hash3(xi + a, yi + b, zi + c);
  const x00 = lerp(h(0, 0, 0), h(1, 0, 0), u), x10 = lerp(h(0, 1, 0), h(1, 1, 0), u);
  const x01 = lerp(h(0, 0, 1), h(1, 0, 1), u), x11 = lerp(h(0, 1, 1), h(1, 1, 1), u);
  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
}

// ---------------------------------------------------------------- materials (palette)
const MATS = [null];
const C = {};
function M(hex, jit = 0.05, grp = 0) {
  const c = new THREE.Color(hex);
  MATS.push({ r: c.r, g: c.g, b: c.b, jit, grp });
  return MATS.length - 1;
}
function def(name, hex, jit = 0.05, grp = 0) { C[name] = M(hex, jit, grp); }
const WATER = 255;
// ground
def('GRASS_D', '#4a9a32', 0.06); def('GRASS', '#58aa3a', 0.06); def('GRASS_L', '#66b842', 0.06); def('GRASS_LL', '#78c64e', 0.06);
def('SAV_D', '#bfae48', 0.06); def('SAV', '#d0be54', 0.06); def('SAV_L', '#decc64', 0.06);
def('SAND', '#ead9a6', 0.05); def('SAND_D', '#d6c088', 0.05); def('LAKEBED', '#c9bb8c', 0.05);
def('DESERT', '#dba468', 0.06); def('DESERT_D', '#c68a52', 0.06);
// strata
def('SOIL', '#5a4330', 0.08); def('STR_SAND', '#d8be86', 0.06); def('STR_CLAY', '#d9823e', 0.07); def('STR_CLAY2', '#c26e30', 0.07);
def('STR_LIME', '#eae2cc', 0.05); def('STR_LIME2', '#d6ccb4', 0.06); def('STR_PEAT', '#43352a', 0.08);
def('STR_ROCK1', '#8e7e6e', 0.08); def('STR_ROCK2', '#6e6055', 0.08); def('STR_ROCK3', '#4c423c', 0.08);
def('MOSS', '#5e9a3a', 0.08); def('MOSS_D', '#3e7a2e', 0.08);
// paving
def('PATH', '#dccfb4', 0.035); def('PATH_D', '#c6b89a', 0.035); def('PLAZA', '#e4d8c0', 0.03); def('PLAZA_D', '#cdbf9f', 0.03);
def('ROAD', '#8f8a84', 0.03); def('SIDEWALK', '#d2c8b4', 0.03); def('GRAVEL', '#8a8278', 0.06);
// plants
def('TRUNK', '#6b4a2e', 0.08); def('TRUNK_D', '#4e3622', 0.08); def('PALM_T', '#8c6c46', 0.08); def('PALM_T2', '#7a5c3a', 0.08);
def('LEAF_D', '#2c7a30', 0.09); def('LEAF', '#3c9238', 0.09); def('LEAF_L', '#55aa44', 0.09); def('LEAF_LL', '#74c052', 0.09); def('LEAF_Y', '#9acb3e', 0.09);
def('PALM_F', '#3e9b3a', 0.08); def('PALM_F2', '#52b046', 0.08); def('PALM_F3', '#2f8432', 0.08);
def('MOSSG', '#a3ad92', 0.07); def('MOSSG2', '#8c987c', 0.07);
def('CYPRESS', '#35694a', 0.08); def('CYPRESS_D', '#2a543c', 0.08);
def('TOPIARY', '#2a8a3c', 0.06); def('TOPIARY_L', '#3ea04a', 0.06); def('BUSH', '#3a8a34', 0.08); def('BUSH_L', '#4fa040', 0.08);
def('FL_RED', '#e23a2e', 0.05); def('FL_YEL', '#f8d32c', 0.05); def('FL_PUR', '#9a4fd0', 0.05); def('FL_PINK', '#f26ba8', 0.05);
def('FL_ORG', '#f58c20', 0.05); def('FL_WHITE', '#fafafa', 0.03); def('FL_BLUE', '#4a8ae8', 0.05); def('FL_MAG', '#d42a8a', 0.05);
def('ACACIA_L', '#6e8e34', 0.08); def('ACACIA_L2', '#86a03e', 0.08);
def('TOL_BARK', '#7a5a3c', 0.07); def('TOL_BARK_D', '#5a4028', 0.07); def('TOL_BARK_L', '#9a7850', 0.06);
def('GIRAFFE', '#e8b04a', 0.05); def('GIRAFFE_S', '#8a5a2a', 0.05); def('ELEPHANT', '#8c8c94', 0.05); def('ELEPHANT_D', '#74747c', 0.05); def('TUSK', '#f4f0e0', 0.03);
// rock
def('ROCK_R1', '#c8552b', 0.07); def('ROCK_R2', '#da6c34', 0.07); def('ROCK_R3', '#b0431e', 0.07); def('ROCK_O', '#e28c4c', 0.07);
def('ROCK_D', '#8c3418', 0.07); def('ROCK_T', '#eaa868', 0.06); def('CACTUS', '#4a8a3e', 0.07);
def('WOOD', '#8a5a34', 0.07); def('WOOD_D', '#5e3e24', 0.07); def('WOOD_L', '#a87a4a', 0.07);
// castle
def('CASTLE_W', '#f4f1e8', 0.03); def('CASTLE_C', '#e9e0cc', 0.035); def('CASTLE_B', '#cdc2ad', 0.04); def('CASTLE_S', '#b4a994', 0.04);
def('ROOF_B', '#1e3f9c', 0.05); def('ROOF_B2', '#2a52b8', 0.05); def('ROOF_B3', '#16307c', 0.05);
def('GOLD', '#f4c434', 0.04); def('GOLD_D', '#d9a020', 0.04);
def('WIN_D', '#2a2f45', 0.03); def('WIN_G', '#ffd27a', 0.03, 1); def('LAMP', '#ffe59a', 0.0, 1); def('GLOW', '#ffb85a', 0.0, 1);
def('IRON', '#2a2c32', 0.03);
// main street
def('BRICK', '#b4442f', 0.06); def('BRICK_D', '#98382a', 0.06); def('TRIM', '#fbf8f0', 0.02); def('CLOCK', '#fdfcf4', 0.0);
def('P_PINK', '#f4b6c2', 0.03); def('P_YEL', '#f7e08c', 0.03); def('P_MINT', '#a9ddc2', 0.03); def('P_BLUE', '#a9c9ea', 0.03);
def('P_CREAM', '#f2e6cb', 0.03); def('P_SALMON', '#eba28a', 0.03); def('P_LAV', '#cdb4e4', 0.03); def('P_PEACH', '#f7c8a0', 0.03);
def('R_SLATE', '#4c4e5a', 0.05); def('R_RED', '#a8442e', 0.05); def('R_TEAL', '#2f6e6a', 0.05); def('R_GREEN', '#3e6a4a', 0.05);
def('R_COPPER', '#5fae9a', 0.05); def('R_BROWN', '#6a4632', 0.05);
def('AWN_RED', '#d83a30', 0.03); def('AWN_GRN', '#2f8a4a', 0.03); def('AWN_BLUE', '#2f5fa8', 0.03); def('AWN_YEL', '#f0c030', 0.03);
def('GLASS', '#a8cde6', 0.02); def('GLASS_D', '#3a4a66', 0.03); def('SHOP_GLOW', '#ffe2a0', 0.03, 1);
def('ST_ROOF', '#3e5a52', 0.05);
// infrastructure
def('RAIL', '#55555e', 0.04); def('TIE', '#5a4030', 0.06); def('BEAM', '#d8d8d2', 0.03); def('PYLON', '#c4c4be', 0.03); def('CABLE', '#3a3c44', 0.03);
// space mountain
def('SM_W', '#f2f4f8', 0.02); def('SM_RIB', '#ffffff', 0.01); def('SM_SH', '#d2d8e4', 0.03); def('SM_DARK', '#3a4258', 0.03);
// spaceship earth (metal group)
def('SE_1', '#dfe3ea', 0.02, 2); def('SE_2', '#c6ccd6', 0.02, 2); def('SE_3', '#f2f4f8', 0.02, 2); def('SE_LINE', '#8a919c', 0.02, 2);
def('SE_LEG', '#a4aab2', 0.02, 2); def('SE_BASE', '#70747c', 0.03, 2); def('SE_DARK', '#4a4e56', 0.03, 2);
// epcot pavilions
def('PAG_RED', '#c8322b', 0.04); def('PAG_ROOF', '#3c3c46', 0.04); def('PAG_W', '#f2eada', 0.03);
def('PYR', '#cdbb8c', 0.05); def('PYR_D', '#b09e72', 0.05); def('PYR_T', '#8a3a2a', 0.04);
def('MOOR', '#e2c48c', 0.04); def('MOOR_B', '#2a6cb8', 0.03); def('MOOR_W', '#f6f0e0', 0.03); def('MOOR_G', '#2e8a5a', 0.04);
def('TIMBER', '#5a4030', 0.05); def('HALF_W', '#f0e9db', 0.03);
// hollywood tower
def('TOL_TAN', '#dbb98f', 0.04); def('TOL_TAN2', '#c9a67c', 0.04); def('TOL_ROSE', '#c98a7c', 0.04); def('TOL_ROSE2', '#b4706a', 0.04);
def('TOL_DARK', '#7a5248', 0.04); def('TOL_WIN', '#2b2b3a', 0.03); def('TOL_SCAR', '#33282a', 0.06); def('TOL_ROOF', '#a8523a', 0.05);
// contemporary
def('CONT_W', '#eeeae2', 0.025); def('CONT_G', '#2e3f52', 0.03); def('CONT_GL', '#86a8c0', 0.03); def('CONT_B', '#7a5a40', 0.04); def('POOL', '#3fc8d8', 0.03);
// sky things
def('CLOUD', '#ffffff', 0.015); def('CLOUD_S', '#e6ecf8', 0.015); def('LIGHTHOUSE', '#fbfbf8', 0.02); def('LIGHTHOUSE_R', '#d8362c', 0.03);
def('BASKET', '#8a5a30', 0.06); def('STRING', '#e8e8e8', 0.0);
def('SMOKE', '#f2f2f2', 0.02); def('MIST', '#ffffff', 0.0);
def('MONO_W', '#f6f7f9', 0.015); def('MONO_S', '#18a0c8', 0.02); def('FL_GRN', '#3cc24a', 0.05);
def('LOCO_R', '#c8281e', 0.03); def('LOCO_K', '#1c1c20', 0.03); def('CAR_Y', '#f2d24a', 0.03); def('CAR_C', '#f4ead2', 0.03); def('TRAIN_WIN', '#2a3550', 0.02);

// ---------------------------------------------------------------- growable geometry buffer
class GB {
  constructor(cap = 1 << 16) {
    this.cap = cap; this.p = new Float32Array(cap * 3); this.n = new Int8Array(cap * 3); this.c = new Uint8Array(cap * 3);
    this.i = new Uint32Array((cap * 1.5) | 0); this.nv = 0; this.ni = 0;
  }
  grow() {
    const cap = this.cap * 2;
    const p = new Float32Array(cap * 3); p.set(this.p); this.p = p;
    const n = new Int8Array(cap * 3); n.set(this.n); this.n = n;
    const c = new Uint8Array(cap * 3); c.set(this.c); this.c = c;
    const i = new Uint32Array((cap * 1.5) | 0); i.set(this.i); this.i = i;
    this.cap = cap;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, this.nv * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.n.slice(0, this.nv * 3), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, this.nv * 3), 3, true));
    g.setIndex(new THREE.BufferAttribute(this.i.slice(0, this.ni), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

// ---------------------------------------------------------------- voxel grid
class Vox {
  constructor(x0, y0, z0, nx, ny, nz) {
    this.x0 = x0; this.y0 = y0; this.z0 = z0; this.nx = nx; this.ny = ny; this.nz = nz;
    this.d = new Uint8Array(nx * ny * nz);
    this.sxy = nx * nz;
    this.ox = 0; this.oy = 0; this.oz = 0; // drawing offset: builders design in local coords and place with these
  }
  inb(x, y, z) { return x >= this.x0 && x < this.x0 + this.nx && y >= this.y0 && y < this.y0 + this.ny && z >= this.z0 && z < this.z0 + this.nz; }
  get(x, y, z) { x += this.ox; y += this.oy; z += this.oz; return this.inb(x, y, z) ? this.d[(y - this.y0) * this.sxy + (z - this.z0) * this.nx + (x - this.x0)] : 0; }
  set(x, y, z, m) {
    x += this.ox; y += this.oy; z += this.oz;
    if (x < this.x0 || x >= this.x0 + this.nx || y < this.y0 || y >= this.y0 + this.ny || z < this.z0 || z >= this.z0 + this.nz) return;
    this.d[(y - this.y0) * this.sxy + (z - this.z0) * this.nx + (x - this.x0)] = m;
  }
  setIf(x, y, z, m) { if (this.get(x, y, z) === 0) this.set(x, y, z, m); }
  box(x0, y0, z0, x1, y1, z1, m) {
    x0 += this.ox; y0 += this.oy; z0 += this.oz; x1 += this.ox; y1 += this.oy; z1 += this.oz;
    x0 = Math.max(x0, this.x0); y0 = Math.max(y0, this.y0); z0 = Math.max(z0, this.z0);
    x1 = Math.min(x1, this.x0 + this.nx - 1); y1 = Math.min(y1, this.y0 + this.ny - 1); z1 = Math.min(z1, this.z0 + this.nz - 1);
    const d = this.d, nx = this.nx, sxy = this.sxy;
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const o = (y - this.y0) * sxy + (z - this.z0) * nx - this.x0;
      for (let x = x0; x <= x1; x++) d[o + x] = m;
    }
  }
  // filled vertical cylinder; cx,cz are voxel-space centres (a voxel spans [x,x+1])
  cyl(cx, cz, y0, y1, r, m) {
    const r2 = r * r;
    for (let y = y0; y <= y1; y++) for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x + 0.5 - cx, dz = z + 0.5 - cz;
      if (dx * dx + dz * dz <= r2) this.set(x, y, z, m);
    }
  }
  cone(cx, cz, y0, y1, r0, r1, m) {
    for (let y = y0; y <= y1; y++) { const t = y1 === y0 ? 0 : (y - y0) / (y1 - y0); this.cyl(cx, cz, y, y, r0 + (r1 - r0) * t, m); }
  }
  // witch-hat spire: concave cone
  spire(cx, cz, y0, h, r0, m, pw = 1.25) {
    for (let k = 0; k < h; k++) { const t = k / h; this.cyl(cx, cz, y0 + k, y0 + k, r0 * Math.pow(1 - t, pw) + 0.45, m); }
  }
  sph(cx, cy, cz, r, m) { this.ell(cx, cy, cz, r, r, r, m); }
  ell(cx, cy, cz, rx, ry, rz, m) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, dz = (z + 0.5 - cz) / rz;
      if (dx * dx + dy * dy + dz * dz <= 1) this.set(x, y, z, m);
    }
  }
  ring(cx, cz, y0, y1, r0, r1, m) {
    for (let y = y0; y <= y1; y++) for (let z = Math.floor(cz - r1); z <= Math.ceil(cz + r1); z++) for (let x = Math.floor(cx - r1); x <= Math.ceil(cx + r1); x++) {
      const dx = x + 0.5 - cx, dz = z + 0.5 - cz, q = dx * dx + dz * dz;
      if (q <= r1 * r1 && q >= r0 * r0) this.set(x, y, z, m);
    }
  }
  line(x0, y0, z0, x1, y1, z1, m, th = 0) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) * 1.5));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = Math.round(x0 + dx * t), y = Math.round(y0 + dy * t), z = Math.round(z0 + dz * t);
      if (th <= 0) this.set(x, y, z, m); else this.box(x, y, z, x + th, y + th, z + th, m);
    }
  }
  clearBox(x0, y0, z0, x1, y1, z1) { this.box(x0, y0, z0, x1, y1, z1, 0); }
}

// ---------------------------------------------------------------- mesher (exposed faces only, baked vertex AO)
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0], c: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];
for (const f of FACES) {
  f.ao = [];
  for (const c of f.c) {
    const t = [];
    for (let a = 0; a < 3; a++) if (f.n[a] === 0) t.push([a, c[a] ? 1 : -1]);
    const o1 = [f.n[0], f.n[1], f.n[2]], o2 = [f.n[0], f.n[1], f.n[2]], o3 = [f.n[0], f.n[1], f.n[2]];
    o1[t[0][0]] += t[0][1]; o2[t[1][0]] += t[1][1]; o3[t[0][0]] += t[0][1]; o3[t[1][0]] += t[1][1];
    f.ao.push([...o1, ...o2, ...o3]);
  }
}
const AOV = [0.46, 0.66, 0.84, 1.0];

function meshVox(v, opt = {}) {
  const nx = v.nx, ny = v.ny, nz = v.nz, d = v.d, sxy = nx * nz, ox = v.x0, oy = v.y0, oz = v.z0;
  const bufs = [new GB(1 << 18), new GB(1 << 14), new GB(1 << 14)];
  const wpos = [], widx = [];
  const occ = (x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= nx || y >= nz || z >= ny) return 0;
    const m = d[(y * nz + z) * nx + x];
    return m !== 0 && m !== WATER ? 1 : 0;
  };
  const ao = [0, 0, 0, 0];
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) {
    let i = (y * nz + z) * nx;
    for (let x = 0; x < nx; x++, i++) {
      const m = d[i];
      if (m === 0) continue;
      if (m === WATER) {
        if (opt.water && y < ny - 1 && d[i + sxy] === 0) {
          const b = wpos.length / 3;
          wpos.push(x + ox, y + 1 + oy, z + oz, x + ox, y + 1 + oy, z + 1 + oz, x + 1 + ox, y + 1 + oy, z + 1 + oz, x + 1 + ox, y + 1 + oy, z + oz);
          widx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        }
        continue;
      }
      const mt = MATS[m];
      const b = bufs[mt.grp];
      let r = mt.r, g = mt.g, bl = mt.b;
      if (mt.jit > 0) { const j = 1 + mt.jit * (hash3(x + ox, y + oy, z + oz) * 2 - 1); r *= j; g *= j; bl *= j; }
      for (let f = 0; f < 6; f++) {
        const F = FACES[f];
        const ax = x + F.n[0], ay = y + F.n[1], az = z + F.n[2];
        let nm = 0;
        if (ax >= 0 && ay >= 0 && az >= 0 && ax < nx && ay < ny && az < nz) nm = d[(ay * nz + az) * nx + ax];
        if (nm !== 0 && nm !== WATER) continue;
        if ((b.nv + 4) * 3 > b.p.length) b.grow();
        const useAO = mt.grp !== 1;
        for (let k = 0; k < 4; k++) {
          const c = F.c[k];
          const vp = (b.nv + k) * 3;
          b.p[vp] = x + c[0] + ox; b.p[vp + 1] = y + c[1] + oy; b.p[vp + 2] = z + c[2] + oz;
          b.n[vp] = F.n[0] * 127; b.n[vp + 1] = F.n[1] * 127; b.n[vp + 2] = F.n[2] * 127;
          let a = 1;
          if (useAO) {
            const o = F.ao[k];
            const s1 = occ(x + o[0], y + o[1], z + o[2]), s2 = occ(x + o[3], y + o[4], z + o[5]), s3 = occ(x + o[6], y + o[7], z + o[8]);
            a = AOV[(s1 && s2) ? 0 : 3 - (s1 + s2 + s3)];
          }
          ao[k] = a;
          b.c[vp] = Math.min(255, r * a * 255); b.c[vp + 1] = Math.min(255, g * a * 255); b.c[vp + 2] = Math.min(255, bl * a * 255);
        }
        if (b.ni + 6 > b.i.length) b.grow();
        const v0 = b.nv;
        if (ao[0] + ao[2] >= ao[1] + ao[3]) { b.i[b.ni++] = v0; b.i[b.ni++] = v0 + 1; b.i[b.ni++] = v0 + 2; b.i[b.ni++] = v0; b.i[b.ni++] = v0 + 2; b.i[b.ni++] = v0 + 3; }
        else { b.i[b.ni++] = v0 + 1; b.i[b.ni++] = v0 + 2; b.i[b.ni++] = v0 + 3; b.i[b.ni++] = v0 + 1; b.i[b.ni++] = v0 + 3; b.i[b.ni++] = v0; }
        b.nv += 4;
      }
    }
  }
  const out = { opaque: bufs[0].geometry(), emis: bufs[1].geometry(), metal: bufs[2].geometry(), water: null, quads: 0 };
  out.quads = (bufs[0].nv + bufs[1].nv + bufs[2].nv) / 4;
  if (opt.water && wpos.length) {
    // shore distance by BFS over the water cells that have a top face
    const idOf = new Map(), cells = [];
    for (let q = 0; q < wpos.length / 12; q++) {
      const b = q * 12, x = Math.round(wpos[b] - ox), y = Math.round(wpos[b + 1] - oy) - 1, z = Math.round(wpos[b + 2] - oz);
      idOf.set((y * nz + z) * nx + x, cells.length); cells.push([x, y, z]);
    }
    const dist = new Int16Array(cells.length).fill(-1), queue = [];
    for (let k = 0; k < cells.length; k++) {
      const [x, y, z] = cells[k];
      let shore = false;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Z = z + dz;
        if (X < 0 || Z < 0 || X >= nx || Z >= nz) { shore = true; break; }
        if (d[(y * nz + Z) * nx + X] !== WATER) { shore = true; break; }
      }
      if (shore) { dist[k] = 0; queue.push(k); }
    }
    for (let h = 0; h < queue.length; h++) {
      const k = queue[h], [x, y, z] = cells[k];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Z = z + dz;
        if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue;
        const j = idOf.get((y * nz + Z) * nx + X);
        if (j !== undefined && dist[j] < 0) { dist[j] = dist[k] + 1; queue.push(j); }
      }
    }
    const shore = new Float32Array(wpos.length / 3);
    for (let q = 0; q < cells.length; q++) { const s = Math.min(dist[q] < 0 ? 0 : dist[q], 26) / 26; for (let k = 0; k < 4; k++) shore[q * 4 + k] = s; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wpos), 3));
    g.setAttribute('aShore', new THREE.BufferAttribute(shore, 1));
    const wn = new Float32Array(wpos.length); for (let k = 1; k < wn.length; k += 3) wn[k] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(wn, 3));
    g.setIndex(widx);
    g.computeBoundingSphere();
    out.water = g;
  }
  return out;
}

// ---------------------------------------------------------------- box-list geometry (vertex coloured, for instanced props)
function boxGeo(boxes) {
  const pos = [], nor = [], col = [], idx = [];
  const tmp = new THREE.Color();
  for (const b of boxes) {
    const [x0, y0, z0, x1, y1, z1, hex] = b;
    tmp.set(hex);
    const r = tmp.r, g = tmp.g, bl = tmp.b;
    for (const F of FACES) {
      const base = pos.length / 3;
      for (const c of F.c) {
        pos.push(c[0] ? x1 : x0, c[1] ? y1 : y0, c[2] ? z1 : z0);
        nor.push(F.n[0], F.n[1], F.n[2]);
        col.push(r, g, bl);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------- closed / open Catmull-Rom path with arc-length lookup
class Path {
  constructor(pts, closed = true, M = 1200) {
    this.closed = closed;
    const P = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const N = P.length, raw = [];
    const segs = closed ? N : N - 1, SUB = 28;
    const cr = (a, b, c, e, t) => {
      const t2 = t * t, t3 = t2 * t;
      return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - e) * t2 + (-a + 3 * b - 3 * c + e) * t3);
    };
    for (let i = 0; i < segs; i++) {
      let p0 = P[(i - 1 + N) % N], p1 = P[i], p2 = P[(i + 1) % N], p3 = P[(i + 2) % N];
      if (!closed) {
        if (i === 0) p0 = p1.clone().multiplyScalar(2).sub(p2);
        if (i + 2 >= N) p3 = p2.clone().multiplyScalar(2).sub(p1);
      }
      for (let s = 0; s < SUB; s++) {
        const t = s / SUB;
        raw.push(new THREE.Vector3(cr(p0.x, p1.x, p2.x, p3.x, t), cr(p0.y, p1.y, p2.y, p3.y, t), cr(p0.z, p1.z, p2.z, p3.z, t)));
      }
    }
    if (!closed) raw.push(P[N - 1].clone()); else raw.push(raw[0].clone());
    const cum = [0];
    for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + raw[i].distanceTo(raw[i - 1]));
    this.len = cum[cum.length - 1];
    this.M = M; this.p = new Float32Array((M + 1) * 3);
    let j = 0;
    for (let k = 0; k <= M; k++) {
      const target = (k / M) * this.len;
      while (j < cum.length - 2 && cum[j + 1] < target) j++;
      const seg = cum[j + 1] - cum[j], t = seg > 0 ? (target - cum[j]) / seg : 0;
      const a = raw[j], b = raw[j + 1];
      this.p[k * 3] = a.x + (b.x - a.x) * t; this.p[k * 3 + 1] = a.y + (b.y - a.y) * t; this.p[k * 3 + 2] = a.z + (b.z - a.z) * t;
    }
    this.o = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 1 };
  }
  // position + unit tangent at arc length s
  at(s) {
    const o = this.o, M = this.M;
    let f = (s / this.len) * M;
    if (this.closed) { f = ((f % M) + M) % M; } else f = clamp(f, 0, M - 1e-6);
    const i = Math.floor(f), t = f - i, p = this.p, a = i * 3, b = a + 3;
    o.x = p[a] + (p[b] - p[a]) * t; o.y = p[a + 1] + (p[b + 1] - p[a + 1]) * t; o.z = p[a + 2] + (p[b + 2] - p[a + 2]) * t;
    let tx = p[b] - p[a], ty = p[b + 1] - p[a + 1], tz = p[b + 2] - p[a + 2];
    const l = Math.hypot(tx, ty, tz) || 1;
    o.tx = tx / l; o.ty = ty / l; o.tz = tz / l;
    return o;
  }
}

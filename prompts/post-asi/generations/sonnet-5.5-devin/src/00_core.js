import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';

/* ============================================================================
   POST-ASI  -  a voxel diorama of a civilisation a few decades after ASI
   Everything is generated in code. Every animation is a pure function of t
   with period 16 s, so renderAt(t) is deterministic and t=16 equals t=0.
   ========================================================================== */
const LOOP = 16, TAU = Math.PI * 2;
const QS = new URLSearchParams(location.search);
const RENDER = QS.get('render') === '1';
const OUT_W = +(QS.get('w') || 1920), OUT_H = +(QS.get('h') || 1080);
const SS = +(QS.get('ss') || (RENDER ? 2 : Math.min(2, Math.max(1.25, window.devicePixelRatio || 1))));
const DEBUG = QS.get('debug') || '';

/* ------------------------------------------------------------------ utils */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const fract = x => x - Math.floor(x);
const mod = (a, n) => ((a % n) + n) % n;
const hash3 = (x, y, z, s = 0) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const hash2 = (x, y, s = 0) => hash3(x, y, 7919, s);
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
const sstep = (e0, e1, x) => smooth(e0, e1, x);

function makeNoise(seed) {
  const r = rng(seed), perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  const p = new Uint8Array(512); for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14) ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
  function n3(x, y, z) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z);
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    return lerp(
      lerp(lerp(grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z), u), lerp(grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1), u), lerp(grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  }
  const n2 = (x, y) => n3(x, y, 0.37);
  const fbm2 = (x, y, o = 4, lac = 2, g = 0.5) => { let a = 1, f = 1, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * n2(x * f, y * f); n += a; a *= g; f *= lac; } return s / n; };
  const fbm3 = (x, y, z, o = 3, lac = 2, g = 0.5) => { let a = 1, f = 1, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * n3(x * f, y * f, z * f); n += a; a *= g; f *= lac; } return s / n; };
  const ridge2 = (x, y, o = 4) => { let a = 1, f = 1, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(n2(x * f + i * 17, y * f - i * 9)) * 1.6); n += a; a *= 0.5; f *= 2; } return clamp(s / n, 0, 1); };
  return { n2, n3, fbm2, fbm3, ridge2 };
}
const NZ = makeNoise(1337), NZ2 = makeNoise(4242);

/* colour helpers (sRGB hex -> linear) */
const S2L = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; S2L[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
const HEX = h => [S2L[(h >> 16) & 255], S2L[(h >> 8) & 255], S2L[h & 255]];
function mixHex(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(lerp(ar, br, t)) << 16) | (Math.round(lerp(ag, bg, t)) << 8) | Math.round(lerp(ab, bb, t));
}
function shade(h, f) {
  const r = clamp(Math.round(((h >> 16) & 255) * f), 0, 255), g = clamp(Math.round(((h >> 8) & 255) * f), 0, 255), b = clamp(Math.round((h & 255) * f), 0, 255);
  return (r << 16) | (g << 8) | b;
}
/* voxel value: rgb | glow<<24 (0..7) | glass<<27 */
const GLOWS = [0, 0.7, 1.4, 2.4, 3.8, 6, 9, 14];
const V = (hex, glow = 0) => ((hex === 0 ? 0x010101 : hex) | (glow << 24)) >>> 0;
const GL = (hex) => ((hex === 0 ? 0x010101 : hex) | (1 << 27)) >>> 0;
const TN = (hex, k = 1) => ((hex === 0 ? 0x010101 : hex) | (k << 28)) >>> 0;   // tint slot 1..3 (colour replaced per instance)

/* ---------------------------------------------------------- voxel builder */
class VB {
  constructor(sx, sy, sz) { this.sx = sx; this.sy = sy; this.sz = sz; this.d = new Uint32Array(sx * sy * sz); }
  idx(x, y, z) { return x + this.sx * (y + this.sy * z); }
  inb(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz; }
  set(x, y, z, c) { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (this.inb(x, y, z)) this.d[x + this.sx * (y + this.sy * z)] = c; }
  setIfEmpty(x, y, z, c) { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (this.inb(x, y, z)) { const i = x + this.sx * (y + this.sy * z); if (!this.d[i]) this.d[i] = c; } }
  get(x, y, z) { return this.inb(x, y, z) ? this.d[x + this.sx * (y + this.sy * z)] : 0; }
  box(x0, y0, z0, x1, y1, z1, c) {
    x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0)); z0 = Math.max(0, Math.round(z0));
    x1 = Math.min(this.sx, Math.round(x1)); y1 = Math.min(this.sy, Math.round(y1)); z1 = Math.min(this.sz, Math.round(z1));
    for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) { let i = x0 + this.sx * (y + this.sy * z); for (let x = x0; x < x1; x++) this.d[i++] = c; }
  }
  /* hollow box frame (only shell) */
  shellBox(x0, y0, z0, x1, y1, z1, c) {
    for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++)
      if (x === x0 || x === x1 - 1 || y === y0 || y === y1 - 1 || z === z0 || z === z1 - 1) this.set(x, y, z, c);
  }
  ell(cx, cy, cz, rx, ry, rz, c, fn) {
    for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, dz = (z - cz) / rz;
      if (dx * dx + dy * dy + dz * dz <= 1) this.set(x, y, z, fn ? fn(x, y, z, c) : c);
    }
  }
  sphere(cx, cy, cz, r, c, fn) { this.ell(cx, cy, cz, r, r, r, c, fn); }
  /* sphere shell (for glass). inner radius r-t */
  shell(cx, cy, cz, r, t, c, ymin = -1e9, ymax = 1e9) {
    for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) for (let y = Math.max(Math.floor(cy - r), ymin); y <= Math.min(Math.ceil(cy + r), ymax); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x - cx, y - cy, z - cz);
      if (d <= r && d > r - t) this.set(x, y, z, c);
    }
  }
  cylY(cx, cz, y0, y1, r, c, fn) {
    for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x - cx) * (x - cx) + (z - cz) * (z - cz) <= r * r) for (let y = y0; y < y1; y++) this.set(x, y, z, fn ? fn(x, y, z, c) : c);
    }
  }
  ringY(cx, cz, y0, y1, r, t, c) {
    for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x - cx, z - cz); if (d <= r && d > r - t) for (let y = y0; y < y1; y++) this.set(x, y, z, c);
    }
  }
  cone(cx, cz, y0, y1, r0, r1, c, fn) {
    for (let y = y0; y < y1; y++) { const r = lerp(r0, r1, (y - y0) / Math.max(1, y1 - y0 - 1)); this.cylY(cx, cz, y, y + 1, r, c, fn); }
  }
  line(x0, y0, z0, x1, y1, z1, c, rad = 0) {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)) * 1.5) + 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = lerp(x0, x1, t), y = lerp(y0, y1, t), z = lerp(z0, z1, t);
      if (rad > 0) this.sphere(x, y, z, rad, c); else this.set(x, y, z, c);
    }
  }
  fill(fn, x0 = 0, y0 = 0, z0 = 0, x1 = this.sx, y1 = this.sy, z1 = this.sz) {
    for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const c = fn(x, y, z); if (c) this.set(x, y, z, c); }
  }
  count() { let n = 0; for (let i = 0; i < this.d.length; i++) if (this.d[i]) n++; return n; }
}

/* ------------------------------------------------------------------ mesher */
class GeoBuf {
  constructor(cap = 4096) {
    this.n = 0; this.cap = cap;
    this.p = new Float32Array(cap * 3); this.nr = new Float32Array(cap * 3); this.c = new Float32Array(cap * 3); this.g = new Float32Array(cap); this.m = new Float32Array(cap);
    this.i = new Uint32Array(cap * 1.5); this.ni = 0;
  }
  grow() {
    this.cap *= 2;
    const f = (a, k) => { const b = new Float32Array(this.cap * k); b.set(a); return b; };
    this.p = f(this.p, 3); this.nr = f(this.nr, 3); this.c = f(this.c, 3); this.g = f(this.g, 1); this.m = f(this.m, 1);
    const ii = new Uint32Array(this.cap * 1.5); ii.set(this.i); this.i = ii;
  }
  geometry() {
    if (!this.n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, this.n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nr.slice(0, this.n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, this.n * 3), 3));
    g.setAttribute('glow', new THREE.BufferAttribute(this.g.slice(0, this.n), 1));
    g.setAttribute('mask', new THREE.BufferAttribute(this.m.slice(0, this.n), 1));
    g.setIndex(new THREE.BufferAttribute(this.i.slice(0, this.ni), 1));
    return g;
  }
}
const AO_T = [0.5, 0.68, 0.85, 1.0];
function meshVB(vb, o = {}) {
  const s = o.s ?? 1, jit = o.jit ?? 0.05, useAO = o.ao ?? true, aoT = o.aoT || AO_T;
  const px = o.px ?? 0, py = o.py ?? 0, pz = o.pz ?? 0;
  const { sx, sy, sz, d } = vb;
  const solid = new GeoBuf(), glass = new GeoBuf();
  const stride = [1, sx, sx * sy];
  const dim = [sx, sy, sz];
  const pos = [0, 0, 0], cu = [0, 0, 0], cv = [0, 0, 0];
  const occ = (x, y, z) => (x >= 0 && y >= 0 && z >= 0 && x < sx && y < sy && z < sz) ? ((d[x + sx * (y + sy * z)] & 0x08000000) === 0 && d[x + sx * (y + sy * z)] !== 0 ? 1 : 0) : 0;
  for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
    const v = d[x + sx * (y + sy * z)]; if (!v) continue;
    const isGlass = (v & 0x08000000) !== 0;
    for (let f = 0; f < 6; f++) {
      const a = f >> 1, sg = (f & 1) ? -1 : 1;
      const nx = x + (a === 0 ? sg : 0), ny = y + (a === 1 ? sg : 0), nz = z + (a === 2 ? sg : 0);
      let nv = 0;
      if (nx >= 0 && ny >= 0 && nz >= 0 && nx < sx && ny < sy && nz < sz) nv = d[nx + sx * (ny + sy * nz)];
      if (nv) { const nGlass = (nv & 0x08000000) !== 0; if (!(nGlass && !isGlass)) continue; }
      const gb = isGlass ? glass : solid;
      if (gb.n + 4 > gb.cap) gb.grow();
      const au = sg > 0 ? (a + 1) % 3 : (a + 2) % 3, av = sg > 0 ? (a + 2) % 3 : (a + 1) % 3;
      const glowLvl = (v >> 24) & 7, tnt = (v >>> 28) & 3;
      const glw = GLOWS[glowLvl];
      const r8 = (v >> 16) & 255, g8 = (v >> 8) & 255, b8 = v & 255;
      let br = 1;
      if (!glowLvl && !isGlass && jit > 0 && !tnt) br = 1 + jit * (hash3(x, y, z, 11 + a) * 2 - 1);
      const lr = S2L[r8] * br, lg = S2L[g8] * br, lb = S2L[b8] * br;
      const ao = [1, 1, 1, 1];
      if (useAO && !glowLvl && !isGlass) {
        for (let k = 0; k < 4; k++) {
          const ku = (k === 1 || k === 2) ? 1 : -1, kv = (k >= 2) ? 1 : -1;
          const bx = nx, by = ny, bz = nz;
          const o1 = [0, 0, 0], o2 = [0, 0, 0]; o1[au] = ku; o2[av] = kv;
          const s1 = occ(bx + o1[0], by + o1[1], bz + o1[2]), s2 = occ(bx + o2[0], by + o2[1], bz + o2[2]);
          const cc = occ(bx + o1[0] + o2[0], by + o1[1] + o2[1], bz + o1[2] + o2[2]);
          ao[k] = aoT[(s1 && s2) ? 0 : 3 - (s1 + s2 + cc)];
        }
      }
      const base = gb.n;
      for (let k = 0; k < 4; k++) {
        const ku = (k === 1 || k === 2) ? 1 : 0, kv = (k >= 2) ? 1 : 0;
        const p3 = [x, y, z]; if (sg > 0) p3[a] += 1; p3[au] += ku; p3[av] += kv;
        const vi = base + k;
        gb.p[vi * 3] = (p3[0] - px) * s; gb.p[vi * 3 + 1] = (p3[1] - py) * s; gb.p[vi * 3 + 2] = (p3[2] - pz) * s;
        gb.nr[vi * 3] = a === 0 ? sg : 0; gb.nr[vi * 3 + 1] = a === 1 ? sg : 0; gb.nr[vi * 3 + 2] = a === 2 ? sg : 0;
        gb.c[vi * 3] = lr * ao[k]; gb.c[vi * 3 + 1] = lg * ao[k]; gb.c[vi * 3 + 2] = lb * ao[k];
        gb.g[vi] = glw; gb.m[vi] = (v >>> 28) & 3;
      }
      if (ao[0] + ao[2] > ao[1] + ao[3]) { gb.i.set([base, base + 1, base + 2, base, base + 2, base + 3], gb.ni); }
      else { gb.i.set([base + 1, base + 2, base + 3, base + 1, base + 3, base], gb.ni); }
      gb.ni += 6; gb.n += 4;
    }
  }
  return { solid: solid.geometry(), glass: glass.geometry() };
}

/* ---------------------------------------------------------------- materials */
function patchGlow(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vGlow;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow;');
}
function voxMat(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? 0.88, metalness: o.metal ?? 0, envMapIntensity: o.env ?? 1, flatShading: false });
  m.onBeforeCompile = patchGlow; m.customProgramCacheKey = () => 'glowpatch';
  if (o.fog === false) m.fog = false;
  return m;
}
const MAT = {
  vox: voxMat({ rough: 0.9 }),
  soft: voxMat({ rough: 1.0, env: 0.9 }),
  ceramic: voxMat({ rough: 0.32, metal: 0.05, env: 1.2 }),
  metal: voxMat({ rough: 0.34, metal: 0.85, env: 1.4 }),
  gold: voxMat({ rough: 0.28, metal: 1.0, env: 1.5 }),
  glass: (() => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.26, roughness: 0.06, metalness: 0.0, envMapIntensity: 2.2, depthWrite: false }); return m; })(),
  glassDense: (() => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.0, envMapIntensity: 2.2, depthWrite: false }); return m; })(),
};

/* ------------------------------------------------------------- scene basics */
const world = new THREE.Group();
const scene = new THREE.Scene();
scene.add(world);
const updaters = [];
const onTime = fn => updaters.push(fn);

/* turn a VB into a Mesh/Group (solid + glass). pivot in voxel coordinates */
function build(vb, o = {}) {
  const mat = o.mat || MAT.vox;
  const { solid, glass } = meshVB(vb, o);
  const g = new THREE.Group();
  if (solid) { const m = new THREE.Mesh(solid, mat); m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true; g.add(m); g.solidMesh = m; }
  if (glass) { const m = new THREE.Mesh(glass, o.glassMat || MAT.glass); m.renderOrder = 5; g.add(m); g.glassMesh = m; }
  return g;
}
const add = (o, parent = world) => { parent.add(o); return o; };
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const TMP = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), v2: new THREE.Vector3(), s: new THREE.Vector3(), c: new THREE.Color() };

/* periodic helpers */
const ph = t => t / LOOP;                        // 0..1 loop phase
const sinT = (t, k = 1, p = 0) => Math.sin(TAU * (k * t / LOOP + p));
const cosT = (t, k = 1, p = 0) => Math.cos(TAU * (k * t / LOOP + p));
const ease = x => x * x * (3 - 2 * x);

/* catmull-rom closed/open polyline sampler -> array of {x,y,z} spaced ~step apart */
function sampleCurve(pts, closed, step = 1) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1] ?? 0, p[2])), closed, 'centripetal');
  const len = c.getLength(), n = Math.max(2, Math.round(len / step));
  const out = c.getSpacedPoints(n);
  return { curve: c, pts: out, len };
}
/* position + tangent along a closed polyline by arc length fraction */
function pathAt(path, u) {
  const n = path.pts.length - 1; let f = fract(u) * n, i = Math.floor(f); f -= i;
  const a = path.pts[i % path.pts.length], b = path.pts[(i + 1) % path.pts.length];
  return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), z: lerp(a.z, b.z, f), dx: b.x - a.x, dy: b.y - a.y, dz: b.z - a.z };
}

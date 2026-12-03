import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

const W = 1280, H = 720, FPS = 30, DURATION = 14;
const SCENE = new THREE.Scene();
const Q = new URLSearchParams(location.search);
const SS = Math.max(1, Math.min(3, parseInt(Q.get('ss') || '1', 10) || 1));
const CAPTURE = Q.has('capture');

// ---------------------------------------------------------------- deterministic RNG / noise
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const RNG = mulberry32(90210);
const rand = () => RNG();
const rr = (a, b) => a + (b - a) * RNG();
const ri = (a, b) => Math.floor(rr(a, b + 1));
const pick = (arr) => arr[Math.floor(RNG() * arr.length)];

function hash3(x, y, z) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
const hash2 = (x, y) => hash3(x, y, 17);
function vnoise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash3(xi, yi, 0), b = hash3(xi + 1, yi, 0), c = hash3(xi, yi + 1, 0), d = hash3(xi + 1, yi + 1, 0);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm2(x, y, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vnoise2(x * f, y * f); f *= 2.03; a *= 0.5; }
  return s;
}
function vnoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const h = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  const x00 = h(0, 0, 0) + (h(1, 0, 0) - h(0, 0, 0)) * u, x10 = h(0, 1, 0) + (h(1, 1, 0) - h(0, 1, 0)) * u;
  const x01 = h(0, 0, 1) + (h(1, 0, 1) - h(0, 0, 1)) * u, x11 = h(0, 1, 1) + (h(1, 1, 1) - h(0, 1, 1)) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return y0 + (y1 - y0) * w;
}
const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fract = (x) => x - Math.floor(x);

// ---------------------------------------------------------------- colour helpers
const srgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const PAL = [
  [1.00, 0.16, 0.50], // pink
  [1.00, 0.32, 0.08], // orange
  [1.00, 0.72, 0.14], // gold
  [0.40, 1.00, 0.20], // lime
  [0.08, 0.90, 1.00], // cyan
  [0.16, 0.42, 1.00], // azure
  [0.58, 0.24, 1.00], // violet
  [1.00, 0.14, 0.86], // magenta
];
const WARM = [1.0, 0.78, 0.46];
const WHITE = [1.0, 0.95, 0.88];
const _pc = [0, 0, 0];
function pal(u, gain = 1) {
  u = fract(u) * PAL.length;
  const i = Math.floor(u), f = u - i, a = PAL[i % PAL.length], b = PAL[(i + 1) % PAL.length];
  const s = f * f * (3 - 2 * f);
  _pc[0] = (a[0] + (b[0] - a[0]) * s) * gain;
  _pc[1] = (a[1] + (b[1] - a[1]) * s) * gain;
  _pc[2] = (a[2] + (b[2] - a[2]) * s) * gain;
  return _pc;
}

// ---------------------------------------------------------------- switch-on wave
const WAVE_T0 = 0.12, WAVE_V = 37;
const waveR = (t) => (t - WAVE_T0) * WAVE_V;
function onAt(t, d, seed) {
  const dt = t - (WAVE_T0 + d / WAVE_V);
  if (dt <= 0) return 0;
  if (dt > 0.36) return 1;
  const k = Math.floor(dt * 24);
  const h = hash3(k, seed | 0, 77);
  const base = dt / 0.36;
  return h > 0.52 - 0.5 * base ? 1 : 0.1;
}

const UNI = {
  uTime: { value: 0 },
  uWaveR: { value: -50 },
  uWaveAmp: { value: 0 },
  uWaveCol: { value: new THREE.Color(0.72, 0.9, 1.0) },
};

// ---------------------------------------------------------------- light list (rebuilt every frame)
const LIGHTS = new Float32Array(7 * 1024);
let PASS = 0;   // 0 = light-collection pass, 1 = draw pass
let LN = 0;
const LG = 0.72, EM = 0.78, BG = 0.72;
function addL(x, y, z, r, g, b, rad) {
  if (PASS !== 0 || LN >= 1024) return;
  const o = LN * 7;
  LIGHTS[o] = x; LIGHTS[o + 1] = y; LIGHTS[o + 2] = z;
  LIGHTS[o + 3] = r * LG; LIGHTS[o + 4] = g * LG; LIGHTS[o + 5] = b * LG; LIGHTS[o + 6] = rad;
  LN++;
}

// ambient + directional approximation of the light field at a point (for dynamic instances)
const _sh = new Float32Array(6);
function lightSH(x, y, z) {
  let ar = 0, ag = 0, ab = 0, dr = 0, dg = 0, db = 0;
  for (let i = 0; i < LN; i++) {
    const o = i * 7;
    const dx = LIGHTS[o] - x, dy = LIGHTS[o + 1] - y, dz = LIGHTS[o + 2] - z;
    const rad = LIGHTS[o + 6];
    const d2 = dx * dx + dy * dy + dz * dz, r2 = rad * rad;
    if (d2 >= r2) continue;
    const a = 1 - d2 / r2, att = a * a;
    const f = 0.62 * att / (Math.sqrt(d2) + 1e-3);
    const cr = LIGHTS[o + 3], cg = LIGHTS[o + 4], cb = LIGHTS[o + 5];
    ar += cr * att; ag += cg * att; ab += cb * att;
    dr += cr * f * dx; dg += cg * f * dy; db += cb * f * dz;
  }
  _sh[0] = ar * 0.46; _sh[1] = ag * 0.46; _sh[2] = ab * 0.46;
  _sh[3] = dr; _sh[4] = dg; _sh[5] = db;
  return _sh;
}

// ---------------------------------------------------------------- growable buffers
class FBuf {
  constructor(n) { this.a = new Float32Array(n); this.n = 0; }
  grow(k) {
    const b = new Float32Array(Math.max(this.a.length * 2, this.n + k));
    b.set(this.a); this.a = b;
  }
  p3(x, y, z) { if (this.n + 3 > this.a.length) this.grow(3); this.a[this.n++] = x; this.a[this.n++] = y; this.a[this.n++] = z; }
  p2(x, y) { if (this.n + 2 > this.a.length) this.grow(2); this.a[this.n++] = x; this.a[this.n++] = y; }
  p1(x) { if (this.n + 1 > this.a.length) this.grow(1); this.a[this.n++] = x; }
}
class IBuf {
  constructor(n) { this.a = new Int32Array(n); this.n = 0; }
  p(x) {
    if (this.n + 1 > this.a.length) { const b = new Int32Array(this.a.length * 2); b.set(this.a); this.a = b; }
    this.a[this.n++] = x;
  }
}

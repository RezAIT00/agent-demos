// ───────────────────────────── core utilities ─────────────────────────────
import * as THREE from 'three';

const T_LOOP = 12;
const TAU = Math.PI * 2;
const params = new URLSearchParams(location.search);
const RENDER_MODE = params.has('render');

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// independent seeded stream per feature, so editing one area never reshuffles another
const makeRng = (seed) => {
  const r = mulberry32(seed);
  const f = () => r();
  f.range = (a, b) => a + (b - a) * r();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  f.pick = (arr) => arr[Math.floor(r() * arr.length)];
  f.chance = (p) => r() < p;
  return f;
};

function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const hash2 = (x, z) => hash3(x, 17, z);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fract = (v) => v - Math.floor(v);

function vnoise2(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u), lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}
function fbm2(x, z, oct = 4) {
  let a = 0.5, s = 0, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise2(x * f, z * f); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}
function vnoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const a = lerp(lerp(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), lerp(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v);
  const b = lerp(lerp(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), lerp(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v);
  return lerp(a, b, w);
}
function fbm3(x, y, z, oct = 3) {
  let a = 0.5, s = 0, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise3(x * f, y * f, z * f); n += a; a *= 0.5; f *= 2.07; }
  return s / n;
}

// ── colour helpers (0xRRGGBB integers, sRGB) ──
function mix(a, b, t) {
  const ar = a >> 16, ag = (a >> 8) & 255, ab = a & 255;
  const br = b >> 16, bg = (b >> 8) & 255, bb = b & 255;
  return ((ar + (br - ar) * t + 0.5) << 16) | ((ag + (bg - ag) * t + 0.5) << 8) | (ab + (bb - ab) * t + 0.5);
}
function shade(c, f) {
  const r = clamp((c >> 16) * f, 0, 255), g = clamp(((c >> 8) & 255) * f, 0, 255), b = clamp((c & 255) * f, 0, 255);
  return ((r | 0) << 16) | ((g | 0) << 8) | (b | 0);
}
// per-voxel brightness jitter
const jit = (c, amt, x, y, z) => shade(c, 1 + (hash3(x, y, z) - 0.5) * amt);
const J = (c, amt = 0.1) => (x, y, z) => jit(c, amt, x, y, z);
// palette pick per voxel
const PAL = (arr, amt = 0.06) => (x, y, z) => jit(arr[(hash3(x + 91, y, z - 7) * arr.length) | 0], amt, x, y, z);

// periodic helpers: k = whole cycles per loop
const cyc = (t, k = 1, ph = 0) => Math.sin(TAU * ((t / T_LOOP) * k + ph));
const loopU = (t, k = 1, ph = 0) => fract((t / T_LOOP) * k + ph);

// arc-length parametrised closed/open path through points (Catmull-Rom)
class Path {
  constructor(pts, closed = true, tension = 0.5) {
    this.curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, 'centripetal', tension);
    this.closed = closed;
    this.curve.arcLengthDivisions = 2000;
    this.length = this.curve.getLength();
  }
  at(d, out = new THREE.Vector3()) {
    let u = d / this.length;
    u = this.closed ? fract(u) : clamp(u, 0, 1);
    return this.curve.getPointAt(u, out);
  }
  tan(d, out = new THREE.Vector3()) {
    let u = d / this.length;
    u = this.closed ? fract(u) : clamp(u, 0, 1);
    return this.curve.getTangentAt(u, out);
  }
  // orient an object so that its local +X runs along the path
  place(obj, d, yOff = 0, side = 0) {
    const p = this.at(d), t = this.tan(d);
    obj.position.set(p.x - t.z * side, p.y + yOff, p.z + t.x * side);
    obj.rotation.set(0, Math.atan2(-t.z, t.x), Math.atan2(t.y, Math.hypot(t.x, t.z)), 'YZX');
  }
  samples(step) {
    const out = [];
    const n = Math.max(2, Math.ceil(this.length / step));
    for (let i = 0; i <= n; i++) out.push(this.at((i / n) * this.length * (this.closed && i === n ? 0.999999 : 1)));
    return out;
  }
}

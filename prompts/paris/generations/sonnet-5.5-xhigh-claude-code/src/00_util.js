import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ---------------------------------------------------------------- math + noise
const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const frac = (x) => x - Math.floor(x);
const easeInOut = (t) => t * t * (3 - 2 * t);

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let _rng = mulberry32(1888);
const rnd = () => _rng();
const rr = (a, b) => a + (b - a) * _rng();
const ri = (a, b) => Math.floor(a + (b - a + 1) * _rng());
const pick = (a) => a[Math.floor(_rng() * a.length)];

function ihash(x, y, z, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vn2(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = ihash(xi, yi, 0, s), b = ihash(xi + 1, yi, 0, s), c = ihash(xi, yi + 1, 0, s), d = ihash(xi + 1, yi + 1, 0, s);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function vn3(x, y, z, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const h = (a, b, c) => ihash(xi + a, yi + b, zi + c, s);
  return lerp(
    lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v),
    lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
function fbm2(x, y, s = 0, o = 4) {
  let a = 0.5, f = 1, sum = 0, n = 0;
  for (let i = 0; i < o; i++) { sum += a * vn2(x * f, y * f, s + i * 17); n += a; a *= 0.5; f *= 2.03; }
  return sum / n;
}

// ---------------------------------------------------------------- colour helpers (sRGB hex)
const hexRGB = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const rgbHex = (r, g, b) => (clamp(r | 0, 0, 255) << 16) | (clamp(g | 0, 0, 255) << 8) | clamp(b | 0, 0, 255);
function mulHex(h, f) { const [r, g, b] = hexRGB(h); return rgbHex(r * f, g * f, b * f); }
function mixHex(a, b, t) {
  const A = hexRGB(a), B = hexRGB(b);
  return rgbHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
}
function jitHex(h, amt, x, y, z, s = 0) { return mulHex(h, 1 + (ihash(x, y, z, s) - 0.5) * 2 * amt); }
const SRGB_LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; SRGB_LUT[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
const _tc = new THREE.Color();
const linHex = (h) => { _tc.setHex(h); return _tc; };   // THREE converts sRGB hex -> linear working space

// ---------------------------------------------------------------- polyline paths
class Path {
  constructor(pts, closed = false, step = 0.5) {
    // Catmull-Rom densify
    const P = pts.map((p) => ({ x: p[0], z: p[1] }));
    const n = P.length;
    const out = [];
    const segs = closed ? n : n - 1;
    const get = (i) => (closed ? P[((i % n) + n) % n] : P[clamp(i, 0, n - 1)]);
    for (let i = 0; i < segs; i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      const len = Math.hypot(p2.x - p1.x, p2.z - p1.z);
      const k = Math.max(2, Math.ceil(len / step));
      for (let j = 0; j < k; j++) {
        const t = j / k, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push({ x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z) });
      }
    }
    if (!closed) out.push({ x: P[n - 1].x, z: P[n - 1].z });
    this.pts = out; this.closed = closed;
    this.cum = [0];
    const m = closed ? out.length : out.length - 1;
    for (let i = 0; i < m; i++) {
      const a = out[i], b = out[(i + 1) % out.length];
      this.cum.push(this.cum[i] + Math.hypot(b.x - a.x, b.z - a.z));
    }
    this.length = this.cum[this.cum.length - 1];
  }
  at(s) {
    const L = this.length;
    if (this.closed) s = ((s % L) + L) % L; else s = clamp(s, 0, L);
    // binary search
    let lo = 0, hi = this.cum.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (this.cum[mid] <= s) lo = mid; else hi = mid; }
    const a = this.pts[lo], b = this.pts[(lo + 1) % this.pts.length];
    const seg = this.cum[hi] - this.cum[lo] || 1;
    const t = (s - this.cum[lo]) / seg;
    const dx = b.x - a.x, dz = b.z - a.z;
    return { x: a.x + dx * t, z: a.z + dz * t, yaw: Math.atan2(dx, dz) };
  }
}
function pingpong(s, L, pause = 0.0) {
  // triangle wave over [0,L] with smooth ends. returns [pos, dirSign]
  const P = 2 * L; let m = ((s % P) + P) % P;
  const dir = m < L ? 1 : -1; const pos = m < L ? m : P - m;
  return [pos, dir];
}

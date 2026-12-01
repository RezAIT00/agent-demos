import * as THREE from 'three';

THREE.ColorManagement.enabled = false; // every colour in this file is authored in linear light

// ---------------------------------------------------------------- math
const PI = Math.PI, TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const sat = (x) => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const invLerp = (a, b, x) => sat((x - a) / (b - a));
const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (t) => t * t * (3 - 2 * t);
const easeIO = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const mod = (a, n) => ((a % n) + n) % n;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const V2 = (x = 0, y = 0) => new THREE.Vector2(x, y);
const rgb = (r, g, b) => new THREE.Color(r, g, b);
const UP = Object.freeze(new THREE.Vector3(0, 1, 0));

// 4x4 transform from position, euler (yaw-first) and scale
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function M(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _e.set(rx, ry, rz, 'YXZ');
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}
// matrix that maps local +Y onto the segment a->b, centred on it
function MAlong(a, b, sx = 1, sz = sx, stretch = 1) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length() || 1e-6;
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.multiplyScalar(1 / len));
  return new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(sx, len * stretch, sz));
}

// ---------------------------------------------------------------- seeded randomness
class RNG {
  constructor(seed = 1) { this.s = (typeof seed === 'string' ? hashStr(seed) : seed) >>> 0; if (!this.s) this.s = 0x9e3779b9; }
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p) { return this.next() < p; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  jitter(v) { return (this.next() * 2 - 1) * v; }
}
function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function hash1(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return s - Math.floor(s); }
function ihash(x, y, z) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------- CPU value / gradient noise
function vnoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const a = ihash(xi, yi, zi), b = ihash(xi + 1, yi, zi), c = ihash(xi, yi + 1, zi), d = ihash(xi + 1, yi + 1, zi);
  const e = ihash(xi, yi, zi + 1), f = ihash(xi + 1, yi, zi + 1), g = ihash(xi, yi + 1, zi + 1), h = ihash(xi + 1, yi + 1, zi + 1);
  const k0 = lerp(lerp(a, b, u), lerp(c, d, u), v);
  const k1 = lerp(lerp(e, f, u), lerp(g, h, u), v);
  return lerp(k0, k1, w) * 2 - 1;
}
function fbm3(x, y, z, oct = 4, gain = 0.5) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += vnoise3(x, y, z) * a; n += a; a *= gain; x = x * 2.03 + 11.7; y = y * 2.03 + 3.1; z = z * 2.03 + 7.9; }
  return s / n;
}
function ridged3(x, y, z, oct = 4) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < oct; i++) { const v = 1 - Math.abs(vnoise3(x, y, z)); s += v * v * a; n += a; a *= 0.5; x = x * 2.1 + 5.2; y = y * 2.1 + 9.4; z = z * 2.1 + 2.6; }
  return s / n;
}

// ---------------------------------------------------------------- settings
const URLP = new URLSearchParams(location.search);
const QUALITY = {
  low:    { name: 'low',    scale: 0.75, tex: 512,  shadow: 1024, cascades: 3, pointShadows: 0, volSteps: 20, ssr: false, ssao: false, detail: 0.6, particles: 0.35, cloudSteps: 18, maxLights: 160 },
  medium: { name: 'medium', scale: 0.9,  tex: 1024, shadow: 1536, cascades: 4, pointShadows: 2, volSteps: 28, ssr: false, ssao: true,  detail: 0.8, particles: 0.65, cloudSteps: 24, maxLights: 256 },
  high:   { name: 'high',   scale: 1.0,  tex: 1024, shadow: 2048, cascades: 4, pointShadows: 4, volSteps: 36, ssr: true,  ssao: true,  detail: 1.0, particles: 1.0,  cloudSteps: 30, maxLights: 384 },
  ultra:  { name: 'ultra',  scale: 1.0,  tex: 2048, shadow: 3072, cascades: 4, pointShadows: 4, volSteps: 52, ssr: true,  ssao: true,  detail: 1.35, particles: 1.0, cloudSteps: 44, maxLights: 512 },
};
const Q = Object.assign({}, QUALITY[URLP.get('quality')] || QUALITY.high);
const DEV_MODE = URLP.has('dev');

// ---------------------------------------------------------------- tiny helpers
const $ = (sel) => document.querySelector(sel);
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const yieldUI = () => new Promise((r) => setTimeout(r, 0));
function el(tag, attrs = {}, ...kids) {
  const ns = ['svg', 'path', 'circle', 'g', 'line', 'rect', 'polygon', 'polyline', 'defs', 'radialGradient', 'linearGradient', 'stop', 'text', 'ellipse'].includes(tag);
  const n = ns ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') n.textContent = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const c of kids) if (c != null) n.append(c);
  return n;
}

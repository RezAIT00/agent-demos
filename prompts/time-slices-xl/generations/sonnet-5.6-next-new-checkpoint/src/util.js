// ───────────────────────────────────────────────────────────────────────────
// Math, seeded randomness and noise. Everything here is deterministic.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';

export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const saturate = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => saturate((v - a) / (b - a));
export const smoothstep = (a, b, v) => {
  const t = saturate((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const smootherstep = (a, b, v) => {
  const t = saturate((v - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
export const fract = (v) => v - Math.floor(v);
export const mod = (a, n) => ((a % n) + n) % n;

// mulberry32
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  const f = function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  f.chance = (p) => f() < p;
  f.gauss = () => {
    const u = Math.max(1e-9, f());
    const v = f();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  };
  return f;
}

export function hash2(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function hash3(x, y, z, seed = 0) {
  return hash2(x + Math.imul(z | 0, 1013), y + Math.imul(z | 0, 7919), seed);
}

// Gradient noise 2D, range about [-1, 1]
const GRAD = new Float32Array(512);
(() => {
  const r = rng(90210);
  for (let i = 0; i < 256; i++) {
    const a = r() * TAU;
    GRAD[i * 2] = Math.cos(a);
    GRAD[i * 2 + 1] = Math.sin(a);
  }
})();
const PERM = new Uint16Array(512);
(() => {
  const r = rng(1337);
  const p = [];
  for (let i = 0; i < 256; i++) p.push(i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
})();

export function noise2(x, y) {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const xf = x - X;
  const yf = y - Y;
  const xi = X & 255;
  const yi = Y & 255;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const aa = PERM[PERM[xi] + yi] * 2;
  const ab = PERM[PERM[xi] + yi + 1] * 2;
  const ba = PERM[PERM[xi + 1] + yi] * 2;
  const bb = PERM[PERM[xi + 1] + yi + 1] * 2;
  const x1 = GRAD[aa] * xf + GRAD[aa + 1] * yf;
  const x2 = GRAD[ba] * (xf - 1) + GRAD[ba + 1] * yf;
  const x3 = GRAD[ab] * xf + GRAD[ab + 1] * (yf - 1);
  const x4 = GRAD[bb] * (xf - 1) + GRAD[bb + 1] * (yf - 1);
  const a = x1 + u * (x2 - x1);
  const b = x3 + u * (x4 - x3);
  return (a + v * (b - a)) * 1.41;
}

export function fbm2(x, y, oct = 5, lac = 2.03, gain = 0.5) {
  let f = 0;
  let a = 0.5;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    f += a * noise2(x, y);
    norm += a;
    x = x * lac + 17.13;
    y = y * lac + 9.71;
    a *= gain;
  }
  return f / norm;
}

export function ridged2(x, y, oct = 5, lac = 2.1, gain = 0.5) {
  let f = 0;
  let a = 0.5;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(noise2(x, y));
    f += a * n * n;
    norm += a;
    x = x * lac + 5.3;
    y = y * lac + 1.7;
    a *= gain;
  }
  return f / norm;
}

export function noise3(x, y, z) {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const Z = Math.floor(z);
  const xf = x - X;
  const yf = y - Y;
  const zf = z - Z;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = zf * zf * (3 - 2 * zf);
  const h = (i, j, k) => PERM[PERM[PERM[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)] / 255;
  const a = lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v);
  const b = lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v);
  return lerp(a, b, w) * 2 - 1;
}
export function fbm3(x, y, z, oct = 4) {
  let f = 0;
  let a = 0.5;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    f += a * noise3(x, y, z);
    n += a;
    x = x * 2.01 + 3.1;
    y = y * 2.01 + 1.3;
    z = z * 2.01 + 7.7;
    a *= 0.5;
  }
  return f / n;
}

// ── 2D helpers ────────────────────────────────────────────────────────────
export function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + dx * t - px;
  const z = az + dz * t - pz;
  return Math.sqrt(x * x + z * z);
}

export function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// Centripetal Catmull-Rom through 2D/3D control points, sampled at ~step metres.
export function splinePoints(ctrl, step = 2, closed = false) {
  const pts = ctrl.map((p) => new THREE.Vector3(p[0], p.length > 2 ? p[1] : 0, p.length > 2 ? p[2] : p[1]));
  const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
  const len = curve.getLength();
  const n = Math.max(2, Math.ceil(len / step));
  const out = [];
  for (let i = 0; i <= n; i++) out.push(curve.getPointAt(i / n));
  return out;
}

// Polyline utility: arc-length parameterised access.
export class Polyline {
  constructor(points, closed = false) {
    this.pts = points.map((p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p.length > 2 ? p[1] : 0, p.length > 2 ? p[2] : p[1])));
    if (closed) this.pts.push(this.pts[0].clone());
    this.closed = closed;
    this.cum = [0];
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + this.pts[i].distanceTo(this.pts[i - 1]));
    this.length = this.cum[this.cum.length - 1];
  }
  index(s) {
    let lo = 0;
    let hi = this.cum.length - 1;
    while (lo < hi - 1) {
      const m = (lo + hi) >> 1;
      if (this.cum[m] <= s) lo = m;
      else hi = m;
    }
    return lo;
  }
  at(s, out = new THREE.Vector3()) {
    s = this.closed ? mod(s, this.length) : clamp(s, 0, this.length);
    const i = this.index(s);
    const seg = this.cum[i + 1] - this.cum[i] || 1;
    return out.lerpVectors(this.pts[i], this.pts[i + 1], (s - this.cum[i]) / seg);
  }
  tangent(s, out = new THREE.Vector3()) {
    s = this.closed ? mod(s, this.length) : clamp(s, 0, this.length);
    const i = this.index(s);
    return out.subVectors(this.pts[i + 1], this.pts[i]).normalize();
  }
  // nearest point on polyline in XZ: returns {d, s, side}
  nearest(x, z) {
    let best = 1e18;
    let bs = 0;
    let side = 1;
    for (let i = 0; i < this.pts.length - 1; i++) {
      const a = this.pts[i];
      const b = this.pts[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const l2 = dx * dx + dz * dz;
      let t = l2 > 0 ? ((x - a.x) * dx + (z - a.z) * dz) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = a.x + dx * t - x;
      const pz = a.z + dz * t - z;
      const d = px * px + pz * pz;
      if (d < best) {
        best = d;
        bs = this.cum[i] + t * (this.cum[i + 1] - this.cum[i]);
        side = dx * (z - a.z) - dz * (x - a.x) >= 0 ? 1 : -1;
      }
    }
    return { d: Math.sqrt(best), s: bs, side };
  }
}

// Spatial acceleration for distance-to-polyline queries over the slice.
export class PolyField {
  constructor(line, reach, cell = 32) {
    this.line = line;
    this.cell = cell;
    this.reach = reach;
    this.n = Math.ceil(2200 / cell);
    this.bins = new Array(this.n * this.n);
    for (let i = 0; i < line.pts.length - 1; i++) {
      const a = line.pts[i];
      const b = line.pts[i + 1];
      const x0 = Math.floor((Math.min(a.x, b.x) - reach + 1100) / cell);
      const x1 = Math.floor((Math.max(a.x, b.x) + reach + 1100) / cell);
      const z0 = Math.floor((Math.min(a.z, b.z) - reach + 1100) / cell);
      const z1 = Math.floor((Math.max(a.z, b.z) + reach + 1100) / cell);
      for (let z = Math.max(0, z0); z <= Math.min(this.n - 1, z1); z++)
        for (let x = Math.max(0, x0); x <= Math.min(this.n - 1, x1); x++) {
          const k = z * this.n + x;
          (this.bins[k] || (this.bins[k] = [])).push(i);
        }
    }
    // a segment further from the cell than the closest one plus a cell diagonal can never win
    const P = line.pts;
    for (let k = 0; k < this.bins.length; k++) {
      const bin = this.bins[k];
      if (!bin || bin.length < 3) continue;
      const x = ((k % this.n) + 0.5) * cell - 1100, z = (Math.floor(k / this.n) + 0.5) * cell - 1100;
      const ds = bin.map((i) => {
        const a = P[i], b = P[i + 1];
        const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)) : 0;
        return Math.hypot(a.x + dx * t - x, a.z + dz * t - z);
      });
      let min = Infinity;
      for (const d of ds) if (d < min) min = d;
      const cut = min + cell * Math.SQRT2 + 0.01;
      this.bins[k] = bin.filter((_, j) => ds[j] <= cut);
    }
  }
  query(x, z) {
    const cx = Math.floor((x + 1100) / this.cell);
    const cz = Math.floor((z + 1100) / this.cell);
    if (cx < 0 || cz < 0 || cx >= this.n || cz >= this.n) return null;
    const bin = this.bins[cz * this.n + cx];
    if (!bin) return null;
    const P = this.line.pts;
    let best = 1e18;
    let bs = 0;
    let side = 1;
    for (let k = 0; k < bin.length; k++) {
      const i = bin[k];
      const a = P[i];
      const b = P[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const l2 = dx * dx + dz * dz;
      let t = l2 > 0 ? ((x - a.x) * dx + (z - a.z) * dz) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = a.x + dx * t - x;
      const pz = a.z + dz * t - z;
      const d = px * px + pz * pz;
      if (d < best) {
        best = d;
        bs = this.line.cum[i] + t * (this.line.cum[i + 1] - this.line.cum[i]);
        side = dx * (z - a.z) - dz * (x - a.x) >= 0 ? 1 : -1;
      }
    }
    const d = Math.sqrt(best);
    if (d > this.reach) return null;
    return { d, s: bs, side };
  }
}

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const C = (hex) => new THREE.Color(hex);

export function rgb(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

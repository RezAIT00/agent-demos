// Small math toolbox shared by the main thread and the terrain workers. No dependencies.
export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function rng(seed) {
  let s = seed >>> 0;
  const f = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  f.sign = () => (f() < 0.5 ? -1 : 1);
  f.gauss = () => {
    const u = Math.max(1e-9, f()), v = f();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  };
  return f;
}

export function hash2i(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---- simplex noise (2D) -----------------------------------------------------
const PERM = new Uint8Array(512);
const GRADX = new Float32Array(512);
const GRADY = new Float32Array(512);
(() => {
  const r = rng(1337);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = p[i]; p[i] = p[j]; p[j] = t;
  }
  for (let i = 0; i < 512; i++) {
    PERM[i] = p[i & 255];
    const a = (PERM[i] / 256) * TAU;
    GRADX[i] = Math.cos(a);
    GRADY[i] = Math.sin(a);
  }
})();
const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

export function noise2(xin, yin) {
  const s = (xin + yin) * F2;
  const i = Math.floor(xin + s), j = Math.floor(yin + s);
  const t = (i + j) * G2;
  const x0 = xin - i + t, y0 = yin - j + t;
  const i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
  const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
  const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
  const ii = i & 255, jj = j & 255;
  let n = 0;
  let a = 0.5 - x0 * x0 - y0 * y0;
  if (a > 0) {
    const g = ii + PERM[jj];
    a *= a; n += a * a * (GRADX[g] * x0 + GRADY[g] * y0);
  }
  let b = 0.5 - x1 * x1 - y1 * y1;
  if (b > 0) {
    const g = ii + i1 + PERM[jj + j1];
    b *= b; n += b * b * (GRADX[g] * x1 + GRADY[g] * y1);
  }
  let c = 0.5 - x2 * x2 - y2 * y2;
  if (c > 0) {
    const g = ii + 1 + PERM[jj + 1];
    c *= c; n += c * c * (GRADX[g] * x2 + GRADY[g] * y2);
  }
  return n * 99.2; // approx [-1, 1]
}

export function fbm(x, y, oct = 4, lac = 2.03, gain = 0.5) {
  let a = 1, f = 1, s = 0, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x * f + i * 17.17, y * f - i * 9.31);
    n += a;
    a *= gain;
    f *= lac;
  }
  return s / n;
}

export function ridged(x, y, oct = 4, lac = 2.07, gain = 0.55) {
  let a = 1, f = 1, s = 0, n = 0, prev = 1;
  for (let i = 0; i < oct; i++) {
    let v = 1 - Math.abs(noise2(x * f + i * 3.7, y * f + i * 11.9));
    v *= v;
    s += a * v * prev;
    prev = Math.min(1, v * 1.6);
    n += a;
    a *= gain;
    f *= lac;
  }
  return s / n;
}

// cellular noise: returns [f1, f2, cellHash]
const _cell = [0, 0, 0];
export function worley(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let f1 = 9, f2 = 9, h = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cy = yi + j;
      const r1 = hash2i(cx, cy), r2 = hash2i(cx + 913, cy - 271);
      const dx = cx + r1 - x, dy = cy + r2 - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < f1) { f2 = f1; f1 = d; h = hash2i(cx - 7, cy + 5); } else if (d < f2) f2 = d;
    }
  }
  _cell[0] = f1; _cell[1] = f2; _cell[2] = h;
  return _cell;
}

// ---- splines ----------------------------------------------------------------
export function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

// dense polyline through control points (each [a,b,...]) with centripetal-ish catmull-rom
export function densify(ctrl, step = 8, closed = false) {
  const n = ctrl.length, out = [];
  const dim = ctrl[0].length;
  const get = (i) => (closed ? ctrl[((i % n) + n) % n] : ctrl[clamp(i, 0, n - 1)]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(1, Math.ceil(len / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, q = new Array(dim);
      for (let d = 0; d < dim; d++) q[d] = catmull(p0[d], p1[d], p2[d], p3[d], t);
      out.push(q);
    }
  }
  if (!closed) out.push(ctrl[n - 1].slice());
  return out;
}

// monotone-x interpolation z=f(x) for coastlines / escarpments
export function curveFn(ctrl) {
  const xs = ctrl.map((p) => p[0]), ys = ctrl.map((p) => p[1]);
  const n = xs.length;
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h;
    const m1 = i > 0 ? (ys[i + 1] - ys[i - 1]) / (xs[i + 1] - xs[i - 1]) : (ys[1] - ys[0]) / h;
    const m2 = i + 2 < n ? (ys[i + 2] - ys[i]) / (xs[i + 2] - xs[i]) : (ys[n - 1] - ys[n - 2]) / h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m1 + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m2;
  };
}

// Polyline in the x/z plane with fast nearest-point queries.
export class Line {
  constructor(ctrl, { step = 6, reach = 260, closed = false } = {}) {
    // ctrl points: [x, z] or [x, z, y] or [x, z, y, w]
    this.pts = densify(ctrl, step, closed);
    if (closed) this.pts.push(this.pts[0].slice());
    this.closed = closed;
    const n = this.pts.length;
    this.s = new Float64Array(n);
    for (let i = 1; i < n; i++) {
      const a = this.pts[i - 1], b = this.pts[i];
      this.s[i] = this.s[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    this.length = this.s[n - 1];
    this.reach = reach;
    const C = (this.cell = 64);
    let minx = 1e9, minz = 1e9, maxx = -1e9, maxz = -1e9;
    for (const p of this.pts) {
      minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]);
      minz = Math.min(minz, p[1]); maxz = Math.max(maxz, p[1]);
    }
    this.minx = minx - reach; this.minz = minz - reach;
    this.nx = Math.ceil((maxx - minx + 2 * reach) / C) + 1;
    this.nz = Math.ceil((maxz - minz + 2 * reach) / C) + 1;
    this.grid = new Array(this.nx * this.nz);
    for (let i = 0; i < n - 1; i++) {
      const a = this.pts[i], b = this.pts[i + 1];
      const x0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - reach - this.minx) / C));
      const x1 = Math.min(this.nx - 1, Math.floor((Math.max(a[0], b[0]) + reach - this.minx) / C));
      const z0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - reach - this.minz) / C));
      const z1 = Math.min(this.nz - 1, Math.floor((Math.max(a[1], b[1]) + reach - this.minz) / C));
      for (let gz = z0; gz <= z1; gz++) {
        for (let gx = x0; gx <= x1; gx++) {
          const cx = this.minx + (gx + 0.5) * C, cz = this.minz + (gz + 0.5) * C;
          const d = segDist(cx, cz, a, b);
          if (d > reach + C) continue;
          const k = gz * this.nx + gx;
          (this.grid[k] || (this.grid[k] = [])).push(i);
        }
      }
    }
    this.out = { d: 1e9, s: 0, side: 1, px: 0, pz: 0, y: 0, w: 0, tx: 1, tz: 0, i: 0 };
    this.fine = new Map();
  }

  // the segments that can be nearest to any point of one 16 m cell
  prune(fx, fz, list) {
    const cx = this.minx + (fx + 0.5) * 16, cz = this.minz + (fz + 0.5) * 16;
    const ds = list.map((i) => segDist(cx, cz, this.pts[i], this.pts[i + 1]));
    let m = 1e18;
    for (const d of ds) if (d < m) m = d;
    return list.filter((_, k) => ds[k] <= m + 22.7);
  }

  // nearest point; returns a shared result object. d = 1e9 when out of reach.
  near(x, z) {
    const o = this.out;
    o.d = 1e9;
    const gx = Math.floor((x - this.minx) / this.cell), gz = Math.floor((z - this.minz) / this.cell);
    if (gx < 0 || gz < 0 || gx >= this.nx || gz >= this.nz) return o;
    let list = this.grid[gz * this.nx + gx];
    if (!list) return o;
    if (list.length > 6) {
      const fx = Math.floor((x - this.minx) / 16), fz = Math.floor((z - this.minz) / 16);
      const key = fz * 8192 + fx;
      let sub = this.fine.get(key);
      if (sub === undefined) this.fine.set(key, (sub = this.prune(fx, fz, list)));
      list = sub;
    }
    let best = 1e18, bi = -1, bt = 0;
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      const a = this.pts[i], b = this.pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const l2 = dx * dx + dz * dz;
      let t = l2 > 0 ? ((x - a[0]) * dx + (z - a[1]) * dz) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = x - a[0] - dx * t, ez = z - a[1] - dz * t;
      const d2 = ex * ex + ez * ez;
      if (d2 < best) { best = d2; bi = i; bt = t; }
    }
    if (bi < 0) return o;
    const a = this.pts[bi], b = this.pts[bi + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    o.d = Math.sqrt(best);
    o.s = this.s[bi] + bt * l;
    o.tx = dx / l; o.tz = dz / l;
    o.side = (x - a[0]) * -o.tz + (z - a[1]) * o.tx >= 0 ? 1 : -1;
    o.px = a[0] + dx * bt; o.pz = a[1] + dz * bt;
    o.y = a.length > 2 ? lerp(a[2], b[2], bt) : 0;
    o.w = a.length > 3 ? lerp(a[3], b[3], bt) : 0;
    o.i = bi;
    return o;
  }

  // position and tangent at arc length s
  at(s, out = {}) {
    const n = this.pts.length;
    if (this.closed) s = ((s % this.length) + this.length) % this.length;
    else s = clamp(s, 0, this.length);
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (this.s[m] <= s) lo = m; else hi = m;
    }
    const a = this.pts[lo], b = this.pts[hi];
    const l = this.s[hi] - this.s[lo] || 1;
    const t = (s - this.s[lo]) / l;
    out.x = lerp(a[0], b[0], t);
    out.z = lerp(a[1], b[1], t);
    out.y = a.length > 2 ? lerp(a[2], b[2], t) : 0;
    out.w = a.length > 3 ? lerp(a[3], b[3], t) : 0;
    out.tx = (b[0] - a[0]) / l;
    out.tz = (b[1] - a[1]) / l;
    return out;
  }
}

export function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((x - a[0]) * dx + (z - a[1]) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

// signed distance to a rounded box / ellipse in the plane
export const boxSD = (x, z, cx, cz, hx, hz, r = 0) => {
  const dx = Math.abs(x - cx) - hx + r, dz = Math.abs(z - cz) - hz + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r;
};
export const ellSD = (x, z, cx, cz, rx, rz) => {
  const nx = (x - cx) / rx, nz = (z - cz) / rz;
  return (Math.sqrt(nx * nx + nz * nz) - 1) * Math.min(rx, rz);
};

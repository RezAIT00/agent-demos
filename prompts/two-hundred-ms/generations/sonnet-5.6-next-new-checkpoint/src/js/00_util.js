// ------------------------------------------------------------------ small math
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const easeInOut = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const easeIn = (t) => { t = clamp01(t); return t * t * t; };
const easeOut = (t) => { t = clamp01(t); return 1 - (1 - t) ** 3; };
const DEG = Math.PI / 180;

const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};

// Deterministic PRNG (mulberry32)
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Monotone piecewise cubic Hermite interpolation (Fritsch-Carlson).
function pchip(xs, ys) {
  const n = xs.length, h = [], d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xs[mid] <= x) lo = mid; else hi = mid; }
    const t = (x - xs[lo]) / h[lo], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[lo] + (t3 - 2 * t2 + t) * h[lo] * m[lo] +
      (-2 * t3 + 3 * t2) * ys[lo + 1] + (t3 - t2) * h[lo] * m[lo + 1];
  };
}

// Keyframed camera track. keys: [{t, p:[x,y,z], q:[tx,ty,tz], f:fovDeg, d:focus, a:aperture, r:roll, ...}]
// Each channel is interpolated with a non-overshooting cubic. `ease` can be set per track.
function track(keys) {
  const xs = keys.map((k) => k.t);
  const channels = new Set();
  for (const k of keys) for (const c of Object.keys(k)) if (c !== 't') channels.add(c);
  const f = {};
  for (const c of channels) {
    const have = keys.filter((k) => k[c] !== undefined);
    const kx = have.map((k) => k.t);
    if (Array.isArray(have[0][c])) {
      const comps = have[0][c].map((_, i) => (kx.length > 1 ? catmull(kx, have.map((k) => k[c][i])) : () => have[0][c][i]));
      f[c] = (t) => comps.map((g) => g(t));
    } else {
      f[c] = kx.length > 1 ? catmull(kx, have.map((k) => k[c])) : () => have[0][c];
    }
  }
  const out = (t) => { const o = {}; for (const c in f) o[c] = f[c](t); return o; };
  out.t0 = xs[0]; out.t1 = xs[xs.length - 1];
  return out;
}

// Non-uniform Catmull-Rom (smooth velocity through keys), with eased ends.
function catmull(xs, ys) {
  const n = xs.length;
  const m = new Array(n);
  for (let i = 0; i < n; i++) {
    if (i === 0) m[i] = (ys[1] - ys[0]) / (xs[1] - xs[0]);
    else if (i === n - 1) m[i] = (ys[n - 1] - ys[n - 2]) / (xs[n - 1] - xs[n - 2]);
    else {
      const d0 = (ys[i] - ys[i - 1]) / (xs[i] - xs[i - 1]), d1 = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
      m[i] = d0 * d1 <= 0 ? 0 : (d0 * (xs[i + 1] - xs[i]) + d1 * (xs[i] - xs[i - 1])) / (xs[i + 1] - xs[i - 1]);
      // keep monotone between neighbours so cameras never overshoot
      const lim = 3 * Math.min(Math.abs(d0), Math.abs(d1));
      m[i] = Math.sign(m[i]) * Math.min(Math.abs(m[i]), lim);
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]);
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// Camera basis from position, target, roll (radians). Columns: right, up, forward.
function camBasis(pos, target, roll = 0, upHint = [0, 1, 0]) {
  const f = V.norm(V.sub(target, pos));
  let up = upHint;
  if (Math.abs(V.dot(f, V.norm(up))) > 0.999) up = [0, 0, -1];
  let r = V.norm(V.cross(f, up));
  let u = V.cross(r, f);
  if (roll) {
    const c = Math.cos(roll), s = Math.sin(roll);
    const r2 = V.add(V.mul(r, c), V.mul(u, s));
    u = V.add(V.mul(u, c), V.mul(r, -s));
    r = r2;
  }
  return { r, u, f };
}

// Halton sequence for sub-pixel jitter
function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }

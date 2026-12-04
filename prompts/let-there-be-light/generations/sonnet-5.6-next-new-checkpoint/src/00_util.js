// ---------------------------------------------------------------- math, rng, splines
const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };

const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  rot: (v, axis, ang) => { // Rodrigues
    const c = Math.cos(ang), s = Math.sin(ang), k = V.norm(axis), d = V.dot(k, v), x = V.cross(k, v);
    return [v[0] * c + x[0] * s + k[0] * d * (1 - c), v[1] * c + x[1] * s + k[1] * d * (1 - c), v[2] * c + x[2] * s + k[2] * d * (1 - c)];
  },
  slerp: (a, b, t) => {
    const d = clamp(V.dot(a, b), -1, 1);
    const om = Math.acos(d);
    if (om < 1e-5) return V.norm(V.lerp(a, b, t));
    const s = Math.sin(om);
    return V.norm(V.add(V.mul(a, Math.sin((1 - t) * om) / s), V.mul(b, Math.sin(t * om) / s)));
  },
};
// azimuth measured from north (-z) toward east (+x); elevation up
const dirAzEl = (az, el) => [Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG)];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gaussianPair(rng) {
  const u = Math.max(rng(), 1e-12), v = rng(), r = Math.sqrt(-2 * Math.log(u));
  return [r * Math.cos(TAU * v), r * Math.sin(TAU * v)];
}
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

// Monotone-friendly Hermite spline through keys [[t, value|array], ...]. Tangents are Catmull-Rom on
// non-uniform time, optionally clamped so that scalar channels never overshoot (opts.mono).
function spline(keys, opts = {}) {
  const n = keys.length;
  const vec = Array.isArray(keys[0][1]);
  const dim = vec ? keys[0][1].length : 1;
  const val = (i, d) => (vec ? keys[i][1][d] : keys[i][1]);
  const tan = [];
  for (let i = 0; i < n; i++) {
    const row = [];
    for (let d = 0; d < dim; d++) {
      const h0 = i > 0 ? keys[i][0] - keys[i - 1][0] : 0;
      const h1 = i < n - 1 ? keys[i + 1][0] - keys[i][0] : 0;
      const s0 = i > 0 ? (val(i, d) - val(i - 1, d)) / h0 : 0;
      const s1 = i < n - 1 ? (val(i + 1, d) - val(i, d)) / h1 : 0;
      let m;
      if (i === 0) m = opts.startFlat ? 0 : s1;
      else if (i === n - 1) m = opts.endFlat ? 0 : s0;
      else m = (s0 * h1 + s1 * h0) / (h0 + h1);
      if (opts.mono && i > 0 && i < n - 1) {
        if (s0 * s1 <= 0) m = 0;
        else m = Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(s0), 3 * Math.abs(s1));
      }
      const given = keys[i][2];
      if (given !== undefined && given !== null) m = Array.isArray(given) ? given[d] : given;
      row.push(m);
    }
    tan.push(row);
  }
  return t => {
    if (t <= keys[0][0]) return vec ? keys[0][1].slice() : keys[0][1];
    if (t >= keys[n - 1][0]) return vec ? keys[n - 1][1].slice() : keys[n - 1][1];
    let i = 0;
    while (keys[i + 1][0] < t) i++;
    const h = keys[i + 1][0] - keys[i][0], s = (t - keys[i][0]) / h, s2 = s * s, s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
    const out = [];
    for (let d = 0; d < dim; d++) out.push(h00 * val(i, d) + h10 * h * tan[i][d] + h01 * val(i + 1, d) + h11 * h * tan[i + 1][d]);
    return vec ? out : out[0];
  };
}

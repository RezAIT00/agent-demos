// Small deterministic math kit shared by physics, solver, synth and renderer.
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const smoother = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
export const wrapPi = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const dist = (a, b) => len(sub(a, b));
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Stage polar coordinates: azimuth in degrees from +z (audience) toward +x.
export const radialDir = (deg) => [Math.sin(deg * DEG), 0, Math.cos(deg * DEG)];
export const tangentDir = (deg) => [Math.cos(deg * DEG), 0, -Math.sin(deg * DEG)];
export const polar = (r, deg, y) => [r * Math.sin(deg * DEG), y, r * Math.cos(deg * DEG)];

export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Bessel function of the first kind (power series; arguments here stay below ~20).
export function besselJ(m, x) {
  let term = 1;
  for (let i = 1; i <= m; i++) term *= x / 2 / i;
  let sum = term;
  for (let k = 1; k < 40; k++) {
    term *= -(x * x) / 4 / (k * (k + m));
    sum += term;
    if (Math.abs(term) < 1e-12) break;
  }
  return sum;
}

export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export function midiOf(name) {
  const m = /^([A-G][b#]?)(-?\d)$/.exec(name);
  return NOTE_NAMES.indexOf(m[1]) + (Number(m[2]) + 1) * 12;
}
export const freqOf = (name) => 440 * Math.pow(2, (midiOf(name) - 69) / 12);

// Catmull-Rom path resampled to an arc-length table.
export function makePath(points, step = 0.01) {
  const dense = [];
  const P = points;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const n = Math.max(4, Math.ceil(dist(p1, p2) / (step * 0.5)));
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      const q = [0, 0, 0];
      for (let c = 0; c < 3; c++) {
        q[c] = 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3);
      }
      dense.push(q);
    }
  }
  dense.push(P[P.length - 1].slice());
  const cum = [0];
  for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + dist(dense[i], dense[i - 1]));
  const L = cum[cum.length - 1];
  const N = Math.max(2, Math.ceil(L / step) + 1);
  const ds = L / (N - 1);
  const pts = new Float64Array(N * 3);
  let j = 0;
  for (let i = 0; i < N; i++) {
    const s = i * ds;
    while (j < cum.length - 2 && cum[j + 1] < s) j++;
    const f = clamp((s - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]), 0, 1);
    for (let c = 0; c < 3; c++) pts[i * 3 + c] = lerp(dense[j][c], dense[j + 1][c], f);
  }
  return {
    length: L, ds, N, pts,
    at(s, out = [0, 0, 0]) {
      const u = clamp(s / ds, 0, N - 1.000001), i = u | 0, f = u - i;
      for (let c = 0; c < 3; c++) out[c] = pts[i * 3 + c] + (pts[i * 3 + 3 + c] - pts[i * 3 + c]) * f;
      return out;
    },
    tangent(s) {
      const i = clamp((s / ds) | 0, 0, N - 2);
      return norm([pts[i * 3 + 3] - pts[i * 3], pts[i * 3 + 4] - pts[i * 3 + 1], pts[i * 3 + 5] - pts[i * 3 + 2]]);
    },
  };
}

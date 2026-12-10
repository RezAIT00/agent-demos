// ───────────────────────── core utilities ─────────────────────────
const TAU = Math.PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const sat = (x) => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fract = (x) => x - Math.floor(x);

// Deterministic RNG (mulberry32) and integer hashing: the film never uses Math.random.
function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  f.gauss = () => { const u = f() + 1e-9, v = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
  return f;
}
function hash2i(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// 2D gradient noise, range about [-1, 1].
const _perm = (() => {
  const r = rng(90210), p = new Uint8Array(512), q = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
  for (let i = 0; i < 512; i++) p[i] = q[i & 255];
  return p;
})();
const _gx = new Float64Array(16), _gy = new Float64Array(16);
for (let i = 0; i < 16; i++) { _gx[i] = Math.cos((i + 0.5) / 16 * TAU) * 1.414; _gy[i] = Math.sin((i + 0.5) / 16 * TAU) * 1.414; }
function noise2(x, y) {
  const X = Math.floor(x), Y = Math.floor(y);
  const fx = x - X, fy = y - Y;
  const xi = X & 255, yi = Y & 255;
  const a = _perm[_perm[xi] + yi] & 15, b = _perm[_perm[xi + 1] + yi] & 15;
  const c = _perm[_perm[xi] + yi + 1] & 15, d = _perm[_perm[xi + 1] + yi + 1] & 15;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const n00 = _gx[a] * fx + _gy[a] * fy, n10 = _gx[b] * (fx - 1) + _gy[b] * fy;
  const n01 = _gx[c] * fx + _gy[c] * (fy - 1), n11 = _gx[d] * (fx - 1) + _gy[d] * (fy - 1);
  return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v);
}
function fbm2(x, y, oct = 4, gain = 0.5) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x, y); n += a; a *= gain;
    const nx = x * 1.6 - y * 1.2, ny = x * 1.2 + y * 1.6; x = nx + 17.3; y = ny + 5.1;
  }
  return s / n;
}
function ridged2(x, y, oct = 4) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < oct; i++) {
    const v = 1 - Math.abs(noise2(x, y)); s += a * v * v; n += a; a *= 0.5;
    const nx = x * 1.6 - y * 1.2, ny = x * 1.2 + y * 1.6; x = nx + 3.7; y = ny + 11.9;
  }
  return s / n;
}
// 3D value noise for SDF displacement.
function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const fx = x - X, fy = y - Y, fz = z - Z;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (i, j, k) => hash2i(X + i, Y + j, Z + k) * 2 - 1;
  return lerp(
    lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v),
    lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
function fbm3(x, y, z, oct = 3) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise3(x, y, z); n += a; a *= 0.5; x = x * 2.03 + 11; y = y * 2.01 + 7; z = z * 2.02 + 3; }
  return s / n;
}

// Natural cubic spline through (t[i], y[i]); periodic = true makes it loop with C2 continuity.
function cubicSpline(t, y, periodic = false) {
  const n = t.length;
  const m = new Float64Array(n);           // second derivatives
  if (!periodic) {
    const a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n), d = new Float64Array(n);
    b[0] = 1; b[n - 1] = 1;
    for (let i = 1; i < n - 1; i++) {
      const h0 = t[i] - t[i - 1], h1 = t[i + 1] - t[i];
      a[i] = h0; b[i] = 2 * (h0 + h1); c[i] = h1;
      d[i] = 6 * ((y[i + 1] - y[i]) / h1 - (y[i] - y[i - 1]) / h0);
    }
    for (let i = 1; i < n; i++) { const w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; d[i] -= w * d[i - 1]; }
    m[n - 1] = d[n - 1] / b[n - 1];
    for (let i = n - 2; i >= 0; i--) m[i] = (d[i] - c[i] * m[i + 1]) / b[i];
  } else {
    // y[n-1] must equal y[0]; unknowns m[0..n-2] cyclic. Solve densely (n is small).
    const k = n - 1;
    const A = Array.from({ length: k }, () => new Float64Array(k + 1));
    for (let i = 0; i < k; i++) {
      const ip = (i - 1 + k) % k, inx = (i + 1) % k;
      const h0 = i === 0 ? t[n - 1] - t[n - 2] : t[i] - t[i - 1];
      const h1 = t[i + 1] - t[i];
      A[i][ip] += h0; A[i][i] += 2 * (h0 + h1); A[i][inx] += h1;
      const yPrev = i === 0 ? y[n - 2] : y[i - 1];
      A[i][k] = 6 * ((y[i + 1] - y[i]) / h1 - (y[i] - yPrev) / h0);
    }
    for (let c = 0; c < k; c++) {
      let p = c; for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]];
      for (let r = 0; r < k; r++) {
        if (r === c) continue;
        const f = A[r][c] / A[c][c];
        if (f !== 0) for (let q = c; q <= k; q++) A[r][q] -= f * A[c][q];
      }
    }
    for (let i = 0; i < k; i++) m[i] = A[i][k] / A[i][i];
    m[n - 1] = m[0];
  }
  return (x) => {
    let lo = 0, hi = n - 1;
    if (periodic) { const T = t[n - 1] - t[0]; x = t[0] + ((((x - t[0]) % T) + T) % T); }
    else x = clamp(x, t[0], t[n - 1]);
    while (hi - lo > 1) { const md = (lo + hi) >> 1; if (t[md] > x) hi = md; else lo = md; }
    const h = t[hi] - t[lo], A = (t[hi] - x) / h, B = (x - t[lo]) / h;
    return A * y[lo] + B * y[hi] + ((A * A * A - A) * m[lo] + (B * B * B - B) * m[hi]) * (h * h) / 6;
  };
}
// Monotone cubic (Fritsch-Carlson) for quantities that must not overshoot.
function monotoneSpline(t, y) {
  const n = t.length, d = new Float64Array(n - 1), m = new Float64Array(n);
  for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / (t[i + 1] - t[i]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
  }
  return (x) => {
    if (x <= t[0]) return y[0];
    if (x >= t[n - 1]) return y[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const md = (lo + hi) >> 1; if (t[md] > x) hi = md; else lo = md; }
    const h = t[hi] - t[lo], s = (x - t[lo]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y[lo] + (s3 - 2 * s2 + s) * h * m[lo] + (-2 * s3 + 3 * s2) * y[hi] + (s3 - s2) * h * m[hi];
  };
}
// sRGB hex to linear RGB triple.
function lin(hex) {
  const c = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => v / 255);
  return c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
}
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const scale3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];

// ---------- utilities ----------
const PI = Math.PI, TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const fract = (x) => x - Math.floor(x);

function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.gauss = () => { let u = 0, v = 0; while (u === 0) u = f(); v = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

// gradient noise (seeded permutation), 2D and 3D
const NOISE_P = (() => {
  const r = rng(1337);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  return p.concat(p);
})();
function grad3(h, x, y, z) {
  const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
}
function noise3(x, y, z) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
  x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const u = f(x), v = f(y), w = f(z), P = NOISE_P;
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
  const g = (h, a, b, c) => grad3(h & 15, a, b, c);
  return mix(
    mix(mix(g(P[AA], x, y, z), g(P[BA], x - 1, y, z), u), mix(g(P[AB], x, y - 1, z), g(P[BB], x - 1, y - 1, z), u), v),
    mix(mix(g(P[AA + 1], x, y, z - 1), g(P[BA + 1], x - 1, y, z - 1), u), mix(g(P[AB + 1], x, y - 1, z - 1), g(P[BB + 1], x - 1, y - 1, z - 1), u), v),
    w);
}
const noise2 = (x, y) => noise3(x, y, 0.5);
function fbm2(x, y, oct = 5, gain = 0.5, lac = 2.03) {
  let a = 0.5, s = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y); x *= lac; y *= lac; a *= gain; x += 17.1; y += 9.2; }
  return s;
}
function fbm3(x, y, z, oct = 4, gain = 0.5, lac = 2.03) {
  let a = 0.5, s = 0;
  for (let i = 0; i < oct; i++) { s += a * noise3(x, y, z); x *= lac; y *= lac; z *= lac; a *= gain; x += 5.3; }
  return s;
}
function ridged2(x, y, oct = 5) {
  let a = 0.5, s = 0;
  for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(noise2(x, y)); s += a * n * n; x *= 2.1; y *= 2.1; a *= 0.5; x += 3.7; y += 1.9; }
  return s;
}

// sRGB hex -> linear rgb array
function lin(hex) {
  const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)];
}
const cmix = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const cmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cjit = (c, r, amt = 0.12) => { const k = 1 + (r() - 0.5) * 2 * amt; return [c[0] * k * (1 + (r() - 0.5) * amt), c[1] * k * (1 + (r() - 0.5) * amt), c[2] * k * (1 + (r() - 0.5) * amt)]; };

// keyframes: [[t, v], ...] with v number or array. Cubic Hermite with Catmull-Rom style tangents;
// scalar channels use monotone (PCHIP) tangents so they never overshoot.
function makeTrack(keys, { monotone = true } = {}) {
  const dim = Array.isArray(keys[0][1]) ? keys[0][1].length : 1;
  const ts = keys.map((k) => k[0]);
  const vs = keys.map((k) => (Array.isArray(k[1]) ? k[1] : [k[1]]));
  const n = keys.length;
  const m = vs.map(() => new Array(dim).fill(0));
  for (let d = 0; d < dim; d++) {
    const delta = [];
    for (let i = 0; i < n - 1; i++) delta.push((vs[i + 1][d] - vs[i][d]) / (ts[i + 1] - ts[i]));
    for (let i = 0; i < n; i++) {
      if (i === 0) m[i][d] = keys[i][2] === 'flat' ? 0 : delta[0] ?? 0;
      else if (i === n - 1) m[i][d] = keys[i][2] === 'flat' ? 0 : delta[n - 2];
      else if (keys[i][2] === 'flat') m[i][d] = 0;
      else if (monotone) {
        const a = delta[i - 1], b = delta[i];
        if (a * b <= 0) m[i][d] = 0;
        else {
          const h0 = ts[i] - ts[i - 1], h1 = ts[i + 1] - ts[i];
          const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
          m[i][d] = (w1 + w2) / (w1 / a + w2 / b);
        }
      } else m[i][d] = (vs[i + 1][d] - vs[i - 1][d]) / (ts[i + 1] - ts[i - 1]);
    }
  }
  return (t) => {
    let i = 0;
    if (t <= ts[0]) return dim === 1 ? vs[0][0] : vs[0].slice();
    if (t >= ts[n - 1]) return dim === 1 ? vs[n - 1][0] : vs[n - 1].slice();
    while (t > ts[i + 1]) i++;
    const h = ts[i + 1] - ts[i], u = (t - ts[i]) / h, u2 = u * u, u3 = u2 * u;
    const out = new Array(dim);
    for (let d = 0; d < dim; d++) {
      out[d] = (2 * u3 - 3 * u2 + 1) * vs[i][d] + (u3 - 2 * u2 + u) * h * m[i][d] + (-2 * u3 + 3 * u2) * vs[i + 1][d] + (u3 - u2) * h * m[i + 1][d];
    }
    return dim === 1 ? out[0] : out;
  };
}

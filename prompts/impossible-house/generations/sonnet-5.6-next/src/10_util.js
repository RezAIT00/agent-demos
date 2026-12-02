// ---------------------------------------------------------------- utilities
const DUR = 40;                       // loop length in seconds
const TAU = Math.PI * 2;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const V2 = (x = 0, y = 0) => new THREE.Vector2(x, y);
const M4 = () => new THREE.Matrix4();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
// Canonical loop time. Quantised to a microsecond so t and t+40 give bit-identical numbers.
const wrapTime = (t) => {
  let u = ((t % DUR) + DUR) % DUR;
  u = Math.round(u * 1e6) / 1e6;
  return u >= DUR ? u - DUR : u;
};
// A phase that completes exactly n cycles per loop.
const cyc = (tau, n, phase = 0) => TAU * ((n * tau) / DUR) + phase;

function rng(seed) {                  // mulberry32
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.int = (lo, hi) => Math.floor(lo + f() * (hi - lo + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

const hex = (h) => new THREE.Color(h);              // sRGB hex -> linear working colour
const rgb = (c) => (c.isColor ? c : hex(c));
function jitterColor(c, r, amt = 0.08) {
  const k = 1 + r.range(-amt, amt);
  const col = rgb(c).clone();
  col.r *= k * (1 + r.range(-amt, amt) * 0.35);
  col.g *= k;
  col.b *= k * (1 + r.range(-amt, amt) * 0.35);
  return col;
}
const yieldFrame = () => new Promise((r) => setTimeout(r, 0));

// Rigid / similarity frame helper: origin + yaw (+ optional full quaternion) + uniform scale.
function frameM(x, y, z, yaw = 0, scale = 1, quat = null) {
  const q = quat || new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw);
  return M4().compose(V3(x, y, z), q, V3(scale, scale, scale));
}
function basisM(origin, xAxis, yAxis, zAxis) {
  const m = M4().makeBasis(xAxis, yAxis, zAxis);
  m.setPosition(origin);
  return m;
}
const matScale = (m) => Math.cbrt(Math.abs(m.determinant()));

// ---------------------------------------------------------------------------
// math, seeded random, small helpers
// ---------------------------------------------------------------------------
const PI = Math.PI, TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const sat = (x) => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const fract = (x) => x - Math.floor(x);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash11(n) {
  let x = (Math.imul(n | 0, 0x27d4eb2d) ^ 0x5bd1e995) >>> 0;
  x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; x ^= x >>> 12;
  x = Math.imul(x, 0x297a2d39) >>> 0; x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}
function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }

// transform helper: position, euler (radians, XYZ), scale
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
function M(px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(rx, ry, rz, 'XYZ'); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(V3(px, py, pz), _q, V3(sx, sy, sz));
}
// frame at position with local +Y along n (and local +Z roughly along upHint)
function frameY(p, n, hint, scale = 1) {
  const y = n.clone().normalize();
  let h = hint ? hint.clone() : (Math.abs(y.y) < 0.9 ? V3(0, 1, 0) : V3(0, 0, 1));
  const x = new THREE.Vector3().crossVectors(y, h).normalize();
  if (x.lengthSq() < 1e-8) x.set(1, 0, 0);
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  m.scale(V3(scale, scale, scale));
  m.setPosition(p);
  return m;
}
const mmul = (a, b) => new THREE.Matrix4().multiplyMatrices(a, b);

// linear colour helpers
function srgb(r, g, b) {
  const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return [f(r), f(g), f(b)];
}
const lin2srgb8 = (c) => Math.round(255 * sat(c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
const jitterCol = (c, k, r) => { const s = 1 + (r() - 0.5) * k; return [c[0] * s, c[1] * s, c[2] * s]; };

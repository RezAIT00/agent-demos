// ---------- math & helpers ----------
const V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4, M3 = THREE.Matrix3, M4 = THREE.Matrix4, Quat = THREE.Quaternion;
const PI = Math.PI, TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const sstep5 = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const v3 = (x = 0, y = 0, z = 0) => new V3(x, y, z);
const vadd = (a, b) => a.clone().add(b);
const vsub = (a, b) => a.clone().sub(b);
const vmul = (a, s) => a.clone().multiplyScalar(s);
const vlerp = (a, b, t) => a.clone().lerp(b, t);
const vn = (a) => a.clone().normalize();

// deterministic PRNG
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
class Rand {
  constructor(seed) { this.f = mulberry32(seed); }
  n() { return this.f(); }
  r(a, b) { return a + (b - a) * this.f(); }
  i(a, b) { return Math.floor(this.r(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this.f() * arr.length)]; }
  sign() { return this.f() < 0.5 ? -1 : 1; }
  gauss() { let u = 0, v = 0; while (u === 0) u = this.f(); v = this.f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }
  dir() { const z = this.r(-1, 1), a = this.r(0, TAU), s = Math.sqrt(1 - z * z); return v3(s * Math.cos(a), s * Math.sin(a), z); }
}

// integer hash / value noise on CPU (for geometry displacement)
function ihash(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const c = (i, j, k) => ihash(xi + i, yi + j, zi + k);
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}
function fbmCPU(x, y, z, oct = 4) {
  let s = 0, a = 0.5;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x, y, z); x *= 2.03; y *= 2.01; z *= 2.02; a *= 0.5; }
  return s;
}

// ---------- keyframe splines ----------
// keys: [[t, value, inTangent?, outTangent?], ...]; value = number or array.
// Non-uniform Hermite with limited Catmull-Rom tangents (no overshoot on monotone runs).
function makeSpline(keys, opts = {}) {
  const n = keys.length;
  const isArr = Array.isArray(keys[0][1]);
  const dim = isArr ? keys[0][1].length : 1;
  const val = (i, d) => isArr ? keys[i][1][d] : keys[i][1];
  const tin = [], tout = [];
  for (let i = 0; i < n; i++) {
    tin.push(new Array(dim)); tout.push(new Array(dim));
    for (let d = 0; d < dim; d++) {
      let m = 0;
      if (i > 0 && i < n - 1) {
        const s0 = (val(i, d) - val(i - 1, d)) / (keys[i][0] - keys[i - 1][0]);
        const s1 = (val(i + 1, d) - val(i, d)) / (keys[i + 1][0] - keys[i][0]);
        const w0 = keys[i + 1][0] - keys[i][0], w1 = keys[i][0] - keys[i - 1][0];
        m = (s0 * w0 + s1 * w1) / (w0 + w1);
        if (opts.monotone !== false) {
          if (s0 * s1 <= 0) m = 0;
          else m = Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(s0), 3 * Math.abs(s1));
        }
      } else if (i === 0 && n > 1) m = (val(1, d) - val(0, d)) / (keys[1][0] - keys[0][0]);
      else if (n > 1) m = (val(n - 1, d) - val(n - 2, d)) / (keys[n - 1][0] - keys[n - 2][0]);
      const ki = keys[i][2], ko = keys[i][3] !== undefined ? keys[i][3] : keys[i][2];
      tin[i][d] = (ki !== undefined && ki !== null) ? (Array.isArray(ki) ? ki[d] : ki) : m;
      tout[i][d] = (ko !== undefined && ko !== null) ? (Array.isArray(ko) ? ko[d] : ko) : m;
    }
  }
  const out = new Array(dim);
  return function (t) {
    let i = 0;
    if (t <= keys[0][0]) {
      const dt = t - keys[0][0];
      for (let d = 0; d < dim; d++) out[d] = val(0, d) + tin[0][d] * dt;
    } else if (t >= keys[n - 1][0]) {
      const dt = t - keys[n - 1][0];
      for (let d = 0; d < dim; d++) out[d] = val(n - 1, d) + tout[n - 1][d] * dt;
    } else {
      while (t > keys[i + 1][0]) i++;
      const h = keys[i + 1][0] - keys[i][0], s = (t - keys[i][0]) / h;
      const s2 = s * s, s3 = s2 * s;
      const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
      for (let d = 0; d < dim; d++) out[d] = h00 * val(i, d) + h10 * h * tout[i][d] + h01 * val(i + 1, d) + h11 * h * tin[i + 1][d];
    }
    return isArr ? out.slice() : out[0];
  };
}

// orientation from forward/up as quaternion (camera convention: -Z forward)
function lookQuat(pos, target, up) {
  const m = new M4().lookAt(pos, target, up);
  return new Quat().setFromRotationMatrix(m);
}
function basisMat(o, x, y, z) {
  return new M4().set(x.x, y.x, z.x, o.x, x.y, y.y, z.y, o.y, x.z, y.z, z.z, o.z, 0, 0, 0, 1);
}
// matrix that maps local +Y onto direction d, at origin o
function alignY(o, d, twist = 0) {
  const q = new Quat().setFromUnitVectors(v3(0, 1, 0), vn(d));
  if (twist) q.multiply(new Quat().setFromAxisAngle(v3(0, 1, 0), twist));
  return new M4().compose(o, q, v3(1, 1, 1));
}
const TRS = (px, py, pz, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new M4().compose(v3(px, py, pz), new Quat().setFromEuler(new THREE.Euler(rx, ry, rz)), v3(sx, sy, sz));
const mm = (...ms) => ms.reduce((a, b) => a.clone().multiply(b));

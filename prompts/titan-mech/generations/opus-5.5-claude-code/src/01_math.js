// ===================================================================================
// 01 MATH — vectors, matrices, quaternions, seeded RNG, CPU noise
// ===================================================================================
const PI = Math.PI, TAU = Math.PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const saturate = x => x < 0 ? 0 : x > 1 ? 1 : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = saturate((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smootherstep = (a, b, x) => { const t = saturate((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut3 = t => 1 - Math.pow(1 - saturate(t), 3);
const easeIn2 = t => saturate(t) * saturate(t);
const deg = d => d * PI / 180;
const wrapAngle = a => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };

// ---- vec3 (plain arrays) ----
const V = {
  new: (x = 0, y = 0, z = 0) => [x, y, z],
  copy: a => [a[0], a[1], a[2]],
  set: (o, x, y, z) => { o[0] = x; o[1] = y; o[2] = z; return o; },
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mulv: (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]],
  madd: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  neg: a => [-a[0], -a[1], -a[2]],
};

// ---- quaternion [x,y,z,w] ----
const Q = {
  id: () => [0, 0, 0, 1],
  axis: (ax, a) => { const s = Math.sin(a / 2); const n = V.norm(ax); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(a / 2)]; },
  mul: (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  norm: q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; },
  conj: q => [-q[0], -q[1], -q[2], q[3]],
  rot: (q, v) => { // rotate vector
    const x = v[0], y = v[1], z = v[2], qx = q[0], qy = q[1], qz = q[2], qw = q[3];
    const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
    return [ix * qw + iw * -qx + iy * -qz - iz * -qy, iy * qw + iw * -qy + iz * -qx - ix * -qz, iz * qw + iw * -qz + ix * -qy - iy * -qx];
  },
  slerp: (a, b, t) => {
    let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    let bb = b; if (cos < 0) { cos = -cos; bb = [-b[0], -b[1], -b[2], -b[3]]; }
    if (cos > 0.9995) return Q.norm([a[0] + (bb[0] - a[0]) * t, a[1] + (bb[1] - a[1]) * t, a[2] + (bb[2] - a[2]) * t, a[3] + (bb[3] - a[3]) * t]);
    const th = Math.acos(cos), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
    return [a[0] * wa + bb[0] * wb, a[1] * wa + bb[1] * wb, a[2] * wa + bb[2] * wb, a[3] * wa + bb[3] * wb];
  },
  euler: (x, y, z) => Q.mul(Q.mul(Q.axis([0, 1, 0], y), Q.axis([1, 0, 0], x)), Q.axis([0, 0, 1], z)), // yaw * pitch * roll
  // rotation whose columns are the given orthonormal basis (x,y,z axes)
  fromBasis: (bx, by, bz) => {
    const m00 = bx[0], m10 = bx[1], m20 = bx[2], m01 = by[0], m11 = by[1], m21 = by[2], m02 = bz[0], m12 = bz[1], m22 = bz[2];
    const tr = m00 + m11 + m22; let q;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, 0.25 * s]; }
    else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; q = [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
    else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; q = [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s]; }
    else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; q = [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s]; }
    return Q.norm(q);
  },
  // rotation taking unit vector a to unit vector b
  between: (a, b) => {
    const d = V.dot(a, b);
    if (d < -0.99999) { let ax = V.cross([1, 0, 0], a); if (V.len(ax) < 1e-4) ax = V.cross([0, 1, 0], a); return Q.axis(ax, PI); }
    const c = V.cross(a, b); return Q.norm([c[0], c[1], c[2], 1 + d]);
  },
};
// basis from a primary axis direction (y-axis aligned to dir) with a hint for z
function basisY(dir, hintZ) {
  const y = V.norm(dir); let x = V.cross(y, hintZ); if (V.len(x) < 1e-5) x = V.cross(y, [1, 0, 0]); x = V.norm(x);
  const z = V.cross(x, y); return Q.fromBasis(x, y, z);
}
function basisX(dir, hintY) {
  const x = V.norm(dir); let z = V.cross(x, hintY); if (V.len(z) < 1e-5) z = V.cross(x, [0, 0, 1]); z = V.norm(z);
  const y = V.cross(z, x); return Q.fromBasis(x, y, z);
}

// ---- mat4 column-major Float32Array ----
const M = {
  id: () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul: (a, b, o = new Float32Array(16)) => {
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    } return o;
  },
  // compose translation * rotation(q) * scale(s)
  trs: (p, q, s = [1, 1, 1], o = new Float32Array(16)) => {
    const x = q[0], y = q[1], z = q[2], w = q[3];
    const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    o[0] = (1 - (yy + zz)) * s[0]; o[1] = (xy + wz) * s[0]; o[2] = (xz - wy) * s[0]; o[3] = 0;
    o[4] = (xy - wz) * s[1]; o[5] = (1 - (xx + zz)) * s[1]; o[6] = (yz + wx) * s[1]; o[7] = 0;
    o[8] = (xz + wy) * s[2]; o[9] = (yz - wx) * s[2]; o[10] = (1 - (xx + yy)) * s[2]; o[11] = 0;
    o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1; return o;
  },
  persp: (fovy, aspect, near, far) => {
    const f = 1 / Math.tan(fovy / 2), m = new Float32Array(16);
    m[0] = f / aspect; m[5] = f; m[10] = (far + near) / (near - far); m[11] = -1; m[14] = 2 * far * near / (near - far); return m;
  },
  ortho: (l, r, b, t, n, f) => {
    const m = new Float32Array(16);
    m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n); m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n); m[15] = 1; return m;
  },
  lookAt: (eye, at, up) => {
    const z = V.norm(V.sub(eye, at)); let x = V.cross(up, z); if (V.len(x) < 1e-6) x = [1, 0, 0]; x = V.norm(x); const y = V.cross(z, x);
    const m = new Float32Array(16);
    m[0] = x[0]; m[4] = x[1]; m[8] = x[2]; m[1] = y[0]; m[5] = y[1]; m[9] = y[2]; m[2] = z[0]; m[6] = z[1]; m[10] = z[2];
    m[12] = -V.dot(x, eye); m[13] = -V.dot(y, eye); m[14] = -V.dot(z, eye); m[15] = 1; return m;
  },
  inv: (m) => {
    const o = new Float32Array(16);
    const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7], a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!det) return M.id(); det = 1 / det;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det; o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det; o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det; o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det; o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return o;
  },
  xformP: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
  xformV: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]],
  proj: (m, p) => { const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], z = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [x / w, y / w, z / w, w]; },
};

// rigid transform object {p, q}
const T = {
  make: (p = [0, 0, 0], q = [0, 0, 0, 1]) => ({ p: p, q: q }),
  mul: (a, b) => ({ p: V.add(a.p, Q.rot(a.q, b.p)), q: Q.mul(a.q, b.q) }),
  apply: (a, v) => V.add(a.p, Q.rot(a.q, v)),
  applyDir: (a, v) => Q.rot(a.q, v),
  inv: a => { const qi = Q.conj(a.q); return { p: Q.rot(qi, V.neg(a.p)), q: qi }; },
  lerp: (a, b, t) => ({ p: V.lerp(a.p, b.p, t), q: Q.slerp(a.q, b.q, t) }),
};

// ---- seeded RNG ----
function mulberry32(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
class RNG {
  constructor(seed) { this.r = mulberry32(seed >>> 0); }
  f() { return this.r(); }
  range(a, b) { return a + (b - a) * this.r(); }
  int(a, b) { return a + Math.floor(this.r() * (b - a + 1)); }
  sign() { return this.r() < 0.5 ? -1 : 1; }
  pick(arr) { return arr[Math.floor(this.r() * arr.length)]; }
  gauss() { let u = 0, v = 0; while (u === 0) u = this.r(); v = this.r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }
  unitVec() { const z = this.range(-1, 1), a = this.range(0, TAU), r = Math.sqrt(1 - z * z); return [r * Math.cos(a), z, r * Math.sin(a)]; }
}
function hashi(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function hash1(n) { let h = Math.imul(n | 0, 0x27d4eb2d); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 4294967296; }

// ---- CPU noise (value noise with quintic interpolation, gradient-ish quality) ----
function vnoise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const a = hashi(xi, yi), b = hashi(xi + 1, yi), c = hashi(xi, yi + 1), d = hashi(xi + 1, yi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
// gradient noise 2D (table gradients, no allocation)
const GRAD2 = (() => { const g = new Float64Array(512); for (let i = 0; i < 256; i++) { const a = (i + 0.5) / 256 * Math.PI * 2; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); } return g; })();
function ghash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 24) << 1; }
function gnoise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  let k = ghash(xi, yi); const a = GRAD2[k] * xf + GRAD2[k + 1] * yf;
  k = ghash(xi + 1, yi); const b = GRAD2[k] * (xf - 1) + GRAD2[k + 1] * yf;
  k = ghash(xi, yi + 1); const c = GRAD2[k] * xf + GRAD2[k + 1] * (yf - 1);
  k = ghash(xi + 1, yi + 1); const d = GRAD2[k] * (xf - 1) + GRAD2[k + 1] * (yf - 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.4;
}
function fbm2(x, y, oct, lac = 2.03, gain = 0.5) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * gnoise2(x, y); n += a; const nx = x * 0.8 - y * 0.6, ny = x * 0.6 + y * 0.8; x = nx * lac + 17.1; y = ny * lac - 4.3; a *= gain; }
  return s / n;
}
function ridged2(x, y, oct) {
  let s = 0, a = 1, n = 0, w = 1;
  for (let i = 0; i < oct; i++) { let r = 1 - Math.abs(gnoise2(x, y)); r *= r; s += a * r * w; w = clamp(r * 1.5, 0, 1); n += a; const nx = x * 0.8 - y * 0.6, ny = x * 0.6 + y * 0.8; x = nx * 2.1 + 3.7; y = ny * 2.1 + 9.2; a *= 0.5; }
  return s / n;
}
// GLSL-identical float hashes (so CPU slab geometry and GPU crack shading line up)
function fract(x) { return x - Math.floor(x); }
const _h2 = [0, 0];
function hash22f(px, py) { let x = fract(px * 0.1031), y = fract(py * 0.1030), z = fract(px * 0.0973); const d = x * (y + 33.33) + y * (z + 33.33) + z * (x + 33.33); x += d; y += d; z += d; _h2[0] = fract((x + y) * z); _h2[1] = fract((x + z) * y); return _h2; }
function hash12f(px, py) { let x = fract(px * 0.1031), y = fract(py * 0.1031), z = x; const d = x * (y + 33.33) + y * (z + 33.33) + z * (x + 33.33); x += d; y += d; z += d; return fract((x + y) * z); }
// Voronoi (F1, F2, cell id) — same feature points as GLSL voronoi()/voronoiEdge()
const _vor = [0, 0, 0];
function voronoi2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let f1 = 64, f2 = 64, id = 0, bx = 0, by = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j; const o = hash22f(cx, cy); const px = cx + o[0] * 0.85 + 0.075 - x, py = cy + o[1] * 0.85 + 0.075 - y;
    const d = px * px + py * py; if (d < f1) { f2 = f1; f1 = d; bx = cx; by = cy; } else if (d < f2) f2 = d;
  }
  id = hash12f(bx + 7.3, by + 7.3); _vor[0] = Math.sqrt(f1); _vor[1] = Math.sqrt(f2); _vor[2] = id; return _vor;
}

// spring-damper helper (critically/under damped), state {x, v}
function springStep(s, target, freq, damp, dt) {
  const w = TAU * freq; const a = w * w * (target - s.x) - 2 * damp * w * s.v; s.v += a * dt; s.x += s.v * dt; return s;
}

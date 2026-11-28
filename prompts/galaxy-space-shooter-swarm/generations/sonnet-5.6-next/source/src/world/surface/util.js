// B2 surface life - shared math/hash helpers (pure JS, no three import).
export const TAU = Math.PI * 2;
export const QPI = Math.PI / 4;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };

/** Deterministic integer hash of up to 4 ints -> uint32. */
export function ihash(a, b, c, d) {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b) ^ Math.imul((c | 0) + 0x165667b1, 0xc2b2ae35) ^ Math.imul((d | 0) + 0x27d4eb2f, 0x9e3779b1);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return h >>> 0;
}
/** xorshift32 step (state must be non-zero). */
export function xs32(s) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s >>> 0; }

// ---- cube-sphere cell parameterisation (canonical: every direction belongs to exactly ONE face) -------------------------
export const FACE_N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export const FACE_U = [[0, 0, -1], [0, 0, 1], [1, 0, 0], [1, 0, 0], [1, 0, 0], [-1, 0, 0]];
export const FACE_V = [[0, 1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [0, 1, 0], [0, 1, 0]];

/** unit direction for face f at tan-warped angles (al, be) in [-pi/4, pi/4]; writes into out {x,y,z}. */
export function faceDir(f, al, be, out) {
  const a = Math.tan(al), b = Math.tan(be), n = FACE_N[f], u = FACE_U[f], v = FACE_V[f];
  const x = n[0] + a * u[0] + b * v[0], y = n[1] + a * u[1] + b * v[1], z = n[2] + a * u[2] + b * v[2];
  const il = 1 / Math.sqrt(x * x + y * y + z * z);
  out.x = x * il; out.y = y * il; out.z = z * il;
  return out;
}
/** angles of direction (x,y,z) projected on face f (requires dot(d, n_f) > 0). */
export function faceAngles(f, x, y, z, out) {
  const n = FACE_N[f], u = FACE_U[f], v = FACE_V[f];
  const dn = x * n[0] + y * n[1] + z * n[2];
  out.al = Math.atan((x * u[0] + y * u[1] + z * u[2]) / dn);
  out.be = Math.atan((x * v[0] + y * v[1] + z * v[2]) / dn);
  return out;
}

// ---- tiny value noise (for stubs, clumping) --------------------------------------------------------------------------
function lat(ix, iy, iz, s) { return ihash(ix, iy, iz, s) / 4294967296; }
export function vnoise3(x, y, z, s = 0x51ed27) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const a = lat(ix, iy, iz, s), b = lat(ix + 1, iy, iz, s), c = lat(ix, iy + 1, iz, s), d = lat(ix + 1, iy + 1, iz, s);
  const e = lat(ix, iy, iz + 1, s), f = lat(ix + 1, iy, iz + 1, s), g = lat(ix, iy + 1, iz + 1, s), h = lat(ix + 1, iy + 1, iz + 1, s);
  const x0 = a + (b - a) * ux, x1 = c + (d - c) * ux, x2 = e + (f - e) * ux, x3 = g + (h - g) * ux;
  const y0 = x0 + (x1 - x0) * uy, y1 = x2 + (x3 - x2) * uy;
  return y0 + (y1 - y0) * uz;
}
export function fbm3(x, y, z, oct = 4, s = 0x51ed27) {
  let a = 0.5, f = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) { sum += a * vnoise3(x * f, y * f, z * f, s + i * 131); norm += a; a *= 0.5; f *= 2.03; }
  return sum / norm;
}

/** Write quaternion (x,y,z,w) rotating +Y onto unit vector (ux,uy,uz), then spun by `yaw` about that axis, into arr[o..o+3]. */
export function alignQuat(ux, uy, uz, yaw, arr, o) {
  let ax, ay, az, aw;
  if (1 + uy < 1e-6) { ax = 1; ay = 0; az = 0; aw = 0; } else {
    ax = uz; ay = 0; az = -ux; aw = 1 + uy;
    const il = 1 / Math.sqrt(ax * ax + az * az + aw * aw); ax *= il; az *= il; aw *= il;
  }
  const sy = Math.sin(yaw * 0.5), cy = Math.cos(yaw * 0.5);
  arr[o] = ax * cy - az * sy;
  arr[o + 1] = aw * sy + ay * cy;
  arr[o + 2] = ax * sy + az * cy;
  arr[o + 3] = aw * cy - ay * sy;
}

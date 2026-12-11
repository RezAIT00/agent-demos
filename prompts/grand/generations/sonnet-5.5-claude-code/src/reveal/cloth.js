// Sleeves, legs and the skirt, rebuilt on the CPU from the pose: swept tubes with folds that
// gather where the joint bends, and a skirt draped over the hips, thighs and bench.
import { add, sub, mul, mad, mix, norm, len, dot, cross, clamp, smooth } from './vec.js';

/** A grid surface (rows x cols, columns wrapped) with positions, normals and rest coords. */
export function gridGeometry(THREE, rows, cols, { splitRow = -1 } = {}) {
  const geo = new THREE.BufferGeometry();
  geo.userData = { rows, cols };
  const n = rows * (cols + 1);
  const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  const nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  const rest = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  geo.setAttribute('position', pos);
  geo.setAttribute('normal', nor);
  geo.setAttribute('aRest', rest);
  const idx = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
  }
  geo.setIndex(idx);
  if (splitRow > 0) {
    geo.addGroup(0, splitRow * cols * 6, 0);
    geo.addGroup(splitRow * cols * 6, (rows - 1 - splitRow) * cols * 6, 1);
  }
  return geo;
}

/** Smooth normals of a wrapped grid, pointing along cross(d/dcol, d/drow) * sign. */
export function gridNormals(geo, rows, cols, sign = 1) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array;
  const w = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const cc = c === cols ? 0 : c;
      const l = (r * w + (cc === 0 ? cols - 1 : cc - 1)) * 3, rr = (r * w + cc + 1) * 3;
      const u = (Math.max(0, r - 1) * w + cc) * 3, d = (Math.min(rows - 1, r + 1) * w + cc) * 3;
      const ax = p[rr] - p[l], ay = p[rr + 1] - p[l + 1], az = p[rr + 2] - p[l + 2];
      const bx = p[d] - p[u], by = p[d + 1] - p[u + 1], bz = p[d + 2] - p[u + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
      const m = sign / (Math.hypot(x, y, z) || 1);
      const o = (r * w + c) * 3;
      n[o] = x * m; n[o + 1] = y * m; n[o + 2] = z * m;
    }
  }
}

const hash = (i, j) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const vnoise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y);
  let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return (a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v) * 2 - 1;
};

/** Arc-length parameterised path A -> B -> C with the corner at B rounded over `corner`. */
function bentPath(A, B, C, corner) {
  const d1 = norm(sub(B, A)), d2 = norm(sub(C, B));
  const l1 = len(sub(B, A)), l2 = len(sub(C, B));
  const total = l1 + l2;
  const p0 = mad(B, d1, -corner), p2 = mad(B, d2, corner);
  return {
    total, l1,
    bend: Math.acos(clamp(dot(d1, d2), -1, 1)),
    inner: norm(sub(d2, d1)),
    at(s, out) {
      if (s < l1 - corner) { out[0] = A[0] + d1[0] * s; out[1] = A[1] + d1[1] * s; out[2] = A[2] + d1[2] * s; return out; }
      if (s > l1 + corner) { const t = s - l1; out[0] = B[0] + d2[0] * t; out[1] = B[1] + d2[1] * t; out[2] = B[2] + d2[2] * t; return out; }
      const u = (s - (l1 - corner)) / (2 * corner);
      const k0 = (1 - u) * (1 - u), k1 = 2 * u * (1 - u), k2 = u * u;
      out[0] = p0[0] * k0 + B[0] * k1 + p2[0] * k2;
      out[1] = p0[1] * k0 + B[1] * k1 + p2[1] * k2;
      out[2] = p0[2] * k0 + B[2] * k1 + p2[2] * k2;
      return out;
    },
  };
}

/**
 * Sweep rings along the path. profile(s fraction, angle, path, dx, dy, dz) -> radius.
 * `ref` fixes where angle 0 points so folds do not swim.
 */
const O = [0, 0, 0], T0 = [0, 0, 0], T1 = [0, 0, 0];
function sweep(geo, rows, cols, path, ref, profile, restScale) {
  const p = geo.attributes.position.array, rest = geo.attributes.aRest.array;
  let nx = ref[0], ny = ref[1], nz = ref[2];
  for (let r = 0; r < rows; r++) {
    const f = r / (rows - 1);
    const s = f * path.total;
    const o = path.at(s, O);
    path.at(Math.min(path.total, s + 2), T1);
    path.at(Math.max(0, s - 2), T0);
    let tx = T1[0] - T0[0], ty = T1[1] - T0[1], tz = T1[2] - T0[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    const k = nx * tx + ny * ty + nz * tz;
    nx -= tx * k; ny -= ty * k; nz -= tz * k;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    for (let c = 0; c <= cols; c++) {
      const a = (c / cols) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const dx = nx * ca + bx * sa, dy = ny * ca + by * sa, dz = nz * ca + bz * sa;
      const R = profile(f, c === cols ? 0 : a, path, dx, dy, dz);
      const i = (r * (cols + 1) + c) * 3;
      p[i] = o[0] + dx * R; p[i + 1] = o[1] + dy * R; p[i + 2] = o[2] + dz * R;
      rest[i] = ca * restScale; rest[i + 1] = f * path.total; rest[i + 2] = sa * restScale;
    }
  }
}

const table = (keys) => (x) => {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (x <= keys[i][0]) {
      const u = (x - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
      return keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * u * u * (3 - 2 * u);
    }
  }
  return keys[keys.length - 1][1];
};

const SLEEVE = table([[0, 3], [0.018, 22], [0.05, 36.5], [0.12, 40.5], [0.19, 27.5], [0.27, 28], [0.5, 24.5], [0.68, 23], [0.86, 22], [0.875, 24.6], [0.965, 24], [1, 21.8]]);
export const SLEEVE_ROWS = 96, SLEEVE_COLS = 48, CUFF_ROW = 82;

export function updateSleeve(geo, shoulder, elbow, wrist, ref, side, scale = 1) {
  const path = bentPath(shoulder, elbow, wrist, 38 * scale);
  const bend = path.bend, upper = path.l1;
  const rows = geo.userData.rows ?? SLEEVE_ROWS, cols = geo.userData.cols ?? SLEEVE_COLS;
  sweep(geo, rows, cols, path, ref, (f, a, P, dx, dy, dz) => {
    let r = SLEEVE(f) * scale;
    if (f < 0.86) {
      const s = f * P.total;
      const ds = (s - upper) / (46 * scale);
      const inside = 0.55 + 0.45 * (dx * P.inner[0] + dy * P.inner[1] + dz * P.inner[2]);
      // compression rings in the crook of the elbow
      r += bend * 3.6 * scale * Math.sin(s * 0.2 / scale + 2.4 * vnoise(a * 2.2, s * 0.02)) * Math.exp(-ds * ds) * inside;
      // drag folds that spiral down from the shoulder and bunch above the cuff
      r += 1.6 * scale * Math.sin(a * 3 + s * 0.045 / scale + 3 * vnoise(a * 1.3, s * 0.012) + side) * Math.exp(-(((f - 0.34) / 0.17) ** 2));
      r += 1.1 * scale * Math.sin(s * 0.15 / scale + a * 1.7 + 3 * vnoise(a * 2, s * 0.03)) * Math.exp(-(((f - 0.78) / 0.08) ** 2)) * (0.5 + 0.5 * vnoise(a * 1.4 + 5, s * 0.02));
      // gathers where the puff is sewn down
      r += 2.0 * scale * Math.sin(a * 12 + side) * Math.exp(-(((f - 0.19) / 0.045) ** 2));
      r += 2.0 * scale * vnoise(a * 2.6 + side * 7, s * 0.034) + 0.8 * scale * vnoise(a * 5.1, s * 0.085);
    }
    return r;
  }, 24 * scale);
  gridNormals(geo, rows, cols, 1);
}

const LEG = table([[0, 47], [0.22, 38], [0.46, 28], [0.52, 29], [0.66, 31.5], [0.82, 23], [0.94, 18], [1, 19]]);
export const LEG_ROWS = 56, LEG_COLS = 36;

export function updateLeg(geo, hip, knee, ankle, ref, back = [0, 0, 1]) {
  const path = bentPath(hip, knee, ankle, 34);
  const rows = geo.userData.rows ?? LEG_ROWS, cols = geo.userData.cols ?? LEG_COLS;
  const near = (f, at, wide) => Math.exp(-(((f - at) / wide) ** 2));
  sweep(geo, rows, cols, path, ref, (f, a, P, dx, dy, dz) => {
    const behind = dx * back[0] + dy * back[1] + dz * back[2];
    let r = LEG(f);
    r += 5.5 * Math.max(0, behind) * near(f, 0.66, 0.085) + 1.2 * near(f, 0.65, 0.07); // calf
    r += 2.6 * Math.max(0, -behind) * near(f, 0.505, 0.032) - 1.6 * Math.max(0, behind) * near(f, 0.51, 0.04); // knee and its hollow
    r -= 1.4 * near(f, 0.9, 0.035) * (1 - behind * behind); // either side of the heel cord
    // tights wrinkle a little behind the knee and at the ankle
    r += (0.9 * near(f, 0.52, 0.045) * Math.max(0, behind) + 0.8 * near(f, 0.95, 0.03)) * Math.sin(f * 420 + 3 * vnoise(a * 2, f * 30));
    return r;
  }, 30);
  gridNormals(geo, rows, cols, 1);
}

export const SKIRT_ROWS = 48, SKIRT_COLS = 168;
const SKIRT_LENGTH = 318;

/**
 * Strips hang from the waist and march outward and down, pushed out of the thighs and hips
 * and stopped by the cushion while the child sits.
 */
const strip = new Float64Array(64 * 3);
const onBench = (x, z, bench) => smooth(bench.hw + 30, bench.hw, Math.abs(x - bench.x)) * smooth(bench.hd + 30, bench.hd, Math.abs(z - bench.z));
export function updateSkirt(geo, pelvis, legs, seat, bench) {
  const rows = geo.userData.rows ?? SKIRT_ROWS, cols = geo.userData.cols ?? SKIRT_COLS;
  const p = geo.attributes.position.array, rest = geo.attributes.aRest.array, shade = geo.attributes.color.array;
  const P = pelvis.o, X = pelvis.x, Y = pelvis.y, Z = pelvis.z;
  const right = norm([X[0], 0, X[2]]), front = norm([-Z[0], 0, -Z[2]]);
  // thighs as capsules: start, axis, 1/length^2, radii
  const caps = legs.map((l) => {
    const B = mix(l.hip, l.knee, 1.06);
    const ab = sub(B, l.hip);
    return [l.hip[0], l.hip[1], l.hip[2], ab[0], ab[1], ab[2], 1 / dot(ab, ab), 49, 36];
  });
  const hx0 = P[0] + Y[0] * 4 + Z[0] * 8, hy0 = P[1] + Y[1] * 4 + Z[1] * 8, hz0 = P[2] + Y[2] * 4 + Z[2] * 8;
  const step = SKIRT_LENGTH / (rows - 1);
  const w = cols + 1;
  for (let c = 0; c <= cols; c++) {
    const a = ((c % cols) / cols) * Math.PI * 2; // 0 = front
    const ox = Math.sin(a), oz = -Math.cos(a);
    let ux = right[0] * ox - front[0] * oz, uy = right[1] * ox - front[1] * oz, uz = right[2] * ox - front[2] * oz;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    const lx = ox * 74.5, ly = 100, lz = oz * 57 + 3;
    let qx = P[0] + X[0] * lx + Y[0] * ly + Z[0] * lz;
    let qy = P[1] + X[1] * lx + Y[1] * ly + Z[1] * lz;
    let qz = P[2] + X[2] * lx + Y[2] * ly + Z[2] * lz;
    strip[0] = qx; strip[1] = qy; strip[2] = qz;
    for (let r = 1; r < rows; r++) {
      const v = r / (rows - 1);
      const spread = 1.15 - v * 0.8;
      let dx = ux * spread, dy = -(0.35 + v * 1.9), dz = uz * spread;
      let l = Math.hypot(dx, dy, dz) || 1;
      let nx = qx + (dx / l) * step, ny = qy + (dy / l) * step, nz = qz + (dz / l) * step;
      for (let it = 0; it < 2; it++) {
        // the hips
        const hx = nx - hx0, hy = (ny - hy0) * 1.45, hz = (nz - hz0) * 1.22;
        const hd = Math.hypot(hx, hy, hz);
        if (hd < 103) {
          const k = 103 / (hd || 1);
          nx = hx0 + hx * k; ny = hy0 + (hy * k) / 1.45; nz = hz0 + (hz * k) / 1.22;
        }
        for (let j = 0; j < caps.length; j++) {
          const C = caps[j];
          let t = ((nx - C[0]) * C[3] + (ny - C[1]) * C[4] + (nz - C[2]) * C[5]) * C[6];
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const cx = C[0] + C[3] * t, cy = C[1] + C[4] * t, cz = C[2] + C[5] * t;
          const ex = nx - cx, ey = ny - cy, ez = nz - cz;
          const R = C[7] + (C[8] - C[7]) * t + 5;
          const el = Math.hypot(ex, ey, ez);
          if (el < R) {
            // push mostly upward so cloth lies over a thigh instead of slipping under it
            const lift = el < R * 0.8 ? R * 0.6 : 0;
            const m = R / (Math.hypot(ex, ey + lift, ez) || 1);
            nx = cx + ex * m; ny = cy + (ey + lift) * m; nz = cz + ez * m;
          }
        }
        if (seat > 0.01 && ny < bench.y) ny += (bench.y - ny) * seat * onBench(nx, nz, bench);
        dx = nx - qx; dy = ny - qy; dz = nz - qz;
        l = step / (Math.hypot(dx, dy, dz) || 1);
        nx = qx + dx * l; ny = qy + dy * l; nz = qz + dz * l;
      }
      qx = nx; qy = ny; qz = nz;
      strip[r * 3] = qx; strip[r * 3 + 1] = qy; strip[r * 3 + 2] = qz;
    }
    const phase = a * 11 + 2.6 * Math.sin(a * 4 + 1) + 1.7 * Math.sin(a * 3) + 0.8 * Math.sin(a * 9 + 2);
    const girth = 0.62 + 0.38 * Math.sin(a * 5 + 2) * Math.cos(a * 2 + 0.7);
    for (let r = 0; r < rows; r++) {
      const v = r / (rows - 1);
      // box pleats deepen toward the hem, with sharp inner creases and broad rounded crests
      const wave = Math.sin(phase + 0.5 * Math.sin(v * 3 + a * 2));
      const trough = (1 - wave) / 2;
      const crest = 1 - 2 * trough ** 1.6;
      const amp = (1.5 + 21 * v ** 1.15) * girth;
      const gathers = Math.sin(a * 32 + 3 * Math.sin(a * 11)) * 2.2 * Math.exp(-v * 7) * Math.min(1, v * 14);
      const small = vnoise(a * 4 + v * 2, v * 7) * 3.4 * v + vnoise(a * 7, v * 11) * 0.8 + gathers;
      const resting = seat * onBench(strip[r * 3], strip[r * 3 + 2], bench) * smooth(bench.y + 30, bench.y + 2, strip[r * 3 + 1]);
      const k = (amp * (0.58 * crest + 0.3 * Math.sin(phase * 2.3 + v * 2.2) * v + 0.3) + small) * (1 - 0.7 * resting);
      const wx = strip[r * 3] + ux * k, wz = strip[r * 3 + 2] + uz * k;
      let wy = strip[r * 3 + 1] + uy * k + 3.5 * v ** 3 * Math.cos(phase * 0.7) + 5 * v ** 4 * vnoise(a * 5, 3);
      if (seat > 0.01 && wy < bench.y + 1) wy += (bench.y + 1 - wy) * seat * onBench(wx, wz, bench);
      const i = (r * w + c) * 3;
      p[i] = wx; p[i + 1] = wy; p[i + 2] = wz;
      rest[i] = ox * (80 + 70 * v); rest[i + 1] = v * SKIRT_LENGTH; rest[i + 2] = oz * (80 + 70 * v);
      // the valleys of the pleats see less of the room
      const lit = 1 - Math.min(0.62, v * 2.2) * trough ** 1.3;
      shade[i] = lit; shade[i + 1] = lit; shade[i + 2] = lit;
    }
  }
  geo.attributes.color.needsUpdate = true;
  gridNormals(geo, rows, cols, 1);
}
export { smooth };

// Signed distance primitives and a surface-nets mesher. Organic shapes (hands, head, torso,
// shoes, audience) are unions of round cones and ellipsoids, meshed once at build time with
// normals taken from the distance field, so they photograph smooth.

const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

export function sphere(c, r, tag) {
  return { tag, c, R: r, d: (x, y, z) => len3(x - c[0], y - c[1], z - c[2]) - r };
}

/** Exact distance to a cone with spherical caps of radius ra at a and rb at b. */
export function roundCone(a, b, ra, rb, tag) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz;
  const rr = ra - rb;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const c = [a[0] + bx / 2, a[1] + by / 2, a[2] + bz / 2];
  return {
    tag, c, R: Math.sqrt(l2) / 2 + Math.max(ra, rb),
    d(x, y, z) {
      const px = x - a[0], py = y - a[1], pz = z - a[2];
      const yy = px * bx + py * by + pz * bz;
      const zz = yy - l2;
      const qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy;
      const x2 = qx * qx + qy * qy + qz * qz;
      const y2 = yy * yy * l2;
      const z2 = zz * zz * l2;
      const k = Math.sign(rr) * rr * rr * x2;
      if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
      if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
      return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - ra;
    },
  };
}
export const capsule = (a, b, r, tag) => roundCone(a, b, r, r, tag);

/** Ellipsoid, optionally rotated by yaw (about y), then pitch (about x), then roll (z). */
export function ellipsoid(c, r, tag, rot) {
  let m = null;
  if (rot) {
    const [rx, ry, rz] = rot;
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    // R = Rz Ry Rx ; we apply the transpose to the point
    m = [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
      sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
      -sy, cy * sx, cy * cx];
  }
  return {
    tag, c, R: Math.max(r[0], r[1], r[2]),
    d(x, y, z) {
      let px = x - c[0], py = y - c[1], pz = z - c[2];
      if (m) {
        const qx = m[0] * px + m[3] * py + m[6] * pz;
        const qy = m[1] * px + m[4] * py + m[7] * pz;
        const qz = m[2] * px + m[5] * py + m[8] * pz;
        px = qx; py = qy; pz = qz;
      }
      const k0 = len3(px / r[0], py / r[1], pz / r[2]);
      const k1 = len3(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
      return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
    },
  };
}

/** Any custom distance function with a bounding sphere. */
export const custom = (c, R, d, tag) => ({ c, R, d, tag });

const smin = (a, b, k) => {
  if (k <= 0) return a < b ? a : b;
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const smax = (a, b, k) => -smin(-a, -b, k);

/**
 * A shape is a list of groups applied in order: {prims, k (within), join (to the rest),
 * op 'add' | 'cut' | 'clip'}. 'cut' subtracts, 'clip' intersects.
 */
export function field(groups) {
  const evalGroups = (gs, x, y, z) => {
    let total = 1e9;
    for (let i = 0; i < gs.length; i++) {
      const g = gs[i];
      let d = 1e9;
      const ps = g.prims;
      for (let j = 0; j < ps.length; j++) d = smin(d, ps[j].d(x, y, z), g.k || 0);
      if (g.op === 'cut') total = smax(total, -d, g.join || 0);
      else if (g.op === 'clip') total = smax(total, d, g.join || 0);
      else total = total === 1e9 ? d : smin(total, d, g.join || 0);
    }
    return total;
  };
  const f = (x, y, z) => evalGroups(groups, x, y, z);
  /** Groups reduced to the primitives that can matter within `reach` of a point. */
  f.near = (x, y, z, reach) => {
    const out = [];
    for (const g of groups) {
      const lim = reach + (g.k || 0) + (g.join || 0);
      const prims = g.op === 'clip' ? g.prims : g.prims.filter((p) => len3(x - p.c[0], y - p.c[1], z - p.c[2]) - p.R < lim);
      if (prims.length) out.push({ prims, k: g.k, join: g.join, op: g.op });
    }
    return (px, py, pz) => evalGroups(out, px, py, pz);
  };
  return f;
}

/** Surface nets over the box [min, max] with cubic voxels. Returns positions, normals, indices. */
export function mesh(f, min, max, voxel) {
  const nx = Math.ceil((max[0] - min[0]) / voxel), ny = Math.ceil((max[1] - min[1]) / voxel), nz = Math.ceil((max[2] - min[2]) / voxel);
  const sx = nx + 1, sy = ny + 1, sz = nz + 1;
  const val = new Float32Array(sx * sy * sz);
  const B = 6;
  const half = (B * voxel * Math.sqrt(3)) / 2;
  const bx = Math.ceil(sx / B), by = Math.ceil(sy / B);
  const locals = new Map(); // block -> reduced field, reused to project vertices
  for (let bk = 0; bk < sz; bk += B) {
    for (let bj = 0; bj < sy; bj += B) {
      for (let bi = 0; bi < sx; bi += B) {
        const cx = min[0] + (bi + (B - 1) / 2) * voxel, cy = min[1] + (bj + (B - 1) / 2) * voxel, cz = min[2] + (bk + (B - 1) / 2) * voxel;
        // only what can shape the surface inside this block: half the block, plus a cell or two
        const local = f.near ? f.near(cx, cy, cz, half * 1.5 + 2 * voxel + 2) : f;
        const dc = local(cx, cy, cz);
        const far = Math.abs(dc) > half * 1.6 + 1.5 * voxel;
        if (!far) locals.set(bi / B + bx * (bj / B + by * (bk / B)), local);
        const ie = Math.min(sx, bi + B), je = Math.min(sy, bj + B), ke = Math.min(sz, bk + B);
        for (let k = bk; k < ke; k++) {
          for (let j = bj; j < je; j++) {
            for (let i = bi; i < ie; i++) {
              val[i + sx * (j + sy * k)] = far ? dc : local(min[0] + i * voxel, min[1] + j * voxel, min[2] + k * voxel);
            }
          }
        }
      }
    }
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const corner = new Float64Array(8);
  const EA = [0, 2, 4, 6, 0, 1, 4, 5, 0, 1, 2, 3], EB = [1, 3, 5, 7, 2, 3, 6, 7, 4, 5, 6, 7];
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const o = i + sx * (j + sy * k);
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const v = val[o + (c & 1) + sx * ((c >> 1) & 1) + sx * sy * ((c >> 2) & 1)];
          corner[c] = v;
          if (v < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let x = 0, y = 0, z = 0, n = 0;
        for (let e = 0; e < 12; e++) {
          const a = EA[e], b = EB[e];
          if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
          const t = corner[a] / (corner[a] - corner[b]);
          x += (a & 1) + t * ((b & 1) - (a & 1));
          y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1));
          z += ((a >> 2) & 1) + t * (((b >> 2) & 1) - ((a >> 2) & 1));
          n++;
        }
        cell[i + nx * (j + ny * k)] = pos.length / 3;
        pos.push(min[0] + (i + x / n) * voxel, min[1] + (j + y / n) * voxel, min[2] + (k + z / n) * voxel);
      }
    }
  }
  const idx = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, b, c, d);
    else idx.push(a, b, c, b, d, c);
  };
  const cv = (i, j, k) => cell[i + nx * (j + ny * k)];
  for (let k = 0; k < sz; k++) {
    for (let j = 0; j < sy; j++) {
      for (let i = 0; i < sx; i++) {
        const o = i + sx * (j + sy * k);
        const inside = val[o] < 0;
        if (i < nx && j > 0 && k > 0 && j < ny && k < nz && inside !== val[o + 1] < 0) quad(cv(i, j - 1, k - 1), cv(i, j, k - 1), cv(i, j - 1, k), cv(i, j, k), !inside);
        if (j < ny && i > 0 && k > 0 && i < nx && k < nz && inside !== val[o + sx] < 0) quad(cv(i - 1, j, k - 1), cv(i - 1, j, k), cv(i, j, k - 1), cv(i, j, k), !inside);
        if (k < nz && i > 0 && j > 0 && i < nx && j < ny && inside !== val[o + sx * sy] < 0) quad(cv(i - 1, j - 1, k), cv(i, j - 1, k), cv(i - 1, j, k), cv(i, j, k), !inside);
      }
    }
  }
  // one Newton step onto the surface, and gradient normals
  const positions = new Float32Array(pos);
  const normals = new Float32Array(positions.length);
  const h = voxel * 0.35;
  let fv = f;
  const grad = (x, y, z, out) => {
    const f = fv;
    const a = f(x + h, y - h, z - h), b = f(x - h, y - h, z + h), c = f(x - h, y + h, z - h), d = f(x + h, y + h, z + h);
    out[0] = a - b - c + d;
    out[1] = -a - b + c + d;
    out[2] = -a + b - c + d;
  };
  const g = [0, 0, 0];
  for (let v = 0; v < positions.length; v += 3) {
    let x = positions[v], y = positions[v + 1], z = positions[v + 2];
    const bi = Math.floor((x - min[0]) / voxel / B), bj = Math.floor((y - min[1]) / voxel / B), bk = Math.floor((z - min[2]) / voxel / B);
    fv = locals.get(bi + bx * (bj + by * bk)) ?? f;
    grad(x, y, z, g);
    let l = len3(g[0], g[1], g[2]) || 1;
    const d = fv(x, y, z);
    if (Math.abs(d) < voxel) {
      x -= (g[0] / l) * d; y -= (g[1] / l) * d; z -= (g[2] / l) * d;
      positions[v] = x; positions[v + 1] = y; positions[v + 2] = z;
      grad(x, y, z, g);
      l = len3(g[0], g[1], g[2]) || 1;
    }
    normals[v] = g[0] / l; normals[v + 1] = g[1] / l; normals[v + 2] = g[2] / l;
  }
  return { positions, normals, indices: new Uint32Array(idx) };
}

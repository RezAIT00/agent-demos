// Signed-distance modelling for people and animals, meshed with surface nets.
// Each primitive carries its own material; the surface takes the material of the
// primitive that is nearest at that point.

export class SDF {
  constructor() { this.prims = []; }
  // round cone from a (radius ra) to b (radius rb)
  cone(a, b, ra, rb, mat, k = 0.02, sub = false) {
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const rad = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + Math.max(ra, rb);
    this.prims.push({ t: 0, a, b, ra, rb, mat, k, c: mid, rad, sub });
    return this;
  }
  // ellipsoid with radii r, optionally rotated by yaw/pitch/roll
  ellipsoid(c, r, mat, k = 0.02, rot = null, sub = false) {
    this.prims.push({ t: 1, c, r, mat, k, rad: Math.max(r[0], r[1], r[2]), m: rot ? rotMat(rot) : null, sub });
    return this;
  }
  sphere(c, r, mat, k = 0.02, sub = false) { return this.ellipsoid(c, [r, r, r], mat, k, null, sub); }
  box(c, h, round, mat, k = 0.01, rot = null) {
    this.prims.push({ t: 2, c, h, round, mat, k, rad: Math.hypot(h[0], h[1], h[2]) + round, m: rot ? rotMat(rot) : null });
    return this;
  }

  dist(x, y, z, out, prims = this.prims) {
    let d = 1e9, best = 1e9, mat = null;
    for (let i = 0; i < prims.length; i++) {
      const p = prims[i];
      const dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2];
      const bound = Math.sqrt(dx * dx + dy * dy + dz * dz) - p.rad;
      if (!p.sub && bound > d + p.k && bound > best) continue;
      let v;
      if (p.t === 0) v = sdRoundCone(x, y, z, p.a, p.b, p.ra, p.rb);
      else if (p.t === 1) {
        let lx = dx, ly = dy, lz = dz;
        const m = p.m;
        if (m) { lx = m[0] * dx + m[1] * dy + m[2] * dz; ly = m[3] * dx + m[4] * dy + m[5] * dz; lz = m[6] * dx + m[7] * dy + m[8] * dz; }
        const r = p.r;
        const k0 = Math.sqrt((lx / r[0]) ** 2 + (ly / r[1]) ** 2 + (lz / r[2]) ** 2);
        const k1 = Math.sqrt((lx / (r[0] * r[0])) ** 2 + (ly / (r[1] * r[1])) ** 2 + (lz / (r[2] * r[2])) ** 2);
        v = k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
      } else {
        let lx = dx, ly = dy, lz = dz;
        const m = p.m;
        if (m) { lx = m[0] * dx + m[1] * dy + m[2] * dz; ly = m[3] * dx + m[4] * dy + m[5] * dz; lz = m[6] * dx + m[7] * dy + m[8] * dz; }
        const qx = Math.abs(lx) - p.h[0], qy = Math.abs(ly) - p.h[1], qz = Math.abs(lz) - p.h[2];
        const o = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
        v = o + Math.min(Math.max(qx, qy, qz), 0) - p.round;
      }
      if (p.sub) {
        // smooth subtraction
        const h = Math.max(p.k - Math.abs(d - -v), 0) / p.k;
        d = Math.max(d, -v) + h * h * p.k * 0.25;
        continue;
      }
      if (v < best) { best = v; mat = p.mat; }
      const h = Math.max(p.k - Math.abs(d - v), 0) / p.k;
      d = Math.min(d, v) - h * h * p.k * 0.25;
    }
    if (out) out.mat = mat;
    return d;
  }

  bounds() {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const p of this.prims) {
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], p.c[k] - p.rad);
        hi[k] = Math.max(hi[k], p.c[k] + p.rad);
      }
    }
    return [lo, hi];
  }

  /**
   * Mesh into `mesh` (through its current transform). displace(p, mat) may return
   * an extra offset along the normal (cloth folds, fur lumps).
   */
  polygonize(mesh, h, displace = null) {
    const [lo, hi] = this.bounds();
    for (let k = 0; k < 3; k++) { lo[k] -= h * 2; hi[k] += h * 2; }
    const nx = Math.ceil((hi[0] - lo[0]) / h) + 1;
    const ny = Math.ceil((hi[1] - lo[1]) / h) + 1;
    const nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
    const total = nx * ny * nz;
    const val = new Float32Array(total);
    const known = new Uint8Array(total);
    const tmp = {};
    // each block of cells only evaluates the primitives that can reach it
    let local = this.prims;
    const f = (x, y, z) => {
      let d = this.dist(x, y, z, tmp, local);
      if (displace) d -= displace(x, y, z, tmp.mat);
      return d;
    };
    const at = (i, j, k) => {
      const id = i + nx * (j + ny * k);
      if (!known[id]) { val[id] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); known[id] = 1; }
      return val[id];
    };
    const cellVert = new Int32Array(total).fill(-1);
    const B = 6;
    const reach = B * h * 0.87 + h * 1.6 + 0.012;
    const blockR = B * h * 0.87;
    const cells = [];
    const corner = new Float32Array(8);
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const out = {};
    for (let bk = 0; bk < nz - 1; bk += B) {
      for (let bj = 0; bj < ny - 1; bj += B) {
        for (let bi = 0; bi < nx - 1; bi += B) {
          const cx = lo[0] + (bi + B / 2) * h, cy = lo[1] + (bj + B / 2) * h, cz = lo[2] + (bk + B / 2) * h;
          const near = [];
          for (const p of this.prims) {
            const dx = cx - p.c[0], dy = cy - p.c[1], dz = cz - p.c[2];
            if (Math.sqrt(dx * dx + dy * dy + dz * dz) - p.rad < blockR + h * 2 + p.k + 0.03) near.push(p);
          }
          if (!near.length) continue;
          local = near;
          if (Math.abs(this.dist(cx, cy, cz, null, local)) > reach) continue;
          for (let k = bk; k < Math.min(bk + B, nz - 1); k++) {
            for (let j = bj; j < Math.min(bj + B, ny - 1); j++) {
              for (let i = bi; i < Math.min(bi + B, nx - 1); i++) {
                let mask = 0;
                for (let n = 0; n < 8; n++) {
                  corner[n] = at(i + (n & 1), j + ((n >> 1) & 1), k + ((n >> 2) & 1));
                  if (corner[n] < 0) mask |= 1 << n;
                }
                if (mask === 0 || mask === 255) continue;
                cells.push(i, j, k);
                let sx = 0, sy = 0, sz = 0, cnt = 0;
                for (let q = 0; q < 12; q++) {
                  const a = E[q][0], b = E[q][1];
                  const va = corner[a], vb = corner[b];
                  if ((va < 0) === (vb < 0)) continue;
                  const t = va / (va - vb);
                  sx += (a & 1) + ((b & 1) - (a & 1)) * t;
                  sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
                  sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
                  cnt++;
                }
                const px = lo[0] + (i + sx / cnt) * h, py = lo[1] + (j + sy / cnt) * h, pz = lo[2] + (k + sz / cnt) * h;
                // tetrahedral gradient: four samples
                const e = h * 0.35;
                const s0 = f(px + e, py - e, pz - e), s1 = f(px - e, py - e, pz + e), s2 = f(px - e, py + e, pz - e), s3 = f(px + e, py + e, pz + e);
                let gx = s0 - s1 - s2 + s3, gy = -s0 - s1 + s2 + s3, gz = -s0 + s1 - s2 + s3;
                const gl = Math.hypot(gx, gy, gz) || 1;
                gx /= gl; gy /= gl; gz /= gl;
                this.dist(px, py, pz, out, local);
                const m = out.mat;
                mesh.use(m.id, m.color, m.rough, m.param || 0, m.seed || 0);
                cellVert[i + nx * (j + ny * k)] = mesh.vert([px, py, pz], [gx, gy, gz], px + pz, py);
              }
            }
          }
        }
      }
    }
    const q = (a, b, c, d, flip) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (flip) mesh.quadI(a, d, c, b);
      else mesh.quadI(a, b, c, d);
    };
    const cv = (i, j, k) => cellVert[i + nx * (j + ny * k)];
    for (let c = 0; c < cells.length; c += 3) {
      const i = cells[c], j = cells[c + 1], k = cells[c + 2];
      if (cv(i, j, k) < 0) continue;
      const v0 = at(i, j, k);
      // x edge
      if (j > 0 && k > 0) {
        const v1 = at(i + 1, j, k);
        if ((v0 < 0) !== (v1 < 0)) q(cv(i, j - 1, k - 1), cv(i, j, k - 1), cv(i, j, k), cv(i, j - 1, k), !(v0 < 0));
      }
      if (i > 0 && k > 0) {
        const v1 = at(i, j + 1, k);
        if ((v0 < 0) !== (v1 < 0)) q(cv(i - 1, j, k - 1), cv(i - 1, j, k), cv(i, j, k), cv(i, j, k - 1), !(v0 < 0));
      }
      if (i > 0 && j > 0) {
        const v1 = at(i, j, k + 1);
        if ((v0 < 0) !== (v1 < 0)) q(cv(i - 1, j - 1, k), cv(i, j - 1, k), cv(i, j, k), cv(i - 1, j, k), !(v0 < 0));
      }
    }
    return mesh;
  }
}

function rotMat([yaw, pitch, roll]) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  // R = Ry(yaw) * Rx(pitch) * Rz(roll); we need its transpose to go world -> local
  const R = [
    cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp,
    cp * sr, cp * cr, -sp,
    -sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp,
  ];
  return [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
}

function sdRoundCone(px, py, pz, a, b, r1, r2) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2];
  const y = pax * bax + pay * bay + paz * baz;
  const z = y - l2;
  const xx = pax * l2 - bax * y, xy = pay * l2 - bay * y, xz = paz * l2 - baz * y;
  const x2 = xx * xx + xy * xy + xz * xz;
  const y2 = y * y * l2;
  const z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

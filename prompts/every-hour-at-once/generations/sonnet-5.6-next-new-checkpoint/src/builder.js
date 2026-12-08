// Growable merged-geometry builder with a transform stack and smooth primitives.
import * as THREE from 'three';
import { M } from './matids.js';

class Grow {
  constructor(Type, n = 1024) { this.T = Type; this.a = new Type(n); this.n = 0; }
  push(...v) {
    if (this.n + v.length > this.a.length) {
      const b = new this.T(Math.max(this.a.length * 2, this.n + v.length));
      b.set(this.a);
      this.a = b;
    }
    for (let i = 0; i < v.length; i++) this.a[this.n++] = v[i];
  }
  slice() { return this.a.slice(0, this.n); }
}

export function hex(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
export const col = (c) => (typeof c === 'number' ? hex(c) : c);

export class Builder {
  // kind: 'solid' | 'facade' | 'foliage' | 'creature' | 'terrain' | 'person'
  constructor(kind = 'solid') {
    this.kind = kind;
    this.pos = new Grow(Float32Array, 3000);
    this.nrm = new Grow(Float32Array, 3000);
    this.col = new Grow(Uint8Array, 3000);
    this.idx = new Grow(Uint32Array, 3000);
    this.nv = 0;
    if (kind === 'solid') this.mt = new Grow(Uint8Array, 4000);
    if (kind === 'facade') { this.uv = new Grow(Float32Array); this.f0 = new Grow(Float32Array); this.f1 = new Grow(Float32Array); this.f2 = new Grow(Float32Array); }
    if (kind === 'foliage') { this.uv = new Grow(Float32Array); this.kd = new Grow(Float32Array); }
    if (kind === 'creature') this.wing = new Grow(Float32Array);
    if (kind === 'person') { this.bone = new Grow(Float32Array); this.part = new Grow(Float32Array); this.acc = new Grow(Float32Array); }
    this.cur = { color: [0.7, 0.7, 0.7], mat: [0, 200, 0, 0], uv: [0, 0], f0: [0, 3, 2, 0], f1: [0.6, 0.6, 0, 0], f2: [10, 10, 0, 0], kind: 0, wing: 0, bone: 0, part: 0, acc: -1 };
    this.m = new THREE.Matrix4();
    this.nm = new THREE.Matrix3();
    this.stack = [];
    this._v = new THREE.Vector3();
    this._n = new THREE.Vector3();
    this.identity = true;
  }

  color(c, jitter) {
    const v = col(c);
    this.cur.color = jitter ? [v[0] * jitter, v[1] * jitter, v[2] * jitter] : v;
    return this;
  }
  // material id, roughness 0..1, p1, p2
  mat(id, rough = 0.8, p1 = 0, p2 = 0) { this.cur.mat = [id, Math.round(rough * 255), p1, p2]; return this; }
  paint(c, id = M.PAINT, rough = 0.8, p1 = 0, p2 = 0) { return this.color(c).mat(id, rough, p1, p2); }
  emit(c, strength, group = 0, id = M.BULB) { return this.color(c).mat(id, 0.3, Math.min(255, Math.round(strength * 16)), group); }

  push(x = 0, y = 0, z = 0, ry = 0, s = 1) {
    this.stack.push(this.m.clone());
    const t = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
    this.m.multiply(t);
    this._upd();
    return this;
  }
  pushM(matrix) { this.stack.push(this.m.clone()); this.m.multiply(matrix); this._upd(); return this; }
  pushE(x, y, z, rx, ry, rz) {
    const t = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
    return this.pushM(t);
  }
  pop() { this.m.copy(this.stack.pop()); this._upd(); return this; }
  _upd() { this.nm.getNormalMatrix(this.m); this.identity = false; }

  vert(x, y, z, nx, ny, nz, u = 0, v = 0) {
    const p = this._v.set(x, y, z), n = this._n.set(nx, ny, nz);
    if (!this.identity) { p.applyMatrix4(this.m); n.applyMatrix3(this.nm).normalize(); }
    this.pos.push(p.x, p.y, p.z);
    this.nrm.push(n.x, n.y, n.z);
    const c = this.cur.color;
    this.col.push(Math.max(0, Math.min(255, c[0] * 255)), Math.max(0, Math.min(255, c[1] * 255)), Math.max(0, Math.min(255, c[2] * 255)));
    const k = this.kind;
    if (k === 'solid') { const m = this.cur.mat; this.mt.push(m[0], m[1], m[2], m[3]); }
    else if (k === 'facade') { this.uv.push(u, v); this.f0.push(...this.cur.f0); this.f1.push(...this.cur.f1); this.f2.push(...this.cur.f2); }
    else if (k === 'foliage') { this.uv.push(u, v); this.kd.push(this.cur.kind); }
    else if (k === 'creature') this.wing.push(this.cur.wing);
    else if (k === 'person') { this.bone.push(this.cur.bone); this.part.push(this.cur.part); this.acc.push(this.cur.acc); }
    return this.nv++;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }

  // four corners counter-clockwise seen from the front
  quad(p0, p1, p2, p3, uvs) {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p3[0] - p0[0], by = p3[1] - p0[1], bz = p3[2] - p0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const a = this.vert(...p0, nx, ny, nz, ...(uvs ? uvs[0] : [0, 0]));
    const b = this.vert(...p1, nx, ny, nz, ...(uvs ? uvs[1] : [1, 0]));
    const c = this.vert(...p2, nx, ny, nz, ...(uvs ? uvs[2] : [1, 1]));
    const d = this.vert(...p3, nx, ny, nz, ...(uvs ? uvs[3] : [0, 1]));
    this.idx.push(a, b, c, a, c, d);
  }
  triFlat(p0, p1, p2) {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1;
    const a = this.vert(...p0, nx / l, ny / l, nz / l), b = this.vert(...p1, nx / l, ny / l, nz / l), c = this.vert(...p2, nx / l, ny / l, nz / l);
    this.idx.push(a, b, c);
  }

  // axis box centred at (x, y, z); skip: set of faces to omit e.g. 'b' bottom
  box(x, y, z, sx, sy, sz, skip = '') {
    const x0 = x - sx / 2, x1 = x + sx / 2, y0 = y - sy / 2, y1 = y + sy / 2, z0 = z - sz / 2, z1 = z + sz / 2;
    if (!skip.includes('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    if (!skip.includes('k')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (!skip.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (!skip.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!skip.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (!skip.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }

  // box with rounded vertical and horizontal edges (smooth-shaded), for vehicles and hulls
  rbox(x, y, z, sx, sy, sz, r, seg = 3) {
    r = Math.min(r, sx / 2 - 0.001, sy / 2 - 0.001, sz / 2 - 0.001);
    const hx = sx / 2 - r, hy = sy / 2 - r, hz = sz / 2 - r;
    const nTheta = seg * 4 + 4, nPhi = seg * 2 + 2;
    const grid = [];
    for (let j = 0; j <= nPhi; j++) {
      const half = j <= seg ? 0 : 1;
      const phi = half === 0 ? -Math.PI / 2 + (j / seg) * (Math.PI / 2) : ((j - seg - 1) / seg) * (Math.PI / 2);
      if (j > seg * 2 + 1) break;
      const row = [];
      for (let i = 0; i <= nTheta; i++) {
        const quadrant = Math.min(3, Math.floor(i / (seg + 1)));
        const local = i - quadrant * (seg + 1);
        const th = (i === nTheta ? 0 : quadrant * (Math.PI / 2) + (local / seg) * (Math.PI / 2));
        const q = i === nTheta ? 0 : quadrant;
        const nx = Math.cos(phi) * Math.cos(th), ny = Math.sin(phi), nz = Math.cos(phi) * Math.sin(th);
        const sxs = q === 0 || q === 3 ? 1 : -1, szs = q === 0 || q === 1 ? 1 : -1;
        const px = x + sxs * hx + nx * r, py = y + (half === 0 ? -hy : hy) + ny * r, pz = z + szs * hz + nz * r;
        row.push(this.vert(px, py, pz, nx, ny, nz));
      }
      grid.push(row);
    }
    for (let j = 0; j < grid.length - 1; j++) {
      for (let i = 0; i < nTheta; i++) {
        const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i];
        this.idx.push(a, c, b, a, d, c);
      }
    }
    // flat top and bottom
    for (const [row, ny] of [[grid[grid.length - 1], 1], [grid[0], -1]]) {
      const ring = [];
      for (let i = 0; i < nTheta; i++) ring.push(row[i]);
      const cy = y + (ny > 0 ? sy / 2 : -sy / 2);
      const c = this.vert(x, cy, z, 0, ny, 0);
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        if (ny > 0) this.idx.push(c, b, a); else this.idx.push(c, a, b);
      }
    }
    return this;
  }

  // vertical (y) cylinder or frustum from y to y+h
  cyl(x, y, z, r0, h, seg = 12, r1 = r0, caps = true) {
    const slope = (r0 - r1) / h;
    const nl = Math.hypot(1, slope);
    const a = [], b = [];
    for (let i = 0; i <= seg; i++) {
      const t = (i / seg) * Math.PI * 2;
      const c = Math.cos(t), s = Math.sin(t);
      a.push(this.vert(x + c * r0, y, z + s * r0, c / nl, slope / nl, s / nl, i / seg, 0));
      b.push(this.vert(x + c * r1, y + h, z + s * r1, c / nl, slope / nl, s / nl, i / seg, 1));
    }
    for (let i = 0; i < seg; i++) this.idx.push(a[i], b[i], b[i + 1], a[i], b[i + 1], a[i + 1]);
    if (caps) {
      for (const [yy, r, ny] of [[y + h, r1, 1], [y, r0, -1]]) {
        if (r <= 0.001) continue;
        const c = this.vert(x, yy, z, 0, ny, 0);
        const ring = [];
        for (let i = 0; i < seg; i++) {
          const t = (i / seg) * Math.PI * 2;
          ring.push(this.vert(x + Math.cos(t) * r, yy, z + Math.sin(t) * r, 0, ny, 0));
        }
        for (let i = 0; i < seg; i++) {
          const p = ring[i], q = ring[(i + 1) % seg];
          if (ny > 0) this.idx.push(c, q, p); else this.idx.push(c, p, q);
        }
      }
    }
    return this;
  }

  // ellipsoid; phi range lets domes and caps be made
  ellipsoid(x, y, z, rx, ry, rz, segW = 12, segH = 8, phi0 = -Math.PI / 2, phi1 = Math.PI / 2) {
    const rows = [];
    for (let j = 0; j <= segH; j++) {
      const phi = phi0 + ((phi1 - phi0) * j) / segH;
      const row = [];
      for (let i = 0; i <= segW; i++) {
        const th = (i / segW) * Math.PI * 2;
        const cx = Math.cos(phi) * Math.cos(th), cy = Math.sin(phi), cz = Math.cos(phi) * Math.sin(th);
        const nx = cx / rx, ny = cy / ry, nz = cz / rz;
        const l = Math.hypot(nx, ny, nz) || 1;
        row.push(this.vert(x + cx * rx, y + cy * ry, z + cz * rz, nx / l, ny / l, nz / l, i / segW, j / segH));
      }
      rows.push(row);
    }
    for (let j = 0; j < segH; j++) for (let i = 0; i < segW; i++) {
      const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i];
      this.idx.push(a, d, c, a, c, b);
    }
    return this;
  }

  // sweep a circle (or n-gon) along points; radius may be a number or an array
  tube(points, radius, seg = 6, caps = true) {
    const n = points.length;
    if (n < 2) return this;
    const rows = [];
    let prevU = null;
    for (let i = 0; i < n; i++) {
      const p = points[i];
      const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
      let l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      let ux, uy, uz;
      if (prevU) {
        const d = prevU[0] * tx + prevU[1] * ty + prevU[2] * tz;
        ux = prevU[0] - tx * d; uy = prevU[1] - ty * d; uz = prevU[2] - tz * d;
      } else {
        const ref = Math.abs(ty) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        ux = ty * ref[2] - tz * ref[1]; uy = tz * ref[0] - tx * ref[2]; uz = tx * ref[1] - ty * ref[0];
      }
      l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
      prevU = [ux, uy, uz];
      const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
      const r = Array.isArray(radius) ? radius[Math.min(i, radius.length - 1)] : radius;
      const row = [];
      for (let k = 0; k <= seg; k++) {
        const t = (k / seg) * Math.PI * 2;
        const c = Math.cos(t), s = Math.sin(t);
        const nx = ux * c + vx * s, ny = uy * c + vy * s, nz = uz * c + vz * s;
        row.push(this.vert(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz, k / seg, i / (n - 1)));
      }
      rows.push(row);
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) {
      const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k + 1], d = rows[i + 1][k];
      this.idx.push(a, b, c, a, c, d);
    }
    if (caps) {
      for (const [i, dir] of [[0, -1], [n - 1, 1]]) {
        const r = Array.isArray(radius) ? radius[Math.min(i, radius.length - 1)] : radius;
        if (r < 0.004) continue;
        const p = points[i], q = points[i === 0 ? 1 : n - 2];
        let tx = p[0] - q[0], ty = p[1] - q[1], tz = p[2] - q[2];
        const l = Math.hypot(tx, ty, tz) || 1;
        const c = this.vert(p[0], p[1], p[2], tx / l, ty / l, tz / l);
        for (let k = 0; k < seg; k++) {
          const a = rows[i][k], b = rows[i][k + 1];
          if (dir < 0) this.idx.push(c, b, a); else this.idx.push(c, a, b);
        }
      }
    }
    return this;
  }

  // surface of revolution around y: profile = [[r, y], ...] from bottom to top
  lathe(x, y, z, profile, seg = 16) {
    const rows = [];
    const n = profile.length;
    for (let j = 0; j < n; j++) {
      const [r, py] = profile[j];
      const a = profile[Math.max(0, j - 1)], b = profile[Math.min(n - 1, j + 1)];
      let dr = b[0] - a[0], dy = b[1] - a[1];
      const l = Math.hypot(dr, dy) || 1; dr /= l; dy /= l;
      const row = [];
      for (let i = 0; i <= seg; i++) {
        const t = (i / seg) * Math.PI * 2;
        const c = Math.cos(t), s = Math.sin(t);
        row.push(this.vert(x + c * r, y + py, z + s * r, c * dy, -dr, s * dy, i / seg, j / (n - 1)));
      }
      rows.push(row);
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) {
      const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i];
      this.idx.push(a, d, c, a, c, b);
    }
    return this;
  }

  // smooth loft through rings of equal length; closed rings
  loft(rings, { capStart = true, capEnd = true, flip = false } = {}) {
    const n = rings.length, m = rings[0].length;
    const rows = [];
    for (let j = 0; j < n; j++) {
      const row = [];
      for (let i = 0; i <= m; i++) {
        const p = rings[j][i % m];
        const pl = rings[j][(i - 1 + m) % m], pr = rings[j][(i + 1) % m];
        const pd = rings[Math.max(0, j - 1)][i % m], pu = rings[Math.min(n - 1, j + 1)][i % m];
        const ax = pr[0] - pl[0], ay = pr[1] - pl[1], az = pr[2] - pl[2];
        const bx = pu[0] - pd[0], by = pu[1] - pd[1], bz = pu[2] - pd[2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        if (flip) { nx = -nx; ny = -ny; nz = -nz; }
        const l = Math.hypot(nx, ny, nz) || 1;
        row.push(this.vert(p[0], p[1], p[2], nx / l, ny / l, nz / l, i / m, j / (n - 1)));
      }
      rows.push(row);
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < m; i++) {
      const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i];
      if (flip) this.idx.push(a, c, b, a, d, c); else this.idx.push(a, b, c, a, c, d);
    }
    const cap = (j, end) => {
      const ring = rings[j];
      let cx = 0, cy = 0, cz = 0;
      for (const p of ring) { cx += p[0]; cy += p[1]; cz += p[2]; }
      cx /= m; cy /= m; cz /= m;
      for (let i = 0; i < m; i++) {
        const a = ring[i], b = ring[(i + 1) % m];
        if (end !== flip) this.triFlat([cx, cy, cz], a, b); else this.triFlat([cx, cy, cz], b, a);
      }
    };
    if (capStart) cap(0, false);
    if (capEnd) cap(n - 1, true);
    return this;
  }

  // convex polygon [[x,z]] (counter-clockwise seen from above) as a flat slab at height y
  poly(points, y, up = true) {
    const ids = points.map(([x, z]) => this.vert(x, y, z, 0, up ? 1 : -1, 0, x, z));
    for (let i = 1; i < ids.length - 1; i++) {
      // choose winding that faces the requested side
      const a = points[0], b = points[i], c = points[i + 1];
      const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      const faceUp = cross < 0;
      if (faceUp === up) this.idx.push(ids[0], ids[i], ids[i + 1]); else this.idx.push(ids[0], ids[i + 1], ids[i]);
    }
    return this;
  }
  prism(points, y0, y1, { top = true, bottom = false, sides = true } = {}) {
    const n = points.length;
    if (sides) {
      const cx = points.reduce((s, p) => s + p[0], 0) / n, cz = points.reduce((s, p) => s + p[1], 0) / n;
      for (let i = 0; i < n; i++) {
        const [ax, az] = points[i], [bx, bz] = points[(i + 1) % n];
        const mx = (ax + bx) / 2 - cx, mz = (az + bz) / 2 - cz;
        const outward = (bz - az) * mx - (bx - ax) * mz;
        if (outward < 0) this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]);
        else this.quad([bx, y0, bz], [ax, y0, az], [ax, y1, az], [bx, y1, bz]);
      }
    }
    if (top) this.poly(points, y1, true);
    if (bottom) this.poly(points, y0, false);
    return this;
  }

  // facade wall from (ax,az) to (bx,bz), outward normal = right-hand side of up x n = along
  wall(ax, az, bx, bz, y0, y1, uOff = 0) {
    const len = Math.hypot(bx - ax, bz - az);
    const tx = (bx - ax) / len, tz = (bz - az) / len;
    const nx = -tz, nz = tx; // cross(up, n) = t
    const a = this.vert(ax, y0, az, nx, 0, nz, uOff, 0);
    const b = this.vert(bx, y0, bz, nx, 0, nz, uOff + len, 0);
    const c = this.vert(bx, y1, bz, nx, 0, nz, uOff + len, y1 - y0);
    const d = this.vert(ax, y1, az, nx, 0, nz, uOff, y1 - y0);
    this.idx.push(a, b, c, a, c, d);
  }

  merge(other) { // append another builder of the same kind through the current transform
    const base = this.nv;
    const p = other.pos.a, n = other.nrm.a;
    for (let i = 0; i < other.nv; i++) {
      const v = this._v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), nn = this._n.set(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
      if (!this.identity) { v.applyMatrix4(this.m); nn.applyMatrix3(this.nm).normalize(); }
      this.pos.push(v.x, v.y, v.z); this.nrm.push(nn.x, nn.y, nn.z);
      this.col.push(other.col.a[i * 3], other.col.a[i * 3 + 1], other.col.a[i * 3 + 2]);
      if (this.kind === 'solid') this.mt.push(other.mt.a[i * 4], other.mt.a[i * 4 + 1], other.mt.a[i * 4 + 2], other.mt.a[i * 4 + 3]);
      if (this.kind === 'foliage') { this.uv.push(other.uv.a[i * 2], other.uv.a[i * 2 + 1]); this.kd.push(other.kd.a[i]); }
    }
    for (let i = 0; i < other.idx.n; i++) this.idx.push(other.idx.a[i] + base);
    this.nv += other.nv;
    return this;
  }

  get empty() { return this.nv === 0; }
  get triangles() { return this.idx.n / 3; }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(), 3));
    const n = this.nrm.a, ni = new Int8Array(this.nv * 3);
    for (let i = 0; i < this.nv * 3; i++) ni[i] = Math.round(n[i] * 127);
    g.setAttribute('normal', new THREE.BufferAttribute(ni, 3, true));
    if (this.kind !== 'person') g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(), 3, true));
    if (this.kind === 'solid') g.setAttribute('aMat', new THREE.BufferAttribute(this.mt.slice(), 4, false));
    if (this.kind === 'facade') {
      g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(), 2));
      g.setAttribute('aF0', new THREE.BufferAttribute(this.f0.slice(), 4));
      g.setAttribute('aF1', new THREE.BufferAttribute(this.f1.slice(), 4));
      g.setAttribute('aF2', new THREE.BufferAttribute(this.f2.slice(), 4));
    }
    if (this.kind === 'foliage') {
      g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(), 2));
      g.setAttribute('aKind', new THREE.BufferAttribute(this.kd.slice(), 1));
    }
    if (this.kind === 'creature') g.setAttribute('aWing', new THREE.BufferAttribute(this.wing.slice(), 1));
    if (this.kind === 'person') {
      g.setAttribute('aBone', new THREE.BufferAttribute(this.bone.slice(), 1));
      g.setAttribute('aPart', new THREE.BufferAttribute(this.part.slice(), 1));
      g.setAttribute('aAcc', new THREE.BufferAttribute(this.acc.slice(), 1));
    }
    const idx = this.idx.slice();
    g.setIndex(new THREE.BufferAttribute(this.nv < 65535 ? new Uint16Array(idx) : idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

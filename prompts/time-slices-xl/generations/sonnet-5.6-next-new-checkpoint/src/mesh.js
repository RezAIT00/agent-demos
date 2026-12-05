// ───────────────────────────────────────────────────────────────────────────
// Geometry builder. All static architecture and props of a slice are written
// into spatial chunks × detail layers, so a handful of draw calls covers a town
// while fine detail fades in only near the camera.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { TAU } from './util.js';

export const M = {
  PLAIN: 0, MUDBRICK: 1, PLASTER: 2, MARBLE: 3, ASHLAR: 4, RUBBLE: 5, BRICK: 6, TILE: 7, THATCH: 8, TIMBER: 9,
  SLATE: 10, CURTAIN: 11, CONCRETE: 12, STEEL: 13, IRON: 14, BRONZE: 15, GOLD: 16, FABRIC: 17, ASPHALT: 18, COBBLE: 19,
  PAVE: 20, EMIT: 21, WINDOW: 22, STAINED: 23, CORRUGATED: 24, SOLAR: 25, BONE: 26, POTTERY: 27, ROCK: 28, SNOW: 29,
  HIDE: 30, ENDWOOD: 31, ATLAS: 32, BILLBOARD: 33, NANOWHITE: 34, IRIDESCENT: 35, LIVING: 36, SOLARGLASS: 37, PROG: 38,
  ICE: 39, LAVA: 40, SOIL: 41, MOSSY: 42, CHROME: 43, PAINT: 44, DARKGLASS: 45, LIGHT: 46, MOSAIC: 47, FRESCO: 48,
  ROAD: 49, NET: 50, LEAFY: 51, STRIPE: 52, FUTURE: 53, STRATA: 54, BARK: 55, FUR: 56,
};

// detail layers: visibility range in metres (0 = always)
export const LAYER_RANGE = [0, 1500, 420, 140];

// shader families keep each program small: 0 masonry/metal/etc, 1 glazing, 2 special
export const familyOf = (m) => {
  if (m === M.CURTAIN || m === M.WINDOW) return 1;
  if (m === M.ATLAS || m === M.BILLBOARD || m === M.NANOWHITE || m === M.IRIDESCENT || m === M.LIVING ||
      m === M.SOLARGLASS || m === M.PROG || m === M.LIGHT || m === M.LAVA || m === M.ICE || m === M.MOSAIC ||
      m === M.NET || m === M.FUTURE || m === M.STAINED || m === M.STRATA || m === M.FRESCO) return 2;
  return 0;
};

class Buf {
  constructor() {
    this.cap = 256;
    this.n = 0;
    this.pos = new Float32Array(this.cap * 3);
    this.nrm = new Int8Array(this.cap * 4);
    this.uv = new Float32Array(this.cap * 2);
    this.col = new Uint8Array(this.cap * 4);
    this.mat = new Uint8Array(this.cap * 4);
    this.icap = 384;
    this.ni = 0;
    this.idx = new Uint32Array(this.icap);
    this.min = [1e9, 1e9, 1e9];
    this.max = [-1e9, -1e9, -1e9];
  }
  grow() {
    const c = this.cap * 2;
    const g = (a, k, T) => {
      const b = new T(c * k);
      b.set(a);
      return b;
    };
    this.pos = g(this.pos, 3, Float32Array);
    this.nrm = g(this.nrm, 4, Int8Array);
    this.uv = g(this.uv, 2, Float32Array);
    this.col = g(this.col, 4, Uint8Array);
    this.mat = g(this.mat, 4, Uint8Array);
    this.cap = c;
  }
  index(a, b, c) {
    if (this.ni + 3 > this.icap) {
      this.icap *= 2;
      const x = new Uint32Array(this.icap);
      x.set(this.idx);
      this.idx = x;
    }
    this.idx[this.ni++] = a;
    this.idx[this.ni++] = b;
    this.idx[this.ni++] = c;
  }
}

const _q = new THREE.Vector3();
const _p = new THREE.Vector3();
const _n = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();

export class MB {
  constructor(chunk = 256) {
    this.chunk = chunk;
    this.bufs = new Map();
    this.m = new THREE.Matrix4();
    this.nm = new THREE.Matrix3();
    this.stack = [];
    this.layer = 0;
    this.mat = 0;
    this.r = 0.5;
    this.g = 0.5;
    this.b = 0.5;
    this.aux = 0;
    this.p1 = 0;
    this.p2 = 0;
    this.buf = null;
    this.fam = 0;
  }
  // set material and linear colour
  set(mat, color = 0x808080, p1 = 0, p2 = 0, aux = 0) {
    this.mat = mat;
    const fam = familyOf(mat);
    if (fam !== this.fam) {
      this.fam = fam;
      this.buf = null;
    }
    let c = color;
    if (typeof color === 'number' || typeof color === 'string') c = new THREE.Color(color);
    if (Array.isArray(c)) c = { r: c[0], g: c[1], b: c[2] };
    this.r = Math.sqrt(Math.max(0, Math.min(1, c.r)));
    this.g = Math.sqrt(Math.max(0, Math.min(1, c.g)));
    this.b = Math.sqrt(Math.max(0, Math.min(1, c.b)));
    this.p1 = p1;
    this.p2 = p2;
    this.aux = aux;
    return this;
  }
  detail(layer) {
    this.layer = layer;
    this.buf = null;
    return this;
  }
  push(x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0, s = 1) {
    this.stack.push(this.m.clone());
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
    const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
    const t = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, sc);
    this.m.multiply(t);
    this.nm.getNormalMatrix(this.m);
    this.buf = null;
    return this;
  }
  pop() {
    this.m.copy(this.stack.pop());
    this.nm.getNormalMatrix(this.m);
    this.buf = null;
    return this;
  }
  _buffer() {
    if (this.buf) return this.buf;
    const e = this.m.elements;
    const cx = Math.floor((e[12] + 4096) / this.chunk);
    const cz = Math.floor((e[14] + 4096) / this.chunk);
    const key = ((cx * 1000 + cz) * 8 + this.layer) * 4 + this.fam;
    let b = this.bufs.get(key);
    if (!b) {
      b = new Buf();
      b.layer = this.layer;
      b.fam = this.fam;
      this.bufs.set(key, b);
    }
    this.buf = b;
    return b;
  }
  vert(x, y, z, nx, ny, nz, u, v) {
    const b = this._buffer();
    if (b.n >= b.cap) b.grow();
    const i = b.n++;
    _p.set(x, y, z).applyMatrix4(this.m);
    _n.set(nx, ny, nz).applyMatrix3(this.nm).normalize();
    b.pos[i * 3] = _p.x;
    b.pos[i * 3 + 1] = _p.y;
    b.pos[i * 3 + 2] = _p.z;
    if (_p.x < b.min[0]) b.min[0] = _p.x;
    if (_p.y < b.min[1]) b.min[1] = _p.y;
    if (_p.z < b.min[2]) b.min[2] = _p.z;
    if (_p.x > b.max[0]) b.max[0] = _p.x;
    if (_p.y > b.max[1]) b.max[1] = _p.y;
    if (_p.z > b.max[2]) b.max[2] = _p.z;
    b.nrm[i * 4] = Math.round(_n.x * 127);
    b.nrm[i * 4 + 1] = Math.round(_n.y * 127);
    b.nrm[i * 4 + 2] = Math.round(_n.z * 127);
    b.uv[i * 2] = u;
    b.uv[i * 2 + 1] = v;
    b.col[i * 4] = this.r * 255;
    b.col[i * 4 + 1] = this.g * 255;
    b.col[i * 4 + 2] = this.b * 255;
    b.col[i * 4 + 3] = this.aux * 255;
    b.mat[i * 4] = this.mat;
    b.mat[i * 4 + 1] = this.layer;
    b.mat[i * 4 + 2] = this.p1;
    b.mat[i * 4 + 3] = this.p2;
    return i;
  }
  face(i0, i1, i2) {
    this._buffer().index(i0, i1, i2);
  }
  // flat triangle (CCW seen from front)
  tri(a, b, c, uva, uvb, uvc) {
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    _b.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    _c.crossVectors(_a, _b).normalize();
    const nx = _c.x, ny = _c.y, nz = _c.z;
    const l = _a.length() || 1;
    const ux = _a.x / l, uy = _a.y / l, uz = _a.z / l;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    const pr = (p) => {
      const dx = p[0] - a[0], dy = p[1] - a[1], dz = p[2] - a[2];
      return [dx * ux + dy * uy + dz * uz, dx * vx + dy * vy + dz * vz];
    };
    const A = uva || [0, 0];
    const B = uvb || pr(b);
    const C = uvc || pr(c);
    const i = this.vert(a[0], a[1], a[2], nx, ny, nz, A[0], A[1]);
    const j = this.vert(b[0], b[1], b[2], nx, ny, nz, B[0], B[1]);
    const k = this.vert(c[0], c[1], c[2], nx, ny, nz, C[0], C[1]);
    this.face(i, j, k);
    return this;
  }
  // quad a-b-c-d CCW; uv defaults: u along a→b in metres, v along a→d
  quad(a, b, c, d, uvs) {
    // diagonals: stays valid when one edge collapses to a point
    _a.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    _b.set(d[0] - b[0], d[1] - b[1], d[2] - b[2]);
    _c.crossVectors(_a, _b);
    if (_c.lengthSq() < 1e-14) _c.set(0, 1, 0);
    _c.normalize();
    const nx = _c.x, ny = _c.y, nz = _c.z;
    let U = uvs;
    if (!U) {
      const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const w2 = Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]);
      const h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
      U = [[0, 0], [w, 0], [(w + w2) / 2, h], [(w - w2) / 2, h]];
    }
    const i = this.vert(a[0], a[1], a[2], nx, ny, nz, U[0][0], U[0][1]);
    const j = this.vert(b[0], b[1], b[2], nx, ny, nz, U[1][0], U[1][1]);
    const k = this.vert(c[0], c[1], c[2], nx, ny, nz, U[2][0], U[2][1]);
    const l = this.vert(d[0], d[1], d[2], nx, ny, nz, U[3][0], U[3][1]);
    this.face(i, j, k);
    this.face(i, k, l);
    return this;
  }
  // two-sided quad: flags, awnings, sails
  sheet(a, b, c, d, uvs) {
    this.quad(a, b, c, d, uvs);
    this.quad(b, a, d, c, uvs && [uvs[1], uvs[0], uvs[3], uvs[2]]);
    return this;
  }
  // smooth quad with per-corner normals
  squad(p, n, uv) {
    const ids = [0, 1, 2, 3].map((q) => this.vert(p[q][0], p[q][1], p[q][2], n[q][0], n[q][1], n[q][2], uv[q][0], uv[q][1]));
    this.face(ids[0], ids[1], ids[2]);
    this.face(ids[0], ids[2], ids[3]);
    return this;
  }
  // axis box centred at (x, z), base at y. faces: bit0 +x,1 -x,2 +y,3 -y,4 +z,5 -z
  box(x, y, z, w, h, d, faces) {
    if (faces === undefined) {
      faces = 0b110111;
      // anything held up in the air (slabs, decks, awnings) shows its underside
      if (this.under && w * d > 0.4) {
        _q.set(x, y, z).applyMatrix4(this.m);
        if (_q.y > this.under(_q.x, _q.z) + 1.9) faces = 63;
      }
    }
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
    const uu = x + z;
    if (faces & 1) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [[uu, y0], [uu + d, y0], [uu + d, y1], [uu, y1]]);
    if (faces & 2) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [[uu, y0], [uu + d, y0], [uu + d, y1], [uu, y1]]);
    if (faces & 16) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [[uu, y0], [uu + w, y0], [uu + w, y1], [uu, y1]]);
    if (faces & 32) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [[uu, y0], [uu + w, y0], [uu + w, y1], [uu, y1]]);
    if (faces & 4) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]);
    if (faces & 8) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
    return this;
  }
  // box centred on all axes
  cbox(x, y, z, w, h, d, faces = 63) {
    return this.box(x, y - h / 2, z, w, h, d, faces);
  }
  // beam between two points with square cross-section
  beam(a, b, t, t2 = t) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const L = Math.hypot(dx, dy, dz);
    if (L < 1e-5) return this;
    const dir = _a.set(dx / L, dy / L, dz / L).clone();
    const up = Math.abs(dir.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const s = new THREE.Vector3().crossVectors(dir, up).normalize();
    const u = new THREE.Vector3().crossVectors(s, dir).normalize();
    const P = (end, i, j, tt) => {
      const o = end ? b : a;
      return [o[0] + s.x * i * tt / 2 + u.x * j * tt / 2, o[1] + s.y * i * tt / 2 + u.y * j * tt / 2, o[2] + s.z * i * tt / 2 + u.z * j * tt / 2];
    };
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < 4; k++) {
      const c0 = corners[k], c1 = corners[(k + 1) % 4];
      this.quad(P(0, c1[0], c1[1], t), P(0, c0[0], c0[1], t), P(1, c0[0], c0[1], t2), P(1, c1[0], c1[1], t2), [[0, 0], [t, 0], [t, L], [0, L]]);
    }
    this.quad(P(1, 1, -1, t2), P(1, -1, -1, t2), P(1, -1, 1, t2), P(1, 1, 1, t2));
    this.quad(P(0, 1, 1, t), P(0, -1, 1, t), P(0, -1, -1, t), P(0, 1, -1, t));
    return this;
  }
  // vertical (tapered) cylinder, base at y
  cyl(x, y, z, r0, r1, h, seg = 12, caps = 2, smooth = true) {
    const slope = (r0 - r1) / h;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const p = [
        [x + c1 * r0, y, z + s1 * r0], [x + c0 * r0, y, z + s0 * r0],
        [x + c0 * r1, y + h, z + s0 * r1], [x + c1 * r1, y + h, z + s1 * r1],
      ];
      const u0 = a0 * r0, u1 = a1 * r0;
      const uv = [[-u1, y], [-u0, y], [-u0, y + h], [-u1, y + h]];
      if (smooth) {
        const n0 = [c0, slope, s0], n1 = [c1, slope, s1];
        this.squad(p, [n1, n0, n0, n1], uv);
      } else this.quad(p[0], p[1], p[2], p[3], uv);
    }
    for (let cap = 0; cap < 2; cap++) {
      if (!(caps & (cap === 0 ? 2 : 1))) continue;
      const yy = cap === 0 ? y + h : y;
      const rr = cap === 0 ? r1 : r0;
      if (rr <= 0.001) continue;
      const ny = cap === 0 ? 1 : -1;
      const center = this.vert(x, yy, z, 0, ny, 0, x, z);
      const ids = [];
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU;
        ids.push(this.vert(x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr, 0, ny, 0, x + Math.cos(a) * rr, z + Math.sin(a) * rr));
      }
      for (let i = 0; i < seg; i++) {
        if (cap === 0) this.face(center, ids[i + 1], ids[i]);
        else this.face(center, ids[i], ids[i + 1]);
      }
    }
    return this;
  }
  cone(x, y, z, r, h, seg = 12) {
    return this.cyl(x, y, z, r, 0.001, h, seg, 1, true);
  }
  // surface of revolution: profile [[r, y], ...] bottom to top
  lathe(x, z, profile, seg = 16, a0 = 0, a1 = TAU) {
    const n = profile.length;
    const vlen = [0];
    for (let i = 1; i < n; i++) vlen.push(vlen[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
    const rows = [];
    for (let i = 0; i < n; i++) {
      const p = profile[Math.max(0, i - 1)], q = profile[Math.min(n - 1, i + 1)];
      let dr = q[0] - p[0], dy = q[1] - p[1];
      const l = Math.hypot(dr, dy) || 1;
      dr /= l;
      dy /= l;
      const ids = [];
      for (let j = 0; j <= seg; j++) {
        const a = a0 + ((a1 - a0) * j) / seg;
        const c = Math.cos(a), s = Math.sin(a);
        ids.push(this.vert(x + c * profile[i][0], profile[i][1], z + s * profile[i][0], c * dy, -dr, s * dy, -a * Math.max(profile[0][0], 1), vlen[i]));
      }
      rows.push(ids);
    }
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < seg; j++) {
        this.face(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]);
        this.face(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]);
      }
    return this;
  }
  dome(x, y, z, r, h = r, seg = 18, rows = 7) {
    const prof = [];
    for (let i = 0; i <= rows; i++) {
      const a = (i / rows) * Math.PI * 0.5;
      prof.push([Math.max(0.001, Math.cos(a) * r), y + Math.sin(a) * h]);
    }
    return this.lathe(x, z, prof, seg);
  }
  ellipsoid(x, y, z, rx, ry, rz, seg = 10, rows = 7) {
    const grid = [];
    for (let i = 0; i <= rows; i++) {
      const v = -Math.PI / 2 + (i / rows) * Math.PI;
      const row = [];
      for (let j = 0; j <= seg; j++) {
        const u = (j / seg) * TAU;
        const nx = Math.cos(v) * Math.cos(u), ny = Math.sin(v), nz = Math.cos(v) * Math.sin(u);
        row.push(this.vert(x + nx * rx, y + ny * ry, z + nz * rz, nx / rx, ny / ry, nz / rz, u * rx, v * ry));
      }
      grid.push(row);
    }
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < seg; j++) {
        this.face(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1]);
        this.face(grid[i][j], grid[i + 1][j + 1], grid[i][j + 1]);
      }
    return this;
  }
  // tube along points (arrays or Vector3); radius number or fn(t)
  tube(points, radius, seg = 8, caps = false) {
    const P = points.map((p) => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2])));
    const n = P.length;
    const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
    let prevN = null;
    const rows = [], frames = [];
    let len = 0;
    for (let i = 0; i < n; i++) {
      T.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
      if (!prevN) {
        N.set(0, 1, 0);
        if (Math.abs(T.y) > 0.9) N.set(1, 0, 0);
      } else N.copy(prevN);
      B.crossVectors(T, N).normalize();
      N.crossVectors(B, T).normalize();
      prevN = N.clone();
      if (i) len += P[i].distanceTo(P[i - 1]);
      const r = typeof radius === 'function' ? radius(i / (n - 1)) : radius;
      const ids = [];
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * TAU;
        const c = Math.cos(a), s = Math.sin(a);
        const nx = N.x * c + B.x * s, ny = N.y * c + B.y * s, nz = N.z * c + B.z * s;
        ids.push(this.vert(P[i].x + nx * r, P[i].y + ny * r, P[i].z + nz * r, nx, ny, nz, (a * Math.max(r, 0.05)), len));
      }
      rows.push(ids);
      frames.push([N.clone(), B.clone(), r]);
    }
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < seg; j++) {
        this.face(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1]);
        this.face(rows[i][j], rows[i + 1][j + 1], rows[i + 1][j]);
      }
    if (caps) {
      for (const [i, dir] of [[0, -1], [n - 1, 1]]) {
        T.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize().multiplyScalar(dir);
        // the rim is re-emitted with the cap's own normal so discs read flat
        const c = this.vert(P[i].x, P[i].y, P[i].z, T.x, T.y, T.z, 0, 0);
        const [Nf, Bf, r] = frames[i];
        const rim = [];
        for (let j = 0; j <= seg; j++) {
          const a = (j / seg) * TAU;
          const cs = Math.cos(a) * r, sn = Math.sin(a) * r;
          rim.push(this.vert(P[i].x + Nf.x * cs + Bf.x * sn, P[i].y + Nf.y * cs + Bf.y * sn, P[i].z + Nf.z * cs + Bf.z * sn, T.x, T.y, T.z, cs, sn));
        }
        for (let j = 0; j < seg; j++) {
          if (dir > 0) this.face(c, rim[j], rim[j + 1]);
          else this.face(c, rim[j + 1], rim[j]);
        }
      }
    }
    return this;
  }
  // flat polygon at height y (CCW in x/z seen from above is handled)
  poly(pts, y, up = true) {
    const shape = pts.map((p) => new THREE.Vector2(p[0], p[1]));
    const tris = THREE.ShapeUtils.triangulateShape(shape, []);
    const ids = pts.map((p) => this.vert(p[0], y, p[1], 0, up ? 1 : -1, 0, p[0], p[1]));
    for (const t of tris) {
      const a = pts[t[0]], b = pts[t[1]], c = pts[t[2]];
      // counter-clockwise in (x, z) faces -y
      const down = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
      if (down === up) this.face(ids[t[0]], ids[t[2]], ids[t[1]]);
      else this.face(ids[t[0]], ids[t[1]], ids[t[2]]);
    }
    return this;
  }
  // walls around a footprint from y0 to y1. uv: u = perimeter metres, v = height
  walls(pts, y0, y1, smooth = false, topPts = null) {
    const shape = pts.map((p) => new THREE.Vector2(p[0], p[1]));
    const ccw = THREE.ShapeUtils.area(shape) > 0;
    const n = pts.length;
    let u = 0;
    const T = topPts || pts;
    const normalAt = (i) => {
      const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const l = Math.hypot(dx, dz) || 1;
      return ccw ? [dz / l, 0, -dx / l] : [-dz / l, 0, dx / l];
    };
    for (let k = 0; k < n; k++) {
      const i = ccw ? k : (n - k) % n;
      const j = ccw ? (k + 1) % n : (n - k - 1 + n) % n;
      const a = pts[i], b = pts[j];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // outward-facing winding: b → a along the bottom for a CCW footprint
      const p = [[b[0], y0, b[1]], [a[0], y0, a[1]], [T[i][0], y1, T[i][1]], [T[j][0], y1, T[j][1]]];
      const uv = [[u, y0], [u + len, y0], [u + len, y1], [u, y1]];
      if (smooth) {
        const na = normalAt(i), nb = normalAt(j);
        this.squad(p, [nb, na, na, nb], uv);
      } else this.quad(p[0], p[1], p[2], p[3], uv);
      u += len;
    }
    return this;
  }
  prism(pts, y0, y1, capTop = true, capBottom = false) {
    this.walls(pts, y0, y1);
    if (capTop) this.poly(pts, y1, true);
    if (capBottom) this.poly(pts, y0, false);
    return this;
  }
  // gabled roof over w (x) × d (z), ridge along x; eaves at y
  gable(x, y, z, w, d, h, over = 0.35, gableMat = null) {
    const x0 = x - w / 2 - over * 0.6, x1 = x + w / 2 + over * 0.6;
    const z0 = z - d / 2 - over, z1 = z + d / 2 + over;
    const yE = y - (over * h) / (d / 2);
    const slope = Math.hypot(d / 2 + over, h + (y - yE));
    this.quad([x0, yE, z1], [x1, yE, z1], [x1, y + h, z], [x0, y + h, z], [[0, 0], [x1 - x0, 0], [x1 - x0, slope], [0, slope]]);
    this.quad([x1, yE, z0], [x0, yE, z0], [x0, y + h, z], [x1, y + h, z], [[0, 0], [x1 - x0, 0], [x1 - x0, slope], [0, slope]]);
    // undersides
    this.quad([x0, y + h - 0.12, z], [x1, y + h - 0.12, z], [x1, yE - 0.12, z1], [x0, yE - 0.12, z1]);
    this.quad([x1, y + h - 0.12, z], [x0, y + h - 0.12, z], [x0, yE - 0.12, z0], [x1, yE - 0.12, z0]);
    const save = [this.mat, this.r, this.g, this.b, this.p1, this.p2, this.aux];
    if (gableMat) this.set(gableMat[0], gableMat[1]);
    const gx0 = x - w / 2, gx1 = x + w / 2;
    this.tri([gx1, y, z + d / 2], [gx1, y, z - d / 2], [gx1, y + h, z], [z, y], [z + d, y], [z + d / 2, y + h]);
    this.tri([gx0, y, z - d / 2], [gx0, y, z + d / 2], [gx0, y + h, z], [z, y], [z + d, y], [z + d / 2, y + h]);
    [this.mat, this.r, this.g, this.b, this.p1, this.p2, this.aux] = save;
    return this;
  }
  hip(x, y, z, w, d, h, over = 0.4) {
    const x0 = x - w / 2 - over, x1 = x + w / 2 + over, z0 = z - d / 2 - over, z1 = z + d / 2 + over;
    const ridge = Math.max(0, (w - d) / 2);
    const a = [x - ridge, y + h, z], b = [x + ridge, y + h, z];
    this.quad([x0, y, z1], [x1, y, z1], b, a);
    this.quad([x1, y, z0], [x0, y, z0], a, b);
    this.tri([x1, y, z1], [x1, y, z0], b);
    this.tri([x0, y, z0], [x0, y, z1], a);
    this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
    return this;
  }
  // append a THREE geometry (positions/normals) through the current matrix
  geo(g, uvScale = 1) {
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    const ids = [];
    for (let i = 0; i < pos.count; i++)
      ids.push(this.vert(pos.getX(i), pos.getY(i), pos.getZ(i), nor.getX(i), nor.getY(i), nor.getZ(i), uv ? uv.getX(i) * uvScale : 0, uv ? uv.getY(i) * uvScale : 0));
    const ix = g.getIndex();
    if (ix) for (let i = 0; i < ix.count; i += 3) this.face(ids[ix.getX(i)], ids[ix.getX(i + 1)], ids[ix.getX(i + 2)]);
    else for (let i = 0; i < pos.count; i += 3) this.face(ids[i], ids[i + 1], ids[i + 2]);
    return this;
  }

  // produce meshes; materials[family]
  build(materials, group) {
    const out = [];
    for (const b of this.bufs.values()) {
      if (!b.ni) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(b.pos.slice(0, b.n * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(b.nrm.slice(0, b.n * 4), 4, true));
      g.setAttribute('uv', new THREE.BufferAttribute(b.uv.slice(0, b.n * 2), 2));
      g.setAttribute('aColor', new THREE.BufferAttribute(b.col.slice(0, b.n * 4), 4, true));
      g.setAttribute('aMat', new THREE.BufferAttribute(b.mat.slice(0, b.n * 4), 4, false));
      const ix = b.n < 65535 ? new Uint16Array(b.idx.subarray(0, b.ni)) : b.idx.slice(0, b.ni);
      g.setIndex(new THREE.BufferAttribute(ix, 1));
      const box = new THREE.Box3(new THREE.Vector3(...b.min), new THREE.Vector3(...b.max));
      g.boundingBox = box;
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(g, Array.isArray(materials) ? materials[b.fam] : materials);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.userData = { box, layer: b.layer, range: LAYER_RANGE[b.layer], fam: b.fam };
      group.add(mesh);
      out.push(mesh);
    }
    this.bufs.clear();
    this.buf = null;
    return out;
  }
  // a single geometry (for instancing): merge everything written so far
  geometry() {
    const list = [...this.bufs.values()].filter((b) => b.ni);
    let n = 0;
    let ni = 0;
    for (const b of list) {
      n += b.n;
      ni += b.ni;
    }
    const pos = new Float32Array(n * 3);
    const nrm = new Int8Array(n * 4);
    const uv = new Float32Array(n * 2);
    const col = new Uint8Array(n * 4);
    const mat = new Uint8Array(n * 4);
    const idx = n < 65535 ? new Uint16Array(ni) : new Uint32Array(ni);
    let o = 0;
    let oi = 0;
    for (const b of list) {
      pos.set(b.pos.subarray(0, b.n * 3), o * 3);
      nrm.set(b.nrm.subarray(0, b.n * 4), o * 4);
      uv.set(b.uv.subarray(0, b.n * 2), o * 2);
      col.set(b.col.subarray(0, b.n * 4), o * 4);
      mat.set(b.mat.subarray(0, b.n * 4), o * 4);
      for (let i = 0; i < b.ni; i++) idx[oi + i] = b.idx[i] + o;
      o += b.n;
      oi += b.ni;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4, false));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.bufs.clear();
    this.buf = null;
    return g;
  }
}

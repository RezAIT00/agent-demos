// Compact procedural geometry builder. Every vertex carries colour, material id,
// a variant parameter, emission, wind weight and an optional bone id.
import * as THREE from 'three';
import { TAU, clamp } from '../lib/math.js';

export const M = {
  PLAIN: 0, PLASTER: 1, BRICK: 2, MUDBRICK: 3, ROOF_JP: 4, ROOF_TILE: 5, WOOD: 6, ASHLAR: 7, MARBLE: 8, INLAY: 9,
  SANDSTONE: 10, ROCK: 11, ASPHALT: 12, CONCRETE: 13, THATCH: 14, CORRUGATED: 15, FABRIC: 16, COBBLE: 17, BOARDS: 18,
  TURF: 19, CHEVRON: 20, GLASS: 21, TOWER: 22, MOSAIC: 23, CARPET: 24, METAL: 25, GOLD: 26, BARK: 27, ROPE: 28, ICE: 29,
  LANTERN: 30, SIGN: 31, DECAL: 32, PAINT: 33, HIDE: 34, PYRAMID: 35, LAMP: 36, SAIL: 37, SHOJI: 38, STRIPES: 39,
  GARLAND: 40, GRAIN: 41, PITCH: 42, WINDOW: 43, FOLIAGE: 44, WATER: 45, SNOW: 46, EMBER: 47, RUBBER: 48, BALLOON: 49,
};

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();

export const srgb = (hex) => {
  const c = new THREE.Color(hex);       // three converts hex (sRGB) to linear
  return [c.r, c.g, c.b];
};

export class Geo {
  constructor() {
    // vertex data lives in typed arrays that double as they fill
    this.n = 0;
    this.cap = 64;
    this.pos = new Float32Array(192);
    this.nor = new Float32Array(192);
    this.uvs = new Float32Array(128);
    this.col = new Float32Array(192);
    this.mat = new Float32Array(256);
    this.bone = new Uint8Array(64);
    this.idx = [];
    this.m = new THREE.Matrix4();
    this.nm = new THREE.Matrix3();
    this.stack = [];
    this.s = { c: [0.5, 0.5, 0.5], m: M.PLAIN, p: 0, e: 0, w: 0, b: 0 };
    this.hasBone = false;
  }

  get count() {
    return this.n;
  }

  grow(need) {
    let cap = this.cap;
    while (cap < need) cap *= 2;
    const more = (src, size) => {
      const out = new src.constructor(cap * size);
      out.set(src);
      return out;
    };
    this.pos = more(this.pos, 3);
    this.nor = more(this.nor, 3);
    this.uvs = more(this.uvs, 2);
    this.col = more(this.col, 3);
    this.mat = more(this.mat, 4);
    this.bone = more(this.bone, 1);
    this.cap = cap;
  }

  // set the current style (merged over defaults)
  style(s) {
    this.s = { c: [0.5, 0.5, 0.5], m: M.PLAIN, p: 0, e: 0, w: 0, b: 0, ...s };
    if (this.s.b) this.hasBone = true;
    return this;
  }
  with(s, fn) {
    const prev = this.s;
    this.s = { ...prev, ...s };
    if (this.s.b) this.hasBone = true;
    fn();
    this.s = prev;
    return this;
  }

  // run fn inside a translated / rotated / scaled frame
  at(x, y, z, yaw = 0, fn, scale = 1, pitch = 0, roll = 0) {
    this.stack.push(this.m.clone());
    _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ'));
    if (Array.isArray(scale)) _s.set(scale[0], scale[1], scale[2]);
    else _s.set(scale, scale, scale);
    this.m.multiply(_m.compose(_p.set(x, y, z), _q, _s));
    this.nm.getNormalMatrix(this.m);
    fn();
    this.m.copy(this.stack.pop());
    this.nm.getNormalMatrix(this.m);
    return this;
  }

  vert(x, y, z, nx, ny, nz, u = 0, v = 0, wind) {
    const i = this.n;
    if (i === this.cap) this.grow(i + 1);
    const e = this.m.elements, f = this.nm.elements, s = this.s;
    const j = i * 3, k = i * 4, pos = this.pos, nor = this.nor, col = this.col, mat = this.mat;
    pos[j] = e[0] * x + e[4] * y + e[8] * z + e[12];
    pos[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    pos[j + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    const a = f[0] * nx + f[3] * ny + f[6] * nz, b = f[1] * nx + f[4] * ny + f[7] * nz, c = f[2] * nx + f[5] * ny + f[8] * nz;
    const l = Math.sqrt(a * a + b * b + c * c) || 1;
    nor[j] = a / l;
    nor[j + 1] = b / l;
    nor[j + 2] = c / l;
    this.uvs[i * 2] = u;
    this.uvs[i * 2 + 1] = v;
    col[j] = s.c[0];
    col[j + 1] = s.c[1];
    col[j + 2] = s.c[2];
    mat[k] = s.m;
    mat[k + 1] = s.p;
    mat[k + 2] = s.e;
    mat[k + 3] = wind === undefined ? s.w : wind;
    this.bone[i] = s.b;
    this.n = i + 1;
    return i;
  }

  tri(a, b, c) {
    this.idx.push(a, b, c);
  }

  // flat quad p0..p3 counter-clockwise seen from the front; uv in metres by default
  quad(p0, p1, p2, p3, uv) {
    let ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    let bx = p3[0] - p0[0], by = p3[1] - p0[1], bz = p3[2] - p0[2];
    const w = Math.sqrt(ax * ax + ay * ay + az * az), h = Math.sqrt(bx * bx + by * by + bz * bz);
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    if (nx * nx + ny * ny + nz * nz < 1e-12) {
      // two corners coincide: Newell's method still finds the plane (a zero normal would shade as NaN)
      nx = ny = nz = 0;
      const ring = [p0, p1, p2, p3];
      for (let i = 0; i < 4; i++) {
        const c = ring[i], d = ring[(i + 1) % 4];
        nx += (c[1] - d[1]) * (c[2] + d[2]);
        ny += (c[2] - d[2]) * (c[0] + d[0]);
        nz += (c[0] - d[0]) * (c[1] + d[1]);
      }
    }
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const i0 = this.vert(p0[0], p0[1], p0[2], nx, ny, nz, uv ? uv[0][0] : 0, uv ? uv[0][1] : 0);
    const i1 = this.vert(p1[0], p1[1], p1[2], nx, ny, nz, uv ? uv[1][0] : w, uv ? uv[1][1] : 0);
    const i2 = this.vert(p2[0], p2[1], p2[2], nx, ny, nz, uv ? uv[2][0] : w, uv ? uv[2][1] : h);
    const i3 = this.vert(p3[0], p3[1], p3[2], nx, ny, nz, uv ? uv[3][0] : 0, uv ? uv[3][1] : h);
    this.idx.push(i0, i1, i2, i0, i2, i3);
    return this;
  }

  triangle(p0, p1, p2, uv) {
    _a.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    _b.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]);
    _c.crossVectors(_a, _b).normalize();
    const nx = _c.x, ny = _c.y, nz = _c.z;
    const t = uv || [[0, 0], [Math.hypot(...[0, 1, 2].map((k) => p1[k] - p0[k])), 0], [0, Math.hypot(...[0, 1, 2].map((k) => p2[k] - p0[k]))]];
    const i0 = this.vert(p0[0], p0[1], p0[2], nx, ny, nz, t[0][0], t[0][1]);
    const i1 = this.vert(p1[0], p1[1], p1[2], nx, ny, nz, t[1][0], t[1][1]);
    const i2 = this.vert(p2[0], p2[1], p2[2], nx, ny, nz, t[2][0], t[2][1]);
    this.idx.push(i0, i1, i2);
    return this;
  }

  // box centred at (x, y, z) with y at its BASE; faces: subset of 'xXyYzZ' to skip
  box(x, y, z, w, h, d, skip = '') {
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
    if (!skip.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    if (!skip.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (!skip.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (!skip.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!skip.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (!skip.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }

  // chamfered box (soft edges catch the light on close-ups)
  rbox(x, y, z, w, h, d, r = 0.05) {
    r = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
    const profile = [
      [y, r], [y + r, 0], [y + h - r, 0], [y + h, r],
    ];
    const ring = (inset) => {
      // the corner chamfer never eats a whole edge, so no ring point doubles up or crosses over
      const hw = w / 2 - inset, hd = d / 2 - inset, c = Math.min(r, hw * 0.9, hd * 0.9);
      return [[x - hw + c, z + hd], [x + hw - c, z + hd], [x + hw, z + hd - c], [x + hw, z - hd + c], [x + hw - c, z - hd], [x - hw + c, z - hd], [x - hw, z - hd + c], [x - hw, z + hd - c]];
    };
    const rings = profile.map(([yy, inset]) => ring(inset).map(([px, pz]) => [px, yy, pz]));
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[i], b = rings[i + 1];
      for (let k = 0; k < 8; k++) {
        const k2 = (k + 1) % 8;
        this.quad(a[k], a[k2], b[k2], b[k]);
      }
    }
    const top = rings[rings.length - 1], bot = rings[0];
    this.polygon(top.map((p) => p), false);
    this.polygon(bot.slice().reverse(), false);
    return this;
  }

  // planar convex polygon (3D points, CCW from the front)
  polygon(pts, flip = false) {
    const p = flip ? pts.slice().reverse() : pts;
    _a.set(p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]);
    _b.set(p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]);
    _c.crossVectors(_a, _b);
    for (let k = 3; _c.lengthSq() < 1e-10 && k < p.length; k++) {
      _b.set(p[k][0] - p[0][0], p[k][1] - p[0][1], p[k][2] - p[0][2]);
      _c.crossVectors(_a, _b);
    }
    _c.normalize();
    const nx = _c.x, ny = _c.y, nz = _c.z;
    const horiz = Math.abs(ny) > 0.7;
    const ids = p.map((q) => this.vert(q[0], q[1], q[2], nx, ny, nz, horiz ? q[0] : q[0] + q[2], horiz ? q[2] : q[1]));
    for (let i = 1; i < p.length - 1; i++) this.idx.push(ids[0], ids[i], ids[i + 1]);
    return this;
  }

  // surface of revolution about +y; profile = [[radius, height], ...] bottom to top
  lathe(x, y, z, profile, seg = 24, { a0 = 0, a1 = TAU, squash = 1, smooth = true, uScale = null } = {}) {
    const n = profile.length;
    const maxR = Math.max(...profile.map((p) => p[0]));
    const circ = (uScale ?? maxR) * (a1 - a0);
    let vAcc = 0;
    const vs = [0];
    for (let i = 1; i < n; i++) {
      vAcc += Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]);
      vs.push(vAcc);
    }
    for (let i = 0; i < n - 1; i++) {
      const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
      // face normal in the (r, y) plane
      const dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1;
      const fnr = dy / l, fny = -dr / l;
      let n0r = fnr, n0y = fny, n1r = fnr, n1y = fny;
      if (smooth) {
        if (i > 0) {
          const [rp, yp] = profile[i - 1];
          const ddr = r0 - rp, ddy = y0 - yp, ll = Math.hypot(ddr, ddy) || 1;
          const cr = ddy / ll, cy = -ddr / ll;
          if (cr * fnr + cy * fny > 0.6) { n0r = (fnr + cr) / 2; n0y = (fny + cy) / 2; }
        }
        if (i < n - 2) {
          const [rq, yq] = profile[i + 2];
          const ddr = rq - r1, ddy = yq - y1, ll = Math.hypot(ddr, ddy) || 1;
          const cr = ddy / ll, cy = -ddr / ll;
          if (cr * fnr + cy * fny > 0.6) { n1r = (fnr + cr) / 2; n1y = (fny + cy) / 2; }
        }
      }
      const base = this.count;
      for (let k = 0; k <= seg; k++) {
        const t = k / seg, a = a0 + (a1 - a0) * t;
        const c = Math.cos(a), s = Math.sin(a);
        this.vert(x + c * r0, y + y0, z - s * r0 * squash, c * n0r, n0y, -s * n0r / squash, t * circ, vs[i]);
        this.vert(x + c * r1, y + y1, z - s * r1 * squash, c * n1r, n1y, -s * n1r / squash, t * circ, vs[i + 1]);
      }
      for (let k = 0; k < seg; k++) {
        const a = base + k * 2, b = a + 2, c = a + 1, d = a + 3;
        if (r1 > 1e-5) this.idx.push(a, d, c);
        if (r0 > 1e-5) this.idx.push(a, b, d);
      }
    }
    return this;
  }

  cylinder(x, y, z, r0, r1, h, seg = 12, caps = true) {
    this.lathe(x, y, z, [[r0, 0], [r1, h]], seg, { smooth: false });
    if (caps) {
      const ring = (r, yy) => {
        const pts = [];
        for (let k = 0; k < seg; k++) {
          const a = (k / seg) * TAU;
          pts.push([x + Math.cos(a) * r, yy, z - Math.sin(a) * r]);
        }
        return pts;
      };
      if (r1 > 1e-4) this.polygon(ring(r1, y + h));
      if (r0 > 1e-4) this.polygon(ring(r0, y).reverse());
    }
    return this;
  }

  sphere(x, y, z, rx, ry = rx, rz = rx, seg = 12, rings = 8, phiMin = -Math.PI / 2, phiMax = Math.PI / 2) {
    const base = this.count;
    for (let j = 0; j <= rings; j++) {
      const phi = phiMin + ((phiMax - phiMin) * j) / rings;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU;
        const cx = Math.cos(a) * cp, cz = -Math.sin(a) * cp;
        this.vert(x + cx * rx, y + sp * ry, z + cz * rz, cx / rx, sp / ry, cz / rz, (i / seg) * TAU * rx, phi * ry);
      }
    }
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < seg; i++) {
        const a = base + j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
        this.idx.push(a, b, d, a, d, c);
      }
    }
    return this;
  }

  // loft through cross-section rings (arrays of [x,y,z], all the same length)
  loft(rings, { closed = true, caps = true, smooth = true, flip = false } = {}) {
    const n = rings[0].length, m = rings.length;
    const P = (i, k) => rings[i][((k % n) + n) % n];
    const normals = [];
    for (let i = 0; i < m; i++) {
      normals.push([]);
      for (let k = 0; k < n; k++) {
        const a = P(i, closed ? k - 1 : Math.max(0, k - 1)), b = P(i, closed ? k + 1 : Math.min(n - 1, k + 1));
        const c = P(Math.max(0, i - 1), k), d = P(Math.min(m - 1, i + 1), k);
        _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        _b.set(d[0] - c[0], d[1] - c[1], d[2] - c[2]);
        _c.crossVectors(_a, _b);
        if (_c.lengthSq() < 1e-14) _c.set(0, 1, 0);
        _c.normalize();
        if (flip) _c.negate();
        normals[i].push([_c.x, _c.y, _c.z]);
      }
    }
    if (smooth) {
      const base = this.count;
      const cols = closed ? n + 1 : n;
      let v = 0;
      for (let i = 0; i < m; i++) {
        if (i > 0) v += Math.hypot(rings[i][0][0] - rings[i - 1][0][0], rings[i][0][1] - rings[i - 1][0][1], rings[i][0][2] - rings[i - 1][0][2]);
        let u = 0;
        for (let k = 0; k < cols; k++) {
          const q = P(i, k), nn = normals[i][k % n];
          if (k > 0) { const r = P(i, k - 1); u += Math.hypot(q[0] - r[0], q[1] - r[1], q[2] - r[2]); }
          this.vert(q[0], q[1], q[2], nn[0], nn[1], nn[2], u, v);
        }
      }
      for (let i = 0; i < m - 1; i++) {
        for (let k = 0; k < cols - 1; k++) {
          const a = base + i * cols + k, b = a + 1, c = a + cols, d = c + 1;
          if (flip) this.idx.push(a, c, b, b, c, d);
          else this.idx.push(a, b, c, b, d, c);
        }
      }
    } else {
      for (let i = 0; i < m - 1; i++) {
        for (let k = 0; k < (closed ? n : n - 1); k++) {
          if (flip) this.quad(P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1));
          else this.quad(P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k));
        }
      }
    }
    if (caps) {
      this.polygon(rings[0].slice(), !flip);
      this.polygon(rings[m - 1].slice(), flip);
    }
    return this;
  }

  // tube along points with per-point radii; elliptical via [rx, ry] radii
  tube(pts, radii, sides = 8, { caps = true, up = [0, 1, 0] } = {}) {
    const R = Array.isArray(radii) ? radii : pts.map(() => radii);
    const U = new THREE.Vector3(...up);
    const rings = [];
    const dir = new THREE.Vector3(), side = new THREE.Vector3(), top = new THREE.Vector3();
    const lastDir = new THREE.Vector3(), lastSide = new THREE.Vector3();
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      side.crossVectors(dir, U);
      // close to the up axis the cross product is unstable: carry the previous ring's frame on
      if (side.lengthSq() < 0.01) {
        if (i > 0) side.copy(lastSide).addScaledVector(dir, -lastSide.dot(dir));
        if (i === 0 || side.lengthSq() < 1e-6) side.crossVectors(dir, _a.set(1, 0, 0));
      }
      side.normalize();
      // a frame that jumps half a turn while the path barely bends would pinch the tube shut
      if (i > 0 && side.dot(lastSide) < 0 && dir.dot(lastDir) > 0.5) side.negate();
      lastDir.copy(dir);
      lastSide.copy(side);
      top.crossVectors(side, dir).normalize();
      const rr = R[Math.min(i, R.length - 1)];
      const rx = Array.isArray(rr) ? rr[0] : rr, ry = Array.isArray(rr) ? rr[1] : rr;
      const ring = [];
      for (let k = 0; k < sides; k++) {
        const ang = (k / sides) * TAU;
        const cx = Math.cos(ang) * rx, cy = Math.sin(ang) * ry;
        ring.push([pts[i][0] + side.x * cx + top.x * cy, pts[i][1] + side.y * cx + top.y * cy, pts[i][2] + side.z * cx + top.z * cy]);
      }
      rings.push(ring);
    }
    return this.loft(rings, { closed: true, caps, smooth: true, flip: true });
  }

  // vertical prism over a convex ground polygon [[x,z]] (counter-clockwise seen from above)
  prism(poly, y0, y1, { top = true, bottom = false, sides = true } = {}) {
    // ensure orientation: positive area in (x, -z)
    let area = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      area += a[0] * -b[1] - b[0] * -a[1];
    }
    const p = area < 0 ? poly.slice().reverse() : poly;
    if (sides) {
      let u = 0;
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [[u, y0], [u + len, y0], [u + len, y1], [u, y1]]);
        u += len;
      }
    }
    if (top) this.polygon(p.map((q) => [q[0], y1, q[1]]));
    if (bottom) this.polygon(p.map((q) => [q[0], y0, q[1]]).reverse());
    return this;
  }

  // thin double-sided card (leaves, banners, sails)
  card(p0, p1, p2, p3, uv) {
    this.quad(p0, p1, p2, p3, uv);
    const u = uv || null;
    this.quad(p1, p0, p3, p2, u ? [u[1], u[0], u[3], u[2]] : null);
    return this;
  }

  // append a three.js BufferGeometry with an optional matrix
  mesh(geometry, matrix) {
    const p = geometry.attributes.position, n = geometry.attributes.normal, uv = geometry.attributes.uv;
    const base = this.count;
    const mm = matrix || new THREE.Matrix4();
    const nm = new THREE.Matrix3().getNormalMatrix(mm);
    const v = new THREE.Vector3(), nv = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mm);
      nv.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      this.vert(v.x, v.y, v.z, nv.x, nv.y, nv.z, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    if (geometry.index) for (let i = 0; i < geometry.index.count; i++) this.idx.push(base + geometry.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    return this;
  }

  // append another builder's contents under the current frame
  add(other) {
    const base = this.n, m = other.n;
    if (base + m > this.cap) this.grow(base + m);
    const e = this.m.elements, f = this.nm.elements;
    const P = other.pos, N = other.nor;
    for (let i = 0; i < m; i++) {
      const j = i * 3, o = (base + i) * 3;
      const x = P[j], y = P[j + 1], z = P[j + 2];
      this.pos[o] = e[0] * x + e[4] * y + e[8] * z + e[12];
      this.pos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      this.pos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const nx = N[j], ny = N[j + 1], nz = N[j + 2];
      const a = f[0] * nx + f[3] * ny + f[6] * nz, b = f[1] * nx + f[4] * ny + f[7] * nz, c = f[2] * nx + f[5] * ny + f[8] * nz;
      const l = Math.sqrt(a * a + b * b + c * c) || 1;
      this.nor[o] = a / l;
      this.nor[o + 1] = b / l;
      this.nor[o + 2] = c / l;
    }
    this.uvs.set(other.uvs.subarray(0, m * 2), base * 2);
    this.col.set(other.col.subarray(0, m * 3), base * 3);
    this.mat.set(other.mat.subarray(0, m * 4), base * 4);
    this.bone.set(other.bone.subarray(0, m), base);
    this.n = base + m;
    for (let i = 0; i < other.idx.length; i++) this.idx.push(base + other.idx[i]);
    if (other.hasBone) this.hasBone = true;
    return this;
  }

  build({ bones = this.hasBone } = {}) {
    const n = this.count;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    const nor = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) {
      nor[i * 4] = Math.round(clamp(this.nor[i * 3], -1, 1) * 127);
      nor[i * 4 + 1] = Math.round(clamp(this.nor[i * 3 + 1], -1, 1) * 127);
      nor[i * 4 + 2] = Math.round(clamp(this.nor[i * 3 + 2], -1, 1) * 127);
    }
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uvs.slice(0, n * 2), 2));
    const col = new Uint8Array(n * 4);
    const mat = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      // square-root encoding keeps precision in the darks
      col[i * 4] = Math.round(Math.sqrt(clamp(this.col[i * 3], 0, 1)) * 255);
      col[i * 4 + 1] = Math.round(Math.sqrt(clamp(this.col[i * 3 + 1], 0, 1)) * 255);
      col[i * 4 + 2] = Math.round(Math.sqrt(clamp(this.col[i * 3 + 2], 0, 1)) * 255);
      col[i * 4 + 3] = Math.round(this.bone[i]);
      mat[i * 4] = this.mat[i * 4];
      mat[i * 4 + 1] = Math.round(clamp(this.mat[i * 4 + 1], 0, 1) * 255);
      mat[i * 4 + 2] = Math.round(clamp(this.mat[i * 4 + 2], 0, 1) * 255);
      mat[i * 4 + 3] = Math.round(clamp(this.mat[i * 4 + 3], 0, 1) * 255);
    }
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 4, false));
    g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4, false));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

// ---------------------------------------------------------------------------
// Geometry builder: everything is modelled here, in code.
// ---------------------------------------------------------------------------
const M = {
  PAINT: 0, ASHLAR: 1, BRICK: 2, PLASTER: 3, SLATE: 4, TILE: 5, TIMBER: 6, BRASS: 7, AGED: 8,
  BLUED: 9, STEEL: 10, LEAD: 11, WALNUT: 12, VERDIGRIS: 13, COBBLE: 14, FLAG: 15, GRASS: 16,
  CLOTH: 17, GLASS: 18, EMIT: 19, F_STONE: 20, F_PLASTER: 21, F_GLASS: 22, F_BRICK: 23,
  BARK: 24, LEAF: 25, WATER: 26, CLOCK: 27, SIGN: 28, BEDROCK: 29, ENGRAVED: 30, GEAR: 31, SCREW: 32,
};

class GB {
  constructor() {
    this.cap = 2048; this.n = 0;
    this.pos = new Float32Array(this.cap * 3);
    this.nor = new Int8Array(this.cap * 4);
    this.uv = new Float32Array(this.cap * 2);
    this.col = new Uint8Array(this.cap * 4);
    this.mat = new Float32Array(this.cap * 4);
    this.face = new Float32Array(this.cap * 4);
    this.icap = 4096; this.ni = 0; this.idx = new Uint32Array(this.icap);
    this.c = [1, 1, 1]; this.m = [0, 0, 0, 0]; this.f = [0, 0, 0, 0];
  }
  // current material state
  set(matId, color = [1, 1, 1], idx = 0, seed = 0, w = 0) {
    this.c = color; this.m = [matId, idx, seed, w]; this.f = [0, 0, 0, 0]; return this;
  }
  setFace(a = 0, b = 0, c = 0, d = 0) { this.f = [a, b, c, d]; return this; }
  _grow() {
    const nc = this.cap * 2;
    const g = (a, k, T) => { const b = new T(nc * k); b.set(a); return b; };
    this.pos = g(this.pos, 3, Float32Array); this.nor = g(this.nor, 4, Int8Array);
    this.uv = g(this.uv, 2, Float32Array); this.col = g(this.col, 4, Uint8Array);
    this.mat = g(this.mat, 4, Float32Array); this.face = g(this.face, 4, Float32Array);
    this.cap = nc;
  }
  v(px, py, pz, nx, ny, nz, u, v) {
    if (this.n >= this.cap) this._grow();
    const i = this.n++;
    this.pos[i * 3] = px; this.pos[i * 3 + 1] = py; this.pos[i * 3 + 2] = pz;
    this.nor[i * 4] = nx * 127; this.nor[i * 4 + 1] = ny * 127; this.nor[i * 4 + 2] = nz * 127;
    this.uv[i * 2] = u; this.uv[i * 2 + 1] = v;
    this.col[i * 4] = Math.min(255, this.c[0] * 255); this.col[i * 4 + 1] = Math.min(255, this.c[1] * 255);
    this.col[i * 4 + 2] = Math.min(255, this.c[2] * 255); this.col[i * 4 + 3] = 255;
    this.mat.set(this.m, i * 4); this.face.set(this.f, i * 4);
    return i;
  }
  tri(a, b, c) {
    if (this.ni + 3 > this.icap) { this.icap *= 2; const t = new Uint32Array(this.icap); t.set(this.idx); this.idx = t; }
    this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c;
  }
  quadI(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }

  // world-space quad, counter-clockwise; uv = [[u,v]x4]
  quad(p0, p1, p2, p3, uv, nrm) {
    let n = nrm;
    if (!n) {
      const ax = p2[0] - p0[0], ay = p2[1] - p0[1], az = p2[2] - p0[2];
      const bx = p3[0] - p1[0], by = p3[1] - p1[1], bz = p3[2] - p1[2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
      const l = Math.hypot(x, y, z) || 1; n = [x / l, y / l, z / l];
    }
    const P = [p0, p1, p2, p3];
    const ids = P.map((p, k) => this.v(p[0], p[1], p[2], n[0], n[1], n[2], uv ? uv[k][0] : 0, uv ? uv[k][1] : 0));
    this.quadI(ids[0], ids[1], ids[2], ids[3]);
  }
  triP(p0, p1, p2, uv) {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
    const l = Math.hypot(x, y, z) || 1;
    const ids = [p0, p1, p2].map((p, k) => this.v(p[0], p[1], p[2], x / l, y / l, z / l, uv ? uv[k][0] : 0, uv ? uv[k][1] : 0));
    this.tri(ids[0], ids[1], ids[2]);
  }

  // ---- primitives in a local frame ----
  // box centred (cx,cy,cz) size (sx,sy,sz). uv in metres; opts.skip e.g. 'b' (bottom)
  box(F, cx, cy, cz, sx, sy, sz, opts = {}) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    const P = (x, y, z) => F.p(x, y, z);
    const sk = opts.skip || '';
    const v0 = opts.v0 !== undefined ? opts.v0 : 0;
    const q = (a, b, c, d, w, h, vb) => this.quad(a, b, c, d, [[0, vb], [w, vb], [w, vb + h], [0, vb + h]]);
    if (!sk.includes('f')) q(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), sx, sy, v0);
    if (!sk.includes('k')) q(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), sx, sy, v0);
    if (!sk.includes('r')) q(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), sz, sy, v0);
    if (!sk.includes('l')) q(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), sz, sy, v0);
    if (!sk.includes('t')) q(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), sx, sz, 0);
    if (!sk.includes('b')) q(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), sx, sz, 0);
  }
  // tapered n-gon prism around the local y axis
  prism(F, cx, cz, y0, y1, r0, r1, n, opts = {}) {
    const rot = opts.rot !== undefined ? opts.rot : PI / n;
    const smoothN = !!opts.smooth;
    const h = y1 - y0, slope = (r0 - r1) / (h || 1);
    for (let i = 0; i < n; i++) {
      const a0 = rot + i / n * TAU, a1 = rot + (i + 1) / n * TAU;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const p0 = F.p(cx + r0 * s0, y0, cz + r0 * c0), p1 = F.p(cx + r0 * s1, y0, cz + r0 * c1);
      const p2 = F.p(cx + r1 * s1, y1, cz + r1 * c1), p3 = F.p(cx + r1 * s0, y1, cz + r1 * c0);
      const u0 = i / n * TAU * r0, u1 = (i + 1) / n * TAU * r0;
      const nm = a => { const l = Math.hypot(1, slope); return F.n(Math.sin(a) / l, slope / l, Math.cos(a) / l); };
      const na = smoothN ? nm(a0) : nm((a0 + a1) / 2), nb = smoothN ? nm(a1) : na;
      const v0 = opts.v0 || 0;
      const i0 = this.v(p0[0], p0[1], p0[2], na[0], na[1], na[2], u0, v0);
      const i1 = this.v(p1[0], p1[1], p1[2], nb[0], nb[1], nb[2], u1, v0);
      const i2 = this.v(p2[0], p2[1], p2[2], nb[0], nb[1], nb[2], u1, v0 + h);
      const i3 = this.v(p3[0], p3[1], p3[2], na[0], na[1], na[2], u0, v0 + h);
      this.quadI(i0, i1, i2, i3);
      if (opts.top && r1 > 0.001) this.triP(F.p(cx, y1, cz), p3, p2, [[0, 0], [r1, 0], [0, r1]]);
      if (opts.bottom && r0 > 0.001) this.triP(F.p(cx, y0, cz), p1, p0, [[0, 0], [r0, 0], [0, r0]]);
    }
  }
  // surface of revolution about the local y axis; profile [[r,y],...] bottom to top
  lathe(F, cx, cz, profile, n, opts = {}) {
    let len = 0;
    for (let k = 0; k < profile.length - 1; k++) {
      const [r0, y0] = profile[k], [r1, y1] = profile[k + 1];
      const dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1;
      const nr = dy / l, ny = -dr / l;
      const rows = [];
      for (let i = 0; i <= n; i++) {
        const a = (opts.a0 || 0) + i / n * (opts.arc || TAU);
        const s = Math.sin(a), c = Math.cos(a);
        const nn = F.n(s * nr, ny, c * nr);
        const p0 = F.p(cx + r0 * s, y0, cz + r0 * c), p1 = F.p(cx + r1 * s, y1, cz + r1 * c);
        const u = a * Math.max(r0, r1);
        rows.push([this.v(p0[0], p0[1], p0[2], nn[0], nn[1], nn[2], u, len),
                   this.v(p1[0], p1[1], p1[2], nn[0], nn[1], nn[2], u, len + l)]);
      }
      for (let i = 0; i < n; i++) this.quadI(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]);
      len += l;
    }
  }
  sphere(F, cx, cy, cz, r, n = 8, m = 5, sy = 1) {
    const prof = [];
    for (let j = 0; j <= m; j++) { const a = -PI / 2 + j / m * PI; prof.push([Math.cos(a) * r, cy + Math.sin(a) * r * sy]); }
    this.lathe(F, cx, cz, prof, n);
  }
  // beam between two local points with square section
  beam(F, a, b, t) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...d) || 1; d[0] /= l; d[1] /= l; d[2] /= l;
    let up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const e1 = norm3(cross3(up, d)), e2 = cross3(d, e1);
    const h = t / 2;
    const c = (p, s, q) => F.p(p[0] + e1[0] * s * h + e2[0] * q * h, p[1] + e1[1] * s * h + e2[1] * q * h, p[2] + e1[2] * s * h + e2[2] * q * h);
    const ring = p => [c(p, -1, -1), c(p, 1, -1), c(p, 1, 1), c(p, -1, 1)];
    const A = ring(a), B = ring(b);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.quad(A[i], A[j], B[j], B[i], [[0, 0], [t, 0], [t, l], [0, l]]);
    }
  }
  // append a three.js geometry through a Matrix4
  addThree(geo, matrix, uvScale = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const a = V3(), b = V3();
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i).applyMatrix4(matrix);
      b.fromBufferAttribute(nn, i).applyMatrix3(nm).normalize();
      const id = this.v(a.x, a.y, a.z, b.x, b.y, b.z, uv ? uv.getX(i) * uvScale : 0, uv ? uv.getY(i) * uvScale : 0);
      if (i % 3 === 2) this.tri(id - 2, id - 1, id);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    const n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col.slice(0, n * 4), 4, true));
    // half floats: ids stay exact integers and the vertex shrinks from 60 to 44 bytes
    const half = a => { const o = new Uint16Array(n * 4); for (let i = 0; i < n * 4; i++) o[i] = THREE.DataUtils.toHalfFloat(a[i]); return o; };
    g.setAttribute('aMat', new THREE.Float16BufferAttribute(half(this.mat), 4));
    g.setAttribute('aFace', new THREE.Float16BufferAttribute(half(this.face), 4));
    g.setIndex(new THREE.BufferAttribute(this.idx.slice(0, this.ni), 1));
    g.computeBoundingSphere();
    return g;
  }
  get triangles() { return this.ni / 3; }
}
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// A frame: origin plus orthonormal axes.
class Frame {
  constructor(o, x = [1, 0, 0], y = [0, 1, 0], z = [0, 0, 1]) { this.o = o; this.x = x; this.y = y; this.z = z; }
  p(a, b, c) {
    const { o, x, y, z } = this;
    return [o[0] + x[0] * a + y[0] * b + z[0] * c, o[1] + x[1] * a + y[1] * b + z[1] * c, o[2] + x[2] * a + y[2] * b + z[2] * c];
  }
  n(a, b, c) {
    const { x, y, z } = this;
    return [x[0] * a + y[0] * b + z[0] * c, x[1] * a + y[1] * b + z[1] * c, x[2] * a + y[2] * b + z[2] * c];
  }
  // child frame at local point, optionally yawed about local y
  sub(a, b, c, yaw = 0) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const nx = this.n(cs, 0, -sn), nz = this.n(sn, 0, cs);
    return new Frame(this.p(a, b, c), nx, this.y, nz);
  }
}
const WORLD = new Frame([0, 0, 0]);
// frame standing on the cylinder: x = axis, y = outward, z = against rotation
function cylFrame(x, phi, h = 0, yaw = 0) {
  const c = Math.cos(phi), s = Math.sin(phi), r = R_CYL + h;
  const f = new Frame([x, r * c, -r * s], [1, 0, 0], [0, c, -s], [0, s, c]);
  return yaw ? f.sub(0, 0, 0, yaw) : f;
}

// curved strip hugging the cylinder between x0..x1 and phi0..phi1 at height h
function cylStrip(gb, x0, x1, phi0, phi1, h, opts = {}) {
  const n = Math.max(1, Math.ceil((phi1 - phi0) / (opts.step || 0.03)));
  const r = R_CYL + h;
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const ph = phi0 + (phi1 - phi0) * i / n;
    const c = Math.cos(ph), s = Math.sin(ph);
    const v = opts.swapUV ? 0 : ph * R_CYL;
    const a = opts.swapUV ? gb.v(x0, r * c, -r * s, 0, c, -s, ph * R_CYL, x0) : gb.v(x0, r * c, -r * s, 0, c, -s, x0, v);
    const b = opts.swapUV ? gb.v(x1, r * c, -r * s, 0, c, -s, ph * R_CYL, x1) : gb.v(x1, r * c, -r * s, 0, c, -s, x1, v);
    if (prev) gb.quadI(prev[0], prev[1], b, a);
    prev = [a, b];
  }
}
// vertical (radial) wall at constant x, facing +x (dir=1) or -x
function cylWallX(gb, x, phi0, phi1, h0, h1, dir) {
  const n = Math.max(1, Math.ceil((phi1 - phi0) / 0.03));
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const ph = phi0 + (phi1 - phi0) * i / n;
    const c = Math.cos(ph), s = Math.sin(ph);
    const a = gb.v(x, (R_CYL + h0) * c, -(R_CYL + h0) * s, dir, 0, 0, ph * R_CYL, h0);
    const b = gb.v(x, (R_CYL + h1) * c, -(R_CYL + h1) * s, dir, 0, 0, ph * R_CYL, h1);
    if (prev) { if (dir > 0) gb.quadI(prev[0], a, b, prev[1]); else gb.quadI(prev[0], prev[1], b, a); }
    prev = [a, b];
  }
}

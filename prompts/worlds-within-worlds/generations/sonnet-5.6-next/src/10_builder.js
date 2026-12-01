/* =====================================================================
   MeshBuilder: merges thousands of procedural primitives into a few
   vertex-coloured buffers (position, normal, colour, surface-id, uv in
   world units, emissive strength, and optional limb-animation data).
   ===================================================================== */
const M = {
  PLAIN: 0, BRICK: 1, STONE: 2, TILES: 3, THATCH: 4, WOOD: 5, CURTAIN: 6, WINDOW: 7, METAL: 8,
  GRASS: 9, COBBLE: 10, ASPHALT: 11, ROCK: 12, HIDE: 13, CRYSTAL: 14, GLOW: 15, PANEL: 16,
  FOLIAGE: 17, SNOW: 18, DIRT: 19, MARBLE: 20, BRASS: 21, CITYFLOOR: 22, FIELD: 23, GLOSS: 24,
  DARKGLASS: 25, FACADE: 26, BRICKWIN: 27, WATER: 28, SOLAR: 29, FUR: 30, CLOTH: 31
};

class MB {
  constructor(anim = false) {
    this.P = []; this.N = []; this.C = []; this.U = []; this.Mt = []; this.E = []; this.I = [];
    this.anim = anim; if (anim) { this.PA = []; this.PV = []; this.SL = []; }
    this.m = new THREE.Matrix4(); this.nm = new THREE.Matrix3(); this.stack = [];
    this._c = new THREE.Color(1, 1, 1); this._mt = 0; this._e = 0;
    this._part = 0; this._pivot = [0, 0, 0]; this._slot = 0;
    this._tv = new THREE.Vector3(); this._tn = new THREE.Vector3(); this._tm = new THREE.Matrix4();
    this.n = 0;
  }
  /* state */
  col(c) { if (c && c.isColor) this._c.copy(c); else this._c.set(c); return this; }
  mat(m) { this._mt = m; return this; }
  emit(e) { this._e = e; return this; }
  set(c, m = this._mt, e = 0) { this.col(c); this._mt = m; this._e = e; return this; }
  part(id, x = 0, y = 0, z = 0) {
    this._part = id;
    const p = this._tv.set(x, y, z).applyMatrix4(this.m); this._pivot = [p.x, p.y, p.z]; return this;
  }
  slot(s) { this._slot = s; return this; }
  /* transform stack */
  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.m.copy(this.stack.pop()); this._upd(); return this; }
  _upd() { this.nm.getNormalMatrix(this.m); }
  at(x, y, z) { this.m.multiply(this._tm.makeTranslation(x, y, z)); this._upd(); return this; }
  rx(a) { this.m.multiply(this._tm.makeRotationX(a)); this._upd(); return this; }
  ry(a) { this.m.multiply(this._tm.makeRotationY(a)); this._upd(); return this; }
  rz(a) { this.m.multiply(this._tm.makeRotationZ(a)); this._upd(); return this; }
  sc(x, y = x, z = x) { this.m.multiply(this._tm.makeScale(x, y, z)); this._upd(); return this; }
  reset() { this.m.identity(); this._upd(); this.stack.length = 0; return this; }
  applyM(mm) { this.m.multiply(mm); this._upd(); return this; }
  /* raw vertex */
  v(x, y, z, nx, ny, nz, u, w) {
    const p = this._tv.set(x, y, z).applyMatrix4(this.m);
    const n = this._tn.set(nx, ny, nz).applyMatrix3(this.nm).normalize();
    this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z);
    this.C.push(this._c.r, this._c.g, this._c.b); this.U.push(u, w);
    this.Mt.push(this._mt); this.E.push(this._e);
    if (this.anim) { this.PA.push(this._part); this.PV.push(this._pivot[0], this._pivot[1], this._pivot[2]); this.SL.push(this._slot); }
    return this.n++;
  }
  tri3(a, b, c) { this.I.push(a, b, c); }
  /* flat triangle / quad from points (CCW seen from front) */
  tri(a, b, c, uva, uvb, uvc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const lu = Math.hypot(ux, uy, uz);
    const i0 = this.v(a[0], a[1], a[2], nx, ny, nz, uva ? uva[0] : 0, uva ? uva[1] : 0);
    const i1 = this.v(b[0], b[1], b[2], nx, ny, nz, uvb ? uvb[0] : lu, uvb ? uvb[1] : 0);
    const i2 = this.v(c[0], c[1], c[2], nx, ny, nz, uvc ? uvc[0] : lu * 0.5, uvc ? uvc[1] : Math.hypot(vx, vy, vz));
    this.tri3(i0, i1, i2); return this;
  }
  quad(a, b, c, d, uvs) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2];
    const vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const U = uvs || [[0, 0], [w, 0], [w, h], [0, h]];
    const i0 = this.v(a[0], a[1], a[2], nx, ny, nz, U[0][0], U[0][1]);
    const i1 = this.v(b[0], b[1], b[2], nx, ny, nz, U[1][0], U[1][1]);
    const i2 = this.v(c[0], c[1], c[2], nx, ny, nz, U[2][0], U[2][1]);
    const i3 = this.v(d[0], d[1], d[2], nx, ny, nz, U[3][0], U[3][1]);
    this.I.push(i0, i1, i2, i0, i2, i3); return this;
  }
  /* box centred on (x,y,z) */
  box(w, h, d, x = 0, y = 0, z = 0, faces = 63) {
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - d / 2, z1 = z + d / 2;
    if (faces & 1) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    if (faces & 2) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [[-x1, y0], [-x0, y0], [-x0, y1], [-x1, y1]]);
    if (faces & 4) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [[-z1, y0], [-z0, y0], [-z0, y1], [-z1, y1]]);
    if (faces & 8) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [[z0, y0], [z1, y0], [z1, y1], [z0, y1]]);
    if (faces & 16) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]);
    if (faces & 32) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
    return this;
  }
  /* box whose bottom face sits at y */
  boxB(w, h, d, x = 0, y = 0, z = 0) { return this.box(w, h, d, x, y + h / 2, z); }
  /* beam between two points with square cross-section */
  beam(a, b, t, t2 = t) {
    const A = V3(...a), B = V3(...b), d = B.clone().sub(A); const len = d.length(); if (len < 1e-5) return this;
    d.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d);
    this.push(); this.at(A.x, A.y, A.z); this.applyM(new THREE.Matrix4().makeRotationFromQuaternion(q));
    this.box(t, len, t2, 0, len / 2, 0); this.pop(); return this;
  }
  /* round strut between two points */
  rod(a, b, r0, r1 = r0, seg = 6) {
    const A = V3(...a), B = V3(...b), d = B.clone().sub(A); const len = d.length(); if (len < 1e-5) return this;
    d.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d);
    this.push(); this.at(A.x, A.y, A.z); this.applyM(new THREE.Matrix4().makeRotationFromQuaternion(q));
    this.cyl(r0, r1, len, seg, 0, 0, 0, true); this.pop(); return this;
  }
  /* cylinder / frustum, base at y */
  cyl(r0, r1, h, seg = 12, x = 0, y = 0, z = 0, caps = true) {
    const slope = (r0 - r1) / h; const rows = [];
    const circ = TAU * Math.max(r0, r1);
    for (let j = 0; j <= 1; j++) {
      const row = []; const r = j ? r1 : r0, yy = y + h * j;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU, s = Math.sin(a), c = Math.cos(a);
        const nl = Math.hypot(1, slope);
        row.push(this.v(x + s * r, yy, z + c * r, s / nl, slope / nl, c / nl, (i / seg) * circ, yy));
      }
      rows.push(row);
    }
    for (let i = 0; i < seg; i++) {
      this.I.push(rows[0][i], rows[0][i + 1], rows[1][i + 1]);
      this.I.push(rows[0][i], rows[1][i + 1], rows[1][i]);
    }
    if (caps) {
      if (r1 > 1e-4) this.disc(r1, seg, x, y + h, z, 1);
      if (r0 > 1e-4) this.disc(r0, seg, x, y, z, -1);
    }
    return this;
  }
  cone(r, h, seg = 12, x = 0, y = 0, z = 0) { return this.cyl(r, 0.0001, h, seg, x, y, z, true); }
  disc(r, seg, x = 0, y = 0, z = 0, up = 1) {
    const c = this.v(x, y, z, 0, up, 0, x, z); const ring = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * TAU, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      ring.push(this.v(px, y, pz, 0, up, 0, px, pz));
    }
    for (let i = 0; i < seg; i++) {
      if (up > 0) this.I.push(c, ring[i], ring[i + 1]); else this.I.push(c, ring[i + 1], ring[i]);
    }
    return this;
  }
  /* flat annulus, optional arc */
  annulus(r0, r1, seg, y = 0, x = 0, z = 0, a0 = 0, a1 = TAU) {
    const A = [], B = [];
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (a1 - a0) * (i / seg), s = Math.sin(a), c = Math.cos(a);
      A.push(this.v(x + s * r0, y, z + c * r0, 0, 1, 0, a * r1, 0));
      B.push(this.v(x + s * r1, y, z + c * r1, 0, 1, 0, a * r1, r1 - r0));
    }
    for (let i = 0; i < seg; i++) this.I.push(A[i], B[i], B[i + 1], A[i], B[i + 1], A[i + 1]);
    return this;
  }
  /* ellipsoid */
  sphere(r, ws = 12, hs = 8, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, t0 = 0, t1 = Math.PI) {
    const g = [];
    for (let j = 0; j <= hs; j++) {
      const th = t0 + (t1 - t0) * (j / hs); const row = [];
      for (let i = 0; i <= ws; i++) {
        const ph = (i / ws) * TAU;
        const nx = Math.sin(th) * Math.sin(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.cos(ph);
        row.push(this.v(x + nx * r * sx, y + ny * r * sy, z + nz * r * sz, nx / sx, ny / sy, nz / sz, (i / ws) * TAU * r, y + ny * r * sy));
      }
      g.push(row);
    }
    for (let j = 0; j < hs; j++) for (let i = 0; i < ws; i++) {
      this.I.push(g[j][i], g[j + 1][i], g[j + 1][i + 1], g[j][i], g[j + 1][i + 1], g[j][i + 1]);
    }
    return this;
  }
  dome(r, ws, hs, x, y, z, sy = 1) { return this.sphere(r, ws, hs, x, y, z, 1, sy, 1, 0, Math.PI / 2); }
  /* lumpy rock / foliage blob */
  blob(r, ws, hs, x, y, z, sx, sy, sz, amp, seed, flat = false) {
    const pts = [];
    for (let j = 0; j <= hs; j++) {
      const th = (j / hs) * Math.PI; const row = [];
      for (let i = 0; i <= ws; i++) {
        const ph = ((i % ws) / ws) * TAU;
        const nx = Math.sin(th) * Math.sin(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.cos(ph);
        const k = (j === 0 || j === hs) ? 1 : 1 + (vnoise(nx * 2.3 + seed + nz * 1.7, ny * 2.3 + nz * 2.1 + seed * 0.37) - 0.5) * 2 * amp;
        row.push([x + nx * r * sx * k, y + ny * r * sy * k, z + nz * r * sz * k]);
      }
      pts.push(row);
    }
    return this.grid(pts, flat);
  }
  /* smooth (or flat) surface from a 2D array of points [row][col] */
  grid(pts, flat = false, flip = false, uvScale = 1) {
    const R = pts.length, Cn = pts[0].length;
    if (flat) {
      for (let j = 0; j < R - 1; j++) for (let i = 0; i < Cn - 1; i++) {
        const a = pts[j][i], b = pts[j + 1][i], c = pts[j + 1][i + 1], d = pts[j][i + 1];
        if (!flip) { this.tri(a, b, c); this.tri(a, c, d); } else { this.tri(a, c, b); this.tri(a, d, c); }
      }
      return this;
    }
    const idx = []; let vAcc = 0;
    for (let j = 0; j < R; j++) {
      const row = []; let uAcc = 0;
      if (j > 0) vAcc += Math.hypot(pts[j][0][0] - pts[j - 1][0][0], pts[j][0][1] - pts[j - 1][0][1], pts[j][0][2] - pts[j - 1][0][2]);
      for (let i = 0; i < Cn; i++) {
        const p = pts[j][i];
        if (i > 0) uAcc += Math.hypot(p[0] - pts[j][i - 1][0], p[1] - pts[j][i - 1][1], p[2] - pts[j][i - 1][2]);
        const ja = pts[Math.max(j - 1, 0)][i], jb = pts[Math.min(j + 1, R - 1)][i];
        let il = i - 1, ir = i + 1;
        const closed = Math.abs(pts[j][0][0] - pts[j][Cn - 1][0]) + Math.abs(pts[j][0][2] - pts[j][Cn - 1][2]) + Math.abs(pts[j][0][1] - pts[j][Cn - 1][1]) < 1e-4;
        if (il < 0) il = closed ? Cn - 2 : 0;
        if (ir > Cn - 1) ir = closed ? 1 : Cn - 1;
        const ia = pts[j][il], ib = pts[j][ir];
        const ax = jb[0] - ja[0], ay = jb[1] - ja[1], az = jb[2] - ja[2];
        const bx = ib[0] - ia[0], by = ib[1] - ia[1], bz = ib[2] - ia[2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        let l = Math.hypot(nx, ny, nz);
        if (l < 1e-9) { nx = 0; ny = j < R / 2 ? 1 : -1; nz = 0; l = 1; }
        const s = flip ? -1 / l : 1 / l;
        row.push(this.v(p[0], p[1], p[2], nx * s, ny * s, nz * s, uAcc * uvScale, vAcc * uvScale));
      }
      idx.push(row);
    }
    for (let j = 0; j < R - 1; j++) for (let i = 0; i < Cn - 1; i++) {
      const a = idx[j][i], b = idx[j + 1][i], c = idx[j + 1][i + 1], d = idx[j][i + 1];
      if (!flip) this.I.push(a, b, c, a, c, d); else this.I.push(a, c, b, a, d, c);
    }
    return this;
  }
  /* surface of revolution: profile [[r,y],...] bottom to top.
     shape(theta, k) scales radius, twist(y) rotates each ring. */
  lathe(profile, seg = 16, opt = {}) {
    const { shape = null, twist = null, flat = false, x = 0, y = 0, z = 0, lean = null } = opt;
    const pts = profile.map(([r, py], j) => {
      const row = []; const tw = twist ? twist(py, j) : 0; const lx = lean ? lean(py) : [0, 0];
      for (let i = 0; i <= seg; i++) {
        const a = ((i % seg) / seg) * TAU;
        const k = shape ? shape(a, py, j) : 1;
        row.push([x + Math.sin(a + tw) * r * k + lx[0], y + py, z + Math.cos(a + tw) * r * k + lx[1]]);
      }
      return row;
    });
    // profile runs upward: (row, col) cross order gives outward normals when flipped
    return this.grid(pts, flat, true);
  }
  /* tube along points */
  tube(points, radius, seg = 6, caps = false) {
    const P = points.map((p) => (p.isVector3 ? p.clone() : V3(...p)));
    const n = P.length; let normal = null; const rows = [];
    for (let j = 0; j < n; j++) {
      const t = P[Math.min(j + 1, n - 1)].clone().sub(P[Math.max(j - 1, 0)]).normalize();
      if (!normal) {
        normal = Math.abs(t.y) < 0.95 ? V3(0, 1, 0) : V3(1, 0, 0);
        normal.sub(t.clone().multiplyScalar(normal.dot(t))).normalize();
      } else normal.sub(t.clone().multiplyScalar(normal.dot(t))).normalize();
      const bi = t.clone().cross(normal);
      const r = typeof radius === 'function' ? radius(j / (n - 1)) : radius;
      const row = [];
      for (let i = 0; i <= seg; i++) {
        const a = ((i % seg) / seg) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        row.push([P[j].x + (normal.x * ca + bi.x * sa) * r, P[j].y + (normal.y * ca + bi.y * sa) * r, P[j].z + (normal.z * ca + bi.z * sa) * r]);
      }
      rows.push(row);
    }
    this.grid(rows, false, true);
    if (caps) {
      for (const [row, c, flip] of [[rows[0], P[0], false], [rows[n - 1], P[n - 1], true]]) {
        for (let i = 0; i < seg; i++) {
          const a = [c.x, c.y, c.z];
          if (flip) this.tri(a, row[i], row[i + 1]); else this.tri(a, row[i + 1], row[i]);
        }
      }
    }
    return this;
  }
  /* torus in the XZ plane (ring around Y) */
  torus(R, r, seg = 48, tseg = 8, x = 0, y = 0, z = 0, a0 = 0, a1 = TAU) {
    const rows = [];
    for (let j = 0; j <= seg; j++) {
      const a = a0 + (a1 - a0) * (j / seg); const row = [];
      for (let i = 0; i <= tseg; i++) {
        const b = ((i % tseg) / tseg) * TAU;
        const rr = R + Math.cos(b) * r;
        row.push([x + Math.sin(a) * rr, y + Math.sin(b) * r, z + Math.cos(a) * rr]);
      }
      rows.push(row);
    }
    return this.grid(rows, false, false);
  }
  /* gabled roof: ridge along z, base at y, plus optional gable-end colour */
  gable(w, h, d, x = 0, y = 0, z = 0, over = 0.1, gableCol = null, gableMat = null) {
    const hw = w / 2 + over, hd = d / 2 + over, yb = y - over * h / (w / 2);
    const sl = Math.hypot(hw, y + h - yb);
    this.quad([x - hw, yb, z - hd], [x - hw, yb, z + hd], [x, y + h, z + hd], [x, y + h, z - hd], [[0, 0], [2 * hd, 0], [2 * hd, sl], [0, sl]]);
    this.quad([x + hw, yb, z + hd], [x + hw, yb, z - hd], [x, y + h, z - hd], [x, y + h, z + hd], [[0, 0], [2 * hd, 0], [2 * hd, sl], [0, sl]]);
    const t = 0.04;
    this.quad([x - hw, yb - t, z + hd], [x - hw, yb - t, z - hd], [x, y + h - t, z - hd], [x, y + h - t, z + hd]);
    this.quad([x + hw, yb - t, z - hd], [x + hw, yb - t, z + hd], [x, y + h - t, z + hd], [x, y + h - t, z - hd]);
    const c = this._c.clone(), mt = this._mt;
    if (gableCol !== null) this.col(gableCol); if (gableMat !== null) this._mt = gableMat;
    this.tri([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x, y + h, z + d / 2]);
    this.tri([x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], [x, y + h, z - d / 2]);
    this._c.copy(c); this._mt = mt;
    return this;
  }
  /* hip / pyramid roof */
  pyramid(w, h, d, x = 0, y = 0, z = 0, ridge = 0) {
    const hw = w / 2, hd = d / 2, rr = ridge / 2;
    const A = [x - hw, y, z + hd], B = [x + hw, y, z + hd], C = [x + hw, y, z - hd], D = [x - hw, y, z - hd];
    const T1 = [x - rr, y + h, z], T2 = [x + rr, y + h, z];
    if (ridge > 0) { this.quad(A, B, T2, T1); this.quad(C, D, T1, T2); this.tri(B, C, T2); this.tri(D, A, T1); }
    else { this.tri(A, B, T1); this.tri(B, C, T1); this.tri(C, D, T1); this.tri(D, A, T1); }
    return this;
  }
  /* extrude a 2D outline [[x,y],...] along z, centred on z; holes optional */
  extrude(outline, depth, z = 0, holes = []) {
    const toV = (a) => a.map((p) => new THREE.Vector2(p[0], p[1]));
    const shape = toV(outline), hs = holes.map(toV);
    if (THREE.ShapeUtils.isClockWise(shape)) shape.reverse();
    hs.forEach((h) => { if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); });
    const faces = THREE.ShapeUtils.triangulateShape(shape, hs);
    const all = shape.concat(...hs);
    const z0 = z - depth / 2, z1 = z + depth / 2;
    const f = all.map((p) => this.v(p.x, p.y, z1, 0, 0, 1, p.x, p.y));
    const b = all.map((p) => this.v(p.x, p.y, z0, 0, 0, -1, p.x, p.y));
    for (const t of faces) {
      const A = all[t[0]], B = all[t[1]], C = all[t[2]];
      let [i, j, k] = t;
      if ((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) < 0) { const s = j; j = k; k = s; }
      this.I.push(f[i], f[j], f[k]); this.I.push(b[i], b[k], b[j]);
    }
    for (const loop of [shape, ...hs]) {
      for (let i = 0; i < loop.length; i++) {
        const p = loop[i], q = loop[(i + 1) % loop.length];
        this.quad([p.x, p.y, z1], [p.x, p.y, z0], [q.x, q.y, z0], [q.x, q.y, z1]);
      }
    }
    return this;
  }
  get triCount() { return this.I.length / 3; }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    /* packed to stay inside WebGL's 16 vertex attributes: aData = (u, v, surface id, emissive) */
    const n = this.n, D = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { D[i * 4] = this.U[i * 2]; D[i * 4 + 1] = this.U[i * 2 + 1]; D[i * 4 + 2] = this.Mt[i]; D[i * 4 + 3] = this.E[i]; }
    g.setAttribute('aData', new THREE.BufferAttribute(D, 4));
    if (this.anim) {
      const PV = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { PV[i * 4] = this.PV[i * 3]; PV[i * 4 + 1] = this.PV[i * 3 + 1]; PV[i * 4 + 2] = this.PV[i * 3 + 2]; PV[i * 4 + 3] = this.PA[i] + this.SL[i] * 32; }
      g.setAttribute('aPivot', new THREE.BufferAttribute(PV, 4));
    }
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1));
    g.computeBoundingSphere();
    this.P = this.N = this.C = this.U = this.Mt = this.E = this.I = null;
    return g;
  }
}

/* pointed (gothic) or round arch outline helpers for extrude() */
function archPts(w, hSpring, rise, n = 10, x = 0, y = 0, pointed = false) {
  const pts = [[x - w / 2, y], [x - w / 2, y + hSpring]];
  for (let i = 1; i < n; i++) {
    const u = i / n;
    if (pointed) {
      const s = u < 0.5 ? u * 2 : (1 - u) * 2;
      pts.push([x - w / 2 + w * u, y + hSpring + rise * Math.sin(s * Math.PI / 2) ** 0.8]);
    } else {
      pts.push([x - Math.cos(u * Math.PI) * w / 2, y + hSpring + Math.sin(u * Math.PI) * rise]);
    }
  }
  pts.push([x + w / 2, y + hSpring], [x + w / 2, y]);
  return pts;
}

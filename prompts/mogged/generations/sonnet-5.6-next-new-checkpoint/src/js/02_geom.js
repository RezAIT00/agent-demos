// ---------- geometry builder ----------
// Vertex layout: position(3), normal(3), uv(2, metres), aMat(2: material id, seed)
class GB {
  constructor(cap = 4096) {
    this.cap = cap; this.n = 0;
    this.p = new Float32Array(cap * 3); this.nr = new Float32Array(cap * 3);
    this.t = new Float32Array(cap * 2); this.m = new Float32Array(cap * 2);
    this.icap = cap * 2; this.ni = 0; this.idx = new Uint32Array(this.icap);
    this.M = null; this.NM = new M3(); this._p = new V3(); this._n = new V3();
  }
  _grow(need) {
    if (this.n + need <= this.cap) return;
    let c = this.cap; while (this.n + need > c) c *= 2;
    const g = (a, k) => { const b = new Float32Array(c * k); b.set(a.subarray(0, this.n * k)); return b; };
    this.p = g(this.p, 3); this.nr = g(this.nr, 3); this.t = g(this.t, 2); this.m = g(this.m, 2); this.cap = c;
  }
  _growI(need) {
    if (this.ni + need <= this.icap) return;
    let c = this.icap; while (this.ni + need > c) c *= 2;
    const b = new Uint32Array(c); b.set(this.idx.subarray(0, this.ni)); this.idx = b; this.icap = c;
  }
  set(M) { this.M = M; if (M) this.NM.getNormalMatrix(M); return this; }
  v(x, y, z, nx, ny, nz, u, vv, mat, seed) {
    this._grow(1);
    let px = x, py = y, pz = z, ax = nx, ay = ny, az = nz;
    if (this.M) {
      this._p.set(x, y, z).applyMatrix4(this.M); px = this._p.x; py = this._p.y; pz = this._p.z;
      this._n.set(nx, ny, nz).applyMatrix3(this.NM).normalize(); ax = this._n.x; ay = this._n.y; az = this._n.z;
    }
    const i = this.n++;
    this.p[i * 3] = px; this.p[i * 3 + 1] = py; this.p[i * 3 + 2] = pz;
    this.nr[i * 3] = ax; this.nr[i * 3 + 1] = ay; this.nr[i * 3 + 2] = az;
    this.t[i * 2] = u; this.t[i * 2 + 1] = vv;
    this.m[i * 2] = mat; this.m[i * 2 + 1] = seed;
    return i;
  }
  tri(a, b, c) {
    this._growI(3);
    // fix winding under mirrored transforms
    if (this.M && this.M.determinant() < 0) { this.idx[this.ni++] = a; this.idx[this.ni++] = c; this.idx[this.ni++] = b; }
    else { this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c; }
  }
  quadI(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  // flat quad from 4 points (CCW)
  quad(p0, p1, p2, p3, mat, seed = 0, us = null) {
    const n = vsub(p1, p0).cross(vsub(p3, p0)).normalize();
    const lu = p0.distanceTo(p1), lv = p0.distanceTo(p3);
    const u0 = us ? us[0] : 0, v0 = us ? us[1] : 0;
    const a = this.v(p0.x, p0.y, p0.z, n.x, n.y, n.z, u0, v0, mat, seed);
    const b = this.v(p1.x, p1.y, p1.z, n.x, n.y, n.z, u0 + lu, v0, mat, seed);
    const c = this.v(p2.x, p2.y, p2.z, n.x, n.y, n.z, u0 + lu, v0 + lv, mat, seed);
    const d = this.v(p3.x, p3.y, p3.z, n.x, n.y, n.z, u0, v0 + lv, mat, seed);
    this.quadI(a, b, c, d);
  }
  // chamfered box centred at origin of current transform M
  box(M, sx, sy, sz, mat, seed = 0, bevel = 0) {
    const prev = this.M; this.set(M);
    const h = [sx / 2, sy / 2, sz / 2];
    const b = Math.min(bevel, h[0] * 0.49, h[1] * 0.49, h[2] * 0.49);
    const faces = [ // axis, sign, u-axis, v-axis
      [0, 1, 2, 1], [0, -1, 2, 1], [1, 1, 0, 2], [1, -1, 0, 2], [2, 1, 0, 1], [2, -1, 0, 1]];
    for (const [ax, s, ua, va] of faces) {
      const n = [0, 0, 0]; n[ax] = s;
      const hu = h[ua] - b, hv = h[va] - b;
      const mk = (su, sv) => { const p = [0, 0, 0]; p[ax] = s * h[ax]; p[ua] = su * hu; p[va] = sv * hv; return p; };
      let c = [mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1)];
      // orient CCW for outward normal
      const e1 = [c[1][0] - c[0][0], c[1][1] - c[0][1], c[1][2] - c[0][2]];
      const e2 = [c[3][0] - c[0][0], c[3][1] - c[0][1], c[3][2] - c[0][2]];
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      if (cr[ax] * s < 0) c = [c[0], c[3], c[2], c[1]];
      const ids = c.map((p) => this.v(p[0], p[1], p[2], n[0], n[1], n[2], p[ua] + h[ua], p[va] + h[va], mat, seed));
      this.quadI(ids[0], ids[1], ids[2], ids[3]);
    }
    if (b > 0) {
      // 12 chamfer strips + 8 corner triangles
      const pt = (ax, s) => { const p = [s[0] * (h[0] - b), s[1] * (h[1] - b), s[2] * (h[2] - b)]; p[ax] = s[ax] * h[ax]; return p; };
      const edges = [[0, 1, 2], [0, 2, 1], [1, 2, 0]];
      for (const [a1, a2, a3] of edges) for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
        const s = [0, 0, 0]; s[a1] = s1; s[a2] = s2;
        const sm = s.slice(); sm[a3] = -1; const sp = s.slice(); sp[a3] = 1;
        const q = [pt(a1, sm), pt(a1, sp), pt(a2, sp), pt(a2, sm)];
        const n = [0, 0, 0]; n[a1] = s1 * Math.SQRT1_2; n[a2] = s2 * Math.SQRT1_2;
        const e1 = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]];
        const e2 = [q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]];
        const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const flip = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0;
        const qq = flip ? [q[0], q[3], q[2], q[1]] : q;
        const ids = qq.map((p) => this.v(p[0], p[1], p[2], n[0], n[1], n[2], p[a3] + h[a3], p[a1] + h[a1], mat, seed));
        this.quadI(ids[0], ids[1], ids[2], ids[3]);
      }
      for (const sx2 of [-1, 1]) for (const sy2 of [-1, 1]) for (const sz2 of [-1, 1]) {
        const s = [sx2, sy2, sz2];
        let q = [pt(0, s), pt(1, s), pt(2, s)];
        const k = 1 / Math.sqrt(3);
        const e1 = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]];
        const e2 = [q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]];
        const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        if (cr[0] * sx2 + cr[1] * sy2 + cr[2] * sz2 < 0) q = [q[0], q[2], q[1]];
        const ids = q.map((p) => this.v(p[0], p[1], p[2], sx2 * k, sy2 * k, sz2 * k, p[0], p[1], mat, seed));
        this.tri(ids[0], ids[1], ids[2]);
      }
    }
    this.set(prev);
    return this;
  }
  // surface of revolution about local +Y. profile: [[r, y, mat?], ...] from bottom to top (outward normals)
  // smooth=false gives hard edges between profile segments
  lathe(M, profile, seg, mat, seed = 0, opts = {}) {
    const prev = this.M; this.set(M);
    const a0 = opts.a0 ?? 0, a1 = opts.a1 ?? TAU, smooth = opts.smooth ?? false;
    const flatU = opts.facet ?? false;
    const np = profile.length;
    let vlen = opts.v0 ?? 0;
    const segN = (i) => { const dr = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1]; const l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l, l]; };
    for (let i = 0; i < np - 1; i++) {
      const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
      const m2 = profile[i][2] ?? mat;
      const [nr, ny, l] = segN(i);
      let n0 = [nr, ny], n1 = [nr, ny];
      if (smooth) {
        if (i > 0) { const [a, b] = segN(i - 1); const x = nr + a, y = ny + b, k = Math.hypot(x, y) || 1; n0 = [x / k, y / k]; }
        if (i < np - 2) { const [a, b] = segN(i + 1); const x = nr + a, y = ny + b, k = Math.hypot(x, y) || 1; n1 = [x / k, y / k]; }
      }
      const uvR = Math.max(r0, r1);
      if (!flatU) {
        const base = this.n;
        for (let j = 0; j <= seg; j++) {
          const a = a0 + (a1 - a0) * j / seg, c = Math.cos(a), s = Math.sin(a);
          this.v(r0 * c, y0, -r0 * s, n0[0] * c, n0[1], -n0[0] * s, a * uvR, vlen, m2, seed);
          this.v(r1 * c, y1, -r1 * s, n1[0] * c, n1[1], -n1[0] * s, a * uvR, vlen + l, m2, seed);
        }
        for (let j = 0; j < seg; j++) {
          const k = base + j * 2;
          this.quadI(k, k + 2, k + 3, k + 1);
        }
      } else {
        for (let j = 0; j < seg; j++) {
          const aa = a0 + (a1 - a0) * j / seg, ab = a0 + (a1 - a0) * (j + 1) / seg, am = (aa + ab) / 2;
          const cm = Math.cos(am), sm = Math.sin(am), half = Math.cos((ab - aa) / 2);
          // face normal of the flat facet
          const dr = (r1 - r0) * half, dy = y1 - y0, ll = Math.hypot(dr, dy) || 1;
          const fnr = dy / ll, fny = -dr / ll;
          const q = [[r0, y0, aa, vlen], [r0, y0, ab, vlen], [r1, y1, ab, vlen + l], [r1, y1, aa, vlen + l]];
          const ids = q.map(([r, y, a, vv]) => this.v(r * Math.cos(a), y, -r * Math.sin(a), fnr * cm, fny, -fnr * sm, a * uvR, vv, m2, seed));
          this.quadI(ids[0], ids[1], ids[2], ids[3]);
        }
      }
      vlen += l;
    }
    this.set(prev);
    return this;
  }
  cyl(M, r0, r1, h, seg, mat, seed = 0, caps = true) {
    const prof = [];
    if (caps) prof.push([0, -h / 2]);
    prof.push([r0, -h / 2], [r1, h / 2]);
    if (caps) prof.push([0, h / 2]);
    return this.lathe(M, prof, seg, mat, seed);
  }
  // cylinder between two points
  rod(a, b, r, seg, mat, seed = 0, caps = false) {
    const d = vsub(b, a), L = d.length(); if (L < 1e-6) return this;
    const M = alignY(vlerp(a, b, 0.5), d);
    const prevM = this.M;
    const full = prevM ? prevM.clone().multiply(M) : M;
    this.cyl(full, r, r, L, seg, mat, seed, caps);
    this.set(prevM);
    return this;
  }
  // tube along a polyline with parallel-transport frames
  tube(pts, r, seg, mat, seed = 0, opts = {}) {
    const n = pts.length; if (n < 2) return this;
    const closed = opts.closed ?? false;
    const tang = (i) => {
      const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      return vsub(b, a).normalize();
    };
    let t0 = tang(0);
    let nv = Math.abs(t0.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
    nv = nv.sub(vmul(t0, nv.dot(t0))).normalize();
    let prevT = t0, len = 0;
    const base = this.n;
    const count = closed ? n + 1 : n;
    for (let k = 0; k < count; k++) {
      const i = k % n;
      const T = tang(i);
      const q = new Quat().setFromUnitVectors(prevT, T);
      nv.applyQuaternion(q).sub(vmul(T, nv.dot(T))).normalize(); prevT = T;
      const bv = new V3().crossVectors(T, nv);
      if (k > 0) len += pts[i].distanceTo(pts[(i - 1 + n) % n]);
      const fr = typeof r === 'function';
      const u = k / (count - 1);
      const rr = fr ? r(u) : r;
      let slope = 0;
      if (fr) {
        if (this._tl === undefined || this._tlPts !== pts) { this._tlPts = pts; let L = 0; for (let q = 1; q < n; q++) L += pts[q].distanceTo(pts[q - 1]); this._tl = L; }
        slope = (r(Math.min(1, u + 0.002)) - r(Math.max(0, u - 0.002))) / (0.004 * this._tl);
      }
      for (let j = 0; j <= seg; j++) {
        const a = TAU * j / seg, c = Math.cos(a), s = Math.sin(a);
        const nx = nv.x * c + bv.x * s, ny = nv.y * c + bv.y * s, nz = nv.z * c + bv.z * s;
        let mx = nx - T.x * slope, my = ny - T.y * slope, mz = nz - T.z * slope;
        const ml = Math.hypot(mx, my, mz);
        this.v(pts[i].x + nx * rr, pts[i].y + ny * rr, pts[i].z + nz * rr, mx / ml, my / ml, mz / ml, a * rr, len, mat, seed);
      }
    }
    const s1 = seg + 1;
    for (let k = 0; k < count - 1; k++) for (let j = 0; j < seg; j++) {
      const a = base + k * s1 + j;
      this.quadI(a, a + 1, a + s1 + 1, a + s1);
    }
    return this;
  }
  torus(M, R, r, segR, segr, mat, seed = 0, a0 = 0, a1 = TAU) {
    const prev = this.M; this.set(M);
    const base = this.n;
    for (let i = 0; i <= segR; i++) {
      const A = a0 + (a1 - a0) * i / segR, C = Math.cos(A), S = Math.sin(A);
      for (let j = 0; j <= segr; j++) {
        const a = TAU * j / segr, c = Math.cos(a), s = Math.sin(a);
        const rr = R + r * c;
        this.v(rr * C, r * s, -rr * S, c * C, s, -c * S, A * R, a * r, mat, seed);
      }
    }
    const s1 = segr + 1;
    for (let i = 0; i < segR; i++) for (let j = 0; j < segr; j++) {
      const a = base + i * s1 + j;
      this.quadI(a, a + s1, a + s1 + 1, a + 1);
    }
    this.set(prev);
    return this;
  }
  sphere(M, r, ws, hs, mat, seed = 0, opts = {}) {
    const prof = [];
    const t0 = opts.t0 ?? 0, t1 = opts.t1 ?? 1;
    for (let i = 0; i <= hs; i++) {
      const a = -PI / 2 + PI * lerp(t0, t1, i / hs);
      prof.push([Math.max(0, r * Math.cos(a)), r * Math.sin(a)]);
    }
    return this.lathe(M, prof, ws, mat, seed, { smooth: true, a0: opts.a0, a1: opts.a1 });
  }
  // parametric surface f(u,v)->V3, u,v in [0,1]; normals by finite differences; uv in metres (scale su, sv)
  surface(f, nu, nv, mat, seed = 0, su = 1, sv = 1, flip = false) {
    const base = this.n;
    const e = 1e-4;
    for (let j = 0; j <= nv; j++) {
      const vv = j / nv;
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const p = f(u, vv);
        const du = vsub(f(Math.min(1, u + e), vv), f(Math.max(0, u - e), vv));
        const dv = vsub(f(u, Math.min(1, vv + e)), f(u, Math.max(0, vv - e)));
        const n = du.cross(dv).normalize(); if (flip) n.negate();
        const m = typeof mat === 'function' ? mat(u, vv) : mat;
        this.v(p.x, p.y, p.z, n.x, n.y, n.z, u * su, vv * sv, m, seed);
      }
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i;
      if (!flip) this.quadI(a, a + 1, a + nu + 2, a + nu + 1);
      else this.quadI(a, a + nu + 1, a + nu + 2, a + 1);
    }
    return this;
  }
  append(o, M = null) {
    this._grow(o.n); this._growI(o.ni);
    const base = this.n;
    const prev = this.M; this.set(M);
    for (let i = 0; i < o.n; i++) this.v(o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2], o.nr[i * 3], o.nr[i * 3 + 1], o.nr[i * 3 + 2], o.t[i * 2], o.t[i * 2 + 1], o.m[i * 2], o.m[i * 2 + 1]);
    for (let i = 0; i < o.ni; i += 3) this.tri(base + o.idx[i], base + o.idx[i + 1], base + o.idx[i + 2]);
    this.set(prev);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, this.n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nr.slice(0, this.n * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(this.t.slice(0, this.n * 2), 2));
    g.setAttribute('aMat', new THREE.BufferAttribute(this.m.slice(0, this.n * 2), 2));
    g.setIndex(new THREE.BufferAttribute(this.idx.slice(0, this.ni), 1));
    g.computeBoundingSphere();
    return g;
  }
  get triangles() { return this.ni / 3; }
}

function instanced(geom, mat, matrices, colors = null) {
  const m = new THREE.InstancedMesh(geom, mat, matrices.length);
  for (let i = 0; i < matrices.length; i++) m.setMatrixAt(i, matrices[i]);
  if (colors) {
    const a = new Float32Array(colors.length * 3);
    colors.forEach((c, i) => { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; });
    m.instanceColor = new THREE.InstancedBufferAttribute(a, 3);
  }
  m.instanceMatrix.needsUpdate = true;
  m.computeBoundingSphere();
  return m;
}

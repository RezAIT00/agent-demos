// ---------- geometry builder ----------
// Vertex: position, normal, aColor (linear), aMat (rough, metal, translucency, emission),
// aExt (windWeight, texId, aux, ao), aUv (pattern coords)
const _v = new THREE.Vector3(), _n = new THREE.Vector3();

class GB {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.m = []; this.e = []; this.uv = []; this.idx = [];
    this.count = 0; this.stack = []; this.M = new THREE.Matrix4(); this.N = new THREE.Matrix3(); this.identity = true;
  }
  push(m) { this.stack.push(this.M.clone()); this.M.multiply(m); this._upd(); return this; }
  pop() { this.M.copy(this.stack.pop()); this._upd(); return this; }
  _upd() { this.N.getNormalMatrix(this.M); this.identity = false; }
  vert(p, n, o, u = 0, v = 0) {
    _v.set(p[0], p[1], p[2]); _n.set(n[0], n[1], n[2]);
    if (!this.identity) { _v.applyMatrix4(this.M); _n.applyMatrix3(this.N); }
    _n.normalize();
    this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z);
    const c = o.color; this.c.push(c[0], c[1], c[2]);
    this.m.push(o.rough ?? 0.8, o.metal ?? 0, o.trans ?? 0, o.emit ?? 0);
    this.e.push(o.wind ?? 0, o.tex ?? 0, o.aux ?? 0, o.ao ?? 1);
    this.uv.push(u, v);
    return this.count++;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }

  // parametric surface: fn(u,v) -> [x,y,z]; opts may be a function(u,v,p) -> material
  surface(fn, nu, nv, opts, { flip = false } = {}) {
    const base = this.count, e = 1e-4;
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const p = fn(u, v);
        const pu = fn(Math.min(1, u + e), v), pu0 = fn(Math.max(0, u - e), v);
        const pv = fn(u, Math.min(1, v + e)), pv0 = fn(u, Math.max(0, v - e));
        const ax = pu[0] - pu0[0], ay = pu[1] - pu0[1], az = pu[2] - pu0[2];
        const bx = pv[0] - pv0[0], by = pv[1] - pv0[1], bz = pv[2] - pv0[2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        let l = Math.hypot(nx, ny, nz);
        if (l < 1e-12) { // degenerate pole: sample slightly inward
          const w = v < 0.5 ? v + 2e-3 : v - 2e-3;
          const q = fn(Math.min(1, u + e), w), q0 = fn(Math.max(0, u - e), w), s = fn(u, Math.min(1, w + e)), s0 = fn(u, Math.max(0, w - e));
          nx = (q[1] - q0[1]) * (s[2] - s0[2]) - (q[2] - q0[2]) * (s[1] - s0[1]);
          ny = (q[2] - q0[2]) * (s[0] - s0[0]) - (q[0] - q0[0]) * (s[2] - s0[2]);
          nz = (q[0] - q0[0]) * (s[1] - s0[1]) - (q[1] - q0[1]) * (s[0] - s0[0]);
          l = Math.hypot(nx, ny, nz) || 1;
        }
        const s = flip ? -1 / l : 1 / l;
        const o = typeof opts === 'function' ? opts(u, v, p) : opts;
        this.vert(p, [nx * s, ny * s, nz * s], o, u, v);
      }
    }
    const row = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * row + i, b = a + 1, c = a + row + 1, d = a + row;
      if (flip) this.quad(a, d, c, b); else this.quad(a, b, c, d);
    }
    return this;
  }

  // tube along a polyline with radius function r(t) and colour/material function
  tube(pts, radius, seg, opts, { cap = true, flat = 1 } = {}) {
    const P = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const n = P.length;
    const T = P.map((p, i) => new THREE.Vector3().subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize());
    const N = [], B = [];
    let nv = new THREE.Vector3(0, 1, 0);
    if (Math.abs(T[0].dot(nv)) > 0.9) nv.set(1, 0, 0);
    for (let i = 0; i < n; i++) {
      nv.sub(T[i].clone().multiplyScalar(nv.dot(T[i]))).normalize();
      N.push(nv.clone()); B.push(new THREE.Vector3().crossVectors(T[i], nv).normalize());
    }
    const base = this.count;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), r = typeof radius === 'function' ? radius(t) : radius;
      const o = typeof opts === 'function' ? opts(t) : opts;
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * TAU, ca = Math.cos(a), sa = Math.sin(a) * flat;
        const nx = N[i].x * ca + B[i].x * Math.sin(a) / Math.max(flat, 0.05), ny = N[i].y * ca + B[i].y * Math.sin(a) / Math.max(flat, 0.05), nz = N[i].z * ca + B[i].z * Math.sin(a) / Math.max(flat, 0.05);
        this.vert([P[i].x + (N[i].x * ca + B[i].x * sa) * r, P[i].y + (N[i].y * ca + B[i].y * sa) * r, P[i].z + (N[i].z * ca + B[i].z * sa) * r], [nx, ny, nz], o, k / seg, t);
      }
    }
    const row = seg + 1;
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) {
      const a = base + i * row + k;
      this.quad(a, a + 1, a + row + 1, a + row);
    }
    if (cap) {
      for (const [i, dir] of [[0, -1], [n - 1, 1]]) {
        const r = typeof radius === 'function' ? radius(i / (n - 1)) : radius;
        if (r < 1e-5) continue;
        const o = typeof opts === 'function' ? opts(i / (n - 1)) : opts;
        const nn = [T[i].x * dir, T[i].y * dir, T[i].z * dir];
        const c = this.vert([P[i].x, P[i].y, P[i].z], nn, o);
        const ring = [];
        for (let k = 0; k <= seg; k++) {
          const a = (k / seg) * TAU, ca = Math.cos(a), sa = Math.sin(a) * flat;
          ring.push(this.vert([P[i].x + (N[i].x * ca + B[i].x * sa) * r, P[i].y + (N[i].y * ca + B[i].y * sa) * r, P[i].z + (N[i].z * ca + B[i].z * sa) * r], nn, o));
        }
        for (let k = 0; k < seg; k++) dir > 0 ? this.tri(c, ring[k], ring[k + 1]) : this.tri(c, ring[k + 1], ring[k]);
      }
    }
    return this;
  }

  ellipsoid(c, r, opts, nu = 16, nv = 12, disp = null) {
    return this.surface((u, v) => {
      const th = u * TAU, ph = (v - 0.5) * PI;
      const x = Math.cos(ph) * Math.cos(th), y = Math.sin(ph), z = -Math.cos(ph) * Math.sin(th);
      const k = disp ? disp(x, y, z) : 1;
      return [c[0] + x * r[0] * k, c[1] + y * r[1] * k, c[2] + z * r[2] * k];
    }, nu, nv, opts);
  }
  sphere(c, r, opts, nu = 14, nv = 10) { return this.ellipsoid(c, [r, r, r], opts, nu, nv); }

  // surface of revolution about +y from a profile [[r, y], ...]
  lathe(profile, seg, opts, { smoothShade = false } = {}) {
    const np = profile.length;
    const base = this.count;
    for (let i = 0; i < np - 1; i++) {
      const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
      let nr = y1 - y0, ny = r0 - r1;
      const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
      const b = this.count;
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * TAU, ca = Math.cos(a), sa = -Math.sin(a);
        const o0 = typeof opts === 'function' ? opts(k / seg, i, r0, y0) : opts;
        const o1 = typeof opts === 'function' ? opts(k / seg, i, r1, y1) : opts;
        this.vert([r0 * ca, y0, r0 * sa], [nr * ca, ny, nr * sa], o0, k / seg, i / (np - 1));
        this.vert([r1 * ca, y1, r1 * sa], [nr * ca, ny, nr * sa], o1, k / seg, (i + 1) / (np - 1));
      }
      for (let k = 0; k < seg; k++) {
        const a = b + k * 2;
        this.quad(a, a + 2, a + 3, a + 1);
      }
    }
    return this;
  }
  cylinder(c, r0, r1, h, seg, opts, caps = true) {
    const prof = [[r0, 0], [r1, h]];
    if (caps) { prof.unshift([0, 0]); prof.push([0, h]); }
    this.push(new THREE.Matrix4().makeTranslation(c[0], c[1], c[2]));
    this.lathe(prof, seg, opts);
    return this.pop();
  }
  box(c, s, opts, rot = null) {
    const m = new THREE.Matrix4().makeTranslation(c[0], c[1], c[2]);
    if (rot) m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])));
    this.push(m);
    const [x, y, z] = [s[0] / 2, s[1] / 2, s[2] / 2];
    const F = [
      [[1, 0, 0], [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]]],
      [[-1, 0, 0], [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]]],
      [[0, 1, 0], [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]]],
      [[0, -1, 0], [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]]],
      [[0, 0, 1], [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]]],
      [[0, 0, -1], [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]]],
    ];
    for (const [n, q] of F) {
      const o = typeof opts === 'function' ? opts(n) : opts;
      const a = this.vert(q[0], n, o, 0, 0), b = this.vert(q[1], n, o, 1, 0), cc = this.vert(q[2], n, o, 1, 1), d = this.vert(q[3], n, o, 0, 1);
      this.quad(a, b, cc, d);
    }
    return this.pop();
  }
  // flat polygon (fan), points in 3D
  poly(pts, opts, normal = null) {
    let n = normal;
    if (!n) {
      const a = new THREE.Vector3(...pts[0]), b = new THREE.Vector3(...pts[1]), c = new THREE.Vector3(...pts[2]);
      n = b.sub(a).cross(c.sub(a)).normalize().toArray();
    }
    const ids = pts.map((p, i) => this.vert(p, n, opts, i / pts.length, 0));
    for (let i = 1; i < pts.length - 1; i++) this.tri(ids[0], ids[i], ids[i + 1]);
    return this;
  }
  // append an existing three geometry with uniform material
  mesh(geo, opts) {
    const base = this.count, P = geo.attributes.position, N = geo.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      const o = typeof opts === 'function' ? opts([P.getX(i), P.getY(i), P.getZ(i)]) : opts;
      this.vert([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)], o);
    }
    const I = geo.index;
    if (I) for (let i = 0; i < I.count; i += 3) this.tri(base + I.getX(i), base + I.getX(i + 1), base + I.getX(i + 2));
    else for (let i = 0; i < P.count; i += 3) this.tri(base + i, base + i + 1, base + i + 2);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 4));
    g.setAttribute('aExt', new THREE.Float32BufferAttribute(this.e, 4));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const M4 = (pos, rotEuler = null, scale = null) => {
  const q = new THREE.Quaternion();
  if (rotEuler) q.setFromEuler(new THREE.Euler(rotEuler[0], rotEuler[1], rotEuler[2], rotEuler[3] || 'XYZ'));
  const s = scale == null ? new THREE.Vector3(1, 1, 1) : Array.isArray(scale) ? new THREE.Vector3(...scale) : new THREE.Vector3(scale, scale, scale);
  return new THREE.Matrix4().compose(new THREE.Vector3(...pos), q, s);
};

// ───────────────────────── geometry building ─────────────────────────
// Material ids carried per vertex in aData.x
const M_PLAIN = 0, M_FOLIAGE = 2, M_BARK = 3, M_ROCK = 4, M_WOOD = 5, M_ROOF = 6, M_WINDOW = 7,
  M_EMIT = 8, M_FABRIC = 9, M_METAL = 11, M_SNOW = 12, M_FACADE = 13, M_SKIN = 14, M_STONE = 15,
  M_PLASTER = 16, M_FLOWER = 17, M_GLASSDARK = 18, M_SAIL = 19, M_STRAW = 21, M_CROWN = 22;

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m3 = new THREE.Matrix3();
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

function mat4(pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  _e.set(rot[0], rot[1], rot[2], 'YXZ');
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_p.set(...pos), _q, _s.set(...scl));
}

class Geo {
  constructor() { this.pos = []; this.nrm = []; this.uv = []; this.col = []; this.dat = []; this.idx = []; this.n = 0; }
  vert(x, y, z, nx, ny, nz, u, v, col, dat) {
    this.pos.push(x, y, z); this.nrm.push(nx, ny, nz); this.uv.push(u, v);
    this.col.push(col[0], col[1], col[2]); this.dat.push(dat[0], dat[1], dat[2], dat[3]);
    return this.n++;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  // append a THREE.BufferGeometry transformed by matrix m
  add(g, m, col, dat, colFn) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    const base = this.n;
    _m3.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(m);
      _n.fromBufferAttribute(N, i).applyMatrix3(_m3).normalize();
      const c = colFn ? colFn(_v, _n) : col;
      this.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, U ? U.getX(i) : 0, U ? U.getY(i) : 0, c, dat);
    }
    const flip = m.determinant() < 0;
    if (g.index) {
      const I = g.index.array;
      for (let i = 0; i < I.length; i += 3) {
        if (flip) this.tri(base + I[i], base + I[i + 2], base + I[i + 1]);
        else this.tri(base + I[i], base + I[i + 1], base + I[i + 2]);
      }
    } else for (let i = 0; i < P.count; i += 3) this.tri(base + i, base + i + 1, base + i + 2);
    return this;
  }
  box(size, pos, col, dat, rot = [0, 0, 0]) {
    return this.add(cachedGeo('box', () => new THREE.BoxGeometry(1, 1, 1)), mat4(pos, rot, size), col, dat);
  }
  // box with chamfered edges, so highlights catch every corner
  bbox(size, pos, col, dat, rot = [0, 0, 0], bevel = 0.08) {
    const [w, h, d] = size;
    const b = Math.min(bevel, w * 0.3, h * 0.3, d * 0.3);
    const key = `bb${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}_${b.toFixed(3)}`;
    return this.add(cachedGeo(key, () => chamferBox(w, h, d, b)), mat4(pos, rot), col, dat);
  }
  cyl(rTop, rBot, h, seg, pos, col, dat, rot = [0, 0, 0], open = false) {
    const key = `c${rTop.toFixed(3)}_${rBot.toFixed(3)}_${h.toFixed(3)}_${seg}_${open}`;
    return this.add(cachedGeo(key, () => new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open)), mat4(pos, rot), col, dat);
  }
  // cylinder from point a to point b
  rod(a, b, ra, rb, seg, col, dat) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    if (L < 1e-4) return this;
    const g = new THREE.CylinderGeometry(rb, ra, L, seg, 1, true);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    this.add(g, m, col, dat); g.dispose(); return this;
  }
  ball(r, pos, col, dat, scl = [1, 1, 1], seg = 10, rot = [0, 0, 0], colFn) {
    const key = `s${seg}`;
    return this.add(cachedGeo(key, () => new THREE.SphereGeometry(1, seg, Math.max(5, Math.round(seg * 0.7)))),
      mat4(pos, rot, [r * scl[0], r * scl[1], r * scl[2]]), col, dat, colFn);
  }
  lathe(profile, seg, pos, col, dat, rot = [0, 0, 0], scl = [1, 1, 1], colFn) {
    const g = new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(p[0], p[1])), seg);
    this.add(g, mat4(pos, rot, scl), col, dat, colFn); g.dispose(); return this;
  }
  // tube through points with radius function of arc fraction
  tube(points, radius, seg, col, dat, colFn) {
    const base = this.n, K = points.length;
    let up = new THREE.Vector3(0, 1, 0.001);
    for (let i = 0; i < K; i++) {
      const p = new THREE.Vector3(...points[i]);
      const a = new THREE.Vector3(...points[Math.max(0, i - 1)]), b = new THREE.Vector3(...points[Math.min(K - 1, i + 1)]);
      const t = b.sub(a).normalize();
      const s = new THREE.Vector3().crossVectors(t, up).normalize();
      const w = new THREE.Vector3().crossVectors(s, t).normalize();
      up = w.clone();
      const r = typeof radius === 'function' ? radius(i / (K - 1)) : radius;
      for (let j = 0; j <= seg; j++) {
        const an = j / seg * TAU, c = Math.cos(an), sn = Math.sin(an);
        const nx = s.x * c + w.x * sn, ny = s.y * c + w.y * sn, nz = s.z * c + w.z * sn;
        const cc = colFn ? colFn(i / (K - 1), j / seg, ny) : col;
        this.vert(p.x + nx * r, p.y + ny * r, p.z + nz * r, nx, ny, nz, j / seg, i / (K - 1), cc, dat);
      }
    }
    for (let i = 0; i < K - 1; i++) for (let j = 0; j < seg; j++) {
      const a = base + i * (seg + 1) + j, b = a + seg + 1;
      this.tri(a, b, a + 1); this.tri(a + 1, b, b + 1);
    }
    return this;
  }
  // flat quad given four corners (counter-clockwise), uv rect [u0,v0,u1,v1]
  quad(p0, p1, p2, p3, uvr, col, dat, nrm) {
    let n = nrm;
    if (!n) {
      const a = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
      const b = new THREE.Vector3(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]);
      const c = a.cross(b).normalize(); n = [c.x, c.y, c.z];
    }
    const [u0, v0, u1, v1] = uvr;
    const i0 = this.vert(...p0, ...n, u0, v0, col, dat);
    const i1 = this.vert(...p1, ...n, u1, v0, col, dat);
    const i2 = this.vert(...p2, ...n, u1, v1, col, dat);
    const i3 = this.vert(...p3, ...n, u0, v1, col, dat);
    this.tri(i0, i1, i2); this.tri(i0, i2, i3);
    return this;
  }
  // leaf / flower card: centre c, half-axes ax (right) and ay (up), atlas tile, normal override
  card(c, ax, ay, tile, col, dat, nrm) {
    const p = (sx, sy) => [c[0] + ax[0] * sx + ay[0] * sy, c[1] + ax[1] * sx + ay[1] * sy, c[2] + ax[2] * sx + ay[2] * sy];
    return this.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), atlasRect(tile), col, dat, nrm);
  }
  // merge another Geo through a matrix
  merge(o, m) {
    const base = this.n;
    _m3.getNormalMatrix(m);
    for (let i = 0; i < o.n; i++) {
      _v.set(o.pos[i * 3], o.pos[i * 3 + 1], o.pos[i * 3 + 2]).applyMatrix4(m);
      _n.set(o.nrm[i * 3], o.nrm[i * 3 + 1], o.nrm[i * 3 + 2]).applyMatrix3(_m3).normalize();
      this.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, o.uv[i * 2], o.uv[i * 2 + 1],
        [o.col[i * 3], o.col[i * 3 + 1], o.col[i * 3 + 2]],
        [o.dat[i * 4], o.dat[i * 4 + 1], o.dat[i * 4 + 2], o.dat[i * 4 + 3]]);
    }
    for (let i = 0; i < o.idx.length; i++) this.idx.push(base + o.idx[i]);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aData', new THREE.Float32BufferAttribute(this.dat, 4));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
  get tris() { return this.idx.length / 3; }
}

const _geoCache = new Map();
function cachedGeo(key, make) {
  let g = _geoCache.get(key);
  if (!g) { g = make(); _geoCache.set(key, g); }
  return g;
}
function chamferBox(w, h, d, b) {
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const G = new Geo(), c = [1, 1, 1], t = [0, 0, 0, 0];
  const face = (o, u, v, n, du, dv) => {
    const P = (su, sv) => [o[0] + u[0] * su + v[0] * sv, o[1] + u[1] * su + v[1] * sv, o[2] + u[2] * su + v[2] * sv];
    G.quad(P(-du, -dv), P(du, -dv), P(du, dv), P(-du, dv), [0, 0, du * 2, dv * 2], c, t, n);
  };
  face([hw, 0, 0], [0, 0, -1], [0, 1, 0], [1, 0, 0], hd - b, hh - b);
  face([-hw, 0, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0], hd - b, hh - b);
  face([0, 0, hd], [1, 0, 0], [0, 1, 0], [0, 0, 1], hw - b, hh - b);
  face([0, 0, -hd], [-1, 0, 0], [0, 1, 0], [0, 0, -1], hw - b, hh - b);
  face([0, hh, 0], [1, 0, 0], [0, 0, -1], [0, 1, 0], hw - b, hd - b);
  face([0, -hh, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], hw - b, hd - b);
  // edge strips and corners
  const r2 = Math.SQRT1_2;
  const strip = (p0, p1, p2, p3, n) => G.quad(p0, p1, p2, p3, [0, 0, b, b], c, t, n);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const a = [sx * hw, 0, sz * (hd - b)], q = [sx * (hw - b), 0, sz * hd];
    const p0 = [a[0], -(hh - b), a[2]], p1 = [q[0], -(hh - b), q[2]], p2 = [q[0], hh - b, q[2]], p3 = [a[0], hh - b, a[2]];
    if (sx * sz > 0) strip(p1, p0, p3, p2, [sx * r2, 0, sz * r2]); else strip(p0, p1, p2, p3, [sx * r2, 0, sz * r2]);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const p0 = [sx * hw, sy * (hh - b), -(hd - b)], p1 = [sx * (hw - b), sy * hh, -(hd - b)];
    const p2 = [sx * (hw - b), sy * hh, hd - b], p3 = [sx * hw, sy * (hh - b), hd - b];
    if (sx * sy > 0) strip(p0, p1, p2, p3, [sx * r2, sy * r2, 0]); else strip(p3, p2, p1, p0, [sx * r2, sy * r2, 0]);
  }
  for (const sz of [-1, 1]) for (const sy of [-1, 1]) {
    const p0 = [-(hw - b), sy * (hh - b), sz * hd], p1 = [-(hw - b), sy * hh, sz * (hd - b)];
    const p2 = [hw - b, sy * hh, sz * (hd - b)], p3 = [hw - b, sy * (hh - b), sz * hd];
    if (sz * sy > 0) strip(p3, p2, p1, p0, [0, sy * r2, sz * r2]); else strip(p0, p1, p2, p3, [0, sy * r2, sz * r2]);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const a = [sx * hw, sy * (hh - b), sz * (hd - b)], e = [sx * (hw - b), sy * hh, sz * (hd - b)], f = [sx * (hw - b), sy * (hh - b), sz * hd];
    const n = [sx * 0.577, sy * 0.577, sz * 0.577];
    const i0 = G.vert(...a, ...n, 0, 0, c, t), i1 = G.vert(...e, ...n, 0, 0, c, t), i2 = G.vert(...f, ...n, 0, 0, c, t);
    if (sx * sy * sz > 0) G.tri(i0, i1, i2); else G.tri(i0, i2, i1);
  }
  const out = G.build();
  return out;
}

// ── surface nets: polygonise a signed distance function (negative inside) ──
function surfaceNets(sdf, min, max, cell) {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const val = new Float32Array(nx * ny * nz);
  const id = (x, y, z) => x + nx * (y + ny * z);
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++)
    val[id(x, y, z)] = sdf(min[0] + x * cell, min[1] + y * cell, min[2] + z * cell);
  const vid = new Int32Array(nx * ny * nz).fill(-1);
  const positions = [], normals = [], indices = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const eps = cell * 0.35;
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let mask = 0; const v = [];
    for (let k = 0; k < 8; k++) { const c = corners[k]; v[k] = val[id(x + c[0], y + c[1], z + c[2])]; if (v[k] < 0) mask |= 1 << k; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += corners[a][0] + (corners[b][0] - corners[a][0]) * t;
      sy += corners[a][1] + (corners[b][1] - corners[a][1]) * t;
      sz += corners[a][2] + (corners[b][2] - corners[a][2]) * t; cnt++;
    }
    const px = min[0] + (x + sx / cnt) * cell, py = min[1] + (y + sy / cnt) * cell, pz = min[2] + (z + sz / cnt) * cell;
    vid[id(x, y, z)] = positions.length / 3;
    positions.push(px, py, pz);
    const gx = sdf(px + eps, py, pz) - sdf(px - eps, py, pz);
    const gy = sdf(px, py + eps, pz) - sdf(px, py - eps, pz);
    const gz = sdf(px, py, pz + eps) - sdf(px, py, pz - eps);
    const l = Math.hypot(gx, gy, gz) || 1;
    normals.push(gx / l, gy / l, gz / l);
  }
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) { indices.push(a, c, b, a, d, c); } else { indices.push(a, b, c, a, c, d); }
  };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const a = val[id(x, y, z)] < 0, b = val[id(x + 1, y, z)] < 0;
    if (a !== b) quad(vid[id(x, y - 1, z - 1)], vid[id(x, y, z - 1)], vid[id(x, y, z)], vid[id(x, y - 1, z)], !a);
  }
  for (let z = 1; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const a = val[id(x, y, z)] < 0, b = val[id(x, y + 1, z)] < 0;
    if (a !== b) quad(vid[id(x - 1, y, z - 1)], vid[id(x - 1, y, z)], vid[id(x, y, z)], vid[id(x, y, z - 1)], !a);
  }
  for (let z = 0; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const a = val[id(x, y, z)] < 0, b = val[id(x, y, z + 1)] < 0;
    if (a !== b) quad(vid[id(x - 1, y - 1, z)], vid[id(x, y - 1, z)], vid[id(x, y, z)], vid[id(x - 1, y, z)], !a);
  }
  return { positions, normals, indices };
}
// SDF mesh appended to a Geo with a colour function (position, normal) -> rgb
function addSDF(geo, sdf, min, max, cell, colFn, dat, m) {
  const s = surfaceNets(sdf, min, max, cell);
  const base = geo.n;
  const M = m || new THREE.Matrix4();
  _m3.getNormalMatrix(M);
  for (let i = 0; i < s.positions.length; i += 3) {
    const lx = s.positions[i], ly = s.positions[i + 1], lz = s.positions[i + 2];
    const col = colFn(lx, ly, lz, s.normals[i], s.normals[i + 1], s.normals[i + 2]);
    _v.set(lx, ly, lz).applyMatrix4(M);
    _n.set(s.normals[i], s.normals[i + 1], s.normals[i + 2]).applyMatrix3(_m3).normalize();
    geo.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, lx * 0.5 + lz * 0.31, ly * 0.5, col, dat);
  }
  for (let i = 0; i < s.indices.length; i += 3) geo.tri(base + s.indices[i], base + s.indices[i + 1], base + s.indices[i + 2]);
  return geo;
}
// SDF primitives
const sdSphere = (x, y, z, r) => Math.sqrt(x * x + y * y + z * z) - r;
const sdEllipsoid = (x, y, z, rx, ry, rz) => {
  const k0 = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2);
  const k1 = Math.sqrt((x / (rx * rx)) ** 2 + (y / (ry * ry)) ** 2 + (z / (rz * rz)) ** 2);
  return k0 * (k0 - 1) / (k1 || 1e-6);
};
function sdCapsule(px, py, pz, a, b, ra, rb) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2];
  const h = sat((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz));
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - lerp(ra, rb, h);
}
const smin = (a, b, k) => { const h = sat(0.5 + 0.5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };
const smax = (a, b, k) => -smin(-a, -b, k);

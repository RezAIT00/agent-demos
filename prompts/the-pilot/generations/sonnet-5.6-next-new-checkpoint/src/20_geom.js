// ---------------------------------------------------------------------------
// hard-surface geometry kit. Every primitive carries an "edge" weight on its
// bevels so the shader can wear the paint off real edges.
// ---------------------------------------------------------------------------
class Prim {
  constructor() { this.p = []; this.n = []; this.e = []; this.i = []; }
  v(x, y, z, nx, ny, nz, e = 0) {
    const l = Math.hypot(nx, ny, nz) || 1;
    this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.e.push(e);
    return this.e.length - 1;
  }
  tri(a, b, c) {
    const p = this.p, n = this.n;
    const ax = p[b * 3] - p[a * 3], ay = p[b * 3 + 1] - p[a * 3 + 1], az = p[b * 3 + 2] - p[a * 3 + 2];
    const bx = p[c * 3] - p[a * 3], by = p[c * 3 + 1] - p[a * 3 + 1], bz = p[c * 3 + 2] - p[a * 3 + 2];
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    if (cx * cx + cy * cy + cz * cz < 1e-20) return;
    const d = cx * (n[a * 3] + n[b * 3] + n[c * 3]) + cy * (n[a * 3 + 1] + n[b * 3 + 1] + n[c * 3 + 1]) + cz * (n[a * 3 + 2] + n[b * 3 + 2] + n[c * 3 + 2]);
    if (d >= 0) this.i.push(a, b, c); else this.i.push(a, c, b);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
}

const _primCache = new Map();
function cached(key, fn) { let v = _primCache.get(key); if (!v) { v = fn(); _primCache.set(key, v); } return v; }

function pBox(w, h, d, c) {
  const P = new Prim();
  const hx = w / 2, hy = h / 2, hz = d / 2;
  c = Math.min(c, hx * 0.45, hy * 0.45, hz * 0.45);
  const H = [hx, hy, hz];
  const mk = (axis, s, u, v, e) => {
    // vertex on face (axis,s) at inset corner (u,v)
    const a1 = (axis + 1) % 3, a2 = (axis + 2) % 3;
    const p = [0, 0, 0], n = [0, 0, 0];
    p[axis] = s * H[axis]; p[a1] = u * (H[a1] - c); p[a2] = v * (H[a2] - c); n[axis] = s;
    return P.v(p[0], p[1], p[2], n[0], n[1], n[2], e);
  };
  // faces
  for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
    P.quad(mk(axis, s, -1, -1, 0), mk(axis, s, 1, -1, 0), mk(axis, s, 1, 1, 0), mk(axis, s, -1, 1, 0));
  }
  // edges: between face (a,sa) and face (b,sb), running along third axis
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, t = (a + 2) % 3;
    for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
      const vert = (face, st) => {
        const p = [0, 0, 0], n = [0, 0, 0];
        p[t] = st * (H[t] - c);
        if (face === 0) { p[a] = sa * H[a]; p[b] = sb * (H[b] - c); n[a] = sa; }
        else { p[a] = sa * (H[a] - c); p[b] = sb * H[b]; n[b] = sb; }
        return P.v(p[0], p[1], p[2], n[0], n[1], n[2], 1);
      };
      P.quad(vert(0, -1), vert(0, 1), vert(1, 1), vert(1, -1));
    }
  }
  // corners
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const a = P.v(sx * hx, sy * (hy - c), sz * (hz - c), sx, 0, 0, 1);
    const b = P.v(sx * (hx - c), sy * hy, sz * (hz - c), 0, sy, 0, 1);
    const d2 = P.v(sx * (hx - c), sy * (hy - c), sz * hz, 0, 0, sz, 1);
    P.tri(a, b, d2);
  }
  return P;
}

// generic lathe around +Y. profile: [[r, y, edge], ...] from top to bottom or any order
// consecutive segments with similar direction are smoothed.
function pLathe(profile, seg, arc = TAU, smoothAngle = 50 * DEG) {
  const P = new Prim();
  const m = profile.length - 1;
  const sn = [];
  for (let i = 0; i < m; i++) {
    const dr = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1];
    const l = Math.hypot(dr, dy) || 1;
    sn.push([-dy / l, dr / l]); // left normal
  }
  // orientation: make normals point away from the axis for profiles going downward
  const nAt = (i, end) => {
    const k = end ? i + 1 : i - 1;
    let [nr, ny] = sn[i];
    if (k >= 0 && k < m) {
      const dot = nr * sn[k][0] + ny * sn[k][1];
      if (dot > Math.cos(smoothAngle)) { nr += sn[k][0]; ny += sn[k][1]; const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l; }
    }
    return [nr, ny];
  };
  const full = Math.abs(arc - TAU) < 1e-6;
  for (let i = 0; i < m; i++) {
    const [r0, y0, e0] = profile[i], [r1, y1, e1] = profile[i + 1];
    const n0 = nAt(i, false), n1 = nAt(i, true);
    const row0 = [], row1 = [];
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * arc, ca = Math.cos(a), sa = Math.sin(a);
      row0.push(P.v(r0 * sa, y0, r0 * ca, n0[0] * sa, n0[1], n0[0] * ca, e0 || 0));
      row1.push(P.v(r1 * sa, y1, r1 * ca, n1[0] * sa, n1[1], n1[0] * ca, e1 || 0));
    }
    for (let s = 0; s < seg; s++) {
      const a = row0[s], b = row0[s + 1], c = row1[s + 1], d = row1[s];
      pushOriented(P, a, b, c); pushOriented(P, a, c, d);
    }
  }
  return P;
}
// lathe triangles: orient with normals
function pushOriented(P, a, b, c) { P.tri(a, b, c); }

function pCyl(r, h, seg, c, rTop = r) {
  c = Math.min(c, r * 0.4, rTop * 0.4, h * 0.4);
  const hy = h / 2;
  return pLathe([[0, hy, 0], [rTop - c, hy, 1], [rTop, hy - c, 1], [r, -hy + c, 1], [r - c, -hy, 1], [0, -hy, 0]], seg);
}
function pRing(ro, ri, h, seg, c) {
  c = Math.min(c, (ro - ri) * 0.4, h * 0.4);
  const hy = h / 2;
  return pLathe([[ri, hy - c, 1], [ri + c, hy, 1], [ro - c, hy, 1], [ro, hy - c, 1], [ro, -hy + c, 1], [ro - c, -hy, 1], [ri + c, -hy, 1], [ri, -hy + c, 1], [ri, hy - c, 1]], seg);
}
function pSphere(r, ws, hs, t0 = 0, t1 = PI, p0 = 0, p1 = TAU) {
  const P = new Prim();
  const rows = [];
  for (let j = 0; j <= hs; j++) {
    const th = t0 + (t1 - t0) * (j / hs), row = [];
    for (let i = 0; i <= ws; i++) {
      const ph = p0 + (p1 - p0) * (i / ws);
      const x = Math.sin(th) * Math.sin(ph), y = Math.cos(th), z = Math.sin(th) * Math.cos(ph);
      row.push(P.v(x * r, y * r, z * r, x, y, z, 0));
    }
    rows.push(row);
  }
  for (let j = 0; j < hs; j++) for (let i = 0; i < ws; i++) P.quad(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]);
  return P;
}
function pTorus(R, r, seg, tseg, arc = TAU) {
  const P = new Prim();
  const rows = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * arc, row = [];
    for (let j = 0; j <= tseg; j++) {
      const b = (j / tseg) * TAU;
      const nx = Math.cos(b) * Math.sin(a), ny = Math.sin(b), nz = Math.cos(b) * Math.cos(a);
      row.push(P.v((R + r * Math.cos(b)) * Math.sin(a), r * Math.sin(b), (R + r * Math.cos(b)) * Math.cos(a), nx, ny, nz, 0));
    }
    rows.push(row);
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < tseg; j++) P.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]);
  return P;
}
// extruded plate: outline in XZ (counter clockwise or not), thickness along Y, chamfered
function pPlate(pts, t, c) {
  const P = new Prim();
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const poly = area > 0 ? pts.slice() : pts.slice().reverse();
  const outN = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    outN.push([dz / l, -dx / l]);
  }
  const inset = poly.map((p, i) => {
    const n0 = outN[(i - 1 + n) % n], n1 = outN[i];
    let bx = n0[0] + n1[0], bz = n0[1] + n1[1];
    const l = Math.hypot(bx, bz) || 1; bx /= l; bz /= l;
    const cosH = Math.max(0.35, bx * n1[0] + bz * n1[1]);
    return [p[0] - (bx * c) / cosH, p[1] - (bz * c) / cosH];
  });
  const hy = t / 2;
  const contour = inset.map((p) => new THREE.Vector2(p[0], p[1]));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  for (const s of [1, -1]) {
    const idx = inset.map((p) => P.v(p[0], s * hy, p[1], 0, s, 0, 0));
    for (const tr of tris) P.tri(idx[tr[0]], idx[tr[1]], idx[tr[2]]);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, nx = outN[i][0], nz = outN[i][1];
    for (const s of [1, -1]) {
      // chamfer
      const a = P.v(inset[i][0], s * hy, inset[i][1], 0, s, 0, 1), b = P.v(inset[j][0], s * hy, inset[j][1], 0, s, 0, 1);
      const c2 = P.v(poly[j][0], s * (hy - c), poly[j][1], nx, 0, nz, 1), d = P.v(poly[i][0], s * (hy - c), poly[i][1], nx, 0, nz, 1);
      P.quad(a, b, c2, d);
    }
    const a = P.v(poly[i][0], hy - c, poly[i][1], nx, 0, nz, 0), b = P.v(poly[j][0], hy - c, poly[j][1], nx, 0, nz, 0);
    const c3 = P.v(poly[j][0], -hy + c, poly[j][1], nx, 0, nz, 0), d = P.v(poly[i][0], -hy + c, poly[i][1], nx, 0, nz, 0);
    P.quad(a, b, c3, d);
    // corner wedges
    const p = (i - 1 + n) % n;
    for (const s of [1, -1]) {
      const k0 = P.v(inset[i][0], s * hy, inset[i][1], 0, s, 0, 1);
      const k1 = P.v(poly[i][0], s * (hy - c), poly[i][1], outN[p][0], 0, outN[p][1], 1);
      const k2 = P.v(poly[i][0], s * (hy - c), poly[i][1], nx, 0, nz, 1);
      P.tri(k0, k1, k2);
    }
  }
  return P;
}
// tube along a list of Vector3 points (smoothed), radius may be a function of u
function pTube(points, radius, radial, segs, opts = {}) {
  const P = new Prim();
  const curve = points.length === 2 ? new THREE.LineCurve3(points[0], points[1]) : new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const frames = curve.computeFrenetFrames(segs, false);
  const len = curve.getLength();
  const rows = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, c = curve.getPointAt(u), N = frames.normals[i], B = frames.binormals[i], T = frames.tangents[i];
    let r = typeof radius === 'function' ? radius(u) : radius;
    let dr = 0;
    if (opts.rib) { const k = (u * len) / opts.rib * TAU; r *= 1 + 0.13 * Math.sin(k); dr = 0.13 * Math.cos(k) * TAU / opts.rib * (typeof radius === 'function' ? radius(u) : radius); }
    const row = [];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const dx = ca * N.x + sa * B.x, dy = ca * N.y + sa * B.y, dz = ca * N.z + sa * B.z;
      row.push(P.v(c.x + dx * r, c.y + dy * r, c.z + dz * r, dx - T.x * dr, dy - T.y * dr, dz - T.z * dr, 0));
    }
    rows.push(row);
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) P.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]);
  if (opts.caps) {
    for (const end of [0, segs]) {
      const u = end / segs, c = curve.getPointAt(u), T = frames.tangents[end].clone().multiplyScalar(end ? 1 : -1);
      const mid = P.v(c.x, c.y, c.z, T.x, T.y, T.z, 0);
      const ring = [];
      for (let j = 0; j <= radial; j++) { const k = rows[end][j]; ring.push(P.v(P.p[k * 3], P.p[k * 3 + 1], P.p[k * 3 + 2], T.x, T.y, T.z, 0)); }
      for (let j = 0; j < radial; j++) P.tri(mid, ring[j], ring[j + 1]);
    }
  }
  return P;
}
// socket-head / hex bolt with washer, unit radius 1, sitting on y=0
function pBolt() {
  return cached('bolt', () => {
    const P = pLathe([[0, 0.62, 0], [0.42, 0.62, 1], [0.45, 0.5, 1], [0.78, 0.78, 1], [0.78, 0.2, 1]], 6, TAU, 25 * DEG);
    const W = pLathe([[0.78, 0.22, 0], [1.05, 0.2, 1], [1.12, 0.12, 1], [1.12, -0.05, 0]], 10);
    appendPrim(P, W);
    return P;
  });
}
function pRivet() {
  return cached('rivet', () => pLathe([[0, 0.55, 0], [0.55, 0.45, 0], [0.9, 0.22, 0], [1.0, 0.0, 0], [1.0, -0.1, 0]], 8));
}
function appendPrim(a, b) {
  const base = a.e.length;
  for (const v of b.p) a.p.push(v);
  for (const v of b.n) a.n.push(v);
  for (const v of b.e) a.e.push(v);
  for (const v of b.i) a.i.push(v + base);
  return a;
}

// ---------------------------------------------------------------------------
// Builder: merge many primitives into one mesh with per-vertex material data
// ---------------------------------------------------------------------------
class Builder {
  constructor(seed = 1) {
    this.cap = 4096; this.icap = 8192; this.nv = 0; this.ni = 0;
    this.P = new Float32Array(this.cap * 3); this.N = new Int8Array(this.cap * 4);
    this.C = new Uint8Array(this.cap * 4); this.A = new Uint8Array(this.cap * 4);
    this.I = new Uint32Array(this.icap);
    this.r = rng(seed * 7919 + 13);
  }
  _grow(nv, ni) {
    if (nv > this.cap) {
      while (nv > this.cap) this.cap *= 2;
      const g = (a, k, T) => { const b = new T(this.cap * k); b.set(a); return b; };
      this.P = g(this.P, 3, Float32Array); this.N = g(this.N, 4, Int8Array); this.C = g(this.C, 4, Uint8Array); this.A = g(this.A, 4, Uint8Array);
    }
    if (ni > this.icap) { while (ni > this.icap) this.icap *= 2; const b = new Uint32Array(this.icap); b.set(this.I); this.I = b; }
  }
  // mat: {c:[linear rgb], r:roughness, m:material id, p:param(0..255), seed}
  add(prim, m, mat) {
    const nv = prim.e.length, ni = prim.i.length;
    this._grow(this.nv + nv, this.ni + ni);
    const e = m ? m.elements : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    // normal matrix (cofactor)
    const a00 = e[0], a01 = e[4], a02 = e[8], a10 = e[1], a11 = e[5], a12 = e[9], a20 = e[2], a21 = e[6], a22 = e[10];
    const c00 = a11 * a22 - a12 * a21, c01 = a12 * a20 - a10 * a22, c02 = a10 * a21 - a11 * a20;
    const c10 = a02 * a21 - a01 * a22, c11 = a00 * a22 - a02 * a20, c12 = a01 * a20 - a00 * a21;
    const c20 = a01 * a12 - a02 * a11, c21 = a02 * a10 - a00 * a12, c22 = a00 * a11 - a01 * a10;
    const det = a00 * c00 + a01 * c01 + a02 * c02;
    const flip = det < 0 ? -1 : 1;
    const col = mat.c, cr = lin2srgb8(col[0]), cg = lin2srgb8(col[1]), cb = lin2srgb8(col[2]);
    const rough = Math.round(255 * sat(mat.r === undefined ? 0.5 : mat.r));
    const mid = mat.m | 0, par = mat.p === undefined ? 0 : mat.p;
    const seed = mat.seed === undefined ? (this.r() * 256) | 0 : mat.seed;
    const P = this.P, N = this.N, C = this.C, A = this.A, pp = prim.p, pn = prim.n, pe = prim.e;
    let o = this.nv;
    for (let i = 0; i < nv; i++, o++) {
      const x = pp[i * 3], y = pp[i * 3 + 1], z = pp[i * 3 + 2];
      P[o * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      P[o * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      P[o * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const nx = pn[i * 3], ny = pn[i * 3 + 1], nz = pn[i * 3 + 2];
      let X = c00 * nx + c01 * ny + c02 * nz, Y = c10 * nx + c11 * ny + c12 * nz, Z = c20 * nx + c21 * ny + c22 * nz;
      const l = (flip * 127) / (Math.hypot(X, Y, Z) || 1);
      N[o * 4] = Math.round(X * l); N[o * 4 + 1] = Math.round(Y * l); N[o * 4 + 2] = Math.round(Z * l);
      C[o * 4] = cr; C[o * 4 + 1] = cg; C[o * 4 + 2] = cb; C[o * 4 + 3] = rough;
      A[o * 4] = mid; A[o * 4 + 1] = Math.round(pe[i] * 255); A[o * 4 + 2] = seed; A[o * 4 + 3] = par;
    }
    const I = this.I, base = this.nv;
    let k = this.ni;
    for (let i = 0; i < ni; i += 3) {
      I[k++] = base + prim.i[i];
      if (det < 0) { I[k++] = base + prim.i[i + 2]; I[k++] = base + prim.i[i + 1]; }
      else { I[k++] = base + prim.i[i + 1]; I[k++] = base + prim.i[i + 2]; }
    }
    this.nv += nv; this.ni += ni;
    return this;
  }
  // ---- convenience -------------------------------------------------------
  box(w, h, d, c, m, mat) { return this.add(pBox(w, h, d, c), m, mat); }
  cyl(r, h, seg, c, m, mat, rTop) { return this.add(cached(`cy${r},${h},${seg},${c},${rTop}`, () => pCyl(r, h, seg, c, rTop === undefined ? r : rTop)), m, mat); }
  ring(ro, ri, h, seg, c, m, mat) { return this.add(cached(`rg${ro},${ri},${h},${seg},${c}`, () => pRing(ro, ri, h, seg, c)), m, mat); }
  lathe(profile, seg, m, mat, arc) { return this.add(pLathe(profile, seg, arc), m, mat); }
  sphere(r, ws, hs, m, mat, t0, t1, p0, p1) { return this.add(pSphere(r, ws, hs, t0, t1, p0, p1), m, mat); }
  torus(R, r, seg, tseg, m, mat, arc) { return this.add(pTorus(R, r, seg, tseg, arc), m, mat); }
  plate(pts, t, c, m, mat) { return this.add(pPlate(pts, t, c), m, mat); }
  tube(points, r, radial, segs, mat, opts, m) { return this.add(pTube(points, r, radial, segs, opts || {}), m || null, mat); }
  bolt(p, n, r, mat) { return this.add(pBolt(), frameY(p, n, null, r), mat); }
  rivet(p, n, r, mat) { return this.add(pRivet(), frameY(p, n, null, r), mat); }
  // ring of bolts: centre c, axis n, radius R
  boltCircle(c, n, R, count, r, mat, phase = 0) {
    const a = n.clone().normalize();
    const u = new THREE.Vector3().crossVectors(a, Math.abs(a.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0)).normalize();
    const v = new THREE.Vector3().crossVectors(a, u);
    for (let i = 0; i < count; i++) {
      const t = (i / count) * TAU + phase;
      const p = c.clone().addScaledVector(u, Math.cos(t) * R).addScaledVector(v, Math.sin(t) * R);
      this.bolt(p, a, r, mat);
    }
    return this;
  }
  // row of bolts from a to b
  boltRow(a, b, n, count, r, mat) {
    for (let i = 0; i < count; i++) this.bolt(a.clone().lerp(b, count === 1 ? 0.5 : i / (count - 1)), n, r, mat);
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, this.nv * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, this.nv * 4), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.C.slice(0, this.nv * 4), 4, true));
    g.setAttribute('aPar', new THREE.BufferAttribute(this.A.slice(0, this.nv * 4), 4, false));
    g.setIndex(new THREE.BufferAttribute(this.I.slice(0, this.ni), 1));
    g.computeBoundingSphere();
    STATS.tris += this.ni / 3; STATS.verts += this.nv;
    return g;
  }
  mesh(material, name) {
    if (!this.nv) return new THREE.Group();
    const m = new THREE.Mesh(this.geometry(), material);
    m.name = name || '';
    m.matrixAutoUpdate = true;
    return m;
  }
}
const STATS = { tris: 0, verts: 0 };

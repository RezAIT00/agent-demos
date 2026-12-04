// ===================================================================================
// 03 GEOMETRY — procedural mesh builder (rigid-skinned parts with PBR material attrs)
// ===================================================================================
// material types (must match GLSL)
const MT = { PAINT: 0, STEEL: 1, CHROME: 2, RUBBER: 3, EMIT: 4, HAZARD: 5, GLASS: 6, CONCRETE: 7, OILY: 8, DECAL: 9, GRATE: 10, ROCK: 11, RUST: 12, SCREEN: 13, LAMP: 14 };
function mat(c, type = MT.PAINT, rough = 0.5, metal = 0, seed = 0) { return { c, type, rough, metal, seed }; }

class MeshBuilder {
  constructor() { this.pos = []; this.nrm = []; this.uv = []; this.ma = []; this.mb = []; this.bone = []; this.idx = []; this.vc = 0; this.bonesUsed = new Set(); }
  vert(p, n, uv, m, bone, edge) {
    this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.uv.push(uv[0], uv[1]);
    this.ma.push(m.c[0], m.c[1], m.c[2], m.type); this.mb.push(m.rough, m.metal, edge || 0, m.seed); this.bone.push(bone);
    return this.vc++;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
  // flat polygon (convex, ordered CCW seen from normal side)
  poly(pts, n, uvf, m, bone, edge) {
    const base = this.vc; for (const p of pts) this.vert(p, n, uvf(p), m, bone, edge);
    for (let i = 1; i < pts.length - 1; i++) this.tri(base, base + i, base + i + 1);
  }
  // ---- beveled box: xf {p,q} in bone space, size [sx,sy,sz] full extents ----
  box(bone, xf, size, m, bevel = 0.08) {
    const hx = size[0] / 2, hy = size[1] / 2, hz = size[2] / 2; const b = Math.min(bevel, hx * 0.45, hy * 0.45, hz * 0.45);
    const P = (x, y, z) => T.apply(xf, [x, y, z]); const N = (x, y, z) => V.norm(T.applyDir(xf, [x, y, z]));
    const faces = [ // axis, sign
      [0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
    const h = [hx, hy, hz], hi = [hx - b, hy - b, hz - b];
    for (const [ax, s] of faces) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3;
      const corner = (cu, cv) => { const c = [0, 0, 0]; c[ax] = s * h[ax]; c[u] = cu * hi[u]; c[v] = cv * hi[v]; return c; };
      let pts = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]; if (s < 0) pts.reverse();
      const nn = [0, 0, 0]; nn[ax] = s; const nw = N(nn[0], nn[1], nn[2]);
      const wp = pts.map(c => P(c[0], c[1], c[2]));
      const base = this.vc; for (let i = 0; i < 4; i++) { const c = pts[i]; this.vert(wp[i], nw, [c[u] + (ax == 1 ? 0 : 0), c[v]], m, bone, 0); }
      this.quad(base, base + 1, base + 2, base + 3);
    }
    if (b <= 0.001) return;
    // edge bevels: for each pair of axes (a1,a2) and signs
    for (let ax = 0; ax < 3; ax++) {
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3;
      for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
        // strip along axis ax, between face a1(s1) and face a2(s2)
        const pA = (t) => { const c = [0, 0, 0]; c[ax] = t * hi[ax]; c[a1] = s1 * h[a1]; c[a2] = s2 * hi[a2]; return c; };
        const pB = (t) => { const c = [0, 0, 0]; c[ax] = t * hi[ax]; c[a1] = s1 * hi[a1]; c[a2] = s2 * h[a2]; return c; };
        const nn = [0, 0, 0]; nn[a1] = s1; nn[a2] = s2; const nw = N(nn[0] * 0.7071, nn[1] * 0.7071, nn[2] * 0.7071);
        let q = [pA(-1), pA(1), pB(1), pB(-1)];
        // orientation check
        const e1 = V.sub(q[1], q[0]), e2 = V.sub(q[2], q[0]); if (V.dot(V.cross(e1, e2), nn) < 0) q.reverse();
        const base = this.vc; for (const c of q) this.vert(P(c[0], c[1], c[2]), nw, [c[ax], c[a1] + c[a2]], m, bone, 1);
        this.quad(base, base + 1, base + 2, base + 3);
      }
    }
    // corners
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      let q = [[sx * h[0], sy * hi[1], sz * hi[2]], [sx * hi[0], sy * h[1], sz * hi[2]], [sx * hi[0], sy * hi[1], sz * h[2]]];
      const nn = [sx, sy, sz]; const e1 = V.sub(q[1], q[0]), e2 = V.sub(q[2], q[0]); if (V.dot(V.cross(e1, e2), nn) < 0) q.reverse();
      const nw = N(sx * 0.577, sy * 0.577, sz * 0.577);
      const base = this.vc; for (const c of q) this.vert(P(c[0], c[1], c[2]), nw, [c[0] + c[2], c[1]], m, bone, 1);
      this.tri(base, base + 1, base + 2);
    }
  }
  // ---- cylinder / cone frustum between p0 and p1 (bone space) ----
  cyl(bone, p0, p1, r0, r1, segs, m, opts = {}) {
    const axis = V.sub(p1, p0); const L = V.len(axis); const d = V.norm(axis);
    let t1 = V.cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]); t1 = V.norm(t1); const t2 = V.cross(d, t1);
    const slope = (r0 - r1) / L;
    const ring = [];
    const base = this.vc;
    for (let i = 0; i <= segs; i++) {
      const a = i / segs * TAU + (opts.phase || 0); const c = Math.cos(a), s = Math.sin(a);
      const rd = V.add(V.mul(t1, c), V.mul(t2, s)); const n = V.norm(V.add(rd, V.mul(d, slope)));
      const circ = i / segs * TAU * (r0 + r1) * 0.5;
      this.vert(V.add(p0, V.mul(rd, r0)), n, [circ, 0], m, bone, opts.edge || 0);
      this.vert(V.add(p1, V.mul(rd, r1)), n, [circ, L], m, bone, opts.edge || 0);
    }
    for (let i = 0; i < segs; i++) { const a = base + i * 2; this.quad(a, a + 2, a + 3, a + 1); }
    const cap = (p, r, n, flip) => {
      if (r <= 0.0001) return; const cb = this.vc; const cm = opts.capMat || m;
      this.vert(p, n, [0, 0], cm, bone, 0);
      for (let i = 0; i <= segs; i++) { const a = i / segs * TAU + (opts.phase || 0); const rd = V.add(V.mul(t1, Math.cos(a)), V.mul(t2, Math.sin(a))); this.vert(V.add(p, V.mul(rd, r)), n, [Math.cos(a) * r, Math.sin(a) * r], cm, bone, opts.capEdge ? 1 : 0); }
      for (let i = 0; i < segs; i++) { if (flip) this.tri(cb, cb + 2 + i, cb + 1 + i); else this.tri(cb, cb + 1 + i, cb + 2 + i); }
    };
    if (opts.cap0 !== false) cap(p0, r0, V.neg(d), false);
    if (opts.cap1 !== false) cap(p1, r1, d, true);
  }
  // ---- extruded convex polygon (pts in local XY, CCW), depth along local Z, chamfered ----
  prism(bone, xf, pts, depth, m, bevel = 0.1) {
    const hz = depth / 2; const n = pts.length; const b = Math.min(bevel, hz * 0.45);
    // inset polygon
    const inset = pts.map((p, i) => {
      const a = pts[(i - 1 + n) % n], c = pts[(i + 1) % n];
      const e1 = V.norm([p[0] - a[0], p[1] - a[1], 0]), e2 = V.norm([c[0] - p[0], c[1] - p[1], 0]);
      const n1 = [e1[1], -e1[0]], n2 = [e2[1], -e2[0]]; let nx = n1[0] + n2[0], ny = n1[1] + n2[1]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const k = b / Math.max(0.3, nx * n1[0] + ny * n1[1]); return [p[0] - nx * k, p[1] - ny * k];
    });
    const P = (x, y, z) => T.apply(xf, [x, y, z]); const Nd = v => V.norm(T.applyDir(xf, v));
    // front/back
    this.poly(inset.map(p => P(p[0], p[1], hz)), Nd([0, 0, 1]), w => { const l = T.apply(T.inv(xf), w); return [l[0], l[1]]; }, m, bone, 0);
    this.poly(inset.slice().reverse().map(p => P(p[0], p[1], -hz)), Nd([0, 0, -1]), w => { const l = T.apply(T.inv(xf), w); return [l[0], l[1]]; }, m, bone, 0);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n], pi = inset[i], qi = inset[(i + 1) % n];
      const e = V.norm([q[0] - p[0], q[1] - p[1], 0]); const sn = [e[1], -e[0], 0]; const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      // side
      let base = this.vc; const ns = Nd(sn);
      this.vert(P(p[0], p[1], -hz + b), ns, [0, -hz + b], m, bone, 0); this.vert(P(q[0], q[1], -hz + b), ns, [L, -hz + b], m, bone, 0);
      this.vert(P(q[0], q[1], hz - b), ns, [L, hz - b], m, bone, 0); this.vert(P(p[0], p[1], hz - b), ns, [0, hz - b], m, bone, 0);
      this.quad(base, base + 1, base + 2, base + 3);
      // front chamfer
      base = this.vc; const nf = Nd(V.norm([sn[0], sn[1], 1]));
      this.vert(P(p[0], p[1], hz - b), nf, [0, 0], m, bone, 1); this.vert(P(q[0], q[1], hz - b), nf, [L, 0], m, bone, 1);
      this.vert(P(qi[0], qi[1], hz), nf, [L, b], m, bone, 1); this.vert(P(pi[0], pi[1], hz), nf, [0, b], m, bone, 1);
      this.quad(base, base + 1, base + 2, base + 3);
      base = this.vc; const nb = Nd(V.norm([sn[0], sn[1], -1]));
      this.vert(P(p[0], p[1], -hz + b), nb, [0, 0], m, bone, 1); this.vert(P(pi[0], pi[1], -hz), nb, [0, b], m, bone, 1);
      this.vert(P(qi[0], qi[1], -hz), nb, [L, b], m, bone, 1); this.vert(P(q[0], q[1], -hz + b), nb, [L, 0], m, bone, 1);
      this.quad(base, base + 1, base + 2, base + 3);
    }
  }
  sphere(bone, c, r, m, segs = 12, rings = 8, sy = 1) {
    const base = this.vc;
    for (let j = 0; j <= rings; j++) {
      const v = j / rings, th = v * PI; for (let i = 0; i <= segs; i++) {
        const u = i / segs, ph = u * TAU; const n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
        this.vert([c[0] + n[0] * r, c[1] + n[1] * r * sy, c[2] + n[2] * r], V.norm([n[0], n[1] / sy, n[2]]), [u * TAU * r, v * PI * r], m, bone, 0);
      }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < segs; i++) { const a = base + j * (segs + 1) + i, b2 = a + segs + 1; this.quad(a, a + 1, b2 + 1, b2); }
  }
  // tube along polyline (bone space), smooth
  tube(bone, pts, r, sides, m) {
    const base = this.vc; let prevT = null; let along = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]; const d = V.norm(V.sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
      let t1 = prevT ? V.norm(V.sub(prevT, V.mul(d, V.dot(prevT, d)))) : V.norm(V.cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      prevT = t1; const t2 = V.cross(d, t1); if (i > 0) along += V.dist(p, pts[i - 1]);
      for (let k = 0; k <= sides; k++) { const a = k / sides * TAU; const n = V.add(V.mul(t1, Math.cos(a)), V.mul(t2, Math.sin(a))); this.vert(V.madd(p, n, r), n, [k / sides * TAU * r, along], m, bone, 0); }
    }
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sides; k++) { const a = base + i * (sides + 1) + k, b2 = a + sides + 1; this.quad(a, b2, b2 + 1, a + 1); }
  }
  // a decal quad: center c, normal n, right vector rt, size w,h ; uv maps to atlas cell (seed = cell index)
  decal(bone, c, n, rt, w, h, cell, color, offs = 0.03) {
    const up = V.norm(V.cross(n, rt)); const r = V.norm(rt); const p = V.madd(c, n, offs);
    const m = mat(color, MT.DECAL, 0.55, 0, cell);
    const q = [V.add(V.madd(p, r, -w / 2), V.mul(up, -h / 2)), V.add(V.madd(p, r, w / 2), V.mul(up, -h / 2)), V.add(V.madd(p, r, w / 2), V.mul(up, h / 2)), V.add(V.madd(p, r, -w / 2), V.mul(up, h / 2))];
    const uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; const base = this.vc;
    for (let i = 0; i < 4; i++) this.vert(q[i], n, uv[i], m, bone, 0); this.quad(base, base + 1, base + 2, base + 3);
  }
  build() {
    const nv = this.vc;
    const mesh = makeVAO({
      aPos: { data: new Float32Array(this.pos), size: 3 }, aNrm: { data: new Float32Array(this.nrm), size: 3 }, aUV: { data: new Float32Array(this.uv), size: 2 },
      aMatA: { data: new Float32Array(this.ma), size: 4 }, aMatB: { data: new Float32Array(this.mb), size: 4 }, aBone: { data: new Float32Array(this.bone), size: 1 },
    }, new Uint32Array(this.idx));
    mesh.nverts = nv; mesh.ntris = this.idx.length / 3; return mesh;
  }
}
// rock mesh: deformed icosphere-like blob, returns {pos,nrm,idx}
function rockGeometry(seed, detail = 2, sharp = 0.5) {
  const rng = new RNG(seed);
  // icosahedron
  const t = (1 + Math.sqrt(5)) / 2;
  let vs = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(V.norm);
  let fs = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let d = 0; d < detail; d++) {
    const cache = {}; const nf = [];
    const mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (cache[k] !== undefined) return cache[k]; vs.push(V.norm(V.lerp(vs[a], vs[b], 0.5))); return cache[k] = vs.length - 1; };
    for (const [a, b, c] of fs) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    fs = nf;
  }
  // deform: planar cuts (fractured faces) + noise
  const planes = []; for (let i = 0; i < 7; i++) planes.push({ n: rng.unitVec(), d: rng.range(0.55, 0.85) });
  const sc = [rng.range(0.8, 1.3), rng.range(0.55, 0.9), rng.range(0.8, 1.25)];
  vs = vs.map(v => {
    let p = V.mulv(v, sc);
    for (const pl of planes) { const dd = V.dot(p, pl.n); if (dd > pl.d) p = V.madd(p, pl.n, -(dd - pl.d) * (0.6 + sharp * 0.4)); }
    const nz = vnoise2(p[0] * 2.3 + seed, p[2] * 2.3 + p[1] * 1.7) * 0.06;
    return V.mul(p, 1 + nz);
  });
  // flat shading (faceted fractured rock)
  const pos = [], nrm = [], idx = [];
  for (const [a, b, c] of fs) {
    let pa = vs[a], pb = vs[b], pc = vs[c]; let n = V.norm(V.cross(V.sub(pb, pa), V.sub(pc, pa)));
    if (V.dot(n, V.add(V.add(pa, pb), pc)) < 0) { n = V.neg(n); const tmp = pb; pb = pc; pc = tmp; }
    const base = pos.length / 3; pos.push(...pa, ...pb, ...pc); for (let i = 0; i < 3; i++) nrm.push(...n); idx.push(base, base + 1, base + 2);
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), idx: new Uint32Array(idx) };
}

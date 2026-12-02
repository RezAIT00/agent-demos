// ---------------------------------------------------------------- geometry builder
// Every surface in the house is emitted through this. Vertex layout:
//   position, normal, color (linear albedo tint), aDat = (matId, roughness, p1, p2), aUv (metres)
const MAT = {
  PLAIN: 0, PLASTER: 1, TILE: 2, STONE: 3, WOOD: 4, PAINT: 5, RUG: 6, BRASS: 7, CLAY: 8, BOOK: 9,
  ROOF: 10, CANVAS: 11, AZULEJO: 12, IRON: 13, FABRIC: 14, SOIL: 15, EMIT: 16, MARBLE: 17, LEAF: 18, FUR: 19,
};

class GB {
  constructor() {
    this.pos = []; this.nrm = []; this.col = []; this.dat = []; this.uv = []; this.idx = [];
    this.warp = null;                        // optional per-vertex warp attributes
    this.m = M4(); this.nm = new THREE.Matrix3(); this.stack = [];
    this.cur = { id: MAT.PLAIN, color: new THREE.Color(0.8, 0.8, 0.8), rough: 0.85, p1: 0, p2: 0 };
    this.warpCur = null;
  }
  mat(id, color, rough = 0.85, p1 = 0, p2 = 0) {
    this.cur = { id, color: rgb(color).clone(), rough, p1, p2 };
    return this;
  }
  push(m) {
    this.stack.push(this.m.clone());
    this.m.multiply(m);
    this.nm.getNormalMatrix(this.m);
    return this;
  }
  pop() { this.m = this.stack.pop(); this.nm.getNormalMatrix(this.m); return this; }
  at(x, y, z, yaw = 0, fn = null, s = 1) {
    this.push(frameM(x, y, z, yaw, s));
    if (fn) { fn(this); this.pop(); }
    return this;
  }
  within(m, fn) { this.push(m); fn(this); this.pop(); return this; }
  get count() { return this.pos.length / 3; }
  vert(p, n, u = 0, v = 0) {
    const q = p.clone().applyMatrix4(this.m);
    const k = n.clone().applyMatrix3(this.nm).normalize();
    this.pos.push(q.x, q.y, q.z); this.nrm.push(k.x, k.y, k.z);
    const c = this.cur;
    this.col.push(c.color.r, c.color.g, c.color.b);
    this.dat.push(c.id, c.rough, c.p1, c.p2);
    this.uv.push(u, v);
    if (this.warp) {
      const w = this.warpCur ? this.warpCur(q) : null;
      this.warp.push(...(w || [0, 0, 0, 0, 0, 0, 0]));
    }
    return this.count - 1;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  // Triangle with winding corrected so it faces the average vertex normal.
  triF(a, b, c) {
    const P = this.pos, N = this.nrm;
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
    const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az;
    const vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    const nx = N[a * 3] + N[b * 3] + N[c * 3], ny = N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1],
      nz = N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2];
    if (cx * nx + cy * ny + cz * nz < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  // Parametric grid: f(s,t) -> {p, n, u, v}
  surface(nu, nv, f) {
    const base = this.count;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const r = f(i / nu, j / nv);
        this.vert(r.p, r.n, r.u, r.v);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
        this.triF(a, b, d); this.triF(a, d, c);
      }
    }
    return this;
  }
  // Planar parallelogram; front face is eu x ev.
  plane(o, eu, ev, seg = 0.25, uv0 = V2(0, 0)) {
    const lu = eu.length(), lv = ev.length();
    const nu = Math.max(1, Math.ceil(lu / seg)), nv = Math.max(1, Math.ceil(lv / seg));
    const n = eu.clone().cross(ev).normalize();
    return this.surface(nu, nv, (s, t) => ({
      p: o.clone().addScaledVector(eu, s).addScaledVector(ev, t), n, u: uv0.x + s * lu, v: uv0.y + t * lv,
    }));
  }
  // Axis aligned box given by min/max corners. skip: string of faces to omit among "xXyYzZ".
  box(x0, y0, z0, x1, y1, z1, seg = 0.25, skip = '') {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const P = (x, y, z) => V3(x, y, z);
    if (!skip.includes('X')) this.plane(P(x1, y0, z1), V3(0, 0, -dz), V3(0, dy, 0), seg);
    if (!skip.includes('x')) this.plane(P(x0, y0, z0), V3(0, 0, dz), V3(0, dy, 0), seg);
    if (!skip.includes('Y')) this.plane(P(x0, y1, z1), V3(dx, 0, 0), V3(0, 0, -dz), seg);
    if (!skip.includes('y')) this.plane(P(x0, y0, z0), V3(dx, 0, 0), V3(0, 0, dz), seg);
    if (!skip.includes('Z')) this.plane(P(x0, y0, z1), V3(dx, 0, 0), V3(0, dy, 0), seg);
    if (!skip.includes('z')) this.plane(P(x1, y0, z0), V3(-dx, 0, 0), V3(0, dy, 0), seg);
    return this;
  }
  // Box with rounded edges, centred at (cx,cy,cz). Good highlights on furniture.
  rbox(cx, cy, cz, w, h, d, r = 0.02, seg = 0.3) {
    r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    const half = [w / 2, h / 2, d / 2];
    const axes = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
    const lines = (i) => {
      const a = half[i] - r, n = Math.max(1, Math.ceil((2 * a) / seg));
      const out = [-half[i], -half[i] + r * 0.35];
      for (let k = 0; k <= n; k++) out.push(-a + (2 * a * k) / n);
      out.push(half[i] - r * 0.35, half[i]);
      return out;
    };
    for (const [w0, u0, v0] of axes) {
      const lu = lines(u0), lv = lines(v0);
      for (const sign of [-1, 1]) {
        const base = this.count;
        for (let j = 0; j < lv.length; j++) {
          for (let i = 0; i < lu.length; i++) {
            const q = [0, 0, 0];
            q[w0] = sign * half[w0]; q[u0] = lu[i]; q[v0] = lv[j];
            const core = q.map((c, k) => clamp(c, -(half[k] - r), half[k] - r));
            const n = V3(q[0] - core[0], q[1] - core[1], q[2] - core[2]).normalize();
            const p = V3(core[0], core[1], core[2]).addScaledVector(n, r).add(V3(cx, cy, cz));
            this.vert(p, n, lu[i] + half[u0], lv[j] + half[v0]);
          }
        }
        for (let j = 0; j < lv.length - 1; j++) {
          for (let i = 0; i < lu.length - 1; i++) {
            const a = base + j * lu.length + i, b = a + 1, c = a + lu.length, e = c + 1;
            this.triF(a, b, e); this.triF(a, e, c);
          }
        }
      }
    }
    return this;
  }
  // Surface of revolution about +y. profile = [[r, y], ...]
  lathe(profile, segs = 20, cx = 0, cy = 0, cz = 0, sx = 1, sz = 1) {
    const pts = profile.map(([r, y]) => V2(r, y));
    const norms = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const t = b.clone().sub(a).normalize();
      return V2(t.y, -t.x);
    });
    let len = 0; const lens = pts.map((p, i) => (i ? (len += p.distanceTo(pts[i - 1])) : 0));
    for (let i = 0; i < pts.length - 1; i++) {
      // split rows at sharp creases so normals stay crisp
      const d0 = pts[i + 1].clone().sub(pts[i]).normalize();
      const flat = V2(d0.y, -d0.x);
      const n0 = norms[i].dot(flat) > 0.75 ? norms[i] : flat;
      const n1 = norms[i + 1].dot(flat) > 0.75 ? norms[i + 1] : flat;
      this.surface(segs, 1, (s, t) => {
        const a = s * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const p = t ? pts[i + 1] : pts[i], n = t ? n1 : n0;
        return {
          p: V3(cx + p.x * ca * sx, cy + p.y, cz + p.x * sa * sz),
          n: V3((n.x * ca) / sx, n.y, (n.x * sa) / sz).normalize(),
          u: s * TAU * Math.max(p.x, 0.05), v: t ? lens[i + 1] : lens[i],
        };
      });
    }
    return this;
  }
  cyl(cx, y0, cz, r, h, segs = 16, caps = true, r2 = r) {
    const prof = [[r, 0], [r2, h]];
    if (caps) { prof.unshift([0.0001, 0]); prof.push([0.0001, h]); }
    return this.lathe(prof, segs, cx, y0, cz);
  }
  ellipsoid(cx, cy, cz, rx, ry, rz, ws = 14, hs = 10) {
    return this.surface(ws, hs, (s, t) => {
      const a = s * TAU, b = (t - 0.5) * Math.PI;
      const x = Math.cos(b) * Math.cos(a), y = Math.sin(b), z = Math.cos(b) * Math.sin(a);
      return { p: V3(cx + x * rx, cy + y * ry, cz + z * rz), n: V3(x / rx, y / ry, z / rz).normalize(), u: s, v: t };
    });
  }
  // A lumpy crown of foliage: a sphere whose radius wanders, for trees seen from far off.
  clump(cx, cy, cz, rx, ry, rz, seed, ws = 11, hs = 8, rough = 0.34) {
    const bump = (a, b) => 1 + rough * (Math.sin(a * 3 + seed) * Math.sin(b * 4 + seed * 1.7) + 0.55 * Math.sin(a * 5 - seed * 2.3 + b * 3) * Math.cos(b * 2 + seed));
    const at = (s, t) => {
      const a = (s % 1) * TAU, b = (t - 0.5) * Math.PI, k = bump(a, b * 2) * (0.75 + 0.25 * Math.cos(b));
      return V3(cx + Math.cos(b) * Math.cos(a) * rx * k, cy + Math.sin(b) * ry * k, cz + Math.cos(b) * Math.sin(a) * rz * k);
    };
    return this.surface(ws, hs, (s, t) => {
      const p = at(s, t), du = at(s + 0.02, t).sub(at(s - 0.02 + 1, t)), dv = at(s, Math.min(1, t + 0.02)).sub(at(s, Math.max(0, t - 0.02)));
      let n = dv.cross(du);
      const out = p.clone().sub(V3(cx, cy, cz));
      if (n.lengthSq() < 1e-8) n = out.clone();
      if (n.dot(out) < 0) n.negate();
      return { p, n: n.normalize().lerp(out.normalize(), 0.35).normalize(), u: s * TAU * rx, v: t * ry * 3 };
    });
  }
  // Tube along a polyline with parallel-transport frames. radius: number or f(s 0..1)
  tube(points, radius, rs = 8, capEnds = true) {
    const rf = typeof radius === 'function' ? radius : () => radius;
    const n = points.length;
    const tang = points.map((p, i) => points[Math.min(n - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize());
    let nor = Math.abs(tang[0].y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0);
    nor.sub(tang[0].clone().multiplyScalar(nor.dot(tang[0]))).normalize();
    const frames = [];
    for (let i = 0; i < n; i++) {
      nor.sub(tang[i].clone().multiplyScalar(nor.dot(tang[i]))).normalize();
      frames.push([nor.clone(), tang[i].clone().cross(nor)]);
    }
    let len = 0; const lens = points.map((p, i) => (i ? (len += p.distanceTo(points[i - 1])) : 0));
    const base = this.count;
    for (let i = 0; i < n; i++) {
      const r = rf(n > 1 ? i / (n - 1) : 0);
      for (let k = 0; k <= rs; k++) {
        const a = (k / rs) * TAU;
        const d = frames[i][0].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames[i][1], Math.sin(a));
        this.vert(points[i].clone().addScaledVector(d, r), d, lens[i], (k / rs) * TAU * r);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      for (let k = 0; k < rs; k++) {
        const a = base + i * (rs + 1) + k, b = a + 1, c = a + rs + 1, d = c + 1;
        this.triF(a, b, d); this.triF(a, d, c);
      }
    }
    if (capEnds) {
      for (const [i, dir] of [[0, -1], [n - 1, 1]]) {
        const t = tang[i].clone().multiplyScalar(dir), r = rf(i / Math.max(1, n - 1));
        if (r < 0.003) continue;
        const c = this.vert(points[i], t, 0, 0);
        const ring = [];
        for (let k = 0; k <= rs; k++) {
          const a = (k / rs) * TAU;
          const d = frames[i][0].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames[i][1], Math.sin(a));
          ring.push(this.vert(points[i].clone().addScaledVector(d, r), t, 0, 0));
        }
        for (let k = 0; k < rs; k++) this.triF(c, ring[k], ring[k + 1]);
      }
    }
    return this;
  }
  // Flat 2D polygon (with holes) triangulated, refined to maxEdge, lifted by lift(x,y)->Vector3
  polygon(contour, holes, lift, normal, maxEdge = 0.25) {
    const c = contour.map((p) => V2(p[0], p[1]));
    const hs = (holes || []).map((h) => h.map((p) => V2(p[0], p[1])));
    const faces = THREE.ShapeUtils.triangulateShape(c, hs);
    const pts = c.concat(...hs);
    let tris = faces.map((f) => [f[0], f[1], f[2]]);
    const mid = new Map();
    const L2 = maxEdge * maxEdge;
    for (let pass = 0; pass < 14; pass++) {
      const key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a);
      const split = (a, b) => {
        if (pts[a].distanceToSquared(pts[b]) <= L2) return -1;
        const k = key(a, b);
        let m = mid.get(k);
        if (m === undefined) { m = pts.length; pts.push(pts[a].clone().add(pts[b]).multiplyScalar(0.5)); mid.set(k, m); }
        return m;
      };
      let changed = false;
      const out = [];
      for (const [a, b, d] of tris) {
        const ab = split(a, b), bd = split(b, d), da = split(d, a);
        const n = (ab >= 0) + (bd >= 0) + (da >= 0);
        if (!n) { out.push([a, b, d]); continue; }
        changed = true;
        if (n === 3) out.push([a, ab, da], [ab, b, bd], [da, bd, d], [ab, bd, da]);
        else if (n === 1) {
          if (ab >= 0) out.push([a, ab, d], [ab, b, d]);
          else if (bd >= 0) out.push([b, bd, a], [bd, d, a]);
          else out.push([d, da, b], [da, a, b]);
        } else {
          // two split edges: rotate so the unsplit edge is (d,a)
          let [p, q, r, pq, qr] = ab < 0 ? [b, d, a, bd, da] : bd < 0 ? [d, a, b, da, ab] : [a, b, d, ab, bd];
          out.push([pq, q, qr]);
          if (pts[p].distanceToSquared(pts[qr]) < pts[pq].distanceToSquared(pts[r])) out.push([p, pq, qr], [p, qr, r]);
          else out.push([p, pq, r], [pq, qr, r]);
        }
      }
      tris = out;
      if (!changed) break;
    }
    const base = this.count;
    const n = normal.clone().normalize();
    for (const p of pts) this.vert(lift(p.x, p.y), n, p.x, p.y);
    for (const [a, b, d] of tris) this.triF(base + a, base + b, base + d);
    return this;
  }
  // Extrude a 2D outline in the local XY plane through z0..z1. faces: 'f' front(+z) 'b' back 's' sides 'h' hole reveals
  extrude(contour, holes, z0, z1, seg = 0.25, faces = 'fbsh') {
    if (faces.includes('f')) this.polygon(contour, holes, (x, y) => V3(x, y, z1), V3(0, 0, 1), seg);
    if (faces.includes('b')) this.polygon(contour, holes, (x, y) => V3(x, y, z0), V3(0, 0, -1), seg);
    const side = (loop, inward) => {
      let area = 0;
      for (let i = 0; i < loop.length; i++) {
        const a = loop[i], b = loop[(i + 1) % loop.length];
        area += a[0] * b[1] - b[0] * a[1];
      }
      const s = (area > 0 ? 1 : -1) * (inward ? -1 : 1);
      let run = 0;
      for (let i = 0; i < loop.length; i++) {
        const a = loop[i], b = loop[(i + 1) % loop.length];
        const ex = b[0] - a[0], ey = b[1] - a[1], L = Math.hypot(ex, ey);
        if (L < 1e-5) continue;
        const n = V3((ey / L) * s, (-ex / L) * s, 0);
        const nu = Math.max(1, Math.ceil(L / seg)), nv = Math.max(1, Math.ceil((z1 - z0) / seg));
        const r0 = run;
        this.surface(nu, nv, (u, v) => ({ p: V3(a[0] + ex * u, a[1] + ey * u, z0 + (z1 - z0) * v), n, u: r0 + u * L, v: v * (z1 - z0) }));
        run += L;
      }
    };
    if (faces.includes('s')) side(contour, false);
    if (faces.includes('h')) for (const h of holes || []) side(h, true);
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aDat', new THREE.Float32BufferAttribute(this.dat, 4));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aGI', new THREE.Float32BufferAttribute(new Float32Array(this.count * 3), 3));
    if (this.warp) {
      const w = this.warp, n = this.count;
      const a = new Float32Array(n * 3), b = new Float32Array(n * 3), c = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 3; k++) { a[i * 3 + k] = w[i * 7 + k]; b[i * 3 + k] = w[i * 7 + 3 + k]; }
        c[i] = w[i * 7 + 6];
      }
      g.setAttribute('aWarpFrom', new THREE.BufferAttribute(a, 3));
      g.setAttribute('aWarpTo', new THREE.BufferAttribute(b, 3));
      g.setAttribute('aWarpW', new THREE.BufferAttribute(c, 1));
    }
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

// ---- 2D outlines -------------------------------------------------------------
// Arched opening outline, counter-clockwise, starting bottom-left. kind: round | horseshoe | pointed | flat
function archOutline(cx, y0, w, spring, kind = 'round', steps = 20) {
  const hw = w / 2, ys = y0 + spring;
  const pts = [[cx - hw, y0], [cx + hw, y0]];
  if (kind === 'flat') { pts.push([cx + hw, ys], [cx - hw, ys]); return pts; }
  if (kind === 'round') {
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI;
      pts.push([cx + Math.cos(a) * hw, ys + Math.sin(a) * hw]);
    }
  } else if (kind === 'horseshoe') {
    const k = hw * 0.42, R = Math.hypot(hw, k), a0 = -Math.asin(k / R);
    for (let i = 0; i <= steps + 6; i++) {
      const a = a0 + (i / (steps + 6)) * (Math.PI - 2 * a0);
      pts.push([cx + Math.cos(a) * R, ys + k + Math.sin(a) * R]);
    }
  } else if (kind === 'pointed') {
    const R = w * 0.72, off = R - hw, top = Math.sqrt(R * R - off * off), a1 = Math.atan2(top, off);
    const h = steps >> 1;
    for (let i = 0; i <= h; i++) { const a = (i / h) * a1; pts.push([cx - off + Math.cos(a) * R, ys + Math.sin(a) * R]); }
    for (let i = h - 1; i >= 0; i--) { const a = (i / h) * a1; pts.push([cx + off - Math.cos(a) * R, ys + Math.sin(a) * R]); }
  }
  return pts;
}
function archTop(w, spring, kind) {
  if (kind === 'flat') return spring;
  if (kind === 'round') return spring + w / 2;
  if (kind === 'horseshoe') { const hw = w / 2, k = hw * 0.42; return spring + k + Math.hypot(hw, k); }
  const R = w * 0.72, off = R - w / 2; return spring + Math.sqrt(R * R - off * off);
}
const rectOutline = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// Wall in its local XY plane (x0..x1, y0..y1), thickness z in [-th, 0] with the room face at z = 0.
// openings: {x, y, w, spring, kind}. Doors (y == y0) are notched into the outline.
function wall(g, x0, y0, x1, y1, th, openings = [], opt = {}) {
  const seg = opt.seg || 0.24;
  const doors = openings.filter((o) => Math.abs(o.y - y0) < 1e-4).sort((a, b) => a.x - b.x);
  const holes = openings.filter((o) => Math.abs(o.y - y0) >= 1e-4)
    .map((o) => archOutline(o.x, o.y, o.w, o.spring, o.kind));
  const contour = [[x0, y0]];
  for (const d of doors) {
    const o = archOutline(d.x, d.y, d.w, d.spring, d.kind);
    // walk the opening clockwise: bottom-left, up over the arch, down to bottom-right
    const loop = [o[0], ...o.slice(2).reverse(), o[1]];
    contour.push(...loop);
  }
  contour.push([x1, y0], [x1, y1], [x0, y1]);
  const clean = contour.filter((p, i) => {
    const q = contour[(i + 1) % contour.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4;
  });
  const faces = opt.faces || 'fbsh';
  g.extrude(clean, holes, -th, 0, seg, faces);
  // Doors are notched into the outline, so their jambs belong to the outline's sides. A wall built
  // without those sides still needs its doorway lined, or you can see straight into the masonry.
  if (!faces.includes('s')) {
    for (const d of doors) g.extrude([], [archOutline(d.x, d.y - 0.006, d.w, d.spring + 0.006, d.kind)], -th, 0, seg, 'h');
  }
  return g;
}

// Moulded trim running around an arched opening (voussoirs with alternating tone for Moorish arches).
// `inset` keeps the stones back from the edge of the opening, for doorways that are also seen from behind.
function archTrim(g, o, band = 0.16, depth = 0.05, colA = '#b4533a', colB = '#efe2cc', n = 17, z = 0, inset = 0.002) {
  const pts = archOutline(o.x, o.y, o.w, o.spring, o.kind, 48).slice(1);   // from bottom-right, over, to bottom-left
  pts.push([o.x - o.w / 2, o.y]);
  const top = pts.filter((p) => p[1] >= o.y + o.spring - 1e-4);
  const cum = [0];
  for (let i = 1; i < top.length; i++) cum.push(cum[i - 1] + Math.hypot(top[i][0] - top[i - 1][0], top[i][1] - top[i - 1][1]));
  const total = cum[cum.length - 1];
  const at = (s) => {
    let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
    const f = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
    return [lerp(top[i - 1][0], top[i][0], f), lerp(top[i - 1][1], top[i][1], f)];
  };
  const normalAt = (s) => {
    const a = at(Math.max(0, s - 0.03)), b = at(Math.min(total, s + 0.03));
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    return [dy / L, -dx / L];
  };
  for (let k = 0; k < n; k++) {
    const s0 = (k / n) * total, s1 = ((k + 1) / n) * total;
    const inner = [], outer = [];
    for (let j = 0; j <= 3; j++) {
      const s = lerp(s0, s1, j / 3), p = at(s), nn = normalAt(s);
      inner.push([p[0] + nn[0] * inset, p[1] + nn[1] * inset]);
      outer.push([p[0] + nn[0] * band, p[1] + nn[1] * band]);
    }
    const poly = inner.concat(outer.reverse());
    g.mat(MAT.PLASTER, k % 2 ? colB : colA, 0.8);
    g.extrude(poly, [], z - 0.01, z + depth, 0.2, 'fsh');
  }
}

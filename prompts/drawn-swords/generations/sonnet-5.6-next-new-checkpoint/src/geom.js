// Mesh building: lofted tubes, ellipsoids, ribbons and grids, all generated from the rig each frame.

const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  // rotate v about unit axis k by angle a
  rot: (v, k, a) => {
    const c = Math.cos(a), s = Math.sin(a), d = (k[0] * v[0] + k[1] * v[1] + k[2] * v[2]) * (1 - c);
    return [v[0] * c + (k[1] * v[2] - k[2] * v[1]) * s + k[0] * d, v[1] * c + (k[2] * v[0] - k[0] * v[2]) * s + k[1] * d, v[2] * c + (k[0] * v[1] - k[1] * v[0]) * s + k[2] * d];
  },
};

// Catmull-Rom through 3D points.
function curve3(pts, n) {
  const out = [], m = pts.length;
  if (m === 2) { for (let i = 0; i <= n; i++) out.push(V.lerp(pts[0], pts[1], i / n)); return out; }
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * (m - 1);
    const k = Math.min(m - 2, Math.floor(u)), t = u - k;
    const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(m - 1, k + 2)];
    const t2 = t * t, t3 = t2 * t;
    const q = [0, 0, 0];
    for (let j = 0; j < 3; j++) q[j] = 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3);
    out.push(q);
  }
  return out;
}
// value along a list of keys evenly spaced on 0..1
function along(vals, u) {
  const m = vals.length - 1;
  const x = clamp(u) * m, k = Math.min(m - 1, Math.floor(x)), t = x - k;
  return vals[k] + (vals[k + 1] - vals[k]) * t;
}

class MB {
  constructor() { this.p = []; this.n = []; this.uv = []; this.id = []; this.f = []; this.i = []; this.c = 0; }
  v(p, n, u, v, id, f = 0) {
    this.p.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    this.uv.push(u, v);
    this.id.push(id);
    this.f.push(f);
    return this.c++;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, d, d, b, c); }

  // Tube along a path. radii(u, angle) -> [rx, ry]; side is the direction of angle 0.
  loft(path, radii, o = {}) {
    const N = path.length, S = o.sides || 16, id = o.id || 1;
    const rings = [];
    let prevS = null;
    for (let i = 0; i < N; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(N - 1, i + 1)];
      const T = V.norm(V.sub(b, a));
      let ref = typeof o.side === 'function' ? o.side(i / (N - 1)) : o.side || prevS || (Math.abs(T[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]);
      let s = V.sub(ref, V.mul(T, V.dot(ref, T)));
      if (V.len(s) < 1e-4) s = prevS || [1, 0, 0];
      s = V.norm(s);
      prevS = s;
      rings.push({ c: path[i], T, S: s, B: V.cross(T, s), u: i / (N - 1) });
    }
    const caps = o.caps ?? 3;
    const full = [];
    const capLen = (r, which) => (which ? o.cap1 ?? 1 : o.cap0 ?? 1) * Math.min(r[0], r[1]);
    if (caps && o.cap0 !== 0) {
      const g = rings[0], r = radii(0, 0), L = capLen(r, 0);
      for (let k = caps; k >= 1; k--) {
        const t = (k / caps) * (Math.PI / 2);
        full.push({ ...g, c: V.mad(g.c, g.T, -Math.sin(t) * L), s: Math.max(0.02, Math.cos(t)), nt: -Math.sin(t) });
      }
    }
    for (const g of rings) full.push({ ...g, s: 1, nt: 0 });
    if (caps && o.cap1 !== 0) {
      const g = rings[N - 1], r = radii(1, 0), L = capLen(r, 1);
      for (let k = 1; k <= caps; k++) {
        const t = (k / caps) * (Math.PI / 2);
        full.push({ ...g, c: V.mad(g.c, g.T, Math.sin(t) * L), s: Math.max(0.02, Math.cos(t)), nt: Math.sin(t) });
      }
    }
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU;
    const base = this.c;
    for (let i = 0; i < full.length; i++) {
      const g = full[i];
      const [b0, b1] = o.arc ? o.arc(g.u) : [a0, a1];
      for (let j = 0; j <= S; j++) {
        const ang = b0 + (j / S) * (b1 - b0);
        const [rx, ry] = radii(g.u, ang);
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const q = [g.c[0] + (g.S[0] * ca * rx + g.B[0] * sa * ry) * g.s, g.c[1] + (g.S[1] * ca * rx + g.B[1] * sa * ry) * g.s, g.c[2] + (g.S[2] * ca * rx + g.B[2] * sa * ry) * g.s];
        let nx = g.S[0] * ca / rx + g.B[0] * sa / ry, ny = g.S[1] * ca / rx + g.B[1] * sa / ry, nz = g.S[2] * ca / rx + g.B[2] * sa / ry;
        const l = Math.hypot(nx, ny, nz) || 1;
        const k = Math.sqrt(Math.max(0, 1 - g.nt * g.nt));
        const n = [(nx / l) * k + g.T[0] * g.nt, (ny / l) * k + g.T[1] * g.nt, (nz / l) * k + g.T[2] * g.nt];
        this.v(q, n, j / S, g.u, id, 0);
      }
    }
    const row = S + 1;
    for (let i = 0; i < full.length - 1; i++) {
      for (let j = 0; j < S; j++) {
        if (o.skip && o.skip(full[i].u, a0 + ((j + 0.5) / S) * (a1 - a0))) continue;
        const a = base + i * row + j, b = a + 1, c = a + row, d = c + 1;
        this.tri(a, b, c);
        this.tri(c, b, d);
      }
    }
  }
  // Ellipsoid in an arbitrary frame [x, y, z].
  ball(c, r, o = {}) {
    const F = o.frame || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const la = o.lat || 10, lo = o.lon || 14, id = o.id || 1;
    const base = this.c;
    for (let i = 0; i <= la; i++) {
      const th = (i / la) * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      for (let j = 0; j <= lo; j++) {
        const ph = (j / lo) * TAU;
        let d = [st * Math.cos(ph), -ct, st * Math.sin(ph)];
        let k = 1;
        if (o.bump) k = o.bump(d);
        const l = [d[0] * r[0] * k, d[1] * r[1] * k, d[2] * r[2] * k];
        const nl = V.norm([d[0] / r[0], d[1] / r[1], d[2] / r[2]]);
        const q = [c[0] + F[0][0] * l[0] + F[1][0] * l[1] + F[2][0] * l[2], c[1] + F[0][1] * l[0] + F[1][1] * l[1] + F[2][1] * l[2], c[2] + F[0][2] * l[0] + F[1][2] * l[1] + F[2][2] * l[2]];
        const n = [F[0][0] * nl[0] + F[1][0] * nl[1] + F[2][0] * nl[2], F[0][1] * nl[0] + F[1][1] * nl[1] + F[2][1] * nl[2], F[0][2] * nl[0] + F[1][2] * nl[1] + F[2][2] * nl[2]];
        this.v(q, n, j / lo, i / la, id, 0);
      }
    }
    const row = lo + 1;
    // ph increases from +x toward +z, so wind this way to face outwards
    const flip = V.dot(V.cross(F[0], F[1]), F[2]) < 0;
    for (let i = 0; i < la; i++) {
      for (let j = 0; j < lo; j++) {
        const a = base + i * row + j, b = a + 1, cc = a + row, d = cc + 1;
        if (!flip) { this.tri(a, cc, b); this.tri(b, cc, d); } else { this.tri(a, b, cc); this.tri(b, d, cc); }
      }
    }
  }
  // Sheet through a grid of points [row][col]; smooth normals; double sided in the material.
  sheet(grid, o = {}) {
    const R = grid.length, C = grid[0].length, id = o.id || 1;
    const base = this.c;
    for (let i = 0; i < R; i++) {
      for (let j = 0; j < C; j++) {
        const du = V.sub(grid[i][Math.min(C - 1, j + 1)], grid[i][Math.max(0, j - 1)]);
        const dv = V.sub(grid[Math.min(R - 1, i + 1)][j], grid[Math.max(0, i - 1)][j]);
        let n = V.norm(V.cross(du, dv));
        if (o.flip) n = V.mul(n, -1);
        this.v(grid[i][j], n, j / (C - 1), i / (R - 1), id, 0);
      }
    }
    for (let i = 0; i < R - 1; i++) {
      for (let j = 0; j < C - 1; j++) {
        const a = base + i * C + j, b = a + 1, c = a + C, d = c + 1;
        if (!o.flip) { this.tri(a, b, c); this.tri(c, b, d); } else { this.tri(a, c, b); this.tri(c, d, b); }
      }
    }
  }
  // Flat strip following a path. wide(u) is full width; across(u, T) the width direction.
  ribbon(path, wide, across, o = {}) {
    const grid = [];
    const N = path.length;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const T = V.norm(V.sub(path[Math.min(N - 1, i + 1)], path[Math.max(0, i - 1)]));
      let a = across(u, T);
      a = V.norm(V.sub(a, V.mul(T, V.dot(a, T))));
      const w = wide(u) / 2;
      grid.push([V.mad(path[i], a, -w), path[i], V.mad(path[i], a, w)]);
    }
    this.sheet(grid, o);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aId', new THREE.Float32BufferAttribute(this.id, 1));
    g.setAttribute('aFace', new THREE.Float32BufferAttribute(this.f, 1));
    g.setIndex(this.c > 65000 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    return g;
  }
}

// Smooth value noise in 3D for sculpting.
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const s = (t) => t * t * (3 - 2 * t);
  const h = (i, j, k) => hash((i * 374761393 + j * 668265263 + k * 1440662683) | 0);
  const u = s(xf), v = s(yf), w = s(zf);
  const a = lerp(lerp(h(xi, yi, zi), h(xi + 1, yi, zi), u), lerp(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v);
  const b = lerp(lerp(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), lerp(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v);
  return lerp(a, b, w) * 2 - 1;
}

// ---------- meshes, all from code. vertex = pos3 normal3 attr4 (u, v, material, extra)
const MESH = { v: [], i: [], r: {} };
function addMesh(name, verts, idx) { const base = MESH.v.length / 10, first = MESH.i.length; for (const x of verts) MESH.v.push(x); for (const k of idx) MESH.i.push(k + base); MESH.r[name] = { first, count: idx.length }; }
class MB { constructor() { this.v = []; this.i = []; }
  get n() { return this.v.length / 10; }
  vert(p, n, u = 0, v = 0, m = 0, e = 0) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, m, e); return this.n - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d, m = 0, e = 0, uv = [0, 0, 1, 0, 1, 1, 0, 1]) { const n = V.norm(V.cross(V.sub(b, a), V.sub(d, a))), k = this.n; [a, b, c, d].forEach((p, i) => this.vert(p, n, uv[i * 2], uv[i * 2 + 1], m, e)); this.tri(k, k + 1, k + 2); this.tri(k, k + 2, k + 3); }
  box(c, h, m = 0, e = 0) { const [x, y, z] = c, [a, b, d] = h, P = (i, j, k) => [x + i * a, y + j * b, z + k * d]; const q = (A, B, C, D, w, t) => this.quad(A, B, C, D, m, e, [0, 0, w, 0, w, t, 0, t]);
    q(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), 2 * a, 2 * b); q(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), 2 * a, 2 * b); q(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), 2 * d, 2 * b); q(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), 2 * d, 2 * b); q(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), 2 * a, 2 * d); q(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), 2 * a, 2 * d); }
  tube(path, rad, seg = 8, m = 0, e = 0, cap = true) { // path of points, radius per point
    let up = [0, 1, 0]; const rings = []; path.forEach((p, i) => { const t = V.norm(V.sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)])); if (Math.abs(V.dot(t, up)) > .95) up = [1, 0, 0]; const s = V.norm(V.cross(up, t)), q = V.cross(t, s); up = q; const r = typeof rad === 'function' ? rad(i / (path.length - 1)) : rad, ring = []; for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, n = V.add(V.mul(s, Math.cos(a)), V.mul(q, Math.sin(a))); ring.push(this.vert(V.mad(p, n, r), n, k / seg, i, m, e)); } rings.push(ring); });
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < seg; k++) { this.tri(rings[i][k], rings[i][k + 1], rings[i + 1][k + 1]); this.tri(rings[i][k], rings[i + 1][k + 1], rings[i + 1][k]); }
    if (cap) [[0, -1], [path.length - 1, 1]].forEach(([i, s]) => { const t = V.mul(V.norm(V.sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)])), s), c = this.vert(path[i], t, 0, 0, m, e), R = rings[i].map(k => this.vert(this.v.slice(k * 10, k * 10 + 3), t, 0, 0, m, e)); for (let k = 0; k < seg; k++) s > 0 ? this.tri(c, R[k], R[k + 1]) : this.tri(c, R[k + 1], R[k]); }); }
  grid(nu, nv, f, m = 0, e = 0, flip = false) { const b = this.n, P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), h = 1e-3, pu = f(Math.min(u + h, 1), v), mu = f(Math.max(u - h, 0), v), pv = f(u, Math.min(v + h, 1)), mv = f(u, Math.max(v - h, 0)); let n = V.norm(V.cross(V.sub(pu, mu), V.sub(pv, mv))); if (flip) n = V.mul(n, -1); this.vert(p, n, u, v, typeof m === 'function' ? m(u, v) : m, e); } const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * w + i; flip ? (this.tri(a, a + w + 1, a + 1), this.tri(a, a + w, a + w + 1)) : (this.tri(a, a + 1, a + w + 1), this.tri(a, a + w + 1, a + w)); } }
  done(name) { addMesh(name, this.v, this.i); } }
// surface nets: turn a signed distance function into a smooth mesh. matf(p) -> [material, extra]
function netMesh(name, sdf, lo, hi, n, matf) {
  const d = [0, 1, 2].map(i => Math.max(4, Math.round(n * (hi[i] - lo[i]) / Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2])))), c = [0, 1, 2].map(i => (hi[i] - lo[i]) / d[i]), [X, Y, Z] = d.map(v => v + 1), F = new Float32Array(X * Y * Z), id = new Int32Array(X * Y * Z).fill(-1), m = new MB(), at = (i, j, k) => i + X * (j + Y * k);
  for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) F[at(i, j, k)] = sdf([lo[0] + i * c[0], lo[1] + j * c[1], lo[2] + k * c[2]]);
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) { const v = []; let neg = 0; for (let b = 0; b < 8; b++) { const f = F[at(i + (b & 1), j + (b >> 1 & 1), k + (b >> 2))]; v.push(f); neg += f < 0; } if (!neg || neg === 8) continue; let x = 0, y = 0, z = 0, q = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); q++; }
    const p = [lo[0] + (i + x / q) * c[0], lo[1] + (j + y / q) * c[1], lo[2] + (k + z / q) * c[2]], h = c[0] * .6, nn = V.norm([0, 1, 2].map(a => { const u = p.slice(), w = p.slice(); u[a] += h; w[a] -= h; return sdf(u) - sdf(w); })), [mt, ex] = matf ? matf(p) : [0, 0]; id[at(i, j, k)] = m.vert(p, nn, p[0], p[1], mt, ex); }
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const a = F[at(i, j, k)] < 0; const q = (b, A, B, C, D) => { if (a === b) return; a ? (m.tri(A, B, C), m.tri(A, C, D)) : (m.tri(A, C, B), m.tri(A, D, C)); };
    q(F[at(i + 1, j, k)] < 0, id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)]); q(F[at(i, j + 1, k)] < 0, id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)]); q(F[at(i, j, k + 1)] < 0, id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)]); }
  m.done(name); return m;
}
const sd = { ell: (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]); return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1; },
  cap: (p, a, b, r0, r1 = r0) => { const pa = V.sub(p, a), ba = V.sub(b, a), h = clamp(V.dot(pa, ba) / V.dot(ba, ba)); return V.len(V.mad(pa, ba, -h)) - mix(r0, r1, h); },
  sm: (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; } };
function goatSDF(p0) { // facing +x, feet at y=0, about 1.5 tall at the head. Left/right symmetric in z
  const z = Math.abs(p0[2]), p = [p0[0], p0[1], z], q = p0, S = sd; let d = S.ell(p, [0, .80, 0], [.52, .27, .23]); d = S.sm(d, S.ell(p, [.30, .82, 0], [.26, .29, .22]), .12); d = S.sm(d, S.ell(p, [-.38, .84, 0], [.22, .25, .21]), .12); d = S.sm(d, S.ell(p, [.02, .70, 0], [.36, .22, .22]), .1);
  d = S.sm(d, S.cap(p, [.42, .92, 0], [.68, 1.30, 0], .16, .105), .12);
  const leg = (x, kx, fx) => { let e = S.cap(p, [x, .72, .13], [kx, .40, .135], .105, .058); e = S.sm(e, S.cap(p, [kx, .40, .135], [fx, .10, .135], .05, .040), .04); e = S.sm(e, S.ell(p, [kx, .40, .135], [.055, .06, .052]), .03); return e; };
  d = S.sm(d, leg(.34, .36, .35), .07); d = S.sm(d, leg(-.40, -.47, -.42), .07);
  let h = S.ell(p, [.78, 1.36, 0], [.19, .135, .115]); h = S.sm(h, S.cap(p, [.86, 1.33, 0], [1.03, 1.22, 0], .088, .066), .07); d = S.sm(d, h, .08);
  d = S.sm(d, S.ell(p, [.86, 1.395, .085], [.05, .045, .04]), .03); // brow
  { const a = [.70, 1.40, .10], b = [.60, 1.36, .30]; const e = S.cap(p, a, b, .030, .052); const f = Math.max(e, Math.abs((p[1] - 1.385) + (p[2] - .1) * .18) - .022); d = S.sm(d, f, .02); } // ears out sideways
  d = S.sm(d, S.cap(p, [-.56, .98, 0], [-.70, 1.14, 0], .055, .03), .05); d = S.sm(d, S.cap(p, [.97, 1.16, 0], [.95, .98, 0], .042, .008), .03); // tail, beard
  return d;
}
function buildMeshes() {
  // tower: perimeter 32 x 24 rows, parapet and sunk roof. pos = (perimeter 0..1, row 0..1, part)
  const tower = (name, seg, rows) => { const m = new MB(); for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) m.vert([i / seg, j / rows, 0], [0, 0, 1], 1, 0); const w = seg + 1; for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * w + i; m.tri(a, a + 1, a + w + 1); m.tri(a, a + w + 1, a + w); }
    const ring = (s, y) => { const b = m.n; for (let i = 0; i <= seg; i++) m.vert([i / seg, 1, 1], [0, 1, 0], s, y); return b; }; const A = ring(1, 0), B = ring(.93, 0), C = ring(.93, -1), D = ring(.5, -1), G = ring(0, -1); [[A, B], [B, C], [C, D], [D, G]].forEach(([a, b]) => { for (let i = 0; i < seg; i++) { m.tri(a + i, a + i + 1, b + i + 1); m.tri(a + i, b + i + 1, b + i); } }); m.done(name); };
  tower('tower', 32, 24); tower('house', 4, 1);
  { const m = new MB(); m.box([0, 0, 0], [.5, .5, .5]); m.done('box'); }
  { const m = new MB(); m.tube([[0, -.5, 0], [0, .5, 0]], .5, 12); m.done('cyl'); }
  // tree: a lumpy ball on a short trunk
  { const m = new MB(), R = rng(9); const nu = 9, nv = 6; m.grid(nu, nv, (u, v) => { const a = u * TAU, b = (v - .5) * Math.PI, r = .5 * (1 + .16 * Math.sin(a * 3 + b * 4) + .1 * Math.sin(a * 5 - b * 3)); return [Math.cos(a) * Math.cos(b) * r, .62 + Math.sin(b) * r * 1.08, -Math.sin(a) * Math.cos(b) * r]; }, 0, 0); m.tube([[0, -.1, 0], [0, .3, 0]], .05, 5, 1, 0, false); m.done('tree'); }
  // yacht, 40 m long, bow toward +x. materials: 2 hull 3 deck 4 sail 5 mast 6 stripe
  { const m = new MB(); const hull = (u, v) => { const x = mix(-19, 21, u), w = 5.2 * Math.pow(Math.sin(Math.PI * clamp(u * .86 + .14)), .75) * (u > .97 ? (1 - u) / .03 : 1), a = (v - .5) * Math.PI * 1.0, dp = 3.2 * Math.pow(Math.sin(Math.PI * clamp(u * .9 + .06)), .6), top = 3 + 1.5 * u * u; const s = Math.sin(a), c = Math.cos(a); return [x + (1 - c) * 1.6 * u, mix(top, -dp, Math.pow(c, .8)), w * Math.sign(s) * Math.pow(Math.abs(s), .7)]; };
    m.grid(28, 14, hull, (u, v) => 2, 0, true); m.grid(28, 2, (u, v) => { const a = hull(u, 0), b = hull(u, 1); return [a[0], a[1] - .15, mix(b[2], a[2], v)]; }, 3); m.box([-3, 4.2, 0], [5.5, 1.1, 2.0], 2); m.box([-3, 4.4, 0], [5.6, .42, 2.06], 6); m.box([-12, 3.6, 0], [2.6, .6, 1.8], 2);
    m.tube([[3, 2, 0], [3, 52, 0]], u => .34 - .16 * u, 8, 5); m.tube([[3, 6.5, 0], [-15, 6.9, 0]], .26, 6, 5); m.tube([[20.5, 4.6, 0], [3.1, 50, 0]], .09, 4, 5); m.tube([[-18.5, 4, 0], [3, 51.5, 0]], .08, 4, 5);
    for (const s of [1, -1]) { m.grid(10, 16, (u, v) => { const y = mix(7.4, 50, v), x1 = mix(-14.2, 2.2, Math.pow(v, .92)), x = mix(2.6, x1, u); return [x, y, 2.4 * Math.sin(Math.PI * u) * (1 - v * .7) + s * .03]; }, 4, 0, s < 0); m.grid(10, 16, (u, v) => { const a = [20, 5.4, 0], b = [3.6, 47, 0], p = V.mix(a, b, v), x1 = mix(1.5, 3.4, v); return [mix(p[0], x1, u), mix(p[1], mix(7.2, 47, v), u), 3.0 * Math.sin(Math.PI * u) * (1 - v * .6) + s * .03]; }, 4, 1, s < 0); }
    m.done('boat'); }
  // goat
  { netMesh('goat', goatSDF, [-.85, -.02, -.48], [1.2, 1.62, .48], 120, p => { const hoof = p[1] < .13 && Math.abs(p[0]) < .6, muz = p[0] > .97, beard = p[1] < 1.17 && p[0] > .9; return [hoof ? 11 : 10, muz || beard ? 1 : 0]; });
    const m = new MB(); for (const s of [1, -1]) { m.tube([...Array(14)].map((_, i) => { const a = i / 13 * 2.3; return [.74 - .27 * Math.sin(a) - .02, 1.46 + .24 * Math.sin(a * .62) - .02 + (a > 1.4 ? -(a - 1.4) * .02 : 0), s * (.06 + .05 * a)]; }), u => .042 * (1 - u * .8), 10, 12); // horns
      m.grid(16, 10, (u, v) => { const a = u * TAU, b = v * Math.PI, c = [.865, 1.385, s * .118], r = .034; return [c[0] + r * Math.sin(b) * Math.cos(a), c[1] + r * Math.cos(b), c[2] + r * Math.sin(b) * Math.sin(a) * .9]; }, 13, s); } m.done('goatx'); }
  // gull: body + wings, wing flap in the vertex shader (attr extra = signed span)
  { const m = new MB(); m.grid(10, 8, (u, v) => { const a = u * TAU, x = mix(-.45, .5, v), r = .11 * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.pow(v, .8)))); return [x, Math.cos(a) * r, Math.sin(a) * r]; }, 20); for (const s of [1, -1]) m.grid(8, 2, (u, v) => [mix(.16, -.16, v) * (1 - u * .7) + .06 - .14 * u * u, .03, s * u * 1.15], 21, s); m.done('gull'); }
  // keycap, 1u = 1. Lofted rounded rectangle with a dished top. attr u: which side in x/z to stretch, so wide caps keep round corners
  { const m = new MB(), prof = [[0, .465, 0], [.03, .472, 0], [.42, .425, 0], [.60, .39, 0], [.655, .378, 1], [.675, .360, 1], [.678, .335, 1]], seg = 8, rings = []; const corner = (r, half) => { const pts = []; for (let c = 0; c < 4; c++) for (let k = 0; k <= seg; k++) { const a = (c + k / seg) * Math.PI / 2, sx = [1, -1, -1, 1][c], sz = [1, 1, -1, -1][c], rr = .10; pts.push([sx * (half - rr) + Math.cos(a) * rr, sz * (half - rr) + Math.sin(a) * rr, sx, sz, Math.cos(a), Math.sin(a)]); } return pts; };
    for (let j = 0; j < prof.length; j++) { const [y, h] = prof[j], q = prof[Math.min(j + 1, prof.length - 1)], o = prof[Math.max(j - 1, 0)], ny = -(q[1] - o[1]), nx = q[0] - o[0], l = Math.hypot(nx, ny) || 1, b = m.n; corner(0, h).forEach(c => m.vert([c[0], y, c[1]], j > 5 ? [0, 1, 0] : [c[4] * nx / l, ny / l, c[5] * nx / l], c[2], c[3], 30, 0)); rings.push(b); }
    const n = 4 * (seg + 1); for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) { const a = rings[j] + i, b = rings[j] + (i + 1) % n, c = rings[j + 1] + i, d = rings[j + 1] + (i + 1) % n; m.tri(a, d, b); m.tri(a, c, d); }
    let prev = rings[rings.length - 1]; for (const f of [.8, .6, .4, .2, 0]) { const b = m.n; corner(0, .335).forEach(c => { const x = c[0] * f, z = c[1] * f, dip = -.045 * (1 - f * f); m.vert([x, .678 + dip, z], V.norm([-x * .27, 1, -z * .27]), c[2] * f, c[3] * f, 30, 1); }); for (let i = 0; i < n; i++) { const a = prev + i, e = prev + (i + 1) % n, c = b + i, d = b + (i + 1) % n; m.tri(a, d, e); m.tri(a, c, d); } prev = b; } m.done('key'); }
  // switch under the cap: housing and stem
  { const m = new MB(); m.box([0, .13, 0], [.33, .13, .33], 31); m.box([0, .29, 0], [.27, .04, .27], 31); m.box([0, .40, 0], [.15, .09, .05], 32); m.box([0, .40, 0], [.05, .09, .15], 32); m.done('switch'); }
}

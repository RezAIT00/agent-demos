// ---------------------------------------------------------------------------
// lib.js  -  the sewing box. Runs inside workers (thread layout) and on the page.
// A "form" is one complete arrangement of the WHOLE thread: N points, in order.
// ---------------------------------------------------------------------------
const TW = 2048, N = TW * TW;               // 4,194,304 points on one thread
const PI = Math.PI, TAU = Math.PI * 2;
const sin = Math.sin, cos = Math.cos, sqrt = Math.sqrt, abs = Math.abs, min = Math.min, max = Math.max, pow = Math.pow, floor = Math.floor;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const fract = x => x - Math.floor(x);
function RNG(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash1 = n => fract(sin(n * 127.1 + 11.7) * 43758.5453);
const hash2 = (a, b) => fract(sin(a * 127.1 + b * 311.7) * 43758.5453);
function noise2(x, y) { const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash2(i, j), hash2(i + 1, j), a), mix(hash2(i, j + 1), hash2(i + 1, j + 1), a), b); }
function noise3(x, y, z) { const k = floor(z), f = z - k, s = f * f * (3 - 2 * f); return mix(noise2(x + k * 17.13, y + k * 9.71), noise2(x + (k + 1) * 17.13, y + (k + 1) * 9.71), s); }
const fbm2 = (x, y) => .5 * noise2(x, y) + .25 * noise2(x * 2.03 + 7, y * 2.03 + 3) + .125 * noise2(x * 4.1 + 1, y * 4.1 + 9) + .0625 * noise2(x * 8.3, y * 8.3);
const v3 = (x, y, z) => [x, y, z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
// colour ramp: stops [[x, 0xRRGGBB], ...]
function ramp(stops) { const S = stops.map(s => [s[0], hex(s[1])]); return x => { if (x <= S[0][0]) return S[0][1]; for (let i = 1; i < S.length; i++) if (x <= S[i][0]) { const t = (x - S[i - 1][0]) / (S[i][0] - S[i - 1][0]); return lerp3(S[i - 1][1], S[i][1], t); } return S[S.length - 1][1]; }; }
// Catmull-Rom through values keyed on x (arrays or scalars)
function crv(keys) {
  const n = keys.length;
  return x => {
    if (x <= keys[0][0]) return keys[0][1]; if (x >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (x > keys[i + 1][0]) i++;
    const k0 = keys[max(i - 1, 0)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[min(i + 2, n - 1)];
    const h = k2[0] - k1[0], t = (x - k1[0]) / h, t2 = t * t, t3 = t2 * t;
    const f = (p0, p1, p2, p3) => { const m1 = k2[0] === k0[0] ? 0 : (p2 - p0) / (k2[0] - k0[0]) * h, m2 = k3[0] === k1[0] ? 0 : (p3 - p1) / (k3[0] - k1[0]) * h; return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2; };
    if (typeof k1[1] === 'number') return f(k0[1], k1[1], k2[1], k3[1]);
    return k1[1].map((_, c) => f(k0[1][c], k1[1][c], k2[1][c], k3[1][c]));
  };
}

// ---------------------------------------------------------------------------
// Spool: lays the thread down, one point after another. There is no "pen up".
// Going somewhere else means the thread itself has to travel there (link()).
// ---------------------------------------------------------------------------
const ga2 = (a, b) => b !== undefined && b !== a;
class Spool {
  constructor(cap) { this.cap = cap; this.P = new Float32Array(cap * 4); this.C = new Uint8Array(cap * 4); this.M = new Uint8Array(cap * 4); this.n = 0; this.g0 = 0; this.g1 = 0; this.w = 0; this.ds = .014; this.marks = []; this.maxLinkSeg = .02; }
  grp(g) { this.g0 = g; this.g1 = g; this.w = 0; return this; }
  // position, normal, colour (sRGB 0..1), radius scale, material
  a(x, y, z, nx, ny, nz, r, g, b, rad, m) {
    const n = this.n; if (n >= this.cap) { this.over = (this.over || 0) + 1; return; }
    const k = n * 4, P = this.P, C = this.C, M = this.M;
    P[k] = x; P[k + 1] = y; P[k + 2] = z; const W12 = (this.w * 4095 + .5) | 0; P[k + 3] = this.g0 + this.g1 * 1024 + (W12 & 15) / 16;
    C[k] = r <= 0 ? 0 : r >= 1 ? 255 : r * 255 + .5; C[k + 1] = g <= 0 ? 0 : g >= 1 ? 255 : g * 255 + .5; C[k + 2] = b <= 0 ? 0 : b >= 1 ? 255 : b * 255 + .5; C[k + 3] = rad >= 3.98 ? 255 : rad * 64;
    const s = Math.abs(nx) + Math.abs(ny) + Math.abs(nz) || 1; let ox = nx / s, oy = ny / s;
    if (nz < 0) { const tx = (1 - Math.abs(oy)) * (ox >= 0 ? 1 : -1), ty = (1 - Math.abs(ox)) * (oy >= 0 ? 1 : -1); ox = tx; oy = ty; }
    M[k] = ox * 127 + 128; M[k + 1] = oy * 127 + 128; M[k + 2] = W12 >> 4; M[k + 3] = m >= 1 ? 255 : m <= 0 ? 0 : m * 255 + .5;
    this.n = n + 1;
  }
  last() { const k = (this.n - 1) * 4; return this.n ? [this.P[k], this.P[k + 1], this.P[k + 2]] : [0, 0, 0]; }
  lastCol() { const k = (this.n - 1) * 4; return [this.C[k] / 255, this.C[k + 1] / 255, this.C[k + 2] / 255, this.C[k + 3] / 64]; }
  // Travel to q. bow = sideways offset at the middle (vector), g = group to arrive in.
  link(q, o = {}) {
    if (!this.n) return this;
    const p = this.last(), c0 = this.lastCol(), c1 = o.col || c0, bow = o.bow || [0, 0, 0], g = o.g === undefined ? this.g0 : o.g, ga = this.g0, rad1 = o.rad || c0[3], radm = o.radm;
    const d = len(sub(q, p)) + len(bow) * 1.3, n = max(o.n || 0, Math.ceil(d / (o.ds || this.ds)) * (ga2(this.g0, o.g) ? 5 : 1)); // joints move, so a link between two of them gets thread to spare
    const nn = o.nrm || [0, 0, 1], m1 = o.m || 0, m0 = this.M[(this.n - 1) * 4 + 3] / 255;
    this.g0 = ga; this.g1 = g;
    for (let i = 1; i < n; i++) {
      const t = i / n, s = t * t * (3 - 2 * t), b = 4 * t * (1 - t);
      this.w = ga === g ? 0 : s;
      let r = mix(c0[3], rad1, t); if (radm) r = mix(r, radm, smooth(0, .15, t) * smooth(1, .85, t));
      let cr = mix(c0[0], c1[0], t), cg = mix(c0[1], c1[1], t), cb = mix(c0[2], c1[2], t); if (o.via) { const e = smooth(0, .06, t) * smooth(1, .94, t); cr = mix(cr, o.via[0], e); cg = mix(cg, o.via[1], e); cb = mix(cb, o.via[2], e); }
      this.a(p[0] + (q[0] - p[0]) * t + bow[0] * b, p[1] + (q[1] - p[1]) * t + bow[1] * b, p[2] + (q[2] - p[2]) * t + bow[2] * b, nn[0], nn[1], nn[2], cr, cg, cb, r, mix(m0, m1, t));
    }
    this.grp(g); return this;
  }
  mark(name) { this.marks.push([name, this.n]); return this; }
}
// Every form must use exactly N points and must never jump: re-space the finished thread along its own length.
// A stretch longer than a normal stitch gets extra points of its own, so no two neighbours are ever far apart.
const grpOf = (p, q, a) => { const gi = floor(p[a + 3]), w = q[a + 2] / 255; return w < .5 ? gi & 1023 : (gi >> 10) & 1023; };
function weave(sp, m) {
  const n = sp.n, p = sp.P, c = sp.C, q = sp.M, cum = new Float64Array(n), jump = new Uint8Array(n);
  for (let j = 1; j < n; j++) { const b = j * 4, a = b - 4, d = Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]), lim = .020 + .0085 * c[a + 3] / 64; const ga = grpOf(p, q, a), gb = grpOf(p, q, b), hop = ga !== gb && floor(p[a + 3]) !== floor(p[b + 3]); if (hop) jump[j] = 1; const ma = q[a + 3] / 255, mb = q[b + 3] / 255; cum[j] = cum[j - 1] + max(hop ? 60 : 1, d > lim ? d / lim : 1, max(ma, mb) < .55 ? abs(ma - mb) * 40 : 0); }
  const P = new Float32Array(m * 4), C = new Uint8Array(m * 4), M = new Uint8Array(m * 4), k = cum[n - 1] / (m - 1); sp.cost = cum[n - 1]; sp.mapIdx = i => cum[i] / k;
  for (let i = 0, j = 0; i < m; i++) {
    const x = min(i * k, cum[n - 1]); while (j < n - 2 && cum[j + 1] < x) j++; const f = (x - cum[j]) / (cum[j + 1] - cum[j]), a = j * 4, b = a + 4, o = i * 4, u = f < .5 ? a : b;
    P[o] = p[a] + (p[b] - p[a]) * f; P[o + 1] = p[a + 1] + (p[b + 1] - p[a + 1]) * f; P[o + 2] = p[a + 2] + (p[b + 2] - p[a + 2]) * f; P[o + 3] = p[u + 3]; const hop = jump[j + 1], W12 = (f * 4095 + .5) | 0; if (hop) P[o + 3] = grpOf(p, q, a) + grpOf(p, q, b) * 1024 + (W12 & 15) / 16; // crossing from one joint to the next
    C[o] = c[a] + (c[b] - c[a]) * f; C[o + 1] = c[a + 1] + (c[b + 1] - c[a + 1]) * f; C[o + 2] = c[a + 2] + (c[b + 2] - c[a + 2]) * f; C[o + 3] = c[a + 3] + (c[b + 3] - c[a + 3]) * f;
    M[o] = q[u]; M[o + 1] = q[u + 1]; M[o + 2] = hop ? W12 >> 4 : q[u + 2]; M[o + 3] = q[a + 3] + (q[b + 3] - q[a + 3]) * f;
  }
  return { P, C, M };
}
function finish(sp) { const r = weave(sp, N); r.marks = sp.marks.map(([s, i]) => [s, Math.round(sp.mapIdx(min(i, sp.n - 1)))]); r.used = sp.n; r.cost = Math.round(sp.cost); r.over = sp.over || 0; return r; }
// loops of turf laid in a flat spiral, each next to the one before
function spiralSpots(R, n, f) { const s = sqrt(PI * R * R / max(n, 1)); let th = 0; for (let i = 0; i < n; i++) { const r = R * sqrt((i + .5) / n); f(cos(th) * r, sin(th) * r, th, i); th += min(1.6, s / r); } }

// ---------------------------------------------------------------------------
// Surf: a closed tube-like surface on a grid. a in [0,1] runs along it, b in [0,1) around it.
// ---------------------------------------------------------------------------
class Surf {
  constructor(na, nb, f) {
    this.na = na; this.nb = nb; const G = this.G = new Float32Array(na * nb * 3), H = this.H = new Float32Array(na * nb * 3), o = [0, 0, 0];
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const q = f(i / (na - 1), j / nb, o) || o, k = (i * nb + j) * 3; G[k] = q[0]; G[k + 1] = q[1]; G[k + 2] = q[2]; }
    this.normals(); this.metric(); this.p = [0, 0, 0]; this.q = [0, 0, 0];
  }
  normals() {
    const { na, nb, G, H } = this;
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
      const i0 = max(i - 1, 0), i1 = min(i + 1, na - 1), j0 = (j + nb - 1) % nb, j1 = (j + 1) % nb;
      const a = (i0 * nb + j) * 3, b = (i1 * nb + j) * 3, c = (i * nb + j0) * 3, d = (i * nb + j1) * 3, k = (i * nb + j) * 3;
      const ux = G[b] - G[a], uy = G[b + 1] - G[a + 1], uz = G[b + 2] - G[a + 2], vx = G[d] - G[c], vy = G[d + 1] - G[c + 1], vz = G[d + 2] - G[c + 2];
      let x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux; const l = sqrt(x * x + y * y + z * z) || 1; H[k] = x / l; H[k + 1] = y / l; H[k + 2] = z / l;
    }
  }
  metric() {
    const { na, nb, G } = this; this.circ = new Float32Array(na); let L = 0; this.arc = new Float32Array(na);
    for (let i = 0; i < na; i++) {
      let c = 0; for (let j = 0; j < nb; j++) { const k = (i * nb + j) * 3, m = (i * nb + (j + 1) % nb) * 3; c += Math.hypot(G[m] - G[k], G[m + 1] - G[k + 1], G[m + 2] - G[k + 2]); } this.circ[i] = c;
      if (i) { let s = 0; for (let j = 0; j < nb; j += 4) { const k = (i * nb + j) * 3, m = k - nb * 3; s += Math.hypot(G[m] - G[k], G[m + 1] - G[k + 1], G[m + 2] - G[k + 2]); } L += s / Math.ceil(nb / 4); } this.arc[i] = L;
    } this.L = L;
  }
  flip() { const H = this.H; for (let i = 0; i < H.length; i++) H[i] = -H[i]; return this; }
  aOf(s) { // arc length along -> a
    const A = this.arc, n = this.na; if (s <= 0) return 0; if (s >= this.L) return 1; let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m] <= s) lo = m; else hi = m; } return (lo + (s - A[lo]) / (A[hi] - A[lo] || 1)) / (n - 1);
  }
  circAt(a) { const x = clamp(a, 0, 1) * (this.na - 1), i = min(floor(x), this.na - 2), f = x - i; return this.circ[i] * (1 - f) + this.circ[i + 1] * f; }
  at(a, b) { // fills this.p, this.q (normal)
    const { na, nb, G, H, p, q } = this; const x = (a < 0 ? 0 : a > 1 ? 1 : a) * (na - 1), i = min(floor(x), na - 2), f = x - i; let y = (b - floor(b)) * nb; let j = floor(y); const g = y - j; if (j >= nb) j = 0; const j1 = j + 1 === nb ? 0 : j + 1;
    const A = (i * nb + j) * 3, B = (i * nb + j1) * 3, C = A + nb * 3, D = B + nb * 3, w0 = (1 - f) * (1 - g), w1 = (1 - f) * g, w2 = f * (1 - g), w3 = f * g;
    for (let c = 0; c < 3; c++) { p[c] = G[A + c] * w0 + G[B + c] * w1 + G[C + c] * w2 + G[D + c] * w3; q[c] = H[A + c] * w0 + H[B + c] * w1 + H[C + c] * w2 + H[D + c] * w3; }
    return this;
  }
}

// ---------------------------------------------------------------------------
// Stitches
// ---------------------------------------------------------------------------
// Long-and-short satin stitch in overlapping rings over a Surf (needle-painting). Rings go s0 -> s1 (arc length);
// each stroke runs `dir` along the surface and lifts at its tip so the next ring tucks under or over it.
function furRings(sp, S, o) {
  const R = o.rng, rowStep = o.row, dir = o.dir || 1, L = S.L, s0 = o.s0 === undefined ? 0 : o.s0, s1 = o.s1 === undefined ? L : o.s1, rows = max(1, Math.round(abs(s1 - s0) / rowStep)), w = o.w, col = o.col, rad = o.rad || 1, mm = o.m || 0, ds = o.ds || sp.ds, C = [0, 0, 0, 0];
  const lift = o.lift === undefined ? .02 : o.lift, base = o.base || 0, bmin = o.b0 || 0, bmax = o.b1 === undefined ? 1 : o.b1, flow = o.flow, cell = o.cell || 0, len0 = o.len;
  let flipD = o.flipD || 0;
  for (let r = 0; r < rows; r++) {
    const s = s0 + (s1 - s0) * (r + .5) / rows, a = S.aOf(s), circ = S.circAt(a) * (bmax - bmin); let ns = max(4, Math.round(circ / w)); if (cell) ns = max(1, Math.round(ns / cell)) * cell;
    const fw = (r + flipD) % 2 === 0, stag = (r % 2) * .5;
    for (let j = 0; j < ns; j++) {
      const jj = fw ? j : ns - 1 - j, up = j % 2 === 0; const bb = bmin + (bmax - bmin) * (jj + .5) / ns;
      let l = len0 * (typeof o.lenF === 'function' ? o.lenF(a, bb) : 1), cx = 0;
      if (cell) { cx = fract((jj + .5) / cell + stag) * 2 - 1; l *= 1 - .55 * cx * cx; } else l *= .72 + .56 * R();
      const jb = (R() - .5) * .6 / ns, js = (R() - .5) * rowStep * (cell ? .1 : 1.1), k = max(3, Math.round(l / ds)), fl = flow ? flow(a, bb) : 0, lz = lift * (cell ? 1 : .6 + .8 * R());
      for (let i = 0; i <= k; i++) {
        const u0 = i / k, u = up ? u0 : 1 - u0, aa = S.aOf(clamp(s + js + dir * l * u, 0, L)), b = bb + jb * u + fl * u * l; S.at(aa, b);
        const h = base + lz * u * sqrt(u) * (cell ? 1 : 1) + (u < .12 ? -.006 : 0), p = S.p, q = S.q; const X = p[0] + q[0] * h, Y = p[1] + q[1] * h, Z = p[2] + q[2] * h;
        C[3] = rad; col(C, aa, b, u, X, Y, Z, cx, r); sp.a(X, Y, Z, q[0], q[1], q[2], C[0], C[1], C[2], C[3], mm);
      }
    }
  }
}
// Tight coil wrapped around a Surf (bobbin winding).
function windSurf(sp, S, o) {
  const pitch = o.pitch, s0 = o.s0 || 0, s1 = o.s1 === undefined ? S.L : o.s1, C = [0, 0, 0, 0], ds = o.ds || sp.ds, base = o.base || 0, mm = o.m || 0, hh = o.h; let s = s0, b = o.b || 0; const dr = s1 > s0 ? 1 : -1; let g = 0;
  while ((s1 - s) * dr > 0 && g++ < 4e6) { const a = S.aOf(s), c = max(S.circAt(a), .004); S.at(a, b); const p = S.p, q = S.q, h = base + (hh ? hh(a, b) : 0); C[3] = o.rad || 1; o.col(C, a, b, 0, p[0], p[1], p[2]); sp.a(p[0] + q[0] * h, p[1] + q[1] * h, p[2] + q[2] * h, q[0], q[1], q[2], C[0], C[1], C[2], C[3], mm); const db = min(ds / c, .12); b += db; s += dr * pitch * db; }
}
// Tube surface around a path. path(t)->[x,y,z], r(t)->radius
function tubeSurf(path, r, na = 48, nb = 16, o = {}) {
  const P = []; for (let i = 0; i < na; i++) P.push(path(i / (na - 1))); let T = norm(sub(P[1], P[0])), U = norm(cross(T, abs(T[1]) > .9 ? [1, 0, 0] : [0, 1, 0]));
  const F = []; for (let i = 0; i < na; i++) { const t = norm(sub(P[min(i + 1, na - 1)], P[max(i - 1, 0)])); U = norm(mad(U, t, -dot(U, t))); F.push([U, cross(t, U)]); }
  return new Surf(na, nb, (a, b, q) => { const i = Math.round(a * (na - 1)), an = b * TAU, R = r(a, b), c = cos(an) * R * (o.ex || 1), s = sin(an) * R * (o.ey || 1), [A, B] = F[i], p = P[i]; q[0] = p[0] + A[0] * c + B[0] * s; q[1] = p[1] + A[1] * c + B[1] * s; q[2] = p[2] + A[2] * c + B[2] * s; }).flip();
}
// Flat (domed) spiral coil: centre c, in-plane axes X,Y, normal Z. out=true winds centre -> rim.
function coilDisc(sp, c, X, Y, Z, rx, ry, o) {
  const pitch = o.pitch, turns = max(1, min(rx, ry) / pitch), ds = o.ds || sp.ds, C = [0, 0, 0, 0], dome = o.dome || 0, mm = o.m || 0; let th = 0; const T = turns * TAU; const pts = [];
  while (th < T) { const f = th / T; pts.push(th); th += clamp(ds / max(f * max(rx, ry), .003), .02, .7); }
  const n = pts.length; for (let i = 0; i < n; i++) { const q = o.out ? pts[i] : pts[n - 1 - i], f = q / T, x = cos(q + (o.ph || 0)) * f, y = sin(q + (o.ph || 0)) * f, h = dome * (1 - f * f) + (o.h ? o.h(x, y, f) : 0); C[3] = o.rad || 1; o.col(C, x, y, f); const nx = x * dome * 1.5 / rx, ny = y * dome * 1.5 / ry; sp.a(c[0] + X[0] * x * rx + Y[0] * y * ry + Z[0] * h, c[1] + X[1] * x * rx + Y[1] * y * ry + Z[1] * h, c[2] + X[2] * x * rx + Y[2] * y * ry + Z[2] * h, Z[0] + X[0] * nx + Y[0] * ny, Z[1] + X[1] * nx + Y[1] * ny, Z[2] + X[2] * nx + Y[2] * ny, C[0], C[1], C[2], C[3], mm); }
}
const setc = (C, c, k = 1) => { C[0] = c[0] * k; C[1] = c[1] * k; C[2] = c[2] * k; };

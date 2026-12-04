// ===================================================================================
// 05 TERRAIN — fractured basalt heightfield, foot-shaped craters (CPU + GPU identical)
// ===================================================================================
const TERR = {
  nearN: 1024, nearSize: 600, nearC: [-10, 60],
  farN: 512, farSize: 16000, farC: [0, 0],
  detail: { x0: -2, z0: -50, size: 104, n: 520 },
  dock: { x0: -52, x1: 24, z0: -34, z1: 34 },
};
// world layout constants
const WORLD = {
  sunAz: deg(-19), sunEl: deg(5.2),
  ridgeX: 84, ridgeH: 6.0,                                   // gentle rise the mech climbs during the side tracking shot
  hero: { p: [124.5, 75], dir: [0.32, 0.95], H: 11.5, cam: [-243, 202], knoll: 6.5 }, // ridge where the mech stops; hero camera knoll
  volcanoes: [ // x,z,height,radius,glow
    [5916, -3146, 1350, 3400, 1.0], [8900, 1250, 1700, 4200, 0.8], [-3100, -5600, 900, 2600, 0.6], [1500, 6800, 1100, 3000, 0.7], [-5200, 4600, 750, 2200, 0.5], [-6600, -1500, 950, 2700, 0.45],
  ],
};
WORLD.sunDir = V.norm([Math.cos(WORLD.sunEl) * Math.cos(WORLD.sunAz), Math.sin(WORLD.sunEl), Math.cos(WORLD.sunEl) * Math.sin(WORLD.sunAz)]);

function dockMask(x, z, pad) {
  const d = TERR.dock; const dx = Math.max(d.x0 - pad - x, x - d.x1 - pad, 0), dz = Math.max(d.z0 - pad - z, z - d.z1 - pad, 0);
  return Math.sqrt(dx * dx + dz * dz);
}
// large-scale terrain (also used for far field)
function terrainLarge(x, z) {
  const r = Math.sqrt((x - 40) * (x - 40) + (z - 20) * (z - 20));
  let h = 2.2 * fbm2(x / 260, z / 260, 4);
  // distant hills rising with distance, kept low in a wedge toward the setting sun (clear horizon for the hero silhouette)
  const far = smoothstep(500, 3500, r);
  if (far > 0) {
    const ang = Math.atan2(z - 60, x - 110); const wedge = smoothstep(deg(30), deg(13), Math.abs(wrapAngle(ang - WORLD.sunAz)));
    h += far * (60 + 260 * ridged2(x / 2400 + 3.1, z / 2400 - 1.7, 6)) * smoothstep(400, 2600, r) * (1 - 0.88 * wedge);
  }
  h += smoothstep(250, 1200, r) * 18 * fbm2(x / 700 + 9, z / 700 - 2, 4);
  // volcanoes
  for (const v of WORLD.volcanoes) {
    const dx = x - v[0], dz = z - v[1]; const d = Math.sqrt(dx * dx + dz * dz); const t = d / v[3];
    if (t < 1.6) {
      const cone = Math.pow(Math.max(0, 1 - t), 1.6) * v[2];
      const crater = v[2] * 0.08 * Math.exp(-Math.pow(d / (v[3] * 0.07), 2));
      const gullies = (1 - t) * v[2] * 0.06 * ridged2(Math.atan2(dz, dx) * 6, d / 300, 3);
      h += Math.max(0, cone - crater + gullies * smoothstep(1.2, 0.2, t));
    }
  }
  return h;
}
// sculpted local features: the rise of the tracking shot, the hero ridge, the hero camera knoll
function terrainLocal(x, z) {
  let h = 0;
  const cx = WORLD.ridgeX + 10 * Math.sin(z / 60) + 0.002 * z * z;
  const d = x - cx;
  const rise = WORLD.ridgeH * (d < 0 ? Math.exp(-Math.pow(d / 38, 2)) : Math.exp(-Math.pow(d / 30, 2)));
  h += rise * (0.8 + 0.25 * fbm2(z / 40, 3.3, 3)) * smoothstep(200, 60, Math.abs(z - 10));
  h += smoothstep(14, 0, Math.abs(d)) * 1.4 * Math.max(0, fbm2(x / 14, z / 14, 3) + 0.2) * smoothstep(120, 30, Math.abs(z));
  // hero ridge: crest runs along the final walking line, rising toward the stop point
  const R = WORLD.hero; const rx = x - R.p[0], rz = z - R.p[1];
  const s = rx * R.dir[0] + rz * R.dir[1], q = -rx * R.dir[1] + rz * R.dir[0]; // q > 0 : camera side
  const along = smoothstep(-170, -30, s) * smoothstep(210, 60, s);
  const wq = q > 0 ? 46 : 70;
  const crest = Math.exp(-Math.pow(q / wq, 2)) * (0.85 + 0.3 * fbm2(s / 60 + 4.1, q / 60, 2));
  h += R.H * along * crest;
  h += smoothstep(18, 0, Math.abs(q)) * along * 1.2 * Math.max(0, fbm2(rx / 11, rz / 11, 3) + 0.15); // rocky crown
  h -= 4.0 * smoothstep(45, 120, q) * smoothstep(380, 250, q) * smoothstep(-260, -120, s) * smoothstep(260, 140, s); // low valley before the ridge
  const kx = x - R.cam[0], kz = z - R.cam[1]; h += R.knoll * Math.exp(-(kx * kx + kz * kz) / (48 * 48));
  return h;
}
// fractured basalt slabs + ash dunes (fine scale)
function terrainFine(x, z) {
  let v = voronoi2(x / 6.5, z / 6.5); const f1 = v[0], f2 = v[1], id = v[2];
  const edge = f2 - f1; // 0 at cell borders
  const slab = (id - 0.5) * 0.55 * smoothstep(0.0, 0.09, edge) - 0.18 * (1 - smoothstep(0.0, 0.06, edge));
  v = voronoi2(x / 2.1 + 31, z / 2.1 - 7);
  const crack = -0.06 * (1 - smoothstep(0.0, 0.05, v[1] - v[0]));
  // ash dunes: smooth elongated ridges, fill low areas
  const w = x * 0.82 + z * 0.57; const n = fbm2(x / 45, z / 45, 3);
  const dune = Math.pow(0.5 + 0.5 * Math.sin(w / 11 + n * 3.2), 3) * 1.1 * smoothstep(-0.1, 0.5, fbm2(x / 90 + 7, z / 90, 2));
  const ashCover = smoothstep(0.1, 0.6, dune);
  const rocks = (slab + crack) * (1 - ashCover * 0.85);
  return rocks + dune + 0.25 * fbm2(x / 9, z / 9, 3);
}
function terrainSmooth(x, z) { return terrainLarge(x, z) + terrainLocal(x, z); }
function terrainCompose(x, z, smooth, fine) {
  const dm = dockMask(x, z, 0);
  let h = smooth + fine;
  const flat = smoothstep(26, 0, dm);
  h = lerp(h, -0.35 + Math.min(0, h * 0.1), flat);
  if (dm <= 0) h = -0.6;
  return h;
}
function terrainBase(x, z) { return terrainCompose(x, z, terrainSmooth(x, z), terrainFine(x, z)); }

// ---- foot-shaped crater SDF (foot local: x forward, z right) ----
const FOOT_SHAPE = {
  caps: [ // ax, az, bx, bz, r
    [-2.3, 0, 0.7, 0, 1.75], [0.9, 0, 5.3, -2.55, 0.92], [1.0, 0, 6.0, 0, 1.0], [0.9, 0, 5.3, 2.55, 0.92], [-2.6, 0, -4.5, 0, 0.72]],
};
function sdCapsule(px, pz, ax, az, bx, bz, r) {
  const pax = px - ax, paz = pz - az, bax = bx - ax, baz = bz - az;
  const hh = clamp((pax * bax + paz * baz) / (bax * bax + baz * baz), 0, 1);
  return Math.hypot(pax - bax * hh, paz - baz * hh) - r;
}
function smin(a, b, k) { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); }
function footSDF(lx, lz) {
  let d = 1e9; for (const c of FOOT_SHAPE.caps) d = smin(d, sdCapsule(lx, lz, c[0], c[1], c[2], c[3], c[4]), 0.5);
  return d;
}
// crater record: {x, z, yaw, s (scale), e (energy 0..1.5), t0, seed}
function craterProfile(c, x, z, t) {
  const age = t - c.t0; if (age < 0) return 0;
  const dx = x - c.x, dz = z - c.z; const r2 = dx * dx + dz * dz; if (r2 > 900) return 0;
  const cs = Math.cos(-c.yaw), sn = Math.sin(-c.yaw);
  const lx = (dx * cs - dz * sn) / c.s, lz = (dx * sn + dz * cs) / c.s;
  const d = footSDF(lx, lz) * c.s;
  const g = smoothstep(0, 0.16, age); // crater growth while foot sinks
  const e = c.e;
  const ang = Math.atan2(dz, dx); const r = Math.sqrt(r2);
  const rimN = 0.65 + 0.7 * (0.5 + 0.5 * Math.sin(ang * 7 + c.seed * 13) * Math.cos(ang * 3 - c.seed * 5));
  let h = -0.85 * e * smoothstep(0.35, -0.9, d);
  h += 0.42 * e * rimN * Math.exp(-Math.pow((d - 0.75) / 0.75, 2));
  h -= 0.22 * e * Math.exp(-Math.max(d, 0) / 5.5) * smoothstep(-0.5, 1.5, d) * smoothstep(30, 10, r);
  // radial heave blocks near rim
  h += 0.12 * e * Math.exp(-Math.pow((d - 2.2) / 1.4, 2)) * Math.max(0, Math.sin(ang * 11 + c.seed * 7));
  return h * g;
}

class Terrain {
  constructor() {
    this.craters = []; // all craters (sorted by time)
    this.near = null; this.far = null;
  }
  generate() {
    const N = TERR.nearN, S = TERR.nearSize; const h = new Float32Array(N * N);
    const x0 = TERR.nearC[0] - S / 2, z0 = TERR.nearC[1] - S / 2, d = S / (N - 1);
    // smooth part on a 4x coarser lattice, bilinearly refined; fine part at full resolution
    const C = 4, CN = Math.floor((N - 1) / C) + 2, cs = new Float32Array(CN * CN);
    for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) cs[j * CN + i] = terrainSmooth(x0 + i * C * d, z0 + j * C * d);
    for (let j = 0; j < N; j++) { const cj = Math.floor(j / C), fj = (j - cj * C) / C;
      for (let i = 0; i < N; i++) { const ci = Math.floor(i / C), fi = (i - ci * C) / C; const k = cj * CN + ci;
        const sm = (cs[k] * (1 - fi) + cs[k + 1] * fi) * (1 - fj) + (cs[k + CN] * (1 - fi) + cs[k + CN + 1] * fi) * fj;
        const x = x0 + i * d, z = z0 + j * d; h[j * N + i] = terrainCompose(x, z, sm, terrainFine(x, z)); } }
    this.near = h; this.nx0 = x0; this.nz0 = z0; this.nd = d;
    const FN = TERR.farN, FS = TERR.farSize; const f = new Float32Array(FN * FN);
    const fx0 = TERR.farC[0] - FS / 2, fz0 = TERR.farC[1] - FS / 2, fd = FS / (FN - 1);
    for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) { const x = fx0 + i * fd, z = fz0 + j * fd; f[j * FN + i] = terrainLarge(x, z); }
    this.far = f; this.fx0 = fx0; this.fz0 = fz0; this.fd = fd;
    // normals for near
    const nrm = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const hl = h[j * N + Math.max(i - 1, 0)], hr = h[j * N + Math.min(i + 1, N - 1)], hd = h[Math.max(j - 1, 0) * N + i], hu = h[Math.min(j + 1, N - 1) * N + i];
      const n = V.norm([(hl - hr), 2 * d, (hd - hu)]); const k = (j * N + i) * 4;
      nrm[k] = (n[0] * 0.5 + 0.5) * 255; nrm[k + 1] = (n[1] * 0.5 + 0.5) * 255; nrm[k + 2] = (n[2] * 0.5 + 0.5) * 255; nrm[k + 3] = 255;
    }
    this.nearNrm = nrm;
    const fn = new Uint8Array(FN * FN * 4);
    for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) {
      const hl = f[j * FN + Math.max(i - 1, 0)], hr = f[j * FN + Math.min(i + 1, FN - 1)], hd = f[Math.max(j - 1, 0) * FN + i], hu = f[Math.min(j + 1, FN - 1) * FN + i];
      const n = V.norm([(hl - hr), 2 * fd, (hd - hu)]); const k = (j * FN + i) * 4;
      fn[k] = (n[0] * 0.5 + 0.5) * 255; fn[k + 1] = (n[1] * 0.5 + 0.5) * 255; fn[k + 2] = (n[2] * 0.5 + 0.5) * 255; fn[k + 3] = 255;
    }
    this.farNrm = fn;
  }
  baseHeight(x, z) {
    const N = TERR.nearN; let u = (x - this.nx0) / this.nd, v = (z - this.nz0) / this.nd;
    if (u >= 0 && v >= 0 && u < N - 1 && v < N - 1) {
      const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, h = this.near;
      const a = h[j * N + i], b = h[j * N + i + 1], c = h[(j + 1) * N + i], d = h[(j + 1) * N + i + 1];
      return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
    }
    const FN = TERR.farN; u = clamp((x - this.fx0) / this.fd, 0, FN - 1.001); v = clamp((z - this.fz0) / this.fd, 0, FN - 1.001);
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, h = this.far;
    const a = h[j * FN + i], b = h[j * FN + i + 1], c = h[(j + 1) * FN + i], d = h[(j + 1) * FN + i + 1];
    return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
  }
  craterHeight(x, z, t) { let s = 0; for (const c of this.craters) s += craterProfile(c, x, z, t); return s; }
  height(x, z, t = 1e9) { return this.baseHeight(x, z) + this.craterHeight(x, z, t); }
  normal(x, z, t = 1e9, e = 0.6) {
    const hl = this.height(x - e, z, t), hr = this.height(x + e, z, t), hd = this.height(x, z - e, t), hu = this.height(x, z + e, t);
    return V.norm([hl - hr, 2 * e, hd - hu]);
  }
  isConcrete(x, z) { return dockMask(x, z, 0) <= 0; }
  addCrater(c) { this.craters.push(c); }
  resetCraters() { this.craters.length = 0; }
}

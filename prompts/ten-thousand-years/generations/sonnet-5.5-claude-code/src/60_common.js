// ------------------------------------------------------------------ shared layout state
const C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const jitterC = (c, rng, k = 0.12) => { const m = 1 + (rng() - 0.5) * 2 * k; return [c[0] * m, c[1] * m, c[2] * m]; };

const S = new Batch('structures');
const CABLES = [];   // thin cables drawn as screen-width-clamped ribbons
const FX = [];       // particles
const WALKERS = [];  // moving dots: people, carts, automobiles
const LANES = [];    // long-exposure light trails
const BOATS = [];
const FLAGS = [];

// ------------------------------------------------------------------ occupancy grid (1 m)
const OCC_W = 480, OCC_H = 460;
const OCC = new Uint8Array(OCC_W * OCC_H);
function occCells(cx, cz, w, d, ang, fn) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const r = Math.hypot(w, d) / 2 + 1;
  for (let z = Math.floor(cz - r); z <= cz + r; z++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = x + 0.5 - cx, dz = z + 0.5 - cz;
      const u = dx * c - dz * s, v = dx * s + dz * c;
      if (Math.abs(u) > w / 2 || Math.abs(v) > d / 2) continue;
      const i = x - MASK.x0, j = z - MASK.z0;
      if (i < 0 || j < 0 || i >= OCC_W || j >= OCC_H) { if (fn(-1)) return true; continue; }
      if (fn(j * OCC_W + i)) return true;
    }
  }
  return false;
}
const occHit = (cx, cz, w, d, ang, bits) => occCells(cx, cz, w, d, ang, (k) => k >= 0 && (OCC[k] & bits) !== 0);
const occMark = (cx, cz, w, d, ang, bits) => occCells(cx, cz, w, d, ang, (k) => { if (k >= 0) OCC[k] |= bits; return false; });
function occLine(pts, width, bits) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const L = Math.hypot(bx - ax, bz - az);
    occMark((ax + bx) / 2, (az + bz) / 2, L + width * 0.5, width, Math.atan2(-(bz - az), bx - ax), bits);
  }
}
const BIT = { VILLAGE: 1, MEDIEVAL: 2, INDUSTRIAL: 4, MODERN: 8, FUTURE: 16 };

// footing height under a footprint (lowest corner so nothing floats)
function footing(cx, cz, w, d, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  let lo = 1e9;
  for (const [u, v] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [0, 0]]) {
    const lx = u * w, lz = v * d;
    lo = Math.min(lo, terrainHeight(cx + lx * c + lz * s, cz - lx * s + lz * c));
  }
  return Math.max(lo - 0.15, 0.1);
}
const onLand = (x, z, margin, side) => { const r = riverInfo(x, z); return r.e > margin && (side === undefined || r.side === side); };

// polyline utilities
function polyLength(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
function polyAt(pts, s) {
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1], L = Math.hypot(dx, dz);
    if (s <= L || i === pts.length - 1) {
      const k = L > 0 ? s / L : 0;
      return { x: pts[i - 1][0] + dx * k, z: pts[i - 1][1] + dz * k, tx: dx / L, tz: dz / L };
    }
    s -= L;
  }
}
function polyResample(pts, step) {
  const L = polyLength(pts), n = Math.max(1, Math.round(L / step));
  const out = [];
  for (let i = 0; i <= n; i++) out.push(polyAt(pts, i / n * L));
  return out;
}

// ------------------------------------------------------------------ particles
const WIND = V3(1.0, 0, 0.24).normalize();
const fxRng = makeRng(9091);
function puff(x, y, z, birth, life, vx, vy, vz, s0, s1, col, alpha, kind) {
  FX.push([x, y, z, birth, life, vx, vy, vz, s0, s1, col[0], col[1], col[2], alpha, kind, fxRng()]);
}
// continuous plume from a chimney between t0 and t1
function plume(x, y, z, t0, t1, rate, o = {}) {
  const life = o.life ?? 3.2, wind = o.wind ?? 8, rise = o.rise ?? 2.4;
  for (let t = t0 + fxRng() / rate; t < t1; t += (0.8 + fxRng() * 0.4) / rate) {
    puff(x + (fxRng() - 0.5) * 0.3, y, z + (fxRng() - 0.5) * 0.3, t, life * (0.8 + fxRng() * 0.4),
      WIND.x * wind * (0.8 + fxRng() * 0.4), rise * (0.8 + fxRng() * 0.4), WIND.z * wind + (fxRng() - 0.5) * 0.8,
      o.s0 ?? 0.8, o.s1 ?? 4.5, o.color ?? [0.45, 0.42, 0.40], o.alpha ?? 0.35, o.kind ?? 0);
  }
}
// one-off dust cloud
function dust(x, y, z, t0, count, radius, o = {}) {
  for (let i = 0; i < count; i++) {
    const a = fxRng() * TAU, r = Math.sqrt(fxRng()) * radius;
    const out = (o.out ?? 1) * (0.5 + fxRng());
    puff(x + Math.cos(a) * r, y + fxRng() * (o.height ?? 2), z + Math.sin(a) * r * 0.7, t0 + fxRng() * (o.spread ?? 0.5),
      (o.life ?? 1.8) * (0.7 + fxRng() * 0.6),
      Math.cos(a) * out * radius * 0.5 + WIND.x * 2.5, (o.rise ?? 2.2) * (0.3 + fxRng()), Math.sin(a) * out * radius * 0.35 + WIND.z * 2,
      (o.s0 ?? 1.5) * (0.7 + fxRng() * 0.6), (o.s1 ?? 6) * (0.7 + fxRng() * 0.6), o.color ?? [0.50, 0.40, 0.28], o.alpha ?? 0.42, 2);
  }
}

// ------------------------------------------------------------------ scaffolding and cranes
// timber or steel scaffold hugging a footprint while a wall rises from y0 to y1 between t0 and t1
function scaffold(cx, cz, w, d, ang, y0, y1, t0, t1, o = {}) {
  S.reset().frame(cx, y0, cz, ang);
  const H = y1 - y0;
  S.set({ mat: o.mat ?? MAT.TIMBER, color: o.color ?? C(0x8a6a42), stage: [t0 - 0.12, t1 - 0.08, y0, y1 + 1.6], death: [t1 + 0.25, o.fade ?? 0.45, DIE.CRUMBLE, fxRng()] });
  const hw = w / 2 + 0.8, hd = d / 2 + 0.8, th = o.thick ?? 0.26;
  const sides = [[-hw, hd, hw, hd], [hw, hd, hw, -hd], [-hw, -hd, -hw, hd]];
  if (o.back) sides.push([hw, -hd, -hw, -hd]);
  for (const [ax, az, bx, bz] of sides) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / (o.bay ?? 3.2)));
    for (let i = 0; i <= n; i++) {
      const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n);
      S.beam([x, -0.2, z], [x, H + 1.4, z], th);
    }
    for (let y = 2.4; y < H + 1.2; y += 2.6) S.beam([ax, y, az], [bx, y, bz], th * 0.9);
    for (let i = 0; i < n; i++) {
      const x0 = lerp(ax, bx, i / n), z0 = lerp(az, bz, i / n), x1 = lerp(ax, bx, (i + 1) / n), z1 = lerp(az, bz, (i + 1) / n);
      for (let y = 0; y < H - 1; y += 5.2) S.beam([x0, y, z0], [x1, Math.min(y + 5.2, H), z1], th * 0.6);
    }
  }
  S.reset();
}
// modern lattice tower crane; ride = height the base climbs with a rising tower
function towerCrane(x, y, z, mastH, jibL, t0, t1, o = {}) {
  S.reset();
  const color = o.color ?? C(0xe0a226);
  const seed = fxRng();
  const ride = o.ride ?? 0;
  const rs = o.rideStart ?? t0, re = o.rideEnd ?? t1;
  const die = [t1, 0.35, DIE.SINK, seed];
  S.set({ mat: MAT.PLAIN, color, stage: [t0, t0 + 0.3, y, y + mastH], death: die, anim: ride ? [3, ride, rs, re] : [0, 0, 0, 0] });
  const w = 0.75;
  const th = 0.34;
  for (const [sx, sz] of [[-w, -w], [w, -w], [w, w], [-w, w]]) S.beam([x + sx, y, z + sz], [x + sx, y + mastH, z + sz], th);
  for (let h = 0; h < mastH - 1; h += 2.4) {
    S.beam([x - w, y + h, z + w], [x + w, y + h + 2.4, z + w], 0.2);
    S.beam([x + w, y + h, z - w], [x - w, y + h + 2.4, z - w], 0.2);
    S.beam([x - w, y + h, z - w], [x - w, y + h + 2.4, z + w], 0.2);
  }
  S.set({ pivot: [x, y, z], anim: ride ? [4, ride, rs, re] : [1, (seed > 0.5 ? 1 : -1) * (0.8 + seed), seed * 6, 0], stage: [t0 + 0.2, t0 + 0.45, y + mastH - 2, y + mastH + 4] });
  const top = y + mastH;
  S.beam([x - jibL * 0.32, top, z], [x + jibL, top, z], 0.45);
  S.beam([x - jibL * 0.32, top + 1.1, z], [x + jibL * 0.9, top + 1.1, z], 0.28);
  for (let k = -jibL * 0.3; k < jibL * 0.9; k += 2.2) S.beam([x + k, top, z], [x + k + 1.1, top + 1.1, z], 0.18);
  S.beam([x, top, z], [x, top + 4.2, z], 0.4);
  S.beam([x, top + 4.2, z], [x + jibL * 0.75, top + 1.1, z], 0.14);
  S.beam([x, top + 4.2, z], [x - jibL * 0.3, top + 1.1, z], 0.14);
  S.box(x - jibL * 0.28, top - 1.3, z, 2.6, 1.4, 1.5);
  S.set({ color: C(0x3a3f45) });
  S.box(x + 1.2, top - 1.8, z, 1.4, 1.7, 1.6);
  S.beam([x + jibL * 0.66, top, z], [x + jibL * 0.66, top - 6 - seed * 5, z], 0.14);
  S.set({ mat: MAT.LAMP, color: [1.0, 0.12, 0.08] });
  S.box(x + jibL, top + 0.2, z, 0.5, 0.5, 0.5);
  S.reset();
}
// medieval treadwheel crane
function woodCrane(x, y, z, t0, t1, ang = 0) {
  S.reset().frame(x, y, z, ang);
  const seed = fxRng();
  S.set({ mat: MAT.TIMBER, color: C(0x6e5030), stage: [t0, t0 + 0.4, y, y + 12], death: [t1, 0.4, DIE.SINK, seed] });
  S.beam([-2, 0, -1.6], [0, 9, 0], 0.4); S.beam([2, 0, -1.6], [0, 9, 0], 0.4); S.beam([0, 0, 2.2], [0, 9, 0], 0.4);
  S.beam([0, 8.4, 0], [6.5, 11.5, 0], 0.36);
  S.beam([0, 9, 0], [-1.8, 8.0, 0], 0.3);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU, b = (i + 1) / 10 * TAU;
    S.beam([Math.cos(a) * 2, 2.6 + Math.sin(a) * 2, 0.9], [Math.cos(b) * 2, 2.6 + Math.sin(b) * 2, 0.9], 0.3);
    if (i % 2 === 0) S.beam([0, 2.6, 0.9], [Math.cos(a) * 2, 2.6 + Math.sin(a) * 2, 0.9], 0.18);
  }
  S.beam([6.3, 11.4, 0], [6.3, 5.0, 0], 0.12);
  S.set({ mat: MAT.STONE, color: C(0xb8a888) });
  S.box(6.3, 4.1, 0, 1.2, 0.9, 1.0, { bottom: true });
  S.reset();
}

// a wire with screen-space minimum width
function cable(points, width, color, stage, death, o = {}) {
  CABLES.push({ points, width, color, stage, death, glow: o.glow ?? 0, anim: o.anim, pivot: o.pivot });
}

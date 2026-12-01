/* =====================================================================
   World 2 — the present day at golden hour.
   ===================================================================== */
const MOD = { stadium: [45, -25], runwayA: [-77, -12], runwayB: [-37, -61], inter: [-40, 5], site: [-25, -17] };

/* ---------- skyscraper designs (local origin at street level) ---------- */
function skyscraper(b, rng, kind, h, r, tint) {
  const glass = (c = tint) => b.set(c, M.CURTAIN, 0);
  const trim = (c = 0xc9c4ba) => b.set(c, M.METAL, 0);
  const sq = (n) => (a) => Math.pow(Math.pow(Math.abs(Math.sin(a)), n) + Math.pow(Math.abs(Math.cos(a)), n), -1 / n);
  const cap = (y, R) => { b.set(0x6d6a66, M.PLAIN); b.disc(R, 24, 0, y, 0, 1); };
  /* lobby podium */
  b.set(0xcfc6b4, M.STONE); b.boxB(r * 2.35, 0.35, r * 2.35, 0, 0, 0);
  b.set(0xffe0b0, M.WINDOW, 1.0); b.boxB(r * 1.9, 0.9, r * 1.9, 0, 0.35, 0);
  trim(); b.boxB(r * 2.2, 0.12, r * 2.2, 0, 1.25, 0);
  const y0 = 1.35;
  if (kind === 0) { /* twisting square tower */
    const rows = []; for (let j = 0; j <= 40; j++) { const u = j / 40; rows.push([r * (1.06 - u * 0.24), y0 + u * h]); }
    glass(); b.lathe(rows, 48, { shape: sq(5), twist: (y) => ((y - y0) / h) * 1.5 });
    trim(); for (let k = 0; k < 4; k++) { const a0 = k * Math.PI / 2 + Math.PI / 4; b.tube(rows.map(([R, y]) => { const a = a0 + ((y - y0) / h) * 1.5; const q = R * sq(5)(a0) * 1.005; return V3(Math.sin(a) * q, y, Math.cos(a) * q); }), 0.07, 4); }
    cap(y0 + h, r * 0.86); trim(); b.cyl(r * 0.55, r * 0.5, 0.8, 16, 0, y0 + h, 0); b.cyl(0.07, 0.02, h * 0.14, 5, 0, y0 + h + 0.8, 0); return y0 + h + 0.8 + h * 0.14;
  }
  if (kind === 1) { /* setback tower with crown and spire */
    let y = y0, wdt = r * 1.9;
    const tiers = [0.46, 0.27, 0.16, 0.09];
    for (let k = 0; k < tiers.length; k++) {
      const th = h * tiers[k]; glass(); b.boxB(wdt, th, wdt * 0.86, 0, y, 0);
      trim(0xd9cdb4); for (const sx of [-1, 0, 1]) { b.boxB(0.16, th + 0.25, 0.16, sx * wdt * 0.5, y, wdt * 0.43); b.boxB(0.16, th + 0.25, 0.16, sx * wdt * 0.5, y, -wdt * 0.43); b.boxB(0.16, th + 0.25, 0.16, wdt * 0.5, y, sx * wdt * 0.43); b.boxB(0.16, th + 0.25, 0.16, -wdt * 0.5, y, sx * wdt * 0.43); }
      y += th; b.boxB(wdt * 1.05, 0.18, wdt * 0.91, 0, y, 0);
      if (k < 2) { b.set(0x3f7a38, M.FOLIAGE); for (let i = 0; i < 6; i++) b.blob(0.2, 6, 5, rng.range(-0.45, 0.45) * wdt, y + 0.3, (i % 2 ? 1 : -1) * wdt * 0.38, 1, 0.9, 1, 0.3, i); }
      wdt *= 0.76; y += 0.1;
    }
    trim(0xe6c987); b.pyramid(wdt * 1.1, h * 0.09, wdt * 0.95, 0, y, 0); b.cyl(0.09, 0.015, h * 0.15, 6, 0, y + h * 0.07, 0); return y + h * 0.22;
  }
  if (kind === 2) { /* round tower with floor fins */
    glass(); b.cyl(r, r, h, 40, 0, y0, 0, false); trim(0xe9e4d8);
    for (let y = y0 + 2.7; y < y0 + h; y += 2.7) b.torus(r * 1.03, 0.065, 44, 4, 0, y, 0);
    cap(y0 + h, r); glass(); b.cyl(r * 0.72, r * 0.72, 1.6, 32, 0, y0 + h, 0, false); cap(y0 + h + 1.6, r * 0.72); trim(); b.torus(r * 0.75, 0.09, 36, 4, 0, y0 + h + 1.65, 0);
    b.set(0xb7b0a2, M.PLAIN); b.cyl(r * 0.42, r * 0.42, 0.06, 24, 0, y0 + h + 1.62, 0); b.set(0xf5e9a0, M.PLAIN); b.box(0.12, 0.03, r * 0.5, -r * 0.14, y0 + h + 1.71, 0); b.box(0.12, 0.03, r * 0.5, r * 0.14, y0 + h + 1.71, 0); b.box(r * 0.28, 0.03, 0.12, 0, y0 + h + 1.71, 0);
    return y0 + h + 1.7;
  }
  if (kind === 3) { /* faceted shard with an open crown */
    const rows = []; for (let j = 0; j <= 16; j++) { const u = j / 16; rows.push([r * 1.22 * (1 - u * 0.76), y0 + u * h]); }
    glass(); b.lathe(rows, 7, { flat: true, shape: (a, y, j) => 1 + 0.08 * Math.sin(a * 3 + 1) });
    for (let k = 0; k < 7; k += 1) { const a = (k / 7) * TAU; const top = h * (0.06 + 0.12 * hash2i(k, Math.round(r * 10))); glass(); const R = r * 1.22 * 0.24 * (1 + 0.08 * Math.sin(a * 3 + 1)), a2 = ((k + 1) / 7) * TAU, R2 = r * 1.22 * 0.24 * (1 + 0.08 * Math.sin(a2 * 3 + 1));
      const A = [Math.sin(a) * R, y0 + h, Math.cos(a) * R], B = [Math.sin(a2) * R2, y0 + h, Math.cos(a2) * R2], C = [Math.sin((a + a2) / 2) * R * 0.62, y0 + h + top, Math.cos((a + a2) / 2) * R * 0.62]; b.tri(A, B, C); b.tri(B, A, C); }
    trim(0xdfe6ee); for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU, s = 1 + 0.08 * Math.sin(a * 3 + 1); b.rod([Math.sin(a) * r * 1.22 * s, y0, Math.cos(a) * r * 1.22 * s], [Math.sin(a) * r * 0.293 * s, y0 + h, Math.cos(a) * r * 0.293 * s], 0.06, 0.04, 4); }
    cap(y0 + h, r * 0.28); return y0 + h * 1.18;
  }
  if (kind === 4) { /* rounded diagrid tower */
    const prof = (u) => r * (0.86 + 0.34 * Math.sin(Math.min(u * 0.92 + 0.12, 1) * Math.PI)) * (u > 0.8 ? Math.sqrt(Math.max(1 - Math.pow((u - 0.8) / 0.215, 2), 0)) : 1);
    const rows = []; for (let j = 0; j <= 40; j++) { const u = j / 40; rows.push([Math.max(prof(u), 0.04), y0 + u * h]); }
    glass(); b.lathe(rows, 36);
    trim(0xd2dbe2); for (let k = 0; k < 9; k++) for (const d of [1, -1]) b.tube(Array.from({ length: 30 }, (_, j) => { const u = j / 30; const a = (k / 9) * TAU + d * u * 2.5; const R = prof(u) * 1.012; return V3(Math.sin(a) * R, y0 + u * h, Math.cos(a) * R); }), 0.05, 4);
    b.cyl(0.05, 0.02, 2.4, 5, 0, y0 + h * 0.99, 0); return y0 + h + 2.4;
  }
  /* slanted twin slabs with sky bridges */
  for (const s of [-1, 1]) {
    const wdt = r * 0.82, dp = r * 1.7, x = s * r * 0.62, hh = h * (s > 0 ? 1 : 0.86);
    glass(); b.boxB(wdt, hh, dp, x, y0, 0, 47);
    const A = [x - wdt / 2, y0 + hh, dp / 2], B = [x + wdt / 2, y0 + hh, dp / 2], C = [x + wdt / 2, y0 + hh, -dp / 2], D = [x - wdt / 2, y0 + hh, -dp / 2];
    const lift = 2.2, A2 = s < 0 ? [A[0], A[1] + lift, A[2]] : A, D2 = s < 0 ? [D[0], D[1] + lift, D[2]] : D, B2 = s > 0 ? [B[0], B[1] + lift, B[2]] : B, C2 = s > 0 ? [C[0], C[1] + lift, C[2]] : C;
    b.set(0x8d949c, M.SOLAR); b.quad(A2, B2, C2, D2); glass(); b.quad(A, B, B2, A2); b.quad(C, D, D2, C2); b.quad(B, C, C2, B2); b.quad(D, A, A2, D2);
    trim(); b.boxB(0.12, hh + lift * 0.5, 0.12, x + s * wdt / 2, y0, dp / 2); b.boxB(0.12, hh + lift * 0.5, 0.12, x + s * wdt / 2, y0, -dp / 2);
  }
  for (const u of [0.38, 0.68]) { glass(0x9fc0d0); b.box(r * 0.5, 1.1, r * 0.8, 0, y0 + h * u, 0); trim(); b.box(r * 0.52, 0.12, r * 0.84, 0, y0 + h * u + 0.6, 0); }
  return y0 + h + 2.2;
}

/* ---------- mid-rise blocks with shopfronts, cornices and rooftop clutter ---------- */
function midrise(b, rng, wd, dp, h, col) {
  const style = rng.int(0, 2);
  b.set(0x8c8378, M.STONE); b.boxB(wd + 0.16, 0.16, dp + 0.16);
  b.set(0xffd9a0, M.WINDOW, 0.75); b.boxB(wd - 0.05, 0.72, dp - 0.05, 0, 0.16, 0);
  b.set(0x4a4038, M.PLAIN); for (let x = -wd / 2; x <= wd / 2 + 0.01; x += wd / 3) { b.boxB(0.12, 0.75, 0.12, x, 0.16, dp / 2); b.boxB(0.12, 0.75, 0.12, x, 0.16, -dp / 2); }
  const aw = rng.pick([0xb03a2e, 0x2f6a4a, 0x2c4a78, 0xd08a2a, 0x6a3a5a]);
  for (const s of [1, -1]) { b.set(aw, M.CLOTH); b.quad([-wd * 0.42, 0.86, s * dp / 2], [wd * 0.42, 0.86, s * dp / 2], [wd * 0.42, 0.7, s * (dp / 2 + 0.42)], [-wd * 0.42, 0.7, s * (dp / 2 + 0.42)]); b.quad([wd * 0.42, 0.855, s * dp / 2], [-wd * 0.42, 0.855, s * dp / 2], [-wd * 0.42, 0.695, s * (dp / 2 + 0.42)], [wd * 0.42, 0.695, s * (dp / 2 + 0.42)]); }
  b.set(0xded6c4, M.STONE); b.boxB(wd + 0.22, 0.14, dp + 0.22, 0, 0.9, 0);
  b.set(col, style === 2 ? M.CURTAIN : M.FACADE); b.boxB(wd, h, dp, 0, 1.04, 0);
  let top = 1.04 + h;
  b.set(0xdcd2be, M.STONE); b.boxB(wd + 0.3, 0.14, dp + 0.3, 0, top - 0.05, 0); b.boxB(wd + 0.14, 0.1, dp + 0.14, 0, top - 0.22, 0);
  if (style === 1) { for (let x = -wd / 2 + 0.37; x < wd / 2; x += 1.48) { b.set(0xd8ceb8, M.STONE); b.boxB(0.12, h, 0.08, x, 1.04, dp / 2 + 0.02); b.boxB(0.12, h, 0.08, x, 1.04, -dp / 2 - 0.02); for (let y = 2.0; y < h; y += 1.9) { b.set(0x2a2724, M.METAL); b.boxB(0.82, 0.04, 0.3, x + 0.37, y, dp / 2 + 0.16); b.boxB(0.82, 0.24, 0.03, x + 0.37, y, dp / 2 + 0.3); } } }
  top += 0.09;
  b.set(0x6c655c, M.PLAIN); b.boxB(wd - 0.1, 0.04, dp - 0.1, 0, top, 0);
  b.set(0xcfc6b2, M.STONE); for (const s of [1, -1]) { b.boxB(wd, 0.26, 0.1, 0, top, s * (dp / 2 - 0.05)); b.boxB(0.1, 0.26, dp, s * (wd / 2 - 0.05), top, 0); }
  const roof = rng.r();
  if (roof < 0.46) { /* solar array */
    for (let z = -dp / 2 + 0.45; z < dp / 2 - 0.3; z += 0.62) for (let x = -wd / 2 + 0.5; x < wd / 2 - 0.35; x += 0.78) { b.push(); b.at(x, top + 0.24, z); b.rx(-0.5); b.set(0x16305a, M.SOLAR); b.box(0.68, 0.04, 0.46); b.set(0x9aa0a8, M.METAL); b.box(0.7, 0.02, 0.48, 0, -0.025, 0); b.pop(); }
  } else if (roof < 0.64) { /* timber water tank */
    b.set(0x57483a, M.METAL); for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) b.boxB(0.07, 0.8, 0.07, x * 0.36 + wd * 0.16, top, z * 0.36); b.set(0x8a6344, M.WOOD); b.cyl(0.55, 0.52, 0.95, 14, wd * 0.16, top + 0.8, 0); b.set(0x4e4238, M.TILES); b.cone(0.64, 0.42, 14, wd * 0.16, top + 1.75, 0);
  } else if (roof < 0.8) { /* roof garden */
    b.set(0x4a7a36, M.GRASS); b.boxB(wd * 0.7, 0.08, dp * 0.6, 0, top, 0); b.set(0x3f7a34, M.FOLIAGE); for (let i = 0; i < 9; i++) b.blob(rng.range(0.16, 0.34), 6, 5, rng.range(-0.34, 0.34) * wd, top + 0.3, rng.range(-0.3, 0.3) * dp, 1, 0.9, 1, 0.35, i);
    for (let i = 0; i < 3; i++) { b.set(rng.pick([0xe05a40, 0xf0c050, 0x3a8ac0]), M.CLOTH); const x = rng.range(-0.3, 0.3) * wd, z = rng.range(-0.3, 0.3) * dp; b.cone(0.32, 0.18, 8, x, top + 0.62, z); b.set(0xcccccc, M.METAL); b.cyl(0.02, 0.02, 0.62, 4, x, top, z); }
  }
  b.set(0xb8b6b0, M.METAL); for (let i = 0; i < rng.int(1, 4); i++) { const x = rng.range(-0.36, 0.36) * wd, z = rng.range(-0.36, 0.36) * dp; b.boxB(0.46, 0.3, 0.36, x, top, z); b.set(0x44464a, M.PLAIN); b.cyl(0.13, 0.13, 0.03, 10, x, top + 0.3, z); b.set(0xb8b6b0, M.METAL); }
  if (rng.chance(0.4)) { b.set(col, M.FACADE); b.boxB(wd * 0.36, 1.1, dp * 0.4, -wd * 0.2, top, -dp * 0.18); b.set(0xd0c6b0, M.STONE); b.boxB(wd * 0.4, 0.1, dp * 0.44, -wd * 0.2, top + 1.1, -dp * 0.18); }
  return top + 1.2;
}

/* ---------- suburban house ---------- */
function houseGeo(v) {
  const b = new MB(); const walls = [0xe9dcc0, 0xc9775a, 0xdfe3e0, 0xd9b36a, 0xa9bcc8][v]; const roofC = [0x7a3a2c, 0x474b54, 0x9a4a30, 0x3f4a3c, 0x59443a][v];
  const W = v % 2 ? 1.9 : 1.6, D = v % 2 ? 2.2 : 2.5, H = v === 3 ? 1.7 : 1.15;
  b.set(0x8a8278, M.STONE); b.boxB(W + 0.12, 0.14, D + 0.12);
  b.set(walls, v === 1 ? M.BRICK : M.WOOD); b.boxB(W, H, D, 0, 0.14, 0);
  b.set(roofC, M.TILES); b.gable(W, 0.75 + (v % 3) * 0.12, D, 0, 0.14 + H, 0, 0.16, walls, M.PLAIN);
  b.set(0xf2ece0, M.PLAIN); for (const s of [1, -1]) { for (const z of [-D * 0.24, D * 0.24]) { b.box(0.05, 0.46, 0.46, s * (W / 2 + 0.01), 0.74, z); if (H > 1.4) b.box(0.05, 0.4, 0.4, s * (W / 2 + 0.01), 1.45, z); } }
  b.set(0xffd9a0, M.WINDOW, 0.8); for (const s of [1, -1]) { for (const z of [-D * 0.24, D * 0.24]) { b.box(0.07, 0.36, 0.36, s * (W / 2 + 0.01), 0.74, z); if (H > 1.4) b.box(0.07, 0.3, 0.3, s * (W / 2 + 0.01), 1.45, z); } } b.box(0.3, 0.3, 0.06, 0, H + 0.42, D / 2 + 0.02); b.box(0.34, 0.34, 0.06, -0.42, 0.74, D / 2 + 0.01);
  b.set(0x5a3424, M.WOOD); b.box(0.34, 0.7, 0.07, 0.3, 0.49, D / 2 + 0.01);
  b.set(roofC, M.TILES); b.quad([0.0, 1.02, D / 2], [0.62, 1.02, D / 2], [0.62, 0.9, D / 2 + 0.4], [0.0, 0.9, D / 2 + 0.4]);
  b.set(0x9a5a44, M.BRICK); b.boxB(0.24, 0.8, 0.24, -W * 0.22, H + 0.45, -D * 0.22);
  if (v !== 1) { b.push(); b.at(W * 0.27, H + 0.55 + (v % 3) * 0.06, 0.1); b.rz(-Math.atan2(0.75 + (v % 3) * 0.12, W / 2)); b.set(0x16305a, M.SOLAR); b.box(W * 0.46, 0.05, D * 0.6); b.pop(); }
  return b.geo();
}

/* ---------- airliner, nose toward +Z ---------- */
function planeGeo(accent = 0x1f5fa8) {
  const b = new MB();
  b.set(0xf2f3f5, M.GLOSS); b.push(); b.rx(Math.PI / 2); b.lathe([[0.02, -3.9], [0.22, -3.2], [0.48, -2.0], [0.52, 0], [0.52, 2.2], [0.4, 3.0], [0.18, 3.45], [0.02, 3.55]], 20); b.pop();
  const wing = (pts, y, col, m = M.GLOSS) => { b.set(col, m); const T = pts.map(([x, z]) => [x, y + Math.abs(x) * 0.07, z]); const B = T.map(([x, yy, z]) => [x, yy - 0.07, z]); b.quad(T[0], T[1], T[2], T[3]); b.quad(T[3], T[2], T[1], T[0]); b.quad(B[0], B[1], B[2], B[3]); b.quad(B[3], B[2], B[1], B[0]); };
  for (const s of [1, -1]) {
    wing([[s * 0.4, 0.9], [s * 4.2, -0.9], [s * 4.2, -1.35], [s * 0.4, -0.5]], -0.16, 0xdfe3e8);
    wing([[s * 0.2, -2.7], [s * 1.7, -3.55], [s * 1.7, -3.85], [s * 0.2, -3.4]], 0.1, 0xdfe3e8);
    b.set(accent, M.GLOSS); b.push(); b.at(s * 1.55, -0.45, 0.25); b.rx(Math.PI / 2); b.cyl(0.23, 0.27, 0.9, 14, 0, -0.45, 0); b.set(0x16181c, M.METAL); b.cyl(0.2, 0.2, 0.04, 14, 0, 0.46, 0); b.pop();
    b.set(accent, M.GLOSS); b.beam([s * 4.2, -0.16 + 0.29, -1.12], [s * 4.3, 0.55, -1.35], 0.05, 0.3);
    b.set(0x1d2a3a, M.DARKGLASS); for (let z = -2.0; z < 2.4; z += 0.26) b.box(0.03, 0.09, 0.11, s * 0.517, 0.1, z);
    b.set(accent, M.GLOSS); b.box(0.02, 0.08, 5.2, s * 0.515, -0.08, 0);
  }
  b.set(accent, M.GLOSS); b.quad([0, 0.4, -2.55], [0, 0.35, -3.6], [0, 1.95, -3.95], [0, 1.95, -3.45]); b.quad([0, 0.35, -3.6], [0, 0.4, -2.55], [0, 1.95, -3.45], [0, 1.95, -3.95]);
  b.set(0x0e1620, M.DARKGLASS); b.sphere(0.3, 12, 8, 0, 0.2, 2.9, 1.15, 0.6, 1.0);
  b.set(0x303236, M.METAL); for (const [x, z] of [[0, 2.5], [0.55, -0.35], [-0.55, -0.35]]) { b.rod([x, -0.4, z], [x, -0.8, z], 0.05, 0.05, 5); b.push(); b.at(x, -0.82, z); b.rz(Math.PI / 2); b.cyl(0.15, 0.15, 0.18, 10, 0, -0.09, 0); b.pop(); }
  return b.geo();
}

function buildModern(i) {
  const w = new World(i, 'modern', 2026); const rng = w.rng;
  w.entryEl = 10 * DEG;
  w.child = { pos: V3(8, GY + 6.5, -2), r: 5.2, az: 156, el: 10, glow: [1.0, 0.78, 0.46], halo: 0.34, reflGain: 1.1 };
  w.path = [
    { t: 11.68, p: [6.5, GY + 25, 66], look: [-17, GY + 4, 18], fov: 59, focus: 48, ap: 0.4 },
    { t: 13.0, p: [-20, GY + 18, 37], look: [-41, GY + 4, -8], fov: 56, focus: 40, ap: 0.4 },
    { t: 14.25, p: [-29, GY + 22, 3], look: [-5, GY + 14, -36], fov: 58, focus: 36, ap: 0.35 },
    { t: 15.35, p: [-9, GY + 21, -25.5], look: [24, GY + 7, -26], fov: 58, focus: 34, ap: 0.4 },
    { t: 16.6, p: [13.5, GY + 13, -21.5], look: 'child', fov: 52, focus: 16, ap: 0.7 }
  ];
  w.pathPts = samplePath(w, i);
  const std = new MB(); const U = w.U;
  U.uWinCol.value.set(0xffb45a); U.uWinCol2.value.set(0xfff0d4); U.uWinLit.value = 0.2; U.uWinGain.value = 1.5; U.uAccent.value.set(0xffd9a0); U.uWave.value = 0.3;
  const SUN = V3(-0.78, 0.34, 0.2).normalize();

  makeSky(w, /* glsl */`
    float el=d.y; float az=atan(d.x,d.z); vec2 hd=normalize(d.xz+1e-6); vec3 sd=uSun;
    float sunAmt=max(dot(d,sd),0.);
    float horiz=max(dot(normalize(vec3(d.x,0.,d.z)+1e-5),normalize(vec3(sd.x,0.,sd.z))),0.);
    vec3 zen=vec3(.095,.215,.485), mid=vec3(.42,.46,.58), low=mix(vec3(.92,.56,.40), vec3(1.35,.62,.16), pow(horiz,2.));
    col=mix(low, mid, smoothstep(.02,.24,el)); col=mix(col, zen, smoothstep(.18,.72,el));
    col+=vec3(1.5,.72,.2)*pow(sunAmt,14.)*.55 + vec3(2.2,1.3,.5)*pow(sunAmt,180.);
    col+=vec3(14.,9.,4.2)*smoothstep(.99935,.99958,dot(d,sd));
    /* streaked evening clouds lit from below */
    vec2 cp=d.xz/(max(el,0.)+.2)*vec2(1.15,2.5)+vec2(uTime*.006,0.);
    float n=fbm2(cp*1.15+vec2(0.,fbm2l(cp*.7)*1.6));
    float c1=smoothstep(.52,.82,n)*smoothstep(.02,.13,el)*(1.-smoothstep(.55,.85,el));
    float edge=smoothstep(.52,.62,n)*(1.-smoothstep(.62,.8,n));
    vec3 ccol=mix(vec3(.36,.24,.34), vec3(1.25,.55,.30), clamp(.35+horiz*.8-(n-.6)*1.2,0.,1.));
    ccol+=vec3(1.6,.95,.45)*edge*(.25+pow(sunAmt,4.)*1.6);
    col=mix(col, ccol, c1*.9);
    float wisp=smoothstep(.55,.9,fbm3(vec3(hd*7., el*38.)))*smoothstep(.1,.3,el)*(1.-smoothstep(.45,.6,el));
    col=mix(col, vec3(1.1,.72,.6), wisp*.35);
    /* distant ridges and skyline in the haze */
    float r1=.012+.095*fbm3(vec3(hd*3.1,2.)); float r2=-.004+.062*fbm3(vec3(hd*5.2,9.)); float r3=-.045+.05*fbm3(vec3(hd*7.7,4.));
    col=mix(col, low*.52+vec3(.19,.15,.22), (1.-smoothstep(r1-.004,r1+.004,el))*.92);
    float bx=floor(az*70.0282); float bh=step(.6,h11(bx*1.7))*(.012+h11(bx)*.034)*step(abs(fract(az*70.0282)-.5),.34)*step(.5,fbm3(vec3(hd*2.,4.)));
    col=mix(col, low*.34+vec3(.14,.11,.15), 1.-smoothstep(r2+bh-.002,r2+bh+.002,el));
    float woods=fbm3(vec3(hd*38., el*70.));
    col=mix(col, vec3(.15,.13,.07)*(.7+.7*woods)+low*.12, 1.-smoothstep(r3-.003,r3+.003+woods*.004,el));
    float below=smoothstep(.004,-.02,el);
    vec2 gp=d.xz/(max(-el,0.)+.055);
    vec3 patchC=mix(vec3(.13,.17,.06), vec3(.36,.25,.09), smoothstep(.38,.66,vn(gp*1.15+3.)));
    patchC=mix(patchC, vec3(.07,.10,.04), smoothstep(.52,.7,fbm2l(gp*2.6)));
    patchC=mix(patchC, low*.5+vec3(.13,.1,.13), smoothstep(-.2,.0,el)*.78);
    col=mix(col, patchC, below*.94);
  `, { uSun: { value: SUN } });

  /* ---------------- terrain ---------------- */
  const riverZ = (x) => 53 + 5.2 * Math.sin(x * 0.045) + 2 * Math.sin(x * 0.021 + 2);
  const subZ = (x) => 25.5 + 0.13 * (x - 10);
  const SUB = [-17, 37];
  const park = (x, z) => Math.hypot((x - 8) / 1.13, z + 3) < 18.6;
  const hill = (x, z) => { const rr = Math.hypot(x, z); const north = smooth(-48, -74, z) + smooth(30, 70, x) * smooth(5, -45, z) * 0.5; const airfield = smooth(8, 17, segDist(x, z, MOD.runwayA, MOD.runwayB)) * smooth(11, 19, Math.hypot(x + 66, z + 34)) * smooth(5, 13, Math.hypot(x + 63.2, z + 59)); const west = smooth(79, 92, rr) * smooth(-28, -66, x) * (4.5 + 7 * fbm(x * 0.07, z * 0.07 + 9, 3)); return (smooth(66, 86, rr) * clamp(north, 0, 1) * (6 + 9 * fbm(x * 0.05 + 3, z * 0.05, 3)) + smooth(80, 93, rr) * fbm(x * 0.09, z * 0.09, 3) * 3 + west) * airfield; };
  const hf = (x, z) => {
    let y = GY + hill(x, z);
    const dr = Math.abs(z - riverZ(x)); y -= 2.1 * (1 - smooth(4.6, 6.6, dr));
    if (x > SUB[0] && x < SUB[1]) { const ds = Math.abs(z - subZ(x)); y -= 2.9 * (1 - smooth(3.0, 3.45, ds)); }
    return y;
  };
  const urban = (x, z) => (x > -27 && x < 33 && z < -23.5 && z > -66) || (Math.hypot(x - MOD.stadium[0], z - MOD.stadium[1]) < 18);
  terrain(w, hf, (x, z, y, c) => {
    if (urban(x, z) && y > GY - 0.5) c.set(0x8d857a).multiplyScalar(0.9 + 0.2 * fbm(x * 0.2, z * 0.2, 2));
    else if (y < GY - 0.6) c.set(Math.abs(z - riverZ(x)) < 7 ? 0x5a5340 : 0x6e6860);
    else { c.set(0x566f30).lerp(COL(0x877a36), smooth(0.35, 0.75, fbm(x * 0.07 + 9, z * 0.07, 3))); if (y > GY + 5) c.lerp(COL(0x6a6a30), 0.5); }
  }, { matFn: (x, z, y) => (urban(x, z) && y > GY - 0.5 ? M.STONE : y < GY - 0.6 ? M.DIRT : M.GRASS), rings: 190, segs: 420 });
  underside(w, hf, { c1: 0x6a4a34, c2: 0x3d2a1e });
  /* river water */
  { const wb = new MB(); const A = [], B = []; for (let k = 0; k <= 150; k++) { const x = -93 + k * 1.24; const z = riverZ(x); A.push([x, GY - 0.95, z - 5.9]); B.push([x, GY - 0.95, z + 5.9]); }
    const clip = (p) => { const r = Math.hypot(p[0], p[2]); if (r > 95) { p[0] *= 95 / r; p[2] *= 95 / r; } return p; };
    wb.set(0x1c4450, M.WATER); wb.grid([A.map(clip), B.map(clip)], false, false); w.mesh(wb, 'double', { cast: false }); }

  /* ---------------- roads ---------------- */
  const ln = (pts, closed = false) => new Lane(pts.map(([x, z, h = 0]) => V3(x, GY + 0.09 + h, z)), closed);
  const carLanes = [];
  const addRoad = (lane, width, opt, traffic) => { road(std, lane, width, { ground: hf, pillar: 5, ...opt }); if (traffic) carLanes.push({ lane, width, ...traffic }); };
  /* park ring */
  const ring = ln(Array.from({ length: 28 }, (_, k) => { const a = (k / 28) * TAU; return [8 + Math.sin(a) * 23.2, -3 + Math.cos(a) * 20.2]; }), true);
  addRoad(ring, 2.9, {}, { n: 26, speed: 4.2, bus: 0.18 });
  for (const x of [-17, -3.5, 10, 23.5]) addRoad(ln([[x, -22.4], [x, -34], [x, -48], [x, -66]]), 2.4, {}, { n: 9, speed: 4.6, bus: 0.1 });
  for (const z of [-33.5, -47]) addRoad(ln([[-25, z], [-8, z], [14, z], [34, z]]), 2.4, {}, { n: 10, speed: 4.4, bus: 0.12 });
  addRoad(ln([[33, -9], [44, -6], [56, -10], [66, -24], [62, -40], [48, -48], [34, -47]]), 2.4, {}, { n: 12, speed: 6, bus: 0.1 });
  /* boulevard north to the bridge and beyond */
  addRoad(ln([[-5, 16.4], [-5, 26], [-5, 36], [-5, 44]]), 3.0, {}, { n: 8, speed: 4.4, bus: 0.15 });
  addRoad(ln([[30, -3], [44, 7], [58, 12], [72, 8], [84, 14]]), 2.4, {}, { n: 8, speed: 6 });
  /* highway interchange: two carriageways crossing on different levels, loops and a flyover */
  const [ix, iz] = MOD.inter;
  const hwEW = ln([[-90, 20], [-72, 15], [-56, 10], [ix, iz], [-27, -2], [-18, -12], [-17, -22.4]]);
  const hwNS = ln([[-66, 41.5], [-56, 33], [-49, 23, 1.6], [-44, 14, 4.2], [ix, iz, 4.9], [-36, -5, 4.2], [-34, -14, 1.7], [-36, -26], [-40, -33], [-35, -42], [-26, -47]]);
  addRoad(hwEW, 4.6, { rail: true, step: 1.1 }, { n: 52, speed: 11, bus: 0.06, truck: 0.18, lanes: [-1.5, -0.62, 0.62, 1.5] });
  addRoad(hwNS, 4.2, { rail: true, step: 1.1 }, { n: 44, speed: 10, truck: 0.14, lanes: [-1.35, -0.55, 0.55, 1.35] });
  const loop = (cx, cz, R, a0, a1, h0, h1) => ln(Array.from({ length: 14 }, (_, k) => { const u = k / 13; const a = lerp(a0, a1, u); return [cx + Math.sin(a) * R, cz + Math.cos(a) * R, lerp(h0, h1, smooth(0, 1, u))]; }));
  for (const [dx, dz, a0, a1] of [[-12.5, 10.5, 2.1, -2.45], [13, -8.5, 5.25, 0.75]]) addRoad(loop(ix + dx, iz + dz, 6.6, a0, a1, 0.02, 2.6), 1.7, { step: 0.9, centerCol: null }, { n: 8, speed: 5, lanes: [0] });
  addRoad(ln([[-70, 13.5], [-57, 3, 1.5], [-49, -3, 5], [-42, -3.5, 7.6], [-34, 2, 7.8], [-30, 10, 6.4], [-31, 20, 3], [-36, 30, 0.8], [-47, 35]]), 2.0, { step: 0.9, centerCol: null, pillar: 4 }, { n: 15, speed: 8.5, lanes: [0] });

  /* ---------------- suspension bridge ---------------- */
  {
    const x = -5, z0 = 43.2, z1 = 66, deck = GY + 0.5; const rz = riverZ(x);
    const lane = new Lane([V3(x, GY + 0.1, 41), V3(x, deck, 44.5), V3(x, deck + 0.35, rz), V3(x, deck, 63), V3(x, GY + 0.3, 69), V3(x - 1.5, GY + 0.1, 80), V3(x - 3, GY + 0.1, 88)]);
    addRoad(lane, 3.4, { pillar: 0, step: 1 }, { n: 14, speed: 5, bus: 0.2 });
    const red = 0xc44a24;
    std.set(0x8e8578, M.STONE); for (const pz of [rz - 6.3, rz + 6.3]) std.boxB(5.6, 2.6, 2.2, x, GY - 2.6, pz);
    std.set(red, M.GLOSS);
    for (const pz of [rz - 6.3, rz + 6.3]) {
      for (const s of [-1, 1]) { std.beam([x + s * 2.35, GY - 0.2, pz], [x + s * 2.05, GY + 15.5, pz], 0.62, 0.8); std.sphere(0.2, 8, 6, x + s * 2.05, GY + 15.8, pz); }
      for (const yy of [4.2, 8.2, 11.8, 15.1]) std.box(4.4, 0.55, 0.52, x, GY + yy, pz);
      std.beam([x - 2.1, GY + 8.4, pz], [x + 2.1, GY + 11.6, pz], 0.2); std.beam([x + 2.1, GY + 8.4, pz], [x - 2.1, GY + 11.6, pz], 0.2);
    }
    for (const s of [-1, 1]) {
      const X = x + s * 2.0; const pts = [];
      const a = rz - 6.3, c = rz + 6.3;
      for (let k = 0; k <= 10; k++) { const u = k / 10; pts.push(V3(X, lerp(deck - 0.1, GY + 15.5, u * u * 0.55 + u * 0.45), lerp(a - 10.5, a, u))); }
      for (let k = 1; k <= 24; k++) { const u = k / 24; pts.push(V3(X, GY + 15.5 - Math.sin(u * Math.PI) * 12.7, lerp(a, c, u))); }
      for (let k = 1; k <= 10; k++) { const u = k / 10; pts.push(V3(X, lerp(GY + 15.5, deck - 0.1, u * 0.45 + (1 - (1 - u) * (1 - u)) * 0.55), lerp(c, c + 10.5, u))); }
      std.set(red, M.GLOSS); std.tube(pts, 0.14, 6);
      for (const p of pts) if (p.y > deck + 1.1) std.rod([X, deck, p.z], [X, p.y, p.z], 0.028, 0.028, 4);
      std.boxB(0.16, 0.5, c - a + 18, X, deck - 0.45, rz);
    }
    const g = new Glows(w, 40); for (let z = rz - 14; z <= rz + 14; z += 2.4) for (const s of [-1, 1]) g.add(x + s * 1.85, deck + 0.75, z, 0.2, 0xffc27a, 1.4);
    for (const pz of [rz - 6.3, rz + 6.3]) for (const s of [-1, 1]) g.add(x + s * 2.05, GY + 16.1, pz, 0.4, 0xff3a20, 2.4, 3, 3.1, 0, s * 0.2);
  }
  /* second, lower road bridge */
  { const x = 36; const rz = riverZ(x); const lane = new Lane([V3(34, GY + 0.1, 38), V3(x, GY + 0.7, rz - 6), V3(x + 0.6, GY + 0.9, rz), V3(x + 1.2, GY + 0.7, rz + 6), V3(x + 3, GY + 0.1, rz + 14)]);
    addRoad(lane, 2.6, { pillar: 0 }, { n: 6, speed: 4 }); std.set(0xa69c8c, M.STONE); for (const dz of [-3, 3]) std.boxB(3.2, 2.8, 0.7, x + 0.6, GY - 2.4, rz + dz); }

  /* ---------------- downtown ---------------- */
  const blocks = [];
  const free = (x, z, rad) => blocks.every((q) => Math.hypot(x - q[0], z - q[1]) > q[2] + rad);
  const beacons = new Glows(w, 80);
  {
    const tints = [0x39697f, 0x6e4f38, 0x6c8091, 0x243a56, 0x346a5e, 0x8a7150, 0x4a6e96, 0x9ab0bc];
    /* [x, z, height, radius, design] */
    const heroes = [[-10.5, -40.5, 33, 2.7, 0], [3, -40.5, 41, 2.9, 1], [17, -40.5, 29, 2.6, 2], [-10.5, -54.5, 28, 2.6, 4], [3.5, -55, 34, 3.0, 3], [17, -54.5, 37, 2.7, 5], [29, -54, 24, 2.4, 0], [-22, -55, 21, 2.3, 2], [29.5, -40.5, 19, 2.3, 4], [-22, -40.5, 25, 2.2, 3], [10, -63.5, 24, 2.4, 1], [-4, -64, 20, 2.2, 5]];
    heroes.forEach(([x, z, h, r, kind], k) => {
      const top = GY + h + 5;
      let hh = h;
      if (!pathClear(w, x, z, r * 1.45, top, 3.2)) hh = 12;
      const b = new MB(); const t = skyscraper(b, rng, kind, hh, r, tints[(k * 3 + 1) % tints.length]);
      const m = w.mesh(b, 'local'); m.position.set(x, GY + 0.05, z); m.rotation.y = [0, 0.1, -0.15, 0.4, 0.2, -0.1][k % 6];
      blocks.push([x, z, r * 1.7]);
      beacons.add(x, GY + t + 0.2, z, 0.45, 0xff2a14, 2.6, 3, 2.4 + (k % 3) * 0.5, 0, k * 0.17);
    });
    /* city blocks fill the grid */
    const cols = [0xb8624a, 0xd9c7a0, 0x9aa2a8, 0xc99a5e, 0xe6ded0, 0x8a5a48, 0x7e8c80, 0xc4bcb0, 0xa86e50];
    for (let n = 0; n < 1400; n++) {
      const x = rng.range(-27, 32), z = rng.range(-66, -25);
      const wd = rng.range(2.2, 4.2), dp = rng.range(2.2, 3.8); const rad = Math.max(wd, dp) * 0.62;
      if (Math.min(...[-17, -3.5, 10, 23.5].map((q) => Math.abs(x - q))) < 1.35 + wd / 2) continue;
      if (Math.min(...[-33.5, -47].map((q) => Math.abs(z - q))) < 1.35 + dp / 2) continue;
      if (!free(x, z, rad) || Math.hypot(x - 8, (z + 3) * 1.1) < 27) continue;
      let h = rng.range(2.4, 9.5) + (rng.chance(0.14) ? rng.range(4, 8) : 0);
      while (!pathClear(w, x, z, rad, GY + h + 3, 2.4) && h > 2) h -= 1.6;
      if (!pathClear(w, x, z, rad, GY + h + 3, 2.4)) continue;
      const b = new MB(); midrise(b, rng, wd, dp, h, rng.pick(cols));
      std.push(); std.at(x, GY + 0.05, z); appendBuilder(std, b); std.pop();
      blocks.push([x, z, rad]);
    }
    /* outer neighbourhoods */
    for (let n = 0; n < 2600 && blocks.length < 330; n++) {
      const a = rng.r() * TAU, R = rng.range(28, 80), x = Math.sin(a) * R, z = Math.cos(a) * R;
      if (!(x > 27 && z > -12 && z < 40) && !(x < -10 && z < -63) && !(x > 20 && z < -45)) continue;
      if (hill(x, z) > 2 || Math.abs(z - riverZ(x)) < 9.5 || (x > SUB[0] - 3 && x < SUB[1] + 4 && Math.abs(z - subZ(x)) < 6)) continue;
      if (Math.hypot(x - MOD.stadium[0], z - MOD.stadium[1]) < 18.5) continue;
      if (carLanes.some((c) => laneDist(c.lane, x, z) < c.width / 2 + 2.2)) continue;
      const wd = rng.range(2.2, 3.8), dp = rng.range(2.2, 3.4), h = rng.range(1.8, 5.5), rad = Math.max(wd, dp) * 0.66;
      if (!free(x, z, rad) || !pathClear(w, x, z, rad, hf(x, z) + h + 3, 2.4)) continue;
      const b = new MB(); midrise(b, rng, wd, dp, h, rng.pick(cols));
      std.push(); std.at(x, hf(x, z), z); std.ry(rng.pick([0, 0.2, -0.3, 1.57])); appendBuilder(std, b); std.pop();
      blocks.push([x, z, rad]);
    }
  }
  /* suburbs with gardens and solar roofs */
  const houseLists = [[], [], [], [], []];
  for (let n = 0; n < 9000; n++) {
    const a = rng.r() * TAU, R = Math.sqrt(rng.r()) * 87, x = Math.sin(a) * R, z = Math.cos(a) * R;
    if (park(x, z) || urban(x, z) || hill(x, z) > 2.4 || Math.abs(z - riverZ(x)) < 8.6) continue;
    if (x > SUB[0] - 3 && x < SUB[1] + 4 && Math.abs(z - subZ(x)) < 5.4) continue;
    if (Math.hypot(x - ix, z - iz) < 21 && z < 30) continue;
    if (segDist(x, z, MOD.runwayA, MOD.runwayB) < 13 || Math.hypot(x + 65, z + 36) < 14) continue;
    if (Math.hypot(x - MOD.site[0], z - MOD.site[1]) < 8 || Math.hypot(x - 8, z + 3) < 27.5) continue;
    if (carLanes.some((c) => laneDist(c.lane, x, z) < c.width / 2 + 1.5)) continue;
    if (!free(x, z, 1.7) || !pathClear(w, x, z, 1.4, hf(x, z) + 3, 1.8)) continue;
    const v = rng.int(0, 4); houseLists[v].push({ x, y: hf(x, z) - 0.05, z, ry: Math.round(rng.r() * 4) * Math.PI / 2 + rng.range(-0.14, 0.14), s: rng.range(0.85, 1.1) });
    blocks.push([x, z, 1.55]);
    if (houseLists.reduce((s, l) => s + l.length, 0) > 270) break;
  }
  houseLists.forEach((l, v) => scatter(w, houseGeo(v), l, { mat: 'local' }));

  /* ---------------- construction site and tower cranes ---------------- */
  {
    const [sx, sz] = MOD.site; const floors = 9;
    for (let f = 0; f <= floors; f++) {
      const y = GY + 0.15 + f * 1.3;
      if (f <= 7) { std.set(0xb5aea0, M.STONE); std.boxB(7.2, 0.18, 6, sx, y, sz); }
      if (f < floors) { std.set(f >= 7 ? 0xb4522c : 0xa8a294, f >= 7 ? M.METAL : M.STONE); for (const cx of [-3.3, -1.1, 1.1, 3.3]) for (const cz of [-2.7, 0, 2.7]) std.boxB(0.22, 1.3, 0.22, sx + cx, y + 0.18, sz + cz); if (f >= 7) { for (const cz of [-2.7, 0, 2.7]) std.box(7.0, 0.18, 0.18, sx, y + 1.42, sz + cz); for (const cx of [-3.3, -1.1, 1.1, 3.3]) std.box(0.18, 0.18, 5.6, sx + cx, y + 1.42, sz); } }
      if (f < 4) { std.set(0x3a6c86, M.CURTAIN); std.quad([sx - 3.55, y + 0.18, sz + 2.95], [sx + 3.55, y + 0.18, sz + 2.95], [sx + 3.55, y + 1.3, sz + 2.95], [sx - 3.55, y + 1.3, sz + 2.95]); std.quad([sx + 3.55, y + 0.18, sz - 2.95], [sx - 3.55, y + 0.18, sz - 2.95], [sx - 3.55, y + 1.3, sz - 2.95], [sx + 3.55, y + 1.3, sz - 2.95]); }
      else if (f < 7) { std.set(0xe0a018, M.CLOTH); for (let k = 0; k < 8; k++) std.boxB(0.04, 0.34, 0.04, sx - 3.5 + k, y + 0.18, sz + 3.0); std.box(7.2, 0.05, 0.04, sx, y + 0.52, sz + 3.0); }
    }
    blocks.push([sx, sz, 5]);
    const crane = (cx, cz, H, jib, spd, ph, col) => {
      const gy = hf(cx, cz);
      const lattice = (mb, a, c, wdt, nseg) => { const A = V3(...a), C = V3(...c), d = C.clone().sub(A).normalize(); const s1 = Math.abs(d.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0); const u1 = s1.clone().cross(d).normalize(), u2 = d.clone().cross(u1).normalize(); const cs = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; const at = (k, q) => A.clone().lerp(C, k / nseg).addScaledVector(u1, cs[q][0] * wdt / 2).addScaledVector(u2, cs[q][1] * wdt / 2).toArray(); for (let q = 0; q < 4; q++) mb.beam(at(0, q), at(nseg, q), 0.09); for (let k = 0; k < nseg; k++) for (let q = 0; q < 4; q++) { mb.beam(at(k, q), at(k + 1, (q + 1) % 4), 0.045); mb.beam(at(k + 1, q), at(k + 1, (q + 1) % 4), 0.045); } };
      std.set(0x8a857a, M.STONE); std.boxB(2.2, 0.4, 2.2, cx, gy, cz); std.set(col, M.GLOSS); lattice(std, [cx, gy + 0.4, cz], [cx, gy + H, cz], 0.78, Math.ceil(H / 1.1));
      const b = new MB(); b.set(col, M.GLOSS); lattice(b, [0, 0.5, -jib * 0.32], [0, 0.5, jib], 0.55, Math.ceil(jib * 1.32 / 0.9));
      b.set(0x6e6a64, M.STONE); b.boxB(1.1, 0.8, 1.6, 0, -0.15, -jib * 0.3); b.set(0xe9e6dc, M.PLAIN); b.boxB(0.9, 0.85, 0.9, 0.7, -0.4, 0.4); b.set(0x16242e, M.DARKGLASS); b.boxB(0.94, 0.42, 0.5, 0.72, -0.1, 0.66);
      b.set(col, M.GLOSS); b.beam([0, 0.5, 0], [0, 2.9, 0], 0.18); b.set(0x33312d, M.METAL); b.rod([0, 2.9, 0], [0, 0.8, jib * 0.78], 0.025, 0.025, 4); b.rod([0, 2.9, 0], [0, 0.8, -jib * 0.3], 0.025, 0.025, 4);
      const top = w.mesh(b, 'local'); top.position.set(cx, gy + H, cz);
      const hb = new MB(); hb.set(0x26241f, M.METAL); hb.rod([0, 0, 0], [0, -1, 0], 0.018, 0.018, 4); const cable = w.mesh(hb, 'local', { cast: false });
      const lb = new MB(); lb.set(0xe0a018, M.METAL); lb.box(0.22, 0.3, 0.22, 0, -0.1, 0); lb.set(0x7d756a, M.METAL); lb.box(2.2, 0.28, 0.28, 0, -0.75, 0); lb.set(0x2a2824, M.METAL); lb.rod([0, -0.2, 0], [0.8, -0.62, 0], 0.014, 0.014, 3); lb.rod([0, -0.2, 0], [-0.8, -0.62, 0], 0.014, 0.014, 3); const load = w.mesh(lb, 'local');
      beacons.add(cx, gy + H + 3.2, cz, 0.42, 0xff2a14, 2.8, 3, 3, 0, ph);
      w.onUpdate((t) => {
        const a = ph + Math.sin(t * spd) * 0.7; top.rotation.y = a; const d = jib * (0.55 + 0.2 * Math.sin(t * 0.37 + ph)); const drop = 6 + 3.5 * Math.sin(t * 0.5 + ph * 2);
        const x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d; cable.position.set(x, gy + H + 0.3, z); cable.scale.set(1, drop, 1); load.position.set(x, gy + H + 0.3 - drop, z); load.rotation.y = a + 0.6 + Math.sin(t * 0.8) * 0.3;
      });
    };
    crane(-31.5, -19.5, 28.5, 11, 0.21, 0.9, 0xf0b312);
    crane(-24.5, -26.5, 13.5, 6.5, 0.33, 2.7, 0xf0b312);
    crane(35.5, -57, 27, 11, 0.18, -1.0, 0xe2572a);
    crane(-47, 46, 17, 8, 0.26, 2.0, 0xf0b312);
  }

  /* ---------------- stadium ---------------- */
  {
    const [sx, sz] = MOD.stadium; const rx = 14.2, rz = 11.4; const gy = GY + 0.1;
    const ell = (k, a, y) => [sx + Math.sin(a) * rx * k, gy + y, sz + Math.cos(a) * rz * k];
    const rows = [[0.64, 0.5], [0.7, 1.1], [0.77, 1.85], [0.84, 2.65], [0.9, 3.45], [0.95, 4.1]];
    for (let j = 0; j < rows.length - 1; j++) { std.set(j % 2 ? 0xb8b0a0 : 0xa49c8e, M.STONE); std.grid([Array.from({ length: 73 }, (_, k) => ell(rows[j][0], (k / 72) * TAU, rows[j][1])), Array.from({ length: 73 }, (_, k) => ell(rows[j + 1][0], (k / 72) * TAU, rows[j + 1][1]))], true, true); }
    std.set(0x8a2f22, M.PLAIN); std.grid([Array.from({ length: 73 }, (_, k) => ell(0.64, (k / 72) * TAU, 0)), Array.from({ length: 73 }, (_, k) => ell(0.64, (k / 72) * TAU, 0.5))], false, true);
    std.set(0xd9d0bc, M.FACADE); std.grid([Array.from({ length: 73 }, (_, k) => ell(1.1, (k / 72) * TAU, 0)), Array.from({ length: 73 }, (_, k) => ell(1.13, (k / 72) * TAU, 5.2))], false, false);
    std.set(0xece6d6, M.PANEL, 0); std.grid([Array.from({ length: 73 }, (_, k) => ell(0.95, (k / 72) * TAU, 4.1)), Array.from({ length: 73 }, (_, k) => ell(1.13, (k / 72) * TAU, 5.2))], false, true);
    std.grid([Array.from({ length: 73 }, (_, k) => ell(1.17, (k / 72) * TAU, 5.7)), Array.from({ length: 73 }, (_, k) => ell(0.86, (k / 72) * TAU, 6.4))], false, false);
    std.grid([Array.from({ length: 73 }, (_, k) => ell(0.86, (k / 72) * TAU, 6.37)), Array.from({ length: 73 }, (_, k) => ell(1.17, (k / 72) * TAU, 5.67))], false, false);
    for (let k = 0; k < 36; k++) { const a = (k / 36) * TAU; std.set(0xf2ede0, M.GLOSS); std.rod(ell(1.18, a, 0), ell(1.2, a, 5.8), 0.16, 0.12, 5); std.set(0xffd9a0, M.WINDOW, 1.3); std.push(); const p = ell(1.135, a + 0.087, 0.9); std.at(...p); std.ry(Math.atan2(Math.sin(a + 0.087) / rx, Math.cos(a + 0.087) / rz)); std.box(1.2, 1.4, 0.1); std.pop(); }
    /* pitch */
    for (let k = 0; k < 10; k++) { std.set(k % 2 ? 0x2f8a30 : 0x3a9a38, M.GRASS); std.boxB(1.52, 0.08, 9.4, sx - 6.85 + k * 1.52, gy, sz); }
    std.set(0xb8683c, M.DIRT); std.annulus(0, 1, 4, gy - 0.02, sx, sz);
    const line = (x0, z0, x1, z1) => { std.set(0xf0f0ea, M.PLAIN); std.beam([sx + x0, gy + 0.1, sz + z0], [sx + x1, gy + 0.1, sz + z1], 0.07, 0.02); };
    line(-7, -4.2, 7, -4.2); line(-7, 4.2, 7, 4.2); line(-7, -4.2, -7, 4.2); line(7, -4.2, 7, 4.2); line(0, -4.2, 0, 4.2); for (const s of [-1, 1]) { line(s * 7, -2, s * 5, -2); line(s * 5, -2, s * 5, 2); line(s * 5, 2, s * 7, 2); }
    std.set(0xf0f0ea, M.PLAIN); std.torus(1.4, 0.035, 36, 3, sx, gy + 0.1, sz);
    /* crowd in the stands */
    const crowdB = new MB(); crowdB.set(0xffffff, M.PLAIN); crowdB.boxB(0.2, 0.26, 0.18); crowdB.set(0xd9a582, M.PLAIN); crowdB.sphere(0.085, 5, 4, 0, 0.34, 0);
    const seats = [];
    for (let j = 0; j < 5; j++) for (let t = 0; t < 2; t++) { const u = 0.25 + t * 0.5; const k = lerp(rows[j][0], rows[j + 1][0], u), y = lerp(rows[j][1], rows[j + 1][1], u); const n = 150; for (let a = 0; a < n; a++) { if (!rng.chance(0.84)) continue; const ang = (a / n) * TAU; const p = ell(k, ang, y - 0.05); seats.push({ x: p[0], y: p[1], z: p[2], ry: Math.atan2(sx - p[0], sz - p[2]), s: rng.range(0.85, 1.1), c: (Math.sin(ang) > 0.15 ? rng.pick([0xe03a2a, 0xf2f2f2, 0xe03a2a, 0x9a2018]) : rng.pick([0x2a5ae0, 0xf2f2f2, 0xf4c020, 0x1a2c70, 0x2a5ae0])) }); } }
    scatter(w, crowdB.geo(), seats, { mat: 'std', cast: false });
    const flash = new Glows(w, 60); for (let k = 0; k < 60; k++) { const s = rng.pick(seats); flash.add(s.x, s.y + 0.4, s.z, 0.42, 0xffffff, 5, 2, rng.range(1.2, 3.4), 0.5, rng.r()); }
    const players = new Troupe(w, personGeo('modern', 0xc89070), 24);
    for (let k = 0; k < 22; k++) { const x = sx + rng.range(-6, 6), z = sz + rng.range(-3.5, 3.5); players.add({ mode: 8, phase: rng.r() * 6, speed: 9, s: 0.95, c1: k < 11 ? 0xe83a24 : 0xf4f4f8, c2: k < 11 ? 0xf8f8f8 : 0x14224c, c3: 0x2a1c12, move: Move.loop(x, z, rng.range(0.7, 2.2), rng.range(0.6, 1.5), rng.range(0.8, 1.4) * rng.sign(), rng.r() * TAU, gy + 0.09) }); }
    std.set(0xffffff, M.PLAIN); std.sphere(0.12, 8, 6, sx + 0.6, gy + 0.2, sz + 0.4);
    const fl = new Glows(w, 100);
    for (const [fx, fz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = sx + fx * rx * 1.02, z = sz + fz * rz * 1.02;
      std.set(0xc9ccd2, M.METAL); std.cyl(0.26, 0.14, 12.5, 7, x, gy, z);
      std.push(); std.at(x, gy + 12.8, z); std.ry(Math.atan2(sx - x, sz - z)); std.rx(0.35); std.set(0x50545c, M.METAL); std.box(2.7, 1.5, 0.3); std.set(0xfff6dc, M.GLOW, 3.4); for (let a = -2; a <= 2; a++) for (let c = -1; c <= 1; c++) std.box(0.36, 0.3, 0.06, a * 0.5, c * 0.42, 0.19); std.pop();
      fl.add(x + (sx - x) * 0.02, gy + 12.8, z + (sz - z) * 0.02, 2.0, 0xfff2d0, 0.7);
    }
    blocks.push([sx, sz, 18]);
  }

  /* ---------------- airport ---------------- */
  {
    const A = V3(MOD.runwayA[0], GY + 0.12, MOD.runwayA[1]), B = V3(MOD.runwayB[0], GY + 0.12, MOD.runwayB[1]);
    const dir = B.clone().sub(A); const len = dir.length(); dir.normalize(); const side = V3(dir.z, 0, -dir.x); const yaw = Math.atan2(dir.x, dir.z);
    std.push(); std.at((A.x + B.x) / 2, GY + 0.07, (A.z + B.z) / 2); std.ry(yaw);
    std.set(0x2c2e33, M.ASPHALT); std.box(6.2, 0.12, len);
    std.set(0xeae6da, M.PLAIN); for (let z = -len / 2 + 5; z < len / 2 - 5; z += 3.2) std.box(0.18, 0.02, 1.7, 0, 0.07, z); for (const s of [-1, 1]) std.box(0.14, 0.02, len - 1, s * 2.75, 0.07, 0);
    for (const e of [-1, 1]) for (let k = -4; k <= 4; k++) if (k) std.box(0.34, 0.02, 2.4, k * 0.55, 0.07, e * (len / 2 - 2));
    std.set(0x484a4f, M.ASPHALT); std.box(3.0, 0.08, len * 0.7, -7.4, 0.0, 0); for (const z of [-len * 0.3, 0, len * 0.3]) std.box(6, 0.08, 2.4, -3.8, 0, z);
    std.set(0x76726a, M.STONE); std.box(9, 0.08, 18, -12.5, 0.0, -2);
    std.pop();
    const rl = new Glows(w, 140); for (let s = 1; s < len; s += 1.7) for (const o of [-3.15, 3.15]) { const p = A.clone().addScaledVector(dir, s).addScaledVector(side, o); rl.add(p.x, GY + 0.3, p.z, 0.2, o > 0 ? 0xffe9b0 : 0x9fd0ff, 2.0, 4); }
    /* terminal with a swooping roof, jet bridges and a control tower */
    const mid = A.clone().lerp(B, 0.5);
    const at = (along, off) => mid.clone().addScaledVector(dir, along).addScaledVector(side, off);
    const T = at(-2, 19.5);
    std.push(); std.at(T.x, GY, T.z); std.ry(yaw);
    std.set(0x6a90a8, M.CURTAIN); std.boxB(5, 2.7, 19);
    std.set(0xeef0f2, M.PANEL, 0); const roofRows = []; for (let k = 0; k <= 38; k++) { const z = -10 + k * 0.53; const y = 3.15 + Math.sin(k * 0.5) * 0.34; roofRows.push([[-3.2, y, z], [0, y + 0.55, z], [3.2, y - 0.1, z]]); } std.grid(roofRows, false, false); std.grid(roofRows.map((q) => q.map(([x, y, z]) => [x, y - 0.14, z])).reverse(), false, false);
    for (let k = -3; k <= 3; k++) { std.set(0xd0d4da, M.METAL); std.boxB(2.7, 0.55, 0.6, 3.8, 1.0, k * 2.7); std.cyl(0.1, 0.1, 1.0, 6, 4.6, 0, k * 2.7); }
    std.pop();
    const C = at(13.5, 19);
    std.set(0xd8d4ca, M.STONE); std.cyl(0.9, 0.6, 9.5, 14, C.x, GY, C.z); std.set(0xe8e6e0, M.GLOSS); std.cyl(0.7, 1.55, 0.7, 16, C.x, GY + 9.5, C.z); std.set(0x3f7890, M.CURTAIN); std.cyl(1.45, 1.75, 1.15, 16, C.x, GY + 10.2, C.z, false); std.set(0xe8e6e0, M.GLOSS); std.cyl(1.9, 1.3, 0.36, 16, C.x, GY + 11.35, C.z); std.set(0xcccccc, M.METAL); std.cyl(0.06, 0.03, 2, 5, C.x, GY + 11.7, C.z);
    beacons.add(C.x, GY + 13.8, C.z, 0.5, 0x40ff70, 2.4, 3, 4, 0, 0.1);
    const planes = [planeGeo(0xc23a2a), planeGeo(0x1f5fa8), planeGeo(0x1c8a6a)];
    for (let k = 0; k < 4; k++) { const p = at(-9.5 + k * 5.4, 12.4); const m = w.mesh(planes[k % 3], 'local'); m.position.set(p.x, GY + 0.95, p.z); m.rotation.y = yaw - Math.PI / 2; m.scale.setScalar(0.72); }
    /* the jet taking off */
    const jet = w.mesh(planeGeo(0xe0661c), 'local'); jet.scale.setScalar(1.16); const jg = new Glows(w, 12);
    const jl = [jg.add(0, 0, 0, 0.55, 0xff2a14, 3, 3, 9, 0, 0), jg.add(0, 0, 0, 0.55, 0x24ff58, 3, 3, 9, 0, 0), jg.add(0, 0, 0, 1.1, 0xfff6e0, 3), jg.add(0, 0, 0, 0.7, 0xff9a40, 1.6), jg.add(0, 0, 0, 0.7, 0xff9a40, 1.6)];
    const jetState = (t) => { const tau = Math.max(t - 10.75, 0); const s = 9 + 4.1 * tau * tau; const climb = Math.max(s - 20, 0); const h = climb * climb / (climb + 20) * 0.7; const pitch = Math.min(climb / 12, 1) * 0.3; return { s: Math.min(s, 92), h, pitch }; };
    w.onUpdate((t) => {
      const j = jetState(t); const p = A.clone().addScaledVector(dir, j.s); p.y = GY + 1.05 + j.h;
      jet.position.copy(p); jet.rotation.set(-j.pitch, yaw, 0, 'YXZ'); jet.updateMatrixWorld();
      const put = (id, x, y, z) => { const v = V3(x, y, z).applyMatrix4(jet.matrixWorld); jg.pos(id, v.x, v.y, v.z); };
      put(jl[0], 4.3, 0.2, -1.2); put(jl[1], -4.3, 0.2, -1.2); put(jl[2], 0, -0.4, 3.4); put(jl[3], 1.55, -0.45, -0.35); put(jl[4], -1.55, -0.45, -0.35); jg.touch();
    });
    /* vapour trail behind the jet */
    const trail = new Glows(w, 80); const ti = []; for (let k = 0; k < 80; k++) ti.push(trail.add(0, -90, 0, 0.4, 0xffd9b8, 0.2));
    w.onUpdate((t) => { for (let k = 0; k < 80; k++) { const back = k * 0.022; const j = jetState(t - back); const p = A.clone().addScaledVector(dir, j.s - 3.2); trail.pos(ti[k], p.x + Math.sin(k * 3.1) * k * 0.006, GY + 0.8 + j.h - j.pitch * 2.6, p.z); trail.size(ti[k], 0.28 + k * 0.016); const f = j.h > 0.4 && t - back > 11.0 ? 0.24 * (1 - k / 80) : 0; trail.color(ti[k], f, f * 0.84, f * 0.7); } trail.touch(true, true); });
  }

  /* ---------------- wind turbines on the northern hills ---------------- */
  {
    const spots = [[-52, -63], [-38, -72], [-22, -77], [-5, -80], [14, -79], [31, -74], [47, -64], [60, -51], [70, -35], [-66, -50], [-14, -86], [24, -85]];
    const blade = new MB(); blade.set(0xf2f1ec, M.GLOSS);
    for (let k = 0; k < 3; k++) { blade.push(); blade.rz((k / 3) * TAU); const A = [], B = []; for (let j = 0; j <= 10; j++) { const u = j / 10; const y = 0.35 + u * 5.6; const c = 0.12 + 0.46 * Math.sin(Math.min(u * 2.4 + 0.15, 1.57)) * (1 - u * 0.85); A.push([-c * 0.35, y, 0.06 * (1 - u)]); B.push([c * 0.65, y, -0.04]); } blade.grid([A, B]); blade.grid([B, A]); blade.pop(); }
    blade.sphere(0.34, 10, 8, 0, 0, 0.1, 1, 1, 1.3);
    const bg = blade.geo();
    for (const [x, z] of spots) {
      const gy = hf(x, z); const H = 11.5;
      std.set(0xeeece5, M.GLOSS); std.cyl(0.36, 0.17, H, 10, x, gy - 0.2, z);
      const yaw = Math.atan2(-x * 0.35 - 6, 60 - z * 0.2);
      std.push(); std.at(x, gy + H - 0.1, z); std.ry(yaw); std.box(0.55, 0.55, 1.5, 0, 0, 0.05); std.pop();
      const m = w.mesh(bg, 'local', { cast: true }); m.position.set(x + Math.sin(yaw) * 0.95, gy + H - 0.1, z + Math.cos(yaw) * 0.95); const spd = rng.range(1.3, 2.0), ph = rng.r() * TAU;
      w.onUpdate((t) => { m.rotation.set(0, yaw, t * spd + ph, 'YXZ'); });
      beacons.add(x, gy + H + 0.4, z, 0.3, 0xff2a14, 2, 3, 2.6, 0, ph / TAU);
    }
  }

  /* ---------------- subway in its open cut ---------------- */
  {
    for (const s of [-1, 1]) { const A = [], B = []; for (let x = SUB[0] + 1; x <= SUB[1] - 1; x += 2) { A.push([x, GY + 0.16, subZ(x) + s * 2.94]); B.push([x, GY - 2.95, subZ(x) + s * 2.94]); } std.set(0xb2805c, M.BRICK); std.grid(s > 0 ? [B, A] : [A, B], false, false); std.set(0xc9bfa8, M.STONE); const C2 = A.map(([x, y, z]) => [x, y + 0.02, z + s * 0.75]); std.grid(s > 0 ? [A, C2] : [C2, A], false, false); std.set(0x4a4640, M.DIRT); if (s > 0) { const F0 = B.map(([x, y, z]) => [x, GY - 2.86, z]); const F1 = B.map(([x, y, z]) => [x, GY - 2.86, z - 5.88]); std.grid([F1, F0], false, false); } std.set(0xd8d0bc, M.STONE); for (let k = 0; k < A.length - 1; k++) std.beam(A[k], A[k + 1], 0.45, 0.24); for (let k = 0; k < A.length; k++) { std.set(0x3a3c40, M.METAL); std.beam(A[k], [A[k][0], A[k][1] + 0.62, A[k][2]], 0.07); } std.set(0x3a3c40, M.METAL); for (let k = 0; k < A.length - 1; k++) std.beam([A[k][0], A[k][1] + 0.62, A[k][2]], [A[k + 1][0], A[k + 1][1] + 0.62, A[k + 1][2]], 0.07); }
    const track = (off) => new Lane(Array.from({ length: 14 }, (_, k) => { const x = SUB[0] - 1 + (SUB[1] - SUB[0] + 2) * k / 13; return V3(x, GY - 2.78, subZ(x) + off); }));
    const tracks = [track(-1.25), track(1.25)];
    for (const tr of tracks) { for (let s = 0.3; s < tr.len; s += 0.62) { const p = tr.at(s, V3()); std.set(0x4a3a2c, M.WOOD); std.push(); std.at(p.x, p.y - 0.06, p.z); std.ry(Math.atan2(1, 0.13)); std.box(1.35, 0.08, 0.22); std.pop(); } for (const o of [-0.42, 0.42]) { std.set(0x9a9690, M.METAL); for (let s = 0; s < tr.len - 2; s += 2) { const a = tr.at(s, V3()), c = tr.at(s + 2, V3()); std.beam([a.x, a.y + 0.04, a.z + o], [c.x, c.y + 0.04, c.z + o], 0.07); } } }
    for (const [px, dirn] of [[SUB[0] + 0.6, 1], [SUB[1] - 0.6, -1]]) { const z = subZ(px); std.set(0x9c8f7a, M.BRICK); std.push(); std.at(px, GY - 3.0, z); std.ry(Math.PI / 2); std.extrude([[-3.6, 0], [3.6, 0], [3.6, 3.7], [-3.6, 3.7]], 0.8, 0, [archPts(2.25, 1.5, 0.9, 10, -1.25, 0.05).reverse(), archPts(2.25, 1.5, 0.9, 10, 1.25, 0.05).reverse()]); std.pop(); std.set(0x050506, M.PLAIN); std.boxB(0.1, 2.6, 5.2, px - dirn * 0.55, GY - 2.95, z); }
    /* station: platforms, canopy, lamps */
    for (const s of [-1, 1]) { std.set(0xcfc7b4, M.STONE); std.push(); std.at(9, GY - 2.66, subZ(9) + s * 2.4); std.ry(-Math.atan(0.13)); std.box(18, 0.42, 0.94); std.set(0xf0c830, M.PLAIN); std.box(18, 0.03, 0.12, 0, 0.23, -s * 0.42);
      for (const cx of [-6.2, 6.6]) { std.set(0x2f6b6a, M.METAL); for (const q of [-1.5, 1.5]) std.boxB(0.12, 2.3, 0.12, cx + q, 0.2, s * 0.42); std.set(0xd8482c, M.GLOSS); std.box(3.8, 0.12, 0.72, cx, 2.55, s * 0.38); std.set(0x1e3a5a, M.SOLAR); std.box(3.5, 0.04, 0.6, cx, 2.64, s * 0.38); std.set(0xffe2b0, M.GLOW, 2.4); for (let q = -1.4; q <= 1.5; q += 0.7) std.box(0.34, 0.05, 0.12, cx + q, 2.47, s * 0.3); }
      std.set(0xfff0d0, M.GLOW, 2.0); for (let x = -8.6; x <= 8.6; x += 1.15) std.box(0.5, 0.04, 0.09, x, 0.235, -s * 0.3);
      std.pop(); }
    const car = new MB(); car.set(0xf2f4f6, M.GLOSS); car.boxB(1.22, 0.34, 3.3, 0, 0.22, 0); car.set(0xfff0c8, M.WINDOW, 2.1); car.boxB(1.19, 0.52, 3.22, 0, 0.56, 0); car.set(0xf2f4f6, M.GLOSS); for (let z = -1.5; z <= 1.5; z += 0.6) car.boxB(1.23, 0.52, 0.11, 0, 0.56, z); car.set(0x1262c4, M.GLOSS); car.boxB(1.235, 0.16, 3.3, 0, 0.42, 0); car.boxB(1.22, 0.16, 3.3, 0, 1.08, 0); car.set(0xd8321e, M.GLOSS); car.boxB(1.24, 0.07, 3.31, 0, 1.1, 0); car.set(0x1a74d8, M.GLOSS); car.push(); car.at(0, 1.24, 0); car.rx(Math.PI / 2); car.sc(1.0, 1, 0.28); car.cyl(0.56, 0.56, 3.2, 12, 0, -1.6, 0); car.pop(); car.set(0xf2f4f6, M.GLOSS); car.boxB(0.2, 0.04, 2.7, 0, 1.38, 0); car.set(0x22252a, M.METAL); for (const z of [-1.1, 1.1]) car.boxB(0.9, 0.2, 0.7, 0, 0.04, z);
    const cg = car.geo(); const cars = [];
    for (let tr = 0; tr < 2; tr++) for (let k = 0; k < 6; k++) { const m = w.mesh(cg, 'local'); m.scale.set(1.08, 1.22, 1.04); cars.push([m, tr, k]); }
    const tg = new Glows(w, 4); const tl = [tg.add(0, 0, 0, 0.8, 0xfff4d0, 3), tg.add(0, 0, 0, 0.8, 0xfff4d0, 3)];
    const p = V3();
    w.onUpdate((t) => {
      for (const [m, tr, k] of cars) {
        const lane = tracks[tr]; const cycle = lane.len + 30; const head = mod((tr ? 24 : 8) + t * 8.5, cycle); const s = head - k * 3.45;
        const vis = s > 1.6 && s < lane.len - 1.6; m.visible = vis; if (!vis) { if (k === 0) tg.pos(tl[tr], 0, -90, 0); continue; }
        const u = tr ? lane.len - s : s; lane.at(u, p); m.position.copy(p); m.rotation.y = Math.atan2(tr ? -1 : 1, tr ? -0.13 : 0.13);
        if (k === 0) tg.pos(tl[tr], p.x + (tr ? -1.8 : 1.8), p.y + 0.5, p.z);
      }
      tg.touch();
    });
  }

  /* ---------------- central park and the globe monument ---------------- */
  const Q = w.child.pos, qr = w.child.r;
  const appr = dirFromAzEl(w.child.az * DEG, w.child.el * DEG);
  const pool = new MB();
  {
    const gy = GY;
    std.set(0xcbb996, M.COBBLE); std.annulus(8.4, 10.6, 96, gy + 0.07, Q.x, Q.z);
    std.set(0xd9ccb0, M.STONE); std.cyl(8.5, 8.4, 0.22, 72, Q.x, gy, Q.z);
    std.set(0xe9dfca, M.MARBLE); std.torus(7.3, 0.34, 90, 8, Q.x, gy + 0.38, Q.z);
    pool.set(0x2a6a74, M.WATER); pool.annulus(3.6, 7.1, 80, gy + 0.44, Q.x, Q.z); w.mesh(pool, 'std', { cast: false });
    /* sculpted cradle holding the sphere */
    std.set(0xe8ddc6, M.MARBLE); std.lathe([[4.6, 0], [3.9, 0.35], [3.2, 0.55], [3.05, 1.0], [3.35, 1.35], [3.42, 1.55]], 56, { x: Q.x, y: gy + 0.22, z: Q.z });
    std.set(0xcdbb98, M.MARBLE); std.disc(3.36, 56, Q.x, gy + 1.22, Q.z);
    std.set(0xd9a54a, M.BRASS); std.torus(3.42, 0.17, 80, 8, Q.x, gy + 1.78, Q.z); std.torus(4.45, 0.07, 80, 6, Q.x, gy + 0.55, Q.z);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; std.set(0xd9a54a, M.BRASS); std.tube([V3(Q.x + Math.sin(a) * 4.5, gy + 0.4, Q.z + Math.cos(a) * 4.5), V3(Q.x + Math.sin(a) * 3.9, gy + 1.5, Q.z + Math.cos(a) * 3.9), V3(Q.x + Math.sin(a) * 3.55, gy + 2.05, Q.z + Math.cos(a) * 3.55)], (u) => 0.16 - u * 0.09, 6, true); }
    std.set(0xfff0c8, M.GLOW, 2.0); std.torus(3.62, 0.05, 80, 4, Q.x, gy + 1.62, Q.z); std.torus(8.46, 0.045, 100, 3, Q.x, gy + 0.2, Q.z);
    /* fountain jets arcing into the basin */
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * TAU;
      particles(w, rng, 46, (n, r) => [[Q.x + Math.sin(a) * 6.8, gy + 0.5, Q.z + Math.cos(a) * 6.8, n / 46], [-Math.sin(a) * 2.3, -Math.cos(a) * 2.3, r.range(0.035, 0.065), r.range(1.9, 2.4)], [0, 0, 0, 0]], `
        float q=fract(a0.w+uTime*.85); pos=a0.xyz+vec3(a1.x*q, a1.w*q*(1.-q)*3.1, a1.y*q); size=a1.z; col=vec4(vec3(1.25,.95,.72)*.75, .65*(1.-q*.4));`);
    }
    /* park paths, pond, benches, lamp posts */
    const path = (pts, wdt = 1.35) => { const l = new Lane(pts.map(([x, z]) => V3(x, gy + 0.06, z))); road(std, l, wdt, { color: 0xd2bd92, mat: M.DIRT, lines: false }); return l; };
    w.parkPaths = [];
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.3; w.parkPaths.push(path([[Q.x + Math.sin(a) * 10.4, Q.z + Math.cos(a) * 10.4], [Q.x + Math.sin(a + 0.18) * 14.5, Q.z + Math.cos(a + 0.18) * 14.5], [Q.x + Math.sin(a + 0.05) * 19.5, -2.6 + Math.cos(a + 0.05) * 17.4]])); }
    const outer = new Lane(Array.from({ length: 20 }, (_, k) => { const a = (k / 20) * TAU; return V3(8 + Math.sin(a) * 16.2, gy + 0.05, -3 + Math.cos(a) * 14.4); }), true); road(std, outer, 1.2, { color: 0xd2bd92, mat: M.DIRT, lines: false }); w.parkLoop = outer;
    const pond = new MB(); pond.set(0x214f58, M.WATER); pond.push(); pond.at(-5, gy + 0.1, 6.5); pond.sc(1.35, 1, 0.9); pond.disc(3.6, 36, 0, 0, 0); pond.pop(); w.mesh(pond, 'std', { cast: false });
    std.set(0xb8ac94, M.STONE); std.push(); std.at(-5, gy + 0.11, 6.5); std.sc(1.35, 1, 0.9); std.torus(3.66, 0.13, 52, 5); std.pop();
    const lamps = new Glows(w, 90);
    for (let k = 0; k < 44; k++) { const a = (k / 44) * TAU; const R = k % 2 ? 10.9 : 15.2; const x = Q.x + Math.sin(a) * R, z = Q.z + Math.cos(a) * R;
      std.set(0x23302c, M.METAL); std.cyl(0.055, 0.04, 1.65, 6, x, gy, z); std.set(0xffd9a0, M.GLOW, 3); std.sphere(0.11, 7, 5, x, gy + 1.72, z); lamps.add(x, gy + 1.72, z, 0.5, 0xffb860, 0.8);
      if (k % 3 === 0) { const bx = Q.x + Math.sin(a + 0.07) * (R + 0.7), bz = Q.z + Math.cos(a + 0.07) * (R + 0.7); std.push(); std.at(bx, gy, bz); std.ry(a + 0.07 + Math.PI); std.set(0x8a5a34, M.WOOD); std.box(0.95, 0.07, 0.34, 0, 0.3, 0); std.box(0.95, 0.3, 0.06, 0, 0.55, -0.17); std.set(0x222222, M.METAL); std.box(0.05, 0.3, 0.3, 0.4, 0.15, 0); std.box(0.05, 0.3, 0.3, -0.4, 0.15, 0); std.pop(); } }
    /* picnic blankets and cart umbrellas */
    for (let k = 0; k < 24; k++) { const a = rng.r() * TAU, R = rng.range(11.4, 18); const x = Q.x + Math.sin(a) * R, z = Q.z + 0 + Math.cos(a) * R * 0.92; if (!park(x, z) || Math.hypot(x + 5, z - 6.5) < 5.2) continue; std.set(rng.pick([0xd84a3a, 0x3a78c8, 0xe8c23a, 0xf0ead8, 0x7a4aa8]), M.CLOTH); std.push(); std.at(x, gy + 0.05, z); std.ry(rng.r() * 3); std.box(1.1, 0.03, 0.9); std.pop(); }
    for (const [a, c] of [[0.9, 0xe8483a], [2.4, 0x2f9a78], [3.9, 0xf2b42a], [5.4, 0x3a6ec8]]) { const x = Q.x + Math.sin(a) * 12.6, z = Q.z + Math.cos(a) * 12.6; std.set(0xf0ead8, M.GLOSS); std.boxB(1.2, 0.62, 0.7, x, gy + 0.2, z); std.set(0x222222, M.METAL); std.sphere(0.2, 8, 6, x + 0.45, gy + 0.2, z + 0.36, 1, 1, 0.35); std.sphere(0.2, 8, 6, x - 0.45, gy + 0.2, z + 0.36, 1, 1, 0.35); std.cyl(0.03, 0.03, 1.5, 5, x, gy + 0.8, z); std.set(c, M.CLOTH); std.cone(0.95, 0.44, 10, x, gy + 2.1, z); }
  }

  /* ---------------- vegetation ---------------- */
  {
    const kinds = [['oak', 5], ['oak', 9], ['poplar', 3], ['birch', 7], ['pine', 2]]; const lists = kinds.map(() => []);
    const greens = [0x5f8a2a, 0x7a9a30, 0x4a7a30, 0x92962c, 0x6c8c28, 0xb88a24, 0x3f6a2c];
    const addTree = (x, z, s, k) => lists[k].push({ x, y: hf(x, z) - 0.05, z, s, ry: rng.r() * TAU, c: rng.pick(greens) });
    let n = 0;
    for (let k = 0; k < 2400 && n < 190; k++) {
      const a = rng.r() * TAU, R = rng.range(10.9, 20.5), x = Q.x + Math.sin(a) * R, z = -3 + Math.cos(a) * R * 0.92;
      if (!park(x, z) || Math.hypot(x + 5, z - 6.5) < 5.4) continue;
      const toAppr = Math.abs(mod(Math.atan2(x - Q.x, z - Q.z) - Math.atan2(appr.x, appr.z) + Math.PI, TAU) - Math.PI);
      if (toAppr < 0.34 || !pathClear(w, x, z, 1.1, hf(x, z) + 3.2, 1.6)) continue;
      if (w.parkPaths.some((l) => laneDist(l, x, z) < 1.2) || laneDist(w.parkLoop, x, z) < 1.1) continue;
      addTree(x, z, rng.range(0.65, 1.1), rng.int(0, 3)); n++;
    }
    for (let k = 0; k < 14000 && n < 1250; k++) {
      const a = rng.r() * TAU, R = Math.sqrt(rng.r()) * 91, x = Math.sin(a) * R, z = Math.cos(a) * R;
      if (park(x, z) || urban(x, z) || Math.abs(z - riverZ(x)) < 6.9) continue;
      if (x > SUB[0] - 2 && x < SUB[1] + 2 && Math.abs(z - subZ(x)) < 4.4) continue;
      if (!free(x, z, 0.6) || segDist(x, z, MOD.runwayA, MOD.runwayB) < 7 || Math.hypot(x + 66, z + 36) < 13) continue;
      if (carLanes.some((c) => laneDist(c.lane, x, z) < c.width / 2 + 0.9)) continue;
      if (!pathClear(w, x, z, 0.9, hf(x, z) + 3, 1.4)) continue;
      const wooded = hill(x, z) > 1.5 || fbm(x * 0.07, z * 0.07 + 4, 3) > 0.52;
      if (!wooded && !rng.chance(0.2)) continue;
      addTree(x, z, rng.range(0.55, 1.05), hill(x, z) > 3 && rng.chance(0.55) ? 4 : rng.int(0, 3)); n++;
    }
    lists.forEach((l, k) => scatter(w, treeGeo(kinds[k][0], kinds[k][1]), l));
    const grass = [], flowers = [];
    for (let k = 0; k < 2600; k++) { const a = rng.r() * TAU, R = rng.range(10.8, 21), x = Q.x + Math.sin(a) * R, z = -3 + Math.cos(a) * R * 0.92; if (park(x, z) && Math.hypot(x + 5, z - 6.5) > 4.9 && laneDist(w.parkLoop, x, z) > 0.8) grass.push({ x, y: GY, z, s: rng.range(0.4, 0.75), ry: rng.r() * TAU, c: rng.pick([0x7aa83a, 0x94b840, 0x68942e]) }); }
    scatter(w, treeGeo('grass', 1), grass, { cast: false });
    const fb = new MB(); fb.set(0xffffff, M.PLAIN); for (let k = 0; k < 9; k++) fb.sphere(0.075, 5, 4, Math.sin(k * 2.4) * 0.1 * Math.sqrt(k), 0.1 + (k % 3) * 0.03, Math.cos(k * 2.4) * 0.1 * Math.sqrt(k));
    for (let k = 0; k < 170; k++) { const a = rng.r() * TAU, R = rng.range(11, 20), x = Q.x + Math.sin(a) * R, z = -3 + Math.cos(a) * R * 0.92; if (park(x, z) && Math.hypot(x + 5, z - 6.5) > 4.9) flowers.push({ x, y: GY, z, s: rng.range(0.8, 1.3), c: rng.pick([0xe83a5a, 0xf4c02a, 0xf4f0f8, 0xa84ae0, 0xf4782a]) }); }
    scatter(w, fb.geo(), flowers, { mat: 'std', cast: false });
  }

  /* ---------------- people ---------------- */
  {
    const tops = [0xd8402e, 0x2e6ad8, 0xf0efe8, 0x23262e, 0xf2b52c, 0x2f9468, 0x8a4ac0, 0xe87aa0, 0x5ab8d8, 0x9a9690, 0xe8662a];
    const bots = [0x26324e, 0x1c1c20, 0x4a5a78, 0xb8a888, 0x5a4434, 0x2e3a2e], hair = [0x1c120a, 0x4a2c14, 0x8a6432, 0x0c0a09, 0xb89a60, 0x6a6660];
    const mk = (style, skin, cap) => new Troupe(w, personGeo(style, skin), cap);
    const kinds = [mk('modern', 0xe0ac88, 300), mk('modern', 0x8a5a3c, 180), mk('modernW', 0xeab898, 240), mk('phone', 0xd9a07c, 150)];
    const cols = () => ({ c1: rng.pick(tops), c2: rng.pick(bots), c3: rng.pick(hair) });
    const flashes = new Glows(w, 130);
    /* the crowd around the monument */
    let n = 0;
    for (let k = 0; k < 900 && n < 240; k++) {
      const a = rng.r() * TAU, R = rng.range(7.85, 11.6), x = Q.x + Math.sin(a) * R, z = Q.z + Math.cos(a) * R;
      const toAppr = Math.abs(mod(a - Math.atan2(appr.x, appr.z) + Math.PI, TAU) - Math.PI);
      if (toAppr < 0.17 && R > 8.6) continue;
      const y = R < 8.45 ? GY + 0.22 : GY + 0.07; const face = Math.atan2(Q.x - x, Q.z - z) + rng.range(-0.25, 0.25); const s = rng.chance(0.14) ? rng.range(0.55, 0.7) : rng.range(0.86, 1.08);
      const photo = rng.chance(0.33);
      const troupe = photo ? kinds[3] : rng.pick(kinds.slice(0, 3));
      troupe.add({ x, y, z, yaw: face, s, mode: photo ? 6 : rng.pick([1, 1, 1, 9, 11]), phase: rng.r() * 9, speed: rng.range(1.4, 2.8), ...cols() });
      if (photo && n % 1 === 0) flashes.add(x + Math.sin(face) * 0.35 * s, y + 0.82 * s, z + Math.cos(face) * 0.35 * s, 0.75, 0xf4f8ff, 8, 2, rng.range(0.9, 2.6), 0.62, rng.r());
      n++;
    }
    /* strollers, joggers, children and picnics in the park */
    for (let k = 0; k < 120; k++) { const lane = k % 3 ? w.parkLoop : rng.pick(w.parkPaths); const sp = rng.range(0.55, 1.0) * rng.sign() * (k % 11 === 0 ? 2.4 : 1); rng.pick(kinds.slice(0, 3)).add({ mode: k % 11 === 0 ? 8 : 0, phase: rng.r() * 9, speed: Math.abs(sp) * 8, s: rng.range(0.85, 1.05), ...cols(), move: Move.along(lane, rng.r() * lane.len, sp, rng.range(-0.4, 0.4)) }); }
    for (let k = 0; k < 24; k++) { const a = rng.r() * TAU, R = rng.range(12, 18); const x = Q.x + Math.sin(a) * R, z = -3 + Math.cos(a) * R * 0.9; rng.pick(kinds.slice(0, 3)).add({ mode: 8, phase: rng.r() * 9, speed: 11, s: rng.range(0.48, 0.65), ...cols(), move: Move.loop(x, z, rng.range(0.5, 1.7), rng.range(0.5, 1.7), rng.range(1.2, 2.2) * rng.sign(), a, GY + 0.04) }); }
    for (let k = 0; k < 66; k++) { const a = rng.r() * TAU, R = rng.range(11.6, 17.8); const x = Q.x + Math.sin(a) * R, z = -3 + Math.cos(a) * R * 0.9; if (Math.hypot(x + 5, z - 6.5) < 5) continue; rng.pick(kinds.slice(0, 3)).add({ x, y: GY + 0.03, z, yaw: rng.r() * TAU, mode: 3, phase: rng.r() * 9, speed: 2, s: rng.range(0.8, 1.0), ...cols() }); }
    const dogs = new Troupe(w, quadGeo('dog'), 16);
    for (let k = 0; k < 14; k++) { const a = rng.r() * TAU, R = rng.range(11.6, 17); dogs.add({ mode: 23, phase: rng.r() * 9, speed: 11, s: rng.range(0.8, 1.15), c1: rng.pick([0xc8964c, 0x3a2a1c, 0xe8e0d0, 0x7a5a38]), c3: 0x3a2a1c, move: Move.loop(Q.x + Math.sin(a) * R, -3 + Math.cos(a) * R * 0.9, rng.range(0.8, 2), rng.range(0.8, 2), rng.range(1.1, 1.9) * rng.sign(), a, GY + 0.02) }); }
    /* pavements, station platforms and plazas */
    for (let k = 0; k < 150; k++) { const v = rng.chance(0.5); const lineV = [-17, -3.5, 10, 23.5], lineH = [-33.5, -47]; const c = v ? rng.pick(lineV) + rng.sign() * 1.55 : rng.pick(lineH) + rng.sign() * 1.55; const u = v ? rng.range(-63, -25) : rng.range(-23, 31); const sp = rng.range(0.5, 0.95) * rng.sign(); const span = rng.range(4, 9); const ph = rng.r() * TAU;
      rng.pick(kinds.slice(0, 3)).add({ mode: 0, phase: rng.r() * 9, speed: Math.abs(sp) * 8, s: rng.range(0.85, 1.05), ...cols(), move: (t, o) => { const q = ph + (t * sp) / span; const off = Math.sin(q) * span; o.x = v ? c : u + off; o.z = v ? u + off : c; o.y = GY + 0.06; const f = Math.cos(q) * sp >= 0; o.yaw = v ? (f ? 0 : Math.PI) : (f ? Math.PI / 2 : -Math.PI / 2); } }); }
    for (let k = 0; k < 46; k++) { const x = rng.range(0.8, 17.2), s = rng.sign(); rng.pick(kinds.slice(0, 3)).add({ x, y: GY - 2.45, z: subZ(x) + s * rng.range(2.35, 2.9), yaw: s > 0 ? Math.PI : 0, mode: 1, phase: rng.r() * 9, speed: 2, s: 0.88, ...cols() }); }
    for (const [cx, cz, R] of [[MOD.stadium[0] - 18, MOD.stadium[1] + 3, 3.5], [-5, 39, 2.5], [8, 21, 3]]) for (let k = 0; k < 22; k++) { const x = cx + rng.range(-R, R), z = cz + rng.range(-R, R) * 0.4; rng.pick(kinds.slice(0, 3)).add({ mode: 0, phase: rng.r() * 9, speed: 5.5, s: rng.range(0.8, 1.02), ...cols(), move: Move.loop(x, z, rng.range(0.5, 2), rng.range(0.4, 1.4), rng.range(0.4, 0.8) * rng.sign(), rng.r() * TAU, hf) }); }
  }

  /* ---------------- traffic with head- and tail-lights ---------------- */
  {
    const total = carLanes.reduce((a, c) => a + c.n, 0);
    const T = { sedan: new Troupe(w, carGeo('sedan'), total), suv: new Troupe(w, carGeo('suv'), total), taxi: new Troupe(w, carGeo('taxi'), total), bus: new Troupe(w, carGeo('bus'), 60), truck: new Troupe(w, carGeo('truck'), 60) };
    const lights = new Glows(w, total * 2 + 10);
    const paints = [0xc02c20, 0x1c4a9a, 0xe8e8e4, 0x16181c, 0x8a9098, 0xd8a81c, 0x2a7a5a, 0x7a2a5a, 0xc8ced6, 0x3a3e46];
    const p = V3(); const veh = [];
    for (const c of carLanes) {
      const lanes = c.lanes || [-c.width * 0.25, c.width * 0.25];
      for (let k = 0; k < c.n; k++) {
        const off = lanes[k % lanes.length]; const dir = off < 0 || (lanes.length === 1) ? 1 : -1;
        let type = rng.chance(c.truck || 0) ? 'truck' : rng.chance(c.bus || 0) ? 'bus' : rng.pick(['sedan', 'sedan', 'suv', 'suv', 'taxi']);
        const sc = 0.82; const speed = c.speed * (0.9 + 0.2 * hash2i(Math.round(off * 10), c.n)) * dir;
        const s0 = (k / c.n) * c.lane.len + rng.range(-0.8, 0.8);
        const color = type === 'bus' ? rng.pick([0xd8342a, 0x2a6ac0, 0xe8a81c]) : type === 'taxi' ? 0xf4bc10 : rng.pick(paints);
        const idx = T[type].add({ c1: color, mode: 0, speed: Math.abs(speed) * 7, s: sc });
        const half = { bus: 1.3, truck: 0.95 }[type] || 0.62;
        veh.push([T[type], idx, c, s0, speed, off, sc, lights.add(0, 0, 0, 0.34, 0xfff0cc, 1.25, 4), lights.add(0, 0, 0, 0.28, 0xff2010, 1.35, 4), half]);
      }
    }
    w.onUpdate((t) => {
      for (const [troupe, id, c, s0, speed, off, sc, hl, tl, half] of veh) {
        const s = mod(s0 + speed * t, c.lane.len); const yaw = c.lane.frame(s, p, 1.2);
        const x = p.x + Math.cos(yaw) * off, z = p.z - Math.sin(yaw) * off, y = p.y + 0.02;
        const heading = yaw + (speed < 0 ? Math.PI : 0); const pitch = -Lane.pitch * Math.sign(speed);
        const edge = c.lane.closed ? 1 : smooth(0, 2.2, s) * smooth(c.lane.len, c.lane.len - 2.2, s);
        troupe.put(id, x, y, z, heading, sc * Math.max(edge, 0.001), pitch, 0);
        const fx = Math.sin(heading) * (half + 0.06) * sc, fz = Math.cos(heading) * (half + 0.06) * sc;
        lights.pos(hl, x + fx, y + 0.24, z + fz); lights.pos(tl, x - fx, y + 0.28, z - fz);
        lights.size(hl, 0.34 * edge); lights.size(tl, 0.28 * edge);
      }
      for (const k in T) T[k].mesh.instanceMatrix.needsUpdate = true;
      lights.touch(false, true);
    });
    const poles = new Glows(w, 160);
    for (const c of carLanes.slice(0, 10)) for (let s = 2; s < c.lane.len && poles.n < 158; s += 7.5) { c.lane.frame(s, p); const yaw = c.lane.frame(s, p); const x = p.x + Math.cos(yaw) * (c.width / 2 + 0.35), z = p.z - Math.sin(yaw) * (c.width / 2 + 0.35); if (!pathClear(w, x, z, 0.2, p.y + 2.4, 1)) continue; std.set(0x4a4e54, M.METAL); std.cyl(0.05, 0.035, 2.1, 5, x, p.y - 0.1, z); std.beam([x, p.y + 2.0, z], [x - Math.cos(yaw) * 0.55, p.y + 2.05, z + Math.sin(yaw) * 0.55], 0.05); std.set(0xffdca0, M.GLOW, 2.6); std.sphere(0.09, 6, 4, x - Math.cos(yaw) * 0.55, p.y + 2.0, z + Math.sin(yaw) * 0.55); poles.add(x - Math.cos(yaw) * 0.55, p.y + 2.0, z + Math.sin(yaw) * 0.55, 0.45, 0xffb258, 0.7); }
  }

  /* ---------------- boats, birds, helicopter ---------------- */
  {
    const river = new Lane(Array.from({ length: 24 }, (_, k) => { const x = -76 + k * 6.6; return V3(x, GY - 0.92, riverZ(x)); }));
    const fleet = [['barge', 12, 2.2, 2.4], ['sail', 40, 1.5, -2.6], ['sail', 92, 1.3, 2.8], ['speed', 66, 6.5, -1.8], ['speed', 120, 5.4, 1.9], ['barge', 104, 1.8, -2.2], ['sail', 138, 1.2, -3.0]];
    for (const [kind, s0, sp, off] of fleet) {
      const m = w.mesh(boatGeo(kind), 'local'); const dir = off < 0 ? -1 : 1; const p = V3();
      w.onUpdate((t) => { const s = mod(s0 + sp * dir * t, river.len); const yaw = river.frame(s, p); m.position.set(p.x + Math.cos(yaw) * off, p.y + Math.sin(t * 2 + s0) * 0.025, p.z - Math.sin(yaw) * off); m.rotation.y = yaw + (dir < 0 ? Math.PI : 0); });
      if (kind !== 'sail') { const wl = new Lane(Array.from({ length: 24 }, (_, k) => { const x = -76 + k * 6.6; return V3(x, GY - 0.95, riverZ(x) - off * 0.99); })); wake(w, rng, wl, sp * dir, s0, 44, 0.3); }
    }
    const heli = new MB(); heli.set(0xc8281e, M.GLOSS); heli.sphere(0.6, 14, 10, 0, 0, 0.2, 0.75, 0.8, 1.35); heli.set(0x10202c, M.DARKGLASS); heli.sphere(0.46, 12, 9, 0, 0.1, 0.62, 0.82, 0.75, 1.0); heli.set(0xc8281e, M.GLOSS); heli.rod([0, 0.1, -0.5], [0, 0.22, -2.1], 0.2, 0.08, 8); heli.box(0.05, 0.62, 0.3, 0, 0.45, -2.08); heli.set(0x33363c, M.METAL); heli.cyl(0.07, 0.07, 0.3, 6, 0, 0.45, 0.1); for (const s of [-1, 1]) { heli.rod([s * 0.4, -0.65, -0.35], [s * 0.4, -0.65, 0.85], 0.035, 0.035, 5); heli.rod([s * 0.4, -0.65, 0.2], [s * 0.25, -0.35, 0.2], 0.03, 0.03, 4); }
    const rotor = new MB(); rotor.set(0x24262a, M.METAL); rotor.box(4.2, 0.03, 0.15); rotor.box(0.15, 0.03, 4.2);
    const hm = w.mesh(heli, 'local'), rm = w.mesh(rotor, 'local', { cast: false });
    const hg = new Glows(w, 2); const hl = hg.add(0, 0, 0, 0.4, 0xff3020, 3, 3, 8, 0, 0);
    w.onUpdate((t) => { const a = t * 0.22 + 3.9; const x = -2 + Math.sin(a) * 30, z = -24 + Math.cos(a) * 24, y = GY + 31 + Math.sin(t * 0.6) * 0.8; hm.position.set(x, y, z); hm.rotation.set(0.1, a + Math.PI / 2, 0.08, 'YXZ'); rm.position.set(x, y + 0.76, z); rm.rotation.y = t * 34; hg.pos(hl, x, y - 0.5, z); hg.touch(); });
    flocks(w, [{ n: 26, c: [-18, GY + 27, 34], r: 11, w: 0.34, a: 2 }, { n: 20, c: [22, GY + 33, -30], r: 15, w: -0.27, a: 4 }, { n: 14, c: [-30, GY + 7, 52], r: 7, w: 0.5, a: 1, s: 0.8 }], 0x2a241e);
  }

  /* warm pools of light under the lamps and in the plazas */
  w.mesh(std, 'std');

  w.sun(0xffb264, 4.3, SUN.toArray(), { ext: 100 });
  w.hemi(0x8fb2f0, 0x8a6a4c, 0.85);
  const rim = new THREE.DirectionalLight(0xb8c8ff, 0.45); rim.position.set(60, 40, -30); w.scene.add(rim);
  w.look = { ...w.look, exposure: 0.92, tint: [1.04, 0.99, 0.93], sat: 1.12, contrast: 1.07, lift: [0.004, 0.0015, 0.002], hazeCol: [0.62, 0.4, 0.3], hazeSun: [1.35, 0.72, 0.3], hazeDensity: 0.0052, hazeFalloff: 0.085, hazeStart: 22, sunDir: SUN, ao: 0.9, aoRadius: 1.0, bloom: 0.7, bloomThresh: 1.25, vignette: 0.28, envInt: 0.78, glintCol: [1.0, 0.88, 0.68] };
  return w;
}

/* ---------- small helpers ---------- */
function appendBuilder(dst, src) {
  const v = V3(), n = V3(); const base = dst.n;
  for (let i = 0; i < src.n; i++) {
    v.set(src.P[i * 3], src.P[i * 3 + 1], src.P[i * 3 + 2]).applyMatrix4(dst.m);
    n.set(src.N[i * 3], src.N[i * 3 + 1], src.N[i * 3 + 2]).applyMatrix3(dst.nm).normalize();
    dst.P.push(v.x, v.y, v.z); dst.N.push(n.x, n.y, n.z);
    dst.C.push(src.C[i * 3], src.C[i * 3 + 1], src.C[i * 3 + 2]); dst.U.push(src.U[i * 2], src.U[i * 2 + 1]);
    dst.Mt.push(src.Mt[i]); dst.E.push(src.E[i]);
    if (dst.anim) { dst.PA.push(0); dst.PV.push(0, 0, 0); dst.SL.push(0); }
  }
  for (let i = 0; i < src.I.length; i++) dst.I.push(src.I[i] + base);
  dst.n += src.n;
}
function segDist(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1]; const u = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u);
}
function laneDist(lane, x, z) {
  let best = 1e9; const step = Math.max(1, Math.floor(lane.N / Math.max(8, lane.len / 1.2)));
  for (let i = 0; i <= lane.N; i += step) { const p = lane.pts[i]; const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d < best) best = d; }
  return Math.sqrt(best);
}

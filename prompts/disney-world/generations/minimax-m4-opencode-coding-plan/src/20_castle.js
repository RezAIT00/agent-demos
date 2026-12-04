// ================================================================ CINDERELLA CASTLE, MAIN STREET U.S.A., STATION, RAILROAD, MONORAIL BEAM
function tower(cx, cz, y0, y1, r, o = {}) {
  const wall = o.wall || C.CASTLE_W, roof = o.roof || C.ROOF_B, roofH = o.roofH || Math.round(r * 2.6);
  vox.cyl(cx, cz, y0, y1, r, wall);
  if (o.base) vox.cyl(cx, cz, y0, y0 + 1, r + 0.5, o.base);
  vox.cyl(cx, cz, y1 + 1, y1 + 1, r + 0.8, o.band || C.GOLD);
  for (let k = 0; k < roofH; k++) vox.cyl(cx, cz, y1 + 2 + k, y1 + 2 + k, (r + 1.3) * Math.pow(1 - k / roofH, 1.25) + 0.45, k > roofH * 0.55 ? (o.roof2 || roof) : roof);
  const fx = Math.floor(cx), fz = Math.floor(cz), fy = y1 + 1 + roofH;
  vox.box(fx, fy, fz, fx, fy + (o.fin || 3), fz, C.GOLD);
  if (o.win) for (const wy of o.win) for (const a of [0, 1.57, -1.57, 3.14]) {
    const x = Math.floor(cx + Math.sin(a) * (r - 0.5)), z = Math.floor(cz + Math.cos(a) * (r - 0.5));
    vox.set(x, wy, z, (Math.abs(x * 3 + z * 5 + wy) % 4) ? C.WIN_D : C.WIN_G);
    if (r > 3.5) vox.set(x, wy + 1, z, C.WIN_D);
  }
}

const CASTLE_OZ = 8;
function buildCastle() {
  vox.oz = CASTLE_OZ;
  const W = C.CASTLE_W, Cr = C.CASTLE_C, B = C.CASTLE_B, RB = C.ROOF_B, RB2 = C.ROOF_B2, G = C.GOLD, WD = C.WIN_D, WG = C.WIN_G;
  const a = -34, b = 34, c = -70, e = -12, WH = 13;
  // curtain wall with base course, string course and merlons
  for (const [x0, z0, x1, z1] of [[a, c, b, c + 2], [a, e - 2, b, e], [a, c, a + 2, e], [b - 2, c, b, e]]) {
    vox.box(x0, 1, z0, x1, WH, z1, W);
    vox.box(x0, 1, z0, x1, 2, z1, B);
    vox.box(x0, 8, z0, x1, 8, z1, Cr);
  }
  for (let x = a; x <= b; x += 2) { vox.set(x, WH + 1, c, W); vox.set(x, WH + 1, e, W); }
  for (let z = c; z <= e; z += 2) { vox.set(a, WH + 1, z, W); vox.set(b, WH + 1, z, W); }
  // corner + wall towers
  tower(-34, -70, 1, 28, 6, { roofH: 15, base: B, win: [10, 19], roof2: RB2 });
  tower(34, -70, 1, 28, 6, { roofH: 15, base: B, win: [10, 19], roof2: RB2 });
  tower(-34, -12, 1, 25, 6, { roofH: 14, base: B, win: [9, 17], roof2: RB2 });
  tower(34, -12, 1, 25, 6, { roofH: 14, base: B, win: [9, 17], roof2: RB2 });
  tower(-34, -41, 1, 21, 4.5, { roofH: 11, base: B, win: [12] });
  tower(34, -41, 1, 21, 4.5, { roofH: 11, base: B, win: [12] });
  tower(0, -70, 1, 23, 5, { roofH: 12, base: B, win: [12] });
  // gatehouse
  vox.box(-11, 1, -17, 11, 21, -9, W);
  vox.box(-11, 1, -17, 11, 3, -9, B);
  vox.box(-12, 21, -18, 12, 21, -8, Cr);
  for (let x = -11; x <= 11; x += 2) { vox.set(x, 22, -9, W); vox.set(x, 22, -17, W); }
  vox.box(-7, 22, -15, 7, 23, -11, W); vox.box(-4, 24, -15, 4, 25, -11, W); vox.box(-1, 26, -14, 1, 27, -12, Cr);
  vox.box(0, 28, -13, 0, 30, -13, G);
  for (let x = -4; x <= 4; x++) { const top = 8 + Math.round(Math.sqrt(Math.max(0, 16 - x * x))); for (let y = 1; y <= top; y++) for (let z = -17; z <= -9; z++) vox.set(x, y, z, 0); }
  for (let x = -4; x <= 4; x++) { vox.set(x, 11, -13, C.IRON); vox.set(x, 12, -13, C.IRON); }
  vox.set(-3, 9, -10, C.LAMP); vox.set(3, 9, -10, C.LAMP);
  for (let y = 14; y <= 19; y++) for (let x = -3; x <= 3; x++) { const dd = Math.hypot(x, y - 16.5); if (dd <= 3.3) vox.set(x, y, -9, dd > 2.3 ? G : C.CLOCK); }
  vox.set(0, 17, -9, C.IRON); vox.set(0, 18, -9, C.IRON); vox.set(1, 16, -9, C.IRON); vox.set(-1, 16, -9, C.IRON);
  vox.box(-8, 10, -9, -7, 17, -9, RB2); vox.box(7, 10, -9, 8, 17, -9, RB2);
  vox.set(-8, 9, -9, G); vox.set(-7, 9, -9, G); vox.set(7, 9, -9, G); vox.set(8, 9, -9, G);
  tower(-15, -11, 1, 32, 5.5, { roofH: 15, base: B, win: [11, 20, 27], roof2: RB2 });
  tower(15, -11, 1, 32, 5.5, { roofH: 15, base: B, win: [11, 20, 27], roof2: RB2 });
  // inner ward
  for (const [x0, z0, x1, z1] of [[-25, -63, 25, -61], [-25, -29, 25, -27], [-25, -63, -23, -27], [23, -63, 25, -27]]) vox.box(x0, 1, z0, x1, 9, z1, Cr);
  for (let x = -25; x <= 25; x += 2) { vox.set(x, 10, -63, Cr); vox.set(x, 10, -27, Cr); }
  for (let z = -63; z <= -27; z += 2) { vox.set(-25, 10, z, Cr); vox.set(25, 10, z, Cr); }
  for (const [tx, tz] of [[-25, -63], [25, -63], [-25, -27], [25, -27]]) tower(tx, tz, 1, 22, 3.6, { roofH: 10, wall: Cr, win: [14] });
  // keep
  vox.box(-18, 1, -58, 18, 34, -30, W);
  vox.box(-18, 1, -58, 18, 3, -30, B);
  vox.box(-18, 17, -58, 18, 17, -30, Cr);
  vox.box(-19, 34, -59, 19, 35, -29, Cr);
  for (let x = -19; x <= 19; x += 2) { vox.set(x, 36, -29, W); vox.set(x, 36, -59, W); }
  for (let z = -59; z <= -29; z += 2) { vox.set(-19, 36, z, W); vox.set(19, 36, z, W); }
  for (const wy of [7, 12, 21, 27]) for (const wx of [-15, -10, -5, 4, 9, 14]) vox.box(wx, wy, -30, wx + 1, wy + 2, -30, (wx + wy) % 3 ? WD : WG);
  for (let y = 20; y <= 26; y++) for (let x = -3; x <= 3; x++) { const dd = Math.hypot(x, y - 23); if (dd <= 3.3) vox.set(x, y, -30, dd > 2.4 ? G : WG); }
  for (const wy of [7, 12, 21, 27]) for (const wz of [-54, -48, -42, -36]) { vox.box(-18, wy, wz, -18, wy + 2, wz + 1, WD); vox.box(18, wy, wz, 18, wy + 2, wz + 1, (wz + wy) % 3 ? WD : WG); }
  // upper keep
  vox.box(-13, 35, -54, 13, 51, -36, W);
  vox.box(-14, 51, -55, 14, 52, -35, Cr);
  for (const wy of [39, 45]) for (const wx of [-10, -5, 0, 5]) vox.box(wx, wy, -36, wx + 1, wy + 2, -36, (wx + wy) % 3 ? WD : WG);
  for (const wy of [39, 45]) for (const wz of [-50, -44]) { vox.box(-13, wy, wz, -13, wy + 2, wz + 1, WD); vox.box(13, wy, wz, 13, wy + 2, wz + 1, WG); }
  // central tower and the tall spire
  vox.cyl(0, -45, 52, 80, 7, W);
  vox.cyl(0, -45, 66, 66, 7.5, G);
  vox.cyl(0, -45, 81, 81, 7.9, G);
  for (let k = 0; k < 23; k++) vox.cyl(0, -45, 82 + k, 82 + k, 8.5 * Math.pow(1 - k / 23, 1.25) + 0.45, k > 12 ? RB2 : RB);
  vox.box(-1, 105, -46, 0, 113, -45, G);
  vox.box(-1, 114, -46, 0, 114, -45, G);
  for (const wy of [58, 64, 72, 77]) for (const a of [0, 0.785, 1.57, 2.356, 3.14, -2.356, -1.57, -0.785]) {
    const x = Math.floor(Math.sin(a) * 6.5), z = Math.floor(-45 + Math.cos(a) * 6.5);
    vox.set(x, wy, z, (x + z + wy) % 4 ? WD : WG); vox.set(x, wy + 1, z, WD);
  }
  // turret cluster
  for (const [tx, tz] of [[-18, -58], [18, -58], [-18, -30], [18, -30]]) tower(tx, tz, 1, 43, 4.6, { roofH: 13, base: B, win: [14, 24, 34], roof2: RB2 });
  for (const [tx, tz] of [[-13, -54], [13, -54], [-13, -36], [13, -36]]) tower(tx, tz, 35, 59, 3.6, { roofH: 11, win: [48, 54], roof2: RB2 });
  tower(0, -58, 1, 47, 4.2, { roofH: 12, base: B, win: [18, 30, 40] });
  for (const [tx, tz, h] of [[-8, -52, 50], [8, -52, 53], [-8, -38, 54], [8, -38, 49], [0, -36, 46]]) tower(tx, tz, 35, h, 2.6, { roofH: 8, fin: 2, win: [h - 6] });
  for (const [tx, tz] of [[-7, -45], [7, -45], [0, -52], [0, -38]]) tower(tx, tz, 70, 78, 2.2, { roofH: 6, fin: 2 });
  // bridge over the moat + lamps
  vox.box(-5, 0, -5, 5, 0, 2, C.PLAZA_D);
  vox.box(-5, 1, -5, -5, 1, 2, B); vox.box(5, 1, -5, 5, 1, 2, B);
  lamp(-5, 2, 2); lamp(5, 2, 2); lamp(-5, -4, 2); lamp(5, -4, 2);
  vox.oz = 0;
  // hub fountain + flower rings
  vox.ring(0, 13, 1, 1, 3.6, 5.0, B);
  vox.cyl(0, 13, 0, 0, 3.6, C.POOL);
  vox.box(0, 1, 13, 0, 3, 13, C.FL_WHITE); vox.box(-1, 2, 12, 1, 2, 14, C.FL_WHITE);
  for (let k = 0; k < 60; k++) { const a = k / 60 * TAU; for (const rr of [6.5, 7.5]) { const x = Math.floor(Math.cos(a) * rr), z = Math.floor(13 + Math.sin(a) * rr); vox.set(x, 1, z, [C.FL_RED, C.FL_YEL, C.FL_PUR][Math.floor(k / 2) % 3]); } }
  for (let k = 0; k < 44; k++) { const a = k / 44 * TAU; const x = Math.floor(Math.cos(a) * 12.6), z = Math.floor(16 + Math.sin(a) * 12.6); if (k % 4 === 0) lamp(x, z); }
}
function lamp(x, z, y0 = 1) { vox.box(x, y0, z, x, y0 + 3, z, C.IRON); vox.set(x, y0 + 4, z, C.LAMP); vox.set(x, y0 + 5, z, C.IRON); }

function victorian(x0, x1, z0, z1, h, wall, roofM, o) {
  const f = o.face > 0 ? x1 : x0, d = o.face, T = C.TRIM;
  vox.box(x0, 1, z0, x1, h, z1, wall);
  vox.box(x0, 1, z0, x1, 1, z1, C.CASTLE_B);
  vox.box(x0 - 1, h, z0 - 1, x1 + 1, h, z1 + 1, T);
  if (o.roof === 'mansard') { vox.box(x0, h + 1, z0, x1, h + 3, z1, roofM); vox.box(x0 + 1, h + 4, z0 + 1, x1 - 1, h + 4, z1 - 1, C.ROOF_SLATE); }
  else if (o.roof === 'gable') { for (let k = 0; k <= 4; k++) vox.box(x0 + k, h + 1 + k, z0, x1 - k, h + 1 + k, z1, roofM); }
  else { vox.box(x0, h + 1, z0, x1, h + 1, z1, roofM); for (let x = x0; x <= x1; x++) { vox.set(x, h + 2, z0, wall); vox.set(x, h + 2, z1, wall); } for (let z = z0; z <= z1; z++) { vox.set(x0, h + 2, z, wall); vox.set(x1, h + 2, z, wall); } }
  for (let z = z0 + 1; z <= z1 - 1; z++) {
    const k = (z - z0) % 3;
    if (h >= 10 && k !== 0) vox.box(f, 8, z, f, 10, z, (z * 7 + h) % 5 === 0 ? C.WIN_G : C.WIN_D);
    if (h >= 14 && k !== 0) vox.box(f, 12, z, f, 13, z, C.WIN_D);
    vox.set(f + d, 6, z, ((z - z0) & 1) ? o.awn : T); vox.set(f + d * 2, 5, z, ((z - z0) & 1) ? o.awn : T);
  }
  vox.box(f, 2, z0 + 1, f, 5, z1 - 1, C.GLASS);
  vox.box(f, 6, z0, f, 6, z1, T);
  for (let z = z0 + 2; z <= z1 - 2; z += 3) { vox.set(f, 3, z, C.SHOP_GLOW); vox.set(f, 4, z, C.SHOP_GLOW); }
  vox.box(f, 2, (z0 + z1) >> 1, f, 5, (z0 + z1) >> 1, C.WOOD_D);
  // end walls facing the camera (+z) get windows too
  for (let x = x0 + 2; x <= x1 - 2; x += 3) { vox.box(x, 8, z1, x, 10, z1, C.WIN_D); vox.box(x, 3, z1, x, 5, z1, C.GLASS); }
  if (o.turret) tower(f, z1, 1, h + 5, 2.6, { wall, roof: o.turret, roofH: 6, band: T, fin: 1, win: [h - 2] });
  if (o.cupola) { vox.box(x0 + 3, h + 2, z0 + 3, x0 + 5, h + 4, z0 + 5, T); vox.box(x0 + 2, h + 5, z0 + 2, x0 + 6, h + 5, z0 + 6, roofM); vox.set(x0 + 4, h + 6, z0 + 4, C.GOLD); }
}
function buildMainStreet() {
  vox.oz = CASTLE_OZ;
  const L = [
    [31, 39, 13, C.P_PINK, C.R_SLATE, 'mansard', C.AWN_RED, 0],
    [40, 48, 16, C.P_YEL, C.R_RED, 'gable', C.AWN_GRN, 0],
    [49, 56, 12, C.P_MINT, C.R_TEAL, 'flat', C.AWN_BLUE, C.R_COPPER],
    [57, 65, 15, C.P_CREAM, C.R_BROWN, 'mansard', C.AWN_RED, 0],
    [66, 73, 11, C.P_SALMON, C.R_SLATE, 'gable', C.AWN_YEL, 0],
  ];
  const R = [
    [31, 39, 14, C.P_BLUE, C.R_SLATE, 'mansard', C.AWN_YEL, 0],
    [40, 48, 12, C.P_LAV, C.R_RED, 'flat', C.AWN_BLUE, 0],
    [49, 56, 17, C.P_CREAM, C.R_TEAL, 'gable', C.AWN_RED, C.R_COPPER],
    [57, 65, 13, C.P_PEACH, C.R_SLATE, 'mansard', C.AWN_GRN, 0],
    [66, 73, 15, C.P_PINK, C.R_BROWN, 'gable', C.AWN_BLUE, 0],
  ];
  L.forEach((b, i) => victorian(-18, -10, b[0], b[1], b[2], b[3], b[4], { face: 1, roof: b[5], awn: b[6], turret: b[7], cupola: i === 2 }));
  R.forEach((b, i) => victorian(10, 18, b[0], b[1], b[2], b[3], b[4], { face: -1, roof: b[5], awn: b[6], turret: b[7], cupola: i === 1 }));
  for (const z of [33, 45, 57, 69]) { lamp(-9, z); lamp(9, z); }
  for (const x of [-22, -14, 14, 22]) lamp(x, 88);
  vox.oz = 0;
}
function buildStation() {
  vox.oz = CASTLE_OZ;
  const B = C.BRICK, Bd = C.BRICK_D, T = C.TRIM, R = C.ST_ROOF;
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -23 : 8, x1 = s < 0 ? -8 : 23;
    vox.box(x0, 1, 75, x1, 8, 86, B); vox.box(x0, 1, 75, x1, 2, 86, Bd);
    vox.box(x0 - 1, 8, 74, x1 + 1, 8, 87, T);
    vox.box(x0, 9, 75, x1, 9, 86, R); vox.box(x0 + 1, 10, 76, x1 - 1, 10, 85, R); vox.box(x0 + 3, 11, 78, x1 - 3, 11, 83, R);
    for (let x = x0 + 2; x <= x1 - 3; x += 4) {
      vox.box(x, 3, 86, x + 1, 6, 86, C.GLASS); vox.set(x, 7, 86, T); vox.set(x + 1, 7, 86, T);
      vox.box(x, 3, 75, x + 1, 6, 75, C.GLASS_D); vox.box(x, 3, 86, x, 6, 86, C.SHOP_GLOW);
    }
    // platform canopy
    for (const px of [x0 + 1, x1 - 1]) vox.box(px, 1, 92, px, 6, 92, T);
    vox.box(x0, 7, 88, x1, 7, 94, R); vox.box(x0, 7, 94, x1, 7, 94, T); vox.box(x0, 7, 88, x1, 7, 88, T);
  }
  vox.box(-8, 1, 74, 8, 13, 87, B); vox.box(-8, 1, 74, 8, 3, 87, Bd);
  vox.box(-9, 13, 73, 9, 13, 88, T);
  vox.box(-8, 14, 74, 8, 15, 87, R); vox.box(-6, 16, 76, 6, 16, 85, R);
  for (let x = -6; x <= 6; x += 4) { vox.box(x, 8, 87, x + 1, 11, 87, C.GLASS); vox.box(x, 8, 74, x + 1, 11, 74, C.GLASS_D); }
  vox.box(-2, 1, 87, 2, 6, 87, C.WOOD_D); vox.box(-2, 1, 74, 2, 6, 74, C.WOOD_D); vox.box(-3, 7, 87, 3, 7, 87, T);
  vox.box(-4, 14, 77, 4, 30, 84, B);
  vox.box(-5, 30, 76, 5, 30, 85, T);
  for (const fz of [84, 77]) for (let y = 21; y <= 27; y++) for (let x = -3; x <= 3; x++) { const dd = Math.hypot(x, y - 24); if (dd <= 3.4) vox.set(x, y, fz, dd > 2.4 ? T : C.CLOCK); }
  vox.set(0, 25, 84, C.IRON); vox.set(0, 24, 84, C.IRON); vox.set(1, 24, 84, C.IRON); vox.set(0, 25, 77, C.IRON); vox.set(0, 24, 77, C.IRON); vox.set(-1, 24, 77, C.IRON);
  for (const [x, z] of [[-5, 77], [5, 77], [-5, 84], [5, 84]]) vox.box(x, 14, z, x, 30, z, T);
  vox.box(-5, 31, 76, 5, 31, 85, R); vox.box(-4, 32, 77, 4, 32, 84, R); vox.box(-3, 33, 78, 3, 33, 83, R); vox.box(-2, 34, 79, 2, 34, 82, R); vox.box(-1, 35, 80, 1, 36, 81, R);
  vox.box(0, 37, 80, 0, 40, 80, C.GOLD);
  vox.oz = 0;
}

// ---- railroad (closed superellipse) and monorail beam
let RAILPATH = null, MONOPATH = null;
function buildRailroad() {
  const pts = [];
  for (let k = 0; k < 120; k++) { const [x, z] = railPt(k / 120 * TAU); pts.push([x, 2, z]); }
  RAILPATH = new Path(pts, true, 2400);
  for (let s = 0; s < RAILPATH.len; s += 0.5) {
    const o = RAILPATH.at(s), nx = -o.tz, nz = o.tx;
    for (let k = -1.5; k <= 1.5; k += 1) {
      const x = Math.floor(o.x + nx * k), z = Math.floor(o.z + nz * k);
      vox.set(x, 1, z, Math.abs(k) > 1 ? C.RAIL : ((Math.floor(s / 1.4) & 1) ? C.TIE : C.GRAVEL));
      if (inMap(x, z)) kind[mi(x, z)] = 9;
    }
  }
}
const MONO_Y = 16;
function buildMonorail() {
  const pts = [];
  for (let k = 0; k < 120; k++) { const [x, z] = monoPt(k / 120 * TAU); pts.push([x, MONO_Y, z]); }
  MONOPATH = new Path(pts, true, 2400);
  for (let s = 0; s < MONOPATH.len; s += 0.5) {
    const o = MONOPATH.at(s), nx = -o.tz, nz = o.tx;
    for (let k = -1; k <= 1; k++) { const x = Math.floor(o.x + nx * k), z = Math.floor(o.z + nz * k); vox.set(x, 14, z, C.BEAM); vox.set(x, 15, z, C.BEAM); if (inMap(x, z)) kind[mi(x, z)] = 10; }
  }
  const np = Math.round(MONOPATH.len / 44);
  for (let i = 0; i < np; i++) {
    const o = MONOPATH.at(i * MONOPATH.len / np + 6);
    const x = Math.round(o.x), z = Math.round(o.z);
    if (x > CONT.x - 32 && x < CONT.x + 32 && z > CONT.z - 20 && z < CONT.z + 20) continue;
    const y0 = vox.get(x, 0, z) === 0 ? -4 : 1;
    vox.box(x - 1, y0, z - 1, x + 1, 13, z + 1, C.PYLON);
    vox.box(x - 2, 13, z - 2, x + 2, 13, z + 2, C.PYLON);
  }
}
STEPS.push({ name: 'raising the castle', fn: () => { buildCastle(); buildMainStreet(); buildStation(); } });

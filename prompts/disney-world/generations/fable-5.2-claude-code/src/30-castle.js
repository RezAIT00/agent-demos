// ═════════ CINDERELLA CASTLE ═════════
const GOLD = 0xf6c744, GOLD_E = 0xffd044 | NOJIT;
const LIT = E(0xffd88a), LIT_W = E(0xffe7b0), WIN_D = 0x27314f;
function crenelBox(V, x0, z0, x1, z1, y, c, step = 2) {
  for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) { V.set(x, y, z, c); if (((x - x0) % step) === 0) V.set(x, y + 1, z, c); }
  for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) { V.set(x, y, z, c); if (((z - z0) % step) === 0) V.set(x, y + 1, z, c); }
}
function crenelRound(V, cx, cz, r, y, c) {
  const R = Math.ceil(r), n = Math.max(6, Math.round(TAU * r / 2));
  for (let z = Math.floor(cz - R); z <= Math.ceil(cz + R); z++) for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
    const d = Math.hypot(x - cx, z - cz); if (d > r || d <= r - 1.2) continue; V.set(x, y, z, c);
    if (Math.floor((Math.atan2(z - cz, x - cx) / TAU + 1) * n) % 2 === 0) V.set(x, y + 1, z, c);
  }
}
function buildCastle() {
  const cx = LAY.castle.x, cz = LAY.castle.z, b = G;
  const SL = [0xd9d1be, 0xe2dbc9, 0xcfc7b3, 0xdbd3c1], SL2 = [0xc6bda8, 0xbfb6a1], SW = [0xf6f1e5, 0xfcf8ef, 0xefe9db, 0xf9f4e9], CR = [0xf0e2c3, 0xe9d9b7];
  const RF = [0x2654c9, 0x224dbc, 0x2b5dd6], RFD = 0x1b3f9e;
  const roof = (x, y, z) => (y % 4 === 3) ? RFD : RF[(hash3(x, y, z) * 3) | 0];
  const B = (x0, y0, z0, x1, y1, z1, c) => W.box(cx + x0, b + y0, cz + z0, cx + x1, b + y1, cz + z1, c);
  const CY = (x, z, r, y0, y1, c) => W.cyl(cx + x, cz + z, r, b + y0, b + y1, c);
  const CN = (x, z, r0, r1, y0, y1, c) => W.cone(cx + x, cz + z, r0, r1, b + y0, b + y1, c);
  const S = (x, y, z, c) => W.set(cx + x, b + y, cz + z, c);
  // round turret with conical blue roof, gold ring + finial
  const turret = (x, z, r, y0, y1, coneH, o = {}) => {
    if (o.corbel) CN(x, z, 0.8, r, y0 - o.corbel, y0 - 1, o.wall || SW);
    CY(x, z, r, y0, y1, o.wall || SW);
    CY(x, z, r + 0.75, y1 - 1, y1, CR);                                   // cornice
    for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + 0.4, wx = Math.round(x + Math.cos(a) * (r - 0.2)), wz = Math.round(z + Math.sin(a) * (r - 0.2)); for (let y = y1 - 6; y <= y1 - 4; y++) if (y > y0) S(wx, y, wz, (k + Math.round(x)) % 2 ? LIT : WIN_D); }
    S(Math.round(x), y1 - 5, Math.round(z + r), LIT); S(Math.round(x), y1 - 4, Math.round(z + r), LIT);
    CY(x, z, r + 1.05, y1 + 1, y1 + 1, GOLD);                              // gold eave ring
    CN(x, z, r + 1.0, 0.35, y1 + 2, y1 + 1 + coneH, roof);
    const ft = y1 + 2 + coneH; for (let y = ft; y < ft + (o.fin || 3); y++) S(Math.round(x), y, Math.round(z), GOLD_E);
    if (o.flag) { S(Math.round(x) + 1, ft + (o.fin || 3) - 1, Math.round(z), o.flag); S(Math.round(x) + 2, ft + (o.fin || 3) - 1, Math.round(z), o.flag); S(Math.round(x) + 1, ft + (o.fin || 3) - 2, Math.round(z), o.flag); }
  };
  // terrace
  for (let z = -40; z <= 34; z++) for (let x = -46; x <= 46; x++) { const sd = sdRoundRect(x, z - 1, 36, 20, 7); if (sd <= 1.2) { S(x, 0, z, SL2); S(x, 1, z, sd > 0.2 ? [0xe7e0cf, 0xddd5c2] : SL2); } }
  for (let x = -4; x <= 4; x++) { S(x, 0, 23, SL2); S(x, 0, 24, SL2); S(x, 1, 23, 0xe2dac8); S(x, 0, 25, 0xd8d0bd); }   // steps
  // ── lower fortress ──
  B(-25, 2, -13, 25, 17, 13, SL);
  B(-25, 12, -13, 25, 12, 13, CR);
  crenelBox(W, cx - 25, cz - 13, cx + 25, cz + 13, b + 18, SL);
  B(-23, 17, -11, 23, 17, 11, SL2);
  for (let x = -21; x <= 21; x += 6) if (Math.abs(x) > 10) for (let y = 7; y <= 9; y++) S(x, y, 13, WIN_D);
  for (let z = -9; z <= 9; z += 6) for (let y = 7; y <= 9; y++) { S(-25, y, z, WIN_D); S(25, y, z, WIN_D); }
  B(-18, 2, -21, 18, 24, -13, SL); crenelBox(W, cx - 18, cz - 21, cx + 18, cz - 13, b + 25, SL);
  // corner bastions
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    CY(sx * 25, sz * 13, 5.6, 2, 21, SL); CY(sx * 25, sz * 13, 5.6, 12, 12, CR); crenelRound(W, cx + sx * 25, cz + sz * 13, 6.4, b + 22, SL);
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + 0.3; S(Math.round(sx * 25 + Math.cos(a) * 5.4), 15, Math.round(sz * 13 + Math.sin(a) * 5.4), WIN_D); S(Math.round(sx * 25 + Math.cos(a) * 5.4), 16, Math.round(sz * 13 + Math.sin(a) * 5.4), WIN_D); }
    turret(sx * 25, sz * 13, 3.3, 22, 31 + (sz > 0 ? 0 : 3), sz > 0 ? 11 : 12, { wall: SW });
  }
  // wing walls + end turrets
  for (const sx of [-1, 1]) {
    B(sx * 26, 2, -3, sx * 36, 11, 3, SL); crenelBox(W, cx + Math.min(sx * 26, sx * 36), cz - 3, cx + Math.max(sx * 26, sx * 36), cz + 3, b + 12, SL);
    for (let x = 28; x <= 34; x += 3) for (let y = 5; y <= 7; y++) S(sx * x, y, 3, WIN_D);
    turret(sx * 38, 0, 3.6, 2, 18, 10, { wall: SL });
  }
  // gatehouse with pointed-arch gateway
  B(-9, 2, 13, 9, 27, 20, [0xe4ddcc, 0xdcd4c2, 0xece5d5]);
  const archTop = (ax) => [14, 14, 13, 12, 10][Math.abs(ax)];
  for (let x = -5; x <= 5; x++) for (let y = 2; y <= (Math.abs(x) === 5 ? 9 : archTop(Math.min(4, Math.abs(x))) + 1); y++) S(x, y, 20, CR);
  for (let x = -4; x <= 4; x++) for (let y = 2; y <= archTop(x); y++) for (let z = -21; z <= 20; z++) S(x, y, z, 0);
  for (let z = -18; z <= 16; z += 5) { S(-5, 7, z, LIT); S(5, 7, z, LIT); S(-5, 8, z, LIT); S(5, 8, z, LIT); }
  for (let x = -4; x <= 4; x++) for (let z = -21; z <= 20; z++) S(x, 1, z, ((x + z) & 1) ? 0xd9cfba : 0xc9bfa9);
  crenelBox(W, cx - 9, cz + 13, cx + 9, cz + 20, b + 28, SL);
  // clock + balcony
  for (let x = -3; x <= 3; x++) for (let y = 18; y <= 24; y++) { const d = Math.hypot(x, y - 21); if (d <= 3.2) S(x, y, 21, d <= 2.2 ? E(0xfff3cf) : GOLD); }
  S(0, 21, 22, 0x3a3340); S(0, 22, 22, 0x3a3340); S(1, 21, 22, 0x3a3340);
  B(-6, 16, 21, 6, 16, 21, CR); for (let x = -6; x <= 6; x += 2) S(x, 17, 21, CR);
  // gable roof on the gatehouse
  for (let k = 0; k <= 8; k++) { B(-8 + k, 29 + k, 14, 8 - k, 29 + k, 19, roof); if (k < 8) for (let x = -7 + k; x <= 7 - k; x++) S(x, 29 + k, 20, SW); }
  S(0, 31, 20, LIT); S(0, 32, 20, LIT); S(0, 38, 17, GOLD_E); S(0, 39, 17, GOLD_E);
  turret(-10, 20, 3.3, 2, 31, 11, { wall: SL }); turret(10, 20, 3.3, 2, 31, 11, { wall: SL });
  turret(-17, 14, 2.4, 14, 24, 8, { wall: SW, corbel: 3 }); turret(17, 14, 2.4, 14, 24, 8, { wall: SW, corbel: 3 });
  // ── middle keep ──
  B(-15, 18, -10, 15, 44, 10, SW);
  for (const wx of [-11, -6, 5, 10]) for (const yb of [24, 34]) { const lit = hash2(wx * 3, yb) < 0.75; for (let y = yb; y <= yb + 5; y++) { S(wx, y, 10, lit ? LIT : WIN_D); S(wx + 1, y, 10, lit ? LIT : WIN_D); } S(wx, yb + 6, 10, CR); S(wx + 1, yb + 6, 10, CR); S(wx, yb - 1, 10, CR); S(wx + 1, yb - 1, 10, CR); }
  for (let y = 23; y <= 31; y++) for (let x = -1; x <= 1; x++) S(x, y, 10, y === 31 && x !== 0 ? CR : LIT_W);     // great window
  S(0, 32, 10, CR); for (let x = -2; x <= 2; x++) S(x, 22, 10, CR);
  for (let y = 35; y <= 40; y++) for (let x = -1; x <= 1; x++) S(x, y, 10, LIT);
  for (const sx of [-15, 15]) for (const wz of [-6, -1, 4]) for (const yb of [24, 34]) { const lit = hash3(sx, wz, yb) < 0.6; for (let y = yb; y <= yb + 4; y++) S(sx, y, wz, lit ? LIT : WIN_D); S(sx, yb + 5, wz, CR); }
  for (const wx of [-9, -3, 3, 9]) for (let y = 26; y <= 30; y++) S(wx, y, -10, hash2(wx, 5) < 0.5 ? LIT : WIN_D);
  B(-16, 44, -11, 16, 45, 11, CR); for (let x = -16; x <= 16; x += 2) { S(x, 46, 11, GOLD); S(x, 46, -11, GOLD); } for (let z = -11; z <= 11; z += 2) { S(-16, 46, z, GOLD); S(16, 46, z, GOLD); }
  for (let k = 0; k <= 8; k++) B(-15 + k, 46 + k, -10 + Math.round(k * 0.8), 15 - k, 46 + k, 10 - Math.round(k * 0.8), roof);
  turret(-15, 10, 3.4, 17, 52, 13, { corbel: 4 }); turret(15, 10, 3.4, 17, 58, 14, { corbel: 4, flag: 0xff4d5e });
  turret(-15, -10, 3.4, 17, 62, 15, { corbel: 4 }); turret(15, -10, 3.4, 17, 54, 13, { corbel: 4 });
  // ── upper tower ──
  B(-8, 46, -7, 8, 66, 7, SW);
  for (let y = 50; y <= 57; y++) S(0, y, 7, LIT_W); S(-1, 51, 7, LIT_W); S(1, 51, 7, LIT_W); S(-1, 52, 7, LIT_W); S(1, 52, 7, LIT_W); S(-1, 53, 7, LIT_W); S(1, 53, 7, LIT_W);
  for (const wx of [-5, 5]) for (let y = 52; y <= 56; y++) S(wx, y, 7, LIT);
  for (const sx of [-8, 8]) for (const wz of [-3, 3]) for (let y = 52; y <= 56; y++) S(sx, y, wz, hash2(sx, wz) < 0.6 ? LIT : WIN_D);
  B(-9, 60, -8, 9, 60, 8, GOLD); B(-8, 61, -7, 8, 65, 7, SW);
  for (const wx of [-4, 0, 4]) { S(wx, 62, 7, LIT); S(wx, 63, 7, LIT); }
  B(-9, 66, -8, 9, 67, 8, CR);
  for (let k = 0; k <= 8; k++) B(-8 + k, 68 + k, -7 + Math.round(k * 0.85), 8 - k, 68 + k, 7 - Math.round(k * 0.85), roof);
  turret(-8, 7, 2.6, 56, 72, 10, { corbel: 3 }); turret(8, 7, 2.6, 56, 76, 11, { corbel: 3 });
  turret(-8, -7, 2.6, 56, 70, 10, { corbel: 3 }); turret(8, -7, 2.6, 56, 74, 11, { corbel: 3 });
  // tall secondary turrets (asymmetric silhouette)
  turret(11, -4, 3.1, 46, 88, 17, { fin: 4, flag: 0xffd23f }); turret(-11, 3, 2.8, 46, 79, 14, { fin: 3 });
  turret(-4, -9, 2.3, 60, 84, 11, { corbel: 3 });
  // ── central spire ──
  CY(0, -1, 5, 62, 85, SW);
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + Math.PI / 2, wx = Math.round(Math.cos(a) * 4.8), wz = Math.round(-1 + Math.sin(a) * 4.8); for (let y = 76; y <= 81; y++) S(wx, y, wz, LIT_W); S(wx, 82, wz, CR); }
  CY(0, -1, 5.8, 84, 85, GOLD); crenelRound(W, cx, cz - 1, 6.3, b + 86, GOLD);
  CN(0, -1, 5.7, 0.4, 87, 117, (x, y, z) => (y === b + 97 || y === b + 107) ? GOLD : roof(x, y, z));
  for (let y = 118; y <= 123; y++) S(0, y, -1, GOLD_E);
  S(1, 121, -1, GOLD_E); S(-1, 121, -1, GOLD_E); S(0, 121, 0, GOLD_E); S(0, 121, -2, GOLD_E);
  S(1, 123, -1, 0xff4d5e); S(2, 123, -1, 0xff4d5e); S(1, 122, -1, 0xff4d5e);
  // forecourt planters + topiary on the terrace
  for (const sx of [-1, 1]) { for (let x = 12; x <= 22; x++) for (let z = 22; z <= 24; z++) if (sdRoundRect(sx * x, z - 1, 36, 20, 7) < 0) S(sx * x, 2, z, [0xff4d6d, 0xffd23f, 0xb768ff, 0xff8a3d][(Math.abs(x) + z) % 4]); }
}
buildCastle();

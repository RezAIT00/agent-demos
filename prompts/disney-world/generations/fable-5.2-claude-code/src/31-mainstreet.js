// ═════════ MAIN STREET, U.S.A. + TRAIN STATION + HUB ═════════
function buildMainStreet() {
  const b = G, L = LAY.ms;
  const GLASS = 0x4a5a78, WOOD = 0x6b4630;
  const SCH = [
    { wall: [0xf2d27a, 0xedc96c], trim: 0xfdf8ec, roof: [0x4f6fa0, 0x47648f], aw: 0xe23b3b },
    { wall: [0x9fd9b8, 0x94cfad], trim: 0xfffaf0, roof: [0x2f6b4f, 0x296045], aw: 0x2e9c5c },
    { wall: [0xf0a5a8, 0xeb9a9e], trim: 0xffffff, roof: [0x8a3340, 0x7c2c39], aw: 0xff6f91 },
    { wall: [0x9cc8ea, 0x90bde2], trim: 0xffffff, roof: [0x39507a, 0x32476d], aw: 0x2f7fd0 },
    { wall: [0xf3e6c8, 0xecdcb8], trim: 0xc98f4a, roof: [0xb5553a, 0xa94c33], aw: 0xff9a2e },
    { wall: [0xb5533f, 0xa94a37, 0xbd5c46], trim: 0xf5ead2, roof: [0x5b6470, 0x525a66], aw: 0xffd23f },
    { wall: [0xc5b3e6, 0xbba8de], trim: 0xffffff, roof: [0x5d4a80, 0x544274], aw: 0x9b5de5 },
    { wall: [0xf7c59f, 0xf2ba91], trim: 0xfffaf0, roof: [0x2f7f86, 0x29727a], aw: 0x19a7a8 },
  ];
  // side = -1 : west row (facade faces +x)   side = +1 : east row (facade faces -x)
  function shop(side, z0, z1, s, o = {}) {
    const xf = side * 11, xb = side * 21, st = o.st || 2, H = 5 + st * 5 - (st === 3 ? 1 : 0), out = -side;   // `out` points toward the street
    W.box(xf, b, z0, xb, b + H - 1, z1, s.wall);
    // pilasters + ground floor shop windows
    for (let z = z0; z <= z1; z++) {
      const edge = z === z0 || z === z1, mid = Math.round((z0 + z1) / 2);
      if (edge) { W.box(xf, b, z, xf, b + H - 1, z, s.trim); continue; }
      if (z === mid) { W.box(xf, b, z, xf, b + 2, z, WOOD); W.set(xf, b + 3, z, LIT); }
      else if ((z - z0) % 4 === 0) W.box(xf, b, z, xf, b + 3, z, s.trim);
      else { W.set(xf, b, z, s.trim); W.box(xf, b + 1, z, xf, b + 3, z, LIT); }
      // striped awning
      const ac = ((z - z0) & 1) ? 0xfffaf0 : s.aw; W.set(xf + out, b + 4, z, ac); W.set(xf + out * 2, b + 3, z, ac);
    }
    W.box(xf, b + 4, z0, xf, b + 4, z1, s.trim);
    // upper floors
    for (let f = 0; f < st; f++) {
      const yb = b + 6 + f * 5 - (f === 2 ? 1 : 0);
      for (let z = z0 + 2; z <= z1 - 2; z += 3) {
        const lit = hash3(z, f * 7, side * 3) < 0.55;
        W.box(xf, yb, z, xf, yb + 2, z, lit ? LIT : GLASS); W.set(xf, yb + 3, z, s.trim); W.set(xf, yb - 1, z, s.trim);
        if (o.bay && f === 0) { W.box(xf + out, yb - 1, z - 1, xf + out, yb + 3, z + 1, s.trim); W.box(xf + out, yb, z, xf + out, yb + 2, z, lit ? LIT : GLASS); }
      }
      if (f < st - 1) W.box(xf, yb + 4, z0, xf, yb + 4, z1, s.trim);
    }
    // back + exposed end walls
    for (let z = z0 + 2; z <= z1 - 2; z += 3) for (let f = 0; f <= st; f++) { const yb = b + 1 + f * 5; if (yb + 2 < b + H - 1) W.box(xb, yb, z, xb, yb + 2, z, hash3(z, f, side + 9) < 0.4 ? LIT : GLASS); }
    if (o.endN) for (let x = Math.min(xf, xb) + 2; x <= Math.max(xf, xb) - 2; x += 3) for (let f = 0; f <= st; f++) { const yb = b + 1 + f * 5; if (yb + 2 < b + H - 1) W.box(x, yb, z0, x, yb + 2, z0, hash3(x, f, 3) < 0.5 ? LIT : GLASS); }
    if (o.endS) for (let x = Math.min(xf, xb) + 2; x <= Math.max(xf, xb) - 2; x += 3) for (let f = 0; f <= st; f++) { const yb = b + 1 + f * 5; if (yb + 2 < b + H - 1) W.box(x, yb, z1, x, yb + 2, z1, hash3(x, f, 5) < 0.6 ? LIT : GLASS); }
    // cornice with brackets
    const yc = b + H - 1;
    W.box(xf + out, yc, z0, xf + out, yc, z1, s.trim); W.box(xf, yc, z0, xb, yc, z1, s.trim);
    for (let z = z0; z <= z1; z += 2) W.set(xf + out, yc - 1, z, s.trim);
    const xa = Math.min(xf, xb), xc = Math.max(xf, xb);
    if (o.roof === 'mansard') {
      for (let k = 0; k < 4; k++) W.box(xa + k * 0.75 | 0, yc + 1 + k, z0 + (k > 1 ? 1 : 0), Math.ceil(xc - k * 0.75), yc + 1 + k, z1 - (k > 1 ? 1 : 0), s.roof);
      for (let z = z0 + 2; z <= z1 - 2; z += 3) { W.box(xf, yc + 1, z, xf, yc + 3, z, s.trim); W.set(xf, yc + 2, z, LIT); W.set(xf + out, yc + 3, z, s.trim); }
      for (let z = z0 + 1; z <= z1 - 1; z += 2) { W.set(xa + 2, yc + 5, z, 0x2b2b33); W.set(xc - 2, yc + 5, z, 0x2b2b33); }
    } else if (o.roof === 'gable') {
      const w = z1 - z0; for (let k = 0; k <= w / 2; k++) { W.box(xa, yc + 1 + k, z0 + k, xc, yc + 1 + k, z1 - k, s.roof); W.box(xf, yc + 1 + k, z0 + k, xf, yc + 1 + k, z1 - k, s.wall); W.set(xf, yc + 1 + k, z0 + k, s.trim); W.set(xf, yc + 1 + k, z1 - k, s.trim); }
      const m = Math.round((z0 + z1) / 2); W.set(xf, yc + 2, m, LIT); W.set(xf, yc + 3, m, LIT); W.set(xf, yc + 2 + Math.floor(w / 2), m, GOLD);
    } else {
      W.box(xa, yc + 1, z0, xc, yc + 1, z1, shade(s.roof[0], 0.9)); W.box(xa + 1, yc + 1, z0 + 1, xc - 1, yc + 1, z1 - 1, 0x6f6a66);
      const m = Math.round((z0 + z1) / 2); for (let k = 0; k < 3; k++) W.box(xf, yc + 1 + k, m - 2 + k, xf, yc + 1 + k, m + 2 - k, s.trim); W.set(xf, yc + 2, m, s.aw); W.set(xf, yc + 4, m, GOLD);
      W.box(xa + 3, yc + 2, m, xa + 4, yc + 3, m + 1, 0x8a8f96);
    }
    // corner turret
    if (o.turret !== undefined) {
      const tz = o.turret, ty = yc + (o.roof === 'mansard' ? 5 : 4);
      W.cyl(xf, tz, 2.6, b + 5, ty, s.wall); W.cyl(xf, tz, 3.1, ty, ty, s.trim); W.cyl(xf, tz, 3.1, b + 5, b + 5, s.trim);
      for (let y = b + 7; y <= ty - 2; y += 4) { W.set(xf + out * 2, y, tz, LIT); W.set(xf + out * 2, y + 1, tz, LIT); W.set(xf + out, y, tz + (tz === z0 ? -2 : 2), LIT); W.set(xf + out, y + 1, tz + (tz === z0 ? -2 : 2), LIT); }
      if (o.dome) { W.sph(xf, ty + 1, tz, 2.9, s.roof); W.cyl(xf, tz, 2.6, ty - 3, ty, s.wall); W.cyl(xf, tz, 3.1, ty, ty, s.trim); W.box(xf, ty + 4, tz, xf, ty + 6, tz, GOLD); }
      else { W.cone(xf, tz, 3.2, 0.3, ty + 1, ty + 7, s.roof); W.box(xf, ty + 8, tz, xf, ty + 9, tz, GOLD); }
    }
    if (o.flag) flagTop((xa + xc) >> 1, yc + (o.roof === 'mansard' ? 5 : 2), (z0 + z1) >> 1, o.flag);
  }
  function flagTop(x, y, z, c) { W.box(x, y, z, x, y + 5, z, 0xf2f2f2); W.set(x + 1, y + 5, z, c); W.set(x + 2, y + 5, z, c); W.set(x + 1, y + 4, z, c); }
  const z0 = L.z0, cuts = [0, 9, 19, 28, 38];
  // west row
  shop(-1, z0 + 0, z0 + 8, SCH[3], { st: 2, roof: 'mansard', turret: z0, dome: true, endN: true });
  shop(-1, z0 + 9, z0 + 18, SCH[0], { st: 3, roof: 'flat', bay: true, flag: 0xff4d5e });
  shop(-1, z0 + 19, z0 + 27, SCH[2], { st: 2, roof: 'gable' });
  shop(-1, z0 + 28, z0 + 37, SCH[1], { st: 3, roof: 'mansard', turret: z0 + 37, endS: true });
  // east row
  shop(1, z0 + 0, z0 + 9, SCH[4], { st: 3, roof: 'mansard', turret: z0, endN: true });
  shop(1, z0 + 10, z0 + 18, SCH[6], { st: 2, roof: 'gable', bay: true });
  shop(1, z0 + 19, z0 + 28, SCH[7], { st: 2, roof: 'flat', flag: 0x3fa7ff });
  shop(1, z0 + 29, z0 + 37, SCH[5], { st: 3, roof: 'mansard', turret: z0 + 37, dome: true, endS: true });
  // gas lamps, planters and benches
  for (let z = z0 + 2; z <= L.z1; z += 7) { lamp(-9, z, 4, { pool: 5 }); lamp(9, z, 4, { pool: 5 }); }
  for (let z = z0 + 5; z <= L.z1 - 3; z += 7) { for (const x of [-10, 10]) { W.set(x, b, z, 0xcfc0a5); W.set(x, b + 1, z, FLOWERS[(z + x & 0xff) % 5]); OCC[mi(x, z)] = 1; } }
  // ── hub ──
  const H = LAY.hub;
  for (const deg of [22.5, -22.5, 112.5, 157.5, 202.5, 247.5]) { const a = deg * Math.PI / 180, r = Math.abs(deg) < 30 ? 9.3 : 8.5; lamp(Math.round(H.x + Math.cos(a) * r), Math.round(H.z + Math.sin(a) * r), 4, { arms: true }); }
  W.box(H.x, b, H.z, H.x, b + 1, H.z, 0xe8e0cf); W.sph(H.x, b + 3.4, H.z, 1.6, TOPI);
  for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + TAU / 8; topiary(Math.round(H.x + Math.cos(a) * 2.6), Math.round(H.z + Math.sin(a) * 2.6), 'cone'); }
  for (let k = 2; k < 7; k++) { const a = k * TAU / 8; bench(Math.round(H.x + Math.cos(a) * 6.3), Math.round(H.z + Math.sin(a) * 6.3), Math.abs(Math.cos(a)) < 0.7); }
  // castle bridge railings + lamps
  for (let z = 3; z <= 12; z++) for (const x of [-4, 4]) if (ZN[mi(x, z)] === Z_WATER || ZN[mi(x - Math.sign(x), z)] === Z_PATH) { W.set(x, b, z, [0xe2dac8, 0xd6cebb]); if (z % 3 === 0) W.set(x, b + 1, z, 0xe2dac8); }
  lamp(-5, 13, 4, { post: 0x8c8474 }); lamp(5, 13, 4, { post: 0x8c8474 });
  // ── Town Square ──
  const T = LAY.tsq;
  flagpole(T.x, T.z, 13, [[0x3b5bdb, 0xe03131, 0xffffff, 0xe03131], [0x3b5bdb, 0xffffff, 0xe03131, 0xffffff], [0xe03131, 0xffffff, 0xe03131, 0xe03131]]);
  for (let k = 0; k < 10; k++) { const a = k * TAU / 10; flower(Math.round(T.x + Math.cos(a) * 2.6), Math.round(T.z + Math.sin(a) * 2.6), k % 2 ? 0xff3b4e : 0xffffff); }
  for (const [x, z] of [[-10, 69], [11, 68], [-10, 77], [14, 81]]) lamp(x, z, 4, { arms: true });
  // ── red-brick railroad station ──
  const BR = [0xa94a35, 0xb3543c, 0x9d402e, 0xad4f3a], TR = 0xf5ead2, SLT = [0x5d6b84, 0x566279, 0x64748e], zs0 = LAY.station.z0, zs1 = LAY.station.z1 - 1, zm = (zs0 + zs1) >> 1;
  W.box(-22, b, zs0 + 1, 22, b + 8, zs1 - 1, BR);
  W.box(-22, b + 4, zs0 + 1, 22, b + 4, zs1 - 1, TR); W.box(-23, b + 8, zs0, 23, b + 8, zs1, TR);
  for (let k = 0; k < 3; k++) W.box(-22 + k, b + 9 + k, zs0 + 1 + k, 22 - k, b + 9 + k, zs1 - 1 - k, SLT);
  for (const sx of [-1, 1]) {   // end pavilions
    const xa = Math.min(sx * 19, sx * 26), xc = Math.max(sx * 19, sx * 26);
    W.box(xa, b, zs0, xc, b + 10, zs1, BR); W.box(xa, b + 4, zs0, xc, b + 4, zs1, TR); W.box(xa - 1, b + 10, zs0 - 1, xc + 1, b + 10, zs1 + 1, TR);
    for (let k = 0; k < 3; k++) W.box(xa + k, b + 11 + k, zs0 + k, xc - k, b + 11 + k, zs1 - k, SLT);
    for (let x = xa + 3; x <= xc - 3; x += 2) W.set(x, b + 14, zm, 0x2b2b33);
    for (const zf of [zs0, zs1]) for (let x = xa + 2; x <= xc - 2; x += 3) { W.box(x, b + 1, zf, x, b + 3, zf, LIT); W.box(x, b + 6, zf, x, b + 8, zf, LIT); W.set(x, b + 9, zf, TR); }
  }
  for (const zf of [zs0 + 1, zs1 - 1]) for (let x = -16; x <= 16; x += 3) if (Math.abs(x) > 6) { W.box(x, b + 1, zf, x, b + 3, zf, LIT); W.box(x, b + 5, zf, x, b + 6, zf, LIT); W.set(x, b + 7, zf, TR); }
  // central clock tower
  W.box(-5, b, zs0 - 1, 5, b + 13, zs1 + 1, BR); W.box(-5, b + 4, zs0 - 1, 5, b + 4, zs1 + 1, TR); W.box(-6, b + 13, zs0 - 2, 6, b + 13, zs1 + 2, TR); W.box(-5, b + 8, zs0 - 1, 5, b + 8, zs1 + 1, TR);
  for (const zf of [zs0 - 1, zs1 + 1]) { for (let x = -2; x <= 2; x++) for (let y = b + 9; y <= b + 12; y++) { const d = Math.hypot(x, y - (b + 10.5)); if (d <= 2.3) W.set(x, y, zf, d <= 1.6 ? E(0xfff3cf) : GOLD); } for (const x of [-3, 3]) W.box(x, b + 5, zf, x, b + 7, zf, LIT); }
  for (let k = 0; k < 4; k++) W.box(-5 + k, b + 14 + k, zs0 - 1 + k, 5 - k, b + 14 + k, zs1 + 1 - k, SLT);
  W.box(-1, b + 18, zm - 1, 1, b + 19, zm + 1, TR); W.cone(0, zm, 2.0, 0.3, b + 20, b + 22, SLT); W.box(0, b + 23, zm, 0, b + 24, zm, GOLD);
  // passage under the tower
  for (let x = -3; x <= 3; x++) for (let y = b; y <= b + (Math.abs(x) === 3 ? 3 : Math.abs(x) === 2 ? 4 : 5); y++) for (let z = zs0 - 1; z <= zs1 + 1; z++) W.set(x, y, z, 0);
  for (const zf of [zs0 - 1, zs1 + 1]) for (let x = -4; x <= 4; x++) for (let y = b; y <= b + 6; y++) if (W.get(x, y, zf) && (Math.abs(x) === 4 ? y <= b + 4 : y >= b + 4)) W.set(x, y, zf, TR);
  W.set(0, b + 4, zs1, LIT); W.set(0, b + 4, zs0, LIT);
  // bunting on the lagoon facade + platform canopy
  for (let x = -22; x <= 22; x++) if (Math.abs(x) > 5 && Math.abs(x) < 19) W.set(x, b + 7, zs1, [0xe03131, 0xffffff, 0x3b5bdb][(x + 44) % 3]);
  for (const sx of [-1, 1]) { W.box(sx * 6, b + 5, zs1 + 1, sx * 18, b + 5, zs1 + 2, 0x2f6b55); for (let x = 6; x <= 18; x += 4) W.box(sx * x, b, zs1 + 2, sx * x, b + 4, zs1 + 2, 0xf2f2f2); }
  for (const x of [-30, -15, 15, 30]) lamp(x, 94, 4, { arms: true });
  // ferry dock shelter
  W.box(-4, b + 4, 97, 4, b + 4, 102, 0x2f7f86); for (const [x, z] of [[-4, 97], [4, 97], [-4, 102], [4, 102]]) W.box(x, b, z, x, b + 3, z, 0xf2f2f2);
  W.box(-3, b + 5, 98, 3, b + 5, 101, 0x29727a);
}
buildMainStreet();

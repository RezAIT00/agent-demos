// ═════════ TREE OF LIFE ═════════
const ANIMAL_SPR = [
  ['....XXXXXX..', '..XXXXXXXXX.', '.XXXXXXXXXXX', 'XXX.XXXXXXXX', 'XX..XXXXXXXX', 'X...XXXXXXXX', 'X...XX..XXX.', 'X...XX..XX..', '....XX..XX..'],                       // elephant
  ['.XX.........', 'XXX.........', '.XX.........', '.XX.........', '..XX........', '..XX........', '..XXXXXX....', '..XXXXXXX...', '..XXXXXX....', '..X.X..X....', '..X.X..X....', '..X.X..X....'], // giraffe
  ['X.........X.', 'XX.......XX.', '.XXX...XXX..', '..XXXXXXX...', '....XXX.....', '....XXX.....', '.....X......'],                                                                   // bird
  ['........XXX.', 'X......XXXXX', '.X.XXXXXXXXX', '.XXXXXXXXXX.', '.XXXXXXXXX..', '.XX..XX.XX..', '.XX..XX.XX..', '.XX..XX.XX..'],                                                   // lion
  ['...XXXX.....', '..XXXXXX.X..', '.XXXXXXXXX..', 'XXXXXXXXX...', '.XXXXXXXX...', '.XX....XX...'],                                                                                   // turtle
  ['.XXX........', 'XX.XX.......', 'XX..........', '.XXXXXX.....', '.....XXX....', '......XX....', '..XXXXX.....'],                                                                   // snake
];
function buildTreeOfLife() {
  const { x: cx, z: cz } = LAY.tree, b = G;
  const BARK = [0x7d5c3d, 0x8a6846, 0x6f5035, 0x947250], BARK_D = [0x5c4129, 0x644830], CARVE = [0xcdae7d, 0xd8bb8a, 0xc2a16e];
  const rad = (y) => y < 10 ? 10.4 + 7 * Math.exp(-y / 3.2) : y < 24 ? 10.4 : 10.4 + (y - 24) * 0.3;
  const TH = 34, NCOL = 65;
  const sprAt = (u, y) => { const rowB = y >= 17, uu = rowB ? (u + 6) % NCOL : u, slot = Math.floor(uu / 13), su = uu % 13, spr = ANIMAL_SPR[(slot + (rowB ? 3 : 0)) % ANIMAL_SPR.length], vi = (rowB ? 28 : 15) - y; return y >= 4 && su < 12 && vi >= 0 && vi < spr.length && spr[vi][su] === 'X'; };
  for (let y = 0; y <= TH; y++) {
    const R = rad(y) + 3;
    for (let z = Math.floor(-R); z <= R; z++) for (let x = Math.floor(-R); x <= R; x++) {
      const rho = Math.hypot(x, z); if (rho > R) continue; const th = Math.atan2(z, x);
      const rr = rad(y) * (1 + 0.07 * Math.sin(5 * th + y * 0.13) + 0.05 * Math.sin(9 * th - y * 0.21 + 1));
      const u = Math.floor(((th / TAU) + 1) % 1 * NCOL), carved = sprAt(u, y);
      const outline = !carved && (sprAt((u + 1) % NCOL, y) || sprAt((u + NCOL - 1) % NCOL, y) || sprAt(u, y + 1) || sprAt(u, y - 1));
      if (rho <= rr) W.set(cx + x, b + y, cz + z, carved && rho > rr - 2.2 ? CARVE : outline ? BARK_D : (u % 4 === 0 ? BARK_D : BARK));
      else if (carved && rho <= rr + 1.05) W.set(cx + x, b + y, cz + z, CARVE);
    }
  }
  // spreading roots
  const rnd = mulberry32(5);
  for (let k = 0; k < 9; k++) {
    const a = k * TAU / 9 + rnd() * 0.4, L = 11 + rnd() * 7; let px = cx + Math.cos(a) * 10, pz = cz + Math.sin(a) * 10, py = b + 4;
    for (let s = 0; s < 6; s++) { const t = (s + 1) / 6, a2 = a + Math.sin(s * 1.3 + k) * 0.25, nx = cx + Math.cos(a2) * (10 + L * t), nz = cz + Math.sin(a2) * (10 + L * t), ny = b + 4 * (1 - t) ** 1.6 - 0.5; W.line(px, py, pz, nx, ny, nz, 2.5 - 1.7 * t, BARK); px = nx; pz = nz; py = ny; }
  }
  // boughs + leaf dome
  const LEAF = [0x4fa63a, 0x45983a, 0x5cb442, 0x3f8f33], LEAF_L = [0x7ed957, 0x8fe060, 0x6fcf4a], LEAF_D = [0x2f7a2a, 0x286c26];
  const leaf = (cyc, ry) => (x, y, z) => { if (hash3(x * 5, y * 3, z * 7) < 0.07) return -1; const n = fbm3(x * 0.16, y * 0.16, z * 0.16, 2), t = (y - cyc) / ry; return t > 0.15 && n > 0.47 ? LEAF_L[(hash3(x, y, z) * 3) | 0] : (t < -0.35 || n < 0.36) ? LEAF_D[(hash3(x, y, z) * 2) | 0] : LEAF[(hash3(x, y, z) * 4) | 0]; };
  const dome = (rho) => 41 + 21 * Math.sqrt(Math.max(0, 1 - (rho / 31) ** 2));
  const ends = [];
  for (let k = 0; k < 11; k++) {
    const a = k * TAU / 11 + rnd() * 0.3, R = 13 + rnd() * 11, ey = dome(R) - 7 - rnd() * 3, mx = cx + Math.cos(a) * R * 0.45, mz = cz + Math.sin(a) * R * 0.45, my = b + TH + 2 + rnd() * 3;
    const ex = cx + Math.cos(a) * R, ez = cz + Math.sin(a) * R;
    W.line(cx + Math.cos(a) * 6, b + TH - 3, cz + Math.sin(a) * 6, mx, my, mz, 2.7, BARK); W.line(mx, my, mz, ex, b + ey, ez, 1.7, BARK);
    for (const s of [-1, 1]) { const a2 = a + s * 0.5, fx = ex + Math.cos(a2) * 6, fz = ez + Math.sin(a2) * 6; W.line(ex, b + ey, ez, fx, b + ey + 3, fz, 1.1, BARK); ends.push([fx, b + ey + 4, fz]); }
    ends.push([ex, b + ey + 3, ez]);
  }
  for (let k = 0; k < 64; k++) { const rho = 28 * Math.sqrt(rnd()), a = rnd() * TAU; ends.push([cx + Math.cos(a) * rho, b + dome(rho) - 4 - rnd() * 4, cz + Math.sin(a) * rho]); }
  for (let k = 0; k < 20; k++) { const a = k * TAU / 20 + rnd() * 0.2, rho = 25 + rnd() * 3; ends.push([cx + Math.cos(a) * rho, b + dome(rho) - 5 - rnd() * 2, cz + Math.sin(a) * rho]); }
  for (const [ex, ey, ez] of ends) { const rx = 6 + rnd() * 3, ry = 3.8 + rnd() * 1.6; W.ell(ex, ey, ez, rx, ry, 6 + rnd() * 3, leaf(ey, ry)); }
  // hanging vines under the canopy rim
  for (let k = 0; k < 70; k++) { const a = rnd() * TAU, rho = 14 + rnd() * 16, x = Math.round(cx + Math.cos(a) * rho), z = Math.round(cz + Math.sin(a) * rho); const yb = W.top(x, z, b + 66, b + 34); if (yb === null) continue; let y0 = yb; while (y0 > b + 26 && W.get(x, y0, z)) y0--; const L = 1 + (rnd() * 4 | 0); for (let y = y0; y > y0 - L; y--) W.setIfEmpty(x, y, z, LEAF_D); }
}
buildTreeOfLife();

// ═════════ SPACE MOUNTAIN ═════════
function buildSpaceMountain() {
  const { x: cx, z: cz, r: R } = LAY.sm, b = G, NR = 20, H = 21;
  const WH = [0xd9e1ee, 0xd2dbea, 0xdee5f0], RIB = [0xffffff, 0xfcfdff], SEAM = 0xc2cee0;
  for (let z = -R - 4; z <= R + 4; z++) for (let x = -R - 4; x <= R + 4; x++) {
    const rho = Math.hypot(x, z); if (rho > R + 3.4) continue;
    const th = Math.atan2(z, x), rp = ((th / TAU) + 1) % 1 * NR, f = Math.abs(rp - Math.round(rp)) * (TAU * rho / NR), rib = f < 0.8 && rho > 4.6;
    if (rho <= R) {
      const h = rho <= 4.6 ? H + 1 : H * (1 - Math.pow((rho - 4.6) / (R - 4.6), 0.92)), top = b + 5 + Math.floor(h);
      for (let y = b; y <= top; y++) W.set(cx + x, y, cz + z, y < b + 5 ? (y === b + 2 ? 0xbfd0e4 : (y === b + 3 && rho > R - 1.2 && Math.floor(rp * 2) % 2 === 0 ? E(0x9fe8ff) : WH[0])) : (Math.round(rho) % 5 === 0 ? SEAM : WH));
      if (rib) { W.set(cx + x, top + 1, cz + z, RIB); }
    } else if (rib) { const hh = 5 - Math.floor((rho - R) * 1.6); for (let y = b; y <= b + hh; y++) W.set(cx + x, y, cz + z, RIB); }
  }
  // thin pointed spires ringing the dome at the end of every rib
  for (let k = 0; k < NR; k++) { const a = k * TAU / NR, sx = Math.round(cx + Math.cos(a) * (R + 2.7)), sz = Math.round(cz + Math.sin(a) * (R + 2.7)); W.box(sx, b, sz, sx, b + 11, sz, RIB); W.set(sx, b + 12, sz, E(0xbfefff)); OCC[mi(sx, sz)] = 1; }
  // crown of spires on the summit
  const ty = b + 5 + H + 2;
  W.cyl(cx, cz, 4.7, ty - 1, ty - 1, RIB); W.cyl(cx, cz, 3.2, ty, ty + 1, WH); W.cyl(cx, cz, 2.2, ty + 2, ty + 3, WH);
  W.box(cx, ty + 4, cz, cx, ty + 19, cz, WH); W.set(cx, ty + 20, cz, E2(0xbfefff)); W.cyl(cx, cz, 1.5, ty + 9, ty + 9, WH);
  for (let k = 0; k < 8; k++) { const a = k * TAU / 8, sx = Math.round(cx + Math.cos(a) * 3.2), sz = Math.round(cz + Math.sin(a) * 3.2); W.box(sx, ty + 2, sz, sx, ty + 9 + (k % 2) * 3, sz, WH); W.set(sx, ty + 10 + (k % 2) * 3, sz, E(0xbfefff)); }
  for (let k = 0; k < 8; k++) { const a = k * TAU / 8 + TAU / 16, sx = Math.round(cx + Math.cos(a) * 4.6), sz = Math.round(cz + Math.sin(a) * 4.6); W.box(sx, ty, sz, sx, ty + 5, sz, WH); }
  // entrance concourse (toward the Tomorrowland plaza)
  const ez = cz + R;
  W.box(cx - 10, b, ez - 2, cx + 6, b + 4, ez + 5, WH); W.box(cx - 10, b + 3, ez + 5, cx + 6, b + 3, ez + 5, 0x4f8fd0); W.box(cx - 10, b + 5, ez - 2, cx + 6, b + 5, ez + 5, RIB);
  W.box(cx - 10, b + 1, ez + 5, cx + 6, b + 1, ez + 5, (x, y, z) => (x % 3 === 0) ? WH[0] : E(0x9fe8ff));
  for (let x = cx - 5; x <= cx - 1; x++) for (let y = b; y <= b + 2; y++) W.set(x, y, ez + 5, y === b + 2 ? E(0xffb347) : 0x26304f);
  for (const sx of [-12, 8]) { for (let k = 0; k < 9; k++) W.set(cx + sx, b + k, ez + 6 - Math.floor(k / 3), WH); W.set(cx + sx, b + 9, ez + 3, E(0xff9a3d)); }
  // Astro Orbiter tower (rockets + planets are animated separately)
  const ax = 58, az = -10; W.cyl(ax, az, 2.6, b, b + 1, [0xdfe5ee, 0xd3dbe6]); W.cyl(ax, az, 1.5, b + 2, b + 6, WH); W.cyl(ax, az, 2.6, b + 7, b + 7, 0xff9a3d); W.box(ax, b + 8, az, ax, b + 20, az, 0xdfe5ee); W.set(ax, b + 21, az, E2(0xffe9a8));
  for (let k = 0; k < 8; k++) { const a = k * TAU / 8; lamp(Math.round(ax + Math.cos(a) * 8.3), Math.round(az + Math.sin(a) * 8.3), 4, { post: 0xc9d2de, col: 0x9fe8ff, pool: 3.5, s: 0.25 }); }
}
buildSpaceMountain();

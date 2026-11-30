// ───────────────────────────── Main Street railway station ─────────────────────────────
function buildStation() {
  const v = new Vox(MS_S);
  const TRIM = 0xfff4e2, GOLD = 0xf2bd48, LIT = 0xffc66c, ROOF = 0x9c3442, SLATE = 0x3f5278;
  const brick = (x, y, z) => {
    if (y % 3 === 0) return jit(0xd8b9a4, 0.05, x, y, z);
    const row = Math.floor(y / 3), blk = Math.floor((x + z + (row & 1) * 2) / 4);
    return jit([0xae3f2e, 0xb94a34, 0x9e3528, 0xc4553a][(hash3(blk, row, 7) * 4) | 0], 0.07, x, y, z);
  };
  const slate = (x, y, z) => jit(y % 2 ? shade(SLATE, 0.84) : SLATE, 0.08, x, y, z);
  const Z0 = 188, Z1 = 201; // world 94 .. 100.5
  const win = (x0, y0, w, h, z, dir) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const du = x + 0.5 - w / 2, top = h - w / 2;
        if (y >= top && du * du + (y + 0.5 - top) ** 2 > (w / 2) ** 2) continue;
        v.set(x0 + x, y0 + y, z, x === w >> 1 || y === h >> 1 ? 0xe9b070 : LIT, x === w >> 1 || y === h >> 1 ? 0 : M.WINDOW);
      }
    for (let x = -1; x <= w; x++) { v.set(x0 + x, y0 - 1, z + dir, TRIM); const du = x + 0.5 - w / 2; const yy = Math.round(y0 + h - w / 2 + Math.sqrt(Math.max(0, (w / 2 + 0.6) ** 2 - du * du))); v.set(x0 + x, yy, z + dir, TRIM); }
    for (let y = 0; y < h - (w >> 1); y++) { v.set(x0 - 1, y0 + y, z + dir, TRIM); v.set(x0 + w, y0 + y, z + dir, TRIM); }
  };
  v.box(-32, 0, Z0, 32, 14, Z1, brick);
  v.box(-33, 0, Z0 - 1, 33, 2, Z1 + 1, 0xcdbfa8);
  for (const x of [-32, -22, 20, 30]) for (let y = 2; y < 14; y++) { v.box(x, y, Z1, x + 2, y + 1, Z1 + 1, y % 4 < 2 ? TRIM : brick); v.box(x, y, Z0 - 1, x + 2, y + 1, Z0, y % 4 < 2 ? TRIM : brick); }
  for (const x of [-28, -18, 14, 24]) { win(x, 3, 4, 8, Z1 - 1, 1); win(x, 3, 4, 8, Z0, -1); }
  // the parade tunnel
  for (let y = 0; y < 14; y++)
    for (let x = -11; x < 11; x++) {
      const du = x + 0.5, inArch = Math.abs(du) < 10 && (y < 9 || du * du / 100 + (y + 0.5 - 9) ** 2 / 22 < 1);
      const ring = Math.abs(du) < 11.4 && (y < 9 || du * du / 130 + (y + 0.5 - 9) ** 2 / 40 < 1);
      if (inArch) for (let z = Z0 - 1; z < Z1 + 1; z++) { v.del(x, y, z); if (z === (Z0 + Z1) >> 1) v.set(x, y, z, 0x3a2430); }
      else if (ring) { v.set(x, y, Z0 - 1, TRIM); v.set(x, y, Z1, TRIM); }
    }
  // veranda deck and colonnade
  v.box(-35, 14, Z0 - 3, 35, 15, Z1 + 4, TRIM);
  for (let x = -34; x <= 34; x += 6.8) for (const z of [Z1 + 3, Z0 - 3]) { const xx = Math.round(x); if (Math.abs(xx) > 11) v.box(xx, 0, z, xx + 1, 14, z + 1, TRIM); v.box(xx, 15, z, xx + 1, 21, z + 1, TRIM); }
  for (let x = -35; x < 35; x++) for (const z of [Z1 + 3, Z0 - 3]) { v.set(x, 17, z, TRIM); if (x & 1) { v.set(x, 15, z, TRIM); v.set(x, 16, z, TRIM); } }
  // upper floor
  v.box(-28, 15, Z0 + 1, 28, 24, Z1 - 1, brick);
  for (const x of [-25, -19, -13, 10, 16, 22]) { win(x, 16, 3, 6, Z1 - 2, 1); win(x, 16, 3, 6, Z0 + 1, -1); }
  // veranda roof
  for (let i = 0; i < 3; i++) v.box(-36 + i, 21 + i, Z0 - 4 + i * 2, 36 - i, 22 + i, Z1 + 5 - i * 2, (x, y, z) => (z < Z0 + 1 || z > Z1 - 2 || x < -28 || x > 27 ? jit(i & 1 ? shade(ROOF, 0.86) : ROOF, 0.08, x, y, z) : null));
  v.box(-37, 20, Z0 - 5, 37, 21, Z1 + 6, (x, y, z) => (z < Z0 - 3 || z > Z1 + 3 || x < -35 || x > 34 ? GOLD : null), M.GOLD);
  v.box(-30, 24, Z0, 30, 26, Z1, TRIM);
  v.hip(-30, 26, Z0, 30, Z1, 6, (x, y, z) => jit(y % 2 ? shade(ROOF, 0.86) : ROOF, 0.08, x, y, z), 0, 44);
  for (let x = -22; x < 23; x += 2) v.set(x, 32, 194, GOLD, M.GOLD);
  // central clock tower, standing proud of the front roof
  v.box(-8, 24, Z0 + 2, 8, 42, Z1 + 3, brick);
  for (const x of [-9, 8]) for (const z of [Z0 + 2, Z1 + 2]) v.box(x, 24, z, x + 1, 42, z + 1, TRIM);
  v.box(-10, 27, Z0 + 1, 10, 28, Z1 + 4, TRIM);
  for (const [z, dir] of [[Z1 + 2, 1], [Z0 + 2, -1]])
    for (let y = -7; y <= 7; y++)
      for (let x = -7; x <= 6; x++) {
        const d = Math.hypot(x + 0.5, y);
        if (d < 5.2) {
          v.set(x, 35 + y, z, 0xfff6d4, M.WINDOW);
          const hand = ((x === 0 || x === -1) && y >= 0 && y <= 4) || (y === 0 && x >= -1 && x <= 3);
          const tick = d > 3.9 && (Math.abs(x + 0.5) < 0.6 || y === 0);
          if (hand || tick) v.set(x, 35 + y, z + dir, 0x2a1c20);
        } else if (d < 6.6) v.set(x, 35 + y, z + dir, GOLD, M.GOLD);
      }
  v.box(-11, 42, Z0, 11, 43, Z1 + 4, TRIM);
  for (let x = -11; x < 11; x++) for (let z = Z0; z < Z1 + 4; z++) { const g = (x + z) & 1; v.set(x, 43, z, g ? GOLD : TRIM, g ? M.GOLD : 0); }
  for (let i = 0; i < 12; i++) {
    const w = Math.max(1, Math.round(9.5 * Math.pow(1 - i / 12, 1.25)));
    v.box(-w, 44 + i, 196 - w, w, 45 + i, 196 + w, slate);
  }
  v.box(-1, 56, 195, 1, 61, 197, GOLD, M.GOLD);
  // end pavilions with pointed roofs
  for (const s of [-1, 1]) {
    const cx = s * 33, cz = (Z0 + Z1) / 2;
    const x0 = Math.round(cx - 5), z0 = Math.round(cz - 6);
    v.box(x0, 15, z0, x0 + 10, 27, z0 + 13, brick);
    v.box(x0, 0, z0, x0 + 10, 14, z0 + 13, brick);
    v.box(x0 - 1, 27, z0 - 1, x0 + 11, 29, z0 + 14, TRIM);
    win(x0 + 3, 17, 4, 8, z0 + 12, 1);
    win(x0 + 3, 3, 4, 8, z0 + 12, 1);
    for (let i = 0; i < 12; i++) {
      const hw = Math.max(0.5, 6 * (1 - i / 12)), hd = Math.max(0.5, 7.5 * (1 - i / 12));
      v.box(Math.round(cx - hw), 29 + i, Math.round(cz - hd), Math.max(Math.round(cx + hw), Math.round(cx - hw) + 1), 30 + i, Math.max(Math.round(cz + hd), Math.round(cz - hd) + 1), slate);
    }
    v.box(Math.floor(cx), 41, Math.floor(cz), Math.floor(cx) + 1, 46, Math.floor(cz) + 1, GOLD, M.GOLD);
  }
  // platform beside the railway
  v.box(-30, 0, Z1 + 1, -11, 2, Z1 + 4, 0xb9a58c);
  v.box(11, 0, Z1 + 1, 30, 2, Z1 + 4, 0xb9a58c);
  for (const x of [-30, -20, -12, 12, 20, 30]) addLight(x * 0.95, 4.8, (Z1 + 6) * MS_S, 0xffb455, 8.5, 0.85);
  for (const x of [-24, -12, 12, 24]) addLight(x * 0.7, 5.4, (Z0 - 6) * MS_S, 0xffb455, 8.5, 0.85);
  addLight(0, 18, 104.5, 0xffcc88, 7, 0.55);
  addStatic(v);
  addFlag(-16.5, 25.2, 97.2, 0x3aa0ff, 0.75);
  addFlag(16.5, 25.2, 97.2, 0xffc931, 0.75);
  addFlag(0, 33, 98, 0xe83a52, 0.9);
}
BUILDERS.push(['station', buildStation]);

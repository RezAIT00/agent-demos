// ───────────────────────── three floating islets: Hongyadong, Harbin ice castle, Big Wild Goose Pagoda ─────────────────────────
const EXTRA_WATERS = [];
const ISLETS = { hong: [-63, -24, 31], harbin: [-72, 37, -27], xian: [61, -24, 40] };
function isletRock(rx, rz, depth, surf, seed, topFn) {
  for (let z = -rz - 2; z <= rz + 2; z++) for (let x = -rx - 2; x <= rx + 2; x++) {
    const cx = x + 0.5, cz = z + 0.5, r = Math.hypot(cx / rx, cz / rz) + (vnoise(cx * 0.3 + seed, cz * 0.3) - 0.5) * 0.28; if (r > 1) continue;
    const t = topFn ? topFn(cx, cz, r) : 0, d = 2 + depth * Math.pow(1 - r, 0.65) * (0.55 + 0.9 * vnoise(cx * 0.22 + seed * 3, cz * 0.22)) + Math.pow(vnoise(cx * 0.5 + seed, cz * 0.5 + 9), 4) * 7;
    bm(x, t - 1, z, 1, 1, 1, shade(surf, 0.85 + 0.3 * hash2(x + seed, z)));
    const b = Math.round(t - 1 - d); let y = t - 2; while (y >= b) { const y2 = Math.max(b, y - 2); bm(x, y2, z, 1, y - y2 + 1, 1, strataCol(x + seed * 7, y + ORG.y, z)); y = y2 - 1; }
    if (r > 0.8 && hash2(x * 3 + seed, z * 5) < 0.12) { const len = 2 + Math.floor(hash2(x, z + seed) * 5); for (let j = 0; j < len; j++) bc(cx, b - 0.5 - j, cz, 0.35, 1.05, 0.35, shade(P.root, 0.8 + 0.4 * hash2(j, x))); }
  }
}
// ── Chongqing · Hongyadong: stilt houses stacked up a cliff, gold from every window and eave
(function hongyadong() {
  setOrigin(...ISLETS.hong); const gold = col('#ffb028'), wood = col('#4a2c1c'), tile = col('#3a3f4c');
  isletRock(11.5, 8, 11, col('#5a5f6c'), 11, (x, z) => z < -2.5 ? Math.min(13, Math.round(3 + (-2.5 - z) * 3.2 + vnoise(x * 0.4, z * 0.4) * 3)) : 0);
  const tiers = 9;
  for (let i = 0; i < tiers; i++) {
    const y = 0.9 + i * 1.5, zf = 4.6 - i * 0.78, half = 9.6 - i * 0.55 - (i > 5 ? (i - 5) * 0.9 : 0); let x = -half + (i % 2) * 0.6;
    while (x < half - 1.2) { const w = Math.min(half - x, rr(2.0, 3.6)), d = rr(2.2, 2.9), zc = zf - d / 2 + rr(-0.25, 0.25);
      bb(x + w / 2, y, zc, w - 0.15, 1.12, d, wood, { e: 1.55, ec: gold, m: M.WIN, p1: 0.38, p2: 0.96 });                               // glowing lattice windows
      bb(x + w / 2, y + 1.12, zc + 0.25, w + 0.25, 0.16, d + 0.9, tile, { e: 0.0 }); bb(x + w / 2, y + 1.02, zc + d / 2 + 0.62, w + 0.25, 0.12, 0.12, gold, { e: 2.6, ec: gold });      // eave + light strip
      bb(x + w / 2, y - 0.1, zc + d / 2 + 0.3, w, 0.1, 0.5, wood); bb(x + w / 2, y + 0.02, zc + d / 2 + 0.52, w, 0.3, 0.08, col('#8a5a2a'), { e: 1.3, ec: gold });                    // balcony
      for (const s of [-1, 1]) bb(x + w / 2 + s * (w / 2 + 0.12), y + 1.2, zc + d / 2 + 0.66, 0.2, 0.22, 0.2, gold, { e: 2.4, ec: gold });                                               // upturned eave tips
      if (rnd() < 0.5) lantern(x + w / 2, y + 0.72, zc + d / 2 + 0.72, 0.3);
      if (i === 0) for (let sx = x + 0.3; sx < x + w; sx += 0.9) bb(sx, 0, zc + d / 2 - 0.2, 0.16, 0.9, 0.16, wood);                                                                    // stilts
      if (i >= tiers - 3 || rnd() < 0.16) { hipRoof(x + w / 2, y + 1.28, zc, w + 0.7, d + 0.5, 3, tile, { lh: 0.28, step: 0.42, tile: 0.4, e: 0.25, ec: gold }); }
      x += w + rr(0.0, 0.25); }
    light(-5.5, y + 0.4, zf + 2.0, gold, 1.9, 8.5); light(5.5, y + 0.4, zf + 2.0, gold, 1.9, 8.5); light(0, y + 0.4, zf + 2.2, gold, 1.9, 8.5);
  }
  // corner pavilion towers
  for (const [x, h] of [[-8.6, 9], [7.8, 7]]) { for (let k = 0; k < h; k += 1.5) { bb(x, 0.9 + k, 5.2, 2.2, 1.1, 2.2, wood, { e: 1.6, ec: gold, m: M.WIN, p1: 0.36, p2: 0.96 }); bb(x, 2.0 + k, 5.2, 3.0, 0.16, 3.0, tile); bb(x, 1.94 + k, 5.2, 3.1, 0.1, 3.1, gold, { e: 2.0, ec: gold, m: M.EDGE, p1: 0.12, p2: 0 }); } hipRoof(x, 0.9 + h, 5.2, 3.0, 3.0, 3, tile, { lh: 0.3, step: 0.45, e: 0.3, ec: gold }); bb(x, 0.9 + h + 0.9, 5.2, 0.2, 0.7, 0.2, gold, { e: 2.6, ec: gold }); light(x, 4, 7.6, gold, 2.0, 8); }
  for (let x = -9; x <= 9; x += 3) lampPost(x, 0, 7.0, 1.3, P.warm, 0.7);
  glow(0, 7, 3, gold, 26, 0.16); glow(-5, 4, 4, gold, 16, 0.14); glow(5, 4, 4, gold, 16, 0.14);
  setOrigin();
})();
// ── Harbin · Ice and Snow World: an ice castle lit from inside in shifting candy colours
(function harbin() {
  setOrigin(...ISLETS.harbin); const ice = P.ice;
  isletRock(11, 8, 10, P.snow, 23, (x, z, r) => (r < 0.9 && vnoise(x * 0.35 + 3, z * 0.35) > 0.62) ? 1 : 0);
  const blk = (x, y, z, w, h, d, ph, e = 0.85) => bb(x, y, z, w, h, d, ice, { e, m: M.ICE, p1: ph });
  const tower = (x, z, w, h, ph, onion) => { for (let y = 0; y < h; y += 1) blk(x, y, z, w - (y / h) * 0.5, 1, w - (y / h) * 0.5, ph + y * 0.012);
    for (let k = 0; k < 4; k++) { const a = k * TAU / 4; blk(x + Math.cos(a) * (w / 2 - 0.1), h, z + Math.sin(a) * (w / 2 - 0.1), 0.5, 0.6, 0.5, ph + 0.1, 1.05); }
    if (onion) { const rs = [0.9, 1.25, 1.4, 1.25, 0.95, 0.6, 0.32]; rs.forEach((r, i) => blk(x, h + 0.3 + i * 0.5, z, r * w * 0.55, 0.5, r * w * 0.55, ph + 0.18 + i * 0.02, 1.05)); blk(x, h + 3.8, z, 0.18, 1.1, 0.18, ph + 0.4, 2.2); }
    else { for (let i = 0; i < 5; i++) blk(x, h + 0.3 + i * 0.6, z, (w + 0.4) * (1 - i / 5), 0.6, (w + 0.4) * (1 - i / 5), ph + 0.2 + i * 0.02, 1.5); blk(x, h + 3.2, z, 0.16, 0.9, 0.16, ph + 0.4, 2.2); }
    light(x, h * 0.5, z + w / 2 + 1.5, P.white, 2.0, 8.5, 2); light(x, h + 2, z, P.white, 1.3, 6, 2); };
  tower(0, -1.5, 4.2, 8, 0.0, true); tower(-6, 0.5, 2.6, 5.5, 0.22, false); tower(6, 0.5, 2.6, 5.5, 0.45, false); tower(-3.6, -4.2, 2.2, 6.5, 0.6, true); tower(3.6, -4.2, 2.2, 6.5, 0.8, true);
  for (let x = -6; x <= 6; x += 1) { if (Math.abs(x) < 1.2) continue; blk(x, 0, 1.6, 1, 2.6, 0.9, 0.3 + x * 0.02, 1.1); if (x % 2 === 0) blk(x, 2.6, 1.6, 0.8, 0.6, 0.9, 0.36 + x * 0.02, 1.3); }
  for (const s of [-1, 1]) { blk(s * 1.25, 0, 1.6, 0.7, 3.4, 1.0, 0.1, 1.05); } blk(0, 3.0, 1.6, 3.2, 0.8, 1.0, 0.12, 1.6);                        // gate arch
  for (let i = 0; i < 9; i++) blk(8.6 - i * 0.2, i * 0.5, 4.6 - i * 0.9, 1.2, 0.5, 1.0, 0.9 + i * 0.01, 1.0);                                   // ice slide
  for (const [x, z, h] of [[-8, 4.5, 2.2], [2.8, 5.2, 1.6], [-3, 5.4, 1.8]]) { for (let i = 0; i < h * 2; i++) blk(x, i * 0.5, z, 1.2 - i * 0.22, 0.5, 1.2 - i * 0.22, 0.5 + x * 0.03, 1.3); }   // ice sculptures
  for (const [x, z] of [[-9, -2], [9.2, -2.5], [-7.5, -5], [8, 3.8], [-5, 6], [5.5, 6.2], [0, 6.4]]) { bb(x, 0, z, 0.3, 0.8, 0.3, P.woodD); bb(x, 0.7, z, 1.5, 0.6, 1.5, col('#2f5a4a')); bb(x, 1.3, z, 1.6, 0.25, 1.6, P.snow); bb(x, 1.5, z, 1.0, 0.6, 1.0, col('#2f5a4a')); bb(x, 2.1, z, 1.1, 0.25, 1.1, P.snow); bb(x, 2.3, z, 0.5, 0.5, 0.5, P.snow); }
  for (let i = 0; i < 70; i++) particle(rr(-11, 11), rr(8, 15), rr(-8, 8), rr(-0.3, 0.3), -rr(0.8, 1.6), rr(-0.2, 0.2), col('#e8f2ff'), rr(0.35, 0.7), pick([4, 6, 12]), 0.75, 0.6, 0.1);
  light(0, 2.5, 4.5, P.white, 2.2, 10, 2); light(-7, 2, 5, col('#40e0ff'), 1.2, 8); light(7, 2, 5, col('#ff60c0'), 1.2, 8); glow(0, 6, 0, col('#9fd8ff'), 26, 0.12);
  setOrigin();
})();
// ── Xi'an · Big Wild Goose Pagoda floodlit gold, musical fountain in front
(function xian() {
  setOrigin(...ISLETS.xian); const gold = col('#ffac30'), brick = col('#b58a58'), brickL = col('#d0a670');
  isletRock(11.5, 8.5, 10, col('#77747c'), 37);
  bb(0, 0, -3.2, 9.4, 0.9, 7.4, P.stoneL, { m: M.BRICK, p1: 0.3, p2: 0.3 }); bb(0, 0, 0.9, 3, 0.45, 1.2, P.stoneL); bb(0, 0.9, -3.2, 8.2, 0.3, 6.4, col('#9a8a78'));
  let y = 1.2; const hs = [2.5, 2.0, 1.8, 1.65, 1.5, 1.4, 1.3];
  hs.forEach((h, i) => { const w = 6.2 - i * 0.5;
    bb(0, y, -3.2, w, h, w, brick, { m: M.BRICK, p1: 0.22, p2: 0.36 });
    for (let k = 0; k < 3; k++) bb(0, y + h - 0.12 + k * 0.14, -3.2, w + 0.3 + k * 0.32, 0.14, w + 0.3 + k * 0.32, brickL, { e: 0.35, ec: gold });                       // corbelled brick eaves
    bb(0, y + h + 0.3, -3.2, w + 0.5, 0.12, w + 0.5, brick);
    for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { bc(fx * (w / 2 + 0.01), y + h * 0.42, -3.2 + fz * (w / 2 + 0.01), fx ? 0.1 : 0.62, h * 0.5, fx ? 0.62 : 0.1, col('#2a1408'), { e: 2.4, ec: col('#ff9a2a'), m: M.PLAIN }); bc(fx * (w / 2 + 0.01), y + h * 0.42 + h * 0.3, -3.2 + fz * (w / 2 + 0.01), fx ? 0.1 : 0.36, 0.18, fx ? 0.36 : 0.1, col('#2a1408'), { e: 2.4, ec: col('#ff9a2a'), m: M.PLAIN });
      light(fx * (w / 2 + 2.0), y + 0.2, -3.2 + fz * (w / 2 + 2.0), gold, 2.4, 6.5); }
    y += h + 0.42; });
  pyramid(0, y, -3.2, 3.2, 5, 0.34, col('#8a7458'), { e: 0.4, ec: gold }); bb(0, y + 1.7, -3.2, 0.3, 1.2, 0.3, P.gold, { e: 2.4, ec: gold }); glow(0, y + 2.6, -3.2, gold, 3, 0.7); glow(0, 8, -3.2, gold, 24, 0.13);
  for (const s of [-1, 1]) { light(s * 5.5, 1.5, 1.5, gold, 2.6, 9); light(s * 6.5, 1.5, -3.2, gold, 2.2, 9); light(s * 3, 9, 1.4, gold, 1.6, 8); }
  // fountain pool with reflecting water + dancing jets
  const cells = []; for (let z = 2; z < 7; z++) for (let x = -7; x < 7; x++) { cells.push(x + ORG.x, z + ORG.z); bm(x, -0.25, z, 1, 0.05, 1, col('#1a2a44'), { m: M.PLAIN }); }
  EXTRA_WATERS.push({ cells, level: ORG.y + 0.12, deep: '#081a36', rip: 0.5 });
  bm(-7.3, 0, 1.7, 14.6, 0.3, 0.3, P.marble); bm(-7.3, 0, 7, 14.6, 0.3, 0.3, P.marble); bm(-7.3, 0, 2, 0.3, 0.3, 5, P.marble); bm(7, 0, 2, 0.3, 0.3, 5, P.marble);
  const jc = [col('#ffe0a0'), col('#8ad0ff'), col('#ff9ad8'), col('#b0ffd8')];
  for (let i = 0; i < 13; i++) { const x = -6 + i, c = jc[i % 4], vy = 5.5 + 3.5 * Math.sin(i * 0.9) ** 2; for (const zz of [3.6, 5.4]) { for (let k = 0; k < 7; k++) particle(x, 0.2, zz, 0, vy * (zz > 5 ? 0.6 : 1), (zz > 5 ? 0.5 : -0.25), c, rr(0.5, 0.9), 1.5, 0.75, -0.25, 0.4); }
    bc(x, 0.22, 4.5, 0.2, 0.12, 0.2, c, { e: 3, ec: c }); if (i % 3 === 0) light(x, 1.2, 4.5, c, 1.3, 5.5); }
  for (const s of [-1, 1]) for (let z = 1; z <= 7; z += 2.9) { bb(s * 8.6, 0, z, 0.3, 2.0, 0.3, P.column, { e: 0.4, ec: col('#ff4a22') }); lantern(s * 8.6, 2.3, z, 0.5, 1, true); light(s * 8.6, 1.6, z, col('#ff5a2a'), 1.2, 5); }
  for (const [x, z] of [[-9, -5], [9, -5.5], [-7.5, -7.2], [7.4, -7.4]]) roundTree(x, 0, z, 0.9, col('#3a6a44'));
  setOrigin();
})();

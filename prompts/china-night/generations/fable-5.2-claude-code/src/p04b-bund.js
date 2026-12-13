// ───────────────────────── The Bund: floodlit stone waterfront on the west bank, facing Lujiazui ─────────────────────────
const BUND_PROM = [];                            // promenade centreline [x,y,z] (for the crowd)
(function bund() {
  const D = 5.6, gold = col('#ffb44a');
  const riverX = z => 28.3 + Math.max(0, -22.5 - z) * 0.3;                 // matches the Huangpu centreline
  const bankX = z => { for (let x = 13; x < 48; x++) if (inGrid(x, z) && WLV[ci(x, z)]) return x; return 99; };
  const spec = [['asia', 4, 6], ['hsbc', 6, 5.4], ['customs', 4.5, 6], ['plain', 3.5, 5.4], ['peace', 4, 8.2], ['boc', 4, 8.6], ['plain', 3.2, 5]];
  let z = -16.2;
  for (const [kind, L, h] of spec) {
    const z0 = z - L, zc = z - L / 2, X0 = Math.round((riverX(zc) - 14.3) * 2) / 2, XF = X0 + D, xc = X0 + D / 2, stone = jit(kind === 'boc' ? col('#cdb48a') : P.bund, 0.06);
    bb(xc, SG, zc, D, 0.7, L, P.bundD, { e: 0.25, ec: gold });                                     // rusticated base
    bb(xc, SG + 0.7, zc, D - 0.2, h - 0.7, L - 0.2, stone, { e: 0.9, ec: col('#ffd89a'), m: M.WIN, p1: 0.62, p2: 0.42 });
    bb(xc, SG + h, zc, D + 0.3, 0.35, L + 0.1, P.bundL, { e: 0.5, ec: gold });                    // cornice
    bb(xc, SG + h + 0.35, zc, D - 0.6, 0.5, L - 0.6, stone, { e: 0.3, ec: gold });
    for (let c = z0 + 0.5; c < z - 0.3; c += 0.8) bb(XF + 0.05, SG + 0.7, c, 0.3, h - 1.3, 0.3, P.bundL, { e: 0.45, ec: gold });       // river-front colonnade
    for (let c = X0 + 0.6; c < XF; c += 1.1) bb(c, SG + 0.7, z - 0.02, 0.28, h - 1.3, 0.22, P.bundL, { e: 0.4, ec: gold });
    for (let c = z0 + 1; c < z; c += 2) { light(XF + 1.2, SG + 0.8, c, gold, 1.5, 8); light(X0 - 0.8, SG + 1.0, c, gold, 0.9, 6.5); }
    light(xc, SG + 0.9, z + 1.0, gold, 1.3, 7); light(xc, SG + h + 1.5, zc, gold, 1.1, 7); glow(XF + 0.6, SG + 0.6, zc, gold, 5, 0.16);
    bb(xc + 1.6, SG + h + 0.85, zc, 0.12, 1.8, 0.12, P.white); bb(xc + 1.6, SG + h + 2.25, zc + 0.4, 0.08, 0.4, 0.7, col('#e02418'), { e: 0.9, ec: col('#ff2a18') });   // red flag
    if (kind === 'hsbc') { disc(xc + 0.6, SG + h + 0.85, zc, 1.5, 0.9, 0.5, P.bundL, { e: 0.5, ec: gold }); sphere(xc + 0.6, SG + h + 1.75, zc, 1.4, 0.5, f => [f < 0.5 ? P.bund : col('#b9c2b0'), { e: f < 0.5 ? 0 : 0.6, ec: gold }]); bb(xc + 0.6, SG + h + 3.1, zc, 0.3, 0.8, 0.3, P.bundL, { e: 1.2, ec: gold }); light(xc + 0.6, SG + h + 2.2, zc, gold, 1.6, 6);
      for (let c = z0 + 1.6; c < z - 1.4; c += 0.7) bb(XF + 0.25, SG + 0.7, c, 0.5, h - 0.7, 0.4, P.bundL, { e: 0.6, ec: gold }); }
    if (kind === 'customs') { const tx = xc + 1.2, ty = SG + h + 0.85; bb(tx, ty, zc, 2.3, 3.0, 2.3, stone, { e: 0.45, ec: gold }); bb(tx, ty + 3.0, zc, 2.6, 0.3, 2.6, P.bundL, { e: 0.6, ec: gold });
      for (const [dx, dz] of [[1.18, 0], [-1.18, 0], [0, 1.18], [0, -1.18]]) { bc(tx + dx, ty + 1.9, zc + dz, dx ? 0.1 : 1.4, 1.4, dx ? 1.4 : 0.1, P.white, { e: 2.0, ec: col('#fff0c8'), m: M.PLAIN }); bc(tx + dx * 1.03, ty + 2.15, zc + dz * 1.03, dx ? 0.1 : 0.14, 0.6, dx ? 0.14 : 0.1, P.black, { m: M.PLAIN }); bc(tx + dx * 1.03 + (dx ? 0 : 0.2), ty + 1.9, zc + dz * 1.03 + (dx ? 0.2 : 0), dx ? 0.1 : 0.45, 0.14, dx ? 0.45 : 0.1, P.black, { m: M.PLAIN }); }
      bb(tx, ty + 3.3, zc, 1.7, 0.9, 1.7, stone, { e: 0.5, ec: gold }); bb(tx, ty + 4.2, zc, 1.1, 0.7, 1.1, P.bundL, { e: 0.7, ec: gold }); bb(tx, ty + 4.9, zc, 0.14, 1.6, 0.14, P.white); bb(tx, ty + 6.1, zc + 0.35, 0.08, 0.35, 0.6, col('#e02418'), { e: 0.9, ec: col('#ff2a18') });
      light(tx, ty + 2, zc + 2.2, gold, 1.5, 7); light(tx + 2.2, ty + 2, zc, gold, 1.5, 7); glow(tx, ty + 1.9, zc, col('#fff0c8'), 4, 0.3); }
    if (kind === 'peace') { pyramid(xc + 1.3, SG + h + 0.85, zc, 2.8, 8, 0.42, P.copper, { e: 0.9, ec: col('#3dff9a') }); bb(xc + 1.3, SG + h + 4.2, zc, 0.12, 0.9, 0.12, P.gold, { e: 2, ec: P.gold }); light(xc + 1.3, SG + h + 2.6, zc, col('#36e88a'), 2.0, 6.5); glow(xc + 1.3, SG + h + 2.4, zc, col('#36e88a'), 5, 0.3);
      bb(xc - 1.2, SG + h + 0.85, zc, 2.4, 0.9, L - 1, stone, { e: 0.5, ec: gold, m: M.WIN, p1: 0.6, p2: 0.4 }); }
    if (kind === 'boc') { hipRoof(xc, SG + h + 0.85, zc, D - 0.4, L - 0.2, 3, col('#39506a'), { lh: 0.4, step: 0.55, tile: -0.5, e: 0.2, ec: gold }); for (const s of [-1, 1]) bb(XF + 0.1, SG + 0.7, zc + s * (L / 2 - 0.5), 0.5, h - 0.4, 0.8, P.bundL, { e: 0.55, ec: gold }); }
    if (kind === 'asia') { bb(xc + 1.4, SG + h + 0.85, zc, 1.8, 1.3, 1.8, stone, { e: 0.6, ec: gold, m: M.WIN, p1: 0.6, p2: 0.5 }); pyramid(xc + 1.4, SG + h + 2.15, zc, 2.0, 3, 0.35, P.bundD, { e: 0.5, ec: gold }); }
    // old lane houses + trees behind the waterfront
    for (let x = 13.6; x < X0 - 3.2; x += 3.5) { const hh = rr(1.8, 2.8), lz = zc + rr(-0.4, 0.4); bb(x + 1.4, SG, lz, 2.8, hh, L - 0.8, jit(col('#7a4a3c'), 0.1), { e: 1.2, ec: P.warm, m: M.WIN, p1: 0.6, p2: 0.45 }); hipRoof(x + 1.4, SG + hh, lz, 3.3, L - 0.3, 2, col('#5a3a34'), { lh: 0.3, step: 0.5, upturn: false, tile: -0.4 }); if (rnd() < 0.6) light(x + 1.4, SG + 1.2, lz + L / 2, P.warm, 0.9, 5); }
    if (X0 - 1.6 > 13.5) roundTree(X0 - 1.5, SG, zc + 1, 0.8);
    z = z0 - 0.4;
  }
  // riverside promenade following the bank, railing, lamps
  for (let zz = -49; zz < -11; zz++) { const bx = bankX(zz); if (bx > 90 || !isLand(bx - 2, zz)) continue;
    bm(bx - 3, SG, zz, 3, 0.25, 1, shade(col('#9a94a0'), ((zz & 1) ? 0.95 : 1.05))); bm(bx - 0.18, SG + 0.75, zz, 0.15, 0.12, 1, P.stoneL); if ((zz & 1) === 0) bm(bx - 0.18, SG + 0.25, zz + 0.4, 0.15, 0.55, 0.2, P.stoneL);
    if (((zz % 3) + 3) % 3 === 0) lampPost(bx - 0.7, SG + 0.25, zz + 0.5, 2.0, P.warmW, 0.85);
    BUND_PROM.push([bx - 1.6, SG + 0.25, zz + 0.5]); }
  // front bank: promenade + road round the bend
  for (let x = 23; x < 74; x++) { if (!isLand(x, -8.5) || gy(x, -8.5) !== SG || WLV[ci(x, -8.5)]) continue; bm(x, SG, -9.4, 1, 0.2, 2.2, shade(col('#9a94a0'), ((x & 1) ? 0.95 : 1.05))); if (isLand(x, -10.2) && WLV[ci(x, -10.2)]) { bm(x, SG + 0.7, -9.55, 1, 0.12, 0.15, P.stoneL); if (x & 1) bm(x + 0.4, SG + 0.2, -9.55, 0.2, 0.5, 0.15, P.stoneL); }
    bm(x, SG, -6.4, 1, 0.06, 2.4, P.black); if (x % 2 === 0) bm(x + 0.3, SG + 0.06, -5.25, 0.5, 0.02, 0.1, P.warmW, { e: 0.3 }); }
  for (let x = 24; x < 72; x += 3.4) { if (isLand(x, -7.2) && gy(x, -7.2) === SG && !WLV[ci(x, -8.6)]) { lampPost(x, SG + 0.2, -9.0, 2.0, P.warmW, 0.85); if (x > 38) roundTree(x + 1.7, SG, -3.7, 0.75); } }
})();

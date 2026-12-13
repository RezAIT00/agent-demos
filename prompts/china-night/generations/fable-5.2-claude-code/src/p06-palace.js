// ───────────────────────── Forbidden City + lantern street / night market ─────────────────────────
const PG = 10;                                   // palace terrace level
const STALLS = [];                               // stall positions (for steam + crowd logic)
(function forbiddenCity() {
  const gold = col('#ffb640'), red = P.palRed, RG = P.palGold, flood = col('#ffb04a'), redL = col('#ff3a1e');
  const roofO = { e: 0.34, ec: col('#ffae2e') };
  setOrigin(0, 0, -3);
  // double-eaved hall: red columns + walls, blue-green bracket band, golden glazed hip roofs
  function hall(cx, y0, cz, w, d, o = {}) {
    const hw = o.hw || 2.2, lh = o.lh || 0.4, cols = o.cols || Math.max(4, Math.round(w / 1.3));
    bb(cx, y0, cz, w - 0.7, hw, d - 0.7, P.palRedD, { e: 0.5, ec: col('#ff5a2a') });
    for (let k = 0; k < cols; k++) { const x = cx - w / 2 + 0.25 + k * (w - 0.5) / (cols - 1); for (const s of [-1, 1]) bb(x, y0, cz + s * (d / 2 - 0.2), 0.36, hw, 0.36, P.column, { e: 0.55, ec: col('#ff4a22') }); if (k < cols - 1) bc(x + (w - 0.5) / (cols - 1) / 2, y0 + hw * 0.45, cz + d / 2 - 0.33, (w - 0.5) / (cols - 1) - 0.4, hw * 0.8, 0.08, col('#7a2a12'), { e: 1.5, ec: col('#ffb050'), m: M.WIN, p1: 0.22, p2: 0.8 }); }
    bb(cx, y0 + hw, cz, w + 0.1, 0.3, d + 0.1, col('#2c7a78'), { e: 0.5, ec: col('#40c0b0') });
    let y = y0 + hw + 0.3;
    if (o.double !== false) {
      for (let i = 0; i < 2; i++) bb(cx, y + i * lh, cz, w + 2.0 - i * 1.0, lh, d + 2.0 - i * 1.0, RG, { m: M.TILE, p1: 0.5, p2: 0.3, ...roofO });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bb(cx + sx * (w / 2 + 0.85), y + lh * 0.6, cz + sz * (d / 2 + 0.85), 0.6, 0.4, 0.6, RG, roofO);
      y += 2 * lh; bb(cx, y, cz, w - 0.6, 0.7, d - 0.6, col('#2c7a78'), { e: 0.55, ec: col('#40c0b0') }); bb(cx, y, cz, w - 0.5, 0.25, d - 0.5, P.palRedD, { e: 0.4, ec: redL }); y += 0.7;
    }
    const top = hipRoof(cx, y, cz, w + 1.6, d + 1.6, o.n || Math.ceil((d + 1.6) / 1.0), RG, { lh, step: 0.5, tile: 0.5, finial: true, ridge: col('#ffcf5a'), up: 0.4, cs: 0.7, ...roofO });
    return top;
  }
  // red wall with golden tile cap
  function wall(x0, z0, x1, z1, h = 2.4) { const w = Math.abs(x1 - x0) + 1, d = Math.abs(z1 - z0) + 1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; bb(cx, PG, cz, w, h, d, red, { e: 0.22, ec: redL }); bb(cx, PG + h, cz, w + 0.4, 0.3, d + 0.4, RG, { m: M.TILE, p1: w > d ? 0.5 : -0.5, p2: 0.3, ...roofO }); bb(cx, PG + h + 0.3, cz, w > d ? w + 0.4 : 0.5, 0.22, w > d ? 0.5 : d + 0.4, RG, roofO); }
  const WX0 = -23, WX1 = 5, WZ0 = -27, WZ1 = 2;
  wall(WX0, WZ0, WX1, WZ0); wall(WX0, WZ0, WX0, WZ1); wall(WX1, WZ0, WX1, WZ1); wall(WX0, WZ1, -17, WZ1); wall(-1, WZ1, WX1, WZ1);
  // floodlights washing the red walls
  for (let x = WX0; x <= WX1; x += 3.5) { light(x, PG + 0.6, WZ1 + 1.6, flood, 1.5, 6.5); light(x, PG + 0.6, WZ0 - 1.4, flood, 1.0, 6); }
  for (let z = WZ0; z <= WZ1; z += 3.5) { light(WX0 - 1.5, PG + 0.6, z, flood, 1.4, 6.5); light(WX1 + 1.5, PG + 0.6, z, flood, 1.4, 6.5); }

  // ── Meridian Gate: U-shaped red base with projecting wings, main pavilion + four corner pavilions
  setOrigin(0, 0, -6.5);
  { const gx = -9, bh = 3.6, by = PG;
    bb(gx, by, 0.2, 14.4, bh, 4.0, red, { e: 0.28, ec: redL });                                   // central block
    for (const s of [-1, 1]) { bb(gx + s * 5.6, by, 3.9, 3.2, bh, 3.6, red, { e: 0.28, ec: redL }); }   // wings projecting forward
    for (const [dx, wv] of [[0, 1.5], [-3.0, 1.1], [3.0, 1.1]]) { bc(gx + dx, by + 1.1, 2.23, wv, 2.2, 0.12, col('#1a0c0c'), { e: 0.9, ec: col('#ff8a3a'), m: M.PLAIN }); bc(gx + dx, by + 2.35, 2.23, wv * 0.6, 0.3, 0.12, col('#1a0c0c'), { e: 0.9, ec: col('#ff8a3a'), m: M.PLAIN }); glow(gx + dx, by + 1.0, 2.6, col('#ff9a40'), 3.2, 0.5); }
    // white marble balustrade around the top edge
    const rail = (x, z, w, d) => bb(x, by + bh, z, w, 0.4, d, P.marble, { e: 0.22, ec: P.warmW });
    rail(gx, 2.1, 8.2, 0.22); rail(gx, -1.7, 14.4, 0.22); for (const s of [-1, 1]) { rail(gx + s * 5.6, 5.6, 3.2, 0.22); rail(gx + s * 7.1, 2.0, 0.22, 7.4); rail(gx + s * 4.1, 3.9, 0.22, 3.4); }
    hall(gx, by + bh, 0.1, 9.0, 2.6, { hw: 1.7, cols: 8 });
    for (const [dx, dz] of [[-5.6, 4.4], [5.6, 4.4], [-5.6, 0.4], [5.6, 0.4]]) { bb(gx + dx, by + bh, dz, 1.9, 1.3, 1.9, P.palRedD, { e: 0.5, ec: col('#ff5a2a') }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) bb(gx + dx + sx * 0.85, by + bh, dz + sz * 0.85, 0.3, 1.3, 0.3, P.column, { e: 0.5, ec: redL });
      bb(gx + dx, by + bh + 1.3, dz, 3.0, 0.35, 3.0, RG, { m: M.TILE, p1: 0.5, p2: 0.3, ...roofO }); bb(gx + dx, by + bh + 1.65, dz, 1.7, 0.45, 1.7, col('#2c7a78'), { e: 0.5, ec: col('#40c0b0') }); pyramid(gx + dx, by + bh + 2.1, dz, 2.8, 4, 0.35, RG, { m: M.TILE, p1: 0.5, p2: 0.3, ...roofO }); bb(gx + dx, by + bh + 3.5, dz, 0.3, 0.4, 0.3, col('#ffd060'), { e: 1.6, ec: gold }); }
    // red lanterns hung along the gate
    for (let x = gx - 3.6; x <= gx + 3.61; x += 0.9) lantern(x, by + bh - 0.55, 2.55, 0.42);
    for (const s of [-1, 1]) { for (let z = 2.6; z <= 5.3; z += 0.9) lantern(gx + s * 3.75, by + bh - 0.55, z, 0.42); for (let x = -1.2; x <= 1.21; x += 0.8) lantern(gx + s * 5.6 + x, by + bh - 0.55, 5.95, 0.42); lantern(gx + s * 1.9, by + 1.6, 2.6, 0.6, 1, true); }
    for (let x = gx - 6; x <= gx + 6; x += 3) light(x, by + 2.2, 4.2, redL, 1.5, 6.5);
    light(gx, by + 0.8, 4.6, flood, 2.2, 9); light(gx - 5.6, by + 0.8, 7.0, flood, 1.6, 7); light(gx + 5.6, by + 0.8, 7.0, flood, 1.6, 7); light(gx, by + bh + 2.4, 2.4, gold, 2.0, 8); light(gx, by + bh + 1.0, -2.6, gold, 1.4, 7);
  }
  setOrigin(0, 0, -3);
  // marble bridge over the moat + balustrades
  { for (let z = 3.9; z < 12.1; z += 1) { const a = 0.55 * (1 - Math.pow((z + 0.5 - 8) / 4.3, 2)); bm(-11, PG - 0.4, z, 4, 0.5 + a, 1, P.marble, { e: 0.12, ec: P.warmW }); for (const x of [-11.15, -7.05]) bm(x, PG + 0.1 + a, z, 0.2, 0.5, 1, P.marble, { e: 0.22, ec: P.warmW }); if ((Math.round(z) & 1) === 0) for (const x of [-11.2, -7.1]) bm(x, PG + 0.1 + a, z + 0.35, 0.3, 0.8, 0.3, P.marbleD, { e: 0.22, ec: P.warmW }); }
    light(-9, PG + 1.2, 6, P.warmW, 1.2, 6); light(-9, PG + 1.2, 10, P.warmW, 1.2, 6); }
  // moat balustrade lamps
  for (let x = -26; x <= 9; x += 5) { if (Math.abs(x + 9.5) > 3) lampPost(x + 0.5, PG, 12.6, 1.5, P.warm, 0.7); }
  // ── Gate of Supreme Harmony + inner courts
  { bb(-9, PG, -9.3, 12, 0.5, 3.4, P.marble, { e: 0.14, ec: P.warmW }); hall(-9, PG + 0.5, -9.3, 9.5, 2.2, { hw: 1.8, double: false, cols: 8 }); wall(WX0, -9.3, -16, -9.3, 2.0); wall(-2, -9.3, WX1, -9.3, 2.0);
    for (const s of [-1, 1]) light(-9 + s * 4, PG + 1.2, -7.0, flood, 1.5, 7); light(-9, PG + 3.6, -7.2, gold, 1.6, 7);
    for (const sx of [-20.6, 2.6]) { const cz = -13.4; bb(sx, PG, cz, 3.0, 0.4, 6.4, P.marble, { e: 0.12, ec: P.warmW }); bb(sx, PG + 0.4, cz, 2.2, 1.6, 5.6, P.palRedD, { e: 0.5, ec: col('#ff5a2a') }); bb(sx, PG + 2.0, cz, 2.4, 0.25, 5.8, col('#2c7a78'), { e: 0.5, ec: col('#40c0b0') });
      for (let i = 0; i < 4; i++) bb(sx, PG + 2.25 + i * 0.35, cz, 3.6 - i * 0.9, 0.35, 6.8 - i * 0.3, RG, { m: M.TILE, p1: -0.5, p2: 0.3, ...roofO }); for (let z = -16; z <= -10.5; z += 2.7) light(sx + (sx < -9 ? 2.2 : -2.2), PG + 0.8, z, flood, 1.3, 6); }
  }
  // ── Hall of Supreme Harmony on its three-tier white marble platform
  { const hx = -9, hz = -21; let y = PG; const tiers = [[19, 10.6], [17, 9.2], [15, 7.8]];
    tiers.forEach(([w, d], i) => { bb(hx, y, hz, w, 0.7, d, P.marble, { e: 0.2, ec: P.warmW });
      for (let x = hx - w / 2 + 0.2; x <= hx + w / 2 - 0.19; x += 0.8) for (const s of [-1, 1]) { if (s > 0 && Math.abs(x - hx) < 2.2) continue; bb(x, y + 0.7, hz + s * (d / 2 - 0.15), 0.22, 0.42, 0.22, P.marble, { e: 0.3, ec: P.warmW }); }
      for (const s of [-1, 1]) { bb(hx + s * (w / 2 - 0.15), y + 0.7, hz, 0.2, 0.3, d, P.marbleD, { e: 0.25, ec: P.warmW }); bb(hx + s * (w / 4 + 1.2), y + 0.7, hz + d / 2 - 0.15, w / 2 - 2.6, 0.3, 0.2, P.marbleD, { e: 0.25, ec: P.warmW }); }
      // stairs + carved imperial ramp
      for (let k = 0; k < 3; k++) { bb(hx, y + k * 0.233, hz + d / 2 + 0.9 - k * 0.3 + 0.8 * (2 - i) * 0.0, 4.2, 0.24, 0.32, P.marbleD, { e: 0.2, ec: P.warmW }); } bb(hx, y + 0.1, hz + d / 2 + 0.45, 1.2, 0.5, 1.0, P.marble, { e: 0.35, ec: P.warmW });
      for (const s of [-1, 1]) light(hx + s * (w / 2 - 3), y + 1.0, hz + d / 2 + 1.0, P.warmW, 1.2, 6.5);
      y += 0.7; });
    const top = hall(hx, y, hz, 11.6, 5.0, { hw: 2.4, cols: 10, lh: 0.42 });
    for (const s of [-1, 0, 1]) { light(hx + s * 4.6, y + 1.0, hz + 4.4, flood, 2.2, 8); light(hx + s * 4.6, y + 3.6, hz + 4.6, gold, 1.5, 7); light(hx + s * 4.6, y + 1.0, hz - 4.2, flood, 1.2, 7); }
    light(hx, top + 1.0, hz, gold, 1.8, 8); light(hx - 8, y + 2.5, hz, gold, 1.4, 7); light(hx + 8, y + 2.5, hz, gold, 1.4, 7);
    // bronze incense burners + lamps in the great court
    for (const s of [-1, 1]) { bb(hx + s * 4.2, PG, hz + 6.9, 0.5, 0.9, 0.5, col('#6a5a3a'), { e: 0.4, ec: gold }); lampPost(hx + s * 6.6, PG, -13.2, 1.4, P.warm, 0.7); }
  }
  // ── corner towers: multi-eaved, cross-gabled, at the edge of the moat
  for (const [cx, cz] of [[WX0, WZ1], [WX1, WZ1], [WX0, WZ0], [WX1, WZ0]]) {
    const y = PG; bb(cx, y, cz, 3.6, 2.6, 3.6, col('#8a8a94'), { m: M.BRICK, p1: 0.3, p2: 0.4 }); bb(cx, y + 2.6, cz, 4.0, 0.3, 4.0, P.marble, { e: 0.25, ec: P.warmW });
    bb(cx, y + 2.9, cz, 2.4, 1.4, 2.4, P.palRedD, { e: 0.6, ec: col('#ff5a2a') }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) bb(cx + sx * 1.15, y + 2.9, cz + sz * 1.15, 0.3, 1.4, 0.3, P.column, { e: 0.6, ec: redL });
    for (const [dx, dz, w, d] of [[0, 1.5, 1.4, 0.8], [0, -1.5, 1.4, 0.8], [1.5, 0, 0.8, 1.4], [-1.5, 0, 0.8, 1.4]]) bb(cx + dx, y + 2.9, cz + dz, w, 1.2, d, P.palRedD, { e: 0.6, ec: col('#ff5a2a') });
    let yy = y + 4.3; bb(cx, yy, cz, 4.6, 0.3, 4.6, RG, { m: M.TILE, p1: 0.5, p2: 0.3, ...roofO }); bb(cx, yy + 0.3, cz, 3.6, 0.3, 3.6, RG, { m: M.TILE, p1: 0.5, p2: 0.3, ...roofO });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bb(cx + sx * 2.2, yy + 0.2, cz + sz * 2.2, 0.5, 0.4, 0.5, RG, roofO);
    yy += 0.6; bb(cx, yy, cz, 2.0, 0.6, 2.0, col('#2c7a78'), { e: 0.5, ec: col('#40c0b0') }); yy += 0.6;
    bb(cx, yy, cz, 4.0, 0.3, 1.5, RG, { m: M.TILE, p1: 0.5, p2: 0.3, ...roofO }); bb(cx, yy, cz, 1.5, 0.3, 4.0, RG, { m: M.TILE, p1: -0.5, p2: 0.3, ...roofO }); bb(cx, yy + 0.3, cz, 3.2, 0.3, 0.9, RG, roofO); bb(cx, yy + 0.3, cz, 0.9, 0.3, 3.2, RG, roofO); bb(cx, yy, cz, 2.6, 0.3, 2.6, RG, { m: M.TILE, p1: 0.5, p2: 0.3, ...roofO });
    yy += 0.6; bb(cx, yy, cz, 1.3, 0.5, 1.3, col('#2c7a78'), { e: 0.5, ec: col('#40c0b0') }); yy += 0.5; pyramid(cx, yy, cz, 2.6, 4, 0.32, RG, { m: M.TILE, p1: 0.5, p2: 0.3, ...roofO }); bb(cx, yy + 1.28, cz, 0.34, 0.5, 0.34, col('#ffd060'), { e: 2.0, ec: gold });
    const ox = cx < -9 ? -1 : 1, oz = cz > -12 ? 1 : -1; light(cx + ox * 2.6, y + 1.0, cz + oz * 2.6, flood, 2.4, 8); light(cx + ox * 2.2, y + 4.6, cz + oz * 2.2, gold, 1.8, 7); light(cx, y + 6.4, cz, gold, 1.2, 5); glow(cx, y + 5, cz, gold, 7, 0.22);
  }
  // court trees / pines inside the forecourt and along the moat
  for (const [x, z] of [[-20.5, -5.5], [-18.3, -6.2], [0.3, -5.6], [2.5, -6.2]]) pine(x, PG, z, 0.8, col('#2f5e46'));
  setOrigin();
})();

(function lanternStreet() {
  setOrigin(0, 0, 1);
  const Y = PG, awn = ['#e03a2e', '#f0b02a', '#2f7fe0', '#2fae6a', '#e85a9a', '#f07a22', '#7a4fd8'].map(col);
  function stall(x, z, face) {       // face: +1 opens toward +z, -1 toward -z
    const c = pick(awn), c2 = pick([P.white, col('#ffe9b0'), c]);
    bb(x, Y, z, 1.9, 0.7, 0.9, P.wood); bb(x, Y + 0.7, z, 2.0, 0.08, 1.0, P.woodD);
    for (const sx of [-0.9, 0.9]) for (const sz of [-0.5, 0.5]) bb(x + sx, Y, z + sz, 0.12, 2.0, 0.12, P.woodD);
    for (let i = 0; i < 5; i++) bb(x - 0.96 + i * 0.48, Y + 2.0, z + face * 0.25, 0.48, 0.14, 1.7, i % 2 ? c : c2, { e: 0.22, ec: i % 2 ? c : c2 });
    bb(x, Y + 2.14, z - face * 0.3, 2.4, 0.14, 0.9, c, { e: 0.3, ec: c });
    for (let i = 0; i < 4; i++) bb(x - 0.7 + i * 0.45, Y + 0.78, z + rr(-0.2, 0.2), 0.28, 0.16, 0.28, pick([col('#e8c070'), col('#d04a2a'), col('#f0e8d8'), col('#7ab04a'), col('#e89a3a')]), { e: 0.25 });
    bb(x, Y + 1.72, z, 0.3, 0.22, 0.3, P.warmW, { e: 3.0, ec: P.warm }); light(x, Y + 1.3, z + face * 0.9, P.warm, 1.0, 5); glow(x, Y + 1.7, z, P.warm, 2.2, 0.35);
    for (const sx of [-0.7, 0.7]) lantern(x + sx, Y + 1.72, z + face * 1.05, 0.34);
    // abstract neon sign bars (no lettering)
    if (rnd() < 0.7) { const nc = pick(NEON); for (let i = 0; i < 3; i++) bb(x - 0.6 + i * 0.6, Y + 2.34, z - face * 0.3, 0.4, rr(0.25, 0.55), 0.1, nc, { e: 2.4, ec: nc }); light(x, Y + 2.6, z, nc, 0.9, 4.5); }
    const kind = rnd();
    if (kind < 0.45) for (let i = 0; i < 5; i++) particle(x + rr(-0.5, 0.5), Y + 0.9, z + rr(-0.2, 0.2), 0, rr(0.5, 0.9), 0, col('#ffe6c8'), rr(1.2, 1.9), pick([2, 3, 4]), 0.20, 0.35, 2.2);
    else if (kind < 0.75) { for (let i = 0; i < 5; i++) particle(x + rr(-0.5, 0.5), Y + 0.9, z, rr(0.05, 0.25), rr(0.6, 1.0), 0, col('#b8a8a0'), rr(1.3, 2.2), pick([3, 4]), 0.15, 0.4, 2.6); for (let i = 0; i < 3; i++) particle(x + rr(-0.4, 0.4), Y + 0.85, z, 0, rr(0.8, 1.4), 0, col('#ff7a20'), 0.35, pick([1, 1.5, 2]), 0.9, 0.3, 0.2); bb(x, Y + 0.78, z, 1.2, 0.1, 0.4, col('#40201a'), { e: 1.6, ec: col('#ff5a1a') }); }
    STALLS.push([x, z + 1, face]);
  }
  for (let x = -25.5; x <= 9.6; x += 2.9) { if (Math.abs(x + 9) > 2.2) stall(x + rr(-0.15, 0.15), 13.4, 1); stall(x + 1.2 + rr(-0.15, 0.15), 17.0, -1); }
  // lantern strings across and along the street
  for (let x = -26.5; x <= 10.6; x += 2.4) { bb(x, Y, 14.35, 0.14, 3.1, 0.14, P.woodD); bb(x, Y, 16.15, 0.14, 3.1, 0.14, P.woodD); bc(x, Y + 3.05, 15.25, 0.06, 0.06, 1.9, P.black); for (const z of [14.75, 15.25, 15.75]) lantern(x, Y + 2.72, z, 0.36); }
  for (let x = -26; x <= 10; x += 1.2) { lantern(x, Y + 3.25, 14.35, 0.3); lantern(x + 0.6, Y + 3.25, 16.15, 0.3); }
  for (let x = -26; x <= 10; x += 3.2) { light(x, Y + 2.4, 15.25, col('#ff4a22'), 1.5, 5.5); }
  // pailou archways at both ends of the street
  for (const x of [-27.6, 11.0]) { for (const z of [13.6, 15.25, 16.9]) bb(x, Y, z, 0.4, 3.6, 0.4, P.column, { e: 0.5, ec: col('#ff4a22') }); bb(x, Y + 3.2, 15.25, 0.5, 0.5, 4.2, col('#2c6fb0'), { e: 0.7, ec: col('#4a9aff') }); bb(x, Y + 3.7, 15.25, 0.9, 0.3, 4.8, P.jade, { m: M.TILE, p1: 0.4, p2: 0.3, e: 0.3, ec: col('#40e0a0') }); bb(x, Y + 4.0, 15.25, 0.5, 0.5, 2.2, col('#2c6fb0'), { e: 0.7, ec: col('#4a9aff') }); bb(x, Y + 4.5, 15.25, 0.9, 0.3, 2.8, P.jade, { m: M.TILE, p1: 0.4, p2: 0.3, e: 0.3, ec: col('#40e0a0') });
    bc(x, Y + 3.45, 15.25, 0.56, 0.36, 1.2, P.gold, { e: 1.6, ec: P.gold }); for (const z of [14.4, 16.1]) lantern(x, Y + 2.7, z, 0.5, 1, true); light(x, Y + 2.0, 15.25, col('#ff5a2a'), 1.8, 6); }
  // two-storey teahouses at the street ends, lantern rows under the eaves
  for (const [x, z, w, d] of [[-27.4, 10.6, 2.6, 3.4], [10.6, 10.6, 2.4, 3.4]]) {
    bb(x, Y, z, w, 1.9, d, col('#5a3a26'), { e: 1.5, ec: P.warm, m: M.WIN, p1: 0.6, p2: 0.85 }); bb(x, Y + 1.9, z, w + 1.2, 0.3, d + 1.2, col('#4a5262'), { m: M.TILE, p1: 0.4, p2: 0.3 }); bb(x, Y + 2.2, z, w - 0.3, 1.6, d - 0.3, col('#5a3a26'), { e: 1.5, ec: P.warm, m: M.WIN, p1: 0.55, p2: 0.85 }); hipRoof(x, Y + 3.8, z, w + 1.4, d + 1.4, 3, col('#4a5262'), { lh: 0.35, step: 0.5, tile: 0.4 });
    for (let k = -1; k <= 1; k++) { lantern(x + (x < 0 ? w / 2 + 0.5 : -w / 2 - 0.5), Y + 1.6, z + k * 1.2, 0.36); lantern(x + k * 0.9, Y + 1.6, z + d / 2 + 0.5, 0.36); } light(x, Y + 1.4, z + d / 2 + 1.5, col('#ff6a30'), 1.6, 6);
  }
  // plaza lamps
  setOrigin();
})();

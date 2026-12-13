// ───────────────────────── Great Wall (Simatai night tour) ─────────────────────────
const WALL_TOP = [];                             // walkway centreline [x, y, z] every 0.5 units (used by lantern walkers)
(function greatWall() {
  const n = RIDGE.length, base = new Float32Array(n), low = new Float32Array(n);
  for (let i = 0; i < n; i++) { const s = RIDGE[i]; let mx = -999, mn = 999; for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const g = gy(s[0] + dx, s[2] + dz); if (g > -900) { mx = Math.max(mx, g); mn = Math.min(mn, g); } } base[i] = mx < -900 ? s[1] : mx; low[i] = mn > 900 ? s[1] - 2 : mn; }
  const top = new Float32Array(n);
  for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let k = -5; k <= 5; k++) { const j = clamp(i + k, 0, n - 1); a += base[j]; c++; } top[i] = Math.max(base[i] + 1.2, Math.round((a / c + 1.9) * 4) / 4); }
  for (let i = 1; i < n - 1; i++) top[i] = Math.max(top[i], Math.min(top[i - 1], top[i + 1]) - 0.0);
  const warm = col('#ffb04a');
  const towers = [{ f: 0.085, w: 5.6, h: 6.4, big: true }, { f: 0.375, w: 5.0, h: 6.0, hut: true }, { f: 0.63, w: 4.2, h: 4.8 }, { f: 0.875, w: 3.6, h: 4.2, hut: true }];
  for (const t of towers) { t.i = Math.round(t.f * (n - 1)); t.x = Math.round(RIDGE[t.i][0]) + 0.5; t.z = Math.round(RIDGE[t.i][2]) + 0.5; t.y = Math.round(top[t.i]) - 0.5; }
  for (let i = 0; i < n; i++) {
    const s = RIDGE[i], a = RIDGE[Math.max(0, i - 1)], b = RIDGE[Math.min(n - 1, i + 1)], hd = Math.atan2(b[0] - a[0], b[2] - a[2]), y = top[i];
    WALL_TOP.push([s[0], y, s[2]]);
    if (towers.some(t => Math.abs(s[0] - t.x) < t.w / 2 - 0.3 && Math.abs(s[2] - t.z) < t.w / 2 - 0.3)) continue;
    const ry = hd, cx = Math.cos(hd), sx = Math.sin(hd), y0 = Math.min(low[i], y - 2) - 0.5;
    bc(s[0], (y0 + y) / 2, s[2], 2.3, y - y0, 0.62, P.wallGrey, { ry, m: M.BRICK, p1: 0.3, p2: 0.4 });                         // wall body, stone courses
    bc(s[0], y + 0.04, s[2], 1.7, 0.1, 0.62, col('#b9a37c'), { ry, e: 0.42, ec: warm, m: M.PLAIN });                          // lamp-lit walkway
    for (const sd of [-1, 1]) { const px = s[0] + cx * 1.0 * sd, pz = s[2] - sx * 1.0 * sd, merlon = (i % 4) < 2;
      bc(px, y + 0.4, pz, 0.34, 0.8, 0.62, P.wallGreyD, { ry, m: M.BRICK, p1: 0.2, p2: 0.4 });
      if (merlon) bc(px, y + 1.02, pz, 0.34, 0.45, 0.62, P.wallGrey, { ry, m: M.BRICK, p1: 0.2, p2: 0.4 }); }
    if (i % 7 === 3) { const sd = (i % 14 === 3) ? 1 : -1, px = s[0] + cx * 0.72 * sd, pz = s[2] - sx * 0.72 * sd; bc(px, y + 0.3, pz, 0.26, 0.42, 0.26, warm, { e: 3.4, ec: warm }); light(px, y + 1.0, pz, warm, 1.25, 6.5); glow(px, y + 0.45, pz, warm, 2.6, 0.6, rnd()); }
    if (i % 9 === 0) for (const sd of [-1, 1]) light(s[0] + cx * 2.6 * sd, y - 1.2, s[2] - sx * 2.6 * sd, warm, 0.55, 5.5);   // spill on the outer faces / slope
  }
  // watchtowers – glowing from inside through arched windows
  for (const t of towers) {
    const { x, z, w, h } = t, y = t.y - 1.5, brick = col('#8d8f97'), brickL = col('#a3a5ac');
    bb(x, y - 3, z, w + 0.5, 3.6, w + 0.5, P.wallGreyD, { m: M.BRICK, p1: 0.4, p2: 0.4 });                                    // battered stone base
    bb(x, y + 0.6, z, w, h, w, brick, { m: M.BRICK, p1: t.big ? 0.22 : 0.26, p2: 0.42 });
    bb(x, y + 0.6 + h, z, w + 0.5, 0.35, w + 0.5, brickL, { m: M.BRICK, p1: 0.18, p2: 0.4 });
    const nwin = t.big ? 3 : (w > 4.5 ? 3 : 2), wy0 = y + 0.6 + h * 0.48, ww = t.big ? 0.72 : 0.6, wh = t.big ? 1.25 : 1.0;
    for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 0; k < nwin; k++) {
      const o = (k - (nwin - 1) / 2) * (w / (nwin + 0.4)), px = x + fx * (w / 2 + 0.01) + (fx ? 0 : o), pz = z + fz * (w / 2 + 0.01) + (fz ? 0 : o);
      const sw = fx ? 0.12 : ww, sd = fx ? ww : 0.12;
      bc(px, wy0 + wh / 2, pz, sw, wh, sd, warm, { e: 3.6, ec: col('#ffa23a'), m: M.PLAIN });                                 // lit opening
      bc(px, wy0 + wh + 0.14, pz, fx ? 0.12 : ww * 0.62, 0.28, fx ? ww * 0.62 : 0.12, warm, { e: 3.6, ec: col('#ffa23a'), m: M.PLAIN });   // arch crown
      if (t.big) { // brick arch surround + sill
        bc(px + fx * 0.05, wy0 + wh + 0.36, pz + fz * 0.05, fx ? 0.16 : ww + 0.5, 0.2, fx ? ww + 0.5 : 0.16, brickL, { m: M.BRICK, p1: 0.1, p2: 0.5 });
        for (const e of [-1, 1]) bc(px + fx * 0.05 + (fx ? 0 : e * (ww / 2 + 0.14)), wy0 + wh / 2 + 0.1, pz + fz * 0.05 + (fz ? 0 : e * (ww / 2 + 0.14)), fx ? 0.16 : 0.2, wh + 0.3, fx ? 0.2 : 0.16, brickL, { m: M.BRICK, p1: 0.1, p2: 0.5 });
        bc(px + fx * 0.08, wy0 - 0.1, pz + fz * 0.08, fx ? 0.2 : ww + 0.6, 0.16, fx ? ww + 0.6 : 0.2, brickL);
      }
      glow(px + fx * 0.3, wy0 + wh / 2, pz + fz * 0.3, col('#ff9a30'), t.big ? 3.4 : 2.8, 0.55, rnd());
    }
    // doorway on the wall axis + battlements
    const ty = y + 0.6 + h + 0.35, m = Math.round(w / 0.9);
    for (let k = 0; k <= m; k++) { const o = -w / 2 - 0.1 + k * (w + 0.2) / m; if (k % 2 === 0 || k === m) for (const sgn of [-1, 1]) { bc(x + o, ty + 0.45, z + sgn * (w / 2 + 0.1), 0.6, 0.9, 0.35, brick, { m: M.BRICK, p1: 0.18, p2: 0.4 }); bc(x + sgn * (w / 2 + 0.1), ty + 0.45, z + o, 0.35, 0.9, 0.6, brick, { m: M.BRICK, p1: 0.18, p2: 0.4 }); } }
    for (const sgn of [-1, 1]) { bc(x, ty + 0.2, z + sgn * (w / 2 + 0.1), w + 0.5, 0.4, 0.35, brick, { m: M.BRICK, p1: 0.18, p2: 0.4 }); bc(x + sgn * (w / 2 + 0.1), ty + 0.2, z, 0.35, 0.4, w + 0.5, brick, { m: M.BRICK, p1: 0.18, p2: 0.4 }); }
    if (t.hut) { bb(x, ty, z, w * 0.5, 1.2, w * 0.42, col('#7b6a5a'), { e: 1.6, ec: warm, m: M.WIN, p1: 0.6, p2: 0.9 }); hipRoof(x, ty + 1.2, z, w * 0.5 + 1.0, w * 0.42 + 0.9, 3, col('#59606e'), { lh: 0.32, step: 0.38 }); }
    else { bb(x, ty, z, 0.2, 1.8, 0.2, P.woodD); bc(x + 0.5, ty + 1.5, z, 0.8, 0.5, 0.08, col('#e02418'), { e: 0.8, ec: col('#ff2a18') }); }
    light(x, y + 0.6 + h * 0.6, z, col('#ff9a30'), 3.4, w + 6); light(x, ty + 1.2, z, warm, 1.6, 6);
    for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) light(x + fx * (w / 2 + 1.5), y + 0.2, z + fz * (w / 2 + 1.5), warm, 1.5, 6.5);   // floodlit masonry
  }
  // pines and scrub on the slopes, a few rocks
  for (let i = 0; i < 520; i++) {
    const x = rr(-64, 12), z = rr(-50, 14); if (!isLand(x, z)) continue; const k = ci(x, z); if (MAT[k] !== T.ROCK && !(MAT[k] === T.GRASS && TOP[k] > 10)) continue;
    if (distPoly(x, z, RIDGE.map(p => [p[0], p[2]]))[0] < 2.6) continue;
    const y = TOP[k]; if (rnd() < 0.72) pine(Math.floor(x) + 0.5, y, Math.floor(z) + 0.5, rr(0.7, 1.25), mixc(P.grassD, col('#2f5e52'), rnd())); else bb(Math.floor(x) + 0.5, y, Math.floor(z) + 0.5, rr(0.6, 1.3), rr(0.4, 0.9), rr(0.6, 1.3), jit(P.stone, 0.15));
  }
})();

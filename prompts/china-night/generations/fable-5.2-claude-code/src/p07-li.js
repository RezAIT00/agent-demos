// ───────────────────────── Li River valley: karst, pagodas, bridge, farms, bamboo, rail line, waterfalls ─────────────────────────
const TRACK = [];                                // closed train centreline [x,y,z], even spacing
const RAIL_Y = 6.3;
(function liValley() {
  // karst peaks: gentle coloured uplights (the way Guilin lights its hills), shrubs on the ledges
  const soft = ['#2fe0b0', '#4a86ff', '#a060ff', '#ffb040', '#ff58b8', '#5cf07a', '#38c8ff'].map(col);
  KARST.forEach((k, i) => {
    const [x, z, h, r] = k, base = gy(x + r + 1.5, z) > 5 ? 6 : 3, c = soft[i % soft.length], c2 = soft[(i + 3) % soft.length];
    for (let a = 0; a < 3; a++) { const an = a * TAU / 3 + i, lx = x + Math.cos(an) * (r * 0.9 + 0.6), lz = z + Math.sin(an) * (r * 0.9 + 0.6); light(lx, base + 1.2 + h * 0.18, lz, a === 1 ? c2 : c, 1.7, r + 6.5 + h * 0.25); }
    light(x, base + h * 0.75, z + r * 0.9, c, 1.1, r + 5); light(x, base + h + 1.5, z, c2, 0.9, r + 4);
    for (let j = 0; j < 5 + h * 0.4; j++) { const tx = x + rr(-r, r) * 0.8, tz = z + rr(-r, r) * 0.8, ty = gy(tx, tz); if (ty > base + 2 && MAT[ci(tx, tz)] === T.KARST) bb(Math.floor(tx) + 0.5, ty, Math.floor(tz) + 0.5, rr(0.7, 1.3), rr(0.5, 1.1), rr(0.7, 1.3), jit(P.karstG, 0.25)); }
  });
  // thin mist low between the peaks (big soft looping sprites)
  for (let i = 0; i < 150; i++) { const x = rr(-58, 62), z = rr(20, 46); if (!isLand(x, z)) continue; const y = gy(x, z); if (y > 7) continue; particle(x, Math.max(y, WL) + rr(0.6, 2.4), z, rr(0.15, 0.5) * (rnd() < 0.5 ? 1 : -1), 0.02, rr(-0.08, 0.08), col('#a8c4ff'), rr(8, 15), pick([6, 12, 12]), 0.035, 1.2, 0.6); }
  for (let i = 0; i < 40; i++) { const x = rr(34, 64), z = rr(-2, 14); if (!isLand(x, z)) continue; particle(x, 7 + rr(0, 2.5), z, rr(-0.4, 0.4), 0.02, 0, col('#b0b8ff'), rr(8, 13), 12, 0.03, 1.2, 0.6); }

  // ── Sun (9-storey, gold) and Moon (7-storey, silver) pagodas standing in the lake
  function pagoda(x, z, n, sh, w0, w1, body, em, eave, spireC, lightC) {
    let y = WL - 0.3; disc(x, y - 1.2, z, w0 * 0.95, 1.9, 0.5, P.stoneL, { e: 0.3, ec: lightC }); y += 0.7;
    for (let i = 0; i < n; i++) { const w = w0 - (w0 - w1) * i / (n - 1);
      bb(x, y, z, w, sh * 0.72, w, body, { e: 0.9, ec: em, m: M.WIN, p1: 0.34, p2: 0.92 }); bb(x, y, z, w * 0.74, sh * 0.72, w * 0.74, body, { ry: Math.PI / 4, e: 0.9, ec: em, m: M.WIN, p1: 0.34, p2: 0.92 });
      bb(x, y + sh * 0.72, z, w + 0.9, sh * 0.14, w + 0.9, eave, { e: 1.1, ec: em }); bb(x, y + sh * 0.72, z, (w + 0.9) * 0.74, sh * 0.14, (w + 0.9) * 0.74, eave, { ry: Math.PI / 4, e: 1.1, ec: em }); bb(x, y + sh * 0.86, z, w + 0.3, sh * 0.14, w + 0.3, eave, { e: 0.8, ec: em });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bb(x + sx * (w / 2 + 0.42), y + sh * 0.8, z + sz * (w / 2 + 0.42), 0.26, 0.26, 0.26, eave, { e: 1.8, ec: em });
      y += sh; }
    pyramid(x, y, z, w1 + 0.6, 4, 0.3, eave, { e: 1.6, ec: em }); bb(x, y + 1.2, z, 0.22, 1.5, 0.22, spireC, { e: 2.6, ec: em }); bb(x, y + 1.9, z, 0.5, 0.2, 0.5, spireC, { e: 2.6, ec: em }); glow(x, y + 2.7, z, lightC, 3, 0.7);
    for (let j = 0; j < 4; j++) { const a = j * TAU / 4 + 0.6; light(x + Math.cos(a) * (w0 + 1.2), WL + 1 + j * 2.2, z + Math.sin(a) * (w0 + 1.2), lightC, 2.0, 9); } light(x, y - 1, z + 2, lightC, 1.4, 8); glow(x, WL + n * sh * 0.5, z, lightC, 13, 0.20);
  }
  pagoda(34.2, 26.2, 9, 1.05, 2.9, 1.7, col('#a8782a'), col('#ffb428'), col('#d89a2c'), P.gold, col('#ffb030'));
  pagoda(41.6, 24.6, 7, 1.0, 2.6, 1.6, col('#9aa6c0'), col('#d6e6ff'), col('#c8d4ec'), P.silver, col('#bcd4ff'));
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, x = LAKE.x + Math.cos(a) * (LAKE.rx + 1.6), z = LAKE.z + Math.sin(a) * (LAKE.rz + 1.6); if (isLand(x, z) && gy(x, z) === 3 && !WLV[ci(x, z)]) { if (i % 3 === 0) lampPost(x, 3, z, 1.5, P.warm, 0.7); else roundTree(x, 3, z, rr(0.6, 0.9), i % 2 ? col('#3a7a4a') : col('#4a8a50')); } }

  // ── grey stone arch bridge over the Li
  { const bx = -17, zc = 35;
    for (let z = zc - 5.5; z < zc + 5.5; z += 0.5) { const d = z + 0.25 - zc, top = 3.1 + 2.5 * (1 - Math.pow(d / 5.6, 2)), u = Math.abs(d) < 3.5 ? WL + 0.1 + 2.3 * Math.sqrt(1 - Math.pow(d / 3.5, 2)) : 2;
      bm(bx - 1.3, u, z, 2.6, top - u, 0.5, P.wallGrey, { m: M.BRICK, p1: 0.28, p2: 0.4 }); for (const s of [-1.3, 1.05]) bm(bx + s, top, z, 0.25, 0.4, 0.5, P.wallGreyD, { m: M.BRICK, p1: 0.2, p2: 0.4 }); }
    for (const s of [-1, 1]) { lampPost(bx + 1.6, 3, zc + s * 6.2, 1.6, P.warm, 0.8); light(bx, WL + 0.6, zc + s * 2, P.warmW, 1.2, 6); } }

  // ── farmhouses: white-washed walls, grey tile roofs, lit windows
  function farmhouse(x, z, w, d, rot) { const y = gy(x, z); bb(x, y - 1.5, z, w + 0.4, 1.5, d + 0.4, P.stoneD); bb(x, y, z, w, 1.7, d, col('#d8d4c8'), { e: 1.7, ec: P.warm, m: M.WIN, p1: 0.7, p2: 0.7 });
    hipRoof(x, y + 1.7, z, w + 0.9, d + 0.9, 3, col('#4a505e'), { lh: 0.34, step: 0.45, tile: rot ? -0.4 : 0.4, upturn: false }); light(x, y + 1.0, z + d / 2 + 1.2, P.warm, 1.5, 6); light(x + w / 2 + 1, y + 1, z, P.warm, 1.0, 5); lantern(x + w / 2 - 0.3, y + 1.35, z + d / 2 + 0.3, 0.32); }
  for (const [x, z, w, d] of [[-57, 23, 3, 2.4], [-60, 12, 2.6, 2.4], [-55, 4, 3, 2.4], [-45, 28.5, 2.8, 2.2], [21, 37.5, 3, 2.4], [-6, 39.5, 2.8, 2.2], [47, 37, 2.6, 2.2]]) if (isLand(x, z)) farmhouse(x, z, w, d, false);
  // lamps along the rice terrace bunds
  for (let i = 0; i < 26; i++) { const x = rr(-63, -41), z = rr(-6, 33); if (!isLand(x, z)) continue; const k = ci(x, z); if (MAT[k] !== T.PADDY) continue; const y = TOP[k]; bb(Math.floor(x) + 0.5, y, Math.floor(z) + 0.5, 0.12, 0.8, 0.12, P.woodD); bb(Math.floor(x) + 0.5, y + 0.8, Math.floor(z) + 0.5, 0.26, 0.26, 0.26, P.warm, { e: 3, ec: P.warm }); light(x, y + 1.2, z, col('#ffc070'), 1.3, 6.5); glow(x, y + 0.9, z, P.warm, 2.2, 0.5); }

  // ── bamboo grove (the pandas live here – see the life section)
  for (let i = 0; i < 64; i++) { const x = rr(-27, -15.5), z = rr(24.6, 30.2); if (!isLand(x, z) || gy(x, z) !== 3 || WLV[ci(x, z)]) continue; if (Math.hypot(x + 19.2, z - 28.2) < 1.9 || Math.hypot(x + 23, z - 28.4) < 1.7) continue; bambooStalk(x, 3, z, ri(5, 9)); }
  lampPost(-21.2, 3, 30.0, 1.5, col('#ffd28a'), 0.9); light(-21, 5.5, 28.3, col('#9fffb0'), 1.3, 8); light(-19, 4.2, 29.4, P.warmW, 1.2, 5);

  // ── railway: ballast, sleepers, rails; stone viaduct over the upper Li; tunnel portals
  const raw = []; for (let x = -43; x <= 15; x += 0.5) raw.push([x, RAIL_Y, 21.5]);
  for (let a = 1; a < 32; a++) { const t = a / 32 * Math.PI; raw.push([15 + Math.sin(t) * 5, RAIL_Y, 16.5 + Math.cos(t) * 5]); }
  for (let x = 15; x >= -43; x -= 0.5) raw.push([x, RAIL_Y, 11.5]);
  for (let a = 1; a < 32; a++) { const t = a / 32 * Math.PI; raw.push([-43 - Math.sin(t) * 5, RAIL_Y, 16.5 - Math.cos(t) * 5]); }
  raw.push(raw[0].slice()); const tr = resample(raw, 0.5); tr.pop(); for (const p of tr) TRACK.push(p);
  for (let i = 0; i < TRACK.length; i++) { const p = TRACK[i], q = TRACK[(i + 1) % TRACK.length], hd = Math.atan2(q[0] - p[0], q[2] - p[2]); if (p[2] < 13.2 && p[0] > -40.5 && p[0] < 12.5) continue;
    const cx = Math.cos(hd), sx = Math.sin(hd); if (i % 2 === 0) bc(p[0], 6.1, p[2], 1.7, 0.14, 0.26, col('#4a4038'), { ry: hd }); for (const s of [-0.5, 0.5]) bc(p[0] + cx * s, 6.24, p[2] - sx * s, 0.12, 0.14, 0.56, P.steel, { ry: hd, e: 0.06, ec: P.silver }); }
  for (let x = -40; x < -29; x += 0.5) { const xc = [-38.2, -34.5, -30.8].reduce((b, c) => Math.abs(c - x - 0.25) < Math.abs(b - x - 0.25) ? c : b, 99), d = x + 0.25 - xc, u = Math.abs(d) < 1.5 ? 2.2 + 2.6 * Math.sqrt(1 - Math.pow(d / 1.5, 2)) : 0.6;
    bm(x, u, 20.2, 0.5, 6 - u, 2.6, P.wallGrey, { m: M.BRICK, p1: 0.3, p2: 0.4 }); for (const z of [20.05, 22.75]) bm(x, 6, z, 0.5, 0.45, 0.2, P.wallGreyD, { m: M.BRICK, p1: 0.2, p2: 0.4 }); }
  for (const xc of [-38.2, -34.5, -30.8]) { light(xc, 3.4, 23.4, P.warm, 1.6, 6); glow(xc, 3.2, 22.9, P.warm, 2.4, 0.5); bc(xc, 3.0, 22.95, 0.3, 0.3, 0.3, P.warm, { e: 3, ec: P.warm }); }
  // portals (east face of the palace terrace, west face of the mountain foot)
  for (const [px, dir] of [[12.02, 1], [-40.02, -1]]) { bc(px + dir * 0.06, 7.45, 11.5, 0.14, 2.5, 2.3, P.black, { m: M.PLAIN }); bc(px + dir * 0.25, 8.95, 11.5, 0.5, 0.5, 3.3, P.wallGrey, { m: M.BRICK, p1: 0.25, p2: 0.4 }); for (const s of [-1, 1]) bc(px + dir * 0.25, 7.45, 11.5 + s * 1.4, 0.5, 2.5, 0.5, P.wallGrey, { m: M.BRICK, p1: 0.25, p2: 0.4 });
    bc(px + dir * 0.55, 9.0, 11.5, 0.2, 0.25, 0.5, P.warm, { e: 3, ec: P.warm }); light(px + dir * 1.5, 8, 11.5, P.warm, 1.3, 5); }
  for (let x = -26; x <= 12; x += 6.3) { bb(x, 6, 23.3, 0.14, 2.3, 0.14, P.steel); bc(x, 8.3, 22.6, 0.1, 0.1, 1.5, P.steel); bc(x, 8.15, 22.0, 0.24, 0.2, 0.24, col('#dfe8ff'), { e: 2.6, ec: col('#cfe0ff') }); light(x, 8, 21.8, col('#cfe0ff'), 1.0, 5.5); }

  // ── waterfalls pouring off the rim (animated streaks) + spray
  function fallColumn(x, z, w, d, yTop, len, spray) {
    bm(x, yTop - len, z, w, len, d, col('#9cc4ee'), { e: 0.30, m: M.FALL });
    for (let i = 0; i < spray; i++) { particle(x + w / 2 + rr(-0.6, 0.6), yTop - rr(0.2, len), z + d / 2 + rr(-0.6, 0.6), rr(-0.3, 0.3), -rr(1.5, 4), rr(-0.3, 0.3), col('#bcd8ff'), rr(1.2, 3.2), pick([1.5, 2, 3]), 0.16, 0.7, 1.6); }
    particle(x + w / 2, yTop - len + 1, z + d / 2, 0, -0.6, 0, col('#a8c8ff'), rr(7, 12), pick([4, 6]), 0.06, 1.6, 1.2);
  }
  const lip = (x, z) => inGrid(x, z) && Math.abs(WLV[ci(x, z)] - WL) < 0.01, lipH = (x, z) => inGrid(x, z) && Math.abs(WLV[ci(x, z)] - WH) < 0.01;
  for (let x = 6; x < 22; x++) { let zz = -1; for (let z = GZ1 - 1; z > 30; z--) if (lip(x, z)) { zz = z; break; } if (zz > 0) { fallColumn(x, zz + 1, 1, 0.5, WL, 30 + ri(0, 6), 5); light(x + 0.5, WL - 4, zz + 2.5, col('#7ab0ff'), 0.9, 7); } }
  for (let z = 14; z < 30; z++) { let xx = -1; for (let x = GX1 - 1; x > 50; x--) if (lip(x, z)) { xx = x; break; } if (xx > 0) { fallColumn(xx + 1, z, 0.5, 1, WL, 28 + ri(0, 6), 5); light(xx + 2.5, WL - 4, z + 0.5, col('#7ab0ff'), 0.9, 7); } }
  for (let z = -24; z < -6; z++) { let xx = -1; for (let x = GX1 - 1; x > 50; x--) if (lipH(x, z)) { xx = x; break; } if (xx > 0) { fallColumn(xx + 1, z, 0.5, 1, WH, 34 + ri(0, 6), 5); light(xx + 2.5, WH - 4, z + 0.5, col('#9a8cff'), 0.9, 7); } }
  // source: a cave spring falling from the mountain foot into the upper Li
  for (let x = -36; x < -33; x++) fallColumn(x, 12.9, 1, 0.3, 9.5, 7.1, 2); light(-34.5, 6, 15, col('#8ab8ff'), 1.5, 7);
  for (let i = 0; i < 14; i++) particle(rr(-37.5, -31.5), WL + 0.3, rr(13.6, 15), rr(-0.2, 0.2), rr(0.5, 1.2), rr(0.1, 0.5), col('#cfe2ff'), rr(1.5, 3), pick([2, 3]), 0.14, 0.8, 2);

  // ── warm lamps where paths reach the rim
  for (const [sx, sz, dx, dz] of [[60, -6.5, 1, 0], [58, 17, 1, 0], [6, 40, 0, 1], [20.5, 40, 0, 1], [-17, 41, 0, 1], [-58, 12, -1, 0], [-56, 2, -1, 0.3], [16, -40, 0, -1], [60, -28, 1, 0], [-30, 40, -0.3, 1], [38, 40, 0.2, 1], [-58, 30, -1, 0.2], [-40, -40, -0.5, -1], [50, 30, 1, 0.6]]) {
    let x = sx, z = sz, lx = sx, lz = sz; for (let i = 0; i < 40; i++) { x += dx * 0.5; z += dz * 0.5; if (!isLand(x, z)) break; if (!WLV[ci(x, z)]) { lx = x; lz = z; } }
    const y = gy(lx, lz), fx = Math.floor(lx) + 0.5, fz = Math.floor(lz) + 0.5; bb(fx, y, fz, 0.9, 0.2, 0.9, P.stoneL); bb(fx, y + 0.2, fz, 0.18, 1.5, 0.18, P.woodD); bb(fx, y + 1.7, fz, 0.5, 0.12, 0.5, P.woodD); bb(fx, y + 1.25, fz, 0.42, 0.45, 0.42, P.warm, { e: 3.4, ec: col('#ffb24e') }); glow(fx, y + 1.5, fz, P.warm, 4, 0.6); light(fx, y + 1.6, fz, col('#ffb24e'), 2.2, 9); light(fx + dx * 1.2, y - 3, fz + dz * 1.2, col('#ffb24e'), 1.3, 8);
    for (let k = 1; k < 5; k++) { const qx = fx - dx * k * 1.0, qz = fz - dz * k * 1.0; if (isLand(qx, qz) && !WLV[ci(qx, qz)] && gy(qx, qz) === y) bb(Math.floor(qx) + 0.5, y, Math.floor(qz) + 0.5, 0.9, 0.06, 0.9, shade(P.stoneL, 0.9 + 0.1 * (k & 1))); }
  }
  // hanging lantern strings under the ledges light the strata
  for (let i = 0; i < 34; i++) { const a = i / 34 * TAU + 0.07, x = 2 + Math.cos(a) * 67 * 0.93, z = -1 + Math.sin(a) * 50 * 0.93; if (!isLand(x, z)) continue; let ex = x, ez = z; for (let s = 0; s < 30; s++) { const nx2 = ex + Math.cos(a) * 0.5, nz2 = ez + Math.sin(a) * 0.5; if (!isLand(nx2, nz2)) break; ex = nx2; ez = nz2; }
    const ox = ex + Math.cos(a) * 1.1, oz = ez + Math.sin(a) * 1.1, y = Math.min(gy(ex, ez), 9) - 1.5; if (WLV[ci(ex, ez)]) continue; const len = ri(2, 5); for (let j = 0; j < len; j++) { bc(ox, y - j * 1.1 + 0.55, oz, 0.05, 0.6, 0.05, P.black); lantern(ox, y - j * 1.1, oz, 0.42, 1, j === 0); } light(ox, y - len * 0.5, oz, col('#ff5a2a'), 2.0, 8.5); }
})();

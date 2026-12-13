// ───────────────────────── Shanghai: Lujiazui, the Bund, Huangpu traffic ─────────────────────────
const SG = 10;                                   // Shanghai ground level
const ST_AXIS = { x: 60.2, z: -32 };
const U14 = 1 / 14;                              // 1 unit = 14 m for tower heights
(function lujiazui() {
  // ── Oriental Pearl (468 m): three columns, two big spheres, small top sphere, mast
  { const x = 40.5, z = -31, pink = col('#ff2fb4');
    disc(x, SG, z, 3.7, 0.8, 0.5, col('#3a3350'), { e: 0.5, ec: P.violet, m: M.BANDS, p1: 0.8, p2: 0.35 }); disc(x, SG + 0.8, z, 3.2, 0.5, 0.5, col('#4a4266'));
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + 0.5, cx = x + Math.cos(a) * 1.25, cz = z + Math.sin(a) * 1.25;
      bb(cx, SG, cz, 0.8, 19.2, 0.8, col('#c9c4d8'), { e: 0.75, ec: col('#c04aff'), m: M.BANDS, p1: 1.0, p2: 0.45 });
      for (let j = 0; j < 9; j++) { const f = j / 9, r = 4.6 - f * 3.0; bb(x + Math.cos(a + 1.05) * r, SG + 0.8 + j * 0.5, z + Math.sin(a + 1.05) * r, 0.7, 0.75, 0.7, col('#c9c4d8'), { e: 0.6, ec: pink }); } }
    sphere(x, SG + 7.3, z, 2.75, 0.5, () => [col('#7a2a70'), { e: 1.5, ec: pink, m: M.PEARL, p1: 0.0 }]);
    sphere(x, SG + 19.6, z, 2.25, 0.5, () => [col('#7a2a70'), { e: 1.5, ec: pink, m: M.PEARL, p1: 2.0 }]);
    for (let j = 0; j < 5; j++) bb(x, SG + 10.6 + j * 1.45, z, 1.0, 0.9, 1.0, col('#7a2a70'), { e: 1.5, ec: pink, m: M.PEARL, p1: j });
    bb(x, SG + 21.6, z, 1.0, 3.2, 1.0, col('#c9c4d8'), { e: 0.9, ec: col('#c04aff'), m: M.BANDS, p1: 0.8, p2: 0.5 });
    sphere(x, SG + 25.4, z, 1.0, 0.5, () => [col('#7a2a70'), { e: 1.5, ec: pink, m: M.PEARL, p1: 4.0 }]);
    bb(x, SG + 26.3, z, 0.55, 3.6, 0.55, P.white, { e: 1.0, ec: col('#ff9ae0') }); bb(x, SG + 29.9, z, 0.3, 468 * U14 - 29.9, 0.3, P.white, { e: 1.2, ec: col('#ffc4f0') });
    bb(x, SG + 468 * U14, z, 0.4, 0.4, 0.4, P.lantern, { e: 5, ec: col('#ff2010'), m: M.BEACON, p1: 2, p2: 0.2 });
    light(x, SG + 7.3, z + 3, pink, 3.4, 15); light(x, SG + 19.6, z + 2, col('#c040ff'), 3.0, 14); light(x - 2, SG + 2, z + 4, pink, 2.2, 11); glow(x, SG + 7.3, z, pink, 12, 0.5); glow(x, SG + 19.6, z, col('#d050ff'), 10, 0.5);
  }
  // ── Jin Mao (421 m): tiered pagoda silhouette, gold
  { const x = 46.8, z = -32.5, hs = [4.4, 3.8, 3.3, 2.8, 2.4, 2.0, 1.7, 1.4, 1.2, 1.0, 0.8, 0.7]; let y = SG;
    hs.forEach((h, i) => { const w = 4.2 - i * 0.18;
      bb(x, y, z, w, h, w, col('#6a5a48'), { e: 1.5, ec: P.gold, m: M.WIN, p1: 0.42, p2: 0.72 });
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bb(x + sx * (w / 2 - 0.25), y, z + sz * (w / 2 - 0.25), 0.7, h, 0.7, col('#8a7458'), { e: 0.6, ec: P.goldDeep });
      bb(x, y + h - 0.3, z, w + 0.55, 0.3, w + 0.55, col('#b89858'), { e: 1.7, ec: P.gold }); y += h; });
    bb(x, y, z, 1.4, 0.8, 1.4, col('#b89858'), { e: 1.8, ec: P.gold }); bb(x, y + 0.8, z, 0.8, 1.2, 0.8, col('#b89858'), { e: 2.0, ec: P.gold });
    bb(x, y + 2.0, z, 0.35, 421 * U14 - (y - SG) - 2.0, 0.35, P.white, { e: 2.2, ec: P.warmW }); bb(x, SG + 421 * U14, z, 0.35, 0.35, 0.35, P.lantern, { e: 5, ec: col('#ff2010'), m: M.BEACON, p1: 2, p2: 0.6 });
    light(x, SG + 3, z + 4, P.gold, 3.0, 12); light(x, SG + 14, z + 3.5, P.gold, 2.4, 11); light(x, SG + 24, z + 2, P.gold, 2.0, 9);
  }
  // ── Shanghai World Financial Center (492 m): the bottle opener, edges outlined in light
  { const x = 53.0, z = -32.5, H = 492 * U14, w = 4.2, ec = col('#9fd0ff'), body = col('#27344f');
    for (let y = 0; y < H - 0.01; y += 0.5) { const f = y / H, d = 4.4 - 3.3 * Math.pow(f, 1.6), o = { e: 2.6, ec, m: M.EDGE, p1: 0.2, p2: 1 };
      const hy0 = 29.6, hy1 = 33.4; if (y >= hy0 && y < hy1) { const hw = 1.5 + (y - hy0) / (hy1 - hy0) * 1.3, sw = (w - hw) / 2; bb(x - w / 2 + sw / 2, SG + y, z, sw, 0.5, d, body, o); bb(x + w / 2 - sw / 2, SG + y, z, sw, 0.5, d, body, o); }
      else bb(x, SG + y, z, w, Math.min(0.5, H - y), d, body, y >= hy1 || (y >= hy0 - 0.5 && y < hy0) ? { e: 2.8, ec, m: M.EDGE, p1: 0.2, p2: 0 } : o); }
    bb(x - w / 2 + 0.15, SG + H, z, 0.3, 0.3, 0.3, P.lantern, { e: 5, ec: col('#ff2010'), m: M.BEACON, p1: 2, p2: 0.1 }); bb(x + w / 2 - 0.15, SG + H, z, 0.3, 0.3, 0.3, P.lantern, { e: 5, ec: col('#ff2010'), m: M.BEACON, p1: 2, p2: 0.1 });
    light(x, SG + 4, z + 4, ec, 2.2, 12); light(x, SG + 20, z + 3, ec, 1.6, 10);
  }
  // ── Shanghai Tower (632 m): twisting, cool white/blue, light spiralling up, red beacons
  { const x = ST_AXIS.x, z = ST_AXIS.z, H = 632 * U14, n = Math.round(H / 0.5), ec = col('#8fc4ff');
    for (let i = 0; i < n; i++) { const f = i / n, w = 6.2 - 2.3 * Math.pow(f, 0.85), th = f * TAU / 3 * 1.15, y = SG + i * 0.5, top = i > n - 5;
      for (let k = 0; k < 3; k++) { if (top && k !== (i % 3 === 0 ? 0 : 1)) continue; bb(x, y, z, w * (k === 0 ? 1.0 : 0.94), 0.5, w * 0.58, col('#22324e'), { ry: th + k * Math.PI / 3, e: 0.95, ec, m: M.SPIRAL }); } }
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3; bb(x + Math.cos(a) * 1.4, SG + H, z + Math.sin(a) * 1.4, 0.35, 0.45, 0.35, P.lantern, { e: 6, ec: col('#ff2010'), m: M.BEACON, p1: 1.5, p2: k / 3 }); glow(x + Math.cos(a) * 1.4, SG + H + 0.3, z + Math.sin(a) * 1.4, col('#ff2a14'), 3, 0.5, 0.3 + k * 0.2); }
    disc(x, SG, z, 4.0, 1.0, 0.5, col('#2a3a58'), { e: 0.8, ec, m: M.BANDS, p1: 0.5, p2: 0.4 });
    light(x, SG + 4, z + 5, ec, 2.6, 13); light(x - 3, SG + 18, z + 3, ec, 1.8, 12); light(x, SG + 32, z + 2, ec, 1.4, 10);
  }
  // ── lower towers with LED media facades (synchronized colour waves) + office blocks
  const fill = [[44.2, -24.4, 3.2, 6.5, 1], [49.6, -25.0, 3.4, 9.5, 0], [55.6, -25.0, 3.6, 7, 1], [61.6, -25.4, 3.4, 10, 0], [67.2, -26.2, 3.0, 6.5, 1],
  [44, -40.5, 3.6, 15, 3], [50, -42, 3.8, 13, 2], [56.5, -41.5, 3.6, 16, 3], [63, -39.5, 3.4, 12, 2], [40.6, -38.8, 3.0, 10, 2], [67.4, -33, 2.6, 11, 2], [48, -47, 3.2, 9, 3]];
  for (const [x, z, w, h, kind] of fill) {
    if (!isLand(x - w / 2, z - w / 2) || !isLand(x + w / 2, z + w / 2) || WLV[ci(x - w / 2 - 1, z)] || WLV[ci(x, z + w / 2 + 1)] || gy(x, z) !== SG) continue;
    if (kind < 2) {
      bb(x, SG, z, w, h, w, col('#161a2c'), { e: 2.3, m: M.LED, p1: kind * 0.07, p2: 0.42 }); bb(x, SG + h, z, w * 0.7, 0.6, w * 0.7, col('#22263a'), { e: 2.2, m: M.LED, p1: kind * 0.07 + 0.1, p2: 0.3 });
      bb(x, SG + h + 0.6, z, 0.25, 1.6, 0.25, P.white, { e: 1 }); light(x, SG + h * 0.55, z + w / 2 + 2.2, P.white, 2.4, 11, kind); light(x, SG + 1.5, z + w / 2 + 3.2, P.white, 1.6, 9, kind);
    } else {
      const wc = kind === 2 ? col('#bcd8ff') : col('#ffe2b0');
      bb(x, SG, z, w, h, w, col('#2a3046'), { e: 1.5, ec: wc, m: M.WIN, p1: 0.45, p2: 0.5 }); bb(x, SG + h, z, w * 0.75, 1.2, w * 0.75, col('#343a52'), { e: 1.4, ec: wc, m: M.WIN, p1: 0.4, p2: 0.6 });
      bb(x, SG + h + 1.2, z, w * 0.8, 0.25, w * 0.8, col('#343a52'), { e: 2.4, ec: kind === 2 ? P.cyan : P.goldDeep }); light(x, SG + h * 0.5, z + w / 2 + 2, wc, 1.0, 8);
    }
  }
  // riverside park, trees and lamps on the Lujiazui bank
  for (let i = 0; i < 46; i++) { const x = rr(35, 70), z = rr(-29, -21.5); if (!isLand(x, z) || WLV[ci(x, z)] || gy(x, z) !== SG) continue; if (fill.some(f => Math.abs(f[0] - x) < f[2] / 2 + 1 && Math.abs(f[1] - z) < f[2] / 2 + 1)) continue; if (Math.hypot(x - 40.5, z + 31) < 5.2) continue; roundTree(x, SG, z, rr(0.6, 0.9), P.grass); }
  for (let i = 0; i < HUANGPU.length - 1; i += 3) { const p = HUANGPU[i], q = HUANGPU[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), nx = dz / l, nz = -dx / l; for (const s of [-1, 1]) { const x = p[0] + nx * 6.5 * s, z = p[1] + nz * 6.5 * s; if (isLand(x, z) && gy(x, z) === SG && !WLV[ci(x, z)]) lampPost(x, SG, z, 1.7, s > 0 ? P.warm : P.warmW, 0.8); } }
})();


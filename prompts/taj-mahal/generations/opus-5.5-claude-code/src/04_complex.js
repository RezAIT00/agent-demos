// ============================================================================
//  Terrace, gardens (charbagh), great gate, forecourt — and assembling the complex
// ============================================================================
const GATE_LZ = 294;                 // gate centre (fine local z) -> world z 63
function gate(lx, y, gz) {
  const ax = Math.abs(lx), az = Math.abs(gz);
  // corner towers
  {
    const dx = ax - 40, dz = az - 12;
    if (Math.abs(dx) < 8 && Math.abs(dz) < 8) {
      const oct = Math.abs(dx) < 6.2 && Math.abs(dz) < 6.2 && Math.abs(dx) + Math.abs(dz) < 8.8;
      if (y < 54 && oct) return (y % 12 === 0 || y === 53) ? C.sandWhite : C.sand;
      if (y >= 54) { const m = chhatri(dx, y - 54, dz, 0.78, C.marble, C.sandWhite, C.sand); if (m) return m; }
    }
  }
  // row of small domed kiosks along both facades
  if (y >= 50 && y < 60 && ax < 33 && az > 7.5 && az < 14.5) {
    const dxc = lx - 6 * Math.round(lx / 6), dzc = az - 11, yr = y - 50;
    const adx = Math.abs(dxc), adz = Math.abs(dzc), r = Math.hypot(dxc, dzc);
    if (yr < 4 && adx >= 1 && adx < 2 && adz >= 1 && adz < 2) return C.sand;
    if (yr === 4 && adx < 2.6 && adz < 2.6) return C.sandWhite;
    if (yr === 5 && r < 2.3) return C.marble;
    if (yr === 6 && r < 1.9) return C.marble;
    if (yr === 7 && r < 1.2) return C.marble;
    if ((yr === 8 || yr === 9) && r < 0.75) return C.gold;
    if (yr < 4 && adx < 2.6 && adz < 2.6) return 0;
  }
  const body = ax < 36 && az < 14 && y < 50;
  const pish = ax < 18 && az < 16 && y < 50;
  if (y >= 50 && y < 52 && ax < 36 && az < 16 && (az >= 13 || ax >= 34) && !(ax < 33 && az > 7.5 && az < 14.5 && y < 52 && Math.abs(lx - 6 * Math.round(lx / 6)) < 2.6)) {
    return (Math.floor((az >= 13 ? ax : az) / 2) % 2) ? 0 : C.sand;
  }
  if (!body && !pish) return 0;
  // passage
  if (ax < 7 && y < archY(ax, 14, 7)) return -1;
  // great arch recess
  if (ax < 11 && y < archY(ax, 26, 11)) {
    if (az >= 8) return -1;
    if (ax < 7.8 && y < archY(ax, 14, 7) + 1.2) return C.marble;
    if (y >= 17 && y < 24 && ax < 6) return ((Math.floor(ax) + y) % 2) ? C.sand3 : C.window;
    return C.sand3;
  }
  if (az >= 15) {   // pishtaq face
    if (ax < 11.9 && y < archY(ax, 26, 11) + 1.3) return C.marble;
    if ((ax >= 12.5 && ax < 14.5 && y < 46) || (ax < 14.5 && y >= 43 && y < 46)) return callig(ax, y);
    if ((ax >= 15.5 && ax < 16.5 && y < 48) || (ax < 16.5 && y >= 47 && y < 48)) return C.sandWhite;
    if (ax < 11 && y < 43) { const h = hash3(Math.floor(ax), y, 77); return h < 0.08 ? C.sandWhite : C.sand3; }
    if (y === 0) return C.sandWhite;
    return C.sand;
  }
  // side bays with stacked niches (both facades)
  if (ax >= 18 && ax < 34 && az >= 11) {
    const du = Math.abs(ax - 26);
    const lo = y >= 2 && y < archY(du, 12, 5), hi = y >= 26 && y < archY(du, 36, 5);
    if (du < 5 && (lo || hi)) return az >= 12 ? -1 : (du < 2 && ((lo && y < archY(du, 6, 2)) || (hi && y < archY(du, 30, 2))) ? C.window : C.sand3);
    if (az >= 13) {
      if (du < 5.9 && ((lo || hi) || (y < archY(du, 12, 5) + 1 && y >= 2) || (y >= 26 && y < archY(du, 36, 5) + 1))) return C.sandWhite;
      if ((du >= 6.6 && du < 7.4 && y < 48) || y === 24 || y === 48 || y === 0) return C.sandWhite;
    }
  }
  if ((ax >= 35 || az >= 13.5) && (y % 12 === 0 || y === 48)) return C.sandWhite;
  if (ax >= 35 && Math.abs(az - 6) < 0.6) return C.sandWhite;
  return C.sand;
}

function buildTajComplex() {
  // ---------------- terrace (red sandstone, on the river)
  each(-168, 168, 0, J_TERR, -88, 80, (lx, j, lz) => {
    const ax = Math.abs(lx);
    if (j === J_TERR - 1) {
      if (ax > 165 || lz < -85 || lz > 77) return C.sand2;
      { const a = Math.floor(ax) % 14 === 0, b = Math.floor(lz + 88) % 14 === 0; return (a && b) ? C.sandWhite : (a || b) ? C.sand3 : C.sand; }
    }
    // blind arcades on the river and garden faces
    if (lz < -87 || lz >= 79 || ax >= 167) {
      const along = (ax >= 167) ? lz : lx;
      const du = Math.abs(along - 12 * Math.round(along / 12));
      if (j >= 1 && du < 4 && j < archY(du, 3, 4)) return (lz >= 79 && ax < 15) ? C.sand : C.sand3;
      if (j >= 1 && du < 4.8 && j < archY(du, 3, 4) + 1) return C.sandWhite;
      if (j === 0) return C.sand2;
    }
    return C.sand;
  });
  // terrace river corner towers
  for (const sx of [-1, 1]) each(sx * 166 - 12, sx * 166 + 12, 0, 50, -98, -74, (lx, j, lz) => {
    const dx = Math.abs(lx - sx * 166), dz = Math.abs(lz + 86);
    if (j < 30) return (dx < 8 && dz < 8 && dx + dz < 11.3) ? (j % 9 === 0 ? C.sandWhite : C.sand) : 0;
    return chhatri(lx - sx * 166, j - 30, lz + 86, 0.9, C.marble, C.sandWhite, C.sand);
  });
  // steps from the garden up to the terrace
  each(-14, 14, 0, J_TERR, 80, 96, (lx, j, lz) => {
    const top = J_TERR - Math.floor((lz - 80) / 2);
    if (Math.abs(lx) > 13) return j < top + 1 ? C.sandWhite : 0;
    return j < top ? ((Math.floor(lz) % 2) ? C.buff : C.buff2) : 0;
  });
  // ---------------- plinth, tomb, minarets
  each(-76, 76, J_TERR, J_PLINTH, -76, 76, (lx, j, lz) => plinth(lx, j - J_TERR, lz));
  each(-53, 53, J_PLINTH, F.ny, -53, 53, (lx, j, lz) => tomb(lx, j - J_PLINTH, lz));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    each(sx * 68 - 9, sx * 68 + 9, J_PLINTH, J_PLINTH + 92, sz * 68 - 9, sz * 68 + 9, (lx, j, lz) => minaret(lx - sx * 68, j - J_PLINTH, lz - sz * 68));
  }
  // ---------------- mosque (west) and its twin, the jawab (east)
  each(-168, -104, J_TERR, J_TERR + 60, -46, 46, (lx, j, lz) => mosque(lx + 136, j - J_TERR, lz));
  each(104, 168, J_TERR, J_TERR + 60, -46, 46, (lx, j, lz) => mosque(136 - lx, j - J_TERR, lz));
  // prayer-mat outlines on the terrace in front of each
  each(-168, 168, J_TERR - 1, J_TERR, -36, 36, (lx, j, lz) => {
    const mx = 136 - Math.abs(lx);
    if (mx < -22 || mx > -14) return 0;
    return (Math.floor(Math.abs(lz)) % 6 === 0 || Math.floor(mx + 22) % 4 === 0) ? C.sandWhite : C.sand3;
  });

  // ---------------- charbagh garden
  const gardenTrees = [];
  each(-166, 166, 0, 4, 80, 280, (lx, j, lz) => {
    const ax = Math.abs(lx), gz = lz - 180, agz = Math.abs(gz);
    const pool = ax < 14 && agz < 14;
    const chNS = ax < 6 && lz >= 96 && lz < 264 && !pool;
    const chEW = agz < 4 && ax >= 14 && ax < 156;
    if (pool) {
      if (ax >= 11 || agz >= 11) return j < 4 ? (j === 3 ? C.marble : C.marble2) : 0;
      return j === 0 ? C.marble2 : 0;
    }
    if (chNS || chEW) return j === 0 ? C.marble2 : 0;
    const walk = ax >= 156 || lz < 96 || lz >= 264 || ax < 16 || agz < 14 || Math.abs(ax - 86) < 3 || Math.abs(agz - 49) < 3;
    if (walk) {
      if (j > 2) return 0;
      if (j < 2) return C.sand2;
      const edgeNS = (ax >= 6 && ax < 7) || (agz >= 4 && agz < 5 && ax >= 14);
      if (edgeNS) return C.marble;
      if (ax < 16 && ax >= 14.5) return C.sandWhite;
      if (agz < 14 && agz >= 12.5 && ax >= 14) return C.sandWhite;
      return ((Math.floor(ax) + Math.floor(lz)) % 7 === 0) ? C.sand3 : C.sand;
    }
    // beds
    if (j > 1) return 0;
    if (j === 0) return C.soil;
    const nearWalk = (ax < 18) || (ax > 154) || (lz < 98) || (lz > 262) || (agz < 16) || Math.abs(ax - 86) < 5 || Math.abs(agz - 49) < 5;
    if (nearWalk) { const seg = Math.floor((ax + lz) / 3); return [C.flowerO, C.flowerR, C.flowerO, C.flowerY, C.flowerP][seg % 5]; }
    if ((Math.floor(ax / 7) + Math.floor(lz / 7)) % 2) return C.grass;
    return C.grass2;
  });
  // flower patches around fruit trees
  for (const tx of [35.5, 63.5, 108.5, 136.5]) for (const sx of [-1, 1]) for (const gz of [-64.5, -33.5, 33.5, 64.5]) {
    gardenTrees.push([sx * tx, 180 + gz]);
  }
  for (const [tx, tz] of gardenTrees) {
    each(tx - 6, tx + 6, 1, 2, tz - 6, tz + 6, (lx, j, lz) => {
      const d = Math.hypot(lx - tx, lz - tz);
      if (d < 5.6 && d > 3.5) return (Math.floor(Math.atan2(lz - tz, lx - tx) * 3) % 2) ? C.flowerR : C.flowerY;
      return 0;
    });
  }
  // fountains (world positions)
  for (let lz = 100; lz < 264; lz += 8) if (Math.abs(lz - 180) > 16) FOUNTAINS.push([toWX(0), 0.95, toWZ(lz), 1]);
  FOUNTAINS.push([toWX(0), 0.95, toWZ(180), 1.6]);
  for (const [dx, dz] of [[6, 6], [-6, 6], [6, -6], [-6, -6]]) FOUNTAINS.push([toWX(dx), 0.95, toWZ(180 + dz), 0.9]);

  // ---------------- trees in the garden
  const cypress = (cx, cz) => each(cx - 4, cx + 4, 1, 30, cz - 4, cz + 4, (lx, j, lz) => {
    const d = Math.hypot(lx - cx, lz - cz), h = j - 1;
    if (h < 2) return d < 0.8 ? C.trunk : 0;
    const rr = h < 5 ? 1.6 + (h - 2) * 0.5 : 3.1 - Math.pow((h - 5) / 21, 1.6) * 3.0;
    if (h < 27 && d < rr) return hash3(Math.floor(lx * 2), j, Math.floor(lz * 2)) < 0.12 ? C.hedge : C.cypress;
    return 0;
  });
  for (let lz = 102; lz < 262; lz += 11) if (Math.abs(lz - 180) > 20) { cypress(-21.5, lz); cypress(21.5, lz); }
  for (let lx = 30; lx < 152; lx += 12) { cypress(lx + 0.5, 180 - 18.5); cypress(lx + 0.5, 180 + 18.5); cypress(-lx - 0.5, 180 - 18.5); cypress(-lx - 0.5, 180 + 18.5); }
  for (const [tx, tz] of gardenTrees) {
    const seed = hash2(tx * 7, tz * 3);
    each(tx - 8, tx + 8, 1, 22, tz - 8, tz + 8, (lx, j, lz) => {
      const dx = lx - tx, dz = lz - tz, h = j - 1, d = Math.hypot(dx, dz);
      if (h < 7 && d < 0.8) return C.trunk;
      const cy = 11 + seed * 2;
      const e = Math.hypot(dx / 6.5, (h - cy) / 5.2, dz / 6.5) + (vnoise(lx * 0.5 + seed * 40, lz * 0.5 + h * 0.4) - 0.5) * 0.45;
      if (e < 1) return hash3(Math.floor(lx), j, Math.floor(lz)) < 0.08 ? C.flowerO : (seed > 0.5 ? C.neem2 : C.neem);
      return 0;
    });
  }

  // ---------------- garden walls, towers, side pavilions
  each(-170, 170, 0, 12, 76, 284, (lx, j, lz) => {
    const ax = Math.abs(lx);
    if (ax < 166 && lz < 280) return 0;
    if (ax >= 170) return 0;
    if (lz >= 280 && ax < 44) return 0;
    if (j < 9) return (j === 8 || j === 0) ? C.sandWhite : C.sand;
    const along = lz >= 280 ? ax : lz;
    return j < 11 && Math.floor(along / 2) % 2 === 0 ? C.sand : 0;
  });
  for (const sx of [-1, 1]) {
    each(sx * 168 - 12, sx * 168 + 12, 0, 46, 270, 294, (lx, j, lz) => {
      const dx = Math.abs(lx - sx * 168), dz = Math.abs(lz - 282);
      if (j < 24) return (dx < 7 && dz < 7 && dx + dz < 9.9) ? (j % 8 === 0 ? C.sandWhite : C.sand) : 0;
      return chhatri(lx - sx * 168, j - 24, lz - 282, 0.85, C.marble, C.sandWhite, C.sand);
    });
    // naubat-khana style pavilion in the middle of each side wall
    each(sx * 168 - 12, sx * 168 + 12, 0, 40, 156, 204, (lx, j, lz) => {
      const dx = Math.abs(lx - sx * 168), gz = Math.abs(lz - 180), inward = sx * (lx - sx * 168) < 0;
      if (j >= 20) {
        if (dx < 6 && gz < 6) return chhatri(lx - sx * 168, j - 20, lz - 180, 0.75, C.marble, C.sandWhite, C.sand);
        if (j < 22 && dx < 8 && gz < 22 && (dx >= 7 || gz >= 21) && Math.floor((dx >= 7 ? gz : dx) / 2) % 2 === 0) return C.sand;
        return 0;
      }
      if (dx >= 8 || gz >= 22) return 0;
      if (inward && dx >= 6) {
        const du = Math.abs(gz - 12 * Math.round(gz / 12));
        if (du < 4 && j >= 2 && j < archY(du, 9, 4)) return dx >= 7 ? -1 : C.sand3;
        if (du < 4.8 && j >= 2 && j < archY(du, 9, 4) + 1) return C.sandWhite;
      }
      return (j === 19 || j === 0 || j === 10) ? C.sandWhite : C.sand;
    });
  }

  // ---------------- great gate (darwaza-i-rauza)
  each(-50, 50, 0, 2, GATE_LZ - 16, GATE_LZ + 16, (lx, j, lz) => (Math.abs(lx) < 44 ? C.sand2 : 0));
  each(-50, 50, 2, 80, GATE_LZ - 22, GATE_LZ + 22, (lx, j, lz) => gate(lx, j - 2, lz - GATE_LZ));
  // bamboo scaffolding on the front-left bay, with plank decks
  each(-40, -16, 2, 50, GATE_LZ + 14, GATE_LZ + 23, (lx, j, lz) => {
    const y = j - 2, gz = lz - GATE_LZ;
    const pole = (Math.abs(lx + 37.5) < 0.6 || Math.abs(lx + 28.5) < 0.6 || Math.abs(lx + 19.5) < 0.6) && (Math.abs(gz - 16.5) < 0.6 || Math.abs(gz - 21.5) < 0.6);
    if (pole && y < 46) return C.bamboo;
    const deck = y > 0 && y % 10 === 0 && y < 46;
    if (deck && gz > 16 && gz < 22 && lx > -38 && lx < -19) return (Math.floor(lx) % 3 === 0) ? C.woodD : C.wood;
    if ((y % 10 === 5) && (Math.abs(gz - 16.5) < 0.6 || Math.abs(gz - 21.5) < 0.6) && lx > -38 && lx < -19) return C.bamboo;
    if (Math.abs(lx + 37.5 - (y % 10) * 1.8) < 0.6 && Math.abs(gz - 21.5) < 0.6 && y < 40) return C.bamboo;
    return 0;
  });
  for (let y = 10; y < 46; y += 10) for (const x of [-35, -30, -24]) SCAFFOLD_DECKS.push([toWX(x), toWY(y + 2), toWZ(GATE_LZ + 19)]);

  // ---------------- forecourt (jilaukhana) with side gates
  each(-170, 170, 0, 2, 308, 352, (lx, j, lz) => {
    if (Math.abs(lx) >= 166) return 0;
    if (j === 0) return C.sand2;
    { const a = Math.floor(Math.abs(lx)) % 16 === 0, b = Math.floor(lz) % 16 === 0; return (a && b) ? C.sandWhite : (a || b) ? C.sand2 : C.sand3; }
  });
  each(-170, 170, 0, 12, 284, 352, (lx, j, lz) => {
    const ax = Math.abs(lx);
    const wallE = ax >= 166 && ax < 170, wallS = lz >= 348 && ax < 170;
    if (!wallE && !wallS) return 0;
    if (wallE && Math.abs(lz - 330) < 9) return 0;
    if (wallS && !wallE && ax < 10) return 0;
    if (j < 9) return (j === 8 || j === 0) ? C.sandWhite : C.sand;
    const along = wallS ? ax : lz;
    return j < 11 && Math.floor(along / 2) % 2 === 0 ? C.sand : 0;
  });
  // flanking towers of the forecourt gates
  const towerPts = [[168, 319], [168, 341], [-168, 319], [-168, 341], [12, 350], [-12, 350]];
  for (const [tx, tz] of towerPts) {
    each(tx - 7, tx + 7, 0, 36, tz - 7, tz + 7, (lx, j, lz) => {
      const dx = Math.abs(lx - tx), dz = Math.abs(lz - tz);
      if (j < 20) return (dx < 3.6 && dz < 3.6 && dx + dz < 5.2) ? (j % 6 === 0 ? C.sandWhite : C.sand) : 0;
      return chhatri(lx - tx, j - 20, lz - tz, 0.5, C.marble, C.sandWhite, C.sand);
    });
  }
  // lintels over the side gates
  each(-172, 172, 14, 18, 320, 340, (lx, j, lz) => (Math.abs(lx) >= 166 && Math.abs(lx) < 170 ? (j === 14 ? C.sandWhite : C.sand) : 0));
  each(-12, 12, 14, 18, 348, 352, (lx, j, lz) => (j === 14 ? C.sandWhite : C.sand));
}

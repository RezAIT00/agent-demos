// ============================================================================
//  Agra Fort — curving red sandstone walls upriver, bastions, gate, palaces
// ============================================================================
const FORT_C = [-146, -150], FORT_R = 86;
const FLAGS = [];          // [x, y, z, colourIndex]  flag poles (top position)
const fortDist = (x, z) => Math.hypot(x - FORT_C[0], z - FORT_C[1]);
// fill a world-space box evaluating fn at cell centres; fn returns material, -1 to clear, 0 to leave
function fillW(x0, y0, z0, x1, y1, z1, fn) {
  const i0 = Math.max(0, G.ci(x0)), i1 = Math.min(G.nx, G.ci(x1) + 1), j0 = Math.max(0, G.cj(y0)), j1 = Math.min(G.ny, G.cj(y1) + 1);
  const k0 = Math.max(0, G.ck(z0)), k1 = Math.min(G.nz, G.ck(z1) + 1);
  for (let j = j0; j < j1; j++) for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) {
    const m = fn(G.wx(i), G.wy(j), G.wz(k));
    if (m > 0) G.set(i, j, k, m); else if (m < 0) G.set(i, j, k, 0);
  }
}
// onion dome (main grid) — cy = base height
function domeW(cx, cy, cz, r, mat, tipMat = C.gold, stripes = false) {
  const tab = [[0, 0.82], [0.25, 0.98], [0.5, 1.0], [0.75, 0.93], [1.0, 0.8], [1.3, 0.55], [1.55, 0.3], [1.75, 0.12]];
  fillW(cx - r - 1, cy, cz - r - 1, cx + r + 1, cy + r * 1.9 + 3, cz + r + 1, (x, y, z) => {
    const h = (y - cy) / r, d = Math.hypot(x - cx, z - cz);
    const pr = profile(tab, h);
    if (pr > 0) {
      if (d < pr * r) {
        if (!stripes) return mat;
        const ang = Math.atan2(z - cz, x - cx);
        const zig = Math.abs(fract(ang * 6 / TAU * 2) - 0.5) * 2.0;
        return (Math.floor((y - cy) / 1.6 + zig * 0.9) % 2) ? C.stripe : C.sand;
      }
      return 0;
    }
    if (y < cy + r * 1.75 + 2.5 && d < 0.8) return tipMat;
    return 0;
  });
}
function chhatriW(cx, y0, cz, s, dome = C.marble, base = C.sandWhite, pillar = C.sand) {
  fillW(cx - 9 * s, y0, cz - 9 * s, cx + 9 * s, y0 + 30 * s, cz + 9 * s, (x, y, z) => chhatri(x - cx, (y - y0), z - cz, s, dome, base, pillar));
}
function flagPole(x, yBase, z, h, col) {
  fillW(x - 0.4, yBase, z - 0.4, x + 0.4, yBase + h, z + 0.4, () => C.woodD);
  FLAGS.push([x + 0.5, yBase + h, z + 0.5, col]);
}

function buildFort() {
  const [cx, cz] = FORT_C;
  const inFortRegion = (x, z) => fortDist(x, z) < FORT_R + 2 && !isWater(x, z) && inIsland(x, z);
  // --- moat (dry, grassy) and the land wall with merlons
  fillW(-215, -6, -182, -60, 22, -30, (x, y, z) => {
    if (!inIsland(x, z) || islandQ(x, z) > 0.975) return 0;
    const d = fortDist(x, z);
    const ri = riverInfo(x, z);
    const nearRiver = ri && ri.d < ri.hw + 1.5;
    if (nearRiver) return 0;
    // moat
    if (d >= FORT_R + 2 && d < FORT_R + 9) {
      if (y >= -3) return -1;
      return y > -4 ? (hash2(Math.floor(x), Math.floor(z)) < 0.5 ? C.grass2 : C.grass) : 0;
    }
    if (d >= FORT_R - 4 && d < FORT_R + 2) {
      if (y < 0) return 0;
      const batter = (FORT_R + 2 - d) > (y < 5 ? 0 : (y - 5) * 0.08);
      if (y < 15 && batter) return (y === 7 || y === 14) ? C.sand2 : (hash3(Math.floor(x), Math.floor(y), Math.floor(z)) < 0.08 ? C.sand3 : C.sand);
      if (y < 17 && d >= FORT_R + 0.5) {
        const a = Math.atan2(z - cz, x - cx) * FORT_R;
        return Math.floor(a / 1.6) % 2 === 0 ? C.sand : 0;
      }
      if (y < 16 && d < FORT_R - 3) return C.sand2;
    }
    return 0;
  });
  // --- the river wall following the bank
  fillW(-215, -1, -182, -60, 18, -60, (x, y, z) => {
    if (!inIsland(x, z) || fortDist(x, z) > FORT_R + 1) return 0;
    const ri = riverInfo(x, z); if (!ri) return 0;
    const e = ri.d - ri.hw;
    if (e < 0 || e > 5) return 0;
    if (y < 13) return (y === 6 || y === 12) ? C.sand2 : C.sand;
    if (y < 15 && e < 1.2) return Math.floor((x + z) / 1.6) % 2 === 0 ? C.sand : 0;
    return 0;
  });
  // --- round bastions along the land wall
  const bastions = [];
  for (let a = 168; a >= 12; a -= 19) {
    const th = a * Math.PI / 180;
    const bx = cx + Math.cos(th) * (FORT_R + 1), bz = cz + Math.sin(th) * (FORT_R + 1);
    if (!inIsland(bx, bz) || islandQ(bx, bz) > 0.95) continue;
    const ri = riverInfo(bx, bz); if (ri && ri.d < ri.hw + 3) continue;
    if (Math.abs(a - 75) < 8) continue;  // gate goes here
    bastions.push([bx, bz]);
  }
  for (const [bx, bz] of bastions) {
    fillW(bx - 8, -3, bz - 8, bx + 8, 20, bz + 8, (x, y, z) => {
      const d = Math.hypot(x - bx, z - bz);
      if (y < 17 && d < 6.6 - (y > 4 ? 0 : (4 - y) * -0.2)) return (y === 8 || y === 16) ? C.sand2 : C.sand;
      if (y < 19 && y >= 17 && d < 6.6 && d > 5.4) return (Math.floor(Math.atan2(z - bz, x - bx) * 5) % 2 === 0) ? C.sand : 0;
      return 0;
    });
  }
  for (let n = 0; n < bastions.length; n += 2) flagPole(Math.round(bastions[n][0]), 17, Math.round(bastions[n][1]), 6, n % 3);
  // --- gateway (Amar Singh style): twin octagonal towers, arch, kiosks
  const gth = 75 * Math.PI / 180;
  const gx = cx + Math.cos(gth) * (FORT_R - 1), gz = cz + Math.sin(gth) * (FORT_R - 1);
  const ox = Math.cos(gth), oz = Math.sin(gth), px = -oz, pz = ox;   // outward & lateral
  fillW(gx - 20, -4, gz - 20, gx + 20, 34, gz + 20, (x, y, z) => {
    const dx = x - gx, dz = z - gz;
    const a = dx * ox + dz * oz, l = dx * px + dz * pz, al = Math.abs(l);
    if (Math.abs(a) > 9 || al > 15) return 0;
    // towers
    const tl = al - 10.5;
    if (Math.abs(tl) < 4.5 && Math.abs(a) < 4.5 && Math.abs(tl) + Math.abs(a) < 6.3 && y >= 0 && y < 22) return (y % 7 === 0) ? C.sandWhite : C.sand;
    // central block
    if (al < 7 && Math.abs(a) < 6 && y >= 0 && y < 19) {
      if (al < 3 && y < archY(al, 6, 3)) return -1;
      if (al < 5 && a > 4 && y < archY(al, 9, 5)) return -1;
      if (al < 5.8 && a > 5 && y < archY(al, 9, 5) + 1.2) return C.sandWhite;
      if (a > 5 && (y === 17 || y === 0 || (al > 6 && al < 7))) return C.sandWhite;
      if (y >= 17 && Math.floor(l / 1.6 + 10) % 2) return 0;
      return C.sand;
    }
    // causeway over the moat
    if (al < 3.5 && a >= 6 && a < 9 && y < 0 && y >= -4) return C.buff2;
    return 0;
  });
  for (const s of [-1, 1]) chhatriW(Math.round(gx + px * 10.5 * s), 22, Math.round(gz + pz * 10.5 * s), 0.55, C.marble, C.sandWhite, C.sand);
  flagPole(Math.round(gx + px * 10.5), 31, Math.round(gz + pz * 10.5), 6, 0);
  flagPole(Math.round(gx - px * 10.5), 31, Math.round(gz - pz * 10.5), 6, 1);
  // causeway beyond the gate
  fillW(gx - 12, -4, gz - 12, gx + 14, 0, gz + 14, (x, y, z) => {
    const dx = x - gx, dz = z - gz, a = dx * ox + dz * oz, l = dx * px + dz * pz;
    if (a > 8 && a < 16 && Math.abs(l) < 3.5) return C.buff2;
    return 0;
  });
  FORT_GATE.push(gx + ox * 14, gz + oz * 14, gx - ox * 8, gz - oz * 8);

  // --- interior: courtyards, Diwan-i-Am, Khas Mahal, Musamman Burj, Moti Masjid, Jahangiri Mahal
  // ground paving of the inner courts
  fillW(-200, -1, -140, -90, 0, -60, (x, y, z) => {
    if (!inFortRegion(x, z) || fortDist(x, z) > FORT_R - 4) return 0;
    const ri = riverInfo(x, z); if (ri && ri.d < ri.hw + 5) return 0;
    return (Math.floor(x) % 9 === 0 || Math.floor(z) % 9 === 0) ? C.buff2 : C.buff;
  });
  // Diwan-i-Am: colonnaded hall
  fillW(-168, 0, -112, -132, 12, -96, (x, y, z) => {
    const lx = x + 150, lz = z + 104, ax = Math.abs(lx);
    if (ax > 17 || Math.abs(lz) > 7) return 0;
    if (y < 1) return C.sand2;
    if (y >= 9) { if (y < 10) return C.sand; if (y < 11 && (ax > 16 || Math.abs(lz) > 6) && Math.floor(ax / 1.5) % 2 === 0) return C.sand; return 0; }
    if (lz > -5) { // open colonnade
      const col = (Math.abs(lx - 3 * Math.round(lx / 3)) < 0.6) && (Math.abs(lz - 2.5 * Math.round(lz / 2.5)) < 0.7 || lz > 6);
      if (col) return C.trim;
      if (y >= 7) return (Math.abs(lx - 3 * Math.round(lx / 3)) < 1.4) ? C.trim : C.white;
      return 0;
    }
    return C.sand;
  });
  // Khas Mahal (white marble) on the river wall with two golden bangla pavilions
  fillW(-136, 0, -132, -104, 14, -110, (x, y, z) => {
    const lx = x + 120, ax = Math.abs(lx), ri = riverInfo(x, z);
    if (ax > 13 || !ri || ri.d < ri.hw + 1) return 0;
    if (z > -113) return 0;
    if (y < 1) return C.marble2;
    if (y < 9) {
      if (z > -116 && y < archY(Math.abs(lx - 4 * Math.round(lx / 4)), 4, 1.6) && Math.abs(lx) < 11) return -1;
      return C.marble;
    }
    if (y < 10) return C.marbleLine;
    return 0;
  });
  for (const bx of [-131, -109]) fillW(bx - 4, 9, -128, bx + 4, 16, -114, (x, y, z) => {
    const lx = x - bx, ri = riverInfo(x, z);
    if (Math.abs(lx) > 3 || !ri || ri.d < ri.hw + 1 || z > -116) return 0;
    const dz = Math.abs(z + 121);
    if (dz > 6) return 0;
    if (y < 13) return (Math.abs(lx) > 2 && dz > 5) ? C.marble : (y < 10 ? C.marble : 0);
    const roofH = 13 + 2.2 * Math.cos(lx / 3.5 * Math.PI / 2);
    return y < roofH ? C.gold : 0;
  });
  // Anguri Bagh — geometric garden before the Khas Mahal
  fillW(-136, -1, -112, -104, 1, -96, (x, y, z) => {
    if (y >= 0) { const lx = Math.abs(x + 120), lz = Math.abs(z + 104); return (lx < 1 || lz < 1) && y < 0.5 ? C.marble : 0; }
    const lx = Math.abs(x + 120), lz = Math.abs(z + 104);
    if (lx < 1 || lz < 1 || lx > 14 || lz > 6) return C.buff;
    return (Math.floor(lx + lz) % 4 === 0) ? C.flowerR : C.grass;
  });
  // Musamman Burj: octagonal marble tower with a gilded dome
  {
    const tx = -100, tz = -116;
    fillW(tx - 7, 0, tz - 7, tx + 7, 18, tz + 7, (x, y, z) => {
      const dx = Math.abs(x - tx), dz = Math.abs(z - tz);
      const oct = dx < 5.5 && dz < 5.5 && dx + dz < 7.8;
      if (!oct) return 0;
      if (y < 16) { if (y > 3 && (dx > 4.3 || dz > 4.3 || dx + dz > 6.6) && (y % 5) < 3 && Math.min(dx, dz) < 1.5) return C.window; return y === 15 ? C.marbleLine : C.marble; }
      return 0;
    });
    domeW(tx, 16, tz, 4.2, C.gold);
  }
  // Moti Masjid: white mosque with three domes
  fillW(-190, 0, -112, -160, 13, -94, (x, y, z) => {
    const lx = x + 175, lz = z + 103, ax = Math.abs(lx);
    if (ax > 13 || Math.abs(lz) > 7) return 0;
    if (y < 1) return C.marble2;
    if (y < 10) {
      if (lz > 5 && y < archY(Math.abs(lx - 5 * Math.round(lx / 5)), 4, 2)) return -1;
      return C.marble;
    }
    if (y < 11) return Math.floor(ax / 1.4) % 2 === 0 || Math.abs(lz) < 6 ? C.marble : 0;
    return 0;
  });
  domeW(-175, 10, -105, 4.4, C.marble); domeW(-183, 10, -105, 3.0, C.marble); domeW(-167, 10, -105, 3.0, C.marble);
  // Jahangiri Mahal: red sandstone palace with corner chhatris
  fillW(-176, 0, -134, -146, 14, -114, (x, y, z) => {
    const ri = riverInfo(x, z); if (!ri || ri.d < ri.hw + 1) return 0;
    const lx = x + 161, ax = Math.abs(lx);
    if (ax > 13 || z > -116) return 0;
    if (y < 12) {
      if (z > -118 && y > 0 && y < 9 && Math.abs(lx) < 4 && y < archY(Math.abs(lx), 5, 3)) return -1;
      if (y === 11 || y === 0 || y === 6) return C.sandWhite;
      if (z > -118 && (y % 6 === 3) && Math.floor(lx + 20) % 3 === 0) return C.window;
      return C.sand;
    }
    if (y < 13 && (ax > 12 || z > -117) && Math.floor((ax + z) / 1.5) % 2 === 0) return C.sand;
    return 0;
  });
  chhatriW(-173, 12, -118, 0.4); chhatriW(-149, 12, -118, 0.4);
  // barracks / storehouses lining the land wall
  for (let a = 160; a >= 30; a -= 13) {
    if (Math.abs(a - 75) < 12) continue;
    const th = a * Math.PI / 180, bx = cx + Math.cos(th) * (FORT_R - 10), bz = cz + Math.sin(th) * (FORT_R - 10);
    if (!inIsland(bx, bz) || islandQ(bx, bz) > 0.93) continue;
    if (bz < -98 && bx < -140 && bx > -190) continue;
    const ox2 = Math.cos(th), oz2 = Math.sin(th);
    fillW(bx - 8, 0, bz - 8, bx + 8, 9, bz + 8, (x, y, z) => {
      const dx = x - bx, dz = z - bz, a2 = dx * ox2 + dz * oz2, l2 = -dx * oz2 + dz * ox2;
      if (Math.abs(a2) > 3.5 || Math.abs(l2) > 6.5) return 0;
      if (G.wget(x, y, z)) return 0;
      if (y < 6) return (a2 < -2.5 && y > 0 && y < 4 && Math.floor(l2 + 20) % 3 === 0) ? C.window : (y === 5 ? C.sandWhite : C.sand3);
      if (y < 7 && (Math.abs(a2) > 2.5 || Math.abs(l2) > 5.5)) return C.sand3;
      return 0;
    });
  }
}
const FORT_GATE = [];

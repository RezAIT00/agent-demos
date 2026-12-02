// ============================================================================
//  The Mughal city: havelis, lanes, bazaar, Jama Masjid, trees, ghats life spots
// ============================================================================
const USE = new Uint8Array(NCOL);   // 0 buildable, 1 road, 2 lane, 3 reserved
const LANES = [];                   // walkable segments [[x,z],[x,z]]
const ROOF_SPOTS = [];              // [x, y, z]
const SMOKE_SRC = [];               // [x, y, z]
const STALLS = [];                  // bazaar stall fronts [x, z, facing]
const TREES = [];
const GHAT_SPOTS = [];              // [x, z, nx, nz] washing stones at the water's edge
const BAZAAR_Z0 = 97, BAZAAR_Z1 = 105;
const ROADS = [
  // [x0, z0, x1, z1]
  [-200, BAZAAR_Z0, 168, BAZAAR_Z1],     // bazaar avenue in front of the forecourt
  [-4, 92, 4, 132],                      // axis road down to the ghats
  [-96, -44, -89, 100],                  // along the west garden wall
  [92, -124, 100, 105],                  // east road (procession route)
  [84, 76, 100, 86],                     // to the forecourt east gate
  [-200, -26, -96, -20],                 // west city E-W
  [-200, 40, -96, 45],
  [-150, 34, -145, 97],
  [100, 9, 166, 14],
  [56, 105, 63, 134],                    // to the boat bridge
  [-60, 105, -55, 132],
];
function inRect(x, z, r) { return x >= r[0] && x < r[2] && z >= r[1] && z < r[3]; }

function buildUseMap() {
  for (let k = 0; k < G.nz; k++) for (let i = 0; i < G.nx; i++) {
    const c = k * G.nx + i, x = G.wx(i), z = G.wz(k);
    let u = 0;
    if (!inIsland(x, z) || islandQ(x, z) > 0.955) u = 3;
    else if (rIdx[c] >= 0 && rDist[c] < RIV[rIdx[c]].hw + 7.5) u = 3;
    else if (x > -90 && x < 89 && z > -131 && z < 94) u = 3;
    else if (fortDist(x, z) < FORT_R + 11) u = 3;
    for (const r of ROADS) if (u !== 3 && inRect(x, z, r)) u = 1;
    // fort gate approach
    if (FORT_GATE.length && u !== 3) {
      const [ax, az] = FORT_GATE;
      const t = clamp(((x - ax) * (-92 - ax) + (z - az) * (-40 - az)) / ((-92 - ax) ** 2 + (-40 - az) ** 2), 0, 1);
      const px = ax + (-92 - ax) * t, pz = az + (-40 - az) * t;
      if (Math.hypot(x - px, z - pz) < 3.2) u = 1;
    }
    USE[c] = u;
  }
}
const useAt = (x, z) => { const i = G.ci(x), k = G.ck(z); if (i < 0 || k < 0 || i >= G.nx || k >= G.nz) return 3; return USE[k * G.nx + i]; };
function rectFree(x0, z0, x1, z1) {
  for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) if (useAt(x + 0.5, z + 0.5) !== 0) return false;
  return true;
}
function markRect(x0, z0, x1, z1, v) { for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { const i = G.ci(x + 0.5), k = G.ck(z + 0.5); USE[k * G.nx + i] = v; } }

const WALLS = [C.ochre, C.ochre, C.pink, C.rose, C.sandH, C.sandH, C.white, C.saffronW, C.terracotta, C.yellowW, C.buff];
function haveli(x0, z0, x1, z1, opt = {}) {
  const w = x1 - x0, d = z1 - z0;
  const h1 = hash2(x0 * 13, z0 * 7);
  const floors = opt.floors ?? (h1 < 0.25 ? 2 : h1 < 0.8 ? 3 : 4);
  const H = floors * 4;
  const wall = opt.wall ?? WALLS[Math.floor(hash2(x0, z0 * 3) * WALLS.length)];
  const trim = (wall === C.white || wall === C.yellowW) ? C.sandH : C.trim;
  const court = w >= 13 && d >= 13;
  const cx0 = x0 + 4, cx1 = x1 - 4, cz0 = z0 + 4, cz1 = z1 - 4;
  // which sides face a road (jharokhas)
  const roadSide = [useAt(x0 - 1.5, (z0 + z1) / 2) === 1, useAt(x1 + 1.5, (z0 + z1) / 2) === 1, useAt((x0 + x1) / 2, z0 - 1.5) === 1, useAt((x0 + x1) / 2, z1 + 1.5) === 1];
  for (let y = 0; y < H + 1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
    const inCourt = court && x >= cx0 && x < cx1 && z >= cz0 && z < cz1;
    if (inCourt) continue;
    const edge = x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1;
    if (y === H) {   // parapet
      if (!edge && !(court && (x === cx0 - 1 || x === cx1 || z === cz0 - 1 || z === cz1) && x >= cx0 - 1 && x <= cx1 && z >= cz0 - 1 && z <= cz1)) continue;
      const along = (x === x0 || x === x1 - 1) ? z : x;
      if (((along + 64) % 3) === 1) continue;
      G.set(G.ci(x + 0.5), G.cj(y + 0.5), G.ck(z + 0.5), trim);
      continue;
    }
    let m = wall;
    if (edge) {
      const fy = y % 4;
      const along = (x === x0 || x === x1 - 1) ? z - z0 : x - x0;
      const len = (x === x0 || x === x1 - 1) ? d : w;
      if (y > 0 && fy === 0) m = trim;
      else if (y >= 4 && (fy === 1 || fy === 2) && along % 3 === 1 && along > 0 && along < len - 1) m = C.window;
      else if (y >= 4 && fy === 3 && along % 3 === 1 && along > 0 && along < len - 1) m = trim;
      else if (y < 3 && along === Math.floor(len / 2) && hash2(x0 + along, z0) < 0.9) m = y < 2 ? C.door : trim;
    }
    G.set(G.ci(x + 0.5), G.cj(y + 0.5), G.ck(z + 0.5), m);
  }
  // jharokha balconies onto roads
  const jh = (bx, bz, nx, nz, fl) => {
    const yb = fl * 4 + 1;
    for (let a = -1; a <= 1; a++) for (let y = yb; y < yb + 3; y++) {
      const px = bx + nz * a + nx, pz = bz + nx * a + nz;
      const mm = y === yb ? trim : y === yb + 2 ? trim : (a === 0 ? C.window : wall);
      G.set(G.ci(px + 0.5), G.cj(y + 0.5), G.ck(pz + 0.5), mm);
    }
    for (let a = -2; a <= 2; a++) { const px = bx + nz * a + nx, pz = bz + nx * a + nz; G.set(G.ci(px + 0.5), G.cj(yb + 3.5), G.ck(pz + 0.5), trim); }
  };
  if (floors >= 2) {
    for (let fl = 1; fl < floors; fl++) {
      if (roadSide[0]) for (let z = z0 + 3; z < z1 - 2; z += 6) jh(x0, z, -1, 0, fl);
      if (roadSide[1]) for (let z = z0 + 3; z < z1 - 2; z += 6) jh(x1 - 1, z, 1, 0, fl);
      if (roadSide[2]) for (let x = x0 + 3; x < x1 - 2; x += 6) jh(x, z0, 0, -1, fl);
      if (roadSide[3]) for (let x = x0 + 3; x < x1 - 2; x += 6) jh(x, z1 - 1, 0, 1, fl);
    }
  }
  // rooftop life
  const r2 = hash2(x1 * 5, z1 * 11), r3 = hash2(x0 * 17, z1 * 3);
  if (!opt.noRoof) {
    if (r2 < 0.3 && w >= 8 && d >= 8) {   // barsati (rooftop room)
      const bx = x0 + 1, bz = z0 + 1;
      for (let y = H; y < H + 4; y++) for (let z = bz; z < bz + 4; z++) for (let x = bx; x < bx + 4; x++) {
        const e = x === bx || x === bx + 3 || z === bz || z === bz + 3;
        if (y === H + 3) { G.set(G.ci(x + 0.5), G.cj(y + 0.5), G.ck(z + 0.5), trim); continue; }
        if (e) G.set(G.ci(x + 0.5), G.cj(y + 0.5), G.ck(z + 0.5), (x === bx + 2 && z === bz + 3 && y < H + 2) ? C.door : wall);
      }
    } else if (r2 < 0.42 && w >= 8 && d >= 8) {
      chhatriW(x1 - 3, H, z0 + 3, 0.32, C.white, trim, wall);
    }
    if (r3 < 0.32) {   // cooking fire on the roof
      const fx = x0 + 2 + Math.floor(hash2(x0, z1) * (w - 4)), fz = z1 - 2;
      if (!court || fz < cz0 - 1 || fz > cz1) {
        G.set(G.ci(fx + 0.5), G.cj(H + 0.5), G.ck(fz + 0.5), C.terracotta);
        G.set(G.ci(fx + 1.5), G.cj(H + 0.5), G.ck(fz + 0.5), C.coal);
        G.set(G.ci(fx + 1.5), G.cj(H + 1.5), G.ck(fz + 0.5), C.fire);
        SMOKE_SRC.push([fx + 2, H + 2, fz + 0.5]);
      }
    }
    if (r3 > 0.55 && w >= 7) {   // washing on a line
      const lz = z0 + 2, cols = [C.clothR, C.clothS, C.clothB, C.clothY, C.clothW, C.clothP, C.clothG];
      for (let x = x0 + 2; x < x1 - 2; x++) {
        if (hash2(x, lz) < 0.3) continue;
        const cm = cols[Math.floor(hash2(x * 3, lz) * cols.length)];
        G.set(G.ci(x + 0.5), G.cj(H + 2.5), G.ck(lz + 0.5), cm);
        if (hash2(x, lz * 5) < 0.5) G.set(G.ci(x + 0.5), G.cj(H + 1.5), G.ck(lz + 0.5), cm);
      }
      G.set(G.ci(x0 + 1.5), G.cj(H + 0.5), G.ck(lz + 0.5), C.woodD); G.set(G.ci(x0 + 1.5), G.cj(H + 1.5), G.ck(lz + 0.5), C.woodD); G.set(G.ci(x0 + 1.5), G.cj(H + 2.5), G.ck(lz + 0.5), C.woodD);
    }
    // spots for people on roofs
    ROOF_SPOTS.push([x0 + w * (court ? 0.65 : 0.3), H, z0 + d * (court ? 0.15 : 0.72)]);
  }
  if (court) {
    if (hash2(cx0, cz0) < 0.6) TREES.push([(cx0 + cx1) / 2, (cz0 + cz1) / 2, 'neemS']);
    else { for (let z = cz0 + 1; z < cz1 - 1; z++) for (let x = cx0 + 1; x < cx1 - 1; x++) G.set(G.ci(x + 0.5), GJ0, G.ck(z + 0.5), (x + z) % 2 ? C.buff : C.buff2); }
  }
}

// Agra's Jama Masjid: courtyard mosque with zig-zag striped domes
function jamaMasjid(x0, z0) {
  const W = 46, D = 42;
  const cx = x0 + W / 2, cz = z0 + D / 2;
  markRect(x0 - 2, z0 - 2, x0 + W + 2, z0 + D + 2, 3);
  fillW(x0, 0, z0, x0 + W, 3, z0 + D, (x, y, z) => (y < 2 ? ((Math.floor(x - x0) % 8 === 0 || Math.floor(z - z0) % 8 === 0) ? C.sand3 : C.buff) : 0));
  // courtyard cloister walls
  fillW(x0, 2, z0, x0 + W, 10, z0 + D, (x, y, z) => {
    const lx = x - x0, lz = z - z0;
    const ring = lx < 3 || lx > W - 3 || lz < 3 || lz > D - 3;
    if (!ring) return 0;
    const outer = lx < 1 || lx > W - 1 || lz < 1 || lz > D - 1;
    if (y >= 8) return (y < 9 || (outer && Math.floor((lx + lz) / 1.5) % 2 === 0)) ? C.sand : 0;
    if (!outer) { const al = (lx < 3 || lx > W - 3) ? lz : lx; if (y < archY(Math.abs(al - 3 * Math.round(al / 3)), 4, 1.2)) return -1; }
    return (y === 7 || y === 2) ? C.sandWhite : C.sand;
  });
  // prayer hall on the west side
  fillW(x0 + 2, 2, z0 + 3, x0 + 15, 16, z0 + D - 3, (x, y, z) => {
    const lx = x - x0, lz = z - cz, alz = Math.abs(lz);
    if (lx > 14 || alz > 18) return 0;
    if (y < 14) {
      if (lx > 12) {
        const pish = alz < 5;
        if (pish && y < archY(alz, 7, 3.6)) return -1;
        if (!pish && y < archY(Math.abs(alz - 4 * Math.round(alz / 4)), 4, 1.5)) return -1;
        if (pish && y < archY(alz, 7, 3.6) + 1.2) return C.sandWhite;
        if (y === 13 || (alz > 4.5 && alz < 5.5)) return C.sandWhite;
      }
      if (alz <= 5 && y >= 12) return C.sand;
      return y >= 12 && alz > 5 ? 0 : C.sand;
    }
    if (y < 16 && alz < 5 && lx > 12) return Math.floor(alz / 1.5) % 2 ? 0 : C.sand;
    return 0;
  });
  domeW(x0 + 7, 12, cz, 6.2, C.sand, C.gold, true);
  domeW(x0 + 7, 12, cz - 12, 4.4, C.sand, C.gold, true);
  domeW(x0 + 7, 12, cz + 12, 4.4, C.sand, C.gold, true);
  // corner kiosks and east gateway
  for (const [kx, kz] of [[x0 + 2, z0 + 2], [x0 + W - 2, z0 + 2], [x0 + 2, z0 + D - 2], [x0 + W - 2, z0 + D - 2]]) {
    fillW(kx - 2, 2, kz - 2, kx + 2, 13, kz + 2, () => C.sand);
    chhatriW(kx, 13, kz, 0.38, C.marble, C.sandWhite, C.sand);
  }
  fillW(x0 + W - 3, 0, cz - 7, x0 + W + 6, 18, cz + 7, (x, y, z) => {
    const lx = x - (x0 + W), alz = Math.abs(z - cz);
    if (lx > 1) { // stairs down to the plaza
      const top = 2 - Math.floor((lx - 1) / 1.6);
      return (y < top && alz < 6) ? C.buff : 0;
    }
    if (alz > 6.5) return 0;
    if (y < 16) {
      if (alz < 3 && y < archY(alz, 7, 3)) return -1;
      if (alz < 3.8 && y < archY(alz, 7, 3) + 1.2) return C.sandWhite;
      return (y === 15 || y === 2) ? C.sandWhite : C.sand;
    }
    return (Math.floor(alz / 1.5) % 2 === 0) ? C.sand : 0;
  });
  chhatriW(x0 + W - 1, 16, cz - 5, 0.32, C.marble, C.sandWhite, C.sand);
  chhatriW(x0 + W - 1, 16, cz + 5, 0.32, C.marble, C.sandWhite, C.sand);
  flagPole(x0 + W - 1, 18, cz, 5, 1);
}

function tree(x, z, kind) {
  const y0 = 0;
  const s = hash2(Math.floor(x * 3), Math.floor(z * 7));
  if (kind === 'banyan') {
    const R0 = 7 + s * 3, H0 = 7 + s * 2;
    fillW(x - R0 - 2, y0, z - R0 - 2, x + R0 + 2, y0 + H0 + 6, z + R0 + 2, (px, py, pz) => {
      const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz), h = py - y0;
      if (d < 1.6 && h < H0) return C.trunk;
      // aerial roots
      if (h < H0 && d > 2.5 && d < R0 - 1 && hash2(Math.floor(px), Math.floor(pz)) < 0.035) return C.trunk;
      const e = Math.hypot(dx / R0, (h - H0 - 1.5) / 3.6, dz / R0) + (vnoise(px * 0.35, pz * 0.35 + h * 0.3) - 0.5) * 0.5;
      if (e < 1 && h >= H0 - 2) return hash3(Math.floor(px), Math.floor(py), Math.floor(pz)) < 0.3 ? C.neem : C.banyan;
      return 0;
    });
    return;
  }
  const small = kind === 'neemS';
  const R0 = small ? 2.6 + s : 3.4 + s * 1.8, H0 = small ? 3 : 4 + Math.floor(s * 2);
  fillW(x - R0 - 1, y0, z - R0 - 1, x + R0 + 1, y0 + H0 + R0 * 2 + 1, z + R0 + 1, (px, py, pz) => {
    const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz), h = py - y0;
    if (d < 0.75 && h < H0 + 1) return C.trunk;
    const e = Math.hypot(dx / R0, (h - H0 - R0 * 0.8) / (R0 * 0.85), dz / R0) + (vnoise(px * 0.45 + 9, pz * 0.45 + h * 0.4) - 0.5) * 0.55;
    if (e < 1) return hash3(Math.floor(px), Math.floor(py), Math.floor(pz)) < 0.35 ? C.neem2 : C.neem;
    return 0;
  });
}

function bazaarStall(x0, z0, x1, z1, facing) {
  // awning on poles in front of shops, goods below; facing = +1 (awning extends to +z) or -1
  const cols = [C.clothR, C.clothS, C.clothB, C.clothG, C.clothP, C.clothY, C.clothV];
  const c1 = cols[Math.floor(hash2(x0, z0) * cols.length)], c2 = hash2(x0, z0 * 3) < 0.5 ? C.clothW : cols[Math.floor(hash2(x0 * 5, z0) * cols.length)];
  for (let x = x0; x < x1; x++) for (let a = 0; a < 3; a++) {
    const z = facing > 0 ? z0 + a : z0 - a;
    const y = 5 - Math.floor(a * 0.7);
    G.set(G.ci(x + 0.5), G.cj(y + 0.5), G.ck(z + 0.5), ((x - x0) % 2 === 0) ? c1 : c2);
    if (a === 2 && (x === x0 || x === x1 - 1)) for (let py = 0; py < y; py++) G.set(G.ci(x + 0.5), G.cj(py + 0.5), G.ck(z + 0.5), C.woodD);
  }
  // goods: heaps of spice / cloth / pots on a low counter
  const goods = [[C.clothS, C.flowerO, C.clothR], [C.clothB, C.clothP, C.clothW], [C.terracotta, C.terracotta, C.rose], [C.clothY, C.flowerO, C.grass]][Math.floor(hash2(x1, z0) * 4)];
  for (let x = x0 + 1; x < x1 - 1; x++) {
    const z = facing > 0 ? z0 : z0;
    G.set(G.ci(x + 0.5), G.cj(0.5), G.ck(z + 0.5), C.woodD);
    if (hash2(x, z0 * 3) < 0.8) G.set(G.ci(x + 0.5), G.cj(1.5), G.ck(z + 0.5), goods[(x - x0) % 3]);
  }
  STALLS.push([(x0 + x1) / 2, z0 + facing * 2.2, facing]);
}

function buildCity() {
  buildUseMap();
  jamaMasjid(-190, -12);
  // plaza in front of the Jama Masjid
  markRect(-142, -14, -120, 34, 1);
  // ------------- havelis on a jittered lot grid
  const xs = [], zs = [];
  for (let x = -212; x < 212;) { const w = RI(8, 14); xs.push([x, x + w]); x += w + 2; }
  for (let z = -178; z < 178;) { const d = RI(8, 14); zs.push([z, z + d]); z += d + 2; }
  for (const [x0, x1] of xs) for (const [z0, z1] of zs) {
    let r = [x0, z0, x1, z1];
    let ok = rectFree(...r);
    for (let it = 0; it < 14 && !ok; it++) {
      // move in the edge with the most blocked cells
      const cnt = [0, 0, 0, 0];
      for (let z = r[1]; z < r[3]; z++) { if (useAt(r[0] + 0.5, z + 0.5)) cnt[0]++; if (useAt(r[2] - 0.5, z + 0.5)) cnt[2]++; }
      for (let x = r[0]; x < r[2]; x++) { if (useAt(x + 0.5, r[1] + 0.5)) cnt[1]++; if (useAt(x + 0.5, r[3] - 0.5)) cnt[3]++; }
      const mx = Math.max(...cnt);
      if (mx === 0) { r = [r[0] + 1, r[1] + 1, r[2] - 1, r[3] - 1]; }
      else { const e = cnt.indexOf(mx); if (e === 0) r[0]++; else if (e === 1) r[1]++; else if (e === 2) r[2]--; else r[3]--; }
      if (r[2] - r[0] < 6 || r[3] - r[1] < 6) break;
      ok = rectFree(...r);
    }
    if (!ok) continue;
    const front = r[3] > 150 || r[1] < -150 || r[0] > 165;
    const nearTaj = Math.abs(r[0] + 4) < 110 && r[1] > 92 && r[1] < 140;
    haveli(r[0], r[1], r[2], r[3], { floors: front ? (hash2(r[0], r[1]) < 0.5 ? 1 : 2) : nearTaj ? (hash2(r[0], r[1]) < 0.5 ? 2 : 3) : undefined });
    markRect(r[0], r[1], r[2], r[3], 4);
  }
  // lanes = the gaps between lots (record walkable segments)
  for (let n = 0; n < xs.length - 1; n++) {
    const lx = xs[n][1] + 1;
    let run = null;
    for (let z = -178; z < 178; z++) {
      const ok = [0, 1, 2].includes(useAt(lx, z + 0.5)) && !G.wget(lx, 0.5, z + 0.5) && !G.wget(lx, 1.5, z + 0.5);
      if (ok) { if (!run) run = [z + 0.5, z + 0.5]; else run[1] = z + 0.5; }
      if ((!ok || z === 177) && run) { if (run[1] - run[0] > 14) LANES.push([[lx, run[0] + 1], [lx, run[1] - 1]]); run = null; }
    }
  }
  for (let n = 0; n < zs.length - 1; n++) {
    const lz = zs[n][1] + 1;
    let run = null;
    for (let x = -212; x < 212; x++) {
      const ok = [0, 1, 2].includes(useAt(x + 0.5, lz)) && !G.wget(x + 0.5, 0.5, lz) && !G.wget(x + 0.5, 1.5, lz);
      if (ok) { if (!run) run = [x + 0.5, x + 0.5]; else run[1] = x + 0.5; }
      if ((!ok || x === 211) && run) { if (run[1] - run[0] > 14) LANES.push([[run[0] + 1, lz], [run[1] - 1, lz]]); run = null; }
    }
  }
  for (const [[ax, az], [bx, bz]] of LANES) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az));
    for (let t = 0; t <= n; t++) { const x = lerp(ax, bx, t / n), z = lerp(az, bz, t / n); const i = G.ci(x), k = G.ck(z); if (USE[k * G.nx + i] === 0) USE[k * G.nx + i] = 2; }
  }
  // ------------- bazaar stalls along the avenue (both sides)
  for (let x = -150; x < 160; x += RI(6, 9)) {
    if (Math.abs(x) < 10 || Math.abs(x - 59) < 7 || Math.abs(x + 57) < 6 || Math.abs(x - 96) < 7 || Math.abs(x + 92) < 6 || Math.abs(x + 147) < 6) continue;
    const w = RI(4, 6);
    bazaarStall(x, BAZAAR_Z0, x + w, BAZAAR_Z0 + 1, 1);
    if (hash2(x, 99) < 0.85) bazaarStall(x + 1, BAZAAR_Z1 - 1, x + w + 1, BAZAAR_Z1, -1);
  }
  // pavement colours of roads and lanes
  for (let k = 0; k < G.nz; k++) for (let i = 0; i < G.nx; i++) {
    const c = k * G.nx + i;
    if (USE[c] === 1 && G.get(i, GJ0, k) === C.earth) G.set(i, GJ0, k, hash2(i, k) < 0.5 ? C.lane : C.earth);
  }
  // ------------- the far banks: huts, laundry spread on the ground, drying lines
  const clothCols = [C.clothR, C.clothS, C.clothB, C.clothY, C.clothW, C.clothW, C.clothP, C.clothG, C.clothV];
  for (let n = 0; n < 900; n++) {
    const x = Math.floor(R(-210, 210)), z = Math.floor(R(-176, 176));
    const ri = riverInfo(x, z);
    if (!ri || ri.side > 0 || ri.d < ri.hw + 7.5 || !inIsland(x, z) || islandQ(x, z) > 0.955) continue;
    const w = RI(5, 8), d = RI(5, 7);
    if (rng() < 0.45 && rectFree(x, z, x + w, z + d)) {
      haveli(x, z, x + w, z + d, { floors: 1, noRoof: rng() < 0.5 });
      markRect(x - 1, z - 1, x + w + 1, z + d + 1, 4);
    } else if (rectFree(x, z, x + 3, z + 5)) {
      const cm = clothCols[Math.floor(rng() * clothCols.length)];
      for (let a = 0; a < 3; a++) for (let b = 0; b < 5; b++) if (hash2(x + a, z + b) < 0.9) G.set(G.ci(x + a + 0.5), GJ0, G.ck(z + b + 0.5), (b % 2 && rng() < 0.4) ? C.clothW : cm);
      markRect(x, z, x + 3, z + 5, 4);
    }
  }
  // ------------- trees
  const treeTry = [[-118, 28, 'banyan'], [-30, 122, 'banyan'], [128, 118, 'banyan'], [-170, 60, 'banyan'], [150, -60, 'banyan'], [120, 30, 'neem'],
    [-110, 70, 'neem'], [-125, 8, 'neem'], [-136, -4, 'neem'], [30, 125, 'neem'], [-80, 126, 'neem'], [105, -100, 'neem'], [140, -20, 'neem'], [-60, 166, 'neem'], [10, 168, 'neem'], [80, 160, 'neem']];
  for (const [x, z, k] of treeTry) TREES.push([x, z, k]);
  for (let n = 0; n < 260; n++) {
    const x = R(-205, 205), z = R(-170, 170);
    if (useAt(x, z) !== 0) continue;
    let ok = true;
    for (let dz = -3; dz <= 3 && ok; dz++) for (let dx = -3; dx <= 3; dx++) { const u = useAt(x + dx, z + dz); if (u !== 0 || G.wget(x + dx, 0.5, z + dz)) { ok = false; break; } }
    if (ok) { TREES.push([x, z, rng() < 0.15 ? 'banyan' : 'neem']); markRect(Math.floor(x) - 3, Math.floor(z) - 3, Math.floor(x) + 4, Math.floor(z) + 4, 4); }
  }
  // trees on the far banks
  for (let n = 0; n < 400; n++) {
    const x = R(-210, 210), z = R(-175, 175);
    const ri = riverInfo(x, z);
    if (!ri || ri.side > 0 || ri.d < ri.hw + 6 || ri.d > ri.hw + 30 || !inIsland(x, z) || islandQ(x, z) > 0.94) continue;
    if (G.wget(x, 0.5, z)) continue;
    if (rng() < 0.5) TREES.push([x, z, rng() < 0.2 ? 'banyan' : 'neem']);
  }
  for (const [x, z, k] of TREES) tree(x, z, k);
  // ------------- washing stones at the ghats
  for (let n = 0; n < RIV.length; n += 6) {
    const r = RIV[n];
    for (const sd of [1, -1]) {
      const off = r.hw - 1.4;
      const x = r.x - r.tz * off * sd, z = r.z + r.tx * off * sd;
      if (!inIsland(x, z) || islandQ(x, z) > 0.95) continue;
      const gz = ghatZone(r.s, sd, x, z);
      if (!gz) continue;
      if (hash2(n, sd + 5) > 0.45) continue;
      fillW(x - 0.5, -5, z - 0.5, x + 1.5, WATER_Y + 0.7, z + 1.5, (px, py, pz) => (py < WATER_Y + 0.7 ? C.wetstone : 0));
      GHAT_SPOTS.push([x, z, -r.tz * sd, r.tx * sd, r.s]);
    }
  }
}

/* ============================ paint, fill, decorate ========================= */
const PALS = {
  grass: [0x58c844, 0x4fbf46, 0x68d24c, 0x5ac24e, 0x74d654, 0x62c84a],
  forest: [0x3b9a3c, 0x34893a, 0x44a843],
  meadow: [0x86de58, 0x92e262, 0x78d550],
  sand: [0xf4e3b2, 0xf0dca4, 0xf8ebc4, 0xeedaa0],
  wet: [0xe7d49a, 0xdcc78e, 0xe2cf96],
  bed: [0xd8c898, 0xb9b08a, 0x9fb59a, 0xc8bc90],
  rock: [0x8a8f98, 0x7b808a, 0x969ba4, 0x70757f],
  snow: [0xf7fbff, 0xe9f3ff, 0xdfecff, 0xf2f7ff],
  ice: [0xcdefff, 0xb4e4fb, 0xa6dcf6, 0xc2eaff],
  plaza: [0xe3dccb, 0xd8d0bc, 0xece6d6, 0xdcd4c0],
  farmSoil: [0x6b4a30, 0x5f4029],
  crops: [0x6fd13a, 0xd8cf3a, 0x9a5ad0, 0xe8923a, 0x50c050, 0x8ae04a],
  wall: [0xa9c08c, 0x9bb37f, 0xb7cc9a],
  path: [0xdfcda4, 0xd2bf94, 0xe7d7b0],
  dirt: [0x8a5c38, 0x7c5232, 0x94683f],
  lawn: [0x7ee05a, 0x72d452, 0x88e664],
};
const pickp = (arr, x, y, z, s = 0) => arr[Math.floor(hash3(x, y, z, s) * arr.length) % arr.length];
const FLOWER_COLS = [0xffd84a, 0xffffff, 0xb07cff, 0xff7fb0, 0xff9a3a, 0xfff2a0, 0xe0d0ff];

/* reserved discs where trees must not grow */
const RES = [];
function buildReserve() {
  const R = (o, r) => RES.push({ x: o.x, z: o.z, r });
  R(LAY.plaza, 22); R(LAY.build, LAY.build.r + 6); R(LAY.museum, LAY.museum.r + 5); R(LAY.agora, LAY.agora.r + 6); R(LAY.chess, LAY.chess.r + 4);
  R(LAY.solar, LAY.solar.r + 6); R(LAY.elevator, 20); R(LAY.driver, 22); R(LAY.farms, 22); R(LAY.valley.clear, LAY.valley.clear.r);
  for (const a of LAY.arco) R(a, 17);
}
const inReserve = (x, z, pad = 0) => { for (const r of RES) if (Math.hypot(x - r.x, z - r.z) < r.r + pad) return true; return false; };
const inPlateau = (x, z) => Math.hypot(x / 43, (z + 20) / 35) < 0.92;
const PATHS = [
  [[0, 14], [0, 28], [-8, 30]],
  [[-22, -50], [-26, -30], [-24, -10], [-24, 8], [-26, 10]],
  [[0, 14], [14, 12], [30, 10], [52, 4]],
  [[0, 3], [-24, 4], [-40, 8], [-58, 6]],
  [[52, 4], [78, 8], [100, 20]],
  [[-62, -26], [-58, -10], [-44, -4]],
  [[66, -24], [60, -12], [52, 4]],
  [[100, 20], [118, 30], [126, 34]],
  [[-58, 6], [-80, 14], [-100, 30], [-136, 46]],
];
const pathD = (() => {
  const arr = new Float32Array(NC).fill(99);
  for (const p of PATHS) {
    const c = sampleCurve(p.map(q => [q[0], 0, q[1]]), false, 0.7);
    for (const q of c.pts) {
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
        const gx = Math.floor(q.x + OX) + dx, gz = Math.floor(q.z + OZ) + dz; if (!inGrid(gx, gz)) continue;
        const d = Math.hypot(gx + 0.5 - OX - q.x, gz + 0.5 - OZ - q.z); const k = ci(gx, gz); if (d < arr[k]) arr[k] = d;
      }
    }
  }
  return arr;
})();

/* terraces on the east mountain flank */
function terraceFarms() {
  const F = LAY.farms;
  for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) {
    const i = ci(gx, gz); if (HT[i] < -900) continue;
    const x = gx - OX + 0.5, z = gz - OZ + 0.5, d = Math.hypot((x - F.x) / F.rx, (z - F.z) / F.rz);
    if (d > 1) continue;
    const w = 1 - smooth(0.82, 1.0, d);
    const f = clamp((F.z + F.rz - z + 2.2 * Math.sin(x * 0.09)) / (2 * F.rz), 0, 1);
    const q = Math.round((10 + f * 20) / 2) * 2;
    HT[i] = Math.round(lerp(HT[i], q, w));
    if (w > 0.5 && SURF[i] !== S.WATER) SURF[i] = S.FARM;
  }
}

function paintSurface() {
  const gl = LAY.glacier;
  for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) {
    const i = ci(gx, gz); if (HT[i] < -900) continue;
    const x = gx - OX + 0.5, z = gz - OZ + 0.5, h = HT[i];
    if (SURF[i] === S.WATER) continue;
    let t = SURF[i];
    if (t === S.GRASS) {
      const fm = NZ.fbm2(x / 34 + 40, z / 34 - 10, 3);
      if (fm > 0.12) t = S.FOREST; else if (fm < -0.18) t = S.MEADOW;
    }
    /* slope */
    let slope = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = gx + dx, nz = gz + dz; if (inGrid(nx, nz) && HT[ci(nx, nz)] > -900) slope = Math.max(slope, Math.abs(HT[ci(nx, nz)] - h)); }
    if (h >= 22 && t !== S.FARM && t !== S.SAND) {
      const n = NZ.n2(x / 9 + 3, z / 9 - 7);
      if (h >= 37 + n * 3) t = S.SNOW; else if (h >= 31 + n * 4) t = (slope >= 2 && n < 0.2) ? S.ROCK : S.SNOW; else if (slope >= 2 && h > 18) t = S.ROCK; else if (h >= 26) t = S.MEADOW;
    } else if (slope >= 3 && h > 12) t = S.ROCK;
    /* glacier tongue */
    {
      const a = [-50, -63], b = [-40, -37];
      const vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz;
      const tt = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / L2, 0, 1);
      const px = a[0] + vx * tt + 3 * Math.sin(tt * 7), pz = a[1] + vz * tt;
      const d = Math.hypot(x - px, z - pz), wid = lerp(11, 4.5, tt) + 2 * NZ.n2(x / 6, z / 6);
      if (d < wid && h >= 17) t = S.ICE;
      else if (d < wid + 2.5 && h >= 17 && t !== S.ROCK) t = S.SNOW;
    }
    /* plaza + paths */
    const pd = Math.hypot(x - LAY.plaza.x, z - LAY.plaza.z);
    if (pd < LAY.plaza.r) t = S.PLAZA;
    else if (pathD[i] < 1.35 && t !== S.SNOW && t !== S.ICE && t !== S.ROCK && t !== S.FARM) t = S.PATH;
    SURF[i] = t;
  }
}

/* --------------------------------------------------------------- the fill */
const G = new VB(GX, GY, GZ);
function surfaceColor(x, z, h, t, gx, gz) {
  const hs = hash3(gx, 0, gz, 3);
  switch (t) {
    case S.GRASS: return pickp(PALS.grass, gx, 0, gz);
    case S.FOREST: return pickp(PALS.forest, gx, 0, gz);
    case S.MEADOW: {
      if (hs < 0.07) return pickp(FLOWER_COLS, gx, 1, gz);
      return pickp(PALS.meadow, gx, 0, gz);
    }
    case S.SAND: return h >= 1 ? pickp(PALS.sand, gx, 0, gz) : pickp(PALS.wet, gx, 0, gz);
    case S.ROCK: return pickp(PALS.rock, gx, 0, gz);
    case S.SNOW: return pickp(PALS.snow, gx, 0, gz);
    case S.ICE: return NZ.n2(x / 5 + 2, z / 2.5) > 0.32 ? 0x4aaee0 : pickp(PALS.ice, gx, 0, gz);
    case S.WATER: return h <= 0 ? pickp(PALS.bed, gx, 0, gz) : pickp(PALS.bed, gx, 0, gz);
    case S.PLAZA: {
      const d = Math.hypot(x - LAY.plaza.x, z - LAY.plaza.z), a = Math.atan2(z - LAY.plaza.z, x - LAY.plaza.x);
      if (Math.abs(d - 15.2) < 0.7 || Math.abs(d - 9.5) < 0.5) return 0xe8b84a;
      if (d > LAY.plaza.r - 1.5) return 0xb8ae98;
      if (d < 9 && (Math.round(a * 8 / Math.PI) % 2 === 0) && d > 3) return 0xcfc6b0;
      return pickp(PALS.plaza, gx, 0, gz);
    }
    case S.FARM: { const row = (gz % 4 === 0) ? 0 : 1; if (row === 0) return pickp(PALS.farmSoil, gx, 0, gz); const k = Math.floor((gx + gz * 0.0) / 4) % PALS.crops.length; return PALS.crops[Math.abs(k + Math.floor(hash2(Math.floor(gx / 4), Math.floor(h / 3)) * 5)) % PALS.crops.length]; }
    case S.PATH: return pickp(PALS.path, gx, 0, gz);
    case S.LAWN: return pickp(PALS.lawn, gx, 0, gz);
    case S.STONE: return pickp(PALS.plaza, gx, 0, gz);
    default: return pickp(PALS.grass, gx, 0, gz);
  }
}
function fillColumns() {
  const d = G.d, sx = G.sx, sy = G.sy;
  for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) {
    const i = ci(gx, gz), top = HT[i]; if (top < -900) continue;
    const bot = BT[i], x = gx - OX + 0.5, z = gz - OZ + 0.5, t = SURF[i];
    for (let y = bot; y < top; y++) {
      const dd = top - 1 - y, gy = y + OY; let c;
      if (dd === 0) c = surfaceColor(x, z, top, t, gx, gz);
      else if (t === S.FARM && dd <= 2) c = pickp(PALS.wall, gx, y, gz);
      else if (t === S.SNOW && dd <= 1) c = pickp(PALS.snow, gx, y, gz);
      else if (t === S.ICE && dd <= 3) c = pickp(PALS.ice, gx, y, gz);
      else if (t === S.PLAZA && dd <= 2) c = pickp(PALS.wall, gx, y, gz);
      else if (t === S.SAND && dd <= 2) c = pickp(PALS.wet, gx, y, gz);
      else if ((t === S.ROCK) && dd <= 2) c = pickp(PALS.rock, gx, y, gz);
      else if (dd <= 2 && t !== S.WATER) c = pickp(PALS.dirt, gx, y, gz);
      else if (dd <= 3 && t === S.WATER) c = pickp(PALS.bed, gx, y, gz);
      else c = strataColor(x, y, z);
      d[gx + sx * (gy + sy * gz)] = V(c);
    }
  }
}

/* ------------------------------------------------------------- vegetation */
const greens = [0x4fbf46, 0x3fae44, 0x62cc4c, 0x35a043];
function put(gx, y, gz, c) { G.setIfEmpty(gx, y + OY, gz, V(c)); }
function plantOak(gx, gz, r, big = 1) {
  const top = HT[ci(gx, gz)], th = 3 + Math.floor(r() * 3 * big), cr = 2.3 + r() * 1.3 * big;
  const bl = r() < 0.12 ? pick(r, [0xff9ec4, 0xffd3e4, 0xffffff, 0xffc34a]) : null;
  for (let k = 0; k < th; k++) put(gx, top + k, gz, k > 0 && k < 2 && r() < 0.5 ? 0x7a5636 : 0x6b4a2e);
  const cy = top + th + 0.6;
  for (let z = Math.floor(gz - cr); z <= gz + cr; z++) for (let y = Math.floor(cy - cr); y <= cy + cr; y++) for (let x = Math.floor(gx - cr); x <= gx + cr; x++) {
    const dx = x - gx, dy = (y - cy) / 0.82, dz = z - gz; const dd = Math.hypot(dx, dy, dz);
    if (dd > cr + (hash3(x, y, z, 5) - 0.5) * 0.7) continue;
    const lt = clamp((y - cy) / cr * 0.5 + 0.5, 0, 1);
    let c = bl && hash3(x, y, z, 8) < 0.55 ? bl : mixHex(0x2f8e3c, 0x7bd84c, lt * 0.85 + hash3(x, y, z, 9) * 0.25);
    G.setIfEmpty(x, y + OY, z, V(c));
  }
}
function plantConifer(gx, gz, r, h = 0) {
  const top = HT[ci(gx, gz)], H = h || 6 + Math.floor(r() * 5), snowy = top > 22;
  for (let k = 0; k < 3; k++) put(gx, top + k, gz, 0x5a3f28);
  for (let y = 2; y < H + 2; y++) {
    const rr = Math.max(0, (1 - (y - 2) / (H + 1)) * (2.6 + H * 0.12));
    for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, z) <= rr) {
      const c = snowy && hash3(gx + x, y, gz + z, 4) < 0.35 ? 0xe9f3ff : mixHex(0x1f6b4a, 0x3fae6a, hash3(gx + x, y, gz + z, 6) * 0.8);
      put(gx + x, top + y, gz + z, c);
    }
  }
  put(gx, top + H + 2, gz, 0x3fae6a);
}
function plantRedwood(gx, gz, r) {
  const top = HT[ci(gx, gz)], H = 20 + Math.floor(r() * 12);
  for (let k = 0; k < H; k++) { const wd = k < 8 ? [-1, 0, 1] : [0, 1]; for (const dz of wd) for (const dx of wd) put(gx + dx, top + k, gz + dz, (k + dx + dz) % 3 === 0 ? 0x8f4a30 : 0xa05a38); }
  const cy0 = 7;
  for (let y = cy0; y < H + 4; y++) {
    const f = (y - cy0) / (H + 4 - cy0), rr = (1 - f) * 5.2 + 0.6;
    for (let z = -6; z <= 6; z++) for (let x = -6; x <= 6; x++) {
      const dd = Math.hypot(x, z); if (dd > rr + (hash3(gx + x, y, gz + z, 3) - 0.5) * 1.4) continue;
      if (dd < rr * 0.35 && y < H) { if (!(x === 0 && z === 0)) continue; }
      put(gx + x, top + y, gz + z, mixHex(0x1d6a3a, 0x4cae52, hash3(gx + x, y, gz + z, 5) * 0.7 + f * 0.25));
    }
  }
}
function plantPalm(gx, gz, r) {
  const top = HT[ci(gx, gz)], H = 5 + Math.floor(r() * 3), lean = r() * TAU;
  let px = gx, pz = gz;
  for (let k = 0; k < H; k++) { px = gx + Math.round(Math.cos(lean) * k * 0.28); pz = gz + Math.round(Math.sin(lean) * k * 0.28); put(px, top + k, pz, k % 2 ? 0x9a7a4a : 0x8a6a3e); }
  for (let a = 0; a < 6; a++) {
    const an = a / 6 * TAU;
    for (let k = 1; k <= 4; k++) put(px + Math.round(Math.cos(an) * k), top + H - 1 + (k > 2 ? -1 : 0) + (k > 3 ? -1 : 0), pz + Math.round(Math.sin(an) * k), k > 3 ? 0x3aa84a : 0x4fc050);
  }
  put(px, top + H, pz, 0x4fc050);
}
function plantBush(gx, gz, r) {
  const top = HT[ci(gx, gz)];
  const c = r() < 0.2 ? pick(r, [0xff8fb8, 0xffd84a, 0xffffff, 0xb07cff]) : pick(r, [0x3f9f3f, 0x4fbf46]);
  put(gx, top, gz, c); if (r() < 0.6) put(gx + 1, top, gz, c); if (r() < 0.5) put(gx, top + 1, gz, c); if (r() < 0.4) put(gx, top, gz + 1, c);
}
function plantVegetation() {
  const r = rng(2024);
  const vx = LAY.valley.x, vz = LAY.valley.z;
  for (let gz = 2; gz < GZ - 2; gz++) for (let gx = 2; gx < GX - 2; gx++) {
    const i = ci(gx, gz), top = HT[i]; if (top < -900) continue;
    const x = gx - OX + 0.5, z = gz - OZ + 0.5, t = SURF[i], di = -SD[i];
    if (di < 2.5 || t === S.WATER || t === S.PLAZA || t === S.PATH || t === S.FARM || t === S.ICE || t === S.SNOW) continue;
    if (top <= 1) continue;
    if (inReserve(x, z) || inPlateau(x, z)) { continue; }
    /* near water */
    const kn = nidx(gx, gz); if (RV.id[kn] >= 0 && RV.d[kn] < RV.w[kn] / 2 + 2) continue;
    let slope = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) slope = Math.max(slope, Math.abs(HT[ci(gx + dx, gz + dz)] - top));
    if (slope > 2) continue;
    const dv = Math.hypot(x - vx, (z - vz) * 1.3);
    const fm = NZ.fbm2(x / 30 + 12, z / 30 - 8, 3);
    const rr = r();
    if (t === S.SAND) { if (z > 20 && top >= 2 && rr < 0.012 && Math.abs(x) < 80) plantPalm(gx, gz, r); continue; }
    if (dv < 42 && di > 6) {                                          // rewilded valley: giant redwoods + oaks
      const behind = z < LAY.valley.clear.z - 12 || x < LAY.valley.clear.x - 24;
      if (behind && rr < 0.016) plantRedwood(gx, gz, r);
      else if (rr < (behind ? 0.07 : 0.028) && fm > -0.1) plantOak(gx, gz, r, behind ? 1.1 : 0.85);
      else if (rr < 0.09) plantBush(gx, gz, r);
      continue;
    }
    if (top > 17 && top < 30 && rr < 0.07 && fm > -0.2) { plantConifer(gx, gz, r); continue; }
    if (top >= 30) continue;
    if (t === S.FOREST) { if (rr < 0.10) plantOak(gx, gz, r, 0.85); else if (rr < 0.14) plantBush(gx, gz, r); continue; }
    if (rr < 0.010) plantOak(gx, gz, r, 0.85); else if (rr < 0.028) plantBush(gx, gz, r);
  }
  /* flowers standing on meadows */
  for (let gz = 2; gz < GZ - 2; gz++) for (let gx = 2; gx < GX - 2; gx++) {
    const i = ci(gx, gz), top = HT[i]; if (top < 2 || (SURF[i] !== S.MEADOW && SURF[i] !== S.GRASS)) continue;
    const x = gx - OX + 0.5, z = gz - OZ + 0.5; if (inReserve(x, z) || inPlateau(x, z)) continue;
    const hh = hash3(gx, 9, gz, 21);
    if (hh < (SURF[i] === S.MEADOW ? 0.035 : 0.008) && !G.get(gx, top + OY, gz)) G.set(gx, top + OY, gz, V(pickp(FLOWER_COLS, gx, 2, gz)));
  }
}

/* ------------------------------------------------------- cliffs + details */
const exposedN = (x, y, z) => !G.get(x + 1, y, z) || !G.get(x - 1, y, z) || !G.get(x, y + 1, z) || !G.get(x, y - 1, z) || !G.get(x, y, z + 1) || !G.get(x, y, z - 1);
function decorateRock() {
  const sx = G.sx, sy = G.sy, d = G.d;
  for (let gz = 1; gz < GZ - 1; gz++) for (let gx = 1; gx < GX - 1; gx++) {
    const i = ci(gx, gz), top = HT[i]; if (top < -900) continue;
    const bot = BT[i];
    for (let y = bot; y < top - 3; y++) {
      const gy = y + OY, k = gx + sx * (gy + sy * gz);
      if (!d[k]) continue;
      const ex = !d[k + 1] || !d[k - 1] || !d[k + sx * sy] || !d[k - sx * sy] || !d[k + sx] || !d[k - sx];
      if (!ex) continue;
      const x = gx - OX, z = gz - OZ;
      /* glowing cyan fibre veins */
      const vn = NZ.n3(x * 0.062 + 3, y * 0.062, z * 0.062 - 5), mask = NZ2.n3(x * 0.03, y * 0.05 + 4, z * 0.03);
      if (Math.abs(vn) < 0.0115 && mask > 0.08 && y < top - 5) { d[k] = V(hash3(gx, y, gz, 2) < 0.12 ? 0xc8f8ff : 0x1fd2ff, 2); continue; }
      /* moss on ledges */
      if (!d[k + sx * sy] && y > top - 34) { const mn = NZ.n2(x * 0.11 + 5, z * 0.11 + y * 0.13); if (mn > 0.16) { d[k] = V(pickp([0x4f9a3c, 0x62ae44, 0x3f8a38], gx, y, gz)); continue; } }
      /* moss streaks on faces */
      if (y > top - 20 && NZ.n3(x * 0.2, y * 0.3, z * 0.2 + 8) > 0.52) d[k] = V(pickp([0x57a040, 0x468f38], gx, y, gz));
    }
  }
}
function rimCells() {
  const out = [];
  for (let gz = 2; gz < GZ - 2; gz++) for (let gx = 2; gx < GX - 2; gx++) {
    const i = ci(gx, gz); if (HT[i] < -900) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (HT[ci(gx + dx, gz + dz)] < -900) { out.push({ gx, gz, dx, dz }); break; } }
  }
  return out;
}
function decorateRim() {
  const r = rng(555), cells = rimCells();
  /* vines + flowers + roots */
  for (const c of cells) {
    const i = ci(c.gx, c.gz), top = HT[i], bot = BT[i];
    if (r() > 0.1) continue;
    const len = 5 + Math.floor(r() * 22) * (r() < 0.25 ? 1.6 : 1);
    const vx = c.gx + c.dx, vz = c.gz + c.dz;
    const kind = r();
    for (let k = 0; k < len; k++) {
      const y = top - 1 - k; if (y <= bot + 2) break;
      const taper = k > len * 0.7 && r() < 0.5;
      if (taper) continue;
      let col = pick(r, [0x3f9f3f, 0x52b848, 0x2f8a3a]);
      if (r() < 0.12 + 0.2 * (k / len)) col = pick(r, [0xffffff, 0xb07cff, 0xffd34a, 0xd7b5ff, 0xfff0a0]);
      G.setIfEmpty(vx, y + OY, vz, V(col));
      if (r() < 0.22) G.setIfEmpty(vx + c.dz, y + OY, vz + c.dx, V(col));
      if (r() < 0.1) G.setIfEmpty(vx + c.dx, y + OY, vz + c.dz, V(col));
    }
    if (kind > 0.8) {                                           /* hanging roots under the lip */
      const l2 = 4 + Math.floor(r() * 9);
      for (let k = 0; k < l2; k++) G.setIfEmpty(vx + c.dx, top - 2 - k + OY, vz + c.dz, V(pick(r, [0x6b4a2e, 0x7a5636, 0x5a3f28])));
    }
  }
  /* overgrown grass tufts over the lip */
  for (const c of cells) {
    const i = ci(c.gx, c.gz), top = HT[i]; if (r() > 0.45) continue;
    G.setIfEmpty(c.gx + c.dx, top - 1 + OY, c.gz + c.dz, V(pick(r, [0x58c844, 0x4fbf46, 0x68d24c])));
  }
}
/* fossil server racks + circuit boards in the strata */
function embedRelics() {
  const r = rng(31337), cells = rimCells().filter(c => { const i = ci(c.gx, c.gz); return HT[i] > 2; });
  let placed = 0, tries = 0;
  const used = [];
  while (placed < 16 && tries++ < 3000) {
    const c = cells[Math.floor(r() * cells.length)];
    const i = ci(c.gx, c.gz), top = HT[i];
    const wx = c.gx - OX, wz = c.gz - OZ;
    if (used.some(u => Math.hypot(u.x - wx, u.z - wz) < 26)) continue;
    const isBoard = r() < 0.4;
    const w = isBoard ? 9 : 5, h = isBoard ? 7 : 11;
    const y0 = top - 9 - Math.floor(r() * 10) - h;
    if (y0 < BT[i] + 4) continue;
    const tx = c.dz !== 0 ? 1 : 0, tz = c.dx !== 0 ? 1 : 0;
    /* check the wall is flat: every wall cell must be solid and the outward cell empty */
    let ok = true;
    for (let a = 0; a < w && ok; a++) for (let b = 0; b < h && ok; b++) {
      const gx = c.gx + tx * (a - (w >> 1)), gz = c.gz + tz * (a - (w >> 1)), y = y0 + b + OY;
      if (!G.get(gx, y, gz) || G.get(gx + c.dx, y, gz + c.dz)) ok = false;
      if (!ok) break;
      const j = ci(gx, gz); if (HT[j] < -900 || HT[ci(gx + c.dx, gz + c.dz)] > -900) ok = false;
    }
    if (!ok) continue;
    used.push({ x: wx, z: wz });
    for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) {
      const gx = c.gx + tx * (a - (w >> 1)), gz = c.gz + tz * (a - (w >> 1)), y = y0 + b + OY;
      let col, gl = 0, relief = false;
      if (!isBoard) {
        const frame = a === 0 || a === w - 1 || b === 0 || b === h - 1;
        if (frame) { col = 0x2a2d36; relief = true; }
        else if (b % 2 === 1) { col = 0x3a3e49; const led = hash3(a, b, wx, 5); if (a === 1) { col = led < 0.5 ? 0x3cff7a : 0xffb02e; gl = 2; } }
        else { col = 0x20232b; }
      } else {
        const frame = a === 0 || a === w - 1 || b === 0 || b === h - 1;
        if (frame) { col = 0xc9a24a; }
        else if ((a % 3 === 1 && b % 2 === 1) && hash3(a, b, wz, 6) < 0.6) { col = 0x15161b; relief = true; }
        else if (hash3(a, b, wx, 7) < 0.4) { col = 0xf0c85a; }
        else col = 0x1f8a52;
      }
      G.set(gx, y, gz, V(col, gl));
      if (relief) G.setIfEmpty(gx + c.dx, y, gz + c.dz, V(col, gl));
    }
    placed++;
  }
  return placed;
}

/* ------------------------------------------------------------ build all */
let TERRAIN_STATS = '';
function buildTerrain() {
  const t0 = performance.now();
  genShape(); stampRivers(); genHeights(); carveRivers(); terraceFarms(); genUnderside();
  buildReserve(); paintSurface(); fillColumns(); plantVegetation(); decorateRock(); decorateRim(); const nr = embedRelics();
  const t1 = performance.now();
  const { solid } = meshVB(G, { s: 1, px: OX, py: OY, pz: OZ, jit: 0.07 });
  const m = new THREE.Mesh(solid, MAT.vox); m.castShadow = true; m.receiveShadow = true; m.name = 'terrain';
  world.add(m);
  TERRAIN_STATS = `terrain gen ${(t1 - t0).toFixed(0)}ms mesh ${(performance.now() - t1).toFixed(0)}ms verts ${solid.attributes.position.count} relics ${nr}`;
  console.log(TERRAIN_STATS);
}

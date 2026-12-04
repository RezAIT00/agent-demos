// ================================================================ FLORIDA GREENERY, FLOWERS, TOPIARY, SAVANNA
let WALKPATHS = [];
const FLOWERS = [C.FL_RED, C.FL_YEL, C.FL_PUR, C.FL_PINK, C.FL_ORG, C.FL_WHITE, C.FL_BLUE, C.FL_MAG];
function clear(x, z, r) {
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const X = x + dx, Z = z + dz;
    if (!inMap(X, Z)) return false;
    const k = kind[mi(X, Z)];
    if (k !== 0 && k !== 4 && k !== 5 && k !== 6 && k !== 7) return false;
    if (vox.get(X, 1, Z) !== 0) return false;
  }
  return true;
}
function waterNear(x, z, r) {
  for (let dz = -r; dz <= r; dz += 2) for (let dx = -r; dx <= r; dx += 2) if (inMap(x + dx, z + dz) && kind[mi(x + dx, z + dz)] === 2) return true;
  return false;
}
function palm(x, z, h) {
  const y0 = topH[mi(x, z)] || 1;
  let px = x, pz = z;
  const lx = rnd(-0.2, 0.2), lz = rnd(-0.2, 0.2);
  for (let y = 0; y < h; y++) { px = x + lx * y * 0.5; pz = z + lz * y * 0.5; vox.set(Math.round(px), y0 + y, Math.round(pz), y % 3 === 0 ? C.PALM_T2 : C.PALM_T); }
  const tx = Math.round(px), tz = Math.round(pz), ty = y0 + h;
  vox.set(tx, ty, tz, C.PALM_F3); vox.set(tx, ty + 1, tz, C.PALM_F3);
  for (let f = 0; f < 7; f++) {
    const a = f / 7 * TAU + rnd(0.6), L = rnd(5, 7.5);
    let fx = tx + 0.5, fy = ty + 1.2, fz = tz + 0.5;
    for (let s = 0; s < L; s++) { fx += Math.cos(a) * 0.95; fz += Math.sin(a) * 0.95; fy += s < 2 ? 0.3 : -0.62; vox.setIf(Math.floor(fx), Math.round(fy), Math.floor(fz), s === L - 1 ? C.PALM_F3 : (f % 2 ? C.PALM_F : C.PALM_F2)); }
  }
  for (let f = 0; f < 3; f++) { const a = f / 3 * TAU + rnd(1); let fx = tx + 0.5, fy = ty + 1.5, fz = tz + 0.5; for (let s = 0; s < 3; s++) { fx += Math.cos(a) * 0.8; fz += Math.sin(a) * 0.8; fy += 0.7; vox.setIf(Math.floor(fx), Math.round(fy), Math.floor(fz), C.PALM_F2); } }
}
function oak(x, z, r, mossy) {
  const y0 = topH[mi(x, z)] || 1, th = rndi(4, 6), cy = y0 + th + r * 0.5;
  vox.box(x - 1, y0, z - 1, x, y0 + th, z, C.TRUNK);
  vox.set(x - 2, y0, z, C.TRUNK_D); vox.set(x + 1, y0, z, C.TRUNK_D); vox.set(x, y0, z - 2, C.TRUNK_D); vox.set(x, y0, z + 1, C.TRUNK_D);
  for (let dy = -Math.floor(r * 0.62); dy <= Math.floor(r * 0.8); dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const q = (dx * dx + dz * dz) / (r * r) + (dy * dy) / (r * r * 0.48);
    const n = vnoise3((x + dx) * 0.45 + 2, (cy + dy) * 0.45 + 5, (z + dz) * 0.45 + 9);
    if (q <= 0.78 + 0.42 * n) vox.set(x + dx, Math.round(cy + dy), z + dz, n < 0.36 ? C.LEAF_D : n < 0.58 ? C.LEAF : n < 0.8 ? C.LEAF_L : C.LEAF_LL);
  }
  if (mossy) for (let k = 0; k < r * 4; k++) {
    const a = rnd(TAU), rr = r * rnd(0.45, 0.95), mx = Math.round(x + Math.cos(a) * rr), mz = Math.round(z + Math.sin(a) * rr);
    const my = Math.round(cy - r * 0.3 - rnd(0, 1.6)), L = rndi(2, 6);
    for (let j = 0; j < L; j++) vox.setIf(mx, my - j, mz, j % 2 ? C.MOSSG : C.MOSSG2);
  }
}
function roundTree(x, z, r) {
  const y0 = topH[mi(x, z)] || 1, th = rndi(3, 5);
  vox.box(x, y0, z, x, y0 + th, z, C.TRUNK);
  const cy = y0 + th + r * 0.7;
  for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const q = (dx * dx + dy * dy + dz * dz) / (r * r);
    const n = vnoise3((x + dx) * 0.5 + 1, (cy + dy) * 0.5 + 3, (z + dz) * 0.5 + 7);
    if (q <= 0.8 + 0.35 * n) vox.set(x + dx, Math.round(cy + dy), z + dz, n < 0.4 ? C.LEAF : n < 0.7 ? C.LEAF_L : C.LEAF_LL);
  }
}
function cypress(x, z, h) {
  const y0 = topH[mi(x, z)] || 1;
  vox.box(x - 1, y0, z - 1, x + 1, y0, z + 1, C.TRUNK_D); vox.box(x, y0, z, x, y0 + 3, z, C.TRUNK);
  for (let y = 3; y <= h; y++) { const t = (y - 3) / (h - 3), r = 3.2 * (1 - t) + 0.6; vox.cyl(x + 0.5, z + 0.5, y0 + y, y0 + y, r, (x + y + z) % 3 ? C.CYPRESS : C.CYPRESS_D); }
}
function bush(x, z, r) {
  const y0 = topH[mi(x, z)] || 1;
  for (let dy = 0; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (dx * dx + dz * dz + dy * dy * 1.6 <= r * r + 0.6) vox.set(x + dx, y0 + dy, z + dz, hash3(x + dx, dy, z + dz) < 0.5 ? C.BUSH : C.BUSH_L);
  }
}
function topiary(x, z, cone) {
  const y0 = topH[mi(x, z)] || 1;
  vox.set(x, y0, z, C.TRUNK);
  if (cone) { vox.box(x - 1, y0 + 1, z - 1, x + 1, y0 + 2, z + 1, C.TOPIARY); vox.box(x - 1, y0 + 3, z, x + 1, y0 + 3, z, C.TOPIARY_L); vox.box(x, y0 + 3, z - 1, x, y0 + 3, z + 1, C.TOPIARY_L); vox.box(x, y0 + 4, z, x, y0 + 5, z, C.TOPIARY); }
  else { vox.box(x - 1, y0 + 1, z - 1, x + 1, y0 + 3, z + 1, C.TOPIARY); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) vox.set(x + a, y0 + 1, z + b, 0); vox.set(x, y0 + 4, z, C.TOPIARY_L); }
}
function tuft(x, z) { const y0 = topH[mi(x, z)] || 1; vox.set(x, y0, z, C.SAV_L); if (hash2(x, z) < 0.5) vox.set(x + 1, y0, z, C.SAV_D); }
function bed(cx, cz, rx, rz, cols, rings = 1, force = false) {
  for (let dz = -Math.ceil(rz); dz <= Math.ceil(rz); dz++) for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
    const x = Math.round(cx + dx), z = Math.round(cz + dz);
    if (!inMap(x, z)) continue;
    const i = mi(x, z), k = kind[i];
    if (!force && k !== 0 && k !== 5 && k !== 7) continue;
    if (k === 2 || k === K_VOID || k === 9 || k === 10) continue;
    const d = Math.hypot(dx / rx, dz / rz);
    if (d > 1) continue;
    const y0 = topH[i];
    if (vox.get(x, y0, z) !== 0 && !force) continue;
    const ci = rings > 1 ? Math.min(cols.length - 1, Math.floor(d * rings * cols.length / rings)) : Math.floor(hash2(x, z) * cols.length);
    vox.set(x, y0, z, cols[ci % cols.length]);
    if (k === 0 || k === 5) kind[i] = 7;
  }
}

function regreen() {
  for (let z = Z0; z < Z0 + NZ; z++) for (let x = X0; x < X0 + NX; x++) {
    const i = mi(x, z);
    if (kind[i] !== 3 || vox.get(x, 1, z) !== 0) continue;
    const dS = Math.hypot(x + 160, z + 225), dM = Math.hypot(x + 85, z + 115), e = ellq(x, z, [-50, -280, 76, 42]);
    const cd = Math.max(Math.abs(x) - 40, Math.abs(z + 33) - 35);
    const paved = dS < 37 || dM < 31.5 || (e < 1 && e > 0.6) || (Math.abs(x - TOWER.x) < 22 && z > TOWER.z + 9 && z < TOWER.z + 32) ||
      (Math.abs(x - CONT.x) < 34 && Math.abs(z - CONT.z) < 27) || (Math.abs(x) < 31 && z < 1 && z > -61) || (cd > 8 && cd < 11);
    if (paved) { kind[i] = 1; continue; }
    const n = fbm(x * 0.11 + 3, z * 0.11 + 8, 3) * 0.75 + fbm(x * 0.03 + 20, z * 0.03 + 4, 2) * 0.25;
    const reg = ellq(x, z, [-192, -25, 58, 98]) < 1 ? 5 : ellq(x, z, [84, -100, 40, 34]) < 1 ? 6 : 0;
    kind[i] = reg;
    vox.set(x, 0, z, reg === 5 ? (n < 0.5 ? C.SAV_D : C.SAV) : reg === 6 ? (n < 0.5 ? C.DESERT : C.DESERT_D) : (n < 0.42 ? C.GRASS_D : n < 0.52 ? C.GRASS : n < 0.62 ? C.GRASS_L : C.GRASS_LL));
  }
}

function buildVegetation() {
  regreen();
  // savanna
  giraffe(-218, 18, 0); giraffe(-204, 46, 1); giraffe(-158, 40, 2); giraffe(-148, -6, 3); giraffe(-234, -60, 0); giraffe(-170, -78, 1);
  elephant(-236, -4, 0); elephant(-226, -22, 1); elephant(-152, -62, 2); elephant(-216, 64, 3);
  for (const [ax, az, ah, ar] of [[-238, 30, 6, 5], [-226, 52, 7, 6], [-160, 14, 6, 5], [-146, 58, 7, 6], [-240, -44, 6, 5], [-150, -86, 7, 6], [-172, 74, 6, 5], [-214, -96, 7, 6], [-246, 4, 6, 5]]) acacia(ax, az, ah, ar);
  // palm island in the lagoon
  for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + rnd(0.4), r = rnd(2, 12); const x = Math.round(-25 + Math.cos(a) * r), z = Math.round(212 + Math.sin(a) * r); if (clear(x, z, 1)) palm(x, z, rndi(9, 16)); }
  // scatter
  const S = 9;
  for (let gz = Z0 + 6; gz < Z0 + NZ - 6; gz += S) for (let gx = X0 + 6; gx < X0 + NX - 6; gx += S) {
    const x = gx + rndi(0, S - 3), z = gz + rndi(0, S - 3);
    if (!inMap(x, z)) continue;
    const i = mi(x, z), k = kind[i];
    if (k !== 0 && k !== 4 && k !== 5 && k !== 6) continue;
    if (dmap[i] < 5) continue;
    const r = rnd();
    if (k === 5) { if (r < 0.1) acacia(x, z, rndi(5, 7), rndi(4, 6)); else if (r < 0.22) bush(x, z, 1); else if (r < 0.5) tuft(x, z); continue; }
    if (k === 6) { if (r < 0.14) bush(x, z, 1); continue; }
    if (k === 4) { if (r < 0.3 && clear(x, z, 2)) palm(x, z, rndi(9, 15)); continue; }
    if (r > 0.74) continue;
    if (!clear(x, z, 4)) { if (r < 0.3 && clear(x, z, 2)) palm(x, z, rndi(9, 16)); else if (r < 0.5 && clear(x, z, 1)) bush(x, z, rndi(1, 2)); continue; }
    if (waterNear(x, z, 9)) { if (r < 0.42) cypress(x, z, rndi(10, 15)); else palm(x, z, rndi(10, 17)); }
    else if (inRail(x, z, 0.97)) { if (r < 0.5) palm(x, z, rndi(10, 16)); else if (r < 0.8) roundTree(x, z, rndi(3, 4)); else oak(x, z, rndi(5, 6), true); }
    else { if (r < 0.4) oak(x, z, rndi(5, 8), rnd() < 0.78); else if (r < 0.62) palm(x, z, rndi(10, 17)); else if (r < 0.85) roundTree(x, z, rndi(3, 5)); else bush(x, z, rndi(2, 3)); }
  }
  // formal planting: hub ring, main street topiary, flower beds
  for (let k = 0; k < 12; k++) { const a = (k + 0.5) / 12 * TAU; const x = Math.round(Math.cos(a) * 16.6), z = Math.round(24 + Math.sin(a) * 16.6); if (clear(x, z, 1) && Math.abs(x) > 10) palm(x, z, rndi(11, 15)); }
  for (let k = 0; k < 40; k++) { const a = k / 40 * TAU; bed(Math.cos(a) * 17.6, 24 + Math.sin(a) * 17.6, 1.6, 1.6, [[C.FL_RED, C.FL_YEL], [C.FL_PUR, C.FL_WHITE], [C.FL_PINK, C.FL_YEL]][Math.floor(k / 4) % 3]); }
  for (const z of [37, 49, 61, 73]) { topiary(-9, z, z % 4 === 1); topiary(9, z, z % 4 === 1); }
  for (const z of [41, 53, 65, 77]) { vox.set(-9, 1, z, C.FL_RED); vox.set(9, 1, z, C.FL_RED); vox.set(-9, 1, z + 1, C.FL_YEL); vox.set(9, 1, z + 1, C.FL_YEL); vox.set(-9, 1, z - 1, C.FL_YEL); vox.set(9, 1, z - 1, C.FL_YEL); }
  for (const [bx, bz, br, cols] of [[-150, 40, 7, [C.FL_RED, C.FL_YEL, C.FL_PUR]], [-172, 62, 6, [C.FL_PINK, C.FL_WHITE, C.FL_MAG]], [-135, 76, 6, [C.FL_YEL, C.FL_ORG, C.FL_RED]], [-192, 78, 5, [C.FL_PUR, C.FL_BLUE, C.FL_WHITE]], [-116, 62, 5, [C.FL_RED, C.FL_PINK, C.FL_YEL]], [-128, 20, 5, [C.FL_MAG, C.FL_YEL, C.FL_WHITE]], [-205, 30, 4, [C.FL_RED, C.FL_YEL]]]) bed(bx, bz, br, br, cols, 3);
  for (const s of [-1, 1]) { bed(s * 15, 100, 5, 2.2, [C.FL_RED, C.FL_YEL, C.FL_RED, C.FL_WHITE], 2, true); bed(s * 30, 24, 3, 6, [C.FL_PUR, C.FL_WHITE, C.FL_PINK], 2); bed(s * 60, 26, 5, 3, [C.FL_RED, C.FL_YEL], 2); }
  for (let k = 0; k < 60; k++) { const a = k / 60 * TAU; bed(-160 + Math.cos(a) * 40, -225 + Math.sin(a) * 40, 2.2, 2.2, [[C.FL_RED, C.FL_YEL], [C.FL_PUR, C.FL_PINK], [C.FL_WHITE, C.FL_BLUE]][Math.floor(k / 3) % 3]); }
  for (let k = 0; k < 44; k++) { const a = k / 44 * TAU; bed(-50 + Math.cos(a) * 82, -280 + Math.sin(a) * 48, 2.4, 2.4, [[C.FL_PINK, C.FL_WHITE], [C.FL_YEL, C.FL_RED], [C.FL_PUR, C.FL_YEL]][Math.floor(k / 4) % 3]); }
  for (const [bx, bz] of [[TOWER.x - 16, TOWER.z + 24], [TOWER.x + 16, TOWER.z + 24]]) bed(bx, bz, 5, 3, [C.FL_RED, C.FL_YEL, C.FL_PINK], 2);
  for (const [bx, bz] of [[CONT.x - 26, CONT.z + 26], [CONT.x + 4, CONT.z + 28], [CONT.x + 20, CONT.z + 24]]) bed(bx, bz, 5, 3, [C.FL_PINK, C.FL_WHITE, C.FL_MAG], 2);
  for (const [bx, bz] of [[-52, 10], [52, 10], [-60, -18], [62, -18], [-58, -52], [60, -54], [0, -92], [-36, -96], [36, -96]]) bed(bx, bz, 4, 2.4, [C.FL_RED, C.FL_YEL, C.FL_PUR, C.FL_WHITE], 2);
  // beds hugging the paths
  for (const w of WALKPATHS) for (let s = 6; s < w.p.len - 4; s += 11) {
    if (rnd() < 0.35) continue;
    const o = w.p.at(s), side = rnd() < 0.5 ? -1 : 1, off = w.w / 2 + 2.6;
    bed(o.x - o.tz * off * side, o.z + o.tx * off * side, rnd(1.6, 2.8), rnd(1.6, 2.8), [pick(FLOWERS), pick(FLOWERS), pick(FLOWERS)]);
  }
}
STEPS.push({ name: 'planting gardens', fn: (wp) => { WALKPATHS = wp; buildVegetation(); rimDeco(); } });

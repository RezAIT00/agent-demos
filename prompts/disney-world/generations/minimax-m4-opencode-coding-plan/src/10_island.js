// ================================================================ ISLAND: plan (2D maps) + fill (voxels) + rim dressing
const X0 = -330, NX = 660, Z0 = -400, NZ = 740, Y0 = -140, NY = 264;
const vox = new Vox(X0, Y0, Z0, NX, NY, NZ);
const mi = (x, z) => (z - Z0) * NX + (x - X0);
const inMap = (x, z) => x >= X0 && x < X0 + NX && z >= Z0 && z < Z0 + NZ;
const topH = new Int8Array(NX * NZ);    // world y of the top surface (1 = flat ground, -3 = lake bed, 0 = beach)
const topM = new Uint8Array(NX * NZ);    // material of the top voxel
const dep = new Int16Array(NX * NZ);    // underside depth below y=0
const dmap = new Float32Array(NX * NZ); // signed rim distance (>0 inside)
const kind = new Uint8Array(NX * NZ);   // 0 grass 1 path 2 water 3 site 4 sand 5 savanna 6 desert 7 flowers 8 void 9 track 10 beam
const wtype = new Uint8Array(NX * NZ);  // water body id
const K_VOID = 8;

const ISL = { cx: 0, cz: -30, rx: 300, rz: 350, n: 2.35 };
function rimD(x, z) {
  const dx = (x - ISL.cx) / ISL.rx, dz = (z - ISL.cz) / ISL.rz;
  const a = Math.atan2(dz, dx);
  const r = Math.pow(Math.pow(Math.abs(dx), ISL.n) + Math.pow(Math.abs(dz), ISL.n), 1 / ISL.n);
  const w = 1 + 0.05 * Math.sin(a * 3 + 0.7) + 0.034 * Math.sin(a * 5 + 2.1) + 0.02 * Math.sin(a * 9 + 4.0) + 0.011 * Math.sin(a * 17 + 1.3);
  return (w - r) * 300 + 13 * (fbm(x * 0.03 + 31.7, z * 0.03 + 17.3, 3) - 0.5) + 2.6 * (vnoise(x * 0.23 + 3, z * 0.23 + 8) - 0.5);
}
const ellq = (x, z, c) => { const dx = (x - c[0]) / c[2], dz = (z - c[1]) / c[3]; return dx * dx + dz * dz; };
function segDist(x, z, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, wx = x - ax, wz = z - az;
  const t = clamp((wx * vx + wz * vz) / (vx * vx + vz * vz), 0, 1);
  return Math.hypot(wx - vx * t, wz - vz * t);
}
const sgnpow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);

// ---- water bodies
const LAGOON = [[0, 196, 195, 66], [-95, 172, 78, 40], [120, 184, 72, 46]];
const SPILLS = [{ cx: -120, w0: 28, w1: 18 }, { cx: 126, w0: 26, w1: 17 }];
function inSpill(x, z) {
  if (z < 230) return false;
  for (const s of SPILLS) { const hw = lerp(s.w0, s.w1, clamp((z - 240) / 50, 0, 1)) + 4 * (vnoise(x * 0.17, z * 0.17) - 0.5); if (Math.abs(x - s.cx) < hw) return true; }
  return false;
}
const STREAMS = [
  { a: [-50, -306], b: [-50, -392], w: 2.6 },
  { a: [-274, 40], b: [-312, 40], w: 2.4 },
  { a: [246, 55], b: [312, 55], w: 2.6 },
  { a: [222, -170], b: [304, -165], w: 2.4 },
];
const PONDS = [{ c: [-262, 40], r: 13 }, { c: [215, -170], r: 10 }];
const CASTLE = { x0: -40, x1: 40, z0: -68, z1: 2 };
function waterType(x, z, d) {
  if (d <= 0.5) return 0;
  let m = 9;
  for (const c of LAGOON) m = Math.min(m, ellq(x, z, c));
  m += 0.22 * (fbm(x * 0.05 + 7, z * 0.05 + 3, 3) - 0.5);
  if (m < 1) {
    if (Math.hypot(x + 25, z - 212) < 19 + 5 * (vnoise(x * 0.15 + 1, z * 0.15 + 4) - 0.5)) return 0;
    if (d > 7) return 1;
    if (inSpill(x, z)) return 1;
    return 0;
  }
  if (inSpill(x, z) && d < 80) return 1;
  const lk = ellq(x, z, [195, 55, 55, 50]) + 0.22 * (fbm(x * 0.06 + 1, z * 0.06 + 5, 3) - 0.5);
  if (lk < 1 && ellq(x, z, [195, 52, 20, 15]) > 1) return 2;
  if (segDist(x, z, 186, 152, 196, 100) < 7 + 2.5 * (vnoise(x * 0.2 + 2, z * 0.2) - 0.5)) return 3;
  if (ellq(x, z, [-50, -280, 62, 30]) + 0.2 * (fbm(x * 0.07 + 2, z * 0.07 + 9, 2) - 0.5) < 1) return 5;
  const cd = Math.max(Math.max(Math.abs(x) - 40, 0), Math.max(Math.abs(z + 33) - 35, 0));
  if (cd >= 1 && cd <= 8) return 6;
  for (const p of PONDS) if (Math.hypot(x - p.c[0], z - p.c[1]) < p.r + 3 * (vnoise(x * 0.2, z * 0.2) - 0.5)) return 7;
  for (const s of STREAMS) if (segDist(x, z, s.a[0], s.a[1], s.b[0], s.b[1]) < s.w + 1.6 * (vnoise(x * 0.25 + 9, z * 0.25 + 2) - 0.5)) return 4;
  return 0;
}

// ---- paths (also the guest walkways)
const WALKS = [];
function addPath(pts, w = 5) { WALKS.push({ pts, w }); }
addPath([[-13, 24], [-44, 22], [-66, 6], [-76, -26], [-72, -66]], 6);
addPath([[13, 24], [44, 22], [66, 6], [78, -26], [80, -66]], 6);
addPath([[-72, -66], [-56, -92], [-30, -104], [0, -108], [30, -104], [56, -92], [80, -66]], 5);
addPath([[-26, 98], [-70, 104], [-120, 98], [-165, 80], [-196, 58]], 6);
addPath([[26, 98], [70, 104], [120, 100], [160, 106], [176, 112]], 6);
addPath([[176, 112], [196, 116], [214, 110], [228, 104]], 5);
addPath([[-120, 98], [-140, 70], [-128, 44], [-140, 18]], 4);
addPath([[-165, 80], [-150, 56], [-160, 32]], 4);
addPath([[-215, -88], [-205, -135], [-185, -175]], 5);
addPath([[-76, -26], [-100, -58], [-122, -100], [-124, -150], [-128, -185]], 5);
addPath([[-122, -240], [-112, -262]], 5);
addPath([[24, -262], [70, -252], [110, -236], [140, -220]], 5);
addPath([[80, -66], [100, -100], [120, -150], [136, -200]], 5);
addPath([[160, -226], [196, -190], [224, -140], [238, -90], [242, -60]], 5);
addPath([[242, -20], [238, 0], [228, 12]], 5);
addPath([[160, 106], [150, 76], [146, 44]], 4);
addPath([[196, -190], [170, -150], [150, -110], [128, -90]], 4);
const RAIL = { cx: 0, cz: -47.5, rx: 135, rz: 152.5, n: 2.5 };
const railPt = (a, k = 1) => [RAIL.cx + RAIL.rx * k * sgnpow(Math.cos(a), 2 / RAIL.n), RAIL.cz + RAIL.rz * k * sgnpow(Math.sin(a), 2 / RAIL.n)];
const inRail = (x, z, k = 1) => Math.pow(Math.abs(x - RAIL.cx) / (RAIL.rx * k), RAIL.n) + Math.pow(Math.abs(z - RAIL.cz) / (RAIL.rz * k), RAIL.n) < 1;
const MONO = { cx: 0, cz: -30, rx: 245, rz: 305, n: 2.5 };
const monoPt = (a, k = 1) => [MONO.cx + MONO.rx * k * sgnpow(Math.cos(a), 2 / MONO.n), MONO.cz + MONO.rz * k * sgnpow(Math.sin(a), 2 / MONO.n)];

// ---- site footprints (flattened ground; the builders put the structures on them)
const SITES = [
  { x0: -42, x1: 42, z0: -70, z1: 4 },        // castle + moat bank
  { x0: -30, x1: 30, z0: 36, z1: 106 },       // main street, hub, station
  { x0: -24, x1: 24, z0: 80, z1: 95 },        // station
  { x0: -116, x1: -54, z0: -146, z1: -84 },   // space mountain
  { x0: 56, x1: 112, z0: -124, z1: -76 },     // big thunder
  { x0: -203, x1: -117, z0: -268, z1: -182 }, // spaceship earth
  { x0: -125, x1: 25, z0: -318, z1: -205 },   // world showcase
  { x0: -218, x1: -162, z0: -58, z1: -2 },    // tree of life trunk
  { x0: 120, x1: 160, z0: -250, z1: -218 },   // hollywood tower
  { x0: 213, x1: 277, z0: -62, z1: -18 },     // contemporary
];
const SITEDISC = [{ c: [-85, -115], r: 36 }, { c: [-160, -225], r: 46 }, { c: [-190, -30], r: 26 }];

function stampDisc(cx, cz, r, fn) {
  for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
    if (!inMap(x, z)) continue;
    const dx = x + 0.5 - cx, dz = z + 0.5 - cz, q = dx * dx + dz * dz;
    if (q <= r * r) fn(mi(x, z), Math.sqrt(q));
  }
}
function hillAt(x, z, d) {
  const n = fbm(x * 0.022 + 40, z * 0.022 + 11, 3);
  return Math.round(Math.max(0, n - 0.5) * 10 * clamp((d - 14) / 30, 0, 1));
}

function planIsland() {
  for (let z = Z0; z < Z0 + NZ; z++) for (let x = X0; x < X0 + NX; x++) {
    const i = mi(x, z), d = rimD(x, z);
    dmap[i] = d;
    if (d <= 0.5) { kind[i] = K_VOID; topH[i] = 0; continue; }
    const wt = waterType(x, z, d);
    if (wt) { kind[i] = 2; wtype[i] = wt; topH[i] = -3; }
    else { kind[i] = 0; topH[i] = d < 1.3 ? 0 : 1 + (d > 14 ? hillAt(x, z, d) : 0); }
  }
  // flatten: railroad park, main street corridor, sites
  for (let z = Z0; z < Z0 + NZ; z++) for (let x = X0; x < X0 + NX; x++) {
    const i = mi(x, z);
    if (kind[i] !== 0) continue;
    if (inRail(x, z, 1.03) || (Math.abs(x) < 34 && z > 2 && z < 118)) topH[i] = 1;
  }
  for (const s of SITES) for (let z = s.z0; z <= s.z1; z++) for (let x = s.x0; x <= s.x1; x++) { const i = mi(x, z); if (kind[i] === 0) { topH[i] = 1; kind[i] = 3; } }
  for (const s of SITEDISC) stampDisc(s.c[0], s.c[1], s.r, (i) => { if (kind[i] === 0) { topH[i] = 1; kind[i] = 3; } });
  // regions
  for (let z = Z0; z < Z0 + NZ; z++) for (let x = X0; x < X0 + NX; x++) {
    const i = mi(x, z);
    if (kind[i] !== 0) continue;
    if (ellq(x, z, [-192, -25, 58, 98]) < 1 + 0.3 * (fbm(x * 0.04, z * 0.04, 2) - 0.5)) kind[i] = 5;
    else if (ellq(x, z, [84, -100, 40, 34]) < 1 + 0.3 * (fbm(x * 0.06 + 5, z * 0.06, 2) - 0.5)) kind[i] = 6;
  }
  // paths
  const walkPaths = [];
  for (const w of WALKS) {
    const p = new Path(w.pts.map((q) => [q[0], 0, q[1]]), false, 400);
    walkPaths.push({ p, w: w.w });
    const hw = w.w / 2;
    for (let s = 0; s <= p.len; s += 0.5) {
      const o = p.at(s);
      stampDisc(o.x, o.z, hw + 0.6, (i, q) => {
        if (kind[i] === 2) { if (wtype[i] === 3) { kind[i] = 1; topH[i] = 1; topM[i] = C.PLAZA_D; } return; }
        if (kind[i] === K_VOID) return;
        if (kind[i] === 3 && q > hw) return;
        kind[i] = 1; topH[i] = 1; topM[i] = q > hw - 0.9 ? C.PATH_D : C.PATH;
      });
    }
  }
  // main street, hub, station plaza
  for (let z = 38; z <= 82; z++) for (let x = -9; x <= 9; x++) { const i = mi(x, z); kind[i] = 1; topH[i] = 1; topM[i] = Math.abs(x) > 7 ? C.SIDEWALK : C.ROAD; }
  stampDisc(0, 24, 14.5, (i, q) => { kind[i] = 1; topH[i] = 1; topM[i] = (q > 9.5 && q < 11) || q < 3 ? C.PLAZA_D : C.PLAZA; });
  for (let z = 94; z <= 103; z++) for (let x = -26; x <= 26; x++) { const i = mi(x, z); kind[i] = 1; topH[i] = 1; topM[i] = (Math.abs(x) % 8 === 0) ? C.PLAZA_D : C.PLAZA; }
  // beaches: land hugging the big water bodies
  for (let z = Z0 + 1; z < Z0 + NZ - 1; z++) for (let x = X0 + 1; x < X0 + NX - 1; x++) {
    const i = mi(x, z);
    if (kind[i] !== 0 && kind[i] !== 5 && kind[i] !== 6) continue;
    let near = false;
    for (let dz = -2; dz <= 2 && !near; dz++) for (let dx = -2; dx <= 2; dx++) {
      const j = mi(x + dx, z + dz);
      if (kind[j] === 2 && (wtype[j] === 1 || wtype[j] === 2 || wtype[j] === 5)) { near = true; break; }
    }
    if (near) { kind[i] = 4; topH[i] = 0; topM[i] = hash2(x, z) < 0.3 ? C.SAND_D : C.SAND; }
  }
  // top materials
  for (let z = Z0; z < Z0 + NZ; z++) for (let x = X0; x < X0 + NX; x++) {
    const i = mi(x, z), k = kind[i];
    if (k === K_VOID) continue;
    if (k === 2) { topM[i] = C.LAKEBED; continue; }
    if (k === 1) continue;
    const n = fbm(x * 0.11 + 3, z * 0.11 + 8, 3) * 0.75 + fbm(x * 0.03 + 20, z * 0.03 + 4, 2) * 0.25;
    if (k === 0 || k === 3) topM[i] = dmap[i] < 1.3 ? (hash2(x, z) < 0.5 ? C.MOSS : C.GRASS_D) : (n < 0.42 ? C.GRASS_D : n < 0.52 ? C.GRASS : n < 0.62 ? C.GRASS_L : C.GRASS_LL);
    else if (k === 4) topM[i] = hash2(x, z) < 0.3 ? C.SAND_D : C.SAND;
    else if (k === 5) { const e = ellq(x, z, [-192, -25, 58, 98]); topM[i] = (e > 0.62 && fbm(x * 0.08 + 9, z * 0.08 + 2, 2) < (e - 0.62) * 2.4) ? (n < 0.5 ? C.GRASS : C.GRASS_L) : (n < 0.42 ? C.SAV_D : n < 0.58 ? C.SAV : (hash2(x, z) < 0.12 ? C.GRASS : C.SAV_L)); }
    else if (k === 6) topM[i] = n < 0.5 ? C.DESERT : C.DESERT_D;
    if (k === 3) topM[i] = C.PLAZA;
  }
  return walkPaths;
}

// ---- strata
const colOff = new Float32Array(NX * NZ);
function strata(yy) {
  if (yy > -2.6) return C.SOIL;
  if (yy > -6) return C.STR_SAND;
  if (yy > -9.5) return C.STR_CLAY;
  if (yy > -11.5) return C.STR_LIME;
  if (yy > -17) return C.STR_CLAY2;
  if (yy > -18.6) return C.STR_PEAT;
  if (yy > -29) return C.STR_LIME2;
  if (yy > -31) return C.STR_PEAT;
  if (yy > -40) return C.STR_ROCK1;
  if (yy > -43) return C.STR_LIME2;
  if (yy > -54) return C.STR_ROCK1;
  if (yy > -57) return C.STR_CLAY2;
  if (yy > -70) return C.STR_ROCK2;
  if (yy > -73) return C.STR_LIME2;
  if (yy > -96) return C.STR_ROCK2;
  if (yy > -99) return C.STR_PEAT;
  return C.STR_ROCK3;
}
const spikes = [{ x: 10, z: -40, r: 54, L: 40 }];
for (let k = 0; k < 46; k++) { const a = rnd(TAU), rr = Math.sqrt(rnd()) * 0.86; spikes.push({ x: ISL.cx + Math.cos(a) * rr * ISL.rx, z: ISL.cz + Math.sin(a) * rr * ISL.rz, r: rnd(8, 24), L: rnd(24, 62) }); }
for (let k = 0; k < 22; k++) { const x = rnd(-250, 250); spikes.push({ x, z: rnd(120, 290), r: rnd(9, 22), L: rnd(30, 62) }); }
function depthAt(x, z, d) {
  const u = clamp(d / 235, 0, 1);
  let D = 34 + 44 * Math.pow(u, 0.62) + 18 * (fbm(x * 0.018 + 3, z * 0.018 + 77, 3) - 0.5) * Math.pow(u, 0.3);
  D += 26 * clamp((z - 40) / 200, 0, 1) * clamp(d / 45, 0, 1);
  for (const s of spikes) { const q = Math.hypot(x - s.x, z - s.z) / s.r; if (q < 1) D += s.L * Math.pow(1 - q, 1.25) * (0.8 + 0.4 * vnoise(x * 0.3 + s.x, z * 0.3 + s.z)); }
  D += 7 * (vnoise(x * 0.12 + 5, z * 0.12 + 9) - 0.5) * (0.25 + u) + 3 * (vnoise(x * 0.45 + 2, z * 0.45 + 7) - 0.5);
  return clamp(Math.round(D), 3, 134);
}

function fillIsland() {
  const d = vox.d, sxy = NX * NZ;
  for (let z = Z0; z < Z0 + NZ; z++) for (let x = X0; x < X0 + NX; x++) {
    const i = mi(x, z), dd = dmap[i];
    if (dd <= 0.5) continue;
    colOff[i] = 2.6 * (fbm(x * 0.025 + 5, z * 0.025 + 9, 2) - 0.5) * 2 + 0.012 * x;
    const H = topH[i], D = depthAt(x, z, dd);
    dep[i] = D;
    const base = (z - Z0) * NX + (x - X0) - Y0 * sxy; // index of y = 0
    const off = colOff[i], tm = topM[i];
    for (let y = -D; y < H; y++) {
      d[base + y * sxy] = y === H - 1 ? tm : strata(y + off + (hash3(x, y, z) - 0.5) * 1.5);
    }
    if (kind[i] === 2) { d[base - sxy] = WATER; d[base - 2 * sxy] = WATER; d[base - 3 * sxy] = WATER; }
  }
}

// ---- rim dressing: ledges, moss, roots, Spanish moss, bougainvillea, drooping fronds
function rimDeco() {
  for (let z = Z0 + 8; z < Z0 + NZ - 8; z++) for (let x = X0 + 8; x < X0 + NX - 8; x++) {
    const i = mi(x, z), d = dmap[i];
    if (d > 4 || d < -7) continue;
    const n1 = vnoise(x * 0.09 + 13, z * 0.09 + 5), n2 = vnoise(x * 0.16 + 3, z * 0.16 + 21), h = hash2(x, z);
    if (d <= 0.5) {
      // outside the rim: ledges of harder strata that stick out, mossy on top
      if (n1 > 0.6 && d > -3.2) { vox.box(x, -13, z, x, -11, z, C.STR_LIME2); vox.set(x, -10, z, C.MOSS); }
      if (n2 > 0.66 && d > -2.2) { vox.box(x, -19, z, x, -17, z, C.STR_CLAY2); vox.set(x, -16, z, C.MOSS_D); }
      if (n1 > 0.72 && d > -1.6) { vox.set(x, 0, z, C.MOSS); vox.set(x, -1, z, C.STR_LIME); }
      // hanging roots under the rim
      if (d > -1.4 && h < 0.05) { const L = 4 + Math.floor(h * 180) % 9; for (let y = -30; y > -31 - L; y--) vox.set(x, y, z, y % 3 ? C.TRUNK_D : C.TRUNK); }
      // Spanish moss curtains
      if (d > -1.2 && h > 0.8) { const L = 3 + Math.floor(h * 97) % 8; for (let y = 0; y > -L; y--) vox.set(x, y, z, y % 2 ? C.MOSSG : C.MOSSG2); }
      // bougainvillea dripping over the edge
      if (d > -2.2 && n2 > 0.7) { const L = 2 + Math.floor(h * 53) % 5; for (let y = 0; y > -L; y--) vox.set(x, y, z, hash3(x, y, z) < 0.62 ? C.FL_PINK : C.LEAF_L); }
    } else if (d < 2.5) {
      if (h < 0.1) vox.set(x, topH[i] - 1, z, C.MOSS);
      if (n1 > 0.7 && d > 1.3 && kind[i] === 0) { vox.set(x, 1, z, C.STR_LIME2); if (h < 0.5) vox.set(x, 2, z, C.MOSS); }
    }
  }
  // drooping palm fronds over the rim
  for (let k = 0; k < 320; k++) {
    const a = rnd(TAU), c = Math.cos(a), s = Math.sin(a);
    let x = ISL.cx, z = ISL.cz;
    for (let t = 150; t < 400; t += 1) { x = ISL.cx + c * t; z = ISL.cz + s * t * (ISL.rz / ISL.rx); if (rimD(x, z) < 1.5) break; }
    const ix = Math.round(x), iz = Math.round(z);
    if (!inMap(ix, iz) || kind[mi(ix, iz)] !== 0 || dmap[mi(ix, iz)] < 0.3) continue;
    const y0 = topH[mi(ix, iz)];
    for (let f = 0; f < 5; f++) {
      const fa = a + (f - 2) * 0.55 + rnd(-0.15, 0.15);
      let px = ix + 0.5, py = y0 + 1, pz = iz + 0.5;
      for (let sgm = 0; sgm < 6; sgm++) { px += Math.cos(fa) * 0.9; pz += Math.sin(fa) * 0.9; py -= sgm < 2 ? 0.25 : 0.75; vox.setIf(Math.floor(px), Math.round(py), Math.floor(pz), sgm % 2 ? C.PALM_F : C.PALM_F2); }
    }
    vox.set(ix, y0, iz, C.PALM_T);
  }
}

// ═════════ STATIC TRANSPORT STRUCTURES ═════════
const MONO_NEAR = new Uint8Array(NC);
(function buildTransport() {
  // monorail beam + pylons
  const CONC = [0xe9e6df, 0xdedad2, 0xf0ede7];
  rasterPath(monoPath, 4.2, (x, z) => { if (inMap(x, z)) MONO_NEAR[mi(x, z)] = 1; });
  rasterPath(monoPath, 1.12, (x, z) => { W.set(x, MONO_Y - 1, z, CONC); W.set(x, MONO_Y - 2, z, 0xcfcac1); });
  const p = new THREE.Vector3(), nP = Math.round(monoPath.len / 16), C = LAY.contemp;
  for (let k = 0; k < nP; k++) {
    monoPath.at(k / nP, p); const x = Math.round(p.x), z = Math.round(p.z); if (!inMap(x, z) || !INS[mi(x, z)]) continue;
    if (x > C.x0 && x < C.x1 && z > C.z0 - 2 && z < C.z1 + 2) continue;
    const yb = ZN[mi(x, z)] === Z_WATER ? -2 : groundY(x, z);
    W.box(x - 1, yb, z - 1, x, MONO_Y - 3, z, CONC); W.box(x - 2, MONO_Y - 3, z - 2, x + 1, MONO_Y - 3, z + 1, 0xd5d0c7);
    for (let dz = -2; dz <= 1; dz++) for (let dx = -2; dx <= 1; dx++) if (inMap(x + dx, z + dz)) OCC[mi(x + dx, z + dz)] = 1;
  }
  // TTC monorail station canopy on the front berm
  rasterPath(monoPath, 4.3, (x, z, u, s) => { if (z < 120 || x < -4 || x > 20 || !inMap(x, z) || !INS[mi(x, z)]) return; OCC[mi(x, z)] = 1; const as = Math.abs(s); if (as > 2.2) { W.set(x, MONO_Y - 1, z, 0xd9d2c4); W.set(x, MONO_Y - 2, z, 0xc9c2b4); if (as > 3.4 && (x % 5 === 0)) W.box(x, groundY(x, z), z, x, MONO_Y + 5, z, 0xf2f2f2); } W.set(x, MONO_Y + 6, z, as < 1.2 ? 0x29727a : ((x & 1) ? 0x2f8f96 : 0x3aa3aa)); if (as < 1.2) W.set(x, MONO_Y + 7, z, 0x2f8f96); });
  // railroad: rails + ties painted into the track bed
  rasterPath(railPath, 1.75, (x, z, u, s, d) => { if (!inMap(x, z) || !INS[mi(x, z)]) return; const as = Math.abs(s), y = G - 1; if (!W.get(x, y, z)) return; W.set(x, y, z, (as > 0.75 && as < 1.6) ? 0x45424a : (Math.floor(d / 1.5) % 2 ? 0x6b4a2f : BALLAST[(hash2(x, z) * 3) | 0])); HT[mi(x, z)] = G; });
  // Skyliner: pylons + stations
  const S = LAY.sky;
  for (const px of [-58, -20, 20]) { W.box(px, G, S.z, px + 1, G + 25, S.z + 1, CONC); W.box(px, G + 26, S.z - 4, px + 1, G + 26, S.z + 5, 0xcfd3d8); W.box(px, G + 27, S.z - 4, px + 1, G + 27, S.z - 3, 0x8a9099); W.box(px, G + 27, S.z + 4, px + 1, G + 27, S.z + 5, 0x8a9099); for (let dz = 0; dz <= 1; dz++) OCC[mi(px, S.z + dz)] = OCC[mi(px + 1, S.z + dz)] = 1; }
  for (const [sx, cols] of [[S.xw, [0x19a7a8, 0xffd23f]], [S.xe, [0xff6f91, 0xffd23f]]]) {
    for (const [ox, oz] of [[-6, -5], [5, -5], [-6, 5], [5, 5]]) W.box(sx + ox, G, S.z + oz, sx + ox, G + 8, S.z + oz, 0xf2f2f2);
    for (let x = -7; x <= 6; x++) for (let z = -6; z <= 6; z++) { const arch = Math.round(2.2 * Math.cos(z / 6 * Math.PI / 2)); W.set(sx + x, G + 9 + arch, S.z + z, ((x + 70) % 4 < 2) ? cols[0] : cols[1]); }
    W.box(sx - 5, G, S.z - 1, sx + 4, G, S.z + 1, 0xd9d2c4);
  }
})();

// ═════════ VEGETATION ═════════
const PALM_G = [0x49b257, 0x389d48, 0x63cc6b, 0x3da84e], TRUNK = [0x8b6b47, 0x7c5e3d, 0x9a7a54];
function canPlant(x, z, r = 0) { if (!inMap(x, z)) return false; const i = mi(x, z); return INS[i] && !OCC[i] && ZN[i] !== Z_WATER && ZN[i] !== Z_RAIL && ZN[i] !== Z_BLDG && ZN[i] !== Z_STREET && ZN[i] !== Z_PLAZA && ZN[i] !== Z_PATH && WILD[i] >= r && !W.get(x, HT[i], z); }
function mark(x, z, r) { for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (inMap(x + dx, z + dz) && dx * dx + dz * dz <= r * r) OCC[mi(x + dx, z + dz)] = 1; }
function palm(x, z, h, o = {}) {
  const y0 = groundY(x, z), rnd = mulberry32(x * 131 + z * 71 + 3), lx = o.lx !== undefined ? o.lx : (rnd() < 0.5 ? (rnd() < 0.5 ? 1 : -1) : 0), lz = o.lz !== undefined ? o.lz : (rnd() < 0.3 ? (rnd() < 0.5 ? 1 : -1) : 0), royal = o.royal;
  let tx = x, tz = z;
  for (let k = 0; k < h; k++) { const f = k / h; tx = x + Math.round(lx * f * f * (o.lean || 2)); tz = z + Math.round(lz * f * f * (o.lean || 2)); W.set(tx, y0 + k, tz, royal ? (k > h - 3 ? 0x5fae4a : [0xb9ae9c, 0xaba08e]) : TRUNK[k % 3]); }
  const ty = y0 + h;
  W.set(tx, ty, tz, PALM_G); W.set(tx, ty + 1, tz, PALM_G);
  const L = o.big ? 5 : 4;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const diag = dx && dz, n = diag ? L - 1 : L;
    for (let k = 1; k <= n; k++) { const dy = k === 1 ? 1 : k === 2 ? 1 : k === 3 ? 0 : k === 4 ? -1 : -2; W.setIfEmpty(tx + dx * k, ty + dy + (diag ? 0 : 0), tz + dz * k, PALM_G); }
  }
  if (!royal && rnd() < 0.6) { W.setIfEmpty(tx + 1, ty - 1, tz, 0x6b4a2f); W.setIfEmpty(tx, ty - 1, tz + 1, 0x6b4a2f); }
  mark(x, z, 1);
}
const OAK_G = [0x3a8c3f, 0x469c46, 0x327c39, 0x55ac4f], OAK_L = [0x6cbd58, 0x7acb62], MOSS = [0xa9b6a3, 0x98a694, 0xb8c2b1];
function oak(x, z, s = 1) {
  const y0 = groundY(x, z), rnd = mulberry32(x * 37 + z * 91 + 11), h = 3 + (rnd() * 2 | 0), rx = (4.5 + rnd() * 2.5) * s, rz = (4.5 + rnd() * 2.5) * s, ry = 2.6 + rnd() * 1.2;
  W.box(x, y0, z, x + 1, y0 + h, z + 1, [0x5a4030, 0x4f3829, 0x664a37]);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) W.line(x + 0.5, y0 + h - 1, z + 0.5, x + dx * rx * 0.55, y0 + h + 1, z + dz * rz * 0.55, 0.6, 0x5a4030);
  const leaf = (xx, yy, zz) => { if (hash3(xx * 3, yy * 7, zz * 5) < 0.09) return -1; const n = fbm3(xx * 0.2, yy * 0.2, zz * 0.2, 2); return (yy > y0 + h + ry && n > 0.5) ? OAK_L[(hash3(xx, yy, zz) * 2) | 0] : OAK_G[(hash3(xx, yy, zz) * 4) | 0]; };
  W.ell(x + 0.5, y0 + h + ry * 0.7, z + 0.5, rx, ry, rz, leaf);
  for (let k = 0; k < 3; k++) { const a = rnd() * TAU; W.ell(x + Math.cos(a) * rx * 0.5, y0 + h + ry * 0.8 + rnd(), z + Math.sin(a) * rz * 0.5, rx * 0.55, ry * 0.8, rz * 0.55, leaf); }
  // Spanish moss
  for (let k = 0; k < 14 * s; k++) { const a = rnd() * TAU, d = 0.4 + rnd() * 0.55, mx = Math.round(x + Math.cos(a) * rx * d), mz = Math.round(z + Math.sin(a) * rz * d); let yy = y0 + h + 1; while (yy < y0 + h + 8 && !W.get(mx, yy, mz)) yy++; if (yy >= y0 + h + 8) continue; const L = 1 + (rnd() * 3 | 0); for (let q = 1; q <= L; q++) W.setIfEmpty(mx, yy - q, mz, MOSS); }
  mark(x, z, Math.ceil(rx * 0.8));
}
function cypress(x, z, h) {
  const y0 = groundY(x, z), CG = [0x4f8f4a, 0x5a9a52, 0x43803f, 0x67a85c];
  W.box(x, y0, z, x, y0 + h - 2, z, [0x7a5a44, 0x6d4f3b]); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (hash3(x + dx, 1, z + dz) < 0.6) W.setIfEmpty(x + dx, y0, z + dz, 0x7a5a44);
  for (let y = y0 + 3; y <= y0 + h; y++) { const t = (y - y0 - 3) / (h - 3), r = 2.5 * (1 - t) + 0.5 + ((y & 1) ? 0.4 : 0); for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + dz * dz <= r * r && hash3(x + dx, y, z + dz) > 0.12) W.setIfEmpty(x + dx, y, z + dz, CG); }
  W.set(x, y0 + h + 1, z, CG); mark(x, z, 2);
}
function pine(x, z, h) {
  const y0 = groundY(x, z), PG = [0x2f6f3f, 0x3a7d48, 0x286238];
  W.box(x, y0, z, x, y0 + h, z, [0x8a5f3c, 0x7d5535]);
  W.ell(x, y0 + h + 0.5, z, 2.4, 1.6, 2.4, PG); W.ell(x + 1, y0 + h - 2.5, z, 1.8, 1.1, 1.8, PG); W.ell(x - 1, y0 + h - 4.5, z + 1, 1.5, 0.9, 1.5, PG); mark(x, z, 1);
}
function acacia(x, z) {
  const y0 = groundY(x, z), rnd = mulberry32(x * 17 + z * 29), h = 4 + (rnd() * 3 | 0), AG = [0x7a9a3a, 0x8fae45, 0x68882f, 0x9ab84e], dx = rnd() < 0.5 ? 1 : -1;
  for (let k = 0; k < h; k++) W.set(x + (k > h / 2 ? dx : 0), y0 + k, z, [0x6b5038, 0x5e4630]);
  W.line(x + dx, y0 + h - 1, z, x + dx * 4, y0 + h + 2, z + 2, 0, 0x6b5038); W.line(x + dx, y0 + h - 1, z, x - dx * 3, y0 + h + 2, z - 2, 0, 0x6b5038); W.line(x + dx, y0 + h - 1, z, x + dx, y0 + h + 2, z - 3, 0, 0x6b5038);
  const r = 5 + rnd() * 2.5; W.ell(x + dx, y0 + h + 3, z, r, 1.3, r * (0.8 + rnd() * 0.3), (xx, yy, zz) => hash3(xx, yy, zz) < 0.1 ? -1 : AG[(hash3(xx * 3, yy, zz * 3) * 4) | 0]); mark(x, z, 3);
}
function bush(x, z, flowers) { const y0 = groundY(x, z), BG = [0x3d9a3f, 0x47a646, 0x338a38]; W.ell(x, y0 + 0.4, z, 1.5, 1.2, 1.5, BG); if (flowers !== undefined) { W.setIfSolid(x + 1, y0 + 1, z, flowers); W.setIfSolid(x, y0 + 1, z + 1, flowers); W.set(x, y0 + 2, z, flowers); } mark(x, z, 1); }
function rockPile(x, z, c) { const y0 = groundY(x, z); W.ell(x, y0 + 0.2, z, 1.6, 1.3, 1.4, c); mark(x, z, 1); }

(function plantWorld() {
  const rnd = mulberry32(2026), L = LAY;
  // palm-covered island in the lagoon
  for (let k = 0; k < 9; k++) { const a = k * TAU / 9 + rnd(), d = k === 0 ? 0 : 2 + rnd() * 3.2, x = Math.round(L.lagIsle.x + Math.cos(a) * d), z = Math.round(L.lagIsle.z + Math.sin(a) * d); if (canPlant(x, z)) palm(x, z, 7 + (rnd() * 5 | 0), { big: k % 3 === 0 }); }
  for (let k = 0; k < 8; k++) { const a = rnd() * TAU, d = rnd() * 5, x = Math.round(L.lagIsle.x + Math.cos(a) * d), z = Math.round(L.lagIsle.z + Math.sin(a) * d); if (canPlant(x, z)) bush(x, z, k % 2 ? 0xff7ab8 : undefined); }
  // Bay Lake island + Tom Sawyer island
  for (let k = 0; k < 5; k++) { const x = Math.round(126 + (rnd() * 2 - 1) * 3), z = Math.round(52 + (rnd() * 2 - 1) * 3); if (canPlant(x, z)) (k % 2 ? palm(x, z, 6 + (rnd() * 4 | 0)) : cypress(x, z, 8 + (rnd() * 3 | 0))); }
  for (let k = 0; k < 16; k++) { const x = Math.round(L.river.x + (rnd() * 2 - 1) * 10), z = Math.round(L.river.z + (rnd() * 2 - 1) * 7); if (canPlant(x, z, 2)) (k % 3 === 0 ? oak(x, z, 0.75) : k % 3 === 1 ? pine(x, z, 8 + (rnd() * 4 | 0)) : cypress(x, z, 8 + (rnd() * 4 | 0))); }
  // formal gardens: topiary rings
  for (let k = 0; k < 10; k++) { const a = k * TAU / 10 + 0.31, x = Math.round(Math.cos(a) * 10.5), z = Math.round(-58 + Math.sin(a) * 10.5); if (canPlant(x, z)) topiary(x, z, ['ball', 'cone', 'double', 'spiral'][k % 4]); }
  for (const [x, z, kd] of [[-16, 14, 'double'], [16, 14, 'double'], [-22, 24, 'spiral'], [22, 24, 'spiral'], [-15, 28, 'ball'], [15, 28, 'ball'], [-16, 73, 'cone'], [16, 73, 'cone'], [-19, 66, 'ball'], [19, 66, 'ball'], [-30, 93, 'double'], [30, 93, 'double'], [48, -6, 'ball'], [66, 0, 'cone'], [-27, 30, 'cone'], [27, 30, 'cone']]) if (canPlant(x, z)) topiary(x, z, kd);
  flowerBed(-18, 20, 4, 3, [0xff3b4e, 0xffd91a, 0xa64dff], 0x3fae49); flowerBed(18, 20, 4, 3, [0xa64dff, 0xffd91a, 0xff3b4e], 0x3fae49);
  flowerBed(0, -58, 2.4, 2.4, [0xffd91a, 0xff3b4e], undefined); W.box(0, G, -58, 0, G + 2, -58, 0xe8e0cf); W.set(0, G + 3, -58, E(0xbdf3ff));
  flowerBed(-36, 84, 5, 2.5, [0xff3b4e, 0xffffff, 0xffd91a], 0x3fae49); flowerBed(36, 84, 5, 2.5, [0xffd91a, 0xa64dff, 0xff7ab8], 0x3fae49);
  flowerBed(-112, -62, 4, 2.5, [0xa64dff, 0xff7ab8], 0x2f7a35); flowerBed(78, -52, 4, 3, [0xff3b4e, 0xffd91a, 0xffffff], 0x3fae49); flowerBed(46, 20, 4, 3, [0xff8a1f, 0xffd91a, 0xff3b4e], 0x3fae49);
  // path-side flower ribbons
  for (let z = Z0 + 3; z < Z1 - 3; z++) for (let x = X0 + 3; x < X1 - 3; x++) { const i = mi(x, z); if (ZN[i] !== Z_GRASS || OCC[i] || WILD[i] > 2.3) continue; if (fbm2(x * 0.11 + 9, z * 0.11 + 4, 2) > 0.57) { const n = Math.floor(fbm2(x * 0.045, z * 0.045, 2) * 9); flower(x, z, [0xff3b4e, 0xffd91a, 0xa64dff, 0xff7ab8, 0xff8a1f, 0xffffff][n % 6]); } }
  // jittered-grid scatter
  for (let gz = Z0 + 4; gz < Z1 - 4; gz += 5) for (let gx = X0 + 4; gx < X1 - 4; gx += 5) {
    const x = gx + (rnd() * 5 | 0), z = gz + (rnd() * 5 | 0); if (!inMap(x, z)) continue; const i = mi(x, z), zone = ZN[i]; if (!INS[i] || OCC[i]) continue;
    const r = rnd(), nearMono = MONO_NEAR[i];
    if (zone === Z_GRASS) {
      const grove = fbm2(x * 0.028 + 3, z * 0.028 + 8, 3), rim = ED[i] < 9, shore = LDW[i] < 6;
      if (r > 0.86) continue;
      if (nearMono) { if (canPlant(x, z, 1)) bush(x, z, r < 0.3 ? FLOWERS[(r * 30 | 0) % 7] : undefined); continue; }
      if (shore && r < 0.5) { if (canPlant(x, z, 2)) cypress(x, z, 9 + (rnd() * 5 | 0)); }
      else if (rim || grove < 0.4) { if (canPlant(x, z, 1)) palm(x, z, 7 + (rnd() * 7 | 0), { royal: rnd() < 0.22, big: rnd() < 0.4 }); else if (canPlant(x, z)) bush(x, z); }
      else if (grove > 0.56) { if (r < 0.62 && canPlant(x, z, 4)) oak(x, z, 0.85 + rnd() * 0.5); else if (canPlant(x, z, 2)) (rnd() < 0.5 ? pine(x, z, 9 + (rnd() * 5 | 0)) : bush(x, z, rnd() < 0.4 ? 0xff7ab8 : undefined)); }
      else { if (r < 0.3 && canPlant(x, z, 4)) oak(x, z, 0.8 + rnd() * 0.3); else if (r < 0.62 && canPlant(x, z, 1)) palm(x, z, 6 + (rnd() * 6 | 0), { royal: rnd() < 0.3 }); else if (canPlant(x, z, 1)) bush(x, z, rnd() < 0.5 ? FLOWERS[(rnd() * 7) | 0] : undefined); }
    } else if (zone === Z_SAV) {
      if (nearMono) continue;
      if (r < 0.2 && canPlant(x, z, 3) && Math.hypot(x - L.tree.x, z - L.tree.z) > 24) acacia(x, z);
      else if (r < 0.3 && canPlant(x, z, 1)) rockPile(x, z, [0xa9977a, 0x9c8a6e, 0xb5a487]);
      else if (r < 0.42 && canPlant(x, z, 1)) { const y = groundY(x, z); W.cone(x, z, 1.2, 0.3, y, y + 2 + (rnd() * 2 | 0), [0xb5773f, 0xa86c38]); mark(x, z, 1); }
      else if (r < 0.75 && canPlant(x, z)) { W.set(x, groundY(x, z), z, [0xd8c86a, 0xb5a84f, 0x9fb04c]); if (rnd() < 0.5) W.setIfEmpty(x + 1, groundY(x + 1, z), z, 0xcbbb5e); }
    } else if (zone === Z_SAND) {
      if (r < 0.22 && canPlant(x, z) && LDW[i] > 1.3) palm(x, z, 6 + (rnd() * 6 | 0), { big: rnd() < 0.3 });
    }
  }
  // extra palms framing key landmarks
  for (const [x, z, h] of [[-128, -68, 12], [-96, -66, 13], [-134, -78, 11], [-92, -76, 12], [50, 100, 11], [96, 100, 12], [56, 36, 12], [94, 36, 11], [-30, 96, 10], [30, 96, 10], [78, -22, 11], [44, -24, 10], [124, -62, 11], [72, -100, 12], [130, -100, 12], [-44, 96, 9], [44, 96, 9]]) if (canPlant(x, z)) palm(x, z, h, { royal: true, big: true });
})();

// ═════════ CLIFF DRESSING: moss, roots, Spanish moss, bougainvillea, fronds, outcrops ═════════
(function dressCliffs() {
  const rnd = mulberry32(909), MOSSG = [0x5d9b3a, 0x6fb044, 0x4b8a35, 0x7abf4e], ROOT = [0x6b4a2f, 0x7c5a3a, 0x5a3d26], PINK = [0xff4fa3, 0xe83e8c, 0xff7cc0, 0xd6337a, 0xff9ad0], VINE = [0x3f8f3a, 0x4fa343, 0x2f7a2f];
  const rim = [];
  for (let z = Z0 + 3; z < Z1 - 3; z++) for (let x = X0 + 3; x < X1 - 3; x++) {
    const i = mi(x, z); if (!INS[i] || ED[i] > 8) continue;
    // moss on ledges and damp faces
    if (ZN[i] !== Z_WATER) for (let y = -48; y <= 0; y++) { const v = W.get(x, y, z); if (!v || (v & WATER)) continue; const up = !W.get(x, y + 1, z), side = !W.get(x + 1, y, z) || !W.get(x - 1, y, z) || !W.get(x, y, z + 1) || !W.get(x, y, z - 1); if (!up && !side) continue; const n = fbm3(x * 0.075, y * 0.11, z * 0.075, 2); if ((up && n > 0.43) || n > 0.63) W.set(x, y, z, MOSSG); }
    if (ED[i] < 1.6 && ZN[i] !== Z_WATER) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!INS[mi(x + dx, z + dz)]) { rim.push([x, z, dx, dz]); break; }
  }
  for (const [x, z, dx, dz] of rim) {
    const ox = x + dx, oz = z + dz, h = hash2(x * 7 + 1, z * 13 + 5), a = Math.atan2(z, x), bg = fbm2(Math.cos(a) * 9 + 4, Math.sin(a) * 9 + 2, 2);
    if (W.get(ox, 0, oz)) continue;
    if (bg > 0.6) {                      // bougainvillea cascade
      const Ln = 3 + Math.floor(hash2(x, z) * 8 * (bg - 0.5) * 6);
      for (let k = 0; k <= Ln; k++) if (hash3(ox, k, oz) > 0.18 * k / Ln) W.setIfEmpty(ox, G - 1 - k, oz, hash3(ox, k * 3, oz) < 0.14 ? VINE : PINK);
      if (h < 0.55) { W.setIfEmpty(x, groundY(x, z), z, PINK); if (h < 0.25) W.setIfEmpty(x, groundY(x, z) + 1, z, PINK); if (h < 0.3) for (let k = 0; k < Ln * 0.6; k++) W.setIfEmpty(ox + dx, G - 2 - k, oz + dz, PINK); }
    } else if (h < 0.11) { const Ln = 3 + Math.floor(hash2(z, x) * 10); for (let k = 0; k < Ln; k++) W.setIfEmpty(ox, G - 2 - k, oz, ROOT); if (Ln > 7) W.setIfEmpty(ox + dx, G - 2 - Ln, oz + dz, ROOT); }
    else if (h < 0.2) { const Ln = 2 + Math.floor(hash2(z, x) * 6); for (let k = 0; k < Ln; k++) W.setIfEmpty(ox, G - 1 - k, oz, MOSS); }
    else if (h < 0.29) { const Ln = 3 + Math.floor(hash2(z, x) * 8); for (let k = 0; k < Ln; k++) W.setIfEmpty(ox, G - 1 - k, oz, hash3(ox, k, oz) < 0.25 ? 0x6fcf4a : VINE); }
    else if (h < 0.325) { for (let k = 1; k <= 5; k++) { const yy = G + 1 - Math.round(k * k / 4); W.setIfEmpty(x + dx * k, yy, z + dz * k, PALM_G); if (k > 1) W.setIfEmpty(x + dx * k + dz, yy - 1, z + dz * k + dx, PALM_G); } }
    else if (h > 0.985) {                 // mossy rock outcrop
      const d = 5 + rnd() * 30, rx = 2.4 + rnd() * 2.4, ry = 1.7 + rnd() * 1.5, cxo = x + dx * 1.6, czo = z + dz * 1.6, cyo = -d;
      W.ell(cxo, cyo, czo, rx, ry, rx, (xx, yy, zz) => INS[mi(xx, zz)] && W.get(xx, yy, zz) ? -1 : (yy >= cyo + ry - 1.2 ? MOSSG[(hash3(xx, yy, zz) * 4) | 0] : strata(xx, yy + 6, zz)[0]));
      for (let k = 0; k < 5; k++) { const sx = Math.round(cxo + (rnd() * 2 - 1) * rx), sz = Math.round(czo + (rnd() * 2 - 1) * rx), yb = Math.round(cyo - ry); if (W.get(sx, yb + 1, sz) && !INS[mi(sx, sz)]) for (let q = 0; q < 2 + rnd() * 5; q++) W.setIfEmpty(sx, yb - q, sz, rnd() < 0.5 ? MOSS : ROOT); }
    }
  }
  // palms and bushes leaning out over the rim
  for (let k = 0; k < rim.length; k += 9) { const [x, z, dx, dz] = rim[k]; const px = x - dx * 2, pz = z - dz * 2; if (hash2(x, z) < 0.55 && canPlant(px, pz) && !MONO_NEAR[mi(px, pz)]) palm(px, pz, 6 + (hash2(z, x) * 5 | 0), { lx: dx, lz: dz, lean: 3, big: true }); }
})();

// ═════════ BIG THUNDER MOUNTAIN ═════════
const BTM_TRACK = [[19, 3, 12], [26, 3, 10], [29, 3, 16], [25, 3, 21], [14, 4, 22], [-4, 7, 23], [-19, 9, 18], [-26, 10, 5], [-25, 12, -11], [-16, 14, -23], [-2, 15, -26], [12, 13, -24], [23, 11, -16], [27, 9, -4], [19, 8, 4], [8, 7, 8], [-2, 7, 6], [-12, 6, 5], [-19, 5, 10], [-14, 3.5, 17], [-2, 3, 17], [10, 3, 14]];
const btmPath = new Path(BTM_TRACK.map(p => [LAY.btm.x + p[0], G + p[1], LAY.btm.z + p[2]]), true);
function buildBigThunder() {
  const { x: cx, z: cz } = LAY.btm, b = G;
  const BAND = [0xc85a2e, 0xb84a24, 0xd96f3a, 0xe58c4d, 0xa63f1f, 0xcf6230, 0xdb7a40, 0x9c3a1c, 0xc2522a, 0xe2884a];
  const rock = (x, y, z) => { const yy = y + 1.6 * Math.sin(x * 0.21 + z * 0.13) + 1.2 * Math.sin(z * 0.17 - x * 0.09); const c = BAND[((Math.floor(yy / 3) % BAND.length) + BAND.length) % BAND.length]; return hash3(x, y, z) < 0.12 ? shade(c, 0.88) : c; };
  const buttes = [[-2, -4, 13.5, 46], [16, -8, 9.5, 35], [-14, 2, 9.5, 30], [6, 12, 8, 21], [22, 8, 7, 17], [-16, -16, 7.5, 26], [-5, 17, 6, 11], [14, -20, 7, 22],
  [11, -1, 2.6, 31], [-8, 11, 2.2, 21], [21, -2, 2.4, 25], [-21, -6, 2.1, 19], [25, -13, 2.0, 13], [0, -20, 2.6, 27], [-10, -23, 2.0, 16], [3, 4, 2.2, 23], [-22, 13, 1.9, 12]];
  buttes.forEach(([bx, bz, r, h], idx) => {
    for (let y = 0; y <= h; y++) {
      const t = y / h, slim = r < 3, prof = slim ? 1 - 0.45 * t : 1 - 0.74 * Math.pow(t, 1.25), band = Math.floor((y + idx * 3) / 4), ry = r * prof * (0.9 + 0.2 * hash3(band, idx, 5)) * (slim && (band % 3 === 0) ? 1.2 : 1);
      const R = Math.ceil(ry * 1.3);
      for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) {
        const rho = Math.hypot(x, z), th = Math.atan2(z, x), rr = ry * (1 + 0.24 * (vnoise3(Math.cos(th) * 1.7 + idx * 9, y * 0.11, Math.sin(th) * 1.7) - 0.5) * 2);
        if (rho <= rr) W.set(cx + bx + x, b + y, cz + bz + z, y === h ? 0xe0884e : rock);
      }
    }
  });
  // scattered boulders
  const rnd = mulberry32(21);
  for (let k = 0; k < 26; k++) { const a = rnd() * TAU, d = 8 + rnd() * 18, x = Math.round(cx + Math.cos(a) * d * 1.05), z = Math.round(cz + Math.sin(a) * d * 0.9); if (ZN[mi(x, z)] !== Z_DESERT) continue; W.ell(x, groundY(x, z) + 0.3, z, 1 + rnd() * 1.6, 0.8 + rnd() * 1.2, 1 + rnd() * 1.6, rock); }
  // mine-train track: carve tunnels, then lay ties/rails and trestle supports
  const n = Math.ceil(btmPath.len / 0.3), p = new THREE.Vector3(), tg = new THREE.Vector3();
  for (let k = 0; k < n; k++) { btmPath.at(k / n, p); for (let dy = 1; dy <= 4; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dz * dz <= 5 && !(dy === 4 && dx * dx + dz * dz > 2)) W.set(Math.round(p.x) + dx, Math.round(p.y) + dy - 1, Math.round(p.z) + dz, 0); }
  const WOOD = [0x8a5a34, 0x7c4f2d, 0x96643b], RAIL = 0x3d3a3c;
  for (let k = 0; k < n; k++) {
    const u = k / n; btmPath.at(u, p); btmPath.tan(u, tg); const tl = Math.hypot(tg.x, tg.z) || 1, nx = -tg.z / tl, nz = tg.x / tl, y = Math.round(p.y) - 1, s = Math.floor(u * btmPath.len);
    for (const o of [-1.2, 0, 1.2]) { const x = Math.round(p.x + nx * o), z = Math.round(p.z + nz * o); W.set(x, y, z, o === 0 ? (s % 2 ? WOOD : 0x5a3a22) : RAIL); }
    if (s % 5 === 0) for (const o of [-1.2, 1.2]) { const x = Math.round(p.x + nx * o), z = Math.round(p.z + nz * o); let yy = y - 1, c = 0; while (yy >= b - 1 && !W.get(x, yy, z) && c < 40) { W.set(x, yy, z, WOOD); yy--; c++; } }
    if (s % 5 === 0 && y - 4 > b) for (let yy = y - 3; yy > b; yy -= 4) { const x0 = Math.round(p.x - nx * 1.2), z0 = Math.round(p.z - nz * 1.2), x1 = Math.round(p.x + nx * 1.2), z1 = Math.round(p.z + nz * 1.2); if (!W.get(Math.round(p.x), yy, Math.round(p.z))) W.line(x0, yy, z0, x1, yy, z1, 0, WOOD); }
  }
  // mining town props: headframe, water tower, loading shed
  const hx = cx + 6, hz = cz + 22;
  for (let k = 0; k < 9; k++) { W.set(hx - 2 + Math.floor(k / 4), b + k, hz, WOOD); W.set(hx + 2 - Math.floor(k / 4), b + k, hz, WOOD); } W.box(hx - 1, b + 9, hz, hx + 1, b + 9, hz, WOOD); W.box(hx - 2, b + 4, hz, hx + 2, b + 4, hz, WOOD); W.set(hx, b + 10, hz, 0x4a4a52); W.set(hx, b + 8, hz, 0x4a4a52);
  const wx = cx + 20, wz = cz + 21; for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) W.box(wx + ox, b, wz + oz, wx + ox, b + 4, wz + oz, WOOD); W.cyl(wx, wz, 2.2, b + 5, b + 8, [0x9a6b3f, 0x8c5f37]); W.cyl(wx, wz, 2.2, b + 6, b + 6, 0x4a4a52); W.cone(wx, wz, 2.6, 0.3, b + 9, b + 11, [0x6e4a2c, 0x5e3f26]);
  W.box(cx + 11, b + 5, cz + 12, cx + 19, b + 5, cz + 16, [0x7c4f2d, 0x6e4526]); W.box(cx + 12, b + 6, cz + 13, cx + 18, b + 6, cz + 15, [0x6e4526, 0x5f3b20]); for (const [ox, oz] of [[11, 12], [19, 12], [11, 16], [19, 16], [15, 12], [15, 16]]) W.box(cx + ox, b, cz + oz, cx + ox, b + 4, cz + oz, WOOD);
  W.set(cx + 15, b + 4, cz + 16, E2(0xffb347)); W.set(cx + 12, b + 4, cz + 12, E(0xffb347)); W.set(cx + 18, b + 4, cz + 12, E(0xffb347));
  // saguaro cacti + sage
  for (let k = 0; k < 60; k++) {
    const x = Math.round(cx + (rnd() * 2 - 1) * 30), z = Math.round(cz + (rnd() * 2 - 1) * 27); if (!inMap(x, z) || ZN[mi(x, z)] !== Z_DESERT || OCC[mi(x, z)]) continue; const y = groundY(x, z); if (W.get(x, y, z) || W.get(x, y + 3, z) || !W.get(x, y - 1, z)) continue; OCC[mi(x, z)] = 1;
    if (rnd() < 0.4) { const h = 3 + (rnd() * 3 | 0), CG = [0x4f9a4a, 0x458c42]; W.box(x, y, z, x, y + h, z, CG); if (h > 3) { const s = rnd() < 0.5 ? 1 : -1; W.set(x + s, y + 2, z, CG); W.set(x + s, y + 3, z, CG); if (rnd() < 0.5) { W.set(x - s, y + 1, z, CG); W.set(x - s, y + 2, z, CG); } } }
    else W.set(x, y, z, [0x9aa66a, 0x8a9a5c, 0xb0b878]);
  }
}
buildBigThunder();

// ═════════ HOLLYWOOD TOWER HOTEL ═════════
const TOWER_SHAFT = { x: LAY.tower.x, z: LAY.tower.z + 5, y0: G + 15, y1: G + 48 };
function buildTower() {
  const { x: cx, z: cz } = LAY.tower, b = G;
  const ST = [0xcf9a86, 0xc98f7c, 0xd6a590, 0xc28773], TILE = [0xa3523a, 0x964a34, 0xae5b41], DK = 0x33262a;
  const wall = (x, y, z) => { let c = ST[(hash3(x, y, z) * 4) | 0]; const st = vnoise2(x * 0.95 + z * 0.8 + 11, y * 0.06), n = fbm3(x * 0.11, y * 0.06, z * 0.11, 2); if (st > 0.64) c = mixc(c, 0x7d5247, Math.min(0.55, 0.25 + (st - 0.64) * 2)); if (n > 0.6) c = mixc(c, 0xe6c2ad, 0.4); return mixc(c, 0x8a5a4c, clamp((y - (b + 38)) / 40, 0, 1) * 0.3); };
  const B = (x0, y0, z0, x1, y1, z1, c) => W.box(cx + x0, b + y0, cz + z0, cx + x1, b + y1, cz + z1, c), S = (x, y, z, c) => W.set(cx + x, b + y, cz + z, c);
  B(-8, 0, -7, 8, 52, 5, wall); B(-15, 0, -6, -9, 40, 8, wall); B(9, 0, -6, 15, 40, 8, wall);
  // lobby wing with arcade + tiled roof
  B(-12, 0, 6, 12, 9, 12, wall); for (let k = 0; k < 3; k++) B(-13 + k, 10 + k, 5 + k, 13 - k, 10 + k, 13 - k, TILE);
  for (let x = -9; x <= 9; x += 3) { for (let y = 0; y <= 4; y++) S(x, y, 12, y === 4 ? wall : (x === 0 ? E(0xffc46a) : DK)); S(x + 1, 3, 12, wall); }
  for (let y = 0; y <= 5; y++) for (let x = -1; x <= 1; x++) S(x, y, 12, y === 5 && x !== 0 ? wall : E(0xffc46a));
  // wing roofs: parapet, tile hip, corner cupolas
  for (const sx of [-1, 1]) {
    const xa = Math.min(sx * 9, sx * 15), xc = Math.max(sx * 9, sx * 15);
    crenelBox(W, cx + xa, cz - 6, cx + xc, cz + 8, b + 41, ST, 3);
    for (let k = 0; k < 3; k++) B(xa + 1 + k, 41 + k, -5 + k, xc - 1 - k, 41 + k, 7 - k, TILE);
    const ux = sx * 13, uz = 6; B(ux - 1, 41, uz - 1, ux + 1, 46, uz + 1, wall); S(ux, 44, uz + 1, DK); S(ux + sx, 44, uz, DK); S(ux, 45, uz + 1, DK); W.sph(cx + ux, b + 47.6, cz + uz, 2.1, TILE); B(ux, 50, uz, ux, 52, uz, 0x4a3a34);
  }
  // crown of the central tower
  crenelBox(W, cx - 8, cz - 7, cx + 8, cz + 5, b + 53, ST, 3);
  B(-6, 53, -6, 6, 58, 3, wall); for (const x of [-4, -1, 2, 5]) for (let y = 54; y <= 56; y++) S(x - (x > 0 ? 1 : 0), y, 3, DK);
  for (let k = 0; k < 3; k++) B(-7 + k, 59 + k, -7 + k, 7 - k, 59 + k, 4 - k, TILE);
  B(-3, 59, -6, 3, 66, -1, wall); for (let k = 0; k < 4; k++) B(-4 + k, 67 + k, -7 + k, 4 - k, 67 + k, 0 - k, TILE); B(0, 71, -3, 0, 76, -3, 0x4a3a34); S(0, 77, -3, E(0xc9a6ff));
  for (const x of [-2, 0, 2]) { S(x, 62, -1, DK); S(x, 63, -1, DK); }
  for (const sx of [-6, 6]) { B(sx - 1, 53, 2, sx + 1, 57, 4, wall); W.sph(cx + sx, b + 58.6, cz + 3, 2.1, TILE); B(sx, 61, 3, sx, 63, 3, 0x4a3a34); S(sx, 55, 4, DK); S(sx, 56, 4, DK); }
  // window grid
  const win = (x, y, z) => { const h = hash3(x * 3, y, z * 5); S(x, y, z, h < 0.16 ? E(0xffb060) : h < 0.22 ? E(0xb9a4ff) : 0x3a3038); S(x, y + 1, z, h < 0.16 ? E(0xffb060) : h < 0.22 ? E(0xb9a4ff) : 0x3a3038); };
  for (let y = 13; y <= 48; y += 4) { for (let x = -6; x <= 6; x += 3) win(x, y, 5); for (let z = -5; z <= 3; z += 3) { win(-8, y, z); win(8, y, z); } }
  for (let y = 12; y <= 36; y += 4) for (const sx of [-1, 1]) { for (const x of [10, 12, 14]) win(sx * x, y, 8); for (let z = -4; z <= 6; z += 3) win(sx * 15, y, z); }
  // lightning scar: jagged scorched hole in the facade, exposing the drop shaft
  const SC = [0x3b2a27, 0x4a352f, 0x2e2220];
  for (let y = 22; y <= 51; y++) {
    const t = (y - 22) / 29, w = Math.round(2.2 + 4.6 * Math.sin(Math.PI * Math.pow(t, 0.8)) + 1.6 * Math.sin(y * 1.9) * (hash3(y, 1, 2) - 0.2)), off = Math.round(1.3 * Math.sin(y * 0.7) + 0.6 * Math.sin(y * 2.3));
    for (let x = -8; x <= 8; x++) { const d = Math.abs(x - off); if (d > w + 1) continue; if (d <= w - 1) { S(x, y, 5, 0); S(x, y, 4, SC); } else if (d <= w) S(x, y, 5, SC); else S(x, y, 5, mixc(0x6b4a3e, 0xc28773, hash3(x, y, 3))); }
  }
  for (let y = 12; y <= 50; y++) for (let x = -1; x <= 1; x++) { S(x, y, 5, 0); S(x, y, 4, 0); S(x, y, 3, 0x1c1618); }
  for (let y = 12; y <= 50; y += 1) { S(-2, y, 5, y % 4 === 0 ? 0x6b5a50 : DK); S(2, y, 5, y % 4 === 0 ? 0x6b5a50 : DK); }
  // jagged lightning crack down from the roof
  { let x = 6, y = 52; while (y > 40) { S(x, y, 5, hash3(x, y, 9) < 0.45 ? E(0xcbb8ff) : 0x2e2220); if (hash3(x, y, 7) < 0.55) x -= 1; else y -= 1; if (x < 2) break; } }
  // forecourt: gate pillars, violet lamps
  for (const sx of [-6, 6]) { W.box(cx + sx, b, cz + 19, cx + sx, b + 4, cz + 19, ST); W.set(cx + sx, b + 5, cz + 19, E2(0xc9a6ff)); warmPool(cx + sx, cz + 19, 4, 0.3); }
  lamp(cx - 14, cz + 14, 5, { col: 0xc9a6ff, pool: 4, s: 0.2, post: 0x3a3038 }); lamp(cx + 14, cz + 14, 5, { col: 0xc9a6ff, pool: 4, s: 0.2, post: 0x3a3038 });
}
buildTower();

// ═════════ CONTEMPORARY RESORT (A-frame with the monorail through its atrium) ═════════
function buildContemporary() {
  const { x0, x1, z0, z1, x: cx } = LAY.contemp, b = G, H = 33, hw0 = 15, hw1 = 4;
  const WHT = [0xf2eee6, 0xebe6dc, 0xf7f4ee], GLS = [0x2f5266, 0x2a495c, 0x35596e];
  const hwAt = (f) => Math.round(hw0 - (hw0 - hw1) * (f * 3) / (H - 1));
  for (let y = 0; y < H; y++) {
    const f = Math.floor(y / 3), ly = y % 3, hw = hwAt(f);
    for (let z = z0; z <= z1; z++) for (let x = -hw; x <= hw; x++) {
      const edge = Math.abs(x) === hw, end = z === z0 || z === z1; let c;
      if (ly === 2 || y === 0) c = WHT;
      else if (edge) c = ((z - z0) % 3 === 0) ? WHT : (hash3(x, f * 3, z) < 0.42 ? LIT : GLS);
      else if (end) c = (Math.abs(x) >= hw - 2) ? WHT : (x % 4 === 0 ? 0x9fb4bf : (hash3(x, y, z) < 0.22 ? LIT : GLS));
      else c = WHT;
      W.set(cx + x, b + y, z, c);
    }
    // balcony lip one voxel out on the long sides
    if (ly === 2 && f < 10) for (let z = z0; z <= z1; z++) { W.set(cx - hw - 1, b + y, z, WHT); W.set(cx + hw + 1, b + y, z, WHT); }
  }
  // atrium void + inner balconies with warm light
  for (let y = 7; y <= 29; y++) { const f = Math.floor(y / 3), hw = hwAt(f) - 3; if (hw < 1) continue; for (let z = z0 + 1; z <= z1 - 1; z++) for (let x = -hw; x <= hw; x++) W.set(cx + x, b + y, z, 0); for (let z = z0 + 1; z <= z1 - 1; z++) for (const sx of [-1, 1]) W.set(cx + sx * (hw + 1), b + y, z, y % 3 === 2 ? WHT : (y % 3 === 1 ? ((z % 2) ? E(0xffcf8a) : 0xe9dcc4) : 0xd9c9ae)); }
  // open ends where the monorail enters
  for (const z of [z0, z1]) for (let y = 7; y <= 22; y++) for (let x = -7; x <= 7; x++) if (Math.abs(x) <= Math.min(7, hwAt(Math.floor(y / 3)) - 3) && (y < 20 || Math.abs(x) <= 6 - (y - 20) * 2)) W.set(cx + x, b + y, z, 0);
  // platform inside
  for (let z = z0 + 6; z <= z1 - 6; z++) for (const sx of [-1, 1]) for (let x = 3; x <= 6; x++) W.set(cx + sx * x, MONO_Y - 2, z, x === 3 ? 0xffd23f : 0xd9d2c4);
  // roof details
  W.box(cx - hw1, b + H, z0, cx + hw1, b + H, z1, WHT); W.box(cx - 2, b + H + 1, z0 + 8, cx + 2, b + H + 2, z1 - 8, [0xdcd6ca, 0xd2ccc0]);
  for (let z = z0 + 4; z <= z1 - 4; z += 6) W.set(cx + 4, b + H + 1, z, E(0xff5a4d));
  // lakeside pool + marina pier (east side)
  const px = x1 + 9, pz = 58; for (let z = -5; z <= 5; z++) for (let x = -3; x <= 3; x++) { const i = mi(px + x, pz + z); if (!INS[i] || ZN[i] === Z_WATER) continue; const rim = Math.abs(x) === 3 || Math.abs(z) === 5; W.set(px + x, G - 1, pz + z, rim ? 0xf4efe4 : (0x58d8e8 | WATER | NOJIT)); OCC[i] = 1; }
  for (let x = x1 + 5; x <= x1 + 26; x++) { const i = mi(x, 78); if (ZN[i] === Z_WATER) { W.set(x, G - 1, 78, [0x9a6b3f, 0x8c5f37]); if (x % 4 === 0) W.box(x, -2, 78, x, G - 2, 78, 0x6e4a2c); } }
  for (const [x, z] of [[x0 - 5, z0 + 6], [x0 - 5, z1 - 6], [x1 + 5, z0 + 6], [x1 + 5, z1 - 6], [x0 - 5, (z0 + z1) >> 1], [x1 + 5, (z0 + z1) >> 1]]) lamp(x, z, 5, { post: 0xe6e0d4, arms: true });
}
buildContemporary();

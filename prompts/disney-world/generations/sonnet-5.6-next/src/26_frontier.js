// ───────────────────────────── Big Thunder Mountain ─────────────────────────────
const BT = { x: -82, z: 6, s: 0.75 };

// runaway mine train route, world units relative to the mountain centre
const MINE_PTS = [
  [-6, 2.2, 22.5], [7, 2.4, 22], [18, 4.4, 15], [20.5, 8.6, 3], [14, 11.8, -6], [4, 13.4, -3], [-6, 14.6, 3.5], [-16, 12.6, 0],
  [-18, 10, -10], [-8, 8.4, -18], [5, 7.4, -18.5], [17, 6.4, -11], [14.5, 8.8, 6], [3, 10.4, 13], [-9, 7.6, 14.5], [-20, 4.6, 10], [-18, 2.6, 19],
];

function buildBigThunder() {
  const S = BT.s;
  const v = new Vox(S);
  const rng = makeRng(701);
  const ROCK = [0xc4602f, 0xe5863c, 0xf6b866, 0x98402a, 0xd46f30, 0xffd59a];
  const rockCol = (x, y, z) => {
    const yy = y * S + (fbm2(x * 0.09 + 5, z * 0.09) - 0.5) * 2.2;
    const band = [0, 1, 4, 2, 3, 1, 0, 5, 4, 1, 3, 2, 0, 4, 5, 1, 3, 2][Math.floor(Math.max(0, yy) / 2.7) % 18];
    let c = ROCK[band];
    if (fract(yy / 2.7) < 0.2) c = shade(c, 0.74);
    c = shade(c, 0.9 + vnoise3(x * 0.2, y * 0.1, z * 0.2) * 0.22);
    return jit(c, 0.1, x, y, z);
  };
  const U1 = 1 / S;
  // mesa footing
  for (let z = -34; z < 34; z++)
    for (let x = -34; x < 34; x++) {
      const wx = x * S, wz = z * S;
      const d = Math.hypot(wx / 23.5, wz / 21);
      const n = fbm2(wx * 0.13 + 9, wz * 0.13 - 4);
      if (d + (n - 0.5) * 0.7 > 1) continue;
      let h = (1 - d) * 7.5 + (n - 0.4) * 6;
      if (wz > 11) h *= clamp(1 - (wz - 11) / 7, 0.06, 1);
      h = Math.max(1, Math.round((Math.floor(h / 2.2) * 2.2 + (vnoise2(wx * 0.5, wz * 0.5) - 0.5) * 1.1) * U1));
      for (let y = 0; y < h; y++) v.set(x, y, z, y === h - 1 && hash3(x, 8, z) < 0.3 ? jit(0xd89a54, 0.1, x, y, z) : rockCol(x, y, z));
    }
  // desert spires: angular fluted columns, stepped ledges and broken, jagged crowns
  const hoodoo = (wx, wz, h, r, seed, flat = false) => {
    const cx = wx * U1, cz = wz * U1, H = Math.round(h * U1);
    const lx = Math.sin(seed * 3.1) * 2.2, lz = Math.cos(seed * 2.3) * 2.2;
    for (let y = 0; y < H; y++) {
      const t = y / H;
      let rr = r * U1 * (1.22 - (flat ? 0.4 : 0.74) * Math.pow(t, 0.9));
      rr *= 1 + 0.16 * (vnoise2(y * 0.19 + seed * 7, seed) - 0.5) + (fract(y / 6 + seed) < 0.18 ? 0.12 : 0);
      const ox = lx * t * t, oz = lz * t * t;
      for (let z = Math.floor(cz + oz - rr * 1.5 - 1); z <= cz + oz + rr * 1.5 + 1; z++)
        for (let x = Math.floor(cx + ox - rr * 1.5 - 1); x <= cx + ox + rr * 1.5 + 1; x++) {
          const dx = x + 0.5 - cx - ox, dz = z + 0.5 - cz - oz;
          const a = Math.atan2(dz, dx);
          // deep vertical clefts give each column ridged, sunlit faces and dark gullies
          const flute = Math.abs(vnoise2(a * 3.1 + seed * 5, y * 0.035) - 0.5) * 2;
          const rn = rr * (0.7 + 0.62 * flute) * (1 + 0.18 * (vnoise3(x * 0.3, y * 0.22, z * 0.3) - 0.5));
          if (dx * dx + dz * dz > rn * rn) continue;
          if (!flat && t > 0.82 && vnoise3(x * 0.42 + seed, y * 0.1, z * 0.42) < (t - 0.82) * 3.6) continue;
          let c = rockCol(x, y, z);
          if (flute < 0.2) c = shade(c, 0.68);
          if (flat && t > 0.9) c = jit(0x8a3a1e, 0.14, x, y, z);
          v.set(x, y, z, c);
        }
    }
  };
  hoodoo(-5, -8, 40, 5.6, 1.2);
  hoodoo(6.5, -10.5, 32, 4.5, 2.9);
  hoodoo(-13.5, 5, 24, 4.0, 4.1);
  hoodoo(9.5, 1, 22, 3.4, 5.3);
  hoodoo(-1, -16, 27, 3.2, 0.4);
  hoodoo(-15, -12, 19, 4.6, 3.3, true);
  hoodoo(13.5, -13.5, 17, 4.2, 6.1, true);
  hoodoo(0, 5.5, 19, 3.2, 2.2);
  hoodoo(-21, -2, 18, 2.6, 1.9);
  hoodoo(21, -5, 14, 2.4, 4.7);
  hoodoo(-10.5, -3, 31, 2.7, 5.9);
  hoodoo(2.5, -3, 26, 2.4, 3.8);
  // loose boulders
  for (let i = 0; i < 60; i++) {
    const a = rng.range(0, TAU), r = rng.range(17, 25);
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.9;
    if (z > 13) continue;
    const s = rng.range(0.9, 2.6);
    v.ellipsoid(x * U1, s * 0.4, z * U1, s * U1, s * 0.8 * U1, s * U1, rockCol, 0, 0.7, 0.7);
  }

  // tunnels: clear a bore around the route, then raise timber trestles under open spans
  const path = new Path(MINE_PTS.map(([x, y, z]) => [BT.x + x, y, BT.z + z]), true);
  const p = new THREE.Vector3();
  const portals = [];
  let wasInside = false;
  for (let d = 0; d < path.length; d += 0.45) {
    path.at(d, p);
    const lx = (p.x - BT.x) * U1, ly = p.y * U1, lz = (p.z - BT.z) * U1;
    const inside = !!(v.get(Math.floor(lx), Math.floor(ly + 5), Math.floor(lz)) || v.get(Math.floor(lx), Math.floor(ly + 3), Math.floor(lz)));
    if (inside !== wasInside) portals.push(d + (inside ? -0.6 : 0.6));
    wasInside = inside;
  }
  for (let d = 0; d < path.length; d += 0.4) {
    path.at(d, p);
    const lx = (p.x - BT.x) * U1, ly = p.y * U1, lz = (p.z - BT.z) * U1;
    const R = 2.15 * U1;
    for (let y = Math.floor(ly - 0.4); y <= ly + 3.5 * U1; y++)
      for (let z = Math.floor(lz - R); z <= lz + R; z++)
        for (let x = Math.floor(lx - R); x <= lx + R; x++) {
          const dx = x + 0.5 - lx, dz = z + 0.5 - lz, dy = Math.max(0, y + 0.5 - (ly + 1.6 * U1));
          if (dx * dx + dz * dz + dy * dy * 1.4 < R * R && y * S > p.y - 0.5) v.del(x, y, z);
        }
  }
  const trestle = [];
  const wood = [0x8a5a34, 0x764a2a, 0x9a6a40];
  const tan = new THREE.Vector3();
  for (let d = 0; d < path.length; d += 3.2) {
    path.at(d, p); path.tan(d, tan);
    const l = Math.hypot(tan.x, tan.z) || 1, nx = -tan.z / l, nz = tan.x / l;
    let gy = Math.floor((p.y - 0.8) * U1);
    while (gy > 0 && !v.get(Math.floor((p.x - BT.x) * U1), gy, Math.floor((p.z - BT.z) * U1))) gy--;
    const ground = (gy + (gy > 0 ? 1 : 0)) * S;
    if (p.y - ground > 1.6) {
      for (const s of [-1, 1]) {
        const top = V3(p.x + nx * 0.9 * s, p.y - 0.15, p.z + nz * 0.9 * s), bot = V3(p.x + nx * 1.7 * s, ground - 0.3, p.z + nz * 1.7 * s);
        trestle.push(beamBox(bot, top, 0.42, 0.42, wood[(d | 0) % 3]));
      }
      for (let y = ground + 0.4; y < p.y - 2.2; y += 3) {
        trestle.push(beamBox(V3(p.x + nx * 1.5, y, p.z + nz * 1.5), V3(p.x - nx * 1.3, y + 2.4, p.z - nz * 1.3), 0.22, 0.22, wood[1]));
        trestle.push(beamBox(V3(p.x - nx * 1.5, y, p.z - nz * 1.5), V3(p.x + nx * 1.3, y + 2.4, p.z + nz * 1.3), 0.22, 0.22, wood[2]));
      }
      trestle.push(beamBox(V3(p.x + nx * 1.25, p.y - 0.35, p.z + nz * 1.25), V3(p.x - nx * 1.25, p.y - 0.35, p.z - nz * 1.25), 0.4, 0.34, wood[0]));
    }
  }
  // timber portal frames with a lantern at each tunnel mouth
  for (const d of portals) {
    path.at(d, p); path.tan(d, tan);
    const l = Math.hypot(tan.x, tan.z) || 1, nx = -tan.z / l, nz = tan.x / l;
    for (const s of [-1, 1]) trestle.push(beamBox(V3(p.x + nx * 2.0 * s, p.y - 0.3, p.z + nz * 2.0 * s), V3(p.x + nx * 2.0 * s, p.y + 3.7, p.z + nz * 2.0 * s), 0.6, 0.6, 0x5c3a22));
    trestle.push(beamBox(V3(p.x + nx * 2.5, p.y + 3.9, p.z + nz * 2.5), V3(p.x - nx * 2.5, p.y + 3.9, p.z - nz * 2.5), 0.7, 0.6, 0x6e4628));
    addLight(p.x + nx * 1.6, p.y + 3.1, p.z + nz * 1.6, 0xffa23c, 7, 1.2);
  }
  scene.add(boxMesh(trestle, { roughness: 0.9, metalness: 0 }));
  scene.add(railTrack(path, { gauge: 1.25, tie: 1.0, tieColor: 0x5b3a24, railColor: 0x9a8a80 }));

  // mine headframe, water tank, ore carts, cacti and lanterns at the foot
  const put = (wx, wz) => [Math.round(wx * U1), Math.round(wz * U1)];
  { // water tower
    const [x, z] = put(22, 12);
    for (const [ax, az] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) v.capsule([x + ax * 1.25, 0, z + az * 1.25], [x + ax * 0.85, 10, z + az * 0.85], 0.7, 0.7, 0x6b4528);
    v.cyl(x, z, 10, 18, 4.6, (a, y, c) => { const an = Math.atan2(c + 0.5 - z, a + 0.5 - x); return jit(fract(an * 18 / TAU) < 0.2 ? 0x8a6a4c : 0xd2aa78, 0.1, a, y, c); });
    for (const y of [11, 16]) v.cyl(x, z, y, y + 1, 5, 0x3f3436, M.METAL, 4);
    v.cone(x, z, 18, 23, 5.6, 0.8, J(0x5d5660, 0.14));
  }
  { // headframe
    const [x, z] = put(-14, 19.5);
    for (const s of [-4, 4]) { v.capsule([x + s, 0, z - 2], [x + s * 0.4, 15, z], 0.75, 0.75, 0x7a502e); v.capsule([x + s, 0, z + 2], [x + s * 0.4, 15, z], 0.75, 0.75, 0x7a502e); }
    v.box(x - 3, 15, z - 1, x + 4, 16, z + 1, 0x5c3a20);
    v.line([x - 3, 6, z], [x + 3, 11, z], 0x6a4428); v.line([x + 3, 6, z], [x - 3, 11, z], 0x6a4428);
    v.cyl(x + 0.5, z + 0.5, 16, 17, 2.4, 0x4a4248, M.METAL);
  }
  for (const [wx, wz] of [[24, 20], [-24, 18], [26, 2], [-26, -12], [14, 24], [-3, 26]]) { // saguaros
    const [x, z] = put(wx, wz), h = 6 + ((wx * 7 + wz) & 3);
    if (!isFree(BT.x + wx, BT.z + wz, 1, [1, 4])) continue;
    v.box(x, 0, z, x + 2, h, z + 2, J(0x4f8a3a, 0.12));
    v.box(x - 3, h - 5, z, x, h - 3, z + 1, J(0x4f8a3a, 0.12)); v.box(x - 3, h - 3, z, x - 2, h, z + 1, J(0x579640, 0.12));
    v.box(x + 2, h - 6, z, x + 4, h - 4, z + 1, J(0x4f8a3a, 0.12)); v.box(x + 3, h - 4, z, x + 4, h - 2, z + 1, J(0x579640, 0.12));
  }
  for (const [wx, wz] of [[-10, 24], [9, 26], [-22, 22], [21, 19]]) {
    const [x, z] = put(wx, wz);
    v.box(x, 0, z, x + 1, 5, z + 1, 0x4a3020); v.box(x, 5, z, x + 1, 6, z + 1, 0xffb040, M.FLICKER); v.box(x, 6, z, x + 1, 7, z + 1, 0x2e1e18);
    addLight(BT.x + wx, 4, BT.z + wz, 0xff9838, 9, 1.0);
  }
  for (let i = 0; i < 18; i++) { // barrels and crates
    const wx = rng.range(-22, 22), wz = rng.range(20, 25.5);
    const [x, z] = put(wx, wz);
    if (rng.chance(0.5)) { v.cyl(x + 1, z + 1, 0, 3, 1.5, J(0x9a6034, 0.15)); v.cyl(x + 1, z + 1, 1, 2, 1.6, 0x4a3a34); }
    else v.box(x, 0, z, x + 2, 2, z + 2, J(0xc08a50, 0.16));
  }
  addStatic(v, [BT.x, 0, BT.z]);
  addLight(BT.x, 4, BT.z + 24, 0xff8a3a, 18, 0.55);
  addLight(BT.x - 14, 13, BT.z + 19, 0xffb25c, 21, 0.6);
  addLight(BT.x + 13, 17, BT.z + 17, 0xffa060, 20, 0.5);
  addLight(BT.x - 4, 29, BT.z + 8, 0xffc47a, 17, 0.4);

  // ── the runaway train ──
  const cars = [];
  const loco = prop(0.3, (c) => {
    c.box(-8, 0, -4, 8, 2, 4, 0x2a2228);
    c.box(-1, 2, -3, 8, 8, 3, 0x2f3340, M.METAL);
    c.cyl(5, 0, 8, 14, 1.8, 0x23232c); c.cyl(5, 0, 13, 15, 2.8, 0x23232c);
    c.ellipsoid(1.5, 8.5, 0, 2, 2, 2, 0xf0b840, M.GOLD);
    c.box(-8, 2, -4, -1, 11, 4, 0xb4331f); c.box(-7, 6, -4, -2, 9, -3, 0xffd48a, M.WINDOW); c.box(-7, 6, 3, -2, 9, 4, 0xffd48a, M.WINDOW);
    c.box(-9, 11, -5, 0, 12, 5, 0x6a2216);
    for (let i = 0; i < 4; i++) c.box(8 + i, 0, -3 + i, 9 + i, 3 - (i >> 1), 3 - i, 0xf0b840, M.GOLD);
    c.box(8, 5, -1, 9, 7, 1, 0xfff2b0, M.HOT);
    for (const x of [-6, -1, 5]) { c.box(x, -2, -5, x + 3, 1, -4, 0x141018); c.box(x, -2, 4, x + 3, 1, 5, 0x141018); }
  });
  cars.push(loco);
  for (let i = 0; i < 4; i++)
    cars.push(prop(0.3, (c) => {
      c.box(-6, 0, -4, 6, 2, 4, 0x33252a);
      c.box(-6, 2, -4, 6, 6, 4, J(i % 2 ? 0xa8632f : 0x8c4e28, 0.12));
      c.carve(-5, 3, -3, 5, 7, 3);
      for (const x of [-3, 2]) for (const z of [-2, 1]) {
        const shirt = [0xff4a5a, 0x35a8ff, 0xffd23e, 0x58d06a, 0xff86cc, 0xffffff][(i * 4 + (x + 3) + z + 2) % 6];
        c.box(x, 3, z - 1, x + 2, 7, z + 1, shirt); c.box(x, 7, z - 1, x + 2, 9, z + 1, 0xe8b08a);
        c.box(x, 8, z - 2, x + 1, 11, z - 1, 0xe8b08a);
      }
      c.box(-6, 6, -4, 6, 7, -3, 0xf0b840, M.GOLD); c.box(-6, 6, 3, 6, 7, 4, 0xf0b840, M.GOLD);
      for (const x of [-4, 2]) { c.box(x, -2, -5, x + 2, 1, -4, 0x141018); c.box(x, -2, 4, x + 2, 1, 5, 0x141018); }
    }));
  cars.forEach((c) => scene.add(c));
  onFrame((t) => {
    // two laps per loop, a little faster on the descents
    const u = (t / T_LOOP) * 2 + 0.018 * Math.sin(TAU * (t / T_LOOP) * 4);
    followPath(cars, path, u * path.length, 4.1, 0.95);
  });
}

// ───────────────────────────── Rivers of America + Tom Sawyer Island ─────────────────────────────
function buildRiver() {
  const v = new Vox(0.5);
  const U2 = 2;
  // log fort on the island
  const fx = Math.round((RIVER.x + 1) * U2), fz = Math.round((RIVER.z - 1) * U2), gy = 6;
  const log = (x, y, z) => jit((x + z) & 1 ? 0x9a663c : 0x875632, 0.12, x, y, z);
  for (let x = -9; x <= 9; x++) for (const z of [-6, 6]) v.box(fx + x, 3, fz + z, fx + x + 1, gy + 5 + (x & 1), fz + z + 1, log);
  for (let z = -6; z <= 6; z++) for (const x of [-9, 9]) v.box(fx + x, 3, fz + z, fx + x + 1, gy + 5 + (z & 1), fz + z + 1, log);
  for (const [ax, az] of [[-9, -6], [9, -6], [-9, 6], [9, 6]]) {
    v.box(fx + ax - 2, 3, fz + az - 2, fx + ax + 3, gy + 10, fz + az + 3, log);
    v.box(fx + ax - 1, gy + 6, fz + az + 2, fx + ax + 1, gy + 8, fz + az + 3, 0xffb458, M.WINDOW);
    v.hip(fx + ax - 3, gy + 10, fz + az - 3, fx + ax + 4, fz + az + 4, 5, J(0x4a3426, 0.14));
  }
  v.box(fx - 2, 3, fz + 6, fx + 3, gy + 3, fz + 7, 0x2e1c12);
  v.box(fx, gy + 5, fz, fx + 1, gy + 18, fz + 1, 0xd8d4cc);
  addLight(RIVER.x + 1, 8, RIVER.z + 5, 0xff9c40, 10, 0.9);
  // landing docks with lanterns
  for (const [wx, wz, w, d] of [[-47.5, 35.5, 7, 3], [-72, 52.5, 3, 5]]) {
    v.box(wx * U2 - w, -3, wz * U2 - d, wx * U2 + w, 1, wz * U2 + d, (x, y, z) => (y < 0 && (x & 3 || z & 3) ? null : log(x, y, z)));
    v.box(wx * U2 + w - 1, 1, wz * U2 + d - 1, wx * U2 + w, 7, wz * U2 + d, 0x4a3020);
    v.box(wx * U2 + w - 2, 7, wz * U2 + d - 2, wx * U2 + w + 1, 9, wz * U2 + d + 1, 0xffc060, M.LAMP);
    addLight(wx + w / 2, 4.5, wz + d / 2, 0xffa848, 8, 1.0);
  }
  addStatic(v);
  addFlag(RIVER.x + 1.25, 12.6, RIVER.z - 0.75, 0xe8404a, 0.75);
  maskCircle(RIVER.x + 1, RIVER.z - 1, 6.5, 3);
}
BUILDERS.push(['bigThunder', buildBigThunder], ['river', buildRiver]);

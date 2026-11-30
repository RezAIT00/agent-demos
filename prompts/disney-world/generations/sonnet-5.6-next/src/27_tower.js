// ───────────────────────────── Hollywood Tower Hotel ─────────────────────────────
const TOT = { x: -124, z: -32 };

// drop-ride choreography in voxel heights, periodic and continuous over the 12 s loop
function liftHeight(t) {
  const LO = 24, HI = 92, MID = 70;
  const ease = (a, b, u) => lerp(a, b, u * u * (3 - 2 * u));
  const fall = (a, b, u) => lerp(a, b, u * u);
  const rise = (a, b, u) => lerp(a, b, 1 - (1 - u) * (1 - u));
  if (t >= 8.4 || t < 2.7) { const u = ((t - 8.4 + 12) % 12) / 6.3; return ease(LO, HI, clamp(u, 0, 1)); }
  if (t < 3.6) return HI + Math.sin((t - 2.7) / 0.9 * Math.PI * 3) * 0.5;
  if (t < 4.4) return fall(HI, LO, (t - 3.6) / 0.8);
  if (t < 5.7) return rise(LO, MID, (t - 4.4) / 1.3);
  if (t < 6.2) return MID + Math.sin((t - 5.7) / 0.5 * Math.PI * 2) * 0.4;
  if (t < 6.95) return fall(MID, LO, (t - 6.2) / 0.75);
  if (t < 7.6) return LO + Math.sin((t - 6.95) / 0.65 * Math.PI) * 7;
  return LO;
}
const boltStrength = (t) => {
  let s = 0;
  for (const [t0, len, k] of [[3.34, 0.34, 1], [3.5, 0.14, 0.8], [9.05, 0.2, 0.6]]) { const u = (t - t0) / len; if (u >= 0 && u < 1) s = Math.max(s, k * (1 - u) * (hash2(Math.floor(t * 30), 5) > 0.3 ? 1 : 0.3)); }
  return s;
};

function buildTower() {
  const v = new Vox(0.5);
  const TAN = 0xdba878, TAN2 = 0xc99266, ROSE = 0xc06c5e, TRIM = 0xf0d2ac, TILE = 0xaf4e34, TEAL = 0x4a9a8c, LIT = 0xffbe62, DARK = 0x33304e;
  // weathered stucco: vertical water stains, patches and soot
  const stucco = (base) => (x, y, z) => {
    let c = base;
    const streak = vnoise2(x * 0.55 + z * 0.55, y * 0.045);
    if (streak > 0.6) c = shade(c, 1 - (streak - 0.6) * 0.8);
    const patch = vnoise3(x * 0.12, y * 0.1, z * 0.12);
    if (patch > 0.66) c = mix(c, 0x9a6a58, (patch - 0.66) * 2.2);
    else if (patch < 0.3) c = mix(c, 0xefcfa4, (0.3 - patch) * 1.8);
    return jit(c, 0.07, x, y, z);
  };
  const tiles = (x, y, z) => jit(y % 2 ? shade(TILE, 0.82) : TILE, 0.14, x, y, z);
  const windowsZ = (x0, x1, y0, y1, z, dir, w = 2, h = 4, px = 5, py = 7) => {
    for (let y = y0; y + h <= y1; y += py)
      for (let x = x0; x + w <= x1; x += px) {
        const r = hash3(x, y, z);
        const eerie = r > 0.93, lit = r < 0.3;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) v.set(x + i, y + j, z, eerie ? 0x6fffc8 : lit ? LIT : DARK, eerie ? M.FLICKER : lit ? M.WINDOW : M.GLASS);
        for (let i = -1; i <= w; i++) v.set(x + i, y - 1, z + dir, TRIM);
        for (let i = 0; i < w; i++) v.set(x + i, y + h, z + dir, ROSE);
      }
  };
  const windowsX = (z0, z1, y0, y1, x, dir) => {
    for (let y = y0; y + 4 <= y1; y += 7)
      for (let z = z0; z + 2 <= z1; z += 5) {
        const r = hash3(z, y, x);
        for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) v.set(x, y + j, z + i, r < 0.3 ? LIT : DARK, r < 0.3 ? M.WINDOW : M.GLASS);
        for (let i = -1; i <= 2; i++) v.set(x + dir, y - 1, z + i, TRIM);
      }
  };
  const dome = (cx, cz, y, r, h) => {
    v.cyl(cx, cz, y - 1, y, r + 1, TRIM);
    for (let i = 0; i < h; i++) { const t = i / h; v.cyl(cx, cz, y + i, y + i + 1, Math.max(0.75, r * Math.sqrt(Math.max(0, 1 - t * t))), tiles); }
    v.box(Math.floor(cx), y + h, Math.floor(cz), Math.floor(cx) + 1, y + h + 5, Math.floor(cz) + 1, 0xe8b84c, M.GOLD);
  };

  // podium with arched entry
  v.box(-31, 0, -17, 31, 4, 19, stucco(0x9c6a54));
  v.box(-30, 4, -16, 30, 17, 18, stucco(ROSE));
  v.box(-31, 17, -17, 31, 19, 19, TRIM);
  for (const cx of [-22, -13, 0, 13, 22]) {
    const w = cx === 0 ? 11 : 6;
    for (let y = 2; y < 15; y++) for (let x = cx - 8; x < cx + 8; x++) {
      const dx = x + 0.5 - cx, spring = 14 - w / 2;
      const inside = Math.abs(dx) < w / 2 && (y < spring || dx * dx + (y - spring) ** 2 < (w / 2) ** 2);
      const ring = Math.abs(dx) < w / 2 + 1.4 && (y < spring || dx * dx + (y - spring) ** 2 < (w / 2 + 1.4) ** 2);
      if (inside) v.set(x, y, 17, x === cx - 1 || x === cx ? 0x8a5a38 : 0xffb050, x === cx - 1 || x === cx ? 0 : M.WINDOW);
      else if (ring) v.set(x, y, 18, TRIM);
    }
  }
  for (let i = -14; i < 14; i++) { v.set(i, 15, 19, i & 2 ? TEAL : TRIM); v.set(i, 15, 20, i & 2 ? TEAL : TRIM); v.set(i, 14, 21, i & 2 ? TEAL : TRIM); }

  // side wings
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -28 : 14, x1 = s < 0 ? -14 : 28;
    const top = s < 0 ? 92 : 84;
    v.box(x0, 19, -13, x1, top, 13, stucco(TAN));
    for (const x of [x0, x1 - 1]) v.box(x, 19, 12, x + 1, top + 3, 14, stucco(TRIM));
    for (const y of [40, 68]) v.box(x0 - 1, y, -14, x1 + 1, y + 2, 14, stucco(ROSE));
    windowsZ(x0 + 3, x1 - 1, 23, top - 4, 12, 1, 2, 4, 5, 7);
    windowsX(-10, 11, 23, top - 4, s < 0 ? x0 : x1 - 1, s);
    v.box(x0 - 1, top, -14, x1 + 1, top + 2, 14, TRIM);
    for (let x = x0; x < x1; x += 3) { v.box(x, top + 2, 12, x + 2, top + 5, 14, stucco(TAN2)); v.set(x, top + 5, 13, TEAL); }
    v.hip(x0 + 1, top + 2, -12, x1 - 1, 11, 8, tiles, 0, 4);
    const cx = s * 24, cz = 7;
    v.cyl(cx, cz, top + 2, top + 13, 4.6, stucco(TRIM));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; for (let j = 4; j < 9; j++) v.paint(Math.floor(cx + Math.cos(a) * 4.2), top + j, Math.floor(cz + Math.sin(a) * 4.2), LIT, M.WINDOW); }
    dome(cx, cz, top + 14, 5.2, 8);
  }

  // central tower with piers and stepped crown
  v.box(-15, 19, -15, 15, 112, 15, stucco(TAN));
  for (const x of [-15, -10, 9, 14]) v.box(x, 19, 15, x + 1, 112, 16, stucco(TRIM));
  for (const z of [-15, -8, 7, 14]) for (const x of [-16, 15]) v.box(x, 19, z, x + 1, 112, z + 1, stucco(TRIM));
  windowsX(-12, 13, 24, 108, -15, -1);
  windowsX(-12, 13, 24, 108, 14, 1);
  windowsZ(-13, -9, 24, 108, 14, 1, 2, 4, 5, 7);
  windowsZ(11, 15, 24, 108, 14, 1, 2, 4, 5, 7);
  for (const y of [40, 98]) v.box(-16, y, -16, 16, y + 2, 17, stucco(ROSE));
  v.box(-17, 112, -17, 17, 114, 18, TRIM);
  for (let x = -16; x < 17; x += 4) { v.box(x, 114, 16, x + 2, 117, 18, stucco(ROSE)); v.set(x, 117, 17, TEAL); }
  v.box(-12, 114, -12, 12, 124, 13, stucco(TAN2));
  windowsZ(-10, 11, 116, 122, 12, 1, 2, 4, 5, 8);
  v.box(-13, 124, -13, 13, 126, 14, TRIM);
  for (const [x, z] of [[-14, 14], [13, 14], [-14, -13], [13, -13]]) {
    v.box(x - 2, 114, z - 2, x + 3, 125, z + 3, stucco(TRIM));
    v.box(x, 117, z + 2, x + 1, 122, z + 3, LIT, M.WINDOW);
    dome(x + 0.5, z + 0.5, 126, 3.6, 7);
  }
  v.box(-8, 126, -8, 8, 134, 9, stucco(ROSE));
  for (const x of [-6, -2, 2, 5]) v.box(x, 128, 8, x + 2, 133, 9, LIT, M.WINDOW);
  v.box(-9, 134, -9, 9, 136, 10, TRIM);
  v.cyl(0, 0.5, 136, 144, 6.4, stucco(TRIM));
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + 0.31; for (let y = 137; y < 142; y++) v.paint(Math.floor(Math.cos(a) * 6), y, Math.floor(0.5 + Math.sin(a) * 6), LIT, M.WINDOW); }
  dome(0, 0.5, 145, 7.6, 13);
  v.box(-1, 163, 0, 1, 168, 1, 0xe8b84c, M.GOLD);

  // ── the drop shaft torn open in the facade ──
  for (let y = 22; y < 106; y++) {
    const ragged = y > 94 ? Math.round((hash2(y, 9) - 0.35) * 4) : 0;
    for (let x = -8 - Math.max(0, ragged); x < 8 + Math.max(0, ragged >> 1); x++) {
      for (let z = 7; z < 17; z++) v.del(x, y, z);
      v.set(x, y, 6, y % 9 === 0 ? 0x6a4a52 : jit(0x241824, 0.25, x, y, 6));
    }
    for (const x of [-7, 6]) v.set(x, y, 7, 0x8a8290, M.METAL);
    if (y % 9 === 0) for (let x = -8; x < 8; x++) v.set(x, y, 7, 0x5c4650);
  }
  // shaft jambs
  for (let y = 21; y < 100; y++) for (const x of [-9, 8]) { v.set(x, y, 14, stucco(TRIM)(x, y, 14)); v.set(x, y, 15, y % 6 < 2 ? TEAL : TRIM); }
  v.box(-10, 19, 15, 10, 22, 17, TRIM);

  // ── lightning scar: charred, jagged, glowing at its core ──
  const front = (x, y) => { for (let z = 22; z > -4; z--) if (v.get(x, y, z)) return z; return null; };
  const strike = (pts, wdt, glow) => {
    for (let s = 0; s + 1 < pts.length; s++) {
      const [ax, ay] = pts[s], [bx, by] = pts[s + 1];
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 1.5);
      for (let i = 0; i <= n; i++) {
        const x = Math.round(lerp(ax, bx, i / n)), y = Math.round(lerp(ay, by, i / n));
        for (let dx = -wdt - 3; dx <= wdt + 3; dx++) for (let dy = -2; dy <= 2; dy++) {
          const z = front(x + dx, y + dy);
          if (z === null || z < 8) continue;
          const dist = Math.abs(dx) + Math.abs(dy) * 0.8;
          if (dist <= wdt) {
            const core = dist < 0.6 && glow;
            v.del(x + dx, y + dy, z);
            v.set(x + dx, y + dy, z - 1, core ? (hash3(x, y, i) < 0.5 ? 0xff8a30 : 0xb46aff) : jit(0x1c1016, 0.3, x + dx, y + dy, z), core ? M.FLICKER : M.MATTE);
          } else if (hash3(x + dx, y + dy, 33) < 0.75 - (dist - wdt) * 0.2) v.set(x + dx, y + dy, z, jit(0x4a2c28, 0.3, x + dx, y + dy, z));
        }
      }
    }
  };
  strike([[15, 113], [10, 108], [13, 104], [6, 101], [8, 96]], 2, true);
  strike([[6, 101], [0, 108], [-4, 104], [-9, 106]], 1, true);
  strike([[-9, 100], [-13, 88], [-10, 82], [-19, 72], [-16, 66], [-23, 56]], 1, true);
  strike([[9, 96], [12, 84], [10, 77], [20, 66], [17, 58]], 1, false);
  // bitten-off corner and rubble ledge
  for (let y = 103; y < 125; y++) for (let x = 8; x < 20; x++) for (let z = 8; z < 20; z++) if (x - 8 + (y - 103) * 0.55 + (z - 8) * 0.8 > 15 + hash3(x, y, z) * 3) v.del(x, y, z);
  for (let i = 0; i < 60; i++) { const x = 8 + ((hash2(i, 1) * 9) | 0), z = 8 + ((hash2(i, 2) * 8) | 0); for (let y = 118; y > 96; y--) if (v.get(x, y, z)) { v.set(x, y + 1, z, jit(0x6a463a, 0.35, x, y, z)); break; } }

  addStatic(v, [TOT.x, 0, TOT.z]);
  for (const x of [-12, -4, 4, 12]) addLight(TOT.x + x, 3, TOT.z + 13, 0xffa458, 10, 0.85);
  addLight(TOT.x - 17, 4, TOT.z + 8, 0xa070ff, 15, 0.8);
  addLight(TOT.x + 17, 4, TOT.z + 8, 0x60e0b0, 15, 0.65);
  addLight(TOT.x, 50, TOT.z + 11, 0xff9a50, 9, 0.7);

  // ── elevator car ──
  const car = prop(0.5, (c) => {
    c.box(-6, 0, -3, 6, 1, 3, 0x6a4a40);
    c.box(-6, 9, -3, 6, 10, 3, 0x8a6a50);
    c.box(-6, 1, -3, 6, 9, -2, 0xffcf80, M.WINDOW);
    for (const x of [-6, 5]) c.box(x, 1, -3, x + 1, 9, 3, 0xb08050);
    for (const x of [-4, -2, 1, 3]) { const col = [0x35244a, 0x24304a, 0x4a2430, 0x2a3a2a][(x + 4) % 4]; c.box(x, 1, 0, x + 1, 5, 1, col); c.box(x, 5, 0, x + 1, 7, 1, 0x3a2622); c.box(x + (x < 0 ? 1 : -1), 4, 0, x + (x < 0 ? 2 : 0), 8, 1, col); }
    c.box(-6, 10, -1, 6, 11, 1, 0xffe9a0, M.LAMP);
    c.box(-6, -1, -1, 6, 0, 1, 0xffa040, M.NEON);
  });
  scene.add(car);
  const carLight = new THREE.PointLight(0xffb45a, 0, 22, 1.6);
  scene.add(carLight);

  // ── lightning bolt + flash ──
  const boltBoxes = [];
  const zig = [[19, 97], [22, 91], [13, 85], [16, 78], [7, 73], [10, 66], [2, 60], [6.5, 55], [4.6, 51]];
  let prev = V3(TOT.x + 27, 108, TOT.z + 8);
  const rng = makeRng(808);
  for (const [bx, by] of zig) {
    const cur = V3(TOT.x + bx, by, TOT.z + 10.5);
    boltBoxes.push(beamBox(prev, cur, 0.42, 0.42, 0xffffff, 0.22));
    if (rng.chance(0.6)) { const f = V3(cur.x + rng.range(-7, 7), cur.y - rng.range(2, 8), cur.z + 1); boltBoxes.push(beamBox(cur, f, 0.18, 0.18, 0xffffff, 0.14)); }
    prev = cur;
  }
  const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.1, 4.6), toneMapped: false });
  const bolt = new THREE.Mesh(mergedBoxes(boltBoxes), boltMat);
  fxScene.add(bolt);
  const flash = new THREE.PointLight(0xb89cff, 0, 90, 1.4);
  flash.position.set(TOT.x + 6, 66, TOT.z + 18);
  scene.add(flash);

  onFrame((t) => {
    const y = liftHeight(t) * 0.5;
    car.position.set(TOT.x - 0.0, y, TOT.z + 6.0);
    carLight.position.set(TOT.x, y + 2.5, TOT.z + 10);
    carLight.intensity = 38;
    const s = boltStrength(t);
    bolt.visible = s > 0.02;
    boltMat.color.setRGB(2.6 * s, 2.0 * s, 4.6 * s);
    flash.intensity = s * 230;
  });
}
BUILDERS.push(['tower', buildTower]);

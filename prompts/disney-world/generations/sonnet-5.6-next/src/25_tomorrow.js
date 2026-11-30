// ───────────────────────────── Space Mountain ─────────────────────────────
const SM = { x: 66, z: -6 };

function buildSpaceMountain() {
  const v = new Vox(0.5);
  const WHITE = 0xffffff, PANEL = 0xaab4d6, BAND = 0x7d89b8, DEEP = 0x4a5482;
  const R = 39, H = 52, Y0 = 9, RIBS = 24;
  const prof = (y) => 6.2 + (R - 6.2) * Math.pow(clamp(1 - (y - Y0) / H, 0, 1), 1.42);
  const ribF = (a) => fract((a / TAU) * RIBS + 0.5);
  // main shell with protruding ribs
  for (let y = Y0; y < Y0 + H; y++) {
    const r = prof(y);
    for (let z = -R - 4; z <= R + 3; z++)
      for (let x = -R - 4; x <= R + 3; x++) {
        const d = Math.hypot(x + 0.5, z + 0.5);
        if (d > r + 2.4 || d < r - 5) continue;
        const a = Math.atan2(z + 0.5, x + 0.5);
        const arc = (Math.abs(ribF(a) - 0.5) * TAU * d) / RIBS; // distance (voxels) from the rib centre line
        const rib = arc < Math.max(0.95, r * 0.045);
        if (d <= r) v.set(x, y, z, jit(rib ? WHITE : (y % 9 === 0 ? 0x929dc4 : PANEL), 0.02, x, y, z), M.MATTE);
        else if (rib && d <= r + 2.1) v.set(x, y, z, jit(WHITE, 0.02, x, y, z), M.GLOSS);
      }
  }
  v.cyl(0, 0, Y0, Y0 + H - 1, 5.5, PANEL);
  // base drum with a lit window band and neon rings
  v.cyl(0, 0, 0, 3, R + 3, J(BAND, 0.06), 0, R - 6);
  v.cyl(0, 0, 3, 7, R + 1.2, (x, y, z) => { const a = Math.atan2(z, x); return fract((a / TAU) * 60) < 0.32 ? jit(WHITE, 0.03, x, y, z) : jit(DEEP, 0.08, x, y, z); }, 0, R - 6);
  v.cyl(0, 0, 4, 6, R + 1.4, (x, y, z) => { const a = Math.atan2(z, x); return fract((a / TAU) * 60) >= 0.4 ? 0x8fe8ff : null; }, M.WINDOW, R + 0.2);
  v.cyl(0, 0, 7, 8, R + 2.6, 0x45d4ff, M.NEON, R + 0.8);
  v.cyl(0, 0, 8, 10, R + 2.2, WHITE, 0, R - 6);
  v.cyl(0, 0, 0, Y0, R - 5, DEEP);
  // thin pointed masts ringing the cone
  const needle = (a, rad, y0, len, thick) => {
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    v.capsule([x, y0, z], [x, y0 + len * 0.55, z], thick, thick * 0.72, WHITE, M.GLOSS);
    const ix = Math.floor(x), iz = Math.floor(z);
    v.box(ix, Math.round(y0 + len * 0.55), iz, ix + 1, Math.round(y0 + len), iz + 1, 0xe3e8f8, M.METAL);
    v.set(ix, Math.round(y0 + len), iz, 0xbfeeff, M.LAMP);
  };
  for (let k = 0; k < RIBS; k += 2) {
    const a = ((k) / RIBS) * TAU;
    const tall = k % 4 === 0;
    needle(a, R + 4.6, 0, tall ? 38 : 27, 1.35);
    const x = Math.cos(a), z = Math.sin(a);
    v.capsule([x * (R + 4.6), 11, z * (R + 4.6)], [x * (prof(18) + 0.5), 19, z * (prof(18) + 0.5)], 0.85, 0.85, WHITE);
  }
  // crown: collar, drum and aerials
  v.cyl(0, 0, Y0 + H - 3, Y0 + H - 1, 9.2, WHITE);
  v.cyl(0, 0, Y0 + H - 1, Y0 + H, 9.8, 0x45d4ff, M.NEON, 8.2);
  v.cyl(0, 0, Y0 + H - 1, Y0 + H + 4, 6.4, J(PANEL, 0.04));
  v.cyl(0, 0, Y0 + H + 1, Y0 + H + 3, 6.6, 0xa6ecff, M.WINDOW, 5.4);
  v.cyl(0, 0, Y0 + H + 4, Y0 + H + 6, 7.4, WHITE);
  v.cone(0, 0, Y0 + H + 6, Y0 + H + 12, 5.5, 1.2, WHITE, M.GLOSS);
  needle(0, 0.5, Y0 + H + 10, 22, 1.0);
  for (let k = 0; k < 6; k++) needle((k / 6) * TAU + 0.4, 7.6, Y0 + H + 1, 12 + (k % 2) * 7, 0.75);
  // entrance wedge
  for (let i = 0; i < 12; i++) v.box(-14 + i, 8 + (i > 8 ? 1 : 0), R - 2, 14 - i, 9 + (i > 8 ? 1 : 0), R + 12 - i, i % 3 ? WHITE : 0x45d4ff, i % 3 ? 0 : M.NEON);
  v.box(-9, 0, R - 2, 9, 8, R + 4, DEEP);
  v.box(-7, 0, R + 3, 7, 7, R + 4, 0x9be4ff, M.WINDOW);
  for (const x of [-9, -3, 2, 8]) v.box(x, 0, R + 4, x + 1, 8, R + 5, WHITE);
  addStatic(v, [SM.x, 0, SM.z]);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU + 0.2;
    addLight(SM.x + Math.cos(a) * 24.5, 2.5, SM.z + Math.sin(a) * 24.5, k % 3 === 0 ? 0xb06cff : 0x47b8ff, 15, 0.8);
  }
  addLight(SM.x, 4, SM.z + 27, 0x7fdcff, 11, 1.0);
}

// ── spinning rocket ride in the Tomorrowland plaza ──
function buildRockets() {
  const cx = 47, cz = 26;
  const base = prop(0.45, (v) => {
    v.cyl(0, 0, 0, 2, 11, J(0x8c96c0, 0.08));
    v.cyl(0, 0, 2, 3, 9, 0x45d4ff, M.NEON, 7.6);
    v.cyl(0, 0, 2, 22, 2.4, (x, y, z) => (y % 5 < 1 ? 0xffc24a : 0xe6e9f6), 0);
    v.ellipsoid(0, 25, 0, 4, 3.6, 4, 0xd9a43c, M.GOLD);
    v.box(-1, 28, -1, 1, 36, 1, 0xe6e9f6, M.METAL);
    v.set(0, 36, 0, 0xffffff, M.LAMP);
    for (let k = 0; k < 3; k++) v.cyl(0, 0, 15 + k * 5, 16 + k * 5, 6 - k, 0xb8c0e0, M.METAL, 5 - k);
  });
  base.position.set(cx, 0, cz);
  scene.add(base);
  const spin = new THREE.Group();
  spin.position.set(cx, 0, cz);
  const rockets = [];
  for (let k = 0; k < 8; k++) {
    const arm = new THREE.Group();
    arm.rotation.y = (k / 8) * TAU;
    const body = new THREE.Group();
    body.add(prop(0.34, (v) => {
      const c = [0xff4d4d, 0xffc22e, 0x35a8ff, 0xa35cff][k % 4];
      v.ellipsoid(0, 0, 0, 2.4, 2.4, 6.5, 0xeef0fa, M.GLOSS);
      v.box(-2, -1, -6, 2, 1, -4, c); v.box(0, -4, -7, 1, 4, -4, c); v.box(-4, 0, -7, 4, 1, -4, c);
      v.ellipsoid(0, 0, 4, 1.8, 1.8, 3.2, c, M.GLOSS);
      v.box(-1, 2, -1, 1, 3, 2, 0x2a3560, M.GLASS);
      v.box(-1, -1, -8, 1, 1, -7, 0xffb040, M.HOT);
    }));
    const strut = prop(0.34, (v) => { v.box(0, -1, 0, 1, 0, 26, 0xaeb6d8, M.METAL); });
    arm.add(strut, body);
    spin.add(arm);
    rockets.push([arm, body, strut, k]);
  }
  scene.add(spin);
  onFrame((t) => {
    spin.rotation.y = TAU * (t / T_LOOP) * 2;
    for (const [, body, strut, k] of rockets) {
      const h = 8.2 + 1.9 * cyc(t, 3, k / 8);
      body.position.set(0, h, 8.8);
      body.rotation.y = Math.PI / 2;
      strut.position.set(0, 6.3, 0);
      strut.rotation.x = -Math.atan2(h - 6.3, 8.8);
    }
  });
  maskCircle(cx, cz, 7, 3);
  addLight(cx, 3, cz, 0x6fd0ff, 10, 0.9);
}
BUILDERS.push(['spaceMountain', buildSpaceMountain], ['rockets', buildRockets]);

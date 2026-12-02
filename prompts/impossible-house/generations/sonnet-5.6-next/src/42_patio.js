// ---------------------------------------------------------------- the lemon courtyard
const PASSAGE = { x: -2.9, zA: -1.05, zB: -3.75, w: 1.2, spring: 1.66 };
const GDOOR = { x: 7.12, z: -2.0, w: 1.5, spring: 1.95 };
const FOUNT = V3(1.25, 0, 0.1);

function buildPatio() {
  const cell = new Cell('patio', {
    sunDir: V3(-0.46, 0.74, 0.49), sunCol: new THREE.Color(3.2, 2.5, 1.7),
    sky: { zen: new THREE.Color(0.155, 0.33, 0.70), hor: new THREE.Color(0.80, 0.70, 0.60), gnd: new THREE.Color(0.33, 0.26, 0.17), mode: 0 },
    shadowBounds: new THREE.Box3(V3(-9, -0.4, -10), V3(9, 8.6, 10)), shadowRes: 4096,
    probeBounds: new THREE.Box3(V3(-7.3, 0.05, -8.3), V3(7.3, 6.2, 8.3)), probeStep: 0.8, skyBake: 1.15,
  });
  const g = cell.g, r = rng(11), garden = new Garden(cell, 12);
  const H = 5.4, T = 0.45;

  // floor: terracotta field with a limestone border, on a thick base (the base edge shows on the model)
  g.mat(MAT.TILE, '#b56a43', 0.6, 0.36);
  g.plane(V3(-6.55, 0, 7.55), V3(13.1, 0, 0), V3(0, 0, -15.1), 0.22);
  g.mat(MAT.STONE, PAL.stone, 0.75);
  g.plane(V3(-7.0, 0.001, 8.0), V3(14, 0, 0), V3(0, 0, -0.45), 0.22);
  g.plane(V3(-7.0, 0.001, -7.55), V3(14, 0, 0), V3(0, 0, -0.45), 0.22);
  g.plane(V3(-7.0, 0.001, 7.55), V3(0.45, 0, 0), V3(0, 0, -15.1), 0.22);
  g.plane(V3(6.55, 0.001, 7.55), V3(0.45, 0, 0), V3(0, 0, -15.1), 0.22);
  g.mat(MAT.PLASTER, '#d9c3a2', 0.9);
  g.box(-7.45, -0.34, -8.45, 7.45, -0.012, 8.45, 0.9);   // closed on top: no hairline seam along the walls

  // ---- outer walls --------------------------------------------------------------
  const doorE = { x: GDOOR.z, y: 0, w: GDOOR.w, spring: GDOOR.spring, kind: 'round' };
  const walls = [
    { f: frameM(0, 0, -8, 0), len: 8, openings: [] },
    { f: frameM(0, 0, 8, Math.PI), len: 8, openings: [] },
    { f: frameM(-7, 0, 0, Math.PI / 2), len: 8.45, openings: [] },
    { f: frameM(7, 0, 0, -Math.PI / 2), len: 8.45, openings: [doorE] },
  ];
  walls.forEach((w, i) => {
    g.within(w.f, () => {
      g.mat(MAT.PLASTER, i === 2 ? PAL.limeWarm : PAL.lime, 0.92);
      const L = i < 2 ? 7.0 : w.len;
      wall(g, -L, 0, L, H, T, w.openings, { seg: 0.25 });
      tileEave(g, -L, L, H + 0.02, 0.02, 0.62, 0.2);
      g.mat(MAT.PLASTER, PAL.lime, 0.92);
      g.box(-L, H, -T, L, H + 0.16, -0.12, 0.5, 'y');
      // outer face: only the tabletop model ever shows it
      g.within(frameM(0, 0, -T, Math.PI), () => {
        tileEave(g, -L, L, H + 0.02, 0.05, 0.55, 0.24);
        // the south face has the street door under its middle window, which therefore stays shut
        for (const x of [-5.2, -2.6, 0, 2.6, 5.2]) shutteredWindow(g, x, 2.9, 0.95, 1.35, { open: x === 0 && i !== 1 ? 1.1 : 0 });
        for (const x of [-4.1, 4.1]) shutteredWindow(g, x, 0.9, 0.8, 1.2, {});
        if (i === 1) { g.mat(MAT.PAINT, PAL.blueDeep, 0.6); g.polygon(archOutline(0, 0.02, 1.5, 1.4), [], (u, v) => V3(u, v, 0.01), V3(0, 0, 1), 0.3); archTrim(g, { x: 0, y: 0.02, w: 1.5, spring: 1.4, kind: 'round' }, 0.15, 0.06); }
      });
    });
  });
  // corner tower (also reads over the courtyard wall) and a chimney
  g.mat(MAT.PLASTER, PAL.limeWarm, 0.92);
  g.box(-7.46, 0, -8.46, -5.2, 7.35, -6.45, 0.6, 'y');
  for (const [fx, fz, yaw] of [[-6.33, -6.45, 0], [-5.2, -7.45, Math.PI / 2], [-7.46, -7.45, -Math.PI / 2], [-6.33, -8.46, Math.PI]]) {
    g.within(frameM(fx, 0, fz, yaw), () => shutteredWindow(g, 0, 5.85, 0.62, 0.95, {}));
  }
  g.mat(MAT.ROOF, PAL.terra, 0.8);
  const apex = V3(-6.33, 8.75, -7.455), e = 0.2;
  const corners = [V3(-7.46 - e, 7.35, -6.45 + e), V3(-5.2 + e, 7.35, -6.45 + e), V3(-5.2 + e, 7.35, -8.46 - e), V3(-7.46 - e, 7.35, -8.46 - e)];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    const n = b.clone().sub(a).cross(apex.clone().sub(a)).normalize();
    g.surface(12, 6, (s, t) => ({ p: a.clone().lerp(b, s).lerp(apex, t * 0.995), n, u: s * a.distanceTo(b), v: t * 2 }));
  }
  g.mat(MAT.BRASS, PAL.brass, 0.3); g.ellipsoid(apex.x, apex.y + 0.12, apex.z, 0.09, 0.12, 0.09);
  g.mat(MAT.PLASTER, PAL.lime, 0.9); g.box(5.6, H, -8.35, 6.15, H + 1.0, -7.9, 0.5, 'y');
  g.mat(MAT.CLAY, PAL.terraDeep, 0.9); g.box(5.54, H + 1.0, -8.4, 6.21, H + 1.1, -7.85, 0.5);

  // ---- north loggia: three horseshoe arches ----------------------------------------
  const arches = [-3.55, 0.25, 4.05].map((x) => ({ x, y: 0, w: 2.5, spring: 2.05, kind: 'horseshoe' }));
  g.within(frameM(0, 0, -6.3, 0), () => {
    g.mat(MAT.PLASTER, PAL.lime, 0.92);
    wall(g, -5.2, 0, 7.0, 4.15, 0.34, arches, { seg: 0.2 });
    for (const a of arches) archTrim(g, a, 0.2, 0.045, '#a8492f', '#f1e4cb', 19);
    // slender columns standing proud of the piers
    for (const x of [-5.02, -1.65, 2.15, 5.95]) {
      g.mat(MAT.MARBLE, '#d8ccb4', 0.35);
      g.lathe([[0.15, 0], [0.15, 0.12], [0.105, 0.16], [0.09, 1.0], [0.082, 1.82], [0.1, 1.86], [0.082, 1.9]], 16, x, 0, 0.14);
      g.mat(MAT.STONE, PAL.stone, 0.7);
      g.lathe([[0.083, 1.9], [0.11, 1.96], [0.17, 2.05], [0.17, 2.08], [0.001, 2.08]], 16, x, 0, 0.14);
      g.rbox(x, 2.13, 0.1, 0.4, 0.1, 0.3, 0.015);
    }
    g.mat(MAT.AZULEJO, '#1f4f8c', 0.2, 0.15);
    g.plane(V3(-5.2, 3.62, 0.012), V3(12.2, 0, 0), V3(0, 0.3, 0), 0.4);
    g.mat(MAT.STONE, PAL.stone, 0.75);
    g.rbox(0.9, 3.98, 0.06, 12.25, 0.1, 0.16, 0.02);
    tileEave(g, -5.2, 7.0, 4.17, 0.02, 0.62, 0.17);
  });
  g.mat(MAT.PLASTER, PAL.limeWarm, 0.92);
  g.box(-5.2, 4.15, -8.0, 7.0, 4.25, -6.62, 0.4);
  g.mat(MAT.WOOD, PAL.woodDark, 0.7);
  for (let x = -5.0; x < 6.9; x += 0.62) g.box(x - 0.045, 4.01, -8.0, x + 0.045, 4.15, -6.66, 0.35, 'Y');
  g.mat(MAT.TILE, '#a55b39', 0.55, 0.24);
  g.plane(V3(-5.2, 0.14, -6.64), V3(12.2, 0, 0), V3(0, 0, -1.36), 0.2);
  g.mat(MAT.STONE, PAL.stone, 0.75);
  g.box(-5.2, 0, -6.66, 7.0, 0.139, -6.62, 0.4, 'Y');
  // loggia back wall: dado of tiles, a blue door and two lit niches
  g.mat(MAT.AZULEJO, '#1f5a96', 0.2, 0.17);
  g.plane(V3(-5.2, 0.14, -7.992), V3(4.45, 0, 0), V3(0, 0.95, 0), 0.25);
  g.plane(V3(1.25, 0.14, -7.992), V3(5.75, 0, 0), V3(0, 0.95, 0), 0.25);
  g.within(frameM(0.25, 0.14, -7.99, 0), () => {
    g.mat(MAT.PAINT, PAL.blue, 0.55);
    g.polygon(archOutline(0, 0, 1.45, 1.75), [], (u, v) => V3(u, v, 0.012), V3(0, 0, 1), 0.25);
    for (let i = -5; i <= 5; i++) g.box(i * 0.125 - 0.004, 0, 0.012, i * 0.125 + 0.004, 1.75 + Math.sqrt(Math.max(0, 0.5 - (i * 0.125) ** 2)) - 0.02, 0.02, 0.5, 'z');
    g.mat(MAT.BRASS, PAL.brass, 0.3); g.ellipsoid(0.12, 1.0, 0.05, 0.035, 0.035, 0.03);
    for (let y = 0.3; y < 1.9; y += 0.42) for (const x of [-0.6, -0.36, 0.36, 0.6]) g.ellipsoid(x, y, 0.022, 0.016, 0.016, 0.012, 8, 5);
    archTrim(g, { x: 0, y: 0, w: 1.45, spring: 1.75, kind: 'round' }, 0.15, 0.06, '#1f5a96', '#e9ddc2', 15);
  });
  bench(g, -3.5, 0.14, -7.55, 0, 1.7);
  table(g, 4.2, 0.14, -7.4, 0.9, 0.6, 0.72, PAL.woodDark);
  brassLamp(cell, g, 4.0, 0.86, -7.42, 1.0, 0.5);
  bookStack(g, r, 4.45, 0.86, -7.38, 4, 0.3);
  lantern(cell, g, 0.25, 3.35, -6.95, 0.9, 0.45, 0.46);
  garden.fern(g, -1.5, 0.14, -7.5, 1.35, '#2f6fa8');
  garden.fern(g, 2.0, 0.14, -7.5, 1.2);
  garden.spiky(g, 6.35, 0.14, -7.35, 1.2);
  garden.geranium(g, -4.75, 0.14, -7.5, 1.2, '#e8433a');
  g.within(frameM(-6.98, 0, -4.9, Math.PI / 2), () => shutteredWindow(g, 0, 2.5, 1.0, 1.5, { open: 1.5 }));

  // upper floor windows with open shutters and window boxes
  g.within(frameM(0, 0, -7.995, 0), () => {
    for (const [x, o] of [[-2.1, 1.25], [1.9, 0.15], [5.0, 1.45]]) shutteredWindow(g, x, 4.42, 0.7, 0.92, { open: o });
  });
  for (const [fx, yaw, list] of [[-7, Math.PI / 2, [[-4.6, 1.3], [-1.2, 0.1], [2.4, 1.5], [5.6, 0.2]]], [7, -Math.PI / 2, [[-5.4, 0.2], [1.5, 1.35], [4.9, 1.1]]]]) {
    g.within(frameM(fx, 0, 0, yaw), () => {
      for (const [x, o] of list) {
        shutteredWindow(g, x, 3.1, 0.92, 1.4, { open: o });
        g.mat(MAT.CLAY, PAL.terra, 0.85); g.rbox(x, 2.93, 0.2, 0.86, 0.16, 0.2, 0.03);
      }
    });
    for (const [x] of list) {
      const wx = fx > 0 ? fx - 0.2 : fx + 0.2, wz = fx > 0 ? x : -x;
      for (let k = -3; k <= 3; k++) {
        const p = V3(wx, 3.05, wz + k * 0.11);
        garden.cluster(p, 0.1, 26, 0.065, ['#4d7a2b', '#3f6a22'], { sway: 0.4 });
        if (k % 2 === 0) garden.blooms(p.clone().add(V3(0, 0.1, 0)), 0.07, 12, 0.032, [r.pick(['#d92b2b', '#f06a8a', '#e8e0d0'])], V3(0, 1, 0));
      }
      garden.trail(g, V3(wx, 2.96, wz + r.range(-0.3, 0.3)), r.range(0.4, 0.9), 34);
    }
  }
  // south wall: the street door and two windows
  g.within(frameM(0, 0, 7.995, Math.PI), () => {
    g.mat(MAT.WOOD, PAL.wood, 0.6);
    g.polygon(archOutline(0, 0, 1.9, 2.0), [], (u, v) => V3(u, v, 0.012), V3(0, 0, 1), 0.25);
    g.mat(MAT.IRON, PAL.iron, 0.4);
    g.box(-0.006, 0, 0.012, 0.006, 2.94, 0.024, 0.5, 'z');
    for (let y = 0.35; y < 2.2; y += 0.45) for (let x = -0.78; x <= 0.8; x += 0.26) g.ellipsoid(x, y, 0.025, 0.022, 0.022, 0.015, 8, 5);
    archTrim(g, { x: 0, y: 0, w: 1.9, spring: 2.0, kind: 'round' }, 0.2, 0.09, '#a8492f', '#efe2c8', 17);
    for (const x of [-4.2, 4.2]) shutteredWindow(g, x, 1.1, 1.0, 1.45, { open: 0.0 });
    for (const x of [-3.0, 0.0, 3.0]) shutteredWindow(g, x, 3.55, 0.85, 1.25, { open: x ? 1.4 : 0.1 });
  });
  lantern(cell, g, 1.55, 2.5, 7.72, 0.85, 0.3, 0.25);

  // ---- west wall dado ---------------------------------------------------------------
  g.mat(MAT.AZULEJO, '#1f5a96', 0.2, 0.18);
  g.plane(V3(-6.988, 0, 7.55), V3(0, 0, -13.85), V3(0, 1.08, 0), 0.28);
  g.mat(MAT.STONE, PAL.stone, 0.7);
  g.rbox(-6.95, 1.12, 0.62, 0.1, 0.08, 13.85, 0.02);

  // ---- the door in the east wall (it leads somewhere that is not behind it) -----------------
  g.within(frameM(7, 0, GDOOR.z, -Math.PI / 2), () => {
    archTrim(g, { x: 0, y: 0, w: GDOOR.w, spring: GDOOR.spring, kind: 'round' }, 0.2, 0.06, '#1f5a96', '#efe3c9', 19);
    for (const s of [-1, 1]) {
      g.mat(MAT.AZULEJO, '#1f5a96', 0.2, 0.1);
      g.plane(V3(s * 0.85 - (s < 0 ? 0.18 : 0), 0.1, 0.014), V3(0.18, 0, 0), V3(0, 1.85, 0), 0.2);
      const m = M4().compose(V3(s * (GDOOR.w / 2 + 0.2), 0.03, 0.09), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), s < 0 ? Math.PI + 0.13 : -0.13), V3(1, 1, 1));
      g.within(m, () => {
        g.mat(MAT.PAINT, PAL.blue, 0.55);
        g.rbox(GDOOR.w / 4, 1.2, 0, GDOOR.w / 2 - 0.02, 2.4, 0.06, 0.012);
        for (const y of [0.45, 1.25, 2.02]) g.rbox(GDOOR.w / 4, y, s < 0 ? -0.036 : 0.036, GDOOR.w / 2 - 0.2, 0.6, 0.02, 0.008);
        g.mat(MAT.BRASS, PAL.brass, 0.3); g.ellipsoid(GDOOR.w / 2 - 0.12, 1.12, s < 0 ? -0.07 : 0.07, 0.04, 0.04, 0.035);
      });
    }
    g.mat(MAT.STONE, PAL.stone, 0.75);
    g.box(-GDOOR.w / 2 - 0.1, 0, -0.2, GDOOR.w / 2 + 0.1, 0.022, 0.2, 0.2, 'y');
  });
  lantern(cell, g, 6.7, 2.55, -0.35, 0.85, 0.28, 0.2);
  lantern(cell, g, 6.7, 2.55, -3.7, 0.85, 0.28, 0.2);

  // ---- the tiny passage: three metres long, outside ------------------------------------
  const px = PASSAGE.x, hw = PASSAGE.w / 2;
  g.mat(MAT.PLASTER, PAL.limeRose, 0.92);
  // (their inner faces sit 5 mm outside the arch reveals, so no two surfaces share a plane)
  g.box(px - 1.0, 0, -3.9, px - hw - 0.005, 2.62, -0.9, 0.16, 'yzZ');
  g.box(px + hw + 0.005, 0, -3.9, px + 1.0, 2.62, -0.9, 0.16, 'yzZ');
  const door = { x: 0, y: 0, w: PASSAGE.w, spring: PASSAGE.spring, kind: 'round' };
  for (const [z, yaw] of [[-0.9, 0], [-3.9, Math.PI]]) {
    g.within(frameM(px, 0, z, yaw), () => {
      g.mat(MAT.PLASTER, PAL.limeRose, 0.92);
      wall(g, -1.0, 0, 1.0, 2.62, 0.15, [door], { seg: 0.14, faces: 'fh' });
      archTrim(g, door, 0.14, 0.045, '#1f5a96', '#f0e4ca', 15, 0, 0.03);
      g.mat(MAT.STONE, PAL.stone, 0.7);
      g.rbox(0, 2.66, 0.01, 2.14, 0.09, 0.1, 0.02);
      g.box(-hw - 0.04, 0, -0.16, hw + 0.04, 0.018, 0.05, 0.2, 'y');
    });
  }
  // a little tiled saddle roof
  g.mat(MAT.PLASTER, PAL.limeRose, 0.9);
  g.box(px - 1.0, 2.62, -3.9, px + 1.0, 2.7, -0.9, 0.3, 'y');
  for (const s of [-1, 1]) {
    g.within(frameM(px + s * 0.55, 0, -2.4, s * Math.PI / 2), () => tileEave(g, -1.58, 1.58, 2.72, 0.14, 0.72, 0.3));
  }
  g.mat(MAT.CLAY, PAL.terraDeep, 0.85);
  g.tube([V3(px, 3.06, -3.98), V3(px, 3.06, -0.82)], 0.075, 10);
  for (const z of [-3.9, -0.9]) {
    g.mat(MAT.PLASTER, PAL.limeRose, 0.9);
    g.polygon([[-1.0, 2.7], [1.0, 2.7], [0, 3.05]], [], (u, v) => V3(px + u, v, z), V3(0, 0, z > -2 ? 1 : -1), 0.2);
  }
  g.within(frameM(px + 1.001, 0, -2.4, Math.PI / 2), () => {      // one small shutter on its flank, for scale
    shutteredWindow(g, 0, 1.15, 0.46, 0.7, { open: 0.0 });
  });
  garden.geranium(g, px + 1.22, 0, -1.25, 0.95, '#e23b30', '#2f6fa8');
  garden.geranium(g, px + 1.2, 0, -3.5, 0.8, '#f2efe4');
  garden.fern(g, px - 1.4, 0, -1.2, 1.1);
  urn(g, px - 1.35, 0, -3.45, 1.2);

  // ---- fountain: an octagonal tiled basin ----------------------------------------------
  const ring = (rad, y) => Array.from({ length: 9 }, (_, i) => V3(FOUNT.x + Math.cos((i / 8) * TAU + Math.PI / 8) * rad, y, FOUNT.z + Math.sin((i / 8) * TAU + Math.PI / 8) * rad));
  const band = (r0, y0, r1, y1, id, col, rough, p1 = 0) => {
    const a = ring(r0, y0), b = ring(r1, y1);
    for (let i = 0; i < 8; i++) {
      g.mat(id, col, rough, p1);
      const n = a[i + 1].clone().sub(a[i]).cross(b[i].clone().sub(a[i])).normalize();
      const mid = a[i].clone().add(a[i + 1]).multiplyScalar(0.5).sub(FOUNT);
      const outward = y0 === y1 ? V3(0, 1, 0) : (r1 >= r0 ? mid.setY(0) : mid.setY(0).negate());
      if (n.dot(outward) < 0) n.negate();
      const L = a[i].distanceTo(a[i + 1]);
      g.surface(Math.ceil(L / 0.12), 2, (s, t) => ({ p: a[i].clone().lerp(a[i + 1], s).lerp(b[i].clone().lerp(b[i + 1], s), t), n, u: s * L, v: t * Math.abs(y1 - y0 + (r1 - r0)) }));
    }
  };
  band(1.28, 0, 1.28, 0.1, MAT.STONE, PAL.stone, 0.7);
  band(1.28, 0.1, 1.16, 0.1, MAT.STONE, PAL.stone, 0.7);
  band(1.16, 0.1, 1.16, 0.46, MAT.AZULEJO, '#1d5590', 0.18, 0.18);
  band(1.16, 0.46, 1.24, 0.47, MAT.STONE, PAL.stone, 0.65);
  band(1.24, 0.47, 1.22, 0.54, MAT.STONE, PAL.stone, 0.65);
  band(1.22, 0.54, 0.98, 0.54, MAT.STONE, PAL.stone, 0.65);
  g.mat(MAT.AZULEJO, '#17706e', 0.2, 0.12);
  band(0.98, 0.54, 0.98, 0.22, MAT.AZULEJO, '#17706e', 0.2, 0.12);
  band(0.98, 0.22, 0.02, 0.22, MAT.AZULEJO, '#17706e', 0.2, 0.2);
  g.mat(MAT.MARBLE, '#d6c8ac', 0.3);
  g.lathe([[0.22, 0.22], [0.2, 0.3], [0.1, 0.42], [0.08, 0.78], [0.12, 0.84], [0.07, 0.88], [0.34, 0.97], [0.46, 1.06], [0.47, 1.09], [0.4, 1.08], [0.25, 1.02], [0.06, 1.0], [0.05, 1.18], [0.075, 1.21], [0.02, 1.24], [0.001, 1.3]], 28, FOUNT.x, 0, FOUNT.z);
  const disc = (y, rad, segs) => {
    const b = new GB();
    b.surface(segs, 8, (s, t) => { const a = s * TAU + Math.PI / 8, rr = t * rad; return { p: V3(FOUNT.x + Math.cos(a) * rr, y, FOUNT.z + Math.sin(a) * rr), n: V3(0, 1, 0), u: Math.cos(a) * rr, v: Math.sin(a) * rr }; });
    return b.geometry();
  };
  const pool = cell.water(disc(0.45, 0.975, 8), { ripple: 0.016, opacity: 0.5 });
  cell.water(disc(1.062, 0.42, 24), { ripple: 0.01, opacity: 0.45 });
  const drops = [];
  for (let i = 0; i < 260; i++) {
    const a = (i % 8) * (TAU / 8) + r.range(-0.03, 0.03);
    drops.push({ p: V3(FOUNT.x + Math.cos(a) * 0.46, 1.07, FOUNT.z + Math.sin(a) * 0.46), v: V3(Math.cos(a) * r.range(0.5, 0.58), r.range(0.14, 0.24), Math.sin(a) * r.range(0.5, 0.58)), phase: r(), cycles: 90, size: r.range(0.012, 0.022), alpha: 0.85 });
  }
  for (let i = 0; i < 150; i++) drops.push({ p: V3(FOUNT.x, 1.29, FOUNT.z), v: V3(r.range(-0.09, 0.09), r.range(0.8, 1.05), r.range(-0.09, 0.09)), phase: r(), cycles: 80, size: r.range(0.01, 0.018), alpha: 0.8 });
  cell.spray(drops, { grav: 4.6 });
  cell.updates.push((tau) => {
    const rings = pool.material.uniforms.uRings.value;
    for (let i = 0; i < 8; i++) {
      const a = i * (TAU / 8), age = (tau * 1.5 + i * 0.37) % 1;
      rings[i].set(FOUNT.x + Math.cos(a) * 0.82, FOUNT.z + Math.sin(a) * 0.82, age, 0.7);
    }
    pool.material.uniforms.uRingN.value = 8;
  });

  // ---- lemon trees ------------------------------------------------------------------
  const bed = (x, z, s) => {
    g.mat(MAT.STONE, PAL.stone, 0.75);
    for (const [dx, dz, w, d] of [[0, s / 2, s + 0.14, 0.14], [0, -s / 2, s + 0.14, 0.14], [s / 2, 0, 0.14, s - 0.14], [-s / 2, 0, 0.14, s - 0.14]]) g.rbox(x + dx, 0.17, z + dz, w, 0.34, d, 0.025, 0.18);
    g.mat(MAT.SOIL, '#3d2a1a'); g.plane(V3(x - s / 2, 0.27, z + s / 2), V3(s, 0, 0), V3(0, 0, -s), 0.15);
    garden.cluster(V3(x, 0.34, z), s * 0.38, 150, 0.06, ['#4d7a2b', '#68923a', '#3a6420'], { sway: 0.3 });
    for (let i = 0; i < 9; i++) garden.blooms(V3(x + r.range(-0.4, 0.4) * s, 0.42, z + r.range(-0.4, 0.4) * s), 0.05, 7, 0.028, [r.pick(['#f2efe0', '#a97bd0', '#f3b23a'])], V3(0, 1, 0));
  };
  bed(4.55, -3.95, 1.5);
  garden.lemonTree(g, 4.55, 0.26, -3.95, 1.22, 3200, 34);
  bed(4.75, 4.1, 1.4);
  garden.lemonTree(g, 4.75, 0.26, 4.1, 1.08, 2600, 28);
  pot(g, -4.9, 0, 3.7, 0.52, 0.75, PAL.terraDeep);
  garden.lemonTree(g, -4.9, 0.62, 3.7, 0.95, 2200, 24);
  cell.proxies.push({ box: [3.9, 2.0, -4.6, 5.2, 2.9, -3.3], color: '#4d6a28' }, { box: [4.2, 1.8, 3.6, 5.3, 2.6, 4.6], color: '#4d6a28' });
  for (const [x, z] of [[2.7, -4.7], [-0.2, 4.9], [6.3, 1.1]]) { // fallen fruit
    garden.lemon(V3(x, 0.055, z), 0.07); garden.lemon(V3(x + 0.18, 0.05, z + 0.09), 0.06);
  }

  // ---- bougainvillea ----------------------------------------------------------------
  const onNorth = (x, y, z = -6.24) => V3(x, y, z);
  garden.bougainvillea(g, [
    [onNorth(-4.9, 0.1), onNorth(-5.02, 1.4), onNorth(-4.8, 2.9), onNorth(-4.0, 3.75), onNorth(-2.8, 4.05), onNorth(-1.5, 4.3), onNorth(-0.3, 4.2)],
    [onNorth(-4.85, 1.9), onNorth(-5.15, 3.2), onNorth(-5.1, 4.5), onNorth(-4.4, 5.1), onNorth(-3.2, 5.35)],
    [onNorth(-4.4, 3.4), onNorth(-3.5, 3.85), onNorth(-2.4, 3.65), onNorth(-1.75, 2.9), onNorth(-1.55, 2.2)],
  ], V3(0, 0, 1), { density: 15 });
  const onEast = (z, y, x = 6.93) => V3(x, y, z);
  garden.bougainvillea(g, [
    [onEast(-4.6, 0.1), onEast(-4.2, 1.5), onEast(-3.4, 2.8), onEast(-2.5, 3.35), onEast(-1.4, 3.5), onEast(-0.5, 2.95), onEast(-0.05, 2.0)],
    [onEast(-4.5, 1.2), onEast(-5.2, 2.7), onEast(-4.5, 4.1), onEast(-3.3, 4.9), onEast(-2.0, 5.3), onEast(-0.7, 5.15), onEast(0.2, 4.4)],
  ], V3(-1, 0, 0), { density: 13 });
  const onWest = (z, y, x = -6.93) => V3(x, y, z);
  garden.bougainvillea(g, [
    [onWest(6.9, 0.1), onWest(6.6, 1.8), onWest(6.9, 3.4), onWest(5.9, 4.7), onWest(4.4, 5.1), onWest(3.2, 4.75)],
    [onWest(1.2, 5.45), onWest(0.4, 4.5), onWest(0.6, 3.2), onWest(0.15, 2.1)],
  ], V3(1, 0, 0), { density: 12, colors: ['#e0542a', '#ee7a2c', '#d63b6a', '#f09030'] });

  // ---- lived-in things --------------------------------------------------------------
  g.mat(MAT.IRON, '#35544e', 0.45);
  g.at(-4.5, 0, 1.35, 0.5, () => {
    g.cyl(0, 0.7, 0, 0.42, 0.025, 32); g.tube([V3(0, 0, 0), V3(0, 0.71, 0)], 0.03, 10);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; g.tube([V3(0, 0.18, 0), V3(Math.cos(a) * 0.3, 0.012, Math.sin(a) * 0.3)], 0.017, 6); }
  });
  chair(g, -5.15, 0, 1.0, 1.15, PAL.blueDeep, '#c88a34');
  chair(g, -3.85, 0, 2.0, -2.25, PAL.blueDeep, '#b3542f');
  bookStack(g, r, -4.62, 0.727, 1.25, 3, 0.5);
  bowl(g, -4.3, 0.727, 1.45, 0.13, '#2f6fa8');
  g.mat(MAT.CLAY, '#f6c617', 0.45);
  for (const [dx, dy, dz] of [[0, 0.07, 0], [0.055, 0.065, 0.03], [-0.04, 0.062, 0.045], [0.0, 0.115, 0.025]]) g.ellipsoid(-4.3 + dx, 0.727 + dy, 1.45 + dz, 0.042, 0.034, 0.034, 10, 8);
  for (const [x, z, s] of [[-6.45, 5.3, 1.25], [-6.4, 2.35, 0.9], [-6.5, -1.9, 1.1], [6.45, 2.4, 1.0], [6.4, -5.5, 1.15], [-1.9, 7.4, 1.2], [2.0, 7.4, 1.0]]) {
    const k = r.int(0, 2);
    if (k === 0) garden.fern(g, x, 0, z, s * 1.15, r.pick([PAL.terra, '#2f6fa8', '#d8c6a2']));
    else if (k === 1) garden.geranium(g, x, 0, z, s * 1.2, r.pick(['#d92b2b', '#ec5a7e', '#f0ece0']), r.pick([PAL.terra, PAL.terraDeep]));
    else garden.spiky(g, x, 0, z, s * 1.15);
  }
  urn(g, -6.45, 0, 4.4, 1.7, '#2f6fa8'); urn(g, 6.4, 0, 6.8, 2.0); urn(g, -6.5, 0, -3.1, 1.5);
  garden.cypress(g, -6.15, 0, 6.9, 3.7, 1600);
  garden.cypress(g, 6.2, 0, -0.1, 2.4, 800);
  // wires of paper lanterns strung across the court
  for (const [z, sag] of [[3.3, 0.55], [-4.9, 0.35]]) {
    const pts = [];
    for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(V3(-6.95 + 13.9 * t, 4.95 - Math.sin(Math.PI * t) * sag, z + Math.sin(t * 3) * 0.2)); }
    g.mat(MAT.IRON, PAL.iron, 0.6); g.tube(pts, 0.007, 4, false);
    for (let i = 2; i < 23; i += 3) {
      const p = pts[i];
      g.mat(MAT.EMIT, r.pick(['#ffb057', '#ff9a52', '#ffc77a']), 0.9, 0.85);
      g.ellipsoid(p.x, p.y - 0.13, p.z, 0.085, 0.1, 0.085, 12, 8);
      g.mat(MAT.BRASS, PAL.brass, 0.4); g.cyl(p.x, p.y - 0.045, p.z, 0.025, 0.03, 8);
    }
  }
  cell.finish();
  garden.build(0.012);
  return cell;
}

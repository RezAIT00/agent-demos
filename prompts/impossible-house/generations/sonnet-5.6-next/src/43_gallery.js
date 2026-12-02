// ---------------------------------------------------------------- the long gallery (thirty metres inside three)
// z0 / z1 are the end walls' faces; the doorways themselves are recessed 10 cm into those walls.
const GAL = { half: 1.5, H: 3.75, z0: -0.15, z1: -29.85, door0: -0.05, door1: -29.95 };

function buildGallery() {
  const cell = new Cell('gallery', {
    sunDir: V3(-0.76, 0.62, 0.2), sunCol: new THREE.Color(4.4, 3.2, 1.9),
    sky: { zen: new THREE.Color(0.20, 0.40, 0.78), hor: new THREE.Color(1.05, 0.86, 0.66), gnd: new THREE.Color(0.32, 0.27, 0.15), mode: 1 },
    shadowBounds: new THREE.Box3(V3(-2.1, -0.1, -30.5), V3(2.1, 4.1, 0.5)), shadowRes: 4096, softness: 0.012,
    probeBounds: new THREE.Box3(V3(-1.4, 0.1, -29.8), V3(1.4, 3.6, -0.2)), probeStep: 0.6, skyBake: 2.8,
    shaftCol: new THREE.Color(1.0, 0.70, 0.40), bakePasses: [48, 80, 192],
  });
  const g = cell.g, r = rng(21), garden = new Garden(cell, 22);
  const { half, H } = GAL;
  const windows = [-2.35, -5.95, -9.55, -13.15, -16.75, -20.35, -23.95, -27.55];
  const win = { y: 0.72, w: 1.3, spring: 1.72 };

  // floor, ceiling, beams
  g.mat(MAT.TILE, '#a2593a', 0.42, 0.3);
  g.plane(V3(-half - 0.1, 0, 0.3), V3(2 * half + 0.2, 0, 0), V3(0, 0, -30.6), 0.18);
  g.mat(MAT.PLASTER, '#efe3cc', 0.95);
  g.plane(V3(-half - 0.1, H, -30.3), V3(2 * half + 0.2, 0, 0), V3(0, 0, 30.6), 0.24);
  g.mat(MAT.PLASTER, '#e8dac0', 0.9);
  g.box(-half - 0.5, H + 0.02, -30.4, half + 0.5, H + 0.3, 0.4, 1.0, 'y');
  g.mat(MAT.WOOD, PAL.woodDark, 0.65);
  for (let z = -0.75; z > -29.8; z -= 1.2) {
    g.rbox(0, H - 0.09, z, 2 * half + 0.05, 0.17, 0.16, 0.022, 0.3);
    for (const s of [-1, 1]) g.rbox(s * (half - 0.07), H - 0.27, z, 0.14, 0.2, 0.12, 0.03);
  }
  // window wall (left, sunny side) with deep reveals
  g.within(frameM(-half, 0, 0, Math.PI / 2), () => {
    g.mat(MAT.PLASTER, PAL.lime, 0.93);
    wall(g, -0.3, 0, 30.3, H, 0.34, windows.map((z) => ({ x: -z, y: win.y, w: win.w, spring: win.spring, kind: 'round' })), { seg: 0.2 });
    for (const z of windows) {
      const x = -z;
      g.mat(MAT.STONE, PAL.stone, 0.7);
      g.rbox(x, win.y - 0.03, -0.12, win.w + 0.16, 0.07, 0.42, 0.015);
      // slim timber glazing bars set back in the reveal
      g.mat(MAT.PAINT, '#4a3320', 0.5);
      for (const k of [1 / 3, 2 / 3]) {
        const bx = x - win.w / 2 + win.w * k;
        g.box(bx - 0.016, win.y, -0.27, bx + 0.016, win.y + win.spring + Math.sqrt(Math.max(0, (win.w / 2) ** 2 - (bx - x) ** 2)), -0.235, 0.3, 'y');
      }
      for (const k of [0.36, 0.72]) g.box(x - win.w / 2, win.y + win.spring * k * 1.12 - 0.016, -0.268, x + win.w / 2, win.y + win.spring * k * 1.12 + 0.016, -0.237, 0.3);
      for (const s of [-1, 1]) {
        const m = M4().compose(V3(x + (s * (win.w + 0.04)) / 2, win.y + 0.02, 0.03), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), s < 0 ? Math.PI + 0.1 : -0.1), V3(1, 1, 1));
        g.within(m, () => shutter(g, 0.56, win.spring + 0.18, PAL.blue));
      }
      g.mat(MAT.IRON, PAL.iron, 0.4);
      g.tube([V3(x - 1.02, win.y + win.spring + 0.86, 0.07), V3(x + 1.02, win.y + win.spring + 0.86, 0.07)], 0.013, 6);
      // a gauze curtain tied to one side
      g.mat(MAT.FABRIC, '#efe6d2', 1.0);
      g.surface(18, 24, (s, t) => {
        const pinch = 1 - 0.62 * Math.exp(-Math.pow((t - 0.34) / 0.16, 2));
        const w = 0.34 * pinch;
        const px = x + win.w / 2 + 0.16 - s * w, fold = Math.sin(s * 26) * 0.03 * pinch;
        return { p: V3(px, 0.2 + t * (win.y + win.spring + 0.66), 0.1 + fold), n: V3(-Math.cos(s * 26) * 0.5, 0, 1).normalize(), u: s * 0.5, v: t * 2.6 };
      });
      cell.shaft({ p0: V3(-half + 0.0, win.y, z + win.w / 2), ex: V3(0, 0, -win.w), ey: V3(0, win.spring + win.w / 2, 0), kind: 1, density: 0.135, across: 2, transoms: 2, floor: -0.2, motes: 150 });
      // on each sill, something small
      const pick = r.int(0, 2);
      if (pick === 0) garden.geranium(g, -(0) + x - 0.28, win.y + 0.005, -0.1, 0.62, r.pick(['#d92b2b', '#ee6a8c', '#f4f0e4']));
      else if (pick === 1) { bookStack(g, r, x - 0.3, win.y + 0.005, -0.05, 3, 0.4); bowl(g, x + 0.28, win.y + 0.005, -0.08, 0.09, '#2f6fa8'); }
      else urn(g, x + 0.25, win.y + 0.005, -0.1, 0.45, '#2f7f7c');
    }
  });
  // far wall of the sunny side: a low wainscot of tiles under the sills
  g.mat(MAT.AZULEJO, '#1f5a96', 0.2, 0.14);
  g.plane(V3(-half + 0.006, 0, -0.16), V3(0, 0, -29.68), V3(0, 0.56, 0), 0.24);
  g.plane(V3(half - 0.006, 0, -29.84), V3(0, 0, 29.68), V3(0, 0.56, 0), 0.24);
  g.mat(MAT.WOOD, PAL.woodDark, 0.5);
  g.rbox(-half + 0.03, 0.585, -15, 0.05, 0.05, 29.7, 0.012, 1.0);
  g.rbox(half - 0.03, 0.585, -15, 0.05, 0.05, 29.7, 0.012, 1.0);
  // right wall
  g.mat(MAT.PLASTER, PAL.limeWarm, 0.93);
  g.within(frameM(half, 0, 0, -Math.PI / 2), () => wall(g, -30.3, 0, 0.3, H, 0.3, [], { seg: 0.2, faces: 'fb' }));

  // end walls with the same little arch as the passage outside
  const door = { x: 0, y: 0, w: PASSAGE.w, spring: PASSAGE.spring, kind: 'round' };
  for (const [z, yaw] of [[GAL.z0, Math.PI], [GAL.z1, 0]]) {
    g.within(frameM(0, 0, z, yaw), () => {
      g.mat(MAT.PLASTER, PAL.limeRose, 0.92);
      wall(g, -half - 0.1, 0, half + 0.1, H, 0.15, [door], { seg: 0.14, faces: 'fh' });
      archTrim(g, door, 0.15, 0.045, '#1f5a96', '#f0e4ca', 15, 0, 0.03);
      painting(g, 0, 2.92, 0.012, 0.82, 0.46, 0.37 + z, 0);
      for (const s of [-1, 1]) {
        // a tiled panel either side of the door, a wall lantern over it, something growing beneath
        g.mat(MAT.AZULEJO, '#1f5a96', 0.2, 0.13);
        g.plane(V3(s * 1.12 - 0.31, 0, 0.008), V3(0.62, 0, 0), V3(0, 1.3, 0), 0.16);
        g.mat(MAT.WOOD, PAL.woodDark, 0.5);
        g.rbox(s * 1.12, 1.325, 0.025, 0.66, 0.055, 0.06, 0.012);
        g.mat(MAT.IRON, PAL.iron, 0.45);
        g.tube([V3(s * 1.1, 2.1, 0.005), V3(s * 1.1, 2.27, 0.1), V3(s * 1.1, 2.275, 0.23)], 0.012, 6);
        lantern(cell, g, s * 1.1, 1.94, 0.23, 0.72, 0.3, 0.165);
      }
    });
    // the greenery is placed in the same frame as the wall
    const m = frameM(0, 0, z, yaw);
    g.within(m, () => {
      garden.m = m;
      garden.geranium(g, -1.12, 0, 0.24, 1.15, '#d92b2b', '#2f6fa8');
      garden.fern(g, 1.12, 0, 0.26, 1.05);
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) garden.trail(g, V3(s * (1.36 - k * 0.11), 3.55, 0.07), 0.75 + k * 0.32, 55);
      garden.m = null;
    });
  }

  // ---- furnishings along the shaded side ---------------------------------------------
  const wallItem = (z, fn) => g.within(frameM(half, 0, z, -Math.PI / 2), fn);
  rug(g, 0.02, 0, -7.9, 1.3, 13.6, PAL.rugRed);
  rug(g, 0.02, 0, -22.4, 1.3, 13.4, '#7d3320');
  const arrangements = [
    (z) => wallItem(z, () => { g.within(frameM(0, 0, 0.19, 0), () => bookcase(g, r, 1.5, 2.25, 0.34, 5)); urn(g, -0.35, 2.32, 0.2, 0.55, '#2f6fa8'); bookStack(g, r, 0.35, 2.32, 0.2, 3); }),
    (z) => {
      wallItem(z, () => {
        table(g, 0, 0, 0.25, 1.15, 0.4, 0.78, PAL.wood);
        brassLamp(cell, g, -0.36, 0.78, 0.24, 1.05, 0.42);
        bookStack(g, r, 0.3, 0.78, 0.25, 4, 0.2); urn(g, 0.02, 0.78, 0.2, 0.62, '#e0d2b2');
        painting(g, 0, 1.75, 0.01, 0.92, 0.66, z * 0.31);
      });
      garden.fern(g, half - 0.28, 0, z - 1.0, 0.95);
    },
    (z) => {
      armchair(g, half - 0.52, 0, z + 0.1, -Math.PI / 2 - 0.25, r.pick(['#8a2f22', '#285b55', '#9a6a22']));
      cushion(g, half - 0.5, 0.66, z + 0.1, 0.34, 0.32, '#dcc9a0', -1.8, 0.9, 1);
      wallItem(z, () => { painting(g, -0.55, 1.95, 0.01, 0.5, 0.64, z * 0.17); painting(g, 0.18, 1.82, 0.01, 0.62, 0.44, z * 0.53 + 2); });
      table(g, half - 0.34, 0, z - 0.86, 0.36, 0.36, 0.56);
      brassLamp(cell, g, half - 0.34, 0.56, z - 0.86, 0.9, 0.34);
    },
  ];
  const slots = [-2.2, -5.8, -9.4, -13.1, -20.4, -24.0, -27.4];
  slots.forEach((z, i) => arrangements[[0, 1, 2, 0, 2, 1, 0][i]](z));
  // the tall clock halfway along
  g.within(frameM(half - 0.19, 0, -16.75, -Math.PI / 2), () => {
    g.mat(MAT.WOOD, PAL.woodDark, 0.4);
    g.rbox(0, 0.22, 0, 0.52, 0.44, 0.3, 0.025); g.rbox(0, 0.97, 0, 0.36, 1.06, 0.22, 0.02); g.rbox(0, 1.78, 0, 0.5, 0.56, 0.28, 0.03);
    g.ellipsoid(0, 2.09, 0, 0.25, 0.09, 0.13, 20, 8);
    g.mat(MAT.BRASS, PAL.brass, 0.3); g.ellipsoid(0, 2.2, 0, 0.035, 0.05, 0.035);
    g.rbox(0, 0.97, 0.115, 0.17, 0.74, 0.006, 0.002);
  });
  makeClock(cell, g, half - 0.34, 1.8, -16.75, -Math.PI / 2);
  for (const z of [-4.15, -11.35, -18.55, -25.75]) {
    lantern(cell, g, 0.0, 2.88, z, 0.95, 0.30, 0.5);
    wallItem(z, () => { urn(g, 0, 0, 0.24, 1.15, r.pick([PAL.terraDeep, '#2f6fa8', '#c7a978'])); });
  }
  for (const z of [-7.75, -14.95, -22.15, -28.9]) {
    garden.fern(g, -half + 0.3, 0, z, 1.0, r.pick([PAL.terra, '#2f6fa8']));
  }
  for (const z of [-5.0, -12.4, -19.6, -26.6]) {
    const p = V3(half - 0.2, 2.75, z);
    g.mat(MAT.WOOD, PAL.wood, 0.6); g.rbox(half - 0.14, 2.7, z, 0.28, 0.05, 0.6, 0.012);
    pot(g, p.x, 2.725, z, 0.1, 0.15, '#c9a77c');
    for (let k = 0; k < 4; k++) garden.trail(g, V3(half - 0.27, 2.86, z + r.range(-0.12, 0.12)), r.range(0.45, 0.95), 40);
  }
  cell.finish();
  garden.build(0.006);
  return cell;
}

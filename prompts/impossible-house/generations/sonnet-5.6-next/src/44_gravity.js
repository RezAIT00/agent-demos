// ---------------------------------------------------------------- the court where down changes its mind
// A ten metre cube. Each face that carries a staircase is a floor with its own gravity.
const GRAV = {
  floor: basisM(V3(0, 0, 0), V3(1, 0, 0), V3(0, 1, 0), V3(0, 0, 1)),
  east: basisM(V3(5, 5, 0), V3(0, 0, 1), V3(-1, 0, 0), V3(0, -1, 0)),
  north: basisM(V3(0, 5, -5), V3(1, 0, 0), V3(0, 0, 1), V3(0, -1, 0)),
  ceil: basisM(V3(0, 10, 0), V3(1, 0, 0), V3(0, -1, 0), V3(0, 0, -1)),
  west: basisM(V3(-5, 5, 0), V3(0, 0, -1), V3(1, 0, 0), V3(0, -1, 0)),
};
const GEXIT = { y: 10.1, x: 5, w: 1.5, spring: 1.95 };

// A masonry flight in a local gravity frame: rises along +x from (x0, 0) at constant z-band.
function flight(g, n, tread, rise, z0, z1, railSide) {
  for (let i = 0; i < n; i++) {
    const x = i * tread, h = (i + 1) * rise;
    g.mat(MAT.PLASTER, PAL.limeWarm, 0.92);
    g.box(x, 0, z0, x + tread, h - 0.05, z1, 0.24, 'yY' + (i ? '' : ''));
    g.mat(MAT.STONE, PAL.stone, 0.7);
    g.rbox(x + tread / 2 - 0.012, h - 0.028, (z0 + z1) / 2, tread + 0.045, 0.058, z1 - z0 + 0.05, 0.014, 0.25);
    g.mat(MAT.AZULEJO, '#1f5a96', 0.22, 0.14);
    g.plane(V3(x - 0.002, h - rise, z0 + 0.02), V3(0, 0, z1 - z0 - 0.04), V3(0, rise - 0.058, 0), 0.2);
  }
  const rz = railSide > 0 ? z1 - 0.05 : z0 + 0.05;
  ironRail(g, [V3(0.1, rise, rz), V3(n * tread, n * rise, rz)], 0.85, 0.2);
}
function landing(g, x0, x1, h, z0, z1, railSide) {
  g.mat(MAT.PLASTER, PAL.limeWarm, 0.92);
  g.box(x0, 0, z0, x1, h - 0.05, z1, 0.3, 'yY');
  g.mat(MAT.STONE, PAL.stone, 0.7);
  g.rbox((x0 + x1) / 2, h - 0.028, (z0 + z1) / 2, x1 - x0 + 0.04, 0.058, z1 - z0 + 0.05, 0.014, 0.3);
  const rz = railSide > 0 ? z1 - 0.05 : z0 + 0.05;
  ironRail(g, [V3(x0, h, rz), V3(x1 - 0.05, h, rz)], 0.85, 0.2);
}
// A blind doorway (arched, ajar blue door, warm dark behind) on a wall facing +z.
function blindDoor(cell, g, w = 1.1, spring = 1.6, ajar = 0.75) {
  g.mat(MAT.EMIT, '#5a3418', 0.9, 0.35);
  g.polygon(archOutline(0, 0, w, spring), [], (u, v) => V3(u, v, 0.012), V3(0, 0, 1), 0.3);
  archTrim(g, { x: 0, y: 0, w, spring, kind: 'round' }, 0.16, 0.07, '#a8492f', '#f0e4ca', 13);
  g.within(M4().compose(V3(-w / 2, 0.01, 0.03), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), -ajar), V3(1, 1, 1)), () => {
    g.mat(MAT.PAINT, PAL.blue, 0.55);
    g.rbox(w / 2 - 0.02, spring / 2 + 0.12, 0, w - 0.06, spring + 0.24, 0.05, 0.012);
    for (const y of [0.45, 1.25]) g.rbox(w / 2 - 0.02, y, 0.03, w - 0.3, 0.6, 0.015, 0.005);
    g.mat(MAT.BRASS, PAL.brass, 0.3); g.ellipsoid(w - 0.16, 1.0, 0.055, 0.032, 0.032, 0.028);
  });
}

function buildGravity() {
  const cell = new Cell('gravity', {
    sunDir: V3(0.2, 0.56, 0.8), sunCol: new THREE.Color(5.2, 3.9, 2.45),
    sky: { zen: new THREE.Color(0.18, 0.37, 0.76), hor: new THREE.Color(1.0, 0.84, 0.68), gnd: new THREE.Color(0.30, 0.26, 0.16), mode: 1 },
    shadowBounds: new THREE.Box3(V3(-5.6, -0.6, -5.6), V3(5.6, 10.7, 5.6)), shadowRes: 4096, softness: 0.012,
    probeBounds: new THREE.Box3(V3(-4.85, 0.15, -4.85), V3(4.85, 9.85, 4.85)), probeStep: 0.8, skyBake: 4.2,
    shaftCol: new THREE.Color(1.0, 0.72, 0.43), bakePasses: [48, 80, 192],
  });
  const g = cell.g, r = rng(31), garden = new Garden(cell, 32);
  const gardenIn = (m, fn) => { garden.m = m; fn(); garden.m = null; };
  const inFrame = (name, fn) => g.within(GRAV[name], () => gardenIn(GRAV[name], fn));
  const T = 0.4;

  // ---- the six faces ----------------------------------------------------------------
  // floor (terracotta)
  g.mat(MAT.TILE, '#c98a5c', 0.55, 0.4);
  g.plane(V3(-5, 0, 5), V3(10, 0, 0), V3(0, 0, -10), 0.22);
  // east face is a floor too, laid in a paler tile
  g.mat(MAT.TILE, '#dcaa7c', 0.5, 0.34);
  const eastWin = { x: -3.2, y: 6.3, w: 1.5, spring: 1.5, kind: 'round' };
  g.within(frameM(5, 0, 0, -Math.PI / 2), () => wall(g, -5, 0, 5, 10, T, [eastWin], { seg: 0.22, faces: 'fh' }));
  g.within(frameM(5, 0, 0, -Math.PI / 2), () => archTrim(g, eastWin, 0.16, 0.05, '#1f5a96', '#efe3c9', 15));
  // north face: a floor of glazed tile for the third staircase
  g.mat(MAT.TILE, '#d3b096', 0.5, 0.28);
  const northWin = { x: 3.0, y: 6.4, w: 1.6, spring: 1.7, kind: 'pointed' };
  g.within(frameM(0, 0, -5, 0), () => wall(g, -5, 0, 5, 10, T, [northWin], { seg: 0.22, faces: 'fh' }));
  g.within(frameM(0, 0, -5, 0), () => archTrim(g, northWin, 0.16, 0.05, '#a8492f', '#f0e4ca', 15));
  // west wall with the door we came through
  g.mat(MAT.PLASTER, PAL.lime, 0.93);
  g.within(frameM(-5, 0, 0, Math.PI / 2), () => {
    wall(g, -5, 0, 5, 10, T, [{ x: 0, y: 0, w: GDOOR.w, spring: GDOOR.spring, kind: 'round' }, { x: -2.9, y: 6.1, w: 1.1, spring: 1.4, kind: 'round' }, { x: 2.9, y: 6.1, w: 1.1, spring: 1.4, kind: 'round' }], { seg: 0.24 });
    archTrim(g, { x: 0, y: 0, w: GDOOR.w, spring: GDOOR.spring, kind: 'round' }, 0.2, 0.06, '#1f5a96', '#efe3c9', 19);
    for (const x of [-2.9, 2.9]) archTrim(g, { x, y: 6.1, w: 1.1, spring: 1.4, kind: 'round' }, 0.14, 0.05, '#a8492f', '#f0e4ca', 13);
  });
  // south wall: three tall windows pour the afternoon in
  const wins = [-2.75, 0, 2.75];
  g.mat(MAT.PLASTER, PAL.limeWarm, 0.93);
  g.within(frameM(0, 0, 5, Math.PI), () => {
    wall(g, -5, 0, 5, 10, T, wins.map((x) => ({ x: -x, y: 4.5, w: 1.55, spring: 2.15, kind: 'pointed' })), { seg: 0.24 });
    for (const x of wins) {
      const o = { x: -x, y: 4.5, w: 1.55, spring: 2.15, kind: 'pointed' };
      archTrim(g, o, 0.16, 0.06, '#1f5a96', '#efe3c9', 17);
      g.mat(MAT.STONE, PAL.stone, 0.7); g.rbox(-x, 4.45, -0.1, 1.8, 0.1, 0.5, 0.02);
      g.mat(MAT.PAINT, '#4a3320', 0.5);
      g.box(-x - 0.022, 4.5, -0.25, -x + 0.022, 7.4, -0.21, 0.4);
      for (const y of [5.25, 6.0, 6.65]) g.box(-x - 0.775, y - 0.018, -0.248, -x + 0.775, y + 0.018, -0.212, 0.4);
    }
  });
  for (const x of wins) cell.shaft({ p0: V3(x + 0.775, 4.5, 4.99), ex: V3(-1.55, 0, 0), ey: V3(0, 2.92, 0), kind: 1, density: 0.047, across: 1, transoms: 3, len: 11.5, motes: 300 });
  // ceiling, with a doorway lying in it
  const ceilFrame = basisM(V3(5, 10, 0), V3(0, 0, 1), V3(-1, 0, 0), V3(0, -1, 0));
  g.mat(MAT.PLASTER, PAL.lime, 0.93);
  g.within(ceilFrame, () => {
    wall(g, -5, 0, 5, 10, T, [{ x: 0, y: 0, w: GEXIT.w, spring: GEXIT.spring, kind: 'round' }, { x: -3.45, y: 3.15, w: 1.15, spring: 1.55, kind: 'round' }], { seg: 0.24 });
    archTrim(g, { x: 0, y: 0, w: GEXIT.w, spring: GEXIT.spring, kind: 'round' }, 0.2, 0.06, '#1f5a96', '#efe3c9', 19);
    archTrim(g, { x: -3.45, y: 3.15, w: 1.15, spring: 1.55, kind: 'round' }, 0.14, 0.05, '#a8492f', '#f0e4ca', 13);
  });
  // seal behind every face so no stray light creeps in at the edges
  cell.proxies.push({ box: [-5.9, -0.9, -5.9, 5.9, -0.45, 5.9] });
  g.mat(MAT.PLASTER, '#c9b79a', 0.95);
  g.box(-5.5, -0.5, -5.5, 5.5, -0.02, 5.5, 2.0, 'Y');
  // mouldings picking out the edges of the cube
  g.mat(MAT.WOOD, PAL.woodDark, 0.6);
  for (const [a, b] of [[V3(-5, 0, -4.96), V3(5, 0, -4.96)], [V3(4.96, 0, -5), V3(4.96, 0, 5)], [V3(-5, 9.96, -4.96), V3(5, 9.96, -4.96)],
    [V3(-4.96, 0, -4.96), V3(-4.96, 10, -4.96)], [V3(4.96, 0, -4.96), V3(4.96, 10, -4.96)], [V3(4.96, 0, 4.96), V3(4.96, 10, 4.96)], [V3(-4.96, 0, 4.96), V3(-4.96, 10, 4.96)]]) g.tube([a, b], 0.065, 8);

  // ---- stair one: ordinary down ------------------------------------------------------
  inFrame('floor', () => {
    g.within(frameM(-4.35, 0, 0, 0), () => {
      flight(g, 13, 0.31, 0.2, -4.97, -3.75, 1);
      landing(g, 13 * 0.31, 13 * 0.31 + 1.45, 2.6, -4.97, -3.75, 1);
    });
    g.within(frameM(0.4, 2.6, -4.985, 0), () => blindDoor(cell, g));
    rug(g, -1.7, 0, 1.9, 2.6, 3.4, '#215a58', 0.12);
    table(g, -1.7, 0, 2.25, 1.0, 1.0, 0.74, PAL.wood, 0.5);
    chair(g, -2.65, 0, 2.2, 1.65); chair(g, -1.15, 0, 3.0, -2.5);
    urn(g, -1.62, 0.74, 2.1, 0.55, '#2f6fa8'); bookStack(g, r, -1.95, 0.74, 2.5, 4, 0.8); bowl(g, -1.4, 0.74, 2.5, 0.12, '#e0d2b2');
    garden.lemonTree(g, -4.1, 0.45, 3.9, 0.78, 1500, 16); pot(g, -4.1, 0, 3.9, 0.4, 0.52, PAL.terraDeep);
    garden.fern(g, 2.0, 0, -4.4, 1.3, '#2f6fa8'); garden.spiky(g, 2.4, 0, 4.4, 1.3);
    bench(g, -0.2, 0, 4.62, Math.PI, 1.9);
    brassLamp(cell, g, 1.9, 2.6 - 2.6, 4.5, 1.4, 0.5);
    urn(g, 0.55, 0, -3.45, 1.4); geraniumPair(garden, g, 1.35, -3.3);
  });
  // ---- stair two: the east wall is down ----------------------------------------------
  inFrame('east', () => {
    // local axes here: x = world z, y = away from the east wall, z = world -y
    g.within(frameM(0, 0, 2.7, Math.PI / 2), () => {
      flight(g, 13, 0.3, 0.2, 2.05, 3.3, -1);
      landing(g, 3.9, 5.3, 2.6, 2.05, 3.3, -1);
    });
    g.within(frameM(4.985, 2.6, -1.9, -Math.PI / 2), () => blindDoor(cell, g));
    rug(g, 0.05, 0, -0.8, 1.7, 5.6, PAL.rugRed, 0);
    table(g, -2.95, 0, -1.3, 0.7, 1.1, 0.7, PAL.woodDark);
    brassLamp(cell, g, -2.95, 0.7, -1.7, 1.25, 0.5); bookStack(g, r, -2.9, 0.7, -0.95, 5, 1.3); urn(g, -3.1, 0.7, -1.2, 0.5, '#2f7f7c');
    chair(g, -2.1, 0, -1.25, -1.75, PAL.blueDeep, '#c88a34');
    garden.fern(g, -3.9, 0, 1.4, 1.35); garden.spiky(g, -3.2, 0, 3.8, 1.4, '#6a8f72');
    pot(g, 3.9, 0, -4.0, 0.34, 0.5, '#2f6fa8'); garden.lemonTree(g, 3.9, 0.42, -4.0, 0.72, 1200, 14);
    cushion(g, -1.6, 0.07, 1.9, 0.62, 0.62, '#c4742e', 0.4, 0, 1); cushion(g, -2.2, 0.07, 2.35, 0.55, 0.55, '#285b55', -0.3, 0);
  });
  // paintings and a shelf hung on faces that are walls only for the east gravity (they lie flat on the ordinary floor)
  g.within(basisM(V3(2.95, 0.012, -1.9), V3(0, 0, -1), V3(-1, 0, 0), V3(0, 1, 0)), () => painting(g, 0, 0.0, 0, 1.1, 0.8, 2.7));
  g.within(basisM(V3(2.9, 0.012, 3.4), V3(0, 0, -1), V3(-1, 0, 0), V3(0, 1, 0)), () => painting(g, 0, 0.0, 0, 0.7, 0.9, 5.1));
  // ---- stair three: the north wall is down --------------------------------------------
  inFrame('north', () => {
    // local axes: x = world x, y = away from the north wall, z = world -y
    g.within(frameM(-4.4, 0, 0, 0), () => {
      flight(g, 12, 0.31, 0.2, -4.4, -3.2, 1);
      landing(g, 12 * 0.31, 12 * 0.31 + 1.35, 2.4, -4.4, -3.2, 1);
    });
    rug(g, 2.35, 0, -1.9, 2.2, 2.7, '#9a5a1f', -0.2);
    armchair(g, 2.7, 0, -2.5, -0.45, '#285b55');
    table(g, 1.6, 0, -2.75, 0.55, 0.55, 0.6);
    brassLamp(cell, g, 1.6, 0.6, -2.75, 1.1, 0.45);
    bookStack(g, r, 3.7, 0, -2.2, 7, 0.5); bookStack(g, r, 4.05, 0, -1.9, 4, -0.2);
    garden.fern(g, -3.9, 0, 0.6, 1.2, '#c9a77c'); geraniumPair(garden, g, -2.9, 1.4);
  });
  // the stair-three doorway sits in the ceiling
  g.within(basisM(V3(0.0, 9.985, -2.6), V3(1, 0, 0), V3(0, 0, 1), V3(0, -1, 0)), () => blindDoor(cell, g, 1.1, 1.6, 0));
  // ---- the ceiling belongs to the cat ------------------------------------------------
  inFrame('ceil', () => {
    rug(g, -0.9, 0, -0.3, 3.0, 2.4, '#6e2430', 0.35);
    g.mat(MAT.CLAY, '#b98550', 0.95);
    g.lathe([[0.001, 0.02], [0.34, 0.02], [0.43, 0.09], [0.44, 0.2], [0.39, 0.21], [0.34, 0.1], [0.001, 0.08]], 26, -3.9, 0, 3.7);
    cushion(g, -3.9, 0.1, 3.7, 0.52, 0.52, '#e3d2ac', 0.3, 0);
    bowl(g, -3.0, 0, 4.1, 0.15, '#2f6fa8');
    g.mat(MAT.FABRIC, '#b8402e', 0.95);
    g.ellipsoid(2.9, 0.12, -2.4, 0.12, 0.12, 0.12, 20, 14);
    g.tube([V3(2.9, 0.012, -2.4), V3(3.25, 0.012, -2.65), V3(3.2, 0.012, -3.1), V3(3.65, 0.012, -3.4)], 0.012, 6);
    garden.fern(g, -4.3, 0, -4.2, 1.15, PAL.terra);
    table(g, 3.1, 0, -3.8, 0.9, 0.55, 0.46, PAL.woodPale);
    bookStack(g, r, 2.95, 0.46, -3.8, 3, 0.2); urn(g, 3.35, 0.46, -3.85, 0.5, '#e0d2b2');
  });
  // lanterns obeying two different gravities
  lantern(cell, g, -3.3, 7.6, -1.9, 1.35, 0.55, 2.0);
  lantern(cell, g, -3.4, 7.1, 2.6, 1.2, 0.45, 2.55);
  g.within(basisM(V3(-2.9, 2.9, -2.9), V3(0, 0, -1), V3(-1, 0, 0), V3(0, 1, 0)), () => lantern(cell, g, 0, 0, 0, 1.15, 0.45, 1.8));
  // ivy spilling from the window sills, the one thing that agrees which way is down
  for (const x of wins) for (let k = 0; k < 3; k++) garden.trail(g, V3(x + r.range(-0.7, 0.7), 4.5, 4.9), r.range(0.7, 2.0), 70);

  cell.finish();
  garden.build(0.009);
  makeCat(cell, 1.75);
  return cell;
}
function geraniumPair(garden, g, x, z) {
  garden.geranium(g, x, 0, z, 1.15, '#d92b2b');
  garden.geranium(g, x + 0.45, 0, z + 0.12, 0.85, '#f4f0e4', '#2f6fa8');
}

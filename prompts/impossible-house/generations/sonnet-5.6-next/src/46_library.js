// ---------------------------------------------------------------- the library that contains itself
// Its north window is a portal onto the same room, entered from its south window. The south wall is
// out of true by a couple of degrees, so each deeper copy swings a little further round: the rooms (and
// the drones in them) trail away in a slow curve instead of hiding behind one another.
const LIB = { hw: 4.2, hd: 3.3, H: 4.3, theta: 0.034, win: { w: 3.0, y: 0.55, spring: 1.9 }, door: { z: 2.0, w: 1.4, spring: 1.9 } };

// The tabletop model: library coords -> courtyard coords.
const MODEL = (() => {
  const scale = 16, yaw = Math.atan2(0.75, 0.66);
  const table = V3(1.8, 0.935, -0.55);                 // where the courtyard floor's centre sits
  const Fc = V3(0.6, 0.5, 2.8);                        // the point of the courtyard the camera falls toward
  const R = M4().makeRotationY(yaw);
  const Fs = Fc.clone().applyMatrix4(R.clone().invert()).multiplyScalar(1 / scale).add(table);
  const M = M4().makeTranslation(Fc.x, Fc.y, Fc.z).multiply(M4().makeScale(scale, scale, scale)).multiply(R).multiply(M4().makeTranslation(-Fs.x, -Fs.y, -Fs.z));
  // the same placement without the shrinking: used for the camera's "full size" coordinates
  const G = M4().makeTranslation(Fc.x, Fc.y, Fc.z).multiply(R).multiply(M4().makeTranslation(-Fs.x, -Fs.y, -Fs.z));
  return { scale, yaw, table, Fc, Fs, R, M, Minv: M.clone().invert(), G, box: new THREE.Box3(V3(-7.9, -0.36, -8.9), V3(7.9, 10.2, 8.9)) };
})();

const SCULPT = { centre: V3(-1.72, 1.62, -0.45), L: 0.6, a: 0.108, toViewer: V3(1.62, 0.34, 1.28).normalize() };

function penrose(cell) {
  const { L, a } = SCULPT;
  const e = [V3(1, 0, 0), V3(0, 1, 0), V3(0, 0, 1)];
  // pose: from SCULPT.toViewer the local (1,1,1) axis points at the eye, which closes the triangle
  const nl = V3(1, 1, 1).normalize(), ul = V3(0, 1, -1).normalize(), rl = ul.clone().cross(nl).normalize();
  const nw = SCULPT.toViewer.clone(), uw = V3(0, 1, 0).sub(nw.clone().multiplyScalar(nw.y)).normalize(), rw = uw.clone().cross(nw).normalize();
  const Q = M4().makeBasis(rw, uw, nw).multiply(M4().makeBasis(rl, ul, nl).transpose());
  const centroid = V3(L * 2 / 3, L / 3, 0);
  const pose = M4().makeTranslation(SCULPT.centre.x, SCULPT.centre.y, SCULPT.centre.z).multiply(Q).multiply(M4().makeTranslation(-centroid.x, -centroid.y, -centroid.z));
  const O = V3(0, 0, 0), X = V3(L, 0, 0), Y = V3(L, L, 0), Z = V3(L, L, L);
  const miter = (corner, c, d, m) => corner.clone().add(c).addScaledVector(d, -c.dot(m) / d.dot(m));
  const mO = e[2].clone().add(e[0]).normalize(), mX = e[0].clone().add(e[1]).normalize(), mY = e[1].clone().add(e[2]).normalize();
  const tint = ['#f2dcae', '#c4683c', '#6d3326'];        // one tone per face direction
  const g = new GB(); g.warp = [];
  let warpInfo = null;
  g.warpCur = () => warpInfo || [0, 0, 0, 0, 0, 0, 0];
  const beams = [[O, X, 0, mO, mX], [X, Y, 1, mX, mY], [Y, Z, 2, mY, mO]];
  const N = 24;
  beams.forEach(([from, to, axis, m0, m1], bi) => {
    const d = e[axis], u = e[(axis + 1) % 3], v = e[(axis + 2) % 3];
    const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => u.clone().multiplyScalar((s * a) / 2).addScaledVector(v, (t * a) / 2));
    for (let f = 0; f < 4; f++) {
      const c0 = cs[f], c1 = cs[(f + 1) % 4];
      const normal = c0.clone().add(c1).normalize();
      const nAxis = Math.abs(normal.x) > 0.5 ? 0 : Math.abs(normal.y) > 0.5 ? 1 : 2;
      g.mat(MAT.MARBLE, tint[nAxis], 0.24);
      const base = g.count;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        for (const c of [c0, c1]) {
          const p0 = miter(from, c, d, m0), p1 = miter(to, c, d, m1);
          if (bi === 2) {
            const F = p1.clone().applyMatrix4(pose), T = miter(O, c, d, m1).applyMatrix4(pose);
            warpInfo = [F.x, F.y, F.z, T.x, T.y, T.z, t];
          }
          g.within(pose, () => g.vert(p0.clone().lerp(p1, t), normal, t * L, c === c0 ? 0 : a));
          warpInfo = null;
        }
      }
      for (let i = 0; i < N; i++) { const k = base + i * 2; g.triF(k, k + 1, k + 3); g.triF(k, k + 3, k + 2); }
    }
  });
  return { g, pose };
}

// A crude stand-in for the model, used only deep inside the recursion where it covers a few pixels.
function modelStandIn(cell) {
  const g = new GB();
  g.within(MODEL.Minv, () => {
    g.mat(MAT.PLAIN, PAL.lime, 0.9);
    for (const b of [[-7.45, 0, -8.45, 7.45, 5.5, -8.0], [-7.45, 0, 8.0, 7.45, 5.5, 8.45], [-7.45, 0, -8.0, -7.0, 5.5, 8.0], [7.0, 0, -8.0, 7.45, 5.5, 8.0], [-7.46, 5.5, -8.46, -5.2, 7.35, -6.45], [-3.9, 0, -3.9, -1.9, 2.8, -0.9], [-5.2, 3.9, -8.0, 7.0, 4.15, -6.3]]) g.box(...b, 6);
    g.mat(MAT.PLAIN, PAL.terra, 0.85);
    for (const b of [[-7.6, 5.5, -8.6, 7.6, 5.75, -7.7], [-7.6, 5.5, 7.7, 7.6, 5.75, 8.6], [-7.6, 5.5, -7.7, -6.7, 5.75, 7.7], [6.7, 5.5, -7.7, 7.6, 5.75, 7.7], [-7.6, 7.35, -8.6, -5.05, 8.1, -6.3], [-4.0, 2.8, -4.0, -1.8, 3.05, -0.8]]) g.box(...b, 6);
    g.mat(MAT.PLAIN, '#a55c38', 0.8); g.box(-7.45, -0.34, -8.45, 7.45, 0.0, 8.45, 6);
    g.mat(MAT.PLAIN, '#4d7a2b', 0.9);
    for (const [x, y, z, s] of [[4.55, 2.6, -3.95, 1.1], [4.75, 2.4, 4.1, 1.0], [-4.9, 2.4, 3.7, 0.9]]) g.ellipsoid(x, y, z, s, s * 0.8, s, 8, 6);
    g.mat(MAT.PLAIN, '#c9b795', 0.8); g.cyl(1.25, 0, 0.1, 1.2, 0.5, 12);
  });
  const group = new THREE.Group();
  cell.dyn(g, { parent: group, cast: false });
  cell.solid.add(group);
  return group;
}

function buildLibrary(cells) {
  const cell = new Cell('library', {
    sunDir: V3(-0.74, 0.6, 0.3), sunCol: new THREE.Color(5.0, 3.65, 2.2),
    sky: { zen: new THREE.Color(0.18, 0.38, 0.78), hor: new THREE.Color(1.05, 0.85, 0.66), gnd: new THREE.Color(0.30, 0.26, 0.15), mode: 1 },
    shadowBounds: new THREE.Box3(V3(-4.8, -0.15, -3.9), V3(4.8, 4.6, 3.9)), shadowRes: 4096, softness: 0.012,
    probeBounds: new THREE.Box3(V3(-4.1, 0.1, -3.2), V3(4.1, 4.2, 3.2)), probeStep: 0.5, skyBake: 3.0,
    shaftCol: new THREE.Color(1.0, 0.70, 0.40), bakePasses: [48, 80, 192],
  });
  const g = cell.g, r = rng(51), garden = new Garden(cell, 52);
  const { hw, hd, H, theta, win, door } = LIB;
  const T = 0.35;

  // shell
  g.mat(MAT.WOOD, '#8a5a30', 0.38);
  for (let z = -hd - 0.5, i = 0; z < hd + 0.5; z += 0.19, i++) g.plane(V3(-hw - 0.2, i % 2 ? 0.0006 : 0, z + 0.19), V3(2 * hw + 0.4, 0, 0), V3(0, 0, -0.186), 0.3, V2((i * 1.37) % 5, i * 0.19));
  g.mat(MAT.PLAIN, '#2b1a10', 0.9);
  g.plane(V3(-hw - 0.3, -0.004, hd + 0.6), V3(2 * hw + 0.6, 0, 0), V3(0, 0, -2 * hd - 1.2), 0.5);
  g.mat(MAT.PLASTER, '#efe2c8', 0.95);
  g.plane(V3(-hw - 0.3, H, -hd - 0.6), V3(2 * hw + 0.6, 0, 0), V3(0, 0, 2 * hd + 1.2), 0.25);
  g.box(-hw - 0.6, H + 0.02, -hd - 0.8, hw + 0.6, H + 0.35, hd + 0.8, 1.2, 'y');
  g.mat(MAT.WOOD, PAL.woodDark, 0.6);
  for (let z = -2.7; z < 3.0; z += 1.08) g.rbox(0, H - 0.09, z, 2 * hw + 0.1, 0.17, 0.15, 0.022, 0.35);
  g.rbox(-1.9, H - 0.2, 0, 0.17, 0.1, 2 * hd + 0.3, 0.02, 0.35); g.rbox(1.9, H - 0.2, 0, 0.17, 0.1, 2 * hd + 0.3, 0.02, 0.35);

  const windowOpening = { x: 0, y: win.y, w: win.w, spring: win.spring, kind: 'round' };
  const recursionWall = () => {                // north and south walls are built identically
    g.mat(MAT.PLASTER, '#e9cfa6', 0.93);
    wall(g, -hw - 0.35, 0, hw + 0.35, H, T, [windowOpening], { seg: 0.2 });
    archTrim(g, windowOpening, 0.21, 0.065, '#1f5a96', '#f0e4ca', 25);
    g.mat(MAT.STONE, PAL.stone, 0.65);
    g.rbox(0, win.y - 0.055, -0.02, win.w + 0.5, 0.1, 0.36, 0.02, 0.2);
    g.mat(MAT.WOOD, PAL.woodDark, 0.55);
    for (const s of [-1, 1]) {
      g.rbox(s * (hw / 2 + win.w / 4 + 0.12), 0.36, 0.03, hw - win.w / 2 - 0.24, 0.72, 0.05, 0.012, 0.3);
      g.rbox(s * (hw / 2 + win.w / 4 + 0.12), 0.74, 0.045, hw - win.w / 2 - 0.2, 0.05, 0.09, 0.012, 0.3);
      const m = M4().compose(V3(s * (win.w / 2 + 0.25), win.y + 0.02, 0.055), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), s < 0 ? Math.PI + 0.07 : -0.07), V3(1, 1, 1));
      g.within(m, () => shutter(g, 0.5, win.spring + 0.35, PAL.blue));
    }
    // small things on the sill, well to the sides of the flight path
    pot(g, -1.2, win.y - 0.005, 0.05, 0.1, 0.15, '#2f6fa8');
    garden.cluster(V3(-1.2, win.y + 0.24, 0.05).applyMatrix4(g.m), 0.11, 90, 0.055, ['#4d7a2b', '#628e35'], { sway: 0.25 });
    bookStack(g, r, 1.17, win.y - 0.005, 0.04, 3, 0.3);
  };
  g.within(frameM(0, 0, -hd, 0), recursionWall);
  g.within(frameM(0, 0, hd, Math.PI + theta), recursionWall);

  // north wall dressing (repeated on the south wall so the copies agree)
  const dressRecursionWall = (first) => {
    g.mat(MAT.WOOD, PAL.woodDark, 0.5);
    table(g, -2.85, 0, 0.3, 1.0, 0.42, 0.76, PAL.woodDark);
    brassLamp(cell, g, -3.12, 0.76, 0.28, 1.05, first ? 0.42 : 0.32);
    bookStack(g, r, -2.6, 0.76, 0.3, 4, 0.15);
    painting(g, 2.85, 2.28, 0.02, 1.25, 0.88, first ? 1.3 : 3.9);
    g.within(frameM(2.9, 0, 0.22, 0), () => bookcase(g, r, 1.45, 1.1, 0.36, 3));
    urn(g, 2.55, 1.17, 0.24, 0.6, '#2f7f7c'); bookStack(g, r, 3.2, 1.17, 0.24, 3, -0.2);
  };
  g.within(frameM(0, 0, -hd, 0), () => dressRecursionWall(true));
  g.within(frameM(0, 0, hd, Math.PI + theta), () => dressRecursionWall(false));
  makeClock(cell, g, -2.85, 2.75, -hd + 0.002, 0);
  makeClock(cell, g, 2.78, 2.75, hd - 0.12, Math.PI + theta);

  // west wall: the door we came in by and two tall sunny windows
  const westWins = [{ x: 1.55, y: 0.95, w: 1.05, spring: 2.05, kind: 'round' }, { x: -0.1, y: 0.95, w: 1.05, spring: 2.05, kind: 'round' }];
  g.within(frameM(-hw, 0, 0, Math.PI / 2), () => {
    g.mat(MAT.PLASTER, '#e9cfa6', 0.93);
    wall(g, -hd - 0.3, 0, hd + 0.3, H, T, [{ x: -door.z, y: 0, w: door.w, spring: door.spring, kind: 'round' }, ...westWins], { seg: 0.2 });
    archTrim(g, { x: -door.z, y: 0, w: door.w, spring: door.spring, kind: 'round' }, 0.18, 0.06, '#1f5a96', '#efe3c9', 17);
    for (const o of westWins) {
      archTrim(g, o, 0.13, 0.05, '#a8492f', '#f0e4ca', 15);
      g.mat(MAT.STONE, PAL.stone, 0.7); g.rbox(o.x, o.y - 0.04, -0.08, o.w + 0.2, 0.08, 0.42, 0.016);
      g.mat(MAT.PAINT, '#4a3320', 0.5);
      g.box(o.x - 0.016, o.y, -0.27, o.x + 0.016, o.y + o.spring + o.w / 2, -0.235, 0.3);
      for (const y of [o.y + 0.7, o.y + 1.4, o.y + o.spring]) g.box(o.x - o.w / 2, y - 0.015, -0.268, o.x + o.w / 2, y + 0.015, -0.237, 0.3);
    }
    g.within(frameM(2.85, 0, 0.2, 0), () => bookcase(g, r, 0.8, 3.25, 0.32, 8));
  });
  for (const o of westWins) cell.shaft({ p0: V3(-hw, o.y, -(o.x - o.w / 2)), ex: V3(0, 0, -o.w), ey: V3(0, o.spring + o.w / 2, 0), kind: 1, density: 0.12, across: 1, transoms: 2, floor: -0.15, motes: 340 });
  // east wall: books to the ceiling
  g.mat(MAT.PLASTER, '#e9cfa6', 0.93);
  g.within(frameM(hw, 0, 0, -Math.PI / 2), () => {
    wall(g, -hd - 0.3, 0, hd + 0.3, H, T, [], { seg: 0.22, faces: 'fb' });
    for (const x of [-2.1, 0.0, 2.1]) g.within(frameM(x, 0, 0.2, 0), () => bookcase(g, r, 1.78, 3.45, 0.36, 8));
    urn(g, -2.4, 3.52, 0.22, 0.85, '#2f6fa8'); urn(g, 1.7, 3.52, 0.22, 0.65, PAL.terra); bookStack(g, r, 0.3, 3.52, 0.22, 5, 0.1);
    // the library ladder
    g.mat(MAT.WOOD, PAL.woodPale, 0.55);
    for (const sx of [0.72, 1.18]) g.tube([V3(sx, 0.02, 1.02), V3(sx, 3.1, 0.45)], 0.025, 8);
    for (let i = 1; i < 11; i++) { const t = i / 11; g.rbox(0.95, 0.02 + 3.08 * t, 1.02 - 0.57 * t, 0.46, 0.03, 0.08, 0.008); }
    g.mat(MAT.BRASS, PAL.brass, 0.3); g.tube([V3(-3.1, 3.12, 0.42), V3(3.1, 3.12, 0.42)], 0.018, 8);
  });

  // ---- furniture ------------------------------------------------------------------
  rug(g, 0.05, 0, -0.1, 4.9, 3.9, PAL.rugRed);
  rug(g, -3.3, 0, 2.05, 1.5, 1.1, '#215a58', Math.PI / 2);
  armchair(g, -2.95, 0, -1.95, 0.8, '#285b55'); cushion(g, -2.93, 0.66, -1.97, 0.36, 0.32, '#d6a05a', 0.8, 1.0, 1);
  table(g, -3.62, 0, -1.2, 0.46, 0.46, 0.56, PAL.wood);
  brassLamp(cell, g, -3.62, 0.56, -1.2, 0.95, 0.34);
  armchair(g, 2.75, 0, 2.0, -2.45, '#8a2f22'); cushion(g, 2.78, 0.66, 2.04, 0.36, 0.32, '#e3d2ac', -2.4, 1.0);
  bookStack(g, r, 2.05, 0, 2.4, 8, 0.4); bookStack(g, r, 1.75, 0, 2.55, 4, -0.5);
  // the big table that carries the model
  const t = MODEL.table;
  g.at(t.x, 0, t.z, 0, () => {
    g.mat(MAT.WOOD, PAL.wood, 0.34);
    g.rbox(0, 0.835, 0, 1.52, 0.06, 1.52, 0.016);
    g.rbox(0, 0.765, 0, 1.34, 0.08, 1.34, 0.01);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.lathe([[0.03, 0], [0.05, 0.05], [0.03, 0.2], [0.07, 0.42], [0.036, 0.52], [0.055, 0.7], [0.055, 0.74]], 14, sx * 0.62, 0, sz * 0.62);
    g.rbox(0, 0.17, 0, 1.2, 0.035, 0.07, 0.012); g.rbox(0, 0.17, 0, 0.07, 0.035, 1.2, 0.012);
  });
  // the model's mounting board: turned to match the model
  g.within(MODEL.Minv, () => {
    g.mat(MAT.WOOD, PAL.woodDark, 0.3); g.rbox(0, -0.62, 0, 15.9, 0.5, 17.9, 0.16, 4);
    g.mat(MAT.BRASS, PAL.brass, 0.3); g.rbox(0, -0.4, 0, 15.5, 0.08, 17.5, 0.03, 4);
  });
  // a reading corner on the table: spectacles of a model maker
  g.mat(MAT.BRASS, PAL.brass, 0.3);
  g.tube([V3(t.x + 0.58, 0.872, t.z + 0.66), V3(t.x + 0.7, 0.872, t.z + 0.45)], 0.005, 6);
  bowl(g, t.x - 0.66, 0.865, t.z + 0.64, 0.07, '#2f6fa8');
  // globe
  g.at(3.15, 0, -2.45, 0, () => {
    g.mat(MAT.WOOD, PAL.woodDark, 0.4);
    g.lathe([[0.24, 0], [0.2, 0.04], [0.05, 0.1], [0.035, 0.6], [0.06, 0.66], [0.001, 0.68]], 20);
    g.mat(MAT.CANVAS, '#d8c9a0', 0.4, 6.1); g.ellipsoid(0, 0.98, 0, 0.27, 0.27, 0.27, 32, 22);
    g.mat(MAT.BRASS, PAL.brass, 0.3);
    const ring = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; ring.push(V3(Math.cos(a) * 0.3, 0.98 + Math.sin(a) * 0.3, 0)); }
    g.tube(ring, 0.011, 8, false);
  });
  // pedestal for the sculpture
  g.at(SCULPT.centre.x, 0, SCULPT.centre.z, 0, () => {
    g.mat(MAT.MARBLE, '#ddd0b6', 0.25);
    g.lathe([[0.001, 0], [0.27, 0], [0.27, 0.06], [0.2, 0.1], [0.13, 0.2], [0.115, 0.95], [0.15, 1.03], [0.2, 1.07], [0.2, 1.12], [0.001, 1.13]], 32);
    g.mat(MAT.BRASS, PAL.brass, 0.3);
    g.lathe([[0.2, 1.12], [0.17, 1.14], [0.05, 1.145], [0.014, 1.17], [0.012, 1.28], [0.001, 1.29]], 24);
  });
  lantern(cell, g, -1.0, 3.45, 1.25, 1.1, 0.42, 0.55);
  lantern(cell, g, 2.5, 3.4, -1.7, 0.9, 0.3, 0.6);
  garden.fern(g, -1.95, 0, -2.85, 1.2, '#2f6fa8');
  garden.fern(g, 1.95, 0, -2.88, 1.0);
  pot(g, -3.65, 0, 0.75, 0.3, 0.44, PAL.terraDeep);
  garden.lemonTree(g, -3.65, 0.38, 0.75, 0.55, 900, 12);
  garden.geranium(g, -hw + 0.08, 0.995, -1.5, 0.55, '#d92b2b');
  for (let i = 0; i < 3; i++) garden.trail(g, V3(hw - 0.38, 3.5, -1.0 + i * 0.16), 0.7 + i * 0.25, 46);

  cell.finish();
  // the sculpture: baked with its true shape, re-aimed at draw time
  const sculpt = penrose(cell);
  cell.warped(sculpt.g);
  garden.build(0.004);

  const drone = makeDrone(cell);
  drone.scale.setScalar(1.25);
  cell.drone = drone;
  const discs = drone.userData.discs;
  drone.userData.discs = null;                 // (clone() copies userData, which cannot hold meshes)
  const rotors = drone.userData.rotors;
  drone.userData.rotors = null;
  cell.droneAhead = drone.clone();
  drone.userData.rotors = rotors;
  cell.droneAhead.visible = false;
  cell.solid.add(cell.droneAhead);
  cell.blurs = [discs, discs.clone()];
  for (const b of cell.blurs) { b.visible = false; cell.fx.add(b); }

  // the model on the table is the courtyard itself, seen through a shrinking transform
  const standIn = modelStandIn(cell);
  cell.minis.push({ cell: cells.patio, M: MODEL.M, Minv: MODEL.Minv, box: MODEL.box, holder: standIn });
  cell.proxies.push({ box: [MODEL.table.x - 0.42, 0.94, MODEL.table.z - 0.45, MODEL.table.x + 0.42, 1.12, MODEL.table.z + 0.45], color: '#cdbb9a' });
  return cell;
}

// ---------------------------------------------------------------- the Vigil Gate and curtain walls
const WALL_H = 13;

// dynamic chain whose ends can move
class LiveChain {
  constructor(W, count, size) {
    const g = mergeParts([{ g: linkGeo(), layer: L.IRON, keepMat: true }]);
    prepareGeometry(g, {});
    this.mesh = new THREE.InstancedMesh(g, surfaceMaterial(), count);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(0.75), 3);
    this.mesh.frustumCulled = false;
    W.scene.add(this.mesh);
    W.register(this.mesh, { maxCascade: 1 });
    this.size = size; this.count = count;
  }
  set(a, b, sag = 0) {
    const ms = chainMatrices(a, b, this.size, sag);
    const n = Math.min(ms.length, this.count);
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, ms[i]);
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

function leverStand(W, id, x, y, z, yaw, o) {
  const f = new Frame(x, y, z, yaw);
  W.add(chamferBox(0.9, 0.26, 0.9, 0.07), f.mat(0, 0.13, 0), { layer: L.DRESSED });
  W.add(chamferBox(0.56, 0.62, 0.5, 0.06), f.mat(0, 0.56, 0), { layer: L.BLOCKS });
  W.add(box(0.14, 0.3, 0.62, 0.03), f.mat(-0.2, 0.98, 0), { layer: L.IRON });
  W.add(box(0.14, 0.3, 0.62, 0.03), f.mat(0.2, 0.98, 0), { layer: L.IRON });
  W.add(new THREE.TorusGeometry(0.34, 0.03, 5, 20, PI), f.mat(0.28, 0.96, 0, PI / 2), { layer: L.IRON, detail: 1 });
  W.fbox(f, 0, 0.6, 0, 0.45, 0.6, 0.45, 'stone');
  const pivot = new THREE.Group();
  const holder = new THREE.Group();
  holder.position.copy(f.pt(0, 0.98, 0)); holder.rotation.y = yaw;
  holder.add(pivot); W.scene.add(holder);
  const mesh = movingMesh(W, [
    { g: lathe([[0.05, -0.1], [0.042, 1.2]], 8), layer: L.IRON },
    { g: lathe([[0.062, 0], [0.056, 0.3]], 8), m: M(0, 1.12, 0), layer: L.WOOD },
    { g: new THREE.SphereGeometry(0.085, 10, 8), m: M(0, 1.46, 0), layer: L.GOLD },
    { g: cylinder(0.09, 0.4, 10), m: M(-0.2, 0, 0, 0, 0, -PI / 2), layer: L.IRON },
  ], pivot);
  const apply = (v) => { pivot.rotation.x = lerp(-0.62, 0.62, v); holder.updateMatrixWorld(true); };
  return { mesh, apply, pos: f.pt(0, 1.3, 0) };
}

function buildGatehouse(W) {
  const rng = new RNG(31337);
  const mech = W.mech;
  const front = new Frame(0, 0, 117.2, 0);
  const back = new Frame(0, 0, 96.8, PI); // +Z faces north into the ward
  // ----- front curtain between the drum towers
  const arch = { x: 0, y: 0, w: 7.6, jamb: 6.2, rise: 4.8 };
  wallSeg(W, front, {
    w: 13.4, h: 24, t: 1.6, collH: 24, layer: L.BLOCKS,
    openings: [arch, { x: -3.7, y: 16.4, w: 1.15, jamb: 2.0, rise: 1.0 }, { x: 3.7, y: 16.4, w: 1.15, jamb: 2.0, rise: 1.0 }],
  });
  for (let i = 0; i < 4; i++) archMold(W, front, { x: 0, y: 0, w: 7.75 + i * 0.62, jamb: 6.2, rise: 4.8 + i * 0.32, z: 0.8 + (3 - i) * 0.05 - 0.1 + i * 0.07, width: 0.3, proj: 0.2 + i * 0.04 });
  for (const s of [-1, 1]) {
    windowUnit(W, front, { x: s * 3.7, y: 16.4, w: 1.15, jamb: 2.0, rise: 1.0, t: 1.6, lights: 1, glass: 'plain', broken: 0.5, seed: 3 + s });
    // chain ports
    W.add(box(0.62, 0.86, 0.3, 0.05), front.mat(s * 3.45, 13.3, 0.78), { layer: L.IRON, tint: [0.03, 0.03, 0.03] });
    W.add(new THREE.TorusGeometry(0.46, 0.09, 6, 18), front.mat(s * 3.45, 13.3, 0.9), { layer: L.IRON });
    for (const y of [14.9, 20.4]) arrowSlit(W, front.at(s * 5.3, y, 0.8), { tall: 1.7 });
  }
  // the warden of the gate in a canopied niche
  W.add(box(2.2, 3.7, 0.22, 0.03), front.mat(0, 16.9, 0.74), { layer: L.IRON, tint: [0.02, 0.02, 0.02] });
  archMold(W, front, { x: 0, y: 15.1, w: 2.2, jamb: 2.4, rise: 1.8, z: 0.88, width: 0.34, proj: 0.42 });
  W.add(chamferBox(2.8, 0.34, 0.9, 0.1), front.mat(0, 14.95, 1.1), { layer: L.DRESSED });
  for (let i = 0; i < 3; i++) W.inst('corbel', corbelGeo(), front.mat(-0.9 + i * 0.9, 14.8, 0.72, 0, 0, 0, 0.4, 1.1, 0.8), { detail: 0 });
  placeStatue(W, 'knight0', front.mat(0, 15.1, 1.04, 0, 0, 0, 1.0), { lodDist: 45 });
  for (const s of [-1, 1]) pinnacle(W, front.at(s * 1.75, 15.2, 1.0), { s: 0.42, h: 5.3, rng });
  stringCourse(W, front.pt(-6.7, 12.35, 0.8), front.pt(6.7, 12.35, 0.8), V3(0, 0, 1), { size: 0.42 });
  machicolation(W, V3(-6.4, 21.8, 117.95), V3(6.4, 21.8, 117.95), V3(0, 0, 1), { rng, proj: 1.0 });
  for (const s of [-1, 1]) banner(W, new Frame(s * 5.35, 11.4, 118.35, 0), { w: 1.5, h: 6.6, design: s > 0 ? 0 : 3, amp: 0.28 });
  // ----- rear face, toward the ward
  wallSeg(W, back, { w: 13.4, h: 24, t: 1.6, layer: L.BLOCKS, openings: [{ x: 0, y: 0, w: 7.2, jamb: 5.6, rise: 4.4 }, { x: -3.8, y: 14.5, w: 1.6, jamb: 2.8, rise: 1.5 }, { x: 0, y: 15.0, w: 2.0, jamb: 3.2, rise: 1.9 }, { x: 3.8, y: 14.5, w: 1.6, jamb: 2.8, rise: 1.5 }] });
  for (let i = 0; i < 3; i++) archMold(W, back, { x: 0, y: 0, w: 7.35 + i * 0.62, jamb: 5.6, rise: 4.4 + i * 0.32, z: 0.82 + i * 0.06, width: 0.3, proj: 0.22 });
  for (const [x, y, w, jamb, rise] of [[-3.8, 14.5, 1.6, 2.8, 1.5], [0, 15.0, 2.0, 3.2, 1.9], [3.8, 14.5, 1.6, 2.8, 1.5]]) windowUnit(W, back, { x, y, w, jamb, rise, t: 1.6, glass: 'plain', broken: 0.35, seed: Math.floor(x + 9) });
  stringCourse(W, back.pt(-6.7, 12.1, 0.8), back.pt(6.7, 12.1, 0.8), V3(0, 0, -1), { size: 0.4 });
  crenels(W, V3(-6.7, 24, 96.6), V3(6.7, 24, 96.6), { out: V3(0, 0, -1), rng });
  for (const s of [-1, 1]) {
    // bartizans on the rear corners
    const bx = s * 6.7, bz = 96.6;
    W.add(lathe([[0.1, 0], [0.5, 0.8], [1.0, 1.4], [1.35, 2.2], [1.45, 2.4]], 12), M(bx, 18.6, bz), { layer: L.DRESSED });
    roundTower(W, new Frame(bx, 21, bz, 0), { r: 1.35, h: 6.4, roofH: 4.6, sides: 14, machic: false, baseSkirt: false, windows: false, slits: [3.6], lit: 0.4, collide: false, below: 0 });
  }
  // roof of the gate block
  W.add(box(13.4, 0.5, 20, 0.05), M(0, 23.75, 107), { layer: L.FLAG });
  gableRoof(W, new Frame(0, 24.2, 107, 0), { w: 8.4, d: 14.5, rise: 6.4, damage: 0.35, rng });
  for (const s of [-1, 1]) gableWall(W, new Frame(0, 24.2, 107 + s * 7.25, s > 0 ? 0 : PI), { w: 8.4, h: 6.5, t: 0.6, crockets: true });
  W.box(0, 23.75, 107, 6.7, 0.25, 10, 0, 'stone');
  // ----- the passage
  const sideW = (s, openings) => {
    const f = new Frame(s * 4.75, 0, 107, -s * PI / 2);
    wallSeg(W, f, { w: 19, h: 11.8, t: 1.5, openings, layer: L.ASHLAR });
    return f;
  };
  const wf = sideW(-1, [{ x: 7.6, y: 0, w: 1.7, jamb: 2.1, rise: 1.0 }]);
  const ef = sideW(1, []);
  archMold(W, wf, { x: 7.6, y: 0, w: 1.75, jamb: 2.1, rise: 1.0, z: 0.76, width: 0.24, proj: 0.16 });
  paving(W, [[0, 95], [0, 118]], 8.2, { layer: L.FLAG, y: 0.014, ragged: 0.05 });
  W.add(box(8.4, 0.5, 22, 0.02), M(0, -0.29, 107), { layer: L.FLAG });
  // pointed barrel vault with transverse ribs and murder holes
  {
    const prof = archPts(8.0, 4.4, 20);
    const T = new Tris();
    for (let k = 0; k < prof.length - 1; k++) {
      const a = prof[k], b = prof[k + 1];
      T.quad(V3(a.x, 6.4 + a.y, 97.4), V3(b.x, 6.4 + b.y, 97.4), V3(b.x, 6.4 + b.y, 116.6), V3(a.x, 6.4 + a.y, 116.6), V3(-(a.x + b.x), -6, 0));
    }
    W.add(T.geo(), IDENT, { layer: L.ASHLAR, tint: [0.8, 0.8, 0.8] });
    for (let z = 98.2; z < 116.5; z += 3.5) {
      W.add(sweep(rectProfile(0.34, 0.5, -0.3, -0.25), prof.map((p) => V3(p.x, 6.4 + p.y, 0)), { up: V3(0, 0, 1) }), M(0, 0, z), { layer: L.DRESSED });
      for (const s of [-1, 1]) { W.inst('corbel', corbelGeo(), M(s * 3.98, 6.35, z, -s * PI / 2, 0, 0, 0.6, 1.0, 0.45), { detail: 1 }); W.add(chamferBox(0.34, 6.2, 0.62, 0.08), M(s * 3.88, 3.1, z), { layer: L.DRESSED }); }
    }
    for (let z = 100; z < 116; z += 3.5) for (const x of [-1.5, 1.5]) W.add(new THREE.CircleGeometry(0.28, 12), M(x, 10.25, z, 0, PI / 2), { layer: L.IRON, tint: [0.02, 0.02, 0.02], detail: 1, cast: false });
  }
  W.interior(0, 5.5, 107, 4.1, 5.6, 10.4, 0, { sky: 0.3, haze: 0.004, warm: 0.6, feather: 2.2, name: 'gate', reverb: 'passage' });
  for (const s of [-1, 1]) for (const z of [101.6, 110.4]) torch(W, new Frame(s * 3.7, 2.7, z, -s * PI / 2), { intensity: 15, radius: 11, lit: !(s > 0 && z > 105), tag: s > 0 && z > 105 ? 'gate-torch' : null });
  // ----- the guard room behind the west wall
  {
    wallSeg(W, new Frame(-9.4, 0, 99.4, PI / 2), { w: 4.8, h: 5, t: 0.7 });
    wallSeg(W, new Frame(-7.4, 0, 97.0, 0), { w: 4.2, h: 5, t: 0.7 });
    wallSeg(W, new Frame(-7.4, 0, 101.9, 0), { w: 4.2, h: 5, t: 0.7 });
    W.add(box(4.8, 0.4, 5.6, 0.04), M(-7.4, 5.0, 99.4), { layer: L.WOOD });
    W.add(box(4.0, 0.2, 4.6, 0.03), M(-7.4, -0.08, 99.4), { layer: L.FLAG });
    for (let x = -9.0; x < -5.5; x += 0.9) W.add(box(0.2, 0.24, 4.6, 0.03), M(x, 4.68, 99.4), { layer: L.WOOD, detail: 1 });
    W.interior(-7.4, 2.5, 99.4, 2.1, 2.5, 2.3, 0, { sky: 0.04, haze: 0.003, warm: 0.9, name: 'guard', reverb: 'small' });
    W.add(box(1.9, 0.1, 0.95, 0.025), M(-8.1, 0.95, 99.0, 0.12), { layer: L.WOOD });
    for (const [dx, dz] of [[-0.8, -0.35], [0.8, -0.35], [-0.8, 0.35], [0.8, 0.35]]) W.add(box(0.1, 0.92, 0.1, 0.02), M(-8.1 + dx, 0.47, 99.0 + dz), { layer: L.WOOD });
    W.box(-8.1, 0.5, 99.0, 0.98, 0.5, 0.5, 0.12, 'wood');
    candleCluster(W, -8.35, 1.0, 99.0, { count: 5, radius: 0.14, intensity: 3.6, lightRadius: 6 });
    skeleton(W, -8.1, 0.0, 100.55, PI, 2, true);
    barrel(W, -9.0, 0, 97.7, { collide: true }); crate(W, -9.0, 0, 101.2);
    for (let i = 0; i < 5; i++) W.inst('spear', spearGeo(), M(-6.4 - i * 0.28, 0, 97.5, 0, -0.12, 0), { detail: 2, color: [1, 1, 1] });
    for (let i = 0; i < 3; i++) W.inst('hshield', heaterShieldGeo(), M(-9.0, 1.8, 98.4 + i * 0.9, PI / 2, PI / 2, 0), { detail: 2, color: [1, 0.9, 0.85] });
    makeDoor(W, 'guard-door', { leaves: [{ x: -4.35, z: 100.25, yaw: PI / 2, w: 1.7, h: 3.1, rise: 1.0, span: 1.7, open: 1.75 }], label: 'the guardroom door', center: V3(-4.2, 1.4, 99.4) });
  }
  // ----- the great doors at the inner arch
  makeDoor(W, 'gate-doors', {
    open: true, duration: 3.2, label: 'the great gate', radius: 4.2, sound: 'bigdoor', tone: 0.55, center: V3(0, 1.5, 97.9),
    leaves: [
      { x: -3.62, z: 98.0, yaw: 0, w: 3.6, h: 9.9, rise: 4.3, span: 7.2, open: PI * 0.47 },
      { x: 3.62, z: 98.0, yaw: PI, w: 3.6, h: 9.9, rise: 4.3, span: 7.2, open: -PI * 0.47 },
    ],
  });
  // ----- drum towers
  for (const s of [-1, 1]) {
    roundTower(W, new Frame(s * 13.4, 0, 110.4, 0), { r: 8.3, h: 31, roofH: 18.5, sides: 32, damage: s > 0 ? 0.08 : 0.42, lit: 0.22, rng, below: 26, slits: [4.4, 9.5, 17, 24.5] });
    machicolation(W, V3(s * 6.4, 28.7, 118.0), V3(s * 7.4, 28.7, 118.2), V3(0, 0, 1), { rng, crenel: { mw: 0.7 } });
  }
  buildDrawbridge(W, rng);
  buildPortcullis(W, rng);
  buildLastStand(W, rng);
}

function buildDrawbridge(W, rng) {
  const hinge = V3(0, -0.02, 118.15);
  const group = new THREE.Group();
  group.position.copy(hinge);
  W.scene.add(group);
  const parts = [];
  for (let i = 0; i < 29; i++) parts.push({ g: box(7.05, 0.2, 0.385, 0.03), m: M(rng.jitter(0.03), -0.12 + rng.jitter(0.01), 0.22 + i * 0.404, rng.jitter(0.004)), layer: L.WOOD, tint: tintRand(rng, 0.68, 0.22) });
  for (const x of [-3.45, -1.2, 1.2, 3.45]) {
    parts.push({ g: box(0.26, 0.3, 11.9, 0.04), m: M(x, -0.32, 5.96), layer: L.WOOD, tint: [0.42, 0.34, 0.28] });
    parts.push({ g: box(0.2, 0.045, 11.8, 0.012), m: M(x * 0.985, 0.0, 5.95), layer: L.IRON });
    for (let z = 0.4; z < 11.8; z += 0.62) parts.push({ g: new THREE.SphereGeometry(0.045, 6, 4), m: M(x * 0.985, 0.025, z), layer: L.IRON });
  }
  for (const z of [0.18, 11.82]) parts.push({ g: box(7.3, 0.34, 0.26, 0.05), m: M(0, -0.2, z), layer: L.IRON });
  for (let x = -3.2; x <= 3.21; x += 0.64) parts.push({ g: new THREE.ConeGeometry(0.075, 0.42, 5), m: M(x, -0.14, 12.12, 0, PI / 2), layer: L.IRON });
  for (const s of [-1, 1]) parts.push({ g: new THREE.TorusGeometry(0.2, 0.055, 6, 14), m: M(s * 3.4, 0.08, 11.35, PI / 2), layer: L.IRON });
  const mesh = movingMesh(W, parts, group);
  const chains = [new LiveChain(W, 110, 0.24), new LiveChain(W, 110, 0.24)];
  const floor = W.box(0, -0.24, 124.05, 3.6, 0.26, 6.1, 0, 'wood', { dynamic: true });
  const wall = W.box(0, 6, 118.75, 3.9, 6, 0.42, 0, 'wood', { dynamic: true });
  const lever = leverStand(W, 'drawbridge-lever', 5.35, 0, 131.6, 0, {});
  const lever2 = leverStand(W, 'drawbridge-lever-inner', 3.35, 0, 99.4, -PI / 2, {});
  const apply = (v) => {
    const ang = -(1 - v) * 84.5 * DEG;
    group.rotation.x = ang;
    group.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      const tip = V3(s * 3.4, 0.14, 11.35).applyMatrix4(group.matrixWorld);
      chains[i].set(tip, V3(s * 3.45, 13.3, 118.0), v * 0.04);
    }
    floor.on = v > 0.985;
    wall.on = v < 0.78;
    lever.apply(v); lever2.apply(v);
  };
  const mech = W.mech.add('drawbridge', { value: 0, duration: 7.5, apply, sound: 'drawbridge', pos: V3(0, 3, 119) });
  for (const [id, lv] of [['drawbridge-lever', lever], ['drawbridge-lever-inner', lever2]]) {
    interactable(W, { id, pos: lv.pos, radius: 3.0, meshes: [lv.mesh], prompt: () => (mech.target > 0.5 ? 'Pull the lever — raise the drawbridge' : 'Pull the lever — lower the drawbridge'), use: () => mech.toggle() });
  }
  // stone teeth guard the lip of the pit on either side of the bridge
  for (const s of [-1, 1]) {
    for (let x = 4.2; x <= 6.6; x += 1.15) {
      W.add(chamferBox(0.8, 1.1, 0.7, 0.12, 0.04, rng), M(s * x, 0.55, 130.45), { layer: L.BLOCKS });
      W.add(prism(4, 0.5, 0.06, 0.45), M(s * x, 1.1, 130.45, PI / 4), { layer: L.DRESSED });
    }
    W.box(s * 5.45, 0.8, 130.45, 1.65, 0.8, 0.38, 0, 'stone');
    // jambs flanking the raised bridge
    W.add(chamferBox(1.6, 13.5, 1.1, 0.16), M(s * 5.35, 5.6, 118.55), { layer: L.BLOCKS });
    pinnacle(W, new Frame(s * 5.35, 12.35, 118.55, 0), { s: 0.8, h: 3.3, rng });
    W.box(s * 5.35, 5.6, 118.55, 0.8, 6.8, 0.56, 0, 'stone');
    lanternPost(W, s * 6.4, 0, 133.8, s > 0 ? -PI / 2 : PI / 2, { intensity: 16, radius: 13 });
    torch(W, new Frame(s * 5.35, 3.5, 119.12, 0), { intensity: 20, radius: 13, shadow: false });
    torch(W, new Frame(s * 5.35, 8.2, 119.12, 0), { intensity: 12, radius: 12, shadow: false });
  }
  brazier(W, -5.2, 0, 132.6, { intensity: 30 });
}

function buildPortcullis(W, rng) {
  const group = new THREE.Group();
  group.position.set(0, 0, 113.6);
  W.scene.add(group);
  const parts = [];
  for (let i = 0; i <= 12; i++) {
    const x = -3.75 + i * 0.625;
    const top = 6.2 + Math.max(0, 4.8 * (1 - Math.pow(Math.abs(x) / 3.95, 1.8))) + 0.5;
    parts.push({ g: box(0.16, top - 0.3, 0.16, 0.025), m: M(x, (top - 0.3) / 2 + 0.3, 0), layer: L.IRON });
    parts.push({ g: new THREE.ConeGeometry(0.11, 0.42, 4), m: M(x, 0.1, 0, PI / 4, PI), layer: L.IRON });
  }
  for (let y = 0.7; y < 11.2; y += 0.68) {
    const half = y < 6.2 ? 3.85 : 3.95 * Math.pow(Math.max(0, 1 - (y - 6.7) / 4.8), 1 / 1.8);
    if (half < 0.3) break;
    parts.push({ g: box(half * 2, 0.13, 0.2, 0.025), m: M(0, y, 0), layer: y % 2 < 1 ? L.IRON : L.WOOD, tint: [0.7, 0.6, 0.52] });
    for (let i = 0; i <= 12; i++) { const x = -3.75 + i * 0.625; if (Math.abs(x) < half) parts.push({ g: new THREE.SphereGeometry(0.05, 6, 4), m: M(x, y, 0.11), layer: L.IRON }); }
  }
  const mesh = movingMesh(W, parts, group);
  // guide channels
  for (const s of [-1, 1]) for (const dz of [-0.32, 0.32]) W.add(box(0.34, 9.6, 0.2, 0.04), M(s * 3.95, 4.8, 113.6 + dz), { layer: L.DRESSED });
  const col = W.box(0, 5.6, 113.6, 4.0, 5.6, 0.2, 0, 'stone', { dynamic: true });
  // the winch: a drum, ratchet and spoked capstan against the east wall
  const drumHolder = new THREE.Group();
  drumHolder.position.set(3.25, 1.35, 115.7);
  W.scene.add(drumHolder);
  const drum = new THREE.Group();
  drumHolder.add(drum);
  const wparts = [
    { g: lathe([[0, -0.62], [0.3, -0.62], [0.3, -0.54], [0.2, -0.5], [0.2, 0.5], [0.3, 0.54], [0.3, 0.62], [0, 0.62]], 14), m: M(0, 0, 0, 0, PI / 2), layer: L.WOOD },
    { g: cylinder(0.055, 1.9, 8), m: M(0, 0, -0.95, 0, PI / 2), layer: L.IRON },
    { g: new THREE.TorusGeometry(0.62, 0.05, 6, 26), m: M(0, 0, -0.84), layer: L.IRON },
  ];
  for (let i = 0; i < 8; i++) {
    wparts.push({ g: box(0.07, 0.86, 0.07, 0.02), m: sub(M(0, 0, -0.84, 0, 0, (i / 8) * TAU), 0, 0.45, 0), layer: L.WOOD });
    wparts.push({ g: box(0.09, 0.22, 0.12, 0.02), m: sub(M(0, 0, 0.74, 0, 0, (i / 8) * TAU), 0, 0.34, 0), layer: L.IRON });
  }
  for (let i = -4; i <= 4; i++) wparts.push({ g: new THREE.TorusGeometry(0.215, 0.028, 5, 18), m: M(0, 0, i * 0.065), layer: L.PLASTER, tint: [0.24, 0.18, 0.1] });
  const wmesh = movingMesh(W, wparts, drum);
  for (const dz of [-0.72, 0.62]) {
    W.add(box(0.18, 1.55, 0.18, 0.03), M(3.25, 0.74, 115.7 + dz, 0, 0, 0.22), { layer: L.WOOD });
    W.add(box(0.18, 1.55, 0.18, 0.03), M(3.25, 0.74, 115.7 + dz, 0, 0, -0.22), { layer: L.WOOD });
  }
  W.box(3.4, 0.9, 115.7, 0.55, 0.9, 0.95, 0, 'wood');
  chainRun(W, V3(3.25, 1.55, 115.7), V3(3.55, 8.4, 113.9), { size: 0.2, detail: 1 });
  const apply = (v) => {
    group.position.y = v * 8.75;
    group.updateMatrixWorld(true);
    drum.rotation.z = v * TAU * 3.5;
    drumHolder.updateMatrixWorld(true);
    col.y0 = v * 8.75; col.y1 = col.y0 + 11.2;
  };
  const mech = W.mech.add('portcullis', { value: 0, duration: 6.5, apply, sound: 'portcullis', pos: V3(0, 4, 113.6) });
  interactable(W, { id: 'winch', pos: V3(3.0, 1.35, 115.4), radius: 3.0, meshes: [wmesh], prompt: () => (mech.target > 0.5 ? 'Work the winch — drop the portcullis' : 'Work the winch — raise the portcullis'), use: () => mech.toggle() });
}

// the last stand, just inside the gate: told by where everyone fell
function buildLastStand(W, rng) {
  // barricade of carts, beams and sharpened stakes with one gap forced through
  cart(W, -4.6, 0, 88.6, PI / 2 + 0.25, { tipped: true, broken: true });
  cart(W, 4.9, 0, 88.1, PI / 2 - 0.18, { tipped: true });
  barrel(W, -2.5, 0, 88.9); barrel(W, -1.9, 0, 88.1, { tip: true }); crate(W, 2.6, 0, 88.6); crate(W, 2.9, 0.82, 88.8, { collide: false }); crate(W, 7.2, 0, 88.9);
  for (let i = 0; i < 34; i++) {
    const x = rng.range(-9.5, 9.5);
    if (Math.abs(x - 0.4) < 1.5) continue;
    const base = V3(x, -0.1, 89.4 + rng.jitter(0.5));
    const tip = base.clone().add(V3(rng.jitter(0.5), rng.range(0.9, 1.7), rng.range(0.9, 1.6)));
    W.add(tube([base, tip.clone().lerp(base, 0.18), tip], [0.09, 0.075, 0.008], 6), IDENT, { layer: L.WOOD, tint: tintRand(rng, 0.55, 0.2), group: 'laststand', detail: 1 });
    if (i % 3 === 0) W.add(box(2.2, 0.16, 0.16, 0.03), M(x, rng.range(0.35, 0.9), 89.35, rng.jitter(0.3), 0, rng.jitter(0.22)), { layer: L.WOOD, group: 'laststand', detail: 1 });
  }
  W.box(-5.1, 0.7, 89.2, 4.2, 0.7, 0.5, 0, 'wood');
  W.box(5.9, 0.7, 89.2, 3.9, 0.7, 0.5, 0, 'wood');
  // defenders where they held the line, facing the gate
  for (const [x, z, yaw, pose] of [[-6.4, 86.9, 0.15, 2], [-3.1, 87.1, -0.3, 2], [2.9, 86.6, 0.22, 2], [6.3, 86.2, 2.9, 1], [-1.9, 84.2, 4.0, 0], [4.1, 83.6, 1.1, 0], [-5.2, 83.0, 5.2, 1]]) skeleton(W, x, 0.02, z, yaw, pose, true);
  // those who came through the gate
  for (const [x, z, yaw, pose] of [[0.6, 90.9, 3.0, 1], [-1.7, 92.4, 2.5, 0], [1.9, 94.1, 3.5, 1], [-0.4, 95.6, 0.4, 0], [3.2, 91.4, 4.4, 0], [-3.4, 93.8, 1.9, 1], [0.8, 87.8, 3.3, 1], [-0.6, 104.2, 2.8, 0], [1.8, 108.7, 3.9, 1], [-2.3, 111.2, 0.9, 0]]) skeleton(W, x, 0.02, z, yaw, pose, true, { scale: 1.02 });
  weaponsScatter(W, 0, 0, 91.8, 7.5, 3.4, { spears: 12, shields: 12, swords: 8, arrows: 70, helmets: 6, arrowYaw: 0, rng });
  weaponsScatter(W, 0, 0, 84.5, 8, 3.2, { spears: 8, shields: 6, swords: 5, arrows: 46, helmets: 4, arrowYaw: PI, rng });
  weaponsScatter(W, 0, 0, 106, 3.0, 8, { spears: 4, shields: 5, swords: 3, arrows: 20, helmets: 3, arrowYaw: 0, rng });
  // arrows standing in the barricade timbers
  for (let i = 0; i < 40; i++) W.inst('arrow', arrowGeo(), M(rng.range(-8, 8), rng.range(0.4, 1.5), 89.9, rng.jitter(0.3), PI / 2 + rng.range(-0.35, 0.1), rng.jitter(0.25)), { detail: 2, cast: false, color: [1, 1, 1] });
  // their captain, kneeling still against his planted greatsword, and the fallen standard
  placeStatue(W, 'slumped', M(0.9, 0.0, 85.1, 0.25, 0, 0, 1.12), { layer: L.IRON, far: false });
  pedestalStone(W, 0.9, 85.0, rng);
  W.inst('sword', swordGeo(), M(2.05, 1.38, 85.7, 0.4, PI, 0.08, 1.45), { detail: 1, color: [1, 1, 1] });
  W.add(tube([V3(-4.9, 0.14, 84.6), V3(-0.8, 0.2, 83.1)], 0.075, 7), IDENT, { layer: L.WOOD, detail: 1 });
  banner(W, new Frame(-3.3, 0.14, 83.9, 0.35), { w: 2.0, h: 0.12, design: 0, amp: 0.02 });
  {
    const g = new THREE.PlaneGeometry(2.6, 1.9, 16, 12);
    const p = g.attributes.position, uv = g.attributes.uv;
    const cl = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setXYZ(i, x, 0.05 + Math.abs(vnoise3(x * 2.1, y * 2.4, 0.2)) * 0.12, y); cl[i * 4] = 0; cl[i * 4 + 3] = 0; uv.setXY(i, uv.getX(i), 0.28 + uv.getY(i) * 0.72); }
    g.computeVertexNormals();
    W.add(g, M(-2.9, 0.02, 84.9, 0.55), { material: W.clothMat, extra: { aCloth: { size: 4, perVertex: cl } }, group: 'cloth', detail: 1 });
  }
  brazier(W, -8.6, 0, 91.0, { intensity: 24, lit: true, power: 0.55 });
  rubblePile(W, 8.4, 0, 93.4, 2.6, 52, { rng, size: 0.7, collide: true });
}
function pedestalStone(W, x, z, rng) {
  W.add(chamferBox(1.1, 0.55, 0.55, 0.1, 0.04, rng), M(x - 0.03, 0.24, z - 0.42, 0.25), { layer: L.BLOCKS });
  W.box(x, 0.4, z - 0.2, 0.7, 0.4, 0.55, 0.25, 'stone');
}

// ------------------------------------------------------------ curtain walls
const WALL_NODES = [
  // [x, z, tower radius, tower height, roof height, damage]
  [-21.0, 110.4, 0, 0, 0, 0],     // west drum
  [-52, 101, 6.2, 25, 14, 0.1],
  [-93, 71.5, 5.6, 22, 12, 0.55],
  [-131, 3, 6.4, 27, 15, 0.05],
  [-149, -86, 5.8, 20, 0, 0.9],
  [-124, -170, 6.8, 30, 17, 0.15],
  [-61, -211, 6.0, 24, 13, 0.4],
  [-24, -218, 0, 0, 0, 0],        // the spire's own crag closes the north
];
const WALL_NODES_E = [
  [21.0, 110.4, 0, 0, 0, 0],
  [52, 101, 6.2, 27, 15.5, 0.3],
  [92, 83, 5.4, 21, 0, 0.8],
  [123, 33, 6.4, 28, 15, 0.1],
  [131, -52, 6.0, 24, 13.5, 0.35],
  [118.5, -132, 6.6, 31, 18, 0.05],
  [84, -193, 5.6, 22, 12, 0.6],
  [40, -214, 0, 0, 0, 0],
];

function curtainSegment(W, a, b, outward, rng, o = {}) {
  const { f, len } = frameAlong(a.x, a.z, b.x, b.z, 0);
  const sign = f.dir(0, 0, 1).dot(outward) > 0 ? 1 : -1;
  const t = 3.2;
  W.add(chamferBox(len, WALL_H, t, 0.08), f.mat(0, WALL_H / 2 - 0.0, 0), { layer: L.ASHLAR });
  W.add(taperBlock(len, 0.2, len, 1.7, 4.2), f.mat(0, 0, sign * (t / 2 + 0.05)), { layer: L.BLOCKS });
  W.add(box(len, 0.2, t - 0.1, 0.03), f.mat(0, WALL_H - 0.04, 0), { layer: L.FLAG });
  W.fbox(f, 0, WALL_H / 2, 0, len / 2 + 0.25, WALL_H / 2, t / 2, 'stone');
  const P = (x, y, z) => f.pt(x, y, z);
  const outN = f.dir(0, 0, sign), inN = f.dir(0, 0, -sign);
  stringCourse(W, P(-len / 2, 10.6, (sign * t) / 2), P(len / 2, 10.6, (sign * t) / 2), outN, { size: 0.36 });
  stringCourse(W, P(-len / 2, 12.55, (-sign * t) / 2), P(len / 2, 12.55, (-sign * t) / 2), inN, { size: 0.28, detail: 1 });
  crenels(W, P(-len / 2, WALL_H, sign * (t / 2 - 0.3)), P(len / 2, WALL_H, sign * (t / 2 - 0.3)), { out: outN, rng, damage: o.damage ?? 0.07, sill: 1.0 });
  // low inner kerb, with gaps where stairs arrive
  const gaps = o.innerGaps || [];
  const n = Math.floor(len / 2);
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * (len / n);
    if (gaps.some(([g0, g1]) => x > g0 && x < g1)) continue;
    if (rng.chance(0.06)) continue;
    W.add(chamferBox(len / n + 0.02, 0.72, 0.4, 0.06, 0.02, rng), f.mat(x, WALL_H + 0.36, -sign * (t / 2 - 0.22)), { layer: L.ASHLAR });
    W.fbox(f, x, WALL_H + 0.45, -sign * (t / 2 - 0.22), len / n / 2 + 0.02, 0.45, 0.2, 'stone');
  }
  corbelRow(W, P(-len / 2, WALL_H + 0.1, (sign * t) / 2), P(len / 2, WALL_H + 0.1, (sign * t) / 2), outN, { spacing: 1.35, proj: 0.4, height: 0.75, rng });
  // buttresses and slits outside
  const nb = Math.floor(len / 13);
  for (let i = 1; i <= nb; i++) {
    const x = -len / 2 + (i * len) / (nb + 1);
    buttress(W, f.at(x, 0, (sign * t) / 2 + sign * 0.6, sign > 0 ? 0 : PI), { w: 1.7, d: 2.3, h: 11.6, stages: 3, cap: i % 2 === 0, collide: false, pinH: 3.4 });
  }
  for (let x = -len / 2 + 3.5; x < len / 2 - 3; x += 5.6) {
    arrowSlit(W, f.at(x, 7.4, (sign * t) / 2, sign > 0 ? 0 : PI), { tall: 1.7, glow: rng.chance(0.04), rng });
    // blind arcade on the inner face
    archMold(W, f, { x: x + (sign > 0 ? 0 : 0), y: 0, w: 3.9, jamb: 6.2, rise: 2.7, z: -sign * (t / 2 + 0.02), width: 0.34, proj: 0.2, face: -sign, detail: 1 });
    if (rng.chance(0.4)) arrowSlit(W, f.at(x, 4.4, -sign * (t / 2), sign > 0 ? PI : 0), { tall: 1.2 });
  }
  // broken stone fallen at the foot, inside
  if (rng.chance(0.7)) { const q = P(rng.jitter(len * 0.35), 0, -sign * (t / 2 + 1.4)); rubblePile(W, q.x, 0, q.z, 1.8, 24, { rng, size: 0.5 }); }
  if (rng.chance(0.8)) { const q = f.at(rng.jitter(len * 0.3), 0, -sign * (t / 2 + 0.02), sign > 0 ? PI : 0); ivy(W, q, { w: rng.range(4, 8), h: rng.range(4, 9), vines: 7, leaves: 150, rng }); }
  W.minimap.walls.push([a.x, a.z, b.x, b.z, t]);
}

function buildWalls(W) {
  const rng = new RNG(5150);
  const centre = V3(-8, 0, -50);
  for (const nodes of [WALL_NODES, WALL_NODES_E]) {
    for (let i = 0; i < nodes.length - 1; i++) {
      const [ax, az, ar] = nodes[i], [bx, bz, br] = nodes[i + 1];
      const d = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / d, uz = (bz - az) / d;
      const trimA = ar ? ar - 0.5 : (i === 0 ? 0 : 0), trimB = br ? br - 0.5 : 0;
      // the wall runs through tower galleries: keep the walkway continuous
      const a = V3(ax + ux * trimA, 0, az + uz * trimA), b = V3(bx - ux * trimB, 0, bz - uz * trimB);
      const mid = V3().addVectors(a, b).multiplyScalar(0.5);
      let out = V3(-uz, 0, ux);
      if (out.dot(V3().subVectors(mid, centre)) < 0) out.negate();
      // the kerb opens where the wall-walk stair arrives
      const gaps = [];
      if (i === 0) { const len = a.distanceTo(b); gaps.push([-len / 2 + 21.4, -len / 2 + 25.4]); }
      curtainSegment(W, a, b, out, rng, { damage: i >= 3 ? 0.16 : 0.07, innerGaps: gaps });
      // bridge the walkway across the tower footprint
      for (const [px, pz, rr, dirx, dirz] of [[ax, az, ar, ux, uz], [bx, bz, br, -ux, -uz]]) {
        if (!rr) continue;
        W.fbox(frameAlong(px, pz, px + dirx * rr, pz + dirz * rr, 0).f, 0, WALL_H / 2, 0, rr / 2 + 0.3, WALL_H / 2, 1.5, 'stone');
      }
    }
    for (let i = 1; i < nodes.length - 1; i++) {
      const [x, z, r, h, roof, damage] = nodes[i];
      if (!r) continue;
      const prev = nodes[i - 1], next = nodes[i + 1];
      const open = [Math.atan2(prev[1] - z, prev[0] - x), Math.atan2(next[1] - z, next[0] - x)];
      roundTower(W, new Frame(x, 0, z, 0), { r, h: Math.max(h, 19.5), roofH: roof, damage, lit: 0.14, rng, below: 30, crown: damage < 0.75, machic: damage < 0.4, gallery: WALL_H, openAngles: open, slits: [5.2, 8.6, 20.5, 25].filter((s) => s < h - 1.5) });
      if (i % 2 === 1 && roof > 0) banner(W, new Frame(x + (centre.x - x) / Math.hypot(centre.x - x, centre.z - z) * (r + 0.7), h - 3, z + (centre.z - z) / Math.hypot(centre.x - x, centre.z - z) * (r + 0.7), Math.atan2(centre.x - x, centre.z - z)), { w: 2.1, h: 8, design: i % 4, amp: 0.4 });
    }
  }
  // close the joint between each drum tower and its first wall
  for (const s of [-1, 1]) {
    W.add(chamferBox(3.4, WALL_H, 3.4, 0.2), M(s * 21.0, WALL_H / 2, 110.4), { layer: L.ASHLAR });
    W.box(s * 21.0, WALL_H / 2, 110.4, 1.7, WALL_H / 2, 1.7, 0, 'stone');
  }
  // stairs up to the wall walk beside the gate
  for (const s of [-1, 1]) {
    const nodes = s < 0 ? WALL_NODES : WALL_NODES_E;
    const [ax, az] = nodes[0], [bx, bz] = nodes[1];
    const d = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / d, uz = (bz - az) / d;
    // inward normal of the first wall segment
    let nx = -uz, nz = ux;
    if (nz > 0) { nx = -nx; nz = -nz; }
    const off = 2.75;
    const p0 = V3(ax + ux * 3.2 + nx * off, 0, az + uz * 3.2 + nz * off);
    const run = 19.0;
    const yaw = Math.atan2(ux, uz);
    stairFlight(W, new Frame(p0.x, 0, p0.z, yaw), { w: 2.1, height: WALL_H, length: run, layer: L.FLAG });
    const top = V3(p0.x + ux * (run + 1.4), WALL_H, p0.z + uz * (run + 1.4));
    const land = new Frame(top.x - nx * 0.7, 0, top.z - nz * 0.7, yaw);
    W.add(box(3.6, 0.5, 3.0, 0.05), land.mat(0, WALL_H - 0.26, 0), { layer: L.FLAG });
    W.fbox(land, 0, WALL_H - 0.3, 0, 1.8, 0.3, 1.5, 'stone');
    for (let k = 0; k < 8; k++) {
      const q = V3(p0.x + ux * (k * 2.7 + 1) + nx * 1.1, 0, p0.z + uz * (k * 2.7 + 1) + nz * 1.1);
      const h = ((k * 2.7 + 1) / run) * WALL_H + 0.9;
      W.add(box(0.16, 1.15, 0.16, 0.03), M(q.x, h - 0.45, q.z, yaw), { layer: L.WOOD, detail: 1 });
    }
  }
}

// ---------------------------------------------------------------- the Great Keep and the High Spire
const KEEP = { x0: -22, x1: 38, z0: -170, z1: -114, wall: 3.0, hall: 22, top: 56 };
const LIFT = { x: -13, z: -123, top: 22, cwx: -17.45 };
const STAIR = { x: 29, z: -123, r0: 0.9, r1: 4.9 };

function keepWindows(W, f, list, t, rng, o = {}) {
  for (const w of list) {
    if (w.door) { for (const face of [1, -1]) for (let i = 0; i < 3; i++) archMold(W, f, { ...w, w: w.w + 0.1 + i * 0.56, rise: w.rise + i * 0.3, z: face * (t / 2 + 0.02 + i * 0.07), face, width: 0.3, proj: 0.2 }); continue; }
    windowUnit(W, f, { ...w, t, lights: w.w > 1.8 ? 2 : 1, glass: w.glass === undefined ? 'lancet' : w.glass, broken: w.broken ?? (rng.chance(0.28) ? 0.7 : 0.16), seed: Math.floor(w.x * 3 + w.y), mw: 0.34, proj: 0.24 });
  }
}

function buildKeep(W) {
  const rng = new RNG(7007);
  const { x0, x1, z0, z1, wall: t, hall, top } = KEEP;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, wx = x1 - x0, wz = z1 - z0;
  const hallId = W.interior(cx, hall + 15, cz, wx / 2 - t + 0.35, 15.4, wz / 2 - t + 0.35, 0, { sky: 0.08, haze: 0.0046, warm: 0.7, feather: 1.0, name: 'throne', reverb: 'hall' });
  const lowId = W.interior(cx, 10.4, cz, wx / 2 - t + 0.35, 10.8, wz / 2 - t + 0.35, 0, { sky: 0.07, haze: 0.0036, warm: 0.7, feather: 1.0, name: 'undercroft', reverb: 'hall' });
  // ----- walls with their openings. Front (south) frame faces +Z, and so on round.
  const faces = {
    s: { f: new Frame(cx, 0, z1 - t / 2, 0), w: wx },
    n: { f: new Frame(cx, 0, z0 + t / 2, PI), w: wx },
    w: { f: new Frame(x0 + t / 2, 0, cz, -PI / 2), w: wz - 2 * t },
    e: { f: new Frame(x1 - t / 2, 0, cz, PI / 2), w: wz - 2 * t },
  };
  const hallWin = (x, o = {}) => ({ x, y: hall + 4.2, w: 2.9, jamb: 9.6, rise: 2.8, ...o });
  const lowWin = (x) => ({ x, y: 8.6, w: 1.3, jamb: 4.6, rise: 1.4, glass: 'plain' });
  const upper = (x) => ({ x, y: 44.5, w: 1.6, jamb: 4.4, rise: 1.6, glass: 'plain' });
  const openings = {
    s: [{ x: 0, y: 0, w: 6.2, jamb: 5.2, rise: 4.2, door: true }, lowWin(-11), lowWin(11), lowWin(18), { x: -20, y: hall, w: 2.8, jamb: 3.6, rise: 2.2, door: true }, hallWin(-9.5), hallWin(0), hallWin(9.5), hallWin(18.5), upper(-14), upper(-5), upper(5), upper(14)],
    n: [lowWin(-16), lowWin(-6), lowWin(6), lowWin(16), { x: -12, y: hall, w: 3.0, jamb: 3.6, rise: 2.2, door: true }, hallWin(-22.5), hallWin(18), hallWin(8.5, { y: hall + 14, jamb: 3.2 }), upper(-17), upper(-6), upper(6), upper(17)],
    // west: local +x runs toward -z... the balcony door sits at world z = -133
    w: [lowWin(2), lowWin(12), { x: (-133) - cz, y: hall, w: 2.8, jamb: 3.6, rise: 2.2, door: true }, hallWin(-2.5), hallWin(6), hallWin(14.5), upper(-8), upper(3), upper(13)],
    e: [lowWin(-13), lowWin(-3), lowWin(7), hallWin(-15.5), hallWin(-5.5), hallWin(4.5), hallWin(14), upper(-13), upper(0), upper(13)],
  };
  // frame-local x for the west face: local X maps to world +Z
  openings.w[2].x = -133 - cz;
  for (const [key, face] of Object.entries(faces)) {
    const list = openings[key];
    const ground = list.filter((o) => o.y < hall - 1);
    const high = list.filter((o) => o.y >= hall - 1);
    // two storeys of masonry so doorways at hall level can reach their floor
    wallSeg(W, face.f, { w: face.w, h: hall, t, openings: ground.map((o) => ({ ...o, door: undefined })), layer: L.BLOCKS });
    wallSeg(W, face.f.at(0, hall, 0), { w: face.w, h: top - hall, t, openings: high.map((o) => ({ ...o, y: o.y - hall, door: undefined })), layer: L.ASHLAR });
    keepWindows(W, face.f, list, t, rng);
    const f = face.f, half = face.w / 2;
    // plinth, string courses, corbelled battlements
    for (const sx of key === 's' ? [-1, 1] : [0]) {
      if (key === 's') W.add(taperBlock(half - 4.2, 0.3, half - 4.2, 2.2, 6.5), f.mat(sx * (half + 4.2) / 2, 0, t / 2 + 0.1), { layer: L.BLOCKS });
      else W.add(taperBlock(face.w, 0.3, face.w, 2.2, 6.5), f.mat(0, 0, t / 2 + 0.1), { layer: L.BLOCKS });
    }
    for (const y of [20.4, 41.6]) {
      if (y < 22 && (key === 's' || key === 'w')) continue;
      stringCourse(W, f.pt(-half, y, t / 2), f.pt(half, y, t / 2), f.dir(0, 0, 1), { size: 0.55 });
    }
    machicolation(W, f.pt(-half, top - 2.2, t / 2), f.pt(half, top - 2.2, t / 2), f.dir(0, 0, 1), { rng, proj: 1.1, spacing: 1.55, crenel: { mw: 1.25, gw: 0.95, mh: 1.4 } });
    // inner face dressing
    stringCourse(W, f.pt(-half + t, hall + 2.9, -t / 2), f.pt(half - t, hall + 2.9, -t / 2), f.dir(0, 0, -1), { size: 0.35, detail: 1 });
  }
  // great door of the keep
  makeDoor(W, 'keep-doors', {
    duration: 3.4, label: 'the doors of the keep', radius: 4.4, sound: 'bigdoor', tone: 0.5, center: V3(cx, 1.5, z1 + 0.3),
    leaves: [
      { x: cx - 3.1, z: z1 - 2.2, yaw: 0, w: 3.09, h: 9.25, rise: 4.1, span: 6.2, open: PI * 0.47 },
      { x: cx + 3.1, z: z1 - 2.2, yaw: PI, w: 3.09, h: 9.25, rise: 4.1, span: 6.2, open: -PI * 0.47 },
    ],
  });
  // portal gable and its watchers
  {
    const f = new Frame(cx, 0, z1, 0);
    for (let i = 0; i < 3; i++) archMold(W, f, { x: 0, y: 0, w: 8.2 + i * 0.7, jamb: 5.2, rise: 5.2 + i * 0.45, z: 0.15 + i * 0.22, width: 0.36, proj: 0.28 });
    for (const s of [-1, 1]) {
      pedestal(W, f.at(s * 7.4, 0, 2.3), { h: 1.7, s: 1.1 });
      placeStatue(W, 'knight1', f.mat(s * 7.4, 1.7, 2.3, -s * 0.12, 0, 0, 1.45, 1.45, 1.45), { lodDist: 55 });
      brazier(W, cx + s * 5.4, 0, z1 + 4.2, { intensity: 30 });
      banner(W, new Frame(cx + s * 5.4, 19.5, z1 + 0.55, 0), { w: 2.4, h: 11.5, design: 0, amp: 0.34 });
    }
  }
  // buttresses and turrets
  for (const [key, xs] of [['s', [6.4, 14.5]], ['n', [-4.8, 13.6]], ['w', [-6.7, 10.2]], ['e', [-10.5, -0.5, 9.3]]]) {
    const { f } = faces[key];
    for (const x of xs) {
      if (key === 's') buttress(W, f.at(x, 0, t / 2), { w: 2.0, d: 2.9, h: 40, stages: 4, pinH: 7.5 });
      else buttress(W, f.at(x, 0, t / 2), { w: 2.0, d: 2.9, h: 40, stages: 4, pinH: 7.5, collide: !(key === 'w' && x > 0) });
    }
  }
  // the flyers: from tall piers out in the court to the head of the walls
  for (const s of [-1, 1]) {
    const wallX = s > 0 ? x1 : x0;
    const px = wallX + s * 10.5;
    const zs = s > 0 ? [-131.5, -141.5, -151.3] : [-149.0, -158.5];
    for (const z of zs) {
      W.add(chamferBox(3.4, 1.4, 3.0, 0.25), M(px, 0.7, z), { layer: L.BLOCKS });
      W.add(chamferBox(2.7, 34, 2.1, 0.16), M(px, 18, z), { layer: L.ASHLAR });
      for (const y of [11, 23, 35]) W.add(chamferBox(3.1, 0.5, 2.5, 0.18), M(px, y, z), { layer: L.DRESSED });
      W.box(px, 18, z, 1.4, 18, 1.1, 0, 'stone');
      pinnacle(W, new Frame(px + s * 0.55, 35.2, z, 0), { s: 1.25, h: 11.5, rng });
      pinnacle(W, new Frame(px - s * 0.8, 35.2, z, 0), { s: 0.6, h: 4.8, rng });
      flyingButtress(W, V3(px - s * 1.1, 40.5, z), V3(wallX + s * 0.15, 52.0, z), { t: 1.05, depth: 1.5, rng });
      flyingButtress(W, V3(px - s * 1.2, 27.5, z), V3(wallX + s * 0.15, 37.0, z), { t: 0.9, depth: 1.1, rng });
      placeStatue(W, 'gargoyle' + (Math.abs(Math.round(z)) % 2), M(px + s * 1.4, 31.5, z, s * PI / 2, 0, 0, 1.6), { lodDist: 40 });
    }
  }
  for (const z of [-136.4, -146.4, -156]) torch(W, new Frame(x1 + 0.05, 33.4, z, PI / 2), { intensity: 30, radius: 15, shadow: false });
  for (const z of [-146.4]) torch(W, new Frame(x1 + 0.05, 47.4, z, PI / 2), { intensity: 24, radius: 13, shadow: false });
  for (const [tx, tz, damage] of [[x1 - 0.4, z1 + 0.4, 0.06], [x1 - 0.4, z0 + 0.4, 0.5], [x0 + 0.4, z0 + 0.4, 0.1]]) {
    roundTower(W, new Frame(tx, 0, tz, 0), { r: 6.2, h: 66, roofH: 25, sides: 24, damage, lit: 0.16, rng, below: 3, slits: [8, 17, 30, 40, 49, 61] });
  }
  // the south-west turret hangs from the wall so the balcony can pass beneath it
  W.add(lathe([[0.4, 0], [1.4, 1.2], [1.8, 2.6], [3.2, 3.9], [3.5, 5.2], [4.9, 6.6], [5.2, 7.6]], 22), M(x0 + 0.6, 34.4, z1 - 0.6), { layer: L.DRESSED });
  roundTower(W, new Frame(x0 + 0.6, 42, z1 - 0.6, 0), { r: 4.9, h: 25, roofH: 21, sides: 22, damage: 0.18, lit: 0.22, rng, below: 0, baseSkirt: false, collide: false, slits: [5, 12, 19] });
  // ----- the roof
  gableRoof(W, new Frame(cx, top + 0.4, cz, 0), { w: wx - 7, d: wz - 4, rise: 19, damage: 0.4, over: 0.2, rng, slates: true });
  for (const s of [1, -1]) {
    const gf = new Frame(cx, top + 0.4, cz + s * (wz / 2 - 2.0), s > 0 ? 0 : PI);
    gableWall(W, gf, { w: wx - 6.4, h: 19.5, t: 1.0, openings: [{ type: 'circle', x: 0, y: 7.2, r: 3.1 }] });
    roseWindow(W, gf, { y: 7.2, r: 3.1, t: 1.0, broken: 0.35, seed: 120 + s, faces: [1] });
    for (const d of [-1, 1]) pinnacle(W, gf.at(d * (wx / 2 - 4), 0, 0.2), { s: 0.9, h: 8.5, rng });
  }
  W.add(box(0.5, 0.6, wz - 4, 0.1), M(cx, top + 19.7, cz), { layer: L.IRON });
  // roof walk behind the battlements
  W.add(box(wx - 1, 0.4, wz - 1, 0.04), M(cx, top - 0.45, cz), { layer: L.FLAG, group: 'keeproofslab' });

  buildKeepGroundFloor(W, rng, lowId);
  buildThroneHall(W, rng, hallId);
  buildLift(W, rng);
  buildBalcony(W, rng);
  W.minimap.buildings.push({ x: cx, z: cz, w: wx, d: wz, yaw: 0, ruin: 0, kind: 'keep' });
}

function buildKeepGroundFloor(W, rng, lowId) {
  const { x0, x1, z0, z1, wall: t, hall } = KEEP;
  const ix0 = x0 + t, ix1 = x1 - t, iz0 = z0 + t, iz1 = z1 - t;
  W.add(box(ix1 - ix0, 0.3, iz1 - iz0 + 2.4, 0.01), M((ix0 + ix1) / 2, -0.11, (iz0 + iz1) / 2 + 1.0), { layer: L.FLAG });
  // columns carrying the floor above
  const xs = [-5, 8, 21], zs = [-130, -142, -154];
  for (const x of xs) for (const z of zs) column(W, new Frame(x, 0, z, 0), { h: 14, r: 0.8, shafts: 8 });
  const ex = [ix0, ...xs, ix1], ez = [iz0, -154, -142, -130, iz1];
  for (let i = 0; i < ex.length - 1; i++) for (let j = 0; j < ez.length - 1; j++) {
    const w = ex[i + 1] - ex[i], d = ez[j + 1] - ez[j];
    // leave the stairwell and lift shaft open to the floor above
    if (j === 3 && (i === 0 || i === 3)) continue;
    groinVault(W, new Frame(ex[i] + w / 2, 0, ez[j] + d / 2, 0), { w, d, spring: 14, rise: 6.4, ribR: 0.2, tint: [0.72, 0.7, 0.68] });
  }
  // the spiral stair
  spiralStair(W, { x: STAIR.x, z: STAIR.z, r0: STAIR.r0, r1: STAIR.r1, y0: 0, y1: hall, pitch: 11, a0: -PI * 0.75, dir: 1, newel: true, rail: true });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.5;
    if (Math.abs(Math.atan2(Math.sin(a + PI * 0.75), Math.cos(a + PI * 0.75))) < 0.65) continue;
    column(W, new Frame(STAIR.x + Math.cos(a) * 5.45, 0, STAIR.z + Math.sin(a) * 5.45, 0), { h: hall - 0.9, r: 0.2, shafts: 0, collide: false });
    W.cyl(STAIR.x + Math.cos(a) * 5.45, STAIR.z + Math.sin(a) * 5.45, 0.34, 0, hall - 0.9, 'stone');
  }
  W.add(lathe([[0.15, hall], [0.15, hall + 3.6], [0.3, hall + 3.8], [0.001, hall + 4.6]], 8), M(STAIR.x, 0, STAIR.z), { layer: L.DRESSED });
  W.cyl(STAIR.x, STAIR.z, STAIR.r0, -1, hall + 4, 'stone');
  torch(W, new Frame(ix0 + 0.05, 3.1, -140, PI / 2), { intensity: 17, radius: 13, interior: lowId });
  torch(W, new Frame(ix0 + 0.05, 3.1, -156, PI / 2), { intensity: 17, radius: 13, interior: lowId, lit: false, tag: 'keep' });
  torch(W, new Frame(ix1 - 0.05, 3.1, -140, -PI / 2), { intensity: 17, radius: 13, interior: lowId });
  torch(W, new Frame(ix1 - 0.05, 3.1, -156, -PI / 2), { intensity: 17, radius: 13, interior: lowId, lit: false, tag: 'keep' });
  torch(W, new Frame(1.0, 3.1, iz1 - 0.05, PI), { intensity: 17, radius: 13, interior: lowId });
  torch(W, new Frame(15.0, 3.1, iz1 - 0.05, PI), { intensity: 17, radius: 13, interior: lowId });
  brazier(W, 1.5, 0, -147, { intensity: 34, interior: lowId });
  brazier(W, 14.5, 0, -147, { intensity: 34, interior: lowId, lit: false, tag: 'keep' });
  // an armoury, ransacked
  for (let i = 0; i < 4; i++) {
    const z = -162 + i * 3.6;
    for (const s of [-1, 1]) {
      const x = s < 0 ? ix0 + 0.7 : ix1 - 0.7;
      W.add(box(0.16, 0.14, 2.8, 0.03), M(x, 1.5, z), { layer: L.WOOD, detail: 1 });
      W.add(box(0.5, 0.14, 2.8, 0.03), M(x, 0.18, z), { layer: L.WOOD, detail: 1 });
      for (let k = -4; k <= 4; k++) if (!rng.chance(0.3)) W.inst('spear', spearGeo(), M(x - s * 0.16, 0.2, z + k * 0.3, 0, 0, -s * 0.11), { detail: 2, color: [1, 1, 1] });
    }
  }
  weaponsScatter(W, 8, 0, -157, 12, 7, { spears: 5, shields: 9, swords: 5, arrows: 20, helmets: 7, rng });
  for (const [x, z] of [[-16, -163], [-14.8, -164.2], [31, -164], [32.4, -162.6], [-16.5, -134]]) barrel(W, x, 0, z);
  for (const [x, z] of [[-15, -161], [30, -161.8], [31.6, -165]]) crate(W, x, 0, z);
  for (const [x, z, p] of [[4, -138, 0], [12.4, -151.5, 1], [-9, -146, 2], [24, -147, 1]]) skeleton(W, x, 0.02, z, rng.range(0, 6), p, true);
  rubblePile(W, 26, 0, -163, 3.2, 70, { rng, size: 0.8, collide: true });
  // ----- floor slab of the throne hall, with its openings
  const slab = (a, b, c, d) => {
    W.add(box(b - a, 0.8, d - c, 0.03), M((a + b) / 2, hall - 0.42, (c + d) / 2), { layer: L.FLAG, group: 'hallslab' });
    W.box((a + b) / 2, hall - 0.4, (c + d) / 2, (b - a) / 2, 0.4, (d - c) / 2, 0, 'stone');
  };
  slab(ix0, 23.2, -120.8, iz1);
  slab(ix0, -18.75, -125.3, -120.8); slab(-16.15, -15.2, -125.3, -120.8); slab(-10.8, 23.2, -125.3, -120.8);
  slab(-18.75, -16.15, -125.3, -124.5); slab(-18.75, -16.15, -121.5, -120.8);
  slab(ix0, 23.2, -128.8, -125.3);
  slab(ix0, ix1, iz0, -128.8);
  // thresholds at the hall-level doors
  slab(-13.6, -10.4, iz1, z1 + 0.15);
  slab(x0 - 0.2, ix0, -134.6, -131.4);
  slab(18.3, 21.7, z0 - 0.1, iz0);
  // the stair's landing: floor wraps the well on its open side
  {
    const a0 = -PI * 0.75;
    const T = new Tris();
    const P = (r, a, y) => V3(STAIR.x + Math.cos(a) * r, y, STAIR.z + Math.sin(a) * r);
    const N = 10, from = a0 - 0.42, to = a0 + 0.42;
    for (let i = 0; i < N; i++) {
      const a = lerp(from, to, i / N), b = lerp(from, to, (i + 1) / N);
      T.quad(P(STAIR.r1 - 0.05, a, hall), P(8.4, a, hall), P(8.4, b, hall), P(STAIR.r1 - 0.05, b, hall), V3(0, 1, 0));
      T.quad(P(STAIR.r1 - 0.05, a, hall - 0.5), P(8.4, a, hall - 0.5), P(8.4, b, hall - 0.5), P(STAIR.r1 - 0.05, b, hall - 0.5), V3(0, -1, 0));
      T.quad(P(STAIR.r1 - 0.05, a, hall), P(STAIR.r1 - 0.05, b, hall), P(STAIR.r1 - 0.05, b, hall - 0.5), P(STAIR.r1 - 0.05, a, hall - 0.5), V3(-Math.cos(a), 0, -Math.sin(a)));
    }
    for (const a of [from, to]) T.quad(P(STAIR.r1 - 0.05, a, hall), P(8.4, a, hall), P(8.4, a, hall - 0.5), P(STAIR.r1 - 0.05, a, hall - 0.5), V3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(a === from ? -1 : 1));
    W.add(T.geo(), IDENT, { layer: L.FLAG, group: 'hallslab' });
    for (let k = 0; k < 6; k++) {
      const a = lerp(from, to, (k + 0.5) / 6), r = (STAIR.r1 - 0.02 + 8.4) / 2;
      W.box(STAIR.x + Math.cos(a) * r, hall - 0.25, STAIR.z + Math.sin(a) * r, (8.4 - STAIR.r1 + 0.02) / 2, 0.25, 0.5, -a, 'stone');
    }
    W.add(box(8.4, 1.1, 0.2, 0.03), M(30.8, hall + 0.55, -128.8), { layer: L.DRESSED });
    W.box(30.8, hall + 0.55, -128.8, 4.2, 0.55, 0.12, 0, 'stone');
  }
  W.add(box(0.2, 1.1, 11.6, 0.03), M(23.2, hall + 0.55, -122.9), { layer: L.DRESSED });
  W.box(23.2, hall + 0.55, -119.7, 0.12, 0.55, 2.7, 0, 'stone');
}

function buildThroneHall(W, rng, hallId) {
  const { x0, x1, z0, z1, wall: t, hall } = KEEP;
  const ix0 = x0 + t, ix1 = x1 - t, iz0 = z0 + t, iz1 = z1 - t;
  const Y = hall;
  // marble way and the rotten crimson runner
  W.add(box(7.4, 0.04, 36, 0.005), M(8, Y + 0.015, -138), { layer: L.MARBLE, tint: [0.42, 0.37, 0.35], group: 'hallfloor' });
  W.add(box(3.4, 0.03, 34, 0.005), M(8, Y + 0.042, -139), { layer: L.PLASTER, tint: [0.32, 0.035, 0.03], group: 'hallfloor' });
  for (const s of [-1, 1]) W.add(box(0.12, 0.035, 34, 0.004), M(8 + s * 1.56, Y + 0.045, -139), { layer: L.GOLD, group: 'hallfloor' });
  const xs = [-3.6, 19.6], zs = [-128, -136.5, -145, -153.5];
  for (const x of xs) {
    for (const z of zs) {
      const broken = x > 0 && z === -145;
      column(W, new Frame(x, Y, z, 0), { h: broken ? 7.5 : 18, r: 1.15, shafts: 8, capital: !broken });
      if (broken) {
        W.add(lathe([[0.001, 0], [1.1, 0], [1.1, 4.8], [0.001, 5.1]], 14), M(x - 3.0, Y + 1.12, z + 1.4, 0.55, 0, PI / 2 - 0.03), { layer: L.DRESSED });
        W.box(x - 5.1, Y + 1.1, z + 0.1, 2.5, 1.1, 1.1, 0.55, 'stone');
        rubblePile(W, x - 1.6, Y, z - 0.4, 2.8, 80, { rng, size: 0.75 });
      }
      if (z !== -153.5) banner(W, new Frame(x + (x < 8 ? 1.75 : -1.75), Y + 13.8, z, x < 8 ? PI / 2 : -PI / 2), { w: 1.55, h: 7.6, design: (zs.indexOf(z) + (x > 0 ? 1 : 0)) % 4, amp: 0.12 });
    }
  }
  // the vault, high in shadow
  const ex = [ix0, -3.6, 19.6, ix1], ez = [iz0, -153.5, -145, -136.5, -128, iz1];
  for (let i = 0; i < ex.length - 1; i++) for (let j = 0; j < ez.length - 1; j++) {
    const w = ex[i + 1] - ex[i], d = ez[j + 1] - ez[j];
    groinVault(W, new Frame(ex[i] + w / 2, 0, ez[j] + d / 2, 0), { w, d, spring: Y + 18, rise: i === 1 ? 10 : 7, ribR: 0.22, damage: i === 2 && j === 2 ? 0.25 : 0 });
  }
  // dais
  for (let k = 0; k < 4; k++) {
    const hw = 9.4 - k * 0.8, front = -153.6 - k * 0.75;
    W.add(chamferBox(hw * 2, 0.34, front - iz0, 0.07), M(8, Y + 0.17 + k * 0.34, (front + iz0) / 2), { layer: L.MARBLE, tint: [0.5, 0.45, 0.42] });
    W.box(8, Y + 0.17 + k * 0.34, (front + iz0) / 2, hw, 0.17, (front - iz0) / 2, 0, 'stone');
  }
  buildThrone(W, new Frame(8, Y + 1.36, -162.2, 0), rng, hallId);
  // wardens along the walls
  for (const [x, z, yaw, k] of [[ix0 + 1.3, -148.5, PI / 2, 'knight1'], [ix0 + 1.3, -157, PI / 2, 'knight0'], [ix1 - 1.3, -134, -PI / 2, 'knight0'], [ix1 - 1.3, -144.5, -PI / 2, 'knight1'], [ix1 - 1.3, -155, -PI / 2, 'headless'], [-4.5, -164.6, 0, 'knight1'], [20.5, -164.6, 0, 'knight0']]) {
    pedestal(W, new Frame(x, Y, z, yaw), { h: 1.35, s: 0.95 });
    placeStatue(W, k, M(x, Y + 1.35, z, yaw, 0, 0, 1.2), { lodDist: 28 });
  }
  // chandeliers on their long chains
  for (const [z, drop, lit] of [[-132, 13.2, true], [-144.5, 14.0, true], [-157, 12.6, true]]) {
    const top = V3(8, Y + 27.6, z);
    const group = new THREE.Group();
    group.position.copy(top);
    W.scene.add(group);
    const parts = chainMatrices(V3(0, 0, 0), V3(0, -(drop - 3.2), 0), 0.34).map((m) => ({ g: linkGeo(), m, layer: L.IRON, keepMat: true }));
    parts.push({ g: new THREE.SphereGeometry(0.34, 12, 9), m: M(0, -(drop - 3.1), 0), layer: L.GOLD });
    const flames = [];
    for (const [r, y, n] of [[2.7, -drop, 24], [1.55, -drop + 1.25, 12]]) {
      parts.push({ g: new THREE.TorusGeometry(r, 0.1, 8, 56), m: M(0, y, 0, 0, PI / 2), layer: L.IRON });
      parts.push({ g: new THREE.TorusGeometry(r, 0.035, 5, 56), m: M(0, y - 0.22, 0, 0, PI / 2), layer: L.GOLD });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; parts.push({ g: tube([V3(0, -drop + 3.2, 0), V3(Math.cos(a) * r * 0.7, y + 0.9, Math.sin(a) * r * 0.7), V3(Math.cos(a) * r, y, Math.sin(a) * r)], 0.03, 4), layer: L.IRON }); }
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, h = 0.22 + ((i * 7) % 3) * 0.07;
        parts.push({ g: lathe([[0.001, 0], [0.1, 0.02], [0.11, 0.07], [0.03, 0.08]], 7), m: M(Math.cos(a) * r, y + 0.06, Math.sin(a) * r), layer: L.IRON });
        parts.push({ g: candleGeo(), m: M(Math.cos(a) * r, y + 0.1, Math.sin(a) * r, 0, 0, 0, 0.042, h, 0.042), layer: L.BONE, tint: [1.1, 1.0, 0.84] });
        flames.push({ p: V3(Math.cos(a) * r, y + 0.16 + h * 1.14, Math.sin(a) * r), size: 0.09, local: true });
      }
    }
    W.mesh(mergeParts(parts), { parent: group, noPointShadow: true, maxCascade: 1 });
    const light = W.light({ kind: 'candle', pos: top.clone().add(V3(0, -drop + 0.8, 0)), color: [1.0, 0.55, 0.2], intensity: 36, radius: 21, interior: hallId, flicker: 0.07, flames, flameGroup: group, lit, shadow: false, haze: 0.9 });
    W.swingers.push(new Swinger(top, group, { amp: 0.014, speed: 0.62, phase: z * 0.7, light, offset: V3(0, -drop + 0.8, 0) }));
  }
  // one that did not stay up
  {
    const parts = [{ g: new THREE.TorusGeometry(2.4, 0.1, 8, 48), layer: L.IRON }, { g: new THREE.TorusGeometry(1.3, 0.08, 8, 40), m: M(0.3, 0.2, 0.2, 0, 0.5, 0), layer: L.IRON }];
    for (let i = 0; i < 8; i++) parts.push({ g: tube([V3(Math.cos(i) * 2.4, Math.sin(i) * 2.4, 0), V3(0.3, 0.2, 1.1)], 0.035, 4), layer: L.IRON });
    W.add(mergeParts(parts), M(-11.5, Y + 0.34, -145.5, 0.6, PI / 2 - 0.12, 0), { keepMat: true });
    chainRun(W, V3(-10.4, Y + 0.12, -144), V3(-7.5, Y + 0.12, -141), { size: 0.34, detail: 1 });
    rubblePile(W, -11.8, Y, -146.5, 2.2, 30, { rng, size: 0.4 });
  }
  for (const [x, z, lit] of [[-0.6, -150.8, true], [16.6, -150.8, true], [-0.6, -131.5, false], [16.6, -131.5, false]]) brazier(W, x, Y, z, { intensity: 27, radius: 15, interior: hallId, lit, tag: lit ? null : 'throne' });
  // council tables, cups left where they fell
  for (const s of [-1, 1]) {
    const x = s < 0 ? -11.5 : 28, z = s < 0 ? -158.5 : -140;
    W.add(box(2.2, 0.14, 7.4, 0.04), M(x, Y + 1.0, z, s * 0.04), { layer: L.WOOD });
    for (const dz of [-3, 3]) W.add(box(1.7, 0.94, 0.24, 0.05), M(x, Y + 0.47, z + dz, s * 0.04), { layer: L.WOOD });
    W.box(x, Y + 0.55, z, 1.1, 0.55, 3.7, 0, 'wood');
    for (let i = 0; i < 13; i++) W.add(lathe([[0.001, 0], [0.075, 0], [0.025, 0.04], [0.02, 0.13], [0.085, 0.2], [0.09, 0.27], [0.001, 0.22]], 10), M(x + rng.jitter(0.8), Y + 1.07, z + rng.jitter(3.4), 0, rng.chance(0.3) ? PI / 2 : 0, 0), { layer: L.GOLD, detail: 2 });
    candleCluster(W, x, Y + 1.08, z + 1.2 * s, { count: 6, radius: 0.2, interior: hallId, intensity: 3.4, lightRadius: 7 });
    for (let i = 0; i < 6; i++) crate(W, x + s * rng.range(1.6, 2.6), Y, z - 3 + i * 1.2, { scale: 0.55, collide: false, rz: rng.chance(0.4) ? 1.5 : 0 });
  }
  skeleton(W, 29.4, Y + 0.02, -142, -PI / 2, 2, true);
  groundLeaves(W, -13, Y + 0.02, -138, 5, 9, 120);
}

function buildThrone(W, f, rng, hallId) {
  const add = (g, m, layer, tint) => W.add(g, new THREE.Matrix4().multiplyMatrices(f.m, m), { layer, tint, group: 'throne' });
  add(chamferBox(5.6, 0.5, 3.4, 0.12), M(0, 0.25, 0.2), L.DRESSED);
  add(chamferBox(2.7, 1.1, 2.0, 0.1), M(0, 1.05, 0), L.STATUE);
  add(chamferBox(2.5, 0.26, 1.85, 0.1), M(0, 1.72, 0.05), L.PLASTER, [0.28, 0.03, 0.035]);
  add(chamferBox(2.0, 0.7, 0.08, 0.02), M(0, 1.15, 1.03), L.GOLD);
  for (const s of [-1, 1]) {
    add(chamferBox(0.5, 1.9, 2.1, 0.1), M(s * 1.62, 1.45, 0.05), L.STATUE);
    add(chamferBox(0.66, 0.24, 2.3, 0.09), M(s * 1.62, 2.5, 0.1), L.MARBLE, [0.45, 0.4, 0.38]);
    placeStatue(W, 'gargoyle0', f.mat(s * 1.62, 2.7, 0.35, 0, 0, 0, 0.78), { layer: L.GOLD, lodDist: 26 });
    column(W, f.at(s * 2.35, 0.5, -0.75), { h: 6.8, r: 0.24, shafts: 0, collide: false });
    pinnacle(W, f.at(s * 2.35, 7.3, -0.75), { s: 0.62, h: 5.4, rng });
  }
  // the towering back: a gothic screen crowned with blades
  const back = f.at(0, 0, -1.05);
  wallSeg(W, back, { w: 4.2, h: 8.2, t: 0.45, openings: [{ type: 'circle', x: 0, y: 6.6, r: 0.9 }], layer: L.STATUE, collide: false });
  archMold(W, back, { x: 0, y: 2.0, w: 3.2, jamb: 4.2, rise: 2.6, z: 0.26, width: 0.3, proj: 0.26, layer: L.GOLD });
  archMold(W, back, { x: 0, y: 2.0, w: 2.2, jamb: 3.4, rise: 1.9, z: 0.26, width: 0.18, proj: 0.18 });
  for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; barAlong(W, back, [V3(Math.cos(a) * 0.3, 6.6 + Math.sin(a) * 0.3, 0.1), V3(Math.cos(a) * 0.9, 6.6 + Math.sin(a) * 0.9, 0.1)], 0.07, 0.12, { layer: L.GOLD }); }
  W.add(new THREE.TorusGeometry(0.34, 0.08, 8, 24), back.mat(0, 6.6, 0.16), { layer: L.GOLD });
  for (let k = -5; k <= 5; k++) {
    const a = k * 0.21;
    const h = (k % 2 ? 2.4 : 3.9) - Math.abs(k) * 0.14;
    const base = V3(Math.sin(a) * 2.0, 8.0 - Math.abs(k) * 0.16, -1.05), tip = V3(Math.sin(a) * (2.0 + h * 0.75), base.y + Math.cos(a) * h, -1.05);
    add(lathe([[0.16, 0], [0.09, 0.5], [0.001, 1]], 4), MAlong(base, tip), L.IRON);
  }
  gableWall(W, f.at(0, 8.2, -1.05), { w: 4.4, h: 2.9, t: 0.45, layer: L.STATUE });
  // the crown he left upon the seat
  add(new THREE.TorusGeometry(0.33, 0.055, 8, 32), M(0.25, 1.9, 0.2, 0, PI / 2 - 0.2, 0.15), L.GOLD);
  for (let i = 0; i < 9; i++) add(new THREE.ConeGeometry(0.052, i % 3 ? 0.2 : 0.38, 4), M(0.25 + Math.cos((i / 9) * TAU) * 0.33, 2.04 + Math.sin((i / 9) * TAU) * 0.06, 0.2 + Math.sin((i / 9) * TAU) * 0.33), L.GOLD);
  W.fbox(f, 0, 1.6, -0.1, 2.0, 1.6, 1.15, 'stone');
  W.fbox(f, 0, 4.5, -1.1, 2.4, 4.5, 0.3, 'stone');
  for (const s of [-1, 1]) {
    const p = f.pt(s * 3.5, 0.02, 1.0);
    candleCluster(W, p.x, p.y, p.z, { count: 16, radius: 0.45, interior: hallId, intensity: 5.5, lightRadius: 9, shadow: s < 0 });
  }
}

// ------------------------------------------------------------ the counterweight lift
function buildLift(W, rng) {
  const { x, z, top, cwx } = LIFT;
  const PULLEY = top + 8.4;
  // iron guides
  for (const [dx, dz] of [[-1.98, -1.98], [1.98, -1.98], [1.98, 1.98], [-1.98, 1.98]]) {
    W.add(box(0.2, PULLEY + 0.3, 0.2, 0.03), M(x + dx, (PULLEY + 0.3) / 2, z + dz), { layer: L.IRON });
    W.cyl(x + dx, z + dz, 0.15, 0, PULLEY, 'stone');
    for (let y = 2; y < PULLEY; y += 3.2) W.add(box(0.34, 0.08, 0.34, 0.02), M(x + dx, y, z + dz), { layer: L.IRON, detail: 2 });
  }
  for (const y of [6.2, 12.6, 18.8]) {
    for (const s of [-1, 1]) {
      W.add(box(4.1, 0.1, 0.1, 0.02), M(x, y, z + s * 1.98), { layer: L.IRON, detail: 1 });
      W.add(tube([V3(x - 1.95, y - 6, z + s * 1.98), V3(x + 1.95, y - 0.1, z + s * 1.98)], 0.035, 4), IDENT, { layer: L.IRON, detail: 1 });
    }
    W.add(box(0.1, 0.1, 4.1, 0.02), M(x - 1.98, y, z), { layer: L.IRON, detail: 1 });
  }
  for (const s of [-1, 1]) for (const dx of [-1.1, 1.1]) W.add(box(0.14, top, 0.14, 0.02), M(cwx + dx * 0.95, top / 2, z + s * 1.25), { layer: L.IRON, detail: 1 });
  // head frame in the hall above
  for (const s of [-1, 1]) {
    for (const bx of [x + 2.35, cwx - 0.85]) {
      W.add(box(0.3, 1, 0.3, 0.05), MAlong(V3(bx, top, z + s * 2.9), V3(bx, PULLEY + 0.55, z + s * 2.2)), { layer: L.WOOD });
      W.cyl(bx, z + s * 2.75, 0.24, top, PULLEY, 'wood');
    }
    W.add(box(x + 2.5 - (cwx - 1.0), 0.34, 0.34, 0.06), M((x + 2.35 + cwx - 0.85) / 2, PULLEY + 0.55, z + s * 2.2), { layer: L.WOOD });
  }
  for (const bx of [x, cwx]) W.add(box(0.3, 0.3, 4.7, 0.05), M(bx, PULLEY, z), { layer: L.WOOD });
  // wheels and gears that turn with the cage
  const gears = [];
  const mkGear = (gx, gy, gz, r, teeth, speed, rotAxis = 'z') => {
    const holder = new THREE.Group();
    holder.position.set(gx, gy, gz);
    W.scene.add(holder);
    const g = new THREE.Group();
    holder.add(g);
    const parts = [
      { g: new THREE.TorusGeometry(r, r * 0.07, 6, 48), layer: L.WOOD },
      { g: new THREE.TorusGeometry(r * 0.88, r * 0.028, 5, 48), layer: L.IRON },
      { g: cylinder(r * 0.16, 0.34, 12), m: M(0, 0, -0.17, 0, PI / 2), layer: L.IRON },
    ];
    for (let i = 0; i < 6; i++) parts.push({ g: box(r * 0.11, r * 0.95, 0.1, 0.02), m: sub(M(0, 0, 0, 0, 0, (i / 6) * TAU), 0, r * 0.48, 0), layer: L.WOOD });
    for (let i = 0; i < teeth; i++) parts.push({ g: box((TAU * r) / teeth * 0.5, r * 0.15, 0.2, 0.025), m: sub(M(0, 0, 0, 0, 0, (i / teeth) * TAU), 0, r * 1.1, 0), layer: L.IRON });
    const mesh = movingMesh(W, parts, g);
    gears.push({ g, holder, speed });
    return mesh;
  };
  mkGear(x - 0.1, PULLEY + 0.05, z, 1.35, 28, 1.0);
  mkGear(cwx, PULLEY + 0.05, z, 0.85, 18, 1.0 * 1.35 / 0.85);
  mkGear(x + 1.1, PULLEY - 1.35, z - 2.45, 1.0, 22, -1.9);
  mkGear(x + 1.1 + 1.56, PULLEY - 1.35, z - 2.45, 0.5, 11, 3.8);
  // the winding drum and its great wheel at the foot of the shaft
  const gearMesh = mkGear(x + 0.6, 2.1, z - 2.55, 1.45, 30, -2.6);
  mkGear(x - 1.5, 1.2, z - 2.55, 0.7, 14, 5.4);
  W.add(box(4.4, 0.3, 0.5, 0.05), M(x - 0.3, 0.4, z - 2.75), { layer: L.WOOD });
  W.box(x, 1.4, z - 2.65, 2.3, 1.4, 0.3, 0, 'wood');
  // cage
  const cage = new THREE.Group();
  cage.position.set(x, 0, z);
  W.scene.add(cage);
  const parts = [];
  for (let i = 0; i < 11; i++) parts.push({ g: box(0.32, 0.12, 3.6, 0.02), m: M(-1.64 + i * 0.328, -0.06, 0), layer: L.WOOD, tint: tintRand(rng, 0.7, 0.2) });
  for (const s of [-1, 1]) { parts.push({ g: box(3.75, 0.22, 0.2, 0.04), m: M(0, -0.12, s * 1.78), layer: L.IRON }); parts.push({ g: box(0.2, 0.22, 3.75, 0.04), m: M(s * 1.78, -0.12, 0), layer: L.IRON }); }
  for (const [dx, dz] of [[-1.74, -1.74], [1.74, -1.74], [1.74, 1.74], [-1.74, 1.74]]) parts.push({ g: box(0.13, 3.1, 0.13, 0.025), m: M(dx, 1.5, dz), layer: L.IRON });
  for (const s of [-1, 1]) { parts.push({ g: box(3.6, 0.12, 0.12, 0.025), m: M(0, 3.04, s * 1.74), layer: L.IRON }); parts.push({ g: box(0.12, 0.12, 3.6, 0.025), m: M(s * 1.74, 3.04, 0), layer: L.IRON }); parts.push({ g: tube([V3(-1.74, 3.04, s * 1.74), V3(0, 3.75, 0)], 0.04, 5), layer: L.IRON }); parts.push({ g: tube([V3(1.74, 3.04, s * 1.74), V3(0, 3.75, 0)], 0.04, 5), layer: L.IRON }); }
  parts.push({ g: new THREE.TorusGeometry(0.2, 0.05, 6, 16), m: M(0, 3.86, 0), layer: L.IRON });
  // lattice on the three closed sides
  for (const [ax, sgn] of [['z', -1], ['z', 1], ['x', -1]]) {
    for (let i = -5; i <= 5; i++) parts.push({ g: box(0.045, 1.1, 0.045, 0.008), m: ax === 'z' ? M(i * 0.31, 0.55, sgn * 1.74) : M(sgn * 1.74, 0.55, i * 0.31), layer: L.IRON });
    parts.push({ g: box(ax === 'z' ? 3.5 : 0.08, 0.08, ax === 'z' ? 0.08 : 3.5, 0.02), m: ax === 'z' ? M(0, 1.12, sgn * 1.74) : M(sgn * 1.74, 1.12, 0), layer: L.IRON });
  }
  const cageMesh = movingMesh(W, parts, cage);
  const floorCol = W.box(x, -0.13, z, 1.85, 0.13, 1.85, 0, 'wood', { dynamic: true });
  const walls = [W.box(x, 0.65, z - 1.76, 1.8, 0.65, 0.08, 0, 'wood', { dynamic: true }), W.box(x, 0.65, z + 1.76, 1.8, 0.65, 0.08, 0, 'wood', { dynamic: true }), W.box(x - 1.76, 0.65, z, 0.08, 0.65, 1.8, 0, 'wood', { dynamic: true })];
  // counterweight
  const weight = new THREE.Group();
  weight.position.set(cwx, 19, z);
  W.scene.add(weight);
  const wp = [{ g: chamferBox(1.7, 2.4, 2.0, 0.18), layer: L.BLOCKS }];
  for (const y of [-0.9, 0, 0.9]) wp.push({ g: box(1.82, 0.18, 2.12, 0.03), m: M(0, y, 0), layer: L.IRON });
  wp.push({ g: new THREE.TorusGeometry(0.24, 0.06, 6, 16), m: M(0, 1.4, 0), layer: L.IRON });
  movingMesh(W, wp, weight);
  const chains = [new LiveChain(W, 190, 0.22), new LiveChain(W, 190, 0.22)];
  const topRun = [new LiveChain(W, 40, 0.22)];
  topRun[0].set(V3(x - 0.1, PULLEY + 1.45, z), V3(cwx, PULLEY + 0.95, z), 0.01);
  const apply = (v) => {
    const y = v * top;
    cage.position.y = y;
    cage.updateMatrixWorld(true);
    floorCol.y0 = y - 0.26; floorCol.y1 = y;
    for (const wl of walls) { wl.y0 = y; wl.y1 = y + 1.3; }
    const wy = 20.6 - v * 18.9;
    weight.position.y = wy;
    weight.updateMatrixWorld(true);
    chains[0].set(V3(x - 0.1, y + 3.9, z), V3(x - 0.1, PULLEY + 1.4, z));
    chains[1].set(V3(cwx, wy + 1.45, z), V3(cwx, PULLEY + 0.9, z));
    for (const gr of gears) { gr.g.rotation.z = (y / 1.35) * gr.speed; gr.holder.updateMatrixWorld(true); }
  };
  const mech = W.mech.add('lift', { value: 0, duration: 10.5, apply, sound: 'lift', pos: V3(x, 2, z) });
  mech.height = () => mech.shaped() * top;
  const it = interactable(W, {
    id: 'lift', pos: V3(x, 1.2, z), radius: 3.0, meshes: [cageMesh],
    enabled: () => !mech.moving, prompt: () => (mech.target > 0.5 ? 'Ride the lift down' : 'Ride the lift up'), use: () => mech.toggle(),
  });
  W.updaters.push(() => { it.pos.y = mech.height() + 1.2; });
  // call levers on both floors
  for (const [id, y, want] of [['lift-call-low', 0, 0], ['lift-call-high', top, 1]]) {
    const lv = leverStand(W, id, x + 3.2, y, z + 2.9, 0, {});
    lv.apply(0);
    interactable(W, { id, pos: lv.pos, radius: 2.4, meshes: [lv.mesh], enabled: () => !mech.moving && mech.target !== want, prompt: () => 'Call the lift', use: () => mech.go(want) });
  }
  // guard rails around the openings upstairs
  const rail = (ax, az, bx, bz) => {
    const fr = frameAlong(ax, az, bx, bz, top);
    for (let i = 0; i <= Math.floor(fr.len / 0.9); i++) W.add(box(0.09, 1.1, 0.09, 0.018), fr.f.mat(-fr.len / 2 + i * (fr.len / Math.floor(fr.len / 0.9)), 0.55, 0), { layer: L.IRON, detail: 1 });
    W.add(box(fr.len + 0.1, 0.1, 0.13, 0.025), fr.f.mat(0, 1.13, 0), { layer: L.IRON });
    W.fbox(fr.f, 0, 0.6, 0, fr.len / 2, 0.6, 0.07, 'stone');
  };
  rail(-18.95, -125.45, -10.75, -125.45); rail(-18.95, -120.65, -10.75, -120.65);
  torch(W, new Frame(x + 2.2, 2.9, KEEP.z1 - KEEP.wall - 0.05, PI), { intensity: 14, radius: 11 });
}

function buildBalcony(W, rng) {
  const { x0, z1, hall } = KEEP;
  const Y = hall;
  const piece = (a, b, c, d) => {
    W.add(chamferBox(b - a, 0.7, d - c, 0.08), M((a + b) / 2, Y - 0.36, (c + d) / 2), { layer: L.FLAG, group: 'balcony' });
    W.box((a + b) / 2, Y - 0.35, (c + d) / 2, (b - a) / 2, 0.35, (d - c) / 2, 0, 'stone');
  };
  piece(x0 - 5.6, -1.4, z1, z1 + 5.6);
  piece(x0 - 5.6, x0 + 0.1, -139, z1);
  // great corbels beneath
  for (let x = x0 - 4; x <= -2.6; x += 3.1) for (let k = 0; k < 1; k++) W.inst('corbel', corbelGeo(), M(x, Y - 0.65, z1, 0, 0, 0, 0.9, 4.2, 5.2), { detail: 0 });
  for (let z = -137.5; z <= z1 + 0.5; z += 3.1) W.inst('corbel', corbelGeo(), M(x0, Y - 0.65, z, -PI / 2, 0, 0, 0.9, 4.2, 5.2), { detail: 0 });
  // pierced balustrade
  const bal = (ax, az, bx, bz) => {
    const fr = frameAlong(ax, az, bx, bz, Y);
    const n = Math.max(1, Math.round(fr.len / 0.95));
    for (let i = 0; i <= n; i++) {
      const x = -fr.len / 2 + (i / n) * fr.len;
      W.add(chamferBox(0.2, 0.86, 0.24, 0.05), fr.f.mat(x, 0.5, 0), { layer: L.DRESSED });
      if (i < n && !rng.chance(0.05)) archMold(W, fr.f, { x: x + fr.len / n / 2, y: 0.12, w: fr.len / n - 0.28, jamb: 0.48, rise: (fr.len / n - 0.28) * 0.62, z: 0, width: 0.07, proj: 0.1, detail: 1, seg: 6 });
    }
    W.add(chamferBox(fr.len + 0.2, 0.18, 0.46, 0.07), fr.f.mat(0, 1.06, 0), { layer: L.DRESSED });
    W.add(chamferBox(fr.len + 0.2, 0.14, 0.36, 0.05), fr.f.mat(0, 0.07, 0), { layer: L.DRESSED });
    W.fbox(fr.f, 0, 0.62, 0, fr.len / 2 + 0.1, 0.62, 0.18, 'stone');
    for (const x of [-fr.len / 2, fr.len / 2]) pinnacle(W, fr.f.at(x, 1.1, 0), { s: 0.34, h: 1.9, detail: 1, rng });
  };
  bal(x0 - 5.35, z1 + 5.35, -1.65, z1 + 5.35);
  bal(-1.65, z1 + 5.35, -1.65, z1 + 0.1);
  bal(x0 - 5.35, z1 + 5.35, x0 - 5.35, -138.75);
  bal(x0 - 5.35, -138.75, x0 - 0.2, -138.75);
  // the last knight of the keep, slumped against a pillar, facing the dying sun
  const px = x0 - 2.9, pz = z1 + 2.7;
  column(W, new Frame(px, Y, pz, 0), { h: 4.4, r: 0.36, shafts: 6 });
  pinnacle(W, new Frame(px, Y + 4.4, pz, 0), { s: 0.55, h: 2.2, rng });
  const az = -33 * DEG;
  const dir = V3(Math.sin(az), 0, -Math.cos(az));
  const yaw = Math.atan2(dir.x, dir.z);
  placeStatue(W, 'slumped', M(px + dir.x * 0.58, Y, pz + dir.z * 0.58, yaw, 0, 0, 1.12), { layer: L.IRON, far: false, tint: [1.35, 1.28, 1.2] });
  W.box(px + dir.x * 1.15, Y + 0.3, pz + dir.z * 1.15, 0.45, 0.3, 0.6, yaw, 'stone');
  W.inst('sword', swordGeo(), M(px + dir.x * 1.2 + 0.7, Y + 0.05, pz + dir.z * 1.2, yaw + 1.2, PI / 2, 0, 1.2), { detail: 2, color: [1, 1, 1] });
  W.inst('hshield', heaterShieldGeo(), M(px + dir.x * 0.8 - 0.85, Y + 0.34, pz + dir.z * 0.8 + 0.25, yaw + 0.4, 1.2, 0.2), { detail: 2, color: [1, 0.9, 0.85] });
  W.knightPos = V3(px + dir.x * 0.8, Y + 0.8, pz + dir.z * 0.8);
  groundLeaves(W, x0 - 3, Y + 0.02, -124, 2.2, 12, 90);
  W.perches.push(V3(x0 - 5.35, Y + 1.18, -131), V3(-9, Y + 1.18, z1 + 5.35), V3(-3.4, Y + 1.18, z1 + 5.35));
}

// ------------------------------------------------------------ the High Spire
const SPIRE_PROFILE = [[0, 14.2], [8, 12.6], [30, 11.2], [80, 8.9], [150, 6.7], [205, 5.2], [212, 5.2]];
function spireR(y) {
  for (let i = 0; i < SPIRE_PROFILE.length - 1; i++) {
    const [y0, r0] = SPIRE_PROFILE[i], [y1, r1] = SPIRE_PROFILE[i + 1];
    if (y <= y1) return lerp(r0, r1, sat((y - y0) / (y1 - y0)));
  }
  return 5.2;
}

function buildSpire(W) {
  const rng = new RNG(2600);
  const { x, z, top } = SITE.spire;
  const f = new Frame(x, 0, z, 0);
  const prof = [[spireR(0) + 1.6, -6]];
  for (let y = 0; y <= 212; y += y < 30 ? 4 : 10) prof.push([spireR(y), y]);
  prof.push([spireR(212), 212]);
  W.add(lathe(prof, 16, { smooth: false, start: 0 }), f.m, { layer: L.ASHLAR });
  // string courses ring the needle
  for (let y = 14; y < 206; y += 13.7) {
    const r = spireR(y);
    W.add(lathe([[r - 0.15, y - 0.5], [r + 0.22, y - 0.22], [r + 0.36, y + 0.05], [r + 0.36, y + 0.2], [r - 0.15, y + 0.48]], 16, { start: 0 }), f.m, { layer: L.DRESSED });
  }
  // angle shafts climbing the facets, broken into stages with pinnacles
  const stages = [[0, 58, 1.35], [58, 116, 1.0], [116, 168, 0.74], [168, 207, 0.52]];
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * TAU;
    for (const [y0, y1, size] of stages) {
      if (k % 2 && y0 > 0) continue;
      const w = k % 2 ? size * 0.5 : size;
      const a0 = V3(x + Math.cos(a) * (spireR(y0) + w * 0.22), y0, z + Math.sin(a) * (spireR(y0) + w * 0.22));
      const a1 = V3(x + Math.cos(a) * (spireR(y1) + w * 0.22), y1, z + Math.sin(a) * (spireR(y1) + w * 0.22));
      W.add(box(w * 0.7, 1, w * 0.7, w * 0.12), MAlong(a0, a1), { layer: L.DRESSED, group: 'spire' });
    }
  }
  // lancets, a few still lit
  for (let y = 18; y < 196; y += 13.7) {
    const r = spireR(y + 3);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + PI / 16 + (Math.floor(y / 13.7) % 2) * (PI / 8);
      const wf = new Frame(x + Math.cos(a) * (r * Math.cos(PI / 16) + 0.02), y, z + Math.sin(a) * (r * Math.cos(PI / 16) + 0.02), PI / 2 - a);
      const w = Math.min(1.35, r * 0.17);
      const glow = rng.chance(y > 150 ? 0.22 : 0.12);
      W.add(extrudeXY(openingOutline({ x: 0, y: 0, w, jamb: 4.0, rise: w * 1.0 }, 7), 0.22), wf.mat(0, 0, -0.04), { material: glow ? W.windowGlow : undefined, layer: L.IRON, tint: glow ? [0.45, 0.45, 0.45] : [0.03, 0.03, 0.035], cast: false, group: glow ? 'spireglow' : 'spirewin' });
      archMold(W, wf, { x: 0, y: 0, w: w + 0.06, jamb: 4.0, rise: w * 1.0, z: 0.12, width: 0.24, proj: 0.3, detail: 0, seg: 7 });
      W.add(box(w + 0.7, 0.2, 0.5, 0.06), wf.mat(0, -0.14, 0.14), { layer: L.DRESSED, detail: 1 });
      barAlong(W, wf, [V3(0, 0, 0.1), V3(0, 4.4, 0.1)], 0.1, 0.16, { detail: 2 });
    }
  }
  for (const [y, s, ph] of [[58, 1.5, 11], [116, 1.15, 9], [168, 0.85, 7.5]]) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU, r = spireR(y) + 0.65;
      pinnacle(W, new Frame(x + Math.cos(a) * r, y - 0.4, z + Math.sin(a) * r, -a), { s, h: ph, rng });
      placeStatue(W, 'gargoyle' + (k % 2), M(x + Math.cos(a + PI / 8) * (spireR(y - 3)), y - 3.2, z + Math.sin(a + PI / 8) * (spireR(y - 3)), PI / 2 - a - PI / 8, 0, 0, s * 1.5), { lodDist: 30 });
    }
  }
  // the foot: a ring of buttresses
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU + 0.18;
    if (Math.abs(Math.atan2(Math.sin(a - 1.19), Math.cos(a - 1.19))) < 0.5) continue;
    buttress(W, new Frame(x + Math.cos(a) * 13.4, 0, z + Math.sin(a) * 13.4, PI / 2 - a), { w: 2.2, d: 3.4, h: 20, stages: 3, pinH: 6.5, collide: Math.sin(a) > -0.2 });
  }
  // shaft collision, in drums
  for (let y = -2; y < 211; y += 7) W.cyl(x, z, spireR(y + 7) - 0.25, y, Math.min(y + 7, 211.4), 'stone');
  // ----- the bridge from the throne hall
  const a0 = Math.atan2(30, 12);
  const ra = (yy) => Math.max(spireR(yy) - 0.1, yy > 205.5 ? lerp(spireR(yy) - 0.1, 6.5, smooth(205.5, 208, yy)) : 0);
  const rb = (yy) => ra(yy) + 2.75;
  const start = V3(20, KEEP.hall, KEEP.z0 - 0.05);
  const land = V3(x + Math.cos(a0) * (rb(KEEP.hall) - 1.2), KEEP.hall, z + Math.sin(a0) * (rb(KEEP.hall) - 1.2));
  {
    const fr = frameAlong(start.x, start.z, land.x, land.z, KEEP.hall);
    W.add(chamferBox(fr.len + 0.8, 0.7, 3.0, 0.1), fr.f.mat(0, -0.36, 0), { layer: L.FLAG });
    W.fbox(fr.f, 0, -0.35, 0, fr.len / 2 + 0.4, 0.35, 1.5, 'stone');
    flyingButtress(W, V3(land.x, KEEP.hall - 0.6, land.z), V3(start.x, KEEP.hall - 0.7, start.z), { t: 2.2, depth: 1.5, rng });
    for (const s of [-1, 1]) {
      W.add(chamferBox(fr.len - 1.2, 0.9, 0.36, 0.07), fr.f.mat(-0.4, 0.45, s * 1.45), { layer: L.ASHLAR });
      W.add(chamferBox(fr.len - 1.1, 0.16, 0.52, 0.06), fr.f.mat(-0.4, 0.96, s * 1.45), { layer: L.DRESSED });
      W.fbox(fr.f, -0.8, 0.55, s * 1.45, fr.len / 2 - 1.2, 0.55, 0.18, 'stone');
    }
  }
  W.spireLand = land;
  // ----- the stair that winds to heaven
  spiralStair(W, { x, z, r0: spireR(22) - 0.1, r1: rb(22), r0f: (u) => ra(22 + u * (top - 22)), r1f: (u) => rb(22 + u * (top - 22)), y0: KEEP.hall, y1: top, pitch: 14.6, a0, dir: 1, rail: true });
  // ----- the summit
  const turns = (top - KEEP.hall) / 14.6;
  const aEnd = a0 + turns * TAU;
  W.spireEndAngle = aEnd;
  const R = 8.6;
  const inGap = (a) => { const d = mod(aEnd - a + 0.18, TAU); return d < 1.55; };
  W.add(lathe([[spireR(204) - 0.2, 204.6], [spireR(204) + 0.5, 206.4], [spireR(204) + 0.4, 207.6], [5.9, 209.8], [6.3, 211.4], [6.3, 212]], 32, { start: 0 }), f.m, { layer: L.DRESSED });
  W.add(lathe([[0.001, top], [6.4, top]], 40), f.m, { layer: L.FLAG });
  W.cyl(x, z, 6.35, top - 0.55, top, 'stone');
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * TAU + 0.02;
    if (inGap(a)) continue;
    const rr = 7.35;
    W.add(chamferBox(2.5, 0.55, TAU * R / 40 + 0.06, 0.05), M(x + Math.cos(a) * rr, top - 0.28, z + Math.sin(a) * rr, -a), { layer: L.FLAG, group: 'summit' });
    W.box(x + Math.cos(a) * rr, top - 0.28, z + Math.sin(a) * rr, 1.25, 0.28, (TAU * R) / 80 + 0.06, -a, 'stone');
    W.inst('corbel', corbelGeo(), M(x + Math.cos(a) * 6.1, top - 0.55, z + Math.sin(a) * 6.1, PI / 2 - a, 0, 0, 0.55, 2.6, 2.6), { detail: 0 });
    const px = x + Math.cos(a) * (R - 0.28), pz = z + Math.sin(a) * (R - 0.28);
    W.add(chamferBox(0.42, 0.95, TAU * R / 40 + 0.04, 0.07), M(px, top + 0.46, pz, -a), { layer: L.ASHLAR, group: 'summit' });
    W.add(chamferBox(0.6, 0.18, TAU * R / 40, 0.07), M(px, top + 1.0, pz, -a), { layer: L.DRESSED, group: 'summit' });
    W.box(px, top + 0.6, pz, 0.24, 0.6, (TAU * R) / 80 + 0.04, -a, 'stone');
    if (k % 2 === 0) W.inst('merlon', merlonGeo(), M(px, top + 1.08, pz, -a + PI / 2, 0, 0, 0.85, 0.6, 0.45), { detail: 0, color: [1, 1, 1] });
  }
  // ----- the crown: eight ribs of stone closing over the beacon
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + PI / 8;
    const P = (r, y) => V3(x + Math.cos(a) * r, y, z + Math.sin(a) * r);
    const blocked = inGap(a);
    const foot = blocked ? 6.0 : 8.1;
    const pts = [P(foot, top - 0.3), P(foot + 0.45, top + 5), P(foot + 0.1, top + 10), P(6.2, top + 15.5), P(4.1, top + 19.8), P(2.0, top + 23.2), P(0.55, top + 25.4)];
    const curve = new THREE.CatmullRomCurve3(pts).getPoints(28);
    W.add(tube(curve, (u) => 0.62 - u * 0.34, 8, { caps: true }), IDENT, { layer: L.DRESSED, group: 'crown' });
    for (let i = 2; i < 27; i += 2) crocketLine(W, curve[i], curve[i + 1], V3(Math.cos(a), 0.35, Math.sin(a)), 1, 0.62 - i * 0.012, rng, 0);
    pinnacle(W, new Frame(x + Math.cos(a) * foot, top + 0.9, z + Math.sin(a) * foot, -a), { s: 0.66, h: 7.4, rng });
    pinnacle(W, new Frame(curve[10].x + Math.cos(a) * 0.35, curve[10].y, curve[10].z + Math.sin(a) * 0.35, -a), { s: 0.42, h: 5.2, rng });
    if (!blocked) W.cyl(x + Math.cos(a) * foot, z + Math.sin(a) * foot, 0.62, top, top + 9, 'stone');
  }
  for (const [y, r, th] of [[top + 10.2, 8.15, 0.28], [top + 19.8, 4.1, 0.2], [top + 24.4, 1.25, 0.18]]) W.add(new THREE.TorusGeometry(r, th, 8, 64), M(x, y, z, 0, PI / 2), { layer: L.DRESSED, group: 'crown' });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + PI / 8, b = a + TAU / 8;
    const r = 8.15;
    const mx = (Math.cos(a) + Math.cos(b)) / 2 * r, mz = (Math.sin(a) + Math.sin(b)) / 2 * r;
    const wf = new Frame(x + mx, top + 6.2, z + mz, Math.atan2(mx, mz));
    archMold(W, wf, { x: 0, y: 0, w: Math.hypot(Math.cos(a) - Math.cos(b), Math.sin(a) - Math.sin(b)) * r - 0.5, jamb: 0, rise: 4.1, z: 0, width: 0.3, proj: 0.26, jambs: false });
  }
  // the needle that touches the sky
  W.add(lathe([[0.7, 0], [1.05, 0.6], [0.55, 1.3], [0.75, 1.9], [0.32, 2.7], [0.18, 14], [0.34, 14.5], [0.1, 15.2], [0.05, 21], [0.001, 23.6]], 10, { smooth: false }), M(x, top + 25.0, z), { layer: L.IRON });
  W.add(new THREE.TorusGeometry(2.1, 0.12, 6, 40), M(x, top + 40.5, z), { layer: L.GOLD });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; if (Math.abs(a - PI * 1.5) < 0.3) continue; W.add(new THREE.ConeGeometry(0.14, i % 2 ? 0.8 : 1.5, 4), M(x + Math.cos(a) * 2.62, top + 40.5 + Math.sin(a) * 2.62, z, 0, 0, a - PI / 2), { layer: L.GOLD }); }
  for (let k = 0; k < 4; k++) pinnacle(W, new Frame(x + Math.cos(k * PI / 2) * 0.9, top + 26.2, z + Math.sin(k * PI / 2) * 0.9, 0), { s: 0.34, h: 5.5, rng });
  // ----- the beacon
  W.add(lathe([[0.001, 0], [2.5, 0], [2.5, 0.3], [2.0, 0.45], [1.7, 1.15], [2.05, 1.35], [2.05, 1.6], [0.001, 1.6]], 8, { smooth: false }), M(x, top, z), { layer: L.BLOCKS });
  const basket = [{ g: lathe([[0.001, 1.9], [0.7, 1.95], [1.55, 2.5], [1.85, 3.2], [2.05, 3.25], [2.0, 3.4], [1.72, 3.32], [1.45, 2.72], [0.001, 2.3]], 20, { smooth: false }), layer: L.IRON }];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    basket.push({ g: tube([V3(Math.cos(a) * 1.1, 1.58, Math.sin(a) * 1.1), V3(Math.cos(a) * 0.8, 1.95, Math.sin(a) * 0.8), V3(Math.cos(a) * 1.75, 2.8, Math.sin(a) * 1.75), V3(Math.cos(a) * 2.1, 3.6, Math.sin(a) * 2.1), V3(Math.cos(a) * 1.9, 4.2, Math.sin(a) * 1.9)], [0.09, 0.08, 0.08, 0.06, 0.02], 5), layer: L.IRON });
  }
  basket.push({ g: new THREE.TorusGeometry(2.07, 0.09, 6, 48), m: M(0, 3.6, 0, 0, PI / 2), layer: L.IRON });
  const holder = new THREE.Group();
  holder.position.set(x, top, z);
  W.scene.add(holder);
  const basketMesh = movingMesh(W, basket, holder);
  W.cyl(x, z, 2.5, top, top + 3.5, 'stone');
  const coals = W.mesh(coalGeo().clone(), { material: W.coalDead, matrix: M(x, top + 0.55, z, 0, 0, 0, 2.7, 2.2, 2.7), cast: false });
  const light = W.light({ kind: 'beacon', pos: V3(x, top + 6.6, z), color: [1.0, 0.47, 0.13], intensity: 520, radius: 95, flicker: 0.12, flame: 3.6, flameAt: V3(x, top + 3.0, z), embers: true, lit: false, shadow: false, haze: 1.5 });
  light.coals = coals;
  W.beacon = light;
  interactable(W, { id: 'beacon', pos: V3(x, top + 2.4, z), radius: 4.8, meshes: [basketMesh], enabled: () => !light.lit, prompt: () => 'Ignite the beacon of Vaelmorrow', use: (game) => { if (game) game.igniteBeacon(); else light.lit = true; } });
  W.minimap.towers.push([x, z, 14]);
}

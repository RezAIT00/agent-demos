// ---------------------------------------------------------------- Cathedral of the Last Flame
// Local frame: z = 0 at the entrance front, the altar wall at z = -84; +X is the cloister-less side.
const CATH = { len: 84, bay: 7, naveX: 8.4, aisleX: 16.2, spring: 22, rise: 8.4, wallTop: 31.6 };
const pierZ = (k) => -CATH.bay * k;

function cathLocalToWorld(x, y, z) { return cathedralFrame().pt(x, y, z); }

function buildCathedral(W) {
  const f = cathedralFrame();
  const rng = new RNG(1453);
  const { len, naveX, aisleX, spring, rise, wallTop } = CATH;
  const at = (x, y, z, ry = 0) => f.at(x, y, z, ry);
  const intId = W.interior(f.wx(0, -42), 15.2, f.wz(0, -42), 15.7, 16.4, 42.3, f.yaw, { sky: 0.07, haze: 0.0062, warm: 0.85, feather: 1.2, name: 'cathedral', reverb: 'cathedral' });
  W.cathedralInterior = intId;

  // ----- floor with the crypt stair cut through it
  const floorPiece = (x0, x1, z0, z1, layer = L.FLAG, y = 0.02, tint) => {
    W.add(box(x1 - x0, 0.3, z1 - z0, 0.01), f.mat((x0 + x1) / 2, y - 0.15, (z0 + z1) / 2), { layer, group: 'cathfloor', tint });
  };
  floorPiece(-aisleX, -2.4, -len, 0.8); floorPiece(2.4, aisleX, -len, 0.8);
  floorPiece(-2.4, 2.4, -69.6, 0.8);
  floorPiece(-2.4, -1.6, -80.4, -69.6); floorPiece(1.6, 2.4, -80.4, -69.6);
  floorPiece(-2.4, 2.4, -84, -80.4);
  floorPiece(-2.0, 2.0, -69.6, -0.4, L.MARBLE, 0.045, [0.62, 0.55, 0.5]);
  for (const s of [-1, 1]) floorPiece(s * 2.0 - 0.14, s * 2.0 + 0.14, -69.6, -0.4, L.GOLD, 0.052, [0.5, 0.42, 0.3]);

  // ----- nave piers, arcades and clerestory
  for (const s of [-1, 1]) {
    for (let k = 1; k <= 11; k++) {
      const pf = at(s * naveX, 0, pierZ(k));
      column(W, pf, { h: 9.2, r: 0.62, shafts: 8 });
      // vaulting shafts run up the nave face to the springing
      for (const [dx, dz, r] of [[-0.62, 0, 0.19], [-0.5, 0.34, 0.11], [-0.5, -0.34, 0.11]]) {
        W.add(lathe([[r, 0], [r, spring - 9.2]], 8, { smooth: true }), f.mat(s * naveX + s * dx, 9.2, pierZ(k) + dz), { layer: L.DRESSED });
      }
      W.add(lathe([[0.2, 0], [0.34, 0.25], [0.6, 0.55], [0.62, 0.72], [0.2, 0.74]], 8, { smooth: false }), f.mat(s * (naveX - 0.6), spring - 0.75, pierZ(k)), { layer: L.DRESSED });
      if (k % 2 === 1) {
        // a saint's bracket and torch on alternate piers
        torch(W, at(s * (naveX - 1.12), 3.3, pierZ(k), -s * PI / 2), { intensity: 10, radius: 10, interior: intId, lit: k % 4 === 1, shadow: false });
      }
    }
    for (let k = 0; k < 12; k++) {
      const zc = pierZ(k) - 3.5;
      const wf = at(s * naveX, 0, zc, -s * PI / 2); // +Z of this frame faces the nave
      // the wall above the arcade, its lower edge following the arch
      const arch = archPts(7.0, 4.7, 14);
      const shape = new THREE.Shape();
      shape.moveTo(-3.52, 9.15);
      shape.lineTo(-3.52, wallTop); shape.lineTo(3.52, wallTop); shape.lineTo(3.52, 9.15);
      for (let i = arch.length - 1; i >= 0; i--) shape.lineTo(arch[i].x * 0.995, 9.15 + arch[i].y);
      const clere = { x: 0, y: 19.0, w: 3.0, jamb: 5.2, rise: 3.0 };
      const hole = new THREE.Path(); hole.setFromPoints(openingOutline(clere, 10));
      shape.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(shape, { depth: 1.0, bevelEnabled: false, curveSegments: 1 });
      g.translate(0, 0, -0.5);
      W.add(g, wf.m, { layer: L.ASHLAR, tint: [0.96, 0.94, 0.92] });
      for (const face of [1, -1]) {
        for (let i = 0; i < 3; i++) archMold(W, wf, { x: 0, y: 9.15, w: 6.0 + i * 0.36, jamb: 0, rise: 4.1 + i * 0.22, z: face * (0.52 + i * 0.015), face, width: 0.2, proj: 0.2 - i * 0.04, jambs: false, detail: i ? 1 : 0 });
      }
      windowUnit(W, wf, { ...clere, t: 1.0, lights: 2, broken: s < 0 ? 0.1 : (rng.chance(0.3) ? 0.62 : 0.18), seed: k * 7 + s + 3, mw: 0.28 });
      // triforium: a blind gallery of three little arches
      for (let j = -1; j <= 1; j++) {
        const x = j * 1.95;
        W.add(extrudeXY(openingOutline({ x: 0, y: 0, w: 1.35, jamb: 1.95, rise: 0.95 }, 8), 0.05), wf.mat(x, 14.5, 0.505), { layer: L.IRON, tint: [0.035, 0.032, 0.03], detail: 1, cast: false });
        archMold(W, wf, { x, y: 14.5, w: 1.35, jamb: 1.95, rise: 0.95, z: 0.53, width: 0.16, proj: 0.24, detail: 1 });
        for (const c of [-0.8, 0.8]) W.add(lathe([[0.1, 0], [0.07, 0.1], [0.07, 1.85], [0.13, 2.0]], 7), wf.mat(x + c, 14.5, 0.68), { layer: L.MARBLE, tint: [0.45, 0.4, 0.38], detail: 2 });
      }
      for (const y of [14.2, 17.9, spring - 0.1]) stringCourse(W, wf.pt(-3.5, y, 0.5), wf.pt(3.5, y, 0.5), wf.dir(0, 0, 1), { size: y > 20 ? 0.3 : 0.24, detail: y > 20 ? 0 : 1 });
    }
    // arcade responds at both ends
    for (const z of [-0.35, -len + 0.7]) column(W, at(s * naveX, 0, z), { h: 9.2, r: 0.5, shafts: 6 });
  }

  // ----- high vault and aisle vaults
  for (let k = 0; k < 12; k++) {
    const zc = pierZ(k) - 3.5;
    groinVault(W, at(0, 0, zc), { w: 2 * (naveX - 0.5), d: 7, spring, rise, damage: k === 4 ? 0.17 : (k === 9 ? 0.1 : 0), ribR: 0.2 });
    for (const s of [-1, 1]) {
      groinVault(W, at(s * 12.15, 0, zc), { w: 6.7, d: 7, spring: 9.2, rise: 3.5, ribR: 0.12, damage: (k === 6 && s > 0) ? 0.2 : 0, detail: 0 });
    }
  }

  // ----- aisle walls with their windows
  for (const s of [-1, 1]) {
    for (let k = 0; k < 12; k++) {
      const zc = pierZ(k) - 3.5;
      const wf = at(s * aisleX, 0, zc, s * PI / 2); // +Z outward
      const isDoor = s < 0 && k === 6;
      const isTower = k === 0;
      if (isTower) continue;
      const win = isDoor ? { x: 0, y: 0, w: 2.7, jamb: 3.0, rise: 2.0 } : { x: 0, y: 3.4, w: 2.4, jamb: 4.4, rise: 2.2 };
      const openings = [win];
      if (isDoor) openings.push({ type: 'circle', x: 0, y: 8.6, r: 1.1 });
      wallSeg(W, wf, { w: 7.04, h: 14.2, t: 1.3, openings });
      if (isDoor) {
        for (let i = 0; i < 3; i++) for (const face of [1, -1]) archMold(W, wf, { x: 0, y: 0, w: 2.8 + i * 0.5, jamb: 3.0, rise: 2.0 + i * 0.28, z: face * (0.66 + i * 0.06), face, width: 0.24, proj: 0.16 });
        roseWindow(W, wf, { y: 8.6, r: 1.1, t: 1.3, broken: 0.3, seed: 31 });
      } else windowUnit(W, wf, { ...win, t: 1.3, lights: 2, broken: rng.chance(0.25) ? 0.65 : 0.12, seed: k * 11 + s + 40 });
      stringCourse(W, wf.pt(-3.5, 2.9, 0.65), wf.pt(3.5, 2.9, 0.65), wf.dir(0, 0, 1), { size: 0.3, detail: 1 });
      corbelRow(W, wf.pt(-3.5, 13.85, 0.62), wf.pt(3.5, 13.85, 0.62), wf.dir(0, 0, 1), { spacing: 0.95, proj: 0.34, height: 0.5, rng });
      crenels(W, wf.pt(-3.5, 14.2, 0.5), wf.pt(3.5, 14.2, 0.5), { out: wf.dir(0, 0, 1), mw: 0.8, gw: 0.6, mh: 0.7, sill: 0.5, th: 0.4, damage: 0.1, rng, collide: false });
    }
    for (let k = 1; k <= 11; k++) {
      const z = pierZ(k);
      // inner responds against the outer wall
      for (const [dx, r] of [[0, 0.3], [0.05, 0.16]]) { W.add(lathe([[r, 0], [r, 9.4]], 8, { smooth: true }), f.mat(s * (aisleX - 0.72 - dx), 0, z + (dx ? 0.32 : 0)), { layer: L.DRESSED, detail: 1 }); }
    }
    // the great buttresses and the flyers that carry the high vault
    for (let k = 1; k <= 12; k++) {
      const z = pierZ(k) + (k === 12 ? 0.9 : 0);
      const doorSide = s < 0 && (k === 6 || k === 7);
      buttress(W, at(s * (aisleX + 0.55), 0, z, s * PI / 2), { w: 1.35, d: 1.5, h: 13.2, stages: 3, cap: false, collide: !doorSide });
      const px = s * 22.4;
      W.add(chamferBox(2.9, 1.0, 2.2, 0.16), f.mat(px, 0.5, z), { layer: L.BLOCKS });
      W.add(chamferBox(2.4, 17.2, 1.5, 0.12), f.mat(px, 9.4, z), { layer: L.ASHLAR });
      for (const y of [8.2, 13.6, 17.9]) W.add(chamferBox(2.75, 0.36, 1.85, 0.14), f.mat(px, y, z), { layer: L.DRESSED });
      W.fbox(f, px, 9, z, 1.3, 9, 0.9, 'stone');
      pinnacle(W, at(px + s * 0.45, 18.0, z), { s: 0.95, h: 7.4, rng });
      pinnacle(W, at(px - s * 0.65, 18.0, z), { s: 0.5, h: 3.4, rng, detail: 1 });
      if (k % 2 === 0) placeStatue(W, 'gargoyle' + (k % 4 ? 0 : 1), f.mat(px + s * 1.15, 16.4, z, s * PI / 2, 0, 0, 1.15), { lodDist: 30 });
      const broken = s > 0 && k === 5;
      if (!broken) {
        flyingButtress(W, f.pt(px - s * 1.0, 19.4, z), f.pt(s * (naveX + 0.5), 27.8, z), { t: 0.72, depth: 1.05, rng });
        flyingButtress(W, f.pt(px - s * 1.05, 14.4, z), f.pt(s * (naveX + 0.5), 20.6, z), { t: 0.62, depth: 0.75, rng });
      } else {
        W.add(box(2.6, 0.8, 0.7, 0.1), f.mat(px - s * 2.1, 18.8, z, 0, 0, s * -0.55), { layer: L.ASHLAR });
        rubblePile(W, f.wx(s * 24.6, z), 0, f.wz(s * 24.6, z), 2.4, 34, { rng, size: 0.7 });
      }
      // lesser pinnacles along the clerestory parapet
      pinnacle(W, at(s * (naveX + 0.72), wallTop, z), { s: 0.55, h: 4.2, rng, detail: 0 });
    }
    // clerestory parapet and high cornice
    const a = f.pt(s * (naveX + 0.5), wallTop - 0.35, 0), b = f.pt(s * (naveX + 0.5), wallTop - 0.35, -len);
    corbelRow(W, a, b, f.dir(s, 0, 0), { spacing: 1.0, proj: 0.45, height: 0.62, rng, detail: 1 });
    crenels(W, f.pt(s * (naveX + 0.72), wallTop + 0.15, 0), f.pt(s * (naveX + 0.72), wallTop + 0.15, -len), { out: f.dir(s, 0, 0), mw: 0.75, gw: 0.65, mh: 0.75, sill: 0.45, th: 0.36, damage: 0.12, rng, collide: false });
    // lean-to roofs over the aisles
    {
      const T = new Tris();
      const P = (x, y, z) => V3(s * x, y, z);
      for (let k = 1; k < 12; k++) {
        if (s > 0 && k === 6) continue;
        const z0 = pierZ(k), z1 = pierZ(k + 1);
        T.quad(P(aisleX + 0.3, 14.15, z0), P(aisleX + 0.3, 14.15, z1), P(naveX + 0.45, 17.6, z1), P(naveX + 0.45, 17.6, z0), V3(s * 0.4, 1, 0));
      }
      W.add(T.geo(), f.m, { layer: L.SLATE, tint: [0.62, 0.64, 0.7], group: 'cathroof' });
    }
  }
  // ----- the steep roof, holed where the vault below has fallen
  gableRoof(W, at(0, wallTop + 0.3, -len / 2), { w: 2 * naveX + 0.6, d: len, rise: 12.2, damage: 0.55, over: 0.4, rng, slates: true });
  W.add(box(0.34, 0.5, len, 0.08), f.mat(0, wallTop + 12.55, -len / 2), { layer: L.IRON });
  for (let z = -3; z > -len; z -= 2.4) W.inst('finial', finialGeo(), f.mat(0, wallTop + 12.7, z, 0, 0, 0, 0.75), { detail: 1 });
  // a needle fleche over the crossing
  {
    const fz = -56;
    W.add(prism(8, 2.3, 2.1, 5.0), f.mat(0, wallTop + 9.6, fz), { layer: L.SLATE });
    W.add(prism(8, 2.45, 2.45, 0.4), f.mat(0, wallTop + 14.6, fz), { layer: L.DRESSED });
    W.add(prism(8, 2.0, 0.08, 21, { noBottom: true }), f.mat(0, wallTop + 15.0, fz), { layer: L.SLATE, tint: [0.55, 0.6, 0.68] });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + PI / 8;
      crocketLine(W, f.pt(Math.cos(a) * 1.95, wallTop + 15.2, fz + Math.sin(a) * 1.95), f.pt(Math.cos(a) * 0.1, wallTop + 35.6, fz + Math.sin(a) * 0.1), f.dir(Math.cos(a), 0.2, Math.sin(a)), 15, 0.5, rng, 1);
      pinnacle(W, at(Math.cos(a) * 2.5, wallTop + 14.4, fz + Math.sin(a) * 2.5), { s: 0.34, h: 3.8, rng, detail: 1 });
    }
    W.add(lathe([[0.001, 0], [0.2, 0.05], [0.07, 0.4], [0.05, 3.2], [0.001, 3.8]], 8), f.mat(0, wallTop + 35.7, fz), { layer: L.GOLD });
    W.add(box(1.6, 0.1, 0.1, 0.02), f.mat(0, wallTop + 37.8, fz), { layer: L.GOLD });
  }

  buildCathedralFacade(W, f, rng, intId);
  buildCathedralAltarWall(W, f, rng, intId);
  buildCathedralFurnishings(W, f, rng, intId);
  buildCrypt(W, f, rng);
  buildToppledSaint(W, f, rng, intId);

  // what the window-light pass needs to know
  const dl = V3(-0.40, 0.46, -0.80).normalize();
  const dw = f.dir(dl.x, dl.y, dl.z).normalize();
  const inv = new THREE.Matrix4().copy(f.m).invert();
  W.windowInfo = { worldToLocal: inv, dirLocal: dl, dirWorld: dw, color: new THREE.Color(0, 0, 0), box: new THREE.Vector4(16.0, 31.5, -84, 1.0), center: f.pt(0, 15, -44), radius: 50 };
  W.minimap.buildings.push({ x: f.wx(0, -42), z: f.wz(0, -42), w: 2 * aisleX, d: len, yaw: f.yaw, ruin: 0, kind: 'cathedral' });
  for (const s of [-1, 1]) W.minimap.buildings.push({ x: f.wx(s * 12.8, -2.6), z: f.wz(s * 12.8, -2.6), w: 8.6, d: 8.6, yaw: f.yaw, ruin: 0, kind: 'tower' });
}

function buildCathedralFacade(W, f, rng, intId) {
  const front = f.at(0, 0, 0.35);
  const portal = { x: 0, y: 0, w: 6.4, jamb: 5.2, rise: 4.4 };
  const openings = [portal, { type: 'circle', x: 0, y: 20.4, r: 4.2 }];
  for (const s of [-1, 1]) openings.push({ x: s * 7.0, y: 13.2, w: 1.7, jamb: 5.6, rise: 1.8 });
  wallSeg(W, front, { w: 17.8, h: 31.6, t: 1.5, openings, layer: L.ASHLAR });
  gableWall(W, f.at(0, 31.6, 0.35), { w: 18.6, h: 13.4, t: 1.0, openings: [{ type: 'circle', x: 0, y: 4.4, r: 1.7 }] });
  roseWindow(W, f.at(0, 31.6, 0.35), { y: 4.4, r: 1.7, t: 1.0, broken: 0.5, seed: 51 });
  roseWindow(W, front, { y: 20.4, r: 4.2, t: 1.5, broken: 0.14, seed: 52 });
  for (const s of [-1, 1]) windowUnit(W, front, { x: s * 7.0, y: 13.2, w: 1.7, jamb: 5.6, rise: 1.8, t: 1.5, lights: 1, broken: 0.3, seed: 60 + s });
  // five orders of archivolt stepping out from the doors, on jamb shafts
  for (let i = 0; i < 5; i++) {
    const w = 6.55 + i * 0.7, r = 4.4 + i * 0.42, z = 0.78 + i * 0.22;
    archMold(W, front, { x: 0, y: 0, w, jamb: 5.2, rise: r, z, width: 0.34, proj: 0.26, jambs: false });
    for (const s of [-1, 1]) {
      W.add(lathe([[0.26, 0], [0.18, 0.35], [0.14, 0.5], [0.14, 4.6], [0.2, 4.75], [0.3, 5.2]], 8, { smooth: false }), front.mat(s * (w / 2 + 0.16), 0, z + 0.14), { layer: i % 2 ? L.MARBLE : L.DRESSED, tint: i % 2 ? [0.4, 0.34, 0.32] : null || [1, 1, 1] });
      W.add(box(0.62, 0.34, 0.5, 0.07), front.mat(s * (w / 2 + 0.16), 5.36, z), { layer: L.DRESSED, detail: 1 });
    }
    // little carved figures ride the voussoirs
    const pts = archPts(w + 0.34, r + 0.17, 18);
    for (let k = 3; k < pts.length - 3; k += 3) W.inst('crocket', crocketGeo(), front.mat(pts[k].x, 5.2 + pts[k].y, z + 0.2, 0, 0, Math.atan2(pts[k].x, 3) * -0.9, 0.36), { detail: 2, cast: false });
  }
  for (const s of [-1, 1]) W.fbox(front, s * 4.9, 2.8, 1.1, 1.4, 2.8, 0.75, 'stone');
  // steep gable over the portal
  for (const s of [-1, 1]) {
    const a = V3(s * 6.2, 8.6, 1.75), b = V3(0, 16.4, 1.75);
    W.add(box(0.5, 1, 0.5, 0.08), new THREE.Matrix4().multiplyMatrices(front.m, MAlong(a, b)), { layer: L.DRESSED });
    crocketLine(W, front.pt(s * 6.1, 8.9, 1.9), front.pt(0, 16.8, 1.9), front.dir(s * 0.8, 0.6, 0), 11, 0.55, rng, 1);
    pinnacle(W, f.at(s * 6.75, 0, 2.0), { s: 0.95, h: 15.5, rng, shaft: 0.62 });
    W.fbox(f, s * 6.75, 4, 2.0, 0.5, 4, 0.5, 'stone');
  }
  W.inst('finial', finialGeo(), front.mat(0, 16.5, 1.75, 0, 0, 0, 1.4), { detail: 0 });
  // the gallery of keepers: niches with hooded figures
  for (let i = -3; i <= 3; i++) {
    const x = i * 2.35;
    if (Math.abs(i) < 1) continue;
    W.add(extrudeXY(openingOutline({ x: 0, y: 0, w: 1.3, jamb: 2.0, rise: 0.9 }, 8), 0.06), front.mat(x, 10.95, 0.78), { layer: L.IRON, tint: [0.03, 0.028, 0.027], cast: false, detail: 1 });
    archMold(W, front, { x, y: 10.95, w: 1.35, jamb: 2.0, rise: 0.9, z: 0.82, width: 0.2, proj: 0.34 });
    if (!(i === 2)) placeStatue(W, 'mourner', front.mat(x, 11.0, 1.02, rng.jitter(0.15), 0, 0, 0.92), { lodDist: 28 });
    W.inst('corbel', corbelGeo(), front.mat(x, 10.9, 0.74, 0, 0, 0, 0.55, 0.8, 0.6), { detail: 0 });
  }
  for (const y of [10.45, 14.9, 31.4]) stringCourse(W, front.pt(-8.9, y, 0.75), front.pt(8.9, y, 0.75), front.dir(0, 0, 1), { size: 0.42 });
  for (const s of [-1, 1]) buttress(W, f.at(s * 8.8, 0, 1.05), { w: 1.5, d: 2.0, h: 29, stages: 4, pinH: 7.5 });
  paving(W, [[f.wx(0, 1), f.wz(0, 1)], [f.wx(0, 9), f.wz(0, 9)]], 15, { layer: L.FLAG, y: 0.03, ragged: 0.3 });
  makeDoor(W, 'cathedral-doors', {
    duration: 3.6, label: 'the cathedral doors', radius: 4.2, sound: 'bigdoor', tone: 0.52, center: f.pt(0, 1.5, 1.6),
    leaves: [
      { x: f.wx(-3.2, -0.15), z: f.wz(-3.2, -0.15), yaw: f.yaw, w: 3.19, h: 9.45, rise: 4.25, span: 6.4, open: PI * 0.46 },
      { x: f.wx(3.2, -0.15), z: f.wz(3.2, -0.15), yaw: f.yaw + PI, w: 3.19, h: 9.45, rise: 4.25, span: 6.4, open: -PI * 0.46 },
    ],
  });
  // ----- the twin towers
  for (const s of [-1, 1]) {
    const cx = s * 12.85, cz = -2.75;
    const ruined = s > 0;
    const faces = [
      { fr: f.at(cx, 0, cz + 3.9), outer: true },
      { fr: f.at(cx, 0, cz - 3.9, PI), outer: false },
      { fr: f.at(cx - 3.9, 0, cz, -PI / 2), outer: s < 0 },
      { fr: f.at(cx + 3.9, 0, cz, PI / 2), outer: s > 0 },
    ];
    faces.forEach((face, fi) => {
      const towardNave = (s < 0 && fi === 3) || (s > 0 && fi === 2);
      const towardAisle = fi === 1;
      const lower = [];
      if (towardNave || towardAisle) lower.push({ x: 0, y: 0, w: 4.4, jamb: 4.8, rise: 3.2 });
      else lower.push({ x: 0, y: 4.2, w: 1.6, jamb: 4.0, rise: 1.5 });
      wallSeg(W, face.fr, { w: 8.6, h: 16, t: 0.9, openings: lower });
      if (!(towardNave || towardAisle)) windowUnit(W, face.fr, { ...lower[0], t: 0.9, lights: 1, broken: 0.3, seed: fi * 3 + s + 70 });
      else for (const side of [1, -1]) archMold(W, face.fr, { ...lower[0], z: side * 0.47, face: side, width: 0.3, proj: 0.2 });
      const mid = [{ x: -1.55, y: 4.5, w: 1.25, jamb: 6.2, rise: 1.4 }, { x: 1.55, y: 4.5, w: 1.25, jamb: 6.2, rise: 1.4 }];
      wallSeg(W, face.fr.at(0, 16, 0), { w: 8.4, h: 17, t: 0.85, openings: mid, collide: false });
      for (const m of mid) { windowUnit(W, face.fr.at(0, 16, 0), { ...m, t: 0.85, lights: 1, glass: null, faces: [1] }); W.add(box(1.25, 7.2, 0.06, 0.01), face.fr.mat(m.x, 20.5 + 3.7, -0.2), { layer: L.IRON, tint: [0.03, 0.03, 0.035], cast: false }); }
      // belfry stage: tall open lancets with louvres
      const bell = { x: 0, y: 2.6, w: 3.3, jamb: 7.4, rise: 3.0 };
      const jag = ruined ? (() => { const pts = []; for (let i = 10; i >= 0; i--) pts.push([-4.1 + i * 0.82, 7 + Math.max(0, fbm3(i * 0.8 + fi * 5, 1.3, 0.2, 3) + 0.45) * 8]); return pts; })() : null;
      wallSeg(W, face.fr.at(0, 33, 0), { w: 8.2, h: ruined ? 14 : 15.5, t: 0.8, openings: ruined ? [{ ...bell, jamb: 2.6, rise: 2.0 }] : [bell], top: jag, collide: false });
      if (!ruined) {
        windowUnit(W, face.fr.at(0, 33, 0), { ...bell, t: 0.8, lights: 2, glass: null, faces: [1] });
        for (let y = 3.2; y < 9.6; y += 0.85) W.add(box(3.1, 0.08, 0.5, 0.015), face.fr.mat(0, 33 + y, 0.05, 0, 0.62, 0), { layer: L.WOOD, tint: [0.3, 0.26, 0.22], detail: 1 });
        gableWall(W, face.fr.at(0, 48.5, 0.05), { w: 5.2, h: 5.2, t: 0.45 });
      }
      for (const y of [16, 33]) stringCourse(W, face.fr.pt(-4.35, y, 0.45), face.fr.pt(4.35, y, 0.45), face.fr.dir(0, 0, 1), { size: 0.48 });
      if (!ruined) { corbelRow(W, face.fr.pt(-4.1, 48.2, 0.4), face.fr.pt(4.1, 48.2, 0.4), face.fr.dir(0, 0, 1), { spacing: 0.9, proj: 0.55, height: 0.7, rng }); crenels(W, face.fr.pt(-4.3, 48.7, 0.55), face.fr.pt(4.3, 48.7, 0.55), { out: face.fr.dir(0, 0, 1), mw: 0.8, gw: 0.6, mh: 0.8, sill: 0.6, th: 0.4, rng, collide: false }); }
    });
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const px = cx + dx * 4.15, pz = cz + dz * 4.15;
      const inner = dz < 0 && dx === -s;
      // clasping corner buttresses
      for (let k = 0; k < 3; k++) {
        const hh = [16, 17, 15.5][k], y = [0, 16, 33][k], sz = 1.5 - k * 0.2;
        if (ruined && k === 2) continue;
        W.add(chamferBox(sz, hh, sz, 0.14), f.mat(px, y + hh / 2, pz), { layer: L.BLOCKS });
        W.add(chamferBox(sz + 0.35, 0.4, sz + 0.35, 0.14), f.mat(px, y + hh, pz), { layer: L.DRESSED });
      }
      if (!inner) W.fbox(f, px, 8, pz, 0.75, 8, 0.75, 'stone');
      pinnacle(W, f.at(px, ruined ? 33.2 : 48.7, pz), { s: ruined ? 0.7 : 0.95, h: ruined ? 3.5 : 10.5, rng });
    }
    if (!ruined) {
      W.add(prism(8, 4.1, 0.1, 27, { noBottom: true }), f.mat(cx, 49.2, cz), { layer: L.SLATE, tint: [0.55, 0.6, 0.68] });
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + PI / 8;
        crocketLine(W, f.pt(cx + Math.cos(a) * 3.9, 49.6, cz + Math.sin(a) * 3.9), f.pt(cx + Math.cos(a) * 0.15, 75.8, cz + Math.sin(a) * 0.15), f.dir(Math.cos(a), 0.2, Math.sin(a)), 17, 0.6, rng, 1);
      }
      W.add(lathe([[0.001, 0], [0.34, 0.1], [0.1, 0.7], [0.07, 3.0], [0.001, 4.2]], 8), f.mat(cx, 75.8, cz), { layer: L.GOLD });
      for (const y of [56, 64]) { const rr = 4.1 * (1 - (y - 49.2) / 27); W.add(prism(8, rr + 0.22, rr + 0.1, 0.34), f.mat(cx, y, cz), { layer: L.DRESSED }); }
    } else rubblePile(W, f.wx(cx + 5.8, cz + 3.5), 0, f.wz(cx + 5.8, cz + 3.5), 3.2, 80, { rng, size: 1.0, collide: true, heap: 1.4 });
    W.interior(f.wx(cx, cz), 7, f.wz(cx, cz), 3.7, 7.5, 3.7, f.yaw, { sky: 0.12, haze: 0.004, warm: 0.7, name: 'tower', reverb: 'cathedral' });
    W.add(box(7.4, 0.4, 7.4, 0.03), f.mat(cx, 16.1, cz), { layer: L.WOOD });
    W.add(box(7.4, 0.3, 7.4, 0.03), f.mat(cx, -0.12, cz), { layer: L.FLAG });
  }
  buildBell(W, f);
}

function buildBell(W, f) {
  const cx = -12.85, cz = -2.75;
  const yoke = f.pt(cx, 43.4, cz);
  const group = new THREE.Group();
  group.position.copy(yoke); group.rotation.y = f.yaw;
  W.scene.add(group);
  const swing = new THREE.Group();
  group.add(swing);
  movingMesh(W, [
    { g: lathe([[0.001, -0.35], [0.42, -0.4], [0.72, -0.7], [0.84, -1.3], [0.9, -2.0], [1.12, -2.55], [1.48, -2.92], [1.52, -3.05], [1.36, -3.04], [1.0, -2.55], [0.75, -1.5], [0.6, -0.75], [0.001, -0.55]], 28), layer: L.GOLD, tint: [0.62, 0.56, 0.42] },
    { g: new THREE.TorusGeometry(1.17, 0.05, 6, 36), m: M(0, -2.62, 0, 0, PI / 2), layer: L.GOLD },
    { g: new THREE.TorusGeometry(0.8, 0.045, 6, 36), m: M(0, -1.1, 0, 0, PI / 2), layer: L.GOLD },
    { g: box(3.2, 0.5, 0.55, 0.1), m: M(0, -0.05, 0), layer: L.WOOD, tint: [0.4, 0.3, 0.22] },
    { g: lathe([[0.06, -2.9], [0.05, -0.6]], 8), layer: L.IRON },
    { g: new THREE.SphereGeometry(0.2, 12, 9), m: M(0, -2.9, 0), layer: L.IRON },
    { g: new THREE.TorusGeometry(0.55, 0.05, 6, 24), m: M(1.62, -0.05, 0, PI / 2), layer: L.WOOD },
  ], swing);
  for (const s of [-1, 1]) W.add(box(0.4, 0.4, 7.2, 0.06), f.mat(cx + s * 1.9, 43.3, cz), { layer: L.WOOD });
  // the rope falls through the floors into the tower base
  const ropeTop = f.pt(cx + 1.6, 42.8, cz - 0.55);
  const rg = new THREE.Group();
  rg.position.copy(ropeTop);
  W.scene.add(rg);
  const rope = movingMesh(W, [
    { g: tube([V3(0, 0, 0), V3(0.03, -14, 0.02), V3(0, -28, 0), V3(0.02, -41.2, 0)], 0.055, 6), layer: L.PLASTER, tint: [0.42, 0.32, 0.18] },
    { g: lathe([[0.001, 0], [0.12, 0.06], [0.15, 0.5], [0.1, 0.86], [0.06, 0.9]], 9), m: M(0.02, -41.75, 0), layer: L.PLASTER, tint: [0.3, 0.07, 0.05] },
  ], rg);
  W.bell = { swing, rope: rg, ropeY: ropeTop.y, ringT: -99, pos: yoke.clone().add(V3(0, -2, 0)) };
  const ropeEnd = V3(ropeTop.x, 1.6, ropeTop.z);
  interactable(W, { id: 'bell', pos: ropeEnd, radius: 3.4, meshes: [rope], prompt: () => 'Pull the rope — toll the bell', use: (game) => { if (game) game.ringBell(); } });
}
function poseBell(W, t) {
  const b = W.bell;
  if (!b) return;
  const k = t - b.ringT;
  let a = 0, pull = 0;
  if (k >= 0 && k < 16) { a = 0.62 * Math.exp(-k / 5.2) * Math.sin(k * 2.9); pull = Math.exp(-k / 3.5) * Math.max(0, Math.sin(k * 2.9)) * 0.45; }
  b.swing.rotation.x = a;
  b.rope.position.y = b.ropeY - pull;
  b.rope.updateMatrixWorld(true);
  b.swing.updateMatrixWorld(true);
}

function buildCathedralAltarWall(W, f, rng, intId) {
  const { len, aisleX, wallTop } = CATH;
  const wall = f.at(0, 0, -len - 0.55); // +Z faces into the nave
  const openings = [{ type: 'circle', x: 0, y: 20.6, r: 6.3 }];
  for (let k = 0; k < 5; k++) openings.push({ x: -5.76 + 2.88 * k, y: 4.6, w: 1.8, jamb: 5.8, rise: 2.0 });
  wallSeg(W, wall, { w: 17.8, h: wallTop, t: 1.4, openings, collH: wallTop });
  roseWindow(W, wall, { y: 20.6, r: 6.3, t: 1.4, broken: 0.02, seed: 7 });
  for (let k = 0; k < 5; k++) {
    windowUnit(W, wall, { x: -5.76 + 2.88 * k, y: 4.6, w: 1.8, jamb: 5.8, rise: 2.0, t: 1.4, lights: 1, broken: k === 4 ? 0.4 : 0.04, seed: 80 + k, mw: 0.24, hood: false });
  }
  for (let k = 0; k <= 5; k++) W.add(lathe([[0.2, 0], [0.13, 0.2], [0.13, 6.3], [0.26, 6.6]], 8), wall.mat(-7.2 + 2.88 * k, 4.4, 0.86), { layer: L.MARBLE, tint: [0.42, 0.35, 0.34] });
  // a great enclosing arch gathers rose and lancets together
  for (let i = 0; i < 2; i++) archMold(W, wall, { x: 0, y: 3.6, w: 15.0 + i * 0.6, jamb: 17.0, rise: 10.2 + i * 0.35, z: 0.78 + i * 0.1, width: 0.34, proj: 0.28 });
  for (const y of [3.9, 13.35]) stringCourse(W, wall.pt(-8.9, y, 0.7), wall.pt(8.9, y, 0.7), wall.dir(0, 0, 1), { size: 0.4 });
  gableWall(W, f.at(0, wallTop, -len - 0.55, 0), { w: 18.6, h: 13.4, t: 1.1 });
  // aisle ends with their own lancets
  for (const s of [-1, 1]) {
    const af = f.at(s * 12.55, 0, -len - 0.55);
    const win = { x: 0, y: 3.4, w: 2.4, jamb: 4.4, rise: 2.2 };
    wallSeg(W, af, { w: 7.7, h: 14.2, t: 1.4, openings: [win] });
    windowUnit(W, af, { ...win, t: 1.4, lights: 2, broken: 0.2, seed: 90 + s });
    crenels(W, af.pt(-3.8, 14.2, -0.45), af.pt(3.8, 14.2, -0.45), { out: af.dir(0, 0, -1), mw: 0.8, gw: 0.6, mh: 0.7, sill: 0.5, th: 0.4, rng, collide: false });
    buttress(W, f.at(s * 8.9, 0, -len - 1.1, PI), { w: 1.6, d: 2.8, h: 30, stages: 4, pinH: 7.8 });
    buttress(W, f.at(s * (aisleX + 0.2), 0, -len - 1.1, PI + s * -0.7), { w: 1.35, d: 1.8, h: 13, stages: 3, cap: true, pinH: 4 });
  }
}

function candelabrumGeo() {
  return lib('candelabrum', () => {
    const parts = [
      { g: lathe([[0.001, 0], [0.46, 0], [0.36, 0.09], [0.14, 0.2], [0.07, 0.42], [0.11, 0.5], [0.055, 0.6], [0.05, 1.3], [0.12, 1.38], [0.05, 1.48], [0.045, 2.1], [0.1, 2.16], [0.001, 2.2]], 10, { smooth: false }), layer: L.GOLD },
    ];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      const x = Math.cos(a) * 0.46, z = Math.sin(a) * 0.46;
      parts.push({ g: tube([V3(0, 1.62, 0), V3(x * 0.6, 1.6, z * 0.6), V3(x, 1.82, z), V3(x, 2.02, z)], 0.024, 5), layer: L.GOLD });
      parts.push({ g: lathe([[0.001, 0], [0.075, 0.015], [0.085, 0.05], [0.03, 0.06]], 9), m: M(x, 2.0, z), layer: L.GOLD });
      parts.push({ g: candleGeo(), m: M(x, 2.05, z, 0, 0, 0, 0.03, 0.26, 0.03), layer: L.BONE, tint: [1.1, 1.0, 0.8], keepMat: false });
    }
    parts.push({ g: lathe([[0.001, 0], [0.09, 0.015], [0.1, 0.06], [0.04, 0.07]], 10), m: M(0, 2.18, 0), layer: L.GOLD });
    parts.push({ g: candleGeo(), m: M(0, 2.23, 0, 0, 0, 0, 0.042, 0.4, 0.042), layer: L.BONE, tint: [1.1, 1.0, 0.8] });
    return mergeParts(parts);
  });
}

function organGeo(W, f, rng) {
  // a swallow's-nest organ clinging to the nave wall
  const x = CATH.naveX - 0.55, z = -59.5;
  const of = f.at(x, 0, z, -PI / 2); // +Z into the nave, X along the nave
  const oak = (g, m, tint) => W.add(g, m, { layer: L.WOOD, tint: tint || [0.52, 0.38, 0.26], group: 'organ' });
  for (let k = 0; k < 5; k++) {
    const ww = 3.6 + k * 1.05, dd = 0.5 + k * 0.36;
    oak(prism(8, ww * 0.32, ww * 0.5, 0.6), of.mat(0, 10.6 + k * 0.6, 0.1, 0, 0, 0, 1.35, 1, dd / (ww * 0.5)));
    W.add(box(ww * 1.34, 0.1, dd * 1.9, 0.02), of.mat(0, 11.2 + k * 0.6, 0.1), { layer: L.GOLD, tint: [0.45, 0.36, 0.2], group: 'organ', detail: 1 });
  }
  W.inst('finial', finialGeo(), of.mat(0, 10.7, 0.5, 0, PI, 0, 1.2), { detail: 0 });
  oak(box(9.8, 0.3, 3.2, 0.06), of.mat(0, 13.75, 1.2));
  for (let i = -16; i <= 16; i++) oak(lathe([[0.045, 0], [0.075, 0.22], [0.04, 0.44], [0.065, 0.6], [0.04, 0.9]], 6), of.mat(i * 0.295, 13.9, 2.72));
  oak(box(9.8, 0.14, 0.18, 0.04), of.mat(0, 14.86, 2.72));
  // the case and its towers of pipes
  const towers = [{ x: -3.5, w: 1.9, base: 6.0, h: 5.0, z: 1.55 }, { x: 0, w: 2.5, base: 6.4, h: 6.9, z: 1.75 }, { x: 3.5, w: 1.9, base: 6.0, h: 5.0, z: 1.55 }, { x: -1.78, w: 1.3, base: 3.6, h: 3.0, z: 1.2 }, { x: 1.78, w: 1.3, base: 3.6, h: 3.0, z: 1.2 }];
  oak(box(9.4, 2.4, 1.0, 0.07), of.mat(0, 15.2, 0.85));
  for (const t of towers) {
    const n = Math.floor(t.w / 0.19);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5;
      const hh = t.h * (0.62 + 0.38 * (1 - Math.abs(u) * 2)) * rng.range(0.96, 1.03);
      const r = 0.062 + (hh / t.h) * 0.026;
      const bent = rng.chance(0.07);
      const pm = of.mat(t.x + u * t.w, 16.4, t.z + (0.5 - Math.abs(u)) * 0.35, 0, bent ? rng.jitter(0.14) : 0, bent ? rng.jitter(0.2) : 0);
      W.add(lathe([[0.001, 0], [r * 0.28, 0], [r, 0.45], [r, hh]], 9, { smooth: true }), pm, { layer: L.IRON, tint: [1.9, 1.85, 1.75], group: 'organ' });
      W.add(box(r * 1.5, 0.07, 0.03, 0.008), new THREE.Matrix4().multiplyMatrices(pm, M(0, 0.55, r)), { layer: L.IRON, tint: [0.05, 0.05, 0.05], group: 'organ', detail: 2 });
    }
    oak(box(t.w + 0.3, 0.36, 0.75, 0.08), of.mat(t.x, 16.3, t.z));
    for (const s of [-1, 1]) oak(box(0.17, t.h + 0.8, 0.4, 0.04), of.mat(t.x + s * (t.w / 2 + 0.07), 16.4 + t.h * 0.42, t.z - 0.15));
    pinnacle(W, of.at(t.x, 16.4 + t.h + 0.25, t.z - 0.45), { s: 0.38, h: 1.9, detail: 1, rng });
    archMold(W, of, { x: t.x, y: 16.4 + t.h * 0.72, w: t.w, jamb: 0.5, rise: t.w * 0.7, z: t.z + 0.28, width: 0.18, proj: 0.12, layer: L.GOLD, detail: 1 });
  }
}

function buildCathedralFurnishings(W, f, rng, intId) {
  organGeo(W, f, rng);
  // pews, some thrown aside
  for (let row = 0; row < 19; row++) {
    const z = -11.5 - row * 2.35;
    for (const s of [-1, 1]) {
      const nearStatue = z < -28.5 && z > -43;
      if (nearStatue && rng.chance(0.8)) continue;
      if (z < -55 && rng.chance(0.25)) continue;
      const wild = rng.chance(nearStatue ? 0.9 : 0.13);
      const x = s * 4.85 + (wild ? rng.jitter(0.7) : rng.jitter(0.06));
      const m = f.mat(x, wild && rng.chance(0.4) ? 0.42 : 0, z + (wild ? rng.jitter(0.5) : 0), wild ? rng.jitter(0.85) : rng.jitter(0.025), wild && rng.chance(0.5) ? rng.range(-1.5, -1.2) : 0, wild ? rng.jitter(0.16) : 0);
      W.inst('pew', pewGeo(), m, { detail: 1, color: tintRand(rng, 0.88, 0.22), far: 150 });
      if (!wild) W.fbox(f, x, 0.55, z - 0.08, 2.15, 0.55, 0.32, 'wood');
    }
  }
  // fallen stone where the vault has given way
  for (const [x, z, r, n] of [[-3.6, -31.5, 2.4, 70], [5.6, -24, 1.7, 36], [11.5, -45, 2.2, 52], [-12.8, -61, 1.5, 26], [4.4, -66, 1.2, 20]]) rubblePile(W, f.wx(x, z), 0, f.wz(x, z), r, n, { rng, size: 0.6, collide: Math.abs(x) > 8 });
  // candles: along the aisles, at the pier feet, on the steps
  let lit = 0;
  for (let k = 1; k <= 11; k++) for (const s of [-1, 1]) {
    const z = pierZ(k);
    if (k % 2 === (s > 0 ? 0 : 1)) {
      const p = f.pt(s * (CATH.naveX - 1.45), 0.05, z + 0.4);
      candleCluster(W, p.x, p.y, p.z, { count: 11 + (k % 3) * 3, radius: 0.42, interior: intId, intensity: 3.6, lightRadius: 7.5, lit: !(k === 5 || k === 8), shadow: k === 9 });
      lit++;
    }
    if (k % 3 === 0 && !(s < 0 && (k === 6))) {
      const p = f.pt(s * 15.0, 0.95, z - 3.4);
      W.add(chamferBox(1.1, 0.95, 2.0, 0.08), f.mat(s * 15.0, 0.47, z - 3.4), { layer: L.DRESSED });
      W.fbox(f, s * 15.0, 0.5, z - 3.4, 0.55, 0.5, 1.0, 'stone');
      candleCluster(W, p.x, p.y, p.z, { count: 9, radius: 0.34, interior: intId, intensity: 3.0, lightRadius: 6.5, lit: k !== 9 });
    }
  }
  // hanging coronas of iron
  for (const z of [-17.5, -45.5, -59.5]) {
    const top = f.pt(0, CATH.spring + CATH.rise - 0.6, z);
    const group = new THREE.Group();
    group.position.copy(top);
    W.scene.add(group);
    const drop = 19.2;
    const parts = chainMatrices(V3(0, 0, 0), V3(0, -(drop - 2.2), 0), 0.24).map((m) => ({ g: linkGeo(), m, layer: L.IRON, keepMat: true }));
    for (const [r, y] of [[1.9, -drop], [1.1, -drop + 0.95]]) {
      parts.push({ g: new THREE.TorusGeometry(r, 0.07, 6, 40), m: M(0, y, 0, 0, PI / 2), layer: L.IRON });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; parts.push({ g: tube([V3(0, -drop + 2.3, 0), V3(Math.cos(a) * r, y, Math.sin(a) * r)], 0.022, 4), layer: L.IRON }); }
    }
    const flames = [];
    for (const [r, y, n] of [[1.9, -drop, 18], [1.1, -drop + 0.95, 10]]) for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, h = 0.16 + (i % 3) * 0.05;
      parts.push({ g: candleGeo(), m: M(Math.cos(a) * r, y + 0.05, Math.sin(a) * r, 0, 0, 0, 0.032, h, 0.032), layer: L.BONE, tint: [1.1, 1.0, 0.84] });
      flames.push({ p: V3(Math.cos(a) * r, y + 0.1 + h * 1.14, Math.sin(a) * r), size: 0.065, local: true });
    }
    W.mesh(mergeParts(parts), { parent: group, noPointShadow: true, maxCascade: 1 });
    const light = W.light({ kind: 'candle', pos: top.clone().add(V3(0, -drop + 0.7, 0)), color: [1.0, 0.55, 0.2], intensity: 11, radius: 13, interior: intId, flicker: 0.07, flames, flameGroup: group, lit: z !== -45.5 });
    W.swingers.push(new Swinger(top, group, { amp: 0.012, speed: 0.74, phase: z, light, offset: V3(0, -drop + 0.7, 0) }));
  }
  // ----- the sanctuary: a raised platform with the crypt stair under the altar
  const piece = (x0, x1, z0, z1, y1, layer = L.MARBLE) => {
    W.add(chamferBox(x1 - x0, y1, z1 - z0, 0.04), f.mat((x0 + x1) / 2, y1 / 2, (z0 + z1) / 2), { layer, tint: [0.7, 0.66, 0.62], group: 'sanctuary' });
    W.fbox(f, (x0 + x1) / 2, y1 / 2, (z0 + z1) / 2, (x1 - x0) / 2, y1 / 2, (z1 - z0) / 2, 'stone', { tag: 'sanctuary' });
  };
  for (let k = 0; k < 3; k++) {
    const y = 0.2 * (k + 1), z0 = -69.9 + k * -0.45;
    piece(-7.6, -1.62, z0 - 0.45, z0, y); piece(1.62, 7.6, z0 - 0.45, z0, y);
  }
  piece(-7.6, -1.62, -83.2, -71.25, 0.6); piece(1.62, 7.6, -83.2, -71.25, 0.6);
  piece(-1.62, 1.62, -83.2, -79.6, 0.6);
  // the altar itself slides back on hidden runners
  const holder = new THREE.Group();
  holder.position.copy(f.pt(0, 0, 0)); holder.rotation.y = f.yaw;
  W.scene.add(holder);
  const slider = new THREE.Group();
  holder.add(slider);
  const altarParts = [
    { g: chamferBox(3.3, 0.16, 9.95, 0.05), m: M(0, 0.62, -74.65), layer: L.MARBLE, tint: [0.62, 0.58, 0.55] },
    { g: chamferBox(2.9, 0.95, 1.2, 0.08), m: M(0, 1.18, -76.6), layer: L.DRESSED },
    { g: chamferBox(3.25, 0.18, 1.45, 0.06), m: M(0, 1.74, -76.6), layer: L.MARBLE },
    { g: box(1.2, 0.02, 1.5, 0.004), m: M(0, 1.845, -76.6), layer: L.PLASTER, tint: [0.5, 0.07, 0.05] },
    { g: box(1.2, 0.7, 0.02, 0.004), m: M(0, 1.48, -75.86), layer: L.PLASTER, tint: [0.42, 0.055, 0.045] },
    { g: new THREE.TorusGeometry(0.28, 0.035, 8, 28), m: M(0, 1.2, -75.97), layer: L.GOLD },
    { g: lathe([[0.001, 0], [0.19, 0], [0.07, 0.1], [0.05, 0.4], [0.24, 0.56], [0.3, 0.8], [0.001, 0.62]], 14), m: M(0, 1.84, -76.6), layer: L.GOLD },
  ];
  for (let i = -2; i <= 2; i++) if (i) altarParts.push({ g: box(0.26, 0.6, 0.05, 0.012), m: M(i * 0.58, 1.2, -75.97), layer: L.DRESSED, tint: [0.6, 0.58, 0.55] });
  for (const s of [-1, 1]) altarParts.push({ g: lathe([[0.001, 0], [0.12, 0], [0.04, 0.06], [0.03, 0.5], [0.08, 0.54], [0.001, 0.56]], 9), m: M(s * 1.25, 1.83, -76.6), layer: L.GOLD });
  const altarMesh = movingMesh(W, altarParts, slider);
  const altarCol = W.box(0, 0.9, 0, 1.65, 0.95, 0.75, f.yaw, 'stone', { dynamic: true });
  const altarLid = W.box(0, 0.42, 0, 1.65, 0.28, 4.97, f.yaw, 'stone', { dynamic: true });
  const altarTopLight = candleCluster(W, f.wx(-0.9, -76.5), 1.84, f.wz(-0.9, -76.5), { count: 6, radius: 0.2, interior: intId, intensity: 3.4, lightRadius: 6.5, holder: false, lit: true });
  const altarTop2 = candleCluster(W, f.wx(0.9, -76.5), 1.84, f.wz(0.9, -76.5), { count: 6, radius: 0.2, interior: intId, intensity: 3.4, lightRadius: 6.5, holder: false, lit: true });
  const rest = [altarTopLight, altarTop2].map((l) => ({ l, base: l.pos.clone(), flames: l.flames.map((fl) => fl.p.clone()) }));
  const back = f.dir(0, 0, -1);
  const apply = (v) => {
    const slide = v * 6.6;
    // sinks a hand's breadth, then grinds back toward the great window
    slider.position.set(0, -Math.min(v * 8, 1) * 0.06, -slide);
    holder.updateMatrixWorld(true);
    altarCol.x = f.wx(0, -76.6 - slide); altarCol.z = f.wz(0, -76.6 - slide);
    altarCol.y0 = 0.1; altarCol.y1 = 1.85;
    altarLid.x = f.wx(0, -74.65 - slide); altarLid.z = f.wz(0, -74.65 - slide);
    for (const r of rest) {
      r.l.pos.copy(r.base).addScaledVector(back, slide);
      r.l.flames.forEach((fl, i) => fl.p.copy(r.flames[i]).addScaledVector(back, slide));
      r.l.flamesDirty = true;
    }
  };
  W.mech.add('crypt', { value: 0, duration: 4.2, apply, sound: 'stone', pos: f.pt(0, 1, -75) });
  // seven great candelabra: light them all and the way opens
  W.candelabra = [];
  const spots = [[-3.2, -71.8, 0], [3.2, -71.8, 0], [-5.4, -74.2, 0.6], [5.4, -74.2, 0.6], [-4.4, -80.4, 0.6], [4.4, -80.4, 0.6], [-6.4, -68.4, 0]];
  spots.forEach(([x, z, y], i) => {
    const holderG = new THREE.Group();
    holderG.position.copy(f.pt(x, y, z));
    W.scene.add(holderG);
    const mesh = movingMesh(W, candelabrumGeo().clone(), holderG);
    W.cyl(f.wx(x, z), f.wz(x, z), 0.42, y, y + 2.4, 'stone');
    const flames = [];
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; flames.push({ p: f.pt(x + Math.cos(a) * 0.46, y + 2.05 + 0.26 * 1.14 + 0.05, z + Math.sin(a) * 0.46), size: 0.085 }); }
    flames.push({ p: f.pt(x, y + 2.23 + 0.4 * 1.14 + 0.06, z), size: 0.11 });
    // the first two already burn
    const light = W.light({ kind: 'candle', pos: f.pt(x, y + 2.9, z), color: [1.0, 0.58, 0.22], intensity: 9.5, radius: 10.5, interior: intId, flicker: 0.11, flames, lit: false, shadow: i < 2, haze: 1.2 });
    W.candelabra.push(light);
    interactable(W, {
      id: 'candelabrum-' + i, pos: f.pt(x, y + 1.5, z), radius: 2.7, meshes: [mesh],
      enabled: () => !light.lit, prompt: () => `Light the great candelabrum  (${W.candelabra.filter((c) => c.lit).length} of ${W.candelabra.length} burn)`,
      use: (game) => { light.lit = true; if (game) game.onCandle(light); },
    });
  });
}

function buildCrypt(W, f, rng) {
  const Y = -5.6;
  const id = W.interior(f.wx(0, -84.5), -2.9, f.wz(0, -84.5), 7.4, 2.95, 7.6, f.yaw, { sky: 0.0, haze: 0.012, warm: 0.7, feather: 0.7, name: 'crypt', reverb: 'crypt' });
  const stairId = W.interior(f.wx(0, -75.2), -2.0, f.wz(0, -75.2), 1.65, 2.4, 4.4, f.yaw, { sky: 0.02, haze: 0.006, warm: 0.6, feather: 0.4, name: 'cryptstair', reverb: 'crypt' });
  // plateau floor opening (world-space), and the stair running down toward the altar wall
  floorHole(f.wx(0, -76.4), f.wz(0, -76.4), 1.58, 6.8, f.yaw);
  const top = f.at(0, Y, -79.4, 0);
  stairFlight(W, top, { w: 3.05, height: 5.62, length: 9.8, layer: L.FLAG, collide: false });
  W.rampAB(f.pt(0, Y, -79.4), f.pt(0, 0.04, -69.6), 3.1, 'stone', 0.6);
  for (const s of [-1, 1]) {
    W.add(box(0.5, 6.0, 11.0, 0.04), f.mat(s * 1.86, -2.95, -74.6), { layer: L.ASHLAR });
    W.fbox(f, s * 1.84, -2.9, -74.6, 0.25, 2.75, 5.4, 'stone');
  }
  // chamber
  const piece = (x0, x1, y0, y1, z0, z1, layer, o = {}) => {
    W.add(chamferBox(x1 - x0, y1 - y0, z1 - z0, 0.03), f.mat((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), { layer, tint: o.tint, group: 'crypt' });
    if (o.collide !== false) W.fbox(f, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, 'stone');
  };
  piece(-7.6, 7.6, Y - 0.5, Y, -92.2, -77.4, L.FLAG);
  piece(-8.2, -7.4, Y, -0.2, -92.2, -76.8, L.ASHLAR);
  piece(7.4, 8.2, Y, -0.2, -92.2, -76.8, L.ASHLAR);
  piece(-8.2, 8.2, Y, -0.2, -93.0, -92.0, L.ASHLAR);
  piece(-7.4, -1.62, Y, -0.35, -77.9, -77.0, L.ASHLAR);
  piece(1.62, 7.4, Y, -0.35, -77.9, -77.0, L.ASHLAR);
  piece(-8.2, 8.2, -0.45, -0.3, -93.0, -84.2, L.FLAG, { collide: false });
  for (const [x, z] of [[-3.6, -81.6], [3.6, -81.6], [-3.6, -86.9], [3.6, -86.9]]) column(W, f.at(x, Y, z), { h: 2.7, r: 0.32, shafts: 4 });
  for (const x of [-5.5, 0, 5.5]) for (const z of [-80.4, -84.3, -89.4]) {
    if (x === 0 && z === -80.4) continue;
    groinVault(W, f.at(x, Y, z), { w: x === 0 ? 7.2 : 3.8, d: z === -89.4 ? 5.2 : 4.9, spring: 2.7, rise: 1.9, ribR: 0.09, boss: false, tint: [0.7, 0.68, 0.66] });
  }
  // tombs of the keepers
  for (const [x, z, s] of [[-5.5, -84.2, 1], [5.5, -84.2, -1], [-5.5, -89.2, 1], [5.5, -89.2, -1]]) {
    W.add(chamferBox(1.35, 0.9, 2.6, 0.09), f.mat(x, Y + 0.45, z), { layer: L.STATUE });
    W.add(chamferBox(1.5, 0.18, 2.75, 0.07), f.mat(x + (z < -86 && s > 0 ? 0.24 : 0), Y + 0.99, z, z < -86 && s > 0 ? 0.16 : 0), { layer: L.MARBLE, tint: [0.65, 0.6, 0.55] });
    W.add(preparedStatue('slumped', L.STATUE), f.mat(x, Y + 1.25, z + 0.55, PI, -1.33, 0, 0.92), { layer: L.STATUE, group: 'crypt' });
    for (let k = -2; k <= 2; k++) W.add(box(0.04, 0.55, 0.3, 0.012), f.mat(x + s * 0.69, Y + 0.45, z + k * 0.46), { layer: L.DRESSED, tint: [0.55, 0.52, 0.5], detail: 2, group: 'crypt' });
    W.fbox(f, x, Y + 0.55, z, 0.76, 0.55, 1.4, 'stone');
  }
  // the ossuary: shelves of the faithful
  for (const s of [-1, 1]) for (let row = 0; row < 4; row++) {
    W.add(box(0.5, 0.08, 6.6, 0.015), f.mat(s * 7.2, Y + 0.62 + row * 0.52, -87.2), { layer: L.DRESSED, group: 'crypt', detail: 1 });
    for (let z = -90.2; z < -84.1; z += 0.27) if (!rng.chance(0.08)) W.inst('skull', preparedStatue('skulllo', L.BONE), f.mat(s * 7.17, Y + 0.66 + row * 0.52, z + rng.jitter(0.04), -s * PI / 2 + rng.jitter(0.35), rng.jitter(0.14), rng.jitter(0.14), rng.range(0.92, 1.12)), { layer: L.BONE, detail: 2, cast: false, color: tintRand(rng, 0.9, 0.25), far: 40 });
  }
  // the Last Flame itself: small, pale, and still alight
  W.add(chamferBox(1.9, 0.3, 1.9, 0.08), f.mat(0, Y + 0.15, -89.6), { layer: L.DRESSED });
  W.add(prism(8, 0.6, 0.4, 0.95), f.mat(0, Y + 0.3, -89.6), { layer: L.MARBLE, tint: [0.6, 0.57, 0.55] });
  W.add(lathe([[0.001, 0], [0.26, 0], [0.13, 0.1], [0.1, 0.24], [0.4, 0.42], [0.46, 0.6], [0.36, 0.56], [0.001, 0.4]], 16), f.mat(0, Y + 1.25, -89.6), { layer: L.GOLD });
  W.cyl(f.wx(0, -89.6), f.wz(0, -89.6), 0.75, Y, Y + 1.9, 'stone');
  W.light({ kind: 'candle', pos: f.pt(0, Y + 2.35, -89.6), color: [0.72, 0.86, 1.0], intensity: 9, radius: 10, interior: id, flicker: 0.18, flames: [{ p: f.pt(0, Y + 2.05, -89.6), size: 0.26, tint: [0.6, 0.8, 1.6] }], shadow: true, haze: 0.9 });
  roseWindow(W, f.at(0, Y + 2.8, -91.9), { y: 0, r: 1.25, t: 0.3, broken: 0.0, seed: 99, faces: [1] });
  // fresh candles, here too, where no one has walked in an age
  for (const [step, side, n] of [[3, 1, 4], [7, -1, 3], [12, 1, 3], [16, -1, 4], [21, 1, 3], [25, -1, 3]]) {
    const rise = 5.62 / 30, run = 9.8 / 30;
    const p = f.pt(side * 1.22, Y + rise * (step + 1) + 0.005, -79.4 + run * (step + 0.5));
    candleCluster(W, p.x, p.y, p.z, { count: n, radius: 0.13, interior: stairId, intensity: 2.1, lightRadius: 3.6, holder: false });
  }
  for (const [x, z, n] of [[-1.6, -89.9, 12], [1.6, -89.9, 12], [-6.3, -79.2, 6], [6.3, -79.2, 6], [-2.6, -91.0, 7], [2.6, -91.0, 7]]) {
    const p = f.pt(x, Y + 0.03, z);
    candleCluster(W, p.x, p.y, p.z, { count: n, radius: 0.3, interior: id, intensity: 2.6, lightRadius: 5 });
  }
  for (let i = 0; i < 6; i++) skeleton(W, f.wx(rng.jitter(6), -80 - rng.next() * 10), Y + 0.02, f.wz(rng.jitter(6), -80 - rng.next() * 10), rng.range(0, 6), 1, false, { scale: 0.95 });
  rubblePile(W, f.wx(6.2, -78.9), Y, f.wz(6.2, -78.9), 1.1, 16, { rng, size: 0.4 });
}

function buildToppledSaint(W, f, rng, intId) {
  // the plinth he stood upon, with his feet and hem still on it
  const px = -6.2, pz = -31;
  W.add(chamferBox(4.6, 0.5, 4.2, 0.14), f.mat(px, 0.25, pz), { layer: L.BLOCKS });
  W.add(chamferBox(3.9, 1.1, 3.5, 0.12), f.mat(px, 1.0, pz), { layer: L.MARBLE, tint: [0.55, 0.5, 0.46] });
  W.add(chamferBox(4.3, 0.3, 3.9, 0.12), f.mat(px, 1.68, pz), { layer: L.DRESSED });
  W.fbox(f, px, 0.9, pz, 2.25, 0.9, 2.05, 'stone');
  const pale = [1.55, 1.5, 1.4];
  placeStatue(W, 'saintBase', f.mat(px - 0.1, 1.8, pz, PI / 2 - 0.15, 0, 0, 0.66), { far: false, tint: pale });
  W.light({ kind: 'window', pos: f.pt(0.6, 9.5, -33.2), color: [0.62, 0.70, 0.92], intensity: 54, radius: 15, interior: intId, flicker: 0, haze: 0.0 });
  candleCluster(W, f.wx(2.6, -33.4), 0.05, f.wz(2.6, -33.4), { count: 13, radius: 0.4, interior: intId, intensity: 4.5, lightRadius: 8, shadow: true });
  W.fbox(f, px, 3.4, pz, 1.3, 1.6, 1.2, 'stone');
  // the body lies on its back across the nave, shoulders toward the far arcade
  const torsoM = f.mat(-0.15, 1.22, -35.6, 0.24, 0, 0.04);
  placeStatue(W, 'saintTorso', torsoM.multiply(M(0, 0, 0, -PI / 2, -PI / 2, 0)).multiply(M(0, -7.45, 0)), { far: false, tint: pale });
  // the head has rolled on and come to rest on its cheek
  const headM = f.mat(5.45, 1.28, -38.0, -0.75, 0.12, -1.32);
  placeStatue(W, 'saintHead', headM.multiply(M(0, -11.55, -0.1)), { far: false, tint: pale });
  // the arm that held the flame
  const armM = f.mat(1.9, 0.74, -30.3, 1.9, 0.0, 1.5);
  placeStatue(W, 'saintArm', armM.multiply(M(2.2, -11.2, -0.7)), { far: false, tint: pale });
  // collision for the fallen pieces
  W.fbox(f, -0.2, 1.2, -35.55, 3.2, 1.2, 1.55, 'stone', {}, 0.24);
  W.fbox(f, 5.45, 1.2, -38.0, 1.25, 1.2, 1.2, 'stone', {}, -0.5);
  W.fbox(f, 1.7, 0.6, -30.35, 2.3, 0.6, 0.75, 'stone', {}, 0.25);
  for (const [x, z, r, n] of [[-3.4, -34.2, 2.2, 60], [3.4, -36.2, 1.9, 50], [4.8, -32.2, 1.4, 28], [-1.4, -38.4, 1.7, 34], [6.2, -40.2, 1.3, 20]]) rubblePile(W, f.wx(x, z), 0, f.wz(x, z), r, n, { rng, size: 0.55, layer: L.STATUE, rockLayer: L.STATUE });
  // broken floor where he struck it
  for (let i = 0; i < 60; i++) W.inst('block' + (i % 3), blockGeo(i % 3), f.mat(rng.jitter(6.5), 0.05 + rng.next() * 0.05, -35 + rng.jitter(4.5), rng.range(0, 6), rng.jitter(0.22), rng.jitter(0.22), rng.range(0.4, 1.0), 0.1, rng.range(0.3, 0.8)), { layer: L.FLAG, detail: 2, color: tintRand(rng, 0.95, 0.2) });
}

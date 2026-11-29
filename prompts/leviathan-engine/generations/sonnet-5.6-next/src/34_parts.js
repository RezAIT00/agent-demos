/* ================= parts: engine corridor, porthole, eye, fins, flukes, antenna, city, orrery ================= */
const COR = { L: 80, W: 20, H: 14, m: 0.12, layers: 3, pitch: 0.64 };
const KEEP = { lights: [] };                  // anchors (body space) shared with the timeline
const basisM = (o, u, v, n, s = 1) => { const m = new THREE.Matrix4().makeBasis(u.clone().multiplyScalar(s), v.clone().multiplyScalar(s), n.clone().multiplyScalar(s)); m.setPosition(o); return m; };
function colorize(geo, c) { const n = geo.attributes.position.count; const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return geo; }
function mergeColored(list) {       // list: [[geo, [type,patina,wear]]]
  const gs = list.map(([g, c]) => { let q = g.index ? g.toNonIndexed() : g; q = q.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k); colorize(q, c); return q; });
  return BGU.mergeGeometries(gs);
}

function buildCorridor(group) {
  const rnd = mulberry32(5150);
  const phiC = (-180 + 12 * PORT_J + 6) * Math.PI / 180;
  const sf = surfaceFrame(PORT_X, phiC, 0);
  const ex = sf.u.clone(), ey = sf.v.clone(), ez = sf.n.clone();
  const O = sf.o.clone().addScaledVector(ez, -(COR.L + 1.5));
  Object.assign(COR, { o: O, ex, ey, ez, surf: sf.o.clone(), phiC });
  const m = COR.m, hx = COR.W / 2, hy = COR.H / 2, L = COR.L;
  const at = (lx, ly, lz) => O.clone().addScaledVector(ex, lx).addScaledVector(ey, ly).addScaledVector(ez, lz);
  COR.at = at;
  const wallOpt = { max: 400, extra: 90, pat: 0.9 };
  // end wall with the two hero gears and the escapement
  const mA = m, NA = 26, NB = 38, ang = -18 * Math.PI / 180, ax = -5.2, ay = 0.9;
  const rpA = gearR(NA, mA), rpB = gearR(NB, mA), d = rpA + rpB + 0.0008 * mA;
  const heroA = { x: ax, y: ay, N: NA, omega: 0.12 / rpA, theta: ang };
  const heroB = { x: ax + d * Math.cos(ang), y: ay + d * Math.sin(ang), N: NB, omega: -heroA.omega * NA / NB, theta: (NA * (ang - ang) + NB * (ang + Math.PI) - Math.PI) / NB };
  COR.hero = { A: heroA, B: heroB, ang, rpA, rpB };
  const endFr = planeFrame(at(0, 0, 0), ex, ey);
  gearWall(endFr, { u0: -hx + 1.0, u1: hx - 1.0, v0: -hy + 1.0, v1: hy - 1.0 }, m, rnd, COR.layers, COR.pitch, { ...wallOpt, seeds0: [heroA, heroB], exclude: [{ x0: 1.7, x1: 9.2, y0: -3.6, y1: 6.2 }], speed: 1 });
  // left / right walls, floor, ceiling
  const reg = { u0: 0.6, u1: L - 2.5 };
  gearWall(planeFrame(at(-hx, 0, 0), ey, ez), { u0: -hy + 1.0, u1: hy - 1.0, v0: 0.6, v1: L - 2.5 }, m, rnd, COR.layers, COR.pitch, wallOpt);
  gearWall(planeFrame(at(hx, 0, 0), ez, ey), { u0: 0.6, u1: L - 2.5, v0: -hy + 1.0, v1: hy - 1.0 }, m, rnd, COR.layers, COR.pitch, wallOpt);
  gearWall(planeFrame(at(0, -hy, 0), ez, ex), { u0: 0.6, u1: L - 2.5, v0: -hx + 1.0, v1: hx - 1.0 }, m, rnd, COR.layers, COR.pitch, wallOpt);
  gearWall(planeFrame(at(0, hy, 0), ex, ez), { u0: -hx + 1.0, u1: hx - 1.0, v0: 0.6, v1: L - 2.5 }, m, rnd, COR.layers, COR.pitch, wallOpt);

  // ----- escapement (ticking): escape wheel steps one tooth per tick, pallet fork rocks, balance wheel swings -----
  const rate = 3.0, se = 1.6, EWx = 4.3, EWy = -0.8, zE = 0.0;
  const ewGeo = makeEscapeWheel(30), forkGeo = makePalletFork(1.0, 1.5), balGeo = makeBalanceWheel(1.0);
  const at2 = (x, y, z) => O.clone().addScaledVector(ex, x).addScaledVector(ey, y).addScaledVector(ez, z);
  const mEsc = MATS.gear || (MATS.gear = makeMat({ anim: true, feat: 0.011, engrave: true, eng: 1.0, bump: 1.0, oil: 0.8 }));
  const items = (M, anim, col) => [{ M, anim, col }];
  const meshes = [];
  meshes.push(makeInst(ewGeo, mEsc, items(basisM(at2(EWx, EWy, zE), ex, ey, ez, se), [2, rate, 0, TAU / 30], [0.04, 0.2, 0.7])));
  const forkS = se * 1.5;
  meshes.push(makeInst(forkGeo, mEsc, items(basisM(at2(EWx, EWy + 1.5 * se * 1.0, zE + 0.1), ex, ey, ez, se), [3, Math.PI * rate, 0, 0.17], [0.30, 0.2, 0.6])));
  meshes.push(makeInst(balGeo, mEsc, items(basisM(at2(6.6, 3.0, zE + 0.1), ex, ey, ez, 2.5), [3, Math.PI * rate * 0.5, 0.4, 0.75], [0.02, 0.35, 0.7])));
  COR.esc = { x: EWx, y: EWy, z: zE };

  // ----- pistons, pipes, lamps -----
  const hgeo = pistonHousing(0.46, 5.2), rgeo = pistonRod(0.46, 4.4), pH = [], pR = [];
  for (const side of [-1, 1]) for (let k = 0; k < 10; k++) {
    const lz = 8 + k * 7.1, p0 = at(side * (hx - 1.35), -hy + 1.15, lz), M = basisM(p0, ex, ey, ez), phase = k * 0.65 + (side > 0 ? 1.7 : 0);
    pH.push({ M, col: [0.05, 0.3, 0.5] });
    const Mr = basisM(p0.clone().addScaledVector(ey, 0.3), ex, ey, ez); pR.push({ M: Mr, col: [0.62, 0.0, 0.8], anim: [4, 2.4, phase, 3.1] });
  }
  meshes.push(makeInst(hgeo, MATS.inst || (MATS.inst = makeMat({ anim: true, feat: 0.05, bump: 1.0, oil: 0.6 })), pH));
  meshes.push(makeInst(rgeo, MATS.inst, pR));
  const pipeGeo = BGU.toCreasedNormals(new THREE.CylinderGeometry(0.4, 0.4, L - 6, 20, 1).toNonIndexed(), 0.7), flGeo = ringTorus(0.52, 0.16, 24, 8);
  const pipes = [], fls = [];
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const c = at(sx * (hx - 0.9), sy * (hy - 0.9), (L - 6) / 2 + 2);
    pipes.push({ M: basisM(c, ex, ez, ey.clone().negate()), col: [sx * sy > 0 ? 0.33 : 0.04, 0.3, 0.7] });
    for (let k = 0; k < 10; k++) fls.push({ M: basisM(at(sx * (hx - 0.9), sy * (hy - 0.9), 4 + k * 7.4), ex, ey, ez), col: [0.04, 0.2, 0.9] });
  }
  meshes.push(makeInst(pipeGeo, MATS.inst, pipes)); meshes.push(makeInst(flGeo, MATS.inst, fls));
  // hanging lamps (bright warm bulbs) + their point lights
  const lampItems = [], cageItems = [];
  const bulb = new THREE.SphereGeometry(0.32, 14, 10), cage = BGU.toCreasedNormals(new THREE.CylinderGeometry(0.46, 0.34, 0.9, 12, 1, true).toNonIndexed(), 0.7);
  for (let k = 0; k < 8; k++) for (const sx of [-1, 1]) {
    const p = at(sx * 3.4, hy - 1.3, 6 + k * 10); lampItems.push({ M: basisM(p, ex, ey, ez), col: [34, 17, 5.5] }); cageItems.push({ M: basisM(p.clone().addScaledVector(ey, 0.25), ex, ey, ez), col: [0.04, 0.3, 0.7] });
  }
  MATS.lamp = makeMat({ kind: 'lamp', anim: true });
  meshes.push(makeInst(bulb, MATS.lamp, lampItems, { cast: false, receive: false })); meshes.push(makeInst(cage, MATS.inst, cageItems));
  for (const z of [10, 28, 46, 64]) KEEP.lights.push({ body: at(0, hy - 2.2, z), kind: 'lamp', z });
  meshes.forEach(x => group.add(x));
}

function buildPortholePanel(group) {
  const sf = { o: COR.surf, u: COR.ex, v: COR.ey, n: COR.ez };
  const sh = new THREE.Shape(); sh.moveTo(-19.4, -11.8); sh.lineTo(19.4, -11.8); sh.lineTo(19.4, 11.8); sh.lineTo(-19.4, 11.8); sh.lineTo(-19.4, -11.8);
  const hole = new THREE.Path(); hole.absarc(0, 0, 6.3, 0, TAU, true); sh.holes.push(hole);
  let g = new THREE.ExtrudeGeometry(sh, { depth: 2.8, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.3, bevelOffset: -0.3, bevelSegments: 2, curveSegments: 40 }); g.translate(0, 0, -0.8);
  g = BGU.toCreasedNormals(g, 0.7); g.applyMatrix4(basisM(sf.o, sf.u, sf.v, sf.n));
  const mesh = shadowify(new THREE.Mesh(mergeColored([[g, [0.08, 0.25, 0.7]]]), MATS.rib));
  group.add(mesh);
  // bezel rings + bolts + glass
  const bezel = makeInst(ringTorus(1, 0.075, 48, 12), MATS.inst, [{ M: basisM(sf.o.clone().addScaledVector(sf.n, 2.0), sf.u, sf.v, sf.n, 6.6), col: [0.02, 0.35, 0.8] }, { M: basisM(sf.o.clone().addScaledVector(sf.n, 1.2), sf.u, sf.v, sf.n, 7.8), col: [0.30, 0.3, 0.6] }]);
  group.add(bezel);
  const bolt = BGU.toCreasedNormals(new THREE.CylinderGeometry(0.45, 0.5, 0.9, 6, 1).toNonIndexed(), 0.7).rotateX(Math.PI / 2);
  const bolts = []; for (let k = 0; k < 20; k++) { const a = k * TAU / 20; bolts.push({ M: basisM(sf.o.clone().addScaledVector(sf.u, 9.4 * Math.cos(a)).addScaledVector(sf.v, 9.4 * Math.sin(a)).addScaledVector(sf.n, 2.8), sf.u, sf.v, sf.n), col: [0.08, 0.5, 0.7] }); }
  group.add(makeInst(bolt, MATS.inst, bolts));
  const glassGeo = new THREE.CircleGeometry(1, 64);
  MATS.glass = makeMat({ kind: 'glass', anim: true, side: THREE.DoubleSide, env: 0.5, feat: 1 });
  const gm = makeInst(glassGeo, MATS.glass, [{ M: basisM(sf.o.clone().addScaledVector(sf.n, 0.4), sf.u, sf.v, sf.n, 6.0), col: [0.0, 1.6, 0] }], { cast: false });
  group.add(gm); KEEP.heroGlass = gm;
  KEEP.portCenter = sf.o.clone(); KEEP.portFrame = sf;
}

/* ---------- gear clusters mounted on the hull and inside the flank gills ---------- */
function buildHullGears() {
  const rnd = mulberry32(8800);
  const patches = [];
  const addPatch = (x, phi, w, h, m, layers) => {
    const sf = surfaceFrame(x, phi, 1.2); const fr = planeFrame(sf.o, sf.u, sf.v);
    const gears = []; growTrain(gears, { u0: -w / 2, u1: w / 2, v0: -h / 2, v1: h / 2 }, m, rnd, { max: 60, extra: 30, list: [14, 16, 18, 20, 24, 28, 32, 36, 40], clear: m * 0.5 });
    gears.forEach(g => { g.omega *= 0.8; }); emitGears(fr, gears, 0, rnd, { pat: 0.55 });
    if (layers > 1) { const g2 = []; growTrain(g2, { u0: -w / 2, u1: w / 2, v0: -h / 2, v1: h / 2 }, m * 0.7, rnd, { max: 40, extra: 20, list: [16, 20, 24, 28], clear: m }); emitGears(fr, g2, 1.1 * m * 4 * 0.0 + (-0.8) * m * 0, rnd, { pat: 0.5 }); }
  };
  for (const side of [-1, 1]) {
    for (let k = 0; k < 7; k++) addPatch(-640 + k * 120 + (k % 2) * 20, side * (2.35 + (k % 3) * 0.12), 90, 54, 0.9, 1);           // lower flanks
    for (const x of [-700, -560, -430, 640, 790, 910]) addPatch(x, side * 1.12, 80, 44, 0.8, 1);                                     // upper flanks outside the opening zone
  }
  // machine room behind the flank gills (visible between the ribs)
  for (const side of [-1, 1]) for (let layer = 0; layer < 2; layer++) {
    const fr = side > 0 ? planeFrame(V3(0, -32, 112), V3(1, 0, 0), V3(0, 1, 0)) : planeFrame(V3(0, -32, -112), V3(0, 1, 0), V3(1, 0, 0));
    const reg = side > 0 ? { u0: -20, u1: 590, v0: -26, v1: 26 } : { u0: -26, u1: 26, v0: -20, v1: 590 };
    const gears = []; growTrain(gears, reg, 0.85, rnd, { max: 200, extra: 70, list: [14, 16, 18, 20, 24, 28, 32, 36, 40, 48], clear: 0.6 });
    emitGears(fr, gears, -layer * 4.2, rnd, { pat: 0.8, speed: 0.7 });
  }
}

function finalizeGears(group) {
  const byN = {}; for (const g of GEARS) (byN[g.N] || (byN[g.N] = [])).push(g);
  const mat = MATS.gear || (MATS.gear = makeMat({ anim: true, feat: 0.011, engrave: true, eng: 1.0, bump: 1.0, oil: 0.8 }));
  let tris = 0;
  for (const N of Object.keys(byN)) {
    const geo = makeGearGeometry(+N); const items = byN[N].map(g => ({ M: g.M, col: g.col, anim: g.anim }));
    const gm = makeInst(geo, mat, items); gm.userData.isGear = true; group.add(gm); tris += (geo.attributes.position.count / 3) * items.length;
  }
  KEEP.gearCount = GEARS.length; KEEP.gearTris = tris;
}

/* ---------- eye ---------- */
function ringGeo(ro, wd, nt, th) {
  const pts = []; const pitch = TAU / nt;
  for (let i = 0; i < nt; i++) { const a = i * pitch; for (const [f, r] of [[0.0, ro - 1.1], [0.1, ro], [0.45, ro], [0.55, ro - 1.1]]) pts.push(new THREE.Vector2(r * Math.cos(a + f * pitch), r * Math.sin(a + f * pitch))); }
  const sh = new THREE.Shape(pts); const h = new THREE.Path(); h.absarc(0, 0, ro - wd, 0, TAU, true); sh.holes.push(h);
  const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.14, bevelOffset: -0.14, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -th / 2);
  return BGU.toCreasedNormals(g, 0.7);
}
function leafGeo(Lb, w, th) {
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(Lb * 0.25, w * 1.0, Lb * 0.75, w * 0.95, Lb, w * 0.15); sh.bezierCurveTo(Lb * 0.7, w * 0.35, Lb * 0.3, w * 0.2, 0, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 1, curveSegments: 14 }); g.translate(0, 0, -th / 2);
  return BGU.toCreasedNormals(g, 0.7);
}
function buildEye(group) {
  const sf = surfaceFrame(884, 1.74, 0); const E = { o: sf.o.clone(), u: sf.u.clone(), v: sf.v.clone(), n: sf.n.clone() }; KEEP.eye = E;
  const P = (z) => E.o.clone().addScaledVector(E.n, z);
  const mEye = MATS.eye = makeMat({ anim: true, feat: 0.22, bump: 1.0, oil: 0.7 });
  const lampEye = MATS.lampEye = makeMat({ kind: 'retina', anim: true });
  // socket skirt
  const skirt = lathe([[0.01, -4], [30, -4], [30, 2], [33.4, 6], [33.4, 10], [35, 10], [36, 6.5], [40, 2], [47, -22], [0.01, -22]], 72).rotateX(Math.PI / 2);
  group.add(makeInst(BGU.toCreasedNormals(skirt.toNonIndexed(), 0.6), mEye, [{ M: basisM(E.o, E.u, E.v, E.n), col: [0.02, 0.45, 0.7] }]));
  // glowing retina + planetary gear cluster seen through the iris
  group.add(makeInst(new THREE.CircleGeometry(29.6, 64), lampEye, [{ M: basisM(P(-3.2), E.u, E.v, E.n), col: [3.0, 0.95, 0.22] }], { cast: false }));
  const frEye = planeFrame(P(-2.0), E.u, E.v); const rnd = mulberry32(4242), mE = 0.55;
  const cen = { x: 0, y: 0, N: 36, m: mE, omega: 0.35, theta: 0.1 }; const gl = [cen];
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + 0.2, N2 = 18, d = gearR(36, mE) + gearR(N2, mE) + 0.0008 * mE; gl.push({ x: d * Math.cos(a), y: d * Math.sin(a), N: N2, m: mE, omega: -cen.omega * 36 / N2, theta: (36 * (a - cen.theta) + N2 * (a + Math.PI) - Math.PI) / N2 }); }
  emitGears(frEye, gl, 0, rnd, { col: () => [0.02, 0.15, 0.85] });
  // concentric rotating rings
  const rings = [[28.0, 3.3, 52, 2.0, 0.28], [23.6, 3.0, 44, 2.0, -0.42], [19.4, 2.8, 36, 2.0, 0.6], [15.4, 2.6, 28, 2.0, -0.85]];
  rings.forEach(([ro, wd, nt, th, w], k) => group.add(makeInst(ringGeo(ro, wd, nt, th), mEye, [{ M: basisM(P(1.2 + k * 0.35), E.u, E.v, E.n), col: [k % 2 ? 0.34 : 0.03, 0.25, 0.8], anim: [0, w, k, 0] }])));
  // aperture iris: 14 blades pivoting on a ring, driven by uIris
  const NL = 14, leaf = leafGeo(15, 5.5, 0.5), li = [];
  for (let k = 0; k < NL; k++) { const a = k * TAU / NL; const pv = E.u.clone().multiplyScalar(Math.cos(a) * 15.5).addScaledVector(E.v, Math.sin(a) * 15.5); const ua = E.u.clone().multiplyScalar(Math.cos(a + Math.PI * 0.5)).addScaledVector(E.v, Math.sin(a + Math.PI * 0.5)); const va = E.n.clone().cross(ua); li.push({ M: basisM(E.o.clone().add(pv).addScaledVector(E.n, 5.0 + (k % 2) * 0.28), ua, va, E.n), col: [0.60 + (k % 3) * 0.03, 0.15, 0.9], anim: [5, 0, -0.55, 1.35] }); }
  group.add(makeInst(leaf, mEye, li));
  // lens: clear glass cap (transmission) in front of the iris
  const cap = new THREE.SphereGeometry(38, 64, 14, 0, TAU, 0, Math.asin(28.5 / 38)).rotateX(Math.PI / 2);
  MATS.lens = makeMat({ kind: 'clear', anim: true, side: THREE.DoubleSide, transmission: 0.0, transparent: true, opacity: 0.07, feat: 1, env: 1.0 });
  const lens = makeInst(cap, MATS.lens, [{ M: basisM(P(18.5 - 38 + 0.0), E.u, E.v, E.n), col: [0, 0, 0] }], { cast: false });
  lens.visible = false; group.add(lens); KEEP.lens = lens;
  KEEP.eyeGlint = P(18.5).addScaledVector(E.u, 9.0).addScaledVector(E.v, 7.0);
  KEEP.eyeLightPos = P(60);
}

/* ---------- fins, flukes, antenna ---------- */
function bladeGeo(len, wd, th) {
  const sh = new THREE.Shape(); sh.moveTo(0, -wd * 0.5); sh.lineTo(len * 0.78, -wd * 0.46); sh.quadraticCurveTo(len * 1.0, -wd * 0.3, len, 0); sh.quadraticCurveTo(len * 1.0, wd * 0.34, len * 0.78, wd * 0.5); sh.lineTo(0, wd * 0.5); sh.lineTo(0, -wd * 0.5);
  const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelOffset: -0.5, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -th / 2);
  // raised spine + rivet line so the blade reads as plate armour from afar
  return BGU.toCreasedNormals(g, 0.7);
}
function buildFins(group) {
  const mFlap = MATS.flap = makeMat({ anim: true, flap: true, feat: 0.25, bump: 1.0, oil: 0.5 });
  const mk = (len, wd, th) => bladeGeo(len, wd, th);
  const items = [];
  const up = V3(0, 1, 0);
  const addBlade = (root, dir, len, wd, th, yoff, lag, gain, col) => {
    const xa = dir.clone().normalize(), za = up.clone(), ya = za.clone().cross(xa).normalize(), M = basisM(root.clone().add(V3(0, yoff, 0)), xa, ya, za);
    return { M, col, flap: [root.x, root.y, lag, gain], len, wd, th };
  };
  // pectoral fins: feather-like plates fanned from the root, each lagging the one before
  const fin = [];
  for (const side of [-1, 1]) {
    const sfr = surfaceFrame(470, side * 1.78, 0); const root = sfr.o.clone().addScaledVector(sfr.n, -6);
    for (let i = 0; i < 9; i++) { const yaw = (-20 - i * 7.5) * Math.PI / 180, dir = V3(Math.sin(yaw), -0.06, side * Math.cos(yaw)); const len = 330 - i * 26;
      fin.push({ ...addBlade(root, dir, len, 44, 6, -i * 1.7, 0.12 + i * 0.13, 0.95, [0.02 + (i % 3) * 0.2, 0.3, 0.7]) }); }
  }
  // tail flukes
  const fk = [];
  for (const side of [-1, 1]) {
    const root = V3(-812, 0, side * 10);
    for (let i = 0; i < 11; i++) { const yaw = (22 + i * 4.2) * Math.PI / 180, dir = V3(-Math.sin(yaw), 0.0, side * Math.cos(yaw)); const len = 305 - i * 17;
      fk.push({ ...addBlade(root, dir, len, 52, 6, i * 1.4 - 8, 0.30 + i * 0.09, 1.0, [(i % 2) * 0.33, 0.25, 0.7]) }); }
  }
  const groupBy = (arr) => { const g = {}; arr.forEach(b => { const k = b.len + '|' + b.wd + '|' + b.th; (g[k] || (g[k] = [])).push(b); }); return g; };
  for (const arr of [fin, fk]) { const gs = groupBy(arr); for (const k of Object.keys(gs)) { const b = gs[k][0]; group.add(makeInst(mk(b.len, b.wd, b.th), mFlap, gs[k])); } }
  // tail hub
  const hub = BGU.toCreasedNormals(new THREE.SphereGeometry(18, 28, 18).toNonIndexed(), 0.7), ringHub = ringTorus(24, 3.2, 40, 12);
  group.add(makeInst(hub, MATS.inst || (MATS.inst = makeMat({ anim: true, feat: 0.05, bump: 1.0, oil: 0.6 })), [{ M: composeM(V3(-806, 0, 0), new THREE.Quaternion(), 1), col: [0.05, 0.3, 0.6] }]));
  group.add(makeInst(ringHub, MATS.inst, [{ M: basisM(V3(-798, 0, 0), V3(0, 1, 0), V3(0, 0, 1), V3(1, 0, 0)), col: [0.33, 0.2, 0.7] }]));
}
function buildAntenna(group) {
  const base = hullPoint(640, 0, HULL.T); const parts = [];
  const add = (geo, y, c) => { geo.translate(base.x, base.y + y, base.z); parts.push([geo, c]); };
  add(lathe([[0.01, -3], [20, -3], [20, 4], [14, 9], [12, 14], [0.01, 14]], 40), 0, [0.05, 0.3, 0.6]);                                // base plinth
  add(lathe([[0.01, 0], [9.5, 0], [5.0, 60], [3.8, 120], [0.01, 120]], 28), 14, [0.33, 0.35, 0.5]);                               // tapering mast
  for (let k = 0; k < 7; k++) { const y = 20 + k * 17; add(new THREE.TorusGeometry(10 - k * 0.95, 1.1, 8, 28).rotateX(Math.PI / 2), y, [0.0, 0.3, 0.8]); }
  const coil = []; for (let i = 0; i <= 260; i++) { const a = i * 0.28, r = 6.4 - i * 0.012; coil.push(V3(r * Math.cos(a), 134 + i * 0.12, r * Math.sin(a))); }
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 520, 0.7, 6, false), 0, [0.0, 0.1, 0.9]);
  add(lathe([[0.01, 0], [3, 0], [1.6, 18], [0.5, 40], [0.01, 56]], 16), 134, [0.33, 0.0, 1.0]);                                    // lightning rod
  add(new THREE.SphereGeometry(2.0, 16, 10), 190, [0.0, 0.0, 0.2]);
  const geo = mergeColored(parts);
  const mesh = shadowify(new THREE.Mesh(geo, MATS.rib)); group.add(mesh);
  KEEP.antTip = V3(base.x, base.y + 192, base.z); KEEP.antBase = base.clone();
}

/* ---------- small portholes, exhaust stacks, vertebrae ---------- */
function buildDetails(group) {
  const rnd = mulberry32(333);
  const ringG = ringTorus(1, 0.16, 20, 8), glassG = new THREE.SphereGeometry(1, 20, 6, 0, TAU, 0, 0.52).rotateX(Math.PI / 2).scale(1, 1, 0.8);
  const rings = [], glass = []; let tries = 0;
  while (glass.length < 640 && tries++ < 5000) {
    const x = lerp(-780, 940, rnd()), side = rnd() < 0.5 ? -1 : 1, phi = side * lerp(0.62, 2.65, Math.pow(rnd(), 0.85));
    const jj = Math.floor((phi + Math.PI) / (TAU / HULL.K)), ii = Math.floor((x - HULL.x0) / HULL.dx); const xm = HULL.x0 + (ii + 0.5) * HULL.dx;
    if (plateSkipped(ii, jj, xm)) continue;
    const pm = -Math.PI + (jj + 0.5) * TAU / HULL.K;
    if (Math.abs(pm) < OPEN_PHI + 0.2 && x > OPEN_X0 - 40 && x < OPEN_X1 + 40) continue;
    if (Math.abs(x - PORT_X) < 70 && Math.abs(Math.abs(phi) - 1.36) < 0.3) continue;
    if (Math.abs(x - 884) < 60 && Math.abs(Math.abs(phi) - 1.74) < 0.5) continue;
    const r = hullRel(x), rad = lerp(1.1, 3.4, rnd()) * (0.55 + 0.45 * r);
    const sf = surfaceFrame(x, phi, HULL.T + 0.1); const M = basisM(sf.o, sf.u, sf.v, sf.n, rad);
    rings.push({ M, col: [rnd() < 0.5 ? 0.02 : 0.33, 0.3, 0.8] }); glass.push({ M: basisM(sf.o.clone().addScaledVector(sf.n, 0.15), sf.u, sf.v, sf.n, rad * 0.86), col: [rnd(), 0.35 + rnd() * 0.9, 0] });
  }
  group.add(makeInst(ringG, MATS.inst, rings)); group.add(makeInst(glassG, MATS.glass, glass, { cast: false }));
  KEEP.portholes = glass.length;
  // exhaust stacks along the back
  const stackG = mergeColored([[lathe([[0.01, 0], [3.2, 0], [3.2, 6], [2.6, 8], [2.6, 40], [3.4, 41], [3.4, 44], [2.8, 45], [0.01, 45]], 18), [0.33, 0.4, 0.5]]]), stacks = [];
  for (let k = 0; k < 46; k++) { const x = k < 30 ? lerp(-740, -160, rnd()) : lerp(585, 625, rnd()) , z = (rnd() - 0.5) * 36; const sf = surfaceFrame(x, z / Math.max(hullRZ(x), 10), HULL.T); const h = lerp(0.5, 1.5, rnd()); const M = basisM(sf.o, sf.u, sf.n, sf.v.clone().negate(), 1); const sc = new THREE.Matrix4().makeScale(1, h, 1); stacks.push({ M: M.multiply(sc), col: [rnd() < 0.5 ? 0.04 : 0.62, 0.35, 0.7] }); }
  group.add(makeInst(stackG, MATS.inst, stacks));
  // skeletal tail: vertebra drums with a ring of pistons between them
  const drum = mergeColored([[lathe([[0.01, -16], [9, -16], [10, -14], [8, -12], [8, 12], [10, 14], [9, 16], [0.01, 16]], 20).rotateZ(Math.PI / 2), [0.02, 0.3, 0.6]]]);
  const vd = [], ph = [], pr = [], pg = pistonHousing(0.9, 12), rg = pistonRod(0.9, 9);
  for (let i = 0; i <= 12; i++) {
    const x = -760 + i * 40, rr = Math.max(hullRY(x) * 0.42, 9);
    vd.push({ M: composeM(V3(x + 20, 0, 0), new THREE.Quaternion(), rr / 9.0), col: [0.04 + (i % 3) * 0.02, 0.3, 0.5] });
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + i * 0.3, p = V3(x + 6, rr * 0.95 * Math.cos(a), rr * 0.95 * Math.sin(a)); const q = basisQuat(V3(0, 1, 0), V3(-1, 0, 0), V3(0, 0, 1)); ph.push({ M: composeM(p, q, 1), col: [0.33, 0.2, 0.7] }); pr.push({ M: composeM(p.clone().add(V3(-0.2, 0, 0)), q, 1), col: [0.62, 0.0, 0.8], anim: [4, SW.w, -SW.k * x * 0 + (k + i * 0.7) * 0.4 + (-SW.k * x) , 7.0] }); }
  }
  group.add(makeInst(drum, MATS.rib2 || (MATS.rib2 = makeMat({ vertexColors: false, anim: true, feat: 0.22, bump: 1.0, oil: 0.5 })), vd));
  group.add(makeInst(pg, MATS.inst, ph)); group.add(makeInst(rg, MATS.inst, pr));
}

/* ---------- the miniature city and the orrery heart ---------- */
const CITY = { x0: -40, x1: 590, floorY: -76 };
function cityWidth(x) { const ry = hullRY(x), rz = hullRZ(x); const k = Math.max(0, 1 - Math.pow((-CITY.floorY) / ry, 2)); return Math.max(0, rz * Math.sqrt(k) - 10); }
function buildCity(group) {
  const rnd = mulberry32(9090);
  const towerG = (() => { const parts = []; const b = new THREE.BoxGeometry(1, 0.86, 1); b.translate(0, 0.43, 0); parts.push(b.toNonIndexed());
    const f = new THREE.CylinderGeometry(0.34, 0.5 * Math.SQRT2, 0.14, 4, 1).rotateY(Math.PI / 4); f.translate(0, 0.93, 0); parts.push(f.toNonIndexed()); return BGU.mergeGeometries(parts); })();
  const tankG = new THREE.CylinderGeometry(0.5, 0.5, 1, 14, 1).translate(0, 0.5, 0);
  const spireG = BGU.toCreasedNormals(lathe([[0.01, 0], [0.5, 0], [0.32, 0.18], [0.14, 0.7], [0.01, 1.0]], 8).toNonIndexed(), 0.6);
  const t = [], tk = [], sp = [], deck = [];
  const hf = (x, z) => { const v = Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.033 - 0.7) + Math.sin(x * 0.0071 + z * 0.0043) * 0.6 + Math.sin(x * 0.07 + z * 0.052) * 0.25; return v; };
  for (let x = CITY.x0 + 3; x < CITY.x1; x += 6.4) {
    const hw = cityWidth(x); if (hw < 10) continue;
    for (let z = -hw; z < hw; z += 6.4) {
      if (rnd() < 0.12) continue; const px = x + (rnd() - 0.5) * 2.2, pz = z + (rnd() - 0.5) * 2.2;
      const dCore = Math.hypot((px - 250) / 190, pz / 70), h0 = 9 + 22 * Math.max(0, 1 - dCore) + 8 * Math.max(0, hf(px, pz)) + rnd() * 14 + (rnd() < 0.06 ? 30 + rnd() * 26 : 0);
      const w = 3.6 + rnd() * 2.4, d = 3.6 + rnd() * 2.4; const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), (rnd() < 0.5 ? 0 : Math.PI / 2));
      const c = [0.2 + rnd() * 0.5, 0, 0];
      if (rnd() < 0.14) tk.push({ M: composeM(V3(px, CITY.floorY, pz), q, V3(w, h0 * 0.55, w)), col: c });
      else { t.push({ M: composeM(V3(px, CITY.floorY, pz), q, V3(w, h0, d)), col: c }); if (rnd() < 0.34) sp.push({ M: composeM(V3(px, CITY.floorY + h0 * 0.99, pz), new THREE.Quaternion(), V3(w * 0.55, 6 + rnd() * 22 + (h0 > 40 ? 18 : 0), w * 0.55)), col: [0.04, 0.3, 0.7] }); }
    }
  }
  MATS.city = makeMat({ kind: 'city', anim: true, feat: 1 });
  group.add(makeInst(towerG, MATS.city, t, { cast: true })); group.add(makeInst(tankG, MATS.city, tk, { cast: true }));
  group.add(makeInst(spireG, MATS.inst, sp));
  KEEP.cityBuildings = t.length + tk.length + sp.length;
  // deck under the city + a ring road of lamps is implied by the window light
  const deckG = new THREE.BoxGeometry(660, 3, 230).toNonIndexed(); group.add(makeInst(deckG, MATS.inst, [{ M: composeM(V3(280, CITY.floorY - 1.6, 0), new THREE.Quaternion(), 1), col: [0.62, 0.3, 0.4] }]));
  // lantern launch pads: remember emission points
  KEEP.cityTowers = t;
}
const ORR = { x: 232, y: -14, z: 0 };
function buildOrrery(group) {
  const mO = MATS.orr = makeMat({ anim: true, feat: 0.2, bump: 1.0, oil: 0.5 });
  const c0 = V3(ORR.x, ORR.y, ORR.z), qI = new THREE.Quaternion();
  // armillary rings: each hoop flips about its own diameter at its own rate
  const ringS = [[44, 0.6, 0.35, 0.0], [36, 1.1, -0.5, 0.35], [29, 0.2, 0.7, 0.7], [22, -0.8, -0.95, 0.15], [16, 0.3, 1.3, 0.9]];
  group.add(makeInst(ringTorus(1, 0.035, 96, 10), mO, ringS.map(([r, tilt, w, col], k) => ({ M: composeM(c0, new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, k * 0.9, k * 0.4)), r), col: [col, 0.2, 0.7], anim: [7, w, k, 0] }))));
  // arms with planets; the whole arm+planet pair swings about the vertical axis through the core
  const armG = new THREE.CylinderGeometry(0.35, 0.35, 1, 8).rotateZ(Math.PI / 2).translate(0.5, 0, 0);
  for (let k = 0; k < 6; k++) {
    const r = 14 + k * 8, pr = 2.4 + (k % 3) * 1.1, w = 0.8 / (1 + k * 0.45) * (k % 2 ? -1 : 1);
    const pl = new THREE.SphereGeometry(pr, 22, 16).translate(r, 0, 0), arm = armG.clone().scale(r, 1, 1);
    const g = mergeColored([[arm, [0.05, 0.2, 0.6]], [pl, [0.04 + k * 0.12, 0.1, 0.85]]]);
    group.add(makeInst(g, mO, [{ M: composeM(c0, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, k * 1.1, 0)), 1), col: [0.04 + k * 0.1, 0.15, 0.75], anim: [7, w, k, 0] }]));
  }
  // glowing core + central spire
  const lampM = MATS.lampOr = makeMat({ kind: 'lamp', anim: true });
  group.add(makeInst(new THREE.SphereGeometry(9, 40, 28), lampM, [{ M: composeM(c0, qI, 1), col: [7, 4, 1.4] }], { cast: false }));
  const spireTall = BGU.toCreasedNormals(lathe([[0.01, 0], [3.2, 0], [2.4, 30], [1.4, 80], [0.01, 110]], 16).toNonIndexed(), 0.6);
  group.add(makeInst(spireTall, MATS.inst, [{ M: composeM(V3(ORR.x, CITY.floorY, ORR.z), qI, 1), col: [0.0, 0.2, 0.8] }]));
  KEEP.orrery = c0.clone();
}

// ---------------------------------------------------------------------------
// mechs. Base units: standing height 10. Root = pelvis centre, facing +Z.
// Original designs: lens-eyed pilot, and diving-bell headed industrial giants.
// ---------------------------------------------------------------------------
const LIVERY = [
  { main: srgb(246, 112, 18), accent: srgb(0, 150, 156), trim: srgb(250, 196, 28), main2: srgb(222, 82, 16) },
  { main: srgb(22, 78, 205), accent: srgb(250, 192, 14), trim: srgb(226, 230, 236), main2: srgb(14, 52, 150) },
  { main: srgb(12, 158, 108), accent: srgb(232, 236, 230), trim: srgb(250, 160, 30), main2: srgb(8, 112, 84) },
  { main: srgb(186, 16, 44), accent: srgb(255, 188, 54), trim: srgb(240, 232, 214), main2: srgb(130, 10, 34) },
  { main: srgb(176, 78, 228), accent: srgb(200, 56, 214), trim: srgb(255, 190, 60), main2: srgb(206, 204, 214) },
];
const ARM_L1 = 1.9, ARM_L2 = 1.8;

function mats(tier) {
  const L = LIVERY[tier];
  const big = tier >= 3;
  return {
    main: { c: L.main, r: 0.42, m: tier === 4 ? MAT.PEARL : MAT.PAINT, p: tier === 0 ? 40 : tier === 1 ? 30 : 22 },
    mainPlain: { c: L.main, r: 0.4, m: tier === 4 ? MAT.PEARL : MAT.PAINT, p: 0 },
    // the giant wears gold multilayer insulation, as spacecraft do
    main2: tier === 4 ? { c: [1.0, 0.76, 0.3], r: 0.5, m: MAT.GOLD, p: 140 } : { c: L.main2, r: 0.45, m: big ? MAT.CERAMIC : MAT.PAINT, p: big ? 8 : 18 },
    accent: { c: L.accent, r: 0.4, m: tier === 3 ? MAT.GOLD : MAT.PAINT, p: tier === 3 ? 30 : 22 },
    accentPlain: { c: L.accent, r: 0.36, m: tier === 3 ? MAT.GOLD : MAT.PAINT, p: 0 },
    trim: { c: L.trim, r: 0.4, m: tier >= 4 ? MAT.GOLD : MAT.PAINT, p: tier >= 4 ? 20 : 0 },
    steel: { c: [0.5, 0.5, 0.52], r: 0.38, m: MAT.STEEL },
    heat: { c: [0.5, 0.5, 0.52], r: 0.32, m: MAT.STEEL, p: 255 },
    alu: { c: [0.8, 0.8, 0.82], r: 0.34, m: MAT.ALU },
    dark: { c: [0.035, 0.037, 0.045], r: 0.42, m: MAT.DARK },
    gun: { c: [0.09, 0.095, 0.11], r: 0.35, m: MAT.DARK },
    chrome: { c: [0.7, 0.7, 0.72], r: 0.1, m: MAT.CHROME },
    gold: { c: [1.0, 0.72, 0.3], r: 0.22, m: MAT.GOLD },
    goldPaint: { c: [1.0, 0.7, 0.08], r: 0.34, m: MAT.PAINT, p: 0 },
    foil: { c: [1.0, 0.72, 0.3], r: 0.28, m: MAT.GOLD, p: 140 },
    copper: { c: [0.9, 0.6, 0.5], r: 0.3, m: MAT.COPPER },
    rubber: { c: [0.022, 0.022, 0.025], r: 0.7, m: MAT.RUBBER },
    stripe: { c: srgb(250, 188, 10), r: 0.45, m: MAT.STRIPE, p: 14 },
    cableR: { c: srgb(196, 24, 30), r: 0.4, m: MAT.CABLE },
    cableY: { c: srgb(240, 190, 10), r: 0.4, m: MAT.CABLE },
    cableB: { c: srgb(24, 90, 220), r: 0.4, m: MAT.CABLE },
    cableT: { c: srgb(0, 168, 168), r: 0.4, m: MAT.CABLE },
    cableK: { c: [0.02, 0.02, 0.022], r: 0.45, m: MAT.CABLE },
  };
}
const emit = (c, k, m = MAT.EMIT) => ({ c, r: 1, m, p: Math.round(255 * Math.sqrt(k / 40)) });

// scatter small functional detail over a rectangular face
// o: centre, u/v: half-extent vectors, n: outward normal
function greebleFace(b, r, mt, o, u, v, n, count, size) {
  const at = (a, c, lift) => o.clone().addScaledVector(u, a).addScaledVector(v, c).addScaledVector(n, lift);
  const basis = (a, c, lift, rot) => {
    const x = u.clone().normalize(), z = v.clone().normalize(), y = n.clone().normalize();
    const m = new THREE.Matrix4().makeBasis(x, y, z);
    if (rot) m.multiply(new THREE.Matrix4().makeRotationY(rot));
    m.setPosition(at(a, c, lift));
    return m;
  };
  for (let i = 0; i < count; i++) {
    const a = (r() - 0.5) * 1.7, c = (r() - 0.5) * 1.7, k = r(), s = size * (0.6 + r() * 0.9);
    if (k < 0.2) { // junction box with bolts
      const w = s * (1.4 + r()), d = s * (0.9 + r() * 0.8), h = s * (0.25 + r() * 0.3);
      b.box(w, h, d, s * 0.08, basis(a, c, h / 2), r() < 0.5 ? mt.gun : mt.accentPlain);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(pBolt(), mmul(basis(a, c, h), M(sx * w * 0.38, 0, sz * d * 0.38, 0, 0, 0, s * 0.09, s * 0.09, s * 0.09)), mt.steel);
    } else if (k < 0.38) { // pipe run with clamps
      const len = s * (3 + r() * 4), rr = s * (0.09 + r() * 0.1), rot = r() < 0.5 ? 0 : PI / 2;
      const m = basis(a, c, rr * 1.5, rot);
      const mm = r() < 0.4 ? mt.copper : r() < 0.6 ? mt.chrome : r() < 0.8 ? mt.cableR : mt.steel;
      b.add(pCyl(rr, len, 10, rr * 0.2), mmul(m, M(0, 0, 0, 0, 0, PI / 2)), mm);
      for (const e of [-0.42, 0, 0.42]) b.box(rr * 1.2, rr * 2.4, rr * 2.9, rr * 0.2, mmul(m, M(e * len, -rr * 0.3, 0)), mt.dark);
      for (const e of [-0.5, 0.5]) b.add(pCyl(rr * 1.5, rr * 1.2, 6, rr * 0.2), mmul(m, M(e * len, 0, 0, 0, 0, PI / 2)), mt.steel);
    } else if (k < 0.52) { // round hatch
      const rr = s * (0.5 + r() * 0.6);
      b.add(pCyl(rr, s * 0.16, 28, s * 0.04), basis(a, c, s * 0.08), r() < 0.5 ? mt.mainPlain : mt.steel);
      b.add(pRing(rr * 0.7, rr * 0.55, s * 0.1, 28, s * 0.02), basis(a, c, s * 0.18), mt.gun);
      b.boltCircle(at(a, c, s * 0.16), n, rr * 0.86, 10, s * 0.07, mt.steel, r() * TAU);
      b.box(rr * 0.9, s * 0.09, s * 0.13, s * 0.03, basis(a, c, s * 0.26, r() * PI), mt.dark);
    } else if (k < 0.66) { // louvred vent
      const w = s * (1.6 + r()), d = s * (1.0 + r() * 0.6);
      b.box(w, s * 0.1, d, s * 0.02, basis(a, c, s * 0.05), mt.dark);
      for (let j = 0; j < 6; j++) b.box(w * 0.86, s * 0.07, d * 0.07, s * 0.015, mmul(basis(a, c, s * 0.14), M(0, 0, (j - 2.5) * d * 0.145, 0.6, 0, 0)), mt.gun);
      for (const sx of [-1, 1]) b.box(s * 0.12, s * 0.2, d * 1.04, s * 0.03, mmul(basis(a, c, s * 0.1), M(sx * w * 0.47, 0, 0)), mt.mainPlain);
    } else if (k < 0.74) { // lifting eye
      b.box(s * 0.5, s * 0.2, s * 0.3, s * 0.05, basis(a, c, s * 0.1), mt.steel);
      b.add(pTorus(s * 0.2, s * 0.065, 20, 8), mmul(basis(a, c, s * 0.36), M(0, 0, 0, PI / 2, 0, 0)), mt.gun);
    } else if (k < 0.82) { // handrail
      const len = s * (3 + r() * 2), rot = r() < 0.5 ? 0 : PI / 2, m = basis(a, c, 0, rot), h = s * 0.45;
      b.tube([V3(-len / 2, 0, 0), V3(-len / 2, h, 0), V3(-len / 2 + h * 0.4, h * 1.25, 0), V3(len / 2 - h * 0.4, h * 1.25, 0), V3(len / 2, h, 0), V3(len / 2, 0, 0)], s * 0.05, 7, 30, mt.trim, {}, m);
    } else if (k < 0.92) { // bolt field / plate patch
      const w = s * (1.2 + r()), d = s * (0.8 + r());
      b.box(w, s * 0.07, d, s * 0.02, basis(a, c, s * 0.035), r() < 0.35 ? mt.main2 : mt.steel);
      for (let j = 0; j < 5; j++) for (const sz of [-1, 1]) b.add(pBolt(), mmul(basis(a, c, s * 0.07), M((j - 2) * w * 0.21, 0, sz * d * 0.4, 0, 0, 0, s * 0.055, s * 0.055, s * 0.055)), mt.alu);
    } else { // status lamp
      const col = [srgb(255, 170, 30), srgb(40, 230, 255), srgb(255, 40, 170), srgb(80, 255, 120)][(r() * 4) | 0];
      b.add(pCyl(s * 0.2, s * 0.18, 14, s * 0.04), basis(a, c, s * 0.09), mt.dark);
      b.add(pSphere(s * 0.13, 10, 6, 0, PI / 2), basis(a, c, s * 0.17), emit(col, 5, MAT.LAMP));
    }
  }
}

// a corrugated or braided hose with metal end fittings
function hose(b, mt, pts, rad, mat, ribbed) {
  const segs = Math.max(24, Math.round(pts.length * 12));
  b.tube(pts, rad, 10, segs, mat, ribbed ? { rib: rad * 1.05 } : {});
  for (const end of [0, 1]) {
    const p = end ? pts[pts.length - 1] : pts[0], q = end ? pts[pts.length - 2] : pts[1];
    const d = q.clone().sub(p).normalize();
    b.add(pCyl(rad * 1.32, rad * 2.0, 12, rad * 0.2), frameY(p.clone().addScaledVector(d, rad * 0.7), d), mt.chrome);
    b.add(pCyl(rad * 1.5, rad * 0.7, 6, rad * 0.15), frameY(p.clone().addScaledVector(d, rad * 1.9), d), mt.steel);
  }
}

// ---------------------------------------------------------------- piston
function makePiston(zoneMat, mt, L1, L2, r, seed) {
  const a = new Builder(seed), c = new Builder(seed + 1);
  a.cyl(r, L1, 16, r * 0.18, M(0, L1 / 2, 0), mt.gun);
  a.ring(r * 1.18, r * 0.5, r * 0.8, 16, r * 0.12, M(0, L1, 0), mt.steel);
  a.ring(r * 1.1, r * 0.8, r * 0.5, 16, r * 0.1, M(0, r * 0.8, 0), mt.accentPlain);
  a.cyl(r * 1.25, r * 2.6, 18, r * 0.2, M(0, 0, 0, 0, 0, PI / 2), mt.steel);
  a.cyl(r * 0.55, r * 3.0, 6, r * 0.1, M(0, 0, 0, 0, 0, PI / 2), mt.chrome);
  c.cyl(r * 0.56, L2, 14, r * 0.08, M(0, L2 / 2, 0), mt.chrome);
  c.ring(r * 0.72, r * 0.3, r * 0.6, 14, r * 0.1, M(0, r * 1.2, 0), mt.steel);
  c.cyl(r * 1.05, r * 2.2, 18, r * 0.2, M(0, 0, 0, 0, 0, PI / 2), mt.steel);
  c.cyl(r * 0.48, r * 2.6, 6, r * 0.1, M(0, 0, 0, 0, 0, PI / 2), mt.chrome);
  return { a: a.mesh(zoneMat, 'pistonA'), b: c.mesh(zoneMat, 'pistonB') };
}
const _up = new THREE.Vector3(0, 1, 0);
function aimPiston(p, A, B) {
  const d = B.clone().sub(A).normalize();
  p.a.position.copy(A); p.a.quaternion.setFromUnitVectors(_up, d);
  p.b.position.copy(B); p.b.quaternion.setFromUnitVectors(_up, d.clone().negate());
}

// orient a limb group so that local -Y runs from a to b, local +Z toward hint
function aimLimb(g, a, b, hint) {
  const y = a.clone().sub(b).normalize();
  const x = new THREE.Vector3().crossVectors(y, hint).normalize();
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  g.position.copy(a);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
function limbPoint(g, p) { return p.clone().applyQuaternion(g.quaternion).add(g.position); }

// ---------------------------------------------------------------- limbs
function buildUpperArm(zm, mt, side, st, seed, detail) {
  const b = new Builder(seed), r = rng(seed);
  const w = 0.46 * st;
  // shoulder hub
  b.cyl(0.40 * st, 0.62 * st, 32, 0.05, M(0, 0, 0, 0, 0, PI / 2), mt.gun);
  b.ring(0.47 * st, 0.30 * st, 0.13, 36, 0.03, M(side * 0.34 * st, 0, 0, 0, 0, PI / 2), mt.steel);
  b.boltCircle(V3(side * (0.34 * st + 0.07), 0, 0), V3(side, 0, 0), 0.39 * st, 18, 0.028, mt.chrome);
  b.cyl(0.2 * st, 0.1, 24, 0.03, M(side * (0.34 * st + 0.09), 0, 0, 0, 0, PI / 2), mt.accentPlain);
  // structural beam
  b.box(w * 0.8, ARM_L1 * 0.78, w * 0.92, 0.05, M(0, -ARM_L1 * 0.5, 0), mt.accent);
  // armour shell: outer side and front/back cheeks
  const sh = [[-0.34, -0.7], [0.34, -0.7], [0.4, -0.5], [0.4, 0.52], [0.26, 0.72], [-0.26, 0.72], [-0.4, 0.52], [-0.4, -0.5]].map((p) => [p[0] * st * 0.9, p[1]]);
  b.plate(sh, 0.13, 0.035, M(side * w * 0.55, -ARM_L1 * 0.5, 0, 0, PI / 2, side * -PI / 2), mt.main);
  for (const z of [-1, 1]) {
    b.box(w * 0.74, 1.05, 0.1, 0.03, M(side * 0.04, -ARM_L1 * 0.47, z * (w * 0.52)), mt.main);
    b.boltRow(V3(-w * 0.28, -0.46, z * (w * 0.57)), V3(-w * 0.28, -1.36, z * (w * 0.57)), V3(0, 0, z), 7, 0.021, mt.steel);
    b.boltRow(V3(w * 0.3, -0.46, z * (w * 0.57)), V3(w * 0.3, -1.36, z * (w * 0.57)), V3(0, 0, z), 7, 0.021, mt.steel);
  }
  b.box(w * 0.9, 0.12, w * 1.12, 0.025, M(0, -0.46, 0), mt.stripe);
  greebleFace(b, r, mt, V3(side * w * 0.64, -0.95, 0), V3(0, 0.55, 0), V3(0, 0, w * 0.34), V3(side, 0, 0), Math.round(9 * detail), 0.1);
  greebleFace(b, r, mt, V3(0, -0.95, w * 0.58), V3(0, 0.5, 0), V3(w * 0.26, 0, 0), V3(0, 0, 1), Math.round(5 * detail), 0.08);
  // elbow clevis
  for (const x of [-1, 1]) {
    b.box(0.12, 0.5, w * 0.9, 0.035, M(x * w * 0.42, -ARM_L1 + 0.12, 0), mt.gun);
    b.cyl(0.25 * st, 0.1, 28, 0.025, M(x * (w * 0.42 + 0.09), -ARM_L1, 0, 0, 0, PI / 2), mt.steel);
    b.boltCircle(V3(x * (w * 0.42 + 0.145), -ARM_L1, 0), V3(x, 0, 0), 0.18 * st, 10, 0.022, mt.chrome);
  }
  b.cyl(0.09, w * 1.2, 16, 0.015, M(0, -ARM_L1, 0, 0, 0, PI / 2), mt.chrome);
  // hoses and cables along the inner side
  for (let i = 0; i < 3; i++) {
    const x = -side * (w * 0.45 + 0.04 + 0.01 * i), z = -0.16 + i * 0.16;
    hose(b, mt, [V3(x * 0.6, -0.12, z), V3(x * 1.08, -0.55, z * 1.2), V3(x * 1.1, -1.25, z * 1.1), V3(x * 0.7, -1.7, z * 0.8)], 0.045, i === 1 ? mt.rubber : mt.cableK, i === 1);
  }
  const cols = [mt.cableR, mt.cableY, mt.cableB, mt.cableT];
  for (let i = 0; i < 4; i++) b.tube([V3(side * 0.05, -0.2, -w * 0.5 - 0.03 - i * 0.012), V3(-0.12 + i * 0.07, -0.8, -w * 0.58), V3(-0.1 + i * 0.06, -1.3, -w * 0.57), V3(0, -1.72, -w * 0.48)], 0.017, 6, 26, cols[i]);
  for (const y of [-0.62, -1.18]) b.box(0.34, 0.06, 0.07, 0.015, M(0, y, -w * 0.58), mt.steel);
  return b.mesh(zm, 'upperArm');
}

function buildForearm(zm, mt, side, st, seed, detail) {
  const b = new Builder(seed), r = rng(seed);
  const w = 0.62 * st;
  b.cyl(0.22 * st, w * 0.64, 28, 0.03, M(0, 0, 0, 0, 0, PI / 2), mt.gun);
  b.box(w * 0.62, 0.45, w * 0.62, 0.06, M(0, -0.28, 0), mt.gun);
  const prof = [[0, 0.62], [0.30 * st, 0.62], [0.355 * st, 0.57], [0.38 * st, 0.1], [0.33 * st, -0.55], [0.28 * st, -0.62], [0, -0.62]].map((p) => [p[0], p[1], 1]);
  b.lathe(prof, 8, M(0, -0.95, 0, 0, PI / 8, 0), mt.main);
  for (const y of [-0.5, -1.45]) { b.ring(0.40 * st, 0.30 * st, 0.07, 8, 0.015, M(0, y, 0, 0, PI / 8, 0), mt.gun); }
  // outer armour slab with vents
  b.box(0.12, 0.88, w * 0.62, 0.035, M(side * w * 0.58, -0.92, 0), mt.main2);
  greebleFace(b, r, mt, V3(side * (w * 0.58 + 0.06), -0.92, 0), V3(0, 0.42, 0), V3(0, 0, w * 0.28), V3(side, 0, 0), Math.round(8 * detail), 0.085);
  greebleFace(b, r, mt, V3(0, -0.9, w * 0.57), V3(0, 0.38, 0), V3(w * 0.2, 0, 0), V3(0, 0, 1), Math.round(5 * detail), 0.075);
  for (let i = 0; i < 7; i++) b.box(0.05, 0.05, w * 0.44, 0.012, M(-side * w * 0.58, -0.66 - i * 0.09, 0, 0, 0, side * 0.5), mt.dark);
  // cable carrier (linked chain) along the back
  for (let i = 0; i < 22; i++) {
    const u = i / 21, y = -0.18 - u * 1.35, z = -w * 0.5 - 0.13 * Math.sin(u * PI);
    const dz = -0.13 * PI * Math.cos(u * PI);
    b.box(0.2, 0.058, 0.09, 0.014, M(0, y, z, Math.atan2(dz, 1.35), 0, 0), i % 2 ? mt.rubber : mt.dark);
    for (const x of [-1, 1]) b.add(pBolt(), M(x * 0.102, y, z, 0, 0, -x * PI / 2, 0.018, 0.018, 0.018), mt.steel);
  }
  // wrist
  b.cyl(0.29 * st, 0.16, 32, 0.03, M(0, -ARM_L2 + 0.18, 0), mt.steel);
  b.ring(0.33 * st, 0.2 * st, 0.07, 32, 0.015, M(0, -ARM_L2 + 0.08, 0), mt.accentPlain);
  b.boltCircle(V3(0, -ARM_L2 + 0.118, 0), V3(0, 1, 0), 0.27 * st, 14, 0.022, mt.chrome);
  b.ring(0.36 * st, 0.31 * st, 0.12, 32, 0.012, M(0, -1.5, 0), mt.stripe);
  for (let i = 0; i < 3; i++) hose(b, mt, [V3(side * 0.1 - 0.12 + i * 0.12, -0.22, w * 0.42), V3(-0.14 + i * 0.14, -0.6, w * 0.64), V3(-0.12 + i * 0.12, -1.25, w * 0.6), V3(-0.08 + i * 0.08, -1.66, w * 0.3)], 0.032, i === 1 ? mt.cableR : mt.cableK, false);
  return b.mesh(zm, 'forearm');
}

// hand: local +Z along fingers, -Y is the palm side
function buildHand(zm, mt, side, st, seed) {
  const g = new THREE.Group();
  const b = new Builder(seed);
  const w = 0.58 * st;
  b.cyl(0.2 * st, 0.2, 24, 0.03, M(0, 0, 0.04, PI / 2, 0, 0), mt.gun);
  b.box(w, 0.2 * st, 0.46, 0.05, M(0, 0.01, 0.34), mt.gun);
  b.box(w * 0.92, 0.09, 0.4, 0.028, M(0, 0.15 * st, 0.32), mt.main);
  b.box(w * 0.86, 0.06, 0.34, 0.02, M(0, -0.12 * st, 0.36), mt.rubber);
  b.boltRow(V3(-w * 0.34, 0.15 * st + 0.048, 0.18), V3(w * 0.34, 0.15 * st + 0.048, 0.18), V3(0, 1, 0), 5, 0.018, mt.steel);
  b.boltRow(V3(-w * 0.34, 0.15 * st + 0.048, 0.46), V3(w * 0.34, 0.15 * st + 0.048, 0.46), V3(0, 1, 0), 5, 0.018, mt.steel);
  b.cyl(0.062, w * 1.04, 14, 0.012, M(0, 0, 0.6, 0, 0, PI / 2), mt.chrome);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * w * 0.32;
    b.tube([V3(x * 0.5, 0.17 * st, 0.06), V3(x * 0.9, 0.23 * st, 0.32), V3(x, 0.1 * st, 0.58)], 0.022, 6, 12, mt.chrome);
  }
  g.add(b.mesh(zm, 'palm'));
  const lens = [0.34, 0.28, 0.23];
  const fingers = [];
  const makeFinger = (base, quat, scale, n) => {
    let parent = new THREE.Group();
    parent.position.copy(base); if (quat) parent.quaternion.copy(quat);
    g.add(parent);
    const joints = [];
    for (let s = 0; s < n; s++) {
      const j = new THREE.Group();
      j.position.set(0, 0, s === 0 ? 0 : lens[s - 1] * scale);
      parent.add(j);
      const f = new Builder(seed * 31 + s + joints.length);
      const L = lens[s] * scale, fw = (0.145 - s * 0.016) * st;
      f.cyl(0.056 * scale, fw * 1.28, 16, 0.01, M(0, 0, 0, 0, 0, PI / 2), mt.steel);
      f.cyl(0.026 * scale, fw * 1.42, 6, 0.006, M(0, 0, 0, 0, 0, PI / 2), mt.chrome);
      f.box(fw * 0.78, fw * 0.72, L * 0.76, 0.022, M(0, 0, L * 0.5), mt.gun);
      f.box(fw, 0.055, L * 0.62, 0.02, M(0, fw * 0.42, L * 0.5), s === 1 ? mt.accentPlain : mt.mainPlain);
      f.box(fw * 0.82, 0.05, L * 0.56, 0.018, M(0, -fw * 0.42, L * 0.52), mt.rubber);
      for (const x of [-1, 1]) {
        f.cyl(0.011, L * 0.82, 8, 0.003, M(x * fw * 0.47, fw * 0.2, L * 0.48, PI / 2, 0, 0), mt.chrome);
        f.cyl(0.02, L * 0.32, 8, 0.004, M(x * fw * 0.47, fw * 0.2, L * 0.28, PI / 2, 0, 0), mt.dark);
        f.add(pBolt(), M(x * fw * 0.5, fw * 0.1, L * 0.76, 0, 0, -x * PI / 2, 0.014, 0.014, 0.014), mt.chrome);
      }
      f.add(pBolt(), M(0, fw * 0.45, L * 0.32, 0, 0, 0, 0.014, 0.014, 0.014), mt.steel);
      f.add(pBolt(), M(0, fw * 0.45, L * 0.68, 0, 0, 0, 0.014, 0.014, 0.014), mt.steel);
      if (s === n - 1) f.sphere(fw * 0.42, 14, 8, M(0, -0.01, L * 0.9, PI / 2, 0, 0, 1, 1, 0.8), mt.rubber, 0, PI / 2);
      j.add(f.mesh(zm, 'finger'));
      joints.push(j);
      parent = j;
    }
    return joints;
  };
  for (let i = 0; i < 3; i++) fingers.push(makeFinger(V3((i - 1) * w * 0.32, 0, 0.61), null, 1.0 - Math.abs(i - 1) * 0.06, 3));
  const tq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, -side * 0.85, side * 0.9, 'YXZ'));
  const thumb = makeFinger(V3(-side * w * 0.52, -0.05, 0.26), tq, 1.05, 2);
  const b2 = new Builder(seed + 9);
  b2.box(0.2, 0.17, 0.2, 0.04, M(-side * w * 0.5, -0.04, 0.24, 0, -side * 0.5, 0), mt.gun);
  g.add(b2.mesh(zm, 'thumbBase'));
  g.userData.curl = (c) => {
    for (let i = 0; i < 3; i++) {
      const k = c * (1 + (i - 1) * 0.06);
      fingers[i][0].rotation.x = k * 0.95; fingers[i][1].rotation.x = k * 1.15; fingers[i][2].rotation.x = k * 0.85;
    }
    thumb[0].rotation.x = c * 0.55; thumb[1].rotation.x = c * 0.75;
  };
  return g;
}

function buildThigh(zm, mt, side, st, seed, detail) {
  const b = new Builder(seed), r = rng(seed);
  const L = 2.3, w = 0.74 * st;
  b.cyl(0.42 * st, w * 1.05, 32, 0.05, M(0, 0, 0, 0, 0, PI / 2), mt.gun);
  b.box(w * 0.7, L * 0.8, w * 0.7, 0.08, M(0, -L * 0.5, 0), mt.gun);
  const prof = [[0, 0.82], [0.40 * st, 0.82], [0.46 * st, 0.74], [0.48 * st, 0.2], [0.40 * st, -0.74], [0.34 * st, -0.82], [0, -0.82]].map((p) => [p[0], p[1], 1]);
  b.lathe(prof, 8, M(0, -L * 0.5, 0.02, 0, PI / 8, 0), mt.main);
  b.box(w * 0.66, L * 0.56, 0.14, 0.04, M(0, -L * 0.5, w * 0.62), mt.main2);
  b.box(0.14, L * 0.52, w * 0.6, 0.04, M(side * w * 0.64, -L * 0.52, 0), mt.accent);
  for (const y of [-0.42, -1.88]) b.ring(0.52 * st, 0.4 * st, 0.1, 8, 0.02, M(0, y, 0.02, 0, PI / 8, 0), mt.stripe);
  greebleFace(b, r, mt, V3(0, -L * 0.5, w * 0.7), V3(0, 0.62, 0), V3(w * 0.28, 0, 0), V3(0, 0, 1), Math.round(10 * detail), 0.11);
  greebleFace(b, r, mt, V3(side * (w * 0.64 + 0.07), -L * 0.52, 0), V3(0, 0.56, 0), V3(0, 0, w * 0.26), V3(side, 0, 0), Math.round(8 * detail), 0.1);
  for (const x of [-1, 1]) {
    b.box(0.16, 0.62, w * 0.86, 0.05, M(x * w * 0.4, -L + 0.14, 0), mt.gun);
    b.cyl(0.3 * st, 0.12, 28, 0.03, M(x * (w * 0.4 + 0.11), -L, 0, 0, 0, PI / 2), mt.steel);
    b.boltCircle(V3(x * (w * 0.4 + 0.175), -L, 0), V3(x, 0, 0), 0.22 * st, 12, 0.028, mt.chrome);
  }
  for (let i = 0; i < 3; i++) hose(b, mt, [V3(-0.2 + i * 0.2, -0.2, -w * 0.5), V3(-0.24 + i * 0.24, -0.8, -w * 0.74), V3(-0.2 + i * 0.2, -1.55, -w * 0.7), V3(-0.14 + i * 0.14, -2.08, -w * 0.45)], 0.055, i === 1 ? mt.rubber : mt.cableK, i === 1);
  return b.mesh(zm, 'thigh');
}

function buildShin(zm, mt, side, st, seed, detail) {
  const b = new Builder(seed), r = rng(seed);
  const L = 2.2, w = 0.7 * st;
  b.cyl(0.28 * st, w * 0.62, 28, 0.04, M(0, 0, 0, 0, 0, PI / 2), mt.gun);
  b.box(w * 0.66, L * 0.86, w * 0.62, 0.07, M(0, -L * 0.5, -0.04), mt.gun);
  const sh = [[-0.34, -0.75], [0.34, -0.75], [0.46, -0.45], [0.44, 0.55], [0.22, 0.8], [-0.22, 0.8], [-0.44, 0.55], [-0.46, -0.45]].map((p) => [p[0] * st, p[1]]);
  b.plate(sh, 0.2, 0.05, M(0, -L * 0.52, w * 0.5, -PI / 2, 0, 0), mt.main);
  for (const x of [-1, 1]) b.box(0.14, L * 0.62, w * 0.72, 0.045, M(x * w * 0.47, -L * 0.55, 0), mt.main);
  b.cyl(0.26 * st, 0.2, 8, 0.04, M(0, -0.04, w * 0.56, PI / 2, 0, 0), mt.accent);
  b.boltCircle(V3(0, -0.04, w * 0.56 + 0.11), V3(0, 0, 1), 0.18 * st, 8, 0.03, mt.chrome);
  b.box(w * 0.9, 0.16, 0.06, 0.02, M(0, -1.78, w * 0.62), mt.stripe);
  greebleFace(b, r, mt, V3(0, -L * 0.5, w * 0.64), V3(0, 0.55, 0), V3(w * 0.34, 0, 0), V3(0, 0, 1), Math.round(10 * detail), 0.1);
  greebleFace(b, r, mt, V3(side * (w * 0.47 + 0.07), -L * 0.55, 0), V3(0, 0.6, 0), V3(0, 0, w * 0.3), V3(side, 0, 0), Math.round(8 * detail), 0.095);
  b.cyl(0.24 * st, w * 1.1, 28, 0.04, M(0, -L, 0, 0, 0, PI / 2), mt.steel);
  for (let i = 0; i < 6; i++) b.ring(0.34 * st - i * 0.008, 0.2, 0.06, 28, 0.015, M(0, -L + 0.2 + i * 0.075, 0), mt.rubber);
  return b.mesh(zm, 'shin');
}

// foot: origin at ankle, sole at y = -0.45
function buildFoot(zm, mt, side, st, seed, detail) {
  const b = new Builder(seed), r = rng(seed);
  const wf = Math.pow(st, 1.7);
  const w = 0.92 * wf, d = 1.8 * Math.pow(st, 1.2);
  const sole = [[-w * 0.5, -d * 0.32], [-w * 0.3, -d * 0.4], [w * 0.3, -d * 0.4], [w * 0.5, -d * 0.32], [w * 0.55, d * 0.45], [w * 0.3, d * 0.62], [-w * 0.3, d * 0.62], [-w * 0.55, d * 0.45]];
  b.plate(sole, 0.2, 0.05, M(0, -0.33, 0), mt.gun);
  b.plate(sole.map((p) => [p[0] * 0.86, p[1] * 0.86]), 0.14, 0.04, M(0, -0.17, 0.02), mt.main);
  b.box(w * 0.62, 0.3, d * 0.42, 0.07, M(0, -0.04, -0.06), mt.main2);
  for (let i = 0; i < 9; i++) b.box(w * 1.06, 0.07, 0.08, 0.016, M(0, -0.42, -d * 0.34 + i * d * 0.115), mt.dark);
  for (const x of [-1, 0, 1]) {
    b.box(w * 0.27, 0.16, 0.42, 0.05, M(x * w * 0.31, -0.22, d * 0.5, 0.25, 0, 0), mt.main);
    b.cyl(0.05, w * 0.22, 12, 0.012, M(x * w * 0.31, -0.13, d * 0.34, 0, 0, PI / 2), mt.chrome);
  }
  b.boltRow(V3(-w * 0.44, -0.22, -d * 0.26), V3(-w * 0.44, -0.22, d * 0.36), V3(0, 1, 0), 9, 0.035, mt.steel);
  b.boltRow(V3(w * 0.44, -0.22, -d * 0.26), V3(w * 0.44, -0.22, d * 0.36), V3(0, 1, 0), 9, 0.035, mt.steel);
  greebleFace(b, r, mt, V3(0, -0.095, 0.5), V3(w * 0.34, 0, 0), V3(0, 0, d * 0.18), V3(0, 1, 0), Math.round(6 * detail), 0.1);
  for (const x of [-1, 1]) {
    b.box(0.16, 0.5, 0.5, 0.05, M(x * 0.36 * st, 0.0, 0), mt.gun);
    b.cyl(0.18, 0.12, 24, 0.02, M(x * (0.36 * st + 0.1), 0, 0, 0, 0, PI / 2), mt.steel);
  }
  b.box(w * 0.2, 0.09, 0.07, 0.015, M(w * 0.3, -0.2, -d * 0.4), emit(srgb(255, 40, 20), 3));
  b.box(w * 0.2, 0.09, 0.07, 0.015, M(-w * 0.3, -0.2, -d * 0.4), emit(srgb(255, 40, 20), 3));
  return b.mesh(zm, 'foot');
}

// ---------------------------------------------------------------- torso
function buildPelvis(zm, mt, st, seed, detail) {
  const b = new Builder(seed), r = rng(seed);
  const w = 1.55 * (1 + (st - 1) * 0.7);
  b.box(w * 0.7, 0.66, 0.95 * st, 0.12, M(0, 0, 0), mt.gun);
  b.box(w * 0.5, 0.5, 0.2, 0.06, M(0, -0.05, 0.55 * st), mt.main);
  b.box(w * 0.34, 0.22, 0.12, 0.03, M(0, -0.34, 0.54 * st), mt.stripe);
  for (const x of [-1, 1]) {
    b.cyl(0.46 * st, 0.34, 36, 0.05, M(x * w * 0.43, -0.04, 0, 0, 0, PI / 2), mt.steel);
    b.ring(0.52 * st, 0.4 * st, 0.12, 36, 0.025, M(x * (w * 0.43 + 0.17), -0.04, 0, 0, 0, PI / 2), mt.accentPlain);
    b.boltCircle(V3(x * (w * 0.43 + 0.235), -0.04, 0), V3(x, 0, 0), 0.46 * st, 20, 0.03, mt.chrome);
    b.box(0.34, 0.3, 0.8, 0.08, M(x * w * 0.42, 0.34, 0), mt.main);
    for (let i = 0; i < 3; i++) hose(b, mt, [V3(x * (0.1 + i * 0.1), 0.38, 0.42), V3(x * (0.3 + i * 0.13), 0.05, 0.66), V3(x * (0.5 + i * 0.13), -0.3, 0.5)], 0.045, mt.cableK, i === 1);
  }
  greebleFace(b, r, mt, V3(0, 0.0, 0.66 * st), V3(w * 0.22, 0, 0), V3(0, 0.22, 0), V3(0, 0, 1), Math.round(7 * detail), 0.09);
  greebleFace(b, r, mt, V3(0, 0.0, -0.49 * st), V3(w * 0.3, 0, 0), V3(0, 0.3, 0), V3(0, 0, -1), Math.round(8 * detail), 0.11);
  return b.mesh(zm, 'pelvis');
}

function buildTorso(zm, mt, st, seed, detail, tier) {
  const g = new THREE.Group();
  const b = new Builder(seed), r = rng(seed);
  const W = 2.25 * (1 + (st - 1) * 0.55), D = 1.35 * (1 + (st - 1) * 0.6);
  // waist slewing ring
  b.cyl(0.72 * st, 0.24, 48, 0.04, M(0, 0.06, 0), mt.steel);
  b.ring(0.84 * st, 0.64 * st, 0.1, 48, 0.025, M(0, 0.2, 0), mt.gun);
  b.boltCircle(V3(0, 0.255, 0), V3(0, 1, 0), 0.76 * st, 40, 0.032, mt.chrome);
  // abdomen: stacked segments with bellows and rams
  for (let i = 0; i < 3; i++) {
    const y = 0.42 + i * 0.27, k = 0.58 + i * 0.07;
    b.box(W * k * 0.82, 0.17, D * (0.64 + i * 0.05), 0.05, M(0, y, 0.02), i === 1 ? mt.accent : mt.main2);
    b.box(W * k * 0.66, 0.1, D * (0.52 + i * 0.05), 0.035, M(0, y + 0.135, 0), mt.rubber);
    b.boltRow(V3(-W * k * 0.34, y, D * (0.33 + i * 0.025)), V3(W * k * 0.34, y, D * (0.33 + i * 0.025)), V3(0, 0, 1), 8, 0.026, mt.steel);
  }
  for (const x of [-1, 1]) {
    b.cyl(0.095, 0.66, 18, 0.02, M(x * W * 0.31, 0.5, D * 0.2, 0, 0, -x * 0.16), mt.gun);
    b.cyl(0.055, 0.5, 14, 0.012, M(x * W * 0.37, 0.98, D * 0.2, 0, 0, -x * 0.16), mt.chrome);
    for (let i = 0; i < 4; i++) hose(b, mt, [V3(x * (0.15 + i * 0.09), 0.1, D * 0.42 - i * 0.06), V3(x * (0.35 + i * 0.12), 0.55, D * 0.5 - i * 0.04), V3(x * (0.42 + i * 0.13), 1.1, D * 0.38 - i * 0.02), V3(x * (0.38 + i * 0.14), 1.42, D * 0.3)], 0.042, [mt.cableK, mt.rubber, mt.cableR, mt.cableK][i], i === 1);
  }
  // chest block
  const cy = 2.05;
  b.box(W * 0.78, 1.38, D * 0.84, 0.14, M(0, cy, -0.04), mt.main2);
  for (const x of [-1, 1]) {
    // pectoral armour plates, angled
    const pl = [[0.1, -0.52], [0.72, -0.62], [0.98, -0.3], [0.98, 0.46], [0.74, 0.66], [0.1, 0.6]].map((p) => [x * p[0] * (W / 2.25), -p[1]]);
    b.plate(pl, 0.17, 0.045, M(0, cy + 0.08, D * 0.46, PI / 2, 0, 0), mt.main);
    for (let i = 0; i < 6; i++) {
      b.bolt(V3(x * (0.2 + i * 0.13) * (W / 2.25), cy + 0.6, D * 0.55), V3(0, 0, 1), 0.028, mt.steel);
      b.bolt(V3(x * 0.9 * (W / 2.25), cy + 0.42 - i * 0.14, D * 0.55), V3(0, 0, 1), 0.028, mt.steel);
    }
    // headlamp cluster
    b.box(0.34, 0.17, 0.12, 0.035, M(x * W * 0.3, cy + 0.44, D * 0.57), mt.dark);
    for (const k of [-0.08, 0.08]) {
      b.cyl(0.058, 0.04, 18, 0.01, M(x * W * 0.3 + k, cy + 0.44, D * 0.635, PI / 2, 0, 0), emit([1.0, 0.82, 0.55], 6));
      b.ring(0.072, 0.056, 0.04, 18, 0.008, M(x * W * 0.3 + k, cy + 0.44, D * 0.645, PI / 2, 0, 0), mt.chrome);
    }
    // vents
    for (let i = 0; i < 7; i++) b.box(0.06, 0.05, 0.42, 0.012, M(x * (W * 0.41), cy - 0.45 + i * 0.1, 0.12, 0, 0, x * 0.55), mt.dark);
    b.box(0.05, 0.8, 0.52, 0.015, M(x * (W * 0.388), cy - 0.14, 0.12), mt.gun);
    // shoulder bearing
    b.cyl(0.46 * st, 0.3, 40, 0.05, M(x * (W * 0.45), 2.45, 0, 0, 0, PI / 2), mt.steel);
    b.ring(0.55 * st, 0.4 * st, 0.12, 40, 0.025, M(x * (W * 0.5), 2.45, 0, 0, 0, PI / 2), mt.gun);
    b.boltCircle(V3(x * (W * 0.5 + 0.065), 2.45, 0), V3(x, 0, 0), 0.49 * st, 28, 0.03, mt.chrome);
    // shoulder hood with lifting lugs
    const hx = x * (W * 0.52 + 0.1);
    b.box(0.74 * st, 0.2, 0.98 * st, 0.07, M(hx, 3.04, -0.02, 0, 0, -x * 0.13), mt.main);
    b.box(0.18, 0.42, 0.9 * st, 0.05, M(x * (W * 0.52 + 0.44 * st), 2.82, -0.02, 0, 0, -x * 0.13), mt.main);
    b.box(0.66 * st, 0.06, 0.14, 0.015, M(hx, 3.155, 0.4 * st, 0, 0, -x * 0.13), mt.stripe);
    greebleFace(b, r, mt, V3(hx, 3.15, -0.12), V3(0.3 * st, -x * 0.04, 0), V3(0, 0, 0.34 * st), V3(x * 0.13, 1, 0).normalize(), Math.round(9 * detail), 0.1);
    b.tube([V3(x * 0.55, 2.95, D * 0.4), V3(x * 0.95, 3.16, D * 0.34), V3(x * (W * 0.5), 3.05, D * 0.2), V3(x * (W * 0.55), 2.8, 0.42)], 0.04, 8, 28, mt.chrome);
    hose(b, mt, [V3(x * 0.38, 2.86, D * 0.5), V3(x * 0.66, 3.05, D * 0.55), V3(x * 1.05, 2.92, D * 0.46), V3(x * (W * 0.52), 2.62, 0.44)], 0.058, mt.rubber, true);
    // rungs
    for (let i = 0; i < 6; i++) b.tube([V3(x * W * 0.395, 1.45 + i * 0.2, -0.34), V3(x * (W * 0.395 + 0.08), 1.45 + i * 0.2, -0.32), V3(x * (W * 0.395 + 0.08), 1.45 + i * 0.2, -0.12), V3(x * W * 0.395, 1.45 + i * 0.2, -0.1)], 0.016, 6, 10, mt.trim);
  }
  // central turbine intake
  b.box(0.64, 0.86, 0.2, 0.07, M(0, cy - 0.06, D * 0.47), mt.accent);
  b.ring(0.31, 0.235, 0.14, 48, 0.025, M(0, cy + 0.02, D * 0.58, PI / 2, 0, 0), mt.steel);
  b.ring(0.37, 0.315, 0.06, 48, 0.012, M(0, cy + 0.02, D * 0.57, PI / 2, 0, 0), mt.gold);
  b.boltCircle(V3(0, cy + 0.02, D * 0.64), V3(0, 0, 1), 0.275, 18, 0.017, mt.chrome);
  b.cyl(0.07, 0.12, 20, 0.02, M(0, cy + 0.02, D * 0.58, PI / 2, 0, 0), mt.chrome);
  b.cyl(0.235, 0.03, 32, 0.005, M(0, cy + 0.02, D * 0.52, PI / 2, 0, 0), emit(srgb(255, 120, 30), 1.4, MAT.GLOW));
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * TAU;
    b.box(0.052, 0.17, 0.012, 0.003, mmul(M(0, cy + 0.02, D * 0.565, 0, 0, a), M(0, 0.145, 0, 0, 0.7, 0.2)), mt.heat);
  }
  for (const y of [-0.34, -0.27, -0.2]) b.box(0.4, 0.028, 0.05, 0.008, M(0, cy + y - 0.12, D * 0.58), mt.chrome);
  // collar and neck seat
  b.box(1.2, 0.2, D * 0.86, 0.07, M(0, 2.85, 0), mt.main);
  b.cyl(0.56, 0.16, 40, 0.035, M(0, 3.0, 0), tier === 4 ? mt.accentPlain : mt.gun);
  b.ring(0.62, 0.46, 0.08, 40, 0.018, M(0, 3.1, 0), tier === 4 ? mt.goldPaint : mt.steel);
  b.boltCircle(V3(0, 3.14, 0), V3(0, 1, 0), 0.54, 26, 0.024, mt.chrome);
  for (const x of [-1, 1]) {
    b.box(0.5, 0.12, 0.62, 0.04, M(x * 0.78, 2.86, 0.06), mt.main2);
    greebleFace(b, r, mt, V3(x * 0.78, 2.93, 0.06), V3(0.2, 0, 0), V3(0, 0, 0.26), V3(0, 1, 0), Math.round(6 * detail), 0.085);
  }
  // back pack: heat sinks, exhaust stacks, umbilical sockets
  b.box(W * 0.62, 1.3, 0.42, 0.1, M(0, 2.05, -D * 0.55), mt.gun);
  for (let i = 0; i < 24; i++) b.box(0.016, 0.62, 0.2, 0.004, M(-0.5 + i * 0.043, 2.42, -D * 0.55 - 0.28), mt.alu);
  for (const x of [-1, 1]) {
    b.cyl(0.13, 0.9, 20, 0.02, M(x * W * 0.3, 2.9, -D * 0.62), mt.heat);
    b.ring(0.15, 0.11, 0.1, 20, 0.012, M(x * W * 0.3, 3.38, -D * 0.62), mt.dark);
  }
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.34, y = 1.72;
    b.ring(0.14, 0.085, 0.14, 28, 0.02, M(x, y, -D * 0.55 - 0.27, PI / 2, 0, 0), mt.steel);
    b.ring(0.155, 0.135, 0.04, 28, 0.008, M(x, y, -D * 0.55 - 0.34, PI / 2, 0, 0), emit([[0.1, 0.9, 1], [1, 0.55, 0.05], [1, 0.1, 0.6], [0.2, 1, 0.4]][i], 4));
  }
  // flanks and greebles
  greebleFace(b, r, mt, V3(0, 2.78, D * 0.45), V3(0.46, 0, 0), V3(0, 0.08, 0), V3(0, 0, 1), Math.round(6 * detail), 0.07);
  for (const x of [-1, 1]) {
    greebleFace(b, r, mt, V3(x * W * 0.39, 2.45, -0.18), V3(0, 0, 0.3), V3(0, 0.3, 0), V3(x, 0, 0), Math.round(7 * detail), 0.1);
    greebleFace(b, r, mt, V3(x * 0.58, 1.72, D * 0.555), V3(0.22, 0, 0), V3(0, 0.24, 0), V3(0, 0, 1), Math.round(6 * detail), 0.075);
  }
  greebleFace(b, r, mt, V3(0, 1.45, -D * 0.55 - 0.22), V3(0.55, 0, 0), V3(0, 0.12, 0), V3(0, 0, -1), Math.round(7 * detail), 0.085);
  g.add(b.mesh(zm, 'torso'));
  return g;
}

// windows, walkways, cranes and tanks that make the giants read as giants
function giantDetail(zm, mt, parts, tier, st) {
  if (tier < 1) return;
  const r = rng(900 + tier);
  const warm = [[1.0, 0.78, 0.45], [1.0, 0.9, 0.7], [0.6, 0.85, 1.0], [1.0, 0.6, 0.25]];
  const winSize = [0, 0.03, 0.017, 0.011, 0.0075][tier];
  const count = [0, 260, 1100, 2600, 4200][tier];
  // how far along the outward normal the real hull lies from a point (null: nothing there).
  // The normals used here are all axis-aligned, so triangles are binned once per part and
  // direction into a flat grid: a few milliseconds, where ray casting took seconds.
  const grids = new Map();
  const CELL = 0.12;
  const gridFor = (g, axis, sign) => {
    const key = g.uuid + axis + sign;
    let grid = grids.get(key);
    if (grid) return grid;
    grid = { cells: new Map(), tris: [] };
    grids.set(key, grid);
    const ia = axis === 0 ? 2 : 0, ib = 1;
    for (const m of g.children) {
      if (!m.isMesh) continue;
      const pos = m.geometry.attributes.position, idx = m.geometry.index;
      const total = idx ? idx.count : pos.count;
      for (let k = 0; k < total; k += 3) {
        const t = [];
        for (let q = 0; q < 3; q++) { const vi = idx ? idx.getX(k + q) : k + q; const c = [pos.getX(vi), pos.getY(vi), pos.getZ(vi)]; t.push(c[ia], c[ib], c[axis] * sign); }
        const a0 = Math.floor(Math.min(t[0], t[3], t[6]) / CELL), a1 = Math.floor(Math.max(t[0], t[3], t[6]) / CELL);
        const b0 = Math.floor(Math.min(t[1], t[4], t[7]) / CELL), b1 = Math.floor(Math.max(t[1], t[4], t[7]) / CELL);
        const id = grid.tris.push(t) - 1;
        for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const h = a * 4096 + b; let list = grid.cells.get(h); if (!list) grid.cells.set(h, (list = [])); list.push(id); }
      }
    }
    return grid;
  };
  const hull = (g, p, n) => {
    const axis = Math.abs(n.x) > 0.5 ? 0 : 2, sign = Math.sign(axis === 0 ? n.x : n.z);
    const grid = gridFor(g, axis, sign);
    const a = axis === 0 ? p.z : p.x, b = p.y, from = (axis === 0 ? p.x : p.z) * sign;
    let best = null;
    for (const id of grid.cells.get(Math.floor(a / CELL) * 4096 + Math.floor(b / CELL)) || []) {
      const t = grid.tris[id];
      const det = (t[3] - t[0]) * (t[7] - t[1]) - (t[6] - t[0]) * (t[4] - t[1]);
      if (Math.abs(det) < 1e-12) continue;
      const u = ((a - t[0]) * (t[7] - t[1]) - (t[6] - t[0]) * (b - t[1])) / det;
      const v = ((t[3] - t[0]) * (b - t[1]) - (a - t[0]) * (t[4] - t[1])) / det;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const d = t[2] + u * (t[5] - t[2]) + v * (t[8] - t[2]) - from;
      if (d < 1.5 && (best === null || d > best)) best = d;
    }
    return best;
  };
  const rows = (b, o, u, v, n, c, g) => {
    // upright blocks of windows, like the face of a building. Never long horizontal
    // runs and never gaps: broken rows or small grids with holes read as writing.
    let made = 0;
    const du = u.clone().normalize(), dv = v.clone().normalize(), placed = [];
    while (made < c) {
      const a0 = (r() - 0.5) * 1.8, c0 = (r() - 0.5) * 1.8, cols = 3 + ((r() * 2.2) | 0), tall = 4 + ((r() * 5) | 0), col = warm[(r() * r() * 4) | 0], power = 1.2 + r() * 1.5;
      // blocks never touch or overlap: two blocks side by side make odd shapes that read as glyphs
      const A0 = a0 * u.length(), C0 = c0 * v.length(), wA = cols * winSize * 1.6, hC = tall * winSize * 1.8, gap = winSize * 4;
      if (placed.some((p) => A0 < p[1] + gap && A0 + wA > p[0] - gap && C0 < p[3] + gap && C0 + hC > p[2] - gap)) { made += cols * tall * 0.2; continue; }
      // a block is only built where the hull is really there and flat under all of it,
      // so no window ever hangs in empty space
      const corner = (i, j) => o.clone().addScaledVector(u, a0).addScaledVector(v, c0).addScaledVector(du, i * winSize * 1.55).addScaledVector(dv, j * winSize * 1.75);
      const at = [corner(0, 0), corner(cols - 1, tall - 1), corner((cols - 1) / 2, (tall - 1) / 2)].map((q) => hull(g, q, n));
      if (at.some((h) => h === null) || Math.max(...at) - Math.min(...at) > winSize * 1.4) { made += cols * tall * 0.35; continue; }
      const lift = Math.max(...at) + winSize * 0.1;
      placed.push([A0, A0 + wA, C0, C0 + hC]);
      for (let i = 0; i < cols; i++) for (let j = 0; j < tall; j++, made++) {
        const p = corner(i, j).addScaledVector(n, lift);   // every pane lit: a gap in a small grid reads as a digit
        b.box(winSize * 0.72, winSize * 0.98, winSize * 0.4, winSize * 0.08, frameZ(p, n, v), emit(col, power * (0.88 + r() * 0.24)));
      }
    }
  };
  const W = 2.25 * (1 + (st - 1) * 0.55), D = 1.35 * (1 + (st - 1) * 0.6);
  const t = new Builder(70 + tier);
  rows(t, V3(0, 2.05, D * 0.56), V3(W * 0.34, 0, 0), V3(0, 0.55, 0), V3(0, 0, 1), count * 0.22, parts.torso);
  for (const x of [-1, 1]) {
    rows(t, V3(x * W * 0.4, 2.0, 0), V3(0, 0, D * 0.38), V3(0, 0.62, 0), V3(x, 0, 0), count * 0.1, parts.torso);
    rows(t, V3(x * (W * 0.52 + 0.54 * st), 2.82, 0), V3(0, 0, 0.4 * st), V3(0, 0.18, 0), V3(x, 0, 0), count * 0.04, parts.torso);
  }
  // walkways with railings
  const walk = (y, hw, z, dz) => {
    t.box(hw * 2, 0.025, 0.22, 0.006, M(0, y, z + dz * 0.11), mt.gun);
    const posts = Math.round(hw * 2 / (0.14 / Math.sqrt(tier)));
    for (let i = 0; i <= posts; i++) t.box(0.008, 0.11, 0.008, 0.002, M(-hw + (i / posts) * hw * 2, y + 0.067, z + dz * 0.215), mt.trim);
    t.box(hw * 2, 0.008, 0.008, 0.002, M(0, y + 0.12, z + dz * 0.215), mt.trim);
    for (let i = 0; i < 9; i++) t.sphere(0.016, 6, 4, M(-hw + (i / 8) * hw * 2, y + 0.135, z + dz * 0.215), emit([1.0, 0.7, 0.3], 8));
  };
  walk(1.33, W * 0.43, D * 0.42, 1);
  walk(2.78, W * 0.36, D * 0.56, 1);
  // tower cranes on the shoulders
  for (const x of [-1, 1]) {
    const cx = x * (W * 0.55 + 0.18), cz = -0.28, base = 3.1;
    const hgt = 0.62 + r() * 0.2;
    lattice(t, V3(cx, base, cz), V3(cx, base + hgt, cz), 0.075, 7, mt.trim);
    const tip = V3(cx + x * 0.25, base + hgt + 0.06, cz + 0.85);
    lattice(t, V3(cx, base + hgt, cz - 0.2), tip, 0.05, 11, tier === 1 ? mt.accentPlain : mt.trim);
    t.box(0.14, 0.1, 0.18, 0.02, M(cx, base + hgt, cz - 0.26), mt.main);
    t.tube([tip, tip.clone().add(V3(0, -0.42, 0))], 0.006, 5, 2, mt.dark);
    t.box(0.09, 0.07, 0.09, 0.01, M(tip.x, tip.y - 0.46, tip.z), mt.stripe);
    t.sphere(0.022, 8, 6, M(cx, base + hgt + 0.14, cz), emit([1, 0.08, 0.05], 16, MAT.LAMP));
    // tanks
    for (let i = 0; i < 3 + tier; i++) {
      const px = x * (0.56 + r() * 0.5), pz = -D * 0.5 + r() * 0.4;
      t.cyl(0.07 + r() * 0.05, 0.22 + r() * 0.2, 18, 0.03, M(px, 3.04, pz), r() < 0.4 ? mt.foil : mt.alu);
    }
  }
  parts.torso.add(t.mesh(zm, 'giantTorso'));
  // limbs: window strings
  for (const key of ['upperArmL', 'upperArmR', 'forearmL', 'forearmR', 'thighL', 'thighR', 'shinL', 'shinR']) {
    const g = parts[key];
    if (!g) continue;
    const b = new Builder(80 + tier + key.length + key.charCodeAt(key.length - 1));
    const len = key.startsWith('upper') ? ARM_L1 : key.startsWith('fore') ? ARM_L2 : key.startsWith('thigh') ? 2.3 : 2.2;
    const hw = (key.startsWith('thigh') ? 0.7 : key.startsWith('shin') ? 0.62 : key.startsWith('fore') ? 0.46 : 0.4) * st;
    rows(b, V3(0, -len * 0.5, hw), V3(hw * 0.5, 0, 0), V3(0, len * 0.36, 0), V3(0, 0, 1), count * 0.045, g);
    const side = key.endsWith('L') ? 1 : -1;
    rows(b, V3(side * hw, -len * 0.5, 0), V3(0, 0, hw * 0.5), V3(0, len * 0.36, 0), V3(side, 0, 0), count * 0.035, g);
    // a service ring walkway, carried on spokes
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26; b.box(hw * 0.92, 0.016, 0.03, 0.004, M(Math.sin(a) * hw * 0.5, -len * 0.62, Math.cos(a) * hw * 0.5, 0, a - PI / 2, 0), mt.gun); }
    b.ring(hw * 1.06, hw * 0.92, 0.02, 28, 0.004, M(0, -len * 0.62, 0), mt.gun);
    b.ring(hw * 1.07, hw * 1.05, 0.008, 28, 0.002, M(0, -len * 0.62 + 0.09, 0), mt.trim);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.sphere(0.012, 6, 4, M(Math.sin(a) * hw * 1.06, -len * 0.62 + 0.1, Math.cos(a) * hw * 1.06), emit([1.0, 0.72, 0.35], 8)); }
    g.add(b.mesh(zm, 'giantLimb'));
  }
}
function frameZ(p, n, upHint) {
  const z = n.clone().normalize();
  const x = new THREE.Vector3().crossVectors(upHint, z).normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(p);
}
// four-chord lattice beam between two points
function lattice(b, a, c, half, bays, mat) {
  const d = c.clone().sub(a);
  const len = d.length();
  d.normalize();
  const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0)).normalize();
  const v = new THREE.Vector3().crossVectors(d, u);
  const corner = (i, t) => a.clone().addScaledVector(d, t * len).addScaledVector(u, (i === 0 || i === 3 ? -1 : 1) * half).addScaledVector(v, (i < 2 ? -1 : 1) * half);
  const rod = (p, q, r) => {
    const dir = q.clone().sub(p);
    const l = dir.length();
    b.add(cached(`rod`, () => pBox(1, 1, 1, 0.18)), mmul(frameY(p.clone().add(q).multiplyScalar(0.5), dir), M(0, 0, 0, 0, 0, 0, r, l, r)), mat);
  };
  for (let i = 0; i < 4; i++) rod(corner(i, 0), corner(i, 1), half * 0.22);
  for (let k = 0; k < bays; k++) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      rod(corner(i, k / bays), corner(j, k / bays), half * 0.12);
      rod(corner(i, k / bays), corner(j, (k + 1) / bays), half * 0.11);
    }
  }
}

// ---------------------------------------------------------------- the lens head
const EYE_Z = 0.69;
function buildLensHead(zm, mt, seed, glassMat) {
  const g = new THREE.Group();
  const b = new Builder(seed), r = rng(seed);
  const Z = (x, y, z) => M(x, y, z, PI / 2, 0, 0); // lathe axis -> +Z

  // cranium
  b.box(1.1, 0.94, 0.76, 0.14, M(0, 0.03, -0.17), mt.main);
  // collar between cranium and face plate, leaving the sensor well open
  for (const sy of [-1, 1]) b.box(1.04, 0.15, 0.2, 0.025, M(0, sy * 0.39, 0.29), mt.main);
  for (const sx of [-1, 1]) b.box(0.2, 0.66, 0.2, 0.025, M(sx * 0.42, 0, 0.29), mt.main);
  b.box(0.92, 0.2, 0.74, 0.07, M(0, 0.54, -0.14), mt.main);
  b.box(0.94, 0.72, 0.3, 0.09, M(0, 0.0, -0.64), mt.accent);
  b.box(0.72, 0.52, 0.14, 0.04, M(0, 0.0, -0.84), mt.gun);
  for (let i = 0; i < 18; i++) b.box(0.018, 0.4, 0.12, 0.004, M(-0.31 + i * 0.0365, 0, -0.93), mt.alu);

  // face plate: octagonal frame around the eye (open in the middle)
  const oct = (s) => [[-0.62, -0.3], [-0.4, -0.5], [0.4, -0.5], [0.62, -0.3], [0.62, 0.3], [0.4, 0.5], [-0.4, 0.5], [-0.62, 0.3]].map((p) => [p[0] * s, p[1] * s]);
  const outer = oct(1.0);
  for (let i = 0; i < 8; i++) {
    const a = outer[i], c = outer[(i + 1) % 8];
    const ang = (p) => Math.atan2(p[0], p[1]);
    const arc = (p) => [Math.sin(ang(p)) * 0.445, Math.cos(ang(p)) * 0.445];
    const ia = arc(a), ic = arc(c), im = arc([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]);
    const poly = [a, c, ic, im, ia].map((p) => [p[0], -p[1]]);
    b.plate(poly, 0.1, 0.018, M(0, 0, 0.43, PI / 2, 0, 0), i === 1 || i === 5 ? mt.main2 : mt.main);
  }
  for (const [x, y] of [[-0.56, -0.27], [-0.56, 0.27], [0.56, -0.27], [0.56, 0.27], [-0.34, 0.455], [0.34, 0.455], [-0.34, -0.455], [0.34, -0.455], [-0.11, 0.47], [0.11, 0.47]]) b.bolt(V3(x, y, 0.48), V3(0, 0, 1), 0.021, mt.chrome);

  // lens mount: flange, knurled focus ring, gold retaining ring
  b.add(pLathe([[0.35, 0.075, 1], [0.372, 0.092, 1], [0.425, 0.092, 1], [0.448, 0.07, 1], [0.448, -0.04, 1], [0.47, -0.055, 1], [0.47, -0.13, 1], [0.35, -0.13, 0], [0.35, 0.075, 1]], 96), Z(0, 0, 0.53), mt.accent);
  b.boltCircle(V3(0, 0, 0.622), V3(0, 0, 1), 0.399, 24, 0.0145, mt.chrome);
  b.ring(0.352, 0.318, 0.075, 96, 0.006, Z(0, 0, 0.645), mt.gun);
  for (let i = 0; i < 132; i++) { const a = (i / 132) * TAU; b.box(0.0072, 0.0105, 0.056, 0.002, M(Math.sin(a) * 0.3525, Math.cos(a) * 0.3525, 0.645, 0, 0, -a), mt.alu); }
  b.ring(0.322, 0.301, 0.028, 96, 0.006, Z(0, 0, 0.686), mt.gold);
  b.ring(0.304, 0.289, 0.02, 96, 0.004, Z(0, 0, 0.672), mt.dark);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26; b.add(pBolt(), mmul(M(Math.sin(a) * 0.3115, Math.cos(a) * 0.3115, 0.701), M(0, 0, 0, PI / 2, 0, 0, 0.0065, 0.0065, 0.0065)), mt.chrome); }
  // barrel interior with light baffles
  b.add(pLathe([[0.292, -0.26, 0], [0.296, 0.14, 0]], 96), Z(0, 0, 0.52), mt.dark);
  for (let i = 0; i < 9; i++) {
    const z = 0.63 - i * 0.022, ri = 0.274 - i * 0.0045;
    b.add(pLathe([[ri, 0.0015, 1], [ri + 0.003, 0.0035, 1], [0.296, -0.006, 0]], 96), Z(0, 0, z), i % 4 === 1 ? mt.copper : mt.gun);
  }
  // index marks: coloured jewels and fine ticks (no characters)
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    b.box(0.004, i % 4 === 0 ? 0.022 : 0.012, 0.004, 0.001, M(Math.sin(a) * 0.3745, Math.cos(a) * 0.3745, 0.621, 0, 0, -a), i % 12 === 0 ? mt.cableR : mt.alu);
  }

  // iris seat
  b.ring(0.3, 0.2, 0.022, 96, 0.005, Z(0, 0, 0.428), mt.gun);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; b.cyl(0.0105, 0.016, 12, 0.003, M(Math.sin(a) * 0.262, Math.cos(a) * 0.262, 0.452, PI / 2, 0, 0), mt.gold); }

  // sensor behind the iris
  const cyan = srgb(20, 235, 255), teal = srgb(0, 200, 190), blue = srgb(40, 110, 255);
  b.cyl(0.272, 0.03, 96, 0.004, Z(0, 0, 0.265), mt.dark);
  b.ring(0.252, 0.236, 0.016, 96, 0.003, Z(0, 0, 0.287), emit(blue, 6));
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    b.box(0.009, 0.044, 0.016, 0.002, M(Math.sin(a) * 0.207, Math.cos(a) * 0.207, 0.29, 0, 0, -a), i % 3 === 0 ? mt.gold : mt.gun);
    if (i % 3 === 1) b.sphere(0.0058, 8, 6, M(Math.sin(a) * 0.2315, Math.cos(a) * 0.2315, 0.292), emit(cyan, 9));
  }
  b.ring(0.182, 0.164, 0.022, 96, 0.004, Z(0, 0, 0.294), mt.copper);
  b.ring(0.162, 0.128, 0.012, 96, 0.002, Z(0, 0, 0.291), emit(teal, 6, MAT.GLOW));
  b.ring(0.127, 0.114, 0.03, 96, 0.004, Z(0, 0, 0.3), mt.gun);
  // sensor stack: stepped rings around a small hot core
  b.cyl(0.112, 0.012, 64, 0.002, Z(0, 0, 0.289), emit(blue, 1.6, MAT.GLOW));
  b.ring(0.106, 0.092, 0.018, 96, 0.003, Z(0, 0, 0.297), mt.dark);
  b.ring(0.092, 0.084, 0.008, 96, 0.002, Z(0, 0, 0.298), emit(cyan, 5.5));
  b.ring(0.084, 0.068, 0.022, 96, 0.003, Z(0, 0, 0.3), mt.gun);
  b.ring(0.068, 0.062, 0.01, 96, 0.002, Z(0, 0, 0.301), emit(teal, 3.5));
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; b.sphere(0.0036, 6, 4, M(Math.sin(a) * 0.076, Math.cos(a) * 0.076, 0.312), mt.chrome); }
  b.ring(0.056, 0.043, 0.016, 64, 0.003, Z(0, 0, 0.306), mt.chrome);
  b.sphere(0.043, 32, 16, M(0, 0, 0.298, PI / 2, 0, 0, 1, 0.55, 1), emit(srgb(45, 205, 255), 10), 0, PI / 2);

  // aux sensors
  const aux = (x, y, rr, col) => {
    b.add(pLathe([[rr * 0.78, 0.05, 1], [rr * 0.94, 0.058, 1], [rr * 1.1, 0.036, 1], [rr * 1.18, -0.05, 1], [rr * 0.78, -0.05, 0]], 32), Z(x, y, 0.5), mt.gun);
    b.ring(rr * 0.8, rr * 0.66, 0.012, 32, 0.002, Z(x, y, 0.545), mt.gold);
    b.cyl(rr * 0.66, 0.02, 32, 0.003, Z(x, y, 0.505), mt.dark);
    b.ring(rr * 0.44, rr * 0.3, 0.01, 32, 0.002, Z(x, y, 0.522), emit(col, 2.4));
    b.sphere(rr * 0.66, 24, 10, M(x, y, 0.505, PI / 2, 0, 0, 1, 0.55, 1), { c: [0.02, 0.01, 0.03], r: 0.03, m: MAT.CHROME }, 0, 0.5);
    b.boltCircle(V3(x, y, 0.55), V3(0, 0, 1), rr * 1.0, 6, 0.0075, mt.chrome);
  };
  aux(-0.455, -0.36, 0.083, srgb(255, 30, 160));
  aux(0.465, -0.355, 0.064, srgb(255, 160, 20));
  aux(-0.485, 0.345, 0.048, srgb(60, 255, 140));
  // lamp cluster
  b.box(0.17, 0.085, 0.07, 0.02, M(0.455, 0.36, 0.5), mt.gun);
  for (let i = 0; i < 3; i++) {
    b.ring(0.024, 0.016, 0.014, 18, 0.002, M(0.408 + i * 0.047, 0.36, 0.54, PI / 2, 0, 0), mt.chrome);
    b.sphere(0.016, 14, 8, M(0.408 + i * 0.047, 0.36, 0.536, PI / 2, 0, 0, 1, 0.6, 1), emit([[1.0, 0.5, 0.05], [0.1, 0.8, 0.95], [0.55, 0.2, 1.0]][i], 2.0, MAT.LAMP), 0, PI / 2);
  }
  // lens wiper parked beside the glass
  b.cyl(0.028, 0.04, 16, 0.006, Z(0.5, 0.12, 0.6), mt.steel);
  b.tube([V3(0.5, 0.12, 0.625), V3(0.47, -0.02, 0.665), V3(0.42, -0.17, 0.685)], 0.0085, 8, 12, mt.chrome);
  b.tube([V3(0.485, 0.02, 0.665), V3(0.4, -0.19, 0.678)], 0.0055, 6, 8, mt.rubber);

  // brow armour with hazard edge, and chin louvres
  b.box(1.0, 0.07, 0.4, 0.022, M(0, 0.555, 0.42, 0.28, 0, 0), mt.main);
  b.box(0.98, 0.034, 0.07, 0.008, M(0, 0.5, 0.612, 0.28, 0, 0), mt.stripe);
  b.boltRow(V3(-0.43, 0.598, 0.38), V3(0.43, 0.598, 0.38), V3(0, 0.96, 0.28), 12, 0.014, mt.steel);
  b.box(0.7, 0.2, 0.14, 0.045, M(0, -0.56, 0.38, -0.25, 0, 0), mt.accent);
  for (let i = 0; i < 5; i++) b.box(0.44, 0.017, 0.06, 0.004, M(0, -0.625 + i * 0.034, 0.465 - i * 0.008, 0.5, 0, 0), mt.gun);
  for (const x of [-1, 1]) {
    b.box(0.09, 0.19, 0.05, 0.016, M(x * 0.285, -0.555, 0.47, -0.25, 0, 0), mt.steel);
    b.bolt(V3(x * 0.285, -0.5, 0.488), V3(0, -0.2, 1), 0.017, mt.chrome);
    b.bolt(V3(x * 0.285, -0.61, 0.512), V3(0, -0.2, 1), 0.017, mt.chrome);
  }

  // protective cage tubes over and under the eye
  const guard = (y0, y1, zz) => {
    b.tube([V3(-0.66, y0, 0.2), V3(-0.57, y1, 0.58), V3(-0.3, y1 * 1.07, zz), V3(0.3, y1 * 1.07, zz), V3(0.57, y1, 0.58), V3(0.66, y0, 0.2)], 0.027, 12, 60, mt.accentPlain);
    for (const x of [-1, 1]) {
      b.cyl(0.045, 0.06, 16, 0.008, M(x * 0.655, y0, 0.215, 0, 0, PI / 2), mt.steel);
      b.box(0.08, 0.09, 0.09, 0.016, M(x * 0.625, y0 * 0.99, 0.17), mt.gun);
      b.ring(0.036, 0.026, 0.05, 14, 0.006, M(x * 0.44, y1 * 1.055, 0.668, 0, 0, PI / 2), mt.chrome);
    }
  };
  guard(0.26, 0.52, 0.72);
  guard(-0.3, -0.5, 0.7);

  // cheeks, hatches, ear hubs
  for (const x of [-1, 1]) {
    b.box(0.08, 0.5, 0.52, 0.025, M(x * 0.585, -0.08, 0.1), mt.main);
    b.box(0.03, 0.3, 0.3, 0.01, M(x * 0.628, -0.05, 0.17), mt.main2);
    for (const [yy, zz] of [[0.08, 0.05], [0.08, 0.29], [-0.18, 0.05], [-0.18, 0.29]]) b.bolt(V3(x * 0.645, yy, zz), V3(x, 0, 0), 0.015, mt.chrome);
    b.box(0.03, 0.045, 0.12, 0.01, M(x * 0.652, -0.03, 0.17), mt.dark);
    // hub
    b.cyl(0.27, 0.14, 48, 0.025, M(x * 0.61, 0.06, -0.24, 0, 0, PI / 2), mt.gun);
    b.ring(0.235, 0.17, 0.07, 48, 0.012, M(x * 0.7, 0.06, -0.24, 0, 0, PI / 2), mt.accentPlain);
    b.ring(0.15, 0.12, 0.05, 40, 0.008, M(x * 0.71, 0.06, -0.24, 0, 0, PI / 2), mt.chrome);
    b.cyl(0.11, 0.05, 32, 0.01, M(x * 0.72, 0.06, -0.24, 0, 0, PI / 2), mt.dark);
    b.ring(0.07, 0.05, 0.02, 24, 0.004, M(x * 0.748, 0.06, -0.24, 0, 0, PI / 2), emit(srgb(255, 150, 20), 3.5));
    b.boltCircle(V3(x * 0.738, 0.06, -0.24), V3(x, 0, 0), 0.202, 16, 0.013, mt.chrome);
    // braided hoses from the hubs into the neck
    hose(b, mt, [V3(x * 0.66, -0.17, -0.26), V3(x * 0.72, -0.42, -0.2), V3(x * 0.55, -0.66, -0.1), V3(x * 0.34, -0.7, -0.06)], 0.043, mt.rubber, true);
    hose(b, mt, [V3(x * 0.64, -0.12, -0.42), V3(x * 0.7, -0.4, -0.45), V3(x * 0.52, -0.66, -0.38), V3(x * 0.3, -0.72, -0.3)], 0.032, mt.cableK, false);
    // coloured cable bundle with clamps
    const cols = [mt.cableR, mt.cableY, mt.cableB, mt.cableT, mt.cableK];
    for (let i = 0; i < 5; i++) {
      const o = i * 0.0165;
      b.tube([V3(x * (0.57), 0.36 - o * 0.3, 0.28 - o), V3(x * (0.61), 0.4 - o * 0.2, 0.02 - o), V3(x * 0.6, 0.36 - o, -0.28 - o), V3(x * 0.56, 0.22 - o, -0.55 - o * 0.4), V3(x * 0.44, 0.02 - o, -0.74)], 0.0075, 6, 36, cols[i]);
    }
    for (const [yy, zz] of [[0.385, 0.02], [0.33, -0.3]]) b.box(0.05, 0.045, 0.1, 0.01, M(x * 0.605, yy - 0.016, zz - 0.028), mt.steel);
    greebleFace(b, r, mt, V3(x * 0.555, 0.24, 0.17), V3(0, 0, 0.2), V3(0, 0.09, 0), V3(x, 0, 0), 5, 0.045);
    greebleFace(b, r, mt, V3(x * 0.552, 0.0, -0.54), V3(0, 0, 0.1), V3(0, 0.3, 0), V3(x, 0, 0), 6, 0.05);
  }
  // top: roll bar, lifting eyes, beacon, antenna
  b.tube([V3(-0.42, 0.6, -0.3), V3(-0.34, 0.74, -0.28), V3(0.34, 0.74, -0.28), V3(0.42, 0.6, -0.3)], 0.026, 10, 36, mt.chrome);
  for (const x of [-0.26, 0.26]) { b.box(0.08, 0.04, 0.06, 0.012, M(x, 0.66, 0.0), mt.steel); b.torus(0.036, 0.012, 24, 8, M(x, 0.71, 0.0, PI / 2, 0, 0), mt.gun); }
  b.cyl(0.05, 0.05, 20, 0.01, M(0.0, 0.665, -0.12), mt.dark);
  b.sphere(0.04, 20, 10, M(0.0, 0.69, -0.12), emit(srgb(255, 140, 10), 6, MAT.LAMP), 0, PI / 2);
  b.cyl(0.02, 0.07, 12, 0.004, M(-0.36, 0.67, -0.42), mt.steel);
  b.cyl(0.006, 0.34, 8, 0.002, M(-0.36, 0.87, -0.42), mt.dark);
  b.sphere(0.014, 10, 8, M(-0.36, 1.045, -0.42), emit([1, 0.1, 0.06], 8, MAT.LAMP));
  greebleFace(b, r, mt, V3(0, 0.642, 0.05), V3(0.3, 0, 0), V3(0, 0, 0.16), V3(0, 1, 0), 9, 0.055);
  greebleFace(b, r, mt, V3(0, 0.51, -0.4), V3(0.36, 0, 0), V3(0, 0, 0.1), V3(0, 1, 0), 6, 0.05);
  // brow underside micro detail: small hydraulic lines
  for (let i = 0; i < 3; i++) b.tube([V3(-0.4, 0.47 - i * 0.016, 0.46 + i * 0.012), V3(-0.12, 0.475 - i * 0.016, 0.5 + i * 0.012), V3(0.2, 0.468 - i * 0.016, 0.495 + i * 0.012), V3(0.42, 0.455 - i * 0.018, 0.47 + i * 0.01)], 0.0055, 6, 30, [mt.copper, mt.chrome, mt.cableK][i]);
  // tiny fasteners everywhere on the face plate
  for (let i = 0; i < 90; i++) {
    const a = r() * TAU, rad = 0.485 + r() * 0.07;
    const x = Math.sin(a) * rad * 1.06, y = Math.cos(a) * rad * 0.9;
    if (Math.abs(x) < 0.56 && Math.abs(y) < 0.45) b.add(r() < 0.5 ? pRivet() : pBolt(), frameY(V3(x, y, 0.478), V3(0, 0, 1), null, 0.0065 + r() * 0.004), r() < 0.7 ? mt.steel : mt.chrome);
  }
  g.add(b.mesh(zm, 'lensHead'));

  // iris blades (animated)
  const blades = [];
  const bladeShape = [[0.0, 0.0], [0.07, 0.015], [0.13, 0.055], [0.155, 0.11], [0.1, 0.13], [0.02, 0.115], [-0.045, 0.07], [-0.05, 0.022]];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    const pivot = new THREE.Group();
    pivot.position.set(Math.sin(a) * 0.255, Math.cos(a) * 0.255, 0.436 + i * 0.0022);
    pivot.rotation.z = -a;
    const arm = new THREE.Group();
    const bl = new Builder(seed + 40 + i);
    // blade in local XY, pointing toward -Y (the axis)
    const shape = [[-0.05, 0.02], [0.02, 0.03], [0.09, -0.02], [0.14, -0.11], [0.14, -0.17], [0.05, -0.185], [-0.04, -0.17], [-0.09, -0.11], [-0.09, -0.03]];
    bl.plate(shape.map((p) => [p[0], -p[1]]), 0.0022, 0.0006, M(0, 0, 0, PI / 2, 0, 0), { c: [0.24, 0.26, 0.34], r: 0.22, m: MAT.DARK, p: 0 });
    bl.box(0.19, 0.0046, 0.0024, 0.0005, M(0.02, -0.176, 0.002), { c: [0.85, 0.8, 0.9], r: 0.16, m: MAT.CHROME, p: 0 });
    bl.box(0.11, 0.0022, 0.0018, 0.0004, M(0.03, -0.14, 0.002, 0, 0, 0.12), { c: [0.4, 0.42, 0.5], r: 0.2, m: MAT.CHROME });
    bl.cyl(0.008, 0.008, 12, 0.002, M(0, 0, 0.003, PI / 2, 0, 0), mt.chrome);
    // sensor light grazing the blade edge draws the aperture
    bl.box(0.17, 0.0026, 0.0016, 0.0004, M(0.025, -0.1825, 0.0014), emit(srgb(60, 220, 255), 1.5));
    arm.add(bl.mesh(zm, 'blade'));
    pivot.add(arm);
    g.add(pivot);
    blades.push(arm);
  }
  g.userData.setIris = (ap) => { // aperture radius 0.05 .. 0.16
    const k = (ap - 0.1) * 5.2;
    for (const bl of blades) bl.rotation.z = -k * 0.62;
  };
  g.userData.setIris(0.1);

  // glass: front element and inner element
  if (glassMat) {
    const cap = (radius, curve, z) => {
      const th = Math.asin(radius / curve);
      const geo = pSphere(curve, 96, 24, 0, th);
      const m = M(0, 0, z - curve, PI / 2, 0, 0);
      const bb = new Builder(1);
      bb.add(geo, m, { c: [1, 1, 1], r: 0, m: 0 });
      const mesh = bb.mesh(glassMat, 'lensGlass');
      mesh.layers.set(1);
      mesh.renderOrder = 5;
      return mesh;
    };
    g.add(cap(0.291, 0.46, 0.738));
    g.add(cap(0.2, 0.55, 0.52));
  }
  return g;
}

function buildNeck(zm, mt, st, seed, lens, giant) {
  const b = new Builder(seed);
  const top = lens ? 0.36 : 0.3;
  // in vacuum the giant's neck bellows are wrapped in gold insulation and violet cloth
  b.cyl(0.34 * st, top, 32, 0.03, M(0, top / 2, 0), giant ? mt.accentPlain : mt.dark);
  for (let i = 0; i < 5; i++) b.torus(0.37 * st, 0.034, 48, 10, M(0, 0.045 + i * (top - 0.08) / 4.2, 0), giant ? (i % 2 ? mt.accentPlain : mt.foil) : mt.rubber);
  b.ring(0.47 * st, 0.34 * st, 0.07, 48, 0.016, M(0, top, 0), giant ? mt.gold : mt.steel);
  b.boltCircle(V3(0, top + 0.036, 0), V3(0, 1, 0), 0.425 * st, 22, 0.019, mt.chrome);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    b.cyl(0.05, top * 0.75, 14, 0.01, M(x * 0.45 * st, top * 0.34, z * 0.2, z * 0.18, 0, -x * 0.1), mt.gun);
    b.cyl(0.027, top * 0.7, 12, 0.006, M(x * 0.42 * st, top * 0.82, z * 0.16, z * 0.18, 0, -x * 0.1), mt.chrome);
  }
  return b.mesh(zm, 'neck');
}

// ---------------------------------------------------------------- assembly
function buildMech(opts) {
  const tier = opts.tier, zm = opts.zone.material, st = opts.stock, mt = mats(tier);
  const detail = opts.detail || 1;
  const seed = 1000 * (tier + 1) + (opts.seed || 0);
  const root = new THREE.Group();
  root.name = 'mech' + tier;
  const parts = {};
  const hipX = 0.62 * (1 + (st - 1) * 0.9);
  parts.pelvis = buildPelvis(zm, mt, st, seed + 1, detail);
  parts.torso = buildTorso(zm, mt, st, seed + 2, detail, tier);
  parts.torso.position.set(0, 0.4, 0);
  parts.neck = buildNeck(zm, mt, st, seed + 3, !!opts.lens, tier === 4);
  parts.neck.position.set(0, 3.5, 0);
  root.add(parts.pelvis, parts.torso, parts.neck);
  const head = new THREE.Group();
  head.position.set(0, 4.35, 0);
  root.add(head);
  if (opts.lens) {
    parts.head = buildLensHead(zm, mt, seed + 4, opts.glassMat);
    head.add(parts.head);
  }
  const sides = [['L', 1], ['R', -1]];
  const pistons = [];
  const hands = {};
  for (const [S, side] of sides) {
    parts['upperArm' + S] = new THREE.Group(); parts['upperArm' + S].add(buildUpperArm(zm, mt, side, st, seed + 10 + side, detail));
    parts['forearm' + S] = new THREE.Group(); parts['forearm' + S].add(buildForearm(zm, mt, side, st, seed + 20 + side, detail));
    hands[S] = buildHand(zm, mt, side, st, seed + 30 + side);
    parts['thigh' + S] = new THREE.Group(); parts['thigh' + S].add(buildThigh(zm, mt, side, st, seed + 40 + side, detail));
    parts['shin' + S] = new THREE.Group(); parts['shin' + S].add(buildShin(zm, mt, side, st, seed + 50 + side, detail));
    parts['foot' + S] = buildFoot(zm, mt, side, st, seed + 60 + side, detail);
    root.add(parts['upperArm' + S], parts['forearm' + S], hands[S], parts['thigh' + S], parts['shin' + S], parts['foot' + S]);
    const p1 = makePiston(zm, mt, 0.95, 0.95, 0.09 * st, seed + 70 + side);
    const p2 = makePiston(zm, mt, 0.85, 0.85, 0.085 * st, seed + 80 + side);
    const p3 = makePiston(zm, mt, 0.9, 0.9, 0.12 * st, seed + 90 + side);
    for (const p of [p1, p2, p3]) root.add(p.a, p.b);
    pistons.push({ S, side, arm: p1, fore: p2, leg: p3 });
  }
  giantDetail(zm, mt, parts, tier, st);

  const mech = {
    root, head, parts, hands, tier, st, seated: opts.seated !== false,
    state: { gesture: 0, curl: 1, headYaw: 0, headPitch: 0, iris: 0.1 },
    pose(p) {
      const s = Object.assign(this.state, p || {});
      const seated = this.seated;
      head.rotation.set(s.headPitch, s.headYaw, 0, 'YXZ');
      if (opts.lens) parts.head.userData.setIris(s.iris);
      for (const { S, side, arm, fore, leg } of pistons) {
        // legs
        const hip = V3(side * hipX, -0.05, 0.02);
        const knee = seated ? V3(side * (hipX + 0.06), -0.1, 2.32) : V3(side * (hipX + 0.1), -2.35, 0.06);
        const ankle = seated ? V3(side * (hipX + 0.1), -2.3, 2.42) : V3(side * (hipX + 0.14), -4.55, -0.02);
        aimLimb(parts['thigh' + S], hip, knee, seated ? V3(0, 1, 0) : V3(0, 0, 1));
        aimLimb(parts['shin' + S], knee, ankle, V3(0, 0, 1));
        parts['foot' + S].position.copy(ankle);
        aimPiston(leg, limbPoint(parts['thigh' + S], V3(0, -1.0, -0.56 * st)), limbPoint(parts['shin' + S], V3(0, -0.72, -0.5 * st)));
        // arms
        const shoulderX = 1.45 * (1 + (st - 1) * 0.55);
        const sh = V3(side * shoulderX, 2.85, 0);
        const g = side > 0 ? s.gesture : 0;
        let wrist, fwd, upv, curl;
        const spread = (st - 1) * 0.5;
        if (seated) {
          const grip = V3(side * (1.28 + spread), 1.38, 2.26);
          wrist = V3(side * (1.43 + spread), 1.36, 1.84);
          if (g > 0) {
            const mid = V3(side * (2.2 + spread), 2.3, 2.5);
            const top = V3(side * (2.35 + spread), 4.15, 1.3);
            const a = wrist.clone().lerp(mid, g), c = mid.clone().lerp(top, g);
            wrist = a.lerp(c, g);
          }
          fwd = V3(0, -0.1, 1).lerp(V3(0, 1, 0.22), g).normalize();
          upv = V3(side, 0.05, 0).lerp(V3(0, 0.1, -1), g).normalize();
          curl = lerp(s.curl, 0.08, smooth(0.05, 0.5, g));
        } else {
          const hang = V3(side * (2.05 + spread), -0.45, 0.45);
          wrist = hang.clone();
          if (g > 0) {
            const mid = V3(side * (3.3 + spread), 1.6, 1.8);
            const top = V3(side * (3.1 + spread), 3.6, 2.2);
            wrist = hang.clone().lerp(mid, g).lerp(mid.clone().lerp(top, g), g);
          }
          fwd = V3(0, -1, 0.15).lerp(V3(side * 0.15, 0.25, 1), g).normalize();
          upv = V3(side, 0, 0).lerp(V3(0, 1, -0.2), g).normalize();
          curl = lerp(0.35, 0.18, g);
        }
        // two bone IK
        const d = wrist.clone().sub(sh);
        const len = clamp(d.length(), Math.abs(ARM_L1 - ARM_L2) + 0.05, ARM_L1 + ARM_L2 - 0.02);
        d.normalize();
        const cosA = (ARM_L1 * ARM_L1 + len * len - ARM_L2 * ARM_L2) / (2 * ARM_L1 * len);
        const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
        const pole = V3(side * 1.0, -0.55, -0.45).lerp(V3(side * 1.0, -0.8, 0.1), g);
        pole.addScaledVector(d, -pole.dot(d)).normalize();
        const elbow = sh.clone().addScaledVector(d, ARM_L1 * cosA).addScaledVector(pole, ARM_L1 * sinA);
        const w2 = sh.clone().addScaledVector(d, len);
        aimLimb(parts['upperArm' + S], sh, elbow, V3(0, 0, 1));
        aimLimb(parts['forearm' + S], elbow, w2, V3(0, 0, 1));
        const hand = hands[S];
        hand.position.copy(w2);
        const z = fwd, y = upv.clone().addScaledVector(z, -upv.dot(z)).normalize(), x = new THREE.Vector3().crossVectors(y, z);
        hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
        hand.userData.curl(curl);
        aimPiston(arm, V3(side * (shoulderX - 0.42), 2.2, -0.42), limbPoint(parts['upperArm' + S], V3(-side * 0.1, -1.35, -0.42)));
        aimPiston(fore, limbPoint(parts['upperArm' + S], V3(side * 0.05, -0.55, -0.46 * st)), limbPoint(parts['forearm' + S], V3(0, -0.55, -0.5 * st)));
      }
    },
  };
  mech.pose();
  return mech;
}

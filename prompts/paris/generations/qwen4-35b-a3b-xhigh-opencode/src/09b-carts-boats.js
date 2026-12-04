// ================= carts, boats, carriages =================
const WHEELGEO = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
WHEELGEO.rotateZ(Math.PI / 2);   // axle along local X
const WHEELGEOZ = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
WHEELGEOZ.rotateX(Math.PI / 2);  // axle along local Z

const HORSE_COLS = [0x4a3628, 0x3a2c22, 0x5c4632, 0x2e2620, 0x6b5a45];
function makeHorse(grp, col) {
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 });
  const body = new THREE.Mesh(BOX, m); body.scale.set(0.62, 0.72, 1.5); body.position.set(0, 1.02, 1.55);
  const neck = new THREE.Mesh(BOX, m); neck.scale.set(0.3, 0.66, 0.36); neck.position.set(0, 1.38, 2.18); neck.rotation.x = -0.45;
  const head = new THREE.Mesh(BOX, m); head.scale.set(0.26, 0.3, 0.6); head.position.set(0, 1.56, 2.5);
  const tail = new THREE.Mesh(BOX, m); tail.scale.set(0.12, 0.55, 0.12); tail.position.set(0, 1.0, 0.78);
  grp.add(body, neck, head, tail);
  for (const [lx, lz] of [[-0.2, 2.05], [0.2, 2.05], [-0.2, 1.05], [0.2, 1.05]]) {
    const leg = new THREE.Mesh(BOX, m); leg.scale.set(0.13, 0.68, 0.13); leg.position.set(lx, 0.34, lz);
    grp.add(leg);
  }
  return { body, neck, head };
}

// --- horse-drawn carts circling the yard ---
const cartCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-38, 0, -10), new THREE.Vector3(-30, 0, -32), new THREE.Vector3(-6, 0, -40),
  new THREE.Vector3(18, 0, -34), new THREE.Vector3(30, 0, -14), new THREE.Vector3(16, 0, 2),
  new THREE.Vector3(-14, 0, 4), new THREE.Vector3(-34, 0, -2),
], true, 'catmullrom', 0.5);
const CART_LEN = cartCurve.getLength();
const carts = [];
for (let c = 0; c < 3; c++) {
  const g = new THREE.Group();
  const horse = makeHorse(g, pick(HORSE_COLS));
  const woodMat = new THREE.MeshStandardMaterial({ color: pick(WOOD_TINTS), roughness: 0.92 });
  const bed = new THREE.Mesh(BOX, woodMat); bed.scale.set(1.5, 0.3, 1.9); bed.position.set(0, 0.78, -0.45);
  const sideA = new THREE.Mesh(BOX, woodMat); sideA.scale.set(0.12, 0.55, 1.9); sideA.position.set(-0.72, 1.1, -0.45);
  const sideB = sideA.clone(); sideB.position.x = 0.72;
  const back = new THREE.Mesh(BOX, woodMat); back.scale.set(1.5, 0.55, 0.12); back.position.set(0, 1.1, -1.35);
  const loadMat = new THREE.MeshStandardMaterial({ color: pick(IRON_TINTS), metalness: 0.45, roughness: 0.5 });
  const g1 = new THREE.Mesh(BOX, loadMat); g1.scale.set(0.3, 0.3, 2.3); g1.position.set(-0.3, 1.15, -0.45);
  const g2 = new THREE.Mesh(BOX, loadMat); g2.scale.set(0.3, 0.3, 2.3); g2.position.set(0.15, 1.42, -0.5);
  const g3 = new THREE.Mesh(BOX, loadMat); g3.scale.set(0.3, 0.3, 2.0); g3.position.set(0.5, 1.12, -0.4);
  for (const sx of [-0.28, 0.3]) {
    const shaft = new THREE.Mesh(BOX, woodMat); shaft.scale.set(0.08, 0.08, 1.7); shaft.position.set(sx, 0.72, 0.85);
    g.add(shaft);
  }
  const wheels = [];
  for (const sx of [-0.82, 0.82]) {
    const w = new THREE.Mesh(WHEELGEO, new THREE.MeshStandardMaterial({ color: 0x3d332a, roughness: 0.9 }));
    w.scale.set(0.14, 0.72, 0.72); w.position.set(sx, 0.36, -0.45);
    wheels.push(w); g.add(w);
  }
  g.add(bed, sideA, sideB, back, g1, g2, g3);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  carts.push({ g, horse, wheels, ph: c / 3 + 0.07, spd: rr(1.9, 2.5) });
}
function poseCarts(t) {
  for (const c of carts) {
    const u = (((t * c.spd) / CART_LEN + c.ph) % 1 + 1) % 1;
    const p = cartCurve.getPointAt(u);
    const tan = cartCurve.getTangentAt(u);
    c.g.position.set(p.x, 0.02 + 0.02 * Math.sin(t * 5 + c.ph * 9), p.z);
    c.g.rotation.y = Math.atan2(tan.x, tan.z);
    const spin = (t * c.spd) / 0.36;
    for (const w of c.wheels) w.rotation.x = spin;
    c.horse.body.position.y = 1.02 + 0.035 * Math.abs(Math.sin(t * 5.5 + c.ph * 7));
    c.horse.head.position.y = 1.56 + 0.05 * Math.sin(t * 5.5 + c.ph * 7 + 1);
  }
}

// --- riverboats ---
function makeBoat(hullCol, cabinCol, len, funnel) {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: hullCol, roughness: 0.7, metalness: 0.15 });
  const hull = new THREE.Mesh(BOX, hullMat); hull.scale.set(len, 1.0, 2.1);
  const bow = new THREE.Mesh(BOX, hullMat); bow.scale.set(1.5, 0.85, 1.5); bow.position.set(len / 2 + 0.3, 0.05, 0); bow.rotation.y = Math.PI / 4;
  const cabin = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: cabinCol, roughness: 0.85 }));
  cabin.scale.set(len * 0.42, 0.85, 1.7); cabin.position.set(-len * 0.12, 0.85, 0);
  const wheelhouse = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: 0x8a3a2a, roughness: 0.8 }));
  wheelhouse.scale.set(0.9, 0.7, 1.2); wheelhouse.position.set(len * 0.18, 1.5, 0);
  g.add(hull, bow, cabin, wheelhouse);
  let fun = null;
  if (funnel) {
    fun = new THREE.Mesh(CYL, new THREE.MeshStandardMaterial({ color: 0x26221e, roughness: 0.6 }));
    fun.scale.set(0.62, 1.5, 0.62); fun.position.set(-len * 0.3, 1.9, 0);
    const band = new THREE.Mesh(CYL, new THREE.MeshStandardMaterial({ color: 0x9a4632, roughness: 0.7 }));
    band.scale.set(0.66, 0.3, 0.66); band.position.set(-len * 0.3, 2.35, 0);
    g.add(fun, band);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  return { g, fun };
}
const boat1 = makeBoat(0x3d4a52, 0xd8d2c4, 6.4, true);
const boat2 = makeBoat(0x4a4038, 0xc4bca8, 4.6, true);
function poseBoats(t) {
  {
    const u = 0.24 + 0.52 * (t / 14);
    const f = riverFrame(u);
    const bob = 0.05 * Math.sin(t * 1.7), roll = 0.03 * Math.sin(t * 1.3);
    boat1.g.position.set(f.p.x, -0.18 + bob, f.p.z);
    boat1.g.rotation.set(roll, Math.atan2(f.tan.x, f.tan.z), 0);
    if (boat1.fun) {
      boat1.fun.getWorldPosition(_v);
      smokeBoat1.pose(t, _v.add(new THREE.Vector3(0, 0.9, 0)));
    }
  }
  {
    const u = 0.74 - 0.48 * (t / 14);
    const f = riverFrame(u);
    boat2.g.position.set(f.p.x, -0.2 + 0.05 * Math.sin(t * 1.9 + 2), f.p.z);
    boat2.g.rotation.set(0.025 * Math.sin(t * 1.1 + 1), Math.atan2(-f.tan.x, -f.tan.z), 0);
    if (boat2.fun) {
      boat2.fun.getWorldPosition(_v);
      smokeBoat2.pose(t, _v.add(new THREE.Vector3(0, 0.8, 0)));
    }
  }
}

// --- carriages crossing the bridge ---
function makeCarriage(horseCol) {
  const g = new THREE.Group();
  const horse = makeHorse(g, horseCol);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3c4a42, roughness: 0.6, metalness: 0.2 });
  const body = new THREE.Mesh(BOX, bodyMat); body.scale.set(1.35, 0.75, 1.7); body.position.set(0, 0.95, -0.5);
  const hood = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.8 }));
  hood.scale.set(1.4, 0.28, 1.2); hood.position.set(0, 1.45, -0.75); hood.rotation.x = 0.12;
  const shaft = new THREE.Mesh(BOX, bodyMat); shaft.scale.set(0.09, 0.09, 1.8); shaft.position.set(0, 0.72, 0.85);
  g.add(body, hood, shaft);
  const wheels = [];
  for (const [sx, sz, r] of [[-0.72, 0.15, 0.42], [0.72, 0.15, 0.42], [-0.68, -1.15, 0.3], [0.68, -1.15, 0.3]]) {
    const w = new THREE.Mesh(WHEELGEOZ, new THREE.MeshStandardMaterial({ color: 0x2c2620, roughness: 0.85 }));
    w.scale.set(r * 2, r * 2, 0.12); w.position.set(sx, r, sz);
    wheels.push({ w, r }); g.add(w);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  return { g, horse, wheels };
}
const carriageA = makeCarriage(0x3a2c22);
const carriageB = makeCarriage(0x5c4632);
function poseCarriages(t) {
  const runs = [
    { c: carriageA, x: BR.x - 1.25, z0: 51.5, z1: 23.5, t0: -0.7, t1: 13.4, ph: 0 },
    { c: carriageB, x: BR.x + 1.25, z0: 24.5, z1: 51.5, t0: -0.4, t1: 14.0, ph: 2.2 },
  ];
  for (const r of runs) {
    const u = Math.min(1, Math.max(0, (t - r.t0) / (r.t1 - r.t0)));
    const z = r.z0 + (r.z1 - r.z0) * u;
    const y = bridgeDeckY(z) + 0.05;
    const slope = (bridgeDeckY(z + 0.5) - bridgeDeckY(z - 0.5));
    r.c.g.position.set(r.x, y, z);
    r.c.g.rotation.set(0, z1dir(r) > 0 ? 0 : Math.PI, 0);
    // pitch along the deck
    const dir = Math.sign(r.z1 - r.z0);
    r.c.g.rotation.x = -dir * Math.atan2(slope, 1.0) * 0.9;
    r.c.g.rotation.order = 'YXZ';
    const spin = (t * 2.0) / 0.4;
    for (const wl of r.c.wheels) wl.w.rotation.z = dir * spin * (0.42 / wl.r);
    r.c.horse.body.position.y = 1.02 + 0.04 * Math.abs(Math.sin(t * 5.2 + r.ph));
    r.c.horse.head.position.y = 1.56 + 0.05 * Math.sin(t * 5.2 + r.ph + 1);
  }
}
function z1dir(r) { return Math.sign(r.z1 - r.z0); }
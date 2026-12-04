// ================= creeper cranes on the structure =================
const craneBodyMat = new THREE.MeshStandardMaterial({ color: 0x54483c, metalness: 0.5, roughness: 0.55 });
const chainMat = new THREE.MeshStandardMaterial({ color: 0x2b2723, metalness: 0.6, roughness: 0.5 });

function makeCrane(x, y, z, mastH, jibLen) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const base = new THREE.Mesh(BOX, craneBodyMat);
  base.scale.set(2.0, 0.5, 1.5); base.position.y = 0.25;
  const railA = new THREE.Mesh(BOX, chainMat); railA.scale.set(2.8, 0.14, 0.3); railA.position.y = 0.05;
  const mast = new THREE.Mesh(BOX, craneBodyMat);
  mast.scale.set(0.55, mastH, 0.55); mast.position.y = mastH / 2 + 0.45;
  const stay = new THREE.Mesh(BOX, craneBodyMat);
  stay.scale.set(0.16, mastH * 0.9, 0.16);
  stay.position.set(0.9, mastH * 0.45 + 0.4, 0); stay.rotation.z = -0.42;
  g.add(base, railA, mast, stay);

  const jib = new THREE.Group();
  jib.position.y = mastH + 0.5;
  const jibBeam = new THREE.Mesh(BOX, craneBodyMat);
  jibBeam.scale.set(jibLen, 0.3, 0.3); jibBeam.position.x = jibLen / 2;
  const jibTop = new THREE.Mesh(BOX, craneBodyMat);
  jibTop.scale.set(jibLen, 0.16, 0.16); jibTop.position.set(jibLen / 2, 0.8, 0);
  const cab = new THREE.Mesh(BOX, craneBodyMat);
  cab.scale.set(1.0, 0.95, 1.05); cab.position.set(0.35, -0.55, 0);
  const counterArm = new THREE.Mesh(BOX, craneBodyMat);
  counterArm.scale.set(2.2, 0.26, 0.26); counterArm.position.x = -1.25;
  const weight = new THREE.Mesh(BOX, chainMat);
  weight.scale.set(0.95, 0.95, 0.95); weight.position.set(-2.15, -0.45, 0);
  jib.add(jibBeam, jibTop, cab, counterArm, weight);
  for (let k = 1; k <= 3; k++) {
    const strut = new THREE.Mesh(BOX, craneBodyMat);
    strut.scale.set(0.12, 0.62, 0.12);
    strut.position.set((jibLen * k) / 4, 0.4, 0);
    jib.add(strut);
  }
  g.add(jib);

  const trolley = new THREE.Mesh(BOX, chainMat);
  trolley.scale.set(0.5, 0.34, 0.5);
  jib.add(trolley);
  const chainL = new THREE.Mesh(BOX, chainMat);
  chainL.scale.set(0.05, 1, 0.05);
  const chainR = chainL.clone();
  jib.add(chainL, chainR);
  const load = new THREE.Group();
  const loadMat = new THREE.MeshStandardMaterial({ color: 0x74452f, metalness: 0.45, roughness: 0.5 });
  const girder = new THREE.Mesh(BOX, loadMat);
  girder.scale.set(3.0, 0.28, 0.28);
  const flange = new THREE.Mesh(BOX, loadMat);
  flange.scale.set(3.0, 0.1, 0.55); flange.position.y = 0.2;
  load.add(girder, flange);
  jib.add(load);

  scene.add(g);
  return { g, jib, trolley, chainL, chainR, load, girder, flange, jibLen };
}

const crane1 = makeCrane(TX + 6.8, 16.62, TZ - 6.8, 4.2, 8.5);
const crane2 = makeCrane(TX + 0.8, 32.58, TZ - 2.0, 3.4, 6.5);
const crane3 = makeCrane(TX, 52.38, TZ, 2.4, 4.6);

function poseCrane(c, yaw, d, chainLen, t, swayPh) {
  c.jib.rotation.y = yaw;
  c.trolley.position.set(d, -0.4, 0);
  c.chainL.position.set(d - 0.18, -0.4 - chainLen / 2, 0.1);
  c.chainR.position.set(d + 0.18, -0.4 - chainLen / 2, -0.1);
  c.chainL.scale.y = chainLen; c.chainR.scale.y = chainLen;
  c.load.position.set(d, -0.4 - chainLen - 0.2, 0);
  c.load.rotation.z = 0.055 * Math.sin(t * 0.9 + swayPh);
  c.girder.position.y = 0; c.flange.position.y = 0.2;
}
function poseCranes(t) {
  poseCrane(crane1, 2.45 + 0.85 * Math.sin(t * 0.21 + 0.7), 5.9 + 2.3 * Math.sin(t * 0.15 + 1.1), 3.4 + 1.7 * Math.sin(t * 0.28 + 0.9), t, 0.0);
  poseCrane(crane2, -0.4 + 0.75 * Math.sin(t * 0.17 + 2.2), 4.6 + 1.5 * Math.sin(t * 0.13 + 0.4), 2.7 + 1.3 * Math.sin(t * 0.24 + 2.0), t, 2.1);
  poseCrane(crane3, 1.0 + t * 0.32, 3.1 + 0.7 * Math.sin(t * 0.2), 1.7 + 0.6 * Math.sin(t * 0.33), t, 4.0);
}
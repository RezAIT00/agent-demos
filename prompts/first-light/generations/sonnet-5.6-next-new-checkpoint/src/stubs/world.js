// STUB world (Producer). Blocky stand-in with the real interface so Film can work.
import * as THREE from 'three';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => x * x * (3 - 2 * x);

export async function createWorld({ seed = 1 } = {}) {
  const R = rng(seed);
  const root = new THREE.Group();
  const ship = new THREE.Group();
  root.add(ship);

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x8c9299, metalness: 0.7, roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3a3f46, metalness: 0.8, roughness: 0.5 });
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x9a7b3a, metalness: 0.6, roughness: 0.55 });
  const box = (w, h, d, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // Hull: spine, mid body, bow wedge, engine block (bow at +X).
  box(440, 48, 60, hullMat, -30, 0, 0, ship);
  box(260, 22, 36, darkMat, -60, 34, 0, ship);
  box(60, 30, 30, hullMat, -80, 56, 0, ship);
  const bowGeo = new THREE.ConeGeometry(34, 110, 4);
  bowGeo.rotateZ(-Math.PI / 2);
  bowGeo.rotateX(Math.PI / 4);
  const bow = new THREE.Mesh(bowGeo, hullMat);
  bow.position.x = 245;
  bow.scale.set(1, 1, 1.25);
  ship.add(bow);
  box(70, 70, 90, darkMat, -265, 0, 0, ship);

  const engines = [];
  const engineGlow = new THREE.MeshBasicMaterial({ color: 0x000000 });
  for (const [y, z, r] of [[0, 0, 22], [20, 30, 11], [20, -30, 11], [-20, 30, 11], [-20, -30, 11]]) {
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.7, 24, 24, 1, true), darkMat);
    noz.material.side = THREE.DoubleSide;
    noz.rotation.z = -Math.PI / 2;
    noz.position.set(-312, y, z);
    ship.add(noz);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.72, 24), engineGlow);
    disc.rotation.y = -Math.PI / 2;
    disc.position.set(-310, y, z);
    ship.add(disc);
    const a = new THREE.Object3D();
    a.position.set(-324, y, z);
    a.userData.radius = r;
    ship.add(a);
    engines.push(a);
  }

  // Plates that fly in with setAssembly.
  const plates = [];
  for (let i = 0; i < 220; i++) {
    const side = i % 2 ? 1 : -1;
    const x = -240 + R() * 440;
    const y = -22 + R() * 44;
    const m = box(6 + R() * 18, 3 + R() * 8, 1.6, R() < 0.3 ? darkMat : hullMat, x, y, side * 31, ship);
    m.userData.home = m.position.clone();
    m.userData.off = new THREE.Vector3((R() - 0.5) * 80, (R() - 0.5) * 80, side * (40 + R() * 90));
    m.userData.start = clamp01((x + 240) / 440) * 0.6 + R() * 0.2;
    plates.push(m);
  }

  // Windows / running lights.
  const NW = 900;
  const win = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 0.9, 0.4), new THREE.MeshBasicMaterial(), NW);
  const winX = [];
  const M = new THREE.Matrix4();
  for (let i = 0; i < NW; i++) {
    const side = i % 2 ? 1 : -1;
    const x = -240 + R() * 440;
    const y = -20 + Math.floor(R() * 8) * 5.5;
    M.makeTranslation(x, y, side * 32.2);
    win.setMatrixAt(i, M);
    win.setColorAt(i, new THREE.Color(0x111111));
    winX.push(x);
  }
  ship.add(win);

  // Yard: square gantry rings + stringers + clamps.
  const yard = new THREE.Group();
  root.add(yard);
  for (let x = -240; x <= 240; x += 120) {
    box(8, 8, 230, trussMat, x, 100, 0, yard);
    box(8, 8, 230, trussMat, x, -100, 0, yard);
    box(8, 200, 8, trussMat, x, 0, 115, yard);
    box(8, 200, 8, trussMat, x, 0, -115, yard);
  }
  for (const y of [-100, 100]) for (const z of [-115, 115]) box(520, 5, 5, trussMat, 0, y, z, yard);
  const clamps = [];
  for (const x of [-180, -60, 60, 180]) {
    for (const side of [1, -1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0, side * 115);
      yard.add(pivot);
      box(6, 6, 84, darkMat, 0, 0, -side * 42, pivot);
      box(16, 24, 5, trussMat, 0, 0, -side * 82, pivot);
      clamps.push({ pivot, side });
    }
  }

  // Drones.
  const drones = [];
  for (let i = 0; i < 40; i++) {
    const d = box(2.4, 1.4, 2.4, trussMat, 0, 0, 0, root);
    d.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb060 })));
    d.children[0].position.y = -1;
    drones.push({ m: d, x: -260 + R() * 520, ang: R() * Math.PI * 2, rad: 55 + R() * 45, w: (R() - 0.5) * 0.3 });
  }

  // Weld point on the dorsal hull near the bow. +Y of the anchor = surface normal.
  const weld = new THREE.Object3D();
  weld.position.set(150, 24.2, 8);
  ship.add(weld);
  box(14, 0.1, 0.15, darkMat, 150, 24.1, 8, ship);
  const torch = new THREE.Group();
  torch.position.copy(weld.position);
  ship.add(torch);
  box(0.9, 0.6, 0.9, trussMat, 0.9, 1.4, 0.5, torch);
  const nozzle = box(0.12, 1.4, 0.12, darkMat, 0.4, 0.7, 0.22, torch);
  nozzle.rotation.set(-0.3, 0, -0.55);
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: 0xbfe4ff }));
  torch.add(spark);

  // Planet below.
  const sunDirection = new THREE.Vector3(0.62, -0.2, -0.76).normalize();
  const PR = 40000;
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(PR, 256, 160),
    new THREE.MeshStandardMaterial({ color: 0x1d4466, roughness: 0.9, metalness: 0 })
  );
  planet.position.set(0, -PR - 2600, 0);
  root.add(planet);

  const mk = (x, y, z, parent) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const anchors = {
    weld,
    shipCenter: mk(0, 0, 0, ship),
    bow: mk(300, 0, 0, ship),
    stern: mk(-300, 0, 0, ship),
    dock: mk(0, 100, 0, root),
    planet: mk(0, -PR - 2600, 0, root),
    engines,
  };

  let assembly = 1;
  const setAssembly = (p) => {
    assembly = clamp01(p);
    for (const m of plates) {
      const k = smooth(clamp01((assembly - m.userData.start) / 0.2));
      m.position.copy(m.userData.home).addScaledVector(m.userData.off, 1 - k);
    }
  };
  const col = new THREE.Color();
  const setPower = (p) => {
    p = clamp01(p);
    for (let i = 0; i < NW; i++) {
      const order = (300 - winX[i]) / 600; // 0 at bow, 1 at stern
      const on = clamp01((p * 1.15 - order) / 0.1);
      col.setRGB(0.07 + on * 3, 0.07 + on * 2.3, 0.07 + on * 1.4);
      win.setColorAt(i, col);
    }
    win.instanceColor.needsUpdate = true;
    const e = clamp01((p - 0.6) / 0.4);
    engineGlow.color.setRGB(e * 2, e * 5, e * 9);
  };
  const setClamps = (p) => {
    const k = smooth(clamp01(p));
    for (const c of clamps) c.pivot.rotation.y = c.side * k * 1.25;
  };
  const update = (t) => {
    for (const d of drones) {
      const a = d.ang + t * d.w;
      d.m.position.set(d.x + Math.sin(t * 0.2 + d.ang) * 8, Math.sin(a) * d.rad, Math.cos(a) * d.rad);
      d.m.lookAt(d.x, 0, 0);
    }
    spark.scale.setScalar(0.7 + 0.6 * Math.abs(Math.sin(t * 91.7) * Math.sin(t * 37.1)));
  };
  setAssembly(1);
  setPower(0);
  setClamps(0);
  update(0);

  return { root, ship, anchors, sunDirection, setAssembly, setPower, setClamps, update };
}

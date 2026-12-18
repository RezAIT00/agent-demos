import * as THREE from 'three';

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function createShip({ renderer: _renderer, seed = 101 } = {}) {
  const rand = mulberry32(seed);
  const ship = new THREE.Group();
  ship.name = 'StubShip';

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x8b95a5,
    metalness: 0.78,
    roughness: 0.36
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x262c36,
    metalness: 0.65,
    roughness: 0.55
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x162230,
    emissive: 0xdff2ff,
    emissiveIntensity: 0,
    roughness: 0.25,
    metalness: 0.3
  });
  const engineGlowMat = new THREE.MeshStandardMaterial({
    color: 0x1c2838,
    emissive: 0x5ec6ff,
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0.8
  });

  // Core spine and hull roughly x = -300..+300
  const spine = new THREE.Mesh(new THREE.BoxGeometry(560, 42, 66), darkMat);
  spine.position.set(-10, 0, 0);
  ship.add(spine);

  const bowCone = new THREE.Mesh(new THREE.CylinderGeometry(18, 48, 120, 8), hullMat);
  bowCone.rotation.z = -Math.PI / 2;
  bowCone.position.set(240, 0, 0);
  ship.add(bowCone);

  const aftBlock = new THREE.Mesh(new THREE.BoxGeometry(110, 62, 118), hullMat);
  aftBlock.position.set(-225, 0, 0);
  ship.add(aftBlock);

  // Removable armor plates for assembly animation
  const plates = [];
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const row = Math.floor(i / 2);
    const x = -150 + row * 48;
    const geo = new THREE.BoxGeometry(44, 14, 42);
    const mesh = new THREE.Mesh(geo, hullMat);
    const restPos = new THREE.Vector3(x, 26, side * 36);
    const offset = new THREE.Vector3(
      (rand() - 0.5) * 40,
      90 + rand() * 80,
      side * (100 + rand() * 90)
    );
    mesh.position.copy(restPos);
    ship.add(mesh);
    plates.push({ mesh, restPos, offset, delay: row * 0.08 + (side > 0 ? 0 : 0.04) });
  }

  // Light strips bow (+X) to stern (-X)
  const strips = [];
  for (let i = 0; i < 12; i++) {
    const frac = i / 11; // 0 = bow, 1 = stern
    const x = 220 - frac * 420;
    const mat = windowMat.clone();
    const strip = new THREE.Mesh(new THREE.BoxGeometry(20, 3, 72), mat);
    strip.position.set(x, 12, 0);
    ship.add(strip);
    strips.push({ mat, frac });
  }

  // Main engine bells at stern (-X)
  const engines = [];
  const nozzleOffsets = [
    [0, 14],
    [0, -14],
    [34, 0],
    [-34, 0]
  ];
  const bellGeo = new THREE.CylinderGeometry(10, 18, 34, 24);
  const coreGeo = new THREE.CircleGeometry(15, 24);

  for (let i = 0; i < nozzleOffsets.length; i++) {
    const [z, y] = nozzleOffsets[i];
    const bell = new THREE.Mesh(bellGeo, darkMat);
    bell.rotation.z = Math.PI / 2;
    bell.position.set(-283, y, z);
    ship.add(bell);

    const core = new THREE.Mesh(coreGeo, engineGlowMat);
    core.rotation.y = -Math.PI / 2;
    core.position.set(-299, y, z);
    ship.add(core);

    const anchor = new THREE.Object3D();
    anchor.name = `engine_${i}`;
    anchor.position.set(-300, y, z);
    ship.add(anchor);
    engines.push(anchor);
  }

  const shipCenter = new THREE.Object3D();
  shipCenter.name = 'shipCenter';
  shipCenter.position.set(0, 0, 0);
  ship.add(shipCenter);

  const bow = new THREE.Object3D();
  bow.name = 'bow';
  bow.position.set(300, 0, 0);
  ship.add(bow);

  const stern = new THREE.Object3D();
  stern.name = 'stern';
  stern.position.set(-300, 0, 0);
  ship.add(stern);

  const weld = new THREE.Object3D();
  weld.name = 'weld';
  weld.position.set(62, 22, 34);
  ship.add(weld);

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff5a36 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 12), beaconMat);
  beacon.position.set(250, 34, 0);
  ship.add(beacon);

  function setAssembly(p) {
    const v = clamp01(p);
    for (const pl of plates) {
      const local = clamp01((v - pl.delay * 0.5) / 0.5);
      const eased = 1 - Math.pow(1 - local, 3);
      pl.mesh.position.copy(pl.restPos).addScaledVector(pl.offset, 1 - eased);
      pl.mesh.rotation.set((1 - eased) * 0.4, (1 - eased) * 0.6, 0);
    }
  }

  function setPower(p) {
    const v = clamp01(p);
    for (const s of strips) {
      const local = clamp01((v * 1.25 - s.frac * 0.9) / 0.35);
      s.mat.emissiveIntensity = local * 3.5;
    }
    engineGlowMat.emissiveIntensity = Math.pow(v, 1.8) * 6.0;
  }

  function update(t) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.0);
    beaconMat.color.setRGB(1.0, 0.25 + 0.25 * pulse, 0.15);
  }

  return {
    ship,
    anchors: { weld, shipCenter, bow, stern, engines },
    setAssembly,
    setPower,
    update
  };
}

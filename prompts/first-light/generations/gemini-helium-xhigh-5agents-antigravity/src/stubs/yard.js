import * as THREE from 'three';

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export async function createYard({ renderer: _renderer, seed: _seed = 202, shipAnchors } = {}) {
  const root = new THREE.Group();
  root.name = 'StubYard';

  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x5c6675,
    metalness: 0.72,
    roughness: 0.45
  });
  const clampMat = new THREE.MeshStandardMaterial({
    color: 0x9c7b3b,
    metalness: 0.55,
    roughness: 0.5
  });

  // Simple orbital drydock frame around origin
  const railGeo = new THREE.BoxGeometry(740, 14, 14);
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, trussMat);
      rail.position.set(0, sy * 125, sz * 150);
      root.add(rail);
    }
  }

  const ribGeo = new THREE.BoxGeometry(10, 260, 10);
  for (let i = -3; i <= 3; i++) {
    for (const sz of [-1, 1]) {
      const rib = new THREE.Mesh(ribGeo, trussMat);
      rib.position.set(i * 110, 0, sz * 150);
      root.add(rib);
    }
  }

  // Clamps that retract outward cleanly
  const clamps = [];
  const armGeo = new THREE.BoxGeometry(14, 16, 125);
  for (const x of [-140, 0, 140]) {
    for (const sz of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0, sz * 150);
      const arm = new THREE.Mesh(armGeo, clampMat);
      arm.position.set(0, 0, -sz * 62);
      pivot.add(arm);
      root.add(pivot);
      clamps.push({ pivot, sz });
    }
  }

  // Planet far below in -Y
  const planetRadius = 2600;
  const planetGeo = new THREE.SphereGeometry(planetRadius, 64, 48);
  const planetMat = new THREE.MeshStandardMaterial({
    color: 0x204d7a,
    roughness: 0.85,
    metalness: 0.05
  });
  const planetMesh = new THREE.Mesh(planetGeo, planetMat);
  planetMesh.position.set(0, -planetRadius - 520, -400);
  root.add(planetMesh);

  const planetAnchor = new THREE.Object3D();
  planetAnchor.name = 'planet';
  planetAnchor.position.copy(planetMesh.position);
  root.add(planetAnchor);

  const dockAnchor = new THREE.Object3D();
  dockAnchor.name = 'dock';
  dockAnchor.position.set(0, 0, 0);
  root.add(dockAnchor);

  // Stub welding drone near shipAnchors.weld
  const drone = new THREE.Group();
  drone.name = 'StubWeldDrone';
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 1.8), clampMat);
  drone.add(body);
  const torchMat = new THREE.MeshBasicMaterial({ color: 0xffd7a0 });
  const torch = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 12), torchMat);
  torch.position.set(0, -0.7, -1.6);
  drone.add(torch);
  root.add(drone);

  const tmpWeld = new THREE.Vector3(62, 22, 34);

  function setClamps(p) {
    const v = clamp01(p);
    for (const c of clamps) {
      c.pivot.rotation.y = c.sz * v * 1.15;
    }
  }

  function update(t) {
    if (shipAnchors && shipAnchors.weld) {
      shipAnchors.weld.updateWorldMatrix(true, false);
      shipAnchors.weld.getWorldPosition(tmpWeld);
    }
    const active = t < 5.5;
    const hover = Math.sin(t * 2.1) * 0.6;
    if (active) {
      drone.position.set(tmpWeld.x + Math.sin(t * 0.8) * 1.2, tmpWeld.y + 1.8 + hover * 0.25, tmpWeld.z + 2.8);
      torchMat.color.setRGB(1.0, 0.85, 0.6);
      torch.visible = (Math.sin(t * 29.0) > -0.35);
    } else {
      const away = Math.min(1, (t - 5.5) * 0.35);
      drone.position.set(tmpWeld.x + away * 35, tmpWeld.y + 10 + away * 25, tmpWeld.z + 18 + away * 45);
      torch.visible = false;
    }
    planetMesh.rotation.y = t * 0.0025;
  }

  return {
    root,
    anchors: { dock: dockAnchor, planet: planetAnchor },
    setClamps,
    update
  };
}

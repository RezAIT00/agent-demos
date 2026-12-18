import * as THREE from 'three';

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smooth(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export async function createFilm({ renderer, scene, camera, world, width, height }) {
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  scene.background = new THREE.Color(0x03060d);

  // Lights
  const sun = new THREE.DirectionalLight(0xffe1b8, 3.6);
  sun.position.set(900, 120, -1400);
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0x6499e6, 1.35);
  rim.position.set(-400, -900, 500);
  scene.add(rim);

  const ambient = new THREE.HemisphereLight(0x46638c, 0x101824, 0.55);
  scene.add(ambient);

  const weldLight = new THREE.PointLight(0xffb46b, 0, 80, 1.8);
  scene.add(weldLight);

  // Simple deterministic starfield
  const starCount = 1200;
  const starPos = new Float32Array(starCount * 3);
  let s = 1337;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const r = 6000;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xdbe8ff, size: 8, sizeAttenuation: true });
  scene.add(new THREE.Points(starGeo, starMat));

  const weldPos = new THREE.Vector3();
  const target = new THREE.Vector3();

  const cues = [
    { t: 0.4, type: 'weld', strength: 0.8 },
    { t: 5.0, type: 'reveal', strength: 0.7 },
    { t: 13.5, type: 'lock', strength: 0.7 },
    { t: 17.5, type: 'lock', strength: 0.8 },
    { t: 21.0, type: 'lock', strength: 0.9 },
    { t: 23.2, type: 'power', strength: 0.85 },
    { t: 27.0, type: 'clamp', strength: 0.8 },
    { t: 30.2, type: 'ignition', strength: 1.0 },
    { t: 31.8, type: 'shudder', strength: 0.75 },
    { t: 35.5, type: 'passby', strength: 0.9 }
  ];

  function render(t) {
    // World progress curves
    const assemblyP = smooth(13.0, 22.5, t);
    const powerP = smooth(23.0, 29.0, t);
    const clampP = smooth(26.5, 30.0, t);
    const launchP = smooth(30.0, 40.0, t);
    const shipX = launchP * launchP * 1100;

    world.ship.position.set(shipX, 0, 0);
    world.setAssembly(assemblyP);
    world.setPower(powerP);
    world.setClamps(clampP);
    world.update(t);

    if (world.anchors.weld) {
      world.anchors.weld.updateWorldMatrix(true, false);
      world.anchors.weld.getWorldPosition(weldPos);
      weldLight.position.copy(weldPos).add(new THREE.Vector3(0, 1.4, 2.2));
      weldLight.intensity = t < 5.2 ? 32 * (0.65 + 0.35 * Math.sin(t * 29.0)) : 0;
    }

    if (t < 5) {
      const k = smooth(0, 5, t);
      camera.position.set(
        weldPos.x + 8 + k * 75,
        weldPos.y + 4 + k * 35,
        weldPos.z + 12 + k * 90
      );
      target.copy(weldPos);
    } else if (t < 13) {
      const k = smooth(5, 13, t);
      camera.position.set(160 + k * 420, 120 + k * 120, 320 + k * 440);
      target.set(0, -30, 0);
    } else if (t < 23) {
      const k = smooth(13, 23, t);
      camera.position.set(-220 + k * 480, 95 - k * 35, 165 - k * 45);
      target.set(k * 60 - 30, 10, 0);
    } else if (t < 30) {
      const k = smooth(23, 30, t);
      camera.position.set(360 - k * 680, 70 + k * 50, 290 + k * 140);
      target.set(-40 * k, 0, 0);
    } else if (t < 35) {
      const k = smooth(30, 35, t);
      camera.position.set(-430 - k * 80, 35 + k * 90, 240 + k * 180);
      target.set(shipX - 80, 0, 0);
    } else {
      const k = smooth(35, 40, t);
      camera.position.set(180 + k * 280, 140 + k * 60, 760 + k * 140);
      target.set(shipX * 0.65, -20, -60);
    }

    camera.lookAt(target);
    renderer.render(scene, camera);
  }

  return { render, cues };
}

// Light rig. The light COUNT never changes (no shader recompiles); shots only move and dim them.
import * as THREE from 'three';

export function createLights(scene, sunDir) {
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  key.shadow.radius = 2.2;
  const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.58, 0.3), 3.2);
  const fill = new THREE.DirectionalLight(new THREE.Color(0.55, 0.68, 1.0), 0.4);
  const planet = new THREE.DirectionalLight(new THREE.Color(0.3, 0.52, 1.0), 0.8);
  const points = [];
  for (let i = 0; i < 5; i++) points.push(new THREE.PointLight(0xffffff, 0, 100, 2));
  const [weld, engA, engB, flash, work] = points;
  for (const l of [key, sun, fill, planet]) scene.add(l, l.target);
  for (const l of points) scene.add(l);

  const tmp = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();

  function place(light, dir, center, dist) {
    light.target.position.copy(center);
    light.position.copy(center).addScaledVector(dir, dist);
    light.target.updateMatrixWorld();
    light.updateMatrixWorld();
  }

  return {
    key, sun, fill, planet, weld, engA, engB, flash, work,
    // L = per-shot lighting description
    apply(L) {
      const radius = L.shadowRadius;
      const dir = tmp.copy(L.keyDir).normalize();
      // snap the shadow frustum to its own texel grid so edges do not crawl
      right.set(0, 1, 0).cross(dir);
      if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
      right.normalize();
      up.crossVectors(dir, right).normalize();
      const texel = (radius * 2) / key.shadow.mapSize.x;
      const c = L.shadowCenter.clone();
      const cr = c.dot(right), cu = c.dot(up);
      c.addScaledVector(right, Math.round(cr / texel) * texel - cr);
      c.addScaledVector(up, Math.round(cu / texel) * texel - cu);
      const reach = L.shadowReach ?? Math.max(radius * 3, 60);
      place(key, dir.clone(), c, reach);
      const cam = key.shadow.camera;
      cam.left = -radius; cam.right = radius; cam.top = radius; cam.bottom = -radius;
      cam.near = 0.5; cam.far = reach * 2;
      cam.updateProjectionMatrix();
      key.shadow.bias = -0.00015;
      key.shadow.normalBias = Math.max(0.004, texel * 1.6);
      key.color.copy(L.keyColor);
      key.intensity = L.keyInt;

      place(sun, sunDir, c, 1000);
      sun.intensity = L.sunInt;
      place(fill, tmp.copy(L.fillDir).normalize(), c, 1000);
      fill.color.copy(L.fillColor);
      fill.intensity = L.fillInt;
      place(planet, tmp.set(0.15, -1, -0.25).normalize(), c, 1000);
      planet.intensity = L.planetInt;
    },
  };
}

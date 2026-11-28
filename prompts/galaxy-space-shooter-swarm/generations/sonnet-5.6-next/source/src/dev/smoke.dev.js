// Engine/GPU smoke test: PBR sphere, HDR-bright emissive (>1.0), and a far-pass object at 1e9 m.
import * as THREE from 'three';
import { boot } from './boot.js';

boot(async (engine) => {
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(2, 4), new THREE.MeshStandardMaterial({ color: 0x88aaff, metalness: 0.85, roughness: 0.25 }));
  mesh.position.set(0, 0, -9);
  engine.scene.add(mesh);
  const light = new THREE.DirectionalLight(0xffffff, 6);
  light.position.set(3, 4, 5);
  engine.scene.add(light, new THREE.AmbientLight(0x223355, 1.5));
  const hot = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(40, 28, 10) }));
  hot.position.set(3.8, 1.2, -7);
  engine.scene.add(hot);
  const far = new THREE.Mesh(new THREE.SphereGeometry(6e7, 64, 32), new THREE.MeshBasicMaterial({ color: 0xaa5522 }));
  far.position.set(-5e8, 1.5e8, -1e9);
  engine.scene.add(far);
  const mid = new THREE.Mesh(new THREE.BoxGeometry(900, 900, 900), new THREE.MeshStandardMaterial({ color: 0x55aa77, roughness: 0.6 }));
  mid.position.set(2500, -300, -6000);
  engine.scene.add(mid);
  engine.addSystem({ update(dt) { mesh.rotation.y += dt * 0.5; mid.rotation.y += dt; } });
});

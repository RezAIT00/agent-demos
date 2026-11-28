// WP-A auto-exposure test: snowfield (bright), dim star (dark), mixed, and a dark->bright adaptation sequence.
//   node build.mjs a_expo && node tools/shot.mjs dev/a_expo --q "s=snow" --eval "window.engine.pipeline.readExposure()" --out shots/a_expo_snow.png
// params: s=snow|dark|mixed|adapt   (adapt: the snowfield appears at t=1.0 s; shoot with frames=60,63,66,72,84,120,240)
import * as THREE from 'three';
import { boot } from '../dev/boot.js';

boot(async (engine, p) => {
  const s = p.s || 'mixed';
  engine.sunDirUniv.set(0.35, 0.8, 0.45).normalize();
  engine.sunColor.set(3.0, 2.9, 2.7);
  if (s === 'dark') engine.sunColor.set(0.04, 0.038, 0.035);   // far outer system: 1.3% of home-orbit irradiance
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0xf0f3f8, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -3.2, -30);
  ground.visible = s !== 'dark' && s !== 'adapt';
  engine.scene.add(ground);
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x8e9db2, roughness: 0.34, metalness: 0.4 });
  const hull = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 5.5, 20), hullMat); body.rotation.x = Math.PI / 2; hull.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.2, 20), hullMat); nose.rotation.x = -Math.PI / 2; nose.position.z = -3.8; hull.add(nose);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(6, 0.1, 2.4), hullMat); wing.position.set(0, -0.1, 1); hull.add(wing);
  const noz = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(10, 24, 80) })); noz.position.z = 2.77; hull.add(noz);
  hull.position.set(0, -0.6, -13); hull.rotation.set(0.1, 0.5, 0.05);
  engine.scene.add(hull);
  // sparse stars so the "dark" case is not empty
  const n = 800, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = ((i * 2654435761) >>> 0) / 4294967296 * Math.PI * 2, u = (((i * 40503 + 7) * 2246822519) >>> 0) / 4294967296 * 2 - 1, r = Math.sqrt(1 - u * u);
    pos[i * 3] = r * Math.cos(a) * 1e11; pos[i * 3 + 1] = u * 1e11; pos[i * 3 + 2] = r * Math.sin(a) * 1e11;
    const m = 0.6 + ((i * 97) % 13) * 0.5; col[i * 3] = m; col[i * 3 + 1] = m * 0.95; col[i * 3 + 2] = m * 0.9;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true })); pts.layers.set(1); pts.frustumCulled = false; engine.scene.add(pts);
  engine.addSystem({ update(dt, e) { if (s === 'adapt' && e.time >= 1.0) ground.visible = true; } });
  engine.camPos.set(0, 0, 0);
  engine.camQuat.setFromEuler(new THREE.Euler(s === 'snow' ? -0.55 : -0.3, 0, 0));
});

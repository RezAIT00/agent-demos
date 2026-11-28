// WP-A: hue-stability test of the tone/flare stage with D2's REAL star shader (disk ~5e3, bluish corona, halo).
//   node build.mjs a_star && node tools/shot.mjs dev/a_star --q "T=5800&th=2" --out shots/a_star.png
// params: T = star temperature K (3000 M, 5800 G, 9500 A, 30000 O)  th = angular radius in degrees (0.3 far, 2 near, 8 very close)  lum  tm  ev
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { StarSystem } from '../sky/star.js';

boot(async (engine, p) => {
  const T = +(p.T || 5800), th = +(p.th || 2), R = 7e8, d = R / Math.tan((th * Math.PI) / 180);
  const star = new StarSystem(engine, { radius: R, temperature: T, luminosity: +(p.lum || 1), power: 3.0, refDist: 1.5e10 });
  engine.addSystem(star);
  engine.camPos.set(0, 0, d); engine.camQuat.identity();
  if (p.tm) engine.post.tonemap = p.tm;
  if (p.ev) engine.post.ev = +p.ev;
  if (p.flare) engine.post.flare = +p.flare;
  if (p.streak) engine.post.streak = +p.streak;
  if (p.bloom) engine.post.bloom.strength = +p.bloom;
  // something lit in the foreground so exposure has a surface to meter and the ship reads against the glare
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(3, 4), new THREE.MeshStandardMaterial({ color: 0x8899aa, roughness: 0.5, metalness: 0.3 }));
  engine.scene.add(m);
  engine.addSystem({ order: 60, sync(e) { e.rel(new THREE.Vector3(e.camPos.x - 6, e.camPos.y - 3, e.camPos.z - 40), m.position); } });
});

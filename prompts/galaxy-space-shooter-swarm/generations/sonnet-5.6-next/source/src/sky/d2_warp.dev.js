// D2 dev scene: warp tunnel.   node tools/shot.mjs dev/d2_warp --q "p=0.5" --q "p=1" ...
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installSky } from './index.js';

boot(async (engine, p) => {
  installSky(engine);
  const F = engine.factories;
  const sd = { cls: 'G', temperature: 5800, radius: 1e8, color: [1, 0.94, 0.82], power: 3, refDist: 1.5e10 };
  engine.addSystem(F.star(engine, { id: 'star', kind: 'star', desc: sd, centerUniv: new THREE.Vector3(1e10, 4e9, -1.2e10), radius: sd.radius }));
  engine.addSystem(F.sky(engine, { id: 1, seed: 5, skySeed: +(p.seed || 17), star: sd }));
  engine.camPos.set(0, 0, 0);
  engine.fov = +(p.fov || 70);
  engine.warp.set(+(p.p != null ? p.p : 1));
  if (p.tint) { const t = p.tint.split(',').map(Number); engine.warp.mat.uniforms.uTintA.value.set(t[0], t[1], t[2]); }
});

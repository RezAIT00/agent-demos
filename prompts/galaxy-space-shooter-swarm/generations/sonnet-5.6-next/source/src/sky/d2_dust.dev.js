// D2 dev scene: space dust speed field.   node tools/shot.mjs dev/d2_dust --q "v=1" --q "v=100" --q "v=3000" --q "v=3e6"
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installSky } from './index.js';

boot(async (engine, p) => {
  installSky(engine);
  const F = engine.factories;
  const sd = { cls: 'G', temperature: 5800, radius: 1e8, color: [1, 0.94, 0.82], power: 3, refDist: 1.5e10 };
  engine.addSystem(F.star(engine, { id: 'star', kind: 'star', desc: sd, centerUniv: new THREE.Vector3(3e9, 2e9, 1e10), radius: sd.radius }));
  engine.addSystem(F.sky(engine, { id: 1, seed: 5, skySeed: +(p.seed || 17), star: sd }));
  const v = +(p.v || 100);
  engine.player = { ship: { vel: new THREE.Vector3(0, 0, -v) } };      // dust reads engine.player.ship.vel
  engine.camPos.set(1e9, 5e8, 3e9);
  engine.camQuat.identity();
  engine.fov = +(p.fov || 60);
  // run a few dt steps so the low-pass on the velocity converges
  for (let i = 0; i < 40; i++) engine.step(1 / 60, false);
});

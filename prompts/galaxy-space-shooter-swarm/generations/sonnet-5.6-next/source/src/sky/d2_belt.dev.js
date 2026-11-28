// D2 dev scene: asteroid belt (inside) + far dust band (outside).   scene=in | out | edge
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installSky } from './index.js';

boot(async (engine, p) => {
  installSky(engine);
  const F = engine.factories;
  const sd = { cls: 'G', temperature: 5800, radius: 1e8, color: [1, 0.94, 0.82], power: 3, refDist: 1.5e10, luminosity: 1 };
  const star = { id: 'star', kind: 'star', desc: sd, centerUniv: new THREE.Vector3(0, 0, 0), radius: sd.radius };
  engine.addSystem(F.star(engine, star));
  engine.addSystem(F.sky(engine, { id: 1, seed: 5, skySeed: +(p.seed || 17), star: sd }));
  const belt = F.belt(engine, { id: 'belt0', kind: 'belt', desc: { inner: 2.0e10, outer: 3.0e10, count: 9000, seed: +(p.bseed || 4) }, centerUniv: new THREE.Vector3(0, 0, 0) });
  engine.addSystem(belt);
  engine.belt = belt;
  const scene = p.scene || 'in';
  const look = (from, to) => { const m = new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(0, 1, 0)); engine.camQuat.setFromRotationMatrix(m); };
  engine.fov = +(p.fov || 60);
  if (scene === 'in') { engine.camPos.set(2.5e10, 120, 0); look(engine.camPos, new THREE.Vector3(2.5e10 + 100, 80, -60)); }
  else if (scene === 'side') { engine.camPos.set(2.5e10, 120, 0); look(engine.camPos, new THREE.Vector3(2.5e10 - 20, 60, -100)); }
  else if (scene === 'out') { engine.camPos.set(1.2e10, 3.4e10, 5.2e10); look(engine.camPos, new THREE.Vector3(1.0e10, 0, 0)); }
  else { engine.camPos.set(1.9e10, 4e8, 3e9); look(engine.camPos, new THREE.Vector3(2.9e10, 0, -4e9)); }
});

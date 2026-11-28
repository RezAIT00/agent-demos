// WP-B QA: create -> step -> dispose planets repeatedly; GPU geometry/texture counts and worker pool must not grow.
//   node build.mjs b_churn && node tools/shot.mjs dev/b_churn --eval "window.__churn" --out shots/b_churn.png
import * as THREE from 'three';
import { boot } from '../../dev/boot.js';
import { installPlanets } from './index.js';
import { makeDesc } from './b_common.js';

boot(async (engine, p) => {
  installPlanets(engine);
  engine.post.enabled = false;
  const types = ['terran', 'lava', 'crystal', 'ice', 'desert', 'toxic'];
  const rec = { laps: [], errors: 0 };
  const lap = async (i) => {
    const desc = makeDesc(types[i % types.length], 100 + i, {});
    const body = { desc, centerUniv: new THREE.Vector3(), quat: new THREE.Quaternion(), radius: desc.radius };
    const planet = engine.factories.planet(engine, body);
    engine.addSystem(planet);
    const cam = { order: 40, update(dt, e) { e.camPos.set(desc.radius + 1500 + desc.terrain.amplitude, 0, 0); e.camQuat.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)); e.sunDirUniv.set(1, 0.3, 0.2).normalize(); } };
    engine.addSystem(cam);
    if (i % 2 === 1) { // dispose IMMEDIATELY (mid shader compile): must not throw / leak
      engine.removeSystem(planet); engine.removeSystem(cam); planet.dispose();
      rec.laps.push({ type: desc.type, immediate: true });
      await new Promise((r) => setTimeout(r, 300));
      return;
    }
    for (let k = 0; k < 6; k++) await engine.stepAsync(1 / 60);
    const info = { type: desc.type, geoms: engine.renderer.info.memory.geometries, tex: engine.renderer.info.memory.textures, drawn: planet.stats.drawn, ready: planet.stats.ready };
    engine.removeSystem(planet); engine.removeSystem(cam); planet.dispose();
    await engine.stepAsync(1 / 60);
    info.after = { geoms: engine.renderer.info.memory.geometries, tex: engine.renderer.info.memory.textures };
    rec.laps.push(info);
  };
  for (let i = 0; i < 8; i++) await lap(i);
  const a = rec.laps.filter((l) => l.after); rec.leak = a[a.length - 1].after.geoms - a[0].after.geoms;
  window.__churn = rec;
});

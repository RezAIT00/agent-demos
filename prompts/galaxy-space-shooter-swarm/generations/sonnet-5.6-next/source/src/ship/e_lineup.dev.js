// WP-E lineup: set=tiers (all 5 player tiers) | enemies (drone, fighter, gunship, cruiser) | tier=N + enemies. Params as e_ship plus gap.
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { buildPlayerShip, buildEnemyShip } from './index.js';
import { setupStage } from './e_common.js';

boot(async (engine, p) => {
  const stage = setupStage(engine, p, { view: 'front' });
  const set = p.set || 'tiers';
  const models = [];
  if (set === 'tiers') for (let t = 1; t <= 5; t++) models.push(buildPlayerShip({ tier: t, seed: 1 }));
  else if (set === 'enemies') for (const k of ['drone', 'fighter', 'gunship', 'cruiser']) models.push(buildEnemyShip(k, 1));
  else if (set === 'drones') for (let i = 0; i < 9; i++) models.push(buildEnemyShip('drone', i));
  else { for (const k of ['drone', 'fighter', 'gunship']) models.push(buildEnemyShip(k, 1)); models.push(buildPlayerShip({ tier: 3, seed: 1 })); }
  const gap = +(p.gap || 1.25);
  let total = 0; for (const m of models) total += m.length * gap;
  let x = -total / 2;
  const pos = models.map((m) => { const q = new THREE.Vector3(x + m.length * gap / 2, 0, 0); x += m.length * gap; return q; });
  models.forEach((m, i) => { engine.scene.add(m.group); m.setThrottle(+(p.thr ?? 0.5)); m.throttle = m.tThrottle; m.setShield(+(p.shield || 0)); if (p.gear) { m.setGear(+p.gear); m.gear = +p.gear; } });
  stage.rig.len = total * 0.9; if (p.dist == null) stage.state.dist = +(p.dmul || 1.1);
  engine.addSystem({ order: 30, update(dt) { for (const m of models) m.update(dt, engine); }, sync(e) { models.forEach((m, i) => { const q = pos[i].clone(); e.rel(q, m.group.position); m.group.rotation.y = 0; }); } });
  let tri = 0; for (const m of models) m.group.traverse((o) => { if (o.isMesh && o.geometry) { const g = o.geometry; tri += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } });
  console.log('lineup tris', Math.round(tri), models.map((m) => m.kit.kind || ('T' + m.tier)).join(','));
  window.__models = models;
});

// WP-E beauty-shot scene. Params: tier=1..5 | enemy=drone|fighter|gunship|cruiser, view=three|hero|low|side|front|top|rear|chase|close|engine|cockpit|under,
// az, el, dist, fov, sun=front|back|side|top|rim, thr, boost=1, gear, shield, hit=1, dmg, lights=0, rcs=1, orbit
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { buildPlayerShip, buildEnemyShip } from './index.js';
import { setupStage, trackModel } from './e_common.js';

boot(async (engine, p) => {
  const stage = setupStage(engine, p);
  const t0 = performance.now();
  const m = p.enemy ? buildEnemyShip(p.enemy, +(p.seed || 1)) : buildPlayerShip({ tier: +(p.tier || 1), seed: +(p.seed || 1) });
  const t1 = performance.now();
  console.log('BUILD ms (textures+kit+model, first ship)', Math.round(t1 - t0));
  trackModel(engine, m, stage, new THREE.Vector3(), p);
  m.setThrottle(+(p.thr ?? 0.55)); m.setBoost(p.boost === '1'); m.setGear(+(p.gear || 0)); m.gear = +(p.gear || 0);
  m.setShield(+(p.shield || 0)); m.setDamage(+(p.dmg || 0)); if (p.dying) m.setDying(+p.dying); m.setLights(p.lights !== '0');
  m.throttle = m.tThrottle; m.boost = m.tBoost ? 1 : 0;
  if (p.rcs === '1') m.setManeuver(1.6, -1.2, 1.0, 0.0, 0, 0);
  if (p.hit === '1') {
    engine.addSystem({ order: 31, update() { if (engine.frame === 6) m.hitShield(new THREE.Vector3(0.55, 0.3, -0.7), 1.2); if (engine.frame === 12) m.hitShield(new THREE.Vector3(-0.7, 0.2, 0.3), 0.8); } });
  }
  { let tri = 0, draws = 0, trisAll = 0; m.group.traverse((o) => { if (o.isMesh && o.geometry) { const g = o.geometry; const t = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? 1 : 1); const inst = o.isInstancedMesh ? o.count : 1; trisAll += t * (o.isInstancedMesh ? o.count : 1); if (o.visible) { tri += t * inst; draws++; } } });
    console.log('TRIS visible', Math.round(tri), 'draws', draws, 'trisAllMeshes', Math.round(trisAll), 'inst', m.greebleMesh ? m.greebleMesh.count : 0); }
  if (p.view === 'eye') { engine.fov = +(p.fov || 75); engine.addSystem({ order: 41, update() { engine.camPos.copy(m.cockpitEye); engine.camQuat.identity(); } }); }
  if (p.view === 'chaseoff') {
    engine.fov = +(p.fov || 62);
    const mm = new THREE.Matrix4(), tg = new THREE.Vector3(0, 0.4 * m.length / 26, -m.length * 0.22), up = new THREE.Vector3(0, 1, 0);
    const cdm = +(p.cd || 1); engine.addSystem({ order: 41, update() { engine.camPos.copy(m.chaseOffset).multiplyScalar(cdm); mm.lookAt(engine.camPos, tg, up); engine.camQuat.setFromRotationMatrix(mm); } });
  }
  window.__model = m;
  console.log('ship', m.tier, 'len', m.length.toFixed(1), 'radius', m.radius.toFixed(1));
});

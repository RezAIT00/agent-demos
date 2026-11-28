// WP-G dev scene: stage-managed combat arena for close-up checks.  Params:
//   shot=duel|boom|cap|swarm|missile  seed  ships=real|fallback  frames  cam=chase|side|front|orbit  freeze=1  kill=<frame>  exp
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installCombat, setEnemyBuilder } from './index.js';
import { addBackdrop, makeFakePlayer, addCamera } from './g_dev_kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

boot(async (engine, p) => {
  const seed = +(p.seed || 7), shot = p.shot || 'duel';
  if (p.ships === 'fallback') setEnemyBuilder(null);
  addBackdrop(engine, { seed, nebula: p.neb !== '0' });
  engine.post.exposure = +(p.exp || 0.9);
  const player = makeFakePlayer(engine);
  player.ship.vel.set(0, 0, -150); player.ship.speed = 150;
  const combat = installCombat(engine, { seed, director: false, enemyBubble: p.bubble !== '0' });
  const st = player.stats;
  const E = [];
  const add = (kind, x, y, z, diff = 0.6) => { const e = combat.spawnEnemy(kind, V(x, y, z), diff); E.push(e); return e; };
  if (shot === 'duel') { add('fighter', 30, 10, -260); add('fighter', -60, 20, -340); add('drone', 90, -15, -200); add('drone', -20, -30, -180); add('gunship', 160, 40, -520); }
  else if (shot === 'boom') { add('fighter', 20, 6, -120); add('fighter', -70, 15, -200); add('drone', 60, 25, -170); add('drone', -30, -20, -240); }
  else if (shot === 'hero') {
    add('fighter', 62, 14, -230); add('fighter', -48, 10, -190); add('drone', 12, -22, -300); add('drone', -85, 30, -340); add('drone', 100, -10, -280);
    add('drone', 40, 38, -380); add('gunship', 170, 55, -640, 0.7); add('cruiser', -520, 120, -1750, 0.8); add('fighter', -150, -30, -460);
  }
  else if (shot === 'cap') { add('cruiser', 120, 30, -900, 0.8); add('gunship', -60, 20, -420, 0.7); add('fighter', 30, -10, -250); add('fighter', -90, 20, -300); }
  else if (shot === 'swarm') { for (let i = 0; i < 14; i++) add('drone', (i % 5 - 2) * 28 + (i * 7) % 13, ((i * 5) % 7 - 3) * 18, -300 - i * 22); }
  else if (shot === 'horde') {
    const kinds = ['drone', 'drone', 'fighter', 'drone', 'fighter', 'gunship'];
    for (let i = 0; i < (+p.n || 60); i++) { const k = kinds[i % kinds.length], a = i * 2.399, r = 250 + (i % 7) * 60 + (i % 3) * 80; add(k, Math.cos(a) * r, Math.sin(a * 1.7) * r * 0.5, -Math.abs(Math.sin(a)) * r - 150, 0.6); }
  }
  else if (shot === 'missile') { add('gunship', 40, 20, -700, 0.7); add('fighter', -80, 10, -450); }
  if (p.freeze === '1') for (const e of E) { e.accel = 0; e.turnRate = 0; e.vel.set(0, 0, 0); }
  // scripted player: hold course, steady fire at the nearest hostile with perfect aim
  const killAt = p.kill != null ? +p.kill : -1;
  let n = 0;
  engine.addSystem({ order: 20, update(dt) {
    if (!(dt > 0)) return; n++;
    const sh = player.ship; sh.pos.addScaledVector(sh.vel, dt);
    st.energy = st.energyMax; st.shield = Math.max(st.shield, 40); st.hull = st.hullMax;
    const tgt = combat.nearestHostile(sh.pos, 5000);
    if (tgt) {
      const d = tgt.pos.clone().sub(sh.pos).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(0, 0, 0), d, V(0, 1, 0)));
      sh.quat.slerp(q, Math.min(1, 6 * dt));
      if (p.fire !== '0' && n > 8 && n % 2 === 0) combat.fire('player', 'primary');
      if (shot === 'missile' && n === 20) combat.fire('player', 'secondary');
      if (shot === 'missile' && n === 36) combat.fire('player', 'secondary');
    }
    if (p.die && n === +p.die) player.damage(1e6);
    if (n === killAt && E[0]) combat.damage(E[0], 1e6, { source: 'player', byPlayer: true, point: E[0].pos });
  } });
  addCamera(engine, { mode: p.cam || 'chase' });
  const prof = { update: 0, sync: 0, n: 0 };
  if (p.prof === '1') {
    const u = combat.update.bind(combat), s = combat.sync.bind(combat);
    combat.update = (dt, e) => { const t = performance.now(); u(dt, e); prof.update += performance.now() - t; prof.n++; };
    combat.sync = (e) => { const t = performance.now(); s(e); prof.sync += performance.now() - t; };
  }
  const ev = { kills: 0, byKind: {}, loot: {}, playerHits: 0, beams: 0, spawned: {} };
  engine.on('enemy:destroyed', (e) => { ev.kills++; ev.byKind[e.entity.kind] = (ev.byKind[e.entity.kind] || 0) + 1; });
  engine.on('enemy:spawned', (e) => { ev.spawned[e.entity.kind] = (ev.spawned[e.entity.kind] || 0) + 1; });
  engine.on('loot', (l) => { ev.loot[l.kind] = (ev.loot[l.kind] || 0) + l.amount; });
  engine.on('player:hit', () => ev.playerHits++);
  engine.on('combat:beam', () => { ev.beams++; ev.beamAt = +engine.time.toFixed(3); });
  window.__ev = ev;
  window.__check = () => ({ t: +engine.time.toFixed(1), en: combat.enemies.length, live: combat.live.length, missilesLive: combat.live.filter((q) => q.kind === 2).length, heavyLive: combat.live.filter((q) => q.kind === 1).length, beams: combat.beams.length, ammo: combat.ammo.missiles, hull: +player.stats.hull.toFixed(0), shield: +player.stats.shield.toFixed(0), ev, enemies: combat.enemies.map((e) => [e.kind, Math.round(e.hp), Math.round(e.shield), Math.round(e.pos.distanceTo(player.ship.pos))]) });
  window.__g = { engine, combat, player, E, prof };
});

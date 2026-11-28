// WP-G dev scene: scripted dogfight (fake player + ace pilot) against a wave. Params: seed, kinds=fighter,drone,.. count, diff, cam=chase|side|front|orbit|far, exp, frames, speed
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installCombat } from './index.js';
import { addBackdrop, makeFakePlayer, addPilot, addCamera } from './g_dev_kit.js';

boot(async (engine, p) => {
  const seed = +(p.seed || 7);
  addBackdrop(engine, { seed });
  engine.post.exposure = +(p.exp || 0.9);
  const player = makeFakePlayer(engine);
  const combat = installCombat(engine, { seed, director: false });
  const kinds = (p.kinds || 'fighter,drone,drone,fighter').split(',');
  combat.spawnWave({ center: new THREE.Vector3(0, 30, -(+p.dist || 900)), count: +(p.count || 8), kinds, difficulty: +(p.diff || 0.5) });
  const ev = { kills: 0, byKind: {}, loot: {}, playerHits: 0, dead: 0, waves: 0, missiles: 0, beams: 0 };
  engine.on('enemy:destroyed', (e) => { ev.kills++; ev.byKind[e.entity.kind] = (ev.byKind[e.entity.kind] || 0) + 1; });
  engine.on('loot', (l) => { ev.loot[l.kind] = (ev.loot[l.kind] || 0) + l.amount; });
  engine.on('player:hit', () => ev.playerHits++);
  engine.on('player:destroyed', () => ev.dead++);
  engine.on('combat:wave', () => ev.waves++);
  engine.on('combat:beam', () => ev.beams++);
  if (p.dir === '1') { combat.director.enabled = true; combat.director.force = true; combat.director.dangerOverride = +(p.danger || 0.5); combat.director.timer = 2; }
  addPilot(engine, { seed, speed: +(p.speed || 230) });
  window.__ev = ev;
  window.__check = () => {
    const bad = combat.enemies.filter((e) => !isFinite(e.pos.x + e.pos.y + e.pos.z + e.vel.x + e.quat.w)).length;
    return { bad, en: combat.enemies.length, live: combat.live.length, pick: combat.pickups.length, fxp: combat.fx.np, deb: combat.fx.nd, t: +engine.time.toFixed(1), hull: +player.stats.hull.toFixed(0), shield: +player.stats.shield.toFixed(0), ammo: combat.ammo.missiles, ev, collected: combat.stats.collected, shots: combat.stats.shots, hits: combat.stats.hits };
  };
  addCamera(engine, { mode: p.cam || 'chase' });
  window.__g = { engine, combat, player };
});

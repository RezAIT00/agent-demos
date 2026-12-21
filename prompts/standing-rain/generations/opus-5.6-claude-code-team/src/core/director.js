import * as THREE from 'three';
import { makeFilm } from './film.js';
// Runs the mission for a player, the living title screen, and (in film.js) the scripted performance for the video.
export function create(ctx) {
  const { L, events: E } = ctx, I = ctx.input, D = { energy: 1, state: 'idle', stage: 0 }, V = (...a) => new THREE.Vector3(...a);
  const film = D.film = makeFilm(ctx); let t = 0, stageT = 0, hurtT = 9, bossT = 0, slams = 0, queue = [], check = L.start, sealed = false;
  const later = (d, f) => queue.push({ at: t + d, f }), alive = () => ctx.enemies.list.filter(e => e.alive).length, spawn = (type, p) => ctx.enemies.spawn(type, p, {});
  E.on('playerHurt', () => hurtT = 0); E.on('enemyKilled', () => { D.energy = Math.min(1, D.energy + .16); }); E.on('stillOff', () => { if (D.state === 'play') ctx.shake(.35); });
  const R = L.rails, stages = [
    { z: 60, msg: 'Get to the drill floor. The stairs are ahead.', go() { later(3.5, () => { spawn('gull', [-26, 9, 14]); spawn('gull', [24, 11, 10]); }); later(13, () => { for (const i of [0, 1, 3]) spawn('crawler', R[i]); ctx.world.lightning?.(1.2); }); later(22, () => { spawn('crawler', R[2]); spawn('crawler', R[0]); spawn('gull', [0, 14, 0]); }); } },
    { z: 17, msg: 'Something heavy is on the drill floor.', cp: [9, 4.05, 14.5], go() { ctx.world.lightning?.(1.4); later(.6, () => spawn('diver', [-2, 4, -10])); later(8, () => { spawn('crawler', R[4]); spawn('crawler', R[5]); }); later(18, () => { spawn('diver', [10, 4, -11]); spawn('gull', [-20, 14, -8]); }); later(27, () => { spawn('crawler', R[6]); spawn('crawler', R[7]); }); } },
    { z: -15, msg: 'Cross the bridge. Stop the storm if the sea comes for you.', cp: [0, 4.05, -13], go() { later(1.2, () => ctx.world.rogueWave?.()); later(2, () => { spawn('gull', [-16, 9, -34]); spawn('gull', [16, 11, -30]); }); later(6, () => spawn('crawler', R[9])); later(11, () => ctx.world.rogueWave?.()); } },
    { z: -39, msg: 'Shoot out its three furnace hearts.', cp: [0, 6.05, -40], go() { for (const w of ctx.colossus.weakPoints) w.max = 620; ctx.colossus.maxHp = 1860; ctx.colossus.setPhase('rise'); bossT = 0; slams = 0; later(11, () => { spawn('gull', [-24, 16, -70]); spawn('gull', [24, 16, -70]); }); } }
  ];
  const enter = i => { D.stage = i; stageT = 0; const s = stages[i]; if (s.cp) check = { p: s.cp, yaw: 0, pitch: 0 }; ctx.hud.message(s.msg, 7); s.go(); };
  D.start = (from = 0) => { queue = []; t = 0; ctx.enemies.clear(); ctx.colossus.setPhase('hidden'); ctx.camOverride = null; ctx.player.control = 'user'; const s = from ? { p: stages[from].cp, yaw: 0, pitch: 0 } : L.start; check = s; ctx.player.setPose(s.p, s.yaw, s.pitch); ctx.player.hp = 100; if (ctx.weapons.magSize) { ctx.weapons.mag = ctx.weapons.magSize; ctx.weapons.reserve = 240; } D.energy = 1; D.state = 'play'; ctx.hud.screen(null); enter(from); };
  D.lose = () => { if (D.state !== 'play') return; D.state = 'dead'; I.still = false; ctx.hud.screen('dead'); document.exitPointerLock?.(); };
  let retry = 0; const resume = () => { ctx.paused = false; ctx.audio.suspend(false); ctx.hud.screen(null); };
  // Browsers refuse a new pointer lock for about a second after Esc, so ask once more, but only if no lock came through in the meantime.
  ctx.hud.onButton = id => { ctx.audio.start(); const lock = () => ctx.canvas.requestPointerLock?.()?.catch?.(() => {}); lock(); clearTimeout(retry); retry = setTimeout(() => { if (!I.locked) lock(); }, 1400); if (id === 'pause') resume(); else if (id === 'dead') D.start(D.stage); else D.start(0); };
  E.on('lock', ({ on }) => { clearTimeout(retry); if (on && ctx.paused) resume(); if (!on && D.state === 'play') { ctx.paused = true; ctx.audio.suspend(true); ctx.hud.screen('pause'); } });
  E.on('colossusHeart', d => { if (d.dead && ctx.colossus.weakPoints.every(w => !w.alive)) { if (ctx.colossus.phase !== 'fall') ctx.colossus.setPhase('fall'); if (D.state === 'play') { D.state = 'won'; ctx.enemies.clear(); setEnd = 13; } } }); let setEnd = 0;
  E.on('colossusSlam', d => { if (D.state !== 'play') return; const p = ctx.player.pos, q = Math.hypot(p.x - d.pos.x, p.z - d.pos.z); if (q < 9) ctx.player.damage(55 * (1 - q / 14), d.pos); });
  if (!ctx.params.has('dev') && !ctx.params.has('render')) { ctx.hud.screen('title'); D.state = 'title'; ctx.player.control = 'script'; }
  D.update = (dt, realDt) => {
    if (film.active) return film.update(dt, realDt); const P = ctx.player;
    if (D.state === 'title') { t += realDt; const a = Math.sin(t * .06) * .22; ctx.camOverride = [23 + Math.sin(t * .1) * 1.2, 7.4 + Math.sin(t * .23) * .25, 44, -6 + a * 20, 9, -8]; P.script = { move: [0, 0], yaw: 0, pitch: 0 }; ctx.audio.intensity = .2; return; }
    if (D.state === 'idle') return; t += dt; stageT += dt; hurtT += realDt; for (const q of queue.filter(q => q.at <= t)) { queue.splice(queue.indexOf(q), 1); q.f(); }
    const wet = ctx.fx?.S?.uRainAmt; if (wet) wet.value += ((D.state === 'won' && (ctx.colossus.phase !== 'fall' || ctx.colossus.pt > 7) ? .14 : 1) - wet.value) * Math.min(1, realDt * (D.state === 'won' ? .5 : 4));
    if (setEnd > 0 && (setEnd -= realDt) <= 0) { ctx.hud.screen('end'); document.exitPointerLock?.(); }
    if (D.state !== 'play') { ctx.audio.intensity = .1; return; }
    const want = !!I.q && D.energy > (I.still ? 0 : .12); I.still = want; D.energy = Math.max(0, Math.min(1, D.energy + realDt * (want ? -.13 : .075)));
    if (hurtT > 5 && P.hp > 0) P.hp = Math.min(100, P.hp + realDt * 22); if (P.hp <= 0 || P.pos.y < -12) return D.lose();
    for (let i = D.stage + 1; i < stages.length; i++) if (P.pos.z < stages[i].z) { enter(i); break; }
    const boss = D.stage === 3; if (boss) { bossT += dt; const c = ctx.colossus; if (c.phase === 'idle' && bossT > 13 + slams * 7.5) { slams++; c.setPhase('slam'); } if (c.phase === 'idle' && slams > 0 && slams % 3 === 0 && !alive()) { spawn('crawler', R[12]); spawn('crawler', R[10]); } }
    const want2 = boss ? .95 : Math.min(.85, .3 + alive() * .16); ctx.audio.intensity += (want2 - ctx.audio.intensity) * Math.min(1, realDt * .8); ctx.audio.swell += ((ctx.colossus.phase === 'rise' ? .9 : boss ? .35 : 0) - ctx.audio.swell) * Math.min(1, realDt * .5);
  };
  return D;
}

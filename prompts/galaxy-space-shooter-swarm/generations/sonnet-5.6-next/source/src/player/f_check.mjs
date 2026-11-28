import * as THREE from 'three';
import { setup, row } from './f_sim.mjs';
const V = THREE.Vector3;
const fwd = (p) => new V(0, 0, -1).applyQuaternion(p.ship.quat), up = (p) => new V(0, 1, 0).applyQuaternion(p.ship.quat), right = (p) => new V(1, 0, 0).applyQuaternion(p.ship.quat);
// ---- signs in open space
{
  const t = setup({}); const { p, step, place } = t; place({ alt: 5e7, speed: 0 });
  const f0 = fwd(p), u0 = up(p), r0 = right(p);
  p.inject({ yaw: 1 }); step(30); const f1 = fwd(p);
  console.log('yaw +1 -> forward . oldRight =', f1.dot(r0).toFixed(3), '(want > 0: turns RIGHT)');
  p.inject({ yaw: 0 }); step(60);
  const f2 = fwd(p), u2 = up(p); p.inject({ pitch: 1 }); step(30); const f3 = fwd(p);
  console.log('pitch +1 -> forward . oldUp =', f3.dot(u2).toFixed(3), '(want > 0: nose UP)');
  p.inject({ pitch: 0 }); step(60); const r4 = right(p), u4 = up(p); p.inject({ rollR: 1 }); step(30);
  console.log('rollR -> right . oldUp =', right(p).dot(u4).toFixed(3), '(want < 0: right wing DOWN)');
}
// ---- atmo: coordinated turn + auto level
{
  const t = setup({}); const { p, step, place } = t; place({ alt: 2000, speed: 250 });
  p.inject({ yaw: 1 }); step(90);
  const phi = Math.asin(right(p).dot(p.ship.up)); console.log('atmo yaw +1 for 1.5s: bank phi(deg) =', (phi * 57.3).toFixed(1), '(want negative = banked right)');
  p.inject({ yaw: 0 }); step(240); console.log('after release 4s: bank(deg) =', (Math.asin(right(p).dot(p.ship.up)) * 57.3).toFixed(2), '(want ~0: auto-level)', ' alt', p.ship.altitude.toFixed(0));
}
// ---- determinism: identical runs -> identical state
{
  const run = () => { const t = setup({}); const { p, step, place, stub } = t; place({ alt: 150000, speed: 0 }); p.autopilot.orbit(stub.body, 150000, 0.0016); step(200); p.autopilot.land(stub.body, 0.45, 0.75); step(60 * 40); return p.ship.pos.toArray().concat(p.ship.vel.toArray(), p.ship.quat.toArray(), [p.stats.hull]); };
  const a = run(), b = run(); let same = true; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) same = false;
  console.log('determinism (2 identical descents):', same ? 'BIT-IDENTICAL' : 'DIFFERENT', a.slice(0, 3).map((x) => x.toExponential(6)).join(','));
}
// ---- damage / death / respawn
{
  const t = setup({}); const { p, step, place, eng } = t; place({ alt: 5e7, speed: 100 });
  p.damage(60); console.log('after 60 dmg: shield', p.stats.shield.toFixed(1), 'hull', p.stats.hull.toFixed(1), 'mode', p.ship.mode);
  p.damage(200); step(5); console.log('after +200 dmg: hull', p.stats.hull, 'mode', p.ship.mode, 'events', JSON.stringify(eng.events.filter(e => e[1] === 'player:destroyed' || e[1] === 'player:hit').map(e => e[1])));
  p.respawn(); step(5); console.log('respawn: hull', p.stats.hull, 'mode', p.ship.mode);
}
// ---- goTo / hover
{
  const t = setup({}); const { p, step, place } = t; place({ alt: 5e7, speed: 0 });
  const target = p.ship.pos.clone().add(new V(3000, 500, -8000));
  p.autopilot.goTo(target, { speed: 400 }); for (let i = 0; i < 40; i++) { step(60); if (p.autopilot.info.done) break; }
  console.log('goTo: done', p.autopilot.info.done, 'dist', p.autopilot.info.dist.toFixed(2), 'after', p.engine.time.toFixed(1), 's, speed', p.ship.speed.toFixed(2));
  p.autopilot.release(); console.log('release -> throttle', p.ship.throttle.toFixed(2), 'guide.active', p.guide.active);
}

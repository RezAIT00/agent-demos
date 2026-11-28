// WP-F regression: boosted LOW flight over rough terrain must not kill a player who just holds the stick (assist on), and teleport() must revive a dead ship.
//   node src/player/f_check5.mjs [agl=80] [legs=4]
import * as THREE from 'three';
import { setup } from './f_sim.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const N = (k, d) => (args[k] !== undefined ? +args[k] : d);
const V = THREE.Vector3, R = 3.39e6;
let dead = 0, worst = 100;
for (let leg = 0; leg < N('legs', 4); leg++) {
  const t = setup({ radius: R }); const { p, step, place, stub } = t;
  const lat = 0.2 + leg * 0.05, lon = 0.3 + leg * 0.11;
  place({ alt: N('agl', 80), speed: 0, lat, lon, hdg: 0.5 + leg * 1.1 });
  p.inject({ thrustFwd: 1, boost: 1 });
  let minAgl = 1e9, f = 0, impacts = 0, lastHull = p.stats.hull + p.stats.shield;
  for (f = 0; f < 60 * 60; f++) {
    step(1);
    if (f > 180) minAgl = Math.min(minAgl, p.ship.groundAlt);
    if (p.ship.mode === 'dead') break;
  }
  const hp = p.stats.hull;
  if (p.ship.mode === 'dead') dead++;
  worst = Math.min(worst, hp);
  console.log(`leg ${leg}: ${p.ship.mode === 'dead' ? 'DEAD at ' + (f / 60).toFixed(1) + ' s' : 'alive'} hull ${hp.toFixed(0)} shield ${p.stats.shield.toFixed(0)} speed ${p.ship.speed.toFixed(0)} min AGL ${minAgl.toFixed(0)} m`);
}
console.log(`boosted low flight: ${dead} of ${N('legs', 4)} legs ended dead (want 0); worst hull ${worst.toFixed(0)}`);
// the assist must not fight deliberate low flying: with the nose held down (pitch -1) the pull-up is only ~20 % of the neutral-stick one; assist OFF -> none
{
  const t = setup({ radius: R }); const { p, step, place } = t;
  place({ alt: 30, speed: 600, lat: 0.3, lon: 0.4, hdg: 0.7 });
  step(2);
  const run = (pitch, assist) => { p.ship.assist = assist; p.ctl.pitch = pitch; p.ctl.lift = 0; let a = 0; for (let i = 0; i < 120; i++) { p._groundAvoid(1 / 60); a = p._avoidA; } return a; };
  const a0 = run(0, true), a1 = run(-1, true), a2 = run(0, false);
  console.log(`assist pull-up at 30 m AGL / 600 m/s: neutral stick ${a0.toFixed(0)} m/s^2, nose held down ${a1.toFixed(0)} m/s^2 (ratio ${(a1 / Math.max(a0, 1e-9)).toFixed(2)}, want ~0.2), assist off ${a2.toFixed(0)} (want 0)`);
}
// teleport revives
{
  const t = setup({}); const { p, place } = t;
  place({ alt: 1000, speed: 0 });
  p.damage(1e6); const was = p.ship.mode;
  p.teleport(p.ship.pos.clone(), p.ship.quat.clone(), new V());
  console.log(`teleport after death: mode ${was} -> ${p.ship.mode}, hull ${p.stats.hull}/${p.stats.hullMax}, shield ${p.stats.shield}/${p.stats.shieldMax}`);
}

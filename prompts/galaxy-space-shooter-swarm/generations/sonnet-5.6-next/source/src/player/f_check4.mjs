// WP-F2 regression: cinematic landing profile (approach -> gear <= ~100 m -> flare -> hover-settle -> soft touchdown), headless on the stub planet.
//   node src/player/f_check4.mjs [from=1000] [agl=70] [speed=80]
import * as THREE from 'three';
import { setup } from './f_sim.mjs';
import { latLonDir } from './autopilot.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const N = (k, d) => (args[k] !== undefined ? +args[k] : d);
const V = THREE.Vector3, R = 3.39e6;
const t = setup({ radius: R }); const { p, step, place, stub } = t;
const from = N('from', 1000), agl = N('agl', 70), speed = N('speed', 80);
const pl = place({ alt: agl, speed: 0, lat: 0.2, lon: 0.3, hdg: 0.7 });
const north = new V(0, 1, 0).addScaledVector(pl.dirU, -pl.dirU.y).normalize(), fwd = north.clone().applyAxisAngle(pl.dirU, 0.7);
const tgt = pl.dirU.clone().multiplyScalar(Math.cos(from / R)).addScaledVector(fwd, Math.sin(from / R)).normalize();
p.ship.vel.copy(fwd).multiplyScalar(speed);
p.autopilot.land(stub.body, Math.asin(tgt.y), Math.atan2(tgt.x, tgt.z), {});
const rows = []; let touch = null, lastMode = '';
for (let f = 0; f < 60 * 120; f++) {
  step(1);
  const s = p.ship, hc = Math.max(s.groundAlt - p._bottom(), 0);
  if (f % 30 === 0 && s.mode !== 'landed') rows.push(`t=${(f / 60).toFixed(1).padStart(5)} hc=${hc.toFixed(1).padStart(6)} v=${s.speed.toFixed(1).padStart(6)} vs=${s.vertSpeed.toFixed(2).padStart(6)} gear=${s.gear.toFixed(2)} thrust=${(s.thrust || 0).toFixed(2)} phase=${p.autopilot.info.phase}`);
  if (s.mode === 'landed' && !touch) { touch = { t: f / 60, impact: p.impact }; for (let i = 0; i < 90; i++) step(1); break; }
}
console.log(rows.filter((_, i) => i % 1 === 0).join('\n'));
console.log('touchdown:', touch ? `t=${touch.t.toFixed(1)} s, impact ${touch.impact.toFixed(2)} m/s, mode ${p.ship.mode}, hull ${p.stats.hull}` : 'NO TOUCHDOWN', '| events done:', p.autopilot.info.done);

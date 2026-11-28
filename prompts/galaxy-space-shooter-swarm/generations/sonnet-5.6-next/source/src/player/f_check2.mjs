// F-1 / F-2 regression: autopilot descendTo from any altitude + manual cruise dive into the atmosphere (real planet scale R=3.67e6, atmosphere 80 km)
import * as THREE from 'three';
import { setup, row } from './f_sim.mjs';
import { latLonDir } from './autopilot.js';
const R = 3.67e6;
const mk = (opts = {}) => setup({ radius: R, ...opts });
// --- F-1: descendTo from ANY altitude (target directly below, 500 km ahead, 3000 km ahead), no speed cap
for (const alt of [7.4e6, 2e6, 4e5, 1e5, 3e4]) for (const ahead of (alt > 2e5 ? [0, 5e5, 3e6] : [0, 5e5])) {
  const t = mk(); const { p, step, place, stub } = t;
  const pl = place({ alt, speed: 0, lat: 0.1, lon: 0.1 });
  // target `ahead` metres along the heading on the surface
  const ang = ahead / R, north = new THREE.Vector3(0, 1, 0).addScaledVector(pl.dirU, -pl.dirU.y).normalize(), fwd = north.clone().applyAxisAngle(pl.dirU, 0.7);
  const dT = pl.dirU.clone().multiplyScalar(Math.cos(ang)).addScaledVector(fwd, Math.sin(ang)).normalize();
  const lat = Math.asin(dT.y), lon = Math.atan2(dT.x, dT.z);
  p.autopilot.descendTo(stub.body, lat, lon, 100, {});
  let hit = -1, vmax = 0, dead = false;
  for (let f = 0; f < 6000; f += 10) { step(10); vmax = Math.max(vmax, p.ship.speed); if (hit < 0 && p.ship.groundAlt < 260) hit = f + 10; if (p.ship.mode === 'dead') dead = true; if (p.autopilot.info.done) break; }
  console.log(`F-1 alt=${alt.toExponential(1)} ahead=${(ahead / 1e3).toFixed(0)}km: reached <260 m at frame ${hit}${hit > 0 && hit <= 3000 ? ' OK' : ' SLOW/FAIL'}, done=${p.autopilot.info.done}, peak ${(vmax / 1e3).toFixed(0)} km/s, dead=${dead}, final alt ${p.ship.groundAlt.toFixed(0)}`);
}
// --- F-2: manual cruise dive
{
  const t = mk(); const { p, step, place, stub } = t;
  place({ alt: 4e8, speed: 0, lat: 0.1, lon: 0.1 });
  const toC = stub.body.centerUniv.clone().sub(p.ship.pos).normalize();
  p.ship.quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), toC, new THREE.Vector3(0, 1, 0)));
  p.cruiseWanted = true; let prev = 'cruise', maxAlt = 0, minAlt = 1e18, modes = [];
  for (let f = 0; f < 60 * 120; f += 6) { step(6); const a = p.ship.altitude; if (p.ship.mode !== prev) { modes.push(`${p.ship.mode}@${(f / 60).toFixed(1)}s alt=${a.toFixed(0)} v=${p.ship.speed.toFixed(0)}`); prev = p.ship.mode; } if (p.ship.mode === 'atmo') { maxAlt = Math.max(maxAlt, a); } if (p.ship.mode === 'dead') break; if (f % 60 === 0 && p.ship.mode === 'atmo' && a < 120000) console.log(row(p)); if (p.ship.mode === 'landed') break; }
  console.log('F-2 mode changes:', modes.join(' | '), '| max alt while atmo', maxAlt.toFixed(0), '| hull', p.stats.hull.toFixed(0));
}

// WP-F2 regression: followLine terrain following (never clips, climbs early, smooth) and flyAlong, headless on the stub planet.
//   node src/player/f_check3.mjs [agl=100] [speed=160] [len=40000] [scurve=0]
import * as THREE from 'three';
import { setup } from './f_sim.mjs';
import { latLonDir } from './autopilot.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const N = (k, d) => (args[k] !== undefined ? +args[k] : d);
const V = THREE.Vector3;
const cases = args.agl ? [[N('agl', 100), N('speed', 160)]] : [[30, 100], [100, 160], [300, 220]];
for (const [agl, speed] of cases) {
  const R = 3.39e6;
  const t = setup({ radius: R }); const { p, step, place, stub } = t;
  const lat0 = 0.2, lon0 = 0.3, len = N('len', 40000), ang = len / R;
  const pl = place({ alt: agl + 60, speed: 0, lat: lat0, lon: lon0, hdg: 0.7 });
  const north = new V(0, 1, 0).addScaledVector(pl.dirU, -pl.dirU.y).normalize(), fwd = north.clone().applyAxisAngle(pl.dirU, 0.7);
  const d1 = pl.dirU.clone().multiplyScalar(Math.cos(ang)).addScaledVector(fwd, Math.sin(ang)).normalize();
  const lat1 = Math.asin(d1.y), lon1 = Math.atan2(d1.x, d1.z);
  const path = p.autopilot.followLine(stub.body, { lat0, lon0, lat1, lon1 }, { agl, speed, scurve: N('scurve', 0) === 1, end: 'hover' });
  let minAgl = 1e9, maxAgl = 0, maxBank = 0, maxVz = 0, f = 0, done = false, minRel = 1e9, hull0 = p.stats.hull, gaps = 0, prevAlt = null, maxD2 = 0, prevVs = 0;
  const upv = new V(), rgt = new V();
  const maxF = Math.ceil((len / Math.max(speed * 0.6, 60) + 40) * 60);
  for (f = 0; f < maxF; f++) {
    step(1);
    const s = p.ship; const g = s.groundAlt;
    if (f > 120) { minAgl = Math.min(minAgl, g); maxAgl = Math.max(maxAgl, g); }
    rgt.set(1, 0, 0).applyQuaternion(s.quat); const phi = Math.asin(Math.max(-1, Math.min(1, rgt.dot(s.up))));
    maxBank = Math.max(maxBank, Math.abs(phi)); maxVz = Math.max(maxVz, Math.abs(s.vertSpeed));
    const dvs = s.vertSpeed - prevVs; maxD2 = Math.max(maxD2, Math.abs(dvs) * 60); prevVs = s.vertSpeed;
    if (p.autopilot.info.done) { done = true; break; }
    if (s.mode === 'dead') break;
  }
  const s = p.ship;
  console.log(`followLine agl=${agl} speed=${speed} len=${(len / 1000).toFixed(0)}km${N('scurve', 0) === 1 ? ' S-curve' : ''}: done=${done} in ${(f / 60).toFixed(1)}s (path ${(path.total / 1000).toFixed(1)} km, ground ${path.ground.reduce((m, x) => (x === x ? Math.max(m, x) : m), -1e9).toFixed(0)} m peak sampled) | AGL min ${minAgl.toFixed(1)} max ${maxAgl.toFixed(0)} | hull ${p.stats.hull.toFixed(0)}/${hull0} mode ${s.mode} | max bank ${(maxBank * 57.3).toFixed(0)} deg, max |vs| ${maxVz.toFixed(0)} m/s, max vert accel ${maxD2.toFixed(0)} m/s^2`);
}

// ---- determinism: two identical followLine flights must be bit-identical; and per-frame CPU cost of the guidance
{
  const run = () => {
    const R = 3.39e6, t = setup({ radius: R }); const { p, step, place, stub } = t;
    const pl = place({ alt: 150, speed: 0, lat: 0.2, lon: 0.3, hdg: 0.7 });
    const north = new V(0, 1, 0).addScaledVector(pl.dirU, -pl.dirU.y).normalize(), fwd = north.clone().applyAxisAngle(pl.dirU, 0.7);
    const d1 = pl.dirU.clone().multiplyScalar(Math.cos(8000 / R)).addScaledVector(fwd, Math.sin(8000 / R)).normalize();
    p.autopilot.followLine(stub.body, { lat0: 0.2, lon0: 0.3, lat1: Math.asin(d1.y), lon1: Math.atan2(d1.x, d1.z) }, { agl: 50, speed: 200, scurve: true, end: 'continue' });
    const t0 = process.hrtime.bigint(); step(60 * 30); const ms = Number(process.hrtime.bigint() - t0) / 1e6 / (60 * 30);
    return { st: p.ship.pos.toArray().concat(p.ship.vel.toArray(), p.ship.quat.toArray()), ms };
  };
  const a = run(), b = run(); let same = true; for (let i = 0; i < a.st.length; i++) if (a.st[i] !== b.st[i]) same = false;
  console.log('followLine determinism (2 identical S-curve flights):', same ? 'BIT-IDENTICAL' : 'DIFFERENT', `| whole-sim cost ${a.ms.toFixed(3)} ms/frame (flight model + guidance + terrain noise, Node)`);
}

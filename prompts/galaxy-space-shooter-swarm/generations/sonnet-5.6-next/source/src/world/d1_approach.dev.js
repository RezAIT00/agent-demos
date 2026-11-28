// D1 dev scene / integration test: fly the camera in from 120 radii to 1500 m above Elysia and back out with the REAL factories, logging LOD state transitions,
// pending() convergence, part counts, API results (nearestBody/gravityAt/atmosphereAt/sunDirAt), re-entry cleanliness.  params: out=1 (also come back out), shot=<fraction 0..1 of the path to stop at>
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installSky } from '../sky/index.js';
import { installPlanets } from './planet/index.js';
import { installAtmosphere } from '../atmo/index.js';
import { installWorld } from './index.js';

const L = [];
const log = (s) => { L.push(s); console.log('[d1] ' + s); };

boot(async (engine, p) => {
  installSky(engine); installPlanets(engine); installAtmosphere(engine);
  const baseSystems = engine.systems.length, baseChildren = engine.scene.children.length;
  const world = installWorld(engine, { seed: 1337 });
  const home = world.pickHome();
  await world.enterSystem(home.systemId, { arrive: 'outer' });
  const sysAfterEnter = engine.systems.length;
  const body = world.bodies[1 + home.planetIndex], R = body.radius;
  log(`entered ${world.system.desc.name}; target ${body.desc.name} R=${(R / 1e6).toFixed(2)} Mm; systems ${baseSystems}->${sysAfterEnter}, scene children ${baseChildren}->${engine.scene.children.length}`);

  // path: along the direction from the planet toward (sun rotated 45 deg), from 120R to alt 1500 m
  const sun = world.sunDirAt(body.centerUniv, new THREE.Vector3());
  const dir = sun.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.8).add(new THREE.Vector3(0, 0.25, 0)).normalize();
  const up = dir.clone();
  const frames = +(p.pathFrames || 240), stopAt = p.shot != null ? +p.shot : 1;
  const pos = new THREE.Vector3(), tmp = new THREE.Vector3();
  const m = new THREE.Matrix4();
  let frame = 0, lastState = '', maxPending = 0, phase = 'in', outFrame = 0;
  const rHi = 120 * R, rLo = R + 1500;
  engine.addSystem({
    order: 5,
    update(dt) {
      let t = Math.min(frame / frames, 1);
      if (phase === 'out') t = Math.max(0, 1 - outFrame / frames);
      const e = Math.min(t, stopAt);
      const r = Math.exp(Math.log(rHi) * (1 - e) + Math.log(rLo) * e); // log-interp radius
      pos.copy(body.centerUniv).addScaledVector(dir, r);
      engine.camPos.copy(pos);
      // look at the planet centre until close, then toward the horizon
      tmp.copy(body.centerUniv);
      const horiz = new THREE.Vector3().crossVectors(up, new THREE.Vector3(0, 1, 0)).normalize();
      const look = tmp.clone().lerp(pos.clone().addScaledVector(horiz, 20000).addScaledVector(up, -1500), Math.min(1, Math.max(0, (e - 0.85) / 0.15)));
      m.lookAt(pos, look, up); engine.camQuat.setFromRotationMatrix(m);
      if (dt > 0) { if (phase === 'in') frame++; else outFrame++; } // settle steps (dt=0) don't advance the path
    },
  });
  const states = new Map();
  const watch = { order: 12, update() {
    const st = body.state + '|' + Object.keys(body.parts).join('+') + (body._fb ? '+fb' : '');
    if (st !== lastState) { log(`frame ${frame} dist ${(engine.camPos.distanceTo(body.centerUniv) / R).toFixed(1)}R alt ${(engine.camPos.distanceTo(body.centerUniv) - R).toExponential(2)}  ${st}`); lastState = st; }
    maxPending = Math.max(maxPending, engine.pending());
    states.set(body.state, (states.get(body.state) || 0) + 1);
  } };
  engine.addSystem(watch);

  // drive the whole path synchronously-ish (each step awaits pending so chunk jobs can finish like in capture)
  for (let i = 0; i < frames + 10; i++) await engine.stepAsync(1 / 60);

  // ---- API checks at the closest point (1500 m above the ground)
  const cp = engine.camPos;
  const nb = world.nearestBody(cp), g = world.gravityAt(cp, new THREE.Vector3()), at = world.atmosphereAt(cp), sd = world.sunDirAt(cp, new THREE.Vector3());
  log(`API @cam: nearest=${nb && nb.body.desc.name} dist=${nb && nb.dist.toExponential(3)} alt=${nb && nb.altitude.toFixed(1)}  g=${g.length().toFixed(2)} m/s2 (up dot ${g.clone().normalize().dot(cp.clone().sub(body.centerUniv).normalize()).toFixed(3)})  atm.density=${at.density.toFixed(3)} (${at.body && at.body.desc.name})  sunDir=${sd.toArray().map((v) => v.toFixed(2))}`);
  const far = new THREE.Vector3(4e10, 2e9, 1e10);
  const nb2 = world.nearestBody(far), g2 = world.gravityAt(far, new THREE.Vector3()), at2 = world.atmosphereAt(far);
  log(`API @deep space: nearest=${nb2.body.desc.name || nb2.body.id} g=${g2.length().toExponential(2)} atm=${at2.density}`);
  const sv = world.surfaceVelocityAt(cp, new THREE.Vector3()); log(`surfaceVelocityAt (timeScale ${world.timeScale}) = ${sv.length().toFixed(3)} m/s`);
  log(`maxPending ${maxPending}; engine.pending() now ${engine.pending()}; world.pending() ${world.pending()}; stats ${JSON.stringify(engine.stats())}`);
  log(`planet part pending=${body.parts.planet && body.parts.planet.pending ? body.parts.planet.pending() : 'n/a'}; heightAt/surfaceAt available: ${!!(body.parts.planet && body.parts.planet.heightAt)}/${!!(body.parts.planet && body.parts.planet.surfaceAt)}`);

  if (p.out) { phase = 'out'; for (let i = 0; i < frames + 5; i++) await engine.stepAsync(1 / 60); log(`after flying back out: state ${body.state}, parts ${Object.keys(body.parts).join('+')}, systems ${engine.systems.length}`); }

  // ---- timeScale > 0: kinematics move, velocities consistent
  world.timeScale = 5000; const c0 = body.centerUniv.clone(); world.update(1, engine); const c1 = body.centerUniv.clone();
  log(`timeScale 5000: planet moved ${c0.distanceTo(c1).toExponential(2)} m in 1 s; |vel|=${body.velUniv.length().toExponential(2)} m/s; expected |d|~|vel|=${(c0.distanceTo(c1)).toExponential(2)}; moon follows: ${world.bodies[1 + home.planetIndex + 1].centerUniv.distanceTo(body.centerUniv).toExponential(2)} m apart`);
  world.timeScale = 0; world._kin();

  // ---- re-entry: switch systems twice and check nothing leaks
  const before = engine.systems.length, childBefore = engine.scene.children.length;
  await world.enterSystem(7, { arrive: 'outer' }); await engine.stepAsync(1 / 60);
  await world.enterSystem(home.systemId, { arrive: 'outer' }); await engine.stepAsync(1 / 60);
  log(`re-entry: systems ${before} -> ${engine.systems.length}, scene children ${childBefore} -> ${engine.scene.children.length}`);
  window.__log = L;
});

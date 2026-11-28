// WP-F dev scene: stub planet + player. Query: alt (m above ground) lat lon (rad) speed (m/s) cam=chase|cockpit|orbit pre=<frames stepped without render>
// script=none|fly|descent|orbit|land|goto  log=<every N frames> heat=<force heat 0..1> rot=<planet rotation period s> tier=1..5
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installPlayer, latLonDir } from './index.js';
import { makeStub } from './dev-stub.js';
import { installDevInput } from './dev-input.js';

const Q = (v, d) => (v === undefined || v === '' ? d : +v);

boot(async (engine, q) => {
  const stub = makeStub(engine, { rot: Q(q.rot, 0), noAtmo: q.noatmo === '1' });
  installDevInput(engine);
  const player = installPlayer(engine, { tier: Q(q.tier, 1) });
  window.player = player; window.stub = stub; window.THREE = THREE; window.latLonDir = latLonDir;
  const body = stub.body, R = stub.R;
  const lat = Q(q.lat, 0.3), lon = Q(q.lon, 0.5), alt = Q(q.alt, 3000), speed = Q(q.speed, 0), hdg = Q(q.hdg, 0.7);
  const dirL = latLonDir(lat, lon, new THREE.Vector3());
  const dirU = dirL.clone().applyQuaternion(body.quat);
  const gnd = body.parts.planet.heightAt(dirL);
  const pos = body.centerUniv.clone().addScaledVector(dirU, R + Math.max(gnd, 0) + alt);
  // heading: tangent rotated by hdg about the up axis
  const north = new THREE.Vector3(0, 1, 0).addScaledVector(dirU, -dirU.y).normalize();
  const fwd = north.clone().applyAxisAngle(dirU, hdg);
  const m4 = new THREE.Matrix4().lookAt(new THREE.Vector3(), fwd, dirU);
  const quat = new THREE.Quaternion().setFromRotationMatrix(m4);
  player.teleport(pos, quat, fwd.clone().multiplyScalar(speed));
  player.ship.throttle = speed > 0 ? Math.min(1, speed / 420) : 0;
  if (q.cam) player.camera.setMode(q.cam);
  if (q.exp) engine.post.exposure = +q.exp;
  window.__log = [];
  const logEvery = Q(q.log, 0);
  let frame = 0;
  engine.addSystem({ order: 99, update(dt) { frame++; if (logEvery && frame % logEvery === 0) window.__log.push(player.snapshot()); } });

  const script = q.script || 'none';
  const dt = 1 / 60;
  const run = (secs) => { const n = Math.round(secs / dt); for (let i = 0; i < n; i++) engine.step(dt, false); };
  if (script === 'fly') {
    player.inject({ thrustFwd: 1 }); run(2.5); player.inject({ thrustFwd: 0, yaw: 0.6, pitch: 0.15 }); run(+(q.t || 3));
  } else if (script === 'orbit') {
    player.autopilot.orbit(body, alt, Q(q.rate, 0.0016)); run(Q(q.t, 6));
  } else if (script === 'goto') {
    player.autopilot.goTo(pos.clone().addScaledVector(fwd, 5000), { speed: 400 }); run(Q(q.t, 8));
  } else if (script === 'land0') {
    player.autopilot.land(body, Q(q.tlat, lat), Q(q.tlon, lon)); run(Q(q.t, 20));
  } else if (script === 'descent' || script === 'land') {
    player.autopilot.orbit(body, alt, Q(q.rate, 0.0016)); run(Q(q.orbitT, 4));
    const tl = Q(q.tlat, lat + 0.12), tn = Q(q.tlon, lon + 0.2);
    if (script === 'land') player.autopilot.land(body, tl, tn); else player.autopilot.descendTo(body, tl, tn, Q(q.talt, 150));
    run(Q(q.t, 30));
  }
  const pre = Q(q.pre, 0);
  if (pre) run(pre);
  if (q.heat) { player.forceHeat = +q.heat; run(1.5); }
});

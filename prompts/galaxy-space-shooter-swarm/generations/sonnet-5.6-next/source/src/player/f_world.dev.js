// WP-F dev scene on the REAL world stack (sky + planets + atmosphere + surface + D1 world) with the player on top.
// Query: seed, alt (m above ground at arrival / for placement), lat lon hdg speed (placement on the home planet; omit lat/lon to keep D1's arrival pose),
//        script=none|orbit|descent|land|low|fly   orbitAlt (m) t orbitT tlat tlon  cam=chase|cockpit|orbit  log=<frames>  heat=<force 0..1> exp
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installCore } from '../core/index.js';
import { installSky } from '../sky/index.js';
import { installPlanets } from '../world/planet/index.js';
import { installAtmosphere } from '../atmo/index.js';
import { installWorld } from '../world/index.js';
import { installPlayer, latLonDir } from './index.js';

const Q = (v, d) => (v === undefined || v === '' ? d : +v);

boot(async (engine, q) => {
  installCore(engine);
  installSky(engine); installPlanets(engine); installAtmosphere(engine);
  try { const m = await import('../world/surface/index.js'); (m.installSurface || m.install)(engine); } catch (e) { console.log('[f] surface unavailable: ' + String(e.message).split('\n')[0]); }
  const world = installWorld(engine, { seed: Q(q.seed, 1337) });
  const player = installPlayer(engine, { tier: Q(q.tier, 1) });
  window.player = player; window.world = world; window.THREE = THREE; window.latLonDir = latLonDir;
  const home = world.pickHome();
  await world.enterSystem(home.systemId, { arrive: 'planet:' + home.planetIndex, altitude: Q(q.alt, 3000) });
  const body = world.bodies.filter((b) => b.kind !== 'star')[home.planetIndex] || world.bodies[1];
  window.body = body;
  if (q.ts !== undefined) world.timeScale = +q.ts;   // D1 time scale: >0 makes planets orbit/spin (surface moves under the ship)
  for (let i = 0; i < 4; i++) await engine.stepAsync(1 / 60);
  if (q.exp) engine.post.exposure = +q.exp;
  if (q.cam) player.camera.setMode(q.cam);
  const dt = 1 / 60;
  window.__log = [];
  const logEvery = Q(q.log, 0);
  let frame = 0;
  engine.addSystem({ order: 99, update() { frame++; if (logEvery && frame % logEvery === 0) window.__log.push(player.snapshot()); } });
  const run = async (secs) => { const n = Math.round(secs / dt); for (let i = 0; i < n; i++) { engine.step(dt, false); if (i % 90 === 89) await engine.stepAsync(0); } };
  const heightAtDir = (dirL) => { const pl = body.parts && body.parts.planet; return pl && pl.heightAt ? pl.heightAt(dirL) : 0; };

  // sun-relative default location: `ang` radians from the sub-solar point (0.8 ~ 37 deg sun elevation) toward azimuth `az` -> always daylight
  const star = world.bodies.find((b) => b.kind === 'star');
  const sunL = star.centerUniv.clone().sub(body.centerUniv).normalize().applyQuaternion(body.quat.clone().invert());
  const ref1 = new THREE.Vector3().crossVectors(sunL, Math.abs(sunL.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
  const ref2 = new THREE.Vector3().crossVectors(sunL, ref1);
  const sunPoint = (ang, az) => { const d = sunL.clone().multiplyScalar(Math.cos(ang)).addScaledVector(ref1, Math.cos(az) * Math.sin(ang)).addScaledVector(ref2, Math.sin(az) * Math.sin(ang)); return { lat: Math.asin(d.y), lon: Math.atan2(d.x, d.z) }; };
  // nearest dry, reasonably flat land to a lat/lon (spiral search, ~15 km steps)
  const tmpOut = { normal: new THREE.Vector3(), up: new THREE.Vector3() };
  const findLand = (lat0, lon0) => {
    const pl = body.parts.planet, d0 = latLonDir(lat0, lon0, new THREE.Vector3());
    const t1 = new THREE.Vector3().crossVectors(d0, Math.abs(d0.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize(), t2 = new THREE.Vector3().crossVectors(d0, t1);
    for (let ring = 0; ring < 60; ring++) for (let a = 0; a < (ring ? 12 : 1); a++) {
      const ang = (a / 12) * Math.PI * 2, rad = (ring * 18000) / body.radius;
      const c = d0.clone().addScaledVector(t1, Math.cos(ang) * rad).addScaledVector(t2, Math.sin(ang) * rad).normalize();
      const h = pl.heightAt(c);
      const pos = c.clone().multiplyScalar(body.radius + h + 5).applyQuaternion(body.quat).add(body.centerUniv);
      const r = pl.surfaceAt(pos, tmpOut);
      if (!r.onWater && h > 40 && Math.acos(Math.min(1, tmpOut.normal.dot(tmpOut.up))) < 0.12) return { lat: Math.asin(c.y), lon: Math.atan2(c.x, c.z), ring };
    }
    return { lat: lat0, lon: lon0, ring: -1 };
  };
  const sp0 = sunPoint(Q(q.ang, 0.8), Q(q.az, 0.6));
  const sp = findLand(sp0.lat, sp0.lon);
  window.landSite = sp;
  window.sunPoint = sunPoint;
  if (q.lat === undefined && (q.place || ['fly', 'low', 'none'].includes(q.script || 'none')) && q.nplace === undefined) { q.lat = sp.lat; q.lon = sp.lon; }
  // optional explicit placement (lat/lon in radians)
  if (q.lat !== undefined) {
    const lat = Q(q.lat, 0), lon = Q(q.lon, 0), alt = Q(q.alt, 3000), hdg = Q(q.hdg, 0.7), speed = Q(q.speed, 0);
    const dirL = latLonDir(lat, lon, new THREE.Vector3()), dirU = dirL.clone().applyQuaternion(body.quat);
    const pos = body.centerUniv.clone().addScaledVector(dirU, body.radius + Math.max(heightAtDir(dirL), 0) + alt);
    const north = new THREE.Vector3(0, 1, 0).addScaledVector(dirU, -dirU.y).normalize();
    const fwd = north.clone().applyAxisAngle(dirU, hdg);
    player.teleport(pos, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), fwd, dirU)), fwd.clone().multiplyScalar(speed).add(body.velUniv));
    player.ship.throttle = Math.min(1, speed / 420);
    for (let i = 0; i < 4; i++) await engine.stepAsync(dt);
  }

  const script = q.script || 'none';
  if (q.prof) { // per-system CPU cost of the player's three systems (ms / frame)
    const acc = {}; window.__prof = acc;
    for (const s of engine.systems) if (s.name && s.name.startsWith('player.')) {
      const a = (acc[s.name] = { u: 0, s: 0 }), u = s.update, sy = s.sync;
      if (u) s.update = function (...x) { const t = performance.now(); const r = u.apply(this, x); a.u += performance.now() - t; return r; };
      if (sy) s.sync = function (...x) { const t = performance.now(); const r = sy.apply(this, x); a.s += performance.now() - t; return r; };
    }
  }
  const orbitAlt = Q(q.orbitAlt, body.radius * 0.07);
  const localPos = () => player.ship.pos.clone().sub(body.centerUniv).applyQuaternion(body.quat.clone().invert());
  if (script === 'idle' || script === 'hover') {
    if (script === 'hover') player.autopilot.hover();
    const p0 = localPos(), t0 = engine.time, snap0 = player.snapshot();
    await run(Q(q.t, 20));
    const p1 = localPos();
    window.__drift = { script, ts: world.timeScale, seconds: +(engine.time - t0).toFixed(1), driftM: +p1.distanceTo(p0).toFixed(3), start: snap0, end: player.snapshot(), bodySpeed: +body.velUniv.length().toFixed(0), surfaceSpeedEq: +(body.angVelUniv.length() * body.radius).toFixed(1) };
  } else if (script === 'warp') {
    const g = world.galaxy, here = world.system.desc;
    const ids = (g.near(here.posLy, 60) || []).filter((id) => id !== here.id), target = ids[0];
    const events = [];
    for (const n of ['warp:start', 'warp:arrived', 'warp:denied', 'system:entered']) engine.on(n, (e) => events.push([+engine.time.toFixed(2), n, e && e.systemId]));
    player.teleport(body.centerUniv.clone().addScaledVector(new THREE.Vector3(1, 0.3, 0).normalize(), body.radius * 6), player.ship.quat, body.velUniv);
    for (let i = 0; i < 20; i++) await engine.stepAsync(dt);
    engine.emit('warp:request', { systemId: target });
    const trace = [];
    for (let i = 0; i < Q(q.wf, 600); i++) { await engine.stepAsync(dt); if (i % 20 === 0) trace.push([+engine.time.toFixed(2), player.ship.mode, +engine.post.fx.warp.toFixed(2), +engine.post.fx.fade.toFixed(2), Math.round(player.ship.speed)].join(' ')); }
    window.__warp = { target, from: here.id, nowIn: world.system.desc.id, events, trace };
  } else if (script === 'fly') {
    player.inject({ thrustFwd: 1 }); await run(2.5); player.inject({ thrustFwd: 0, yaw: 0.6, pitch: 0.1 }); await run(Q(q.t, 3));
  } else if (script === 'orbit') {
    const dirU = new THREE.Vector3().copy(player.ship.pos).sub(body.centerUniv).normalize();
    player.teleport(body.centerUniv.clone().addScaledVector(dirU, body.radius + orbitAlt), player.ship.quat, body.velUniv);
    player.autopilot.orbit(body, orbitAlt, Q(q.rate, 0.0016)); await run(Q(q.t, 5));
  } else if (script === 'descent' || script === 'land') {
    const lat = Q(q.lat, sp.lat), lon = Q(q.lon, sp.lon);
    const dirL = latLonDir(lat, lon, new THREE.Vector3()), dirU = dirL.clone().applyQuaternion(body.quat);
    const hdg = Q(q.hdg, 0.7);
    const north = new THREE.Vector3(0, 1, 0).addScaledVector(dirU, -dirU.y).normalize();
    const fwd = north.clone().applyAxisAngle(dirU, hdg);
    player.teleport(body.centerUniv.clone().addScaledVector(dirU, body.radius + orbitAlt), new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), fwd, dirU)), body.velUniv.clone().addScaledVector(fwd, 3000));
    player.autopilot.orbit(body, orbitAlt, Q(q.rate, 0.0016)); await run(Q(q.orbitT, 3));
    const tgt = q.tlat !== undefined ? { lat: +q.tlat, lon: +q.tlon } : findLand(lat + Q(q.dlat, 0.03), lon + Q(q.dlon, 0.05)); const tl = tgt.lat, tn = tgt.lon;
    if (script === 'land') player.autopilot.land(body, tl, tn, { gamma: Q(q.gamma, 0.45) }); else player.autopilot.descendTo(body, tl, tn, Q(q.talt, 150), { gamma: Q(q.gamma, 0.45) });
    window.__target = [tl, tn];
    await run(Q(q.t, 30));
  }
  if (q.prof) await run(5);
  if (q.heat) { player.forceHeat = +q.heat; await run(1.5); }
});

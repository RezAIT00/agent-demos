// WP-F2 dev scene (REAL world stack): terrain-following flight (autopilot.followLine) with the cinematic camera library, and the cinematic landing.
// Query: agl speed len(m) bearing(rad, 0=east) scurve=1  pre=<s flown before the shot>  shot=<orbitShip|trackSide|lowAngleFlyby|heli|tailCam|noseCam|lookAtBody|pullBackReveal|blend>
//        shotT=<s the shot runs before the screenshot>  land=1 (fly the line then land at its end)  ang az (sun placement)  seed  log=1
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
  // surface (flora) module intentionally NOT bundled here while WP-B2's landmarks are mid-edit; add it back with:
  //   try { const m = await import('../world/surface/index.js'); (m.installSurface || m.install)(engine); } catch (e) {}
  const world = installWorld(engine, { seed: Q(q.seed, 1337) });
  const player = installPlayer(engine, { tier: Q(q.tier, 1) });
  window.player = player; window.world = world; window.THREE = THREE;
  const home = world.pickHome();
  await world.enterSystem(home.systemId, { arrive: 'planet:' + home.planetIndex, altitude: 3000 });
  const body = world.bodies.filter((b) => b.kind !== 'star')[home.planetIndex] || world.bodies[1];
  window.body = body;
  for (let i = 0; i < 4; i++) await engine.stepAsync(1 / 60);
  const dt = 1 / 60;
  const run = async (secs) => { const n = Math.round(secs / dt); for (let i = 0; i < n; i++) { engine.step(dt, false); if (i % 90 === 89) await engine.stepAsync(0); } };

  // ---- sun-relative placement on dry land ----
  const star = world.bodies.find((b) => b.kind === 'star');
  const sunL = star.centerUniv.clone().sub(body.centerUniv).normalize().applyQuaternion(body.quat.clone().invert());
  const ref1 = new THREE.Vector3().crossVectors(sunL, Math.abs(sunL.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize(), ref2 = new THREE.Vector3().crossVectors(sunL, ref1);
  const ang = Q(q.ang, 0.9), az = Q(q.az, 0.6);
  const d0 = sunL.clone().multiplyScalar(Math.cos(ang)).addScaledVector(ref1, Math.cos(az) * Math.sin(ang)).addScaledVector(ref2, Math.sin(az) * Math.sin(ang));
  const pl = body.parts.planet, tmpOut = { normal: new THREE.Vector3(), up: new THREE.Vector3() };
  const dryAt = (c) => { const h = pl.heightAt(c); const pos = c.clone().multiplyScalar(body.radius + h + 5).applyQuaternion(body.quat).add(body.centerUniv); const r = pl.surfaceAt(pos, tmpOut); return !r.onWater && h > 30; };
  const t1 = new THREE.Vector3().crossVectors(d0, Math.abs(d0.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize(), t2 = new THREE.Vector3().crossVectors(d0, t1);
  let start = d0.clone();
  for (let ring = 0; ring < 60; ring++) { let ok = false; for (let a = 0; a < (ring ? 12 : 1) && !ok; a++) { const c = d0.clone().addScaledVector(t1, Math.cos(a / 12 * 6.283) * ring * 20000 / body.radius).addScaledVector(t2, Math.sin(a / 12 * 6.283) * ring * 20000 / body.radius).normalize(); if (dryAt(c)) { start = c; ok = true; } } if (ok) break; }
  const bearing = Q(q.bearing, 0), len = Q(q.len, 30000);
  const north = new THREE.Vector3(0, 1, 0).addScaledVector(start, -start.y).normalize(), east = new THREE.Vector3().crossVectors(north, start).normalize();
  const dirB = east.clone().multiplyScalar(Math.cos(bearing)).addScaledVector(north, Math.sin(bearing));
  const landAt = Q(q.landAt, 1400), landT = start.clone().addScaledVector(dirB, landAt / body.radius).normalize();
  const end = q.land === '1' ? landT : start.clone().addScaledVector(dirB, len / body.radius).normalize();
  const ll = (d) => ({ lat: Math.asin(d.y), lon: Math.atan2(d.x, d.z) });
  const agl = Q(q.agl, 80), speed = Q(q.speed, 200);
  // place the ship at the start of the line, heading along it
  const fwdU = dirB.clone().applyQuaternion(body.quat), upU = start.clone().applyQuaternion(body.quat);
  const startPos = body.centerUniv.clone().addScaledVector(upU, body.radius + Math.max(pl.heightAt(start), 0) + agl + 30);
  player.teleport(startPos, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), fwdU, upU)), fwdU.clone().multiplyScalar(speed).add(body.velUniv));
  for (let i = 0; i < 4; i++) await engine.stepAsync(dt);
  const path = player.autopilot.followLine(body, { lat0: ll(start).lat, lon0: ll(start).lon, lat1: ll(end).lat, lon1: ll(end).lon }, { agl, speed, scurve: q.scurve === '1', end: q.land === '1' ? 'continue' : 'hover' });
  window.__path = { total: path.total };
  let minAgl = 1e9, maxAgl = 0, n = 0; const log = [];
  engine.addSystem({ order: 99, update() { n++; const g = player.ship.groundAlt; if (player.ship.mode !== 'landed' && player.autopilot.info.phase !== undefined && n > 120) { minAgl = Math.min(minAgl, g); maxAgl = Math.max(maxAgl, g); } if (q.log && n % 60 === 0) log.push(player.snapshot()); } });
  window.__fstats = () => ({ minAgl, maxAgl, info: player.autopilot.info, mode: player.ship.mode, hull: player.stats.hull, speed: player.ship.speed, gAlt: player.ship.groundAlt });
  window.__log = log;
  await run(Q(q.pre, 6));
  if (q.land === '1') player.autopilot.land(body, ll(end).lat, ll(end).lon, {});
  if (q.shot) { player.camera.shot(q.shot, q.shotOpts ? JSON.parse(q.shotOpts) : {}); }
  if (q.blend) { player.camera.blendTo(q.blend, Q(q.blendT, 3), {}); }
  await run(Q(q.shotT, 4));
});

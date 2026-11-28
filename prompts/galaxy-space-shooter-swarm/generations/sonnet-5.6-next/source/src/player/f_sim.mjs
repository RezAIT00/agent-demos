// WP-F headless numeric test harness (Node, no GPU):  node src/player/f_sim.mjs <test> [k=v ...]
// Drives Player + Autopilot + CameraRig against the dev stub world with a fixed dt and prints a compact log.
import * as THREE from 'three';
import { Player } from './player.js';
import { CameraRig } from './camera.js';
import { Autopilot, latLonDir } from './autopilot.js';
import { WarpController } from './warpctl.js';
import { makeStub } from './dev-stub.js';

const V3 = THREE.Vector3;
export function makeEngine() {
  const L = {};
  const eng = {
    scene: new THREE.Scene(), time: 0, dt: 0, frame: 0, post: { exposure: 0.5, fx: { warp: 0, hit: 0, heat: 0, fade: 0 } }, camPos: new V3(), camQuat: new THREE.Quaternion(), fov: 60,
    sunDirUniv: new V3(0, 0, -1), systems: [], events: [], input: null, world: null,
    on(n, f) { (L[n] = L[n] || []).push(f); return () => {}; }, emit(n, p) { eng.events.push([+eng.time.toFixed(2), n, p && p.mode ? p.mode : '']); (L[n] || []).forEach((f) => f(p)); },
    rel(u, out = new V3()) { return out.copy(u).sub(eng.camPos); },
    addSystem(s, o) { if (o !== undefined) s.order = o; eng.systems.push(s); eng.systems.sort((a, b) => (a.order || 0) - (b.order || 0)); return s; },
  };
  return eng;
}
export function setup(opts = {}) {
  const eng = makeEngine();
  const stub = makeStub(eng, opts);
  const p = new Player(eng, {});
  p.camera = new CameraRig(p); p.autopilot = new Autopilot(p); p.warpCtl = new WarpController(p);
  eng.player = p;
  const dt = opts.dt || 1 / 60;
  const step = (n = 1) => { for (let i = 0; i < n; i++) { eng.time += dt; eng.frame++; for (const s of eng.systems) if (s.update) s.update(dt, eng); p.update(dt, eng); p.camera.update(dt, eng); eng.origin = eng.camPos; for (const s of eng.systems) if (s.sync) s.sync(eng); } };
  const place = ({ lat = 0.3, lon = 0.5, alt = 3000, speed = 0, hdg = 0.7 } = {}) => {
    const body = stub.body, dirL = latLonDir(lat, lon, new V3()), dirU = dirL.clone().applyQuaternion(body.quat);
    const g = body.parts.planet.heightAt(dirL);
    const pos = body.centerUniv.clone().addScaledVector(dirU, stub.R + Math.max(g, 0) + alt);
    const north = new V3(0, 1, 0).addScaledVector(dirU, -dirU.y).normalize();
    const fwd = north.clone().applyAxisAngle(dirU, hdg);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new V3(), fwd, dirU));
    p.teleport(pos, q, fwd.clone().multiplyScalar(speed));
    p.ship.throttle = Math.min(1, speed / 420);
    return { dirL, dirU, fwd, pos };
  };
  return { eng, stub, p, step, place, dt };
}
const f = (x, d = 1) => (Math.abs(x) >= 1e5 ? x.toExponential(2) : x.toFixed(d));
export const row = (p, extra = '') => { const s = p.ship; return `t=${f(p.engine.time, 1).padStart(6)} ${s.mode.padEnd(6)} spd=${f(s.speed, 0).padStart(7)} alt=${f(s.altitude, 0).padStart(8)} gAlt=${f(s.groundAlt, 0).padStart(8)} vs=${f(s.vertSpeed, 1).padStart(8)} thr=${f(s.throttle, 2)} heat=${f(s.heat, 2)} rho=${s.density.toFixed(4)} gear=${f(s.gear, 2)} hull=${f(p.stats.hull, 0)} ${extra}`; };

const args = Object.fromEntries(process.argv.slice(3).map((a) => a.split('=')));
const N = (k, d) => (args[k] !== undefined ? +args[k] : d);

if (process.argv[1] && process.argv[1].endsWith('f_sim.mjs')) {
  const test = process.argv[2] || 'combat';
  const t = setup({ rot: N('rot', 0), drift: N('drift', 0) });
  const { p, step, place, eng, stub } = t;
  if (test === 'combat') {
    place({ alt: 5e6, speed: 0 });
    p.inject({ thrustFwd: 1 });
    for (let i = 0; i < 6; i++) { step(60); console.log(row(p)); }
    p.inject({ boost: 1 }); for (let i = 0; i < 3; i++) { step(60); console.log('boost', row(p), 'energy', p.stats.energy.toFixed(1)); }
    p.inject({ boost: 0, yaw: 1 }); const f0 = new V3(0, 0, -1).applyQuaternion(p.ship.quat);
    step(120); const f1 = new V3(0, 0, -1).applyQuaternion(p.ship.quat);
    console.log('yaw 2s heading change (rad)=', f0.angleTo(f1).toFixed(3), ' angVel', p.ship.angVel.toArray().map((x) => x.toFixed(2)).join(','));
    p.inject({ yaw: 0, pitch: 1 }); const g0 = new V3(0, 0, -1).applyQuaternion(p.ship.quat); step(60); const g1 = new V3(0, 0, -1).applyQuaternion(p.ship.quat);
    console.log('pitch 1s change (rad)=', g0.angleTo(g1).toFixed(3));
    p.inject({ pitch: 0, brake: 1 }); for (let i = 0; i < 3; i++) { step(60); console.log('brake', row(p)); }
  } else if (test === 'cruise') {
    place({ alt: N('alt', 5e9), speed: 0, lat: 0.1, lon: 0.1 });
    const toC = stub.body.centerUniv.clone().sub(p.ship.pos).normalize();
    p.ship.quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(new V3(), toC, new V3(0, 1, 0)));
    p.cruiseWanted = true;
    const ev = N('every', 2);
    for (let i = 0; i < N('T', 90); i += ev) { step(60 * ev); console.log(row(p)); if (p.ship.mode === 'landed') break; }
  } else if (test === 'descent' || test === 'land') {
    const alt = N('alt', 150000);
    const pl = place({ alt, speed: 0 });
    p.autopilot.orbit(stub.body, alt, N('rate', 0.0016)); step(240);
    console.log('orbit', row(p));
    const tl = N('tlat', 0.42), tn = N('tlon', 0.7);
    if (test === 'land') p.autopilot.land(stub.body, tl, tn); else p.autopilot.descendTo(stub.body, tl, tn, N('talt', 150));
    const ev = N('every', 2);
    for (let i = 0; i < N('T', 120); i += ev) { step(60 * ev); console.log(row(p, `phase=${p.autopilot.info.phase} D=${f(p.autopilot.info.dist, 0)}`)); if (p.autopilot.info.done) { step(120); console.log('DONE', row(p)); break; } }
    console.log('events', JSON.stringify(eng.events.filter((e) => e[1] !== 'player:mode').slice(0, 8)), eng.events.filter((e) => e[1] === 'player:mode').map((e) => e[0] + ':' + e[2]).join(' '));
  } else if (test === 'manland') {
    place({ alt: 300, speed: 0 });
    p.inject({ down: 0.5 });
    for (let i = 0; i < 40; i++) { step(30); console.log(row(p)); if (p.ship.mode === 'landed') break; }
    console.log('landed at', row(p)); p.inject({ down: 0, up: 1 });
    for (let i = 0; i < 6; i++) { step(30); console.log(row(p)); }
  } else if (test === 'crash') {
    place({ alt: 600, speed: 250, hdg: 0.7 });
    p.ship.assist = false; p.ship.vel.addScaledVector(p.ship.up, -150);
    for (let i = 0; i < 20; i++) { step(30); console.log(row(p)); if (p.ship.mode === 'dead') break; }
  }
}

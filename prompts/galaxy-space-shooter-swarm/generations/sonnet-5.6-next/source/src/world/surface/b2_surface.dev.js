// WP-B2 dev scene: real WP-B planet + real WP-C atmosphere + surface life, with a low-flying camera.
//   node build.mjs b2_surface && node tools/shot.mjs dev/b2_surface --q "type=jungle&seed=5&alt=30" --out shots/b2_x.png
// params: type seed r  alt (m above ground)  lat lon  yaw pitch(deg below horizon)  sunEl sunAz  exp fov  speed (m/s forward)  dens  tilt(1: rotated/offset planet)
//         bench=N (see boot.js) prints window.__b2 = avg update/sync ms of the surface system
import * as THREE from 'three';
import { boot } from '../../dev/boot.js';
import { installPlanets } from '../planet/index.js';
import { installAtmosphere } from '../../atmo/index.js';
import { ATMOS_PRESETS } from '../atmosphere.js';
import { installSurface } from './index.js';

const TYPE_DEFAULTS = {
  terran: { temp: 0.55, humidity: 0.55, ice: 0.15, volcanism: 0.2, life: 0.6, sea: 0, cont: 0.5, amp: 9000, atm: 'earth' },
  ocean: { temp: 0.6, humidity: 0.85, ice: 0.1, volcanism: 0.1, life: 0.7, sea: 0, cont: 0.12, amp: 6000, atm: 'earth' },
  desert: { temp: 0.86, humidity: 0.08, ice: 0.0, volcanism: 0.1, life: 0.1, sea: null, cont: 0.5, amp: 8000, atm: 'amber' },
  ice: { temp: 0.12, humidity: 0.4, ice: 0.9, volcanism: 0.05, life: 0.1, sea: 0, cont: 0.5, amp: 7000, atm: 'ice' },
  lava: { temp: 0.92, humidity: 0.1, ice: 0.0, volcanism: 0.9, life: 0.0, sea: 250, cont: 0.45, amp: 9000, atm: 'amber' },
  jungle: { temp: 0.8, humidity: 0.92, ice: 0.0, volcanism: 0.2, life: 0.95, sea: 0, cont: 0.5, amp: 8000, atm: 'teal' },
  crystal: { temp: 0.4, humidity: 0.5, ice: 0.2, volcanism: 0.1, life: 0.3, sea: null, cont: 0.5, amp: 10000, atm: 'violet' },
  toxic: { temp: 0.62, humidity: 0.75, ice: 0.0, volcanism: 0.3, life: 0.2, sea: 0, cont: 0.4, amp: 5000, atm: 'toxic' },
  barren: { temp: 0.5, humidity: 0.0, ice: 0.1, volcanism: 0.0, life: 0.0, sea: null, cont: 0.5, amp: 6000, atm: 'mars' },
};

function makeDesc(type, seed, p) {
  const d = TYPE_DEFAULTS[type] || TYPE_DEFAULTS.terran;
  const sea = p.sea != null && p.sea !== '' ? +p.sea : d.sea;
  const atm = p.atm === 'none' ? null : { ...(ATMOS_PRESETS[p.atm || d.atm] || ATMOS_PRESETS.earth) };
  return {
    id: `b2_${type}_${seed}`, name: type, seed: seed >>> 0, kind: 'planet', type, radius: +(p.r || 2.4e6), gravity: 9.8, rotationPeriod: 86400, axialTilt: 0.2,
    terrain: { amplitude: +(p.amp || d.amp), seaLevel: sea, roughness: 0.5, continents: d.cont },
    climate: { temp: p.temp != null ? +p.temp : d.temp, humidity: p.hum != null ? +p.hum : d.humidity, ice: d.ice, volcanism: d.volcanism, life: d.life },
    atmosphere: atm, clouds: null, ocean: null, rings: null,
  };
}

boot(async (engine, p) => {
  const oe = console.error; console.error = (...a) => { window.__errors.push(a.map(String).join(' ').slice(0, 2500)); oe.apply(console, a); };
  installPlanets(engine); installAtmosphere(engine); installSurface(engine, { ...(p.dens != null ? { density: +p.dens } : {}), ...(p.nowarm === '1' ? { warmup: false } : {}), ...(p.nodust === '1' ? { dust: false } : {}), ...(p.pass2 === '0' ? { pass2: false } : {}), ...(p.nolm === '1' ? { landmarks: false } : {}) });
  const type = p.type || 'terran', seed = +(p.seed || 7);
  const desc = makeDesc(type, seed, p);
  const tilt = p.tilt != null ? +p.tilt : 1;
  const body = {
    id: desc.id, kind: 'planet', desc, radius: desc.radius, parts: {},
    centerUniv: tilt ? new THREE.Vector3(3.1e9, -1.2e9, 2.2e9) : new THREE.Vector3(),
    quat: tilt ? new THREE.Quaternion().setFromEuler(new THREE.Euler(0.45, 0.8, -0.3)) : new THREE.Quaternion(),
  };
  engine.world = { bodies: [body] };
  engine.sunColor.set(3.0, 2.9, 2.7);
  const planet = engine.factories.planet(engine, body);
  body.parts.planet = planet; engine.addSystem(planet);
  if (desc.atmosphere) { body.parts.atmosphere = engine.factories.atmosphere(engine, body); if (body.parts.atmosphere) engine.addSystem(body.parts.atmosphere); }
  const surface = engine.factories.surface(engine, body);
  body.parts.surface = surface; engine.addSystem(surface);
  window.surface = surface; window.planet = planet; surface.prof = {};
  if (p.hide === '1') surface.group.visible = false;
  engine.post.exposure = +(p.exp || 0.55);
  if (p.fov) engine.fov = +p.fov;

  // ---- profiling wrappers (dev only; wall-clock never feeds the simulation) ----
  const acc = { u: 0, s: 0, n: 0, max: [] }, ou = surface.update.bind(surface), os = surface.sync.bind(surface);
  let settled = false;
  surface.update = (dt, e) => { const t0 = performance.now(); ou(dt, e); const dm = performance.now() - t0; acc.u += dm; acc.n++; if (dm > 1.0) acc.max.push(+dm.toFixed(1)); if (!settled && surface.frameNo > 20 && surface.pending() === 0) { settled = true; acc.u = acc.s = acc.n = 0; } };
  const ringMask = p.rings != null ? String(p.rings).split(',').map(Number) : null;
  surface.sync = (e) => {
    const t0 = performance.now(); os(e); acc.s += performance.now() - t0;
    if (ringMask || p.nohalo || p.nosolid) for (const r of surface.rings) { if (ringMask && !ringMask.includes(r.idx)) r.group.visible = false; for (const sl of r.slots) { if (p.nohalo && sl.hmesh) sl.hmesh.visible = false; if (p.nosolid) sl.mesh.visible = false; } }
  };
  { let started = false; const st = engine.step.bind(engine); engine.step = (dt, render = true) => { if (render !== false && !started && p.bench) { started = true; acc.u = acc.s = acc.n = 0; surface.prof = {}; } return st(dt, render); }; }
  { const st2 = engine.step.bind(engine); window.__steps = []; engine.step = (dt, render = true) => { const t0 = performance.now(); const r = st2(dt, render); if (render === false || true) window.__steps.push(+(performance.now() - t0).toFixed(1)); return r; }; }
  { const rd = engine.render.bind(engine); window.__renders = []; engine.render = () => { const t0 = performance.now(); const r = rd(); window.__renders.push(+(performance.now() - t0).toFixed(1)); return r; }; }
  window.__b2fn = () => ({ over1ms: acc.max.slice(0, 20), updateMs: +(acc.u / Math.max(1, acc.n)).toFixed(3), syncMs: +(acc.s / Math.max(1, acc.n)).toFixed(3), frames: acc.n, instances: surface.stats.instances, pending: surface.pending() });
  window.__b2reset = () => { acc.u = acc.s = acc.n = 0; };

  // ---- camera: flies at `alt` above ground along heading `yaw` at `speed` m/s ----
  const R = desc.radius, D2R = Math.PI / 180;
  // locate a broad patch of the wanted biome(s) (all 5 probe points inside it, ~1 km apart), pick-th match; lat/lon params override
  const WANT = { terran: [4, 3], ocean: [4, 6], desert: [8], ice: [12], lava: [13], jungle: [6], crystal: [15], toxic: [16], barren: [18] };
  let latD = p.lat != null ? +p.lat : null, lonD = p.lon != null ? +p.lon : null;
  if (latD == null) {
    const want = (p.biome ? String(p.biome).split(',').map(Number) : WANT[type]) || [4], T = planet.terrain, sea0 = desc.terrain.seaLevel == null ? -1e9 : desc.terrain.seaLevel;
    let k = +(p.pick || 0); const e = 900 / R;
    const probe = (la, lo) => { const x = Math.cos(la) * Math.cos(lo), y = Math.sin(la), z = Math.cos(la) * Math.sin(lo); const h = T.height(x, y, z); if (h < sea0 + 25) return false; return want.includes(T.biome(x, y, z, h).id); };
    outer: for (let la = 50; la >= -50; la -= 2) for (let lo = -180; lo < 180; lo += 2) {
      const a = la * D2R, o = lo * D2R;
      if (probe(a, o) && probe(a + e, o) && probe(a - e, o) && probe(a, o + e) && probe(a, o - e)) { if (k-- <= 0) { latD = la; lonD = lo; break outer; } }
    }
    if (latD == null) { latD = 18; lonD = 30; }
    window.__spot = { lat: latD, lon: lonD };
  }
  const lat = latD * D2R, lon = lonD * D2R;
  const dir = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
  const east = new THREE.Vector3(-Math.sin(lon), 0, Math.cos(lon)), north = new THREE.Vector3(-Math.sin(lat) * Math.cos(lon), Math.cos(lat), -Math.sin(lat) * Math.sin(lon));
  const yaw = (+(p.yaw || 0)) * D2R, pitch = (+(p.pitch != null ? p.pitch : 8)) * D2R;
  const heading = north.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(east, Math.sin(yaw)).normalize();
  let alt = +(p.alt || 30); const speed = +(p.speed || 0), sea = desc.terrain.seaLevel == null ? -1e9 : desc.terrain.seaLevel;
  const sunEl = (+(p.sunEl != null ? p.sunEl : 22)) * D2R, sunAz = (+(p.sunAz != null ? p.sunAz : 150)) * D2R;
  const m4 = new THREE.Matrix4(), fwd = new THREE.Vector3(), tmp = new THREE.Vector3(), axis = new THREE.Vector3(), sunL = new THREE.Vector3(), camL = new THREE.Vector3(), ql = new THREE.Quaternion();
  const alt1 = p.alt1 != null ? +p.alt1 : alt, T = Math.max(1, +(p.frames || 30)) / 60;
  const shipL = new THREE.Vector3(); let ship = null;
  let gh = Math.max(planet.heightAt(dir), sea), first = true, tt = 0;
  engine.addSystem({
    order: 40,
    update(dt, e) {
      if (speed && dt > 0) { axis.crossVectors(dir, heading).normalize(); const a = (speed * dt) / R; dir.applyAxisAngle(axis, a); heading.applyAxisAngle(axis, a); }
      const h = Math.max(planet.heightAt(dir), sea);
      gh = first ? h : gh + (h - gh) * Math.min(1, dt * 4 + (dt === 0 ? 0 : 0)); first = false;
      tt += dt;
      const altNow = p.alt1 != null ? alt * Math.pow(alt1 / alt, Math.min(1, tt / T)) : alt;
      camL.copy(dir).multiplyScalar(R + gh + altNow);
      fwd.copy(heading).multiplyScalar(Math.cos(pitch)).addScaledVector(dir, -Math.sin(pitch)).normalize();
      m4.lookAt(tmp.set(0, 0, 0), fwd, dir);
      ql.setFromRotationMatrix(m4);
      // planet-local -> universe
      e.camPos.copy(camL).applyQuaternion(body.quat).add(body.centerUniv);
      e.camQuat.copy(body.quat).multiply(ql);
      const az = Math.atan2(heading.dot(east), heading.dot(north)) + sunAz;
      sunL.copy(dir).multiplyScalar(Math.sin(sunEl)).addScaledVector(north, Math.cos(sunEl) * Math.cos(az)).addScaledVector(east, Math.cos(sunEl) * Math.sin(az)).normalize();
      e.sunDirUniv.copy(sunL).applyQuaternion(body.quat);
      if (ship) {   // fake ship rides 16 m ahead of and 5 m below the camera, so dust / landing effects are in frame
        shipL.copy(camL).addScaledVector(heading, 16).addScaledVector(dir, -5);
        ship.pos.copy(shipL).applyQuaternion(body.quat).add(body.centerUniv);
        ship.altitude = ship.groundAlt = Math.max(0, altNow - 5); ship.speed = speed;
        if (p.landed === '1' && !landedDone && e.frame > +(p.landat || 10)) { landedDone = true; ship.mode = 'landed'; ship.throttle = 0; e.emit('landed', { body }); }
      }
    },
  });
  let landedDone = false;
  if (p.ship === '1') {
    ship = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), mode: 'atmo', throttle: +(p.thr != null ? p.thr : 0.8), boosting: false, speed: 0, altitude: alt, groundAlt: alt };
    engine.player = { ship };
  }
  window.__ship = ship;

  // ---- landmark finder: fly the probe in 8 km hops until a landmark of the wanted type has been placed, then stand off at `lmd` metres ----
  if (p.lm) {
    const want = p.lm === 'any' ? null : String(p.lm);
    let found = null;
    for (let att = 0; att < 18 && !found; att++) {
      for (let i = 0; i < 70; i++) await engine.stepAsync(1 / 60);
      const cand = (surface.landmarks ? surface.landmarks.placed : []).filter((x) => !want || x.type === want);
      if (cand.length) {
        let best = null, bd = 1e30; const c0 = dir.clone().multiplyScalar(R);
        for (const c of cand) { const d = c0.distanceToSquared(new THREE.Vector3(...c.local)); if (d < bd) { bd = d; best = c; } }
        found = best;
      } else {
        axis.crossVectors(dir, heading).normalize(); dir.applyAxisAngle(axis, 7500 / R); heading.applyAxisAngle(axis, 7500 / R); heading.applyAxisAngle(dir, 0.85);
      }
    }
    window.__lm = found;
    if (found) {
      const L = new THREE.Vector3(...found.local), lu = L.clone().normalize();
      const t1 = new THREE.Vector3(0, 1, 0).cross(lu); if (t1.lengthSq() < 1e-6) t1.set(1, 0, 0); t1.normalize(); const t2 = lu.clone().cross(t1).normalize();
      const a = (+(p.lmaz != null ? p.lmaz : 200)) * D2R, dd = +(p.lmd || 240);
      const pos = L.clone().addScaledVector(t1, Math.cos(a) * dd).addScaledVector(t2, Math.sin(a) * dd);
      dir.copy(pos).normalize();
      heading.copy(L).sub(pos); heading.addScaledVector(dir, -heading.dot(dir)).normalize();
      if (p.alt == null) alt = 45;
      first = true;
      for (let i = 0; i < 20; i++) await engine.stepAsync(1 / 60);
    }
  }
});

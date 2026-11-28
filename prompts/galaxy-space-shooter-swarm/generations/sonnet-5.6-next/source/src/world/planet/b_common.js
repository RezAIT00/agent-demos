// WP-B shared dev-scene setup (b_planet.dev.js, b_descent.dev.js): one procedural planet + camera system + optional WP-C atmosphere/ocean/clouds.
//   node build.mjs b_planet && node tools/shot.mjs dev/b_planet --q "type=terran&seed=7&alt=1e6&lat=20&lon=30&sunEl=50&sunAz=150" --out shots/b_x.png
// params: type seed r(radius m) amp  alt(m above ground/sea; log descent if descent=1 -> alt0..alt1)  lat lon  pitch(deg below horizon, low views) yaw(heading deg)
//         sunEl sunAz (sun elevation above local horizon at the camera point / azimuth from view heading)  exp(exposure)  fov  tau  sea(override m)  temp hum
import * as THREE from 'three';
import { installPlanets } from './index.js';
import { installAtmosphere, ATMOS_PRESETS } from '../../atmo/index.js';
import { installSky } from '../../sky/index.js';

export const TYPE_DEFAULTS = {
  terran: { temp: 0.55, humidity: 0.55, ice: 0.15, volcanism: 0.2, life: 0.6, sea: 0, cont: 0.5, amp: 9000 },
  ocean: { temp: 0.6, humidity: 0.85, ice: 0.1, volcanism: 0.1, life: 0.7, sea: 0, cont: 0.12, amp: 6000 },
  desert: { temp: 0.86, humidity: 0.08, ice: 0.0, volcanism: 0.1, life: 0.1, sea: null, cont: 0.5, amp: 8000 },
  ice: { temp: 0.12, humidity: 0.4, ice: 0.9, volcanism: 0.05, life: 0.1, sea: 0, cont: 0.5, amp: 7000 },
  lava: { temp: 0.92, humidity: 0.1, ice: 0.0, volcanism: 0.9, life: 0.0, sea: 250, cont: 0.45, amp: 9000 },
  jungle: { temp: 0.8, humidity: 0.92, ice: 0.0, volcanism: 0.2, life: 0.95, sea: 0, cont: 0.5, amp: 8000 },
  crystal: { temp: 0.4, humidity: 0.5, ice: 0.2, volcanism: 0.1, life: 0.3, sea: null, cont: 0.5, amp: 10000 },
  toxic: { temp: 0.62, humidity: 0.75, ice: 0.0, volcanism: 0.3, life: 0.2, sea: 0, cont: 0.4, amp: 5000 },
  barren: { temp: 0.5, humidity: 0.0, ice: 0.1, volcanism: 0.0, life: 0.0, sea: null, cont: 0.5, amp: 6000 },
};

export function makeDesc(type, seed, p = {}) {
  const d = TYPE_DEFAULTS[type] || TYPE_DEFAULTS.terran;
  const sea = p.sea != null && p.sea !== '' ? +p.sea : d.sea;
  return {
    id: `b_${type}_${seed}`, name: type, seed: seed >>> 0, kind: 'planet', type, radius: +(p.r || 2.4e6), gravity: 9.8, rotationPeriod: 86400, axialTilt: 0.2,
    terrain: { amplitude: +(p.amp || d.amp), seaLevel: sea, roughness: 0.5, continents: d.cont },
    climate: { temp: p.temp != null ? +p.temp : d.temp, humidity: p.hum != null ? +p.hum : d.humidity, ice: d.ice, volcanism: d.volcanism, life: d.life },
    atmosphere: null, clouds: null, ocean: null, rings: null,
  };
}

const DEF_ATMO = { terran: 'earth', ocean: 'earth', desert: 'mars', ice: 'ice', lava: 'amber', jungle: 'teal', crystal: 'violet', toxic: 'toxic', barren: null };
const OCEAN_COL = { terran: [[0.02, 0.17, 0.26], [0.0, 0.02, 0.07]], ocean: [[0.01, 0.30, 0.32], [0.0, 0.035, 0.13]], jungle: [[0.02, 0.22, 0.20], [0.0, 0.05, 0.06]], toxic: [[0.09, 0.22, 0.035], [0.012, 0.07, 0.015]], ice: [[0.03, 0.2, 0.34], [0.0, 0.04, 0.12]] };

export async function setupPlanetScene(engine, p) {
  // surface console.error (shader compile errors etc.) as page errors so shot.mjs prints them even when the console cap is hit
  const oe = console.error; console.error = (...a) => { window.__errors.push(a.map(String).join(' ').slice(0, 2500)); oe.apply(console, a); };
  const type = p.type || 'terran', seed = +(p.seed || 7);
  const desc = makeDesc(type, seed, p);
  // optional WP-C integration: atmo=1 (type default) | atmo=<preset>, ocean=1, clouds=1
  const atmoName = p.atmo === '1' ? DEF_ATMO[type] : p.atmo && p.atmo !== '0' ? p.atmo : null;
  if (p.atmo || p.ocean || p.clouds) installAtmosphere(engine);
  if (atmoName) desc.atmosphere = Object.assign({}, ATMOS_PRESETS[atmoName]);
  if (p.ocean === '1' && OCEAN_COL[type] && desc.terrain.seaLevel != null) desc.ocean = { color: OCEAN_COL[type][0], deep: OCEAN_COL[type][1], clarity: 0.6, foam: 0.5 };
  if (p.clouds === '1') desc.clouds = { coverage: +(p.cov || 0.5), altitude: 6000, thickness: 2500, color: [1, 1, 1], speed: 1 };
  if (p.star) installSky(engine); // D2: real star (authority for sunDirUniv/sunColor) + sky dome. star=1
  installPlanets(engine);
  const body = { desc, centerUniv: new THREE.Vector3(0, 0, 0), quat: new THREE.Quaternion(), radius: desc.radius };
  engine.noPrewarm = !!+(p.noprewarm || 0);
  const planet = engine.factories.planet(engine, body);
  if (p.tau) planet.tauBase = +p.tau;
  if (p.dbg) planet.material.uniforms.uDebug.value = +p.dbg;
  if (!+(p.hdr || 0)) engine.post.enabled = false; // default: engine fallback ACES pass (stable while WP-A iterates on the HDR pipeline); hdr=1 uses render/hdr.js
  engine.addSystem(planet);
  for (const k of ['atmosphere', 'ocean', 'clouds']) { const s = engine.factories[k] && engine.factories[k](engine, body); if (s) engine.addSystem(s); }
  engine.post.auto = !!+(p.auto || 0); engine.post.exposure = +(p.exp || 0.6);
  if (p.fov) engine.fov = +p.fov;
  let starBody = null;
  if (p.star) {
    const sd = { cls: 'G', temperature: 5800, radius: 1e8, color: [1, 0.94, 0.82], power: 3, refDist: 1.5e10, luminosity: 1 };
    starBody = { id: 'star', kind: 'star', desc: sd, centerUniv: new THREE.Vector3(), radius: sd.radius };
    engine.addSystem(engine.factories.star(engine, starBody));
    engine.addSystem(engine.factories.sky(engine, { id: 1, seed: 5, skySeed: seed, star: sd }));
  }
  if (p.prof) planet.profile = true;
  window.planet = planet;
  const handle = { planet, body, desc, altOverride: null, alt: 0, groundTop: 0 };

  let lat0 = +(p.lat != null ? p.lat : 20), lon0 = +(p.lon != null ? p.lon : 30);
  if (p.want != null && p.want !== '') { // snap to the nearest spot whose height above sea is ~want metres (reproducible land shots for every type)
    const T = planet.terrain, sea = T.seaLevel == null ? 0 : T.seaLevel, want = +p.want; let best = null, bs = 1e30;
    for (let dLat = -60; dLat <= 60; dLat += 2) for (let dLon = -90; dLon <= 90; dLon += 2) {
      const la = Math.max(-75, Math.min(75, lat0 + dLat)) * Math.PI / 180, lo = (lon0 + dLon) * Math.PI / 180;
      const h = T.height(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)) - sea;
      const sc = Math.abs(h - want) + Math.hypot(dLat, dLon * Math.cos(la)) * 25;
      if (sc < bs) { bs = sc; best = { lat: la * 180 / Math.PI, lon: lon0 + dLon, h }; }
    }
    lat0 = best.lat; lon0 = best.lon; console.log('want ' + want + ' -> lat ' + lat0.toFixed(1) + ' lon ' + lon0.toFixed(1) + ' h ' + best.h.toFixed(0));
  }
  const lat = (lat0 * Math.PI) / 180, lon = (lon0 * Math.PI) / 180;
  const dir = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
  const east = new THREE.Vector3(-Math.sin(lon), 0, Math.cos(lon));
  const north = new THREE.Vector3(-Math.sin(lat) * Math.cos(lon), Math.cos(lat), -Math.sin(lat) * Math.sin(lon));
  const alt0 = +(p.alt0 || p.alt || 1e6), alt1 = +(p.alt1 || alt0);
  const yaw = ((+(p.yaw || 0)) * Math.PI) / 180, pitch = ((+(p.pitch != null ? p.pitch : 12)) * Math.PI) / 180;
  const sunEl = ((+(p.sunEl != null ? p.sunEl : 50)) * Math.PI) / 180, sunAz = ((+(p.sunAz != null ? p.sunAz : 160)) * Math.PI) / 180;
  const T = +(p.frames || 30) / 60;
  const groundTop = handle.groundTop = Math.max(planet.heightAt(dir), desc.terrain.seaLevel == null ? -1e9 : desc.terrain.seaLevel);
  const m4 = new THREE.Matrix4(), fwd = new THREE.Vector3(), sun = new THREE.Vector3(), tmp = new THREE.Vector3();
  let t = 0;
  engine.addSystem({
    order: 40,
    update(dt, e) {
      t += dt;
      const k = p.descent ? Math.min(1, t / T) : 1;
      const alt = handle.altOverride != null ? handle.altOverride : p.descent ? alt0 * Math.pow(alt1 / alt0, k) : alt0;
      handle.alt = alt;
      e.camPos.copy(dir).multiplyScalar(desc.radius + groundTop + alt).add(body.centerUniv);
      // heading in the local tangent plane
      const heading = tmp.copy(north).multiplyScalar(Math.cos(yaw)).addScaledVector(east, Math.sin(yaw)).normalize();
      if (alt > 4e5 && !p.horizon) fwd.copy(dir).multiplyScalar(-1).addScaledVector(heading, +(p.tilt || 0));
      else fwd.copy(heading).multiplyScalar(Math.cos(pitch)).addScaledVector(dir, -Math.sin(pitch));
      fwd.normalize();
      m4.lookAt(new THREE.Vector3(), fwd, alt > 4e5 && !p.horizon ? north : dir);
      e.camQuat.setFromRotationMatrix(m4);
      // sun: elevation above the local horizon at the camera point, azimuth relative to heading
      const az = Math.atan2(heading.dot(east), heading.dot(north));
      const sAzAbs = az + sunAz;
      sun.copy(dir).multiplyScalar(Math.sin(sunEl)).addScaledVector(north, Math.cos(sunEl) * Math.cos(sAzAbs)).addScaledVector(east, Math.cos(sunEl) * Math.sin(sAzAbs)).normalize();
      e.sunDirUniv.copy(sun);
      if (starBody) starBody.centerUniv.copy(e.camPos).addScaledVector(sun, 1.5e10); // the star sits along the requested sun vector (visible disk at sunrise)
    },
  });
  return handle;
}

// WP-C combined scene: B's real Planet + WP-C atmosphere / ocean / clouds + WP-D2's star + sky dome. Local sun placed by elevation/azimuth.
//   node build.mjs c_full && node tools/shot.mjs dev/c_full --q "type=terran&seed=7&alt=3000&lat=20&lon=30&pitch=6&sunEl=3&sunAz=20" --out shots/c_full.png
// params: type seed r lat lon alt pitch(deg below horizon) yaw sunEl(deg above local horizon) sunAz(deg from heading) atmo(preset, default per type) clouds(0/1) ocean(0/1) cov exp hdr(0/1)
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installSky } from '../sky/index.js';
import { installPlanets } from '../world/planet/index.js';
import { makeDesc } from '../world/planet/b_common.js';
import { installAtmosphere, ATMOS_PRESETS } from './index.js';

const DEF_ATMO = { terran: 'earth', ocean: 'earth', desert: 'mars', ice: 'ice', lava: 'amber', jungle: 'teal', crystal: 'violet', toxic: 'toxic', barren: null };
const OCEAN_COL = { terran: [[0.02, 0.17, 0.26], [0.0, 0.02, 0.07]], ocean: [[0.01, 0.30, 0.32], [0.0, 0.035, 0.13]], jungle: [[0.02, 0.22, 0.20], [0.0, 0.05, 0.06]], toxic: [[0.09, 0.22, 0.035], [0.012, 0.07, 0.015]], ice: [[0.03, 0.2, 0.34], [0.0, 0.04, 0.12]] };
const D2R = Math.PI / 180;

boot(async (engine, p) => {
  const num = (k, d) => (p[k] != null && p[k] !== '' ? +p[k] : d);
  const type = p.type || 'terran', seed = num('seed', 7);
  installSky(engine); installPlanets(engine); installAtmosphere(engine);
  const desc = makeDesc(type, seed, p);
  const atmoName = p.atmo && p.atmo !== '1' ? p.atmo : DEF_ATMO[type];
  if (atmoName && p.atmo !== '0') desc.atmosphere = { ...ATMOS_PRESETS[atmoName] };
  if (p.colony != null && p.colony !== '') desc.colony = p.colony === '1';                         // dev: force city lights on / off
  if (desc.atmosphere && p.aurora != null && p.aurora !== '') desc.atmosphere.aurora = p.aurora === '1';   // dev: force aurora on / off
  if (desc.atmosphere && p.haze != null && p.haze !== '') desc.atmosphere.orbitHaze = +p.haze;   // dev: 0 = physical (milky) nadir haze, 0.6 = default
  if (desc.atmosphere && p.shafts != null && p.shafts !== '') desc.atmosphere.shafts = +p.shafts;  // dev: 0 = no crepuscular rays
  if (desc.atmosphere && p.golden != null && p.golden !== '') desc.atmosphere.golden = +p.golden;  // dev: 0 = no golden-hour haze boost
  if (p.ocean !== '0' && OCEAN_COL[type] && desc.terrain.seaLevel != null) desc.ocean = { color: OCEAN_COL[type][0], deep: OCEAN_COL[type][1], clarity: 0.6, foam: 0.5 };
  if (p.clouds !== '0' && desc.atmosphere && type !== 'barren') desc.clouds = { coverage: num('cov', 0.5), altitude: num('calt', 4500), thickness: num('cthick', 2200), color: [0.97, 0.97, 0.97], speed: 12 };
  const body = { id: 'c-full', kind: 'planet', desc, centerUniv: new THREE.Vector3(), quat: new THREE.Quaternion(), radius: desc.radius, parts: {} };

  const F = engine.factories;
  const sd = { cls: 'G', temperature: 5800, radius: 1e8, color: [1, 0.94, 0.82], power: 3, refDist: 1.5e10, luminosity: 1 };
  const starBody = { id: 'star', kind: 'star', desc: sd, centerUniv: new THREE.Vector3(0, 0, -1.5e10), radius: sd.radius };
  engine.addSystem(F.star(engine, starBody));
  engine.addSystem(F.sky(engine, { id: 1, seed: 5, skySeed: num('skyseed', 11), star: sd }));
  body.parts.planet = F.planet(engine, body); engine.addSystem(body.parts.planet);
  for (const k of ['atmosphere', 'ocean', 'clouds']) { const s = F[k] && F[k](engine, body); if (s) { body.parts[k] = s; engine.addSystem(s); } }
  if (p.fb === '1' && F.farbody) { body.parts.farbody = F.farbody(engine, body); engine.addSystem(body.parts.farbody); }   // dev: D2's far impostor (hand-over test)
  if (p.cdt === '0' && body.parts.clouds) body.parts.clouds.mesh.material.depthTest = false;   // dev: depth-test experiment
  window.planet = body.parts.planet;
  engine.post.auto = p.auto === '1'; engine.post.exposure = num('exp', 0.6);
  if (p.hdr === '0') engine.post.enabled = false;
  if (p.fov) engine.fov = +p.fov;

  // camera + star placement from (lat, lon, alt, pitch, yaw, sunEl, sunAz)
  const lat = num('lat', 20) * D2R, lon = num('lon', 30) * D2R;
  const dir = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
  const east = new THREE.Vector3(-Math.sin(lon), 0, Math.cos(lon));
  const north = new THREE.Vector3(-Math.sin(lat) * Math.cos(lon), Math.cos(lat), -Math.sin(lat) * Math.sin(lon));
  const yaw = num('yaw', 0) * D2R, pitch = num('pitch', 8) * D2R;
  const sunEl = num('sunEl', 30) * D2R, sunAz = num('sunAz', 150) * D2R;
  const groundTop = Math.max(body.parts.planet.heightAt(dir), desc.terrain.seaLevel == null ? -1e9 : desc.terrain.seaLevel);
  const alt = num('alt', 3000);
  const heading = north.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(east, Math.sin(yaw)).normalize();
  const az = Math.atan2(heading.dot(east), heading.dot(north)) + sunAz;
  const sunDir = dir.clone().multiplyScalar(Math.sin(sunEl)).addScaledVector(north, Math.cos(sunEl) * Math.cos(az)).addScaledVector(east, Math.cos(sunEl) * Math.sin(az)).normalize();
  starBody.centerUniv.copy(sunDir).multiplyScalar(1.5e10);
  const m4 = new THREE.Matrix4(), fwd = new THREE.Vector3();
  engine.addSystem({
    order: 40,
    update(dt, e) {
      e.camPos.copy(dir).multiplyScalar(desc.radius + groundTop + alt);
      const nadir = alt > 4e5 && p.horizon !== '1';
      if (nadir) fwd.copy(dir).multiplyScalar(-1); else fwd.copy(heading).multiplyScalar(Math.cos(pitch)).addScaledVector(dir, -Math.sin(pitch));
      fwd.normalize();
      m4.lookAt(new THREE.Vector3(), fwd, nadir ? north : dir);
      e.camQuat.setFromRotationMatrix(m4);
    },
  });
});

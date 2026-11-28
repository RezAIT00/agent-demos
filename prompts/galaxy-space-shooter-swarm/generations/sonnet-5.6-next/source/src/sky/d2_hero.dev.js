// D2 hero beauty shot: backlit gas giant (rings glow by forward scattering) + terran world with atmosphere crescent + star peeking past the limb.
//   node build.mjs d2_hero && node tools/shot.mjs dev/d2_hero --q "seed=7" --out shots/d2_hero.png
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installSky } from './index.js';

const ATM = { height: 9e4, pressure: 1, rayleigh: [5.8e-6, 13.5e-6, 33.1e-6], mie: 3e-6, mieG: 0.76, scaleH: { r: 8000, m: 1200 }, tint: [0.5, 0.7, 1] };

boot(async (engine, p) => {
  installSky(engine);
  const F = engine.factories;
  engine.fov = +(p.fov || 50);
  engine.camPos.set(0, 0, 0);
  const yaw = +(p.yaw || -6) * Math.PI / 180, pitch = +(p.pitch || 2) * Math.PI / 180;
  engine.camQuat.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  const sd = { cls: 'G', temperature: 5800, radius: 1e8, color: [1, 0.94, 0.82], power: 3, refDist: 1.5e10, luminosity: 1 };
  const ang = +(p.sang || 0.40);
  const starPos = new THREE.Vector3(Math.sin(ang), +(p.sy || 0.06), -Math.cos(ang)).normalize().multiplyScalar(+(p.sd || 2.2e10));
  engine.addSystem(F.star(engine, { id: 'star', kind: 'star', desc: sd, centerUniv: starPos, radius: sd.radius }));
  engine.addSystem(F.sky(engine, { id: 1, seed: 5, skySeed: +(p.seed || 7), star: sd }));
  const mk = (id, type, R, pos, desc) => ({ id, kind: 'planet', radius: R, centerUniv: pos, quat: new THREE.Quaternion(), velUniv: new THREE.Vector3(), parts: {},
    desc: { id, seed: 9, type, radius: R, terrain: { amplitude: 8000 }, climate: { temp: 0.55, ice: 0.3 }, atmosphere: null, clouds: null, ocean: null, rings: null, ...desc } });
  const g = mk('g', 'gas', 5e7, new THREE.Vector3(5.5e7, 6e6, -2.5e8), {
    seed: +(p.gseed || 21), gasPalette: p.gpal != null ? +p.gpal : 0, rings: { inner: 7.2e7, outer: 1.4e8, color: [0.82, 0.72, 0.58], opacity: 0.8, seed: 5 },
    atmosphere: { height: 3e6, rayleigh: [1e-6, 1.4e-6, 2e-6], mie: 1e-6, scaleH: { r: 5e5, m: 2e5 } } });
  g.quat.setFromEuler(new THREE.Euler(0.30, 0, 0.42));
  g.parts.gasgiant = engine.addSystem(F.gasgiant(engine, g)); g.parts.rings = engine.addSystem(F.rings(engine, g));
  const t = mk('t', 'terran', 2.2e6, new THREE.Vector3(-1.45e7, -3.0e6, -3.6e7), { atmosphere: ATM, clouds: { coverage: 0.5, color: [1, 1, 1], speed: 1 }, ocean: { color: [0.03, 0.22, 0.32], deep: [0.004, 0.035, 0.12] } });
  t.quat.setFromEuler(new THREE.Euler(0.2, 1.2, 0.1));
  t.parts.farbody = engine.addSystem(F.farbody(engine, t));
});

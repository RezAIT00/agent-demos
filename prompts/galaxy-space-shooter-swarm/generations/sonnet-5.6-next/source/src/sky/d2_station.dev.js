// D2 dev scene: orbital station beside a planet at sunrise (factory path, scaled by desc.radius like the real game).
//   node build.mjs d2_station && node tools/shot.mjs dev/d2_station --q "kind=ring" --out shots/d2_station.png
// params: kind=ring|spire|derelict  R (station radius m, default 520)  dist (x R)  sang/sel (star azimuth/elevation deg)  ex/ey/ez (station tilt rad)  cam=near (cp=x,y,z cyaw cpitch)  fov  spin
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installSky } from './index.js';

const ATM = { height: 9e4, pressure: 1, rayleigh: [5.8e-6, 13.5e-6, 33.1e-6], mie: 3e-6, mieG: 0.76, scaleH: { r: 8000, m: 1200 }, tint: [0.5, 0.7, 1] };

boot(async (engine, p) => {
  installSky(engine);
  const F = engine.factories;
  engine.fov = +(p.fov || 50);
  engine.camPos.set(0, 0, 0);
  engine.camQuat.set(0, 0, 0, 1);
  const sd = { cls: 'G', temperature: 5800, radius: 1e8, color: [1, 0.94, 0.82], power: 3, refDist: 1.5e10, luminosity: 1 };
  const az = +(p.sang || 34) * Math.PI / 180, el = +(p.sel || -6.2) * Math.PI / 180;
  const starPos = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)).multiplyScalar(+(p.sd || 1.6e10));
  engine.addSystem(F.star(engine, { id: 'star', kind: 'star', desc: sd, centerUniv: starPos, radius: sd.radius }));
  engine.addSystem(F.sky(engine, { id: 1, seed: 5, skySeed: +(p.seed || 7), star: sd }));
  const planet = { id: 'p', kind: 'planet', radius: 2.2e6, centerUniv: new THREE.Vector3(+(p.px || 0), -2.35e6, -2.0e6), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, 2.2, 0.1)), velUniv: new THREE.Vector3(), parts: {},
    desc: { id: 'p', seed: 9, type: p.ptype || 'terran', radius: 2.2e6, terrain: { amplitude: 8000, seaLevel: 2400, continents: 0.5 }, climate: { temp: 0.55, ice: 0.3 }, atmosphere: ATM, clouds: { coverage: 0.5, color: [1, 1, 1], speed: 1 }, ocean: { color: [0.03, 0.22, 0.32], deep: [0.004, 0.035, 0.12] }, rings: null } };
  planet.parts.farbody = engine.addSystem(F.farbody(engine, planet));
  const kind = p.kind || 'ring';
  const R = +(p.R || 520);
  const pos = p.pos ? p.pos.split(',').map(Number) : [-0.35 * R, 0.25 * R, -(+(p.dist || 3.3)) * R];
  const st = F.station(engine, { desc: { seed: +(p.sseed || 7), kind, radius: R }, centerUniv: new THREE.Vector3(...pos), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(+(p.ex != null ? p.ex : -0.6), +(p.ey != null ? p.ey : 0.5), +(p.ez != null ? p.ez : 0.3))) });
  st.bodyRef = null;
  st.setBounce(new THREE.Vector3(0, -0.76, -0.65), [0.06, 0.11, 0.2]);
  if (p.spin != null) st.spin = +p.spin;
  engine.addSystem(st);
  window.__station = st;
  if (p.cam === 'near') { engine.camPos.set(...(p.cp || `${-0.35 * R},${0.3 * R},${-1.2 * R}`).split(',').map(Number)); engine.camQuat.setFromEuler(new THREE.Euler(+(p.cpitch || 0), +(p.cyaw || 0), 0, 'YXZ')); }
});

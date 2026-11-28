// D2 dev scene: farbody / gas giant / rings.   node build.mjs d2_planets && node tools/shot.mjs dev/d2_planets --q "scene=gas" --out shots/d2_gas.png
// scene=gas | rocky | types | both     sun=x,y,z (direction FROM the camera TO the star)   yaw/pitch (deg)   fov
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installSky } from './index.js';

const ATM_EARTH = { height: 9e4, pressure: 1, rayleigh: [5.8e-6, 13.5e-6, 33.1e-6], mie: 3e-6, mieG: 0.76, scaleH: { r: 8000, m: 1200 }, tint: [0.5, 0.7, 1] };

boot(async (engine, p) => {
  installSky(engine);
  const F = engine.factories;
  const scene = p.scene || 'gas';
  const sun = (p.sun || '0.75,0.3,0.45').split(',').map(Number);
  const sunDir = new THREE.Vector3(sun[0], sun[1], sun[2]).normalize();
  engine.camPos.set(0, 0, 0);
  const yaw = +(p.yaw || 0) * Math.PI / 180, pitch = +(p.pitch || 0) * Math.PI / 180;
  engine.camQuat.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  engine.fov = +(p.fov || 55);

  const sd = { cls: 'G', temperature: 5800, radius: 1e8, color: [1, 0.94, 0.82], power: 3, refDist: 1.5e10, luminosity: 1 };
  const starPos = sunDir.clone().multiplyScalar(+(p.sd || 2.0e10));
  engine.addSystem(F.star(engine, { id: 'star', kind: 'star', desc: sd, centerUniv: starPos, radius: sd.radius }));
  engine.addSystem(F.sky(engine, { id: 1, seed: 5, skySeed: +(p.seed || 11), star: sd }));

  const add = (b) => {
    const parts = {};
    b.parts = parts;
    if (p.fakeplanet) parts.planet = { pending: () => 0 };   // simulate a loaded real Planet -> farbody auto cross-fade
    if (b.desc.type === 'gas') parts.gasgiant = engine.addSystem(F.gasgiant(engine, b)); else parts.farbody = engine.addSystem(F.farbody(engine, b));
    if (b.desc.rings && !p.noringmesh) parts.rings = engine.addSystem(F.rings(engine, b));
    return b;
  };
  const mk = (id, type, R, pos, extra = {}) => ({ id, kind: 'planet', radius: R, centerUniv: pos, quat: new THREE.Quaternion(), velUniv: new THREE.Vector3(),
    desc: { id, seed: extra.seed || 7, type, radius: R, terrain: { amplitude: 9000, seaLevel: extra.ocean ? 2400 : null, continents: 0.5 }, climate: { temp: 0.55, humidity: 0.5, ice: 0.3, volcanism: type === 'lava' ? 1 : 0, life: 0.5 }, atmosphere: null, clouds: null, ocean: null, rings: null, ...extra } });

  if (p.churn) {
    // lifecycle test: create + step + dispose every D2 object repeatedly; GPU resource counts must not grow
    let m0 = null;
    for (let i = -1; i < 6; i++) {
      if (i === 0) m0 = { g: engine.renderer.info.memory.geometries, t: engine.renderer.info.memory.textures };   // after one warm-up lap (post targets etc. exist)
      const sys = [];
      const gb = mk('cg' + i, 'gas', 5e7, new THREE.Vector3(0, 0, -2.5e8), { rings: { inner: 7e7, outer: 1.3e8, color: [0.8, 0.7, 0.6], opacity: 0.8, seed: 3 } });
      const rb = mk('cr' + i, 'terran', 2e6, new THREE.Vector3(1e7, 0, -4e7), { atmosphere: ATM_EARTH });
      sys.push(F.gasgiant(engine, gb), F.rings(engine, gb), F.farbody(engine, rb), F.belt(engine, { desc: { inner: 1e10, outer: 2e10, seed: i }, centerUniv: new THREE.Vector3() }), F.sky(engine, { skySeed: 100 + i }), F.star(engine, { desc: sd, centerUniv: new THREE.Vector3(0, 0, 1e10) }));
      sys.forEach((s) => engine.addSystem(s));
      engine.step(1 / 60, true); engine.step(1 / 60, true);
      sys.forEach((s) => { engine.removeSystem(s); s.dispose(); });
    }
    engine.renderer.info.autoReset = false;
    window.__churn = { before: m0, after: { g: engine.renderer.info.memory.geometries, t: engine.renderer.info.memory.textures } };
  }
  if (scene === 'gas' || scene === 'both') {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, 0, 0.5));
    const gd = +(p.gdist || 1);
    const b = mk('g1', 'gas', 5e7, new THREE.Vector3(2.5e7 * gd, -4e6 * gd, -2.7e8 * gd), {
      seed: +(p.gseed || 21), gasPalette: p.gpal != null ? +p.gpal : undefined, rings: p.norings ? null : { inner: 7.2e7, outer: 1.4e8, tilt: 0, color: [0.82, 0.72, 0.58], opacity: 0.85, seed: +(p.rseed || 5) },
      atmosphere: { height: 3e6, rayleigh: [1e-6, 1.4e-6, 2e-6], mie: 1e-6, scaleH: { r: 5e5, m: 2e5 } }, climate: { temp: +(p.temp || 0.6) } });
    b.quat.copy(q);
    add(b);
  }
  if (scene === 'rocky' || scene === 'both') {
    const type = p.type || 'terran';
    const b = mk('r1', type, 2.2e6, new THREE.Vector3(scene === 'both' ? -6e7 : 0, scene === 'both' ? 2.5e7 : 0, scene === 'both' ? -1.7e8 : -1.1e7 * +(p.dist || 1)), {
      atmosphere: type === 'barren' || type === 'lava' && 0 ? null : ATM_EARTH, clouds: type === 'terran' || type === 'ocean' || type === 'jungle' ? { coverage: 0.5, color: [0.95, 0.96, 0.98], speed: 1 } : null,
      ocean: type === 'terran' || type === 'ocean' || type === 'jungle' ? { color: [0.03, 0.22, 0.32], deep: [0.004, 0.035, 0.12] } : null });
    b.quat.setFromEuler(new THREE.Euler(0.2, 0.8, 0.1));
    add(b);
  }
  if (p.handover) {
    // World-style naive dispose while a (fake) real Planet is still loading: the farbody must linger, cross-fade, then free itself
    const b = mk('h1', 'terran', 2.2e6, new THREE.Vector3(0, 0, -3.6e7), { atmosphere: ATM_EARTH, clouds: { coverage: 0.5, color: [1, 1, 1], speed: 1 }, ocean: { color: [0.03, 0.22, 0.32], deep: [0.004, 0.035, 0.12] } });
    b.parts = { planet: { pending: () => (engine.frame < 20 ? 1 : 0) } };
    const fb = F.farbody(engine, b); engine.addSystem(fb); b.parts.farbody = fb;
    let n = 0;
    engine.addSystem({ update() { if (++n === 5) { engine.removeSystem(fb); fb.dispose(); window.__handover = { sysAfterDispose: engine.systems.length, kids: engine.scene.children.length }; } } });
    window.__fb = fb;
  }
  if (scene === 'types') {
    const types = ['terran', 'ocean', 'desert', 'ice', 'lava', 'jungle', 'crystal', 'toxic', 'barren'];
    types.forEach((t, i) => {
      const gx = (i % 3) - 1, gy = 1 - Math.floor(i / 3);
      const wet = t === 'terran' || t === 'ocean' || t === 'jungle';
      const atm = t === 'barren' || t === 'ice' ? null : ATM_EARTH;
      const b = mk('t' + i, t, 2.2e6, new THREE.Vector3(gx * 1.0e7, gy * 7.5e6, -4.8e7), {
        seed: 100 + i * 17, atmosphere: atm, clouds: (wet || t === 'toxic') ? { coverage: 0.5, color: t === 'toxic' ? [0.8, 0.85, 0.34] : [0.95, 0.96, 0.98], speed: 1 } : null,
        ocean: wet ? { color: [0.03, 0.22, 0.32], deep: [0.004, 0.035, 0.12] } : null });
      b.quat.setFromEuler(new THREE.Euler(0.25, i * 0.7, 0.1));
      add(b);
    });
  }
});

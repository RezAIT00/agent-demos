// WP-C dev scene: atmosphere (+ later ocean / clouds) over a stub planet.
// params: atm=earth|mars|teal|violet|toxic|amber|ice  R=2.4e6  alt=400000  pitch=-30 yaw=0  sunel=30 sunaz=0  exp=0.5  seed=1
//         ocean=1 clouds=1 (when available)  rot=0 (planet rotation, radians)  t=0 (extra sim time before shot via frames)
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { LAYER_FAR_ONLY } from '../core/engine.js';
import { mulberry32 } from '../core/rng.js';
import { installAtmosphere, ATMOS_PRESETS } from './index.js';
import { StubPlanet } from './stub.js';

const D2R = Math.PI / 180;
const PALETTES = {
  earth: [[0.07, 0.20, 0.05], [0.20, 0.17, 0.08], [0.30, 0.28, 0.26], [0.9, 0.92, 0.95]],
  mars: [[0.30, 0.13, 0.06], [0.36, 0.20, 0.10], [0.30, 0.20, 0.15], [0.7, 0.6, 0.55]],
  teal: [[0.05, 0.22, 0.20], [0.12, 0.30, 0.25], [0.25, 0.28, 0.32], [0.85, 0.95, 1.0]],
  violet: [[0.18, 0.05, 0.22], [0.28, 0.12, 0.30], [0.30, 0.22, 0.35], [0.95, 0.85, 1.0]],
  toxic: [[0.22, 0.26, 0.03], [0.30, 0.28, 0.06], [0.28, 0.24, 0.12], [0.8, 0.85, 0.5]],
  amber: [[0.35, 0.18, 0.05], [0.42, 0.25, 0.10], [0.35, 0.25, 0.18], [0.9, 0.8, 0.6]],
  ice: [[0.55, 0.62, 0.7], [0.65, 0.72, 0.8], [0.7, 0.75, 0.82], [0.95, 0.97, 1.0]],
};

boot(async (engine, p) => {
  const num = (k, d) => (p[k] != null ? +p[k] : d);
  installAtmosphere(engine);
  const preset = p.atm || 'earth';
  const R = num('R', 2.4e6);
  const atm = { ...(ATMOS_PRESETS[preset] || ATMOS_PRESETS.earth) };
  const desc = {
    id: 'c-test', name: 'Test', kind: 'planet', type: 'terran', radius: R, seed: num('seed', 1),
    terrain: { seaLevel: p.ocean === '0' ? null : 0 },
    atmosphere: atm,
    ocean: p.ocean === '0' ? null : { color: [0.05, 0.35, 0.45], deep: [0.01, 0.06, 0.15], clarity: 0.6, foam: 0.5 },
    clouds: p.clouds === '0' ? null : { coverage: num('cov', 0.5), altitude: 2500, thickness: 2200, color: [1, 1, 1], speed: 1 },
  };
  const body = { id: 'c-test', kind: 'planet', desc, centerUniv: new THREE.Vector3(0, 0, 0), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(num('tilt', 80) * D2R, num('rot', 0), 0, 'XYZ')), radius: R, parts: {} };
  engine.world = { bodies: [body] };

  // lighting convention
  engine.sunColor.set(3.0, 2.9, 2.7);
  engine.post.exposure = num('exp', 0.5);

  // camera: sits on +Y above the planet, local frame: up=+Y, north=-Z, east=+X
  const alt = num('alt', 400000), pitch = num('pitch', -30) * D2R, yaw = num('yaw', 0) * D2R;
  engine.camPos.set(0, R + alt, 0);
  engine.camQuat.setFromEuler(new THREE.Euler(pitch, -yaw, 0, 'YXZ'));
  engine.fov = num('fov', 60);

  // sun
  const sunel = num('sunel', 30) * D2R, sunaz = (num('sunaz', 0) + num('yaw', 0)) * D2R;
  engine.sunDirUniv.set(Math.cos(sunel) * Math.sin(sunaz), Math.sin(sunel), -Math.cos(sunel) * Math.cos(sunaz)).normalize();

  // star disk drawn like WP-D2 does it: transparent additive, renderOrder 50, far layer (so the atmosphere's SKY_SUN pass must tint it)
  const sun = new THREE.Mesh(new THREE.SphereGeometry(7e8, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(8000, 7400, 6600), transparent: true, blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, toneMapped: false }));
  sun.renderOrder = 50; sun.layers.set(LAYER_FAR_ONLY);
  engine.scene.add(sun);
  // stars
  const rnd = mulberry32(77), n = 3000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z), m = Math.pow(rnd(), 6) * 14 + 1.2, tt = rnd();
    pos.set([r * Math.cos(a) * 1e12, z * 1e12, r * Math.sin(a) * 1e12], i * 3);
    col.set([m * (0.8 + 0.4 * tt), m * 0.95, m * (1.2 - 0.4 * tt)], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  sg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e13);
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, depthWrite: false, toneMapped: false }));
  stars.layers.set(LAYER_FAR_ONLY); stars.frustumCulled = false; stars.renderOrder = -1000;
  engine.scene.add(stars);
  engine.addSystem({ order: 80, sync(e) { sun.position.copy(e.sunDirUniv).multiplyScalar(1.5e11).sub(e.origin); } });

  // planet pieces
  const stub = new StubPlanet(engine, body, { colors: PALETTES[preset] || PALETTES.earth, seed: num('seed', 1), ocean: p.ocean !== '0', dbg: num('sdbg', 0) });
  engine.addSystem(stub);
  const parts = body.parts;
  const f = engine.factories;
  const T0 = performance.now(); // dev-only timing (never used in simulation / visuals)
  parts.atmosphere = f.atmosphere && f.atmosphere(engine, body);
  if (p.timing) window.__timing = { atmosphereMs: +(performance.now() - T0).toFixed(1) };
  if (parts.atmosphere) {
    engine.addSystem(parts.atmosphere);
    if (p.dbg === 'nosky') { parts.atmosphere.skyAdd.visible = false; parts.atmosphere.skyMul.visible = false; }
    if (p.dbg === 'nomul') parts.atmosphere.skyMul.visible = false;
    if (p.dbg === 'noadd') parts.atmosphere.skyAdd.visible = false;
  }
  if (p.dbg === 'black') for (const k of ['uStubC0', 'uStubC1', 'uStubC2', 'uStubC3']) stub.U[k].value.set(0, 0, 0);
  if (f.ocean && desc.ocean) { parts.ocean = f.ocean(engine, body); if (parts.ocean) engine.addSystem(parts.ocean); }
  const T1 = performance.now();
  if (f.clouds && desc.clouds) { parts.clouds = f.clouds(engine, body); if (parts.clouds) engine.addSystem(parts.clouds); }
  if (p.timing) window.__timing.cloudsMs = +(performance.now() - T1).toFixed(1);
});

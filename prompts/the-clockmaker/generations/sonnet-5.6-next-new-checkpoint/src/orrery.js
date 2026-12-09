// The tiny solar system held between the spokes of the balance wheel.
import * as THREE from 'three';
import { makeMaterial, FRAG_GEM, FRAG_METAL } from './shaders.js';
import { torus, lathe, sphere, facetGem, tube, merge, xf, cyl, extrude, circle, cycloidWheel, pinion, FIN } from './geo.js';
import { buildPlanet } from './planet.js';

const DEG = Math.PI / 180;
// orbit radius (mm), body radius (mm), gem type, screen angle at the first frame (degrees)
export const BODIES = {
  mercury: { orbit: 1.12, r: 0.215, gem: 0, at: 30 },
  venus:   { orbit: 1.56, r: 0.31, gem: 1, at: 160 },
  earth:   { orbit: 2.06, r: 0.40, gem: 2, at: 236 },
  mars:    { orbit: 2.55, r: 0.30, gem: 4, at: 296 },
  jupiter: { orbit: 3.05, r: 0.61, gem: 5, at: 128 },
  saturn:  { orbit: 3.55, r: 0.45, gem: 6, at: 346 },
  uranus:  { orbit: 3.95, r: 0.41, gem: 7, at: 196 },
  neptune: { orbit: 4.22, r: 0.40, gem: 8, at: 46 },
};
export const PLANE_Y = 0.20;            // orbit rings
export const SUN_Y = 0.55, SUN_R = 0.60;
export const bodyY = (b) => PLANE_Y + 0.16 + b.r;

const gemMats = new Map();
function gemMat(type, domain) {
  const k = type + ':' + domain;
  if (!gemMats.has(k)) gemMats.set(k, makeMaterial(FRAG_GEM, { uGem: type, uSpin: 0 }, { domain }));
  return gemMats.get(k);
}
const metal = (color, rough, domain, pat = 0, arg = new THREE.Vector4(1, 0, 1, 1)) =>
  makeMaterial(FRAG_METAL, { uColor: new THREE.Vector3(...color), uRough: rough, uPat: pat, uPatArg: arg, uCoat: 0, uWear: 0 }, { domain });

export function buildOrrery(domain, planetDomain, restAngle, ruby) {
  const group = new THREE.Group();
  const rose = metal([0.98, 0.66, 0.48], 0.14, domain);
  const gold = metal([1.0, 0.74, 0.32], 0.13, domain);
  const goldTurned = metal([1.0, 0.74, 0.32], 0.24, domain, 7, new THREE.Vector4(0.6, 0, 1, 1));
  const parts = [];
  // finely turned, unmarked rings, one per orbit
  const ringsG = [];
  for (const k in BODIES) {
    const o = BODIES[k].orbit;
    ringsG.push(lathe([[o - 0.015, PLANE_Y - 0.01], [o + 0.015, PLANE_Y - 0.01], [o + 0.017, PLANE_Y], [o + 0.008, PLANE_Y + 0.01], [o - 0.008, PLANE_Y + 0.01], [o - 0.017, PLANE_Y], [o - 0.015, PLANE_Y - 0.01]], 220));
  }
  const rings = new THREE.Mesh(merge(ringsG), rose);
  group.add(rings);

  // the citrine sun on its fluted gold collet
  const sun = new THREE.Mesh(sphere(SUN_R, 72, 48), gemMat(9, domain));
  sun.position.y = SUN_Y;
  group.add(sun);
  const bezel = [lathe([[0.30, 0.05], [0.74, 0.05], [0.76, 0.12], [0.70, 0.30], [0.63, 0.36], [0.55, 0.30], [0.30, 0.2], [0.30, 0.05]], 96)];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    bezel.push(tube([[0.62 * Math.cos(a), 0.26, 0.62 * Math.sin(a)], [0.66 * Math.cos(a), 0.46, 0.66 * Math.sin(a)], [0.50 * Math.cos(a), 0.66, 0.50 * Math.sin(a)]], 0.024, 8));
  }
  group.add(new THREE.Mesh(merge(bezel), gold));

  // the visible end of the orrery's own gearing, round the sun's collet: the Saturn wheel (142 teeth,
  // turned by 14 leaves) under the Uranus wheel (127 teeth, turned by 10), the counts of train.js
  const steel = metal([0.62, 0.63, 0.66], 0.16, domain);
  const spinners = [], studs = [];
  const stage = (name, pinName, zw, zp, rw, y, screenAt, mat) => {
    const m = (2 * rw) / zw, d = rw + (m * zp) / 2, phi = screenAt * DEG - restAngle;
    const wheel = new THREE.Mesh(extrude(cycloidWheel(zw, m, { steps: 4 }), [circle(0.68, 120)], { h: 0.028, y: -0.014, b: m * 0.18, bk: 2 }), mat);
    wheel.position.y = y;
    const leaves = new THREE.Mesh(extrude(pinion(zp, m, { steps: 6 }), [], { h: 0.032, y: -0.016, b: m * 0.16, bk: 2 }), steel);
    const px = d * Math.cos(phi), pz = d * Math.sin(phi);
    leaves.position.set(px, y, pz);
    studs.push(xf(cyl(0.022, y + 0.03 - 0.12, 10, 0.006), { p: [px, (y + 0.03 + 0.12) / 2, pz] }));
    const jewel = new THREE.Mesh(sphere(0.032, 20, 14), ruby);
    jewel.position.set(px, y + 0.036, pz);
    wheel.userData = { gear: name, focus: wheel };
    leaves.userData = { gear: pinName, focus: leaves };
    group.add(wheel, leaves, jewel);
    spinners.push({ name, wheel, leaves, zw, zp, phi });
  };
  stage('saturn', 'saturnI', 142, 14, 0.905, 0.190, 282, rose);
  stage('uranus', 'uranusI', 127, 10, 0.850, 0.226, 42, goldTurned);
  group.add(new THREE.Mesh(merge(studs), steel));

  const bodies = {};
  for (const [name, b] of Object.entries(BODIES)) {
    const arm = new THREE.Group();       // rotates about the sun
    const y = bodyY(b);
    // slender arm from the central tube out to the planet, and the pin that carries it
    const h = 0.03 + 0.012 * Object.keys(BODIES).indexOf(name);
    const stem = [
      tube([[0.3, h, 0], [b.orbit * 0.6, h, 0], [b.orbit - 0.05, h + 0.02, 0], [b.orbit, h + 0.08, 0], [b.orbit, y - b.r * 0.9, 0]], 0.022, 8),
      lathe([[0, y - b.r - 0.07], [b.r * 0.42, y - b.r - 0.04], [b.r * 0.46, y - b.r + 0.015], [b.r * 0.2, y - b.r + 0.03], [0, y - b.r + 0.03]], 24),
    ];
    const stemG = merge(stem);
    stemG.computeBoundingSphere();
    const lathePart = stemG;
    arm.add(new THREE.Mesh(lathePart, gold));
    const holder = new THREE.Group();
    holder.position.set(b.orbit, y, 0);
    arm.add(holder);
    let mesh = null;
    if (name !== 'earth') {
      mesh = new THREE.Mesh(sphere(b.r, 64, 48), gemMat(b.gem, domain));
      // gem shader works on the unit object direction, so the radius lives in the geometry
      holder.add(mesh);
    }
    bodies[name] = { arm, holder, mesh, def: b };
    group.add(arm);
  }

  // the Earth is the clockwork planet itself
  const earth = buildPlanet(planetDomain);
  const earthTilt = new THREE.Group();
  earthTilt.add(earth.root);
  earth.root.scale.setScalar(BODIES.earth.r);
  bodies.earth.holder.add(earthTilt);

  // moonstone Moon on its own arm
  const moonArm = new THREE.Group();
  const moonMesh = new THREE.Mesh(sphere(0.105, 40, 28), gemMat(3, domain));
  moonMesh.position.set(0.62, 0.09, 0);
  moonArm.add(moonMesh, new THREE.Mesh(tube([[0.0, -0.45, 0], [0.3, -0.45, 0], [0.58, -0.22, 0], [0.62, 0.0, 0]], 0.011, 6), gold));
  bodies.earth.holder.add(moonArm);

  // Jupiter's four moons
  const jm = new THREE.Group();
  [[0.70, 0.5, 0.055], [0.78, 2.6, 0.047], [0.86, 4.1, 0.065], [0.95, 5.6, 0.060]].forEach(([r, a, s], i) => {
    const m = new THREE.Mesh(sphere(s, 24, 16), gemMat(i % 2 ? 1 : 3, domain));
    m.position.set(r * Math.cos(a), -0.02 + i * 0.02, r * Math.sin(a));
    jm.add(m, new THREE.Mesh(tube([[0, -0.42 + i * 0.012, 0], [r * 0.7 * Math.cos(a), -0.3, r * 0.7 * Math.sin(a)], [r * Math.cos(a), -0.02 + i * 0.02 - s, r * Math.sin(a)]], 0.006, 5), gold));
  });
  bodies.jupiter.holder.add(jm);

  // Saturn's gold rings, finely turned
  const ringGroup = new THREE.Group();
  const ring = (a, b2) => lathe([[a, -0.006], [b2, -0.006], [b2 + 0.004, 0], [b2, 0.006], [a, 0.006], [a - 0.004, 0], [a, -0.006]], 128);
  ringGroup.add(new THREE.Mesh(merge([ring(0.50, 0.635), ring(0.66, 0.77)]), goldTurned));
  ringGroup.rotation.set(0.42, 0, 0.2);
  bodies.saturn.holder.add(ringGroup);
  // Uranus: one thin tilted hoop, Neptune: a hoop and a pearl moon
  const hoop = new THREE.Mesh(torus(0.48, 0.008, 100, 6), rose);
  hoop.rotation.set(1.5, 0, 0.25);
  bodies.uranus.holder.add(hoop);
  const nm = new THREE.Mesh(sphere(0.045, 24, 16), gemMat(1, domain));
  nm.position.set(0.45, 0.16, 0.24);
  bodies.neptune.holder.add(nm);

  const earthMats = earth.mats;

  // names for explore mode: each wheel knows which arbor of the train turns it
  const tag = (obj, name, focus) => obj.traverse((o) => { if (o.isMesh && !o.userData.gear) { o.userData.gear = name; o.userData.focus = focus; } });
  tag(earth.root, 'planetDay', earth.root);
  tag(moonArm, 'moon', moonMesh);
  for (const [name, o] of Object.entries(bodies)) tag(o.arm, name, o.holder);

  // angles: radians in the plane (x, z); restAngle is the balance angle at the first frame
  function update(s) {
    for (const [name, o] of Object.entries(bodies)) {
      const a = o.def.at * DEG - restAngle + (s.orbit ? s.orbit[name] : 0);
      o.arm.rotation.y = -a;
    }
    // keep the planet axis fixed in space while its arm goes round
    const ea = BODIES.earth.at * DEG - restAngle + (s.orbit ? s.orbit.earth : 0);
    earthTilt.rotation.set(0, 0, 0);
    earthTilt.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ea);
    if (s.earthAxis) earthTilt.quaternion.multiply(s.earthAxis);
    earth.spin.rotation.y = s.earthSpin || 0;
    earthMats.surface.uniforms.uBlur.value = s.earthBlur || 0;
    earthMats.cloud.uniforms.uBlur.value = s.earthBlur || 0;
    moonArm.rotation.y = -(2.4 + (s.moon || 0)) + ea;
    for (const sp of spinners) {
      const th = s.orbit ? s.orbit[sp.name] : 0;
      sp.wheel.rotation.y = -th;
      // the leaves sit in the wheel's tooth gaps
      let u = (((sp.phi - th) * sp.zw) / (2 * Math.PI)) % 1;
      if (u < 0) u += 1;
      sp.leaves.rotation.y = -(sp.phi + Math.PI - (0.5 - u) * ((2 * Math.PI) / sp.zp));
    }
    jm.rotation.y = ea * 0;
    sun.rotation.y = 0.3;
  }

  return { group, bodies, earth, earthTilt, sun, update };
}

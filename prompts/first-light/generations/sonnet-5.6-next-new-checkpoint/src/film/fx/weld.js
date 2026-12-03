// The opening hero effect: welding arc, spark shower, cooling bead and vapour.
import * as THREE from 'three';
import { createSparks, coneDir } from './sparks.js';
import { rng, noise, clamp, smooth } from '../util.js';

// When the torch is lit.
export const weldOn = (t) => smooth(-2.0, -1.9, t) * (1 - smooth(11.6, 11.7, t));

// Arc brightness: a restless but narrow flicker (never a full-screen strobe).
export const arcFlicker = (t) =>
  clamp(0.9 + 0.17 * noise(t * 31, 3) + 0.1 * noise(t * 73, 9) + 0.12 * noise(t * 7.3, 21), 0.55, 1.3);

const BEAD_FRAG = /* glsl */ `
varying vec2 vUv; uniform float uTime, uOn;
float h(float x){ return fract(sin(x*91.17)*4375.5453); }
float n(float x){ float i=floor(x), f=fract(x); return mix(h(i),h(i+1.0),f*f*(3.0-2.0*f)); }
void main(){
  float s = vUv.x;                       // 0 at the arc, 1 at the cold end
  float y = vUv.y*2.0 - 1.0;
  float wob = (n(s*34.0)-0.5)*0.3;
  float across = 1.0 - smoothstep(0.2, 0.78, abs(y + wob));
  float ripple = 0.72 + 0.28*sin(s*210.0 + y*y*5.0) + (n(s*90.0 + y*7.0)-0.5)*0.35;
  float heat = exp(-s*5.2);
  vec3 col = mix(vec3(0.42,0.022,0.0), vec3(1.0,0.27,0.025), smoothstep(0.04,0.35,heat));
  col = mix(col, vec3(1.0,0.72,0.38), smoothstep(0.45,0.95,heat));
  float I = heat*7.0 + exp(-s*1.6)*0.35;
  float pool = exp(-s*s*900.0)*10.0;
  float a = across*ripple*(1.0 - smoothstep(0.85,1.0,s));
  gl_FragColor = vec4((col*I + vec3(1.0,0.85,0.65)*pool) * a * uOn, 1.0);
}`;

export function createWeld({ world, seed, applyWorld }) {
  const rand = rng(seed * 977 + 11);
  const anchor = world.anchors.weld;
  const frameAt = (() => {
    const cache = new Map();
    return (t) => {
      const key = Math.round(clamp(t, 0, 40) * 20);
      let f = cache.get(key);
      if (!f) {
        applyWorld(key / 20);
        const m = anchor.matrixWorld;
        const p = new THREE.Vector3().setFromMatrixPosition(m);
        const s = new THREE.Vector3(), n = new THREE.Vector3(), w = new THREE.Vector3();
        m.extractBasis(s, n, w);
        f = { p, s: s.normalize(), n: n.normalize(), w: w.normalize() };
        cache.set(key, f);
      }
      return f;
    };
  })();

  const sparks = [];
  const emit = (birth, f, dir, speed, life, width, bright) => {
    sparks.push({
      o: f.p.clone().addScaledVector(f.n, 0.012),
      v: dir.multiplyScalar(speed),
      n: f.n,
      birth, life, width, bright,
    });
  };

  // steady shower
  const END = 11.65;
  const RATE = 520;
  for (let t = -1.8; t < END; t += 1 / RATE) {
    const f = frameAt(t);
    const axis = f.n.clone().multiplyScalar(0.62).addScaledVector(f.s, 0.42).addScaledVector(f.w, 0.5).normalize();
    const fast = rand();
    const dir = coneDir(rand, axis, rand() < 0.75 ? 0.8 : 1.6);
    const speed = 0.25 + Math.pow(fast, 2.6) * 3.6;
    emit(t + rand() / RATE, f, dir, speed, 0.16 + rand() * rand() * 1.0, 0.0009 + rand() * 0.0017, 0.45 + rand() * 0.8);
  }
  // spatter bursts, with a big one right at the top of the film
  const bursts = [-0.12, 0.36, 0.92, 1.41, 1.77, 2.3, 2.72, 3.35, 3.9, 4.52, 5.3, 6.2, 7.0, 8.1, 9.0];
  bursts.forEach((bt, i) => {
    const f = frameAt(bt);
    const axis = coneDir(rand, f.n.clone().addScaledVector(f.s, 0.35).normalize(), 0.7);
    const count = i < 2 ? 190 : 110;
    for (let k = 0; k < count; k++) {
      const dir = coneDir(rand, axis, 0.75);
      emit(bt + rand() * 0.05, f, dir, 0.8 + rand() * 3.8, 0.25 + rand() * 0.9, 0.0008 + rand() * 0.0021, 0.8 + rand());
    }
  });
  // slow molten beads that hang near the work
  for (let t = -2; t < END; t += 0.055) {
    const f = frameAt(t);
    const dir = coneDir(rand, f.n.clone(), 1.4);
    emit(t, f, dir, 0.05 + rand() * 0.22, 1.1 + rand() * 1.8, 0.0022 + rand() * 0.0032, 0.35 + rand() * 0.4);
  }

  const sparkMesh = createSparks(sparks, { drag: 0.55 });

  // cooling bead trailing the torch
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  const beadLen = 1.5, beadW = 0.074;
  const geo = new THREE.PlaneGeometry(beadLen, beadW, 60, 1);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i);
    uv.setX(i, 1 - u); // x = +len/2 is the arc end
    p.setXYZ(i, -beadLen + beadLen * u + 0.015, -0.011, (uv.getY(i) - 0.5) * beadW);
  }
  const beadMat = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: BEAD_FRAG,
    uniforms: { uTime: { value: 0 }, uOn: { value: 1 } },
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const bead = new THREE.Mesh(geo, beadMat);
  bead.frustumCulled = false;
  bead.renderOrder = 20;
  group.add(bead);

  // vapour drifting off the pool
  const puffs = [];
  for (let t = -2; t < END; t += 0.09) {
    const f = frameAt(t);
    const dir = coneDir(rand, f.n.clone().addScaledVector(f.s, -0.4).normalize(), 0.6);
    puffs.push({ o: f.p.clone(), v: dir.multiplyScalar(0.08 + rand() * 0.18), birth: t, life: 1.4 + rand(), r: 0.03 + rand() * 0.03, rot: rand() * 6.28 });
  }

  const arcPos = new THREE.Vector3(), n = new THREE.Vector3(), tmp = new THREE.Vector3();

  return {
    objects: [sparkMesh, group],
    sparkUniforms: sparkMesh.material.uniforms,
    frameAt,
    // per sample: t = frame time, ts = sub-frame time
    update(t, ts, glows, lights) {
      const on = weldOn(ts);
      sparkMesh.material.uniforms.uTime.value = ts;
      sparkMesh.visible = t < 13.5;
      group.matrix.copy(anchor.matrixWorld);
      group.matrixWorldNeedsUpdate = true;
      beadMat.uniforms.uTime.value = ts;
      beadMat.uniforms.uOn.value = on * 0.9 + (t < 13.5 ? 0.1 : 0);
      group.visible = t < 13.5;
      arcPos.setFromMatrixPosition(anchor.matrixWorld);
      n.setFromMatrixColumn(anchor.matrixWorld, 1).normalize();
      const fl = arcFlicker(ts) * on;
      if (on > 0) {
        tmp.copy(arcPos).addScaledVector(n, 0.02);
        glows.add(tmp, 0.7, 0.84, 1.0, 9 * fl, 0.062 * (0.9 + 0.2 * noise(ts * 53, 5)), 1, noise(ts * 19, 2) * 0.35, 0.06);
        glows.add(tmp, 0.45, 0.62, 1.0, 0.22 * fl, 0.3, 0, 0, 0.12);
        glows.add(tmp, 1.0, 0.45, 0.12, 0.06 * fl, 0.6, 0, 0, 0.2);
        for (const q of puffs) {
          const age = ts - q.birth;
          if (age < 0 || age > q.life) continue;
          const k = age / q.life;
          tmp.copy(q.o).addScaledVector(q.v, age).addScaledVector(n, 0.04);
          const warm = Math.exp(-age * 3.5);
          glows.add(tmp, 0.22 + warm * 0.8, 0.27 + warm * 0.28, 0.4, 0.045 * Math.sin(Math.PI * k) * (0.5 + warm), q.r + age * 0.13, 2, q.rot + age * 0.4, 0.05);
        }
      }
      tmp.setFromMatrixColumn(anchor.matrixWorld, 0).normalize();
      lights.weld.position.copy(arcPos).addScaledVector(n, 0.8).addScaledVector(tmp, -0.2);
      lights.weld.color.setRGB(0.78, 0.82, 1.0);
      lights.weld.intensity = 0.4 * fl;
      lights.weld.distance = 40;
      return fl;
    },
    sparkMesh,
  };
}

// WP-F DEV-ONLY stub universe: a star, one noisy planet (sphere + a local high-res ground patch that follows the camera), a sky dome and a star field.
// Provides engine.world (fake) so the player can be flown/landed with no other WP present. Never imported by the game.
import * as THREE from 'three';
import { LAYER_FAR_ONLY } from '../core/engine.js';
import { mulberry32 } from '../core/rng.js';
import { makeBody, makeFakeWorld, testAtmosphere, densityAt } from './fake-world.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
function h3(x, y, z) { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function vn(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(ix, iy, iz), h3(ix + 1, iy, iz), ux), l(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), ux), uy),
    l(l(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), ux), l(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), ux), uy), uz);
}
/** unit direction -> metres above radius. Continents + ridged mountains + ~12 octaves of detail. */
export function stubHeight(x, y, z, octaves = 12) {
  let f = 1.7, a = 1, s = 0, norm = 0;
  for (let o = 0; o < octaves; o++) {
    let n = vn(x * f + 13.1 * o, y * f - 7.7 * o, z * f + 3.3 * o);
    if (o > 1) n = 1 - Math.abs(n * 2 - 1);            // ridged
    s += n * a; norm += a; a *= 0.56; f *= 2.07;
  }
  const c = s / norm;                                    // ~0.3..0.75
  return (c - 0.44) * 9000;
}

export function makeStub(engine, opts = {}) {
  const R = opts.radius || 2.4e6;
  const body = makeBody({ id: 'stub', radius: R, gravity: opts.gravity || 9, atmosphere: opts.noAtmo ? null : testAtmosphere(1.0e5, 8000), rotationPeriod: opts.rot || 0 });
  body.centerUniv.set(0, 0, 0);
  const star = makeBody({ id: 'sun', kind: 'star', radius: 7e8, gravity: 0 });
  star.centerUniv.set(0.62, 0.30, 0.72).normalize().multiplyScalar(1.5e11);
  const world = makeFakeWorld([body, star]);
  engine.world = world;
  const inv = new Q4(), t0 = new V3(), t1 = new V3(), t2 = new V3(), pu = new V3(), tmp = new V3();
  const H = (d) => Math.max(stubHeight(d.x, d.y, d.z), 0);
  body.parts.planet = {
    terrain: { seaLevel: 0 },
    heightAt(dirLocal) { return stubHeight(dirLocal.x, dirLocal.y, dirLocal.z); },
    surfaceAt(pos, out = {}) {
      inv.copy(body.quat).invert();
      pu.copy(pos).sub(body.centerUniv); const d = pu.length(); pu.multiplyScalar(1 / d);
      t0.copy(pu).applyQuaternion(inv);
      const h = stubHeight(t0.x, t0.y, t0.z);
      const hs = Math.max(h, 0);
      if (!out.normal) { out.normal = new V3(); out.up = new V3(); }
      out.up.copy(pu);
      // normal from finite differences over ~12 m
      t1.crossVectors(pu, Math.abs(pu.y) < 0.9 ? tmp.set(0, 1, 0) : tmp.set(1, 0, 0)).normalize(); t2.crossVectors(pu, t1);
      const e = 12 / R;
      const dh1 = (hs - Math.max(sampleOff(t0, inv, pu, t1, e), 0)), dh2 = (hs - Math.max(sampleOff(t0, inv, pu, t2, e), 0));
      out.normal.copy(pu).addScaledVector(t1, dh1 / 12).addScaledVector(t2, dh2 / 12).normalize();
      out.groundAlt = d - (R + h); out.altitude = d - (R + hs); out.seaAlt = h < 0 ? d - R : null; out.biome = 0; out.onWater = h < 0;
      return out;
    },
  };
  const _s = new V3();
  function sampleOff(t0_, inv_, pu_, tdir, e) { _s.copy(pu_).addScaledVector(tdir, e).normalize().applyQuaternion(inv_); return stubHeight(_s.x, _s.y, _s.z); }
  const mkColor = (h, lat) => {
    if (h <= 0) return [0.02, 0.09, 0.2];
    if (h < 120) return [0.55, 0.5, 0.32];
    const t = Math.min(1, h / 2600);
    const ice = Math.max(0, Math.abs(lat) - 0.82) * 6;
    const base = [0.12 + 0.28 * t, 0.26 - 0.06 * t, 0.07 + 0.2 * t];
    const snow = Math.max(0, (h - 3200) / 600, ice);
    const k = Math.min(1, snow);
    return [base[0] + (0.9 - base[0]) * k, base[1] + (0.92 - base[1]) * k, base[2] + (0.95 - base[2]) * k];
  };
  // ---- planet sphere (below the patch) ----
  const sg = new THREE.IcosahedronGeometry(R, 6);
  const pa = sg.attributes.position, cols = new Float32Array(pa.count * 3);
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i) / R, y = pa.getY(i) / R, z = pa.getZ(i) / R, h = stubHeight(x, y, z, 7);
    const c = mkColor(h, y); cols[i * 3] = c[0]; cols[i * 3 + 1] = c[1]; cols[i * 3 + 2] = c[2];
    const r = R + Math.max(h, 0) - 350; pa.setXYZ(i, x * r, y * r, z * r);
  }
  sg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  sg.computeVertexNormals(); sg.computeBoundingSphere();
  const sphere = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  engine.scene.add(sphere);
  // ---- ground patch ----
  const NG = 96;
  const pg = new THREE.BufferGeometry();
  const ppos = new Float32Array((NG + 1) * (NG + 1) * 3), pcol = new Float32Array((NG + 1) * (NG + 1) * 3);
  const idx = [];
  for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { const a = j * (NG + 1) + i, b = a + 1, c = a + NG + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  pg.setIndex(idx);
  pg.setAttribute('position', new THREE.BufferAttribute(ppos, 3).setUsage(THREE.DynamicDrawUsage));
  pg.setAttribute('color', new THREE.BufferAttribute(pcol, 3).setUsage(THREE.DynamicDrawUsage));
  const patch = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));
  patch.visible = false;
  engine.scene.add(patch);
  const pc = new V3(), pcDir = new V3(), e1 = new V3(), e2 = new V3(), vtx = new V3(), dl = new V3(), ql = new Q4();
  const patchState = { half: 0, dir: new V3(), built: false };
  function rebuildPatch(dirU, half) {
    patchState.dir.copy(dirU); patchState.half = half; patchState.built = true;
    e1.crossVectors(dirU, Math.abs(dirU.y) < 0.9 ? tmp.set(0, 1, 0) : tmp.set(1, 0, 0)).normalize(); e2.crossVectors(dirU, e1);
    ql.copy(body.quat).invert();
    const step = (half * 2) / NG;
    const cH = Math.max(stubHeight(...dl.copy(dirU).applyQuaternion(ql).toArray()), 0);
    pc.copy(body.centerUniv).addScaledVector(dirU, R + cH);                  // patch origin (universe doubles)
    patch.userData.origin = pc.clone();
    for (let j = 0; j <= NG; j++) for (let i = 0; i <= NG; i++) {
      const ox = (i - NG / 2) * step, oy = (j - NG / 2) * step;
      pcDir.copy(dirU).multiplyScalar(R).addScaledVector(e1, ox).addScaledVector(e2, oy).normalize();
      dl.copy(pcDir).applyQuaternion(ql);
      const h = stubHeight(dl.x, dl.y, dl.z), hs = Math.max(h, 0);
      vtx.copy(body.centerUniv).addScaledVector(pcDir, R + hs).sub(pc);
      const k = (j * (NG + 1) + i) * 3;
      ppos[k] = vtx.x; ppos[k + 1] = vtx.y; ppos[k + 2] = vtx.z;
      const c = mkColor(h, dl.y);
      const n = 0.88 + 0.24 * h3(i * 7 + (j << 8), j * 13, 5);
      pcol[k] = c[0] * n; pcol[k + 1] = c[1] * n; pcol[k + 2] = c[2] * n;
    }
    pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
    pg.computeVertexNormals(); pg.computeBoundingSphere();
  }
  // ---- sun disc + stars + sky dome ----
  const sun = new THREE.Mesh(new THREE.SphereGeometry(7e8, 48, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(3000, 2600, 2000), toneMapped: false }));
  sun.position.copy(star.centerUniv); engine.scene.add(sun);
  const rng = mulberry32(99), sp = new Float32Array(3000 * 3), sc = new Float32Array(3000 * 3);
  for (let i = 0; i < 3000; i++) {
    const u = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.sqrt(1 - u * u), b = Math.pow(rng(), 6) * 6 + 0.4, t = rng();
    sp[i * 3] = r * Math.cos(a) * 1e12; sp[i * 3 + 1] = u * 1e12; sp[i * 3 + 2] = r * Math.sin(a) * 1e12;
    sc[i * 3] = b * (0.8 + 0.4 * t); sc[i * 3 + 1] = b * 0.9; sc[i * 3 + 2] = b * (1.2 - 0.4 * t);
  }
  const stg = new THREE.BufferGeometry();
  stg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); stg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const stars = new THREE.Points(stg, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, toneMapped: false }));
  stars.layers.set(LAYER_FAR_ONLY); stars.frustumCulled = false;
  engine.scene.add(stars);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { uUp: { value: new V3(0, 1, 0) }, uSun: { value: new V3(0, 0, -1) }, uDens: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `precision highp float; uniform vec3 uUp, uSun; uniform float uDens; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float up = dot(d, uUp); float sd = max(dot(d, uSun), 0.0);
        vec3 zen = vec3(0.07, 0.20, 0.65) * 3.0, hor = vec3(0.55, 0.72, 1.0) * 3.2;
        float t = pow(clamp(1.0 - abs(up), 0.0, 1.0), 4.0);
        vec3 c = mix(zen, hor, t) * (up > -0.04 ? 1.0 : 0.35);
        c += vec3(1.0, 0.8, 0.5) * (pow(sd, 24.0) * 1.5 + pow(sd, 600.0) * 40.0);
        gl_FragColor = vec4(c * uDens, 1.0); }`,
    side: THREE.BackSide, depthWrite: false, depthTest: false, transparent: false, toneMapped: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1e6, 24, 16), skyMat);
  sky.layers.set(LAYER_FAR_ONLY); sky.frustumCulled = false; sky.renderOrder = -10; sky.visible = false;
  engine.scene.add(sky);
  // ---- haze-less atmosphere rim for orbital views ----
  const rim = new THREE.Mesh(new THREE.SphereGeometry(R + 9e4, 96, 48), new THREE.ShaderMaterial({
    uniforms: { uSunV: { value: new V3() } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'precision highp float; uniform vec3 uSunV; varying vec3 vN; varying vec3 vV; void main(){ vec3 N=normalize(vN), V=normalize(vV); float f = pow(1.0-abs(dot(N,V)), 3.2); float l = smoothstep(-0.25, 0.5, dot(N, uSunV)); gl_FragColor = vec4(vec3(0.25,0.55,1.4)*f*l*2.2, 1.0); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, toneMapped: false,
  }));
  engine.scene.add(rim);

  const _cu = new V3(), _du = new V3(), _ci = new Q4();
  const sys = {
    order: 12,
    update(dt) {
      if (opts.rot) { const ang = (engine.time / opts.rot) * Math.PI * 2; body.quat.setFromAxisAngle(new V3(0, 1, 0), ang); }
      if (opts.drift) body.centerUniv.set(0, 0, 0).addScaledVector(new V3(1, 0, 0), opts.drift * engine.time);
      const cp = engine.camPos;
      _du.copy(star.centerUniv).sub(cp).normalize();
      engine.sunDirUniv.copy(_du);
    },
    sync(e) {
      // planet sphere + rim + sun placement
      e.rel(body.centerUniv, sphere.position); sphere.quaternion.copy(body.quat);
      e.rel(body.centerUniv, rim.position);
      e.rel(star.centerUniv, sun.position);
      _ci.copy(e.camQuat).invert();
      rim.material.uniforms.uSunV.value.copy(e.sunDirUniv).applyQuaternion(_ci);
      // patch follows the camera when low
      _cu.copy(e.camPos).sub(body.centerUniv); const dist = _cu.length(), alt = dist - R; _cu.multiplyScalar(1 / dist);
      const want = Math.min(Math.max(alt * 7, 900), 70000);
      const showPatch = alt < 160000;
      patch.visible = showPatch;
      if (showPatch) {
        const moved = patchState.built ? Math.acos(Math.min(1, patchState.dir.dot(_cu))) * R : 1e9;
        const ratio = want / (patchState.half || 1);
        if (!patchState.built || moved > patchState.half * 0.18 || ratio > 1.5 || ratio < 0.55) rebuildPatch(_cu.clone(), want);
        e.rel(patch.userData.origin, patch.position);
      }
      // sky dome follows the camera, fades with air density
      const dens = densityAt(body, alt);
      sky.visible = dens > 0.002;
      stars.visible = dens < 0.2;
      skyMat.uniforms.uDens.value = Math.min(1, dens * 1.6);
      skyMat.uniforms.uUp.value.copy(_cu).applyQuaternion(_ci);
      skyMat.uniforms.uSun.value.copy(e.sunDirUniv).applyQuaternion(_ci);
    },
  };
  engine.addSystem(sys, 12);
  return { body, star, world, sys, sphere, patch, rim, sky, R };
}

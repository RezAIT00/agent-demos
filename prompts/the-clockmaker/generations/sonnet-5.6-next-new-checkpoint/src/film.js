// Poses the world and camera for a film time and drives the renderer.
import * as THREE from 'three';
import { G } from './shaders.js';
import { World, PLANET_M } from './world.js';
import { cameraAt, setKeys } from './camera.js';
import { FILM_KEYS } from './keys.js';
import { smooth, clamp, spline } from './util.js';
import { FILM } from './timeline.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// tracks over the film: [t, value]
const EXPOSURE = [[0, 0.95], [4.7, 0.95], [5.4, 1.3], [6.2, 1.3], [7, 1.15], [9, 1.0], [11, 1.12], [13, 1.35], [15, 1.3], [17, 1.3], [18.5, 1.3], [19.6, 1.2], [21, 1.05], [25, 1.0], [34, 0.95], [40, 0.95]];
const SHUTTER = [[0, 1 / 400], [4.6, 1 / 400], [5.2, 1 / 600], [6.4, 1 / 400], [7, 1 / 120], [33, 1 / 120], [36, 1 / 300], [40, 1 / 400]];

export class Film {
  constructor(renderer, pipeline) {
    this.renderer = renderer;
    this.pipeline = pipeline;
    setKeys(FILM_KEYS);
    this.world = new World();
    pipeline.scene = this.world.scene;
    this.world.scene.add(pipeline.skyMesh);
    this.tmp = new THREE.Vector3();
  }

  // compile every colour and shadow program up front, so nothing stalls once the film runs
  async warmup() {
    const r = this.renderer;
    if (!r.compileAsync) return;
    try {
      r.setRenderTarget(this.pipeline.gbuf);
      await r.compileAsync(this.world.scene, this.pipeline.camera);
      const swapped = [];
      this.world.scene.traverse((o) => {
        if (o.isMesh && o.material.userData.depth) { swapped.push([o, o.material]); o.material = o.material.userData.depth; }
      });
      r.setRenderTarget(this.pipeline.shadowRT);
      const done = r.compileAsync(this.world.scene, this.pipeline.shadowCam);
      for (const [o, m] of swapped) o.material = m;
      await done;
    } catch (e) { console.warn(e); }
    r.setRenderTarget(null);
  }

  samplesFor(t) {
    if (t < 6.6 || t > 33) return 96;        // macro: shallow focus and the fastest motion
    if (t < 11) return 80;
    return 64;
  }

  // lighting of one domain: frame object, key direction in frame space, key colour, env weights
  domain(i, frameObj, key, color, env, glow) {
    const rot = new THREE.Matrix3().setFromMatrix4(frameObj.matrixWorld);
    const e = frameObj.matrixWorld.elements;
    rot.multiplyScalar(1 / Math.hypot(e[0], e[1], e[2]));
    G.uKeyDir.value[i].copy(key).applyMatrix3(rot).normalize();
    G.uKeyColor.value[i].copy(color);
    G.uEnvW.value[i].copy(env);
    G.uEnvRot.value[i].copy(rot).transpose();
    if (glow) {
      G.uGlowPos.value[i].copy(glow.pos).applyMatrix4(frameObj.matrixWorld);
      G.uGlowCol.value[i].copy(glow.color);
      G.uGlowRange.value[i] = glow.range * Math.hypot(e[0], e[1], e[2]);
    } else G.uGlowRange.value[i] = 0;
  }

  setupSample(t, stratum, opts = {}) {
    const w = this.world;
    w.pose(t, { stratum, ...opts.pose });
    w.root.matrix.identity();
    w.scene.updateMatrixWorld(true);
    const cam = opts.camera ? opts.camera(w.frames) : cameraAt(t, w.frames);
    // height of the camera above the town's ground, in town metres
    const em = w.watchB.orrery.earth.spin.matrixWorld.elements;
    const eyeW = cam.dir.clone().multiplyScalar(cam.d).add(cam.T);
    const alt = (eyeW.distanceTo(V(em[12], em[13], em[14])) / Math.hypot(em[0], em[1], em[2]) - 1) * PLANET_M;
    this.altitude = alt;
    w.watchB.orrery.earth.mats.cloud.uniforms.uFade.value = smooth(9000, 48000, alt);
    // the planet's gear rings rise out of its surface only once we are far enough that they cannot loom
    w.watchB.orrery.earth.ringsMesh.scale.setScalar(0.987 + 0.013 * smooth(9000, 52000, alt));
    w.watchB.orrery.earth.mats.surface.uniforms.uRim.value = smooth(1500, 40000, alt);
    const S = 10 / cam.d;
    w.root.matrix.makeScale(S, S, S).multiply(new THREE.Matrix4().makeTranslation(-cam.T.x, -cam.T.y, -cam.T.z));
    w.root.matrixWorldNeedsUpdate = true;
    w.scene.updateMatrixWorld(true);
    const eye = cam.dir.clone().multiplyScalar(10);

    // watch lighting: a warm key and the jewel-box studio, giving way to the evening sun
    const studioKey = V(-0.50, 0.70, 0.12).normalize();
    const studioCol = V(2.7, 2.45, 2.1);
    const glow = { pos: V(0, 0.7, 0), color: V(0.85, 0.46, 0.10), range: 1.5 };
    const sun = w.sunLocal();
    const day = smooth(0.02, 0.30, sun.y);
    const sunCol = V(7.0, 4.7, 2.6).multiplyScalar(smooth(-0.03, 0.12, sun.y));
    sunCol.y *= 0.72 + 0.28 * day; sunCol.z *= 0.5 + 0.5 * day;
    const out = smooth(4.9, 6.7, t) * (t < 20 ? 1 : 0);
    const keyA = studioKey.clone().lerp(sun, out).normalize();
    const colA = studioCol.clone().lerp(sunCol, out);
    const warm = 0.55 * (1 - smooth(8.4, 10.2, t)) * (t < 20 ? 1 : 0);
    this.domain(0, w.watchA.root, keyA, colA, V(1 - out * (1 - warm), out, 0), out < 0.9 ? glow : null);
    const space = smooth(17.5, 21.0, t) * (1 - smooth(33.4, 36.4, t));
    const sunGlow = { pos: V(0, 0.9, 0), color: V(0.85, 0.46, 0.10).multiplyScalar(1 + 3.2 * space), range: 1.5 + 2.6 * space };
    this.domain(3, w.watchB.root, studioKey, studioCol.clone().multiplyScalar(1 - 0.25 * space), V(1 - 0.75 * space, 0, 0.75 * space), sunGlow);
    const lamp = { pos: V(2.9, 28.0, 2.5), color: V(2.2, 1.25, 0.55), range: 3.2 };
    this.domain(1, w.cityFrame, out < 1 && t < 20 ? keyA : sun, out < 1 && t < 20 ? colA : sunCol, V(warm * 0.7 * smooth(4.55, 5.2, t), 1, 0), lamp);
    this.domain(2, w.watchB.root, w.sunDirection().applyMatrix3(new THREE.Matrix3().setFromMatrix4(w.watchB.root.matrixWorld).invert()).normalize(), V(4.2, 3.7, 3.0), V(0.5, 0, 0.7), null);
    const high = smooth(5000, 26000, alt) * (t < 30 ? 1 : 0);
    if (high > 0) {
      G.uKeyDir.value[1].lerp(G.uKeyDir.value[2], high).normalize();
      G.uKeyColor.value[1].lerp(G.uKeyColor.value[2], high);
      G.uEnvW.value[1].lerp(G.uEnvW.value[2], high);
    }
    w.city.country.uniforms.uHigh.value = high;

    // the sky: warm at the horizon while the sun is low, deepening as it sets
    G.uSunLocal.value.copy(sun);
    G.uSkyZen.value.set(0.045, 0.15, 0.55).multiplyScalar(0.34 + 0.66 * day);
    G.uSkyHor.value.set(0.92, 0.55, 0.34).lerp(V(0.50, 0.62, 0.80), smooth(0.22, 0.55, sun.y)).multiplyScalar(0.18 + 0.82 * day);
    G.uSkyGlow.value.set(1.9, 0.78, 0.22).multiplyScalar(smooth(-0.15, 0.1, sun.y));
    G.uSkyGround.value.set(0.30, 0.19, 0.12).multiplyScalar(0.25 + 0.75 * day);
    G.uDusk.value = 1 - smooth(0.04, 0.34, sun.y);
    this.sunY = sun.y;
    G.uWorldTime.value = w.state.tau % 100000;
    G.uFilmTime.value = t;

    // the spotlight: the planet alone, then the orrery, then the whole movement
    {
      const mw = w.watchB.root.matrixWorld;
      const sc = Math.hypot(mw.elements[0], mw.elements[1], mw.elements[2]);
      const toSun = smooth(24.4, 26.6, t);
      const em2 = w.watchB.orrery.earth.root.matrixWorld.elements;
      const centre = V(em2[12], em2[13], em2[14]).lerp(V(0, 0.4, 0).applyMatrix4(mw), toSun);
      const radius = (0.75 + 4.35 * toSun + 30 * smooth(33.2, 36.2, t)) * sc;
      G.uSpot.value.set(centre.x, centre.y, centre.z, radius);
      G.uSpotAmt.value = t > 17.5 && t < 36.3 ? 0.88 * smooth(17.5, 19.5, t) * (1 - smooth(34.8, 36.3, t)) : 0;
    }

    const key = G.uKeyDir.value[t < 20 ? 0 : 3].clone();
    const sk = this.pipeline.skyMat.uniforms;
    const atmo = smooth(4.55, 5.6, t) * (t < 30 ? 1 - smooth(2600, 30000, alt) : 0);
    sk.uAtmo.value = atmo;
    sk.uRoom.value = 0;
    sk.uStars.value = 1;
    sk.uSpaceRot.value.identity();
    sk.uSkyRot.value.copy(G.uEnvRot.value[1]);

    return {
      eye, target: V(0, 0, 0), up: cam.up, fov: cam.fov,
      focus: cam.focus * S, aperture: cam.aperture * S, near: 0.25, far: 2e5,
      light: { dir: key, center: V(0, 0, 0), radius: 6.5, angle: 0.055 },
      aoRadius: 0.22, aoStrength: 0.9,
    };
  }

  grade(t) {
    return { exposure: spline(EXPOSURE, t), bloom: 0.026, vignette: 0.46, ca: 0.0028, sat: 1.34, punch: 1.34, grain: 0.012, vib: 2.0 + 0.6 * smooth(1.9, 2.5, t) * (1 - smooth(2.9, 3.5, t)), cool: 0.9 };
  }

  async renderAt(t, opts = {}) {
    const tt = clamp(t, 0, FILM);
    const wrapped = tt >= FILM ? 0 : tt;          // the end of the film is its first frame
    const samples = opts.samples ?? this.samplesFor(wrapped);
    const shutter = spline(SHUTTER, wrapped);
    const frameIndex = Math.round(wrapped * 60);
    await this.pipeline.render({
      samples,
      frameIndex,
      grade: { ...this.grade(wrapped), ...(opts.grade || {}) },
      target: opts.target || null,
      apply: (u, i) => {
        const stratum = ((i * 0.7548776662466927) + 0.31) % 1;
        return this.setupSample(wrapped + u * shutter, stratum, opts);
      },
    });
  }
}

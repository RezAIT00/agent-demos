// FIRST LIGHT - Film: camera, timing, lighting, effects and post.
//
// Each frame is accumulated from N jittered samples (shutter time, lens position, sub-pixel
// offset), which gives real motion blur, depth of field and anti-aliasing. render(t) is a
// pure function of t.
//
// Debug URL params: fs=N (samples), cam=x,y,z & target=x,y,z & fov=d (free camera), nofx=1.
import * as THREE from 'three';
import { createSky, createEnvironment } from './sky.js';
import { createLights } from './lights.js';
import { measureWorld } from './rig.js';
import { createShots } from './shots.js';
import { createWeld } from './fx/weld.js';
import { createEvents } from './fx/events.js';
import { createWake } from './fx/wake.js';
import { createGlows, noiseTexture2D } from './fx/glows.js';
import { noiseTexture3D, MAX_ENGINES } from './fx/plumes.js';
import { createPost } from './post.js';
import { createTitle } from './title.js';
import { buildCues } from './cues.js';
import { assemblyAt, powerAt, clampsAt, shipOffset, throttleAt, IGNITION, PASS_BY, DURATION } from './timeline.js';
import { rng, noise, halton, clamp, smooth, dirOf } from './util.js';

export const rendererOptions = { antialias: false };

const SUN_DIR = dirOf(0.6, -0.215, -0.77);
const SHUTTER = 0.5 / 60;

export async function createFilm({ renderer, scene, camera, world, width, height }) {
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') || 1);
  const forcedSamples = Number(params.get('fs') || 0);
  const vec = (k) => (params.get(k) ? new THREE.Vector3(...params.get(k).split(',').map(Number)) : null);
  const debugCam = vec('cam');
  const debugTarget = vec('target');

  renderer.autoClear = false;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  world.setSunDirection?.(SUN_DIR.clone());

  const ship = world.ship;
  world.update(0);
  const shipBase = ship.position.clone();
  function applyWorld(t) {
    world.update(t);
    world.setAssembly(assemblyAt(t));
    world.setPower(powerAt(t));
    world.setClamps(clampsAt(t));
    ship.position.set(shipBase.x + shipOffset(t), shipBase.y, shipBase.z);
    world.root.updateMatrixWorld(true);
  }

  scene.background = null;
  scene.fog = null;
  scene.environment = createEnvironment(renderer, SUN_DIR);
  const sky = createSky(renderer, SUN_DIR, seed);
  const lights = createLights(scene, SUN_DIR);

  const rig = measureWorld(world, applyWorld);
  const shots = createShots(rig, SUN_DIR);

  const noise2D = noiseTexture2D(rng(seed + 101));
  const noise3D = noiseTexture3D(rng(seed + 202));
  const glows = createGlows(noise2D);
  const weld = createWeld({ world, seed, applyWorld });
  const events = createEvents({ world, rig, shots, seed });
  const wake = createWake({ rig, noiseTex: noise2D });
  scene.add(glows.mesh, ...weld.objects, ...events.objects, ...wake.objects);

  const post = createPost(renderer, width, height, noise3D);
  const title = await createTitle(width, height);
  post.compositeUniforms.tTitle.value = title.texture;

  const sparkMeshes = [weld.sparkMesh, ...events.sparkMeshes];
  for (const m of sparkMeshes) m.material.uniforms.uRes.value.set(width, height);

  const cues = buildCues(rig, shots, [-0.12, 0.36, 0.92, 1.41, 1.77, 2.3, 2.72, 3.35, 3.9, 4.52]);

  const shuffled = new Map();
  function permutation(n) {
    let p = shuffled.get(n);
    if (!p) {
      const r = rng(n * 7919 + 13);
      p = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [p[i], p[j]] = [p[j], p[i]];
      }
      shuffled.set(n, p);
    }
    return p;
  }

  // Camera shake: one pop at ignition, a rumble through the launch, a jolt as the stern passes.
  function trauma(t) {
    let a = 0;
    if (t >= IGNITION) a += 0.0085 * Math.exp(-(t - IGNITION) * 1.5);
    a += 0.0028 * smooth(IGNITION, IGNITION + 0.3, t) * (1 - smooth(35.2, 35.5, t));
    a += 0.009 * Math.exp(-Math.pow((t - PASS_BY - 0.05) / 0.45, 2));
    const le = shots.lockEvent.t;
    if (t >= le && t < 15.6) a += 0.006 * Math.exp(-(t - le) * 5);
    if (t >= 28.4 && t < 30) a += 0.003 * Math.exp(-(t - 28.4) * 4);
    return a;
  }

  const right = new THREE.Vector3(), up = new THREE.Vector3(), sunPoint = new THREE.Vector3(), fwd = new THREE.Vector3();

  function poseCamera(f, ts) {
    camera.position.copy(f.pos);
    camera.up.set(0, 1, 0);
    camera.lookAt(f.target);
    let fov = f.fov;
    if (debugCam) {
      camera.position.copy(debugCam);
      camera.lookAt(debugTarget || rig.C);
      fov = Number(params.get('fov') || 40);
    } else {
      const hand = f.shake;
      const hit = trauma(ts);
      camera.rotateX(noise(ts * 1.3, 11) * hand + noise(ts * 27, 12) * hit);
      camera.rotateY(noise(ts * 1.1, 13) * hand + noise(ts * 23, 14) * hit);
      camera.rotateZ(f.roll + noise(ts * 17, 15) * hit * 1.4);
    }
    camera.fov = fov;
    camera.aspect = width / height;
    camera.near = debugCam ? 0.5 : f.near;
    camera.far = f.far;
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }

  function lensAndJitter(f, i, n) {
    const P = camera.projectionMatrix.elements;
    if (f.aperture > 0 && !debugCam) {
      const r = Math.sqrt((i + 0.5) / n) * f.aperture;
      const a = i * 2.399963;
      const dx = Math.cos(a) * r, dy = Math.sin(a) * r;
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      camera.position.addScaledVector(right, dx).addScaledVector(up, dy);
      const focus = Math.max(f.focus, 0.2);
      P[8] -= (P[0] * dx) / focus;
      P[9] -= (P[5] * dy) / focus;
    }
    if (n > 1) {
      P[8] -= ((halton(i + 1, 2) - 0.5) * 2) / width;
      P[9] -= ((halton(i + 1, 3) - 0.5) * 2) / height;
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld(true);
  }

  async function render(time) {
    const t = clamp(time, 0, DURATION - 1e-4);
    const shot = shots.at(t);
    const wanted = typeof shot.samples === 'function' ? shot.samples(t) : shot.samples;
    const n = forcedSamples || wanted;
    const perm = permutation(n);
    // whip pans open the shutter wider so detail smears instead of strobing
    const shutter = SHUTTER * (shot.shutter ? shot.shutter(t) : 1);
    const shadowStride = n <= 4 ? 1 : Math.ceil(n / 8);

    post.clearAccum();
    const U = post.resolveUniforms;

    for (let i = 0; i < n; i++) {
      // sub-frame time inside the shutter, never crossing a cut
      let ts = n > 1 ? t + ((perm[i] + 0.5) / n - 0.5) * shutter : t;
      ts = clamp(ts, shot.a, shot.b - 1e-4);

      applyWorld(ts);
      const f = shot.fn(ts);
      poseCamera(f, ts);
      lensAndJitter(f, i, n);

      lights.apply(f);
      scene.environmentIntensity = f.envInt;

      glows.begin();
      lights.weld.intensity = 0;
      if (!params.has('nofx')) {
        weld.update(t, ts, glows, lights);
        events.update(t, ts, camera, glows, lights, shot.id);
        wake.update(ts);
      }
      glows.end();
      for (const m of sparkMeshes) {
        const u = m.material.uniforms;
        u.uFocus.value = Math.max(f.focus, 0.2);
        u.uAperture.value = f.aperture;
      }

      const engines = rig.engines;
      let live = 0;
      for (let e = 0; e < engines.length && live < MAX_ENGINES; e++) {
        const th = throttleAt(ts, e);
        if (th <= 0.002) continue;
        const v = U.uNozzle.value[live];
        const m = engines[e].obj.matrixWorld.elements;
        v.set(m[12], m[13], m[14], engines[e].r);
        U.uThrottle.value[live] = th;
        live++;
      }
      U.uCount.value = params.has('nofx') ? 0 : live;
      U.uPTime.value = ts;
      U.uBoost.value = f.plumeBoost ?? 1;

      renderer.setRenderTarget(post.sceneRT);
      renderer.setClearColor(0x000000, 1);
      renderer.clear(true, true, false);
      sky.render(camera, f.stars);
      if (i % shadowStride === 0) renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);

      post.addSample(camera, 1 / n, halton(i + 1, 5));
    }

    // frame-centre values for the lens effects and grade
    applyWorld(t);
    const f = shot.fn(t);
    poseCamera(f, t);
    const u = post.compositeUniforms;
    camera.getWorldDirection(fwd);
    const facing = fwd.dot(SUN_DIR);
    let sunVis = 0;
    if (facing > 0.3) {
      sunPoint.copy(camera.position).addScaledVector(SUN_DIR, 1000).project(camera);
      u.uSunUv.value.set(sunPoint.x * 0.5 + 0.5, sunPoint.y * 0.5 + 0.5);
      const edge = Math.max(Math.abs(sunPoint.x), Math.abs(sunPoint.y));
      sunVis = (1 - smooth(0.92, 1.12, edge)) * smooth(0.3, 0.55, facing);
    }
    u.uSunVis.value = sunVis;
    u.uExposure.value = f.exposure;
    u.uBloom.value = f.bloom;
    u.uStreak.value = f.streak;
    u.uFlare.value = f.flare;
    u.uVignette.value = f.vignette;
    u.uFrame.value = Math.round(t * 60) % 4096;
    u.uTitle.value = debugCam ? 0 : title.update(t);

    post.finish({ threshold: f.threshold, streakThreshold: 2.6 });
  }

  return { render, cues, rig, shots, sunDirection: SUN_DIR, applyWorld, camera };
}

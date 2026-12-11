// Builds the world from the areas and renders it, either as a film frame (accumulated,
// deterministic) or as a live frame (one sample). See tools/README.md.
import * as THREE from 'three';
import { patchShaderChunks } from './chunks.js';
import { createEnvironment } from './environment.js';
import { createLights } from './lights.js';
import { createMaterials } from './materials.js';
import { createTextures } from './textures.js';
import { createMirrors } from './mirror.js';
import { createPost, GRADE_DEFAULTS } from './post.js';
import { createAccumulator, SHUTTER } from './accumulation.js';
import { applyLens, normalizePose, keyframePath, fovFromFocal, sampleTable, SENSOR_HEIGHT } from './lens.js';

const mulberryName = (name) => {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  let a = h >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.next = r;
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (n) => Math.floor(r() * n);
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  return r;
};

export async function createHarness({ canvas, quality = 'film', width = 1620, height = 2025, samples = 64, mods = {}, areas = [], strict = false, onProgress = () => {} }) {
  const film = quality !== 'live';
  const errors = [];
  patchShaderChunks(THREE, { film });

  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: false, alpha: false, stencil: false, logarithmicDepthBuffer: true,
    powerPreference: 'high-performance', preserveDrawingBuffer: false,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = film ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  const hazeColor = new THREE.Color().setRGB(0.032, 0.028, 0.066);
  scene.fog = new THREE.FogExp2(hazeColor, 1 / 11000);
  const world = new THREE.Group();
  world.name = 'grand-world';
  scene.add(world);

  const env = createEnvironment(THREE, renderer, scene);
  const lights = createLights(THREE, scene, { quality, world });
  const materials = createMaterials(THREE, { quality });
  const textures = createTextures(THREE, renderer);
  const mirrors = createMirrors(THREE, renderer, { quality, envTexture: env.texture });
  const post = createPost(THREE, renderer, { quality });
  const accumulator = createAccumulator(THREE, renderer, post);
  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 2e6);
  camera.matrixAutoUpdate = true;

  // ---------------------------------------------------------------- the piano (spine)
  let piano = null;
  try {
    piano = mods.physics?.createPiano?.() ?? null;
  } catch (e) {
    errors.push(`createPiano: ${e.stack || e}`);
    console.error('createPiano failed', e);
  }
  const layout = piano?.layout ?? mods.layout?.layout ?? mods.layout?.buildLayout?.() ?? null;
  const score = piano?.score ?? mods.score?.score ?? null;
  const time = piano?.time ?? (mods.time?.tau ? mods.time : null) ?? { tau: (t) => t, rate: () => 1, filmTime: (tau) => tau };
  const physics = piano?.physics ?? null;
  const kinematics = piano?.kinematics ?? null;
  let stringState = null;
  try {
    stringState = piano?.createStringState?.(THREE, { modes: 64 })
      ?? (physics && layout ? mods.gpu?.createStringState?.(THREE, physics, layout, { modes: 64 }) : null) ?? null;
  } catch (e) {
    errors.push(`createStringState: ${e.stack || e}`);
    console.error('createStringState failed', e);
  }

  const uniforms = {
    uT: { value: 0 }, uTau: { value: 0 }, uRate: { value: 1 }, uFrame: { value: 0 },
    uOrigin: { value: new THREE.Vector3() }, uViewport: { value: new THREE.Vector2(width, height) },
    uPixelAngle: { value: 0.001 },
  };

  const ctx = {
    THREE, renderer, scene, quality: film ? 'film' : 'live', materials, textures, lights, mirrors, env, uniforms, camera,
    rng: (name) => (mods.rng?.rng ? mods.rng.rng(name) : mulberryName(name)),
    constants: mods.constants ?? {}, scale: mods.scale ?? {}, layout, score, time, physics, kinematics, stringState, piano,
    createPiano: mods.physics?.createPiano ?? null, spine: mods,
  };

  // ---------------------------------------------------------------- areas
  const parts = [];
  let done = 0;
  for (const area of areas) {
    try {
      const create = area.mod.create ?? area.mod.default;
      const part = await create(ctx);
      if (part?.group) {
        part.group.name ||= area.name;
        world.add(part.group);
      }
      parts.push({ name: area.name, ...part, update: part?.update?.bind(part) });
    } catch (e) {
      errors.push(`${area.name}: ${e.stack || e}`);
      console.error(`area "${area.name}" failed to build:`, e.stack || e);
      if (strict) throw e;
    }
    onProgress(++done / (areas.length + 1));
  }

  // shadows and lantern glow for everything the areas made
  world.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const opaque = mats.every((m) => !m.transparent && m.blending !== THREE.AdditiveBlending);
    // a custom shader casts only if it says how (customDepthMaterial)
    const lit = mats.some((m) => m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || (m.isShaderMaterial && o.customDepthMaterial));
    o.castShadow = o.userData.castShadow ?? (opaque && lit);
    o.receiveShadow = o.userData.receiveShadow ?? true;
    for (const m of mats) lights.applyGlow(m);
  });
  lights.buildGlowMap();

  // ---------------------------------------------------------------- camera path
  const cameraModule = areas.find((a) => a.mod.cameraAt)?.mod
    ?? (mods.camera?.cameraAt ? mods.camera : null)
    ?? (mods.storyboard?.cameraAt ? mods.storyboard : null);
  const keyed = !cameraModule && (mods.storyboard?.keyframes ?? mods.camera?.keyframes);
  const keyedPath = keyed ? keyframePath(keyed) : null;
  const sensor = (cameraModule ?? mods.storyboard ?? mods.camera)?.SENSOR?.height ?? SENSOR_HEIGHT;
  const fallbackPath = (t) => {
    const a = 0.5 + 0.12 * Math.sin((t / 50) * Math.PI * 2);
    return { position: [380 * Math.sin(a), 260, -700 + 760 * Math.cos(a)], target: [0, 20, -700], focalLength: 35, fNumber: 4 };
  };
  const path = cameraModule ? cameraModule.cameraAt : keyedPath ?? fallbackPath;
  let debugPose = null;

  const poses = [null, null];
  function poseAt(t, slot = 0, override = null) {
    const raw = override ?? debugPose ?? path(t);
    const p = normalizePose(THREE, raw, poses[slot] ?? undefined);
    p.sensor = sensor;
    poses[slot] = p;
    return p;
  }

  // ---------------------------------------------------------------- one instant
  const origin = new THREE.Vector3();
  const focusPoint = new THREE.Vector3();
  const stateCamera = {
    position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: 40, focalLength: 35, fNumber: 4, focusDistance: 100, lensScale: 1,
  };
  const state = { t: 0, tau: 0, rate: 1, frame: 0, camera: stateCamera, origin, focusPoint, viewDistance: 100, quality: ctx.quality };
  const kinematicsUpdate = (tau) => kinematics?.update?.(tau);
  const failed = new Set();

  function poseWorld(t, tau, rate, frame, pose) {
    state.t = t;
    state.tau = tau;
    state.rate = rate;
    state.frame = frame;
    stateCamera.position.copy(pose.position);
    stateCamera.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(pose.right, pose.trueUp, pose.forward.clone().negate()));
    stateCamera.fov = fovFromFocal(pose.focal, pose.sensor);
    stateCamera.focalLength = pose.focal;
    stateCamera.fNumber = pose.fstop;
    stateCamera.focusDistance = pose.focus;
    stateCamera.lensScale = pose.lensScale;
    focusPoint.copy(pose.position).addScaledVector(pose.forward, pose.focus);
    state.viewDistance = pose.focus;
    uniforms.uT.value = t;
    uniforms.uTau.value = tau;
    uniforms.uRate.value = rate;
    uniforms.uFrame.value = frame;
    kinematicsUpdate(tau);
    stringState?.update?.(tau);
    for (const p of parts) {
      if (!p.update || failed.has(p)) continue;
      try {
        p.update(state);
      } catch (e) {
        failed.add(p);
        errors.push(`${p.name}.update: ${e.stack || e}`);
        console.error(`area "${p.name}" update failed:`, e.stack || e);
      }
    }
  }

  function placeOrigin(pose) {
    origin.set(Math.round(pose.position.x / 16) * 16, Math.round(pose.position.y / 16) * 16, Math.round(pose.position.z / 16) * 16);
    world.position.copy(origin).negate();
    uniforms.uOrigin.value.copy(origin);
    lights.glowUniforms.uGrandOrigin.value.copy(origin);
  }

  function frameSetup(pose, h) {
    placeOrigin(pose);
    focusPoint.copy(pose.position).addScaledVector(pose.forward, pose.focus);
    const half = Math.tan((fovFromFocal(pose.focal, pose.sensor) * Math.PI) / 360);
    lights.fitShadows(focusPoint, pose.focus * half, origin);
    uniforms.uPixelAngle.value = (2 * half) / h;
    // faint haze: kilometres of aerial perspective in the city, thinner across the hall
    scene.fog.density = pose.haze ?? Math.exp(Math.log(1 / 11000) + (Math.log(Math.max(1, pose.lensScale)) / Math.log(1000)) * (Math.log(1 / 150000) - Math.log(1 / 11000)));
  }

  // ---------------------------------------------------------------- film frames
  const out = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false });
  const copy = post.material(/* glsl */ `
uniform sampler2D tMap; varying vec2 vUv;
void main() { gl_FragColor = texture2D(tMap, vUv); }`, { tMap: { value: out.texture } });
  accumulator.setSize(width, height);
  post.setSize(width, height);
  mirrors.setSize(width, height);

  let lastStats = '';
  const syncPixel = new Uint8Array(4);
  let chain = Promise.resolve();

  async function renderFilm(t, n) {
    const started = performance.now();
    renderer.info.reset();
    const frame = Math.round(t * 60);
    const base = poseAt(t, 0);
    frameSetup(base, height);
    const grade = { ...GRADE_DEFAULTS, ...(cameraModule?.grade ?? {}), ...(base.grade ?? {}) };
    grade.exposure *= base.exposure;
    const hdr = await accumulator.accumulate(n, (s, target) => {
      const ts = t + (s.time - 0.5) * SHUTTER * (n > 1 ? 1 : 0);
      const pose = poseAt(ts, 1);
      applyLens(camera, pose, s, origin, width, height);
      poseWorld(ts, time.tau(ts), time.rate(ts), frame, pose);
      lights.applySample(s);
      renderer.shadowMap.needsUpdate = true;
      mirrors.render(scene, camera);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    });
    post.render(hdr, out, grade, ((frame % 2999) + 2999) % 2999, { camera, depthTexture: accumulator.target.depthTexture, beams: lights.beams, origin });
    copy.uniforms.tMap.value = out.texture;
    post.pass(copy, null);
    renderer.readRenderTargetPixels(out, 0, 0, 1, 1, syncPixel); // wait for the GPU
    const info = renderer.info.render;
    lastStats = `${Math.round(info.triangles / n / 1000)}k tris, ${Math.round(info.calls / n)} calls per sample`;
    return performance.now() - started;
  }

  // ---------------------------------------------------------------- live frames
  let liveTarget = null, scale = 1, auto = true, last = 0, average = 16.7, liveCount = 0;
  function liveResize() {
    const w = Math.max(2, Math.round(canvas.width * scale)), h = Math.max(2, Math.round(canvas.height * scale));
    if (liveTarget && liveTarget.width === w && liveTarget.height === h) return;
    liveTarget?.dispose();
    liveTarget = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType) });
    post.setSize(w, h);
    mirrors.setSize(w, h);
  }
  const still = sampleTable(1)[0];

  /** {t, tau?, rate?, camera?}: one frame to the canvas. camera uses the storyboard's fields. */
  function renderLive({ t = 0, tau, rate, camera: override } = {}, target = null) {
    const now = performance.now();
    if (last && now - last < 200) {
      average += (now - last - average) * 0.05;
      if (auto && ++liveCount > 45) {
        if (average > 23.5 && scale > 0.55) { scale -= 0.08; liveCount = 0; }
        else if (average < 17.5 && scale < 1) { scale = Math.min(1, scale + 0.05); liveCount = 0; }
      }
    }
    last = now;
    liveResize();
    renderer.info.reset();
    const pose = poseAt(t, 0, override);
    frameSetup(pose, liveTarget.height);
    applyLens(camera, pose, still, origin, liveTarget.width, liveTarget.height, false);
    const frame = Math.round(t * 60);
    poseWorld(t, tau ?? time.tau(t), rate ?? time.rate(t), frame, pose);
    lights.applyLive();
    renderer.shadowMap.needsUpdate = true;
    mirrors.render(scene, camera);
    renderer.setRenderTarget(liveTarget);
    renderer.render(scene, camera);
    const grade = { ...GRADE_DEFAULTS, grain: 0.015, ...(cameraModule?.grade ?? {}), ...(pose.grade ?? {}) };
    grade.exposure *= pose.exposure;
    // the grain moves with the clock on the live page and with film time when capturing
    const seed = target ? frame : Math.round(now / 16.7);
    post.render(liveTarget.texture, target, grade, ((seed % 2999) + 2999) % 2999, { camera, depthTexture: liveTarget.depthTexture, beams: lights.beams, origin });
  }

  /** The live path behind renderAt (?render=1&q=live): full resolution, then readable. */
  function renderStill(t) {
    const started = performance.now();
    scale = 1;
    auto = false;
    renderLive({ t }, out);
    copy.uniforms.tMap.value = out.texture;
    post.pass(copy, null);
    renderer.readRenderTargetPixels(out, 0, 0, 1, 1, syncPixel);
    const info = renderer.info.render;
    lastStats = `live: ${Math.round(info.triangles / 1000)}k tris, ${info.calls} calls`;
    return performance.now() - started;
  }

  // ---------------------------------------------------------------- readback
  let raw = null, flipped = null;
  /** Top-down RGBA bytes of the last film frame. The buffer is reused by the next call. */
  function grabFrame() {
    const bytes = width * height * 4;
    if (!raw || raw.length !== bytes) {
      raw = new Uint8Array(bytes);
      flipped = new Uint8Array(bytes);
    }
    renderer.readRenderTargetPixels(out, 0, 0, width, height, raw);
    const row = width * 4;
    for (let y = 0; y < height; y++) flipped.set(raw.subarray((height - 1 - y) * row, (height - y) * row), y * row);
    return flipped;
  }

  async function grabFramePNG(factor = 1) {
    const data = grabFrame();
    const full = new OffscreenCanvas(width, height);
    full.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer), width, height), 0, 0);
    let source = full;
    if (factor !== 1) {
      source = new OffscreenCanvas(Math.round(width * factor), Math.round(height * factor));
      const g = source.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(full, 0, 0, source.width, source.height);
    }
    const blob = await source.convertToBlob({ type: 'image/png' });
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  }

  // compile every shader up front, then draw one throwaway sample
  frameSetup(poseAt(0, 0), height);
  applyLens(camera, poseAt(0, 0), still, origin, width, height);
  poseWorld(0, time.tau(0), time.rate(0), 0, poses[0]);
  if (film) lights.applySample(still);
  else {
    lights.applyLive();
    liveResize();
  }
  renderer.setRenderTarget(film ? accumulator.target : liveTarget);
  // draw nothing once first, so three counts the lid mirror's clipping plane before compiling
  // (otherwise every program is compiled twice, the second time one at a time on first draw)
  renderer.render(new THREE.Scene(), camera);
  await renderer.compileAsync(scene, camera);
  if (film) await renderFilm(0, 1);
  else renderStill(0);
  onProgress(1);

  return {
    renderer, scene, world, camera, ctx, errors, width, height, quality: ctx.quality, parts,
    /** Deterministic film frame at film time t. Calls are queued, never overlapped. */
    renderAt(t, { samples: n } = {}) {
      const run = chain.then(() => (film ? renderFilm(t, n ?? samples) : renderStill(t)));
      chain = run.catch(() => {});
      return run;
    },
    renderLive,
    grabFrame,
    grabFramePNG,
    setDebugCamera(pose) { debugPose = pose || null; },
    setSamples(n) { samples = n; },
    /** Live canvas size in device pixels. */
    setSize(w, h) {
      renderer.setSize(w, h, false);
      uniforms.uViewport.value.set(w, h);
    },
    setResolutionScale(s, { automatic = false } = {}) { scale = Math.min(1, Math.max(0.3, s)); auto = automatic; },
    get resolutionScale() { return scale; },
    cameraAt: (t) => path(t),
    time,
    stats: () => lastStats,
  };
}

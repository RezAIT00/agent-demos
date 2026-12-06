import * as THREE from 'three';
import { initUniforms, G } from './render/uniforms.js';
import { Pipeline } from './render/pipeline.js';
import { Shadows } from './render/shadows.js';
import { Terrain, TerrainRenderer, terrainPrograms } from './terrain/terrain.js';
import { propMaterial, setAtlas } from './render/props.js';
import { rigMaterial } from './render/rig.js';
import { foliageMaterial, setLeafAtlas } from './render/foliage.js';
import { createWedges, poseWedges, buildDisc, createCore } from './world/disc.js';
import { createSky } from './world/sky.js';
import { World } from './world/world.js';
import { buildCountries, afterEdges } from './world/countries/index.js';
import { makeAtlas } from './world/lettering.js';
import { WaterSystem } from './render/water.js';
import { Effects } from './render/fx.js';
import { Life } from './world/life.js';
import { defineVegetation } from './world/vegetation.js';
import { createGrass } from './world/grass.js';
import { makeLeafAtlas } from './world/leaves.js';
import { Director } from './camera/director.js';
import { renderAudio } from './audio/offline.js';
import { LiveSound } from './audio/live.js';
import { CORE_POS, R_OUTER, rotY } from './config.js';

const params = new URLSearchParams(location.search);
const RENDER = params.has('render');
const canvas = document.getElementById('c');
const loadEl = document.getElementById('load');
const bar = loadEl.querySelector('i');
const progress = (v) => { bar.style.width = `${Math.round(v * 100)}%`; };
const showError = (e) => { document.getElementById('error').textContent += `${e}\n`; };
window.addEventListener('error', (e) => showError(e.message));
window.addEventListener('unhandledrejection', (e) => showError(e.reason?.stack || e.reason));

const renderer = new THREE.WebGLRenderer({
  canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance',
  reversedDepthBuffer: true, preserveDrawingBuffer: RENDER,
});
renderer.autoClear = false;
renderer.info.autoReset = false;
// querying every program's log stalls the load; ?debug turns the checks back on
renderer.debug.checkShaderErrors = params.has('debug');
const reversed = renderer.capabilities.reversedDepthBuffer === true;

const scene = new THREE.Scene();
scene.matrixWorldAutoUpdate = false;
const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.5, 60000);
const pipeline = new Pipeline(renderer, { reversed, ss: 1, samples: 4 });

let world = null;
const size = { w: 1, h: 1, ss: 1 };

function resize() {
  const w = RENDER ? 1920 : window.innerWidth;
  const h = RENDER ? 1080 : window.innerHeight;
  const dpr = RENDER ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  const outW = Math.round(w * dpr), outH = Math.round(h * dpr);
  // render at 2x for the video, a little above native when live
  const ss = RENDER ? 2 : Math.min(1.25, Math.sqrt((2560 * 1440) / (outW * outH)));
  size.w = outW; size.h = outH; size.ss = ss;
  renderer.setSize(outW, outH, false);
  if (RENDER) { canvas.style.width = '1920px'; canvas.style.height = '1080px'; }
  pipeline.setSize(outW, outH, ss);
  camera.aspect = outW / outH;
  camera.updateProjectionMatrix();
}

const _v = new THREE.Vector3();
const _p = new THREE.Vector4();

// screen-space footprint of the core, for heat shimmer
function shimmerFor() {
  _v.set(...CORE_POS);
  const dist = camera.position.distanceTo(_v);
  _p.set(_v.x, _v.y + 50, _v.z, 1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
  if (_p.w <= 0) return null;
  const x = (_p.x / _p.w) * 0.5 + 0.5, y = (_p.y / _p.w) * 0.5 + 0.5;
  const radius = Math.min(0.9, (150 / dist) * camera.projectionMatrix.elements[5] * 0.5);
  const strength = Math.min(1, 900 / dist);
  return new THREE.Vector4(x, y, radius, strength);
}

// render exactly one frame of the world at time t, viewed by the current camera
function drawFrame(t) {
  renderer.info.reset();
  camera.updateMatrixWorld(true);
  G.uTime.value = t;
  G.uViewPos.value.copy(camera.position);
  const groundDist = world.groundDistance(camera.position);
  // tight near plane close to the ground, relaxed from the air; set before culling reads it,
  // so a frame never depends on the one drawn before it
  camera.near = THREE.MathUtils.clamp(groundDist * 0.04, 0.25, 12);
  camera.updateProjectionMatrix();
  world.update(t, camera);
  scene.updateMatrixWorld();
  world.shadows.render(scene, camera, groundDist);
  world.preRender(renderer, scene, camera);
  pipeline.render(scene, camera, { shimmer: shimmerFor() });
}

// Compiles one proxy per distinct material and geometry layout: walking every mesh costs seconds.
function warmer(shadows) {
  const seen = { color: new Set(), depth: new Set() };
  const dummy = new THREE.BufferGeometry();
  dummy.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const proxies = (list, known) => {
    const out = new THREE.Scene();
    for (const [mesh, material] of list) {
      const key = `${material.uuid}|${mesh.isInstancedMesh ? 1 : 0}${mesh.instanceColor ? 1 : 0}`;
      if (known.has(key)) continue;
      known.add(key);
      let proxy;
      if (mesh.isInstancedMesh) {
        proxy = new THREE.InstancedMesh(mesh.geometry, material, 1);
        proxy.instanceColor = mesh.instanceColor;
      } else proxy = new THREE.Mesh(mesh.geometry, material);
      proxy.frustumCulled = false;
      out.add(proxy);
    }
    return out;
  };
  const all = { color: [], depth: [] };
  const issue = (color, depth) => {
    for (const [kind, list, target, cam] of [['color', color, pipeline.main, camera], ['depth', depth, shadows.targets[0], shadows.cameras[0]]]) {
      const batch = proxies(list, seen[kind]);
      if (!batch.children.length) continue;
      all[kind].push(...batch.children);
      renderer.setRenderTarget(target);
      renderer.compile(batch, cam);
    }
    renderer.setRenderTarget(null);
  };
  const queue = [];
  return {
    // line up the big shared shaders, before anything that uses them exists
    plan() {
      const lod = [0, 0, 1, 2];
      const mats = [propMaterial(), propMaterial({ instanced: true, lod }), propMaterial({ instanced: true, lod, wheels: [] }), foliageMaterial(lod)];
      for (const kind of ['human', 'quad', 'bird', 'fish']) mats.push(rigMaterial(kind, lod));
      const mesh = new THREE.Mesh(dummy);
      for (const m of mats) queue.push([[[mesh, m.color]], [[mesh, m.depth]]]);
      const terrain = terrainPrograms();
      queue.push([[], [[mesh, terrain.depth]]]);
      for (const m of terrain.colors) queue.push([[[mesh, m]], []]);
    },
    // issue a few at a time: a long backlog of big shader sources stalls the calling thread
    step(n) {
      for (let i = 0; i < n && queue.length; i++) issue(...queue.shift());
    },
    // whatever has appeared in the scene since the last call
    scene() {
      const color = [];
      scene.traverse((o) => { if (o.isMesh) color.push([o, o.material]); });
      issue(color, [...shadows.casters].map((m) => [m, m.userData.depth]));
    },
    wait() {
      this.step(queue.length);
      this.scene();
      return [['color', pipeline.main, camera], ['depth', shadows.targets[0], shadows.cameras[0]]].map(([kind, target, cam]) => {
        const group = new THREE.Scene();
        for (const child of all[kind]) group.add(child);
        renderer.setRenderTarget(target);
        const job = renderer.compileAsync(group, cam);
        renderer.setRenderTarget(null);
        return job;
      });
    },
  };
}

async function boot() {
  resize();
  progress(0.02);
  initUniforms();
  const shadows = new Shadows(renderer, { reversed });
  const yield_ = () => new Promise((r) => setTimeout(r, 0));
  const terrain = new Terrain();
  const t0 = performance.now();
  const generated = terrain.generate(__WORKER__, (p) => progress(0.04 + p * 0.5));
  // compile the object shaders while the terrain workers run
  const warm = warmer(shadows);
  warm.plan();
  await yield_();
  warm.step(8);
  // painted atlases do not depend on the ground, so draw them while the workers are busy
  const leafAtlas = makeLeafAtlas();
  const atlas = makeAtlas();
  await generated;
  const t1 = performance.now();

  const wedges = createWedges(scene);
  poseWedges(wedges, 0);
  world = new World({ renderer, scene, camera, terrain, wedges, shadows, pipeline, reversed });
  progress(0.58);
  await yield_();
  setLeafAtlas(leafAtlas);
  defineVegetation(world);

  setAtlas(atlas.texture);
  world.atlas = atlas.rects;
  world.water = new WaterSystem(world);
  world.fx = new Effects(world);
  world.life = new Life(world);
  // the cut faces exist first, so water and fauna can meet them
  scene.add(createSky(reversed));
  createCore(scene);
  buildDisc(wedges, terrain, shadows);

  warm.scene();
  const jobs = [];

  await buildCountries(world, async (p) => { warm.step(2); warm.scene(); progress(0.58 + p * 0.28); await yield_(); });
  createGrass(world);
  world.water.buildEdges();
  afterEdges(world);
  world.fx.finalize();
  world.life.finalize();
  world.updaters.push((t, camera, offset) => world.water.update(t, camera, offset));
  warm.scene();
  const t2 = performance.now();

  terrain.createTextures(renderer);
  world.terrainRenderer = new TerrainRenderer(terrain, wedges, shadows);
  progress(0.9);
  await yield_();
  world.finalize();
  const t3 = performance.now();

  const director = new Director(world, camera, canvas);
  window.addEventListener('resize', () => { if (!RENDER) { resize(); } });

  // wait for every program before the first draw
  director.poseFlight(0);
  camera.updateMatrixWorld(true);
  jobs.push(...warm.wait(), ...pipeline.precompile());
  progress(0.93);
  const t3b = performance.now();
  await Promise.all(jobs);
  progress(0.97);
  const t3c = performance.now();
  drawFrame(0);
  renderer.getContext().finish();
  progress(1);
  const t4 = performance.now();
  console.log(`ready: terrain ${((t1 - t0) / 1000).toFixed(1)}s, content ${((t2 - t1) / 1000).toFixed(1)}s, bake ${((t3 - t2) / 1000).toFixed(1)}s, warmup ${((t4 - t3) / 1000).toFixed(1)}s (issue ${((t3b - t3) / 1000).toFixed(1)}, compile ${((t3c - t3b) / 1000).toFixed(1)}, first frame ${((t4 - t3c) / 1000).toFixed(1)})`);

  window.stats = () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures });
  window.renderAt = (t) => {
    director.poseFlight(t);
    drawFrame(t);
  };
  // the soundtrack of the same take: reads the world and the flight path, draws nothing
  if (RENDER) window.renderAudio = (options = {}) => renderAudio({ world, flight: director.flight, ...options });
  // developer view: wedge-local (w, p, l) or world coordinates
  window.debugView = (spec) => {
    const t = spec.t ?? 20;
    poseWedges(wedges, t);
    const toWorld = (v) => {
      const p = new THREE.Vector3(v[0], v[1], v[2]);
      if (spec.w === undefined) return p;
      if (spec.rel) p.y += Math.max(terrain.height(spec.w, p.x, p.z), 0);
      return wedges[spec.w].group.localToWorld(p);
    };
    camera.position.copy(toWorld(spec.p));
    camera.up.set(0, 1, 0);
    camera.lookAt(toWorld(spec.l));
    camera.fov = spec.fov ?? 50;
    camera.updateProjectionMatrix();
    drawFrame(t);
  };
  window.world = world;
  window.director = director;
  window.GPU = (() => {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  })();

  loadEl.style.opacity = '0';
  setTimeout(() => { loadEl.style.display = 'none'; }, 800);

  if (!RENDER) {
    director.start();
    const sound = new LiveSound(world, director, camera);
    window.sound = sound;
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const t = director.update(dt);
      // the guided flight shows exactly what the video shows
      G.uNearFill.value = director.mode === 'tour' ? 0 : 2.6;
      drawFrame(t);
      sound.update(t, dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

let readyResolve, readyReject;
window.ready = new Promise((res, rej) => { readyResolve = res; readyReject = rej; });
boot().then(() => readyResolve(true), (e) => { showError(e.stack || e); console.error(e); readyReject(e); });

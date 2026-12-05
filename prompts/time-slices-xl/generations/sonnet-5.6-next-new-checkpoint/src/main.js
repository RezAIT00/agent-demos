// ───────────────────────────────────────────────────────────────────────────
// Time Slices XL — entry point. Builds the world, then either waits to be
// driven frame by frame (?render=1) or runs the explorable live page.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { createRenderer, setPerspective } from './gfx.js';
import { World } from './engine.js';
import { ERAS } from './eras/index.js';
import { Flight } from './flight.js';
import { Controls } from './controls.js';
import { toWorld, DURATION, FPS } from './config.js';
import { renderSoundtrack, toWav, LiveSound } from './audio/engine.js';

const params = new URLSearchParams(location.search);
if (params.has('bf')) globalThis.__bf = true; // dev: paint back faces magenta
const renderMode = params.get('render') === '1';

const canvas = document.getElementById('view');
const loader = document.getElementById('loader');
const bar = document.getElementById('loader-bar');
const label = document.getElementById('loader-label');
if (renderMode) {
  loader.remove();
  document.getElementById('hints').remove();
}

function viewSize() {
  const ratio = renderMode ? window.devicePixelRatio || 1 : Math.min(window.devicePixelRatio || 1, 1.25);
  let w = Math.round(window.innerWidth * ratio);
  let h = Math.round(window.innerHeight * ratio);
  // the live page never shades more than about a 1080p frame
  if (!renderMode) {
    const k = Math.min(1, Math.sqrt((1920 * 1080) / (w * h)));
    w = Math.round(w * k);
    h = Math.round(h * k);
  }
  return [Math.max(w, 320), Math.max(h, 180)];
}

window.ready = (async () => {
  const [w, h] = viewSize();
  const renderer = createRenderer(canvas);
  renderer.setSize(w, h, false);
  const world = new World(renderer, ERAS, { width: w, height: h });
  await world.build((f, text) => {
    if (renderMode) return;
    bar.style.width = `${Math.round(f * 100)}%`;
    label.textContent = text || '';
  });

  const camera = new THREE.PerspectiveCamera();
  camera.matrixAutoUpdate = true;
  const flight = new Flight(world);

  const pose = (cam, position, target, fov, aspect, near, roll = 0) => {
    cam.position.copy(position);
    cam.up.set(0, 1, 0);
    cam.lookAt(target);
    if (roll) cam.rotateZ(roll);
    cam.updateMatrixWorld(true);
    setPerspective(cam, fov, aspect, near);
  };

  // ── frame by frame ──────────────────────────────────────────────────────
  const prevCam = new THREE.PerspectiveCamera();
  const reproj = new THREE.Matrix4();
  window.renderAt = (t) => {
    const time = Math.min(Math.max(t, 0), DURATION);
    const aspect = world.size.width / world.size.height;
    const a = flight.at(time);
    pose(camera, a.position, a.target, a.fov, aspect, a.near, a.roll);
    // motion blur from the analytic pose one shutter earlier
    const b = flight.at(Math.max(0, time - 1 / FPS));
    pose(prevCam, b.position, b.target, b.fov, aspect, b.near, b.roll);
    prevCam.matrixWorldInverse.copy(prevCam.matrixWorld).invert();
    reproj.multiplyMatrices(prevCam.projectionMatrix, prevCam.matrixWorldInverse).multiply(camera.matrixWorld);
    world.render(camera, { t: time, motion: a.motion ?? 0.2, reproj: time > 0 ? reproj : null, exposure: a.exposure ?? 1 });
    return true;
  };

  // screenshot helper: pose a free camera (slice-local or world coordinates)
  window.__shot = ({ i = null, pos, look, t = 3, fov = 50, near = 0.4, flightT = null }) => {
    const t0 = performance.now();
    if (flightT !== null) window.renderAt(flightT);
    else {
      const p = i === null ? new THREE.Vector3(...pos) : toWorld(i, ...pos);
      const q = i === null ? new THREE.Vector3(...look) : toWorld(i, ...look);
      pose(camera, p, q, fov, world.size.width / world.size.height, near);
      world.render(camera, { t });
    }
    const gl = renderer.getContext();
    gl.finish();
    const px = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return { ms: performance.now() - t0, calls: world.stats.allCalls, tris: renderer.info.render.triangles, focus: world.focus };
  };
  window.__stats = () => world.stats;
  // debug: triangles per kind of thing in the last frame's main-pass selection
  window.__tri = () => {
    const sum = new Map();
    let total = 0;
    for (const S of world.slices) {
      if (!S.group.visible) continue;
      for (const it of S.items) {
        if (!it.mesh.visible) continue;
        const g = it.mesh.geometry;
        const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
        const k = (g.isInstancedBufferGeometry ? g.instanceCount : 1) * Math.min(1, g.drawRange.count / 1e12 + 1);
        const t = n * (Number.isFinite(k) ? k : 1);
        const name = `s${S.i}:${(it.set ? it.set.def.name : it.mat.name) || it.mat.type}`.replace(/-\d+$/, '');
        sum.set(name, (sum.get(name) || 0) + t);
        total += t;
      }
    }
    return `total ${(total / 1e6).toFixed(1)}M | ` + [...sum].sort((a, b) => b[1] - a[1]).slice(0, 22).map(([k, v]) => `${k} ${(v / 1e6).toFixed(2)}`).join(' ; ');
  };
  window.__world = world;
  window.__flight = flight;

  if (renderMode) {
    // the soundtrack, from the same timeline as the camera (OfflineAudioContext)
    window.renderAudio = (options) => renderSoundtrack(world, flight, options);
    window.__toWav = toWav;
    window.addEventListener('resize', () => {
      const [nw, nh] = viewSize();
      renderer.setSize(nw, nh, false);
      world.setSize(nw, nh);
    });
    return true;
  }

  // ── live page ───────────────────────────────────────────────────────────
  const sound = new LiveSound(world, flight);
  window.__sound = sound;
  const controls = new Controls(world, flight, camera, canvas, pose, sound);
  window.__controls = controls;
  // browsers allow sound only after the visitor does something
  for (const type of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(type, () => sound.start());
  // keep the page fluid: when frames run long, shade fewer pixels and let the last
  // pass scale them up; return to full resolution as soon as there is headroom
  let scale = 1, spent = 0, frames = 0;
  const applyScale = () => world.setSize(Math.round((canvas.width * scale) / 2) * 2, Math.round((canvas.height * scale) / 2) * 2);
  window.__resolution = () => scale;
  window.addEventListener('resize', () => {
    const [nw, nh] = viewSize();
    renderer.setSize(nw, nh, false);
    applyScale();
  });
  const adapt = (seconds) => {
    if (seconds > 0.25) return; // a stall, not the cost of a frame
    spent += seconds;
    frames++;
    if (spent < 1.1 || frames < 6) return;
    const mean = spent / frames;
    spent = frames = 0;
    let next = scale;
    if (mean > 0.0228) next = Math.max(0.6, scale * Math.max(0.82, Math.sqrt(0.0205 / mean)));
    else if (mean < 0.0174) next = Math.min(1, scale * 1.08);
    if (Math.abs(next - scale) > 0.015) {
      scale = next;
      applyScale();
    }
  };
  // draw once behind the loading screen so the first visible frame is warm
  controls.update(0, 0);
  world.render(camera, { t: 0 });
  let last = performance.now();
  let clock = 0;
  const loop = (now) => {
    adapt((now - last) / 1000);
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
    last = now;
    clock += dt;
    controls.update(dt, clock);
    world.render(camera, { t: controls.time ?? clock, exposure: controls.exposure });
    sound.update(camera, controls, dt, clock);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  loader.classList.add('done');
  setTimeout(() => loader.remove(), 900);
  controls.showHints();
  return true;
})();

window.ready.catch((e) => {
  console.error(e);
  if (label) label.textContent = `could not build the world: ${e.message}`;
});

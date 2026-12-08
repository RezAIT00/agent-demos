// Boot: generate the whole disc, then hand it to the film player, the explorer or the renderer.
import * as THREE from 'three';
import { buildHours } from './hours.js';
import { Materials, makeGlobals } from './materials.js';
import { World } from './world.js';
import { Pipeline } from './renderer.js';
import { filmPose, filmRoll } from './flight.js';
import { buildPeopleProtos } from './people.js';
import { buildCreatureProtos, defineFlora } from './flora.js';
import { defineProps } from './props.js';
import { defineVehicles } from './vehicles.js';
import { buildCity } from './city.js';
import { buildCuts } from './cuts.js';
import { buildPieces } from './pieces.js';
import { makeEffects } from './effects.js';
import { makeExplorer } from './explore.js';

const params = new URLSearchParams(location.search);
const RENDER = params.has('render');

const yieldUI = () => new Promise((res) => { const c = new MessageChannel(); c.port1.onmessage = () => res(); c.port2.postMessage(0); });

async function boot(progress) {
  const t0 = performance.now();
  const marks = [];
  const mark = async (name, p) => { marks.push([name, Math.round(performance.now() - t0)]); progress(p); await yieldUI(); await yieldUI(); };
  const canvas = document.getElementById('view');
  const hours = buildHours();
  await mark('hours', 0.05);
  const globals = makeGlobals();
  const quality = RENDER
    ? { preserve: true, detailScale: 1.35, cloudScale: 0.5, cloudSteps: 72, ssrSteps: 72, nearRes: 4096 }
    : { preserve: false, detailScale: 0.72, cloudScale: 0.34, cloudSteps: 30, ssrSteps: 24, nearRes: 2048 };
  const pipeline = new Pipeline(canvas, hours, globals, quality);
  await mark('pipeline', 0.1);
  const materials = new Materials(globals);
  const world = new World(materials, hours);
  defineProps(world);
  defineVehicles(world);
  defineFlora(world);
  await mark('protos', 0.2);
  buildPieces(world); // the hour's own scenes claim their ground first
  await mark('pieces', 0.3);
  buildCity(world);
  await mark('city', 0.5);
  buildCuts(world);
  await mark('cuts', 0.58);
  world.finalize(buildPeopleProtos(), buildCreatureProtos());
  await mark('finalize', 0.7);
  const scene = new THREE.Scene();
  scene.matrixWorldAutoUpdate = false;
  for (const w of world.wedges) scene.add(w.group);
  return { canvas, hours, globals, pipeline, materials, world, scene, marks, t0, mark };
}

function makeFrameRenderer(app, effects) {
  const { pipeline, world, scene } = app;
  return {
    // pose everything for film time t and draw one picture
    film(t, frame, camera = null) {
      const pose = camera || filmPose(t);
      const aspect = pipeline.outSize[0] / pipeline.outSize[1];
      const d = Math.hypot(pose.tgt[0] - pose.pos[0], pose.tgt[1] - pose.pos[1], pose.tgt[2] - pose.pos[2]);
      pipeline.focusDist = d;
      pipeline.setCamera(pose.pos, pose.tgt, pose.fov, camera ? camera.roll || 0 : filmRoll(t), aspect, t);
      pipeline.render(world, scene, t, effects, frame);
      pipeline.finish(frame);
    },
  };
}

// the score is synthesised in a worker built from the script carried in this page
function synthesise() {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([document.getElementById('synth').textContent], { type: 'text/javascript' }));
    const w = new Worker(url);
    w.onmessage = (e) => { resolve(e.data); w.terminate(); URL.revokeObjectURL(url); };
    w.onerror = (e) => { reject(new Error(e.message || 'synth failed')); };
    w.postMessage(0);
  });
}

function live(app, fr, soundReady) {
  const { pipeline, canvas } = app;
  const play = document.getElementById('play');
  const explorer = makeExplorer(app, canvas);
  let mode = 'wait', scale = 1, audio = null, source = null, buffer = null;
  let start = 0, wallStart = 0, last = performance.now(), frames = 0, slow = 0, lastScaleChange = 0;

  const outSize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = window.innerWidth * dpr, h = window.innerHeight * dpr;
    const f = Math.min(1, 1920 / w, 1200 / h);
    return [Math.max(2, Math.round(w * f)), Math.max(2, Math.round(h * f))];
  };
  const resize = () => {
    const [w, h] = outSize();
    pipeline.setSize(w, h, scale);
    if (mode === 'wait') fr.film(0, 0);
  };
  window.addEventListener('resize', resize);

  const now = () => (audio ? audio.currentTime - start : (performance.now() - wallStart) / 1000);

  function startSound() {
    if (!buffer) return;
    if (!audio) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audio = new Ctx({ sampleRate: buffer.sampleRate });
    }
    audio.resume();
    if (source) { source.onended = null; try { source.stop(); } catch { /* already stopped */ } }
    const ab = audio.createBuffer(2, buffer.left.length, buffer.sampleRate);
    ab.copyToChannel(buffer.left, 0);
    ab.copyToChannel(buffer.right, 1);
    source = audio.createBufferSource();
    source.buffer = ab;
    source.loop = true; // the score is a circle and keeps playing while you explore
    source.connect(audio.destination);
    start = audio.currentTime + 0.06;
    source.start(start);
  }

  function playFilm() {
    play.classList.remove('on');
    explorer.leave(Math.max(0, now()) % 100);
    wallStart = performance.now();
    startSound();
    mode = 'film';
    canvas.style.cursor = 'none';
    canvas.focus();
  }

  function goExplore(t) {
    explorer.adopt(filmPose(Math.min(99.999, t)), t % 100);
    mode = 'explore';
    canvas.style.cursor = 'grab';
  }

  play.addEventListener('click', playFilm);
  window.addEventListener('keydown', (e) => {
    if (mode === 'wait') { if (e.code === 'Space' || e.code === 'Enter') playFilm(); return; }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'KeyT') { playFilm(); return; }
    const t = Math.max(0, now());
    if (mode === 'film') {
      if (e.code === 'KeyE' || e.code === 'Escape' || e.code.startsWith('Arrow') || e.code === 'KeyF' || e.code === 'KeyC') goExplore(t % 100);
      else return;
      if (e.code === 'KeyE' || e.code === 'Escape') return;
    }
    explorer.key(e, true, t % 100);
  });
  window.addEventListener('keyup', (e) => { if (mode === 'explore') explorer.key(e, false, now() % 100); });
  window.addEventListener('blur', () => explorer.state.keys.clear());

  function loop(stamp) {
    const dt = Math.min(0.1, (stamp - last) / 1000);
    last = stamp;
    frames++;
    if (mode === 'film') {
      const t = Math.max(0, now());
      if (t >= 100) goExplore(100);
      else fr.film(t, Math.floor(t * 60));
    }
    if (mode === 'explore') {
      const t = Math.max(0, now()) % 100;
      const pose = explorer.update(t, dt);
      fr.film(t, frames, { ...pose, roll: 0 });
    }
    // keep the picture moving smoothly: trade a little resolution when frames run long
    if (mode !== 'wait' && dt > 0) {
      slow = slow * 0.95 + dt * 0.05;
      if (stamp - lastScaleChange > 2500) {
        let next = scale;
        if (slow > 1 / 44) next = Math.max(0.55, scale * 0.88);
        else if (slow < 1 / 54) next = Math.min(1, scale * 1.08);
        if (Math.abs(next - scale) > 0.02) { scale = next; resize(); lastScaleChange = stamp; }
      }
    }
    requestAnimationFrame(loop);
  }

  resize();
  // compile every shader once before the film starts, so nothing hitches mid-flight
  for (const t of [11.9, 29.5, 38.6, 46.5, 64.6, 72.2, 0]) fr.film(t, Math.round(t * 60));
  const ring = document.getElementById('ring');
  const arc = document.getElementById('arc');
  arc.style.strokeDashoffset = '8';
  soundReady.then((a) => { buffer = a; }).catch((e) => console.error(e.message)).finally(() => {
    arc.style.strokeDashoffset = '0';
    ring.style.opacity = '0';
    play.classList.add('on');
    mode = 'wait';
    fr.film(0, 0);
    window.__ready = performance.now();
  });
  requestAnimationFrame(loop);
  // frame times (ms) for n displayed frames from film second t0 at a fixed resolution scale: for tools/fpsbench.mjs
  const bench = (t0, n, s, camera = null) => new Promise((done) => {
    mode = 'wait'; scale = s; resize();
    const times = [];
    let i = 0, prev = 0;
    const step = (stamp) => {
      if (i > 1) times.push(stamp - prev);
      prev = stamp;
      if (i++ > n) { done(times); return; }
      fr.film((t0 + i / 60) % 100, i, camera);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  return { explorer, setMode: (m) => { mode = m; }, state: () => ({ mode, scale, slow }), playFilm, goExplore, bench };
}

async function main() {
  const arc = document.getElementById('arc');
  if (RENDER) document.getElementById('ui').remove();
  const soundReady = RENDER ? null : synthesise();
  const app = await boot((p) => { if (!RENDER) arc.style.strokeDashoffset = String(176 * (1 - p)); });
  const { pipeline } = app;
  const fr = () => makeFrameRenderer(app, makeEffects(app.world, app.globals));
  if (RENDER) {
    const W = +(params.get('w') || 1920), H = +(params.get('h') || 1080), SS = +(params.get('ss') || 1.5);
    pipeline.setSize(W, H, SS);
    pipeline.bakeFarShadows(app.world, app.scene);
    const frame = fr();
    window.renderAt = (t) => { const w = ((t % 100) + 100) % 100; frame.film(w, Math.round(w * 60)); };
    window.renderView = (t, pos, tgt, fov = 50) => frame.film(t, Math.round(t * 60), { pos, tgt, fov });
    window.renderAudio = () => synthesise();
  } else {
    pipeline.setSize(1280, 720, 1);
    pipeline.bakeFarShadows(app.world, app.scene);
    await app.mark('shadows', 0.9);
    app.live = live(app, fr(), soundReady);
  }
  app.filmPose = filmPose;
  app.makeExplorer = makeExplorer; // the same collision test the explorer uses, for checking the flight
  window.__app = app;
  return app;
}

window.ready = main().catch((e) => { console.error(e.stack || e); throw e; });

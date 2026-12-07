// Boot: unpack the embedded model, run the film's sentence in a worker, build the city,
// then either play the film, let the visitor explore, or expose the render API.
import * as THREE from 'three';
import { Tokenizer } from './model/engine.js';
import { bakeTextures } from './render/textures.js';
import { Pipeline, sharedUniforms } from './render/pipeline.js';
import { City } from './city.js';
import { Film, DURATION, FPS } from './film.js';
import { startLive } from './live.js';

const params = new URLSearchParams(location.search);
export const RENDER = params.get('render') === '1';

async function asset(id, gz = true) {
  const text = document.getElementById('d-' + id).textContent.trim();
  const res = await fetch('data:application/octet-stream;base64,' + text);
  if (!gz) return res.arrayBuffer();
  const stream = res.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}
const json = async (id) => JSON.parse(new TextDecoder().decode(await asset(id)));

export class Model {
  constructor() {
    const src = document.getElementById('worker-src').textContent;
    this.worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    this.waiting = new Map();
    this.req = 0;
    this.worker.onmessage = (ev) => {
      const m = ev.data;
      if (m.type === 'ready') { this.onready(); return; }
      const w = this.waiting.get(m.req);
      if (!w) return;
      this.waiting.delete(m.req);
      if (m.type === 'error') w.reject(new Error(m.message)); else w.resolve(m);
    };
    this.worker.onerror = (e) => console.error('worker', e.message);
  }

  init(payload, transfer) {
    return new Promise((resolve) => { this.onready = resolve; this.worker.postMessage({ type: 'init', ...payload }, transfer); });
  }

  call(msg) {
    return new Promise((resolve, reject) => {
      const req = ++this.req;
      this.waiting.set(req, { resolve, reject });
      this.worker.postMessage({ ...msg, req });
    });
  }
}

const status = (text, frac) => {
  const el = document.getElementById('load-text'), bar = document.getElementById('load-bar');
  if (el) el.textContent = text;
  if (bar && frac !== undefined) bar.style.width = (frac * 100).toFixed(0) + '%';
};
const frameYield = () => new Promise((r) => setTimeout(r, 0));

async function boot() {
  const t0 = performance.now();
  const canvas = document.getElementById('view');
  const shared = sharedUniforms();
  const pipeline = new Pipeline(canvas, shared, { preserve: RENDER });

  status('Unpacking the model', 0.08);
  const [meta, weights, merges, neurons, layout, freq, filmText] = await Promise.all([
    json('meta'), asset('weights', false), json('tokenizer'), json('neurons'), json('layout'), json('freq'), json('film'),
  ]);
  const tok = new Tokenizer(merges);
  const model = new Model();
  await model.init({ meta, weights, merges, layout, freq }, [weights]);

  status('Running one forward pass', 0.2);
  const result = await model.call({ type: 'run', text: filmText.text });

  status('Casting the textures', 0.45);
  await frameYield();
  const textures = bakeTextures(pipeline.renderer);
  status('Building the city', 0.6);
  await frameYield();
  const labels = Array.from({ length: 4096 }, (_, i) => tok.label(i));
  const city = new City(shared, { textures, labels, layout, freq, neurons });
  city.setData(result);
  status('Lighting', 0.85);
  await frameYield();

  const app = { canvas, shared, pipeline, city, model, tok, filmText, result, filmResult: result, neurons, labels, layout };
  // the soundtrack is rendered once, on its own worker, from the film's own pass
  let audio = null;
  app.renderAudio = () => (audio ??= new Model().call({ type: 'audio', data: app.filmResult.data }));
  app.camera = pipeline.makeCamera(40, 16 / 9);
  app.film = new Film(app);
  console.log(`built in ${((performance.now() - t0) / 1000).toFixed(1)} s (forward ${result.timing.forward.toFixed(0)} ms, bake ${result.timing.bake.toFixed(0)} ms), reversed depth ${pipeline.reversed}`);
  return app;
}

// ---------------------------------------------------------------- one film frame
// How far the picture slides while the shutter is open, in output pixels: points at a few
// depths across the frame, seen from the camera at both ends of the exposure.
const probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];
export function shutterSmear(app, t, shutter, W, H) {
  const [mid, a, b] = probeCams;
  for (const [cam, at] of [[mid, t], [a, t - shutter / 2], [b, t + shutter / 2]]) {
    app.film.camera(at, cam);
    cam.aspect = W / H; cam.near = 0.35; cam.far = 40000;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  const p = new THREE.Vector3(), pa = new THREE.Vector3(), pb = new THREE.Vector3(), dir = new THREE.Vector3();
  let worst = 0;
  // depths in proportion to how far away the shot is looking
  const q = app.film.targetAt(t, [0, 0, 0]);
  const far = Math.max(20, Math.hypot(q[0] - mid.position.x, q[1] - mid.position.y, q[2] - mid.position.z));
  for (const x of [-0.8, -0.3, 0.3, 0.8]) for (const y of [-0.7, 0, 0.7]) for (const depth of [Math.max(8, far * 0.14), far * 0.45, far]) {
    dir.set(x, y, 0.5).unproject(mid).sub(mid.position).normalize();
    p.copy(mid.position).addScaledVector(dir, depth);
    pa.copy(p).project(a); pb.copy(p).project(b);
    if (pa.z > 1 || pb.z > 1) continue;
    worst = Math.max(worst, Math.hypot((pa.x - pb.x) * W / 2, (pa.y - pb.y) * H / 2));
  }
  return worst;
}

// A pure function of t: sub-frames spread over a 1/120 s shutter, jittered across the
// pixel and the lens, averaged, then graded.
export function renderFrame(app, t, opts = {}) {
  const { pipeline, city, camera, shared, film } = app;
  const W = opts.width ?? 1920, H = opts.height ?? 1080, ss = opts.ss ?? 1.5;
  pipeline.resize(Math.round(W * ss), Math.round(H * ss), W, H);
  const shutter = opts.shutter ?? 1 / 120;
  let samples = opts.samples ?? 16;
  // fast passes get more sub-frames, so their streaks stay continuous
  if (opts.maxSamples > samples && !opts.cam) samples = Math.min(opts.maxSamples, Math.max(samples, Math.ceil(shutterSmear(app, t, shutter, W, H) / 1.7)));
  const frame = Math.round(t * FPS);
  shared.uTime.value = t;
  film.apply(t, shared);
  // (opts.cam replaces the path while composing shots)
  const place = opts.cam ? () => {
    const c = opts.cam;
    camera.position.set(...c.pos); camera.up.set(0, 1, 0); camera.fov = c.fov ?? 60; camera.lookAt(...c.target);
    return { exposure: c.exposure ?? 2, aperture: c.aperture ?? 0, focus: c.focus ?? 40 };
  } : (at) => film.camera(at, camera);
  const lensNow = place(t);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  const state = film.state(t);
  city.update(camera, state);
  const exposure = (opts.exposure ?? 1) * lensNow.exposure;
  pipeline.beginAccumulation();
  for (let i = 0; i < samples; i++) {
    const ts = samples > 1 ? t + ((i + 0.5) / samples - 0.5) * shutter : t;
    shared.uTime.value = ts;
    const lens = place(ts);
    camera.aspect = W / H;
    pipeline.prepareCamera(camera, i, samples, lens.aperture, lens.focus);
    shared.uFrame.value = (frame % 97) * 32 + i;
    pipeline.renderSample(city, camera);
    pipeline.accumulate(1 / samples);
    pipeline.sync();
  }
  shared.uTime.value = t;
  const caption = opts.captions === false ? null : film.captions.draw(t, film.chosen);
  pipeline.present(pipeline.accum[0].texture, { exposure, bloom: 0.075, seed: frame + 1, caption });
  return samples;
}

// ---------------------------------------------------------------- debug view
export function renderView(app, v) {
  const { pipeline, city, camera, shared } = app;
  const W = v.width ?? 1920, H = v.height ?? 1080, ss = v.ss ?? 1.5;
  pipeline.resize(Math.round(W * ss), Math.round(H * ss), W, H);
  const samples = v.samples ?? 8;
  shared.uTime.value = v.t ?? 4;
  shared.uFire.value.fill(-100);
  shared.uForestFire.value.fill(-100);
  city.setProgress(() => 1);
  city.uLex.value.z = -1000;
  shared.uLayerGain.value.fill(v.layerGain ?? 1);
  const set = () => {
    camera.position.set(...v.pos);
    camera.fov = v.fov ?? 40;
    camera.aspect = W / H;
    camera.up.set(0, 1, 0);
    camera.lookAt(...v.target);
  };
  set();
  camera.updateProjectionMatrix();
  city.update(camera, v.state ?? {});
  pipeline.beginAccumulation();
  for (let i = 0; i < samples; i++) {
    set();
    const focus = v.focus ?? Math.hypot(v.pos[0] - v.target[0], v.pos[1] - v.target[1], v.pos[2] - v.target[2]);
    pipeline.prepareCamera(camera, i, samples, v.aperture ?? 0, focus);
    shared.uFrame.value = i;
    pipeline.renderSample(city, camera);
    pipeline.accumulate(1 / samples);
    pipeline.sync();
  }
  pipeline.present(pipeline.accum[0].texture, { exposure: v.exposure ?? 1.6, bloom: v.bloom ?? 0.07, seed: 1 });
}

const ready = boot().then((app) => {
  window.app = app;
  window.renderView = (v) => renderView(app, v);
  window.renderAt = (t, opts) => { renderFrame(app, Math.max(0, Math.min(DURATION, t)), opts); };
  window.shutterSmear = (t) => shutterSmear(app, t, 1 / 120, 1920, 1080);
  window.renderAudio = () => app.renderAudio().then((a) => a.wav.slice(0));
  document.getElementById('loading')?.remove();
  if (!RENDER) startLive(app);
  return true;
});
window.ready = ready;
ready.catch((e) => { console.error(e && e.stack || e); status('Could not start: ' + (e?.message ?? e)); });

export { THREE };

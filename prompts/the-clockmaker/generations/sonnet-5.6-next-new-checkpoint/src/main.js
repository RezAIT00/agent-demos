// Entry point: builds the world, exposes the render API, runs the live page.
import * as THREE from 'three';
import { G } from './shaders.js';
import { Pipeline } from './pipeline.js';
import { Film } from './film.js';
import { Live } from './live.js';
import { renderScore } from './audio.js';

const params = new URLSearchParams(location.search);
const RENDER = params.get('render') === '1';

const canvas = document.getElementById('film');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true, alpha: false });
renderer.autoClear = false;
renderer.toneMapping = THREE.NoToneMapping;

let film = null;
let live = null;
// give the loading ring one painted frame before the world is built
const painted = () => new Promise((res) => (RENDER ? res() : requestAnimationFrame(() => setTimeout(res, 0))));
const ready = (async () => {
  if (!RENDER) document.body.classList.add('live');
  await painted();
  const pipeline = new Pipeline(renderer, {
    width: 1080, height: 1350, ss: Number(params.get('ss')) || (RENDER ? 1.5 : 1.0), live: !RENDER, shadowSize: RENDER ? 4096 : 2048,
  });
  if (!RENDER) {
    live = new Live(renderer, canvas);
    window.__live = live;
    live.composeScore();
    await painted();
  }
  film = new Film(renderer, pipeline);
  window.__film = film;
  if (RENDER) await film.warmup();
  else {
    live.attach(film);
    await live.load();
  }
  return true;
})();
window.ready = ready;

// the whole soundtrack, rendered offline: 48 kHz stereo
window.renderAudio = async () => renderScore();

window.gpuInfo = () => {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
};

if (RENDER) {
  document.body.classList.add('render');
  window.renderAt = async (t, opts = {}) => { await ready; await film.renderAt(t, opts); return true; };
  window.readFrame = () => {
    const gl = renderer.getContext();
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const buf = new Uint8Array(w * h * 4);
    renderer.setRenderTarget(null);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    return buf;
  };
}

// Entry point: build the storm, the town and the renderer, then either expose the
// deterministic render API (?render=1) or run the live page.
import { simulateStrike } from '../strike/lightning.js';
import { buildTimeMap, FILM_SECONDS } from '../strike/timemap.js';
import { GROUNDED, STORM } from '../strike/site.js';
import { Pipeline } from './gl/pipeline.js';
import { Director, coronaSites } from './director.js';
import { filmCamera } from './camera.js';
import { restrike } from '../strike/restrike.js';
import { renderAudio } from './audio.js';
import { listenerFor } from './listener.js';

const params = new URLSearchParams(location.search);
export const RENDER_MODE = params.get('render') === '1';

function strikeFor(seed, objects) {
  const sim = simulateStrike({ seed, objects, start: STORM.start, charge: STORM.charge, groundTarget: STORM.groundTarget });
  return { sim, map: buildTimeMap(sim) };
}

async function boot() {
  const canvas = document.getElementById('c');
  const ring = document.getElementById('load');
  const t0 = performance.now();
  const progress = (f) => { if (ring) ring.style.setProperty('--f', f.toFixed(3)); };
  const pipe = new Pipeline(canvas);
  const { sim, map } = strikeFor(STORM.seed, GROUNDED);
  await pipe.init(progress);
  const sites = coronaSites(pipe.town.oakTwigs);
  const director = new Director(sim, map, sites);
  pipe.setDirector(director);
  pipe.makeSplashSystem(filmCamera, (t) => map.tau(t));
  progress(1);
  const info = { loadMs: Math.round(performance.now() - t0), gpu: pipe.gpuName(), triangles: pipe.triangles, timings: pipe.timings, segments: sim.segments.length };
  return { canvas, pipe, sim, map, director, sites, info };
}

function renderFilm(app, t, { width = 1920, height = 1080, scale = 1.5, samples = 4, quality = 1 } = {}) {
  const { pipe } = app;
  const tt = Math.max(0, Math.min(FILM_SECONDS, t));
  const view = filmCamera(tt);
  // more sub-frames when the camera is travelling fast
  let n = samples;
  if (samples > 1) {
    const a = filmCamera(tt - 1 / 240), b = filmCamera(tt + 1 / 240);
    const dir = (c) => { const d = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]]; const l = Math.hypot(...d); return d.map((v) => v / l); };
    const da = dir(a), db = dir(b);
    const turn = Math.hypot(da[0] - db[0], da[1] - db[1], da[2] - db[2]);
    const travel = Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]);
    const px = (turn + travel / 40) * ((height * scale) / (2 * Math.tan((view.vfov * Math.PI) / 360)));
    n = Math.max(samples, Math.min(10, Math.ceil(px / 2.2)));
  }
  return pipe.render(view, {
    t: tt, width: Math.round(width * scale), height: Math.round(height * scale), outWidth: width, outHeight: height,
    samples: n, viewAt: (dt) => filmCamera(tt + dt), quality,
  });
}

const app = boot();

if (RENDER_MODE) {
  document.body.classList.add('render');
  let opts = {};
  window.setRenderOptions = (o) => { opts = o; };
  window.ready = app.then((a) => { document.getElementById('load').remove(); return a.info; });
  window.renderAt = async (t, o) => {
    const a = await app;
    const r = renderFilm(a, t, { ...opts, ...(o || {}) });
    return { exposure: r.exposure };
  };
  // inspection only: any camera at any film time
  window.renderView = async (view, t, o = {}) => {
    const a = await app;
    const { width = 960, height = 540 } = o;
    const r = a.pipe.render({ focus: 50, aperture: 0, vfov: 46, ...view }, { t, width, height, outWidth: width, outHeight: height, samples: 1, ...o });
    return { exposure: r.exposure };
  };
  // the soundtrack: 48 kHz stereo Float32
  window.renderAudio = async () => {
    const a = await app;
    const s = renderAudio({ sim: a.sim, map: a.map, ...listenerFor() });
    return { sampleRate: s.sampleRate, left: s.left, right: s.right, info: s.info };
  };
  // hand it to the capture server as interleaved Float32
  window.sendAudio = async (url) => {
    const s = await window.renderAudio();
    const out = new Float32Array(s.left.length * 2);
    for (let i = 0; i < s.left.length; i++) { out[i * 2] = s.left[i]; out[i * 2 + 1] = s.right[i]; }
    await fetch(url, { method: 'POST', body: out });
    return s.info;
  };
  // read the finished frame and hand it to the capture server
  window.sendFrame = async (url) => {
    const a = await app;
    const gl = a.pipe.renderer.getContext();
    const w = a.canvas.width, h = a.canvas.height;
    const buf = window.frameBuffer && window.frameBuffer.length === w * h * 4 ? window.frameBuffer : (window.frameBuffer = new Uint8Array(w * h * 4));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    await fetch(url, { method: 'POST', body: buf });
  };
  window.app = app;
} else {
  import('./ui.js').then((m) => m.start(app, { restrike }));
}

// Shared dev-scene bootstrap. A dev scene is src/**/NAME.dev.js:
//   import { boot } from '../dev/boot.js';
//   boot(async (engine, params) => { /* add systems/objects, set engine.camPos/camQuat */ });
// Then:  node build.mjs NAME   &&   node tools/shot.mjs dev/NAME --q "seed=5" --out shots/NAME.png
// URL params: w,h (size), frames (steps before screenshot, default 30), dt (default 1/60), bench=N (time N more frames), pr (pixel ratio) + anything you read from `params`.
import { Engine } from '../core/engine.js';

export function params() { return Object.fromEntries(new URLSearchParams(location.search)); }

export async function boot(setup) {
  window.__errors = [];
  window.addEventListener('error', (e) => window.__errors.push(String((e.error && e.error.stack) || e.message)));
  window.addEventListener('unhandledrejection', (e) => window.__errors.push(String((e.reason && e.reason.stack) || e.reason)));
  const p = params();
  const w = +(p.w || 1280), h = +(p.h || 720);
  const canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  try {
    const engine = new Engine({ canvas, width: w, height: h, pixelRatio: +(p.pr || 1) });
    window.engine = engine;
    const gl = engine.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    window.__gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
    window.__gl = { version: gl.getParameter(gl.VERSION), maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE), floatRT: !!gl.getExtension('EXT_color_buffer_float'), halfRT: !!gl.getExtension('EXT_color_buffer_half_float') };
    await setup(engine, p);
    const frames = +(p.frames != null ? p.frames : 30), dt = +(p.dt != null ? p.dt : 1 / 60);
    for (let i = 0; i < frames; i++) await engine.stepAsync(dt);
    if (p.bench) {
      const n = +p.bench, ts = [], px = new Uint8Array(4);
      for (let i = 0; i < n; i++) {
        const t0 = performance.now();
        engine.step(dt);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // forces GPU sync so the time includes the GPU
        ts.push(performance.now() - t0);
      }
      ts.sort((a, b) => a - b);
      const avg = ts.reduce((a, b) => a + b, 0) / n;
      window.__bench = { frames: n, avgMs: +avg.toFixed(2), p95Ms: +ts[Math.floor(n * 0.95)].toFixed(2), maxMs: +ts[n - 1].toFixed(2), fps: +(1000 / avg).toFixed(1) };
    }
    window.__stats = engine.stats();
  } catch (e) {
    window.__errors.push(String((e && e.stack) || e));
  }
  window.__ready = true;
}

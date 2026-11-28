// WP-B QA: real-time-style streaming descent (workers run async, no waiting for chunks) from alt0 -> alt1 with hole detection.
//   node build.mjs b_descent && node tools/shot.mjs dev/b_descent --q "type=terran&seed=7&want=1500&atmo=1&ocean=1&frames=0&n=900&alt0=3e7&alt1=3" --eval "window.__descent" --out shots/b_descent_end.png
// params (see b_common.js) + n (frames), alt0, alt1, sleep (ms between frames, default 3), every (snapshot interval)
import { boot } from '../../dev/boot.js';
import { setupPlanetScene } from './b_common.js';

boot(async (engine, p) => {
  const h = await setupPlanetScene(engine, Object.assign({ horizon: '', sunEl: 60, sunAz: 150, pitch: 14, want: 1500 }, p, { frames: 0 }));
  const gl = engine.renderer.getContext();
  const n = +(p.n || 600), a0 = +(p.alt0 || 3e7), a1 = +(p.alt1 || 3), sleep = +(p.sleep != null ? p.sleep : 3);
  const px = new Uint8Array(4), W = engine.width, H = engine.height;
  const rec = { frames: 0, holes: 0, holeFrames: [], maxPending: 0, maxDraws: 0, maxTris: 0, maxMs: 0, sumMs: 0, worstAlt: 0, levelMax: 0 };
  // sample points: lower band for ground views, centre for nadir views
  for (let i = 0; i < n; i++) {
    const alt = a0 * Math.pow(a1 / a0, i / (n - 1));
    h.altOverride = alt;
    // below 4e5 the b_common camera looks at the horizon (pitch down); above it looks nadir. Force horizon mode for the low half of the path.
    const t0 = performance.now();
    engine.step(1 / 60);
    const ms = performance.now() - t0;
    let bad = 0;
    const pts = alt > 4e5 ? [[0.5, 0.5], [0.45, 0.5], [0.55, 0.5], [0.5, 0.45], [0.5, 0.55]] : [[0.1, 0.06], [0.3, 0.06], [0.5, 0.06], [0.7, 0.06], [0.9, 0.06], [0.2, 0.14], [0.5, 0.14], [0.8, 0.14]];
    for (const [fx, fy] of pts) { gl.readPixels(Math.floor(W * fx), Math.floor(H * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (px[0] + px[1] + px[2] === 0) bad++; }
    rec.frames++;
    if (bad) { rec.holes++; if (rec.holeFrames.length < 40) rec.holeFrames.push([i, +alt.toFixed(1), bad]); }
    const s = engine.stats();
    rec.maxPending = Math.max(rec.maxPending, h.planet.pending());
    rec.maxDraws = Math.max(rec.maxDraws, s.drawCalls); rec.maxTris = Math.max(rec.maxTris, s.triangles);
    rec.sumMs += ms; if (ms > rec.maxMs) { rec.maxMs = ms; rec.worstAlt = alt; }
    for (const nn of h.planet.shownList) if (nn.level > rec.levelMax) rec.levelMax = nn.level;
    await new Promise((r) => setTimeout(r, sleep));
  }
  rec.avgMs = +(rec.sumMs / rec.frames).toFixed(2); rec.maxMs = +rec.maxMs.toFixed(1); delete rec.sumMs;
  // settle, then final frame for the screenshot
  for (let k = 0; k < 40 && h.planet.pending() > 0; k++) await engine.stepAsync(1 / 60);
  await engine.stepAsync(0);
  rec.finalDrawCalls = engine.stats().drawCalls; rec.finalPending = h.planet.pending();
  window.__descent = rec;
});

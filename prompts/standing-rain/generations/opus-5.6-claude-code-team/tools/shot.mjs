// node tools/shot.mjs --out shots/me/a.png [--size 1600x900] [--q "stub=combat"] [--t 2] [--cam x,y,z,tx,ty,tz] [--eval "js using game"] [--every 0.5 --n 6] 
// Steps the game at a fixed 1/60 s to time t, runs --eval (before stepping), and saves PNG(s). Prints console errors and frame cost.
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path'; import os from 'os'; import { serve } from './server.mjs';
const A = {}; for (let i = 2; i < process.argv.length; i += 2) A[process.argv[i].slice(2)] = process.argv[i + 1];
const [w, h] = (A.size || '1600x900').split('x').map(Number), out = A.out || 'shots/shot.png'; fs.mkdirSync(path.dirname(out), { recursive: true });
const s = await serve(), b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const kill = setTimeout(() => { console.error('TIMEOUT'); b.close().finally(() => process.exit(2)); }, (+A.timeout || 150) * 1000);
try {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }); p.on('console', m => { if (m.type() !== 'log' || /READY/.test(m.text())) console.log('[' + m.type() + ']', m.text().slice(0, 1800)); }); p.on('pageerror', e => console.log('[pageerror]', e.message));
  await p.goto(`http://127.0.0.1:${s.port}/index.html?dev=1&${A.q || ''}`); await p.waitForFunction(() => window.game?.ready, null, { timeout: 120000 });
  if (A.eval) console.log('eval ->', await p.evaluate(`(async()=>{const game=window.game;${A.eval}})()`));
  const n = +A.n || 1, every = +A.every || .5; let t = 0, tgt = A.t === undefined ? 1 : +A.t;
  for (let k = 0; k < n; k++, tgt += every) {
    const r = await p.evaluate(({ steps, cam }) => { const g = window.game; if (cam) g.camOverride = cam; for (let i = 0; i < steps - 1; i++) g.step(1 / 60, false); g.step(1 / 60, true); g.step(1e-6, true); const px = new Uint8Array(4), gl = g.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const a = performance.now(); for (let i = 0; i < 10; i++) g.step(1e-6, true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const e = gl.getExtension('WEBGL_debug_renderer_info'); return { url: g.canvas.toDataURL('image/png'), ms: (performance.now() - a) / 10, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles, gpu: gl.getParameter(e.UNMASKED_RENDERER_WEBGL), errors: g.errors, lights: (() => { let c = 0; g.scene.traverse(o => { if (o.isLight) c++; }); return c; })() }; }, { steps: Math.max(1, Math.round((tgt - t) * 60)), cam: A.cam ? A.cam.split(',').map(Number) : null }); t = tgt;
    const f = n > 1 ? out.replace(/\.png$/, `_${String(k).padStart(2, '0')}.png`) : out; fs.writeFileSync(f, Buffer.from(r.url.split(',')[1], 'base64')); delete r.url; console.log(f, 't=' + tgt.toFixed(2), JSON.stringify(r));
  }
} catch (e) { console.error('FAILED', e.message.slice(0, 1500)); process.exitCode = 1; } finally { clearTimeout(kill); await b.close(); s.close(); }

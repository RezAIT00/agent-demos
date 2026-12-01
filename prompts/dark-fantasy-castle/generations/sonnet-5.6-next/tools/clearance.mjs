// Walks the film camera in small steps and reports where something crowds the lens or the picture goes
// nearly black: share of the frame closer than 3 m, nearest distance, and mean brightness.
//   node tools/clearance.mjs [from] [to] [step]
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './browser.mjs';
import { startServer, ROOT } from './server.mjs';
import { build } from './build.mjs';

build({ quiet: true });
const from = +(process.argv[2] ?? 0), to = +(process.argv[3] ?? 60), step = +(process.argv[4] ?? 0.1);
const { server, base } = await startServer();
const { browser, page } = await launch({ width: 384, height: 216 });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(`${base}/castle.html?quality=medium&ss=1&samples=1`);
await page.waitForFunction(() => window.__ready && window.__vm, null, { timeout: 300000 });
const rows = [];
for (let t = from; t <= to + 1e-6; t += step) {
  const at = Math.min(60, +t.toFixed(3));
  rows.push(await page.evaluate(async (t) => {
    await window.renderAt(t);
    const pipe = window.__vm.app.pipe, T = pipe.targets.linDepth, w = T.width, h = T.height;
    const px = new Float32Array(w * h * 4);
    pipe.r.readRenderTargetPixels(T, 0, 0, w, h, px);
    let near = 0, min = 1e9, n = 0;
    for (let i = 0; i < w * h; i += 7) { const d = px[i * 4]; if (d <= 0) continue; n++; if (d < 3) near++; if (d < min) min = d; }
    const gl = pipe.r.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, c = new Uint8Array(W * H * 4);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, c);
    let lum = 0, dark = 0;
    for (let i = 0; i < c.length; i += 4) { const y = 0.2126 * c[i] + 0.7152 * c[i + 1] + 0.0722 * c[i + 2]; lum += y; if (y < 16) dark++; }
    return { t, near: near / n, min, lum: lum / (c.length / 4), dark: dark / (c.length / 4) };
  }, at));
}
await browser.close(); server.close();
fs.writeFileSync(path.join(ROOT, 'tests', 'film_clearance.json'), JSON.stringify(rows));
const bad = rows.filter((r) => r.t > 1.2 && (r.near > 0.18 || r.lum < 22));
console.log(`checked ${rows.length} instants; crowded (over 18% of the frame nearer than 3 m) or nearly black after the fade-in: ${bad.length}`);
for (const r of bad) console.log(`  t=${r.t.toFixed(1).padStart(5)}  near ${(r.near * 100).toFixed(0).padStart(3)}%  nearest ${r.min.toFixed(2).padStart(6)} m  mean ${r.lum.toFixed(0).padStart(3)}/255  below-16 ${(r.dark * 100).toFixed(0)}%`);
const lo = rows.filter((r) => r.t > 1.2).sort((a, b) => a.lum - b.lum).slice(0, 6);
console.log('darkest: ' + lo.map((r) => `${r.t.toFixed(1)}s (${r.lum.toFixed(0)})`).join(', '));

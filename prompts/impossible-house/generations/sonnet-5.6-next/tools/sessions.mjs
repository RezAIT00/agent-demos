// Do two completely separate browser sessions (two bakes) produce the same pixels?
import fs from 'node:fs';
import path from 'node:path';
import { launch, startServer, ROOT } from './browser.mjs';
const times = [0, 4.55, 10.0, 17.8, 20.95, 28.2, 32.66, 35.45, 37.55, 38.62];
const posts = {};
const { srv, url } = await startServer((u, body) => { posts[u] = body; });
const runs = [];
for (let s = 0; s < 2; s++) {
  const { browser, page } = await launch({ width: 1920, height: 1080 });
  await page.goto(url + 'house.html');
  await page.waitForFunction('window.__audioReady || window.__error', null, { timeout: 240000 });
  const frames = [];
  for (const t of times) {
    await page.evaluate(async (t) => {
      window.renderAt(t);
      const gl = window.engine.r.getContext(), p = new Uint8Array(1920 * 1080 * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1920, 1080, gl.RGBA, gl.UNSIGNED_BYTE, p);
      await fetch('/f', { method: 'POST', body: p });
    }, t);
    frames.push(Buffer.from(posts['/f']));
  }
  // and the baked light itself
  const bake = await page.evaluate(() => Object.values(window.engine.cells).map((c) => {
    let h = 2166136261; for (const m of c.staticMeshes) { const a = new Uint32Array(m.geometry.attributes.aGI.array.buffer); for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 16777619) >>> 0; }
    return [c.name, h];
  }));
  runs.push({ frames, bake });
  await browser.close();
}
const report = { bakeHashes: runs.map((r) => r.bake), frames: times.map((t, i) => {
  const a = runs[0].frames[i], b = runs[1].frames[i];
  let n = 0, max = 0, over2 = 0;
  for (let k = 0; k < a.length; k += 4) { const m = Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1]), Math.abs(a[k + 2] - b[k + 2])); if (m) n++; if (m > max) max = m; if (m > 2) over2++; }
  return { t, differingPixels: n, maxDiff: max, pixelsOver2: over2 };
}) };
fs.writeFileSync(path.join(ROOT, 'checks', 'verify', 'cross_session.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report.bakeHashes));
for (const f of report.frames) console.log(JSON.stringify(f));
srv.close();

// Within one session: render many times, render other things in between, render again; bytes must match.
import fs from 'node:fs';
import path from 'node:path';
import { launch, startServer, ROOT } from './browser.mjs';
const { srv, url } = await startServer();
const { browser, page } = await launch({ width: 1920, height: 1080 });
await page.goto(url + 'house.html');
await page.waitForFunction('window.__audioReady || window.__error', null, { timeout: 240000 });
const res = await page.evaluate(async () => {
  const gl = window.engine.r.getContext();
  const grab = () => { const p = new Uint8Array(1920 * 1080 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1920, 1080, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
  const times = [];
  for (let k = 0; k < 80; k++) times.push(Math.round((k * 0.5 + 0.0833) * 60) / 60);
  for (let k = 0; k < 40; k++) times.push(Math.round((19.6 + k * 0.1) * 60) / 60);      // the aqueduct, densely
  const first = [];
  for (const t of times) { window.renderAt(t); first.push(grab()); if (first.length % 20 === 0) await new Promise((r) => setTimeout(r, 0)); }
  const bad = [];
  let worst = 0;
  for (let i = times.length - 1; i >= 0; i--) {          // second pass in reverse order
    window.renderAt(times[i]); const b = grab(), a = first[i];
    let n = 0, max = 0;
    for (let k = 0; k < a.length; k++) { const d = Math.abs(a[k] - b[k]); if (d) { n++; if (d > max) max = d; } }
    if (n) bad.push({ t: times[i], bytes: n, max });
    worst = Math.max(worst, max); first[i] = null;
  }
  return { timesTested: times.length, framesNotByteIdentical: bad.length, worstByteDifference: worst, details: bad.slice(0, 12) };
});
fs.writeFileSync(path.join(ROOT, 'checks', 'verify', 'determinism.json'), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
await browser.close(); srv.close();

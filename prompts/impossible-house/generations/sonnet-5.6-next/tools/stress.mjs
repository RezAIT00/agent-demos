// Diagnostic: re-render chosen times 120 times each, with other frames in between, and report which bytes
// differ from the first render.  node tools/stress.mjs 20.6 22.3
import { launch, startServer } from './browser.mjs';
const { srv, url } = await startServer();
const { browser, page } = await launch({ width: 1920, height: 1080 });
await page.goto(url + 'house.html');
await page.waitForFunction('window.__audioReady || window.__error', null, { timeout: 240000 });
const res = await page.evaluate(async (targets) => {
  const gl = window.engine.r.getContext();
  const grab = () => { const p = new Uint8Array(1920 * 1080 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1920, 1080, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
  const others = [0.4, 2.1, 5.6, 9.9, 12, 15.2, 17.8, 20.9, 23.6, 26.2, 29.9, 32.66, 34.5, 35.5, 37.6, 38.6, 39.7, 6.6, 28.6];
  const out = [];
  for (const t of targets) {
    window.renderAt(t); const base = grab();
    const where = {}; let badRenders = 0; const N = 120; const when = [];
    for (let i = 0; i < N; i++) {
      window.renderAt(others[(i * 7) % others.length]);
      window.renderAt(t); const b = grab();
      let n = 0;
      for (let k = 0; k < b.length; k++) if (b[k] !== base[k]) { n++; const px = k >> 2; const key = `${px % 1920},${1079 - ((px / 1920) | 0)},c${k % 4}:${base[k]}>${b[k]}`; where[key] = (where[key] || 0) + 1; }
      if (n) { badRenders++; when.push(i); }
      if (i % 10 === 9) await new Promise((r) => setTimeout(r, 0));
    }
    out.push({ t, renders: N, badRenders, when: when.slice(0, 40), where: Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 12) });
  }
  return out;
}, process.argv.slice(2).map(Number));
console.log(JSON.stringify(res));
await browser.close(); srv.close();

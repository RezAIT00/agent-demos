// frame cost at the capture resolution: node tools/perf.mjs --t 0,6,11 [--samples 1] [--w 1080] [--ss 1.5]
import { root, startServer, openPage } from './harness.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const times = arg('t', '0').split(',').map(Number), w = +arg('w', 1080), ss = +arg('ss', 1.5), samples = +arg('samples', 1);
const { server, port } = await startServer();
const { page, close } = await openPage(port, `?render=1&w=${w}&ss=${ss}` + (samples ? `&samples=${samples}` : ''), { width: w, height: Math.round(w * 1.25) });
try {
  await page.waitForFunction(() => window.ready, null, { timeout: 180000 });
  await page.evaluate(() => window.ready);
  await page.evaluate(() => { window.__dbg.App.sync = true; });
  for (const t of times) {
    const r = await page.evaluate(async (t) => {
      const gl = document.getElementById('c').getContext('webgl2');
      await window.renderAt(t); gl.finish();
      const a = performance.now(); await window.renderAt(t); gl.finish(); const ms = performance.now() - a;
      return { ms, info: window.renderInfo?.() };
    }, t);
    console.log(`t=${t} ${r.ms.toFixed(0)} ms ${r.info}`);
  }
} finally { await close(); server.close(); }

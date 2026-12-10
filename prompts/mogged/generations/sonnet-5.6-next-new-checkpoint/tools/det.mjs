// determinism: the same t must give the same image whatever was rendered before it
// node tools/det.mjs 0 12.3 25.2 33 39.9 [--w 540]
import { startServer, openPage } from './harness.mjs';
const times = process.argv.slice(2).filter((a) => !a.startsWith('--') && !isNaN(+a)).map(Number);
const wi = process.argv.indexOf('--w'); const w = wi >= 0 ? +process.argv[wi + 1] : 540;
const { server, port } = await startServer();
const { page, close } = await openPage(port, `?render=1&w=${w}&ss=1.5&samples=4`, { width: w, height: Math.round(w * 1.25) });
try {
  await page.evaluate(() => window.ready);
  const hashAt = (t) => page.evaluate(async (t) => {
    await window.renderAt(t);
    const c = document.getElementById('c'), gl = c.getContext('webgl2'); gl.finish();
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b);
    let h = 2166136261, s = 0; for (let i = 0; i < b.length; i++) { h = Math.imul(h ^ b[i], 16777619) >>> 0; s += b[i]; }
    return { h, mean: s / b.length };
  }, t);
  const first = {};
  for (const t of times) first[t] = await hashAt(t);
  const order = [...times].reverse();
  let bad = 0;
  for (const t of order) { const r = await hashAt(t); const same = r.h === first[t].h; if (!same) bad++; console.log('t', t, same ? 'IDENTICAL' : `DIFFERENT (mean ${first[t].mean.toFixed(3)} vs ${r.mean.toFixed(3)})`); }
  console.log(bad ? `${bad} differ` : 'all identical on re-render in reverse order');
} finally { await close(); server.close(); }

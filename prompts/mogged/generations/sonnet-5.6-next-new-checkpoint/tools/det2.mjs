// where do two renders of the same t differ? node tools/det2.mjs 38.6 [other]
import { startServer, openPage } from './harness.mjs';
const t = +process.argv[2], other = +(process.argv[3] || 12.3);
const { server, port } = await startServer();
const { page, close } = await openPage(port, `?render=1&w=540&ss=1.5&samples=4`, { width: 540, height: 675 });
try {
  await page.evaluate(() => window.ready);
  const res = await page.evaluate(async ({ t, other }) => {
    const gl = document.getElementById('c').getContext('webgl2');
    const grab = async (tt) => { await window.renderAt(tt); gl.finish(); const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return { W, H, b }; };
    const cmp = (a, b) => { let n = 0, mx = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let i = 0; i < a.b.length; i += 4) { const d = Math.max(Math.abs(a.b[i] - b.b[i]), Math.abs(a.b[i + 1] - b.b[i + 1]), Math.abs(a.b[i + 2] - b.b[i + 2])); if (d > 0) { n++; mx = Math.max(mx, d); const p = i / 4, x = p % a.W, y = (p / a.W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } return { diffPixels: n, maxDiff: mx, box: [x0, y0, x1, y1] }; };
    const A = await grab(t), B = await grab(t);
    const r1 = cmp(A, B);
    await grab(other);
    const C = await grab(t);
    const r2 = cmp(A, C);
    await grab(0);
    const D = await grab(t);
    return { consecutive: r1, afterOther: r2, afterZero: cmp(A, D) };
  }, { t, other });
  console.log(JSON.stringify(res));
} finally { await close(); server.close(); }

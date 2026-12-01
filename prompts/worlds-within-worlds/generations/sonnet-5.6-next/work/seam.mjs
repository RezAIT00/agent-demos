// Seam test: render T-eps and T+eps around every glass crossing and measure
// the pixel difference (a visible re-base would show up as a large error).
import { serve, open, ROOT } from './harness.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const outDir = join(ROOT, 'work/seam'); mkdirSync(outDir, { recursive: true });
const { server, port } = await serve(async () => {});
const { browser, page } = await open(port, { w: 960, h: 540, ss: 1, quiet: true });
for (const T of [3.7, 10.7, 17.7, 24.7, 31.7]) {
  const r = await page.evaluate(async (T) => {
    const c = document.getElementById('c'); const gl = c.getContext('webgl2');
    const grab = (t) => { window.renderAt(t); const a = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
    const diff = (a, b) => { let s = 0, big = 0; for (let i = 0; i < a.length; i += 4) { const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3; s += d; if (d > 24) big++; } return { mean: +(s / (a.length / 4)).toFixed(3), bigPct: +(100 * big / (a.length / 4)).toFixed(3) }; };
    const e = 0.0005;
    /* the grain seed is per frame index; both samples round to the same frame */
    const a = grab(T - e), b = grab(T + e);
    const ctrlA = grab(T - 0.002), ctrlB = grab(T - 0.001);
    const again = grab(T - e);
    return { across: diff(a, b), control: diff(ctrlA, ctrlB), repeat: diff(a, again) };
  }, T);
  console.log('crossing', T, 'across', JSON.stringify(r.across), ' same-side control', JSON.stringify(r.control), ' repeatability', JSON.stringify(r.repeat));
  for (const [n, t] of [['a', T - 0.0005], ['b', T + 0.0005]]) {
    const url = await page.evaluate((t) => { window.renderAt(t); return document.getElementById('c').toDataURL('image/png'); }, t);
    writeFileSync(join(outDir, `${T}_${n}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
}
await browser.close(); server.close();

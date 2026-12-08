// Loop check: renderAt(0) must match renderAt(100), and the step across the seam must be no bigger than any other step.
import { open } from './browser.mjs';
const { page, errors, close } = await open({ query: '?render=1&w=960&h=540&ss=1', width: 960, height: 540 });
try {
  await page.evaluate(() => window.ready.then(() => 1));
  const out = await page.evaluate(async () => {
    const grab = (t) => { window.renderAt(t); const gl = window.__app.pipeline.r.getContext(); const c = document.getElementById('view');
      const p = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
    const diff = (a, b) => { let s = 0, big = 0; for (let i = 0; i < a.length; i += 4) { const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3; s += d; if (d > 24) big++; } return { mean: +(s / (a.length / 4)).toFixed(3), big: +(big / (a.length / 4) * 100).toFixed(3) }; };
    const f0 = grab(0), f100 = grab(100), last = grab(5999 / 60), f1 = grab(1 / 60), f2 = grab(2 / 60), prev = grab(5998 / 60);
    return { 't0 vs t100': diff(f0, f100), 'seam 5999->0': diff(last, f0), 'step 0->1': diff(f0, f1), 'step 1->2': diff(f1, f2), 'step 5998->5999': diff(prev, last) };
  });
  console.log(out);
  if (errors.length) console.log(errors.slice(0, 3));
} finally { await close(); }

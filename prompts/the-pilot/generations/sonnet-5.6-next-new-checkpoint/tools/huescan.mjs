// quick colour-rule scan on cheap renders: node tools/huescan.mjs 0:39.75:0.25 | 26,27,28  [--all]
import { startServer, launch } from './common.mjs';
const spec = process.argv[2] || '0:39.75:0.5';
const times = spec.includes(':') ? (() => { const [a, b, s] = spec.split(':').map(Number); const r = []; for (let t = a; t <= b + 1e-9; t += s) r.push(+t.toFixed(3)); return r; })() : spec.split(',').map(Number);
const { server, base } = await startServer(async () => {});
const { ctx, page, errors } = await launch('edge-shot');
const NAMES = ['red', 'orange', 'yellow', 'chart', 'green', 'spring', 'cyan', 'azure', 'blue', 'violet', 'magenta', 'rose'];
try {
  await page.goto(`${base}/the-pilot.html?render=1`);
  await page.waitForFunction(() => !!window.ready, null, { timeout: 90000 });
  await page.evaluate(() => window.ready);
  await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 270; c.height = 338; window.__small = c; });
  for (const t of times) {
    const m = await page.evaluate((t) => {
      window.renderAt(t, { ss: 0.5, samples: 6, volPasses: 1, volSteps: 80 });
      const g = window.__small.getContext('2d', { willReadFrequently: true });
      g.drawImage(document.getElementById('c'), 0, 0, 270, 338);
      const px = g.getImageData(0, 0, 270, 338).data, h = new Array(12).fill(0);
      let sum = 0;
      for (let i = 0; i < px.length; i += 4) {
        const r = px[i] / 255, gg = px[i + 1] / 255, b = px[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), d = mx - mn;
        sum += mx;
        if (mx < 0.25 || d / mx < 0.35) continue;
        let hue = mx === r ? ((gg - b) / d + 6) % 6 : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4;
        h[Math.floor(hue * 2) % 12]++;
      }
      const n = px.length / 4;
      return { h: h.map((v) => v / n), v: sum / n };
    }, t);
    const TH = process.argv.includes('--margin') ? 0.036 : 0.03;
    const bins = m.h.filter((v) => v >= TH).length;
    const need = t < 5 ? [4, 0.28] : [3, 0.12];
    const fail = bins < need[0] + (process.argv.includes('--margin') ? 0 : 0) || m.v < need[1];
    const top = m.h.map((v, i) => [NAMES[i], v]).filter((x) => x[1] >= 0.01).sort((a, b) => b[1] - a[1]).map((x) => `${x[0]} ${(x[1] * 100).toFixed(1)}`).join(', ');
    if (fail || process.argv.includes('--all')) console.log(t.toFixed(2), fail ? 'FAIL' : 'ok  ', 'bins', bins, 'V', m.v.toFixed(3), '|', top);
  }
  console.log('scanned', times.length);
} finally { await ctx.close(); server.close(); if (errors.length) process.exitCode = 1; }

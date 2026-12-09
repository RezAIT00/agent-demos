// contact sheet: node tools/sheet.mjs --t 0,2,4 --out tmp/sheet.png [--cols 5] [--q '{...}']
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, startServer, launch } from './common.mjs';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const times = arg('t', '0').includes(':') ? (() => { const [a, b, s] = arg('t').split(':').map(Number); const r = []; for (let t = a; t <= b + 1e-9; t += s) r.push(+t.toFixed(3)); return r; })() : arg('t', '0').split(',').map(Number);
const cols = Number(arg('cols', 5));
const q = Object.assign({ ss: 0.5, samples: 12, volPasses: 1 }, JSON.parse(arg('q', '{}')));
const tw = Number(arg('w', 360)), th = Math.round(tw * 1.25);
const { server, base } = await startServer(async () => {});
const { ctx, page, errors } = await launch('edge-shot');
try {
  await page.goto(`${base}/the-pilot.html?render=1`);
  await page.waitForFunction(() => !!window.ready, null, { timeout: 60000 });
  await page.evaluate(() => window.ready);
  await page.evaluate(([n, cols, tw, th]) => { const c = document.createElement('canvas'); c.width = cols * tw; c.height = Math.ceil(n / cols) * th; window.__sheet = c; }, [times.length, cols, tw, th]);
  for (let i = 0; i < times.length; i++) {
    const ms = await page.evaluate(([t, q, i, cols, tw, th]) => {
      const a = performance.now();
      window.renderAt(t, q);
      const g = window.__sheet.getContext('2d');
      g.imageSmoothingQuality = 'high';
      const x = (i % cols) * tw, y = Math.floor(i / cols) * th;
      g.drawImage(document.getElementById('c'), x, y, tw, th);
      g.fillStyle = '#000'; g.fillRect(x, y, 46, 18); g.fillStyle = '#fff'; g.font = '13px monospace'; g.fillText(t.toFixed(1), x + 5, y + 13);
      return performance.now() - a;
    }, [times[i], q, i, cols, tw, th]);
    if (ms > 3000) console.log('slow frame', times[i], ms.toFixed(0));
  }
  const url = await page.evaluate(() => window.__sheet.toDataURL('image/png'));
  const out = path.resolve(ROOT, arg('out', 'tmp/sheet.png'));
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', out);
} finally { await ctx.close(); server.close(); if (errors.length) process.exitCode = 1; }

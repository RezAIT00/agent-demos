// Test renders. usage:
//   node tools/shot.mjs <out-prefix> [--w 960] [--ss 1] t1 t2 ...        film frames
//   node tools/shot.mjs <out-prefix> --views views.json                   inspection views
import fs from 'node:fs';
import path from 'node:path';
import { startServer } from './server.mjs';
import { openPage } from './browser.mjs';
import { ROOT } from './lib.mjs';

const args = process.argv.slice(2);
const prefix = args.shift();
const opt = { w: 960, ss: 1, views: null, samples: 0 };
const times = [];
while (args.length) {
  const a = args.shift();
  if (a.startsWith('--')) opt[a.slice(2)] = args.shift();
  else times.push(Number(a));
}
const { server, base } = await startServer(async () => {});
const t0 = Date.now();
const { context, page, errors } = await openPage(base, `?render=1&w=${opt.w}&ss=${opt.ss}`);
try {
  const failed = () => errors.find((e) => /Error|error:/.test(e) && !/warning X/.test(e));
  for (let i = 0; i < 100 && !failed(); i++) { if (await page.evaluate(() => window.ready !== undefined)) break; await page.waitForTimeout(300); }
  if (failed()) throw new Error('page failed: ' + failed().slice(0, 1500));
  await page.evaluate(() => window.ready.then(() => 1));
  const info = await page.evaluate(() => ({ gpu: window.gpuName, times: window.app.times }));
  console.log('ready in', ((Date.now() - t0) / 1000).toFixed(1), 's  GPU:', info.gpu);
  console.log('  build steps (ms):', info.times.map((x) => x.join(' ')).join(' | '));
  const dir = path.join(ROOT, '.tmp', 'shots');
  fs.mkdirSync(dir, { recursive: true });
  const items = opt.views ? JSON.parse(fs.readFileSync(opt.views, 'utf8')) : times.map((t) => ({ name: String(t).replace('.', '_'), film: t }));
  for (const it of items) {
    const r = await page.evaluate(async (it) => {
      const a = performance.now();
      const n = it.film !== undefined ? await window.app.film.renderAt(it.film, it.samples ? { samples: it.samples } : {}) : await window.view(it);
      const ms = performance.now() - a;
      return { n, ms, url: document.getElementById('c').toDataURL('image/png') };
    }, it);
    const f = path.join(dir, `${prefix}_${it.name}.png`);
    fs.writeFileSync(f, Buffer.from(r.url.split(',')[1], 'base64'));
    console.log(`  ${f}  samples ${r.n}  ${r.ms.toFixed(0)} ms`);
  }
} finally {
  await context.close();
  server.close();
}

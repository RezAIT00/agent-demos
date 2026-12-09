// Render stills for review. node shots.mjs --t 0,2.5 --samples 24 --ss 1 --out work/shots --tag a
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, png, ROOT } from './lib.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const times = arg('t', '0').split(',').map(Number);
const samples = Number(arg('samples', '24'));
const ss = Number(arg('ss', '1'));
const out = path.resolve(ROOT, arg('out', 'work/shots'));
const tag = arg('tag', '');
const htmlArg = arg('html', '');
const evalCode = arg('eval', '');
fs.mkdirSync(out, { recursive: true });

let pending = null;
const { server, base } = await serve({
  '/frame': async (body, q) => { fs.writeFileSync(q.get('file'), png(body, Number(q.get('w')), Number(q.get('h')))); },
}, htmlArg ? { html: path.resolve(ROOT, htmlArg) } : {});
const ctx = await launch('shots');
const t0 = Date.now();
try {
  const page = await openPage(ctx, base + `?render=1&ss=${ss}`);
  await page.evaluate(() => window.ready);
  console.log('ready in', ((Date.now() - t0) / 1000).toFixed(1), 's;', await page.evaluate(() => window.gpuInfo()));
  if (evalCode) console.log(await page.evaluate(evalCode));
  for (const t of times) {
    const file = path.join(out, `${tag}t${t.toFixed(3).replace('.', '_')}.png`);
    const s = Date.now();
    await page.evaluate(async ([t, samples, file]) => {
      await window.renderAt(t, { samples });
      const buf = window.readFrame();
      await fetch(`/frame?w=1080&h=1350&file=${encodeURIComponent(file)}`, { method: 'POST', body: buf });
    }, [t, samples, file]);
    console.log('t', t, '->', file, ((Date.now() - s) / 1000).toFixed(2), 's');
  }
} finally {
  await ctx.close();
  server.close();
}

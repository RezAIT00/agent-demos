// Render stills of chosen film times for review:
//   node tools/shot.mjs --t 0,1.5,3 [--w 960] [--ss 1] [--n 4] [--out work/shots] [--tag a]
import fs from 'node:fs';
import path from 'node:path';
import { launch, serve, ROOT } from './lib.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const times = String(arg('t', '0')).split(',').map(Number);
const W = +arg('w', 960), H = Math.round(W * 9 / 16), ss = +arg('ss', 1), n = +arg('n', 4);
const out = path.resolve(ROOT, arg('out', 'work/shots'));
const tag = arg('tag', '');
const profile = arg('profile', 'edge-profile');
const html = arg('html', 'two-hundred-ms.html');
fs.mkdirSync(out, { recursive: true });

const { server, port } = await serve();
const { ctx, page } = await launch({ width: W, height: H, profile });
try {
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/${html}?render=1&lazy=1&w=${W}&h=${H}&ss=${ss}&n=${n}${arg('notext') ? '&notext=1' : ''}`, { timeout: 60000 });
  await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
  await page.evaluate(() => window.ready);
  console.log(`ready in ${Date.now() - t0} ms; GPU: ${await page.evaluate(() => window.gpuInfo())}`);
  if (arg('look')) await page.evaluate((j) => { window.__look = JSON.parse(j); }, arg('look'));
  for (const t of times) {
    const r = await page.evaluate(async (t) => {
      const a = performance.now();
      window.renderAt(t);
      window.__engine.sync();
      const b = performance.now();
      const url = document.getElementById('view').toDataURL('image/png');
      return { ms: b - a, url };
    }, t);
    const name = `${tag ? tag + '_' : ''}t${t.toFixed(Math.abs(t * 100 - Math.round(t * 100)) > 1e-6 ? 3 : 2).padStart(5, '0')}.png`;
    fs.writeFileSync(path.join(out, name), Buffer.from(r.url.split(',')[1], 'base64'));
    console.log(`t=${t} -> ${name}  (${r.ms.toFixed(0)} ms)`);
  }
} finally {
  await ctx.close();
  server.close();
}

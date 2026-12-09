// render stills: node tools/shot.mjs --t 0,1,2 --dir tmp/s [--ss 1.5] [--samples 64] [--tag x]
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { ROOT, startServer, launch } from './common.mjs';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const times = arg('t', '0').split(',').map(Number);
const dir = path.resolve(ROOT, arg('dir', 'tmp/s'));
const over = {};
if (arg('ss')) over.ss = Number(arg('ss'));
if (arg('samples')) over.samples = Number(arg('samples'));
if (arg('volpasses')) over.volPasses = Number(arg('volpasses'));
const tag = arg('tag', '');
if (arg('show')) over.show = arg('show');
if (arg('q')) Object.assign(over, JSON.parse(arg('q')));
fs.mkdirSync(dir, { recursive: true });

const { server, base } = await startServer(async () => {});
const { ctx, page, errors } = await launch('edge-shot');
try {
  const t0 = Date.now();
  await page.goto(`${base}/the-pilot.html?render=1`);
  await page.waitForFunction(() => !!window.ready, null, { timeout: 60000 });
  await page.evaluate(() => window.ready);
  console.log('init ms', Date.now() - t0);
  console.log(JSON.stringify(await page.evaluate(() => window.engineInfo())));
  for (const t of times) {
    const r = await page.evaluate(([t, over]) => {
      const a = performance.now();
      window.renderAt(t, over);
      const gl = document.getElementById('c').getContext('webgl2');
      const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { ms: performance.now() - a, url: document.getElementById('c').toDataURL('image/png'), cam: window.camAt(t), err: gl.getError() };
    }, [t, over]);
    const name = `f${t.toFixed(2).padStart(5, '0')}${tag}.png`;
    fs.writeFileSync(path.join(dir, name), Buffer.from(r.url.split(',')[1], 'base64'));
    if (process.argv.includes('--dbg')) console.log(JSON.stringify(await page.evaluate(() => window.dbg())));
    console.log(name, 'ms', r.ms.toFixed(0), 'd', r.cam.d.toExponential(3), 'glerr', r.err);
  }
  try { console.log('vram', execSync('nvidia-smi --query-gpu=memory.used --format=csv,noheader').toString().trim()); } catch {}
} catch (e) {
  console.log('FAILED', e.message);
  process.exitCode = 1;
} finally {
  await ctx.close();
  server.close();
  if (errors.length) { console.log('page errors:', errors.length); process.exitCode = 1; }
}

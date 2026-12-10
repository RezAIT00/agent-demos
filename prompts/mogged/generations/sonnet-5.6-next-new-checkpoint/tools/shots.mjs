// Render stills of chosen times for review.
// node tools/shots.mjs --t 0,1,2 [--w 540] [--ss 1.5] [--samples 4] [--tag a] [--eval file.js]
import fs from 'node:fs';
import path from 'node:path';
import { root, startServer, openPage } from './harness.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const times = arg('t', '0').split(',').map(Number);
const w = +arg('w', 540), ss = +arg('ss', 1.5), samples = +arg('samples', 4), tag = arg('tag', '');
const evalFile = arg('eval', null);
const outDir = path.join(root, 'shots');
fs.mkdirSync(outDir, { recursive: true });

const { server, port } = await startServer();
const t0 = Date.now();
const { page, close } = await openPage(port, `?render=1&w=${w}&ss=${ss}&samples=${samples}`, { width: w, height: Math.round(w * 1.25) });
try {
  await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
  await page.evaluate(() => window.ready);
  const gpu = await page.evaluate(() => window.gpuName);
  console.log('ready in', ((Date.now() - t0) / 1000).toFixed(1), 's on', gpu);
  if (evalFile) await page.evaluate(fs.readFileSync(evalFile, 'utf8'));
  for (const t of times) {
    const a = Date.now();
    const res = await page.evaluate(async (t) => {
      await window.renderAt(t);
      const gl = document.getElementById('c').getContext('webgl2');
      gl.finish();
      const url = document.getElementById('c').toDataURL('image/png');
      return { url, info: window.renderInfo?.() };
    }, t);
    const name = `t${t.toFixed(2).padStart(5, '0')}${tag}.png`;
    fs.writeFileSync(path.join(outDir, name), Buffer.from(res.url.split(',')[1], 'base64'));
    console.log(name, (Date.now() - a) + 'ms', res.info || '');
  }
} finally {
  await close();
  server.close();
}

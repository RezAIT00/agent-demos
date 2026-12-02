// Render chosen film times to PNGs for visual review: node shot.mjs <outdir> t1 t2 ...  (or name=json camera)
import fs from 'node:fs';
import path from 'node:path';
import { launch, ROOT } from './browser.mjs';

const [outdir, ...args] = process.argv.slice(2);
const out = path.resolve(ROOT, outdir);
fs.mkdirSync(out, { recursive: true });
const w = Number(process.env.W || 1920), h = Number(process.env.H || 1080);
const app = await launch({ query: `capture=1&w=${w}&h=${h}&ss=${process.env.SS || 1.5}` });
const info = await app.page.evaluate(() => ({ gpu: window.orchestra.gpu(), timing: window.orchestra.timing, matched: window.orchestra.verification.matched, worst: window.orchestra.verification.worstMs, extra: window.orchestra.verification.extra.length }));
console.log('load ms', app.loadMs, JSON.stringify(info));
for (const a of args) {
  const t0 = Date.now();
  let name, url;
  if (a.includes('=')) {
    const [n, json] = a.split(/=(.*)/s);
    const spec = JSON.parse(json);
    url = await app.page.evaluate((s) => { window.orchestra.renderCam(s.t, s); return document.getElementById('view').toDataURL('image/png'); }, spec);
    name = n;
  } else {
    url = await app.page.evaluate((t) => { window.renderAt(t); return document.getElementById('view').toDataURL('image/png'); }, Number(a));
    name = 't' + Number(a).toFixed(3);
  }
  fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  console.log(name, Date.now() - t0, 'ms');
}
await app.close();

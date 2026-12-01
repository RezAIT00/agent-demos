// Render review frames.
//   node work/shots.mjs out=work/s 1.0 5.5            journey times
//   node work/shots.mjs out=work/s "d:2:x,y,z:x,y,z:fov:t"   free camera in world 2
import { serve, open, ROOT } from './harness.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = { out: 'work/s', w: 1280, h: 720, ss: 1.5 };
const list = [];
for (const a of args) { const m = a.match(/^(out|w|h|ss)=(.*)$/); if (m) opt[m[1]] = m[1] === 'out' ? m[2] : +m[2]; else list.push(a); }
const outDir = resolve(ROOT, opt.out); mkdirSync(outDir, { recursive: true });
const { server, port } = await serve(async () => {});
const t0 = Date.now();
const { browser, page, errors, gpu } = await open(port, opt);
console.log('GPU', gpu, '| load', ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(await page.evaluate(() => window.__stats())));
for (const item of list) {
  const s = Date.now();
  let name, url;
  if (item.startsWith('d:')) {
    const [, k, pos, look, fov = '55', t = '8', tag] = item.split(':');
    name = `d${k}_${tag || pos.replace(/[,.-]/g, '_')}.png`;
    url = await page.evaluate(([k, p, l, f, t]) => { window.debugView(k, p, l, f, t); return document.getElementById('c').toDataURL('image/png'); }, [+k, pos.split(',').map(Number), look.split(',').map(Number), +fov, +t]);
  } else {
    name = `t${(+item).toFixed(3).padStart(6, '0')}.png`;
    url = await page.evaluate((t) => { window.renderAt(t); return document.getElementById('c').toDataURL('image/png'); }, +item);
  }
  writeFileSync(join(outDir, name), Buffer.from(url.split(',')[1], 'base64'));
  console.log(name, (Date.now() - s) + 'ms');
}
if (errors.length) console.log(errors.length, 'console errors/warnings');
await browser.close(); server.close();

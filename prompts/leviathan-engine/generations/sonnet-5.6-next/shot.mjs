// usage: node shot.mjs --t 3,12 [--w 960 --h 540 --ss 1 --out shots --q "cam=..."]
import { openPage, here } from './lib.mjs'; import fs from 'fs'; import path from 'path';
const a = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, arr) => { if (v.startsWith('--')) acc.push([v.slice(2), arr[i + 1]]); return acc; }, []));
const w = +(a.w || 960), h = +(a.h || 540), ss = a.ss || '1', outDir = path.resolve(here, a.out || 'shots'); fs.mkdirSync(outDir, { recursive: true });
const times = (a.t || '12').split(',').map(Number);
const { browser, page } = await openPage({ query: `capture&w=${w}&h=${h}&ss=${ss}` + (a.q ? '&' + a.q : ''), w, h });
const t0 = Date.now();
await page.evaluate(() => window.__ready);
console.log('ready in', Date.now() - t0, 'ms', JSON.stringify(await page.evaluate(() => window.__info)));
for (const t of times) {
  const s = Date.now();
  await page.evaluate((t) => window.__renderFrame(t), t);
  const url = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png'));
  const name = path.join(outDir, `${a.name || 's'}_${String(t).replace('.', 'p')}.png`);
  fs.writeFileSync(name, Buffer.from(url.split(',')[1], 'base64'));
  console.log('t=' + t, (Date.now() - s) + ' ms ->', name);
}
await browser.close();

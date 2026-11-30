// Dev helper: node tools/shot.mjs out.png [t=0] [size=1080] [extra query e.g. "cam=0,900,1,0,0,0,24"] ...more "t|name|query" triples via --multi
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const args = process.argv.slice(2);
const out = args[0] || 'shot.png', t = args[1] || '0', size = +(args[2] || 1080), extra = args[3] || '';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--enable-unsafe-webgpu'] });
const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[' + m.type() + ']', m.text()); });
page.on('pageerror', e => console.log('[pageerror]', e.message, e.stack));
const url = pathToFileURL(path.join(root, 'disney-world.html')).href + `?render=1&size=${size}&t=${t}` + (extra ? '&' + extra : '');
const t0 = Date.now();
await page.goto(url);
await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
const info = await page.evaluate(() => window.__info);
console.log('ready in', Date.now() - t0, 'ms', JSON.stringify(info));
// each remaining arg after the 4th: "t,filename[,query-less camera override as cam string]"
const shots = [[+t, out, null]];
for (const a of args.slice(4)) { const [tt, name, ...cam] = a.split('|'); shots.push([+tt, name, cam.length ? cam.join('|') : null]); }
for (const [tt, name, cam] of shots) {
  const data = await page.evaluate(([tt, cam]) => { if (cam) window.__setCam(cam); else if (window.__setCam) window.__setCam(null); window.renderAt(tt); return document.querySelector('canvas').toDataURL('image/png'); }, [tt, cam]);
  fs.writeFileSync(path.resolve(root, name), Buffer.from(data.split(',')[1], 'base64'));
  console.log('wrote', name);
}
await browser.close();

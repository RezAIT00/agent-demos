// Checks the render contract: determinism, t=12 === t=0, a smooth loop seam, and that the live page plays.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { openDiorama, grab, root } from './browser.mjs';
import { createHash } from 'node:crypto';

mkdirSync(join(root, 'work'), { recursive: true });
const md5 = (b) => createHash('md5').update(b).digest('hex');
const { browser, page, info } = await openDiorama({ ss: 2, samples: 12 });
console.log('GPU:', info.gpu);

const a = await grab(page, 3.3);
await grab(page, 7.9);
await grab(page, 0.2);
const b = await grab(page, 3.3);
console.log('same frame re-rendered after others  :', md5(a) === md5(b) ? 'IDENTICAL' : 'DIFFERENT');
const z0 = await grab(page, 0);
const z12 = await grab(page, 12);
console.log('renderAt(12) vs renderAt(0)          :', md5(z0) === md5(z12) ? 'IDENTICAL' : 'DIFFERENT');

// mean absolute pixel difference between consecutive frames, around the seam and mid-loop
const diff = (p, q) => page.evaluate(async ([p, q]) => {
  const load = async (s) => { const im = new Image(); im.src = 'data:image/png;base64,' + s; await im.decode(); const c = new OffscreenCanvas(im.width, im.height); const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, im.width, im.height).data; };
  const A = await load(p), B = await load(q);
  let s = 0, n = 0;
  for (let i = 0; i < A.length; i += 4) { s += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); n += 3; }
  return s / n;
}, [p.toString('base64'), q.toString('base64')]);
const f = async (n) => grab(page, n / 30);
const seq = {};
for (const n of [357, 358, 359, 0, 1, 2, 3]) seq[n] = await f(n);
const pairs = [[357, 358], [358, 359], [359, 0], [0, 1], [1, 2], [2, 3]];
for (const [p, q] of pairs) console.log(`  frame ${String(p).padStart(3)} -> ${String(q).padStart(3)} : ${(await diff(seq[p], seq[q])).toFixed(3)}${p === 359 ? '   <- loop seam' : ''}`);
await browser.close();

// live mode: opened normally, it must animate on its own without errors
const live = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const lp = await live.newPage({ viewport: { width: 1280, height: 800 } });
const logs = [];
lp.on('console', (m) => { if (/error|warning/i.test(m.type())) logs.push(m.text()); });
lp.on('pageerror', (e) => logs.push(e.message));
await lp.goto(pathToFileURL(join(root, 'disney-world.html')).href);
await lp.waitForFunction(() => !document.getElementById('loading') || window.__error, null, { timeout: 120000 });
const s1 = await lp.screenshot();
const fps = await lp.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 4000) requestAnimationFrame(tick); else res(n / ((performance.now() - t0) / 1000)); }; requestAnimationFrame(tick); }));
const s2 = await lp.screenshot();
writeFileSync(join(root, 'work', 'live.png'), s2);
console.log('live page animates                   :', md5(s1) !== md5(s2) ? 'YES' : 'NO', ` ~${fps.toFixed(0)} fps at 1280x800`);
console.log('live console errors/warnings         :', logs.length ? logs.slice(0, 8).join(' | ') : 'none');
const err = await lp.evaluate(() => window.__error || null);
if (err) console.log(err);
await live.close();

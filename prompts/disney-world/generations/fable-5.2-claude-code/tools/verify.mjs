// determinism + loop-seam + live-mode checks
import { chromium } from 'playwright-core';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const url = pathToFileURL(path.join(root, 'disney-world.html')).href;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 1 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(url + '?render=1&size=1080'); await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
const h = async (t) => crypto.createHash('sha1').update(await page.evaluate((t) => { window.renderAt(t); return document.querySelector('canvas').toDataURL('image/png'); }, t)).digest('hex').slice(0, 12);
const a = await h(0), b = await h(5.3), c = await h(0), d = await h(12), e = await h(5.3), f = await h(17.3);
console.log('t=0', a, '| t=5.3', b, '| t=0 again', c, '| t=12', d, '| t=5.3 again', e, '| t=17.3', f);
console.log('repeatable:', a === c && b === e, '| seam t=12 == t=0:', a === d, '| periodic:', b === f, '| guests:', await page.evaluate(() => window.__guests));
await page.goto(url); await page.waitForFunction('window.__ready === true', null, { timeout: 180000 }); await page.waitForTimeout(2500);
const live = await page.evaluate(() => { const c = document.querySelector('canvas'); return { w: c.width, h: c.height, info: window.__info }; });
console.log('live mode ok:', JSON.stringify(live), '| errors:', errs.length ? errs : 'none');
await browser.close();

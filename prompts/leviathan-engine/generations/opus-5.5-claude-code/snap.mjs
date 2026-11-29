// dev helper: render selected times to PNG stills.  usage: node snap.mjs out_prefix t1 t2 ...
import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';
const root = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const exe = path.join(process.env.LOCALAPPDATA, 'ms-playwright/chromium_headless_shell-1223/chrome-headless-shell-win64/chrome-headless-shell.exe');
const [prefix, ...times] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--enable-unsafe-swiftshader=false'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('console', m => console.log('[page]', m.type(), m.text().slice(0, 2000)));
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', async (route) => {
  const rel = route.request().url().split('three@0.160.0/')[1];
  const file = path.join(root, 'node_modules/three', rel);
  route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
});
const t0 = Date.now();
await page.goto('file:///' + path.join(root, 'index.html').split(path.sep).join('/') + '?capture' + (process.env.Q ? '&' + process.env.Q : ''));
await page.waitForFunction(() => window.__ready === true || document.getElementById('load').textContent.startsWith('ERROR'), null, { timeout: 600000 });
console.log('ready in', Date.now() - t0, 'ms');
const canvas = await page.$('canvas');
for (const t of times) {
  const s = Date.now();
  await page.evaluate((t) => window.__renderFrame(t), parseFloat(t));
  const r = Date.now();
  await canvas.screenshot({ path: `${prefix}_${t}.png` });
  console.log('t', t, 'render', r - s, 'ms', 'shot', Date.now() - r, 'ms');
}
await browser.close();

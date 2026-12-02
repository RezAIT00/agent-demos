// Shared browser harness: real GPU, local copy of the pinned three.js, console capture.
const { chromium } = require('playwright-core');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ARGS = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'];

async function open(opts = {}) {
  const browser = await chromium.launch({ executablePath: EDGE, headless: opts.headless !== false, args: ARGS.concat(opts.args || []) });
  const context = await browser.newContext({ viewport: { width: opts.width || 1280, height: opts.height || 720 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => { const t = `[${m.type()}] ${m.text()}`; logs.push(t); if (opts.echo || m.type() === 'error' || m.type() === 'warning') console.log(t.slice(0, 3000)); });
  page.on('pageerror', (e) => { logs.push('[pageerror] ' + e.message); console.log('[pageerror]', e.stack || e.message); });
  if (!opts.cdn) {
    await context.route('https://cdn.jsdelivr.net/npm/three@0.187.0/**', (route) => {
      const rel = route.request().url().split('three@0.187.0/')[1];
      const file = path.join(__dirname, 'node_modules/three', rel);
      route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(file) });
    });
  }
  const url = 'file:///' + path.join(ROOT, 'prismhold-realms.html').replace(/\\/g, '/') + (opts.query || '');
  const t0 = Date.now();
  await page.goto(url);
  await page.waitForFunction(() => window.PH_GAME && window.PH_GAME.ready, null, { timeout: opts.bootTimeout || 90000 });
  return { browser, context, page, logs, bootMs: Date.now() - t0 };
}
async function grab(page, file) {
  const data = await page.evaluate(() => document.getElementById('view').toDataURL('image/png'));
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
}
module.exports = { open, grab, ROOT };

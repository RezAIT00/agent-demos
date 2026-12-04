const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const args = {};
for (const a of process.argv.slice(2)) {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  if (m) args[m[1]] = m[2] === undefined ? true : m[2];
}
const FRAMES = parseInt(args.frames || '420', 10);
const FPS = 30;
const DURATION = 14;
const OUT = args.out || path.join(__dirname, 'frames');
const TIMES = args.times ? args.times.split(',').map(Number) : null;
const PORT = args.port || '47311';

fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    headless: args.headed ? false : true,
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--disable-gpu-sandbox',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--window-size=2600,1500',
      '--disable-frame-rate-limit',
      '--disable-dev-shm-usage',
    ],
  });
  const page = await browser.newPage({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('PAGE ERROR:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE:', m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/paris.html?capture=1${args.q ? '&' + args.q : ''}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction('window.__ready === true', null, { timeout: 60000 });
  const gl = await page.evaluate('window.__glInfo');
  console.log('GPU:', gl);
  if (/swiftshader/i.test(gl)) { console.error('WARNING: SwiftShader detected — GPU not used'); }

  const t0 = Date.now();
  if (TIMES) {
    for (const t of TIMES) {
      const b64 = await page.evaluate((tt) => window.renderAtPNG(tt), t);
      const name = 'test_t' + t.toFixed(2) + '.png';
      fs.writeFileSync(path.join(OUT, name), Buffer.from(b64.split(',')[1], 'base64'));
      console.log('wrote', name);
    }
  } else {
    for (let i = 0; i < FRAMES; i++) {
      const t = i / FPS;
      const b64 = await page.evaluate((tt) => window.renderAtPNG(tt), t);
      const name = 'f_' + String(i).padStart(4, '0') + '.png';
      fs.writeFileSync(path.join(OUT, name), Buffer.from(b64.split(',')[1], 'base64'));
      if (i % 30 === 0) {
        const el = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`frame ${i}/${FRAMES}  (${el}s elapsed)`);
      }
    }
  }
  console.log('done in', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
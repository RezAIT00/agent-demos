import { chromium } from 'playwright-core';
import path from 'path';
import fs from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(__dirname, 'test-frames');
fs.mkdirSync(OUT_DIR, { recursive: true });

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const USER_DATA_DIR = path.join(__dirname, '.edge-profile-test');
const HTML_URL = pathToFileURL(path.join(ROOT, 'titan-mech.html')).href + '?render=1&ssaa=2&mb=3';

const TIMES = [0.45, 1.55, 2.38, 3.28, 4.75, 5.80, 6.95, 7.35, 9.05, 10.35, 11.80, 13.80, 14.85];

const ctx = await chromium.launchPersistentContext(USER_DATA_DIR, {
  executablePath: EDGE_PATH,
  headless: true,
  viewport: { width: 1920, height: 1080 },
  args: [
    '--use-angle=d3d11',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
    '--disable-gpu-sandbox',
    '--no-first-run',
    '--no-default-browser-check',
  ],
});

try {
  const page = ctx.pages()[0] || await ctx.newPage();
  page.on('console', m => console.log('[PAGE]', m.type(), m.text()));
  page.on('pageerror', e => console.error('[PAGEERROR]', e.message, e.stack));

  await page.goto(HTML_URL, { waitUntil: 'load' });
  const gpu = await page.evaluate(() => window.__TITAN_DEBUG__.getGpuInfo());
  console.log('GPU:', JSON.stringify(gpu));

  const t0 = Date.now();
  for (const t of TIMES) {
    const fStart = Date.now();
    const state = await page.evaluate(ts => {
      window.renderFrame(ts);
      return window.__TITAN_DEBUG__.getSimState();
    }, t);
    const fname = `t_${t.toFixed(2).replace('.', '_')}.png`;
    await page.screenshot({ path: path.join(OUT_DIR, fname), type: 'png' });
    console.log(`Rendered ${fname} in ${Date.now() - fStart}ms |`, JSON.stringify(state));
  }
  const evLog = await page.evaluate(() => window.__TITAN_DEBUG__.getEventLog());
  console.log('EVENT LOG:', JSON.stringify(evLog, null, 2));
  console.log(`Total test-frame time: ${((Date.now() - t0) / 1000).toFixed(2)}s`);
} finally {
  await ctx.close();
}

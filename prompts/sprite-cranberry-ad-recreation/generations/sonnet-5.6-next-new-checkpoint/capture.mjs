// Opens index.html in headless Chromium on the GPU. three.js requests are served from node_modules
// (same pinned version as the CDN URL in the page) so renders do not depend on the network.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const dir = path.dirname(fileURLToPath(import.meta.url));

export async function openPage() {
  const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text().slice(0, 700)); });
  page.on('pageerror', (e) => console.log('[error]', e.message, (e.stack || '').split('\n').slice(0, 4).join(' | ')));
  await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => {
    const rel = route.request().url().split('three@0.170.0/')[1];
    route.fulfill({ body: fs.readFileSync(path.join(dir, 'node_modules/three', rel)), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto(pathToFileURL(path.join(dir, 'index.html')).href + '?capture');
  await page.waitForFunction('window.ready !== undefined', null, { timeout: 60000 });
  await page.evaluate(() => window.ready);
  return { browser, page };
}

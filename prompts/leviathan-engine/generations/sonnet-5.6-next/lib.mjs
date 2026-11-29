import { chromium } from 'playwright';
import path from 'path'; import fs from 'fs'; import { fileURLToPath, pathToFileURL } from 'url';
export const here = path.dirname(fileURLToPath(import.meta.url));
const exe = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium_headless_shell-1223', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
export async function openPage({ query = 'capture', w = 1920, h = 1080, verbose = true } = {}) {
  const browser = await chromium.launch({
    executablePath: exe, headless: true,
    args: ['--use-angle=d3d11', '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--js-flags=--max-old-space-size=8192'],
  });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  // serve the pinned three.js build from the local npm copy (same files as the CDN import map) so rendering never depends on the network
  const prefix = 'https://cdn.jsdelivr.net/npm/three@0.160.0/';
  await page.route(prefix + '**', async (route) => {
    const rel = route.request().url().slice(prefix.length).split('?')[0];
    const f = path.join(here, 'node_modules', 'three', rel);
    if (fs.existsSync(f)) await route.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
    else await route.continue();
  });
  page.on('console', (m) => { const t = m.type(); if (verbose && (t === 'error' || t === 'warning' || t === 'log')) console.log('[page ' + t + ']', m.text().slice(0, 1500)); });
  page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 1500)));
  const url = pathToFileURL(path.join(here, 'index.html')).href + '?' + query;
  await page.goto(url);
  return { browser, page };
}

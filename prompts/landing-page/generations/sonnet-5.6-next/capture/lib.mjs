// Shared launcher for the capture scripts: real headless Edge on the GPU.
import { chromium } from 'playwright-core';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

export const here = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(here, '..');
export const pageUrl = (query = '') => pathToFileURL(path.join(root, 'index.html')).href + query;

export async function open({ width = 1440, height = 900, dsf = 1, query = '?capture', quiet = false } = {}) {
  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--hide-scrollbars'],
  });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dsf, colorScheme: 'light' });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => { logs.push(`${m.type()}: ${m.text()}`); if (!quiet && (m.type() === 'error' || m.type() === 'warning')) console.log('console', m.type(), m.text().slice(0, 1500)); });
  page.on('pageerror', (e) => { logs.push('pageerror: ' + e.message); console.log('PAGEERROR', e.message); });
  await page.goto(pageUrl(query), { waitUntil: 'load' });
  await page.evaluate(() => window.__sidera.ready);
  const error = await page.evaluate(() => window.__sidera.error);
  if (error) console.log('INIT ERROR:', error.slice(0, 3000));
  return { browser, context, page, logs };
}

export const run = (page, seconds, fps = 60) => page.evaluate(([s, f]) => window.__sidera.run(s, f), [seconds, fps]);

export const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

export async function gpuName(page) {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  });
}

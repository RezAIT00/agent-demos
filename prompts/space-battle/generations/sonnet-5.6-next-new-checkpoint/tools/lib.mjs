// Shared helpers for the headless tools: local static server on a random
// 4xxxx port and an Edge instance running WebGL on the discrete GPU.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function startServer(onPost) {
  const server = http.createServer((req, res) => {
    if (req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        try {
          await onPost?.(req.url, Buffer.concat(chunks));
          res.writeHead(200); res.end('ok');
        } catch (e) {
          res.writeHead(500); res.end(String(e));
        }
      });
      return;
    }
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    const file = path.join(root, url === '/' ? 'battle.html' : url);
    if (!file.startsWith(root) || !fs.existsSync(file)) {
      res.writeHead(404); res.end('not found'); return;
    }
    const type = file.endsWith('.html') ? 'text/html' : file.endsWith('.js') || file.endsWith('.mjs') ? 'text/javascript' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  let port;
  for (let attempt = 0; attempt < 20; attempt++) {
    port = 40000 + Math.floor(Math.random() * 9999);
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', resolve);
      });
      break;
    } catch (e) { if (attempt === 19) throw e; }
  }
  return { server, port, url: `http://127.0.0.1:${port}`, close: () => server.close() };
}

export const GPU_ARGS = [
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu',
  '--enable-webgl', '--disable-gpu-watchdog', '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  '--autoplay-policy=no-user-gesture-required',
];

export async function launch({ headless = true, width = 1920, height = 1080 } = {}) {
  const browser = await chromium.launch({ channel: 'msedge', headless, args: GPU_ARGS });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => {
    const t = m.text();
    logs.push(`[${m.type()}] ${t}`);
    if (m.type() === 'error' || m.type() === 'warning' || t.startsWith('init') || t.startsWith('[k]')) console.log(`  page ${m.type()}: ${t.slice(0, 3000)}`);
  });
  page.on('pageerror', (e) => { console.log('  PAGE ERROR:', e.message); logs.push('pageerror ' + e.message); });
  return { browser, context, page, logs };
}

export async function openPage(page, url, timeout = 240000) {
  await page.goto(url, { waitUntil: 'load', timeout });
  await page.waitForFunction('window.__ready === true || window.__failed', null, { timeout });
  const failed = await page.evaluate('window.__failed || null');
  if (failed) throw new Error('page init failed: ' + failed);
}

export async function saveCanvas(page, file) {
  const dataUrl = await page.evaluate(() => document.getElementById('view').toDataURL('image/png'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
}

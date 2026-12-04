// Shared helpers: local static server on a random 4xxxx port + headless Edge with real GPU.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };

export async function startServer() {
  for (let attempt = 0; attempt < 40; attempt++) {
    const port = 40000 + Math.floor(Math.random() * 10000);
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
      const p = path.join(root, rel || 'disney-world.html');
      if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(p).pipe(res);
    });
    const ok = await new Promise((r) => { server.once('error', () => r(false)); server.listen(port, '127.0.0.1', () => r(true)); });
    if (ok) return { server, port };
  }
  throw new Error('no free port in 4xxxx');
}

export async function launch() {
  const exe = process.env.BROWSER || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  return chromium.launch({
    executablePath: exe,
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--enable-webgl', '--disable-gpu-vsync', '--disable-frame-rate-limit'],
  });
}

export async function openPage(browser, port, query, viewport = { width: 1080, height: 1080 }) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${(e.stack || '').split('\n').slice(0, 6).join('\n')}`));
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/disney-world.html?${query}`, { waitUntil: 'load', timeout: 240000 });
  let ready = true;
  try { await page.waitForFunction(() => window.__ready === true, null, { timeout: 300000 }); }
  catch (e) { ready = false; }
  return { page, logs, ready, loadMs: Date.now() - t0 };
}

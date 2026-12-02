// Shared harness: a local server on a random 4xxxx port and the machine's Edge, headless, on the real GPU.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

export async function serve(onPost) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => { try { await onPost(url, Buffer.concat(chunks)); res.end('ok'); } catch (e) { res.statusCode = 500; res.end(String(e)); } });
      return;
    }
    if (url.pathname === '/orchestra.html') { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(fs.readFileSync(path.join(ROOT, 'orchestra.html'))); return; }
    res.statusCode = 404; res.end();
  });
  for (;;) {
    const port = 40000 + Math.floor(Math.random() * 9000);
    const ok = await new Promise((r) => { server.once('error', () => r(false)); server.listen(port, '127.0.0.1', () => r(true)); });
    if (ok) return { server, port, base: `http://127.0.0.1:${port}` };
  }
}

export async function launch({ query = 'capture=1&w=1920&h=1080&ss=1.5', onPost = () => {}, viewport = { width: 1920, height: 1080 }, quiet = false } = {}) {
  const s = await serve(onPost);
  const browser = await chromium.launch({
    executablePath: EDGE, headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--enable-webgl', '--disable-background-timer-throttling', '--js-flags=--max-old-space-size=4096'],
  });
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { errors.push(m.text()); if (!quiet) console.log('[page]', m.text().slice(0, 600)); } });
  page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
  const t0 = Date.now();
  await page.goto(`${s.base}/orchestra.html?${query}`);
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 30000 });
  await page.evaluate(() => window.ready, null);
  const loadMs = Date.now() - t0;
  return { page, browser, errors, loadMs, base: s.base, close: async () => { await browser.close(); s.server.close(); } };
}

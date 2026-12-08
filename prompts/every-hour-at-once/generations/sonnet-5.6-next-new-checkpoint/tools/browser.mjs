// Launch Edge on the real GPU with the built page, serving three.js from the local pinned copy.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function serve(handler) {
  return new Promise((resolve) => {
    const port = 40000 + Math.floor(Math.random() * 9000);
    const server = http.createServer((req, res) => {
      if (handler && handler(req, res)) return;
      const url = new URL(req.url, 'http://x');
      const file = path.join(ROOT, decodeURIComponent(url.pathname));
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream';
      res.writeHead(200, { 'content-type': type });
      fs.createReadStream(file).pipe(res);
    });
    server.on('error', () => resolve(serve(handler)));
    server.listen(port, '127.0.0.1', () => resolve({ port, close: () => server.close(), server }));
  });
}

export async function open({ query = '', width = 1920, height = 1080, profile = 'profile', handler = null, cdn = false, quiet = false } = {}) {
  const srv = await serve(handler);
  const context = await chromium.launchPersistentContext(path.join(ROOT, '.tmp', profile), {
    channel: 'msedge',
    headless: true,
    viewport: { width, height },
    deviceScaleFactor: 1,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog=false', '--autoplay-policy=no-user-gesture-required', '--js-flags=--max-old-space-size=8192'],
  });
  const page = context.pages()[0] || (await context.newPage());
  const errors = [];
  page.on('console', (m) => {
    const text = m.text();
    if (m.type() === 'error' || m.type() === 'warning') errors.push(text);
    if (!quiet && !text.includes('GPU stall due to ReadPixels')) console.log(`[page ${m.type()}] ${text.slice(0, 3000)}`);
  });
  page.on('pageerror', (e) => { errors.push(String(e)); console.log('[pageerror]', e.stack || String(e)); });
  if (!cdn) {
    await page.route('https://cdn.jsdelivr.net/npm/three@*/**', (route) => {
      const m = route.request().url().match(/three@[^/]+\/(.*)$/);
      const file = path.join(ROOT, 'node_modules', 'three', m[1]);
      route.fulfill({ body: fs.readFileSync(file), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
    });
  }
  await page.goto(`http://127.0.0.1:${srv.port}/every-hour-at-once.html${query}`, { waitUntil: 'load', timeout: 120000 });
  const close = async () => { await context.close(); srv.close(); };
  return { page, context, errors, close, port: srv.port };
}

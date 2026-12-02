// Shared headless harness: random 4xxxx-port static server + Edge on the real GPU (ANGLE D3D11).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const threeDir = path.join(root, 'tools', 'node_modules', 'three');

export const GPU_ARGS = [
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu',
  '--enable-unsafe-swiftshader=false', '--disable-gpu-vsync', '--disable-frame-rate-limit',
  '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
];

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.json': 'application/json' };

export async function startServer(handlers = {}) {
  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') { res.end(); return; }
    const u = new URL(req.url, 'http://x');
    if (handlers[u.pathname]) {
      const chunks = [];
      req.on('data', c => chunks.push(c));
      req.on('end', async () => {
        try { const out = await handlers[u.pathname](Buffer.concat(chunks), u.searchParams); res.end(out || 'ok'); }
        catch (e) { console.error(e); res.statusCode = 500; res.end(String(e)); }
      });
      return;
    }
    const p = path.join(root, decodeURIComponent(u.pathname === '/' ? '/ship.html' : u.pathname));
    if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.statusCode = 404; res.end('no'); return; }
    res.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    fs.createReadStream(p).pipe(res);
  });
  for (let i = 0; i < 40; i++) {
    const port = 40000 + Math.floor(Math.random() * 9999);
    const ok = await new Promise(r => { server.once('error', () => r(false)); server.listen(port, '127.0.0.1', () => r(true)); });
    if (ok) return { server, port };
  }
  throw new Error('no port');
}

export async function openPage({ width = 1920, height = 1080, query = '', handlers = {}, headless = true, log = true } = {}) {
  const { server, port } = await startServer(handlers);
  const browser = await chromium.launch({ channel: 'msedge', headless, args: GPU_ARGS });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', m => { const s = `[${m.type()}] ${m.text()}`; logs.push(s); if (log && (m.type() === 'error' || m.type() === 'warning' || m.text().startsWith('SP:'))) console.log(s.slice(0, 3000)); });
  page.on('pageerror', e => { logs.push('[pageerror] ' + e.stack); console.log('[pageerror]', e.stack || e.message); });
  // Serve the pinned three.js from the local npm copy of the same exact version (the page itself still points at jsdelivr).
  await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', async route => {
    const rel = new URL(route.request().url()).pathname.replace('/npm/three@0.170.0/', '');
    const f = path.join(threeDir, rel);
    if (fs.existsSync(f)) await route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(f) });
    else await route.continue();
  });
  await page.goto(`http://127.0.0.1:${port}/ship.html${query}`, { waitUntil: 'load' });
  const close = async () => { await browser.close(); server.close(); };
  return { page, browser, server, port, logs, close };
}

export async function waitReady(page, timeout = 240000) {
  await page.waitForFunction(() => window.__ready === true || window.__bootError, null, { timeout, polling: 200 });
  const err = await page.evaluate(() => window.__bootError || null);
  if (err) throw new Error('boot error: ' + err);
}

export function dataUrlToFile(dataUrl, file) {
  fs.writeFileSync(file, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
}

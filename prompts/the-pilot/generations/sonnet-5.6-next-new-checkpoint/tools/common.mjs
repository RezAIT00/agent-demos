// shared: local server on a random 4xxxx port, Edge with its own profile, three.js served from node_modules
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.wav': 'audio/wav' };

export function startServer(onPost) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        try { await onPost(url, Buffer.concat(chunks)); res.writeHead(200); res.end('ok'); } catch (e) { res.writeHead(500); res.end(String(e)); }
      });
      return;
    }
    const file = path.join(ROOT, decodeURIComponent(url.pathname));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    const tryListen = (n) => {
      const port = 40000 + Math.floor(Math.random() * 9999);
      server.once('error', (e) => (n > 0 ? tryListen(n - 1) : reject(e)));
      server.listen(port, '127.0.0.1', () => resolve({ server, port, base: `http://127.0.0.1:${port}` }));
    };
    tryListen(8);
  });
}

export async function launch(profile = 'edge-profile', { width = 1080, height = 1350, log = true } = {}) {
  const ctx = await chromium.launchPersistentContext(path.join(ROOT, 'tmp', profile), {
    executablePath: EDGE,
    headless: true,
    viewport: { width, height },
    deviceScaleFactor: 1,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-high-performance-gpu', '--disable-gpu-vsync', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disk-cache-dir=' + path.join(ROOT, 'cache', 'edge'), '--js-flags=--max-old-space-size=8192', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  const errors = [];
  if (log) {
    page.on('console', (m) => { const s = m.text(); if (m.type() === 'error' || m.type() === 'warning' || /^\[pilot\]/.test(s)) { console.log('[page]', m.type(), s.slice(0, 1800)); if (m.type() === 'error') errors.push(s); } });
    page.on('pageerror', (e) => { console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(0, 6).join('\n')); errors.push(e.message); });
  }
  // keep captures independent of the network: serve the pinned three.js from node_modules
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', async (route) => {
    const rel = new URL(route.request().url()).pathname.replace('/npm/three@0.180.0/', '');
    const file = path.join(ROOT, 'node_modules', 'three', rel);
    await route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(file) });
  });
  return { ctx, page, errors };
}

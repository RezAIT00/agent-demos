// Shared Edge launcher: own profile inside the build folder, real GPU, headless.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

export async function launch(opts = {}) {
  const profile = path.join(ROOT, '.tmp', 'edge-profile-' + (opts.profile || process.env.KPROFILE || 'a'));
  fs.mkdirSync(profile, { recursive: true });
  const ctx = await chromium.launchPersistentContext(profile, {
    executablePath: EDGE,
    headless: opts.headless ?? true,
    viewport: opts.viewport || { width: 1080, height: 1350 },
    deviceScaleFactor: 1,
    args: [
      '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu',
      '--disable-gpu-vsync', '--disable-frame-rate-limit', '--no-first-run', '--no-default-browser-check',
      '--autoplay-policy=no-user-gesture-required', '--disable-features=Translate', '--disable-domain-blocking-for-3d-apis', '--disable-gpu-process-crash-limit',
      '--disk-cache-dir=' + path.join(ROOT, '.tmp', process.env.KPROFILE ? 'cache-' + process.env.KPROFILE : 'cache'),
    ],
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.on('console', (m) => { const t = m.text(); if (!/Download the React|\[vite\]/.test(t)) console.log('[page]', t); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.stack || e.message));
  // serve three.js from the local pinned copy (same files as the CDN) to keep runs fast and stable
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', async (route) => {
    const rel = route.request().url().split('three@0.180.0/')[1].split('?')[0];
    const f = path.join(ROOT, 'node_modules', 'three', rel);
    if (fs.existsSync(f)) await route.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
    else await route.continue();
  });
  return { ctx, page, close: () => ctx.close() };
}

// Static server for the build folder + a /frame sink used by the capture.
export function serve(onPost) {
  const port = 40000 + Math.floor(Math.random() * 9999);
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        try { await onPost?.(url, Buffer.concat(chunks)); res.writeHead(200); res.end('ok'); }
        catch (e) { console.log('post error', e); res.writeHead(500); res.end(String(e)); }
      });
      return;
    }
    const f = path.join(ROOT, url === '/' ? 'kaleidoscope.html' : url);
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
    const ext = path.extname(f);
    const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.wav': 'audio/wav' }[ext] || 'application/octet-stream';
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ port, url: `http://127.0.0.1:${port}`, close: () => server.close() })));
}

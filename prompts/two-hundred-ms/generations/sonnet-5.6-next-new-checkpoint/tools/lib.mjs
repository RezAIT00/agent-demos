// Shared helpers for the build tools: Edge launch on the real GPU and a tiny static server.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.png': 'image/png', '.wav': 'audio/wav' };

export async function serve() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end('not found'); return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  for (let i = 0; i < 20; i++) {
    const port = 40000 + Math.floor(Math.random() * 9999);
    try {
      await new Promise((ok, bad) => { server.once('error', bad); server.listen(port, '127.0.0.1', ok); });
      return { server, port };
    } catch { /* port in use, try another */ }
  }
  throw new Error('no free port');
}

export async function launch({ headless = true, width = 1920, height = 1080, profile = 'edge-profile', angle = 'd3d11', args = [] } = {}) {
  const userDataDir = path.join(ROOT, 'work', profile);
  fs.mkdirSync(userDataDir, { recursive: true });
  const ctx = await chromium.launchPersistentContext(userDataDir, {
    executablePath: EDGE,
    headless,
    viewport: { width, height },
    deviceScaleFactor: 1,
    args: [
      `--use-angle=${angle}`,
      '--enable-gpu',
      '--force_high_performance_gpu',
      '--force-high-performance-gpu',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--force-color-profile=srgb',
      '--autoplay-policy=no-user-gesture-required',
      '--disable-features=msEdgeSidebarV2,msSmartScreenProtection',
      '--no-first-run',
      '--no-default-browser-check',
      ...args,
    ],
    timeout: 90000,
  });
  // Serve three.js from the pinned local copy (the HTML itself references the CDN).
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/three@0\.187\.0\/(.*)$/, async (route) => {
    const m = route.request().url().match(/three@0\.187\.0\/(.*)$/);
    const file = path.join(ROOT, 'node_modules', 'three', m[1].split('?')[0]);
    if (fs.existsSync(file)) await route.fulfill({ body: fs.readFileSync(file), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
    else await route.continue();
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  const seen = new Map();
  page.on('console', (m) => { const t = m.text(); if (/DevTools|favicon|warning X/.test(t)) return; const key = t.slice(0, 60); const n = (seen.get(key) || 0) + 1; seen.set(key, n); if (n <= 2) console.log(`[page:${m.type()}] ${t.slice(0, 1800)}`); });
  page.on('pageerror', (e) => console.log(`[page:error] ${e.stack || e.message}`));
  return { ctx, page };
}

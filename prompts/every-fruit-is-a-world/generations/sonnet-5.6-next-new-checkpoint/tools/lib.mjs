// Shared harness: local server on a random 4xxxx port + Edge on the real GPU, three.js served from node_modules.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.wav': 'audio/wav' };

export async function serve(onPost) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        try { await onPost?.(url, Buffer.concat(chunks)); res.writeHead(200, { 'access-control-allow-origin': '*' }); res.end('ok'); }
        catch (e) { res.writeHead(500); res.end(String(e)); }
      });
      return;
    }
    const file = path.join(ROOT, decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'every-fruit-is-a-world.html');
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  let port;
  for (let i = 0; i < 20; i++) {
    port = 40000 + Math.floor(Math.random() * 9999);
    try { await new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', ok); }); break; } catch { port = null; }
  }
  return { server, port, url: `http://127.0.0.1:${port}` };
}

export async function launch({ width = 1080, height = 1350, profile = 'edge-profile', headless = true, cdn = false } = {}) {
  const userDataDir = path.join(ROOT, 'work', profile);
  const ctx = await chromium.launchPersistentContext(userDataDir, {
    executablePath: EDGE, headless,
    viewport: { width, height }, deviceScaleFactor: 1,
    args: ['--use-angle=d3d11', '--force_high_performance_gpu', '--force-high-performance-gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--disk-cache-size=52428800',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required', '--no-first-run'],
  });
  if (!cdn) {
    await ctx.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', async (route) => {
      const rel = new URL(route.request().url()).pathname.replace('/npm/three@0.180.0/', '');
      const file = path.join(ROOT, 'tools', 'node_modules', 'three', rel);
      await route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file), headers: { 'access-control-allow-origin': '*' } });
    });
  }
  const page = ctx.pages()[0] || (await ctx.newPage());
  const logs = [];
  page.on('console', (m) => { const t = `[${m.type()}] ${m.text()}`; logs.push(t); if (m.type() === 'error' || m.type() === 'warning' || t.includes('[efw]')) console.log(t.slice(0, 3000)); });
  page.on('response', (r) => { if (r.status() >= 400) console.log('[http]', r.status(), r.url()); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.stack || e.message));
  return { ctx, page, logs };
}

export async function openFilm(page, base, query) {
  await page.goto(`${base}/every-fruit-is-a-world.html?${query}`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 120000 });
  await page.evaluate(() => window.ready.then(() => true));
}

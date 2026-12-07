// Shared capture helpers: local server, Edge with GPU, CDP screenshots.
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, normalize, extname } from 'node:path';
import { chromium } from 'playwright-core';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.180.0/';
const local = join(root, 'tools', 'node_modules', 'three');

export async function serve() {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
  const server = createServer((req, res) => {
    const p = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^([\\/])+/, '');
    const f = join(root, p);
    if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(f));
  });
  for (let k = 0; k < 20; k++) {
    const port = 40000 + Math.floor(Math.random() * 9999);
    const ok = await new Promise(r => { server.once('error', () => r(false)); server.listen(port, '127.0.0.1', () => r(true)); });
    if (ok) return { url: `http://127.0.0.1:${port}/`, close: () => server.close() };
  }
  throw new Error('no port');
}

export async function open({ dsf = 1.5, width = 1920, height = 1080, query = '?render=1', profile = 'edge', log = true, reducedMotion = 'no-preference' } = {}) {
  const srv = await serve();
  const dir = join(root, 'tmp', 'profile-' + profile);
  mkdirSync(dir, { recursive: true });
  const ctx = await chromium.launchPersistentContext(dir, {
    channel: 'msedge', headless: true, viewport: { width, height }, deviceScaleFactor: dsf, reducedMotion,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--hide-scrollbars', '--disable-lcd-antialiasing',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required',
      '--disable-features=msSmartScreenProtection', '--no-first-run'],
  });
  // serve the pinned three.js from the local copy of the same version
  await ctx.route(CDN + '**', route => {
    const rel = route.request().url().slice(CDN.length);
    const f = join(local, rel);
    if (existsSync(f)) route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(f) });
    else route.continue();
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (log && (m.type() === 'error' || m.type() === 'warning' || m.text().startsWith('[q]'))) console.log('  console:', m.type(), m.text().slice(0, 600)); });
  page.on('pageerror', e => { errors.push(e.message); console.log('  pageerror:', e.stack || e.message); });
  await page.goto(srv.url + 'the-page-that-woke-up.html' + query, { waitUntil: 'load' });
  const cdp = await ctx.newCDPSession(page);
  const shot = async (format = 'png', quality) => {
    const r = await cdp.send('Page.captureScreenshot', { format, ...(quality ? { quality } : {}), optimizeForSpeed: true, captureBeyondViewport: false, clip: { x: 0, y: 0, width, height, scale: dsf } });
    return Buffer.from(r.data, 'base64');
  };
  const close = async () => { await ctx.close(); srv.close(); };
  return { page, ctx, cdp, shot, close, errors, url: srv.url };
}

export async function ready(page, timeout = 240000) {
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout });
  await page.evaluate(() => window.ready);
}

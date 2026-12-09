// Shared capture plumbing: a tiny local server and a headless Edge on the real GPU.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

export async function serve(handlers = {}, { html = path.join(ROOT, 'the-clockmaker.html') } = {}) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST' && handlers[url.pathname]) {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        try { await handlers[url.pathname](Buffer.concat(chunks), url.searchParams); res.writeHead(200); res.end('ok'); }
        catch (e) { console.error(e); res.writeHead(500); res.end(String(e)); }
      });
      return;
    }
    if (url.pathname === '/' || url.pathname === '/the-clockmaker.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(fs.readFileSync(html));
      return;
    }
    res.writeHead(404); res.end();
  });
  for (;;) {
    const port = 40000 + Math.floor(Math.random() * 9000);
    const ok = await new Promise((r) => { server.once('error', () => r(false)); server.listen(port, '127.0.0.1', () => r(true)); });
    if (ok) return { server, port, base: `http://127.0.0.1:${port}/` };
  }
}

export async function launch(tag = 'cap') {
  const userDir = path.join(ROOT, 'work', 'edge-' + tag);
  const ctx = await chromium.launchPersistentContext(userDir, {
    executablePath: EDGE,
    headless: true,
    viewport: { width: 1080, height: 1350 },
    deviceScaleFactor: 1,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader=false', '--disable-gpu-watchdog=false', '--autoplay-policy=no-user-gesture-required', '--force_high_performance_gpu'],
  });
  // serve three.js from the local copy of the exact pinned version
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', async (route) => {
    const rel = new URL(route.request().url()).pathname.split('three@0.180.0/')[1];
    const file = path.join(ROOT, 'tools', 'node_modules', 'three', rel);
    await route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file), headers: { 'access-control-allow-origin': '*' } });
  });
  return ctx;
}

export async function openPage(ctx, url, { log = true } = {}) {
  const page = ctx.pages()[0] || (await ctx.newPage());
  const errors = [];
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error' || m.type() === 'warning') errors.push(t);
    if (log && (m.type() === 'error' || m.type() === 'warning' || t.startsWith('[cm]'))) console.log('  page', m.type(), t.slice(0, 1800));
  });
  page.on('pageerror', (e) => { errors.push(String(e)); console.log('  pageerror', e.message, e.stack?.split('\n').slice(0, 6).join('\n')); });
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  page.errors = errors;
  return page;
}

// minimal PNG writer (RGBA rows, bottom-up input as returned by readPixels)
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, c]);
};
export function png(rgba, w, h, { flip = true } = {}) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    const src = (flip ? h - 1 - y : y) * w * 4;
    let o = y * (w * 3 + 1);
    raw[o++] = 0;
    for (let x = 0; x < w; x++) { raw[o++] = rgba[src + x * 4]; raw[o++] = rgba[src + x * 4 + 1]; raw[o++] = rgba[src + x * 4 + 2]; }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

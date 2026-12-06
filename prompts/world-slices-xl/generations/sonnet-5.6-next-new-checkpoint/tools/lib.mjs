// Shared helpers for the developer tools: a static server on a random 4xxxx port and a
// private Chrome instance with its own user-data-dir on the real GPU.
import { createServer } from 'node:http';
import { readFile, mkdir, rm } from 'node:fs/promises';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright-core';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.mp4': 'video/mp4' };

export function startServer(handler) {
  return new Promise((resolve, reject) => {
    const server = createServer(async (req, res) => {
      if (handler && handler(req, res)) return;
      const url = decodeURIComponent(req.url.split('?')[0]);
      const file = normalize(join(ROOT, url === '/' ? 'world-slices-xl.html' : url));
      if (!file.startsWith(normalize(ROOT))) { res.writeHead(403); res.end(); return; }
      try {
        const body = await readFile(file);
        res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
        res.end(body);
      } catch {
        res.writeHead(404);
        res.end('not found');
      }
    });
    const tryPort = (left) => {
      const port = 40000 + Math.floor(Math.random() * 9999);
      server.once('error', (e) => (left > 0 && (e.code === 'EADDRINUSE' || e.code === 'EACCES') ? tryPort(left - 1) : reject(e)));
      server.listen(port, '127.0.0.1', () => resolve({ server, port, url: `http://127.0.0.1:${port}` }));
    };
    tryPort(8);
  });
}

export async function launch({ width = 1920, height = 1080, headless = true, local = true, args = [] } = {}) {
  const dir = join(tmpdir(), `wsxl-chrome-${process.pid}-${Date.now()}`);
  await mkdir(dir, { recursive: true });
  const context = await chromium.launchPersistentContext(dir, {
    executablePath: CHROME, headless, viewport: { width, height }, deviceScaleFactor: 1,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--force-color-profile=srgb', '--hide-scrollbars', ...args],
  });
  // serve the pinned three.js from node_modules while developing (same bytes as the CDN)
  if (local) {
    await context.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', async (route) => {
      const path = route.request().url().split('three@0.180.0/')[1];
      const file = join(ROOT, 'node_modules/three', path);
      if (!existsSync(file)) return route.abort();
      return route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(file) });
    });
  }
  const close = async () => {
    await context.close();
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  };
  return { context, close };
}

export async function openPage(context, url, { log = true, timeout = 240000 } = {}) {
  const page = context.pages()[0] || (await context.newPage());
  const errors = [];
  page.on('console', (m) => {
    const text = m.text();
    if (m.type() === 'error' || m.type() === 'warning') errors.push(text);
    if (log) console.log(`  [page ${m.type()}] ${text.slice(0, 1800)}`);
  });
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  [pageerror] ' + (e.stack || e.message)); });
  await page.goto(url, { waitUntil: 'load', timeout });
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout });
  await page.evaluate(() => window.ready);
  return { page, errors };
}

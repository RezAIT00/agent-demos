// Shared by the capture tools: a static server on a random 4xxxx port and an
// Edge instance (its own profile, inside the project) driving the real GPU.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname, normalize } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };

export async function serve(onPost) {
  const server = createServer(async (req, res) => {
    if (req.method === 'POST') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      await onPost(req.url, Buffer.concat(chunks));
      res.writeHead(200).end('ok');
      return;
    }
    const path = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^([\\/])+/, '');
    try {
      const body = await readFile(join(ROOT, path || 'the-strike.html'));
      res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  const port = await new Promise((resolve, reject) => {
    const attempt = (n) => {
      const p = 40000 + Math.floor(Math.random() * 9999);
      server.once('error', (e) => (n < 20 ? attempt(n + 1) : reject(e)));
      server.listen(p, '127.0.0.1', () => resolve(p));
    };
    attempt(0);
  });
  return { server, port, url: `http://127.0.0.1:${port}` };
}

export async function browser({ width = 1920, height = 1080, headless = true, local = true } = {}) {
  const ctx = await chromium.launchPersistentContext(join(ROOT, '.tmp/profile'), {
    channel: 'msedge', headless, viewport: { width, height },
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog=false', '--autoplay-policy=no-user-gesture-required'],
  });
  if (local) {
    // the identical pinned three.js from node_modules, so captures need no network
    await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/build/*', async (route) => {
      const file = route.request().url().split('/build/')[1];
      route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: await readFile(join(ROOT, 'node_modules/three/build', file)) });
    });
  }
  return ctx;
}

export function watch(page, sink = console.log) {
  page.on('console', (m) => { const t = m.text(); if (!t.startsWith('[vite]')) sink(`[page ${m.type()}] ${t.slice(0, 3000)}`); });
  page.on('pageerror', (e) => sink(`[pageerror] ${e.message}\n${(e.stack || '').split('\n').slice(0, 5).join('\n')}`));
}

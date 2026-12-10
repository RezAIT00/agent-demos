// Shared by the test and capture tools: a local server and an Edge instance with its own profile.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright-core';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };

export function serve(onPost) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (req.method === 'POST' && onPost) { onPost(req, res); return; }
      const url = decodeURIComponent(req.url.split('?')[0]);
      const file = path.join(ROOT, url === '/' ? 'spectrum-slices.html' : url);
      if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    const attempt = () => {
      const port = 40000 + Math.floor(Math.random() * 9999);
      server.once('error', attempt);
      server.listen(port, '127.0.0.1', () => { server.removeListener('error', attempt); resolve({ server, port }); });
    };
    attempt();
  });
}

export async function openEdge({ width = 1080, height = 1350, profile = 'edge-profile', headless = true, local = true, extraArgs = [] } = {}) {
  const context = await chromium.launchPersistentContext(path.join(ROOT, '.' + profile), {
    executablePath: EDGE,
    headless,
    viewport: { width, height },
    deviceScaleFactor: 1,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required',
      '--disk-cache-size=1048576', ...extraArgs],
  });
  if (local) {
    // serve the pinned three.js from node_modules (the same bytes the CDN serves)
    await context.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', async (route) => {
      const rel = route.request().url().split('three@0.180.0/')[1].split('?')[0];
      const file = path.join(ROOT, 'node_modules', 'three', rel);
      if (!fs.existsSync(file)) return route.continue();
      await route.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' }, body: fs.readFileSync(file) });
    });
  }
  const page = context.pages()[0] || await context.newPage();
  const logs = [];
  page.on('console', (m) => { logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => { logs.push('[pageerror] ' + (e.stack || e.message)); });
  return { context, page, logs };
}

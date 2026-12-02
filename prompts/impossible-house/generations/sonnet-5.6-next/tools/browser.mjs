// Shared launcher: Edge on the real GPU + a tiny static server on a random 4xxxx port.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
export const GPU_ARGS = [
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu',
  '--disable-gpu-watchdog', '--enable-webgl', '--no-sandbox', '--autoplay-policy=no-user-gesture-required',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
];

export function startServer(onPost) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      if (req.method === 'POST') {
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', async () => {
          try {
            const out = onPost ? await onPost(req.url, Buffer.concat(chunks)) : null;
            res.writeHead(200); res.end(out ? JSON.stringify(out) : 'ok');
          } catch (e) { res.writeHead(500); res.end(String(e)); }
        });
        return;
      }
      const u = decodeURIComponent(req.url.split('?')[0]);
      const f = path.join(ROOT, u === '/' ? 'house.html' : u);
      if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end('nf'); return; }
      const type = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
      fs.createReadStream(f).pipe(res);
    });
    const tryListen = () => {
      const port = 40000 + Math.floor(Math.random() * 9000);
      srv.once('error', tryListen);
      srv.listen(port, '127.0.0.1', () => resolve({ srv, port, url: `http://127.0.0.1:${port}/` }));
    };
    tryListen();
  });
}

export async function launch({ width = 1920, height = 1080, headless = true } = {}) {
  const browser = await chromium.launch({ executablePath: EDGE, headless, args: GPU_ARGS });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => { logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message + '\n' + (e.stack || '')));
  return { browser, page, logs };
}

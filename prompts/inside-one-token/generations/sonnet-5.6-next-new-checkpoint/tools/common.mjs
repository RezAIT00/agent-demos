// Shared by the screenshot and capture tools: a tiny static server on a random 4xxxx
// port (with a POST endpoint the page streams raw frames to) and the machine's Edge,
// driven by playwright-core with its own profile inside this folder.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.png': 'image/png', '.wav': 'audio/wav', '.bin': 'application/octet-stream' };

export function startServer(onPost) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        try {
          await onPost?.(url, Buffer.concat(chunks));
          res.writeHead(200); res.end('ok');
        } catch (e) { res.writeHead(500); res.end(String(e)); }
      });
      return;
    }
    const file = path.join(ROOT, decodeURIComponent(url.pathname));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('no'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    const tryListen = (attempt) => {
      const port = 40000 + Math.floor(Math.random() * 9999);
      server.once('error', (e) => (attempt < 20 ? tryListen(attempt + 1) : reject(e)));
      server.listen(port, '127.0.0.1', () => resolve({ server, port, base: `http://127.0.0.1:${port}` }));
    };
    tryListen(0);
  });
}

export async function openBrowser({ width = 1920, height = 1080, profile = 'main', headless = true } = {}) {
  const userDataDir = path.join(ROOT, '.cache', 'edge-' + profile);
  const context = await chromium.launchPersistentContext(userDataDir, {
    executablePath: EDGE,
    headless,
    viewport: { width, height },
    deviceScaleFactor: 1,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu',
      '--enable-unsafe-swiftshader=false', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
      '--disable-features=CalculateNativeWinOcclusion', '--autoplay-policy=no-user-gesture-required',
      '--no-first-run', '--no-default-browser-check'],
  });
  const page = context.pages()[0] ?? await context.newPage();
  const logs = [];
  page.on('console', (m) => { const s = `[${m.type()}] ${m.text()}`; logs.push(s); if (!/\[debug\]/.test(s)) console.log(s.slice(0, 600)); });
  page.on('pageerror', (e) => { console.log('[pageerror] ' + (e.stack || e.message).slice(0, 1200)); logs.push(String(e)); });
  return { context, page, logs };
}

export async function gpuName(page) {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'NO WEBGL2';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  });
}

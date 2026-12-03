// Shared harness code: static server + headless Edge on the GPU + page boot.
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FPS = 60;
export const DURATION = 40;
export const FRAMES = FPS * DURATION;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
  '.glsl': 'text/plain',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
};

export function startServer({ port = 0, frameDir = null } = {}) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'POST' && url.pathname === '/__frame' && frameDir) {
        const name = path.basename(url.searchParams.get('name'));
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const tmp = path.join(frameDir, name + '.tmp');
        await fsp.writeFile(tmp, Buffer.concat(chunks));
        await fsp.rename(tmp, path.join(frameDir, name));
        res.writeHead(204).end();
        return;
      }
      let rel = decodeURIComponent(url.pathname);
      if (rel === '/') rel = '/index.html';
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT)) return void res.writeHead(403).end();
      const stat = await fsp.stat(file).catch(() => null);
      if (!stat || !stat.isFile()) return void res.writeHead(404).end('not found: ' + rel);
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Content-Length': stat.size,
        'Cache-Control': 'no-store',
      });
      if (req.method === 'HEAD') return void res.end();
      fs.createReadStream(file).pipe(res);
    } catch (e) {
      res.writeHead(500).end(String(e));
    }
  });
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      resolve({ server, base: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

const BROWSERS = [
  process.env.BROWSER_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);

export async function launchBrowser() {
  const executablePath = BROWSERS.find((p) => fs.existsSync(p));
  if (!executablePath) throw new Error('No Chrome/Edge found; set BROWSER_PATH');
  return puppeteer.launch({
    executablePath,
    headless: true,
    protocolTimeout: 20 * 60 * 1000,
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--force_high_performance_gpu',
      '--enable-webgl',
      '--disable-gpu-vsync',
      '--disable-frame-rate-limit',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--disable-gpu-watchdog',
      '--force-color-profile=srgb',
      '--hide-scrollbars',
      '--mute-audio',
      '--no-first-run',
    ],
  });
}

// Opens the film page and waits for window.ready. `query` is an object of URL params.
export async function openPage(browser, base, query = {}, { quiet = false } = {}) {
  const page = await browser.newPage();
  const problems = [];
  page.on('console', (m) => {
    const type = m.type();
    const text = m.text();
    if (/GPU stall due to ReadPixels|Automatic fallback to software|willReadFrequently/.test(text)) return;
    if (type === 'error' || type === 'warn' || type === 'warning') {
      if (/Failed to load resource/.test(text) && /favicon/.test(m.location()?.url || '')) return;
      problems.push(`[${type}] ${text}`);
      if (!quiet) console.error(`[page ${type}] ${text.slice(0, 4000)}`);
    } else if (!quiet) console.log(`[page] ${text}`);
  });
  page.on('pageerror', (e) => {
    problems.push('[pageerror] ' + (e.stack || e.message || e));
    console.error('[page exception]', e.stack || e.message || e);
  });
  page.on('requestfailed', (r) => console.error('[request failed]', r.url(), r.failure()?.errorText));
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().endsWith('favicon.ico') && r.request().method() !== 'HEAD') {
      console.error(`[http ${r.status()}] ${r.url()}`);
    }
  });
  await page.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 1 });
  const q = new URLSearchParams(query).toString();
  await page.goto(`${base}/index.html${q ? '?' + q : ''}`, { waitUntil: 'load' });
  await page.waitForFunction('window.ready !== undefined', { timeout: 30000 });
  const info = await page.evaluate(() => window.ready);
  return { page, info, problems };
}

// "--key value" / "--flag" parser
export function parseArgs(argv) {
  const pos = [];
  const opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        opt[k] = next;
        i++;
      } else opt[k] = true;
    } else pos.push(a);
  }
  return { pos, opt };
}

export function pageQuery(opt) {
  const q = {};
  // Film's samples-per-frame override: env FS=1 or --fs 1 (fast preview).
  if (process.env.FS) q.fs = process.env.FS;
  if (opt.fs !== undefined) q.fs = opt.fs;
  if (opt['stub-world']) q.stubWorld = 1;
  if (opt['stub-film']) q.stubFilm = 1;
  for (const k of ['cam', 'target', 'fov', 'assembly', 'power', 'clamps', 'scale', 'seed', 'w', 'h']) {
    if (opt[k] !== undefined) q[k] = opt[k];
  }
  // any extra film/world debug params: --q "name=value&other=2"
  if (typeof opt.q === 'string') for (const [k, v] of new URLSearchParams(opt.q)) q[k] = v;
  return q;
}

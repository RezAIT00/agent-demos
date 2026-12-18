import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2'
};

export function findBrowserExecutable() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const candidates = [];

  if (localAppData) {
    const pwDir = path.join(localAppData, 'ms-playwright');
    if (fs.existsSync(pwDir)) {
      const entries = fs.readdirSync(pwDir).sort().reverse();
      for (const e of entries) {
        if (e.startsWith('chromium-')) {
          candidates.push(path.join(pwDir, e, 'chrome-win', 'chrome.exe'));
          candidates.push(path.join(pwDir, e, 'chrome-win64', 'chrome.exe'));
        }
      }
    }
  }

  candidates.push(
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  );

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chromium/Chrome/Edge executable found on this machine.');
}

function getManifest() {
  return {
    ship: fs.existsSync(path.join(ROOT, 'src', 'world', 'ship', 'index.js')),
    yard: fs.existsSync(path.join(ROOT, 'src', 'world', 'yard', 'index.js')),
    film: fs.existsSync(path.join(ROOT, 'src', 'film', 'index.js'))
  };
}

export async function startServer({ onFrame = null } = {}) {
  const server = http.createServer((req, res) => {
    const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = decodeURIComponent(urlObj.pathname);

    if (req.method === 'POST' && pathname === '/__frame') {
      if (!onFrame) {
        res.writeHead(404);
        res.end('No frame handler');
        return;
      }
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        try {
          const buf = Buffer.concat(chunks);
          const idx = Number(urlObj.searchParams.get('i') || 0);
          await onFrame(buf, idx);
          res.writeHead(200, { 'Content-Type': 'text/plain' });
          res.end('ok');
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end(String(err));
        }
      });
      req.on('error', (err) => {
        res.writeHead(500);
        res.end(String(err));
      });
      return;
    }

    if (pathname === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (pathname === '/__manifest.json') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(JSON.stringify(getManifest()));
      return;
    }

    let filePath = path.join(ROOT, pathname === '/' ? 'index.html' : pathname);
    filePath = path.resolve(filePath);
    if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    fs.createReadStream(filePath).pipe(res);
  });

  // Pick a random high port in 40000..49999 as required by CONTRACT.md
  let port = 0;
  let lastErr = null;
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = 40000 + Math.floor(Math.random() * 10000);
    try {
      await new Promise((resolve, reject) => {
        const onError = (e) => {
          server.removeListener('listening', onListen);
          reject(e);
        };
        const onListen = () => {
          server.removeListener('error', onError);
          resolve();
        };
        server.once('error', onError);
        server.once('listening', onListen);
        server.listen(candidate, '127.0.0.1');
      });
      port = candidate;
      break;
    } catch (err) {
      lastErr = err;
    }
  }
  if (!port) {
    throw new Error(`Failed to bind random 4xxxx port: ${lastErr?.message || lastErr}`);
  }

  return { server, port, url: `http://127.0.0.1:${port}` };
}

export async function launchGpuBrowser({ width = 1080, height = 1350 } = {}) {
  const executablePath = findBrowserExecutable();
  const isEdge = /msedge\.exe$/i.test(executablePath);
  const args = [
    '--headless=new',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--enable-webgl',
    '--enable-webgl2',
    '--ignore-gpu-blocklist',
    '--enable-gpu-rasterization',
    '--use-gl=angle',
    '--use-angle=d3d11',
    '--disable-gpu-sandbox',
    '--enable-unsafe-swiftshader=false',
    '--disable-software-rasterizer',
    '--autoplay-policy=no-user-gesture-required',
    `--window-size=${width},${height}`
  ];

  // Try Chromium first; if software renderer or launch failure, caller sees clear error
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args
  });

  return { browser, executablePath, isEdge };
}

export function assertHardwareGpu(gpuInfo) {
  const r = String(gpuInfo?.renderer || '');
  const v = String(gpuInfo?.vendor || '');
  const bad = /swiftshader|llvmpipe|software|microsoft basic render|subzero|warp/i;
  if (!gpuInfo?.isWebGL2) {
    throw new Error(`WebGL2 is NOT enabled! GPU info: ${JSON.stringify(gpuInfo)}`);
  }
  if (bad.test(r) || bad.test(v)) {
    throw new Error(`Refusing software WebGL renderer! Detected: ${v} / ${r}`);
  }
}

export function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (const arg of argv) {
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      if (eq === -1) {
        flags[arg.slice(2)] = true;
      } else {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

export async function openShowcasePage({
  width = 1080,
  height = 1350,
  query = '',
  onFrame = null,
  timeoutMs = 120000
} = {}) {
  const { server, port, url } = await startServer({ onFrame });
  let browser = null;
  let executablePath = '';
  try {
    const launched = await launchGpuBrowser({ width, height });
    browser = launched.browser;
    executablePath = launched.executablePath;

    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1
    });
    const page = await context.newPage();
    page.setDefaultTimeout(timeoutMs);

    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      } else if (msg.type() === 'warning' && msg.text().includes('Falling back')) {
        console.warn('[browser]', msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message || String(err));
    });

    const targetUrl = query ? `${url}/?${query}` : `${url}/`;
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    await page.waitForFunction(() => Boolean(window.ready), { timeout: timeoutMs });
    await page.evaluate(() => window.ready);

    const meta = await page.evaluate(() => ({
      gpu: window.__gpu,
      sources: window.__sources,
      meta: window.__meta,
      cueCount: Array.isArray(window.cues) ? window.cues.length : 0
    }));

    assertHardwareGpu(meta.gpu);

    const close = async () => {
      await browser?.close().catch(() => {});
      await new Promise((resolve) => server.close(() => resolve()));
    };

    return { page, server, port, url, browser, executablePath, meta, consoleErrors, pageErrors, close };
  } catch (err) {
    await browser?.close().catch(() => {});
    await new Promise((resolve) => server.close(() => resolve()));
    throw err;
  }
}

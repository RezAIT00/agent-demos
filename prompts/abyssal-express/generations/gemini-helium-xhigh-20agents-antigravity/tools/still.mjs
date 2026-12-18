import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.mjs':  'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.svg':  'image/svg+xml'
};

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined; // fall back to Playwright bundled Chromium if present
}

export function startStaticServer(rootDir = ROOT) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      if (urlPath === '/favicon.ico') { res.writeHead(204); res.end(); return; }
      if (urlPath === '/__manifest.json') {
        const mods = [];
        const modRoot = path.join(rootDir, 'src', 'modules');
        if (fs.existsSync(modRoot)) {
          for (const d of fs.readdirSync(modRoot)) {
            if (fs.existsSync(path.join(modRoot, d, 'index.js'))) mods.push(d);
          }
        }
        const hasFilm = fs.existsSync(path.join(rootDir, 'src', 'film', 'index.js'));
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ modules: mods, hasFilm }));
        return;
      }
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.resolve(rootDir, rel);
      if (!full.startsWith(rootDir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(full).pipe(res);
    });
    const port = 41000 + Math.floor(Math.random() * 8000);
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
    server.on('error', reject);
  });
}

async function main() {
  const args = process.argv.slice(2);
  let t = 0;
  let outPath = 'out/still.png';
  let w = 1080, h = 1350;
  let only = '';
  let stubFilm = false;

  const pos = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--w') w = Number(args[++i]);
    else if (a === '--h') h = Number(args[++i]);
    else if (a === '--only') only = args[++i];
    else if (a === '--stub-film') stubFilm = true;
    else pos.push(a);
  }
  if (pos[0] !== undefined) t = Number(pos[0]);
  if (pos[1] !== undefined) outPath = pos[1];

  const { server, port } = await startStaticServer(ROOT);
  const exe = findBrowserExecutable();
  const browser = await chromium.launch({
    headless: true,
    executablePath: exe,
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-unsafe-swiftshader=false',
      '--no-sandbox'
    ]
  });

  try {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', e => errors.push(`PAGEERROR: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`CONSOLE: ${m.text()}`); });

    const qs = new URLSearchParams({ w: String(w), h: String(h), t: String(t) });
    if (only) qs.set('only', only);
    if (stubFilm) qs.set('stubFilm', '1');

    await page.goto(`http://127.0.0.1:${port}/index.html?${qs}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const info = await page.evaluate(async (timeSec) => {
      const meta = await window.ready;
      window.renderFrame(timeSec);
      return meta;
    }, t);

    if (/swiftshader/i.test(info?.rendererInfo || '')) {
      throw new Error(`Refusing SwiftShader software renderer: ${info.rendererInfo}`);
    }

    const fullOut = path.resolve(ROOT, outPath);
    fs.mkdirSync(path.dirname(fullOut), { recursive: true });
    await page.screenshot({ path: fullOut, type: 'png' });
    console.log(JSON.stringify({ out: fullOut, t, w, h, renderer: info.rendererInfo, sources: info.sources, errors }));
    if (errors.length) process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
}

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  main().catch(err => { console.error(err); process.exit(1); });
}

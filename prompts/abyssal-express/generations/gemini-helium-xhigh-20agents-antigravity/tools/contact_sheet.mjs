import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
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

const ZONE_LABELS = [
  { t0: 0.0,  t1: 8.5,  label: 'CORAL' },
  { t0: 8.5,  t1: 16.5, label: 'KELP' },
  { t0: 16.5, t1: 25.0, label: 'VENTS' },
  { t0: 25.0, t1: 33.5, label: 'LEVIATHAN' },
  { t0: 33.5, t1: 38.8, label: 'BREACH' },
  { t0: 38.8, t1: 45.1, label: 'HARBOR' }
];

function zoneLabelAt(t) {
  for (const z of ZONE_LABELS) {
    if (t >= z.t0 && t < z.t1) return z.label;
  }
  return 'HARBOR';
}

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function parseArgs(argv) {
  const opts = {
    out: 'out/contact_sheet.jpg',
    video: '',
    cols: 9,
    rows: 5,
    start: 0.5,
    step: 1.0,
    w: 1080,
    h: 1350,
    tileW: 360,
    tileH: 450,
    only: '',
    stubFilm: false,
    seed: ''
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') opts.out = argv[++i];
    else if (a === '--video') opts.video = argv[++i];
    else if (a === '--cols') opts.cols = Number(argv[++i]);
    else if (a === '--rows') opts.rows = Number(argv[++i]);
    else if (a === '--start') opts.start = Number(argv[++i]);
    else if (a === '--step') opts.step = Number(argv[++i]);
    else if (a === '--w') opts.w = Number(argv[++i]);
    else if (a === '--h') opts.h = Number(argv[++i]);
    else if (a === '--tile-w') opts.tileW = Number(argv[++i]);
    else if (a === '--tile-h') opts.tileH = Number(argv[++i]);
    else if (a === '--only') opts.only = argv[++i];
    else if (a === '--stub-film') opts.stubFilm = true;
    else if (a === '--seed') opts.seed = argv[++i];
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node tools/contact_sheet.mjs [--out out/contact_sheet.jpg] [--video out/abyssal_express.mp4] [--cols 9] [--rows 5] [--start 0.5] [--step 1.0] [--tile-w 360] [--tile-h 450] [--only csv] [--stub-film]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  return opts;
}

function readExactRequestBody(req, expectedBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > expectedBytes) {
        reject(new Error(`Payload too large: ${total} > ${expectedBytes}`));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (total !== expectedBytes) {
        reject(new Error(`Size mismatch: got ${total}, expected ${expectedBytes}`));
        return;
      }
      resolve(chunks.length === 1 ? chunks[0] : Buffer.concat(chunks, total));
    });
    req.on('error', reject);
  });
}

function escapeDrawtext(str) {
  return str.replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

function findFontFile() {
  const candidates = [
    'C:/Windows/Fonts/consolab.ttf',
    'C:/Windows/Fonts/consola.ttf',
    'C:/Windows/Fonts/arialbd.ttf',
    'C:/Windows/Fonts/arial.ttf'
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function renderFromVideo(opts, outPath) {
  const videoPath = path.resolve(ROOT, opts.video);
  if (!fs.existsSync(videoPath)) throw new Error(`Video not found: ${videoPath}`);

  const count = opts.cols * opts.rows;
  const font = findFontFile();
  const fontArg = font ? `:fontfile='${escapeDrawtext(font)}'` : '';
  const startInt = Math.floor(opts.start);
  const startFrac = Math.round((opts.start - startInt) * 10);
  // Sample exact timestamps at start + k * step using fps=1/step starting at ss
  const labelExpr = opts.step === 1.0 && Math.abs(opts.start - (startInt + startFrac / 10)) < 1e-6
    ? `%{eif\\:n+${startInt}\\:d}.${startFrac}s`
    : `%{pts\\:flt}s`;

  const vf = [
    `fps=1/${opts.step}`,
    `scale=${opts.tileW}:${opts.tileH}:flags=lanczos`,
    `drawtext=text='${labelExpr}'${fontArg}:x=10:y=10:fontsize=20:fontcolor=white:box=1:boxcolor=0x000000@0.72:boxborderw=6`,
    `tile=${opts.cols}x${opts.rows}:padding=4:margin=8:color=0x0b121c`
  ].join(',');

  const args = [
    '-y', '-hide_banner', '-loglevel', 'warning',
    '-ss', String(opts.start),
    '-i', videoPath,
    '-vf', vf,
    '-frames:v', '1',
    '-q:v', '2',
    outPath
  ];

  await new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    ff.stderr.on('data', (c) => { err += c.toString(); });
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg contact sheet (from video) exited ${code}: ${err}`));
    });
  });

  const stat = fs.statSync(outPath);
  console.log(JSON.stringify({ ok: true, mode: 'video', video: videoPath, out: outPath, tiles: count, kb: Number((stat.size / 1024).toFixed(1)) }));
}

function startServer(rootDir, { expectedBytes, onTile }) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      if (req.method === 'POST' && urlPath === '/__tile') {
        try {
          const buf = await readExactRequestBody(req, expectedBytes);
          const idx = Number(req.headers['x-tile-index'] ?? -1);
          await onTile(buf, idx);
          res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
          res.end('ok');
        } catch (err) {
          if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end(err?.message || String(err));
        }
        return;
      }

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

async function renderFromWebGL(opts, outPath) {
  const count = opts.cols * opts.rows;
  const times = Array.from({ length: count }, (_, i) => Number((opts.start + i * opts.step).toFixed(3)));
  const labels = times.map((t) => `${t.toFixed(1)}s  ${zoneLabelAt(t)}`);
  const tileBytes = opts.tileW * opts.tileH * 4;

  // Stream raw RGBA tiles directly into ffmpeg tile filter -> JPEG (zero temp files on disk!)
  const tmpOutPath = path.join(path.dirname(outPath), `.sheet_${process.pid}.jpg`);
  const vf = `tile=${opts.cols}x${opts.rows}:padding=4:margin=8:color=0x0b121c`;
  const ff = spawn('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'warning',
    '-f', 'rawvideo',
    '-pix_fmt', 'rgba',
    '-s', `${opts.tileW}x${opts.tileH}`,
    '-r', '1',
    '-i', 'pipe:0',
    '-vf', vf,
    '-frames:v', '1',
    '-q:v', '2',
    tmpOutPath
  ], { stdio: ['pipe', 'ignore', 'pipe'] });

  let ffStderr = '';
  ff.stderr.on('data', (c) => { ffStderr += c.toString(); });
  const ffDone = new Promise((resolve) => ff.on('close', (code) => resolve(code)));

  let tilesWritten = 0;
  const { server, port } = await startServer(ROOT, {
    expectedBytes: tileBytes,
    onTile: (buf, idx) => new Promise((resolve, reject) => {
      if (idx >= 0 && idx !== tilesWritten) {
        reject(new Error(`Out-of-order tile: ${idx} vs ${tilesWritten}`));
        return;
      }
      const ok = ff.stdin.write(buf);
      tilesWritten++;
      if (ok) resolve();
      else ff.stdin.once('drain', resolve);
    })
  });

  const browser = await chromium.launch({
    headless: true,
    executablePath: findBrowserExecutable(),
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-unsafe-swiftshader=false',
      '--disable-dev-shm-usage',
      '--no-sandbox'
    ]
  });

  try {
    const page = await browser.newPage({ viewport: { width: opts.w, height: opts.h }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`CONSOLE_ERROR: ${m.text()}`); });

    const qs = new URLSearchParams({ w: String(opts.w), h: String(opts.h), t: String(times[0]) });
    if (opts.only) qs.set('only', opts.only);
    if (opts.stubFilm) qs.set('stubFilm', '1');
    if (opts.seed) qs.set('seed', String(opts.seed));

    await page.goto(`http://127.0.0.1:${port}/index.html?${qs}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const info = await page.evaluate(async () => {
      const meta = await window.ready;
      return { rendererInfo: meta?.rendererInfo || '', sources: meta?.sources || {} };
    });

    if (/swiftshader|llvmpipe|software/i.test(info.rendererInfo)) {
      throw new Error(`Refusing software renderer: ${info.rendererInfo}`);
    }

    const startedAt = Date.now();
    await page.evaluate(async ({ times, labels, tileW, tileH }) => {
      const glCanvas = document.querySelector('canvas');
      if (!glCanvas) throw new Error('No <canvas> found');
      const off = document.createElement('canvas');
      off.width = tileW;
      off.height = tileH;
      const ctx = off.getContext('2d', { willReadFrequently: true });

      for (let i = 0; i < times.length; i++) {
        const t = times[i];
        window.renderFrame(t);

        ctx.clearRect(0, 0, tileW, tileH);
        ctx.drawImage(glCanvas, 0, 0, tileW, tileH);

        // Crisp readable timestamp + zone badge
        const text = labels[i];
        ctx.font = 'bold 17px Consolas, "Courier New", monospace';
        const metrics = ctx.measureText(text);
        const padX = 8;
        const boxW = Math.min(tileW - 12, Math.ceil(metrics.width + padX * 2));
        const boxH = 26;
        ctx.fillStyle = 'rgba(6, 12, 20, 0.78)';
        ctx.fillRect(6, 6, boxW, boxH);
        ctx.strokeStyle = 'rgba(130, 215, 255, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(6.5, 6.5, boxW - 1, boxH - 1);
        ctx.fillStyle = '#f0f8ff';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 6 + padX, 6 + boxH / 2 + 0.5);

        const img = ctx.getImageData(0, 0, tileW, tileH);
        const resp = await fetch('/__tile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/octet-stream', 'X-Tile-Index': String(i) },
          body: new Uint8Array(img.data.buffer, img.data.byteOffset, img.data.byteLength)
        });
        if (!resp.ok) {
          throw new Error(`Tile ${i} upload failed: ${resp.status} ${await resp.text()}`);
        }
      }
    }, { times, labels, tileW: opts.tileW, tileH: opts.tileH });

    await new Promise((resolve) => ff.stdin.end(resolve));
    const code = await ffDone;
    if (code !== 0) throw new Error(`ffmpeg exited ${code}: ${ffStderr}`);

    if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
    fs.renameSync(tmpOutPath, outPath);

    const stat = fs.statSync(outPath);
    console.log(JSON.stringify({
      ok: true,
      mode: 'webgl',
      out: outPath,
      tiles: tilesWritten,
      grid: `${opts.cols}x${opts.rows}`,
      sheetDim: `${opts.cols * opts.tileW + (opts.cols - 1) * 4 + 16}x${opts.rows * opts.tileH + (opts.rows - 1) * 4 + 16}`,
      kb: Number((stat.size / 1024).toFixed(1)),
      elapsedSec: Number(((Date.now() - startedAt) / 1000).toFixed(2)),
      renderer: info.rendererInfo,
      sources: info.sources,
      consoleErrors: errors.length,
      errors
    }, null, 2));

    if (errors.length > 0) process.exitCode = 1;
  } catch (err) {
    try { ff.kill('SIGKILL'); } catch {}
    try { if (fs.existsSync(tmpOutPath)) fs.unlinkSync(tmpOutPath); } catch {}
    throw err;
  } finally {
    await browser.close();
    server.close();
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const outPath = path.resolve(ROOT, opts.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (opts.video) {
    await renderFromVideo(opts, outPath);
  } else {
    await renderFromWebGL(opts, outPath);
  }
}

main().catch((err) => {
  console.error('[contact_sheet] FAILED:', err?.stack || err);
  process.exit(1);
});

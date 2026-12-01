// Deterministic frame renderer.
//   node render.mjs --frames 0-721 --out ../render/frames [--samples 40] [--scale 1] [--gl d3d11]
//   node render.mjs --serve            (live preview at http://127.0.0.1:8317/?preview=1&f=120)
// The static server is rooted at THIS folder only, so the page cannot reach anything outside project/.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => {
  if (v.startsWith('--')) a.push([v.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
  return a;
}, []));

const OUT = path.resolve(ROOT, args.out || '../render/frames');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.css': 'text/css', '.svg': 'image/svg+xml' };

function parseFrames(s) {
  const out = [];
  for (const part of String(s).split(',')) {
    const m = part.match(/^(\d+)(?:-(\d+))?(?::(\d+))?$/);
    if (!m) throw new Error('bad --frames part ' + part);
    const a = +m[1], b = m[2] ? +m[2] : a, step = m[3] ? +m[3] : 1;
    for (let f = a; f <= b; f += step) out.push(f);
  }
  return out;
}

const served = new Set();
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST' && url.pathname === '/frame') {
    const f = +url.searchParams.get('f');
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      fs.mkdirSync(OUT, { recursive: true });
      fs.writeFileSync(path.join(OUT, `f${String(f).padStart(4, '0')}.png`), Buffer.concat(chunks));
      res.end('ok');
    });
    return;
  }
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.statusCode = 404; res.end('not found'); return;
  }
  served.add(p);
  res.setHeader('Content-Type', MIME[path.extname(file)] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-store');
  fs.createReadStream(file).pipe(res);
});

const port = args.serve ? 8317 : 0;
await new Promise((r) => server.listen(port, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
if (args.serve) {
  console.log('preview at ' + base + '/?preview=1&f=0');
} else {
  const exe = [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ].find((p) => fs.existsSync(p));
  const browser = await puppeteer.launch({
    executablePath: exe,
    headless: true,
    protocolTimeout: 600000,
    args: [
      `--use-angle=${args.gl || 'd3d11'}`, '--enable-gpu', '--ignore-gpu-blocklist', '--force-color-profile=srgb',
      '--disable-gpu-watchdog', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
      '--hide-scrollbars', '--mute-audio', '--force_high_performance_gpu',
    ],
  });
  const external = [];
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await page.setRequestInterception(true);
    page.on('request', (r) => {
      if (r.url().startsWith(base) || r.url().startsWith('blob:') || r.url().startsWith('data:')) r.continue();
      else { external.push(r.url()); r.abort(); }
    });
    page.on('console', (m) => { const t = m.text(); if (!t.includes('GPU stall')) console.log('[page]', t); });
    page.on('pageerror', (e) => console.log('[pageerror]', e.stack || e.message));
    await page.goto(`${base}/index.html?samples=${args.samples || 0}`, { waitUntil: 'load' });
    await page.waitForFunction('window.__ready === true || window.__error', { timeout: 240000 });
    const err = await page.evaluate(() => window.__error);
    if (err) throw new Error(err);
    console.log('GPU:', await page.evaluate(() => window.__gpu));
    const frames = parseFrames(args.frames ?? '0');
    const t0 = Date.now();
    let n = 0;
    for (const f of frames) {
      const s = Date.now();
      await page.evaluate((ff, o) => window.renderAndPost(ff, o), f, { samples: +(args.samples || 0) });
      n++;
      if (frames.length < 40 || n % 25 === 0 || n === frames.length) {
        console.log(`frame ${f}  ${(Date.now() - s)} ms   (${n}/${frames.length}, avg ${((Date.now() - t0) / n / 1000).toFixed(2)} s)`);
      }
    }
    console.log('files served from project/:', [...served].filter((p) => !p.startsWith('/node_modules')).join(' '));
    console.log('blocked external requests:', external.length, external.slice(0, 5).join(' '));
  } finally {
    await browser.close();
    server.close();
  }
}

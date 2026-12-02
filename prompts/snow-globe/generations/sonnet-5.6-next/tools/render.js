// Deterministic frame-by-frame capture of snowglobe.html through window.renderAt(t).
//   node tools/render.js video  [--ss 2] [--out snowglobe.mp4] [--crf 16] [--from 0] [--to 1200]
//   node tools/render.js stills 0 5.4 8.2 [--ss 2] [--dir work] [--tag name]
//   node tools/render.js eval "<js>" [--at t]
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const W = 1080, H = 1920, FPS = 60, DURATION = 20;
const argv = process.argv.slice(2);
const cmd = argv.shift() || 'stills';
const opts = {}; const rest = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) opts[argv[i].slice(2)] = argv[++i]; else rest.push(argv[i]);
}
const SS = Number(opts.ss || 2);
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => fs.existsSync(p));

let sink = null; // receives each raw RGBA frame, strictly in order
const pending = new Map(); let nextIndex = 0; let draining = false;
async function drain() {
  if (draining) return; draining = true;
  while (pending.has(nextIndex)) {
    const { buf, res } = pending.get(nextIndex); pending.delete(nextIndex); nextIndex++;
    try { await sink(buf); res.writeHead(200); res.end('ok'); }
    catch (e) { console.error(e); res.writeHead(500); res.end(String(e)); }
  }
  draining = false;
}
const server = http.createServer((req, res) => {
  if (req.method === 'POST') {
    const index = Number(new URL(req.url, 'http://x').searchParams.get('i') || 0);
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => { pending.set(index, { buf: Buffer.concat(chunks), res }); drain(); });
    return;
  }
  const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'snowglobe.html');
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
const listen = () => new Promise((resolve) => {
  const port = 40000 + Math.floor((Date.now() % 9973));
  server.once('error', () => resolve(listen()));
  server.listen(port, '127.0.0.1', () => resolve(port));
});

function ffmpeg(args) {
  const p = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve, reject) => p.on('close', (c) => (c === 0 ? resolve() : reject(new Error('ffmpeg exit ' + c)))));
  const write = (buf) => new Promise((resolve) => { if (p.stdin.write(buf)) resolve(); else p.stdin.once('drain', resolve); });
  return { p, done, write };
}
const rawIn = ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-'];

(async () => {
  const t0 = Date.now();
  const port = await listen();
  const base = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({
    executablePath: EDGE, headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-gpu-watchdog', '--force_high_performance_gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => { const s = `[page:${m.type()}] ${m.text()}`; logs.push(s); if (m.type() !== 'debug') console.log(s.slice(0, 1800)); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack || '').slice(0, 1200)));
  try {
    await page.goto(`${base}/snowglobe.html?capture=1&w=${W}&h=${H}&ss=${SS}`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction('window.snowglobeReady === true', null, { timeout: 180000, polling: 250 });
    const gpu = await page.evaluate('window.gpuInfo()');
    console.log('GPU:', gpu, '| boot', await page.evaluate('window.bootMs'), 'ms');
    if (/swiftshader|llvmpipe|basic render/i.test(gpu)) throw new Error('software WebGL — refusing to render');

    if (cmd === 'video') {
      const out = path.resolve(ROOT, opts.out || 'snowglobe.mp4');
      const from = Number(opts.from || 0), to = Number(opts.to || FPS * DURATION);
      const enc = ffmpeg([...rawIn,
        '-vf', 'vflip,scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', String(opts.crf || 16), '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
        '-movflags', '+faststart', '-an', '-r', String(FPS), out]);
      let received = 0;
      sink = (buf) => { if (buf.length !== W * H * 4) throw new Error('bad frame size ' + buf.length); received++; return enc.write(buf); };
      nextIndex = from;
      const start = Date.now();
      for (let i = from; i < to; i++) {
        await page.evaluate(([t, u]) => window.captureFrame(t, u), [i / FPS, `${base}/frame?i=${i}`]);
        if (i % 60 === 0 || i === to - 1) {
          const el = (Date.now() - start) / 1000, done = i - from + 1;
          console.log(`frame ${i + 1}/${to}  ${el.toFixed(0)}s elapsed  ${(el / done * 1000).toFixed(0)} ms/frame  eta ${(el / done * (to - i - 1)).toFixed(0)}s`);
        }
      }
      await page.evaluate(() => window.captureFlush());
      if (received !== to - from) throw new Error(`encoder received ${received} of ${to - from} frames`);
      enc.p.stdin.end();
      await enc.done;
      console.log('wrote', out);
    } else if (cmd === 'stills') {
      const dir = path.resolve(ROOT, opts.dir || 'work');
      fs.mkdirSync(dir, { recursive: true });
      for (const ts of rest.map(Number).sort((a, b) => a - b)) {
        const file = path.join(dir, `${opts.tag || 'still'}_${ts.toFixed(2).padStart(5, '0')}.png`);
        let got = null;
        sink = async (buf) => { const e = ffmpeg([...rawIn, '-vf', 'vflip,format=rgb24', '-frames:v', '1', file]); await e.write(buf); e.p.stdin.end(); await e.done; got = true; };
        const s = Date.now();
        nextIndex = 0;
        await page.evaluate(([t, u]) => window.captureFrame(t, u), [ts, `${base}/frame?i=0`]);
        await page.evaluate(() => window.captureFlush());
        console.log(got ? 'wrote' : 'MISSING', file, `${Date.now() - s} ms`);
      }
    } else if (cmd === 'eval') {
      if (opts.at !== undefined) await page.evaluate((t) => window.renderAt(t), Number(opts.at));
      console.log(await page.evaluate(rest.join(' ')));
    }
  } finally {
    await browser.close();
    server.close();
    console.log(`total ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
})().catch((e) => { console.error(e); process.exit(1); });

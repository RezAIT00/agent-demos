// Deterministic capture of book-murmuration.html through window.renderAt(t).
//
//   node capture.mjs                       full 1800-frame film -> book-murmuration.mp4 (resumable)
//   node capture.mjs --shots 5,12.5,30     review stills -> work/shots/ (add --ss 1 --samples 1 for drafts)
//   node capture.mjs --audio               soundtrack only -> work/soundtrack.wav
//   node capture.mjs --determinism         renders a few times out of order and compares hashes
//
import { chromium } from 'playwright-core';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, unlinkSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const WORK = join(ROOT, 'work');
const HTML = join(ROOT, 'book-murmuration.html');
const MP4 = join(ROOT, 'book-murmuration.mp4');
const FPS = 30, FRAMES = 1800, CHUNK = 120, W = 1920, H = 1080;
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i < 0 ? def : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const shots = opt('shots', null);
const ss = opt('ss', null), samples = opt('samples', null);

mkdirSync(WORK, { recursive: true });

/* ---------- tiny local server: serves the page, receives raw frames ---------- */
let sink = null;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET' && url.pathname === '/book-murmuration.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(readFileSync(HTML));
  }
  if (req.method === 'POST') {
    const parts = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', async () => {
      try { await sink(Buffer.concat(parts), url); res.writeHead(200); res.end('ok'); }
      catch (e) { console.error(e); res.writeHead(500); res.end(String(e)); }
    });
    return;
  }
  res.writeHead(404); res.end();
});
async function listen() {
  for (;;) {
    const port = 40000 + Math.floor(Math.random() * 9999);
    const ok = await new Promise((r) => { server.once('error', () => r(false)); server.listen(port, '127.0.0.1', () => r(true)); });
    if (ok) return port;
  }
}

async function openPage(port) {
  const browser = await chromium.launch({
    executablePath: EDGE,
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
  });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(0);
  const errors = [];
  page.on('console', (m) => { const s = m.text(); if (m.type() === 'error' || m.type() === 'warning') { if (errors.length < 30) console.log('[page ' + m.type() + ']', s.slice(0, 1800)); errors.push(s); } });
  page.on('pageerror', (e) => { console.log('[pageerror]', e.message); errors.push(e.message); });
  const q = new URLSearchParams({ capture: '1' });
  if (ss) q.set('ss', ss);
  if (samples) q.set('samples', samples);
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/book-murmuration.html?${q}`);
  await page.waitForFunction(() => window.__SCENE_READY__ || window.__SCENE_ERROR__, null, { timeout: 240000, polling: 250 });
  const err = await page.evaluate(() => window.__SCENE_ERROR__);
  if (err) throw new Error('scene failed: ' + err);
  const gpu = await page.evaluate(() => window.__gpuInfo());
  const stats = await page.evaluate(() => window.__STATS__);
  console.log('GPU:', gpu);
  console.log('scene ready in', ((Date.now() - t0) / 1000).toFixed(1), 's', JSON.stringify(stats));
  if (/swiftshader|basic render|llvmpipe|software/i.test(gpu)) throw new Error('refusing to capture on a software renderer');
  return { browser, page, gpu, errors, port };
}

function ffmpeg(args, opts) {
  return spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], opts || { stdio: ['pipe', 'inherit', 'inherit'] });
}
const done = (proc) => new Promise((res, rej) => proc.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))));
const frameUrl = (port) => `http://127.0.0.1:${port}/frame`;

async function still(page, port, t, file) {
  let buf = null;
  sink = async (b) => { buf = b; };
  const t0 = Date.now();
  await page.evaluate(([t, u]) => window.__captureFrame(t, u), [t, frameUrl(port)]);
  const ms = Date.now() - t0;
  const p = ffmpeg(['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', '-frames:v', '1', '-pix_fmt', 'rgb24', file]);
  p.stdin.end(buf);
  await done(p);
  return { ms, buf, hash: createHash('sha256').update(buf).digest('hex').slice(0, 16) };
}

async function renderAudio(page, port) {
  const file = join(WORK, 'soundtrack.wav');
  sink = async (b) => writeFileSync(file, b);
  const t0 = Date.now();
  await page.evaluate(async (u) => {
    const wav = await window.renderAudio();
    const r = await fetch(u, { method: 'POST', body: wav });
    if (!r.ok) throw new Error('audio upload failed');
  }, `http://127.0.0.1:${port}/audio`);
  console.log('soundtrack synthesized in', ((Date.now() - t0) / 1000).toFixed(1), 's ->', file);
  return file;
}

function frameCount(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  return parseInt(r.stdout, 10) || 0;
}

async function fullCapture(page, port) {
  const dir = join(WORK, 'chunks');
  mkdirSync(dir, { recursive: true });
  const hash = createHash('sha256').update(readFileSync(HTML)).digest('hex') + `|${ss || 2}|${samples || 'auto'}`;
  const manifest = join(dir, 'manifest.txt');
  if (!existsSync(manifest) || readFileSync(manifest, 'utf8') !== hash) {
    for (const f2 of readdirSync(dir)) unlinkSync(join(dir, f2));
    writeFileSync(manifest, hash);
  }
  const tStart = Date.now();
  let rendered = 0;
  const n = Math.ceil(FRAMES / CHUNK);
  for (let k = 0; k < n; k++) {
    const a = k * CHUNK, b = Math.min(FRAMES, a + CHUNK);
    const file = join(dir, `chunk_${String(k).padStart(3, '0')}.mp4`);
    if (existsSync(file) && frameCount(file) === b - a) { console.log(`chunk ${k + 1}/${n} already complete`); continue; }
    const part = file.replace('.mp4', '.part.mp4');
    const enc = ffmpeg(['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
      '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p',
      '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '17', '-tune', 'film', '-g', '60',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-an', part]);
    const closed = done(enc);
    sink = (buf) => new Promise((res, rej) => {
      if (buf.length !== W * H * 4) return rej(new Error('bad frame size ' + buf.length));
      if (enc.stdin.write(buf)) res(); else enc.stdin.once('drain', res);
    });
    const t0 = Date.now();
    for (let i = a; i < b; i++) await page.evaluate(([t, u]) => window.__captureFrame(t, u), [i / FPS, frameUrl(port)]);
    enc.stdin.end();
    await closed;
    renameSync(part, file);
    rendered += b - a;
    const per = (Date.now() - t0) / (b - a);
    console.log(`chunk ${k + 1}/${n}  frames ${a}-${b - 1}  ${per.toFixed(0)} ms/frame  elapsed ${((Date.now() - tStart) / 60000).toFixed(1)} min`);
  }
  const list = join(dir, 'concat.txt');
  writeFileSync(list, Array.from({ length: n }, (_, k) => `file 'chunk_${String(k).padStart(3, '0')}.mp4'`).join('\n') + '\n');
  return { list, minutes: (Date.now() - tStart) / 60000, rendered };
}

async function mux(list, wav) {
  const p = ffmpeg(['-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', wav, '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy', '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1',
    /* 0.5 dB of headroom: AAC can push the true peak a few tenths above the WAV's */
    '-af', 'volume=-0.5dB', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-t', '60', '-movflags', '+faststart', MP4], { stdio: 'inherit' });
  await done(p);
  console.log('wrote', MP4, (statSync(MP4).size / 1048576).toFixed(1), 'MB');
}

const port = await listen();
const { browser, page, errors } = await openPage(port);
try {
  if (shots) {
    const dir = resolve(ROOT, opt('out', 'work/shots'));
    mkdirSync(dir, { recursive: true });
    for (const s of String(shots).split(',')) {
      const t = Number(s);
      const file = join(dir, `t${t.toFixed(2).padStart(5, '0')}.png`);
      const r = await still(page, port, t, file);
      console.log(`t=${t}  ${r.ms} ms  ${r.hash}  ${file}`);
    }
    if (opt('with-audio', false)) await renderAudio(page, port);
  } else if (opt('audio', false)) {
    await renderAudio(page, port);
  } else if (opt('determinism', false)) {
    const dir = join(WORK, 'determinism');
    mkdirSync(dir, { recursive: true });
    const order = [20.0, 45.0, 20.0, 12.9, 56.2, 45.0, 30.5, 12.9, 56.2, 30.5, 39.0, 20.0, 39.0, 5.0, 58.5, 53.7, 5.0, 53.7, 58.5];
    const seen = new Map();
    let worst = 0, most = 0, repeats = 0, exact = 0;
    for (const t of order) {
      const r = await still(page, port, t, join(dir, `d${t}.png`));
      const prev = seen.get(t);
      if (!prev) { seen.set(t, r.buf); console.log(`t=${t}  ${r.hash}  first`); continue; }
      let n = 0, m = 0;
      for (let i = 0; i < r.buf.length; i++) { const d = Math.abs(r.buf[i] - prev[i]); if (d) { n++; if (d > m) m = d; } }
      repeats++; if (!n) exact++; worst = Math.max(worst, m); most = Math.max(most, n);
      console.log(`t=${t}  ${r.hash}  ${n ? `${n} channel values differ, max ${m}/255` : 'identical'}`);
    }
    console.log(`determinism: ${exact}/${repeats} repeats bit-identical; worst repeat ${most} channel values off by at most ${worst}/255 -> ${worst <= 2 ? 'OK' : 'FAILED'}`);
  } else {
    const wav = await renderAudio(page, port);
    const r = await fullCapture(page, port);
    await mux(r.list, wav);
    console.log(`capture finished: ${r.rendered} frames rendered in ${r.minutes.toFixed(1)} min`);
  }
  if (errors.length) console.log(`page reported ${errors.length} console warnings/errors`);
} finally {
  await browser.close();
  server.close();
}

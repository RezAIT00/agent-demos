// Deterministic frame-by-frame capture of ten-thousand-years.html into ten-thousand-years.mp4.
//
//   npm install            (playwright-core only)
//   node capture.mjs       renders all 1800 frames at 2x supersampling, then muxes the soundtrack
//
// Options:
//   --ss=2            supersampling factor (2 renders 3840x2160, downscaled with lanczos)
//   --crf=17          x264 constant rate factor of the delivered video
//   --seg=150         frames per resumable segment
//   --only=0,1        render only these segments (no mux); useful for timing tests
//   --mux-only        re-mux existing segments with a fresh soundtrack
//   --fresh           discard finished segments first
//
// Finished segments are kept in work/capture and skipped on the next run, as long as the HTML,
// the supersampling factor and the encoder settings are unchanged. The browser is Playwright's
// Chromium from %LOCALAPPDATA%\ms-playwright (or TTY_BROWSER), falling back to Microsoft Edge.

import { chromium } from 'playwright-core';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import http from 'node:http';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((s) => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => args.includes(`--${k}`);

const FPS = 30, DURATION = 60, TOTAL = FPS * DURATION;
const SS = Number(opt('ss', '2'));
const CRF = Number(opt('crf', '17'));
const SEG = Number(opt('seg', '150'));
const W = Math.round(1920 * SS), H = Math.round(1080 * SS);
const HTML = join(root, 'ten-thousand-years.html');
const OUT = join(root, 'ten-thousand-years.mp4');
const DIR = join(root, 'work', 'capture');

const X264 = ['-c:v', 'libx264', '-preset', 'slow', '-crf', String(CRF), '-profile:v', 'high', '-level:v', '4.2', '-pix_fmt', 'yuv420p', '-g', '60',
  '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'];

function browserPath() {
  if (process.env.TTY_BROWSER) return process.env.TTY_BROWSER;
  const base = join(process.env.LOCALAPPDATA, 'ms-playwright');
  const found = [];
  if (existsSync(base)) {
    for (const d of readdirSync(base)) {
      if (!/^chromium(_headless_shell)?-\d+$/.test(d)) continue;
      for (const rel of ['chrome-headless-shell-win64/chrome-headless-shell.exe', 'chrome-win64/chrome.exe', 'chrome-win/chrome.exe']) {
        const p = join(base, d, rel);
        if (existsSync(p)) found.push([Number(d.split('-').pop()), p]);
      }
    }
  }
  if (found.length) return found.sort((a, b) => b[0] - a[0])[0][1];
  return 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
}

// ---------------------------------------------------------------- local server (random 4xxxx port)
let frameSink = null;   // ffmpeg stdin of the segment being written
let posted = 0;
async function startServer() {
  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/frame') {
      const chunks = [];
      posted++;
      req.on('aborted', () => console.log(`upload ${posted} aborted after ${chunks.reduce((a, c) => a + c.length, 0)} bytes`));
      req.on('error', (e) => console.log('upload error', e.message));
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const buf = Buffer.concat(chunks);
        if (!frameSink || buf.length !== W * H * 4) { res.writeHead(500); res.end(`bad frame ${buf.length}`); return; }
        const done = () => { res.writeHead(200); res.end('ok'); };
        if (frameSink.write(buf)) done(); else frameSink.once('drain', done);
      });
      return;
    }
    if (req.url.split('?')[0] === '/ten-thousand-years.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(readFileSync(HTML));
      return;
    }
    res.writeHead(404); res.end();
  });
  server.requestTimeout = 0;
  server.keepAliveTimeout = 120000;
  server.headersTimeout = 130000;
  server.on('clientError', (e) => console.log('client error', e.code || e.message));
  for (let i = 0; i < 50; i++) {
    const port = 41000 + Math.floor(Math.random() * 8900);
    const ok = await new Promise((resolve) => {
      const fail = () => resolve(false);
      server.once('error', fail);
      server.listen(port, '127.0.0.1', () => { server.off('error', fail); resolve(true); });
    });
    if (ok) return { server, url: `http://127.0.0.1:${port}` };
  }
  throw new Error('no free port');
}

// ---------------------------------------------------------------- browser page
async function openPage(url) {
  const browser = await chromium.launch({
    executablePath: browserPath(), headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror:', e.message));
  await page.goto(`${url}/ten-thousand-years.html?capture&ss=${SS}`);
  await page.waitForFunction(() => window.__SCENE_READY__ || window.__SCENE_ERROR__, null, { timeout: 300000, polling: 250 });
  const err = await page.evaluate(() => window.__SCENE_ERROR__);
  if (err) throw new Error(err);
  const info = await page.evaluate(() => window.__glInfo());
  if (/swiftshader|software|basic render/i.test(info.renderer)) throw new Error('not running on the GPU: ' + info.renderer);
  if (info.width !== W || info.height !== H) throw new Error(`canvas is ${info.width}x${info.height}, expected ${W}x${H}`);
  const cdp = await page.context().newCDPSession(page);
  return { browser, page, info, cdp };
}

function ffmpeg(argv, input) {
  const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...argv], { stdio: [input ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
  const done = new Promise((resolve, reject) => {
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg exited with ' + code))));
  });
  return { p, done };
}

function frameCount(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  return Number(String(r.stdout).trim());
}

async function renderSegment({ page, cdp }, url, index) {
  const first = index * SEG, last = Math.min(TOTAL, first + SEG);
  const name = join(DIR, `seg_${String(index).padStart(3, '0')}.mp4`);
  const part = name.replace(/\.mp4$/, '.part.mp4');
  const enc = ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0',
    '-vf', 'vflip,scale=1920:1080:flags=lanczos+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv,format=yuv420p',
    ...X264, '-an', part], true);
  frameSink = enc.p.stdin;
  posted = 0;
  try {
    for (let f = first; f < last; f++) {
      await page.evaluate(({ t, post }) => { window.renderAt(t); return window.__postFrame(post); }, { t: f / FPS, post: `${url}/frame` });
      // each upload leaves a 33 MB Blob behind; collect them before Chromium's 2 GB blob store fills
      if (f % 16 === 15) await cdp.send('HeapProfiler.collectGarbage');
    }
  } catch (e) {
    enc.p.kill();
    await enc.done.catch(() => {});
    throw e;
  } finally {
    frameSink = null;
  }
  enc.p.stdin.end();
  await enc.done;
  const n = frameCount(part);
  if (n !== last - first) throw new Error(`segment ${index}: ${n} frames, expected ${last - first}`);
  renameSync(part, name);
  return last - first;
}

async function writeSoundtrack(page) {
  const b64 = await page.evaluate(async () => {
    const wav = new Uint8Array(await window.renderAudio());
    let out = '';
    for (let i = 0; i < wav.length; i += 0x8000) out += String.fromCharCode.apply(null, wav.subarray(i, i + 0x8000));
    return btoa(out);
  });
  const file = join(DIR, 'soundtrack.wav');
  writeFileSync(file, Buffer.from(b64, 'base64'));
  return file;
}

// ---------------------------------------------------------------- main
const started = Date.now();
mkdirSync(DIR, { recursive: true });
const stamp = JSON.stringify({ html: createHash('sha256').update(readFileSync(HTML)).digest('hex'), ss: SS, seg: SEG, x264: X264 });
const stampFile = join(DIR, 'stamp.json');
if (flag('fresh') || (!flag('mux-only') && (!existsSync(stampFile) || readFileSync(stampFile, 'utf8') !== stamp))) {
  for (const f of readdirSync(DIR)) if (/^seg_|timings/.test(f)) rmSync(join(DIR, f));
  writeFileSync(stampFile, stamp);
}

const { server, url } = await startServer();
const count = Math.ceil(TOTAL / SEG);
const only = opt('only', null);
const wanted = flag('mux-only') ? [] : only ? only.split(',').map(Number) : [...Array(count).keys()];
const segName = (i) => join(DIR, `seg_${String(i).padStart(3, '0')}.mp4`);
const todo = wanted.filter((i) => !existsSync(segName(i)));
console.log(`browser: ${browserPath()}`);
console.log(`${W}x${H} -> 1920x1080, ${count} segments of ${SEG} frames, ${todo.length} to render`);

let session = null;
const timingFile = join(DIR, 'timings.json');
const timings = existsSync(timingFile) ? JSON.parse(readFileSync(timingFile, 'utf8')) : {};
for (const i of todo) {
  for (let attempt = 1; ; attempt++) {
    try {
      if (!session) { session = await openPage(url); console.log('GPU:', session.info.renderer); }
      const s = Date.now();
      const n = await renderSegment(session, url, i);
      const sec = (Date.now() - s) / 1000;
      timings[i] = { frames: n, seconds: sec, renderer: session.info.renderer, ss: SS };
      writeFileSync(timingFile, JSON.stringify(timings, null, 1));
      console.log(`segment ${i + 1}/${count}: ${n} frames in ${sec.toFixed(1)} s (${(sec / n * 1000).toFixed(0)} ms/frame)`);
      break;
    } catch (e) {
      console.log(`segment ${i} attempt ${attempt} failed after ${posted} uploads: ${e.message.split(String.fromCharCode(10))[0].slice(0, 300)}`);
      if (session) await session.browser.close().catch(() => {});
      session = null;
      if (attempt >= 3) { server.close(); process.exit(1); }
    }
  }
}

if (!only) {
  const missing = [...Array(count).keys()].filter((i) => !existsSync(segName(i)));
  if (missing.length) { console.log('missing segments:', missing.join(',')); process.exit(1); }
  if (!session) session = await openPage(url);
  const wav = await writeSoundtrack(session.page);
  const list = join(DIR, 'segments.txt');
  writeFileSync(list, [...Array(count).keys()].map((i) => `file '${segName(i).replace(/\\/g, '/')}'`).join('\n') + '\n');
  const mux = ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-i', wav, '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2', '-t', String(DURATION), '-movflags', '+faststart', OUT], false);
  await mux.done;
  console.log(`wrote ${OUT} (${(statSync(OUT).size / 1048576).toFixed(1)} MB, ${frameCount(OUT)} frames)`);
}
if (session) await session.browser.close();
server.close();
console.log(`done in ${((Date.now() - started) / 1000).toFixed(1)} s`);

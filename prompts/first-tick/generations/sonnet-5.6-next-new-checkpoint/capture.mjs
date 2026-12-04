// capture.mjs : render first-tick.mp4 frame by frame through window.renderAt(t).
//
//   node capture.mjs                     all missing chunks, then the final mp4
//   node capture.mjs --from 0 --to 600   only those frames' chunks
//   node capture.mjs --spp 48 --chunk 120
//
// Frames are rendered at 3840x2160 on the GPU, read back raw, sent to a local
// server and piped into ffmpeg, which scales them to 1920x1080 with lanczos into
// lossless chunks. Each chunk uses a fresh browser, and finished chunks are
// skipped on the next run, so a capture can be stopped and resumed.
import { chromium } from 'playwright-core';
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i < 0 ? def : argv[i + 1]; };
const FPS = 30, FRAMES = 1800;
const W = 3840, H = 2160, OW = 1920, OH = 1080;
const SPP = +opt('spp', 48);
const CHUNK = +opt('chunk', 120);
const FROM = +opt('from', 0), TO = +opt('to', FRAMES);
const DIR = path.join(ROOT, 'tmp', 'chunks');
const HTML = path.join(ROOT, 'first-tick.html');
const WAV = path.join(ROOT, 'tmp', 'soundtrack.wav');
const OUT = path.join(ROOT, 'first-tick.mp4');
fs.mkdirSync(DIR, { recursive: true });

// the page is read once, so a rebuild during a long capture cannot mix versions;
// chunks belong to one exact build of the page and one sample count
const PAGE = fs.readFileSync(HTML);
const stamp = crypto.createHash('sha1').update(PAGE).update(String(SPP)).digest('hex').slice(0, 10);

function browserPath() {
  const base = path.join(process.env.LOCALAPPDATA, 'ms-playwright');
  const shells = fs.existsSync(base) ? fs.readdirSync(base).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse() : [];
  for (const d of shells) {
    const exe = path.join(base, d, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
    if (fs.existsSync(exe)) return exe;
  }
  return 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
}

// ---- local server : the page, three.js 0.170.0 from node_modules, frames in ----
let sink = null;    // { token, next, stdin } of the chunk attempt being written
const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url.startsWith('/frame')) {
    const q = new URL(req.url, 'http://local').searchParams;
    const parts = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', () => {
      const frame = Buffer.concat(parts);
      const reply = (code, msg) => { res.writeHead(code); res.end(msg); };
      if (frame.length !== W * H * 4) return reply(400, 'bad size ' + frame.length);
      if (!sink || q.get('run') !== sink.token) return reply(409, 'stale attempt');
      const i = +q.get('i');
      if (i < sink.next) return reply(200, 'already written');   // a retried upload
      if (i !== sink.next) return reply(409, `frame ${i} arrived, expected ${sink.next}`);
      sink.next++;
      if (sink.stdin.write(frame)) reply(200, 'ok'); else sink.stdin.once('drain', () => reply(200, 'ok'));
    });
    return;
  }
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/first-tick.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PAGE); }
  res.writeHead(404); res.end();
});
// a slow frame must not find its kept-alive connection already closed
server.keepAliveTimeout = 120000;
server.headersTimeout = 125000;
async function listen() {
  for (let i = 0; i < 30; i++) {
    const port = 40000 + Math.floor(Math.random() * 9999);
    const ok = await new Promise((r) => { server.once('error', () => r(false)); server.listen(port, '127.0.0.1', () => r(true)); });
    if (ok) return port;
  }
  throw new Error('no free port');
}

async function openPage(port, query) {
  const browser = await chromium.launch({
    executablePath: browserPath(), headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--enable-webgl'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 400)); });
  page.on('requestfailed', (r) => console.log('request failed:', r.url().slice(-60), r.failure()?.errorText));
  // same version the page's import map asks for, served from node_modules
  await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', (route) => {
    const rel = route.request().url().split('three@0.170.0/')[1].split('?')[0];
    route.fulfill({ body: fs.readFileSync(path.join(ROOT, 'node_modules', 'three', rel)), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto(`http://127.0.0.1:${port}/first-tick.html?capture=1&${query}`);
  await page.waitForFunction('window.__SCENE_READY__ === true', null, { timeout: 180000 });
  const gpu = await page.evaluate('window.__renderer');
  if (!/NVIDIA|AMD|Radeon|Intel\(R\) Arc/i.test(gpu) || /SwiftShader|Parsec|Basic Render/i.test(gpu)) {
    await browser.close();
    throw new Error('not rendering on a real GPU: ' + gpu);
  }
  return { browser, page, gpu, errors };
}

const frameCount = (file) => {
  try {
    return +execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file]).toString().trim();
  } catch { return 0; }
};

async function renderChunk(port, a, b, file) {
  // each attempt writes its own file, so a failed one can never collide with the next
  const token = `${a}-${Date.now()}`;
  const part = `${file}.${token}.part.mkv`;
  const { browser, page, gpu, errors } = await openPage(port, `w=${W}&h=${H}&spp=${SPP}`);
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-vf', `vflip,scale=${OW}:${OH}:flags=lanczos+accurate_rnd+full_chroma_int`, '-c:v', 'ffv1', '-level', '3', '-slices', '16', '-pix_fmt', 'bgr0', part],
  { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))));
  closed.catch(() => {});
  ff.stdin.on('error', () => {});
  sink = { token, next: a, stdin: ff.stdin };
  let ok = false;
  try {
    for (let i = a; i < b; i++) {
      await page.evaluate(async ([i, fps, token]) => {
        window.renderAt(i / fps);
        const canvas = document.getElementById('view');
        const gl = canvas.getContext('webgl2');
        window.__px ||= new Uint8Array(canvas.width * canvas.height * 4);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, window.__px);
        if (gl.isContextLost()) throw new Error('WebGL context lost');
        // a Blob body uploads several times faster than a typed array; one upload
        // stays in flight while the next frame renders, so order is preserved
        const body = new Blob([window.__px]);
        await window.__pending;
        // the frame index makes a retried upload safe: it is never written twice
        window.__pending = (async () => {
          for (let attempt = 1; ; attempt++) {
            try {
              const r = await fetch(`/frame?run=${token}&i=${i}`, { method: 'POST', body });
              if (!r.ok) throw new Error(await r.text());
              return;
            } catch (e) {
              if (attempt >= 4) throw new Error(`upload of frame ${i} failed: ${e.message}`);
              await new Promise((res) => setTimeout(res, 500 * attempt));
            }
          }
        })();
        window.__pending.catch(() => {});   // reported by the next await
      }, [i, FPS, token]);
    }
    await page.evaluate(() => window.__pending);
    const received = sink.next - a;
    ff.stdin.end();
    await closed;
    if (errors.length) console.log('page errors:', errors.slice(0, 5));
    if (received !== b - a || frameCount(part) !== b - a) throw new Error(`chunk ${a}-${b}: ${received} frames received, ${frameCount(part)} written`);
    ok = true;
  } finally {
    sink = null;
    if (!ok) ff.kill();    // only the encoder this attempt started
    await browser.close().catch(() => {});
  }
  fs.renameSync(part, file);
  return gpu;
}

async function renderSoundtrack(port) {
  const { browser, page } = await openPage(port, 'w=320&h=180&spp=1');
  const b64 = await page.evaluate(async () => {
    const u8 = new Uint8Array(await window.renderAudio());
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  });
  await browser.close();
  fs.writeFileSync(WAV, Buffer.from(b64, 'base64'));
}

const t0 = Date.now();
const port = await listen();
const chunks = [];
for (let a = 0; a < FRAMES; a += CHUNK) {
  const b = Math.min(FRAMES, a + CHUNK);
  chunks.push({ a, b, file: path.join(DIR, `${stamp}_${String(a).padStart(4, '0')}.mkv`) });
}
try {
  for (const c of chunks) {
    if (c.b <= FROM || c.a >= TO) continue;
    if (fs.existsSync(c.file) && frameCount(c.file) === c.b - c.a) { console.log(`chunk ${c.a}-${c.b} already rendered`); continue; }
    const start = Date.now();
    let gpu;
    for (let attempt = 1; ; attempt++) {
      try { gpu = await renderChunk(port, c.a, c.b, c.file); break; } catch (e) {
        console.log(`chunk ${c.a}-${c.b} attempt ${attempt} failed: ${e.message}`);
        if (attempt >= 5) throw e;
      }
    }
    const s = (Date.now() - start) / 1000;
    console.log(`chunk ${c.a}-${c.b}  ${s.toFixed(1)} s  ${(s / (c.b - c.a)).toFixed(3)} s/frame  [${gpu}]`);
  }

  const missing = chunks.filter((c) => !fs.existsSync(c.file));
  if (missing.length) {
    console.log(`${missing.length} chunks still to render; the mp4 is assembled once all are present`);
  } else {
    console.log('rendering soundtrack through window.renderAudio()');
    await renderSoundtrack(port);
    const list = path.join(DIR, 'list.txt');
    fs.writeFileSync(list, chunks.map((c) => `file '${c.file.replace(/\\/g, '/')}'`).join('\n'));
    console.log('encoding', OUT);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', WAV,
      '-map', '0:v:0', '-map', '1:a:0',
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
      '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '4.2', '-preset', 'slow', '-crf', '15', '-r', String(FPS), '-frames:v', String(FRAMES),
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
      '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2',
      '-movflags', '+faststart', OUT], { stdio: 'inherit' });
    console.log(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size,bit_rate:stream=codec_name,profile,pix_fmt,width,height,r_frame_rate,nb_frames,sample_rate,channels,bit_rate', '-of', 'default=noprint_wrappers=1', OUT]).toString());
  }
} finally {
  server.close();
}
console.log(`total ${((Date.now() - t0) / 1000).toFixed(0)} s`);

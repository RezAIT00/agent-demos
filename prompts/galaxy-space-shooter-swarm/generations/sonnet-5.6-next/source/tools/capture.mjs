// ASCENDANT deterministic gameplay capture (WP-I).  Headless Edge on the RTX 3090 (same launch config as tools/shot.mjs) -> window.__capture (src/showcase/capture-hook.js)
// -> frames piped into ffmpeg (H.264 yuv420p, BT.709 tags, CRF 14, preset slow) in resumable segments -> concat + procedural score (loudnorm -14 LUFS, AAC 256k) -> MP4.
//
// usage: node tools/capture.mjs <page> [options]            <page>: "dev/i_pipeline" -> dist/dev/i_pipeline.html, "ascendant" -> dist/ascendant.html
//   --q "a=1&b=2"      extra page query (capture=1, w, h, frames=0 are always added)
//   --w 1920 --h 1080 --fps 60 --simhz 60        --seconds N (default: director.duration)   --limit N (cap on frames, for tests)
//   --seg 10           segment length in seconds (each segment = own file; completed segments are skipped on re-run = resume)
//   --out renders/x.mp4                         --method cdp|jpeg|canvas|canvas-jpeg|raw   (default cdp = Page.captureScreenshot PNG: includes the DOM HUD/overlays)
//   --crf 14 --preset slow --maxrate 45M        --audio auto|none|<file.wav>      --fresh (ignore existing segments)   --keep (keep segments)
//   --preview          fast 640x360@30 pass of the WHOLE film (sim still steps at 60 Hz) -> renders/<name>_preview.mp4 ; check pacing before the full render
//   --range 22-34      capture only film seconds 22..34 (the sim is fast-forwarded to 22 s without rendering; no audio) - for art-directing one shot
//   --bench N          measure frame+grab cost of every grab method over N frames each (no encode) and exit
//   --timeout 120000   per-frame timeout (ms)   --retries 3 (per frame)   --restarts 3 (browser relaunch + resume)
//   --remux            rebuild ONLY the audio of an existing render (same --work dir, no browser, no re-encode); combine with --music h for the alternate score
//   --enginegain -12   trim the ship's engine/wind bed in the mix, in dB (default 0 = as rendered).  --enginehf -5  extra dB on its hiss (shelf above 3.5 kHz, default 0)
//   --lufs -14         loudness target of the final mix (default -14, two-pass loudnorm). With a quieter engine the film is quieter overall; to keep the music/effects at
//                      the level they had, lower this by the same amount the mix got quieter (the "score loudness" log line before/after).
// exit: 0 ok, 1 usage, 2 page errors (output still written), 3 failure.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const RENDERS = path.join(ROOT, 'renders');
const log = (...a) => console.log(`[${new Date().toTimeString().slice(0, 8)}]`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- args
const argv = process.argv.slice(2);
const opt = { page: null, q: '', w: 1920, h: 1080, fps: 60, simhz: 60, seconds: 0, limit: 0, seg: 10, out: null, method: 'cdp', crf: 14, preset: 'slow', maxrate: '45M',
  audio: 'auto', preview: false, fresh: false, keep: false, bench: 0, timeout: 120000, retries: 3, restarts: 3, range: '', work: '', music: 'mine', mix: 'both', musicgain: -2, remux: false,
  enginegain: 0, enginehf: 0, lufs: -14 };
const NUM = new Set(['w', 'h', 'fps', 'simhz', 'seconds', 'limit', 'seg', 'crf', 'bench', 'timeout', 'retries', 'restarts']);
const FLAG = new Set(['preview', 'fresh', 'keep', 'remux', 'altmusic']);
const given = new Set();
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) { const k = a.slice(2); given.add(k); if (FLAG.has(k)) opt[k] = true; else { const v = argv[++i]; opt[k] = NUM.has(k) ? +v : v; } }
  else opt.page = a;
}
if (!opt.page) { console.error(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(0, 24).filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n')); process.exit(1); }
if (opt.preview) { const d = { w: 640, h: 360, fps: 30, crf: 24, preset: 'veryfast', seg: 1e6, maxrate: '' }; for (const k in d) if (!given.has(k)) opt[k] = d[k]; }

const pagePath = opt.page.endsWith('.html') ? opt.page : opt.page + '.html';
if (!fs.existsSync(path.join(DIST, pagePath))) { console.error(`missing ${path.join(DIST, pagePath)} - run: node build.mjs ${path.basename(opt.page)}`); process.exit(1); }
const name = path.basename(pagePath, '.html');
const outFile = path.resolve(ROOT, opt.out || `renders/${name}${opt.preview ? '_preview' : ''}.mp4`);
const work = opt.work ? path.resolve(ROOT, opt.work) : path.join(RENDERS, '_work', path.basename(outFile, '.mp4'));
fs.mkdirSync(path.dirname(outFile), { recursive: true });
if (opt.fresh && fs.existsSync(work)) fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });

// ---------------------------------------------------------------- tools: ffmpeg / ffprobe / browser
function findFfmpeg() {
  const cands = [];
  if (process.env.ASC_FFMPEG) cands.push(process.env.ASC_FFMPEG);
  try { const p = createRequire(import.meta.url)('ffmpeg-static'); if (p) cands.push(p); } catch {}
  cands.push('C:\\ffmpeg\\ffmpeg-8.1-essentials_build\\bin\\ffmpeg.exe');
  for (const c of cands) {
    if (!fs.existsSync(c)) continue;
    const r = spawnSync(c, ['-hide_banner', '-encoders'], { encoding: 'utf8' });
    if (r.stdout && r.stdout.includes('libx264')) return c;
  }
  throw new Error('no ffmpeg with libx264 found');
}
const FFMPEG = findFfmpeg();
const FFPROBE = ['C:\\ffmpeg\\ffmpeg-8.1-essentials_build\\bin\\ffprobe.exe'].find((p) => fs.existsSync(p)) || 'ffprobe';
const exe = process.env.ASC_BROWSER || [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find((p) => fs.existsSync(p));

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm', '.css': 'text/css', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/favicon.ico') { res.writeHead(204); return res.end(); }
  const p = path.normalize(path.join(DIST, decodeURIComponent(u.pathname)));
  if (!p.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (e, d) => {
    if (e) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(d);
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

async function launch() { // identical to tools/shot.mjs (forces the RTX 3090 via _orchestration/gpu_args.txt)
  const gpuArgsFile = path.join(ROOT, '_orchestration', 'gpu_args.txt');
  const gpuArgs = fs.existsSync(gpuArgsFile) ? fs.readFileSync(gpuArgsFile, 'utf8').trim().split(/\s+/).filter(Boolean) : [];
  return chromium.launch({
    executablePath: exe, headless: true,
    args: [...gpuArgs, '--use-angle=d3d11', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion',
      '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=1'],
  });
}

// ---------------------------------------------------------------- helpers
function withTimeout(p, ms, what) {
  let t; const to = new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`timeout ${ms} ms: ${what}`)), ms); });
  return Promise.race([p, to]).finally(() => clearTimeout(t));
}
const pad = (n, k = 4) => String(n).padStart(k, '0');
const fmtT = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}m${pad(s % 60, 2)}s`; };
function pngSize(b) { return b.length > 24 && b[0] === 0x89 && b[1] === 0x50 ? { w: b.readUInt32BE(16), h: b.readUInt32BE(20) } : null; }

function startEncoder(file, w, h) {
  const raw = opt.method === 'raw';
  const jpeg = opt.method === 'jpeg' || opt.method === 'canvas-jpeg';
  const inArgs = raw ? ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-framerate', String(opt.fps), '-i', '-']
    : ['-f', 'image2pipe', '-framerate', String(opt.fps), '-c:v', jpeg ? 'mjpeg' : 'png', '-i', '-'];
  // RGB(sRGB, full range) -> YUV BT.709, limited range. (JPEG input is JFIF = BT.601 full range.)
  const sc = `scale=${jpeg ? 'in_color_matrix=bt601:' : ''}in_range=full:out_range=limited:out_color_matrix=bt709:flags=bicubic+accurate_rnd+full_chroma_int`;
  const vf = [raw ? 'vflip' : null, sc, 'format=yuv420p'].filter(Boolean).join(',');
  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-nostats', ...inArgs, '-vf', vf,
    // -bf 0: with B-frames the raw-h264 demuxer guesses wrong pts for the first packets (2 frames lost in the mp4). No reordering = exact CFR timestamps.
    '-c:v', 'libx264', '-preset', opt.preset, '-crf', String(opt.crf), '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-g', String(opt.fps * 2), '-bf', '0', '-refs', '5',
    ...(opt.maxrate ? ['-maxrate', opt.maxrate, '-bufsize', String(parseInt(opt.maxrate, 10) * 2) + 'M', '-level:v', '4.2'] : []),
    '-x264-params', 'aq-mode=3:aq-strength=0.8',
    // raw Annex-B H.264 segments: no container timestamps (mkv rounds to 1 ms = jittery 60 fps). Segments are byte-concatenated and re-muxed with exact CFR timing.
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-f', 'h264', file];
  const p = spawn(FFMPEG, args, { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = '';
  p.stderr.on('data', (d) => { err = (err + d).slice(-4000); });
  const enc = { p, stdin: p.stdin, error: null };
  enc.done = new Promise((res, rej) => p.on('close', (code) => (code === 0 ? res() : rej((enc.error = new Error(`ffmpeg exit ${code}: ${err.trim().split('\n').slice(-6).join(' | ')}`))))));
  enc.done.catch(() => {});
  p.stdin.on('error', (e) => { enc.error = enc.error || e; });
  return enc;
}
async function writeFrame(enc, buf) {
  if (enc.error) throw enc.error;
  if (!enc.stdin.write(buf)) await Promise.race([once(enc.stdin, 'drain'), enc.done]);
  if (enc.error) throw enc.error;
}

function runFf(args, what) {
  const r = spawnSync(FFMPEG, ['-hide_banner', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`${what} failed (${r.status}): ${(r.stderr || '').split('\n').slice(-8).join(' | ')}`);
  return r.stderr || '';
}
function probe(file, extra = []) {
  const r = spawnSync(FFPROBE, ['-v', 'error', ...extra, '-show_entries', 'stream=codec_type,codec_name,profile,pix_fmt,width,height,r_frame_rate,avg_frame_rate,nb_frames,nb_read_packets,duration,bit_rate,color_space,color_primaries,color_transfer,color_range,sample_rate,channels:format=duration,size,bit_rate', '-of', 'json', file], { encoding: 'utf8' });
  try { return JSON.parse(r.stdout); } catch { return null; }
}

// ---------------------------------------------------------------- state shared across browser sessions
let total = 0, segFrames = 0, secondsTotal = 0, pageInfo = null;
let frameBase = 0; // absolute film frame of this run's frame 0 (--range)
const sigBase = () => JSON.stringify({ page: opt.page, q: opt.q, w: opt.w, h: opt.h, fps: opt.fps, simhz: opt.simhz, crf: opt.crf, preset: opt.preset, total, seg: opt.seg, range: opt.range });
const segPath = (s) => path.join(work, `seg_${pad(s)}.h264`);
const segMeta = (s) => path.join(work, `seg_${pad(s)}.json`);
function segDone(s) {
  if (opt.remux) return fs.existsSync(segPath(s));
  try { const m = JSON.parse(fs.readFileSync(segMeta(s), 'utf8')); return fs.existsSync(segPath(s)) && m.sig === sigBase() && m.frames === Math.min(total, (s + 1) * segFrames) - s * segFrames; } catch { return false; }
}
const stat = { done: 0, t0: 0, frame: 0, grab: 0, write: 0, pageErrors: [], stalls: 0 };
let curSeg = 0, segCount = 0;
function progress(i, force = false) {
  const now = Date.now();
  if (!force && now - (progress.last || 0) < 4000) return;
  progress.last = now;
  const el = (now - stat.t0) / 1000, fps = stat.done / Math.max(0.001, el), left = (total - 1 - i) / Math.max(0.001, fps), n = Math.max(1, stat.done);
  log(`seg ${curSeg + 1}/${segCount}  frame ${i + 1}/${total} (${((100 * (i + 1)) / total).toFixed(1)}%)  ${fps.toFixed(2)} fps  [sim+render ${(stat.frame / n).toFixed(0)} ms | grab ${(stat.grab / n).toFixed(0)} ms | pipe ${(stat.write / n).toFixed(0)} ms]  ETA ${fmtT(left)}`);
}

// ---------------------------------------------------------------- one browser session (can be restarted; resumes at the first incomplete segment)
async function injectFallbackHook(page) {
  const esbuild = await import('esbuild');
  const r = await esbuild.build({ entryPoints: [path.join(ROOT, 'src/showcase/capture-hook.js')], bundle: true, write: false, format: 'iife', globalName: '__CH', platform: 'browser', target: 'es2022', logLevel: 'silent' });
  await page.addScriptTag({ content: r.outputFiles[0].text });
  const ok = await page.evaluate((secs) => { if (!window.engine) return false; window.__CH.installCapture(window.engine, { duration: secs }); return true; }, opt.seconds || 10);
  if (!ok) throw new Error('page has neither window.__capture nor window.engine - cannot capture');
  log('page had no __capture hook: injected the generic one (no director, no score)');
}

/** After the last frame: music (score.js) + film SFX bed (WP-H window.__audio.renderFilm, when present) rendered IN the page from the recorded events/curves. */
async function fetchAudio(page) {
  const meta = await page.evaluate((o) => (window.__capture.audioPrepare ? window.__capture.audioPrepare(o) : null), { seed: 7, film: opt.film !== 'off', music: opt.music !== 'off', hmusic: !!opt.altmusic || opt.music === 'h' });
  if (!meta) return {};
  log('audio: ' + ['music', 'film', 'sfx', 'engine', 'hmusic'].filter((k) => meta[k]).map((k) => `${k} ${(meta[k] / 1048576).toFixed(1)} MB`).join(' | ') + ` | recorded ${meta.events} events + ${meta.curves} curve samples${meta.hasH ? '' : ' (WP-H renderFilm not present)'}${meta.filmError ? ' | film error: ' + meta.filmError : ''}`);
  const out = {};
  for (const which of ['music', 'film', 'sfx', 'engine', 'hmusic']) {
    if (!meta[which]) continue;
    const file = path.join(work, which + '.wav'), CH = 1 << 20, n = Math.ceil(meta[which] / CH), fd = fs.openSync(file, 'w');
    for (let k = 0; k < n; k++) fs.writeSync(fd, Buffer.from(await page.evaluate(([w, k]) => window.__capture.audioChunk(w, k), [which, k]), 'base64'));
    fs.closeSync(fd); out[which] = file;
  }
  return out;
}

async function runSession() {
  const browser = await launch();
  let crashed = false;
  const kill = () => browser.close().catch(() => {});
  try {
    const ctx = await browser.newContext({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('crash', () => { crashed = true; log('PAGE CRASHED'); });
    page.on('pageerror', (e) => { stat.pageErrors.push(String(e.stack || e.message)); if (stat.pageErrors.length <= 5) log('PAGE ERROR: ' + String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')); });
    page.on('console', (m) => { if (m.type() === 'error') { stat.pageErrors.push('console.error: ' + m.text()); if (stat.pageErrors.length <= 5) log('console.error: ' + m.text().slice(0, 300)); } });
    const qs = new URLSearchParams(opt.q);
    qs.set('w', String(opt.w)); qs.set('h', String(opt.h)); qs.set('capture', '1'); if (!qs.has('frames')) qs.set('frames', '0');
    await page.goto(`http://127.0.0.1:${port}/${pagePath}?${qs}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 300000, polling: 100 });
    const boot = await page.evaluate(() => ({ gpu: window.__gpu, errors: window.__errors || [] }));
    log(`page ready | gpu: ${boot.gpu}`);
    for (const e of boot.errors) { stat.pageErrors.push(e); log('BOOT ERROR: ' + e.split('\n').slice(0, 3).join(' | ')); }
    if (!(await page.evaluate(() => !!window.__capture))) await injectFallbackHook(page);

    const info = await page.evaluate((o) => window.__capture.begin(o), { fps: opt.fps, simHz: opt.simhz, seconds: opt.seconds || undefined });
    pageInfo = info;
    total = opt.limit ? Math.min(info.total, opt.limit) : info.total;
    if (opt.range) {
      const [ra, rb] = String(opt.range).split('-').map(Number);
      frameBase = Math.max(0, Math.round(ra * opt.fps));
      total = Math.max(1, Math.min(total, Math.round(rb * opt.fps)) - frameBase);
      if (opt.audio === 'auto') opt.audio = 'none';
    }
    secondsTotal = total / opt.fps;
    segFrames = Math.max(1, Math.round(opt.seg * opt.fps));
    segCount = Math.ceil(total / segFrames);
    if (info.w !== opt.w || info.h !== opt.h) log(`WARNING: canvas is ${info.w}x${info.h}, expected ${opt.w}x${opt.h}`);
    log(`film: ${secondsTotal.toFixed(2)} s = ${total} frames @ ${opt.fps} fps (sim ${opt.simhz} Hz) | ${segCount} segment(s) of ${segFrames} frames | ${opt.w}x${opt.h} | method ${opt.method}`);
    if (info.shots) log('shots: ' + info.shots.map((s) => `${s.id}@${s.t0}`).join('  '));

    if (opt.bench) { if (frameBase > 0) await page.evaluate((f) => window.__capture.seek(f), frameBase); return await bench(page, ctx); }

    // audio is rendered AFTER the last frame (it is built from the events recorded during the film); the picture never depends on it
    let first = 0; while (first < segCount && segDone(first)) first++;
    if (first >= segCount) {
      log('all segments already complete');
      const ex = (n) => (fs.existsSync(path.join(work, n + '.wav')) ? path.join(work, n + '.wav') : null);
      if (opt.audio === 'auto' && !opt.range && !ex('music')) { // video finished but the audio never got built: re-simulate (no rendering) so the events/curves exist, then build it
        await withTimeout(page.evaluate((f) => window.__capture.seek(f), total), 3600000, 'seek (audio rebuild)');
        return await fetchAudio(page);
      }
      return { music: ex('music'), film: ex('film'), sfx: ex('sfx'), engine: ex('engine'), hmusic: ex('hmusic') };
    }
    if (first > 0) log(`resume: segments 0..${first - 1} done; fast-forwarding the simulation to frame ${first * segFrames} ...`);
    if (first > 0 || frameBase > 0) { log(`fast-forwarding the simulation to frame ${frameBase + first * segFrames} ...`); await withTimeout(page.evaluate((f) => window.__capture.seek(f), frameBase + first * segFrames), 3600000, 'seek'); }

    const cdp = await ctx.newCDPSession(page);
    const shotParams = opt.method === 'jpeg' ? { format: 'jpeg', quality: 100 } : { format: 'png', optimizeForSpeed: true };
    const grab = async (i) => {
      let last;
      for (let attempt = 0; attempt <= opt.retries; attempt++) {
        try {
          const t0 = performance.now();
          if (opt.method === 'cdp' || opt.method === 'jpeg') {
            await withTimeout(page.evaluate((i) => window.__capture.frame(i), i), opt.timeout, `frame ${i}`);
            const t1 = performance.now();
            const r = await withTimeout(cdp.send('Page.captureScreenshot', shotParams), opt.timeout, `screenshot ${i}`);
            const buf = Buffer.from(r.data, 'base64');
            stat.frame += t1 - t0; stat.grab += performance.now() - t1;
            return buf;
          }
          const b64 = await withTimeout(page.evaluate(([i, g]) => window.__capture.frame(i, g), [i, opt.method]), opt.timeout, `frame ${i}`);
          stat.frame += performance.now() - t0;
          return Buffer.from(b64, 'base64');
        } catch (e) {
          last = e; log(`frame ${i} attempt ${attempt + 1}/${opt.retries + 1} failed: ${e.message}`);
          if (crashed || /closed|crash|disconnected/i.test(e.message)) throw e;
          await sleep(400 * (attempt + 1));
        }
      }
      throw last;
    };

    stat.t0 = Date.now(); stat.done = 0; stat.frame = stat.grab = stat.write = 0;
    for (let s = first; s < segCount; s++) {
      curSeg = s;
      const f0 = s * segFrames, f1 = Math.min(total, f0 + segFrames), part = path.join(work, `seg_${pad(s)}.part.h264`);
      const enc = startEncoder(part, opt.w, opt.h);
      try {
        for (let i = f0; i < f1; i++) {
          const buf = await grab(frameBase + i);
          if (i === f0 && s === first && opt.method !== 'raw') {
            const sz = pngSize(buf);
            if (sz && (sz.w !== opt.w || sz.h !== opt.h)) throw new Error(`screenshot is ${sz.w}x${sz.h}, expected ${opt.w}x${opt.h}`);
          }
          const tw = performance.now(); await writeFrame(enc, buf); stat.write += performance.now() - tw;
          stat.done++; progress(i);
        }
        enc.stdin.end(); await enc.done;
      } catch (e) { try { enc.p.kill(); } catch {} throw e; }
      fs.renameSync(part, segPath(s));
      fs.writeFileSync(segMeta(s), JSON.stringify({ sig: sigBase(), frames: f1 - f0, at: new Date().toISOString() }));
      progress(f1 - 1, true);
      log(`segment ${s + 1}/${segCount} done (${((fs.statSync(segPath(s)).size) / 1048576).toFixed(1)} MB)`);
    }
    if (opt.audio === 'auto' && !opt.range) return await fetchAudio(page);
    return {};
  } finally { await kill(); }
}

// ---------------------------------------------------------------- bench: which grab method is fastest?
async function bench(page, ctx) {
  const N = opt.bench, cdp = await ctx.newCDPSession(page);
  const rows = []; let idx = frameBase;
  const methods = ['cdp', 'jpeg', 'canvas', 'canvas-jpeg', 'raw'];
  // warm-up
  for (let k = 0; k < 3; k++) await page.evaluate((i) => window.__capture.frame(i), idx++);
  for (const m of methods) {
    let tf = 0, tg = 0, bytes = 0, tdec = 0;
    for (let k = 0; k < N; k++) {
      const t0 = performance.now(); let buf;
      if (m === 'cdp' || m === 'jpeg') {
        await page.evaluate((i) => window.__capture.frame(i), idx++);
        const t1 = performance.now();
        const r = await cdp.send('Page.captureScreenshot', m === 'jpeg' ? { format: 'jpeg', quality: 100 } : { format: 'png', optimizeForSpeed: true });
        const t2 = performance.now(); buf = Buffer.from(r.data, 'base64'); tdec += performance.now() - t2; tf += t1 - t0; tg += t2 - t1;
      } else {
        const b64 = await page.evaluate(([i, g]) => window.__capture.frame(i, g), [idx++, m]);
        const t1 = performance.now(); buf = Buffer.from(b64, 'base64'); tdec += performance.now() - t1; tf += t1 - t0;
      }
      bytes += buf.length;
    }
    rows.push({ method: m, 'frame+grab ms': +((tf + tg) / N).toFixed(1), 'frame ms': +(tf / N).toFixed(1), 'cdp grab ms': +(tg / N).toFixed(1), 'b64 decode ms': +(tdec / N).toFixed(2), 'KB/frame': Math.round(bytes / N / 1024) });
  }
  console.table(rows);
  return { bench: true };
}

// ---------------------------------------------------------------- final: concat + audio mux
function finalize(res) {
  const segs = []; for (let s = 0; s < segCount; s++) { if (!segDone(s)) throw new Error(`segment ${s} missing`); segs.push(segPath(s)); }
  const all = path.join(work, 'all.h264'), fd = fs.openSync(all, 'w');
  for (const f of segs) fs.writeSync(fd, fs.readFileSync(f));
  fs.closeSync(fd);
  // ---- audio bed: music (score.js) and/or film SFX (WP-H); with both, the music ducks under the SFX (sidechain) ----
  let wav = null;
  if (opt.audio !== 'none') {
    const have = (k) => res && res[k] && fs.existsSync(res[k]);
    const musKey = opt.music === 'h' ? 'hmusic' : 'music';
    const g = Number.isFinite(+opt.musicgain) ? +opt.musicgain : -2;
    if (opt.audio !== 'auto' && fs.existsSync(opt.audio)) wav = path.resolve(opt.audio);
    else if (have('sfx') || have('engine')) {
      // WP-H stems: SFX + engine bed over the music (score.js), music sidechain-ducked by the SFX only (not by the engine drone)
      const ins = [], fl = [], mix = [];
      const add = (file, label) => { const i = ins.length / 2; ins.push('-i', file); fl.push(`[${i}:a]aformat=sample_fmts=fltp:channel_layouts=stereo${label.pre || ''}[${label.name}]`); };
      // engine/wind bed trim: at unity the bed is about as loud as the music and effects together, so the film can ask for it to sit back (--enginegain dB, --enginehf dB above 3.5 kHz)
      const eGain = Number.isFinite(+opt.enginegain) ? +opt.enginegain : 0, eHf = Number.isFinite(+opt.enginehf) ? +opt.enginehf : 0;
      const enginePre = (eHf ? `,highshelf=f=3500:g=${eHf}` : '') + (eGain ? `,volume=${eGain}dB` : '');
      let useMus = opt.mix !== 'sfx' && have(musKey);
      if (useMus) add(res[musKey], { name: 'm0', pre: `,volume=${g}dB` });
      if (have('sfx')) add(res.sfx, { name: 's0' });
      if (have('engine')) add(res.engine, { name: 'e0', pre: enginePre });
      if (useMus && have('sfx')) { fl.push('[s0]asplit=2[sc][s1]'); fl.push('[m0][sc]sidechaincompress=threshold=0.08:ratio=3:attack=8:release=500:makeup=1[md]'); mix.push('[md]', '[s1]'); }
      else { if (useMus) mix.push('[m0]'); if (have('sfx')) mix.push('[s0]'); }
      if (have('engine')) mix.push('[e0]');
      wav = path.join(work, 'mix.wav');
      runFf(['-y', '-loglevel', 'error', ...ins, '-filter_complex', fl.join(';') + ';' + mix.join('') + `amix=inputs=${mix.length}:normalize=0:duration=longest[mix]`, '-map', '[mix]', '-c:a', 'pcm_s16le', wav], 'stem mix');
      log(`audio mix: ${useMus ? 'music (' + g + ' dB, ducked by SFX) + ' : ''}${have('sfx') ? 'sfx ' : ''}${have('engine') ? `+ engine bed (${eGain} dB, hiss ${eHf} dB) ` : ''}-> ${wav}`);
    } else {
      const music = have('music') && opt.mix !== 'film' ? res.music : null, film = have('film') && opt.mix !== 'music' ? res.film : null;
      if (music && film) {
        wav = path.join(work, 'mix.wav');
        runFf(['-y', '-loglevel', 'error', '-i', music, '-i', film, '-filter_complex',
          `[0:a]aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${g}dB[m];[1:a]aformat=sample_fmts=fltp:channel_layouts=stereo,asplit=2[f1][f2];` +
          `[m][f1]sidechaincompress=threshold=0.08:ratio=3:attack=8:release=500:makeup=1[md];[md][f2]amix=inputs=2:normalize=0:duration=longest[mix]`,
          '-map', '[mix]', '-c:a', 'pcm_s16le', wav], 'music+film mix');
        log(`audio mix: music (${g} dB, ducked) + film bed -> ${wav}`);
      } else wav = music || film;
    }
  }  const args = ['-y', '-loglevel', 'error', '-f', 'h264', '-framerate', String(opt.fps), '-i', all];
  if (wav) {
    args.push('-i', wav);
    // two-pass loudnorm (--lufs integrated, default -14; -1.5 dBTP) measured on the score itself
    const LUFS = Number.isFinite(+opt.lufs) ? +opt.lufs : -14;
    let af = `loudnorm=I=${LUFS}:TP=-1.5:LRA=11`;
    try {
      const m = runFf(['-nostats', '-i', wav, '-af', `loudnorm=I=${LUFS}:TP=-1.5:LRA=11:print_format=json`, '-f', 'null', '-'], 'loudnorm pass 1');
      const j = JSON.parse(m.slice(m.lastIndexOf('{'), m.lastIndexOf('}') + 1));
      log(`score loudness: ${j.input_i} LUFS, TP ${j.input_tp} dBTP, LRA ${j.input_lra}`);
      af = `loudnorm=I=${LUFS}:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`;
    } catch (e) { log('loudnorm pass 1 failed, using single pass: ' + e.message); }
    args.push('-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-af', `${af},aresample=48000`);
  } else args.push('-map', '0:v:0', '-c:v', 'copy');
  // exact CFR timing: track timescale = fps*1000 -> every frame lasts exactly 1000 ticks (the raw-h264 demuxer yields N/fps timestamps)
  args.push('-t', secondsTotal.toFixed(4), '-video_track_timescale', String(opt.fps * 1000), '-movflags', '+faststart', '-metadata', 'title=ASCENDANT', outFile);
  runFf(args, 'final mux');
  const p = probe(outFile, ['-count_packets']);
  const v = p && p.streams.find((s) => s.codec_type === 'video'), a = p && p.streams.find((s) => s.codec_type === 'audio');
  log(`OUTPUT ${outFile}  ${(fs.statSync(outFile).size / 1048576).toFixed(1)} MB`);
  if (v) log(`  video: ${v.codec_name} ${v.profile} ${v.pix_fmt} ${v.width}x${v.height} ${v.avg_frame_rate} | packets ${v.nb_read_packets} (expected ${total}) | ${v.color_space}/${v.color_primaries}/${v.color_transfer}/${v.color_range} | dur ${p.format.duration}s | ${(p.format.bit_rate / 1e6).toFixed(1)} Mbps`);
  if (a) log(`  audio: ${a.codec_name} ${a.sample_rate} Hz ${a.channels}ch ${(a.bit_rate / 1000) | 0} kbps`);
  if (v && +v.nb_read_packets !== total) throw new Error(`frame count mismatch: ${v.nb_read_packets} vs ${total}`);
}

// ---------------------------------------------------------------- main
let code = 0;
process.on('SIGINT', () => { log('interrupted'); process.exit(3); });
try {
  log(`ffmpeg: ${FFMPEG}`); log(`browser: ${exe}`);
  let res = null, attempts = 0;
  if (opt.remux) { // re-mux audio of an existing render (no browser, no re-encode): same --work dir, different --out / --music
    const metas = fs.readdirSync(work).filter((n) => /^seg_\d+\.json$/.test(n)).sort();
    if (!metas.length) throw new Error('--remux: no finished segments in ' + work);
    segCount = metas.length; total = metas.reduce((a, n) => a + JSON.parse(fs.readFileSync(path.join(work, n), 'utf8')).frames, 0); secondsTotal = total / opt.fps;
    const ex = (n) => (fs.existsSync(path.join(work, n + '.wav')) ? path.join(work, n + '.wav') : null);
    res = { music: ex('music'), film: ex('film'), sfx: ex('sfx'), engine: ex('engine'), hmusic: ex('hmusic') };
    attempts = 99;
  }
  while (!opt.remux) {
    try { res = await runSession(); break; }
    catch (e) {
      log(`SESSION FAILED: ${e.message}`);
      if (++attempts > opt.restarts) throw e;
      log(`restarting browser (${attempts}/${opt.restarts}); finished segments are kept`); await sleep(1500);
    }
  }
  if (!opt.bench) {
    finalize(res);
    if (!opt.keep && !opt.preview) { /* segments are kept by default for resume/debug; --keep is a no-op reminder */ }
    if (stat.pageErrors.length) { log(`page reported ${stat.pageErrors.length} error(s); first: ${stat.pageErrors[0].split('\n')[0]}`); code = 2; }
  }
} catch (e) { console.error('capture failed:', e.message); code = 3; }
server.close();
process.exit(code);

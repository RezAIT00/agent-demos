#!/usr/bin/env node
// tools/render.mjs
// Captures grand.html?render=1 frame by frame and encodes the film. Run with --help.
//
// Pipeline: page.renderAt(n/fps) -> page.grabFrame() -> binary POST to a loopback server
// -> ffmpeg lossless chunk (resumable) -> concat -> lanczos downscale -> H.264/AAC mp4.

import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const FFPROBE = process.env.FFPROBE || 'ffprobe';
const SOFTWARE_GPU = /swiftshader|llvmpipe|softpipe|swrast|lavapipe|software|microsoft basic|no webgl/i;
const AUDIO_RATE = 48000;

const HELP = `Usage: node tools/render.mjs [options]

Full render (capture, audio, encode, verify):   node tools/render.mjs
Test a short range:                              node tools/render.mjs --from 0 --to 180
Check the frame arithmetic, no browser:          node tools/render.mjs --plan
GPU check and timing of 10 frames:               node tools/render.mjs --smoke 10
PNG of single frames from the page:              node tools/render.mjs --stills 0,60,2999
PNG of single frames from the finished video:    node tools/render.mjs --from-video grand.mp4 --stills 0,60

  --page FILE            html file (default grand.html)
  --out FILE             final mp4 (default grand.mp4; a partial range defaults into the job dir)
  --work DIR             job root (default scratch/capture/jobs)
  --job NAME             job dir name (default: hash of page, size, fps, query, codec)
  --from N --to N        frame range, to is exclusive (default 0..3000)
  --fps 60 --duration 50
  --chunk 60             frames per resumable chunk
  --workers 1            parallel browsers, one chunk each (keep 1 on the laptop)
  --size 1620x2025       expected internal canvas size
  --out-size 1080x1350
  --crf 16 --preset slow [--maxrate 60M]
  --intermediate x264rgb|ffv1
  --stage all|capture|audio|encode|verify
  --segments             also encode each finished chunk at the film settings (JOB/segments/*.ts, with sha256)
  --assemble DIR         join the segments and audio.wav in DIR into --out (video is copied) and verify it
  --samples N            sub-samples per frame (default: the page's own)
  --query "a=1&b=2"      extra page query (render=1, q=film, w and h are always set)
  --browser EXE          Chrome or Edge
  --chrome-config FILE   JSON {executablePath, args, env}; args replace the default GPU flags
  --chrome-arg FLAG      extra Chrome flag (repeatable)
  --require-gpu REGEX    WebGL renderer string must match (software GPUs are always refused)
  --retries 4            attempts per chunk before giving up
  --frame-timeout 900    seconds
  --ready-timeout 1200   seconds
  --audio-timeout 1800   seconds
  --stills-dir DIR       default scratch/capture/stills
  --stills-size WxH      downscale stills
  --headful --fresh (discard this job's chunks) --allow-silent --allow-black --no-lock
  --allow-errors         capture even if the page reports that a part of the scene failed
  --inject-crash N       test only: crash the page once at frame N
`;

// ---------------------------------------------------------------- options

function parseArgs(argv) {
  const o = {
    page: path.join(ROOT, 'grand.html'), out: null, work: path.join(ROOT, 'scratch', 'capture', 'jobs'), job: null,
    from: 0, to: null, fps: 60, duration: 50, chunk: 60, workers: 1,
    size: '1620x2025', outSize: '1080x1350', crf: 16, preset: 'slow', maxrate: null, intermediate: 'x264rgb',
    stage: 'all', query: '', samples: null, browser: null, chromeConfig: null, chromeArg: [], requireGpu: null,
    retries: 4, frameTimeout: 900, readyTimeout: 1200, audioTimeout: 1800,
    smoke: 0, stills: null, stillsDir: path.join(ROOT, 'scratch', 'capture', 'stills'), stillsSize: null,
    fromVideo: null, injectCrash: null, segments: false, assemble: null,
    plan: false, headful: false, fresh: false, allowSilent: false, allowBlack: false, allowErrors: false, noLock: false, help: false,
  };
  const flags = new Set(['plan', 'headful', 'fresh', 'allowSilent', 'allowBlack', 'allowErrors', 'noLock', 'help', 'segments']);
  const numbers = new Set(['from', 'to', 'fps', 'duration', 'chunk', 'workers', 'crf', 'retries',
    'frameTimeout', 'readyTimeout', 'audioTimeout', 'smoke', 'injectCrash', 'samples']);
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([a-z-]+)(?:=(.*))?$/s.exec(argv[i]);
    if (!m) throw new Error(`unknown argument ${argv[i]}`);
    const key = m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (!(key in o)) throw new Error(`unknown option --${m[1]}`);
    if (flags.has(key)) { o[key] = true; continue; }
    const v = m[2] !== undefined ? m[2] : argv[++i];
    if (v === undefined) throw new Error(`--${m[1]} needs a value`);
    if (key === 'chromeArg') o.chromeArg.push(v);
    else if (numbers.has(key)) {
      o[key] = Number(v);
      if (!Number.isFinite(o[key])) throw new Error(`--${m[1]} needs a number`);
    } else o[key] = v;
  }
  o.total = Math.round(o.fps * o.duration);
  if (o.to === null) o.to = o.total;
  if (!(o.from >= 0 && o.to > o.from && o.to <= o.total)) throw new Error(`bad frame range ${o.from}..${o.to}`);
  const dim = (s, name) => {
    const m = /^(\d+)x(\d+)$/.exec(s);
    if (!m) throw new Error(`${name} must be WxH`);
    return { w: +m[1], h: +m[2] };
  };
  o.size = dim(o.size, '--size');
  o.outSize = dim(o.outSize, '--out-size');
  if (o.stillsSize) o.stillsSize = dim(o.stillsSize, '--stills-size');
  if (o.crf > 16) throw new Error('the spec requires CRF 16 or lower');
  o.page = path.resolve(o.page);
  o.work = path.resolve(o.work);
  o.stillsDir = path.resolve(o.stillsDir);
  if (o.out) o.out = path.resolve(o.out);
  return o;
}

function planChunks(from, to, size) {
  const chunks = [];
  for (let a = from; a < to;) {
    const b = Math.min(to, (Math.floor(a / size) + 1) * size); // grid aligned, so test chunks are reusable
    chunks.push({ a, b });
    a = b;
  }
  return chunks;
}

const chunkName = (c) => `c${String(c.a).padStart(5, '0')}-${String(c.b).padStart(5, '0')}`;

function printPlan(o) {
  const chunks = planChunks(o.from, o.to, o.chunk);
  const frames = o.to - o.from;
  const sum = chunks.reduce((s, c) => s + c.b - c.a, 0);
  const contiguous = chunks.every((c, i) => c.a === (i ? chunks[i - 1].b : o.from));
  const full = o.from === 0 && o.to === o.total;
  const report = {
    frames, seconds: (frames / o.fps).toFixed(3), audioSamples: frames * AUDIO_RATE / o.fps,
    firstFrameT: o.from / o.fps, lastFrameT: (o.to - 1) / o.fps,
    chunks: chunks.length, firstChunk: chunkName(chunks[0]), lastChunk: chunkName(chunks.at(-1)),
    chunkFramesSum: sum, contiguous,
  };
  const checks = [sum === frames, contiguous, Number.isInteger(report.audioSamples)];
  if (full) checks.push(frames === 3000, report.seconds === '50.000', report.audioSamples === 2400000);
  report.ok = checks.every(Boolean);
  console.log(JSON.stringify(report, null, 2));
  return report.ok;
}

// ---------------------------------------------------------------- small helpers

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[${new Date().toISOString().slice(11, 19)}]`, ...a);
const exists = (p) => fs.existsSync(p);

function withTimeout(promise, seconds, label, ...others) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timeout after ${seconds}s: ${label}`)), seconds * 1000);
  });
  promise.catch(() => {});
  return Promise.race([promise, timeout, ...others]).finally(() => clearTimeout(timer));
}

function run(cmd, args, { capture = false } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const out = []; let err = '';
    p.stdout.on('data', (d) => { if (capture) out.push(d); });
    p.stderr.on('data', (d) => { err = (err + d).slice(-8000); });
    p.on('error', reject);
    p.on('close', (code) => code === 0
      ? resolve({ stdout: Buffer.concat(out), stderr: err })
      : reject(new Error(`${cmd} exit ${code}: ${err.trim()}`)));
  });
}

const liveFfmpeg = new Set();

function ffmpegPipe(args) {
  const p = spawn(FFMPEG, args, { stdio: ['pipe', 'ignore', 'pipe'] });
  liveFfmpeg.add(p);
  let err = '';
  p.stderr.on('data', (d) => { err = (err + d).slice(-4000); });
  p.stdin.on('error', () => {}); // a broken pipe shows up through the exit code
  const done = new Promise((resolve, reject) => {
    p.on('error', reject);
    p.on('close', (code) => {
      liveFfmpeg.delete(p);
      code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}: ${err.trim()}`));
    });
  });
  done.catch(() => {});
  return {
    write: (buf) => new Promise((resolve, reject) => {
      if (p.exitCode !== null) return reject(new Error(`ffmpeg exited early: ${err.trim()}`));
      p.stdin.write(buf, (e) => (e ? reject(new Error(`ffmpeg pipe: ${e.message} ${err.trim()}`)) : resolve()));
    }),
    end: () => { p.stdin.end(); return done; },
    kill: () => { p.kill('SIGKILL'); return done.catch(() => {}); },
  };
}

async function probeVideo(file, count = 'packets') {
  const r = await run(FFPROBE, ['-v', 'error', `-count_${count}`, '-select_streams', 'v:0',
    '-show_entries', `stream=nb_read_${count},width,height`, '-of', 'json', file], { capture: true });
  const s = JSON.parse(r.stdout.toString()).streams[0];
  return { frames: Number(s[`nb_read_${count}`]), w: s.width, h: s.height };
}

// ---------------------------------------------------------------- machine-wide browser lock
// On the laptop only one headless browser may run, so share the lock that tools/shot.mjs uses.

async function takeBrowserLock(o) {
  if (o.noLock || process.platform !== 'win32') return () => {};
  const shot = path.join(ROOT, 'tools', 'shot.mjs');
  if (!exists(shot)) { log('warning: tools/shot.mjs not found, running without the browser lock'); return () => {}; }
  const mod = await import(new URL('./shot.mjs', import.meta.url).href);
  if (typeof mod.acquireLock !== 'function') throw new Error('tools/shot.mjs exports no acquireLock()');
  return mod.acquireLock({ label: 'capture', log });
}

// ---------------------------------------------------------------- three.js from node_modules
// The page's only dependency is the pinned three.js on jsDelivr. When the same version is installed
// next to this tool, answer those requests from disk so a browser restart never depends on the CDN.

function localThree() {
  for (const base of [ROOT, path.dirname(ROOT)]) {
    const dir = path.join(base, 'node_modules', 'three');
    const pkg = path.join(dir, 'package.json');
    if (exists(pkg)) return { dir, prefix: `https://cdn.jsdelivr.net/npm/three@${JSON.parse(fs.readFileSync(pkg, 'utf8')).version}/` };
  }
  return null;
}

async function serveThree(page) {
  const three = localThree();
  if (!three) return;
  const cdp = await page.createCDPSession();
  cdp.on('Fetch.requestPaused', async ({ requestId, request }) => {
    try {
      const file = path.join(three.dir, request.url.slice(three.prefix.length).split('?')[0]);
      if (file.startsWith(three.dir) && exists(file)) {
        await cdp.send('Fetch.fulfillRequest', {
          requestId, responseCode: 200,
          responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }, { name: 'Access-Control-Allow-Origin', value: '*' }],
          body: fs.readFileSync(file).toString('base64'),
        });
      } else await cdp.send('Fetch.continueRequest', { requestId });
    } catch { /* page closed */ }
  });
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: `${three.prefix}*` }] });
}

// ---------------------------------------------------------------- loopback server

async function readBody(req) {
  const len = Number(req.headers['content-length']);
  if (Number.isFinite(len) && len >= 0) {
    const buf = Buffer.allocUnsafe(len);
    let off = 0;
    for await (const c of req) { c.copy(buf, off); off += c.length; }
    if (off !== len) throw new Error(`short body ${off}/${len}`);
    return buf;
  }
  const parts = [];
  for await (const c of req) parts.push(c);
  return Buffer.concat(parts);
}

async function startServer(pagePath) {
  const page = { path: pagePath }; // a job swaps in its own snapshot, so edits cannot change a film mid-render
  const token = crypto.randomBytes(9).toString('hex');
  const sinks = new Map();
  const server = createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (req.method === 'GET' && u.pathname === '/grand.html') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        fs.createReadStream(page.path).pipe(res);
        return;
      }
      if (req.method === 'POST' && u.searchParams.get('k') === token) {
        const body = await readBody(req);
        const sink = sinks.get(u.searchParams.get('w'));
        if (!sink) throw new Error('no sink for this worker');
        await sink(u.searchParams, body);
        res.end('ok');
        return;
      }
      res.writeHead(u.pathname === '/favicon.ico' ? 204 : 404);
      res.end();
    } catch (e) {
      res.writeHead(500);
      res.end(String(e && e.message || e));
    }
  });
  server.requestTimeout = 0;
  for (let attempt = 0; ; attempt++) {
    const port = 40000 + crypto.randomInt(10000);
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', () => { server.off('error', reject); resolve(); });
      });
      return {
        page,
        origin: `http://127.0.0.1:${port}`,
        postUrl: (worker, route) => `http://127.0.0.1:${port}/${route}?k=${token}&w=${worker}`,
        sinks,
        close: () => { server.closeAllConnections(); server.close(); },
      };
    } catch (e) {
      if (attempt > 20) throw e;
    }
  }
}

// ---------------------------------------------------------------- code that runs inside the page

function pageHelpers() {
  const get = HTMLCanvasElement.prototype.getContext;
  window.__rawGetContext = get;
  window.__pngCount = 0;
  window.__glContexts = [];
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const c = get.call(this, type, attrs);
    if (c && String(type).startsWith('webgl') && !window.__glContexts.includes(c)) window.__glContexts.push(c);
    return c;
  };

  const isPng = (b) => b.byteLength > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;

  async function normalize(f, w, h) {
    if (typeof f === 'string' && f.startsWith('data:')) f = await (await fetch(f)).blob();
    if (f instanceof Blob) {
      const head = new Uint8Array(await f.slice(0, 9).arrayBuffer());
      if (isPng(head)) {
        if (window.gc && ++window.__pngCount % 16 === 0) window.gc(); // release the page's PNG Blobs
        return { body: new Uint8Array(await f.arrayBuffer()), fmt: 'png', w, h, flip: 0 };
      }
      f = await f.arrayBuffer();
    }
    let flip = 0;
    if (typeof ImageData !== 'undefined' && f instanceof ImageData) { w = f.width; h = f.height; f = f.data; }
    else if (f && !ArrayBuffer.isView(f) && !(f instanceof ArrayBuffer) && f.data) {
      w = f.width; h = f.height; flip = f.flipY || f.bottomUp ? 1 : 0; f = f.data;
    }
    if (f instanceof ArrayBuffer) f = new Uint8Array(f);
    if (!ArrayBuffer.isView(f)) throw new Error('grabFrame returned an unsupported value');
    const bytes = new Uint8Array(f.buffer, f.byteOffset, f.byteLength);
    if (isPng(bytes)) return { body: bytes, fmt: 'png', w, h, flip: 0 };
    if (bytes.byteLength !== w * h * 4) throw new Error(`grabFrame: ${bytes.byteLength} bytes, expected ${w}x${h} RGBA`);
    return { body: bytes, fmt: 'rgba', w, h, flip };
  }

  window.__capture = async ({ n, t, url, w, h }) => {
    const t0 = performance.now();
    await window.renderAt(t);
    const t1 = performance.now();
    const f = await window.grabFrame();
    if (window.__glContexts.some((g) => g.isContextLost())) throw new Error('WebGL context lost');
    const x = await normalize(f, w, h);
    const t2 = performance.now();
    // one frame in flight: render the next one while this one uploads
    if (window.__prevSend) await window.__prevSend;
    // Send the bytes, not a new Blob: 13 MB Blobs pile up until GC and Chrome fails with
    // ERR_BLOB_OUT_OF_MEMORY. fetch copies a typed array at call time, so the page may reuse its buffer.
    const send = fetch(`${url}&n=${n}&fmt=${x.fmt}&width=${x.w}&height=${x.h}&flip=${x.flip}`, { method: 'POST', body: x.body })
      .then(async (r) => { if (!r.ok) throw new Error(`frame server: ${await r.text()}`); });
    send.catch(() => {});
    window.__prevSend = send;
    return { renderMs: t1 - t0, grabMs: t2 - t1 };
  };

  window.__flush = async () => { const p = window.__prevSend; window.__prevSend = null; if (p) await p; };

  window.__audio = async (url) => {
    if (typeof window.renderAudio !== 'function') return { missing: true };
    let a = await window.renderAudio();
    let body;
    const riff = (v) => {
      const b = v instanceof ArrayBuffer ? new Uint8Array(v, 0, Math.min(4, v.byteLength)) : v;
      return b instanceof Uint8Array && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46;
    };
    if (a instanceof Blob) a = await a.arrayBuffer();
    if (riff(a)) body = a;
    else {
      let L, R, rate = 48000;
      if (Array.isArray(a)) [L, R] = a;
      else if (a instanceof Float32Array) { // interleaved stereo
        L = new Float32Array(a.length / 2); R = new Float32Array(a.length / 2);
        for (let i = 0; i < L.length; i++) { L[i] = a[2 * i]; R[i] = a[2 * i + 1]; }
      } else if (a && a.getChannelData) { L = a.getChannelData(0); R = a.getChannelData(1); rate = a.sampleRate; }
      else if (a && a.channels) { [L, R] = a.channels; rate = a.sampleRate || rate; }
      else if (a && a.left) { L = a.left; R = a.right; rate = a.sampleRate || rate; }
      if (!L || !R || L.length !== R.length) throw new Error('renderAudio returned an unsupported value');
      const n = L.length;
      const head = new ArrayBuffer(44), dv = new DataView(head);
      const tag = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
      tag(0, 'RIFF'); dv.setUint32(4, 36 + n * 8, true); tag(8, 'WAVE'); tag(12, 'fmt ');
      dv.setUint32(16, 16, true); dv.setUint16(20, 3, true); dv.setUint16(22, 2, true);
      dv.setUint32(24, rate, true); dv.setUint32(28, rate * 8, true); dv.setUint16(32, 8, true);
      dv.setUint16(34, 32, true); tag(36, 'data'); dv.setUint32(40, n * 8, true);
      const inter = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { inter[2 * i] = L[i]; inter[2 * i + 1] = R[i]; }
      body = new Blob([head, inter]);
    }
    const r = await fetch(url, { method: 'POST', body });
    if (!r.ok) throw new Error(`audio server: ${await r.text()}`);
    return { ok: true };
  };
}

function gpuStrings() {
  const read = (gl) => {
    if (!gl) return 'NO WEBGL2';
    const e = gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  };
  const c = document.createElement('canvas');
  const probe = window.__rawGetContext.call(c, 'webgl2');
  return [read(probe), ...window.__glContexts.map(read)];
}

// ---------------------------------------------------------------- browser worker

function findChrome() {
  const list = process.platform === 'win32'
    ? ['C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Microsoft/Edge/Application/msedge.exe']
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const found = [process.env.CHROME_PATH, ...list].find((p) => p && exists(p));
  if (!found) throw new Error('no Chrome found; pass --browser or --chrome-config');
  return found;
}

function chromeSettings(o) {
  const cfg = o.chromeConfig ? JSON.parse(fs.readFileSync(o.chromeConfig, 'utf8')) : {};
  const gpu = cfg.args || (process.platform === 'win32'
    ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu']
    : ['--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface',
      '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox']);
  const args = [...gpu,
    '--disable-gpu-watchdog', '--disable-hang-monitor', '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
    '--force-color-profile=srgb', '--no-first-run', '--no-default-browser-check',
    '--autoplay-policy=no-user-gesture-required', '--js-flags=--max-old-space-size=8192,--expose-gc',
    ...o.chromeArg];
  return { executablePath: o.browser || cfg.executablePath || findChrome(), args, env: { ...process.env, ...(cfg.env || {}) } };
}

class Worker {
  constructor(id, o, server) {
    this.id = String(id);
    this.o = o;
    this.server = server;
    this.browser = null;
    this.page = null;
    this.renderer = null;
    this.errors = [];
  }

  guard(promise, seconds, label) {
    return withTimeout(promise, seconds, label, this.fatal);
  }

  async open() {
    const { o } = this;
    const puppeteer = (await import('puppeteer-core')).default;
    const s = chromeSettings(o);
    this.errors = [];
    this.browser = await puppeteer.launch({
      executablePath: s.executablePath, args: s.args, env: s.env, headless: !o.headful,
      pipe: true, // Chrome exits if this process dies
      networkEnabled: false, // CDP network tracing copies every frame upload and is 5x slower
      protocolTimeout: Math.max(o.frameTimeout, o.readyTimeout, o.audioTimeout) * 1000 + 60000,
      handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false,
    });
    this.fatal = new Promise((_, reject) => {
      this.browser.on('disconnected', () => reject(new Error('browser disconnected')));
      this.fail = reject;
    });
    this.fatal.catch(() => {});
    this.page = await this.browser.newPage();
    await this.page.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 1 });
    this.page.on('error', (e) => this.fail(new Error(`page crashed: ${e.message}`)));
    this.page.on('pageerror', (e) => { this.errors.push(e.message); log(`w${this.id} page error: ${e.message}`); });
    this.page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn') log(`w${this.id} console: ${m.text().slice(0, 400)}`); });
    await this.page.evaluateOnNewDocument(pageHelpers);
    await serveThree(this.page);

    const t0 = Date.now();
    const query = new URLSearchParams({ render: '1', q: 'film', w: String(o.size.w), h: String(o.size.h) });
    if (o.samples) query.set('samples', String(o.samples));
    for (const [k, v] of new URLSearchParams(o.query)) query.set(k, v);
    await this.guard(this.page.goto(`${this.server.origin}/grand.html?${query}`, { waitUntil: 'load', timeout: 0 }), o.readyTimeout, 'page load');
    let defined = false;
    while (!defined) {
      defined = await this.guard(this.page.evaluate(() => !!window.ready && typeof window.renderAt === 'function' && typeof window.grabFrame === 'function'), o.readyTimeout, 'contract check');
      if (!defined) {
        const waited = (Date.now() - t0) / 1000;
        if (waited > o.readyTimeout || (this.errors.length && waited > 20)) {
          throw new Error(`page never defined ready/renderAt/grabFrame: ${this.errors.join(' | ') || 'no page error'}`);
        }
        await sleep(500);
      }
    }
    await this.guard(this.page.evaluate(async () => { await window.ready; }), o.readyTimeout, 'window.ready');
    this.readySeconds = (Date.now() - t0) / 1000;

    const renderers = await this.guard(this.page.evaluate(gpuStrings), 60, 'renderer string');
    for (const r of renderers) {
      if (SOFTWARE_GPU.test(r)) throw new FatalError(`software renderer, refusing to capture: ${r}`);
      if (o.requireGpu && !new RegExp(o.requireGpu, 'i').test(r)) throw new FatalError(`renderer "${r}" does not match --require-gpu ${o.requireGpu}`);
    }
    this.renderer = renderers[0];
    await this.checkScene();
    log(`w${this.id} ready in ${this.readySeconds.toFixed(1)}s on ${this.renderer}`);
  }

  // The harness keeps going when part of the scene fails to build or update; a film must not.
  async checkScene() {
    const errors = await this.guard(this.page.evaluate(() => (window.__grand?.harness?.errors ?? []).map(String)), 60, 'scene errors');
    if (errors.length && !this.o.allowErrors) throw new FatalError(`the page reports scene errors (--allow-errors to ignore): ${errors.join(' | ').slice(0, 1500)}`);
  }

  async capture(n) {
    const { o } = this;
    return this.guard(this.page.evaluate((a) => window.__capture(a), {
      n, t: n / o.fps, url: this.server.postUrl(this.id, 'frame'), w: o.size.w, h: o.size.h,
    }), o.frameTimeout, `frame ${n}`);
  }

  flush() {
    return this.guard(this.page.evaluate(() => window.__flush()), 300, 'frame upload');
  }

  async crash() {
    const session = await this.page.createCDPSession();
    session.send('Page.crash').catch(() => {});
  }

  async close() {
    const b = this.browser;
    this.browser = this.page = null;
    if (!b) return;
    const proc = b.process();
    try {
      await withTimeout(b.close(), 20, 'browser close');
    } catch {
      if (proc && proc.pid) {
        if (process.platform === 'win32') spawnSync('taskkill', ['/T', '/F', '/PID', String(proc.pid)]);
        else proc.kill('SIGKILL');
      }
    }
  }
}

class FatalError extends Error {} // retrying cannot fix these (exit code 2)

// ---------------------------------------------------------------- frame sinks

// Coarse brightness of a raw RGBA frame, to catch silent black frames.
function frameStats(buf) {
  let sum = 0, max = 0, n = 0;
  for (let i = 0; i + 2 < buf.length; i += 4 * 997) {
    const r = buf[i], g = buf[i + 1], b = buf[i + 2];
    sum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    max = Math.max(max, r, g, b);
    n++;
  }
  return { mean: sum / n / 255, max };
}

function frameMeta(params, o) {
  const meta = {
    n: +params.get('n'), fmt: params.get('fmt'), w: +params.get('width'), h: +params.get('height'),
    flip: params.get('flip') === '1',
  };
  if (meta.w !== o.size.w || meta.h !== o.size.h) throw new Error(`frame is ${meta.w}x${meta.h}, expected ${o.size.w}x${o.size.h} (--size)`);
  return meta;
}

function inputArgs(meta, fps) {
  return meta.fmt === 'png'
    ? ['-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', 'pipe:0']
    : ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${meta.w}x${meta.h}`, '-r', String(fps), '-i', 'pipe:0'];
}

const INTERMEDIATE = {
  x264rgb: ['-c:v', 'libx264rgb', '-preset', 'ultrafast', '-qp', '0', '-pix_fmt', 'rgb24'],
  ffv1: ['-c:v', 'ffv1', '-level', '3', '-g', '1', '-slices', '24', '-slicecrc', '1', '-pix_fmt', 'gbrp'],
};

class ChunkSink {
  constructor(o, chunk, partPath) {
    Object.assign(this, { o, chunk, partPath, next: chunk.a, ff: null, fmt: null, luma: [] });
  }

  async frame(params, buf) {
    const meta = frameMeta(params, this.o);
    if (meta.n !== this.next) throw new Error(`frame ${meta.n} arrived, expected ${this.next}`);
    if (!this.ff) {
      this.fmt = meta.fmt;
      this.ff = ffmpegPipe(['-hide_banner', '-loglevel', 'error', '-y', ...inputArgs(meta, this.o.fps),
        ...(meta.flip ? ['-vf', 'vflip'] : []), ...INTERMEDIATE[this.o.intermediate], this.partPath]);
    }
    if (meta.fmt !== this.fmt) throw new Error('frame format changed inside a chunk');
    if (meta.fmt === 'rgba') {
      const s = frameStats(buf);
      if (s.max < 10 && !this.o.allowBlack) throw new Error(`frame ${meta.n} is black`);
      this.luma.push(+s.mean.toFixed(4));
    }
    await this.ff.write(buf);
    this.next++;
  }

  async finish() {
    if (this.next !== this.chunk.b) throw new Error(`chunk got ${this.next - this.chunk.a} of ${this.chunk.b - this.chunk.a} frames`);
    await this.ff.end();
  }

  async abort() {
    if (this.ff) await this.ff.kill();
    await fsp.rm(this.partPath, { force: true });
  }
}

// Collects single frames in memory (stills and smoke test).
function memorySink(o, store) {
  return async (params, buf) => {
    const meta = frameMeta(params, o);
    store.set(meta.n, { ...meta, buf, stats: meta.fmt === 'rgba' ? frameStats(buf) : null });
  };
}

async function writePng(frame, file, size) {
  const vf = [frame.flip ? 'vflip' : null, size ? `scale=${size.w}:${size.h}:flags=lanczos+accurate_rnd+full_chroma_int` : null, 'format=rgb24'].filter(Boolean).join(',');
  const ff = ffmpegPipe(['-hide_banner', '-loglevel', 'error', '-y', ...inputArgs(frame, 60), '-vf', vf, '-frames:v', '1', '-update', '1', file]);
  await ff.write(frame.buf);
  await ff.end();
}

// ---------------------------------------------------------------- job

async function jobDir(o) {
  let name = o.job;
  if (!name) {
    const h = crypto.createHash('sha256');
    h.update(await fsp.readFile(o.page));
    h.update(JSON.stringify([o.size, o.fps, o.query, o.samples, o.intermediate]));
    name = h.digest('hex').slice(0, 12);
  }
  const dir = path.join(o.work, name);
  if (o.fresh) await fsp.rm(dir, { recursive: true, force: true });
  await fsp.mkdir(path.join(dir, 'chunks'), { recursive: true });
  const snapshot = path.join(dir, 'page.html');
  if (browserStages(o)) {
    if (!exists(snapshot)) await fsp.copyFile(o.page, snapshot);
    else if (exists(o.page) && !(await fsp.readFile(snapshot)).equals(await fsp.readFile(o.page))) {
      throw new Error(`job ${name} was started from a different page; use --fresh or another --job`);
    }
  }
  return dir;
}

const browserStages = (o) => ['all', 'capture', 'audio'].includes(o.stage);

// Only one capture may write into a job at a time.
function claimJob(dir) {
  const file = path.join(dir, 'render.pid');
  if (exists(file)) {
    const pid = Number(fs.readFileSync(file, 'utf8'));
    let alive = false;
    try { process.kill(pid, 0); alive = pid !== process.pid; } catch { /* stale */ }
    if (alive) throw new Error(`job is already being rendered by pid ${pid} (${file})`);
  }
  fs.writeFileSync(file, String(process.pid));
  return () => fs.rmSync(file, { force: true });
}

async function chunkIsDone(o, dir, chunk) {
  const file = path.join(dir, 'chunks', `${chunkName(chunk)}.mkv`);
  if (!exists(file)) return false;
  try {
    const p = await probeVideo(file);
    return p.frames === chunk.b - chunk.a && p.w === o.size.w && p.h === o.size.h;
  } catch { return false; }
}

async function capture(o, server, dir, workers) {
  const all = planChunks(o.from, o.to, o.chunk);
  const queue = [];
  let segments = Promise.resolve(), segmentError = null;
  const segment = (c) => {
    if (!o.segments) return;
    segments = segments.then(() => makeSegment(o, dir, c)).catch((e) => { segmentError ||= e; log(`segment ${chunkName(c)} failed: ${e.message}`); });
  };
  for (const c of all) if (!(await chunkIsDone(o, dir, c))) queue.push(c); else segment(c);
  const total = queue.reduce((s, c) => s + c.b - c.a, 0);
  log(`${all.length} chunks, ${all.length - queue.length} already done, ${total} frames to capture`);
  const started = Date.now();
  let framesDone = 0, aborted = null, injected = false;

  async function captureChunk(w, chunk) {
    const name = chunkName(chunk);
    const part = path.join(dir, 'chunks', `${name}.part.mkv`);
    const sink = new ChunkSink(o, chunk, part);
    server.sinks.set(w.id, (p, b) => sink.frame(p, b));
    const ms = { render: 0, grab: 0 };
    const t0 = Date.now();
    try {
      for (let n = chunk.a; n < chunk.b; n++) {
        if (o.injectCrash === n && !injected) { injected = true; log(`injecting a page crash at frame ${n}`); await w.crash(); }
        const r = await w.capture(n);
        ms.render += r.renderMs; ms.grab += r.grabMs;
      }
      await w.flush();
      await w.checkScene();
      await sink.finish();
      const p = await probeVideo(part);
      if (p.frames !== chunk.b - chunk.a) throw new Error(`${name} holds ${p.frames} frames`);
    } catch (e) {
      await sink.abort();
      throw e;
    } finally {
      server.sinks.delete(w.id);
    }
    await fsp.rename(part, path.join(dir, 'chunks', `${name}.mkv`));
    segment(chunk);
    const count = chunk.b - chunk.a;
    const seconds = (Date.now() - t0) / 1000;
    await fsp.writeFile(path.join(dir, 'chunks', `${name}.json`), JSON.stringify({
      from: chunk.a, to: chunk.b, renderer: w.renderer, seconds,
      renderMsPerFrame: ms.render / count, grabMsPerFrame: ms.grab / count, meanLuma: sink.luma,
    }));
    framesDone += count;
    const perFrame = (Date.now() - started) / 1000 / framesDone;
    const eta = (total - framesDone) * perFrame;
    log(`${name} done in ${seconds.toFixed(0)}s (${framesDone}/${total} frames, ${perFrame.toFixed(2)} s/frame, ETA ${(eta / 60).toFixed(0)} min)`);
    await fsp.writeFile(path.join(dir, 'progress.json'), JSON.stringify({ framesDone, total, perFrame, etaSeconds: eta, renderer: w.renderer, updated: new Date().toISOString() }));
  }

  await Promise.all(workers.map(async (w) => {
    let chunk;
    while (!aborted && (chunk = queue.shift())) {
      for (let attempt = 1; ; attempt++) {
        try {
          if (!w.page) await w.open();
          await captureChunk(w, chunk);
          break;
        } catch (e) {
          log(`w${w.id} ${chunkName(chunk)} attempt ${attempt} failed: ${e.message}`);
          await w.close();
          if (e instanceof FatalError || attempt >= o.retries || aborted) { aborted = aborted || e; return; }
          await sleep(3000 * attempt);
        }
      }
    }
  }));
  await segments;
  if (aborted) throw aborted;
  if (segmentError) throw segmentError;
}

// ---------------------------------------------------------------- audio

function readWav(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const head = Buffer.alloc(12);
    fs.readSync(fd, head, 0, 12, 0);
    if (head.toString('ascii', 0, 4) !== 'RIFF' || head.toString('ascii', 8, 12) !== 'WAVE') throw new Error('not a WAV file');
    let off = 12, fmt = null;
    while (off + 8 <= size) {
      const h = Buffer.alloc(8);
      fs.readSync(fd, h, 0, 8, off);
      const id = h.toString('ascii', 0, 4), len = h.readUInt32LE(4);
      if (id === 'fmt ') {
        const b = Buffer.alloc(len);
        fs.readSync(fd, b, 0, len, off + 8);
        let format = b.readUInt16LE(0);
        if (format === 0xfffe && len >= 26) format = b.readUInt16LE(24);
        fmt = { format, channels: b.readUInt16LE(2), rate: b.readUInt32LE(4), bits: b.readUInt16LE(14) };
      } else if (id === 'data') {
        if (!fmt) throw new Error('WAV data before fmt');
        const bytes = Math.min(len, size - off - 8);
        const data = Buffer.alloc(bytes);
        fs.readSync(fd, data, 0, bytes, off + 8);
        let peak = 0;
        if (fmt.format === 3 && fmt.bits === 32) for (let i = 0; i + 4 <= bytes; i += 4) peak = Math.max(peak, Math.abs(data.readFloatLE(i)));
        else if (fmt.bits === 16) for (let i = 0; i + 2 <= bytes; i += 2) peak = Math.max(peak, Math.abs(data.readInt16LE(i)) / 32768);
        else if (fmt.bits === 24) for (let i = 0; i + 3 <= bytes; i += 3) peak = Math.max(peak, Math.abs(data.readIntLE(i, 3)) / 8388608);
        else peak = NaN;
        return { ...fmt, samples: bytes / (fmt.channels * fmt.bits / 8), peak };
      }
      off += 8 + len + (len & 1);
    }
    throw new Error('WAV has no data chunk');
  } finally { fs.closeSync(fd); }
}

async function renderAudio(o, server, dir, worker) {
  const file = path.join(dir, 'audio.wav');
  if (exists(file)) { log('audio.wav already rendered'); return; }
  const part = `${file}.part`;
  for (let attempt = 1; ; attempt++) {
    try {
      if (!worker.page) await worker.open();
      server.sinks.set(worker.id, async (_, buf) => { await fsp.writeFile(part, buf); });
      const t0 = Date.now();
      const r = await worker.guard(worker.page.evaluate((u) => window.__audio(u), server.postUrl(worker.id, 'audio')), o.audioTimeout, 'renderAudio');
      if (r.missing) {
        if (!o.allowSilent) throw new FatalError('the page has no window.renderAudio (use --allow-silent for a picture-only test)');
        await run(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `anullsrc=r=${AUDIO_RATE}:cl=stereo`, '-t', String(o.duration), '-c:a', 'pcm_f32le', '-f', 'wav', part]);
      }
      const w = readWav(part);
      if (w.rate !== AUDIO_RATE || w.channels !== 2) throw new FatalError(`audio is ${w.rate} Hz ${w.channels} ch, expected 48000 Hz stereo`);
      if (!o.allowSilent && !(w.peak > 0)) throw new FatalError('audio is silent');
      const want = o.duration * AUDIO_RATE;
      if (w.samples !== want) log(`warning: audio has ${w.samples} samples, the film needs ${want} (it will be trimmed or padded)`);
      if (w.peak > 1) log(`warning: audio peaks at ${w.peak.toFixed(3)}, above full scale`);
      await fsp.rename(part, file);
      log(`audio rendered in ${((Date.now() - t0) / 1000).toFixed(1)}s: ${w.samples} samples, peak ${w.peak.toFixed(3)}`);
      return;
    } catch (e) {
      log(`audio attempt ${attempt} failed: ${e.message}`);
      await worker.close();
      if (e instanceof FatalError || attempt >= o.retries) throw e;
      await sleep(3000 * attempt);
    } finally {
      server.sinks.delete(worker.id);
    }
  }
}

// ---------------------------------------------------------------- encode and verify

// The canvas is display-referred sRGB; it is converted with the BT.709 matrix to limited range.
const videoFilter = (o) => [`setpts=N/(${o.fps}*TB)`,
  `scale=${o.outSize.w}:${o.outSize.h}:flags=lanczos+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv`,
  'format=yuv420p',
  'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709'].join(',');

const videoArgs = (o) => ['-c:v', 'libx264', '-profile:v', 'high', '-preset', o.preset, '-crf', String(o.crf), '-g', String(o.fps * 2),
  ...(o.maxrate ? ['-maxrate', o.maxrate, '-bufsize', o.maxrate] : []),
  '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
  '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709:fullrange=off'];

function audioArgs(o) {
  const a0 = Math.round(o.from * AUDIO_RATE / o.fps), a1 = Math.round(o.to * AUDIO_RATE / o.fps);
  return ['-af', `atrim=start_sample=${a0}:end_sample=${a1},asetpts=N/SR/TB,apad=whole_len=${a1 - a0}`,
    '-c:a', 'aac', '-profile:a', 'aac_low', '-b:a', '320k', '-ar', String(AUDIO_RATE), '-ac', '2'];
}

const sha256File = async (file) => crypto.createHash('sha256').update(await fsp.readFile(file)).digest('hex');
const seal = async (file) => fsp.writeFile(`${file}.sha256`, `${await sha256File(file)}\n`); // written last: it marks the file finished

// One chunk at the film settings, small enough to copy off a rented machine as the render goes.
// MPEG-TS keeps the timestamps, so the segments join without re-encoding.
async function makeSegment(o, dir, chunk) {
  const folder = path.join(dir, 'segments');
  await fsp.mkdir(folder, { recursive: true });
  const name = chunkName(chunk);
  const file = path.join(folder, `${name}.ts`);
  if (exists(file) && exists(`${file}.sha256`)) return;
  const part = path.join(folder, `${name}.part.ts`);
  const frames = chunk.b - chunk.a;
  await run(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-i', path.join(dir, 'chunks', `${name}.mkv`),
    '-vf', videoFilter(o), '-r', String(o.fps), '-frames:v', String(frames), ...videoArgs(o), '-an',
    '-muxdelay', '0', '-muxpreload', '0', part]);
  const got = (await probeVideo(part)).frames;
  if (got !== frames) throw new Error(`segment ${name} holds ${got} of ${frames} frames`);
  await fsp.rename(part, file);
  await seal(file);
}

async function assemble(o, outFile) {
  const folder = path.resolve(o.assemble);
  const files = [...planChunks(o.from, o.to, o.chunk).map((c) => path.join(folder, `${chunkName(c)}.ts`)), path.join(folder, 'audio.wav')];
  for (const file of files) {
    if (!exists(file) || !exists(`${file}.sha256`)) throw new Error(`missing ${file} or its sha256`);
    const want = (await fsp.readFile(`${file}.sha256`, 'utf8')).trim().split(/\s+/)[0];
    if (await sha256File(file) !== want) throw new Error(`bad checksum: ${file}`);
  }
  const audio = files.pop();
  const list = path.join(folder, `list_${o.from}_${o.to}.txt`);
  await fsp.writeFile(list, files.map((f) => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'\n`).join(''));
  await fsp.mkdir(path.dirname(outFile), { recursive: true });
  const part = outFile.replace(/\.mp4$/i, '') + '.part.mp4';
  await run(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', audio,
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', ...audioArgs(o), '-movflags', '+faststart', part]);
  await fsp.rename(part, outFile);
  const report = await verify(o, outFile);
  await fsp.writeFile(path.join(folder, 'verify.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) throw new FatalError(`verification failed: ${report.failed.join(', ')}`);
}

async function encode(o, dir, outFile) {
  const chunks = planChunks(o.from, o.to, o.chunk);
  for (const c of chunks) if (!(await chunkIsDone(o, dir, c))) throw new Error(`chunk ${chunkName(c)} is missing; run the capture stage`);
  const audio = path.join(dir, 'audio.wav');
  if (!exists(audio)) throw new Error('audio.wav is missing; run the audio stage');
  const list = path.join(dir, `list_${o.from}_${o.to}.txt`);
  await fsp.writeFile(list, chunks.map((c) => `file '${path.join(dir, 'chunks', `${chunkName(c)}.mkv`).replace(/\\/g, '/').replace(/'/g, "'\\''")}'\n`).join(''));

  const frames = o.to - o.from;
  await fsp.mkdir(path.dirname(outFile), { recursive: true });
  const part = outFile.replace(/\.mp4$/i, '') + '.part.mp4';
  const t0 = Date.now();
  log(`encoding ${frames} frames to ${outFile}`);
  await run(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'concat', '-safe', '0', '-i', list, '-i', audio,
    '-map', '0:v:0', '-map', '1:a:0', '-vf', videoFilter(o), '-r', String(o.fps), '-frames:v', String(frames),
    ...videoArgs(o), ...audioArgs(o), '-movflags', '+faststart', part]);
  await fsp.rename(part, outFile);
  log(`encoded in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}

function topLevelBoxes(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size, names = [], h = Buffer.alloc(16);
    for (let off = 0; off + 8 <= size;) {
      fs.readSync(fd, h, 0, 16, off);
      let len = h.readUInt32BE(0);
      if (len === 1) len = Number(h.readBigUInt64BE(8));
      if (len === 0) len = size - off;
      names.push(h.toString('ascii', 4, 8));
      if (len < 8) break;
      off += len;
    }
    return names;
  } finally { fs.closeSync(fd); }
}

async function verify(o, file) {
  const frames = o.to - o.from, seconds = frames / o.fps;
  const info = JSON.parse((await run(FFPROBE, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { capture: true })).stdout.toString());
  const v = info.streams.find((s) => s.codec_type === 'video');
  const a = info.streams.find((s) => s.codec_type === 'audio');
  const decoded = await probeVideo(file, 'frames');
  // decoded sample count, with the edit list applied (as a player would)
  const pcm = (await run(FFMPEG, ['-v', 'error', '-i', file, '-map', '0:a:0', '-f', 'f32le', '-c:a', 'pcm_f32le', '-'], { capture: true })).stdout;
  const boxes = topLevelBoxes(file);
  const near = (x, y, tol = 0.0005) => Math.abs(Number(x) - y) <= tol;
  const checks = {
    videoCodec: [v.codec_name, v.codec_name === 'h264'],
    profile: [v.profile, v.profile === 'High'],
    pixFmt: [v.pix_fmt, v.pix_fmt === 'yuv420p'],
    width: [v.width, v.width === o.outSize.w],
    height: [v.height, v.height === o.outSize.h],
    colorSpace: [v.color_space, v.color_space === 'bt709'],
    colorTransfer: [v.color_transfer, v.color_transfer === 'bt709'],
    colorPrimaries: [v.color_primaries, v.color_primaries === 'bt709'],
    colorRange: [v.color_range, v.color_range === 'tv'],
    frameRate: [v.r_frame_rate, v.r_frame_rate === `${o.fps}/1` && v.avg_frame_rate === `${o.fps}/1`],
    containerFrames: [Number(v.nb_frames), Number(v.nb_frames) === frames],
    decodedFrames: [decoded.frames, decoded.frames === frames],
    videoSeconds: [v.duration, near(v.duration, seconds)],
    formatSeconds: [info.format.duration, near(info.format.duration, seconds)],
    audioCodec: [`${a.codec_name} ${a.profile}`, a.codec_name === 'aac' && a.profile === 'LC'],
    sampleRate: [a.sample_rate, Number(a.sample_rate) === AUDIO_RATE],
    channels: [a.channels, a.channels === 2],
    audioSeconds: [a.duration, near(a.duration, seconds)],
    // AAC frames hold 1024 samples, so a decoder may return up to one frame of trailing padding
    decodedSamples: [pcm.length / 8, pcm.length / 8 >= seconds * AUDIO_RATE && pcm.length / 8 < seconds * AUDIO_RATE + 1024],
    faststart: [boxes.join(' '), boxes.indexOf('moov') >= 0 && boxes.indexOf('moov') < boxes.indexOf('mdat')],
  };
  const failed = Object.entries(checks).filter(([, [, ok]]) => !ok).map(([k]) => k);
  const report = {
    file, ok: failed.length === 0, failed, sizeBytes: Number(info.format.size),
    audioBitRate: Number(a.bit_rate), videoBitRate: Number(v.bit_rate),
    values: Object.fromEntries(Object.entries(checks).map(([k, [val]]) => [k, val])),
  };
  return report;
}

// ---------------------------------------------------------------- modes

async function smoke(o, server, workers) {
  const spread = [0, 120, 300, 720, 1080, 1560, 1980, 2280, 2520, 2999, 60, 480, 900, 1320, 1800, 2160];
  const frames = Array.from({ length: o.smoke }, (_, i) => Math.min(o.total - 1, spread[i % spread.length]));
  for (const w of workers) await w.open();
  const stores = workers.map(() => new Map());
  workers.forEach((w, i) => server.sinks.set(w.id, memorySink(o, stores[i])));

  const timeOne = async (w, n) => {
    const t0 = performance.now();
    const r = await w.capture(n);
    await w.flush();
    return { n, totalMs: performance.now() - t0, renderMs: r.renderMs, grabMs: r.grabMs };
  };
  const warm = await timeOne(workers[0], 0);
  for (const w of workers.slice(1)) await timeOne(w, 0);
  const first = stores[0].get(0);
  const times = [];
  const wall0 = performance.now();
  let next = 0;
  await Promise.all(workers.map(async (w) => { while (next < frames.length) times.push(await timeOne(w, frames[next++])); }));
  const wall = performance.now() - wall0;
  const again = await timeOne(workers[0], 0);
  const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
  const deterministic = sha(first.buf) === sha(stores[0].get(0).buf);

  await fsp.mkdir(o.stillsDir, { recursive: true });
  const png = path.join(o.stillsDir, 'smoke_frame0.png');
  await writePng(first, png);
  for (const t of times.sort((x, y) => x.n - y.n)) log(`frame ${t.n}: ${t.totalMs.toFixed(0)} ms (render ${t.renderMs.toFixed(0)}, grab ${t.grabMs.toFixed(0)}, upload ${(t.totalMs - t.renderMs - t.grabMs).toFixed(0)})`);
  const perFrame = wall / frames.length / 1000;
  const report = {
    renderer: workers[0].renderer, readySeconds: workers[0].readySeconds, workers: workers.length,
    sceneStats: await workers[0].page.evaluate(() => window.__grand?.stats?.() ?? null),
    firstFrameMs: warm.totalMs, repeatFrame0Ms: again.totalMs, secondsPerFrame: perFrame,
    projectedFilmHours: perFrame * o.total / 3600, frame0Deterministic: deterministic,
    frame0MeanLuma: first.stats ? first.stats.mean : null, frame0Png: png,
  };
  console.log(`SMOKE ${JSON.stringify(report)}`);
  if (!deterministic) log('warning: frame 0 differs between two renders');
}

async function stills(o, server, worker, frames) {
  await fsp.mkdir(o.stillsDir, { recursive: true });
  const store = new Map();
  await worker.open();
  server.sinks.set(worker.id, memorySink(o, store));
  for (const n of frames) {
    await worker.capture(n);
    await worker.flush();
    const file = path.join(o.stillsDir, `frame_${String(n).padStart(5, '0')}.png`);
    await writePng(store.get(n), file, o.stillsSize);
    store.delete(n);
    log(`wrote ${file}`);
  }
}

async function stillsFromVideo(o, frames) {
  await fsp.mkdir(o.stillsDir, { recursive: true });
  for (const n of frames) {
    const file = path.join(o.stillsDir, `frame_${String(n).padStart(5, '0')}.png`);
    await run(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-i', path.resolve(o.fromVideo),
      '-vf', `select=eq(n\\,${n}),scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=lanczos+accurate_rnd+full_chroma_int,format=rgb24`,
      '-frames:v', '1', '-update', '1', file]);
    if (!exists(file)) throw new Error(`frame ${n} is not in the video`);
    log(`wrote ${file}`);
  }
}

// ---------------------------------------------------------------- main

async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help) return void console.log(HELP);
  if (o.plan) { process.exitCode = printPlan(o) ? 0 : 1; return; }
  const stillFrames = o.stills ? o.stills.split(',').map((s) => {
    const n = Number(s);
    if (!Number.isInteger(n) || n < 0 || n >= o.total) throw new Error(`bad still frame ${s}`);
    return n;
  }) : null;
  if (o.fromVideo) {
    if (!stillFrames) throw new Error('--from-video needs --stills');
    return stillsFromVideo(o, stillFrames);
  }
  if (o.assemble) return assemble(o, o.out || path.join(ROOT, 'grand.mp4'));
  if (!INTERMEDIATE[o.intermediate]) throw new Error('--intermediate must be x264rgb or ffv1');
  if (!['all', 'capture', 'audio', 'encode', 'verify'].includes(o.stage)) throw new Error('bad --stage');
  const stage = (s) => o.stage === 'all' || o.stage === s;
  const browserNeeded = o.smoke || stillFrames || stage('capture') || stage('audio');
  if (browserNeeded && !exists(o.page)) throw new Error(`page not found: ${o.page}`);

  let server = null, releaseLock = () => {}, releaseJob = () => {};
  const workers = [];
  const cleanup = async () => {
    for (const p of liveFfmpeg) p.kill('SIGKILL');
    await Promise.all(workers.map((w) => w.close()));
    if (server) server.close();
    releaseJob();
    await releaseLock();
  };
  for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { cleanup().finally(() => process.exit(130)); });

  try {
    if (browserNeeded) {
      releaseLock = await takeBrowserLock(o);
      server = await startServer(o.page);
      for (let i = 0; i < Math.max(1, o.workers); i++) workers.push(new Worker(i, o, server));
    }
    if (o.smoke) return await smoke(o, server, workers);
    if (stillFrames) return await stills(o, server, workers[0], stillFrames);

    const dir = await jobDir(o);
    releaseJob = claimJob(dir);
    if (server) server.page.path = path.join(dir, 'page.html');
    const full = o.from === 0 && o.to === o.total;
    const outFile = o.out || (full ? path.join(ROOT, 'grand.mp4') : path.join(dir, `range_${o.from}_${o.to}.mp4`));
    log(`job ${dir}`);
    if (stage('audio')) await renderAudio(o, server, dir, workers[0]); // first: it is quick and fails early
    if (o.segments && exists(path.join(dir, 'audio.wav'))) {
      const copy = path.join(dir, 'segments', 'audio.wav');
      await fsp.mkdir(path.dirname(copy), { recursive: true });
      await fsp.copyFile(path.join(dir, 'audio.wav'), copy);
      await seal(copy);
    }
    if (stage('capture')) await capture(o, server, dir, workers);
    await Promise.all(workers.map((w) => w.close()));
    if (stage('encode')) await encode(o, dir, outFile);
    if (stage('verify')) {
      const report = await verify(o, outFile);
      await fsp.writeFile(path.join(dir, 'verify.json'), JSON.stringify(report, null, 2));
      console.log(JSON.stringify(report, null, 2));
      if (!report.ok) throw new FatalError(`verification failed: ${report.failed.join(', ')}`);
    }
    log('RENDER COMPLETE');
  } finally {
    await cleanup();
  }
}

main().catch((e) => {
  console.error(`render.mjs: ${e.stack || e.message}`);
  process.exit(e instanceof FatalError ? 2 : 1);
});

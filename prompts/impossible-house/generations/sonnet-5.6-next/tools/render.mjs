// Frame-accurate capture: every frame comes from window.renderAt(f / 60) and is piped raw into ffmpeg.
//   node render.mjs [crf]
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { WebSocketServer } from 'ws';
import { launch, startServer, ROOT } from './browser.mjs';

const W = 1920, H = 1080, FPS = 60, FRAMES = 2400;
const crf = process.argv[2] || '16';
const videoOnly = path.join(ROOT, 'checks', 'video_only.mp4');
const ffArgs = ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
  '-vf', 'vflip,scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p',
  '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', crf,
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-movflags', '+faststart', '-an', videoOnly];
const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
const ffDone = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))));

let prev = null, first = null, received = 0;
const steps = new Float64Array(FRAMES);              // mean |difference| from the previous frame
const meanDiff = (a, b) => { let s = 0, n = 0; for (let i = 0; i < a.length; i += 16) { s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); n += 3; } return s / n; };
const { srv, url, port } = await startServer();
// frames travel over a websocket (in order); each is acknowledged once ffmpeg has taken it
const wss = new WebSocketServer({ server: srv, maxPayload: W * H * 4 + 64 });
let chain = Promise.resolve();
wss.on('connection', (ws) => ws.on('message', (body) => {
  chain = chain.then(async () => {
    const f = received;
    if (body.length !== W * H * 4) throw new Error('bad frame size ' + body.length);
    if (prev) steps[f] = meanDiff(prev, body); else first = Buffer.from(body);
    prev = body; received++;
    if (!ff.stdin.write(body)) await new Promise((r) => ff.stdin.once('drain', r));
    ws.send(String(f));
  });
}));
const { browser, page, logs } = await launch({ width: W, height: H });
const t0 = Date.now();
await page.goto(url + 'house.html');
await page.waitForFunction('window.__audioReady || window.__error', null, { timeout: 240000 });
const info = await page.evaluate(() => { window.renderAt(0); const c = window.engine.r.domElement; return { gpu: window.engine.gpuName(), w: c.width, h: c.height, film: window.FILM }; });
console.log(JSON.stringify(info));
if (/swiftshader|llvmpipe|basic render/i.test(info.gpu)) throw new Error('not running on the real GPU: ' + info.gpu);
if (info.w !== W || info.h !== H) throw new Error(`canvas is ${info.w}x${info.h}`);
await page.evaluate(async (port) => {
  window.__buf = new Uint8Array(1920 * 1080 * 4);
  window.__acked = -1;
  window.__ws = new WebSocket('ws://127.0.0.1:' + port);
  window.__ws.onmessage = (e) => { window.__acked = Number(e.data); window.__wake?.(); };
  await new Promise((res, rej) => { window.__ws.onopen = res; window.__ws.onerror = rej; });
}, port);
const tCap = Date.now();
for (let f0 = 0; f0 < FRAMES; f0 += 100) {
  await page.evaluate(async ([f0, f1]) => {
    const gl = window.engine.r.getContext();
    for (let f = f0; f < f1; f++) {
      window.renderAt(f / 60);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, 1920, 1080, gl.RGBA, gl.UNSIGNED_BYTE, window.__buf);
      window.__ws.send(window.__buf);                         // send() copies, so the buffer is free again
      while (f - window.__acked > 3) await new Promise((r) => { window.__wake = r; setTimeout(r, 50); });
    }
    while (window.__acked < f1 - 1) await new Promise((r) => { window.__wake = r; setTimeout(r, 50); });
  }, [f0, Math.min(FRAMES, f0 + 100)]);
  if (received !== Math.min(FRAMES, f0 + 100)) throw new Error('lost frames: ' + received);
  if (received % 300 === 0) console.log(`frame ${received}/${FRAMES}  ${((Date.now() - tCap) / received).toFixed(0)} ms/frame`);
}
// renderAt(40), the frame that follows the last one, must be frame 0 again
const wrapSame = await page.evaluate(async () => {
  const gl = window.engine.r.getContext();
  const grab = () => { const p = new Uint8Array(1920 * 1080 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1920, 1080, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
  window.renderAt(40); const a = grab();
  window.renderAt(0); const b = grab();
  let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++;
  return n;
}).catch((e) => String(e));
ff.stdin.end();
await ffDone;
steps[0] = meanDiff(prev, first);                    // from the last frame back round to the first
const sorted = [...steps].sort((a, b) => a - b);
const median = sorted[FRAMES >> 1];
const local = (f) => { const n = []; for (let k = -4; k <= 4; k++) if (k) n.push(steps[(f + k + FRAMES) % FRAMES]); n.sort((a, b) => a - b); return n[4]; };
const ratios = [...steps].map((v, f) => ({ f, t: +(f / 60).toFixed(3), step: +v.toFixed(3), ratio: +(v / (local(f) + 0.05)).toFixed(3) })).sort((a, b) => b.ratio - a.ratio);
const report = {
  gpu: info.gpu, canvas: [info.w, info.h], supersampling: info.film.ss, msaa: info.film.samples,
  frames: received, bytesDifferingBetweenRenderAt40AndRenderAt0: wrapSame,
  loopStep: { lastToFirst: +steps[0].toFixed(3), firstToSecond: +steps[1].toFixed(3), secondLastToLast: +steps[FRAMES - 1].toFixed(3), medianStepAnywhere: +median.toFixed(3) },
  largestStepsRelativeToNeighbours: ratios.slice(0, 8),
  captureSeconds: Math.round((Date.now() - tCap) / 1000), loadSeconds: Math.round((tCap - t0) / 1000),
  ffmpeg: 'ffmpeg ' + ffArgs.join(' '),
};
fs.writeFileSync(path.join(ROOT, 'checks', 'verify', 'render_report.json'), JSON.stringify(report, null, 1));
fs.writeFileSync(path.join(ROOT, 'checks', 'verify', 'frame_steps.json'), JSON.stringify([...steps].map((v) => +v.toFixed(4))));
console.log(JSON.stringify(report, null, 1));
const bad = logs.filter((l) => /\[error\]|pageerror/i.test(l) && !/404/.test(l)).slice(0, 8);
console.log('page errors:', bad.length ? bad.join(' | ') : 'none');
await browser.close(); wss.close(); srv.close();

// ---- mux: AAC 320k, starting on the same instant as frame 0 --------------------------------
const mp4 = path.join(ROOT, 'house.mp4');
const mux = ['-y', '-v', 'error', '-i', videoOnly, '-i', path.join(ROOT, 'house.wav'), '-map', '0:v:0', '-map', '1:a:0',
  '-c:v', 'copy', '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', mp4];
execFileSync('ffmpeg', mux, { stdio: 'inherit' });
console.log('muxed:', 'ffmpeg ' + mux.join(' '));
console.log('size', (fs.statSync(mp4).size / 1048576).toFixed(1), 'MiB');

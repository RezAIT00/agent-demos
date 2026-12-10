// Resumable capture: node tools/capture.mjs [--budget 560] [--seg 120] [--from F] [--ss 1.5] [--crf 16]
// Renders t = frame/60 in 120-frame segments, pipes raw frames into x264, keeps state in video/state.json.
// node tools/capture.mjs --audio   renders the music through window.renderAudio() and saves audio/music.wav
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { root, startServer, openPage } from './harness.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes('--' + k);
const FRAMES = 2400, W = 1080, H = 1350;
const budget = +arg('budget', 560), segLen = +arg('seg', 120), ss = +arg('ss', 1.5), crf = arg('crf', '16');
const vdir = path.join(root, 'video'), adir = path.join(root, 'audio');
fs.mkdirSync(vdir, { recursive: true }); fs.mkdirSync(adir, { recursive: true });
const statePath = path.join(vdir, 'state.json');
const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : { done: [], gpu: null };
const t00 = Date.now();

let ff = null;
const { server, port } = await startServer(async (url, body) => {
  if (url.startsWith('/frame')) {
    if (!ff) throw new Error('no encoder');
    if (!ff.stdin.write(body)) await new Promise((r) => ff.stdin.once('drain', r));
  } else if (url.startsWith('/audio')) {
    fs.writeFileSync(path.join(adir, 'music.wav'), body);
  } else if (url.startsWith('/json')) {
    fs.writeFileSync(path.join(adir, 'music_stats.json'), body);
  }
});

if (flag('audio')) {
  const { page, close } = await openPage(port, '?render=1&audioonly=1');
  try {
    const res = await page.evaluate(async () => {
      const a = await window.renderAudio();
      await fetch('/audio', { method: 'POST', body: a.wav });
      await fetch('/json', { method: 'POST', body: JSON.stringify({ sampleRate: a.sampleRate, length: a.length, stats: a.stats }) });
      return { length: a.length, integrated: a.stats.integrated, tp: a.stats.truePeakDb };
    });
    console.log('audio rendered by renderAudio()', JSON.stringify(res));
  } finally { await close(); server.close(); }
  process.exit(0);
}

const todo = [];
for (let s = 0; s < FRAMES; s += segLen) if (!state.done.includes(s)) todo.push(s);
if (!todo.length) { console.log('all segments done'); server.close(); process.exit(0); }
const { page, close } = await openPage(port, `?render=1&w=${W}&ss=${ss}`, { width: W, height: H });
try {
  await page.waitForFunction(() => window.ready, null, { timeout: 180000 });
  await page.evaluate(() => window.ready);
  const gpu = await page.evaluate(() => window.gpuName);
  const rend = await page.evaluate(() => { const gl = document.getElementById('c').getContext('webgl2'); const e = gl.getExtension('WEBGL_debug_renderer_info'); return { gpu: window.gpuName, unmasked: gl.getParameter(e.UNMASKED_RENDERER_WEBGL), internal: [window.__dbg.App.pipe.w, window.__dbg.App.pipe.h], canvas: [gl.drawingBufferWidth, gl.drawingBufferHeight] }; });
  state.gpu = rend; fs.writeFileSync(statePath, JSON.stringify(state));
  console.log('ready', ((Date.now() - t00) / 1000).toFixed(1), 's', JSON.stringify(rend));
  await page.evaluate(() => { window.__dbg.App.sync = true; });
  let avg = 0;
  for (const s of todo) {
    const elapsed = (Date.now() - t00) / 1000;
    if (avg && elapsed + avg * segLen * 1.15 > budget) { console.log('budget reached at', s); break; }
    const e = Math.min(FRAMES, s + segLen), part = path.join(vdir, `seg_${String(s).padStart(4, '0')}.part.mp4`), fin = path.join(vdir, `seg_${String(s).padStart(4, '0')}.mp4`);
    ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', '60', '-i', '-',
      '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', crf, '-profile:v', 'high', '-pix_fmt', 'yuv420p',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-g', '60', '-keyint_min', '60', '-sc_threshold', '0', '-bf', '2', '-threads', '8', '-an', '-f', 'mp4', part], { stdio: ['pipe', 'inherit', 'inherit'] });
    const closed = new Promise((r) => ff.on('close', r));
    const a = Date.now();
    await page.evaluate(async ({ s, e, W, H }) => {
      const gl = document.getElementById('c').getContext('webgl2');
      const buf = new Uint8Array(W * H * 4);
      for (let f = s; f < e; f++) {
        await window.renderAt(f / 60); gl.finish();
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        const r = await fetch('/frame', { method: 'POST', body: buf });
        if (!r.ok) throw new Error('post failed ' + f);
      }
    }, { s, e, W, H });
    ff.stdin.end(); const code = await closed; ff = null;
    if (code !== 0) throw new Error('ffmpeg exit ' + code);
    fs.renameSync(part, fin);
    state.done.push(s); state.done.sort((x, y) => x - y); fs.writeFileSync(statePath, JSON.stringify(state));
    const sec = (Date.now() - a) / 1000; avg = avg ? avg * 0.5 + (sec / (e - s)) * 0.5 : sec / (e - s);
    console.log(`segment ${s}-${e - 1} done in ${sec.toFixed(1)} s (${(sec / (e - s)).toFixed(2)} s/frame), ${(fs.statSync(fin).size / 1048576).toFixed(1)} MB`);
  }
} finally { await close(); server.close(); }
console.log('segments done:', state.done.length, '/', FRAMES / segLen);

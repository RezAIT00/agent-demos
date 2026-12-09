// Resumable film capture. Renders frames at t = frame/60 in the page, pipes the raw pixels into
// ffmpeg, one H.264 segment per SEG frames. Run repeatedly (each run is one GPU turn) until done:
//   node D:/demos/_gpu/turn.mjs --name kaleidoscope -- node tools/capture.mjs --budget 480
// then:  node tools/capture.mjs --join   (also through the queue: it encodes audio)
import { launch, serve, ROOT } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const has = (name) => process.argv.includes('--' + name);
const FPS = 60, TOTAL = 2400, W = 1080, H = 1350;
const SEG = Number(arg('seg', 120));
const BUDGET = Number(arg('budget', 480)) * 1000;
const dir = path.join(ROOT, '.tmp', 'segments');
fs.mkdirSync(dir, { recursive: true });
const segName = (i) => path.join(dir, `seg_${String(i).padStart(3, '0')}.mp4`);
const NSEG = Math.ceil(TOTAL / SEG);
const frameCount = (f) => {
  const r = spawnSync('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', f]);
  return Number(String(r.stdout).trim());
};
const done = (i) => fs.existsSync(segName(i)) && frameCount(segName(i)) === Math.min(SEG, TOTAL - i * SEG);

const X264 = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709:keyint=60:min-keyint=30', '-threads', '8'];

if (has('join')) {
  for (let i = 0; i < NSEG; i++) if (!done(i)) { console.log('segment', i, 'is missing or short'); process.exit(1); }
  const list = path.join(dir, 'list.txt');
  fs.writeFileSync(list, Array.from({ length: NSEG }, (_, i) => `file '${segName(i).replace(/\\/g, '/')}'`).join('\n'));
  const wavPath = path.join(ROOT, '.tmp', 'soundtrack.wav'); // written by the first capture turn
  if (!fs.existsSync(wavPath)) { console.log('missing', wavPath); process.exit(1); }
  const out = path.join(ROOT, 'kaleidoscope.mp4');
  // ffmpeg's AAC encoder undershoots -b:a on sparse material (it stops near 298 kb/s), so ask by
  // quality instead and correct until the measured average is 320 kb/s
  let q = 3.2, r = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', wavPath,
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-profile:a', 'aac_low', '-q:a', q.toFixed(3), '-cutoff', '20000',
      '-ar', '48000', '-ac', '2', '-t', '40', '-movflags', '+faststart', '-threads', '8', out], { stdio: 'inherit' });
    if (r.status) break;
    const got = Number(String(spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=bit_rate', '-of', 'csv=p=0', out]).stdout).trim());
    console.log('quality', q.toFixed(3), 'audio averages', got, 'b/s');
    if (got >= 316000 && got <= 328000) break;
    q *= 320000 / got;
  }
  console.log('join exit', r.status, out, (fs.statSync(out).size / 1e6).toFixed(1), 'MB');
  process.exit(r.status || 0);
}

const todo = [];
for (let i = 0; i < NSEG; i++) if (!done(i)) todo.push(i);
console.log(`${NSEG - todo.length}/${NSEG} segments done`);
if (!todo.length) process.exit(0);

let sink = null;
const wavPath = path.join(ROOT, '.tmp', 'soundtrack.wav');
const server = await serve(async (url, body) => { if (url === '/audio') fs.writeFileSync(wavPath, body); else await sink(body); });
const { page, close } = await launch();
const start = Date.now();
try {
  await page.goto(`${server.url}/kaleidoscope.html?render=1`);
  await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
  await page.evaluate(() => window.ready);
  console.log('ready', ((Date.now() - start) / 1000).toFixed(1), 's');
  // the soundtrack comes from the page's own renderAudio(), written as a 24-bit WAV
  if (!done(0)) {
    const lufs = await page.evaluate(async (url) => {
      const a = await window.renderAudio(), n = a.left.length, buf = new DataView(new ArrayBuffer(44 + n * 6));
      const str = (o, t) => { for (let i = 0; i < t.length; i++) buf.setUint8(o + i, t.charCodeAt(i)); };
      str(0, 'RIFF'); buf.setUint32(4, 36 + n * 6, true); str(8, 'WAVEfmt '); buf.setUint32(16, 16, true); buf.setUint16(20, 1, true); buf.setUint16(22, 2, true);
      buf.setUint32(24, a.sampleRate, true); buf.setUint32(28, a.sampleRate * 6, true); buf.setUint16(32, 6, true); buf.setUint16(34, 24, true); str(36, 'data'); buf.setUint32(40, n * 6, true);
      let o = 44;
      for (let i = 0; i < n; i++) for (const c of [a.left, a.right]) {
        const v = Math.max(-8388608, Math.min(8388607, Math.round(c[i] * 8388607))) & 0xffffff;
        buf.setUint8(o++, v & 255); buf.setUint8(o++, (v >> 8) & 255); buf.setUint8(o++, v >> 16);
      }
      await fetch(url, { method: 'POST', body: buf.buffer });
      return a.lufs;
    }, `${server.url}/audio`);
    console.log('soundtrack from renderAudio():', lufs.toFixed(2), 'LUFS');
  }
  console.log('GPU:', await page.evaluate(() => { const gl = renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
  let slowest = 0;
  for (const i of todo) {
    // start a segment only if it is likely to finish inside the turn
    if (slowest && Date.now() - start + slowest * 1.15 > BUDGET) break;
    const t0 = Date.now();
    const first = i * SEG, n = Math.min(SEG, TOTAL - first);
    const part = segName(i).replace('.mp4', '.part.mp4');
    const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
      '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', ...X264, '-an', part], { stdio: ['pipe', 'inherit', 'inherit'] });
    const closed = new Promise((res) => enc.on('close', res));
    sink = (body) => {
      if (body.length !== W * H * 4) throw new Error('bad frame size ' + body.length);
      return new Promise((res) => { if (enc.stdin.write(body)) res(); else enc.stdin.once('drain', res); });
    };
    for (let f = first; f < first + n; f++) await page.evaluate(([t, u]) => window.capture(t, u), [f / FPS, `${server.url}/frame`]);
    enc.stdin.end();
    const code = await closed;
    if (code !== 0) throw new Error('ffmpeg failed ' + code);
    fs.renameSync(part, segName(i));
    const ms = Date.now() - t0;
    slowest = Math.max(slowest, ms);
    console.log(`segment ${i} frames ${first}-${first + n - 1} in ${(ms / 1000).toFixed(0)} s (${(ms / n).toFixed(0)} ms/frame), ${(fs.statSync(segName(i)).size / 1e6).toFixed(1)} MB`);
  }
} finally {
  await close();
  server.close();
}

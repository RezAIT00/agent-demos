// The film: renderAt(frame / 60) for every frame on the real GPU, piped straight into ffmpeg in
// resumable chunks (no frame sequence ever touches the disk). Also saves renderAudio() as a WAV.
//
//   node tools/capture.mjs            render the next chunks until the time budget is used up
//                                     (exit 3 = more to do, exit 0 = every chunk is finished)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { serve, launch, openPage, ROOT } from './lib.mjs';

export const W = 1080, H = 1350, FPS = 60, FRAMES = 2400, CHUNK = 160;
const BUDGET = Number(process.env.BUDGET_S || 660);
const DIR = path.join(ROOT, 'work', 'capture');
fs.mkdirSync(DIR, { recursive: true });

// the page is frozen when capture starts, so every chunk comes from the same file
const frozen = path.join(DIR, 'frozen.html');
const live = path.join(ROOT, 'the-clockmaker.html');
const sha = (f) => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
if (!fs.existsSync(frozen)) fs.copyFileSync(live, frozen);
if (sha(frozen) !== sha(live)) console.log('WARNING: the-clockmaker.html has changed since capture began');

const seg = (k) => path.join(DIR, `seg_${String(k).padStart(2, '0')}.mp4`);
const chunks = Math.ceil(FRAMES / CHUNK);
const todo = [...Array(chunks).keys()].filter((k) => !fs.existsSync(seg(k)));
const wav = path.join(DIR, 'audio.wav');
// the queue wrapper's exit code is not always ours, so the result is also written down
const done = (c) => { fs.writeFileSync(path.join(DIR, 'rc'), String(c)); process.exit(c); };
fs.writeFileSync(path.join(DIR, 'rc'), 'running');
if (!todo.length && fs.existsSync(wav)) { console.log('all chunks finished'); done(0); }

const hashFile = path.join(DIR, 'hashes.json');
const hashes = fs.existsSync(hashFile) ? JSON.parse(fs.readFileSync(hashFile, 'utf8')) : {};
let enc = null;
const { server, base } = await serve({
  '/frame': async (body, q) => {
    const n = Number(q.get('n'));
    if (body.length !== W * H * 4) throw new Error('bad frame size ' + body.length);
    if (n % 150 === 0) { hashes[n] = crypto.createHash('sha1').update(body).digest('hex'); fs.writeFileSync(hashFile, JSON.stringify(hashes)); }
    if (!enc.stdin.write(body)) await new Promise((r) => enc.stdin.once('drain', r));
  },
  '/audio': async (body) => { fs.writeFileSync(wav, body); },
}, { html: frozen });

const ctx = await launch('capture');
const began = Date.now();
let code = 0;
try {
  const page = await openPage(ctx, base + '?render=1&ss=1.5', { log: false });
  await page.evaluate(() => window.ready);
  const gpu = await page.evaluate(() => window.gpuInfo());
  console.log('GPU:', gpu);
  if (!/NVIDIA|GeForce|RTX/i.test(gpu) || /SwiftShader|Basic Render/i.test(gpu)) throw new Error('not on the real GPU');
  fs.writeFileSync(path.join(DIR, 'gpu.txt'), gpu + '\n');

  if (!fs.existsSync(wav)) {
    // 32 bit float WAV straight from renderAudio()
    await page.evaluate(async () => {
      const a = await window.renderAudio();
      const n = a.left.length, buf = new ArrayBuffer(44 + n * 8), v = new DataView(buf);
      const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      str(0, 'RIFF'); v.setUint32(4, 36 + n * 8, true); str(8, 'WAVE'); str(12, 'fmt '); v.setUint32(16, 16, true);
      v.setUint16(20, 3, true); v.setUint16(22, 2, true); v.setUint32(24, a.sampleRate, true); v.setUint32(28, a.sampleRate * 8, true);
      v.setUint16(32, 8, true); v.setUint16(34, 32, true); str(36, 'data'); v.setUint32(40, n * 8, true);
      const f = new Float32Array(buf, 44);
      for (let i = 0; i < n; i++) { f[i * 2] = a.left[i]; f[i * 2 + 1] = a.right[i]; }
      await fetch('/audio', { method: 'POST', body: buf });
    });
    console.log('audio saved');
  }

  let perChunk = 0;
  for (const k of todo) {
    const used = (Date.now() - began) / 1000;
    if (perChunk && used + perChunk * 1.2 > BUDGET) { code = 3; break; }
    const t0 = Date.now();
    const first = k * CHUNK, count = Math.min(CHUNK, FRAMES - first);
    const part = seg(k).replace(/\.mp4$/, '.part.mp4');
    enc = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
      '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-profile:v', 'high', '-level', '4.2', '-g', '60', '-bf', '2',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
      '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709:fullrange=off', '-threads', '8', '-an', part], { stdio: ['pipe', 'inherit', 'inherit'] });
    const closed = new Promise((res, rej) => { enc.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))); });
    for (let n = first; n < first + count; n++) {
      await page.evaluate(async (n) => {
        await window.renderAt(n / 60);
        await fetch(`/frame?n=${n}`, { method: 'POST', body: window.readFrame() });
      }, n);
    }
    enc.stdin.end();
    await closed;
    const got = Number(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', part]).toString().trim());
    if (got !== count) throw new Error(`chunk ${k}: ${got} frames, expected ${count}`);
    fs.renameSync(part, seg(k));
    perChunk = (Date.now() - t0) / 1000;
    console.log(`chunk ${k + 1}/${chunks} done: ${count} frames in ${perChunk.toFixed(0)} s, ${(fs.statSync(seg(k)).size / 1e6).toFixed(1)} MB  [${new Date().toTimeString().slice(0, 8)}]`);
  }
  const errors = page.errors.filter((e) => !/toNonIndexed|X4008/.test(e));
  if (errors.length) console.log('page errors:', errors.slice(0, 5));
} finally {
  await ctx.close().catch(() => {});
  server.close();
}
done(code === 0 && [...Array(chunks).keys()].every((k) => fs.existsSync(seg(k))) ? 0 : 3);

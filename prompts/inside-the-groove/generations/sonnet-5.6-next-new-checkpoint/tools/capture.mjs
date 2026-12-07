// Resumable offline capture: renderAt(frame / 60) for every frame, raw pixels
// straight into ffmpeg, one finished H.264 segment per chunk; then join the
// segments without re-encoding and add the soundtrack from renderAudio().
//   node tools/capture.mjs [--budget 520]     (run under the GPU queue; exit 3 = more to do;
//                                             muxes the MP4 once the last chunk is done)
//   node tools/capture.mjs --mux              (join + mux only, no browser)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { startServer } from './server.mjs';
import { openPage } from './browser.mjs';
import { ROOT } from './lib.mjs';

const arg = (name, d) => { const i = process.argv.indexOf('--' + name); return i > 0 ? (process.argv[i + 1] ?? true) : d; };
const W = 1920, H = 1080, FPS = 60, TOTAL = 3600, CHUNK = 150, SS = 1.5;
const dir = path.join(ROOT, '.tmp', 'capture');
fs.mkdirSync(dir, { recursive: true });
const html = fs.readFileSync(path.join(ROOT, 'inside-the-groove.html'));
const stamp = crypto.createHash('sha1').update(html).digest('hex').slice(0, 12);
const wav = path.join(dir, `audio_${stamp}.wav`);
const segName = (k) => path.join(dir, `seg_${stamp}_${String(k).padStart(3, '0')}.mp4`);
const nChunks = Math.ceil(TOTAL / CHUNK);
const missing = () => Array.from({ length: nChunks }, (_, k) => k).filter((k) => !fs.existsSync(segName(k)));

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`${cmd} failed (${r.status})`);
};
const mux = () => {
  const list = path.join(dir, 'list.txt');
  fs.writeFileSync(list, Array.from({ length: nChunks }, (_, k) => `file '${segName(k).replace(/\\/g, '/')}'`).join('\n'));
  const video = path.join(dir, `video_${stamp}.mp4`);
  run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', video]);
  const final = path.join(ROOT, 'inside-the-groove.mp4');
  run('ffmpeg', ['-y', '-v', 'error', '-i', video, '-i', wav, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
    '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-ac', '2', '-t', '60', '-movflags', '+faststart', '-threads', '8', final]);
  console.log('muxed', final);
};

if (arg('mux')) { mux(); process.exit(0); }

const budget = Number(arg('budget', 520)) * 1000;
const started = Date.now();
let encoder = null, expect = 0;
const { server, base } = await startServer(async (url, body) => {
  if (url.pathname === '/audio') { fs.writeFileSync(wav, body); return; }
  const f = Number(url.searchParams.get('i'));
  if (f !== expect) throw new Error(`frame ${f} arrived, expected ${expect}`);
  if (body.length !== W * H * 4) throw new Error('bad frame size ' + body.length);
  expect++;
  if (!encoder.stdin.write(body)) await new Promise((r) => encoder.stdin.once('drain', r));
});
const { context, page, errors } = await openPage(base, `?render=1&w=${W}&ss=${SS}`, false);
try {
  for (let i = 0; i < 200; i++) { if (await page.evaluate(() => window.ready !== undefined)) break; await page.waitForTimeout(300); }
  await page.evaluate(() => window.ready.then(() => 1));
  console.log('GPU:', await page.evaluate(() => window.gpuName), ' build', stamp);
  const scene = JSON.stringify(await page.evaluate(() => window.stats()));
  console.log('scene:', scene);
  const expected = path.join(dir, 'scene.json');          // the world the finished chunks show
  if (!fs.existsSync(expected)) fs.writeFileSync(expected, scene);
  else if (fs.readFileSync(expected, 'utf8').trim() !== scene) throw new Error('scene differs from the finished chunks: re-render them all');
  if (!fs.existsSync(wav)) {
    await page.evaluate(async () => { const buf = await window.renderAudio(); await fetch('/audio', { method: 'POST', body: buf }); });
    console.log('audio rendered:', fs.statSync(wav).size, 'bytes');
  }
  // a chunk takes about 80 s unless it has very many sub-frames: predict each one
  let rendered = 0;
  for (const k of missing()) {
    const from = k * CHUNK, to = Math.min(TOTAL, from + CHUNK);
    const planned = await page.evaluate(({ from, to }) => {
      const f = window.app.film;
      let n = 0;
      for (let i = from; i < to; i++) n += f.sampleCount(i / 60, f.shutter(i / 60));
      return n;
    }, { from, to });
    if (rendered && Date.now() - started + Math.max(87000, planned * 33) > budget) break;
    const part = segName(k).replace('.mp4', '.part.mp4');
    expect = from;
    encoder = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-video_size', `${W}x${H}`, '-framerate', String(FPS), '-i', '-',
      '-vf', 'vflip,scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p',
      '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '4.2', '-preset', 'slow', '-crf', '16', '-maxrate', '60M', '-bufsize', '90M', '-g', '60', '-bf', '2',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-threads', '8', part], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => encoder.on('exit', (c) => (c === 0 ? ok() : no(new Error('ffmpeg exit ' + c)))));
    const t0 = Date.now();
    const samples = await page.evaluate(async ({ from, to, W, H }) => {
      const r = window.app.renderer, gl = r.getContext(), buf = new Uint8Array(W * H * 4);
      let total = 0, sending = Promise.resolve();
      for (let f = from; f < to; f++) {
        total += await window.renderAt(f / 60);
        r.setRenderTarget(null);
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        // one frame in flight: it encodes while the next one renders (fetch copies buf)
        await sending;
        sending = fetch('/frame?i=' + f, { method: 'POST', body: buf }).then(async (res) => { if (!res.ok) throw new Error(await res.text()); });
      }
      await sending;
      return total;
    }, { from, to, W, H });
    encoder.stdin.end();
    await done;
    fs.renameSync(part, segName(k));
    rendered++;
    console.log(`chunk ${k + 1}/${nChunks}  frames ${from}-${to - 1}  ${((Date.now() - t0) / 1000).toFixed(0)} s  ${(samples / (to - from)).toFixed(1)} sub-frames avg`);
  }
  const bad = errors.filter((e) => !/X3595|X4000|warning X/.test(e));
  if (bad.length) console.log('page messages:', bad.slice(0, 5));
} finally {
  await context.close();
  server.close();
}
const left = missing().length;
console.log(left ? `${left} chunks to go` : 'all chunks done');
if (!left) mux();                              // seconds of work: join, then AAC
process.exitCode = left ? 3 : 0;

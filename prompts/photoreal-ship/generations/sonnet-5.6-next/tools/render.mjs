// Renders the 60 s film deterministically through window.renderAt(t) and window.renderAudio().
//
//   node tools/render.mjs audio                 ship.wav (48 kHz stereo 24-bit)
//   node tools/render.mjs video [0,1,..]        one H.264 segment per shot into work/segments/
//   node tools/render.mjs mux                   join the segments, add AAC, write ship.mp4
//   node tools/render.mjs all
//
// Options (environment): SAMPLES=sub-frames per frame (default 4), CRF (default 16)
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { openPage, waitReady, root } from './harness.mjs';
import { attachFrameSocket, PAGE_SOCKET } from './wsframes.mjs';
import { build } from './build.mjs';

const FPS = 60, W = 1920, H = 1080, FRAMES = 3600;
const SAMPLES = +(process.env.SAMPLES || 4), CRF = +(process.env.CRF || 16);
// segment boundaries are the film's five cuts
const SEGMENTS = [[0, 480], [480, 1080], [1080, 1296], [1296, 2100], [2100, 3000], [3000, 3600]];
const segDir = path.join(root, 'work', 'segments');
const segFile = i => path.join(segDir, `seg${i}.mp4`);

export function writeWav24(file, pcm, rate = 48000) {
  const n = pcm.length, data = Buffer.alloc(n * 3);
  // triangular dither from a fixed seed keeps the file identical from run to run
  let s = 0x2545f491;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  for (let i = 0; i < n; i++) {
    let v = Math.round(pcm[i] * 8388607 + (rnd() - rnd()));
    v = Math.max(-8388608, Math.min(8388607, v));
    data.writeIntLE(v, i * 3, 3);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 6, 28); h.writeUInt16LE(6, 32); h.writeUInt16LE(24, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}

async function renderAudio() {
  let got = null;
  const { page, close } = await openPage({ query: '?bench', handlers: { '/pcm': body => { got = Buffer.from(body); } } });
  await waitReady(page);
  const info = await page.evaluate(async () => {
    const a = await window.renderAudio();
    await fetch('/pcm', { method: 'POST', body: new Uint8Array(a.pcm.buffer) });
    return { sampleRate: a.sampleRate, channels: a.channels, frames: a.frames, integrated: a.integrated };
  });
  await close();
  const pcm = new Float32Array(got.buffer, got.byteOffset, got.length / 4);
  writeWav24(path.join(root, 'ship.wav'), pcm);
  console.log('ship.wav', JSON.stringify(info), `${(pcm.length / 2 / 48000).toFixed(3)} s`);
}

async function renderVideo(which) {
  fs.mkdirSync(segDir, { recursive: true });
  let sink = null, received = 0;
  const onFrame = async body => {
    if (body.length !== W * H * 4) throw new Error('bad frame size ' + body.length);
    received++;
    if (!sink.stdin.write(body)) await new Promise(r => sink.stdin.once('drain', r));
  };
  const { page, server, close } = await openPage({ width: W, height: H, query: '?bench' });
  attachFrameSocket(server, onFrame);
  await waitReady(page);
  await page.evaluate(async src => { (0, eval)(src); await window.__sockReady; }, PAGE_SOCKET);
  const gpu = await page.evaluate(() => window.__gpu);
  console.log('GPU:', gpu, `· ${SAMPLES} sub-frames per frame, 1.5x supersampled`);
  await page.evaluate(({ s }) => { window.SP.director.filmOpts = { samples: s }; }, { s: SAMPLES });
  const frame = t => page.evaluate(async ({ t, W, H }) => {
    window.renderAt(t);
    const gl = window.SP.canvas.getContext('webgl2');
    const px = window.__px || (window.__px = new Uint8Array(W * H * 4));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    await window.__send(px);
  }, { t, W, H });
  const T0 = Date.now();
  let done = 0;
  const total = which.reduce((a, i) => a + SEGMENTS[i][1] - SEGMENTS[i][0], 0);
  for (const i of which) {
    const [a, b] = SEGMENTS[i];
    const out = segFile(i), tmp = out.replace('.mp4', '.part.mp4');
    sink = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0',
      '-vf', 'vflip,scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', String(CRF), '-g', '120',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    const closed = new Promise((res, rej) => sink.on('close', c => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))));
    received = 0;
    // warm the shaders and caches so the first stored frame is like every other
    await page.evaluate(t => window.renderAt(t), a / FPS);
    for (let f = a; f < b; f++) {
      await frame(f / FPS);
      done++;
      if (done % 120 === 0) { const el = (Date.now() - T0) / 1000; console.log(`  frame ${f + 1}  (${done}/${total})  ${(el / done * 1000).toFixed(0)} ms/frame  ETA ${((total - done) * el / done / 60).toFixed(1)} min`); }
    }
    sink.stdin.end();
    await closed;
    if (received !== b - a) throw new Error(`segment ${i}: ${received} frames, expected ${b - a}`);
    fs.renameSync(tmp, out);
    console.log(`segment ${i} done: frames ${a}-${b - 1}`);
  }
  await close();
  console.log(`video rendered in ${((Date.now() - T0) / 60000).toFixed(1)} min`);
}

function mux() {
  const list = path.join(segDir, 'list.txt');
  fs.writeFileSync(list, SEGMENTS.map((_, i) => `file '${segFile(i).replace(/\\/g, '/')}'`).join('\n') + '\n');
  const out = path.join(root, 'ship.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-i', path.join(root, 'ship.wav'),
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', out], { stdio: 'inherit' });
  console.log('ship.mp4 written', (fs.statSync(out).size / 1048576).toFixed(1), 'MB');
}

const cmd = process.argv[2] || 'all';
build();
if (cmd === 'audio' || cmd === 'all') await renderAudio();
if (cmd === 'video' || cmd === 'all') await renderVideo(process.argv[3] ? process.argv[3].split(',').map(Number) : SEGMENTS.map((_, i) => i));
if (cmd === 'mux' || cmd === 'all') mux();

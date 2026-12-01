// Renders the deliverables from castle.html itself.
//   node tools/render.mjs audio          window.renderAudio() -> castle.wav (48 kHz, 24-bit, 60.000 s), checked twice for identity
//   node tools/render.mjs video          window.renderAt(i/60) for 3600 frames -> work/chunks/seg_NN.mp4 (piped raw into x264)
//        [--from=0] [--to=3600] [--chunk=600] [--ss=1.5] [--samples=2] [--quality=ultra] [--crf=17]
//   node tools/render.mjs mux            joins the segments and muxes castle.wav as AAC 320k -> castle.mp4
//   node tools/render.mjs all            audio, video, mux
// Nothing is screen-recorded: every frame is read straight back from the WebGL canvas.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { launch, gpuInfo } from './browser.mjs';
import { startServer, ROOT } from './server.mjs';
import { build } from './build.mjs';

const args = Object.fromEntries(process.argv.slice(3).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const what = process.argv[2] || 'all';
const FPS = 60, TOTAL = 3600, W = 1920, H = 1080;
const from = +(args.from ?? 0), to = +(args.to ?? TOTAL), CHUNK = +(args.chunk ?? 600);
const SS = +(args.ss ?? 1.5), SAMPLES = +(args.samples ?? 2), QUALITY = args.quality ?? 'ultra', CRF = +(args.crf ?? 17);
const CHUNKS = path.join(ROOT, 'work', 'chunks');
fs.mkdirSync(CHUNKS, { recursive: true });
const WAV = path.join(ROOT, 'castle.wav'), MP4 = path.join(ROOT, 'castle.mp4');
const log = (...a) => console.log(new Date().toTimeString().slice(0, 8), ...a);

function ffmpeg(argv, { stdin = false } = {}) {
  const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...argv], { stdio: [stdin ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => { p.on('error', rej); p.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exited ' + c)))); });
  return { p, done };
}

let hooks = {};
const router = new Proxy({}, { get: (_, key) => hooks[key] });
const { server, base } = await startServer(router);
let browser = null, page = null;
async function open(query) {
  build({ quiet: true });
  ({ browser, page } = await launch({ width: W, height: H }));
  page.on('pageerror', (e) => log('PAGEERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error') log('console', m.text().slice(0, 400)); });
  await page.goto(`${base}/castle.html?${query}`);
  await page.waitForFunction(() => window.__ready && window.__vm, null, { timeout: 300000 });
  const gpu = await gpuInfo(page);
  log('GPU:', gpu.renderer);
  if (/swiftshader|basic render|llvmpipe|software/i.test(gpu.renderer)) throw new Error('refusing to render on a software GPU');
}

async function renderAudioFile() {
  await open('quality=low');
  const takes = [];
  hooks['/pcm'] = (body) => takes.push(body);
  for (let take = 0; take < 2; take++) {
    log(`renderAudio() take ${take + 1}`);
    const info = await page.evaluate(async () => {
      const a = await window.renderAudio();
      const [l, r] = a.channelData, out = new Float32Array(l.length * 2);
      for (let i = 0; i < l.length; i++) { out[2 * i] = l[i]; out[2 * i + 1] = r[i]; }
      await fetch('/pcm', { method: 'POST', body: out.buffer });
      return { sampleRate: a.sampleRate, length: a.length, duration: a.duration, lufs: a.lufs, truePeakDb: a.truePeakDb };
    });
    log('  ', JSON.stringify(info));
  }
  const sha = takes.map((b) => crypto.createHash('sha256').update(b).digest('hex'));
  log('sha256 of the float PCM:', sha[0].slice(0, 16), sha[1].slice(0, 16), sha[0] === sha[1] ? 'IDENTICAL' : 'DIFFERENT');
  if (sha[0] !== sha[1]) throw new Error('renderAudio is not deterministic');
  fs.writeFileSync(path.join(ROOT, 'work', 'soundtrack.f32'), takes[0]);
  const { p, done } = ffmpeg(['-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', 'pipe:0', '-c:a', 'pcm_s24le', WAV], { stdin: true });
  p.stdin.end(takes[0]);
  await done;
  log('wrote', WAV, fs.statSync(WAV).size, 'bytes');
  await browser.close();
}

async function renderVideo() {
  await open(`quality=${QUALITY}&ss=${SS}&samples=${SAMPLES}`);
  let sink = null, got = 0;
  hooks['/frame'] = async (body) => {
    if (body.length !== W * H * 4) throw new Error('bad frame size ' + body.length);
    if (!sink.p.stdin.write(body)) await new Promise((r) => sink.p.stdin.once('drain', r));
    got++;
  };
  for (let a = from; a < to; a += CHUNK - (a % CHUNK)) {
    const b = Math.min(to, a + CHUNK - (a % CHUNK));
    const name = `seg_${String(Math.floor(a / CHUNK)).padStart(2, '0')}.mp4`;
    const tmp = path.join(CHUNKS, 'tmp_' + name);
    sink = ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0',
      '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
      '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.2', '-preset', 'slow', '-crf', String(CRF), '-g', '120', '-bf', '2',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-r', String(FPS), tmp], { stdin: true });
    got = 0;
    const t0 = Date.now();
    for (let i = a; i < b; i++) {
      await page.evaluate(async (i) => {
        await window.renderAt(i / 60);
        const gl = window.__vm.app.pipe.r.getContext();
        const px = (window.__px ||= new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4));
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const res = await fetch('/frame', { method: 'POST', body: px });
        if (!res.ok) throw new Error('frame rejected: ' + (await res.text()));
      }, i);
      if ((i - a) % 60 === 59) log(`${name}  frame ${i + 1}/${TOTAL}  ${((Date.now() - t0) / (i - a + 1)).toFixed(0)} ms/frame`);
    }
    sink.p.stdin.end();
    await sink.done;
    if (got !== b - a) throw new Error(`segment ${name}: ${got} frames, expected ${b - a}`);
    fs.renameSync(tmp, path.join(CHUNKS, name));
    log('segment done', name, got, 'frames', fs.statSync(path.join(CHUNKS, name)).size, 'bytes');
  }
  await browser.close();
}

async function mux() {
  const segs = fs.readdirSync(CHUNKS).filter((f) => /^seg_\d+\.mp4$/.test(f)).sort();
  const list = path.join(CHUNKS, 'list.txt');
  fs.writeFileSync(list, segs.map((s) => `file '${s}'`).join('\n') + '\n');
  await ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-i', WAV, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0',
    '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-ac', '2', '-t', '60', '-movflags', '+faststart', MP4]).done;
  const probe = execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries',
    'stream=codec_name,profile,pix_fmt,width,height,r_frame_rate,nb_read_frames,duration,sample_rate,channels,bit_rate,start_time:format=duration,size,bit_rate', '-of', 'json', MP4]).toString();
  console.log(probe);
  log('wrote', MP4);
}

try {
  if (what === 'audio' || what === 'all') await renderAudioFile();
  if (what === 'video' || what === 'all') await renderVideo();
  if (what === 'mux' || what === 'all') await mux();
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}

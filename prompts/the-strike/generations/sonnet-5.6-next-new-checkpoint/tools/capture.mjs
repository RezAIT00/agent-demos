// Offline capture: renderAt(i/60) for each of 3600 frames, raw pixels POSTed to
// this process and piped straight into x264. Nothing uncompressed touches disk.
// Resumable: finished chunks are kept, and each run does as many missing chunks
// as fit in its time budget (one turn of the GPU queue).
//
//   node tools/capture.mjs                  render missing chunks
//   node tools/capture.mjs --audio          also render .tmp/soundtrack.wav
//   node tools/capture.mjs --mux            concatenate chunks + audio -> the-strike.mp4
//
//   node tools/capture.mjs --preview        small, fast pass for checks (.tmp/preview.mp4)
//
// options: --budget=480 (seconds)  --chunk=300 (frames)
import { serve, browser, watch, ROOT } from './lib.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, existsSync, writeFileSync, renameSync, rmSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

const arg = (name, dflt) => { const a = process.argv.find((s) => s.startsWith(`--${name}=`)); return a ? Number(a.split('=')[1]) : dflt; };
const has = (name) => process.argv.includes(`--${name}`);
const PREVIEW = has('preview');
const FPS = 60, FRAMES = 3600, CRF = PREVIEW ? 20 : 15;
const W = PREVIEW ? 640 : 1920, H = PREVIEW ? 360 : 1080, SCALE = PREVIEW ? 1 : 1.5, SAMPLES = PREVIEW ? 1 : 4;
const CHUNK = arg('chunk', PREVIEW ? 1200 : 300), BUDGET = arg('budget', 480);
const DIR = join(ROOT, PREVIEW ? '.tmp/preview' : '.tmp/chunks');
mkdirSync(DIR, { recursive: true });
const chunkPath = (k) => join(DIR, `c${String(k).padStart(3, '0')}.mp4`);
const count = Math.ceil(FRAMES / CHUNK);

function frameCount(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file]);
  return Number(String(r.stdout).trim());
}
const complete = (k) => existsSync(chunkPath(k)) && frameCount(chunkPath(k)) === Math.min(CHUNK, FRAMES - k * CHUNK);

function encoder(out) {
  const ff = spawn('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error', '-threads', '8',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    // readPixels is bottom-up; convert with the HD matrix and say so in the stream
    '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', String(CRF), '-profile:v', 'high', '-level:v', '4.2',
    // aq-mode 3 keeps night-sky gradients from banding; gentle I-frames avoid pumping
    '-tune', 'film', '-x264-params', 'aq-mode=3:ipratio=1.25:keyint=120:min-keyint=60', '-maxrate', '60M', '-bufsize', '120M', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
    '-threads', '8', out,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  return ff;
}

function mux() {
  const missing = [...Array(count).keys()].filter((k) => !complete(k));
  if (missing.length) throw new Error(`chunks still missing: ${missing.join(', ')}`);
  const list = join(DIR, 'list.txt');
  writeFileSync(list, [...Array(count).keys()].map((k) => `file '${chunkPath(k).replace(/\\/g, '/')}'`).join('\n'));
  const out = join(ROOT, 'the-strike.mp4');
  const wav = join(ROOT, '.tmp/soundtrack.wav');
  const r = spawnSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error', '-threads', '8',
    '-f', 'concat', '-safe', '0', '-i', list, '-i', wav,
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
    '-c:a', 'aac', '-profile:a', 'aac_low', '-q:a', '3.15', '-cutoff', '20000', '-ar', '48000', '-ac', '2', // averages 320 kb/s here; -b:a 320k undershoots to 272
   
    '-t', '60', '-movflags', '+faststart', out,
  ], { stdio: 'inherit' });
  if (r.status) throw new Error('mux failed');
  const dec = spawnSync('ffmpeg', ['-v', 'error', '-threads', '8', '-i', out, '-f', 'null', '-']);
  const errors = String(dec.stderr).trim();
  const probe = String(spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'format=duration,size,bit_rate:stream=codec_name,profile,level,width,height,pix_fmt,r_frame_rate,nb_read_frames,duration,sample_rate,channels,bit_rate', '-of', 'default=noprint_wrappers=1', out]).stdout);
  const report = `${probe}decode errors: ${errors || 'none'}\n`;
  writeFileSync(join(ROOT, 'strike/ffprobe.txt'), report);
  console.log(report);
}

if (has('mux')) {
  mux();
} else {
  const started = Date.now();
  const todo = [...Array(count).keys()].filter((k) => !complete(k));
  const wantAudio = has('audio');
  if (!todo.length && !wantAudio) {
    console.log('all chunks are complete');
    process.exit(0);
  }
  let sink = null;
  const { server, url } = await serve(async (path, body) => { if (sink) await sink(path, body); });
  const ctx = await browser({ width: W, height: H });
  const page = await ctx.newPage();
  let fatal = null;
  watch(page, (m) => { if (/pageerror|Shader Error|context lost/i.test(m)) { fatal = m; console.log(m.slice(0, 500)); } });
  try {
    await page.goto(`${url}/the-strike.html?render=1`);
    const info = await page.evaluate(() => window.ready);
    console.log(`GPU: ${info.gpu}; loaded in ${info.loadMs} ms; ${info.triangles} triangles`);
    if (!/NVIDIA|AMD|Radeon|Intel/i.test(info.gpu) || /SwiftShader|llvmpipe|Basic Render/i.test(info.gpu)) throw new Error(`not a hardware GPU: ${info.gpu}`);
    writeFileSync(join(DIR, 'gpu.txt'), `${info.gpu}\n`);

    if (wantAudio) {
      let pcm = null;
      sink = async (_, body) => { pcm = body; };
      await page.evaluate((u) => window.sendAudio(u), `${url}/audio`);
      const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', '-', '-c:a', 'pcm_f32le', join(ROOT, '.tmp/soundtrack.wav')], { input: pcm });
      if (r.status) throw new Error(String(r.stderr));
      console.log(`soundtrack: ${(pcm.length / 8 / 48000).toFixed(3)} s`);
    }

    let slowest = 0;
    for (const k of todo) {
      const elapsed = (Date.now() - started) / 1000;
      if (elapsed + Math.max(slowest * 1.25, 60) > BUDGET) break;
      const first = k * CHUNK, n = Math.min(CHUNK, FRAMES - first);
      const part = `${chunkPath(k)}.part.mp4`;
      const ff = encoder(part);
      const exited = once(ff, 'exit');
      sink = async (_, body) => {
        if (body.length !== W * H * 4) throw new Error(`short frame: ${body.length}`);
        if (!ff.stdin.write(body)) await once(ff.stdin, 'drain');
      };
      const t0 = Date.now();
      for (let i = first; i < first + n; i++) {
        await page.evaluate(async ([t, o, u]) => {
          await window.renderAt(t, o);
          await window.sendFrame(u);
        }, [i / FPS, { width: W, height: H, scale: SCALE, samples: SAMPLES }, `${url}/frame`]);
        if (fatal) throw new Error(fatal);
      }
      ff.stdin.end();
      const [code] = await exited;
      if (code) throw new Error(`ffmpeg exited ${code}`);
      renameSync(part, chunkPath(k));
      const secs = (Date.now() - t0) / 1000;
      slowest = Math.max(slowest, secs);
      const line = `chunk ${k} (frames ${first}-${first + n - 1}): ${secs.toFixed(0)} s, ${(secs / n * 1000).toFixed(0)} ms/frame, ${frameCount(chunkPath(k))} frames`;
      console.log(line);
      appendFileSync(join(DIR, 'log.txt'), `${line}\n`);
    }
  } finally {
    await ctx.close();
    server.close();
    for (const k of todo) rmSync(`${chunkPath(k)}.part.mp4`, { force: true });
  }
  const left = [...Array(count).keys()].filter((k) => !complete(k)).length;
  console.log(`${left} of ${count} chunks left`);
  if (PREVIEW && !left) {
    const list = join(DIR, 'list.txt');
    writeFileSync(list, [...Array(count).keys()].map((k) => `file '${chunkPath(k).replace(/\\/g, '/')}'`).join('\n'));
    spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', join(ROOT, '.tmp/preview.mp4')], { stdio: 'inherit' });
  }
}

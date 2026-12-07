// Deterministic frame capture, resumable in chunks.
//
//   node capture.mjs chunk <i>     render chunk i (240 frames) unless it is already done
//   node capture.mjs status        list which chunks are done
//   node capture.mjs audio         render the score from the page to build/score.wav
//   node capture.mjs mux           join the chunks and the score into ouroboros.mp4 and loop-check.mp4
//   node capture.mjs mux <dir>     the same, but copy the soundtracks out of <dir>'s two MP4s untouched
//   node capture.mjs keep <i..>    after a picture fix: carry chunks whose frames did not change (check with
//                                  framehash.mjs first) over to the new build and drop all the others
//
// Every browser or ffmpeg step is meant to be run through the machine's GPU queue (turn.mjs),
// one command per turn.  Frames are renderAt(frame / 60) read back from the canvas and piped to
// ffmpeg; nothing is screen-recorded.  A chunk is written to a .part file and renamed only after
// its frame count checks out, so a crash costs at most one chunk.  If ouroboros.html changes, the
// chunks made from the old file are thrown away.
import { chromium } from 'playwright-core';
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, GPU_ARGS, ROOT } from './server.mjs';
import { fetchAudio, writeWav } from './wav.mjs';

const FPS = 60, FRAMES = 1800, CHUNK = 240, SS = 1.5, THREADS = '8';
const CHUNKS = Math.ceil(FRAMES / CHUNK);
const DIR = path.join(ROOT, 'build', 'chunks');
const HTML = path.join(ROOT, 'ouroboros.html');
const SCORE = path.join(ROOT, 'build', 'score.wav');
const LOG = path.join(ROOT, 'build', 'capture.log');
fs.mkdirSync(DIR, { recursive: true });

const log = s => { console.log(s); fs.appendFileSync(LOG, new Date().toISOString() + ' ' + s + '\n'); };
const chunkFile = i => path.join(DIR, `chunk_${String(i).padStart(2, '0')}.mp4`);
const htmlHash = () => crypto.createHash('sha256').update(fs.readFileSync(HTML)).digest('hex').slice(0, 16);

// do the chunks on disk come from the ouroboros.html that is there now?
function chunksAreCurrent() {
  const mf = path.join(DIR, 'manifest.txt');
  return fs.existsSync(mf) && fs.readFileSync(mf, 'utf8').trim() === htmlHash();
}

function checkManifest() {
  const mf = path.join(DIR, 'manifest.txt'), now = htmlHash();
  if (chunksAreCurrent()) return;
  for (const f of fs.readdirSync(DIR)) fs.unlinkSync(path.join(DIR, f));
  fs.writeFileSync(mf, now);
  log(`new build ${now}: starting the chunks from scratch`);
}

function keep(ids) {
  const wanted = new Set(ids.map(i => path.basename(chunkFile(Number(i)))));
  for (const name of wanted) if (!fs.existsSync(path.join(DIR, name))) throw new Error('no such chunk: ' + name);
  for (const f of fs.readdirSync(DIR)) if (!wanted.has(f)) fs.unlinkSync(path.join(DIR, f));
  fs.writeFileSync(path.join(DIR, 'manifest.txt'), htmlHash());
  log(`build ${htmlHash()}: kept chunks ${ids.join(' ')} from the previous build`);
}

function run(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error('ffmpeg failed: ' + r.stderr);
}

function countFrames(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  return Number(String(r.stdout).trim().replace(/,/g, ''));
}

async function openPage(onPost) {
  const { server, base } = await startServer(onPost);
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: GPU_ARGS });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.setDefaultTimeout(240000);
  page.on('pageerror', e => log('[pageerror] ' + e.message));
  await page.goto(`${base}/ouroboros.html?render=1&ss=${SS}`);
  await page.waitForFunction(() => window.ready !== undefined);
  await page.evaluate(() => window.ready);
  return { page, close: async () => { await browser.close(); server.close(); } };
}

async function renderChunk(i) {
  checkManifest();
  const out = chunkFile(i), first = i * CHUNK, last = Math.min(FRAMES, first + CHUNK);
  if (fs.existsSync(out)) { log(`chunk ${i} already done`); return; }
  const part = out.replace('.mp4', '.part.mp4');
  const ff = spawn('ffmpeg', [
    '-hide_banner', '-v', 'error', '-y',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1920x1080', '-r', String(FPS), '-i', '-',
    '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
    '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '15', '-g', '60', '-bf', '3',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-threads', THREADS, '-r', String(FPS), '-video_track_timescale', '60000', part,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const ended = new Promise((res, rej) => ff.on('close', c => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))));
  let received = 0;
  const { page, close } = await openPage(async (u, body) => {
    if (body.length !== 1920 * 1080 * 4) throw new Error('bad frame size ' + body.length);
    received++;
    if (!ff.stdin.write(body)) await new Promise(r => ff.stdin.once('drain', r));
  });
  try {
    const gpu = await page.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2');
      const e = gl.getExtension('WEBGL_debug_renderer_info');
      return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    log(`chunk ${i}: frames ${first}-${last - 1}, GPU: ${gpu}`);
    if (!/NVIDIA|RTX|AMD|Radeon/i.test(gpu) || /SwiftShader|llvmpipe|Basic Render/i.test(gpu)) throw new Error('not rendering on a real GPU: ' + gpu);
    const t0 = Date.now();
    for (let f = first; f < last; f++) {
      await page.evaluate(async t => {
        window.renderAt(t);
        const c = document.querySelector('canvas'), gl = c.getContext('webgl2');
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        const px = new Uint8Array(c.width * c.height * 4);
        gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (gl.isContextLost()) throw new Error('WebGL context lost');
        const r = await fetch('/frame', { method: 'POST', body: px });
        if (!r.ok) throw new Error(await r.text());
      }, f / FPS);
      if ((f - first) % 60 === 59) log(`  frame ${f} (${((Date.now() - t0) / (f - first + 1) / 1000).toFixed(2)} s/frame)`);
    }
    ff.stdin.end();
    await ended;
    if (received !== last - first || countFrames(part) !== last - first) throw new Error(`frame count wrong: sent ${received}, file ${countFrames(part)}`);
    fs.renameSync(part, out);
    log(`chunk ${i} done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  } catch (e) {
    ff.kill();
    throw e;
  } finally { await close(); }
}

async function renderScore() {
  const buffers = new Map();
  const { server, base } = await startServer((u, body) => { buffers.set(u.searchParams.get('name'), body); });
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: GPU_ARGS });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(240000);
    await page.goto(`${base}/ouroboros.html?render=1&ss=1`);
    await page.waitForFunction(() => window.ready !== undefined);
    await page.evaluate(() => window.ready);
    const { left, right } = await fetchAudio(page, buffers);
    if (left.length !== 48000 * 30 || right.length !== 48000 * 30) throw new Error('score is not 1,440,000 samples');
    writeWav(SCORE, left, right);
    log(`score: ${left.length} samples per channel -> ${SCORE}`);
  } finally { await browser.close(); server.close(); }
}

function mux(audioFrom) {
  if (!chunksAreCurrent()) throw new Error('the chunks were made from a different ouroboros.html: render them first');
  const files = Array.from({ length: CHUNKS }, (_, i) => chunkFile(i));
  const missing = files.filter(f => !fs.existsSync(f));
  if (missing.length) throw new Error('missing chunks: ' + missing.map(f => path.basename(f)).join(' '));
  const list = (name, reps) => {
    const p = path.join(DIR, name);
    const lines = [];
    for (let r = 0; r < reps; r++) for (const f of files) lines.push(`file '${path.basename(f)}'`);
    fs.writeFileSync(p, lines.join('\n') + '\n');
    return p;
  };
  // three passes of the PCM, so the loop-check's audio is encoded across the seams in one go
  if (audioFrom) {
    // picture-only fix: the new video packets with the old audio packets, nothing re-encoded
    for (const [listName, reps, out] of [['list1.txt', 1, 'ouroboros.mp4'], ['list3.txt', 3, 'loop-check.mp4']]) {
      run(['-f', 'concat', '-safe', '0', '-i', list(listName, reps), '-i', path.resolve(audioFrom, out),
        '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-movflags', '+faststart', '-video_track_timescale', '60000', path.join(ROOT, out)]);
      log(`wrote ${out}: ${countFrames(path.join(ROOT, out))} frames, audio copied from ${audioFrom}`);
    }
    return;
  }
  const wav = fs.readFileSync(SCORE), data = wav.subarray(44);
  const head = Buffer.from(wav.subarray(0, 44));
  head.writeUInt32LE(36 + data.length * 3, 4); head.writeUInt32LE(data.length * 3, 40);
  const wav3 = path.join(ROOT, 'build', 'score3.wav');
  fs.writeFileSync(wav3, Buffer.concat([head, data, data, data]));
  for (const [listName, reps, audio, out] of [['list1.txt', 1, SCORE, 'ouroboros.mp4'], ['list3.txt', 3, wav3, 'loop-check.mp4']]) {
    run(['-f', 'concat', '-safe', '0', '-i', list(listName, reps), '-i', audio,
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-ac', '2',
      '-threads', THREADS, '-movflags', '+faststart', '-video_track_timescale', '60000', path.join(ROOT, out)]);
    log(`wrote ${out}: ${countFrames(path.join(ROOT, out))} frames`);
  }
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'chunk') await renderChunk(Number(arg));
else if (cmd === 'audio') await renderScore();
else if (cmd === 'mux') mux(arg);
else if (cmd === 'keep') keep(process.argv.slice(3));
else if (cmd === 'status') {
  for (let i = 0; i < CHUNKS; i++) console.log(i, chunksAreCurrent() && fs.existsSync(chunkFile(i)) ? 'done' : '-');
} else console.log('usage: capture.mjs chunk <i> | audio | mux [audio-dir] | keep <i..> | status');

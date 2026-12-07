// Render the film from the page's own renderAt(), piped straight into ffmpeg, in resumable segments.
// Run under the GPU queue:
//   node D:/demos/_gpu/turn.mjs --name two-hundred-ms -- node tools/capture.mjs --budget 450
// Each call renders as many pending segments as fit in its time budget, then exits.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { launch, ROOT } from './lib.mjs';

const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : def; };
const BUDGET = +arg('budget', 450);        // seconds of rendering before we stop starting segments
const SEG = 120;                           // frames per segment (2 s)
const FRAMES = 3600, FPS = 60, W = 1920, H = 1080, SS = 1.5;
const DIR = path.join(ROOT, 'work', 'segments');
fs.mkdirSync(DIR, { recursive: true });
const html = fs.readFileSync(path.join(ROOT, 'two-hundred-ms.html'));
const hash = crypto.createHash('sha1').update(html).digest('hex').slice(0, 12);

export const segName = (i) => path.join(DIR, `seg_${String(i).padStart(3, '0')}.mp4`);
const done = (i) => fs.existsSync(segName(i)) && fs.existsSync(`${segName(i)}.ok`) && JSON.parse(fs.readFileSync(`${segName(i)}.ok`, 'utf8')).hash === hash;
// When a change to the page cannot affect some finished segments, work/restamp.json says which ones may be
// carried over: {"to": newHash, "from": [oldHashes], "segments": [indices]}.
const carry = path.join(ROOT, 'work', 'restamp.json');
if (fs.existsSync(carry)) {
  for (const c of [].concat(JSON.parse(fs.readFileSync(carry, 'utf8')))) {
    if (c.to !== hash) continue;
    for (const i of c.segments) {
      const ok = `${segName(i)}.ok`;
      if (!fs.existsSync(ok)) continue;
      const m = JSON.parse(fs.readFileSync(ok, 'utf8'));
      if (c.from.includes(m.hash)) fs.writeFileSync(ok, JSON.stringify({ hash, frames: m.frames, from: m.from || m.hash }));
    }
  }
}
const pending = [];
for (let i = 0; i < FRAMES / SEG; i++) if (!done(i)) pending.push(i);
// Optional, and only while iterating: tests to run at the start of this turn, and which segments may be
// rendered in it. Both files are removed or ignored once the film is being made for good.
const start = Date.now();
const pre = path.join(ROOT, 'work', 'pretest.json');
if (fs.existsSync(pre)) {
  const steps = JSON.parse(fs.readFileSync(pre, 'utf8'));
  fs.renameSync(pre, `${pre}.ran`);
  for (const args of steps) {
    console.log(`pretest: ${args.join(' ')}`);
    spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit', timeout: 200000 });
  }
}
const only = path.join(ROOT, 'work', 'only.json');
if (fs.existsSync(only)) {
  const list = JSON.parse(fs.readFileSync(only, 'utf8'));
  pending.splice(0, pending.length, ...list.filter((i) => pending.includes(i)));
}
const audioMark = path.join(ROOT, 'work', 'film-audio.hash');
const wantAudio = !(fs.existsSync(path.join(ROOT, 'work', 'film-audio.wav')) && fs.existsSync(audioMark) && fs.readFileSync(audioMark, 'utf8') === hash);
// join without re-encoding and add the soundtrack, once every segment and the audio are of this build
const mux = () => {
  const all = Array.from({ length: FRAMES / SEG }, (_, i) => i);
  if (!all.every(done) || !fs.existsSync(audioMark) || fs.readFileSync(audioMark, 'utf8') !== hash) return;
  fs.writeFileSync(path.join(DIR, 'list.txt'), all.map((i) => `file '${path.basename(segName(i))}'`).join('\n'));
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-threads', '8', '-f', 'concat', '-safe', '0', '-i', 'work/segments/list.txt', '-i', 'work/film-audio.wav',
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-profile:a', 'aac_low', '-b:a', '320k', '-ar', '48000', '-ac', '2',
    '-movflags', '+faststart', '-shortest', 'two-hundred-ms.mp4'], { cwd: ROOT, stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`mux failed (${r.status})`);
  console.log(`wrote two-hundred-ms.mp4 from build ${hash}`);
};
if (!pending.length && !wantAudio) { console.log('all segments are done'); mux(); process.exit(0); }

let sink = null;                           // where posted frames go
const server = http.createServer((req, res) => {
  if (req.method === 'POST') {
    const parts = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', async () => {
      try { await sink(Buffer.concat(parts), +new URL(req.url, 'http://x').searchParams.get('i')); res.writeHead(200); res.end('ok'); }
      catch (e) { res.writeHead(500); res.end(String(e)); }
    });
    return;
  }
  if (req.url.startsWith('/two-hundred-ms.html')) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(html); return; }
  res.writeHead(404); res.end();
});
let port = 0;
for (let k = 0; k < 20 && !port; k++) {
  const p = 40000 + Math.floor(Math.random() * 9999);
  try { await new Promise((ok, bad) => { server.once('error', bad); server.listen(p, '127.0.0.1', ok); }); port = p; } catch { /* busy */ }
}

const { ctx, page } = await launch({ profile: 'edge-capture', width: 1280, height: 720 });
// a shader that fails to build draws nothing and says so only in the console: never keep such frames
let broken = '';
// (a "Program Info Log" is only a compiler warning; a failed program says "Shader Error")
page.on('console', (m) => { if (/Shader Error|VALIDATE_STATUS|context lost/i.test(m.text())) broken ||= m.text().slice(0, 300); });
try {
  await page.goto(`http://127.0.0.1:${port}/two-hundred-ms.html?render=1&lazy=1&w=${W}&h=${H}&ss=${SS}`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
  await page.evaluate(() => window.ready);
  const gpu = await page.evaluate(() => window.gpuInfo());
  console.log(`GPU: ${gpu}`);
  if (!/RTX|NVIDIA/i.test(gpu)) throw new Error('not running on the discrete GPU');
  fs.writeFileSync(path.join(ROOT, 'work', 'gpu.txt'), gpu);

  if (wantAudio) {
    sink = async (buf) => {
      // interleaved float32 stereo at 48 kHz, wrapped as WAV
      const h = Buffer.alloc(44);
      h.write('RIFF', 0); h.writeUInt32LE(36 + buf.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
      h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24);
      h.writeUInt32LE(48000 * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(buf.length, 40);
      fs.writeFileSync(path.join(ROOT, 'work', 'film-audio.wav'), Buffer.concat([h, buf]));
    };
    const info = await page.evaluate(async () => {
      const a = await window.renderAudio();
      const out = new Float32Array(a.left.length * 2);
      for (let i = 0; i < a.left.length; i++) { out[2 * i] = a.left[i]; out[2 * i + 1] = a.right[i]; }
      await fetch('/audio', { method: 'POST', body: out });
      return { samples: a.left.length, sampleRate: a.sampleRate };
    });
    fs.writeFileSync(audioMark, hash);
    console.log(`audio from window.renderAudio(): ${info.samples} samples at ${info.sampleRate} Hz`);
  }

  let lastSeconds = 0;
  for (const i of pending) {
    const elapsed = (Date.now() - start) / 1000;
    // a turn must stay under about ten minutes: do not start a segment that would pass that
    if (elapsed > BUDGET + 60 || (lastSeconds && elapsed + lastSeconds * 1.2 > BUDGET + 110)) break;
    const skip = path.join(ROOT, 'work', 'skip.json');           // may be written while a turn is running
    if (fs.existsSync(skip) && JSON.parse(fs.readFileSync(skip, 'utf8')).includes(i)) continue;
    const t0 = Date.now();
    const tmp = path.join(DIR, `seg_${String(i).padStart(3, '0')}.part.mp4`);
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
      '-vf', 'vflip,scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p',
      '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '4.2', '-preset', 'slow', '-tune', 'film', '-crf', '15.5', '-pix_fmt', 'yuv420p',
      '-g', '60', '-bf', '3', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
      '-threads', '8', '-an', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    const closed = new Promise((ok, bad) => ff.on('close', (c) => (c === 0 ? ok() : bad(new Error(`ffmpeg exit ${c}`)))));
    // One frame may still be on its way here while the page renders the next. captureAt copies the
    // pixels into the request before it first yields, and frames are put back in order by number.
    let received = 0, next = i * SEG;
    const early = new Map();
    sink = async (buf, f) => {
      if (buf.length !== W * H * 4) throw new Error(`bad frame size ${buf.length}`);
      early.set(f, buf);
      let full = false;
      while (early.has(next)) {
        full = !ff.stdin.write(early.get(next));
        early.delete(next);
        next++;
        received++;
      }
      if (full) await new Promise((ok) => ff.stdin.once('drain', ok));
    };
    let slowest = 0, last = Date.now();
    const flying = [];
    const land = async () => {
      await flying.shift();
      slowest = Math.max(slowest, Date.now() - last);
      last = Date.now();
    };
    for (let f = i * SEG; f < (i + 1) * SEG; f++) {
      const p = page.evaluate(([t, url]) => window.captureAt(t, url), [f / FPS, `/frame?i=${f}`]);
      p.catch(() => {});                   // reported when its turn to be awaited comes
      flying.push(p);
      if (flying.length >= 2) await land();
    }
    while (flying.length) await land();
    ff.stdin.end();
    await closed;
    if (received !== SEG) throw new Error(`segment ${i}: ${received} frames`);
    if (broken) throw new Error(`segment ${i}: the page reported ${broken}`);
    fs.renameSync(tmp, segName(i));
    fs.writeFileSync(`${segName(i)}.ok`, JSON.stringify({ hash, frames: SEG }));
    lastSeconds = (Date.now() - t0) / 1000;
    console.log(`segment ${i} (${(i * SEG) / FPS}-${((i + 1) * SEG) / FPS} s): ${lastSeconds.toFixed(1)} s, slowest frame ${slowest} ms, ${(fs.statSync(segName(i)).size / 1e6).toFixed(1)} MB`);
  }
} finally {
  await ctx.close();
  server.close();
}
mux();

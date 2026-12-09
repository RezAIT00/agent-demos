// Renders the film from the-pilot.html, frame by frame, into resumable H.264 segments.
//   node tools/capture.mjs [--budget 600]        render missing segments (exit 2: more to do)
//   node tools/capture.mjs --audio               write cache/soundtrack.wav from renderAudio()
//   node tools/capture.mjs --check               same-time-twice determinism test
// Always run through the machine's GPU queue (D:/demos/_gpu/turn.mjs).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { ROOT, startServer, launch } from './common.mjs';

const FPS = 60, TOTAL = 2400, CHUNK = 240, W = 1080, H = 1350;
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const flag = (n) => process.argv.includes('--' + n);
const segDir = path.join(ROOT, 'cache', 'seg');
fs.mkdirSync(segDir, { recursive: true });

// a segment is only reused if it was rendered from this exact page
const stamp = crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, 'the-pilot.html'))).digest('hex').slice(0, 10);
const segPath = (c) => path.join(segDir, `seg_${String(c).padStart(2, '0')}_${stamp}.mp4`);
const frameCount = (f) => {
  try { return Number(execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', f]).toString().trim()); } catch { return -1; }
};
const done = (c) => fs.existsSync(segPath(c)) && frameCount(segPath(c)) === Math.min(CHUNK, TOTAL - c * CHUNK);
const chunks = [...Array(Math.ceil(TOTAL / CHUNK)).keys()];

let sink = null;
const { server, base } = await startServer(async (url, body) => { await sink(url, body); });
const { ctx, page, errors } = await launch('capture-profile');
let code = 0;
try {
  await page.goto(base + '/the-pilot.html?render=1');
  await page.waitForFunction(() => !!window.ready, null, { timeout: 90000 });
  await page.evaluate(() => window.ready);
  const info = await page.evaluate(() => window.engineInfo());
  console.log('GPU:', info.renderer, '| triangles', info.stats.tris);
  if (!/NVIDIA/i.test(info.renderer) || /SwiftShader|Basic Render|llvmpipe/i.test(info.renderer)) throw new Error('not on the real GPU');

  if (flag('audio')) {
    const got = {};
    sink = async (url, body) => { got[url.searchParams.get('ch')] = body; };
    const meta = await page.evaluate(async () => {
      const a = await window.renderAudio();
      await fetch('/audio?ch=l', { method: 'POST', body: a.left });
      await fetch('/audio?ch=r', { method: 'POST', body: a.right });
      return { rate: a.sampleRate, n: a.left.length, lufs: a.lufs };
    });
    const l = new Float32Array(got.l.buffer.slice(got.l.byteOffset, got.l.byteOffset + got.l.length));
    const r = new Float32Array(got.r.buffer.slice(got.r.byteOffset, got.r.byteOffset + got.r.length));
    const data = Buffer.alloc(l.length * 8);
    for (let i = 0; i < l.length; i++) { data.writeFloatLE(l[i], i * 8); data.writeFloatLE(r[i], i * 8 + 4); }
    const head = Buffer.alloc(44);
    head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16);
    head.writeUInt16LE(3, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(meta.rate, 24); head.writeUInt32LE(meta.rate * 8, 28);
    head.writeUInt16LE(8, 32); head.writeUInt16LE(32, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
    fs.writeFileSync(path.join(ROOT, 'cache', 'soundtrack.wav'), Buffer.concat([head, data]));
    console.log('soundtrack:', meta.n, 'samples at', meta.rate, 'Hz =', meta.n / meta.rate, 's, sha1', crypto.createHash('sha1').update(data).digest('hex').slice(0, 12));
  } else if (flag('check')) {
    const grab = async (t) => {
      let buf;
      sink = async (url, body) => { buf = body; };
      await page.evaluate(async (t) => { window.renderAt(t); await window.postFrame('/frame'); }, t);
      return buf;
    };
    const results = [];
    for (const t of [0, 12.5, 24.75, 31.2, 36.5]) {
      const a = await grab(t);
      await grab((t + 17.3) % 40); // render something else in between
      const b = await grab(t);
      let diff = 0, max = 0;
      for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); diff += d; if (d > max) max = d; }
      results.push({ t, identical: a.equals(b), meanAbsDiff: diff / a.length, maxDiff: max });
      console.log(JSON.stringify(results.at(-1)));
    }
    fs.writeFileSync(path.join(ROOT, 'cache', 'determinism.json'), JSON.stringify(results, null, 1));
  } else {
    const budget = Number(arg('budget', '600')) * 1000;
    const t0 = Date.now();
    let perChunk = 0;
    for (const c of chunks) {
      if (done(c)) continue;
      if (Date.now() - t0 + perChunk * 1.15 > budget) { code = 2; break; }
      const c0 = Date.now();
      const start = c * CHUNK, end = Math.min(start + CHUNK, TOTAL);
      const part = segPath(c) + '.part.mp4';
      const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
        '-vf', 'vflip,scale=in_range=pc:out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p',
        '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '16', '-g', '60', '-threads', '8',
        '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', part], { stdio: ['pipe', 'inherit', 'inherit'] });
      const closed = new Promise((res) => ff.on('close', res));
      sink = (url, body) => new Promise((res, rej) => {
        if (body.length !== W * H * 4) { rej(new Error('bad frame size ' + body.length)); return; }
        if (ff.stdin.write(body)) res(); else ff.stdin.once('drain', res);
      });
      for (let f = start; f < end; f++) {
        await page.evaluate(async (t) => { window.renderAt(t); await window.postFrame('/frame'); }, f / FPS);
        if (errors.length) throw new Error('page error: ' + errors[0]);
      }
      ff.stdin.end();
      const rc = await closed;
      if (rc !== 0) throw new Error('ffmpeg exit ' + rc);
      fs.renameSync(part, segPath(c));
      perChunk = Date.now() - c0;
      console.log(`segment ${c} (frames ${start}-${end - 1}) in ${(perChunk / 1000).toFixed(0)} s, ${(fs.statSync(segPath(c)).size / 1e6).toFixed(1)} MB`);
    }
    const left = chunks.filter((c) => !done(c));
    console.log('remaining segments:', left.join(',') || 'none');
    if (left.length) code = 2;
    else fs.writeFileSync(path.join(segDir, 'list.txt'), chunks.map((c) => `file '${segPath(c).replace(/\\/g, '/')}'`).join('\n') + '\n');
  }
} catch (e) {
  console.log('FAILED', e.message);
  code = 1;
} finally {
  await ctx.close();
  server.close();
  process.exitCode = code;
}

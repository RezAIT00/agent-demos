// Render the film frame by frame from the built page and pipe raw pixels into ffmpeg.
// Resumable: the film is cut into 300-frame segments; each run renders missing segments until its
// time budget is spent, then stops cleanly so the next queue turn can carry on.
//   node tools/capture.mjs [--budget=470] [--ss=1.5] [--only=a,b]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { open, ROOT } from './browser.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const BUDGET = +(args.budget || 470) * 1000;
const SS = +(args.ss || 1.5);
const W = 1920, H = 1080, FPS = 60, TOTAL = 6000, SEG = 300;
const DIR = path.join(ROOT, '.tmp', 'chunks');
fs.mkdirSync(DIR, { recursive: true });
const segFile = (i) => path.join(DIR, `seg_${String(i).padStart(2, '0')}.mp4`);
const only = args.only ? args.only.split(',').map(Number) : null;
const todo = [];
for (let i = 0; i < TOTAL / SEG; i++) if (only ? only.includes(i) : !fs.existsSync(segFile(i))) todo.push(i);
if (!todo.length) { console.log('nothing to render: all segments present'); process.exit(0); }

let ff = null; // the encoder for the segment in flight
const handler = (req, res) => {
  if (req.method !== 'POST' || !req.url.startsWith('/frame')) return false;
  const parts = [];
  req.on('data', (d) => parts.push(d));
  req.on('end', () => {
    const buf = Buffer.concat(parts);
    if (buf.length !== W * H * 4) { res.writeHead(500); res.end('bad size ' + buf.length); return; }
    const done = () => { res.writeHead(200); res.end('ok'); };
    if (ff.stdin.write(buf)) done(); else ff.stdin.once('drain', done);
  });
  return true;
};

const start = Date.now();
const { page, errors, close } = await open({ query: `?render=1&w=${W}&h=${H}&ss=${SS}`, width: W, height: H, profile: 'profile-capture', handler, quiet: true });
let failed = false;
try {
  await page.evaluate(() => window.ready.then(() => 1));
  const gpu = await page.evaluate(() => { const gl = window.__app.pipeline.r.getContext(); return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); });
  console.log('gpu:', gpu);
  if (!/NVIDIA|AMD|Radeon|Intel/i.test(gpu) || /SwiftShader|llvmpipe|Basic Render/i.test(gpu)) throw new Error('not a real GPU: ' + gpu);
  let segSeconds = 0;
  for (const s of todo) {
    // stop while there is still room for one more segment
    if (Date.now() - start + segSeconds * 1250 > BUDGET && segSeconds > 0) break;
    const t0 = Date.now();
    const part = segFile(s).replace(/\.mp4$/, '.part.mp4');
    ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
      '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
      '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '15.5', '-pix_fmt', 'yuv420p', '-g', '120', '-threads', '8',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', part], { stdio: ['pipe', 'inherit', 'inherit'] });
    const exited = new Promise((resolve) => ff.on('close', resolve));
    for (let f = s * SEG; f < (s + 1) * SEG; f++) {
      // if the queue runner that owns this turn is gone, stop rather than render unqueued
      try { process.kill(process.ppid, 0); } catch { console.error('queue runner gone; stopping'); process.exit(3); }
      await page.evaluate(async ({ f, W, H }) => {
        window.renderAt(f / 60);
        const r = window.__app.pipeline.r, gl = r.getContext();
        r.setRenderTarget(null);
        const buf = window.__px || (window.__px = new Uint8Array(W * H * 4));
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        const res = await fetch('/frame', { method: 'POST', body: buf });
        if (!res.ok) throw new Error(await res.text());
      }, { f, W, H });
      if (f % 100 === 99) console.log(`segment ${s}: frame ${f} (${((Date.now() - t0) / (f - s * SEG + 1)).toFixed(0)} ms/frame)`);
    }
    ff.stdin.end();
    const code = await exited;
    if (code !== 0) throw new Error('ffmpeg exited ' + code);
    fs.renameSync(part, segFile(s));
    segSeconds = (Date.now() - t0) / 1000;
    console.log(`segment ${s} done in ${segSeconds.toFixed(0)} s, ${(fs.statSync(segFile(s)).size / 1e6).toFixed(1)} MB`);
  }
} catch (e) {
  failed = true;
  console.error(e.message);
  if (ff) ff.stdin.destroy();
} finally {
  const bad = errors.filter((e) => !/X3595|GPU stall/.test(e));
  if (bad.length) console.log('page errors:', bad.slice(0, 5));
  await close();
}
const left = [];
for (let i = 0; i < TOTAL / SEG; i++) if (!fs.existsSync(segFile(i))) left.push(i);
console.log('segments left:', left.length, left.join(','));
process.exit(failed ? 1 : 0);

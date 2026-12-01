// Deterministic offline render of worlds.html -> worlds.mp4 (+ stills/).
//   node capture.mjs            full 2400-frame video and the stills
//   node capture.mjs stills     stills only
// Every frame is produced by window.renderAt(t) in headless Edge on the real GPU,
// supersampled 2x (3840x2160) inside the page, read back as raw RGBA and piped
// straight into ffmpeg.  Nothing is screen-recorded.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { serve, open, ROOT } from './work/harness.mjs';

const W = 1920, H = 1080, SS = 2, FPS = 60, SECONDS = 40, FRAMES = FPS * SECONDS;
const OUT = join(ROOT, 'worlds.mp4');
const STILLS = [
  ['00_outer_globe_in_the_void', 1.9],
  ['01_far_future', 4.75],
  ['02_modern_day', 12.15],
  ['03_industrial_1890', 21.9],
  ['04_medieval', 28.45],
  ['05_stone_age', 35.1],
  ['06_final_frame_handprint', 40.0],
  ['transition_A_future_to_modern', 10.72],
  ['transition_B_medieval_to_stone_age', 31.78]
];

const mode = process.argv[2] || 'all';
let ff = null, received = 0;
const { server, port } = await serve(async (buf) => {
  if (buf.length !== W * H * 4) throw new Error('bad frame size ' + buf.length);
  received++;
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
});
const t0 = Date.now();
const { browser, page, errors, gpu } = await open(port, { w: W, h: H, ss: SS, quiet: true });
console.log('WebGL renderer:', gpu);
console.log('scene boot', ((Date.now() - t0) / 1000).toFixed(1), 's');

mkdirSync(join(ROOT, 'stills'), { recursive: true });
for (const [name, t] of STILLS) {
  const url = await page.evaluate((t) => { window.renderAt(t); return document.getElementById('c').toDataURL('image/png'); }, t);
  writeFileSync(join(ROOT, 'stills', name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
}
console.log('stills written:', STILLS.length);

if (mode !== 'stills') {
  ff = spawn('ffmpeg', ['-y', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-vf', 'vflip,scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p',
    '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-frames:v', String(FRAMES), '-an', '-movflags', '+faststart', OUT], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => ff.on('close', (c) => (c === 0 ? ok() : no(new Error('ffmpeg exit ' + c)))));
  const r0 = Date.now();
  page.on('console', (m) => { if (m.text().startsWith('frame ')) console.log(m.text(), `(${((Date.now() - r0) / 1000).toFixed(0)}s)`); });
  await page.evaluate(async ({ FRAMES, FPS, W, H }) => {
    const gl = document.getElementById('c').getContext('webgl2');
    const px = new Uint8Array(W * H * 4);
    for (let i = 0; i < FRAMES; i++) {
      window.renderAt(i / FPS);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const res = await fetch('/frame?i=' + i, { method: 'POST', body: px });
      if (!res.ok) throw new Error('upload failed at ' + i);
      if (i % 240 === 0) console.log('frame ' + i);
    }
    if (gl.isContextLost()) throw new Error('WebGL context lost');
  }, { FRAMES, FPS, W, H });
  ff.stdin.end();
  await done;
  console.log('frames piped:', received, '| render + encode', ((Date.now() - r0) / 1000).toFixed(0), 's');
  console.log('worlds.mp4', (statSync(OUT).size / 1048576).toFixed(1), 'MiB');
}
const real = errors.filter((e) => !/favicon|404/.test(e));
if (real.length) console.log('page errors/warnings:', real.slice(0, 5));
await browser.close(); server.close();

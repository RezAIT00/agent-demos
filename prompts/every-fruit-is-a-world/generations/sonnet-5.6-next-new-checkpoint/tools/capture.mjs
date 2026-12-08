// Offline capture: drive Edge on the real GPU, call renderAt() for every frame, pipe raw RGBA into ffmpeg.
// Resumable: the film is cut into segments; finished segments are skipped. Never screen-records, never writes raw frames.
//
//   node tools/capture.mjs --spp 24 --budget 540            render segments until done or out of budget
//   node tools/capture.mjs --mux                            concat segments + soundtrack into the mp4 (after all exist)
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { ROOT, serve, launch, openFilm } from './lib.mjs';

const argv = process.argv.slice(2);
const arg = (name, def) => { const i = argv.indexOf('--' + name); return i < 0 ? def : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : '1'); };
const W = 1080, H = 1350, FPS = 60, FRAMES = 2400;
const SPP = Number(arg('spp', 24)), SS = Number(arg('ss', 1.5)), SEG = Number(arg('seg', 100)), BUDGET = Number(arg('budget', 540)), CRF = Number(arg('crf', 15));
const DIR = path.join(ROOT, 'work', 'cap');
fs.mkdirSync(DIR, { recursive: true });
const NSEG = Math.ceil(FRAMES / SEG);
const segPath = (k) => path.join(DIR, `seg_${String(k).padStart(3, '0')}.mp4`);
// --only a,b,c limits this run to those segments (lets two queued runs never touch the same file)
const ONLY = String(arg('only', '')).split(',').filter(Boolean).map(Number);
// --later a,b,c renders those segments after all the others
const LATER = String(arg('later', '')).split(',').filter(Boolean).map(Number);
const todo = () => Array.from({ length: NSEG }, (_, k) => k).filter((k) => !fs.existsSync(segPath(k))).sort((a, b) => (LATER.includes(a) - LATER.includes(b)) || a - b);
const OUT = path.join(ROOT, 'every-fruit-is-a-world.mp4');

function mux() {
  if (todo().length) throw new Error(`segments missing: ${todo().join(',')}`);
  const list = path.join(DIR, 'list.txt');
  fs.writeFileSync(list, Array.from({ length: NSEG }, (_, k) => `file '${segPath(k).replace(/\\/g, '/')}'`).join('\n'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', '8', '-f', 'concat', '-safe', '0', '-i', list, '-i', path.join(DIR, 'audio.wav'),
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
    // tag primaries, transfer and matrix as BT.709 in the H.264 stream itself (lossless rewrite of its header)
    '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0',
    '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-ac', '2', '-t', '40', '-movflags', '+faststart+write_colr', OUT], { stdio: 'inherit' });
  // a stream copy cannot set the container's colour box: write BT.709 (1, 1, 1) into it in place
  const head = Buffer.alloc(2e6), fd = fs.openSync(OUT, 'r+');
  fs.readSync(fd, head, 0, head.length, 0);
  const at = head.indexOf('colrnclx');
  if (at < 0) throw new Error('no colr box found');
  const tags = Buffer.from([0, 1, 0, 1, 0, 1]);
  fs.writeSync(fd, tags, 0, tags.length, at + 8);
  fs.closeSync(fd);
  console.log('wrote', OUT, (fs.statSync(OUT).size / 1e6).toFixed(1), 'MB');
}

if (arg('mux')) { mux(); process.exit(0); }

const started = Date.now();
const elapsed = () => (Date.now() - started) / 1000;
let sink = null;                       // ffmpeg stdin of the segment being rendered
const { server, url } = await serve(async (u, body) => {
  if (u.pathname === '/frame') {
    if (!sink.stdin.write(body)) await new Promise((ok) => sink.stdin.once('drain', ok));
  } else if (u.pathname === '/save') {
    fs.writeFileSync(path.join(DIR, path.basename(u.searchParams.get('name'))), body);
  }
});
const { ctx, page } = await launch({ width: W, height: H, profile: 'edge-capture' });
try {
  await openFilm(page, url, `render=1&spp=${SPP}&ss=${SS}&w=${W}&h=${H}`);
  const info = await page.evaluate(() => window.gpuInfo);
  console.log(`GPU: ${info}; ${W}x${H} from ${Math.round(W * SS)}x${Math.round(H * SS)}, ${SPP} sub-frames, CRF ${CRF}`);
  if (!/NVIDIA|AMD|Radeon/i.test(info) || /SwiftShader|Basic Render|llvmpipe/i.test(info)) throw new Error('not on the discrete GPU: ' + info);
  if (!fs.existsSync(path.join(DIR, 'audio.wav'))) {
    await page.evaluate(async () => {
      const a = await window.renderAudio();
      const n = a.left.length, buf = new ArrayBuffer(44 + n * 8), v = new DataView(buf);
      const tag = (o, s) => { for (let i = 0; i < 4; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      tag(0, 'RIFF'); v.setUint32(4, 36 + n * 8, true); tag(8, 'WAVE'); tag(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 3, true); v.setUint16(22, 2, true);
      v.setUint32(24, a.sampleRate, true); v.setUint32(28, a.sampleRate * 8, true); v.setUint16(32, 8, true); v.setUint16(34, 32, true); tag(36, 'data'); v.setUint32(40, n * 8, true);
      for (let i = 0; i < n; i++) { v.setFloat32(44 + i * 8, a.left[i], true); v.setFloat32(48 + i * 8, a.right[i], true); }
      await fetch('/save?name=audio.wav', { method: 'POST', body: buf });
    });
    console.log('soundtrack saved from renderAudio()');
  }
  let perSeg = 0;
  for (const k of todo().filter((k) => !ONLY.length || ONLY.includes(k))) {
    // do not start a segment that would run past the budget
    if (perSeg && elapsed() + perSeg * 1.15 > BUDGET) break;
    const a = k * SEG, b = Math.min(FRAMES, a + SEG), tmp = segPath(k).replace('.mp4', '.part.mp4');
    const s0 = Date.now();
    sink = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0',
      '-vf', 'vflip,scale=in_range=pc:out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
      '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', String(CRF), '-g', '60', '-threads', '8',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => sink.on('close', (c) => (c === 0 ? ok() : no(new Error('ffmpeg exit ' + c)))));
    for (let i = a; i < b; i++) {
      await page.evaluate(async (i) => {
        window.renderAt(i / 60);                       // runs while the previous frame is still uploading
        const gl = window.filmInternals.film.gl;
        const buf = window.__px || (window.__px = new Uint8Array(1080 * 1350 * 4));
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, 1080, 1350, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        await window.__sent;                           // one upload in flight at a time, so frames stay in order
        window.__sent = fetch('/frame', { method: 'POST', body: buf });   // fetch copies the bytes now
      }, i);
      if (elapsed() > 780) throw new Error('turn too long, segment abandoned');
    }
    await page.evaluate(async () => { await window.__sent; });
    sink.stdin.end();
    await done;
    fs.renameSync(tmp, segPath(k));
    perSeg = (Date.now() - s0) / 1000;
    console.log(`segment ${k + 1}/${NSEG} (frames ${a}-${b - 1}) in ${perSeg.toFixed(0)} s, ${(perSeg / (b - a)).toFixed(2)} s/frame`);
  }
} finally {
  await ctx.close();
  server.close();
}
const left = todo();
console.log(left.length ? `REMAINING ${left.length} of ${NSEG} segments` : 'ALL SEGMENTS RENDERED');

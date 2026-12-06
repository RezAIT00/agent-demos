// Video render, one resumable chunk per call (run each call through the gpu-turns queue):
//
//   node tools/render.mjs <first> <last>   frames first..last-1 -> segments/seg_<first>.mp4
//   node tools/render.mjs --join           concatenate the segments into world-slices-xl.mp4
//   node tools/render.mjs --verify         check that renderAt(t) is deterministic
//
// Every frame is window.renderAt(frame / 30) in the installed Chrome on the real GPU. The page
// renders it at 3840x2160 and filters it down to 1920x1080 on the GPU; the pixels are read back,
// posted to a local server as raw RGBA and piped straight into ffmpeg (libx264, High, CRF 16).
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, renameSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, startServer, launch, openPage } from './lib.mjs';

const W = 1920, H = 1080, FPS = 30, TOTAL = 3000;
const SEG = join(ROOT, 'segments');
const OUT = join(ROOT, 'world-slices-xl.mp4');
const name = (first) => join(SEG, `seg_${String(first).padStart(4, '0')}.mp4`);
const frames = (file) => +execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file]).toString().trim();

if (process.argv[2] === '--join') {
  const files = readdirSync(SEG).filter((f) => /^seg_\d{4}\.mp4$/.test(f)).sort();
  const total = files.reduce((n, f) => n + frames(join(SEG, f)), 0);
  if (total !== TOTAL) throw new Error(`segments hold ${total} frames, need ${TOTAL}`);
  const list = join(SEG, 'list.txt');
  writeFileSync(list, files.map((f) => `file '${f}'`).join('\n'));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
  console.log(`joined ${files.length} segments, ${frames(OUT)} frames -> ${OUT}`);
  process.exit(0);
}

let sink = null;
const handler = (req, res) => {
  if (req.method !== 'POST' || !req.url.startsWith('/frame')) return false;
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => { sink(Buffer.concat(chunks), () => { res.writeHead(200); res.end('ok'); }); });
  return true;
};

const { server, url } = await startServer(handler);
const { context, close } = await launch();
try {
  const { page, errors } = await openPage(context, `${url}/world-slices-xl.html?render=1`, { log: false });
  const gpu = await page.evaluate(() => window.GPU);
  console.log(`GPU: ${gpu}`);
  if (!/NVIDIA|AMD|Radeon|Arc/i.test(gpu) || /SwiftShader|llvmpipe|Basic Render/i.test(gpu)) throw new Error('not running on the real GPU');

  const capture = (t) => page.evaluate(async ([time, w, h]) => {
    const gl = document.getElementById('c').getContext('webgl2');
    window.renderAt(time);
    const px = (window.__px ||= new Uint8Array(w * h * 4));
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const r = await fetch('/frame', { method: 'POST', body: px });
    if (!r.ok) throw new Error('frame upload failed');
  }, [t, W, H]);

  if (process.argv[2] === '--verify') {
    const kept = {};
    let last = null;
    sink = (buf, done) => { last = Buffer.from(buf); done(); };
    const times = [0, 9.5, 27, 43.2, 54.1, 62.4, 73.5, 84.3, 92.2, 99.9];
    for (const t of times) { await capture(t); kept[t] = last; }
    let same = 0;
    for (const t of [...times].reverse()) {
      await capture(t);
      const ref = kept[t];
      let pixels = 0, worst = 0;
      for (let i = 0; i < last.length; i += 4) {
        const d = Math.max(Math.abs(last[i] - ref[i]), Math.abs(last[i + 1] - ref[i + 1]), Math.abs(last[i + 2] - ref[i + 2]));
        if (d) { pixels++; if (d > worst) worst = d; }
      }
      if (!pixels) same++;
      console.log(`  t=${String(t).padEnd(5)} ${pixels ? `${pixels} of ${W * H} pixels differ, by at most ${worst}/255` : 'identical'}`);
    }
    console.log(`deterministic: ${same}/${times.length} frames bit-identical when re-rendered out of order`);
  } else {
    const first = +process.argv[2], end = +process.argv[3];
    mkdirSync(SEG, { recursive: true });
    const part = name(first) + '.part';
    rmSync(part, { force: true });
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
      '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
      // quality-targeted, with the rate capped inside what High profile level 4.2 allows
      '-c:v', 'libx264', '-threads', '8', '-preset', 'slow', '-crf', '16', '-maxrate', '60M', '-bufsize', '75M', '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p', '-g', '60',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-an', '-f', 'mp4', part], { stdio: ['pipe', 'inherit', 'inherit'] });
    const finished = new Promise((resolve, reject) => ff.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)))));
    sink = (buf, done) => {
      if (buf.length !== W * H * 4) throw new Error(`short frame: ${buf.length}`);
      if (ff.stdin.write(buf)) done();
      else ff.stdin.once('drain', done);
    };
    const t0 = Date.now();
    for (let f = first; f < end; f++) {
      await capture(f / FPS);
      if ((f - first) % 100 === 99) console.log(`  frame ${f + 1}  ${((Date.now() - t0) / (f - first + 1)).toFixed(0)} ms/frame`);
    }
    ff.stdin.end();
    await finished;
    const got = frames(part);
    if (got !== end - first) throw new Error(`segment has ${got} frames, expected ${end - first}`);
    rmSync(name(first), { force: true });
    renameSync(part, name(first));
    console.log(`segment ${first}..${end - 1} done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  const bad = errors.filter((e) => !/X4000/.test(e));
  if (bad.length) console.log('page problems:', bad.slice(0, 5));
} finally {
  await close();
  server.close();
}

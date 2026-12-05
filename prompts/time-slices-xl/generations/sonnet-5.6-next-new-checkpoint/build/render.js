// Final capture. Each run renders one resumable chunk of the film: headless Chrome
// draws t = frame / 30 with window.renderAt, raw frames are POSTed back to this
// process and piped into ffmpeg. No screen recording.
//   node render.js --chunk=0 [--size=250 --dsf=1.5 --crf=16]
//   node render.js --join            (concatenate the chunks and verify)
//   node render.js --status
// Run every invocation through the machine's GPU queue (see NOTES.md).
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const puppeteer = require('puppeteer-core');
const { serve, launchArgs, CHROME } = require('./common.js');

const root = path.resolve(__dirname, '..');
const work = path.join(root, '_work');
const dir = path.join(work, 'render');
const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? '1']; }));

const FPS = 30, TOTAL = 3000;
const SIZE = +(args.size || 250);
const DSF = +(args.dsf || 1.5);
const CRF = +(args.crf || 16);
const THREADS = '8';
const chunks = Math.ceil(TOTAL / SIZE);
const range = (c) => [c * SIZE, Math.min(TOTAL, (c + 1) * SIZE)];
const chunkFile = (c) => path.join(dir, `chunk_${String(c * SIZE).padStart(4, '0')}.mp4`);

function frameCount(file) {
  if (!fs.existsSync(file)) return 0;
  try {
    return +execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file]).toString().trim().split(',')[0];
  } catch {
    return 0;
  }
}
const done = (c) => frameCount(chunkFile(c)) === range(c)[1] - range(c)[0];

async function renderChunk(c) {
  const [from, to] = range(c);
  fs.mkdirSync(dir, { recursive: true });
  if (done(c)) return console.log(`chunk ${c} already complete`);
  const out = chunkFile(c), part = out.replace('.mp4', '.part.mp4');
  const t0 = Date.now();
  let ff = null, ffDone = null, received = 0;
  const onPost = (req, res) => {
    const bits = [];
    req.on('data', (d) => bits.push(d));
    req.on('end', async () => {
      try {
        const frame = Buffer.concat(bits);
        if (!ff.stdin.write(frame)) await new Promise((r) => ff.stdin.once('drain', r));
        received++;
        res.writeHead(200);
        res.end();
      } catch (e) {
        res.writeHead(500);
        res.end(String(e));
      }
    });
  };
  const { server, port } = await serve(root, onPost);
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    userDataDir: path.join(work, 'chrome-profile-render'),
    protocolTimeout: 900000,
    args: [...launchArgs, '--window-size=1920,1170'],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: DSF });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${port}/time-slices-xl.html?render=1`, { waitUntil: 'load' });
    await page.evaluate(() => window.ready);
    const info = await page.evaluate(() => {
      const gl = window.__world.renderer.getContext();
      const e = gl.getExtension('WEBGL_debug_renderer_info');
      return { gpu: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown', w: gl.drawingBufferWidth, h: gl.drawingBufferHeight };
    });
    console.log(`gpu: ${info.gpu}`);
    console.log(`drawing buffer ${info.w}x${info.h}, downscaled to 1920x1080`);
    if (!/NVIDIA|RTX|Radeon|AMD/i.test(info.gpu) || /SwiftShader|Basic Render/i.test(info.gpu)) throw new Error('not running on the real GPU');

    ff = spawn('ffmpeg', [
      '-y', '-v', 'error',
      '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${info.w}x${info.h}`, '-r', String(FPS), '-i', '-',
      '-filter_threads', '4',
      '-vf', 'vflip,scale=1920:1080:flags=lanczos+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', String(CRF), '-profile:v', 'high', '-pix_fmt', 'yuv420p',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
      '-threads', THREADS, '-r', String(FPS), '-an', part,
    ], { stdio: ['pipe', 'inherit', 'inherit'] });
    ffDone = new Promise((resolve) => ff.on('close', resolve));
    ff.stdin.on('error', (e) => errors.push(`ffmpeg pipe: ${e.message}`));

    await page.evaluate(() => {
      window.__send = async (t) => {
        window.renderAt(t);
        const gl = window.__world.renderer.getContext();
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        const px = window.__px || (window.__px = new Uint8Array(w * h * 4));
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (gl.isContextLost()) throw new Error('WebGL context lost');
        const r = await fetch('/frame', { method: 'POST', body: px });
        if (!r.ok) throw new Error(`frame upload failed: ${await r.text()}`);
      };
    });
    // draw (and discard) the frame before the chunk so everything is warm
    await page.evaluate((t) => window.renderAt(t), Math.max(0, from - 1) / FPS);
    for (let f = from; f < to; f++) {
      await page.evaluate((t) => window.__send(t), f / FPS);
      if (errors.length) throw new Error(errors.join('; '));
      if ((f - from) % 50 === 49) console.log(`chunk ${c}: ${f - from + 1}/${to - from} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
    ff.stdin.end();
    const code = await ffDone;
    if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
  } catch (e) {
    if (ff && ff.exitCode === null) ff.kill();
    throw e;
  } finally {
    await browser.close();
    server.close();
  }
  const n = frameCount(part);
  if (n !== to - from) throw new Error(`chunk ${c}: ${n} frames written, expected ${to - from} (received ${received})`);
  fs.renameSync(part, out);
  console.log(`chunk ${c} complete: frames ${from}-${to - 1} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

function join() {
  for (let c = 0; c < chunks; c++) if (!done(c)) throw new Error(`chunk ${c} is missing or incomplete`);
  const list = path.join(dir, 'list.txt');
  fs.writeFileSync(list, Array.from({ length: chunks }, (_, c) => `file '${chunkFile(c).replace(/\\/g, '/')}'`).join('\n'));
  const out = path.join(root, 'time-slices-xl.mp4');
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', '-threads', THREADS, out], { stdio: 'inherit' });
  console.log(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,profile,pix_fmt,width,height,r_frame_rate,nb_read_frames:format=duration,size', '-of', 'default=nw=1', out]).toString());
  const check = execFileSync('ffmpeg', ['-v', 'error', '-threads', THREADS, '-i', out, '-f', 'null', '-'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
  console.log(`decode check: ${check.trim() || 'clean'}`);
}

(async () => {
  if (args.status) {
    for (let c = 0; c < chunks; c++) console.log(`chunk ${c} [${range(c).join('-')}): ${done(c) ? 'done' : 'missing'}`);
  } else if (args.join) join();
  else await renderChunk(+args.chunk);
})().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});

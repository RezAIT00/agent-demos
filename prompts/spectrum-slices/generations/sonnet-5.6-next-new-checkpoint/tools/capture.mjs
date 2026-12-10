// Frame capture. Always run through the GPU queue, one chunk per turn:
//   node D:/demos/_gpu/turn.mjs --name spectrum-slices -- node tools/capture.mjs --from 0 --to 240
// Renders frames [from, to) at t = frame/60 through window.renderAt, reads the canvas back
// and pipes raw pixels into ffmpeg. The segment appears only when every frame arrived.
//   --probe 0,600,0     render those frames, print time and a pixel hash (determinism check)
//   --audio             write window.renderAudio() to capture/audio.f32 (interleaved stereo)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { ROOT, serve, openEdge } from './browser.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : def; };
const has = (name) => process.argv.includes('--' + name);
const W = 1080, H = 1350, FPS = 60;
const samples = +arg('samples', 16), scale = +arg('scale', 1.5), crf = arg('crf', '16');
const dir = path.resolve(ROOT, arg('dir', 'capture'));
fs.mkdirSync(dir, { recursive: true });
// A finished segment is never rendered twice (delete it, or pass --force, to render it again).
// A turn that finds its own segment done can instead render the one named in capture/redo.txt.
let from = +arg('from', 0), to = +arg('to', 2400), joinAfter = false;
if (!has('probe') && !has('audio') && !has('force')) {
  const done = path.join(dir, `seg_${String(from).padStart(5, '0')}.mp4`);
  const redo = path.join(dir, 'redo.txt');
  if (fs.existsSync(done) && fs.existsSync(redo)) {
    from = +fs.readFileSync(redo, 'utf8').trim(); to = from + 400; joinAfter = true;
    fs.rmSync(redo);
    const stale = path.join(dir, `seg_${String(from).padStart(5, '0')}.mp4`);
    if (fs.existsSync(stale)) fs.renameSync(stale, stale.replace('.mp4', '.old.mp4'));
    console.log('rendering again from frame', from);
  } else if (fs.existsSync(done)) {
    console.log('already rendered', path.basename(done));
    // if every segment is there and the film is older than any of them, this turn joins them
    const film = path.join(ROOT, 'spectrum-slices.mp4');
    const parts = [0, 400, 800, 1200, 1600, 2000].map((f) => path.join(dir, `seg_${String(f).padStart(5, '0')}.mp4`)).concat(path.join(dir, 'audio.f32'));
    if (parts.every((p) => fs.existsSync(p))) {
      const built = fs.existsSync(film) ? fs.statSync(film).mtimeMs : 0;
      const asked = path.join(dir, 'remux.txt');            // or because a re-join was asked for
      if (fs.existsSync(asked) || parts.some((p) => fs.statSync(p).mtimeMs > built)) { fs.rmSync(asked, { force: true }); await import('./mux.mjs'); }
    }
    process.exit(0);
  }
}

let sink = null;                       // receives the next posted body
const { server, port } = await serve((req, res) => {
  const parts = [];
  req.on('data', (d) => parts.push(d));
  req.on('end', () => { const done = () => { res.writeHead(200); res.end(); }; sink(Buffer.concat(parts), done); });
});
const { context, page, logs } = await openEdge({ profile: 'edge-capture' });
let code = 0;
try {
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/spectrum-slices.html?render=1&samples=${samples}&scale=${scale}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 60000 });
  await page.evaluate(() => window.ready);
  const gpu = (await page.evaluate(() => window.filmInfo())).renderer;
  console.log('ready in', ((Date.now() - t0) / 1000).toFixed(1), 's on', gpu);
  if (!/NVIDIA/i.test(gpu)) throw new Error('not rendering on the real GPU: ' + gpu);

  // render one frame in the page and post its raw RGBA (bottom row first) back here
  const grab = (frame) => new Promise((resolve, reject) => {
    sink = (buf, done) => { resolve({ buf, done }); };
    page.evaluate(async ({ t, W, H }) => {
      window.renderAt(t);
      const gl = window.__film.renderer.getContext();
      const px = window.__px || (window.__px = new Uint8Array(W * H * 4));
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      await fetch('/frame', { method: 'POST', body: px });
    }, { t: frame / FPS, W, H }).catch(reject);
  });

  if (has('probe')) {
    for (const f of arg('probe').split(',').map(Number)) {
      const s = Date.now();
      const { buf, done } = await grab(f);
      done();
      console.log('frame', f, ((Date.now() - s) / 1000).toFixed(2), 's', crypto.createHash('sha1').update(buf).digest('hex'), 'bytes', buf.length);
    }
    try { console.log('gpu memory', execFileSync('nvidia-smi', ['--query-gpu=memory.used,temperature.gpu', '--format=csv,noheader']).toString().trim()); } catch (e) { /* no smi */ }
    // the page's own soundtrack, hashed against the samples that were muxed
    const body = new Promise((resolve) => { sink = (buf, done) => { done(); resolve(buf); }; });
    await page.evaluate(async () => {
      const a = await window.renderAudio();
      const x = new Float32Array(a.left.length * 2);
      for (let i = 0; i < a.left.length; i++) { x[2 * i] = a.left[i]; x[2 * i + 1] = a.right[i]; }
      await fetch('/audio', { method: 'POST', body: x });
    });
    const sha = (b) => crypto.createHash('sha1').update(b).digest('hex');
    console.log('renderAudio', sha(await body), 'audio.f32', sha(fs.readFileSync(path.join(dir, 'audio.f32'))));
  } else if (has('audio')) {
    const hash = [];
    for (let pass = 0; pass < 2; pass++) {
      const body = new Promise((resolve) => { sink = (buf, done) => { done(); resolve(buf); }; });
      const info = await page.evaluate(async () => {
        const a = await window.renderAudio();
        const n = a.left.length, x = new Float32Array(n * 2);
        for (let i = 0; i < n; i++) { x[2 * i] = a.left[i]; x[2 * i + 1] = a.right[i]; }
        await fetch('/audio', { method: 'POST', body: x });
        return { n, rate: a.sampleRate };
      });
      const buf = await body;
      hash.push(crypto.createHash('sha1').update(buf).digest('hex'));
      if (!pass) fs.writeFileSync(path.join(dir, 'audio.f32'), buf);
      console.log('audio pass', pass, info.n, 'samples at', info.rate, hash[pass]);
      if (!pass) {                       // a fresh page must compose the identical track
        await page.reload({ waitUntil: 'load' });
        await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 60000 });
        await page.evaluate(() => window.ready);
      }
    }
    if (hash[0] !== hash[1]) throw new Error('renderAudio is not deterministic');
  } else {
    // a shader that failed to compile would still "render": stop before writing a bad segment
    const first = await grab(from);
    first.done();
    const broken = logs.filter((l) => /Shader Error|VALIDATE_STATUS|\[pageerror\]/.test(l));
    if (broken.length) throw new Error('page errors: ' + broken[0].slice(0, 900));
    const name = `seg_${String(from).padStart(5, '0')}.mp4`;
    const out = path.join(dir, name), tmp = out + '.part.mp4';
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
      '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
      '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', crf, '-g', '60', '-threads', '8',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
      '-video_track_timescale', '60000', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    const closed = new Promise((resolve) => ff.on('close', resolve));
    const start = Date.now();
    for (let f = from; f < to; f++) {
      const { buf, done } = await grab(f);
      if (buf.length !== W * H * 4) throw new Error('short frame ' + f);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      done();
      if ((f - from) % 30 === 29 || f === to - 1) console.log('frame', f + 1, '/', to, ((Date.now() - start) / (f - from + 1) / 1000).toFixed(2), 's each');
    }
    ff.stdin.end();
    const status = await closed;
    if (status !== 0) throw new Error('ffmpeg exited ' + status);
    fs.renameSync(tmp, out);
    console.log('wrote', name, (fs.statSync(out).size / 1e6).toFixed(1), 'MB');
  }
} catch (e) {
  code = 1;
  console.log('FAILED', e.message);
} finally {
  const bad = logs.filter((l) => l.includes('[error]') || l.includes('[pageerror]'));
  if (bad.length) console.log([...new Set(bad)].slice(0, 10).map((s) => s.slice(0, 600)).join('\n'));
  await context.close();
  server.close();
}
if (joinAfter && code === 0) await import('./mux.mjs');
process.exit(code);

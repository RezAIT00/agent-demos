// Deterministic frame-by-frame capture of battle.html through window.renderAt(t),
// piped as raw pixels into ffmpeg.  The film is encoded in short segments so a
// run can be resumed, then the segments are joined without re-encoding.
//
//   node tools/render.mjs --preview                    960x540, 30 fps, no accumulation
//   node tools/render.mjs [--out battle.mp4]           1920x1080, 60 fps, film quality
//   options: --from s --to s --chunk s --resume --no-build --no-mux --wav battle.wav
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { startServer, launch, openPage, root } from './lib.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes('--' + name);
const opt = (name, d) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : d;
};

const preview = flag('preview');
const fps = preview ? 30 : 60;
const W = preview ? 960 : 1920, H = preview ? 540 : 1080;
const from = Number(opt('from', 0)), to = Number(opt('to', 60));
const chunk = Number(opt('chunk', 5));
const out = path.resolve(root, opt('out', preview ? 'work/preview.mp4' : 'battle.mp4'));
const wav = path.resolve(root, opt('wav', 'battle.wav'));
const segDir = path.join(root, 'work', preview ? 'seg_preview' : 'seg_final');
const quality = preview ? { width: 960, height: 540, scale: 1, samples: 1, shadow: 2048, bgSteps: 14, aoSteps: 8 } : {};

if (!flag('no-build')) execSync('node tools/build.mjs', { cwd: root, stdio: 'inherit' });
fs.mkdirSync(segDir, { recursive: true });

const first = Math.round(from * fps), last = Math.round(to * fps);
const perChunk = Math.round(chunk * fps);

// ---- encoder ----------------------------------------------------------------
function encoder(file) {
  const rate = preview ? ['-crf', '22', '-preset', 'veryfast'] : ['-crf', '17', '-preset', 'slow', '-maxrate', '56M', '-bufsize', '112M'];
  const ff = spawn('ffmpeg', [
    '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(fps), '-i', 'pipe:0',
    '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-profile:v', 'high', '-level', preview ? '4.0' : '4.2', ...rate,
    '-g', String(fps * 2), '-bf', '2',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
    '-video_track_timescale', '60000', file,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  return ff;
}

let current = null;   // ffmpeg process being fed
const srv = await startServer(async (url, body) => {
  if (!current) throw new Error('no encoder');
  if (body.length !== W * H * 4) throw new Error('bad frame size ' + body.length);
  if (!current.stdin.write(body)) await once(current.stdin, 'drain');
});

const { browser, page, logs } = await launch({ width: 1920, height: 1080 });
const t0 = Date.now();
let gpu = '';
const times = [];
try {
  await openPage(page, srv.url + '/battle.html');
  gpu = await page.evaluate(() => {
    const gl = document.getElementById('view').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
  });
  console.log('GPU:', gpu);
  if (!/NVIDIA/i.test(gpu)) throw new Error('not running on the NVIDIA GPU: ' + gpu);

  const segments = [];
  for (let a = first; a < last; a += perChunk) {
    const b = Math.min(last, a + perChunk);
    const file = path.join(segDir, `seg_${String(a).padStart(4, '0')}_${String(b).padStart(4, '0')}.mp4`);
    segments.push(file);
    if (flag('resume') && fs.existsSync(file + '.done')) continue;
    current = encoder(file);
    const done = once(current, 'close');
    const c0 = Date.now();
    for (let f = a; f < b; f++) {
      const ms = await page.evaluate(async ([t, q, W, H]) => {
        const s = performance.now();
        window.renderAt(t, q);
        const cv = document.getElementById('view');
        const gl = cv.getContext('webgl2');
        if (cv.width !== W || cv.height !== H) throw new Error(`canvas ${cv.width}x${cv.height}`);
        const px = window.__cap && window.__cap.length === W * H * 4 ? window.__cap : (window.__cap = new Uint8Array(W * H * 4));
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const err = gl.getError();
        if (err) throw new Error('GL error ' + err);
        const r = await fetch('/frame', { method: 'POST', body: px });
        if (!r.ok) throw new Error(await r.text());
        return performance.now() - s;
      }, [f / fps, quality, W, H]);
      times.push(ms);
    }
    current.stdin.end();
    const [code] = await done;
    if (code !== 0) throw new Error('ffmpeg exited ' + code);
    fs.writeFileSync(file + '.done', 'ok');
    current = null;
    const sec = (Date.now() - c0) / 1000;
    console.log(`frames ${a}-${b - 1}  ${sec.toFixed(1)} s  (${(sec / (b - a) * 1000).toFixed(0)} ms/frame)  elapsed ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  }

  // ---- join, then mux the soundtrack ------------------------------------------
  const list = path.join(segDir, 'list.txt');
  fs.writeFileSync(list, segments.map((s) => `file '${s.replace(/\\/g, '/')}'`).join('\n'));
  const silent = path.join(segDir, 'video.mp4');
  execSync(`ffmpeg -y -loglevel error -f concat -safe 0 -i "${list}" -c copy "${silent}"`, { stdio: 'inherit' });
  if (flag('no-mux') || !fs.existsSync(wav)) {
    fs.copyFileSync(silent, out);
  } else {
    const ss = from ? ['-ss', String(from)] : [];
    const r = spawnSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-i', silent, ...ss, '-i', wav,
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
      '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1',
      '-c:a', 'aac', '-aac_pns', '0', '-b:a', '320k', '-ar', '48000', '-ac', '2',
      '-t', String(to - from), '-movflags', '+faststart', out,
    ], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error('mux failed');
  }
  const total = (Date.now() - t0) / 1000;
  const info = {
    out, gpu, frames: last - first, fps, width: W, height: H, renderedThisRun: times.length, seconds: total,
    msPerFrame: times.length ? times.reduce((x, y) => x + y, 0) / times.length : 0,
    bytes: fs.statSync(out).size,
  };
  fs.writeFileSync(path.join(segDir, 'render.json'), JSON.stringify(info, null, 1));
  console.log(JSON.stringify(info, null, 1));
  const errs = logs.filter((l) => /\[error\]|pageerror/i.test(l));
  if (errs.length) console.log(errs.slice(0, 8).join('\n').slice(0, 3000));
} finally {
  await browser.close();
  srv.close();
}

// Film capture through window.renderAt(), one resumable chunk per call, so each
// call can take its own turn on the shared GPU queue.
//
//   node capture.js <firstFrame>   renders frames [first, first+300) -> chunks/
//   node capture.js --mux          joins the chunks and adds audio.wav -> ../music-box-city.mp4
//
// Chunks belong to one build of the HTML; if the HTML changes they are redone.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');
const { open, ROOT } = require('./lib');

const FPS = 60, TOTAL = 2700, CHUNK = 300, W = 1920, H = 1080;
const DIR = path.join(__dirname, 'chunks');
const HTML = path.join(ROOT, 'music-box-city.html');
const name = first => path.join(DIR, `chunk_${String(first).padStart(4, '0')}.mp4`);

function checkBuild() {
  fs.mkdirSync(DIR, { recursive: true });
  const sha = crypto.createHash('sha1').update(fs.readFileSync(HTML)).digest('hex');
  const mark = path.join(DIR, 'build.sha');
  if (fs.existsSync(mark) && fs.readFileSync(mark, 'utf8') === sha) return;
  for (const f of fs.readdirSync(DIR)) if (/^chunk_\d{4}(\.part)?\.mp4$/.test(f)) fs.unlinkSync(path.join(DIR, f));
  fs.writeFileSync(mark, sha);
}

function frameCount(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file]);
  return parseInt(String(r.stdout), 10);
}

async function chunk(first) {
  checkBuild();
  const count = Math.min(CHUNK, TOTAL - first);
  const out = name(first);
  if (fs.existsSync(out) && frameCount(out) === count) return console.log('have', path.basename(out));
  const tmp = out.replace(/\.mp4$/, '.part.mp4');
  const t0 = Date.now();
  let ff = null, ffDone = null;
  const onPost = (req, res) => {
    const parts = [];
    req.on('data', d => parts.push(d));
    req.on('end', () => {
      const buf = Buffer.concat(parts);
      if (buf.length !== W * H * 4) { res.writeHead(500); return res.end('bad frame size ' + buf.length); }
      const done = () => { res.writeHead(200); res.end('ok'); };
      if (ff.stdin.write(buf)) done(); else ff.stdin.once('drain', done);
    });
  };
  const s = await open({ render: true, width: W, height: H, onPost, quiet: true });
  try {
    const info = await s.page.evaluate(() => {
      const gl = window.__mbc.pipeline.r.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), c = gl.canvas;
      return { gpu: gl.getParameter(ext.UNMASKED_RENDERER_WEBGL), w: c.width, h: c.height, internal: window.__mbc.pipeline.size };
    });
    console.log('GPU:', info.gpu, '| canvas', info.w + 'x' + info.h, '| internal', info.internal.w + 'x' + info.internal.h);
    if (!/NVIDIA|RTX/i.test(info.gpu)) throw new Error('not on the real GPU');
    if (info.w !== W || info.h !== H || info.internal.w < W * 1.5) throw new Error('unexpected render size');
    ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
      '-filter_threads', '8',
      '-vf', 'vflip,scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-threads', '8',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', tmp],
    { stdio: ['pipe', 'inherit', 'inherit'] });
    ffDone = new Promise((ok, bad) => ff.on('close', c => (c === 0 ? ok() : bad(new Error('ffmpeg exit ' + c)))));
    for (let f = first; f < first + count; f++) {
      await s.page.evaluate(async ({ f, W, H }) => {
        window.renderAt(f / 60);
        const r = window.__mbc.pipeline.r, gl = r.getContext();
        r.setRenderTarget(null);
        const buf = window.__px || (window.__px = new Uint8Array(W * H * 4));
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        const res = await fetch('/frame', { method: 'POST', body: buf });
        if (!res.ok) throw new Error('frame post failed: ' + await res.text());
      }, { f, W, H });
      if ((f - first) % 60 === 59) console.log(`frame ${f + 1}/${TOTAL}  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
    const bad = s.errors.filter(e => !/X3595|X4000|X3557|404|Program Info/.test(e));
    if (bad.length) console.log('page errors:', bad.slice(0, 3));
    ff.stdin.end();
    await ffDone;
  } finally {
    await s.close();
    if (ff && ff.exitCode === null) ff.kill();
  }
  if (frameCount(tmp) !== count) throw new Error('chunk has wrong frame count');
  fs.renameSync(tmp, out);
  console.log('done', path.basename(out), 'in', ((Date.now() - t0) / 1000).toFixed(0), 's');
}

function mux() {
  checkBuild();
  const files = [];
  for (let f = 0; f < TOTAL; f += CHUNK) {
    if (!fs.existsSync(name(f))) throw new Error('missing ' + name(f));
    files.push(name(f));
  }
  const list = path.join(DIR, 'list.txt');
  fs.writeFileSync(list, files.map(f => `file '${f.replace(/\\/g, '/')}'`).join('\n') + '\n');
  const out = path.join(ROOT, 'music-box-city.mp4');
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'concat', '-safe', '0', '-i', list, '-i', path.join(__dirname, 'audio.wav'),
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
    // ffmpeg's twoloop coder stops near 275 kb/s on this material; the fast coder holds the 320 target
    '-c:a', 'aac', '-profile:a', 'aac_low', '-b:a', '328k', '-aac_coder', 'fast', '-cutoff', '20000', '-ar', '48000', '-ac', '2', '-threads', '8',
    '-t', '45', '-movflags', '+faststart', out], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('mux failed');
  console.log('wrote', out, (fs.statSync(out).size / 1e6).toFixed(1), 'MB, video frames', frameCount(out));
}

(async () => {
  const a = process.argv[2];
  if (a === '--mux') mux(); else await chunk(Number(a || 0));
})().catch(e => { console.error(e); process.exit(1); });

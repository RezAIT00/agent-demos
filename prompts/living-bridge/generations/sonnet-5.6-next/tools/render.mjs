// Deterministic frame-by-frame capture of army-ants.html through window.renderAt, piped straight into ffmpeg.
//   node render.mjs [--out ../army-ants.mp4] [--from 0] [--to 720] [--crf 17] [--local-three] [--keep dir --every 15]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { openPage, frameAt, ROOT } from './common.mjs';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const flag = name => process.argv.includes('--' + name);
const out = path.resolve(ROOT, 'tools', arg('out', '../army-ants.mp4'));
const from = Number(arg('from', 0)), to = Number(arg('to', 720)), crf = Number(arg('crf', 17));
const keep = arg('keep', null), every = Number(arg('every', 15));
if (keep) fs.mkdirSync(path.resolve(ROOT, 'tools', keep), { recursive: true });

const started = Date.now();
// By default the page loads three.js from the CDN exactly as a viewer would.
const launch = () => openPage({ query: '?render=1', localThree: flag('local-three') });
let session = await launch();
const gpu = session.gpu, errors = [];
let restarts = 0;
console.log(`WebGL renderer: ${gpu}`);

// Frames are a pure function of t, so after a GPU stall or a lost context the browser can simply be
// relaunched and the capture resumed on the same frame, feeding the same ffmpeg pipe.
async function capture(i) {
  for (let attempt = 1; ; attempt++) {
    try { return await frameAt(session.page, i / 30); }
    catch (e) {
      if (attempt >= 6) throw e;
      restarts++;
      console.log(`frame ${i}: ${String(e.message || e).split('\n')[0]}; relaunching the browser (attempt ${attempt})`);
      errors.push(...session.errors);
      await session.close();
      await new Promise(r => setTimeout(r, 4000 * attempt));
      session = await launch();
    }
  }
}

const ff = spawn('ffmpeg', [
  '-hide_banner', '-loglevel', 'warning', '-y',
  '-f', 'image2pipe', '-framerate', '30', '-c:v', 'png', '-i', '-',
  '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
  '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-r', '30', '-frames:v', String(to - from), '-movflags', '+faststart', '-an', out,
], { stdio: ['pipe', 'inherit', 'inherit'] });
const ffDone = once(ff, 'close');

const hashes = [];
for (let i = from; i < to; i++) {
  const png = await capture(i);
  hashes.push(crypto.createHash('sha1').update(png).digest('hex'));
  if (keep && (i % every === 0 || i === to - 1)) fs.writeFileSync(path.resolve(ROOT, 'tools', keep, `f${String(i).padStart(4, '0')}.png`), png);
  if (!ff.stdin.write(png)) await once(ff.stdin, 'drain');
  if ((i - from) % 60 === 59) console.log(`frame ${i + 1}/${to}  (${((Date.now() - started) / 1000).toFixed(0)} s)`);
}
ff.stdin.end();
const [code] = await ffDone;
const captureSecs = (Date.now() - started) / 1000;

// determinism check: revisit a spread of frames out of order and require byte-identical images
const probes = [507, 12, 633, 251, 399, 118, 702, 0].filter(i => i >= from && i < to);
let same = 0;
for (const i of probes) {
  const png = await capture(i);
  const ok = crypto.createHash('sha1').update(png).digest('hex') === hashes[i - from];
  if (ok) same++; else console.log(`frame ${i} differs on re-render`);
}
console.log(`determinism: ${same}/${probes.length} re-rendered frames byte-identical`);
errors.push(...session.errors);
if (errors.length) console.log(`${errors.length} console errors/warnings; first: ${errors[0].slice(0, 1500)}`);
await session.close();
console.log(`ffmpeg exit ${code}; wrote ${out}; capture took ${captureSecs.toFixed(1)} s; browser relaunches: ${restarts}`);
fs.writeFileSync(path.join(ROOT, 'work', path.basename(out, '.mp4') + '.render.json'), JSON.stringify({ gpu, seconds: captureSecs, frames: to - from, crf, determinism: `${same}/${probes.length}`, consoleMessages: errors.length, browserRelaunches: restarts }, null, 2));
process.exit(code === 0 ? 0 : 1);

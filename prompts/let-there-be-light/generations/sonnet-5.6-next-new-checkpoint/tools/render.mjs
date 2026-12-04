// Renders the film frame by frame from the built page by driving Chrome headlessly.
//   node tools/render.mjs <name> <subframes> [first] [last+1]
// Frames go to work/<name>/seg_NNNN.mkv (lossless H.264, 300 frames each) and per-frame measurements to
// work/<name>/seg_NNNN.stats (32x18 tile luminance, mean frame difference, mean code value).
// Segments that already exist are skipped, so an interrupted render resumes where it stopped.
import { launch, ROOT } from './cdp.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, existsSync, renameSync, writeFileSync, appendFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// gentle on the machine: below normal priority (inherited by Chrome and ffmpeg), encoder capped at 8 threads
os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL);

const [name = 'draft', subArg = '32', firstArg = '0', lastArg = '3600'] = process.argv.slice(2);
const SUB = Number(subArg), FIRST = Number(firstArg), LAST = Number(lastArg);
const W = 1920, H = 1080, FPS = 60, SEG = 300, FRAME = W * H * 3 / 2;
const TX = 32, TY = 18;
const out = path.join(ROOT, 'work', name);
mkdirSync(out, { recursive: true });
const log = path.join(out, 'render.log');
const say = s => { console.log(s); appendFileSync(log, s + '\n'); };

// relative luminance of a limited-range BT.709 luma code, through the sRGB curve
const LIN = new Float64Array(256);
for (let v = 0; v < 256; v++) { const x = Math.min(1, Math.max(0, (v - 16) / 219)); LIN[v] = x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }

function measure(buf, prev) {
  const rec = new Float32Array(TX * TY + 2);
  const bw = W / TX, bh = H / TY;
  let diff = 0, code = 0;
  for (let y = 0; y < H; y++) {
    const ty = (y / bh) | 0;
    let o = y * W;
    for (let tx = 0; tx < TX; tx++) {
      let s = 0;
      for (let x = 0; x < bw; x++, o++) {
        const v = buf[o];
        s += LIN[v]; code += v;
        if (prev) diff += Math.abs(v - prev[o]);
      }
      rec[ty * TX + tx] += s;
    }
  }
  for (let i = 0; i < TX * TY; i++) rec[i] /= bw * bh;
  rec[TX * TY] = prev ? diff / (W * H) : 0;
  rec[TX * TY + 1] = code / (W * H);
  return rec;
}

let browser = null;
async function open() {
  browser = await launch({ echo: false });
  await browser.goto(path.join(ROOT, 'index.html'), '?capture=1');
  await browser.evaluate('window.ready.then(()=>true)', 300000);
}
const grab = async frame => {
  const b64 = await browser.evaluate(`window.captureYUV(${frame}/${FPS}, ${SUB})`, 240000);
  const buf = Buffer.from(b64, 'base64');
  if (buf.length !== FRAME) throw new Error(`frame ${frame}: ${buf.length} bytes`);
  return buf;
};

async function segment(a, b) {
  const base = path.join(out, `seg_${String(a).padStart(4, '0')}`);
  if (existsSync(base + '.mkv') && existsSync(base + '.stats')) return false;
  const part = base + '.part.mkv';
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0', '-threads', '8', '-pix_fmt', 'yuv420p', part], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => { ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg ' + c))); ff.on('error', rej); });
  const write = buf => new Promise((res, rej) => ff.stdin.write(buf, e => e ? rej(e) : res()));
  const stats = [];
  // the frame before the segment, so that the difference across the join is measured too
  let prev = await grab((a - 1 + 3600) % 3600);
  const ahead = [];
  let next = a;
  const t0 = Date.now();
  for (let f = a; f < b; f++) {
    while (ahead.length < 2 && next < b) ahead.push(grab(next++));
    const buf = await ahead.shift();
    stats.push(measure(buf, prev));
    prev = buf;
    await write(buf);
  }
  ff.stdin.end();
  await done;
  const all = new Float32Array(stats.length * (TX * TY + 2));
  stats.forEach((r, i) => all.set(r, i * (TX * TY + 2)));
  writeFileSync(base + '.stats', Buffer.from(all.buffer));
  renameSync(part, base + '.mkv');
  say(`frames ${a}-${b - 1}: ${((Date.now() - t0) / 1000 / (b - a)).toFixed(3)} s/frame`);
  return true;
}

const started = Date.now();
say(`render ${name}: frames ${FIRST}-${LAST - 1}, ${SUB} sub-frames, ${new Date().toISOString()}`);
let failures = 0;
try {
  await open();
  for (let a = FIRST; a < LAST;) {
    const b = Math.min(LAST, (Math.floor(a / SEG) + 1) * SEG);
    try { await segment(a, b); a = b; }
    catch (e) {
      say(`segment ${a} failed: ${String(e.message || e).slice(0, 600)}`);
      say(browser.logs.filter(l => /error|exception|lost/i.test(l)).slice(-5).join('\n'));
      if (++failures > 3) throw e;
      await browser.close(); await open();
    }
  }
  say(`done in ${((Date.now() - started) / 60000).toFixed(1)} min`);
} finally { if (browser) await browser.close(); }

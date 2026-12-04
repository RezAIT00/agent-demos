// Contact sheets and consecutive-frame strips cut from a render:
//   node tools/frames.mjs <name> sheet <everyNFrames> <cols> <thumbWidth> <first> <last+1> <out.png>
//   node tools/frames.mjs <name> list <cols> <thumbWidth> <out.png> <frame> [frame ...]
import { spawnSync } from 'node:child_process';
import { readdirSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './cdp.mjs';

const [name, mode, ...rest] = process.argv.slice(2);
const dir = path.join(ROOT, 'work', name);
const segs = readdirSync(dir).filter(f => /^seg_\d+\.mkv$/.test(f)).sort();
let frames, cols, tw, out;
if (mode === 'sheet') {
  const [every, c, w, a, b, o] = rest;
  frames = []; for (let f = Number(a); f < Number(b); f += Number(every)) frames.push(f);
  cols = Number(c); tw = Number(w); out = o;
} else {
  const [c, w, o, ...fs] = rest;
  frames = fs.map(Number); cols = Number(c); tw = Number(w); out = o;
}
const th = Math.round(tw * 9 / 16);
const tmp = path.join(dir, 'tmp_frames');
rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
let n = 0;
for (const s of segs) {
  const first = Number(s.match(/\d+/)[0]);
  const mine = frames.filter(f => f >= first && f < first + 300);
  if (!mine.length) continue;
  const select = mine.map(f => `eq(n\\,${f - first})`).join('+');
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(dir, s), '-vf', `select='${select}',scale=${tw}:${th}:in_color_matrix=bt709`, '-fps_mode', 'passthrough', '-start_number', String(n), path.join(tmp, 'f%04d.png')], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
  n += mine.length;
}
const rows = Math.ceil(n / cols);
const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-start_number', '0', '-i', path.join(tmp, 'f%04d.png'), '-vf', `tile=${cols}x${rows}:padding=3:color=0x404040`, '-frames:v', '1', path.resolve(ROOT, out)], { encoding: 'utf8' });
if (r.status !== 0) throw new Error(r.stderr);
rmSync(tmp, { recursive: true, force: true });
console.log(`${out}: ${n} frames, ${cols}x${rows}`);

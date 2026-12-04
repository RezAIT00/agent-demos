// Contact sheet of stills:  node tools/sheet.mjs <name> <subframes> <cols> <t|a:b:step> ...
import { launch, ROOT } from './cdp.mjs';
import { writePNG } from './png.mjs';
import { mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const [name, subArg, colArg, ...timeArgs] = process.argv.slice(2);
const dir = path.join(ROOT, 'work', 'sheet_' + name);
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const times = [];
for (const a of timeArgs) {
  if (a.includes(':')) { const [s, e, st] = a.split(':').map(Number); for (let t = s; t <= e + 1e-9; t += st) times.push(+t.toFixed(5)); }
  else times.push(Number(a));
}
const cols = Number(colArg), rows = Math.ceil(times.length / cols);
const b = await launch({ echo: false });
try {
  await b.goto(path.join(ROOT, 'index.html'), '?capture=1');
  await b.evaluate('window.ready.then(()=>true)', 180000);
  let i = 0;
  const s0 = Date.now();
  for (const t of times) {
    const b64 = await b.evaluate(`window.captureRGBA(${t}, ${Number(subArg)})`, 300000);
    writePNG(path.join(dir, `f${String(i++).padStart(4, '0')}.png`), 1920, 1080, Buffer.from(b64, 'base64'));
  }
  console.log(`${times.length} frames in ${((Date.now() - s0) / 1000).toFixed(1)} s`);
  const errs = b.logs.filter(l => /error|exception/i.test(l)).slice(0, 5);
  if (errs.length) console.log(errs.join('\n'));
} catch (e) {
  console.error(String(e.message || e).slice(0, 3000));
  console.error(b.logs.filter(l => /error|exception/i.test(l)).slice(0, 5).join('\n'));
  process.exitCode = 1;
} finally { await b.close(); }
const cellW = Math.floor(1920 / Math.min(cols, 4)), cellH = Math.round(cellW * 9 / 16);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(dir, 'f%04d.png'),
  '-vf', `scale=${cellW}:${cellH}:flags=area,tile=${cols}x${rows}:padding=3:color=0x303030`, '-frames:v', '1', path.join(ROOT, 'work', name + '.png')]);
console.log(path.join(ROOT, 'work', name + '.png'), `cells ${cellW}x${cellH}, order left to right`);

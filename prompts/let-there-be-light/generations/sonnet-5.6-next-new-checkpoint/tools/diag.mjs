// Renders one time with layers switched off, tiled, to find what draws an artefact:
//   node tools/diag.mjs <t> <subframes> <out.png> [layer[+layer]] ...
import { launch, ROOT } from './cdp.mjs';
import { writePNG } from './png.mjs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const [t, sub, out, ...variants] = process.argv.slice(2);
const list = ['', ...variants];
const b = await launch({ echo: false });
const files = [];
try {
  await b.goto(path.join(ROOT, 'index.html'), '?capture=1');
  await b.evaluate('window.ready.then(()=>true)', 180000);
  await b.evaluate('window.__lf = layersFor; true');
  for (let i = 0; i < list.length; i++) {
    const off = list[i].split('+').filter(Boolean);
    await b.evaluate(`layersFor = t => { const L = window.__lf(t); for (const k of ${JSON.stringify(off)}) L[k] = false; return L; }; true`);
    const rgba = Buffer.from(await b.evaluate(`window.captureRGBA(${t}, ${sub})`, 180000), 'base64');
    const f = path.join(ROOT, 'work', `diag_${i}.png`);
    writePNG(f, 1920, 1080, rgba); files.push(f);
    console.log(`${i}: ${list[i] || 'full'}`);
  }
} finally { await b.close(); }
const cols = files.length > 1 ? 2 : 1;
const inputs = files.flatMap(f => ['-i', f]);
const chain = files.map((_, i) => `[${i}:v]scale=960:540[s${i}]`).join(';') + ';' + files.map((_, i) => `[s${i}]`).join('') +
  (files.length > 1 ? `xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % cols) * 962}_${Math.floor(i / cols) * 542}`).join('|')}:fill=0x808080` : 'null');
const r = spawnSync('ffmpeg', ['-y', '-v', 'error', ...inputs, '-filter_complex', chain, '-frames:v', '1', path.resolve(ROOT, out)], { stdio: 'inherit' });
if (r.status !== 0) process.exit(1);

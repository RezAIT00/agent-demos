// Peak GPU memory added by the film: samples nvidia-smi while the page loads and renders its heaviest moments.
//   node tools/vram.mjs
import { spawn, execFileSync } from 'node:child_process';
import path from 'node:path';
import { launch, ROOT } from './cdp.mjs';

const used = () => Number(execFileSync('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).trim().split('\n')[0]);
const base = used();
let peak = base;
const poll = spawn('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits', '-lms', '100']);
poll.stdout.on('data', d => { for (const v of String(d).split('\n').map(Number)) if (v > peak) peak = v; });
const b = await launch({ echo: false });
try {
  await b.goto(path.join(ROOT, 'index.html'), '?capture=1');
  await b.evaluate('window.ready.then(()=>true)', 300000);
  for (const t of [4.0, 6.5, 7.5, 8.2, 15.8, 22.4, 29.45, 30.0, 31.9, 36.5, 39.5, 43.5, 44.6]) await b.evaluate(`window.captureYUV(${t}, 8).then(() => true)`, 240000);
} finally { await b.close(); poll.kill(); }
console.log(`GPU memory in use before: ${base} MiB, peak while rendering: ${peak} MiB, added: ${peak - base} MiB`);

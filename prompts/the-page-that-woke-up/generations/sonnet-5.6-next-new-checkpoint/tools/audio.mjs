// Render the soundtrack from the page itself (window.renderAudio) and measure it.
// node audio.mjs [--report]   -> audio_report/soundtrack.wav + plots and numbers
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { open, ready, root } from './lib.mjs';

const dir = join(root, 'audio_report');
mkdirSync(dir, { recursive: true });
const wav = join(dir, 'soundtrack.wav');

const b = await open({ dsf: 1, query: '?render=1&samples=1' });
try {
  await ready(b.page);
  const t0 = Date.now();
  const r = await b.page.evaluate(async () => {
    const buf = await window.renderAudio();
    const u = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return { b64: btoa(s), info: window.__audio };
  });
  writeFileSync(wav, Buffer.from(r.b64, 'base64'));
  console.log('audio rendered in', (Date.now() - t0) / 1000, 's', JSON.stringify(r.info));
} finally { await b.close(); }

const run = (cmd, args) => {
  const p = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64e6 });
  return (p.stdout || '') + (p.stderr || '');
};
const ebu = run('ffmpeg', ['-hide_banner', '-nostats', '-threads', '8', '-i', wav, '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-']);
writeFileSync(join(dir, 'ebur128.txt'), ebu.slice(ebu.lastIndexOf('Summary:') >= 0 ? ebu.lastIndexOf('Summary:') : 0));
console.log(ebu.slice(ebu.lastIndexOf('Summary:')));
const st = run('ffmpeg', ['-hide_banner', '-nostats', '-threads', '8', '-i', wav, '-af', 'astats=metadata=0', '-f', 'null', '-']);
const stats = st.split('\n').filter(l => l.includes('Parsed_astats')).map(l => l.replace(/^\[[^\]]+\]\s*/, '')).join('\n');
writeFileSync(join(dir, 'astats.txt'), stats);
console.log(stats.slice(stats.indexOf('Overall')));
console.log(run('python', [join(root, 'tools', 'audio_plots.py'), wav, dir]));

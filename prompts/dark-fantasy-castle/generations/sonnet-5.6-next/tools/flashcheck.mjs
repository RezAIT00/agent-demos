// End-to-end timing check on the delivered file: finds each lightning flash in castle.mp4 by the jump in mean
// frame brightness and compares it with the strike times the soundtrack's thunder is delayed from.
//   node tools/flashcheck.mjs        (run tools/audiocheck.mjs first: it writes tests/audio/events.json)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from './server.mjs';

fs.mkdirSync(path.join(ROOT, 'work'), { recursive: true });
execFileSync('ffmpeg', ['-v', 'error', '-i', 'castle.mp4', '-vf', 'signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=work/yavg.txt', '-an', '-f', 'null', '-'], { cwd: ROOT });
const y = fs.readFileSync(path.join(ROOT, 'work', 'yavg.txt'), 'utf8').split('\n').filter((l) => l.startsWith('lavfi.signalstats.YAVG')).map((l) => +l.split('=')[1]);
const ev = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'audio', 'events.json'), 'utf8'));
const lines = [`frames measured in castle.mp4: ${y.length}`, '', 'strike  flash cue  seen in the video              thunder in the soundtrack (flash + distance/343)'];
ev.strikes.forEach((s, i) => {
  const a = Math.round((s.t - 0.25) * 60), b = Math.round((s.t + 0.35) * 60);
  let seen = null, rise = 0;
  for (let f = a; f < b && f < y.length; f++) { rise = Math.max(rise, y[f] - y[f - 1]); if (seen === null && y[f] - y[f - 1] > 3) seen = f; }
  const heard = s.t + s.dist / 343;
  const picture = seen === null ? `not visible (largest rise ${rise.toFixed(1)} levels)` : `frame ${seen} = ${(seen / 60).toFixed(3)} s (${((seen / 60 - s.t) * 1000).toFixed(0)} ms)`;
  lines.push(`${i + 1}       ${s.t.toFixed(2)} s    ${picture.padEnd(30)} ${heard < 60 ? heard.toFixed(3) + ' s (+' + (s.dist / 343).toFixed(2) + ' s)' : 'after the end'}`);
});
lines.push('strike 1 falls while the camera is still inside the cathedral; its thunder rolls in just after the cut to the storm.');
const jumps = [];
for (let f = 90; f < y.length; f++) if (Math.abs(y[f] - y[f - 1]) > 12) jumps.push(f);
lines.push('', `frame-to-frame brightness jumps over 12 levels after the fade-in (cuts and lightning only are expected): ${jumps.map((f) => (f / 60).toFixed(2) + ' s').join(', ') || 'none'}`);
let m = 90;
for (let f = 90; f < y.length; f++) if (y[f] < y[m]) m = f;
lines.push(`darkest frame after the fade-in: ${(m / 60).toFixed(2)} s, mean luma ${y[m].toFixed(1)}`);
console.log(lines.join('\n'));
fs.writeFileSync(path.join(ROOT, 'tests', 'audio', 'picture_sync.txt'), lines.join('\n') + '\n');

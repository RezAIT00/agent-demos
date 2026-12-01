// Checks on the FINISHED worlds.mp4:
//  1. extract review frames (every 2.5 s, the last frame, and around each pane)
//  2. scan every consecutive frame pair for spikes that would betray a pop,
//     a flash of empty space or a swapped scene.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mp4 = join(root, 'worlds.mp4');
const out = join(root, 'work/mp4frames'); rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });

const grab = (frame, name) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', (frame / 60).toFixed(5), '-i', mp4, '-frames:v', '1', join(out, name + '.png')]);
const reg = []; for (let t = 0; t < 40; t += 2.5) reg.push(Math.round(t * 60)); reg.push(2399);
for (const f of reg) grab(f, 'r_' + String(f).padStart(4, '0'));
const panes = [3.7, 10.7, 17.7, 24.7, 31.7];
panes.forEach((T, j) => [-0.7, -0.3, -0.083, 0, 0.083, 0.3, 0.7, 1.2].forEach((d, k) => grab(Math.round((T + d) * 60), `p${j + 1}_${k}`)));
console.log('review frames extracted');

/* mean luma of |frame(n) - frame(n-1)| for all frames */
const stats = join(root, 'work/diff.txt').replace(/\\/g, '/');
const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', mp4, '-vf', `scale=480:270,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=diff.txt`, '-f', 'null', '-'], { cwd: join(root, 'work'), encoding: 'utf8' });
if (r.status !== 0) throw new Error(r.stderr);
const vals = [...readFileSync(stats, 'utf8').matchAll(/YAVG=([\d.]+)/g)].map((m) => +m[1]);
console.log('frame pairs analysed:', vals.length);
const spikes = [];
for (let i = 3; i < vals.length - 3; i++) {
  const nb = [vals[i - 3], vals[i - 2], vals[i - 1], vals[i + 1], vals[i + 2], vals[i + 3]].sort((a, b) => a - b);
  const med = (nb[2] + nb[3]) / 2; const ex = vals[i] - med;
  spikes.push([i, ex, vals[i], med]);
}
spikes.sort((a, b) => b[1] - a[1]);
console.log('largest departures from the local median (frame, time, diff, local median):');
for (const [i, ex, v, med] of spikes.slice(0, 8)) console.log(' ', i + 1, ((i + 1) / 60).toFixed(2) + 's', v.toFixed(2), med.toFixed(2));
console.log('at the panes (frame diff at T-1, T, T+1 frames):');
for (const T of panes) { const f = Math.round(T * 60) - 1; console.log(' ', T, vals.slice(f - 1, f + 2).map((v) => v.toFixed(2)).join('  '), '| neighbours +-12:', (vals[f - 12] ?? 0).toFixed(2), (vals[f + 12] ?? 0).toFixed(2)); }
writeFileSync(join(root, 'work/diff.json'), JSON.stringify(vals));

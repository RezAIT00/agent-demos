// Pull the showcase stills out of the finished film itself.
// usage: node tools/stills.mjs [video=the-strike.mp4] [outDir=stills]
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { ROOT } from './lib.mjs';

const abs = (p) => (isAbsolute(p) ? p : join(ROOT, p));
const video = abs(process.argv[2] || 'the-strike.mp4');
const out = abs(process.argv[3] || 'stills');
const STILLS = [
  ['01_frame_zero', 0],
  ['02_drops_holding_the_town', 0.55],
  ['03_splash', 9.0],
  ['04_cat_watching', 19.8],
  ['05_branching_leader', 22.2],
  ['06_corona_on_the_rooster', 25.4],
  ['07_streamers', 31.5],
  ['08_connection', 36.6],
  ['09_return_stroke_climbing', 39.0],
  ['10_drops_holding_the_bolt', 41.35],
  ['11_stroke_over_the_town', 46.0],
  ['12_afterglow', 48.0],
  ['13_final_wide', 58.75],
];

mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) if (f.endsWith('.png')) rmSync(join(out, f));
for (const [name, t] of STILLS) {
  const frame = Math.round(t * 60);
  // seek a little early, then pick the exact frame by its number
  const from = Math.max(0, frame - 90);
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-threads', '8', '-ss', (from / 60).toFixed(4), '-i', video,
    '-vf', `select='eq(n\\,${frame - from})',scale=in_color_matrix=bt709:out_range=pc,format=rgb24`, '-frames:v', '1', join(out, `${name}.png`)], { stdio: 'inherit' });
  if (r.status) throw new Error(`failed at ${name}`);
  console.log(`${name}.png  frame ${frame}  (${t.toFixed(2)} s)`);
}

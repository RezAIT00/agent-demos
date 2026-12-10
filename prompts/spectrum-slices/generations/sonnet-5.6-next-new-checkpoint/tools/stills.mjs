// stills/ — frames pulled out of the finished video (decode only).
//   node tools/stills.mjs [video.mp4]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './browser.mjs';

const video = path.resolve(ROOT, process.argv[2] || 'spectrum-slices.mp4');
const out = path.join(ROOT, 'stills');
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (f.endsWith('.png')) fs.rmSync(path.join(out, f));
const LIST = [
  [0, '01_frame0_thumbnail'],
  [132, '02_fan_full_width'],
  [258, '03_red_canyon_balloons'],
  [438, '04_orange_autumn_village'],
  [630, '05_yellow_sunflower_strip'],
  [972, '06_green_jungle_waterfall'],
  [1359, '07_blue_whale_breaching'],
  [1620, '08_indigo_twilight_city'],
  [1815, '09_violet_wisteria'],
  [1902, '10_violet_lavender'],
  [2148, '11_turning_home_all_colours'],
  [2220, '12_white_beam_splits_in_the_glass'],
  [2247, '13_inside_the_prism'],
  [2399, '14_final_frame'],
];
for (const [frame, name] of LIST) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', (Math.max(0, frame - 0.25) / 60).toFixed(4), '-i', video, '-frames:v', '1',
    '-vf', 'scale=in_color_matrix=bt709:in_range=tv:flags=accurate_rnd+full_chroma_int,format=rgb24', path.join(out, name + '.png')], { encoding: 'utf8' });
  console.log(name, 'frame', frame, r.status === 0 ? 'ok' : r.stderr.slice(0, 300));
}

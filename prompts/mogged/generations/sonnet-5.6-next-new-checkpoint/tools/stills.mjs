// stills from the finished video: node tools/stills.mjs [video]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { root } from './harness.mjs';
const video = process.argv[2] || path.join(root, 'mogged.mp4');
const dir = path.join(root, 'stills'); fs.mkdirSync(dir, { recursive: true });
for (const f of fs.readdirSync(dir)) if (f.endsWith('.png')) fs.rmSync(path.join(dir, f));
const LIST = [
  ['frame_0_hero_drive_ignites', 0],
  ['shadow_of_the_dreadnought_on_the_hero', 4.6],
  ['hero_rises_into_the_hangar', 9.0],
  ['dreadnought_shipyard_welding', 11.3],
  ['whole_dreadnought_in_violet_drive_light', 12.6],
  ['world_ship_scales_docked_dreadnoughts', 17.4],
  ['world_ship_drive_plume', 21.0],
  ['stream_of_world_ships', 24.0],
  ['galaxy', 27.3],
  ['cosmic_web', 28.9],
  ['universe_in_the_palm', 30.9],
  ['threads_of_light', 34.9],
  ['alien_eye', 37.2],
];
const frame = (n, out) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', video, '-vf', `select='eq(n,${n})'`, '-frames:v', '1', '-fps_mode', 'passthrough', out]);
LIST.forEach(([name, t], i) => frame(Math.round(t * 60), path.join(dir, `${String(i + 1).padStart(2, '0')}_${name}.png`)));
// the last frame beside frame 0
const a = path.join(root, 'tmp', 'f2399.png'), b = path.join(root, 'tmp', 'f0.png');
frame(2399, a); frame(0, b);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', a, '-i', b, '-filter_complex', 'hstack=inputs=2', '-frames:v', '1', path.join(dir, `${String(LIST.length + 1).padStart(2, '0')}_last_frame_beside_frame_0.png`)]);
console.log(fs.readdirSync(dir).join('\n'));

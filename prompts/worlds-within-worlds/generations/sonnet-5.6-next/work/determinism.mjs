// renderAt(t) must give the identical image: a NEW browser session renders the
// still times in REVERSE order (with unrelated frames in between) and each PNG
// is compared pixel-for-pixel with the one written by the capture run.
import { serve, open, ROOT } from './harness.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const STILLS = [
  ['00_outer_globe_in_the_void', 1.9], ['01_far_future', 4.75], ['02_modern_day', 12.15], ['03_industrial_1890', 21.9], ['04_medieval', 28.45],
  ['05_stone_age', 35.1], ['06_final_frame_handprint', 40.0], ['transition_A_future_to_modern', 10.72], ['transition_B_medieval_to_stone_age', 31.78]
];
const dir = join(ROOT, 'work/determinism'); mkdirSync(dir, { recursive: true });
const { server, port } = await serve(async () => {});
const { browser, page } = await open(port, { w: 1920, h: 1080, ss: 2, quiet: true });
const md5 = (f) => execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'md5', '-pix_fmt', 'rgba', '-'], { encoding: 'utf8' }).trim();
let same = 0;
for (const [name, t] of [...STILLS].reverse()) {
  const url = await page.evaluate((t) => { window.renderAt((t + 17.3) % 40); window.renderAt(t); return document.getElementById('c').toDataURL('image/png'); }, t);
  const f = join(dir, name + '.png'); writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
  const ok = md5(f) === md5(join(ROOT, 'stills', name + '.png')); same += ok;
  console.log(ok ? 'identical' : 'DIFFERENT', name, 't=' + t);
}
console.log(`${same}/${STILLS.length} frames pixel-identical across sessions`);
await browser.close(); server.close();

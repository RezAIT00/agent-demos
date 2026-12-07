// Frame-exact capture: render every frame in headless Edge and pipe it straight into ffmpeg.
//   node tools/capture.mjs 0,1,2        render those chunks (240 frames each) to .tmp/chunks/
// A finished chunk is a complete file, so an interrupted run only repeats the chunk it was in.
// Run it through the queue:  node C:/demos/_gpu/turn.mjs --name drawn-swords -- node tools/capture.mjs 0,1,2
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { openPage, ROOT } from './cdp.mjs';

export const CHUNK = 240;
const TOTAL = 1440;
const list = (process.argv[2] || '0,1,2,3,4,5').split(',').map(Number);
const dir = path.join(ROOT, '.tmp', 'chunks');
fs.mkdirSync(dir, { recursive: true });

const page = await openPage();
try {
  for (const c of list) {
    const t0 = Date.now();
    const out = path.join(dir, `c${c}.mp4`);
    const part = path.join(dir, `c${c}.part.mp4`);
    const ff = spawn('ffmpeg', [
      '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '24', '-c:v', 'png', '-i', '-',
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
      '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '16', '-threads', '8',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
      '-g', '48', '-r', '24', part,
    ], { stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true });
    const done = new Promise((res, rej) => ff.on('close', (code) => (code === 0 ? res() : rej(new Error('ffmpeg exit ' + code)))));
    for (let f = c * CHUNK; f < Math.min(TOTAL, (c + 1) * CHUNK); f++) {
      // renderAt is the film's public entry, so that is what gets captured
      const url = await page.evaluate(`(renderAt(${f} / 24), document.getElementById('view').toDataURL('image/png'))`);
      const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end();
    await done;
    fs.renameSync(part, out);
    console.log(`chunk ${c} done in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await page.close();
}

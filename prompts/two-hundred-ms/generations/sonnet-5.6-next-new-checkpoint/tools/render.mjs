// Drive the whole film: queue capture turns until every segment exists, then join and mux.
//   node tools/render.mjs            (queues its own GPU turns; do not wrap it)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'work', 'segments');
const TURN = ['D:/demos/_gpu/turn.mjs', '--name', 'two-hundred-ms', '--'];
const COUNT = 3600 / 120;
const seg = (i) => path.join(DIR, `seg_${String(i).padStart(3, '0')}.mp4`);
const hash = crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, 'two-hundred-ms.html'))).digest('hex').slice(0, 12);
const isDone = (i) => fs.existsSync(seg(i)) && fs.existsSync(`${seg(i)}.ok`) && JSON.parse(fs.readFileSync(`${seg(i)}.ok`, 'utf8')).hash === hash;
const missing = () => Array.from({ length: COUNT }, (_, i) => i).filter((i) => !isDone(i));
const mark = path.join(ROOT, 'work', 'film-audio.hash');
const haveAudio = () => fs.existsSync(mark) && fs.readFileSync(mark, 'utf8') === hash;
const run = (cmd) => spawnSync(process.execPath, [...TURN, ...cmd], { cwd: ROOT, stdio: 'inherit' }).status;

let failures = 0;
while (missing().length || !haveAudio()) {
  const before = missing().length;
  console.log(`--- ${before} segments to go`);
  const code = run(['node', 'tools/capture.mjs', '--budget', '480']);
  if (code !== 0 && missing().length === before) {
    if (++failures >= 3) { console.error(`capture keeps failing (exit ${code})`); process.exit(1); }
  } else failures = 0;
}

// join without re-encoding, then add the soundtrack
fs.writeFileSync(path.join(DIR, 'list.txt'), Array.from({ length: COUNT }, (_, i) => `file '${path.basename(seg(i))}'`).join('\n'));
const code = run(['ffmpeg', '-y', '-v', 'error', '-threads', '8', '-f', 'concat', '-safe', '0', '-i', 'work/segments/list.txt', '-i', 'work/film-audio.wav',
  '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-profile:a', 'aac_low', '-b:a', '320k', '-ar', '48000', '-ac', '2',
  '-movflags', '+faststart', '-shortest', 'two-hundred-ms.mp4']);
if (code !== 0) process.exit(code);
console.log('wrote two-hundred-ms.mp4');

// Join the rendered segments, add the score, and verify the result.  Usage: node tools/mux.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const chunks = path.join(ROOT, '.tmp', 'chunks');
const segs = Array.from({ length: 20 }, (_, i) => path.join(chunks, `seg_${String(i).padStart(2, '0')}.mp4`));
for (const s of segs) if (!fs.existsSync(s)) throw new Error('missing segment ' + s);
const list = path.join(chunks, 'list.txt');
fs.writeFileSync(list, segs.map((s) => `file '${s.replace(/\\/g, '/')}'`).join('\n'));
const out = path.join(ROOT, 'every-hour-at-once.mp4');
const wav = path.join(ROOT, '.tmp', 'score.wav');
const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 26 });

// ffmpeg's AAC stops well short of a 320k target on this material; quality mode 4 actually lands at about 320 kb/s
run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', wav,
  '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-profile:a', 'aac_low', ...(process.env.AAC_ARGS || '-q:a 4 -aac_pns 0 -cutoff 20000').split(' '), '-ar', '48000', '-ac', '2',
  '-t', '100', '-movflags', '+faststart', '-threads', '8', out]);

run('ffmpeg', ['-v', 'error', '-threads', '8', '-i', out, '-f', 'null', '-']); // decodes cleanly or throws
const probe = JSON.parse(run('ffprobe', ['-v', 'error', '-count_frames', '-show_entries',
  'stream=codec_type,codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_read_frames,duration,sample_rate,channels,bit_rate,color_space,color_primaries,color_transfer:format=duration,size,bit_rate', '-of', 'json', out]));
console.log(JSON.stringify(probe, null, 1));
const head = fs.readFileSync(out).subarray(0, 4000).toString('latin1');
console.log('faststart (moov before mdat):', head.indexOf('moov') >= 0 && (head.indexOf('mdat') < 0 || head.indexOf('moov') < head.indexOf('mdat')));

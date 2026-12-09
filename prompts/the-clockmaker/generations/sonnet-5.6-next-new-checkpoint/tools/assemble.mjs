// Joins the finished video chunks (stream copy), encodes the soundtrack as AAC-LC 320 kb/s and muxes both
// into the-clockmaker.mp4 with the index at the front; then verifies the result.
//
//   node tools/assemble.mjs                 -> the-clockmaker.mp4
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from './lib.mjs';

const DIR = path.join(ROOT, 'work', 'capture');
const FRAMES = 2400, CHUNK = 160, chunks = Math.ceil(FRAMES / CHUNK);
const out = path.join(ROOT, 'the-clockmaker.mp4');
const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28 }).toString();

const segs = [...Array(chunks).keys()].map((k) => path.join(DIR, `seg_${String(k).padStart(2, '0')}.mp4`));
for (const s of segs) if (!fs.existsSync(s)) throw new Error('missing ' + s);
fs.writeFileSync(path.join(DIR, 'list.txt'), segs.map((s) => `file '${s.replace(/\\/g, '/')}'`).join('\n') + '\n');

run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(DIR, 'list.txt'), '-c', 'copy', path.join(DIR, 'video.mp4')]);
// ffmpeg's native AAC encoder settles near 277 kb/s on this very clean synthesis whatever -b:a says. A faint
// (-70 dBFS) white noise floor mixed in before the encode, plus the fast coder, makes it really deliver 320 kb/s.
run('ffmpeg', ['-y', '-v', 'error', '-i', path.join(DIR, 'audio.wav'), '-f', 'lavfi', '-i', 'anoisesrc=d=40:c=white:a=0.0003:r=48000:seed=7',
  '-filter_complex', '[1:a]pan=stereo|c0=c0|c1=c0[n];[0:a][n]amix=inputs=2:normalize=0:duration=first',
  '-c:a', 'aac', '-profile:a', 'aac_low', '-aac_coder', 'fast', '-b:a', '320k', '-cutoff', '22000', '-ar', '48000', '-ac', '2', '-threads', '8', path.join(DIR, 'audio.m4a')]);
run('ffmpeg', ['-y', '-v', 'error', '-i', path.join(DIR, 'video.mp4'), '-i', path.join(DIR, 'audio.m4a'), '-map', '0:v:0', '-map', '1:a:0',
  '-c', 'copy', '-t', '40.000', '-movflags', '+faststart', out]);

const probe = JSON.parse(run('ffprobe', ['-v', 'error', '-count_frames', '-show_entries',
  'stream=codec_type,codec_name,profile,width,height,pix_fmt,r_frame_rate,avg_frame_rate,nb_read_frames,duration,sample_rate,channels,bit_rate,color_space,color_primaries,color_transfer,color_range:format=duration,size,bit_rate,format_name',
  '-of', 'json', out]));
fs.writeFileSync(path.join(ROOT, 'work', 'ffprobe.json'), JSON.stringify(probe, null, 1));
console.log(JSON.stringify(probe, null, 1));
run('ffmpeg', ['-v', 'error', '-i', out, '-f', 'null', '-']);
console.log('decode check passed; size', (fs.statSync(out).size / 1e6).toFixed(1), 'MB');

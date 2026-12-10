// Join the captured segments without re-encoding, add the soundtrack, then verify the file.
// This is an ffmpeg encode (of the audio), so run it through the GPU queue:
//   node D:/demos/_gpu/turn.mjs --name spectrum-slices -- node tools/mux.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './browser.mjs';

const dir = path.join(ROOT, 'capture');
const out = path.join(ROOT, 'spectrum-slices.mp4');
const segments = [0, 400, 800, 1200, 1600, 2000].map((f) => `seg_${String(f).padStart(5, '0')}.mp4`);
const missing = segments.filter((n) => !fs.existsSync(path.join(dir, n)));
if (missing.length) { console.log('segments still missing:', missing.join(' ')); process.exit(1); }

fs.writeFileSync(path.join(dir, 'list.txt'), segments.map((s) => `file '${s}'`).join('\n') + '\n');
const raw = ['-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', 'capture/audio.f32'];
const aac = ['-c:a', 'aac', '-profile:a', 'aac_low', '-b:a', '320k', '-ar', '48000'];
// FFmpeg's AAC encoder spends fewer bits than asked on simple material. Try its settings and
// keep the one whose real rate comes closest to 320 kb/s.
// (Asking for more than 320 kb/s is how it is made to actually spend 320.)
let best = { extra: [], off: Infinity };
const tries = [];
for (const rate of ['320k', '360k', '400k', '450k', '520k']) for (const coder of [[], ['-aac_coder', 'fast']]) tries.push(['-b:a', rate, ...coder]);
for (const extra of tries) {
  if (best.off < 4000) break;
  const tmp = path.join(dir, 'aac-try.m4a');
  spawnSync('ffmpeg', ['-v', 'error', '-y', ...raw, ...aac, ...extra, '-t', '40', '-threads', '8', tmp], { cwd: ROOT, stdio: 'inherit' });
  const rate = +spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=bit_rate', '-of', 'csv=p=0', tmp], { encoding: 'utf8' }).stdout.trim();
  console.log('aac', extra.join(' ') || '(default)', rate);
  if (Math.abs(rate - 320000) < best.off) best = { extra, off: Math.abs(rate - 320000) };
  fs.rmSync(tmp, { force: true });
}
const mux = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'capture/list.txt', ...raw,
  '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
  // The segments carry only the matrix tag: write all of BT.709 into the stream (still a copy).
  '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0',
  ...aac, ...best.extra,
  '-t', '40', '-movflags', '+faststart', '-threads', '8', out], { cwd: ROOT, stdio: 'inherit' });
if (mux.status !== 0) process.exit(1);

const probe = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries',
  'stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_read_frames,duration,color_space,color_primaries,color_transfer,color_range,sample_rate,channels,bit_rate:format=duration,size,bit_rate',
  '-of', 'json', out], { encoding: 'utf8' });
fs.writeFileSync(path.join(dir, 'ffprobe.json'), probe.stdout);
console.log(probe.stdout);
const decode = spawnSync('ffmpeg', ['-v', 'error', '-threads', '8', '-i', out, '-f', 'null', '-'], { encoding: 'utf8' });
console.log('decode check:', decode.status === 0 && !decode.stderr.trim() ? 'clean' : decode.stderr.slice(0, 2000));
const loud = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', out, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const summary = loud.slice(loud.lastIndexOf('Summary:'));
fs.writeFileSync(path.join(ROOT, 'audio_report', 'mp4_ebur128.txt'), summary);
console.log(summary);
console.log('muxed', new Date().toTimeString().slice(0, 8));

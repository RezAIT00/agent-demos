// Assembles the delivery files from a finished render and the soundtrack, one stage at a time:
//   node tools/encode.mjs <name> master|x|sheet
// master: sonnet_creates.mp4   (H.264 High, yuv420p, crf 16, AAC 320k 48 kHz, faststart, 3600 frames)
// x:      sonnet_creates_x.mp4 (same cut, two-pass, under 60 MB)
// audio:  re-muxes soundtrack.wav into both files, video copied bit for bit
// sheet:  contact_sheet.png    (2 frames per second of the master)
// Every ffmpeg is capped at 8 threads and runs below normal priority. Each output is flushed to disk
// and then fully decoded before the stage is reported as done.
import { spawnSync } from 'node:child_process';
import { readdirSync, writeFileSync, rmSync, renameSync, statSync, openSync, fsyncSync, closeSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './cdp.mjs';

// child processes inherit a below-normal priority class on Windows
os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL);

const [name = 'final', stage = 'master'] = process.argv.slice(2);
const T = '8';
const dir = path.join(ROOT, 'work', name);
const segs = readdirSync(dir).filter(f => /^seg_\d+\.mkv$/.test(f)).sort();
const list = path.join(dir, 'concat.txt');
const run = args => {
  const t = Date.now();
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-filter_threads', T, '-filter_complex_threads', T, ...args], { stdio: 'inherit', cwd: dir });
  if (r.status !== 0) throw new Error('ffmpeg failed: ' + args.join(' '));
  console.log(`  ${((Date.now() - t) / 1000).toFixed(0)} s: ${path.basename(args[args.length - 1])}`);
};
const flush = p => { const fd = openSync(p, 'r+'); fsyncSync(fd); closeSync(fd); };
const check = p => {
  flush(p);
  const d = spawnSync('ffmpeg', ['-v', 'error', '-xerror', '-threads', T, '-i', p, '-f', 'null', '-'], { encoding: 'utf8' });
  if (d.status !== 0 || d.stderr.trim()) throw new Error(`decode of ${p} failed: ${d.stderr}`);
  const n = spawnSync('ffprobe', ['-v', 'error', '-threads', T, '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', p], { encoding: 'utf8' });
  const frames = parseInt(n.stdout, 10);
  if (frames !== 3600) throw new Error(`${p}: ${frames} frames`);
  console.log(`  flushed, full decode clean, ${frames} frames, ${(statSync(p).size / 1e6).toFixed(2)} MB: ${path.basename(p)}`);
};

const master = path.join(ROOT, 'sonnet_creates.mp4');
const x = path.join(ROOT, 'sonnet_creates_x.mp4');
const video = ['-threads', T, '-f', 'concat', '-safe', '0', '-i', list];
const audio = ['-i', path.join(ROOT, 'soundtrack.wav')];
const colour = ['-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
const tag = ['-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0'];
const common = ['-map', '0:v:0', '-map', '1:a:0', '-frames:v', '3600', '-r', '60'];

if (stage === 'master' || stage === 'x') {
  if (segs.length !== 12) throw new Error(`expected 12 segments, found ${segs.length}`);
  writeFileSync(list, segs.map(s => `file '${path.join(dir, s).replace(/\\/g, '/')}'`).join('\n') + '\n');
}

if (stage === 'master') {
  run([...video, ...audio, ...common, '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '16', '-threads', T, ...colour, ...tag,
    '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-movflags', '+faststart', master]);
  check(master);
} else if (stage === 'x') {
  let rate = 7400;
  for (;;) {
    const v = ['-c:v', 'libx264', '-profile:v', 'high', '-level', '4.2', '-preset', 'slow', '-b:v', `${rate}k`, '-maxrate', `${Math.round(rate * 1.7)}k`, '-bufsize', `${rate * 3}k`, '-g', '120', '-threads', T, ...colour, ...tag];
    run([...video, '-map', '0:v:0', '-frames:v', '3600', '-r', '60', ...v, '-pass', '1', '-passlogfile', 'x264pass', '-an', '-f', 'mp4', 'pass1.mp4']);
    run([...video, ...audio, ...common, ...v, '-pass', '2', '-passlogfile', 'x264pass', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-movflags', '+faststart', x]);
    const size = statSync(x).size;
    console.log(`  x version: ${(size / 1e6).toFixed(2)} MB at ${rate} kb/s`);
    if (size <= 59.5e6) break;
    rate = Math.floor(rate * 58.5e6 / size);
  }
  for (const f of readdirSync(dir)) if (f.startsWith('x264pass') || f === 'pass1.mp4') rmSync(path.join(dir, f));
  check(x);
} else if (stage === 'audio') {
  // put a new soundtrack into both files without touching the video stream
  // 320k for both: at 256k the AAC of the X version overshot to -0.6 dBTP on a wave impact at 7.0 s
  for (const [file, rate] of [[master, '320k'], [x, '320k']]) {
    const tmp = file.replace(/\.mp4$/, '.new.mp4');
    run(['-i', file, ...audio, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', rate, '-ar', '48000', '-movflags', '+faststart', tmp]);
    check(tmp);
    renameSync(tmp, file);
  }
} else if (stage === 'sheet') {
  const sheet = path.join(ROOT, 'contact_sheet.png');
  run(['-threads', T, '-i', master, '-vf', "select='not(mod(n\\,30))',scale=384:216:in_color_matrix=bt709,tile=10x12:padding=4:color=0x303030", '-frames:v', '1', sheet]);
  flush(sheet);
} else throw new Error('stage must be master, x, audio or sheet');

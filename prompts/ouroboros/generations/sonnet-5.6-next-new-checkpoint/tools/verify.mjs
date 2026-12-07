// Checks run on the finished files (not on the page), and the stills.
//   node verify.mjs
// Writes build/verify.txt, build/video_every_second.png, build/seam_frames.png,
// build/waveform.png, build/spectrogram.png and stills/*.png.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './server.mjs';

const B = path.join(ROOT, 'build');
const film = path.join(ROOT, 'ouroboros.mp4'), loop = path.join(ROOT, 'loop-check.mp4');
const out = [];
const say = s => { console.log(s); out.push(s); };
const ff = (args, opts = {}) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-y', '-threads', '8', ...args], { encoding: opts.binary ? 'buffer' : 'utf8', maxBuffer: 1 << 29, cwd: B });
  if (r.status !== 0) throw new Error('ffmpeg ' + args.join(' ') + '\n' + String(r.stderr).slice(-2000));
  return r;
};

for (const f of [film, loop]) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries',
    'stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_read_frames,duration,sample_rate,channels,bit_rate:format=duration,size', '-of', 'compact', f], { encoding: 'utf8' });
  say(`== ffprobe ${path.basename(f)}\n${r.stdout.trim()}`);
}
// faststart: the moov box has to come before mdat
for (const f of [film, loop]) {
  const head = fs.readFileSync(f).subarray(0, 1 << 22);
  const moov = head.indexOf('moov'), mdat = head.indexOf('mdat');
  say(`faststart ${path.basename(f)}: ${moov > 0 && (mdat < 0 || moov < mdat) ? 'yes' : 'NO'}`);
}

// loudness
const eb = ff(['-i', film, '-map', '0:a', '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr;
const summary = eb.slice(eb.lastIndexOf('Summary:'));
say('== ebur128 ouroboros.mp4\n' + summary.trim());

// pictures: every second, and the frames either side of the seam
ff(['-v', 'error', '-i', film, '-vf', "select='not(mod(n\\,60))',scale=480:270:flags=lanczos,tile=5x6", '-frames:v', '1', 'video_every_second.png']);
ff(['-v', 'error', '-i', loop, '-vf', "select='between(n\\,1797\\,1802)',scale=640:360:flags=lanczos,tile=3x2", '-frames:v', '1', 'seam_frames.png']);

// change between consecutive frames through the whole loop-check (both inner seams included)
ff(['-v', 'error', '-i', loop, '-vf', 'scale=480:270,format=gray,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=loopdiff.txt', '-an', '-f', 'null', '-']);
const diffs = fs.readFileSync(path.join(B, 'loopdiff.txt'), 'utf8').split('\n').filter(l => l.includes('YAVG=')).map(l => Number(l.split('=')[1]));
const d = i => diffs[i - 1];       // change from frame i-1 to frame i (the filter starts at frame 1)
say(`== frame-to-frame change in loop-check.mp4 (${diffs.length + 1} frames)`);
for (const s of [1800, 3600]) {
  say(`seam at frame ${s}: ` + [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(k => `${k === 0 ? '[' : ''}${d(s + k).toFixed(2)}${k === 0 ? ']' : ''}`).join(' '));
}
const med = a => { const q = [...a].sort((x, y) => x - y); return q[q.length >> 1]; };
const spikes = [];
for (let i = 1; i <= diffs.length; i++) {
  if (i % 60 === 0 && i % 1800 !== 0) continue;                       // key frames: judged separately below
  const near = [];
  for (let k = -8; k <= 8; k++) if (k && i + k >= 1 && i + k <= diffs.length && (i + k) % 60) near.push(d(i + k));
  const ratio = d(i) / (med(near) + 0.25);
  if (ratio > 1.45) spikes.push(`${i} (x${ratio.toFixed(2)})`);
}
say(`sudden jumps (excluding key frames): ${spikes.length}${spikes.length ? ' -> ' + spikes.slice(0, 40).join(', ') : ''}`);
const kf = [];
for (let i = 60; i < 1800; i += 60) kf.push(d(i) / (med([d(i - 3), d(i - 2), d(i + 2), d(i + 3)]) + 0.25));
say(`change on encoder key frames relative to neighbours: median x${med(kf).toFixed(2)}, max x${Math.max(...kf).toFixed(2)}`);

// audio seam in the encoded loop-check, and pictures of the sound
const pcm = ff(['-v', 'error', '-i', loop, '-map', '0:a', '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], { binary: true }).stdout;
const x = new Float32Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.length));
const n = x.length / 2;
const step = new Float32Array(n - 1);
let peak = 0;
for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(x[2 * i]), Math.abs(x[2 * i + 1]));
for (let i = 1; i < n; i++) step[i - 1] = Math.max(Math.abs(x[2 * i] - x[2 * i - 2]), Math.abs(x[2 * i + 1] - x[2 * i - 1]));
const sorted = Float32Array.from(step).sort();
const p999 = sorted[Math.floor(sorted.length * 0.999)];
say(`== audio of loop-check.mp4: ${n} samples per channel, sample peak ${peak.toFixed(3)}, 99.9th percentile sample step ${p999.toFixed(3)}, largest step ${sorted[sorted.length - 1].toFixed(3)}`);
const rms = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[2 * i] ** 2 + x[2 * i + 1] ** 2; return 10 * Math.log10(s / (2 * (b - a)) + 1e-12); };
for (const s of [1440000, 2880000]) {
  let worst = 0;
  for (let i = s - 480; i < s + 480; i++) worst = Math.max(worst, step[i - 1]);
  say(`seam at sample ${s}: largest step within 10 ms ${worst.toFixed(3)}; RMS 100 ms before ${rms(s - 4800, s).toFixed(1)} dB, after ${rms(s, s + 4800).toFixed(1)} dB`);
}
let quiet = 0;
for (let i = 0; i + 2400 <= n - 2400; i += 2400) if (rms(i, i + 2400) < -45) quiet++;
say(`50 ms windows below -45 dB (dropouts): ${quiet}`);
ff(['-v', 'error', '-i', loop, '-filter_complex', 'showwavespic=s=1800x360:split_channels=1:colors=0x7fb7ff|0xffc27f', '-frames:v', '1', 'waveform.png']);
ff(['-v', 'error', '-i', loop, '-lavfi', 'showspectrumpic=s=1600x600:legend=1:fscale=log:gain=2', 'spectrogram.png']);

// stills, taken from the finished film
const stillDir = path.join(ROOT, 'stills');
fs.mkdirSync(stillDir, { recursive: true });
for (const f of fs.readdirSync(stillDir)) fs.unlinkSync(path.join(stillDir, f));
const stills = [
  [0, 'marble_frame0'], [45, 'through_the_glass'], [180, 'galaxy'], [300, 'nebula'], [480, 'solar_system'], [720, 'blue_world'],
  [1020, 'coastline'], [1200, 'city'], [1320, 'the_window'], [1455, 'room'], [1740, 'marble_in_hand'], [1799, 'last_frame_before_seam'],
];
for (const [frame, name] of stills) {
  const file = path.join(stillDir, `${String(frame).padStart(4, '0')}_${name}.png`);
  ff(['-v', 'error', '-i', film, '-vf', `select='eq(n\\,${frame})'`, '-frames:v', '1', file]);
}
say(`stills: ${fs.readdirSync(stillDir).length} PNGs in ${stillDir}`);
fs.writeFileSync(path.join(B, 'verify.txt'), out.join('\n') + '\n');

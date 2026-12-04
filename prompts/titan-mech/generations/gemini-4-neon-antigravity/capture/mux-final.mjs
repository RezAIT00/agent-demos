import { execFileSync, spawnSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const VIDEO_IN = path.join(__dirname, 'titan-mech-video.mp4');
const AUDIO_IN = path.join(ROOT, 'audio', 'titan-mech-mix.wav');
const FINAL_MP4 = path.join(ROOT, 'titan-mech.mp4');

const args = [
  '-y',
  '-i', VIDEO_IN,
  '-i', AUDIO_IN,
  '-map', '0:v:0',
  '-map', '1:a:0',
  '-c:v', 'copy',
  '-c:a', 'aac',
  '-profile:a', 'aac_low',
  '-b:a', '256k',
  '-ar', '48000',
  '-ac', '2',
  '-t', '15.000',
  '-movflags', '+faststart',
  FINAL_MP4
];

console.log('Muxing final MP4:');
console.log('ffmpeg ' + args.map(a => a.includes(' ') ? `"${a}"` : a).join(' '));

const mux = spawnSync('ffmpeg', args, { encoding: 'utf8' });
if (mux.status !== 0) {
  console.error('Mux failed:', mux.stderr);
  process.exit(1);
}

// Run full ffprobe verification
const probe = JSON.parse(execFileSync('ffprobe', [
  '-v', 'error',
  '-count_frames',
  '-show_format',
  '-show_streams',
  '-of', 'json',
  FINAL_MP4
], { encoding: 'utf8' }));

// Measure decoded AAC loudness & true peak directly from titan-mech.mp4
const ln = spawnSync('ffmpeg', [
  '-i', FINAL_MP4,
  '-map', '0:a:0',
  '-af', 'loudnorm=I=-16.0:TP=-1.0:LRA=12:print_format=json',
  '-f', 'null', '-'
], { encoding: 'utf8' });
const m = ln.stderr.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
const audioLoudness = m ? JSON.parse(m[0]) : {};

const v = probe.streams.find(s => s.codec_type === 'video');
const a = probe.streams.find(s => s.codec_type === 'audio');
const sizeBytes = fs.statSync(FINAL_MP4).size;

console.log('\n=== FINAL MP4 FFPROBE SUMMARY ===');
console.log(JSON.stringify({
  path: FINAL_MP4,
  size_bytes: sizeBytes,
  size_mb: (sizeBytes / (1024 * 1024)).toFixed(2),
  format_duration: probe.format.duration,
  video: {
    codec: v.codec_name,
    profile: v.profile,
    pix_fmt: v.pix_fmt,
    width: v.width,
    height: v.height,
    r_frame_rate: v.r_frame_rate,
    avg_frame_rate: v.avg_frame_rate,
    nb_frames: v.nb_frames,
    nb_read_frames: v.nb_read_frames,
    duration: v.duration,
    bit_rate: v.bit_rate
  },
  audio: {
    codec: a.codec_name,
    profile: a.profile,
    sample_rate: a.sample_rate,
    channels: a.channels,
    channel_layout: a.channel_layout,
    bit_rate: a.bit_rate,
    duration: a.duration,
    integrated_lufs: audioLoudness.input_i,
    true_peak_dbtp: audioLoudness.input_tp,
    lra: audioLoudness.input_lra
  }
}, null, 2));

// join the 20 segments (stream copy) and mux the AAC audio: node tools/assemble.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { root } from './harness.mjs';
const vdir = path.join(root, 'video');
const st = JSON.parse(fs.readFileSync(path.join(vdir, 'state.json'), 'utf8'));
if (st.done.length !== 20) throw new Error('segments done: ' + st.done.length);
const list = st.done.map((s) => `file 'seg_${String(s).padStart(4, '0')}.mp4'`).join('\n') + '\n';
fs.writeFileSync(path.join(vdir, 'list.txt'), list);
const only = path.join(root, 'tmp', 'video_only.mp4');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(vdir, 'list.txt'), '-c', 'copy', only], { stdio: 'inherit' });
execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', '2', '-i', only, '-i', path.join(root, 'audio', 'music.wav'), '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-ac', '2', '-t', '40', '-movflags', '+faststart', path.join(root, 'mogged.mp4')], { stdio: 'inherit' });
console.log(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,avg_frame_rate,nb_read_frames,duration,sample_rate,channels,bit_rate,color_space,color_primaries,color_transfer:format=duration,size,bit_rate', '-of', 'default=nw=1', path.join(root, 'mogged.mp4')], { encoding: 'utf8' }));

// Everything derived from the finished film: probe, decode check, stills, review sheets, sound report.
//   node D:/demos/_gpu/turn.mjs --name two-hundred-ms -- node tools/deliver.mjs [--noreport]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './lib.mjs';
import { sheet } from './sheet.mjs';

const MP4 = path.join(ROOT, 'two-hundred-ms.mp4');
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, ...opts });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed: ${r.stderr}`);
  return r;
};

// ---- probe and a full decode
const probe = JSON.parse(run('ffprobe', ['-v', 'error', '-count_frames', '-show_entries',
  'stream=codec_type,codec_name,profile,pix_fmt,width,height,r_frame_rate,nb_read_frames,duration,sample_rate,channels,bit_rate:format=duration,size,bit_rate', '-of', 'json', MP4]).stdout);
fs.writeFileSync(path.join(ROOT, 'work', 'ffprobe.json'), JSON.stringify(probe, null, 2));
const v = probe.streams.find((s) => s.codec_type === 'video'), a = probe.streams.find((s) => s.codec_type === 'audio');
console.log(`video: ${v.codec_name} ${v.profile} ${v.pix_fmt} ${v.width}x${v.height} ${v.r_frame_rate} fps, ${v.nb_read_frames} frames, ${v.duration} s`);
console.log(`audio: ${a.codec_name} ${a.profile} ${a.sample_rate} Hz ${a.channels} ch ${a.bit_rate} b/s, ${a.duration} s`);
console.log(`file: ${probe.format.size} bytes, ${probe.format.duration} s`);
const dec = run('ffmpeg', ['-v', 'error', '-threads', '8', '-i', MP4, '-f', 'null', '-']);
console.log(`full decode: ${dec.stderr.trim() ? dec.stderr.trim() : 'clean'}`);

// ---- stills, taken from the finished video by frame number
const STILLS = [
  ['frame0', 0], ['touch_registers', 4.5], ['display_stack', 6.1], ['chip_die', 10.2], ['bilbao_rooftops', 15.3], ['mast_array', 17.5],
  ['fibre_core', 21.8], ['cable_layers', 24.0], ['seabed_repeater', 29.2], ['seabed_whale', 30.45], ['data_centre_campus', 37.35],
  ['nand_cell', 42.9], ['new_york', 47.6], ['author_phone', 51.2], ['red_pixel', 52.55], ['orbit', 59.5],
];
const stillDir = path.join(ROOT, 'stills');
fs.rmSync(stillDir, { recursive: true, force: true });
fs.mkdirSync(stillDir, { recursive: true });
const pick = (frames, pattern) => run('ffmpeg', ['-v', 'error', '-y', '-threads', '8', '-i', MP4, '-vf',
  `select='${frames.map((f) => `eq(n\\,${f})`).join('+')}',scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24`, '-fps_mode', 'passthrough', pattern]);
const stillFrames = STILLS.map(([, t]) => Math.round(t * 60));
pick(stillFrames, path.join(stillDir, 'tmp_%02d.png'));
STILLS.forEach(([name, t], i) => fs.renameSync(path.join(stillDir, `tmp_${String(i + 1).padStart(2, '0')}.png`),
  path.join(stillDir, `${String(i + 1).padStart(2, '0')}_${name}_t${t.toFixed(2).padStart(5, '0')}.png`)));
console.log(`stills: ${STILLS.length} PNGs`);

// ---- review sheets: a frame from every second
const revDir = path.join(ROOT, 'work', 'review');
fs.rmSync(revDir, { recursive: true, force: true });
fs.mkdirSync(revDir, { recursive: true });
const frames = [...Array.from({ length: 60 }, (_, s) => s * 60), 3599];
pick(frames, path.join(revDir, 'f%03d.png'));
const files = frames.map((_, i) => path.join(revDir, `f${String(i + 1).padStart(3, '0')}.png`));
for (let i = 0, n = 0; i < files.length; i += 8, n++) sheet(path.join(revDir, `sheet_${String(n).padStart(2, '0')}.png`), 2, files.slice(i, i + 8), 960);
console.log(`review sheets: ${Math.ceil(files.length / 8)} (8 seconds each)`);

// ---- the sound proof, measured on the film's own audio track
if (!process.argv.includes('--noreport')) {
  run('node', ['tools/report.mjs', 'two-hundred-ms.mp4', 'audio_report'], { stdio: 'inherit' });
}

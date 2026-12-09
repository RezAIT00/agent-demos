// Which native-AAC settings actually deliver a 320 kb/s stream?  (audio only, a few seconds of CPU)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from './lib.mjs';
const DIR = path.join(ROOT, 'work', 'capture');
const variants = {
  A_default: ['-b:a', '320k'],
  B_cutoff20k: ['-b:a', '320k', '-cutoff', '20000'],
  C_nopns: ['-b:a', '320k', '-aac_pns', '0'],
  D_fast: ['-b:a', '320k', '-aac_coder', 'fast'],
  E_nois: ['-b:a', '320k', '-aac_is', '0', '-aac_pns', '0', '-aac_tns', '0'],
  F_360k: ['-b:a', '360k'],
  G_cbr: ['-b:a', '320k', '-cutoff', '24000', '-aac_pns', '0', '-aac_ltp', '0'],
};
for (const [k, args] of Object.entries(variants)) {
  const out = path.join(DIR, `aac_${k}.m4a`);
  try {
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(DIR, 'audio.wav'), '-c:a', 'aac', '-profile:a', 'aac_low', ...args, '-ar', '48000', '-ac', '2', '-threads', '8', out], { stdio: 'inherit' });
    const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=bit_rate,duration,nb_frames:format=bit_rate,duration,size', '-of', 'json', out]).toString());
    console.log(k, args.join(' '), '-> stream', j.streams[0].bit_rate, 'format', j.format.bit_rate, 'dur', j.format.duration, 'size', j.format.size);
  } catch (e) { console.log(k, 'failed', String(e).slice(0, 200)); }
}

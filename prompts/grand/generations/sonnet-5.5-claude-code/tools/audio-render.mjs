#!/usr/bin/env node
// Renders the soundtrack in Node.
//   node tools/audio-render.mjs                 -> audio_report/grand.wav (48 kHz stereo float)
//   node tools/audio-render.mjs --stems         -> also scratch/audio/<layer>.wav for the checks
//   node tools/audio-render.mjs --out file.wav
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (rel) => import(pathToFileURL(path.join(ROOT, 'src', rel)).href);

function writeWav(file, L, R, rate = 48000) {
  const n = L.length;
  const data = Buffer.alloc(n * 8);
  for (let i = 0; i < n; i++) {
    data.writeFloatLE(L[i], i * 8);
    data.writeFloatLE(R[i], i * 8 + 4);
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVE', 8);
  head.write('fmt ', 12);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(3, 20); // IEEE float
  head.writeUInt16LE(2, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 8, 28);
  head.writeUInt16LE(8, 32);
  head.writeUInt16LE(32, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.concat([head, data]));
}

const args = process.argv.slice(2);
const val = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
const out = path.resolve(ROOT, val('--out') ?? 'audio_report/grand.wav');
const wantStems = args.includes('--stems');

const { renderAudio } = await src('audio/index.js');
// the same camera path the page uses: the director's if there is one, else the storyboard
const camera = fs.existsSync(path.join(ROOT, 'src/film/camera.js')) ? await src('film/camera.js') : null;
const t0 = Date.now();
let last = t0;
let stage = 'start';
const result = await renderAudio({ cameraAt: camera?.cameraAt }, {
  stems: wantStems,
  stats: true,
  onStage: (name) => {
    const now = Date.now();
    console.log(`  ${stage}: ${((now - last) / 1000).toFixed(1)} s`);
    last = now;
    stage = name;
  },
});
console.log(`  ${stage}: ${((Date.now() - last) / 1000).toFixed(1)} s`);
const seconds = (Date.now() - t0) / 1000;
const [L, R] = result.channels;
writeWav(out, L, R, result.sampleRate);
const hash = crypto
  .createHash('sha256')
  .update(Buffer.from(L.buffer, L.byteOffset, L.byteLength))
  .update(Buffer.from(R.buffer, R.byteOffset, R.byteLength))
  .digest('hex')
  .slice(0, 16);
const { ride, ...stats } = result.stats;
console.log(`rendered ${L.length} samples in ${seconds.toFixed(1)} s, sha ${hash}`);
console.log(JSON.stringify(stats));
console.log('fader range dB', Math.min(...ride).toFixed(1), Math.max(...ride).toFixed(1));
fs.mkdirSync(path.join(ROOT, 'scratch/audio'), { recursive: true });
fs.writeFileSync(
  path.join(ROOT, 'scratch/audio/render.json'),
  JSON.stringify({ seconds, hash, samples: L.length, ...stats, ride }, null, 1),
);
if (wantStems) {
  for (const [name, s] of Object.entries(result.stems)) {
    writeWav(path.join(ROOT, 'scratch/audio', `stem_${name}.wav`), s.L.subarray(0, 2400000), s.R.subarray(0, 2400000));
  }
}
console.log(`-> ${out}`);

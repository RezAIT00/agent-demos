// Render the soundtrack in Node from the same source the page ships, write a WAV.
//   node tools/audio.mjs [out.wav]
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const src = fs.readFileSync(path.join(ROOT, 'src/audio.js'), 'utf8');
const SYNTH = new Function(src + '\nreturn SYNTH;')();

export function wav(left, right, rate) {
  const n = left.length, data = Buffer.alloc(44 + n * 8);
  data.write('RIFF', 0); data.writeUInt32LE(36 + n * 8, 4); data.write('WAVE', 8);
  data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(3, 20); data.writeUInt16LE(2, 22);
  data.writeUInt32LE(rate, 24); data.writeUInt32LE(rate * 8, 28); data.writeUInt16LE(8, 32); data.writeUInt16LE(32, 34);
  data.write('data', 36); data.writeUInt32LE(n * 8, 40);
  for (let i = 0; i < n; i++) { data.writeFloatLE(left[i], 44 + i * 8); data.writeFloatLE(right[i], 48 + i * 8); }
  return data;
}

const t0 = Date.now();
const r = SYNTH();
console.log('synthesised in', ((Date.now() - t0) / 1000).toFixed(1), 's');
const out = path.resolve(ROOT, process.argv[2] || 'audio_report/soundtrack.wav');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, wav(r.left, r.right, r.sampleRate));
let peak = 0, dc = 0, nan = 0;
for (let i = 0; i < r.left.length; i++) {
  const a = r.left[i], b = r.right[i];
  if (!Number.isFinite(a) || !Number.isFinite(b)) nan++;
  peak = Math.max(peak, Math.abs(a), Math.abs(b)); dc += (a + b) / 2;
}
console.log('samples', r.left.length, 'peak', (20 * Math.log10(peak)).toFixed(2), 'dBFS', 'dc', (dc / r.left.length).toExponential(2), 'nonfinite', nan);

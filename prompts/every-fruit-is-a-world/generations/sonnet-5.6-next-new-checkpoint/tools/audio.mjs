// Render the soundtrack in Node (same code the page runs) and write a WAV.
// node tools/audio.mjs [out.wav]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = fs.readFileSync(path.join(ROOT, 'src/js/60_audio.js'), 'utf8');
const Soundtrack = new Function(code + '\nreturn Soundtrack;')();
const t0 = Date.now();
const a = Soundtrack.render();
console.log(`rendered ${a.left.length / a.sampleRate} s in ${((Date.now() - t0) / 1000).toFixed(1)} s, ${a.lufs.toFixed(2)} LUFS (own meter)`);

export function wav(a) {
  const n = a.left.length, buf = Buffer.alloc(44 + n * 8);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 8, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(3, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(a.sampleRate, 24); buf.writeUInt32LE(a.sampleRate * 8, 28); buf.writeUInt16LE(8, 32); buf.writeUInt16LE(32, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 8, 40);
  for (let i = 0; i < n; i++) { buf.writeFloatLE(a.left[i], 44 + i * 8); buf.writeFloatLE(a.right[i], 48 + i * 8); }
  return buf;
}
fs.writeFileSync(process.argv[2] || path.join(ROOT, 'work/audio.wav'), wav(a));

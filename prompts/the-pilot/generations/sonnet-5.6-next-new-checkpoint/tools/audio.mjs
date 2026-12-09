// render the soundtrack under Node (same code as the page) -> tmp/soundtrack.wav
// node tools/audio.mjs [--stems]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = fs.readFileSync(path.join(ROOT, 'src/80_audio.js'), 'utf8');
const renderSoundtrack = new Function(code + '\nreturn renderSoundtrack;')();

export function wav(left, right, sr) {
  const n = left.length, b = Buffer.alloc(44 + n * 8);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 8, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34);
  b.write('data', 36); b.writeUInt32LE(n * 8, 40);
  for (let i = 0; i < n; i++) { b.writeFloatLE(left[i], 44 + i * 8); b.writeFloatLE(right[i], 48 + i * 8); }
  return b;
}

const stems = process.argv.includes('--stems');
const t0 = Date.now();
const a = renderSoundtrack(stems);
fs.mkdirSync(path.join(ROOT, 'tmp'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'tmp/soundtrack.wav'), wav(a.left, a.right, a.sampleRate));
console.log('rendered in', Date.now() - t0, 'ms, integrated', a.lufs.toFixed(2), 'LUFS');
if (stems) {
  for (const [k, s] of Object.entries(a.stems)) {
    let e = 0, p = 0;
    for (let i = 0; i < s[0].length; i++) { const m = (s[0][i] + s[1][i]) / 2; e += m * m; p = Math.max(p, Math.abs(m)); }
    console.log(k.padEnd(12), 'rms', (10 * Math.log10(e / s[0].length + 1e-12)).toFixed(1), 'dB  peak', (20 * Math.log10(p + 1e-12)).toFixed(1));
  }
}

// Run the page's own synthesiser in Node for quick iteration: writes a 32-bit float WAV and
// prints loudness by section. (The film's audio is taken from window.renderAudio() in the page.)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'src/js/80_audio.js'), 'utf8').replace(/\r\n/g, '\n');
const synth = new Function(src.slice(src.indexOf('function synthSoundtrack'), src.indexOf('const audioEvents')) + 'return synthSoundtrack;')();

const nandStart = 42.2, nandDone = 43.1;
const ev = {
  tap: 3.0, registered: 3.75, localRed: 4.05, pixelRed: 52.5, nandDone,
  electrons: Array.from({ length: 18 }, (_, k) => nandStart + (k * (nandDone - nandStart - 0.14)) / 17),
};
const t0 = Date.now();
const a = synth(ev);
console.log(`synthesised in ${((Date.now() - t0) / 1000).toFixed(1)} s, integrated (in code) ${a.lufs.toFixed(2)} LUFS`);

export function writeWav(file, L, R, sr = 48000) {
  const n = L.length, data = Buffer.alloc(n * 8);
  for (let i = 0; i < n; i++) { data.writeFloatLE(L[i], i * 8); data.writeFloatLE(R[i], i * 8 + 4); }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(sr, 24);
  h.writeUInt32LE(sr * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}
const out = process.argv[2] || path.join(ROOT, 'work', 'audio.wav');
writeWav(out, a.left, a.right);

let peak = 0, dc = [0, 0];
for (let i = 0; i < a.left.length; i++) { peak = Math.max(peak, Math.abs(a.left[i]), Math.abs(a.right[i])); dc[0] += a.left[i]; dc[1] += a.right[i]; }
console.log(`sample peak ${(20 * Math.log10(peak)).toFixed(2)} dBFS, DC ${(dc[0] / a.left.length).toExponential(1)} ${(dc[1] / a.left.length).toExponential(1)}`);
// 3 s windows, for a feel of the balance across the film
const line = [];
for (let s = 0; s < 60; s += 2) {
  let e = 0;
  for (let i = s * 48000; i < (s + 2) * 48000; i++) e += a.left[i] ** 2 + a.right[i] ** 2;
  line.push(`${s}:${(10 * Math.log10(e / (4 * 48000) + 1e-12)).toFixed(1)}`);
}
console.log(line.join('  '));

// Renders the score in Node from the same sources the page uses, writes soundtrack.wav and prints its measurements.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT } from './cdp.mjs';

const ctx = { console, Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint16Array, Uint8Array, Map, Set, Array, Object, Number, String, Error, JSON, Proxy, Reflect, Symbol };
vm.createContext(ctx);
const src = ['00_util.js', '01_program.js', '02_timeline.js', '30_audio.js'].map(f => readFileSync(path.join(ROOT, 'src', f), 'utf8')).join('\n');
vm.runInContext(src + '\n;this.__render = renderSoundtrack;', ctx);
const t0 = Date.now();
const mix = ctx.__render();
const { L, R } = mix;
const SR = 48000, N = L.length;

const out = process.argv[2] || path.join(ROOT, 'soundtrack.wav');
const data = Buffer.alloc(N * 6);
const put = (v, o) => { let q = Math.round(Math.max(-1, Math.min(1, v)) * 8388607); if (q < 0) q += 0x1000000; data[o] = q & 255; data[o + 1] = (q >> 8) & 255; data[o + 2] = (q >> 16) & 255; };
for (let i = 0; i < N; i++) { put(L[i], i * 6); put(R[i], i * 6 + 3); }
const head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16);
head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(SR, 24); head.writeUInt32LE(SR * 6, 28); head.writeUInt16LE(6, 32); head.writeUInt16LE(24, 34);
head.write('data', 36); head.writeUInt32LE(data.length, 40);
writeFileSync(out, Buffer.concat([head, data]));

let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const nonzero = (a, b) => { let n = 0; for (let i = Math.round(a * SR); i < Math.round(b * SR); i++) if (L[i] !== 0 || R[i] !== 0) n++; return n; };
const rms = (a, b) => { let s = 0, n = 0; for (let i = Math.round(a * SR); i < Math.round(b * SR); i++) { s += L[i] * L[i] + R[i] * R[i]; n += 2; } return (10 * Math.log10(s / n + 1e-20)).toFixed(1); };
console.log(`composed in ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${out}`);
console.log(`integrated ${mix.lufs.toFixed(2)} LUFS, true peak ${mix.truePeakDb.toFixed(2)} dBTP, sample peak ${(20 * Math.log10(peak)).toFixed(2)} dBFS, gain ${mix.gainDb.toFixed(2)} dB`);
console.log(`non-zero samples 47.00-47.93: ${nonzero(47.0, 47.93)}; first 90 ms: ${nonzero(0, 0.09)}; last 0.4 s: ${nonzero(59.6, 60)}`);
const spans = [[0, 1], [1, 3], [3, 5], [5, 7], [7, 9], [9, 11], [11, 13], [13, 15], [15, 17], [17, 19], [19, 21], [21, 23], [23, 25], [25, 27], [27, 29], [29, 29.25], [29.25, 29.5], [29.5, 31.5], [31.5, 35], [35, 41], [41, 45], [45, 47], [47, 49], [49, 52], [52, 60]];
console.log(spans.map(([a, b]) => `${a}-${b}: ${rms(a, b)}`).join(' | '));

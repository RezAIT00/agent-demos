// Renders the soundtrack in Node (same module the page uses) to work/audio.wav and work/audio.f32
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderScore, encodeWav, loudness } from '../src/audio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const t0 = performance.now();
const a = renderScore();
console.log('rendered in', ((performance.now() - t0) / 1000).toFixed(1), 's, integrated', loudness(Float64Array.from(a.left), Float64Array.from(a.right)).toFixed(2), 'LUFS');
fs.writeFileSync(path.join(root, 'work/audio.wav'), Buffer.from(encodeWav(a)));
const f = new Float32Array(a.left.length * 2);
for (let i = 0; i < a.left.length; i++) { f[i * 2] = a.left[i]; f[i * 2 + 1] = a.right[i]; }
fs.writeFileSync(path.join(root, 'work/audio.f32'), Buffer.from(f.buffer));

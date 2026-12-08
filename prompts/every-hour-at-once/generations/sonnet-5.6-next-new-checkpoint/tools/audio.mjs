// Render the score in Node (the same module the page uses) to a float WAV for inspection.
//   node tools/audio.mjs [out.wav]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderScore, toWav, integratedLoudness } from '../src/audio.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || path.join(ROOT, '.tmp', 'score.wav');
const t0 = Date.now();
const a = renderScore();
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.from(toWav(a)));
let peak = 0, dcL = 0, dcR = 0;
for (let i = 0; i < a.left.length; i++) { peak = Math.max(peak, Math.abs(a.left[i]), Math.abs(a.right[i])); dcL += a.left[i]; dcR += a.right[i]; }
console.log('rendered in', ((Date.now() - t0) / 1000).toFixed(1), 's ->', out);
console.log('integrated', integratedLoudness(a.left, a.right).toFixed(2), 'LUFS, sample peak', (20 * Math.log10(peak)).toFixed(2), 'dBFS, DC', (dcL / a.left.length).toExponential(1), (dcR / a.right.length).toExponential(1));

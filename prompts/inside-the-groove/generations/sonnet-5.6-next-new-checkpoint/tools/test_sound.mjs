import path from 'node:path';
import { loadAudioLib, writeWav, ROOT } from './lib.mjs';

const { K, TM, Synth, Rec, Sound } = await loadAudioLib(['00_core.js', '20_song.js', '21_synth.js', '22_record.js', '23_soundtrack.js'], ['K', 'U', 'TM', 'Song', 'DSP', 'Synth', 'Rec', 'Sound']);
let t0 = performance.now();
const mix = Synth.renderSong(28);
const g0 = -2.0, g1 = 26.0;
const cut = Rec.cut(mix.L, mix.R, g0, g1);
const spiral = Rec.buildSpiral(cut.dL, cut.dR, g0, g1);
const yL = Rec.trace(cut.dL, +1, g0, spiral), yR = Rec.trace(cut.dR, -1, g0, spiral);
console.log('record built', ((performance.now() - t0) / 1000).toFixed(2));
t0 = performance.now();
const out = Sound.render({ yL, yR, g0 }, { stems: true });
console.log('soundtrack', ((performance.now() - t0) / 1000).toFixed(2), 's  integrated', out.integrated.toFixed(2), 'gain', out.gainDb.toFixed(2));
writeWav(path.join(ROOT, '.tmp', 'soundtrack.wav'), [out.L, out.R]);
// per-stem short-term overview
const rmsDb = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return (10 * Math.log10(s / (b - a) + 1e-20)).toFixed(0).padStart(4); };
const spans = [[0, 3], [3, 15], [15, 28], [28, 40], [40, 47], [47, 50], [50, 60]];
console.log('stem      ' + spans.map((s) => (s[0] + '-' + s[1]).padStart(7)).join(''));
for (const [name, st] of Object.entries(out.stems)) console.log(name.padEnd(10) + spans.map(([a, b]) => rmsDb(st[0], a * 48000, b * 48000).padStart(7)).join(''));
console.log('final     ' + spans.map(([a, b]) => rmsDb(out.L, a * 48000, b * 48000).padStart(7)).join(''));
const st = Sound.loudness(out.L, out.R).shortTerm;
let s = '';
for (let i = 0; i < st.length; i += 10) s += `${(i / 10).toFixed(0)}:${st[i].toFixed(1)}  `;
console.log('short-term (window start s: LUFS)\n' + s);

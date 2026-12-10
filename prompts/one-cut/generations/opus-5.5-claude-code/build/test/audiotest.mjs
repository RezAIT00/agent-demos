// Runs the page's own soundtrack code in Node (pure JS DSP) and writes test/audio.wav
import fs from 'fs';
const src = ['01_util.js', '10_audio.js'].map(f => fs.readFileSync('src/' + f, 'utf8')).join('\n');
const fn = new Function('THREE', 'location', 'document', src + '\nconst t0 = Date.now(); const a = renderSoundtrack(); return { a, report: master.report, ms: Date.now() - t0, wav: encodeWav(a.sampleRate, a.left, a.right) };');
const r = fn({ ColorManagement: {} }, { search: '?render=1' }, {});
fs.writeFileSync('test/audio.wav', Buffer.from(r.wav));
console.log('synth ms', r.ms, 'report', r.report, 'samples', r.a.left.length);
// loudest events (50 ms windows)
const L = r.a.left, R = r.a.right, win = 2400, rows = [];
for (let i = 0; i < L.length; i += win) { let p = 0; for (let k = i; k < Math.min(L.length, i + win); k++) p = Math.max(p, Math.abs(L[k]), Math.abs(R[k])); rows.push([(i / 48000).toFixed(2), (20 * Math.log10(p + 1e-9)).toFixed(1)]); }
console.log(rows.map(r => r.join(':')).join('  '));

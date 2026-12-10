// render the score in node (same code as the page), write a float WAV and a stats json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(root, 'src', 'js', '80_audio.js'), 'utf8');
const factory = new Function(src + '\nreturn audioFactory;')();
const opts = process.argv[2] ? JSON.parse(process.argv[2]) : {};
const out = process.argv[3] || path.join(root, 'tmp', 'music.wav');
const t0 = Date.now();
const r = factory().render(opts);
console.log('render', ((Date.now() - t0) / 1000).toFixed(1), 's');
const n = r.left.length, buf = Buffer.alloc(44 + n * 8);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 8, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(3, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(r.sampleRate, 24); buf.writeUInt32LE(r.sampleRate * 8, 28); buf.writeUInt16LE(8, 32); buf.writeUInt16LE(32, 34); buf.write('data', 36); buf.writeUInt32LE(n * 8, 40);
for (let i = 0; i < n; i++) { buf.writeFloatLE(r.left[i], 44 + i * 8); buf.writeFloatLE(r.right[i], 48 + i * 8); }
fs.writeFileSync(out, buf);
const st = r.stats;
fs.writeFileSync(out.replace(/\.wav$/, '.json'), JSON.stringify({ integrated: st.integrated, truePeakDb: st.truePeakDb, octaves: st.octaves, hop: st.hop, shortTerm: st.shortTerm.map((v) => +v.toFixed(2)), momentary: st.momentary.map((v) => +v.toFixed(2)) }));
console.log('integrated', st.integrated.toFixed(2), 'LUFS  tp', st.truePeakDb.toFixed(2), 'dBTP');
console.log('octaves', st.octaves.map((o) => o.fc + ':' + o.db.toFixed(1)).join(' '));
const sec = [], per = Math.round(1 / st.hop);
for (let s = 0; s < 40; s += 2) sec.push(s + ':' + (st.shortTerm[Math.min(st.shortTerm.length - 1, Math.max(0, Math.round((s - 1.5) / st.hop)))] ?? 0).toFixed(1));
console.log('short-term every 2 s (centred)', sec.join(' '));

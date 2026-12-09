// Synthesise the soundtrack in Node (same code the page runs) and write audio_report/soundtrack.wav
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const src = fs.readFileSync(path.join(root, 'src/audio.js'), 'utf8');
const composeSoundtrack = new Function(src + '\nreturn composeSoundtrack;')();
const t0 = Date.now();
const a = composeSoundtrack();
console.log('synth ms', Date.now() - t0, 'internal LUFS', a.lufs.toFixed(2));
export function wav(l, r, sr) {
  const n = l.length, buf = Buffer.alloc(44 + n * 6);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 6, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 6, 28); buf.writeUInt16LE(6, 32); buf.writeUInt16LE(24, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 6, 40);
  let o = 44;
  for (let i = 0; i < n; i++) for (const c of [l, r]) { const v = Math.max(-8388608, Math.min(8388607, Math.round(c[i] * 8388607))); buf.writeIntLE(v, o, 3); o += 3; }
  return buf;
}
const out = process.argv[2] || path.join(root, '.tmp/soundtrack.wav');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, wav(a.left, a.right, a.sampleRate));
console.log('wrote', out);

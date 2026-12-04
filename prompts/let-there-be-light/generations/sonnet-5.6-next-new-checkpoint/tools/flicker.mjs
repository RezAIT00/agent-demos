// Finds flicker the full-frame mean can miss: tiles whose brightness goes one way and straight back.
//   node tools/flicker.mjs <name>
// For every half second it reports the average, over tiles and frames, of |L[f] - (L[f-1]+L[f+1])/2| relative to
// the mean level, and how often consecutive changes of a tile have opposite signs (steady motion: low).
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './cdp.mjs';

const dir = path.join(ROOT, 'work', process.argv[2] || 'draft');
const TX = 32, TY = 18, NT = TX * TY, REC = NT + 2;
const parts = readdirSync(dir).filter(f => f.endsWith('.stats')).sort().map(f => { const b = readFileSync(path.join(dir, f)); return { first: +f.match(/\d+/)[0], d: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }; });
const rows = [];
for (const p of parts) {
  const n = p.d.length / REC;
  for (let a = 0; a + 30 <= n; a += 30) {
    let second = 0, level = 0, flips = 0, moved = 0;
    for (let f = Math.max(1, a); f < Math.min(n - 1, a + 30); f++) {
      for (let i = 0; i < NT; i++) {
        const x = p.d[(f - 1) * REC + i], y = p.d[f * REC + i], z = p.d[(f + 1) * REC + i];
        second += Math.abs(y - (x + z) / 2); level += y;
        const d1 = y - x, d2 = z - y, big = Math.max(0.004, 0.08 * y);
        if (Math.abs(d1) > big && Math.abs(d2) > big) { moved++; if (d1 * d2 < 0) flips++; }
      }
    }
    rows.push({ t: (p.first + a) / 60, rel: second / Math.max(level, 1e-6), flip: moved ? flips / moved : 0, moved: moved / (30 * NT), level: level / (30 * NT) });
  }
}
console.log('t(s)   rel-2nd-diff  flip-fraction  tiles-moving  mean-lum');
for (const r of rows) if (r.level > 0.002) console.log(`${r.t.toFixed(1).padStart(5)}  ${r.rel.toFixed(3).padStart(8)}  ${r.flip.toFixed(2).padStart(10)}  ${r.moved.toFixed(3).padStart(12)}  ${r.level.toFixed(4).padStart(10)}`);

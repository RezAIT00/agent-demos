// Audits a render from its per-frame measurements:  node tools/audit.mjs <name> [--csv]
// mean-brightness jumps, short excursions that come back within a few frames, flashes per second,
// frame-difference spikes and the loop seam.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './cdp.mjs';
import { writePNG } from './png.mjs';

const name = process.argv[2] || 'draft';
const dir = path.join(ROOT, 'work', name);
const TX = 32, TY = 18, REC = TX * TY + 2;
const files = readdirSync(dir).filter(f => f.endsWith('.stats')).sort();
const parts = files.map(f => { const b = readFileSync(path.join(dir, f)); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); });
const N = parts.reduce((s, p) => s + p.length / REC, 0);
const D = new Float32Array(N * REC);
{ let o = 0; for (const p of parts) { D.set(p, o); o += p.length; } }
const mean = new Float64Array(N), diff = new Float64Array(N), code = new Float64Array(N);
for (let f = 0; f < N; f++) {
  let s = 0;
  for (let i = 0; i < TX * TY; i++) s += D[f * REC + i];
  mean[f] = s / (TX * TY); diff[f] = D[f * REC + TX * TY]; code[f] = D[f * REC + TX * TY + 1];
}
const T = f => (f / 60).toFixed(3);
console.log(`${N} frames`);

// 1. jumps of mean relative luminance from one frame to the next
const jumps = [];
for (let f = 0; f < N; f++) {
  const p = mean[(f - 1 + N) % N], d = mean[f] - p;
  if (Math.abs(d) > Math.max(0.012, 0.22 * Math.max(p, mean[f])) && Math.abs(d) > 0.004) jumps.push([f, p, mean[f]]);
}
console.log(`\nbrightness jumps (${jumps.length}):`);
console.log(jumps.map(([f, a, b]) => `  t=${T(f)} f${f}  ${a.toFixed(4)} -> ${b.toFixed(4)}`).join('\n'));

// 2. excursions: a run of 1..8 frames that sits well above or below the level on both sides of it
const exc = [];
for (let f = 0; f < N; f++) {
  for (let len = 1; len <= 8; len++) {
    const a = mean[(f - 1 + N) % N], b = mean[(f + len) % N];
    const hi = Math.max(a, b), lo = Math.min(a, b);
    let mn = Infinity, mx = -Infinity;
    for (let k = 0; k < len; k++) { const v = mean[(f + k) % N]; mn = Math.min(mn, v); mx = Math.max(mx, v); }
    const up = mn - hi, down = lo - mx;
    const lim = Math.max(0.006, 0.10 * hi);
    if (up > lim || down > lim) { exc.push([f, len, up > lim ? '+' : '-', (up > lim ? up : down).toFixed(4), hi.toFixed(4)]); f += len; break; }
  }
}
console.log(`\nshort excursions (${exc.length}):`);
console.log(exc.map(([f, len, s, v, base]) => `  t=${T(f)} f${f}  ${len} frame(s) ${s}${v} around ${base}`).join('\n'));

// 3. flashes: opposing changes of relative luminance of 0.1 or more with the darker state below 0.8,
// counted on the full-frame mean and on every tile; a frame flashes when a quarter of the tiles do
function transitions(series) {
  const out = [];
  let ref = series[0], dirn = 0;
  for (let f = 1; f < N; f++) {
    const v = series[f];
    if (dirn >= 0 && v > ref && dirn === 1) ref = v;
    else if (dirn <= 0 && v < ref && dirn === -1) ref = v;
    else if (v - ref >= 0.1 && ref < 0.8) { if (dirn !== 1) out.push([f, 1]); dirn = 1; ref = v; }
    else if (ref - v >= 0.1 && v < 0.8) { if (dirn !== -1) out.push([f, -1]); dirn = -1; ref = v; }
    else if (dirn === 0) ref = Math.min(ref, v);
  }
  return out;
}
const maxPerSecond = tr => {
  let best = 0, at = 0;
  for (let i = 0; i < tr.length; i++) {
    let j = i; while (j < tr.length && tr[j][0] < tr[i][0] + 60) j++;
    const flashes = Math.floor((j - i) / 2);
    if (flashes > best) { best = flashes; at = tr[i][0]; }
  }
  return [best, at];
};
const full = transitions(mean);
const [fb, fa] = maxPerSecond(full);
console.log(`\nfull-frame luminance transitions of 0.1+: ${full.map(([f, d]) => T(f) + (d > 0 ? '↑' : '↓')).join(' ')}`);
console.log(`most full-frame flashes in any one second: ${fb}${fb ? ' (from t=' + T(fa) + ')' : ''}`);
const area = new Float64Array(N);
const perTile = [];
for (let i = 0; i < TX * TY; i++) {
  const s = new Float64Array(N);
  for (let f = 0; f < N; f++) s[f] = D[f * REC + i];
  perTile.push(transitions(s));
}
let worstArea = 0, worstAt = 0;
for (let f0 = 0; f0 < N - 30; f0 += 3) {
  let n = 0;
  for (const tr of perTile) { let c = 0; for (const [f] of tr) if (f >= f0 && f < f0 + 60) c++; if (c >= 8) n++; }
  if (n / (TX * TY) > worstArea) { worstArea = n / (TX * TY); worstAt = f0; }
}
console.log(`largest area of tiles with more than 3 flashes in one second: ${(100 * worstArea).toFixed(1)} % (t=${T(worstAt)})`);

// large-area flashes: a quarter of the tiles making the same transition within the same 3 frames, alternating
{
  const up = new Int32Array(N), dn = new Int32Array(N);
  for (const tr of perTile) for (const [f, d] of tr) (d > 0 ? up : dn)[f]++;
  const events = [];
  let last = 0;
  for (let f = 1; f < N - 1; f++) {
    const u = up[f - 1] + up[f] + up[f + 1], v = dn[f - 1] + dn[f] + dn[f + 1];
    const d = u >= TX * TY / 4 && u >= v ? 1 : (v >= TX * TY / 4 ? -1 : 0);
    if (d && d !== last) { events.push([f, d]); last = d; }
  }
  const [cb, ca] = maxPerSecond(events);
  console.log(`large-area (25 %+ of tiles together) transitions: ${events.map(([f, d]) => T(f) + (d > 0 ? '↑' : '↓')).join(' ') || 'none'}`);
  console.log(`most large-area flashes in any one second: ${cb}${cb ? ' (from t=' + T(ca) + ')' : ''}`);
}

// 4. frame difference: spikes against the neighbourhood, and the seam
const spikes = [];
for (let f = 0; f < N; f++) {
  const near = [];
  for (let k = -6; k <= 6; k++) if (k) near.push(diff[(f + k + N) % N]);
  near.sort((a, b) => a - b);
  const med = near[near.length >> 1];
  if (diff[f] > 2.2 * med + 1.5) spikes.push([f, diff[f], med]);
}
console.log(`\nframe-difference spikes (${spikes.length}), mean |dY| in code values:`);
console.log(spikes.map(([f, v, m]) => `  t=${T(f)} f${f}  ${v.toFixed(2)} (neighbours ${m.toFixed(2)})`).join('\n'));
console.log(`\nloop seam: last frame -> frame 0 difference ${diff[0].toFixed(4)}; mean code value last ${code[N - 1].toFixed(3)}, first ${code[0].toFixed(3)}`);

// a plot of brightness (white) and frame difference (orange) over the whole cut, one column per two frames
const PW = Math.ceil(N / 2), PH = 420;
const img = Buffer.alloc(PW * PH * 4);
for (let i = 0; i < PW * PH; i++) { img[i * 4 + 3] = 255; }
const dot = (x, y, r, g, b) => { if (y >= 0 && y < PH) { const o = (y * PW + x) * 4; img[o] = r; img[o + 1] = g; img[o + 2] = b; } };
const dmax = 40;
for (let x = 0; x < PW; x++) {
  if ((x * 2) % 120 === 0) for (let y = 0; y < PH; y += 3) dot(x, y, 60, 60, 90);
  for (const f of [x * 2, x * 2 + 1]) {
    if (f >= N) continue;
    const m = Math.round(Math.sqrt(mean[f]) * 200), d = Math.round(Math.min(1, diff[f] / dmax) * 200);
    for (let k = -1; k <= 1; k++) { dot(x, 205 - m + k, 230, 230, 230); dot(x, PH - 5 - d + k, 255, 150, 40); }
  }
}
writePNG(path.join(ROOT, 'work', `${name}_audit.png`), PW, PH, img);
if (process.argv.includes('--csv')) writeFileSync(path.join(ROOT, 'work', `${name}_audit.csv`), 'frame,t,meanLum,frameDiff,meanCode\n' + Array.from({ length: N }, (_, f) => `${f},${T(f)},${mean[f].toFixed(5)},${diff[f].toFixed(3)},${code[f].toFixed(3)}`).join('\n'));

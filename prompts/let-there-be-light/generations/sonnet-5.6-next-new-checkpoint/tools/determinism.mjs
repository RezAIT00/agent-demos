// A frame rendered on its own must be the same bytes as the same frame rendered after its neighbours, and
// renderAt(60) must be renderAt(0).   node tools/determinism.mjs [subframes] [t ...]
import { launch, ROOT } from './cdp.mjs';
import { createHash } from 'node:crypto';
import path from 'node:path';

const [subArg = '8', ...timeArgs] = process.argv.slice(2);
const SUB = Number(subArg);
const times = timeArgs.length ? timeArgs.map(Number) : [0.5, 1.3, 3.5, 7.5, 15.5, 17.5, 22.5, 26, 29.6, 31.9, 36.5, 39.5, 43.5, 46, 50.5];
const open = async () => {
  const b = await launch({ echo: false });
  await b.goto(path.join(ROOT, 'index.html'), '?capture=1');
  await b.evaluate('window.ready.then(()=>true)', 300000);
  return b;
};
const grab = async (b, t) => Buffer.from(await b.evaluate(`window.captureYUV(${t}, ${SUB})`, 240000), 'base64');
const hash = x => createHash('sha256').update(x).digest('hex').slice(0, 16);
const diff = (a, b) => { let n = 0, m = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d) n++; if (d > m) m = d; } return { n, m }; };

// pass 1: every time on its own, in shuffled order (so the galaxy bake has to jump backwards and forwards)
const alone = new Map();
let b = await open();
for (const t of times.slice().sort((x, y) => Math.sin(x * 91.7) - Math.sin(y * 91.7))) alone.set(t, await grab(b, t));
await b.close();
// pass 2: a fresh page, each time reached by rendering the three frames before it
let bad = 0;
b = await open();
for (const t of times) {
  for (let k = 3; k >= 1; k--) await grab(b, +(t - k / 60).toFixed(6));
  const seq = await grab(b, t), solo = alone.get(t);
  const d = diff(seq, solo);
  if (d.n) bad++;
  console.log(`t=${t.toFixed(3)}  alone ${hash(solo)}  in sequence ${hash(seq)}  ${d.n ? `DIFFERENT: ${d.n} bytes, largest ${d.m}` : 'identical'}`);
}
const z = await grab(b, 0), e = await grab(b, 60);
const d = diff(z, e);
console.log(`renderAt(0) ${hash(z)}  renderAt(60) ${hash(e)}  ${d.n ? `DIFFERENT: ${d.n} bytes, largest ${d.m}` : 'identical'}`);
if (d.n) bad++;
const last = await grab(b, 3599 / 60);
const dl = diff(last, z);
console.log(`frame 3599 against frame 0: ${dl.n} bytes differ, largest ${dl.m}, mean ${(last.reduce((s, v, i) => s + Math.abs(v - z[i]), 0) / last.length).toFixed(4)}`);
await b.close();
console.log(bad ? `${bad} mismatches` : 'deterministic');

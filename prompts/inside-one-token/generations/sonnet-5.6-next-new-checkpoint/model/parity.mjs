// Parity, step 2: the page's own engine (src/model/engine.js) against PyTorch.
// Every logit at every position of the 20 sentences must agree within 1e-3, and the
// JavaScript tokenizer must produce the same ids as the Python one.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeWeights, Pass, Tokenizer, V, N_PARAMS } from '../src/model/engine.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => fs.readFileSync(path.join(here, f));
const meta = JSON.parse(read('weights_meta.json'));
const bin = read('weights.bin');
const W = decodeWeights(meta, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
const tok = new Tokenizer(JSON.parse(read('tokenizer.json')).merges);
const tests = JSON.parse(read('parity_torch.json'));
const tl = read('parity_torch.bin');
const torchLogits = new Float32Array(tl.buffer.slice(tl.byteOffset, tl.byteOffset + tl.byteLength));

const pass = new Pass(W);
let off = 0, worst = 0, tokMismatch = 0, topMismatch = 0, ms = 0, positions = 0;
const rows = [];
for (const [i, t] of tests.entries()) {
  const ids = tok.encode(t.text);
  if (JSON.stringify(ids) !== JSON.stringify(t.ids)) tokMismatch++;
  const t0 = performance.now();
  pass.run(t.ids);
  ms += performance.now() - t0;
  let mx = 0;
  for (let p = 0; p < t.ids.length; p++) {
    let bj = 0, bt = 0;
    for (let v = 0; v < V; v++) {
      const a = pass.logits[p * V + v], b = torchLogits[off + p * V + v];
      const d = Math.abs(a - b);
      if (d > mx) mx = d;
      if (a > pass.logits[p * V + bj]) bj = v;
      if (b > torchLogits[off + p * V + bt]) bt = v;
    }
    if (bj !== bt) topMismatch++;
  }
  off += t.ids.length * V;
  positions += t.ids.length;
  worst = Math.max(worst, mx);
  rows.push(`| ${i + 1} | ${t.ids.length} | ${mx.toExponential(2)} | ${t.text.replace(/\|/g, '\\|').slice(0, 70)} |`);
}

// incremental (KV cache) generation must give the same numbers as a full pass
const long = tests[19].ids;
pass.run(long.slice(0, long.length - 3));
pass.extend(long.slice(long.length - 3));
const inc = pass.logits.slice((long.length - 1) * V, long.length * V);
pass.run(long);
let incDiff = 0;
for (let v = 0; v < V; v++) incDiff = Math.max(incDiff, Math.abs(inc[v] - pass.logits[(long.length - 1) * V + v]));

const ok = worst <= 1e-3 && tokMismatch === 0;
const md = `# Parity: page JavaScript vs PyTorch

The page's forward pass (\`src/model/engine.js\`, plain JavaScript, Float32Array) was run
on 20 test sentences and compared with PyTorch (float32, CPU, same dequantised int8
weights), for **every logit at every position**.

- Parameters: ${N_PARAMS.toLocaleString('en-US')}
- Positions compared: ${positions} (x ${V.toLocaleString('en-US')} logits each = ${(positions * V).toLocaleString('en-US')} numbers)
- Largest absolute difference: **${worst.toExponential(3)}** (limit 1e-3)
- Top-1 disagreements: ${topMismatch}
- Tokenizer disagreements (JS vs Python): ${tokMismatch}
- Incremental (KV-cache) vs full pass, last position: ${incDiff.toExponential(2)}
- Mean time per sentence in Node: ${(ms / tests.length).toFixed(0)} ms
- Result: **${ok ? 'PASS' : 'FAIL'}**

| # | tokens | max abs logit difference | sentence |
|--:|--:|--:|---|
${rows.join('\n')}
`;
fs.writeFileSync(path.join(here, 'parity.md'), md);
console.log(md.split('\n').slice(0, 14).join('\n'));
process.exit(ok ? 0 : 1);

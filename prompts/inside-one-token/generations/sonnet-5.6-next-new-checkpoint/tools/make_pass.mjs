// Save the whole forward pass for the film's sentence as pass.json, computed by the same
// engine and packaging code the page runs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeWeights, Pass, Tokenizer, N_PARAMS, L, H, D, FF, V } from '../src/model/engine.js';
import { passData, strongestBeam } from '../src/model/passdata.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, 'model', f));
const meta = JSON.parse(read('weights_meta.json'));
const bin = read('weights.bin');
const W = decodeWeights(meta, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
const tok = new Tokenizer(JSON.parse(read('tokenizer.json')).merges);
const { text } = JSON.parse(read('sentence.json'));
const corpus = read('corpus.txt').toString('utf8');
const flatten = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
const inCorpus = corpus.includes(text) || flatten(corpus).includes(flatten(text));
if (inCorpus) throw new Error('the paragraph is a substring of the corpus');
if (!text.endsWith('and they lived happily ever')) throw new Error('wrong ending');

const ids = tok.encode(text);
if (ids.length < 60 || ids.length > 90) throw new Error(`paragraph has ${ids.length} tokens`);
const pass = new Pass(W);
pass.run(ids);
const d = passData(pass, tok);
const after = tok.encode(' after')[0];
if (d.final.ids[0] !== after || d.final.probs[0] < 0.6) throw new Error('" after" is not top-1 at 60%+');

const num = (x) => (x === 0 ? 0 : Number(x.toPrecision(6)));
const arr = (a, start, len) => Array.from(a.subarray(start, start + len), num);
const n = d.n;
const word = (i) => tok.decode([i]);
const firstTop = d.lens.find((l) => l.layer > 0 && l.ids[0] === after)?.layer ?? null;
let stableFrom = null;
for (let layer = L; layer >= 1; layer--) { if (d.lens[layer].ids[0] === after) stableFrom = layer; else break; }
const sb = strongestBeam(d);

const out = {
  model: { parameters: N_PARAMS, layers: L, heads_per_layer: H, d_model: D, d_ff: FF, vocab: V, weights: 'int8 per-row with float32 scales' },
  sentence: text,
  tokens: d.ids.map((id, i) => ({ position: i, id, text: word(id) })),
  focus_position: d.focus,
  focus_token: word(d.ids[d.focus]),
  chosen: { id: after, text: ' after', probability: num(d.final.probs[0]) },
  after_first_top_at_layer: firstTop,
  after_top_from_layer_onward: stableFrom,
  strongest_focus_attention: { layer: sb.l + 1, head: sb.h + 1, key_position: sb.k, key_token: word(d.ids[sb.k]), weight: num(sb.w) },
  final_top50: d.final.ids.map((id, i) => ({ id, text: word(id), probability: num(d.final.probs[i]) })),
  final_probabilities_all_4096: arr(d.finalProbs, 0, V),
  logit_lens: d.lens.map((l) => ({
    after_layer: l.layer, top10: l.ids.map((id, i) => ({ id, text: word(id), probability: num(l.probs[i]) })),
  })),
  attention: Array.from({ length: L }, (_, l) => Array.from({ length: H }, (_, h) =>
    Array.from({ length: n }, (_, q) => arr(d.attn, ((l * H + h) * n + q) * n, q + 1)))),
  mlp_post_gelu: Array.from({ length: L }, (_, l) => Array.from({ length: n }, (_, p) => arr(d.mlp, (l * n + p) * FF, FF))),
  residual_states: 'state 0 = embedding + position; state 2l-1 = after attention of layer l; state 2l = after MLP of layer l',
  residual: Array.from({ length: 2 * L + 1 }, (_, s) => Array.from({ length: n }, (_, p) => arr(d.resid, (s * n + p) * D, D))),
  residual_norm: Array.from({ length: 2 * L + 1 }, (_, s) => arr(d.residNorm, s * n, n)),
  layernorm_input_std: Array.from({ length: L }, (_, l) => ({ before_attention: arr(d.lnStd, (2 * l) * n, n), before_mlp: arr(d.lnStd, (2 * l + 1) * n, n) })),
  head_output_norm: Array.from({ length: L }, (_, l) => Array.from({ length: H }, (_, h) => arr(d.headNorm, (l * H + h) * n, n))),
  head_direct_logit_effect_on_top1: Array.from({ length: L }, (_, l) => Array.from({ length: H }, (_, h) => arr(d.headDLA, (l * H + h) * n, n))),
  position_top1: d.top1.map((t) => ({ id: t.id, text: word(t.id), probability: num(t.p) })),
};
fs.writeFileSync(path.join(root, 'pass.json'), JSON.stringify(out));
console.log(`pass.json: ${n} tokens, " after" ${(100 * d.final.probs[0]).toFixed(2)}%, first top at layer ${firstTop}, stable from layer ${stableFrom}`);
console.log(`strongest beam from " ever": L${sb.l + 1} H${sb.h + 1} -> "${word(d.ids[sb.k])}" (pos ${sb.k}) w=${sb.w.toFixed(3)}`);
console.log('lens:', d.lens.map((l) => `${l.layer}:${JSON.stringify(word(l.ids[0]))} ${(100 * l.probs[0]).toFixed(1)}`).join('  '));
console.log('top20:', d.final.ids.slice(0, 20).map((id, i) => `${JSON.stringify(word(id))} ${(100 * d.final.probs[i]).toFixed(3)}`).join(', '));
console.log(`size ${(fs.statSync(path.join(root, 'pass.json')).size / 1048576).toFixed(1)} MB`);

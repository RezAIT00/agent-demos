// Evaluate candidate closing paragraphs for the film with the real model.
// node pick_sentence.mjs [candidates.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeWeights, Pass, Tokenizer, V } from '../src/model/engine.js';
import { passData, strongestBeam } from '../src/model/passdata.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, 'model', f));
const meta = JSON.parse(read('weights_meta.json'));
const bin = read('weights.bin');
const W = decodeWeights(meta, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
const tok = new Tokenizer(JSON.parse(read('tokenizer.json')).merges);
const corpus = read('corpus.txt').toString('utf8');
const flat = corpus.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
const after = tok.encode(' after')[0];
const pass = new Pass(W);
const candidates = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
for (const [i, text] of candidates.entries()) {
  const ids = tok.encode(text);
  pass.run(ids);
  const d = passData(pass, tok);
  const pa = d.finalProbs[after];
  const sub = corpus.includes(text) || flat.includes(text.toLowerCase().replace(/[^a-z0-9]+/g, ' '));
  // longest run of words that also appears in the corpus
  const words = text.toLowerCase().replace(/[^a-z0-9']+/g, ' ').trim().split(' ');
  const lower = corpus.toLowerCase();
  let longest = 0;
  for (let a = 0; a < words.length; a++) {
    for (let b = a + longest + 1; b <= words.length; b++) {
      if (lower.includes(words.slice(a, b).join(' '))) longest = b - a; else break;
    }
  }
  const lens = d.lens.map((l) => {
    const pr = pass.lens(d.focus, 2 * l.layer, V);
    const rank = pr.ids.indexOf(after) + 1;
    return `${l.layer}:${JSON.stringify(tok.label(l.ids[0]))} ${(100 * l.probs[0]).toFixed(1)}% (after #${rank} ${(100 * pr.all[after]).toFixed(1)}%)`;
  });
  const sb = strongestBeam(d);
  console.log(`\n#${i} tokens=${ids.length} P(after)=${(100 * pa).toFixed(2)}% top1=${JSON.stringify(tok.label(d.final.ids[0]))} inCorpus=${sub} longestSharedWords=${longest}`);
  console.log('  final:', d.final.ids.slice(0, 8).map((id, k) => `${JSON.stringify(tok.label(id))} ${(100 * d.final.probs[k]).toFixed(2)}`).join(', '));
  console.log('  lens: ', lens.join(' | '));
  console.log(`  strongest beam: L${sb.l + 1}H${sb.h + 1} "${d.tokens[sb.q]}" -> [${sb.k}] "${d.tokens[sb.k]}" w=${sb.w.toFixed(3)}  (distance ${sb.q - sb.k} towers)`);
  console.log('  tokens:', d.tokens.join('|'));
}

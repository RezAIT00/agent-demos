// Off the main thread: run the model, package the pass, and bake its light.
import { decodeWeights, Pass, Tokenizer, normaliseText, CTX, V, topK } from './engine.js';
import { passData, transferList } from './passdata.js';
import { bakeLight } from '../world/bake.js';
import { towerList, monolithHeight } from '../world/constants.js';
import { renderScore, toWav } from '../audio/score.js';

let tok = null, pass = null, layout = null, monoH = null, grown = 0, rngState = 0;
const SEED = 20260;

function mulberry() {
  rngState = (rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// temperature 0.8, top-8 sampling with a fixed seed
function sampleNext() {
  const f = pass.n - 1;
  const top = topK(pass.probs, f * V, V, 8);
  const w = top.val.map((p) => Math.pow(p, 1 / 0.8));
  const sum = w.reduce((a, b) => a + b, 0);
  let u = mulberry() * sum;
  for (let i = 0; i < w.length; i++) { u -= w[i]; if (u <= 0) return top.idx[i]; }
  return top.idx[0];
}

self.onmessage = (ev) => {
  const m = ev.data;
  try {
    if (m.type === 'audio') {
      // the soundtrack: 60 s of stereo, as samples and as a 16-bit WAV
      const out = renderScore(m.data);
      const wav = toWav(out);
      self.postMessage({ type: 'result', req: m.req, left: out.left, right: out.right, sampleRate: out.sampleRate, wav },
        [out.left.buffer, out.right.buffer, wav]);
      return;
    }
    if (m.type === 'init') {
      const W = decodeWeights(m.meta, m.weights);
      tok = new Tokenizer(m.merges);
      pass = new Pass(W);
      layout = m.layout;
      const mx = Math.max(...m.freq);
      monoH = m.freq.map((c) => monolithHeight(c, mx));
      self.postMessage({ type: 'ready' });
      return;
    }
    const t0 = performance.now();
    let added = null, truncated = false;
    if (m.type === 'run') {
      let ids = m.ids ?? tok.encode(normaliseText(m.text));
      if (!ids.length) ids = tok.encode('Once upon a time');
      if (ids.length > CTX) { ids = ids.slice(ids.length - CTX); truncated = true; }
      pass.run(ids);
      grown = 0;
      rngState = SEED;
    } else if (m.type === 'generate') {
      added = sampleNext();
      if (pass.n >= CTX) {
        // the context is full: slide the window and recompute
        const ids = Array.from(pass.ids.subarray(1, CTX));
        ids.push(added);
        pass.run(ids);
        grown = 0;
      } else {
        pass.extend([added]);
        grown++;
      }
    }
    const t1 = performance.now();
    const data = passData(pass, tok);
    const towers = towerList(data.n, grown);
    const light = m.noBake ? null : bakeLight(data, towers, layout, monoH);
    const t2 = performance.now();
    const transfer = transferList(data);
    if (light) transfer.push(light.global.data.buffer, light.focus.data.buffer, light.forest.data.buffer);
    self.postMessage({ type: 'result', req: m.req, data, towers, light, grown, added, truncated,
      timing: { forward: t1 - t0, bake: t2 - t1 } }, transfer);
  } catch (e) {
    self.postMessage({ type: 'error', req: m.req, message: String(e && e.stack || e) });
  }
};

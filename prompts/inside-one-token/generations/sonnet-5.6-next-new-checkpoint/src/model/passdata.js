// Package one forward pass into plain typed arrays. The page builds the city from this,
// and tools/make_pass.mjs writes pass.json from the very same function, so the numbers on
// screen and in the file are identical.
import { L, H, D, FF, CTX, V, topK } from './engine.js';

export function passData(pass, tok) {
  const n = pass.n;
  const ids = Array.from(pass.ids.subarray(0, n));
  const attn = new Float32Array(L * H * n * n);
  for (let l = 0; l < L; l++) for (let h = 0; h < H; h++) for (let q = 0; q < n; q++) {
    const src = ((l * H + h) * CTX + q) * CTX;
    attn.set(pass.attn.subarray(src, src + n), ((l * H + h) * n + q) * n);
  }
  const mlp = new Float32Array(L * n * FF);
  for (let l = 0; l < L; l++) mlp.set(pass.mlp.subarray(l * CTX * FF, (l * CTX + n) * FF), l * n * FF);
  const resid = new Float32Array((2 * L + 1) * n * D);
  const residNorm = new Float32Array((2 * L + 1) * n);
  for (let s = 0; s <= 2 * L; s++) {
    resid.set(pass.resid.subarray(s * CTX * D, (s * CTX + n) * D), s * n * D);
    for (let p = 0; p < n; p++) {
      let q = 0;
      for (let i = 0; i < D; i++) { const v = resid[(s * n + p) * D + i]; q += v * v; }
      residNorm[s * n + p] = Math.sqrt(q);
    }
  }
  const lnStd = new Float32Array(L * 2 * n);
  for (let k = 0; k < L * 2; k++) lnStd.set(pass.lnStd.subarray(k * CTX, k * CTX + n), k * n);
  const headNorm = new Float32Array(L * H * n), headDLA = new Float32Array(L * H * n);
  for (let k = 0; k < L * H; k++) {
    headNorm.set(pass.headNorm.subarray(k * CTX, k * CTX + n), k * n);
    headDLA.set(pass.headDLA.subarray(k * CTX, k * CTX + n), k * n);
  }
  const focus = n - 1;
  const lens = [];
  for (let layer = 0; layer <= L; layer++) {
    const r = pass.lens(focus, 2 * layer, 10);
    lens.push({ layer, ids: r.ids, probs: r.probs });
  }
  const finalProbs = pass.probs.slice(focus * V, (focus + 1) * V);
  const f = topK(finalProbs, 0, V, 50);
  const top1 = [];
  for (let p = 0; p < n; p++) {
    const t = topK(pass.probs, p * V, V, 1);
    top1.push({ id: t.idx[0], p: t.val[0] });
  }
  return {
    n, focus, ids, tokens: ids.map((i) => tok.label(i)), attn, mlp, resid, residNorm, lnStd, headNorm, headDLA,
    lens, final: { ids: f.idx, probs: f.val }, finalProbs, top1,
  };
}

// Strongest attention from the focus token to an earlier token, over every layer and head.
export function strongestBeam(d) {
  let best = { w: -1 };
  const q = d.focus;
  for (let l = 0; l < L; l++) for (let h = 0; h < H; h++) for (let k = 0; k < q; k++) {
    const w = d.attn[((l * H + h) * d.n + q) * d.n + k];
    if (w > best.w) best = { l, h, k, q, w };
  }
  return best;
}

export function transferList(d) {
  return [d.attn.buffer, d.mlp.buffer, d.resid.buffer, d.residNorm.buffer, d.lnStd.buffer, d.headNorm.buffer,
    d.headDLA.buffer, d.finalProbs.buffer];
}

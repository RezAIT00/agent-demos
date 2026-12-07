// The model, run in plain JavaScript on Float32Array. No ML library.
// Used unchanged by the page (and its worker) and by Node (parity test, pass.json).
// Summation order is fixed (a 4x4 blocked kernel walked in index order), so a pass is
// deterministic: the same tokens give bit-identical numbers every time.

export const V = 4096, CTX = 256, D = 256, L = 8, H = 8, DH = 32, FF = 1024;
const LN_EPS = 1e-5;
export const N_PARAMS = V * D + CTX * D + L * (4 * D * D + 2 * D * FF + 4 * D) + 2 * D;

// ---------------------------------------------------------------- weights
// meta.tensors: {name, rows, cols, type:'q8'|'f32', offset, scaleOffset}
export function decodeWeights(meta, buffer) {
  const W = {};
  for (const t of meta.tensors) {
    const n = t.rows * t.cols;
    const out = new Float32Array(n);
    if (t.type === 'q8') {
      const q = new Int8Array(buffer, t.offset, n);
      const s = new Float32Array(buffer.slice(t.scaleOffset, t.scaleOffset + 4 * t.rows));
      for (let r = 0; r < t.rows; r++) {
        const sr = s[r], base = r * t.cols;
        for (let c = 0; c < t.cols; c++) out[base + c] = q[base + c] * sr;
      }
    } else {
      out.set(new Float32Array(buffer.slice(t.offset, t.offset + 4 * n)));
    }
    W[t.name] = out;
  }
  return W;
}

// ---------------------------------------------------------------- kernels
// out[o] = sum_i M[o*nIn+i] * x[i]   (M is [nOut, nIn]; nOut and nIn multiples of 4)
function matVec(out, oOff, M, mOff, x, xOff, nOut, nIn) {
  for (let o = 0; o < nOut; o += 4) {
    let s0 = 0, s1 = 0, s2 = 0, s3 = 0;
    const r0 = mOff + o * nIn, r1 = r0 + nIn, r2 = r1 + nIn, r3 = r2 + nIn;
    for (let i = 0; i < nIn; i += 4) {
      const a = x[xOff + i], b = x[xOff + i + 1], c = x[xOff + i + 2], d = x[xOff + i + 3];
      s0 += M[r0 + i] * a + M[r0 + i + 1] * b + M[r0 + i + 2] * c + M[r0 + i + 3] * d;
      s1 += M[r1 + i] * a + M[r1 + i + 1] * b + M[r1 + i + 2] * c + M[r1 + i + 3] * d;
      s2 += M[r2 + i] * a + M[r2 + i + 1] * b + M[r2 + i + 2] * c + M[r2 + i + 3] * d;
      s3 += M[r3 + i] * a + M[r3 + i + 1] * b + M[r3 + i + 2] * c + M[r3 + i + 3] * d;
    }
    out[oOff + o] = s0; out[oOff + o + 1] = s1; out[oOff + o + 2] = s2; out[oOff + o + 3] = s3;
  }
}

function layerNorm(out, oOff, x, xOff, gamma, beta, gOff) {
  let mean = 0;
  for (let i = 0; i < D; i++) mean += x[xOff + i];
  mean /= D;
  let v = 0;
  for (let i = 0; i < D; i++) { const d = x[xOff + i] - mean; v += d * d; }
  v /= D;
  const inv = 1 / Math.sqrt(v + LN_EPS);
  for (let i = 0; i < D; i++) out[oOff + i] = (x[xOff + i] - mean) * inv * gamma[gOff + i] + beta[gOff + i];
  return inv;
}

const GELU_K = Math.sqrt(2 / Math.PI);
export function gelu(x) { return 0.5 * x * (1 + Math.tanh(GELU_K * (x + 0.044715 * x * x * x))); }

export function softmaxInPlace(a, off, n) {
  let m = -Infinity;
  for (let i = 0; i < n; i++) if (a[off + i] > m) m = a[off + i];
  let s = 0;
  for (let i = 0; i < n; i++) { const e = Math.exp(a[off + i] - m); a[off + i] = e; s += e; }
  const inv = 1 / s;
  for (let i = 0; i < n; i++) a[off + i] *= inv;
}

export function topK(arr, off, n, k) {
  const idx = [], val = [];
  for (let i = 0; i < n; i++) {
    const v = arr[off + i];
    if (val.length === k && v <= val[k - 1]) continue;
    let j = val.length;
    while (j > 0 && val[j - 1] < v) j--;
    val.splice(j, 0, v); idx.splice(j, 0, i);
    if (val.length > k) { val.pop(); idx.pop(); }
  }
  return { idx, val };
}

// ---------------------------------------------------------------- the pass
// A Pass holds every intermediate for up to CTX positions. extend() computes only the
// new positions (the model is causal, so earlier positions never change).
export class Pass {
  constructor(weights) {
    this.W = weights;
    this.n = 0;
    this.ids = new Int32Array(CTX);
    this.resid = new Float32Array((2 * L + 1) * CTX * D);  // after embed, then after each sublayer
    this.attn = new Float32Array(L * H * CTX * CTX);       // [l][h][query][key]
    this.mlp = new Float32Array(L * CTX * FF);             // post-GELU
    this.lnStd = new Float32Array(L * 2 * CTX);            // std seen by each LayerNorm (scale = 1/std)
    this.keys = new Float32Array(L * CTX * D);
    this.vals = new Float32Array(L * CTX * D);
    this.headZ = new Float32Array(L * CTX * D);            // concatenated head outputs before W_O
    this.logits = new Float32Array(CTX * V);
    this.probs = new Float32Array(CTX * V);
    this.headNorm = new Float32Array(L * H * CTX);         // |head output after W_O|
    this.headDLA = new Float32Array(L * H * CTX);          // its direct effect on the top-1 logit
    this.lnfStd = new Float32Array(CTX);
    // W_fc2 transposed to [FF, D] for the sparse-friendly second MLP product
    this.fc2T = [];
    for (let l = 0; l < L; l++) {
      const M = this.W[`blocks.${l}.fc2.weight`], T = new Float32Array(FF * D);
      for (let o = 0; o < D; o++) for (let i = 0; i < FF; i++) T[i * D + o] = M[o * FF + i];
      this.fc2T.push(T);
    }
  }

  reset() { this.n = 0; }

  extend(newIds) {
    const W = this.W;
    const start = this.n;
    const T = Math.min(CTX, start + newIds.length);
    for (let p = start; p < T; p++) this.ids[p] = newIds[p - start];
    const E = W['tok.weight'], P = W['pos.weight'];
    for (let p = start; p < T; p++) {
      const t = this.ids[p], o = p * D;
      for (let i = 0; i < D; i++) this.resid[o + i] = E[t * D + i] + P[p * D + i];
    }
    const lnx = new Float32Array(D), qkv = new Float32Array(3 * D), q = new Float32Array((T - start) * D);
    const att = new Float32Array(D), h = new Float32Array(FF), pre = new Float32Array(FF);
    for (let l = 0; l < L; l++) {
      const inOff = 2 * l * CTX * D, midOff = (2 * l + 1) * CTX * D, outOff = (2 * l + 2) * CTX * D;
      const g1 = W[`blocks.${l}.ln1.weight`], b1 = W[`blocks.${l}.ln1.bias`];
      const g2 = W[`blocks.${l}.ln2.weight`], b2 = W[`blocks.${l}.ln2.bias`];
      const QKV = W[`blocks.${l}.qkv.weight`], PR = W[`blocks.${l}.proj.weight`];
      const F1 = W[`blocks.${l}.fc1.weight`], F2T = this.fc2T[l];
      const kOff = l * CTX * D;
      // queries, keys, values for the new positions
      for (let p = start; p < T; p++) {
        this.lnStd[(l * 2) * CTX + p] = 1 / layerNorm(lnx, 0, this.resid, inOff + p * D, g1, b1, 0);
        matVec(qkv, 0, QKV, 0, lnx, 0, 3 * D, D);
        q.set(qkv.subarray(0, D), (p - start) * D);
        this.keys.set(qkv.subarray(D, 2 * D), kOff + p * D);
        this.vals.set(qkv.subarray(2 * D, 3 * D), kOff + p * D);
      }
      // causal attention
      const scale = 1 / Math.sqrt(DH);
      for (let p = start; p < T; p++) {
        att.fill(0);
        for (let hd = 0; hd < H; hd++) {
          const aOff = ((l * H + hd) * CTX + p) * CTX;
          const qo = (p - start) * D + hd * DH;
          for (let k = 0; k <= p; k++) {
            const ko = kOff + k * D + hd * DH;
            let s = 0;
            for (let i = 0; i < DH; i += 4) {
              s += q[qo + i] * this.keys[ko + i] + q[qo + i + 1] * this.keys[ko + i + 1]
                + q[qo + i + 2] * this.keys[ko + i + 2] + q[qo + i + 3] * this.keys[ko + i + 3];
            }
            this.attn[aOff + k] = s * scale;
          }
          softmaxInPlace(this.attn, aOff, p + 1);
          for (let k = p + 1; k < CTX; k++) this.attn[aOff + k] = 0;
          for (let k = 0; k <= p; k++) {
            const w = this.attn[aOff + k], vo = kOff + k * D + hd * DH;
            for (let i = 0; i < DH; i++) att[hd * DH + i] += w * this.vals[vo + i];
          }
        }
        this.headZ.set(att, kOff + p * D);
        const out = new Float32Array(D);
        matVec(out, 0, PR, 0, att, 0, D, D);
        for (let i = 0; i < D; i++) this.resid[midOff + p * D + i] = this.resid[inOff + p * D + i] + out[i];
      }
      // MLP
      const mOff = l * CTX * FF;
      const acc = new Float64Array(D);
      for (let p = start; p < T; p++) {
        this.lnStd[(l * 2 + 1) * CTX + p] = 1 / layerNorm(lnx, 0, this.resid, midOff + p * D, g2, b2, 0);
        matVec(pre, 0, F1, 0, lnx, 0, FF, D);
        for (let i = 0; i < FF; i++) { h[i] = gelu(pre[i]); this.mlp[mOff + p * FF + i] = h[i]; }
        acc.fill(0);
        for (let i = 0; i < FF; i++) {
          const a = h[i];
          if (a === 0) continue;
          const row = i * D;
          for (let o = 0; o < D; o += 4) {
            acc[o] += F2T[row + o] * a; acc[o + 1] += F2T[row + o + 1] * a;
            acc[o + 2] += F2T[row + o + 2] * a; acc[o + 3] += F2T[row + o + 3] * a;
          }
        }
        for (let i = 0; i < D; i++) this.resid[outOff + p * D + i] = this.resid[midOff + p * D + i] + acc[i];
      }
    }
    // final LayerNorm and tied unembedding
    const gf = W['ln_f.weight'], bf = W['ln_f.bias'];
    const lastOff = 2 * L * CTX * D;
    for (let p = start; p < T; p++) {
      this.lnfStd[p] = 1 / layerNorm(lnx, 0, this.resid, lastOff + p * D, gf, bf, 0);
      matVec(this.logits, p * V, E, 0, lnx, 0, V, D);
      this.probs.set(this.logits.subarray(p * V, p * V + V), p * V);
      softmaxInPlace(this.probs, p * V, V);
    }
    this.n = T;
    this.computeHeadContributions(start, T);
    return this;
  }

  run(ids) { this.reset(); return this.extend(ids.slice(0, CTX)); }

  // For every head and query position: the size of what it writes into the stream, and
  // the direct effect of that vector on the logit of the position's top-1 next token.
  computeHeadContributions(start, T) {
    const W = this.W, E = W['tok.weight'], gf = W['ln_f.weight'];
    const c = new Float32Array(D), dir = new Float64Array(D);
    for (let p = start; p < T; p++) {
      const target = topK(this.probs, p * V, V, 1).idx[0];
      let m = 0;
      for (let i = 0; i < D; i++) { dir[i] = gf[i] * E[target * D + i]; m += dir[i]; }
      m /= D;
      for (let i = 0; i < D; i++) dir[i] = (dir[i] - m) / this.lnfStd[p];
      for (let l = 0; l < L; l++) {
        const PR = W[`blocks.${l}.proj.weight`];
        for (let hd = 0; hd < H; hd++) {
          const zo = l * CTX * D + p * D + hd * DH;
          let nn = 0, dl = 0;
          for (let o = 0; o < D; o++) {
            let s = 0;
            const row = o * D + hd * DH;
            for (let i = 0; i < DH; i++) s += PR[row + i] * this.headZ[zo + i];
            c[o] = s; nn += s * s; dl += s * dir[o];
          }
          this.headNorm[(l * H + hd) * CTX + p] = Math.sqrt(nn);
          this.headDLA[(l * H + hd) * CTX + p] = dl;
        }
      }
    }
  }

  // Logit lens: residual after `state` (0 = embedding, 2*layer = after that layer)
  // through the final LayerNorm and unembedding.
  lens(position, state, k = 10) {
    const W = this.W, lnx = new Float32Array(D), lg = new Float32Array(V);
    layerNorm(lnx, 0, this.resid, state * CTX * D + position * D, W['ln_f.weight'], W['ln_f.bias'], 0);
    matVec(lg, 0, W['tok.weight'], 0, lnx, 0, V, D);
    softmaxInPlace(lg, 0, V);
    const t = topK(lg, 0, V, k);
    return { ids: t.idx, probs: t.val, all: lg };
  }

  attnRow(l, h, q) { return this.attn.subarray(((l * H + h) * CTX + q) * CTX, ((l * H + h) * CTX + q) * CTX + q + 1); }
  residAt(state, p) { const o = (state * CTX + p) * D; return this.resid.subarray(o, o + D); }
  mlpAt(l, p) { const o = (l * CTX + p) * FF; return this.mlp.subarray(o, o + FF); }
}

// ---------------------------------------------------------------- tokenizer
const WORD_RE = /'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;
const PUNCT = {
  '‘': "'", '’': "'", '‚': "'", '‛': "'", '“': '"', '”': '"', '„': '"', '‟': '"',
  '—': '--', '―': '--', '–': '-', '‐': '-', '‑': '-', '…': '...', ' ': ' ', '﻿': '', '​': '', '\t': ' ',
};

export function normaliseText(s) {
  return s.replace(/\r\n?/g, '\n').replace(/[‘’‚‛“”„‟—―–‐‑… ﻿​\t]/g, (c) => PUNCT[c]).replace(/_/g, '');
}

export class Tokenizer {
  constructor(merges) {
    this.ranks = new Map();
    const enc = [];
    for (let i = 0; i < 256; i++) enc.push([i]);
    merges.forEach(([a, b], i) => { this.ranks.set(a * V + b, i); enc.push(enc[a].concat(enc[b])); });
    this.bytes = enc.map((x) => Uint8Array.from(x));
    this.utf8 = new TextEncoder();
    this.dec = new TextDecoder('utf-8', { fatal: false });
    this.cache = new Map();
  }

  encodeWord(word) {
    const hit = this.cache.get(word);
    if (hit) return hit;
    let ids = Array.from(this.utf8.encode(word));
    while (ids.length > 1) {
      let best = Infinity, bi = -1;
      for (let i = 0; i + 1 < ids.length; i++) {
        const r = this.ranks.get(ids[i] * V + ids[i + 1]);
        if (r !== undefined && r < best) { best = r; bi = i; }
      }
      if (bi < 0) break;
      const a = ids[bi], b = ids[bi + 1], out = [];
      for (let i = 0; i < ids.length; i++) {
        if (i + 1 < ids.length && ids[i] === a && ids[i + 1] === b) { out.push(256 + best); i++; } else out.push(ids[i]);
      }
      ids = out;
    }
    this.cache.set(word, ids);
    return ids;
  }

  encode(text) {
    const out = [];
    for (const m of text.matchAll(WORD_RE)) out.push(...this.encodeWord(m[0]));
    return out;
  }

  decode(ids) {
    let n = 0;
    for (const i of ids) n += this.bytes[i].length;
    const buf = new Uint8Array(n);
    let o = 0;
    for (const i of ids) { buf.set(this.bytes[i], o); o += this.bytes[i].length; }
    return this.dec.decode(buf);
  }

  // A printable label for one token (monoliths, towers, lens words).
  label(id) {
    const s = this.dec.decode(this.bytes[id]);
    return s.replace(/\n/g, '↵').replace(/\r/g, '').replace(/�/g, '·');
  }
}

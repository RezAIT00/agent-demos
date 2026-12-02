// ---------------------------------------------------------------- synthesizer: building blocks
// Everything is rendered "circularly": events write modulo the loop length and every recursive filter is
// run once to warm up before it is recorded. The result is periodic by construction, so the join is not
// an edit point at all: sample N is sample 0.
const SR = 48000, NS = SR * DUR;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const buf = () => new Float32Array(NS);
const idx = (i) => ((i % NS) + NS) % NS;

function addAt(dst, t, src, gain = 1) {
  let j = idx(Math.round(t * SR));
  for (let i = 0; i < src.length; i++) { dst[j] += src[i] * gain; if (++j === NS) j = 0; }
}
function addStereo(L, R, t, src, gain, pan = 0) {
  const a = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4;
  addAt(L, t, src, gain * Math.cos(a) * 1.414); addAt(R, t, src, gain * Math.sin(a) * 1.414);
}
// RBJ biquad
function biquad(type, f, q = 0.707) {
  const w = (TAU * clamp(f, 10, SR * 0.45)) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
  let b0, b1, b2;
  const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
  else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  else { b0 = al; b1 = 0; b2 = -al; }                      // band pass, unity peak
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0, z1: 0, z2: 0 };
}
function bq(f, x) {
  const y = f.b0 * x + f.z1;
  f.z1 = f.b1 * x - f.a1 * y + f.z2;
  f.z2 = f.b2 * x - f.a2 * y;
  return y;
}
// filter a loop in place, warming the state on the previous lap first
function filterLoop(x, ...filters) {
  const y = new Float32Array(x.length);
  for (const f of filters) {
    for (let i = x.length - SR * 2; i < x.length; i++) bq(f, x[i]);
    for (let i = 0; i < x.length; i++) y[i] = bq(f, x[i]);
    x = y.slice();
  }
  return y;
}
function noiseLoop(seed) { const r = rng(seed), x = buf(); for (let i = 0; i < NS; i++) x[i] = r() * 2 - 1; return x; }
function noiseShot(r, n) { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; }

// ---- instruments ---------------------------------------------------------------
function musicBox(freq, r, bright = 1) {
  const n = Math.round(SR * 2.4), x = new Float32Array(n);
  const parts = [[1, 1.0, 0.85], [1.0035, 0.5, 0.7], [2.0, 0.12, 0.4], [5.42, 0.22 * bright, 0.13], [8.93, 0.07 * bright, 0.05]];
  for (const [ratio, amp, tau] of parts) {
    const f = freq * ratio;
    if (f > 17000) continue;
    const dp = (TAU * f) / SR, k = Math.exp(-1 / (tau * SR));
    let e = amp, ph = 0;
    for (let i = 0; i < n; i++) { x[i] += Math.sin(ph) * e; ph += dp; e *= k; }
  }
  const hp = biquad('hp', 3500, 0.8);
  for (let i = 0; i < 160; i++) x[i] += bq(hp, r() * 2 - 1) * 0.25 * Math.exp(-i / 30);
  for (let i = 0; i < 48; i++) x[i] *= i / 48;
  for (let i = 0; i < 2400; i++) x[n - 1 - i] *= i / 2400;
  return x;
}
function harp(freq, r, soft = 0.5, dur = 2.6) {          // Karplus-Strong
  const n = Math.round(SR * dur), x = new Float32Array(n);
  const period = SR / freq - 0.5;
  const size = Math.ceil(period) + 4, line = new Float32Array(size);
  let lp = 0;
  const L = Math.floor(period);
  const exc = new Float32Array(L);
  const sm = 0.35 + soft * 0.45;
  for (let i = 0; i < L; i++) { lp += (r() * 2 - 1 - lp) * (1 - sm); exc[i] = lp; }
  // pick position comb gives the hollow, harp-like attack
  const pick = Math.max(2, Math.floor(L * 0.23));
  let mean = 0;
  for (let i = 0; i < L; i++) { line[i] = exc[i] - exc[(i - pick + L) % L] * 0.9; mean += line[i]; }
  for (let i = 0; i < L; i++) line[i] -= mean / L;
  let w = L % size, prev = 0;
  const g = Math.pow(10, -3 / (freq * Math.min(dur, 2.2 * Math.pow(220 / freq, 0.25))));
  for (let i = 0; i < n; i++) {
    let rp = w - period; if (rp < 0) rp += size;
    const i0 = Math.floor(rp), fr = rp - i0;
    const s = line[i0 % size] * (1 - fr) + line[(i0 + 1) % size] * fr;
    const v = (s * 0.52 + prev * 0.48) * g;
    prev = s;
    line[w] = v; w = (w + 1) % size;
    x[i] = s;
  }
  let peak = 1e-6; for (let i = 0; i < 2000; i++) peak = Math.max(peak, Math.abs(x[i]));
  for (let i = 0; i < n; i++) x[i] /= peak;
  for (let i = 0; i < 4800; i++) x[n - 1 - i] *= i / 4800;
  return x;
}
function marimba(freq, r) {
  const n = Math.round(SR * 1.5), x = new Float32Array(n);
  const k0 = Math.pow(220 / freq, 0.45);
  for (const [ratio, amp, tau] of [[1, 1, 0.36 * k0], [3.93, 0.26, 0.075 * k0], [9.21, 0.07, 0.022]]) {
    const f = freq * ratio; if (f > 16000) continue;
    const dp = (TAU * f) / SR, k = Math.exp(-1 / (tau * SR));
    let e = amp, ph = 0;
    for (let i = 0; i < n; i++) { x[i] += Math.sin(ph) * e; ph += dp; e *= k; }
  }
  const lp = biquad('lp', Math.min(freq * 6, 5000), 0.7);
  for (let i = 0; i < 500; i++) x[i] += bq(lp, r() * 2 - 1) * 0.22 * Math.exp(-i / 90);
  for (let i = 0; i < 150; i++) x[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / 150);
  for (let i = 0; i < 2000; i++) x[n - 1 - i] *= i / 2000;
  return x;
}
function padVoice(freq, dur, attack = 0.9, release = 1.3) {
  const n = Math.round(SR * (dur + release)), x = new Float32Array(n);
  const dets = [0.9972, 1.0028];
  for (const d of dets) {
    for (const [h, a] of [[1, 1], [2, 0.18], [3, 0.07]]) {
      const dp = (TAU * freq * d * h) / SR; let ph = h * d * 3;
      for (let i = 0; i < n; i++) { x[i] += Math.sin(ph) * a * 0.5; ph += dp; }
    }
  }
  const na = attack * SR, nr = release * SR;
  for (let i = 0; i < n; i++) {
    let e = i < na ? 0.5 - 0.5 * Math.cos((Math.PI * i) / na) : 1;
    if (i > n - nr) e *= 0.5 - 0.5 * Math.cos((Math.PI * (n - i)) / nr);
    x[i] *= e;
  }
  return x;
}
function bassNote(freq) {
  const n = Math.round(SR * 1.5), x = new Float32Array(n);
  let ph = 0; const dp = (TAU * freq) / SR;
  for (let i = 0; i < n; i++) {
    const e = Math.min(1, i / 500) * Math.exp(-i / (0.55 * SR)) * Math.min(1, (n - i) / 3000);
    x[i] = (Math.sin(ph) + 0.28 * Math.sin(2 * ph) * Math.exp(-i / (0.2 * SR))) * e; ph += dp;
  }
  return x;
}

// ---- the Shepard-Risset glissando ------------------------------------------------
// Nine sine partials, an octave apart, all sliding up one octave every five seconds (eight octaves per
// loop) under a fixed raised-cosine loudness window. A partial's phase is a function of its position x
// alone, phi(x) = 2*pi*C*(2^x - 1), with C chosen so that C*(2^9 - 1) is a whole number: when a partial
// leaves the top (silently) and re-enters at the bottom its phase is continuous, and the whole texture
// repeats exactly every forty seconds.
function shepard(L, R, gainAt) {
  const K = 9, OCT = 8, f0 = 27.5;
  const base = (f0 * (DUR / OCT)) / Math.LN2;
  const span = Math.pow(2, K) - 1;
  const voices = [{ C: Math.round(base * span) / span, pan: -0.55 }, { C: Math.round(base * 1.0038 * span) / span, pan: 0.55 }];
  for (const v of voices) {
    const gl = Math.cos(((v.pan + 1) * Math.PI) / 4), gr = Math.sin(((v.pan + 1) * Math.PI) / 4);
    for (let j = 0; j < K; j++) {
      for (let i = 0; i < NS; i++) {
        let x = (j + (OCT * i) / NS) % K;
        const w = 0.5 - 0.5 * Math.cos((TAU * x) / K);
        // loudness window centred a little above middle C, rounded off in the treble
        let a = w * w * w;
        if (x > 5) a *= Math.exp(-(x - 5) * (x - 5) * 0.28);
        const cyc2 = v.C * (Math.pow(2, x) - 1);
        const ph = TAU * (cyc2 - Math.floor(cyc2));
        const s = (Math.sin(ph) + 0.10 * Math.sin(2 * ph)) * a * gainAt(i);
        L[i] += s * gl; R[i] += s * gr;
      }
    }
  }
}

// ---- reverb: eight-line feedback delay network ---------------------------------
function fdn(inL, inR, { rt, damp, scale, pre, spread = 1 }) {
  const outL = buf(), outR = buf();
  const base = [1117, 1361, 1559, 1801, 2053, 2311, 2617, 2903].map((d) => Math.round(d * scale));
  const lines = base.map((d) => new Float32Array(d)), pos = base.map(() => 0), lpz = new Float64Array(8);
  const gains = base.map((d) => Math.pow(10, (-3 * d) / (rt * SR)));
  const preN = Math.max(1, Math.round(pre * SR)), preL = new Float32Array(preN), preR = new Float32Array(preN);
  const ap = [[142, 0.7], [379, 0.65], [107, 0.7], [277, 0.65]].map(([d, g]) => ({ b: new Float32Array(d), p: 0, g }));
  const allpass = (a, x) => { const z = a.b[a.p]; const y = z - a.g * x; a.b[a.p] = x + a.g * y; a.p = (a.p + 1) % a.b.length; return y; };
  const v = new Float64Array(8);
  let pp = 0;
  const warm = Math.min(NS, Math.round(SR * Math.max(6, rt * 3)));
  for (let n = -warm; n < NS; n++) {
    const i = n < 0 ? n + NS : n;
    let l = preL[pp], r = preR[pp];
    preL[pp] = inL[i]; preR[pp] = inR[i]; pp = (pp + 1) % preN;
    l = allpass(ap[1], allpass(ap[0], l)); r = allpass(ap[3], allpass(ap[2], r));
    let sum = 0;
    for (let k = 0; k < 8; k++) { const s = lines[k][pos[k]]; lpz[k] = s + (lpz[k] - s) * damp; v[k] = lpz[k] * gains[k]; sum += v[k]; }
    sum *= 0.25;                                              // Householder reflection
    for (let k = 0; k < 8; k++) {
      lines[k][pos[k]] = v[k] - sum + (k & 1 ? r : l) * 0.5;
      if (++pos[k] === base[k]) pos[k] = 0;
    }
    if (n >= 0) {
      outL[n] = (v[0] - v[2] + v[4] - v[6] + (v[1] + v[5]) * (1 - spread)) * 0.5;
      outR[n] = (v[1] - v[3] + v[5] - v[7] + (v[0] + v[4]) * (1 - spread)) * 0.5;
    }
  }
  return [outL, outR];
}

// ---- mastering ------------------------------------------------------------------
// ITU-R BS.1770 integrated loudness of a loop (K-weighting, 400 ms blocks, both gates).
function loudness(L, R) {
  const kw = () => [
    { b0: 1.53512485958697, b1: -2.69169618940638, b2: 1.19839281085285, a1: -1.69065929318241, a2: 0.73248077421585, z1: 0, z2: 0 },
    { b0: 1.0, b1: -2.0, b2: 1.0, a1: -1.99004745483398, a2: 0.99007225036621, z1: 0, z2: 0 },
  ];
  const chans = [L, R].map((x) => filterLoop(x, ...kw()));
  const block = Math.round(SR * 0.4), hop = Math.round(SR * 0.1), powers = [];
  for (let s = 0; s + block <= NS; s += hop) {
    let p = 0;
    for (const c of chans) { let q = 0; for (let i = s; i < s + block; i++) q += c[i] * c[i]; p += q / block; }
    powers.push(p);
  }
  const lk = (p) => -0.691 + 10 * Math.log10(p + 1e-12);
  const abs = powers.filter((p) => lk(p) > -70);
  const rel = lk(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
  const gated = abs.filter((p) => lk(p) > rel);
  return lk(gated.reduce((a, b) => a + b, 0) / gated.length);
}
// 4x oversampled peak per sample (windowed-sinc interpolation), taken around the loop.
function truePeakEnvelope(L, R) {
  const taps = 12, phases = [0.25, 0.5, 0.75].map((frac) => {
    const h = [];
    for (let k = -taps / 2 + 1; k <= taps / 2; k++) {
      const x = k - frac, s = Math.sin(Math.PI * x) / (Math.PI * x);
      const w = 0.5 + 0.5 * Math.cos((Math.PI * x) / (taps / 2));
      h.push([k, s * w]);
    }
    return h;
  });
  const env = new Float32Array(NS);
  for (const x of [L, R]) {
    for (let i = 0; i < NS; i++) {
      let p = Math.abs(x[i]);
      if (p > 0.2 || Math.abs(x[(i + 1) % NS]) > 0.2) {
        for (const h of phases) { let s = 0; for (const [k, c] of h) { let j = i + k; if (j < 0) j += NS; else if (j >= NS) j -= NS; s += x[j] * c; } p = Math.max(p, Math.abs(s)); }
      }
      if (p > env[i]) env[i] = p;
    }
  }
  return env;
}
// Look-ahead limiter on the loop: sliding minimum of the required gain, smoothed, circular.
function limit(L, R, ceiling) {
  const env = truePeakEnvelope(L, R);
  const need = new Float32Array(NS);
  for (let i = 0; i < NS; i++) need[i] = env[i] > ceiling ? ceiling / env[i] : 1;
  const look = Math.round(SR * 0.004), rel = Math.exp(-1 / (SR * 0.11));
  const held = new Float32Array(NS);
  const dq = []; let head = 0;
  for (let i = -look; i < NS + look; i++) {                 // minimum over [i-look, i+look]
    const j = i + look, v = need[idx(j)];
    while (dq.length > head && need[idx(dq[dq.length - 1])] >= v) dq.pop();
    dq.push(j);
    while (dq[head] < i - look) head++;
    if (i >= 0 && i < NS) held[i] = need[idx(dq[head])];
  }
  let g = 1;
  const out = new Float32Array(NS);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < NS; i++) { g = Math.min(held[i], g * rel + (1 - rel)); if (pass) out[i] = g; }
  // short moving average removes the corners of the gain curve (it stays below `need` thanks to the hold)
  const half = look >> 1; let acc = 0;
  for (let i = -half; i <= half; i++) acc += out[idx(i)];
  const gain = new Float32Array(NS);
  for (let i = 0; i < NS; i++) { gain[i] = acc / (2 * half + 1); acc += out[idx(i + half + 1)] - out[idx(i - half)]; }
  for (let i = 0; i < NS; i++) { L[i] *= gain[i]; R[i] *= gain[i]; }
}

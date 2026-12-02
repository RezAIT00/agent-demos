// ---------------------------------------------------------------------------
// Sound synthesis. Every sample is computed here from seeded noise, sines and
// resonators; the live view and the offline render play the same buffers.
// ---------------------------------------------------------------------------
const SR = 48000;

function noiseData(seconds, seed, color = 'white') {
  const n = Math.floor(seconds * SR), d = new Float32Array(n), r = mulberry32(seed);
  let b0 = 0, b1 = 0, b2 = 0, br = 0, sum = 0;
  for (let i = 0; i < n; i++) {
    const w = r() * 2 - 1;
    let v = w;
    if (color === 'pink') { b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913; v = b0 + b1 + b2 + w * 0.1848; }
    else if (color === 'brown') { br = (br + 0.02 * w) / 1.02; v = br; }
    d[i] = v; sum += v * v;
  }
  const k = 0.25 / Math.sqrt(sum / n);
  for (let i = 0; i < n; i++) d[i] *= k;
  // fold the tail over the head so the loop has no seam
  const f = Math.floor(0.25 * SR), out = d.slice(0, n - f);
  for (let i = 0; i < f; i++) { const u = i / f; out[i] = d[i] * Math.sqrt(u) + d[n - f + i] * Math.sqrt(1 - u); }
  return out;
}
// sparse random impacts, each a tiny decaying click: rain on timber, fire in the stove
function crackleData(seconds, seed, rate, decay) {
  const n = Math.floor(seconds * SR), d = new Float32Array(n), r = mulberry32(seed);
  const count = Math.floor(seconds * rate);
  for (let k = 0; k < count; k++) {
    const at = Math.floor(r() * n), a = Math.pow(r(), 2.4) * (r() < 0.5 ? -1 : 1), tau = decay * (0.4 + 1.6 * r()) * SR;
    const f = 900 + r() * 5200, w = TAU * f / SR;
    for (let i = 0; i < tau * 5; i++) d[(at + i) % n] += a * Math.exp(-i / tau) * (i < 3 ? r() * 2 - 1 : Math.sin(w * i) * 0.7 + (r() * 2 - 1) * 0.3);
  }
  return d;
}

// small filters used while building one-shot buffers
const onePoleLP = f => { const a = 1 - Math.exp(-TAU * f / SR); let y = 0; return x => (y += a * (x - y)); };
const onePoleHP = f => { const lp = onePoleLP(f); return x => x - lp(x); };
function resonator(f, q) {
  const w = TAU * f / SR, al = Math.sin(w) / (2 * q), c = Math.cos(w);
  const b0 = al, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return x => { const y = (b0 * x - b0 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
const buf = secs => new Float32Array(Math.ceil(secs * SR));
const ring = (d, at, f, tau, amp, phase = 0) => {
  const w = TAU * f / SR, i0 = Math.floor(at * SR), n = Math.min(d.length - i0, Math.floor(tau * 7 * SR));
  const k = Math.exp(-1 / (tau * SR));
  let e = amp;
  for (let i = 0; i < n; i++) { d[i0 + i] += e * Math.sin(w * i + phase); e *= k; }
};
const normalize = (d, peak) => { let m = 1e-6; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); const k = peak / m; for (let i = 0; i < d.length; i++) d[i] *= k; const fo = Math.min(960, d.length >> 2); for (let i = 0; i < fo; i++) d[d.length - 1 - i] *= i / fo; for (let i = 0; i < 24; i++) d[i] *= i / 24; return d; };

const SYNTH = {
  // the bows coming down on a sea: a deep blow through the hull, then the spray falling back
  boom(seed) {
    const d = buf(3.2), r = mulberry32(seed), lp = onePoleLP(150), lp2 = onePoleLP(95), hp = onePoleHP(900), lp3 = onePoleLP(5200);
    let ph = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR, w = r() * 2 - 1;
      ph += TAU * (34 + 30 * Math.exp(-t * 7)) / SR;
      const thud = Math.sin(ph) * Math.exp(-t / 0.34) * Math.min(1, t / 0.006);
      const body = lp2(lp(w)) * 9 * Math.exp(-t / 0.42) * Math.min(1, t / 0.012);
      const spray = lp3(hp(w)) * 0.55 * smooth(0.04, 0.3, t) * Math.exp(-Math.max(0, t - 0.3) / 0.62);
      d[i] = thud * 0.85 + body * 0.7 + spray * 0.42;
    }
    return normalize(d, 0.95);
  },
  slap(seed) {
    const d = buf(1.3), r = mulberry32(seed), bp = resonator(780 + r() * 500, 1.1), lp = onePoleLP(210);
    let ph = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR, w = r() * 2 - 1;
      ph += TAU * (62 + 48 * Math.exp(-t * 14)) / SR;
      d[i] = Math.sin(ph) * Math.exp(-t / 0.09) * 0.7 + lp(w) * 2.4 * Math.exp(-t / 0.13) + bp(w) * 1.5 * smooth(0.0, 0.05, t) * Math.exp(-t / 0.26);
    }
    return normalize(d, 0.8);
  },
  // a sea coming aboard and running off through the scuppers
  green(seed) {
    const d = buf(5.2), r = mulberry32(seed), lpA = onePoleLP(850), lpB = onePoleLP(3600), hp = onePoleHP(110), gur = resonator(340, 2.2), gur2 = resonator(610, 3.1);
    let m = 0, mt = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR, w = r() * 2 - 1;
      if (i % 1900 === 0) mt = r();
      m += (mt - m) * 0.0016;
      const crash = hp(lpA(w) * 2.2 + lpB(w) * 0.5) * smooth(0.0, 0.2, t) * Math.exp(-Math.max(0, t - 0.35) / 0.85);
      const drain = (gur(w) * 2.4 * m + gur2(w) * 1.5 * (1 - m)) * smooth(0.7, 1.6, t) * Math.exp(-Math.max(0, t - 1.6) / 1.35);
      d[i] = crash + drain * 0.85;
    }
    return normalize(d, 0.9);
  },
  crest(seed) {
    const d = buf(3.4), r = mulberry32(seed), hp = onePoleHP(700), lp = onePoleLP(4200), low = onePoleLP(380);
    const att = 0.35 + r() * 0.5;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR, w = r() * 2 - 1;
      const e = smooth(0, att, t) * Math.exp(-Math.max(0, t - att) / 0.72);
      d[i] = (lp(hp(w)) * (0.8 + 0.2 * Math.sin(t * 31 + seed)) + low(w) * 1.7 * Math.exp(-t / 0.8)) * e;
    }
    return normalize(d, 0.7);
  },
  // thunder: a tearing crack when close, a long rolling rumble from far off
  thunder(seed, dist) {
    const near = clamp((1500 - dist) / 1100, 0, 1);
    const first = new Float32Array(Math.ceil(0.9 * SR)), thump = onePoleLP(190);
    const d = buf(7.5), r = mulberry32(seed * 7 + 1), lpR = onePoleLP(75 + 190 * near), lpR2 = onePoleLP(160 + 380 * near), hpC = onePoleHP(900), lpM = onePoleLP(1900), br = onePoleLP(38);
    const rolls = [{ at: 0.0, a: 1.0, w: 0.35 }];
    for (let k = 0; k < 9; k++) rolls.push({ at: 0.18 + r() * 3.8, a: 0.25 + r() * 0.75 * Math.exp(-k * 0.12), w: 0.12 + r() * 0.55 });
    const cracks = [];
    for (let k = 0; k < 7; k++) cracks.push({ at: k === 0 ? 0 : r() * 0.34, a: k === 0 ? 1 : 0.3 + r() * 0.7, tau: 0.012 + r() * 0.05 });
    for (let i = 0; i < d.length; i++) {
      const t = i / SR, w = r() * 2 - 1;
      let env = 0;
      for (const q of rolls) { const u = t - q.at; if (u > 0) env += q.a * Math.min(1, u / (0.02 + 0.22 * (1 - near))) * Math.exp(-u / q.w); }
      let cr = 0;
      if (near > 0 && t < 0.8) for (const q of cracks) { const u = t - q.at; if (u > 0) cr += q.a * Math.exp(-u / q.tau); }
      const rumble = lpR2(lpR(w)) * 7.5 + br(w) * 5.0;
      d[i] = rumble * env * Math.exp(-t / 2.6) + (hpC(w) * 0.85 + lpM(w) * 0.8) * cr * near * 1.3;
      if (t < 0.9) first[i] = (Math.sin(TAU * 47 * t) * 0.6 + thump(w) * 5.0) * Math.min(1, t / 0.004) * Math.exp(-t / 0.13);
    }
    let pk = 1e-6; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
    for (let i = 0; i < first.length; i++) d[i] += first[i] * pk * (0.55 - 0.25 * near);
    return normalize(d, clamp(1.1 - dist / 4600, 0.32, 0.98));
  },
  // the ship's bell: its measured-looking partials, each with a slow beat, and the knock of the clapper
  bell(seed, fog) {
    const d = buf(fog ? 4.6 : 3.8), r = mulberry32(seed), f0 = 622;
    const parts = [[0.5, 0.30, 1.5], [1.0, 1.0, 1.15], [1.183, 0.52, 0.85], [1.506, 0.34, 0.7], [2.0, 0.66, 0.55], [2.514, 0.30, 0.4], [2.662, 0.22, 0.34], [3.011, 0.2, 0.27], [4.166, 0.15, 0.16], [5.433, 0.1, 0.11], [6.796, 0.07, 0.08]];
    for (const [ratio, a, tau] of parts) {
      ring(d, 0, f0 * ratio - 0.55, tau * (fog ? 1.3 : 1.0), a * 0.55);
      ring(d, 0, f0 * ratio + 0.65, tau * (fog ? 1.2 : 0.92), a * 0.45, 1.1);
    }
    const hp = onePoleHP(2200);
    for (let i = 0; i < 400; i++) d[i] += hp(r() * 2 - 1) * Math.exp(-i / 70) * 1.2;
    return normalize(d, 0.85);
  },
  // working timber: stick and slip, each slip ringing the frame it belongs to
  creak(seed) {
    const r = mulberry32(seed), dur = 0.35 + r() * 1.0, d = buf(dur + 0.25);
    const f1 = 190 + r() * 430, f2 = f1 * (2.2 + r() * 0.9), r0 = 18 + r() * 34, r1 = 30 + r() * 70;
    let t = 0.01;
    while (t < dur) {
      const u = t / dur, a = Math.pow(Math.sin(Math.PI * u), 0.7) * (0.45 + 0.55 * r());
      const bend = 1 + 0.12 * Math.sin(u * 7 + seed) + 0.04 * (r() - 0.5);
      ring(d, t, f1 * bend, 0.006 + r() * 0.006, a * 0.6);
      ring(d, t, f2 * bend, 0.003 + r() * 0.004, a * 0.32);
      ring(d, t, 82 + r() * 50, 0.012, a * 0.28);
      t += (1 / lerp(r0, r1, Math.sin(Math.PI * u))) * (0.75 + 0.5 * r());
    }
    return normalize(d, 0.7);
  },
  rope(seed) {
    const r = mulberry32(seed), dur = 0.5 + r() * 0.8, d = buf(dur + 0.2), res = resonator(150 + r() * 120, 6), lp = onePoleLP(900);
    let ph = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR, u = clamp(t / dur, 0, 1);
      ph += (38 + 40 * Math.sin(Math.PI * u) + 8 * Math.sin(t * 23)) / SR;
      const saw = 2 * (ph - Math.floor(ph)) - 1;
      d[i] = lp(res(saw * (0.6 + 0.4 * r()))) * Math.pow(Math.sin(Math.PI * u), 1.2);
    }
    return normalize(d, 0.6);
  },
  block(seed) {
    const r = mulberry32(seed), d = buf(0.7);
    const n = 1 + Math.floor(r() * 3);
    let at = 0.01;
    for (let k = 0; k < n; k++) {
      const f0 = 950 + r() * 1100, len = 0.05 + r() * 0.12, i0 = Math.floor(at * SR);
      let ph = 0;
      for (let i = 0; i < len * SR && i0 + i < d.length; i++) {
        const u = i / (len * SR);
        ph += TAU * f0 * (1 + 0.16 * u + 0.05 * Math.sin(u * 40)) / SR;
        d[i0 + i] += (Math.sin(ph) + 0.35 * Math.sin(2.01 * ph)) * Math.sin(Math.PI * u) * (0.6 + 0.4 * Math.sin(u * 170));
      }
      ring(d, at + len, 210 + r() * 90, 0.02, 0.55);
      at += len + 0.04 + r() * 0.1;
    }
    return normalize(d, 0.45);
  },
  // a slatting sail: one great crack of wet canvas
  flog(seed) {
    const d = buf(0.55), r = mulberry32(seed), lp = onePoleLP(1100 + r() * 900), lp2 = onePoleLP(230), hp = onePoleHP(70);
    for (let i = 0; i < d.length; i++) {
      const t = i / SR, w = r() * 2 - 1;
      d[i] = hp(lp(w) * 1.5 * Math.exp(-t / 0.035) + lp2(w) * 3.4 * Math.exp(-t / 0.09) + lp(w) * 0.5 * smooth(0.05, 0.09, t) * Math.exp(-Math.max(0, t - 0.09) / 0.05));
    }
    return normalize(d, 0.85);
  },
  chain(seed) {
    const r = mulberry32(seed), d = buf(0.8);
    for (let k = 0; k < 16; k++) { const at = r() * r() * 0.55, a = 0.15 + r() * 0.85; for (const f of [1850, 2930, 4410]) ring(d, at, f * (0.86 + r() * 0.3), 0.008 + r() * 0.014, a * (0.5 + r() * 0.5)); ring(d, at, 420 + r() * 200, 0.012, a * 0.5); }
    return normalize(d, 0.45);
  },
  tick(seed) {
    const r = mulberry32(seed), d = buf(0.5);
    ring(d, 0, 2350 + r() * 500, 0.05, 0.7); ring(d, 0, 3870 + r() * 700, 0.03, 0.4); ring(d, 0.004, 5900 + r() * 900, 0.012, 0.3); ring(d, 0.07 + r() * 0.05, 2400 + r() * 400, 0.03, 0.25);
    return normalize(d, 0.3);
  },
  drip(seed) {
    const r = mulberry32(seed), d = buf(0.3);
    const f = 520 + r() * 520;
    let ph = 0;
    for (let i = 0; i < d.length; i++) { const t = i / SR; ph += TAU * f * (1 + 2.1 * (1 - Math.exp(-t * 38))) / SR; d[i] = Math.sin(ph) * Math.exp(-t / 0.035) * Math.min(1, t / 0.002); }
    return normalize(d, 0.4);
  },
  gull(seed) {
    const r = mulberry32(seed), d = buf(2.0), form = resonator(1900 + r() * 500, 2.0), form2 = resonator(3200, 3.0);
    const n = 1 + Math.floor(r() * 4);
    let at = 0.02;
    for (let k = 0; k < n; k++) {
      const len = k === 0 ? 0.36 + r() * 0.2 : 0.14 + r() * 0.12, i0 = Math.floor(at * SR), f0 = 760 + r() * 180;
      let ph = 0;
      for (let i = 0; i < len * SR && i0 + i < d.length; i++) {
        const u = i / (len * SR);
        const f = f0 * (1 + 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.7)) - 0.3 * u) * (1 + 0.018 * Math.sin(u * len * 2 * Math.PI * 34));
        ph += TAU * f / SR;
        const v = Math.tanh(2.4 * Math.sin(ph) + 0.7 * Math.sin(2 * ph + 0.4));
        d[i0 + i] += v * Math.pow(Math.sin(Math.PI * u), 0.6) * (k === 0 ? 1 : 0.7);
      }
      at += len + 0.05 + r() * 0.1;
      if (at > 1.6) break;
    }
    for (let i = 0; i < d.length; i++) d[i] = form(d[i]) * 1.6 + form2(d[i]) * 0.7 + d[i] * 0.16;
    return normalize(d, 0.55);
  },
  // a dolphin's blow and snatched breath
  blow(seed) {
    const r = mulberry32(seed), d = buf(0.9), out = resonator(1350 + r() * 500, 1.3), inn = resonator(2700 + r() * 600, 2.2), lp = onePoleLP(500);
    for (let i = 0; i < d.length; i++) {
      const t = i / SR, w = r() * 2 - 1;
      d[i] = (out(w) * 1.8 + lp(w) * 1.2) * Math.min(1, t / 0.012) * Math.exp(-t / 0.11) + inn(w) * 0.8 * smooth(0.2, 0.25, t) * (1 - smooth(0.33, 0.42, t));
    }
    return normalize(d, 0.6);
  },
  plunge(seed) {
    const d = buf(1.8), r = mulberry32(seed), lp = onePoleLP(600), lp2 = onePoleLP(2600);
    for (let i = 0; i < d.length; i++) { const t = i / SR, w = r() * 2 - 1; d[i] = lp(w) * 2.5 * Math.exp(-t / 0.35) * Math.min(1, t / 0.02) + lp2(w) * 0.6 * Math.exp(-t / 0.12); }
    for (let k = 0; k < 40; k++) { const at = 0.1 + r() * 1.1; ring(d, at, 300 + r() * 1400, 0.012 + r() * 0.02, 0.12 * (1 - at / 1.4)); }
    return normalize(d, 0.75);
  },
};

// ---- the score ---------------------------------------------------------------
const WAVETABLE = (() => {
  const mk = harm => { const t = new Float32Array(4096); for (let i = 0; i < 4096; i++) { let v = 0; for (let h = 1; h <= harm.length; h++) v += harm[h - 1] * Math.sin(TAU * h * i / 4096); t[i] = v; } let m = 0; for (const v of t) m = Math.max(m, Math.abs(v)); return t.map(v => v / m); };
  return { strings: mk([1, 0.5, 0.33, 0.22, 0.17, 0.11, 0.08, 0.055, 0.04, 0.03]), soft: mk([1, 0.18, 0.08, 0.025]), low: mk([1, 0.55, 0.24, 0.12, 0.05]) };
})();
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);
function synthNote(voice, midi, dur, seed) {
  const r = mulberry32(seed + midi * 31);
  if (voice === 'drum') {
    const d = buf(2.4), lp = onePoleLP(240);
    ring(d, 0, midiHz(midi), 0.55, 0.8); ring(d, 0, midiHz(midi) * 1.51, 0.3, 0.35); ring(d, 0, midiHz(midi) * 1.98, 0.2, 0.2);
    for (let i = 0; i < 4000; i++) d[i] += lp(r() * 2 - 1) * 2.2 * Math.exp(-i / 900);
    return normalize(d, 0.8);
  }
  const atk = voice === 'tremolo' ? 1.4 : voice === 'bass' ? 1.1 : voice === 'high' ? 1.6 : 2.1, rel = 2.4;
  const d = buf(dur + rel);
  const table = voice === 'high' ? WAVETABLE.soft : voice === 'bass' ? WAVETABLE.low : WAVETABLE.strings;
  const f = midiHz(midi);
  const detune = voice === 'high' ? [-0.0015, 0.0017] : [-0.0042, 0.0004, 0.0039];
  const phs = detune.map(() => r()), lp = onePoleLP(voice === 'bass' ? 420 : voice === 'high' ? 3600 : 1250), lp2 = onePoleLP(voice === 'bass' ? 650 : 2600);
  const vibR = 4.6 + r() * 0.9;
  for (let i = 0; i < d.length; i++) {
    const t = i / SR;
    const env = smooth(0, atk, t) * (1 - smooth(dur, dur + rel, t));
    const vib = 1 + 0.0034 * Math.sin(TAU * vibR * t) * smooth(0.5, 1.8, t);
    let v = 0;
    for (let k = 0; k < detune.length; k++) {
      phs[k] += f * (1 + detune[k]) * vib / SR;
      const x = (phs[k] - Math.floor(phs[k])) * 4096, j = x | 0;
      v += table[j] + (table[(j + 1) & 4095] - table[j]) * (x - j);
    }
    if (voice === 'tremolo') v *= 0.62 + 0.38 * Math.abs(Math.sin(TAU * 5.7 * t));
    d[i] = lp2(lp(v / detune.length)) * env;
  }
  return normalize(d, 0.5);
}

// room responses: a few early reflections off close timber, then a decaying hiss of echoes
function impulseData(seed, rt60, bright, early) {
  const n = Math.ceil((rt60 + 0.05) * SR), out = [new Float32Array(n), new Float32Array(n)];
  for (let ch = 0; ch < 2; ch++) {
    const r = mulberry32(seed * 13 + ch), lp = onePoleLP(bright), d = out[ch];
    for (let i = 0; i < n; i++) { const t = i / SR; d[i] = lp(r() * 2 - 1) * Math.exp(-6.9 * t / rt60) * smooth(0.002, 0.018, t); }
    for (const [ms, a] of early) { const i = Math.floor((ms + ch * 0.7) * SR / 1000); if (i < n) d[i] += a * (r() < 0.5 ? -1 : 1); }
    let e = 0; for (let i = 0; i < n; i++) e += d[i] * d[i];
    const k = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= k;
  }
  return out;
}

// ---- loudness (ITU-R BS.1770) and a true-peak limiter for the offline mix ----
function kWeighted(x) {
  const out = new Float32Array(x.length);
  let a1 = 0, a2 = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0, d1 = 0, d2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const s = 1.53512485958697 * v - 2.69169618940638 * a1 + 1.19839281085285 * a2 + 1.69065929318241 * b1 - 0.73248077421585 * b2;
    a2 = a1; a1 = v; b2 = b1; b1 = s;
    const h = s - 2 * c1 + c2 + 1.99004745483398 * d1 - 0.99007225036621 * d2;
    c2 = c1; c1 = s; d2 = d1; d1 = h;
    out[i] = h;
  }
  return out;
}
function integratedLoudness(L, R) {
  const kl = kWeighted(L), kr = kWeighted(R), blk = Math.floor(0.4 * SR), hop = Math.floor(0.1 * SR), z = [];
  for (let s = 0; s + blk <= L.length; s += hop) { let e = 0; for (let i = s; i < s + blk; i++) e += kl[i] * kl[i] + kr[i] * kr[i]; z.push(e / blk); }
  const db = e => -0.691 + 10 * Math.log10(e + 1e-20);
  const abs = z.filter(e => db(e) > -70);
  if (!abs.length) return -99;
  const rel = db(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
  const gated = abs.filter(e => db(e) > rel);
  return db(gated.reduce((a, b) => a + b, 0) / gated.length);
}
// inter-sample peaks estimated at 4x with a windowed sinc
const OS_TAPS = (() => {
  const T = 16, phases = [];
  for (let p = 1; p < 4; p++) {
    const f = p / 4, k = new Float32Array(T * 2);
    for (let j = -T + 1; j <= T; j++) { const x = j - f; const s = Math.sin(Math.PI * x) / (Math.PI * x); const w = 0.54 + 0.46 * Math.cos(Math.PI * x / T); k[j + T - 1] = s * w; }
    phases.push(k);
  }
  return phases;
})();
function truePeaks(x) {
  const n = x.length, out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let m = Math.abs(x[i]);
    // only places that could matter are oversampled
    if (m > 0.3 || (i + 1 < n && Math.abs(x[i + 1]) > 0.3)) for (const k of OS_TAPS) { let v = 0; for (let j = 0; j < 32; j++) { const q = i + j - 15; if (q >= 0 && q < n) v += x[q] * k[j]; } m = Math.max(m, Math.abs(v)); }
    out[i] = m;
  }
  return out;
}
function limit(L, R, ceiling) {
  const n = L.length, pl = truePeaks(L), pr = truePeaks(R), need = new Float32Array(n);
  for (let i = 0; i < n; i++) need[i] = Math.min(1, ceiling / Math.max(pl[i], pr[i], 1e-6));
  const look = Math.floor(0.004 * SR);
  // hold the lowest gain over the look-ahead window, then let it recover smoothly
  const held = new Float32Array(n), dq = [];
  let head = 0;
  for (let i = 0, j = 0; i < n; i++) {
    while (j < Math.min(n, i + look + 1)) { while (dq.length > head && need[dq[dq.length - 1]] >= need[j]) dq.pop(); dq.push(j++); }
    while (dq[head] < i - look) head++;
    held[i] = need[dq[head]];
  }
  const rel = Math.exp(-1 / (0.12 * SR)), atk = Math.exp(-1 / (0.0011 * SR));
  let g = 1;
  for (let i = 0; i < n; i++) {
    const t = held[i];
    g = t < g ? t + (g - t) * atk : t + (g - t) * rel;
    const k = Math.min(g, need[i]);
    L[i] *= k; R[i] *= k;
  }
}

// ------------------------------------------------------------------ the soundtrack, synthesised sample by sample
// D major, 96 BPM: a bar is 2.5 s, so the downbeat of bar 21 lands on 52.5 s, the moment the
// pixel turns red. Deterministic: seeded noise, no clocks. Self-contained so it can run in a worker.
function synthSoundtrack(ev) {
  const SR = 48000, DUR = 60, N = SR * DUR, TAU = Math.PI * 2, PI = Math.PI;
  const bus = () => [new Float32Array(N), new Float32Array(N)];
  const music = bus(), fx = bus(), room = bus(), hall = bus();
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const win = (t, a, b, fi, fo) => smooth(a, a + fi, t) * (1 - smooth(b - fo, b, t));
  const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const panLR = (p) => [Math.cos(((clamp(p, -1, 1) + 1) * PI) / 4) * 1.414, Math.sin(((clamp(p, -1, 1) + 1) * PI) / 4) * 1.414];
  const attackEnv = (k, n) => (k < n ? 0.5 - 0.5 * Math.cos((PI * k) / n) : 1);

  // add one mono note buffer into a dry bus and a reverb send
  const place = (buf, t0, pan, dry, send, sendBus) => {
    const i0 = Math.round(t0 * SR), [gl, gr] = panLR(pan);
    const n = Math.min(buf.length, N - i0);
    for (let k = Math.max(0, -i0); k < n; k++) {
      const v = buf[k], i = i0 + k;
      dry[0][i] += v * gl; dry[1][i] += v * gr;
      if (send) { sendBus[0][i] += v * gl * send; sendBus[1][i] += v * gr * send; }
    }
  };

  // -------------------------------------------------------------- instruments
  // struck tone: a list of [harmonic, level, decay seconds]
  const struck = (freq, parts, seconds, attack, gain) => {
    const len = Math.round(seconds * SR), out = new Float32Array(len), att = Math.max(8, Math.round(attack * SR));
    for (const [h, level, tau] of parts) {
      const w = (TAU * freq * h) / SR;
      if (freq * h > 9000) continue;
      // overtones above 1.9 kHz are only a brief sparkle on the attack, never a held whistle
      const bright = freq * h > 1900;
      const dec = Math.exp(-1 / ((bright ? Math.min(tau, 0.085) : tau) * SR));
      let env = level * gain * (bright ? 0.75 : 1);
      for (let k = 0; k < len; k++) { out[k] += env * Math.sin(w * k); env *= dec; }
    }
    const rel = Math.min(len, 4800);
    for (let k = 0; k < len; k++) out[k] *= attackEnv(k, att) * (k > len - rel ? (len - k) / rel : 1);
    return out;
  };
  // felt piano
  const piano = (t, midi, vel, pan = 0, send = 0.34) => {
    const f = mtof(midi), tau = 2.2 * Math.pow(220 / f, 0.4);
    const parts = [];
    for (let h = 1; h <= 6; h++) parts.push([h, Math.pow(h, -2.1 + 0.5 * (vel - 0.6)), tau / (1 + 0.65 * (h - 1))]);
    place(struck(f, parts, Math.min(4.5, tau * 2.6), 0.008, 0.17 * vel), t, pan, music, send, room);
    // the felt of the hammer
    const r = rng(Math.round(t * 1000) + midi), h = new Float32Array(2000);
    let lp = 0, lp2 = 0;
    for (let k = 0; k < h.length; k++) { lp += 0.14 * (r() * 2 - 1 - lp); lp2 += 0.14 * (lp - lp2); h[k] = lp2 * attackEnv(k, 210) * Math.exp(-k / 300) * 0.085 * vel * (k > 1800 ? (2000 - k) / 200 : 1); }
    place(h, t, pan, music, 0.2, room);
  };
  // wooden mallet, for the pulse underneath
  const mallet = (t, midi, vel, pan = 0, send = 0.4) => {
    const f = mtof(midi);
    place(struck(f, [[1, 1, 0.34], [2, 0.1, 0.16], [4, 0.13, 0.05]], 1.2, 0.005, 0.075 * vel), t, pan, music, send, room);
    burst(t, { type: 'bp', f: 2800, q: 0.8, attack: 0.004, decay: 0.008, gain: 0.007 * vel, pan, send: 0.5, seed: 700 + Math.round(t * 313) });
  };
  // small clear bell
  const bell = (t, midi, vel, pan = 0, send = 0.5, dest = music, sb = hall, decay = 1.0) => {
    const f = mtof(midi);
    place(struck(f, [[1, 1, 1.15 * decay], [2, 0.26, 0.42 * decay], [3, 0.1, 0.2 * decay], [5, 0.025, 0.08]], 3.2 * decay, 0.004, 0.09 * vel), t, pan, dest, send, sb);
  };
  // slow string-like pad: a few soft harmonics, no detuning, width from a phase offset
  const pad = (t0, t1, notes, gain, bright, att = 1.1, rel = 1.5) => {
    const i0 = Math.round(t0 * SR), i1 = Math.min(N, Math.round((t1 + rel) * SR));
    notes.forEach((midi, ni) => {
      const f = mtof(midi), w = (TAU * f) / SR;
      const pan = notes.length > 1 ? (ni / (notes.length - 1)) * 1.1 - 0.55 : 0;
      const [gl, gr] = panLR(pan);
      const amp = gain * Math.pow(220 / f, 0.18);
      const off = 0.55 + 0.25 * ni;
      for (let i = i0; i < i1; i++) {
        const t = i / SR;
        const env = smooth(t0, t0 + att, t) * (1 - smooth(t1, t1 + rel, t)) * (0.9 + 0.1 * Math.sin(TAU * 0.13 * t + ni * 2.1));
        if (env <= 0) continue;
        const br = bright * (0.8 + 0.2 * Math.sin(TAU * 0.07 * t + ni));
        const p = w * i;
        const a = Math.sin(p) + br * (0.34 * Math.sin(2 * p + 0.4) + 0.13 * Math.sin(3 * p + 1.1) + 0.05 * br * Math.sin(4 * p));
        const b = Math.sin(p + off) + br * (0.34 * Math.sin(2 * p + 0.4 + off) + 0.13 * Math.sin(3 * p + 1.1 + off) + 0.05 * br * Math.sin(4 * p + off));
        const l = a * amp * env * gl, r = b * amp * env * gr;
        music[0][i] += l; music[1][i] += r;
        hall[0][i] += l * 0.45; hall[1][i] += r * 0.45;
      }
    });
  };
  const bass = (t0, dur, midi, vel) => {
    const f = mtof(midi), w = (TAU * f) / SR, len = Math.round((dur + 0.45) * SR), out = new Float32Array(len);
    for (let k = 0; k < len; k++) {
      const t = k / SR;
      const env = attackEnv(k, 4000) * Math.exp(-t / 4.5) * (1 - smooth(dur, dur + 0.45, t));
      out[k] = env * vel * 0.1 * (Math.sin(w * k) + 0.3 * Math.sin(2 * w * k) + 0.07 * Math.sin(3 * w * k));
    }
    place(out, t0, 0, music, 0.06, room);
  };

  // -------------------------------------------------------------- noise and filters
  const biquad = () => {
    let b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return {
      set(type, f, q) {
        const w = (TAU * clamp(f, 15, SR * 0.45)) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
        if (type === 'lp') { b0 = (1 - c) / 2 / a0; b1 = (1 - c) / a0; b2 = b0; }
        else if (type === 'hp') { b0 = (1 + c) / 2 / a0; b1 = -(1 + c) / a0; b2 = b0; }
        else { b0 = al / a0; b1 = 0; b2 = -al / a0; }
        a1 = (-2 * c) / a0; a2 = (1 - al) / a0;
      },
      run(x) { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; },
    };
  };
  const noiseGen = (colour, seed) => {
    const r = rng(seed);
    let b0 = 0, b1 = 0, b2 = 0, br = 0;
    if (colour === 'white') return () => r() * 2 - 1;
    if (colour === 'brown') return () => { br = (br + 0.02 * (r() * 2 - 1)) / 1.02; return br * 3.5; };
    return () => {
      const w = r() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
      return (b0 + b1 + b2 + w * 0.1848) * 0.22;
    };
  };
  // a continuous filtered-noise layer. filters: [[type, freqFn|number, q]]. Two decorrelated sides.
  const layer = (t0, t1, { colour = 'pink', filters, gain, pan = () => 0, send = 0, sendBus = room, seed = 1, width = 0.7 }) => {
    const i0 = Math.max(0, Math.round(t0 * SR)), i1 = Math.min(N, Math.round(t1 * SR));
    const gm = noiseGen(colour, seed), gs = noiseGen(colour, seed + 77);
    const fl = filters.map(() => biquad()), fr = filters.map(() => biquad());
    let g = 0, gl = 1, gr = 1, gStep = 0;
    for (let i = i0; i < i1; i++) {
      if ((i - i0) % 64 === 0) {
        const t = i / SR;
        filters.forEach(([type, f, q], j) => { const fv = typeof f === 'function' ? f(t) : f; fl[j].set(type, fv, q); fr[j].set(type, fv, q); });
        [gl, gr] = panLR(pan(t));
        gStep = (gain(Math.min(t + 64 / SR, t1)) - g) / 64;
      }
      g += gStep;
      const m = gm(), s = gs();
      let l = m + s * width * 0.5, r = m - s * width * 0.5;
      for (let j = 0; j < fl.length; j++) { l = fl[j].run(l); r = fr[j].run(r); }
      l *= g * gl; r *= g * gr;
      fx[0][i] += l; fx[1][i] += r;
      if (send) { sendBus[0][i] += l * send; sendBus[1][i] += r * send; }
    }
  };
  // a short burst of filtered noise
  const burst = (t, { colour = 'white', type = 'bp', f, q = 1, attack = 0.002, decay = 0.03, gain, pan = 0, send = 0.2, sendBus = room, seed = 9 }) => {
    const len = Math.round((attack + decay * 5) * SR), out = new Float32Array(len), g = noiseGen(colour, seed), bq = biquad();
    bq.set(type, f, q);
    const att = Math.max(4, Math.round(attack * SR));
    for (let k = 0; k < len; k++) out[k] = bq.run(g()) * attackEnv(k, att) * Math.exp(-Math.max(0, k - att) / (decay * SR)) * gain;
    place(out, t, pan, fx, send, sendBus);
  };
  // a soft low knock
  const thud = (t, f0, f1, decay, gain, pan = 0, send = 0.2) => {
    const len = Math.round(decay * 6 * SR), out = new Float32Array(len);
    let ph = 0;
    for (let k = 0; k < len; k++) {
      const s = k / SR;
      ph += (TAU * (f1 + (f0 - f1) * Math.exp(-s / (decay * 0.5)))) / SR;
      out[k] = Math.sin(ph) * attackEnv(k, 220) * Math.exp(-s / decay) * gain;
    }
    place(out, t, pan, fx, send, room);
  };
  // murmuring people: vowel-shaped harmonics, no words
  const voice = (t0, t1, seed, gain, pan, base) => {
    const r = rng(seed);
    let t = t0 + r() * 0.6, count = 0;
    const scale = [0, 2, 4, 7, 9, 12];
    while (t < t1 - 0.3) {
      const dur = 0.15 + r() * 0.24;
      const f0 = mtof(base + scale[Math.floor(r() * 5)]);
      const F1 = 330 + r() * 420, F2 = 850 + r() * 800, bend = (r() - 0.5) * 0.09;
      const len = Math.round(dur * SR), out = new Float32Array(len);
      const level = gain * (0.5 + 0.5 * r()) * win(t, t0, t1, 1.2, 1.2);
      for (let h = 1; h * f0 < 2400; h++) {
        const f = h * f0;
        const a = (Math.exp(-(((f - F1) / 170) ** 2)) + 0.4 * Math.exp(-(((f - F2) / 240) ** 2)) + 0.035) / Math.pow(h, 0.55);
        let ph = h * 1.3;
        for (let k = 0; k < len; k++) {
          ph += (TAU * f * (1 + bend * (k / len))) / SR;
          out[k] += a * Math.sin(ph);
        }
      }
      for (let k = 0; k < len; k++) { const x = k / len; out[k] *= level * Math.sin(PI * x) ** 1.6; }
      place(out, t, pan, fx, 0.9, room);
      count++;
      t += dur * 0.92 + r() * 0.07;
      if (count % (4 + Math.floor(r() * 5)) === 0) t += 0.5 + r() * 1.3;
    }
  };
  // a whale a long way off
  const whale = (t0, dur, notes, gain, pan) => {
    const len = Math.round(dur * SR), out = new Float32Array(len);
    let ph = 0;
    for (let k = 0; k < len; k++) {
      const x = k / len, s = k / SR;
      const pos = x * (notes.length - 1), i = Math.min(notes.length - 2, Math.floor(pos));
      const u = smooth(0.25, 0.75, pos - i);
      const f = mtof(notes[i]) * Math.pow(mtof(notes[i + 1]) / mtof(notes[i]), u) * (1 + 0.006 * Math.sin(TAU * 4.2 * s) * smooth(0.2, 0.6, x));
      ph += (TAU * f) / SR;
      const env = Math.pow(Math.sin(PI * x), 1.5);
      out[k] = gain * env * (Math.sin(ph) + 0.42 * Math.sin(2 * ph) * (0.5 + 0.5 * x) + 0.16 * Math.sin(3 * ph) + 0.05 * Math.sin(4 * ph));
    }
    place(out, t0, pan, fx, 1.3, hall);
  };

  // ============================================================== the score
  const BAR = 2.5, BEAT = 0.625;
  const at = (bar, beat = 0) => bar * BAR + beat * BEAT;
  const CH = {
    D: { root: 38, pad: [57, 62, 66], arp: [62, 66, 69, 74] },
    Dadd9: { root: 38, pad: [57, 64, 66], arp: [62, 64, 69, 74] },
    Bm: { root: 47, pad: [59, 62, 66], arp: [62, 66, 71, 74] },
    G: { root: 43, pad: [55, 59, 62], arp: [62, 67, 71, 74] },
    Gmaj7: { root: 43, pad: [55, 59, 66], arp: [62, 66, 67, 71] },
    A: { root: 45, pad: [57, 61, 64], arp: [64, 69, 73, 76] },
    Asus: { root: 45, pad: [57, 62, 64], arp: [64, 69, 74, 76] },
    Fsm: { root: 42, pad: [57, 61, 66], arp: [61, 66, 69, 73] },
    DFs: { root: 42, pad: [57, 62, 66], arp: [62, 66, 69, 73] },
    Em: { root: 40, pad: [55, 59, 62], arp: [64, 67, 71, 74] },
  };
  // [chord, pad level, bass level, pulse level, pulse every n eighths]
  const bars = [
    ['D', 0.75, 0, 0, 1], ['Dadd9', 0.9, 0.35, 0, 1], ['Bm', 0.9, 0.55, 0.45, 1], ['Gmaj7', 0.9, 0.55, 0.5, 1],
    ['A', 0.9, 0.55, 0.55, 1], ['D', 1.0, 0.65, 0.6, 1], ['Fsm', 1.0, 0.65, 0.65, 1], ['G', 1.0, 0.65, 0.65, 1],
    ['A', 1.05, 0.7, 0.75, 1], ['Bm', 1.05, 0.7, 0.7, 1], ['G', 1.15, 0.55, 0.3, 2], ['DFs', 1.15, 0.5, 0.24, 2],
    ['Em', 1.15, 0.5, 0.24, 2], ['A', 1.1, 0.6, 0.45, 1], ['D', 1.0, 0.7, 0.65, 1], ['Bm', 1.0, 0.7, 0.65, 1],
    ['G', 1.0, 0.65, 0.5, 1], ['A', 1.05, 0.65, 0.45, 2], ['Bm', 1.05, 0.75, 0.75, 1], ['G', 1.15, 0.8, 0.85, 1],
    ['Asus', 1.25, 0.8, 0.9, 1], ['D', 1.35, 1.0, 0.4, 2], ['G', 1.15, 0.7, 0.3, 2], ['D', 1.1, 0.7, 0, 1],
  ];
  const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
  bars.forEach(([name, pl, bl, al, every], i) => {
    const c = CH[name], t0 = at(i), t1 = at(i + 1);
    if (i === 20) {
      pad(t0, at(i, 2), CH.Asus.pad, 0.021 * pl, 0.75, 0.9, 0.5);
      pad(at(i, 2), t1 - 0.05, [57, 61, 64, 69], 0.023 * pl, 0.85, 0.5, 0.45);
    } else if (i === 23) {
      pad(t0, 58.9, [50, 57, 62, 66, 69], 0.017 * pl, 0.6, 1.0, 1.0);
    } else {
      pad(i === 0 ? 0 : t0 - 0.15, t1 - 0.1, c.pad, 0.022 * pl, i >= 10 && i <= 12 ? 0.4 : 0.65, i === 0 ? 0.5 : i === 21 ? 0.06 : 0.9, 1.2);
    }
    if (bl > 0) {
      if (i === 20) for (let b = 0; b < 4; b++) bass(at(i, b), 0.5, c.root, 0.55 + 0.1 * b);
      else if (i === 23) bass(t0, 2.0, 38, 0.6);
      else { bass(t0, BAR * 0.7, c.root, bl); if (i >= 5 && i !== 21 && !(i >= 10 && i <= 12)) bass(at(i, 3), BEAT * 0.8, c.root, bl * 0.55); }
    }
    if (al > 0) {
      for (let e = 0; e < 8; e += every) {
        if (i === 21 && e < 4) continue;
        const note = c.arp[pattern[e] % c.arp.length];
        const accent = e % 4 === 0 ? 1 : e % 2 === 0 ? 0.8 : 0.62;
        const build = i === 20 ? 0.75 + e * 0.06 : 1;
        mallet(at(i, e * 0.5), note, al * accent * build, (pattern[e] - 1.5) * 0.28);
      }
    }
  });

  // the tune: [bar, beat, midi, velocity]
  const tune = [
    // the opening idea, quiet, before anyone has touched anything
    [0, 0.4, 69, 0.45], [0, 1.4, 74, 0.5], [0, 2.4, 78, 0.55],
    // statement
    [2, 0, 78, 0.7], [2, 1, 81, 0.7], [2, 2, 83, 0.78], [2, 3.5, 81, 0.55], [3, 0, 78, 0.68], [3, 1, 76, 0.6], [3, 2, 74, 0.68],
    [4, 0, 76, 0.65], [4, 1.5, 73, 0.5], [4, 2, 76, 0.6], [4, 3, 69, 0.5],
    // second time, answering higher
    [5, 0, 78, 0.72], [5, 1, 81, 0.72], [5, 2, 83, 0.8], [5, 3.5, 81, 0.55], [6, 0, 85, 0.66], [6, 1, 81, 0.6], [6, 2, 78, 0.68],
    [7, 0, 79, 0.62], [7, 1.5, 78, 0.5], [7, 2, 74, 0.62], [7, 3, 71, 0.5],
    [8, 0, 73, 0.65], [8, 1, 76, 0.68], [8, 2, 81, 0.75], [9, 0, 78, 0.65], [9, 2, 74, 0.55],
    // under the sea: the same shape, twice as slow, an octave down
    [10, 1, 66, 0.55], [10, 3, 69, 0.55], [11, 1, 71, 0.6], [11, 3.5, 69, 0.45], [12, 1, 66, 0.52], [12, 3, 64, 0.48], [13, 0, 64, 0.45], [13, 2, 69, 0.52], [13, 3, 73, 0.56],
    // ashore
    [14, 0, 78, 0.72], [14, 1, 81, 0.72], [14, 2, 83, 0.78], [14, 3.5, 81, 0.55], [15, 0, 78, 0.66], [15, 1, 76, 0.6], [15, 2, 74, 0.66],
    [16, 0, 71, 0.55], [16, 2, 74, 0.5], [17, 0, 73, 0.46], [17, 2.9, 76, 0.4],
    // New York: climbing to the leading note
    [18, 0, 71, 0.65], [18, 1, 74, 0.7], [18, 2, 78, 0.76], [19, 0, 74, 0.68], [19, 1, 79, 0.74], [19, 2, 83, 0.82], [19, 3.5, 81, 0.6],
    [20, 0, 76, 0.72], [20, 1, 81, 0.76], [20, 2, 74, 0.72], [20, 3, 73, 0.8],
    // home
    [21, 0, 74, 0.98], [21, 2, 78, 0.7], [21, 3, 81, 0.74], [22, 0, 83, 0.8], [22, 1.5, 81, 0.55], [22, 2, 78, 0.68], [23, 0, 76, 0.55], [23, 1, 74, 0.66],
  ];
  for (const [bar, beat, midi, vel] of tune) piano(at(bar, beat), midi, vel, (midi - 76) * 0.02);
  // the arrival: a rolled chord, a warm low D, a little light
  [[50, 0.5], [57, 0.55], [62, 0.6], [66, 0.6], [69, 0.55]].forEach(([m, v], i) => piano(ev.pixelRed + 0.012 * i, m, v, -0.4 + 0.2 * i, 0.4));
  bell(ev.pixelRed, 86, 0.55, -0.2); bell(ev.pixelRed + 0.09, 81, 0.45, 0.25);
  bass(ev.pixelRed, 2.2, 38, 0.9);
  thud(ev.pixelRed, 52, 36.7, 0.7, 0.07, 0, 0.1);
  // a soft rise into it
  layer(50.4, 52.6, { filters: [['bp', (t) => 500 + 1700 * smooth(50.4, 52.5, t), 0.8], ['lp', 3200, 0.7]], gain: (t) => 0.05 * smooth(50.4, 52.45, t) ** 2 * (1 - smooth(52.45, 52.58, t)), send: 0.7, sendBus: hall, seed: 501 });

  // ============================================================== the world
  // 0-5 s: a wet night, close on a thumb
  layer(0, 5.6, { filters: [['hp', 350, 0.6], ['lp', 2600, 0.6], ['lp', 5000, 0.6]], gain: (t) => 0.017 * win(t, 0, 5.6, 0.4, 1.6), send: 0.25, seed: 3 });
  const drips = (t0, t1, rate, seed, level) => {
    const r = rng(seed);
    for (let t = t0 + r() / rate; t < t1; t += (0.25 + 1.5 * r()) / rate) {
      const f = 750 + 3600 * r() * r() * r(), g = level * (0.25 + 0.75 * r()) * win(t, t0, t1, 0.6, 0.8);
      burst(t, { f, q: 7 + 5 * r(), attack: 0.0015, decay: 0.012 + 0.014 * r(), gain: g, pan: r() * 1.7 - 0.85, send: 0.6, seed: seed + Math.floor(t * 997) });
    }
  };
  drips(0.05, 5.2, 5.5, 11, 0.2);
  drips(0.05, 5.4, 34, 12, 0.035);
  // the touch: a soft tick and the glass giving the smallest knock
  burst(ev.tap, { type: 'lp', f: 1600, q: 0.7, attack: 0.004, decay: 0.008, gain: 0.15, send: 0.25, seed: 21 });
  thud(ev.tap, 210, 128, 0.045, 0.16);
  burst(ev.registered, { f: 1500, q: 2.5, attack: 0.002, decay: 0.012, gain: 0.07, send: 0.5, seed: 22 });
  // our own heart turns red at once
  bell(ev.localRed, 81, 0.5, -0.12, 0.6); bell(ev.localRed + 0.075, 86, 0.38, 0.14, 0.6);

  // 5-12 s: down through the glass into silicon: a glassy shimmer in key
  {
    const r = rng(41), notes = [74, 76, 78, 81, 83, 86];
    for (let t = 5.3; t < 12.1; t += 0.14 + r() * 0.22) {
      const g = 0.1 * win(t, 5.2, 12.4, 1.0, 1.2) * (0.35 + 0.65 * r());
      bell(t, notes[Math.floor(r() * notes.length)], g * 1.5, r() * 1.4 - 0.7, 1.2, fx, hall, 0.5);
    }
    layer(5.2, 12.6, { filters: [['bp', 2400, 0.7], ['lp', 3800, 0.7]], gain: (t) => 0.007 * win(t, 5.2, 12.6, 1.2, 0.8) * (0.7 + 0.3 * Math.sin(TAU * 0.4 * t)), send: 0.9, sendBus: hall, seed: 42 });
    // dives through material: soft passes of air
    for (const [t, f] of [[5.2, 700], [6.8, 520], [8.4, 420], [12.4, 600]]) {
      layer(t - 0.45, t + 0.45, { filters: [['bp', (s) => f * (1 + 1.4 * smooth(t - 0.45, t + 0.45, s)), 0.8]], gain: (s) => 0.085 * Math.exp(-(((s - t) / 0.17) ** 2)), send: 0.5, seed: 43 + Math.round(t) });
    }
    // ciphertext leaving the chip
    [[10.9, 78], [11.2, 81], [11.5, 85], [11.8, 86]].forEach(([t, m], i) => bell(t, m, 0.2, -0.5 + i * 0.33, 1.0, fx, hall, 0.4));
  }

  // 12.4-18.4 s: the radio hop, an airy wash that swells with each shell
  layer(12.5, 18.9, { filters: [['bp', (t) => 520 + 620 * smooth(13.5, 17.0, t) + 180 * Math.sin(TAU * 0.8 * t), 0.75], ['lp', 3000, 0.7]], gain: (t) => 0.075 * win(t, 12.5, 18.9, 1.4, 1.0) * (0.72 + 0.28 * Math.sin(TAU * 1.6 * t)), send: 0.6, sendBus: hall, seed: 51 });
  // the night city: rain, a tram a few streets away, people under awnings
  layer(12.6, 20.4, { filters: [['hp', 320, 0.6], ['lp', 2500, 0.6], ['lp', 5000, 0.6]], gain: (t) => 0.024 * win(t, 12.6, 20.4, 1.0, 0.9), send: 0.2, seed: 52 });
  drips(12.9, 19.9, 8, 53, 0.19);
  drips(12.8, 20.2, 55, 55, 0.034);
  layer(13.8, 18.6, { colour: 'brown', filters: [['lp', 190, 0.8], ['hp', 45, 0.7]], gain: (t) => 0.2 * Math.exp(-(((t - 16.2) / 1.35) ** 2)), pan: (t) => -0.8 + 1.5 * smooth(14.2, 18.2, t), send: 0.3, seed: 54 });
  for (const [t, p] of [[15.65, -0.35], [15.74, -0.33], [16.55, 0.0], [16.64, 0.02]]) thud(t, 115, 92, 0.04, 0.07, p, 0.4);
  bell(15.05, 69, 0.32, -0.6, 1.0, fx, room, 0.45); bell(15.42, 69, 0.26, -0.55, 1.0, fx, room, 0.45);
  voice(13.4, 18.2, 61, 0.012, -0.55, 50);
  voice(13.9, 18.6, 62, 0.01, 0.5, 57);
  voice(14.6, 17.8, 63, 0.008, 0.15, 54);

  // 18.4-20.3 s: into the duct, past the switches, out along the shore
  thud(18.4, 130, 80, 0.09, 0.1);
  layer(18.8, 19.55, { filters: [['lp', 700, 0.7], ['hp', 90, 0.7]], gain: (t) => 0.06 * win(t, 18.8, 19.55, 0.15, 0.2), send: 0.25, seed: 71 });
  layer(19.3, 20.6, { filters: [['lp', (t) => 320 + 1300 * Math.exp(-(((t - 19.95) / 0.28) ** 2)), 0.6], ['hp', 70, 0.7]], gain: (t) => 0.19 * Math.exp(-(((t - 19.92) / 0.4) ** 2)), send: 0.35, seed: 72, width: 1.0 });

  // inside the glass: a smooth tonal rush that follows the speed of the camera
  const rush = (t0, t1, level, seed, rise = 0.35) => {
    const env = (t) => level * win(t, t0, t1, rise, 0.3);
    const lift = (t) => 1 + 0.22 * smooth(t0, t1, t);
    layer(t0, t1, { filters: [['bp', (t) => 293.66 * lift(t), 3.2], ['lp', 1800, 0.7]], gain: (t) => env(t) * 0.17, send: 0.5, sendBus: hall, seed });
    layer(t0, t1, { filters: [['bp', (t) => 440 * lift(t), 3.6], ['lp', 2200, 0.7]], gain: (t) => env(t) * 0.15, send: 0.5, sendBus: hall, seed: seed + 1 });
    layer(t0, t1, { filters: [['bp', (t) => 880 * lift(t), 2.4], ['lp', 2600, 0.7]], gain: (t) => env(t) * 0.07, send: 0.5, sendBus: hall, seed: seed + 2 });
    layer(t0, t1, { filters: [['lp', (t) => 500 + 1100 * smooth(t0, t0 + (t1 - t0) * 0.6, t), 0.6], ['hp', 120, 0.7], ['lp', 2400, 0.7]], gain: (t) => env(t) * 0.05, send: 0.3, seed: seed + 3 });
  };
  rush(20.1, 23.5, 1.0, 81, 0.5);
  // out through the armour into the water
  thud(23.32, 150, 70, 0.12, 0.2);
  layer(23.3, 24.7, { colour: 'brown', filters: [['lp', 700, 0.7]], gain: (t) => 0.1 * win(t, 23.3, 24.7, 0.2, 0.6), send: 0.4, seed: 91 });
  layer(24.3, 25.5, { filters: [['lp', (t) => 1800 - 1500 * smooth(24.5, 25.3, t), 0.7], ['hp', 80, 0.7]], gain: (t) => 0.15 * Math.exp(-(((t - 24.7) / 0.28) ** 2)), send: 0.6, sendBus: hall, seed: 92 });
  // the deep: a calm hush and a long way off, a whale
  layer(24.5, 33.8, { colour: 'brown', filters: [['lp', (t) => 260 + 70 * Math.sin(TAU * 0.11 * t), 0.7], ['hp', 40, 0.7]], gain: (t) => 0.12 * win(t, 24.5, 33.8, 1.0, 0.8), send: 0.35, sendBus: hall, seed: 93, width: 1.0 });
  layer(24.8, 33.6, { filters: [['bp', 900, 0.6], ['lp', 2000, 0.7]], gain: (t) => 0.009 * win(t, 24.8, 33.6, 1.5, 1.0) * (0.6 + 0.4 * Math.sin(TAU * 0.23 * t)), send: 0.8, sendBus: hall, seed: 94, width: 1.0 });
  {
    const r = rng(95);
    for (let t = 25.2; t < 33.0; t += 0.5 + r() * 0.9) burst(t, { f: 420 + r() * 700, q: 12, attack: 0.004, decay: 0.03, gain: 0.05, pan: r() * 1.6 - 0.8, send: 1.2, sendBus: hall, seed: 96 + Math.floor(t * 100) });
  }
  whale(26.0, 2.6, [57, 62, 62, 59], 0.03, -0.5);
  whale(28.9, 2.9, [50, 54, 57, 52], 0.038, 0.4);
  whale(31.2, 2.2, [62, 64, 59, 57], 0.024, -0.15);
  // the amplifier, a warm swell as the light is lifted
  pad(28.0, 28.9, [69, 74, 78], 0.007, 0.35, 0.7, 1.0);
  // back into the fibre and ashore
  rush(33.35, 34.25, 0.8, 101, 0.2);
  layer(34.05, 35.6, { filters: [['lp', (t) => 380 + 1500 * Math.exp(-(((t - 34.45) / 0.3) ** 2)), 0.6], ['hp', 70, 0.7]], gain: (t) => 0.17 * Math.exp(-(((t - 34.5) / 0.42) ** 2)), send: 0.35, seed: 102, width: 1.0 });
  layer(34.4, 37.8, { filters: [['lp', 900, 0.6], ['hp', 180, 0.7]], gain: (t) => 0.036 * win(t, 34.4, 37.8, 0.8, 0.6) * (0.75 + 0.25 * Math.sin(TAU * 0.31 * t)), send: 0.2, seed: 103, width: 1.0 });
  // birds over the inlet
  for (const [t, m, p] of [[34.9, 81, -0.6], [35.02, 85, -0.58], [35.9, 83, 0.55], [36.02, 86, 0.57], [36.1, 88, 0.58]]) bell(t, m, 0.07, p, 0.5, fx, room, 0.12);

  // the data hall: fans, soft and low
  thud(37.6, 120, 76, 0.09, 0.09);
  layer(37.4, 41.35, { filters: [['lp', 520, 0.6], ['hp', 70, 0.7]], gain: (t) => 0.13 * win(t, 37.4, 41.35, 0.5, 0.4) * (0.9 + 0.1 * Math.sin(TAU * 0.9 * t)), send: 0.3, seed: 111, width: 1.0 });
  layer(37.6, 41.2, { filters: [['bp', 1150, 0.7], ['lp', 2200, 0.7]], gain: (t) => 0.016 * win(t, 37.6, 41.2, 0.6, 0.4), send: 0.3, seed: 112 });
  // the request is handled: three quick quiet taps as it passes the balancer, the service, the store
  [[38.3, 1100], [40.5, 950], [40.95, 820]].forEach(([t, f], i) => burst(t, { f, q: 3, attack: 0.002, decay: 0.018, gain: 0.11, pan: -0.2 + 0.2 * i, send: 0.5, seed: 113 + i }));
  // flash: electrons going through one by one, then the write is durable
  layer(41.1, 44.4, { filters: [['lp', 300, 0.7], ['hp', 60, 0.7]], gain: (t) => 0.08 * win(t, 41.1, 44.4, 0.3, 0.5), send: 0.4, sendBus: hall, seed: 121 });
  ev.electrons.forEach((t, i) => burst(t + 0.07, { f: 1250 + (i % 3) * 180, q: 4, attack: 0.001, decay: 0.007, gain: 0.075, pan: (i % 2 ? 0.3 : -0.3), send: 0.6, seed: 130 + i }));
  bell(ev.nandDone, 86, 0.7, -0.1, 0.5, music, room); bell(ev.nandDone + 0.07, 90, 0.45, 0.18, 0.5, music, room); bell(ev.nandDone + 0.15, 81, 0.3, 0.0, 0.45, music, room, 0.5);

  // the run north, and Manhattan in the afternoon
  rush(44.1, 45.45, 0.85, 141, 0.25);
  layer(45.2, 50.3, { colour: 'brown', filters: [['lp', 420, 0.7], ['hp', 55, 0.7]], gain: (t) => 0.12 * win(t, 45.2, 50.3, 0.4, 0.7), send: 0.25, seed: 151, width: 1.0 });
  layer(45.35, 50.0, { filters: [['bp', 780, 0.5], ['lp', 2100, 0.7]], gain: (t) => 0.022 * win(t, 45.35, 50.0, 0.5, 0.6), send: 0.3, seed: 152, width: 1.0 });
  for (const [t, a, b, s] of [[45.7, -0.9, 0.6, 153], [46.9, 0.9, -0.5, 154], [48.1, -0.6, 0.8, 155]]) {
    layer(t - 0.9, t + 0.9, { filters: [['bp', (x) => 620 - 260 * smooth(t - 0.3, t + 0.3, x), 0.9]], gain: (x) => 0.055 * Math.exp(-(((x - t) / 0.36) ** 2)), pan: (x) => a + (b - a) * smooth(t - 0.7, t + 0.7, x), send: 0.35, seed: s });
  }
  voice(45.5, 48.4, 161, 0.01, 0.45, 52);
  voice(45.9, 48.9, 162, 0.008, -0.4, 59);
  for (let i = 0; i < 7; i++) burst(46.05 + i * 0.085 + (i > 3 ? 0.04 : 0), { colour: 'pink', f: 900, q: 0.9, attack: 0.012, decay: 0.022, gain: 0.07 * (1 - i * 0.09), pan: 0.5 - i * 0.12, send: 0.3, seed: 170 + i });
  // the beam crosses to the window
  layer(48.7, 49.85, { filters: [['bp', (t) => 600 + 900 * smooth(48.9, 49.6, t), 0.8], ['lp', 3000, 0.7]], gain: (t) => 0.085 * win(t, 48.7, 49.85, 0.35, 0.3), send: 0.6, sendBus: hall, seed: 181 });

  // indoors: the street goes muffled; a quiet warm room
  layer(49.6, 55.4, { colour: 'brown', filters: [['lp', 230, 0.7], ['hp', 45, 0.7]], gain: (t) => 0.06 * win(t, 49.6, 55.4, 0.4, 0.5), send: 0.2, seed: 191, width: 1.0 });
  // the notification: two gentle notes
  const chime = ev.pixelRed + BEAT;
  bell(chime, 81, 0.92, -0.08, 0.55, fx, room); bell(chime + 0.17, 86, 0.8, 0.12, 0.55, fx, room);
  // a hand lifts the phone
  layer(53.65, 54.9, { filters: [['bp', 900, 0.9], ['lp', 2600, 0.7]], gain: (t) => 0.038 * (Math.exp(-(((t - 53.98) / 0.13) ** 2)) + 0.7 * Math.exp(-(((t - 54.42) / 0.17) ** 2))), send: 0.25, seed: 192 });
  thud(54.17, 190, 130, 0.035, 0.05, 0.1);
  // out of the window and up: the street falls away into wind, then quiet
  layer(54.7, 58.4, { filters: [['bp', (t) => 320 + 640 * smooth(55.1, 57.0, t), 0.7], ['lp', 2600, 0.7]], gain: (t) => 0.1 * smooth(54.8, 55.8, t) * (1 - smooth(56.6, 58.4, t)), send: 0.6, sendBus: hall, seed: 201, width: 1.0 });
  layer(55.0, 56.9, { colour: 'brown', filters: [['lp', 380, 0.7]], gain: (t) => 0.05 * win(t, 55.0, 56.9, 0.3, 1.2), send: 0.3, seed: 202 });
  // the route drawn across the ocean
  [[58.1, 74], [58.35, 78], [58.6, 81], [58.95, 86]].forEach(([t, m], i) => bell(t, m, 0.3 + 0.04 * i, -0.6 + i * 0.4, 1.0));

  // ============================================================== reverberation
  const reverb = (input, out, { rt60, size, damp, pre, wet }) => {
    const lens = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map((l) => Math.round(l * size));
    const lines = lens.map((l) => new Float32Array(l)), pos = new Array(8).fill(0), lp = new Array(8).fill(0);
    const g = lens.map((l) => Math.pow(10, (-3 * l) / (SR * rt60)));
    const kd = 1 - Math.exp((-TAU * damp) / SR);
    const preN = Math.round(pre * SR);
    const ap = [225, 341, 441, 556].map((l) => ({ b: [new Float32Array(l), new Float32Array(l + 23)], p: [0, 0] }));
    const v = new Array(8);
    for (let i = 0; i < N; i++) {
      let l = i >= preN ? input[0][i - preN] : 0, r = i >= preN ? input[1][i - preN] : 0;
      // diffusion
      for (let a = 0; a < 4; a++) {
        const A = ap[a];
        const bl = A.b[0], br = A.b[1];
        const dl = bl[A.p[0]], dr = br[A.p[1]];
        const yl = dl - 0.5 * l, yr = dr - 0.5 * r;
        bl[A.p[0]] = l + 0.5 * yl; br[A.p[1]] = r + 0.5 * yr;
        A.p[0] = (A.p[0] + 1) % bl.length; A.p[1] = (A.p[1] + 1) % br.length;
        l = yl; r = yr;
      }
      let sum = 0;
      for (let k = 0; k < 8; k++) {
        const d = lines[k][pos[k]];
        lp[k] += kd * (d - lp[k]);
        v[k] = lp[k] * g[k];
        sum += v[k];
      }
      sum *= 0.25;
      for (let k = 0; k < 8; k++) {
        lines[k][pos[k]] = v[k] - sum + (k & 1 ? r : l) * 0.5;
        pos[k] = pos[k] + 1 === lens[k] ? 0 : pos[k] + 1;
      }
      out[0][i] += (v[0] + v[2] - v[4] + v[6]) * wet + (v[1] - v[3]) * wet * 0.3;
      out[1][i] += (v[1] + v[3] - v[5] + v[7]) * wet + (v[0] - v[2]) * wet * 0.3;
    }
  };
  const out = bus();
  for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) out[c][i] = music[c][i] + fx[c][i];
  reverb(room, out, { rt60: 1.5, size: 1.0, damp: 9000, pre: 0.014, wet: 0.42 });
  reverb(hall, out, { rt60: 3.2, size: 1.9, damp: 6500, pre: 0.028, wet: 0.36 });

  // ============================================================== mastering
  // remove rumble and DC, ease the very top, give the air a little lift
  for (let c = 0; c < 2; c++) {
    // a fourth-order low-pass: the top stays quiet, with very little left above 13 kHz
    const hp = biquad(), lp = biquad(), lp2 = biquad();
    hp.set('hp', 31, 0.707); lp.set('lp', 13000, 0.541); lp2.set('lp', 13000, 1.307);
    // two broad, gentle shelves open up the top toward a pink-like balance
    const shelf = (f0, dB) => {
      const A = Math.pow(10, dB / 40), w = (TAU * f0) / SR, cs = Math.cos(w), al = (Math.sin(w) / 2) * Math.SQRT2, sq = 2 * Math.sqrt(A) * al;
      const a0 = A + 1 - (A - 1) * cs + sq;
      const b0 = (A * (A + 1 + (A - 1) * cs + sq)) / a0, b1 = (-2 * A * (A - 1 + (A + 1) * cs)) / a0, b2 = (A * (A + 1 + (A - 1) * cs - sq)) / a0;
      const a1 = (2 * (A - 1 - (A + 1) * cs)) / a0, a2 = (A + 1 - (A - 1) * cs - sq) / a0;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      return (x) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
    };
    const s1 = shelf(1750, 11.0), s2 = shelf(5200, 6.5);
    // very broad (not resonant) bells: a touch less boxiness, a touch more presence
    const bellEq = (f0, q, dB) => {
      const A = Math.pow(10, dB / 40), w = (TAU * f0) / SR, al = Math.sin(w) / (2 * q), cs = Math.cos(w), a0 = 1 + al / A;
      const b0 = (1 + al * A) / a0, b1 = (-2 * cs) / a0, b2 = (1 - al * A) / a0, a1 = b1, a2 = (1 - al / A) / a0;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      return (x) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
    };
    const b1k = bellEq(780, 0.6, -3.5), b3k = bellEq(2700, 0.55, 5.0), warm = bellEq(165, 0.55, 2.5);
    for (let i = 0; i < N; i++) out[c][i] = lp2.run(lp.run(s2(s1(b3k(b1k(warm(hp.run(out[c][i]))))))));
  }
  // gentle level riding so that no passage jumps out or falls away
  const ride = (target, strength, floor) => {
    const hop = 2400, frames = Math.ceil(N / hop), rms = new Float64Array(frames);
    for (let f = 0; f < frames; f++) {
      let s = 0, n = 0;
      for (let i = f * hop; i < Math.min(N, (f + 1) * hop); i++) { s += out[0][i] ** 2 + out[1][i] ** 2; n += 2; }
      rms[f] = s / Math.max(1, n);
    }
    const gain = new Float64Array(frames);
    for (let f = 0; f < frames; f++) {
      let s = 0, w = 0;
      for (let k = -30; k <= 30; k++) {
        const j = clamp(f + k, 0, frames - 1), q = Math.exp(-((k / 16) ** 2));
        s += rms[j] * q; w += q;
      }
      const level = Math.sqrt(s / w);
      gain[f] = Math.pow(target / Math.max(level, floor), strength);
    }
    for (let i = 0; i < N; i++) {
      const x = i / hop - 0.5, a = clamp(Math.floor(x), 0, frames - 1), b = Math.min(frames - 1, a + 1), u = clamp(x - a, 0, 1);
      const g = gain[a] + (gain[b] - gain[a]) * u;
      out[0][i] *= g; out[1][i] *= g;
    }
  };
  {
    let s = 0;
    for (let i = 0; i < N; i++) s += out[0][i] ** 2 + out[1][i] ** 2;
    const mean = Math.sqrt(s / (2 * N));
    ride(mean, 0.38, mean * 0.25);
  }
  // loudness after ITU-R BS.1770
  const loudness = () => {
    const blocks = [];
    const kw = [0, 1].map((c) => {
      const y = new Float32Array(N);
      let x1 = 0, x2 = 0, a1 = 0, a2 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < N; i++) {
        const x = out[c][i];
        const s = 1.53512485958697 * x - 2.69169618940638 * x1 + 1.19839281085285 * x2 + 1.69065929318241 * a1 - 0.73248077421585 * a2;
        x2 = x1; x1 = x;
        const h = s - 2 * a1 + a2 + 1.99004745483398 * b1 - 0.99007225036621 * b2;
        a2 = a1; a1 = s; b2 = b1; b1 = h;
        y[i] = h;
      }
      return y;
    });
    for (let i0 = 0; i0 + 19200 <= N; i0 += 4800) {
      let z = 0;
      for (let c = 0; c < 2; c++) { let s = 0; for (let i = i0; i < i0 + 19200; i++) s += kw[c][i] ** 2; z += s / 19200; }
      blocks.push(z);
    }
    const L = (z) => -0.691 + 10 * Math.log10(z + 1e-20);
    const abs = blocks.filter((z) => L(z) > -70);
    const rel = L(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
    const g = abs.filter((z) => L(z) > rel);
    return L(g.reduce((a, b) => a + b, 0) / g.length);
  };
  const fades = () => {
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      const f = smooth(0, 0.03, t) * (1 - smooth(58.6, 59.97, t));
      out[0][i] *= f; out[1][i] *= f;
    }
  };
  fades();
  // look-ahead peak limiter
  const limit = (ceil) => {
    const ahead = 288;
    const need = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      // include a half-sample estimate so inter-sample peaks stay under the ceiling
      let p = 0;
      for (let c = 0; c < 2; c++) {
        const a = out[c][i];
        const m = i > 0 && i + 2 < N ? (9 * (a + out[c][i + 1]) - out[c][i - 1] - out[c][i + 2]) / 16 : a;
        p = Math.max(p, Math.abs(a), Math.abs(m));
      }
      need[i] = p > ceil ? ceil / p : 1;
    }
    // minimum over the look-ahead window, then smooth
    const mins = new Float32Array(N), dq = new Int32Array(N);
    let head = 0, tail = 0;
    for (let i = N - 1; i >= 0; i--) {
      while (tail > head && need[dq[tail - 1]] >= need[i]) tail--;
      dq[tail++] = i;
      while (dq[head] > i + ahead) head++;
      mins[i] = need[dq[head]];
    }
    let g = 1;
    const rel = 1 - Math.exp(-1 / (0.09 * SR));
    const hist = new Float32Array(ahead);
    let acc = ahead;
    hist.fill(1);
    for (let i = 0; i < N; i++) {
      g = mins[i] < g ? mins[i] : g + (1 - g) * rel;
      if (g > mins[i]) g = Math.min(g, 1);
      // moving average removes the corners of the gain curve
      acc += g - hist[i % ahead];
      hist[i % ahead] = g;
      const s = Math.min(acc / ahead, need[i]);
      out[0][i] *= s; out[1][i] *= s;
    }
  };
  const scale = (db) => { const g = Math.pow(10, db / 20); for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) out[c][i] *= g; };
  let measured = loudness();
  scale(-14 - measured);
  limit(0.82);
  for (let pass = 0; pass < 2; pass++) {
    measured = loudness();
    if (Math.abs(measured + 14) < 0.15) break;
    scale(-14 - measured);
    limit(0.82);
  }
  return { sampleRate: SR, left: out[0], right: out[1], lufs: loudness() };
}

const audioEvents = () => ({
  tap: T.tap, registered: T.registered, localRed: T.localRed, pixelRed: T.pixelRed, nandDone: T.nandDone,
  electrons: Array.from({ length: NAND.ELECTRONS }, (_, k) => NAND.start(k)),
});

let audioPromise = null;
// off the main thread, so the page stays alive while it works
function renderAudio() {
  if (audioPromise) return audioPromise;
  audioPromise = new Promise((resolve, reject) => {
    const src = `${synthSoundtrack.toString()}\nonmessage = (e) => { const a = synthSoundtrack(e.data); postMessage(a, [a.left.buffer, a.right.buffer]); };`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const w = new Worker(url);
    w.onmessage = (e) => { w.terminate(); URL.revokeObjectURL(url); resolve(e.data); };
    w.onerror = (e) => { w.terminate(); reject(new Error(e.message)); };
    w.postMessage(audioEvents());
  });
  return audioPromise;
}

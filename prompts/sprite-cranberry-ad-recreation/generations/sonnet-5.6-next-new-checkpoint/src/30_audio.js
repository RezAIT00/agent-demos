// ===================== soundtrack: everything synthesised, rendered offline, same result every run =====================
// An original holiday swing waltz at ~207 bpm: bar lines at 0.35 + 0.87k s so hits land with the picture.
const BEAT = 0.29, BAR = 0.87;
const barAt = (k, beat = 0) => 0.35 + k * BAR + beat * BEAT;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// per bar: [bass walk (3 notes), chord voicing]
const SONG = [
  [[46, 50, 53], [62, 65, 69]], [[43, 46, 50], [58, 62, 65]], [[48, 51, 55], [58, 63, 67]], [[41, 45, 48], [57, 63, 67]],
  [[50, 53, 57], [60, 65, 69]], [[43, 47, 50], [59, 65, 69]], [[48, 51, 54], [58, 63, 67]], [[41, 43, 45], [57, 62, 63]],
  [[46, 50, 53], [62, 65, 67]], [[43, 46, 49], [58, 62, 65]], [[48, 51, 55], [58, 63, 67]], [[41, 45, 49], [57, 63, 67]],
  [[50, 53, 56], [60, 65, 69]], [[43, 47, 49], [59, 65, 68]], [[48, 51, 53], [58, 63, 67]], [[41, 48, 45], [57, 63, 67]],
  [[51, 55, 58], [62, 67, 70]], [[52, 55, 58], [61, 64, 67]], [[53, 51, 48], [58, 63, 65]], [[46, 50, 53], [62, 65, 69]],
  [[43, 46, 50], [58, 62, 65]], [[48, 51, 55], [58, 63, 67]], [[41, 43, 45], [57, 63, 67]], [[46, 50, 53], [62, 67, 70]],
  [[43, 47, 51], [59, 65, 70]], [[48, 46, 44], [58, 63, 67]], [[41, 45, 48], [57, 63, 67]], [[50, 53, 57], [60, 65, 69]],
  [[43, 47, 50], [59, 65, 69]], [[48, 51, 41], [58, 63, 65]], [[41, 43, 45], [58, 63, 67]], [[46, 41, 34], [62, 67, 72]],
];
// muted trumpet melody: [bar, beat, beats, midi]
const TUNE = [
  [8, 0, 0.6, 70], [8, 0.67, 0.3, 72], [8, 1, 1.4, 74], [8, 2.67, 0.3, 72], [9, 0, 1.5, 70], [9, 2, 0.6, 67], [9, 2.67, 0.3, 69],
  [10, 0, 0.6, 70], [10, 0.67, 0.3, 72], [10, 1, 1.4, 75], [10, 2.67, 0.3, 74], [11, 0, 1.8, 72], [11, 2, 0.9, 69],
  [12, 0, 0.6, 77], [12, 0.67, 0.3, 76], [12, 1, 0.6, 74], [12, 1.67, 0.3, 72], [12, 2, 0.9, 74],
  [13, 0, 1.5, 71], [13, 1.67, 0.3, 74], [13, 2, 0.9, 77], [14, 0, 0.9, 79], [14, 1, 0.6, 77], [14, 1.67, 0.3, 75], [14, 2, 0.9, 74],
  [15, 0, 2.4, 72], [16, 0, 0.6, 75], [16, 0.67, 0.3, 77], [16, 1, 1.9, 79], [17, 0, 0.6, 79], [17, 0.67, 0.3, 77], [17, 1, 0.6, 76], [17, 1.67, 0.3, 74], [17, 2, 0.9, 73],
];
// full-band shout chorus
const SHOUT = [
  [22, 0, 0.6, 77], [22, 0.67, 0.3, 77], [22, 1, 0.9, 81], [22, 2, 0.9, 79], [23, 0, 1.8, 82], [23, 2, 0.6, 79], [23, 2.67, 0.3, 77],
  [24, 0, 0.6, 79], [24, 0.67, 0.3, 81], [24, 1, 0.9, 83], [24, 2, 0.9, 81], [25, 0, 1.6, 79],
  [26, 0, 0.6, 81], [26, 0.67, 0.3, 79], [26, 1, 0.6, 77], [26, 1.67, 0.3, 75], [26, 2, 0.9, 77], [27, 0, 1.8, 81], [27, 2, 0.9, 77],
  [28, 0, 0.6, 79], [28, 0.67, 0.3, 77], [28, 1, 0.9, 83], [28, 2, 0.9, 79], [29, 0, 1.2, 82], [29, 1.5, 1.3, 84],
  [30, 0, 0.45, 81], [30, 0.67, 0.3, 81], [30, 1, 0.45, 81], [30, 1.67, 0.3, 81], [30, 2, 0.9, 84],
];

function buildSoundtrack(ctx) {
  const SR = ctx.sampleRate;
  const rand = rng(9021);
  const white = ctx.createBuffer(1, SR * 3, SR);
  {
    const d = white.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1;
  }

  // ---------- mix bus ----------
  const out = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 10;
  comp.ratio.value = 3;
  comp.attack.value = 0.006;
  comp.release.value = 0.18;
  const trim = ctx.createGain();
  trim.gain.value = 0.88;
  out.connect(comp);
  comp.connect(trim);
  trim.connect(ctx.destination);
  // hard stop before the end: the last 0.7 s is silent
  out.gain.setValueAtTime(0.9, 0);
  out.gain.setValueAtTime(0.9, 28.8);
  out.gain.linearRampToValueAtTime(0.0, 29.28);
  trim.gain.setValueAtTime(0.88, 0);
  trim.gain.setValueAtTime(0.88, 29.2);
  trim.gain.linearRampToValueAtTime(0.0, 29.32);

  const verb = ctx.createConvolver();
  {
    const n = Math.floor(SR * 1.5);
    const ir = ctx.createBuffer(2, n, SR);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (rand() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < SR * 0.012 ? i / (SR * 0.012) : 1);
    }
    verb.buffer = ir;
  }
  const verbOut = ctx.createGain();
  verbOut.gain.value = 0.3;
  verb.connect(verbOut);
  verbOut.connect(out);

  const music = ctx.createGain();
  music.connect(out);
  const sfx = ctx.createGain();
  sfx.connect(out);
  sfx.gain.setValueAtTime(1, 0);
  sfx.gain.setValueAtTime(1, 6.5);
  sfx.gain.linearRampToValueAtTime(0.68, 7.2);
  {
    const s = ctx.createGain();
    s.gain.value = 0.25;
    sfx.connect(s);
    s.connect(verb);
  }
  const mbus = (gain, send, pan = 0) => {
    const g = ctx.createGain();
    g.gain.value = gain;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    p.connect(music);
    if (send) {
      const s = ctx.createGain();
      s.gain.value = send;
      p.connect(s);
      s.connect(verb);
    }
    return g;
  };
  const B = {
    bass: mbus(0.34, 0.06), drums: mbus(0.5, 0.18, 0.1), bells: mbus(0.3, 0.35, -0.35), piano: mbus(0.2, 0.2, -0.25),
    brass: mbus(0.2, 0.34, 0.22), lead: mbus(0.2, 0.34, -0.08), cel: mbus(0.24, 0.55, 0.3), strings: mbus(0.15, 0.6),
  };
  // musical dynamics over the whole spot: quiet intro, full from the buffet on
  music.gain.setValueAtTime(0.46, 0);
  for (const [t, v] of [[3.9, 0.46], [5.2, 0.52], [7.2, 0.4], [8.6, 0.52], [9.0, 0.7], [16.0, 0.66], [16.86, 0.8], [17.6, 0.72], [17.72, 0.52], [18.55, 0.76], [19.45, 0.72], [22.4, 0.54], [22.96, 0.68], [27.3, 0.72], [28.0, 0.78]]) {
    music.gain.linearRampToValueAtTime(v, t);
  }

  // ---------- building blocks ----------
  const gainEnv = (dest, t, attack, peak, decay, { hold = 0 } = {}) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, 0);
    g.gain.setValueAtTime(0, Math.max(0, t));
    g.gain.linearRampToValueAtTime(peak, t + attack);
    if (hold) g.gain.setValueAtTime(peak, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + decay);
    g.gain.setValueAtTime(0, t + attack + hold + decay + 0.001);
    g.connect(dest);
    return g;
  };
  const osc = (type, f, t0, t1, dest, detune = 0) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, Math.max(0, t0));
    o.detune.value = detune;
    o.connect(dest);
    o.start(Math.max(0, t0));
    o.stop(Math.min(30, t1));
    return o;
  };
  const filt = (type, f, q, dest) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    b.connect(dest);
    return b;
  };
  const noiseSrc = (t0, dur, dest) => {
    const s = ctx.createBufferSource();
    s.buffer = white;
    s.loop = true;
    s.connect(dest);
    s.start(Math.max(0, t0), rand() * 2.5);
    s.stop(Math.min(30, t0 + dur));
    return s;
  };
  // filtered noise burst
  const burst = (dest, t, { type = 'bandpass', f = 2000, q = 1, a = 0.002, peak = 0.5, d = 0.1, hold = 0 } = {}) => {
    const g = gainEnv(dest, t, a, peak, d, { hold });
    noiseSrc(t, a + hold + d + 0.02, filt(type, f, q, g));
  };
  // single decaying tone with optional pitch glide
  const ping = (dest, t, f, { type = 'sine', peak = 0.3, a = 0.002, d = 0.3, to, glide = 0.1 } = {}) => {
    const g = gainEnv(dest, t, a, peak, d);
    const o = osc(type, f, t, t + a + d + 0.02, g);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + glide);
    return o;
  };
  const panned = (pan, dest = sfx) => {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(dest);
    return p;
  };

  // ---------- instruments ----------
  const bassNote = (t, m, dur, v = 1) => {
    const lp = filt('lowpass', 620, 0.8, B.bass);
    const g = gainEnv(lp, t, 0.012, 0.9 * v, dur * 1.25);
    const f = hz(m);
    const o1 = osc('sine', f * 1.035, t, t + dur * 1.3, g);
    o1.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    const g2 = ctx.createGain();
    g2.gain.value = 0.42;
    g2.connect(g);
    osc('triangle', f * 2, t, t + dur * 1.3, g2);
    burst(B.bass, t, { type: 'lowpass', f: 900, peak: 0.1 * v, d: 0.03 });
  };
  const ride = (t, v) => {
    burst(B.drums, t, { type: 'highpass', f: 7200, q: 0.5, peak: 0.12 * v, d: 0.26 });
    for (const f of [3120, 4410, 5870]) ping(B.drums, t, f * (1 + (rand() - 0.5) * 0.004), { peak: 0.012 * v, d: 0.3 });
  };
  const brush = (t, dur, v) => burst(B.drums, t, { f: 2900, q: 0.6, a: dur * 0.45, peak: 0.2 * v, d: dur * 0.55 });
  const hat = (t, v) => burst(B.drums, t, { type: 'highpass', f: 8500, peak: 0.2 * v, d: 0.045 });
  const kick = (t, v) => ping(B.drums, t, 105, { to: 46, peak: 0.55 * v, d: 0.2 });
  const snare = (t, v) => {
    burst(B.drums, t, { f: 2100, q: 0.7, peak: 0.34 * v, d: 0.09 });
    ping(B.drums, t, 196, { type: 'triangle', peak: 0.14 * v, d: 0.07 });
  };
  const cymbal = (t, v, d = 1.4) => {
    burst(B.drums, t, { type: 'highpass', f: 4200, q: 0.4, peak: 0.34 * v, d });
    burst(B.drums, t, { f: 6800, q: 1.4, peak: 0.2 * v, d: d * 0.7 });
  };
  const sleigh = (t, v) => {
    for (let k = 0; k < 3; k++) {
      const at0 = t + k * 0.011 + rand() * 0.008;
      for (const f of [2637, 3322, 3951, 4699, 5920]) ping(B.bells, at0, f * (1 + (rand() - 0.5) * 0.02), { peak: 0.04 * v * (1 - k * 0.25), d: 0.07 + rand() * 0.04 });
      burst(B.bells, at0, { type: 'highpass', f: 7600, peak: 0.07 * v, d: 0.04 });
    }
  };
  const piano = (t, notes, dur, v = 1) => {
    for (const m of notes) {
      [1, 2, 3, 4.01].forEach((h, i) => ping(B.piano, t + rand() * 0.006, hz(m) * h, { peak: [0.34, 0.15, 0.07, 0.035][i] * v, d: dur / (1 + i * 0.5), a: 0.004 }));
    }
  };
  const horn = (dest, t, m, dur, v = 1, { bright = 3000, scoop = 0.985, vib = true } = {}) => {
    const len = Math.max(0.1, dur);
    const lp = filt('lowpass', 600, 1.1, dest);
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.linearRampToValueAtTime(bright, t + 0.035);
    lp.frequency.linearRampToValueAtTime(bright * 0.62, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, 0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.4 * v, t + 0.022);
    g.gain.linearRampToValueAtTime(0.28 * v, t + 0.09);
    g.gain.setValueAtTime(0.28 * v, t + len);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.09);
    g.gain.setValueAtTime(0, t + len + 0.1);
    g.connect(lp);
    const f = hz(m);
    const end = t + len + 0.12;
    for (const dt of [-7, 6]) {
      const o = osc('sawtooth', f * scoop, t, end, g, dt);
      o.frequency.linearRampToValueAtTime(f, t + 0.045);
      if (vib && dur > 0.35) {
        const depth = ctx.createGain();
        depth.gain.setValueAtTime(0, t);
        depth.gain.linearRampToValueAtTime(f * 0.007, t + 0.35);
        depth.connect(o.frequency);
        osc('sine', 5.6, t, end, depth);
      }
    }
  };
  const stab = (t, notes, v = 1, dur = 0.16, opts = {}) => {
    notes.forEach((m, i) => horn(B.brass, t + i * 0.002, m, dur, v * 0.8, opts));
    horn(B.brass, t, notes[0] - 12, dur, v * 0.7, opts);
  };
  const strings = (t, notes, dur, v = 1) => {
    const lp = filt('lowpass', 1900, 0.5, B.strings);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, 0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16 * v, t + Math.min(0.4, dur * 0.5));
    g.gain.setValueAtTime(0.16 * v, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.4);
    g.connect(lp);
    for (const m of notes) for (const d of [-9, 0, 8]) osc('sawtooth', hz(m), t, t + dur + 0.45, g, d);
  };
  const celesta = (t, m, v = 1, d = 0.9, dest = B.cel) => {
    ping(dest, t, hz(m), { peak: 0.3 * v, d });
    ping(dest, t, hz(m) * 3.99, { peak: 0.07 * v, d: d * 0.35 });
    if (hz(m) * 10.1 < 19000) ping(dest, t, hz(m) * 10.1, { peak: 0.018 * v, d: d * 0.15 });
  };
  const gliss = (t, from, steps, gap, v = 1) => {
    const scale = [0, 2, 4, 7, 9];
    for (let i = 0; i < steps; i++) celesta(t + i * gap, from + 12 * Math.floor(i / 5) + scale[i % 5], v * (0.6 + 0.4 * (i / steps)), 0.7);
  };

  // ---------- arrangement ----------
  // intro: strings, celesta and a soft pulse while the fire crackles
  for (let k = 0; k < 8; k++) {
    const [walk, chord] = SONG[k];
    strings(barAt(k), chord, BAR * 0.95, k < 4 ? 0.75 : 0.95);
    bassNote(barAt(k), walk[0], BEAT * 1.7, k < 2 ? 0.45 : 0.7);
    if (k >= 2) bassNote(barAt(k, 2), walk[2], BEAT * 0.8, 0.45);
    [chord[0] + 12, chord[2] + 12, chord[1] + 12].forEach((m, i) => celesta(barAt(k, i), m, i === 0 ? 0.6 : 0.4, 0.8));
    for (let b = 0; b < 3; b++) sleigh(barAt(k, b), (b === 0 ? 0.34 : 0.2) * (k < 3 ? 0.55 : 1));
    if (k >= 4) {
      brush(barAt(k, 1), BEAT * 0.8, 0.5);
      brush(barAt(k, 2), BEAT * 0.8, 0.6);
      piano(barAt(k, 1.67), chord, 0.5, 0.5);
    }
  }
  // swing proper: walking bass, brushes and ride, sleigh bells, piano comping
  for (let k = 8; k < 31; k++) {
    const [walk, chord] = SONG[k];
    const quiet = k === 20 || k === 21;
    for (let b = 0; b < 3; b++) {
      const t = barAt(k, b);
      bassNote(t, walk[b], BEAT * 0.95, quiet ? 0.65 : b === 0 ? 1 : 0.85);
      sleigh(t, quiet ? 0.2 : b === 0 ? 0.85 : 0.55);
      if (!quiet) {
        ride(t, b === 0 ? 0.9 : 1);
        if (b > 0) {
          ride(t + BEAT * 0.667, 0.55);
          hat(t, 0.55);
          brush(t, BEAT * 0.75, 0.6);
          sleigh(t + BEAT * 0.667, 0.22);
        }
      } else brush(t, BEAT * 0.9, 0.4);
    }
    if (!quiet) {
      kick(barAt(k), 0.7);
      piano(barAt(k, 0.667), chord, 0.26, 0.85);
      piano(barAt(k, 2), chord, 0.4, 1);
      if (k % 4 === 3) {
        snare(barAt(k, 2.33), 0.55);
        snare(barAt(k, 2.667), 0.8);
      }
    } else strings(barAt(k), chord, BAR * 0.95, 0.8);
  }
  for (const [k, b, len, m] of TUNE) {
    horn(B.lead, barAt(k, b), m, len * BEAT * 0.92, k < 10 ? 0.72 : 0.9, { bright: 2100 });
    if (k >= 12) celesta(barAt(k, b), m + 12, 0.18, 0.4);
  }
  for (const [k, b, len, m] of SHOUT) {
    const chord = SONG[k][1];
    horn(B.lead, barAt(k, b), m, len * BEAT * 0.92, 1.1, { bright: 3600 });
    // section harmony under the lead
    const below = chord.map((c) => c + 12 * Math.floor((m - 2 - c) / 12)).sort((p, q) => q - p);
    horn(B.brass, barAt(k, b), below[0], len * BEAT * 0.9, 0.6, { bright: 2600 });
    horn(B.brass, barAt(k, b), below[1], len * BEAT * 0.9, 0.5, { bright: 2200 });
    horn(B.brass, barAt(k, b), m - 24, len * BEAT * 0.9, 0.55, { bright: 1400 });
  }

  // brass punctuation on the cuts
  stab(4.083, [62, 65, 69], 0.35, 0.14, { bright: 1700 });
  stab(5.667, [63, 67, 70], 0.42, 0.14, { bright: 1900 });
  stab(7.167, [60, 65, 69], 0.75, 0.2);
  cymbal(7.167, 0.35, 0.8);
  for (const [t, ch, v] of [[9.833, [62, 65, 70], 0.9], [12.0, [63, 67, 70], 0.8], [14.333, [65, 69, 72], 0.9], [15.5, [63, 66, 69], 0.7]]) {
    stab(t, ch, v, 0.17);
    kick(t, 1);
    cymbal(t, 0.28 * v, 0.6);
  }
  // swell into the hero's entrance
  stab(16.01, [58, 63, 65], 0.5, 0.82, { bright: 2200, vib: false });
  stab(16.45, [60, 65, 70], 0.6, 0.4, { bright: 2800, vib: false });
  for (let i = 0; i < 18; i++) snare(16.05 + i * 0.046, 0.18 + (i / 18) * 0.75);
  gliss(16.35, 70, 11, 0.048, 0.55);
  stab(16.885, [65, 69, 74, 77], 1.25, 0.62, { bright: 4200 });
  cymbal(16.885, 0.9, 1.6);
  kick(16.885, 1.4);
  stab(19.49, [63, 69, 72], 0.95, 0.18);
  cymbal(19.49, 0.45, 1.0);
  stab(22.583, [65, 70, 74], 0.65, 0.16);
  stab(24.583, [65, 68, 71], 0.75, 0.16);
  stab(26.083, [63, 67, 70], 0.7, 0.16);
  for (let i = 0; i < 12; i++) snare(26.76 + i * 0.047, 0.2 + (i / 12) * 0.65);

  // the button on the logo
  const T = barAt(31);
  stab(T, [65, 70, 74, 79, 82], 1.35, 0.62, { bright: 4400 });
  bassNote(T, 34, 0.9, 1.3);
  piano(T, [58, 62, 67, 72], 1.2, 1.2);
  cymbal(T, 1.0, 1.7);
  kick(T, 1.5);
  strings(T, [58, 62, 67, 72], 0.9, 1.1);
  for (let i = 0; i < 12; i++) sleigh(T + i * 0.062, 0.9 * (1 - i / 14));
  gliss(27.62, 82, 9, 0.055, 0.7);
  celesta(barAt(32), 94, 0.8, 0.8);
  celesta(barAt(32, 0.667), 89, 0.6, 0.8);
  stab(barAt(32, 1.667), [70, 74, 77], 0.75, 0.2, { bright: 3200 });
  bassNote(barAt(32, 1.667), 46, 0.4, 1);
  kick(barAt(32, 1.667), 1);

  // the hero's line: a muted trombone that "talks", rising like a question
  {
    const notes = [53, 55, 58, 56, 60, 62];
    HERO_LINE.forEach(([t, d], i) => {
      const g = gainEnv(panned(0, music), t, 0.018, i === 2 || i === 5 ? 0.3 : 0.24, 0.05, { hold: Math.max(0.01, d - 0.03) });
      const wah = filt('bandpass', 400, 4.5, g);
      wah.frequency.setValueAtTime(330, t);
      wah.frequency.exponentialRampToValueAtTime(i % 2 ? 1150 : 1450, t + d * 0.45);
      wah.frequency.exponentialRampToValueAtTime(520, t + d + 0.04);
      const body = filt('lowpass', 520, 0.7, g);
      const f = hz(notes[i]);
      for (const [dt, dst] of [[-5, wah], [6, wah], [0, body]]) {
        const o = osc('sawtooth', f * 0.97, t, t + d + 0.1, dst, dt);
        o.frequency.linearRampToValueAtTime(f, t + 0.035);
        if (i === 5) o.frequency.linearRampToValueAtTime(f * 1.2, t + d);
      }
    });
  }

  // ---------- effects ----------
  // fire: soft roar plus random pops
  const fire = (t0, t1, v) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, 0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.13 * v, t0 + 0.12);
    g.gain.setValueAtTime(0.13 * v, t1 - 0.15);
    g.gain.linearRampToValueAtTime(0, t1);
    g.connect(sfx);
    noiseSrc(t0, t1 - t0, filt('lowpass', 320, 0.4, g));
    let t = t0 + 0.05;
    while (t < t1 - 0.05) {
      const big = rand() < 0.1;
      burst(panned((rand() - 0.5) * 0.7), t, { f: 1200 + rand() * 4200, q: 2.5, peak: (big ? 0.42 : 0.07 + rand() * 0.14) * v, d: big ? 0.022 : 0.004 + rand() * 0.008, a: 0.0006 });
      t += 0.018 + Math.pow(rand(), 2) * 0.13;
    }
  };
  fire(0.0, 4.08, 1.0);
  fire(4.08, 5.67, 0.55);
  fire(9.85, 12.0, 0.5);

  const whoosh = (t, d, f0, f1, v, pan0 = 0, pan1 = pan0) => {
    const p = panned(pan0);
    p.pan.setValueAtTime(pan0, t);
    p.pan.linearRampToValueAtTime(pan1, t + d);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, 0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + d * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.connect(p);
    const b = filt('bandpass', f0, 1.3, g);
    b.frequency.setValueAtTime(f0, t);
    b.frequency.exponentialRampToValueAtTime(f1, t + d);
    noiseSrc(t, d + 0.02, b);
  };

  // camera shutter
  ping(sfx, 4.62, 1900, { to: 4200, glide: 0.35, peak: 0.035, d: 0.18, a: 0.2 });
  burst(sfx, 5.0, { type: 'highpass', f: 2600, peak: 0.55, d: 0.016, a: 0.0006 });
  burst(sfx, 5.0, { f: 950, q: 3, peak: 0.45, d: 0.035 });
  burst(sfx, 5.075, { type: 'highpass', f: 2200, peak: 0.42, d: 0.022, a: 0.0006 });
  burst(sfx, 5.085, { f: 620, q: 3, peak: 0.3, d: 0.05 });
  whoosh(5.5, 0.45, 300, 3200, 0.28, -0.5, 0.6);
  whoosh(6.3, 0.4, 2600, 400, 0.22, 0.6, -0.4);

  // quadcopter: two beating rotor tones; points are [time, doppler ratio, level, pan]
  const quad = (pts) => {
    const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
    const p = panned(pts[0][3]);
    p.pan.setValueAtTime(pts[0][3], t0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, 0);
    g.gain.setValueAtTime(0, t0);
    g.connect(p);
    const bp = filt('bandpass', 1100, 0.75, g);
    const am = ctx.createGain();
    am.gain.value = 0.72;
    am.connect(bp);
    const lfo = ctx.createGain();
    lfo.gain.value = 0.28;
    lfo.connect(am.gain);
    osc('sine', 31, t0, t1 + 0.1, lfo);
    const oscs = [[196, 'sawtooth', 0.5], [209, 'sawtooth', 0.45], [401, 'square', 0.14], [833, 'triangle', 0.2]].map(([f, type, lv]) => {
      const og = ctx.createGain();
      og.gain.value = lv;
      og.connect(am);
      const o = osc(type, f * pts[0][1], t0, t1 + 0.1, og);
      return [o, f];
    });
    for (const [t, ratio, level, pan] of pts) {
      g.gain.linearRampToValueAtTime(level, t + 0.02);
      p.pan.linearRampToValueAtTime(pan, t + 0.02);
      for (const [o, f] of oscs) o.frequency.linearRampToValueAtTime(f * ratio, t + 0.02);
    }
    g.gain.linearRampToValueAtTime(0, t1 + 0.08);
    burst(p, t0, { type: 'highpass', f: 3000, a: 0.1, peak: 0.05, d: 0.2 });
  };
  quad([[10.06, 0.6, 0.02, -0.1], [10.3, 1.0, 0.16, -0.12], [10.55, 1.14, 0.2, -0.15], [10.9, 1.05, 0.16, -0.15], [11.28, 1.1, 0.18, -0.2], [11.5, 1.28, 0.3, -0.35], [11.75, 1.36, 0.46, -0.6], [11.86, 1.0, 0.36, -0.85], [11.97, 0.82, 0.1, -1]]);
  quad([[12.08, 1.2, 0.05, 0.9], [12.45, 1.15, 0.17, 0.55], [13.0, 1.05, 0.14, 0.35], [13.4, 1.18, 0.2, 0.15], [13.75, 1.26, 0.26, -0.1], [14.05, 0.95, 0.2, -0.4], [14.3, 0.9, 0.1, -0.7]]);
  quad([[14.34, 1.15, 0.2, 0.3], [14.65, 1.3, 0.24, 0.1], [14.95, 0.98, 0.18, -0.2], [15.3, 1.05, 0.1, -0.4], [15.48, 0.9, 0.03, -0.55]]);
  quad([[26.1, 1.1, 0.04, -0.5], [27.0, 1.08, 0.045, -0.45], [27.6, 1.12, 0.035, -0.4], [28.35, 1.0, 0.015, -0.4]]);
  quad([[28.5, 1.3, 0.04, -1], [28.7, 1.38, 0.26, -0.55], [28.86, 1.16, 0.42, 0.0], [29.0, 0.86, 0.26, 0.5], [29.16, 0.76, 0.05, 1]]);

  // kitchen disaster
  const metal = (t, v, f0 = 520, d = 0.45, pan = 0) => {
    const p = panned(pan);
    for (const r of [1, 1.83, 2.71, 3.92, 5.4]) ping(p, t, f0 * r * (1 + (rand() - 0.5) * 0.06), { peak: (v * 0.13) / Math.sqrt(r), d: d * (0.5 + rand() * 0.7) });
    burst(p, t, { type: 'highpass', f: 2400, peak: v * 0.28, d: 0.05, a: 0.0006 });
  };
  const thud = (t, v) => {
    ping(sfx, t, 130, { to: 48, peak: 0.55 * v, d: 0.24 });
    burst(sfx, t, { type: 'lowpass', f: 700, peak: 0.5 * v, d: 0.13 });
  };
  const smash = (t, v, pan = 0) => {
    const p = panned(pan);
    burst(p, t, { type: 'highpass', f: 3200, peak: 0.45 * v, d: 0.18, a: 0.0006 });
    for (let i = 0; i < 12; i++) ping(p, t + rand() * 0.17, 2100 + rand() * 4600, { peak: 0.07 * v, d: 0.07 + rand() * 0.2 });
  };
  whoosh(7.35, 0.5, 500, 2200, 0.2, 0.5, 0);
  thud(7.95, 1.0);
  metal(7.96, 1.0, 430, 0.6, -0.2);
  smash(8.02, 0.8, 0.25);
  for (const [t, f, pan] of [[8.2, 760, 0.4], [8.34, 590, -0.4], [8.47, 980, 0.2], [8.66, 680, -0.15], [8.9, 840, 0.5], [9.12, 520, -0.5]]) metal(t, 0.55, f, 0.3, pan);
  thud(8.62, 0.55);
  smash(8.72, 0.45, -0.3);
  burst(sfx, 8.05, { type: 'highpass', f: 4500, a: 0.2, peak: 0.07, d: 1.2 });

  // couch: the cat, the tree, the dog
  const yowl = (t, d, v, f0 = 520) => {
    const p = panned(0.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, 0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.34 * v, t + 0.07);
    g.gain.linearRampToValueAtTime(0.24 * v, t + d * 0.7);
    g.gain.linearRampToValueAtTime(0, t + d);
    g.connect(p);
    const f1 = filt('bandpass', 900, 3.5, g), f2 = filt('bandpass', 2500, 5, g);
    f1.frequency.setValueAtTime(600, t);
    f1.frequency.linearRampToValueAtTime(1300, t + d * 0.4);
    f1.frequency.linearRampToValueAtTime(800, t + d);
    const vib = ctx.createGain();
    vib.gain.value = f0 * 0.05;
    osc('sine', 11.5, t, t + d, vib);
    for (const dst of [f1, f2]) {
      const o = osc('sawtooth', f0, t, t + d, dst);
      o.frequency.linearRampToValueAtTime(f0 * 1.75, t + d * 0.35);
      o.frequency.linearRampToValueAtTime(f0 * 1.05, t + d);
      vib.connect(o.frequency);
    }
  };
  yowl(13.72, 0.22, 0.4, 640);
  yowl(14.58, 0.66, 1.0);
  const rustle = (t, d, v) => {
    for (let s = 0; s < d; s += 0.028) burst(panned(-0.15), t + s + rand() * 0.012, { f: 1800 + rand() * 3800, q: 0.9, peak: v * (0.08 + rand() * 0.17) * (1 - (s / d) * 0.6), d: 0.035 });
  };
  rustle(14.68, 0.5, 1.0);
  thud(14.72, 0.45);
  const tinkle = (t0, d, n, v) => {
    for (let i = 0; i < n; i++) {
      const t = t0 + Math.pow(rand(), 1.4) * d;
      const f = 1900 + rand() * 3600;
      const p = panned(rand() * 1.4 - 0.7);
      ping(p, t, f, { peak: v * 0.085, d: 0.12 + rand() * 0.22 });
      ping(p, t, f * 2.76, { peak: v * 0.028, d: 0.08 });
    }
  };
  tinkle(14.7, 0.5, 14, 0.8);
  whoosh(15.12, 0.45, 1400, 250, 0.3, -0.1, -0.2);
  rustle(15.2, 0.35, 0.8);
  tinkle(15.5, 1.35, 46, 1.0);
  thud(15.54, 0.7);
  for (const t of [15.78, 16.02, 16.31, 16.55]) metal(t, 0.18, 1500, 0.18, rand() - 0.5);
  // bulldog: low growl, then a woof
  {
    const t = 15.92;
    const g = gainEnv(panned(0.35), t, 0.08, 0.34, 0.1, { hold: 0.2 });
    const lp = filt('lowpass', 520, 2.2, g);
    const am = ctx.createGain();
    am.gain.value = 0.6;
    am.connect(lp);
    const depth = ctx.createGain();
    depth.gain.value = 0.4;
    depth.connect(am.gain);
    osc('square', 27, t, t + 0.4, depth);
    osc('sawtooth', 74, t, t + 0.4, am);
    osc('sawtooth', 111, t, t + 0.4, am, 11);
  }
  const bark = (t, v) => {
    const p = panned(0.35);
    const g = gainEnv(p, t, 0.012, 0.6 * v, 0.14, { hold: 0.04 });
    const f = filt('bandpass', 780, 2.2, g);
    for (const [type, f0, f1] of [['sawtooth', 250, 130], ['square', 168, 92]]) {
      const o = osc(type, f0, t, t + 0.22, f);
      o.frequency.exponentialRampToValueAtTime(f1, t + 0.17);
    }
    burst(p, t, { f: 900, q: 1.2, peak: 0.4 * v, d: 0.09 });
    ping(p, t, 190, { to: 80, peak: 0.3 * v, d: 0.12 });
  };
  bark(16.2, 1.0);
  bark(16.42, 0.65);

  // the can: crack, fizz, two gulps and a satisfied breath
  burst(sfx, 17.0, { type: 'highpass', f: 1800, peak: 0.7, d: 0.018, a: 0.0005 });
  ping(sfx, 17.0, 1250, { to: 420, glide: 0.05, peak: 0.3, d: 0.07 });
  burst(sfx, 17.02, { type: 'highpass', f: 4800, a: 0.015, peak: 0.3, d: 0.5 });
  for (let i = 0; i < 40; i++) burst(sfx, 17.05 + rand() * 0.55, { f: 3500 + rand() * 5000, q: 6, peak: 0.1 * rand(), d: 0.006, a: 0.0006 });
  for (const t of [17.24, 17.43]) {
    ping(sfx, t, 340, { to: 130, glide: 0.075, peak: 0.34, d: 0.09 });
    ping(sfx, t + 0.075, 170, { to: 420, glide: 0.05, peak: 0.18, d: 0.06 });
  }
  burst(sfx, 17.6, { f: 1300, q: 1.1, a: 0.05, peak: 0.07, d: 0.14 });

  // magic: sweeps and chimes for every transformation
  const magic = (t, v, from = 79, n = 10) => {
    gliss(t, from, n, 0.034, 0.55 * v);
    whoosh(t - 0.05, 0.5, 900, 5200, 0.13 * v, -0.5, 0.5);
    for (let i = 0; i < 14; i++) ping(panned(rand() * 1.6 - 0.8), t + rand() * 0.55, 4200 + rand() * 5200, { peak: 0.022 * v, d: 0.18 });
  };
  magic(16.9, 1.0, 82, 9);
  magic(18.2, 1.1, 70, 15);
  whoosh(19.48, 0.5, 2400, 300, 0.34, -0.9, 0);
  rustle(19.82, 0.25, 0.45);
  for (let i = 0; i < 14; i++) ping(panned(i % 2 ? 0.3 : -0.3), 19.98 + i * 0.028, 520 + i * 55, { to: 1300 + i * 80, glide: 0.04, peak: 0.12, d: 0.06 });
  magic(20.02, 0.8, 84, 8);
  whoosh(20.48, 0.35, 400, 2600, 0.26, -0.8, 0);
  for (let i = 0; i < 12; i++) burst(sfx, 20.82 + i * 0.04, { f: 2400, q: 8, peak: 0.07, d: 0.018 }); // can spinning on a finger
  whoosh(21.32, 0.5, 700, 3000, 0.22, 0.5, -0.6);
  metal(21.86, 0.22, 1700, 0.14, -0.5);
  whoosh(22.28, 0.35, 500, 3400, 0.3, 0, 0.9);
  magic(23.0, 1.0, 77, 12);
  ping(sfx, 23.57, 480, { to: 1100, glide: 0.07, peak: 0.16, d: 0.1 });
  metal(24.06, 0.14, 2100, 0.2, 0.3);

  // the pour: bubbling stream, fizz and ice
  const pour = (t0, t1, v, pan) => {
    const p = panned(pan);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, 0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.17 * v, t0 + 0.05);
    g.gain.setValueAtTime(0.17 * v, t1 - 0.05);
    g.gain.linearRampToValueAtTime(0, t1 + 0.06);
    g.connect(p);
    const b = filt('bandpass', 1500, 0.9, g);
    b.frequency.setValueAtTime(1100, t0);
    b.frequency.linearRampToValueAtTime(2100, t1);
    noiseSrc(t0, t1 - t0 + 0.1, b);
    for (let t = t0; t < t1; t += 0.012 + rand() * 0.016) {
      const f = 420 + rand() * 900;
      ping(p, t, f, { to: f * 1.7, glide: 0.025, peak: 0.06 * v * rand() + 0.002, d: 0.03 });
    }
    burst(p, t0, { type: 'highpass', f: 6500, a: 0.06, peak: 0.1 * v, d: t1 - t0 + 0.2 });
  };
  const clink = (t, v, pan = 0) => {
    const p = panned(pan);
    for (const [f, d] of [[2180, 0.34], [3390, 0.22], [5240, 0.12]]) ping(p, t, f * (1 + (rand() - 0.5) * 0.03), { peak: 0.1 * v, d });
  };
  clink(24.68, 0.5, 0.3);
  clink(24.99, 0.8, -0.1);
  pour(24.93, 25.1, 1.0, 0.25);
  pour(25.17, 25.44, 1.1, 0.0);
  clink(25.5, 0.9, -0.5);
  clink(25.57, 0.5, -0.4);
  pour(25.8, 26.07, 0.9, -0.35);
  for (const t of [25.03, 25.22, 25.34, 25.68, 25.88]) clink(t, 0.25, rand() - 0.5);

  // arena on the television, the kiss, the pull back and the logo
  burst(panned(0.1), 26.1, { f: 900, q: 0.5, a: 0.4, peak: 0.045, d: 1.1 });
  {
    const p = panned(-0.45);
    ping(p, 26.98, 700, { to: 2300, glide: 0.07, peak: 0.12, d: 0.05, a: 0.04 });
    burst(p, 27.055, { f: 2300, q: 1.5, peak: 0.75, d: 0.035, a: 0.0006 });
    ping(p, 27.06, 520, { to: 240, glide: 0.04, peak: 0.28, d: 0.06 });
  }
  whoosh(27.15, 0.5, 2600, 350, 0.22);
  magic(27.5, 0.7, 86, 7);
  celesta(28.583, 91, 0.7, 0.6);
  whoosh(28.52, 0.65, 500, 2200, 0.2, -0.9, 0.9);
}

async function renderSoundtrack() {
  const ctx = new OfflineAudioContext(2, 48000 * 30, 48000);
  buildSoundtrack(ctx);
  return ctx.startRendering();
}
// 16-bit WAV as base64, used by render.mjs
async function soundtrackWavBase64() {
  const buf = await renderSoundtrack();
  const ch = [buf.getChannelData(0), buf.getChannelData(1)];
  const n = buf.length;
  const bytes = new Uint8Array(44 + n * 4);
  const view = new DataView(bytes.buffer);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF');
  view.setUint32(4, 36 + n * 4, true);
  str(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, buf.sampleRate, true);
  view.setUint32(28, buf.sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  str(36, 'data');
  view.setUint32(40, n * 4, true);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 2; c++) {
      view.setInt16(o, Math.round(clamp(ch[c][i], -1, 1) * 32767), true);
      o += 2;
    }
  }
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
window.soundtrackWavBase64 = soundtrackWavBase64;

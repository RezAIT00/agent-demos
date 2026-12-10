// ───────────────────────── the soundtrack ─────────────────────────
// One warm theme at 90 bpm. It climbs one key per colour, each key being the note
// that the band's light frequency lands on when halved forty times:
// A♭ red, A orange, B♭ yellow, C green, D blue, E♭ indigo, F violet. Inside the glass
// everything plays one chord, which resolves to A♭ as the lens comes out the far side.
// Everything is synthesised here with seeded noise. SYNTH() is self-contained so that
// the live page can run it in a worker.
function SYNTH() {
  const SR = 48000, DUR = 40, TAIL = 5;
  const N = SR * DUR, M = SR * (DUR + TAIL);
  const BEAT = 60 / 90, B = (b) => b * BEAT;
  const TAU = Math.PI * 2;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
  let seed = 0x5bec7;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const noise = () => rnd() * 2 - 1;

  const dryL = new Float32Array(M), dryR = new Float32Array(M), wetL = new Float32Array(M), wetR = new Float32Array(M);
  const panGains = (p) => [Math.cos((p + 1) * Math.PI / 4) * Math.SQRT2, Math.sin((p + 1) * Math.PI / 4) * Math.SQRT2];
  const put = (i, l, r, send) => { dryL[i] += l; dryR[i] += r; wetL[i] += l * send; wetR[i] += r * send; };

  // ── band-limited wavetables ──
  const TS = 4096;
  const peak = (f, c, w) => Math.exp(-(((f - c) / w) ** 2));
  const TIMBRES = {
    cello: (h, f) => Math.pow(h, -1.0) / (1 + (f / 1650) ** 4) * (1 + 0.7 * peak(f, 260, 90) + 0.5 * peak(f, 520, 130)),
    strings: (h, f) => Math.pow(h, -1.05) / (1 + (f / 1350) ** 4),
    accordion: (h, f) => (h % 2 ? 1 : 0.55) * Math.pow(h, -1.0) / (1 + (f / 1850) ** 4),
    ooh: (h, f) => Math.pow(h, -0.7) * (0.05 + peak(f, 380, 110) + 0.42 * peak(f, 800, 140) + 0.07 * peak(f, 1500, 220)) / (1 + (f / 1900) ** 8),
    aah: (h, f) => Math.pow(h, -0.7) * (0.05 + 0.9 * peak(f, 650, 150) + 0.6 * peak(f, 1050, 160) + 0.1 * peak(f, 1700, 220)) / (1 + (f / 2000) ** 8),
    flute: (h, f) => ([0, 1, 0.2, 0.06, 0.012][h] || 0) / (1 + (f / 1950) ** 8),
    bass: (h, f) => ([0, 1, 0.32, 0.12, 0.05, 0.02][h] || 0) / (1 + (f / 600) ** 4),
  };
  const tables = new Map();
  function table(name, f0) {
    const maxH = Math.max(1, Math.min(60, Math.floor(7000 / f0)));
    const key = name + ':' + maxH + ':' + Math.round(f0 / 12);
    let t = tables.get(key);
    if (t) return t;
    t = new Float32Array(TS + 1);
    const amp = TIMBRES[name];
    let power = 0;
    for (let h = 1; h <= maxH; h++) {
      // held notes carry nothing much above 2 kHz: no steady whistle up there
      const a = amp(h, h * f0) / (1 + (h * f0 / 1750) ** 18);
      if (a < 1e-4) continue;
      power += a * a / 2;
      const ph = h * h * 0.41;   // spread the phases so the waveform stays soft
      for (let i = 0; i < TS; i++) t[i] += a * Math.sin(TAU * h * i / TS + ph);
    }
    const g = 0.5 / Math.sqrt(power || 1);
    for (let i = 0; i < TS; i++) t[i] *= g;
    t[TS] = t[0];
    tables.set(key, t);
    return t;
  }

  // a held voice: bowed, blown or sung
  function held(o) {
    const { t, dur, midi, timbre, amp, pan = 0, send = 0.3, att = 0.15, rel = 0.45, vib = 0.004, rate = 5.1, delay = 0.35, swell = 0, breath = 0 } = o;
    const f = hz(midi), tb = table(timbre, f);
    const start = Math.round(t * SR), len = Math.round((dur + rel) * SR);
    let ph = rnd();
    const vp = rnd() * TAU, [gl, gr] = panGains(pan);
    let n1 = 0, n2 = 0, n3 = 0;
    const nk = 1 - Math.exp(-TAU * Math.min(f * 2.2, 2600) / SR), nk2 = 1 - Math.exp(-TAU * f * 0.8 / SR);
    for (let k = 0; k < len; k++) {
      const i = start + k;
      if (i >= M) break;
      if (i < 0) continue;
      const tt = k / SR;
      let env = tt < att ? 0.5 - 0.5 * Math.cos(Math.PI * tt / att) : 1;
      if (tt > dur) env *= 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (tt - dur) / rel));
      if (swell) env *= 1 - swell + swell * clamp01(tt / Math.max(dur, 0.1));
      const v = 1 + vib * clamp01((tt - delay) / 0.6) * Math.sin(TAU * rate * tt + vp);
      ph += f * v / SR; ph -= Math.floor(ph);
      const x = ph * TS, j = x | 0;
      let s = tb[j] + (tb[j + 1] - tb[j]) * (x - j);
      if (breath) { const w = noise(); n1 += nk * (w - n1); n3 += nk * (n1 - n3); n2 += nk2 * (n3 - n2); s += (n3 - n2) * breath * 1.7 * (1 + 1.5 * Math.exp(-tt / 0.05)); }
      s *= env * amp;
      put(i, s * gl, s * gr, send);
    }
  }

  // a plucked string (Karplus-Strong with a tuned all-pass)
  function pluck(o) {
    const { t, midi, amp, pan = 0, send = 0.25, t60 = 2.2, soft = 0.5, damp = 0.42, hold = 3.0 } = o;
    const f = hz(midi), period = SR / f;
    const d = Math.floor(period - damp - 0.15), frac = period - damp - d;
    const C = (1 - frac) / (1 + frac);
    const buf = new Float32Array(d);
    let lp = 0;
    for (let i = 0; i < d; i++) { lp += (1 - soft * 0.93) * (noise() - lp); buf[i] = lp; }
    // pluck a fifth of the way along the string, and remove any offset
    const off = Math.max(1, Math.round(d * 0.19));
    const src = buf.slice();
    for (let i = 0; i < d; i++) buf[i] = src[i] - src[(i + off) % d];
    let mean = 0, mx = 0;
    for (let i = 0; i < d; i++) mean += buf[i] / d;
    for (let i = 0; i < d; i++) { buf[i] -= mean; mx = Math.max(mx, Math.abs(buf[i])); }
    for (let i = 0; i < d; i++) buf[i] /= mx || 1;
    const g = Math.pow(10, -3 / (t60 * f));
    const start = Math.round(t * SR), len = Math.round(Math.min(hold, t60 * 1.2) * SR);
    const [gl, gr] = panGains(pan);
    let p = 0, prev = 0, x1 = 0, y1 = 0, tone = 0, tone2 = 0;
    const tk = 1 - Math.exp(-TAU * 5200 / SR);
    for (let k = 0; k < len; k++) {
      const i = start + k;
      if (i >= M) break;
      const cur = buf[p];
      const x = cur * (1 - damp) + prev * damp;
      prev = cur;
      const y = C * x + x1 - C * y1;
      x1 = x; y1 = y;
      buf[p] = y * g;
      if (++p === d) p = 0;
      tone += tk * (cur - tone); tone2 += tk * (tone - tone2);
      const env = Math.min(1, k / 140) * Math.min(1, (len - k) / 4800);
      const s = tone2 * env * amp;
      if (i >= 0) put(i, s * gl, s * gr, send);
    }
  }

  // struck rosewood
  function marimba(o) {
    const { t, midi, amp, pan = 0, send = 0.22 } = o;
    const f = hz(midi), start = Math.round(t * SR), len = Math.round(1.3 * SR);
    const [gl, gr] = panGains(pan);
    const dec = 0.5 * Math.pow(440 / f, 0.35);
    let n = 0, n2 = 0;
    for (let k = 0; k < len; k++) {
      const i = start + k;
      if (i >= M) break;
      const tt = k / SR;
      let s = Math.sin(TAU * f * tt) * Math.exp(-tt / dec)
        + 0.16 * Math.sin(TAU * f * 3.99 * tt) * Math.exp(-tt / 0.07) * (f * 3.99 < 4200 ? 1 : 0.3)
        + 0.05 * Math.sin(TAU * f * 0.5 * tt) * Math.exp(-tt / 0.25);
      n += 0.12 * (noise() - n); n2 += 0.16 * (n - n2);
      s += n2 * 0.8 * Math.exp(-tt / 0.006);
      s *= Math.min(1, tt / 0.004) * Math.min(1, (len - k) / 2000) * amp * 0.6;
      if (i >= 0) put(i, s * gl, s * gr, send);
    }
  }

  // electric piano: one sine bending another, softly
  function epiano(o) {
    const { t, midi, amp, dur = 1.2, pan = 0, send = 0.35 } = o;
    const f = hz(midi), start = Math.round(t * SR), len = Math.round((dur + 0.6) * SR);
    const [gl, gr] = panGains(pan);
    const idx = Math.min(1.3, 380 / f * Math.min(1, 700 / f)), floor = Math.min(0.18, 70 / f), second = f < 950 ? 0.12 : 0;
    for (let k = 0; k < len; k++) {
      const i = start + k;
      if (i >= M) break;
      const tt = k / SR;
      const I = idx * Math.exp(-tt / 0.4) + floor;
      let s = Math.sin(TAU * f * tt + I * Math.sin(TAU * f * tt)) + second * Math.sin(TAU * f * 2 * tt) * Math.exp(-tt / 0.2);
      let env = Math.min(1, tt / 0.012) * Math.exp(-tt / 1.5);
      if (tt > dur) env *= 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (tt - dur) / 0.6));
      s *= env * amp * 0.45;
      if (i >= 0) put(i, s * gl, s * gr, send);
    }
  }

  // frame drum, hand drum, wooden tok
  function drum(o) {
    const { t, amp, f0 = 92, drop = 36, decay = 0.17, skin = 0.5, skinF = 520, pan = 0, send = 0.2 } = o;
    const start = Math.round(t * SR), len = Math.round(decay * 6 * SR);
    const [gl, gr] = panGains(pan);
    let ph = 0, n = 0, n2 = 0, n3 = 0;
    const k1 = 1 - Math.exp(-TAU * skinF / SR);
    for (let k = 0; k < len; k++) {
      const i = start + k;
      if (i >= M) break;
      const tt = k / SR;
      ph += (f0 + drop * Math.exp(-tt / 0.028)) / SR;
      n += k1 * (noise() - n); n2 += k1 * (n - n2); n3 += k1 * (n2 - n3);
      let s = Math.sin(TAU * ph) * Math.exp(-tt / decay) + n3 * skin * 2.8 * Math.exp(-tt / 0.035);
      s *= Math.min(1, tt / 0.004) * Math.min(1, (len - k) / 1500) * amp;
      if (i >= 0) put(i, s * gl, s * gr, send);
    }
  }

  // filtered noise gestures: wind, surf and splashes
  function air(o) {
    const { t, dur, amp, f0, f1 = f0, f2 = f1, pan = 0, send = 0.3, att = 0.5, rel = 0.8, hp = 90 } = o;
    const start = Math.round(t * SR), len = Math.round(dur * SR);
    const [gl, gr] = panGains(pan);
    let a = 0, b = 0, c = 0, a2 = 0, b2 = 0, c2 = 0, d = 0, d2 = 0;
    const kh = 1 - Math.exp(-TAU * hp / SR);
    let k1 = 0;
    for (let k = 0; k < len; k++) {
      const i = start + k;
      if (i >= M) break;
      const tt = k / SR, u = tt / dur;
      if ((k & 63) === 0) { const fc = u < 0.5 ? f0 + (f1 - f0) * u * 2 : f1 + (f2 - f1) * (u - 0.5) * 2; k1 = 1 - Math.exp(-TAU * fc / SR); }
      a += k1 * (noise() - a); d += k1 * (a - d); b += k1 * (d - b); c += kh * (b - c);
      a2 += k1 * (noise() - a2); d2 += k1 * (a2 - d2); b2 += k1 * (d2 - b2); c2 += kh * (b2 - c2);
      const env = Math.pow(Math.sin(Math.PI / 2 * clamp01(tt / att)), 2) * Math.pow(Math.sin(Math.PI / 2 * clamp01((dur - tt) / rel)), 2);
      const mid = (b - c) * 1.25, side = (b2 - c2) * 0.55;
      if (i >= 0) put(i, (mid + side) * env * amp * gl, (mid - side) * env * amp * gr, send);
    }
  }

  // birds that sing in key: short sliding notes, never a held tone
  function chirp(t, m0, m1, amp, pan) {
    const start = Math.round(t * SR), len = Math.round(0.085 * SR);
    const [gl, gr] = panGains(pan);
    let ph = 0;
    for (let k = 0; k < len; k++) {
      const i = start + k;
      if (i >= M) break;
      const u = k / len;
      ph += hz(m0 + (m1 - m0) * Math.sin(u * Math.PI / 2)) / SR;
      const s = Math.sin(TAU * ph) * Math.pow(Math.sin(Math.PI * u), 2) * amp;
      put(i, s * gl, s * gr, 0.55);
    }
  }

  // ── the score ──
  const strum = (t, notes, amp, opts = {}) => notes.forEach((m, k) => pluck({ t: t + k * (opts.gap || 0.028), midi: m, amp, pan: (opts.pan || 0) + (k / notes.length - 0.5) * 0.3, t60: opts.t60 || 2.4, soft: opts.soft ?? 0.55, send: opts.send ?? 0.25 }));
  const gliss = (t, notes, amp, span) => notes.forEach((m, k) => pluck({ t: t + span * k / notes.length, midi: m, amp: amp * (0.55 + 0.45 * k / notes.length), pan: -0.4 + 0.8 * k / notes.length, t60: 2.6, soft: 0.42, send: 0.55 }));
  // chord: [first beat, beats, bass, voicing]
  const CHORDS = [
    [0, 4, 44, [56, 60, 63, 70]], [4, 2, 49, [56, 60, 65, 68]], [6, 2, 51, [58, 63, 67, 70]], [8, 1, 52, [56, 59, 64, 68]],
    [9, 2, 45, [57, 61, 64, 69]], [11, 2, 50, [57, 62, 66, 69]], [13, 1, 41, [57, 60, 65, 69]],
    [14, 2, 46, [58, 62, 65, 70]], [16, 1, 51, [58, 63, 67, 70]], [17, 1, 43, [59, 62, 65, 67]],
    [18, 4, 48, [55, 60, 64, 74]], [22, 2, 41, [57, 60, 64, 69]], [24, 2, 45, [57, 60, 64, 67]], [26, 1, 52, [55, 59, 64, 67]], [27, 1, 45, [57, 61, 64, 69]],
    [28, 4, 50, [57, 62, 66, 76]], [32, 2, 43, [59, 62, 66, 71]], [34, 2, 47, [57, 62, 66, 71]], [36, 2, 46, [58, 62, 65, 70]],
    [38, 2, 51, [58, 62, 65, 67]], [40, 2, 48, [58, 60, 63, 67]], [42, 1, 43, [58, 62, 67, 70]], [43, 1, 48, [60, 64, 67, 72]],
    [44, 2, 41, [57, 60, 65, 67]], [46, 2, 46, [57, 62, 65, 70]], [48, 2, 49, [56, 61, 65, 68]],
    [50, 3, 49, [56, 60, 63, 65]], [53, 2.5, 51, [56, 58, 63, 68]], [55.5, 2.5, 51, [55, 58, 63, 67]], [58, 2, 44, [56, 60, 63, 70]],
  ];
  // the strings that carry the harmony from first beat to last
  for (const [b, n, bass, v] of CHORDS) {
    const t = B(b), dur = B(n) - 0.05;
    const loud = b < 9 ? 1.15 : b >= 55.5 ? 1.0 : b >= 44 ? 0.75 : b >= 28 && b < 38 ? 1.0 : b < 14 ? 0.8 : 0.62;
    v.forEach((m, k) => held({ t: t - 0.04, dur, midi: m, timbre: 'strings', amp: 0.030 * loud, pan: (k - 1.5) * 0.24, att: b === 0 ? 0.09 : 0.3, rel: b >= 58 ? 1.5 : 0.5, send: 0.4, vib: 0.0022, rate: 4.4 + k * 0.23 }));
    held({ t, dur: dur * 0.96, midi: bass, timbre: 'bass', amp: 0.060, att: 0.07, rel: 0.35, send: 0.1, vib: 0 });
  }

  // ── red, 0–6 s: cello, low strings, frame drum; the first breath is a rising harp ──
  gliss(0.02, [56, 63, 68, 70, 72, 75, 80], 0.085, 0.55);
  held({ t: 0, dur: B(2), midi: 44 + 12, timbre: 'cello', amp: 0.07, att: 0.10, send: 0.3 });
  held({ t: 0, dur: B(2), midi: 63, timbre: 'cello', amp: 0.05, att: 0.12, pan: 0.2, send: 0.35 });
  air({ t: 0.05, dur: 2.5, amp: 0.34, f0: 260, f1: 760, f2: 240, att: 0.85, rel: 1.3 });
  gliss(0.80, [68, 72, 75, 79, 80, 84, 87], 0.070, 0.5);          // the sun glances off the edge
  const cello = (b, n, m, a = 1) => held({ t: B(b), dur: B(n) - 0.06, midi: m, timbre: 'cello', amp: 0.105 * a, att: 0.09, rel: 0.3, pan: -0.08, send: 0.32, vib: 0.007, rate: 5.4, delay: 0.25 });
  cello(2, 1, 63); cello(3, 1.5, 68); cello(4.5, 0.5, 67); cello(5, 1, 65); cello(6, 1.5, 63); cello(7.5, 0.5, 60); cello(8, 1, 59);
  for (let b = 0; b < 9; b++) {
    drum({ t: B(b), amp: b % 2 ? 0.075 : 0.12, pan: -0.15 });
    if (b % 2 === 1) drum({ t: B(b + 0.5), amp: 0.05, f0: 132, drop: 20, decay: 0.09, pan: 0.2 });
  }

  // ── orange, 6–9.3 s: fingerpicked guitar over an accordion ──
  const accordion = (b, n, notes, a = 1) => notes.forEach((m, k) => held({ t: B(b), dur: B(n) - 0.05, midi: m, timbre: 'accordion', amp: 0.024 * a, pan: 0.25 - k * 0.1, att: 0.14, rel: 0.3, send: 0.28, vib: 0.0016, rate: 4.2 }));
  accordion(9, 2, [61, 64, 69]); accordion(11, 2, [62, 66, 69]); accordion(13, 1, [60, 65, 69]);
  const pick = (b, m, a = 1, pan = -0.22) => pluck({ t: B(b), midi: m, amp: 0.145 * a, pan, t60: 1.9, soft: 0.5 });
  [[9, [45, 57, 61, 64]], [11, [50, 57, 62, 66]], [13, [41, 57, 60, 65]]].forEach(([b, v]) => {
    const n = b === 13 ? 2 : 4;
    for (let k = 0; k < n; k++) pick(b + k * 0.5, v[[0, 2, 1, 3][k]], k === 0 ? 0.9 : 0.55, -0.25);
  });
  const lead = (b, m) => { pick(b, m, 1.25, 0.12); };
  lead(9, 73); lead(10, 76); lead(11, 78); lead(12.5, 76); lead(13, 72); lead(13.5, 69);
  for (let b = 9; b < 14; b++) drum({ t: B(b), amp: b % 2 ? 0.07 : 0.09, f0: 105, drop: 24, decay: 0.12 });

  // ── yellow, 9.3–12 s: marimba ──
  [[14, [58, 65, 70, 74]], [16, [63, 67, 70, 75]], [17, [59, 62, 67, 71]]].forEach(([b, v]) => {
    const n = b === 14 ? 8 : 4;
    for (let k = 0; k < n; k++) marimba({ t: B(b + k * 0.25 * (b === 14 ? 1 : 1)), midi: v[[0, 2, 1, 3, 2, 1, 3, 2][k]], amp: 0.075, pan: -0.28 + (k % 2) * 0.16 });
  });
  [[14, 74], [14.5, 77], [15, 82], [15.5, 77], [16, 79], [16.5, 75], [17, 74], [17.5, 79]].forEach(([b, m]) => marimba({ t: B(b), midi: m, amp: 0.20, pan: 0.18 }));
  for (let b = 14; b < 18; b += 0.5) drum({ t: B(b), amp: b % 1 ? 0.030 : 0.062, f0: b % 1 ? 190 : 104, drop: 18, decay: b % 1 ? 0.05 : 0.11, pan: b % 1 ? 0.3 : -0.1 });

  // ── green, 12–18.7 s: wooden flutes, birds, hand drums ──
  const flute = (b, n, m, a = 1, pan = 0.1) => held({ t: B(b), dur: B(n) - 0.07, midi: m, timbre: 'flute', amp: 0.082 * a, att: 0.07, rel: 0.22, pan, send: 0.42, vib: 0.006, rate: 5.0, delay: 0.2, breath: 0.22 });
  flute(18, 1, 76); flute(19, 1, 79); flute(20, 1.5, 84, 0.92); flute(21.5, 0.5, 83, 0.9); flute(22, 1, 81); flute(23, 1, 79); flute(24, 1.5, 76); flute(25.5, 0.5, 74); flute(26, 1, 71); flute(27, 1, 73);
  flute(20, 2, 76, 0.45, -0.3); flute(22, 2, 72, 0.5, -0.3); flute(24, 2, 72, 0.45, -0.3); flute(26, 2, 67, 0.45, -0.3);
  for (let b = 18; b < 28; b++) {
    drum({ t: B(b), amp: 0.080, f0: 98, drop: 22, decay: 0.13, pan: -0.2 });
    drum({ t: B(b + 0.75), amp: 0.040, f0: 170, drop: 26, decay: 0.06, skin: 0.3, pan: 0.25 });
    if (b % 2) drum({ t: B(b + 0.5), amp: 0.022, f0: 760, drop: 40, decay: 0.022, skin: 0.1, skinF: 1500, pan: 0.32 });
    pluck({ t: B(b + 0.5), midi: [60, 64, 67, 69][b % 4] + (b >= 26 ? -1 : 0), amp: 0.040, pan: -0.34, t60: 1.2, soft: 0.6 });
  }
  const SONG = [91, 93, 96, 98, 100];     // C major pentatonic, high but brief
  for (const [at, pan, n] of [[12.35, -0.45, 3], [13.6, 0.5, 2], [15.05, -0.2, 4], [16.3, 0.4, 3], [17.5, -0.5, 2]]) {
    for (let k = 0; k < n; k++) { const a = Math.floor(rnd() * 4); chirp(at + k * 0.135, SONG[a], SONG[a + 1] - (k === n - 1 ? 2 : 0), 0.0105, pan); }
  }
  air({ t: 14.6, dur: 3.9, amp: 0.20, f0: 520, f1: 700, f2: 500, att: 1.6, rel: 1.4, hp: 160, pan: 0.2 });   // the waterfall

  // ── blue, 18.7–25.3 s: harp and surf ──
  const harp = (b, m, a = 1, pan = 0) => pluck({ t: B(b), midi: m, amp: 0.100 * a * (b >= 28 && b < 38 ? 1.45 : 1), pan, t60: 2.8, soft: 0.45, damp: 0.46, send: 0.45 });
  [[28, [50, 57, 62, 66, 69, 74, 69, 66]], [32, [43, 55, 59, 62, 66, 71, 66, 62]], [34, [47, 54, 59, 62, 66, 69, 66, 62]], [36, [46, 53, 58, 62, 65, 70, 65, 62]]].forEach(([b, v]) => {
    const n = b === 28 ? 16 : 8;
    for (let k = 0; k < n; k++) harp(b + k * 0.25, v[k % 8], k % 8 === 0 ? 0.85 : 0.5, -0.35 + (k % 8) * 0.07);
  });
  [[28, 78], [29, 81], [30, 86], [31.5, 85], [32, 83], [33, 81], [34, 78], [35.5, 76], [36, 74], [37, 77]].forEach(([b, m]) => harp(b, m, 1.35, 0.22));
  held({ t: B(28), dur: B(4) - 0.1, midi: 69, timbre: 'flute', amp: 0.022, att: 0.4, rel: 0.5, pan: -0.15, send: 0.5 });
  for (let k = 0; k < 4; k++) air({ t: 18.5 + k * 1.75, dur: 2.3, amp: 0.20, f0: 230, f1: 620, f2: 260, att: 1.1, rel: 1.2, hp: 110, pan: k % 2 ? 0.3 : -0.3 });
  air({ t: 21.42, dur: 1.0, amp: 0.32, f0: 700, f1: 520, f2: 260, att: 0.10, rel: 0.8, hp: 130, pan: 0.3 });   // the whale leaves the sea
  air({ t: 23.55, dur: 1.7, amp: 0.52, f0: 900, f1: 520, f2: 200, att: 0.07, rel: 1.4, hp: 90, pan: 0.12 });   // and comes back
  drum({ t: 23.58, amp: 0.12, f0: 70, drop: 30, decay: 0.24, skin: 0.2 });

  // ── indigo, 25.3–29.3 s: electric piano after dark ──
  const rhodes = (b, n, notes, a = 1) => notes.forEach((m, k) => epiano({ t: B(b) + k * 0.016, dur: B(n) - 0.15, midi: m, amp: 0.070 * a, pan: -0.25 + k * 0.14 }));
  rhodes(38, 1.5, [58, 62, 65, 67]); rhodes(39.5, 0.5, [58, 62, 65], 0.6); rhodes(40, 1.5, [58, 60, 63, 67]); rhodes(41.5, 0.5, [60, 63, 67], 0.6); rhodes(42, 1, [58, 62, 67]); rhodes(43, 1, [60, 64, 67]);
  [[38, 1, 79], [39, 1, 82], [40, 1.5, 84], [41.5, 0.5, 82], [42, 1, 86], [43, 1, 84]].forEach(([b, n, m]) => epiano({ t: B(b), dur: B(n), midi: m, amp: 0.135, pan: 0.2 }));
  for (let b = 38; b < 44; b++) {
    drum({ t: B(b), amp: b % 2 ? 0.060 : 0.085, f0: 80, drop: 30, decay: 0.12, skin: 0.15 });
    drum({ t: B(b + 0.5), amp: 0.020, f0: 640, drop: 30, decay: 0.020, skin: 0.1, skinF: 1300, pan: 0.28 });
  }

  // ── violet, 29.3–33.3 s: a wordless choir ──
  const choir = (b, n, notes, a = 1, timbre = 'ooh') => notes.forEach((m, k) => {
    for (const side of [-1, 1]) held({ t: B(b) - 0.08 + (side > 0 ? 0.025 : 0), dur: B(n), midi: m, timbre, amp: 0.0225 * a, pan: side * (0.2 + k * 0.08), att: 0.38, rel: 0.6, send: 0.6, vib: 0.0055, rate: 4.8 + side * 0.35 + k * 0.17, delay: 0.1, breath: 0.05 });
  });
  choir(44, 2, [57, 60, 65]); choir(46, 2, [58, 62, 65]); choir(48, 2, [56, 61, 65]);
  [[44, 1, 69], [45, 1, 72], [46, 1.5, 77], [47.5, 0.5, 76], [48, 2, 77]].forEach(([b, n, m]) => { choir(b, n - 0.05, [m], 1.9); flute(b, n, m, 0.3, 0.25); });
  for (let k = 0; k < 12; k++) harp(44 + k * 0.5, [53, 60, 65, 69, 58, 62, 65, 70, 56, 61, 65, 68][k], 0.55, -0.3 + (k % 4) * 0.2);
  for (let b = 44; b < 50; b += 2) drum({ t: B(b), amp: 0.07, f0: 86, drop: 26, decay: 0.18 });

  // ── the turn for home, 33.3–37 s ──
  choir(50, 3, [56, 60, 65], 1.05, 'aah'); choir(53, 2.5, [58, 63, 68], 1.2, 'aah');
  cello(50, 3, 61, 0.8); cello(53, 2.5, 63, 0.95);
  [[50, 2, 77], [52, 1.5, 80], [53.5, 2, 82]].forEach(([b, n, m]) => { flute(b, n, m, 0.8, 0.15); choir(b, n - 0.05, [m - 12], 1.4, 'aah'); });
  for (let k = 0; k < 22; k++) harp(50 + k * 0.25, [49, 56, 60, 65, 68, 72, 75, 77][k % 8] + (k >= 12 ? 2 : 0), 0.40 + k * 0.016, -0.4 + (k % 8) * 0.11);
  for (let k = 0; k < 11; k++) drum({ t: B(50 + k * 0.5), amp: 0.030 + k * 0.006, f0: 92, drop: 28, decay: 0.12 });
  air({ t: 35.5, dur: 2.0, amp: 0.42, f0: 220, f1: 700, f2: 1100, att: 1.55, rel: 0.4, hp: 130 });

  // ── inside the glass, 37–38.7 s: every instrument on one chord ──
  const T0 = B(55.5), TD = B(2.5);
  gliss(T0 - 0.04, [51, 58, 63, 67, 70, 75, 79, 82, 87], 0.085, 0.42);
  strum(T0, [51, 58, 63, 67, 70, 75], 0.062, { gap: 0.02, pan: -0.25 });
  choir(55.5, 2.5, [58, 63, 67, 75], 1.15, 'aah');
  accordion(55.5, 2.5, [63, 67, 70], 0.9);
  [55, 58, 63].forEach((m, k) => epiano({ t: T0, dur: TD, midi: m + 12, amp: 0.045, pan: 0.3 - k * 0.2 }));
  held({ t: T0, dur: TD, midi: 63, timbre: 'cello', amp: 0.065, att: 0.12, rel: 0.4, pan: -0.15 });
  flute(55.5, 2.5, 79, 0.75, 0.2); flute(55.5, 2.5, 82, 0.5, -0.25);
  for (let k = 0; k < 10; k++) marimba({ t: T0 + k * TD / 10, midi: [75, 79, 82, 87][k % 4], amp: 0.050, pan: -0.35 + (k % 4) * 0.23 });
  drum({ t: T0, amp: 0.16, f0: 68, drop: 36, decay: 0.34, skin: 0.35 });

  // ── resolved, 38.7 s: home in A♭, ringing into the loop ──
  const R = B(58);
  gliss(R - 0.02, [56, 63, 68, 72, 75, 80, 84, 87], 0.075, 0.5);
  choir(58, 2.1, [56, 63, 68, 72], 0.95, 'ooh');
  held({ t: R, dur: 1.35, midi: 56, timbre: 'cello', amp: 0.075, att: 0.1, rel: 1.2, send: 0.4 });
  flute(58, 2, 80, 0.55, 0.15);
  [68, 72, 75].forEach((m, k) => epiano({ t: R + k * 0.04, dur: 1.3, midi: m, amp: 0.045, pan: -0.2 + k * 0.2 }));
  drum({ t: R, amp: 0.11, f0: 78, drop: 30, decay: 0.28 });

  // ── reverb: eight delay lines, mixed so they never ring on one pitch ──
  const lens = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map((x) => Math.round(x * 1.37) | 1);
  const lines = lens.map((l) => new Float32Array(l));
  const pos = new Int32Array(8), lp = new Float32Array(8), x = new Float32Array(8);
  const fb = lens.map((l) => Math.pow(10, -3 * l / (SR * 2.3)));
  const pre = Math.round(0.021 * SR);
  const damp = 1 - Math.exp(-TAU * 4800 / SR);
  const outL = new Float32Array(M), outR = new Float32Array(M);
  for (let i = 0; i < M; i++) {
    const inL = i >= pre ? wetL[i - pre] : 0, inR = i >= pre ? wetR[i - pre] : 0;
    for (let k = 0; k < 8; k++) { lp[k] += damp * (lines[k][pos[k]] - lp[k]); x[k] = lp[k] * fb[k]; }
    outL[i] = dryL[i] + (x[0] - x[1] + x[2] - x[3] + x[4] - x[5]) * 0.30;
    outR[i] = dryR[i] + (x[2] - x[3] + x[4] - x[5] + x[6] - x[7]) * 0.30;
    // Hadamard butterfly
    for (let s = 1; s < 8; s <<= 1) for (let a = 0; a < 8; a += s << 1) for (let b = a; b < a + s; b++) { const u = x[b], v = x[b + s]; x[b] = u + v; x[b + s] = u - v; }
    for (let k = 0; k < 8; k++) {
      lines[k][pos[k]] = x[k] * 0.35355339 + (k < 4 ? inL : inR) * 0.5;
      if (++pos[k] === lens[k]) pos[k] = 0;
    }
  }

  // ── master: fold the tail into the head so the film loops, tame the ends of the band ──
  const L = new Float32Array(N), Rr = new Float32Array(N);
  for (let i = 0; i < N; i++) { L[i] = outL[i]; Rr[i] = outR[i]; }
  for (let i = N; i < M; i++) {
    const g = Math.pow(1 - (i - N) / (M - N), 1.5);
    L[i - N] += outL[i] * g; Rr[i - N] += outR[i] * g;
  }
  const biquad = (b0, b1, b2, a1, a2) => (d) => {
    // run twice round the loop so the filter state is continuous at the seam
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = N - 24000; i < N; i++) { const v = d[i]; const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; }
    for (let i = 0; i < N; i++) { const v = d[i]; const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; d[i] = y; }
  };
  const rbj = (type, f, q, db) => {
    const w = TAU * f / SR, c = Math.cos(w), s = Math.sin(w), A = Math.pow(10, db / 40), al = s / (2 * q);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
    else {
      const sq = 2 * Math.sqrt(A) * al, hi = type === 'high' ? 1 : -1;
      b0 = A * ((A + 1) + hi * (A - 1) * c + sq); b1 = -2 * hi * A * ((A - 1) + hi * (A + 1) * c); b2 = A * ((A + 1) + hi * (A - 1) * c - sq);
      a0 = (A + 1) - hi * (A - 1) * c + sq; a1 = 2 * hi * ((A - 1) - hi * (A + 1) * c); a2 = (A + 1) - hi * (A - 1) * c - sq;
    }
    return biquad(b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0);
  };
  const chain = [rbj('hp', 42, 0.72, 0), rbj('low', 150, 0.7, -1.5), rbj('high', 1500, 0.5, 4.5), rbj('high', 8500, 0.7, -3.5)];
  for (const f of chain) { f(L); f(Rr); }

  // ── loudness (ITU-R BS.1770) and a true-peak limiter ──
  function loudness() {
    const k = (d) => {
      const y = Float32Array.from(d);
      biquad(1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585)(y);
      biquad(1, -2, 1, -1.99004745483398, 0.99007225036621)(y);
      return y;
    };
    const a = k(L), b = k(Rr), blocks = [];
    const size = SR * 0.4, hop = SR * 0.1;
    for (let s = 0; s + size <= N; s += hop) {
      let e = 0;
      for (let i = s; i < s + size; i++) e += a[i] * a[i] + b[i] * b[i];
      blocks.push(e / size);
    }
    const lufs = (p) => -0.691 + 10 * Math.log10(p);
    let g = blocks.filter((p) => lufs(p) > -70);
    const rel = lufs(g.reduce((s, p) => s + p, 0) / g.length) - 10;
    g = g.filter((p) => lufs(p) > rel);
    return lufs(g.reduce((s, p) => s + p, 0) / g.length);
  }
  // 4x oversampling filter for inter-sample peaks
  const TAPS = 12, FIR = [];
  for (let ph = 1; ph < 4; ph++) {
    const h = [];
    for (let n = -TAPS + 1; n <= TAPS; n++) {
      const u = n - ph / 4;
      h.push(Math.sin(Math.PI * u) / (Math.PI * u) * (0.5 + 0.5 * Math.cos(Math.PI * u / TAPS)));
    }
    FIR.push(h);
  }
  function truePeaks() {
    const out = new Float32Array(N);
    for (const d of [L, Rr]) {
      for (let i = 0; i < N; i++) {
        let m = Math.abs(d[i]);
        if (m > 0.2) for (const h of FIR) {
          let s = 0;
          for (let k = 0; k < h.length; k++) s += h[k] * d[(i - TAPS + 1 + k + N) % N];
          if (Math.abs(s) > m) m = Math.abs(s);
        }
        if (m > out[i]) out[i] = m;
      }
    }
    return out;
  }
  function limit(ceiling) {
    const tp = truePeaks(), look = 144, need = new Float32Array(N);
    for (let i = 0; i < N; i++) need[i] = tp[i] > ceiling ? ceiling / tp[i] : 1;
    const gain = new Float32Array(N);
    // look ahead so the gain is already down when the peak arrives
    for (let i = 0; i < N; i++) { let m = 1; if (need[i] < 1) { for (let k = Math.max(0, i - look); k <= Math.min(N - 1, i + look); k++) { const w = Math.abs(k - i) / look; const v = need[i] + (1 - need[i]) * w * w; gain[k] = gain[k] === 0 ? v : Math.min(gain[k], v); } } }
    let cur = 1;
    const rel = 1 - Math.exp(-1 / (0.12 * SR));
    for (let i = 0; i < N; i++) {
      const g = gain[i] === 0 ? 1 : gain[i];
      cur = g < cur ? g : cur + (g - cur) * rel;
      L[i] *= cur; Rr[i] *= cur;
    }
  }
  const TARGET = -14.0;
  for (let pass = 0; pass < 3; pass++) {
    const g = Math.pow(10, (TARGET - loudness()) / 20);
    for (let i = 0; i < N; i++) { L[i] *= g; Rr[i] *= g; }
    limit(Math.pow(10, -1.7 / 20));
  }
  // a hair of fade at the seam keeps the first and last samples click-free
  for (let i = 0; i < 96; i++) { const g = i / 96; L[i] *= g; Rr[i] *= g; L[N - 1 - i] *= g; Rr[N - 1 - i] *= g; }
  return { left: L, right: Rr, sampleRate: SR };
}

let soundtrackPromise = null;
function renderSoundtrack() {
  if (soundtrackPromise) return soundtrackPromise;
  soundtrackPromise = new Promise((resolve) => {
    const direct = () => resolve(SYNTH());
    try {
      const src = `self.onmessage = () => { const r = (${SYNTH.toString()})(); self.postMessage(r, [r.left.buffer, r.right.buffer]); };`;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      const w = new Worker(url);
      w.onmessage = (e) => { w.terminate(); URL.revokeObjectURL(url); resolve(e.data); };
      w.onerror = () => { w.terminate(); direct(); };
      w.postMessage(0);
    } catch (e) { direct(); }
  });
  return soundtrackPromise;
}

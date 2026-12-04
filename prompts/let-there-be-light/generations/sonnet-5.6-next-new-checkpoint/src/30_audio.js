// ---------------------------------------------------------------- score and sound design, synthesised from nothing
// 48 kHz stereo, 60 s, 120 BPM with a two-beat pickup: every odd second is a downbeat. Pure function of the program.
const AUDIO = (() => {
  const SR = 48000, N = SR * 60;
  const idx = t => Math.round(t * SR);
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function Bus() { return { L: new Float32Array(N), R: new Float32Array(N) }; }
  let music, hall, room, keys, keyRoom;

  // write a mono voice into the mix. fn(localTime, i) -> sample
  function voice(t0, dur, fn, o = {}) {
    const a = idx(t0), n = Math.min(idx(dur), N - a);
    if (n <= 0 || a < 0) return;
    const gain = o.gain ?? 1, pan = o.pan ?? 0, hs = o.hall ?? 0, rs = o.room ?? 0;
    const dyn = typeof pan === 'function';
    let gl = Math.cos((dyn ? 0 : pan + 1) * Math.PI / 4), gr = Math.sin((dyn ? 0 : pan + 1) * Math.PI / 4);
    const bus = o.bus || music;
    const rb = o.bus === keys ? keyRoom : room;
    const fade = Math.min(96, n >> 2);
    for (let i = 0; i < n; i++) {
      if (dyn && (i & 63) === 0) { const p = clamp(pan(i / SR), -1, 1); gl = Math.cos((p + 1) * Math.PI / 4); gr = Math.sin((p + 1) * Math.PI / 4); }
      let s = fn(i / SR, i) * gain;
      if (i > n - fade) s *= (n - i) / fade;
      const j = a + i, l = s * gl, r = s * gr;
      bus.L[j] += l; bus.R[j] += r;
      if (hs) { hall.L[j] += l * hs; hall.R[j] += r * hs; }
      if (rs) { rb.L[j] += l * rs; rb.R[j] += r * rs; }
    }
  }

  // ------------------------------------------------ building blocks
  class Biquad {
    constructor() { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = 0; }
    set(type, f, q) {
      const w = 2 * Math.PI * clamp(f, 10, SR * 0.45) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
      let b0, b1, b2; const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
      if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
      else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
      else if (type === 'ls') { // low shelf, q is the gain in dB
        const A = Math.pow(10, q / 40), c2 = 2 * Math.sqrt(A) * s / Math.SQRT2;
        const d0 = A + 1 + (A - 1) * c + c2;
        this.b0 = A * (A + 1 - (A - 1) * c + c2) / d0; this.b1 = 2 * A * (A - 1 - (A + 1) * c) / d0; this.b2 = A * (A + 1 - (A - 1) * c - c2) / d0;
        this.a1 = -2 * (A - 1 + (A + 1) * c) / d0; this.a2 = (A + 1 + (A - 1) * c - c2) / d0;
        return this;
      }
      else { b0 = al; b1 = 0; b2 = -al; }
      this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
      return this;
    }
    run(x) {
      const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
      this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
      return y;
    }
  }
  const bq = (type, f, q = 0.707) => new Biquad().set(type, f, q);
  const white = seed => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 2147483648 - 1; }; };
  const brown = seed => { const w = white(seed); let v = 0; return () => { v = (v + 0.035 * w()) * 0.998; return v * 3.2; }; };
  // band-limited sawtooth (polyBLEP)
  const saw = phase0 => {
    let p = phase0 % 1;
    return f => {
      const dt = f / SR;
      p += dt; if (p >= 1) p -= 1;
      let v = 2 * p - 1;
      if (p < dt) { const x = p / dt; v -= x + x - x * x - 1; } else if (p > 1 - dt) { const x = (p - 1) / dt; v -= x * x + x + x + 1; }
      return v;
    };
  };
  const ar = (t, a, hold, r) => t < a ? t / a : t < a + hold ? 1 : Math.max(0, 1 - (t - a - hold) / r);
  const line = pts => t => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
    return pts[pts.length - 1][1];
  };

  // ------------------------------------------------ keys (from the same strings the picture types)
  function keyClick(e, k) {
    const rng = mulberry32(7000 + k);
    const w = white(31 + k);
    const kind = e.kind;
    const heavy = kind === 'enter', back = kind === 'back', space = kind === 'space', sel = kind === 'select';
    const f1 = (heavy ? 1500 : back ? 2900 : space ? 1900 : 2500) * (0.9 + 0.22 * rng());
    const f2 = (heavy ? 95 : space ? 130 : 180) * (0.92 + 0.16 * rng());
    const hp = bq('bp', (heavy ? 2600 : 3900) * (0.85 + 0.3 * rng()), 1.1);
    const g = (heavy ? 1.0 : back ? 0.55 : 0.62) * (0.85 + 0.3 * rng());
    const pan = (rng() - 0.5) * 0.3;
    const click = (t, off) => {
      const u = t - off;
      if (u < 0) return 0;
      return hp.run(w()) * Math.exp(-u / 0.0022) * 1.5 + Math.sin(TAU * f1 * u) * Math.exp(-u / 0.0048) * 0.35 + Math.sin(TAU * f2 * u) * Math.exp(-u / (heavy ? 0.034 : 0.014)) * (heavy ? 1.0 : 0.55);
    };
    voice(e.t, heavy ? 0.22 : 0.09, t => sel ? click(t, 0) * 0.45 + (t > 0.05 ? Math.sin(TAU * 3300 * (t - 0.05)) * Math.exp(-(t - 0.05) / 0.006) * 0.25 : 0) : click(t, 0) + (heavy ? click(t, 0.045) * 0.3 : 0),
      { gain: g * 0.30, pan, bus: keys, room: 0.16 });
  }

  // ------------------------------------------------ instruments
  function braam(t0, midi, dur, gain, o = {}) {
    for (const side of [-1, 1]) {
      const os = [-11, -4, 3, 9].map((c, i) => saw(0.13 * i + (side > 0 ? 0.4 : 0)));
      const sub = saw(0.25);
      const det = [-11, -4, 3, 9].map(c => Math.pow(2, (c + side * 2.5) / 1200));
      const f = mtof(midi);
      const lp = bq('lp', 200, 0.9);
      voice(t0, dur, (t, i) => {
        if ((i & 31) === 0) lp.set('lp', 140 + 2600 * Math.min(1, t / 0.09) * Math.exp(-t / (dur * 0.34)) + 260, 1.1);
        let s = 0;
        for (let k = 0; k < 4; k++) s += os[k](f * det[k]);
        s += sub(f * 0.5) * 1.6 + os[0](0) * 0;
        s = Math.tanh(lp.run(s * 0.34) * 2.4);
        return s * Math.min(1, t / 0.025) * Math.pow(Math.max(0, 1 - t / dur), 1.3);
      }, { gain: gain * 0.62, pan: side * 0.55, hall: o.hall ?? 0.35 });
    }
  }
  function subDrop(t0, f0, f1, dur, gain) {
    let ph = 0;
    voice(t0, dur, t => { const f = f1 + (f0 - f1) * Math.exp(-t / (dur * 0.22)); ph += f / SR; return Math.tanh(Math.sin(TAU * ph) * 1.5) * Math.min(1, t / 0.006) * Math.pow(Math.max(0, 1 - t / dur), 1.5); }, { gain, hall: 0.08 });
  }
  function whoosh(t0, dur, peak, freqs, gain, o = {}) {
    const w = white(o.seed ?? 5), bp = bq('bp', freqs[0], o.q ?? 1.1), bp2 = bq('bp', freqs[0] * 0.5, 0.8);
    const f = line([[0, freqs[0]], [peak, freqs[1]], [dur, freqs[2]]]);
    voice(t0, dur, (t, i) => {
      if ((i & 31) === 0) { const x = f(t); bp.set('bp', x, o.q ?? 1.1); bp2.set('bp', x * 0.42, 0.8); }
      const e = t < peak ? Math.pow(t / peak, o.rise ?? 2.4) : Math.pow(Math.max(0, 1 - (t - peak) / (dur - peak)), o.fall ?? 2.0);
      const n = w();
      return (bp.run(n) * 1.8 + bp2.run(n) * 1.2) * e;
    }, { gain, pan: o.pan ?? 0, hall: o.hall ?? 0.25 });
  }
  function noiseBed(t0, t1, ampFn, type, freqFn, q, gain, o = {}) {
    for (const side of [-1, 1]) {
      const w = (o.brown ? brown : white)((o.seed ?? 17) + side * 3);
      const f = bq(type, typeof freqFn === 'function' ? freqFn(t0) : freqFn, q);
      voice(t0, t1 - t0, (t, i) => {
        if (typeof freqFn === 'function' && (i & 63) === 0) f.set(type, freqFn(t0 + t) * (1 + side * 0.04), q);
        return f.run(w()) * ampFn(t0 + t);
      }, { gain, pan: side * (o.width ?? 0.8), hall: o.hall ?? 0.05 });
    }
  }
  function thunder(t0, power, pan, seed) {
    const w = white(seed), b = brown(seed + 1), rng = mulberry32(seed);
    const hp = bq('hp', 900, 0.7), lp = bq('lp', 320, 0.8), lp2 = bq('lp', 90, 1.2);
    const bursts = [0, 0.012 + rng() * 0.02, 0.04 + rng() * 0.05, 0.12 + rng() * 0.08];
    const rolls = Array.from({ length: 7 }, (_, k) => ({ t: 0.1 + k * 0.28 + rng() * 0.2, a: 0.4 + rng() }));
    voice(t0, 2.8, t => {
      let crack = 0;
      for (const u of bursts) if (t >= u) crack += Math.exp(-(t - u) / 0.016);
      let roll = Math.exp(-t / 0.75);
      for (const r of rolls) if (t >= r.t) roll += r.a * 0.42 * Math.exp(-(t - r.t) / 0.17);
      const n = b();
      return hp.run(w()) * crack * 0.55 + (lp.run(n) * 0.9 + lp2.run(n) * 1.7) * roll * 0.85;
    }, { gain: power * 0.5, pan, hall: 0.3 });
  }
  function taiko(t0, vel, pan = 0, pitch = 1) {
    let ph = 0;
    const w = white(Math.round(t0 * 1000) + 7), bp = bq('bp', 210 * pitch, 1.3), skin = bq('lp', 1800, 0.7);
    voice(t0, 1.1, t => {
      const f = (46 + 62 * Math.exp(-t / 0.035)) * pitch; ph += f / SR;
      const body = Math.tanh(Math.sin(TAU * ph) * 1.8) * Math.exp(-t / 0.34);
      const n = w();
      return body + bp.run(n) * Math.exp(-t / 0.07) * 1.2 + skin.run(n) * Math.exp(-t / 0.008) * 0.8;
    }, { gain: vel * 0.5, pan, hall: 0.28 });
  }
  function ostinato(t0, t1) {
    const pat = [36, 36, 39, 36, 43, 36, 44, 43];
    let k = 0;
    for (let t = t0; t < t1 - 0.01; t += 0.25, k++) {
      const m = pat[k % 8], a = saw(0), b = saw(0.5), lp = bq('lp', 500, 2.2);
      const grow = smooth(t0, t0 + 3, t);
      voice(t, 0.34, (u, i) => {
        if ((i & 31) === 0) lp.set('lp', 170 + (700 + 900 * grow) * Math.exp(-u / 0.07), 2.0);
        return lp.run(a(mtof(m) * 1.003) + b(mtof(m) * 0.997)) * Math.min(1, u / 0.004) * Math.exp(-u / 0.14);
      }, { gain: 0.10 + 0.07 * grow, pan: k % 2 ? 0.18 : -0.18, hall: 0.18 });
    }
  }
  // string section: detuned saws with vibrato
  function strings(notes, t0, dur, gain, o = {}) {
    const att = o.attack ?? 0.35, rel = o.release ?? 0.6;
    notes.forEach((m, n) => {
      for (const side of [-1, 1]) {
        const os = [saw(0.11 * n), saw(0.37 + 0.11 * n), saw(0.71)];
        const lp = bq('lp', o.cut ?? 2600, 0.6), hp = bq('hp', 120, 0.7);
        const vr = 4.6 + 0.35 * n + side * 0.2;
        voice(t0, dur + rel, t => {
          const v = 1 + 0.0042 * Math.sin(TAU * vr * t + n + side);
          const f = mtof(m) * v;
          const s = os[0](f * (1 + 0.0035 * side)) + os[1](f * 0.9958) + os[2](f * 1.0046);
          return hp.run(lp.run(s)) * ar(t, att, Math.max(0, dur - att), rel);
        }, { gain: gain * 0.055, pan: side * (0.3 + 0.1 * n), hall: o.hall ?? 0.45 });
      }
    });
  }
  function organ(notes, t0, dur, gain) {
    const draw = [[0.5, 0.55], [1, 1], [2, 0.7], [3, 0.35], [4, 0.45], [6, 0.18], [8, 0.2]];
    notes.forEach((m, n) => {
      const f = mtof(m);
      voice(t0, dur + 0.5, t => {
        let s = 0;
        for (let k = 0; k < draw.length; k++) s += draw[k][1] * (Math.sin(TAU * f * draw[k][0] * t) + 0.5 * Math.sin(TAU * f * draw[k][0] * 1.0026 * t + k));
        return s * ar(t, 0.14, Math.max(0, dur - 0.14), 0.5) * (1 + 0.05 * Math.sin(TAU * 5.7 * t));
      }, { gain: gain * 0.028, pan: (n % 2 ? 1 : -1) * 0.25 * Math.min(1, n), hall: 0.5 });
    });
  }
  // formant choir: glottal saws through three resonances per vowel
  const VOWELS = { ah: [[760, 1.0], [1180, 0.62], [2750, 0.24]], oh: [[470, 1.0], [820, 0.55], [2700, 0.12]], oo: [[340, 1.0], [640, 0.28], [2500, 0.07]] };
  function choirBuffer(notes, dur, vowel, o = {}) {
    const att = o.attack ?? 0.5, rel = o.release ?? 0.8, n = idx(dur + rel);
    const out = [new Float32Array(n), new Float32Array(n)];
    for (let side = 0; side < 2; side++) {
      const src = new Float32Array(n);
      notes.forEach((m, k) => {
        for (let v = 0; v < 3; v++) {
          const os = saw((k * 3 + v + side * 5) * 0.137);
          const rng = mulberry32(900 + k * 31 + v * 7 + side * 101);
          const cents = (rng() - 0.5) * 22, vr = 4.4 + rng() * 1.6, ph = rng() * TAU, vd = 0.006 + 0.005 * rng();
          const f = mtof(m) * Math.pow(2, cents / 1200);
          const glide = o.glide;
          for (let i = 0; i < n; i++) {
            const t = i / SR;
            const vib = 1 + vd * Math.min(1, t / 0.6) * Math.sin(TAU * vr * t + ph);
            src[i] += os(f * vib * (glide ? glide(t) : 1));
          }
        }
      });
      const bands = VOWELS[vowel].map(([f, g]) => ({ f: bq('bp', f * (1 + (side ? 0.02 : -0.02)), f / 90), g }));
      const air = white(40 + side), airF = bq('bp', 3200, 0.8);
      const norm = 1 / Math.sqrt(notes.length * 3);
      for (let i = 0; i < n; i++) {
        const t = i / SR, s = src[i] * norm;
        let y = 0;
        for (const b of bands) y += b.f.run(s) * b.g;
        y += airF.run(air()) * 0.035 + s * 0.015;
        out[side][i] = y * ar(t, att, Math.max(0, dur - att), rel);
      }
    }
    return out;
  }
  function choir(notes, t0, dur, vowel, gain, o = {}) {
    const [l, r] = choirBuffer(notes, dur, vowel, o);
    const d = (l.length) / SR;
    voice(t0, d, (t, i) => l[i] || 0, { gain: gain * 0.9, pan: -0.7, hall: o.hall ?? 0.55 });
    voice(t0, d, (t, i) => r[i] || 0, { gain: gain * 0.9, pan: 0.7, hall: o.hall ?? 0.55 });
  }
  function horn(m, t0, dur, gain, pan = 0) {
    const a = saw(0), b = saw(0.31), lp = bq('lp', 600, 0.8);
    voice(t0, dur + 0.25, (t, i) => {
      if ((i & 63) === 0) lp.set('lp', mtof(m) * (1.2 + 3.2 * Math.min(1, t / 0.12) * (0.7 + 0.3 * Math.exp(-t / 0.5))), 0.9);
      const f = mtof(m) * (1 + 0.003 * Math.sin(TAU * 5.1 * t) * Math.min(1, t / 0.4));
      return lp.run(a(f * 1.002) + b(f * 0.998)) * ar(t, 0.06, Math.max(0, dur - 0.06), 0.25);
    }, { gain: gain * 0.12, pan, hall: 0.4 });
  }
  function bell(t0, m, gain, pan = 0, dec = 2.2) {
    const f = mtof(m);
    const P = [[1, 1, 1], [2.756, 0.55, 0.55], [5.404, 0.28, 0.32], [8.933, 0.13, 0.2], [2.001, 0.3, 0.8]];
    voice(t0, dec * 1.6, t => {
      let s = 0;
      for (const [r, a, d] of P) if (f * r < 16000) s += a * Math.sin(TAU * f * r * t + 1.4 * Math.sin(TAU * f * r * 2.005 * t) * Math.exp(-t / 0.05)) * Math.exp(-t / (dec * d * 0.5));
      return s * Math.min(1, t / 0.002);
    }, { gain: gain * 0.09, pan, hall: 0.6 });
  }
  function drone(t0, t1, freqFn, ampFn, gain) {
    let p = 0, p2 = 0;
    voice(t0, t1 - t0, t => {
      const f = freqFn(t0 + t); p += f / SR; p2 += f * 1.004 / SR;
      return Math.tanh((Math.sin(TAU * p) + 0.45 * Math.sin(TAU * p2 * 2) + 0.18 * Math.sin(TAU * p * 3)) * 1.25) * ampFn(t0 + t);
    }, { gain, hall: 0.06 });
  }
  // stick-slip grinding of broken rock
  function grind(t0, dur, gain, seed) {
    const rng = mulberry32(seed), w = white(seed + 3);
    const bands = [bq('bp', 130, 5), bq('bp', 310, 7), bq('bp', 760, 6), bq('bp', 1700, 4)];
    let next = 0, env = 0, amp = 0, decay = 0.02;
    voice(t0, dur, t => {
      if (t >= next) { next = t + 0.006 + rng() * rng() * 0.07; amp = 0.3 + rng() * rng() * 2.4; env = amp; decay = 0.006 + rng() * 0.045; }
      env *= Math.exp(-1 / (decay * SR));
      const x = w() * env;
      let s = 0;
      for (let k = 0; k < bands.length; k++) s += bands[k].run(x) * (k === 0 ? 3.2 : k === 1 ? 2.2 : k === 2 ? 1.2 : 0.6);
      return Math.tanh(s) * Math.min(1, t / 0.05) * Math.pow(Math.max(0, 1 - t / dur), 0.7);
    }, { gain, pan: t => Math.sin(t * 2.1) * 0.3, hall: 0.35 });
  }
  function explosion(t0, gain, dur, seed) {
    for (const side of [-1, 1]) {
      const w = white(seed + side), b = brown(seed + 9 + side), lp = bq('lp', 12000, 0.7), lp2 = bq('lp', 140, 1.0);
      voice(t0, dur, (t, i) => {
        if ((i & 63) === 0) lp.set('lp', 160 + 11000 * Math.exp(-t / 0.22), 0.7);
        return Math.tanh((lp.run(w()) * 1.1 * Math.exp(-t / 0.55) + lp2.run(b()) * 2.6 * Math.exp(-t / (dur * 0.34))) * 1.4) * Math.min(1, t / 0.003);
      }, { gain, pan: side * 0.7, hall: 0.55 });
    }
  }
  // Shepard–Risset: octave partials rising for ever under a fixed spectral envelope
  function shepard(t0, t1, gain) {
    const K = 9;
    for (const side of [-1, 1]) {
      const ph = new Float64Array(K), ph2 = new Float64Array(K);
      voice(t0, t1 - t0, t => {
        const x = t * 0.16 + (side > 0 ? 0.006 : 0);
        const frac = x - Math.floor(x);
        let s = 0;
        for (let k = 0; k < K; k++) {
          const oct = k + frac;
          const f = 24 * Math.pow(2, oct);
          const a = Math.exp(-Math.pow((oct - 4.4) / 1.7, 2));
          ph[k] += f / SR; ph2[k] += f * 1.498 / SR;
          s += a * (Math.sin(TAU * ph[k]) + 0.22 * Math.sin(TAU * ph[k] * 2) + 0.20 * Math.sin(TAU * ph2[k]));
        }
        // the partials wrap from the top back to the bottom: reorder the phases with them
        const x1 = (t + 1 / SR) * 0.16 + (side > 0 ? 0.006 : 0);
        if (Math.floor(x1) !== Math.floor(x)) {
          for (let k = K - 1; k > 0; k--) { ph[k] = ph[k - 1]; ph2[k] = ph2[k - 1]; }
          ph[0] = 0; ph2[0] = 0;
        }
        const T = t0 + t;
        return s * smooth(t0, t0 + 0.8, T) * (1 - smooth(t1 - 1.6, t1, T));
      }, { gain: gain * 0.1, pan: side * 0.6, hall: 0.35 });
    }
  }
  function shimmer(t0, t1, base, ampFn, gain, seed) {
    const rng = mulberry32(seed);
    for (let k = 0; k < 14; k++) {
      const m = base + [0, 7, 12, 14, 19, 24, 26][k % 7] + (rng() - 0.5) * 0.2;
      const f = mtof(m), r = 0.7 + rng() * 5, ph = rng() * TAU;
      voice(t0, t1 - t0, t => Math.sin(TAU * f * t + ph) * Math.pow(0.5 + 0.5 * Math.sin(TAU * r * t + ph * 3), 3) * ampFn(t0 + t), { gain: gain * 0.018, pan: rng() * 1.8 - 0.9, hall: 0.6 });
    }
  }

  // ------------------------------------------------ reverbs: 8-line feedback delay networks
  function reverb(send, rt60, predelay, damp, size) {
    const lens = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map(x => Math.round(x * size) | 1);
    const out = Bus();
    const buf = lens.map(l => new Float32Array(l)), pos = new Int32Array(8), lpS = new Float64Array(8);
    const g = lens.map(l => Math.pow(10, -3 * l / (rt60 * SR)));
    const pre = idx(predelay);
    const v = new Float64Array(8);
    for (let i = 0; i < N; i++) {
      const j = i - pre;
      const il = j >= 0 ? send.L[j] : 0, ir = j >= 0 ? send.R[j] : 0;
      for (let k = 0; k < 8; k++) { const y = buf[k][pos[k]]; lpS[k] = y * (1 - damp) + lpS[k] * damp; v[k] = lpS[k] * g[k]; }
      out.L[i] = (v[0] - v[2] + v[4] - v[6]) * 0.5; out.R[i] = (v[1] - v[3] + v[5] - v[7]) * 0.5;
      // fast Hadamard
      for (let h = 1; h < 8; h <<= 1) for (let a = 0; a < 8; a += h << 1) for (let b = a; b < a + h; b++) { const x = v[b], y = v[b + h]; v[b] = x + y; v[b + h] = x - y; }
      for (let k = 0; k < 8; k++) { buf[k][pos[k]] = v[k] * 0.35355339 + (k & 1 ? ir : il) * 0.5; if (++pos[k] === lens[k]) pos[k] = 0; }
    }
    return out;
  }

  // ------------------------------------------------ the two set pieces have buses and halls of their own
  // Each layer is mixed through a window that closes again, so nothing of it, tails included, reaches the rest.
  let waveFx, novaFx;
  const Layer = () => ({ dry: Bus(), send: Bus() });
  function into(layer, fn) {
    const m = music, h = hall;
    music = layer.dry; hall = layer.send;
    fn();
    music = m; hall = h;
  }
  const WAVE_WIN = t => smooth(4.9, 5.0, t) * (1 - smooth(10.85, 11.35, t));
  const NOVA_WIN = t => smooth(26.93, 27.0, t) * (1 - smooth(34.45, 35.45, t));
  const WAVE_CLIP = 1.7, NOVA_CLIP = 2.1; // soft ceilings of the two layers, before the master gain
  const DET_CEIL = 0.80, DET_DRIVE = 1.25, HIT_DRIVE = 1.15;
  // the water leaves a little room under every drum stroke, so that the groove stays in front of the roar
  const DRUMS = [[0, 1.0], [0.75, 0.55], [1.0, 0.8], [1.5, 0.45], [1.75, 0.65]];
  const SLAMS = [7.0, 7.75, 9.0]; // where the water lands with the drum it must not step back
  const DRUM_TIMES = [0, 1, 2].flatMap(bar => DRUMS.map(([o]) => 5.0 + bar * 2 + o)).filter(t => !SLAMS.includes(t));
  const drumDuck = t => {
    let d = 0;
    for (const h of DRUM_TIMES) if (t >= h - 0.004 && t < h + 0.3) d = Math.max(d, Math.min(1, (t - h + 0.004) / 0.004) * Math.exp(-Math.max(0, t - h) / 0.085));
    return 1 - 0.24 * d;
  };
  // inside the barrel: 6.8 s until the burst at 8.6
  const inTube = t => smooth(6.5, 6.95, t) * (1 - smooth(8.56, 8.64, t));

  // ------------------------------------------------ water
  // white water: noise between two moving corners, its level broken into thousands of little collapses
  function surf(t0, t1, ampFn, hpFn, lpFn, gain, o = {}) {
    const seed = o.seed ?? 801, width = o.width ?? 0.8, at = o.at ?? 0;
    for (const side of [-1, 1]) {
      const w = white(seed + side * 7), rng = mulberry32(seed * 13 + side + 5);
      const hp = bq('hp', hpFn(t0), 0.7), lp = bq('lp', lpFn(t0), 0.7);
      let g = 1, target = 1, next = 0;
      const rough = o.rough ?? 1.0;
      voice(t0, t1 - t0, (t, i) => {
        if ((i & 63) === 0) { hp.set('hp', hpFn(t0 + t), 0.7); lp.set('lp', lpFn(t0 + t) * (1 + 0.06 * side), 0.7); }
        if (t >= next) { next = t + 0.004 + rng() * rng() * 0.05; target = 1 + rough * (rng() * rng() * 2.0 - 0.65); }
        g += (target - g) * 0.006;
        return lp.run(hp.run(w())) * g * ampFn(t0 + t);
      }, { gain, pan: clamp(at + side * width, -1, 1), hall: o.hall ?? 0.15 });
    }
  }
  // a wall of water landing: the deep body, the thud of displaced water and the splash over it
  function slam(t0, power, pan, seed, bright = 7500, tail = 0.27) {
    let ph = 0;
    voice(t0, 1.5, t => {
      const f = 31 + 82 * Math.exp(-t / 0.085); ph += f / SR;
      return Math.tanh(Math.sin(TAU * ph) * 2.4) * Math.min(1, t / 0.004) * Math.exp(-t / 0.36);
    }, { gain: power * 0.42, pan: pan * 0.3, hall: 0.14 });
    for (const side of [-1, 1]) {
      const w = white(seed + side), b = brown(seed + 7 + side), lp = bq('lp', bright, 0.7), low = bq('lp', 260, 0.9);
      voice(t0, 1.7, (t, i) => {
        if ((i & 63) === 0) lp.set('lp', 420 + bright * Math.exp(-t / (tail * 0.9)), 0.7);
        return Math.tanh(lp.run(w()) * 2.3 * Math.exp(-t / tail) + low.run(b()) * 2.4 * Math.exp(-t / 0.42)) * Math.min(1, t / 0.005);
      }, { gain: power * 0.56, pan: clamp(pan + side * 0.5, -1, 1), hall: 0.32 });
    }
  }
  // the barrel as a resonator: its modes lie on the A-flat chord that sounds under it
  function tubeModes(t0, t1, ampFn, gain) {
    [[51.9, 0.85, 12], [77.8, 0.8, 14], [103.8, 1.0, 16], [155.6, 0.85, 18], [207.7, 0.6, 20], [311.1, 0.42, 22]].forEach(([f, a, q], k) => {
      q *= 1.7; // long ringing: a pitch, not a rumble
      const w = white(870 + k * 3), r = bq('bp', f, q);
      const comp = Math.sqrt(24000 * q / f) * 0.5;
      voice(t0, t1 - t0, (t, i) => {
        // the pipe breathes, and tightens as the opening comes up
        if ((i & 63) === 0) r.set('bp', f * (1 + 0.025 * Math.sin(TAU * (0.9 + 0.23 * k) * t + k) + 0.09 * smooth(7.9, 8.6, t0 + t)), q);
        return r.run(w()) * comp * ampFn(t0 + t);
      }, { gain: gain * a, pan: (k % 2 ? 1 : -1) * 0.07 * k, hall: 0.22 });
    });
  }
  // the hollow colour of an enclosed space: noise in a recirculating delay whose pitch climbs toward the exit
  function pipe(t0, t1, ampFn, delayFn, fb, gain, seed) {
    for (const side of [-1, 1]) {
      const b = brown(seed + side), w = white(seed + 11 + side), lp = bq('lp', 1100, 0.7), hp = bq('hp', 70, 0.7);
      const buf = new Float32Array(4096);
      let pos = 0;
      voice(t0, t1 - t0, t => {
        const x = hp.run(lp.run(b() * 0.8 + w() * 0.45));
        let r = pos - delayFn(t0 + t) * (1 + 0.012 * side) * SR; if (r < 0) r += 4096;
        const i0 = r | 0, fr = r - i0;
        const y = x + fb * (buf[i0 & 4095] * (1 - fr) + buf[(i0 + 1) & 4095] * fr);
        buf[pos] = y; pos = (pos + 1) & 4095;
        return y * Math.sqrt(1 - fb * fb) * ampFn(t0 + t);
      }, { gain, pan: side * 0.65, hall: 0.2 });
    }
  }
  // the spit: the air trapped in the barrel leaves through the opening, and takes the spray with it
  function spit(t0) {
    for (const side of [-1, 1]) {
      const w = white(881 + side), bp = bq('bp', 900, 0.8), hp = bq('hp', 450, 0.7);
      voice(t0, 1.5, (t, i) => {
        if ((i & 31) === 0) bp.set('bp', 900 + 4600 * Math.min(1, t / 0.16) * Math.exp(-t / 0.9), 0.8);
        const n = w();
        return Math.tanh((hp.run(n) * 0.7 + bp.run(n) * 2.2) * 1.6) * Math.min(1, t / 0.006) * (t < 0.11 ? 1 : Math.exp(-(t - 0.11) / 0.27));
      }, { gain: 0.40, pan: side * 0.85, hall: 0.35 });
    }
    let ph = 0;
    voice(t0, 0.55, t => { const f = 40 + 110 * Math.exp(-t / 0.06); ph += f / SR; return Math.sin(TAU * ph) * Math.min(1, t / 0.003) * Math.exp(-t / 0.15); }, { gain: 0.6, hall: 0.15 });
    const rng = mulberry32(883);
    for (let k = 0; k < 170; k++) {
      const u = Math.pow(rng(), 1.8) * 1.25;
      const w = white(890 + k), bp = bq('bp', 2800 + 6500 * rng(), 5), dec = 0.0015 + 0.006 * rng();
      voice(t0 + 0.02 + u, dec * 5, t => bp.run(w()) * Math.exp(-t / dec), { gain: 0.32 * Math.exp(-u / 0.55) * (0.4 + rng()), pan: rng() * 1.9 - 0.95, hall: 0.25 });
    }
  }

  // ------------------------------------------------ 5-11 s: the sixty-metre breaker
  function composeWave() {
    // 5.0-6.8 two great swells heave up under the camera
    const heave = line([[4.9, 0], [5.05, 0.4], [5.55, 1.0], [5.85, 0.5], [6.35, 1.2], [6.8, 0.85], [7.0, 0.65], [8.5, 0.6], [9.1, 0.35], [10.2, 0]]);
    noiseBed(4.9, 10.2, t => heave(t) * (1 - 0.55 * inTube(t)), 'lp',
      line([[4.9, 130], [5.55, 380], [5.85, 190], [6.35, 520], [7.0, 260], [8.6, 220], [10.2, 80]]), 1.1, 0.33, { brown: true, seed: 801, width: 0.7, hall: 0.12 });
    drone(4.95, 7.1, line([[4.95, 34], [5.55, 56], [5.9, 41], [6.55, 66], [7.1, 35]]), line([[4.95, 0], [5.3, 0.6], [5.55, 0.9], [5.9, 0.55], [6.5, 1.0], [7.1, 0]]), 0.22);
    // the crest: rising and brightening, muffled once we are inside, wide open at the burst, then falling away below
    surf(5.0, 10.3,
      line([[5.0, 0], [5.2, 0.30], [5.55, 0.55], [5.9, 0.44], [6.2, 0.8], [6.75, 0.95], [6.97, 0.65], [7.03, 1.15], [8.3, 1.1], [8.55, 1.2], [8.66, 1.15], [9.0, 0.70], [9.5, 0.34], [10.3, 0]]),
      line([[5.0, 350], [6.8, 190], [8.5, 230], [8.65, 320], [10.3, 130]]),
      line([[5.0, 2600], [6.2, 7500], [6.7, 6500], [7.05, 1900], [8.0, 2100], [8.45, 3400], [8.62, 12000], [9.0, 4800], [9.5, 1500], [10.3, 260]]),
      0.80, { seed: 811, width: 0.75, hall: 0.2 });
    // spindrift torn off the top
    surf(5.0, 9.6, line([[5.0, 0], [5.5, 0.22], [5.9, 0.15], [6.25, 0.65], [6.65, 0.85], [6.95, 0.22], [8.4, 0.18], [8.66, 0.9], [9.0, 0.4], [9.6, 0]]),
      () => 4200, () => 14000, 0.19, { seed: 821, width: 0.95, rough: 1.4, hall: 0.2 });
    // 6.15 the lip pitches: its note drops as it comes down, on the right, and lands on the downbeat
    whoosh(6.15, 1.2, 0.85, [2800, 760, 200], 0.95, { rise: 1.4, fall: 1.7, pan: 0.5, seed: 831, q: 0.7, hall: 0.2 });
    slam(6.5, 0.6, 0.6, 841);
    slam(7.0, 1.85, 0.15, 843, 10000, 0.42);
    slam(7.75, 0.7, 0.65, 845, 4500);
    // 6.8-8.6 inside the tube
    tubeModes(6.45, 8.7, t => inTube(t) * (0.9 + 0.2 * smooth(8.1, 8.55, t)), 0.68);
    pipe(6.45, 8.7, t => inTube(t) * (0.9 + 0.28 * smooth(8.0, 8.55, t)), line([[6.45, 1 / 92], [7.2, 1 / 104], [8.0, 1 / 112], [8.55, 1 / 176]]), 0.91, 0.58, 861);
    // the curtain falling beside us, on the right
    surf(6.7, 8.62, t => smooth(6.7, 7.0, t) * (1 - smooth(8.5, 8.62, t)) * (0.8 + 0.2 * Math.sin(TAU * 2 * t)), () => 2000, () => 7000, 0.22, { seed: 851, at: 0.68, width: 0.28, rough: 1.6 });
    // 8.0 threading the lip: right to left, close
    whoosh(7.72, 0.72, 0.28, [480, 4800, 650], 0.62, { pan: u => 0.85 - 1.8 * clamp(u / 0.62), seed: 853, q: 0.9, rise: 2.6, fall: 1.5, hall: 0.15 });
    surf(7.97, 8.25, t => Math.min(1, (t - 7.97) / 0.015) * Math.exp(-(t - 7.97) / 0.07), () => 1800, () => 9500, 0.55, { seed: 855, width: 0.6, rough: 1.8 });
    // the pressure builds, and 8.6 it bursts out
    whoosh(8.18, 0.44, 0.42, [130, 800, 800], 0.55, { rise: 3.0, fall: 1.0, seed: 857, q: 0.8, hall: 0.1 });
    spit(8.6);
    // seen from above: the whole wave comes down, far below, on the next downbeat
    slam(9.0, 0.55, -0.15, 847, 1300);
    // climbing: the air rushes, the cloud closes over, and then there is only a thin calm sky
    whoosh(8.75, 2.1, 1.0, [260, 1500, 420], 0.30, { seed: 863, hall: 0.4 });
    noiseBed(9.65, 10.85, t => ar(t - 9.65, 0.5, 0.08, 0.6), 'lp', 620, 0.8, 0.13, { seed: 865, hall: 0.2 });
    surf(10.25, 11.3, line([[10.25, 0], [10.7, 1.0], [11.3, 0]]), () => 5200, () => 9000, 0.022, { seed: 867, width: 0.9, rough: 0.3, hall: 0.3 });
  }

  // ------------------------------------------------ 27-35 s: the star, its collapse, the supernova, the shock
  const SUCK_END = 29.455;
  function composeNova() {
    // 27.0 the mass arrives: heard at once
    subDrop(27.0, 100, 26, 1.8, 0.7);
    braam(27.0, 24, 1.9, 0.40);
    explosion(27.0, 0.17, 1.4, 901);
    // the furnace: a roar underneath and a blue-white crackle on top, both growing
    const burn = t => (t < 29.0 ? 0.34 + 1.05 * Math.pow(clamp((t - 27) / 2), 1.5) : Math.max(0, 1 - (t - 29.0) / 0.09)) * Math.min(1, (t - 27) / 0.05);
    noiseBed(27.0, 29.1, burn, 'lp', t => 220 + 900 * Math.pow(clamp((t - 27) / 2), 2), 0.9, 0.30, { brown: true, seed: 903, hall: 0.2 });
    surf(27.0, 29.1, burn, t => 1500 + 1500 * clamp((t - 27) / 2), t => 4500 + 8000 * clamp((t - 27) / 2), 0.085, { seed: 905, width: 0.9, rough: 2.2, hall: 0.25 });
    // two thin high tones climbing and shivering faster and faster
    for (const side of [-1, 1]) {
      let p = 0, trem = 0;
      voice(27.0, 2.08, t => {
        const u = clamp(t / 2);
        p += 1244.5 * (side > 0 ? 1.0595 : 1) * Math.pow(2, 0.75 * u * u) / SR;
        trem += (5 + 20 * u * u) / SR;
        return Math.sin(TAU * p) * (0.65 + 0.35 * Math.sin(TAU * trem)) * (0.22 + 0.78 * u * u) * Math.min(1, t / 0.08) * (t < 2 ? 1 : Math.max(0, 1 - (t - 2) / 0.08));
      }, { gain: 0.030, pan: side * 0.6, hall: 0.4 });
    }
    // the dread cluster, creeping upward; at 29.0 the same voices are dragged down and inward
    for (const [k, m] of [[0, 36], [1, 37], [2, 42], [3, 43], [4, 49], [5, 50]]) {
      const a = saw(0.1 * k), b = saw(0.55), lp = bq('lp', 300, 1.4);
      const pan = (k % 2 ? 1 : -1) * (0.2 + 0.12 * k);
      voice(27.0, SUCK_END - 27.0, (t, i) => {
        const T = 27 + t, pull = clamp((T - 29) / (SUCK_END - 29));
        if ((i & 63) === 0) lp.set('lp', T < 29 ? 380 + 3100 * Math.pow(t / 2, 2) : 430 + 3050 * Math.pow(1 - pull, 1.3), 1.4);
        const f = mtof(m) * Math.pow(2, (1.6 * smooth(0, 2.0, t) - 22 * Math.pow(pull, 1.5)) / 12);
        const env = T < 29 ? Math.min(1, t / 0.03) * (0.42 + 0.88 * Math.pow(t / 2, 1.5)) : 1.3 + 1.6 * pull * pull;
        return lp.run(a(f * 1.004) + b(f * 0.995)) * env * (1 + 0.25 * Math.sin(TAU * (6 + 8 * Math.min(t, 2)) * t));
      }, { gain: 0.095, pan: t => pan * (1 - Math.pow(clamp((t - 2) / (SUCK_END - 29)), 1.5)), hall: 0.3 });
    }
    choir([61, 62, 67, 68], 27.0, 1.98, 'oh', 0.55, { attack: 0.35, release: 0.08, glide: t => 1 + 0.02 * t * t });
    let tp = 27.0, step = 0.5;
    while (tp < 28.9) { taiko(tp, 0.55 + 0.2 * (tp - 27), 0, 0.7); tp += step; step = Math.max(0.12, step * 0.78); }
    noiseBed(27.0, 29.04, t => Math.pow(smooth(27, 29, t), 2) * (1 - smooth(29.0, 29.04, t)), 'bp', t => 200 + 2600 * Math.pow(smooth(27, 29, t), 2), 1.0, 0.30, { seed: 121 });

    // 29.00-29.455 the core falls in: everything is pulled toward one point
    const D = SUCK_END - 29.0;
    for (const side of [-1, 1]) {
      const w = white(911 + side), bp = bq('bp', 7000, 1.0), lp = bq('lp', 9000, 0.7);
      let flutter = 0, comp = 1;
      voice(29.0, D, (t, i) => {
        const u = t / D;
        if ((i & 31) === 0) { const f = 7000 * Math.pow(170 / 7000, Math.pow(u, 1.2)); comp = Math.pow(7000 / f, 0.42); bp.set('bp', f, 1.0); lp.set('lp', 12000 * Math.pow(0.08, u), 0.7); }
        flutter += (11 + 55 * u * u) / SR;
        const n = w();
        return (bp.run(n) * 2.4 * comp + lp.run(n) * 0.45) * (0.16 + 0.84 * Math.pow(u, 2.0)) * (1 - 0.35 * u * (0.5 + 0.5 * Math.sin(TAU * flutter))) * Math.min(1, t / 0.02);
      }, { gain: 0.62, pan: t => side * 0.95 * (1 - Math.pow(clamp(t / D), 1.4)), hall: 0.12 });
    }
    let low = 0, high = 0;
    voice(29.0, D, t => { const u = t / D; low += (24 + 140 * Math.pow(1 - u, 1.8)) / SR; return Math.tanh(Math.sin(TAU * low) * 1.8) * (0.25 + 0.75 * u * u) * Math.min(1, t / 0.02); }, { gain: 0.42, hall: 0.05 });
    voice(29.0, D, t => { const u = t / D; high += 700 * Math.pow(7, u * u) / SR; return (Math.sin(TAU * high) + 0.3 * Math.sin(TAU * high * 1.5)) * Math.pow(u, 2.5); }, { gain: 0.11, hall: 0.2 });
    const [sl, sr] = choirBuffer([48, 55, 60, 61, 66, 67, 72], 0.08, 'ah', { attack: 0.02, release: D - 0.08 });
    const back = a => t => a[a.length - 1 - Math.round(t * SR)] || 0;
    voice(SUCK_END - sl.length / SR, sl.length / SR, back(sl), { gain: 1.15, pan: t => -0.7 * (1 - clamp(t / D)), hall: 0.2 });
    voice(SUCK_END - sr.length / SR, sr.length / SR, back(sr), { gain: 1.15, pan: t => 0.7 * (1 - clamp(t / D)), hall: 0.2 });

    // 29.50 the detonation, in a long hall
    const crack = white(917);
    voice(29.5, 0.09, t => crack() * Math.exp(-t / 0.014) * Math.min(1, t / 0.0004), { gain: 0.9, hall: 0.7 });
    explosion(29.5, 0.95, 5.0, 501);
    explosion(29.5, 0.55, 2.0, 511);
    blastRoar(29.5, 4.8, 0.85, 921);
    subDrop(29.5, 170, 20, 4.6, 0.92);
    braam(29.5, 24, 4.2, 1.25, { hall: 0.65 });
    braam(29.5, 31, 3.6, 0.8, { hall: 0.65 });
    braam(29.5, 36, 3.0, 0.85, { hall: 0.65 });
    braam(29.5, 48, 2.2, 0.55, { hall: 0.65 });
    taiko(29.5, 1.6, -0.2, 0.75); taiko(29.5, 1.4, 0.2, 0.6); taiko(29.5, 1.2, 0, 1.3);
    choir([48, 55, 60, 63, 67, 72], 29.5, 1.5, 'ah', 1.1, { attack: 0.03, release: 1.8, hall: 0.8 });
    organ([36, 48, 55, 60, 63, 67], 29.5, 1.35, 0.8);

    // the shock rolls out, and 31.0 it reaches the planet
    noiseBed(29.8, 35.0, line([[29.8, 0.3], [30.7, 0.55], [30.98, 0.65], [31.03, 1.35], [32.2, 0.75], [35, 0]]), 'lp', line([[29.8, 140], [31, 320], [32.5, 160], [35, 70]]), 0.9, 0.58, { brown: true, seed: 141, hall: 0.2 });
    whoosh(30.2, 1.25, 0.72, [120, 2100, 300], 0.50, { seed: 143, rise: 2.8, fall: 2.4, q: 0.8 });
    const crack2 = white(933);
    voice(31.0, 0.08, t => crack2() * Math.exp(-t / 0.012) * Math.min(1, t / 0.0004), { gain: 0.6, hall: 0.6 });
    explosion(31.0, 0.95, 2.6, 521);
    explosion(31.0, 0.35, 1.4, 537);
    blastRoar(31.0, 2.4, 0.52, 931);
    subDrop(31.0, 130, 26, 2.2, 0.75);
    taiko(31.0, 1.3, -0.1, 0.65); taiko(31.0, 0.9, 0.15, 1.15);
    braam(31.0, 24, 1.9, 0.75);
    braam(31.0, 36, 1.5, 0.45);
    grind(31.0, 2.8, 0.30, 523);
    grind(31.35, 2.0, 0.16, 527);
    // riding it out: streamers of gas sweep past on the downbeats, farther and darker each time
    for (const [t, pan, top, g, seed] of [[32.0, -0.7, 2200, 0.30, 941], [33.0, 0.7, 1600, 0.23, 943], [34.0, -0.5, 1100, 0.17, 945]])
      whoosh(t - 0.6, 1.5, 0.6, [160, top, 150], g, { pan: u => pan * clamp((u - 0.2) * 2.2, -1, 1), seed, rise: 2.2, fall: 1.7, q: 0.8, hall: 0.45 });
  }
  // the long body of a blast: broadband, saturated and rolling, so that it stays huge after the crack has gone
  function blastRoar(t0, dur, gain, seed) {
    for (const side of [-1, 1]) {
      const w = white(seed + side), b = brown(seed + 5 + side), rng = mulberry32(seed + 40 + side);
      const hp = bq('hp', 80, 0.7), lp = bq('lp', 9000, 0.7), body = bq('bp', 850, 0.5), bite = bq('bp', 2600, 0.8);
      let g = 1, target = 1, next = 0.3;
      voice(t0, dur, (t, i) => {
        if ((i & 63) === 0) lp.set('lp', 700 + 9000 * Math.exp(-t / 0.95), 0.7);
        if (t >= next) { next = t + 0.04 + rng() * 0.13; target = 0.55 + rng() * 0.9; }
        g += (target - g) * 0.0012;
        const n = w();
        const y = hp.run(lp.run(n * 0.55 + body.run(n) * 1.5 + bite.run(n) * 0.8) + b() * 0.8);
        const env = Math.min(1, t / 0.004) * (t < 0.4 ? 1 : Math.exp(-(t - 0.4) / (dur * 0.2))) * Math.min(1, (dur - t) / 0.5);
        return Math.tanh(y * 2.0) * g * env;
      }, { gain, pan: side * 0.8, hall: 0.45 });
    }
  }

  // ------------------------------------------------ the score
  function compose() {
    const W = FINAL();
    // 0–1 s: the keyboard alone
    keyEvents().forEach((e, k) => keyClick(e, k));

    // 1 s — ignition: braam, sub drop and the whoosh of the front passing through the camera
    braam(1.0, 24, 2.9, 0.95);
    braam(1.0, 36, 2.4, 0.55);
    subDrop(1.0, 120, 29, 2.4, 0.75);
    whoosh(1.0, 2.1, 0.47, [250, 3600, 160], 0.55, { rise: 1.6, fall: 1.6, seed: 8, hall: 0.4 });
    whoosh(1.18, 1.4, 0.3, [900, 7000, 500], 0.20, { seed: 19, hall: 0.5 });
    shimmer(1.02, 2.8, 84, line([[1, 0], [1.1, 1], [2.8, 0]]), 1.0, 51);

    // 1–5 s — the storm: C-minor ostinato, lightning, rain, wind
    ostinato(1.0, 11.0);
    strings([36, 43, 48], 1.0, 3.9, 0.55, { attack: 1.2, cut: 900 });
    for (const s of STRIKES) {
      const cam = [0, 30, -2200];
      const d = Math.hypot(s.at[0] - cam[0], s.at[1] - cam[2]);
      thunder(s.t + clamp(d / 12000, 0.03, 0.3), s.power * (s.t < 5 ? 1.05 : 0.6), clamp(s.at[0] / 1800, -0.8, 0.8), 200 + s.seed);
    }
    const rainAmp = t => smooth(3.2, 4.6, t) * (1 - smooth(8.8, 9.8, t));
    // inside the barrel the weather outside is shut out (exactly 1 before 6.5 s)
    const shut = t => 1 - 0.75 * inTube(t);
    noiseBed(3.2, 9.9, t => rainAmp(t) * 0.7 * shut(t), 'hp', 2600, 0.6, 0.075, { seed: 61 });
    noiseBed(3.2, 9.9, t => rainAmp(t) * (0.6 + 0.4 * Math.sin(t * 7.3) * Math.sin(t * 3.1)) * shut(t), 'bp', 5200, 0.9, 0.065, { seed: 65 });
    const gust = t => 0.65 + 0.35 * Math.sin(t * 1.9) * Math.sin(t * 0.77 + 1);
    noiseBed(1.9, 9.8, t => smooth(1.9, 2.7, t) * (0.35 + 0.65 * smooth(4.95, 6.4, t)) * gust(t) * (1 - smooth(9.0, 9.8, t)) * shut(t), 'bp', t => 380 + 260 * gust(t) + 180 * smooth(5, 6.5, t), 1.4, 0.30, { seed: 71 });

    // 5–11 s — the wind arrives: taiko and strings, the sea roars
    subDrop(5.0, 85, 33, 1.3, 0.45);
    for (let bar = 0; bar < 3; bar++) for (const [o, v] of DRUMS) taiko(5.0 + bar * 2 + o, v * (0.9 + 0.05 * bar), o % 1 ? 0.25 : -0.1, o === 0 ? 0.9 : 1.15);
    for (let k = 0; k < 6; k++) taiko(10.25 + k * 0.125, 0.25 + k * 0.1, (k % 2) * 0.4 - 0.2, 1.3);
    const chords = [[5, [48, 55, 60, 63, 67]], [7, [44, 56, 60, 63, 68]], [9, [41, 53, 56, 60, 65]]];
    for (const [t, c] of chords) strings(c, t, 2.0, 0.9, { attack: 0.18, cut: 3400, release: 0.4 });
    strings([72], 9.0, 2.0, 0.5, { attack: 1.0 });
    // the open sea; the breaker's own layer takes over from 5 s, so this bed steps back under it
    noiseBed(4.2, 10.4, t => smooth(4.2, 5.8, t) * (1 - smooth(9.0, 10.4, t)) * (0.7 + 0.3 * Math.sin(t * 2.3)) * (1 - 0.35 * smooth(5.0, 6.0, t)) * (1 - 0.5 * inTube(t)), 'lp', 420, 0.8, 0.46, { brown: true, seed: 77 });
    into(waveFx, composeWave);

    // 11–15 s — the Moon: organ, formant choir, a sub drone that bends upward as it falls
    subDrop(11.0, 90, 34, 1.6, 0.5);
    organ([36, 48, 55, 60, 63], 11.0, 1.95, 0.85);
    organ([32, 44, 56, 60, 63], 13.0, 1.0, 0.95);
    organ([34, 46, 58, 62, 65], 14.0, 0.96, 1.05);
    choir([48, 55, 60, 63], 11.0, 2.0, 'oh', 0.50, { attack: 0.5 });
    choir([56, 60, 63, 68], 13.0, 1.0, 'ah', 0.62, { attack: 0.25, release: 0.4 });
    choir([58, 62, 65, 70, 74], 14.0, 0.92, 'ah', 0.78, { attack: 0.2, release: 0.15, glide: t => 1 + 0.012 * t * t });
    drone(11.0, 15.0, t => 29 + 27 * Math.pow(smooth(11, 15, t), 1.6), t => 0.25 + 0.75 * smooth(11, 15, t), 0.40);
    noiseBed(11.5, 19.2, t => smooth(11.5, 15.0, t) * (1 - 0.55 * smooth(17, 19.2, t)), 'lp', t => 90 + 90 * smooth(12, 15, t), 1.0, 0.55, { brown: true, seed: 101, hall: 0.1 });

    // 15 s — the Roche limit: a massive low crack, grinding stone, then glassy bells as the ring spreads
    explosion(15.0, 0.52, 2.6, 301);
    subDrop(15.0, 140, 24, 2.6, 0.85);
    thunder(15.0, 1.5, -0.1, 305);
    braam(15.0, 24, 2.2, 0.7);
    grind(15.05, 2.6, 0.40, 311);
    grind(15.45, 2.0, 0.24, 331);
    choir([36, 43, 48, 51], 15.1, 1.7, 'oh', 0.5, { attack: 0.1, release: 0.9, glide: t => 1 - 0.02 * t });
    strings([48, 55, 60], 15.6, 3.4, 0.55, { attack: 1.0, cut: 1800 });
    const bellNotes = [84, 79, 87, 91, 82, 86, 94, 91, 96, 87, 99, 94];
    for (let k = 0; k < bellNotes.length; k++) bell(16.0 + k * 0.25, bellNotes[k], 0.55 + 0.035 * k, Math.sin(k * 2.3) * 0.7, 1.8);
    for (let k = 0; k < 9; k++) whoosh(16.1 + k * 0.31, 0.5, 0.27, [600, 2600 + 300 * k, 900], 0.07, { pan: Math.sin(k * 1.7) * 0.8, seed: 400 + k, q: 2.2 });
    strings([75, 79], 17.0, 2.0, 0.35, { attack: 0.9 });

    // 19–27 s — escape: an endlessly rising glissando; the roar of air thins to near silence
    subDrop(19.0, 110, 30, 1.8, 0.65);
    explosion(19.0, 0.20, 1.2, 321);
    shepard(19.0, 27.0, 1.35);
    noiseBed(19.0, 23.0, t => smooth(19.0, 19.25, t) * (1 - smooth(19.7, 22.8, t)), 'lp', line([[19, 1400], [19.6, 5200], [21, 1500], [23, 200]]), 0.8, 0.52, { seed: 111 });
    noiseBed(19.0, 22.0, t => smooth(19.0, 19.3, t) * (1 - smooth(19.8, 22.0, t)), 'lp', 190, 1.0, 0.7, { brown: true, seed: 113 });
    for (let k = 0; k < 8; k++) taiko(19.0 + k * 0.5, 0.75 * Math.pow(0.82, k), 0, 0.95);
    shimmer(19.8, 23.0, 88, line([[19.8, 0], [20.6, 1], [21.8, 0.8], [23, 0]]), 1.5, 57);
    // the ring plane: near misses, panned to the side each rock passes
    const misses = [[22.45, -0.8, 0.7], [22.72, 0.8, 0.9], [22.93, -0.5, 0.55], [23.08, 0.7, 0.8], [23.27, -0.9, 1.4], [23.46, 0.5, 0.6], [23.68, -0.8, 0.8]];
    for (const [t, pan, size] of misses) {
      whoosh(t - 0.22, 0.55, 0.22, [260 / size, 2400 / size, 150], 0.42 * size, { pan: u => pan * clamp((u - 0.12) * 6, -0.2, 1), seed: Math.round(t * 100), rise: 3, fall: 1.6 });
      subDrop(t, 75, 34, 0.35, 0.22 * size);
    }
    for (let k = 0; k < 40; k++) {
      const rng = mulberry32(600 + k);
      whoosh(22.3 + rng() * 1.7, 0.12 + rng() * 0.18, 0.06, [1500, 4000 + rng() * 3000, 900], 0.05, { pan: rng() * 1.8 - 0.9, seed: 640 + k, q: 3 });
    }
    // the planet seen whole: a calm, wide chord in a long space
    choir([56, 63, 67, 70], 24.0, 2.8, 'oo', 0.42, { attack: 1.2, release: 0.5 });
    strings([44, 51, 60, 67, 75], 24.0, 2.8, 0.55, { attack: 1.4 });
    bell(24.5, 87, 0.5, -0.3, 3); bell(25.5, 82, 0.4, 0.3, 3); bell(26.5, 91, 0.4, 0, 3);

    // 27–35 s — the star takes on mass, falls in, detonates at 29.5, and the shock is ridden out
    into(novaFx, composeNova);
    // the nebula blooms
    choir([56, 60, 63, 68], 31.5, 1.8, 'oo', 0.55, { attack: 1.0, release: 0.8 });
    choir([58, 62, 65, 70], 33.2, 1.7, 'oh', 0.62, { attack: 0.8, release: 0.4 });
    strings([44, 56, 63, 68, 72], 31.5, 1.7, 0.6, { attack: 1.0 });
    strings([46, 58, 65, 70, 74], 33.2, 1.7, 0.75, { attack: 0.7 });
    shimmer(31.6, 35.2, 80, line([[31.6, 0], [32.8, 1], [35.2, 0]]), 1.0, 59);
    for (let k = 0; k < 6; k++) bell(32.0 + k * 0.5, [80, 87, 84, 91, 89, 94][k], 0.45, Math.sin(k * 3) * 0.6, 2.6);
    for (let k = 0; k < 4; k++) taiko(34.0 + k * 0.25, 0.3 + 0.2 * k, 0, 1.1);

    // 35–41 s — galaxies: a broad major-key theme (E-flat major)
    const bars = [[35.0, [39, 51, 58, 63, 67, 70]], [37.0, [38, 50, 58, 62, 65, 70]], [39.0, [36, 48, 55, 63, 67, 72]], [40.0, [44, 56, 60, 63, 68, 72]]];
    bars.forEach(([t, c], k) => {
      const d = (k === 2 || k === 3) ? 1.0 : 2.0;
      strings(c, t, d, 1.0, { attack: 0.14, cut: 3800, release: 0.5 });
      choir(c.slice(2), t, d, 'ah', 0.52, { attack: 0.2, release: 0.5 });
      organ([c[0], c[1]], t, d, 0.6);
    });
    // melody: (midi, start, length)
    const theme = [[75, 35.0, 1.0], [79, 36.0, 0.5], [77, 36.5, 0.5], [82, 37.0, 1.0], [80, 38.0, 0.5], [79, 38.5, 0.5], [84, 39.0, 1.0], [87, 40.0, 0.75], [86, 40.75, 0.25]];
    for (const [m, t, d] of theme) {
      choir([m, m - 12], t, d * 0.94, 'ah', 0.60, { attack: 0.08, release: 0.3 });
      horn(m - 12, t, d * 0.92, 1.0, -0.25); horn(m - 24, t, d * 0.92, 0.9, 0.25);
    }
    for (const t of [35, 37, 39, 40]) { taiko(t, 1.1, -0.15, 0.8); taiko(t, 0.7, 0.2, 1.2); subDrop(t, 70, 36, 0.9, 0.35); }
    for (const t of [35.75, 36, 36.75, 37.75, 38, 38.75, 39.75, 40.5, 40.75]) taiko(t, 0.5, 0.1, 1.3);
    explosion(35.0, 0.20, 1.6, 531);
    noiseBed(34.4, 35.1, t => Math.pow(smooth(34.4, 35.0, t), 3) * (1 - smooth(35.0, 35.1, t)), 'hp', 3000, 0.7, 0.22, { seed: 151 });
    explosion(39.0, 0.14, 2.0, 533);

    // 41 s — five orders of magnitude: the pull back, the web, and a bell for every line written in galaxies
    explosion(41.0, 0.34, 2.4, 541);
    subDrop(41.0, 130, 25, 2.8, 0.85);
    whoosh(40.5, 2.6, 0.55, [200, 5200, 110], 0.55, { rise: 2.4, fall: 1.3, seed: 161, hall: 0.5, q: 0.8 });
    strings([39, 51, 58, 63, 70, 75], 41.0, 3.8, 0.75, { attack: 0.5, release: 0.3 });
    choir([63, 67, 70, 75], 41.0, 3.7, 'oo', 0.52, { attack: 0.8, release: 0.3 });
    drone(41.0, 45.2, () => mtof(27), t => smooth(41, 42, t) * (1 - smooth(44.6, 45.2, t)), 0.20);
    const lineBells = [75, 79, 82, 84, 87, 91, 94, 99];
    LINE_TIMES.forEach((t, k) => { bell(t, lineBells[k], 1.05, -0.6 + 0.17 * k, 2.4); bell(t, lineBells[k] - 12, 0.5, 0.6 - 0.17 * k, 2.0); });

    // 45–47 s — everything spirals in: a choir played backwards, sucked into a point
    const [bl, br] = choirBuffer([48, 55, 60, 63, 67, 72, 75], 0.35, 'ah', { attack: 0.02, release: 1.85 });
    const rev = a => (t, i) => a[a.length - 1 - i] || 0;
    const rd = bl.length / SR;
    voice(47.0 - rd, rd, rev(bl), { gain: 1.35, pan: -0.6, hall: 0.25 });
    voice(47.0 - rd, rd, rev(br), { gain: 1.35, pan: 0.6, hall: 0.25 });
    whoosh(45.0, 2.0, 1.985, [90, 6500, 6500], 0.62, { rise: 3.0, fall: 1, seed: 171, hall: 0.2, q: 0.9 });
    subDrop(45.0, 60, 28, 1.2, 0.45);
    drone(45.0, 47.0, t => 30 + 90 * Math.pow(smooth(45, 47, t), 3), t => Math.pow(smooth(45, 47, t), 2), 0.35);
  }

  // ------------------------------------------------ measurement (ITU-R BS.1770) and mastering
  function kWeight(x) {
    // the two K-weighting stages at 48 kHz
    const out = new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, w1 = 0, w2 = 0;
    for (let i = 0; i < x.length; i++) {
      const a = x[i];
      const y = 1.53512485958697 * a - 2.69169618940638 * x1 + 1.19839281085285 * x2 + 1.69065929318241 * y1 - 0.73248077421585 * y2;
      x2 = x1; x1 = a; y2 = y1; y1 = y;
      const w = y - 2 * z1 + z2 + 1.99004745483398 * w1 - 0.99007225036621 * w2;
      z2 = z1; z1 = y; w2 = w1; w1 = w;
      out[i] = w;
    }
    return out;
  }
  function loudness(L, R) {
    const kl = kWeight(L), kr = kWeight(R);
    const block = idx(0.4), hop = idx(0.1), powers = [];
    for (let s = 0; s + block <= L.length; s += hop) {
      let p = 0;
      for (let i = s; i < s + block; i++) p += kl[i] * kl[i] + kr[i] * kr[i];
      powers.push(p / block);
    }
    const lk = p => -0.691 + 10 * Math.log10(p + 1e-20);
    const abs = powers.filter(p => lk(p) > -70);
    const mean = a => a.reduce((s, p) => s + p, 0) / Math.max(1, a.length);
    const rel = lk(mean(abs)) - 10;
    return lk(mean(abs.filter(p => lk(p) > rel)));
  }
  // 4x oversampled peak (windowed sinc)
  const TP = (() => {
    const taps = [];
    for (let ph = 1; ph < 4; ph++) {
      const h = [];
      for (let k = -7; k <= 8; k++) {
        const x = k - ph / 4;
        h.push(Math.sin(Math.PI * x) / (Math.PI * x) * (0.5 + 0.5 * Math.cos(Math.PI * x / 8.5)));
      }
      taps.push(h);
    }
    return taps;
  })();
  function peakEnvelope(L, R) {
    const n = L.length, p = new Float32Array(n);
    for (const x of [L, R]) {
      for (let i = 0; i < n; i++) {
        let m = Math.abs(x[i]);
        if (m > 0.2 || (i + 1 < n && Math.abs(x[i + 1]) > 0.2)) {
          for (const h of TP) {
            let s = 0;
            for (let k = -7; k <= 8; k++) { const j = i + k; if (j >= 0 && j < n) s += x[j] * h[k + 7]; }
            if (Math.abs(s) > m) m = Math.abs(s);
          }
        }
        if (m > p[i]) p[i] = m;
      }
    }
    return p;
  }
  function limit(L, R, ceiling) {
    const n = L.length, peak = peakEnvelope(L, R), look = idx(0.004), rel = Math.exp(-1 / idx(0.09));
    const need = new Float32Array(n);
    for (let i = 0; i < n; i++) need[i] = peak[i] > ceiling ? ceiling / peak[i] : 1;
    // sliding minimum over the look-ahead, then smooth release
    const held = new Float32Array(n), q = new Int32Array(n);
    let head = 0, tail = 0, j = 0;
    for (let i = 0; i < n; i++) {
      while (j < n && j <= i + look) { while (tail > head && need[q[tail - 1]] >= need[j]) tail--; q[tail++] = j++; }
      while (q[head] < i - look) head++;
      held[i] = need[q[head]];
    }
    let g = 1, avg = 0;
    const ring = new Float32Array(look).fill(1);
    avg = look;
    const outL = new Float32Array(n), outR = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      g = held[i] < g ? held[i] : 1 - (1 - g) * rel;
      if (g > held[i]) g = held[i] + (g - held[i]);
      const k = i % look;
      avg += g - ring[k]; ring[k] = g;
      const s = Math.min(avg / look, need[i]);
      outL[i] = L[i] * s; outR[i] = R[i] * s;
    }
    return [outL, outR];
  }

  function render() {
    music = Bus(); hall = Bus(); room = Bus(); keys = Bus(); keyRoom = Bus();
    waveFx = Layer(); novaFx = Layer();
    compose();
    const wet = reverb(hall, 4.2, 0.032, 0.34, 2.1);
    const small = reverb(room, 0.7, 0.008, 0.45, 0.62);
    const keyWet = reverb(keyRoom, 0.42, 0.006, 0.5, 0.5);
    const waveWet = reverb(waveFx.send, 1.7, 0.018, 0.45, 1.25);
    const novaWet = reverb(novaFx.send, 6.4, 0.048, 0.24, 2.7); // the long hall of the detonation
    const L = new Float32Array(N), R = new Float32Array(N);
    // everything but the keyboard stops dead just before 47.00 (early enough that AAC block smearing
    // stays out of the silent window); before the detonation there is one very short breath
    const STOP = 46.965;
    const gate = t => {
      let g = 1;
      if (t >= STOP - 0.008) g = Math.max(0, (STOP - t) / 0.008);
      if (t >= SUCK_END - 0.004 && t < 29.5) g *= t < SUCK_END + 0.008 ? lerp(1, 0.03, (t - SUCK_END + 0.004) / 0.012) : t < 29.498 ? 0.03 : lerp(0.03, 1, (t - 29.498) / 0.002);
      return g;
    };
    const draw = t => t < 30.996 ? 1 - 0.62 * smooth(30.3, 30.93, t) : t < 31.0 ? lerp(0.38, 1, (t - 30.996) / 0.004) : 1;
    // the water holds its breath twice: before the lip lands at 7.0 and, shorter, before the spit at 8.6
    const lipDraw = t => t < 6.996 ? 1 - 0.42 * smooth(6.72, 6.96, t) : t < 7.0 ? lerp(0.58, 1, (t - 6.996) / 0.004)
      : t > 8.5 && t < 8.6 ? (t < 8.596 ? 1 - 0.45 * smooth(8.5, 8.58, t) : lerp(0.55, 1, (t - 8.596) / 0.004)) : 1;
    // the set pieces are rounded off softly before the master limiter, which keeps them dense instead of pumping
    const soft = (x, c) => c * Math.tanh(x / c);
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      const g = t < 47.0 ? gate(t) : 0;
      // keys keep their own small room; no tail may cross into the digital silence or across the loop
      const kg = (t >= 47.0 && t < 47.95) || t < 0.09 || t > 59.6 ? 0 : 1;
      let l = music.L[i] + wet.L[i] * 0.55 + small.L[i] * 0.4, r = music.R[i] + wet.R[i] * 0.55 + small.R[i] * 0.4;
      if (t > 4.9 && t < 11.35) {
        const w = WAVE_WIN(t) * drumDuck(t) * lipDraw(t);
        l += soft((waveFx.dry.L[i] + waveWet.L[i] * 0.5) * w, WAVE_CLIP);
        r += soft((waveFx.dry.R[i] + waveWet.R[i] * 0.5) * w, WAVE_CLIP);
      }
      if (t > 26.93 && t < 35.45) {
        const w = NOVA_WIN(t) * draw(t);
        l += soft((novaFx.dry.L[i] + novaWet.L[i] * 0.55) * w, NOVA_CLIP);
        r += soft((novaFx.dry.R[i] + novaWet.R[i] * 0.55) * w, NOVA_CLIP);
      }
      L[i] = l * g * 0.62 + (keys.L[i] + keyWet.L[i] * 0.5) * kg * 0.62;
      R[i] = r * g * 0.62 + (keys.R[i] + keyWet.R[i] * 0.5) * kg * 0.62;
    }
    waveFx = novaFx = null;
    // remove rumble below hearing without smearing into the silent windows
    for (const x of [L, R]) {
      // keep the weight but give the headroom to what a phone can play
      const hp = bq('hp', 30, 0.707), hp2 = bq('hp', 26, 0.707), shelf = bq('ls', 95, -4.5);
      for (let i = 0; i < N; i++) x[i] = shelf.run(hp2.run(hp.run(x[i])));
      for (let i = idx(STOP); i < idx(48.9); i++) x[i] = 0;
      for (let i = 0; i < idx(0.095); i++) x[i] = 0;
      for (let i = idx(59.6); i < N; i++) x[i] = 0;
    }
    // the detonation alone is driven into a soft ceiling: nothing else in the film is this dense
    for (let i = idx(29.498); i < idx(31.0); i++) {
      const w = 1 - smooth(30.05, 30.75, i / SR);
      for (const x of [L, R]) x[i] += (DET_CEIL * Math.tanh(x[i] * DET_DRIVE / DET_CEIL) - x[i]) * w;
    }
    // the arrival of the shock gets a smaller share of the same treatment
    for (let i = idx(30.996); i < idx(31.8); i++) {
      const t = i / SR, w = smooth(30.996, 31.0, t) * (1 - smooth(31.2, 31.8, t));
      for (const x of [L, R]) x[i] += (DET_CEIL * Math.tanh(x[i] * HIT_DRIVE / DET_CEIL) - x[i]) * w;
    }
    // loudness: gain to -14 LUFS, then a look-ahead true-peak limiter at -1.9 dBTP (headroom for AAC overshoot), iterated
    let gainDb = -14 - loudness(L, R), outL, outR, measured = 0;
    for (let pass = 0; pass < 4; pass++) {
      const g = Math.pow(10, gainDb / 20);
      const a = new Float32Array(N), b = new Float32Array(N);
      for (let i = 0; i < N; i++) { a[i] = L[i] * g; b[i] = R[i] * g; }
      [outL, outR] = limit(a, b, Math.pow(10, -1.9 / 20));
      measured = loudness(outL, outR);
      if (Math.abs(measured + 14) < 0.08) break;
      gainDb += -14 - measured;
    }
    let tp = 0;
    const pe = peakEnvelope(outL, outR);
    for (let i = 0; i < N; i++) if (pe[i] > tp) tp = pe[i];
    music = hall = room = keys = keyRoom = null;
    return { L: outL, R: outR, sampleRate: SR, lufs: measured, truePeakDb: 20 * Math.log10(tp), gainDb };
  }
  return { render, loudness, peakEnvelope, SR };
})();

function renderSoundtrack() { return AUDIO.render(); }

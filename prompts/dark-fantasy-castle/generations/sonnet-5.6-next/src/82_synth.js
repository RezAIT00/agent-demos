// ---------------------------------------------------------------- sound synthesis: every sample is computed here
const SR = 48000;

class Dsp {
  static noise(n, rng) { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = rng.next() * 2 - 1; return a; }
  static pink(n, rng) {
    const a = new Float32Array(n);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      const w = rng.next() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      a[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    }
    return a;
  }
  static brown(n, rng) { const a = new Float32Array(n); let v = 0; for (let i = 0; i < n; i++) { v = (v + (rng.next() * 2 - 1) * 0.04) * 0.998; a[i] = v * 2.2; } return a; }
  // RBJ biquad, in place
  static biquad(a, type, f, q = 0.707, sr = SR) {
    const w = TAU * clamp(f, 10, sr * 0.45) / sr, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * q);
    let b0, b1, b2, a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al;
    if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; }
    else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; }
    else { b0 = al; b1 = 0; b2 = -al; }
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < a.length; i++) {
      const x = a[i], y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = x; y2 = y1; y1 = y; a[i] = y;
    }
    return a;
  }
  static mix(dst, src, at = 0, gain = 1) { const o = Math.max(0, Math.floor(at)); const n = Math.min(src.length, dst.length - o); for (let i = 0; i < n; i++) dst[o + i] += src[i] * gain; return dst; }
  static decay(a, tau, attack = 0.002) { for (let i = 0; i < a.length; i++) { const t = i / SR; a[i] *= Math.exp(-t / tau) * Math.min(1, t / attack); } return a; }
  static normalize(chs, peak = 0.9) {
    let m = 1e-6; for (const c of chs) for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i]));
    const k = peak / m; for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= k;
    return chs;
  }
  static fadeEnds(a, inS = 0.003, outS = 0.01) {
    const ni = Math.floor(inS * SR), no = Math.floor(outS * SR);
    for (let i = 0; i < ni && i < a.length; i++) a[i] *= i / ni;
    for (let i = 0; i < no && i < a.length; i++) a[a.length - 1 - i] *= i / no;
    return a;
  }
  // crossfade the tail into the head so a buffer can loop without a seam
  static seamless(a, fadeS = 0.5) {
    const f = Math.floor(fadeS * SR), n = a.length - f, out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = a[i];
    for (let i = 0; i < f; i++) { const k = i / f; out[i] = a[i] * Math.sin((k * PI) / 2) + a[n + i] * Math.cos((k * PI) / 2); }
    return out;
  }
  // a struck resonant body: damped sine partials [ratio, amplitude, decay seconds]
  static modal(dur, base, partials, rng, beat = 0) {
    const n = Math.floor(dur * SR), a = new Float32Array(n);
    for (const [r, amp, tau] of partials) {
      for (const d of beat ? [-beat, beat] : [0]) {
        const f = base * r + d * (0.5 + rng.next());
        if (f > SR * 0.45) continue;
        const w = (TAU * f) / SR, ph = rng.next() * TAU;
        const c = 2 * Math.cos(w), dk = Math.exp(-1 / (tau * SR));
        let s1 = Math.sin(ph - w), s2 = Math.sin(ph - 2 * w), e = (amp / (beat ? 2 : 1));
        for (let i = 0; i < n; i++) { const s = c * s1 - s2; s2 = s1; s1 = s; a[i] += s * e; e *= dk; if (e < 1e-5) break; }
      }
    }
    return a;
  }
}

const VOWELS = {
  ah: [[760, 90, 1.0], [1180, 110, 0.55], [2750, 160, 0.22], [3500, 200, 0.12]],
  oh: [[460, 80, 1.0], [820, 100, 0.45], [2800, 160, 0.10], [3400, 200, 0.06]],
  oo: [[340, 70, 1.0], [720, 90, 0.20], [2700, 160, 0.05], [3300, 200, 0.03]],
};

class SoundBank {
  constructor(ctx) { this.ctx = ctx; this.cache = new Map(); }
  get(name, ...args) {
    const key = name + ':' + args.join(',');
    let b = this.cache.get(key);
    if (!b) {
      const chs = this['make_' + name](new RNG(hashStr(key)), ...args);
      const list = Array.isArray(chs) ? chs : [chs];
      b = this.ctx.createBuffer(list.length, list[0].length, SR);
      list.forEach((c, i) => b.copyToChannel(c, i));
      this.cache.set(key, b);
    }
    return b;
  }

  // ----- beds
  make_wind(rng) { return [0, 1].map(() => Dsp.seamless(Dsp.pink(SR * 9, rng), 1.0)); }
  make_rumble(rng) { return [0, 1].map(() => Dsp.seamless(Dsp.biquad(Dsp.brown(SR * 8, rng), 'hp', 24), 1.0)); }
  make_rain(rng) {
    const n = SR * 7;
    const out = [new Float32Array(n), new Float32Array(n)];
    for (let c = 0; c < 2; c++) Dsp.mix(out[c], Dsp.biquad(Dsp.biquad(Dsp.pink(n, rng), 'hp', 700), 'lp', 9000), 0, 0.5);
    // thousands of individual drops striking stone
    for (let k = 0; k < 7200; k++) {
      const len = Math.floor(rng.range(0.003, 0.016) * SR);
      const at = rng.int(0, n - len - 1);
      const f = rng.range(1400, 6800), amp = Math.pow(rng.next(), 3.2) * 0.75, pan = rng.next();
      let ph = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.exp(-i / (len * 0.22));
        ph += (TAU * f * (1 - (i / len) * 0.25)) / SR;
        const s = (Math.sin(ph) * 0.55 + (rng.next() * 2 - 1) * 0.45) * env * amp;
        out[0][at + i] += s * (1 - pan); out[1][at + i] += s * pan;
      }
    }
    return Dsp.normalize(out.map((c) => Dsp.seamless(c, 0.6)), 0.8);
  }
  make_fire(rng) {
    const n = SR * 6;
    const a = Dsp.biquad(Dsp.biquad(Dsp.brown(n, rng), 'lp', 520), 'hp', 60);
    for (let i = 0; i < n; i++) a[i] *= 0.35 * (0.75 + 0.25 * vnoise3((i / SR) * 5.3, 1.7, 0));
    const hiss = Dsp.biquad(Dsp.noise(n, rng), 'hp', 3800);
    for (let i = 0; i < n; i++) a[i] += hiss[i] * 0.018 * (0.6 + 0.4 * vnoise3((i / SR) * 2.1, 8, 0));
    for (let k = 0; k < 190; k++) {
      const len = Math.floor(rng.range(0.001, 0.012) * SR), at = rng.int(0, n - len - 1), amp = Math.pow(rng.next(), 2.4) * 0.9;
      const g = Dsp.biquad(Dsp.noise(len, rng), 'bp', rng.range(900, 4200), rng.range(1, 4));
      for (let i = 0; i < len; i++) a[at + i] += g[i] * amp * Math.exp(-i / (len * 0.2)) * 2.0;
    }
    return Dsp.normalize([Dsp.seamless(a, 0.5)], 0.85)[0];
  }
  make_water(rng) {
    const n = SR * 7;
    return Dsp.normalize([0, 1].map(() => {
      const a = Dsp.biquad(Dsp.pink(n, rng), 'lp', 2600);
      const lo = Dsp.biquad(Dsp.brown(n, rng), 'lp', 240);
      for (let i = 0; i < n; i++) a[i] = a[i] * (0.8 + 0.2 * vnoise3((i / SR) * 3.1, 2, 4)) + lo[i] * 0.7;
      return Dsp.seamless(a, 0.6);
    }), 0.8);
  }
  make_drip(rng, v) {
    const n = Math.floor(SR * 0.5), a = new Float32Array(n);
    const f0 = 700 + v * 260;
    let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / SR; const f = f0 * (1 + 1.4 * (1 - Math.exp(-t * 26))); ph += (TAU * f) / SR; a[i] = Math.sin(ph) * Math.exp(-t * 22) * Math.min(1, t * 900); }
    return Dsp.fadeEnds(a);
  }

  // ----- bells, thunder, creatures
  make_bell(rng, hz, long) {
    const dur = long ? 11 : 6;
    const k = long ? 1 : 0.6;
    const a = Dsp.modal(dur, hz, [[0.5, 0.42, 8.5 * k], [1.0, 1.0, 5.5 * k], [1.183, 0.58, 4.2 * k], [1.506, 0.34, 3.2 * k], [2.0, 0.52, 2.8 * k], [2.514, 0.24, 1.8 * k], [2.662, 0.2, 1.6 * k], [3.011, 0.17, 1.3 * k], [4.166, 0.12, 0.8 * k], [5.433, 0.08, 0.45], [6.796, 0.05, 0.28], [8.21, 0.03, 0.17]], rng, 0.55);
    const strike = Dsp.decay(Dsp.biquad(Dsp.noise(SR * 0.12, rng), 'bp', hz * 6, 1.2), 0.018);
    Dsp.mix(a, strike, 0, 0.55);
    return Dsp.fadeEnds(Dsp.normalize([a], 0.85)[0], 0.002, 0.5);
  }
  make_thunder(rng, v) {
    // v: 0 close and cracking, 1 middling, 2 distant rolling
    const dur = [7.5, 8.0, 8.5][v];
    const n = Math.floor(dur * SR);
    const chs = [new Float32Array(n), new Float32Array(n)];
    for (let c = 0; c < 2; c++) {
      const body = Dsp.biquad(Dsp.biquad(Dsp.brown(n, rng), 'lp', [420, 260, 150][v]), 'lp', [900, 520, 260][v]);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const roll = 0.45 + 0.55 * Math.pow(Math.abs(vnoise3(t * 2.6, v * 7 + c, 0.5)) + 0.3, 1.5);
        const env = Math.min(1, t / [0.02, 0.18, 0.5][v]) * Math.exp(-Math.max(0, t - 0.5) / [1.9, 2.3, 2.6][v]);
        chs[c][i] = body[i] * roll * env * 1.9;
      }
      const front = Dsp.biquad(Dsp.noise(Math.floor(0.22 * SR), rng), 'bp', [1500, 700, 320][v], 0.55);
      Dsp.decay(front, [0.07, 0.085, 0.11][v], 0.004);
      Dsp.mix(chs[c], front, 0, [1.25, 0.85, 0.5][v]);
      const claps = [14, 6, 2][v];
      for (let k = 0; k < claps; k++) {
        const len = Math.floor(rng.range(0.05, 0.3) * SR);
        const at = Math.floor(Math.pow(rng.next(), 1.7) * [0.8, 1.2, 1.8][v] * SR);
        const g = Dsp.biquad(Dsp.noise(len, rng), 'bp', rng.range(300, [3600, 1500, 700][v]), 0.6);
        Dsp.decay(g, rng.range(0.025, 0.09), 0.0015);
        Dsp.mix(chs[c], g, at, rng.range(0.35, 1.0) * [1.25, 0.6, 0.35][v]);
      }
    }
    Dsp.normalize(chs, 0.9);
    return chs.map((c) => Dsp.fadeEnds(c, 0.004, 1.4));
  }
  make_caw(rng, v) {
    const n = Math.floor(SR * 0.85), a = new Float32Array(n);
    const calls = v === 2 ? 3 : 2;
    for (let k = 0; k < calls; k++) {
      const len = Math.floor(rng.range(0.16, 0.24) * SR), at = Math.floor((k * 0.27 + rng.range(0, 0.04)) * SR);
      const src = new Float32Array(len);
      let ph = 0;
      const f0 = rng.range(520, 640) * (1 + v * 0.07);
      for (let i = 0; i < len; i++) {
        const u = i / len;
        const f = f0 * (1.08 - 0.28 * u) * (1 + 0.035 * Math.sin(u * 190) + (rng.next() - 0.5) * 0.05);
        ph += f / SR;
        src[i] = ((ph % 1) * 2 - 1) * 0.8 + (rng.next() * 2 - 1) * 0.45;
      }
      const f1 = Dsp.biquad(src.slice(), 'bp', 1180, 5), f2 = Dsp.biquad(src.slice(), 'bp', 2050, 6), f3 = Dsp.biquad(src.slice(), 'bp', 3200, 5);
      for (let i = 0; i < len; i++) { const u = i / len; const env = Math.min(1, u * 14) * Math.pow(1 - u, 0.6); const j = at + i; if (j < n) a[j] += (f1[i] * 1.4 + f2[i] + f3[i] * 0.45) * env; }
    }
    return Dsp.fadeEnds(Dsp.normalize([a], 0.7)[0]);
  }
  make_flap(rng) {
    const n = Math.floor(SR * 1.4), a = new Float32Array(n);
    const first = Dsp.biquad(Dsp.noise(Math.floor(0.06 * SR), rng), 'bp', 620, 1.0);
    for (let i = 0; i < first.length; i++) first[i] *= Math.sin((PI * i) / first.length);
    Dsp.mix(a, first, 0, 1.2);
    for (let k = 0; k < 36; k++) {
      const len = Math.floor(rng.range(0.025, 0.07) * SR);
      const g = Dsp.biquad(Dsp.noise(len, rng), 'bp', rng.range(250, 1100), 1.1);
      for (let i = 0; i < len; i++) g[i] *= Math.sin((PI * i) / len);
      Dsp.mix(a, g, Math.pow(rng.next(), 1.3) * (n - len), rng.range(0.4, 1) * (1 - k / 60));
    }
    return Dsp.fadeEnds(Dsp.normalize([a], 0.7)[0]);
  }
  make_bat(rng, v) {
    const n = Math.floor(SR * 0.45), a = new Float32Array(n);
    for (let k = 0; k < 4 + v; k++) {
      const len = Math.floor(rng.range(0.012, 0.028) * SR), at = Math.floor(k * rng.range(0.05, 0.08) * SR);
      let ph = 0;
      for (let i = 0; i < len && at + i < n; i++) { const u = i / len; ph += (TAU * (8800 - 4200 * u)) / SR; a[at + i] += Math.sin(ph) * Math.sin(PI * u) * 0.5; }
    }
    return a;
  }

  // ----- footsteps
  make_step(rng, surf, v) {
    const n = Math.floor(SR * 0.42), a = new Float32Array(n);
    const thud = (f, tau, g) => { let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += (TAU * f * (1 - t * 0.8)) / SR; a[i] += Math.sin(ph) * Math.exp(-t / tau) * Math.min(1, t * 700) * g; } };
    const grit = (at, len, f, q, g, tau) => { const s = Dsp.biquad(Dsp.noise(Math.floor(len * SR), rng), 'bp', f, q); Dsp.decay(s, tau, 0.001); Dsp.mix(a, s, at * SR, g); };
    if (surf === 'stone') {
      thud(rng.range(95, 125), 0.026, 0.55); grit(0, 0.05, rng.range(1500, 2400), 1.2, 1.1, 0.011); grit(rng.range(0.055, 0.085), 0.09, rng.range(2600, 4200), 0.9, 0.5, 0.022);
    } else if (surf === 'wood') {
      Dsp.mix(a, Dsp.modal(0.35, rng.range(150, 185), [[1, 0.8, 0.07], [2.31, 0.45, 0.045], [4.1, 0.22, 0.025], [6.7, 0.1, 0.014]], rng), 0, 0.85);
      grit(0, 0.03, 1300, 1, 0.6, 0.008); grit(0.07, 0.07, 2100, 2, 0.2, 0.02);
    } else if (surf === 'gravel') {
      thud(75, 0.02, 0.22);
      for (let k = 0; k < 34; k++) grit(Math.pow(rng.next(), 1.4) * 0.2, rng.range(0.004, 0.016), rng.range(1800, 6200), 2.2, rng.range(0.2, 0.9), 0.004);
    } else {
      grit(0, 0.22, rng.range(900, 1400), 0.8, 0.95, 0.06); grit(0.04, 0.2, 2600, 0.7, 0.5, 0.055);
      for (let k = 0; k < 6; k++) { const at = rng.range(0.04, 0.25), f = rng.range(500, 1500); let ph = 0; const len = Math.floor(0.05 * SR); for (let i = 0; i < len; i++) { const t = i / SR; ph += (TAU * f * (1 + t * 9)) / SR; const j = Math.floor(at * SR) + i; if (j < n) a[j] += Math.sin(ph) * Math.exp(-t / 0.012) * 0.28; } }
    }
    return Dsp.fadeEnds(Dsp.normalize([a], 0.75)[0]);
  }

  // ----- wood, iron and stone in motion
  make_creak(rng, v) {
    // stick-slip: an irregular pulse train ringing the timber
    const dur = [1.5, 1.9, 3.4][v], n = Math.floor(dur * SR);
    const src = new Float32Array(n);
    let next = 0, i = 0;
    const base = [62, 46, 28][v];
    while (i < n) {
      if (i >= next) {
        const u = i / n;
        const rate = base * (0.7 + 1.3 * Math.abs(vnoise3(u * 5.2 + v, 2.2, 0)) + Math.sin(u * PI) * 0.5);
        src[i] = rng.range(0.5, 1);
        next = i + (SR / rate) * (1 + rng.jitter(0.12));
      }
      i++;
    }
    const f = v === 2 ? [170, 390, 820, 1450] : [430, 920, 1730, 2600];
    const a = new Float32Array(n);
    f.forEach((fr, k) => Dsp.mix(a, Dsp.biquad(src.slice(), 'bp', fr * (1 + rng.jitter(0.08)), 16 - k * 2), 0, 1 / (k * 0.5 + 1)));
    for (let j = 0; j < n; j++) { const u = j / n; a[j] *= Math.min(1, u * 9) * Math.min(1, (1 - u) * 6) * (0.5 + 0.5 * Math.abs(vnoise3(u * 9, v * 3, 1))); }
    return Dsp.fadeEnds(Dsp.normalize([a], 0.7)[0]);
  }
  make_clank(rng, v) {
    const a = Dsp.modal(2.2, [310, 190, 128][v], [[1, 1, 0.45], [2.32, 0.7, 0.3], [3.9, 0.5, 0.2], [5.71, 0.33, 0.12], [8.3, 0.2, 0.07], [11.4, 0.12, 0.045]], rng, 1.4);
    Dsp.mix(a, Dsp.decay(Dsp.biquad(Dsp.noise(SR * 0.2, rng), 'lp', 1800), 0.025), 0, 1.1);
    return Dsp.fadeEnds(Dsp.normalize([a], 0.85)[0], 0.001, 0.2);
  }
  make_boom(rng) {
    const n = SR * 2.6, a = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / SR; ph += (TAU * (62 * Math.exp(-t * 1.2) + 30)) / SR; a[i] = Math.sin(ph) * Math.exp(-t / 0.55) * Math.min(1, t * 400); }
    Dsp.mix(a, Dsp.decay(Dsp.biquad(Dsp.brown(SR * 1.5, rng), 'lp', 420), 0.28), 0, 1.4);
    Dsp.mix(a, Dsp.decay(Dsp.biquad(Dsp.noise(SR * 0.3, rng), 'bp', 900, 0.8), 0.04), 0, 0.45);
    return Dsp.fadeEnds(Dsp.normalize([a], 0.9)[0], 0.001, 0.4);
  }
  make_chain(rng) {
    const n = SR * 3, a = new Float32Array(n);
    for (let k = 0; k < 110; k++) {
      const ping = Dsp.modal(0.12, rng.range(1100, 3600), [[1, 1, 0.018], [1.73, 0.6, 0.012], [2.9, 0.35, 0.008]], rng);
      Dsp.mix(a, ping, rng.next() * (n - ping.length), Math.pow(rng.next(), 1.6));
    }
    const low = Dsp.biquad(Dsp.brown(n, rng), 'bp', 190, 0.9);
    Dsp.mix(a, low, 0, 0.9);
    return Dsp.normalize([Dsp.seamless(a, 0.3)], 0.7)[0];
  }
  make_ratchet(rng) {
    const n = SR * 3, a = new Float32Array(n);
    for (let t = 0; t < 2.95; t += 0.172) {
      const hit = Dsp.modal(0.13, rng.range(520, 600), [[1, 1, 0.03], [2.7, 0.6, 0.018], [5.1, 0.3, 0.01]], rng);
      Dsp.mix(a, hit, (t + rng.jitter(0.006)) * SR, rng.range(0.7, 1));
      Dsp.mix(a, Dsp.decay(Dsp.noise(SR * 0.02, rng), 0.004), t * SR, 0.4);
    }
    const low = Dsp.biquad(Dsp.brown(n, rng), 'lp', 160);
    Dsp.mix(a, low, 0, 0.8);
    return Dsp.normalize([Dsp.seamless(a, 0.2)], 0.75)[0];
  }
  make_grind(rng) {
    const n = SR * 4;
    const a = Dsp.biquad(Dsp.biquad(Dsp.brown(n, rng), 'lp', 520), 'hp', 40);
    for (let i = 0; i < n; i++) { const t = i / SR; a[i] *= 0.55 + 0.45 * Math.abs(vnoise3(t * 11, 3.3, 0)); }
    for (let k = 0; k < 700; k++) { const len = Math.floor(rng.range(0.003, 0.018) * SR); const g = Dsp.biquad(Dsp.noise(len, rng), 'bp', rng.range(300, 2100), 2.5); Dsp.decay(g, 0.004, 0.0008); Dsp.mix(a, g, rng.next() * (n - len), Math.pow(rng.next(), 2) * 0.7); }
    return Dsp.normalize([Dsp.seamless(a, 0.4)], 0.8)[0];
  }
  make_whoosh(rng, big) {
    const dur = big ? 4.2 : 0.9, n = Math.floor(dur * SR);
    const src = Dsp.pink(n, rng);
    const lo = Dsp.biquad(src.slice(), 'lp', big ? 380 : 700), hi = Dsp.biquad(src.slice(), 'bp', big ? 1100 : 1700, 0.8);
    const a = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR, u = i / n;
      const env = Math.min(1, t / (big ? 0.35 : 0.12)) * Math.pow(1 - u, big ? 1.3 : 2);
      a[i] = (lo[i] * 1.6 + hi[i] * (big ? 0.8 : 0.7) * Math.min(1, u * 3)) * env;
    }
    for (let k = 0; k < (big ? 220 : 24); k++) { const len = Math.floor(0.006 * SR); const g = Dsp.decay(Dsp.biquad(Dsp.noise(len, rng), 'bp', rng.range(1000, 5000), 3), 0.0015, 0.0005); Dsp.mix(a, g, rng.next() * (n - len), rng.next() * 0.7 * (big ? 1 : 0.7)); }
    return Dsp.fadeEnds(Dsp.normalize([a], 0.85)[0], 0.01, 0.15);
  }
  make_shimmer(rng) {
    const n = SR * 3.2, a = new Float32Array(n);
    for (const f of [587.3, 880, 932.3, 1318.5, 1760, 2349.3]) {
      let ph = rng.next() * TAU;
      for (let i = 0; i < n; i++) { const t = i / SR; ph += (TAU * f * (1 + 0.004 * Math.sin(t * rng.range(5, 5.001) + f))) / SR; a[i] += Math.sin(ph) * Math.pow(Math.sin(PI * Math.min(1, t / 3.2)), 1.5) * (240 / f) * (0.6 + 0.4 * Math.sin(t * (3 + f * 0.002))); }
    }
    return Dsp.fadeEnds(Dsp.normalize([a], 0.5)[0], 0.05, 0.4);
  }

  // ----- the score: a formant choir, bowed strings, a low drum
  make_choir(rng, midi, vowel, variant) {
    const hz = 440 * Math.pow(2, (midi - 69) / 12);
    const dur = 9, n = dur * SR;
    const TS = 2048;
    const table = new Float32Array(TS);
    const formants = VOWELS[vowel];
    const K = Math.min(48, Math.floor(7600 / hz));
    for (let k = 1; k <= K; k++) {
      const f = k * hz;
      let g = 0.012;
      for (const [fc, bw, amp] of formants) g += amp / (1 + ((f - fc) / (bw * 0.75)) ** 2);
      const amp = g / Math.pow(k, 0.85);
      const ph = rng.next() * TAU;
      for (let i = 0; i < TS; i++) table[i] += Math.sin((TAU * k * i) / TS + ph) * amp;
    }
    const chs = [new Float32Array(n), new Float32Array(n)];
    // a small section of singers, none of them quite together
    const singers = 5;
    for (let s = 0; s < singers; s++) {
      const detune = 1 + rng.jitter(0.0052);
      const vr = rng.range(4.5, 5.8), vp = rng.range(0, TAU), vd = rng.range(0.0035, 0.0078);
      const pan = 0.15 + (0.7 * (s + rng.next() * 0.5)) / singers;
      const gl = Math.cos((pan * PI) / 2), gr = Math.sin((pan * PI) / 2);
      const onset = rng.range(0, 0.35);
      let ph = rng.next() * TS;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const vib = 1 + vd * Math.sin(TAU * vr * t + vp) * Math.min(1, t / 1.4) + 0.0022 * vnoise3(t * 2.3, s * 9, variant);
        ph = (ph + (hz * detune * vib * TS) / SR) % TS;
        const i0 = ph | 0, fr = ph - i0;
        const v = table[i0] + (table[(i0 + 1) % TS] - table[i0]) * fr;
        const env = Math.min(1, Math.max(0, t - onset) / 0.3) * (0.9 + 0.1 * Math.sin(t * 0.9 + s));
        chs[0][i] += v * gl * env; chs[1][i] += v * gr * env;
      }
    }
    // breath
    for (let c = 0; c < 2; c++) {
      const br = Dsp.biquad(Dsp.pink(n, rng), 'bp', formants[1][0], 1.4);
      let peak = 0; for (let i = 0; i < n; i += 7) peak = Math.max(peak, Math.abs(chs[c][i]));
      for (let i = 0; i < n; i++) chs[c][i] += br[i] * peak * 0.075 * Math.min(1, i / SR);
    }
    return Dsp.normalize(chs, 0.6);
  }
  make_strings(rng, midi, tremolo) {
    const hz = 440 * Math.pow(2, (midi - 69) / 12);
    const dur = 9, n = dur * SR;
    const TS = 2048, table = new Float32Array(TS);
    const K = Math.min(60, Math.floor(6500 / hz));
    for (let k = 1; k <= K; k++) {
      const f = k * hz;
      const body = 1 + 0.7 / (1 + ((f - 290) / 140) ** 2) + 0.5 / (1 + ((f - 1100) / 420) ** 2);
      const amp = (body / k) / (1 + (f / 2600) ** 2);
      for (let i = 0; i < TS; i++) table[i] += Math.sin((TAU * k * i) / TS + k * 0.7) * amp;
    }
    const chs = [new Float32Array(n), new Float32Array(n)];
    for (let s = 0; s < 6; s++) {
      const detune = 1 + rng.jitter(0.0062), vr = rng.range(4.8, 6.2), vp = rng.range(0, TAU), vd = rng.range(0.002, 0.005);
      const pan = 0.1 + 0.8 * ((s + 0.5) / 6);
      const gl = Math.cos((pan * PI) / 2), gr = Math.sin((pan * PI) / 2);
      let ph = rng.next() * TS;
      const trem = rng.range(9.5, 12.5);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        ph = (ph + (hz * detune * (1 + vd * Math.sin(TAU * vr * t + vp)) * TS) / SR) % TS;
        const i0 = ph | 0, fr = ph - i0;
        let v = table[i0] + (table[(i0 + 1) % TS] - table[i0]) * fr;
        if (tremolo) v *= 0.55 + 0.45 * Math.abs(Math.sin(PI * trem * t + s));
        chs[0][i] += v * gl; chs[1][i] += v * gr;
      }
    }
    return Dsp.normalize(chs, 0.55);
  }
  make_drum(rng) {
    const n = SR * 3, a = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / SR; ph += (TAU * (46 + 34 * Math.exp(-t * 22))) / SR; a[i] = (Math.sin(ph) + 0.4 * Math.sin(ph * 1.59) * Math.exp(-t * 5)) * Math.exp(-t / 0.7) * Math.min(1, t * 500); }
    Dsp.mix(a, Dsp.decay(Dsp.biquad(Dsp.noise(SR * 0.5, rng), 'lp', 650), 0.06), 0, 0.7);
    return Dsp.fadeEnds(Dsp.normalize([a], 0.9)[0], 0.001, 0.5);
  }

  // ----- spaces
  make_impulse(rng, kind) {
    const P = { open: [1.3, 0.34, 3200, 0.03, 5], small: [0.7, 0.16, 4200, 0.006, 14], passage: [1.6, 0.42, 3000, 0.01, 16], chapel: [2.6, 0.7, 3600, 0.018, 14], cloister: [2.0, 0.5, 3400, 0.02, 12], hall: [4.2, 1.2, 3300, 0.028, 18], cathedral: [6.8, 2.1, 3000, 0.045, 24], cistern: [7.4, 2.4, 1900, 0.032, 30], crypt: [3.6, 1.0, 2200, 0.012, 22] }[kind];
    const [dur, tau, tone, pre, early] = P;
    const n = Math.floor(dur * SR);
    return [0, 1].map(() => {
      const a = new Float32Array(n);
      const start = Math.floor(pre * SR);
      const tail = Dsp.noise(n, rng);
      // the high frequencies die first
      let lp = 0;
      for (let i = start; i < n; i++) {
        const t = (i - start) / SR;
        const cut = tone * (0.28 + 0.72 * Math.exp(-t / (tau * 0.8)));
        const k = 1 - Math.exp((-TAU * cut) / SR);
        lp += (tail[i] - lp) * k;
        a[i] = lp * Math.exp(-t / tau) * Math.min(1, t / 0.03);
      }
      for (let e = 0; e < early; e++) { const at = Math.floor((pre * 0.4 + rng.next() * (pre + 0.07)) * SR); if (at < n) a[at] += rng.jitter(0.7) * (1 - e / early); }
      Dsp.fadeEnds(a, 0.0005, 0.3);
      let en = 0; for (let i = 0; i < n; i++) en += a[i] * a[i];
      const g = 1 / Math.sqrt(en || 1);
      for (let i = 0; i < n; i++) a[i] *= g * 0.62;
      return a;
    });
  }
}

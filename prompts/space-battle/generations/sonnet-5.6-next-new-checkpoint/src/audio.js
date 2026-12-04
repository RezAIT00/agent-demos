// ---------------------------------------------------------------------------
// audio.js — the whole soundtrack, synthesised. Voices are written sample by
// sample from seeded noise and oscillators into a few stems, positioned with the
// director camera, then mixed through an OfflineAudioContext (reverb from a
// synthetic impulse) and mastered here: DC block, BS.1770 loudness, true-peak
// limiter. The live page plays the very same rendered buffer.
// ---------------------------------------------------------------------------
const SOUND = (() => {
  const SR = 48000, DUR = 60, N = SR * DUR;
  const TARGET_LUFS = -14, CEILING_DB = -2.6;
  const STEMS = ['sfx', 'near', 'sub', 'music', 'verb', 'mverb'];

  // ------------------------------------------------------------------ helpers
  let NOISE = null, mix = null;
  const NLEN = 1 << 19, NMASK = NLEN - 1;
  const initNoise = () => {
    if (NOISE) return;
    NOISE = new Float32Array(NLEN);
    const r = makeRng(0x50d4);
    for (let i = 0; i < NLEN; i++) NOISE[i] = r.f() * 2 - 1;
  };
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const TAU_ = Math.PI * 2;

  // RBJ biquad
  class BQ {
    constructor(type, f, q = 0.707) {
      this.type = type; this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0;
      this.set(f, q);
    }
    set(f, q = this.q) {
      this.q = q;
      const w = TAU_ * clamp(f, 12, SR * 0.45) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
      let b0, b1, b2;
      if (this.type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
      else if (this.type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
      else { b0 = al; b1 = 0; b2 = -al; } // band pass, unity peak
      const a0 = 1 + al;
      this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = (-2 * c) / a0; this.a2 = (1 - al) / a0;
    }
    run(x) {
      const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
      this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
      return y;
    }
  }

  // add a mono voice into a stem. fn(u seconds, index) -> sample
  function voice(stem, t0, len, gain, pan, fn, send = 0, sendStem = 'verb') {
    if (!(gain > 1e-5)) return;
    const s = mix[stem], v = send > 0 ? mix[sendStem] : null;
    const i0 = Math.round(t0 * SR), n = Math.round(len * SR);
    const a = (clamp(pan, -1, 1) + 1) * Math.PI / 4;
    const gl = Math.cos(a) * gain * 1.414, gr = Math.sin(a) * gain * 1.414;
    const fade = Math.min(480, n >> 3) || 1;
    for (let k = 0; k < n; k++) {
      let x = fn(k / SR, k);
      const j = i0 + k;
      if (j < 0 || j >= N) continue;
      if (k > n - fade) x *= (n - k) / fade;
      s[0][j] += x * gl; s[1][j] += x * gr;
      if (v) { v[0][j] += x * gl * send; v[1][j] += x * gr * send; }
    }
  }
  const noiseAt = (seed) => {
    let p = (Math.floor(seed * 7919.13) & NMASK);
    return () => NOISE[(p = (p + 1) & NMASK)];
  };
  const env = (u, a, d) => (u < a ? u / a : Math.exp(-(u - a) / d));
  const swell = (u, len, a, r) => smoother(0, a, u) * (1 - smoother(len - r, len, u));

  // ------------------------------------------------------------- instruments
  // deep detonation: falling sine, a darkening roar and loose crackle
  function boom(t, gain, pan, size = 1, seed = 1, send = 0.3, stem = 'sfx') {
    const len = 0.9 + 1.7 * size;
    const nz = noiseAt(seed + 0.1), nz2 = noiseAt(seed + 3.7);
    const lp = new BQ('lp', 2400, 0.7), hp = new BQ('hp', 900, 0.7);
    let ph = 0, crack = 0;
    const f0 = 92 / Math.pow(size + 0.35, 0.45);
    voice(stem, t, len, gain, pan, (u, k) => {
      if ((k & 63) === 0) lp.set(130 + 2600 * Math.exp(-u * (5.5 / size)), 0.7);
      ph += TAU_ * (24 + f0 * Math.exp(-u * 4.5)) / SR;
      const body = Math.sin(ph) * env(u, 0.004, 0.28 + 0.42 * size);
      const roar = lp.run(nz()) * env(u, 0.002, 0.16 + 0.4 * size) * 1.9;
      if (nz2() > 0.9985) crack = 1;
      crack *= 0.986;
      return Math.tanh((body * 1.15 + roar + hp.run(nz2()) * crack * 0.55 * Math.exp(-u / (0.6 * size))) * 1.25);
    }, send);
  }
  // sub-only shove for the largest events
  function subDrop(t, gain, f0, f1, len, stem = 'sub') {
    let ph = 0;
    voice(stem, t, len, gain, 0, (u) => {
      ph += TAU_ * (f1 + (f0 - f1) * Math.exp(-u * 3.2)) / SR;
      return Math.sin(ph) * env(u, 0.006, len * 0.34);
    });
  }
  // railgun: supersonic snap, a thump in the frame and a ringing zing
  function railCrack(t, gain, pan, seed, bright = 1) {
    const nz = noiseAt(seed);
    const hp = new BQ('hp', 1400, 0.8), bp = new BQ('bp', 3200, 3);
    let ph = 0, ph2 = 0;
    const f = 1700 + 900 * hashI(seed * 131 | 0, 2);
    voice('sfx', t, 0.42, gain, pan, (u) => {
      const n = nz();
      ph += TAU_ * (46 + 120 * Math.exp(-u * 30)) / SR;
      ph2 += TAU_ * f * (1 - u * 0.5) / SR;
      return hp.run(n) * env(u, 0.0006, 0.018) * 1.4 * bright + Math.sin(ph) * env(u, 0.002, 0.07) * 0.95
        + bp.run(n) * env(u, 0.002, 0.09) * 0.8 + Math.sin(ph2) * env(u, 0.001, 0.05) * 0.16 * bright;
    }, 0.22);
  }
  function whoosh(t, len, gain, pan0, pan1, f0, f1, seed, q = 1.6, stem = 'sfx') {
    const nz = noiseAt(seed);
    const bp = new BQ('bp', f0, q);
    const s = mix[stem], v = mix.verb;
    const i0 = Math.round(t * SR), n = Math.round(len * SR);
    for (let k = 0; k < n; k++) {
      const u = k / n;
      if ((k & 63) === 0) bp.set(f0 * Math.pow(f1 / f0, u), q);
      const e = Math.pow(Math.sin(Math.PI * Math.min(0.999, u)), 1.6);
      const x = bp.run(nz()) * e * 2.4 * gain;
      const j = i0 + k;
      if (j < 0 || j >= N) continue;
      const a = (clamp(lerp(pan0, pan1, u), -1, 1) + 1) * Math.PI / 4;
      s[0][j] += x * Math.cos(a) * 1.414; s[1][j] += x * Math.sin(a) * 1.414;
      v[0][j] += x * 0.12; v[1][j] += x * 0.12;
    }
  }
  // struck glass / crystal: inharmonic partials
  function chime(t, base, gain, pan, decay, seed, stem = 'sfx', send = 0.7) {
    const ratios = [1, 2.756, 5.404, 8.933, 11.34];
    const ph = ratios.map((_, i) => hashI((seed * 97 | 0) + i, 5) * TAU_);
    const dt = ratios.map((r, i) => TAU_ * base * r * (1 + (hashI((seed * 53 | 0) + i, 9) - 0.5) * 0.012) / SR);
    voice(stem, t, decay * 4, gain, pan, (u) => {
      let x = 0;
      for (let i = 0; i < ratios.length; i++) {
        ph[i] += dt[i];
        x += Math.sin(ph[i]) * Math.exp(-u / (decay / (1 + i * 0.7))) / (1 + i * 1.3);
      }
      return x * Math.min(1, u / 0.002) * 0.6;
    }, send);
  }
  // shattering sheet: a shower of tiny glass strikes
  function shatter(t, gain, pan, spread, seed) {
    const r = makeRng((seed * 1000 | 0) + 7);
    for (let i = 0; i < 90; i++) {
      const d = Math.pow(r.f(), 2.1) * spread;
      chime(t + d, r.range(1500, 6200), gain * r.range(0.15, 0.5) * (1 - d / spread * 0.6), pan + r.range(-0.5, 0.5), r.range(0.03, 0.16), r.f() * 90, 'sfx', 0.5);
    }
    const nz = noiseAt(seed);
    const hp = new BQ('hp', 3000, 0.7);
    voice('sfx', t, 0.8, gain * 0.9, pan, (u) => hp.run(nz()) * env(u, 0.001, 0.13), 0.4);
  }
  // electric hex shield: buzzing arc
  function zap(t, gain, pan, seed) {
    const nz = noiseAt(seed);
    const bp = new BQ('bp', 1500 + 900 * hashI(seed * 71 | 0, 3), 2.2);
    let ph = 0;
    voice('sfx', t, 0.3, gain, pan, (u) => {
      ph += TAU_ * (96 + 40 * hashI(seed * 71 | 0, 4)) / SR;
      const gate = Math.sin(ph) > 0.15 ? 1 : 0.12;
      return (bp.run(nz()) * 2.2 + Math.sign(Math.sin(ph * 3.01)) * 0.16) * gate * env(u, 0.002, 0.07);
    }, 0.2);
  }
  function lanceTone(t0, dur, gain, pan, seed, big) {
    const nz = noiseAt(seed);
    const hp = new BQ('hp', 4200, 0.8), lp = new BQ('lp', 900, 3);
    const base = big ? 73.4 : 110;
    const p = [0, 0, 0, 0];
    let am = 0;
    voice('sfx', t0, dur + 0.18, gain, pan, (u, k) => {
      if ((k & 127) === 0) { lp.set(500 + 900 * smoother(0, 0.25, u) + 160 * Math.sin(u * 37 + seed), 3.2); am = 0.5 + Math.abs(NOISE[(k * 13 + (seed * 999 | 0)) & NMASK]); }
      let saw = 0;
      const det = [1, 1.007, 1.497, 2.011];
      for (let i = 0; i < 4; i++) {
        p[i] += base * det[i] / SR;
        p[i] -= Math.floor(p[i]);
        saw += (p[i] * 2 - 1) * (i === 2 ? 0.6 : 0.8);
      }
      const e = Math.min(1, u / 0.03) * (u > dur ? Math.max(0, 1 - (u - dur) / 0.16) : 1);
      return (lp.run(saw) * 0.5 + hp.run(nz()) * am * 0.28) * e;
    }, 0.25);
    chime(t0, big ? 880 : 1320, gain * 0.5, pan, 0.18, seed, 'sfx', 0.5);
  }

  // -------------------------------------------------------------- the score
  function padNote(t0, len, note, gain, pan, kind = 'choir', att = 0.8, rel = 1.2) {
    const f = midi(note);
    const detune = kind === 'brass' ? [0.996, 1, 1.0045] : [0.994, 1, 1.0063];
    const ph = [hashI(note * 7 | 0, 1), hashI(note * 7 | 0, 2), hashI(note * 7 | 0, 3)];
    const forms = kind === 'choir' ? [new BQ('bp', 720, 5), new BQ('bp', 1180, 7), new BQ('bp', 2750, 9)] : null;
    const lp = new BQ('lp', 900, 0.9);
    voice('music', t0, len, gain, pan, (u, k) => {
      const e = swell(u, len, att, rel);
      const vib = 1 + (kind === 'choir' ? 0.0055 : 0.0018) * Math.sin(TAU_ * 5.1 * u + note) * smoother(0.2, 1.2, u);
      let saw = 0;
      for (let i = 0; i < 3; i++) {
        ph[i] += f * detune[i] * vib / SR;
        ph[i] -= Math.floor(ph[i]);
        saw += ph[i] * 2 - 1;
      }
      saw *= 0.33;
      if (forms) return (forms[0].run(saw) * 2.4 + forms[1].run(saw) * 1.5 + forms[2].run(saw) * 0.6) * e;
      if ((k & 63) === 0) {
        const open = kind === 'brass' ? smoother(0, att * 1.1, u) * (1 - 0.35 * smoother(att, len, u)) : 0.35 + 0.15 * Math.sin(u * 0.9 + note);
        lp.set(f * (1.4 + (kind === 'brass' ? 9 : 4) * open), kind === 'brass' ? 1.3 : 0.8);
      }
      return Math.tanh(lp.run(saw) * (kind === 'brass' ? 2.4 : 1.2)) * e;
    }, kind === 'choir' ? 0.9 : 0.45, 'mverb');
  }
  const chord = (t0, len, notes, gain, kind, att, rel) => notes.forEach((n, i) => padNote(t0 + i * 0.015, len, n, gain, (i / Math.max(1, notes.length - 1)) * 1.1 - 0.55, kind, att, rel));
  function pulse(t, note, gain, cutoff, len = 0.28) {
    const f = midi(note);
    let a = 0, b = 0.3, s = 0;
    const lp = new BQ('lp', cutoff, 2.2);
    voice('music', t, len, gain, 0, (u, k) => {
      a += f / SR; a -= Math.floor(a);
      b += f * 1.006 / SR; b -= Math.floor(b);
      s += TAU_ * f * 0.5 / SR;
      if ((k & 63) === 0) lp.set(90 + cutoff * Math.exp(-u * 13), 2.4);
      return (lp.run(a + b - 1) * 0.8 + Math.sin(s) * 0.55) * env(u, 0.004, len * 0.32);
    }, 0.12, 'mverb');
  }
  function taiko(t, gain, pan = 0, pitch = 1) {
    const nz = noiseAt(t * 3.1);
    const lp = new BQ('lp', 420, 0.8);
    let ph = 0;
    voice('music', t, 0.9, gain, pan, (u) => {
      ph += TAU_ * pitch * (48 + 70 * Math.exp(-u * 22)) / SR;
      return Math.sin(ph) * env(u, 0.002, 0.2) + lp.run(nz()) * env(u, 0.001, 0.05) * 1.3;
    }, 0.4, 'mverb');
  }

  function composeScore() {
    const beat = 0.5; // 120 bpm
    // 1: the star crests. A single low D and a high held light.
    padNote(0.15, 6.2, 26, 0.32, 0, 'pad', 2.4, 2.0);
    padNote(0.7, 5.0, 38, 0.13, -0.2, 'pad', 2.2, 1.8);
    chord(1.1, 4.6, [74, 81, 86], 0.035, 'choir', 1.8, 1.8);
    // 2: Kharr. The ostinato starts and the brass answers the reveal.
    const ost = [38, 38, 45, 38, 41, 38, 44, 43];
    for (let t = 4.5, i = 0; t < 33.9; t += beat / 2, i++) {
      if (t > 9.4 && t < 13.5) continue;
      const rise = t < 13.5 ? smoother(4.5, 8, t) * 0.55 : 0.65 + 0.35 * smoother(24, 33, t);
      const n = ost[i % 8] + (t >= 28.5 ? 3 : 0) + (t >= 31.5 ? 2 : 0);
      pulse(t, n - 12, 0.2 * rise * (i % 8 === 0 ? 1.35 : 1), 380 + 1400 * smoother(13.5, 33, t));
      if (t > 24 && i % 2 === 0) pulse(t, n + 12, 0.045 * smoother(24, 30, t), 2400, 0.18);
    }
    chord(6.6, 3.2, [38, 45, 50], 0.12, 'brass', 0.9, 1.0);
    chord(7.9, 1.7, [41, 48, 53], 0.1, 'brass', 0.4, 0.7);
    // 3: the Veyl. Voices.
    chord(10.35, 4.4, [62, 69, 74, 76, 81], 0.075, 'choir', 0.5, 2.4);
    chord(10.9, 3.4, [50, 57], 0.09, 'pad', 1.2, 1.5);
    // 4/5/6: battle
    for (let t = 13.5; t < 24; t += beat) taiko(t, (t % 2 < 0.25 ? 0.34 : 0.16), (t % 1 < 0.25 ? -0.2 : 0.2), t % 2 < 0.25 ? 1 : 1.35);
    chord(13.5, 2.2, [38, 45, 50, 53], 0.1, 'brass', 0.12, 0.9);
    chord(16.0, 2.0, [62, 65, 69], 0.05, 'choir', 0.6, 0.8);
    chord(18.0, 3.0, [46, 53, 58], 0.08, 'brass', 0.7, 0.8);
    chord(21.0, 3.1, [36, 43, 48, 51], 0.1, 'brass', 1.6, 0.4);
    // 7: chase — rising
    for (let t = 24; t < 34; t += beat / 2) {
      const k = (t - 24) / 10;
      const step = Math.round((t - 24) / (beat / 2));
      if (step % 8 === 0 || step % 8 === 3 || step % 8 === 6 || (k > 0.6 && step % 2 === 0)) taiko(t, 0.16 + 0.2 * k, step % 3 === 0 ? -0.3 : 0.3, 1.1 + 0.5 * (step % 2));
    }
    chord(24, 4.6, [50, 57, 62], 0.05, 'pad', 1.5, 0.6);
    chord(28.5, 3.1, [53, 60, 65], 0.06, 'pad', 0.4, 0.5);
    chord(31.5, 2.7, [55, 62, 67, 70], 0.075, 'brass', 1.8, 0.2);
    // 8: held breath
    chord(34.4, 3.6, [38, 50, 57], 0.07, 'choir', 1.0, 0.9);
    // 9: the swarm — voices gather, the pulse returns beneath
    chord(38.0, 5.2, [57, 62, 65, 69], 0.065, 'choir', 2.2, 0.9);
    chord(40.2, 3.0, [74, 77, 81], 0.04, 'choir', 1.6, 0.8);
    for (let t = 38, i = 0; t < 47.3; t += beat / 2, i++) {
      const k = smoother(38, 47.3, t);
      pulse(t, ost[i % 8] - 12, 0.1 + 0.16 * k, 300 + 2000 * k);
      if (t > 43 && i % 4 === 0) taiko(t, 0.16 + 0.26 * smoother(43, 46.8, t), 0, 1);
    }
    // 10: charge — brass climbs in semitones
    chord(43.0, 1.5, [38, 45, 50], 0.1, 'brass', 0.6, 0.3);
    chord(44.3, 1.5, [39, 46, 51], 0.115, 'brass', 0.5, 0.3);
    chord(45.6, 1.7, [41, 48, 53, 56], 0.135, 'brass', 1.2, 0.12);
    // 11: after the shot
    chord(47.45, 2.4, [33, 45, 52], 0.12, 'brass', 0.1, 1.2);
    chord(48.4, 1.45, [62, 68, 74], 0.06, 'choir', 0.8, 0.08);
    // 12: Lightfall — everything
    chord(50.06, 3.9, [26, 38, 45, 50], 0.17, 'brass', 0.06, 1.8);
    chord(50.06, 4.6, [62, 69, 74, 77, 81], 0.08, 'choir', 0.12, 2.2);
    chord(53.75, 3.2, [34, 41, 46, 53], 0.11, 'brass', 0.05, 2.2);
    // 13: aftermath — a sparse aching chord, one voice moving
    chord(55.6, 4.35, [50, 57, 64, 65], 0.07, 'pad', 1.4, 1.6);
    chord(56.2, 3.75, [69, 76], 0.028, 'choir', 1.6, 1.6);
    padNote(56.3, 1.5, 77, 0.034, 0.1, 'choir', 0.5, 0.5);
    padNote(57.5, 2.45, 76, 0.036, 0.1, 'choir', 0.6, 1.4);
    padNote(55.8, 4.1, 26, 0.17, 0, 'pad', 1.4, 1.8);
  }

  // ------------------------------------------------------------ the battle
  async function composeBattle(battle, tick) {
    // director camera sampled once per 20 ms
    const camCache = new Map();
    const cam = (t) => {
      const k = clamp(Math.round(t * 50), 0, 50 * 60 - 1);
      let c = camCache.get(k);
      if (!c) {
        const tt = k / 50;
        const keep = Shots.override;
        Shots.override = null;
        const v = Shots.camera(tt, battle);
        Shots.override = keep;
        const fwd = v.fwd.clone().normalize();
        const right = V3().crossVectors(fwd, v.up).normalize();
        camCache.set(k, (c = { pos: v.pos.clone(), right, fwd, sector: tt < 4.5 ? 'dawn' : tt >= 24 && tt < 34 ? 'chase' : 'fleet' }));
      }
      return c;
    };
    // film time at which a sim time is shown (only differs inside bullet time)
    const filmOf = (sim) => {
      if (sim < 34 || sim >= BT.sim(37.999)) return sim;
      let lo = 34, hi = 38;
      for (let i = 0; i < 30; i++) {
        const m = (lo + hi) / 2;
        if (BT.sim(m) < sim) lo = m; else hi = m;
      }
      return lo;
    };
    // place an event: returns null when it is not in the sector on screen
    const place = (p, sim, ref, floor, sector = 'fleet') => {
      const t = filmOf(sim);
      if (t < 0 || t >= DUR) return null;
      const c = cam(t);
      if (c.sector !== sector) return null;
      const d = p.clone().sub(c.pos);
      const dist = d.length();
      return { t, dist, gain: Math.max(floor, Math.pow(ref / (ref + dist), 0.85)), pan: clamp(d.dot(c.right) / Math.max(dist, 1), -1, 1) * 0.85 };
    };

    // key picture events, for the sync check (film seconds)
    const marks = [];
    const mark = (name, t) => marks.push({ name, t: +t.toFixed(4) });
    mark('warp arrival: Ark', 10.35);
    mark('Talon 1 clamps release', LAUNCH_T[0]);
    mark('Talon 1 ignition', LAUNCH_T[0] + 0.62);
    mark('boulder shatter', 28.86);
    mark('first Talon explodes', T1_DIE);
    mark('second Talon breaks up', T2_DIE);
    mark('torpedo detonates (bullet time)', filmOf(TORP_T));
    mark('mass driver shot', SHOT_FIRE);
    mark('slug breaks the Ark shield', battle.heavy.tShield);
    mark('slug strikes the Ark', SHOT_HIT);
    mark('Lightfall hit', BEAM_T0);
    mark('reactor detonates', REACTOR_T);

    // ---- railguns: keep the loudest few in any 60 ms window ----
    const cracks = [];
    for (let i = 0; i < battle.muzzles.length; i++) {
      const m = battle.muzzles[i];
      const q = place(m.p, m.t, 1800, 0.24);
      if (q) cracks.push(Object.assign(q, { i, size: m.size }));
    }
    cracks.sort((a, b) => b.gain * b.size - a.gain * a.size);
    const taken = new Map();
    let crackN = 0;
    for (const c of cracks) {
      const slot = Math.floor(c.t / 0.06);
      if ((taken.get(slot) || 0) >= 2) continue;
      taken.set(slot, (taken.get(slot) || 0) + 1);
      const wide = c.t >= 13.5 && c.t < 18 ? 1.5 : 1;
      railCrack(c.t, 0.42 * wide * c.gain * Math.min(1.4, c.size / 6), c.pan, c.i * 0.37 + 1, c.dist < 1500 ? 1 : 0.7);
      crackN++;
    }
    // measure sync on the cracks that stand clear of their neighbours
    const loud = (c) => c.gain * Math.min(1.4, c.size / 6);
    for (const [a, b] of [[13.5, 18], [18, 21], [38, 43]]) {
      const inWindow = cracks.filter((c) => c.t >= a && c.t < b);
      const clear = (c) => !inWindow.some((o) => o !== c && Math.abs(o.t - c.t) < 0.13 && Math.abs(o.t - c.t) > 0.004 && loud(o) > 0.6 * loud(c));
      const best = inWindow.filter(clear).sort((x, y) => loud(y) - loud(x))[0] || inWindow.sort((x, y) => loud(y) - loud(x))[0];
      if (best) mark('railgun crack', best.t);
    }
    await tick('scoring the explosions', 0.16);
    // ---- explosions ----
    let boomN = 0;
    const blasts = [];
    battle.explosions.forEach((e, i) => {
      const sector = e.chase ? 'chase' : 'fleet';
      const q = place(e.p, e.t, e.r > 100 ? 4000 : e.r * 26, e.r > 60 ? 0.22 : e.flak ? 0.015 : 0.045, sector);
      if (!q) return;
      if (e.flak) { if (i % 3 === 0) boom(q.t, 0.14 * q.gain, q.pan, 0.14, i * 0.71, 0.2); return; }
      if (e.r >= 200) return; // the reactor has its own score
      const size = clamp(Math.pow(e.r / 45, 0.6), 0.18, 1.5);
      const chained = e.t > BEAM_T0 + 0.1 && e.t < REACTOR_T - 0.1 ? 1.7 : 1;
      boom(q.t, (0.2 + 0.3 * size) * q.gain * chained, q.pan, size, i * 0.71 + 5, 0.34);
      if (e.r > 45 && q.gain > 0.2) subDrop(q.t, 0.2 * q.gain, 70, 24, 1.2);
      blasts.push({ t: q.t, w: (0.2 + 0.3 * size) * q.gain });
      boomN++;
    });
    const picked = [];
    for (const b of blasts.slice().sort((x, y) => y.w - x.w)) {
      const clear = !blasts.some((o) => Math.abs(o.t - b.t) < 0.2 && Math.abs(o.t - b.t) > 0.004 && o.w > 0.6 * b.w);
      const named = marks.some((m) => Math.abs(m.t - b.t) < 0.3);
      if (picked.length < 6 && clear && !named && !picked.some((p) => Math.abs(p - b.t) < 0.8)) picked.push(b.t);
    }
    picked.forEach((t) => mark('explosion', t));
    // ---- missiles: motors rushing past ----
    let mi = 0;
    for (const m of battle.missiles) {
      mi++;
      const q = place(pathAt(m.path, 0.1), m.t0 + 0.1, 900, 0.07);
      if (q && mi % 3 === 0) whoosh(q.t - 0.05, 0.9, 0.1 * q.gain, q.pan, q.pan * 0.3, 700 + (mi % 7) * 90, 2300, mi * 0.9);
      // closest approach to the camera
      let best = 1e9, bt = -1;
      for (let a = 0; a < m.life; a += 0.15) {
        const t = m.t0 + a;
        if (t < 0 || t >= DUR || cam(t).sector !== 'fleet') continue;
        const d = pathAt(m.path, a).distanceTo(cam(t).pos);
        if (d < best) { best = d; bt = t; }
      }
      if (bt > 0 && best < 700) {
        const pl = place(pathAt(m.path, bt - m.t0), bt, 140, 0.03);
        if (pl) whoosh(pl.t - 0.28, 0.6, 0.3 * pl.gain, pl.pan - 0.5, pl.pan + 0.5, 3200, 600, mi * 1.7, 2.2);
      }
    }
    await tick('tuning the lances and shields', 0.3);
    // ---- lance beams ----
    battle.lances.forEach((L, i) => {
      const a = battle.emitterOf(L.sk, L.si, L.t0 + 0.1);
      const q = place(a, L.t0, L.sk === 'ark' ? 2600 : 1400, 0.09);
      if (q) lanceTone(q.t, L.t1 - L.t0, (L.sk === 'ark' ? 0.2 : 0.14) * q.gain, q.pan, i * 1.3 + 2, L.sk === 'ark');
    });
    // ---- shields: glass for the Veyl, arcs for the Kharr ----
    let hitN = 0;
    const lastHit = new Map();
    for (const [key, hits] of Object.entries(battle.hits)) {
      const veyl = key === 'ark' || key.startsWith('lancer');
      const idx = key === 'ark' || key === 'dread' ? 0 : +key.replace(/\D+/g, '');
      const kind = key === 'ark' ? 'ark' : key === 'dread' ? 'dread' : veyl ? 'lancer' : 'escort';
      for (const h of hits.slice().sort((a, b) => a.t - b.t)) {
        if (h.t > (battle.shatterAt[key] ?? 1e9) || h.t < 11.5 || h.t > 60) continue;
        const slot = key + ':' + Math.floor(h.t / 0.09);
        if (lastHit.has(slot)) continue;
        lastHit.set(slot, 1);
        const p = targetXf(kind, idx, h.t).p;
        const q = place(p, h.t, 420, 0.03);
        if (!q) continue;
        hitN++;
        if (veyl) chime(q.t, 1100 + 900 * hashI(hitN, 3), 0.2 * q.gain, q.pan, 0.16, hitN * 0.77, 'sfx', 0.6);
        else zap(q.t, 0.17 * q.gain, q.pan, hitN * 0.53);
      }
    }
    // ---- shields breaking ----
    for (const [key, t] of Object.entries(battle.shatterAt)) {
      const f = filmOf(t);
      shatter(f, key === 'ark' ? 0.7 : 0.4, 0, key === 'ark' ? 1.1 : 1.6, t);
      boom(f, 0.3, 0, 0.8, t + 3, 0.5);
    }
    // ---- point defence chatter ----
    const chatter = (t0, t1, rate, gain, pan, seed) => {
      for (let t = t0, i = 0; t < t1; t += 1 / rate, i++) {
        const nz = noiseAt(seed + i * 0.13);
        const bp = new BQ('bp', 900 + 500 * hashI(i, seed | 0), 2.5);
        voice('sfx', t + (hashI(i, 5) - 0.5) * 0.008, 0.07, gain * (0.7 + 0.6 * hashI(i, 7)), pan, (u) => bp.run(nz()) * env(u, 0.0008, 0.012) * 3 + Math.sin(TAU_ * 130 * u) * env(u, 0.001, 0.012), 0.15);
      }
    };
    chatter(13.8, 15.2, 24, 0.055, -0.5, 11);
    chatter(15.6, 17.9, 27, 0.05, 0.4, 12);
    chatter(18.1, 19.9, 31, 0.1, -0.6, 13);
    chatter(20.2, 20.9, 31, 0.07, 0.5, 14);
    chatter(38.2, 40.0, 25, 0.035, -0.4, 15);

    // ---- Dreadnought: the weight of the thing ----
    const rumble = (t0, t1, gain, att, rel, seed) => {
      const nz = noiseAt(seed);
      const lp = new BQ('lp', 90, 0.9);
      let a = 0, b = 0;
      voice('sub', t0, t1 - t0, gain, 0, (u) => {
        a += TAU_ * 36.7 / SR; b += TAU_ * 37.45 / SR;
        return (lp.run(nz()) * 5.5 + Math.sin(a) * 0.4 + Math.sin(b) * 0.4) * swell(u, t1 - t0, att, rel);
      });
    };
    rumble(4.35, 9.4, 0.28, 0.5, 0.8, 21);
    rumble(21.0, 24.2, 0.22, 0.3, 0.4, 22);
    rumble(43.0, 47.4, 0.3, 1.5, 0.1, 23);
    // hull creaks and turret servos
    for (const [t, f, p] of [[4.9, 190, -0.4], [5.7, 143, 0.3], [6.5, 228, -0.1]]) {
      const lp = new BQ('bp', f * 2, 12);
      let ph = 0;
      voice('sfx', t, 0.9, 0.09, p, (u) => { ph += f * (1 + 0.12 * Math.sin(u * 9)) / SR; ph -= Math.floor(ph); return lp.run(ph * 2 - 1) * 3 * swell(u, 0.9, 0.1, 0.5); }, 0.6);
    }
    for (let i = 0; i < 6; i++) {
      const t = 6.85 + i * 0.07;
      const bp = new BQ('bp', 900, 4);
      let ph = 0;
      voice('sfx', t, 1.15, 0.045, (i - 2.5) * 0.25, (u, k) => {
        const f = 120 + 190 * smoother(0, 0.35, u) * (1 - smoother(0.75, 1.1, u)) + i * 11;
        ph += f / SR; ph -= Math.floor(ph);
        if ((k & 63) === 0) bp.set(f * 5.5, 4);
        return bp.run(ph * 2 - 1) * 2.2 * swell(u, 1.15, 0.08, 0.1) + (u > 1.08 ? NOISE[k & NMASK] * Math.exp(-(u - 1.08) * 90) : 0);
      }, 0.3);
    }
    // sunrise: the arc ignites
    subDrop(1.0, 0.35, 58, 27, 2.8);
    chime(1.25, 587.3, 0.1, 0.4, 1.4, 3, 'sfx', 1);
    chime(1.95, 880, 0.06, 0.55, 1.2, 4, 'sfx', 1);
    // cuts that deserve a hit
    subDrop(4.5, 0.3, 80, 30, 1.1);

    // ---- warp arrivals: reverse swell, glass chime, pressure drop ----
    battle.warps.forEach((w, i) => {
      const big = w.r > 400, mid = w.r > 100;
      const q = place(w.p, w.t, 5000, big ? 0.7 : 0.25);
      if (!q) return;
      if (mid) {
        const len = big ? 1.35 : 0.5;
        const nz = noiseAt(i * 2.3 + 40);
        const bp = new BQ('bp', 300, 2);
        let ph = 0;
        voice('sfx', q.t - len - (big ? 0.07 : 0.01), len, (big ? 0.55 : 0.2) * q.gain, q.pan, (u, k) => {
          const x = u / len;
          if ((k & 63) === 0) bp.set(220 * Math.pow(18, x), 2.4);
          ph += TAU_ * (110 + 700 * x * x) / SR;
          return (bp.run(nz()) * 2.4 + Math.sin(ph) * 0.25) * x * x * x * (x > 0.985 ? (1 - x) / 0.015 : 1);
        }, 0.35);
        const base = big ? 523.25 : [783.99, 698.46, 880, 659.25, 987.77, 587.33][i % 6];
        chime(q.t, base, (big ? 0.34 : 0.14) * q.gain, q.pan, big ? 1.5 : 0.7, i * 3.1, 'sfx', 0.9);
        chime(q.t + 0.03, base * 1.5, (big ? 0.2 : 0.08) * q.gain, -q.pan, big ? 1.2 : 0.5, i * 4.7, 'sfx', 0.9);
        subDrop(q.t, (big ? 0.75 : 0.25) * q.gain, big ? 95 : 120, 21, big ? 2.2 : 0.8);
        if (big) {
          boom(q.t, 0.42, q.pan, 1.2, 77, 0.6);
          railCrack(q.t, 0.4, q.pan, 78, 1.4);
        }
      } else if (i % 2 === 0) chime(q.t, 1400 + 900 * hashI(i, 8), 0.05 * q.gain, q.pan, 0.2, i * 1.9);
    });

    // ---- Talons launching: clamps, ignition, roar past with Doppler ----
    const roar = (posFn, t0, t1, gain, ref, seed, sector, baseF = 82) => {
      const n = Math.round((t1 - t0) * SR);
      const nz = noiseAt(seed);
      const lp = new BQ('lp', 1200, 0.8), bp = new BQ('bp', 520, 1.4);
      const s = mix.sfx;
      let ph = 0, ph2 = 0, g = 0, pan = 0, dop = 1, gT = 0, panT = 0, dopT = 1;
      for (let k = 0; k < n; k++) {
        const t = t0 + k / SR;
        if ((k & 479) === 0) {
          const tt = Math.min(t, DUR - 0.03);
          const c = cam(tt);
          const p = posFn(tt);
          const d = p.clone().sub(c.pos);
          const dist = d.length();
          const d2 = posFn(tt + 0.02).sub(cam(Math.min(tt + 0.02, DUR - 0.001)).pos).length();
          const vr = clamp((d2 - dist) / 0.02, -420, 420);
          dopT = c.sector === sector ? 620 / (620 + vr) : 1;
          gT = c.sector === sector ? Math.pow(ref / (ref + dist), 1.7) : 0;
          panT = clamp(d.dot(c.right) / Math.max(dist, 1), -1, 1) * 0.9;
          lp.set((300 + 2600 * Math.pow(ref / (ref + dist), 0.9)) * dopT, 0.8);
          bp.set(480 * dopT, 1.4);
        }
        g += (gT - g) * 0.004; pan += (panT - pan) * 0.003; dop += (dopT - dop) * 0.003;
        ph += baseF * dop / SR; ph -= Math.floor(ph);
        ph2 += baseF * 2.02 * dop / SR; ph2 -= Math.floor(ph2);
        const w = nz();
        const x = Math.tanh((lp.run(w) * 0.8 + bp.run(w) * 2.4 + (ph * 2 - 1) * 0.75 + (ph2 * 2 - 1) * 0.4) * 1.2);
        const j = Math.round(t * SR);
        if (j < 0 || j >= N) continue;
        const a = (pan + 1) * Math.PI / 4;
        const e = g * gain * smoother(0, 0.12, k / SR) * smoother(0, 0.12, (n - k) / SR);
        s[0][j] += x * e * Math.cos(a) * 1.414; s[1][j] += x * e * Math.sin(a) * 1.414;
      }
    };
    LAUNCH_T.forEach((t0, i) => {
      if (t0 > 23.9) return;
      chime(t0 - 0.02, 210, 0.2, -0.2, 0.2, i + 60);
      boom(t0, 0.12, -0.2, 0.2, i + 61, 0.2);
      whoosh(t0 + 0.58, 0.5, 0.35, -0.1, 0.2, 200, 2600, i + 63, 1.1);
      boom(t0 + 0.62, 0.22, 0, 0.35, i + 65, 0.2);
      roar((t) => talonPos(i, t), t0 + 0.6, Math.min(24, t0 + 2.9), 0.5, 80, i * 5 + 70, 'fleet', 74 + i * 6);
    });
    await tick('flying the ring chase', 0.4);
    // ---- ring chase ----
    roar((t) => chaseTalonPos(0, t), 24, T1_DIE, 0.34, 26, 90, 'chase', 78);
    roar((t) => chaseTalonPos(1, t), 24, T2_DIE, 0.34, 26, 91, 'chase', 88);
    // hero drive: a singing gravitic hum
    {
      let a = 0, b = 0, c = 0;
      const nz = noiseAt(92);
      const bp = new BQ('bp', 2600, 2);
      voice('sfx', 24, 10, 0.06, 0, (u) => {
        const t = 24 + u;
        const f = 146.8 * (1 + 0.025 * Math.sin(u * 3.1) + 0.12 * smoother(FLIP0 - 0.1, FLIP0 + 0.3, t) * (1 - smoother(FLIP1, FLIP1 + 0.4, t)));
        a += TAU_ * f / SR; b += TAU_ * f * 1.503 / SR; c += TAU_ * f * 2.99 / SR;
        const inside = smoother(27.3, 27.4, t) * (1 - smoother(28.55, 28.62, t));
        return (Math.sin(a) + 0.6 * Math.sin(b + Math.sin(a * 0.5)) + 0.25 * Math.sin(c) + bp.run(nz()) * 0.5) * (1 - inside * 0.4);
      }, 0.1);
      // inside the canopy: glyph chirps
      for (let i = 0; i < 13; i++) {
        const t = 27.4 + i * 0.09 + 0.03 * hashI(i, 3);
        const f = midi(86 + [0, 3, 7, 10, 12, 7, 15][i % 7]);
        voice('near', t, 0.06, 0.05, (hashI(i, 4) - 0.5) * 1.4, (u) => Math.sin(TAU_ * f * u) * env(u, 0.003, 0.016), 0.5);
      }
    }
    // tracers whipping past
    (battle.chaseShots || []).forEach((s, i) => {
      const q = place(s.p, s.t, 22, 0.1, 'chase');
      if (!q) return;
      whoosh(q.t, 0.17, 0.2 * q.gain, q.pan - 0.4, q.pan + 0.4, 5200, 900, i * 0.61 + 120, 3.5);
      if (i % 2 === 0) railCrack(q.t - 0.02, 0.1 * q.gain, q.pan, i * 0.41 + 130, 0.7);
    });
    // boulder shatter, return fire, the two deaths
    boom(28.86, 0.4, 0.4, 0.55, 140, 0.3);
    railCrack(28.86, 0.3, 0.4, 142, 1.2);
    shatter(28.862, 0.26, 0.45, 0.9, 141);
    for (let t = FLIP1 + 0.08, i = 0; t < T1_DIE; t += 0.14, i++) lanceTone(t, 0.07, 0.13, (i % 2 ? 0.2 : -0.2), i + 150, false);
    chime(T2_DIE, 164, 0.2, -0.3, 0.45, 160, 'sfx', 0.4);
    // the two kills are the point of the chase: give them their own weight
    for (const [t, pn, seed] of [[T1_DIE, 0.2, 161], [T2_DIE, -0.3, 163]]) {
      railCrack(t, 0.42, pn, seed, 1.3);
      boom(t, 0.62, pn, 0.75, seed + 1, 0.35);
      subDrop(t, 0.34, 92, 28, 0.9);
    }

    // ---- bullet time: the warhead ----
    const tb = filmOf(TORP_T);
    railCrack(tb, 0.7, 0.1, 169, 1.4);
    boom(tb, 0.9, 0.15, 1.5, 170, 0.6);
    subDrop(tb, 0.7, 88, 22, 2.8);
    chime(tb + 0.02, 311, 0.22, 0.1, 1.6, 171, 'sfx', 1);
    whoosh(33.4, 1.2, 0.26, -0.9, 0.1, 400, 3400, 172);
    // the snap back
    whoosh(37.2, 0.42, 0.45, 0.6, -0.6, 300, 4800, 173, 1.2);
    boom(37.6, 0.55, 0, 0.9, 174, 0.35);
    subDrop(37.6, 0.5, 110, 28, 1.0);

    // ---- the swarm ----
    {
      const r = makeRng(0x5ea2);
      for (let i = 0; i < 900; i++) {
        const t = 38.05 + Math.pow(r.f(), 0.8) * 4.7;
        const k = smoother(38, 41.5, t);
        const f = midi([74, 77, 81, 84, 86, 89, 93][r.int(0, 6)]) * (1 + (r.f() - 0.5) * 0.01);
        const g = 0.011 * (0.4 + k) * (1 - smoother(42.2, 43.0, t) * 0.7);
        voice('sfx', t, 0.09, g, r.range(-1, 1), (u) => Math.sin(TAU_ * f * u * (1 + u * 0.8)) * env(u, 0.012, 0.022), 0.8);
      }
      const nz = noiseAt(180);
      const bp = new BQ('bp', 1400, 0.9);
      voice('sfx', 38, 5, 0.09, 0, (u, k) => {
        if ((k & 127) === 0) bp.set(700 + 2200 * (0.5 + 0.5 * Math.sin(u * 2.3)), 1.1);
        return bp.run(nz()) * swell(u, 5, 1.4, 0.8) * (0.6 + 0.4 * Math.sin(TAU_ * 11 * u + Math.sin(u * 3)));
      }, 0.5);
      // segments light in sequence
      for (let s = 0; s < 48; s += 2) {
        const t = 39.9 + 1.15 + s * 0.027;
        chime(t, midi([62, 65, 69, 72, 74, 77, 81, 84][(s / 2) % 8] + Math.floor(s / 16) * 5), 0.07, ((s / 48) - 0.5) * 1.5, 0.35, s + 190, 'sfx', 0.8);
      }
    }
    await tick('charging the mass driver', 0.52);
    // ---- mass driver charging ----
    for (let k = 0; k < battle.dread.coilX.length; k++) {
      const t = 43.05 + k * 0.062;
      if (t > 47.2) break;
      const f = 55 * Math.pow(2, k / 16);
      let ph = 0;
      const nz = noiseAt(200 + k);
      voice('sfx', t, 0.45, 0.1 + 0.002 * k, ((k % 2) - 0.5) * 0.5, (u) => { ph += TAU_ * f * (1 + 0.6 * Math.exp(-u * 30)) / SR; return Math.tanh(Math.sin(ph) * 2.5) * env(u, 0.003, 0.09) + nz() * env(u, 0.001, 0.012) * 0.6; }, 0.4);
    }
    {
      const p = [0, 0, 0, 0, 0];
      const lp = new BQ('lp', 800, 2);
      voice('sfx', 43.0, 4.34, 0.17, 0, (u, i) => {
        const x = u / 4.34;
        let s = 0;
        const mults = [1, 1.005, 2.0, 3.01, 4.97];
        const f = 45 * Math.pow(15, x * x * 0.8 + x * 0.2);
        for (let j = 0; j < 5; j++) { p[j] += f * mults[j] / SR; p[j] -= Math.floor(p[j]); s += (p[j] * 2 - 1) / (1 + j * 0.7); }
        if ((i & 63) === 0) lp.set(300 + 6000 * x * x, 2.2);
        return lp.run(s) * (0.15 + 0.85 * x * x) * smoother(0, 0.5, u) * (1 + 0.25 * Math.sin(TAU_ * (3 + 22 * x) * u) * x);
      }, 0.3);
      const r = makeRng(0xa2c);
      for (let i = 0; i < 240; i++) {
        const t = 43.2 + Math.pow(r.f(), 0.55) * 4.1;
        zap(t, 0.03 + 0.07 * smoother(43, 47, t), r.range(-0.8, 0.8), r.f() * 500);
      }
    }
    // ---- THE SHOT ----
    {
      railCrack(SHOT_FIRE, 1.05, 0, 300, 1.4);
      railCrack(SHOT_FIRE + 0.012, 0.7, -0.3, 301, 1);
      boom(SHOT_FIRE, 0.9, 0, 1.4, 302, 0.45);
      subDrop(SHOT_FIRE, 0.95, 130, 24, 2.2);
      chime(SHOT_FIRE, 98, 0.35, 0, 1.2, 303, 'sfx', 0.6);
      chime(SHOT_FIRE + 0.02, 147, 0.22, 0.2, 1.0, 304, 'sfx', 0.6);
      whoosh(SHOT_FIRE + 0.05, battle.heavy.tShield - SHOT_FIRE, 0.5, -0.6, 0.7, 5000, 500, 305, 1.1);
      railCrack(battle.heavy.tShield, 0.75, 0.2, 308, 1.4);
      boom(battle.heavy.tShield, 0.7, 0.2, 1.0, 306, 0.5);
      boom(SHOT_HIT, 0.75, 0.1, 1.5, 307, 0.5);
      subDrop(SHOT_HIT, 0.6, 76, 23, 1.6);
    }
    // ---- Lightfall ----
    {
      // the lens drawing in
      const nz = noiseAt(320);
      const bp = new BQ('bp', 500, 3);
      let ph = 0;
      voice('sfx', 48.9, 0.98, 0.34, 0.5, (u, k) => {
        const x = u / 0.98;
        if ((k & 63) === 0) bp.set(400 * Math.pow(22, x), 3);
        ph += TAU_ * (220 + 1800 * x * x * x) / SR;
        return (bp.run(nz()) * 2 + Math.sin(ph) * 0.3) * x * x * (x > 0.97 ? (1 - x) / 0.03 : 1);
      }, 0.15);
      // ... one breath of nothing ... and then everything
      const t = BEAM_T0;
      boom(t, 1.0, 0, 1.8, 330, 0.7);
      boom(t + 0.03, 0.8, -0.5, 1.4, 331, 0.5);
      subDrop(t, 1.15, 120, 22, 3.6);
      railCrack(t, 1.1, 0.2, 332, 1.5);
      chime(t, 196, 0.35, 0, 2.2, 333, 'sfx', 1);
      shatter(t + 0.01, 0.3, 0.2, 0.8, 334);
      // the beam itself
      const n2 = noiseAt(335);
      const lp = new BQ('lp', 1800, 1.1), hp = new BQ('hp', 5200, 0.8);
      const p = [0, 0, 0];
      voice('sfx', t, BEAM_T1 - t + 0.4, 0.42, 0, (u, k) => {
        let s = 0;
        const fs = [41.2, 61.9, 82.9];
        for (let j = 0; j < 3; j++) { p[j] += fs[j] / SR; p[j] -= Math.floor(p[j]); s += p[j] * 2 - 1; }
        if ((k & 127) === 0) lp.set(1100 + 900 * Math.abs(NOISE[(k * 7) & NMASK]), 1.2);
        const w = n2();
        const e = Math.min(1, u / 0.05) * (1 - smoother(BEAM_T1 - t - 0.1, BEAM_T1 - t + 0.4, u));
        return Math.tanh((lp.run(s * 0.8 + w * 0.9) * 1.7 + hp.run(w) * 0.25)) * e;
      }, 0.25);
      // she breaks: tearing steel
      for (const [tt, f, pn] of [[51.8, 74, -0.4], [52.15, 52, 0.35], [52.7, 96, -0.1], [53.2, 61, 0.5], [54.6, 47, -0.5], [55.4, 68, 0.3]]) {
        const bq = new BQ('bp', f * 4, 9), n3_ = noiseAt(tt);
        let ph2 = 0;
        voice('sfx', tt, 1.3, 0.16, pn, (u, k) => {
          const ff = f * (1 - 0.28 * u / 1.3 + 0.06 * Math.sin(u * 23));
          ph2 += ff / SR; ph2 -= Math.floor(ph2);
          if ((k & 63) === 0) bq.set(ff * (4 + 2 * Math.sin(u * 5)), 8);
          return bq.run(ph2 * 2 - 1 + n3_() * 0.4) * 2.8 * swell(u, 1.3, 0.12, 0.6);
        }, 0.55);
      }
      // the reactor
      boom(REACTOR_T, 1.15, 0, 2.2, 340, 0.8);
      boom(REACTOR_T + 0.12, 0.7, 0.4, 1.4, 341, 0.6);
      subDrop(REACTOR_T, 1.05, 100, 20, 4.0);
      railCrack(REACTOR_T, 0.8, -0.2, 342, 1.2);
      whoosh(REACTOR_T + 0.1, 2.2, 0.5, -0.7, 0.7, 1800, 140, 343, 0.8);
    }
    // ---- aftermath ----
    {
      let a = 0, b = 0;
      voice('near', 55.9, 4.05, 0.05, -0.2, (u) => {
        const t = 55.9 + u;
        const wob = 1 + 0.03 * Math.sin(u * 7.3) * Math.sin(u * 2.1);
        a += TAU_ * 110 * wob / SR; b += TAU_ * 164.8 * wob / SR;
        return (Math.sin(a) + 0.5 * Math.sin(b + 0.7 * Math.sin(a))) * swell(u, 4.05, 0.6, 1.4) * (1 - 0.5 * Math.pow(Math.abs(Math.sin(t * 5.3)), 8)) * (0.45 + 0.55 * Math.exp(-Math.pow((t - 57.6) / 1.1, 2)));
      }, 0.4);
      const nz = noiseAt(360);
      const hp = new BQ('hp', 3800, 0.7);
      voice('near', 56.3, 3.5, 0.035, -0.2, (u) => hp.run(nz()) * swell(u, 3.5, 0.8, 1.4) * (0.6 + 0.4 * Math.sin(u * 13) * Math.sin(u * 4.4)), 0.5);
      subDrop(56.0, 0.35, 50, 26, 2.4);
    }
    marks.sort((a, b) => a.t - b.t);
    return { cracks: crackN, booms: boomN, shieldHits: hitN, marks };
  }

  // ----------------------------------------------------------------- the mix
  // bullet time: the world's sound slows, sinks and muffles, then snaps back
  function bulletWarp(stems) {
    const a = 34.68, b = 37.6;
    const rateAt = (t) => lerp(1, 0.24, smoother(a, a + 0.42, t)) ;
    const i0 = Math.round(a * SR), i1 = Math.round(b * SR);
    for (const name of stems) {
      for (let ch = 0; ch < 2; ch++) {
        const buf = mix[name][ch];
        const src = buf.slice(i0 - 1, i1 + 2);
        let read = 1;
        const lp = new BQ('lp', 18000, 0.8);
        for (let i = i0; i < i1; i++) {
          const t = i / SR;
          read += rateAt(t);
          const j = Math.floor(read), f = read - j;
          const x = j + 1 < src.length ? src[j] * (1 - f) + src[j + 1] * f : 0;
          if ((i & 63) === 0) lp.set(18000 * Math.pow(480 / 18000, smoother(a, a + 0.45, t) * (1 - smoother(37.34, 37.6, t))), 0.85);
          const y = lp.run(x) * (1 + 0.5 * smoother(a, a + 0.5, t) * (1 - smoother(37.3, 37.6, t)));
          const back = smoother(37.46, 37.6, t);
          buf[i] = y * (1 - back) + buf[i] * back;
        }
      }
    }
    // suspended: a deep drone and a slow heartbeat
    let ph = 0, ph2 = 0;
    voice('sub', 34.9, 2.7, 0.2, 0, (u) => { ph += TAU_ * 41 / SR; ph2 += TAU_ * 61.7 / SR; return (Math.sin(ph) + 0.4 * Math.sin(ph2)) * swell(u, 2.7, 0.7, 0.25); });
    for (const t of [35.35, 36.2, 37.0]) {
      subDrop(t, 0.34, 70, 34, 0.45);
      subDrop(t + 0.16, 0.2, 60, 32, 0.4);
    }
  }

  function impulse(ctx, seconds, decay, seed, bright) {
    const n = Math.floor(seconds * SR);
    const buf = ctx.createBuffer(2, n, SR);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      const nz = noiseAt(seed + ch * 7.7);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const k = Math.min(0.95, bright + (1 - bright) * (t / seconds));
        lp += (nz() - lp) * (1 - k);
        d[i] = lp * Math.exp(-t / decay) * Math.min(1, t / 0.012);
      }
    }
    return buf;
  }

  async function mixdown() {
    const ctx = new OfflineAudioContext(2, N, SR);
    const src = (name) => {
      const b = ctx.createBuffer(2, N, SR);
      b.copyToChannel(mix[name][0], 0);
      b.copyToChannel(mix[name][1], 1);
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.start(0);
      return s;
    };
    const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    // Every summing node takes exactly two inputs. The engine adds the inputs of
    // a node in no fixed order, and float addition of three or more depends on
    // order; of two it does not. That keeps repeated renders bit-identical.
    const sum2 = (a, b) => { const g = gain(1); a.connect(g); b.connect(g); return g; };
    const chain = (...nodes) => { for (let i = 1; i < nodes.length; i++) nodes[i - 1].connect(nodes[i]); return nodes[nodes.length - 1]; };
    const sfx = chain(src('sfx'), gain(0.95));
    const near = chain(src('near'), gain(1.0));
    const subLp = ctx.createBiquadFilter();
    subLp.type = 'lowpass'; subLp.frequency.value = 220;
    const sub = chain(src('sub'), subLp, gain(0.8));
    const reverb = (name, len, decay, seed, bright, level) => {
      const conv = ctx.createConvolver();
      conv.buffer = impulse(ctx, len, decay, seed, bright);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 140;
      return chain(src(name), hp, conv, gain(level));
    };
    const wet = reverb('verb', 3.2, 0.85, 501, 0.55, 0.55);
    const mwet = reverb('mverb', 4.4, 1.35, 601, 0.4, 0.7);
    // the score ducks away for the near-silence before Lightfall
    const duck = ctx.createGain();
    duck.gain.setValueAtTime(0.92, 0);
    duck.gain.setValueAtTime(0.92, 49.84);
    duck.gain.linearRampToValueAtTime(0.0001, 49.9);
    duck.gain.setValueAtTime(0.0001, 50.035);
    duck.gain.linearRampToValueAtTime(0.95, 50.045);
    sum2(chain(src('music'), gain(1)), mwet).connect(duck);
    sum2(sum2(sum2(sfx, near), sum2(sub, wet)), duck).connect(ctx.destination);
    const out = await ctx.startRendering();
    return [out.getChannelData(0).slice(), out.getChannelData(1).slice()];
  }

  // ------------------------------------------------------------- mastering
  // BS.1770-4 integrated loudness at 48 kHz
  function loudness(ch) {
    const k = (x) => {
      const out = new Float32Array(x.length);
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, w1 = 0, w2 = 0;
      for (let i = 0; i < x.length; i++) {
        const v = x[i];
        const y = 1.53512485958697 * v - 2.69169618940638 * x1 + 1.19839281085285 * x2 + 1.69065929318241 * y1 - 0.73248077421585 * y2;
        x2 = x1; x1 = v;
        const z = y - 2 * y1 + y2 + 1.99004745483398 * w1 - 0.99007225036621 * w2;
        y2 = y1; y1 = y;
        w2 = w1; w1 = z;
        z2 = z1; z1 = z;
        out[i] = z;
      }
      return out;
    };
    const l = k(ch[0]), r = k(ch[1]);
    const block = 19200, hop = 4800, powers = [];
    for (let s = 0; s + block <= l.length; s += hop) {
      let p = 0;
      for (let i = s; i < s + block; i++) p += l[i] * l[i] + r[i] * r[i];
      powers.push(p / block);
    }
    const lk = (p) => -0.691 + 10 * Math.log10(p + 1e-12);
    const abs = powers.filter((p) => lk(p) > -70);
    const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
    const rel = lk(mean(abs)) - 10;
    return lk(mean(abs.filter((p) => lk(p) > rel)));
  }
  // 4x oversampled peak per sample (windowed-sinc interpolation)
  const TAPS = (() => {
    const out = [];
    for (let p = 1; p < 4; p++) {
      const h = [];
      for (let n = -7; n <= 8; n++) {
        const x = n - p / 4;
        h.push((Math.sin(Math.PI * x) / (Math.PI * x)) * (0.5 + 0.5 * Math.cos((Math.PI * x) / 8.5)));
      }
      out.push(h);
    }
    return out;
  })();
  function peakEnvelope(ch) {
    const n = ch[0].length, env_ = new Float32Array(n);
    for (const x of ch) {
      for (let i = 0; i < n; i++) {
        let m = Math.abs(x[i]);
        if (m > 0.2 || (i + 1 < n && Math.abs(x[i + 1]) > 0.2)) {
          for (const h of TAPS) {
            let s = 0;
            for (let k = 0; k < 16; k++) { const j = i + k - 7; if (j >= 0 && j < n) s += x[j] * h[k]; }
            if (Math.abs(s) > m) m = Math.abs(s);
          }
        }
        if (m > env_[i]) env_[i] = m;
      }
    }
    return env_;
  }
  function limit(ch, ceiling) {
    const n = ch[0].length;
    const pk = peakEnvelope(ch);
    const g = new Float32Array(n);
    for (let i = 0; i < n; i++) g[i] = pk[i] > ceiling ? ceiling / pk[i] : 1;
    // look-ahead: hold the smallest gain over the next 4 ms, then ramp into it
    const look = 192, held = new Float32Array(n), dq = new Int32Array(n);
    let head = 0, tail = 0;
    for (let i = n - 1; i >= 0; i--) {
      while (tail > head && g[dq[tail - 1]] >= g[i]) tail--;
      dq[tail++] = i;
      while (dq[head] > i + look) head++;
      held[i] = g[dq[head]];
    }
    let cur = 1;
    const rel = 1 - Math.exp(-1 / (0.12 * SR));
    const smooth = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      cur = held[i] < cur ? held[i] : cur + (held[i] - cur) * rel;
      smooth[i] = cur;
    }
    let acc = 0;
    const w = 96;
    for (let i = 0; i < n; i++) {
      acc += smooth[Math.min(n - 1, i + w - 1)];
      if (i >= 1) acc -= smooth[Math.min(n - 1, i - 1 + 0)];
      else for (let k = 0; k < w - 1; k++) acc += smooth[k];
      const gg = Math.min(held[i], acc / w);
      ch[0][i] *= gg; ch[1][i] *= gg;
    }
  }
  function master(ch) {
    // the held breath before Lightfall: everything, tails included, falls away
    for (const x of ch) {
      for (let i = Math.round(49.82 * SR); i < Math.round(50.04 * SR); i++) {
        const t = i / SR;
        x[i] *= 1 - 0.975 * smoother(49.82, 49.93, t) * (1 - smoother(50.0365, 50.0399, t));
      }
    }
    // DC block and subsonic cleanup
    for (const x of ch) {
      const a = new BQ('hp', 22, 0.72), b = new BQ('hp', 16, 0.6);
      for (let i = 0; i < x.length; i++) x[i] = b.run(a.run(x[i]));
      for (let i = 0; i < 240; i++) x[i] *= i / 240;
      // closing fade with the picture
      for (let i = Math.round(58.9 * SR); i < x.length; i++) x[i] *= 1 - smoother(58.9, 59.995, i / SR);
    }
    const ceiling = Math.pow(10, CEILING_DB / 20);
    const base = [ch[0].slice(), ch[1].slice()];
    let g = Math.pow(10, (TARGET_LUFS - loudness(ch)) / 20), l = 0;
    for (let pass = 0; pass < 4; pass++) {
      for (let c = 0; c < 2; c++) {
        // gentle saturation first so the limiter is not doing all the work
        for (let i = 0; i < N; i++) ch[c][i] = Math.tanh(base[c][i] * g * 0.9) / 0.9;
      }
      limit(ch, ceiling);
      l = loudness(ch);
      if (Math.abs(l - TARGET_LUFS) < 0.15) break;
      g *= Math.pow(10, (TARGET_LUFS - l) / 20);
    }
    const pk = peakEnvelope(ch);
    let m = 0;
    for (let i = 0; i < N; i++) if (pk[i] > m) m = pk[i];
    return { lufs: l, truePeakDb: 20 * Math.log10(m + 1e-9) };
  }

  let cache = null, stats = null;
  async function render(battle, opts = {}) {
    if (cache && !opts.noScore) return cache;
    initNoise();
    mix = {};
    for (const s of STEMS) mix[s] = [new Float32Array(N), new Float32Array(N)];
    const tick = opts.progress || (async () => {});
    await tick('forging the weapons', 0.05);
    const counts = await composeBattle(battle, tick);
    await tick('writing the score', 0.62);
    if (!opts.noScore) composeScore();
    bulletWarp(['sfx', 'verb', 'music', 'mverb']);
    await tick('mixing', 0.74);
    const ch = await mixdown();
    await tick('mastering', 0.86);
    stats = Object.assign(master(ch), counts);
    await tick('ready', 1);
    mix = null;
    const result = { sampleRate: SR, numberOfChannels: 2, length: N, left: ch[0], right: ch[1] };
    if (!opts.noScore) cache = result;
    return result;
  }

  return {
    SR, render,
    get stats() { return stats; },
    // drop the cache so the next call synthesises again (used to prove determinism)
    reset() { cache = null; },
  };
})();

window.__sound = SOUND;
window.renderAudio = async () => {
  while (!window.__ready) {
    if (window.__failed) throw new Error(window.__failed);
    await new Promise((r) => setTimeout(r, 50));
  }
  return SOUND.render(window.__app.battle);
};

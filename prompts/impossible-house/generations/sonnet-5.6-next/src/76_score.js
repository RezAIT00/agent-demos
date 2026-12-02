// ---------------------------------------------------------------- the score and the sound of each room
const BPM = 96, BEAT = 60 / BPM, BAR = BEAT * 4;      // 16 bars of 4/4 = exactly 40 s
const CHORDS = [                                       // [bass midi, harp tones]
  [38, [62, 66, 69, 73, 78]], [35, [59, 62, 66, 69, 74]], [43, [59, 62, 66, 71, 74]], [45, [61, 64, 69, 71, 76]],
  [38, [62, 66, 69, 73, 78]], [42, [61, 66, 69, 73, 76]], [43, [59, 62, 66, 71, 74]], [45, [62, 64, 69, 74, 79]],
  [35, [62, 66, 71, 74, 78]], [42, [61, 64, 66, 69, 73]], [43, [62, 67, 71, 74, 78]], [42, [62, 66, 69, 74, 78]],
  [40, [64, 67, 71, 74, 78]], [43, [62, 66, 67, 71, 74]], [45, [62, 64, 69, 74, 76]], [45, [61, 64, 67, 69, 76]],
];
// the music box tune: one list per bar of [beat, midi, loudness]
const TUNE = [
  [[0, 78, 1], [1, 81, 0.8], [2, 86, 1], [3.5, 85, 0.65]], [[0, 83, 0.9], [1.5, 81, 0.7], [2, 78, 0.85], [3, 74, 0.7]],
  [[0, 79, 0.9], [1, 83, 0.75], [2, 86, 0.9], [3, 83, 0.65]], [[0, 85, 0.9], [1, 81, 0.75], [2, 76, 0.85], [3.5, 76, 0.45]],
  [[0, 78, 0.9], [0.5, 79, 0.6], [1, 81, 0.85], [2, 86, 1], [3, 88, 0.8]], [[0, 85, 0.9], [1.5, 81, 0.7], [2, 78, 0.8], [3, 81, 0.65]],
  [[0, 83, 0.85], [1, 86, 0.8], [2, 79, 0.7]], [[0, 81, 0.8], [2, 76, 0.65], [3, 73, 0.55]],
  [[0, 74, 0.8], [1, 78, 0.75], [2, 83, 0.9], [3, 81, 0.7]], [[0, 78, 0.8], [1, 81, 0.75], [2, 85, 0.85], [3, 88, 0.75]],
  [[0, 86, 0.7], [2, 79, 0.55]], [[0, 81, 0.6], [2, 86, 0.65]],
  [[0, 79, 0.8], [1, 83, 0.8], [2, 90, 1], [3, 88, 0.75]], [[0, 86, 0.95], [1.5, 83, 0.7], [2.5, 79, 0.75]],
  [[0, 81, 0.9], [1, 86, 0.8], [2, 88, 0.9], [3, 86, 0.7]], [[0, 85, 0.85], [1, 88, 0.8], [2, 91, 0.75], [3, 93, 0.55], [3.5, 88, 0.4]],
];

// Where is the listener, room by room, at 200 points a second?
function listenerTrack(path) {
  const RATE = 200, N = RATE * DUR;
  const names = ['patio', 'gallery', 'gravity', 'roof', 'library'];
  const cellOf = path.visits.map((v) => v.name);
  const pos = {}, right = {}, pres = {};
  for (const n of names) { pos[n] = []; right[n] = []; pres[n] = new Float32Array(N); }
  const spans = path.visits.map((v, i) => [v.start, i + 1 < path.visits.length ? path.visits[i + 1].start : DUR]);
  for (let i = 0; i < N; i++) {
    const t = i / RATE;
    const st = path.state(t);
    const here = cellOf[st.visit];
    pres[here][i] = 1;
    for (const n of names) {
      if (n === here) { pos[n].push(st.pos); right[n].push(V3(1, 0, 0).applyQuaternion(st.quat)); continue; }
      // nearest visit to that room, around the loop
      let best = -1, bd = 1e9;
      path.visits.forEach((v, j) => {
        if (v.name !== n) return;
        const d = Math.min(...[-DUR, 0, DUR].map((w) => Math.max(spans[j][0] + w - t, t - spans[j][1] - w, 0)));
        if (d < bd) { bd = d; best = j; }
      });
      if (bd < 1.5) {
        const near = t < spans[best][0] - 20 ? spans[best][0] - DUR : t > spans[best][1] + 20 ? spans[best][0] + DUR : null;
        const j = near !== null && near > t ? best - path.visits.length : near !== null ? best + path.visits.length : best;
        const here2 = st.visit;
        const M = path.between(here2, j);
        pos[n].push(st.pos.clone().applyMatrix4(M));
        right[n].push(path.carry('look', V3(1, 0, 0).applyQuaternion(st.quat), M).normalize());
      } else { pos[n].push(null); right[n].push(null); }
    }
  }
  // soften the doorways: a quarter-second glide from one acoustic to the next
  for (const n of names) {
    const src = pres[n], out = new Float32Array(N), half = 44;
    const w = Array.from({ length: half * 2 + 1 }, (_, k) => Math.exp(-((k - half) ** 2) / (2 * 17 * 17)));
    const tot = w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < N; i++) { let a = 0; for (let k = -half; k <= half; k++) a += src[(i + k + N) % N] * w[k + half]; out[i] = a / tot; }
    pres[n] = out;
  }
  return { RATE, N, pos, right, pres };
}
// expand a 200 Hz control curve to audio rate with linear interpolation
function upsample(ctrl) {
  const out = buf(), N = ctrl.length, step = NS / N;
  for (let k = 0; k < N; k++) {
    const a = ctrl[k], b = ctrl[(k + 1) % N];
    for (let i = 0; i < step; i++) out[k * step + i] = a + ((b - a) * i) / step;
  }
  return out;
}

// Mix a mono source into stereo as heard from the moving listener. places: [{cell, at(t), ref, gain}]
function spatialise(track, mono, places, outL, outR) {
  const { N, RATE } = track;
  const gl = new Float32Array(N), gr = new Float32Array(N);
  for (const pl of places) {
    let lastG = 0, lastP = 0;
    for (let i = 0; i < N; i++) {
      const t = i / RATE;
      const here = track.pres[pl.cell][i];
      const p = track.pos[pl.cell][i];
      if (p && pl.at) {
        const d = pl.at(t).clone().sub(p);
        const dist = d.length();
        lastG = Math.min(1, Math.pow(pl.ref / Math.max(dist, 0.01), pl.roll ?? 1.0));
        lastP = clamp(d.normalize().dot(track.right[pl.cell][i]), -1, 1) * Math.min(1, dist / 1.2) * 0.85;
      } else if (!pl.at) { lastG = 1; lastP = pl.pan || 0; }
      const g = here * lastG * pl.gain, a = ((lastP + 1) * Math.PI) / 4;
      gl[i] += g * Math.cos(a) * 1.414; gr[i] += g * Math.sin(a) * 1.414;
    }
  }
  const L = upsample(gl), R = upsample(gr);
  for (let i = 0; i < NS; i++) { outL[i] += mono[i] * L[i]; outR[i] += mono[i] * R[i]; }
}

function soundEvents() {
  // A sound is struck on the first 60 fps frame that shows what causes it.
  const onFrame = (t) => (Math.ceil(t * 60 - 1e-6) % (DUR * 60)) / 60;
  return {
    tick: Array.from({ length: DUR }, (_, k) => k),
    splash: paddleTimes().map(onFrame),
    drip: Array.from({ length: Math.round(DUR / DRIP.period) }, (_, k) => onFrame(DRIP.t0 + DRIP.fall + k * DRIP.period)),
    paw: catPawTimes().map((p) => onFrame(p.t)),
  };
}

const STEMS = ['music', 'birds', 'water', 'wheel', 'clock', 'wind', 'cat', 'air'];

// ---- stem synthesis: dry, mono unless it is the music ------------------------------
async function synthStems(path, progress) {
  const ev = soundEvents();
  const say = async (m, f) => { progress?.(m, f); await yieldFrame(); };
  const S = {};
  // ---- music ---------------------------------------------------------------------
  await say('Composing: music box and harp', 0.05);
  const mL = buf(), mR = buf();
  const r = rng(2024);
  const put = (t, x, g, pan) => addStereo(mL, mR, t, x, g, pan);
  const hum = () => r.range(-0.004, 0.004);
  TUNE.forEach((bar, b) => bar.forEach(([beat, m, v]) => put(b * BAR + beat * BEAT + hum(), musicBox(mtof(m), r), 0.118 * v, ((m - 83) / 14) * 0.5)));
  CHORDS.forEach(([bass, tones], b) => {
    const t0 = b * BAR;
    const flowing = b >= 8 && b <= 9;                   // the aqueduct: the harp runs like water
    const hush = b === 13 || b === 14;                  // the library holds its breath
    const pattern = flowing ? [0, 1, 2, 3, 4, 3, 2, 1, 2, 3, 4, 3, 2, 1, 0, 1] : hush ? [0, 2, 4, 2] : [0, 2, 3, 4, 2, 3, 1, 3];
    const step = BAR / pattern.length;
    pattern.forEach((p, i) => put(t0 + i * step + hum(), harp(mtof(tones[p] - (i % 8 === 0 ? 12 : 0)), r, hush ? 0.75 : 0.45), (flowing ? 0.058 : 0.074) * (i % 4 === 0 ? 1.15 : 0.82), -0.35 + (p / 4) * 0.45));
    put(t0, bassNote(mtof(bass)), 0.074, 0);
    put(t0 + 2 * BEAT, bassNote(mtof(bass + (b % 2 ? 7 : 12))), 0.044, 0);
    tones.slice(0, 4).forEach((m, k) => put(t0 - 0.35, padVoice(mtof(m - 12), BAR - 0.15), 0.017, -0.6 + k * 0.4));
  });
  await say('Composing: marimba', 0.2);
  // marimba ostinato through the gallery and the turning court
  for (let b = 2; b <= 7; b++) {
    const tones = CHORDS[b][1];
    [[0, 0], [0.75, 2], [1.5, 3], [2, 1], [2.75, 3], [3.5, 2]].forEach(([beat, p], i) =>
      put(b * BAR + beat * BEAT + hum(), marimba(mtof(tones[p] - 12), r), (b >= 6 ? 0.062 : 0.082) * (i === 0 ? 1.2 : 1), 0.3 - i * 0.04));
  }
  // an endlessly rising scale: each note is a stack of octaves under a fixed loudness window, so after
  // seven notes it has climbed an octave and is exactly where it began
  const SCALE = [2, 4, 6, 7, 9, 11, 13];
  const endless = (start, count, step, gain, voice) => {
    for (let i = 0; i < count; i++) {
      const pc = SCALE[i % 7];
      for (let o = 3; o <= 7; o++) {
        const midi = 12 * o + pc;
        const x = (midi - 36) / 60;
        const w = Math.pow(Math.max(0, Math.sin(Math.PI * clamp(x))), 2.2);
        if (w < 0.03) continue;
        put(start + i * step + hum(), voice(mtof(midi), r), gain * w, -0.25 + (i % 7) * 0.08);
      }
    }
  };
  endless(10 * BAR, 19, BEAT / 2, 0.083, marimba);      // up the stairs: 25.0 s to 30.9 s
  endless(7 * BAR + 2 * BEAT, 8, BEAT / 2, 0.04, (f, rr) => harp(f, rr, 0.3, 1.4));
  endless(15 * BAR, 14, BEAT * 2 / 7, 0.052, (f, rr) => harp(f, rr, 0.25, 1.4));   // falling into the model
  // the moment of arrival inside the model, a soft bell
  [[86, 0], [93, 0.07], [98, 0.15]].forEach(([m, d]) => put(DIVE.tSwitch + d, musicBox(mtof(m), r, 0.6), 0.05, (m - 92) / 10));

  await say('Composing: the endless glissando', 0.35);
  // forward in the mix on the stairs and where gravity turns
  const bump = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
  const swell = (t) => 1 + 0.65 * bump(t, 28, 3.2) + 0.4 * bump(t, 17, 2.6) + 0.25 * bump(t, 38.4, 1.5);
  const swellCtrl = upsample(Float32Array.from({ length: 4000 }, (_, i) => swell(i / 100)));
  const sL = buf(), sR = buf();
  shepard(sL, sR, (i) => 0.047 * swellCtrl[i]);
  for (let i = 0; i < NS; i++) { mL[i] += sL[i]; mR[i] += sR[i]; }
  S.music = [mL, mR];

  // ---- birds: FM chirps, trills and falling whistles -------------------------------
  await say('Listening: birds, water and wind', 0.5);
  const br = rng(31337);
  const chirp = (kind) => {
    const dur = kind === 0 ? br.range(0.05, 0.1) : kind === 1 ? br.range(0.18, 0.34) : br.range(0.2, 0.3);
    const n = Math.round(SR * dur), x = new Float32Array(n);
    const f0 = kind === 2 ? br.range(3600, 4600) : br.range(2600, 5200), f1 = kind === 2 ? f0 * br.range(0.68, 0.8) : f0 * br.range(0.75, 1.45);
    const fm = kind === 1 ? br.range(28, 55) : br.range(90, 240), depth = kind === 1 ? br.range(500, 1100) : br.range(80, 420);
    let ph = 0, mp = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      mp += (TAU * fm) / SR;
      const f = lerp(f0, f1, u * u * (3 - 2 * u)) + Math.sin(mp) * depth;
      ph += (TAU * f) / SR;
      const e = Math.pow(Math.sin(Math.PI * u), 1.6) * (kind === 1 ? 0.65 + 0.35 * Math.sin(mp * 0.5) ** 2 : 1);
      x[i] = (Math.sin(ph) + 0.12 * Math.sin(2 * ph)) * e;
    }
    return x;
  };
  const birdMono = [buf(), buf()];
  for (let voice = 0; voice < 2; voice++) {
    for (let t = br.range(0, 1); t < DUR; t += br.range(0.55, 1.9)) {
      const kind = br.int(0, 2), count = kind === 0 ? br.int(2, 6) : br.int(1, 2);
      let tt = t;
      const level = br.range(0.35, 1);
      for (let k = 0; k < count; k++) { addAt(birdMono[voice], tt, chirp(kind), level); tt += br.range(0.09, 0.17) + (kind ? 0.2 : 0); }
    }
  }
  S.birds = birdMono;

  // ---- water: the channel, the fall, the fountain ------------------------------------
  const bubbles = (dst, seed, perSecond, fLo, fHi, gain) => {
    const rr = rng(seed);
    const count = Math.round(perSecond * DUR);
    for (let k = 0; k < count; k++) {
      const f = fLo * Math.pow(fHi / fLo, rr()), tau = rr.range(0.006, 0.022);
      const n = Math.round(SR * tau * 5), x = new Float32Array(n);
      let ph = 0;
      for (let i = 0; i < n; i++) { ph += (TAU * f * (1 + (i / SR) * rr.range(6, 6.01))) / SR; x[i] = Math.sin(ph) * Math.exp(-i / (tau * SR)) * Math.min(1, i / 40); }
      addAt(dst, rr.range(0, DUR), x, gain * Math.pow(rr(), 2));
    }
  };
  const lfo = (n, ph, depth) => (i) => 1 + depth * Math.sin((TAU * n * i) / NS + ph);
  const shape = (x, f) => { for (let i = 0; i < NS; i++) x[i] *= f(i); return x; };
  const channel = shape(filterLoop(noiseLoop(401), biquad('bp', 1250, 0.7), biquad('hp', 350)), lfo(53, 0.4, 0.18));
  for (let i = 0; i < NS; i++) channel[i] *= 0.4;
  bubbles(channel, 402, 85, 480, 2100, 0.45);
  const fall = filterLoop(noiseLoop(403), biquad('lp', 4200, 0.6), biquad('hp', 140));
  const rumble = filterLoop(noiseLoop(404), biquad('lp', 320, 0.8));
  for (let i = 0; i < NS; i++) fall[i] = (fall[i] * 0.75 + rumble[i] * 1.1) * (1 + 0.1 * Math.sin((TAU * 71 * i) / NS) + 0.07 * Math.sin((TAU * 149 * i) / NS + 1));
  bubbles(fall, 405, 60, 350, 1500, 0.35);
  const fountain = filterLoop(noiseLoop(406), biquad('hp', 2600), biquad('lp', 7000));
  for (let i = 0; i < NS; i++) fountain[i] *= 0.16;
  bubbles(fountain, 407, 75, 900, 3400, 0.55);
  S.water = [channel, fall, fountain];

  // ---- the waterwheel: paddles splash, the axle creaks, a paddle drips -----------------
  const wr = rng(555);
  const splashes = buf(), creaks = buf(), drips = buf();
  ev.splash.forEach((t, k) => {
    const n = Math.round(SR * 0.42);
    const x = noiseShot(wr, n);
    const bp = biquad('bp', 1900, 0.8);
    for (let i = 0; i < n; i++) {
      if (i % 480 === 0) Object.assign(bp, (({ b0, b1, b2, a1, a2 }) => ({ b0, b1, b2, a1, a2 }))(biquad('bp', 2300 - (i / n) * 1500, 0.8)));
      x[i] = bq(bp, x[i]) * Math.min(1, i / 220) * Math.exp(-i / (0.095 * SR));
    }
    addAt(splashes, t, x, 1.6 * wr.range(0.85, 1.1));
    for (let b = 0; b < 9; b++) {
      const f = wr.range(420, 1500), m = Math.round(SR * 0.07), y = new Float32Array(m); let ph = 0;
      for (let i = 0; i < m; i++) { ph += (TAU * f * (1 + i / SR * 7)) / SR; y[i] = Math.sin(ph) * Math.exp(-i / (0.014 * SR)) * Math.min(1, i / 60); }
      addAt(splashes, t + 0.012 + wr.range(0, 0.16), y, wr.range(0.05, 0.2));
    }
    if (k % 2 === 0) {                                   // stick-slip creak of the timber
      const len = Math.round(SR * wr.range(0.3, 0.46)), y = new Float32Array(len);
      const res = [[wr.range(380, 460), 22, 1], [wr.range(720, 830), 28, 0.7], [wr.range(1180, 1380), 30, 0.35]].map(([f, q, a]) => [biquad('bp', f, q), a]);
      let next = 0, period = wr.range(0.0085, 0.012) * SR;
      for (let i = 0; i < len; i++) {
        let imp = 0;
        if (i >= next) { imp = wr.range(0.5, 1); period *= wr.range(0.9, 1.09); next = i + period; }
        let s = 0; for (const [f, a] of res) s += bq(f, imp) * a;
        y[i] = s * Math.pow(Math.sin((Math.PI * i) / len), 0.8) * 9;
      }
      addAt(creaks, t + 0.09, y, wr.range(0.55, 1));
    }
  });
  for (let k = 0; k < WHEEL.revs; k++) {                  // one long groan per turn of the wheel
    const len = Math.round(SR * 1.1), y = new Float32Array(len); let ph = 0;
    for (let i = 0; i < len; i++) { const u = i / len; ph += (TAU * (68 + 22 * Math.sin(u * Math.PI) + 3 * Math.sin(u * 61))) / SR; y[i] = Math.tanh(3 * Math.sin(ph)) * 0.22 * Math.sin(Math.PI * u) ** 2; }
    addAt(creaks, k * (DUR / WHEEL.revs) + 2.6, filterShort(y, biquad('lp', 600, 1.2)), 1);
  }
  ev.drip.forEach((t) => {
    const m = Math.round(SR * 0.11), y = new Float32Array(m); let ph = 0;
    for (let i = 0; i < m; i++) { const u = i / SR; ph += (TAU * (950 + 1150 * Math.min(1, u / 0.045))) / SR; y[i] = Math.sin(ph) * Math.exp(-u / 0.022) * Math.min(1, i / 24); }
    addAt(drips, t, y, 0.9);
  });
  S.wheel = [splashes, creaks, drips];

  // ---- the clocks: escapement click and the ring of the wooden case --------------------
  await say('Listening: clocks and cat', 0.68);
  const clock = buf(), cr = rng(77);
  ev.tick.forEach((t) => {
    const tock = t % 2 === 1;
    const m = Math.round(SR * 0.09), y = new Float32Array(m);
    const a = biquad('bp', tock ? 1750 : 2350, 14), b = biquad('bp', tock ? 3500 : 4700, 11), c = biquad('bp', 390, 7);
    for (let i = 0; i < m; i++) { const hit = i < 70 ? (cr() * 2 - 1) * (1 - i / 70) : 0; y[i] = (bq(a, hit) * 3.2 + bq(b, hit) * 2.0 + bq(c, hit) * 2.2) * Math.exp(-i / (0.02 * SR)); }
    addAt(clock, t, y, tock ? 0.82 : 1);
    // the second hand's tiny recoil
    addAt(clock, t + 0.055, y, 0.12);
  });
  S.clock = [clock];

  // ---- wind across the windows ------------------------------------------------------
  const windVoice = (seed, ph) => {
    const x = noiseLoop(seed), out = buf();
    let f = biquad('bp', 500, 1.1), w = biquad('bp', 1150, 9);
    for (let pass = 0; pass < 2; pass++) {
      const from = pass ? 0 : NS - SR * 2;
      for (let i = from; i < NS; i++) {
        if (i % 256 === 0) {
          const T = (TAU * i) / NS;
          const a = biquad('bp', 480 + 230 * Math.sin(3 * T + ph) + 130 * Math.sin(7 * T + ph * 2), 1.1);
          const b = biquad('bp', 1120 + 210 * Math.sin(5 * T + ph * 3) + 60 * Math.sin(17 * T), 11);
          f = Object.assign(a, { z1: f.z1, z2: f.z2 }); w = Object.assign(b, { z1: w.z1, z2: w.z2 });
        }
        const s = bq(f, x[i]) + bq(w, x[i]) * 0.55 * Math.max(0, Math.sin((TAU * 4 * i) / NS + ph));
        if (pass) out[i] = s * (0.65 + 0.35 * Math.sin((TAU * 6 * i) / NS + ph * 5));
      }
    }
    return out;
  };
  S.wind = [windVoice(601, 0.3), windVoice(602, 2.4)];

  // ---- the cat: purr (a train of soft glottal pulses, breathing) and paw falls -----------
  const purr = buf(), pw = rng(909);
  const BREATH = DUR / 16;
  for (let t = 0; t < DUR - 1e-6;) {
    const cycle = (t % BREATH) / BREATH;
    const inhale = cycle < 0.44;
    const rate = inhale ? 27.5 : 23.5;
    const shapeAmp = inhale ? Math.sin((Math.PI * cycle) / 0.44) : Math.sin((Math.PI * (cycle - 0.44)) / 0.56) * 0.75;
    const m = Math.round(SR * 0.03), y = new Float32Array(m), lp = biquad('lp', 340, 0.9);
    for (let i = 0; i < m; i++) {
      const u = i / SR, e = Math.min(1, u / 0.003) * Math.exp(-u / 0.0085);
      y[i] = (bq(lp, pw() * 2 - 1) * 2.4 + Math.sin(TAU * 76 * u) * 0.9 + Math.sin(TAU * 152 * u) * 0.4 + Math.sin(TAU * 305 * u) * 0.12) * e;
    }
    addAt(purr, t, y, (0.18 + 0.82 * shapeAmp) * pw.range(0.88, 1.08));
    t += 1 / rate;
  }
  const paws = buf();
  ev.paw.forEach((t) => {
    const m = Math.round(SR * 0.06), y = new Float32Array(m), lp = biquad('lp', 900, 0.8); let ph = 0;
    for (let i = 0; i < m; i++) { const u = i / SR; ph += (TAU * (150 - 900 * Math.min(u, 0.08))) / SR; y[i] = (Math.sin(ph) * Math.exp(-u / 0.014) + bq(lp, pw() * 2 - 1) * 1.5 * Math.exp(-u / 0.006)) * Math.min(1, i / 48); }
    addAt(paws, t, y, pw.range(0.75, 1));
  });
  S.cat = [purr, paws];

  // ---- air: a soft breath at each doorway, and the long inhale of the dive ----------------
  const air = buf(), ar = rng(1212);
  path.crossings.forEach((c) => {
    const len = Math.round(SR * 0.9), y = noiseShot(ar, len);
    let f = biquad('bp', 400, 1.4);
    for (let i = 0; i < len; i++) {
      const u = i / len;
      if (i % 240 === 0) f = Object.assign(biquad('bp', 300 + 1300 * Math.sin(Math.PI * u) ** 2, 1.4), { z1: f.z1, z2: f.z2 });
      y[i] = bq(f, y[i]) * Math.sin(Math.PI * u) ** 3;
    }
    addAt(air, c.t - 0.45, y, c.from === 7 ? 0.5 : 1);
  });
  { const len = Math.round(SR * (DIVE.tSwitch - DIVE.t0)), y = noiseShot(ar, len); let f = biquad('bp', 200, 2.5);
    for (let i = 0; i < len; i++) { const u = i / len; if (i % 240 === 0) f = Object.assign(biquad('bp', 180 * Math.pow(14, u), 2.2), { z1: f.z1, z2: f.z2 }); y[i] = bq(f, y[i]) * u * u * Math.min(1, (1 - u) * 14); }
    addAt(air, DIVE.t0, y, 1.5); }
  S.air = [air];
  return { S, ev };
}
function filterShort(x, f) { const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = bq(f, x[i]); return y; }

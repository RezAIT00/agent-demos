/* =====================================================================
   The soundtrack: synthesized from nothing, sample-locked to the picture
   ===================================================================== */
const SR = 48000;
async function synthSoundtrack() {
  if (!camSpline) throw new Error('scene not ready');
  const LEN = Math.round(DUR * SR);
  const ctx = new OfflineAudioContext(2, LEN, SR);
  const rnd = rand(112358);
  const master = ctx.createGain(); master.connect(ctx.destination);

  /* ---------- impulse responses ---------- */
  function makeIR(seconds, tau, pre, bright, echoes) {
    const n = Math.round(seconds * SR), b = ctx.createBuffer(2, n, SR);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch), r = rand(900 + ch * 7 + Math.round(tau * 100));
      let lp = 0;
      for (let i = Math.round(pre * SR); i < n; i++) {
        const t = i / SR - pre;
        const k = clamp(bright * Math.exp(-t / (tau * 1.6)) + 0.05, 0.02, 1);
        lp += k * ((r() * 2 - 1) - lp);
        d[i] = lp * Math.exp(-t / tau) * (1 - Math.exp(-t / 0.012));
      }
      for (const [et, a] of echoes) { const j = Math.round((et + ch * 0.007 + r() * 0.004) * SR); for (let q = 0; q < 90 && j + q < n; q++) d[j + q] += (r() * 2 - 1) * a * Math.exp(-q / 30); }
    }
    return b;
  }
  const hall = ctx.createConvolver(); hall.buffer = makeIR(5.8, 0.85, 0.028, 0.55, [[0.019, 0.5], [0.031, 0.4], [0.047, 0.35], [0.071, 0.25]]);
  const air = ctx.createConvolver(); air.buffer = makeIR(4.0, 0.62, 0.09, 0.8, [[0.23, 0.55], [0.41, 0.32], [0.66, 0.22], [1.05, 0.12]]);
  const hallOut = ctx.createGain(), airOut = ctx.createGain();
  hall.connect(hallOut); hallOut.connect(master); air.connect(airOut); airOut.connect(master);
  hallOut.gain.value = 0.85; airOut.gain.value = 0.75;
  /* one send that crosses from stone to open sky when the dome breaks, and back */
  const send = ctx.createGain();
  const toHall = ctx.createGain(), toAir = ctx.createGain();
  send.connect(toHall); send.connect(toAir); toHall.connect(hall); toAir.connect(air);
  const auto = (param, pts) => { param.setValueAtTime(pts[0][1], pts[0][0]); for (let i = 1; i < pts.length; i++) param.linearRampToValueAtTime(pts[i][1], pts[i][0]); };
  auto(toHall.gain, [[0, 1], [38.5, 1], [39.2, 0.08], [55.2, 0.08], [56.4, 1], [60, 1]]);
  auto(toAir.gain, [[0, 0], [38.45, 0], [38.9, 1], [55.2, 1], [56.4, 0], [60, 0]]);

  function noiseBuf(seconds, color, seed) {
    const n = Math.round(seconds * SR), b = ctx.createBuffer(2, n, SR);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch), r = rand(seed * 13 + ch + 1);
      let br = 0, b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < n; i++) {
        const w = r() * 2 - 1;
        if (color === 'brown') { br = (br + 0.02 * w) / 1.02; d[i] = br * 3.5; }
        else if (color === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
        else d[i] = w;
      }
    }
    return b;
  }
  const white = noiseBuf(8, 'white', 3), pink = noiseBuf(9, 'pink', 5), brown = noiseBuf(11, 'brown', 7);

  function chain(src, filters, gain, pan, wet, dry) {
    let node = src;
    for (const f2 of filters || []) {
      const q = ctx.createBiquadFilter(); q.type = f2.type; q.frequency.value = f2.f; q.Q.value = f2.q === undefined ? 0.707 : f2.q;
      if (f2.auto) auto(q.frequency, f2.auto);
      node.connect(q); node = q;
    }
    const g = ctx.createGain(); g.gain.value = 0; node.connect(g);
    let out = g;
    if (pan !== undefined && pan !== 0) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); out = p; }
    const dg = ctx.createGain(); dg.gain.value = dry === undefined ? 1 : dry; out.connect(dg); dg.connect(master);
    if (wet) { const w = ctx.createGain(); w.gain.value = wet; out.connect(w); w.connect(send); }
    if (typeof gain === 'number') g.gain.value = gain; else auto(g.gain, gain);
    return g;
  }
  function loopSrc(buf, t0, t1) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(t0, rnd() * 3); s.stop(Math.min(t1, DUR)); return s; }
  function bufSrc(buf, t0) { const s = ctx.createBufferSource(); s.buffer = buf; s.start(t0); return s; }

  /* direct DSP into a stereo buffer */
  function canvas(t0, t1) {
    const n = Math.round((t1 - t0) * SR), b = ctx.createBuffer(2, n, SR);
    return { b, L: b.getChannelData(0), R: b.getChannelData(1), t0, n };
  }
  /* a papery puff: band-limited noise with a soft attack */
  function grain(c, t, dur, lo, hi, amp, pan) {
    const i0 = Math.round((t - c.t0) * SR), n = Math.round(dur * SR);
    if (i0 < 0 || i0 >= c.n) return;
    const a1 = 1 - Math.exp(-TAU * hi / SR), a2 = 1 - Math.exp(-TAU * lo / SR);
    const gl = Math.cos((pan + 1) * PI / 4) * amp, gr = Math.sin((pan + 1) * PI / 4) * amp;
    let l1 = 0, l2 = 0, l3 = 0;
    for (let i = 0; i < n && i0 + i < c.n; i++) {
      const u = i / n;
      const env = u < 0.18 ? Math.sin(u / 0.18 * PI / 2) : Math.pow(1 - (u - 0.18) / 0.82, 2.4);
      const w = rnd() * 2 - 1;
      l1 += a1 * (w - l1); l3 += a1 * (l1 - l3); l2 += a2 * (l3 - l2);
      const v = (l3 - l2) * env * 2.2;
      c.L[i0 + i] += v * gl; c.R[i0 + i] += v * gr;
    }
  }
  function ping(c, t, freq, decay, amp, pan) {
    const i0 = Math.round((t - c.t0) * SR), n = Math.min(Math.round(decay * 5 * SR), c.n - i0);
    if (i0 < 0 || n <= 0) return;
    const gl = Math.cos((pan + 1) * PI / 4) * amp, gr = Math.sin((pan + 1) * PI / 4) * amp;
    const w = TAU * freq / SR, k = Math.exp(-1 / (decay * SR));
    let env = 1, ph = rnd() * TAU;
    for (let i = 0; i < n; i++) {
      const v = Math.sin(ph) * env * Math.min(1, i / 24);
      ph += w; env *= k;
      c.L[i0 + i] += v * gl; c.R[i0 + i] += v * gr;
    }
  }
  function thump(t, f0, f1, dur, amp, pan, wet) {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7);
    chain(o, [], [[0, 0], [t, 0], [t + 0.006, amp], [t + dur * 0.35, amp * 0.35], [t + dur, 0]], pan, wet);
    o.start(t); o.stop(t + dur + 0.02);
  }

  /* ---------- room tone and air ---------- */
  chain(loopSrc(brown, 0, DUR), [{ type: 'lowpass', f: 190 }, { type: 'highpass', f: 32 }], [[0, 0], [1.2, 0.070], [13, 0.070], [20, 0.018], [55, 0.012], [56.6, 0.012], [57.4, 0.016], [59.4, 0.016], [60, 0]], 0, 0.35);
  chain(loopSrc(pink, 0, DUR), [{ type: 'bandpass', f: 520, q: 0.55 }], [[0, 0], [1.5, 0.0095], [14, 0.0095], [18, 0], [55.8, 0], [56.8, 0.0022], [59.4, 0.0022], [60, 0]], 0, 0.8);

  /* ---------- candle crackle ---------- */
  {
    const c = canvas(0, 15);
    for (let t = 0.2; t < 14.8; t += -Math.log(1 - rnd()) / 7.5) {
      const pan = rnd() * 1.6 - 0.8, a = 0.013 + Math.pow(rnd(), 3) * 0.12;
      grain(c, t, 0.002 + rnd() * 0.006, 1800 + rnd() * 2500, 9000, a, pan);
      if (rnd() < 0.18) grain(c, t + 0.008 + rnd() * 0.02, 0.003, 3000, 11000, a * 0.6, pan);
    }
    chain(bufSrc(c.b, 0), [], [[0, 0], [1.0, 1], [12.5, 1], [15, 0]], 0, 0.45);
    const c2 = canvas(55.6, 60);
    for (let t = 55.8; t < 59.5; t += -Math.log(1 - rnd()) / 4.5) grain(c2, t, 0.002 + rnd() * 0.005, 1800 + rnd() * 2500, 9000, 0.006 + Math.pow(rnd(), 3) * 0.035, rnd() * 1.2 - 0.6);
    chain(bufSrc(c2.b, 55.6), [], [[55.6, 0], [56.8, 0.8], [59.4, 0.8], [59.98, 0]], 0, 0.45);
  }

  /* ---------- a distant creak of wood ---------- */
  function creak(t0, dur, f1, f2, amp, pan) {
    const c = canvas(t0, t0 + dur + 0.2);
    let t = t0 + 0.01;
    while (t < t0 + dur) {
      const u = (t - t0) / dur;
      const rate = 17 + 34 * Math.sin(u * PI) + rnd() * 5;
      const i0 = Math.round((t - t0) * SR);
      const a = Math.sin(u * PI) * (0.6 + 0.4 * rnd());
      for (let i = 0; i < 160 && i0 + i < c.n; i++) { const v = (rnd() * 2 - 1) * Math.exp(-i / 28) * a; c.L[i0 + i] += v; c.R[i0 + i] += v; }
      t += 1 / rate;
    }
    const s = bufSrc(c.b, t0);
    chain(s, [{ type: 'bandpass', f: f1, q: 14, auto: [[t0, f1 * 0.85], [t0 + dur * 0.5, f1 * 1.15], [t0 + dur, f1 * 0.9]] }], amp, pan, 1.5, 0.5);
    const s2 = bufSrc(c.b, t0);
    chain(s2, [{ type: 'bandpass', f: f2, q: 11 }], amp * 0.55, pan, 1.5, 0.5);
  }
  creak(4.35, 1.25, 390, 880, 1.25, 0.55);
  creak(8.1, 0.5, 260, 640, 0.36, -0.6);

  /* ---------- the first book ---------- */
  {
    const c = canvas(10.4, 13.2);
    for (let t = 10.52; t < 11.12; t += 0.045 + rnd() * 0.05) { grain(c, t, 0.018, 180, 900, 0.30 + 0.34 * rnd() * (t - 10.4), 0.35); }
    /* leather dragged across oak: stick and slip */
    for (let t = T.heroSlide; t < T.heroFall; t += 0.009 + rnd() * 0.010) {
      const u = (t - T.heroSlide) / (T.heroFall - T.heroSlide);
      grain(c, t, 0.022, 500 + u * 500, 2600 + u * 1200, 0.46 * Math.sin(PI * Math.min(1, u * 0.9 + 0.05)) * (0.5 + rnd()), 0.3);
    }
    for (let t = T.heroFall; t < T.heroThump - 0.05; t += 0.03) grain(c, t, 0.09, 250, 1500 + (t - T.heroFall) * 1800, 0.035 * ((t - T.heroFall) / 0.7), 0.25);
    grain(c, T.heroThump, 0.11, 300, 3800, 0.34, 0.2);
    for (let i = 0; i < 9; i++) grain(c, T.heroThump + 0.03 + i * 0.028 + rnd() * 0.012, 0.04, 1200, 5200, 0.12 * (1 - i / 11), 0.2 + (rnd() - 0.5) * 0.3);
    chain(bufSrc(c.b, 10.4), [], 1.0, 0, 0.40);
    chain(bufSrc(c.b, 10.4), [{ type: 'bandpass', f: 265, q: 5 }], 0.7, 0, 0.5);
    thump(T.heroThump, 128, 46, 0.34, 0.50, 0.2, 0.5);
    thump(T.heroThump + 0.17, 90, 55, 0.14, 0.12, 0.2, 0.4);
  }
  /* its wingbeats, on exactly the frames where the covers come down */
  const camFrame = (pos, t) => {
    const cs = cameraAt(t);
    const fw = cs.tgt.clone().sub(cs.pos).normalize(), rt = V3().crossVectors(fw, V3(0, 1, 0)).normalize();
    const d = pos.clone().sub(cs.pos); const dist = d.length();
    return { dist, pan: clamp(d.normalize().dot(rt), -1, 1) };
  };
  {
    const c = canvas(12.4, 22);
    for (let k = 0; ; k++) {
      const down = T.heroAir + (k + 0.5) / HERO_F;
      if (down > 21.5) break;
      const h = heroState(down);
      const { dist, pan } = camFrame(h.pos, down);
      const a = clamp(0.50 / (0.35 + dist * 0.75), 0.02, 0.55) * (1 - smooth(18, 21.5, down));
      grain(c, down - 0.055, 0.135, 230, 2100, a, pan * 0.85);
      grain(c, down - 0.02, 0.07, 1500, 6000, a * 0.35, pan * 0.85);
      grain(c, down + 0.5 / HERO_F - 0.04, 0.09, 600, 2600, a * 0.28, pan * 0.85);
    }
    /* the dozen */
    for (let i = 0; i < 14; i++) {
      const t0 = T.dozen + i * 0.039, pan = (i % 2 ? 1 : -1) * (0.3 + rnd() * 0.5);
      grain(c, t0, 0.28, 350, 2400, 0.13, pan);
      const fq = 3.2 + rnd() * 2.4;
      for (let t = t0 + 0.5; t < 17.5; t += 1 / fq) grain(c, t, 0.085, 350 + rnd() * 300, 2200 + rnd() * 1500, 0.070 * (1 - smooth(15.5, 17.5, t)) * (0.6 + rnd() * 0.6), pan * (0.5 + 0.5 * Math.sin(t * 2 + i)));
    }
    chain(bufSrc(c.b, 12.4), [], 1.0, 0, 0.30);
  }
  /* shelves emptying: wooden slides rippling away down the hall */
  {
    const c = canvas(14.8, 24);
    for (let i = 0; i < 520; i++) {
      const t = 15 + Math.pow(rnd(), 0.85) * 7.5;
      const far = (t - 15) / 7.5;
      grain(c, t, 0.05 + rnd() * 0.07, 300, 2200 - far * 900, (0.075 - 0.045 * far) * (0.4 + rnd()), (rnd() < 0.5 ? -1 : 1) * (0.9 - far * 0.6));
      if (rnd() < 0.12) ping(c, t, 150 + rnd() * 240, 0.018, 0.07 * (1 - far * 0.6), rnd() * 1.6 - 0.8);
    }
    chain(bufSrc(c.b, 14.8), [], 1.0, 0, 0.55);
  }

  /* ---------- thousands of wings ---------- */
  {
    const c = canvas(13, 57.5);
    const rateAt = spline([[13, 6], [15, 40], [17, 170], [19, 330], [20, 380], [34, 400], [37, 470], [38.5, 520], [39.6, 150], [41, 90], [43, 55], [47.5, 55], [50, 110], [53.2, 240], [53.7, 620], [55, 330], [56.4, 90], [57.1, 8], [57.5, 0]]);
    const ampAt = spline([[13, 0.055], [15, 0.080], [17, 0.100], [20, 0.105], [23, 0.080], [35, 0.080], [38.4, 0.085], [39.8, 0.030], [43, 0.020], [48, 0.024], [53.2, 0.040], [53.8, 0.075], [55, 0.046], [56.6, 0.012], [57.5, 0]]);
    let t = 13.1;
    while (t < 57.1) {
      const wave = 1 + 0.55 * Math.sin(t * 3.4) * smooth(19, 22, t) + 0.30 * Math.sin(t * 1.37 + 1);
      const r = Math.max(2, rateAt(t)[0] * clamp(wave, 0.3, 1.9));
      t += -Math.log(1 - rnd()) / r;
      const storm = t > 53.5;
      const lo = storm ? 900 + rnd() * 2200 : 180 + Math.pow(rnd(), 2) * 900;
      const hi = lo * (2.4 + rnd() * 3);
      grain(c, t, storm ? 0.03 + rnd() * 0.09 : 0.025 + rnd() * 0.06, lo, Math.min(hi, 12000), Math.max(0, ampAt(Math.min(t, 57.5))[0]) * (0.35 + Math.pow(rnd(), 2) * 1.5), rnd() * 2 - 1);
    }
    chain(bufSrc(c.b, 13), [], 0.92, 0, 0.22);
  }
  /* the rush of wind, with a surge at every bank of the camera */
  {
    const w = loopSrc(pink, 14, 56);
    chain(w, [{ type: 'bandpass', f: 400, q: 0.8, auto: [[14, 240], [20, 520], [23.4, 800], [25, 430], [26.8, 880], [28.4, 470], [29.8, 1050], [31.4, 500], [33.2, 820], [35, 480], [38.4, 1400], [40.5, 520], [44, 300], [48, 340], [53.4, 1500], [55, 600], [56, 300]] }],
      [[14, 0], [15, 0.03], [17, 0.14], [19, 0.24], [21, 0.15], [23.4, 0.22], [25, 0.10], [26.8, 0.23], [28.4, 0.10], [29.8, 0.28], [31.4, 0.11], [33.2, 0.21], [35, 0.14], [38.3, 0.34], [39.5, 0.17], [42, 0.07], [47, 0.06], [50, 0.11], [53.4, 0.30], [54.4, 0.12], [56, 0]], 0, 0.25);
    const low = loopSrc(brown, 15, 54);
    chain(low, [{ type: 'lowpass', f: 140 }], [[15, 0], [20, 0.12], [34, 0.15], [38.4, 0.28], [40, 0.06], [48, 0.06], [53.4, 0.24], [54, 0]], 0, 0.1);
  }

  /* ---------- the orchestra ---------- */
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const strings = ctx.createBiquadFilter(); strings.type = 'lowpass'; strings.Q.value = 0.5;
  auto(strings.frequency, [[19, 420], [24, 750], [32, 1500], [38.4, 2500], [38.6, 3300], [42, 2500], [47, 3000], [52, 4200], [53.5, 4600], [54.5, 1200], [57, 700], [60, 600]]);
  const sGain = ctx.createGain(); strings.connect(sGain); sGain.connect(master);
  const sWet = ctx.createGain(); sWet.gain.value = 0.75; sGain.connect(sWet); sWet.connect(send);
  auto(sGain.gain, [[0, 0], [20, 0], [22.5, 0.20], [28, 0.36], [32, 0.46], [35, 0.54], [38.3, 0.60], [38.6, 0.72], [40.2, 0.52], [42.0, 0.55], [43.4, 0.84], [45, 0.60], [47.6, 0.66], [48.9, 0.95], [51, 0.90], [53.4, 1.0], [53.9, 0.40], [55.4, 0.16], [56.8, 0.03], [57.3, 0], [60, 0]]);
  function note(freq, t0, t1, amp, atk, rel, pan, dest, type, detunes) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(amp, t0 + atk);
    g.gain.setValueAtTime(amp, Math.max(t0 + atk, t1 - 0.05)); g.gain.linearRampToValueAtTime(0, t1 + rel);
    const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(dest);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 4.7 + rnd() * 1.1;
    const depth = ctx.createGain(); depth.gain.setValueAtTime(0, t0); depth.gain.linearRampToValueAtTime(7.5, t0 + atk + 0.6);
    lfo.connect(depth); lfo.start(t0); lfo.stop(Math.min(DUR, t1 + rel));
    for (const dt of detunes || [-11, -3, 6, 13]) {
      const o = ctx.createOscillator(); o.type = type || 'sawtooth'; o.frequency.value = freq; o.detune.value = dt + (rnd() - 0.5) * 3;
      depth.connect(o.detune); o.connect(g); o.start(t0); o.stop(Math.min(DUR, t1 + rel));
    }
  }
  const CHORDS = [
    [20.0, 24.0, [38, 50, 57, 62, 65]], [24.0, 28.0, [34, 46, 53, 62, 65, 70]], [28.0, 32.0, [31, 43, 55, 62, 67, 70]],
    [32.0, 35.0, [33, 45, 57, 64, 69, 73]], [35.0, 38.5, [38, 50, 62, 65, 69, 74]], [38.5, 42.0, [34, 46, 58, 65, 70, 74, 77]],
    [42.0, 45.0, [29, 41, 57, 60, 65, 69, 77]], [45.0, 48.0, [36, 48, 55, 64, 67, 72, 79]], [48.0, 50.0, [38, 50, 62, 65, 69, 77, 81]],
    [50.0, 52.0, [34, 46, 62, 65, 70, 77, 82]], [52.0, 53.5, [33, 45, 61, 64, 69, 76, 81, 85]], [53.5, 56.4, [38, 50, 57, 65, 69]],
  ];
  for (const [t0, t1, ns] of CHORDS) ns.forEach((m, i) => {
    note(mtof(m), Math.max(19.6, t0 - 0.35), t1, 0.052 * (i < 2 ? 1.25 : 1) * (m > 78 ? 0.7 : 1), t0 === 20 ? 3.2 : (t0 === 38.5 || t0 === 48 ? 0.4 : 1.1), 1.0, (i / (ns.length - 1) - 0.5) * 1.3, strings);
  });
  /* the high shimmer over the sky */
  for (const [t0, t1, m] of [[39.0, 45, 89], [42.5, 48, 93], [45.5, 53.4, 91]]) note(mtof(m), t0, t1, 0.012, 2.0, 1.2, (m % 3 - 1) * 0.6, strings, 'triangle', [-6, 5]);
  /* low brass */
  const brass = ctx.createBiquadFilter(); brass.type = 'lowpass'; brass.Q.value = 2.2;
  auto(brass.frequency, [[19, 150], [28, 260], [35, 380], [38.5, 720], [40, 400], [42, 520], [47, 430], [49, 800], [53.4, 1150], [54.2, 260], [57, 180], [60, 150]]);
  const bGain = ctx.createGain(); brass.connect(bGain); bGain.connect(master);
  const bWet = ctx.createGain(); bWet.gain.value = 0.45; bGain.connect(bWet); bWet.connect(send);
  auto(bGain.gain, [[0, 0], [20, 0], [24, 0.22], [32, 0.40], [38.4, 0.68], [38.6, 0.85], [41, 0.45], [42.8, 0.72], [46, 0.46], [48, 0.55], [49, 0.9], [53.4, 1.0], [53.8, 0.2], [56.5, 0], [60, 0]]);
  for (const [t0, t1, ns] of CHORDS) {
    const root = ns[0];
    note(mtof(root), Math.max(19.8, t0 - 0.1), t1, 0.12, t0 === 20 ? 3.5 : 0.5, 0.6, -0.15, brass, 'sawtooth', [-4, 4]);
    note(mtof(root + 12), Math.max(19.8, t0 - 0.05), t1, 0.055, t0 === 20 ? 4 : 0.7, 0.6, 0.2, brass, 'square', [3]);
    if (t0 >= 38.5 && t0 < 53) note(mtof(root + 19), t0, t1, 0.045, 0.5, 0.6, 0.0, brass, 'sawtooth', [-5, 5]);
  }
  /* great drums at the turning points */
  for (const [t, a] of [[28.0, 0.18], [35.0, 0.28], [38.5, 0.62], [42.0, 0.26], [48.0, 0.45], [50.0, 0.30], [52.0, 0.34], [52.75, 0.30], [53.5, 0.62]]) thump(t, 92, 36, 1.5, a, 0, 0.55);

  /* ---------- the dome breaks ---------- */
  {
    const c = canvas(38.45, 42.5);
    for (let i = 0; i < 40; i++) grain(c, T.shatter + rnd() * 0.10, 0.05 + rnd() * 0.22, 1800 + rnd() * 2500, 14000, 0.16, rnd() * 2 - 1);
    for (let i = 0; i < 950; i++) {
      const u = i < 380 ? rnd() * 0.22 : Math.pow(rnd(), 1.7) * 2.5;
      const t = T.shatter + u;
      const a = (u < 0.22 ? 0.055 : 0.036 * Math.exp(-u * 0.85)) * (0.35 + Math.pow(rnd(), 2) * 1.4);
      const f0 = 2100 + Math.pow(rnd(), 1.4) * 8500, pan = rnd() * 2 - 1, dec = 0.008 + Math.pow(rnd(), 3) * 0.12;
      ping(c, t, f0, dec, a, pan);
      ping(c, t, f0 * (1.47 + rnd() * 0.2), dec * 0.6, a * 0.6, pan);
      if (rnd() < 0.4) ping(c, t, f0 * 2.31, dec * 0.4, a * 0.35, pan);
      if (rnd() < 0.3) grain(c, t, 0.008, 4000, 15000, a * 1.6, pan);
    }
    chain(bufSrc(c.b, 38.45), [{ type: 'highpass', f: 700 }], 1.0, 0, 0.55);
    thump(T.shatter, 150, 30, 1.25, 0.65, 0, 0.5);
    const n = loopSrc(white, T.shatter, 39.6);
    chain(n, [{ type: 'highpass', f: 900 }], [[T.shatter - 0.001, 0], [T.shatter + 0.004, 0.40], [T.shatter + 0.12, 0.20], [T.shatter + 0.5, 0.05], [39.55, 0]], 0, 0.4);
    /* the iron ribs giving way */
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    auto(o.frequency, [[38.5, 96], [38.8, 71], [39.2, 84], [39.9, 46]]);
    chain(o, [{ type: 'bandpass', f: 520, q: 7, auto: [[38.5, 700], [39.9, 260]] }], [[38.5, 0], [38.56, 0.45], [39.2, 0.2], [39.9, 0]], -0.2, 0.7);
    o.start(38.5); o.stop(40);
  }

  /* ---------- whale song ---------- */
  function whaleCall(t0, dur, path, amp, pan) {
    const out = ctx.createGain(); out.gain.value = 1;
    const env = ctx.createGain(); env.gain.value = 0;
    auto(env.gain, [[t0, 0], [t0 + 0.45, amp * 0.75], [t0 + 1.2, amp], [t0 + dur * 0.62, amp * 0.8], [t0 + dur, 0]]);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 4.2;
    const ld = ctx.createGain(); auto(ld.gain, [[t0, 4], [t0 + dur * 0.5, 22], [t0 + dur, 38]]); lfo.connect(ld); lfo.start(t0); lfo.stop(t0 + dur + 0.1);
    for (const [mult, type, a] of [[1, 'sine', 1.0], [1.004, 'sawtooth', 0.30], [2, 'sine', 0.42], [3.01, 'triangle', 0.24], [0.5, 'sine', 0.35]]) {
      const o = ctx.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(path[0][1] * mult, t0);
      for (let i = 1; i < path.length; i++) o.frequency.exponentialRampToValueAtTime(path[i][1] * mult, t0 + path[i][0]);
      ld.connect(o.detune);
      const g = ctx.createGain(); g.gain.value = a; o.connect(g); g.connect(env); o.start(t0); o.stop(t0 + dur + 0.1);
    }
    const formant = (f2, q, g2, sweep) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; auto(b.frequency, [[t0, f2], [t0 + dur * 0.4, f2 * sweep], [t0 + dur, f2 * 0.7]]); const g = ctx.createGain(); g.gain.value = g2; env.connect(b); b.connect(g); g.connect(out); };
    formant(250, 3.5, 2.2, 1.5); formant(640, 7, 1.7, 1.35); formant(1180, 9, 0.55, 1.2);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; env.connect(lp); lp.connect(out);
    const p = ctx.createStereoPanner(); auto(p.pan, [[t0, pan], [t0 + dur, -pan * 0.5]]); out.connect(p); p.connect(master);
    const w = ctx.createGain(); w.gain.value = 1.2; p.connect(w); w.connect(send);
  }
  whaleCall(41.9, 4.4, [[0, 62], [0.9, 118], [1.7, 172], [2.6, 128], [4.4, 52]], 0.36, 0.45);
  whaleCall(44.9, 2.6, [[0, 140], [0.8, 190], [2.6, 96]], 0.11, -0.5);
  whaleCall(47.9, 4.8, [[0, 48], [1.0, 82], [2.2, 150], [3.1, 196], [4.8, 36]], 0.46, -0.35);

  /* ---------- dissolve into pages ---------- */
  {
    const rise = loopSrc(white, 51.8, 53.6);
    chain(rise, [{ type: 'bandpass', f: 600, q: 0.9, auto: [[51.8, 300], [53.5, 5200]] }], [[51.8, 0], [52.8, 0.05], [53.48, 0.32], [53.55, 0]], 0, 0.3);
    const wh = loopSrc(white, 53.48, 56.4);
    chain(wh, [{ type: 'lowpass', f: 9000, q: 0.8, auto: [[53.48, 11000], [53.9, 5200], [54.8, 1700], [56.4, 500]] }, { type: 'highpass', f: 220 }], [[53.48, 0], [53.52, 0.55], [53.75, 0.30], [54.5, 0.11], [55.6, 0.035], [56.4, 0]], 0, 0.6);
    thump(53.5, 130, 28, 1.7, 0.55, 0, 0.55);
    const c = canvas(53.4, 57.4);
    for (let i = 0; i < 1500; i++) {
      const u = Math.pow(rnd(), 1.6) * 3.4;
      grain(c, 53.5 + u, 0.02 + rnd() * 0.07, 2200 + rnd() * 2500, 11000, 0.075 * Math.exp(-u * 1.0) * (0.4 + rnd()), rnd() * 2 - 1);
    }
    for (let t = 55.4; t < 57.3; t += 0.17 + rnd() * 0.22) grain(c, t, 0.14, 700, 3500, 0.020 * (1 - (t - 55.4) / 2.4), 0.25 * Math.sin(t * 3));
    chain(bufSrc(c.b, 53.4), [], 1.0, 0, 0.45);
  }

  /* ---------- the page lands ---------- */
  {
    const c = canvas(57.3, 58.4);
    grain(c, T.land - 0.025, 0.16, 350, 3200, 0.19, 0.0);
    grain(c, T.land + 0.07, 0.10, 1400, 5000, 0.040, 0.1);
    grain(c, T.land + 0.19, 0.07, 1800, 6000, 0.016, -0.1);
    chain(bufSrc(c.b, 57.3), [], 1.0, 0, 0.35);
    thump(T.land, 170, 105, 0.10, 0.030, 0, 0.3);
    const final = ctx.createGain(); final.connect(master);
    const fw = ctx.createGain(); fw.gain.value = 0.7; final.connect(fw); fw.connect(send);
    auto(final.gain, [[0, 0], [57.65, 0], [58.7, 1], [59.45, 0.92], [59.97, 0]]);
    for (const [m, a, type] of [[38, 0.105, 'sine'], [50, 0.045, 'triangle'], [57, 0.018, 'sine'], [26, 0.050, 'sine'], [62, 0.009, 'sine']]) {
      note(mtof(m), 57.65, 59.9, a, 0.9, 0.08, 0, final, type, [-3, 3]);
    }
  }

  const rendered = await ctx.startRendering();
  /* level the master: soft knee, sample peak about -2.4 dBFS so the true peak stays under -1 */
  const L = rendered.getChannelData(0), R = rendered.getChannelData(1);
  let peak = 0;
  for (let i = 0; i < LEN; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const gain = 1.22 / peak, CEIL = 0.76, KNEE = 0.50;
  const shape = (x) => { const a = Math.abs(x); if (a <= KNEE) return x; return Math.sign(x) * (KNEE + (CEIL - KNEE) * Math.tanh((a - KNEE) / (CEIL - KNEE))); };
  for (let i = 0; i < LEN; i++) {
    const t = i / SR;
    const edge = Math.min(1, t / 0.4) * Math.min(1, Math.max(0, (DUR - t - 0.002) / 0.12));
    L[i] = shape(L[i] * gain) * edge; R[i] = shape(R[i] * gain) * edge;
  }
  return rendered;
}
function wavBytes(buf) {
  const n = buf.length, ch = 2, bps = 3;
  const out = new ArrayBuffer(44 + n * ch * bps), v = new DataView(out), u = new Uint8Array(out);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * ch * bps, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, SR, true);
  v.setUint32(28, SR * ch * bps, true); v.setUint16(32, ch * bps, true); v.setUint16(34, 24, true);
  str(36, 'data'); v.setUint32(40, n * ch * bps, true);
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  let o = 44;
  for (let i = 0; i < n; i++) for (const d of [L, R]) {
    let s = Math.round(clamp(d[i], -1, 1) * 8388607);
    if (s < 0) s += 16777216;
    u[o++] = s & 255; u[o++] = (s >> 8) & 255; u[o++] = (s >> 16) & 255;
  }
  return out;
}

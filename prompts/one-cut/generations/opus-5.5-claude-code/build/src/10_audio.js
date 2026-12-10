// ============================================================================
// SOUND — synthesised offline, deterministically, 48 kHz stereo. No samples.
// Mastered to -14 LUFS integrated (BS.1770-4 meter below) and <= -1.5 dBTP
// (4x oversampled true-peak limiter).
// ============================================================================
const SR = 48000, NS = Math.round(SR * DUR);

// neon flicker shared by picture and sound (keyed to the drawing number)
function flicker(id, t) {
  if (id === 0) return 1;
  const dn = Math.floor(t * 12 + 1e-6);
  const h = hashi(dn, id, 77);
  switch (id % 4) {
    case 1: return h < .14 ? .2 : 1;
    case 2: return .72 + .28 * (hashi(dn, id, 78));
    case 3: return ((dn + id * 3) % 11 < 2) ? .08 : (h < .1 ? .5 : 1);
    default: return h < .07 ? .35 : 1;
  }
}

function renderSoundtrack() {
  const L = new Float32Array(NS), Rr = new Float32Array(NS);
  const sendL = new Float32Array(NS), sendR = new Float32Array(NS);    // reverb send
  const R = mulberry32(20261209);
  const tOf = (i) => i / SR;
  const at = (t) => Math.round(t * SR);

  // ---------- primitives
  class Biquad {
    constructor(type, f, q = .707, g = 0) { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.set(type, f, q, g); }
    set(type, f, q = .707, g = 0) {
      const w = TAU * Math.min(f, SR * .45) / SR, c = Math.cos(w), s = Math.sin(w), a = s / (2 * q), A = Math.pow(10, g / 40);
      let b0, b1, b2, a0, a1, a2;
      if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
      else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
      else if (type === 'bp') { b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
      else { b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a1 = -2 * c; a2 = 1 - a / A; } // peak
      this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    }
    p(x) { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
  }
  const white = () => R() * 2 - 1;
  const pan = (x, p, i, wet = 0) => { const a = (p + 1) * Math.PI / 4; L[i] += x * Math.cos(a); Rr[i] += x * Math.sin(a); if (wet) { sendL[i] += x * wet * Math.cos(a); sendR[i] += x * wet * Math.sin(a); } };
  const db = (d) => Math.pow(10, d / 20);

  // ---------- story envelopes (same curves as the picture)
  const rs = (t) => rainSpeed(t);
  const cutOff = (t) => t < B.flood ? 1 : Math.max(0, 1 - (t - B.flood) * 200);   // ink cuts everything to silence
  const gate = (i) => { const t = tOf(i); return t < B.flood ? 1 : Math.max(0, 1 - (t - B.flood) * 200); };
  const rainLevel = (t) => {
    let v = t < B.tension ? 1 : t < B.click ? Math.pow(rs(t), 1.3) : 1;
    if (t >= B.click) v *= 1 + 1.2 * Math.exp(-(t - B.click) * 5);    // crashing back in
    return v * cutOff(t);
  };

  // ---------- RAIN: hiss on asphalt, patter, gutters, canvas awnings
  {
    const hpL = new Biquad('hp', 1400), hpR = new Biquad('hp', 1400), lpL = new Biquad('lp', 9000), lpR = new Biquad('lp', 9000);
    const lowL = new Biquad('bp', 500, .6), lowR = new Biquad('bp', 500, .6);
    let b1 = 0, b2 = 0;
    for (let i = 0; i < NS; i++) {
      const t = tOf(i), lv = rainLevel(t);
      if (i % 256 === 0) { const fc = 1800 + 7500 * Math.min(1, lv); lpL.set('lp', fc); lpR.set('lp', fc); }
      if (lv <= 0) { continue; }
      const nl = white(), nr = white();
      L[i] += (lpL.p(hpL.p(nl)) * .085 + lowL.p(nl) * .03) * lv;
      Rr[i] += (lpR.p(hpR.p(nr)) * .085 + lowR.p(nr) * .03) * lv;
    }
    // patter: thousands of tiny drops
    const pat = (rate, f0, f1, amp, dec, wet) => {
      let t = 0;
      while (t < DUR) {
        const lv = rainLevel(t);
        t += -Math.log(1 - R()) / (rate * Math.max(lv, .02));
        if (t >= DUR) break;
        if (rainLevel(t) <= .01) continue;
        const i0 = at(t), f = f0 + (f1 - f0) * R(), a = amp * (.3 + R() * .7) * rainLevel(t), p = R() * 2 - 1, d = dec * (.6 + R() * .8);
        const bp = new Biquad('bp', f, 2.2);
        const n = Math.min(NS - i0, Math.round(d * SR * 5));
        for (let k = 0; k < n; k++) { const e = Math.exp(-k / (d * SR)); pan(bp.p(white()) * e * a, p, i0 + k, wet); }
      }
    };
    pat(420, 2500, 7000, .09, .0015, 0);        // asphalt
    pat(26, 220, 520, .16, .02, .1);             // canvas awnings: soft thuds
    // gutters: little plinks with falling pitch
    let t = 0;
    while (t < DUR) {
      t += -Math.log(1 - R()) / (14 * Math.max(rainLevel(t), .02));
      if (t >= DUR || rainLevel(t) <= .01) continue;
      const i0 = at(t), f = 700 + R() * 1400, a = .03 * rainLevel(t) * (.4 + R()), p = R() * 1.6 - .8;
      const n = Math.min(NS - i0, Math.round(.08 * SR));
      let ph = 0;
      for (let k = 0; k < n; k++) { const fk = f * (1 - .35 * k / n); ph += TAU * fk / SR; pan(Math.sin(ph) * Math.exp(-k / (.018 * SR)) * a, p, i0 + k, .15); }
    }
    // running gutter water
    const g1 = new Biquad('bp', 420, 3), g2 = new Biquad('bp', 760, 4);
    for (let i = 0; i < NS; i++) {
      const tt = tOf(i), lv = rainLevel(tt); if (lv <= 0) continue;
      const m = .5 + .5 * Math.sin(tt * 7.3 + Math.sin(tt * 2.1) * 3);
      const x = (g1.p(white()) * .05 + g2.p(white()) * .03 * m) * lv;
      pan(x, -.55, i, .1);
    }
  }
  // ---------- neon buzz (wavers with the flicker) and the distant city hum
  {
    let ph = 0; const bp = new Biquad('bp', 1600, .8);
    const hum = new Biquad('lp', 140), hum2 = new Biquad('lp', 90); let brown = 0;
    for (let i = 0; i < NS; i++) {
      const t = tOf(i);
      const tension = t >= B.tension && t < B.click ? sstep(B.tension, 3.8, t) : 0;
      let f = 0; for (let k = 1; k < 8; k++) f += flicker(k, t); f /= 7;
      ph += TAU * 100 / SR;
      let buzz = 0; for (let h = 1; h <= 9; h++) buzz += Math.sin(ph * h + h * h) / h;
      const crackle = f < .9 ? white() * (1 - f) * .6 : 0;
      const neonLv = (t < B.click ? (1 - tension * .8) : 1) * cutOff(t) * (t > B.cut && t < B.click ? .25 : 1) * (t > 3.78 && t < B.cut ? .1 : 1);
      const xb = (bp.p(buzz * .5 + crackle) * .02 + buzz * .004) * f * neonLv;
      brown = brown * .995 + white() * .05;
      const city = (hum.p(brown) * .9 + hum2.p(white()) * .25) * (.55 + .45 * Math.sin(t * .7)) * cutOff(t) * (t > B.cut && t < B.click ? .35 : 1) * (1 - tension * .6) * (t > 3.78 && t < B.cut ? .12 : 1);
      L[i] += xb * .9 + city * .55; Rr[i] += xb * 1.1 + city * .55;
    }
  }
  // ---------- tension: low drone rising while the rain freezes, then near silence
  {
    const lpL = new Biquad('lp', 150, 1.2), lpR = new Biquad('lp', 150, 1.2);
    const fr = [36.71, 36.95, 55.0, 73.42, 110.3];
    const phs = fr.map(() => R() * TAU);
    for (let i = at(2.6); i < at(4.0); i++) {
      const t = tOf(i);
      const rise = sstep(2.7, 3.78, t), duck = 1 - sstep(3.76, 3.84, t);
      const amp = rise * rise * duck;
      if (i % 128 === 0) { const fc = 140 + 1100 * rise; lpL.set('lp', fc, 1.4); lpR.set('lp', fc, 1.4); }
      let sL = 0, sR = 0;
      fr.forEach((f, k) => { phs[k] += TAU * f * (1 + .006 * rise * Math.sin(t * 3 + k)) / SR; const saw = (phs[k] / TAU % 1) * 2 - 1; if (k % 2) sL += saw; else sR += saw; });
      const sub = Math.sin(TAU * 36.71 * t) * .5;
      L[i] += (lpL.p(sL) * .16 + sub * .2) * amp;
      Rr[i] += (lpR.p(sR) * .16 + sub * .2) * amp;
      // a thin high whine creeping in
      const w = Math.sin(TAU * 1975 * t + 2 * Math.sin(TAU * 5.5 * t)) * .012 * rise * duck;
      L[i] += w; Rr[i] += w * .8;
    }
    // hand to the hilt: cloth rustle; thumb pushes the guard: "chaki" (frame 70 = 2.917 s)
    const bp = new Biquad('bp', 900, .7);
    for (let i = at(2.75); i < at(3.1); i++) { const t = tOf(i); const e = Math.sin(Math.PI * inv(2.75, 3.1, t)); pan(bp.p(white()) * .05 * e * e, -.2, i, .1); }
    const ck = at(70 / FPS);
    for (let k = 0; k < SR * .12; k++) {
      const t = k / SR;
      const x = (Math.sin(TAU * 3240 * t) * Math.exp(-t * 60) + Math.sin(TAU * 5120 * t) * Math.exp(-t * 90) * .6 + Math.sin(TAU * 2110 * t) * Math.exp(-t * 40) * .5) * .16 + white() * Math.exp(-t * 400) * .15;
      pan(x, .25, ck + k, .25);
    }
  }
  // ---------- the draw: reverse swell -> metallic ring + sub hit on the cut frame (4.000 s)
  const ring = (t0, amp, soft, wet) => {
    const parts = [[1180, 1, 3.6], [1187, .6, 3.2], [2738, .55, 2.6], [5014, .35, 1.6], [5031, .25, 1.4], [7823, .22, 1.0], [11070, .12, .7], [14760, .06, .45]];
    const i0 = at(t0);
    for (let k = 0; k < SR * 4.6 && i0 + k < NS; k++) {
      const t = k / SR; let x = 0;
      const atk = soft ? Math.min(1, t / .02) : Math.min(1, t / .0015);
      for (const [f, a, d] of parts) x += Math.sin(TAU * f * t + f) * a * Math.exp(-t / d);
      const shimmer = 1 + .25 * Math.sin(TAU * 4.3 * t);
      x *= atk * amp * shimmer * (soft ? 1 : 1);
      if (!soft) x += white() * Math.exp(-t * 55) * amp * .5 * (1 - Math.exp(-t * 4000));
      pan(x * gate(i0 + k), .15 * Math.sin(t * 2.2), i0 + k, wet);
    }
  };
  {
    // reverse swell (3.86 -> 4.0), cut off exactly on the frame
    const bp = new Biquad('bp', 600, .9);
    for (let i = at(3.86); i < at(4.0); i++) {
      const t = tOf(i), k = inv(3.86, 4.0, t);
      if (i % 64 === 0) bp.set('bp', 400 + 5000 * k * k, 1.1);
      const x = bp.p(white()) * Math.pow(k, 3.2) * .55;
      pan(x, 0, i, .4);
    }
    ring(B.cut, .15, false, .5);
    // sub hit
    const i0 = at(B.cut); let ph = 0;
    for (let k = 0; k < SR * 1.6; k++) {
      const t = k / SR, f = 38 + 72 * Math.exp(-t * 14);
      ph += TAU * f / SR;
      let x = Math.sin(ph) * Math.exp(-t * 2.1) * .42;
      x += Math.tanh(Math.sin(ph * 2) * 3) * Math.exp(-t * 18) * .25;
      x += white() * Math.exp(-t * 120) * .22;
      L[i0 + k] += x; Rr[i0 + k] += x;
    }
    // smash 2: white slash crack (4.083), smash 3: ink splat thump (4.167)
    const hp = new Biquad('hp', 3000);
    const i2 = at(98 / FPS);
    for (let k = 0; k < SR * .09; k++) { const t = k / SR; pan(hp.p(white()) * Math.exp(-t * 45) * .45 * Math.min(1, t / .004), -.3 + t * 6, i2 + k, .3); }
    const i3 = at(100 / FPS); const lp = new Biquad('lp', 1300, .9);
    for (let k = 0; k < SR * .35; k++) { const t = k / SR; const x = Math.sin(TAU * 140 * t * (1 - t)) * Math.exp(-t * 16) * .5 + lp.p(white()) * Math.exp(-t * 22) * .45; pan(x, .1, i3 + k, .35); }
  }
  // ---------- aftermath: the seam whines, stone and glass crackle as the world slides
  {
    let p1 = 0, p2 = 0;
    for (let i = at(4.2); i < at(7.36); i++) {
      const t = tOf(i), e = sstep(4.2, 4.5, t) * (1 - sstep(7.0, 7.36, t));
      p1 += TAU * (3150 + 14 * Math.sin(t * 3.1)) / SR; p2 += TAU * (3168 + 9 * Math.sin(t * 2.3)) / SR;
      const x = (Math.sin(p1) + Math.sin(p2) * .8 + Math.sin(p1 * 2.01) * .15) * .018 * e;
      L[i] += x; Rr[i] += x * .85;
      const sub = Math.sin(TAU * 31 * t) * .07 * e; L[i] += sub; Rr[i] += sub;
    }
    let t = 4.27;
    while (t < 7.38) {
      const sl = slideAmount(t) / 42;
      t += -Math.log(1 - R()) / (6 + 40 * sl);
      if (t >= 7.38) break;
      const i0 = at(t), glass = R() < .35, a = (glass ? .05 : .12) * (.3 + R());
      if (glass) {
        const f = 4200 + R() * 5000; const n = Math.round(SR * .09);
        for (let k = 0; k < n && i0 + k < NS; k++) pan(Math.sin(TAU * f * k / SR) * Math.exp(-k / (SR * .018)) * a, R() * 2 - 1, i0 + k, .35);
      } else {
        const bp = new Biquad('bp', 900 + R() * 2600, 1.4), n = Math.round(SR * .03);
        for (let k = 0; k < n && i0 + k < NS; k++) pan(bp.p(white()) * Math.exp(-k / (SR * .005)) * a * 2, R() * 1.6 - .8, i0 + k, .25);
      }
    }
  }
  // ---------- sheathe: slow scrape, the snap, the wooden click at exactly 7.400 s
  {
    const bp1 = new Biquad('bp', 2400, 6), bp2 = new Biquad('bp', 3700, 8), bp3 = new Biquad('bp', 1500, 5);
    const rustle = new Biquad('bp', 700, .7);
    for (let i = at(6.6); i < at(B.click); i++) {
      const t = tOf(i);
      const rise = t < 6.95 ? Math.sin(Math.PI * inv(6.6, 6.95, t)) : 0;
      rustle.p(0);
      let vel = 0;
      if (t >= 6.95 && t < 7.33) vel = .35 + .3 * Math.sin(Math.PI * inv(6.95, 7.33, t));
      else if (t >= 7.33) vel = 1.4;
      const n = white() * (.6 + .4 * Math.sin(t * 410));
      const x = (bp1.p(n) * .9 + bp2.p(n) * .6 + bp3.p(n) * .5) * .09 * vel;
      pan(x + rustle.p(white()) * .06 * rise * rise, .2, i, .2);
    }
    const i0 = at(B.click);
    const modes = [[950, .9, .028], [1730, .7, .02], [2610, .5, .014], [3890, .35, .01], [182, .8, .045]];
    for (let k = 0; k < SR * .25; k++) {
      const t = k / SR; let x = 0;
      for (const [f, a, d] of modes) x += Math.sin(TAU * f * t) * a * Math.exp(-t / d);
      x += white() * Math.exp(-t * 900) * .55;
      x *= .34;
      pan(x, .1, i0 + k, .35);
    }
    // the hit: a low boom under the click as the rain crashes back
    for (let k = 0; k < SR * .9; k++) { const t = k / SR; const x = Math.sin(TAU * (46 + 30 * Math.exp(-t * 9)) * t) * Math.exp(-t * 3.5) * .3; L[i0 + k] += x; Rr[i0 + k] += x; }
  }
  // ---------- collapse: huge rumble and debris, cut to silence by the ink, one last soft ring
  {
    const lpL = new Biquad('lp', 110, .9), lpR = new Biquad('lp', 110, .9);
    let bl = 0, br = 0;
    for (let i = at(7.45); i < at(B.flood); i++) {
      const t = tOf(i), e = sstep(7.45, 8.12, t);
      bl = bl * .997 + white() * .06; br = br * .997 + white() * .06;
      const sub = Math.sin(TAU * (30 + 4 * Math.sin(t * 5)) * t) * .11;
      L[i] += (lpL.p(bl) * .75 + sub) * e * gate(i);
      Rr[i] += (lpR.p(br) * .75 + sub) * e * gate(i);
    }
    // the upper half grinds along the cut as it slides away: a descending stone scrape
    const sc1 = new Biquad('bp', 900, 2), sc2 = new Biquad('bp', 1900, 3);
    for (let i = at(7.42); i < at(8.0); i++) {
      const t = tOf(i), k = inv(7.42, 8.0, t);
      if (i % 128 === 0) { sc1.set('bp', 900 - 500 * k, 2); sc2.set('bp', 1900 - 1100 * k, 3); }
      const n = white() * (.55 + .45 * Math.sin(t * 173 + Math.sin(t * 31) * 4));
      pan((sc1.p(n) * .5 + sc2.p(n) * .3) * Math.sin(Math.PI * k) * .22 * gate(i), .35 - .5 * k, i, .25);
    }
    let t = 7.46;
    while (t < B.flood) {
      t += -Math.log(1 - R()) / (25 + 90 * inv(7.46, 8.1, t));
      if (t >= B.flood) break;
      const i0 = at(t), kind = R();
      const a = .06 + .13 * R() * inv(7.4, 8.1, t);
      const n = Math.round(SR * (kind < .3 ? .15 : .05));
      const f = kind < .3 ? 90 + R() * 200 : 600 + R() * 4000;
      const bp = new Biquad(kind < .3 ? 'lp' : 'bp', f, 1.2);
      for (let k = 0; k < n && i0 + k < NS; k++) pan(bp.p(white()) * Math.exp(-k / (n * .25)) * a * 2 * gate(i0 + k), R() * 2 - 1, i0 + k, .3);
    }
    // the ink rushes in
    const hp = new Biquad('bp', 800, .5);
    for (let i = at(7.85); i < at(B.flood); i++) { const t = tOf(i), k = inv(7.85, B.flood, t); pan(hp.p(white()) * k * k * .22 * gate(i), 0, i, .2); }
    ring(8.3, .14, true, .7);
  }

  // ---------- reverb (Freeverb-style) on the send
  {
    const combT = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map(v => Math.round(v * SR / 44100 * 1.25));
    const apT = [556, 441, 341, 225].map(v => Math.round(v * SR / 44100));
    const mk = (spread) => ({ c: combT.map(n => ({ b: new Float32Array(n + spread), i: 0, f: 0 })), a: apT.map(n => ({ b: new Float32Array(n + spread), i: 0 })) });
    const chans = [[sendL, mk(0), L], [sendR, mk(23), Rr]];
    for (const [inp, st, out] of chans) {
      const iFlood = Math.round(B.flood * SR);
      for (let i = 0; i < NS; i++) {
        if (i === iFlood) { st.c.forEach(c => { c.b.fill(0); c.f = 0; }); st.a.forEach(a => a.b.fill(0)); }
        const x = inp[i] * .015; let y = 0;
        for (const c of st.c) { const o = c.b[c.i]; c.f = o * .8 + c.f * .2; c.b[c.i] = x + c.f * .86; c.i = (c.i + 1) % c.b.length; y += o; }
        for (const a of st.a) { const o = a.b[a.i]; const out2 = o - y; a.b[a.i] = y + o * .5; a.i = (a.i + 1) % a.b.length; y = out2; }
        out[i] += y * .9 * (i < iFlood ? gate(i) : 1);
      }
    }
  }
  // fade the very end so the loop is clean
  for (let i = NS - at(.05); i < NS; i++) { const k = (NS - i) / at(.05); L[i] *= k; Rr[i] *= k; }
  // DC block
  for (const ch of [L, Rr]) { let x1 = 0, y1 = 0; for (let i = 0; i < NS; i++) { const y = ch[i] - x1 + .9995 * y1; x1 = ch[i]; y1 = y; ch[i] = y; } }
  master(L, Rr);
  return { sampleRate: SR, left: L, right: Rr };
}

// ---------------------------------------------------------------- loudness + true peak
function kWeight(x) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, w1 = 0, w2 = 0;
  const b = [1.53512485958697, -2.69169618940638, 1.19839281085285], a = [-1.69065929318241, .73248077421585];
  const b2 = [1, -2, 1], a2 = [-1.99004745483398, .99007225036621];
  for (let i = 0; i < x.length; i++) {
    const s = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = s;
    const t = b2[0] * s + b2[1] * z1 + b2[2] * z2 - a2[0] * w1 - a2[1] * w2; z2 = z1; z1 = s; w2 = w1; w1 = t;
    y[i] = t;
  }
  return y;
}
function integratedLoudness(L, Rr) {
  const kl = kWeight(L), kr = kWeight(Rr);
  const blk = Math.round(SR * .4), hop = Math.round(SR * .1);
  const z = [];
  for (let s = 0; s + blk <= kl.length; s += hop) {
    let a = 0, b = 0; for (let i = s; i < s + blk; i++) { a += kl[i] * kl[i]; b += kr[i] * kr[i]; }
    z.push((a + b) / blk);
  }
  const lk = (v) => -0.691 + 10 * Math.log10(v + 1e-20);
  const abs = z.filter(v => lk(v) > -70);
  if (!abs.length) return -99;
  const m1 = abs.reduce((p, v) => p + v, 0) / abs.length;
  const rel = abs.filter(v => lk(v) > lk(m1) - 10);
  return lk(rel.reduce((p, v) => p + v, 0) / rel.length);
}
// 4x oversampled peak envelope (windowed sinc interpolation)
const OS_TAPS = (() => {
  const taps = 48, ph = [];
  for (let p = 0; p < 4; p++) {
    const h = [];
    for (let k = 0; k < taps; k++) {
      const n = k - taps / 2 + 1 - p / 4;
      const sinc = Math.abs(n) < 1e-9 ? 1 : Math.sin(Math.PI * n) / (Math.PI * n);
      const w = .42 - .5 * Math.cos(TAU * (k + .5 - p / 4) / taps) + .08 * Math.cos(2 * TAU * (k + .5 - p / 4) / taps);
      h.push(sinc * w);
    }
    ph.push(h);
  }
  return ph;
})();
function truePeakEnv(x) {
  const env = new Float32Array(x.length), T = OS_TAPS[0].length;
  for (let i = 0; i < x.length; i++) {
    let m = Math.abs(x[i]);
    let loc = m; for (let k = -3; k <= 3; k++) { const j = i + k; if (j >= 0 && j < x.length) loc = Math.max(loc, Math.abs(x[j])); }
    if (loc < .5) { env[i] = loc; continue; }
    for (let p = 1; p < 4; p++) {
      let s = 0; const h = OS_TAPS[p];
      for (let k = 0; k < T; k++) { const j = i - k + T / 2; if (j >= 0 && j < x.length) s += x[j] * h[k]; }
      m = Math.max(m, Math.abs(s));
    }
    env[i] = m;
  }
  return env;
}
function truePeakDb(L, Rr) {
  let m = 0; for (const ch of [L, Rr]) { const e = truePeakEnv(ch); for (let i = 0; i < e.length; i++) if (e[i] > m) m = e[i]; }
  return 20 * Math.log10(m + 1e-12);
}
function limitTP(L, Rr, ceilDb) {
  const ceil = Math.pow(10, ceilDb / 20);
  const eL = truePeakEnv(L), eR = truePeakEnv(Rr);
  const n = L.length, g = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = Math.max(eL[i], eR[i]); g[i] = p > ceil ? ceil / p : 1; }
  // lookahead min (2 ms) then release smoothing (60 ms)
  const la = Math.round(SR * .002), rel = Math.exp(-1 / (SR * .06));
  const gm = new Float32Array(n);
  for (let i = 0; i < n; i++) { let m = 1; for (let k = 0; k <= la && i + k < n; k++) m = Math.min(m, g[i + k]); gm[i] = m; }
  let cur = 1;
  for (let i = 0; i < n; i++) { if (gm[i] < cur) cur = gm[i]; else cur = cur * rel + gm[i] * (1 - rel); L[i] *= cur; Rr[i] *= cur; }
}
function master(L, Rr) {
  const target = -14, ceil = -1.6;
  for (let it = 0; it < 5; it++) {
    const lu = integratedLoudness(L, Rr);
    const gain = Math.pow(10, (target - lu) / 20);
    for (let i = 0; i < L.length; i++) { L[i] *= gain; Rr[i] *= gain; }
    limitTP(L, Rr, ceil);
    // soft safety clip for anything the limiter missed
    for (let i = 0; i < L.length; i++) { if (Math.abs(L[i]) > .85) L[i] = Math.sign(L[i]) * (.85 + .1 * Math.tanh((Math.abs(L[i]) - .85) / .1)); if (Math.abs(Rr[i]) > .85) Rr[i] = Math.sign(Rr[i]) * (.85 + .1 * Math.tanh((Math.abs(Rr[i]) - .85) / .1)); }
  }
  const lu = integratedLoudness(L, Rr);
  const gain = Math.pow(10, (target - lu) / 20);
  for (let i = 0; i < L.length; i++) { L[i] *= gain; Rr[i] *= gain; }
  limitTP(L, Rr, ceil);
  master.report = { lufs: integratedLoudness(L, Rr), tp: truePeakDb(L, Rr) };
}

function encodeWav(sr, L, Rr) {           // 32-bit float PCM, stereo
  const n = L.length, buf = new ArrayBuffer(44 + n * 8), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 8, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 3, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 8, true); v.setUint16(32, 8, true); v.setUint16(34, 32, true);
  w(36, 'data'); v.setUint32(40, n * 8, true);
  let o = 44;
  for (let i = 0; i < n; i++) { v.setFloat32(o, L[i], true); v.setFloat32(o + 4, Rr[i], true); o += 8; }
  return buf;
}

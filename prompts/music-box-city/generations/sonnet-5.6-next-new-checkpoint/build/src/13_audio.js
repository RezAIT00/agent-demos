// ---------------------------------------------------------------------------
// Sound, all synthesised here.  Offline, seeded, deterministic.  Two
// perspectives of one performance - colossal (citizen) and small (room) - with
// identical pitch and timing, crossfaded by where the camera is.
// ---------------------------------------------------------------------------
const SR = 48000, N_SAMPLES = DURATION * SR;

function biquad(type, f, Q, gainDb = 0) {
  const w = TAU * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * Q);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else { const A = Math.pow(10, gainDb / 40); b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
function filt(buf, k, out = buf) {
  const [b0, b1, b2, a1, a2] = k;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}
const stereo = () => [new Float32Array(N_SAMPLES), new Float32Array(N_SAMPLES)];
function addTo(dst, src, g = 1) { for (let c = 0; c < 2; c++) { const d = dst[c], s = src[c]; for (let i = 0; i < d.length; i++) d[i] += s[i] * g; } }
const panGains = p => [Math.cos((p + 1) * PI / 4), Math.sin((p + 1) * PI / 4)];

// a decaying sine written by complex rotation
function ping(out, start, freq, amp, tau, pan, attack = 0.0015, stopAt = 1e9, stopTau = 0.025, phase = 0) {
  if (freq > 19500 || amp <= 0) return;
  const w = TAU * freq / SR, g = Math.exp(-1 / (tau * SR));
  let re = Math.sin(phase), im = -Math.cos(phase);
  const cr = Math.cos(w) * g, ci = Math.sin(w) * g;
  const [gl, gr] = panGains(pan);
  const s0 = Math.max(0, start), len = Math.min(N_SAMPLES - start, Math.ceil(tau * 7.5 * SR));
  const stop = Math.round(stopAt * SR);
  let damp = 1; const dg = Math.exp(-1 / (stopTau * SR));
  const na = Math.max(1, Math.round(attack * SR));
  for (let i = 0; i < len; i++) {
    const nr = re * cr - im * ci; im = re * ci + im * cr; re = nr;
    const k = start + i;
    if (k < 0) continue;
    if (k >= stop) { damp *= dg; if (damp < 1e-4) break; }
    const v = re * amp * (i < na ? i / na : 1) * damp;
    out[0][k] += v * gl; out[1][k] += v * gr;
  }
}
function burst(out, start, dur, amp, filterK, pan, rnd, shape = 2) {
  const n = Math.max(8, Math.round(dur * SR));
  const b = new Float32Array(n + 64);
  for (let i = 0; i < n; i++) b[i] = (rnd() * 2 - 1) * Math.pow(1 - i / n, shape) * Math.min(1, i / 12);
  filt(b, filterK);
  const [gl, gr] = panGains(pan);
  for (let i = 0; i < b.length; i++) {
    const k = start + i;
    if (k < 0 || k >= N_SAMPLES) continue;
    out[0][k] += b[i] * amp * gl; out[1][k] += b[i] * amp * gr;
  }
}

const RATIOS = [1, 6.267, 17.547, 34.386], PAMPS = [1, 0.26, 0.085, 0.032], PDEC = [1, 0.28, 0.12, 0.06];
const t60Of = midi => clamp(5.0 - 3.4 * (midi - 45) / 48, 1.4, 5.2);
const contactTime = n => invS(S(n.t) - CONTACT_TH / OMEGA);
const notePan = n => (n.tooth / 49 - 0.5) * 0.7;
// the tune sings over the left hand; low teeth are felt more than heard
const ROLE_GAIN = { hook: 1, melody: 1.18, acc: 0.74, bass: 0.78 };
const noteLevel = n => 0.17 * n.vel * ROLE_GAIN[n.role] * (1 + Math.max(0, 62 - n.midi) / 80) * (1 - Math.max(0, n.midi - 84) / 40) * (n.t > 40.5 ? 0.76 : 1);

function synthNotes(rnd) {
  const out = stereo();
  const tickK = biquad('bp', 5200, 1.4), buzzK = biquad('bp', 1900, 1.1);
  for (const th of TEETH) {
    th.notes.forEach((n, i) => {
      const start = Math.round(n.t * SR);
      const next = th.notes[i + 1];
      const stop = next ? contactTime(next) : 1e9;
      const amp = noteLevel(n), pan = notePan(n);
      const hook = n.role === 'hook';
      const t60 = t60Of(n.midi) * (hook ? 1.75 : 1);
      for (let p = 0; p < 4; p++) {
        const tau = t60 * PDEC[p] / 6.91;
        const f = th.freq * RATIOS[p] * (p ? 1 + (hash2(th.index, p) - 0.5) * 0.004 : 1);
        ping(out, start, f, amp * PAMPS[p] * (hook ? (p ? 3.2 : 2.8) : 1), tau, pan, p ? 0.0006 : 0.0016, stop, 0.03, hash2(n.id, p) * 0.4);
      }
      // a second, barely detuned mode of the tooth gives it shimmer
      ping(out, start, th.freq * 1.0016, amp * (hook ? 0.5 : 0.18), t60 * 0.8 / 6.91, -pan, 0.004, stop);
      // the pick lets go
      burst(out, start, 0.006, amp * 0.55, tickK, pan, rnd, 3);
      // touching a tooth that is still ringing: a little buzz
      if (next) {
        const tc = contactTime(next);
        const left = Math.exp(-(tc - n.t) * 6.91 / t60);
        if (left > 0.03) {
          const m = Math.round(0.075 * SR), s0 = Math.round(tc * SR);
          const b = new Float32Array(m);
          for (let k = 0; k < m; k++) b[k] = (rnd() * 2 - 1) * Math.max(0, Math.sin(TAU * th.freq * k / SR)) * Math.exp(-k / (0.022 * SR));
          filt(b, buzzK);
          const [gl, gr] = panGains(pan);
          for (let k = 0; k < m && s0 + k < N_SAMPLES; k++) { out[0][s0 + k] += b[k] * amp * left * 1.3 * gl; out[1][s0 + k] += b[k] * amp * left * 1.3 * gr; }
        }
      }
    });
  }
  return out;
}

// feedback delay network reverb
function reverb(input, rt60, damping, preDelay, sizeScale) {
  const lens = [1423, 1777, 2089, 2557, 2903, 3331, 3761, 4177].map(l => Math.round(l * sizeScale) | 1);
  const lines = lens.map(l => new Float32Array(l));
  const idx = new Int32Array(8), lp = new Float64Array(8);
  const gains = lens.map(l => Math.pow(10, -3 * l / SR / rt60));
  const out = stereo();
  const pd = Math.round(preDelay * SR);
  // two all-pass diffusers on the way in
  const mono = new Float32Array(N_SAMPLES);
  for (let i = pd; i < N_SAMPLES; i++) mono[i] = (input[0][i - pd] + input[1][i - pd]) * 0.5;
  for (const [d, g] of [[241, 0.62], [577, 0.55]]) {
    const buf = new Float32Array(d); let p = 0;
    for (let i = 0; i < N_SAMPLES; i++) { const z = buf[p]; const x = mono[i]; const y = -g * x + z; buf[p] = x + g * y; mono[i] = y; p = p + 1 === d ? 0 : p + 1; }
  }
  const v = new Float64Array(8);
  for (let i = 0; i < N_SAMPLES; i++) {
    for (let k = 0; k < 8; k++) v[k] = lines[k][idx[k]];
    out[0][i] = (v[0] - v[1] + v[2] - v[3] + v[4] * 0.7 - v[6] * 0.7) * 0.34;
    out[1][i] = (v[1] - v[2] + v[3] - v[4] + v[5] * 0.7 - v[7] * 0.7) * 0.34;
    // Hadamard mix
    for (let s = 1; s < 8; s <<= 1) for (let a = 0; a < 8; a += s << 1) for (let b = a; b < a + s; b++) { const x = v[b], y = v[b + s]; v[b] = x + y; v[b + s] = x - y; }
    for (let k = 0; k < 8; k++) {
      const fb = v[k] * 0.353553 * gains[k];
      lp[k] = fb * (1 - damping) + lp[k] * damping;
      lines[k][idx[k]] = lp[k] + mono[i];
      idx[k] = idx[k] + 1 === lens[k] ? 0 : idx[k] + 1;
    }
  }
  return out;
}

function noiseBuf(rnd) { const b = new Float32Array(N_SAMPLES); for (let i = 0; i < N_SAMPLES; i++) b[i] = rnd() * 2 - 1; return b; }
function smoothRandom(rnd, rate) {
  // smooth random envelope 0..1 at roughly `rate` changes per second
  const step = Math.max(1, Math.round(SR / rate));
  const pts = [];
  for (let i = 0; i <= Math.ceil(N_SAMPLES / step) + 1; i++) pts.push(rnd());
  return i => { const k = Math.floor(i / step), u = i / step - k, s = u * u * (3 - 2 * u); return pts[k] + (pts[k + 1] - pts[k]) * s; };
}

function citizenStem(notes, rnd) {
  const out = stereo();
  addTo(out, notes, 0.78);
  // the brass bedplate and the wooden case answer every pluck
  const sum = new Float32Array(N_SAMPLES);
  for (let i = 0; i < N_SAMPLES; i++) sum[i] = (notes[0][i] + notes[1][i]) * 0.5;
  const tmp = new Float32Array(N_SAMPLES);
  [[86, 28, 1.3], [131, 30, 1.1], [197, 26, 0.9], [262, 24, 0.7], [355, 22, 0.55]].forEach(([f, q, g], k) => {
    filt(sum, biquad('bp', f, q), tmp);
    const [gl, gr] = panGains(k % 2 ? 0.35 : -0.35);
    for (let i = 0; i < N_SAMPLES; i++) { out[0][i] += tmp[i] * g * gl; out[1][i] += tmp[i] * g * gr; }
  });
  // weight: a soft low blow at each release
  for (const n of NOTES) {
    if (n.vel < 0.55 && n.role !== 'bass') continue;
    const s = Math.round(n.t * SR);
    const big = n.role === 'hook' ? 5 : n.role === 'bass' ? 1.5 : 0.6;
    ping(out, s, 52 + (n.tooth % 7) * 4, 0.022 * big * n.vel, n.role === 'hook' ? 0.5 : 0.17, notePan(n) * 0.4, 0.004);
  }
  // spires and teeth groaning under load; above all the first one
  const creak = (t0, t1, amp, pan, fLo, fHi) => {
    let t = t0;
    while (t < t1) {
      const u = (t - t0) / (t1 - t0);
      burst(out, Math.round(t * SR), 0.008 + rnd() * 0.012, amp * (0.35 + u) * (0.6 + rnd() * 0.8), biquad('bp', lerp(fLo, fHi, u) * (0.85 + rnd() * 0.3), 7), pan + (rnd() - 0.5) * 0.3, rnd, 2);
      t += lerp(0.034, 0.0085, u) * (0.6 + rnd() * 0.8);
    }
  };
  creak(0, 0.395, 0.75, -0.1, 520, 1700);
  // the groan of bending steel
  {
    let ph = 0;
    for (let i = 0; i < Math.round(0.4 * SR); i++) {
      const u = i / (0.4 * SR);
      ph += TAU * (63 + 58 * u * u + 5 * Math.sin(i / SR * 41)) / SR;
      const v = (Math.sin(ph) + 0.55 * Math.sin(ph * 2.01) + 0.4 * Math.sin(ph * 3.03) + 0.2 * Math.sin(ph * 5.07)) * 0.055 * (0.35 + u) * Math.min(1, i / 300);
      out[0][i] += v; out[1][i] += v * 0.92;
    }
  }
  NOTES.forEach(n => { if (n.id % 9 === 4 && n.role !== 'hook') creak(Math.max(0, n.t - 0.45), n.t - 0.01, 0.045, notePan(n), 600, 1400); });
  // the great note: shock, windows rattling, a flock taking off
  const s0 = Math.round(0.4 * SR);
  burst(out, s0, 0.55, 1.3, biquad('lp', 150, 0.8), 0, rnd, 2.2);
  ping(out, s0, 46, 0.42, 0.42, 0, 0.006);
  // the whole comb answers: a bright halo an octave and a twelfth up, quick to fade
  ping(out, s0, 1760, 0.07, 0.34, 0.45, 0.002); ping(out, s0, 2637, 0.045, 0.24, -0.4, 0.002);
  burst(out, s0, 0.09, 0.26, biquad('hp', 3500, 0.7), 0.1, rnd, 3);
  const rattle = (t0, dur, amp, pan) => {
    for (let t = t0; t < t0 + dur; t += 0.021 + rnd() * 0.022) {
      const k = Math.exp(-(t - t0) / (dur * 0.34));
      burst(out, Math.round(t * SR), 0.012, amp * k * (0.5 + rnd()), biquad('bp', 1900 + rnd() * 2300, 6), pan + (rnd() - 0.5) * 0.6, rnd, 2);
    }
  };
  rattle(0.46, 1.5, 0.28, -0.35);
  for (const t of [25.24, 31.6, 36.4]) rattle(t + 0.05, 0.7, 0.09, 0.4);
  for (let i = 0; i < 110; i++) {                       // wingbeats
    const bird = i % 11, t = 0.5 + bird * 0.025 + Math.floor(i / 11) * (0.082 + bird * 0.002);
    burst(out, Math.round(t * SR), 0.028, 0.15 * Math.exp(-Math.floor(i / 11) / 4.5) * (0.5 + rnd()), biquad('bp', 900 + rnd() * 1100, 1.6), -0.55 + rnd() * 0.3 - Math.floor(i / 11) * 0.03, rnd, 1.5);
  }
  // birds calling over the roofs
  for (let t = 1.1; t < 37; t += 0.35 + rnd() * 1.5) {
    const f = 2500 + rnd() * 2200, pan = rnd() * 1.7 - 0.85, level = 0.008 + rnd() * 0.017;
    const chirps = 1 + Math.floor(rnd() * 3);
    for (let c = 0; c < chirps; c++) {
      const st = Math.round((t + c * (0.09 + rnd() * 0.05)) * SR), len = Math.round((0.045 + rnd() * 0.06) * SR);
      const [gl, gr] = panGains(pan); let ph = 0;
      for (let i = 0; i < len && st + i < N_SAMPLES; i++) {
        const u = i / len;
        ph += TAU * f * (1 + 0.28 * Math.sin(u * PI * (1.5 + c)) - 0.18 * u) / SR;
        const v = Math.sin(ph) * Math.sin(PI * u) ** 2 * level;
        out[0][st + i] += v * gl; out[1][st + i] += v * gr;
      }
    }
  }
  // wordless crowd murmur
  const noise = noiseBuf(rnd);
  for (let k = 0; k < 18; k++) {
    const f = 230 + rnd() * 720, env = smoothRandom(rnd, 2.5 + rnd() * 3), slow = smoothRandom(rnd, 0.4);
    filt(noise, biquad('bp', f, 5.5), tmp);
    const [gl, gr] = panGains(rnd() * 1.8 - 0.9);
    const shift = Math.floor(rnd() * 40000);
    for (let i = 0; i < N_SAMPLES; i++) {
      const t = i / SR;
      const swell = 1 + 1.1 * smooth(24, 27, t) * (1 - smooth(37, 40, t)) + 1.5 * smooth(0.45, 0.8, t) * (1 - smooth(1.2, 3, t));
      const e = env(i); const v = tmp[(i + shift) % N_SAMPLES] * e * e * e * slow(i) * 0.070 * swell;
      out[0][i] += v * gl; out[1][i] += v * gr;
    }
  }
  // moving air
  const air = filt(noise, biquad('lp', 380, 0.6), new Float32Array(N_SAMPLES));
  const gust = smoothRandom(rnd, 0.7);
  for (let i = 0; i < N_SAMPLES; i++) { const v = air[i] * (0.012 + 0.016 * gust(i)); out[0][i] += v; out[1][i] += v * 0.8; }
  // a cathedral of brass and walnut
  const wet = reverb(out, 4.2, 0.36, 0.045, 1.45);
  addTo(out, wet, 0.17);
  return out;
}

function mechanismStem(rnd) {
  const out = stereo();
  // governor: two paddles at twenty turns a second, slowing with the spring
  const noise = noiseBuf(rnd);
  filt(noise, biquad('bp', 760, 0.9));
  let ph = 0, spin = 0;
  for (let i = 0; i < N_SAMPLES; i++) {
    const t = i / SR;
    if ((i & 63) === 0) spin = speedAt(t);
    ph += TAU * 40 * spin / SR;
    const k = Math.pow(spin, 0.8);
    const v = noise[i] * (0.55 + 0.45 * Math.sin(ph)) * 0.030 * k + (Math.sin(ph) * 0.5 + Math.sin(2 * ph) * 0.3 + Math.sin(3 * ph) * 0.12) * 0.0085 * k;
    out[0][i] += v * 0.85; out[1][i] += v;
  }
  // gear teeth passing
  const gk = biquad('bp', 2900, 4), gk2 = biquad('bp', 1500, 3);
  let next = Math.ceil(S(0) / 0.2657);
  for (let i = 0; i < N_SAMPLES; i += 32) {
    const s = S(i / SR);
    if (s >= next * 0.2657) {
      burst(out, i, 0.007, 0.05 * (0.7 + rnd() * 0.5), next % 2 ? gk : gk2, 0.45, rnd, 3);
      next++;
    }
  }
  // the spring easing in its barrel
  for (const [t, n] of [[37.9, 3], [39.7, 2], [41.9, 3], [43.2, 2]]) {
    for (let k = 0; k < n; k++) {
      const st = Math.round((t + k * 0.085 * (1 + k * 0.3)) * SR);
      burst(out, st, 0.012, 0.14, biquad('bp', 2100, 5), -0.3, rnd, 3);
      ping(out, st, 3180, 0.006, 0.03, -0.3);
    }
  }
  // the stop lever catches the fan
  const s = Math.round(STOP_T * SR);
  burst(out, s - 600, 0.01, 0.22, biquad('bp', 3200, 4), 0.35, rnd, 3);
  burst(out, s, 0.05, 0.55, biquad('lp', 900, 1.2), 0.3, rnd, 3);
  ping(out, s, 183, 0.07, 0.08, 0.3, 0.001);
  ping(out, s, 1240, 0.022, 0.12, 0.3, 0.0008);
  ping(out, s, 2710, 0.012, 0.07, 0.3, 0.0008);
  burst(out, s + Math.round(0.07 * SR), 0.015, 0.1, biquad('bp', 1800, 3), 0.3, rnd, 3);
  return out;
}

function roomStem(notes, mech, rnd) {
  const out = stereo();
  addTo(out, notes, 0.92);
  addTo(out, mech, 0.32);
  for (let c = 0; c < 2; c++) { filt(out[c], biquad('hp', 190, 0.7)); filt(out[c], biquad('lp', 7800, 0.65)); filt(out[c], biquad('peak', 1150, 1.1, 3)); }
  const wet = reverb(out, 0.45, 0.55, 0.004, 0.36);
  addTo(out, wet, 0.14);
  // a quiet snow-muffled room
  const noise = noiseBuf(rnd);
  filt(noise, biquad('lp', 240, 0.6));
  for (let i = 0; i < N_SAMPLES; i++) { out[0][i] += noise[i] * 0.011; out[1][i] += noise[(i + 7919) % N_SAMPLES] * 0.011; }
  // the clock
  for (let k = 0; k < 45; k++) {
    const st = Math.round((k + 0.62) * SR), tock = k % 2;
    burst(out, st, 0.005, tock ? 0.10 : 0.13, biquad('bp', tock ? 2300 : 3300, 3), -0.62, rnd, 3);
    ping(out, st, tock ? 1420 : 1860, 0.0075, 0.016, -0.62, 0.0006);
  }
  return out;
}

// ------------------------------------------------------------- loudness, peaks
function lufs(L, R) {
  const k = ch => {
    const a = filt(ch, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585], new Float32Array(ch.length));
    return filt(a, [1, -2, 1, -1.99004745483398, 0.99007225036621]);
  };
  const a = k(L), b = k(R);
  const block = 0.4 * SR, hop = 0.1 * SR, z = [];
  for (let s = 0; s + block <= a.length; s += hop) {
    let sum = 0;
    for (let i = s; i < s + block; i++) sum += a[i] * a[i] + b[i] * b[i];
    z.push(sum / block);
  }
  const loud = p => -0.691 + 10 * Math.log10(p + 1e-20);
  let g = z.filter(p => loud(p) > -70);
  const rel = loud(g.reduce((x, y) => x + y, 0) / g.length) - 10;
  g = g.filter(p => loud(p) > rel);
  return loud(g.reduce((x, y) => x + y, 0) / g.length);
}
const TP_TAPS = (() => {
  const phases = [];
  for (let p = 1; p < 4; p++) {
    const h = [];
    for (let k = -7; k <= 8; k++) {
      const x = k - p / 4;
      const w = 0.5 + 0.5 * Math.cos(PI * x / 8.5);
      h.push(Math.sin(PI * x) / (PI * x) * w);
    }
    phases.push(h);
  }
  return phases;
})();
function truePeaks(L, R) {
  const n = L.length, pk = new Float32Array(n);
  for (const ch of [L, R]) {
    for (let i = 0; i < n; i++) {
      let m = Math.abs(ch[i]);
      if (m > pk[i]) pk[i] = m;
      if (i < 8 || i > n - 9) continue;
      for (const h of TP_TAPS) {
        let v = 0;
        for (let k = 0; k < 16; k++) v += ch[i + k - 7] * h[k];
        v = Math.abs(v);
        if (v > pk[i]) pk[i] = v;
        if (v > pk[i + 1]) pk[i + 1] = v;
      }
    }
  }
  return pk;
}
function limit(L, R, ceiling) {
  const n = L.length, pk = truePeaks(L, R);
  const look = 192;
  const req = new Float32Array(n);
  for (let i = 0; i < n; i++) req[i] = pk[i] > ceiling ? ceiling / pk[i] : 1;
  // sliding minimum over the look-ahead window
  const mn = new Float32Array(n), q = new Int32Array(n);
  let h = 0, t = 0;
  for (let i = 0, j = 0; i < n; i++) {
    while (j < Math.min(n, i + look + 1)) { while (t > h && req[q[t - 1]] >= req[j]) t--; q[t++] = j; j++; }
    while (q[h] < i) h++;
    mn[i] = req[q[h]];
  }
  // release, then a box smoother so the gain eases in ahead of each peak
  const rel = 1 - Math.exp(-1 / (0.09 * SR));
  let g = 1;
  for (let i = 0; i < n; i++) { g = Math.min(mn[i], g + (1 - g) * rel); mn[i] = g; }
  let acc = 0;
  const gain = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    acc += mn[i]; if (i >= look) acc -= mn[i - look];
    gain[i] = Math.min(acc / Math.min(look, i + 1), req[i]);
  }
  for (let i = 0; i < n; i++) { L[i] *= gain[i]; R[i] *= gain[i]; }
}

let AUDIO_CACHE = null;
async function synthesise(onStage) {
  if (AUDIO_CACHE) return AUDIO_CACHE;
  const step = async f => { if (onStage) onStage(f); await yieldUI(); };
  const rnd = mulberry32(424242);
  const notes = synthNotes(rnd); await step(0.2);
  const citizen = citizenStem(notes, rnd); await step(0.55);
  const mech = mechanismStem(rnd); await step(0.65);
  addTo(citizen, mech, 0.8);
  const room = roomStem(notes, mech, rnd); await step(0.75);

  // where is the listener? follow the film camera
  const rate = 100, P = new Float32Array(DURATION * rate + 2);
  const v = makeView();
  for (let i = 0; i < P.length; i++) P[i] = filmView(i / rate, v).persp;
  const mix = stereo();
  for (let i = 0; i < N_SAMPLES; i++) {
    const x = i / SR * rate, k = Math.floor(x), p = P[k] + (P[k + 1] - P[k]) * (x - k);
    const a = Math.cos(p * PI / 2), b = Math.sin(p * PI / 2) * 1.25;
    mix[0][i] = citizen[0][i] * a + room[0][i] * b;
    mix[1][i] = citizen[1][i] * a + room[1][i] * b;
  }
  for (let c = 0; c < 2; c++) filt(mix[c], biquad('hp', 28, 0.707));
  // master to -14 LUFS with a true-peak ceiling
  const fadeIn = 96, fadeOut = Math.round(0.28 * SR);
  const finish = gain => {
    const L = new Float32Array(N_SAMPLES), R = new Float32Array(N_SAMPLES);
    for (let i = 0; i < N_SAMPLES; i++) {
      let e = 1;
      if (i < fadeIn) e = i / fadeIn;
      if (i > N_SAMPLES - fadeOut) e = Math.pow((N_SAMPLES - 1 - i) / fadeOut, 1.6);
      L[i] = mix[0][i] * gain * e; R[i] = mix[1][i] * gain * e;
    }
    limit(L, R, Math.pow(10, -2.0 / 20));
    return [L, R];
  };
  let gain = Math.pow(10, (-14 - lufs(mix[0].slice(), mix[1].slice())) / 20);
  let out;
  for (let it = 0; it < 4; it++) {
    out = finish(gain);
    const got = lufs(out[0].slice(), out[1].slice());
    await step(0.8 + it * 0.05);
    if (Math.abs(got + 14) < 0.15) break;
    gain *= Math.pow(10, (-14 - got) / 20);
  }
  AUDIO_CACHE = { left: out[0], right: out[1], citizen, room, gain, persp: P };
  return AUDIO_CACHE;
}

function wavBuffer(L, R) {
  const n = L.length, buf = new ArrayBuffer(44 + n * 8), dv = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 8, true); str(8, 'WAVE'); str(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 3, true); dv.setUint16(22, 2, true);
  dv.setUint32(24, SR, true); dv.setUint32(28, SR * 8, true); dv.setUint16(32, 8, true); dv.setUint16(34, 32, true);
  str(36, 'data'); dv.setUint32(40, n * 8, true);
  const f = new Float32Array(buf, 44, n * 2);
  for (let i = 0; i < n; i++) { f[2 * i] = L[i]; f[2 * i + 1] = R[i]; }
  return buf;
}

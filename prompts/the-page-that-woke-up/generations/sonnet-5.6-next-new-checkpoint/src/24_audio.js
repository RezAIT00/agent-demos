/* the voice: every sample is computed here. F major, slow three in a bar, soft attacks, no noise bed.
   Code points of the page's own letters choose the notes; depth in the DOM chooses the register. */
const Voice = (() => {
  const SR = 48000, LEN = 60;
  const TAB = 8192, SINE = new Float32Array(TAB + 1);
  for (let i = 0; i <= TAB; i++) SINE[i] = Math.sin(i / TAB * Math.PI * 2);
  const sine = ph => { const x = ph * TAB, i = x | 0; return SINE[i] + (SINE[i + 1] - SINE[i]) * (x - i); };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  // F major pentatonic from F3 upward
  const LADDER = [53, 55, 57, 60, 62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86];
  const noteFor = (cp, depth, lo = 3, hi = 14) => LADDER[Math.max(lo, Math.min(hi, 11 - Math.round(depth * 0.9) + (cp % 5)))];

  let queue = null;
  const queued = fn => (...a) => { if (queue) queue.push([fn, a]); else fn(...a); };
  const piano = queued((...a) => pianoNow(...a)), celesta = queued((...a) => celestaNow(...a)), harp = queued((...a) => harpNow(...a)),
    strings = queued((...a) => stringsNow(...a)), flute = queued((...a) => fluteNow(...a)), clarinet = queued((...a) => clarinetNow(...a)),
    choir = queued((...a) => choirNow(...a)), bass = queued((...a) => bassNow(...a)), click = queued((...a) => clickNow(...a));

  const bus = (len = LEN) => ({ L: new Float32Array(Math.round(SR * len)), R: new Float32Array(Math.round(SR * len)), send: new Float32Array(Math.round(SR * len)) });
  const panGains = p => { const a = (p + 1) * Math.PI / 4; return [Math.cos(a), Math.sin(a)]; };

  // one decaying partial
  function partial(out, start, f, amp, attack, decay, gl, gr, wet, phase = 0) {
    if (f > 9000 || amp < 2e-5) return;
    const i0 = Math.max(0, Math.round(start * SR)), n = Math.min(out.L.length - i0, Math.ceil(Math.min(7, attack + decay * 6.9) * SR));
    const dp = f / SR, k = Math.exp(-1 / (decay * SR)), na = Math.max(1, Math.round(attack * SR));
    let ph = phase % 1, env = 1;
    for (let j = 0; j < n; j++) {
      const a = j < na ? 0.5 - 0.5 * Math.cos(Math.PI * j / na) : 1;
      const tail = j > n - 480 ? (n - j) / 480 : 1;
      const s = sine(ph) * amp * env * a * tail;
      const i = i0 + j;
      out.L[i] += s * gl; out.R[i] += s * gr; out.send[i] += s * wet;
      ph += dp; if (ph >= 1) ph -= 1;
      env *= k;
    }
  }

  // felt piano: one string a note, soft hammer, upper partials die first
  function pianoNow(out, t, midi, vel, pan = 0, wet = 0.35) {
    const f = hz(midi), [gl, gr] = panGains(pan);
    for (let n = 1; n <= 10; n++) {
      const fn = f * n * Math.sqrt(1 + 0.00035 * n * n);
      const amp = vel * Math.pow(n, -1.55) * Math.exp(-fn / 7500);
      partial(out, t, fn, amp, 0.007 + 0.001 * (10 - n) * 0.3, 1.25 * Math.pow(262 / f, 0.35) / (1 + 0.55 * (n - 1)), gl, gr, amp > 0 ? wet : 0, 0);
    }
  }
  // celesta: a small metal bar over a wooden resonator
  function celestaNow(out, t, midi, vel, pan = 0, wet = 0.5) {
    const f = hz(midi), [gl, gr] = panGains(pan);
    partial(out, t, f, vel, 0.004, 0.62 * Math.pow(523 / f, 0.3), gl, gr, wet);
    partial(out, t, f * 2, vel * 0.11, 0.003, 0.19, gl, gr, wet);
    partial(out, t, f * 3, vel * 0.09, 0.003, 0.11, gl, gr, wet);
    partial(out, t, f * 5.4, vel * 0.022, 0.002, 0.045, gl, gr, wet);
  }
  // harp: a string plucked a fifth of the way along
  function harpNow(out, t, midi, vel, pan = 0, wet = 0.4) {
    const f = hz(midi), [gl, gr] = panGains(pan);
    for (let n = 1; n <= 8; n++) {
      const amp = vel * Math.abs(Math.sin(n * Math.PI * 0.21)) * Math.pow(n, -1.5) * 1.2 * Math.exp(-f * n / 9000);
      partial(out, t, f * n, amp, 0.005, 0.85 * Math.pow(262 / f, 0.4) / (1 + 0.7 * (n - 1)), gl, gr, wet);
    }
  }

  // anything held: harmonics under a slow envelope, with a gentle vibrato
  function sustain(out, t, dur, midi, vel, harmonics, o) {
    const f = hz(midi), [gl, gr] = panGains(o.pan || 0);
    const attack = o.attack, release = o.release, wet = o.wet === undefined ? 0.45 : o.wet;
    const i0 = Math.max(0, Math.round(t * SR)), n = Math.min(out.L.length - i0, Math.ceil((dur + release) * SR));
    const na = Math.round(attack * SR), nd = Math.round(dur * SR), nr = Math.round(release * SR);
    const vr = (o.vibRate || 5.1) / SR, vd = o.vibDepth === undefined ? 0.0028 : o.vibDepth;
    const H = harmonics.length, ph = new Float64Array(H);
    for (let h = 0; h < H; h++) ph[h] = ((o.phase || 0) + h * h * 0.137) % 1;
    let vp = (o.phase || 0) % 1;
    const top = Math.min(H, Math.floor(7600 / f));
    for (let j = 0; j < n; j++) {
      let e = j < na ? 0.5 - 0.5 * Math.cos(Math.PI * j / na) : 1;
      if (j > nd) e *= 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (j - nd) / nr));
      if (o.swell) e *= 1 - o.swell + o.swell * (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, j / Math.max(1, nd))));
      const vib = 1 + vd * sine(vp) * Math.min(1, j / (SR * 0.45));
      vp += vr; if (vp >= 1) vp -= 1;
      let s = 0;
      for (let h = 0; h < top; h++) {
        s += harmonics[h] * sine(ph[h]);
        ph[h] += f * (h + 1) * vib / SR; if (ph[h] >= 1) ph[h] -= 1;
      }
      s *= vel * e;
      const i = i0 + j;
      out.L[i] += s * gl; out.R[i] += s * gr; out.send[i] += s * wet;
    }
  }
  // bowed section: a rounded sawtooth, rolled off well below the harsh band
  const STR = Array.from({ length: 24 }, (_, i) => Math.pow(i + 1, -1.25));
  function stringsNow(out, t, dur, midi, vel, pan, o = {}) {
    const f = hz(midi), hs = STR.map((a, i) => a * Math.exp(-Math.pow(f * (i + 1) / 1850, 8)));
    sustain(out, t, dur, midi, vel, hs, { attack: o.attack || 0.9, release: o.release || 1.3, pan, vibRate: 5.0, vibDepth: 0.0017, phase: (midi * 0.173) % 1, wet: 0.5, swell: o.swell || 0 });
  }
  function fluteNow(out, t, dur, midi, vel, pan = 0.22) {
    sustain(out, t, dur * 0.94, midi, vel, [1, 0.2, 0.07].slice(0, Math.max(1, Math.floor(1950 / hz(midi)))), { attack: 0.11, release: 0.28, pan, vibRate: 5.2, vibDepth: 0.0042, wet: 0.55 });
  }
  function clarinetNow(out, t, dur, midi, vel, pan = -0.3) {
    sustain(out, t, dur * 0.95, midi, vel, [1, 0.02, 0.34, 0.015, 0.12].slice(0, Math.floor(1950 / hz(midi))), { attack: 0.09, release: 0.3, pan, vibRate: 4.6, vibDepth: 0.0012, wet: 0.5 });
  }
  // voices singing "ooh-ah": harmonics shaped by two low vowel formants only
  function choirNow(out, t, dur, midi, vel, o = {}) {
    const f = hz(midi);
    const form = x => Math.exp(-Math.pow((x - 520) / 260, 2)) + 0.45 * Math.exp(-Math.pow((x - 960) / 300, 2)) + 0.14;
    const hs = Array.from({ length: 16 }, (_, i) => form(f * (i + 1)) * Math.pow(i + 1, -1.1) * Math.exp(-Math.pow(f * (i + 1) / 1850, 8)));
    for (const [pan, phase, rate] of [[-0.55, 0.1, 4.7], [0.55, 0.6, 5.3]])
      sustain(out, t, dur, midi, vel * 0.62, hs, { attack: o.attack || 1.1, release: o.release || 1.6, pan, phase: phase + midi * 0.07, vibRate: rate, vibDepth: 0.0036, wet: 0.7, swell: o.swell || 0 });
  }
  function bassNow(out, t, dur, midi, vel) {
    sustain(out, t, dur, midi, vel, [1, 0.35, 0.1], { attack: 0.35, release: 0.7, pan: 0, vibDepth: 0, wet: 0.12 });
  }

  // the click of the Accept button: a small soft wooden tap
  function clickNow(out, t, vel) {
    const i0 = Math.round(t * SR), rnd = U.rng(11);
    let a = 0, b = 0;
    for (let j = 0; j < 2400; j++) {
      const env = Math.min(1, j / 72) * Math.exp(-j / 260);
      const w = rnd() * 2 - 1;
      a += 0.24 * (w - a); b += 0.24 * (a - b);
      const s = (b * 0.9 + sine((j * 230 / SR) % 1) * Math.exp(-j / 520) * 0.5) * env * vel;
      out.L[i0 + j] += s; out.R[i0 + j] += s; out.send[i0 + j] += s * 0.12;
    }
  }

  /* ---------- the room: a feedback delay network ---------- */
  function reverb(out, rt = 2.5, level = 0.5) {
    const lens = [1447, 1601, 1861, 2053, 2251, 2399, 2617, 2801];
    const lines = lens.map(l => new Float32Array(l)), idx = new Int32Array(8), lp = new Float64Array(8), o = new Float64Array(8);
    const g = lens.map(l => Math.pow(10, -3 * l / (rt * SR)));
    const pre = new Float32Array(1200); let pi = 0;
    const N = out.L.length;
    for (let n = 0; n < N; n++) {
      const x = pre[pi]; pre[pi] = out.send[n]; pi = (pi + 1) % pre.length;
      let sum = 0;
      for (let k = 0; k < 8; k++) { o[k] = lines[k][idx[k]]; lp[k] += 0.68 * (o[k] - lp[k]); sum += lp[k]; }
      sum *= 0.25;
      for (let k = 0; k < 8; k++) {
        lines[k][idx[k]] = x * (k & 1 ? -0.5 : 0.5) + (lp[k] - sum) * g[k];
        idx[k] = (idx[k] + 1) % lens[k];
      }
      out.L[n] += (o[0] - o[2] + o[4] - o[6] + 0.35 * (o[1] + o[5])) * level;
      out.R[n] += (o[1] - o[3] + o[5] - o[7] + 0.35 * (o[0] + o[4])) * level;
    }
  }

  /* ---------- mastering ---------- */
  function biquad(x, b0, b1, b2, a1, a2) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y;
    }
    return x;
  }
  function rbj(type, f, q, dB) {
    const w = 2 * Math.PI * f / SR, c = Math.cos(w), s = Math.sin(w), A = Math.pow(10, dB / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'hp') { const al = s / (2 * q); b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else {
      const al = s / 2 * Math.SQRT2, r = 2 * Math.sqrt(A) * al, k = type === 'low' ? 1 : -1;
      b0 = A * ((A + 1) - k * (A - 1) * c + r); b1 = k * 2 * A * ((A - 1) - k * (A + 1) * c); b2 = A * ((A + 1) - k * (A - 1) * c - r);
      a0 = (A + 1) + k * (A - 1) * c + r; a1 = -k * 2 * ((A - 1) + k * (A + 1) * c); a2 = (A + 1) + k * (A - 1) * c - r;
    }
    return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  }
  // ITU-R BS.1770 integrated loudness
  function loudness(L, R) {
    const k = x => { const y = Float64Array.from(x); biquad(y, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585); return biquad(y, 1, -2, 1, -1.99004745483398, 0.99007225036621); };
    const a = k(L), b = k(R), block = 0.4 * SR, hop = 0.1 * SR, powers = [];
    for (let i = 0; i + block <= a.length; i += hop) {
      let p = 0;
      for (let j = i; j < i + block; j++) p += a[j] * a[j] + b[j] * b[j];
      powers.push(p / block);
    }
    const db = p => -0.691 + 10 * Math.log10(p + 1e-20);
    const mean = list => list.reduce((s, p) => s + p, 0) / Math.max(1, list.length);
    const g1 = powers.filter(p => db(p) > -70);
    const rel = db(mean(g1)) - 10;
    return db(mean(g1.filter(p => db(p) > rel)));
  }
  // peaks between the samples, by four times oversampling
  const PHASES = [1, 2, 3].map(p => {
    const taps = [];
    for (let k = -11; k <= 12; k++) { const x = k - p / 4; taps.push(Math.sin(Math.PI * x) / (Math.PI * x) * (0.5 + 0.5 * Math.cos(Math.PI * x / 12.5))); }
    return taps;
  });
  function truePeaks(L, R) {
    const n = L.length, tp = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let m = Math.max(Math.abs(L[i]), Math.abs(R[i]));
      if (m > 0.2 && i > 12 && i < n - 13) {
        for (const taps of PHASES) {
          let a = 0, b = 0;
          for (let k = 0; k < 24; k++) { a += L[i + k - 11] * taps[k]; b += R[i + k - 11] * taps[k]; }
          m = Math.max(m, Math.abs(a), Math.abs(b));
        }
      }
      tp[i] = m;
    }
    return tp;
  }
  function limit(L, R, ceiling) {
    const n = L.length, tp = truePeaks(L, R), g = new Float32Array(n).fill(1);
    const look = Math.round(0.006 * SR);
    // the lowest gain needed within the lookahead, by a sliding minimum
    const need = new Float32Array(n);
    for (let i = 0; i < n; i++) need[i] = tp[i] > ceiling ? ceiling / tp[i] : 1;
    const q = new Int32Array(n); let h = 0, t = 0, add = 0;
    for (let i = 0; i < n; i++) {
      while (add < n && add <= i + look) { while (t > h && need[q[t - 1]] >= need[add]) t--; q[t++] = add++; }
      while (q[h] < i - look) h++;
      g[i] = need[q[h]];
    }
    const att = Math.exp(-1 / (0.0015 * SR)), rel = Math.exp(-1 / (0.12 * SR));
    let cur = 1;
    for (let i = 0; i < n; i++) { cur = g[i] < cur ? g[i] + (cur - g[i]) * att : g[i] + (cur - g[i]) * rel; g[i] = Math.min(cur, need[i]); }
    for (let i = 0; i < n; i++) { L[i] *= g[i]; R[i] *= g[i]; }
    let peak = 0;
    for (const v of truePeaks(L, R)) peak = Math.max(peak, v);
    return peak;
  }

  /* ---------- the score ---------- */
  const CH = {
    F: [53, 60, 65, 69], Fadd9: [53, 60, 67, 69], Dm7: [50, 57, 60, 65], Bb: [46, 58, 62, 65, 69], C: [48, 55, 60, 64, 67], Csus: [48, 55, 60, 65, 67], Am7: [45, 57, 60, 64, 67], Gm7: [43, 55, 58, 62, 65],
  };
  // [start, length, chord, strings level]
  const BARS = [
    [6, 4, 'F', 0.007], [10, 2, 'Dm7', 0.009], [12, 2, 'Fadd9', 0.012], [14, 2, 'Dm7', 0.014], [16, 2, 'Bb', 0.017], [18, 2, 'Csus', 0.019],
    [20, 2, 'F', 0.024], [22, 2, 'Am7', 0.026], [24, 2, 'Dm7', 0.028], [26, 2, 'Bb', 0.030], [28, 2, 'F', 0.032], [30, 2, 'C', 0.034],
    [32, 2, 'F', 0.042], [34, 2, 'C', 0.042], [36, 2, 'Dm7', 0.044], [38, 2, 'Bb', 0.046], [40, 2, 'F', 0.048], [42, 2, 'Gm7', 0.050], [44, 2, 'Csus', 0.054],
    [46, 3, 'Fadd9', 0.072], [49, 2, 'Bb', 0.068], [51, 1.4, 'Dm7', 0.064], [52.4, 1.6, 'Gm7', 0.056], [54, 2.2, 'F', 0.026],
  ];
  const chordAt = t => { let c = 'F'; for (const [s, , name] of BARS) if (t >= s) c = name; return CH[c]; };

  const pick = (list, from, to, step, perStep, key) => {
    // gather page events into soft grid steps, keeping only a few from each
    const out = [];
    for (let t = from; t < to; t += step) {
      const here = list.filter(e => e[key] >= t && e[key] < t + step);
      for (let i = 0; i < Math.min(perStep, here.length); i++) out.push({ t: t + i * step / perStep, e: here[Math.floor((i + 0.5) / perStep * here.length)], n: here.length });
    }
    return out;
  };

  // data: {click, T, K, letters: [{cp, depth, release, settle, land, x}], notice: [{t, cp, depth}], maxDepth}
  async function render(data, rest = null) {
    queue = [];
    const out = bus();
    const rnd = U.rng(2024);
    const K = data.K, T = data.T;
    const pan = x => Math.max(-0.7, Math.min(0.7, x / 1100));

    // 0-4: stillness; the click, then one felt piano note
    click(out, data.click, 0.085);
    piano(out, data.click + 0.32, 65, 0.056, -0.05, 0.55);
    piano(out, data.click + 0.33, 53, 0.022, 0.05, 0.55);

    // 4-12: it notices; single bells from the letters under the visitor
    for (const n of data.notice) celesta(out, n.t, noteFor(n.cp, n.depth, 5, 12), 0.026 + 0.014 * Math.min(1, (n.t - 4) / 7), (rnd() - 0.5) * 0.7);
    piano(out, 6.0, 57, 0.040, -0.2); piano(out, 8.0, 60, 0.036, 0.2); piano(out, 10.0, 62, 0.046, -0.1);

    // strings under everything from the sixth second, widening as it wakes
    for (const [s, len, name, lv] of BARS) {
      const notes = CH[name];
      const wide = s >= 32 && s < 54;
      notes.forEach((m, i) => {
        const p = (i / (notes.length - 1) - 0.5) * 1.1;
        const v = lv * (i === 0 ? 0.8 : 1) * (4 / notes.length);
        strings(out, s - 0.15, len, m, v * 0.62, p, { attack: s === 46 ? 0.12 : s < 12 ? 1.8 : 0.8, release: s >= 54 ? 1.8 : 1.1 });
        if (wide && i > 0) strings(out, s - 0.1, len, m + 12, v * (s >= 46 ? 0.2 : 0.13), -p, { attack: s === 46 ? 0.2 : 1.0, release: 1.1 });
      });
    }

    // 12-20: looking inward. The roots grow level by level: one pluck a level, deeper is lower
    for (let d = 0; d <= data.maxDepth; d++) {
      const t = K.tIn + 2.1 + d * 0.333;
      harp(out, t, LADDER[Math.max(0, 11 - d)], 0.075, (d / data.maxDepth - 0.5) * 0.8);
      harp(out, t + 3.0, LADDER[Math.max(0, 10 - d)], 0.045, -(d / data.maxDepth - 0.5) * 0.8);
    }
    piano(out, 12.0, 53, 0.075, -0.1); piano(out, 12.02, 69, 0.05, 0.15); piano(out, 16.0, 58, 0.055, 0.1);

    // the source flows as a soft arpeggio, from the underside until the flower closes
    const shape = [0, 1, 2, 3, 2, 1];
    for (let i = 0, t = 16; t < 54; i++, t = 16 + i / 3) {
      const ch = chordAt(t + 0.01), m = ch[Math.min(ch.length - 1, 1 + shape[i % 6]) % ch.length] + 12;
      const rise = t < 20 ? 0.45 + 0.4 * (t - 16) / 4 : t < 46 ? 1 : t < 52 ? 1.12 : 0.65;
      harp(out, t, m, 0.032 * rise * (i % 6 === 0 ? 1.25 : 1), Math.sin(i * 0.4) * 0.55, 0.35);
    }

    // 20-32: the letters lift away, each speaking its code point
    for (const p of pick(data.letters, K.release0, K.release1 + 0.6, 1 / 6, 1, 'release'))
      celesta(out, p.t, noteFor(p.e.cp, p.e.depth), Math.min(0.05, 0.016 + 0.0035 * Math.sqrt(p.n)), pan(p.e.x));
    for (const p of pick(data.letters, K.release1 + 0.6, 32, 2 / 3, 1, 'settle'))
      celesta(out, p.t, noteFor(p.e.cp, p.e.depth), 0.022, pan(p.e.x));
    [[20, 53], [24, 62], [28, 65]].forEach(([t, m]) => piano(out, t, m, 0.07, 0));

    // a flute over the city, a clarinet beneath it
    const fl = [[24, 1.33, 81], [25.33, 0.67, 79], [26, 2, 77], [28, 1.33, 72], [29.33, 0.67, 74], [30, 2, 79],
      [32, 2, 81], [34, 1.33, 84], [35.33, 0.67, 81], [36, 2, 77], [38, 1.33, 74], [39.33, 0.67, 77], [40, 2, 81], [42, 1.33, 79], [43.33, 0.67, 81], [44, 2, 79],
      [46, 3, 84], [49, 1, 81], [50, 1, 77], [51, 1.4, 81], [52.4, 1.6, 74]];
    for (const [t, d, m] of fl) flute(out, t, d, m, t < 32 ? 0.026 : t < 46 ? 0.036 : 0.044);
    const cl = [[32, 2, 65], [34, 2, 67], [36, 2, 69], [38, 2, 65], [40, 2, 72], [42, 2, 70], [44, 2, 67], [46, 3, 69], [49, 2, 70], [51, 1.4, 65], [52.4, 1.6, 62]];
    for (const [t, d, m] of cl) clarinet(out, t, d, m, t < 46 ? 0.030 : 0.038);

    // 32-46: leaves find the tree
    for (const p of pick(data.letters, 32, 35, 1 / 3, 1, 'settle')) celesta(out, p.t, noteFor(p.e.cp, p.e.depth, 7, 13), 0.02, pan(p.e.x));
    for (let t = 35; t < 44; t += 2 / 3) { const e = data.letters[Math.floor(rnd() * data.letters.length)]; celesta(out, t + 1 / 3, noteFor(e.cp, e.depth, 7, 12), 0.018, pan(e.x)); }
    [[32, 53], [36, 50], [40, 53], [44, 48]].forEach(([t, m]) => { piano(out, t, m, 0.085, -0.1); piano(out, t + 0.012, m + 12, 0.05, 0.1); });

    // voices from the thirty-eighth second
    [[38, 4, [65, 69], 0.011], [42, 2, [65, 70], 0.014], [44, 2, [67, 72], 0.018], [46, 3, [65, 69, 72, 77], 0.027], [49, 2, [65, 70, 74], 0.025], [51, 3, [65, 69, 74], 0.020], [54, 1.4, [65, 69], 0.008]]
      .forEach(([t, d, ms, v]) => ms.forEach(m => choir(out, t - 0.2, d, m, v, { attack: t === 46 ? 0.25 : 1.0 })));
    // a gentle floor under the world
    for (const [s, len, name] of BARS) if (s >= 32 && s < 54) bass(out, s, len - 0.1, CH[name][0] - (CH[name][0] > 50 ? 12 : 0), s >= 46 ? 0.050 : 0.030);

    // the harp sweeps up into the bloom
    for (let i = 0; i < 13; i++) harp(out, 44.9 + i * 0.083, LADDER[2 + i], 0.028 + 0.003 * i, i / 12 - 0.5, 0.6);
    // the bloom: a rolled chord, then bells turning like the flower
    [41, 53, 60, 65, 69, 72, 79].forEach((m, i) => piano(out, 46.0 + i * 0.028, m, i === 0 ? 0.10 : 0.085, (i / 6 - 0.5) * 0.7, 0.5));
    const turn = [8, 9, 10, 12, 13, 12, 10, 9];
    for (let i = 0, t = 46.33; t < 53.8; i++, t = 46.33 + i / 3) celesta(out, t, LADDER[turn[i % 8]], 0.022 * (1 - 0.3 * Math.max(0, (t - 51) / 3)), Math.sin(i * Math.PI / 4) * 0.6);
    [[49, 58], [51, 62], [52.4, 55]].forEach(([t, m]) => piano(out, t, m, 0.07, 0));

    // 54-60: home. The letters settle in a falling scatter of bells, then one note, then quiet
    const landing = pick(data.letters, K.home0 + 1.9, K.home1 + 0.1, 0.25, 1, 'land');
    landing.forEach((p, i) => celesta(out, p.t, LADDER[Math.max(5, 12 - i)], 0.024 * (1 - i / (landing.length + 3)), pan(p.e.x)));
    [74, 72, 69, 67, 65].forEach((m, i) => harp(out, 54.2 + i * 0.5, m, 0.04, 0.4 - i * 0.2));
    piano(out, 57.62, 65, 0.050, 0, 0.5);
    piano(out, 57.63, 53, 0.018, 0, 0.5);

    const jobs = queue;
    queue = null;
    for (let i = 0; i < jobs.length; i++) {
      jobs[i][0](...jobs[i][1]);
      if (rest && i % 24 === 23) await rest();
    }
    if (rest) await rest();
    reverb(out, 2.4, 0.34);
    if (rest) await rest();

    const L = out.L, R = out.R;
    for (const ch of [L, R]) {
      biquad(ch, ...rbj('hp', 42, 0.707, 0));
      biquad(ch, ...rbj('low', 150, 0.7, -1.5));
      biquad(ch, ...rbj('high', 2600, 0.7, 7.0));
      biquad(ch, ...rbj('high', 9000, 0.7, 2.0));
    }
    // the loop's two ends are quiet
    const fin = Math.round(0.05 * SR), fout = Math.round(1.1 * SR);
    for (let i = 0; i < fin; i++) { L[i] *= i / fin; R[i] *= i / fin; }
    for (let i = 0; i < fout; i++) { const k = L.length - 1 - i, g = Math.pow(i / fout, 1.6); L[k] *= g; R[k] *= g; }

    const target = -14.0, ceiling = Math.pow(10, -1.4 / 20);
    let lufs = loudness(L, R), peak = 0;
    for (let it = 0; it < 3; it++) {
      const g = Math.pow(10, (target - lufs) / 20);
      for (let i = 0; i < L.length; i++) { L[i] *= g; R[i] *= g; }
      peak = limit(L, R, ceiling);
      lufs = loudness(L, R);
      if (Math.abs(lufs - target) < 0.15) break;
    }
    return { sampleRate: SR, left: L, right: R, lufs, truePeak: 20 * Math.log10(peak) };
  }

  function wav(a) {
    const n = a.left.length, buf = new ArrayBuffer(44 + n * 8), v = new DataView(buf);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 8, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 3, true); v.setUint16(22, 2, true); v.setUint32(24, a.sampleRate, true);
    v.setUint32(28, a.sampleRate * 8, true); v.setUint16(32, 8, true); v.setUint16(34, 32, true); str(36, 'data'); v.setUint32(40, n * 8, true);
    const f = new Float32Array(buf, 44);
    for (let i = 0; i < n; i++) { f[i * 2] = a.left[i]; f[i * 2 + 1] = a.right[i]; }
    return buf;
  }

  // the page's own facts that the score is written from
  function facts(core, film, world) {
    const { model } = core, story = film.story, K = world.dir.K;
    const depthOf = g => model.nodes[g.node] ? model.nodes[g.node].depth : 4;
    const notice = [];
    for (const t of [4.67, 5.33, 6.67, 7.33, 8.67, 9.33, 10.0, 10.67, 11.33]) {
      const c = story.cursorAt(t), scroll = story.sample(t)[2];
      let best = model.glyphs[0], bd = 1e18;
      for (const g of model.glyphs) {
        const y = g.y - (g.layer === 0 ? scroll : 0);
        const d = (g.x - c.x) ** 2 + (y - c.y) ** 2;
        if (d < bd) { bd = d; best = g; }
      }
      notice.push({ t, cp: best.cp, depth: depthOf(best) });
    }
    const letters = world.letters.recs.map(r => ({ cp: r.g.cp, depth: depthOf(r.g), release: r.release, settle: r.settle, land: K.home0 + r.hd * 0.55 + 1.95, x: r.lx }));
    return { click: 3.0, T: story.T, K, maxDepth: model.maxDepth, notice, letters };
  }

  return { render, wav, facts, piano, celesta, harp, strings, choir, click, reverb, bus, noteFor, LADDER, CH, SR };
})();

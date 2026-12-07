// ============================================================================
// The record: cutting lathe (RIAA pre-emphasis, 45/45, variable pitch) and
// playback (elliptical-stylus tracing, velocity pickup, RIAA de-emphasis).
//
// Convention (RIAA Bulletin E3): left channel on the inner wall, right channel
// on the outer wall, equal in-phase signals -> purely lateral motion.
//   dL(g), dR(g) : wall displacement normal to each 45 degree wall, um.
//   inner rim (toward the label) = -D0 + sqrt2 * dL     (radial offset, um)
//   outer rim (toward the edge)  = +D0 + sqrt2 * dR
//   lateral groove motion        = (dL + dR) / sqrt2    (+ = outward)
//   vertical groove motion       = (dL - dR) / sqrt2    (+ = up)
// g is "groove time": seconds of music; g = 0 is the Edge of the Song.
// ============================================================================
const Rec = (() => {
  const FSG = K.FSG, UP = FSG / K.FS;
  const T1 = 3180e-6, T2 = 318e-6, T3 = 75e-6, T4 = 3.18e-6;   // RIAA + cutter HF pole

  const fo = (Tn, Td, fs) => {
    const k = 2 * fs, a0 = 1 + k * Td;
    return { b0: (1 + k * Tn) / a0, b1: (1 - k * Tn) / a0, a1: (1 - k * Td) / a0 };
  };
  const mag = (c, f, fs) => {
    const w = (2 * Math.PI * f) / fs, cw = Math.cos(w), sw = Math.sin(w);
    return Math.hypot(c.b0 + c.b1 * cw, c.b1 * sw) / Math.hypot(1 + c.a1 * cw, c.a1 * sw);
  };
  const sections = (fs) => {
    const s = [fo(T1, T2, fs), fo(T3, T4, fs)];
    const norm = 1 / (mag(s[0], 1000, fs) * mag(s[1], 1000, fs));
    return { s, norm };
  };
  // Recording characteristic (unity at 1 kHz), in place.
  const emphasize = (x, fs) => {
    const { s, norm } = sections(fs);
    for (const c of s) {
      let x1 = 0, y1 = 0;
      for (let i = 0; i < x.length; i++) {
        const v = x[i], y = c.b0 * v + c.b1 * x1 - c.a1 * y1;
        x1 = v; y1 = y; x[i] = y;
      }
    }
    for (let i = 0; i < x.length; i++) x[i] *= norm;
    return x;
  };
  // Playback characteristic: the exact inverse.
  const deemphasize = (x, fs) => {
    const { s, norm } = sections(fs);
    for (const c of s) {
      let x1 = 0, y1 = 0;
      for (let i = 0; i < x.length; i++) {
        const v = x[i], y = (v + c.a1 * x1 - c.b1 * y1) / c.b0;
        x1 = v; y1 = y; x[i] = y;
      }
    }
    for (let i = 0; i < x.length; i++) x[i] /= norm;
    return x;
  };

  const kaiserSinc = (taps, cutoff, beta) => {
    const I0 = (x) => { let s = 1, t = 1; for (let k = 1; k < 30; k++) { t *= (x / (2 * k)) ** 2; s += t; } return s; };
    return (t) => {
      const a = Math.abs(t) / (taps / 2);
      if (a >= 1) return 0;
      const w = I0(beta * Math.sqrt(1 - a * a)) / I0(beta);
      const z = Math.PI * cutoff * t;
      return cutoff * (Math.abs(z) < 1e-9 ? 1 : Math.sin(z) / z) * w;
    };
  };
  const upsample = (x, nOut) => {
    const H = 14, ks = kaiserSinc(2 * H, 0.94, 8.0);
    const phases = [];
    for (let p = 0; p < UP; p++) {
      const h = new Float64Array(2 * H);
      let sum = 0;
      for (let k = 0; k < 2 * H; k++) { h[k] = ks(p / UP - (k - H + 1)); sum += h[k]; }
      for (let k = 0; k < 2 * H; k++) h[k] /= sum;
      phases.push(h);
    }
    const out = new Float32Array(nOut);
    const n = x.length;
    for (let i = 0; i < nOut; i++) {
      const m = (i / UP) | 0, h = phases[i % UP];
      let s = 0;
      for (let k = 0; k < 2 * H; k++) {
        const j = m + k - H + 1;
        if (j >= 0 && j < n) s += h[k] * x[j];
      }
      out[i] = s;
    }
    return out;
  };

  // ---------------------------------------------------------------- dust grains
  // Grains lying on the walls of the needle's groove. g = where the tip meets
  // them. size = visual diameter (um). h = deflection the tip actually feels
  // before the grain breaks or is brushed aside (um). len = along-groove extent.
  const GRAINS = (() => {
    const list = [];
    const rnd = U.rng(77);
    const add = (g, wall, size, h, len, tag) => list.push({ g, wall, size, h, len, tag });
    [[0.62, 21], [1.50, 14], [2.38, 25]].forEach(([t, s], i) => add(TM.g(t), i & 1, s, 0.34, 70, 'passing'));
    [[29.1, 12], [30.4, 19], [31.6, 11], [32.7, 22], [36.9, 16], [38.0, 14], [39.1, 10]]
      .forEach(([t, s], i) => add(TM.g(t), (i + 1) & 1, s, 0.3, 62, 'needle'));
    [[44.7, 9], [46.5, 8], [47.7, 10], [48.55, 7], [49.3, 9]]
      .forEach(([t, s], i) => add(TM.g(t), i & 1, s, 0.14 + 0.02 * i, 95, 'ramp'));
    [[1.66, 0.17], [3.08, 0.12], [4.51, 0.2], [5.27, 0.09], [6.58, 0.15], [7.93, 0.11], [8.66, 0.17], [9.52, 0.1]]
      .forEach(([g, h], i) => add(g, i % 3, 6 + 6 * rnd(), h, 150, 'song'));
    for (let g = 11.4; g < 150; g += 0.7 + 2.1 * rnd()) add(g, (rnd() * 3) | 0, 4 + 8 * rnd(), 0.05 + 0.12 * rnd(), 150, 'song');
    return list;
  })();

  // Surface roughness: nanometre-scale texture of the pressed walls. Specified
  // as the signal it produces, then cut like anything else. -61 dB re 5 cm/s.
  const roughness = (n, seed) => {
    const x = new Float32Array(n);
    const r = U.rng(seed);
    const a1 = Math.exp((-2 * Math.PI * 3200) / FSG), a2 = Math.exp((-2 * Math.PI * 160) / FSG), a3 = Math.exp((-2 * Math.PI * 45) / FSG);
    let y1 = 0, y1b = 0, y2 = 0, hp = 0;
    for (let i = 0; i < n; i++) {
      const w = r() * 2 - 1;
      y1 = w + (y1 - w) * a1; y1b = y1 + (y1b - y1) * a1;
      y2 = w + (y2 - w) * a2;
      const v = y1b + 2.2 * y2;
      hp = v + (hp - v) * a3;
      x[i] = (v - hp) * 0.0016;
    }
    return x;
  };

  const grooveSpeed = (g, spiral) => K.OMEGA * (spiral ? spiral.rOfG(g) : K.R_EDGE);   // um/s

  // Cut the walls for groove time [g0, g1). mixL/mixR start at g = 0.
  function cut(mixL, mixR, g0, g1) {
    const n = Math.round((g1 - g0) * FSG);
    const i0 = Math.round(-g0 * FSG);
    const out = [];
    for (let ch = 0; ch < 2; ch++) {
      const v = roughness(n, ch ? 5150 : 2112);
      const up = upsample(ch ? mixR : mixL, n - i0);
      for (let i = 0; i < up.length; i++) v[i + i0] += up[i];
      emphasize(v, FSG);
      const d = new Float32Array(n);
      const leak = Math.exp((-2 * Math.PI * 0.6) / FSG);   // drift guard only
      let acc = 0;
      for (let i = 0; i < n; i++) { acc = acc * leak + (v[i] * K.VREF) / FSG; d[i] = acc; }
      out.push(d);
    }
    // dust: a grain protruding from a wall pushes the stylus away from that wall
    const speed = K.OMEGA * K.R_EDGE;
    for (const gr of GRAINS) {
      const c = (gr.g - g0) * FSG + (gr.len / 2 / speed) * FSG;
      const half = (gr.len / 2 / speed) * FSG;
      for (let i = Math.max(0, Math.ceil(c - half)); i < Math.min(n, c + half); i++) {
        const b = gr.h * 0.5 * (1 + Math.cos((Math.PI * (i - c)) / half));
        if (gr.wall === 0 || gr.wall === 2) out[0][i] += b;
        if (gr.wall === 1 || gr.wall === 2) out[1][i] -= b;
      }
    }
    return { dL: out[0], dR: out[1] };
  }

  // Path of the stylus: each wall is traced independently (the walls are
  // orthogonal) with the side radius of the elliptical tip. side = +1 for the
  // left wall (dilation), -1 for the right wall (erosion).
  function trace(d, side, g0, spiral) {
    const n = d.length, y = new Float32Array(n);
    const r = K.ST_r, BL = 65536;
    for (let b = 0; b < n; b += BL) {
      const ds = grooveSpeed(g0 + (b + BL / 2) / FSG, spiral) / FSG;
      const W = Math.floor(r / ds);
      const prof = new Float64Array(2 * W + 1);
      for (let k = -W; k <= W; k++) prof[k + W] = Math.sqrt(r * r - k * ds * (k * ds)) - r;
      const end = Math.min(n, b + BL);
      for (let i = b; i < end; i++) {
        let best = -1e30;
        for (let k = -W; k <= W; k++) {
          const j = i + k < 0 ? 0 : i + k >= n ? n - 1 : i + k;
          const v = side * d[j] + prof[k + W];
          if (v > best) best = v;
        }
        y[i] = side * best;
      }
    }
    return y;
  }

  const cubic = (a, x) => {
    const n = a.length;
    let i = Math.floor(x);
    const f = x - i;
    if (i < 1) i = 1; if (i > n - 3) i = n - 3;
    const p0 = a[i - 1], p1 = a[i], p2 = a[i + 1], p3 = a[i + 2];
    return p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
  };

  // decimation filter of the pickup, ~22.6 kHz at 8 x 48 kHz
  function antiAlias() {
    const H = 144, ks = kaiserSinc(2 * H + 2, 0.118, 9.0);
    const h = new Float64Array(2 * H + 1);
    let sum = 0;
    for (let k = 0; k <= 2 * H; k++) { h[k] = ks(k - H); sum += h[k]; }
    for (let k = 0; k <= 2 * H; k++) h[k] /= sum;
    return h;
  }

  // Magnetic pickup + phono stage. gOfT: groove time as a function of listening
  // time. Output voltage follows the tip VELOCITY, so a slowed or scratched
  // record is lower in pitch and level, exactly as on a real turntable.
  function play(y, g0, gOfT, nOut) {
    const OS = 8, fsd = K.FS * OS, PAD = 256, n = nOut * OS + 2 * PAD;
    const v = new Float32Array(n);
    let prev = cubic(y, (gOfT((-PAD - 0.5) / fsd) - g0) * FSG);
    for (let i = 0; i < n; i++) {                      // central-difference velocity
      const p = cubic(y, (gOfT((i - PAD + 0.5) / fsd) - g0) * FSG);
      v[i] = ((p - prev) * fsd) / K.VREF;
      prev = p;
    }
    deemphasize(v, fsd);
    const h = antiAlias(), H = (h.length - 1) / 2;
    const out = new Float32Array(nOut);
    for (let m = 0; m < nOut; m++) {
      const c = m * OS + PAD;
      let s = 0;
      for (let k = 0; k <= 2 * H; k++) s += h[k] * v[c + k - H];
      out[m] = s;
    }
    return out;
  }

  // ------------------------------------------------------------------ spiral --
  // r(PHI): nominal groove-centre radius at unwrapped record angle PHI, tabled
  // every degree. The variable-pitch lathe reads the modulation of adjacent
  // turns and keeps at least LAND_MIN of land between them.
  const BINS = 360, DA = (2 * Math.PI) / BINS;
  function buildSpiral(dL, dR, g0, g1) {
    const r = [K.R_MARGIN];
    const coarseEnd = K.R_EDGE + 2.2 * K.PITCH_LEAD;
    const turnsCoarse = (K.R_MARGIN - coarseEnd) / K.PITCH_COARSE;
    let i = 0, edgeBin = -1;
    while (edgeBin < 0) {
      const turns = i / BINS;
      const w = U.smooth(turnsCoarse - 0.3, turnsCoarse + 0.3, turns);
      const p = U.lerp(K.PITCH_COARSE, K.PITCH_LEAD, w);
      const next = r[i] - p / BINS;
      if (next <= K.R_EDGE) edgeBin = i + (r[i] - K.R_EDGE) / (r[i] - next);
      r.push(next);
      i++;
    }
    const phiE = edgeBin * DA;
    const binsPerSec = K.OMEGA / DA;
    const gOfBin = (b) => (b - edgeBin) / binsPerSec;
    // required pitch between turn at bin b and turn at bin b + 360
    const ext = (d, bin, wantMax) => {
      const a = Math.floor((gOfBin(bin) - g0) * FSG), z = Math.floor((gOfBin(bin + 1) - g0) * FSG);
      if (a < 0 || z >= d.length) return null;
      let m = wantMax ? -1e9 : 1e9;
      for (let k = a; k <= z; k += 3) { const v = d[k]; if (wantMax ? v > m : v < m) m = v; }
      return m;
    };
    const firstB = Math.floor(edgeBin) - BINS;
    const lastData = Math.floor(edgeBin + (g1 - K.TREV) * binsPerSec) - 2;
    const raw = [];
    for (let b = firstB; b < lastData; b++) {
      const hiR = ext(dR, b + BINS, true), loL = b >= edgeBin ? ext(dL, b, false) : 0;
      const need = hiR === null || loL === null ? 0 : 2 * K.D0 + K.LAND_MIN + Math.SQRT2 * (hiR - loL);
      raw.push(U.clamp(need, 112, 175));
    }
    // look-ahead (max) then smoothing, as the lathe's preview head would
    const W = 40;
    const wide = raw.map((_, k) => { let m = 0; for (let j = Math.max(0, k - W); j <= Math.min(raw.length - 1, k + W); j++) m = Math.max(m, raw[j]); return m; });
    const smoothP = wide.map((_, k) => { let s = 0, ws = 0; for (let j = -W; j <= W; j++) { const q = wide[U.clamp(k + j, 0, wide.length - 1)], wj = 1 - Math.abs(j) / (W + 1); s += q * wj; ws += wj; } return s / ws; });
    const pitchAt = (b) => {
      const k = b - firstB;
      if (b < edgeBin - BINS) return K.PITCH_LEAD;
      const prog = k >= 0 && k < smoothP.length ? smoothP[k] : 118;
      const w = U.smooth(edgeBin - BINS, edgeBin - BINS + 120, b);
      return U.lerp(K.PITCH_LEAD, Math.max(prog, b < edgeBin ? 140 : 112), w);
    };
    const songLen = 135;
    const track1End = Math.round(edgeBin + songLen * binsPerSec);
    // continue the spiral: r[b + 360] = r[b] - pitch(b)
    const rr = Float64Array.from({ length: 400000 }, () => 0);
    for (let k = 0; k <= Math.floor(edgeBin); k++) rr[k] = r[k];
    let last = Math.floor(edgeBin), stop = 0;
    for (let k = last + 1; k < rr.length; k++) {
      const b = k - BINS;
      let p = pitchAt(b);
      if (b > track1End && b < track1End + BINS) p = 760;       // spiral between tracks
      for (const tb of [track1End + 150 * BINS, track1End + 300 * BINS, track1End + 445 * BINS]) if (b > tb && b < tb + BINS) p = 700;
      rr[k] = rr[b] - p;
      last = k;
      if (rr[k] < K.R_MIN + 600) { stop = k; break; }
    }
    // lead-out and stopping groove
    let k = stop + 1;
    for (; k < rr.length && rr[k - 1] > K.R_STOP; k++) rr[k] = Math.max(K.R_STOP, rr[k - 1] - 5000 / BINS);
    for (let j = 0; j < BINS && k < rr.length; j++, k++) rr[k] = K.R_STOP;
    return makeSpiral(rr.slice(0, k), phiE, track1End * DA, stop * DA);
  }

  function makeSpiral(table, phiE, phiT1, phiProgEnd) {
    const n = table.length, phiMax = (n - 1) * DA;
    const rOfPhi = (phi) => {
      const x = phi / DA;
      if (x <= 1) return table[0] + (table[1] - table[0]) * x;
      if (x >= n - 2) return table[n - 1];
      return cubic(table, x);
    };
    const phiOfG = (g) => phiE + K.OMEGA * g;
    const gOfPhi = (phi) => (phi - phiE) / K.OMEGA;
    const rOfG = (g) => rOfPhi(phiOfG(g));
    return { table, phiE, phiT1, phiProgEnd, phiMax, rOfPhi, rOfG, phiOfG, gOfPhi };
  }

  return { antiAlias, cut, trace, play, upsample, emphasize, deemphasize, buildSpiral, makeSpiral, cubic, GRAINS, roughness, grooveSpeed, sections, mag };
})();

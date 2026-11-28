// WP-H2 numeric audio QA (we cannot listen): level / clipping / DC / spectral balance / stereo / click detectors. Pure JS (used by h_film.dev.js).
const db = (x) => 20 * Math.log10(Math.max(x, 1e-9));

export function fft(re, im) {                // in-place radix-2
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

/** A-weighting as a POWER weight (what a listener / phone speaker actually hears: sub-bass counts for very little) */
function aWeightPower(f) {
  const f2 = f * f, ra = (12194 * 12194 * f2 * f2) / ((f2 + 20.6 * 20.6) * Math.sqrt((f2 + 107.7 * 107.7) * (f2 + 737.9 * 737.9)) * (f2 + 12194 * 12194));
  return ra * ra * 1.585;
}
/** averaged power spectrum (mid channel): raw band shares, A-weighted band shares, sub-bass share, centroid. Optional range [t0,t1] in seconds. */
export function spectralBalance(L, R, sr, t0 = 0, t1 = Infinity) {
  const N = 4096, hop = 2048, a = Math.max(0, Math.floor(t0 * sr)), b = Math.min(L.length, Math.floor(t1 * sr));
  const edges = [0, 60, 250, 800, 3000, 8000, sr / 2 + 1], names = ['sub<60', 'low60-250', 'lowmid250-800', 'mid800-3k', 'highmid3k-8k', 'high>8k'];
  const bands = new Float64Array(6), bandsA = new Float64Array(6), re = new Float64Array(N), im = new Float64Array(N), win = new Float64Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  let frames = 0, cNum = 0, cDen = 0;
  for (let s = a; s + N <= b; s += hop) {
    for (let i = 0; i < N; i++) { re[i] = 0.5 * (L[s + i] + R[s + i]) * win[i]; im[i] = 0; }
    fft(re, im); frames++;
    for (let k = 1; k < N / 2; k++) {
      const f = (k * sr) / N, p = re[k] * re[k] + im[k] * im[k];
      let bi = 0; while (f >= edges[bi + 1]) bi++; bands[bi] += p; bandsA[bi] += p * aWeightPower(f); cNum += f * p; cDen += p;
    }
  }
  const tot = bands.reduce((x, y) => x + y, 0) || 1, totA = bandsA.reduce((x, y) => x + y, 0) || 1, out = {}, outA = {};
  names.forEach((nm, i) => { out[nm] = +((100 * bands[i]) / tot).toFixed(1); outA[nm] = +((100 * bandsA[i]) / totA).toFixed(1); });
  const grp = (B, T) => ({ low_lt250: +((100 * (B[0] + B[1])) / T).toFixed(1), mid_250_3k: +((100 * (B[2] + B[3])) / T).toFixed(1), high_gt3k: +((100 * (B[4] + B[5])) / T).toFixed(1) });
  return { pct: out, pctA: outA, raw: grp(bands, tot), aWeighted: grp(bandsA, totA), subShare: out['sub<60'], centroidHz: Math.round(cNum / (cDen || 1)), frames };
}

/** abrupt level drops (cut-off clicks): 2 ms RMS windows, a >=24 dB fall in one step from a level above -40 dBFS. Returns count + first few times. */
export function abruptDrops(x, sr) {
  const w = Math.max(8, Math.round(0.002 * sr)), nw = Math.floor(x.length / w), r = new Float32Array(nw);
  for (let i = 0; i < nw; i++) { let s = 0; for (let j = 0; j < w; j++) { const v = x[i * w + j]; s += v * v; } r[i] = Math.sqrt(s / w); }
  const hits = []; for (let i = 1; i < nw; i++) if (r[i - 1] > 0.01 && r[i] < r[i - 1] * 0.063) hits.push(+((i * w) / sr).toFixed(3));
  return { count: hits.length, at: hits.slice(0, 8) };
}

/** maximum sample-to-sample step and where it happens (only a hint: noise bursts have large steps by nature) */
export function maxStep(x, sr) { let m = 0, at = 0; for (let i = 1; i < x.length; i++) { const d = Math.abs(x[i] - x[i - 1]); if (d > m) { m = d; at = i; } } return { max: +m.toFixed(4), at: +(at / sr).toFixed(3) }; }

/** draw waveform envelope + log-frequency spectrogram (dB) of a stereo render into a new canvas (visual QA: risers, hits, beds, fades are visible) */
export function drawSpectrogram(L, R, sr, W = 1200, markers = []) {
  const N = 2048, rows = 300, wave = 70, H = rows + wave + 24, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.fillStyle = '#05090f'; c.fillRect(0, 0, W, H);
  const n = L.length, hop = Math.max(1, Math.floor((n - N) / W)), re = new Float64Array(N), im = new Float64Array(N), win = new Float64Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const img = c.createImageData(W, rows), fmin = 25, fmax = 20000, lf0 = Math.log(fmin), lf1 = Math.log(fmax);
  for (let x = 0; x < W; x++) {
    const s = x * hop; for (let i = 0; i < N; i++) { re[i] = 0.5 * ((L[s + i] || 0) + (R[s + i] || 0)) * win[i]; im[i] = 0; }
    fft(re, im);
    for (let y = 0; y < rows; y++) {
      const f = Math.exp(lf0 + ((lf1 - lf0) * (rows - 1 - y)) / (rows - 1)), k = Math.min(N / 2 - 1, Math.round((f * N) / sr)), p = Math.sqrt(re[k] * re[k] + im[k] * im[k]) / N * 4;
      const v = Math.max(0, Math.min(1, (20 * Math.log10(p + 1e-9) + 100) / 70)), o = (y * W + x) * 4;      // -100..-30 dBFS
      img.data[o] = 255 * Math.pow(v, 1.6); img.data[o + 1] = 255 * Math.pow(v, 2.6) * 0.9; img.data[o + 2] = 90 + 160 * v * (1 - v * 0.6); img.data[o + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.fillStyle = 'rgba(255,255,255,.8)'; c.font = '10px sans-serif';
  for (const f of [50, 100, 250, 500, 1000, 2000, 4000, 8000, 16000]) { const y = rows - 1 - ((Math.log(f) - lf0) / (lf1 - lf0)) * (rows - 1); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); c.fillText(f >= 1000 ? f / 1000 + 'k' : String(f), 3, y - 2); }
  const mid = rows + wave / 2 + 6; c.fillStyle = '#7fd4ff';
  for (let x = 0; x < W; x++) { let m = 0; const a = Math.floor((x / W) * n), b = Math.floor(((x + 1) / W) * n); for (let i = a; i < b; i += 8) m = Math.max(m, Math.abs(L[i]), Math.abs(R[i])); const h = m * (wave / 2 - 2); c.fillRect(x, mid - h, 1, Math.max(1, 2 * h)); }
  c.fillStyle = '#ffd166'; c.strokeStyle = 'rgba(255,209,102,.5)';
  for (const m of markers) { const x = (m.t / (n / sr)) * W; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); c.fillText(m.label, x + 2, H - 4); }
  return cv;
}

export function analyse(L, R, sr) {
  const n = L.length; let pk = 0, sq = 0, sl = 0, sr_ = 0, clip = 0, over95 = 0, sLR = 0, sLL = 0, sRR = 0;
  for (let i = 0; i < n; i++) {
    const a = L[i], b = R[i], p = Math.max(Math.abs(a), Math.abs(b)); if (p > pk) pk = p; if (p >= 0.999) clip++; if (p > 0.95) over95++;
    sq += a * a + b * b; sl += a; sr_ += b; sLR += a * b; sLL += a * a; sRR += b * b;
  }
  const rms = Math.sqrt(sq / (2 * n)), secs = Math.floor(n / sr), perSec = [];
  for (let s = 0; s < secs; s++) { let q = 0; for (let i = s * sr; i < (s + 1) * sr; i++) q += L[i] * L[i] + R[i] * R[i]; perSec.push(+db(Math.sqrt(q / (2 * sr))).toFixed(1)); }
  const edge = (a, b) => { let q = 0; for (let i = a; i < b; i++) q += L[i] * L[i] + R[i] * R[i]; return Math.sqrt(q / (2 * Math.max(1, b - a))); };
  const e = Math.round(0.01 * sr);
  return {
    samples: n, seconds: +(n / sr).toFixed(3), peak: +pk.toFixed(4), peakDb: +db(pk).toFixed(2), rms: +rms.toFixed(5), rmsDb: +db(rms).toFixed(2), crestDb: +(db(pk) - db(rms)).toFixed(1),
    clippedSamples: clip, over0_95: over95, dc: { left: +(sl / n).toExponential(2), right: +(sr_ / n).toExponential(2) },
    stereo: { correlation: +(sLR / Math.sqrt(sLL * sRR || 1)).toFixed(3), balanceDb: +(db(Math.sqrt(sLL / n)) - db(Math.sqrt(sRR / n))).toFixed(2) },
    spectrum: spectralBalance(L, R, sr), startRms: +edge(0, e).toExponential(1), endRms: +edge(n - e, n).toExponential(1),
    firstSample: [L[0], R[0]], lastSample: [L[n - 1], R[n - 1]], perSecondDb: perSec,
    drops: { left: abruptDrops(L, sr), right: abruptDrops(R, sr) }, maxStep: maxStep(L, sr),
  };
}

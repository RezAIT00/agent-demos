// ---------------------------------------------------------------- JONSWAP spectrum (CPU side) and CPU evaluation of the same sea
const OCEAN = (() => {
  const N = 256, L = [1900, 233, 29];
  const KMIN = [0, TAU / 22, TAU / 2.6], KMAX = [TAU / 22, TAU / 2.6, 1e9];
  const g = 9.81;
  const spreadNorm = new Map();
  function dirNorm(s) {
    const key = Math.round(s * 4);
    let v = spreadNorm.get(key);
    if (v === undefined) {
      let sum = 0;
      const n = 256;
      for (let i = 0; i < n; i++) { const th = -Math.PI + TAU * (i + 0.5) / n; sum += Math.pow(Math.abs(Math.cos(th / 2)), 2 * key / 4) * TAU / n; }
      v = 1 / sum;
      spreadNorm.set(key, v);
    }
    return v;
  }
  // spectrum from the wind speed at 10 m and the fetch
  function params(U10) {
    // a young, fetch-limited gale: shorter and steeper than a fully grown sea of the same height
    const F = U10 > 20 ? 150e3 : 90e3;
    const alpha = 0.076 * Math.pow(U10 * U10 / (F * g), 0.22);
    const wp = 22 * Math.cbrt(g * g / (U10 * F));
    return { U10, F, alpha, wp, gamma: 3.3 };
  }
  function S(w, p) {
    const sig = w <= p.wp ? 0.07 : 0.09;
    const r = Math.exp(-Math.pow(w - p.wp, 2) / (2 * sig * sig * p.wp * p.wp));
    return p.alpha * g * g / Math.pow(w, 5) * Math.exp(-1.25 * Math.pow(p.wp / w, 4)) * Math.pow(p.gamma, r);
  }
  function build(U10, seed) {
    const p = params(U10);
    const out = new Float32Array(3 * N * N * 4);
    const wind = Math.atan2(WIND_DIR[2], WIND_DIR[0]);
    let variance = 0;
    for (let c = 0; c < 3; c++) {
      const rng = mulberry32(seed + c * 977);
      const re = new Float32Array(N * N), im = new Float32Array(N * N);
      const dk = TAU / L[c];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const [a, b] = gaussianPair(rng);
        const kx = (x - N / 2) * dk, kz = (y - N / 2) * dk, k = Math.hypot(kx, kz);
        if (k < 1e-6 || k < KMIN[c] || k >= KMAX[c] || x === 0 || y === 0) continue;
        const w = Math.sqrt(g * k);
        const ratio = w / p.wp;
        const s = clamp(ratio > 1 ? 14 * Math.pow(ratio, -2.2) : 14 * Math.pow(ratio, 5), 1.0, 14);
        const th = Math.atan2(kz, kx) - wind;
        const D = dirNorm(s) * Math.pow(Math.abs(Math.cos(th / 2)), 2 * s);
        const short = Math.exp(-Math.pow(k * 0.012, 2));
        const P = S(w, p) * D * (g / (2 * w)) / k * short;
        // art direction, stated: the storm is raised to the brief's 25 m waves (about 1.8x the fetch-limited height)
        const amp = Math.sqrt(P * dk * dk) / 2 * (U10 > 20 ? 1.8 : 1);
        re[y * N + x] = a * amp; im[y * N + x] = b * amp;
        variance += 2 * (a * a + b * b) * amp * amp;
      }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x, j = ((N - y) % N) * N + ((N - x) % N);
        const o = (c * N * N + i) * 4;
        out[o] = re[i]; out[o + 1] = im[i]; out[o + 2] = re[j]; out[o + 3] = -im[j];
      }
    }
    return { data: out, Hs: 4 * Math.sqrt(variance), params: p };
  }
  let cache = null;
  function spectra() {
    if (cache) return cache;
    const calmWind = runProgram(0).seaWind;
    const stormWind = FINAL().seaWind;
    cache = { calm: build(calmWind, 4242), storm: build(stormWind, 4242) };
    return cache;
  }
  // strongest modes of the storm sea (cascades 0 and 1) for camera-height queries
  let modes = null;
  function strongModes(limit = 2600) {
    if (modes) return modes;
    const { calm, storm } = spectra();
    const list = [];
    for (let c = 0; c < 2; c++) {
      const dk = TAU / L[c];
      for (let i = 0; i < N * N; i++) {
        const o = (c * N * N + i) * 4, d = storm.data;
        const e = d[o] * d[o] + d[o + 1] * d[o + 1] + d[o + 2] * d[o + 2] + d[o + 3] * d[o + 3];
        if (e < 1e-7) continue;
        const x = i % N, y = Math.floor(i / N);
        list.push({ e, kx: (x - N / 2) * dk, kz: (y - N / 2) * dk, h: [d[o], d[o + 1], d[o + 2], d[o + 3]], c: [calm.data[o], calm.data[o + 1], calm.data[o + 2], calm.data[o + 3]] });
      }
    }
    list.sort((a, b) => b.e - a.e);
    modes = list.slice(0, limit);
    return modes;
  }
  const CHOPPY = 1.08;
  // surface height and horizontal displacement at the undisplaced point (x, z)
  function sample(x, z, t, ramp) {
    let h = 0, dx = 0, dz = 0;
    for (const m of strongModes()) {
      const k = Math.hypot(m.kx, m.kz), w = Math.sqrt(g * k);
      const ar = lerp(m.c[0], m.h[0], ramp), ai = lerp(m.c[1], m.h[1], ramp), br = lerp(m.c[2], m.h[2], ramp), bi = lerp(m.c[3], m.h[3], ramp);
      const ph = m.kx * x + m.kz * z;
      const wt = w * t;
      // h(k,t) = h0 e^{iwt} + conj(h0(-k)) e^{-iwt}
      const re = ar * Math.cos(wt) - ai * Math.sin(wt) + br * Math.cos(wt) + bi * Math.sin(wt);
      const im = ar * Math.sin(wt) + ai * Math.cos(wt) - br * Math.sin(wt) + bi * Math.cos(wt);
      const c = Math.cos(ph), s = Math.sin(ph);
      const vr = re * c - im * s, vi = re * s + im * c;
      h += vr;
      dx += vi * m.kx / k; dz += vi * m.kz / k;
    }
    return { h, dx: -CHOPPY * dx, dz: -CHOPPY * dz };
  }
  // height of the surface above the world point (x, z)
  function heightAt(x, z, t, ramp) {
    let px = x, pz = z;
    let s;
    for (let i = 0; i < 3; i++) { s = sample(px, pz, t, ramp); px = x - s.dx; pz = z - s.dz; }
    return s.h;
  }
  return { N, L, spectra, heightAt, CHOPPY };
})();

// sea-skimming camera height: follow real crests between 5 and 7 s, then thread the barrel on its own keys
function buildCameraHeight() {
  const t0 = 4.4, t1 = 7.4, step = 1 / 40;
  const n = Math.round((t1 - t0) / step) + 1;
  const need = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = t0 + i * step;
    let top = -1e9;
    for (const ahead of [0, 0.06, 0.14]) {
      const p = posKeys(t + ahead);
      const a = smooth(5.5, 7.35, t) * 0.65; // inside the wave section the open sea is damped
      top = Math.max(top, OCEAN.heightAt(p[0], p[2], t, smoother(4.95, 6.7, t)) * (1 - a));
    }
    need[i] = top + 6.5;
  }
  // upper envelope, then smoothing, so the flight is level and never dips into a crest
  const env = new Float64Array(n), out = new Float64Array(n);
  for (let i = 0; i < n; i++) { let m = need[i]; for (let k = -6; k <= 6; k++) m = Math.max(m, need[clamp(i + k, 0, n - 1)] - Math.abs(k) * 0.35); env[i] = m; }
  for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let k = -10; k <= 10; k++) { const g = Math.exp(-k * k / 40); s += env[clamp(i + k, 0, n - 1)] * g; w += g; } out[i] = s / w; }
  CAMERA_Y_FIX = (t, y) => {
    if (t <= t0 || t >= 7.9) return y;
    const x = clamp((t - t0) / step, 0, n - 1.001), i = Math.floor(x);
    const wave = lerp(out[i], out[i + 1], x - i);
    const w = smooth(4.55, 5.15, t) * (1 - smooth(6.5, 7.35, t));
    return lerp(y, wave, w);
  };
  return out;
}

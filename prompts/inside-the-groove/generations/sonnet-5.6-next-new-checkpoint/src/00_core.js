// ============================================================================
// INSIDE THE GROOVE - shared core (page, worker and node).
// Lengths are in micrometres of the real record = metres in the city (1:1,000,000).
// ============================================================================
const K = (() => {
  const k = {};
  k.RPM = 100 / 3;
  k.OMEGA = (k.RPM * 2 * Math.PI) / 60;     // rad/s, 33 1/3 rpm
  k.TREV = 60 / k.RPM;                       // 1.8 s per revolution
  // --- RIAA Bulletin E4 / E3 dimensions (12 in LP), in um --------------------
  k.R_OUTER = 150813;      // outside diameter 11 7/8 in
  k.R_MARGIN = 148860;     // margin diameter 11 23/32 in
  k.R_EDGE = 146050;       // outermost groove at recording pitch, 11 1/2 in: the music starts here
  k.R_MIN = 60325;         // minimum inside diameter of recording 4 3/4 in
  k.R_STOP = 53200;        // stopping groove 4 3/16 in
  k.R_LABEL = 50800;       // 4 in label
  k.R_HOLE = 3632;         // centre hole 0.286 in
  k.D0 = 28;               // groove depth; 90 degree V so top half-width is also 28 um
  k.R_BOTTOM = 5;          // groove bottom radius (RIAA max 6.35 um)
  k.PITCH_COARSE = 25400 / 16;  // lead-in spiral, 16 grooves per inch
  k.PITCH_LEAD = 148;      // unmodulated turns at recording pitch before the music
  k.LAND_MIN = 44;         // variable-pitch lathe keeps at least this much land
  k.ST_R = 18;             // elliptical stylus major radius (across the groove), 0.7 mil
  k.ST_r = 7.6;            // side (tracing) radius, 0.3 mil
  k.VTF_G = 2.0;           // tracking force, grams
  k.FS = 48000;            // audio rate
  k.FSG = 384000;          // groove sampling rate (1.33 um spacing at the Edge)
  k.VREF = 200000;         // wall velocity in um/s per unit of mix amplitude (0.25 -> 5 cm/s)
  k.EDGE_AHEAD = 2500;     // the Edge lies this far (um) beyond one full turn ahead of the needle
  k.FILM = 60.0;
  return k;
})();

const U = (() => {
  const u = {};
  u.clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  u.lerp = (a, b, t) => a + (b - a) * t;
  u.sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  u.smooth = (a, b, x) => { const t = u.sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  u.smoother = (t) => { t = u.sat(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  u.rng = (seed) => {            // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  u.hash = (i, seed = 0) => {    // integer hash -> [0,1)
    let h = (Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul((seed | 0) + 0x165667b1, 0x9e3779b1)) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  u.noise1 = (x, seed) => {      // value noise, [-1,1]
    const i = Math.floor(x), f = x - i;
    const a = u.hash(i, seed), b = u.hash(i + 1, seed);
    return (a + (b - a) * f * f * (3 - 2 * f)) * 2 - 1;
  };
  return u;
})();

// ----------------------------------------------------------------------------
// Time map: film time t (s) -> real (record) time tau (s).
// 0..40 s: 10,000x slow motion. 40..50 s: smooth logarithmic ramp to 1x:
//   log10(rate) = -4 (1 - e(x))^p ,  x = (t - 40)/10 ,
// e() eases in over the first 15% and is linear afterwards, so the speed-up is
// spread over the whole ten seconds and arrives at 1x with zero slope.
// p is solved so the needle reaches the Edge of the Song exactly at t = 50 s.
// ----------------------------------------------------------------------------
const TM = (() => {
  const SLOW = 1e-4, T0 = 40, T1 = 50;
  // needle radius one turn before the Edge (used to size the angular lead)
  const leadAngle = K.EDGE_AHEAD / (K.R_EDGE + K.PITCH_LEAD);
  const TAU_E = (2 * Math.PI + leadAngle) / K.OMEGA;   // real seconds from film start to the Edge
  const N = 20000;
  const logS = Math.log10(SLOW);
  const EASE = 0.15;
  const eased = (x) => (x < EASE ? (x * x) / (2 * EASE) : x - EASE / 2) / (1 - EASE / 2);
  const rateK = (k, x) => Math.pow(10, logS * Math.pow(Math.max(0, 1 - eased(x)), k));
  const integ = (k) => {
    let s = 0;
    for (let i = 0; i < N; i++) s += rateK(k, (i + 0.5) / N);
    return (s * (T1 - T0)) / N;
  };
  let lo = 1.0, hi = 5;                                // a larger exponent runs faster sooner
  for (let it = 0; it < 60; it++) {
    const m = 0.5 * (lo + hi);
    if (T0 * SLOW + integ(m) > TAU_E) hi = m; else lo = m;
  }
  const kShape = 0.5 * (lo + hi);
  const h = (T1 - T0) / N;
  const table = new Float64Array(N + 1);
  table[0] = T0 * SLOW;
  for (let i = 0; i < N; i++) {
    const x0 = i / N, xm = (i + 0.5) / N, x1 = (i + 1) / N;
    table[i + 1] = table[i] + (h / 6) * (rateK(kShape, x0) + 4 * rateK(kShape, xm) + rateK(kShape, x1));
  }
  const scale = (TAU_E - table[0]) / (table[N] - table[0]);   // quadrature residue only (~1e-9)
  for (let i = 0; i <= N; i++) table[i] = table[0] + (table[i] - table[0]) * scale;
  const rate = (t) => (t <= T0 ? SLOW : t >= T1 ? 1 : rateK(kShape, (t - T0) / (T1 - T0)));
  const tau = (t) => {
    if (t <= T0) return t * SLOW;
    if (t >= T1) return TAU_E + (t - T1);
    const x = (t - T0) / h;
    const i = Math.min(N - 1, Math.floor(x)), f = x - i;
    const p0 = table[i], p1 = table[i + 1];
    const m0 = rate(T0 + i * h) * h, m1 = rate(T0 + (i + 1) * h) * h;
    const f2 = f * f, f3 = f2 * f;
    return (2 * f3 - 3 * f2 + 1) * p0 + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * p1 + (f3 - f2) * m1;
  };
  // groove time (seconds of music at the needle; negative = still in the lead-in)
  const g = (t) => tau(t) - TAU_E;
  // inverse: film time at which the needle is at groove time gg
  const tOfG = (gg) => {
    let a = -5, b = K.FILM + 60;
    for (let i = 0; i < 70; i++) { const m = 0.5 * (a + b); if (g(m) < gg) a = m; else b = m; }
    return 0.5 * (a + b);
  };
  return { SLOW, T0, T1, TAU_E, kShape, rate, tau, g, tOfG };
})();

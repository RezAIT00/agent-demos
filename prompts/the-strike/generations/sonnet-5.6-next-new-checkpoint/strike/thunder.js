// Thunder from the simulated channel.
//
// Every segment of the channel that the return stroke lights is a line source.
// Following Ribner & Roy (1982) the sound a listener hears is the sum over the
// short pieces of the tortuous channel of an N-shaped pressure pulse, each one
//   * arriving r / 343 s after the stroke,
//   * smeared over the time it takes sound to cross the piece's own extent along
//     the line of sight (|r_b - r_a| / c): broadside pieces crack, end-on
//     pieces rumble,
//   * weakened as 1 / r (spherical spreading),
//   * low-passed harder the farther it has travelled (air absorption).
// Delays are exact; times are mapped to film time through the film's time map.

const C_SOUND = 343;

// distance bins for air absorption: [upper edge in m, low-pass corner in Hz]
export const BINS = [
  [800, 1100], [1100, 760], [1500, 520], [2100, 360], [2900, 250], [Infinity, 180],
];

// N-wave convolution in O(n): N' = delta(0) - (2/T) rect(0..T) + delta(T)
function nWave(x, T) {
  const out = new Float32Array(x.length);
  let box = 0, acc = 0;
  for (let i = 0; i < x.length; i++) {
    const old = i >= T ? x[i - T] : 0;
    box += x[i] - old;
    acc += x[i] + old - (2 / T) * box;
    acc *= 0.9995; // leak, so rounding never builds a DC offset
    out[i] = acc;
  }
  return out;
}

function lowpass2(x, fc, sr) {
  const k = 1 - Math.exp((-2 * Math.PI * fc) / sr);
  let a = 0, b = 0;
  for (let i = 0; i < x.length; i++) {
    a += k * (x[i] - a);
    b += k * (a - b);
    x[i] = b;
  }
  return x;
}

/**
 * Impulse-level synthesis of the thunder of one strike.
 * sim: simulation, map: time map (map.film(us) -> film seconds),
 * listener: [x,y,z] m, right: unit vector to the listener's right.
 * Returns { left, right, info } sampled at sr over `seconds` of film time.
 */
export function synthThunder({ sim, map, listener, right, sr, seconds, strokes = [[0, 1], [0.052, 0.2], [0.118, 0.14], [0.176, 0.09]] }) {
  const n = Math.ceil(seconds * sr);
  const bins = BINS.map(() => [new Float32Array(n), new Float32Array(n)]);
  let used = 0, first = Infinity, last = 0, rMin = Infinity, rMax = 0;
  for (const s of sim.segments) {
    if (!(s.arrA >= 0) || s.kind === 3) continue;
    const mid = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, (s.a[2] + s.b[2]) / 2];
    const d = [mid[0] - listener[0], mid[1] - listener[1], mid[2] - listener[2]];
    const r = Math.hypot(...d);
    const ra = Math.hypot(s.a[0] - listener[0], s.a[1] - listener[1], s.a[2] - listener[2]);
    const rb = Math.hypot(s.b[0] - listener[0], s.b[1] - listener[1], s.b[2] - listener[2]);
    const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]);
    const share = (s.shA + s.shB) / 2;
    const w = (len * (s.kind === 1 ? 0.4 * share : share)) / r;
    if (!(w > 0)) continue;
    let b = 0;
    while (r > BINS[b][0]) b++;
    const pan = Math.max(-1, Math.min(1, (d[0] * right[0] + d[2] * right[2]) / Math.max(1, Math.hypot(d[0], d[2])))) * 0.45;
    const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4);
    for (const [delay, amp] of strokes) {
      const t0 = map.film(sim.tAttach + (delay + Math.min(ra, rb) / C_SOUND) * 1e6);
      const t1 = map.film(sim.tAttach + (delay + Math.max(ra, rb) / C_SOUND) * 1e6);
      const i0 = Math.floor(t0 * sr);
      if (i0 >= n || i0 < 0) continue;
      const i1 = Math.max(i0 + 1, Math.floor(t1 * sr));
      const v = (w * amp) / (i1 - i0);
      const L = bins[b][0], R = bins[b][1];
      for (let i = i0; i < i1 && i < n; i++) {
        L[i] += v * gl;
        R[i] += v * gr;
      }
      if (amp === 1) {
        first = Math.min(first, t0);
        last = Math.max(last, t1);
        rMin = Math.min(rMin, r);
        rMax = Math.max(rMax, r);
        used++;
      }
    }
  }
  const out = [new Float32Array(n), new Float32Array(n)];
  const T = Math.round(0.011 * sr); // N-wave duration of a cloud-to-ground stroke
  BINS.forEach(([, fc], b) => {
    for (let ch = 0; ch < 2; ch++) {
      const x = lowpass2(nWave(bins[b][ch], T), fc, sr);
      const o = out[ch];
      for (let i = 0; i < n; i++) o[i] += x[i];
    }
  });
  return { left: out[0], right: out[1], info: { segments: used, first, last, rMin, rMax } };
}

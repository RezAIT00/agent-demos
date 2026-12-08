// The single continuous camera move, with its lens: position, aim, field of view,
// focus distance and aperture, all smooth in film time.
import { terrainHeight, HILL_CAMERA } from './geo/distant.js';

const HY = terrainHeight(HILL_CAMERA[0], HILL_CAMERA[2]) + 2.35;
const HILL = [HILL_CAMERA[0], HY, HILL_CAMERA[2]];

// t, position, look-at, vertical fov, focus distance (m), aperture diameter (m)
const KEYS = [
  // the hook hovers among a handful of drops, racks to the town, then glides off through them
  [-2.0, [-0.552, 1.5195, 56.413], [0.28, 20.5, 8], 48, 0.064, 0.0009],
  [0.0, [-0.55, 1.52, 56.4], [0.3, 20.5, 8], 48, 0.064, 0.0009],
  [1.2, [-0.546, 1.521, 56.388], [0.34, 20.4, 8], 48, 0.082, 0.0009],
  [2.4, [-0.538, 1.522, 56.364], [0.4, 20.2, 8], 48, 22, 0.0012],
  [3.6, [-0.49, 1.52, 55.7], [0.4, 18.4, 6], 47, 14, 0.0018],
  [5.8, [-0.28, 1.48, 52.2], [0.0, 10.0, 12], 46, 7.0, 0.0024],
  [8.0, [0.12, 1.36, 49.1], [-1.6, 1.8, 42], 46, 3.4, 0.0048],
  [9.8, [0.1, 1.3, 47.9], [-1.85, 0.74, 44.2], 45, 2.3, 0.0052],
  [11.8, [-0.15, 1.58, 42.4], [0.5, 2.1, 34], 45, 5.6, 0.0032],
  [13.6, [-0.35, 1.85, 38.2], [1.0, 2.5, 31], 46, 3.2, 0.0036],
  [15.6, [-0.2, 3.2, 30.6], [-0.6, 5.5, 18], 45, 12, 0.0018],
  [17.4, [-1.1, 6.0, 23.0], [-3.0, 6.9, 19.3], 40, 4.0, 0.006],
  // the cat at the window
  [18.6, [-2.30, 7.12, 20.38], [-3.2, 7.10, 19.76], 30, 1.02, 0.0085],
  [19.7, [-2.35, 7.14, 20.33], [-3.2, 7.11, 19.755], 28, 0.98, 0.0085],
  [20.8, [-2.38, 7.16, 20.29], [-3.2, 7.13, 19.75], 27, 0.96, 0.0085],
  [22.5, [0.2, 11.5, 17.6], [2.6, 24.0, -12], 47, 30, 0.002],
  [23.8, [8.2, 29.0, -7.0], [7.2, 33.6, -17.5], 44, 13, 0.004],
  // the rooster, bristling
  [25.0, [9.85, 34.15, -18.3], [6.85, 34.95, -17.5], 36, 2.95, 0.01],
  [26.2, [10.15, 34.2, -18.55], [6.75, 35.45, -17.55], 38, 3.3, 0.01],
  // out over the square for the race
  [28.9, [-12.6, 24.0, 19.5], [1.0, 35.0, -26], 58, 45, 0.0022],
  [32.0, [-12.6, 24.6, 15.6], [-0.6, 40.0, -28], 58, 48, 0.002],
  [36.5, [-9.4, 26.0, 7.8], [-2.4, 49.0, -33], 59, 46, 0.002],
  // over the eaves first, then sink into the square
  [37.9, [-11.2, 21.0, 9.6], [-1.6, 47.0, -31], 58, 42, 0.002],
  [39.0, [-12.4, 11.8, 12.4], [-0.6, 39.0, -28], 59, 30, 0.0016],
  // hang among the drops while the stroke climbs
  [40.1, [-12.6, 4.6, 13.9], [-0.2, 28.5, -26], 60, 0.4, 0.0011],
  [40.7, [-12.596, 4.605, 13.895], [-0.2, 28.7, -26], 60, 0.068, 0.0011],
  [41.6, [-12.592, 4.61, 13.89], [-0.2, 29.0, -26], 60, 0.068, 0.0011],
  [43.0, [-12.61, 4.63, 13.915], [-0.35, 32.0, -27], 60, 0.075, 0.0011],
  [43.9, [-13.0, 12.0, 13.4], [-2.0, 45.0, -34], 59, 40, 0.0016],
  [44.8, [-15.2, 22.5, 22.0], [-3.2, 54.0, -40], 58, 70, 0.0014],
  [45.8, [-23.0, 42.0, 72.0], [-5.0, 56.0, -60], 56, 110, 0.0024],
  [47.4, [-17.0, 62.0, 165.0], [-8.0, 76.0, -120], 53, 200, 0.0022],
  [49.0, [4.0, 80.0, 310.0], [-10.0, 100.0, -200], 44, 350, 0.0018],
  [50.8, [28.0, HY + 4.5, 540.0], [-16.0, 90.0, -200], 36, 600, 0.0012],
  [52.6, [HILL[0] + 0.3, HILL[1] + 0.12, HILL[2] - 2.4], [-18.0, 75.0, -200], 27, 600, 0.0006],
  [56.0, [HILL[0], HILL[1], HILL[2] - 0.45], [-17.0, 73.0, -200], 24.5, 600, 0.0006],
  [58.6, HILL, [-17.0, 73.0, -200], 24.5, 600, 0.0006],
  [60.0, HILL, [-17.0, 73.0, -200], 24.5, 600, 0.0006],
  [62.0, HILL, [-17.0, 73.0, -200], 24.5, 600, 0.0006],
];

const RATE = 60;
const T0 = -2;
const T1 = 62;

function channelTable(get) {
  const ts = KEYS.map((k) => k[0]);
  const vs = KEYS.map(get);
  const n = KEYS.length;
  const m = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    const d0 = i > 0 ? (vs[i] - vs[a]) / (ts[i] - ts[a]) : 0;
    const d1 = i < n - 1 ? (vs[b] - vs[i]) / (ts[b] - ts[i]) : 0;
    if (i === 0) m[i] = d1;
    else if (i === n - 1) m[i] = d0;
    else if (d0 * d1 <= 0) m[i] = 0;
    else m[i] = (vs[b] - vs[a]) / (ts[b] - ts[a]);
    // limit overshoot
    const lim = 3 * Math.min(Math.abs(d0 || d1), Math.abs(d1 || d0));
    if (Math.abs(m[i]) > lim) m[i] = Math.sign(m[i]) * lim;
  }
  const len = (T1 - T0) * RATE + 1;
  const raw = new Float64Array(len);
  let j = 0;
  for (let i = 0; i < len; i++) {
    const t = T0 + i / RATE;
    while (j < n - 2 && t > ts[j + 1]) j++;
    const h = ts[j + 1] - ts[j];
    const x = Math.max(0, Math.min(1, (t - ts[j]) / h));
    const x2 = x * x, x3 = x2 * x;
    raw[i] = vs[j] * (2 * x3 - 3 * x2 + 1) + h * m[j] * (x3 - 2 * x2 + x) + vs[j + 1] * (-2 * x3 + 3 * x2) + h * m[j + 1] * (x3 - x2);
  }
  // Gaussian smoothing: continuous acceleration, no kinks at the keys
  const sigma = 0.42 * RATE;
  const half = Math.ceil(sigma * 3);
  const out = new Float64Array(len);
  const w = [];
  for (let k = -half; k <= half; k++) w.push(Math.exp(-0.5 * (k / sigma) ** 2));
  for (let i = 0; i < len; i++) {
    let s = 0, ws = 0;
    for (let k = -half; k <= half; k++) {
      const q = i + k;
      // extend linearly past the ends so the first frame is already moving
      let v;
      if (q < 0) v = raw[0] + (raw[1] - raw[0]) * q;
      else if (q >= len) v = raw[len - 1];
      else v = raw[q];
      s += v * w[k + half];
      ws += w[k + half];
    }
    out[i] = s / ws;
  }
  return out;
}

let TABLES = null;
function tables() {
  if (TABLES) return TABLES;
  TABLES = {
    px: channelTable((k) => k[1][0]), py: channelTable((k) => k[1][1]), pz: channelTable((k) => k[1][2]),
    lx: channelTable((k) => k[2][0]), ly: channelTable((k) => k[2][1]), lz: channelTable((k) => k[2][2]),
    fov: channelTable((k) => k[3]),
    diopter: channelTable((k) => 1 / k[4]),
    ap: channelTable((k) => k[5]),
  };
  return TABLES;
}

function sample(a, t) {
  const x = Math.max(0, Math.min(a.length - 1.001, (t - T0) * RATE));
  const i = Math.floor(x);
  return a[i] + (a[i + 1] - a[i]) * (x - i);
}

export function filmCamera(t) {
  const T = tables();
  // dead still for the last second
  const tt = Math.min(t, 58.9);
  return {
    pos: [sample(T.px, tt), sample(T.py, tt), sample(T.pz, tt)],
    look: [sample(T.lx, tt), sample(T.ly, tt), sample(T.lz, tt)],
    vfov: sample(T.fov, tt),
    focus: 1 / Math.max(1e-5, sample(T.diopter, tt)),
    aperture: Math.max(0, sample(T.ap, tt)),
  };
}

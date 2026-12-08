// The film's one continuous take: keys in wedge coordinates, monotone interpolation, then a
// periodic Gaussian smoothing so velocity and acceleration are continuous (also across the loop).
import { D2R, clamp, lerp } from './math.js';
import { unrolledToWorld, worldToLocal, X, Z } from './layout.js';

const u = (k, phi) => k * 15 + phi;

// target `dist` metres from the camera along compass bearing az (deg) and pitch (deg)
function aim(k, phi, r, y, az, pitch, dist = 200) {
  const p = phi * D2R;
  // compass bearing relative to the wedge's own north (outward)
  const x = X(r, p) + Math.sin(az * D2R) * dist, z = Z(r, p) - Math.cos(az * D2R) * dist;
  const rr = Math.hypot(x, z), ang = Math.atan2(x, -z) / D2R;
  return [u(k, ang), rr, y + Math.tan(pitch * D2R) * dist];
}

// [time, camera (u, r, y), target (u, r, y), vertical fov]
const K = [];
const key = (t, cam, tgt, fov = 50, sm = 1) => K.push({ t, cam, tgt, fov, sm });
const at = (k, phi, r, y) => [u(k, phi), r, y];
// rest on a subject: two keys either side of t, drifting only slightly, so smoothing cannot pull the aim away
const hold = (t, half, cam, tgt, fov, sm = 0.8) => {
  key(t - half, [cam[0] - 0.07, cam[1], cam[2]], tgt, fov, sm);
  key(t + half, [cam[0] + 0.07, cam[1], cam[2]], [tgt[0] + 0.04, tgt[1], tgt[2]], fov, sm);
};

const OVERVIEW_CAM = [0, 4560, 2210];
const OVERVIEW_TGT = [0, -20, -190];

// hook
key(0.0, OVERVIEW_CAM, OVERVIEW_TGT, 37, 2);
key(1.6, [-1.5, 4330, 2090], [0, 80, -190], 37, 2);
key(3.0, [-3.5, 4040, 1930], [-0.5, 330, -160], 38, 2);
key(4.3, [-6.5, 3550, 1330], [-2, 1750, -60], 43, 1.5);
key(5.4, at(0, -7.2, 2780, 330), at(0, -1.0, 2220, 0), 50);
// 5 a.m. Aberdeen
key(6.6, at(0, -3.6, 2300, 36), at(0, 0.0, 2196, 3), 52);
key(7.9, at(0, -1.7, 2192, 11), at(0, 0.1, 2146, 5), 52);
hold(9.0, 0.3, at(0, 0.2, 2150.5, 6.3), at(0, 0.66, 2133, 4.9), 50);
key(9.75, at(0, 3.2, 2138, 17), at(1, -2.5, 1895, 8), 52);
// 6 a.m. tai chi and the sun behind Lion Rock
key(10.65, at(1, -4.4, 1850, 8.2), at(1, -2.4, 1866, 5.8), 55);
key(11.9, at(1, -3.24, 1858.5, 6.9), aim(1, -3.24, 1858.5, 6.9, 84, 3), 56);
key(13.1, at(1, -4.2, 1852, 62), aim(1, -4.2, 1852, 62, 90, -2), 52);
key(13.9, at(1, 0.5, 1640, 108), at(2, -1, 900, 0), 50, 1.5);
// 7 a.m. wet market and first trams
key(14.9, at(2, -4.2, 1100, 52), at(2, 0.2, 815, 4), 50);
key(15.9, at(2, 0.25, 846, 15), at(2, 0.92, 795, 4.5), 50);
hold(16.8, 0.25, at(2, 0.9, 812, 8.1), at(2, 0.9, 784, 4.7), 52);
// 8 a.m. teahouse and schoolchildren
key(17.9, at(3, -3.6, 833, 15), at(3, -0.2, 806, 8.6), 50);
key(19.2, at(3, -0.05, 815.2, 10.2), at(3, 0.75, 801, 8.7), 52);
key(20.2, at(3, 1.9, 815.6, 10.0), at(3, 2.7, 806, 6.6), 52);
// 9 a.m. escalator, minibuses, the packed Star Ferry
key(21.5, at(4, -6.0, 806, 38), at(4, -2.2, 712, 14), 50);
key(22.6, at(4, -3.6, 900, 40), at(4, 1.5, 1060, 6), 50);
key(24.0, at(4, 0.3, 1158, 11.5), at(4, 3.2, 1192, 4.5), 48);
key(24.8, at(4, 3.3, 1146, 13), at(4, 5.2, 1215, 4), 48);
// 10 a.m. container ship, window cleaners
key(25.7, at(5, -5.5, 1225, 48), at(5, 0.4, 1318, 14), 50);
hold(26.85, 0.3, at(5, -2.52, 1000.6, 97.2), at(5, -2.03, 996.8, 95.7), 46);
key(27.8, at(5, 3.0, 1190, 58), at(6, -3.0, 1200, 0), 52);
// dive A: down the slot between 10 and 11 a.m.
key(28.18, at(5, 7.35, 1278, 15), at(6, -3.9, 1236, -22), 55, 0.7);
key(28.55, at(5, 7.4, 1322, -16), at(6, -4.6, 1252, -34), 58, 0.7);
key(29.5, at(5, 7.35, 1155, -34), at(6, -5.2, 1070, -50), 58, 0.7);
key(30.5, at(5, 7.35, 925, -20), at(6, -5.0, 810, -26), 58, 0.7);
key(31.4, at(5, 7.4, 696, 8), at(6, -6.6, 646, 5), 54, 0.7);
// 11 a.m. bamboo scaffolding
key(32.5, at(6, -2.6, 842, 44), at(6, 1.4, 915, 42), 52);
key(33.4, at(6, 0.2, 866, 66), at(6, 2.2, 915, 56), 52);
key(33.65, at(6, 4.0, 884, 54), at(6, 6.4, 948, 38), 51);
// noon street food and the gun
key(34.1, at(7, -4.8, 1034, 13), at(7, -1.9, 1019, 5.6), 50);
key(34.9, at(7, -1.9, 1019.6, 6.6), at(7, 0.2, 1006, 4.9), 50);
key(35.6, at(7, 0.6, 1029, 7.4), at(7, 3.1, 1049, 4.4), 50);
// 1 p.m. the temple
key(36.7, at(8, -1.3, 800, 13), at(8, 0.0, 735, 7), 55);
key(37.7, at(8, -0.05, 748, 6.2), at(8, 0.05, 700, 6.8), 62, 0.6);
key(38.6, at(8, 0.1, 724, 6.0), at(8, 0.15, 690, 8.6), 66, 0.6);
key(39.3, at(8, 0.3, 707, 8.6), at(8, 0.6, 686, 11), 66, 0.6);
key(39.95, at(8, 1.2, 712, 36), at(9, -2, 1100, 4), 58);
// 2 p.m. red sails
key(40.38, at(8, 7.45, 925, 40), at(9, -1.2, 1196, 7), 54);
key(40.8, at(9, -4.6, 1170, 30), at(9, -0.3, 1250, 9), 48);
key(41.8, at(9, -2.0, 1212, 9.5), at(9, 0.2, 1252, 10.5), 48);
key(42.7, at(9, 2.2, 1226, 14), at(9, 0.1, 1253, 9), 48);
// dive B: the sunken junk, the tunnels
key(43.7, at(9, 7.4, 1352, 7), at(9, 4.6, 1305, -30), 58, 0.7);
key(44.4, at(10, -7.3, 1330, -27), at(9, 5.2, 1296, -39), 58, 0.6);
key(45.3, at(10, -7.3, 1250, -33), at(9, 5.2, 1175, -42), 58, 0.6);
key(45.78, at(10, -7.4, 1140, 7), at(10, -4.4, 1070, -2), 57, 0.8);
key(46.0, at(10, -6.2, 1090, 6), at(10, -2.0, 1048, 4), 56, 0.8);
// 3 p.m. the shower and the rainbow
key(46.5, at(10, -3.8, 1036, 11), at(10, 1.5, 1048, 3), 56);
key(47.4, at(10, -1.0, 988, 52), aim(10, -1.0, 988, 52, 62, -13, 260), 60);
// 4 p.m. rooftop court, egg waffles
key(48.4, at(11, -4.2, 926, 36), at(11, -1.0, 916, 23), 50);
key(49.4, at(11, -0.4, 944, 27), at(11, 1.8, 934, 12), 52);
hold(50.4, 0.3, at(11, 2.55, 934.6, 6.3), at(11, 2.97, 928.6, 5.0), 48);
// 5 p.m. golden towers and the Peak Tram
key(51.8, at(12, -3.9, 522, 128), at(12, 0.05, 446, 108), 48);
key(53.0, at(12, -2.3, 372, 206), at(12, 0.9, 520, 108), 50);
key(54.1, at(12, -2.0, 322, 262), at(12, 3.0, 720, 110), 55);
// 6 p.m. sunset from the Peak
key(55.05, at(13, -4.3, 279, 283.2), at(12, -6.48, 500, 207), 55);
key(55.7, at(13, 3.0, 262, 285.4), aim(13, 3.0, 262, 285.4, 289, -7), 55);
key(57.2, at(13, 0.3, 266, 283.5), aim(13, 0.3, 266, 283.5, 284, -5), 55);
key(58.4, at(13, -0.6, 296, 292), aim(13, -0.6, 296, 292, 305, -13), 55);
// 7 p.m. towers light floor by floor
key(59.6, at(14, -4.4, 505, 232), at(14, 0.5, 900, 90), 52);
key(60.9, at(14, -0.6, 706, 168), at(14, 3.2, 960, 106), 52);
key(62.0, at(14, 3.6, 905, 126), at(14, 6.0, 1190, 30), 52);
// 8 p.m. the light show
key(63.3, at(15, -4.6, 1262, 54), at(15, -0.2, 900, 120), 55);
key(64.6, at(15, -0.4, 1346, 40), at(15, 0.2, 900, 148), 55);
key(65.8, at(15, 3.8, 1390, 38), at(15, 1.6, 1000, 105), 55);
// 9 p.m. night market
key(67.0, at(16, -0.7, 1556, 25), at(16, 0.0, 1646, 4), 52);
key(68.3, at(16, -0.02, 1620, 7.6), at(16, 0.02, 1668, 5.0), 54);
key(69.4, at(16, 0.05, 1660, 8.0), at(16, 0.3, 1706, 5.6), 54);
// 10 p.m. neon canyon
key(70.8, at(17, -0.12, 1786, 7.2), at(17, 0.0, 1706, 6.6), 55);
key(72.2, at(17, 0.0, 1732, 6.2), at(17, 0.05, 1660, 5.4), 55);
key(73.2, at(17, 0.5, 1662, 15), at(17, 4.5, 1490, 4), 54);
// 11 p.m. promenade, milk tea, the last ferry
key(74.55, at(18, -1.7, 1473.5, 6.9), at(18, -0.5, 1463.5, 4.6), 50);
key(75.3, at(18, -0.15, 1471, 6.2), at(18, 0.3, 1454, 4.2), 48);
hold(75.95, 0.22, at(18, 0.2, 1460.2, 5.0), at(18, 0.55, 1452.5, 4.15), 46);
key(76.8, at(18, 1.8, 1480, 6.4), at(18, 2.9, 1400, 3), 50);
// midnight: floors going dark, the shop cat
key(78.2, at(19, -4.2, 1508, 30), at(19, 2.0, 1640, 56), 52);
key(79.4, at(19, -0.12, 1569.4, 6.9), at(19, 0.32, 1580, 5.0), 44);
hold(80.35, 0.35, at(19, 0.29, 1577.55, 5.5), at(19, 0.357, 1580.4, 4.98), 40, 0.7);
// back out of the shop into the lane, then on
key(81.12, at(19, 0.62, 1570.5, 6.2), at(19, 2.6, 1590, 5.4), 48);
// 1 a.m. noodles
key(82.2, at(20, -2.2, 1672, 8.0), at(20, 0.0, 1699, 5.4), 50);
key(83.4, at(20, -0.08, 1692.2, 6.3), at(20, 0.15, 1700.8, 5.3), 48);
key(84.4, at(20, 1.3, 1682, 7.2), at(20, 3.0, 1600, 8), 52);
// 2 a.m. taxi rank and sleeping trams
key(85.8, at(21, -3.4, 1150, 58), at(21, 0.0, 905, 8), 50);
key(87.0, at(21, -1.8, 902, 8.6), at(21, 0.6, 884, 4.6), 52);
key(88.0, at(21, 0.7, 906, 14), at(21, 2.4, 920, 5.0), 52);
// 3 a.m. the sampan and the roosting kites
key(89.4, at(22, -2.7, 1197, 6.0), at(22, -0.95, 1179, 1.9), 46);
key(90.4, at(22, -1.5, 1185.5, 3.6), at(22, -0.9, 1178, 1.9), 46);
key(90.95, at(22, 4.9, 1040, 116), at(22, 2.4, 990, 112), 48);
hold(91.75, 0.28, at(22, 2.74, 971.5, 118.0), at(22, 2.2, 980.5, 116.2), 42);
key(92.55, at(22, 5.6, 985, 127), at(22, 7.6, 1200, 60), 50);
// 4 a.m. refuse trucks, bakers, fishermen, and away
key(93.4, at(23, -3.6, 2100, 13), at(23, -0.8, 2134, 4.8), 52);
key(94.6, at(23, -0.85, 2145.5, 7.8), at(23, -0.08, 2130, 4.5), 50);
key(95.6, at(23, 1.2, 2150, 11), at(23, 3.2, 2175, 2), 52);
key(96.9, [u(23, 5.0), 2760, 420], [u(23, 5.0), 1900, -20], 46, 1.2);
key(98.3, [358.5, 4300, 2020], [360, 520, -170], 38, 1.8);

K.sort((a, b) => a.t - b.t);

const RATE = 120;
const N = 100 * RATE;
let CACHE = null;

function pchip(ts, vs) { // monotone cubic Hermite on a periodic sequence
  const n = ts.length;
  const d = new Array(n), m = new Array(n);
  for (let i = 0; i < n; i++) d[i] = (vs[(i + 1) % n].v - vs[i].v) / (vs[(i + 1) % n].t - vs[i].t);
  for (let i = 0; i < n; i++) {
    const d0 = d[(i - 1 + n) % n], d1 = d[i];
    if (d0 * d1 <= 0) m[i] = 0;
    else {
      const h0 = vs[i].t - vs[(i - 1 + n) % n].t, h1 = vs[(i + 1) % n].t - vs[i].t;
      const H0 = h0 <= 0 ? h0 + 100 : h0, H1 = h1 <= 0 ? h1 + 100 : h1;
      const w1 = 2 * H1 + H0, w2 = H1 + 2 * H0;
      m[i] = (w1 + w2) / (w1 / d0 + w2 / d1);
    }
  }
  return m;
}

function track(get, trend = 0) {
  // monotone cubic through the keys themselves; `trend` is what one loop adds (360 degrees of clock),
  // removed only after interpolating so the result is periodic for smoothing
  const vs = K.map((k) => ({ t: k.t, v: get(k) }));
  const n = vs.length;
  const ext = [...vs, { t: 100 + vs[0].t, v: vs[0].v + trend * 100 }];
  const d = [];
  for (let i = 0; i < n; i++) d.push((ext[i + 1].v - ext[i].v) / (ext[i + 1].t - ext[i].t));
  const m = [];
  for (let i = 0; i < n; i++) {
    const d0 = d[(i - 1 + n) % n], d1 = d[i];
    if (d0 * d1 <= 0) { m.push(0); continue; }
    const h0 = i === 0 ? 100 + vs[0].t - vs[n - 1].t : vs[i].t - vs[i - 1].t;
    const h1 = ext[i + 1].t - ext[i].t;
    const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
    m.push((w1 + w2) / (w1 / d0 + w2 / d1));
  }
  m.push(m[0]);
  const out = new Float64Array(N);
  let i = 0;
  for (let s = 0; s < N; s++) {
    const t = s / RATE;
    while (i < n - 1 && t >= ext[i + 1].t) i++;
    const a = ext[i], b = ext[i + 1];
    const h = b.t - a.t, x = clamp((t - a.t) / h);
    const x2 = x * x, x3 = x2 * x;
    out[s] = (2 * x3 - 3 * x2 + 1) * a.v + (x3 - 2 * x2 + x) * h * m[i] + (-2 * x3 + 3 * x2) * b.v + (x3 - x2) * h * m[i + 1] - trend * t;
  }
  return out;
}

function smoothLoop(src, sigma) {
  // sigma per sample (seconds): periodic variable-width Gaussian
  const out = new Float64Array(N);
  for (let s = 0; s < N; s++) {
    const sg = sigma[s] * RATE;
    const R = Math.ceil(sg * 2.6);
    let sum = 0, w = 0;
    const step = Math.max(1, Math.floor(R / 48));
    for (let j = -R; j <= R; j += step) {
      const k = Math.exp(-0.5 * (j / sg) ** 2);
      sum += src[((s + j) % N + N) % N] * k;
      w += k;
    }
    out[s] = sum / w;
  }
  return out;
}

function build() {
  const sig = track((k) => 0.2 * k.sm);
  const sigS = smoothLoop(sig, new Float64Array(N).fill(0.3));
  const channels = {
    cu: smoothLoop(track((k) => k.cam[0], 3.6), sigS),
    cr: smoothLoop(track((k) => k.cam[1]), sigS),
    cy: smoothLoop(track((k) => k.cam[2]), sigS),
    tu: smoothLoop(track((k) => k.tgt[0], 3.6), sigS),
    tr: smoothLoop(track((k) => k.tgt[1]), sigS),
    ty: smoothLoop(track((k) => k.tgt[2]), sigS),
    fov: smoothLoop(track((k) => k.fov), new Float64Array(N).fill(0.4)),
  };
  CACHE = channels;
  return channels;
}

function sample(arr, t) {
  const x = ((t % 100) + 100) % 100 * RATE;
  const i = Math.floor(x), f = x - i;
  const p0 = arr[(i - 1 + N) % N], p1 = arr[i % N], p2 = arr[(i + 1) % N], p3 = arr[(i + 2) % N];
  // Catmull-Rom between dense samples
  return p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
}

export function filmPose(t) {
  const c = CACHE || build();
  const tt = ((t % 100) + 100) % 100;
  const cu = sample(c.cu, tt) + 3.6 * tt, tu = sample(c.tu, tt) + 3.6 * tt;
  const cr = sample(c.cr, tt), cy = sample(c.cy, tt), tr = sample(c.tr, tt), ty = sample(c.ty, tt);
  const pos = unrolledToWorld(cu, cr, cy, tt);
  const tgt = unrolledToWorld(tu, tr, ty, tt);
  return { pos, tgt, fov: sample(c.fov, tt), cu, cr, cy, tu, tr, ty };
}

// horizon stays level, with a gentle bank into turns
export function filmRoll(t) {
  const h = 0.25;
  const heading = (tt) => { const p = filmPose(tt); return Math.atan2(p.tgt[0] - p.pos[0], -(p.tgt[2] - p.pos[2])); };
  let a = heading(t + h) - heading(t - h);
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  const rate = a / (2 * h);
  return clamp(rate * 0.055, -0.1, 0.1);
}

// where the film camera goes inside slice k (in the slice's own coordinates) between two times,
// so that thin things it would otherwise brush past can be left out
export function lensPath(k, t0, t1) {
  const out = [];
  for (let t = t0; t <= t1; t += 1 / 60) { const p = filmPose(t).pos; out.push(worldToLocal(k, p[0], p[1], p[2], t)); }
  return out;
}
export function lensDistance(path, x, y, z) {
  let d = Infinity;
  for (const c of path) d = Math.min(d, Math.hypot(c[0] - x, c[1] - y, c[2] - z));
  return d;
}

// samples for the city generator, so nothing is built where the camera flies or looks
let KEEP = null;
export function keepSamples() {
  if (KEEP) return KEEP;
  KEEP = Array.from({ length: 24 }, () => []);
  const add = (uu, r, y, margin) => {
    const kf = Math.floor((uu + 7.5) / 15);
    const phi = (uu - kf * 15) * D2R;
    const k = ((kf % 24) + 24) % 24;
    const s = [X(r, phi), y, Z(r, phi), margin];
    KEEP[k].push(s);
    // near a cut face the neighbouring wedge must keep clear too
    if (Math.abs(phi) > 5.5 * D2R) {
      const k2 = (k + (phi > 0 ? 1 : 23)) % 24;
      const p2 = phi - Math.sign(phi) * 15 * D2R;
      KEEP[k2].push([X(r, p2), y, Z(r, p2), margin]);
    }
  };
  for (let t = 3; t < 100; t += 1 / 30) {
    const p = filmPose(t);
    add(p.cu, p.cr, p.cy, 9);
    // the sightline to nearby subjects stays open
    const d = Math.hypot(p.tgt[0] - p.pos[0], p.tgt[1] - p.pos[1], p.tgt[2] - p.pos[2]);
    if (d < 240) {
      for (let s = 0.18; s <= 0.95; s += 3.2 / Math.max(d, 8)) {
        add(lerp(p.cu, p.tu, s), lerp(p.cr, p.tr, s), lerp(p.cy, p.ty, s), 2.4);
      }
    } else {
      for (let s = 0.02; s <= 0.16; s += 0.02) add(lerp(p.cu, p.tu, s), lerp(p.cr, p.tr, s), lerp(p.cy, p.ty, s), 6);
    }
  }
  return KEEP;
}

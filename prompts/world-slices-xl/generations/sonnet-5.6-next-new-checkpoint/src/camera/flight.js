// The 100 s drone take. The camera and the point it looks at each follow their keyframes
// smoothed by a Gaussian in time: infinitely differentiable, so velocity and acceleration
// are continuous throughout, and never overshooting, so the path cannot dive past a key.
import * as THREE from 'three';
import { offsetAt, FLIGHT_SECONDS } from '../config.js';

const HERO_WEDGE = { felucca: 1, elephants: 7 };
const AIM_SIGMA = 0.4, AIM_STEP = 0.12;

// positions are written as
//   ['W', x, y, z]             world space
//   [w, x, y, z]               wedge-local (x outward, z clockwise)
//   ['G', i, r, y, side]       in the gap clockwise of wedge i: radius along its midline
//   ['H', name, fwd, up, right] beside a moving subject
export function resolve(spec, t, heroes, out = new THREE.Vector3()) {
  const off = offsetAt(t);
  if (spec[0] === 'W') return out.set(spec[1], spec[2], spec[3]);
  if (spec[0] === 'G') {
    const [, i, r, y, side = 0] = spec;
    const b = (i + 0.5) * Math.PI / 4;
    const ux = Math.sin(b), uz = -Math.cos(b);
    const vx = Math.cos(b), vz = Math.sin(b);
    return out.set(ux * r + vx * side, y, uz * r + vz * side);
  }
  let w, x, y, z;
  if (spec[0] === 'H') {
    const [, name, fwd, up, right] = spec;
    const [hx, hy, hz, dx, dz] = heroes[name](t);
    const l = Math.hypot(dx, dz) || 1;
    w = HERO_WEDGE[name];
    x = hx + (dx / l) * fwd - (dz / l) * right;
    y = hy + up;
    z = hz + (dz / l) * fwd + (dx / l) * right;
  } else [w, x, y, z] = spec;
  const rot = Math.PI / 2 - w * Math.PI / 4;
  const c = Math.cos(rot), s = Math.sin(rot);
  const b = w * Math.PI / 4;
  return out.set(c * x + s * z + Math.sin(b) * off, y, -s * x + c * z - Math.cos(b) * off);
}

// natural cubic spline through (ts[i], vs[i]) for vectors of any width
export class Spline {
  constructor(ts, vs) {
    this.ts = ts;
    this.vs = vs;
    const n = ts.length, d = vs[0].length;
    this.m = vs.map(() => new Float64Array(d));
    const diag = new Float64Array(n), up = new Float64Array(n), rhs = new Float64Array(n);
    for (let k = 0; k < d; k++) {
      diag[0] = 1; up[0] = 0; rhs[0] = 0;
      for (let i = 1; i < n - 1; i++) {
        const h0 = ts[i] - ts[i - 1], h1 = ts[i + 1] - ts[i];
        const lower = h0, main = 2 * (h0 + h1);
        const r = 6 * ((vs[i + 1][k] - vs[i][k]) / h1 - (vs[i][k] - vs[i - 1][k]) / h0);
        const w = lower / diag[i - 1];
        diag[i] = main - w * up[i - 1];
        up[i] = h1;
        rhs[i] = r - w * rhs[i - 1];
      }
      this.m[n - 1][k] = 0;
      for (let i = n - 2; i >= 1; i--) this.m[i][k] = (rhs[i] - up[i] * this.m[i + 1][k]) / diag[i];
      this.m[0][k] = 0;
    }
  }
  segment(t) {
    const ts = this.ts;
    let lo = 0, hi = ts.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ts[mid] <= t) lo = mid; else hi = mid - 1;
    }
    return lo;
  }
  at(t, out = []) {
    const i = this.segment(t), ts = this.ts;
    const h = ts[i + 1] - ts[i];
    const a = (ts[i + 1] - t) / h, b = (t - ts[i]) / h;
    for (let k = 0; k < this.vs[0].length; k++) {
      out[k] = a * this.vs[i][k] + b * this.vs[i + 1][k]
        + ((a * a * a - a) * this.m[i][k] + (b * b * b - b) * this.m[i + 1][k]) * (h * h) / 6;
    }
    return out;
  }
  accel(t, out = []) {
    const i = this.segment(t), ts = this.ts;
    const h = ts[i + 1] - ts[i];
    const a = (ts[i + 1] - t) / h, b = (t - ts[i]) / h;
    for (let k = 0; k < this.vs[0].length; k++) out[k] = a * this.m[i][k] + b * this.m[i + 1][k];
    return out;
  }
}

// [time, camera, target, field of view]
export const KEYS = [
  // ---- opening: the whole disc, then down toward Japan ----
  [0.0, ['W', -1150, 2700, 4250], ['W', 0, -330, 120], 44],
  [2.4, ['W', -640, 1620, 2300], ['W', -20, -120, -560], 46],
  [4.7, ['W', -260, 560, 420], ['W', -30, 20, -1250], 50],
  [6.6, [0, 440, 50, -62], [0, 840, 22, 14], 55],
  // ---- Japan: skim the mirrored paddies, rise past the pagoda ----
  [7.7, [0, 505, 13, -50], [0, 810, 16, -10], 58],
  [8.6, [0, 552, 8.8, -45], [0, 800, 15, -2], 58],
  [10.4, [0, 652, 9.0, -30], [0, 800, 17, 14], 58],
  [11.9, [0, 736, 37, 14], [0, 960, 26, 96], 56],
  [13.5, [0, 928, 54, 164], [0, 1168, 58, 190], 55],
  [15.1, [0, 1100, 74, 246], [0, 1320, 72, 148], 55],
  [16.4, [0, 1066, 108, 350], [1, 600, 20, -330], 55],
  // ---- Egypt: low along the Nile, up to the Sphinx and pyramids ----
  [17.9, ['H', 'felucca', -19, 7, 13], ['H', 'felucca', 7, 2.5, 0], 55],
  [19.6, ['H', 'felucca', 4, 4.2, 13], ['H', 'felucca', 14, 2.8, -4], 55],
  [20.3, [1, 910, 34, -118], [1, 1200, 22, -92], 50],
  [21.1, [1, 1056, 31, -112], [1, 1250, 24, -86], 47],
  [22.5, [1, 1186, 34, -124], [1, 1256, 25, -82], 54],
  [23.9, [1, 1342, 96, -20], [1, 1660, 108, -60], 55],
  // ---- the gap between Egypt and Iceland ----
  [25.3, ['G', 1, 1540, 110, 2], ['G', 1, 1240, -22, 0], 58],
  [26.3, ['G', 1, 1374, 2, 10], ['G', 1, 1282, -28, -20], 56],
  [27.0, ['G', 1, 1306, -24, 10], ['G', 1, 1279, -27, -20], 47],
  [28.0, ['G', 1, 1292, -33, -6], ['G', 1, 1298, -37, 20], 62],
  [28.9, ['G', 1, 1318, 68, -11], ['G', 1, 1280, -30, 40], 60],
  [29.7, ['G', 1, 1396, 150, -6], [2, 1240, 40, -60], 56],
  // ---- Iceland: black beach, up beside the fall, the geyser ----
  [30.8, [2, 1510, 72, 80], [2, 1260, 20, 10], 55],
  [32.1, [2, 1372, 22, 166], [2, 1250, 22, -20], 55],
  [33.6, [2, 1264, 22, 6], [2, 1180, 42, -58], 55],
  [34.9, [2, 1222, 63, -22], [2, 1160, 66, -48], 58],
  [36.2, [2, 1146, 93, 8], [2, 1080, 93, 38], 56],
  // ---- Brazil: along Copacabana, up to the Christ ----
  [38.4, [3, 850, 72, 30], [3, 1160, 6, 22], 56],
  [39.4, [3, 975, 56, 28], [3, 1230, 6, 18], 57],
  [40.4, [3, 1130, 12, 26], [3, 1380, 8, 8], 58],
  [42.1, [3, 1440, 66, 22], [3, 1750, 120, -230], 56],
  [42.9, [3, 1576, 62, -102], [3, 1850, 240, -350], 56],
  [43.5, [3, 1650, 70, -178], [3, 1862, 296, -370], 55],
  [44.2, [3, 1752, 232, -264], [3, 1866, 316, -372], 50],
  [44.9, [3, 1794, 324, -422], [3, 1866, 313, -372], 50],
  [45.6, [3, 1824, 336, -458], [3, 1884, 292, -250], 54],
  [46.4, [3, 1792, 292, -258], [3, 1900, 150, 380], 56],
  // ---- the gap between Brazil and the United States ----
  [47.8, ['G', 3, 1646, 96, 6], ['G', 3, 1450, -24, -24], 58],
  [48.7, ['G', 3, 1560, -12, 10], ['G', 3, 1440, -20, -40], 62],
  [49.7, ['G', 3, 1470, -16, 12], ['G', 3, 1440, -18, -42], 62],
  [50.5, ['G', 3, 1382, 22, -4], ['G', 3, 1230, -40, 34], 60],
  [51.2, ['G', 3, 1348, 130, 0], ['W', 40, -120, 1420], 58],
  // ---- United States: down into the canyon, out past the watchtower ----
  [52.2, [4, 1266, 76, -52], [4, 1420, -160, 12], 56],
  [53.3, [4, 1344, -140, -26], [4, 1450, -180, 26], 60],
  [54.4, [4, 1424, -164, 14], [4, 1520, -172, 66], 60],
  [55.4, [4, 1496, -142, 50], [4, 1580, -120, 130], 58],
  [56.4, [4, 1478, -24, 138], [4, 1521, 48, 262], 54],
  [56.95, [4, 1465, 46, 192], [4, 1521, 54, 262], 54],
  [57.5, [4, 1440, 94, 268], [4, 1522, 54, 260], 52],
  [58.2, [4, 1340, 114, 460], [4, 1560, 30, 540], 55],
  // ---- India: down the reflecting pool to the Taj ----
  [59.2, [5, 1370, 82, -34], [5, 1700, 18, 0], 55],
  [60.3, [5, 1490, 60, -4], [5, 1860, 24, 0], 53],
  [61.1, [5, 1556, 44, 0], [5, 1900, 30, 0], 52],
  [61.9, [5, 1616, 10.4, 0], [5, 1900, 33, 0], 52],
  [62.9, [5, 1694, 9.8, 0], [5, 1904, 36, 0], 55],
  [63.9, [5, 1766, 13.5, 0], [5, 1910, 44, 0], 55],
  [65.0, [5, 1798, 46, 58], [5, 1904, 40, 0], 55],
  [66.2, [5, 1846, 98, 150], [5, 1904, 40, 8], 56],
  // ---- the gap between India and Australia ----
  [67.3, ['G', 5, 2108, 44, 0], ['G', 5, 2030, -24, 22], 60],
  [68.3, ['G', 5, 2078, -16, -6], ['G', 5, 2032, -23, 28], 62],
  [69.3, ['G', 5, 2020, -17, -5], ['G', 5, 1996, -22, 28], 62],
  [70.2, ['G', 5, 1950, 48, 0], ['G', 5, 1640, -4, 0], 58],
  // ---- Australia: beside the ferry, under the bridge, past the Opera House ----
  [71.0, [6, 1804, 62, -440], [6, 1770, 18, -190], 56],
  [72.2, [6, 1798, 16, -300], [6, 1768, 20, -140], 56],
  [73.8, [6, 1798, 14, -164], [6, 1740, 22, -16], 58],
  [75.3, [6, 1772, 24, 6], [6, 1648, 30, 118], 55],
  [76.8, [6, 1570, 152, -44], [6, 1150, 70, -20], 54],
  [78.0, [6, 1090, 62, -22], [6, 640, 34, 8], 54],
  [78.9, [6, 910, 28, 30], [6, 600, 36, -6], 54],
  [79.6, [6, 816, 40, 62], [6, 560, 46, -10], 54],
  // ---- Kenya: skim the crossing, climb past the balloon ----
  [80.9, [7, 920, 64, -76], [7, 1060, 4, 40], 55],
  [82.3, [7, 1268, 34, -60], [7, 1380, 4, 28], 57],
  [83.3, [7, 1334, 13, -28], [7, 1396, 8, 54], 58],
  [84.4, [7, 1356, 8.6, -2], [7, 1424, 17, 96], 58],
  [85.2, [7, 1412, 24, 78], [7, 1442, 32, 136], 58],
  [86.1, ['H', 'elephants', -36, 10, 34], ['H', 'elephants', -12, 1.5, 0], 46],
  [86.7, ['H', 'elephants', -28, 9, 32], ['H', 'elephants', -18, 1.5, 3], 44],
  [87.3, ['H', 'elephants', -22, 11, 30], ['H', 'elephants', -8, 1.5, 0], 46],
  [88.1, [7, 1450, 40, 320], [7, 1352, 6, 428], 55],
  // ---- down the gap to the core, through the embers ----
  [88.7, ['G', 7, 1285, 80, -8], ['G', 7, 1120, -30, -22], 60],
  [89.4, ['G', 7, 1220, -15, -5], ['G', 7, 1140, -18, -30], 62],
  [90.4, ['G', 7, 1070, -32, -4], ['G', 7, 1004, -36, 28], 62],
  [91.4, ['G', 7, 860, -62, 0], ['W', 0, -240, 0], 62],
  [92.6, ['G', 7, 520, -128, 0], ['W', 0, -310, 0], 60],
  [93.6, ['G', 7, 230, -150, 0], ['W', 0, -330, 0], 58],
  // ---- finale: up out of the gap, then back and away northward as the wedges part. The camera
  //      never passes over the core, where "level horizon" would spin the picture ----
  [94.6, ['W', -78, 30, -188], ['W', 0, -330, 0], 58],
  [95.8, ['W', -250, 620, -690], ['W', 0, -330, 20], 52],
  [97.6, ['W', -650, 1560, -2240], ['W', 0, -300, 40], 46],
  [100.0, ['W', -1120, 2480, -3900], ['W', 0, -330, -60], 44],
];

// standard normal density and distribution
const phi = (x) => 0.3989422804014327 * Math.exp(-0.5 * x * x);
function Phi(x) {
  const z = Math.abs(x) / Math.SQRT2;
  const k = 1 / (1 + 0.3275911 * z);
  const e = 1 - ((((1.061405429 * k - 1.453152027) * k + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-z * z);
  return x < 0 ? 0.5 * (1 - e) : 0.5 * (1 + e);
}

// keyframes joined by straight lines and convolved with a Gaussian, in closed form
export class SmoothPath {
  constructor(ts, vs, sigma = 0.5) {
    const n = ts.length;
    // run on past both ends at the end slopes, so the first and last keys are not flattened
    const ext = (a, b, t) => vs[a].map((v, k) => v + (vs[b][k] - v) / (ts[b] - ts[a]) * (t - ts[a]));
    this.ts = [ts[0] - 5, ...ts, ts[n - 1] + 5];
    this.vs = [ext(0, 1, ts[0] - 5), ...vs, ext(n - 2, n - 1, ts[n - 1] + 5)];
    this.sigma = sigma;
  }
  at(t, out = []) {
    const { ts, vs, sigma } = this;
    const dim = vs[0].length;
    for (let k = 0; k < dim; k++) out[k] = 0;
    let total = 0;
    for (let i = 0; i < ts.length - 1; i++) {
      const a = (ts[i] - t) / sigma, b = (ts[i + 1] - t) / sigma;
      if (b < -5 || a > 5) continue;
      const mass = Phi(b) - Phi(a);
      const moment = sigma * (phi(a) - phi(b));
      const span = ts[i + 1] - ts[i];
      for (let k = 0; k < dim; k++) {
        const slope = (vs[i + 1][k] - vs[i][k]) / span;
        out[k] += (vs[i][k] + slope * (t - ts[i])) * mass + slope * moment;
      }
      total += mass;
    }
    for (let k = 0; k < dim; k++) out[k] /= total;
    return out;
  }
}

export const PLACES = [[7.0, 'Japan'], [17.6, 'Egypt'], [30.6, 'Iceland'], [38.4, 'Brazil'], [51.8, 'United States'], [59.8, 'India'], [71.8, 'Australia'], [81.2, 'Kenya']];

export class Flight {
  constructor(heroes, keys = KEYS) {
    const ts = keys.map((k) => k[0]);
    const v = new THREE.Vector3();
    this.pos = new SmoothPath(ts, keys.map((k) => resolve(k[1], k[0], heroes, v).toArray()), 0.42);
    this.look = new SmoothPath(ts, keys.map((k) => resolve(k[2], k[0], heroes, v).toArray()), 0.5);
    this.fov = new SmoothPath(ts, keys.map((k) => [k[3]]), 0.6);
    this.p = [0, 0, 0];
    this.l = [0, 0, 0];
    this.f = [0];
    this.a = [0, 0, 0];
    this.b = [0, 0, 0];
  }

  // yaw and pitch at time u, each averaged under a second Gaussian: a fixed blend of smooth
  // functions, so still smooth, which spreads every pan out enough to read the subject
  aim(u) {
    let yaw = 0, pitch = 0, total = 0, last = null;
    for (let k = -7; k <= 7; k++) {
      const s = u + k * AIM_STEP;
      this.pos.at(s, this.a);
      this.look.at(s, this.b);
      const dx = this.b[0] - this.a[0], dy = this.b[1] - this.a[1], dz = this.b[2] - this.a[2];
      let h = Math.atan2(dx, dz);
      if (last !== null) h = last + Math.atan2(Math.sin(h - last), Math.cos(h - last));
      last = h;
      const w = Math.exp(-0.5 * (k * AIM_STEP / AIM_SIGMA) ** 2);
      yaw += w * h;
      pitch += w * Math.atan2(dy, Math.hypot(dx, dz));
      total += w;
    }
    return [yaw / total, pitch / total];
  }

  // set the camera for time t; the horizon stays level apart from a gentle bank into turns
  pose(t, camera) {
    const u = Math.min(FLIGHT_SECONDS, Math.max(0, t));
    const [yaw, pitch] = this.aim(u);
    this.pos.at(u, this.p);
    this.look.at(u, this.l);
    camera.position.set(this.p[0], this.p[1], this.p[2]);
    camera.up.set(0, 1, 0);
    const flat = Math.cos(pitch);
    camera.lookAt(this.p[0] + Math.sin(yaw) * flat, this.p[1] + Math.sin(pitch), this.p[2] + Math.cos(yaw) * flat);
    const dx = this.l[0] - this.p[0], dz = this.l[2] - this.p[2];
    const len = Math.hypot(dx, dz) || 1;
    const rx = -dz / len, rz = dx / len;
    // sideways acceleration over a short window
    const h = 0.4;
    this.pos.at(u - h, this.a);
    this.pos.at(u + h, this.b);
    const lateral = ((this.a[0] + this.b[0] - 2 * this.p[0]) * rx + (this.a[2] + this.b[2] - 2 * this.p[2]) * rz) / (h * h);
    camera.rotateZ(-Math.tanh(lateral / 160) * (9 * Math.PI / 180));
    camera.fov = this.fov.at(u, this.f)[0];
    camera.updateProjectionMatrix();
  }
}

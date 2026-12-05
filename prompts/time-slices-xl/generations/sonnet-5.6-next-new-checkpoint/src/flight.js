// ───────────────────────────────────────────────────────────────────────────
// The one-take flight: wide opening, a dive to the Cretaceous, then up the
// helix beside each waterfall, low along every river bend, past every year
// marker, and out to the whole spiral again.
//
// Keys are authored as [time, camera, target, fov] in the local metres of one
// slice, joined by a time-aware Catmull-Rom curve and then smoothed with a
// Gaussian, so velocity and acceleration stay continuous everywhere.
// Everything is a pure function of t.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { toWorld, DURATION, SLICE_CENTER } from './config.js';
import { clamp, lerp, smoothstep, DEG } from './util.js';

const RATE = 120; // path samples per second
const PAD = 1.5; // seconds sampled beyond each end

// a point on a circle around the whole spiral
const orbit = (azim, dist, y) => new THREE.Vector3(Math.sin(azim * DEG) * dist, y, Math.cos(azim * DEG) * dist);

// Key times below are authored on a plain eight-seconds-an-era grid; warp()
// maps them to screen time. The opening is tightened, and the time saved goes to
// three slow passes along cut faces (the climbs starting at PASSES).
const PASSES = [30.4, 46.4, 69.9];
const SAVED = 0.9, EXTRA = 0.3;
const FACE_EV = [0.16, 0.1, -0.17];
export const warp = (t) => (t < 7.6 ? (t * (7.6 - SAVED)) / 7.6 : t - SAVED + EXTRA * PASSES.filter((c) => t > c + 1.8).length);

function buildKeys(world) {
  const keys = [];
  // local key on slice i
  const K = (t, i, p, q, fov = 52, extra = {}) => keys.push({ t: warp(t), p: toWorld(i, ...p), q: toWorld(i, ...q), fov, ...extra });
  const W = (t, p, q, fov, extra = {}) => keys.push({ t: warp(t), p, q, fov, ...extra });
  const hp = (i) => world.slices[i].HP || 196;
  const spire = (world.slices[9].base || 193);

  // ── opening: the whole spiral, then down to the oldest slice ────────────
  const heart = new THREE.Vector3(0, 2300, 0);
  W(0.0, orbit(284, 10500, 5300), heart.clone(), 40);
  W(1.6, orbit(296, 10000, 5000), heart.clone().setY(2150), 40);
  W(3.2, orbit(336, 7600, 3500), toWorld(0, -100, 700, 0), 44);
  K(4.5, 0, [-1300, 560, 1500], [-450, 0, 150], 48);
  K(5.8, 0, [-1030, 170, 640], [-520, 10, 150], 52);

  // On the way to the next slice: from over the old one, eyes already on the
  // cut face and the fall we are about to climb.
  const bridge = (t, i, p = [430, 140, 610]) => {
    keys.push({ t, p: toWorld(i - 1, ...p), q: toWorld(i, -780, -110, 190), fov: 55 });
  };
  // A climb that first runs up the cut face at reading distance: D metres out,
  // from lowY to highY, beside the fall where the finds are packed.
  const facePass = (c, i, D, lowY, highY) => {
    const t = warp(c);
    const on = (deg, y, r) => [Math.cos(deg * DEG) * r, y, Math.sin(deg * DEG) * r];
    const at = (dt, p, q) => keys.push({ t: t + dt, p: toWorld(i, ...p), q: toWorld(i, ...q), fov: 50 });
    bridge(t - 0.85, i);
    at(0.3, on(161.5, lowY, 1000 + D), on(162.0, lowY + 1, 1000));
    at(1.0, on(162.35, (lowY + highY) / 2, 1000 + D * 0.96), on(162.85, (lowY + highY) / 2, 1000));
    at(1.7, on(163.2, highY, 1000 + D * 0.94), on(163.7, highY - 1, 1000));
    at(1.85 + EXTRA, [-985, 48, 232], [-760, 4, 225]);
  };
  // generic climb from the slice below, up beside the fall, over the rim
  const climb = (t, i, face) => {
    const look = face ? [-945, -120, 268] : [-990, -110, 180];
    const look2 = face ? [-940, 6, 262] : [-975, 6, 180];
    bridge(warp(t - 0.85), i);
    K(t + 0.0, i, [-1210, -300, 420], look, 56);
    K(t + 0.95, i, [-1120, -95, 345], look2, 56);
    K(t + 1.85, i, [-985, 48, 232], [-760, 4, 225], 56);
  };
  // sweep past the year: two keys, the numbers filling the frame
  const marker = (t, i, a = [-10, 66, 475], b = [150, 86, 540], fov = 50) => {
    K(t, i, a, [240, 52, 962], fov);
    K(t + 0.7, i, b, [300, 56, 950], fov);
  };

  // ── 66,000,000 BC: close on the kill, then the grazers ──────────────────
  K(7.6, 0, [-596, 10.5, 190], [-566, 3.5, 156], 52);
  K(9.5, 0, [-577, 8.5, 178], [-560, 4.0, 153], 54);
  K(10.5, 0, [-470, 24, 190], [-342, 4, 96], 55);
  marker(12.05, 0, [-170, 56, 400], [90, 80, 525]);

  // ── 20,000 BC: mammoths filing past the camp fires ──────────────────────
  climb(14.4, 1, true);
  K(17.3, 1, [-534, 12.5, 262], [-500, 3, 288], 52);
  K(19.1, 1, [-510, 9.5, 258], [-488, 3.5, 284], 54);
  marker(20.05, 1, [-90, 62, 480], [130, 84, 535]);

  // ── 2500 BC: over the roofs into the market ─────────────────────────────
  climb(22.4, 2, false);
  K(25.3, 2, [-18, 19, 184], [50, 2, 212], 55);
  K(26.9, 2, [33, 7.4, 196], [66, 1.8, 214], 56);
  marker(28.05, 2, [40, 56, 440], [150, 80, 520]);

  // ── AD 100: down into the amphitheatre's crowd ──────────────────────────
  facePass(30.4, 3, 42, -50, -21); // AD 100: three buried ages
  K(33.2, 3, [-540, 46, 384], [-556, 6, 450], 56);
  K(34.0, 3, [-546, 11.6, 430], [-553, 3.8, 447], 54);
  K(34.6, 3, [-539, 11, 431], [-555, 3.8, 448], 54);
  K(35.1, 3, [-513, 44, 416], [-420, 42, 390], 56);
  K(35.55, 3, [-390, 48, 400], [-240, 30, 262], 55);
  marker(36.25, 3, [-30, 66, 470], [140, 84, 535]);

  // ── 1350: the knights charging at each other ────────────────────────────
  climb(38.4, 4, false);
  K(41.1, 4, [-620, 9.6, 67], [-601, 4.0, 83], 52);
  K(42.8, 4, [-589, 8.6, 70], [-594, 3.9, 82], 55);
  marker(44.05, 4, [-80, 66, 470], [130, 90, 535], 52);

  // ── 1890: pacing the train over the viaduct ─────────────────────────────
  facePass(46.4, 5, 48, -68, -27); // 1890: five
  K(49.1, 5, [-438, 19, 184], [-394, 9, 132], 52);
  K(50.7, 5, [-406, 17, 140], [-362, 9, 92], 54);
  marker(52.05, 5, [-10, 70, 440], [140, 86, 530]);

  // ── 2025: among the towers, down the avenue ─────────────────────────────
  const H6 = hp(6);
  climb(54.4, 6, false);
  K(57.4, 6, [-560, 160, 70], [-150, H6 + 70, -400], 52);
  K(58.7, 6, [-244, H6 + 96, -262], [-100, H6 + 96, -386], 52);
  K(59.7, 6, [-123, H6 + 102.6, -339], [-97, H6 + 101.2, -384], 48);
  K(60.7, 6, [-106, H6 + 103.7, -359.2], [-87, H6 + 100.2, -383.5], 48);
  K(61.7, 6, [-34, H6 + 98, -346], [24, H6 + 60, -262], 56);
  K(62.7, 6, [36, H6 + 58, -240], [62, 80, -40], 58);
  K(63.7, 6, [62, 152, -124], [60, 20, 70], 58);
  K(64.7, 6, [61, 42, -2], [57, 6, 130], 58);
  K(65.7, 6, [58, 15.5, 80], [54, 6, 190], 60);
  K(66.7, 6, [55, 14.5, 150], [53, 6, 260], 60);
  marker(67.55, 6, [100, 80, 440], [180, 96, 530], 52);

  // ── 2200: beside the self-assembling tower, then the street ─────────────
  facePass(69.9, 7, 62, -100, -34); // 2200: seven
  K(72.2, 7, [-400, 92, 250], [-152, 100, 56], 52);
  K(73.2, 7, [-140, 118, 138], [-152, 108, 56], 52);
  K(74.0, 7, [-104, 112, 108], [-152, 108, 52], 54);
  K(75.1, 7, [6, 14, 132], [56, 3, 108], 56);
  K(75.9, 7, [28, 9, 123], [76, 2.5, 99], 58);
  // rise clear of the street's canopy before turning out to the year
  K(76.3, 7, [42, 34, 136], [150, 40, 420], 56);
  marker(76.95, 7, [90, 80, 420], [160, 90, 500], 52);

  // ── 4000: up to the lattice of the grown mountain ───────────────────────
  climb(79.3, 8, false);
  K(81.7, 8, [-420, 100, 220], [-40, 130, -300], 54);
  K(82.6, 8, [66, 106, -26], [-26, 96, -118], 56);
  K(83.4, 8, [36, 101, -56], [-34, 96, -116], 60);
  marker(84.15, 8, [90, 90, 330], [120, 100, 440], 52);

  // ── 10,000: the deer, the wall, the ruins, the spire ────────────────────
  climb(86.1, 9, false);
  K(88.6, 9, [-363, 5.6, 230], [-347, 1.3, 248], 48);
  K(89.3, 9, [-354.5, 5.4, 229.5], [-346.8, 1.2, 249], 49);
  K(90.0, 9, [-346, 5.0, 230], [-346, 1.2, 250], 50);
  // lift to read the year written in light, then drop to the rebuilding wall
  // (straight up out of the canopy first, then out toward the marker)
  K(90.32, 9, [-318, 52, 252], [-70, 66, 560], 46);
  K(90.7, 9, [-182, 70, 392], [228, 132, 946], 40);
  K(91.12, 9, [-126, 68, 410], [208, 132, 946], 39);
  K(91.7, 9, [-72, 16, 346], [-22, 8, 295], 56);
  K(92.1, 9, [-38, 14, 336], [16, 8, 300], 56);
  K(92.7, 9, [58, 40, 96], [72, 36, -110], 60);
  K(93.35, 9, [118, 86, -70], [20, 190, -360], 60);
  const sp = (t, h, rad, ang, lookUp, fov) => K(t, 9, [Math.cos(ang) * rad, spire + h, -420 + Math.sin(ang) * rad], [0, spire + h + lookUp, -420], fov);
  sp(94.05, 150, 86, 1.0, 80, 62);
  sp(94.85, 380, 36, 1.8, 130, 66);
  sp(95.65, 700, 28, 2.6, 150, 68);
  sp(96.45, 1010, 80, 3.1, 20, 62);
  // pull back until the whole staircase is in frame again
  // …turn back on the spire so it never leaves the frame empty…
  W(97.0, orbit(316, 3500, 5650), toWorld(9, 0, spire + 330, -420), 58);
  // …and sink while backing away, so the broken undersides come into view
  W(97.5, orbit(312, 4600, 6000), new THREE.Vector3(-300, 3300, 500), 52);
  W(98.7, orbit(303, 10000, 3000), heart.clone().setY(2950), 43);
  W(99.45, orbit(299, 12500, 1850), heart.clone().setY(2800), 40);
  W(100.0, orbit(297.5, 13300, 1550), heart.clone().setY(2760), 40);
  return keys;
}

// Hermite segment with tangents from the neighbouring keys (non-uniform time)
function curve(keys, get, t, out) {
  const n = keys.length;
  let i = 0;
  while (i < n - 2 && t >= keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1];
  const h = b.t - a.t;
  const u = (t - a.t) / h;
  const tangent = (k) => {
    const prev = keys[Math.max(k - 1, 0)], next = keys[Math.min(k + 1, n - 1)], cur = keys[k];
    const d0 = cur.t - prev.t, d1 = next.t - cur.t;
    const v0 = d0 > 0 ? get(cur).clone().sub(get(prev)).divideScalar(d0) : null;
    const v1 = d1 > 0 ? get(next).clone().sub(get(cur)).divideScalar(d1) : null;
    if (!v0) return v1.multiplyScalar(0.25);
    if (!v1) return v0.multiplyScalar(0.25);
    const m = v0.clone().multiplyScalar(d1).addScaledVector(v1, d0).divideScalar(d0 + d1);
    // keep a long fast leg from flinging a short slow one past its mark
    const cap = 2.2 * Math.min(v0.length(), v1.length()) + 6;
    if (m.length() > cap) m.setLength(cap);
    return m;
  };
  if (u < 0) return out.copy(get(a)).addScaledVector(tangent(i), t - a.t);
  if (u > 1) return out.copy(get(b)).addScaledVector(tangent(i + 1), t - b.t);
  const m0 = tangent(i).multiplyScalar(h), m1 = tangent(i + 1).multiplyScalar(h);
  const u2 = u * u, u3 = u2 * u;
  return out
    .copy(get(a))
    .multiplyScalar(2 * u3 - 3 * u2 + 1)
    .addScaledVector(m0, u3 - 2 * u2 + u)
    .addScaledVector(get(b), -2 * u3 + 3 * u2)
    .addScaledVector(m1, u3 - u2);
}

// Gaussian over a sample array; sigma(i) in samples
function smooth(src, sigma) {
  const n = src.length / 3;
  const out = new Float64Array(src.length);
  for (let i = 0; i < n; i++) {
    const s = sigma(i);
    const r = Math.ceil(s * 3);
    let x = 0, y = 0, z = 0, w = 0;
    for (let k = -r; k <= r; k++) {
      const j = Math.min(n - 1, Math.max(0, i + k));
      const g = Math.exp((-k * k) / (2 * s * s));
      x += src[j * 3] * g;
      y += src[j * 3 + 1] * g;
      z += src[j * 3 + 2] * g;
      w += g;
    }
    out[i * 3] = x / w;
    out[i * 3 + 1] = y / w;
    out[i * 3 + 2] = z / w;
  }
  return out;
}

export class Flight {
  constructor(world) {
    this.world = world;
    const keys = (this.keys = buildKeys(world));
    // heading and pitch for every key, heading unwrapped the short way round
    let prev = null;
    for (const k of keys) {
      const d = k.q.clone().sub(k.p).normalize();
      let yaw = Math.atan2(d.x, d.z);
      if (prev !== null) yaw = prev + Math.atan2(Math.sin(yaw - prev), Math.cos(yaw - prev));
      prev = yaw;
      k.a = new THREE.Vector3(yaw, Math.asin(clamp(d.y, -1, 1)), k.fov);
    }
    const n = (this.n = Math.round((DURATION + PAD * 2) * RATE) + 1);
    const pos = new Float64Array(n * 3), ang = new Float64Array(n * 3);
    const p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const tc = clamp(i / RATE - PAD, 0, DURATION);
      curve(keys, (k) => k.p, tc, p);
      pos.set([p.x, p.y, p.z], i * 3);
      curve(keys, (k) => k.a, tc, p);
      ang.set([p.x, clamp(p.y, -1.35, 1.45), p.z], i * 3);
    }
    // carry the ends on in a straight line so smoothing does not stall there
    const first = Math.round(PAD * RATE), last = Math.round((DURATION + PAD) * RATE);
    for (let c = 0; c < 3; c++) {
      const v0 = pos[(first + 6) * 3 + c] - pos[first * 3 + c], v1 = pos[last * 3 + c] - pos[(last - 6) * 3 + c];
      for (let i = 0; i < first; i++) pos[i * 3 + c] = pos[first * 3 + c] - (v0 / 6) * (first - i) * 0.5;
      for (let i = last + 1; i < n; i++) pos[i * 3 + c] = pos[last * 3 + c] + (v1 / 6) * (i - last) * 0.5;
    }
    const sig = (base) => () => base * RATE;
    this.pos = smooth(smooth(pos, sig(0.2)), sig(0.17));
    this.ang = smooth(smooth(ang, sig(0.24)), sig(0.2));
    // a gentle bank into the turns, from the sideways part of the acceleration
    const roll = new Float64Array(n * 3);
    const d = 0.25 * RATE;
    for (let i = d; i < n - d; i++) {
      const ax = this.pos[(i + d) * 3] - 2 * this.pos[i * 3] + this.pos[(i - d) * 3];
      const az = this.pos[(i + d) * 3 + 2] - 2 * this.pos[i * 3 + 2] + this.pos[(i - d) * 3 + 2];
      const yaw = this.ang[i * 3];
      const lateral = (ax * -Math.cos(yaw) + az * Math.sin(yaw)) / (0.25 * 0.25);
      roll[i * 3] = clamp(lateral * 0.00035, -0.11, 0.11);
    }
    this.roll = smooth(roll, sig(0.45));
  }

  sample(a, t, out) {
    const f = (t + PAD) * RATE;
    const i = Math.min(this.n - 3, Math.max(1, Math.floor(f)));
    const u = f - i;
    const c = [0, 1, 2].map((k) => {
      const p0 = a[(i - 1) * 3 + k], p1 = a[i * 3 + k], p2 = a[(i + 1) * 3 + k], p3 = a[(i + 2) * 3 + k];
      return p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0)));
    });
    return out.set(c[0], c[1], c[2]);
  }

  at(t) {
    const tc = clamp(t, 0, DURATION);
    const position = this.sample(this.pos, tc, new THREE.Vector3());
    const a = this.sample(this.ang, tc, new THREE.Vector3());
    const yaw = a.x, pitch = a.y, fov = a.z;
    const target = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(100).add(position);
    // the horizon comes dead level for the last look at the whole spiral
    const roll = this.sample(this.roll, tc, new THREE.Vector3()).x * (1 - smoothstep(97.4, 99.1, tc));
    // distance from the nearest slab decides the near plane
    let clear = 1e9;
    for (let i = 0; i < SLICE_CENTER.length; i++) clear = Math.min(clear, position.distanceTo(SLICE_CENTER[i]) - 1100);
    const near = clear > 1500 ? 6 : clear > 200 ? 2 : 0.4;
    // open the aperture a little under the old forest canopy
    let exposure = 1 + 0.1 * smoothstep(88, 90, tc) * (1 - smoothstep(93, 94.5, tc));
    // meter each cut face as it is read: the first two lie in shadow, the
    // 2200 one takes the low sun square on
    PASSES.forEach((c, n) => {
      const u = tc - warp(c);
      exposure += FACE_EV[n] * smoothstep(-0.4, 0.4, u) * (1 - smoothstep(1.5, 2.1, u));
    });
    // shutter: crisp while the camera is slow enough to be read, a little
    // longer on the fast legs between eras
    const speed = this.sample(this.pos, Math.min(tc + 0.05, DURATION), new THREE.Vector3()).distanceTo(this.sample(this.pos, Math.max(tc - 0.05, 0), new THREE.Vector3())) * 10;
    const motion = lerp(0.085, 0.2, smoothstep(45, 230, speed));
    return { position, target, fov, near, roll, exposure, motion };
  }
}

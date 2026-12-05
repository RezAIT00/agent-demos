// ───────────────────────────────────────────────────────────────────────────
// 10,000. The forest has taken it all back. Deer drink at a glass-clear river;
// the great arcology is a ring of mossed stumps and broken ribs; dormant
// swarms still glimmer on the stones and, here and there, rebuild a wall.
// On the hill a single seamless spire, and nothing to say what it is.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GM, OCC } from '../ground.js';
import { M } from '../mesh.js';
import { LEAF } from '../textures.js';
import { P } from '../particles.js';
import { groundCover } from '../flora.js';
import { Creature } from '../rigs.js';
import { quadruped, quadWalk, quadGraze, quadStand, BEASTS } from '../models.js';
import { RIVER, riverDist, riverHalfWidth } from '../landform.js';
import { localFall } from '../water.js';
import { swarm, SW } from '../swarm.js';
import { TAU, PI, clamp, lerp, smoothstep, fbm2, fbm3, rng, distSeg } from '../util.js';
import { fleet, mover, flock, rocks, pebbles, logs, propSet, bank, rockGeo } from './common.js';
import { loft, vines } from './future_kit.js';

const CZ = -420;
export const SPIRE_H = 1380;
const dist = (x, z) => Math.hypot(x, z - CZ);
const polar = (th, r, y) => [Math.cos(th) * r, y, CZ + Math.sin(th) * r];
// the open ride the old forest leaves: from the wall, up past the terraces
const RIDE = [[-60, 345], [-10, 270], [30, 170], [58, 80], [96, -2], [142, -58], [168, -96], [112, -72], [58, -66], [0, -62], [-40, -96]];
const rideDist = (x, z) => {
  let d = 1e9;
  for (let i = 0; i < RIDE.length - 1; i++) d = Math.min(d, distSeg(x, z, RIDE[i][0], RIDE[i][1], RIDE[i + 1][0], RIDE[i + 1][1]));
  return d;
};

export default {
  label: '10000',
  baseMat: GM.FOREST,
  water: 'crystal',
  terrain: { rockEdge: [0.3, 0.52] },

  shape(S) {
    const g = S.ground;
    S.hillTop = g.height(0, CZ);
    S.base = S.hillTop - 3;
    g.flattenCircle(0, CZ, 62, S.base, 40);
    // the spring's stream: a stony notch down the south face to the river
    S.stream = [[8, -352], [20, -300], [-4, -240], [18, -176], [-14, -104], [-48, -36], [-30, 40], [-62, 120], [-44, 210], [-86, 270], [-122, 306]];
    const line = g.gradeAlong(S.stream, 3.6, 7, 10, -1.3);
    S.streamProfile = line.profile;
    S.streamLine = line.line;
    g.markLine(S.stream, 6, OCC.WATER);
    g.paintLine(GM.GRAVEL, S.stream, 7, 1);
    // meadows by the water
    S.meadows = [[-300, 190, 70], [-175, 288, 56], [48, 380, 62], [262, 462, 60], [-470, 150, 55], [-190, 470, 66], [380, 300, 55]];
    for (const [x, z, r] of S.meadows) g.paintBlob(GM.GRASS, x, z, r, 1);
    g.paintFn(GM.GRASS, (x, z) => { const e = riverDist(x, z).edge; return e > 1 && e < 11 ? 0.75 : 0; });
    g.paintFn(GM.BIOMOSS, (x, z) => {
      const d = dist(x, z);
      if (riverDist(x, z).edge < 4) return 0;
      const n = fbm2(x / 60 + 17, z / 60, 3);
      return d < 120 ? 0.9 : d < 440 && n > 0.05 ? clamp((n - 0.05) * 4, 0, 0.9) : n > 0.28 ? 0.7 : 0;
    });
    g.paintFn(GM.MOSS, (x, z) => (fbm2(x / 37 + 3, z / 37 + 9, 3) > 0.17 && riverDist(x, z).edge > 6 ? 0.85 : 0));
    g.scatterBlobs && g.scatterBlobs(GM.MARBLE, 0, 0, 0, 0);
  },

  build(S) {
    S.box.max.y = S.base + SPIRE_H + 120;
    const F = S.flora;
    F.define('oakA', 'broad', { h: 23, leaf: 0x76a448, trunk: 0.32 }, { variants: 3 });
    F.define('oakB', 'broad', { h: 16, leaf: 0x98bc52 }, { variants: 3 });
    F.define('lime', 'broad', { h: 19, leaf: 0xacca64 });
    F.define('elder', 'giant', { h: 46, leaf: 0x80ac54 }, { variants: 2 });
    F.define('fir', 'conifer', { h: 28, leaf: 0x6a9458 }, { variants: 3 });
    F.define('birch', 'birch', { h: 15, leaf: 0xa8c060 });
    F.define('willow', 'willow', { h: 13, leaf: 0x9cbc60 });
    F.define('sapling', 'broad', { h: 6, leaf: 0x9ab858 });
    F.define('snag', 'snag', { h: 13 });
    F.define('shrub', 'shrub', { h: 1.8, leaf: 0x6c9642 });
    F.define('ferns', 'ferns', { h: 1.1, leaf: 0x8cbc4e });
    F.define('grass', 'clump', { h: 0.8, cell: LEAF.GRASS, leaf: 0xa8c460, aspect: 0.9, spread: 0.5 }, { cast: false });
    F.define('reed', 'clump', { h: 1.7, cell: LEAF.REED, leaf: 0xb0b470, aspect: 0.5, spread: 0.9 }, { band: 'mid' });
    F.define('lily', 'lily', { h: 0.2, leaf: 0x5c8c3c }, { band: 'mid' });
    F.define('bloom', 'flowers', { h: 0.5, leaf: 0xf0e8ff }, { band: 'small' });
    F.define('glowbloom', 'flowers', { h: 0.6, leaf: 0x80ffe0 }, { band: 'small', glow: 0x20c8a0 });
    F.define('glowfern', 'ferns', { h: 1.0, leaf: 0x70b0a0 }, { glow: 0x1870c0 });

    ruins(S);
    spire(S);
    rings(S);
    stones(S);
    spring(S);
    wall(S);
    lanterns(S);
    animals(S);
    water(S);
    forest(S);
    air(S);
  },
};

// ── the ruins of the grown mountain ───────────────────────────────────────
function slabArc(S, R, y, th0, th1, depth, seed) {
  const mb = S.mb;
  const r = rng(9100 + seed);
  const n = Math.max(10, Math.round(((th1 - th0) * R) / 5));
  const jag = (i) => (i === 0 || i === n ? 0.35 : 1) * (1 + 0.07 * Math.sin(i * 1.7 + seed) + 0.04 * Math.sin(i * 4.1));
  // petal-like scallops along the lip, and a slow sag
  const petal = (i) => Math.abs(Math.sin(i * 0.42 + seed * 0.7));
  const sag = (i) => -1.5 * Math.abs(Math.sin(i * 0.17 + seed)) - (i === 0 || i === n ? 0.9 : 0);
  const prof = [[-depth, -7], [-depth * 0.45, -3.6], [-2.6, -1.6], [0, -0.3], [0.2, 0.7], [-0.7, 1.2], [-depth, 1.1]];
  const rings_ = prof.map(([dr, dy], k) => Array.from({ length: n + 1 }, (_, i) => {
    const lip = k >= 2 && k <= 5 ? petal(i) * 3.2 - 1.4 : 0;
    return polar(th0 + ((th1 - th0) * i) / n, R + dr * jag(i) + lip, y + dy + sag(i) * (k === 0 ? 0.3 : 1) - (k === 2 || k === 3 ? petal(i) * 0.9 : 0));
  }));
  for (let k = 0; k < rings_.length - 1; k++) {
    if (k < 3) mb.set(M.MOSSY, 0x9a9c88);
    else if (k === 3) mb.set(M.NANOWHITE, 0x848c80, 1);
    else if (k === 4) mb.set(M.MOSSY, 0x889074);
    else mb.set(M.LEAFY, 0x3a5c28);
    const A = rings_[k], B = rings_[k + 1];
    for (let i = 0; i < n; i++) mb.quad(A[i + 1], A[i], B[i], B[i + 1], [[(i + 1) * 5, k * 3], [i * 5, k * 3], [i * 5, k * 3 + 3], [(i + 1) * 5, k * 3 + 3]]);
  }
  // broken ends
  for (const [i, flip] of [[0, false], [n, true]]) {
    const f = rings_.map((row) => row[i]);
    mb.set(M.ROCK, 0x8a887c);
    for (let k = 1; k < f.length - 1; k++) {
      if (flip) mb.tri(f[0], f[k], f[k + 1]);
      else mb.tri(f[0], f[k + 1], f[k]);
    }
    mb.set(M.NANOWHITE, 0xd0d8d0, 1);
    for (let k = 0; k < 6; k++) {
      const th = i === 0 ? th0 : th1, dir = i === 0 ? -1 : 1;
      const base = polar(th, R - r() * depth * 0.8, y - r.range(0.5, 3.5));
      mb.tube([base, polar(th + dir * r.range(0.003, 0.012), R - r() * depth, base[1] - r.range(0, 2))], (t) => 0.22 - t * 0.17, 5, false);
    }
  }
  // gallery columns, some fallen
  for (let i = 1; i < n; i += 3) {
    const th = th0 + ((th1 - th0) * i) / n;
    const top = polar(th, R - 5, y - 2.2);
    const gx = top[0], gz = top[2];
    const gy = S.ground.height(gx, gz);
    if (y - gy < 4) continue;
    mb.set(M.MOSSY, 0x8c9078);
    if (r() < 0.8) {
      const mid = polar(th, R - 5.4, lerp(gy, y, 0.55));
      mb.tube([[gx, gy - 1.5, gz], polar(th + 0.002, R - 5.8, lerp(gy, y, 0.3)), mid, top], (t) => 1.25 - t * 0.55, 9, false);
      mb.tube([mid, polar(th + 0.014, R - 2.4, y - 1.8)], (t) => 0.6 - t * 0.25, 7, false);
      mb.tube([mid, polar(th - 0.014, R - 10, y - 4.4)], (t) => 0.6 - t * 0.25, 7, false);
    } else {
      mb.tube([[gx, gy - 1, gz], [gx + 0.4, gy + (y - gy) * 0.38, gz]], (t) => 1.3 - t * 0.5, 9, true);
      const a = r() * TAU;
      mb.tube([[gx + Math.cos(a) * 3, gy + 0.6, gz + Math.sin(a) * 3], [gx + Math.cos(a) * 14, S.ground.height(gx + Math.cos(a) * 14, gz + Math.sin(a) * 14) + 0.7, gz + Math.sin(a) * 14]], 0.9, 9, true);
    }
  }
  // arches of the old openings, before and behind
  for (let i = 2; i < n - 1; i += 2) {
    const th = th0 + ((th1 - th0) * i) / n;
    const front = i % 4 !== 0;
    const [x, , z] = polar(th, front ? R - 3.2 : R - depth + 1, 0);
    const gy = S.ground.height(x, z);
    const h = y - gy - 2.2;
    if (h < 5 || r() < (front ? 0.45 : 0.25)) continue;
    ruinArch(S, x, gy, z, PI / 2 - th, Math.min(8, 4 + r() * 4), h * (front ? r.range(0.55, 0.9) : r.range(0.7, 1.0)), seed + i);
  }
  // broken stretches of the old gallery wall, with pointed windows
  for (let i = 3; i < n - 3; i += 5) {
    if (r() < 0.35) continue;
    const th = th0 + ((th1 - th0) * i) / n;
    const [x, , z] = polar(th, R - depth * 0.62, 0);
    const gy = S.ground.height(x, z) - 0.5;
    const h = Math.min(y - gy - 3, r.range(4, 13));
    if (h < 3) continue;
    gableWall(mb, r, x, gy, z, PI / 2 - th, r.range(7, 12), h);
  }
  // fins of the old parapet still standing along the top
  for (let i = 1; i < n; i += 2) {
    if (r() < 0.5) continue;
    const th = th0 + ((th1 - th0) * i) / n;
    const h = r.range(1.4, 5.5), lean = r.range(-1.2, 0.6);
    const base = polar(th, R - 0.9, y + 0.9 + sag(i)), tip = polar(th + r.range(-0.008, 0.008), R - 0.9 + lean, y + 0.9 + sag(i) + h);
    mb.set(M.MOSSY, 0x9ca090);
    mb.tube([base, [(base[0] + tip[0]) / 2, lerp(base[1], tip[1], 0.6), (base[2] + tip[2]) / 2], tip], (t) => 0.55 * (1 - t * 0.85), 7, false);
    if (r() < 0.5) {
      mb.set(M.NANOWHITE, 0xaab4aa, 1);
      mb.tube([tip, polar(th + 5.5 / R, R - 0.9, y + 0.9 + sag(i) + h * 0.45)], (t) => 0.16 * (1 - t * 0.7), 5, false);
    }
  }
  // roots that have poured over the lip and found the ground
  for (let i = 2; i < n - 1; i += 6) {
    const th = th0 + ((th1 - th0) * (i + r())) / n;
    const [ex, , ez] = polar(th, R + r.range(1.5, 4), 0);
    const gy = S.ground.height(ex, ez);
    if (y - gy < 4) continue;
    for (let k = 0; k < 3; k++) {
      const o = (k - 1) * 0.8 / R;
      const rad = r.range(0.18, 0.5);
      mb.set(M.BARK, 0x5a4a36, 55);
      mb.tube([polar(th + o, R - 3.5, y + 1.2), polar(th + o * 1.2, R + 0.9, y + 0.8), polar(th + o * 1.6, R + 1.2 + r.range(-0.4, 1), lerp(y, gy, 0.45)), polar(th + o * 3, R + r.range(1, 5), gy - 0.4)], (t) => rad * (1.25 - t * 0.6), 6, false);
    }
    S.flora.add(r.pick(['oakB', 'sapling', 'birch']), ...[polar(th, R - 3.8, 0)[0], polar(th, R - 3.8, 0)[2]], r.range(0.6, 1.0), r() * TAU, y + 0.8);
  }
  // trees rooted on the slab, vines off its edge
  for (let i = 0; i < n; i += 1) {
    const th = th0 + ((th1 - th0) * (i + 0.5)) / n;
    if (r() < 0.75) {
      const [x, , z] = polar(th, R - r.range(2, depth - 2), 0);
      S.flora.add(r.pick(['sapling', 'sapling', 'birch', 'oakB', 'fir']), x, z, r.range(0.4, 0.8), r() * TAU, y + 0.9);
    }
    for (let k = 0; k < 3; k++) {
      const [x, , z] = polar(th, R - r.range(1, depth - 1), 0);
      S.flora.add(k ? 'ferns' : r() < 0.4 ? 'glowfern' : 'shrub', x, z, r.range(0.7, 1.4), r() * TAU, y + 1.0);
    }
    mb.detail(1);
    const [x, , z] = polar(th, R + 0.1, 0);
    if (r() < 0.85) vines(mb, x, y + 0.5, z, r.range(2.5, 11), seed * 3 + i, [Math.cos(th), Math.sin(th)]);
    mb.detail(0);
  }
}

// a length of wall left standing, jagged along the top, with a pointed window
function gableWall(mb, r, x, y, z, yaw, w, h) {
  mb.push(x, y, z, yaw);
  mb.set(M.MOSSY, r.pick([0x949884, 0xa2a692, 0x888e78]));
  const cols = Math.max(4, Math.round(w / 1.2));
  const cw = w / cols;
  for (let i = 0; i < cols; i++) {
    const u = -w / 2 + (i + 0.5) * cw;
    const top = h * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.9 + w))) * (1 - Math.abs(u / w) * 0.5);
    const window = Math.abs(u) < w * 0.17 && top > 4.2;
    if (!window) mb.box(u, 0, 0, cw * 1.02, top, 0.9);
    else {
      mb.box(u, 0, 0, cw * 1.02, 1.1, 0.9);
      const head = 3.4 + (1 - Math.abs(u) / (w * 0.17)) * 0.9;
      if (top > head) mb.box(u, head, 0, cw * 1.02, top - head, 0.9);
    }
  }
  mb.set(M.NANOWHITE, 0x9aa69c, 1);
  mb.tube([[-w * 0.19, 1.1, 0.5], [-w * 0.17, 3.3, 0.5], [0, 4.4, 0.5], [w * 0.17, 3.3, 0.5], [w * 0.19, 1.1, 0.5]], 0.13, 5, false);
  mb.set(M.ROCK, 0x8a887c);
  for (let k = 0; k < 6; k++) mb.ellipsoid(r.range(-w, w) * 0.55, 0.15, r.range(0.7, 2.6) * r.sign(), r.range(0.3, 0.9), r.range(0.2, 0.5), r.range(0.3, 0.8), 7, 4);
  mb.detail(1);
  for (let k = 0; k < 3; k++) vines(mb, r.range(-w, w) * 0.4, h * r.range(0.35, 0.6), 0.5, r.range(1.5, 3.5), (r() * 999) | 0, [0, 1]);
  mb.detail(0);
  mb.pop();
}

// a pointed arch of old stone, partly broken, hung with growth
function ruinArch(S, x, y, z, yaw, w, h, seed) {
  const mb = S.mb;
  const r = rng(9300 + seed);
  mb.push(x, y, z, yaw);
  const broken = r() < 0.4;
  const pts = [];
  const n = 14;
  pts.push([-w / 2, -1]);
  for (let i = 0; i <= n; i++) {
    const a = PI - (i / n) * PI;
    pts.push([Math.cos(a) * (w / 2), h - w * 0.62 + Math.pow(Math.sin(a), 0.8) * w * 0.62]);
  }
  pts.push([w / 2, -1]);
  const use = broken ? pts.slice(0, 6 + r.int(0, 5)) : pts;
  mb.set(M.MOSSY, 0xa4a690);
  mb.tube(use.map(([px, py]) => [px, py, 0]), 0.55, 8, true);
  mb.set(M.NANOWHITE, 0xc8d0c4, 1);
  mb.tube(use.map(([px, py]) => [px * 0.94, py * 0.985, 0.35]), 0.12, 5, false);
  mb.set(M.MOSSY, 0x8c8e78);
  if (broken) mb.tube([[w / 2, -1, 0], [w / 2, h * r.range(0.25, 0.6), 0]], 0.6, 8, true);
  mb.detail(1);
  for (let i = 3; i < use.length - 2; i += 2) if (r() < 0.6) vines(mb, use[i][0], use[i][1] - 0.2, 0.2, r.range(1.2, 4.5), seed + i, [0, 1]);
  mb.set(M.ROCK, 0x8c8a7c);
  for (let k = 0; k < 7; k++) mb.ellipsoid(r.range(-w, w) * 0.7, 0.2, r.range(-2.5, 2.5), r.range(0.3, 1.1), r.range(0.2, 0.7), r.range(0.3, 1.0), 7, 5);
  mb.detail(0);
  mb.pop();
}

function ruins(S) {
  const mb = S.mb;
  const g = S.ground;
  const r = rng(10010);
  const hAt = (th, R) => { const [x, , z] = polar(th, R, 0); return g.height(x, z); };
  // what is left of the terraces
  const arcs = [
    [392, 0.55, 1.2, 15], [386, 1.52, 2.02, 18], [398, 2.4, 2.95, 12], [396, -0.2, 0.32, 14], [390, 3.45, 4.1, 12],
    [318, 1.05, 1.62, 22], [322, 2.1, 2.55, 16], [312, 0.2, 0.62, 20], [316, 4.9, 5.5, 14],
    [236, 1.4, 2.0, 18], [240, 0.5, 0.95, 16], [232, 2.8, 3.5, 16],
    [150, 1.65, 2.3, 14], [156, 0.4, 0.9, 12], [146, 4.0, 4.7, 12],
  ];
  S.ruinSpots = [];
  arcs.forEach(([R, a, b, depth], i) => {
    const mid = (a + b) / 2;
    const y = Math.max(hAt(mid, R) + 11 + (i % 4) * 4, hAt(mid, R - depth) + 3);
    // each terrace broke into pieces that settled differently
    const cut = a + (b - a) * (0.36 + 0.3 * r());
    const gap = r.range(5, 11) / R;
    const pieces = [[a, cut - gap / 2, y], [cut + gap / 2, b, y - r.range(1.5, 6)]];
    pieces.forEach(([p0, p1, py], j) => {
      if (p1 - p0 < 16 / R) return;
      const yy = Math.max(py, hAt((p0 + p1) / 2, R) + 6);
      slabArc(S, R, yy, p0, p1, depth, i * 7 + 1 + j * 31);
      for (let th = p0; th <= p1; th += 8 / R) {
        const [x, , z] = polar(th, R - depth / 2, 0);
        g.markCircle(x, z, depth * 0.5, OCC.KEEP);
        S.ruinSpots.push([x, yy, z, depth, th, R]);
      }
    });
    // rubble where the gap fell
    const [gx, , gz] = polar(cut, R - depth * 0.4, 0);
    for (let k = 0; k < 11; k++) {
      const x = gx + r.range(-7, 7), z = gz + r.range(-7, 7), s = r.range(0.8, 3.4);
      mb.set(k % 3 ? M.MOSSY : M.ROCK, k % 3 ? 0x8e9482 : 0x88867a);
      mb.push(x, g.height(x, z) - s * 0.25, z, r() * TAU, r.range(-0.6, 0.6), r.range(-0.6, 0.6));
      mb.box(0, 0, 0, s * r.range(1, 2.2), s * r.range(0.5, 1), s * r.range(0.8, 1.4));
      mb.pop();
    }
    // the great trees that have swallowed it
    for (let k = 0; k < 5; k++) {
      const th = r.range(a, b);
      const [x, , z] = polar(th, R + r.range(5, 17), 0);
      if (g.free(x, z, OCC.WATER | OCC.BUILD) && rideDist(x, z) > 24) S.flora.add(k ? r.pick(['oakA', 'lime', 'oakB']) : 'elder', x, z, k ? r.range(0.7, 1.05) : r.range(0.55, 0.8), r() * TAU);
    }
    S.light(...[polar(mid, R - 4, 0)[0], polar(mid, R - 4, 0)[2]], 26, 0x70ffd8, 0.14, 0);
  });
  // broken ribs, still reaching
  const ribTop = [210, 96, 160, 68, 242, 120, 84, 186, 132, 58, 220, 104];
  const envelope = (y) => lerp(392, 70, smoothstep(0, 300, y) * 0.55 + (y / 300) * 0.45);
  S.ribs = [];
  for (let k = 0; k < 12; k++) {
    const th0 = (k / 12) * TAU + 0.13;
    const top = S.base * 0 + ribTop[k] + 40;
    const gy = hAt(th0, 400);
    const pts = [];
    for (let y = gy - 4; y <= top; y += 9) {
      const th = th0 + 0.2 * Math.sin(y / 105 + k * 0.7);
      pts.push(polar(th, envelope(y), y));
    }
    if (pts.length < 3) continue;
    const cut = Math.floor(pts.length * 0.62);
    mb.set(M.MOSSY, 0x969a86);
    mb.tube(pts.slice(0, cut + 1), (t) => 5.8 - t * 2.4, 11, false);
    mb.set(M.IRIDESCENT, 0x8c9890, 0, 0, 0.05);
    mb.tube(pts.slice(cut), (t) => 3.4 - t * 1.5, 10, true);
    // knuckles where each length was grown onto the last, and the creepers that
    // have since wound up them
    const radAt = (i) => (i <= cut ? 5.8 - (i / Math.max(1, cut)) * 2.4 : 3.4 - ((i - cut) / Math.max(1, pts.length - 1 - cut)) * 1.5);
    const along = (i, u) => [0, 1, 2].map((c) => lerp(pts[i][c], pts[i + 1][c], u));
    for (let i = 1; i < pts.length - 1; i += 2) {
      mb.set(M.MOSSY, 0x7a826c);
      mb.tube([along(i, -0.07), along(i, 0.07)], radAt(i) * 1.17, 11, true);
      mb.set(M.NANOWHITE, 0x9ca896, 1);
      mb.tube([along(i, 0.075), along(i, 0.105)], radAt(i) * 1.07, 11, false);
    }
    const creeper = [];
    const turns = Math.max(1, cut) * 7;
    for (let s = 0; s <= turns; s++) {
      const f = (s / turns) * cut, i = Math.min(pts.length - 2, Math.floor(f));
      const c = along(i, f - i), rad = radAt(f) + 0.2, a = s * 0.74 + k * 2.1;
      creeper.push([c[0] + Math.cos(a) * rad, c[1], c[2] + Math.sin(a) * rad]);
    }
    mb.set(M.BARK, 0x4c3e28, 55);
    mb.tube(creeper, 0.34, 5, false);
    for (let s = 2; s < creeper.length; s += 2) {
      const [x, y, z] = creeper[s];
      S.flora.add(r.pick(['ferns', 'shrub', 'ferns']), x, z, r.range(0.8, 1.7), r() * TAU, y - 0.5);
    }
    mb.set(M.NANOWHITE, 0xdce4da, 1);
    const end = pts[pts.length - 1], prev = pts[pts.length - 2];
    const dir = [end[0] - prev[0], end[1] - prev[1], end[2] - prev[2]];
    for (let j = 0; j < 7; j++) {
      const e = [end[0] + dir[0] * r.range(0.3, 1.4) + r.range(-3, 3), end[1] + dir[1] * r.range(0.3, 1.5), end[2] + dir[2] * r.range(0.3, 1.4) + r.range(-3, 3)];
      mb.tube([end, e], (t) => 0.42 - t * 0.36, 5, false);
    }
    mb.detail(1);
    pts.forEach((p, i) => {
      if (i % 2 || i > cut + 4) return;
      const [x, y, z] = p;
      const l = Math.hypot(x, z - CZ) || 1;
      vines(mb, x + (x / l) * 4.4, y - 1, z + ((z - CZ) / l) * 4.4, r.range(4, 14), k * 50 + i, [x / l, (z - CZ) / l]);
      if (r() < 0.5) S.flora.add(r.pick(['shrub', 'ferns', 'sapling']), x, z, r.range(0.7, 1.3), r() * TAU, y + 3.8);
    });
    mb.detail(0);
    const [bx, , bz] = polar(th0, 392, 0);
    g.markCircle(bx, bz, 9, OCC.KEEP);
    S.ribs.push({ pts, k });
  }
  // ribs and petals that came down
  const fallen = [[[-330, -140], [-180, 30]], [[300, -230], [430, -90]], [[-90, -20], [40, -8]], [[190, -60], [310, 70]]];
  fallen.forEach(([a, b], i) => {
    const n = 26;
    const pts = [];
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      const x = lerp(a[0], b[0], t) + Math.sin(t * PI) * 12 * (i % 2 ? 1 : -1), z = lerp(a[1], b[1], t);
      pts.push([x, g.height(x, z) + 2.2 + Math.sin(t * PI * 3 + i) * 0.9, z]);
      g.markCircle(x, z, 6, OCC.KEEP);
    }
    const gap = 11 + i;
    for (const seg of [pts.slice(0, gap), pts.slice(gap + 2)]) {
      mb.set(M.MOSSY, 0x8e9280);
      mb.tube(seg, (t) => 4.4 - t * 1.4, 11, true);
      mb.set(M.NANOWHITE, 0xc4ccc0, 1);
      mb.tube(seg.map(([x, y, z]) => [x, y + 3.9, z]), 0.2, 5, false);
    }
    for (let j = 1; j < n; j += 2) {
      const p = pts[j];
      for (let k = 0; k < 4; k++) S.flora.add(r.pick(['ferns', 'shrub', 'grass', 'glowfern']), p[0] + r.range(-6, 6), p[2] + r.range(-6, 6), r.range(0.8, 1.5), r() * TAU);
      S.flora.add('sapling', p[0] + r.range(-2, 2), p[2] + r.range(-2, 2), r.range(0.35, 0.7), r() * TAU, p[1] + 2.6);
    }
  });
  // shell panels that came down: ragged, holed through to the lattice that
  // grew them, patched with moss
  [[110, -90, 0.7], [-150, -150, 2.6], [230, -200, 4.4]].forEach(([x, z, yaw], i) => {
    const gy = g.height(x, z);
    mb.push(x, gy + 2, z, yaw, 0.2 * (i - 1), 0.85);
    const NU = 24, NV = 12;
    // v runs across −1…1; the outline is torn and the tip is snapped off
    const q = (iu, iv, back = 0) => {
      const u = iu / NU, c = (iv / NV) * 2 - 1;
      const torn = 1 - Math.abs(c) ** 3 * (0.12 + 0.34 * Math.max(0, fbm2(iu * 0.47 + i * 9, Math.sign(c) * 4.3, 3)));
      const w = Math.sin(u * PI * 0.9 + 0.13) * 13 * torn;
      const snap = u > 0.82 ? Math.max(0, fbm2(iv * 0.9 + i * 3, 1.7, 3)) * 11 * (u - 0.82) * 5 : 0;
      const buckle = fbm2(iu * 0.31 + i, iv * 0.42, 3) * 1.4;
      return [c * w, u * 46 - snap, Math.abs(c) * 4 + Math.sin(u * PI) * 3 + buckle - back];
    };
    const gone = (iu, iv) => fbm2(iu * 0.29 + i * 5.1, iv * 0.37 + 2.2, 3) > 0.2 - 0.12 * (iu / NU);
    const tones = [0x9aa08c, 0x868e78, 0xa4a894, 0x6e7c52, 0x8a8676];
    for (let iu = 0; iu < NU; iu++)
      for (let iv = 0; iv < NV; iv++) {
        if (gone(iu, iv)) continue;
        const k = Math.min(4, Math.max(0, Math.floor((fbm2(iu * 0.23, iv * 0.31 + i * 7, 3) + 0.55) * 4.6)));
        mb.set(k === 3 ? M.LEAFY : M.MOSSY, k === 3 ? 0x4a6a2c : tones[k]);
        mb.sheet(q(iu, iv + 1), q(iu, iv), q(iu + 1, iv), q(iu + 1, iv + 1));
      }
    // the lattice behind, showing through every hole
    mb.set(M.MOSSY, 0x5c6252);
    for (let iv = 0; iv <= NV; iv += 2) mb.tube(Array.from({ length: NU - 1 }, (_, iu) => q(iu, iv, 0.5)), iv === 0 || iv === NV ? 0.4 : 0.22, 6, false);
    for (let iu = 1; iu < NU - 1; iu += 3) mb.tube(Array.from({ length: NV + 1 }, (_, iv) => q(iu, iv, 0.55)), 0.19, 5, false);
    // what is left of the bright edging
    mb.set(M.NANOWHITE, 0xaab4a6, 1);
    for (const iv of [0, NV])
      for (let iu = 0; iu < NU - 2; iu++) if (fbm2(iu * 0.6 + iv, i * 2.9, 2) > 0.02) mb.tube([q(iu, iv, 0.1), q(iu + 1, iv, 0.1)], 0.2, 5, false);
    mb.pop();
    for (let k = 0; k < 46; k++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 22;
      S.flora.add(r.pick(['ferns', 'shrub', 'ferns', 'grass', 'glowfern', 'sapling']), x + Math.cos(a) * d, z + Math.sin(a) * d, r.range(0.7, 1.6), r() * TAU);
    }
    g.markCircle(x, z, 26, OCC.KEEP);
  });
  // a garden island that fell and stayed where it landed
  {
    const x = -292, z = -62, R = 26;
    const gy = g.height(x, z);
    mb.push(x, gy + 13, z, 0.6, 0.2, 0.34);
    const n = 40;
    const prof = [[0.05, -R * 1.05], [0.35, -R * 0.62], [0.82, -R * 0.2], [1.0, 0], [0.96, 0.8], [0.55, 1.1], [0.1, 1.15]];
    const rg = prof.map(([q, yy]) => Array.from({ length: n }, (_, i) => { const th = (i / n) * TAU; const rr = R * (1 + 0.12 * Math.sin(3 * th)) * q; return [Math.cos(th) * rr, yy, Math.sin(th) * rr]; }));
    loft(mb, rg, (b) => (b < 3 ? mb.set(M.MOSSY, 0x8c9484) : b < 4 ? mb.set(M.NANOWHITE, 0xc8d0c4, 1) : mb.set(M.LEAFY, 0x365a26)));
    for (let i = 0; i < 24; i++) { const th = (i / 24) * TAU; vines(mb, Math.cos(th) * R, 0.4, Math.sin(th) * R, 3 + (i % 5) * 1.8, i, [Math.cos(th), Math.sin(th)]); }
    mb.pop();
    g.markCircle(x, z, R + 4, OCC.KEEP);
    for (let i = 0; i < 22; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * 0.6; S.flora.add(r.pick(['sapling', 'birch', 'oakB']), x + Math.cos(a) * d, z + Math.sin(a) * d, r.range(0.4, 0.75), r() * TAU, gy + 13.5 + Math.sin(a) * d * 0.28); }
  }
  // the aqueduct's last piers, one span, and water still spilling from it
  const piers = [[150, 22], [160, 96], [154, 170], [178, 250], [168, 342]];
  piers.forEach(([x, z], i) => {
    const gy = g.height(x, z);
    const h = [33, 33, 18, 33, 33][i];
    mb.set(M.MOSSY, 0x969c86);
    mb.tube([[x, gy - 1.5, z], [x + 0.3, gy + h * 0.35, z], [x, gy + h * 0.62, z]], (t) => 3.6 - t * 1.4, 12, i === 2);
    if (i !== 2) for (const s of [-7, 0, 7]) mb.tube([[x, gy + h * 0.55, z], [x + s * 0.45, gy + h * 0.8, z], [x + s, 33.5, z]], (t) => 1.9 - t * 1.0, 9, false);
    g.markCircle(x, z, 6, OCC.KEEP);
    for (let k = 0; k < 6; k++) vines(mb, x + Math.cos(k) * 2.7, gy + h * 0.5 + (k % 3), z + Math.sin(k) * 2.7, 4 + (k % 4) * 2, i * 9 + k, [Math.cos(k), Math.sin(k)]);
  });
  const deckLine = [[150, 14], [160, 96], [158, 130]];
  const deckLine2 = [[176, 238], [178, 250], [168, 342], [172, 380]];
  for (const line of [deckLine, deckLine2]) {
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      const nx = -(bz - az) / L, nz = (bx - ax) / L;
      const at = (t, s, h) => [lerp(ax, bx, t) + nx * s, 34 + h, lerp(az, bz, t) + nz * s];
      const sec = [[-9.5, 1.2], [-8.5, -1.4], [-3.5, -4.6], [3.5, -4.6], [8.5, -1.4], [9.5, 1.2], [6, 1.3], [4, -0.8], [-4, -0.8], [-6, 1.3], [-9.5, 1.2]];
      const m = Math.max(1, Math.ceil(L / 8));
      for (let j = 0; j < m; j++)
        for (let k = 0; k < sec.length - 1; k++) {
          if (k === 0 || k === 4) mb.set(M.MOSSY, 0x9aa08a);
          else if (k >= 6 && k <= 8) mb.set(M.MOSSY, 0x747c66);
          else mb.set(M.MOSSY, 0x8c9280);
          mb.quad(at(j / m, sec[k + 1][0], sec[k + 1][1]), at(j / m, sec[k][0], sec[k][1]), at((j + 1) / m, sec[k][0], sec[k][1]), at((j + 1) / m, sec[k + 1][0], sec[k + 1][1]));
        }
      for (let t = 0.05; t < 1; t += 6 / L) for (const s of [-9.3, 9.3]) { const p = at(t, s, 0.9); vines(mb, p[0], p[1], p[2], r.range(2, 9), (t * 977) | 0, [nx * Math.sign(s), nz * Math.sign(s)]); if (r() < 0.4) S.flora.add('shrub', p[0] - nx * s * 0.25, p[2] - nz * s * 0.25, r.range(0.7, 1.3), r() * TAU, 35); }
    }
  }
  S.water.channel(deckLine2.map(([x, z]) => [x, z]), () => 3.4, 33.9, 0.8);
  localFall(S, [172, 33.8, 380], [0.1, 1], 5, 24.5, { push: 5, tint: [0.12, 0.30, 0.34] });
  // the broken arch over the river: two stubs that no longer meet
  for (const [z0, dir, len] of [[450, 1, 0.43], [608, -1, 0.3]]) {
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const u = -1 + (i / 18) * 2 * len;
      pts.push([z0 + dir * (u + 1) * 77, 1.5 + 42 * (1 - Math.pow(Math.abs(u), 2.4))]);
    }
    for (const dx of [-8, 8]) {
      const broke = dx < 0 ? pts : pts.slice(0, 14);
      mb.set(M.MOSSY, 0x949a86);
      mb.tube(broke.map(([z, y]) => [96 + dx, y - 1, z]), (t) => 3.2 - t * 1.2, 10, true);
      mb.set(M.IRIDESCENT, 0x8c988e, 0, 0, 0.05);
      mb.tube(broke.map(([z, y]) => [96 + dx * 0.8, y + 0.9, z]), 0.5, 6, false);
    }
    for (let i = 2; i < pts.length; i += 2) {
      const [z, y] = pts[i];
      mb.set(M.MOSSY, 0x8a907c);
      if (i < 14) mb.beam([88, y - 1, z], [104, y - 1, z], 0.9);
      for (const s of [-8.4, 8.4]) if (i < 14 || s < 0) vines(mb, 96 + s, y - 0.5, z, 3 + (i % 5) * 2.2, i + (s > 0 ? 3 : 0), [Math.sign(s), 0]);
      if (y > 12 && i < 13) S.flora.add('sapling', 96 + ((i % 3) - 1) * 4, z, 0.7, i, y + 0.2);
    }
    g.markCircle(96, z0, 12, OCC.KEEP);
  }
  // lengths of the fallen span and its broken stones in the river bed
  for (let k = 0; k < 4; k++) {
    const x = 96 + r.range(-12, 12), z = 508 + k * 11 + r.range(-3, 3);
    const a = r.range(-1.2, 1.2), L = r.range(5, 11), rad = r.range(1.4, 2.6);
    const e0 = [x - Math.sin(a) * L * 0.5, r.range(-1.6, -0.4), z - Math.cos(a) * L * 0.5];
    const e1 = [x + Math.sin(a) * L * 0.5, r.range(-0.2, 1.8), z + Math.cos(a) * L * 0.5];
    mb.set(M.MOSSY, 0x8c9280);
    mb.tube([e0, [(e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2 + 0.7, (e0[2] + e1[2]) / 2], e1], (t) => rad * (1 - 0.12 * t), 11, true);
    mb.set(M.NANOWHITE, 0x929c92, 1);
    for (let j = 0; j < 5; j++) mb.tube([e1, [e1[0] + Math.sin(a) * r.range(0.4, 2) + r.range(-1, 1), e1[1] + r.range(-0.6, 1.4), e1[2] + Math.cos(a) * r.range(0.4, 2)]], (t) => 0.16 - t * 0.12, 4, false);
    S.water.rock(x, z, rad * 1.5, 0.8);
  }
  for (let k = 0; k < 16; k++) {
    const x = 96 + r.range(-16, 16), z = r.range(502, 552), s = r.range(0.6, 2.2);
    mb.set(k % 3 ? M.MOSSY : M.ROCK, k % 3 ? 0x7e8470 : 0x78766a);
    for (let j = 0; j < 3; j++) {
      mb.push(x + r.range(-s, s), r.range(-s * 0.8, -s * 0.1), z + r.range(-s, s), r() * TAU, r.range(-0.8, 0.8), r.range(-0.8, 0.8));
      mb.ellipsoid(0, 0, 0, s * r.range(0.6, 1), s * r.range(0.45, 0.8), s * r.range(0.5, 0.9), 5, 4);
      mb.pop();
    }
    S.water.rock(x, z, s, 0.6);
  }
  // dormant swarms: motes that cling to the old surfaces and now and then glint
  const spots = S.ruinSpots;
  swarm(S, {
    mode: SW.DORMANT, count: 13000, size: 0.11, extent: [0.25, 0, 0], box: [-440, -2, CZ - 440, 440, 200, CZ + 440], color: 0x66726c, glowColor: 0x70ffe0, glow: 0.75, seed: 201, range: [1500, 2000],
    fill: (i, rnd, A, B) => {
      const [, y, , depth, th, R] = spots[rnd.int(0, spots.length - 1)];
      const face = rnd();
      const p = face < 0.45 ? polar(th + rnd.range(-4, 4) / R, R + 0.45, y + rnd.range(-1.4, 1.2)) : face < 0.7 ? polar(th + rnd.range(-4, 4) / R, R - rnd() * depth, y + 1.2) : polar(th + rnd.range(-4, 4) / R, R - rnd() * depth, y - rnd.range(2.5, 6));
      B[0] = p[0]; B[1] = p[1]; B[2] = p[2];
    },
  });
  swarm(S, {
    mode: SW.DORMANT, count: 8000, size: 0.17, extent: [0.4, 0, 0], box: [-440, -2, CZ - 440, 440, 300, CZ + 440], color: 0x66727a, glowColor: 0x90d8ff, glow: 0.75, seed: 202, range: [2200, 2800],
    fill: (i, rnd, A, B) => {
      const rib = S.ribs[rnd.int(0, S.ribs.length - 1)];
      const j = rnd.int(0, rib.pts.length - 2);
      const t = rnd();
      const a = rib.pts[j], b = rib.pts[j + 1];
      const ang = rnd() * TAU, rr = 4.9 - (j / rib.pts.length) * 2.8;
      const x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), z = lerp(a[2], b[2], t);
      const l = Math.hypot(x, z - CZ) || 1;
      B[0] = x + (x / l) * Math.cos(ang) * rr - ((z - CZ) / l) * Math.sin(ang) * rr;
      B[1] = y + Math.sin(ang) * rr * 0.4;
      B[2] = z + ((z - CZ) / l) * Math.cos(ang) * rr + (x / l) * Math.sin(ang) * rr;
    },
  });
}

// ── the spire ─────────────────────────────────────────────────────────────
const spireR = (u) => (u < 0.04 ? lerp(34, 19, Math.pow(u / 0.04, 0.55)) : lerp(19, 1.1, Math.pow((u - 0.04) / 0.96, 0.82)));

function spire(S) {
  const mb = S.mb;
  const y0 = S.base - 2;
  const prof = [];
  for (let i = 0; i <= 12; i++) { const u = (i / 12) * 0.04; prof.push([spireR(u), y0 + u * SPIRE_H]); }
  for (let i = 1; i <= 90; i++) { const u = 0.04 + (i / 90) * 0.96; prof.push([spireR(u), y0 + u * SPIRE_H]); }
  mb.set(M.NANOWHITE, 0xf4f6f4, 1);
  mb.lathe(0, CZ, prof, 56);
  mb.set(M.LIGHT, 0xcfeeff, 0, 0, 0.7);
  mb.ellipsoid(0, y0 + SPIRE_H + 1.5, CZ, 2.4, 5, 2.4, 16, 12);
  // close in, the skin is a lattice
  mb.detail(2);
  mb.set(M.NANOWHITE, 0xffffff, 1);
  for (let fam = -1; fam <= 1; fam += 2)
    for (let k = 0; k < 20; k++) {
      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const u = i / 120 * 0.55;
        const a = (k / 20) * TAU + fam * u * 26;
        const rr = spireR(u) + 0.12;
        pts.push([Math.cos(a) * rr, y0 + u * SPIRE_H, CZ + Math.sin(a) * rr]);
      }
      mb.tube(pts, 0.07, 4, false);
    }
  mb.detail(1);
  mb.set(M.LIGHT, 0x9fdcff, 0, 0, 0.1);
  for (let y = 30; y < SPIRE_H * 0.8; y += 62) {
    const rr = spireR(y / SPIRE_H) + 0.16;
    mb.tube(Array.from({ length: 49 }, (_, i) => [Math.cos((i / 48) * TAU) * rr, y0 + y, CZ + Math.sin((i / 48) * TAU) * rr]), 0.09, 4, false);
  }
  mb.detail(0);
  // the pale pavement it rises from, and standing stones round it
  S.ground.paintBlob(GM.MARBLE, 0, CZ, 46, 1);
  S.ground.markCircle(0, CZ, 58, OCC.KEEP);
  for (let k = 0; k < 24; k++) {
    const th = (k / 24) * TAU;
    const [x, , z] = polar(th, 50 + (k % 3) * 1.6, 0);
    const gy = S.ground.height(x, z);
    const h = 5 + (k % 4) * 1.7;
    mb.set(M.NANOWHITE, 0xaab4b0, 1);
    mb.push(x, gy - 0.4, z, PI / 2 - th, 0, (k % 5 - 2) * 0.015);
    mb.lathe(0, 0, [[0.9, 0], [0.75, h * 0.6], [0.5, h * 0.92], [0.05, h]], 10);
    mb.set(M.LIGHT, 0x90e8ff, 0, 0, 0.15);
    mb.box(0, h * 0.35, 0.82, 0.08, h * 0.3, 0.04);
    mb.pop();
    S.light(x, z, 8, 0x90e8ff, 0.2, 0);
  }
  S.light(0, CZ, 100, 0xcfe8ff, 0.2, 0);
  S.point(0, y0 + 26, CZ + 40, 90, 0xbfe4ff, 0.45, 0);
  // threads of the nanolattice moving over its lower reaches
  for (let k = 0; k < 4; k++) {
    const path = [];
    for (let i = 0; i < 23; i++) {
      const u = (i / 22) * 0.42;
      const a = (k / 4) * TAU + u * 34 * (k % 2 ? 1 : -1);
      const rr = spireR(u) + 2.2;
      path.push([Math.cos(a) * rr, y0 + u * SPIRE_H + 2, CZ + Math.sin(a) * rr]);
    }
    swarm(S, { mode: SW.STREAM, count: 3600, size: 0.12, box: [-40, y0, CZ - 40, 40, y0 + SPIRE_H * 0.44, CZ + 40], path, speed: 8, radius: 0.9, extent: [1, 0.6, 1], color: 0xe8f0f4, glowColor: 0xbfe8ff, glow: 1.1, seed: 210 + k, range: [900, 1300] });
  }
}

function rings(S) {
  const y0 = S.base;
  const spec = [[250, 74, 0.11, 0.05], [455, 58, -0.14, -0.08], [705, 45, 0.19, 0.11], [1010, 32, -0.25, -0.05]];
  spec.forEach(([h, R, spin, tilt], k) => {
    mover(S, (m) => {
      const arc = (rr, a0, a1, tube, n) => m.tube(Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [Math.cos(a) * rr, 0, Math.sin(a) * rr]; }), tube, 8, false);
      m.set(M.LIGHT, 0xbfe6ff, 0, 0, 0.45);
      for (let j = 0; j < 3; j++) arc(R, (j / 3) * TAU, (j / 3) * TAU + 1.62, 0.95, 40);
      m.set(M.LIGHT, 0x8fd0ff, 0, 0, 0.05);
      arc(R * 1.09, 0, TAU, 0.16, 120);
      arc(R * 0.9, 0, TAU, 0.11, 120);
      m.set(M.LIGHT, 0xfff0d8, 0, 0, 0.6);
      for (let j = 0; j < 36; j++) {
        const a = (j / 36) * TAU;
        const x = Math.cos(a) * R * (j % 3 ? 0.995 : 1.045), z = Math.sin(a) * R * (j % 3 ? 0.995 : 1.045);
        m.ellipsoid(x, j % 2 ? 0.5 : -0.5, z, 0.45, 0.45, 0.45, 8, 6);
      }
    }, (g, t) => {
      g.position.set(0, y0 + h + Math.sin(t * 0.21 + k) * 5, CZ);
      g.rotation.set(tilt * Math.sin(t * 0.09 + k * 2), t * spin, tilt * Math.cos(t * 0.07 + k));
    }, { at: [0, y0 + h, CZ], radius: R + 6, far: 1e7, cast: false });
    swarm(S, { mode: SW.ORBIT, count: 2200, size: 0.14, center: [0, y0 + h, CZ], extent: [R * 0.99, 2.6, tilt * 0.6], speed: -spin * 1.6, box: [-R - 20, y0 + h - 30, CZ - R - 20, R + 20, y0 + h + 30, CZ + R + 20], color: 0xe0ecf4, glowColor: 0xbfe8ff, glow: 1.0, seed: 220 + k });
  });
}

// ── stones that hang about the spire ──────────────────────────────────────
function stones(S) {
  const y0 = S.base;
  const stone = (seed) => (m, l) => {
    const r = rng(10400 + seed);
    // a torn-off crag: turf and a wind-shaped tree on top, bedded rock that
    // tapers to a ragged keel, roots trailing, and its own splinters following
    const N = l ? 12 : 30, H = l ? 6 : 17;
    const R0 = 3.5, D = 7.4;
    const lean = [r.range(-1.1, 1.1), r.range(-1.1, 1.1)];
    const ring = Array.from({ length: H + 1 }, (_, j) => Array.from({ length: N }, (_, i) => {
      const a = (i / N) * TAU, u = j / H;
      const c = Math.cos(a), s = Math.sin(a);
      const n = fbm3(c * 1.9 + seed * 5.3, u * 3.1, s * 1.9, 4);
      const bed = 1 + 0.15 * Math.sin(u * 23 + fbm3(c * 1.2, u * 1.6 + seed, s * 1.2, 3) * 5);
      const rad = R0 * Math.pow(1 - u * 0.93, 0.72) * bed * (1 + n * 0.9);
      return [c * rad + lean[0] * u * u * 1.7, -u * D * (1 + n * 0.32), s * rad + lean[1] * u * u * 1.7];
    }));
    const at = (i, j) => ring[j][((i % N) + N) % N];
    const beds = [0x5c4c38, 0x8d8a80, 0x6e6a61, 0x9a9484, 0x77736a, 0x85827a, 0x625e56];
    for (let j = 0; j < H; j++) {
      m.set(M.ROCK, beds[j === 0 ? 0 : 1 + ((Math.floor((j * 17) / H / 2.2) + seed) % 6)]);
      for (let i = 0; i < N; i++) {
        m.tri(at(i, j), at(i + 1, j), at(i, j + 1));
        m.tri(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
      }
    }
    const tip = [lean[0] * 1.8, -D * 1.12, lean[1] * 1.8];
    for (let i = 0; i < N; i++) m.tri(at(i, H), at(i + 1, H), tip);
    // turf: a low crown over the rim, hanging a ragged lip down the rock
    const mid = ring[0].map(([x, , z], i) => [x * 0.55, 0.42 + 0.3 * fbm3(i * 0.7, seed, 2, 2), z * 0.55]);
    const lip = ring[0].map(([x, , z], i) => [x * 1.07, -0.28 - (i % 3 === 0 ? 0.55 : 0.18) * r.range(0.5, 1.4), z * 1.07]);
    const rim = ring[0].map(([x, , z]) => [x * 1.05, 0.12, z * 1.05]);
    const crown = [0, 0.75, 0];
    for (let i = 0; i < N; i++) {
      const k = (i + 1) % N;
      m.set(M.MOSSY, 0x6a8442);
      m.tri(crown, mid[k], mid[i]);
      m.tri(mid[i], mid[k], rim[i]);
      m.tri(mid[k], rim[k], rim[i]);
      m.set(M.MOSSY, 0x4e6a34);
      m.tri(rim[i], rim[k], lip[i]);
      m.tri(rim[k], lip[k], lip[i]);
    }
    // a leaning tree and some scrub
    const tx = r.range(-1.1, 1.1), tz = r.range(-1.1, 1.1);
    const bend = [r.range(-0.8, 0.8), r.range(-0.8, 0.8)];
    const head = [tx + bend[0], 3.3, tz + bend[1]];
    m.set(M.BARK, 0x5a4a38);
    m.tube([[tx, 0.3, tz], [tx + bend[0] * 0.25, 1.4, tz + bend[1] * 0.25], head], 0.17, l ? 4 : 7, false);
    if (!l) for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + seed;
      m.tube([[tx + bend[0] * 0.35, 1.7, tz + bend[1] * 0.35], [head[0] + Math.cos(a) * 1.1, 2.9 + k * 0.15, head[2] + Math.sin(a) * 1.1]], 0.07, 5, false);
    }
    for (let k = 0; k < (l ? 3 : 15); k++) {
      const a = r() * TAU, q = Math.sqrt(r()) * 1.5, s = l ? 0.95 : r.range(0.38, 0.7);
      m.set(M.MOSSY, [0x4f7030, 0x668a3a, 0x3f5e2c][k % 3]);
      m.ellipsoid(head[0] + Math.cos(a) * q, head[1] + r.range(-0.35, 0.55), head[2] + Math.sin(a) * q, s, s * 0.62, s, l ? 6 : 9, l ? 4 : 6);
    }
    for (let k = 0; k < (l ? 2 : 12); k++) {
      const a = r() * TAU, q = r.range(0.9, 2.7), s = r.range(0.2, 0.55);
      m.set(M.MOSSY, [0x5c7c36, 0x76903e, 0x48662e][k % 3]);
      m.ellipsoid(Math.cos(a) * q, 0.42, Math.sin(a) * q, s, s * 0.7, s, 7, 5);
    }
    // roots and creepers trailing from under the lip
    m.set(M.BARK, 0x4e4030);
    for (let k = 0; k < (l ? 3 : 13); k++) {
      const [x, y, z] = at(Math.floor(r() * N), 1 + Math.floor(r() * (H * 0.4)));
      const len = r.range(1.4, 4.2);
      m.tube([[x * 0.96, y, z * 0.96], [x * 1.12, y - len * 0.4, z * 1.12], [x * 1.02 + r.range(-0.4, 0.4), y - len, z * 1.02 + r.range(-0.4, 0.4)]], l ? 0.07 : 0.045, 4, false);
    }
    // splinters that never quite left
    for (let k = 0; k < (l ? 2 : 6); k++) {
      const q = r.range(0.35, 1.0);
      const a = r() * TAU, d = r.range(0.4, 3.4);
      m.push(Math.cos(a) * d + lean[0], -D - r.range(-1.6, 2.4) + (d > 2.4 ? 2.6 : 0), Math.sin(a) * d + lean[1], r() * TAU, r.range(-0.8, 0.8), r.range(-0.8, 0.8), [q, q * r.range(0.9, 1.7), q]);
      rockGeo(m, l, seed * 7 + k, 0x77736a, M.ROCK);
      m.pop();
    }
    // the broken ring of light that holds it up
    m.set(M.LIGHT, 0x80e8ff, 0, 0, 0.14);
    for (let j = 0; j < 3; j++) {
      const n = l ? 6 : 18;
      m.tube(Array.from({ length: n + 1 }, (_, i) => { const a = (j / 3) * TAU + (i / n) * 1.6; return [Math.cos(a) * 4.5 + lean[0] * 0.2, -2.7 + Math.sin(a) * 0.35, Math.sin(a) * 4.5 + lean[1] * 0.2]; }), 0.06, 5, false);
    }
  };
  const orbit = (R, y, tilt, ph) => Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * TAU; return [Math.cos(a) * R, y + Math.sin(a + ph) * tilt, CZ + Math.sin(a) * R]; });
  [[44, 130, 14, 0, 1], [66, 190, 22, 2, -1], [52, 350, 18, 4, 1], [40, 580, 12, 1, -1], [30, 860, 10, 3, 1], [92, 105, 8, 5, -1]].forEach(([R, y, tilt, ph, dir], k) => {
    const pts = orbit(R, y0 + y, tilt, ph);
    if (dir < 0) pts.reverse();
    const path = S.paths.add(pts);
    fleet(S, `orbit${k}`, stone(k), { path, count: k === 5 ? 14 : 8, speed: 2.4 + (k % 3) * 0.8, spread: 7, scale: k < 2 ? 1.2 : 0.85, ranges: [[0, 0, 500, 620], [500, 620, 1e7, 1e7 + 1]] });
  });
}

// ── the spring and its stream ─────────────────────────────────────────────
function spring(S) {
  const mb = S.mb;
  const g = S.ground;
  const r = rng(10500);
  const [sx, sz] = S.stream[0];
  const sy = g.height(sx, sz);
  mb.set(M.ROCK, 0x8c8a7c);
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * TAU;
    if (a > 1.0 && a < 2.1) continue;
    mb.ellipsoid(sx + Math.cos(a) * 7, sy + 0.4, sz + Math.sin(a) * 7, r.range(0.8, 2), r.range(0.6, 1.5), r.range(0.8, 1.9), 8, 6);
  }
  S.water.disc(sx, sz, 6.6, sy + 0.9, 0.12, 36, 5);
  const prof = S.streamProfile;
  S.water.channel(S.streamLine, () => 3.0, (s) => Math.max(0.06, prof(s) + 0.65), 1.7, 3);
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  for (let s = 6; s < S.streamLine.length; s += 2.6) {
    S.streamLine.at(s, p);
    S.streamLine.tangent(Math.min(s, S.streamLine.length - 0.1), t);
    for (const side of [-1, 1]) {
      const o = r.range(2.8, 5);
      const x = p.x - t.z * o * side, z = p.z + t.x * o * side;
      mb.set(M.ROCK, 0x86847a);
      if (r() < 0.55) mb.ellipsoid(x, g.height(x, z) + 0.15, z, r.range(0.3, 1.1), r.range(0.25, 0.7), r.range(0.3, 1.0), 7, 5);
      if (r() < 0.6) S.flora.add(r.pick(['ferns', 'ferns', 'glowfern', 'glowbloom', 'grass']), x - t.z * side * 1.4, z + t.x * side * 1.4, r.range(0.7, 1.3), r() * TAU);
    }
    // little steps of white water where it drops
    if (s % 26 < 2.6) S.particles.emit({ pos: [p.x, Math.max(0.2, prof(s) + 0.8), p.z], vel: [t.x * 2, 0.8, t.z * 2], count: 22, life: 1.1, size: [0.12, 0.4], type: P.SPRAY, spread: 2.2, gravity: 6, alpha: 0.6 });
  }
}

// a dressed stone with its arrises knocked off; base at y, centred on (x, z)
function dressed(mb, x, y, z, w, h, d, c) {
  const X = w / 2, Y = h / 2, Z = d / 2;
  const at = (sx, sy, sz, axis) => [
    x + sx * (axis === 0 ? X : X - c),
    y + Y + sy * (axis === 1 ? Y : Y - c),
    z + sz * (axis === 2 ? Z : Z - c),
  ];
  const out = (pts, n) => {
    const [a, b, e] = pts;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2];
    if ((uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0) pts.reverse();
    if (pts.length === 4) mb.quad(pts[0], pts[1], pts[2], pts[3]);
    else mb.tri(pts[0], pts[1], pts[2]);
  };
  for (const s of [-1, 1]) {
    out([at(s, -1, -1, 0), at(s, -1, 1, 0), at(s, 1, 1, 0), at(s, 1, -1, 0)], [s, 0, 0]);
    out([at(-1, s, -1, 1), at(1, s, -1, 1), at(1, s, 1, 1), at(-1, s, 1, 1)], [0, s, 0]);
    out([at(-1, -1, s, 2), at(1, -1, s, 2), at(1, 1, s, 2), at(-1, 1, s, 2)], [0, 0, s]);
    for (const q of [-1, 1]) {
      out([at(s, q, -1, 0), at(s, q, 1, 0), at(s, q, 1, 1), at(s, q, -1, 1)], [s, q, 0]);
      out([at(s, -1, q, 0), at(s, 1, q, 0), at(s, 1, q, 2), at(s, -1, q, 2)], [s, 0, q]);
      out([at(-1, s, q, 1), at(1, s, q, 1), at(1, s, q, 2), at(-1, s, q, 2)], [0, s, q]);
      for (const p of [-1, 1]) out([at(s, q, p, 0), at(s, q, p, 1), at(s, q, p, 2)], [s, q, p]);
    }
  }
}

// ── the wall that is being put back, block by block ───────────────────────
function wall(S) {
  const mb = S.mb;
  const r = rng(10600);
  const A = [-62, 272], B = [14, 318];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L;
  const BW = 2.4, BH = 1.2, H = 15;
  const built = (u) => 5 + 6.5 * fbm2(u * 0.11 + 3, 0.4, 3) + (u > 22 && u < 48 ? -2 : 2.5) + (u > 58 ? -((u - 58) * 0.5) : 0);
  const yaw = Math.atan2(-uz, ux);
  const missing = [];
  for (let row = 0; row * BH < H; row++)
    for (let u = (row % 2) * BW * 0.5 + BW / 2; u < L; u += BW) {
      const x = A[0] + ux * u, z = A[1] + uz * u;
      const gy = S.ground.height(x, z);
      const y = gy + row * BH;
      const door = u % 22 > 8 && u % 22 < 14 && row < 5;
      if (door) continue;
      const h = built(u);
      if (row * BH <= h) {
        const fresh = row * BH > h - 1.5;
        mb.set(fresh ? M.ASHLAR : M.MOSSY, fresh ? r.pick([0x9c998a, 0xa8a493, 0x949284]) : r.pick([0x8e9280, 0x7e8470, 0x9a9e8a, 0x888a7a]), 0);
        mb.push(x, y, z, yaw + r.range(-0.015, 0.015), 0, fresh ? 0 : r.range(-0.012, 0.012));
        dressed(mb, r.range(-0.05, 0.05), 0.03, r.range(-0.07, 0.07), BW - r.range(0.08, 0.2), BH - r.range(0.05, 0.14), 1.8 + r.range(-0.14, 0.1), fresh ? 0.06 : r.range(0.08, 0.17));
        if (fresh) {
          // the swarm is still knitting the face: hexes of light over the new stone
          mb.set(M.LIGHT, 0x60e0d0, 0, 0, 0.12);
          for (let k = 0; k < 3; k++) {
            const hx = r.range(-0.8, 0.8), hy = r.range(0.3, 0.9), rr = r.range(0.09, 0.2);
            for (const s of [-0.97, 0.97]) {
              const hex = Array.from({ length: 7 }, (_, i) => [hx + Math.cos((i / 6) * TAU) * rr, hy + Math.sin((i / 6) * TAU) * rr, s]);
              mb.tube(hex, 0.008, 3, false);
            }
          }
        }
        if (!fresh && r() < 0.16) {
          mb.set(M.LEAFY, r.pick([0x46703a, 0x5a7c34]));
          mb.ellipsoid(r.range(-0.9, 0.9), BH * 0.96, r.range(-0.6, 0.6), r.range(0.35, 0.8), r.range(0.08, 0.18), r.range(0.3, 0.7), 8, 4);
        }
        if (row * BH > h - 1.5) {
          mb.set(M.LIGHT, 0x70e8ff, 0, 0, 0.1);
          mb.box(0, BH - 0.05, 0.91, BW - 0.2, 0.035, 0.02);
          mb.box(0, BH - 0.05, -0.91, BW - 0.2, 0.035, 0.02);
        }
        mb.pop();
      } else if (row * BH < h + 5) missing.push([x, y, z, (row * BH - h) / 5, u]);
    }
  for (const x of [11, 33, 55]) {
    const u = x;
    const px = A[0] + ux * u, pz = A[1] + uz * u;
    const gy = S.ground.height(px, pz);
    mb.set(M.MOSSY, 0xa4a894);
    mb.push(px, gy, pz, yaw);
    for (const s of [-0.95, 0.95]) {
      const arch = [[-3.4, -0.4], [-3.35, 2.6], [-3.0, 4.5], [-1.9, 5.9], [0, 6.9], [1.9, 5.9], [3.0, 4.5], [3.35, 2.6], [3.4, -0.4]];
      mb.tube(arch.map(([ax, ay]) => [ax, ay, s]), 0.34, 8, false);
      mb.set(M.NANOWHITE, 0x98a49a, 1);
      mb.tube(arch.map(([ax, ay]) => [ax * 0.88, ay * 0.93, s * 1.06]), 0.09, 5, false);
      mb.set(M.MOSSY, 0xa4a894);
    }
    mb.pop();
  }
  for (let u = 1; u < L; u += 3.1) {
    const x = A[0] + ux * u, z = A[1] + uz * u;
    const gy = S.ground.height(x, z);
    mb.detail(1);
    if (r() < 0.55) vines(mb, x - uz * 0.95, gy + Math.min(built(u), H) * r.range(0.5, 0.95), z + ux * 0.95, r.range(1.5, 5), (u * 31) | 0, [-uz, ux]);
    mb.detail(0);
    for (let k = 0; k < 3; k++) { const s = (r() < 0.5 ? -1 : 1) * r.range(1.4, 4); S.flora.add(r.pick(['ferns', 'grass', 'glowbloom', 'bloom']), x - uz * s, z + ux * s, r.range(0.8, 1.3), r() * TAU); }
  }
  S.ground.markLine([A, B], 5, OCC.KEEP);
  // the blocks still coming
  const box = [A[0] - 30, 0, A[1] - 30, B[0] + 30, 36, B[1] + 30];
  swarm(S, {
    mode: SW.BUILD, count: 8000, size: 0.07, period: 34, extent: [2.4, 1.6, 0], center: [(A[0] + B[0]) / 2, 10, (A[1] + B[1]) / 2], box, color: 0x8c9c96, glowColor: 0x58f0cc, glow: 0.6, seed: 230,
    fill: (i, rnd, a, b, s) => {
      const [x, y, z, k, u] = missing[rnd.int(0, missing.length - 1)];
      const du = rnd.range(-1.15, 1.15), dy = rnd.range(0.05, 1.15), ds = rnd() < 0.5 ? -0.9 : 0.9;
      b[0] = x + ux * du - uz * ds; b[1] = y + dy; b[2] = z + uz * du + ux * ds;
      a[0] = b[0] + rnd.range(-14, 14); a[1] = rnd.range(0.3, 18) + S.ground.height(b[0], b[2]); a[2] = b[2] + rnd.range(-14, 14);
      s[2] = k * 0.35 + u * 0.004;
    },
  });
  swarm(S, { mode: SW.STREAM, count: 2000, size: 0.065, box, path: [[-90, 3, 262], [-58, 12, 282], [-30, 17, 292], [0, 14, 306], [24, 6, 330], [-8, 2, 316], [-46, 2, 296]], closed: true, speed: 5, radius: 1.4, extent: [1, 0.7, 1], color: 0x8c9c96, glowColor: 0x58f0cc, glow: 0.8, seed: 231, range: [800, 1100] });
  S.point(-24, 9, 296, 34, 0x60ffd8, 0.45, 0);
}

// ── plants that pulse with their own light ────────────────────────────────
function lanterns(S) {
  const r = rng(10700);
  const bulbs = (col) => propSet(S, `lantern${col}`, (m, l, v) => {
    const q = rng(10800 + v * 7 + (col & 255));
    const n = l ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + q.range(-0.4, 0.4), h = q.range(0.5, 1.9), lean = q.range(0.2, 0.7);
      const tip = [Math.cos(a) * lean * 1.2, h, Math.sin(a) * lean * 1.2];
      m.set(M.PLAIN, 0x2e5a44);
      m.tube([[0, 0, 0], [Math.cos(a) * lean * 0.3, h * 0.75, Math.sin(a) * lean * 0.3], [tip[0] * 0.8, h * 1.1, tip[2] * 0.8], tip], (t) => 0.035 - t * 0.022, l ? 3 : 5, false);
      m.set(M.EMIT, col, 3, q.int(0, 255), 2.3);
      m.ellipsoid(tip[0], tip[1] - 0.14, tip[2], 0.09, 0.15, 0.09, l ? 5 : 9, l ? 4 : 7);
    }
    m.set(M.LEAFY, 0x2e5a3c);
    for (let i = 0; i < (l ? 2 : 5); i++) { const a = (i / 5) * TAU; m.tube([[0, 0.04, 0], [Math.cos(a) * 0.3, 0.34, Math.sin(a) * 0.3], [Math.cos(a) * 0.75, 0.2, Math.sin(a) * 0.75]], (t) => 0.07 - t * 0.06, 4, false); }
  }, { variants: 3, cast: false, bands: [[0, 0, 55, 70], [55, 70, 380, 460]] });
  const caps = propSet(S, 'glowcap', (m, l, v) => {
    const q = rng(10850 + v);
    for (let i = 0; i < (l ? 4 : 9); i++) {
      const x = q.range(-0.7, 0.7), z = q.range(-0.7, 0.7), h = q.range(0.12, 0.5), R = h * q.range(0.45, 0.8);
      m.set(M.PLAIN, 0xc8c4b4);
      m.cyl(x, 0, z, 0.035, 0.025, h, 6, false, true);
      m.set(M.EMIT, v ? 0xa080ff : 0x60e8ff, 3, q.int(0, 255), 0.8);
      m.dome(x, h - 0.02, z, R, R * 0.55, l ? 6 : 12, l ? 2 : 4);
    }
  }, { variants: 2, cast: false, bands: [[0, 0, 40, 52], [52, 52, 260, 320]] });
  const sets = [bulbs(0x70ffd0), bulbs(0xa890ff), bulbs(0x80c8ff)];
  const g = S.ground;
  const mask = OCC.WATER | OCC.BUILD;
  // thickets along banks, round the ruins and the spire
  const clusters = [];
  for (const [x, y, z, depth] of S.ruinSpots.filter((_, i) => i % 5 === 0)) clusters.push([x, z, depth + 6, 14]);
  for (const [x, z, rad] of S.meadows) clusters.push([x, z, rad, 30]);
  for (let i = 0; i < 30; i++) { const th = (i / 30) * TAU; const [x, , z] = polar(th, 66 + (i % 4) * 14, 0); clusters.push([x, z, 10, 11]); }
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  for (let s = 60; s < RIVER.length - 140; s += 38) {
    RIVER.at(s, p);
    RIVER.tangent(s, t);
    for (const side of [-1, 1]) {
      const o = riverHalfWidth(s) + r.range(3, 12);
      clusters.push([p.x - t.z * o * side, p.z + t.x * o * side, 9, 9]);
    }
  }
  for (const [cx, cz, rad, n] of clusters) {
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * rad;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (Math.hypot(x, z) > 975 || !g.free(x, z, mask) || riverDist(x, z).edge < 1.5) continue;
      if (i % 3 === 0) caps.add(x, z, r.range(0.8, 1.8));
      else sets[(i + ((cx | 0) & 3)) % 3].add(x, z, r.range(0.6, 1.5));
    }
    if (r() < 0.5) S.light(cx, cz, rad * 0.7, r() < 0.5 ? 0x60ffd0 : 0x90a0ff, 0.13, 0);
  }
}

// ── deer at the water ─────────────────────────────────────────────────────
function animals(S) {
  const g = S.ground;
  const r = rng(10900);
  const stag = quadruped(BEASTS.deer);
  const hind = quadruped(BEASTS.hind);
  const opt = { lods: 'beast', belly: 0.55, pattern: 0xe8dcc8 };
  const kinds = {
    stag: new Creature(S, 'stagStand', stag, quadStand(), opt),
    stagG: new Creature(S, 'stagGraze', stag, quadGraze(-0.95), opt),
    hind: new Creature(S, 'hindStand', hind, quadStand(), opt),
    hindG: new Creature(S, 'hindGraze', hind, quadGraze(-0.95), opt),
    drink: new Creature(S, 'hindDrink', hind, quadGraze(-1.25), opt),
    stagW: new Creature(S, 'stagWalk', stag, quadWalk(0.8, 0.95), opt),
    hindW: new Creature(S, 'hindWalk', hind, quadWalk(0.75, 0.9), opt),
  };
  const face = (x, z, tx, tz) => Math.atan2(-(tz - z), tx - x);
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  const groups = [[-452, 1], [-338, -1], [-296, 1], [-210, 1], [-160, -1], [-30, 1], [30, -1], [200, 1], [262, -1], [400, 1]];
  groups.forEach(([gx, preferNorth], gi) => {
    // find the bank near gx
    let s = 60, best = 1e9;
    for (let q = 40; q < RIVER.length - 60; q += 8) { RIVER.at(q, p); if (Math.abs(p.x - gx) < best) { best = Math.abs(p.x - gx); s = q; } }
    RIVER.at(s, p);
    RIVER.tangent(s, t);
    let side = 1;
    if ((p.z + t.x * 40 < p.z) !== (preferNorth > 0)) side = -1;
    const w = riverHalfWidth(s);
    const q = new THREE.Vector3(), u = new THREE.Vector3();
    const place = (along, off, kind, towardWater) => {
      RIVER.at(s + along, q);
      RIVER.tangent(s + along, u);
      let o = off;
      let x = q.x - u.z * o * side, z = q.z + u.x * o * side;
      // step back until the feet are on the bank or only just wet
      for (let k = 0; k < 30 && g.height(x, z) < -0.22; k++) {
        o += 0.4;
        x = q.x - u.z * o * side;
        z = q.z + u.x * o * side;
      }
      if (!g.free(x, z, OCC.BUILD | OCC.KEEP) || g.height(x, z) > 12) return;
      const yaw = towardWater ? face(x, z, q.x, q.z) + r.range(-0.2, 0.2) : r() * TAU;
      kinds[kind].place(x, z, yaw, r.range(0.9, 1.12), Math.max(g.height(x, z), -0.22));
    };
    for (let i = 0; i < 4; i++) place((i - 1.5) * 3.4 + r.range(-0.8, 0.8), w - 0.4 + r.range(-0.4, 0.5), 'drink', true);
    for (let i = 0; i < 5; i++) place(r.range(-14, 14), w + r.range(4, 14), i % 2 ? 'hindG' : 'stagG', false);
    place(r.range(-6, 6), w + 6, 'stag', true);
    place(r.range(-10, 10), w + 9, 'hind', false);
    // fawns
    const x = p.x - t.z * (w + 8) * side, z = p.z + t.x * (w + 8) * side;
    if (g.free(x, z, OCC.BUILD | OCC.KEEP)) for (let i = 0; i < 2; i++) kinds.hindG.place(x + r.range(-3, 3), z + r.range(-3, 3), r() * TAU, r.range(0.5, 0.62));
    if (gi % 2 === 0) S.particles.emit({ pos: [p.x - t.z * (w - 1) * side, 0.1, p.z + t.x * (w - 1) * side], vel: [0, 0.2, 0], count: 14, life: 2.4, size: [0.2, 0.9], type: P.MIST, spread: 8, alpha: 0.1 });
  });
  // herds drifting through the meadows
  S.meadows.forEach(([x, z, rad], i) => {
    // the herd's round, drawn in wherever it would stray into the river
    const round = Array.from({ length: 16 }, (_, k) => {
      const a = (k / 16) * TAU;
      let rr = rad * (0.45 + 0.12 * Math.sin(k * 2 + i));
      while (rr > 3 && riverDist(x + Math.cos(a) * rr, z + Math.sin(a) * rr).edge < 7) rr -= 2;
      const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
      return [px, Math.max(g.height(px, pz), 0.1), pz];
    });
    if (riverDist(x, z).edge > 9) {
      const path = S.paths.add(round, { closed: true });
      kinds.stagW.walk(path, 2, { speed: 0.95, spread: 2 });
      kinds.hindW.walk(path, 6, { speed: 0.9, spread: 3 });
    }
    for (let k = 0; k < 5; k++) {
      const gx = x + r.range(-rad, rad) * 0.5, gz = z + r.range(-rad, rad) * 0.5;
      if (riverDist(gx, gz).edge > 2) kinds[k % 2 ? 'hindG' : 'stagG'].place(gx, gz, r() * TAU, r.range(0.85, 1.1));
    }
  });
}

// ── clear water: stones, weed, fish ───────────────────────────────────────
function water(S) {
  const g = S.ground;
  const r = rng(11000);
  const mb = S.mb;
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  for (let s = 40; s < RIVER.length - 120; s += 2.4) {
    RIVER.at(s, p);
    RIVER.tangent(s, t);
    const w = riverHalfWidth(s);
    for (const side of [-1, 1]) {
      const off = w + r.range(-3.5, 2.5);
      const x = p.x - t.z * off * side + r.range(-1, 1), z = p.z + t.x * off * side + r.range(-1, 1);
      if (Math.hypot(x, z) > 985) continue;
      if (fbm2(x / 29 + 5, z / 29, 3) > 0.05) S.flora.add('reed', x, z, r.range(0.6, 1.1), r() * TAU, Math.max(-0.4, g.height(x, z)));
      if (r() < 0.07) { const o2 = w - r.range(2, 9); S.flora.add('lily', p.x - t.z * o2 * side, p.z + t.x * o2 * side, r.range(0.9, 1.9), r() * TAU, 0.04); }
      if (r() < 0.07) { const o3 = w + r.range(3, 8); const wx = p.x - t.z * o3 * side, wz = p.z + t.x * o3 * side; if (g.height(wx, wz) > 0.5 && g.free(wx, wz, OCC.KEEP | OCC.BUILD)) S.flora.add('willow', wx, wz, r.range(0.7, 1.1), r() * TAU); }
    }
    // boulders breaking the surface near the banks
    if (r() < 0.045) {
      const o = r.range(0.45, 0.88) * w * r.sign();
      const x = p.x - t.z * o, z = p.z + t.x * o, s_ = r.range(0.7, 1.9);
      for (let k = 0; k < 4; k++) {
        mb.set(k === 3 ? M.MOSSY : M.ROCK, k === 3 ? 0x6c745c : r.pick([0x78766a, 0x6a6a60, 0x848074]));
        const q = k ? 0.62 : 1;
        mb.push(x + (k ? r.range(-s_, s_) : 0), -s_ * r.range(0.2, 0.34) * q, z + (k ? r.range(-s_, s_) * 0.8 : 0), r() * TAU, r.range(-0.3, 0.3), r.range(-0.3, 0.3));
        mb.ellipsoid(0, 0, 0, s_ * q * r.range(0.8, 1.2), s_ * q * r.range(0.42, 0.6), s_ * q * r.range(0.6, 0.95), 7, 5);
        mb.pop();
      }
      S.water.rock(x, z, s_, 0.6);
    }
  }
  const mid = [];
  for (let s = 80; s <= RIVER.length - 170; s += 20) { RIVER.at(s, p); mid.push([p.x, -0.55, p.z]); }
  const lane = S.paths.addLane(mid, 6);
  const fish = (col) => (m, l) => {
    m.set(M.PLAIN, col);
    m.ellipsoid(0, 0, 0, 0.36, 0.09, 0.07, l ? 6 : 10, l ? 4 : 6);
    m.tri([-0.34, 0, 0], [-0.56, 0.12, 0], [-0.56, -0.12, 0]);
    m.tri([-0.34, 0, 0], [-0.56, -0.12, 0], [-0.56, 0.12, 0]);
  };
  fleet(S, 'trout', fish(0x384830), { path: lane, count: 240, speed: 1.4, spread: 18, lateral: 0, ranges: [[0, 0, 70, 90], [90, 90, 240, 300]], cast: false });
  fleet(S, 'goldfish', fish(0xc87820), { path: lane, count: 70, speed: 1.1, spread: 14, scale: 0.8, ranges: [[0, 0, 70, 90], [90, 90, 240, 300]], cast: false });
}

// ── the forest ────────────────────────────────────────────────────────────
function forest(S) {
  const g = S.ground;
  const F = S.flora;
  const mask = OCC.WATER | OCC.BUILD | OCC.KEEP;
  const meadow = (x, z) => S.meadows.some(([mx, mz, r]) => Math.hypot(x - mx, z - mz) < r);
  // keep the river corridor and the glide past the ruins open
  const open = (x, z) => riverDist(x, z).edge < 11 || meadow(x, z) || dist(x, z) < 92 || (z > 250 && z < 340 && x > -80 && x < 40) || rideDist(x, z) < 22;
  const slope = (x, z) => (dist(x, z) < 190 ? smoothstep(92, 190, dist(x, z)) * 0.8 : 1);
  const n = (x, z, o, s) => fbm2(x / s + o, z / s + o * 0.7, 3);
  F.scatter('elder', 330, (x, z) => (open(x, z) ? 0 : n(x, z, 4, 190) > 0 ? 0.75 * slope(x, z) : 0.1), { mask, min: 0.7, max: 1.25, tries: 14 });
  F.scatter('oakA', 2900, (x, z) => (open(x, z) ? 0 : n(x, z, 1, 170) > -0.12 ? slope(x, z) : 0.25), { mask, min: 0.65, max: 1.2 });
  F.scatter('lime', 900, (x, z) => (open(x, z) ? 0 : n(x, z, 7, 140) > 0.03 ? slope(x, z) : 0.15), { mask, min: 0.65, max: 1.15, tries: 10 });
  F.scatter('oakB', 2300, (x, z) => (open(x, z) ? 0 : slope(x, z)), { mask, min: 0.6, max: 1.2 });
  F.scatter('fir', 1500, (x, z) => (open(x, z) ? 0 : n(x, z, 19, 150) > 0.1 || g.height(x, z) > 55 ? 0.8 * slope(x, z) : 0.04), { mask, min: 0.6, max: 1.15, tries: 14 });
  F.scatter('birch', 800, (x, z) => (riverDist(x, z).edge < 14 || meadow(x, z) || rideDist(x, z) < 18 ? 0 : n(x, z, 29, 80) > 0.12 ? 0.9 : 0.03), { mask, min: 0.7, max: 1.15, tries: 16 });
  F.scatter('sapling', 2600, (x, z) => (riverDist(x, z).edge < 9 || meadow(x, z) || dist(x, z) < 70 || rideDist(x, z) < 14 ? 0 : 0.6), { mask, min: 0.5, max: 1.2 });
  F.scatter('snag', 140, (x, z) => (open(x, z) ? 0 : 0.5), { mask, min: 0.7, max: 1.2 });
  F.scatter('shrub', 4200, (x, z) => (riverDist(x, z).edge < 3 || dist(x, z) < 60 ? 0 : meadow(x, z) ? 0.08 : 0.6), { mask, min: 0.6, max: 1.7 });
  F.scatter('ferns', 5200, (x, z) => (riverDist(x, z).edge < 2 || dist(x, z) < 56 ? 0 : meadow(x, z) ? 0.05 : 0.7), { mask, min: 0.7, max: 1.6 });
  F.scatter('glowfern', 900, (x, z) => (n(x, z, 41, 40) > 0.15 && riverDist(x, z).edge > 2 ? 0.8 : 0), { mask, min: 0.7, max: 1.4, tries: 18 });
  F.scatter('glowbloom', 1400, (x, z) => (n(x, z, 47, 30) > 0.14 && riverDist(x, z).edge > 2 ? 0.8 : 0), { mask, min: 0.8, max: 1.6, tries: 18 });
  F.scatter('bloom', 1800, (x, z) => (meadow(x, z) ? 0.9 : n(x, z, 53, 26) > 0.22 ? 0.4 : 0), { mask, min: 0.8, max: 1.5, tries: 18 });
  F.scatter('grass', 5200, (x, z) => (meadow(x, z) || riverDist(x, z).edge < 14 ? 0.9 : 0.15), { mask, min: 0.6, max: 1.4 });
  rocks(S, 'boulder', 0x86887a, { mat: M.MOSSY }).scatter(420, (x, z) => (riverDist(x, z).edge < 26 && riverDist(x, z).edge > 1 ? 0.5 : 0.06), { min: 0.35, max: 1.9, sink: 0.25, mask });
  pebbles(S, 'pebble', 0x949284).scatter(1500, (x, z) => { const e = riverDist(x, z).edge; return e > -14 && e < 4 ? 1 : 0; }, { mask: OCC.KEEP | OCC.BUILD, tries: 24 });
  logs(S, 'fallenLog', 0x4c3c2a, 70, (x, z) => (open(x, z) && !meadow(x, z) ? 0.2 : 0.6));
  groundCover(
    S,
    [
      { cell: LEAF.GRASS, width: 0.55, height: 0.42, color: 0x98bc48, sway: 1.0 },
      { cell: LEAF.FERN, width: 0.7, height: 0.45, color: 0x70a03c, sway: 0.6 },
      { cell: LEAF.FLOWER, width: 0.42, height: 0.3, color: 0xd8d0ff, sway: 0.8 },
      { cell: LEAF.MOSS, width: 0.5, height: 0.16, color: 0x90c070, sway: 0.2 },
    ],
    (x, z) => {
      if (!g.free(x, z, OCC.WATER | OCC.BUILD)) return null;
      if (riverDist(x, z).edge < 1.5 || dist(x, z) < 52) return null;
      const m = fbm2(x / 17, z / 17 + 4, 3);
      if (meadow(x, z) || riverDist(x, z).edge < 12) return [0.85, m > 0.18 ? 2 : 0, 0.7 + m, 0.5];
      return [clamp(0.6 + m, 0.1, 0.9), m > 0.1 ? 1 : m < -0.28 ? 3 : 0, 0.7 + m, 0.4];
    },
  );
}

// ── birds, fireflies, low mist ────────────────────────────────────────────
function air(S) {
  const r = rng(11100);
  const g = S.ground;
  // soft skylight bounced about under the canopy
  for (let i = 0; i < 700; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 920;
    S.light(Math.cos(a) * d, Math.sin(a) * d, r.range(30, 60), 0xe0ecc0, r.range(0.02, 0.04), 0);
  }
  // shafts of low sun and skylight finding their way to the forest floor
  for (let i = 0; i < 9000; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 940;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (riverDist(x, z).edge < 6) continue;
    S.light(x, z, r.range(3, 8.5), r() < 0.72 ? 0xffd89a : 0xa8d8ff, r.range(0.09, 0.24), 0);
  }
  const white = { span: 1.8, body: 0.6, color: 0xf2f2ee, wing: 0xdcdcd4, beak: 0xd8a040, neck: 0.5, tail: 0.3, scale: 0.34 };
  const dark = { span: 1.1, body: 0.42, color: 0x28241e, wing: 0x1c1a16, beak: 0x8a7020, tail: 0.3, scale: 0.24 };
  const small = { span: 0.5, body: 0.2, color: 0x6a5438, wing: 0x4a3a28, beak: 0x30282c, tail: 0.2, scale: 0.13 };
  const blue = { span: 0.6, body: 0.22, color: 0x1c88c0, wing: 0x125c94, beak: 0x20242c, tail: 0.24, scale: 0.15 };
  flock(S, 'egret', { model: white, count: 22, at: [-190, 20, 310], rx: 150, rz: 90, speed: 9, rate: 1.8, amp: 0.6, gap: 7, spread: 6 });
  flock(S, 'egret', { model: white, count: 12, at: [150, 60, 480], rx: 190, rz: 90, speed: 10, rate: 1.7, amp: 0.6, gap: 8, spread: 5 });
  flock(S, 'raven', { model: dark, count: 60, at: [0, S.base + 150, CZ], rx: 130, rz: 120, speed: 12, rate: 3, amp: 0.65, gap: 4, spread: 22 });
  flock(S, 'raven', { model: dark, count: 40, at: [-240, 90, -240], rx: 120, rz: 100, speed: 12, rate: 3.2, amp: 0.65, gap: 4, spread: 18 });
  flock(S, 'finch', { model: small, count: 80, at: [-300, 22, 130], rx: 90, rz: 60, speed: 11, rate: 7, amp: 0.8, gap: 1.6, spread: 7 });
  flock(S, 'kingfisher', { model: blue, count: 14, at: [-60, 3.5, 420], rx: 130, rz: 24, speed: 13, rate: 7, amp: 0.7, gap: 12, spread: 3 });
  for (let i = 0; i < 150; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 620;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    S.glints.emit({ pos: [x, g.height(x, z) + 1.8, z], vel: [0.2, 0.1, 0.15], count: 14, life: 7, size: [0.12, 0.12], type: P.FIREFLY, spread: 14, alpha: 0.9 });
  }
  for (const [x, , z] of S.ruinSpots.filter((_, i) => i % 7 === 0)) S.glints.emit({ pos: [x, g.height(x, z) + 8, z], vel: [0, 0.35, 0], count: 10, life: 6, size: [0.14, 0.06], type: P.GLINT, spread: 10, alpha: 0.9 });
  const p = new THREE.Vector3();
  for (let s = 100; s < RIVER.length - 200; s += 90) {
    RIVER.at(s, p);
    S.particles.emit({ pos: [p.x + r.range(-20, 20), 1.4, p.z + r.range(-20, 20)], vel: [0.5, 0.05, 0.2], count: 7, life: 14, size: [8, 24], type: P.MIST, spread: 22, alpha: 0.07 });
  }
  // motes rising about the foot of the spire
  S.glints.emit({ pos: [0, S.base + 14, CZ], vel: [0, 2.4, 0], count: 420, life: 11, size: [0.3, 0.1], type: P.GLINT, spread: 80, alpha: 0.9 });
}

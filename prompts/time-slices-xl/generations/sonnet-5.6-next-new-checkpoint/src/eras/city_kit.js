// ───────────────────────────────────────────────────────────────────────────
// 2025 kit: vehicles, bikes, people, street furniture.
// Vehicle models face +x with their wheels on y = 0.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { M } from '../mesh.js';
import { AT } from '../atlas.js';
import { Creature, palette } from '../rigs.js';
import { human, ANIM } from '../models.js';
import { PI, TAU } from '../util.js';
import { propSet } from './common.js';

// side profile [x, height] extruded across the width
export function extrude(mb, prof, z0, z1) {
  mb.push(0, 0, 0, 0, PI / 2);
  mb.prism(prof.map(([x, h]) => [x, -h]), z0, z1, true, true);
  mb.pop();
}

function wheels(mb, l, xs, zOff, radius = 0.33, width = 0.24) {
  for (const x of xs)
    for (const s of [-1, 1]) {
      mb.set(M.PLAIN, 0x0a0a0c);
      if (l) mb.box(x, 0, s * zOff, radius * 1.8, radius * 1.8, width);
      else {
        mb.tube([[x, radius, s * (zOff - width / 2)], [x, radius, s * (zOff + width / 2)]], radius, 12, true);
        mb.set(M.CHROME, 0xb8bcc2);
        mb.tube([[x, radius, s * (zOff + width / 2 - 0.02)], [x, radius, s * (zOff + width / 2 + 0.015)]], radius * 0.62, 10, true);
        mb.set(M.PLAIN, 0x202226);
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * TAU;
          mb.beam([x, radius, s * (zOff + width / 2 + 0.025)], [x + Math.cos(a) * radius * 0.58, radius + Math.sin(a) * radius * 0.58, s * (zOff + width / 2 + 0.025)], 0.045);
        }
      }
    }
}

// parked vehicles show unlit lenses; driving ones run their lamps
function lamps(mb, front, back, y, half, parked) {
  for (const s of [-1, 1]) {
    if (parked) mb.set(M.CHROME, 0xc8ced4);
    else mb.set(M.EMIT, 0xfff2d8, 0, 0, 0.7);
    mb.box(front, y, s * half, 0.05, 0.12, 0.3);
    if (parked) mb.set(M.PAINT, 0x7a120c);
    else mb.set(M.EMIT, 0xff1a10, 0, 0, 0.8);
    mb.box(back, y + 0.1, s * half, 0.05, 0.14, 0.3);
  }
}

// smooth shell through cross-sections: rings are [x, y, z] loops with equal counts
function shell(mb, rings, skip = null) {
  const N = rings.length, M_ = rings[0].length;
  const nrm = rings.map((ring, i) =>
    ring.map((p, j) => {
      const a = rings[Math.max(0, i - 1)][j], b = rings[Math.min(N - 1, i + 1)][j];
      const c = ring[Math.max(0, j - 1)], d = ring[Math.min(M_ - 1, j + 1)];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      const L = Math.hypot(x, y, z) || 1;
      return [x / L, y / L, z / L];
    }),
  );
  for (let i = 0; i < N - 1; i++)
    for (let j = 0; j < M_ - 1; j++) {
      if (skip && skip(i, j)) continue;
      mb.squad([rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]], [nrm[i][j], nrm[i + 1][j], nrm[i + 1][j + 1], nrm[i][j + 1]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
}
const cap = (mb, ring, flip) => {
  const c = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length, a[2] + p[2] / ring.length], [0, 0, 0]);
  for (let j = 0; j < ring.length - 1; j++) flip ? mb.tri(c, ring[j + 1], ring[j]) : mb.tri(c, ring[j], ring[j + 1]);
};
// body section: floor → sill → flank → shoulder → deck, mirrored
const section = (x, lo, belt, w, lod) => {
  const half = lod
    ? [[0, lo], [w * 0.97, lo + 0.04], [w, belt * 0.8], [w * 0.8, belt]]
    : [[0, lo], [w * 0.86, lo], [w * 0.98, lo + 0.1], [w, (lo + belt) * 0.52], [w * 0.99, belt - 0.14], [w * 0.92, belt - 0.035], [w * 0.74, belt], [w * 0.35, belt + 0.02]];
  const up = half.map(([z, y]) => [x, y, z]);
  const dn = half.slice(1).reverse().map(([z, y]) => [x, y, -z]);
  return [...up, [x, half[half.length - 1][1] + (lod ? 0.01 : 0.012), 0], ...dn, [x, lo, 0]];
};
// greenhouse section: side glass leaning in to the roof
const glasshouse = (x, belt, roof, wb, wr) => [[x, belt, wb], [x, belt + (roof - belt) * 0.55, (wb + wr) / 2 + 0.015], [x, roof - 0.07, wr], [x, roof, wr * 0.86], [x, roof + 0.02, 0], [x, roof, -wr * 0.86], [x, roof - 0.07, -wr], [x, belt + (roof - belt) * 0.55, -(wb + wr) / 2 - 0.015], [x, belt, -wb]];

function coachwork(mb, l, color, stations, cabin, w) {
  mb.set(M.PAINT, color);
  const rings = stations.map(([x, lo, belt, k = 1]) => section(x, lo, belt, w * k, l));
  shell(mb, rings);
  cap(mb, rings[0], true);
  cap(mb, rings[rings.length - 1], false);
  const glass = cabin.map(([x, belt, roof, k = 1]) => glasshouse(x, belt, roof, w * 0.9 * k, w * 0.72 * k));
  mb.set(M.DARKGLASS, 0x203040, 0, 0, 0.05);
  shell(mb, glass, (i, j) => (j === 3 || j === 4) && i > 0 && i < cabin.length - 2);
  mb.set(M.PAINT, color);
  // painted roof panel and pillars
  shell(mb, glass, (i, j) => !((j === 3 || j === 4) && i > 0 && i < cabin.length - 2));
  if (!l) {
    for (const s of [-1, 1]) {
      const p = (i, j) => { const q = glass[i][j]; return [q[0], q[1], (Math.abs(q[2]) + 0.012) * s]; };
      const n = cabin.length;
      for (let i = 0; i < n - 1; i++) mb.beam(p(i, 2), p(i + 1, 2), 0.045);
      const mid = Math.floor(n / 2);
      mb.beam(p(mid, 0), p(mid, 2), 0.075);
      mb.beam(p(1, 0), p(1, 2), 0.04);
    }
  }
}

export const sedan = (color, opts = {}) => (mb, l) => {
  const w = 0.93;
  const body = l
    ? [[-2.3, 0.4, 0.9, 0.86], [-1.9, 0.34, 1.0], [0, 0.32, 0.96], [1.3, 0.32, 0.9], [2.3, 0.38, 0.68, 0.82]]
    : [[-2.32, 0.46, 0.8, 0.78], [-2.24, 0.38, 0.95, 0.9], [-1.9, 0.34, 1.02, 0.97], [-1.1, 0.33, 1.0], [0, 0.32, 0.96], [0.9, 0.32, 0.95], [1.5, 0.32, 0.89, 0.99], [2.05, 0.34, 0.81, 0.94], [2.25, 0.38, 0.72, 0.86], [2.33, 0.46, 0.6, 0.72]];
  const cabin = l ? [[-1.7, 0.96, 1.0, 0.95], [-0.9, 0.95, 1.46], [0.35, 0.94, 1.45], [1.2, 0.92, 0.95]] : [[-1.78, 0.97, 1.0, 0.92], [-1.4, 0.98, 1.27, 0.96], [-0.9, 0.97, 1.46], [-0.25, 0.95, 1.5], [0.35, 0.94, 1.44], [0.8, 0.93, 1.21, 0.99], [1.22, 0.92, 0.94, 0.95]];
  coachwork(mb, l, color, body, cabin, w);
  if (!l) {
    for (const s of [-1, 1]) {
      mb.set(M.PAINT, color);
      mb.ellipsoid(1.08, 1.03, s * (w + 0.1), 0.09, 0.07, 0.11, 8, 5);
      mb.set(M.PLAIN, 0x0a0a0c);
      for (const x of [-1.42, 1.45]) mb.tube([[x, 0.34, s * (w - 0.1)], [x, 0.34, s * (w - 0.005)]], 0.42, 14, true);
      mb.set(M.PLAIN, 0x101012);
      mb.box(0, 0.33, s * (w - 0.01), 2.0, 0.12, 0.05);
      mb.box(-0.25, 0.78, s * (w + 0.004), 0.16, 0.035, 0.012);
      mb.box(-1.0, 0.8, s * (w + 0.004), 0.16, 0.035, 0.012);
    }
    mb.set(M.PLAIN, 0x101012);
    mb.box(2.31, 0.42, 0, 0.05, 0.13, 1.1);
    mb.set(M.PLAIN, 0xe8e8e4);
    mb.box(2.34, 0.56, 0, 0.02, 0.1, 0.42);
    mb.box(-2.33, 0.64, 0, 0.02, 0.11, 0.46);
  }
  wheels(mb, l, [-1.42, 1.45], w - 0.07);
  lamps(mb, 2.27, -2.31, 0.66, 0.55, opts.parked);
  if (opts.taxi) {
    mb.set(M.EMIT, 0xffd860, 0, 0, 0.55);
    mb.box(-0.26, 1.52, 0, 0.3, 0.18, 0.62);
    mb.set(M.PLAIN, 0x101010);
    for (const s of [-1, 1]) for (let k = -5; k < 5; k++) mb.box(k * 0.26 + 0.13, 0.68 + (k % 2 ? 0.08 : 0), s * (w + 0.008), 0.26, 0.08, 0.012);
  }
  if (opts.police) {
    mb.set(M.EMIT, 0x2a50ff, 2, 0, 3);
    mb.box(-0.26, 1.52, -0.3, 0.3, 0.14, 0.5);
    mb.set(M.EMIT, 0xff2020, 2, 128, 3);
    mb.box(-0.26, 1.52, 0.3, 0.3, 0.14, 0.5);
    mb.set(M.PAINT, 0x1840b0);
    for (const s of [-1, 1]) mb.box(0, 0.62, s * (w + 0.008), 3.2, 0.18, 0.012);
  }
};

export const suv = (color, opts = {}) => (mb, l) => {
  const w = 0.99;
  const body = l
    ? [[-2.36, 0.48, 1.15, 0.9], [-1.9, 0.42, 1.2], [1.2, 0.42, 1.14], [2.34, 0.48, 0.9, 0.84]]
    : [[-2.38, 0.55, 1.05, 0.84], [-2.3, 0.45, 1.18, 0.95], [-1.9, 0.42, 1.21], [-0.8, 0.42, 1.2], [0.4, 0.42, 1.18], [1.3, 0.42, 1.14], [2.0, 0.42, 1.06, 0.97], [2.28, 0.46, 0.95, 0.9], [2.37, 0.58, 0.8, 0.76]];
  const cabin = l ? [[-2.3, 1.17, 1.25, 0.96], [-2.1, 1.17, 1.8], [0.5, 1.15, 1.78], [1.25, 1.14, 1.18]] : [[-2.32, 1.18, 1.24, 0.96], [-2.22, 1.18, 1.68, 0.98], [-1.9, 1.18, 1.82], [-0.6, 1.17, 1.84], [0.45, 1.16, 1.76], [0.9, 1.15, 1.48, 0.99], [1.28, 1.14, 1.17, 0.96]];
  coachwork(mb, l, color, body, cabin, w);
  if (!l) {
    mb.set(M.PLAIN, 0x141416);
    for (const s of [-1, 1]) {
      mb.box(-0.7, 1.9, s * 0.62, 2.2, 0.05, 0.06);
      mb.box(0, 0.4, s * (w - 0.01), 2.2, 0.2, 0.06);
      for (const x of [-1.48, 1.5]) mb.tube([[x, 0.4, s * (w - 0.1)], [x, 0.4, s * (w - 0.004)]], 0.5, 14, true);
      mb.set(M.PAINT, color);
      mb.ellipsoid(1.05, 1.26, s * (w + 0.1), 0.1, 0.09, 0.12, 8, 5);
      mb.set(M.PLAIN, 0x141416);
    }
    mb.box(2.35, 0.55, 0, 0.05, 0.24, 1.3);
  }
  wheels(mb, l, [-1.48, 1.5], w - 0.07, 0.4, 0.28);
  lamps(mb, 2.32, -2.38, 0.86, 0.62, opts.parked);
};

export const van = (color, stripe) => (mb, l) => {
  const w = 1.05;
  mb.set(M.PAINT, color);
  extrude(mb, [[-2.7, 0.45], [2.5, 0.45], [2.75, 1.1], [2.2, 1.45], [1.55, 2.4], [-2.7, 2.45]], -w, w);
  mb.set(M.DARKGLASS, 0x203040, 0, 0, 0.05);
  extrude(mb, [[2.16, 1.46], [1.62, 2.26], [0.9, 2.26], [0.9, 1.46]], -w - 0.008, w + 0.008);
  mb.set(M.PAINT, stripe);
  for (const s of [-1, 1]) mb.box(-0.7, 1.05, s * (w + 0.006), 3.8, 0.5, 0.01);
  if (!l) {
    mb.set(M.ATLAS, 0xffffff, 0, 30);
    const uv = AT.shop(4);
    for (const s of [-1, 1]) {
      const z = s * (w + 0.014);
      mb.quad(s > 0 ? [-2.2, 1.7, z] : [0.2, 1.7, z], s > 0 ? [0.2, 1.7, z] : [-2.2, 1.7, z], s > 0 ? [0.2, 2.2, z] : [-2.2, 2.2, z], s > 0 ? [-2.2, 2.2, z] : [0.2, 2.2, z], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
    }
    mb.set(M.PLAIN, 0x121214);
    mb.box(2.74, 0.5, 0, 0.08, 0.35, 1.7);
  }
  wheels(mb, l, [-1.75, 1.85], w - 0.1, 0.36, 0.26);
  lamps(mb, 2.74, -2.7, 0.9, 0.76);
};

export const truck = (cab, box) => (mb, l) => {
  mb.set(M.PAINT, cab);
  extrude(mb, [[1.9, 0.7], [4.0, 0.7], [4.15, 1.7], [3.8, 2.9], [1.9, 2.95]], -1.2, 1.2);
  mb.set(M.DARKGLASS, 0x203040, 0, 0, 0.05);
  extrude(mb, [[4.11, 1.78], [3.82, 2.72], [2.9, 2.72], [2.9, 1.78]], -1.21, 1.21);
  mb.set(M.CORRUGATED, box, 0, 0);
  mb.box(-1.35, 1.1, 0, 6.2, 2.55, 2.5);
  mb.set(M.PLAIN, 0x141416);
  mb.box(0, 0.65, 0, 8.2, 0.45, 1.6);
  if (!l) {
    mb.set(M.STEEL, 0xb0b4b8);
    for (const s of [-1, 1]) mb.box(-1.35, 1.05, s * 1.26, 6.25, 0.09, 0.05);
    for (const x of [-4.45, 1.73]) for (const s of [-1.25, 1.25]) mb.box(x, 1.1, s, 0.07, 2.55, 0.07);
  }
  wheels(mb, l, [-3.6, -2.5, 3.1], 1.08, 0.5, 0.32);
  lamps(mb, 4.12, -4.45, 1.05, 0.85);
};

export const bus = (color, opts = {}) => (mb, l) => {
  const w = 1.27;
  mb.set(M.PAINT, color);
  mb.box(0, 0.45, 0, 11.8, 0.95, w * 2);
  mb.box(0, 2.55, 0, 11.8, 0.55, w * 2);
  mb.set(M.PAINT, 0xd8dce0);
  mb.box(0, 3.1, 0, 11.2, 0.2, w * 2 - 0.3);
  mb.box(-1.5, 3.3, 0, 4, 0.22, 1.6);
  // lit interior seen through the windows (dark glass when laid up)
  if (opts.parked) mb.set(M.DARKGLASS, 0x2c3c50, 0, 0, 0.05);
  else mb.set(M.EMIT, 0xcfe0ff, 0, 0, 0.16);
  mb.box(0, 1.4, 0, 11.4, 1.15, w * 2 - 0.5);
  mb.set(M.PAINT, 0x15181c);
  for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) mb.box(-5.8 + i * 1.45, 1.38, s * (w - 0.03), 0.11, 1.2, 0.06);
  mb.set(M.DARKGLASS, 0x28384a, 0, 0, 0.05);
  mb.box(5.88, 1.35, 0, 0.06, 1.2, w * 2 - 0.15);
  mb.box(-5.88, 1.55, 0, 0.06, 0.9, w * 2 - 0.4);
  if (!l) {
    // passengers
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) {
      if ((i * 7 + (s > 0 ? 3 : 0)) % 4 === 0) continue;
      mb.set(M.PLAIN, [0x2a3040, 0x602828, 0x304830, 0x484850][(i + (s > 0 ? 1 : 0)) % 4]);
      mb.box(-5.1 + i * 1.45, 1.42, s * (w - 0.17), 0.42, 0.55, 0.14);
      mb.set(M.PLAIN, 0x8a5a40);
      mb.ellipsoid(-5.1 + i * 1.45, 2.14, s * (w - 0.17), 0.13, 0.16, 0.12, 6, 4);
    }
    mb.set(M.EMIT, 0xffa818, 0, 0, opts.parked ? 0.7 : 1.4);
    mb.box(5.92, 2.66, 0, 0.04, 0.28, 1.7);
    mb.set(M.PLAIN, 0xe8e8e0);
    for (const s of [-1, 1]) mb.box(0.5, 0.78, s * (w + 0.006), 11.0, 0.09, 0.01);
    for (const x of [3.9, -0.6]) for (const s of [1]) { mb.set(M.DARKGLASS, 0x28384a, 0, 0, 0.1); mb.box(x, 0.5, s * (w + 0.004), 1.25, 1.95, 0.012); }
    mb.set(M.PLAIN, 0x101014);
    for (const s of [-1, 1]) mb.box(6.05, 2.0, s * 1.4, 0.12, 0.5, 0.22);
  }
  wheels(mb, l, [-3.6, 3.9], w - 0.1, 0.5, 0.3);
  lamps(mb, 5.91, -5.91, 0.8, 0.95, opts.parked);
};

export const bike = (color) => (mb, l) => {
  const seg = l ? 8 : 16;
  for (const x of [-0.52, 0.52]) {
    mb.set(M.PLAIN, 0x0c0c0e);
    mb.tube(Array.from({ length: seg + 1 }, (_, i) => { const a = (i / seg) * TAU; return [x + Math.cos(a) * 0.33, 0.35 + Math.sin(a) * 0.33, 0]; }), 0.028, 4, false);
    if (!l) { mb.set(M.CHROME, 0xc0c4c8); for (let k = 0; k < 6; k++) { const a = (k / 6) * PI; mb.beam([x + Math.cos(a) * 0.31, 0.35 + Math.sin(a) * 0.31, 0], [x - Math.cos(a) * 0.31, 0.35 - Math.sin(a) * 0.31, 0], 0.008); } }
  }
  mb.set(M.PAINT, color);
  for (const [a, b] of [[[-0.52, 0.35], [-0.18, 0.82]], [[-0.52, 0.35], [0.02, 0.36]], [[0.02, 0.36], [-0.2, 0.9]], [[0.02, 0.36], [0.4, 0.82]], [[-0.18, 0.82], [0.4, 0.82]], [[0.52, 0.35], [0.38, 0.98]]]) mb.beam([a[0], a[1], 0], [b[0], b[1], 0], 0.04);
  mb.set(M.PLAIN, 0x101012);
  mb.box(-0.22, 0.9, 0, 0.24, 0.05, 0.12);
  mb.box(0.4, 1.0, 0, 0.06, 0.05, 0.5);
  mb.set(M.EMIT, 0xffffff, 2, 0, 1.5);
  mb.box(-0.56, 0.72, 0, 0.04, 0.06, 0.06);
};

export const scooter = (color) => (mb) => {
  mb.set(M.PLAIN, 0x0c0c0e);
  for (const x of [-0.4, 0.42]) mb.tube([[x, 0.12, -0.05], [x, 0.12, 0.05]], 0.12, 10, true);
  mb.set(M.PAINT, color);
  mb.box(0, 0.12, 0, 0.8, 0.07, 0.2);
  mb.beam([0.4, 0.15, 0], [0.34, 1.12, 0], 0.05);
  mb.box(0.34, 1.1, 0, 0.05, 0.05, 0.45);
  mb.set(M.EMIT, 0x60ffb0, 0, 0, 1.2);
  mb.box(0.38, 0.9, 0, 0.04, 0.08, 0.08);
};

// ── people ────────────────────────────────────────────────────────────────
const SKIN = [0xe0b090, 0xc89070, 0xa87050, 0x7a4c34, 0xf0c8a8, 0x5c3826];
const HAIR = [0x120c08, 0x2c1a0c, 0x6a4420, 0xb8904c, 0x404044, 0x8a2c14];
export const casual = () => palette({ a: [0x2c3c5c, 0x8a2c28, 0xe8e4dc, 0x1c1c20, 0x3a6a4a, 0xd0a030, 0x6a5a8a, 0x4a7aa8, 0xb86a50], b: [0x1c2434, 0x2c2c30, 0x4a5a78, 0x8a7a62, 0x101014], skin: SKIN, hair: HAIR });
export const office = () => palette({ a: [0x1c2030, 0x2c2c34, 0x3a4458, 0x14141a, 0x6a6e78, 0xd8dce4], b: [0x181a22, 0x2a2c34], skin: SKIN, hair: HAIR });
export const hivis = () => palette({ a: [0xff7a10, 0xe8e020, 0xff9a10], b: [0x2c3040, 0x34302c], skin: SKIN, hair: [0xf0e8e0, 0xf0d020, 0xe86010] });

export function crowd(S) {
  const c = casual(), o = office();
  const mk = (name, look, anim, pal, extra = {}) => new Creature(S, name, human(look), ANIM[anim], { lods: 'person', pal, ...extra });
  return {
    walkA: mk('cWalkA', { torso: 'shirt', hat: 'hair' }, 'walk', c),
    walkB: mk('cWalkB', { torso: 'coat', hat: 'long', hold: 'bag' }, 'walk', c),
    walkC: mk('cWalkC', { torso: 'shirt', hat: 'cap', hold: 'backpack' }, 'walk', c),
    walkD: mk('cWalkD', { torso: 'suit', hat: 'hair', hold: 'phone' }, 'walk', o),
    walkE: mk('cWalkE', { torso: 'dress', hat: 'long' }, 'walk', c),
    talk: mk('cTalk', { torso: 'shirt', hat: 'hair' }, 'talk', c),
    phone: mk('cPhone', { torso: 'coat', hat: 'hair', hold: 'phone' }, 'stand', c),
    stand: mk('cStand', { torso: 'suit', hat: 'long' }, 'stand', o),
    sit: mk('cSit', { torso: 'shirt', hat: 'long' }, 'sit', c),
    sitB: mk('cSitB', { torso: 'suit', hat: 'hair' }, 'sit', o),
    run: mk('cRun', { torso: 'bare', hat: 'cap' }, 'run', c),
    worker: mk('cWorker', { torso: 'shirt', hat: 'helmet', hold: 'tool' }, 'work', hivis()),
    foreman: mk('cForeman', { torso: 'shirt', hat: 'helmet' }, 'walk', hivis()),
    rider: mk('cRider', { torso: 'shirt', hat: 'helmet', hold: 'backpack' }, 'cycle', c),
    scoot: mk('cScoot', { torso: 'coat', hat: 'helmet' }, 'scoot', c),
    // signal-timed crossers: over the main roads, and over the side streets
    crossW: mk('cCrossW', { torso: 'shirt', hat: 'hair' }, 'walk', c, { signal: [24, 26, 0, 0.46] }),
    crossN: mk('cCrossN', { torso: 'coat', hat: 'long', hold: 'bag' }, 'walk', c, { signal: [24, 16, 0, 0.46] }),
    crossA: mk('cCrossA', { torso: 'suit', hat: 'hair', hold: 'phone' }, 'walk', o, { signal: [24, 24, 0, 0.46] }),
  };
}

export const pickWalker = (P_, r) => [P_.walkA, P_.walkB, P_.walkC, P_.walkD, P_.walkE][r.int(0, 4)];

// ── street furniture as instanced props ───────────────────────────────────
export function furniture(S) {
  const set = (name, build, bands = [[0, 0, 90, 115], [90, 115, 320, 380]], extra = {}) => propSet(S, name, build, { variants: 1, bands, cell: 96, ...extra });
  const streetLamp = set('lampN', (mb, l) => {
    mb.set(M.STEEL, 0x3a4048);
    mb.cyl(0, 0, 0, 0.13, 0.08, 7.6, l ? 5 : 9, true, true);
    mb.beam([0, 7.5, 0], [1.7, 7.95, 0], 0.09);
    mb.box(1.85, 7.84, 0, 0.7, 0.14, 0.34);
    mb.set(M.EMIT, 0xfff0d0, 0, 0, 2.4);
    mb.box(1.85, 7.8, 0, 0.56, 0.04, 0.26);
    if (!l) { mb.set(M.STEEL, 0x3a4048); mb.cyl(0, 0, 0, 0.19, 0.16, 0.5, 9, true, true); }
  }, [[0, 0, 120, 150], [120, 150, 900, 1000]]);
  const bench = set('bench', (mb, l) => {
    mb.set(M.TIMBER, 0x8a5c34);
    for (let k = 0; k < 3; k++) mb.box(0, 0.45, -0.18 + k * 0.18, 1.8, 0.04, 0.13);
    for (let k = 0; k < 2; k++) mb.box(0, 0.65 + k * 0.17, -0.32 - k * 0.03, 1.8, 0.12, 0.03);
    mb.set(M.IRON, 0x24282c);
    for (const x of [-0.8, 0.8]) { mb.box(x, 0, 0, 0.06, 0.46, 0.46); mb.box(x, 0, -0.3, 0.06, 0.95, 0.05); }
  }, [[0, 0, 70, 90], [90, 90, 91, 92]]);
  const bin = set('bin', (mb) => {
    mb.set(M.STEEL, 0x2a4438);
    mb.cyl(0, 0, 0, 0.27, 0.3, 0.95, 10, true, true);
    mb.set(M.PLAIN, 0x0c0c0c);
    mb.cyl(0, 0.95, 0, 0.2, 0.2, 0.02, 10, true, false);
  }, [[0, 0, 70, 90], [90, 90, 91, 92]]);
  const bollard = set('bollard', (mb) => {
    mb.set(M.STEEL, 0x50565c);
    mb.cyl(0, 0, 0, 0.09, 0.08, 0.9, 8, true, true);
    mb.set(M.EMIT, 0xb0d8ff, 0, 0, 0.8);
    mb.cyl(0, 0.76, 0, 0.095, 0.095, 0.06, 8, false, true);
  }, [[0, 0, 60, 80], [80, 80, 81, 82]]);
  const cafe = set('cafeSet', (mb, l) => {
    mb.set(M.STEEL, 0xc8ccd0);
    mb.cyl(0, 0, 0, 0.25, 0.04, 0.05, 10, true, true);
    mb.cyl(0, 0.05, 0, 0.03, 0.03, 0.68, 6, false, true);
    mb.cyl(0, 0.73, 0, 0.42, 0.42, 0.035, l ? 8 : 14, true, false);
    for (const s of [-1, 1]) {
      mb.set(M.TIMBER, 0x6a4a30);
      mb.box(s * 0.75, 0.44, 0, 0.42, 0.04, 0.42);
      mb.box(s * 0.96, 0.48, 0, 0.04, 0.48, 0.42);
      mb.set(M.STEEL, 0x30343a);
      for (const dx of [-0.17, 0.17]) for (const dz of [-0.17, 0.17]) mb.box(s * 0.75 + dx, 0, dz, 0.03, 0.44, 0.03);
    }
    if (!l) {
      mb.set(M.PLAIN, 0xf0ece4);
      for (const [x, z] of [[-0.18, 0.1], [0.2, -0.08]]) mb.cyl(x, 0.765, z, 0.035, 0.045, 0.1, 8, true, true);
      mb.set(M.PLAIN, 0x8a3a20);
      mb.box(0.02, 0.765, 0.16, 0.18, 0.03, 0.14);
    }
  }, [[0, 0, 80, 100], [100, 100, 101, 102]]);
  const umbrella = (name, color) => set(name, (mb, l) => {
    mb.set(M.STEEL, 0xd0d4d8);
    mb.cyl(0, 0, 0, 0.035, 0.035, 2.5, 6, true, true);
    mb.set(M.STRIPE, color);
    const n = l ? 6 : 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU;
      mb.sheet([Math.cos(a) * 1.35, 2.18, Math.sin(a) * 1.35], [Math.cos(b) * 1.35, 2.18, Math.sin(b) * 1.35], [0, 2.62, 0], [0, 2.62, 0], [[i * 0.45, 0], [(i + 1) * 0.45, 0], [(i + 0.5) * 0.45, 1], [(i + 0.5) * 0.45, 1]]);
    }
  }, [[0, 0, 110, 140], [140, 140, 360, 420]]);
  const planter = set('planter', (mb, l) => {
    mb.set(M.CONCRETE, 0xa8a49c);
    mb.box(0, 0, 0, 1.3, 0.55, 0.55);
    mb.set(M.LEAFY, 0x4a7a2c);
    for (let i = 0; i < 3; i++) mb.ellipsoid(-0.4 + i * 0.4, 0.62, 0, 0.27, 0.24, 0.27, l ? 6 : 9, 5);
  }, [[0, 0, 70, 90], [90, 90, 260, 300]]);
  const hydrant = set('hydrant', (mb) => {
    mb.set(M.PAINT, 0xb81c10);
    mb.cyl(0, 0, 0, 0.14, 0.12, 0.62, 9, true, true);
    mb.dome(0, 0.62, 0, 0.13, 0.11, 9, 3);
    mb.box(0, 0.38, 0, 0.4, 0.12, 0.12);
  }, [[0, 0, 50, 70], [70, 70, 71, 72]]);
  return { streetLamp, bench, bin, bollard, cafe, umbrellas: [umbrella('umbRed', 0x9a2418), umbrella('umbGreen', 0x1c5c40), umbrella('umbBlue', 0x1c3c74)], planter, hydrant };
}

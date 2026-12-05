// ───────────────────────────────────────────────────────────────────────────
// Shared pieces for the future eras: organic footprints, rippling grid walls,
// pods, air taxis, maglev cars, drones, adaptive crowds.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { M, MB } from '../mesh.js';
import { Creature, palette } from '../rigs.js';
import { human, ANIM } from '../models.js';
import { TAU, PI, lerp } from '../util.js';
import { riverDist } from '../landform.js';

// closed outline of radius fn(angle)
export const outline = (n, fn) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; const r = fn(a); return [Math.cos(a) * r, Math.sin(a) * r]; });
export const grow = (pts, k) => pts.map(([x, z]) => { const l = Math.hypot(x, z) || 1; return [x + (x / l) * k, z + (z / l) * k]; });

// wall subdivided finely enough for vertex ripple; uv in metres
export function gridWall(mb, ptsAt, y0, y1, { rows = null, u0 = 0, dv = 2.6 } = {}) {
  const nr = rows ?? Math.max(1, Math.ceil((y1 - y0) / dv));
  const ring = (k) => ptsAt((k / nr));
  const A = ring(0);
  const n = A.length;
  let lower = A;
  const normals = (pts) => pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [dz / l, 0, -dx / l];
  });
  let nl = normals(lower);
  for (let k = 1; k <= nr; k++) {
    const upper = ring(k);
    const nu = normals(upper);
    const ya = y0 + ((y1 - y0) * (k - 1)) / nr, yb = y0 + ((y1 - y0) * k) / nr;
    let u = u0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const L = Math.hypot(lower[j][0] - lower[i][0], lower[j][1] - lower[i][1]);
      mb.squad(
        [[lower[j][0], ya, lower[j][1]], [lower[i][0], ya, lower[i][1]], [upper[i][0], yb, upper[i][1]], [upper[j][0], yb, upper[j][1]]],
        [nl[j], nl[i], nu[i], nu[j]],
        [[u + L, ya], [u, ya], [u, yb], [u + L, yb]],
      );
      u += L;
    }
    lower = upper;
    nl = nu;
  }
}

export const dry = (g, x, z, m = 14) => riverDist(x, z).edge > m && g.height(x, z) < 8;

// ── vehicles of the coming centuries ──────────────────────────────────────
export const pod = (accent = 0x40e0ff, shell = 0xe8ecf2) => (mb, l) => {
  // a wheel-less lozenge riding a hand's width above the road on a lit keel
  mb.set(M.CHROME, shell);
  mb.ellipsoid(0, 0.74, 0, 1.72, 0.42, 1.0, l ? 10 : 24, l ? 6 : 12);
  mb.set(M.DARKGLASS, 0x1c4c6c, 0, 0, 0.22);
  mb.ellipsoid(-0.08, 1.08, 0, 1.26, 0.78, 0.9, l ? 8 : 22, l ? 5 : 12);
  mb.set(M.CHROME, shell);
  if (!l) {
    for (const s of [-0.5, 0.5]) mb.tube([[-1.28, 1.02, s * 0.8], [-0.78, 1.66, s * 0.9], [0.05, 1.84, s * 0.92], [0.8, 1.62, s * 0.88], [1.35, 0.96, s * 0.75]], 0.035, 5, false);
  }
  const ring = (y, rx, rz, n) => Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * TAU) * rx, y, Math.sin((i / n) * TAU) * rz]);
  mb.set(M.EMIT, accent, 0, 0, 2.4);
  mb.tube(ring(0.36, 1.28, 0.74, l ? 10 : 28), 0.06, l ? 3 : 6, false);
  mb.box(1.7, 0.74, 0, 0.05, 0.08, 0.9);
  mb.set(M.EMIT, 0xff3050, 0, 0, 1.4);
  mb.box(-1.71, 0.74, 0, 0.05, 0.07, 0.8);
  if (!l) {
    mb.set(M.EMIT, accent, 0, 0, 0.7);
    mb.tube(ring(0.2, 0.9, 0.5, 20), 0.025, 4, false);
    for (const x of [-0.45, 0.45]) {
      mb.set(M.PLAIN, 0x2a3440);
      mb.ellipsoid(x, 1.08, 0.25, 0.17, 0.3, 0.2, 8, 6);
      mb.set(M.PLAIN, 0xb88468);
      mb.ellipsoid(x, 1.48, 0.25, 0.11, 0.13, 0.11, 8, 6);
    }
  }
};

export const airTaxi = (accent = 0x60ffd8) => (mb, l) => {
  mb.set(M.CHROME, 0xe4e8f0);
  mb.ellipsoid(0, 0, 0, 2.7, 0.85, 1.15, l ? 10 : 20, l ? 6 : 12);
  mb.set(M.DARKGLASS, 0x102c44, 0, 0, 0.12);
  mb.ellipsoid(0.7, 0.28, 0, 1.55, 0.7, 0.98, l ? 8 : 18, l ? 5 : 10);
  mb.set(M.CHROME, 0xc8d0dc);
  mb.tube([[-2.2, 0.1, 0], [-4.4, 0.5, 0]], (t) => 0.36 - t * 0.24, 8, true);
  const seg = l ? 10 : 24;
  for (const x of [-1.5, 1.6])
    for (const s of [-1, 1]) {
      mb.set(M.CHROME, 0xc8d0dc);
      mb.beam([x * 0.5, 0.2, s * 0.8], [x, 0.45, s * 2.5], 0.2);
      mb.tube(Array.from({ length: seg + 1 }, (_, i) => { const a = (i / seg) * TAU; return [x + Math.cos(a) * 0.95, 0.45, s * 2.5 + Math.sin(a) * 0.95]; }), 0.13, 6, false);
      mb.set(M.EMIT, accent, 0, 0, 1.8);
      mb.tube(Array.from({ length: seg + 1 }, (_, i) => { const a = (i / seg) * TAU; return [x + Math.cos(a) * 0.8, 0.4, s * 2.5 + Math.sin(a) * 0.8]; }), 0.035, 4, false);
      if (!l) {
        mb.set(M.DARKGLASS, 0x80b8e0, 0, 0, 0.35);
        mb.cyl(x, 0.44, s * 2.5, 0.78, 0.78, 0.02, 20, true, false);
      }
    }
  mb.set(M.EMIT, accent, 0, 0, 2.0);
  mb.box(0, -0.86, 0, 2.2, 0.05, 0.5);
  mb.set(M.EMIT, 0xff3040, 2, 0, 4);
  mb.box(-4.4, 0.8, 0, 0.15, 0.15, 0.15);
};

export const maglevCar = (nose) => (mb, l) => {
  const L = 14, w = 1.55;
  const seg = l ? 10 : 22;
  const section = (x, k, h) => Array.from({ length: seg + 1 }, (_, i) => {
    const a = (i / seg) * TAU;
    const c = Math.cos(a), s = Math.sin(a);
    return [x, 1.75 + Math.sign(s) * Math.pow(Math.abs(s), 0.7) * 1.45 * h, Math.sign(c) * Math.pow(Math.abs(c), 0.6) * w * k];
  });
  const xs = nose ? [[-L / 2, 0.94, 0.94], [-L / 2 + 0.4, 1, 1], [L / 2 - 5, 1, 1], [L / 2 - 2.8, 0.9, 0.86], [L / 2 - 1.0, 0.62, 0.55], [L / 2 + 0.5, 0.2, 0.2]] : [[-L / 2, 0.92, 0.92], [-L / 2 + 0.4, 1, 1], [L / 2 - 0.4, 1, 1], [L / 2, 0.92, 0.92]];
  const rings = xs.map(([x, k, h]) => section(x, k, h));
  mb.set(M.CHROME, 0xe0e6ee);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) mb.quad(rings[i][j + 1], rings[i][j], rings[i + 1][j], rings[i + 1][j + 1]);
  for (const r of [rings[0], rings[rings.length - 1]]) {
    const c = [r[0][0], 1.75, 0];
    for (let j = 0; j < seg; j++) { mb.tri(c, r[j], r[j + 1]); mb.tri(c, r[j + 1], r[j]); }
  }
  const win = nose ? L / 2 - 5 : L / 2 - 0.6;
  mb.set(M.DARKGLASS, 0x16384c, 0, 0, 0.1);
  for (const s of [-1, 1]) mb.box((win - L / 2 + 0.6) / 2, 1.75, s * (w + 0.012), win + L / 2 - 0.6, 0.85, 0.02);
  mb.set(M.EMIT, 0xffe4c0, 0, 0, 0.55);
  if (!l) for (let x = -L / 2 + 1.2; x < win - 0.5; x += 1.35) for (const s of [-1, 1]) mb.box(x, 1.9, s * (w + 0.026), 0.95, 0.55, 0.012);
  mb.set(M.EMIT, 0x40d8ff, 3, 0, 2.4);
  for (const s of [-1, 1]) mb.box(0, 0.62, s * (w * 0.86), L - 1.4, 0.1, 0.1);
  mb.set(M.EMIT, 0x2080ff, 0, 0, 1.6);
  mb.box(0, 0.3, 0, L - 2, 0.06, 1.8);
};

export const drone = (accent = 0x80ffe0) => (mb, l) => {
  mb.set(M.CHROME, 0xd8dce4);
  mb.ellipsoid(0, 0, 0, 0.42, 0.18, 0.42, l ? 8 : 16, l ? 4 : 8);
  mb.set(M.EMIT, accent, 0, 0, 3);
  mb.ellipsoid(0.38, -0.03, 0, 0.08, 0.07, 0.1, 6, 4);
  for (const x of [-1, 1]) for (const s of [-1, 1]) {
    mb.set(M.CHROME, 0xb0b8c4);
    mb.beam([x * 0.25, 0, s * 0.25], [x * 0.7, 0.08, s * 0.7], 0.06);
    mb.set(M.DARKGLASS, 0x90c0e8, 0, 0, 0.4);
    mb.cyl(x * 0.7, 0.1, s * 0.7, 0.34, 0.34, 0.015, l ? 8 : 16, true, false);
  }
  mb.set(M.EMIT, accent, 0, 0, 1.2);
  mb.box(0, -0.2, 0, 0.5, 0.025, 0.06);
};

// people of 2200 and later: flowing garments that cycle through colours
export function futureCrowd(S, tag = 'f', adapt = 0.85) {
  const pal = () => palette({ a: [0xe8ecf4, 0x9ae0e8, 0xf0c8e0, 0xd8e8a0, 0xb8c0ff, 0xffd0a0], b: [0x3a4860, 0xc8d0e0, 0x2c3040, 0x70808c], skin: [0xe0b090, 0xc89070, 0xa87050, 0x7a4c34, 0xf0c8a8, 0x5c3826], hair: [0x120c08, 0x2c1a0c, 0x6a4420, 0xe8e8f0, 0x3080a0, 0x8a2c64] });
  const p = pal();
  const mk = (name, look, anim) => new Creature(S, `${tag}${name}`, human(look), ANIM[anim], { lods: 'person', pal: p, adapt });
  return {
    walkA: mk('WalkA', { torso: 'shirt', hat: 'hair', glowTrim: true }, 'walk'),
    walkB: mk('WalkB', { torso: 'robe', hat: 'long', glowTrim: true }, 'walk'),
    walkC: mk('WalkC', { torso: 'dress', hat: 'long' }, 'walk'),
    walkD: mk('WalkD', { torso: 'suit', hat: 'hair', glowTrim: true }, 'walk'),
    talk: mk('Talk', { torso: 'coat', hat: 'hair', glowTrim: true }, 'talk'),
    stand: mk('Stand', { torso: 'robe', hat: 'hood' }, 'stand'),
    sit: mk('Sit', { torso: 'shirt', hat: 'long' }, 'sit'),
    run: mk('Run', { torso: 'shirt', hat: 'hair', glowTrim: true }, 'run'),
    cheer: mk('Cheer', { torso: 'shirt', hat: 'long' }, 'cheer'),
  };
}
export const pickF = (P_, r) => [P_.walkA, P_.walkB, P_.walkC, P_.walkD][r.int(0, 3)];

// a floating screen that bobs and faces a bearing
export function nanoScreen(S, mover, x, y, z, w, h, yaw, programme, seed = 0) {
  mover(S, (m) => {
    m.set(M.BILLBOARD, 0xffffff, programme, 40);
    m.quad([-w / 2, -h / 2, 0.02], [w / 2, -h / 2, 0.02], [w / 2, h / 2, 0.02], [-w / 2, h / 2, 0.02], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    m.quad([w / 2, -h / 2, -0.02], [-w / 2, -h / 2, -0.02], [-w / 2, h / 2, -0.02], [w / 2, h / 2, -0.02], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    m.set(M.EMIT, 0x60e8ff, 3, seed * 37, 2.2);
    for (const s of [-1, 1]) { m.box(0, s * (h / 2 + 0.06) - 0.025, 0, w + 0.2, 0.05, 0.05); m.box(s * (w / 2 + 0.1), -h / 2, 0, 0.05, h, 0.05); }
    for (let i = 0; i < 18; i++) {
      const u = -w / 2 + (i / 17) * w;
      m.box(u, -h / 2 - 0.3 - (i % 3) * 0.17, 0, 0.07, 0.07, 0.07);
    }
  }, (g, t) => {
    g.position.set(x, y + Math.sin(t * 0.8 + seed) * 0.25, z);
    g.rotation.y = yaw + Math.sin(t * 0.3 + seed * 2) * 0.12;
  }, { at: [x, y, z], radius: Math.max(w, h) + 1, far: 700, cast: false });
}

// smooth skin through closed rings P[k][i] = [x, y, z]; mat(k) may switch the
// material per band. Rings with the angle running x -> z face "profile x ring".
export function loft(mb, P, mat = null) {
  const K = P.length, n = P[0].length;
  const N = P.map((ring, k) => ring.map((p, i) => {
    const a = ring[(i + 1) % n], b = ring[(i - 1 + n) % n];
    const u = P[Math.min(K - 1, k + 1)][i], d = P[Math.max(0, k - 1)][i];
    const tx = a[0] - b[0], ty = a[1] - b[1], tz = a[2] - b[2];
    const dx = u[0] - d[0], dy = u[1] - d[1], dz = u[2] - d[2];
    const x = dy * tz - dz * ty, y = dz * tx - dx * tz, z = dx * ty - dy * tx;
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  }));
  let v = 0;
  for (let k = 0; k < K - 1; k++) {
    const L = P[k], U = P[k + 1];
    const dv = Math.hypot(U[0][0] - L[0][0], U[0][1] - L[0][1], U[0][2] - L[0][2]);
    if (mat) mat(k);
    let u = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const du = Math.hypot(L[j][0] - L[i][0], L[j][2] - L[i][2]);
      mb.squad([L[j], L[i], U[i], U[j]], [N[k][j], N[k][i], N[k + 1][i], N[k + 1][j]], [[u + du, v], [u, v], [u, v + dv], [u + du, v + dv]]);
      u += du;
    }
    v += dv;
  }
}

// a curtain of trailing growth spilling over an edge; out = outward unit [x, z]
export function vines(mb, x, y, z, len, seed, out) {
  const [ox, oz] = out;
  const h = (k) => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const greens = [0x4a8a40, 0x5c9a48, 0x3a7458, 0x6c9c3c];
  const sx = -oz, sz = ox; // along the edge
  // a leaf: a pointed two-sided card hanging out from the strand
  const leaf = (px, py, pz, size, turn, tip) => {
    const ax = sx * Math.cos(turn) + ox * Math.sin(turn), az = sz * Math.cos(turn) + oz * Math.sin(turn);
    const a = [px, py + size * 0.45, pz];
    const b = [px + ax * size * 0.42, py, pz + az * size * 0.42];
    const c = [px + ox * size * 0.2, py - size * tip, pz + oz * size * 0.2];
    const d = [px - ax * size * 0.42, py, pz - az * size * 0.42];
    mb.sheet(a, b, c, d);
  };
  // a bushy crown where the strands take hold
  mb.set(M.LEAFY, greens[seed & 1]);
  for (let k = 0; k < 9; k++) {
    const s = (h(k + 31) - 0.5) * 2.2;
    leaf(x + sx * s + ox * (h(k + 41) - 0.3) * 0.6, y + h(k + 51) * 0.45 - 0.1, z + sz * s + oz * (h(k + 41) - 0.3) * 0.6, 0.4 + h(k + 61) * 0.45, h(k + 71) * 6.28, 0.5);
  }
  for (let k = 0; k < 5; k++) {
    const s = (h(k + 4) - 0.5) * 2.4;
    const l = len * (0.3 + h(k + 9) * 0.75);
    const px = x + sx * s, pz = z + sz * s;
    const drift = (h(k) - 0.5) * 0.9;
    const at = (t) => {
      const bow = Math.sin(Math.min(t * 3.2, PI * 0.5)) * 0.42 - t * t * 0.22;
      return [px + ox * bow + sx * drift * t * t, y - l * t, pz + oz * bow + sz * drift * t * t];
    };
    mb.set(M.PLAIN, 0x2c3c1c);
    mb.tube([at(0), at(0.2), at(0.45), at(0.72), at(1)], (t) => 0.045 * (1 - t * 0.8), 3, false);
    mb.set(M.LEAFY, greens[(seed + k) % 4]);
    const n = Math.min(18, Math.max(5, Math.round(l * 2.6)));
    for (let i = 0; i < n; i++) {
      const t = (i + h(i * 7 + k) * 0.8) / n;
      const p = at(Math.min(t, 1));
      const size = (0.42 - t * 0.2) * (0.8 + h(i * 13 + k * 3) * 0.6);
      leaf(p[0] + sx * (h(i + k * 19) - 0.5) * 0.35, p[1], p[2] + sz * (h(i + k * 19) - 0.5) * 0.35, size, h(i * 5 + k) * 2.6 - 1.3, 0.75);
    }
  }
}

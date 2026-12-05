// ───────────────────────────────────────────────────────────────────────────
// 4000. The hill has become one grown arcology: terraces of gardens under
// great branching ribs, galleries and falls inside it, silver rivers of
// machines, fog that condenses into bridges and evaporates again, an aqueduct
// that carries the river's water out of its flank, and a tether to orbit.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GM, OCC } from '../ground.js';
import { M, MB } from '../mesh.js';
import { LEAF } from '../textures.js';
import { P } from '../particles.js';
import { groundCover } from '../flora.js';
import { archMaterials } from '../mats.js';
import { RIVER, riverDist, riverHalfWidth } from '../landform.js';
import { localFall } from '../water.js';
import { swarm, SW } from '../swarm.js';
import { TAU, PI, clamp, lerp, smoothstep, fbm2, rng } from '../util.js';
import { fleet, mover, ribbon, bank, flock, rocks, pebbles } from './common.js';
import { loft, dry, outline, drone, futureCrowd, pickF, vines } from './future_kit.js';

const CZ = -420;
const Y = 3.4;
const LOW = [38, 64, 90, 116, 142, 168, 194];
const UP = Array.from({ length: 12 }, (_, j) => 220 + j * 18);
const TOP = UP[UP.length - 1];
const TETHER = 6200;

const lobe = (th, R, k, amp, ph) => R * (1 + amp * Math.sin(k * th + ph) + amp * 0.45 * Math.sin((2 * k + 1) * th - ph * 1.7));
const lowR = (y) => 222 + (194 - y) * 1.05;
const upR = (j) => lerp(176, 36, Math.pow(j / 11, 0.82));
const envelope = (y) => (y <= 194 ? lowR(y) : y <= 220 ? lerp(222, 176, (y - 194) / 26) : y <= TOP ? upR((y - 220) / 18) : lerp(36, 10, (y - TOP) / 30));
// outline of terrace edge i (0..6 lower, 7.. upper)
const edgeFn = (i) => {
  if (i < LOW.length) return (th) => lobe(th, lowR(LOW[i]), 5, 0.026, i * 1.1);
  const j = i - LOW.length;
  return (th) => lobe(th, upR(j), 3 + (j % 3), 0.085, j * 0.9);
};
const LEVELS = [...LOW, ...UP];
const ring = (n, fn, y) => Array.from({ length: n }, (_, i) => { const th = (i / n) * TAU; const r = fn(th); return [Math.cos(th) * r, y, CZ + Math.sin(th) * r]; });
const polar = (th, r, y) => [Math.cos(th) * r, y, CZ + Math.sin(th) * r];

export default {
  label: '4000',
  baseMat: GM.GRASS,
  water: 'future',
  terrain: { rockEdge: [0.7, 0.9] },

  shape(S) {
    const g = S.ground;
    S.HP = 194;
    g.edit(-440, -860, 440, 20, (x, z, h) => {
      const d = Math.hypot(x, z - CZ);
      if (d <= 160) return 193.4;
      const cone = 193.4 - (d - 160) * 1.5;
      if (d <= 292) return cone;
      // beyond the cone the old hill is planed away into the garden plain
      if (d > 440) return undefined;
      return lerp(Math.max(cone, 4.4), Math.min(h, Math.max(cone, 4.4)), smoothstep(380, 440, d));
    });
    g.edit(-440, -40, 490, 390, (x, z, h) => {
      const e = riverDist(x, z).edge;
      if (e < 10) return undefined;
      const k = Math.min(smoothstep(10, 30, e), smoothstep(-440, -410, x), 1 - smoothstep(466, 490, x), 1 - smoothstep(370, 390, z));
      return lerp(h, Y, k * smoothstep(300, 360, Math.hypot(x, z - CZ)));
    });
    g.paintFn(GM.BIOMOSS, (x, z) => {
      const e = riverDist(x, z).edge;
      if (e < 1) return 0;
      const n = fbm2(x / 80 + 5, z / 80, 3);
      return e < 12 ? 0.8 : n > 0.12 ? clamp((n - 0.12) * 5, 0, 0.9) : 0;
    });
    g.paintFn(GM.LAWN, (x, z) => (Math.hypot(x, z - CZ) < 440 && riverDist(x, z).edge > 12 ? 0.75 : 0));
    // plazas and radiating walks of living stone
    g.paintFn(GM.NANO, (x, z) => {
      const d = Math.hypot(x, z - CZ);
      const apron = d > 386 && d < 414 ? 1 : 0;
      const th = Math.atan2(z - CZ, x);
      const spoke = d > 400 && d < 560 && Math.abs(Math.sin(th * 8 + Math.sin(d / 40) * 0.6)) < 0.5 * (9 / d) * 8 ? 0.9 : 0;
      return riverDist(x, z).edge > 12 ? Math.max(apron, spoke) : 0;
    });
    g.markCircle(0, CZ, 392, OCC.BUILD);
  },

  build(S) {
    S.box.max.y = TETHER + 100;
    const F = S.flora;
    F.define('ftree', 'broad', { h: 9, leaf: 0x66c4a4 }, { variants: 3, recolor: 0.8 });
    F.define('ftree2', 'broad', { h: 7.5, leaf: 0xb496e0 }, { recolor: 0.9 });
    F.define('ftree3', 'broad', { h: 6, leaf: 0xeca0b8 }, { recolor: 0.9 });
    F.define('fwill', 'willow', { h: 11, leaf: 0x9cdcc4 }, { recolor: 0.75 });
    F.define('fpalm', 'palm', { h: 10, leaf: 0x70b870 });
    F.define('cypress', 'cypress', { h: 12, leaf: 0x4c8a70 });
    F.define('shrub', 'shrub', { h: 1.4, leaf: 0x4c9a70 });
    F.define('bloom', 'flowers', { h: 0.55, leaf: 0xff90d0 }, { band: 'small' });
    F.define('bloom2', 'flowers', { h: 0.45, leaf: 0xb0a0ff }, { band: 'small' });
    F.define('reed', 'clump', { h: 1.9, cell: LEAF.REED, leaf: 0xa8c4a0, aspect: 0.5, spread: 0.9 }, { band: 'mid' });
    F.define('grass', 'clump', { h: 0.6, cell: LEAF.GRASS, leaf: 0x78c090, aspect: 0.9, spread: 0.45 }, { cast: false });
    F.define('lily', 'lily', { h: 0.2, leaf: 0x5a9a70 }, { band: 'mid' });

    const C = { P: futureCrowd(S, 'q', 1.0), glass: new MB(192) };
    terraces(S, C);
    upper(S, C);
    crown(S, C);
    ribs(S, C);
    cascades(S, C);
    silverRivers(S, C);
    fogWorks(S, C);
    growing(S, C);
    tether(S, C);
    buds(S, C);
    aqueduct(S, C);
    plain(S, C);
    machines(S, C);
    sky(S, C);
    waterside(S, C);
    vegetation(S);

    for (const mesh of C.glass.build(archMaterials(S.i, 'static', { camLocal: S.camLocal, seeThrough: true, key: 'see' }), S.trans)) {
      S.add(mesh, { trans: true, refl: false, cast: false, box: mesh.userData.box, max: mesh.userData.range > 0 ? mesh.userData.range : Infinity });
    }
  },
};

// an arched, lit opening in a wall facing radially outward
function opening(mb, th, r, y, w, h, warm = true) {
  const [x, , z] = polar(th, r, y);
  mb.push(x, y, z, PI / 2 - th);
  const pts = [[-w / 2, 0]];
  const n = 8;
  for (let i = 0; i <= n; i++) { const a = PI - (i / n) * PI; pts.push([Math.cos(a) * (w / 2), h - w / 2 + Math.sin(a) * (w / 2)]); }
  pts.push([w / 2, 0]);
  mb.set(M.DARKGLASS, warm ? 0xffc890 : 0x80d8ff, 0, 0, 0.55);
  for (let i = 1; i < pts.length - 1; i++) mb.tri([pts[0][0], pts[0][1], 0.35], [pts[i + 1][0], pts[i + 1][1], 0.35], [pts[i][0], pts[i][1], 0.35]);
  mb.set(M.NANOWHITE, 0xeef2f6);
  mb.tube(pts.map(([px, py]) => [px, py, 0.45]), 0.2, 5, false);
  mb.detail(2);
  mb.set(M.NANOWHITE, 0xeef2f6);
  mb.box(0, 0, 0.42, 0.09, h - 0.1, 0.09);
  for (let yy = 1.15; yy < h - w / 2; yy += 2.2) mb.box(0, yy, 0.42, w, 0.07, 0.07);
  // a figure at the window
  mb.set(M.PLAIN, 0x1c2430);
  mb.ellipsoid(w * 0.18, 0.85, 0.42, 0.2, 0.62, 0.05, 7, 7);
  mb.ellipsoid(w * 0.18, 1.62, 0.42, 0.13, 0.15, 0.05, 7, 6);
  mb.detail(0);
  mb.pop();
}

// the slab of one terrace in section, with its garden, rail, lamps and life
function slab(S, C, i, rIn, opts = {}) {
  const mb = S.mb;
  const r = S.rand;
  const y = LEVELS[i];
  const edge = edgeFn(i);
  const mean = i < LOW.length ? lowR(y) : upR(i - LOW.length);
  const n = clamp(Math.round(mean * 0.9), 72, 260);
  const profile = [
    [(th) => rIn(th), y - 8.5],
    [(th) => lerp(rIn(th), edge(th), 0.5), y - 4.2],
    [(th) => edge(th) - 3.2, y - 1.8],
    [(th) => edge(th) - 0.3, y - 0.4],
    [(th) => edge(th) + 0.3, y + 0.75],
    [(th) => edge(th) - 0.35, y + 1.35],
    [(th) => edge(th) - 1.3, y + 1.02],
    [(th) => edge(th) - 7.0, y + 1.0],
    [(th) => rIn(th) - 3, y + 1.03],
  ];
  const rings = profile.map(([fn, yy]) => ring(n, fn, yy));
  loft(mb, rings, (k) => {
    if (k < 3) mb.set(M.IRIDESCENT, 0x8ab0c8, 1, 0, 0.3);
    else if (k < 6) mb.set(M.NANOWHITE, 0xeef2f6);
    else if (k === 6) mb.set(M.PAVE, 0xdde2e8);
    else mb.set(M.LEAFY, 0x3c7a50);
  });
  // glowing seam beneath the lip
  mb.set(M.EMIT, [0x50e0ff, 0xc080ff, 0x60ffb0][i % 3], 3, (i * 41) % 255, 1.9);
  const seam = ring(n, (th) => edge(th) - 1.55, y - 1.15);
  mb.tube([...seam, seam[0]], 0.22, 5, false);
  mb.detail(1);
  mb.set(M.EMIT, 0x90f0ff, 3, (i * 71) % 255, 1.2);
  const seam2 = ring(n, (th) => lerp(rIn(th), edge(th), 0.52), y - 4.2);
  mb.tube([...seam2, seam2[0]], 0.14, 4, false);
  // ribs under the slab
  mb.set(M.NANOWHITE, 0xe4eaf0);
  const nr = Math.round((TAU * mean) / 19);
  for (let k = 0; k < nr; k++) {
    const th = (k / nr) * TAU;
    const a = rIn(th), b = edge(th);
    mb.tube([polar(th, a, y - 8.7), polar(th + 0.004, lerp(a, b, 0.5), y - 4.6), polar(th, b - 2.4, y - 1.8)], (t) => 0.62 - t * 0.38, 7, false);
  }
  mb.detail(2);
  // glass rail
  const rail = ring(n * 2, (th) => edge(th) - 1.15, y + 2.08);
  mb.set(M.NANOWHITE, 0xeef2f6);
  mb.tube([...rail, rail[0]], 0.055, 4, false);
  for (let k = 0; k < rail.length; k += 2) mb.box(rail[k][0], y + 1.0, rail[k][2], 0.06, 1.08, 0.06);
  mb.detail(0);
  // hanging gardens spilling over the lip
  const per = TAU * mean;
  const hang = Math.round(per / 4.4);
  for (let k = 0; k < hang; k++) {
    const th = (k / hang) * TAU + r.range(-0.003, 0.003);
    const v = fbm2(Math.cos(th) * 9 + i * 3.1, Math.sin(th) * 9, 2);
    if (v < -0.08) continue;
    const [x, , z] = polar(th, edge(th) + 0.35, y);
    const len = 1.2 + clamp(v + 0.3, 0, 0.8) * 5.5;
    mb.detail(1);
    vines(mb, x, y + 0.7, z, len, k + i * 7, [Math.cos(th), Math.sin(th)]);
    if (k % 4 === 0) {
      mb.detail(2);
      mb.set(M.LIVING, 0x5c8c60, 0, 0, 1.0);
      mb.tube([[x, y + 0.3, z], [x + r.range(-0.4, 0.4), y - len * 0.9, z + r.range(-0.4, 0.4)], [x, y - len * 1.6, z]], (t) => 0.1 - t * 0.07, 4, false);
      mb.set(M.EMIT, r.pick([0xff90d0, 0x90ffe0, 0xb0a0ff]), 3, r.int(0, 255), 2.2);
      mb.ellipsoid(x, y - len * 1.6 - 0.16, z, 0.16, 0.2, 0.16, 7, 5);
    }
    mb.detail(0);
  }
  if (opts.bare) return;
  // gardens: trees, flowers, lamps, people
  const open = opts.open ?? 24;
  const trees = Math.round(per / 15);
  for (let k = 0; k < trees; k++) {
    const th = r() * TAU;
    const rr = r.range(edge(th) - open, edge(th) - 9);
    const [x, , z] = polar(th, rr, 0);
    S.flora.add(r.pick(['ftree', 'ftree2', 'ftree3', 'cypress', 'fpalm', 'ftree']), x, z, r.range(0.45, 0.85), r() * TAU, y + 1.0);
  }
  for (let k = 0; k < per / 2.6; k++) {
    const th = r() * TAU;
    const [x, , z] = polar(th, r.range(edge(th) - 16, edge(th) - 7.4), 0);
    S.flora.add(k % 5 === 0 ? 'shrub' : k % 2 ? 'bloom' : 'bloom2', x, z, r.range(0.8, 1.7), r() * TAU, y + 1.0);
  }
  const lamps = Math.round(per / 26);
  for (let k = 0; k < lamps; k++) {
    const th = (k / lamps) * TAU;
    const [x, , z] = polar(th, edge(th) - 7.2, 0);
    mb.detail(1);
    mb.set(M.NANOWHITE, 0xe8ecf2);
    mb.tube([[x, y + 1, z], [x, y + 3.6, z]], 0.07, 5, false);
    mb.set(M.EMIT, [0xa0fff0, 0xffd8a0, 0xd0b0ff][k % 3], 0, 0, 2.6);
    mb.ellipsoid(x, y + 3.9, z, 0.34, 0.34, 0.34, 10, 7);
    mb.detail(0);
  }
  const path = S.paths.add(ring(Math.round(n / 2), (th) => edge(th) - 4.2, y + 1.06));
  const walkers = Math.round(per / (opts.density ?? 12));
  for (let k = 0; k < walkers; k++) pickF(C.P, r).walk(path, 1, { speed: r.range(0.7, 1.35), spread: 2.2 });
  for (let k = 0; k < per / 34; k++) {
    const th = r() * TAU;
    const [x, , z] = polar(th, r.range(edge(th) - 15, edge(th) - 8), 0);
    [C.P.talk, C.P.sit, C.P.stand, C.P.talk][k % 4 | 0].place(x, z, r() * TAU, 1, y + 1.02);
  }
  // glinting motes over the beds
  for (let k = 0; k < 10; k++) {
    const th = (k / 10) * TAU + i;
    const [x, , z] = polar(th, edge(th) - 10, 0);
    S.glints.emit({ pos: [x, y + 2.4, z], vel: [0, 0.25, 0], count: 9, life: 4, size: [0.1, 0.05], type: P.GLINT, spread: 6, alpha: 0.9 });
  }
}

// ── the lower galleries around the hill ───────────────────────────────────
function terraces(S, C) {
  const mb = S.mb;
  const r = S.rand;
  // i = -1 is the ground-level arcade the whole mountain stands on
  for (let i = -1; i < LOW.length; i++) {
    const y = i < 0 ? 4.2 : LOW[i];
    const next = i + 1 < LOW.length ? lowR(LOW[i + 1]) : upR(0);
    const rIn = (th) => lobe(th, next - 22, 5, 0.012, i * 1.1);
    if (i >= 0) slab(S, C, i, rIn, { open: 22, density: i < 3 ? 15 : 11 });
    // the glazed wall of the gallery behind this terrace
    const h = (i + 1 < LOW.length ? LOW[i + 1] : UP[0]) - y;
    const wr = (k) => (th) => lobe(th, next - 24 + k, 7, 0.008, i * 2.3);
    const n = clamp(Math.round(next * 0.8), 72, 220);
    loft(mb, [ring(n, wr(0), y + 0.9), ring(n, wr(1.6), y + h * 0.4), ring(n, wr(0.4), y + h * 0.72), ring(n, wr(-2), y + h - 7.4)], () => mb.set(M.SOLARGLASS, 0x3c6c84));
    const count = Math.round((TAU * (next - 24)) / 12.5);
    for (let k = 0; k < count; k++) {
      const th = ((k + 0.5) / count) * TAU;
      const rr = wr(1.45)(th);
      opening(mb, th, rr, y + 1.0, (i < 0 ? 6.5 : 4.6) + (k % 3), i < 0 ? 15 + (k % 4) * 2 : Math.min(h - 10, 8 + (k % 4)), (k + i + 5) % 5 !== 0);
      if (k % 6 === 0) { const [x, , z] = polar(th, rr + 5, 0); S.light(x, z, 9, 0xffd0a0, 0.2, 0); }
    }
    // tree-columns carrying the terrace above
    const lipR = i + 1 < LOW.length ? edgeFn(i + 1) : edgeFn(LOW.length);
    const cols = Math.round((TAU * next) / 27);
    const under = h - 2.6;
    for (let k = 0; k < cols; k++) {
      const th = (k / cols) * TAU + i * 0.11;
      const base = polar(th, lipR(th) - 9, y + 0.8);
      const fork = polar(th, lipR(th) - 8, y + h * 0.42);
      mb.set(M.LIVING, 0x86906a, 0, 0, 0.55);
      mb.tube([base, polar(th + 0.003, lipR(th) - 8.6, y + h * 0.22), fork], (t) => 1.05 - t * 0.42, 9, false);
      for (const [dt, dr] of [[-0.018, -4.6], [0.018, -4.6], [0, -1.8]]) {
        const th2 = th + dt * (300 / next);
        mb.tube([fork, polar((th + th2) / 2, lipR(th) + dr - 2.4, y + h * 0.66), polar(th2, lipR(th2) + dr, y + under)], (t) => 0.55 - t * 0.28, 7, false);
      }
      mb.detail(2);
      mb.set(M.EMIT, 0x90ffe0, 3, (k * 23) % 255, 2.2);
      mb.ellipsoid(fork[0], fork[1] + 0.5, fork[2], 0.5, 0.5, 0.5, 8, 6);
      mb.detail(0);
      if (k % 3 === 1) { const [x, , z] = polar(th + 0.01, lipR(th) - 15, 0); [C.P.talk, C.P.sit, C.P.stand][k % 3].place(x, z, r() * TAU, 1, y + 1.02); }
    }
  }
}

// ── the upper tiers, petal over petal ─────────────────────────────────────
function upper(S, C) {
  const mb = S.mb;
  for (let j = 0; j < UP.length; j++) {
    const i = LOW.length + j;
    const y = UP[j];
    const rd = upR(j) * 0.56;
    const rIn = (th) => lobe(th, rd, 3 + (j % 3), 0.05, j * 0.9);
    slab(S, C, i, rIn, { open: upR(j) * 0.34 + 4, density: 12 });
    const below = j === 0 ? LOW[LOW.length - 1] : UP[j - 1];
    const wr = (k) => (th) => lobe(th, rd + k, 6, 0.04, j * 1.7);
    const n = clamp(Math.round(rd * 1.6), 48, 180);
    const h = y - below;
    loft(mb, [ring(n, wr(1.5), below + 0.9), ring(n, wr(3), below + h * 0.35), ring(n, wr(0.6), below + h * 0.62), ring(n, wr(-1), y - 7.6)], () => mb.set(M.SOLARGLASS, j % 2 ? 0x4c7898 : 0x58908c));
    const count = Math.max(8, Math.round((TAU * rd) / 10));
    for (let k = 0; k < count; k++) {
      const th = ((k + 0.5) / count) * TAU + j * 0.2;
      opening(mb, th, wr(2.9)(th), below + 1.2, 3.6 + (k % 2), Math.min(h - 8, 7 + (k % 3)), (k + j) % 4 !== 0);
    }
    // slender stays out to the lip
    const stays = Math.max(6, Math.round((TAU * upR(j)) / 60));
    const edge = edgeFn(i);
    for (let k = 0; k < stays; k++) {
      const th = (k / stays) * TAU + j * 0.31;
      mb.set(M.NANOWHITE, 0xeef2f6);
      mb.tube([polar(th, wr(1.5)(th), below + 1), polar(th, (wr(2)(th) + edge(th)) / 2, below + h * 0.5), polar(th, edge(th) - 4.5, y - 2.6)], (t) => 0.5 - t * 0.2, 7, false);
    }
  }
  S.point(0, 232, CZ + 190, 80, 0x80e0ff, 1.0, 0);
}

// ── the crown: open petals round the foot of the tether ───────────────────
function crown(S, C) {
  const mb = S.mb;
  const y0 = TOP + 1;
  for (let k = 0; k < 9; k++) {
    const th = (k / 9) * TAU;
    const P_ = [];
    for (let s = 0; s <= 14; s++) {
      const u = s / 14;
      const r = 12 + Math.sin(u * PI * 0.62) * 36 - Math.max(0, u - 0.75) * 10;
      const w = Math.sin(u * PI * 0.92 + 0.12) * 0.26;
      const y = y0 + u * 52;
      P_.push([polar(th - w, r, y), polar(th - w * 0.35, r + 3.2, y - 0.5), polar(th + w * 0.35, r + 3.2, y - 0.5), polar(th + w, r, y)]);
    }
    for (let s = 0; s < 14; s++)
      for (let c = 0; c < 3; c++) {
        mb.set(M.IRIDESCENT, c === 1 ? 0xb0d0e0 : 0x98b8d8, 1, 0, 0.4);
        mb.sheet(P_[s][c + 1], P_[s][c], P_[s + 1][c], P_[s + 1][c + 1]);
      }
    mb.set(M.NANOWHITE, 0xf0f4f8);
    mb.tube(P_.map((q) => q[0]), 0.5, 6, false);
    mb.tube(P_.map((q) => q[3]), 0.5, 6, false);
    mb.set(M.EMIT, 0xa0f0ff, 3, k * 28, 2.4);
    mb.ellipsoid(...P_[14][1], 1.1, 1.1, 1.1, 10, 7);
  }
  mb.set(M.NANOWHITE, 0xf0f4f8);
  mb.lathe(0, CZ, [[22, y0 - 1], [14, y0 + 8], [7, y0 + 22], [8.5, y0 + 34], [4.4, y0 + 60], [3.2, y0 + 70]], 28);
  mb.set(M.EMIT, 0x90e8ff, 3, 0, 2.2);
  for (const [r, h] of [[15, 7], [9, 21], [9.6, 33]]) mb.tube(Array.from({ length: 33 }, (_, k) => polar((k / 32) * TAU, r, y0 + h)), 0.28, 5, false);
  S.point(0, y0 + 30, CZ + 30, 90, 0x90d8ff, 1.2, 0);
}

// ── great ribs, their branches, and the lace between them ─────────────────
function ribs(S) {
  const mb = S.mb;
  const N = 12;
  const rib = (k, y) => {
    const th = (k / N) * TAU + 0.2 * Math.sin(y / 105 + k * 0.7) + 0.13;
    const base = envelope(Math.max(y, 0));
    const off = y < 40 ? lerp(30, 13, y / 40) : y > TOP ? lerp(13, 3, (y - TOP) / 30) : 13 + 7 * Math.sin(y / 47 + k * 1.9);
    return polar(th, base + off + (y > 194 && y < 240 ? (240 - y) * 0.18 : 0), y);
  };
  const path = (k, y0, y1, step = 9) => {
    const out = [];
    for (let y = y0; y < y1; y += step) out.push(rib(k, y));
    out.push(rib(k, y1));
    return out;
  };
  for (let k = 0; k < N; k++) {
    mb.set(M.IRIDESCENT, 0xa8c0d8, 1, 0, 0.3);
    mb.tube(path(k, -3, TOP + 28), (t) => 5.4 * (1 - t) * (1 - t * 0.2) + 1.0, 11, false);
    // a bright vein riding the outer face of every rib
    mb.set(M.EMIT, 0x70e8ff, 3, k * 21, 1.6);
    mb.tube(path(k, 2, TOP + 20, 12).map(([x, y, z]) => { const dx = x, dz = z - CZ, l = Math.hypot(dx, dz); const rr = 5.4 * (1 - y / 450) + 1.15; return [x + (dx / l) * rr, y, z + (dz / l) * rr]; }), 0.2, 4, false);
    // branches reaching to the neighbouring rib
    for (const [y, rise] of [[46, 70], [128, 66], [222, 62], [300, 52], [360, 42]]) {
      const dir = (k + (y > 200 ? 1 : 0)) % 2 ? 1 : -1;
      const a = rib(k, y), b = rib(k + dir, y + rise), m = rib(k + dir * 0.5, y + rise * 0.62);
      const mid = [m[0] * 1.012, m[1], CZ + (m[2] - CZ) * 1.012];
      mb.set(M.IRIDESCENT, 0x98b8d0, 1, 0, 0.3);
      mb.tube([a, mid, b], (t) => lerp(2.4, 1.1, t) * (1 - y / 700), 8, false);
      mb.detail(1);
      mb.set(M.NANOWHITE, 0xeef2f6);
      const m2 = rib(k + dir * 0.28, y + rise * 0.75);
      mb.tube([mid, [m2[0] * 1.02, m2[1] + 6, CZ + (m2[2] - CZ) * 1.02], rib(k, y + rise * 1.08)], (t) => lerp(0.85, 0.35, t), 6, false);
      mb.detail(0);
    }
    // lace trusses: finer the closer you come
    for (let y = 204; y < TOP; y += 15) {
      const a = rib(k, y), b = rib(k + 1, y + 15), c = rib(k + 1, y), d = rib(k, y + 15);
      mb.detail(1);
      mb.set(M.NANOWHITE, 0xe0e8f0);
      mb.beam(a, b, 0.42);
      mb.beam(c, d, 0.42);
      mb.detail(2);
      mb.set(M.NANOWHITE, 0xe0e8f0);
      const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
      for (const t of [0.25, 0.5, 0.75]) {
        mb.beam(mix(a, c, t), mix(d, b, t), 0.12);
        mb.beam(mix(a, d, t), mix(c, b, t), 0.12);
      }
      mb.set(M.CHROME, 0xd8e8f8);
      mb.ellipsoid(...mix(a, b, 0.5), 0.7, 0.7, 0.7, 8, 6);
      mb.detail(0);
    }
    // fractal fronds at the tips
    const frond = (p, dx, dy, dz, len, rad, depth) => {
      const q = [p[0] + dx * len, p[1] + dy * len, p[2] + dz * len];
      mb.set(M.NANOWHITE, 0xf0f4fa);
      mb.beam(p, q, rad, rad * 0.6);
      if (depth <= 0) {
        mb.set(M.EMIT, 0xc0f0ff, 3, (len * 900) & 255, 2.6);
        mb.box(q[0], q[1] - 0.14, q[2], 0.28, 0.28, 0.28);
        return;
      }
      if (depth === 1) mb.detail(1);
      const ang = Math.atan2(dz, dx);
      for (const [da, up] of [[-0.9, 0.7], [0.9, 0.7], [0, 1.3]]) {
        const ex = Math.cos(ang + da) * 0.7, ez = Math.sin(ang + da) * 0.7;
        const l = Math.hypot(ex, up, ez);
        frond(q, ex / l, up / l, ez / l, len * 0.66, rad * 0.6, depth - 1);
      }
      mb.detail(0);
    };
    for (const y of [150, 258, 330]) {
      const p = rib(k, y);
      const dx = p[0], dz = p[2] - CZ, l = Math.hypot(dx, dz);
      frond(p, (dx / l) * 0.8, 0.6, (dz / l) * 0.8, 13, 0.8, 3);
    }
  }
}

// ── falls: from lip to terrace, and long ones from the high tiers ─────────
function cascades(S, C) {
  const mb = S.mb;
  const spots = [
    // [upper level index, angle]
    [1, 1.42], [2, 1.86], [3, 1.15], [4, 1.62], [5, 2.05], [6, 1.3], [2, 0.5], [4, 2.75], [3, -0.55], [5, 3.65], [7, 1.7], [9, 1.25], [11, 2.0], [13, 0.85], [8, -0.9], [10, 3.3],
  ];
  for (const [i, th] of spots) {
    const y = LEVELS[i];
    const edge = edgeFn(i)(th);
    const lip = polar(th, edge + 0.55, y + 0.9);
    const below = LEVELS[i - 1];
    const w = i < LOW.length ? 6.5 : 4.5;
    localFall(S, lip, [Math.cos(th), Math.sin(th)], w, y + 0.9 - below - 1.05, { push: 3.2 });
    // spout and catch basin
    mb.set(M.NANOWHITE, 0xf0f4f8);
    for (const s of [-1, 1]) mb.tube([polar(th + (s * (w / 2 + 0.4)) / edge, edge - 3.5, y + 1.3), polar(th + (s * (w / 2 + 0.4)) / edge, edge + 1.4, y + 1.1)], 0.42, 7, false);
    const foot = polar(th, edge + 3.75, below + 1.02);
    mb.set(M.DARKGLASS, 0x4ab0c8, 0, 0, 0.18);
    mb.cyl(foot[0], below + 1.0, foot[2], w * 0.9, w * 0.9, 0.1, 28, true, false);
    mb.set(M.NANOWHITE, 0xeef2f6);
    mb.tube(Array.from({ length: 29 }, (_, k) => { const a = (k / 28) * TAU; return [foot[0] + Math.cos(a) * w * 0.95, below + 1.25, foot[2] + Math.sin(a) * w * 0.95]; }), 0.3, 6, false);
    S.ground.markCircle(foot[0], foot[2], w, OCC.KEEP);
  }
  // falls inside the galleries, from the roof of one terrace to the next
  for (let i = 0; i < LOW.length - 1; i++) {
    for (let k = 0; k < 4; k++) {
      const th = 0.55 + k * 0.62 + i * 0.23;
      const top = LOW[i + 1];
      const edge = edgeFn(i + 1)(th) - 14;
      localFall(S, polar(th, edge, top - 5.4), [Math.cos(th), Math.sin(th)], 2.6, top - 5.4 - LOW[i] - 1.1, { push: 0.8, spray: k % 2 === 0 });
      const foot = polar(th, edge + 0.8, LOW[i] + 1.02);
      mb.set(M.DARKGLASS, 0x4ab0c8, 0, 0, 0.22);
      mb.cyl(foot[0], LOW[i] + 1.0, foot[2], 3.4, 3.4, 0.1, 24, true, false);
      mb.set(M.NANOWHITE, 0xeef2f6);
      mb.tube(Array.from({ length: 25 }, (_, j) => { const a = (j / 24) * TAU; return [foot[0] + Math.cos(a) * 3.6, LOW[i] + 1.22, foot[2] + Math.sin(a) * 3.6]; }), 0.24, 5, false);
      S.light(foot[0], foot[2], 8, 0x70e0ff, 0.24, 0);
    }
  }
}

// ── silver rivers: machines running in channels, down and out ─────────────
function silverRivers(S) {
  const mb = S.mb;
  for (let k = 0; k < 4; k++) {
    const th0 = 0.35 + k * (TAU / 4);
    const pts = [];
    for (let i = 0; i <= 22; i++) {
      const u = i / 22;
      const y = (1 - u) * (TOP - 6) + u * 6;
      const th = th0 + u * 2.9 * (k % 2 ? 1 : -1);
      const [x, , z] = polar(th, envelope(y) + 8 + Math.sin(u * 17) * 2.5, 0);
      pts.push([x, y + 2, z]);
    }
    // the channel they run in: a silver half-pipe
    const fine = [];
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    for (let i = 0; i <= 260; i++) { const v = curve.getPoint(i / 260); fine.push([v.x, v.y - 1.2, v.z]); }
    mb.set(M.IRIDESCENT, 0xc8d4e0, 0, 1, 0.2);
    mb.tube(fine, 1.15, 9, false);
    mb.set(M.NANOWHITE, 0xeef2f6);
    for (const s of [-1.45, 1.45]) {
      mb.detail(1);
      mb.tube(fine.map(([x, y, z]) => { const l = Math.hypot(x, z - CZ); return [x + (x / l) * s, y + 0.75, z + ((z - CZ) / l) * s]; }), 0.17, 5, false);
      mb.detail(0);
    }
    swarm(S, { mode: SW.STREAM, count: 11000, size: 0.2, box: [-420, 0, CZ - 420, 420, TOP + 10, CZ + 420], path: pts, speed: 16, radius: 1.5, extent: [1, 0.45, 1], color: 0xdce4f0, glowColor: 0x90d8ff, glow: 0.7, seed: 60 + k });
  }
  // and out over the plain to the river
  [[[-40, -28], [-110, 40], [-70, 130], [-130, 200], [-124, 296]], [[70, -30], [150, 30], [140, 140], [220, 220], [240, 300], [226, 420]], [[-270, -130], [-340, -20], [-330, 90], [-286, 190]]].forEach((line, k) => {
    ribbon(S, line, 6.5, M.IRIDESCENT, 0xc0ccd8, { lift: 0.07, p1: 0, p2: 1, step: 4 });
    mb.set(M.NANOWHITE, 0xeef2f6);
    for (const s of [-3.5, 3.5]) mb.tube(line.map(([x, z], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)]; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [x - (dz / l) * s, S.ground.height(x, z) + 0.2, z + (dx / l) * s]; }), 0.28, 6, false);
    swarm(S, { mode: SW.STREAM, count: 7000, size: 0.075, box: [-360, 0, -140, 260, 12, 430], path: line.map(([x, z]) => [x, S.ground.height(x, z) + 0.42, z]), speed: 6, radius: 2.8, extent: [1, 0.1, 1], color: 0xe0e8f4, glowColor: 0xa0e0ff, glow: 0.9, seed: 70 + k, range: [900, 1300] });
    S.ground.markLine(line, 5, OCC.ROAD);
    for (let i = 0; i < line.length - 1; i++) for (let t = 0; t < 1; t += 0.25) S.light(lerp(line[i][0], line[i + 1][0], t), lerp(line[i][1], line[i + 1][1], t), 9, 0x90d8ff, 0.14, 0);
  });
}

// ── utility fog: bridges, walks and vehicles that condense and evaporate ──
function fogShape(S, { at, count, size, period, fill, color = 0x8a9cc4, glow = 0x80e8ff, box, seed, phase = 0 }) {
  swarm(S, {
    mode: SW.FOG, count, size, period, extent: [3.5, 0, 0], box, color, glowColor: glow, glow: 1.0, seed, range: [900, 1300],
    fill: (i, rnd, A, B, s) => {
      fill(i / count, rnd, B);
      A[0] = B[0] + rnd.range(-12, 12);
      A[1] = B[1] + rnd.range(-5, 14);
      A[2] = B[2] + rnd.range(-12, 12);
      s[2] = phase + (at ? at(B) : 0);
    },
  });
}

function fogBridge(S, a, b, w, seed, phase, glow) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const L = Math.hypot(dx, dz);
  const nx = -dz / L, nz = dx / L;
  const rise = L * 0.09;
  const pt = (t, s, h) => [a[0] + dx * t + nx * s, a[1] + dy * t + Math.sin(t * PI) * rise + h, a[2] + dz * t + nz * s];
  const box = [Math.min(a[0], b[0]) - 16, Math.min(a[1], b[1]) - 16, Math.min(a[2], b[2]) - 16, Math.max(a[0], b[0]) + 16, Math.max(a[1], b[1]) + rise + 18, Math.max(a[2], b[2]) + 16];
  fogShape(S, {
    count: Math.round(L * w * 26), size: 0.13, period: 26, box, seed, phase, glow,
    at: (B) => (Math.abs(B[0] - a[0]) + Math.abs(B[2] - a[2])) / (L * 14),
    fill: (u, rnd, B) => {
      const t = rnd();
      let p;
      if (u < 0.6) p = pt(t, rnd.range(-w / 2, w / 2), rnd.range(-0.12, 0));
      else if (u < 0.76) p = pt(t, (rnd() < 0.5 ? -1 : 1) * (w / 2), 1.15);
      else if (u < 0.86) { const tt = Math.round(t * L / 3.2) * 3.2 / L; p = pt(tt, (rnd() < 0.5 ? -1 : 1) * (w / 2), rnd() * 1.15); }
      else p = pt(t, rnd.range(-0.3, 0.3), -0.3 - Math.sin(t * PI) * rise * rnd() * 0.9);
      B[0] = p[0]; B[1] = p[1]; B[2] = p[2];
    },
  });
}

function fogWorks(S, C) {
  // bridges between the arcology and its buds
  const lip = (i, th, d = 0.5) => polar(th, edgeFn(i)(th) + d, LEVELS[i] + 1);
  fogBridge(S, lip(2, 0.28), [338, 91, -262], 5, 80, 0.0, 0x80e8ff);
  fogBridge(S, lip(3, 2.86), [-336, 117, -312], 5, 81, 0.33, 0xc090ff);
  fogBridge(S, lip(8, 1.05), lip(8, 0.35, 0.5), 3.5, 82, 0.6, 0x80ffc0);
  fogBridge(S, lip(11, 1.9), lip(11, 2.7), 3.2, 83, 0.15, 0x80e8ff);
  fogBridge(S, lip(1, 1.57, 1), [18, 66, 74], 6, 84, 0.45, 0x90f0ff);
  // walkways condensing across the river
  fogBridge(S, [-150, 6, 292], [-98, 6, 374], 4.5, 85, 0.1, 0x80ffd0);
  fogBridge(S, [286, 6, 500], [262, 6, 596], 4.5, 86, 0.55, 0xc090ff);
  // vehicles forming out of the air at the landings
  const landings = [[30, 44], [-52, 62], [96, 100], [-180, 120], [120, 250], [-40, 220]];
  landings.forEach(([x, z], k) => {
    const y = S.ground.height(x, z);
    const yaw = k * 1.1;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const L = 3.4, H = 0.95, W = 1.35;
    fogShape(S, {
      count: 4200, size: 0.06, period: 15, box: [x - 14, y - 6, z - 14, x + 14, y + 16, z + 14], seed: 90 + k, phase: k * 0.19, glow: [0x80e8ff, 0xff90e0, 0x90ffb0][k % 3],
      fill: (u, rnd, B) => {
        const a = rnd() * TAU, v = Math.acos(rnd.range(-1, 1));
        let lx = Math.cos(a) * Math.sin(v) * L, ly = Math.cos(v) * H, lz = Math.sin(a) * Math.sin(v) * W;
        if (u > 0.86) { const t = rnd() * TAU; lx = Math.cos(t) * (L + 0.5); ly = -0.6; lz = Math.sin(t) * (W + 0.5); }
        B[0] = x + c * lx - s * lz; B[1] = y + 1.5 + ly; B[2] = z + s * lx + c * lz;
      },
    });
    S.ground.paintBlob(GM.NANO, x, z, 8, 1);
    S.ground.markCircle(x, z, 7, OCC.KEEP);
    S.light(x, z, 10, 0x90e0ff, 0.2, 0);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + k; C.P.stand.place(x + Math.cos(a) * 6.2, z + Math.sin(a) * 6.2, Math.atan2(Math.sin(a), -Math.cos(a)), 1, y); }
  });
}

// ── new terraces still being grown at the edges ───────────────────────────
function growing(S, C) {
  const mb = S.mb;
  const sites = [[1, 2.35, 46], [4, 0.92, 40], [9, 2.55, 32], [5, -0.2, 36], [12, 0.4, 24]];
  sites.forEach(([i, th, R], k) => {
    const y = LEVELS[i] - 0.4;
    const r0 = edgeFn(i)(th) - 3;
    const o = polar(th, r0, y);
    const out = [Math.cos(th), Math.sin(th)];
    const tan = [-out[1], out[0]];
    const P_ = (u, v, h = 0) => [o[0] + out[0] * u + tan[0] * v, y + h, o[2] + out[1] * u + tan[1] * v];
    // radial spars and arcs of the unfinished petal
    for (let a = 0; a <= 10; a++) {
      const ang = -1.35 + (a / 10) * 2.7;
      const len = R * (0.72 + 0.28 * Math.cos(ang * 1.3));
      mb.set(M.NANOWHITE, 0xeef4fa);
      mb.tube([P_(0, 0, -5), P_(Math.cos(ang) * len * 0.55, Math.sin(ang) * len * 0.55, -1.5), P_(Math.cos(ang) * len, Math.sin(ang) * len, 0.6)], (t) => 0.6 - t * 0.45, 7, false);
      mb.set(M.EMIT, 0x70e8ff, 3, a * 23, 2.8);
      mb.ellipsoid(...P_(Math.cos(ang) * len, Math.sin(ang) * len, 0.6), 0.4, 0.4, 0.4, 8, 6);
    }
    for (let q = 0.3; q <= 0.95; q += 0.16) {
      mb.set(M.NANOWHITE, 0xeef4fa);
      mb.tube(Array.from({ length: 23 }, (_, a) => { const ang = -1.35 + (a / 22) * 2.7; const len = R * (0.72 + 0.28 * Math.cos(ang * 1.3)) * q; return P_(Math.cos(ang) * len, Math.sin(ang) * len, -5 * (1 - q) ** 2 + q * 0.5); }), 0.16, 5, false);
    }
    // the inner part already skinned
    for (let a = 0; a < 16; a++) {
      const g0 = -1.35 + (a / 16) * 2.7, g1 = -1.35 + ((a + 1) / 16) * 2.7;
      mb.set(M.IRIDESCENT, 0xa8d0e0, 1, 0, 0.5);
      mb.sheet(P_(0, 0, -1), P_(Math.cos(g0) * R * 0.42, Math.sin(g0) * R * 0.42, -0.2), P_(Math.cos(g1) * R * 0.42, Math.sin(g1) * R * 0.42, -0.2), P_(0, 0, -1));
    }
    swarm(S, {
      mode: SW.BUILD, count: 8000, size: 0.17, period: 18, extent: [4, 3, 0], center: P_(R * 0.5, 0, 0), box: [o[0] - R - 40, y - 30, o[2] - R - 40, o[0] + R + 40, y + 34, o[2] + R + 40], color: 0xd8e4f4, glowColor: 0x60e0ff, glow: 1.1, seed: 100 + k,
      fill: (n, rnd, A, B, s) => {
        const ang = rnd.range(-1.35, 1.35);
        const q = 0.4 + Math.sqrt(rnd()) * 0.6;
        const len = R * (0.72 + 0.28 * Math.cos(ang * 1.3)) * q;
        const p = P_(Math.cos(ang) * len, Math.sin(ang) * len, q * 0.5 - 5 * (1 - q) ** 2 + rnd.range(-0.2, 0.2));
        B[0] = p[0]; B[1] = p[1]; B[2] = p[2];
        const f = P_(rnd.range(0, R * 1.5), rnd.range(-R, R), rnd.range(-18, 20));
        A[0] = f[0]; A[1] = f[1]; A[2] = f[2];
        s[2] = q * 0.6 + k * 0.17;
      },
    });
    swarm(S, { mode: SW.FLOCK, count: 3200, size: 0.15, center: P_(R * 0.9, 0, 7), extent: [R * 0.6, 8, R * 0.6], box: [o[0] - R * 2, y - 20, o[2] - R * 2, o[0] + R * 2, y + 36, o[2] + R * 2], speed: 0.7, color: 0xb8c8e0, glowColor: 0x90e8ff, glow: 0.8, seed: 110 + k });
    S.point(...P_(R * 0.5, 0, 4), 40, 0x60d8ff, 0.8, 0);
  });
}

// ── the tether and what rides it ──────────────────────────────────────────
function tether(S) {
  const mb = S.mb;
  const y0 = TOP + 68;
  const strand = (k, y) => { const a = (k / 3) * TAU + y / 190; const rr = 3.4; return [Math.cos(a) * rr, y, CZ + Math.sin(a) * rr]; };
  for (let k = 0; k < 3; k++) {
    const pts = [];
    for (let y = y0; y < 1900; y += 30) pts.push(strand(k, y));
    for (let y = 1900; y <= TETHER; y += 215) pts.push(strand(k, y));
    mb.set(M.CHROME, 0xe0e8f4);
    mb.tube(pts, 0.85, 6, false);
  }
  mb.set(M.EMIT, 0xb0e8ff, 3, 40, 2.2);
  const core = [];
  for (let y = y0; y <= TETHER; y += 120) core.push([0, y, CZ]);
  mb.tube(core, 0.55, 6, false);
  for (let y = y0 + 20; y < TETHER; y += y < 1600 ? 55 : 230) {
    mb.set(M.NANOWHITE, 0xf0f4fa);
    mb.tube(Array.from({ length: 19 }, (_, k) => { const a = (k / 18) * TAU; return [Math.cos(a) * 5.4, y, CZ + Math.sin(a) * 5.4]; }), 0.55, 6, false);
    for (let k = 0; k < 3; k++) mb.beam([0, y, CZ], strand(k, y), 0.4);
  }
  // climbers
  const climber = (m) => {
    m.set(M.NANOWHITE, 0xf0f4fa);
    m.lathe(0, 0, [[4.4, -10], [8.6, -6], [9.4, 0], [8.2, 7], [4.6, 11]], 24);
    m.set(M.DARKGLASS, 0xffd8a0, 0, 0, 0.8);
    for (const [r, y] of [[9.05, -3.4], [9.45, 0.8], [8.9, 4.4]]) m.cyl(0, y, 0, r, r, 1.3, 24, false, true);
    m.set(M.EMIT, 0x80e8ff, 3, 0, 2.8);
    for (const y of [-10.2, 11.2]) m.tube(Array.from({ length: 25 }, (_, k) => { const a = (k / 24) * TAU; return [Math.cos(a) * 5.0, y, Math.sin(a) * 5.0]; }), 0.5, 5, false);
  };
  const SPAN = 2500;
  for (let k = 0; k < 6; k++) {
    const up = k < 3 ? 1 : -1;
    mover(S, climber, (g, t) => {
      const s = (k * SPAN) / 6 + t * (34 + (k % 3) * 5) * up;
      g.position.set(0, y0 + 16 + (((s % SPAN) + SPAN) % SPAN), CZ);
      g.rotation.y = t * 0.4 * up;
    }, { at: [0, 1200, CZ], radius: 2600, far: 1e7, cast: false });
  }
  // platforms the swarms are still assembling beside it
  [[640, 62, 0.4], [905, 46, 2.5], [1290, 34, 4.4]].forEach(([y, R, a0], k) => {
    const hex = (rr, a) => [Math.cos(a) * rr, y, CZ + Math.sin(a) * rr];
    for (let ring_ = 1; ring_ <= 4; ring_++) {
      const rr = 10 + ((R - 10) * ring_) / 4;
      const sweep = ring_ === 4 ? 3.9 : TAU;
      mb.set(M.NANOWHITE, 0xf0f4fa);
      mb.tube(Array.from({ length: 49 }, (_, i) => hex(rr, a0 + (i / 48) * sweep)), 0.8, 6, false);
    }
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      mb.beam(hex(7, a), hex(i % 18 < 12 ? R : R * 0.6, a), 0.7, 0.3);
      if (i < 11) {
        mb.set(M.IRIDESCENT, 0xa0c0d8, 1, 0, 0.5);
        mb.sheet(hex(10, a), hex(R * 0.78, a), hex(R * 0.78, a + TAU / 18), hex(10, a + TAU / 18));
        mb.set(M.NANOWHITE, 0xf0f4fa);
      }
    }
    mb.set(M.EMIT, 0x90e8ff, 3, k * 80, 2.6);
    mb.tube(Array.from({ length: 49 }, (_, i) => hex(R + 1.4, a0 + (i / 48) * 3.9)), 0.4, 5, false);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; mb.set(M.SOLARGLASS, 0x78b0c0); mb.ellipsoid(Math.cos(a) * R * 0.5, y + 4, CZ + Math.sin(a) * R * 0.5, 5, 4, 5, 18, 10); }
    mb.set(M.NANOWHITE, 0xf0f4fa);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; mb.beam(hex(R * 0.7, a), [0, y - R * 0.9, CZ], 0.5, 0.3); }
    swarm(S, {
      mode: SW.BUILD, count: 7000, size: 0.9, period: 21, extent: [8, 5, 0], center: [0, y, CZ], box: [-130, y - 70, CZ - 130, 130, y + 70, CZ + 130], color: 0xd8e4f4, glowColor: 0x80e0ff, glow: 1.2, seed: 120 + k,
      fill: (n, rnd, A, B, s) => {
        const a = a0 + 3.4 + rnd.range(-0.2, 2.4);
        const rr = rnd.range(R * 0.55, R * 1.04);
        B[0] = Math.cos(a) * rr; B[1] = y + rnd.range(-0.8, 0.8); B[2] = CZ + Math.sin(a) * rr;
        const aa = a + rnd.range(-1.2, 1.2), far = rnd.range(R, R * 2);
        A[0] = Math.cos(aa) * far; A[1] = y + rnd.range(-50, 50); A[2] = CZ + Math.sin(aa) * far;
        s[2] = (a - a0) / TAU;
      },
    });
  });
}

// ── smaller grown spires standing off the flanks ──────────────────────────
const BUDS = [[340, -262, 90], [-338, -312, 116], [-300, -92, 78], [292, -82, 66], [-262, -660, 130], [262, -668, 102]];
function buds(S, C) {
  const mb = S.mb;
  const r = S.rand;
  BUDS.forEach(([x, z, h], k) => {
    const gy = S.ground.height(x, z);
    const H = h - gy;
    S.ground.markCircle(x, z, 28, OCC.BUILD);
    S.ground.paintBlob(GM.NANO, x, z, 34, 1);
    mb.push(x, gy, z);
    for (let a = 0; a < 5; a++) {
      const th = (a / 5) * TAU + k;
      mb.set(M.IRIDESCENT, 0xa0bcd0, 1, 0, 0.3);
      mb.tube([[Math.cos(th) * 22, -2, Math.sin(th) * 22], [Math.cos(th + 0.5) * 8, H * 0.28, Math.sin(th + 0.5) * 8], [Math.cos(th + 1.2) * 5, H * 0.7, Math.sin(th + 1.2) * 5], [Math.cos(th + 1.7) * 9, H, Math.sin(th + 1.7) * 9]], (t) => 3.2 - t * 2.1, 10, false);
    }
    for (let f = 0; f < 5; f++) {
      const y = H * (0.34 + f * 0.165);
      const R = [17, 21, 18, 14, 22][f];
      const o = (th) => lobe(th, R, 5, 0.09, k + f);
      const n = 56;
      const P_ = [[0.3, -6], [0.75, -2.6], [0.97, -0.6], [1.02, 0.4], [0.94, 0.9], [0.5, 1.0], [0.2, 1.05]].map(([q, dy]) => Array.from({ length: n }, (_, i) => { const th = (i / n) * TAU; return [Math.cos(th) * o(th) * q, y + dy, Math.sin(th) * o(th) * q]; }));
      loft(mb, P_, (b) => (b < 2 ? mb.set(M.IRIDESCENT, 0x90b0c8, 1, 0, 0.4) : b < 4 ? mb.set(M.NANOWHITE, 0xeef2f6) : mb.set(M.LEAFY, 0x3c7a50)));
      mb.set(M.EMIT, [0x60e8ff, 0xc090ff, 0x70ffb0][(k + f) % 3], 3, f * 50, 2);
      const seam = Array.from({ length: n + 1 }, (_, i) => { const th = (i / n) * TAU; return [Math.cos(th) * o(th) * 0.95, y - 0.95, Math.sin(th) * o(th) * 0.95]; });
      mb.tube(seam, 0.16, 4, false);
      for (let i = 0; i < 9; i++) { const th = (i / 9) * TAU; S.flora.add(['ftree', 'ftree2', 'ftree3'][i % 3], x + Math.cos(th) * R * 0.66, z + Math.sin(th) * R * 0.66, r.range(0.4, 0.65), r() * TAU, gy + y + 1.0); }
      for (let i = 0; i < 26; i++) { const th = r() * TAU, rr = r.range(0.4, 0.86) * R; S.flora.add(i % 2 ? 'bloom' : 'bloom2', x + Math.cos(th) * rr, z + Math.sin(th) * rr, r.range(0.9, 1.6), r() * TAU, gy + y + 1.0); }
      for (let i = 0; i < 9; i++) { const th = r() * TAU, rr = r.range(0.35, 0.85) * R; [C.P.stand, C.P.talk, C.P.sit][i % 3].place(x + Math.cos(th) * rr, z + Math.sin(th) * rr, r() * TAU, 1, gy + y + 1.04); }
    }
    mb.set(M.SOLARGLASS, 0x78b8c8);
    mb.ellipsoid(0, H + 8, 0, 10, 12, 10, 24, 16);
    mb.set(M.NANOWHITE, 0xf0f4fa);
    for (let i = 0; i < 5; i++) { const th = (i / 5) * TAU; mb.tube(Array.from({ length: 9 }, (_, j) => { const u = j / 8; const a = th + u * 1.6; const rr = Math.sin(u * PI) * 11.5 + 0.4; return [Math.cos(a) * rr, H - 4 + u * 26, Math.sin(a) * rr]; }), 0.35, 5, false); }
    mb.pop();
    S.light(x, z, 40, 0x90d8ff, 0.3, 0);
    localFall(S, [x, gy + H * (0.34 + 0.165) + 0.6, z + lobe(1.57, 21, 5, 0.09, k + 1) + 0.4], [0, 1], 4, H * 0.505 + 0.4, { push: 3 });
  });
}

// ── the aqueduct: the river's water carried out of the arcology's flank ───
function aqueduct(S, C) {
  const mb = S.mb;
  const line = [[124, -64], [150, 20], [168, 90], [152, 170], [178, 250], [168, 340], [176, 430], [182, 500]];
  const y = 36;
  const curve = new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, y, z)));
  const N = 150;
  const pts = Array.from({ length: N + 1 }, (_, i) => curve.getPoint(i / N));
  const side = (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)]; const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };
  const at = (i, s, h) => { const [nx, nz] = side(i); return [pts[i].x + nx * s, y + h, pts[i].z + nz * s]; };
  // cross-section: trough with a walk on each rim
  const section = [[-5, 1.4], [-6.2, 1.4], [-10.5, 1.2], [-9.5, -1.4], [-3.5, -5.2], [3.5, -5.2], [9.5, -1.4], [10.5, 1.2], [6.2, 1.4], [5, 1.4], [3.8, -0.9], [-3.8, -0.9], [-5, 1.4]];
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < section.length - 1; k++) {
      const [s0, h0] = section[k], [s1, h1] = section[k + 1];
      if (k === 1 || k === 7) mb.set(M.PAVE, 0xdde2e8);
      else if (k >= 9) mb.set(M.DARKGLASS, 0x2a6878, 0, 0, 0.1);
      else if (k >= 2 && k <= 6) mb.set(M.IRIDESCENT, 0x90b4cc, 1, 0, 0.3);
      else mb.set(M.NANOWHITE, 0xeef2f6);
      mb.quad(at(i, s1, h1), at(i, s0, h0), at(i + 1, s0, h0), at(i + 1, s1, h1), [[s1, i * 4], [s0, i * 4], [s0, i * 4 + 4], [s1, i * 4 + 4]]);
    }
    mb.set(M.EMIT, 0x60e8ff, 3, (i * 7) % 255, 1.8);
    for (const s of [-10.6, 10.6]) mb.beam(at(i, s, 1.05), at(i + 1, s, 1.05), 0.2);
    mb.beam(at(i, 0, -5.35), at(i + 1, 0, -5.35), 0.3);
    mb.detail(2);
    mb.set(M.NANOWHITE, 0xeef2f6);
    for (const s of [-10.2, -6.4, 6.4, 10.2]) { mb.beam(at(i, s, 2.45), at(i + 1, s, 2.45), 0.07); mb.box(...at(i, s, 1.3), 0.06, 1.16, 0.06); }
    mb.detail(1);
    mb.set(M.LEAFY, 0x3f7a50);
    if (i % 3 === 0) for (const s of [-10.8, 10.8]) { const p = at(i, s, 0.4); const [nx, nz] = side(i); vines(mb, p[0], p[1] + 0.6, p[2], 3.8, i + (s > 0 ? 5 : 0), [nx * Math.sign(s), nz * Math.sign(s)]); }
    mb.detail(0);
  }
  S.water.channel(pts.map((p) => [p.x, p.z]), () => 3.9, y + 0.55, 1.3);
  // branching piers
  for (let i = 8; i < N - 4; i += 17) {
    const p = pts[i];
    const gy = Math.max(S.ground.height(p.x, p.z), -3);
    mb.set(M.LIVING, 0x8c9874, 0, 0, 0.55);
    mb.tube([[p.x, gy - 1, p.z], [p.x, gy + (y - gy) * 0.3, p.z], [p.x, gy + (y - gy) * 0.55, p.z]], (t) => 3.4 - t * 1.2, 12, false);
    for (const s of [-8, 0, 8]) {
      const q = at(i, s, -2);
      const m = at(i, s * 0.4, -9);
      mb.tube([[p.x, gy + (y - gy) * 0.5, p.z], m, q], (t) => 1.8 - t * 1.1, 9, false);
    }
    S.ground.markCircle(p.x, p.z, 8, OCC.BUILD);
    S.light(p.x, p.z, 14, 0x80ffd0, 0.24, 0);
  }
  // people on both rim walks
  for (const s of [-8.2, 8.2]) {
    const path = S.paths.add(pts.map((p, i) => at(i, s, 1.4 + 0.03)));
    for (let i = 0; i < 70; i++) pickF(C.P, S.rand).walk(path, 1, { speed: S.rand.range(0.7, 1.35), spread: 1.4 });
  }
  // and the water leaves it over the river
  const end = pts[N];
  localFall(S, [end.x, y + 0.5, end.z], [0, 1], 8, y + 0.4, { push: 9 });
  mb.set(M.NANOWHITE, 0xf0f4fa);
  mb.tube([at(N, -10.5, 1.2), [end.x - 5, y + 2.5, end.z + 4], [end.x, y + 3.2, end.z + 5], [end.x + 5, y + 2.5, end.z + 4], at(N, 10.5, 1.2)], 0.8, 8, false);
  // great arches carrying garden galleries across the river
  const arch = (x, z0, z1, h, k) => {
    const mid = (z0 + z1) / 2;
    const span = (z1 - z0) / 2;
    const seg = 40;
    const P_ = [];
    for (let i = 0; i <= seg; i++) {
      const u = (i / seg) * 2 - 1;
      const zz = mid + u * span;
      const yy = 1.5 + h * (1 - Math.pow(Math.abs(u), 2.4));
      P_.push([zz, yy]);
    }
    for (const dx of [-9, 9]) {
      mb.set(M.IRIDESCENT, 0xa0bcd0, 1, 0, 0.35);
      mb.tube(P_.map(([zz, yy]) => [x + dx * (1 - 0.35 * Math.sin(((zz - z0) / (z1 - z0)) * PI)), yy, zz]), (t) => 3.0 - Math.sin(t * PI) * 1.4, 10, false);
    }
    for (let i = 3; i < seg - 2; i++) {
      const [za, ya] = P_[i], [zb, yb] = P_[i + 1];
      mb.set(M.NANOWHITE, 0xeef2f6);
      mb.sheet([x - 6.4, ya + 0.4, za], [x - 6.4, yb + 0.4, zb], [x + 6.4, yb + 0.4, zb], [x + 6.4, ya + 0.4, za]);
      mb.detail(1);
      mb.set(M.NANOWHITE, 0xeef2f6);
      mb.beam([x - 8, ya - 1, za], [x + 8, yb - 1, zb], 0.35);
      mb.beam([x + 8, ya - 1, za], [x - 8, yb - 1, zb], 0.35);
      mb.set(M.LEAFY, 0x3f7a50);
      if (i % 2) for (const s of [-6.6, 6.6]) vines(mb, x + s, ya + 0.5, za, 3.5 + (i % 3) * 1.4, i + (s > 0 ? 3 : 0), [Math.sign(s), 0]);
      mb.set(M.EMIT, [0x60e8ff, 0xc090ff][k % 2], 3, (i * 13) % 255, 2);
      mb.box(x, ya - 0.1, za, 0.5, 0.18, 0.5);
      mb.detail(0);
      if (i % 2 === 0 && ya > h * 0.5) {
        S.flora.add(['ftree', 'ftree2', 'ftree3'][i % 3], x + ((i % 4) - 2) * 2.4, za, 0.55, i, ya + 0.4);
        C.P.stand.place(x + (i % 3) * 3 - 3, za + 1, i, 1, ya + 0.45);
      }
    }
    localFall(S, [x + 6.6, 1.5 + h - 0.4, mid], [1, 0], 3.4, h + 1.2, { push: 2.5 });
    localFall(S, [x - 6.6, 1.5 + h - 0.4, mid + 14], [-1, 0], 2.6, h - 0.5, { push: 2 });
    S.point(x, h - 4, mid, 40, 0x80e0ff, 0.7, 0);
  };
  arch(96, 452, 606, 42, 0);
  arch(-132, 262, 408, 38, 1);
}

// ── the plain: seed-pod houses, gardens, plazas, people ───────────────────
function plain(S, C) {
  const mb = S.mb;
  const g = S.ground;
  const r = rng(4004);
  const placed = BUDS.map(([x, z]) => [x, z, 34]);
  const sites = [];
  for (let t = 0; t < 6000 && sites.length < 96; t++) {
    const x = r.range(-640, 620), z = r.range(-190, 372);
    const s = r.range(4.5, 9);
    if (Math.hypot(x, z) > 930 || Math.hypot(x, z - CZ) < 420 + s) continue;
    if (!dry(g, x, z, s + 12) || g.height(x, z) > 12 || !g.freeRect(x, z, s + 3, s + 3, 0, OCC.ROAD | OCC.BUILD | OCC.KEEP)) continue;
    if (Math.abs(x - 165) < 22 && z > -60) continue;
    if (placed.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < pr + s + 12)) continue;
    placed.push([x, z, s]);
    sites.push([x, z, s]);
  }
  sites.forEach(([x, z, s], i) => {
    const y = g.height(x, z);
    const h = s * r.range(0.9, 2.1);
    const yaw = r() * TAU;
    g.paintBlob(GM.NANO, x, z, s + 5, 1);
    g.markCircle(x, z, s + 2, OCC.BUILD);
    mb.push(x, y, z, yaw);
    mb.set(M.LIVING, 0x8a946c, 0, 0, 0.55);
    for (let a = 0; a < 3; a++) {
      const th = (a / 3) * TAU;
      mb.tube([[Math.cos(th) * s * 0.75, -0.6, Math.sin(th) * s * 0.75], [Math.cos(th + 0.4) * s * 0.2, h * 0.55, Math.sin(th + 0.4) * s * 0.2], [Math.cos(th + 0.9) * s * 0.5, h, Math.sin(th + 0.9) * s * 0.5]], (t) => s * 0.13 - t * s * 0.07, 8, false);
    }
    mb.set(M.IRIDESCENT, [0x98c0d0, 0xb8a8d8, 0x98d0b8][i % 3], 1, 0, 0.35);
    mb.ellipsoid(0, h + s * 0.5, 0, s, s * 0.62, s * 0.88, 30, 18);
    mb.set(M.DARKGLASS, 0xffd0a0, 0, 0, 0.6);
    mb.ellipsoid(s * 0.62, h + s * 0.5, 0, s * 0.42, s * 0.34, s * 0.56, 20, 12);
    mb.set(M.NANOWHITE, 0xeef2f6);
    mb.tube(Array.from({ length: 25 }, (_, k) => { const a = (k / 24) * TAU; return [s * 0.86 + Math.cos(a) * 0.1, h + s * 0.5 + Math.sin(a) * s * 0.35, Math.cos(a) * s * 0.57]; }), s * 0.035, 6, false);
    mb.tube(Array.from({ length: 33 }, (_, k) => { const a = (k / 32) * TAU; return [Math.cos(a) * s * 1.18, h + s * 0.16, Math.sin(a) * s * 1.05]; }), s * 0.05, 6, false);
    mb.set(M.PAVE, 0xdde2e8);
    mb.cyl(0, h + s * 0.1, 0, s * 1.15, s * 1.15, 0.12, 28, true, false);
    mb.set(M.LEAFY, 0x3c7a50);
    mb.detail(1);
    mb.ellipsoid(-s * 0.25, h + s * 1.08, 0, s * 0.55, s * 0.22, s * 0.5, 12, 7);
    for (let k = 0; k < 7; k++) vines(mb, Math.cos(k) * s * 1.13, h + s * 0.16, Math.sin(k) * s, 1.4 + (k % 3) * 0.9, k + i, [Math.cos(k), Math.sin(k)]);
    mb.set(M.EMIT, 0x90ffe0, 3, i * 17, 2.2);
    mb.ellipsoid(0, h + s * 1.34, 0, 0.3, 0.3, 0.3, 8, 6);
    mb.detail(0);
    // a stair coiling down one stem
    mb.detail(1);
    mb.set(M.NANOWHITE, 0xeef2f6);
    for (let k = 0; k < Math.ceil(h / 0.34); k++) {
      const a = k * 0.34;
      mb.box(Math.cos(a) * (s * 0.36 + 0.7), k * 0.34, Math.sin(a) * (s * 0.36 + 0.7), 0.95, 0.1, 0.42);
    }
    mb.detail(0);
    mb.pop();
    S.light(x, z, s + 9, [0xffd0a0, 0x90e0ff, 0xc0a0ff][i % 3], 0.22, 0);
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    for (let k = 0; k < 3; k++) { const lx = r.range(-0.9, 0.3) * s, lz = r.range(-0.8, 0.8) * s; [C.P.stand, C.P.sit, C.P.talk][k].place(x + c * lx + sn * lz, z - sn * lx + c * lz, r() * TAU, 1, y + h + s * 0.22); }
    const path = S.paths.add(Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * TAU; const rr = s + 3.2; return [x + Math.cos(a) * rr, y + 0.06, z + Math.sin(a) * rr]; }));
    for (let k = 0; k < 4; k++) pickF(C.P, r).walk(path, 1, { speed: r.range(0.6, 1.3), spread: 1.2 });
    for (let k = 0; k < 8; k++) {
      const a = r() * TAU, d = s + r.range(4, 9);
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (!g.free(px, pz, OCC.ROAD | OCC.BUILD | OCC.WATER | OCC.KEEP)) continue;
      if (k < 3) S.flora.add(['ftree', 'ftree2', 'ftree3'][(i + k) % 3], px, pz, r.range(0.7, 1.1), r() * TAU);
      else S.flora.add(k % 2 ? 'bloom' : 'bloom2', px, pz, r.range(1.2, 2.2), r() * TAU);
    }
  });
  // the apron promenade round the foot of the arcology, thronged
  for (const [rad, n] of [[394, 240], [408, 200]]) {
    let run = [];
    const runs = [];
    for (let i = 0; i <= 160; i++) {
      const th = (i / 160) * TAU;
      const [x, , z] = polar(th, rad, 0);
      if (dry(g, x, z, 8) && Math.hypot(x, z) < 950 && g.height(x, z) < 14) run.push([x, g.height(x, z) + 0.07, z]);
      else { if (run.length > 4) runs.push(run); run = []; }
    }
    if (run.length > 4) runs.push(run);
    for (const seg of runs) {
      const path = S.paths.add(seg);
      const L = S.paths.length(path);
      for (let k = 0; k < (L / (TAU * rad)) * n; k++) pickF(C.P, r).walk(path, 1, { speed: r.range(0.7, 1.4), spread: 3 });
    }
  }
}

// ── gardeners: small bright machines tending the beds ─────────────────────
function machines(S) {
  const tender = (accent) => (m, l) => {
    m.set(M.CHROME, 0xdce4ee);
    m.ellipsoid(0, 0.62, 0, 0.42, 0.27, 0.34, l ? 8 : 18, l ? 5 : 10);
    m.set(M.DARKGLASS, 0x203040, 0, 0, 0.1);
    m.ellipsoid(0.34, 0.68, 0, 0.18, 0.15, 0.2, 10, 7);
    m.set(M.EMIT, accent, 0, 0, 3.2);
    m.ellipsoid(0.5, 0.69, 0.06, 0.035, 0.035, 0.035, 6, 4);
    m.ellipsoid(0.5, 0.69, -0.06, 0.035, 0.035, 0.035, 6, 4);
    m.box(-0.05, 0.89, 0, 0.3, 0.02, 0.04);
    m.set(M.CHROME, 0xaab4c0);
    for (const x of [-0.26, 0.02, 0.3]) for (const s of [-1, 1]) m.tube([[x * 0.7, 0.56, s * 0.22], [x * 1.25, 0.72, s * 0.52], [x * 1.6, 0.0, s * 0.62]], (t) => 0.045 - t * 0.028, 5, false);
    if (!l) {
      for (const s of [-0.18, 0.18]) {
        m.tube([[0.36, 0.55, s], [0.74, 0.72, s * 1.4], [0.9, 0.3, s * 0.8]], (t) => 0.032 - t * 0.016, 5, false);
        m.set(M.EMIT, accent, 0, 0, 2.4);
        m.ellipsoid(0.91, 0.27, s * 0.8, 0.05, 0.07, 0.05, 6, 4);
        m.set(M.CHROME, 0xaab4c0);
      }
    }
  };
  const models = [tender(0x80ffd0), tender(0xffc080), tender(0x90c0ff)];
  const items = models.map(() => []);
  const r = rng(4040);
  for (let i = 0; i < 12; i++) {
    const edge = edgeFn(i);
    const path = S.paths.add(ring(96, (th) => edge(th) - 11.5, LEVELS[i] + 1.02));
    const L = S.paths.length(path);
    for (let k = 0; k < L / 36; k++) items[(i + k) % 3].push([path, r() * L, r.range(0.35, 0.8), r.range(-2.5, 2.5)]);
  }
  models.forEach((m, i) => fleet(S, `tender${i}`, m, { items: items[i], ranges: [[0, 0, 90, 130], [130, 130, 450, 520]] }));
}

// ── things that fly ───────────────────────────────────────────────────────
function sky(S, C) {
  const craft = (accent) => (m, l) => {
    m.set(M.IRIDESCENT, 0xb0c8e0, 0, 0, 0.5);
    m.ellipsoid(0, 0, 0, 4.6, 0.9, 1.7, l ? 10 : 24, l ? 6 : 14);
    m.set(M.DARKGLASS, 0xffd8a8, 0, 0, 0.5);
    m.ellipsoid(0.9, 0.35, 0, 2.4, 0.78, 1.25, l ? 8 : 20, l ? 5 : 10);
    m.set(M.EMIT, accent, 0, 0, 2.6);
    for (const s of [-1, 1]) m.tube([[3.6, 0, s * 0.8], [0, -0.1, s * 1.85], [-3.4, 0.1, s * 1.3], [-6.6, 0.6, s * 2.2]], (t) => 0.11 - t * 0.08, 5, false);
    m.set(M.NANOWHITE, 0xf0f4fa);
    for (const s of [-1, 1]) m.tube([[1.4, 0, s * 1.4], [-0.6, 0.3, s * 3.6], [-2.8, 0.6, s * 4.4]], (t) => 0.2 - t * 0.15, 6, false);
  };
  const circuit = (R, y, wob, ph, n = 14) => Array.from({ length: n }, (_, k) => { const th = (k / n) * TAU; const [x, , z] = polar(th, R + wob * Math.sin(th * 3 + ph), 0); return [x, y + wob * 0.45 * Math.sin(th * 2 + ph), z]; });
  [[430, 74, 22, 0], [300, 205, 30, 2], [235, 330, 26, 4], [150, 450, 20, 1]].forEach(([R, y, wob, ph], k) => {
    const route = k === 0 ? [[-300, 44, -80], [-80, 30, 40], [120, 55, 120], [330, 40, 60], [440, 90, -220], [400, 150, -620], [60, 180, -860], [-380, 140, -660], [-460, 80, -280]] : circuit(R, y, wob, ph);
    const path = S.paths.add(route);
    const L = S.paths.length(path);
    fleet(S, `craft${k}`, craft([0x70f0ff, 0xff90e0, 0x90ffb0, 0xffd080][k]), { path, count: Math.round(L / 230), speed: 17 + k * 3, ranges: [[0, 0, 420, 520], [420, 520, 1e7, 1e7 + 1]] });
    swarm(S, { mode: SW.STREAM, count: 2600, size: 0.17, box: [-480, y - 60, CZ - 480, 480, y + 60, CZ + 520], path: route, closed: true, speed: 17 + k * 3, radius: 3.2, extent: [1, 0.5, 1], color: 0xd8e4f4, glowColor: [0x70f0ff, 0xff90e0, 0x90ffb0, 0xffd080][k], glow: 0.9, seed: 130 + k, range: [1100, 1600] });
  });
  // drifting garden islands
  [[-250, 120, 190, 15], [330, 100, 190, 12], [-120, 150, -40, 18], [420, 140, -340, 14], [-470, 190, -420, 20]].forEach(([x, y, z, R], k) => {
    mover(S, (m) => {
      const n = 40;
      const rings = [[0.05, -R * 1.1], [0.35, -R * 0.62], [0.82, -R * 0.2], [1.0, 0], [0.96, 0.8], [0.55, 1.1], [0.1, 1.15]].map(([q, yy]) => Array.from({ length: n }, (_, i) => { const th = (i / n) * TAU; const rr = lobe(th, R, 3, 0.12, k) * q; return [Math.cos(th) * rr, yy, Math.sin(th) * rr]; }));
      loft(m, rings, (b) => (b < 3 ? m.set(M.IRIDESCENT, 0x90b0c8, 1, 0, 0.4) : b < 4 ? m.set(M.NANOWHITE, 0xeef2f6) : m.set(M.LEAFY, 0x3c7a50)));
      m.set(M.LEAFY, 0x2f6a5a);
      for (let i = 0; i < 14; i++) {
        const th = (i / 14) * TAU, rr = R * (0.2 + (i % 3) * 0.24);
        m.ellipsoid(Math.cos(th) * rr, 2.6 + (i % 4), Math.sin(th) * rr, 1.7, 2.1, 1.7, 9, 7);
        m.set(M.BARK, 0x5a4430);
        m.beam([Math.cos(th) * rr, 1, Math.sin(th) * rr], [Math.cos(th) * rr, 2.4 + (i % 4), Math.sin(th) * rr], 0.35, 0.2);
        m.set(M.LEAFY, i % 2 ? 0x2f6a5a : 0x4c8850);
      }
      m.set(M.EMIT, 0x70f0ff, 3, k * 50, 2.4);
      m.tube(Array.from({ length: 33 }, (_, i) => { const th = (i / 32) * TAU; const rr = lobe(th, R, 3, 0.12, k) * 0.9; return [Math.cos(th) * rr, -R * 0.16, Math.sin(th) * rr]; }), 0.18, 5, false);
      m.set(M.LIVING, 0x6c8c64, 0, 0, 0.8);
      for (let i = 0; i < 8; i++) { const th = (i / 8) * TAU; m.tube([[Math.cos(th) * R * 0.7, -R * 0.2, Math.sin(th) * R * 0.7], [Math.cos(th) * R * 0.8, -R * 0.9, Math.sin(th) * R * 0.8], [Math.cos(th + 0.3) * R * 0.6, -R * 1.6, Math.sin(th + 0.3) * R * 0.6]], (t) => 0.2 - t * 0.17, 5, false); }
    }, (grp, t) => {
      grp.position.set(x + Math.sin(t * 0.05 + k) * 12, y + Math.sin(t * 0.3 + k * 2) * 2.4, z + Math.cos(t * 0.04 + k) * 12);
      grp.rotation.y = t * 0.02 + k;
    }, { at: [x, y, z], radius: R * 2, far: 1e7 });
    swarm(S, { mode: SW.ORBIT, count: 1400, size: 0.16, center: [x, y - R * 0.4, z], extent: [R * 1.35, 2.5, 0.12], speed: 0.35, box: [x - R * 2 - 14, y - R * 2, z - R * 2 - 14, x + R * 2 + 14, y + R, z + R * 2 + 14], color: 0xd0dcf0, glowColor: 0x90e8ff, glow: 1.0, seed: 140 + k });
  });
  const white = { span: 1.5, body: 0.52, color: 0xf0f4fa, wing: 0xb8d8e8, beak: 0x80b0c0, tail: 0.5, scale: 0.28 };
  const jewel = { span: 0.7, body: 0.28, color: 0x40c0b0, wing: 0x8060d0, beak: 0x30282c, tail: 0.4, scale: 0.16 };
  flock(S, 'iridA', { model: white, count: 40, at: [-40, 34, 380], rx: 170, rz: 90, speed: 9, rate: 2.2, amp: 0.6, gap: 6, spread: 9 });
  flock(S, 'jewel', { model: jewel, count: 90, at: [0, 250, CZ], rx: 220, rz: 200, speed: 15, rate: 5, amp: 0.7, gap: 3.5, spread: 20 });
  flock(S, 'jewel', { model: jewel, count: 50, at: [60, 24, 90], rx: 90, rz: 80, speed: 12, rate: 5.4, amp: 0.7, gap: 2.6, spread: 8 });
}

// ── the water's edge ──────────────────────────────────────────────────────
function waterside(S, C) {
  const mb = S.mb;
  const g = S.ground;
  const r = S.rand;
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  for (let s = 40; s < RIVER.length - 120; s += 2.4) {
    RIVER.at(s, p);
    RIVER.tangent(s, t);
    const w = riverHalfWidth(s);
    for (const side of [-1, 1]) {
      const off = w + r.range(-4, 2.5);
      const x = p.x - t.z * off * side + r.range(-1, 1), z = p.z + t.x * off * side + r.range(-1, 1);
      if (Math.hypot(x, z) > 985) continue;
      if (fbm2(x / 31, z / 31, 3) > -0.04) S.flora.add('reed', x, z, r.range(0.6, 1.1), r() * TAU, Math.max(-0.4, g.height(x, z)));
      if (r() < 0.13) { const o2 = w - r.range(2, 11); S.flora.add('lily', p.x - t.z * o2 * side, p.z + t.x * o2 * side, r.range(0.9, 2), r() * TAU, 0.04); }
      if (r() < 0.05) { const o3 = w + r.range(7, 18); const wx = p.x - t.z * o3 * side, wz = p.z + t.x * o3 * side; if (g.height(wx, wz) > 0.5 && g.free(wx, wz, OCC.ROAD | OCC.BUILD)) S.flora.add('fwill', wx, wz, r.range(0.7, 1.1), r() * TAU); }
      if (r() < 0.012 && Math.hypot(x, z) < 900) {
        // luminous water-blooms
        const o4 = w - r.range(4, 14);
        const bx = p.x - t.z * o4 * side, bz = p.z + t.x * o4 * side;
        mb.set(M.NANOWHITE, 0xf0f0fa);
        for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; mb.tri([bx, 0.15, bz], [bx + Math.cos(a - 0.35) * 0.9, 0.55, bz + Math.sin(a - 0.35) * 0.9], [bx + Math.cos(a) * 1.5, 0.85, bz + Math.sin(a) * 1.5]); mb.tri([bx, 0.15, bz], [bx + Math.cos(a) * 1.5, 0.85, bz + Math.sin(a) * 1.5], [bx + Math.cos(a + 0.35) * 0.9, 0.55, bz + Math.sin(a + 0.35) * 0.9]); }
        mb.set(M.EMIT, r.pick([0xff90d0, 0x90ffe0, 0xc0a0ff]), 3, r.int(0, 255), 3);
        mb.ellipsoid(bx, 0.45, bz, 0.34, 0.3, 0.34, 8, 6);
      }
    }
  }
  // promenades of living stone on both banks
  const sA = RIVER.nearest(450, 490).s, sB = RIVER.nearest(-430, 188).s;
  for (const [side, off] of [[1, 9], [-1, 9]]) {
    const line = bank(sA, sB, off, side, 8).filter(([x, z]) => Math.hypot(x, z) < 960);
    ribbon(S, line, 4.2, M.PAVE, 0xd8dee6, { lift: 0.12, step: 4 });
    g.markLine(line, 2.8, OCC.PLAZA);
    const path = S.paths.addLane(line.map(([x, z]) => [x, g.height(x, z) + 0.14, z]), 0.9);
    const L = S.paths.length(path);
    for (let i = 0; i < L / 6.5; i++) pickF(C.P, r).walk(path, 1, { speed: r.range(0.7, 1.35), spread: 1.1 });
    C.P.run.walk(path, 7, { speed: 3, spread: 0.6 });
    for (let i = 4; i < line.length - 3; i += 5) {
      const [x, z] = line[i];
      const y = g.height(x, z);
      mb.set(M.NANOWHITE, 0xe8ecf4);
      mb.tube([[x + 2.7, y, z], [x + 2.5, y + 2.6, z], [x + 1.6, y + 3.5, z]], (u) => 0.11 - u * 0.07, 6, false);
      mb.set(M.EMIT, [0xa0fff0, 0xd0b0ff][i % 2], 3, i * 9, 2.6);
      mb.ellipsoid(x + 1.55, y + 3.45, z, 0.26, 0.2, 0.26, 8, 6);
      S.light(x + 1.5, z, 7, 0x90ffe8, 0.17, 0);
    }
  }
  const mid = [];
  for (let s = sA - 40; s <= sB + 70; s += 18) { RIVER.at(s, p); mid.push([p.x, 0.1, p.z]); }
  const lane = S.paths.addLane(mid, 7);
  const boat = (m, l) => {
    m.set(M.IRIDESCENT, 0xc0d8e8, 0, 0, 0.6);
    m.ellipsoid(0, 0.2, 0, 4.2, 0.42, 1.2, l ? 10 : 22, l ? 6 : 10);
    m.set(M.EMIT, 0x80ffe8, 3, 0, 2.2);
    m.tube([[4.1, 0.3, 0], [0, 0.45, 1.2], [-4.1, 0.3, 0], [0, 0.45, -1.2], [4.1, 0.3, 0]], 0.07, 5, false);
    m.set(M.NANOWHITE, 0xf0f4fa);
    m.tube([[3.6, 0.4, 0], [4.4, 1.7, 0], [3.5, 2.3, 0]], (u) => 0.14 - u * 0.1, 6, false);
    if (!l) for (const x of [-1.6, 0, 1.5]) {
      m.set(M.PLAIN, [0xe8d0f0, 0xa0e0e8, 0xf0e0c0][((x * 2) | 0) + 3 & 1]);
      m.ellipsoid(x, 0.95, 0, 0.2, 0.42, 0.24, 8, 7);
      m.set(M.PLAIN, 0xb88468);
      m.ellipsoid(x, 1.48, 0, 0.12, 0.14, 0.12, 8, 6);
    }
  };
  fleet(S, 'lightBoat', boat, { path: lane, count: 8, speed: 3.2, ranges: [[0, 0, 220, 280], [220, 280, 1e7, 1e7 + 1]] });
  const L = S.paths.length(lane);
  for (let k = 0; k < 8; k++) {
    const s0 = ((k + 0.5) / 8) * L;
    const va = new THREE.Vector3(), vt = new THREE.Vector3();
    S.boats.push((time) => {
      const s = (s0 + 3.2 * time) % L;
      S.paths.at(lane, s, va);
      S.paths.tangent(lane, s, vt);
      return { x: va.x, z: va.z, heading: Math.atan2(vt.z, vt.x), strength: 0.5 };
    });
  }
}

function vegetation(S) {
  const g = S.ground;
  const F = S.flora;
  const mask = OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.KEEP | OCC.PLAZA;
  const outside = (x, z) => Math.hypot(x, z - CZ) > 420 && riverDist(x, z).edge > 6;
  const clump = (x, z, ox, s) => fbm2(x / s + ox, z / s, 3);
  F.scatter('ftree', 2000, (x, z) => (outside(x, z) && clump(x, z, 2, 130) > -0.03 ? 0.85 : outside(x, z) ? 0.07 : 0), { mask, min: 0.6, max: 1.25 });
  F.scatter('ftree2', 800, (x, z) => (outside(x, z) && clump(x, z, 11, 90) > 0.08 ? 0.9 : 0.02), { mask, min: 0.6, max: 1.2, tries: 12 });
  F.scatter('ftree3', 520, (x, z) => (outside(x, z) && clump(x, z, 23, 70) > 0.12 ? 0.9 : 0.02), { mask, min: 0.6, max: 1.15, tries: 12 });
  F.scatter('cypress', 260, (x, z) => (outside(x, z) ? 0.12 : 0), { mask, min: 0.6, max: 1.2, tries: 12 });
  F.scatter('shrub', 2400, (x, z) => (outside(x, z) ? 0.35 : 0), { mask, min: 0.7, max: 1.6 });
  F.scatter('bloom', 2200, (x, z) => (outside(x, z) && clump(x, z, 0, 28) > 0.1 ? 0.8 : 0), { mask, min: 1.0, max: 2.0, tries: 16 });
  F.scatter('bloom2', 1800, (x, z) => (outside(x, z) && clump(x, z, 7, 33) > 0.13 ? 0.8 : 0), { mask, min: 1.0, max: 2.0, tries: 16 });
  F.scatter('grass', 3600, (x, z) => (outside(x, z) ? 0.4 : 0), { mask, min: 0.7, max: 1.3 });
  rocks(S, 'stone', 0x8c98a0).scatter(160, (x, z) => (riverDist(x, z).edge < 24 && riverDist(x, z).edge > 2 ? 0.4 : 0), { min: 0.3, max: 1.2, sink: 0.2, mask, tries: 20 });
  pebbles(S, 'pebble', 0x8a9298).scatter(800, (x, z) => { const e = riverDist(x, z).edge; return e > -1 && e < 4 ? 1 : 0; }, { mask: OCC.KEEP | OCC.BUILD, tries: 20 });
  groundCover(
    S,
    [
      { cell: LEAF.GRASS, width: 0.5, height: 0.3, color: 0x6cb890, sway: 1.0 },
      { cell: LEAF.FLOWER, width: 0.42, height: 0.28, color: 0xff98d8, sway: 0.8 },
      { cell: LEAF.FLOWER, width: 0.4, height: 0.24, color: 0xa8b0ff, sway: 0.8 },
    ],
    (x, z) => {
      if (!g.free(x, z, OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.PLAZA | OCC.KEEP)) return null;
      if (riverDist(x, z).edge < 2) return null;
      if (Math.hypot(x, z - CZ) < 414) return null;
      const n = fbm2(x / 19, z / 19 + 4, 3);
      return [clamp(0.55 + n * 1.2, 0.08, 0.9), n > 0.18 ? 1 : n < -0.2 ? 2 : 0, 0.55 + n, 0.5];
    },
  );
}

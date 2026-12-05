// ───────────────────────────────────────────────────────────────────────────
// 2200. A grown city: vertical forests of living solar glass, programmable
// facades that ripple and re-form, a tower assembling itself inside a
// murmuration of nanobots, maglev, pods, air taxis, wetlands and clean water.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GM, OCC } from '../ground.js';
import { M, MB } from '../mesh.js';
import { LEAF } from '../textures.js';
import { P } from '../particles.js';
import { groundCover } from '../flora.js';
import { archMaterials } from '../mats.js';
import { RIVER, riverDist, riverHalfWidth } from '../landform.js';
import { swarm, SW } from '../swarm.js';
import { TAU, PI, clamp, lerp, smoothstep, fbm2, rng } from '../util.js';
import { fleet, mover, ribbon, bank, flock, rocks, pebbles } from './common.js';
import { outline, grow, gridWall, dry, pod, airTaxi, maglevCar, drone, futureCrowd, pickF, nanoScreen, vines } from './future_kit.js';
import { outer2200, outerShape2200 } from './outer.js';

const Y = 3.4;
const ROADS = [
  // main curving boulevard, the north–south avenue and two crescents
  { pts: [[-390, 98], [-240, 84], [-100, 104], [60, 100], [220, 86], [340, 108], [450, 104]], w: 16 },
  { pts: [[60, -34], [58, 40], [60, 100], [66, 190], [58, 280], [62, 372]], w: 14 },
  { pts: [[-330, 20], [-230, 8], [-110, 18], [60, 6], [200, -6], [320, 20], [420, 12]], w: 9 },
  { pts: [[-60, 104], [-72, 180], [-30, 250], [64, 276], [160, 268], [262, 290], [330, 240], [352, 170], [340, 108]], w: 9 },
  { pts: [[200, -6], [212, 88], [200, 180], [214, 268]], w: 9 },
];
const ASM = { x: -152, z: 56 };
const HILL_TOWERS = [
  // x, z, height, base radius, lobes, kind
  [0, -420, 372, 27, 3, 'forest'],
  [-96, -372, 272, 21, 4, 'forest'],
  [92, -388, 300, 22, 5, 'forest'],
  [30, -322, 196, 19, 3, 'prog'],
  [-158, -452, 244, 20, 6, 'forest'],
  [152, -454, 236, 19, 4, 'prog'],
  [-62, -296, 168, 17, 5, 'prog'],
  [-48, -506, 214, 18, 3, 'forest'],
  [66, -498, 182, 17, 4, 'prog'],
  [132, -334, 150, 16, 6, 'forest'],
];

export default {
  label: '2200',
  baseMat: GM.GRASS,
  water: 'future',
  terrain: { rockEdge: [0.66, 0.86] },

  shape(S) {
    const g = S.ground;
    S.hillTop = g.height(0, -420);
    S.HP = S.hillTop - 6;
    g.edit(-430, -850, 430, -20, (x, z, h) => {
      const d = Math.hypot(x, z + 420);
      if (d <= 198) return S.HP;
      const cone = S.HP - (d - 198) * 0.86;
      return cone > h ? lerp(cone, h, smoothstep(340, 400, d)) : undefined;
    });
    g.edit(-420, -40, 490, 380, (x, z, h) => {
      const e = riverDist(x, z).edge;
      if (e < 10) return undefined;
      const k = Math.min(smoothstep(10, 30, e), smoothstep(-420, -396, x), 1 - smoothstep(466, 490, x), smoothstep(-40, -22, z), 1 - smoothstep(360, 380, z));
      return lerp(h, Y, k);
    });
    // garden terraces ringing the hill
    S.terraces = [];
    for (const rad of [226, 276, 326, 374]) {
      const y = g.height(0, -420 + rad);
      g.edit(-rad - 9, -420 - rad - 9, rad + 9, -420 + rad + 9, (x, z, h) => {
        const e = Math.abs(Math.hypot(x, z + 420) - rad);
        if (e > 7.5 || z > -48) return undefined;
        return lerp(y, h, smoothstep(4.2, 7.5, e));
      });
      S.terraces.push({ rad, y });
    }
    // terraces for the flanks' grown houses
    const r = rng(2200);
    S.pads = [];
    for (const [rad, step] of [[250, 17], [300, 15], [350, 14]])
      for (let deg = -35; deg <= 215; deg += step) {
        const a = ((deg + r.range(-3, 3)) * PI) / 180;
        const x = Math.cos(a) * rad, z = -420 + Math.sin(a) * rad;
        if (z > -45) continue;
        const y = g.height(x, z);
        if (y < 12) continue;
        g.flattenCircle(x, z, 14, y, 9);
        g.paintBlob(GM.PLAZA, x, z, 14, 0.9);
        g.markCircle(x, z, 14, OCC.BUILD);
        S.pads.push({ x, z, y, h: r.range(14, 40), a, kind: r.int(0, 2) });
      }
    // roads that heal themselves
    for (const road of ROADS) {
      const pts = road.pts.filter(([x, z]) => riverDist(x, z).edge > 8);
      g.paintLine(GM.ASPHALT, pts, road.w + 1, 1);
      g.markLine(pts, road.w / 2 + 1.5, OCC.ROAD);
    }
    g.paintFn(GM.PLAZA, (x, z) => 1 - smoothstep(150, 158, Math.hypot(x, z + 420)));
    g.paintFn(GM.LAWN, (x, z) => { const d = Math.hypot(x, z + 420); return smoothstep(150, 158, d) * (1 - smoothstep(206, 214, d)); });
    // wetlands along both banks
    g.paintFn(GM.MARSH, (x, z) => {
      if (Math.abs(x) > 900 || z < 0) return 0;
      const e = riverDist(x, z).edge;
      return e > -2 && e < 16 ? 0.85 * (1 - smoothstep(8, 16, e)) + (fbm2(x / 17, z / 17, 3) > 0.1 ? 0.15 : 0) : 0;
    });
    // mown lawns of the grown city
    g.paintFn(GM.LAWN, (x, z) => {
      if (x < -390 || x > 465 || z < -30 || z > 360 || riverDist(x, z).edge < 14) return 0;
      return fbm2(x / 46 + 9, z / 46, 3) > 0.02 ? 0.85 : 0.2;
    });
    outerShape2200(S);
  },

  build(S) {
    const F = S.flora;
    F.define('vtree', 'broad', { h: 5.5, leaf: 0x76a850 });
    F.define('vtree2', 'broad', { h: 5, leaf: 0x9ab860 });
    F.define('vshrub', 'shrub', { h: 1.3, leaf: 0x5c9440 });
    F.define('crop', 'ferns', { h: 0.9, leaf: 0xc4e870 }, { band: 'mid' });
    F.define('crop2', 'flowers', { h: 0.7, leaf: 0xf0e890 }, { band: 'mid' });
    F.define('vbloom', 'flowers', { h: 0.55, leaf: 0xe070c0 }, { band: 'small' });
    F.define('bloom2', 'flowers', { h: 0.45, leaf: 0x80d8ff }, { band: 'small' });
    F.define('oak', 'broad', { h: 14, leaf: 0x6e9444 });
    F.define('lime', 'broad', { h: 9, leaf: 0x88aa50 });
    F.define('willow', 'willow', { h: 10, leaf: 0xa0c068 });
    F.define('cypress', 'cypress', { h: 11, leaf: 0x58804a });
    F.define('palm', 'palm', { h: 9, leaf: 0x80a848 });
    F.define('reed', 'clump', { h: 1.9, cell: LEAF.REED, leaf: 0xb8bc74, aspect: 0.5, spread: 0.9 }, { band: 'mid' });
    F.define('grass', 'clump', { h: 0.6, cell: LEAF.GRASS, leaf: 0x9cc460, aspect: 0.9, spread: 0.45 }, { cast: false });
    F.define('lily', 'lily', { h: 0.2, leaf: 0x6a9a40 }, { band: 'mid' });

    const C = { P: futureCrowd(S, 'n'), glass: new MB(192) };
    hillTowers(S, C);
    flanks(S, C);
    terraces(S, C);
    roads(S, C);
    district(S, C);
    assembling(S, C);
    maglev(S, C);
    traffic(S, C);
    airTraffic(S, C);
    swarmFurniture(S, C);
    wetlands(S, C);
    outskirts(S, C);
    birds(S);
    vegetation(S);
    outer2200(S);

    for (const mesh of C.glass.build(archMaterials(S.i, 'static', { camLocal: S.camLocal, seeThrough: true, key: 'see' }), S.trans)) {
      S.add(mesh, { trans: true, refl: false, cast: false, box: mesh.userData.box, max: mesh.userData.range > 0 ? mesh.userData.range : Infinity });
    }
  },
};

// ── vertical-forest and programmable towers on the hill ───────────────────
function forestTower(S, C, x, z, base, H, R, lobes, seed) {
  const mb = S.mb;
  const r = S.rand;
  const FH = 4.2;
  const floors = Math.floor((H - 12) / FH);
  const twist = (seed % 2 ? 1 : -1) * 0.055;
  const radAt = (u) => R * (1 - 0.38 * u * u) + 1.2 * Math.sin(u * 9 + seed);
  const plan = (f, k = 0) => {
    const u = f / floors;
    return outline(30, (a) => radAt(u) * (1 + 0.17 * Math.cos(lobes * (a - f * twist))) + k);
  };
  mb.push(x, base, z);
  // lobby: open colonnade of branching trunks
  mb.set(M.LIVING, 0x8a8c64, 0, 0, 0.35);
  for (let i = 0; i < lobes * 2; i++) {
    const a = (i / (lobes * 2)) * TAU;
    const p = (rad, y, da = 0) => [Math.cos(a + da) * rad, y, Math.sin(a + da) * rad];
    mb.tube([p(R * 0.8, -1), p(R * 0.72, 5), p(R * 0.85, 9, 0.12), p(R * 1.02, 12.4, 0.2)], (t) => 1.15 - t * 0.55, 10, false);
    mb.tube([p(R * 0.72, 5), p(R * 0.9, 9, -0.12), p(R * 1.02, 12.4, -0.2)], (t) => 0.7 - t * 0.3, 8, false);
  }
  mb.set(M.SOLARGLASS, 0x5a9088);
  mb.walls(plan(0, -6), 0, 12, true);
  mb.set(M.EMIT, 0xfff0d0, 0, 0, 0.7);
  mb.walls(plan(0, -6.05).reverse(), 10.5, 11.2, true);
  for (let f = 0; f < floors; f++) {
    const y = 12 + f * FH;
    // glass drum recessed under a flowering slab
    mb.set(M.SOLARGLASS, [0x4a9090, 0x5a8cb0, 0x68a080][seed % 3]);
    mb.walls(plan(f, -1.5), y, y + FH, true);
    mb.detail(f % 3 === 0 ? 0 : 1);
    mb.set(M.NANOWHITE, 0xe8ece8);
    const slab = plan(f, 0.9);
    mb.walls(slab, y - 0.28, y + 0.22);
    mb.poly(slab, y + 0.22, true);
    mb.poly(slab, y - 0.28, false);
    mb.detail(1);
    mb.set(M.LEAFY, [0x3c7028, 0x4a8034, 0x5a7424][f % 3]);
    for (let i = 0; i < 30; i += 1) {
      if (((i * 7 + f * 11 + seed) % 5) > 2) continue;
      const p = slab[i];
      const k = 0.93;
      mb.ellipsoid(p[0] * k, y + 0.45, p[1] * k, 0.85, 0.5, 0.85, 6, 4);
      // trailing vine
      if ((i + f) % 4 === 0) mb.ellipsoid(p[0] * 1.01, y - 0.9, p[1] * 1.01, 0.35, 1.2, 0.35, 5, 4);
    }
    mb.detail(2);
    mb.set(M.DARKGLASS, 0x9ad8e8, 0, 0, 0.1);
    mb.walls(plan(f, 0.82), y + 0.22, y + 1.05);
    mb.detail(0);
    const pl = plan(f, -0.4);
    for (let i = 0; i < 7; i++) {
      const j = (i * 4 + f * 3 + seed) % 30;
      const kind = (i + f) % 5;
      if (kind === 0) F_(S).add('vtree', x + pl[j][0], z + pl[j][1], r.range(0.45, 0.7), r() * TAU, base + y + 0.2);
      else if (kind === 1) F_(S).add('vtree2', x + pl[j][0], z + pl[j][1], r.range(0.35, 0.55), r() * TAU, base + y + 0.2);
      else if (kind === 2) F_(S).add('vbloom', x + pl[j][0], z + pl[j][1], r.range(1.2, 2.2), r() * TAU, base + y + 0.25);
      else F_(S).add('vshrub', x + pl[j][0], z + pl[j][1], r.range(0.7, 1.3), r() * TAU, base + y + 0.2);
    }
    // residents on the garden terraces
    if (f % 4 === 1 && f < 40) {
      for (let i = 0; i < 4; i++) {
        const j = (i * 8 + f) % 30;
        const q = plan(f, -0.3)[j];
        [C.P.stand, C.P.talk, C.P.sit, C.P.stand][i].place(x + q[0], z + q[1], r() * TAU, 1, base + y + 0.22);
      }
    }
  }
  // three living ribs spiralling the whole height
  for (let k = 0; k < 3; k++) {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const a = (k / 3) * TAU + u * 3.4 * (seed % 2 ? 1 : -1);
      const rr = radAt(u) * (1 + 0.17 * Math.cos(lobes * (a - u * floors * twist))) + 1.4;
      pts.push([Math.cos(a) * rr, 12 + u * floors * FH, Math.sin(a) * rr]);
    }
    mb.set(M.LIVING, 0x6c7c44, 0, 0, 0.8);
    mb.tube(pts, (t) => 0.85 - t * 0.45, 8, true);
  }
  // crown garden and light halo
  const top = 12 + floors * FH;
  mb.set(M.NANOWHITE, 0xf0f4f0);
  mb.poly(plan(floors, 1.4), top, true);
  mb.set(M.SOLARGLASS, 0x78c0b8);
  mb.dome(0, top, 0, radAt(1) * 0.8, radAt(1) * 0.75, 24, 8);
  const hr = radAt(1) * 1.25;
  mb.set(M.EMIT, 0x70ffd8, 3, seed * 20, 2.0);
  mb.tube(Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU; return [Math.cos(a) * hr, top + 6, Math.sin(a) * hr]; }), 0.28, 6, false);
  mb.set(M.NANOWHITE, 0xf0f4f0);
  mb.cyl(0, top + radAt(1) * 0.7, 0, 0.5, 0.08, H - top + 6, 8, true, true);
  mb.pop();
  for (let i = 0; i < 12; i++) {
    const a = r() * TAU;
    F_(S).add('vtree', x + Math.cos(a) * radAt(1), z + Math.sin(a) * radAt(1), r.range(0.5, 0.9), r() * TAU, base + top + 0.1);
  }
  S.light(x, z, R + 18, 0x70ffd0, 0.28, 0);
}
const F_ = (S) => S.flora;

function progTower(S, C, x, z, base, H, R, lobes, seed) {
  const mb = S.mb;
  const plan = (u) => outline(40, (a) => R * (1 - 0.3 * u * u) * (1 + 0.12 * Math.cos(lobes * a + u * 4.5 + seed)) + 2.2 * Math.sin(u * 5.2 + seed));
  mb.push(x, base, z);
  mb.set(M.NANOWHITE, 0xe4e8ee);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    mb.tube([[Math.cos(a) * R * 1.25, -1, Math.sin(a) * R * 1.25], [Math.cos(a + 0.2) * R * 0.75, 7, Math.sin(a + 0.2) * R * 0.75], [Math.cos(a + 0.45) * R * 0.95, 15, Math.sin(a + 0.45) * R * 0.95]], 0.9, 10, false);
  }
  mb.set(M.SOLARGLASS, 0x6090b8);
  mb.walls(outline(40, () => R * 0.55), 0, 14, true);
  mb.set(M.PROG, [0x8ab0d8, 0xc0a8d0, 0x90d0c0][seed % 3], 0, 255, 0.4);
  gridWall(mb, (t) => plan(t), 14, H, { dv: 3.0 });
  // light bands where the skin can part
  mb.set(M.EMIT, 0x80f0ff, 3, seed * 31, 1.5);
  for (let y = 40; y < H - 10; y += 33) {
    const ring = grow(plan((y - 14) / (H - 14)), 1.5);
    mb.tube([...ring, ring[0]].map(([a, b]) => [a, y, b]), 0.2, 5, false);
  }
  mb.set(M.NANOWHITE, 0xe4e8ee);
  mb.poly(plan(1), H, true);
  // landing pad on a petal
  const pr = R * 0.85;
  mb.cyl(0, H + 3, 0, pr, pr, 0.6, 32, true, true);
  mb.cyl(0, H, 0, 2, 1.2, 3, 16, false, true);
  mb.set(M.EMIT, 0x60ffd0, 3, 0, 2.2);
  mb.tube(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU; return [Math.cos(a) * (pr - 0.6), H + 3.65, Math.sin(a) * (pr - 0.6)]; }), 0.14, 5, false);
  mb.pop();
  for (let i = 0; i < 5; i++) C.P.stand.place(x + S.rand.range(-pr, pr) * 0.6, z + S.rand.range(-pr, pr) * 0.6, S.rand() * TAU, 1, base + H + 3.62);
  // balconies that grow out of the skin and melt back, on the side facing the river
  const FH = 4.0;
  for (let phase = 0; phase < 5; phase++) {
    const spots = [];
    for (let f = 5 + phase; f * FH < H - 8; f += 5) {
      const u = (f * FH - 14) / (H - 14);
      const j = (7 + ((f * 3 + phase * 5) % 7)) % 40;
      const q = plan(u)[j];
      spots.push([q[0], f * FH, q[1], Math.atan2(q[1], q[0])]);
    }
    if (!spots.length) continue;
    // one mover per floor-set; each balcony is drawn about its own root and scaled together
    spots.forEach(([bx, by, bz, a], k) => {
      if (k % 2 !== phase % 2 && by > 120) return;
      mover(S, (m) => {
        m.set(M.NANOWHITE, 0xf0f4f8);
        m.ellipsoid(1.7, -0.15, 0, 2.2, 0.28, 3.0, 18, 6);
        m.set(M.EMIT, 0x70f0ff, 3, phase * 50, 1.6);
        m.tube(Array.from({ length: 17 }, (_, i) => { const t = -PI / 2 + (i / 16) * PI; return [1.7 + Math.cos(t) * 2.1, 0.12, Math.sin(t) * 2.9]; }), 0.07, 4, false);
        m.set(M.DARKGLASS, 0xa8e0f0, 0, 0, 0.14);
        m.walls(Array.from({ length: 15 }, (_, i) => { const t = -PI / 2 + (i / 14) * PI; return [1.7 + Math.cos(t) * 2.0, Math.sin(t) * 2.8]; }), 0.1, 1.05);
        m.set(M.LEAFY, 0x4a8434);
        for (const s of [-1.6, 0, 1.7]) m.ellipsoid(2.4, 0.4, s, 0.45, 0.45, 0.45, 7, 5);
        m.set(M.PLAIN, 0x6a88a8);
        m.box(1.5, 0.12, 0.8, 0.34, 1.05, 0.3);
        m.set(M.PLAIN, 0xc89878);
        m.ellipsoid(1.5, 1.4, 0.8, 0.13, 0.15, 0.13, 8, 6);
      }, (g, t) => {
        const w = smoothstep(-0.35, 0.35, Math.sin(t * 0.42 + phase * 1.26 + by * 0.07));
        g.position.set(x + bx - Math.cos(a) * 0.4, base + by, z + bz - Math.sin(a) * 0.4);
        g.rotation.y = -a;
        g.scale.set(0.05 + 0.95 * w, 0.35 + 0.65 * w, 0.15 + 0.85 * w);
      }, { at: [x + bx, base + by, z + bz], radius: 8, far: 520, cast: false });
    });
    if (phase > 2) break;
  }
  S.light(x, z, R + 16, 0x90b0ff, 0.3, 0);
}

function hillTowers(S, C) {
  const base = S.HP + 0.02;
  const mb = S.mb;
  const r = S.rand;
  HILL_TOWERS.forEach(([x, z, H, R, lobes, kind], i) => {
    (kind === 'forest' ? forestTower : progTower)(S, C, x, z, base, H, R, lobes, i + 1);
    S.ground.markCircle(x, z, R + 6, OCC.BUILD);
  });
  // sky bridges of grown matter between the tallest
  const link = (a, b, y) => {
    const [ax, az] = HILL_TOWERS[a], [bx, bz] = HILL_TOWERS[b];
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    const ux = dx / L, uz = dz / L;
    const A = [ax + ux * HILL_TOWERS[a][3] * 0.8, base + y, az + uz * HILL_TOWERS[a][3] * 0.8];
    const B = [bx - ux * HILL_TOWERS[b][3] * 0.8, base + y + 4, bz - uz * HILL_TOWERS[b][3] * 0.8];
    const pts = Array.from({ length: 17 }, (_, i) => { const t = i / 16; return [lerp(A[0], B[0], t), lerp(A[1], B[1], t) + Math.sin(t * PI) * 5, lerp(A[2], B[2], t)]; });
    mb.set(M.NANOWHITE, 0xe8ecf4);
    mb.tube(pts.map(([x, yy, z]) => [x, yy - 0.7, z]), (t) => 1.6 - Math.sin(t * PI) * 0.8, 10, false);
    mb.set(M.EMIT, 0x70f0ff, 3, a * 40, 1.6);
    for (const s of [-1.5, 1.5]) mb.tube(pts.map(([x, yy, z]) => [x - uz * s, yy + 1.0, z + ux * s]), 0.07, 4, false);
    const path = S.paths.addLane(pts.map(([x, yy, z]) => [x, yy + 0.15, z]), 0.6);
    for (let i = 0; i < 14; i++) pickF(C.P, r).walk(path, 1, { speed: r.range(0.8, 1.4), spread: 0.2 });
  };
  link(0, 1, 120);
  link(0, 2, 164);
  link(1, 4, 92);
  link(2, 5, 70);
  link(3, 6, 106);
  // plaza gardens
  for (let i = 0; i < 1100; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 190;
    const x = Math.cos(a) * d, z = -420 + Math.sin(a) * d;
    if (HILL_TOWERS.some(([tx, tz, , tr]) => Math.hypot(x - tx, z - tz) < tr + 6)) continue;
    const q = i % 11;
    if (q < 2) F_(S).add('lime', x, z, r.range(0.5, 0.9), r() * TAU);
    else if (q === 2) F_(S).add('vbloom', x, z, r.range(1, 2), r() * TAU);
    else if (q === 3) F_(S).add('vshrub', x, z, r.range(0.8, 1.4), r() * TAU);
    else if (q < 8) [C.P.talk, C.P.stand, C.P.sit, C.P.walkB][q - 4].place(x, z, r() * TAU, 1);
    else F_(S).add('grass', x, z, r.range(0.8, 1.4), r() * TAU);
  }
  for (const [rad, n] of [[48, 50], [112, 80], [176, 90]]) {
    const path = S.paths.add(Array.from({ length: 40 }, (_, i) => {
      const a = (i / 40) * TAU;
      let x = Math.cos(a) * rad, z = -420 + Math.sin(a) * rad;
      for (const [tx, tz, , tr] of HILL_TOWERS) {
        const d = Math.hypot(x - tx, z - tz);
        if (d < tr + 5 && d > 0.1) { x = tx + ((x - tx) / d) * (tr + 5); z = tz + ((z - tz) / d) * (tr + 5); }
      }
      return [x, S.HP + 0.07, z];
    }));
    for (let i = 0; i < n; i++) pickF(C.P, r).walk(path, 1, { speed: r.range(0.8, 1.4), spread: 1.6 });
  }
}

// grown dwellings terraced into the hill flanks
function flanks(S, C) {
  const mb = S.mb;
  const r = S.rand;
  S.pads.forEach((p, i) => {
    mb.push(p.x, p.y, p.z, -p.a + PI / 2);
    if (p.kind === 0) {
      for (let k = 0; k < 4 && k * 6 < p.h; k++) {
        const rr = 11 - k * 2;
        const o = outline(20, (a) => rr * (1 + 0.14 * Math.cos(3 * a + k * 1.3)));
        mb.set(M.SOLARGLASS, 0x5a9a98);
        mb.walls(grow(o, -0.8), k * 6, k * 6 + 5.4, true);
        mb.set(M.NANOWHITE, 0xeef0ea);
        mb.walls(o, k * 6 + 5.2, k * 6 + 6);
        mb.poly(o, k * 6 + 6, true);
        mb.set(M.LEAFY, 0x4a8030);
        for (let j = 0; j < 20; j += 2) mb.ellipsoid(o[j][0] * 0.9, k * 6 + 6.2, o[j][1] * 0.9, 1.0, 0.6, 1.0, 6, 4);
      }
    } else if (p.kind === 1) {
      mb.set(M.LIVING, 0x8c9464, 0, 0, 0.4);
      mb.tube([[0, -1, 0], [1.2, p.h * 0.4, 0.6], [0, p.h * 0.8, 0]], (t) => 2.0 - t * 1.1, 10, false);
      for (const [dx, dy, dz, rr] of [[0, 0.86, 0, 8], [5, 0.55, 3, 4.6], [-5, 0.42, -2, 4.2]]) {
        mb.beam([0.6, p.h * dy * 0.7, 0.3], [dx, p.h * dy, dz], 0.9, 0.5);
        mb.set(M.SOLARGLASS, 0x6ab0b8);
        mb.ellipsoid(dx, p.h * dy, dz, rr, rr * 0.55, rr, 22, 12);
        mb.set(M.EMIT, 0x90ffe0, 3, i * 11, 1.4);
        mb.tube(Array.from({ length: 25 }, (_, k) => { const a = (k / 24) * TAU; return [dx + Math.cos(a) * rr * 1.01, p.h * dy, dz + Math.sin(a) * rr * 1.01]; }), 0.12, 4, false);
        mb.set(M.LIVING, 0x8c9464, 0, 0, 0.4);
      }
    } else {
      mb.set(M.NANOWHITE, 0xe8ecf2);
      const pts = outline(24, (a) => 8 + 2.5 * Math.cos(2 * a));
      mb.walls(grow(pts, -0.5), 0, 1.2);
      mb.set(M.PROG, 0xa0b8d0, 0, 140, 0.3);
      gridWall(mb, (t) => grow(pts, -2.6 * t * t - 0.5), 1.2, p.h * 0.8);
      mb.set(M.NANOWHITE, 0xe8ecf2);
      mb.poly(grow(pts, -3.1), p.h * 0.8, true);
      mb.set(M.LEAFY, 0x4a8030);
      for (let j = 0; j < 8; j++) mb.ellipsoid(Math.cos(j) * 4, p.h * 0.8 + 0.5, Math.sin(j) * 4, 1.1, 0.8, 1.1, 7, 5);
    }
    mb.pop();
    // grown retaining wall holding the shelf, hung with gardens
    const rim = (k) => outline(28, (a) => k + 0.6 * Math.sin(5 * a + i));
    mb.push(p.x, 0, p.z);
    mb.set(M.LIVING, 0x7c8458, 0, 0, 0.35);
    mb.walls(rim(14.6), p.y - 11, p.y - 0.4);
    mb.set(M.NANOWHITE, 0xe8ecf0);
    mb.walls(rim(15.1), p.y - 0.5, p.y + 0.45);
    mb.poly(rim(15.1), p.y + 0.02, true);
    mb.set(M.EMIT, 0x70ffd8, 3, i * 13, 1.2);
    const lipRing = rim(15.2);
    mb.tube([...lipRing, lipRing[0]].map(([a, b]) => [a, p.y - 0.45, b]), 0.09, 4, false);
    mb.detail(1);
    mb.set(M.LEAFY, 0x3f7428);
    lipRing.forEach(([a, b], j) => { if ((j + i) % 3 !== 0) { const l = Math.hypot(a, b); vines(mb, a, p.y - 0.4, b, 2.6 + (j % 4), j + i, [a / l, b / l]); } });
    mb.detail(0);
    mb.pop();
    for (let k = 0; k < 7; k++) F_(S).add(k % 3 ? 'lime' : 'cypress', p.x + Math.cos(k * 0.9) * 15, p.z + Math.sin(k * 0.9) * 15, r.range(0.6, 1.0), r() * TAU);
    for (let k = 0; k < 4; k++) pickF(C.P, r).place(p.x + r.range(-12, 12), p.z + r.range(-12, 12), r() * TAU, 1);
    S.light(p.x, p.z, 17, 0x80ffd8, 0.24, 0);
  });
}

// garden terraces: promenades on the contour, walled with living matter
function terraces(S, C) {
  const mb = S.mb;
  const r = S.rand;
  S.terraces.forEach(({ rad, y }, k) => {
    const arc = [];
    const n = Math.round((rad * TAU) / 7);
    let run = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU - PI / 2;
      const x = Math.cos(a) * rad, z = -420 + Math.sin(a) * rad;
      if (z < -52 && Math.hypot(x, z) < 968) run.push([x, z, a]);
      else if (run.length > 2) { arc.push(run); run = []; }
      else run = [];
    }
    if (run.length > 2) arc.push(run);
    for (const seg of arc) {
      const at = (p, d) => [Math.cos(p[2]) * (rad + d), -420 + Math.sin(p[2]) * (rad + d)];
      for (let i = 0; i < seg.length - 1; i++) {
        const p = seg[i], q = seg[i + 1];
        const v = (s, d, h) => { const [x, z] = at(s, d); return [x, y + h, z]; };
        mb.set(M.PAVE, 0xd0d4d8);
        mb.sheet(v(p, 3.9, 0.07), v(q, 3.9, 0.07), v(q, -3.2, 0.07), v(p, -3.2, 0.07));
        // downhill retaining face and its white lip
        mb.set(M.LIVING, 0x7a8456, 0, 0, 0.3);
        mb.sheet(v(p, 4.4, -7.5), v(q, 4.4, -7.5), v(q, 4.1, -0.1), v(p, 4.1, -0.1));
        mb.set(M.NANOWHITE, 0xe8ecf0);
        mb.beam(v(p, 4.2, 0.12), v(q, 4.2, 0.12), 0.42);
        mb.set(M.EMIT, 0x70ffd8, 3, (i * 9 + k * 60) % 255, 1.4);
        mb.beam(v(p, 4.46, -0.16), v(q, 4.46, -0.16), 0.08);
        mb.detail(2);
        mb.set(M.NANOWHITE, 0xdce0e6);
        mb.beam(v(p, 3.8, 1.05), v(q, 3.8, 1.05), 0.07);
        mb.box(...v(p, 3.8, 0), 0.06, 1.05, 0.06);
        mb.detail(1);
        mb.set(M.LEAFY, [0x3f7428, 0x56822a, 0x2f6a3a][(i + k) % 3]);
        const [vx, vz] = at(p, 4.45);
        if (i % 2 === 0) vines(mb, vx, y - 0.1, vz, 2.8 + (i % 5) * 0.8, i + k * 3, [Math.cos(p[2]), Math.sin(p[2])]);
        mb.detail(0);
        if (i % 3 === 1) { const [tx, tz] = at(p, -3.9); F_(S).add(i % 9 === 1 ? 'cypress' : i % 9 === 4 ? 'vtree' : 'lime', tx, tz, r.range(0.55, 0.9), r() * TAU, y); }
        if (i % 2 === 0) { const [fx, fz] = at(p, -2.5 + r.range(-0.5, 0.5)); F_(S).add(r() < 0.5 ? 'vbloom' : 'bloom2', fx, fz, r.range(0.9, 1.7), r() * TAU, y + 0.05); }
        if (i % 11 === 5) {
          const [lx, lz] = at(p, 3.4);
          mb.set(M.NANOWHITE, 0xe8ecf4);
          mb.tube([[lx, y, lz], [lx, y + 2.9, lz]], 0.07, 6, false);
          mb.set(M.EMIT, 0xa0fff0, 0, 0, 2.4);
          mb.ellipsoid(lx, y + 3.05, lz, 0.28, 0.12, 0.28, 8, 5);
          S.light(lx, lz, 7, 0x90ffe8, 0.16, 0);
        }
      }
      const path = S.paths.add(seg.map((p) => { const [x, z] = at(p, 0.9); return [x, y + 0.08, z]; }));
      const L = S.paths.length(path);
      for (let i = 0; i < L / 17; i++) pickF(C.P, r).walk(path, 1, { speed: r.range(0.7, 1.35), spread: 1.4 });
      S.ground.markLine(seg.map(([x, z]) => [x, z]), 5, OCC.PLAZA);
    }
  });
  // a funicular of pods climbing the south face
  const line = [];
  for (let d = 404; d >= 196; d -= 8) {
    const x = Math.cos(PI / 2 + 0.2) * d, z = -420 + Math.sin(PI / 2 + 0.2) * d;
    let h = S.ground.height(x, z);
    for (const t of S.terraces) if (Math.abs(d - t.rad) < 9) h = Math.max(h, t.y + 3.6);
    line.push([x, h + 2.2, z]);
  }
  for (const side of [-2.1, 2.1]) {
    const pts = line.map(([x, y, z]) => [x + side, y, z]);
    mb.set(M.NANOWHITE, 0xe8ecf4);
    mb.tube(pts.map(([x, y, z]) => [x, y - 0.45, z]), 0.32, 7, false);
    mb.set(M.EMIT, 0x50d8ff, 3, 80, 1.6);
    mb.tube(pts.map(([x, y, z]) => [x, y - 0.12, z]), 0.07, 4, false);
    pts.forEach(([x, y, z], i) => { if (i % 4 === 2) { mb.set(M.NANOWHITE, 0xdce2ea); const gy = S.ground.height(x, z); if (y - gy > 1.2) mb.tube([[x, gy - 0.5, z], [x, y - 0.5, z]], 0.22, 7, false); } });
    const path = S.paths.add((side > 0 ? pts : [...pts].reverse()).map(([x, y, z]) => [x, y + 0.05, z]));
    fleet(S, `funi${side > 0 ? 'A' : 'B'}`, pod(0x60ffd0, 0xf0f4f8), { path, count: 6, speed: 7, ranges: [[0, 0, 200, 260], [260, 260, 261, 262]] });
  }
}

// ── self-healing roads ────────────────────────────────────────────────────
function roadPoints(road, step = 5) {
  const out = [];
  const P_ = road.pts.filter(([x, z]) => riverDist(x, z).edge > 8);
  for (let i = 0; i < P_.length - 1; i++) {
    const p0 = P_[Math.max(0, i - 1)], p1 = P_[i], p2 = P_[i + 1], p3 = P_[Math.min(P_.length - 1, i + 2)];
    const k = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  out.push(P_[P_.length - 1]);
  return out;
}

function roads(S, C) {
  const mb = S.mb;
  const r = S.rand;
  S.roadLines = ROADS.map((road) => ({ ...road, line: roadPoints(road) }));
  S.roadLines.forEach((road, ri) => {
    ribbon(S, road.line, road.w, M.ROAD, 0x2a3036, { lift: 0.04 + ri * 0.004, p1: road.w > 12 ? 4 : 2, p2: 1, detail: 0, step: 5 });
    // promenades either side, with light studs
    for (const side of [-1, 1]) {
      const edge = road.line.map((p, i) => {
        const a = road.line[Math.max(0, i - 1)], b = road.line[Math.min(road.line.length - 1, i + 1)];
        const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
        return [p[0] + (-dz / l) * (road.w / 2 + 2.6) * side, p[1] + (dx / l) * (road.w / 2 + 2.6) * side];
      }).filter(([x, z]) => riverDist(x, z).edge > 6);
      if (edge.length < 3) continue;
      ribbon(S, edge, 4.4, M.PAVE, 0xc8ccd0, { lift: 0.09, detail: 1, step: 5 });
      S.ground.markLine(edge, 2.7, OCC.PLAZA);
      const path = S.paths.addLane(edge.map(([x, z]) => [x, Y + 0.1, z]), 0.9);
      const L = S.paths.length(path);
      for (let i = 0; i < L / (road.w > 12 ? 8 : 15); i++) pickF(C.P, r).walk(path, 1, { speed: r.range(0.8, 1.45), spread: 0.55 });
      C.P.run.walk(path, Math.floor(L / 170), { speed: 3.0, spread: 0.5 });
      // lamp petals and planting
      for (let i = 3; i < edge.length - 2; i += 4) {
        const [x, z] = edge[i];
        const a = edge[i - 1], b = edge[i + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
        const px = x + (-dz / l) * 2.9 * side, pz = z + (dx / l) * 2.9 * side;
        if (!dry(S.ground, px, pz, 6)) continue;
        if (i % 8 === 3) {
          const y = S.ground.height(px, pz);
          mb.detail(1);
          mb.set(M.NANOWHITE, 0xe8ecf4);
          mb.tube([[px, y, pz], [px + (x - px) * 0.1, y + 3.2, pz + (z - pz) * 0.1], [px + (x - px) * 0.5, y + 4.6, pz + (z - pz) * 0.5]], (t) => 0.13 - t * 0.09, 7, false);
          mb.set(M.EMIT, 0xa0fff0, 0, 0, 2.4);
          mb.ellipsoid(px + (x - px) * 0.55, y + 4.55, pz + (z - pz) * 0.55, 0.45, 0.14, 0.45, 10, 5);
          mb.detail(0);
          S.light(x, z, 8, 0x90ffe8, 0.18, 0);
        } else F_(S).add(i % 12 === 7 ? 'palm' : 'lime', px, pz, r.range(0.7, 0.95), r() * TAU);
      }
    }
  });
}

// ── the low city: grown pavilions, pod clusters, garden domes ─────────────
function pavilion(S, C, x, z, kind, size) {
  const mb = S.mb;
  const r = S.rand;
  const y = S.ground.height(x, z);
  const rot = r() * TAU;
  mb.push(x, y, z, rot);
  const interior = (rad, h, floors) => {
    for (let f = 0; f < floors; f++) {
      mb.set(M.NANOWHITE, 0xdce0e8);
      mb.cyl(0, f * h, 0, rad, rad, 0.16, 20, true, true);
      mb.set(M.EMIT, 0xffe0b0, 0, 0, 0.8);
      mb.tube(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * TAU; return [Math.cos(a) * rad * 0.6, f * h + h - 0.1, Math.sin(a) * rad * 0.6]; }), 0.07, 4, false);
      for (let k = 0; k < 7; k++) {
        const a = r() * TAU, d = r.range(0.25, 0.82) * rad;
        const c = Math.cos(rot), s = Math.sin(rot);
        const lx = Math.cos(a) * d, lz = Math.sin(a) * d;
        [C.P.stand, C.P.talk, C.P.sit, C.P.walkA][k % 4].place(x + c * lx + s * lz, z - s * lx + c * lz, r() * TAU, 1, y + f * h + 0.18);
        mb.set(M.PAINT, 0xf0f2f4);
        mb.cyl(lx + 0.8, f * h + 0.16, lz, 0.45, 0.2, 0.7, 10, true, false);
      }
    }
  };
  if (kind === 0) {
    // stepped petal terraces
    const n = r.int(3, 6);
    const lobes = r.int(3, 5);
    for (let k = 0; k < n; k++) {
      const rr = size * (1 - k * 0.13);
      const o = outline(28, (a) => rr * (1 + 0.16 * Math.cos(lobes * a + k * 0.8)));
      mb.set(M.SOLARGLASS, [0x68a8b0, 0x7894c0, 0x70b098][(lobes + k) % 3]);
      if (k === 0) {
        C.glass.push(x, y, z, rot);
        C.glass.set(M.CURTAIN, 0xc0ecf8, 4, k);
        C.glass.walls(grow(o, -1.2), 0.1, 4.2);
        C.glass.pop();
        interior(rr * 0.8, 4.2, 1);
      } else mb.walls(grow(o, -1.2), k * 4.6, k * 4.6 + 4.2, true);
      mb.set(M.NANOWHITE, 0xeef2f0);
      mb.walls(o, k * 4.6 + 4.1, k * 4.6 + 4.6);
      mb.poly(o, k * 4.6 + 4.6, true);
      mb.poly(o, k * 4.6 + 4.1, false);
      mb.set(M.LEAFY, 0x488030);
      mb.detail(1);
      for (let j = 0; j < 28; j += 2) mb.ellipsoid(o[j][0] * 0.92, k * 4.6 + 4.8, o[j][1] * 0.92, 0.75, 0.45, 0.75, 6, 4);
      mb.detail(0);
      for (let j = 0; j < 5; j++) {
        const q = o[(j * 6 + k * 3) % 28];
        const c = Math.cos(rot), s = Math.sin(rot);
        const lx = q[0] * 0.76, lz = q[1] * 0.76;
        const wx = x + c * lx + s * lz, wz = z - s * lx + c * lz;
        if (j % 2) F_(S).add('vtree', wx, wz, r.range(0.4, 0.7), r() * TAU, y + k * 4.6 + 4.6);
        else C.P.stand.place(wx, wz, r() * TAU, 1, y + k * 4.6 + 4.62);
      }
    }
  } else if (kind === 1) {
    // pods on stems
    const n = r.int(3, 5);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU, d = size * 0.6;
      const h = r.range(7, 24), rr = r.range(3.2, 5.6);
      const px = Math.cos(a) * d, pz = Math.sin(a) * d;
      mb.set(M.LIVING, 0x909868, 0, 0, 0.5);
      mb.tube([[px * 0.4, -0.5, pz * 0.4], [px * 1.1, h * 0.5, pz * 1.1], [px, h, pz]], (t) => 0.8 - t * 0.4, 10, false);
      mb.set(M.SOLARGLASS, 0x78b8c0);
      mb.ellipsoid(px, h + rr * 0.45, pz, rr, rr * 0.7, rr, 24, 14);
      mb.set(M.NANOWHITE, 0xeef2f4);
      mb.tube(Array.from({ length: 29 }, (_, i) => { const t = (i / 28) * TAU; return [px + Math.cos(t) * rr * 1.02, h + rr * 0.45, pz + Math.sin(t) * rr * 1.02]; }), 0.22, 6, false);
      mb.set(M.EMIT, 0xfff0c0, 0, 0, 0.9);
      mb.box(px, h + rr * 0.45 - 0.7, pz + rr * 0.96, rr * 0.8, 1.4, 0.1);
      mb.set(M.NANOWHITE, 0xeef2f4);
      if (k) mb.tube([[px, h + 1, pz], [px * 0.2, h * 0.8, pz * 0.2], [0, 4, 0]], 0.35, 6, false);
    }
    mb.set(M.NANOWHITE, 0xeef2f4);
    mb.cyl(0, 0, 0, size * 0.34, size * 0.3, 4, 24, true, true);
    interior(size * 0.25, 4, 1);
  } else if (kind === 2) {
    // a glass garden dome you can see into
    const rr = size * 0.95;
    mb.set(M.NANOWHITE, 0xe8ecf0);
    mb.cyl(0, 0, 0, rr + 0.5, rr + 0.5, 0.7, 40, false, true);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      mb.tube(Array.from({ length: 11 }, (_, k) => { const t = (k / 10) * (PI / 2); return [Math.cos(a + t * 0.5) * Math.cos(t) * rr, Math.sin(t) * rr * 0.72 + 0.5, Math.sin(a + t * 0.5) * Math.cos(t) * rr]; }), 0.13, 5, false);
      mb.tube(Array.from({ length: 11 }, (_, k) => { const t = (k / 10) * (PI / 2); return [Math.cos(a - t * 0.5) * Math.cos(t) * rr, Math.sin(t) * rr * 0.72 + 0.5, Math.sin(a - t * 0.5) * Math.cos(t) * rr]; }), 0.13, 5, false);
    }
    C.glass.push(x, y + 0.5, z);
    C.glass.set(M.CURTAIN, 0xd0f4f0, 4, 9);
    C.glass.dome(0, 0, 0, rr * 0.985, rr * 0.71, 40, 10);
    C.glass.pop();
    for (let k = 0; k < 16; k++) {
      const a = r() * TAU, d = Math.sqrt(r()) * rr * 0.7;
      F_(S).add(k % 3 === 0 ? 'palm' : k % 3 === 1 ? 'vtree' : 'vshrub', x + Math.cos(a) * d, z + Math.sin(a) * d, r.range(0.5, 0.9), r() * TAU, y);
    }
    for (let k = 0; k < 60; k++) { const a = r() * TAU, d = Math.sqrt(r()) * rr * 0.85; F_(S).add(k % 2 ? 'vbloom' : 'bloom2', x + Math.cos(a) * d, z + Math.sin(a) * d, r.range(0.9, 1.6), r() * TAU, y + 0.02); }
    for (let k = 0; k < 9; k++) { const a = r() * TAU, d = r.range(0.2, 0.75) * rr; [C.P.talk, C.P.stand, C.P.sit][k % 3].place(x + Math.cos(a) * d, z + Math.sin(a) * d, r() * TAU, 1, y); }
  } else {
    // slim living tower
    const h = r.range(34, 82);
    const o = (t) => outline(24, (a) => size * 0.5 * (1 - 0.45 * t) * (1 + 0.2 * Math.cos(3 * a + t * 6)));
    mb.set(M.PROG, r.pick([0x90b8d0, 0xb8a8d8, 0x98d0b8]), 0, 150, 0.35);
    gridWall(mb, o, 5, h);
    mb.set(M.NANOWHITE, 0xe8ecf4);
    for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; mb.tube([[Math.cos(a) * size * 0.75, -0.5, Math.sin(a) * size * 0.75], [Math.cos(a + 0.3) * size * 0.4, 5, Math.sin(a + 0.3) * size * 0.4], [Math.cos(a + 0.9) * size * 0.45, 14, Math.sin(a + 0.9) * size * 0.45]], 0.55, 8, false); }
    mb.set(M.SOLARGLASS, 0x6898b0);
    mb.walls(outline(24, () => size * 0.28), 0, 5.4, true);
    for (let yy = 12; yy < h - 4; yy += 9.5) {
      const ring = grow(o((yy - 5) / (h - 5)), 1.7);
      mb.set(M.NANOWHITE, 0xe8ecf4);
      mb.poly(ring, yy, true);
      mb.walls(ring, yy - 0.3, yy);
      mb.poly(ring, yy - 0.3, false);
      for (let j = 0; j < 6; j++) {
        const q = ring[j * 4];
        const c = Math.cos(rot), s = Math.sin(rot);
        F_(S).add(j % 2 ? 'vtree' : 'vshrub', x + c * q[0] * 0.88 + s * q[1] * 0.88, z - s * q[0] * 0.88 + c * q[1] * 0.88, r.range(0.45, 0.7), r() * TAU, y + yy);
      }
    }
    mb.set(M.EMIT, 0x70ffe0, 3, (x + z) & 255, 2);
    const cap = grow(o(1), 0.4);
    mb.tube([...cap, cap[0]].map(([a, b]) => [a, h, b]), 0.2, 5, false);
    mb.set(M.NANOWHITE, 0xe8ecf4);
    mb.poly(cap, h, true);
  }
  mb.pop();
  S.light(x, z, size + 8, kind === 2 ? 0xc0ffd0 : 0x90d8ff, 0.2, 0);
}

function district(S, C) {
  const g = S.ground;
  const r = S.rand;
  const placed = [[ASM.x, ASM.z, 40]];
  const free = (x, z, rad) => dry(g, x, z, rad + 12) && g.freeRect(x, z, rad + 5, rad + 5, 0, OCC.ROAD) && placed.every(([px, pz, pr]) => Math.hypot(x - px, z - pz) > pr + rad + 7);
  const sites = [];
  // large ones first, then fill the gaps
  for (const [n, lo, hi] of [[16, 15, 19], [36, 11, 14], [64, 7.5, 10]]) {
    let made = 0;
    for (let t = 0; t < 4000 && made < n; t++) {
      const x = r.range(-390, 460), z = r.range(-26, 356);
      const size = r.range(lo, hi);
      if (!free(x, z, size)) continue;
      placed.push([x, z, size]);
      sites.push([x, z, size]);
      made++;
    }
  }
  sites.forEach(([x, z, size], i) => {
    const kind = size > 14 ? [0, 2, 0, 3][i % 4] : size > 10 ? [0, 1, 3, 1][i % 4] : [1, 0, 3, 2][i % 4];
    pavilion(S, C, x, z, kind, size);
    g.markCircle(x, z, size + 1, OCC.BUILD);
    g.paintBlob(GM.PLAZA, x, z, size + 4, 0.9);
    // people coming and going round each pavilion
    const path = S.paths.add(Array.from({ length: 16 }, (_, k) => [x + Math.cos((k / 16) * TAU) * (size + 3), Y + 0.08, z + Math.sin((k / 16) * TAU) * (size + 3)]));
    for (let k = 0; k < Math.round(size / 1.9); k++) pickF(C.P, r).walk(path, 1, { speed: r.range(0.7, 1.3), spread: 1.2 });
    for (let k = 0; k < 5; k++) {
      const a = r() * TAU, d = size + r.range(2, 6);
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (g.free(px, pz, OCC.ROAD | OCC.BUILD | OCC.WATER)) {
        if (k < 3) F_(S).add(['lime', 'vtree', 'cypress'][k], px, pz, r.range(0.7, 1.1), r() * TAU);
        else C.P.talk.place(px, pz, r() * TAU, 1);
      }
    }
  });
  S.sites = sites;
}

// ── the tower that is building itself ─────────────────────────────────────
function assembling(S, C) {
  const mb = S.mb;
  const r = S.rand;
  const { x, z } = ASM;
  const y = Y;
  S.ground.markCircle(x, z, 36, OCC.BUILD);
  S.ground.paintBlob(GM.PLAZA, x, z, 44, 1);
  const R = (h) => 19 * (1 - 0.3 * (h / 190) ** 2);
  const plan = (h, k = 0) => outline(36, (a) => (R(h) + k) * (1 + 0.13 * Math.cos(3 * a + h * 0.022)));
  mb.push(x, y, z);
  // finished lower storeys
  mb.set(M.SOLARGLASS, 0x60a0a8);
  mb.walls(plan(0, -2), 0, 8, true);
  mb.set(M.PROG, 0x9ac0dc, 0, 120, 0.3);
  gridWall(mb, (t) => plan(8 + t * 66), 8, 74);
  mb.set(M.NANOWHITE, 0xeef2f6);
  for (let h = 8; h <= 74; h += 11) {
    const o = plan(h, 1.3);
    mb.walls(o, h - 0.3, h + 0.3);
    mb.poly(o, h + 0.3, true);
  }
  // exposed nanolattice: diagonal weave, thinning toward the growth front
  const strand = (turn, phase, h0, h1, thick) => {
    const pts = [];
    for (let i = 0; i <= 30; i++) {
      const h = lerp(h0, h1, i / 30);
      const a = phase + (h - 74) * 0.038 * turn;
      const rr = R(h) * (1 + 0.13 * Math.cos(3 * a + h * 0.022));
      pts.push([Math.cos(a) * rr, h, Math.sin(a) * rr]);
    }
    mb.tube(pts, (t) => thick * (1 - t * 0.7), 6, false);
  };
  mb.set(M.NANOWHITE, 0xdce8f4);
  for (let k = 0; k < 14; k++) {
    const top = 118 + ((k * 37) % 46);
    strand(1, (k / 14) * TAU, 74, top, 0.55);
    strand(-1, (k / 14) * TAU, 74, top - 8 - ((k * 13) % 20), 0.55);
  }
  for (let h = 80; h < 140; h += 6) {
    const o = plan(h);
    const n = Math.round(36 * (1 - smoothstep(110, 140, h) * 0.75));
    mb.set(M.NANOWHITE, 0xdce8f4);
    mb.tube(o.slice(0, n + 1).concat(n >= 36 ? [o[0]] : []).map(([a, b]) => [a, h, b]), 0.2, 5, false);
    if (h < 100) { mb.set(M.NANOWHITE, 0xeef2f6); mb.poly(plan(h, -1), h, true); }
  }
  // fused nodes where the strands cross
  mb.set(M.CHROME, 0xd8e4f0);
  for (let h = 80; h < 140; h += 6) {
    const o = plan(h);
    mb.detail(1);
    for (let i = 0; i < 36; i += h > 112 ? 3 : 1) mb.ellipsoid(o[i][0], h, o[i][1], 0.36, 0.3, 0.36, 7, 5);
    mb.detail(2);
    mb.set(M.EMIT, 0x60e8ff, 3, (h * 5) % 255, 2.0);
    for (let i = 0; i < 36; i += 4) mb.box(o[i][0] * 1.025, h - 0.08, o[i][1] * 1.025, 0.16, 0.16, 0.16);
    mb.set(M.CHROME, 0xd8e4f0);
    mb.detail(0);
  }
  // the glowing growth front
  mb.set(M.EMIT, 0x60e8ff, 3, 0, 2.6);
  const front = plan(74, 1.6);
  mb.tube([...front, front[0]].map(([a, b]) => [a, 74.4, b]), 0.3, 6, false);
  // core
  mb.set(M.FUTURE, 0xb8c8d8, 0, 0, 0.9);
  mb.cyl(0, 74, 0, 5, 3.4, 62, 18, true, true);
  mb.pop();
  // a handful of engineers watching, on the plaza and on a finished terrace
  for (let i = 0; i < 40; i++) {
    const a = r() * TAU, d = r.range(25, 40);
    [C.P.stand, C.P.talk, C.P.stand, C.P.cheer][i % 4].place(x + Math.cos(a) * d, z + Math.sin(a) * d, Math.atan2(Math.sin(a), -Math.cos(a)), 1);
  }
  for (let i = 0; i < 10; i++) { const a = r() * TAU; C.P.stand.place(x + Math.cos(a) * 15, z + Math.sin(a) * 15, Math.atan2(-Math.sin(a), Math.cos(a)), 1, y + 74.32); }

  // bots condensing onto the structure, storey by storey
  const targets = (i, rnd, A, B, s) => {
    const h = 74 + Math.pow(rnd(), 0.85) * 104;
    const k = rnd.int(0, 13);
    const turn = rnd() < 0.5 ? 1 : -1;
    const ring = rnd() < 0.3;
    const a = ring ? rnd() * TAU : (k / 14) * TAU + (h - 74) * 0.038 * turn;
    const hh = ring ? 74 + Math.round((h - 74) / 6) * 6 : h;
    const rr = R(hh) * (1 + 0.13 * Math.cos(3 * a + hh * 0.022)) + rnd.range(-0.35, 0.35);
    B[0] = x + Math.cos(a) * rr;
    B[1] = y + hh + rnd.range(-0.3, 0.3);
    B[2] = z + Math.sin(a) * rr;
    const aa = a + rnd.range(-1.4, 1.4);
    const far = rnd.range(30, 55);
    A[0] = x + Math.cos(aa) * far;
    A[1] = y + hh + rnd.range(-22, 26);
    A[2] = z + Math.sin(aa) * far;
    s[2] = (hh - 74) / 104;
  };
  swarm(S, { mode: SW.BUILD, count: 26000, size: 0.2, period: 17, box: [x - 70, y + 40, z - 70, x + 70, y + 215, z + 70], center: [x, y + 130, z], extent: [4, 3, 0], color: 0xc8d4e8, glowColor: 0x50d8ff, glow: 1.0, fill: targets, seed: 3 });
  swarm(S, { mode: SW.FLOCK, count: 24000, size: 0.17, box: [x - 90, y + 80, z - 90, x + 90, y + 230, z + 90], center: [x, y + 158, z], extent: [40, 22, 40], speed: 0.55, color: 0xa8b4c8, glowColor: 0x70e0ff, glow: 0.8, seed: 4 });
  // streams of raw matter spiralling up from the ground
  for (let k = 0; k < 3; k++) {
    const path = [];
    for (let i = 0; i < 20; i++) {
      const u = i / 19;
      const a = (k / 3) * TAU + u * 7.2;
      const rr = lerp(38, 22, Math.sin(u * PI * 0.9));
      path.push([x + Math.cos(a) * rr, y + 0.6 + u * 150, z + Math.sin(a) * rr]);
    }
    swarm(S, { mode: SW.STREAM, count: 3600, size: 0.14, box: [x - 45, y, z - 45, x + 45, y + 160, z + 45], path, speed: 9, radius: 1.3, extent: [1, 1, 1], color: 0xd0d8e8, glowColor: 0x60d0ff, glow: 0.9, seed: 10 + k });
  }
  // feeder pools where the streams rise
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU;
    const px = x + Math.cos(a) * 38, pz = z + Math.sin(a) * 38;
    mb.set(M.NANOWHITE, 0xd8e0e8);
    mb.cyl(px, y, pz, 4.2, 3.8, 0.7, 28, false, true);
    mb.set(M.IRIDESCENT, 0xc0c8d8, 0, 1, 0.5);
    mb.cyl(px, y + 0.35, pz, 3.8, 3.8, 0.05, 28, true, false);
  }
  S.light(x, z, 60, 0x70d8ff, 0.4, 0);
  S.point(x, y + 82, z, 60, 0x60d8ff, 1.2, 0);
}

// ── maglev on a guideway that rearranges itself ───────────────────────────
function maglev(S, C) {
  const mb = S.mb;
  const g = S.ground;
  const LOOP = [[-376, 62], [-262, 44], [-150, 6], [-40, 42], [130, 52], [300, 50], [428, 78], [452, 160], [402, 232], [300, 220], [170, 212], [40, 230], [-70, 236], [-190, 190], [-300, 140], [-384, 118]];
  const n = LOOP.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p0 = LOOP[(i - 1 + n) % n], p1 = LOOP[i], p2 = LOOP[(i + 1) % n], p3 = LOOP[(i + 2) % n];
    const k = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 6);
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const z = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      pts.push([x, 17 + 1.6 * Math.sin(i * 1.7 + t * PI), z]);
    }
  }
  S.maglevPts = pts;
  const side = (i) => {
    const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l];
  };
  const at = (i, d, dy) => { const p = pts[i % pts.length]; const [nx, nz] = side(i % pts.length); return [p[0] + nx * d, p[1] + dy, p[2] + nz * d]; };
  let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = i + 1;
    mb.set(M.NANOWHITE, 0xe8ecf4);
    mb.sheet(at(i, -2.3, 0), at(j, -2.3, 0), at(j, 2.3, 0), at(i, 2.3, 0));
    mb.sheet(at(i, -2.3, 0), at(i, -0.9, -1.4), at(j, -0.9, -1.4), at(j, -2.3, 0));
    mb.sheet(at(i, 2.3, 0), at(j, 2.3, 0), at(j, 0.9, -1.4), at(i, 0.9, -1.4));
    mb.sheet(at(i, -0.9, -1.4), at(i, 0.9, -1.4), at(j, 0.9, -1.4), at(j, -0.9, -1.4));
    mb.set(M.EMIT, 0x40d0ff, 3, (i * 9) % 255, 1.8);
    for (const d of [-1.55, 1.55]) mb.beam(at(i, d, 0.1), at(j, d, 0.1), 0.16);
    mb.set(M.EMIT, 0x40d0ff, 3, (i * 9) % 255, 0.9);
    for (const d of [-2.34, 2.34]) mb.beam(at(i, d, -0.1), at(j, d, -0.1), 0.07);
    acc += Math.hypot(pts[j % pts.length][0] - pts[i][0], pts[j % pts.length][2] - pts[i][2]);
    if (acc > 38) {
      const p = pts[i];
      const gy = g.height(p[0], p[2]);
      if (riverDist(p[0], p[2]).edge > 2 && g.free(p[0], p[2], OCC.ROAD)) {
        acc = 0;
        mb.set(M.NANOWHITE, 0xe0e6ee);
        const [nx, nz] = side(i);
        mb.tube([[p[0], gy - 0.6, p[2]], [p[0] + nx * 0.5, gy + 6, p[2] + nz * 0.5], [p[0], p[1] - 4, p[2]]], (t) => 1.1 - t * 0.55, 12, false);
        for (const s of [-1.7, 1.7]) mb.tube([[p[0], p[1] - 4.4, p[2]], [p[0] + nx * s * 0.7, p[1] - 2.4, p[2] + nz * s * 0.7], [p[0] + nx * s, p[1] - 0.8, p[2] + nz * s]], 0.28, 7, false);
        S.light(p[0], p[2], 8, 0x60c8ff, 0.2, 0);
      }
    }
  }
  const path = S.paths.add(pts.map(([x, y, z]) => [x, y + 0.2, z]));
  const L = S.paths.length(path);
  for (let train = 0; train < 3; train++) {
    const s0 = (train * L) / 3;
    fleet(S, `maglevTail${train}`, maglevCar(false), { path, count: 4, start: s0, gap: 14.6, speed: 24, ranges: [[0, 0, 260, 320], [260, 320, 1e7, 1e7 + 1]] });
    fleet(S, `maglevNose${train}`, maglevCar(true), { path, count: 1, start: s0 + 4 * 14.6, gap: 14.6, speed: 24, ranges: [[0, 0, 260, 320], [260, 320, 1e7, 1e7 + 1]] });
  }
  // a station where the line passes the boulevard
  for (const [sx, sz, yaw] of [[212, 52, 0], [-70, 236, 0.07]]) {
    mb.push(sx, Y, sz, yaw);
    mb.set(M.NANOWHITE, 0xeef2f6);
    mb.box(0, 13.2, 5.4, 52, 0.5, 5);
    mb.box(0, 13.2, -5.4, 52, 0.5, 5);
    for (const u of [-22, -8, 8, 22]) for (const s of [-7.6, 7.6]) mb.tube([[u, 0, s], [u + 1.5, 8, s * 0.95], [u, 13.4, s * 0.8]], 0.45, 8, false);
    for (let i = 0; i < 9; i++) {
      const u = -24 + i * 6;
      for (const s of [-1, 1]) mb.tube(Array.from({ length: 9 }, (_, k) => { const t = k / 8; return [u, 13.7 + Math.sin(t * PI * 0.62) * 6.2, s * (7.8 - t * 6.4)]; }), 0.16, 5, false);
    }
    mb.set(M.DARKGLASS, 0x90d8f0, 0, 0, 0.06);
    mb.box(0, 13.75, 7.8, 52, 1.05, 0.06);
    mb.box(0, 13.75, -7.8, 52, 1.05, 0.06);
    mb.set(M.EMIT, 0x80ffe8, 3, 0, 1.4);
    for (const s of [-3.05, 3.05]) mb.box(0, 13.72, s, 51, 0.06, 0.18);
    // lift core and stair ramp
    mb.set(M.SOLARGLASS, 0x78b0c0);
    mb.cyl(27.5, 0, 5.4, 2.4, 2.4, 17, 20, true, true);
    mb.pop();
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < 70; i++) {
      const u = S.rand.range(-25, 25), v = (S.rand() < 0.5 ? -1 : 1) * S.rand.range(3.6, 7.2);
      [C.P.stand, C.P.talk, C.P.stand, C.P.sit][i % 4].place(sx + c * u + s * v, sz - s * u + c * v, S.rand() * TAU, 1, Y + 13.72);
    }
  }
  // the spur being re-laid: segments sink, swing and return while bots stitch them
  const spur = [[-40, 42], [-6, 20], [22, -6], [34, -30]];
  for (let i = 0; i < 9; i++) {
    const u = i / 9 + 0.08;
    const k = Math.min(2, Math.floor(u * 3)), f = u * 3 - k;
    const x = lerp(spur[k][0], spur[k + 1][0], f), z = lerp(spur[k][1], spur[k + 1][1], f);
    const yaw = Math.atan2(-(spur[k + 1][1] - spur[k][1]), spur[k + 1][0] - spur[k][0]);
    mover(S, (m) => {
      m.set(M.NANOWHITE, 0xe8ecf4);
      m.box(0, -0.7, 0, 4.4, 0.7, 4.4);
      m.set(M.EMIT, 0x40d0ff, 3, i * 28, 2.0);
      for (const d of [-1.55, 1.55]) m.box(0, 0.02, d, 4.4, 0.14, 0.14);
      for (const d of [-2.22, 2.22]) m.box(0, -0.4, d, 4.4, 0.08, 0.08);
    }, (grp, t) => {
      const w = smoothstep(-0.5, 0.5, Math.sin(t * 0.55 - i * 0.5));
      grp.position.set(x, lerp(8.5 + i * 0.3, 17.2, w), z + (1 - w) * Math.sin(i) * 4);
      grp.rotation.set((1 - w) * 0.4 * Math.sin(i * 2.1), yaw + (1 - w) * 0.7, 0);
    }, { at: [x, 13, z], radius: 12, far: 800 });
  }
  swarm(S, { mode: SW.STREAM, count: 5000, size: 0.12, box: [-50, 2, -40, 45, 24, 50], path: [[-40, 15, 42], [-14, 11, 28], [4, 18, 12], [24, 10, -8], [34, 16, -30]], speed: 7, radius: 2.2, extent: [1, 0.7, 1], color: 0xd0dcec, glowColor: 0x60d8ff, glow: 1.1, seed: 21 });
}

// ── autonomous pods on the healing roads ──────────────────────────────────
function traffic(S) {
  const r = S.rand;
  const models = [pod(0x40e0ff), pod(0xff80c8, 0xd8e0ec), pod(0x90ff80, 0xe8e0d0), pod(0xffc050, 0x3a4454)];
  const items = models.map(() => []);
  S.roadLines.forEach((road) => {
    const pts = road.line.map(([x, z]) => [x, Y + 0.08, z]);
    const lanes = road.w > 12 ? [2.0, 5.4] : [2.0];
    for (const d of lanes) {
      const path = S.paths.addLane(pts, d);
      const L = S.paths.length(path);
      const speed = 8 + d * 0.9;
      const n = Math.round(L / 34);
      for (let i = 0; i < n; i++) items[r.int(0, 3)].push([path, (i / n) * L + r.range(0, 12), speed, 0]);
    }
  });
  models.forEach((m, i) => fleet(S, `pod${i}`, m, { items: items[i], ranges: [[0, 0, 150, 200], [200, 200, 1e7, 1e7 + 1]].map((a) => a) }));
}

// ── air taxis between the roofs, drones with their own small clouds ───────
function airTraffic(S, C) {
  const r = S.rand;
  const base = S.HP;
  const roof = (i, dy = 8) => { const [x, z, H] = HILL_TOWERS[i]; return [x, base + H + dy, z]; };
  const routes = [
    [roof(3), [64, base + 150, -220], [120, 80, -40], [214, 34, 76], [150, 60, 220], [0, 90, 180], [-90, 150, -60], roof(6)],
    [roof(5), [220, base + 160, -340], [180, base + 120, -230], roof(3, 14), [-40, base + 220, -330], roof(1, 18), [-190, base + 230, -430], roof(4), [-80, base + 320, -520], roof(8, 20), [80, base + 260, -470]],
    [[-330, 40, 80], [-200, 62, -20], [-60, 44, 40], [90, 52, 150], [260, 40, 120], [380, 60, 20], [300, 90, -110], [90, 150, -200], [-100, 120, -180], [-300, 80, -60]],
  ];
  const taxis = [airTaxi(0x60ffd8), airTaxi(0xff90d0), airTaxi(0x90c0ff)];
  routes.forEach((route, k) => {
    const path = S.paths.add(route);
    const L = S.paths.length(path);
    fleet(S, `taxi${k}`, taxis[k], { path, count: Math.max(5, Math.round(L / 150)), speed: 20 + k * 3, ranges: [[0, 0, 300, 380], [300, 380, 1e7, 1e7 + 1]] });
  });
  // low drones, each flight trailing its bots
  const lows = [
    [[-250, 14, 60], [-150, 22, 108], [-60, 16, 96], [-20, 26, 40], [-110, 18, 6], [-220, 24, 14]],
    [[60, 12, 130], [96, 18, 190], [62, 15, 260], [20, 20, 210], [34, 14, 140]],
    [[120, 16, 30], [230, 22, 110], [330, 15, 90], [300, 24, -4], [190, 18, -10]],
    [[-260, 8, 232], [-150, 11, 318], [-30, 9, 402], [-110, 16, 330], [-230, 12, 270]],
  ];
  lows.forEach((route, k) => {
    const path = S.paths.add(route);
    const L = S.paths.length(path);
    fleet(S, `drone${k}`, drone([0x80ffe0, 0xffb0e0, 0xa0c0ff, 0xffe080][k]), { path, count: 7, speed: 6.5, spread: 3, ranges: [[0, 0, 120, 160], [160, 160, 161, 162]] });
    const box = [Math.min(...route.map((p) => p[0])) - 8, 4, Math.min(...route.map((p) => p[2])) - 8, Math.max(...route.map((p) => p[0])) + 8, 34, Math.max(...route.map((p) => p[2])) + 8];
    swarm(S, { mode: SW.STREAM, count: 2600, size: 0.045, box, path: route, closed: true, speed: 5, radius: 2.2, extent: [1, 0.8, 1], color: 0xd8e4f4, glowColor: [0x60ffd8, 0xff90d8, 0x80a8ff, 0xffd060][k], glow: 1.1, seed: 30 + k, range: [500, 700] });
  });
  // floating screens over the avenue and the boulevard
  const screens = [[48, 15, 140, 9, 4.6, PI / 2 + 0.3, 1], [74, 18, 60, 8, 4.2, -PI / 2 - 0.3, 3], [-90, 14, 118, 10, 5, 0.2, 5], [150, 16, 70, 9, 4.8, -0.15, 6], [66, 22, 230, 11, 5.6, PI / 2, 2], [-160, 28, 90, 12, 6, 0.8, 4]];
  screens.forEach(([x, y, z, w, h, yaw, prog], i) => nanoScreen(S, mover, x, y, z, w, h, yaw, prog, i * 1.7));
}

// ── furniture that condenses out of utility fog and melts away ────────────
function swarmFurniture(S, C) {
  const r = S.rand;
  const spots = [[46, 128], [78, 164], [32, 84], [-96, 128], [136, 122], [-180, 128], [92, 232], [240, 130]];
  spots.forEach(([x, z], k) => {
    const y = S.ground.height(x, z);
    S.ground.paintBlob(GM.PLAZA, x, z, 9, 1);
    const kind = k % 3;
    const count = 6000;
    swarm(S, {
      mode: SW.FOG, count, size: 0.048, period: 19, extent: [1.6, 0, 0], box: [x - 14, y - 1, z - 14, x + 14, y + 12, z + 14],
      color: 0x8a9abc, glowColor: kind === 0 ? 0x60e0ff : kind === 1 ? 0xff90d0 : 0x90ffa0, glow: 1.0, seed: 40 + k, range: [260, 380],
      fill: (i, rnd, A, B, s) => {
        const u = i / count;
        if (u < 0.62) {
          // canopy: a petalled umbrella
          const a = rnd() * TAU, d = Math.sqrt(rnd()) * 4.4;
          const petal = 1 + 0.18 * Math.cos(a * (kind + 5));
          B[0] = x + Math.cos(a) * d * petal;
          B[1] = y + 3.6 - (d / 4.4) ** 2 * 1.0;
          B[2] = z + Math.sin(a) * d * petal;
        } else if (u < 0.72) {
          const h = rnd() * 3.5;
          const a = rnd() * TAU;
          B[0] = x + Math.cos(a) * (0.12 + (h / 3.5) ** 4 * 0.5);
          B[1] = y + h;
          B[2] = z + Math.sin(a) * (0.12 + (h / 3.5) ** 4 * 0.5);
        } else {
          // two curved benches
          const a = rnd.range(-0.9, 0.9) + (rnd() < 0.5 ? 0 : PI);
          const d = 2.5 + rnd.range(-0.28, 0.28);
          B[0] = x + Math.cos(a) * d;
          B[1] = y + 0.44 + rnd.range(-0.04, 0.02);
          B[2] = z + Math.sin(a) * d;
        }
        A[0] = x + rnd.range(-7, 7);
        A[1] = y + rnd.range(0.2, 8);
        A[2] = z + rnd.range(-7, 7);
        s[2] = (k * 0.137) % 1 + (u < 0.62 ? 0.04 : 0);
      },
    });
    C.P.sit.place(x + 2.5, z, PI, 1, y);
    C.P.sit.place(x - 2.5, z + 0.5, 0, 1, y);
    for (let i = 0; i < 5; i++) { const a = r() * TAU; C.P.talk.place(x + Math.cos(a) * r.range(1, 5), z + Math.sin(a) * r.range(1, 5), r() * TAU, 1, y); }
  });
}

// ── wetlands, boardwalks and the filtering swarms ─────────────────────────
function wetlands(S, C) {
  const mb = S.mb;
  const g = S.ground;
  const r = S.rand;
  const sA = RIVER.nearest(450, 490).s, sB = RIVER.nearest(-430, 188).s;
  const mid = (sA + sB) / 2;
  const north = bank(mid, mid + 1, 10, 1, 1)[0][1] < bank(mid, mid + 1, 10, -1, 1)[0][1] ? 1 : -1;
  const walk = (offset, side, wob, y, w, sFrom = sA, sTo = sB) => {
    const base = bank(sFrom, sTo, offset, side, 9);
    const pts = base.map(([x, z], i) => {
      const a = base[Math.max(0, i - 1)], b = base[Math.min(base.length - 1, i + 1)];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      const k = Math.sin(i * 0.55) * wob;
      return [x + (-dz / l) * k, z + (dx / l) * k];
    });
    let s = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      const nx = -(bz - az) / L, nz = (bx - ax) / L;
      const ya = Math.max(y, g.height(ax, az) + 0.25), yb = Math.max(y, g.height(bx, bz) + 0.25);
      const q = (px, pz, py, d) => [px + nx * d, py, pz + nz * d];
      mb.set(M.TIMBER, 0xc8b090);
      mb.sheet(q(ax, az, ya, -w / 2), q(bx, bz, yb, -w / 2), q(bx, bz, yb, w / 2), q(ax, az, ya, w / 2), [[0, s], [0, s + L], [w, s + L], [w, s]]);
      mb.detail(1);
      mb.set(M.NANOWHITE, 0xe0e6ec);
      for (const d of [-w / 2, w / 2]) mb.beam(q(ax, az, ya + 1.0, d), q(bx, bz, yb + 1.0, d), 0.07);
      mb.detail(2);
      for (const d of [-w / 2, w / 2]) for (let k = 0; k < 4; k++) { const t = k / 4; mb.box(lerp(ax, bx, t) + nx * d, lerp(ya, yb, t), lerp(az, bz, t) + nz * d, 0.05, 1.02, 0.05); }
      mb.set(M.EMIT, 0x80ffe0, 3, (i * 17) % 255, 1.2);
      for (const d of [-w / 2 + 0.02, w / 2 - 0.02]) mb.beam(q(ax, az, ya + 0.03, d), q(bx, bz, yb + 0.03, d), 0.05);
      mb.detail(1);
      mb.set(M.NANOWHITE, 0xc8d0d8);
      mb.cyl(ax, -2, az, 0.18, 0.18, ya + 2, 8, false, true);
      mb.detail(0);
      s += L;
    }
    const path = S.paths.addLane(pts.map(([x, z]) => [x, Math.max(y, g.height(x, z) + 0.25) + 0.04, z]), w / 2 - 0.7);
    return { pts, path };
  };
  const a = walk(1.5, north, 5, 0.9, 3.4);
  const b = walk(3.5, -north, 4, 0.9, 2.8, sA + 150, sB - 120);
  for (const [lane, density] of [[a, 5.5], [b, 11]]) {
    const L = S.paths.length(lane.path);
    for (let i = 0; i < L / density; i++) pickF(C.P, r).walk(lane.path, 1, { speed: r.range(0.7, 1.35), spread: 0.35 });
    C.P.run.walk(lane.path, 8, { speed: 3.0, spread: 0.3 });
    // overlooks with people leaning on the rail
    for (let i = 8; i < lane.pts.length - 6; i += 13) {
      const [x, z] = lane.pts[i];
      const rd = riverDist(x, z);
      const p = new THREE.Vector3();
      RIVER.at(rd.s, p);
      const dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz) || 1;
      const ox = x + (dx / l) * 4.4, oz = z + (dz / l) * 4.4;
      mb.set(M.TIMBER, 0xc8b090);
      mb.cyl(ox, 0.7, oz, 3.2, 3.2, 0.2, 20, true, true);
      mb.set(M.NANOWHITE, 0xe0e6ec);
      mb.tube(Array.from({ length: 25 }, (_, k) => { const t = (k / 24) * TAU; return [ox + Math.cos(t) * 3.1, 1.9, oz + Math.sin(t) * 3.1]; }), 0.05, 4, false);
      for (let k = 0; k < 14; k++) { const t = (k / 14) * TAU; mb.box(ox + Math.cos(t) * 3.1, 0.9, oz + Math.sin(t) * 3.1, 0.05, 1.0, 0.05); }
      for (let k = 0; k < 6; k++) { const t = r() * TAU; [C.P.stand, C.P.talk][k % 2].place(ox + Math.cos(t) * r.range(0.5, 2.6), oz + Math.sin(t) * r.range(0.5, 2.6), Math.atan2(-dz, dx) + r.range(-0.8, 0.8), 1, 0.9); }
    }
  }
  // reeds, lilies, willows
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  for (let s = 40; s < RIVER.length - 120; s += 2.1) {
    RIVER.at(s, p);
    RIVER.tangent(s, t);
    const w = riverHalfWidth(s);
    for (const side of [-1, 1]) {
      const off = w + r.range(-5, 2.5);
      const x = p.x - t.z * off * side + r.range(-1, 1), z = p.z + t.x * off * side + r.range(-1, 1);
      if (Math.hypot(x, z) > 985) continue;
      if (fbm2(x / 31, z / 31, 3) > -0.08) F_(S).add('reed', x, z, r.range(0.6, 1.15), r() * TAU, Math.max(-0.4, g.height(x, z)));
      if (r() < 0.16) { const o2 = w - r.range(2, 12); F_(S).add('lily', p.x - t.z * o2 * side, p.z + t.x * o2 * side, r.range(0.9, 2), r() * TAU, 0.04); }
      if (r() < 0.035) { const o3 = w + r.range(6, 14); const wx = p.x - t.z * o3 * side, wz = p.z + t.x * o3 * side; if (g.height(wx, wz) > 0.5 && g.free(wx, wz, OCC.ROAD | OCC.BUILD)) F_(S).add('willow', wx, wz, r.range(0.7, 1.1), r() * TAU); }
    }
  }
  // filter swarms drifting down the channel, glinting
  const channel = (off) => {
    const out = [];
    for (let i = 0; i < 22; i++) {
      const s = lerp(sA, sB, i / 21);
      RIVER.at(s, p);
      RIVER.tangent(s, t);
      out.push([p.x - t.z * off, 0.35, p.z + t.x * off]);
    }
    return out;
  };
  [[-16, 0x60ffd0], [4, 0x60c8ff], [19, 0xa0ffb0]].forEach(([off, col], k) => {
    swarm(S, { mode: SW.STREAM, count: 6000, size: 0.055, box: [-460, -1, 120, 480, 6, 580], path: channel(off), speed: 2.2, radius: 5.5, extent: [1, 0.07, 1], color: 0xcce4ec, glowColor: col, glow: 1.5, seed: 50 + k, range: [600, 900] });
  });
  // slim silver water shuttles and herons
  const mid2 = [];
  for (let s = sA - 30; s <= sB + 60; s += 18) { RIVER.at(s, p); mid2.push([p.x, 0.05, p.z]); }
  const lane = S.paths.addLane(mid2, 7);
  const L = S.paths.length(lane);
  const boat = (m, l) => {
    m.set(M.CHROME, 0xe0e8f0);
    m.ellipsoid(0, 0.15, 0, 4.4, 0.5, 1.25, l ? 10 : 20, l ? 6 : 10);
    m.set(M.DARKGLASS, 0x2a5c70, 0, 0, 0.08);
    m.ellipsoid(-0.3, 0.65, 0, 2.2, 0.62, 0.95, l ? 8 : 18, l ? 5 : 9);
    m.set(M.EMIT, 0x70ffe0, 0, 0, 1.6);
    m.box(0, 0.1, 0, 7.4, 0.06, 2.4);
  };
  fleet(S, 'riverShuttle', boat, { path: lane, count: 5, speed: 4, ranges: [[0, 0, 260, 320], [260, 320, 1e7, 1e7 + 1]] });
  for (let k = 0; k < 5; k++) {
    const s0 = ((k + 0.5) / 5) * L;
    const va = new THREE.Vector3(), vt = new THREE.Vector3();
    S.boats.push((time) => {
      const s = (s0 + 4 * time) % L;
      S.paths.at(lane, s, va);
      S.paths.tangent(lane, s, vt);
      return { x: va.x, z: va.z, heading: Math.atan2(vt.z, vt.x), strength: 0.6 };
    });
  }
}

// ── farms in towers, ring turbines and meadows across the river ───────────
function outskirts(S, C) {
  const mb = S.mb;
  const g = S.ground;
  const r = S.rand;
  // vertical farms south of the river
  const farms = [[-140, 640], [-40, 690], [80, 650], [190, 710], [300, 660], [420, 690], [30, 760], [250, 790], [-200, 740]];
  farms.forEach(([x, z], i) => {
    if (!dry(g, x, z, 30) || Math.hypot(x, z) > 940) return;
    const y = g.height(x, z);
    const H = 20 + (i % 4) * 9;
    g.paintBlob(GM.PLAZA, x, z, 24, 1);
    g.markCircle(x, z, 22, OCC.BUILD);
    mb.set(M.NANOWHITE, 0xe8ecee);
    mb.cyl(x, y, z, 2.6, 1.8, H, 14, true, true);
    // growing decks: three soft lobes, each floor turned a little from the one
    // below so every bed gets the sun; the stack swells and narrows, no cone
    const floors = Math.max(3, Math.floor((H - 2) / 5));
    let top = y;
    const deckR = (f, a) => (10.5 + 2.2 * Math.sin((f / floors) * PI)) * (1 + 0.17 * Math.cos(3 * (a - f * 0.42 - i)));
    const rim = (f, yy, scale, dy = 0, n = 48) => Array.from({ length: n + 1 }, (_, j) => { const a = (j / n) * TAU; const q = deckR(f, a) * scale; return [x + Math.cos(a) * q, yy + dy, z + Math.sin(a) * q]; });
    for (let f = 0; f < floors; f++) {
      const yy = y + 3 + f * 5;
      top = yy;
      const edge = rim(f, yy, 1);
      mb.set(M.NANOWHITE, 0xe8ecee);
      for (let j = 0; j < 48; j++) {
        const a = edge[j], b = edge[j + 1];
        mb.tri([x, yy + 0.55, z], [b[0], yy + 0.55, b[2]], [a[0], yy + 0.55, a[2]]);
        mb.tri([x, yy - 0.5, z], [a[0], yy, a[2]], [b[0], yy, b[2]]);
        mb.quad(b, a, [a[0], yy + 0.55, a[2]], [b[0], yy + 0.55, b[2]]);
      }
      // straight crop rows in raised beds, a different harvest on each floor
      const a0 = f * 0.8 + i;
      const ux = Math.cos(a0), uz = Math.sin(a0);
      const crop = ['crop', 'crop2', 'crop', 'vbloom', 'crop2'][(f + i) % 5];
      for (let o = -8; o <= 8; o += 1.6) {
        const half = Math.sqrt(Math.max(0, 81 - o * o));
        if (half < 3) continue;
        const cx = x - uz * o, cz = z + ux * o;
        for (const s of [-1, 1]) {
          const u0 = s * 3.2, u1 = s * half;
          if (Math.abs(u1) <= Math.abs(u0)) continue;
          mb.set(M.NANOWHITE, 0xb8c0c4);
          mb.beam([cx + ux * u0, yy + 0.62, cz + uz * u0], [cx + ux * u1, yy + 0.62, cz + uz * u1], 0.75, 0.75);
          for (let u = 0; u < Math.abs(u1 - u0); u += 0.75) {
            const d = u0 + s * (u + 0.3);
            const px = cx + ux * d, pz = cz + uz * d;
            S.flora.add(crop, px, pz, r.range(0.5, 0.8), r() * TAU, yy + 0.95);
          }
        }
      }
      // rail, posts, and grow lamps slung under the deck above
      mb.set(M.NANOWHITE, 0xd8dee4);
      mb.tube(rim(f, yy, 0.99, 1.65), 0.06, 4, false);
      for (let j = 0; j < 48; j += 2) mb.beam([edge[j][0], yy + 0.5, edge[j][2]], [edge[j][0], yy + 1.65, edge[j][2]], 0.07, 0.07);
      mb.set(M.EMIT, 0xd890ff, 0, 0, 0.8);
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TAU + f;
        mb.beam([x + Math.cos(a) * 3.2, yy - 0.42, z + Math.sin(a) * 3.2], [x + Math.cos(a) * 8.6, yy - 0.2, z + Math.sin(a) * 8.6], 0.12, 0.08);
      }
      for (let k = 0; k < 3; k++) {
        const a = r() * TAU;
        C.P.stand.place(x + Math.cos(a) * 9.6, z + Math.sin(a) * 9.6, r() * TAU, 1, yy + 0.55);
      }
    }
    // slender struts winding up the outside, and a glass crown with its panels
    mb.set(M.NANOWHITE, 0xf0f4f6);
    for (let k = 0; k < 6; k++)
      mb.tube(Array.from({ length: floors * 4 + 1 }, (_, j) => { const f = j / 4; const a = (k / 6) * TAU + f * 0.42 + i; const q = deckR(f, a) * 0.9; return [x + Math.cos(a) * q, y + (j ? 3 + f * 5 : 0), z + Math.sin(a) * q]; }), 0.2, 5, false);
    const domeY = top + 4.2;
    mb.set(M.SOLARGLASS, 0x4c8494);
    const dome = [[7.5, 0], [6.6, 2.1], [4.6, 3.6], [2.0, 4.4], [0.2, 4.6]];
    for (let k = 0; k < dome.length - 1; k++)
      for (let j = 0; j < 24; j++) {
        const a = (j / 24) * TAU, b = ((j + 1) / 24) * TAU;
        const P_ = ([q, h], t) => [x + Math.cos(t) * q, domeY + h, z + Math.sin(t) * q];
        mb.quad(P_(dome[k], b), P_(dome[k], a), P_(dome[k + 1], a), P_(dome[k + 1], b));
      }
    mb.set(M.NANOWHITE, 0xf0f4f6);
    for (let j = 0; j < 12; j++) {
      const a = (j / 12) * TAU;
      mb.tube(dome.map(([q, h]) => [x + Math.cos(a) * q, domeY + h, z + Math.sin(a) * q]), 0.1, 4, false);
    }
    mb.cyl(x, y + H, z, 1.8, 0.4, Math.max(0.5, domeY - y - H), 10, false, false);
    S.light(x, z, 24, 0xc080ff, 0.28, 0);
    const path = S.paths.add(Array.from({ length: 12 }, (_, k) => [x + Math.cos((k / 12) * TAU) * 19, y + 0.1, z + Math.sin((k / 12) * TAU) * 19]));
    for (let k = 0; k < 9; k++) pickF(C.P, r).walk(path, 1, { speed: r.range(0.8, 1.3), spread: 1 });
  });
  // ring turbines on the bluff: no blades to strike a bird
  [[-762, 478], [-642, 522], [-524, 524], [-462, 604], [-704, 590]].forEach(([x, z], i) => {
    const y = g.height(x, z);
    mb.set(M.NANOWHITE, 0xeef0f4);
    mb.tube([[x, y - 1, z], [x + 2, y + 20, z], [x, y + 42, z]], (t) => 1.6 - t * 0.9, 12, false);
    mover(S, (m) => {
      m.set(M.NANOWHITE, 0xf0f4f8);
      for (const [rr, tt] of [[17, 0.65], [11, 0.4]]) m.tube(Array.from({ length: 41 }, (_, k) => { const a = (k / 40) * TAU; return [0, Math.cos(a) * rr, Math.sin(a) * rr]; }), tt, 7, false);
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TAU;
        m.beam([0, Math.cos(a) * 11, Math.sin(a) * 11], [0, Math.cos(a + 0.35) * 17, Math.sin(a + 0.35) * 17], 0.22);
      }
      m.set(M.EMIT, 0x60f0ff, 3, 0, 2);
      m.tube(Array.from({ length: 41 }, (_, k) => { const a = (k / 40) * TAU; return [0.5, Math.cos(a) * 14, Math.sin(a) * 14]; }), 0.14, 4, false);
    }, (grp, t) => {
      grp.position.set(x, y + 59, z);
      grp.rotation.set(t * (0.5 + (i % 2) * 0.15), Math.sin(t * 0.07 + i) * 0.3, 0);
    }, { at: [x, y + 59, z], radius: 20, far: 1e7 });
  });
}

// geometric flower gardens: rings and spokes of colour between the buildings
function parterres(S) {
  const g = S.ground;
  const r = rng(2214);
  const F = S.flora;
  const mask = OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.PLAZA;
  let made = 0;
  for (let t = 0; t < 900 && made < 34; t++) {
    const x = r.range(-370, 440), z = r.range(-18, 340);
    if (!dry(g, x, z, 24) || !g.free(x, z, mask) || !g.free(x + 7, z, mask) || !g.free(x - 7, z, mask) || !g.free(x, z + 7, mask) || !g.free(x, z - 7, mask)) continue;
    made++;
    const spokes = r.int(5, 9);
    const kind = r() < 0.5 ? 'vbloom' : 'bloom2';
    for (const [rad, n, name] of [[2.2, 18, kind], [4.4, 36, kind === 'vbloom' ? 'bloom2' : 'vbloom'], [6.8, 40, 'vshrub']]) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        F.add(name, x + Math.cos(a) * rad, z + Math.sin(a) * rad, name === 'vshrub' ? 0.55 : r.range(1.0, 1.4), r() * TAU);
      }
    }
    for (let s = 0; s < spokes; s++) for (let d = 2.8; d < 6; d += 0.7) { const a = (s / spokes) * TAU; F.add('grass', x + Math.cos(a) * d, z + Math.sin(a) * d, 0.8, r() * TAU); }
    F.add(r() < 0.5 ? 'palm' : 'cypress', x, z, r.range(0.7, 1.0), r() * TAU);
    g.markCircle(x, z, 8, OCC.KEEP);
  }
}

function birds(S) {
  const gull = { span: 1.35, body: 0.5, color: 0xeef0ec, wing: 0xc8d0d8, beak: 0xd8a030, tail: 0.18, scale: 0.24 };
  const heron = { span: 1.8, body: 0.55, color: 0xc8ccd4, wing: 0x8a90a0, beak: 0xd8b040, neck: 0.5, tail: 0.3, scale: 0.3 };
  const swift = { span: 0.5, body: 0.22, color: 0x2c3040, wing: 0x242834, beak: 0x30282c, tail: 0.18, scale: 0.14 };
  flock(S, 'gullF', { model: gull, count: 36, at: [-60, 22, 380], rx: 150, rz: 60, speed: 9, rate: 2.4, amp: 0.55, gap: 6, spread: 8 });
  flock(S, 'heronF', { model: heron, count: 9, at: [200, 14, 480], rx: 90, rz: 40, speed: 8, rate: 1.5, amp: 0.6, gap: 8, spread: 5 });
  flock(S, 'swiftF', { model: swift, count: 70, at: [20, S.HP + 130, -400], rx: 130, rz: 110, speed: 16, rate: 6, amp: 0.7, gap: 3.4, spread: 18 });
  flock(S, 'swiftF', { model: swift, count: 40, at: [-120, 60, 90], rx: 60, rz: 50, speed: 13, rate: 6, amp: 0.7, gap: 2.4, spread: 9 });
}

function vegetation(S) {
  const g = S.ground;
  const F = S.flora;
  const mask = OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.KEEP | OCC.PLAZA;
  const city = (x, z) => x > -390 && x < 465 && z > -30 && z < 360;
  F.scatter('oak', 2200, (x, z) => {
    const d = Math.hypot(x, z + 420);
    if (d < 200) return 0;
    if (city(x, z)) return 0.22;
    return fbm2(x / 140 + 2, z / 140, 3) > -0.02 ? 0.85 : 0.08;
  }, { mask, min: 0.55, max: 1.15 });
  parterres(S);
  // hanging woods on the slopes between the terraces
  const slope = (x, z) => { const d = Math.hypot(x, z + 420); return d > 196 && d < 405 && z < -35 ? (fbm2(x / 55, z / 55 + 3, 3) > -0.05 ? 0.9 : 0.15) : 0; };
  const hb = [-405, -825, 405, -35];
  F.scatter('oak', 620, slope, { mask, min: 0.4, max: 0.75, bounds: hb, tries: 14 });
  F.scatter('vshrub', 3000, slope, { mask, min: 0.8, max: 2.0, bounds: hb, tries: 14 });
  F.scatter('cypress', 160, slope, { mask, min: 0.5, max: 0.9, bounds: hb, tries: 14 });
  F.scatter('vbloom', 1700, slope, { mask, min: 1.4, max: 2.6, bounds: hb, tries: 14 });
  F.scatter('lime', 900, (x, z) => (city(x, z) ? 0.5 : 0.1), { mask, min: 0.5, max: 0.95 });
  F.scatter('cypress', 300, (x, z) => (city(x, z) ? 0.35 : 0.04), { mask, min: 0.6, max: 1.1 });
  F.scatter('vshrub', 3200, (x, z) => (city(x, z) ? 0.5 : 0.25), { mask, min: 0.6, max: 1.4 });
  F.scatter('vbloom', 2600, (x, z) => (fbm2(x / 26, z / 26, 3) > 0.1 ? (city(x, z) ? 0.7 : 0.35) : 0), { mask, min: 0.9, max: 1.8, tries: 20 });
  F.scatter('bloom2', 1800, (x, z) => (fbm2(x / 31 + 7, z / 31, 3) > 0.14 ? (city(x, z) ? 0.7 : 0.3) : 0), { mask, min: 0.9, max: 1.8, tries: 20 });
  F.scatter('grass', 5000, (x, z) => (city(x, z) ? 0.25 : 0.6), { mask, min: 0.7, max: 1.3 });
  // woods out toward the rim
  const woods = (x, z) => (Math.hypot(x, z) > 560 && fbm2(x / 90 - 7, z / 90 + 3, 3) > 0.08 ? 0.9 : 0);
  F.scatter('oak', 1100, woods, { mask: mask | OCC.FIELD, min: 0.6, max: 1.05, tries: 14 });
  F.scatter('lime', 800, woods, { mask: mask | OCC.FIELD, min: 0.6, max: 1.0, tries: 14 });
  F.scatter('vshrub', 1000, woods, { mask: mask | OCC.FIELD, min: 0.9, max: 1.8, tries: 14 });
  rocks(S, 'stone', 0x8a8a80).scatter(220, (x, z) => (g.height(x, z) > 40 && Math.hypot(x, z + 420) > 220 ? 0.5 : 0.02), { min: 0.3, max: 1.4, sink: 0.2, mask });
  pebbles(S, 'pebble', 0x8a867a).scatter(900, (x, z) => { const e = riverDist(x, z).edge; return e > -1 && e < 4 ? 1 : 0; }, { mask: OCC.KEEP | OCC.BUILD, tries: 20 });
  groundCover(
    S,
    [
      { cell: LEAF.GRASS, width: 0.5, height: 0.3, color: 0x8cbc50, sway: 1.0 },
      { cell: LEAF.FLOWER, width: 0.42, height: 0.28, color: 0xc890e8, sway: 0.8 },
      { cell: LEAF.FLOWER, width: 0.4, height: 0.24, color: 0x90d8ff, sway: 0.8 },
    ],
    (x, z) => {
      if (!g.free(x, z, OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.PLAZA)) return null;
      if (riverDist(x, z).edge < 2) return null;
      if (Math.hypot(x, z + 420) < 156) return null;
      const n = fbm2(x / 19, z / 19 + 4, 3);
      return [clamp(0.55 + n * 1.2, 0.08, 0.9), n > 0.18 ? 1 : n < -0.2 ? 2 : 0, 0.55 + n, 0.5];
    },
  );
}

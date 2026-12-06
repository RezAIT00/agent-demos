// Iceland: a highland of moss over old lava, the geyser field, one tall fall framed
// by basalt organ pipes, a glacier sliding into its lagoon, black sand with sea
// stacks and puffins, turf farms, a red-roofed church, a working harbour, and a
// ship burial hidden in the cliff.
import { M, Geo } from '../geo.js';
import { S, C, windowAt, doorAt, walls, gableRoof, bench, signBoard, fence, barrel, cable } from '../kit.js';
import { fadeRange } from '../instances.js';
import { propMaterial } from '../../render/props.js';
import { I, SEA, coast, escarp, FALL, GEYSER, CHURCH, TURF_FARM, FARM2, HARBOUR, STACKS, PUFFIN_CLIFF, LAGOON, glacier, fallRiver, lowRiver, ringRoad, geyserPath, farmTracks, headland } from '../../layout/iceland.js';
import { Path, ACT, AACT, BACT } from '../life.js';
import { scatter } from '../vegetation.js';
import { rock, dryWall, cavityFrame, caveShell, chamberLamp, streetLoop, linePoints, ovalPoints, stroll, mill } from './common.js';
import { rng, TAU, smooth, noise2, clamp, lerp, sat, ellSD } from '../../lib/math.js';

const W = 2;
const WHITEWOOD = S([0.74, 0.73, 0.69], M.BOARDS, 1);
const REDROOF = S([0.45, 0.03, 0.016], M.CORRUGATED);
const GREYROOF = S([0.15, 0.17, 0.19], M.CORRUGATED);
const DARKWOOD = S(C.darkWood, M.WOOD);
const STONE = S([0.2, 0.19, 0.18], M.ASHLAR);
const BASALT = [0.205, 0.188, 0.165];
const JACKETS = [[0.65, 0.025, 0.02], [0.8, 0.46, 0.012], [0.018, 0.12, 0.5], [0.02, 0.32, 0.13], [0.8, 0.13, 0.01], [0.05, 0.052, 0.062], [0.02, 0.36, 0.42], [0.5, 0.03, 0.3]];
const WALKERS = ['man', 'woman', 'hiker', 'hiker', 'photog'];

// yaw that turns a model whose front is +x (people, animals, vehicles) towards (dx, dz)
const heading = (dx, dz) => Math.atan2(-dz, dx);
// yaw that turns a building whose front is +z towards (dx, dz)
const facing = (dx, dz) => Math.atan2(dx, dz);

function crowd(life, ctx, x, z, rx, rz, n, opts = {}) {
  mill(life, ctx, WALKERS, x, z, rx, rz, n, { tints: JACKETS, act: [ACT.idle, ACT.idle, ACT.photo, ACT.wave], ...opts });
}

// ---- hexagonal basalt -----------------------------------------------------------
function basaltSet(world) {
  const make = (seed, joints) => {
    const r = rng(seed);
    const g = new Geo();
    g.style({ c: [1, 1, 1], m: M.ROCK, p: 0.16 });
    const base = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.28;
      const rr = 1 + r.range(-0.09, 0.09);
      base.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    const cuts = joints ? [0, 0.18 + r.range(-0.04, 0.05), 0.44 + r.range(-0.06, 0.06), 0.7 + r.range(-0.05, 0.05), 1] : [0, 1];
    for (let i = 0; i < cuts.length - 1; i++) {
      const shrink = 1 - r.range(0, 0.07);
      const ox = r.range(-0.05, 0.05), oz = r.range(-0.05, 0.05);
      g.prism(base.map(([x, z]) => [x * shrink + ox, z * shrink + oz]), cuts[i], cuts[i + 1] - (i < cuts.length - 2 ? 0.006 : 0), { top: true, bottom: true });
    }
    return g.build();
  };
  for (const [name, seed] of [['basaltA', 3], ['basaltB', 17]]) {
    world.defineSet(name, [[0, 160, 64, 0b0011, true], [160, 3000, 512, 0, false]].map(([near, far, cell, shadow, joints]) => ({
      geometry: make(seed, joints), near, far, cell, shadow, size: 12, material: propMaterial({ instanced: true, lod: fadeRange(near, far) }),
    })));
  }
}

const column = (ctx, x, y, z, r, h, tint = BASALT) => {
  const k = 0.86 + ctx.rng() * 0.3;
  const lichen = ctx.rng() < 0.05;
  const c = lichen ? [tint[0] * 1.16, tint[1] * 1.2, tint[2] * 0.86] : tint;
  ctx.add(ctx.rng() < 0.5 ? 'basaltA' : 'basaltB', x, y, z, ctx.rng() * TAU, [r, h, r], [c[0] * k, c[1] * k, c[2] * k]);
};

// ---- the escarpment and the fall ------------------------------------------------
function falls(ctx, world, water, fx, life, atlas) {
  const R = rng(301);
  const lipX = 1178.4, z0 = -73, z1 = -51;
  const lip = [];
  for (let k = 0; k <= 10; k++) {
    const z = lerp(z0, z1, k / 10);
    lip.push([lipX + noise2(z * 0.22, 3.1) * 0.7, 71.75, z]);
  }
  water.fall(W, lip, [1, 0], { drop: 63.6, speed: 3.1, density: 1.5, rows: 64, edge: 0.1, spread: 0.22 });
  water.fall(W, lip.map(([x, y, z]) => [x - 0.5, y - 0.25, z]), [1, 0], { drop: 63.6, speed: 1.9, density: 1.0, rows: 52, edge: 0.22, spread: 0.1 });
  water.fall(W, lip.map(([x, y, z]) => [x - 0.2, y - 0.1, z]), [1, 0], { drop: 63.6, speed: 4.0, density: 0.55, rows: 52, edge: 0.3, spread: 0.45 });
  // thin side threads spilling beside the main sheet
  for (const [tz, wd, dp] of [[-79.5, 1.4, 0.8], [-45.5, 1.9, 0.7], [-42, 0.8, 0.6]]) {
    water.fall(W, [[lipX - 0.2, 70.8, tz - wd / 2], [lipX - 0.2, 70.8, tz + wd / 2]], [1, 0], { drop: 62.8, speed: 2.4, density: dp, rows: 52, edge: 0.4, spread: 1.2 });
  }
  // plunge pool, churned white where the sheet lands; the same glacial water as the river draining it,
  // so the two surfaces meet without a colour step
  water.area(W, 'glacier', {
    x0: 1179, x1: 1233, z0: -90, z1: -34, step: 2, level: FALL.poolY,
    inside: (x, z) => Math.hypot(x - 1205, z - FALL.z) < 26.5,
    foam: (x, z) => smooth(19, 3, Math.hypot(x - 1191, (z - FALL.z) * 0.8)),
  });
  for (const [mz, mx] of [[-71, 1190.5], [-65, 1192], [-59, 1191], [-53, 1193]]) fx.add(W, 'mist', mx, 8.4, mz, { radius: 4, scale: 0.55, count: 34 });
  fx.add(W, 'mist', 1197, 9, -60, { radius: 9, scale: 0.85, count: 26 });
  for (const z of [-72, -68, -64, -60, -56, -52]) fx.add(W, 'spray', 1190.4, FALL.poolY + 0.2, z, { radius: 3.4, count: 230 });
  fx.rainbow(W, 1204, FALL.poolY - 8, -55, 34, 0.34);
  for (const [lz, ly] of [[-62, 14], [-30, 20], [-96, 20], [-130, 22]]) ctx.lamp(1196, ly, lz, [0.2, 0.23, 0.27], 36, 1.0);

  // organ pipes: a continuous colonnade, close packed in staggered ranks, under a
  // rubbly entablature and a mossy brink
  const dry = [0.17, 0.152, 0.13], wet = [0.088, 0.088, 0.09];
  for (let z = -470; z < 285; z += 1.62) {
    const inFall = z > z0 - 1.4 && z < z1 + 1.4;
    const ex = escarp(z);
    if (ctx.world.edgeDistance(ex + 3, z) < 3) continue;
    const near = smooth(150, 30, Math.abs(z - FALL.z));
    const brink = ctx.h(ex - 5, z);
    const damp = smooth(34, 12, Math.abs(z - FALL.z));
    const tint = [lerp(dry[0], wet[0], damp), lerp(dry[1], wet[1], damp), lerp(dry[2], wet[2], damp)];
    // the colonnade's upper surface undulates slowly along the cliff
    const roof = Math.min(brink - 4, 47 + noise2(z * 0.03, 4.4) * 16 + noise2(z * 0.19, 9.1) * 3.5 + near * 9);
    if (!inFall && roof > 10) {
      column(ctx, ex + 0.4 + R.range(-0.25, 0.35), 5, z + R.range(-0.2, 0.2), R.range(1.04, 1.2), roof - 5 + R.range(-1.1, 1.1), tint);
      const step = noise2(z * 0.075, 13.3);
      column(ctx, ex + 1.9 + R.range(-0.25, 0.3), 4, z + 0.81, R.range(0.94, 1.1), Math.max(4, (roof - 4) * (0.5 + step * 0.3 + R.range(-0.05, 0.05))), tint);
      if (R() < 0.45 + near * 0.4) column(ctx, ex + 3.3 + R.range(-0.3, 0.5), 3.5, z + R.range(-0.4, 0.4), R.range(0.9, 1.12), R.range(4, 15) * (0.6 + near * 0.6), tint);
      // broken blocks of the entablature, stacked up to the brink
      for (let y = roof - 0.2; y < brink - 1.4; y += R.range(1.5, 2.6)) {
        rock(ctx, ex + R.range(-0.9, 0.7), z + R.range(-0.8, 0.8), R.range(1.0, 1.9), tint, { kind: 'rock2', y, sink: 0.35 });
      }
      // moss draped over the brink and cushions on the column tops
      if (R() < 0.75) rock(ctx, ex - R.range(0.2, 1.6), z + R.range(-0.8, 0.8), R.range(0.8, 1.7), [0.09, 0.15, 0.016], { kind: 'mossrock', y: brink - R.range(0.5, 1.8), sink: 0.45, squash: 0.6 });
      if (R() < 0.2 + near * 0.2) rock(ctx, ex + R.range(1.6, 2.6), z + 0.8, R.range(0.5, 1.0), [0.085, 0.14, 0.018], { kind: 'mossrock', y: (roof - 4) * (0.5 + step * 0.3) + 3.6, sink: 0.5, squash: 0.5 });
    }
    // fallen drums and scree at the foot
    if (!inFall) {
      for (let k = 0; k < 2; k++) {
        const x = ex + R.range(3.6, 12) + k * R.range(0, 3);
        rock(ctx, x, z + R.range(-1, 1), R.range(0.35, 1.7) * (k ? 0.6 : 1), tint, { kind: R.chance(0.4) ? 'mossrock' : 'rock2', sink: 0.4 });
      }
    }
  }
  // dark, wet columns hanging at the back of the plunge pool behind the sheet
  for (let z = z0 - 1; z <= z1 + 1; z += 1.7) {
    const h = R.range(12, 26);
    column(ctx, 1174.8 + R.range(-0.6, 0.4), 66 - h + R.range(-3, 2), z, R.range(0.9, 1.2), h, [0.062, 0.064, 0.07]);
    column(ctx, 1175.6 + R.range(-0.5, 0.5), 4, z + 0.8, R.range(0.9, 1.25), R.range(10, 34), [0.055, 0.058, 0.064]);
  }
  // the viewer's camera stops at the face of the colonnade, not inside it
  for (let z = -470; z < 285; z += 6.5) {
    const ex = escarp(z);
    if (ctx.world.edgeDistance(ex + 3, z) < 3 || (z > z0 - 4.6 && z < z1 + 4.6)) continue;
    ctx.block(ex + 1.0, z, 2.9, 3.4, 0, ctx.h(ex - 5, z) - 2.0);
  }
  ctx.block(1175.2, (z0 + z1) / 2, 1.9, (z1 - z0) / 2 + 1.4, 0, 66);
  // boulders in the pool and along its rim
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * TAU + R.range(-0.05, 0.05);
    const k = 26 + R.range(-1.6, 2.4);
    const x = 1205 + Math.cos(a) * k, z = FALL.z + Math.sin(a) * k;
    if (x < escarp(z) + 4) continue;
    if (lowRiver.near(x, z).d < 7) continue;
    rock(ctx, x, z, R.range(0.4, 1.7), [0.05, 0.052, 0.05], { kind: R.chance(0.6) ? 'mossrock' : 'rock', y: FALL.poolY - 0.1 });
  }
  for (const [x, z, s] of [[1196, -78, 2.6], [1199, -47, 2.2], [1213, -71, 1.4], [1188, -45, 1.8]]) rock(ctx, x, z, s, [0.045, 0.048, 0.05], { y: FALL.poolY - 0.4 });

  // lower viewing deck with its visitors
  const deckX = 1236, deckZ = -92;
  const dy = ctx.h(deckX, deckZ) + 0.35;
  const d = ctx.detail(deckX, deckZ);
  const yaw = facing(1196 - deckX, FALL.z - deckZ);
  ctx.clear(deckX, deckZ, 7, 5, yaw);
  d.at(deckX, dy, deckZ, yaw, () => {
    d.style(S([0.24, 0.17, 0.09], M.BOARDS, 1));
    d.box(0, -0.18, 0, 11, 0.18, 7);
    d.style(DARKWOOD);
    for (let i = -5; i <= 5; i++) for (const s of [-3.4, 3.4]) d.box(i, -1.6, s * 0.98, 0.14, 1.6, 0.14);
    fence(d, [[-5.4, 0, -3.4], [-5.4, 0, 3.4], [5.4, 0, 3.4], [5.4, 0, -3.4]], { h: 1.1, gap: 1.2, rails: 3 });
    signBoard(d, atlas.viewpoint, 3.2, 1.7, -3.2, 2.2, 0.34);
    d.box(2.2, 0, -3.25, 0.1, 1.6, 0.1);
    d.box(4.2, 0, -3.25, 0.1, 1.6, 0.1);
    d.at(-3.4, 0, -2.2, 0, () => bench(d, 1.8));
  });
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const onDeck = (u, v) => [deckX + c * u + s * v, deckZ - s * u + c * v];
  for (let i = 0; i < 20; i++) {
    const [x, z] = onDeck(R.range(-4.8, 4.8), i < 12 ? R.range(2.3, 3.0) : R.range(-1.5, 1.8));
    life.person(ctx, R.pick(WALKERS), x, dy, z, heading(1192 - x, FALL.z - z) + R.range(-0.3, 0.3), { act: R.pick([ACT.photo, ACT.idle, ACT.idle, ACT.wave]), tint: R.pick(JACKETS) });
  }
  // wet path round to the pool's edge
  stroll(life, ctx, WALKERS, new Path(ctx, [[1262, -96], [1246, -92], [1238, -82], [1236, -68], [1236, -58]], { closed: false }), 18, { speed: [0.6, 1.2], lane: 0.8, tints: JACKETS });
  crowd(life, ctx, 1235.5, -66, 1.6, 11, 12, { face: [1192, FALL.z] });
}

// a long wooden stair zig-zagging up the cliff to the brink, and the deck at the top
function stairsUp(ctx, life, atlas) {
  const R = rng(505);
  const zA = -136, zB = -108;
  const flights = 6, y0 = ctx.h(1196, zB + 4) + 0.2, y1 = 71.4;
  const rise = (y1 - y0) / flights;
  let exMax = 0;
  for (let z = zA; z <= zB; z += 1) exMax = Math.max(exMax, escarp(z));
  const xAt = (k) => exMax + 8.6 - k * 1.45;
  const route = [[1204, y0 - 0.1, zB + 8], [xAt(0), y0, zB]];
  const g = ctx.geo(exMax, (zA + zB) / 2), d = ctx.detail(exMax, (zA + zB) / 2);
  for (let k = 0; k < flights; k++) {
    const x = xAt(k);
    const za = k % 2 ? zA : zB, zb = k % 2 ? zB : zA;
    const ya = y0 + k * rise, yb = ya + rise;
    const steps = Math.round(rise / 0.19);
    d.style(S([0.27, 0.19, 0.1], M.BOARDS, 1));
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      d.box(x, ya + (i + 1) * (rise / steps) - 0.06, lerp(za, zb, t), 1.5, 0.06, Math.abs(zb - za) / steps + 0.03);
    }
    g.style(DARKWOOD);
    for (const side of [-0.78, 0.78]) {
      g.tube([[x + side, ya - 0.16, za], [x + side, yb - 0.16, zb]], 0.09, 5);
      g.tube([[x + side, ya + 0.95, za], [x + side, yb + 0.95, zb]], 0.05, 5);
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        d.style(DARKWOOD);
        d.box(x + side, lerp(ya, yb, t) - 0.1, lerp(za, zb, t), 0.08, 1.1, 0.08);
      }
    }
    // braces down to the rock
    for (let i = 1; i < 5; i++) {
      const t = i / 5, z = lerp(za, zb, t), y = lerp(ya, yb, t) - 0.2;
      g.tube([[x, y, z], [x - 2.8, y - 3.2, z]], 0.1, 5);
    }
    // landing
    g.style(S([0.25, 0.18, 0.1], M.BOARDS, 1));
    g.box(x - 0.7, yb - 0.14, zb + (k % 2 ? 1.0 : -1.0), 3.2, 0.14, 2.0);
    route.push([x, yb, zb]);
    if (k < flights - 1) route.push([xAt(k + 1), yb, zb]);
  }
  // bridge from the last landing onto the plateau
  const lastZ = (flights - 1) % 2 ? zB : zA;
  const topX = escarp(lastZ) - 8;
  g.style(S([0.27, 0.19, 0.1], M.BOARDS, 1));
  const xl = xAt(flights - 1);
  g.box((xl + topX) / 2, y1 - 0.1, lastZ + 1, Math.abs(xl - topX), 0.12, 1.5);
  d.style(DARKWOOD);
  for (const s of [0.28, 1.72]) fence(d, [[topX, y1, lastZ + s], [xl, y1, lastZ + s]], { h: 1.0, gap: 1.4 });
  route.push([topX, y1, lastZ + 1], [1166, ctx.h(1166, -104), -104], [1168, ctx.h(1168, -90), -90]);
  const path = new Path(ctx, route, { closed: false, smooth: false });
  stroll(life, ctx, WALKERS, path, 44, { speed: [0.35, 0.7], lane: 0.35, tints: JACKETS });

  // deck at the brink beside the fall
  const bx = 1170, bz = -88;
  const by = ctx.h(bx, bz) + 0.25;
  const t = ctx.detail(bx, bz);
  ctx.clear(bx, bz, 6, 6, 0);
  t.at(bx, by, bz, 0, () => {
    t.style(S([0.24, 0.17, 0.09], M.BOARDS, 1));
    t.box(0, -0.2, 0, 8, 0.2, 7);
    t.style(DARKWOOD);
    fence(t, [[-4, 0, -3.4], [4, 0, -3.4], [4, 0, 3.4], [-4, 0, 3.4]], { h: 1.1, gap: 1.1, rails: 3 });
    t.at(-2.6, 0, -2.4, 0.7, () => bench(t, 1.6));
  });
  for (let i = 0; i < 11; i++) {
    const x = bx + R.range(-3, 3.4), z = bz + R.range(-0.5, 3.0);
    life.person(ctx, R.pick(WALKERS), x, by, z, heading(1180 - x, -62 - z) + R.range(-0.4, 0.4), { act: R.pick([ACT.photo, ACT.idle, ACT.wave]), tint: R.pick(JACKETS) });
  }
  signBoard(ctx.detail(1226, -118), atlas.ring1, 1243, ctx.h(1243, -118) + 2.2, -118, 2.0, 0.43);
}

// ---- the geyser field -------------------------------------------------------------
function geyser(ctx, world, water, fx, life, atlas) {
  const { x, z } = GEYSER;
  const R = rng(87);
  const rim = ctx.h(x + 5.5, z);
  const level = rim - 0.16;
  ctx.clear(x, z, 17, 17, 0);
  water.pond(W, 'glacier', ovalPoints(x, z, 5.4, 5.4, 28, 0.06, 5), level);
  // dark vent seen through the water
  const g = ctx.geo(x, z), d = ctx.detail(x, z), m = ctx.micro(x, z);
  g.style(S([0.06, 0.1, 0.11], M.ROCK));
  g.lathe(x, level - 4.2, z, [[0.5, 0], [0.9, 1.6], [1.5, 2.8], [2.6, 3.5]], 18);
  // silica sinter: scalloped rims and rippled terraces
  for (let ring = 0; ring < 4; ring++) {
    const rr = 5.5 + ring * 1.7;
    const n = Math.round(rr * 7);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R.range(-0.05, 0.05);
      const k = rr + noise2(a * 3 + ring, ring) * 0.7;
      const px = x + Math.cos(a) * k, pz = z + Math.sin(a) * k;
      const warm = ring > 1 && R.chance(0.3);
      rock(ctx, px, pz, R.range(0.35, 0.75), warm ? [0.42, 0.2, 0.065] : [0.55 - ring * 0.07, 0.49 - ring * 0.07, 0.4 - ring * 0.07], { y: ctx.h(px, pz) - 0.04, sink: 0.3, squash: 0.24, kind: i % 2 ? 'rock' : 'rock2' });
    }
  }
  for (let i = 0; i < 420; i++) {
    const a = R() * TAU, k = 5.4 + R() ** 1.5 * 13;
    const px = x + Math.cos(a) * k, pz = z + Math.sin(a) * k;
    m.style(S(R.pick([[0.55, 0.5, 0.42], [0.4, 0.33, 0.24], [0.3, 0.14, 0.05], [0.18, 0.15, 0.12]]), M.ROCK));
    m.sphere(px, ctx.h(px, pz) + 0.01, pz, R.range(0.05, 0.19), R.range(0.02, 0.07), R.range(0.05, 0.16), 6, 4);
  }
  fx.add(W, 'geyserCore', x, level, z, { radius: 1.2 });
  fx.add(W, 'geyserDrops', x, level + 0.3, z, { radius: 1.6 });
  fx.add(W, 'geyserSteam', x, level + 3, z, { radius: 3 });
  fx.add(W, 'wisp', x, level + 0.1, z, { radius: 4.6, count: 44 });
  // rope barrier on short posts
  const posts = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    const px = x + Math.cos(a) * 13.2, pz = z + Math.sin(a) * 13.2;
    posts.push([px, ctx.h(px, pz), pz]);
  }
  for (let i = 0; i < posts.length; i++) {
    const a = posts[i], b = posts[(i + 1) % posts.length];
    d.style(DARKWOOD);
    d.cylinder(a[0], a[1] - 0.1, a[2], 0.055, 0.045, 0.85, 7);
    cable(d, [a[0], a[1] + 0.68, a[2]], [b[0], b[1] + 0.68, b[2]], 0.1, 0.018, S(C.rope, M.ROPE), 6);
  }
  for (const a of [0.4, 2.5, 4.4]) {
    const px = x + Math.cos(a) * 14, pz = z + Math.sin(a) * 14;
    const py = ctx.h(px, pz);
    d.at(px, py, pz, facing(Math.cos(a), Math.sin(a)), () => {
      d.style(DARKWOOD);
      d.box(-0.5, 0, 0, 0.07, 1.0, 0.07);
      d.box(0.5, 0, 0, 0.07, 1.0, 0.07);
      signBoard(d, atlas.geysir, 0, 1.15, 0.05, 1.5, 0.24);
    });
  }
  // the crowd waiting for the next burst
  for (let i = 0; i < 58; i++) {
    const a = R.range(-1.2, 4.2);
    const k = R.range(14.2, 19.5);
    const px = x + Math.cos(a) * k, pz = z + Math.sin(a) * k;
    life.person(ctx, R.pick(WALKERS), px, null, pz, heading(x - px, z - pz) + R.range(-0.25, 0.25), { act: R.pick([ACT.photo, ACT.photo, ACT.idle, ACT.wave]), tint: R.pick(JACKETS) });
  }
  stroll(life, ctx, WALKERS, new Path(ctx, ovalPoints(x, z, 22, 22, 18, 0.15, 9)), 16, { speed: [0.5, 1.1], lane: 1.2, tints: JACKETS });
  // side vents: little pots steaming
  for (const [px, pz, r] of [[1056, 12, 2.6], [1040, 62, 1.7], [1102, 74, 2.1], [1062, 82, 1.3], [1118, 6, 1.5], [1032, 28, 3.1]]) {
    const y = ctx.h(px, pz) + 0.06;
    ctx.clear(px, pz, r + 1.5, r + 1.5, 0);
    water.pond(W, 'onsen', ovalPoints(px, pz, r, r * 0.85, 16, 0.2, Math.floor(px)), y);
    for (let i = 0; i < r * 13; i++) {
      const a = (i / (r * 13)) * TAU;
      rock(ctx, px + Math.cos(a) * r * 1.06, pz + Math.sin(a) * r * 0.92, R.range(0.22, 0.5), R.chance(0.25) ? [0.4, 0.19, 0.06] : [0.48, 0.42, 0.34], { y: y - 0.02, squash: 0.35 });
    }
    fx.add(W, 'wisp', px, y, pz, { radius: r * 0.7, count: Math.round(r * 10) });
  }
  // boardwalk from the head of the stairs to the field
  const walk = [[1164, -102], [1146, -76], [1130, -40], [1108, 4], [1098, 20]];
  // where it crosses the stream the boards rise into a low footbridge on posts
  const deckY = (x, z) => {
    const n = fallRiver.near(x, z), h = ctx.h(x, z);
    return lerp(h, Math.max(h, n.y + 0.45), smooth(n.w * 0.5 + 9, n.w * 0.5 + 2, n.d));
  };
  const wp = new Path(ctx, walk, { closed: false, step: 1.2, y: deckY });
  const o = {}, o2 = {};
  for (let s = 0; s < wp.length - 0.6; s += 0.6) {
    wp.at(s, o);
    wp.at(s + 0.52, o2);
    const bd = ctx.detail(o.x, o.z);
    bd.style(S([0.28, 0.2, 0.11], M.BOARDS, 1));
    const nx = -o.hz * 0.95, nz = o.hx * 0.95;
    bd.quad([o.x + nx, o.y + 0.12, o.z + nz], [o2.x + nx, o2.y + 0.12, o2.z + nz], [o2.x - nx, o2.y + 0.12, o2.z - nz], [o.x - nx, o.y + 0.12, o.z - nz]);
    if (o.y - ctx.h(o.x, o.z) > 0.35 && Math.round(s / 0.6) % 3 === 0) {
      for (const k of [1, -1]) { bd.box(o.x + nx * k, ctx.h(o.x + nx * k, o.z + nz * k) - 0.3, o.z + nz * k, 0.14, o.y + 1.15 - ctx.h(o.x + nx * k, o.z + nz * k) + 0.3, 0.14); }
    }
  }
  stroll(life, ctx, WALKERS, new Path(ctx, walk, { closed: false, y: deckY, lift: 0.12 }), 26, { speed: [0.7, 1.3], lane: 0.6, tints: JACKETS });
}

// ---- moss, lava and stone on the open ground ---------------------------------------
function wilds(ctx, life) {
  const R = rng(4242);
  const T = ctx.terrain;
  const busy = (x, z) => {
    if (Math.hypot(x - GEYSER.x, z - GEYSER.z) < 23) return true;
    if (Math.hypot(x - CHURCH.x, z - CHURCH.z) < 22) return true;
    if (Math.hypot(x - TURF_FARM.x, z - TURF_FARM.z) < 30) return true;
    if (Math.hypot(x - FARM2.x, z - FARM2.z) < 26) return true;
    if (Math.hypot(x - 1205, z - FALL.z) < 30) return true;
    if (ringRoad.near(x, z).d < 6 || geyserPath.near(x, z).d < 2.4) return true;
    if (x > HARBOUR.x - 70 && x < HARBOUR.x + 45 && z > HARBOUR.z - 70) return true;
    for (const t of farmTracks) if (t.near(x, z).d < 2.6) return true;
    const a = fallRiver.near(x, z);
    if (a.d < a.w * 0.5 + 1.5) return true;
    const b = lowRiver.near(x, z);
    if (b.d < b.w * 0.5 + 1.5) return true;
    return false;
  };
  // moss cushions over the lava, and bare blocks where it breaks through
  scatter(ctx, { x0: 90, x1: 1500, spacing: 6.2, seed: 21 }, (x, z) => {
    const moss = T.material(W, x, z, I.moss), lava = T.material(W, x, z, I.lava);
    if (moss + lava < 0.25 || T.material(W, x, z, I.snow) > 0.25 || busy(x, z)) return;
    if (R() > moss * 0.9 + lava * 0.7) return;
    const green = moss > lava && R() < 0.82;
    const tint = green ? (noise2(x * 0.03, z * 0.03) > 0.1 ? [0.15, 0.17, 0.028] : [0.09, 0.135, 0.024]) : [0.052, 0.048, 0.046];
    rock(ctx, x, z, R.range(0.45, green ? 1.9 : 1.5), tint, { kind: green ? 'mossrock' : 'rock2', sink: 0.75, squash: green ? 0.62 : 0.8 });
  });
  // wind-combed grass, scrub and heather
  scatter(ctx, { x0: 300, x1: 2000, spacing: 3.9, seed: 22 }, (x, z) => {
    const gr = T.grassAt(W, x, z);
    if (gr < 0.35 || R() > gr * 0.6 || busy(x, z)) return;
    const near = x > 950 && x < 1560;
    if (!near && R() < 0.55) return;
    const u = R();
    ctx.add(u < 0.8 ? 'tuft' : u < 0.9 ? 'scrub' : u < 0.97 ? 'drybush' : 'flowers', x, null, z, R() * TAU, R.range(0.35, 0.8));
  });
  // stones heaved out of the turf, and drifts of cotton grass
  scatter(ctx, { x0: 420, x1: 1900, spacing: 9.5, seed: 26 }, (x, z) => {
    if (T.grassAt(W, x, z) < 0.4 || R() > 0.22 || busy(x, z)) return;
    rock(ctx, x, z, R.range(0.25, R() < 0.06 ? 2.2 : 0.95), R() < 0.5 ? [0.1, 0.12, 0.035] : [0.1, 0.092, 0.084], { kind: R() < 0.5 ? 'mossrock' : 'rock2', sink: 0.55 });
  });
  scatter(ctx, { x0: 500, x1: 1850, spacing: 1.7, seed: 27 }, (x, z) => {
    if (noise2(x * 0.034 + 7.3, z * 0.034) < 0.42 || T.grassAt(W, x, z) < 0.45 || R() > 0.45 || busy(x, z)) return;
    ctx.add('flowers', x, null, z, R() * TAU, R.range(0.3, 0.55), [2.4, 2.4, 2.2]);
  });
  // sheep scattered over every pasture, mostly in threes
  for (let tries = 0, n = 0; tries < 1500 && n < 120; tries++) {
    const x = R.range(420, 1950), z = R.range(-700, 700);
    if (ctx.world.edgeDistance(x, z) < 12 || T.grassAt(W, x, z) < 0.5 || T.material(W, x, z, I.snow) > 0.2 || busy(x, z)) continue;
    n++;
    const yaw = R() * TAU;
    for (let i = 0, m = R.int(2, 5); i < m; i++) {
      const px = x + R.range(-5, 5), pz = z + R.range(-5, 5);
      life.animal(ctx, 'sheep', px, null, pz, yaw + R.range(-1.2, 1.2), { act: R() < 0.75 ? AACT.graze : AACT.lie, scale: i === m - 1 && R() < 0.5 ? 0.55 : R.range(0.9, 1.05) });
    }
  }
  // dwarf birch in sheltered hollows
  scatter(ctx, { x0: 1190, x1: 1540, spacing: 15, seed: 23 }, (x, z) => {
    if (busy(x, z) || T.grassAt(W, x, z) < 0.55 || noise2(x * 0.016, z * 0.016) < 0.18) return;
    for (let i = 0; i < 4; i++) {
      const px = x + R.range(-5, 5), pz = z + R.range(-5, 5);
      ctx.add(R.chance(0.5) ? 'birch' : 'bush', px, null, pz, R() * TAU, R.range(0.3, 0.62));
    }
  });
  // river stones
  for (const line of [fallRiver, lowRiver]) {
    const o = {};
    for (let s = 0; s < line.length; s += 2.1) {
      line.at(s, o);
      for (const side of [-1, 1]) {
        if (R() > 0.6) continue;
        const k = o.w * 0.5 + R.range(-0.8, 2.6);
        const x = o.x - o.tz * side * k, z = o.z + o.tx * side * k;
        if (ctx.world.edgeDistance(x, z) < 2 || ringRoad.near(x, z).d < 5.5) continue;
        rock(ctx, x, z, R.range(0.18, 1.05), R.chance(0.4) ? [0.09, 0.12, 0.03] : [0.075, 0.07, 0.066], { kind: R.chance(0.4) ? 'mossrock' : 'rock' });
      }
    }
  }
  // erratics and frost-shattered stone on the high ground
  scatter(ctx, { x0: 60, x1: 1100, spacing: 21, seed: 24 }, (x, z) => {
    if (R() < 0.4 && !busy(x, z)) rock(ctx, x, z, R.range(0.8, 3.6), [0.06, 0.056, 0.055], { kind: 'rock2', sink: 0.65 });
  });
  scatter(ctx, { x0: 1550, x1: 2180, spacing: 17, seed: 25 }, (x, z) => {
    if (T.material(W, x, z, I.basalt) + T.material(W, x, z, I.gravel) > 0.3 && R() < 0.55) rock(ctx, x, z, R.range(0.5, 2.8), [0.05, 0.048, 0.05], { sink: 0.65 });
  });
  // cairns marking the old ways
  const cairn = (x, z) => {
    if (ctx.world.edgeDistance(x, z) < 3) return;
    let y = ctx.h(x, z) - 0.05;
    let r = R.range(0.42, 0.6);
    for (let i = 0; i < 6; i++) {
      rock(ctx, x + R.range(-0.06, 0.06), z + R.range(-0.06, 0.06), r, [0.1, 0.095, 0.085], { y: y + r * 0.34, sink: 0.12, squash: 0.62, kind: i % 2 ? 'rock' : 'rock2' });
      y += r * 0.55;
      r *= 0.8;
    }
  };
  const o = {};
  for (let s = 6; s < geyserPath.length; s += 17) {
    geyserPath.at(s, o);
    if (o.x < 1170) cairn(o.x - o.tz * 3.2, o.z + o.tx * 3.2);
  }
  for (let s = 30; s < fallRiver.length; s += 41) {
    fallRiver.at(s, o);
    cairn(o.x - o.tz * (o.w * 0.5 + 7), o.z + o.tx * (o.w * 0.5 + 7));
  }
  for (let i = 0; i < 40; i++) {
    const x = R.range(930, 1150), z = R.range(-250, 260);
    if (!busy(x, z)) cairn(x, z);
  }
}

function lupins(ctx, life) {
  const R = rng(646);
  const fields = [[1352, -156, 34, 26], [1332, -236, 24, 30], [1424, -66, 40, 30], [1372, 66, 34, 40], [1446, -232, 42, 30], [1240, -216, 30, 46], [1130, 70, 30, 26], [1348, 226, 22, 36]];
  for (const [cx, cz, rx, rz] of fields) {
    const n = Math.round(rx * rz * 1.55);
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, k = Math.sqrt(R());
      const x = cx + Math.cos(a) * rx * k, z = cz + Math.sin(a) * rz * k;
      if (ringRoad.near(x, z).d < 5.5 || ctx.world.edgeDistance(x, z) < 2) continue;
      const b = lowRiver.near(x, z);
      if (b.d < b.w * 0.5 + 1) continue;
      if (Math.hypot(x - CHURCH.x, z - CHURCH.z) < 17 || Math.hypot(x - TURF_FARM.x, z - TURF_FARM.z) < 26 || Math.hypot(x - FARM2.x, z - FARM2.z) < 22) continue;
      let t = false;
      for (const f of farmTracks) if (f.near(x, z).d < 2) t = true;
      if (!t) ctx.add('lupin', x, null, z, R() * TAU, R.range(0.55, 1.15));
    }
  }
  // photographers wading into the blue
  for (const [x, z] of [[1352, -150], [1358, -163], [1420, -70], [1370, 62], [1330, -232]]) crowd(life, ctx, x, z, 4, 4, 3);
}

// ---- the church ------------------------------------------------------------------
function church(ctx, life) {
  const { x, z } = CHURCH;
  const y = ctx.h(x, z);
  const yaw = facing(-1, 0.12);
  const g = ctx.geo(x, z), d = ctx.detail(x, z), m = ctx.micro(x, z);
  const R = rng(1873);
  ctx.block(x, z, 4.2, 6.4, yaw, y + 9);
  ctx.clear(x, z, 6, 10, yaw);
  g.at(x, y, z, yaw, () => {
    walls(g, 6.2, 3.5, 9.6, WHITEWOOD, { plinth: [0.2, 0.19, 0.18] });
    // gable ends and steep red roof, ridge running front to back
    g.style(WHITEWOOD);
    for (const [zz, s] of [[4.8, 1], [-4.8, -1]]) g.triangle([-3.1 * s, 3.5, zz], [3.1 * s, 3.5, zz], [0, 6.35, zz]);
    g.at(0, 0, 0, Math.PI / 2, () => gableRoof(g, 9.6, 6.2, 3.5, 2.85, 0.34, REDROOF));
    // bell tower over the door, with a four-sided spire
    g.style(WHITEWOOD);
    g.box(0, 0, 5.5, 2.5, 7.4, 2.5, 'y');
    g.style(S([0.7, 0.69, 0.65], M.PAINT, 0.4));
    g.box(0, 7.3, 5.5, 2.85, 0.16, 2.85);
    g.at(0, 0, 5.5, Math.PI / 4, () => {
      g.style(REDROOF);
      g.lathe(0, 7.42, 0, [[2.05, 0], [1.3, 0.95], [0.05, 4.2]], 4, { smooth: false });
    });
    g.style(S(C.white, M.PAINT, 0.3));
    g.box(0, 11.55, 5.5, 0.09, 1.1, 0.09);
    g.box(0, 12.2, 5.5, 0.62, 0.09, 0.09);
  });
  d.at(x, y, z, yaw, () => {
    doorAt(d, 0, 6.76, 1.35, 2.45, { color: [0.3, 0.024, 0.016], frame: C.white });
    windowAt(d, 0, 4.4, 6.76, 0.8, 1.1, { frame: C.white });
    // louvred belfry openings
    for (const [r, off] of [[0, 6.77], [Math.PI / 2, 1.27], [-Math.PI / 2, 1.27]]) {
      d.at(0, 0, r === 0 ? 0 : 5.5, r, () => {
        d.style(S([0.05, 0.05, 0.055], M.BOARDS, 1));
        d.box(0, 5.9, off, 0.7, 0.9, 0.03);
      });
    }
    for (const s of [-1, 1]) {
      d.at(0, 0, 0, s * Math.PI / 2, () => {
        for (const k of [-2.9, 0, 2.9]) {
          windowAt(d, k, 1.95, 3.1, 0.92, 1.7, { frame: C.white, lit: 0.25 });
          d.style(S(C.white, M.PAINT, 0.3));
          d.lathe(k, 2.8, 3.12, [[0.5, 0], [0.43, 0.2], [0.24, 0.36], [0.01, 0.42]], 12, { a0: 0, a1: Math.PI });
        }
      });
    }
  });
  // white picket fence, gate facing the road, and the old graves behind
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const local = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  const at = (u, v) => { const [px, pz] = local(u, v); return [px, ctx.h(px, pz), pz]; };
  const white = S(C.white, M.PAINT, 0.35);
  fence(d, [at(1.2, 13), at(11, 13), at(11, -12), at(-11, -12), at(-11, 13), at(-1.2, 13)], { h: 0.95, gap: 1.5, style: white, rails: 2, picket: 0.16 });
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 9; i++) {
      const u = -9.4 + i * 2.35 + R.range(-0.3, 0.3), v = -7 - row * 1.8;
      if (R() < 0.15) continue;
      const [px, py, pz] = at(u, v);
      m.at(px, py, pz, yaw + R.range(-0.1, 0.1), () => {
        if (R() < 0.55) {
          m.style(white);
          m.box(0, -0.05, 0, 0.1, 0.95, 0.07);
          m.box(0, 0.58, 0, 0.5, 0.09, 0.07);
        } else {
          m.style(S([0.24, 0.23, 0.22], M.ROCK, 0.5));
          m.rbox(0, -0.05, 0, 0.55, R.range(0.55, 0.9), 0.14, 0.06);
        }
        m.style(S(R.pick([[0.6, 0.05, 0.1], [0.75, 0.6, 0.1], [0.5, 0.5, 0.6]]), M.PLAIN, 0.7));
        for (let k = 0; k < 6; k++) m.sphere(R.range(-0.2, 0.2), 0.08, 0.25 + R.range(0, 0.2), 0.035, 0.035, 0.035, 5, 3);
      });
    }
  }
  for (let i = 0; i < 9; i++) {
    const [px, pz] = local(R.range(-6, 6), R.range(8, 15));
    life.person(ctx, R.pick(WALKERS), px, null, pz, heading(x - px, z - pz) + R.range(-0.5, 0.5), { act: R.pick([ACT.idle, ACT.photo]), tint: R.pick(JACKETS) });
  }
}

// ---- farms -------------------------------------------------------------------------
function flag(g) {
  g.style(S(C.white, M.PAINT, 0.4));
  g.cylinder(0, 0, 0, 0.07, 0.045, 7.5, 8);
  const us = [0.07, 0.33, 0.6, 0.71, 0.94, 1.05, 1.34, 1.63, 1.92, 2.2];
  const vs = [0, 0.55, 0.66, 0.89, 1.0, 1.55];
  for (let i = 0; i < us.length - 1; i++) {
    for (let j = 0; j < vs.length - 1; j++) {
      const u = (us[i] + us[i + 1]) / 2, v = (vs[j] + vs[j + 1]) / 2;
      const red = (u > 0.71 && u < 0.94) || (v > 0.66 && v < 0.89);
      const white = (u > 0.6 && u < 1.05) || (v > 0.55 && v < 1.0);
      const col = red ? [0.6, 0.02, 0.015] : white ? [0.75, 0.75, 0.72] : [0.012, 0.07, 0.3];
      const z0 = Math.sin(us[i] * 3.1) * 0.12 * us[i] * 0.5, z1 = Math.sin(us[i + 1] * 3.1) * 0.12 * us[i + 1] * 0.5;
      g.style(S(col, M.FABRIC));
      g.card([us[i], 5.8 + vs[j], z0], [us[i + 1], 5.8 + vs[j], z1], [us[i + 1], 5.8 + vs[j + 1], z1], [us[i], 5.8 + vs[j + 1], z0]);
    }
  }
}

function turfFarm(ctx, life) {
  const { x, z } = TURF_FARM;
  const R = rng(912);
  const yaw = facing(-1, 0.28);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const local = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  const paints = [[0.55, 0.045, 0.025], [0.72, 0.7, 0.64], [0.04, 0.14, 0.1], [0.6, 0.04, 0.025], [0.07, 0.07, 0.08]];
  for (let i = 0; i < 5; i++) {
    const [px, pz] = local((i - 2) * 6.4, i % 2 ? -0.8 : 0);
    const y = ctx.h(px, pz);
    const g = ctx.geo(px, pz), d = ctx.detail(px, pz);
    const w = i === 2 ? 5.6 : 4.8, dep = i === 2 ? 9.5 : 8, wall = 2.1, rise = i === 2 ? 2.7 : 2.25;
    ctx.block(px, pz, w / 2 + 0.7, dep / 2, yaw, y + wall + rise);
    ctx.clear(px, pz, w / 2 + 1, dep / 2 + 1, yaw);
    g.at(px, y, pz, yaw, () => {
      // thick sod walls on a stone footing
      g.style(S([0.13, 0.1, 0.05], M.TURF));
      for (const side of [-1, 1]) g.box(side * (w / 2 + 0.28), 0.5, -0.1, 0.75, wall - 0.5, dep - 0.2, 'y');
      g.style(S([0.17, 0.16, 0.15], M.ROCK, 0.45));
      for (const side of [-1, 1]) g.rbox(side * (w / 2 + 0.3), -0.2, 0, 0.9, 0.85, dep + 0.1, 0.22);
      g.rbox(0, -0.3, -dep / 2, w + 1.4, wall + 0.3, 0.6, 0.2);
      // painted timber front
      g.style(S(paints[i], M.BOARDS, 1));
      g.box(0, 0, dep / 2 - 0.15, w, wall, 0.2, 'y');
      g.triangle([-w / 2, wall, dep / 2 - 0.05], [w / 2, wall, dep / 2 - 0.05], [0, wall + rise - 0.12, dep / 2 - 0.05]);
      g.style(S([0.14, 0.185, 0.036], M.TURF));
      g.at(0, 0, -0.1, Math.PI / 2, () => gableRoof(g, dep - 0.2, w + 0.7, wall, rise, 0.4, S([0.14, 0.185, 0.036], M.TURF), { thick: 0.34 }));
    });
    d.at(px, y, pz, yaw, () => {
      doorAt(d, i % 2 ? -0.9 : 0, dep / 2 - 0.05, 0.95, 1.9, { color: i === 1 ? [0.5, 0.04, 0.02] : [0.18, 0.1, 0.05], frame: C.white });
      for (const side of i % 2 ? [0.9] : [-1.6, 1.6]) windowAt(d, side, 1.35, dep / 2 - 0.05, 0.72, 0.8, { frame: C.white, lit: R.chance(0.4) ? 0.5 : 0 });
      windowAt(d, 0, wall + rise * 0.42, dep / 2 - 0.05, 0.62, 0.66, { frame: C.white });
      d.style(S(C.white, M.PAINT, 0.3));
      for (const side of [-1, 1]) d.tube([[side * (w / 2 + 0.35), wall - 0.12, dep / 2 + 0.34], [0, wall + rise + 0.06, dep / 2 + 0.34]], 0.07, 5);
      if (i === 2) {
        d.style(S([0.14, 0.13, 0.12], M.ROCK));
        d.box(1.2, wall + rise * 0.5, -2.2, 0.65, 1.7, 0.65);
      }
    });
    // living grass on the roof
    for (let k = 0; k < 150; k++) {
      const u = R.range(-1, 1) * (w / 2 + 0.55), v = R.range(-dep / 2, dep / 2 - 0.2) - 0.1;
      const hy = wall + rise * (1 - Math.abs(u) / (w / 2 + 0.35));
      const cc = Math.cos(yaw), ss = Math.sin(yaw);
      ctx.add('tuft', px + cc * u + ss * v, y + Math.max(wall - 0.35, hy) - 0.06, pz - ss * u + cc * v, R() * TAU, R.range(0.16, 0.34));
    }
  }
  const d = ctx.detail(x, z);
  dryWall(ctx, [[-19, 11], [-19, -9], [19, -9], [19, 11], [4, 12]].map(([u, v]) => local(u, v)), { h: 0.95 });
  { const [px, pz] = local(11, 9); d.at(px, ctx.h(px, pz), pz, 0.6, () => flag(d)); }
  for (const [u, v] of [[-8, 8], [-6.5, 8.4], [7, 7.2]]) {
    const [px, pz] = local(u, v);
    d.at(px, ctx.h(px, pz), pz, yaw + R.range(-0.2, 0.2), () => bench(d, 1.6));
  }
  for (let i = 0; i < 16; i++) {
    const [px, pz] = local(R.range(-15, 15), R.range(5.5, 10));
    life.person(ctx, R.pick(WALKERS), px, null, pz, R() * TAU, { act: R.pick([ACT.idle, ACT.photo, ACT.idle]), tint: R.pick(JACKETS) });
  }
  const lap = [local(-16, 6.5), local(0, 8), local(16, 6.5), local(15, 10), local(-14, 10)];
  stroll(life, ctx, WALKERS, new Path(ctx, lap), 8, { speed: [0.5, 1.0], tints: JACKETS });
}

function hayBale(g, wrapped) {
  g.style(wrapped ? S([0.74, 0.75, 0.72], M.PLAIN, 0.35) : S([0.45, 0.33, 0.1], M.THATCH));
  g.at(0, 0.62, 0, 0, () => g.cylinder(0, -0.6, 0, 0.64, 0.64, 1.2, 18, true), 1, Math.PI / 2, 0);
}

function farm2(ctx, life) {
  const { x, z } = FARM2;
  const R = rng(5150);
  const yaw = facing(-1, -0.2);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const local = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  // two-storey house
  {
    const [px, pz] = local(-7, -2);
    ctx.block(px, pz, 5.2, 4, yaw, y + 8.4);
    ctx.clear(px, pz, 7, 6, yaw);
    g.at(px, y, pz, yaw, () => {
      walls(g, 10, 5.2, 7.4, S([0.72, 0.71, 0.66], M.PLASTER), { plinth: [0.2, 0.19, 0.18] });
      g.style(S([0.72, 0.71, 0.66], M.PLASTER));
      for (const [xx, sg] of [[5, 1], [-5, -1]]) g.triangle([xx, 5.2, 3.7 * sg], [xx, 5.2, -3.7 * sg], [xx, 7.9, 0]);
      gableRoof(g, 10, 7.4, 5.2, 2.7, 0.4, REDROOF);
      g.style(S([0.1, 0.1, 0.1], M.CONCRETE));
      g.box(2.8, 6.4, -1.2, 0.7, 2.2, 0.7);
    });
    d.at(px, y, pz, yaw, () => {
      doorAt(d, -0.6, 3.7, 1.1, 2.2, { color: [0.02, 0.14, 0.3], frame: C.white });
      for (const [wx, wy] of [[-3.6, 1.5], [2.0, 1.5], [3.9, 1.5], [-3.6, 3.9], [-0.9, 3.9], [2.0, 3.9], [3.9, 3.9]]) windowAt(d, wx, wy, 3.7, 1.05, 1.2, { frame: C.white, lit: R.chance(0.35) ? 0.55 : 0 });
      d.at(0, 0, 0, Math.PI, () => { for (const wx of [-3, 0, 3]) windowAt(d, wx, 3.9, 3.7, 1.0, 1.15, { frame: C.white }); });
    });
  }
  // barn
  {
    const [px, pz] = local(8, -6);
    ctx.block(px, pz, 5.6, 6.2, yaw, y + 7);
    ctx.clear(px, pz, 7, 8, yaw);
    g.at(px, y, pz, yaw, () => {
      walls(g, 10.4, 3.8, 12, S([0.4, 0.04, 0.025], M.CORRUGATED), { plinth: [0.3, 0.29, 0.27] });
      g.style(S([0.4, 0.04, 0.025], M.CORRUGATED));
      for (const [zz, sg] of [[6, 1], [-6, -1]]) g.triangle([-5.2 * sg, 3.8, zz], [5.2 * sg, 3.8, zz], [0, 6.3, zz]);
      g.at(0, 0, 0, Math.PI / 2, () => gableRoof(g, 12, 10.4, 3.8, 2.5, 0.35, GREYROOF));
    });
    d.at(px, y, pz, yaw, () => {
      d.style(S([0.62, 0.6, 0.56], M.BOARDS, 1));
      d.box(0, 0, 6.02, 3.6, 3.0, 0.08);
      d.style(S([0.18, 0.05, 0.03], M.WOOD));
      for (const sg of [-1, 1]) d.tube([[sg * 1.75, 0.1, 6.09], [-sg * 0.05, 2.95, 6.09]], 0.07, 4);
    });
  }
  // wrapped bales, tractor, trough and washing
  for (let i = 0; i < 26; i++) {
    const [px, pz] = local(17 + (i % 3) * 1.45, -8 + Math.floor(i / 3) * 1.35);
    d.at(px, ctx.h(px, pz), pz, yaw + R.range(-0.06, 0.06), () => hayBale(d, true));
    if (i % 5 === 0) d.at(px, ctx.h(px, pz) + 1.18, pz, yaw, () => hayBale(d, true));
  }
  // bales left out in the cut meadow
  for (let i = 0; i < 40; i++) {
    const px = 1420 + R.range(-30, 36), pz = -190 + R.range(-18, 22);
    if (Math.hypot(px - x, pz - z) < 24 || Math.hypot(px - CHURCH.x, pz - CHURCH.z) < 20) continue;
    d.at(px, ctx.h(px, pz), pz, R() * TAU, () => hayBale(d, R.chance(0.7)));
  }
  { const [px, pz] = local(2, 7); life.vehicle(ctx, 'farmtractor', px, ctx.h(px, pz), pz, heading(0.4, 1), { tint: [0.65, 0.06, 0.02] }); }
  { const [px, pz] = local(-14, 7); life.vehicle(ctx, 'suv', px, ctx.h(px, pz), pz, heading(1, 0.2), { tint: [0.1, 0.2, 0.34] }); }
  { const [px, pz] = local(-9, 7.4); life.vehicle(ctx, 'hatch', px, ctx.h(px, pz), pz, heading(1, 0.1), { tint: [0.7, 0.7, 0.68] }); }
  {
    const a = local(-14, 4), b = local(-2.5, 4.4);
    d.style(S(C.steel, M.METAL));
    for (const p of [a, b]) d.cylinder(p[0], ctx.h(p[0], p[1]), p[1], 0.05, 0.05, 2.0, 6);
    for (let k = 0; k < 7; k++) {
      const t = (k + 0.5) / 7;
      const px = lerp(a[0], b[0], t), pz = lerp(a[1], b[1], t);
      const yy = ctx.h(px, pz) + 1.9 - 0.12 * 4 * t * (1 - t);
      d.style(S(R.pick([[0.7, 0.7, 0.68], [0.1, 0.2, 0.45], [0.55, 0.06, 0.05], [0.75, 0.5, 0.1]]), M.FABRIC));
      const ex = (b[0] - a[0]) / 22, ez = (b[1] - a[1]) / 22;
      const i0 = d.count;
      d.card([px - ex, yy - R.range(0.5, 0.9), pz - ez], [px + ex, yy - 0.7, pz + ez], [px + ex, yy, pz + ez], [px - ex, yy, pz - ez]);
      for (const q of [0, 1, 4, 5]) d.mat[(i0 + q) * 4 + 3] = 0.12;
    }
    cable(d, [a[0], ctx.h(a[0], a[1]) + 1.9, a[1]], [b[0], ctx.h(b[0], b[1]) + 1.9, b[1]], 0.12, 0.008);
  }
  // farmer, family, dog-walkers
  for (let i = 0; i < 8; i++) {
    const [px, pz] = local(R.range(-13, 14), R.range(3, 9));
    life.person(ctx, R.pick(['man', 'woman', 'man']), px, null, pz, R() * TAU, { act: R.pick([ACT.idle, ACT.work, ACT.carry]), tint: R.pick(JACKETS) });
  }
  // paddock of horses behind the house
  const paddock = [[1472, -128], [1512, -132], [1518, -96], [1480, -88], [1470, -108]];
  fence(d, paddock.concat([paddock[0]]).map(([px, pz]) => [px, ctx.h(px, pz), pz]), { h: 1.15, gap: 2.1, rails: 3 });
  const coats = [[1, 1, 1], [1.9, 1.7, 1.1], [0.4, 0.4, 0.45], [2.8, 3.6, 4.6], [1.35, 1.6, 1.5], [0.7, 0.6, 0.55]];
  for (let i = 0; i < 18; i++) {
    life.animal(ctx, 'horse', 1495 + R.range(-18, 17), null, -110 + R.range(-17, 15), R() * TAU, { act: R.pick([AACT.graze, AACT.graze, AACT.idle]), scale: R.range(0.84, 0.95), tint: R.pick(coats) });
  }
}

// ---- flocks and riders -------------------------------------------------------------
function flocks(ctx, life) {
  const R = rng(777);
  const wool = [[1, 1, 1], [1, 1, 1], [1.05, 1.02, 0.98], [0.45, 0.33, 0.25], [0.12, 0.11, 0.11]];
  const spots = [[1250, -250, 38], [1362, -110, 24], [1420, 30, 34], [1256, 100, 20], [1244, 200, 18], [1470, -220, 40], [1090, -110, 40], [1010, 100, 52], [940, -230, 60], [1400, -300, 40], [1240, -340, 34], [1130, 200, 45]];
  for (const [cx, cz, rr] of spots) {
    for (let i = 0; i < 17; i++) {
      const a = R() * TAU, k = Math.sqrt(R()) * rr;
      const x = cx + Math.cos(a) * k, z = cz + Math.sin(a) * k;
      if (ringRoad.near(x, z).d < 6 || ctx.world.edgeDistance(x, z) < 3) continue;
      const b = lowRiver.near(x, z);
      if (b.d < b.w * 0.5 + 2) continue;
      life.animal(ctx, 'sheep', x, null, z, R() * TAU, { act: R.pick([AACT.graze, AACT.graze, AACT.graze, AACT.idle, AACT.lie]), tint: R.pick(wool), scale: i % 5 === 0 ? 0.65 : 1 });
    }
  }
  // a herd running free in the meadow
  const run = new Path(ctx, ovalPoints(1303, 172, 22, 40, 14, 0.18, 12));
  for (let i = 0; i < 9; i++) {
    life.walk(ctx, 'horse', run, { category: 'a', speed: 6.2, offset: i * 3.4 + R.range(-0.8, 0.8), lane: R.range(-4, 4), act: AACT.run, scale: R.range(0.82, 0.93), tint: R.pick([[1, 1, 1], [0.45, 0.4, 0.42], [1.9, 1.7, 1.1], [2.8, 3.4, 4.2]]) });
  }
  // a riding party at a walk along the farm track and back
  const ride = new Path(ctx, [[1318, -230], [1362, -246], [1390, -226], [1378, -170], [1352, -128], [1330, -150], [1322, -200]]);
  const o = {};
  for (let i = 0; i < 7; i++) {
    const off = i * 4.2, speed = 1.4, sc = R.range(0.86, 0.93);
    life.walk(ctx, 'horse', ride, { category: 'a', speed, offset: off, scale: sc, tint: R.pick([[1, 1, 1], [0.4, 0.38, 0.4], [1.8, 1.6, 1.0]]) });
    life.custom(ctx, 'p', i % 2 ? 'hiker' : 'woman', (t, out) => {
      ride.at(off + speed * t, o);
      out.x = o.x - o.hx * 0.05;
      out.z = o.z - o.hz * 0.05;
      out.y = o.y + 1.34 * sc - 0.44 + Math.abs(Math.sin((off + speed * t) * 3.4)) * 0.035;
      out.yaw = o.yaw;
    }, { act: ACT.sit, tint: JACKETS[i % JACKETS.length] });
  }
}

// ---- ring road, camper vans and the campsite -----------------------------------------
function road(ctx, life, atlas) {
  const R = rng(1001);
  const o = {}, o2 = {};
  const hw = 3.4;
  const tar = S([0.05, 0.05, 0.055], M.ASPHALT, hw / 20);
  const end = ringRoad.length;
  for (let s = 0; s < end - 0.1; s += 3) {
    ringRoad.at(s, o);
    ringRoad.at(Math.min(end, s + 3), o2);
    if (ctx.world.edgeDistance(o.x, o.z) < 5) continue;
    const g = ctx.geo(o.x, o.z);
    const l = [o.x - o.tz * hw, o.z + o.tx * hw], r = [o.x + o.tz * hw, o.z - o.tx * hw];
    const l2 = [o2.x - o2.tz * hw, o2.z + o2.tx * hw], r2 = [o2.x + o2.tz * hw, o2.z - o2.tx * hw];
    g.style(tar);
    g.quad([l[0], 8.68, l[1]], [l2[0], 8.68, l2[1]], [r2[0], 8.68, r2[1]], [r[0], 8.68, r[1]], [[-hw, s], [-hw, s + 3], [hw, s + 3], [hw, s]]);
    // yellow-capped marker posts
    if (Math.round(s / 3) % 8 === 0) {
      const d = ctx.detail(o.x, o.z);
      for (const sg of [-1, 1]) {
        const x = o.x - o.tz * sg * (hw + 0.7), z = o.z + o.tx * sg * (hw + 0.7);
        const y = ctx.h(x, z);
        d.style(S([0.05, 0.05, 0.05], M.PAINT, 0.4));
        d.box(x, y - 0.1, z, 0.11, 1.0, 0.11);
        d.style(S([0.9, 0.6, 0.02], M.PAINT, 0.3, 0.3));
        d.box(x, y + 0.9, z, 0.13, 0.22, 0.13);
      }
    }
    // the single-lane bridge where the river passes under
    const rv = lowRiver.near(o.x, o.z);
    if (rv.d < rv.w * 0.5 + 2.5) {
      const d = ctx.detail(o.x, o.z);
      for (const [a, b] of [[l, l2], [r, r2]]) {
        d.style(S([0.4, 0.39, 0.37], M.CONCRETE));
        d.quad([a[0], 4.2, a[1]], [b[0], 4.2, b[1]], [b[0], 8.75, b[1]], [a[0], 8.75, a[1]]);
        d.quad([b[0], 4.2, b[1]], [a[0], 4.2, a[1]], [a[0], 8.75, a[1]], [b[0], 8.75, b[1]]);
        fence(d, [[a[0], 8.68, a[1]], [b[0], 8.68, b[1]]], { h: 1.0, gap: 1.5, style: S([0.7, 0.68, 0.62], M.PAINT, 0.4) });
      }
    }
  }
  const loop = new Path(ctx, streetLoop(linePoints(ringRoad, 16, 8, end - 24), 1.65), { y: 8.7, step: 0.8 });
  const kinds = ['hatch', 'suv', 'camper', 'car', 'suv', 'hatch', 'camper', 'bus', 'suv', 'car', 'rv', 'hatch', 'suv'];
  kinds.forEach((kind, i) => {
    const tint = kind === 'bus' ? [0.02, 0.16, 0.4] : R.pick([[0.76, 0.76, 0.74], [0.5, 0.03, 0.02], [0.03, 0.1, 0.26], [0.12, 0.14, 0.15], [0.7, 0.42, 0.02], [0.05, 0.24, 0.2]]);
    life.drive(ctx, kind, loop, { speed: 11, offset: (i / kinds.length) * loop.length + R.range(-12, 12), tint });
  });
  for (let i = 0; i < 4; i++) {
    life.drive(ctx, 'bike', loop, { speed: 4.2, offset: 300 + i * 4.2, lane: 1.0, tint: [0.4, 0.05, 0.02], riders: [{ kind: 'hiker', x: -0.1, y: 0, z: 0, act: ACT.cycle, tint: JACKETS[i] }] });
  }
  // signs
  for (const s of [60, 420, 760]) {
    ringRoad.at(s, o);
    const x = o.x - o.tz * 6, z = o.z + o.tx * 6;
    const y = ctx.h(x, z);
    const d = ctx.detail(x, z);
    d.at(x, y, z, facing(-o.tx, -o.tz), () => {
      d.style(S(C.steel, M.METAL));
      for (const sg of [-0.8, 0.8]) d.cylinder(sg, 0, 0, 0.05, 0.05, 2.0, 6);
      signBoard(d, atlas.ring1, 0, 2.3, 0.06, 2.4, 0.52, { back: C.white });
    });
  }
  // campsite: vans, tents, picnic tables
  const cx = 1232, cz = 176;
  const d = ctx.detail(cx, cz);
  ctx.clear(cx, cz, 18, 30, 0);
  for (let i = 0; i < 6; i++) {
    const x = cx - 8 + (i % 2) * 2, z = cz - 22 + i * 8.6;
    life.vehicle(ctx, i % 3 === 2 ? 'rv' : 'camper', x, ctx.h(x, z), z, heading(1, R.range(-0.25, 0.25)), { tint: R.pick([[0.76, 0.76, 0.72], [0.55, 0.2, 0.03], [0.08, 0.3, 0.32], [0.6, 0.55, 0.4]]) });
  }
  for (let i = 0; i < 12; i++) {
    const x = cx + 4 + (i % 3) * 6 + R.range(-1, 1), z = cz - 24 + Math.floor(i / 3) * 13 + R.range(-2, 2);
    const y = ctx.h(x, z);
    const col = R.pick([[0.7, 0.2, 0.01], [0.02, 0.18, 0.45], [0.05, 0.34, 0.1], [0.65, 0.02, 0.03], [0.75, 0.55, 0.02]]);
    d.at(x, y, z, R() * TAU, () => {
      const dome = [];
      for (let j = 0; j <= 8; j++) {
        const v = (j / 8) * Math.PI * 0.5;
        const ring = [];
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * TAU;
          const rib = k % 3 === 0 ? 1.0 : 0.93;
          ring.push([Math.cos(a) * 1.35 * Math.cos(v) * rib, Math.sin(v) * 1.15, Math.sin(a) * 1.05 * Math.cos(v) * rib]);
        }
        dome.push(ring);
      }
      d.style(S(col, M.FABRIC));
      d.loft(dome, { closed: true, caps: false, smooth: false, flip: true });
      d.style(S([0.02, 0.02, 0.022], M.FABRIC));
      d.triangle([1.34, 0, -0.45], [1.34, 0, 0.45], [1.0, 0.8, 0]);
    });
    if (i % 2 === 0) life.person(ctx, R.pick(WALKERS), x + 2.0, y, z + R.range(-0.5, 0.5), Math.PI, { act: R.pick([ACT.sit, ACT.idle, ACT.work]), tint: R.pick(JACKETS) });
  }
  for (let i = 0; i < 4; i++) {
    const x = cx - 1, z = cz - 16 + i * 11;
    const y = ctx.h(x, z);
    d.at(x, y, z, R.range(-0.4, 0.4), () => {
      d.style(S([0.28, 0.17, 0.08], M.BOARDS, 1));
      d.box(0, 0.72, 0, 1.0, 0.07, 1.8);
      for (const sg of [-0.8, 0.8]) d.box(sg, 0.42, 0, 0.28, 0.06, 1.8);
      for (const sz of [-0.7, 0.7]) d.box(0, 0, sz, 1.6, 0.07, 0.1), d.box(0, 0, sz, 0.1, 0.72, 0.1);
    });
    for (const sg of [-1, 1]) life.person(ctx, R.pick(['man', 'woman']), x + sg * 0.82, y + 0.02, z + R.range(-0.4, 0.4), sg < 0 ? 0 : Math.PI, { act: ACT.sit, tint: R.pick(JACKETS) });
  }
  crowd(life, ctx, cx + 1, cz, 6, 24, 12);
}

// ---- sea, black sand, stacks ---------------------------------------------------------
function seaStack(g, x, z, r, h, seed) {
  const rows = [];
  for (let j = 0; j <= 26; j++) {
    const t = j / 26;
    const y = SEA - 9 + t * (h + 9);
    const rr = r * (1 - 0.7 * Math.pow(t, 1.7)) * (1 + noise2(t * 3.2, seed * 1.7) * 0.2) * (t > 0.97 ? 0.35 : 1);
    const ring = [];
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * TAU;
      // vertical flutes (jointed columns) with a few broad ledges
      const flute = noise2(a * 9.1 + seed, seed * 0.7) * 0.2 + noise2(a * 4.3, t * 2.2 + seed) * 0.12;
      const w = 1 + noise2(Math.cos(a) * 1.7 + seed, Math.sin(a) * 1.7 + t * 1.8) * 0.22 + flute + noise2(a * 5.3 + seed, t * 7) * 0.045;
      ring.push([x + Math.cos(a) * rr * w + noise2(t * 1.7, seed) * r * 0.22 + t * t * r * 0.45 * Math.sin(seed), y + noise2(a * 3 + seed, j * 0.35) * 2.2 * t, z + Math.sin(a) * rr * w * 0.82]);
    }
    rows.push(ring);
  }
  g.style(S([0.085, 0.08, 0.078], M.ROCK, 0.05));
  g.loft(rows, { closed: true, caps: true, smooth: false, flip: true });
}

function coastline(ctx, water, fx, life, atlas) {
  const R = rng(9090);
  const shore = (x, z) => {
    let s = z - coast(x);
    for (const st of STACKS) s = Math.min(s, Math.hypot(x - st.x, z - st.z) - st.r * 0.95);
    const p = headland(x, z) - PUFFIN_CLIFF.r;
    const calm = smooth(1350, 1315, x) * smooth(330, 380, z);
    return lerp(Math.max(0, Math.min(s, p)), 70, calm);
  };
  water.area(W, 'north', { x0: 1140, x1: 2200, z0: 100, z1: 915, step: 5, level: SEA, inside: (x, z) => x > 1150 && z > coast(x) - 3, shore });

  for (let i = 0; i < STACKS.length; i++) {
    const st = STACKS[i];
    seaStack(ctx.geo(st.x, st.z), st.x, st.z, st.r * 0.82, st.h, 31 + i * 7);
    ctx.cyl(st.x, st.z, st.r * 0.94, SEA + st.h);
    for (let k = 0; k < 90; k++) {
      const a = R() * TAU, q = st.r * R.range(0.72, 1.05);
      column(ctx, st.x + Math.cos(a) * q, SEA - 6, st.z + Math.sin(a) * q * 0.85, R.range(1.0, 2.0), 6 + R.range(1, st.h * 0.5), [0.085, 0.08, 0.078]);
    }
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU;
      fx.add(W, 'surfSpray', st.x + Math.cos(a) * st.r * 1.05, SEA + 0.3, st.z + Math.sin(a) * st.r * 0.9, { radius: 3.4, count: 16 });
    }
    for (let k = 0; k < 24; k++) {
      const a = R() * TAU;
      rock(ctx, st.x + Math.cos(a) * st.r * R.range(0.95, 1.4), st.z + Math.sin(a) * st.r * R.range(0.9, 1.2), R.range(0.8, 3.0), [0.04, 0.038, 0.042], { y: SEA - 0.5 });
    }
  }
  // surf breaking along the sand
  for (let x = 1360; x < 2120; x += 17) {
    const z = coast(x) + R.range(3, 9);
    if (ctx.world.edgeDistance(x, z) < 6 || Math.hypot(x - PUFFIN_CLIFF.x, z - PUFFIN_CLIFF.z) < PUFFIN_CLIFF.r + 6) continue;
    fx.add(W, 'surfSpray', x, SEA + 0.1, z, { radius: 9, scale: 0.7, count: 7 });
  }
  // pebbles, boulders and driftwood on the black sand
  for (let i = 0; i < 5200; i++) {
    const x = R.range(1296, 2110);
    const z = coast(x) - R.range(-1, 52);
    if (ctx.world.edgeDistance(x, z) < 1.5 || ringRoad.near(x, z).d < 6) continue;
    const y = ctx.h(x, z);
    if (y > SEA + 5) continue;
    const g = ctx.micro(x, z);
    g.style(S(R.chance(0.1) ? [0.1, 0.09, 0.085] : [0.022, 0.021, 0.024], M.ROCK));
    const r = R.range(0.04, 0.2) * (R.chance(0.02) ? 2.6 : 1);
    g.sphere(x, y + r * 0.15, z, r * R.range(0.8, 1.5), r * 0.55, r, 6, 4);
  }
  for (let i = 0; i < 70; i++) {
    const x = R.range(1330, 2080);
    const z = coast(x) - R.range(9, 36);
    if (ctx.world.edgeDistance(x, z) < 3) continue;
    const y = ctx.h(x, z);
    if (y > SEA + 4.5) continue;
    const d = ctx.detail(x, z);
    const a = R() * TAU, l = R.range(1.2, 4.6), r = R.range(0.08, 0.22);
    d.style(S([0.36, 0.3, 0.22], M.BARK));
    d.tube([[x, y + r * 0.6, z], [x + Math.cos(a) * l * 0.5, y + r, z + Math.sin(a) * l * 0.5], [x + Math.cos(a + 0.15) * l, y + r * 0.7, z + Math.sin(a + 0.15) * l]], [r, r * 0.85, r * 0.5], 7);
  }
  scatter(ctx, { x0: 1370, x1: 2100, spacing: 24, seed: 61 }, (x, z) => {
    if (z < coast(x) - 50 || z > coast(x) - 6 || R() > 0.35) return;
    rock(ctx, x, z, R.range(0.7, 2.6), [0.032, 0.03, 0.035], { kind: 'rock2', sink: 0.7 });
  });
  // walkers, photographers and children chasing the foam
  const beach = [];
  for (let x = 1420; x <= 1750; x += 26) beach.push([x, coast(x) - 13]);
  stroll(life, ctx, WALKERS, new Path(ctx, beach, { closed: false }), 44, { speed: [0.6, 1.4], lane: 5, tints: JACKETS });
  for (const x of [1470, 1522, 1546, 1565, 1600, 1668, 1730]) crowd(life, ctx, x, coast(x) - 8, 5, 3, 5, { face: [x + 4, coast(x) + 90] });
  // sneaker-wave warning sign
  {
    const x = 1500, z = coast(1500) - 34, y = ctx.h(x, z);
    const d = ctx.detail(x, z);
    d.at(x, y, z, 2.4, () => {
      d.style(DARKWOOD);
      for (const sg of [-0.7, 0.7]) d.box(sg, 0, 0, 0.1, 1.5, 0.1);
      signBoard(d, atlas.geysir, 0, 1.65, 0.07, 1.9, 0.3);
    });
  }
  // columnar steps at the foot of the headland, people perched on them
  const bx = 1766, bz = 122;
  for (let i = 0; i < 17; i++) {
    for (let j = 0; j < 9; j++) {
      const x = bx + i * 1.72 + (j % 2) * 0.86 + R.range(-0.12, 0.12);
      const z = bz - 8 + j * 1.5 + i * 0.32;
      const base = Math.min(ctx.h(x, z), SEA + 3) - 2;
      const top = ctx.h(bx - 6, bz - 12) + Math.pow(i / 17, 1.3) * 17 + j * 1.35 + R.range(-0.5, 1.4);
      column(ctx, x, base, z, 0.95, Math.max(1.4, top - base), [0.05, 0.048, 0.052]);
      if (i < 6 && j < 3 && R() < 0.2) life.person(ctx, R.pick(WALKERS), x, top, z, heading(-1, -0.3) + R.range(-0.6, 0.6), { act: R.pick([ACT.sit, ACT.idle, ACT.photo, ACT.wave]), tint: R.pick(JACKETS) });
    }
  }
}

// ---- puffins and the headland ------------------------------------------------------
function puffins(ctx, life) {
  const R = rng(3333);
  const { x: cx, z: cz, r } = PUFFIN_CLIFF;
  const point = (a, dist) => {
    let rad = dist;
    for (let k = 0; k < 4; k++) {
      const px = cx + Math.cos(a) * rad, pz = cz + Math.sin(a) * rad;
      const d = Math.hypot(px - cx, (pz - cz) * 0.9) * (1 + 0.2 * noise2(px * 0.03, pz * 0.03));
      rad *= dist / Math.max(1, d);
    }
    return [cx + Math.cos(a) * rad, cz + Math.sin(a) * rad];
  };
  // where the ground gives way, found by walking outwards from the middle
  const brinkAt = (a) => {
    const c = Math.cos(a), sn = Math.sin(a);
    const top = ctx.h(cx + c * (r - 22), cz + sn * (r - 22));
    let rad = r - 22;
    while (rad < r + 26 && ctx.h(cx + c * rad, cz + sn * rad) > top - 5) rad += 0.6;
    return [rad, top];
  };
  // ledges down the cliff with birds crowded on them
  for (let i = 0; i < 210; i++) {
    const a = R.range(-0.4, Math.PI + 0.7);
    const [er, brink] = brinkAt(a);
    const rad = er + R.range(0.6, 5.6);
    const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
    if (ctx.world.edgeDistance(x, z) < 2) continue;
    const y = R.range(Math.max(SEA + 4, brink * 0.3), brink - 2);
    rock(ctx, x, z, R.range(0.55, 1.15), [0.05, 0.047, 0.048], { y: y + 0.12, sink: 0.1, squash: 0.42, kind: 'rock2' });
    const n = R.int(1, 3);
    for (let k = 0; k < n; k++) {
      life.bird(ctx, 'puffin', x + R.range(-0.4, 0.4), y + 0.12 + R.range(0.2, 0.3), z + R.range(-0.4, 0.4), heading(Math.cos(a), Math.sin(a)) + R.range(-0.9, 0.9), { act: BACT.perch, scale: R.range(0.92, 1.08) });
    }
  }
  // grassy top: burrows, strutting birds, white splashes
  for (let i = 0; i < 110; i++) {
    const [x, z] = point(R.range(-0.5, Math.PI + 0.8), R.range(r - 24, r - 8));
    if (ctx.world.edgeDistance(x, z) < 2) continue;
    life.bird(ctx, 'puffin', x, ctx.h(x, z), z, R() * TAU, { act: R.chance(0.65) ? BACT.perch : BACT.waddle });
    if (i % 2 === 0) ctx.add('tuft', x + R.range(-1, 1), null, z + R.range(-1, 1), R() * TAU, R.range(0.35, 0.7));
  }
  // the headland is faced with columns that stand straight out of the surf
  for (let a = -0.55; a < Math.PI + 0.85; a += 0.028) {
    const [er, brink] = brinkAt(a);
    for (let rank = 0; rank < 3; rank++) {
      const rad = er + 0.1 + rank * 1.9 + R.range(-0.5, 0.5);
      const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
      if (ctx.world.edgeDistance(x, z) < 2) continue;
      const top = rank === 0 ? brink - R.range(0.2, 3.2) : rank === 1 ? brink * R.range(0.52, 0.84) : brink * R.range(0.14, 0.42);
      if (top < SEA + 2) continue;
      column(ctx, x, SEA - 5, z, R.range(1.0, 1.55), top - SEA + 5, [0.11, 0.1, 0.092]);
    }
  }

  // cliff-top path, fence and watchers
  const path = [];
  for (let k = 0; k <= 16; k++) {
    const a = -2.9 + (k / 16) * 4.6;
    path.push(point(a, r - 17));
  }
  const rail = path.map(([x, z]) => {
    const a = Math.atan2(z - cz, x - cx);
    const q = point(a, r - 13);
    return [q[0], ctx.h(q[0], q[1]), q[1]];
  }).filter((p) => ctx.world.edgeDistance(p[0], p[2]) > 3);
  const d = ctx.detail(cx, cz);
  fence(d, rail, { h: 0.95, gap: 2.0, rails: 2 });
  stroll(life, ctx, WALKERS, new Path(ctx, path.filter(([x, z]) => ctx.world.edgeDistance(x, z) > 4), { closed: false }), 20, { speed: [0.5, 1.1], lane: 0.8, tints: JACKETS });
  for (let i = 0; i < 16; i++) {
    const a = R.range(0.1, 2.9);
    const [x, z] = point(a, r - 14.5);
    if (ctx.world.edgeDistance(x, z) < 3) continue;
    life.person(ctx, R.pick(WALKERS), x, null, z, heading(Math.cos(a), Math.sin(a)) + R.range(-0.3, 0.3), { act: R.pick([ACT.photo, ACT.idle, ACT.idle, ACT.sit]), tint: R.pick(JACKETS) });
  }
  // wheeling puffins, wings whirring
  for (let i = 0; i < 80; i++) {
    const rx = R.range(16, 54), rz = R.range(14, 40), sp = R.range(0.35, 0.75) * (R.chance(0.7) ? 1 : -1);
    const ox = cx + R.range(-30, 24), oz = cz + R.range(30, 72), h = R.range(12, 52), ph = R() * TAU;
    life.custom(ctx, 'b', 'puffin', (t, o) => {
      const a = ph + t * sp;
      o.x = ox + Math.cos(a) * rx;
      o.z = oz + Math.sin(a) * rz;
      o.y = h + Math.sin(a * 2 + ph) * 4;
      o.yaw = heading(-Math.sin(a) * rx * sp, Math.cos(a) * rz * sp);
    }, { act: BACT.flap });
  }
  // gulls riding the updraught between the stacks and the headland
  for (let i = 0; i < 46; i++) {
    const ox = R.range(1520, 1820), oz = R.range(250, 400), rr = R.range(16, 60), sp = R.range(0.09, 0.22) * (R.chance(0.5) ? 1 : -1), h = R.range(20, 96), ph = R() * TAU;
    life.custom(ctx, 'b', 'gull', (t, o) => {
      const a = ph + t * sp;
      o.x = ox + Math.cos(a) * rr;
      o.z = oz + Math.sin(a) * rr * 0.7;
      o.y = h + Math.sin(a * 1.7 + ph) * 5;
      o.yaw = heading(-Math.sin(a) * sp, Math.cos(a) * 0.7 * sp);
    }, { act: R.chance(0.35) ? BACT.flap : BACT.soar });
  }
}

// ---- the fishing harbour -----------------------------------------------------------
function harbour(ctx, water, life, atlas) {
  const R = rng(2468);
  const Q = 3.7;
  const g = ctx.geo(1254, 405), d = ctx.detail(1254, 405), m = ctx.micro(1254, 405);
  ctx.clear(1254, 405, 44, 20, 0);
  // quay and wooden jetties
  g.style(S([0.34, 0.33, 0.31], M.CONCRETE));
  g.box(1254, -5, 409.5, 80, Q + 5, 24);
  for (let x = 1216; x <= 1292; x += 5.2) {
    d.style(S([0.025, 0.025, 0.027], M.RUBBER));
    d.at(x, 2.5, 421.9, 0, () => d.lathe(0, 0, 0, [[0.28, -0.2], [0.55, -0.12], [0.55, 0.12], [0.28, 0.2]], 12), 1, Math.PI / 2, 0);
    d.style(S([0.62, 0.45, 0.02], M.METAL));
    d.cylinder(x + 2.4, Q, 420.6, 0.13, 0.19, 0.42, 9);
  }
  for (const jx of [1230, 1274]) {
    g.style(S([0.2, 0.14, 0.08], M.BOARDS, 1));
    g.box(jx, 2.9, 443, 3.4, 0.28, 44);
    d.style(DARKWOOD);
    for (let z = 423; z < 465; z += 4.2) for (const sg of [-1.65, 1.65]) d.cylinder(jx + sg, -4, z, 0.2, 0.18, 7.6, 8);
    cable(d, [jx - 1.7, 3.7, 424], [jx - 1.7, 3.7, 464], 0.12, 0.03, S(C.rope, M.ROPE), 20);
  }
  // breakwater of dark boulders
  for (let i = 0; i < 130; i++) {
    const t = i / 130;
    const x = 1296 + Math.sin(t * 2.1) * 12 + t * 4 + R.range(-2.2, 2.2), z = 400 + t * 78 + R.range(-1.5, 1.5);
    rock(ctx, x, z, R.range(0.9, 2.1), [0.06, 0.056, 0.056], { y: SEA + R.range(-0.9, 0.5), kind: 'rock2', sink: 0.1 });
  }
  // lighthouse at the end of the breakwater
  {
    const x = 1312, z = 478;
    const lg = ctx.geo(x, z), ld = ctx.detail(x, z);
    lg.style(S([0.4, 0.38, 0.35], M.CONCRETE));
    lg.cylinder(x, -4, z, 3.2, 2.6, 7.4, 16);
    lg.style(S([0.82, 0.3, 0.015], M.PAINT, 0.35));
    lg.lathe(x, 3.3, z, [[1.5, 0], [1.28, 3.6], [1.12, 7.6]], 18);
    lg.style(S(C.white, M.PAINT, 0.35));
    lg.cylinder(x, 10.9, z, 1.55, 1.55, 0.25, 18);
    lg.style(S([1.0, 0.82, 0.45], M.LAMP, 0, 0.9));
    lg.cylinder(x, 11.15, z, 0.78, 0.78, 1.15, 12);
    lg.style(S([0.5, 0.04, 0.02], M.PAINT, 0.35));
    lg.lathe(x, 12.3, z, [[1.0, 0], [0.55, 0.45], [0.04, 1.0]], 14);
    ld.style(S(C.darkSteel, M.METAL));
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      ld.box(x + Math.cos(a) * 1.45, 11.15, z + Math.sin(a) * 1.45, 0.05, 0.9, 0.05);
    }
    ctx.lamp(x, 11.8, z, [1.0, 0.72, 0.35], 20, 1.0);
    ctx.cyl(x, z, 3.3, 13.4);
  }
  // fish sheds
  const shed = (x, z, w, dp, h, wall, roof) => {
    ctx.block(x, z, w / 2, dp / 2, 0, Q + h + 2.4);
    g.at(x, Q, z, 0, () => {
      walls(g, w, h, dp, S(wall, M.CORRUGATED), { plinth: [0.3, 0.29, 0.27] });
      g.style(S(wall, M.CORRUGATED));
      for (const [xx, sg] of [[w / 2, 1], [-w / 2, -1]]) g.triangle([xx, h, (dp / 2) * sg], [xx, h, -(dp / 2) * sg], [xx, h + 2.1, 0]);
      gableRoof(g, w, dp, h, 2.1, 0.35, S(roof, M.CORRUGATED));
    });
    d.at(x, Q, z, 0, () => {
      d.style(S([0.62, 0.63, 0.62], M.CORRUGATED));
      d.box(-w * 0.22, 0, dp / 2 + 0.03, 3.4, 3.3, 0.06);
      doorAt(d, w * 0.2, dp / 2, 1.0, 2.1, { color: [0.04, 0.12, 0.24], frame: C.white });
      for (const wx of [w * 0.34, w * 0.05]) windowAt(d, wx, 2.0, dp / 2, 1.0, 0.9, { frame: C.white, lit: 0.4 });
    });
  };
  shed(1229, 402, 15, 8.5, 4.4, [0.38, 0.035, 0.02], [0.2, 0.21, 0.22]);
  shed(1278, 402, 13, 8.5, 4.0, [0.02, 0.12, 0.26], [0.62, 0.6, 0.55]);
  d.at(1253, Q, 398.5, 0, () => {
    d.style(S(C.steel, M.METAL));
    for (const sg of [-2.6, 2.6]) d.cylinder(sg, 0, 0, 0.07, 0.07, 3.2, 8);
    signBoard(d, atlas.harbour, 0, 3.4, 0.06, 5.6, 1.05, { back: C.white });
    d.at(0, 0, -0.1, Math.PI, () => signBoard(d, atlas.harbour, 0, 3.4, 0.06, 5.6, 1.05, { back: C.white }));
  });
  // crates of iced catch, barrels, floats, coiled rope and nets
  for (let i = 0; i < 52; i++) {
    const x = 1240 + R.range(-6, 30), z = 410 + R.range(-3, 8);
    const stack = R.int(1, 3);
    for (let k = 0; k < stack; k++) {
      m.at(x, Q + k * 0.36, z, R.range(-0.2, 0.2), () => {
        m.style(S(R.pick([[0.03, 0.14, 0.4], [0.6, 0.58, 0.52], [0.7, 0.3, 0.02]]), M.PLAIN, 0.45));
        m.box(0, 0, 0, 0.9, 0.34, 0.55);
        if (k === stack - 1) {
          m.style(S([0.74, 0.82, 0.86], M.ICE));
          m.box(0, 0.32, 0, 0.82, 0.05, 0.47);
          m.style(S([0.34, 0.4, 0.45], M.METAL));
          for (let f = 0; f < 6; f++) m.sphere(R.range(-0.28, 0.28), 0.4, R.range(-0.15, 0.15), 0.19, 0.045, 0.065, 8, 5);
        }
      });
    }
  }
  for (let i = 0; i < 24; i++) d.at(1216 + R.range(0, 12), Q, 413 + R.range(-3, 6), 0, () => barrel(d, 0.34, 0.9, S(R.pick([[0.03, 0.16, 0.34], [0.2, 0.12, 0.06]]), M.PLAIN, 0.5)));
  for (let i = 0; i < 46; i++) {
    const x = 1282 + R.range(-3, 9), z = 413 + R.range(-4, 6);
    d.style(S(R.pick([[0.85, 0.26, 0.01], [0.85, 0.26, 0.01], [0.8, 0.6, 0.05], [0.6, 0.62, 0.62]]), M.PLAIN, 0.4));
    d.sphere(x, Q + 0.26 + (i % 7 === 0 ? 0.4 : 0), z, 0.27, 0.27, 0.27, 12, 8);
  }
  for (let i = 0; i < 9; i++) {
    const x = 1220 + i * 8.4, z = 418.2;
    d.style(S(C.rope, M.ROPE));
    const pts = [];
    for (let k = 0; k <= 48; k++) { const a = (k / 48) * TAU * 3; const rr = 0.5 - k * 0.006; pts.push([x + Math.cos(a) * rr, Q + 0.05 + k * 0.002, z + Math.sin(a) * rr]); }
    d.tube(pts, 0.035, 4);
  }
  // net racks
  for (let i = 0; i < 3; i++) {
    const x = 1252 + i * 7, z = 400.5;
    d.style(DARKWOOD);
    for (const sg of [-2.6, 2.6]) d.box(x + sg, Q, z, 0.14, 2.4, 0.14);
    d.box(x, Q + 2.35, z, 5.4, 0.1, 0.1);
    d.style(S([0.05, 0.14, 0.09], M.FABRIC, 0.04));
    for (let k = 0; k < 9; k++) {
      const u0 = x - 2.5 + k * 0.55, u1 = u0 + 0.55;
      const sag = R.range(0.3, 1.2);
      const i0 = d.count;
      d.card([u0, Q + sag, z + R.range(-0.2, 0.2)], [u1, Q + sag + R.range(-0.2, 0.2), z + R.range(-0.2, 0.2)], [u1, Q + 2.36, z], [u0, Q + 2.36, z]);
      for (const q of [0, 1, 4, 5]) d.mat[(i0 + q) * 4 + 3] = 0.06;
    }
  }
  // boats alongside
  const hullTints = [[0.5, 0.04, 0.02], [0.03, 0.11, 0.3], [0.02, 0.18, 0.12], [0.68, 0.66, 0.6]];
  life.vehicle(ctx, 'trawler', 1237.4, SEA, 441, heading(0, 1), { tint: hullTints[0] });
  life.vehicle(ctx, 'trawler', 1266.6, SEA, 445, heading(0, -1), { tint: hullTints[1] });
  life.vehicle(ctx, 'trawler', 1281.6, SEA, 439, heading(0, 1), { tint: hullTints[2] });
  for (let i = 0; i < 4; i++) life.vehicle(ctx, 'fishing', 1222.6 - (i % 2) * 4.2, SEA, 430 + i * 9, heading(0, i % 2 ? 1 : -1), { tint: hullTints[(i + 1) % 4] });
  for (let i = 0; i < 2; i++) life.vehicle(ctx, 'rowboat', 1251 + i * 6, SEA, 427 + i * 3, heading(1, 0.3 * i), { tint: [0.55, 0.3, 0.05] });
  // a trawler standing out to sea and back
  const course = new Path(ctx, [[1252, 438], [1252, 464], [1290, 500], [1360, 486], [1420, 430], [1404, 374], [1350, 400], [1332, 458], [1292, 520], [1236, 490]], { y: SEA, step: 1.2 });
  const o = {};
  for (let i = 0; i < 2; i++) {
    const kind = i ? 'fishing' : 'trawler', speed = 3.0, off = i * course.length * 0.5;
    life.drive(ctx, kind, course, { speed, offset: off, tint: hullTints[i ? 3 : 0], bob: 0.12, riders: [{ kind: 'man', x: -1.2, y: 1.5, z: 0.9, act: ACT.work, tint: JACKETS[1] }] });
    water.boat(W, (t) => { course.at(off + speed * t, o); return { x: o.x, z: o.z, y: SEA, hx: o.hx, hz: o.hz, speed }; }, i ? 4.5 : 9, i ? 1.5 : 2.8);
  }
  // the people who work here
  for (let i = 0; i < 24; i++) {
    const x = 1218 + R() * 72, z = 411 + R() * 9;
    life.person(ctx, 'man', x, Q, z, R() * TAU, { act: R.pick([ACT.work, ACT.work, ACT.carry, ACT.idle]), tint: R.pick([[0.85, 0.38, 0.01], [0.8, 0.6, 0.02], [0.03, 0.1, 0.24]]) });
  }
  stroll(life, ctx, ['man', 'man', 'woman'], new Path(ctx, [[1218, 417], [1290, 417], [1286, 412], [1222, 411]], { y: Q, smooth: false }), 14, { speed: [0.7, 1.3], tints: JACKETS });
  for (const jx of [1230, 1274]) stroll(life, ctx, WALKERS, new Path(ctx, [[jx, 422], [jx, 462]], { closed: false, y: 3.18 }), 6, { speed: [0.5, 1.0], lane: 0.8, tints: JACKETS });
  for (let i = 0; i < 26; i++) {
    if (i < 14) life.bird(ctx, 'gull', 1216 + R() * 76, Q + (i % 3 === 0 ? 0.45 : 0), 420.4 + R.range(-0.2, 0.3), R() * TAU, { act: BACT.perch });
    else {
      const ox = R.range(1230, 1280), oz = R.range(405, 450), rr = R.range(6, 22), sp = R.range(0.25, 0.5), h = R.range(9, 24), ph = R() * TAU;
      life.custom(ctx, 'b', 'gull', (t, q) => {
        const a = ph + t * sp;
        q.x = ox + Math.cos(a) * rr;
        q.z = oz + Math.sin(a) * rr;
        q.y = h + Math.sin(a * 3 + ph) * 1.5;
        q.yaw = heading(-Math.sin(a), Math.cos(a));
      }, { act: R.chance(0.5) ? BACT.flap : BACT.soar });
    }
  }
  // village above the quay: corrugated houses in every colour
  const homes = [[1212, 352, [0.62, 0.05, 0.03], [0.14, 0.15, 0.16]], [1232, 344, [0.72, 0.7, 0.62], [0.45, 0.03, 0.02]], [1256, 352, [0.04, 0.16, 0.4], [0.6, 0.58, 0.55]], [1218, 374, [0.75, 0.48, 0.03], [0.15, 0.08, 0.06]], [1240, 370, [0.03, 0.22, 0.17], [0.55, 0.05, 0.03]], [1264, 374, [0.72, 0.7, 0.62], [0.03, 0.12, 0.28]], [1188, 366, [0.5, 0.05, 0.03], [0.7, 0.68, 0.62]]];
  for (const [x, z, wall, roof] of homes) {
    if (ringRoad.near(x, z).d < 8) continue;
    const y = ctx.h(x, z);
    const yaw = facing(R.range(-0.15, 0.15), 1);
    const hg = ctx.geo(x, z), hd = ctx.detail(x, z);
    ctx.block(x, z, 4.2, 3.4, yaw, y + 7);
    ctx.clear(x, z, 6, 5, yaw);
    hg.at(x, y, z, yaw, () => {
      walls(hg, 8, 3.8, 6.2, S(wall, M.CORRUGATED), { plinth: [0.24, 0.23, 0.22] });
      hg.style(S(wall, M.CORRUGATED));
      for (const [xx, sg] of [[4, 1], [-4, -1]]) hg.triangle([xx, 3.8, 3.1 * sg], [xx, 3.8, -3.1 * sg], [xx, 6.0, 0]);
      gableRoof(hg, 8, 6.2, 3.8, 2.2, 0.35, S(roof, M.CORRUGATED));
    });
    hd.at(x, y, z, yaw, () => {
      doorAt(hd, -2.4, 3.1, 0.95, 2.05, { color: [0.7, 0.68, 0.62], frame: C.white });
      for (const wx of [-0.4, 1.6, 3.0]) windowAt(hd, wx, 1.7, 3.1, 0.9, 1.0, { frame: C.white, lit: R.chance(0.4) ? 0.55 : 0 });
      for (const wx of [-2, 1.4]) windowAt(hd, wx, 3.15, 3.1, 0.75, 0.55, { frame: C.white });
    });
    life.person(ctx, R.pick(['man', 'woman']), x - 2.4 + R.range(-1, 1), null, z + 5, R() * TAU, { act: R.pick([ACT.idle, ACT.wave]), tint: R.pick(JACKETS) });
  }
  crowd(life, ctx, 1238, 360, 18, 6, 10);
}

// ---- the open sea ---------------------------------------------------------------------
// boats working the swell, humpbacks rolling and sounding, rafts of puffins and wheeling gulls
function whaleGeometry() {
  const body = new Geo(), tail = new Geo();
  const skin = S([0.014, 0.019, 0.027], M.HIDE, 0.2), pale = S([0.3, 0.33, 0.36], M.HIDE, 0.2);
  body.style(skin);
  body.sphere(0, 0, 0, 5.4, 1.45, 1.7, 20, 14);
  body.sphere(3.4, -0.15, 0, 3.3, 1.12, 1.3, 18, 12);
  body.sphere(-3.8, -0.1, 0, 3.0, 0.82, 0.9, 14, 10);
  body.triangle([-1.9, 1.2, 0], [-3.3, 1.15, 0], [-2.9, 2.05, 0]);
  body.triangle([-3.3, 1.15, 0], [-1.9, 1.2, 0], [-2.9, 2.05, 0]);
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4;
    body.sphere(5.0 + Math.cos(a) * 0.9, 0.55 + (i % 3) * 0.08, Math.sin(a) * 0.65, 0.09, 0.07, 0.09, 6, 4);
  }
  body.style(pale);
  for (const s of [-1, 1]) body.tube([[2.1, -0.7, s * 1.35], [1.0, -1.2, s * 2.9], [-0.6, -1.4, s * 4.1]], [[0.12, 0.46], [0.08, 0.34], [0.03, 0.08]], 7);
  tail.style(skin);
  tail.tube([[0, 0, 0], [-1.7, 0.05, 0], [-2.9, 0.1, 0]], [0.72, 0.42, 0.2], 10);
  for (const s of [-1, 1]) {
    const a = [-2.7, 0.12, 0], b = [-3.9, 0.14, s * 2.5], c = [-3.7, 0.12, s * 0.9], d = [-3.35, 0.12, 0];
    for (const [p, q, r] of [[a, b, c], [a, c, d]]) { tail.triangle(p, q, r); tail.triangle(q, p, r); }
  }
  return [body.build(), tail.build()];
}

function openSea(ctx, water, life) {
  const R = rng(3141);
  const [bodyGeo, tailGeo] = whaleGeometry();
  const pods = [[1790, 420, 0.2, 0.0], [1818, 446, 0.35, 3.1], [1760, 455, 0.1, 6.4], [1950, 330, 2.6, 9.0], [1640, 540, -1.9, 1.7], [1668, 566, -1.8, 5.2]];
  for (const [x, z, yaw, off] of pods) {
    // drawn alongside the water (layer 10), so the shallow-water foam never washes over its back
    const n = ctx.node(x, SEA - 3, z, yaw);
    ctx.mesh(bodyGeo, { parent: n, layer: 10, shadow: 0 });
    const fluke = ctx.node(-5.6, -0.1, 0, 0, n);
    ctx.mesh(tailGeo, { parent: fluke, layer: 10, shadow: 0 });
    const scale = R.range(0.8, 1.15);
    n.scale.setScalar(scale);
    ctx.on((t) => {
      const u = ((t + off) % 15) / 15;
      const up = Math.sin(clamp(u / 0.6, 0, 1) * Math.PI);
      const dive = smooth(0.34, 0.56, u);
      const run = (u - 0.3) * 9;
      n.visible = u < 0.66;
      // at the top of the roll the waterline sits on the whale's flank, which keeps the wash narrow
      n.position.set(x + Math.cos(yaw) * run, SEA - 2.7 * scale + up * 2.85 * scale - dive * 0.7, z - Math.sin(yaw) * run);
      n.rotation.set(0, yaw, 0.16 - u * 0.55);
      fluke.rotation.z = -smooth(0.36, 0.52, u) * (1 - smooth(0.54, 0.65, u)) * 1.15;
      n.updateMatrixWorld(true);
    });
  }
  const o = {};
  const loops = [
    { kind: 'trawler', c: [1700, 330], r: [95, 60], speed: 4.0, len: 9, wid: 2.8, tint: [0.5, 0.04, 0.02] },
    { kind: 'fishing', c: [1905, 470], r: [85, 110], speed: 3.4, len: 5, wid: 1.6, tint: [0.03, 0.11, 0.3] },
    { kind: 'fishing', c: [1520, 440], r: [70, 52], speed: 3.0, len: 5, wid: 1.6, tint: [0.68, 0.66, 0.6] },
    { kind: 'sailboat', c: [1850, 250], r: [60, 46], speed: 2.6, len: 5.5, wid: 1.4, tint: [0.75, 0.73, 0.68] },
  ];
  for (const [k, L] of loops.entries()) {
    const course = new Path(ctx, ovalPoints(L.c[0], L.c[1], L.r[0], L.r[1], 40), { y: SEA, step: 2 });
    const off = course.length * (k * 0.23);
    life.drive(ctx, L.kind, course, { speed: L.speed, offset: off, tint: L.tint, bob: 0.14, riders: [{ kind: 'man', x: -1.2, y: 1.5, z: 0.7, act: ACT.work, tint: JACKETS[k % JACKETS.length] }] });
    water.boat(ctx.i, (t) => { course.at(off + L.speed * t, o); return { x: o.x, z: o.z, y: SEA, hx: o.hx, hz: o.hz, speed: L.speed }; }, L.len, L.wid);
    for (let i = 0; i < 9; i++) {
      const ph = R() * TAU, rr = R.range(5, 16), sp = R.range(0.3, 0.6), h = R.range(7, 17);
      life.custom(ctx, 'b', 'gull', (t, q) => {
        course.at(off + L.speed * t - 6, o);
        const a = ph + t * sp;
        q.x = o.x + Math.cos(a) * rr;
        q.z = o.z + Math.sin(a) * rr;
        q.y = h + Math.sin(a * 3 + ph) * 1.4;
        q.yaw = heading(-Math.sin(a), Math.cos(a));
      }, { act: i % 2 ? BACT.flap : BACT.soar });
    }
  }
  for (let raft = 0; raft < 16; raft++) {
    const x = R.range(1480, 2040), z = coast(x) + R.range(25, 260);
    if (ctx.world.edgeDistance(x, z) < 14) continue;
    for (let i = 0, n = R.int(7, 18); i < n; i++) life.bird(ctx, 'puffin', x + R.gauss() * 3, SEA - 0.07, z + R.gauss() * 3, R() * TAU, { act: BACT.perch, scale: R.range(0.9, 1.1) });
  }
}

// ---- the glacier ---------------------------------------------------------------------
function glacierShape(ctx) {
  const L = glacier.length;
  const o = {};
  // returns height and crevasse depth at distance s down-ice and v across (-1..1)
  return (s, v, terrainY) => {
    glacier.at(clamp(s, 0, L), o);
    const av = Math.abs(v);
    const icefall = Math.exp(-(((s - 190) / 55) ** 2)) + 0.8 * Math.exp(-(((s - 452) / 46) ** 2));
    const phase = s / 13.5 + noise2(v * 1.4, s * 0.016) * 0.9 + v * v * 1.5 + noise2(v * 5, s * 0.07) * 0.08;
    const f = Math.abs((((phase % 1) + 1) % 1) - 0.5) * 2;
    const crack = smooth(0.4, 0.04, f);
    const strength = clamp(icefall + smooth(0.52, 0.92, av) * 0.55 + 0.34 + noise2(s * 0.031, v * 2.3) * 0.7, 0, 1);
    const depth = Math.pow(crack, 1.25) * 13 * strength * smooth(1.0, 0.86, av);
    const serac = icefall * (noise2(s * 0.23, v * 17) * 2.4 + noise2(s * 0.61, v * 41) * 0.8);
    const rough = noise2(s * 0.37, v * 29) * 0.14 + noise2(s * 0.06, v * 6) * 0.55;
    let y = o.y + 6.5 * (1 - v * v) - 2.4 - depth + serac + rough;
    const edge = smooth(0.86, 1.0, av);
    if (edge > 0 && terrainY !== undefined) y = lerp(y, terrainY - 1.2, edge);
    return { y, depth, o };
  };
}

function glacierIce(ctx, water, life) {
  const L = glacier.length;
  const shape = glacierShape(ctx);
  const o = {};
  const NV = 96;
  const STEP = 0.9;
  const total = Math.floor(L / STEP);
  const CHUNK = 56;
  const point = (s, v) => {
    glacier.at(s, o);
    const half = o.w * 0.5 * (1 + noise2(s * 0.031, v > 0 ? 3 : 7) * 0.1);
    const x = o.x - o.tz * v * half, z = o.z + o.tx * v * half;
    const terr = Math.abs(v) > 0.84 ? ctx.h(x, z) : undefined;
    const q = shape(s, v, terr);
    return { x, y: q.y, z, depth: q.depth };
  };
  for (let c0 = 0; c0 < total; c0 += CHUNK) {
    const rows = [], meta = [];
    for (let i = c0; i <= Math.min(total, c0 + CHUNK); i++) {
      const s = Math.min(L, i * STEP);
      const row = [], mr = [];
      for (let k = 0; k <= NV; k++) {
        const v = (k / NV) * 2 - 1;
        const p = point(s, v);
        row.push([p.x, p.y, p.z]);
        mr.push([s, v, p.depth]);
      }
      rows.push(row);
      meta.push(mr);
    }
    if (rows.length < 2) continue;
    const mid = rows[rows.length >> 1][NV >> 1];
    const g = ctx.geo(mid[0], mid[2]);
    g.style(S([0.7, 0.78, 0.84], M.ICE));
    const base = g.count;
    g.loft(rows, { closed: false, caps: false, smooth: true, flip: false });
    const cols = NV + 1;
    for (let i = 0; i < rows.length; i++) {
      for (let k = 0; k < cols; k++) {
        const [s, v, depth] = meta[i][k];
        let col = [0.62, 0.7, 0.78];
        const blue = smooth(0.15, 3.2, depth);
        col = [lerp(col[0], 0.004, blue), lerp(col[1], 0.105, blue), lerp(col[2], 0.36, blue)];
        // snow giving way to bare blue-grey ice, with moraine stripes and ogive bands
        const bare = smooth(150, 420, s);
        col = [col[0] * (1 - bare * 0.18), col[1] * (1 - bare * 0.08), col[2]];
        const wav = noise2(s * 0.017, 5.5) * 0.08;
        const stripe = Math.max(smooth(0.05, 0.012, Math.abs(v - 0.34 - wav)), smooth(0.04, 0.01, Math.abs(v + 0.47 + wav * 0.7)));
        const dirt = Math.max(stripe * smooth(90, 260, s) * (0.65 + noise2(s * 0.4, v * 60) * 0.35), smooth(0.76, 0.95, Math.abs(v)) * 0.85);
        const ogive = smooth(0.7, 0.95, Math.sin((s + v * v * 28) * 0.18)) * smooth(300, 470, s) * 0.32;
        const k2 = clamp(dirt + ogive * (1 - blue), 0, 1);
        col = [lerp(col[0], 0.085, k2), lerp(col[1], 0.075, k2), lerp(col[2], 0.068, k2)];
        const j = (base + i * cols + k) * 3;
        g.col[j] = col[0];
        g.col[j + 1] = col[1];
        g.col[j + 2] = col[2];
      }
    }
  }
  // the snout: a broken blue cliff calving into the lagoon
  {
    const rows = [], NH = 14;
    for (let j = 0; j <= NH; j++) {
      const t = j / NH;
      const row = [];
      for (let k = 0; k <= NV; k++) {
        const v = (k / NV) * 2 - 1;
        const p = point(L, v);
        const y = lerp(LAGOON.level - 3, p.y, t);
        const out = (noise2(v * 13, t * 2.2) * 2.4 + noise2(v * 41, t * 7) * 0.8) * (1 - t * 0.5);
        glacier.at(L, o);
        row.push([p.x + o.tx * out, y, p.z + o.tz * out]);
      }
      rows.push(row);
    }
    const g = ctx.geo(glacier.at(L, o).x, o.z);
    g.style(S([0.14, 0.4, 0.62], M.ICE));
    g.loft(rows, { closed: false, caps: false, smooth: false, flip: true });
    g.loft(rows, { closed: false, caps: false, smooth: false, flip: false });
  }
  // a roped party crossing the tongue
  const track = [];
  for (let s = 600; s >= 330; s -= 14) {
    glacier.at(s, o);
    const v = -0.18 + noise2(s * 0.03, 1.1) * 0.14;
    const p = point(s, v);
    glacier.at(s, o);
    track.push([p.x, Math.max(p.y, o.y + 6.5 * (1 - v * v) - 4.2) + 0.15, p.z]);
  }
  const ice = new Path(ctx, track, { closed: false });
  for (let i = 0; i < 12; i++) life.walk(ctx, 'hiker', ice, { speed: 0.55, offset: i * 2.6, tint: JACKETS[i % JACKETS.length] });
  for (let i = 0; i < 8; i++) life.walk(ctx, 'hiker', ice, { speed: 0.55, offset: 230 + i * 2.8, tint: JACKETS[(i + 3) % JACKETS.length] });

  // lagoon with grounded and drifting bergs
  water.area(W, 'glacier', {
    x0: LAGOON.x - 64, x1: LAGOON.x + 64, z0: LAGOON.z - 40, z1: LAGOON.z + 56, step: 3, level: LAGOON.level,
    inside: (x, z) => ellSD(x, z, LAGOON.x, LAGOON.z, LAGOON.rx, LAGOON.rz) + noise2(x * 0.05, z * 0.05) * 7 < 2.5,
    shore: (x, z) => Math.max(0, -(ellSD(x, z, LAGOON.x, LAGOON.z, LAGOON.rx, LAGOON.rz) + noise2(x * 0.05, z * 0.05) * 7)),
  });
  const R = rng(1914);
  for (let i = 0; i < 52; i++) {
    const a = R() * TAU, q = Math.sqrt(R());
    const x = LAGOON.x + Math.cos(a) * LAGOON.rx * 0.82 * q, z = LAGOON.z + Math.sin(a) * LAGOON.rz * 0.82 * q;
    if (z < 56 && Math.abs(x - 1587) < 40) continue;
    const r = R.range(0.35, 1.4) * (i % 9 === 0 ? 3.2 : 1);
    const g = ctx.detail(x, z);
    const rows = [];
    const seed = i * 3.7;
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      const ring = [];
      for (let k = 0; k < 11; k++) {
        const an = (k / 11) * TAU;
        const rr = r * (1.0 - t * t * 0.78) * (1 + noise2(Math.cos(an) * 2 + seed, Math.sin(an) * 2 + t * 3) * 0.55);
        ring.push([x + Math.cos(an) * rr, LAGOON.level - 0.5 + t * r * R.range(0.95, 1.1), z + Math.sin(an) * rr]);
      }
      rows.push(ring);
    }
    g.style(S(R.chance(0.35) ? [0.18, 0.5, 0.7] : [0.68, 0.78, 0.84], M.ICE));
    g.loft(rows, { closed: true, caps: true, smooth: false, flip: true });
  }
  // zodiac tour among the ice
  const tour = new Path(ctx, ovalPoints(LAGOON.x + 4, LAGOON.z + 14, 22, 17, 12, 0.2, 8), { y: LAGOON.level });
  for (let i = 0; i < 2; i++) {
    const speed = 1.7, off = i * tour.length * 0.5;
    life.drive(ctx, 'rowboat', tour, {
      speed, offset: off, tint: [0.8, 0.22, 0.01], bob: 0.04,
      riders: [-1.0, -0.2, 0.7].map((x, k) => ({ kind: k ? 'hiker' : 'man', x, y: -0.12, z: k === 1 ? 0.25 : -0.2, yaw: 0, act: ACT.sit, tint: [0.85, 0.35, 0.01] })),
    });
    water.boat(W, (t) => { tour.at(off + speed * t, o); return { x: o.x, z: o.z, y: LAGOON.level, hx: o.hx, hz: o.hz, speed }; }, 2.2, 0.8);
  }
  // visitors on the lagoon shore
  crowd(life, ctx, 1590, 128, 24, 4, 14, { face: [1590, 60] });
}

// ---- the secret: a ship burial sealed in the basalt --------------------------------
function burial(ctx, fx, life) {
  const f = cavityFrame(W);
  const R = rng(874);
  const g = ctx.detail(f.px, f.pz), m = ctx.micro(f.px, f.pz);
  const wood = S([0.15, 0.078, 0.032], M.WOOD, 1);
  const dark = S([0.07, 0.036, 0.018], M.WOOD);
  const gold = S([0.9, 0.62, 0.18], M.GOLD, 0.32, 0.4);
  const silver = S([0.62, 0.64, 0.66], M.METAL);
  f.run(g, () => {
    caveShell(g, f, S([0.1, 0.082, 0.07], M.ROCK), { seed: 17, grow: 1.34 });
    const floor = -f.hh * 0.72;
    const zc = -4.6;
    const half = 10.2;
    // hull: overlapping strakes either side, sweeping up to the two stems
    const beam = (t) => 2.25 * Math.max(0.04, 1 - Math.pow(Math.abs(t), 2.4));
    const keel = (t) => floor + 0.16 + 1.15 * Math.pow(Math.abs(t), 6);
    const sheer = (t) => floor + 1.55 + 2.1 * Math.pow(Math.abs(t), 4);
    const pt = (t, th, side, lap) => {
      const y = lerp(keel(t), sheer(t), th);
      const w = beam(t) * Math.pow(Math.sin(Math.min(1, th * 0.92 + 0.08) * Math.PI * 0.5), 0.75) + lap;
      return [t * half, y, zc + side * w];
    };
    const NS = 9, NT = 44;
    for (const side of [-1, 1]) {
      for (let s = 0; s < NS; s++) {
        const rows = [[], []];
        for (let i = 0; i <= NT; i++) {
          const t = (i / NT) * 2 - 1;
          rows[0].push(pt(t, s / NS, side, 0.055));
          rows[1].push(pt(t, (s + 1.12) / NS, side, 0.0));
        }
        g.style(s === NS - 1 ? dark : S([0.17 - (s % 2) * 0.035, 0.088 - (s % 2) * 0.018, 0.035], M.WOOD, 1));
        g.loft(rows, { closed: false, caps: false, smooth: false, flip: side > 0 });
        g.loft(rows, { closed: false, caps: false, smooth: false, flip: side < 0 });
      }
      const rail = [];
      for (let i = 0; i <= NT; i++) rail.push(pt((i / NT) * 2 - 1, 1.06, side, 0.03));
      g.style(dark);
      g.tube(rail, 0.085, 6);
    }
    // keel, ribs and loose deck planks
    g.style(dark);
    const kl = [];
    for (let i = 0; i <= 40; i++) { const t = (i / 40) * 2 - 1; kl.push([t * half, keel(t) - 0.06, zc]); }
    g.tube(kl, 0.14, 7);
    for (let i = -8; i <= 8; i++) {
      const t = i / 9.5;
      const rib = [];
      for (let k = -6; k <= 6; k++) { const side = Math.sign(k) || 1, th = Math.abs(k) / 6; const p = pt(t, th, side, -0.09); rib.push(p); }
      g.tube(rib, 0.06, 5);
    }
    g.style(S([0.24, 0.15, 0.07], M.BOARDS, 1));
    for (let i = -22; i <= 22; i++) {
      const t = i / 27;
      const w = beam(t) * 1.32;
      g.box(t * half, floor + 0.62, zc, 0.36, 0.05, w);
    }
    // stem posts: a snarling dragon forward, a coiled tail aft
    g.style(wood);
    g.tube([pt(0.94, 1, 1, -beam(0.94)), [half + 0.5, floor + 4.3, zc], [half + 0.55, floor + 5.3, zc], [half + 0.1, floor + 5.85, zc], [half - 0.5, floor + 5.75, zc]], [0.3, 0.26, 0.22, 0.2, 0.19], 10);
    g.sphere(half - 0.7, floor + 5.72, zc, 0.4, 0.3, 0.26, 14, 10);
    g.tube([[half - 0.85, floor + 5.82, zc], [half - 1.65, floor + 5.78, zc]], [0.19, 0.075], 9);
    g.tube([[half - 0.85, floor + 5.55, zc], [half - 1.48, floor + 5.28, zc]], [0.13, 0.05], 8);
    g.style(gold);
    for (const sg of [-1, 1]) {
      g.sphere(half - 0.82, floor + 5.88, zc + sg * 0.22, 0.07, 0.07, 0.05, 8, 6);
      g.tube([[half - 0.45, floor + 5.95, zc + sg * 0.14], [half - 0.1, floor + 6.35, zc + sg * 0.24], [half + 0.25, floor + 6.3, zc + sg * 0.26]], [0.08, 0.055, 0.015], 6);
    }
    m.style(S([0.8, 0.76, 0.62], M.PLAIN, 0.5));
    for (let k = 0; k < 7; k++) for (const sg of [-1, 1]) m.tube([[half - 0.95 - k * 0.1, floor + 5.72, zc + sg * 0.1], [half - 0.96 - k * 0.1, floor + 5.57, zc + sg * 0.09]], [0.03, 0.004], 4);
    g.style(wood);
    const coil = [pt(-0.94, 1, 1, -beam(0.94))];
    for (let k = 0; k <= 26; k++) {
      const a = (k / 26) * Math.PI * 3.1;
      const rr = 0.85 * (1 - k / 34);
      coil.push([-half - 0.55 + Math.cos(a) * rr * 0.9, floor + 4.95 + Math.sin(a) * rr, zc]);
    }
    g.tube(coil, coil.map((_, i) => 0.27 - i * 0.007), 9);
    // painted shields hung along the gunwale
    const paints = [[0.5, 0.03, 0.018], [0.74, 0.54, 0.05], [0.05, 0.05, 0.055], [0.7, 0.68, 0.6], [0.04, 0.12, 0.2]];
    for (let i = -7; i <= 7; i++) {
      const t = i / 8.6;
      const p = pt(t, 0.93, 1, 0.17);
      const col = paints[(i + 7) % paints.length];
      g.at(p[0], p[1], p[2], 0, () => {
        g.style(S(col, M.PAINT, 0.55));
        g.cylinder(0, -0.035, 0, 0.5, 0.5, 0.07, 22);
        g.style(S(paints[(i + 9) % paints.length], M.PAINT, 0.55));
        g.box(0, 0.036, 0, 0.14, 0.012, 0.92);
        g.box(0, 0.037, 0, 0.92, 0.012, 0.14);
        g.style(S([0.45, 0.36, 0.2], M.METAL));
        g.sphere(0, 0.03, 0, 0.13, 0.11, 0.13, 10, 6);
      }, 1, Math.PI / 2, 0);
    }
    // mast step, furled sail and oars
    g.style(wood);
    g.cylinder(-0.4, floor + 0.6, zc, 0.22, 0.18, 3.4, 10);
    g.tube([[-6.5, floor + 3.2, zc - 0.5], [5.6, floor + 3.35, zc - 0.55]], 0.1, 8);
    g.style(S([0.5, 0.36, 0.24], M.FABRIC, 0.5));
    g.tube([[-5.8, floor + 3.0, zc - 0.5], [-2, floor + 2.92, zc - 0.52], [2, floor + 2.98, zc - 0.52], [5, floor + 3.12, zc - 0.54]], [0.14, 0.28, 0.26, 0.12], 9);
    g.style(S([0.28, 0.18, 0.08], M.WOOD));
    for (let i = 0; i < 6; i++) {
      const x = -6 + i * 1.9;
      g.tube([[x, floor + 0.72, zc + 0.8], [x + 4.2, floor + 1.15 + i * 0.04, zc + 1.3]], 0.04, 6);
      g.box(x + 4.5, floor + 1.12 + i * 0.04, zc + 1.34, 0.7, 0.04, 0.2);
    }
    // the dead and what was laid beside them
    m.style(S([0.72, 0.66, 0.5], M.PLAIN, 0.6));
    const bx = 2.4, by = floor + 0.76, bz = zc - 0.2;
    m.sphere(bx + 1.05, by + 0.08, bz, 0.13, 0.11, 0.11, 12, 8);
    m.tube([[bx + 0.9, by + 0.04, bz], [bx - 0.1, by + 0.04, bz]], 0.035, 6);
    for (let k = 0; k < 8; k++) {
      const x = bx + 0.75 - k * 0.075;
      for (const sg of [-1, 1]) m.tube([[x, by + 0.04, bz], [x, by + 0.14, bz + sg * 0.12], [x - 0.03, by + 0.02, bz + sg * 0.2]], 0.012, 4);
    }
    for (const sg of [-1, 1]) {
      m.tube([[bx - 0.12, by + 0.03, bz + sg * 0.1], [bx - 0.62, by + 0.03, bz + sg * 0.14], [bx - 1.1, by + 0.03, bz + sg * 0.16]], 0.028, 6);
      m.tube([[bx + 0.78, by + 0.03, bz + sg * 0.19], [bx + 0.35, by + 0.03, bz + sg * 0.27], [bx + 0.0, by + 0.04, bz + sg * 0.17]], 0.022, 5);
    }
    // helmet, sword, chest and the silver
    g.style(silver);
    g.sphere(bx + 1.35, by + 0.02, bz + 0.5, 0.17, 0.17, 0.17, 16, 8, 0, Math.PI / 2);
    g.box(bx + 1.5, by - 0.06, bz + 0.5, 0.03, 0.18, 0.045);
    g.box(bx - 0.1, by - 0.01, bz + 0.55, 1.05, 0.03, 0.085);
    g.style(gold);
    g.box(bx + 0.45, by - 0.03, bz + 0.55, 0.06, 0.07, 0.3);
    g.sphere(bx + 0.68, by + 0.01, bz + 0.55, 0.06, 0.06, 0.06, 8, 6);
    for (const [cx, cz2, open] of [[-3.6, -0.2, true], [-4.9, 0.4, false]]) {
      g.style(S([0.2, 0.11, 0.05], M.WOOD, 1));
      g.box(cx, floor + 0.65, zc + cz2, 1.2, 0.55, 0.75);
      if (!open) g.box(cx, floor + 1.2, zc + cz2, 1.24, 0.2, 0.79);
      else g.at(cx, floor + 1.22, zc + cz2 - 0.38, 0, () => { g.box(0, 0, 0, 1.24, 0.72, 0.12); }, 1, -0.22, 0);
      g.style(S([0.08, 0.07, 0.065], M.METAL));
      for (const sg of [-0.4, 0, 0.4]) g.box(cx + sg, floor + 0.64, zc + cz2, 0.08, 0.58, 0.78);
    }
    for (let i = 0; i < 520; i++) {
      const u = R() ** 0.7, a = R() * TAU;
      const x = -3.6 + Math.cos(a) * u * 1.3, z = zc + 0.3 + Math.sin(a) * u * 0.9;
      const y = floor + (u < 0.4 ? 1.2 - u * 0.3 : 0.68 + R() * 0.06);
      m.style(R.chance(0.35) ? gold : silver);
      m.cylinder(x, y + R.range(0, 0.07), z, 0.055, 0.055, 0.014, 8, true);
    }
    for (let i = 0; i < 9; i++) {
      const x = 4.6 + R.range(-0.6, 1.8), z = zc + R.range(-0.8, 0.8);
      m.style(S(R.pick([C.terracotta, [0.2, 0.2, 0.22]]), M.PLAIN, 0.7));
      m.lathe(x, floor + 0.66, z, [[0.12, 0], [0.24, 0.16], [0.2, 0.34], [0.1, 0.44], [0.14, 0.5]], 11);
    }
    // standing stones carved with runes, and the iron braziers
    for (const [x, z, h, ry] of [[-12.4, -3.5, 3.0, 0.3], [12.6, -4.2, 2.6, -0.4], [-7.5, -8.6, 2.2, 0.1], [8.2, -8.8, 2.8, -0.15]]) {
      g.at(x, floor - 0.2, z, ry, () => {
        g.style(S([0.2, 0.19, 0.18], M.ROCK, 0.1));
        g.rbox(0, 0, 0, 1.15, h, 0.42, 0.18);
        g.style(S([0.65, 0.12, 0.03], M.PAINT, 0.6));
        const rr = rng(Math.round(x * 7) + 99);
        for (let k = 0; k < 16; k++) {
          const px = -0.38 + (k % 4) * 0.25, py = 0.55 + Math.floor(k / 4) * (h - 0.9) / 4;
          g.box(px, py, 0.215, 0.025, 0.3, 0.008);
          g.tube([[px, py + rr.range(0.05, 0.28), 0.22], [px + rr.range(0.06, 0.14), py + rr.range(0.05, 0.28), 0.22]], 0.012, 4);
        }
      });
    }
    for (const x of [-8.2, -1.6, 6.9]) {
      g.style(S([0.05, 0.045, 0.042], M.METAL));
      g.cylinder(x, floor - 0.1, -1.7, 0.07, 0.07, 1.4, 7);
      g.lathe(x, floor + 1.25, -1.7, [[0.08, 0], [0.34, 0.16], [0.4, 0.3]], 12);
      g.style(S([1.0, 0.42, 0.06], M.EMBER, 0, 0.8));
      g.sphere(x, floor + 1.45, -1.7, 0.27, 0.09, 0.27, 10, 6);
    }
    for (let i = 0; i < 80; i++) {
      const x = R.range(-f.hw, f.hw), z = -R.range(0.6, f.depth - 0.4);
      g.style(S([0.09, 0.08, 0.072], M.ROCK));
      g.sphere(x, floor - 0.05, z, R.range(0.15, 0.7), R.range(0.08, 0.3), R.range(0.15, 0.6), 7, 5);
    }
    // icicles from the roof
    for (let i = 0; i < 46; i++) {
      const x = R.range(-f.hw * 0.9, f.hw * 0.9), z = -R.range(1.0, f.depth - 1.5);
      const top = f.hh * 1.0 * Math.sqrt(Math.max(0.1, 1 - (x / (f.hw * 1.3)) ** 2));
      g.style(S([0.5, 0.68, 0.8], M.ICE));
      g.tube([[x, top + 0.5, z], [x + R.range(-0.05, 0.05), top - R.range(0.3, 1.7), z]], [R.range(0.08, 0.2), 0.006], 6);
    }
  });
  for (const u of [-8.2, -1.6, 6.9]) {
    const p = f.pt(u, -f.hh * 0.72 + 1.5, 1.7);
    fx.add(W, 'flame', p[0], p[1], p[2], { radius: 0.18, count: 26 });
    ctx.lamp(p[0], p[1] + 0.4, p[2], [1.0, 0.5, 0.13], 10, 1.1);
  }
  chamberLamp(ctx, f, 0, 2.6, 7.5, [0.2, 0.42, 0.8], 11, 0.7);
  chamberLamp(ctx, f, 10, -0.6, 2.2, [1.0, 0.62, 0.24], 9, 0.8);
}

export function iceland(ctx, world) {
  const { water, fx, life, atlas } = world;
  basaltSet(world);
  falls(ctx, world, water, fx, life, atlas);
  stairsUp(ctx, life, atlas);
  geyser(ctx, world, water, fx, life, atlas);
  wilds(ctx, life);
  lupins(ctx, life);
  church(ctx, life);
  turfFarm(ctx, life);
  farm2(ctx, life);
  flocks(ctx, life);
  road(ctx, life, atlas);
  coastline(ctx, water, fx, life, atlas);
  puffins(ctx, life);
  harbour(ctx, water, life, atlas);
  openSea(ctx, water, life);
  glacierIce(ctx, water, life);
  burial(ctx, fx, life);

  water.river(W, 'glacier', fallRiver, { speed: 2.6, widen: 1.35, foam: (s) => (s > fallRiver.length - 40 ? 0.6 : 0.12) });
  water.river(W, 'glacier', lowRiver, { speed: 2.0, widen: 1.35, from: 25, lift: -0.02, foam: (s) => (s < 60 ? smooth(60, 0, s) * 0.9 : 0.07) });
  // spindrift off the ice cap
  fx.add(W, 'snowWisp', 1900, 5 + 188, -505, { radius: 40, scale: 1.7 });
  fx.add(W, 'snowWisp', 1950, 5 + 170, -430, { radius: 26, scale: 1.2, count: 26 });
  // ravens over the highland
  const R = rng(404);
  for (let i = 0; i < 18; i++) {
    const cx = R.range(950, 1250), cz = R.range(-240, 200), rr = R.range(20, 70), sp = R.range(0.08, 0.2) * (R.chance(0.5) ? 1 : -1), ph = R() * TAU, h = R.range(92, 140);
    life.custom(ctx, 'b', 'raven', (t, o) => {
      const a = ph + t * sp;
      o.x = cx + Math.cos(a) * rr;
      o.z = cz + Math.sin(a) * rr;
      o.y = h + Math.sin(a * 2.3 + ph) * 3;
      o.yaw = heading(-Math.sin(a) * sp, Math.cos(a) * sp);
    }, { act: R.chance(0.4) ? BACT.flap : BACT.soar });
  }
}

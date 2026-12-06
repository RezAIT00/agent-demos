// Kenya, wedge 7: the Maasai Mara. Golden grass under flat-topped thorns, a brown
// river with the migration pouring through it, a Maasai boma, big game, safari
// trucks and balloons; an aardvark's burrow laid open on the clockwise face.
import { Geo, M } from '../geo.js';
import { S, chair, pot, crate, signBoard } from '../kit.js';
import { Path, ACT, AACT, BACT } from '../life.js';
import { rock, linePoints, stroll, cavityFrame, caveShell, chamberLamp } from './common.js';
import { heading, facing } from './taj.js';
import { scatter } from '../vegetation.js';
import { fadeRange } from '../instances.js';
import { propMaterial } from '../../render/props.js';
import { mara, CROSSING, HIPPO_POOL, VILLAGE, LIONS, VULTURE_TREE, ELEPHANTS, GIRAFFES, KOPJES, WATERHOLE, safariTrack, villageTrack } from '../../layout/kenya.js';
import { TAU, lerp, clamp, smooth, rng, noise2, fbm } from '../../lib/math.js';
import { HALF_ANGLE } from '../../config.js';

const W = 7;
const TAN = Math.tan(HALF_ANGLE);
const SAFARI_CAMP = { x: 1486, z: -292 };
const BALLOON = { x: 1438, y: 29, z: 128 };

let ATLAS = null, FX = null;

export function kenya(ctx, world) {
  const { water, fx, life } = world;
  ATLAS = world.atlas;
  FX = fx;
  defineSets(world);
  waters(ctx, water);
  village(ctx, life);
  crossing(ctx, life, fx);
  hippos(ctx, life, fx);
  predators(ctx, life);
  giants(ctx, life, fx);
  herds(ctx, life);
  safaris(ctx, life, fx);
  safariCamp(ctx, life, fx);
  balloons(ctx, life, fx);
  landscape(ctx);
  burrow(ctx, life);
}

const inside = (x, z, margin = 4) => Math.abs(z) < Math.min(x * TAN, Math.sqrt(Math.max(0, 2200 * 2200 - x * x))) - margin;
const riverClear = (x, z, margin = 2) => { const n = mara.near(x, z); return n.d > n.w * 0.5 + margin; };

// ===========================================================================
// species of our own: termite spires, candelabra euphorbia, cut thorn
// ===========================================================================
function termiteGeo(level) {
  const g = new Geo();
  const sides = level === 0 ? 16 : level === 1 ? 8 : 5;
  const spire = (cx, cz, h, rad, seed) => {
    const steps = level === 2 ? 3 : level === 1 ? 5 : 11;
    const rings = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const rr = rad * Math.pow(1 - t, 0.72) * (1 + 0.5 * Math.pow(1 - t, 5)) + 0.05;
      rings.push(Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * TAU;
        const n = 1 + noise2(Math.cos(a) * 2.1 + seed, t * 5 + Math.sin(a) * 2.1) * 0.42 + noise2(a * 6 + seed, t * 11) * 0.14;
        return [cx + Math.cos(a) * rr * n + noise2(t * 3, seed) * 0.14, t * h - 0.15, cz + Math.sin(a) * rr * n];
      }));
    }
    g.loft(rings, { closed: true, caps: true, smooth: false, flip: true });
  };
  g.style(S([0.36, 0.135, 0.05], M.ROCK, 0));
  spire(0, 0, 2.8, 1.05, 1);
  spire(0.7, 0.35, 1.55, 0.6, 4);
  if (level < 2) { spire(-0.62, 0.5, 1.15, 0.48, 7); spire(-0.2, -0.75, 0.8, 0.42, 9); }
  return g.build();
}

function euphorbiaGeo(level) {
  const g = new Geo(), r = rng(913);
  if (level === 2) {
    g.style(S([0.05, 0.105, 0.03], M.PLAIN, 0.85));
    g.sphere(0, 4.7, 0, 2.2, 1.7, 2.2, 9, 6);
    g.style(S([0.14, 0.1, 0.07], M.BARK));
    g.cylinder(0, 0, 0, 0.32, 0.26, 3.4, 5, false);
    return g.build();
  }
  g.style(S([0.14, 0.1, 0.07], M.BARK));
  g.tube([[0, -0.2, 0], [0.05, 1.4, 0], [0, 2.7, 0]], [0.36, 0.28, 0.25], level ? 5 : 10, { caps: false });
  const arms = level ? 13 : 28;
  for (let i = 0; i < arms; i++) {
    const a = i * 2.399, d = r.range(0.35, 2.1), top = r.range(4.5, 6.3) - d * 0.28;
    const c = Math.cos(a), s = Math.sin(a);
    g.style(S([0.06 * r.range(0.8, 1.35), 0.14 * r.range(0.8, 1.2), 0.035], M.PLAIN, 0.7, 0, 0.08));
    g.tube([[c * 0.1, r.range(2.1, 3.1), s * 0.1], [c * d * 0.72, 3.35, s * d * 0.72], [c * d, 4.1, s * d], [c * d * 1.04, top, s * d * 1.04]], [0.13, 0.14, 0.145, 0.065], level ? 4 : 8);
  }
  return g.build();
}

function thornGeo(level) {
  const g = new Geo(), r = rng(517);
  if (level === 2) {
    g.style(S([0.15, 0.108, 0.068], M.PLAIN, 0.9));
    g.sphere(0, 0.45, 0, 1.2, 0.95, 1.2, 8, 5);
    return g.build();
  }
  const n = level ? 22 : 74;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, el = r.range(0.05, 1.35), len = r.range(0.7, 1.8);
    const k = r.range(0.7, 1.35);
    g.style(S([0.18 * k, 0.13 * k, 0.085 * k], M.BARK));
    const base = [r.range(-0.55, 0.55), r.range(-0.08, 0.45), r.range(-0.55, 0.55)];
    const mid = [base[0] + Math.cos(a) * Math.cos(el) * len * 0.5, base[1] + Math.sin(el) * len * 0.5 + r.range(-0.2, 0.2), base[2] + Math.sin(a) * Math.cos(el) * len * 0.5];
    const a2 = a + r.range(-1.1, 1.1);
    const tip = [mid[0] + Math.cos(a2) * len * 0.45, Math.max(0.05, mid[1] + r.range(-0.15, 0.45)), mid[2] + Math.sin(a2) * len * 0.45];
    g.tube([base, mid, tip], [level ? 0.055 : 0.038, level ? 0.034 : 0.022, 0.004], 3, { caps: false });
    // long white thorns on the nearest bushes
    if (level === 0 && i % 3 === 0) {
      g.style(S([0.55, 0.48, 0.34], M.PLAIN, 0.7));
      for (const q of [0.35, 0.7]) {
        const p = [lerp(base[0], mid[0], q), lerp(base[1], mid[1], q), lerp(base[2], mid[2], q)];
        g.tube([p, [p[0] + r.range(-0.1, 0.1), p[1] + r.range(0.02, 0.12), p[2] + r.range(-0.1, 0.1)]], [0.007, 0.001], 3, { caps: false });
      }
    }
  }
  return g.build();
}

function defineSets(world) {
  const levels = (build, size, d) => [[0, d[0], 48, 0b0011], [d[0], d[1], 160, 0b0010], [d[1], d[2], 480, 0]].map(([near, far, cell, shadow], i) => ({
    geometry: build(i), near, far, cell, shadow, size, material: propMaterial({ instanced: true, lod: fadeRange(near, far) }),
  }));
  world.defineSet('termite', levels(termiteGeo, 3, [100, 420, 2600]));
  world.defineSet('euphorbia', levels(euphorbiaGeo, 7, [130, 520, 3200]));
  world.defineSet('thornbrush', levels(thornGeo, 2.5, [70, 260, 1900]));
}

// ===========================================================================
// the Mara and the waterhole
// ===========================================================================
function waters(ctx, water) {
  water.river(W, 'mara', mara, { speed: 1.5, widen: 1.18 });
  const poly = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * TAU;
    return [WATERHOLE.x + Math.cos(a) * (WATERHOLE.r - 0.5), WATERHOLE.z + Math.sin(a) * (WATERHOLE.r - 0.5) / 1.4];
  });
  water.pond(W, 'mara', poly, WATERHOLE.level, { section: false });
}

// ===========================================================================
// the Maasai boma
// ===========================================================================
function hut(ctx, R, x, z, yaw, big = false) {
  const y = ctx.h(x, z);
  const g = ctx.detail(x, z), m = ctx.micro(x, z);
  const L = R.range(2.3, 2.75) * (big ? 1.12 : 1), Wd = R.range(1.55, 1.85), H = R.range(1.68, 1.95);
  const k = R.range(0.82, 1.2);
  const ex = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.66);
  const ring = (t, h, n = 32) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a);
    const wob = 1 + noise2(c * 3.1 + x, s * 3.1 + h * 2) * 0.07 * (t > 0.2 ? 1 : 0);
    return [ex(c) * L * t * wob, h + noise2(a * 3 + z, h * 4) * 0.035, ex(s) * Wd * t * wob];
  });
  ctx.block(x, z, L + 0.2, Wd + 0.2, yaw, y + H + 0.3);
  g.at(x, y, z, yaw, () => {
    // walls of sticks smeared with mud and dung
    g.style(S([0.215 * k, 0.12 * k, 0.058 * k], M.PLASTER, 0.95));
    g.loft([ring(1.0, -0.2), ring(1.035, 0.45), ring(1.0, 1.05), ring(0.92, H * 0.84), ring(0.7, H * 0.96), ring(0.36, H * 1.02), ring(0.02, H * 1.035)], { closed: true, caps: false, smooth: true, flip: true });
    // grass bundles tied over the crown
    g.style(S([0.33 * k, 0.215 * k, 0.085 * k], M.THATCH, 0.9));
    g.loft([ring(0.965, H * 0.82 + 0.02), ring(0.73, H * 0.96 + 0.05), ring(0.37, H * 1.02 + 0.065), ring(0.02, H * 1.035 + 0.07)], { closed: true, caps: false, smooth: true, flip: true });
  });
  m.at(x, y, z, yaw, () => {
    // low doorway with its stick frame, a little porch wall and the smoke hole window
    const fz = Wd * 1.02 + 0.03;
    m.style(S([0.012, 0.007, 0.004], M.PLAIN, 1));
    m.box(0.55, 0, fz - 0.02, 0.7, 1.18, 0.08);
    m.box(-1.0, 1.0, fz - 0.07, 0.22, 0.2, 0.06);
    m.style(S([0.2, 0.125, 0.065], M.BARK));
    for (const s of [0.17, 0.93]) m.tube([[s, 0, fz + 0.05], [s + (s < 0.5 ? 0.03 : -0.03), 1.26, fz + 0.02]], 0.045, 5);
    m.tube([[0.1, 1.24, fz + 0.04], [1.0, 1.26, fz + 0.04]], 0.05, 5);
    for (let i = 0; i < 20; i++) {
      const sx = -L * 0.85 + (i / 19) * L * 1.7;
      if (sx > 0.05 && sx < 1.05) continue;
      m.tube([[sx, 0, fz - 0.02 - Math.pow(Math.abs(sx) / L, 6) * 0.5], [sx + R.range(-0.07, 0.07), R.range(0.5, 1.1), fz - 0.03 - Math.pow(Math.abs(sx) / L, 6) * 0.5]], 0.017, 3);
    }
    m.style(S([0.2 * k, 0.11 * k, 0.052 * k], M.PLASTER, 0.95));
    m.rbox(1.22, 0, fz + 0.38, 0.22, 1.05, 0.75, 0.09);
    // firewood, gourds and a three-legged stool by the door
    m.style(S([0.19, 0.11, 0.055], M.BARK));
    for (let i = 0; i < 22; i++) {
      const row = Math.floor(i / 8), c = i % 8;
      m.tube([[-1.7 + c * 0.1 + row * 0.04, 0.06 + row * 0.1, fz + 0.1], [-1.7 + c * 0.1 + R.range(-0.04, 0.04), 0.07 + row * 0.1, fz + 0.75]], 0.042, 4);
    }
    for (let i = 0; i < 3; i++) m.at(1.65 + i * 0.28, 0, fz + 0.2 + (i % 2) * 0.22, 0, () => pot(m, R.range(0.55, 0.9), S([0.38, 0.19, 0.05], M.WOOD, 0.7)));
    m.style(S([0.14, 0.08, 0.04], M.WOOD));
    m.cylinder(-0.45, 0.26, fz + 0.9, 0.2, 0.2, 0.07, 10, true);
    for (let i = 0; i < 3; i++) m.tube([[-0.45 + Math.cos(i * 2.09) * 0.16, 0, fz + 0.9 + Math.sin(i * 2.09) * 0.16], [-0.45, 0.28, fz + 0.9]], 0.025, 4);
  });
}

function cookFire(ctx, x, z, y = null, { smoke = true, light = 1 } = {}) {
  const gy = y ?? ctx.h(x, z);
  const d = ctx.detail(x, z), r = rng(Math.floor(x * 13 + z * 7) + 99991);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    d.style(S([0.14, 0.11, 0.09], M.ROCK, 0.05));
    d.sphere(x + Math.cos(a) * 0.55, gy + 0.06, z + Math.sin(a) * 0.55, r.range(0.12, 0.19), r.range(0.1, 0.16), r.range(0.12, 0.19), 7, 5);
  }
  d.style(S([0.05, 0.03, 0.02], M.BARK));
  for (let i = 0; i < 5; i++) { const a = i * 1.26; d.tube([[x + Math.cos(a) * 0.45, gy + 0.05, z + Math.sin(a) * 0.45], [x, gy + 0.28, z]], 0.055, 5); }
  d.style(S([1.0, 0.34, 0.04], M.EMBER, 0, 1.6));
  d.sphere(x, gy + 0.08, z, 0.3, 0.1, 0.3, 10, 5);
  FX.add(W, 'flame', x, gy + 0.22, z, { radius: 0.24, scale: 1.1, count: 30 });
  FX.add(W, 'sparks', x, gy + 0.6, z, { radius: 0.2 });
  if (smoke) FX.add(W, 'wisp', x, gy + 1.2, z, { radius: 0.25, scale: 0.9, count: 24 });
  if (light) ctx.lamp(x, gy + 0.9, z, [1.0, 0.46, 0.12], 9, 1.5 * light);
}

function village(ctx, life) {
  const R = rng(7111);
  const V = VILLAGE;
  const gy = ctx.h(V.x, V.z);
  const polar = (a, r) => [V.x + Math.cos(a) * r, V.z + Math.sin(a) * r];
  const gate = (a, half) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < half || Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < half;

  // fifteen houses in a ring, doors to the cattle
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + 0.17;
    if (gate(a, 0.3)) continue;
    const [x, z] = polar(a, 33 + R.range(-1.2, 1.2));
    hut(ctx, R, x, z, facing(V.x - x, V.z - z) + R.range(-0.12, 0.12), i % 5 === 0);
  }
  // the thorn enclosure, laid two and three deep
  for (const [rad, step] of [[44, 1.15], [45.7, 1.35], [47, 2.1]]) {
    const n = Math.floor((TAU * rad) / step);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R.range(-0.006, 0.006);
      if (gate(a, 0.075)) continue;
      const [x, z] = polar(a, rad + R.range(-0.45, 0.45));
      const k = R.range(0.8, 1.25);
      ctx.add('thornbrush', x, null, z, R() * TAU, [R.range(0.85, 1.15), R.range(0.9, 1.45), R.range(0.85, 1.15)], [k, k, k]);
    }
  }
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU;
    if (gate(a, 0.12)) continue;
    const [x, z] = polar(a, 45.4);
    ctx.block(x, z, 2.3, 1.6, -a + Math.PI / 2, ctx.h(x, z) + 1.6);
  }
  // gate posts
  for (const base of [0, Math.PI]) for (const s of [-0.085, 0.085]) {
    const [x, z] = polar(base + s, 45);
    const d = ctx.detail(x, z);
    d.style(S([0.17, 0.11, 0.065], M.BARK));
    d.tube([[x, ctx.h(x, z) - 0.2, z], [x + R.range(-0.1, 0.1), ctx.h(x, z) + 2.1, z + R.range(-0.1, 0.1)]], [0.16, 0.11], 7);
  }

  // the inner kraal: crooked posts and woven rails
  const KR = 15;
  const nk = Math.floor((TAU * KR) / 1.15);
  const post = [];
  for (let i = 0; i < nk; i++) {
    const a = (i / nk) * TAU;
    if (Math.abs(a - 1.4) < 0.17) { post.push(null); continue; }
    const [x, z] = polar(a, KR + R.range(-0.18, 0.18));
    const y = ctx.h(x, z), h = R.range(1.15, 1.55);
    const d = ctx.detail(x, z);
    d.style(S([0.2, 0.13, 0.07], M.BARK));
    d.tube([[x, y - 0.2, z], [x + R.range(-0.08, 0.08), y + h * 0.55, z + R.range(-0.08, 0.08)], [x + R.range(-0.16, 0.16), y + h, z + R.range(-0.16, 0.16)]], [0.085, 0.065, 0.045], 6);
    post.push([x, y, z]);
  }
  for (let i = 0; i < nk; i++) {
    const a = post[i], b = post[(i + 1) % nk];
    if (!a || !b) continue;
    const d = ctx.detail(a[0], a[2]);
    d.style(S([0.17, 0.115, 0.065], M.BARK));
    for (const h of [0.42, 0.78, 1.08]) d.tube([[a[0], a[1] + h + R.range(-0.06, 0.06), a[2]], [(a[0] + b[0]) / 2 + R.range(-0.1, 0.1), a[1] + h + R.range(-0.1, 0.1), (a[2] + b[2]) / 2 + R.range(-0.1, 0.1)], [b[0], b[1] + h + R.range(-0.06, 0.06), b[2]]], 0.032, 4);
  }
  // cattle and goats penned inside
  const COAT = [[1, 1, 1], [0.45, 0.3, 0.2], [1.35, 1.3, 1.2], [0.75, 0.55, 0.4], [0.2, 0.17, 0.16], [1.1, 0.85, 0.6]];
  for (let i = 0; i < 34; i++) {
    const a = i * 2.399, r = 2.2 + Math.sqrt((i + 0.5) / 34) * 10.6;
    const [x, z] = polar(a, r);
    life.animal(ctx, i % 3 === 0 ? 'cow' : 'zebu', x, null, z, R() * TAU, { act: R.pick([AACT.idle, AACT.idle, AACT.graze, AACT.graze, AACT.lie]), tint: R.pick(COAT), scale: i % 7 === 0 ? 0.55 : 0.92 });
  }
  for (let i = 0; i < 24; i++) {
    const [x, z] = polar(R() * TAU, R.range(1, 13));
    life.animal(ctx, 'sheep', x, null, z, R() * TAU, { act: R.pick([AACT.idle, AACT.graze, AACT.walk]), tint: R.pick([[0.55, 0.4, 0.26], [0.95, 0.9, 0.8], [0.3, 0.2, 0.14]]), scale: R.range(0.62, 0.82) });
  }

  // women at their beadwork: hides spread with collars and bangles
  const BEADS = [[0.85, 0.85, 0.8], [0.02, 0.12, 0.6], [0.9, 0.6, 0.02], [0.65, 0.02, 0.02], [0.02, 0.35, 0.1], [0.9, 0.3, 0.02]];
  for (const [a, rad] of [[0.62, 27.5], [2.35, 27], [3.9, 27.5], [5.55, 26.5]]) {
    const [x, z] = polar(a, rad);
    const y = ctx.h(x, z);
    const d = ctx.detail(x, z), m = ctx.micro(x, z);
    d.style(S([0.3, 0.17, 0.08], M.HIDE));
    d.cylinder(x, y + 0.005, z, 1.25, 1.25, 0.03, 18, true);
    for (let i = 0; i < 26; i++) {
      const bx = x + R.range(-0.95, 0.95), bz = z + R.range(-0.95, 0.95);
      const rr = R.range(0.07, 0.17);
      m.style(S(R.pick(BEADS), M.PAINT, 0.3));
      const pts = Array.from({ length: 15 }, (_, q) => { const t = (q / 14) * TAU; return [bx + Math.cos(t) * rr, y + 0.052, bz + Math.sin(t) * rr]; });
      m.tube(pts, 0.016, 4, { caps: false });
      if (i % 2) { m.style(S(R.pick(BEADS), M.PAINT, 0.3)); const p2 = pts.map(([px, py, pz]) => [bx + (px - bx) * 0.74, py, bz + (pz - bz) * 0.74]); m.tube(p2, 0.012, 4, { caps: false }); }
    }
    for (let i = 0; i < 4; i++) {
      const t = (i / 4) * TAU + a, wx = x + Math.cos(t) * 1.55, wz = z + Math.sin(t) * 1.55;
      life.person(ctx, i === 3 ? 'woman' : 'shuka', wx, y - 0.02, wz, heading(x - wx, z - wz), { act: ACT.crosslegged });
    }
    // two visitors crouching to look
    life.person(ctx, 'photog', x + 2.4, null, z + 0.4, heading(-1, -0.15), { act: ACT.photo });
  }

  // the warriors' jumping dance, singers behind, visitors watching
  const dx = V.x + 22.5, dz = V.z + 1;
  for (let i = 0; i < 9; i++) {
    const z = dz - 6.4 + i * 1.6, x = dx + Math.pow((i - 4) / 4, 2) * -1.9;
    life.person(ctx, 'shuka', x, null, z, heading(1, -(i - 4) * 0.08), { act: ACT.volley, scale: R.range(1.0, 1.07), phase: R() * TAU });
  }
  for (let i = 0; i < 13; i++) {
    const z = dz - 7 + i * 1.15, x = dx - 3.4 - (i % 2) * 0.9 - Math.pow((i - 6) / 6, 2) * 1.2;
    life.person(ctx, 'shuka', x, null, z, heading(1, R.range(-0.2, 0.2)), { act: i % 4 === 1 ? ACT.wave : ACT.idle });
  }
  for (let i = 0; i < 11; i++) {
    const z = dz - 7 + i * 1.4 + R.range(-0.4, 0.4), x = dx + 8 + R.range(-1, 2.2);
    life.person(ctx, i % 3 ? 'photog' : 'woman', x, null, z, heading(dx - x, (dz - z) * 0.35), { act: i % 3 ? ACT.photo : ACT.idle });
  }

  // herders with their staffs, women crossing the yard, children chasing about
  const yard = new Path(ctx, Array.from({ length: 20 }, (_, i) => polar((i / 20) * TAU, 23 + Math.sin(i * 2.3) * 3)), { closed: true });
  stroll(life, ctx, ['shuka', 'shuka', 'shuka', 'shuka', 'woman'], yard, 22, { lane: 1.8, speed: [0.5, 1.2] });
  for (let i = 0; i < 12; i++) {
    const [cx, cz] = polar([0.85, 1.9, 4.4][i % 3] + R.range(-0.2, 0.2), R.range(19.5, 28));
    const rad = R.range(1.6, 3.4), w = R.range(1.4, 2.2) * R.sign(), ph = R() * TAU;
    life.custom(ctx, 'p', 'shuka', (t, out) => {
      const a = ph + (t * w) / rad;
      out.x = cx + Math.cos(a) * rad; out.z = cz + Math.sin(a) * rad;
      out.y = gy;
      out.yaw = heading(-Math.sin(a) * Math.sign(w), Math.cos(a) * Math.sign(w));
      out.phase = (t * Math.abs(w) * 3.2 + ph) % TAU;
    }, { act: ACT.run, scale: R.range(0.55, 0.72) });
  }
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU, [x, z] = polar(a, R.range(18, 29));
    if (Math.abs(x - dx) < 12 && Math.abs(z - dz) < 10) continue;
    life.person(ctx, 'shuka', x, null, z, R() * TAU, { act: R.pick([ACT.idle, ACT.idle, ACT.work, ACT.sit, ACT.wave]) });
  }
  for (const a of [0.45, 1.45, 2.75, 3.55, 4.75, 5.85]) {
    const [x, z] = polar(a, 29.2);
    cookFire(ctx, x, z, null, { light: a % 2 > 1 ? 1 : 0.7 });
    const d = ctx.detail(x, z);
    d.at(x + 1.1, ctx.h(x + 1.1, z), z + 0.3, a, () => pot(d, 1.1, S([0.03, 0.025, 0.02], M.METAL, 0.8)));
  }
  // a great shade fig by the gate and elders on a log beneath it
  const [tx, tz] = [V.x - 26, V.z - 14];
  ctx.add('mango', tx, null, tz, 1.2, 1.25);
  const d = ctx.detail(tx, tz);
  d.style(S([0.18, 0.11, 0.06], M.BARK));
  d.tube([[tx - 1.8, ctx.h(tx, tz) + 0.3, tz + 3.2], [tx + 1.8, ctx.h(tx, tz) + 0.32, tz + 3.4]], 0.24, 10);
  for (let i = 0; i < 4; i++) life.person(ctx, 'shuka', tx - 1.3 + i * 0.85, ctx.h(tx, tz) + 0.04, tz + 3.3, heading(0.1 * (i - 1.5), 1), { act: ACT.sit });

  // water carriers on the track, down to the river and home again
  const toRiver = new Path(ctx, linePoints(villageTrack, 12, villageTrack.length * 0.42), { closed: false });
  stroll(life, ctx, ['shuka', 'woman', 'shuka', 'shuka'], toRiver, 24, { lane: 0.9, speed: [0.9, 1.4], act: ACT.carry });
  const fromWest = new Path(ctx, linePoints(villageTrack, 12, 0, villageTrack.length * 0.4), { closed: false });
  stroll(life, ctx, ['shuka', 'shuka', 'man'], fromWest, 12, { lane: 0.9, speed: [0.8, 1.3] });

  // herds driven out round the boma by red-cloaked herders
  const graze = new Path(ctx, Array.from({ length: 22 }, (_, i) => polar((i / 22) * TAU, 72 + Math.sin(i * 1.7) * 13 + Math.sin(i * 0.9) * 8)), { closed: true });
  for (let i = 0; i < 46; i++) {
    const bunch = Math.floor(i / 23);
    life.walk(ctx, i % 4 === 0 ? 'cow' : 'zebu', graze, { category: 'a', speed: 0.55, offset: bunch * graze.length * 0.5 + (i % 23) * 1.7 + R.range(-1, 1), lane: R.range(-6, 6), tint: R.pick(COAT), scale: i % 9 === 0 ? 0.6 : 0.95 });
  }
  for (let i = 0; i < 6; i++) {
    const bunch = Math.floor(i / 3);
    life.walk(ctx, 'shuka', graze, { speed: 0.55, offset: bunch * graze.length * 0.5 - 4 + (i % 3) * 17, lane: [8, -8, 7.5][i % 3] });
  }
}

// ===========================================================================
// the crossing: the migration pouring over the ford, crocodiles waiting
// ===========================================================================
function crossing(ctx, life, fx) {
  const R = rng(7202);
  const level = CROSSING.y;
  const path = new Path(ctx, [[1150, -74], [1224, -36], [1284, 4], [1324, 17], [1346, 20], [1370, 23], [1394, 26], [1420, 34], [1462, 56], [1530, 76], [1612, 108]], { closed: false });
  const L = path.length;
  const mover = (kind, s0, lat, v, ph, scale, tint) => {
    const o = {};
    life.custom(ctx, 'a', kind, (t, out) => {
      const s = (s0 + v * t) % L;
      path.at(s, o, lat + Math.sin(t * 0.37 + ph) * 0.8);
      const n = mara.near(o.x, o.z);
      const wet = smooth(n.w * 0.5 + 3, n.w * 0.5 - 2, n.d);
      const h = ctx.h(o.x, o.z);
      // through the shallows they bound; in the deeps only backs and heads show
      const leap = Math.max(0, Math.sin(s * 1.5 + ph)) * 0.42 * wet;
      out.x = o.x; out.z = o.z;
      out.y = Math.max(h, level - 1.0) + leap;
      out.yaw = o.yaw + Math.sin(t * 0.8 + ph * 3) * 0.1;
      out.phase = (s * 2.2 + ph) % TAU;
      out.hidden = s < 4 || s > L - 4;
    }, { act: AACT.run, scale, tint });
  };
  const N = 330;
  for (let i = 0; i < N; i++) {
    const k = R.range(0.8, 1.15);
    mover('wildebeest', ((i + R() * 1.4) / N) * L, R.gauss() * 4.4, 3.3 + R.range(-0.12, 0.12), R() * TAU, i % 11 === 0 ? 0.6 : R.range(0.92, 1.06), [k, k, k]);
  }
  for (let i = 0; i < 20; i++) mover('zebra', ((i + R()) / 20) * L, R.gauss() * 3.5 + (i % 2 ? 4 : -4), 3.3 + R.range(-0.15, 0.15), R() * TAU, R.range(0.92, 1.04), [1, 1, 1]);

  // water thrown up all along the ford
  for (let i = 0; i < 9; i++) {
    const x = 1349 + i * 4.6, z = 20.4 + i * 0.7 + R.range(-3.5, 3.5);
    const n = mara.near(x, z);
    if (n.d > n.w * 0.5) continue;
    fx.add(W, 'spray', x, level + 0.08, z, { radius: 3.0, scale: 0.55, count: 120 });
    if (i % 2 === 0) fx.add(W, 'surfSpray', x, level + 0.2, z + R.range(-2, 2), { radius: 2.2, scale: 0.4, count: 8 });
  }
  // dust boiling up off both banks
  for (let k = 0; k < 6; k++) {
    const o = {};
    fx.trail(W, (t) => {
      path.at((k * L / 6 + 3.3 * t) % L, o);
      const n = mara.near(o.x, o.z);
      return { x: o.x, y: n.d < n.w * 0.5 + 6 ? -60 : ctx.h(o.x, o.z) + 0.6, z: o.z };
    }, { count: 70, life: 4.5, size: [1.2, 6.0], color: [0.66, 0.43, 0.22], opacity: 0.2, rise: 0.55, radius: 3.5 });
  }
  // the press on the west bank, hesitating, and those already across
  for (const [cx, cz, rx, rz, n, face] of [[1318, 4, 12, 14, 70, 0.2], [1424, 52, 22, 15, 46, 0.5], [1300, -30, 20, 18, 40, 0.9]]) {
    for (let i = 0; i < n; i++) {
      const x = cx + R.range(-rx, rx), z = cz + R.range(-rz, rz);
      if (!riverClear(x, z, 1.5)) continue;
      life.animal(ctx, i % 9 === 0 ? 'zebra' : 'wildebeest', x, null, z, face + R.range(-0.7, 0.7), { act: R.pick([AACT.idle, AACT.idle, AACT.walk, AACT.graze]), scale: R.range(0.85, 1.04) });
    }
  }

  // crocodiles: eyes and ridged backs, now and then a lunge into the column
  for (const [x, z, off, period] of [[1356, 33, 0, 13], [1369, 11, 4.2, 11], [1379, 37, 7.7, 17], [1363, 42, 2.0, 23], [1372, 3, 9, 19]]) {
    const toX = x, toZ = 23 + (x - 1370) * 0.3;
    const dx = toX - x, dz = toZ - z, l = Math.hypot(dx, dz) || 1;
    life.custom(ctx, 'a', 'croc', (t, out) => {
      const u = (((t + off) % period) + period) % period / period;
      const k = u > 0.82 ? Math.sin(((u - 0.82) / 0.18) * Math.PI) : 0;
      out.x = x + (dx / l) * k * 3.4 + Math.sin(t * 0.13 + off) * 0.8;
      out.z = z + (dz / l) * k * 3.4;
      out.y = level - 0.46 + k * 0.55 + Math.sin(t * 0.7 + off) * 0.02;
      out.yaw = heading(dx, dz) + Math.sin(t * 0.21 + off) * 0.14 * (1 - k);
      out.phase = (t * (1.2 + k * 8) + off) % TAU;
    }, { act: AACT.swim, scale: 1.05 });
    fx.add(W, 'spray', x + (dx / l) * 2.6, level + 0.05, z + (dz / l) * 2.6, { radius: 0.9, scale: 0.45, count: 30 });
  }
  // two more basking open-mouthed on the mud
  for (const [s, side] of [[CROSSING.s - 58, 1], [CROSSING.s + 52, -1], [CROSSING.s + 60, -1]]) {
    const o = mara.at(s, {});
    const n = mara.near(o.x, o.z);
    const x = o.x - o.tz * (n.w * 0.5 + 1.8) * side, z = o.z + o.tx * (n.w * 0.5 + 1.8) * side;
    life.animal(ctx, 'croc', x, null, z, heading(o.x - x, o.z - z) + R.range(0.5, 1.1), { act: AACT.lie });
  }
}

// ===========================================================================
// the hippo pool and the river birds
// ===========================================================================
function hippos(ctx, life, fx) {
  const R = rng(7303);
  const P = HIPPO_POOL;
  const n = mara.near(P.x, P.z);
  const tx = n.tx, tz = n.tz, width = n.w;
  for (let i = 0; i < 17; i++) {
    const along = (i - 8) * 3.1 + R.range(-1.4, 1.4), across = R.range(-0.27, 0.27) * width;
    const x = P.x + tx * along - tz * across, z = P.z + tz * along + tx * across;
    const level = mara.near(x, z).y;
    const yaw = R() * TAU, ph = R() * TAU, calf = i % 6 === 2;
    life.custom(ctx, 'a', 'hippo', (t, out) => {
      out.x = x + Math.sin(t * 0.09 + ph) * 0.8;
      out.z = z + Math.cos(t * 0.07 + ph) * 0.8;
      out.y = level - (calf ? 0.66 : 1.18) + Math.sin(t * 0.45 + ph) * 0.12;
      out.yaw = yaw + Math.sin(t * 0.11 + ph) * 0.4;
      out.phase = (t * 0.8 + ph) % TAU;
    }, { act: i % 5 === 0 ? AACT.drink : AACT.idle, scale: calf ? 0.55 : R.range(0.94, 1.1) });
    if (i % 4 === 0) fx.add(W, 'spray', x + 1.6, level + 0.1, z, { radius: 0.3, scale: 0.55, count: 24 });
  }
  for (const [along, side] of [[-30, 1], [-8, 1], [22, -1]]) {
    const off = width * 0.5 + 9;
    const x = P.x + tx * along - tz * off * side, z = P.z + tz * along + tx * off * side;
    life.animal(ctx, 'hippo', x, null, z, R() * TAU, { act: along === -8 ? AACT.lie : AACT.graze });
  }
  // egrets stalking the shallows along the whole bend
  const o = {};
  for (let i = 0; i < 90; i++) {
    const s = CROSSING.s + R.range(-170, 230);
    mara.at(s, o);
    const m = mara.near(o.x, o.z);
    const side = R.sign(), off = m.w * 0.5 + R.range(-1.6, 2.5);
    const x = o.x - o.tz * off * side, z = o.z + o.tx * off * side;
    if (!inside(x, z) || Math.hypot(x - CROSSING.x, z - CROSSING.z) < 20) continue;
    life.bird(ctx, 'egret', x, Math.max(ctx.h(x, z), m.y - 0.3), z, R() * TAU, { act: R.pick([BACT.perch, BACT.perch, BACT.waddle]) });
  }
  // a skein of egrets low over the water
  for (let i = 0; i < 22; i++) {
    const lag = i * 0.34 + R.range(-0.1, 0.1), side = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.8;
    life.custom(ctx, 'b', 'egret', (t, out) => {
      const a = (t - lag) * 0.115;
      out.x = 1368 + Math.sin(a) * 70 + side;
      out.z = 70 + Math.cos(a) * 150 + side * 0.6;
      out.y = 12 + Math.sin(a * 3 + i) * 1.4;
      out.yaw = heading(Math.cos(a) * 70, -Math.sin(a) * 150);
      out.phase = (t * 4.2 + i * 0.7) % TAU;
    }, { act: BACT.flap });
  }
}

// ===========================================================================
// lions in the shade, vultures on the dead tree
// ===========================================================================
function predators(ctx, life) {
  const R = rng(7404);
  const L = LIONS;
  ctx.add('acacia', L.x - 3, null, L.z - 5, 0.6, [1.75, 1.45, 1.75]);
  ctx.add('acacia2', L.x + 13, null, L.z + 4, 2.1, 1.05);
  const lie = (sp, dx, dz, hx, hz, act = AACT.lie, scale = 1, tint = null) => life.animal(ctx, sp, L.x + dx, null, L.z + dz, heading(hx, hz), { act, scale, tint });
  lie('lion', 0, 0, -1, 0.35);
  lie('lioness', -1.6, 3.4, -0.6, -0.8);
  lie('lioness', 3.2, -1.8, -1, -0.2);
  lie('lioness', -3.8, -2.4, -0.2, 1, AACT.idle);
  lie('lion', 7.5, 3.5, -1, 0.1, AACT.lie, 0.92);
  const CUB = [1.18, 1.1, 0.96];
  lie('lioness', -2.1, 1.3, 0.4, 0.9, AACT.lie, 0.38, CUB);
  lie('lioness', -0.9, 4.9, -1, -0.4, AACT.lie, 0.36, CUB);
  lie('lioness', 2.2, 0.4, -0.8, 0.5, AACT.idle, 0.4, CUB);
  // three cubs tumbling after one another round their mother
  for (let i = 0; i < 3; i++) {
    life.custom(ctx, 'a', 'lioness', (t, out) => {
      const a = t * 1.15 + i * 1.5 + Math.sin(t * 0.7 + i) * 0.5;
      const cx = L.x - 6.4, cz = L.z + 2.2;
      out.x = cx + Math.cos(a) * (1.7 + i * 0.25); out.z = cz + Math.sin(a) * (1.5 + i * 0.2);
      out.y = ctx.h(out.x, out.z) + Math.max(0, Math.sin(t * 5.5 + i * 2)) * 0.18;
      out.yaw = heading(-Math.sin(a), Math.cos(a));
      out.phase = (t * 7 + i) % TAU;
    }, { act: AACT.run, scale: 0.33, tint: CUB });
  }
  // a lioness walking in from the hunt
  const home = new Path(ctx, [[L.x - 62, L.z + 34], [L.x - 40, L.z + 26], [L.x - 18, L.z + 10], [L.x - 9, L.z + 7]], { closed: false });
  life.walk(ctx, 'lioness', home, { category: 'a', speed: 0.75, offset: 14 });

  // the vulture tree: bleached limbs, birds on every one
  const T = VULTURE_TREE, ty = ctx.h(T.x, T.z);
  const g = ctx.geo(T.x, T.z), d = ctx.detail(T.x, T.z);
  g.style(S([0.34, 0.28, 0.21], M.BARK, 0.3));
  g.tube([[T.x, ty - 0.4, T.z], [T.x + 0.3, ty + 2.4, T.z + 0.1], [T.x - 0.15, ty + 4.8, T.z - 0.1]], [0.62, 0.44, 0.34], 12);
  const limbs = [[4.2, 8.4, 0.8], [-3.8, 7.6, 2.0], [-1.0, 10.8, -3.6], [2.0, 11.6, 2.8], [-4.6, 9.8, -1.4], [3.2, 7.0, -3.0], [0.2, 12.8, 0.2]];
  limbs.forEach(([lx, ly, lz], i) => {
    const start = [T.x - 0.1, ty + 3.6 + (i % 3) * 0.55, T.z];
    const mid = [T.x + lx * 0.5 + R.range(-0.4, 0.4), ty + (3.8 + ly) * 0.52, T.z + lz * 0.5 + R.range(-0.4, 0.4)];
    const end = [T.x + lx, ty + ly, T.z + lz];
    g.tube([start, mid, end], [0.24, 0.15, 0.07], 8);
    d.style(S([0.34, 0.28, 0.21], M.BARK, 0.3));
    for (let k = 0; k < 3; k++) {
      const q = R.range(0.3, 0.9);
      const p = [lerp(mid[0], end[0], q), lerp(mid[1], end[1], q), lerp(mid[2], end[2], q)];
      d.tube([p, [p[0] + R.range(-1.3, 1.3), p[1] + R.range(0.2, 1.2), p[2] + R.range(-1.3, 1.3)]], [0.055, 0.012], 4);
    }
    life.bird(ctx, 'vulture', end[0], end[1] + 0.02, end[2], R() * TAU, { act: BACT.perch });
    if (i % 2 === 0) life.bird(ctx, 'vulture', lerp(mid[0], end[0], 0.45), lerp(mid[1], end[1], 0.45) + 0.12, lerp(mid[2], end[2], 0.45), R() * TAU, { act: BACT.perch });
  });
  for (let i = 0; i < 11; i++) {
    const rad = R.range(10, 46), h = R.range(22, 66), w = R.range(0.14, 0.26) * (i % 3 ? 1 : -1), ph = R() * TAU;
    life.custom(ctx, 'b', 'vulture', (t, out) => {
      const a = ph + w * t;
      out.x = T.x - 6 + Math.cos(a) * rad; out.z = T.z + Math.sin(a) * rad;
      out.y = ty + h + Math.sin(t * 0.23 + ph) * 3.5;
      out.yaw = heading(-Math.sin(a) * Math.sign(w), Math.cos(a) * Math.sign(w));
      out.phase = (t * 2.2 + ph) % TAU;
    }, { act: i % 5 === 0 ? BACT.flap : BACT.soar });
  }
  // vultures on the ground squabbling over old bones
  const bx = T.x - 7.5, bz = T.z + 5, by = ctx.h(bx, bz);
  d.style(S([0.72, 0.66, 0.52], M.PLAIN, 0.8));
  d.tube([[bx - 1.1, by + 0.5, bz], [bx + 0.9, by + 0.42, bz + 0.1]], 0.07, 6);
  for (let i = 0; i < 8; i++) {
    const x = bx - 0.9 + i * 0.22;
    for (const s of [-1, 1]) d.tube([[x, by + 0.46, bz], [x + 0.03, by + 0.62, bz + s * 0.36], [x + 0.06, by + 0.3, bz + s * 0.55], [x + 0.08, by + 0.03, bz + s * 0.42]], [0.034, 0.028, 0.02, 0.012], 4);
  }
  d.sphere(bx + 1.35, by + 0.16, bz + 0.2, 0.28, 0.17, 0.17, 9, 6);
  for (const s of [-1, 1]) d.tube([[bx + 1.4, by + 0.26, bz + 0.2 + s * 0.08], [bx + 1.5, by + 0.4, bz + 0.2 + s * 0.42], [bx + 1.72, by + 0.5, bz + 0.2 + s * 0.38]], [0.045, 0.03, 0.006], 5);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.4;
    const x = bx + Math.cos(a) * R.range(1.2, 2.6), z = bz + Math.sin(a) * R.range(1.2, 2.6);
    life.bird(ctx, 'vulture', x, ctx.h(x, z), z, heading(bx - x, bz - z), { act: R.pick([BACT.perch, BACT.waddle]) });
  }

  // kopjes: stacked grey granite, a lioness surveying from the biggest
  for (const k of KOPJES) {
    const R2 = rng(7450 + Math.floor(k.x));
    for (let i = 0; i < 110; i++) {
      const a = R2() * TAU, u = Math.pow(R2(), 0.8);
      const x = k.x + Math.cos(a) * u * k.r * 0.9, z = k.z + Math.sin(a) * u * k.r * 0.9;
      if (!inside(x, z)) continue;
      const size = (1 - u * 0.75) * R2.range(0.9, i < 12 ? 5.4 : 2.7);
      const v = R2.range(0.8, 1.2);
      rock(ctx, x, z, size, [0.25 * v, 0.185 * v, 0.13 * v], { kind: i % 2 ? 'rock' : 'rock2', y: ctx.h(x, z) + size * 0.25, squash: R2.range(0.6, 1.0) });
    }
    for (let i = 0; i < 16; i++) {
      const x = k.x + R2.range(-1, 1) * k.r, z = k.z + R2.range(-1, 1) * k.r;
      if (!inside(x, z)) continue;
      ctx.add(R2.pick(['euphorbia', 'scrub', 'drybush', 'euphorbia']), x, null, z, R2() * TAU, R2.range(0.6, 1.15));
    }
  }
  const k = KOPJES[0];
  const flat = ctx.h(k.x, k.z) + 4.2;
  rock(ctx, k.x - 2, k.z + 3, 5.6, [0.27, 0.2, 0.14], { y: flat - 1.7, squash: 0.5, yaw: 0.4 });
  life.animal(ctx, 'lioness', k.x - 2.4, flat + 0.15, k.z + 3, heading(-1, 0.2), { act: AACT.lie });
  life.animal(ctx, 'lion', k.x - 0.4, flat + 0.05, k.z + 4.6, heading(-0.7, -0.7), { act: AACT.lie });

  // a baboon troop on the inner rocks
  const b = KOPJES[1];
  for (let i = 0; i < 34; i++) {
    const a = R() * TAU, r = R.range(4, b.r + 16);
    const x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r;
    life.animal(ctx, 'monkey', x, null, z, R() * TAU, { act: R.pick([AACT.idle, AACT.idle, AACT.walk, AACT.graze, AACT.lie]), scale: R.range(0.75, 1.25), tint: [0.55, 0.52, 0.36] });
  }
}

// ===========================================================================
// elephants and giraffes
// ===========================================================================
function giants(ctx, life, fx) {
  const R = rng(7505);
  const E = ELEPHANTS;
  const round = new Path(ctx, [[E.x - 34, E.z - 8], [E.x - 10, E.z - 30], [E.x + 28, E.z - 18], [E.x + 40, E.z + 16], [E.x + 8, E.z + 36], [E.x - 26, E.z + 24]], { closed: true });
  const herd = [[0, 0, 1.12], [8, 1.5, 1.0], [12.5, -1.2, 0.46], [17.5, 0.8, 0.97], [26, -1.8, 0.92], [30, 1.4, 0.42], [36, 0, 1.04], [54, 2, 0.86]];
  herd.forEach(([back, lane, scale]) => {
    life.walk(ctx, 'elephant', round, { category: 'a', speed: 0.9, offset: 90 - back, lane, scale, stride: 1.8 / Math.max(0.6, scale) });
  });
  const o = {};
  fx.trail(W, (t) => { round.at(90 - 14 + 0.9 * t, o); return { x: o.x, y: ctx.h(o.x, o.z) + 0.4, z: o.z }; }, { count: 90, life: 6, size: [0.9, 4.6], color: [0.62, 0.38, 0.2], opacity: 0.2, rise: 0.45, radius: 2.4 });
  // the flight camera walks alongside the middle of the herd
  const h = {};
  ctx.world.heroes.elephants = (t) => { round.at(90 - 16 + 0.9 * t, h); return [h.x, ctx.h(h.x, h.z), h.z, h.hx, h.hz]; };
  // two drinking at the waterhole
  for (const [a, s] of [[2.6, 1.05], [2.95, 0.55]]) {
    const x = WATERHOLE.x + Math.cos(a) * (WATERHOLE.r + 0.5), z = WATERHOLE.z + Math.sin(a) * (WATERHOLE.r + 0.5) / 1.4;
    life.animal(ctx, 'elephant', x, null, z, heading(WATERHOLE.x - x, WATERHOLE.z - z), { act: AACT.drink, scale: s });
  }
  // and a bull alone among the thorns
  life.animal(ctx, 'elephant', 1205, null, 196, heading(-0.4, -1), { act: AACT.graze, scale: 1.18 });

  // giraffes browsing the crowns
  const G = GIRAFFES;
  for (const [dx, dz, s] of [[0, 0, 1.0], [12, -9, 0.94], [-13, 7, 0.72], [22, 11, 1.05], [-6, -16, 0.9]]) {
    const x = G.x + dx, z = G.z + dz;
    const yaw = R() * TAU;
    ctx.add('acacia2', x + Math.cos(yaw) * 5.2, null, z - Math.sin(yaw) * 5.2, R() * TAU, 0.72);
    life.animal(ctx, 'giraffe', x, null, z, yaw, { act: AACT.idle, scale: s });
  }
  const stroll2 = new Path(ctx, [[G.x - 36, G.z - 34], [G.x + 4, G.z - 44], [G.x + 44, G.z - 20], [G.x + 38, G.z + 30], [G.x - 20, G.z + 34], [G.x - 48, G.z + 4]], { closed: true });
  for (let i = 0; i < 4; i++) life.walk(ctx, 'giraffe', stroll2, { category: 'a', speed: 0.95, offset: i * 9 + (i === 3 ? 90 : 0), lane: R.range(-2.5, 2.5), scale: [1.02, 0.95, 0.62, 1.0][i] });
  life.animal(ctx, 'giraffe', 1222, null, -150, 2.4, { act: AACT.graze });
  life.animal(ctx, 'giraffe', 1236, null, -142, 0.4, { act: AACT.idle, scale: 0.93 });
}

// ===========================================================================
// the great grazing herds
// ===========================================================================
function herds(ctx, life) {
  const R = rng(7606);
  const group = (species, cx, cz, rx, rz, n, { face = null, acts = [AACT.graze, AACT.graze, AACT.graze, AACT.idle, AACT.walk], calf = 8, tint = null } = {}) => {
    const f = face ?? R() * TAU;
    let placed = 0;
    for (let i = 0; i < n * 2 && placed < n; i++) {
      const a = R() * TAU, u = Math.sqrt(R());
      const x = cx + Math.cos(a) * rx * u, z = cz + Math.sin(a) * rz * u;
      if (!inside(x, z, 6) || !riverClear(x, z, 3)) continue;
      const k = R.range(0.85, 1.12);
      life.animal(ctx, species, x, null, z, f + R.range(-0.9, 0.9), { act: R.pick(acts), scale: placed % calf === 3 ? 0.58 : R.range(0.92, 1.06), tint: tint || [k, k, k] });
      placed++;
    }
  };
  group('zebra', 1182, 168, 40, 34, 34);
  group('zebra', 1838, -292, 50, 38, 26);
  group('zebra', 884, -92, 36, 30, 18);
  group('zebra', 1560, 12, 30, 22, 16);
  group('zebra', 1900, 332, 44, 38, 22);
  group('wildebeest', 1204, -124, 62, 48, 90);
  group('wildebeest', 1500, -66, 46, 40, 56);
  group('wildebeest', 1896, 44, 56, 70, 66);
  group('wildebeest', 742, 190, 60, 40, 34);
  group('wildebeest', 1580, 420, 60, 46, 40);
  group('wildebeest', 1110, 330, 70, 55, 60);
  group('buffalo', 1884, 190, 34, 30, 26, { acts: [AACT.graze, AACT.idle, AACT.lie] });
  group('buffalo', 1120, -300, 40, 30, 18);
  group('zebra', 632, -120, 34, 30, 14);
  // the plain the camera crosses on its way to the gap
  group('zebra', 1466, 318, 30, 22, 26);
  group('wildebeest', 1392, 392, 40, 30, 48);
  group('wildebeest', 1484, 262, 24, 16, 18);
  group('zebra', 1318, 372, 26, 20, 16);
  for (const [x, z, s] of [[1436, 300, 1.02], [1447, 291, 0.9], [1424, 311, 0.66], [1398, 328, 1.05], [1340, 428, 0.96]]) {
    ctx.add('acacia2', x + 4.8, null, z, R() * TAU, 0.74);
    life.animal(ctx, 'giraffe', x, null, z, R() * TAU, { act: AACT.idle, scale: s });
  }
  // Maasai herders bringing the cattle in
  const drove = new Path(ctx, [[1296, 446], [1352, 440], [1408, 436], [1402, 462], [1350, 470], [1300, 466]], { closed: true });
  for (let i = 0; i < 34; i++) {
    life.walk(ctx, 'zebu', drove, { category: 'a', speed: 0.7, offset: i * 1.7 + R.range(-0.5, 0.5), lane: R.range(-4.5, 4.5), scale: R.range(0.82, 1.02), tint: R.pick([[0.55, 0.3, 0.16], [0.9, 0.85, 0.75], [0.22, 0.14, 0.09], [0.75, 0.5, 0.28]]) });
  }
  for (let i = 0; i < 4; i++) life.walk(ctx, 'shuka', drove, { speed: 0.7, offset: i * 19 - 3, lane: i % 2 ? 6 : -6 });

  // zebra and buffalo at the waterhole
  for (let i = 0; i < 16; i++) {
    const a = -0.6 + (i / 16) * 3.0 + R.range(-0.07, 0.07);
    const x = WATERHOLE.x + Math.cos(a) * (WATERHOLE.r - 0.2), z = WATERHOLE.z + Math.sin(a) * (WATERHOLE.r - 0.2) / 1.4;
    life.animal(ctx, i % 7 === 6 ? 'wildebeest' : 'zebra', x, null, z, heading(WATERHOLE.x - x, WATERHOLE.z - z) + R.range(-0.2, 0.2), { act: R.chance(0.7) ? AACT.drink : AACT.idle, scale: R.range(0.8, 1.03) });
  }
  for (let i = 0; i < 6; i++) {
    const x = WATERHOLE.x + R.range(-12, 12), z = WATERHOLE.z - R.range(4, 12);
    life.animal(ctx, 'buffalo', x, WATERHOLE.level - 0.95, z, R() * TAU, { act: AACT.idle });
  }
  for (let i = 0; i < 22; i++) {
    const a = R() * TAU;
    const x = WATERHOLE.x + Math.cos(a) * (WATERHOLE.r - R.range(0.4, 3)), z = WATERHOLE.z + Math.sin(a) * (WATERHOLE.r - 1.5) / 1.4;
    life.bird(ctx, 'egret', x, Math.max(ctx.h(x, z), WATERHOLE.level - 0.28), z, R() * TAU, { act: R.pick([BACT.perch, BACT.waddle]) });
  }
  // zebra filing along their own path
  const file = new Path(ctx, [[1500, 288], [1580, 306], [1660, 296], [1730, 262], [1736, 240]], { closed: false });
  for (let i = 0; i < 16; i++) life.walk(ctx, 'zebra', file, { category: 'a', speed: 1.1, offset: i * 3.3 + R.range(-0.5, 0.5), lane: R.range(-1, 1) });
  // ostriches striding about in the open
  for (const [cx, cz, rad, n] of [[1830, -132, 22, 5], [906, 262, 18, 4], [1150, -30, 20, 3]]) {
    for (let i = 0; i < n; i++) {
      const r = rad * R.range(0.5, 1.2), w = (R.range(0.8, 1.6) / r) * R.sign(), ph = R() * TAU;
      life.custom(ctx, 'b', 'ostrich', (t, out) => {
        const a = ph + w * t;
        out.x = cx + Math.cos(a) * r; out.z = cz + Math.sin(a) * r * 0.7;
        out.y = ctx.h(out.x, out.z) + Math.abs(Math.sin(t * 4.2 + ph)) * 0.06;
        out.yaw = heading(-Math.sin(a) * Math.sign(w), Math.cos(a) * 0.7 * Math.sign(w));
        out.phase = (t * 8.4 + ph) % TAU;
      }, { act: BACT.waddle, scale: R.range(0.92, 1.08) });
    }
  }
}

// ===========================================================================
// safari trucks
// ===========================================================================
function truckSign(ctx, x, y, z, a) {
  const d = ctx.micro(x, z);
  for (const s of [1, -1]) {
    d.at(x, y, z, a, () => d.at(-0.75, 1.0, s * 0.925, s > 0 ? 0 : Math.PI, () => signBoard(d, ATLAS['safari'], 0, 0, 0, 1.5, 0.32, { emissive: 0.04, depth: 0.012 })));
  }
}

// a truck pulled up with its passengers standing in the open hatch
function parkedSafari(ctx, life, R, x, z, tx, tz) {
  const y = ctx.h(x, z);
  const a = heading(tx - x, tz - z) + 1.15;
  life.vehicle(ctx, 'safari', x, y, z, a);
  truckSign(ctx, x, y, z, a);
  ctx.block(x, z, 2.5, 1.1, a, y + 3.2);
  const put = (lx, ly, lz, yaw, kind, act) => life.person(ctx, kind, x + lx * Math.cos(a) + lz * Math.sin(a), y + ly, z - lx * Math.sin(a) + lz * Math.cos(a), yaw, { act, scale: 0.97 });
  const look = heading(tx - x, tz - z);
  put(-1.75, 0.82, -0.1, look + R.range(-0.2, 0.2), 'photog', ACT.photo);
  put(-0.85, 0.84, 0.2, look + R.range(-0.2, 0.2), 'photog', ACT.photo);
  put(0.05, 0.8, -0.15, look + R.range(-0.3, 0.3), 'woman', ACT.photo);
  put(0.62, 0.92, -0.42, a, 'man', ACT.sit);
}

function safaris(ctx, life, fx) {
  const R = rng(7707);
  const pts = linePoints(safariTrack, 14).slice(0, -1);
  const loop = new Path(ctx, pts, { closed: true });
  const riders = () => [
    { kind: 'man', x: 0.55, y: 0.92, z: -0.42, yaw: 0, act: ACT.sit },
    { kind: 'photog', x: -0.78, y: 0.92, z: 0.4, yaw: -Math.PI / 2, act: ACT.sit },
    { kind: 'woman', x: -0.78, y: 0.92, z: -0.4, yaw: Math.PI / 2, act: ACT.sit },
    { kind: 'photog', x: -1.78, y: 0.92, z: 0.38, yaw: -Math.PI / 2, act: ACT.sit },
    { kind: 'photog', x: -1.5, y: 0.78, z: -0.2, yaw: Math.PI / 2, act: ACT.photo },
  ];
  for (let i = 0; i < 4; i++) {
    const offset = (i / 4) * loop.length + R.range(-12, 12);
    life.drive(ctx, 'safari', loop, { speed: 4.6, offset, riders: riders(), yOff: 0.0 });
    const o = {};
    fx.trail(W, (t) => { loop.at(offset + 4.6 * t, o); return { x: o.x - o.hx * 3.2, y: o.y + 0.35, z: o.z - o.hz * 3.2 }; }, { count: 70, life: 5, size: [0.7, 4.4], color: [0.66, 0.35, 0.18], opacity: 0.27, rise: 0.55, radius: 0.8 });
  }
  const west = new Path(ctx, linePoints(villageTrack, 14), { closed: false });
  for (let i = 0; i < 2; i++) {
    const offset = i * west.length * 0.9 + 60;
    life.drive(ctx, 'safari', west, { speed: 6, offset, riders: riders(), lane: 0 });
    const o = {};
    fx.trail(W, (t) => { west.at(offset + 6 * t, o); return { x: o.x - o.hx * 3.2, y: o.y + 0.35, z: o.z - o.hz * 3.2 }; }, { count: 70, life: 5, size: [0.7, 4.4], color: [0.66, 0.35, 0.18], opacity: 0.27, rise: 0.55, radius: 0.8 });
  }
  parkedSafari(ctx, life, R, LIONS.x - 15, LIONS.z + 9, LIONS.x, LIONS.z);
  parkedSafari(ctx, life, R, LIONS.x - 11, LIONS.z - 14, LIONS.x, LIONS.z);
  parkedSafari(ctx, life, R, 1318, 52, 1362, 24);
  parkedSafari(ctx, life, R, 1424, -8, 1380, 24);
  parkedSafari(ctx, life, R, 1064, 58, VILLAGE.x + 24, VILLAGE.z);
  parkedSafari(ctx, life, R, ELEPHANTS.x - 46, ELEPHANTS.z + 16, ELEPHANTS.x, ELEPHANTS.z);
}

// ===========================================================================
// a tented camp below the south kopje
// ===========================================================================
function safariCamp(ctx, life, fx) {
  const R = rng(7808);
  const C0 = SAFARI_CAMP;
  const tent = (x, z, a) => {
    const y = ctx.h(x, z);
    const g = ctx.detail(x, z);
    ctx.block(x, z, 2.3, 1.9, a, y + 2.5);
    g.at(x, y, z, a, () => {
      g.style(S([0.14, 0.09, 0.05], M.BOARDS));
      g.box(0, 0, 0, 4.4, 0.18, 3.6);
      g.style(S([0.42, 0.34, 0.19], M.SAIL, 0.85));
      // walls and a ridged roof of canvas
      const wall = 1.4, top = 2.45;
      for (const s of [-1, 1]) {
        g.quad([-2, 0.18, s * 1.6], [2, 0.18, s * 1.6], [2, wall, s * 1.6], [-2, wall, s * 1.6]);
        g.quad([2, 0.18, s * 1.6], [-2, 0.18, s * 1.6], [-2, wall, s * 1.6], [2, wall, s * 1.6]);
        g.quad([-2.15, wall - 0.06, s * 1.8], [2.15, wall - 0.06, s * 1.8], [2.15, top, 0], [-2.15, top, 0]);
        g.quad([2.15, wall - 0.06, s * 1.8], [-2.15, wall - 0.06, s * 1.8], [-2.15, top, 0], [2.15, top, 0]);
      }
      for (const ex of [-2, 2]) {
        g.quad([ex, 0.18, -1.6], [ex, 0.18, 1.6], [ex, wall, 1.6], [ex, wall, -1.6]);
        g.quad([ex, 0.18, 1.6], [ex, 0.18, -1.6], [ex, wall, -1.6], [ex, wall, 1.6]);
        g.triangle([ex, wall, -1.6], [ex, wall, 1.6], [ex, top - 0.04, 0]);
        g.triangle([ex, wall, 1.6], [ex, wall, -1.6], [ex, top - 0.04, 0]);
      }
      // the open door, lamplit within
      g.style(S([0.95, 0.55, 0.2], M.LAMP, 0, 0.1));
      g.box(2.012, 0.2, 0, 0.012, 1.2, 0.9);
      g.style(S([0.42, 0.34, 0.19], M.SAIL, 0.85));
      for (const s of [-1, 1]) g.quad([2.05, 0.2, s * 0.45], [2.35, 0.2, s * 0.95], [2.3, 1.4, s * 0.9], [2.05, 1.4, s * 0.45]);
      // guy ropes and pegs
      g.style(S([0.4, 0.34, 0.22], M.ROPE));
      for (const ex of [-2.1, 2.1]) for (const s of [-1, 1]) g.tube([[ex, wall - 0.05, s * 1.78], [ex * 1.25, 0.02, s * 2.7]], 0.012, 3);
      g.style(S([0.55, 0.4, 0.14], M.WOOD));
      g.tube([[2.15, 0, 0], [2.15, top, 0]], 0.05, 6);
    });
    const lx = x + Math.cos(a) * 2.5, lz = z - Math.sin(a) * 2.5;
    g.style(S([1.0, 0.68, 0.28], M.LAMP, 0, 1.4));
    g.sphere(lx, y + 1.5, lz, 0.09, 0.14, 0.09, 8, 5);
    ctx.lamp(lx, y + 1.7, lz, [1.0, 0.62, 0.26], 6, 0.9);
  };
  for (let i = 0; i < 7; i++) {
    const a = 0.35 + (i / 7) * TAU * 0.82;
    const x = C0.x + Math.cos(a) * 17, z = C0.z + Math.sin(a) * 17;
    if (!inside(x, z, 6)) continue;
    tent(x, z, heading(C0.x - x, C0.z - z));
  }
  cookFire(ctx, C0.x, C0.z, null, { light: 1.4 });
  const y = ctx.h(C0.x, C0.z);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU, x = C0.x + Math.cos(a) * 2.7, z = C0.z + Math.sin(a) * 2.7;
    const d = ctx.detail(x, z);
    d.at(x, ctx.h(x, z), z, facing(C0.x - x, C0.z - z), () => chair(d, S([0.35, 0.25, 0.12], M.WOOD)));
    if (i % 3 !== 2) life.person(ctx, R.pick(['man', 'woman', 'hiker', 'photog']), x, ctx.h(x, z), z, heading(C0.x - x, C0.z - z), { act: ACT.sit });
  }
  // a long table laid for supper under a fly sheet
  const tx = C0.x + 8, tz = C0.z - 3;
  const ty = ctx.h(tx, tz);
  const d = ctx.detail(tx, tz);
  d.style(S([0.2, 0.11, 0.055], M.WOOD));
  d.box(tx, ty + 0.72, tz, 1.1, 0.07, 4.4);
  for (const sx of [-0.45, 0.45]) for (const sz of [-2, 0, 2]) d.box(tx + sx, ty, tz + sz, 0.09, 0.72, 0.09);
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1, z = tz - 1.6 + Math.floor(i / 2) * 1.6;
    d.at(tx + side * 0.95, ty, z, facing(-side, 0), () => chair(d, S([0.35, 0.25, 0.12], M.WOOD)));
    life.person(ctx, i % 3 ? 'woman' : 'man', tx + side * 0.95, ty, z, heading(-side, 0), { act: ACT.sit });
    d.style(S([0.8, 0.8, 0.75], M.PAINT, 0.4));
    d.cylinder(tx + side * 0.3, ty + 0.79, z, 0.13, 0.14, 0.025, 12, true);
  }
  d.style(S([0.4, 0.33, 0.18], M.SAIL, 0.8));
  d.quad([tx - 2.2, ty + 2.55, tz - 3], [tx + 2.2, ty + 2.4, tz - 3], [tx + 2.2, ty + 2.4, tz + 3], [tx - 2.2, ty + 2.55, tz + 3]);
  d.quad([tx - 2.2, ty + 2.55, tz + 3], [tx + 2.2, ty + 2.4, tz + 3], [tx + 2.2, ty + 2.4, tz - 3], [tx - 2.2, ty + 2.55, tz - 3]);
  d.style(S([0.2, 0.12, 0.06], M.WOOD));
  for (const sx of [-2.15, 2.15]) for (const sz of [-2.95, 2.95]) d.cylinder(tx + sx, ty, tz + sz, 0.05, 0.05, sx < 0 ? 2.55 : 2.4, 6);
  for (const sz of [-1.4, 1.4]) { d.style(S([1.0, 0.7, 0.3], M.LAMP, 0, 1.3)); d.sphere(tx, ty + 2.18, tz + sz, 0.09, 0.13, 0.09, 8, 5); ctx.lamp(tx, ty + 2.3, tz + sz, [1.0, 0.66, 0.3], 6, 0.8); }
  for (let i = 0; i < 4; i++) life.person(ctx, 'man', tx + 2.6, null, tz - 2 + i * 1.4, heading(-1, 0), { act: i % 2 ? ACT.work : ACT.carry });
  for (let i = 0; i < 12; i++) {
    const x = C0.x - 7 + R.range(-1.2, 1.2), z = C0.z + 5 + R.range(-1.2, 1.2);
    d.at(x, ctx.h(x, z), z, R() * TAU, () => crate(d, R.range(0.5, 0.8), R.range(0.3, 0.55), R.range(0.35, 0.5), S([0.25, 0.17, 0.08], M.WOOD)));
  }
  for (const [x, z, a] of [[C0.x - 22, C0.z + 6, 0.5], [C0.x - 23, C0.z + 11, 0.75]]) {
    life.vehicle(ctx, 'safari', x, null, z, a);
    truckSign(ctx, x, ctx.h(x, z), z, a);
  }
}

// ===========================================================================
// balloons
// ===========================================================================
function balloon(ctx, life, { path, colors, size = 1, riders = 6, name = 'balloon', seed = 1 }) {
  const R = rng(seed * 977);
  const env = new Geo(), rig = new Geo(), fire = new Geo();
  const profile = [[2.2, 0], [3.5, 1.9], [6.0, 5.0], [8.1, 8.4], [8.9, 11.4], [8.5, 14.2], [6.9, 16.9], [4.2, 18.9], [1.8, 19.8], [0.05, 20.05]];
  const gores = 18;
  for (let i = 0; i < gores; i++) {
    const c = colors[i % colors.length];
    env.style(S(c, M.BALLOON, 0, 0.1));
    env.lathe(0, 0, 0, profile, 4, { a0: (i / gores) * TAU, a1: ((i + 1) / gores) * TAU });
    // the lining, seen from underneath
    env.style(S([c[0] * 0.75, c[1] * 0.65, c[2] * 0.55], M.BALLOON, 0, 0.55));
    env.lathe(0, 0.02, 0, profile.slice(0, 7).map(([r, y]) => [r * 0.985, y]), 4, { a0: ((i + 1) / gores) * TAU, a1: (i / gores) * TAU });
  }
  // a zigzag of small panels round the widest girth, and the load tapes
  for (let i = 0; i < gores * 2; i++) {
    const a0 = (i / (gores * 2)) * TAU, a1 = ((i + 1) / (gores * 2)) * TAU, am = (a0 + a1) / 2;
    const P = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    env.style(S(colors[(i >> 1) % 2 ? 0 : 2 % colors.length], M.BALLOON, 0, 0.08));
    const p0 = P(a0, 9.02, 11.4), p1 = P(a1, 9.02, 11.4), up = P(am, 8.86, 12.9), dn = P(am, 8.82, 9.9);
    env.triangle(p0, up, p1);
    env.triangle(p0, p1, dn);
  }
  rig.style(S([0.06, 0.045, 0.035], M.ROPE));
  for (let i = 0; i < gores; i += 2) {
    const a = (i / gores) * TAU;
    env.style(S([0.07, 0.05, 0.035], M.ROPE));
    env.tube(profile.map(([r, y]) => [Math.cos(a) * r * 1.004, y, Math.sin(a) * r * 1.004]), 0.035, 3, { caps: false });
    rig.tube([[Math.cos(a) * 2.2, 0.02, Math.sin(a) * 2.2], [Math.cos(a) * 0.75, -2.15, Math.sin(a) * 0.75]], 0.016, 3, { caps: false });
  }
  // burner frame, tanks and the wicker basket
  rig.style(S([0.55, 0.56, 0.58], M.METAL));
  const ring = Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * TAU; return [Math.cos(a) * 0.75, -2.15, Math.sin(a) * 0.75]; });
  rig.tube(ring, 0.045, 6, { caps: false });
  for (const s of [-0.28, 0.28]) { rig.cylinder(s, -2.15, 0, 0.17, 0.17, 0.42, 12, true); rig.cylinder(s, -1.73, 0, 0.1, 0.07, 0.2, 10, true); }
  const FLOOR = -4.75, HX = 1.6, HZ = 1.0, BH = 1.12;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    rig.style(S([0.1, 0.06, 0.035], M.ROPE));
    rig.tube([[sx * HX, FLOOR + BH, sz * HZ], [sx * 0.55, -2.15, sz * 0.5]], 0.045, 6);
  }
  rig.style(S([0.34, 0.2, 0.065], M.ROPE, 0.8));
  rig.box(0, FLOOR - 0.1, 0, HX * 2, 0.12, HZ * 2);
  for (let k = 0; k < 11; k++) {
    const y = FLOOR + 0.04 + k * 0.1;
    rig.style(S(k % 2 ? [0.34, 0.2, 0.065] : [0.26, 0.145, 0.045], M.ROPE, 0.8));
    const o = k % 2 ? 0.012 : 0;
    rig.tube([[-HX - o, y, -HZ - o], [HX + o, y, -HZ - o], [HX + o, y, HZ + o], [-HX - o, y, HZ + o], [-HX - o, y, -HZ - o]], 0.056, 5, { caps: false });
  }
  rig.style(S([0.12, 0.05, 0.025], M.HIDE));
  rig.tube([[-HX, FLOOR + BH + 0.05, -HZ], [HX, FLOOR + BH + 0.05, -HZ], [HX, FLOOR + BH + 0.05, HZ], [-HX, FLOOR + BH + 0.05, HZ], [-HX, FLOOR + BH + 0.05, -HZ]], 0.085, 7, { caps: false });
  // the burner flame
  for (const s of [-0.28, 0.28]) {
    fire.style(S([1.0, 0.45, 0.08], M.LAMP, 0, 3.4));
    fire.lathe(s, 0, 0, [[0.09, 0], [0.2, 0.35], [0.14, 0.9], [0.02, 1.7]], 10);
    fire.style(S([0.55, 0.7, 1.0], M.LAMP, 0, 2.6));
    fire.lathe(s, -0.02, 0, [[0.07, 0], [0.09, 0.18], [0.02, 0.42]], 8);
  }

  const node = ctx.node(0, 0, 0, 0);
  const flameNode = ctx.node(0, -1.55, 0, 0, node);
  ctx.mesh(env, { parent: node, shadow: 0b1110, name });
  ctx.mesh(rig, { parent: node, shadow: 0b0011, name: `${name}-rig` });
  ctx.mesh(fire, { parent: flameNode, shadow: 0, name: `${name}-flame` });
  node.scale.setScalar(size);
  const state = { x: 0, y: 0, z: 0, a: 0 };
  const pose = (t) => {
    const p = path(t);
    state.x = p[0]; state.y = p[1]; state.z = p[2];
    state.a = 0.5 + Math.sin(t * 0.045 + seed) * 0.5;
    return state;
  };
  ctx.on((t) => {
    const p = pose(t);
    node.position.set(p.x, p.y, p.z);
    node.rotation.y = p.a;
    // the burner fires in bursts
    const burst = smooth(0.55, 0.75, Math.sin(t * 0.9 + seed * 2.1) * 0.5 + 0.5 + Math.sin(t * 2.3 + seed) * 0.12);
    const f = 0.12 + burst * (0.9 + Math.sin(t * 37) * 0.1 + Math.sin(t * 23.3) * 0.08);
    flameNode.scale.set(0.55 + burst * 0.5, f, 0.55 + burst * 0.5);
    node.updateMatrixWorld(true);
  });
  for (let i = 0; i < riders; i++) {
    const lx = riders > 1 ? -HX + 0.35 + (i % 4) * ((HX * 2 - 0.7) / 3) : 0;
    const lz = (Math.floor(i / 4) % 2 ? 1 : -1) * (HZ - 0.34);
    const turn = lz > 0 ? -Math.PI / 2 : Math.PI / 2;
    const wob = R.range(-0.4, 0.4);
    life.custom(ctx, 'p', i % 3 === 0 ? 'photog' : i % 3 === 1 ? 'woman' : 'man', (t, out) => {
      const p = pose(t);
      const c = Math.cos(p.a), s = Math.sin(p.a);
      out.x = p.x + (lx * c + lz * s) * size;
      out.z = p.z + (-lx * s + lz * c) * size;
      out.y = p.y + (FLOOR + 0.02) * size;
      out.yaw = p.a + turn + wob;
      out.phase = (t * 0.9 + i) % TAU;
    }, { act: i % 3 === 0 ? ACT.photo : i % 4 === 1 ? ACT.wave : ACT.idle, scale: size * 0.98 });
  }
}

function balloons(ctx, life) {
  const B = BALLOON;
  balloon(ctx, life, {
    seed: 1, name: 'balloon', riders: 8,
    colors: [[0.72, 0.045, 0.02], [0.9, 0.52, 0.015], [0.8, 0.76, 0.62], [0.9, 0.52, 0.015]],
    path: (t) => [B.x + Math.sin((t - 85) * 0.021) * 26, B.y + Math.sin(t * 0.13) * 1.2, B.z + Math.sin((t - 85) * 0.017) * 38],
  });
  balloon(ctx, life, {
    seed: 2, name: 'balloon2', riders: 4, size: 0.95,
    colors: [[0.02, 0.11, 0.42], [0.8, 0.76, 0.62], [0.02, 0.28, 0.16], [0.8, 0.76, 0.62]],
    path: (t) => [1790 + Math.sin(t * 0.013) * 60, 118 + Math.sin(t * 0.09) * 3, -190 + Math.cos(t * 0.011) * 70],
  });
  balloon(ctx, life, {
    seed: 3, name: 'balloon3', riders: 4, size: 0.9,
    colors: [[0.75, 0.2, 0.015], [0.3, 0.015, 0.16], [0.9, 0.62, 0.02]],
    path: (t) => [1120 + Math.sin(t * 0.011 + 2) * 55, 98 + Math.sin(t * 0.11 + 1) * 3, 214 + Math.cos(t * 0.014) * 40],
  });
}

// ===========================================================================
// thorns, grass, riverine forest
// ===========================================================================
// points under the flight path where it comes down to treetop height (t 85.7 to 87.3)
const ELEPHANT_PASS = [[1517, 144], [1535, 156], [1550, 166], [1562, 175], [1572, 182], [1582, 192], [1583, 200], [1576, 208], [1566, 216]];

function landscape(ctx) {
  const clear = (x, z, pad = 0) => {
    if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < VILLAGE.r + 8 + pad) return false;
    if (Math.hypot(x - CROSSING.x, z - CROSSING.z) < 62 + pad) return false;
    if (Math.hypot(x - SAFARI_CAMP.x, z - SAFARI_CAMP.z) < 28 + pad) return false;
    if (Math.hypot(x - LIONS.x, z - LIONS.z) < 24 + pad) return false;
    if (Math.hypot(x - VULTURE_TREE.x, z - VULTURE_TREE.z) < 18 + pad) return false;
    if (Math.hypot(x - WATERHOLE.x, (z - WATERHOLE.z) * 1.4) < WATERHOLE.r + 4 + pad) return false;
    if (safariTrack.near(x, z).d < 5 + pad || villageTrack.near(x, z).d < 5 + pad) return false;
    return true;
  };
  // umbrella thorns, in stands with open plain between
  scatter(ctx, { x0: 330, x1: 2150, spacing: 25, seed: 3 }, (x, z, r) => {
    if (!clear(x, z, 3) || !riverClear(x, z, 8)) return;
    // keep the balloon's patch of sky and the flight's approach open
    if (Math.abs(x - BALLOON.x) < 60 && Math.abs(z - BALLOON.z) < 40) return;
    const stand = fbm(x * 0.009 + 11, z * 0.009, 3);
    if (r() > 0.16 + smooth(0.0, 0.35, stand) * 0.7) return;
    const s = r.range(0.62, 1.35);
    const sp = r.pick(['acacia', 'acacia', 'acacia2']), yaw = r() * TAU, tall = r.range(0.85, 1.15);
    // the flight skims past the elephants at treetop height: no crowns in its way
    // (tested after the random draws, so every other tree stays where it is)
    if (ELEPHANT_PASS.some(([px, pz]) => Math.hypot(x - px, z - pz) < 10 + 7 * s)) return;
    ctx.add(sp, x, null, z, yaw, [s, s * tall, s]);
  });
  // dense gallery forest along the river
  const o = {};
  const R = rng(7909);
  for (let s = 0; s < mara.length; s += 3.4) {
    mara.at(s, o);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const n = mara.near(o.x, o.z);
        const off = n.w * 0.5 + 7 + k * 9 + R.range(-3, 5);
        const x = o.x - o.tz * off * side + R.range(-2, 2), z = o.z + o.tx * off * side + R.range(-2, 2);
        if (!inside(x, z, 5) || !riverClear(x, z, 4.5) || !clear(x, z)) continue;
        if (Math.hypot(x - HIPPO_POOL.x, z - HIPPO_POOL.z) < 34 && k === 0) continue;
        if (noise2(x * 0.035, z * 0.035) < -0.18) continue;
        const sp = R.pick(['mango', 'acacia2', 'mango', 'acacia', 'broad2', 'datepalm']);
        ctx.add(sp, x, null, z, R() * TAU, R.range(0.45, 0.95), sp === 'datepalm' ? null : [R.range(0.8, 1.1), R.range(0.68, 0.84), 0.6]);
      }
      // reeds and rushes at the water's edge
      if (R.chance(0.8)) {
        const width = mara.near(o.x, o.z).w;
        for (let k = 0; k < 4; k++) {
          const off = width * 0.5 + R.range(0.4, 6);
          const x = o.x - o.tz * off * side + R.range(-1.6, 1.6), z = o.z + o.tx * off * side + R.range(-1.6, 1.6);
          if (!inside(x, z, 3) || !riverClear(x, z, 0.2) || Math.hypot(x - CROSSING.x, z - CROSSING.z) < 34) continue;
          ctx.add(R.pick(['reed', 'tallgrass', 'tallgrass']), x, null, z, R() * TAU, R.range(0.55, 1.0), [1.1, 1.15, 0.75]);
        }
      }
    }
  }
  // scrub and wait-a-bit thorn
  scatter(ctx, { x0: 140, x1: 2150, spacing: 12.5, seed: 4 }, (x, z, r) => {
    if (!clear(x, z) || !riverClear(x, z, 5)) return;
    const patch = fbm(x * 0.017 + 31, z * 0.017, 3);
    if (r() > 0.05 + smooth(0.05, 0.4, patch) * 0.45 + (x < 520 ? 0.3 : 0)) return;
    const sp = r.pick(['drybush', 'drybush', 'scrub', 'bush', 'drybush']);
    ctx.add(sp, x, null, z, r() * TAU, r.range(0.55, 1.35), sp === 'bush' ? [1.2, 1.0, 0.7] : null);
  });
  // tussocks of golden grass
  const GOLD_GRASS = [[2.0, 1.18, 0.55], [2.3, 1.38, 0.62], [1.6, 0.9, 0.45], [1.75, 1.2, 0.52]];
  scatter(ctx, { x0: 200, x1: 2150, spacing: 5.4, seed: 5 }, (x, z, r) => {
    if (ctx.terrain.grassAt(W, x, z) < 0.35) return;
    if (r() > 0.62) return;
    if (Math.hypot(x - LIONS.x, z - LIONS.z) < 14) return;
    if (safariTrack.near(x, z).d < 2.6 || villageTrack.near(x, z).d < 2.6) return;
    if (Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < VILLAGE.r + 4) return;
    const s = r.range(0.42, 0.9);
    ctx.add(r.chance(0.7) ? 'tallgrass' : 'tuft', x, null, z, r() * TAU, [s, s * r.range(0.8, 1.2), s], r.pick(GOLD_GRASS));
  });
  // wildflowers after the rains, here and there
  scatter(ctx, { x0: 600, x1: 2100, spacing: 8, seed: 6 }, (x, z, r) => {
    if (fbm(x * 0.021 + 77, z * 0.021, 3) < 0.33 || !clear(x, z) || !riverClear(x, z, 4)) return;
    ctx.add('flowers', x, null, z, r() * TAU, r.range(0.35, 0.55), r.pick([[1.2, 1.0, 0.4], [1.0, 0.95, 0.9], [1.2, 0.6, 0.35]]));
  });
  // termite spires
  scatter(ctx, { x0: 420, x1: 2100, spacing: 63, seed: 7 }, (x, z, r) => {
    if (!clear(x, z) || !riverClear(x, z, 10) || r() > 0.62) return;
    ctx.add('termite', x, null, z, r() * TAU, r.range(0.55, 1.45));
  });
  for (const [x, z] of [[1292, 78], [1440, -36], [1668, -110], [1150, 20], [1760, 30]]) ctx.add('termite', x, null, z, R() * TAU, R.range(1.5, 1.9));
  // candelabra euphorbias and boulders, thickest on the rocky inner tip
  scatter(ctx, { x0: 120, x1: 760, spacing: 21, seed: 8 }, (x, z, r) => {
    if (!clear(x, z)) return;
    const v = r.range(0.8, 1.2);
    if (r() < 0.2) ctx.add('euphorbia', x, null, z, r() * TAU, r.range(0.6, 1.3));
    else if (r() < 0.65) rock(ctx, x, z, r.range(0.8, x < 460 ? 6 : 3), [0.24 * v, 0.17 * v, 0.12 * v], { squash: r.range(0.6, 1) });
  });
  scatter(ctx, { x0: 760, x1: 2150, spacing: 74, seed: 9 }, (x, z, r) => {
    if (!clear(x, z) || !riverClear(x, z, 8)) return;
    if (r() < 0.2) ctx.add('euphorbia', x, null, z, r() * TAU, r.range(0.7, 1.1));
    else if (r() < 0.4) for (let i = 0; i < 4; i++) { const v = r.range(0.8, 1.2); rock(ctx, x + r.range(-3, 3), z + r.range(-3, 3), r.range(0.3, 1.5), [0.24 * v, 0.175 * v, 0.12 * v], {}); }
  });
}

// ===========================================================================
// the secret: an aardvark's burrow cut open beside a termite city
// ===========================================================================
function burrow(ctx, life) {
  const f = cavityFrame(W);
  const R = rng(8001);
  const g = ctx.geo(f.px, f.pz), d = ctx.detail(f.px, f.pz);
  const EARTH = S([0.17, 0.068, 0.032], M.ROCK, 0);
  const floorV = -f.hh * 0.72;
  f.run(g, () => caveShell(g, f, EARTH, { seed: 23, grow: 1.3 }));
  f.run(d, () => {
    // a deep bed of dry grass and leaves
    for (let i = 0; i < 520; i++) {
      const u = R.range(-f.hw * 0.85, f.hw * 0.85), q = R.range(0.2, f.depth * 0.82);
      d.style(S(R.pick([[0.5, 0.34, 0.1], [0.36, 0.23, 0.07], [0.62, 0.46, 0.18]]), M.PLAIN, 0.9));
      const a = R() * TAU, len = R.range(0.18, 0.5);
      d.tube([[u, floorV + R.range(0.02, 0.14), -q], [u + Math.cos(a) * len, floorV + R.range(0.03, 0.2), -q + Math.sin(a) * len]], [0.022, 0.004], 3);
    }
    // roots reaching through the ceiling
    for (let i = 0; i < 46; i++) {
      const u = R.range(-f.hw, f.hw), q = R.range(0.1, f.depth * 0.75);
      const top = f.hh * 1.15 * Math.sqrt(Math.max(0.15, 1 - (u / (f.hw * 1.3)) ** 2)) + 0.5;
      const len = R.range(0.5, i % 6 === 0 ? 2.8 : 1.5);
      d.style(S([0.34, 0.22, 0.11], M.BARK, 0.5));
      d.tube([[u, top, -q], [u + R.range(-0.25, 0.25), top - len * 0.55, -q + R.range(-0.2, 0.2)], [u + R.range(-0.45, 0.45), top - len, -q + R.range(-0.3, 0.3)]], [R.range(0.03, 0.07), 0.022, 0.004], 4);
    }
    // stones, an old horn core and ribs the porcupines dragged in
    for (let i = 0; i < 70; i++) {
      d.style(S([0.3 * R.range(0.7, 1.2), 0.15, 0.07], M.ROCK, 0));
      d.sphere(R.range(-f.hw * 0.95, f.hw * 0.95), floorV + 0.02, -R.range(0.1, f.depth * 0.85), R.range(0.06, 0.32), R.range(0.04, 0.18), R.range(0.06, 0.3), 7, 4);
    }
    d.style(S([0.78, 0.72, 0.55], M.PLAIN, 0.7));
    for (let i = 0; i < 6; i++) { const u = 3.6 + i * 0.16; d.tube([[u, floorV + 0.05, -1.1], [u + 0.04, floorV + 0.36, -1.4], [u + 0.1, floorV + 0.16, -1.75]], [0.03, 0.024, 0.01], 4); }
    d.tube([[4.7, floorV + 0.12, -0.9], [5.15, floorV + 0.3, -1.0], [5.45, floorV + 0.56, -0.9]], [0.11, 0.07, 0.015], 7);
    // a rock python coiled in a side alcove
    const coil = [];
    for (let i = 0; i <= 110; i++) {
      const t = i / 110, a = t * TAU * 3.2, rad = 0.72 - t * 0.42;
      coil.push([-4.6 + Math.cos(a) * rad, floorV + 0.16 + t * 0.34, -2.2 + Math.sin(a) * rad]);
    }
    coil.push([-4.2, floorV + 0.72, -1.6], [-4.0, floorV + 0.7, -1.25]);
    d.style(S([0.2, 0.15, 0.05], M.HIDE, 0.9));
    d.tube(coil, coil.map((p, i) => (i > 108 ? 0.09 : 0.06 + 0.08 * Math.sin((i / coil.length) * Math.PI))), 8);
    // bats roosting overhead
    for (let i = 0; i < 38; i++) {
      const u = 2.2 + R.gauss() * 0.9, q = 2.8 + R.gauss() * 0.8;
      const top = f.hh * 1.1 * Math.sqrt(Math.max(0.15, 1 - (u / (f.hw * 1.3)) ** 2));
      d.style(S([0.035, 0.02, 0.014], M.HIDE));
      d.sphere(u, top - 0.2, -q, 0.07, 0.17, 0.06, 7, 5);
      d.sphere(u, top - 0.4, -q, 0.055, 0.06, 0.055, 6, 4);
      for (const s of [-1, 1]) d.triangle([u + s * 0.02, top - 0.06, -q], [u + s * 0.17, top - 0.2, -q], [u + s * 0.03, top - 0.36, -q]);
    }
  });
  // the family at home
  const out = Math.atan2(-f.nz, f.nx);
  const along = Math.atan2(f.nx, f.nz);
  const at = (u, v, q) => f.pt(u, v, q);
  let p = at(-1.4, floorV, 2.0);
  life.animal(ctx, 'aardvark', p[0], p[1] + 0.06, p[2], along + 0.25, { act: AACT.lie, scale: 1.8 });
  p = at(0.3, floorV, 2.7);
  life.animal(ctx, 'aardvark', p[0], p[1] + 0.05, p[2], along + 2.6, { act: AACT.lie, scale: 0.9 });
  p = at(2.2, floorV, 1.4);
  life.animal(ctx, 'aardvark', p[0], p[1] + 0.05, p[2], along + Math.PI + 0.2, { act: AACT.graze, scale: 1.7 });
  chamberLamp(ctx, f, -2.4, -2.0, 1.2, [1.0, 0.7, 0.38], 9, 1.3);
  chamberLamp(ctx, f, 2.8, -1.6, 2.2, [1.0, 0.6, 0.28], 9, 1.0);
  chamberLamp(ctx, f, 0, -0.9, 4.4, [1.0, 0.5, 0.2], 8, 0.8);

  // tunnels laid open on the face: dark throats with pale spoil-packed rims
  const ground = (u) => { const q = f.pt(u, 0, 0.6); return ctx.h(q[0], q[2]) - f.y; };
  const tunnel = (pts, rad) => {
    f.run(d, () => {
      const curve = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], e = pts[Math.min(pts.length - 1, i + 2)];
        for (let k = 0; k < 8; k++) {
          const t = k / 8, t2 = t * t, t3 = t2 * t;
          const cr = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t3);
          curve.push([cr(0), cr(1)]);
        }
      }
      curve.push(pts[pts.length - 1]);
      // a half-round gallery: stained lip, shaded flanks, black throat, ragged width
      const BANDS = [-1.42, -1.08, -0.8, -0.45, 0, 0.45, 0.8, 1.08, 1.42];
      const DEPTH = [0.0, 0.2, 0.09, 0.045, 0.035, 0.045, 0.09, 0.2, 0.0];
      const TONE = [[0.34, 0.17, 0.08], [0.37, 0.19, 0.09], [0.22, 0.095, 0.045], [0.135, 0.056, 0.028],
        [0.15, 0.063, 0.031], [0.25, 0.11, 0.052], [0.4, 0.21, 0.1], [0.34, 0.17, 0.08]];
      const rows = curve.map((q, i) => {
        const a = curve[Math.max(0, i - 1)], b = curve[Math.min(curve.length - 1, i + 1)];
        const du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1;
        const nu = -dv / l, nv = du / l;
        return BANDS.map((s, k) => {
          const w = rad * 0.82 * (1 + noise2(i * 0.31, rad * 7 + (s < 0 ? 0 : 19)) * 0.42 + noise2(i * 1.17 + k * 3.1, rad * 5) * 0.2);
          return [q[0] + nu * s * w, q[1] + nv * s * w, DEPTH[k] * (0.7 + rad) + 0.004];
        });
      });
      for (let i = 0; i < curve.length - 1; i++) {
        for (let k = 0; k < BANDS.length - 1; k++) {
          const tone = 1 + noise2(i * 0.7, k * 2.3) * 0.3;
          d.style(S([TONE[k][0] * tone, TONE[k][1] * tone, TONE[k][2] * tone], M.ROCK, 0));
          const a = rows[i][k], b = rows[i + 1][k], c = rows[i + 1][k + 1], e = rows[i][k + 1];
          d.quad(a, b, c, e);
          d.quad(e, c, b, a);
        }
        // crumbs and grit kicked out along the lips and trodden into the floor
        for (let m = 0; m < 7; m++) {
          const row = rows[i], next = rows[i + 1], f2 = R();
          const k = R.pick([0, 1, 1, 2, 3, 6, 7, 7, 8]);
          const u = lerp(row[k][0], next[k][0], f2) + R.range(-0.09, 0.09), v = lerp(row[k][1], next[k][1], f2) + R.range(-0.09, 0.09);
          const s = R.range(0.018, 0.075) * (R.chance(0.08) ? 2.1 : 1), t = R.range(0.7, 1.3);
          d.style(S([0.24 * t, 0.105 * t, 0.048 * t], M.ROCK, 0));
          d.sphere(u, v, row[k][2] + 0.01, s, s * R.range(0.55, 0.9), s * 0.7, 6, 4);
        }
      }
    });
  };
  const g0 = ground(-12.5), g1 = ground(11.5);
  tunnel([[-5.6, -0.4], [-7.8, 2.2], [-8.4, 6.5], [-11.2, 10.5], [-10.4, 15.5], [-12.5, g0 - 0.3]], 0.62);
  tunnel([[5.4, 0.2], [7.6, 3.2], [7.0, 7.6], [9.8, 12.4], [9.2, 17.0], [11.5, g1 - 0.3]], 0.55);
  tunnel([[6.0, -1.8], [9.4, -2.6], [12.6, -1.4]], 0.45);
  tunnel([[-8.4, 6.5], [-13.0, 5.4], [-15.2, 6.2]], 0.42);

  // the termites' fungus gardens, in their own galleries off the tunnels
  for (const [cu, cv, rr] of [[13.6, -1.1, 1.5], [-16.2, 6.4, 1.2], [11.4, 7.4, 1.0], [-3.2, 9.4, 1.15], [3.4, 11.8, 0.9]]) {
    f.run(d, () => {
      // a ragged-edged chamber, lighter toward its floor
      const outline = (k, z, seed) => Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * TAU, w = k * (1 + noise2(Math.cos(a) * 2.2 + cu, Math.sin(a) * 2.2 + seed) * 0.32 + noise2(a * 4.3, cv + seed) * 0.12);
        return [cu + Math.cos(a) * rr * w, cv + Math.sin(a) * rr * 0.72 * w, z];
      });
      // fanned from the centre, so a ragged edge can never fold the fill inside out
      const fan = (pts, z) => pts.forEach((a, i) => d.triangle([cu, cv, z], a, pts[(i + 1) % pts.length]));
      d.style(S([0.34, 0.17, 0.08], M.ROCK, 0));
      fan(outline(1.2, 0.02, 3), 0.02);
      d.style(S([0.14, 0.06, 0.03], M.ROCK, 0));
      fan(outline(0.98, 0.04, 3), 0.04);
      d.style(S([0.72, 0.55, 0.32], M.PLASTER, 0.9));
      for (let i = 0; i < 90; i++) {
        const a = R() * TAU, u = Math.sqrt(R()) * rr * 0.78;
        const s = R.range(0.05, 0.17);
        d.sphere(cu + Math.cos(a) * u, cv + Math.sin(a) * u * 0.62 - rr * 0.1, 0.1 + R.range(0, 0.06), s, s * 0.75, s * 0.7, 7, 5);
      }
      d.style(S([0.9, 0.82, 0.62], M.PLAIN, 0.6));
      for (let i = 0; i < 70; i++) {
        const a = R() * TAU, u = Math.sqrt(R()) * rr * 0.9;
        d.sphere(cu + Math.cos(a) * u, cv + Math.sin(a) * u * 0.66, 0.15, 0.035, 0.02, 0.018, 5, 3);
      }
    });
  }
  tunnel([[7.0, 7.6], [9.0, 7.0], [10.6, 7.3]], 0.2);
  tunnel([[-8.4, 6.5], [-5.2, 8.6], [-4.0, 9.2]], 0.2);

  // spoil heaps and a termite spire at the entrances above
  for (const u of [-12.5, 11.5]) {
    const q = f.pt(u, 0, 1.6);
    const y = ctx.h(q[0], q[2]);
    const s = ctx.detail(q[0], q[2]);
    s.style(S([0.4, 0.16, 0.06], M.ROCK, 0));
    s.lathe(q[0], y - 0.2, q[2], [[2.1, 0], [1.3, 0.45], [0.55, 0.75], [0.05, 0.8]], 20, { squash: 0.8 });
    const m = f.pt(u - 2.4, 0, 3.4);
    ctx.add('termite', m[0], null, m[2], R() * TAU, 1.2);
  }
  const e = f.pt(-11.2, 0, 3.0);
  life.animal(ctx, 'aardvark', e[0], null, e[2], out + 0.7, { act: AACT.graze, scale: 1.25 });
}

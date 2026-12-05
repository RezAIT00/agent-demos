// ───────────────────────────────────────────────────────────────────────────
// 1890. Brick works and smoking stacks, gasometers, a steam train over iron
// truss bridges, terraces under their chimney pots, gas lamps, horse trams, a
// canal with its lock and barges, all under a brown haze.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GM, OCC } from '../ground.js';
import { M, MB } from '../mesh.js';
import { AT } from '../atlas.js';
import { LEAF } from '../textures.js';
import { P } from '../particles.js';
import { groundCover } from '../flora.js';
import { Creature, palette } from '../rigs.js';
import { quadruped, quadWalk, quadGraze, quadStand, BEASTS, ANIM, human } from '../models.js';
import { RIVER, riverDist, riverHalfWidth } from '../landform.js';
import { Polyline, TAU, PI, clamp, lerp, smoothstep, fbm2 } from '../util.js';
import { onFace, panel, opening, windowRow, parapet, archBay, archRing, stairs } from '../arch.js';
import { rocks, pebbles, route, lane, loop, bank, flock, fire, ribbon, propSet, fleet, mover } from './common.js';

const RAIL_PTS = [[-420, 230], [-406, 168], [-378, 104], [-322, 58], [-232, 36], [-120, 24], [-66, 6], [-24, -40], [40, -96], [150, -120], [244, -100], [300, -50], [362, 2], [430, 74], [476, 170], [496, 290], [506, 400], [514, 474], [478, 562], [398, 642], [250, 690], [60, 704], [-140, 662], [-298, 572], [-388, 452], [-428, 330]];
const CANAL_Z = 104;
const CANAL = { x0: -290, x1: 318, lock0: 30, lock1: 54, hi: 1.9, lo: 0.7 };
const STREETS = {
  high: [[-338, 196], [-250, 190], [-140, 182], [0, 178], [140, 176], [300, 180], [380, 186]],
  works: [[-300, 76], [-150, 72], [0, 72], [150, 70], [310, 66]],
  wharf: [[-290, 120], [-150, 120], [0, 120], [150, 120], [318, 120]],
  south: [[-130, 560], [0, 556], [150, 540], [300, 550], [372, 566]],
};
const CROSS = [[-282, 52, 178], [-150, 44, 258], [-30, 40, 330], [100, 40, 372], [222, 40, 372], [338, 40, 300]];
const BRIDGE_ROAD = [[-292, 192], [-296, 236], [-318, 300], [-360, 360], [-470, 380], [-620, 345], [-780, 380]];

export default {
  label: '1890',
  baseMat: GM.GRASS,
  water: 'grim',
  haze: [0.46, 0.37, 0.29, 0.0017],
  terrain: { rockTint: [0.86, 0.82, 0.76], tint: [0.84, 0.82, 0.77] },

  shape(S) {
    const g = S.ground;
    const line = new Polyline(RAIL_PTS.map((p) => new THREE.Vector3(p[0], 0, p[1])), true);
    S.railLine = line;
    S.hillTop = g.height(0, -420);
    g.flattenCircle(0, -420, 66, S.hillTop, 30);
    // town ground
    g.flattenPoly([[-300, 40], [330, 40], [370, 200], [320, 300], [-146, 250], [-300, 152]], 3.4, 20);
    // the railway: embankment where low, cutting where it meets the hill
    const v = new THREE.Vector3();
    const heightAt = (s) => {
      line.at(s, v);
      const e = riverDist(v.x, v.z).edge;
      return clamp(11.6 - Math.max(0, e - 10) * 0.062, 4.1, 11.6);
    };
    const N = 900;
    const ys = [];
    for (let i = 0; i < N; i++) ys.push(heightAt((i / N) * line.length));
    for (let pass = 0; pass < 6; pass++) {
      const c = ys.slice();
      for (let i = 0; i < N; i++) ys[i] = (c[(i + N - 3) % N] + c[(i + N - 1) % N] + c[i] + c[(i + 1) % N] + c[(i + 3) % N]) / 5;
    }
    S.railY = (s) => {
      const u = (((s / line.length) % 1) + 1) % 1 * N;
      const i = Math.floor(u);
      return lerp(ys[i % N], ys[(i + 1) % N], u - i);
    };
    // where does the line go under the hill?
    const buried = [];
    for (let i = 0; i < N; i++) {
      line.at((i / N) * line.length, v);
      buried.push(g.height(v.x, v.z) > 14);
    }
    S.portals = [];
    for (let i = 0; i < N; i++) {
      if (buried[i] !== buried[(i + 1) % N]) S.portals.push({ s: ((i + (buried[i] ? 0 : 1)) / N) * line.length, dir: buried[i] ? 1 : -1 });
    }
    S.buriedAt = (s) => buried[Math.floor((((s / line.length) % 1) + 1) % 1 * N) % N];
    g.edit(-460, -160, 540, 730, (x, z, h) => {
      const n = line.nearest(x, z);
      if (n.d > 22 || S.buriedAt(n.s)) return undefined;
      if (riverDist(x, z).edge < 2) return undefined;
      const y = S.railY(n.s);
      // cuttings through the lower slopes
      if (h > y - 0.5) return n.d < 5 ? y - 0.55 : Math.min(h, y - 0.55 + (n.d - 5) * 1.5);
      if (y < 6.6) return Math.max(h, y - 0.55 - Math.max(0, n.d - 3.6) * 0.62);
      return undefined;
    });
    // the canal and its lock
    g.carveAlong([[CANAL.x0 - 6, CANAL_Z], [CANAL.x1 + 6, CANAL_Z]], 6.4, -1.4, 1.2);

    // paint
    g.paintLine(GM.MUD, RIVER.pts, 26, 1);
    g.paintLine(GM.ASH, RIVER.pts, 12, 0.5);
    g.scatterBlobs(GM.DRY, 380, 6, 30, 0.6, (x, z) => riverDist(x, z).edge > 30);
    g.paintPoly(GM.SOIL, [[-350, -100], [-60, -10], [60, -20], [420, -80], [420, 220], [360, 320], [-150, 320], [-350, 200]], 0.72);
    g.paintPoly(GM.GRAVEL, [[-350, -100], [-60, -10], [60, -20], [420, -80], [420, 220], [360, 320], [-150, 320], [-350, 200]], 0.3);
    g.paintPoly(GM.ASH, [[-300, 42], [330, 40], [340, 98], [-300, 98]], 0.75);
    g.scatterBlobs(GM.ASH, 520, 3, 13, 0.6, (x, z) => x > -380 && x < 420 && z > -100 && z < 330);
    g.scatterBlobs(GM.DRY, 160, 3, 9, 0.45, (x, z) => x > -380 && x < 420 && (z > 190 || z < 20) && z > -100 && z < 460);
    for (const st of Object.values(STREETS)) for (let i = 0; i < 70; i++) {
      const k = Math.floor(S.rand() * (st.length - 1)), u = S.rand();
      g.paintBlob(GM.ASH, st[k][0] + (st[k + 1][0] - st[k][0]) * u, st[k][1] + (st[k + 1][1] - st[k][1]) * u + (S.rand() - 0.5) * 9, 0.6 + S.rand() * 2.2, 0.5);
    }
    g.paintPoly(GM.COBBLE, [[-280, 62], [318, 60], [318, 97], [-280, 97]], 0.8);
    g.paintPoly(GM.COBBLE, [[-286, 111], [316, 111], [316, 126], [-286, 126]], 0.9);
    for (const st of Object.values(STREETS)) {
      g.paintLine(GM.COBBLE, st, 9.5, 1);
      g.markLine(st, 5.2, OCC.ROAD);
    }
    for (const [x, z0, z1] of CROSS) {
      g.paintLine(GM.COBBLE, [[x, z0], [x, z1]], 7, 1);
      g.markLine([[x, z0], [x, z1]], 4.2, OCC.ROAD);
    }
    g.paintLine(GM.GRAVEL, BRIDGE_ROAD, 8, 1);
    g.markLine(BRIDGE_ROAD, 4.6, OCC.ROAD);
    g.paintLine(GM.PATH, [[CANAL.x0, CANAL_Z + 9], [CANAL.x1, CANAL_Z + 9]], 3.4, 1);
    g.paintLine(GM.GRAVEL, RAIL_PTS.concat([RAIL_PTS[0]]), 8.5, 1);
    g.markLine(RAIL_PTS.concat([RAIL_PTS[0]]), 6.5, OCC.ROAD);
    g.markRect((CANAL.x0 + CANAL.x1) / 2, CANAL_Z, (CANAL.x1 - CANAL.x0) / 2 + 8, 9, 0, OCC.WATER);
    g.markCircle(0, -420, 66, OCC.KEEP);
    const WAY = [[-30, 40], [-70, 0], [-96, -80], [-116, -168], [-60, -238], [48, -262], [66, -308], [26, -352]];
    S.way = g.gradeAlong(WAY, 4, 9, 5);
    g.paintLine(GM.GRAVEL, WAY, 6, 1);
    g.markLine(WAY, 5, OCC.ROAD);
    // smallholdings and allotments beyond the works
    for (const [x0, z0, x1, z1, crop] of [[-880, 20, -720, 110, 3], [-710, 20, -560, 100, 7], [420, 130, 460, 230, 3], [-120, 740, 90, 830, 1], [110, 740, 290, 830, 4], [-880, 170, -780, 260, 4], [560, 180, 680, 300, 1], [-560, -60, -460, 40, 7]]) {
      g.field([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.1, crop);
    }
  },

  build(S) {
    const g = S.ground;
    const r = S.rand;
    const F = S.flora;
    F.define('plane', 'broad', { h: 13, leaf: 0x8c9460 });
    F.define('elm', 'broad', { h: 18, leaf: 0x909c64 });
    F.define('poplar', 'cypress', { h: 17, leaf: 0x9aa468 });
    F.define('willow', 'willow', { h: 9, leaf: 0xa8a870 });
    F.define('snag', 'snag', { h: 7 });
    F.define('shrub', 'shrub', { h: 1.2, leaf: 0x808c50 });
    F.define('greens', 'shrub', { h: 0.45, leaf: 0x7c9848 }, { band: 'small' });
    F.define('wheat', 'crop', { h: 1.0, leaf: 0xe8c878 });
    F.define('grass', 'clump', { h: 0.55, cell: LEAF.GRASS, leaf: 0xb0ac70, aspect: 0.9, spread: 0.45 }, { cast: false });
    F.define('reed', 'clump', { h: 1.8, cell: LEAF.REED, leaf: 0xa89c70, aspect: 0.5, spread: 0.8 }, { band: 'mid' });

    const K = kit(S);
    railway(S, K);
    canal(S, K);
    works(S, K);
    gasometer(S, 262, 50, 20);
    gasometer(S, 306, 30, 14);
    terraces(S, K);
    streets(S, K);
    yards(S, K);
    civic(S, K);
    hill(S, K);
    riverLife(S, K);
    country(S, K);
    birds(S);

    const mask = OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.KEEP | OCC.FIELD | OCC.PLAZA;
    const town = (x, z) => x > -370 && x < 430 && z > -105 && z < 325;
    F.scatter('elm', 800, (x, z) => (!town(x, z) && fbm2(x / 170 + 4, z / 170 - 2, 3) > 0.15 ? 0.8 : 0.01), { mask, min: 0.6, max: 1.05 });
    F.scatter('plane', 500, (x, z) => (town(x, z) ? 0.03 : fbm2(x / 120, z / 120 + 7, 3) > 0.2 ? 0.7 : 0.02), { mask, min: 0.55, max: 1.0 });
    F.scatter('poplar', 220, (x, z) => { const e = riverDist(x, z).edge; return e > 6 && e < 40 && !town(x, z) ? 0.5 : 0; }, { mask, min: 0.6, max: 1.0, tries: 40 });
    F.scatter('willow', 90, (x, z) => { const e = riverDist(x, z).edge; return e > 2 && e < 18 && !town(x, z) ? 0.7 : 0; }, { mask, min: 0.6, max: 1.0, tries: 60 });
    F.scatter('snag', 60, (x, z) => (town(x, z) ? 0.03 : 0.01), { mask });
    F.scatter('shrub', 1800, (x, z) => (town(x, z) ? 0.08 : 0.4), { mask });
    F.scatter('reed', 900, (x, z) => { const e = riverDist(x, z).edge; return e > -2 && e < 2.5 && !town(x, z) ? 0.7 : 0; }, { mask: OCC.KEEP | OCC.BUILD, tries: 140 });
    F.scatter('grass', 5500, (x, z) => (town(x, z) ? 0.06 : clamp(0.3 + fbm2(x / 40, z / 40, 3), 0, 1)), { mask, min: 0.6, max: 1.25 });
    for (const [x0, z0, x1, z1, name] of [[-880, 20, -720, 110, 'greens'], [420, 130, 460, 230, 'greens'], [-120, 740, 90, 830, 'wheat'], [560, 180, 680, 300, 'wheat']]) {
      for (let x = x0 + 1; x < x1; x += 2.1)
        for (let z = z0 + 1; z < z1; z += 2.1) if (g.free(x, z, OCC.BUILD | OCC.ROAD | OCC.WATER | OCC.KEEP)) F.add(name, x + r.range(-0.3, 0.3), z + r.range(-0.3, 0.3), r.range(0.85, 1.1));
    }
    rocks(S, 'stone', 0x7c746a).scatter(500, (x, z) => (g.height(x, z) > 22 ? 0.6 : 0.04), { min: 0.3, max: 1.8, sink: 0.2, mask });
    pebbles(S, 'pebble', 0x6c645a).scatter(1800, (x, z) => { const e = riverDist(x, z).edge; return e > -1 && e < 8 ? 1 : town(x, z) ? 0.25 : 0.02; }, { mask: OCC.KEEP | OCC.BUILD, tries: 14 });
    groundCover(
      S,
      [
        { cell: LEAF.GRASS, width: 0.5, height: 0.32, color: 0x98a458, sway: 1.0 },
        { cell: LEAF.GRASS, width: 0.45, height: 0.42, color: 0xb0a468, sway: 1.0 },
        { cell: LEAF.SMALL, width: 0.45, height: 0.2, color: 0x78884a, sway: 0.4 },
      ],
      (x, z) => {
        if (!g.free(x, z, OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.FIELD)) return null;
        if (riverDist(x, z).edge < 2 || town(x, z)) return null;
        const n = fbm2(x / 23, z / 23 + 4, 3);
        return [clamp(0.45 + n * 1.2, 0.03, 0.8), n > 0.1 ? 1 : n < -0.12 ? 2 : 0, 0.5 + n, 0.5 + fbm2(x / 51, z / 51, 2)];
      },
    );
  },
};

// ── people and props ──────────────────────────────────────────────────────
function kit(S) {
  const skin = [0xd8a888, 0xc89070, 0xe4bca0, 0xb07c5c];
  const men = palette({ a: [0x24242a, 0x3a2c22, 0x1c2436, 0x34382c, 0x4a4440, 0x2a1c1c], b: [0x1c1a1c, 0x3a342c, 0x282c34], skin, hair: [0x1c120a, 0x4a3018, 0x8a8480, 0x101010] });
  const women = palette({ a: [0x5a2c44, 0x2c3c5c, 0x7a3c28, 0x3c4c3c, 0xb8a890, 0x24202c, 0x6a5a7a], b: [0xd8d0c0, 0x2c2430], skin, hair: [0x2c1a0c, 0x6a4420, 0x181010] });
  const work = palette({ a: [0x6a5c48, 0x4a5058, 0x7a6a54, 0x38302a, 0x8a7a64], b: [0x2c2824, 0x44403a], skin, hair: [0x1c120a, 0x4a3018] });
  const mk = (name, look, anim, p) => new Creature(S, name, human(look), ANIM[anim], { lods: 'person', pal: p });
  const people = {
    gent: mk('vGent', { torso: 'coat', hat: 'top', hold: 'staff' }, 'walk', men),
    man: mk('vMan', { torso: 'suit', hat: 'cap' }, 'walk', men),
    lady: mk('vLady', { torso: 'dress', hat: 'wide' }, 'walk', women),
    woman: mk('vWoman', { torso: 'dress', hat: 'long', hold: 'basket' }, 'carry', women),
    worker: mk('vWorker', { torso: 'shirt', hat: 'cap' }, 'walk', work),
    porter: mk('vPorter', { torso: 'shirt', hat: 'cap', hold: 'sack' }, 'walk', work),
    talk: mk('vTalk', { torso: 'suit', hat: 'cap' }, 'talk', men),
    talkW: mk('vTalkW', { torso: 'dress', hat: 'wide' }, 'talk', women),
    stand: mk('vStand', { torso: 'coat', hat: 'cap' }, 'stand', work),
    shovel: mk('vShovel', { torso: 'shirt', hat: 'cap', hold: 'tool' }, 'work', work),
    sit: mk('vSit', { torso: 'suit', hat: 'top' }, 'sit', men),
    sitW: mk('vSitW', { torso: 'dress', hat: 'wide' }, 'sit', women),
    kneel: mk('vKneel', { torso: 'dress', hat: 'headcloth' }, 'kneel', women),
    child: mk('vChild', { torso: 'shirt', hat: 'cap' }, 'run', work),
    news: mk('vNews', { torso: 'shirt', hat: 'cap', hold: 'papers' }, 'talk', work),
    lamp: mk('vLamp', { torso: 'coat', hat: 'cap', hold: 'lampPole' }, 'spearwalk', work),
    police: mk('vPolice', { torso: 'coat', hat: 'helmet' }, 'walk', palette({ a: [0x14182c], b: [0x0c1020], skin, hair: [0x1c120a] })),
    driver: mk('vDriver', { torso: 'coat', hat: 'top' }, 'sit', men),
  };
  const barrel = propSet(S, 'barrelV', (mb, l) => {
    const seg = l ? 7 : 12;
    mb.set(M.TIMBER, 0x5a3c24);
    mb.lathe(0, 0, [[0.32, 0], [0.42, 0.28], [0.44, 0.5], [0.42, 0.72], [0.32, 1.0], [0.01, 1.0]], seg);
    if (!l) { mb.set(M.IRON, 0x2c2824); for (const [y, rr] of [[0.14, 0.375], [0.86, 0.375]]) mb.lathe(0, 0, [[rr, y - 0.03], [rr + 0.012, y], [rr, y + 0.03]], seg); }
  }, { variants: 1, bands: [[0, 0, 55, 70], [55, 70, 160, 200]], cell: 96 });
  const crate = propSet(S, 'crateV', (mb, l) => {
    mb.set(M.TIMBER, 0x8a6a44);
    mb.box(0, 0, 0, 1.1, 0.9, 0.9);
    if (!l) { mb.set(M.TIMBER, 0x5a4028); for (const y of [0.02, 0.8]) mb.box(0, y, 0, 1.14, 0.08, 0.94); mb.beam([-0.5, 0.08, 0.46], [0.5, 0.82, 0.46], 0.07); mb.beam([-0.5, 0.82, -0.46], [0.5, 0.08, -0.46], 0.07); }
  }, { variants: 1, bands: [[0, 0, 60, 75], [60, 75, 200, 250]], cell: 96 });
  const sack = propSet(S, 'sackV', (mb, l) => {
    mb.set(M.FABRIC, 0x9a8460);
    mb.ellipsoid(0, 0.22, 0, 0.42, 0.26, 0.28, l ? 6 : 10, l ? 4 : 6);
  }, { variants: 1, bands: [[0, 0, 50, 62], [50, 62, 140, 180]], cell: 96 });
  const coal = propSet(S, 'coalV', (mb, l) => {
    mb.set(M.ASPHALT, 0x141416);
    mb.lathe(0, 0, [[2.2, -0.1], [1.5, 0.7], [0.5, 1.25], [0.01, 1.35]], l ? 8 : 16);
    mb.detail(0);
    if (!l) for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 0.4 + (i % 7) * 0.28; mb.ellipsoid(Math.cos(a) * d, Math.max(0.05, 1.2 - d * 0.55), Math.sin(a) * d, 0.17, 0.12, 0.15, 5, 4); }
  }, { variants: 1, bands: [[0, 0, 90, 120], [90, 120, 400, 500]], cell: 128 });
  const lamp = propSet(S, 'lampV', (mb, l) => {
    mb.set(M.IRON, 0x1c1c20);
    mb.cyl(0, 0, 0, 0.14, 0.11, 0.5, l ? 5 : 9, true, true);
    mb.cyl(0, 0.5, 0, 0.07, 0.05, 2.9, l ? 5 : 8, false, true);
    if (!l) { mb.beam([-0.35, 3.0, 0], [0.35, 3.0, 0], 0.04); mb.cone(0, 3.98, 0, 0.3, 0.28, 8); }
    mb.set(M.EMIT, 0xffb458, 0, 0, 3.4);
    mb.cyl(0, 3.4, 0, 0.14, 0.22, 0.55, 6, true, false);
  }, { variants: 1, family: 0, bands: [[0, 0, 110, 140], [140, 140, 900, 1000]], cell: 128 });
  return { people, barrel, crate, sack, coal, lamp };
}

// ── railway ───────────────────────────────────────────────────────────────
function railway(S, K) {
  const mb = S.mb;
  const g = S.ground;
  const r = S.rand;
  const line = S.railLine;
  const P_ = K.people;
  const L = line.length;
  const p = new THREE.Vector3(), t = new THREE.Vector3(), q = new THREE.Vector3();
  const at = (s) => {
    line.at(((s % L) + L) % L, p);
    line.tangent(((s % L) + L) % L, t);
    return [p.x, S.railY(s), p.z, t.x, t.z];
  };
  // rails, sleepers
  const step = 3.2;
  const n = Math.ceil(L / step);
  for (let i = 0; i < n; i++) {
    const s0 = (i / n) * L, s1 = ((i + 1) / n) * L;
    if (S.buriedAt(s0 + 1)) continue;
    const a = at(s0), b = at(s1);
    for (const side of [-0.75, 0.75]) {
      mb.set(M.STEEL, 0x8a8480, 0, 90);
      mb.detail(1);
      mb.beam([a[0] - a[4] * side, a[1] + 0.12, a[2] + a[3] * side], [b[0] - b[4] * side, b[1] + 0.12, b[2] + b[3] * side], 0.09, 0.09);
    }
    mb.detail(2);
    mb.set(M.TIMBER, 0x3a2a1c);
    for (let k = 0; k < 4; k++) {
      const c = at(s0 + (k * step) / 4);
      mb.push(c[0], c[1] - 0.09, c[2], Math.atan2(-c[4], c[3]));
      mb.box(0, 0, 0, 0.26, 0.14, 2.5);
      mb.pop();
    }
    mb.detail(0);
  }
  // viaduct and truss bridges
  const bay = 9.6;
  const nb = Math.floor(L / bay);
  let trussRun = 0;
  for (let i = 0; i < nb; i++) {
    const s0 = (i / nb) * L, s1 = ((i + 1) / nb) * L, sm = (s0 + s1) / 2;
    if (S.buriedAt(sm)) continue;
    const a = at(s0), b = at(s1), m = at(sm);
    const e = riverDist(m[0], m[2]).edge;
    const yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const y = m[1];
    if (e < 9.6) {
      trussRun++;
      mb.push(m[0], 0, m[2], yaw);
      // deck and the wrought iron girders
      mb.set(M.IRON, 0x3c3230);
      mb.box(0, y - 0.75, 0, len + 0.1, 0.45, 5.6);
      for (const side of [-2.9, 2.9]) {
        mb.set(M.IRON, 0x6a3024);
        mb.box(0, y - 0.9, side, len + 0.1, 0.55, 0.4);
        mb.box(0, y + 5.4, side, len + 0.1, 0.4, 0.4);
        mb.beam([-len / 2, y - 0.4, side], [-len / 2, y + 5.6, side], 0.34);
        mb.beam([-len / 2, y - 0.4, side], [0, y + 5.5, side], 0.2);
        mb.beam([len / 2, y - 0.4, side], [0, y + 5.5, side], 0.2);
        mb.beam([0, y - 0.4, side], [0, y + 5.5, side], 0.18);
        mb.detail(2);
        for (let k = -4; k <= 4; k++) for (const yy of [y - 0.62, y + 5.62]) mb.box(k * (len / 9), yy - 0.06, side + Math.sign(side) * 0.22, 0.12, 0.12, 0.08);
        mb.detail(0);
        // gusset plates
        for (const [gx, gy] of [[-len / 2, y - 0.4], [0, y + 5.5], [0, y - 0.4]]) mb.box(gx, gy - 0.35, side, 0.9, 0.7, 0.12);
      }
      mb.set(M.IRON, 0x6a3024);
      mb.beam([-len / 2, y + 5.6, -2.9], [-len / 2, y + 5.6, 2.9], 0.22);
      mb.beam([-len / 2, y + 5.6, -2.9], [len / 2, y + 5.6, 2.9], 0.12);
      mb.beam([-len / 2, y + 5.6, 2.9], [len / 2, y + 5.6, -2.9], 0.12);
      if (trussRun % 3 === 1 || e < -4 === false) {
        if (trussRun % 3 === 1) {
          mb.set(M.ASHLAR, 0x9a8c78);
          mb.box(-len / 2, -7, 0, 2.6, y + 6.2, 7.2);
          mb.box(-len / 2, y - 1.2, 0, 3.2, 0.5, 7.8);
          mb.set(M.BRICK, 0x7a4030, 1);
          mb.box(-len / 2, y - 0.7, -3.9, 1.4, 1.6, 0.8);
          mb.box(-len / 2, y - 0.7, 3.9, 1.4, 1.6, 0.8);
        }
      }
      mb.pop();
      if (trussRun % 3 === 1) S.water.rock(a[0], a[2], 2.6, 1);
    } else {
      trussRun = 0;
      const gy = g.height(m[0], m[2]);
      if (y > 6.6 && y - gy > 2.6) {
        // brick viaduct
        mb.push(m[0], 0, m[2], yaw);
        mb.set(M.BRICK, 0x8a4834, 1);
        mb.box(-len / 2 + 0.7, gy - 1.5, 0, 1.4, y - gy - 3.6 + 1.5 + 0.2, 5.8);
        mb.box(len / 2 - 0.7, gy - 1.5, 0, 1.4, y - gy - 3.6 + 1.5 + 0.2, 5.8);
        archBay(mb, 0, Math.max(gy, y - 3.8), 0, len - 2.8, Math.min(2.8, (len - 2.8) / 2), y - 0.5, 5.8, 10);
        mb.set(M.ASHLAR, 0xb0a08a);
        mb.box(0, y - 0.55, 0, len + 0.1, 0.35, 6.4);
        mb.set(M.BRICK, 0x7a4030, 1);
        for (const side of [-3.0, 3.0]) mb.box(0, y - 0.2, side, len + 0.1, 0.9, 0.35);
        mb.pop();
      }
    }
    if (!S.buriedAt(sm)) g.markCircle(m[0], m[2], 4.5, OCC.ROAD);
  }
  // tunnel portals
  for (const { s, dir } of S.portals) {
    const c = at(s);
    // dir > 0: the track leaves the tunnel going forward
    const yaw = Math.atan2(-c[4] * dir, c[3] * dir);
    mb.push(c[0], c[1], c[2], yaw);
    mb.set(M.ASHLAR, 0x948672);
    mb.box(0, -1, -4.3, 3, 11, 3.2);
    mb.box(0, -1, 4.3, 3, 11, 3.2);
    mb.push(0, 0, 0, PI / 2);
    archBay(mb, 0, 3.6, 0, 5.6, 3.1, 10, 3, 14);
    mb.set(M.ASHLAR, 0xb8a890);
    archRing(mb, 0, 3.6, 0, 5.6, 3.1, 0.8, 3.5, 14);
    mb.pop();
    mb.set(M.ASHLAR, 0xb8a890);
    mb.box(0, 10, 0, 3.6, 0.7, 12.4);
    for (const side of [-1, 1]) {
      mb.set(M.RUBBLE, 0x8a7c66);
      mb.box(0.2, -1, side * 8.2, 2.2, 9, 4.8);
    }
    mb.set(M.PLAIN, 0x060504);
    mb.box(-1.8, -0.6, 0, 0.2, 7.4, 5.7);
    mb.pop();
  }
  // telegraph poles beside the line
  let prev = null;
  for (let s = 0; s < L; s += 34) {
    if (S.buriedAt(s)) { prev = null; continue; }
    const c = at(s);
    const x = c[0] - c[4] * 5.2, z = c[2] + c[3] * 5.2;
    if (riverDist(x, z).edge < 8) { prev = null; continue; }
    const y = Math.max(g.height(x, z), 0.5);
    mb.set(M.TIMBER, 0x3c2c1e);
    mb.cyl(x, y - 0.4, z, 0.17, 0.12, 8.4, 7, true, true);
    const yaw = Math.atan2(-c[4], c[3]);
    mb.push(x, y, z, yaw);
    mb.box(0, 7.1, 0, 0.12, 0.12, 2.0);
    mb.box(0, 7.65, 0, 0.12, 0.12, 1.5);
    mb.detail(2);
    mb.set(M.PLAIN, 0xd8e0e4);
    for (const dz of [-0.9, -0.45, 0.45, 0.9]) mb.box(0, 7.22, dz, 0.09, 0.14, 0.09);
    mb.pop();
    const top = [-0.9, 0.9].map((dz) => [x - c[4] * dz, y + 7.34, z + c[3] * dz]);
    if (prev) {
      mb.set(M.IRON, 0x181614);
      for (let k = 0; k < 2; k++) {
        const mid = [(prev[k][0] + top[k][0]) / 2, (prev[k][1] + top[k][1]) / 2 - 0.5, (prev[k][2] + top[k][2]) / 2];
        mb.beam(prev[k], mid, 0.025);
        mb.beam(mid, top[k], 0.025);
      }
    }
    mb.detail(0);
    prev = top;
  }

  // the train
  const pts = [];
  for (let s = 0; s < L; s += 6) {
    line.at(s, q);
    pts.push([q.x, S.railY(s) + 0.17, q.z]);
  }
  const rail = S.paths.add(pts);
  const len = S.paths.length(rail);
  const speed = 9.5;
  const s0 = 2469; // puts the engine on the river viaduct as the camera arrives
  S.trainPath = rail;
  locomotive(S, rail, s0, speed);
  const coach = (m, lod) => {
    const seg = lod ? 1 : 0;
    m.set(M.PAINT, 0x5a1c14, 0, 30);
    m.box(0, 1.15, 0, 10.4, 2.1, 2.55);
    m.set(M.PAINT, 0x2c241c);
    m.box(0, 0.75, 0, 10.6, 0.4, 2.3);
    m.set(M.PAINT, 0x3c3a38);
    m.push(0, 3.25, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI, b = ((i + 1) / 6) * PI;
      m.quad([-5.35, Math.sin(a) * 0.42, Math.cos(a) * 1.35], [5.35, Math.sin(a) * 0.42, Math.cos(a) * 1.35], [5.35, Math.sin(b) * 0.42, Math.cos(b) * 1.35], [-5.35, Math.sin(b) * 0.42, Math.cos(b) * 1.35]);
      for (const e of [-5.35, 5.35]) {
        if (e > 0) m.tri([e, 0, 0], [e, Math.sin(b) * 0.42, Math.cos(b) * 1.35], [e, Math.sin(a) * 0.42, Math.cos(a) * 1.35]);
        else m.tri([e, 0, 0], [e, Math.sin(a) * 0.42, Math.cos(a) * 1.35], [e, Math.sin(b) * 0.42, Math.cos(b) * 1.35]);
      }
    }
    m.pop();
    if (!seg) {
      for (let i = 0; i < 8; i++) {
        for (const side of [-1, 1]) {
          const x = -4.4 + i * 1.26;
          m.set(i % 3 ? M.EMIT : M.DARKGLASS, i % 3 ? 0xffc470 : 0x141820, 0, 0, i % 3 ? 1.1 : 0);
          m.box(x, 2.05, side * 1.285, 0.74, 0.9, 0.02);
          m.set(M.GOLD, 0xb89040);
          m.box(x, 1.98, side * 1.29, 0.86, 0.06, 0.03);
          m.box(x, 2.96, side * 1.29, 0.86, 0.06, 0.03);
        }
      }
      m.set(M.IRON, 0x1c1a18);
      for (const x of [-3.9, -2.9, 2.9, 3.9]) for (const side of [-0.78, 0.78]) { m.tube([[x, 0.45, side - 0.07], [x, 0.45, side + 0.07]], 0.45, 12, true); }
      for (const x of [-5.5, 5.5]) for (const side of [-0.8, 0.8]) m.tube([[x - 0.25, 1.0, side], [x + 0.25, 1.0, side]], 0.09, 7, true);
    }
  };
  const wagon = (m, lod) => {
    m.set(M.TIMBER, 0x4a3424);
    m.box(0, 0.95, 0, 5.6, 1.25, 2.4);
    m.set(M.IRON, 0x1c1a18);
    m.box(0, 0.7, 0, 5.8, 0.28, 2.0);
    if (!lod) for (const x of [-1.9, 1.9]) for (const side of [-0.78, 0.78]) m.tube([[x, 0.45, side - 0.07], [x, 0.45, side + 0.07]], 0.45, 12, true);
    m.set(M.ASPHALT, 0x121214);
    m.ellipsoid(0, 2.2, 0, 2.6, 0.55, 1.1, lod ? 7 : 12, 5);
  };
  const behind = (d) => ((s0 - d) % len + len) % len;
  fleet(S, 'coach', coach, { path: rail, count: 3, start: behind(17.5 + 22.4), gap: 11.2, speed, ranges: [[0, 0, 260, 320], [260, 320, 1e7, 1e7 + 1]] });
  fleet(S, 'wagon', wagon, { path: rail, count: 4, start: behind(46.7 + 19.5), gap: 6.5, speed });
  S.particles.emit({ pos: [3.1, 4.5, 0], vel: [0, 2.4, 0], count: 150, life: 6.5, size: [0.8, 5.5], type: P.STEAM, spread: 0.25, alpha: 0.55, path: rail, start: s0, speed });
  S.particles.emit({ pos: [3.1, 4.4, 0], vel: [0, 2.0, 0], count: 60, life: 8, size: [0.8, 6.5], type: P.SMOKE, spread: 0.2, alpha: 0.45, path: rail, start: s0, speed });
  S.particles.emit({ pos: [1.6, 0.8, 1.3], vel: [0, 0.4, 1.2], count: 30, life: 1.2, size: [0.3, 1.6], type: P.STEAM, spread: 0.2, alpha: 0.4, path: rail, start: s0, speed });

  // the halt: platform, canopy, passengers
  const sx = -176, sn = line.nearest(sx, 30);
  const c = at(sn.s);
  const yaw = Math.atan2(-c[4], c[3]);
  const side = 1;
  mb.push(c[0], c[1], c[2], yaw);
  const pz = side * 4.2;
  mb.set(M.ASHLAR, 0xa89a82);
  mb.box(0, -2.5, pz, 52, 3.25, 4.2);
  mb.set(M.IRON, 0x2c3c2c);
  for (let u = -18; u <= 18; u += 6) {
    mb.cyl(u, 0.75, pz + side * 0.6, 0.1, 0.08, 3.1, 8, false, true);
    mb.beam([u, 3.1, pz + side * 0.6], [u, 3.8, pz - side * 1.3], 0.08);
  }
  mb.set(M.CORRUGATED, 0x6a6460, 0, 40);
  mb.sheet([-20, 3.9, pz - 1.9], [20, 3.9, pz - 1.9], [20, 4.4, pz + 2.1], [-20, 4.4, pz + 2.1]);
  mb.set(M.BRICK, 0x8a4430, 1);
  mb.box(0, -0.5, pz + side * 5.4, 16, 5.0, 5);
  mb.set(M.SLATE, 0x3c424c);
  mb.gable(0, 4.5, pz + side * 5.4, 16, 5, 2.4, 0.5, [M.BRICK, 0x8a4430]);
  mb.push(0, 0.75, pz + side * 5.4);
  onFace(mb, side > 0 ? 2 : 0, 16, 5, () => { for (const u of [-5.5, -2.4, 2.4, 5.5]) opening(mb, u, 0.9, 1.1, 1.8, { arched: true, frame: M.ASHLAR, frameColor: 0xc0b098, mullion: true, glow: 0.9 }); opening(mb, 0, 0, 1.5, 2.6, { frame: M.ASHLAR, frameColor: 0xc0b098, glassColor: 0x24140a, sill: false }); });
  onFace(mb, side > 0 ? 0 : 2, 16, 5, () => { for (const u of [-6, -3, 0, 3, 6]) opening(mb, u, 1.6, 1.1, 1.8, { arched: true, frame: M.ASHLAR, frameColor: 0xc0b098, mullion: true, glow: u % 2 ? 0.7 : 0 }); });
  mb.pop();
  mb.pop();
  const cs = Math.cos(yaw), sn2 = Math.sin(yaw);
  const W = (u, v) => [c[0] + cs * u + sn2 * v, c[2] - sn2 * u + cs * v];
  for (let i = 0; i < 46; i++) {
    const [x, z] = W(r.range(-24, 24), pz + r.range(-1.6, 1.2));
    [P_.talk, P_.talkW, P_.stand, P_.stand][i % 4].place(x, z, r() * TAU, 1, c[1] + 0.75);
    if (i % 6 === 0) K.crate.add(x + 0.8, z, 0.8, yaw, c[1] + 0.75);
  }
  for (let u = -22; u <= 22; u += 11) { const [x, z] = W(u, pz - 1.7); K.lamp.add(x, z, 0.9, 0, c[1] + 0.75); }
  for (let u = -26; u <= 26; u += 6) g.markCircle(...W(u, 8), 7, OCC.BUILD);
  S.point(...[W(0, pz)[0], c[1] + 3, W(0, pz)[1]], 18, 0xffb060, 1.0, 0.2);
}

// 0-6-0 tender engine with turning wheels and working rods
function locomotive(S, rail, s0, speed) {
  const group = new THREE.Group();
  S.group.add(group);
  const add = (parent, mb) => { for (const mesh of mb.build(S.mats, parent)) S.add(mesh, { box: S.box, cast: true, refl: true, bake: false }); };
  const m = new MB(16000);
  const green = 0x1e3c26;
  // frames and running plate
  m.set(M.IRON, 0x161412);
  m.box(0.2, 0.75, 0, 8.0, 0.45, 1.9);
  m.set(M.PAINT, 0x8a1c14);
  m.box(4.35, 0.7, 0, 0.3, 0.55, 2.6);
  m.set(M.IRON, 0x161412);
  for (const z of [-0.85, 0.85]) {
    m.tube([[4.45, 0.98, z], [4.9, 0.98, z]], 0.1, 8, true);
    m.tube([[4.88, 0.98, z], [4.98, 0.98, z]], 0.24, 12, true);
  }
  m.box(0.3, 1.2, 0, 7.8, 0.1, 2.5);
  // boiler, smokebox, chimney, domes
  m.set(M.PAINT, green, 0, 40);
  m.tube([[-1.4, 2.35, 0], [3.0, 2.35, 0]], 0.92, 22, true);
  m.set(M.IRON, 0x121214);
  m.tube([[3.0, 2.35, 0], [4.2, 2.35, 0]], 0.96, 22, true);
  m.tube([[4.2, 2.35, 0], [4.28, 2.35, 0]], 0.7, 18, true);
  m.box(3.6, 1.2, 0, 1.2, 0.5, 1.3);
  m.set(M.GOLD, 0xc89c40);
  for (const x of [-0.8, 0.5, 1.8, 3.0]) m.tube([[x - 0.05, 2.35, 0], [x + 0.05, 2.35, 0]], 0.945, 22, false);
  m.set(M.IRON, 0x121214);
  m.lathe(3.55, 0, [[0.34, 3.1], [0.24, 3.45], [0.25, 4.15], [0.36, 4.28], [0.36, 4.45], [0.2, 4.47]], 16);
  m.set(M.GOLD, 0xc89c40);
  m.lathe(1.1, 0, [[0.46, 3.1], [0.42, 3.55], [0.3, 3.78], [0.02, 3.85]], 18);
  m.lathe(-0.5, 0, [[0.2, 3.2], [0.18, 3.5], [0.03, 3.58]], 12);
  // firebox, cab and roof
  m.set(M.PAINT, green, 0, 40);
  m.box(-2.0, 1.2, 0, 1.3, 2.1, 2.1);
  for (const z of [-1.17, 1.17]) {
    m.box(-3.0, 1.2, z, 2.1, 1.35, 0.1);
    m.box(-2.05, 2.55, z, 0.2, 1.3, 0.1);
    m.box(-3.95, 2.55, z, 0.2, 1.3, 0.1);
    m.set(M.GOLD, 0xc89c40);
    m.box(-3.0, 2.5, z * 1.05, 2.1, 0.07, 0.03);
    m.set(M.PAINT, green, 0, 40);
  }
  m.box(-2.0, 2.5, 0, 0.1, 1.4, 2.4);
  m.set(M.IRON, 0x1c1a1c);
  m.sheet([-4.35, 3.85, -1.35], [-4.35, 3.85, 1.35], [-1.85, 3.95, 1.35], [-1.85, 3.95, -1.35]);
  m.set(M.EMIT, 0xff6a18, 1, 0, 5);
  m.box(-2.68, 1.55, 0, 0.04, 0.5, 0.6);
  // curved splashers over the driving wheels, and handrails
  for (const z of [-0.98, 0.98])
    for (const x of [-0.9, 0.85, 2.6]) {
      for (let k = 0; k < 8; k++) {
        const a = 0.62 + (k / 8) * (PI - 1.24), b = 0.62 + ((k + 1) / 8) * (PI - 1.24);
        const A = [x + Math.cos(a) * 0.9, 0.82 + Math.sin(a) * 0.9], B = [x + Math.cos(b) * 0.9, 0.82 + Math.sin(b) * 0.9];
        m.set(M.PAINT, green);
        m.sheet([A[0], A[1], z - 0.14], [B[0], B[1], z - 0.14], [B[0], B[1], z + 0.14], [A[0], A[1], z + 0.14]);
        m.set(M.GOLD, 0xc89c40);
        m.beam([A[0], A[1], z + 0.145 * Math.sign(z)], [B[0], B[1], z + 0.145 * Math.sign(z)], 0.045);
      }
    }
  m.set(M.STEEL, 0xb8b4ac, 0, 90);
  for (const z of [-1.05, 1.05]) { m.tube([[-1.4, 2.75, z], [3.9, 2.75, z]], 0.028, 6, false); for (const x of [-1, 1, 3]) m.beam([x, 2.75, z], [x, 2.75, z * 0.86], 0.04); }
  m.set(M.EMIT, 0xfff0c0, 0, 0, 3);
  m.box(4.35, 1.45, -0.8, 0.2, 0.3, 0.26);
  m.box(4.35, 1.45, 0.8, 0.2, 0.3, 0.26);
  // tender
  m.set(M.PAINT, green, 0, 40);
  m.box(-7.2, 1.0, 0, 4.8, 1.55, 2.4);
  m.set(M.GOLD, 0xc89c40);
  for (const z of [-1.215, 1.215]) { m.box(-7.2, 1.2, z, 4.4, 0.05, 0.02); m.box(-7.2, 2.28, z, 4.4, 0.05, 0.02); }
  m.set(M.ASPHALT, 0x101012);
  m.ellipsoid(-7.0, 2.6, 0, 2.0, 0.55, 1.05, 14, 7);
  m.set(M.IRON, 0x161412);
  m.box(-7.2, 0.7, 0, 5.0, 0.35, 1.9);
  m.beam([-4.8, 0.95, 0], [-3.9, 0.95, 0], 0.18);
  add(group, m);
  // wheels: each axle turns on its own pivot
  const wheelSet = (x, radius, spoked = true) => {
    const sub = new THREE.Group();
    sub.position.set(x, radius, 0);
    group.add(sub);
    const w = new MB(4000);
    for (const z of [-0.77, 0.77]) {
      w.set(M.IRON, 0x1a1412);
      w.tube(Array.from({ length: 23 }, (_, i) => { const a = (i / 22) * TAU; return [Math.cos(a) * (radius - 0.07), Math.sin(a) * (radius - 0.07), z]; }), 0.075, 7, false);
      w.set(M.PAINT, 0x7a1810);
      for (let k = 0; k < (spoked ? 7 : 4); k++) {
        const a = (k / (spoked ? 7 : 4)) * PI;
        w.beam([Math.cos(a) * (radius - 0.1), Math.sin(a) * (radius - 0.1), z], [-Math.cos(a) * (radius - 0.1), -Math.sin(a) * (radius - 0.1), z], 0.07);
      }
      w.set(M.STEEL, 0x8c8884, 0, 90);
      w.tube([[0, 0, z - 0.1], [0, 0, z + 0.14]], 0.14, 10, true);
      w.box(radius * 0.38, -0.1, z, 0.28, 0.2, 0.12);
    }
    w.set(M.IRON, 0x181614);
    w.tube([[0, 0, -0.8], [0, 0, 0.8]], 0.08, 6, false);
    add(sub, w);
    return { sub, radius };
  };
  const drivers = [wheelSet(-0.9, 0.82), wheelSet(0.85, 0.82), wheelSet(2.6, 0.82)];
  const others = [wheelSet(-8.8, 0.55, false), wheelSet(-7.2, 0.55, false), wheelSet(-5.6, 0.55, false)];
  const rods = [-1, 1].map((side) => {
    const sub = new THREE.Group();
    group.add(sub);
    const w = new MB(500);
    w.set(M.STEEL, 0xc8c4bc, 0, 90);
    w.box(0.85, -0.06, side * 0.95, 3.8, 0.12, 0.07);
    add(sub, w);
    return sub;
  });
  const pa = new THREE.Vector3(), pb = new THREE.Vector3();
  const len = S.paths.length(rail);
  S.animate((time) => {
    const s = (((s0 + speed * time) % len) + len) % len;
    S.paths.at(rail, (s + 3.5) % len, pa);
    S.paths.at(rail, (s - 3.5 + len) % len, pb);
    group.position.set((pa.x + pb.x) / 2, (pa.y + pb.y) / 2, (pa.z + pb.z) / 2);
    const dx = pa.x - pb.x, dy = pa.y - pb.y, dz = pa.z - pb.z;
    group.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)), 'YZX');
    for (const w of [...drivers, ...others]) w.sub.rotation.z = -(speed * time) / w.radius;
    const a = -(speed * time) / 0.82;
    for (const sub of rods) sub.position.set(Math.cos(a) * 0.31, 0.82 + Math.sin(a) * 0.31, 0);
  });
}

// ── canal, lock, barges, wharf ────────────────────────────────────────────
function canal(S, K) {
  const mb = S.mb;
  const g = S.ground;
  const r = S.rand;
  const P_ = K.people;
  const { x0, x1, lock0, lock1, hi, lo } = CANAL;
  const z = CANAL_Z;
  S.water.channel([[x0, z], [lock0, z]], 5.7, hi, 0.1, 6);
  S.water.channel([[lock0, z], [lock1, z]], 5.7, (hi + lo) / 2, 0.05, 4);
  S.water.channel([[lock1, z], [x1, z]], 5.7, lo, 0.1, 6);
  // stone sides and copings
  for (const side of [-6.2, 6.2]) {
    mb.set(M.ASHLAR, 0x8a8074);
    mb.box((x0 + x1) / 2, -1.6, z + side, x1 - x0 + 2, 5.0, 0.8);
    mb.set(M.ASHLAR, 0xb0a490);
    mb.box((x0 + x1) / 2, 3.4, z + side, x1 - x0 + 2, 0.18, 1.1);
  }
  mb.set(M.ASHLAR, 0x8a8074);
  mb.box(x0 - 0.5, -1.6, z, 1.2, 5.1, 12);
  mb.box(x1 + 0.5, -1.6, z, 1.2, 5.1, 12);
  // lock gates with balance beams, and a footbridge
  for (const [lx, top, dir] of [[lock0, 2.7, -1], [lock1, 2.3, -1]]) {
    mb.set(M.TIMBER, 0x2c2018, 0, 24);
    for (const s of [-1, 1]) {
      mb.push(lx + dir * 0.75, top - 3.4, z + s * 2.8, Math.atan2(s * 5.6, dir * 1.5));
      mb.box(0, 0, 0, 5.85, 3.55, 0.36);
      mb.set(M.IRON, 0x1c1a18);
      for (const yy of [1.4, 2.5, 3.3]) mb.box(0, yy, 0, 5.9, 0.12, 0.42);
      mb.pop();
      mb.set(M.PAINT, 0xe8e4d8);
      mb.beam([lx + dir * 1.5, top + 0.25, z], [lx - dir * 1.0, top + 0.5, z + s * 9.6], 0.34, 0.34);
      mb.set(M.TIMBER, 0x2c2018, 0, 24);
    }
    mb.set(M.TIMBER, 0x4a3828);
    mb.box(lx + dir * 0.9, top + 0.28, z, 0.7, 0.1, 11.4);
    P_.shovel.place(lx - dir * 1.2, z + 9, PI / 2, 1);
  }
  S.particles.emit({ pos: [lock1 + 0.8, 1.4, z], vel: [1.4, 0.2, 0], count: 60, life: 0.8, size: [0.15, 0.5], type: P.SPRAY, spread: 1.4, gravity: 5, alpha: 0.5 });
  S.particles.emit({ pos: [lock0 + 0.8, 2.4, z], vel: [1.0, 0.2, 0], count: 40, life: 0.8, size: [0.1, 0.4], type: P.SPRAY, spread: 0.8, gravity: 6, alpha: 0.5 });
  // road bridges over the canal on the cross streets
  for (const [x] of CROSS) {
    mb.push(x, 0, z, PI / 2);
    mb.set(M.BRICK, 0x7a3c2c, 1);
    archBay(mb, 0, 2.0, 0, 12.4, 2.0, 4.4, 8.4, 14);
    mb.set(M.ASHLAR, 0xa89a84);
    archRing(mb, 0, 2.0, 0, 12.4, 2.0, 0.5, 8.7, 14);
    mb.set(M.COBBLE, 0x8a8278);
    mb.box(0, 4.35, 0, 13.4, 0.12, 8.0);
    mb.set(M.BRICK, 0x7a3c2c, 1);
    for (const s of [-4.1, 4.1]) mb.box(0, 4.4, s, 13.4, 1.0, 0.35);
    for (const e of [-1, 1]) {
      mb.set(M.COBBLE, 0x8a8278);
      mb.sheet([e * 6.7, 4.46, -4], [e * 6.7, 4.46, 4], [e * 12.5, 3.46, 4], [e * 12.5, 3.46, -4]);
      mb.set(M.BRICK, 0x7a3c2c);
      for (const s of [-4.1, 4.1]) mb.sheet([e * 6.7, 3.2, s], [e * 12.5, 3.2, s], [e * 12.5, 4.4, s], [e * 6.7, 5.4, s]);
    }
    mb.pop();
  }
  // narrowboats towed by horses
  const boat = (hull, cargo) => (m, l) => {
    const n = l ? 5 : 10;
    const w = (u) => 1.05 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 6)), 0.5);
    for (let i = 0; i < n; i++) {
      const u0 = (i / n) * 2 - 1, u1 = ((i + 1) / n) * 2 - 1;
      const a = u0 * 9.5, b = u1 * 9.5;
      m.set(M.PAINT, 0x181414);
      m.quad([a, -0.5, w(u0) * 0.8], [b, -0.5, w(u1) * 0.8], [b, 0.75, w(u1)], [a, 0.75, w(u0)]);
      m.quad([b, -0.5, -w(u1) * 0.8], [a, -0.5, -w(u0) * 0.8], [a, 0.75, -w(u0)], [b, 0.75, -w(u1)]);
      m.set(M.PAINT, hull);
      m.quad([a, 0.75, w(u0)], [b, 0.75, w(u1)], [b, 0.95, w(u1) * 1.02], [a, 0.95, w(u0) * 1.02]);
      m.quad([b, 0.75, -w(u1)], [a, 0.75, -w(u0)], [a, 0.95, -w(u0) * 1.02], [b, 0.95, -w(u1) * 1.02]);
      m.set(M.TIMBER, 0x4a3420);
      m.quad([a, 0.55, w(u0) * 0.92], [b, 0.55, w(u1) * 0.92], [b, 0.55, -w(u1) * 0.92], [a, 0.55, -w(u0) * 0.92]);
    }
    // painted cabin aft with its smoking stove pipe
    m.set(M.PAINT, hull);
    m.box(-6.6, 0.55, 0, 3.2, 1.15, 1.7);
    m.set(M.PAINT, 0xd8b040);
    m.box(-6.6, 1.0, 0.86, 1.8, 0.45, 0.02);
    m.box(-6.6, 1.0, -0.86, 1.8, 0.45, 0.02);
    m.set(M.IRON, 0x181614);
    m.cyl(-5.8, 1.7, 0.4, 0.1, 0.1, 0.8, 7, true, true);
    m.set(cargo === 0 ? M.ASPHALT : M.FABRIC, cargo === 0 ? 0x121214 : 0x8a7c60);
    for (let i = 0; i < 5; i++) m.ellipsoid(-3.4 + i * 2.2, 0.9, 0, 1.25, cargo === 0 ? 0.45 : 0.55, 0.8, l ? 7 : 12, 5);
    m.set(M.TIMBER, 0x6a4a2c);
    m.cyl(3.8, 0.5, 0, 0.07, 0.05, 1.6, 6, true, true);
  };
  const horse = new Creature(S, 'vTowHorse', quadruped(BEASTS.horse), quadWalk(1.6, 0.34), { lods: 'beast', scale: 0.65, belly: 0.9 });
  for (const [from, to, y, k] of [[x0 + 12, lock0 - 14, hi, 0], [lock1 + 14, x1 - 12, lo, 1]]) {
    const water = S.paths.addLane([[from, y, z], [(from + to) / 2, y, z], [to, y, z]], 2.6);
    const deck = S.paths.addLane([[from, y + 0.55, z], [(from + to) / 2, y + 0.55, z], [to, y + 0.55, z]], 2.6);
    const tow = S.paths.addLane([[from, 3.45, z + 8.6], [(from + to) / 2, 3.45, z + 8.6], [to, 3.45, z + 8.6]], 0.6);
    const len = S.paths.length(water);
    const speed = 0.9;
    for (let i = 0; i < 2; i++) {
      const s = 15 + i * (len / 2);
      fleet(S, `narrow${k}${i}`, boat([0x1c4a30, 0x7a1c14, 0x1c2c5a][(k + i) % 3], (k + i) % 2), { path: water, count: 1, start: s, speed, ranges: [[0, 0, 220, 280], [280, 280, 1200, 1300]] });
      P_.stand.walk(deck, 1, { speed, jitter: 0, spread: 0, scaleVar: 0, start: s - 8.7, gap: 1 });
      horse.walk(tow, 1, { speed, jitter: 0, spread: 0, scaleVar: 0, start: s + 16, gap: 1 });
      P_.worker.walk(tow, 1, { speed, jitter: 0, spread: 0, start: s + 17.8, gap: 1 });
    }
  }
  // wharf: stacks, cranes, dockers
  for (let x = x0 + 8; x < x1 - 8; x += 5.2) {
    if (CROSS.some(([cx]) => Math.abs(cx - x) < 9)) continue;
    const kind = r.int(0, 5);
    const zz = z - 9.2 - r.range(0, 1);
    if (kind === 0) for (let i = 0; i < r.int(2, 7); i++) K.crate.add(x + (i % 3) * 1.15, zz - Math.floor(i / 3) * 0.2, r.range(0.7, 1), r.range(-0.1, 0.1), g.height(x, zz) + (i > 4 ? 0.9 : 0));
    else if (kind === 1) for (let i = 0; i < r.int(3, 9); i++) K.barrel.add(x + (i % 4) * 0.9, zz - Math.floor(i / 4) * 0.9, 0.95);
    else if (kind === 2) for (let i = 0; i < r.int(5, 14); i++) K.sack.add(x + (i % 4) * 0.7, zz - (i % 3) * 0.5, 1);
    else if (kind === 3) K.coal.add(x, zz - 1, r.range(0.7, 1.1));
    if (kind < 4) (r() < 0.5 ? P_.porter : P_.shovel).place(x + r.range(-1, 2), zz + 2.2, r() * TAU, 1);
  }
  const quay = S.paths.addLane([[x0 + 10, 3.45, z - 8], [0, 3.45, z - 8], [x1 - 10, 3.45, z - 8]], 0.7);
  P_.porter.walk(quay, 26, { speed: 0.95, spread: 0.5 });
  P_.worker.walk(quay, 14, { speed: 1.1, spread: 0.5 });
  for (const x of [-232, -96, 62, 168, 268]) crane(S, x, 3.4, z - 7.6, x);
}

// a swinging iron jib crane with its load
function crane(S, x, y, z, seed) {
  const mb = S.mb;
  mb.set(M.ASHLAR, 0x8a8074);
  mb.cyl(x, y - 0.3, z, 1.0, 0.9, 0.7, 12, true, false);
  mover(S, (m) => {
    m.set(M.IRON, 0x24201e);
    m.cyl(0, 0, 0, 0.32, 0.26, 3.6, 10, true, true);
    m.beam([0, 0.8, 0], [6.4, 5.6, 0], 0.3);
    m.beam([0, 3.5, 0], [6.4, 5.6, 0], 0.12);
    m.box(-0.8, 0.5, 0, 1.4, 0.9, 0.9);
    for (const s of [-0.55, 0.55]) m.tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [-0.2 + Math.cos(a) * 0.55, 1.5 + Math.sin(a) * 0.55, s]; }), 0.05, 5, false);
    m.beam([6.4, 5.6, 0], [6.4, 2.4, 0], 0.045);
    m.set(M.TIMBER, 0x8a6a44);
    m.box(6.4, 1.5, 0, 1.1, 0.9, 0.9);
    m.set(M.IRON, 0x24201e);
    for (const s of [-1, 1]) m.beam([6.4, 2.9, 0], [6.4 + s * 0.52, 2.4, 0], 0.04);
  }, (group, t) => {
    group.position.set(x, y + 0.4, z);
    group.rotation.y = PI * 0.5 + Math.sin(t * 0.16 + seed) * 1.5;
  }, { at: [x, y + 4, z], radius: 9, far: 1200 });
}

// ── factories and their chimneys ──────────────────────────────────────────
function chimney(S, x, z, h, base = 2.6) {
  const mb = S.mb;
  const y = S.ground.height(x, z) - 0.3;
  mb.set(M.BRICK, 0x8c4a34);
  mb.box(x, y, z, base * 2.4, 5, base * 2.4);
  mb.cyl(x, y + 5, z, base, base * 0.62, h - 5, 22, false, true);
  mb.set(M.BRICK, 0x3a241c, 1);
  mb.cyl(x, y + h - 3.2, z, base * 0.66, base * 0.7, 3.2, 22, false, true);
  mb.set(M.ASHLAR, 0x7c6c5c);
  mb.cyl(x, y + h, z, base * 0.8, base * 0.8, 0.7, 22, true, true);
  mb.cyl(x, y + h - 3.6, z, base * 0.74, base * 0.74, 0.45, 22, true, true);
  mb.set(M.IRON, 0x1c1814);
  for (let yy = 12; yy < h - 4; yy += 11) mb.cyl(x, y + yy, z, lerp(base, base * 0.62, (yy - 5) / (h - 5)) + 0.07, lerp(base, base * 0.62, (yy - 5) / (h - 5)) + 0.07, 0.3, 22, false, true);
  S.particles.emit({ pos: [x, y + h + 1.2, z], vel: [0.2, 3.2, 0.1], count: 46, life: 17, size: [2.2, 17], type: S.rand() < 0.65 ? P.SOOT : P.SMOKE, spread: 0.6, alpha: 0.6 });
  S.ground.markCircle(x, z, base * 1.6, OCC.BUILD);
}

function mill(S, K, x, z, w, d, floors, { saw = false, color = 0x8e4632, lit = 0.25 } = {}) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const y = g.height(x, z) - 0.15;
  const fh = 3.9;
  const H = floors * fh + 0.8;
  mb.push(x, y, z);
  mb.set(M.BRICK, color, 1);
  mb.box(0, 0, 0, w, H, d);
  mb.set(M.ASHLAR, 0x9a8a74);
  mb.box(0, -0.2, 0, w + 0.3, 1.0, d + 0.3);
  mb.box(0, H, 0, w + 0.5, 0.45, d + 0.5);
  for (let side = 0; side < 4; side++) {
    onFace(mb, side, w, d, (fw) => {
      const bays = Math.max(2, Math.floor((fw - 2) / 3.4));
      const bw = (fw - 2) / bays;
      mb.set(M.BRICK, color, 1);
      mb.detail(1);
      for (let i = 0; i <= bays; i++) mb.box(-fw / 2 + 1 + i * bw, 0.8, 0.16, 0.6, H - 1.6, 0.32);
      mb.box(0, H - 0.8, 0.2, fw, 0.8, 0.4);
      mb.detail(0);
      for (let f = 0; f < floors; f++)
        for (let i = 0; i < bays; i++) {
          const u = -fw / 2 + 1 + (i + 0.5) * bw;
          opening(mb, u, 1.2 + f * fh, 1.7, 2.3, { arched: f === floors - 1, frame: M.ASHLAR, frameColor: 0xa89880, t: 0.14, depth: 0.1, mullion: true, glow: r() < lit ? r.range(0.5, 1.2) : 0, sill: true });
        }
      if (side === 0) opening(mb, 0, 0.1, 3.2, 3.4, { arched: true, frame: M.ASHLAR, frameColor: 0xb0a088, t: 0.35, depth: 0.35, glassColor: 0x1c1008, sill: false });
    });
  }
  if (saw) {
    // north-light roof
    const n = Math.floor(w / 6);
    const sw = w / n;
    for (let i = 0; i < n; i++) {
      const a = -w / 2 + i * sw, b = a + sw;
      mb.set(M.SLATE, 0x3a3c44);
      mb.quad([a, H + 0.45, d / 2], [b, H + 3.4, d / 2], [b, H + 3.4, -d / 2], [a, H + 0.45, -d / 2]);
      mb.set(M.DARKGLASS, 0x1c2a38, 0, 0, 0.12);
      mb.quad([b, H + 0.45, d / 2], [b, H + 0.45, -d / 2], [b, H + 3.4, -d / 2], [b, H + 3.4, d / 2]);
      mb.set(M.BRICK, color, 1);
      mb.tri([a, H + 0.45, d / 2], [b, H + 0.45, d / 2], [b, H + 3.4, d / 2]);
      mb.tri([b, H + 0.45, -d / 2], [a, H + 0.45, -d / 2], [b, H + 3.4, -d / 2]);
    }
  } else {
    mb.set(M.SLATE, 0x3c4048);
    mb.gable(0, H + 0.4, 0, w, d, d * 0.26, 0.3, [M.BRICK, color]);
    // ventilators and a water tank
    mb.set(M.TIMBER, 0x4a3c30);
    for (let u = -w / 2 + 4; u < w / 2 - 2; u += 7) {
      mb.box(u, H + 0.4 + d * 0.26 - 0.3, 0, 1.6, 1.1, 1.1);
      mb.set(M.SLATE, 0x34383e);
      mb.gable(u, H + 1.5 + d * 0.26 - 0.3, 0, 1.9, 1.4, 0.5, 0.1);
      mb.set(M.TIMBER, 0x4a3c30);
    }
  }
  mb.pop();
  // steam venting from the engine house
  if (r() < 0.7) S.particles.emit({ pos: [x + r.range(-w / 3, w / 3), y + H + 3, z + r.range(-d / 3, d / 3)], vel: [0.1, 2.2, 0], count: 18, life: 3.5, size: [0.4, 2.6], type: P.STEAM, spread: 0.2, alpha: 0.45 });
  g.markRect(x, z, w / 2 + 0.5, d / 2 + 0.5, 0, OCC.BUILD);
}

function works(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const list = [
    [-250, 54, 44, 22, 4, false], [-196, 54, 36, 20, 3, true], [-116, 50, 52, 24, 5, false], [-62, 54, 28, 20, 3, true], [16, 52, 46, 24, 4, false], [66, 54, 30, 20, 3, false], [134, 50, 54, 24, 4, true], [190, 52, 34, 22, 5, false],
    [-236, 140, 40, 18, 3, false], [-192, 142, 30, 20, 3, true], [188, 142, 44, 20, 4, false], [260, 142, 46, 22, 3, true], [300, 96 - 130 + 130 + 52, 30, 18, 3, false],
  ];
  for (const [x, z, w, d, f, saw] of list) {
    if (!g.freeRect(x, z, w / 2 - 1, d / 2 - 1, 0, OCC.ROAD | OCC.WATER | OCC.BUILD)) continue;
    mill(S, K, x, z, w, d, f, { saw, color: r.pick([0x8e4632, 0x7a3c2c, 0x94523a, 0x6e3a2e]), lit: r.range(0.1, 0.35) });
  }
  for (const [x, z, h, b] of [[-224, 36, 58, 2.9], [-146, 34, 62, 3.1], [-84, 36, 44, 2.2], [-12, 36, 56, 2.8], [44, 36, 40, 2.0], [102, 34, 60, 3.0], [166, 36, 46, 2.3], [212, 34, 52, 2.6], [-212, 142, 38, 1.9], [238, 144, 48, 2.4], [-268, 142, 34, 1.7], [330, 90 - 34, 42, 2.1]]) chimney(S, x, z, h, b);
  // factory gates: walls, piers, workers streaming out
  for (const x of [-250, -116, 16, 134]) {
    mb.set(M.BRICK, 0x6e3a2c, 1);
    const z = 66.5;
    for (const s of [-1, 1]) {
      mb.box(x + s * 12.5, 3.2, z, 17, 2.6, 0.5);
      mb.set(M.ASHLAR, 0xa89880);
      mb.box(x + s * 3.8, 3.2, z, 1.0, 3.4, 1.0);
      mb.box(x + s * 12.5, 5.75, z, 17, 0.18, 0.7);
      mb.set(M.BRICK, 0x6e3a2c, 1);
    }
    mb.set(M.IRON, 0x1c1a1a);
    for (let u = -3.1; u <= 3.1; u += 0.34) mb.box(x + u, 3.4, z + (u < 0 ? -0.8 : -0.8), 0.05, 2.5, 0.05);
    mb.box(x, 5.9, z, 7.4, 0.12, 0.1);
    const uv = AT.ad((x + 500) % 8 | 0);
    mb.set(M.ATLAS, 0xffffff, 0, 150);
    mb.quad([x - 3.4, 6.1, z + 0.05], [x + 3.4, 6.1, z + 0.05], [x + 3.4, 7.6, z + 0.05], [x - 3.4, 7.6, z + 0.05], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
    for (let i = 0; i < 44; i++) {
      const px = x + r.range(-9, 9), pz = z + r.range(1.2, 6);
      [P_.talk, P_.stand, P_.talk, P_.talkW][i % 4].place(px, pz, r() * TAU, 1);
    }
    const out = S.paths.addLane([[x, 3.4, 56], [x, 3.4, 68], [x + 6, 3.4, 73], [x + 24, 3.4, 74]], 1.0);
    P_.worker.walk(out, 16, { speed: 1.2, spread: 0.9 });
    P_.woman.walk(out, 6, { speed: 1.0, spread: 0.9 });
  }
  // yards: coal, ash, carts and men
  for (let i = 0; i < 240; i++) {
    const x = r.range(-280, 320), z = r.chance(0.75) ? r.range(36, 68) : r.range(128, 164);
    if (!g.free(x, z, OCC.BUILD | OCC.ROAD | OCC.WATER) || !g.freeRect(x, z, 1.6, 1.6, 0, OCC.BUILD | OCC.ROAD)) continue;
    const k = r();
    if (k < 0.2) K.coal.add(x, z, r.range(0.5, 1.1));
    else if (k < 0.4) for (let j = 0; j < r.int(2, 6); j++) K.barrel.add(x + r.range(-1, 1), z + r.range(-1, 1), 0.9);
    else if (k < 0.55) for (let j = 0; j < r.int(1, 4); j++) K.crate.add(x + j * 1.1, z, r.range(0.7, 1));
    else if (k < 0.7) { P_.shovel.place(x, z, r() * TAU, 1); P_.stand.place(x + 1.4, z + 0.6, r() * TAU, 1); }
    else if (k < 0.76) { mb.push(x, g.height(x, z), z, r() * TAU); dray(mb, 0); mb.pop(); }
  }
  // a pall of smoke lying over the works
  for (let i = 0; i < 22; i++) {
    const x = -300 + r.range(0, 620), z = r.range(-60, 330);
    S.particles.emit({ pos: [x, r.range(58, 96), z], vel: [0.2, 0.05, 0.1], count: 4, life: 46, size: [26, 52], type: r() < 0.5 ? P.SOOT : P.SMOKE, spread: 26, alpha: 0.1 });
  }
  S.point(-116, 8, 64, 22, 0xffa050, 1.0, 0.3);
  S.point(16, 8, 64, 22, 0xffa050, 1.0, 0.3);
  S.point(-190, 9, 36, 24, 0xff6a20, 1.6, 0.9);
}

function gasometer(S, x, z, R) {
  const mb = S.mb;
  const y = S.ground.height(x, z) - 0.3;
  const H = R * 1.55;
  mb.set(M.BRICK, 0x6a4030, 1);
  mb.cyl(x, y, z, R * 1.04, R * 1.04, 2.2, 40, false, true);
  mb.set(M.STEEL, 0x4a4c48, 1, 150);
  mb.cyl(x, y + 2.0, z, R * 0.94, R * 0.94, H * 0.52, 40, false, true);
  mb.set(M.STEEL, 0x565850, 1, 120);
  mb.dome(x, y + 2.0 + H * 0.52, z, R * 0.94, R * 0.12, 40, 4);
  mb.set(M.STEEL, 0x3c3e3c, 1, 90);
  for (let k = 0; k < 3; k++) mb.cyl(x, y + 2.4 + (k * H * 0.5) / 3, z, R * 0.955, R * 0.955, 0.35, 40, false, true);
  // the guide frame
  const n = 14;
  const col = (i) => { const a = (i / n) * TAU; return [x + Math.cos(a) * R * 1.08, z + Math.sin(a) * R * 1.08]; };
  mb.set(M.IRON, 0x3a4438);
  for (let i = 0; i < n; i++) {
    const [ax, az] = col(i), [bx, bz] = col(i + 1);
    mb.cyl(ax, y + 1.5, az, 0.36, 0.24, H, 8, true, true);
    for (const level of [0.36, 0.68, 1.0]) {
      mb.beam([ax, y + 1.5 + H * level, az], [bx, y + 1.5 + H * level, bz], 0.28, 0.4);
      mb.detail(1);
      if (level > 0.4) {
        mb.beam([ax, y + 1.5 + H * (level - 0.32), az], [bx, y + 1.5 + H * level, bz], 0.11);
        mb.beam([bx, y + 1.5 + H * (level - 0.32), bz], [ax, y + 1.5 + H * level, az], 0.11);
      }
      mb.detail(0);
    }
    mb.set(M.GOLD, 0xa88a40);
    mb.ellipsoid(ax, y + 1.8 + H, az, 0.4, 0.5, 0.4, 8, 5);
    mb.set(M.IRON, 0x3a4438);
  }
  S.ground.markCircle(x, z, R * 1.2, OCC.BUILD);
}

// ── terraces ──────────────────────────────────────────────────────────────
function terrace(S, K, x0, x1, z, yaw, { ad = null } = {}) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const L = x1 - x0;
  const cx = (x0 + x1) / 2;
  const n = Math.max(2, Math.floor(L / 4.6));
  const bw = L / n;
  const d = 7.6;
  let y = 1e9;
  for (let x = x0; x <= x1; x += 4) y = Math.min(y, g.height(x, z));
  y -= 0.15;
  const wall = r.pick([0x8c4a34, 0x7c3e2e, 0x9a5a3c, 0x6c3828, 0x8a5440]);
  const H = 5.8;
  const front = yaw === 0 ? 1 : -1;
  mb.push(cx, y, z, yaw);
  mb.set(M.BRICK, wall, 1);
  mb.box(0, 0, 0, L, H, d);
  mb.set(M.SLATE, r.pick([0x3c424e, 0x44404a, 0x383c44]));
  mb.gable(0, H, 0, L, d, 2.7, 0.35, [M.BRICK, wall]);
  mb.set(M.ASHLAR, 0xb4a488);
  mb.box(0, H - 0.28, 0, L + 0.1, 0.22, d + 0.3);
  const doors = [r.pick([0x2c4a34, 0x6a1c1c, 0x1c2c4a, 0x3a2a1c]), r.pick([0x2c4a34, 0x6a1c1c, 0x1c2c4a, 0x3a2a1c])];
  for (let i = 0; i < n; i++) {
    const u = -L / 2 + (i + 0.5) * bw;
    mb.push(u, 0, d / 2);
    opening(mb, -bw * 0.24, 0.35, 1.0, 2.15, { frame: M.ASHLAR, frameColor: 0xcabca0, t: 0.14, depth: 0.12, glass: M.TIMBER, glassColor: doors[i % 2], sill: false });
    mb.set(M.ASHLAR, 0xb4a890);
    mb.box(-bw * 0.24, 0, 0.35, 1.2, 0.35, 0.7);
    opening(mb, bw * 0.2, 1.0, 1.35, 1.6, { frame: M.ASHLAR, frameColor: 0xcabca0, t: 0.13, depth: 0.12, mullion: true, glow: r() < 0.22 ? r.range(0.6, 1.3) : 0 });
    for (const w of [-bw * 0.24, bw * 0.2]) opening(mb, w, 3.5, 0.95, 1.4, { frame: M.ASHLAR, frameColor: 0xcabca0, t: 0.1, depth: 0.1, mullion: true, glow: r() < 0.16 ? r.range(0.6, 1.2) : 0 });
    mb.detail(2);
    mb.set(M.IRON, 0x181618);
    for (let k = 0; k < 9; k++) mb.box(bw * 0.2 - 1.0 + k * 0.25, 0, 0.9, 0.04, 0.85, 0.04);
    mb.box(bw * 0.2, 0.8, 0.9, 2.1, 0.05, 0.05);
    mb.box(bw / 2 - 0.08, 0, 0.06, 0.09, H - 0.3, 0.09);
    mb.detail(0);
    mb.pop();
    mb.push(u, 0, -d / 2, PI);
    opening(mb, -bw * 0.2, 3.4, 0.85, 1.2, { frameColor: 0xb8ac98, t: 0.08, depth: 0.08 });
    opening(mb, bw * 0.15, 1.0, 1.0, 1.3, { frameColor: 0xb8ac98, t: 0.08, depth: 0.08, glow: r() < 0.14 ? 0.8 : 0 });
    opening(mb, -bw * 0.28, 0.1, 0.9, 2.1, { frameColor: 0xb8ac98, glass: M.TIMBER, glassColor: 0x3a2a1c, sill: false });
    mb.pop();
    // chimney stack with pots
    const chu = u + bw / 2 - 0.4;
    mb.set(M.BRICK, wall, 1);
    mb.box(chu, H + 1.2, 0, 0.65, 2.5, 1.5);
    mb.set(M.ASHLAR, 0x9c8c78);
    mb.box(chu, H + 3.7, 0, 0.8, 0.18, 1.65);
    mb.set(M.POTTERY, 0xb06038);
    mb.detail(1);
    for (let k = 0; k < 4; k++) mb.cyl(chu, H + 3.85, -0.5 + k * 0.34, 0.12, 0.1, 0.5, 7, false, true);
    mb.detail(0);
    if (r() < 0.5) {
      const sx = cx + Math.cos(yaw) * chu, sz = z - Math.sin(yaw) * chu;
      S.particles.emit({ pos: [sx, y + H + 4.5, sz], vel: [0.1, 1.1, 0.05], count: 11, life: 10, size: [0.35, 3.4], type: r() < 0.4 ? P.SOOT : P.SMOKE, spread: 0.12, alpha: 0.27 });
    }
  }
  // painted advertisement on a gable end
  if (ad !== null) {
    const uv = AT.ad(ad % 8);
    mb.set(M.ATLAS, 0xffffff, 0, 170);
    for (const s of [-1, 1]) {
      mb.push(s * (L / 2 + 0.03), 0, 0, s * PI / 2);
      panel(mb, 0, 2.3, 6.4, 3.2, 0.02, [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
      mb.pop();
    }
  }
  mb.pop();
  // back yards: walls, privies, washing
  const bz = z - front * (d / 2 + 5);
  mb.set(M.BRICK, 0x704030, 1);
  mb.box(cx, y, bz - front * 0.0, L, 1.7, 0.3);
  for (let i = 0; i <= n; i += 1) {
    const u = x0 + i * bw;
    mb.set(M.BRICK, 0x704030, 1);
    mb.box(u, y, z - front * (d / 2 + 2.5), 0.25, 1.5, 5);
  }
  for (let i = 0; i < n; i++) {
    const u = x0 + (i + 0.5) * bw;
    const yz = z - front * (d / 2 + 2.6);
    if (i % 2 === 0) {
      mb.set(M.BRICK, wall, 1);
      mb.box(u + bw * 0.22, y, bz + front * 1.0, 1.4, 2.1, 1.5);
      mb.set(M.SLATE, 0x383c44);
      mb.box(u + bw * 0.22, y + 2.1, bz + front * 1.0, 1.6, 0.14, 1.7);
    }
    if (r() < 0.55) {
      const wy = y + 2.1 + r.range(-0.2, 0.2);
      mb.set(M.IRON, 0x1c1a18);
      mb.box(u, wy, yz, bw - 0.4, 0.025, 0.025);
      mb.box(u - bw / 2 + 0.2, y, yz, 0.07, 2.2, 0.07);
      mb.box(u + bw / 2 - 0.2, y, yz, 0.07, 2.2, 0.07);
      let s = -bw / 2 + 0.4;
      while (s < bw / 2 - 0.9) {
        const w = r.range(0.35, 0.8), h = r.range(0.4, 1.0);
        mb.set(M.FABRIC, r.pick([0xe8e4da, 0xd8d0c0, 0x9a3428, 0x3a5070, 0xe8e4da, 0x8a8a70]), 0, 0, 0.18);
        mb.sheet([u + s, wy - h, yz], [u + s + w, wy - h, yz], [u + s + w, wy, yz], [u + s, wy, yz], [[0.3, 0], [0.8, 0], [0.8, 1], [0.3, 1]]);
        s += w + r.range(0.08, 0.25);
      }
    }
    if (r() < 0.2) P_.kneel.place(u + r.range(-1, 1), yz + r.range(-1, 1), r() * TAU, 1, y + 0.1);
    if (r() < 0.2) K.barrel.add(u - bw * 0.3, bz + front * 1.0, 0.8);
  }
  // doorsteps
  for (let i = 0; i < n; i++) {
    const u = x0 + (i + 0.5) * bw - front * bw * 0.24;
    if (r() < 0.16) (r() < 0.6 ? P_.talkW : P_.talk).place(u + r.range(-0.5, 0.5), z + front * (d / 2 + 1.5), r() * TAU, 1);
    if (r() < 0.06) P_.kneel.place(u, z + front * (d / 2 + 0.9), yaw + PI / 2, 1);
  }
  g.markRect(cx, z - front * 2.5, L / 2 + 0.3, d / 2 + 2.8, 0, OCC.BUILD);
}

function terraces(S, K) {
  const g = S.ground;
  const r = S.rand;
  let ads = 0;
  const run = (xa, xb, z, yaw) => {
    // split a run at the cross streets and anything already there
    let x = xa;
    while (x < xb - 12) {
      const front = yaw === 0 ? 1 : -1;
      let e = x;
      while (e < xb && g.free(e + 2, z, OCC.ROAD | OCC.BUILD | OCC.WATER | OCC.KEEP) && g.free(e + 2, z - front * 8.4, OCC.ROAD | OCC.BUILD | OCC.WATER | OCC.KEEP) && g.free(e + 2, z + front * 3.6, OCC.BUILD | OCC.WATER) && g.height(e + 2, z) < 12 && riverDist(e + 2, z).edge > 12) e += 2;
      const len = Math.min(e - x, 52);
      if (len >= 12) {
        terrace(S, K, x + 0.5, x + len - 0.5, z, yaw, { ad: r() < 0.4 ? ads++ : null });
        x += len + 3;
      } else x = e + 3;
    }
  };
  // south of the canal: back to back rows down to the river
  for (const [z, yaw] of [[132, PI], [158, 0], [200, PI], [226, 0], [250, PI], [276, 0], [302, PI], [330, 0], [356, PI]]) run(-176, 372, z, yaw);
  // west and east of the works, below the hill
  for (const [z, yaw] of [[132, PI], [158, 0]]) run(-330, -176, z, yaw);
  for (const [z, yaw] of [[-66, 0], [-40, PI], [-14, 0], [12, PI]]) { run(-380, -190, z, yaw); run(170, 420, z, yaw); }
  for (const [z, yaw] of [[132, PI], [158, 0], [204, PI]]) run(380, 436, z, yaw);
  // across the river
  for (const [z, yaw] of [[540, 0], [576, PI], [602, 0]]) run(-140, 370, z, yaw);
}

function dray(mb, l) {
  const n = l ? 7 : 14;
  mb.set(M.TIMBER, 0x5a3c24);
  mb.box(0, 0.85, 0, 2.8, 0.14, 1.45);
  for (const s of [-1, 1]) {
    mb.box(0, 0.97, s * 0.7, 2.8, 0.35, 0.06);
    mb.set(M.PAINT, 0x7a2418);
    for (const wx of [-0.9, 0.9]) {
      mb.tube(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU; return [wx + Math.cos(a) * 0.55, 0.58 + Math.sin(a) * 0.55, s * 0.88]; }), 0.055, 5, false);
      for (let k = 0; k < 5; k++) { const a = (k / 5) * PI + 0.2; mb.beam([wx + Math.cos(a) * 0.53, 0.58 + Math.sin(a) * 0.53, s * 0.88], [wx - Math.cos(a) * 0.53, 0.58 - Math.sin(a) * 0.53, s * 0.88], 0.05); }
    }
    mb.set(M.TIMBER, 0x5a3c24);
    mb.beam([1.4, 0.95, s * 0.45], [3.6, 1.1, s * 0.36], 0.08);
  }
  mb.set(M.TIMBER, 0x7a5430);
  for (let i = 0; i < 4; i++) mb.lathe(-0.9 + i * 0.62, 0, [[0.28, 0.99], [0.34, 1.3], [0.28, 1.65], [0.01, 1.65]], l ? 6 : 10);
}

function cab(mb, l) {
  const n = l ? 7 : 14;
  mb.set(M.PAINT, 0x14141a, 0, 20);
  mb.box(-0.2, 0.85, 0, 1.5, 1.45, 1.35);
  mb.box(0.78, 0.7, 0, 0.5, 0.45, 1.2);
  mb.set(M.DARKGLASS, 0x243040, 0, 0, 0.1);
  for (const s of [-0.69, 0.69]) mb.box(-0.2, 1.6, s, 0.9, 0.55, 0.02);
  mb.set(M.PAINT, 0x7a1c14);
  for (const s of [-1, 1]) {
    mb.tube(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU; return [Math.cos(a) * 0.72, 0.75 + Math.sin(a) * 0.72, s * 0.84]; }), 0.05, 5, false);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * PI; mb.beam([Math.cos(a) * 0.7, 0.75 + Math.sin(a) * 0.7, s * 0.84], [-Math.cos(a) * 0.7, 0.75 - Math.sin(a) * 0.7, s * 0.84], 0.035); }
    mb.beam([0.9, 0.9, s * 0.42], [3.4, 1.05, s * 0.36], 0.06);
  }
  mb.set(M.PAINT, 0x14141a);
  mb.box(-1.1, 2.35, 0, 0.5, 0.12, 0.9);
  mb.set(M.EMIT, 0xffc870, 0, 0, 2.4);
  for (const s of [-0.74, 0.74]) mb.box(0.62, 1.75, s, 0.14, 0.22, 0.12);
}

function tram(color) {
  return (mb, l) => {
    const n = l ? 6 : 12;
    mb.set(M.PAINT, color, 0, 30);
    mb.box(0, 0.65, 0, 4.4, 1.0, 2.05);
    mb.set(M.PAINT, 0xe8dcc0);
    mb.box(0, 2.45, 0, 4.4, 0.42, 2.05);
    mb.set(M.TIMBER, 0x5a3c24);
    mb.box(0, 2.87, 0, 5.8, 0.12, 2.15);
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 5; i++) mb.box(-2.15 + i * 0.86, 1.65, s * 1.0, 0.09, 0.82, 0.06);
      if (!l) {
        mb.set(M.IRON, 0x1c1a1a);
        for (let i = 0; i <= 14; i++) mb.box(-2.8 + i * 0.4, 2.99, s * 1.04, 0.03, 0.75, 0.03);
        mb.box(0, 3.72, s * 1.04, 5.7, 0.05, 0.05);
        mb.set(M.TIMBER, 0x5a3c24);
      }
      mb.set(M.IRON, 0x1c1a1a);
      for (const wx of [-1.5, 1.5]) mb.tube([[wx, 0.4, s * 0.7 - 0.07], [wx, 0.4, s * 0.7 + 0.07]], 0.4, n, true);
      mb.set(M.TIMBER, 0x5a3c24);
    }
    mb.set(M.EMIT, 0xffc470, 0, 0, 0.9);
    mb.box(0, 1.66, 0, 4.2, 0.78, 1.9);
    for (const e of [-2.55, 2.55]) {
      mb.set(M.TIMBER, 0x5a3c24);
      mb.box(e, 0.62, 0, 0.75, 0.1, 2.0);
      mb.set(M.IRON, 0x1c1a1a);
      mb.box(e + Math.sign(e) * 0.34, 0.72, 0, 0.05, 0.9, 2.0);
    }
    const uv = AT.ad(color % 8);
    mb.set(M.ATLAS, 0xffffff, 0, 130);
    for (const s of [-1, 1]) {
      const z = s * 1.07;
      mb.quad(s > 0 ? [-2.2, 3.0, z] : [2.2, 3.0, z], s > 0 ? [2.2, 3.0, z] : [-2.2, 3.0, z], s > 0 ? [2.2, 3.55, z] : [-2.2, 3.55, z], s > 0 ? [-2.2, 3.55, z] : [2.2, 3.55, z], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
    }
    mb.beam([2.6, 0.9, 0], [4.4, 1.0, 0], 0.07);
  };
}

// ── streets: trams, cabs, carts, lamps, wires, crowds ─────────────────────
function streets(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const horse = new Creature(S, 'vHorse', quadruped(BEASTS.horse), quadWalk(2.0, 0.42), { lods: 'beast', scale: 0.62, belly: 0.9 });
  const v = new THREE.Vector3(), t = new THREE.Vector3();
  // tram rails down the High Street
  const high = new Polyline(STREETS.high.map((p) => new THREE.Vector3(p[0], 0, p[1])));
  for (let s = 0; s < high.length - 4; s += 4) {
    high.at(s, v);
    high.tangent(s, t);
    const a = [v.x, v.z, t.x, t.z];
    high.at(s + 4, v);
    high.tangent(s + 4, t);
    for (const off of [-2.4, -1.0, 1.0, 2.4]) {
      mb.set(M.STEEL, 0x74706a, 0, 90);
      mb.detail(1);
      mb.beam([a[0] - a[3] * off, g.height(a[0], a[1]) + 0.03, a[1] + a[2] * off], [v.x - t.z * off, g.height(v.x, v.z) + 0.03, v.z + t.x * off], 0.07, 0.05);
    }
    mb.detail(0);
  }
  Object.entries(STREETS).forEach(([name, st], si) => {
    const id = lane(S, st, name === 'high' ? 1.7 : 1.9);
    const len = S.paths.length(id);
    const pave = [-1, 1].map((side) => lane(S, st.map(([x, z]) => [x, z + side * 4.2]), 0.45));
    const busy = name === 'high' ? 1 : name === 'south' ? 0.5 : 0.7;
    for (const p of pave) {
      const l = S.paths.length(p);
      P_.man.walk(p, Math.round((l / 26) * busy), { speed: 1.15, spread: 0.6 });
      P_.lady.walk(p, Math.round((l / 34) * busy), { speed: 0.9, spread: 0.6 });
      P_.gent.walk(p, Math.round((l / 60) * busy), { speed: 1.0, spread: 0.5 });
      P_.woman.walk(p, Math.round((l / 60) * busy), { speed: 0.95, spread: 0.5 });
      P_.worker.walk(p, Math.round((l / 50) * busy), { speed: 1.2, spread: 0.6 });
      P_.child.walk(p, Math.round((l / 120) * busy), { speed: 2.3, scale: 0.62, spread: 0.8 });
    }
    const carriages = name === 'high' ? 10 : 6;
    for (let k = 0; k < carriages; k++) {
      const s0 = ((k + r() * 0.4) / carriages) * len;
      const speed = 1.9;
      const o = { speed, jitter: 0, spread: 0, scaleVar: 0.02, gap: 1 };
      if (name === 'high' && k % 3 === 0) {
        fleet(S, `tram${k}`, tram([0x1c4a34, 0x7a1c1c, 0x1c2c5c, 0x6a3c14][k % 4]), { path: id, count: 1, start: s0, speed, ranges: [[0, 0, 200, 260], [260, 260, 900, 1000]] });
        horse.walk(id, 1, { ...o, start: s0 + 5.2, lateral: 0.42 });
        horse.walk(id, 1, { ...o, start: s0 + 5.2, lateral: -0.42 });
        P_.driver.walk(id, 1, { ...o, start: s0 + 2.5, lateral: 0 });
        for (let j = 0; j < 3; j++) P_.sit.walk(id, 1, { ...o, start: s0 - 1.8 + j * 1.6, lateral: j % 2 ? 0.5 : -0.5 });
      } else if (k % 2) {
        fleet(S, 'cab', cab, { path: id, count: 1, start: s0, speed, ranges: [[0, 0, 180, 230], [230, 230, 700, 800]] });
        horse.walk(id, 1, { ...o, start: s0 + 2.9 });
        P_.driver.walk(id, 1, { ...o, start: s0 - 1.1 });
      } else {
        fleet(S, 'dray', dray, { path: id, count: 1, start: s0, speed, ranges: [[0, 0, 180, 230], [230, 230, 700, 800]] });
        horse.walk(id, 1, { ...o, start: s0 + 3.4 });
        P_.worker.walk(id, 1, { ...o, start: s0 + 2.4, lateral: 1.4 });
      }
    }
    // gas lamps down both kerbs and a telegraph line
    const line = new Polyline(st.map((p) => new THREE.Vector3(p[0], 0, p[1])));
    let n = 0, prev = null;
    for (let s = 6; s < line.length; s += 19, n++) {
      line.at(s, v);
      const side = n % 2 ? 1 : -1;
      const lx = v.x, lz = v.z + side * 5.4;
      if (g.free(lx, lz, OCC.WATER)) {
        K.lamp.add(lx, lz, 1, 0);
        if (n % 4 === 0 && si < 3) S.point(lx, g.height(lx, lz) + 3.6, lz, 11, 0xffac50, 1.0, 0.25);
      }
      if (n % 6 === 2) {
        P_.lamp.place(lx + 0.8, lz - side * 0.4, side > 0 ? PI / 2 : -PI / 2, 1);
      }
      if (si === 0 || si === 3) {
        const px = v.x + 9, pz = v.z - 6.2;
        const py = g.height(px, pz);
        mb.set(M.TIMBER, 0x3c2c1e);
        mb.cyl(px, py - 0.3, pz, 0.16, 0.11, 8.6, 7, true, true);
        mb.box(px, py + 7.4, pz, 0.12, 0.12, 1.8);
        mb.box(px, py + 7.95, pz, 0.12, 0.12, 1.3);
        if (prev) {
          mb.detail(2);
          mb.set(M.IRON, 0x181614);
          for (const dz of [-0.8, -0.4, 0.4, 0.8]) {
            const yy = Math.abs(dz) > 0.5 ? 7.55 : 8.1;
            const mid = [(prev[0] + px) / 2, (prev[1] + py) / 2 + yy - 0.35, (prev[2] + pz) / 2 + dz];
            mb.beam([prev[0], prev[1] + yy, prev[2] + dz], mid, 0.022);
            mb.beam(mid, [px, py + yy, pz + dz], 0.022);
          }
          mb.detail(0);
        }
        prev = [px, py, pz];
      }
    }
  });
  for (const [x, z0, z1] of CROSS) {
    const pts = [[x, z0], [x, CANAL_Z - 13], [x, CANAL_Z + 13], [x, Math.min(z1, 300)]];
    const path = S.paths.addLane(pts.map(([px, pz], i) => [px, i === 1 || i === 2 ? 3.5 : g.height(px, pz) + 0.05, pz]).flatMap((p, i, a) => (i === 1 ? [p, [x, 4.5, CANAL_Z - 6], [x, 4.5, CANAL_Z + 6]] : [p])), 1.6);
    const len = S.paths.length(path);
    P_.man.walk(path, Math.round(len / 34), { speed: 1.15, spread: 0.6 });
    P_.lady.walk(path, Math.round(len / 60), { speed: 0.9, spread: 0.6 });
    P_.porter.walk(path, Math.round(len / 90), { speed: 0.95, spread: 0.5 });
  }
  // corners: newsboys, police, stalls, gossip
  for (const [x] of CROSS) {
    P_.news.place(x + 6, 171, -PI / 2, 0.72);
    P_.police.place(x - 6, 185, PI / 2, 1.05);
    for (let i = 0; i < 12; i++) [P_.talk, P_.talkW, P_.stand][i % 3].place(x + r.range(-11, 11), 177 + (r.chance(0.5) ? -1 : 1) * r.range(5.2, 7), r() * TAU, 1);
  }
  // shop fronts along the High Street
  for (let x = -170; x < 370; x += 7.4) {
    const z = 188;
    if (!g.free(x, z, OCC.BUILD | OCC.ROAD) && g.free(x, z - 1.6, OCC.WATER)) continue;
  }
  for (let x = -160; x < 360; x += 8.2) {
    for (const [z, face] of [[163.95, 1], [194.05, -1]]) {
      const back = face > 0 ? 158 : 200;
      if (CROSS.some(([cx]) => Math.abs(cx - x) < 8) || r() < 0.2 || g.free(x - 3, back, OCC.BUILD) || g.free(x + 3, back, OCC.BUILD)) continue;
      const uv = AT.shop(16 + r.int(0, 3));
      const y = g.height(x, z);
      mb.push(x, y, z, face > 0 ? 0 : PI);
      mb.set(M.TIMBER, r.pick([0x1c3a2c, 0x4a1c1c, 0x1c2840, 0x2c241c]));
      mb.box(0, 0, -1.2, 7.4, 0.6, 1.9);
      for (const u of [-3.6, -1.2, 1.2, 3.6]) mb.box(u, 0.6, -0.3, 0.14, 2.2, 0.14);
      mb.box(0, 2.75, -0.9, 7.5, 0.75, 1.4);
      mb.set(M.EMIT, 0xe8a050, 0, 0, 0.26);
      mb.box(0, 0.65, -1.3, 7.0, 2.05, 0.1);
      mb.set(M.TIMBER, 0x2a1c12);
      for (let u = -3.5; u <= 3.51; u += 0.875) mb.box(u, 0.65, -1.23, 0.06, 2.05, 0.04);
      mb.box(0, 2.2, -1.23, 7.0, 0.06, 0.04);
      mb.set(M.TIMBER, 0x5a3c24);
      for (const yy of [1.15, 1.7]) mb.box(0, yy, -1.1, 6.9, 0.05, 0.22);
      mb.set(M.POTTERY, 0x8a5a3c);
      for (let k = 0; k < 26; k++) mb.box(-3.2 + k * 0.255, k % 2 ? 1.2 : 1.75, -1.1, 0.13, 0.16 + (k % 5) * 0.045, 0.13);
      mb.set(M.ATLAS, 0xffffff, 0, 130);
      panel(mb, 0, 2.82, 6.6, 0.62, -0.18, [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
      mb.detail(2);
      for (let k = 0; k < 22; k++) {
        mb.set(r() < 0.5 ? M.POTTERY : M.PAINT, r.pick([0x8a3c24, 0x2c5c3c, 0xc8a040, 0x7a2430, 0xd8d0c0]));
        mb.box(-3.2 + k * 0.3, 0.6, -0.65 - (k % 3) * 0.18, 0.2, r.range(0.2, 0.55), 0.18);
      }
      mb.detail(0);
      if (r() < 0.6) {
        mb.set(M.STRIPE, r.pick([0x7a1c14, 0x1c4a34, 0x1c2c5c]));
        mb.sheet([-3.5, 2.5, 0.9], [3.5, 2.5, 0.9], [3.5, 2.95, -0.2], [-3.5, 2.95, -0.2], [[0, 0], [7, 0], [7, 1.2], [0, 1.2]]);
      }
      mb.pop();
      if (r() < 0.5) (r() < 0.5 ? P_.talkW : P_.talk).place(x + r.range(-2, 2), z + face * 0.9, (face > 0 ? PI / 2 : -PI / 2) + r.range(-0.5, 0.5), 1);
    }
  }
}

// ── market hall, cattle pens, timber and coal yards, sidings, allotments ──
function yards(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const dry = (x, z, m = 6) => riverDist(x, z).edge > m && g.free(x, z, OCC.BUILD | OCC.ROAD | OCC.WATER);
  const pitchOK = riverDist(214, 428).edge > 24;
  if (pitchOK) g.markRect(214, 428, 36, 27, 0, OCC.BUILD);
  // covered market: iron columns, glazed roofs, stalls and a crowd
  {
    const cx = -190, cz = 208;
    const y = g.height(cx, cz) - 0.05;
    mb.set(M.COBBLE, 0x8a8278);
    mb.box(cx, y - 0.2, cz, 46, 0.3, 26);
    mb.set(M.IRON, 0x2c4438);
    for (let u = -21; u <= 21; u += 7) for (const v of [-11, 0, 11]) {
      mb.cyl(cx + u, y, cz + v, 0.16, 0.12, 5.4, 8, false, true);
      for (const s of [-1, 1]) mb.beam([cx + u, y + 4.3, cz + v], [cx + u + s * 1.4, y + 5.4, cz + v], 0.08);
    }
    for (const v of [-5.5, 5.5]) {
      for (const s of [-1, 1]) {
        mb.set(M.SLATE, 0x4a505a);
        mb.sheet([cx - 22, y + 5.5, cz + v + s * 5.8], [cx + 22, y + 5.5, cz + v + s * 5.8], [cx + 22, y + 8.3, cz + v + s * 1.3], [cx - 22, y + 8.3, cz + v + s * 1.3]);
      }
      mb.set(M.DARKGLASS, 0x8ab0c0, 0, 0, 0.2);
      mb.box(cx, y + 8.2, cz + v, 44, 0.9, 2.6);
      mb.set(M.IRON, 0x2c4438);
      mb.box(cx, y + 9.1, cz + v, 44.4, 0.16, 3.0);
      for (let u = -22; u <= 22; u += 2.2) mb.box(cx + u, y + 8.2, cz + v, 0.09, 0.9, 2.66);
      for (let u = -21; u <= 21; u += 7) mb.beam([cx + u, y + 5.4, cz + v - 5.5], [cx + u, y + 5.4, cz + v + 5.5], 0.12);
    }
    for (let u = -19; u <= 19; u += 4.2) for (const v of [-8, -3, 3, 8]) {
      mb.set(M.TIMBER, 0x6a4a2c);
      mb.box(cx + u, y + 0.85, cz + v, 3.0, 0.1, 1.2);
      for (const s of [-1.4, 1.4]) mb.box(cx + u + s, y + 0.1, cz + v, 0.1, 0.75, 1.1);
      mb.detail(2);
      for (let k = 0; k < 12; k++) {
        mb.set(M.PAINT, r.pick([0x9a2a1c, 0xc8a030, 0x4a7a28, 0xd8c8a0, 0x7a2a4a, 0xd87028]));
        mb.ellipsoid(cx + u - 1.25 + (k % 6) * 0.5, y + 1.05, cz + v - 0.25 + Math.floor(k / 6) * 0.5, 0.2, 0.12, 0.2, 6, 4);
      }
      mb.detail(0);
      if (r() < 0.6) P_.stand.place(cx + u, cz + v - 1.1, -PI / 2, 1, y + 0.1);
      if (r() < 0.75) (r() < 0.5 ? P_.talkW : P_.talk).place(cx + u + r.range(-1, 1), cz + v + 1.3, PI / 2 + r.range(-0.4, 0.4), 1, y + 0.1);
    }
    const aisle = loop(S, cx, cz, 25, 15, { y: () => y + 0.1, jitter: 0.1 });
    P_.woman.walk(aisle, 14, { speed: 0.6, spread: 1.0 });
    P_.man.walk(aisle, 10, { speed: 0.7, spread: 1.0 });
    for (const [u, v] of [[-14, -2.5], [0, 2.5], [14, -2.5]]) S.point(cx + u, y + 4.2, cz + v, 12, 0xffb860, 0.9, 0.2);
    g.markRect(cx, cz, 24, 14, 0, OCC.BUILD);
  }
  // cattle and sheep pens beside the market
  const cow = new Creature(S, 'vPenCow', quadruped(BEASTS.cow), quadStand(), { lods: 'beast', scale: 0.68, belly: 0.9, pattern: 0xd8cfc0, stripes: 0.4 });
  const sheep = new Creature(S, 'vPenSheep', quadruped(BEASTS.sheep), quadGraze(-0.5), { lods: 'small', scale: 0.25 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const x = -268 + i * 10.5, z = 392 + j * 9;
    if (!dry(x, z, 5) || !dry(x + 4, z + 3, 3)) continue;
    mb.set(M.TIMBER, 0x6a5030);
    const y = g.height(x, z);
    for (const dz of [-3.8, 3.8]) for (const yy of [0.55, 1.05]) mb.box(x, y + yy, z + dz, 9.4, 0.1, 0.1);
    for (const dx of [-4.7, 4.7]) for (const yy of [0.55, 1.05]) mb.box(x + dx, y + yy, z, 0.1, 0.1, 7.6);
    for (let k = -2; k <= 2; k++) for (const dz of [-3.8, 3.8]) mb.box(x + k * 2.35, y - 0.1, z + dz, 0.14, 1.35, 0.14);
    for (let k = 0; k < (j ? 7 : 4); k++) (j ? sheep : cow).place(x + r.range(-3.4, 3.4), z + r.range(-2.6, 2.6), r() * TAU, r.range(0.85, 1.0));
    P_.stand.place(x + r.range(-4, 4), z + 4.6, PI / 2, 1);
    g.markRect(x, z, 5, 4.2, 0, OCC.BUILD);
  }
  // timber stacks, brick clamps, casks along the lower ground
  const stack = (x, z, yaw) => {
    const y = g.height(x, z);
    mb.push(x, y, z, yaw);
    const kind = r.int(0, 2);
    if (kind === 0) {
      mb.set(M.TIMBER, r.pick([0xc09a64, 0xa87c4c, 0xb89058]), 0, 12);
      const n = r.int(3, 8);
      for (let k = 0; k < n; k++) for (let j = -3; j <= 3; j++) mb.box(k % 2 ? 0.2 : 0, k * 0.24, j * 0.36, 6.2, 0.2, 0.3);
    } else if (kind === 1) {
      mb.set(M.BRICK, 0xa05038);
      for (let k = 0; k < r.int(2, 5); k++) mb.box(0, k * 0.42, 0, 5 - k * 0.7, 0.42, 2.4 - k * 0.3);
    } else {
      mb.set(M.IRON, 0x4a342a);
      for (let k = 0; k < 4; k++) for (let j = 0; j < 7 - k; j++) mb.tube([[-2.6, 0.22 + k * 0.36, -1.35 + j * 0.45 + k * 0.22], [2.6, 0.22 + k * 0.36, -1.35 + j * 0.45 + k * 0.22]], 0.2, 8, true);
    }
    mb.pop();
    g.markRect(x, z, 3.4, 1.6, yaw, OCC.BUILD);
  };
  for (let i = 0; i < 1500; i++) {
    const west = i % 3 === 0, north = i % 3 === 1;
    const x = west ? r.range(-340, -150) : north ? r.range(-190, 175) : r.range(-300, 420);
    const z = west ? r.range(182, 290) : north ? r.range(-100, 30) : r.chance(0.5) ? r.range(186, 300) : r.range(300, 470);
    const yaw = r.int(0, 1) * PI / 2 + r.range(-0.08, 0.08);
    if (!dry(x, z, 7) || g.height(x, z) > 7 || !g.freeRect(x, z, 4, 3, yaw, OCC.BUILD | OCC.ROAD | OCC.WATER)) continue;
    const k = r();
    if (k < 0.45) stack(x, z, yaw);
    else if (k < 0.6) { K.coal.add(x, z, r.range(0.8, 1.4)); P_.shovel.place(x + 3, z, PI, 1); g.markCircle(x, z, 2.6, OCC.BUILD); }
    else if (k < 0.7) { mb.push(x, g.height(x, z), z, r() * TAU); dray(mb, 0); mb.pop(); P_.talk.place(x + 2.2, z + 1.6, r() * TAU, 1); g.markCircle(x, z, 3, OCC.BUILD); }
    else if (k < 0.82) { for (let j = 0; j < r.int(4, 12); j++) K.barrel.add(x + (j % 4) * 0.85, z + Math.floor(j / 4) * 0.85, 1); g.markCircle(x + 1.2, z + 0.8, 3, OCC.BUILD); }
    else {
      // a workshop shed
      const y = g.height(x, z) - 0.1;
      mb.push(x, y, z, yaw);
      const wc = r.pick([0x5a3c28, 0x4a4440, 0x6a2c24]);
      mb.set(r() < 0.5 ? M.TIMBER : M.CORRUGATED, wc);
      mb.box(0, 0, 0, 7, 2.8, 4.2);
      mb.set(M.SLATE, 0x3a3c44);
      mb.gable(0, 2.8, 0, 7, 4.2, 1.3, 0.3, [M.TIMBER, wc]);
      mb.push(0, 0, 2.1);
      opening(mb, -1.8, 0.05, 1.4, 2.2, { glass: M.TIMBER, glassColor: 0x241810, sill: false });
      opening(mb, 1.5, 1.0, 1.6, 1.1, { mullion: true, glow: r() < 0.3 ? 0.9 : 0 });
      mb.pop();
      mb.pop();
      g.markRect(x, z, 4, 2.8, yaw, OCC.BUILD);
    }
  }
  // goods siding beside the station: parked wagons and a goods shed
  for (const [x0, z0, n] of [[-196, 4, 7], [-70, -34, 0], [110, -66, 9], [-250, 2, 5]]) {
    for (let k = 0; k < n; k++) {
      const x = x0 + k * 6.4, z = z0;
      if (!g.free(x, z, OCC.BUILD | OCC.WATER) || g.height(x, z) > 6.5) continue;
      const y = g.height(x, z);
      mb.set(M.STEEL, 0x6a6460, 0, 120);
      for (const s of [-0.75, 0.75]) mb.box(x, y + 0.12, z + s, 6.4, 0.1, 0.09);
      mb.set(M.TIMBER, 0x3a2a1c);
      for (let j = 0; j < 8; j++) mb.box(x - 2.8 + j * 0.8, y, z, 0.24, 0.12, 2.4);
      mb.set(M.TIMBER, r.pick([0x4a3424, 0x6a2c24, 0x3c3c40]));
      mb.box(x, y + 0.95, z, 5.4, r.range(0.9, 1.7), 2.3);
      mb.set(M.IRON, 0x181614);
      mb.box(x, y + 0.7, z, 5.8, 0.28, 2.0);
      for (const wx of [-1.8, 1.8]) for (const s of [-0.8, 0.8]) mb.tube([[x + wx, y + 0.62, z + s - 0.07], [x + wx, y + 0.62, z + s + 0.07]], 0.45, 12, true);
      g.markCircle(x, z, 3.4, OCC.BUILD);
    }
  }
  // allotments with sheds, and a football match on the recreation ground
  for (const [x0, z0] of [[92, 392], [128, 404], [300, 420], [336, 440], [64, 380]]) {
    if (!dry(x0, z0, 8) || !dry(x0 + 28, z0 + 22, 4)) continue;
    const y = g.height(x0 + 14, z0 + 11);
    mb.set(M.SOIL, 0x3a2818);
    for (let k = 0; k < 11; k++) mb.box(x0 + 14, y - 0.12, z0 + 1 + k * 2, 27, 0.18, 1.1);
    for (let k = 0; k < 11; k++) for (let u = 1; u < 27; u += 0.9) S.flora.add(k % 4 === 3 ? 'wheat' : 'greens', x0 + u, z0 + 1 + k * 2, r.range(0.6, 1.0));
    mb.set(M.TIMBER, 0x5a4430);
    for (const [dx, dz] of [[2, -2], [20, -2]]) {
      mb.box(x0 + dx, y, z0 + dz, 3, 2.1, 2.2);
      mb.set(M.CORRUGATED, 0x6a3c2c);
      mb.box(x0 + dx, y + 2.1, z0 + dz, 3.3, 0.14, 2.5);
      mb.set(M.TIMBER, 0x5a4430);
    }
    for (let k = 0; k < 4; k++) P_.shovel.place(x0 + r.range(2, 26), z0 + r.range(2, 20), r() * TAU, 1);
    g.markRect(x0 + 14, z0 + 11, 15, 13, 0, OCC.BUILD);
  }
  {
    const cx = 214, cz = 428;
    if (pitchOK) {
      const y = g.height(cx, cz);
      mb.set(M.PLAIN, 0xe8e8e0);
      for (const dz of [-20, 20]) mb.box(cx, y + 0.02, cz + dz, 62, 0.05, 0.14);
      for (const dx of [-31, 0, 31]) mb.box(cx + dx, y + 0.02, cz, 0.14, 0.05, 40);
      for (const e of [-31, 31]) {
        for (const s of [-3.6, 3.6]) mb.cyl(cx + e, y, cz + s, 0.07, 0.07, 2.4, 6, true, true);
        mb.box(cx + e, y + 2.38, cz, 0.12, 0.12, 7.3);
      }
      const team = [palette({ a: [0x9a1c1c], b: [0xe8e4dc], skin: [0xd8a888], hair: [0x2c1a0c] }), palette({ a: [0x1c3c7a], b: [0x202024], skin: [0xd8a888], hair: [0x4a3018] })];
      team.forEach((p, t) => {
        const c = new Creature(S, `vFoot${t}`, human({ torso: 'shirt', hat: 'cap' }), ANIM.run, { lods: 'person', pal: p });
        for (let k = 0; k < 11; k++) {
          const px = cx + r.range(-26, 26), pz = cz + r.range(-17, 17);
          const id = loop(S, px, pz, r.range(1.5, 5), r.range(1.5, 5), { n: 8 });
          c.walk(id, 1, { speed: r.range(1.8, 3.2) });
        }
      });
      for (let i = 0; i < 90; i++) {
        const s = i % 2 ? 1 : -1;
        [P_.stand, P_.talk, P_.stand][i % 3].place(cx + r.range(-32, 32), cz + s * (22 + r.range(0, 2.5)), s > 0 ? PI / 2 : -PI / 2, 1);
      }
    }
  }
}

// ── church, school, market hall, park and bandstand ───────────────────────
function civic(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  // church with a spire across the river
  const cx = -216, cz = 596;
  const y = g.height(cx, cz) - 0.1;
  mb.set(M.ASHLAR, 0x8c8070);
  mb.box(cx, y, cz, 30, 10, 12);
  mb.box(cx - 18, y, cz, 7, 24, 7);
  mb.set(M.SLATE, 0x38404c);
  mb.gable(cx, y + 10, cz, 30, 12, 7, 0.4, [M.ASHLAR, 0x8c8070]);
  mb.cyl(cx - 18, y + 24, cz, 4.4, 0.05, 24, 8, false, false);
  mb.set(M.GOLD, 0xc8a040);
  mb.cyl(cx - 18, y + 47.5, cz, 0.1, 0.08, 2.4, 6, true, true);
  mb.push(cx, y, cz);
  for (const s of [0, 2]) onFace(mb, s, 30, 12, () => { for (let u = -11; u <= 11; u += 5.5) opening(mb, u, 2.4, 1.5, 4.0, { arched: true, glass: M.STAINED, glassColor: 0xffffff, frame: M.ASHLAR, frameColor: 0xb4a890, t: 0.28, depth: 0.28, mullion: true }); });
  mb.pop();
  mb.set(M.PLAIN, 0xe8e4d8);
  for (const s of [-1, 1]) mb.box(cx - 18, y + 19, cz + s * 3.55, 2.2, 2.2, 0.1);
  g.markRect(cx - 4, cz, 20, 8, 0, OCC.BUILD);
  for (let i = 0; i < 40; i++) {
    const x = cx + r.range(-22, 18), z = cz + r.range(8, 20) * (i % 2 ? 1 : -1);
    mb.set(M.ASHLAR, r.pick([0x9a9488, 0x7c766c]));
    mb.box(x, g.height(x, z) - 0.1, z, 0.5, r.range(0.6, 1.1), 0.14);
  }
  // clock tower in the town centre
  const tx = 36, tz = 206;
  const ty = g.height(tx, tz);
  if (g.free(tx, tz, OCC.ROAD)) {
    mb.set(M.BRICK, 0x8a3c2a, 0);
    mb.box(tx, ty - 0.2, tz, 5.2, 21, 5.2);
    mb.set(M.ASHLAR, 0xd0c0a0);
    for (const yy of [0, 7, 14, 20.8]) mb.box(tx, ty + yy, tz, 5.8, 0.5, 5.8);
    mb.set(M.SLATE, 0x38404c);
    mb.cyl(tx, ty + 21.2, tz, 3.9, 0.05, 8, 4, false, false);
    mb.push(tx, ty, tz);
    for (let s = 0; s < 4; s++) onFace(mb, s, 5.2, 5.2, () => {
      mb.set(M.EMIT, 0xfff0c8, 0, 0, 1.2);
      const n = 20;
      for (let i = 0; i < n; i++) mb.tri([0, 17, 0.06], [Math.cos((i / n) * TAU) * 1.5, 17 + Math.sin((i / n) * TAU) * 1.5, 0.06], [Math.cos(((i + 1) / n) * TAU) * 1.5, 17 + Math.sin(((i + 1) / n) * TAU) * 1.5, 0.06]);
      mb.set(M.IRON, 0x101010);
      mb.beam([0, 17, 0.12], [0, 18.15, 0.12], 0.12);
      mb.beam([0, 17, 0.12], [0.75, 16.7, 0.12], 0.16);
    });
    mb.pop();
    g.markCircle(tx, tz, 5, OCC.BUILD);
  }
  // park with bandstand across the river
  const bx = 420, bz = 700;
  const by = g.height(bx, bz);
  mb.set(M.ASHLAR, 0xa89a84);
  mb.cyl(bx, by - 0.3, bz, 6, 6, 1.3, 8, true, false);
  mb.set(M.IRON, 0x1c3c2c);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + PI / 8;
    mb.cyl(bx + Math.cos(a) * 5.4, by + 1.0, bz + Math.sin(a) * 5.4, 0.1, 0.08, 3.4, 8, false, true);
  }
  mb.set(M.CORRUGATED, 0x6a2c24, 0, 10);
  mb.cone(bx, by + 4.4, bz, 6.8, 2.4, 8);
  mb.set(M.GOLD, 0xc8a040);
  mb.cyl(bx, by + 6.6, bz, 0.1, 0.06, 1.2, 6, true, true);
  for (let i = 0; i < 11; i++) {
    const a = i * 0.57;
    P_.sit.place(bx + Math.cos(a) * 2.6, bz + Math.sin(a) * 2.6, Math.atan2(Math.sin(a), -Math.cos(a)), 1, by + 1.0);
  }
  for (let i = 0; i < 70; i++) {
    const a = r() * TAU, d = r.range(8, 22);
    [P_.talk, P_.talkW, P_.stand][i % 3].place(bx + Math.cos(a) * d, bz + Math.sin(a) * d, Math.atan2(Math.sin(a), -Math.cos(a)), 1);
  }
  const park = loop(S, bx, bz, 30, 24);
  P_.lady.walk(park, 14, { speed: 0.7, spread: 1.5 });
  P_.gent.walk(park, 12, { speed: 0.75, spread: 1.5 });
  P_.child.walk(park, 6, { speed: 2.2, scale: 0.62, spread: 3 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.lamp.add(bx + Math.cos(a) * 26, bz + Math.sin(a) * 20, 1, 0); }
  g.markCircle(bx, bz, 8, OCC.BUILD);
}

// the hill: a mill-owner's house, glasshouse and a monument
function hill(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const P_ = K.people;
  const y = S.hillTop - 0.2;
  const house = (x, z, w, d, h) => {
    mb.push(x, y, z);
    mb.set(M.BRICK, 0x9a4a34);
    mb.box(0, 0, 0, w, h, d);
    mb.set(M.ASHLAR, 0xd8c8a8);
    mb.box(0, h, 0, w + 0.6, 0.5, d + 0.6);
    for (let s = 0; s < 4; s++) onFace(mb, s, w, d, (fw) => {
      for (let f = 0; f < 3; f++) windowRow(mb, fw, 1.0 + f * 3.6, 1.3, 2.2, 3.4, { frame: M.ASHLAR, frameColor: 0xe0d0b0, t: 0.18, depth: 0.18, mullion: true, glow: 0 }, 1.2);
      mb.set(M.ASHLAR, 0xd8c8a8);
      for (const u of [-fw / 2 + 0.3, fw / 2 - 0.3]) mb.box(u, 0, 0.1, 0.6, h, 0.2);
    });
    mb.set(M.SLATE, 0x38404c);
    mb.hip(0, h + 0.5, 0, w, d, 4, 0.3);
    mb.set(M.BRICK, 0x8a4430);
    for (const u of [-w / 3, 0, w / 3]) {
      mb.box(u, h + 2, -d / 5, 1.1, 4, 0.9);
      S.particles.emit({ pos: [x + u, y + h + 6.4, z - d / 5], vel: [0.1, 1.1, 0], count: 10, life: 10, size: [0.4, 3], type: P.SMOKE, spread: 0.1, alpha: 0.2 });
    }
    mb.pop();
  };
  house(-6, -428, 30, 17, 11.5);
  house(-28, -428, 14, 22, 9);
  house(18, -428, 12, 22, 9);
  // porch
  mb.set(M.ASHLAR, 0xe0d0b0);
  for (const u of [-3.6, -1.2, 1.2, 3.6]) mb.cyl(-6 + u, y, -417.4, 0.28, 0.24, 4.2, 12, false, true);
  mb.box(-6, y + 4.2, -418.4, 9, 0.6, 3.4);
  // glasshouse
  mb.set(M.IRON, 0xe8e8e0);
  for (let i = 0; i <= 10; i++) {
    const x = 32 + i * 1.8;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * PI, b = ((k + 1) / 8) * PI;
      mb.beam([x, y + 2 + Math.sin(a) * 4, -418 + Math.cos(a) * 5], [x, y + 2 + Math.sin(b) * 4, -418 + Math.cos(b) * 5], 0.1);
    }
    for (const s of [-5, 5]) mb.box(x, y, -418 + s, 0.12, 2, 0.12);
  }
  for (let k = 0; k <= 8; k++) {
    const a = (k / 8) * PI;
    mb.beam([32, y + 2 + Math.sin(a) * 4, -418 + Math.cos(a) * 5], [50, y + 2 + Math.sin(a) * 4, -418 + Math.cos(a) * 5], 0.07);
  }
  mb.set(M.EMIT, 0xc8e0b0, 0, 0, 0.35);
  mb.box(41, y + 0.1, -418, 16, 0.8, 8);
  // monument column
  mb.set(M.ASHLAR, 0xc8bca4);
  mb.box(0, y, -376, 6, 3.5, 6);
  mb.cyl(0, y + 3.5, -376, 1.4, 1.1, 22, 18, false, true);
  mb.box(0, y + 25.5, -376, 3.2, 0.9, 3.2);
  mb.set(M.BRONZE, 0x4a6a58, 1);
  mb.cyl(0, y + 26.4, -376, 0.55, 0.35, 2.4, 10, false, true);
  mb.ellipsoid(0, y + 29.2, -376, 0.3, 0.4, 0.3, 8, 6);
  for (let i = 0; i < 40; i++) [P_.talk, P_.talkW, P_.stand][i % 3].place(r.range(-30, 30), -380 + r.range(-18, 18), r() * TAU, 1, y + 0.2);
  const walk = loop(S, 0, -392, 46, 36, { y: () => y + 0.2 });
  P_.lady.walk(walk, 12, { speed: 0.7, spread: 1.5 });
  P_.gent.walk(walk, 10, { speed: 0.75, spread: 1.5 });
  const wayPts = [];
  const v = new THREE.Vector3();
  for (let s = 0; s <= S.way.line.length; s += 5) {
    S.way.line.at(Math.min(s, S.way.line.length - 0.01), v);
    wayPts.push([v.x, S.ground.height(v.x, v.z) + 0.05, v.z]);
  }
  const way = S.paths.addLane(wayPts, 1.6);
  P_.man.walk(way, 12, { speed: 1.0, spread: 0.8 });
  P_.lady.walk(way, 8, { speed: 0.85, spread: 0.8 });
  for (let i = 0; i < wayPts.length; i += 5) K.lamp.add(wayPts[i][0] + 3.6, wayPts[i][2], 0.9, 0);
  S.ground.markCircle(0, -420, 60, OCC.BUILD);
}

// ── river: coal barges, a paddle tug, wharves, mudlarks ───────────────────
function riverLife(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const a = new THREE.Vector3(), t = new THREE.Vector3();
  const pts = [];
  const sA = RIVER.nearest(380, 520).s, sB = RIVER.nearest(-350, 205).s;
  for (let s = sA; s <= sB; s += 14) {
    RIVER.at(s, a);
    pts.push([a.x, 0, a.z]);
  }
  const water = S.paths.addLane(pts, 12);
  const deck = S.paths.addLane(pts.map((p) => [p[0], 1.15, p[2]]), 12);
  const len = S.paths.length(water);
  const tug = (m, l) => {
    const n = l ? 6 : 14;
    const w = (u) => 2.6 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 3)), 0.6);
    for (let i = 0; i < n; i++) {
      const u0 = (i / n) * 2 - 1, u1 = ((i + 1) / n) * 2 - 1, x0 = u0 * 9, x1 = u1 * 9;
      m.set(M.PAINT, 0x141214);
      m.quad([x0, -0.5, w(u0) * 0.75], [x1, -0.5, w(u1) * 0.75], [x1, 1.3, w(u1)], [x0, 1.3, w(u0)]);
      m.quad([x1, -0.5, -w(u1) * 0.75], [x0, -0.5, -w(u0) * 0.75], [x0, 1.3, -w(u0)], [x1, 1.3, -w(u1)]);
      m.set(M.TIMBER, 0x6a4c30);
      m.quad([x0, 1.1, w(u0)], [x1, 1.1, w(u1)], [x1, 1.1, -w(u1)], [x0, 1.1, -w(u0)]);
    }
    m.set(M.PAINT, 0xd8ccb0);
    m.box(1.6, 1.1, 0, 3.4, 2.1, 2.6);
    m.set(M.DARKGLASS, 0x203040, 0, 0, 0.2);
    for (const s of [-1.32, 1.32]) m.box(1.6, 2.2, s, 2.6, 0.7, 0.02);
    m.set(M.PAINT, 0x14141a);
    m.cyl(-2.2, 1.1, 0, 0.7, 0.62, 5.4, l ? 8 : 16, true, true);
    m.set(M.PAINT, 0x9a2418);
    m.cyl(-2.2, 5.0, 0, 0.66, 0.65, 0.7, l ? 8 : 16, false, true);
    for (const s of [-1, 1]) {
      m.set(M.PAINT, 0x7a1c14);
      m.tube([[-0.6, 0.7, s * 2.5], [-0.6, 0.7, s * 3.3]], 1.45, l ? 10 : 20, true);
    }
  };
  fleet(S, 'tug', tug, { path: water, count: 2, start: 30, gap: len / 2, speed: 3.0 });
  const barge = (m, l) => {
    const n = l ? 5 : 10;
    const w = (u) => 2.4 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 6)), 0.5);
    for (let i = 0; i < n; i++) {
      const u0 = (i / n) * 2 - 1, u1 = ((i + 1) / n) * 2 - 1, x0 = u0 * 8, x1 = u1 * 8;
      m.set(M.TIMBER, 0x241a14);
      m.quad([x0, -0.4, w(u0) * 0.8], [x1, -0.4, w(u1) * 0.8], [x1, 1.1, w(u1)], [x0, 1.1, w(u0)]);
      m.quad([x1, -0.4, -w(u1) * 0.8], [x0, -0.4, -w(u0) * 0.8], [x0, 1.1, -w(u0)], [x1, 1.1, -w(u1)]);
      m.set(M.TIMBER, 0x4a3828);
      m.quad([x0, 0.8, w(u0)], [x1, 0.8, w(u1)], [x1, 0.8, -w(u1)], [x0, 0.8, -w(u0)]);
    }
    m.set(M.ASPHALT, 0x101012);
    for (let i = 0; i < 4; i++) m.ellipsoid(-4.2 + i * 2.8, 1.1, 0, 1.7, 0.8, 1.7, l ? 7 : 12, 5);
  };
  fleet(S, 'lighter', barge, { path: water, count: 2, start: 30 - 20, gap: len / 2, speed: 3.0 });
  P_.stand.walk(deck, 2, { speed: 3.0, jitter: 0, spread: 0, scaleVar: 0, start: 30 - 6.5, gap: len / 2 });
  P_.stand.walk(deck, 2, { speed: 3.0, jitter: 0, spread: 0, scaleVar: 0, start: 10 - 7, gap: len / 2 });
  for (let i = 0; i < 2; i++) {
    const s0 = 30 + (i * len) / 2;
    S.particles.emit({ pos: [-2.2, 6.2, 0], vel: [0, 2.2, 0], count: 55, life: 7, size: [0.7, 5.5], type: P.SOOT, spread: 0.2, alpha: 0.45, path: water, start: s0, speed: 3.0 });
    for (const back of [0, 20])
      S.boats.push((time) => {
        const s = (s0 - back + 3.0 * time + len * 4) % len;
        S.paths.at(water, s, a);
        S.paths.tangent(water, s, t);
        return { x: a.x, z: a.z, heading: Math.atan2(t.z, t.x), strength: back ? 0.7 : 1.2 };
      });
  }
  // timber and brick quays along the built-up banks
  for (const [xa, za, side] of [[-250, 262, -1], [-80, 350, -1], [60, 430, -1], [170, 478, -1]]) {
    const s = RIVER.nearest(xa, za).s;
    const [qx, qz] = bank(s, s + 1, -0.5, side, 1)[0];
    RIVER.tangent(s, t);
    const yaw = Math.atan2(-t.z, t.x);
    mb.push(qx, 0, qz, yaw);
    mb.set(M.BRICK, 0x5a3428, 1);
    mb.box(0, -4, 0, 44, 7.4, 3.5);
    mb.set(M.TIMBER, 0x2c2018);
    for (let i = -7; i <= 7; i++) mb.box(i * 3, -3, 1.9, 0.4, 6.8, 0.4);
    mb.pop();
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    for (let i = 0; i < 18; i++) {
      const u = r.range(-20, 20), v = r.range(-1.2, 0.8);
      const px = qx + c * u + sn * v, pz = qz - sn * u + c * v;
      if (i % 3 === 0) K.barrel.add(px, pz, 1, null, 3.4); else if (i % 3 === 1) K.crate.add(px, pz, 0.8, null, 3.4); else K.sack.add(px, pz, 1, null, 3.4);
    }
    for (let i = 0; i < 7; i++) { const u = r.range(-20, 20); [P_.stand, P_.porter, P_.talk][i % 3].place(qx + c * u, qz - sn * u, r() * TAU, 1, 3.4); }
    g.markCircle(qx, qz, 8, OCC.BUILD);
  }
  // road bridge: iron arches over the river at the west end of town
  {
    const x0 = -294, z0 = 206, x1 = -312, z1 = 296;
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    const L = Math.hypot(x1 - x0, z1 - z0) + 8;
    const yaw = Math.atan2(-(z1 - z0), x1 - x0);
    const deckY = 7.0;
    mb.push(mx, 0, mz, yaw);
    mb.set(M.COBBLE, 0x8a8278);
    mb.box(0, deckY - 0.45, 0, L, 0.5, 8.4);
    const spans = 3;
    const sl = L / spans;
    for (let i = 0; i <= spans; i++) {
      mb.set(M.ASHLAR, 0x948672);
      mb.box(-L / 2 + i * sl, -7, 0, 3.2, deckY + 6.6, 9.6);
    }
    for (let i = 0; i < spans; i++) {
      const u = -L / 2 + (i + 0.5) * sl;
      for (const z of [-4.0, 0, 4.0]) {
        mb.set(M.IRON, 0x2c4438);
        const n = 12;
        for (let k = 0; k < n; k++) {
          const a0 = (k / n) * 2 - 1, a1 = ((k + 1) / n) * 2 - 1;
          const y0 = deckY - 0.9 - a0 * a0 * 4.2, y1 = deckY - 0.9 - a1 * a1 * 4.2;
          mb.beam([u + (a0 * (sl - 3)) / 2, y0, z], [u + (a1 * (sl - 3)) / 2, y1, z], 0.45, 0.5);
          mb.beam([u + (a0 * (sl - 3)) / 2, y0, z], [u + (a0 * (sl - 3)) / 2, deckY - 0.5, z], 0.14);
        }
      }
    }
    mb.set(M.IRON, 0x2c4438);
    for (const z of [-4.1, 4.1]) {
      mb.box(0, deckY + 1.05, z, L, 0.12, 0.14);
      for (let u = -L / 2; u <= L / 2; u += 1.2) mb.box(u, deckY, z, 0.09, 1.1, 0.09);
      for (let u = -L / 2 + 6; u < L / 2; u += 18) {
        mb.cyl(u, deckY, z, 0.09, 0.07, 3.0, 7, false, true);
        mb.set(M.EMIT, 0xffb458, 0, 0, 3);
        mb.cyl(u, deckY + 3.0, z, 0.13, 0.2, 0.45, 6, true, false);
        mb.set(M.IRON, 0x2c4438);
      }
    }
    for (const e of [-1, 1]) {
      const ux = mx + Math.cos(yaw) * e * (L / 2 + 18), uz = mz - Math.sin(yaw) * e * (L / 2 + 18);
      const yF = g.height(ux, uz) + 0.05;
      mb.set(M.COBBLE, 0x8a8278);
      mb.sheet([e * (L / 2), deckY + 0.05, -4.2], [e * (L / 2), deckY + 0.05, 4.2], [e * (L / 2 + 18), yF, 4.2], [e * (L / 2 + 18), yF, -4.2]);
      mb.set(M.BRICK, 0x7a3c2c, 1);
      for (const s of [-4.2, 4.2]) mb.sheet([e * (L / 2), -1, s], [e * (L / 2), deckY + 1, s], [e * (L / 2 + 18), yF + 1, s], [e * (L / 2 + 18), -1, s]);
    }
    mb.pop();
    S.water.rock(mx + Math.cos(yaw) * sl * 0.5, mz - Math.sin(yaw) * sl * 0.5, 3, 1);
    S.water.rock(mx - Math.cos(yaw) * sl * 0.5, mz + Math.sin(yaw) * sl * 0.5, 3, 1);
    const dx = (x1 - x0) / (L - 8), dz = (z1 - z0) / (L - 8);
    const road = [];
    for (let u = -L / 2 - 24; u <= L / 2 + 24; u += 4) {
      const x = mx + dx * u, z = mz + dz * u;
      const over = clamp((Math.abs(u) - L / 2) / 18, 0, 1);
      road.push([x, lerp(deckY + 0.1, g.height(x, z) + 0.1, over), z]);
    }
    const id = S.paths.addLane(road, 2.0);
    P_.man.walk(id, 10, { speed: 1.15, spread: 0.7 });
    P_.lady.walk(id, 6, { speed: 0.9, spread: 0.7 });
    P_.porter.walk(id, 4, { speed: 0.95, spread: 0.5 });
    const horse = new Creature(S, 'vBridgeHorse', quadruped(BEASTS.horse), quadWalk(2.0, 0.42), { lods: 'beast', scale: 0.62, belly: 0.9 });
    const l = S.paths.length(id);
    for (let k = 0; k < 2; k++) {
      const s0 = 10 + (k * l) / 2;
      fleet(S, 'dray', dray, { path: id, count: 1, start: s0, speed: 1.5, ranges: [[0, 0, 180, 230], [230, 230, 700, 800]] });
      horse.walk(id, 1, { speed: 1.5, jitter: 0, spread: 0, scaleVar: 0.02, gap: 1, start: s0 + 3.4 });
    }
  }
}

function country(S, K) {
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const id = lane(S, BRIDGE_ROAD.slice(2), 1.6);
  P_.man.walk(id, 8, { speed: 1.1, spread: 0.6 });
  const cow = new Creature(S, 'vCow', quadruped(BEASTS.cow), quadGraze(-0.9), { lods: 'beast', scale: 0.7, belly: 0.9, pattern: 0xd8cfc0, stripes: 0.4 });
  const sheep = new Creature(S, 'vSheep', quadruped(BEASTS.sheep), quadGraze(-1.0), { lods: 'small', scale: 0.25 });
  for (const [x, z, c] of [[-620, 40, 1], [-760, 300, 0], [520, 90, 1], [640, 260, 0], [-420, -70, 1], [-560, 480, 0], [200, 800, 1]]) {
    for (let i = 0; i < 24; i++) {
      const px = x + r.range(-26, 26), pz = z + r.range(-18, 18);
      if (g.free(px, pz, OCC.WATER | OCC.BUILD | OCC.ROAD | OCC.FIELD)) (c ? sheep : cow).place(px, pz, r() * TAU, r.range(0.85, 1.05));
    }
    P_.stand.place(x + 20, z + 12, r() * TAU, 1);
  }
  for (const [x0, z0, x1, z1] of [[-880, 20, -720, 110], [-710, 20, -560, 100], [-120, 740, 90, 830], [560, 180, 680, 300]]) {
    for (let i = 0; i < 7; i++) {
      const x = r.range(x0 + 4, x1 - 4), z = r.range(z0 + 4, z1 - 4);
      if (g.free(x, z, OCC.WATER | OCC.BUILD | OCC.ROAD)) P_.shovel.place(x, z, r() * TAU, 1);
    }
  }
}

function birds(S) {
  const pigeon = { span: 0.62, body: 0.3, color: 0x6a6a74, wing: 0x54545e, beak: 0x30282c, tail: 0.14, scale: 0.15 };
  const gull = { span: 1.35, body: 0.5, color: 0xd8d8d4, wing: 0xb8bcc0, beak: 0xd8a030, tail: 0.18, scale: 0.24 };
  const crow = { span: 0.9, body: 0.42, color: 0x121214, wing: 0x17171b, beak: 0x3c3c40, tail: 0.18, scale: 0.18 };
  flock(S, 'pigeonV', { model: pigeon, count: 50, at: [20, 28, 150], rx: 80, rz: 60, speed: 11, rate: 4.5, amp: 0.8, gap: 1.3, spread: 4 });
  flock(S, 'pigeonV', { model: pigeon, count: 30, at: [-190, 22, 130], rx: 50, rz: 40, speed: 10, rate: 4.2, amp: 0.8, gap: 1.6, spread: 3, dir: -1 });
  flock(S, 'gullV', { model: gull, count: 22, at: [-300, 20, 240], rx: 110, rz: 70, speed: 9, rate: 2.4, amp: 0.55, gap: 8, spread: 6 });
  flock(S, 'crowV', { model: crow, count: 14, at: [0, 232, -400], rx: 70, rz: 60, speed: 9, rate: 3.0, amp: 0.7, gap: 6, spread: 8 });
}

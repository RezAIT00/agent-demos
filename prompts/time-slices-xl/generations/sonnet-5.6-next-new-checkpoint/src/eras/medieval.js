// ───────────────────────────────────────────────────────────────────────────
// 1350. A castle on the hill, a walled timber-framed town with its market,
// a cathedral still being built, a stone bridge, a turning watermill and the
// long strips of the open fields.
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
import { Polyline, TAU, PI, clamp, lerp, smoothstep, fbm2, pointInPoly } from '../util.js';
import { onFace, panel, opening, crenels, stairs } from '../arch.js';
import { rocks, pebbles, route, lane, loop, bank, flock, fire, ribbon, propSet, fleet, mover } from './common.js';

const TOWNW = [[-345, 70], [-300, 25], [-180, 0], [-40, -6], [90, 8], [200, 45], [248, 130], [238, 230], [206, 300], [150, 360], [40, 374], [-40, 332], [-120, 264], [-230, 202], [-340, 152]];
const GATES = [[-343, 110], [244, 168], [-92, -1], [-228, 202], [40, 374]];
const STREETS = [
  [[-343, 110], [-250, 121], [-150, 129], [-88, 140]],
  [[12, 168], [62, 170], [150, 178], [244, 168]],
  [[-60, 116], [-66, 66], [-90, 30], [-92, -6]],
  [[-88, 162], [-160, 182], [-228, 202]],
  [[-42, 188], [-32, 242], [18, 300], [40, 374]],
  [[-250, 121], [-266, 72], [-180, 40], [-66, 62]],
  [[-150, 129], [-162, 44]],
  [[-88, 162], [-112, 234]],
  [[-60, 116], [16, 66], [40, 44], [132, 42], [196, 90], [200, 174]],
  [[150, 178], [162, 250], [124, 322], [26, 306]],
  [[-32, 242], [62, 232], [162, 250]],
  [[62, 170], [62, 232]],
  [[-300, 117], [-310, 60]],
  [[-230, 123], [-222, 178]],
];
const MARKET = { x0: -92, x1: 10, z0: 118, z1: 188 };
const CATH = { x: 102, z: 110 };
const ROADS = [
  [[-920, 128], [-740, 130], [-560, 124], [-430, 106], [-343, 110]],
  [[244, 168], [330, 176], [440, 150], [580, 170], [760, 150]],
  [[-276, 300], [-300, 346], [-380, 380], [-470, 380], [-600, 330], [-760, 380]],
  [[-300, 346], [-200, 440], [-80, 520], [20, 600], [180, 660], [320, 690]],
  [[40, 374], [60, 400], [40, 408]],
];
const CASTLE_WAY = [[-92, -6], [-60, -50], [-108, -118], [-86, -190], [62, -236], [54, -292], [4, -318], [0, -346]];
const BRIDGE = { x: -251, z: 252, dx: 0.482, dz: -0.876, half: 56 };
const FIELDS = [
  [-900, -50, -700, 100, 0], [-690, -70, -450, 30, 0], [270, -30, 470, 100, 1], [290, 200, 470, 330, 0],
  [-150, 560, 90, 760, 1], [100, 600, 300, 760, 1], [-880, 160, -760, 250, 1], [-620, 540, -420, 660, 0], [480, 200, 650, 340, 0], [-420, -110, -310, -10, 1],
];
const STRIP_CROPS = [1, 3, 7, 4, 1, 7, 2, 6, 1, 4];

export default {
  label: '1350',
  baseMat: GM.GRASS,
  water: 'clear',
  haze: [0.70, 0.71, 0.72, 0.00012],
  terrain: { rockTint: [1.05, 1.0, 0.9] },

  shape(S) {
    const g = S.ground;
    S.castleY = g.height(0, -420);
    g.flattenCircle(0, -420, 86, S.castleY, 34);
    S.way = g.gradeAlong(CASTLE_WAY, 4.5, 10, 5);
    g.flattenPoly([[MARKET.x0 - 6, MARKET.z0 - 6], [MARKET.x1 + 6, MARKET.z0 - 6], [MARKET.x1 + 6, MARKET.z1 + 6], [MARKET.x0 - 6, MARKET.z1 + 6]], 3.3, 10);
    g.flattenPoly([[CATH.x - 78, CATH.z - 34], [CATH.x + 70, CATH.z - 34], [CATH.x + 70, CATH.z + 60], [CATH.x - 78, CATH.z + 60]], 3.35, 8);

    g.paintLine(GM.MUD, RIVER.pts, 20, 0.85);
    g.scatterBlobs(GM.DRY, 300, 6, 26, 0.5, (x, z) => riverDist(x, z).edge > 30);
    g.paintPoly(GM.SOIL, TOWNW, 0.85);
    g.paintPoly(GM.COBBLE, [[MARKET.x0, MARKET.z0], [MARKET.x1, MARKET.z0], [MARKET.x1, MARKET.z1], [MARKET.x0, MARKET.z1]], 1);
    for (const st of STREETS) {
      g.paintLine(GM.COBBLE, st, 5.6, 1);
      g.markLine(st, 3.0, OCC.ROAD);
    }
    for (const road of ROADS) {
      g.paintLine(GM.PATH, road, 7, 0.9);
      g.paintLine(GM.MUD, road, 3, 0.55);
      g.markLine(road, 4, OCC.ROAD);
    }
    g.paintLine(GM.PATH, CASTLE_WAY, 8, 1);
    g.markLine(CASTLE_WAY, 6, OCC.ROAD);
    g.paintBlob(GM.GRAVEL, 0, -420, 70, 0.9);
    g.markCircle(0, -420, 86, OCC.KEEP);
    g.markRect((MARKET.x0 + MARKET.x1) / 2, (MARKET.z0 + MARKET.z1) / 2, (MARKET.x1 - MARKET.x0) / 2, (MARKET.z1 - MARKET.z0) / 2, 0, OCC.PLAZA);
    g.markRect(CATH.x - 2, CATH.z, 64, 28, 0, OCC.KEEP);
    g.markRect(CATH.x - 14, CATH.z + 41, 24, 17, 0, OCC.KEEP);
    g.paintPoly(GM.PAVING, [[CATH.x - 72, CATH.z - 26], [CATH.x - 50, CATH.z - 26], [CATH.x - 50, CATH.z + 26], [CATH.x - 72, CATH.z + 26]], 0.9);
    // tournament ground west of the walls
    g.paintBlob(GM.SAND, -596, 82, 30, 0.8);
    g.markRect(-596, 82, 52, 34, 0, OCC.KEEP);
    // the open fields in long strips
    let k = 0;
    for (const [x0, z0, x1, z1, alongX] of FIELDS) {
      const len = alongX ? z1 - z0 : x1 - x0;
      for (let a = 0; a < len - 6; a += 11) {
        const crop = STRIP_CROPS[k++ % STRIP_CROPS.length];
        const poly = alongX ? [[x0, z0 + a], [x1, z0 + a], [x1, z0 + a + 10], [x0, z0 + a + 10]] : [[x0 + a, z0], [x0 + a + 10, z0], [x0 + a + 10, z1], [x0 + a, z1]];
        g.field(poly, alongX ? 0 : PI / 2, crop);
      }
    }
  },

  build(S) {
    const g = S.ground;
    const r = S.rand;
    const F = S.flora;

    // ── plants ───────────────────────────────────────────────────────────
    F.define('oak', 'broad', { h: 14, leaf: 0x92b05c });
    F.define('beech', 'broad', { h: 18, leaf: 0xb4c464 });
    F.define('apple', 'broad', { h: 4.6, leaf: 0xa8c060 });
    F.define('birch', 'birch', { h: 11, leaf: 0xc8d070 });
    F.define('willow', 'willow', { h: 10, leaf: 0xc0c870 });
    F.define('yew', 'conifer', { h: 9, leaf: 0x587050 });
    F.define('pine', 'conifer', { h: 16, leaf: 0x6a8a58 });
    F.define('hedge', 'shrub', { h: 1.5, leaf: 0x7c9a48 });
    F.define('bramble', 'shrub', { h: 0.9, leaf: 0x98a058 });
    F.define('wheat', 'crop', { h: 1.05, leaf: 0xf8d070 });
    F.define('greens', 'shrub', { h: 0.5, leaf: 0x88b048 }, { band: 'small' });
    F.define('grass', 'clump', { h: 0.6, cell: LEAF.GRASS, leaf: 0xb4c870, aspect: 0.9, spread: 0.45 }, { cast: false });
    F.define('reed', 'clump', { h: 2.0, cell: LEAF.REED, leaf: 0xc8cc84, aspect: 0.5, spread: 0.8 }, { band: 'mid' });
    F.define('flower', 'flowers', { h: 0.45, leaf: 0xffffff });

    const K = kit(S);
    castle(S, K);
    townWalls(S, K);
    cathedral(S, K, CATH.x, 3.35, CATH.z);
    market(S, K);
    town(S, K);
    bridge(S, K);
    watermill(S, K);
    fields(S, K);
    tournament(S, K, -596, 82);
    countryside(S, K);
    riverLife(S, K);
    birds(S);

    const mask = OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.KEEP | OCC.FIELD | OCC.PLAZA;
    const inTown = (x, z) => pointInPoly(x, z, TOWNW);
    F.scatter('oak', 1500, (x, z) => {
      if (inTown(x, z)) return 0.004;
      const f = fbm2(x / 190 - 3, z / 190 + 8, 3);
      return f > 0.12 ? 0.8 : 0.015;
    }, { mask, min: 0.6, max: 1.15 });
    F.scatter('beech', 700, (x, z) => (!inTown(x, z) && fbm2(x / 150 + 9, z / 150, 3) > 0.2 ? 0.8 : 0), { mask, min: 0.6, max: 1.0 });
    F.scatter('pine', 500, (x, z) => (g.height(x, z) > 26 && g.height(x, z) < 185 ? 0.6 : 0), { mask, min: 0.5, max: 0.95 });
    F.scatter('yew', 160, (x, z) => (g.height(x, z) > 10 ? 0.4 : 0.02), { mask, min: 0.6, max: 1.0 });
    F.scatter('birch', 400, (x, z) => (!inTown(x, z) && fbm2(x / 90, z / 90 - 4, 3) > 0.28 ? 0.8 : 0.01), { mask, min: 0.7, max: 1.1 });
    F.scatter('willow', 120, (x, z) => { const e = riverDist(x, z).edge; return e > 3 && e < 22 ? 0.8 : 0; }, { mask, min: 0.6, max: 1.0, tries: 60 });
    F.scatter('hedge', 700, () => 0.4, { mask: mask | 0 });
    // hedgerows between the fields
    for (const [x0, z0, x1, z1] of FIELDS) {
      for (let x = x0; x <= x1; x += 2.4) for (const z of [z0 - 3, z1 + 3]) if (g.free(x, z, OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.KEEP)) F.add(r() < 0.07 ? 'oak' : 'hedge', x + r.range(-0.5, 0.5), z + r.range(-0.6, 0.6), r() < 0.07 ? 0.55 : r.range(0.8, 1.2));
    }
    F.scatter('bramble', 1800, () => 0.4, { mask });
    F.scatter('reed', 1700, (x, z) => { const e = riverDist(x, z).edge; return e > -2 && e < 2.5 ? 0.8 : 0; }, { mask: OCC.KEEP | OCC.BUILD, tries: 120 });
    F.scatter('grass', 7000, (x, z) => clamp(0.35 + fbm2(x / 40, z / 40, 3), 0, 1) * (inTown(x, z) ? 0.25 : 1), { mask, min: 0.6, max: 1.35 });
    F.scatter('flower', 3000, (x, z) => (!inTown(x, z) && fbm2(x / 38 + 9, z / 38, 3) > 0.12 ? 0.7 : 0.01), { mask });
    for (const [x0, z0, x1, z1, alongX] of FIELDS) {
      const len = alongX ? z1 - z0 : x1 - x0;
      let k = Math.floor(Math.abs(x0 + z0)) % STRIP_CROPS.length;
      for (let a = 0; a < len - 6; a += 11, k++) {
        const crop = STRIP_CROPS[(FIELDS.findIndex((f) => f[0] === x0 && f[1] === z0) * 3 + a / 11) % STRIP_CROPS.length];
        if (crop !== 1 && crop !== 3 && crop !== 2) continue;
        const name = crop === 3 ? 'greens' : 'wheat';
        const step = 1.9;
        for (let u = 1; u < 9.4; u += step)
          for (let v = 1.5; v < (alongX ? x1 - x0 : z1 - z0) - 1.5; v += step) {
            const x = alongX ? x0 + v : x0 + a + u, z = alongX ? z0 + a + u : z0 + v;
            if (g.free(x, z, OCC.BUILD | OCC.ROAD | OCC.WATER | OCC.KEEP)) F.add(name, x + r.range(-0.4, 0.4), z + r.range(-0.4, 0.4), crop === 2 ? 0.5 : r.range(0.85, 1.1));
          }
      }
    }
    const st = rocks(S, 'stone', 0x908a7c);
    st.scatter(700, (x, z) => (g.height(x, z) > 22 ? 0.6 : 0.05), { min: 0.3, max: 2.0, sink: 0.2, mask });
    pebbles(S, 'pebble', 0x948c80).scatter(1500, (x, z) => { const e = riverDist(x, z).edge; return e > -1 && e < 8 ? 1 : 0.03; }, { mask: OCC.KEEP | OCC.BUILD, tries: 14 });

    groundCover(
      S,
      [
        { cell: LEAF.GRASS, width: 0.5, height: 0.36, color: 0xa4bc54, sway: 1.0 },
        { cell: LEAF.GRASS, width: 0.45, height: 0.48, color: 0xc4c064, sway: 1.0 },
        { cell: LEAF.FLOWER, width: 0.42, height: 0.32, color: 0xe8e8c8, sway: 0.8 },
        { cell: LEAF.SMALL, width: 0.45, height: 0.22, color: 0x84a048, sway: 0.4 },
      ],
      (x, z) => {
        if (!g.free(x, z, OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.PLAZA | OCC.FIELD)) return null;
        if (riverDist(x, z).edge < 1.5) return null;
        const n = fbm2(x / 23, z / 23 + 4, 3);
        const town = inTown(x, z) ? 0.18 : 1;
        return [clamp(0.55 + n * 1.2, 0.04, 0.9) * town, n > 0.22 ? 2 : fbm2(x / 60, z / 60, 2) > 0.08 ? 1 : n < -0.12 ? 3 : 0, 0.5 + n, 0.5 + fbm2(x / 51, z / 51, 2)];
      },
    );
  },
};

// ── people and props shared across the town ───────────────────────────────
function kit(S) {
  const skin = [0xd6a682, 0xc89470, 0xe4b894, 0xb88460];
  const pal = palette({ a: [0x8a3324, 0x35507a, 0x5a6c34, 0x8a6a44, 0xa8842c, 0x6a3458, 0x74604a, 0xb8a888], b: [0x4a3a2c, 0x5c4a38, 0x2c3450, 0x7a2a20], skin, hair: [0x2a1a0e, 0x5a3c1c, 0x8a6a34, 0x161010] });
  const monkPal = palette({ a: [0x3c2c20, 0x241c18], b: [0x34261c], skin, hair: [0x2a1a0e] });
  const guardPal = palette({ a: [0x8a2418, 0x8a2418], b: [0xc89c34], skin, hair: [0x2a1a0e] });
  const mk = (name, look, anim, p = pal) => new Creature(S, name, human(look), ANIM[anim], { lods: 'person', pal: p });
  const people = {
    man: mk('mMan', { torso: 'tunic', hat: 'hood' }, 'walk'),
    man2: mk('mMan2', { torso: 'tunic', hat: 'cap' }, 'walk'),
    woman: mk('mWoman', { torso: 'dress', hat: 'headcloth' }, 'walk'),
    burgher: mk('mBurgher', { torso: 'robe', hat: 'cap' }, 'walk'),
    porter: mk('mPorter', { torso: 'tunic', hat: 'wide', hold: 'sack' }, 'walk'),
    basket: mk('mBasket', { torso: 'dress', hat: 'headcloth', hold: 'basket' }, 'carry'),
    talk: mk('mTalk', { torso: 'tunic', hat: 'hood' }, 'talk'),
    talkW: mk('mTalkW', { torso: 'dress', hat: 'headcloth' }, 'talk'),
    stand: mk('mStand', { torso: 'tunic', hat: 'wide' }, 'stand'),
    sit: mk('mSit', { torso: 'tunic', hat: 'cap' }, 'sit'),
    work: mk('mWork', { torso: 'tunic', hat: 'cap', hold: 'tool' }, 'work'),
    hammer: mk('mSmith', { torso: 'bare', hat: 'cap', hold: 'tool' }, 'hammer'),
    kneel: mk('mKneel', { torso: 'dress', hat: 'headcloth' }, 'kneel'),
    child: mk('mChild', { torso: 'tunic', hat: 'hair' }, 'run'),
    monk: mk('mMonk', { torso: 'robe', hat: 'hood' }, 'walk', monkPal),
    monkStand: mk('mMonkS', { torso: 'robe', hat: 'hood' }, 'stand', monkPal),
    guard: mk('mGuard', { torso: 'armor', hat: 'helmet', hold: 'pike', cape: true }, 'stand', guardPal),
    patrol: mk('mPatrol', { torso: 'armor', hat: 'helmet', hold: 'spear' }, 'spearwalk', guardPal),
    rider: mk('mRider', { torso: 'armor', hat: 'helmet', cape: true }, 'ride', guardPal),
    rower: mk('mRower', { torso: 'tunic', hat: 'hood' }, 'row'),
  };
  const barrel = propSet(S, 'barrelM', (mb, l) => {
    const seg = l ? 7 : 12;
    mb.set(M.TIMBER, 0x6e4a2a);
    mb.lathe(0, 0, [[0.3, 0], [0.4, 0.26], [0.42, 0.46], [0.4, 0.66], [0.3, 0.92], [0.01, 0.92]], seg);
    if (!l) {
      mb.set(M.IRON, 0x34302c);
      for (const [y, rr] of [[0.12, 0.35], [0.8, 0.35]]) mb.lathe(0, 0, [[rr, y - 0.03], [rr + 0.012, y], [rr, y + 0.03]], seg);
    }
  }, { variants: 1, bands: [[0, 0, 55, 70], [55, 70, 160, 200]], cell: 96 });
  const sack = propSet(S, 'sackM', (mb, l, v) => {
    mb.set(M.FABRIC, [0xb8a078, 0x9a8460][v]);
    mb.ellipsoid(0, 0.25, 0, 0.3, 0.3, 0.26, l ? 6 : 10, l ? 4 : 7);
    mb.cyl(0, 0.5, 0, 0.09, 0.12, 0.12, 6, true, true);
  }, { variants: 2, bands: [[0, 0, 50, 62], [50, 62, 140, 180]], cell: 96 });
  const crate = propSet(S, 'crateM', (mb, l, v) => {
    mb.set(M.TIMBER, 0x8a6a42);
    mb.box(0, 0, 0, 0.8, 0.45, 0.6);
    mb.set(M.SOIL, [0xb84020, 0x6a8a28, 0xc8a030][v]);
    for (let i = 0; i < (l ? 4 : 12); i++) mb.ellipsoid(-0.27 + (i % 4) * 0.18, 0.47, -0.18 + Math.floor(i / 4) * 0.18, 0.1, 0.09, 0.1, 6, 4);
  }, { variants: 3, bands: [[0, 0, 45, 58], [45, 58, 130, 170]], cell: 96 });
  const logpile = propSet(S, 'logpileM', (mb, l) => {
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 6 - row; i++) {
        mb.set(M.BARK, 0x6a4c30);
        const x = -0.8 + i * 0.3 + row * 0.15, y = 0.13 + row * 0.24;
        mb.tube([[x, y, -0.55], [x, y, 0.55]], 0.14, l ? 5 : 8, true);
      }
  }, { variants: 1, bands: [[0, 0, 50, 62], [50, 62, 150, 190]], cell: 96 });
  const haystack = propSet(S, 'hayM', (mb, l) => {
    mb.set(M.THATCH, 0xc8a450);
    mb.lathe(0, 0, [[1.5, 0], [1.75, 0.8], [1.5, 1.8], [0.8, 2.7], [0.05, 3.2]], l ? 9 : 18);
    mb.set(M.TIMBER, 0x5a4028);
    mb.cyl(0, 3.0, 0, 0.06, 0.04, 0.8, 5, true, true);
  }, { variants: 1, bands: [[0, 0, 120, 150], [120, 150, 600, 700]], cell: 128 });
  return { people, barrel, sack, crate, logpile, haystack };
}

// a banner on a pole, streaming along +x
function banner(mb, x, y, z, h, color, color2, size = 1) {
  mb.set(M.TIMBER, 0x4a3420);
  mb.cyl(x, y, z, 0.09 * size, 0.06 * size, h, 6, true, true);
  mb.set(M.GOLD, 0xd0a840);
  mb.ellipsoid(x, y + h + 0.1, z, 0.14 * size, 0.16 * size, 0.14 * size, 6, 4);
  const n = 7;
  const L = 3.2 * size, H = 1.5 * size;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * L, b = ((i + 1) / n) * L;
    const ta = 1 - (i / n) * 0.35, tb = 1 - ((i + 1) / n) * 0.35;
    mb.set(M.FABRIC, i % 3 === 1 ? color2 : color, 0, 0, 0.1);
    mb.sheet([x + a, y + h - H * ta, z], [x + b, y + h - H * tb, z], [x + b, y + h - 0.05, z], [x + a, y + h - 0.05, z], [[a, 0], [b, 0], [b, 1], [a, 1]]);
  }
}

// round defensive tower with battlements and optionally a conical roof
function roundTower(mb, x, y, z, r, h, { roof = false, color = 0xc8b898, slits = true, flag = null } = {}) {
  mb.set(M.ASHLAR, color);
  mb.cyl(x, y - 3, z, r * 1.12, r, 5, 22, false, true);
  mb.cyl(x, y + 2, z, r, r * 0.97, h - 3.4, 22, false, true);
  mb.cyl(x, y + h - 1.4, z, r * 0.97, r * 1.16, 0.5, 22, false, true);
  mb.cyl(x, y + h - 0.9, z, r * 1.16, r * 1.16, 0.9, 22, true, true);
  const n = Math.max(8, Math.round(r * 2.2));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    mb.push(x + Math.cos(a) * r * 1.08, 0, z + Math.sin(a) * r * 1.08, -a + PI / 2);
    mb.box(0, y + h, 0, (TAU * r) / n * 0.55, 0.95, 0.45);
    mb.pop();
  }
  mb.detail(2);
  mb.set(M.ASHLAR, 0xb4a484);
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * TAU;
    mb.push(x + Math.cos(a) * r * 1.08, 0, z + Math.sin(a) * r * 1.08, -a + PI / 2);
    mb.box(0, y + h - 1.75, 0, 0.28, 0.5, 0.5);
    mb.pop();
  }
  if (slits) {
    mb.set(M.PLAIN, 0x14100c);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.3;
      const yy = y + 3 + ((k * 2.7) % Math.max(1, h - 7));
      mb.push(x + Math.cos(a) * r * 0.995, 0, z + Math.sin(a) * r * 0.995, -a + PI / 2);
      mb.box(0, yy, 0, 0.24, 1.5, 0.12);
      mb.box(0, yy + 0.55, 0, 0.8, 0.22, 0.12);
      mb.pop();
    }
  }
  mb.detail(0);
  if (roof) {
    mb.set(M.SLATE, 0x4a5262);
    mb.cone(x, y + h + 0.9, z, r * 1.05, r * 1.9, 22);
    mb.set(M.GOLD, 0xc8a040);
    mb.cyl(x, y + h + 0.9 + r * 1.9 - 0.2, z, 0.09, 0.04, 1.4, 5, true, true);
  }
  if (flag) banner(mb, x, y + h + (roof ? 0.9 + r * 1.9 : 0.9), z, roof ? 3.5 : 5, flag[0], flag[1], 0.9);
}

// straight curtain wall between two points
function curtain(mb, x0, z0, x1, z1, y, h, t, color, g = null) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.5) return;
  const yaw = Math.atan2(-(z1 - z0), x1 - x0);
  const n = Math.max(1, Math.ceil(len / 9));
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n;
    const cx = lerp(x0, x1, (a + b) / 2), cz = lerp(z0, z1, (a + b) / 2);
    const base = g ? Math.min(g.height(lerp(x0, x1, a), lerp(z0, z1, a)), g.height(lerp(x0, x1, b), lerp(z0, z1, b))) : y;
    mb.push(cx, 0, cz, yaw);
    mb.set(M.ASHLAR, color);
    mb.box(0, base - 2, 0, len / n + 0.05, h + 2, t);
    mb.set(M.RUBBLE, 0xa89878);
    mb.box(0, base - 2, 0, len / n + 0.1, 3.2, t + 0.5);
    mb.set(M.ASHLAR, 0xd4c4a0);
    mb.box(0, base + h, 0, len / n + 0.05, 0.3, t + 0.5);
    crenels(mb, -len / n / 2, t / 2, len / n / 2, t / 2, base + h + 0.3, { w: 1.1, gap: 0.8, h: 1.0, t: 0.45 });
    mb.box(0, base + h + 0.3, -t / 2, len / n + 0.05, 0.7, 0.3);
    mb.pop();
  }
}

// ── the castle on the hill ────────────────────────────────────────────────
function castle(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const P_ = K.people;
  const y = S.castleY - 0.2;
  const cx = 0, cz = -420;
  const stone = 0xcbbb99;
  const pts = [];
  const N = 8;
  for (let i = 0; i < N; i++) {
    const a = PI / 2 - (i / N) * TAU + PI / N;
    pts.push([cx + Math.cos(a) * (i === 2 || i === 5 ? 66 : 72), cz + Math.sin(a) * (i % 2 ? 62 : 68)]);
  }
  // find the segment facing the town for the gate
  let gate = 0, best = -1e9;
  for (let i = 0; i < N; i++) {
    const zm = (pts[i][1] + pts[(i + 1) % N][1]) / 2;
    if (zm > best) { best = zm; gate = i; }
  }
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 1) % N];
    if (i === gate) {
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      const dx = (b[0] - a[0]), dz = (b[1] - a[1]);
      const l = Math.hypot(dx, dz);
      const ux = dx / l, uz = dz / l;
      curtain(mb, a[0], a[1], mx - ux * 8, mz - uz * 8, y, 11, 3.2, stone);
      curtain(mb, mx + ux * 8, mz + uz * 8, b[0], b[1], y, 11, 3.2, stone);
      gatehouse(mb, mx, y, mz, Math.atan2(-dz, dx), 11, stone);
      P_.guard.place(mx - ux * 3.6, mz - uz * 3.6 + 4.2, -PI / 2, 1.05, y + 0.2);
      P_.guard.place(mx + ux * 3.6, mz + uz * 3.6 + 4.2, -PI / 2, 1.05, y + 0.2);
    } else curtain(mb, a[0], a[1], b[0], b[1], y, 11, 3.2, stone);
    roundTower(mb, a[0], y, a[1], 6.4, i % 2 ? 19 : 17, { roof: i % 2 === 0, flag: i % 2 ? [0xa82418, 0xd8a830] : null });
    // sentries on the wall walk
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if (i !== gate) P_.guard.place(lerp(a[0], b[0], 0.35), lerp(a[1], b[1], 0.35), Math.atan2(-(mz - cz), mx - cx), 1, y + 11.3);
  }
  const wallLoop = S.paths.addLane([...pts.map((p) => [lerp(p[0], cx, 0.012), y + 11.35, lerp(p[1], cz, 0.012)]), [lerp(pts[0][0], cx, 0.012), y + 11.35, lerp(pts[0][1], cz, 0.012)]], 0.3);
  P_.patrol.walk(wallLoop, 7, { speed: 0.9, spread: 0.1 });

  // the keep
  const kx = -16, kz = cz - 20, kw = 22, kh = 30;
  mb.set(M.ASHLAR, stone);
  mb.box(kx, y - 1, kz, kw + 3, 5, kw + 3);
  mb.set(M.ASHLAR, 0xd0c09c);
  mb.box(kx, y + 4, kz, kw, kh - 4, kw);
  mb.set(M.ASHLAR, 0xc0b090);
  mb.push(kx, y, kz);
  for (let side = 0; side < 4; side++) onFace(mb, side, kw, kw, (fw) => {
    mb.set(M.ASHLAR, 0xd8c8a4);
    for (const u of [-fw / 2 + 0.9, -fw / 6, fw / 6, fw / 2 - 0.9]) mb.box(u, 4, 0.3, 1.5, kh - 4, 0.6);
    mb.box(0, 13, 0.18, fw, 0.5, 0.36);
    mb.box(0, 22, 0.18, fw, 0.5, 0.36);
    for (const u of [-fw / 3, 0, fw / 3]) {
      opening(mb, u, 7, 0.3, 1.9, { frame: M.ASHLAR, frameColor: 0xe0d0ac, t: 0.22, depth: 0.2, sill: false });
      opening(mb, u, 15.5, 1.1, 2.4, { arched: true, frame: M.ASHLAR, frameColor: 0xe0d0ac, t: 0.25, depth: 0.25, mullion: true, glow: r() < 0.3 ? 1.1 : 0 });
      opening(mb, u, 24, 1.0, 2.0, { arched: true, frame: M.ASHLAR, frameColor: 0xe0d0ac, t: 0.2, depth: 0.2, glow: r() < 0.3 ? 1.0 : 0 });
    }
  });
  mb.pop();
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) roundTower(mb, kx + sx * (kw / 2), y, kz + sz * (kw / 2), 3.3, kh + 5, { roof: true, flag: sx * sz > 0 ? [0xa82418, 0xd8a830] : [0x2c4a8a, 0xd8d0b8] });
  crenels(mb, kx - kw / 2, kz + kw / 2, kx + kw / 2, kz + kw / 2, y + kh, { w: 1.4, gap: 1.0, h: 1.2 });
  crenels(mb, kx - kw / 2, kz - kw / 2, kx + kw / 2, kz - kw / 2, y + kh, { w: 1.4, gap: 1.0, h: 1.2 });
  crenels(mb, kx - kw / 2, kz - kw / 2, kx - kw / 2, kz + kw / 2, y + kh, { w: 1.4, gap: 1.0, h: 1.2 });
  crenels(mb, kx + kw / 2, kz - kw / 2, kx + kw / 2, kz + kw / 2, y + kh, { w: 1.4, gap: 1.0, h: 1.2 });
  mb.set(M.SLATE, 0x4a5262);
  mb.hip(kx, y + kh, kz, kw - 4, kw - 4, 6, 0.2);
  banner(mb, kx, y + kh + 5.6, kz, 7, 0xa82418, 0xd8a830, 1.8);
  stairs(mb, kx, y, kz + kw / 2 + 9, 4, 4, 7, { step: 0.28 });

  // great hall with tall lit windows
  const hx = 30, hz = cz - 8;
  mb.set(M.ASHLAR, 0xd4c4a4);
  mb.box(hx, y - 0.5, hz, 14, 10, 34);
  mb.set(M.SLATE, 0x56606e);
  mb.push(hx, 0, hz, PI / 2);
  mb.gable(0, y + 9.5, 0, 34, 14, 8.5, 0.5, [M.ASHLAR, 0xd4c4a4]);
  mb.pop();
  mb.push(hx, y, hz);
  onFace(mb, 3, 14, 34, (fw) => {
    for (let u = -fw / 2 + 3.5; u < fw / 2 - 2; u += 5.2) {
      opening(mb, u, 2.6, 1.8, 4.2, { arched: true, frame: M.ASHLAR, frameColor: 0xe4d4b0, t: 0.28, depth: 0.28, mullion: true, glow: 1.1 });
      mb.set(M.ASHLAR, 0xc8b894);
      mb.box(u + 2.6, 0, 0.5, 0.9, 7, 1.0);
    }
    opening(mb, 0, 0, 2.2, 3.0, { arched: true, frame: M.ASHLAR, frameColor: 0xe4d4b0, t: 0.35, depth: 0.35, glassColor: 0x24160a, sill: false });
  });
  mb.pop();
  // chapel
  mb.set(M.ASHLAR, 0xd8c8a8);
  mb.box(6, y - 0.5, cz - 52, 18, 8, 9);
  mb.set(M.SLATE, 0x4c5464);
  mb.gable(6, y + 7.5, cz - 52, 18, 9, 5.5, 0.4, [M.ASHLAR, 0xd8c8a8]);
  mb.push(6, y, cz - 52);
  onFace(mb, 0, 18, 9, () => { for (const u of [-5.5, 0, 5.5]) lancet(mb, u, 1.8, 1.3, 4.2, 60); });
  mb.pop();
  // timber lean-tos against the inside of the wall: stables, forge, stores
  for (let k = 0; k < 6; k++) {
    const a = PI * (0.82 + k * 0.1);
    const x = cx + Math.cos(a) * 56, z = cz + Math.sin(a) * 52;
    const yaw = Math.atan2(cx - x, cz - z);
    mb.push(x, y, z, yaw);
    mb.set(M.PLASTER, 0xd8c8a0);
    mb.box(0, 0, -2, 9, 3.2, 3);
    mb.set(M.TIMBER, 0x5a3c22);
    for (const u of [-4.4, -1.5, 1.5, 4.4]) mb.box(u, 0, 1.4, 0.22, 3.0, 0.22);
    mb.set(M.THATCH, 0xa8884c);
    mb.quad([-5, 3.0, 2.2], [5, 3.0, 2.2], [5, 4.9, -3.6], [-5, 4.9, -3.6]);
    mb.pop();
    P_.work.place(x + Math.sin(yaw) * 2.5, z + Math.cos(yaw) * 2.5, r() * TAU, 1, y);
    K.barrel.add(x + Math.cos(yaw) * 3, z - Math.sin(yaw) * 3, 1, null, y);
    K.sack.add(x - Math.cos(yaw) * 2.4, z + Math.sin(yaw) * 2.4, 1.2, null, y);
  }
  const horse = new Creature(S, 'cHorse', quadruped(BEASTS.horse), quadGraze(-0.9), { lods: 'beast', scale: 0.65, belly: 0.9 });
  for (let i = 0; i < 5; i++) horse.place(-42 + i * 3.6, cz + 20 + (i % 2) * 2, 1.4 + r.range(-0.4, 0.4), 1, y);
  fire(S, 12, cz + 24, { y: y + 0.2, size: 0.7, light: 6 });
  for (let i = 0; i < 6; i++) P_.sit.place(12 + Math.cos(i) * 2.2, cz + 24 + Math.sin(i) * 2.2, Math.atan2(Math.sin(i), -Math.cos(i)), 1, y);
  // sword practice
  for (const [px, pz] of [[-8, cz + 36], [4, cz + 42], [-18, cz + 44]]) {
    P_.hammer.place(px, pz, 0, 1.02, y);
    P_.hammer.place(px + 1.5, pz, PI, 1.02, y);
  }
  const yard = loop(S, cx, cz + 18, 28, 22, { n: 12, y: () => y });
  P_.man.walk(yard, 9, { speed: 1.0, spread: 2 });
  P_.woman.walk(yard, 6, { speed: 0.9, spread: 2 });
  P_.porter.walk(yard, 4, { speed: 0.85, spread: 2 });
  S.point(0, y + 6, cz + 30, 30, 0xffa044, 0.7, 0.2);

  // the way down: travellers and pack horses
  const wayPts = [];
  const v = new THREE.Vector3();
  for (let s = 0; s <= S.way.line.length; s += 5) {
    S.way.line.at(Math.min(s, S.way.line.length - 0.01), v);
    wayPts.push([v.x, S.ground.height(v.x, v.z) + 0.05, v.z]);
  }
  const way = S.paths.addLane(wayPts, 1.6);
  P_.man.walk(way, 12, { speed: 0.95, spread: 1 });
  P_.porter.walk(way, 8, { speed: 0.8, spread: 1 });
  P_.patrol.walk(way, 6, { speed: 1.0, spread: 0.5 });
}

function gatehouse(mb, x, y, z, yaw, h, stone) {
  mb.push(x, 0, z, yaw);
  roundTower(mb, -7.4, y, 1.6, 4.4, h + 5, { roof: true, flag: [0xa82418, 0xd8a830] });
  roundTower(mb, 7.4, y, 1.6, 4.4, h + 5, { roof: true });
  mb.set(M.ASHLAR, stone);
  mb.box(-3.2, y - 2, 0, 2.2, 7.5, 6);
  mb.box(3.2, y - 2, 0, 2.2, 7.5, 6);
  // arched passage
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI, b = ((i + 1) / n) * PI;
    const A = [-Math.cos(a) * 2.1, y + 4 + Math.sin(a) * 2.1], B = [-Math.cos(b) * 2.1, y + 4 + Math.sin(b) * 2.1];
    for (const [f, s] of [[3, 1], [-3, -1]]) {
      if (s > 0) mb.quad([A[0], A[1], f], [B[0], B[1], f], [B[0], y + h, f], [A[0], y + h, f]);
      else mb.quad([B[0], B[1], f], [A[0], A[1], f], [A[0], y + h, f], [B[0], y + h, f]);
    }
    mb.quad([B[0], B[1], 3], [A[0], A[1], 3], [A[0], A[1], -3], [B[0], B[1], -3]);
  }
  mb.box(-3.2, y + 5.5, 0, 2.2, h - 5.5, 6);
  mb.box(3.2, y + 5.5, 0, 2.2, h - 5.5, 6);
  mb.box(0, y + h - 0.2, 0, 8.6, 0.5, 6.4);
  crenels(mb, -4.3, 3, 4.3, 3, y + h + 0.3, { w: 1.1, gap: 0.8, h: 1 });
  crenels(mb, -4.3, -3, 4.3, -3, y + h + 0.3, { w: 1.1, gap: 0.8, h: 1 });
  // raised portcullis and open doors
  mb.set(M.IRON, 0x2c2824);
  for (let u = -1.8; u <= 1.81; u += 0.45) mb.box(u, y + 4.1, 2.4, 0.1, 2.4, 0.1);
  for (let v = 4.2; v < 6.4; v += 0.5) mb.box(0, y + v, 2.4, 3.8, 0.08, 0.1);
  mb.set(M.TIMBER, 0x4a2e18);
  for (const s of [-1, 1]) mb.box(s * 2.0, y, -1.6, 0.16, 4.2, 2.2);
  // arms over the gate
  mb.set(M.PAINT, 0xa82418);
  mb.box(0, y + 7.6, 3.05, 1.5, 1.8, 0.12);
  mb.set(M.GOLD, 0xd0a840);
  mb.box(0, y + 8.0, 3.14, 0.3, 1.1, 0.06);
  mb.box(0, y + 8.4, 3.14, 1.1, 0.3, 0.06);
  mb.pop();
}

// ── town walls ────────────────────────────────────────────────────────────
function townWalls(S, K) {
  const mb = S.mb;
  const g = S.ground;
  const P_ = K.people;
  const n = TOWNW.length;
  const near = (p) => GATES.find((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 20);
  for (let i = 0; i < n; i++) {
    const a = TOWNW[i], b = TOWNW[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    // cut the gate openings out of this run
    const cuts = [];
    for (const [gx, gz] of GATES) {
      const t = (gx - a[0]) * ux + (gz - a[1]) * uz;
      const off = Math.abs((gx - a[0]) * -uz + (gz - a[1]) * ux);
      if (off < 6 && t > -7 && t < len + 7) cuts.push([t - 7, t + 7, gx, gz]);
    }
    cuts.sort((p, q) => p[0] - q[0]);
    let s = 0;
    for (const [c0, c1, gx, gz] of cuts) {
      if (c0 > s) curtain(mb, a[0] + ux * s, a[1] + uz * s, a[0] + ux * c0, a[1] + uz * c0, 3, 7.2, 2.2, 0xbfae8c, g);
      s = Math.max(s, c1);
      if ((gx - a[0]) * ux + (gz - a[1]) * uz > -0.5) {
        const yaw = Math.atan2(-uz, ux);
        gatehouse(mb, gx, g.height(gx, gz) - 0.1, gz, yaw + (gz < 100 ? PI : 0), 8.5, 0xc4b494);
        P_.guard.place(gx - ux * 2.6, gz - uz * 2.6, yaw + PI / 2, 1.05);
        P_.guard.place(gx + ux * 2.6, gz + uz * 2.6, yaw + PI / 2, 1.05);
        S.point(gx, g.height(gx, gz) + 3.5, gz, 14, 0xffa040, 0.8, 0.7);
      }
    }
    if (s < len) curtain(mb, a[0] + ux * s, a[1] + uz * s, b[0], b[1], 3, 7.2, 2.2, 0xbfae8c, g);
    if (!near(a)) roundTower(mb, a[0], g.height(a[0], a[1]), a[1], 4.4, 12, { roof: i % 3 !== 1, color: 0xc2b292, flag: i % 4 === 0 ? [0xa82418, 0xd8a830] : null });
    g.markLine([a, b], 3, OCC.BUILD);
  }
}

// ── cathedral ─────────────────────────────────────────────────────────────
// pointed window with tracery, in face coordinates
function lancet(mb, u, v, w, h, glow = 70, z = 0.04) {
  const d0 = mb.layer;
  const hr = h - w * 0.85;
  mb.set(M.STAINED, 0xffffff, glow);
  mb.quad([u - w / 2, v, z], [u + w / 2, v, z], [u + w / 2, v + hr, z], [u - w / 2, v + hr, z], [[0, 0], [w, 0], [w, hr], [0, hr]]);
  const n = 6;
  const arc = (s) => {
    // two-centred arch from springing to apex
    const out = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * (PI / 3);
      out.push([u + s * (-w / 2 + Math.cos(a) * w), v + hr + Math.sin(a) * w * 0.98]);
    }
    return out;
  };
  const R = arc(1), L = arc(-1);
  for (let i = 0; i < n; i++) {
    mb.set(M.STAINED, 0xffffff, glow);
    mb.quad([L[i][0], L[i][1], z], [R[i][0], R[i][1], z], [R[i + 1][0], R[i + 1][1], z], [L[i + 1][0], L[i + 1][1], z], [[L[i][0] - u + w / 2, L[i][1] - v], [R[i][0] - u + w / 2, R[i][1] - v], [R[i + 1][0] - u + w / 2, R[i + 1][1] - v], [L[i + 1][0] - u + w / 2, L[i + 1][1] - v]]);
  }
  mb.detail(1);
  mb.set(M.ASHLAR, 0xe4d8bc);
  for (let i = 0; i < n; i++) {
    mb.beam([L[i][0], L[i][1], z + 0.08], [L[i + 1][0], L[i + 1][1], z + 0.08], 0.22, 0.22);
    mb.beam([R[i][0], R[i][1], z + 0.08], [R[i + 1][0], R[i + 1][1], z + 0.08], 0.22, 0.22);
  }
  mb.box(u - w / 2 - 0.1, v, z + 0.08, 0.22, hr, 0.22);
  mb.box(u + w / 2 + 0.1, v, z + 0.08, 0.22, hr, 0.22);
  mb.box(u, v - 0.24, z + 0.12, w + 0.6, 0.24, 0.34);
  if (w > 1.0) {
    mb.detail(2);
    mb.box(u, v, z + 0.05, 0.12, hr + w * 0.4, 0.1);
    mb.box(u, v + hr * 0.55, z + 0.05, w, 0.09, 0.1);
  }
  mb.detail(d0);
}

function rose(mb, u, v, R, glow = 80) {
  const d0 = mb.layer;
  const n = 24;
  mb.set(M.STAINED, 0xffffff, glow);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU;
    mb.tri([u, v, 0.05], [u + Math.cos(a) * R, v + Math.sin(a) * R, 0.05], [u + Math.cos(b) * R, v + Math.sin(b) * R, 0.05], [R, R], [R + Math.cos(a) * R, R + Math.sin(a) * R], [R + Math.cos(b) * R, R + Math.sin(b) * R]);
  }
  mb.set(M.ASHLAR, 0xe8dcc0);
  const ring = (rad, t, k) => {
    for (let i = 0; i < k; i++) {
      const a = (i / k) * TAU, b = ((i + 1) / k) * TAU;
      mb.beam([u + Math.cos(a) * rad, v + Math.sin(a) * rad, 0.15], [u + Math.cos(b) * rad, v + Math.sin(b) * rad, 0.15], t, t);
    }
  };
  ring(R + 0.15, 0.45, 28);
  ring(R * 0.35, 0.18, 16);
  mb.detail(1);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    mb.beam([u + Math.cos(a) * R * 0.35, v + Math.sin(a) * R * 0.35, 0.1], [u + Math.cos(a) * R, v + Math.sin(a) * R, 0.1], 0.14, 0.14);
    mb.detail(2);
    const cx = u + Math.cos(a + PI / 12) * R * 0.74, cy = v + Math.sin(a + PI / 12) * R * 0.74;
    for (let k = 0; k < 8; k++) {
      const p = (k / 8) * TAU, q = ((k + 1) / 8) * TAU;
      mb.beam([cx + Math.cos(p) * R * 0.17, cy + Math.sin(p) * R * 0.17, 0.1], [cx + Math.cos(q) * R * 0.17, cy + Math.sin(q) * R * 0.17, 0.1], 0.08, 0.08);
    }
    mb.detail(1);
  }
  mb.detail(d0);
}

function pinnacle(mb, x, y, z, s = 1) {
  mb.set(M.ASHLAR, 0xd8caa8);
  mb.box(x, y, z, 0.9 * s, 1.8 * s, 0.9 * s);
  mb.box(x, y + 1.8 * s, z, 1.15 * s, 0.22 * s, 1.15 * s);
  mb.cone(x, y + 2.0 * s, z, 0.62 * s, 2.6 * s, 4);
  mb.set(M.GOLD, 0xc8a040);
  mb.ellipsoid(x, y + 4.6 * s, z, 0.12 * s, 0.18 * s, 0.12 * s, 6, 4);
}

function cathedral(S, K, cx, y, cz) {
  const mb = S.mb;
  const r = S.rand;
  const P_ = K.people;
  const stone = 0xd6c6a2, stone2 = 0xc8b894, lead = 0x6a7486;
  mb.push(cx, y, cz);
  // plinth
  mb.set(M.ASHLAR, stone2);
  mb.box(-4, -0.6, 0, 108, 1.2, 31);
  // nave: clerestory walls and aisles
  const naveX = -18, naveL = 64;
  mb.set(M.ASHLAR, stone);
  mb.box(naveX, 0, 0, naveL, 24, 13);
  for (const s of [-1, 1]) {
    mb.set(M.ASHLAR, stone);
    mb.box(naveX, 0, s * 10, naveL, 11, 7);
    mb.set(M.SLATE, lead);
    if (s > 0) mb.quad([naveX - naveL / 2, 11, 14], [naveX + naveL / 2, 11, 14], [naveX + naveL / 2, 15, 6.4], [naveX - naveL / 2, 15, 6.4]);
    else mb.quad([naveX + naveL / 2, 11, -14], [naveX - naveL / 2, 11, -14], [naveX - naveL / 2, 15, -6.4], [naveX + naveL / 2, 15, -6.4]);
  }
  mb.set(M.SLATE, lead);
  mb.gable(naveX, 24, 0, naveL - 0.5, 13, 10, 0.6, [M.ASHLAR, stone]);
  // transepts, choir and apse
  mb.set(M.ASHLAR, stone);
  mb.box(20, 0, 0, 13, 24, 44);
  mb.box(37, 0, 0, 22, 24, 13);
  mb.set(M.SLATE, lead);
  mb.push(20, 0, 0, PI / 2);
  mb.gable(0, 24, 0, 44, 13, 10, 0.6, [M.ASHLAR, stone]);
  mb.pop();
  mb.gable(37, 24, 0, 22, 13, 10, 0.4, [M.ASHLAR, stone]);
  const apse = [];
  for (let i = 0; i <= 6; i++) {
    const a = -PI / 2 + (i / 6) * PI;
    apse.push([48 + Math.cos(a) * 6.5, Math.sin(a) * 6.5]);
  }
  for (let i = 0; i < 6; i++) {
    const a = apse[i], b = apse[i + 1];
    mb.set(M.ASHLAR, stone);
    mb.quad([b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], 24, a[1]], [b[0], 24, b[1]]);
    mb.set(M.SLATE, lead);
    mb.tri([b[0], 24, b[1]], [a[0], 24, a[1]], [48, 34, 0]);
    const yaw = Math.atan2(a[1] - b[1], b[0] - a[0]);
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    mb.push(mx, 0, mz, Math.atan2(mx - 48, mz));
    lancet(mb, 0, 5, 1.7, 13, 90);
    mb.pop();
  }
  // buttresses, flying buttresses, windows bay by bay
  const bays = 7;
  const bayL = naveL / bays;
  for (const s of [-1, 1]) {
    const face = s > 0 ? 0 : PI;
    for (let i = 0; i <= bays; i++) {
      const bx = naveX - naveL / 2 + i * bayL;
      mb.set(M.ASHLAR, stone2);
      mb.box(bx, 0, s * 15.0, 1.4, 9, 3.2);
      mb.box(bx, 9, s * 14.6, 1.3, 7.2, 2.4);
      pinnacle(mb, bx, 16.2, s * 14.9, 1.0);
      // the flyer: a quarter arch from the pier to the clerestory
      const pts = [];
      for (let k = 0; k <= 8; k++) {
        const a = (k / 8) * (PI / 2);
        pts.push([bx, 14.5 + Math.sin(a) * 6.8, s * (14.0 - (1 - Math.cos(a)) * 7.4)]);
      }
      mb.set(M.ASHLAR, stone);
      for (let k = 0; k < 8; k++) mb.beam(pts[k], pts[k + 1], 0.75, 0.75);
      mb.beam([bx, 17.2, s * 13.8], [bx, 22.4, s * 6.6], 0.6, 0.6);
      mb.detail(1);
      for (let k = 2; k < 8; k += 2) mb.beam(pts[k], [bx, lerp(17.2, 22.4, (14.0 - Math.abs(pts[k][2])) / 7.4), pts[k][2]], 0.28, 0.28);
      mb.detail(0);
      mb.box(bx, 0, s * 6.75, 0.9, 24, 0.6);
      pinnacle(mb, bx, 24, s * 6.6, 0.65);
    }
    for (let i = 0; i < bays; i++) {
      const bx = naveX - naveL / 2 + (i + 0.5) * bayL;
      mb.push(bx, 0, s * 13.5, face);
      lancet(mb, 0, 2.6, 2.6, 7.2, 62);
      mb.pop();
      mb.push(bx, 0, s * 6.5, face);
      lancet(mb, 0, 15.6, 2.8, 7.4, 78);
      mb.pop();
    }
    // choir windows
    for (let i = 0; i < 3; i++) {
      mb.push(30 + i * 6.5, 0, s * 6.5, face);
      lancet(mb, 0, 5, 2.4, 14, 90);
      mb.pop();
      mb.set(M.ASHLAR, stone2);
      mb.box(33.2 + i * 6.5, 0, s * 7.6, 1.2, 20, 2.2);
      pinnacle(mb, 33.2 + i * 6.5, 20, s * 7.8, 0.8);
    }
    // transept gable ends with roses and portals
    mb.push(20, 0, s * 22, face);
    rose(mb, 0, 18, 4.2, 90);
    lancet(mb, -2.6, 5.5, 1.6, 6.5, 70);
    lancet(mb, 2.6, 5.5, 1.6, 6.5, 70);
    portal(mb, 0, 0, 2.6, 4.2);
    mb.set(M.ASHLAR, stone2);
    for (const u of [-6.6, 6.6]) mb.box(u, 0, 0.3, 1.6, 22, 1.8);
    pinnacle(mb, -6.6, 22, 0.3, 1.1);
    pinnacle(mb, 6.6, 22, 0.3, 1.1);
    mb.pop();
  }
  // crossing tower and the great spire
  mb.set(M.ASHLAR, stone);
  mb.box(20, 24, 0, 13.4, 24, 13.4);
  mb.set(M.ASHLAR, stone2);
  mb.box(20, 36, 0, 14.4, 0.7, 14.4);
  mb.box(20, 48, 0, 14.6, 0.9, 14.6);
  for (let side = 0; side < 4; side++) {
    mb.push(20, 0, 0, (side * PI) / 2);
    mb.push(0, 0, 6.7);
    lancet(mb, -2.7, 37.8, 2.0, 8.6, 55);
    lancet(mb, 2.7, 37.8, 2.0, 8.6, 55);
    mb.pop();
    mb.pop();
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    mb.set(M.ASHLAR, stone2);
    mb.box(20 + sx * 6.7, 24, sz * 6.7, 2.0, 25, 2.0);
    pinnacle(mb, 20 + sx * 6.5, 48.8, sz * 6.5, 2.2);
  }
  mb.set(M.SLATE, 0x7c8494);
  mb.cyl(20, 48.8, 0, 6.6, 0.06, 44, 8, false, false);
  mb.set(M.ASHLAR, 0xe0d4b4);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    mb.beam([20 + Math.cos(a) * 6.6, 48.8, Math.sin(a) * 6.6], [20, 92.8, 0], 0.4, 0.18);
    // crockets up the ribs
    mb.detail(2);
    for (let c = 1; c < 18; c++) {
      const t = c / 19;
      mb.box(20 + Math.cos(a) * 6.75 * (1 - t), 48.8 + 44 * t, Math.sin(a) * 6.75 * (1 - t), 0.32, 0.32, 0.32);
    }
    mb.detail(0);
  }
  mb.set(M.GOLD, 0xd8ac40);
  mb.cyl(20, 92.4, 0, 0.14, 0.1, 3.6, 6, true, true);
  mb.box(20, 94.4, 0, 1.6, 0.18, 0.18);
  mb.ellipsoid(20, 93.0, 0, 0.45, 0.45, 0.45, 8, 6);
  // west front: south tower finished, north tower still rising
  const tower = (tz, h, finished) => {
    mb.set(M.ASHLAR, stone);
    mb.box(-52, 0, tz, 11, h, 11);
    mb.set(M.ASHLAR, stone2);
    for (let yy = 12; yy < h; yy += 11) mb.box(-52, yy, tz, 11.8, 0.55, 11.8);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mb.box(-52 + sx * 5.5, 0, tz + sz * 5.5, 1.7, finished ? h : h - 1 - ((sx + sz * 2 + 3) % 3) * 1.6, 1.7);
    mb.push(-52, 0, tz, -PI / 2);
    mb.push(0, 0, 5.5);
    lancet(mb, 0, 13.5, 2.6, 8.5, 55);
    if (h > 34) { lancet(mb, -2.1, 25, 1.8, 8, 45); lancet(mb, 2.1, 25, 1.8, 8, 45); }
    mb.pop();
    mb.pop();
    for (const side of [0, PI]) {
      mb.push(-52, 0, tz, side);
      mb.push(0, 0, 5.5);
      if (Math.sign(tz) === (side === 0 ? 1 : -1)) {
        lancet(mb, 0, 5, 2.4, 9, 55);
        if (h > 34) lancet(mb, 0, 25, 3.0, 9, 45);
      }
      mb.pop();
      mb.pop();
    }
    if (finished) {
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pinnacle(mb, -52 + sx * 5.2, h, tz + sz * 5.2, 1.7);
      mb.set(M.SLATE, lead);
      mb.cyl(-52, h, tz, 5.2, 0.05, 19, 8, false, false);
      mb.set(M.GOLD, 0xd0a840);
      mb.cyl(-52, h + 18.8, tz, 0.1, 0.07, 2.4, 6, true, true);
    }
  };
  tower(10.2, 46, true);
  tower(-10.2, 30, false);
  // scaffolding about the unfinished tower, with masons at work
  mb.set(M.TIMBER, 0x7a5a34);
  for (const dx of [-7.2, -2.4, 2.4, 7.2]) for (const dz of [-7.2, 7.2]) mb.cyl(-52 + dx, 0, -10.2 + dz, 0.14, 0.11, 33.5, 6, true, true);
  for (const dz of [-2.4, 2.4]) mb.cyl(-59.2, 0, -10.2 + dz, 0.14, 0.11, 33.5, 6, true, true);
  for (let yy = 3.2; yy < 33; yy += 3.4) {
    mb.box(-52, yy, -17.2, 14.4, 0.09, 1.1);
    mb.box(-59.2, yy, -10.2, 1.1, 0.09, 14.4);
    mb.box(-52, yy + 1.1, -17.8, 14.4, 0.07, 0.07);
    mb.box(-59.8, yy + 1.1, -10.2, 0.07, 0.07, 14.4);
    mb.detail(1);
    for (const dx of [-4.8, 0, 4.8]) mb.beam([-52 + dx - 2.4, yy - 3.2, -17.75], [-52 + dx + 2.4, yy, -17.75], 0.09);
    mb.detail(0);
  }
  // treadwheel crane on the top
  mb.beam([-52, 30, -10.2], [-52, 38, -10.2], 0.4);
  mb.beam([-52, 37.4, -10.2], [-62.5, 36.2, -13], 0.28);
  mb.beam([-52, 32, -10.2], [-58, 36.7, -11.8], 0.18);
  mb.set(M.FABRIC, 0x8a7448);
  mb.beam([-62.5, 36.2, -13], [-62.5, 19, -13], 0.07);
  mb.set(M.ASHLAR, stone);
  mb.box(-62.5, 17.9, -13, 1.4, 1.0, 1.0);
  mb.set(M.TIMBER, 0x6a4a2c);
  for (const dz of [-0.5, 0.5]) mb.tube(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * TAU; return [-49 + Math.cos(a) * 1.7, 31.8 + Math.sin(a) * 1.7, -10.2 + dz]; }), 0.09, 5, false);
  // the west portal and rose
  mb.set(M.ASHLAR, stone);
  mb.box(-50, 0, 0, 3.4, 26, 9.6);
  mb.set(M.SLATE, lead);
  mb.push(-50, 0, 0, PI / 2);
  mb.gable(0, 26, 0, 9.6, 3.4, 7.5, 0.2, [M.ASHLAR, stone]);
  mb.pop();
  mb.push(-51.75, 0, 0, -PI / 2);
  rose(mb, 0, 18, 3.9, 95);
  portal(mb, 0, 0, 4.4, 6.0);
  mb.set(M.ASHLAR, 0xe4d8bc);
  for (let i = -4; i <= 4; i++) {
    mb.box(i * 0.95, 11.2, 0.3, 0.6, 0.3, 0.5);
    mb.tube([[i * 0.95, 11.5, 0.3], [i * 0.95, 12.6, 0.3]], (u) => 0.24 - u * 0.08, 7, true);
    mb.ellipsoid(i * 0.95, 12.82, 0.3, 0.15, 0.19, 0.15, 7, 5);
  }
  pinnacle(mb, 0, 31, 0.2, 1.2);
  mb.pop();
  mb.pop();

  // masons on the scaffold and in the yard
  for (let k = 0; k < 6; k++) {
    const yy = y + 3.2 + k * 3.4 * 1.6 + 0.1;
    (k % 2 ? P_.work : P_.hammer).place(cx - 52 + r.range(-5, 5), cz - 17.3, -PI / 2, 1, yy);
    P_.work.place(cx - 59.2, cz - 10.2 + r.range(-5, 5), 0, 1, y + 6.6 + (k % 3) * 6.8 + 0.1);
  }
  for (let i = 0; i < 4; i++) P_.hammer.place(cx - 62 + r.range(-4, 4), cz - 28 + r.range(-3, 3), r() * TAU);
  mb.set(M.ASHLAR, stone);
  for (let i = 0; i < 26; i++) mb.box(cx - 64 + r.range(-9, 9), y + r.range(0, 0.1), cz - 30 + r.range(-4, 4), r.range(0.8, 1.6), r.range(0.4, 0.8), r.range(0.5, 1.0));
  mb.set(M.THATCH, 0xa8884c);
  mb.set(M.TIMBER, 0x6a4a2c);
  mb.box(cx - 74, y, cz - 24, 0.2, 2.8, 0.2);
  mb.box(cx - 68, y, cz - 24, 0.2, 2.8, 0.2);
  mb.set(M.THATCH, 0xa8884c);
  mb.gable(cx - 71, y + 2.8, cz - 24, 8, 4, 1.4, 0.4);

  // cloister on the south side: arcades round a garth, monks walking
  const qx = cx - 14, qz = cz + 41;
  const half = [22, 16];
  mb.push(qx, y, qz);
  for (let side = 0; side < 4; side++) {
    const L = side % 2 ? half[1] * 2 : half[0] * 2;
    const off = side % 2 ? half[0] : half[1];
    mb.push(0, 0, 0, (side * PI) / 2);
    mb.set(M.ASHLAR, stone);
    mb.box(0, 0, off, L, 5, 0.6);
    mb.set(M.SLATE, 0x7a5c50);
    mb.quad([-L / 2 + 3.4, 4.6, off - 3.6], [-L / 2, 6.2, off], [L / 2, 6.2, off], [L / 2 - 3.4, 4.6, off - 3.6]);
    mb.set(M.ASHLAR, 0xe0d4b8);
    const n = Math.floor((L - 7) / 2.2);
    for (let i = 0; i <= n; i++) {
      const u = -L / 2 + 3.5 + (i * (L - 7)) / n;
      mb.cyl(u, 0.7, off - 3.4, 0.16, 0.15, 2.4, 8, false, true);
      mb.box(u, 3.1, off - 3.4, 0.45, 0.2, 0.45);
      if (i < n) {
        const u1 = u + (L - 7) / n;
        mb.beam([u, 3.3, off - 3.4], [(u + u1) / 2, 4.25, off - 3.4], 0.24);
        mb.beam([(u + u1) / 2, 4.25, off - 3.4], [u1, 3.3, off - 3.4], 0.24);
      }
    }
    mb.box(0, 4.2, off - 3.4, L - 6.6, 0.45, 0.4);
    mb.box(0, 0, off - 3.4, L - 6.6, 0.7, 0.45);
    mb.pop();
  }
  mb.set(M.ASHLAR, stone2);
  mb.lathe(0, 0, [[1.1, -0.1], [1.15, 0.8], [0.85, 0.85], [0.8, 0.3]], 14);
  mb.set(M.SOIL, 0x4a3520);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mb.box(sx * 8, 0, sz * 5.4, 7, 0.22, 4);
  mb.pop();
  for (let i = 0; i < 90; i++) S.flora.add(i % 3 ? 'greens' : 'flower', qx + (r.chance(0.5) ? 1 : -1) * r.range(5, 11), qz + (r.chance(0.5) ? 1 : -1) * r.range(3.8, 7), 1, null, y + 0.22);
  S.flora.add('yew', qx + 3, qz + 2, 0.55, null, y);
  const walk = loop(S, qx, qz, half[0] - 1.8, half[1] - 1.8, { n: 16, y: () => y + 0.05 });
  P_.monk.walk(walk, 9, { speed: 0.45, spread: 0.3 });
  for (let i = 0; i < 3; i++) P_.work.place(qx + r.range(-10, 10), qz + r.range(-6, 6), r() * TAU, 1, y + 0.1);
  P_.monkStand.place(qx + 2, qz - 3, 1.2, 1, y);
  P_.monkStand.place(qx + 3.2, qz - 3.2, 2.5, 1, y);

  // the parvis before the west door
  for (let i = 0; i < 60; i++) {
    const x = cx - 62 + r.range(-8, 7), z = cz + r.range(-16, 20);
    [P_.talk, P_.talkW, P_.stand][i % 3].place(x, z, r() * TAU, 1);
  }
  const parvis = loop(S, cx - 63, cz + 2, 8, 20, { n: 10 });
  P_.burgher.walk(parvis, 9, { speed: 0.7, spread: 1.5 });
  P_.woman.walk(parvis, 8, { speed: 0.7, spread: 1.5 });
  P_.child.walk(parvis, 4, { speed: 2.0, scale: 0.6, spread: 2 });
  S.point(cx - 56, y + 5, cz, 22, 0xffb060, 0.8, 0.15);
  S.point(cx + 6, y + 4, cz + 18, 20, 0x9a70ff, 0.7, 0.1);
  S.point(cx - 20, y + 4, cz - 17, 20, 0xff6a40, 0.6, 0.1);
}

function portal(mb, u, v, w, h) {
  mb.set(M.PLAIN, 0x1a1008);
  mb.quad([u - w / 2, v, 0.06], [u + w / 2, v, 0.06], [u + w / 2, v + h * 0.7, 0.06], [u - w / 2, v + h * 0.7, 0.06]);
  mb.tri([u - w / 2, v + h * 0.7, 0.06], [u + w / 2, v + h * 0.7, 0.06], [u, v + h * 1.12, 0.06]);
  mb.set(M.TIMBER, 0x4a2c14);
  mb.box(u - w * 0.26, v, 0.12, w * 0.46, h * 0.7, 0.1);
  mb.box(u + w * 0.26, v, 0.12, w * 0.46, h * 0.7, 0.1);
  for (let k = 0; k < 4; k++) {
    const e = 0.12 + k * 0.3, z = 0.2 + k * 0.28;
    mb.set(M.ASHLAR, k % 2 ? 0xe8dcc0 : 0xcab894);
    mb.box(u - w / 2 - e, v, z, 0.28, h * 0.7, 0.3);
    mb.box(u + w / 2 + e, v, z, 0.28, h * 0.7, 0.3);
    mb.beam([u - w / 2 - e, v + h * 0.7, z], [u, v + h * 1.12 + e, z], 0.28, 0.3);
    mb.beam([u + w / 2 + e, v + h * 0.7, z], [u, v + h * 1.12 + e, z], 0.28, 0.3);
  }
}

// ── market square ─────────────────────────────────────────────────────────
function stall(S, K, x, z, yaw, cloth) {
  const mb = S.mb;
  const r = S.rand;
  const y = S.ground.height(x, z);
  mb.push(x, y, z, yaw);
  mb.set(M.TIMBER, 0x6a4a2c);
  mb.box(0, 0.8, 0, 2.6, 0.08, 1.1);
  for (const sx of [-1.25, 1.25]) {
    mb.box(sx, 0, 0.5, 0.1, 2.1, 0.1);
    mb.box(sx, 0, -0.6, 0.1, 2.5, 0.1);
    mb.box(sx, 0, 0.45, 0.1, 0.85, 0.1);
  }
  mb.set(M.FABRIC, cloth, r() < 0.6 ? 1 : 0, 0, 0.05);
  mb.sheet([-1.45, 2.05, 0.95], [1.45, 2.05, 0.95], [1.45, 2.55, -0.7], [-1.45, 2.55, -0.7], [[0, 0], [2.9, 0], [2.9, 1.8], [0, 1.8]]);
  for (let i = 0; i < 5; i++) mb.tri([-1.45 + i * 0.58, 2.05, 0.95], [-1.45 + (i + 0.5) * 0.58, 1.78, 0.97], [-1.45 + (i + 1) * 0.58, 2.05, 0.95]);
  mb.detail(2);
  const kind = r.int(0, 3);
  for (let k = 0; k < 28; k++) {
    const px = -1.1 + (k % 7) * 0.37, pz = -0.35 + Math.floor(k / 7) * 0.23;
    if (kind === 0) { mb.set(M.SOIL, r.pick([0xb83018, 0xd8a020, 0x5a8a20, 0xc86018])); mb.ellipsoid(px, 0.94, pz, 0.09, 0.08, 0.09, 6, 4); }
    else if (kind === 1) { mb.set(M.SOIL, 0xc89448); mb.ellipsoid(px, 0.94, pz, 0.15, 0.07, 0.09, 7, 5); }
    else if (kind === 2) { mb.set(M.POTTERY, r.pick([0xb06a40, 0x8a5434])); mb.lathe(px, pz, [[0.04, 0.88], [0.1, 0.98], [0.05, 1.1], [0.07, 1.13]], 8); }
    else { mb.set(M.FABRIC, r.pick([0xa83020, 0x2c4a80, 0x6a8a30, 0xc8a038, 0x6a2a60])); mb.box(px, 0.88, pz, 0.28, 0.09, 0.2); }
  }
  mb.detail(0);
  mb.pop();
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  const [vx, vz] = at(r.range(-0.7, 0.7), -1.1);
  (r() < 0.5 ? K.people.stand : K.people.talk).place(vx, vz, yaw - PI / 2, 1);
  for (let i = 0; i < r.int(1, 3); i++) {
    const [bx, bz] = at(r.range(-1.4, 1.4), r.range(1.2, 2.2));
    (r() < 0.5 ? K.people.talkW : K.people.talk).place(bx, bz, yaw + PI / 2 + r.range(-0.4, 0.4), 1);
  }
  for (let i = 0; i < 3; i++) {
    const [px, pz] = at(r.range(-1.8, 1.8), -r.range(1.2, 2.0));
    if (r() < 0.4) K.crate.add(px, pz, 1, yaw); else if (r() < 0.5) K.sack.add(px, pz, 1); else K.barrel.add(px, pz, 0.9);
  }
}

function pen(mb, g, x, z, w, d) {
  mb.set(M.TIMBER, 0x7a5a38);
  const y = g.height(x, z);
  const side = (x0, z0, x1, z1) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.6));
    for (let i = 0; i <= n; i++) mb.box(lerp(x0, x1, i / n), y - 0.1, lerp(z0, z1, i / n), 0.13, 1.15, 0.13);
    for (const h of [0.45, 0.85]) mb.beam([x0, y + h, z0], [x1, y + h, z1], 0.08);
  };
  side(x - w / 2, z - d / 2, x + w / 2, z - d / 2);
  side(x + w / 2, z - d / 2, x + w / 2, z + d / 2);
  side(x + w / 2, z + d / 2, x - w / 2, z + d / 2);
  side(x - w / 2, z + d / 2, x - w / 2, z - d / 2);
}

function market(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const y = 3.3;
  const mx = (MARKET.x0 + MARKET.x1) / 2, mz = (MARKET.z0 + MARKET.z1) / 2;
  // market cross on steps
  mb.set(M.ASHLAR, 0xd4c6a4);
  for (let i = 0; i < 4; i++) mb.cyl(mx, y + i * 0.3, mz, 3.4 - i * 0.65, 3.4 - i * 0.65, 0.3, 8, true, false);
  mb.cyl(mx, y + 1.2, mz, 0.34, 0.26, 5.2, 8, false, false);
  mb.box(mx, y + 6.4, mz, 0.8, 0.5, 0.8);
  mb.box(mx, y + 6.9, mz, 0.22, 1.4, 0.22);
  mb.box(mx, y + 7.7, mz, 1.0, 0.22, 0.22);
  P_.talk.place(mx + 2, mz + 1, 2, 1, y + 0.6);
  P_.sit.place(mx - 2.4, mz + 0.6, PI, 1, y + 0.3);
  P_.sit.place(mx - 2.3, mz - 1.0, PI * 1.2, 1, y + 0.3);
  // rows of stalls
  const cloths = [0xb02c1c, 0x2c4a80, 0xc89830, 0x5a7a34, 0xd8c8a0];
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 8; i++) {
      const x = MARKET.x0 + 12 + i * 8.6 + r.range(-0.8, 0.8), z = MARKET.z0 + 8 + row * 12 + r.range(-0.8, 0.8);
      if (Math.hypot(x - mx, z - mz) < 8 || x > MARKET.x1 - 6) continue;
      stall(S, K, x, z, (row % 2 ? 0 : PI) + r.range(-0.1, 0.1), r.pick(cloths));
    }
  // livestock pens along the south side
  const kinds = [
    new Creature(S, 'mCow', quadruped(BEASTS.cow), quadGraze(-0.8), { lods: 'beast', scale: 0.7, belly: 0.9, pattern: 0xd8cfc0, stripes: 0.4 }),
    new Creature(S, 'mSheep', quadruped(BEASTS.sheep), quadStand(), { lods: 'small', scale: 0.25 }),
    new Creature(S, 'mPig', quadruped(BEASTS.pig), quadGraze(-0.7), { lods: 'small', scale: 0.3, belly: 0.8 }),
    new Creature(S, 'mGoat', quadruped(BEASTS.goat), quadStand(), { lods: 'small', scale: 0.25 }),
  ];
  const counts = [4, 14, 10, 8];
  for (let k = 0; k < 4; k++) {
    const x = MARKET.x0 + 13 + k * 17, z = MARKET.z1 - 12;
    pen(mb, g, x, z, 15, 10);
    for (let i = 0; i < counts[k]; i++) kinds[k].place(x + r.range(-6.4, 6.4), z + r.range(-4, 4), r() * TAU, r.range(0.85, 1.05));
    for (let i = 0; i < 3; i++) P_.talk.place(x + r.range(-7, 7), z - 6, -PI / 2 + r.range(-0.4, 0.4), 1);
    P_.stand.place(x + 6, z + 2, PI, 1);
  }
  // geese driven across the square
  const goose = new Creature(S, 'mGoose', quadruped({ ...BEASTS.pig, color: 0xe8e4da, len: 0.9, hip: 0.6, shoulder: 0.65, girth: 0.28, wide: 0.22 }), quadWalk(0.5, 0.5), { lods: 'small', scale: 0.12 });
  goose.walk(loop(S, mx + 20, mz - 16, 14, 7, { n: 12, y: () => y }), 22, { speed: 0.6, spread: 1.4, gap: 0.8 });
  // the pillory and the town crier
  mb.set(M.TIMBER, 0x5a3c22);
  mb.box(mx - 26, y, mz - 6, 3, 0.7, 3);
  for (const s of [-0.9, 0.9]) mb.box(mx - 26 + s, y + 0.7, mz - 6, 0.18, 1.8, 0.18);
  mb.box(mx - 26, y + 1.9, mz - 6, 2.0, 0.55, 0.18);
  P_.stand.place(mx - 26, mz - 5.7, -PI / 2, 1, y + 0.7);
  for (let i = 0; i < 9; i++) P_.talkW.place(mx - 26 + r.range(-3.5, 3.5), mz - 3 + r.range(0, 2.4), PI / 2, 1);
  // crowds
  for (let i = 0; i < 5; i++) {
    const id = loop(S, mx + r.range(-24, 24), mz - 10 + r.range(-8, 8), r.range(9, 22), r.range(5, 14), { n: 12, y: () => y + 0.02 });
    P_.man.walk(id, 8, { speed: 0.75, spread: 1.6 });
    P_.woman.walk(id, 7, { speed: 0.65, spread: 1.6 });
    P_.basket.walk(id, 4, { speed: 0.7, spread: 1.6 });
    P_.porter.walk(id, 3, { speed: 0.7, spread: 1.6 });
    P_.child.walk(id, 3, { speed: 2.1, scale: 0.6, spread: 2 });
  }
  // the smithy: furnace, anvil, sparks
  const sx = MARKET.x0 - 8, sz = MARKET.z0 + 6;
  mb.set(M.TIMBER, 0x4c3420);
  for (const [dx, dz] of [[-3.4, -2.8], [3.4, -2.8], [-3.4, 2.8], [3.4, 2.8]]) mb.box(sx + dx, y, sz + dz, 0.26, 3.2, 0.26);
  mb.set(M.SLATE, 0x5a5048);
  mb.gable(sx, y + 3.2, sz, 7.4, 6.2, 2.4, 0.5);
  mb.set(M.RUBBLE, 0x8a7c68);
  mb.box(sx - 2.4, y, sz - 1.6, 2.0, 1.1, 1.8);
  mb.box(sx - 2.9, y + 1.1, sz - 1.9, 1.0, 5.0, 1.0);
  mb.set(M.EMIT, 0xff6a18, 1, 0, 7);
  mb.box(sx - 2.2, y + 1.1, sz - 1.4, 0.9, 0.14, 0.9);
  mb.set(M.TIMBER, 0x4c3420);
  mb.box(sx + 0.2, y, sz + 0.3, 0.5, 0.55, 0.5);
  mb.set(M.IRON, 0x24201c);
  mb.box(sx + 0.2, y + 0.55, sz + 0.3, 0.75, 0.26, 0.28);
  mb.set(M.EMIT, 0xffa030, 1, 0, 6);
  mb.box(sx + 0.2, y + 0.81, sz + 0.3, 0.45, 0.05, 0.07);
  P_.hammer.place(sx - 0.55, sz + 0.3, 0, 1.05, y);
  P_.work.place(sx - 2.2, sz - 0.2, PI / 2, 1, y);
  P_.stand.place(sx + 1.6, sz + 1.6, 2.4, 1, y);
  S.particles.emit({ pos: [sx + 0.2, y + 0.9, sz + 0.3], vel: [0, 2.6, 0], count: 90, life: 0.7, size: [0.05, 0.03], type: P.SPARK, spread: 0.9, gravity: 8, alpha: 1 });
  S.particles.emit({ pos: [sx - 2.9, y + 6.2, sz - 1.9], vel: [0, 1.5, 0], count: 22, life: 9, size: [0.5, 3.4], type: P.SMOKE, spread: 0.2, alpha: 0.28 });
  fire(S, sx - 2.2, sz - 1.4, { y: y + 1.15, size: 0.45, stones: false, light: 0, logsOn: false });
  S.point(sx - 1, y + 2, sz, 14, 0xff7020, 2.2, 1.0);
  // a timber guildhall closing the west side of the square
  house(S, K, MARKET.x0 - 9, MARKET.z0 + 38, PI / 2, 20, 11, { floors: 3, shop: true, roof: 0x9a4428, sign: 20 });
}

// ── timber-framed houses ──────────────────────────────────────────────────
const PLASTERS = [0xe8dcc0, 0xd8c498, 0xe4d4b4, 0xc89c74, 0xf0e8d4, 0xd4b080];
const TIMBERS = [0x3c2818, 0x4a3220, 0x2e2018, 0x5a3a20];

// a thin timber in the plane of a face, from (u0, v0) to (u1, v1)
function tim(mb, u0, v0, u1, v1, t, z = 0.025) {
  const du = u1 - u0, dv = v1 - v0;
  const l = Math.hypot(du, dv) || 1;
  const nx = (-dv / l) * t * 0.5, ny = (du / l) * t * 0.5;
  mb.quad([u0 - nx, v0 - ny, z], [u1 - nx, v1 - ny, z], [u1 + nx, v1 + ny, z], [u0 + nx, v0 + ny, z]);
}

function frame(mb, width, v0, v1, color, r, fine = true) {
  mb.set(M.TIMBER, color, 0, 14);
  mb.detail(1);
  const w = width / 2 - 0.1;
  tim(mb, -width / 2, v0 + 0.1, width / 2, v0 + 0.1, 0.22);
  tim(mb, -width / 2, v1 - 0.1, width / 2, v1 - 0.1, 0.22);
  tim(mb, -w, v0, -w, v1, 0.22);
  tim(mb, w, v0, w, v1, 0.22);
  if (fine) {
    mb.detail(2);
    const n = Math.max(2, Math.round(width / 1.35));
    for (let i = 1; i < n; i++) tim(mb, -w + (i * 2 * w) / n, v0, -w + (i * 2 * w) / n, v1, 0.14, 0.03);
    const style = r.int(0, 2);
    const mid = (v0 + v1) / 2;
    if (style === 0) {
      tim(mb, -w, v0, -w + (2 * w) / n, v1, 0.14, 0.035);
      tim(mb, w, v0, w - (2 * w) / n, v1, 0.14, 0.035);
    } else if (style === 1) {
      for (let i = 0; i < n; i++) {
        const a = -w + (i * 2 * w) / n, b = -w + ((i + 1) * 2 * w) / n;
        tim(mb, a, i % 2 ? v1 : v0, b, i % 2 ? v0 : v1, 0.12, 0.035);
      }
    } else tim(mb, -w, mid, w, mid, 0.14, 0.035);
  }
  mb.detail(0);
}

function house(S, K, x, z, yaw, w, d, { floors = 2, shop = false, roof = null, thatch = false, sign = null, gableFront = true, smoke = null } = {}) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const W = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  let y = 1e9;
  for (const [u, v] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0]]) y = Math.min(y, g.height(...W(u, v)));
  y -= 0.1;
  const wall = r.pick(PLASTERS);
  const dark = r.pick(TIMBERS);
  const roofColor = roof ?? (thatch ? r.pick([0xa88a50, 0x8a7440, 0xb49458]) : r.pick([0x9a4a30, 0x8a3e28, 0xa8583a, 0x5a4a4a, 0x6a5050]));
  const gh = 2.8;
  mb.push(x, y, z, yaw);
  mb.set(M.RUBBLE, 0x9a8e78);
  mb.box(0, -0.4, 0, w + 0.1, 0.95, d + 0.1);
  mb.set(r() < 0.25 ? M.RUBBLE : M.PLASTER, r() < 0.25 ? 0xb4a488 : wall, 1);
  mb.box(0, 0.5, 0, w, gh - 0.5, d);
  // upper storeys step out over the street
  let top = gh, front = d / 2;
  for (let f = 1; f < floors; f++) {
    const jet = 0.42;
    const h = 2.6;
    front += jet;
    const dd = front + d / 2, zc = (front - d / 2) / 2;
    mb.set(M.PLASTER, wall, r() < 0.4 ? 1 : 0);
    mb.box(0, top, zc, w, h, dd);
    mb.set(M.TIMBER, dark);
    mb.box(0, top - 0.14, zc, w + 0.12, 0.22, dd + 0.12);
    mb.detail(2);
    for (let u = -w / 2 + 0.3; u <= w / 2 - 0.2; u += 0.9) mb.box(u, top - 0.34, front - 0.22, 0.16, 0.2, 0.5);
    mb.detail(0);
    mb.push(0, 0, front);
    frame(mb, w, top, top + h, dark, r);
    const nw = Math.max(1, Math.floor(w / 2.6));
    for (let i = 0; i < nw; i++) opening(mb, (i - (nw - 1) / 2) * 2.4, top + 0.8, 0.85, 1.05, { frameColor: dark, t: 0.09, depth: 0.09, mullion: true, glow: r() < 0.14 ? r.range(0.7, 1.4) : 0, shutters: r() < 0.3 ? r.pick([0x5a3a20, 0x2c4430, 0x6a2418]) : null });
    mb.pop();
    for (const sd of [1, 3]) {
      mb.push(0, 0, zc);
      onFace(mb, sd, w, dd, (fw) => {
        frame(mb, fw, top, top + h, dark, r, false);
        if (r() < 0.5) opening(mb, r.range(-fw / 4, fw / 4), top + 0.8, 0.75, 0.95, { frameColor: dark, t: 0.08, depth: 0.08 });
      });
      mb.pop();
    }
    mb.push(0, 0, -d / 2, PI);
    frame(mb, w, top, top + h, dark, r, false);
    mb.pop();
    top += h;
  }
  // ground floor front
  mb.push(0, 0, d / 2);
  const doorU = r.range(-w / 4, w / 4) * (shop ? 0 : 1) + (shop ? -w / 2 + 0.95 : 0);
  opening(mb, doorU, 0.45, 0.95, 1.95, { frameColor: dark, t: 0.14, depth: 0.12, glassColor: 0x24140a, sill: false });
  if (shop) {
    const su = 0.55;
    const sw = w - 2.6;
    mb.detail(1);
    mb.set(M.PLAIN, 0x1c120a);
    panel(mb, su, 1.0, sw, 1.35, 0.03);
    mb.set(M.TIMBER, dark);
    mb.box(su, 0.9, 0.35, sw + 0.1, 0.1, 0.65);
    mb.box(su, 2.35, 0.12, sw + 0.2, 0.14, 0.2);
    mb.set(M.TIMBER, 0x8a6a42);
    mb.sheet([su - sw / 2, 2.42, 0.1], [su + sw / 2, 2.42, 0.1], [su + sw / 2, 2.9, 0.8], [su - sw / 2, 2.9, 0.8]);
    mb.detail(2);
    for (let i = 0; i < sw * 3; i++) {
      mb.set(M.SOIL, r.pick([0xb83018, 0xd8a020, 0x8a6a30, 0xc89448, 0x6a8a28]));
      mb.ellipsoid(su - sw / 2 + 0.2 + i * 0.32, 1.1, 0.35 + r.range(-0.15, 0.15), 0.12, 0.1, 0.12, 6, 4);
    }
    mb.detail(0);
  } else {
    for (const u of [doorU - 1.8, doorU + 1.8]) if (Math.abs(u) < w / 2 - 0.6) opening(mb, u, 1.1, 0.75, 0.9, { frameColor: dark, t: 0.09, depth: 0.09, mullion: true, glow: r() < 0.1 ? 1.0 : 0, shutters: r() < 0.4 ? 0x5a3a20 : null });
  }
  if (sign !== null) {
    const uv = AT.shop(sign);
    mb.detail(1);
    mb.set(M.IRON, 0x24201c);
    mb.beam([w / 2 - 0.5, 2.9, 0], [w / 2 - 0.5, 2.9, 1.35], 0.07);
    mb.set(M.ATLAS, 0xffffff, 0, 80);
    const a = w / 2 - 0.5;
    mb.quad([a, 2.0, 1.3], [a, 2.0, 0.35], [a, 2.82, 0.35], [a, 2.82, 1.3], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
    mb.detail(0);
  }
  mb.pop();
  for (const sd of [1, 3]) onFace(mb, sd, w, d, (fw) => { if (r() < 0.4) opening(mb, r.range(-fw / 4, fw / 4), 1.1, 0.7, 0.85, { frameColor: dark, t: 0.08, depth: 0.08 }); });
  // roof
  const depthNow = front + d / 2, zc = (front - d / 2) / 2;
  const rm = thatch ? M.THATCH : roofColor === 0x5a4a4a || roofColor === 0x6a5050 ? M.SLATE : M.TILE;
  let ridgeY;
  if (gableFront) {
    const rh = w * (thatch ? 0.62 : 0.66);
    mb.push(0, 0, zc, PI / 2);
    mb.set(rm, roofColor);
    mb.gable(0, top, 0, depthNow, w, rh, thatch ? 0.55 : 0.38, [M.PLASTER, wall]);
    mb.pop();
    ridgeY = top + rh;
    // framing in the street gable
    mb.push(0, 0, front + 0.01);
    mb.detail(1);
    mb.set(M.TIMBER, dark);
    tim(mb, -w / 2, top + 0.05, w / 2, top + 0.05, 0.2);
    mb.beam([-w / 2 - 0.25, top - 0.15, 0.4], [0, ridgeY + 0.05, 0.4], 0.16, 0.2);
    mb.beam([w / 2 + 0.25, top - 0.15, 0.4], [0, ridgeY + 0.05, 0.4], 0.16, 0.2);
    mb.detail(2);
    tim(mb, 0, top, 0, top + rh * 0.97, 0.15);
    tim(mb, -w * 0.25, top + rh * 0.48, w * 0.25, top + rh * 0.48, 0.14);
    tim(mb, -w * 0.25, top, -w * 0.25, top + rh * 0.48, 0.13);
    tim(mb, w * 0.25, top, w * 0.25, top + rh * 0.48, 0.13);
    mb.detail(0);
    opening(mb, w * 0.12, top + 0.45, 0.6, 0.75, { frameColor: dark, t: 0.07, depth: 0.07, glow: r() < 0.1 ? 0.9 : 0 });
    mb.pop();
  } else {
    const rh = depthNow * (thatch ? 0.55 : 0.58);
    mb.set(rm, roofColor);
    mb.gable(0, top, zc, w, depthNow, rh, thatch ? 0.55 : 0.4, [M.PLASTER, wall]);
    ridgeY = top + rh;
  }
  // chimney
  const hasSmoke = smoke ?? r() < 0.28;
  const chu = r.range(-w * 0.3, w * 0.3), chv = r.range(-d * 0.3, d * 0.1);
  mb.set(M.RUBBLE, 0x8a7864);
  mb.box(chu, top, chv, 0.6, ridgeY - top + 0.35, 0.6);
  mb.set(M.BRICK, 0xa8603c);
  mb.box(chu, ridgeY + 0.35, chv, 0.75, 0.2, 0.75);
  mb.pop();
  if (hasSmoke) {
    const [sx, sz] = W(chu, chv);
    S.particles.emit({ pos: [sx, y + ridgeY + 0.7, sz], vel: [0.1, 0.9, 0.05], count: 9, life: 9, size: [0.4, 2.6], type: P.SMOKE, spread: 0.14, alpha: 0.17 });
  }
  g.markRect(x, z, w / 2 - 0.2, d / 2 - 0.2, yaw, OCC.BUILD);
  return { y, top, W };
}

// washing strung between two poles
function washing(S, x0, z0, x1, z1) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const y = g.height((x0 + x1) / 2, (z0 + z1) / 2);
  mb.set(M.TIMBER, 0x5a4028);
  mb.box(x0, y, z0, 0.1, 2.3, 0.1);
  mb.box(x1, y, z1, 0.1, 2.3, 0.1);
  mb.beam([x0, y + 2.22, z0], [x1, y + 2.22, z1], 0.025);
  const L = Math.hypot(x1 - x0, z1 - z0);
  let s = 0.3;
  while (s < L - 0.8) {
    const w = r.range(0.45, 1.1), h = r.range(0.6, 1.3);
    const a = s / L, b = Math.min(1, (s + w) / L);
    mb.set(M.FABRIC, r.pick([0xece8de, 0xe0d8c8, 0xa83428, 0x3a5a8a, 0xc8a850, 0x8a9a6a]), 0, 0, 0.16);
    mb.sheet([lerp(x0, x1, a), y + 2.2 - h, lerp(z0, z1, a)], [lerp(x0, x1, b), y + 2.2 - h, lerp(z0, z1, b)], [lerp(x0, x1, b), y + 2.2, lerp(z0, z1, b)], [lerp(x0, x1, a), y + 2.2, lerp(z0, z1, a)], [[0.3, 0], [0.9, 0], [0.9, 1], [0.3, 1]]);
    s += w + r.range(0.1, 0.35);
  }
}

function well(S, K, x, z) {
  const mb = S.mb;
  const y = S.ground.height(x, z);
  mb.set(M.RUBBLE, 0xb0a288);
  mb.lathe(x, z, [[0.95, y - 0.1], [0.98, y + 0.8], [0.74, y + 0.86], [0.72, y + 0.2]], 14);
  mb.set(M.PLAIN, 0x0c1418);
  mb.cyl(x, y + 0.3, z, 0.73, 0.73, 0.02, 14, true, false);
  mb.set(M.TIMBER, 0x5a3c22);
  for (const s of [-0.95, 0.95]) mb.box(x + s, y, z, 0.15, 2.5, 0.15);
  mb.beam([x - 0.95, y + 1.9, z], [x + 0.95, y + 1.9, z], 0.14);
  mb.set(M.THATCH, 0xa88a50);
  mb.gable(x, y + 2.45, z, 2.4, 1.5, 0.8, 0.25);
  mb.set(M.TIMBER, 0x6a4a2c);
  mb.cyl(x + 0.15, y + 0.9, z + 0.2, 0.16, 0.19, 0.3, 8, true, true);
  K.people.basket.place(x + 1.6, z + 0.4, PI, 1);
  K.people.talkW.place(x - 1.4, z + 0.9, 0.6, 1);
}

function handcart(mb, l) {
  const n = l ? 7 : 12;
  mb.set(M.TIMBER, 0x7a5430);
  mb.box(0, 0.6, 0, 1.4, 0.09, 0.85);
  for (const s of [-1, 1]) {
    mb.box(0, 0.69, s * 0.41, 1.4, 0.28, 0.05);
    mb.set(M.TIMBER, 0x5a3c20);
    mb.tube(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU; return [0.1 + Math.cos(a) * 0.42, 0.45 + Math.sin(a) * 0.42, s * 0.52]; }), 0.045, 5, false);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * PI + 0.2; mb.beam([0.1 + Math.cos(a) * 0.4, 0.45 + Math.sin(a) * 0.4, s * 0.52], [0.1 - Math.cos(a) * 0.4, 0.45 - Math.sin(a) * 0.4, s * 0.52], 0.045); }
    mb.set(M.TIMBER, 0x7a5430);
    mb.beam([-0.7, 0.64, s * 0.34], [-1.45, 0.86, s * 0.3], 0.06);
  }
  mb.set(M.FABRIC, 0xb8a078);
  mb.ellipsoid(0.15, 0.92, 0.1, 0.4, 0.25, 0.28, l ? 6 : 10, 5);
  mb.ellipsoid(-0.3, 0.88, -0.18, 0.3, 0.2, 0.22, l ? 6 : 10, 5);
}

function town(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const inside = (x, z) => pointInPoly(x, z, TOWNW);
  const fits = (x, z, w, d, yaw) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const [u, v] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) {
      const px = x + c * u * 1.12 + s * v * 1.12, pz = z - s * u * 1.12 + c * v * 1.12;
      if (!inside(px, pz) || riverDist(px, pz).edge < 10 || g.height(px, pz) > 14) return false;
    }
    return g.freeRect(x, z, w / 2 - 0.35, d / 2 - 0.35, yaw, OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.PLAZA | OCC.KEEP);
  };
  const a = new THREE.Vector3(), t = new THREE.Vector3();
  // houses crowd both sides of every street
  let signs = 0;
  for (const st of STREETS) {
    const line = new Polyline(st.map((p) => new THREE.Vector3(p[0], 0, p[1])));
    for (const side of [-1, 1]) {
      let s = 2;
      while (s < line.length - 3) {
        const w = r.range(5.2, 8.4), d = r.range(7.5, 11);
        line.at(Math.min(line.length - 0.1, s + w / 2), a);
        line.tangent(Math.min(line.length - 0.1, s + w / 2), t);
        const nx = -t.z * side, nz = t.x * side;
        const off = 3.4 + d / 2;
        const x = a.x + nx * off, z = a.z + nz * off;
        const yaw = Math.atan2(-nx, -nz);
        if (!fits(x, z, w, d, yaw)) { s += 1.6; continue; }
        const main = Math.hypot(x + 40, z - 150) < 120;
        const shop = r() < (main ? 0.75 : 0.35);
        house(S, K, x, z, yaw, w, d, { floors: r() < (main ? 0.55 : 0.25) ? 3 : 2, shop, gableFront: r() < 0.7, thatch: !main && r() < 0.25, sign: shop && r() < 0.28 ? 20 + (signs++ % 4) : null });
        if (shop && r() < 0.5) {
          const fx = x - nx * (d / 2 + 0.9) + t.x * r.range(-1.5, 1.5), fz = z - nz * (d / 2 + 0.9) + t.z * r.range(-1.5, 1.5);
          r.pick([P_.talk, P_.talkW, P_.stand]).place(fx, fz, r() * TAU, 1);
          if (r() < 0.6) K.barrel.add(fx + t.x * 1.1, fz + t.z * 1.1, 0.85); else K.crate.add(fx + t.x * 1.1, fz + t.z * 1.1, 1, yaw);
        }
        s += w + r.range(0.0, 0.3);
      }
    }
    // folk in the street
    const id = lane(S, st, 1.1);
    const len = S.paths.length(id);
    P_.man.walk(id, Math.round(len / 18), { speed: 1.05, spread: 0.9 });
    P_.woman.walk(id, Math.round(len / 22), { speed: 0.9, spread: 0.9 });
    P_.man2.walk(id, Math.round(len / 30), { speed: 1.15, spread: 0.9 });
    P_.porter.walk(id, Math.round(len / 55), { speed: 0.85, spread: 0.8 });
    P_.basket.walk(id, Math.round(len / 55), { speed: 0.85, spread: 0.8 });
    P_.child.walk(id, Math.round(len / 70), { speed: 2.0, scale: 0.6, spread: 1.2 });
    // handcarts pushed along
    for (let k = 0; k < Math.round(len / 120); k++) {
      const s0 = ((k + r()) / Math.max(1, Math.round(len / 120))) * len;
      fleet(S, 'handcart', handcart, { path: id, count: 1, start: s0, speed: 0.9, ranges: [[0, 0, 120, 150], [120, 150, 600, 700]] });
      P_.man2.walk(id, 1, { speed: 0.9, jitter: 0, spread: 0, scaleVar: 0.02, start: s0 - 1.7, gap: 1 });
    }
  }
  // back lots: more roofs, then yards, gardens, wells, washing
  for (let i = 0; i < 2600; i++) {
    const x = r.range(-340, 245), z = r.range(0, 370);
    if (!inside(x, z)) continue;
    const w = r.range(5, 8), d = r.range(6.5, 9), yaw = Math.round(r() * 4) * (PI / 2) + r.range(-0.12, 0.12);
    if (fits(x, z, w + 1, d + 1, yaw)) house(S, K, x, z, yaw, w, d, { floors: r() < 0.25 ? 1 : 2, thatch: r() < 0.45, gableFront: r() < 0.5, smoke: r() < 0.2 });
  }
  let wells = 0;
  for (let i = 0; i < 2600; i++) {
    const x = r.range(-340, 245), z = r.range(0, 370);
    if (!inside(x, z) || !g.free(x, z, OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.PLAZA | OCC.KEEP) || riverDist(x, z).edge < 6) continue;
    const k = r();
    const clear = g.freeRect(x, z, 2.4, 2.4, 0, OCC.BUILD | OCC.ROAD);
    if (k < 0.12 && clear) { washing(S, x - 2, z, x + 2, z + r.range(-1, 1)); P_.talkW.place(x + r.range(-1, 1), z + 1.2, PI / 2, 1); }
    else if (k < 0.15 && clear && wells < 12) { well(S, K, x, z); wells++; g.markCircle(x, z, 2.5, OCC.BUILD); }
    else if (k < 0.28) S.flora.add(r.pick(['apple', 'apple', 'hedge', 'oak']), x, z, r.range(0.35, 0.8));
    else if (k < 0.4) { for (let j = 0; j < 12; j++) S.flora.add('greens', x + r.range(-1.8, 1.8), z + r.range(-1.8, 1.8), r.range(0.6, 1)); if (r() < 0.5) P_.work.place(x + 2, z, PI, 1); }
    else if (k < 0.5) K.logpile.add(x, z, 1, null);
    else if (k < 0.6) { for (let j = 0; j < r.int(2, 5); j++) K.barrel.add(x + r.range(-1.2, 1.2), z + r.range(-1.2, 1.2), 0.85); }
    else if (k < 0.66) K.haystack.add(x, z, 0.55);
    else if (k < 0.76) r.pick([P_.talk, P_.talkW, P_.stand, P_.work, P_.sit]).place(x, z, r() * TAU, 1);
    else if (k < 0.8) { mb.push(x, g.height(x, z), z, r() * TAU); handcart(mb, 0); mb.pop(); }
  }
  // pigs and hens loose in the lanes
  const pig = new Creature(S, 'mPigW', quadruped(BEASTS.pig), quadWalk(0.7, 0.45), { lods: 'small', scale: 0.3, belly: 0.8 });
  const dog = new Creature(S, 'mDog', quadruped(BEASTS.dog), quadWalk(1.0, 0.55), { lods: 'small', scale: 0.25 });
  for (const [cx, cz] of [[-200, 80], [-60, 260], [150, 220], [-130, 190], [100, 300]]) {
    const id = loop(S, cx, cz, 18, 12, { n: 12 });
    pig.walk(id, 3, { speed: 0.4, spread: 2 });
    dog.walk(id, 2, { speed: 1.4, spread: 2 });
  }
  // lanterns along the main way
  for (const [lx, lz] of [[-300, 114], [-200, 122], [-120, 134], [30, 164], [110, 172], [200, 172], [-34, 230], [-160, 184]]) S.point(lx, 6, lz, 16, 0xffa048, 0.9, 0.5);
}

// ── stone bridge with a chapel ────────────────────────────────────────────
function bridge(S, K) {
  const mb = S.mb;
  const g = S.ground;
  const P_ = K.people;
  const { x, z, dx, dz, half } = BRIDGE;
  const yaw = Math.atan2(-dz, dx); // local +x runs south bank → north bank
  const deck = 7.4;
  const n = 6;
  const bay = (half * 2) / n;
  mb.push(x, 0, z, yaw);
  for (let i = 0; i <= n; i++) {
    const u = -half + i * bay;
    mb.set(M.ASHLAR, 0xc4b292);
    mb.box(u, -7, 0, 3.0, deck + 6.6, 7.2);
    for (const s of [-1, 1]) {
      const A = [u - 1.5, -3, s * 3.6], B = [u, -3, s * 6.4], C = [u + 1.5, -3, s * 3.6], D = [u - 1.5, 3.2, s * 3.6], E = [u, 3.2, s * 6.4], F = [u + 1.5, 3.2, s * 3.6];
      const q = (p0, p1, p2, p3) => (s > 0 ? mb.quad(p0, p1, p2, p3) : mb.quad(p1, p0, p3, p2));
      q(A, B, E, D);
      q(B, C, F, E);
      if (s > 0) mb.tri(D, E, F);
      else mb.tri(E, D, F);
    }
    // pointed arches
    if (i < n) {
      const um = u + bay / 2;
      const sp = bay - 3.0;
      const seg = 8;
      for (const s of [-1, 1]) {
        const pt = (k) => {
          const a = (k / seg) * (PI / 3);
          return s < 0 ? [um + sp / 2 - Math.cos(a) * sp, 1.4 + Math.sin(a) * sp * 0.58] : [um - sp / 2 + Math.cos(a) * sp, 1.4 + Math.sin(a) * sp * 0.58];
        };
        for (let k = 0; k < seg; k++) {
          let p0 = pt(k), p1 = pt(k + 1);
          if (p0[0] > p1[0]) [p0, p1] = [p1, p0];
          mb.set(M.ASHLAR, 0xc4b292);
          mb.quad([p0[0], p0[1], 3.6], [p1[0], p1[1], 3.6], [p1[0], deck - 0.4, 3.6], [p0[0], deck - 0.4, 3.6]);
          mb.quad([p1[0], p1[1], -3.6], [p0[0], p0[1], -3.6], [p0[0], deck - 0.4, -3.6], [p1[0], deck - 0.4, -3.6]);
          mb.quad([p1[0], p1[1], 3.6], [p0[0], p0[1], 3.6], [p0[0], p0[1], -3.6], [p1[0], p1[1], -3.6]);
          mb.set(M.ASHLAR, 0xdccba6);
          for (const f of [3.66, -3.66]) mb.beam([p0[0], p0[1] + 0.2, f], [p1[0], p1[1] + 0.2, f], 0.5, 0.2);
        }
      }
    }
  }
  mb.set(M.COBBLE, 0x9c9282);
  mb.box(0, deck - 0.4, 0, half * 2 + 3, 0.45, 7.4);
  mb.set(M.ASHLAR, 0xd0c0a0);
  for (const s of [-1, 1]) mb.box(0, deck, s * 3.55, half * 2 + 3, 1.0, 0.35);
  // the bridge chapel on the middle pier
  mb.set(M.ASHLAR, 0xd8c8a6);
  mb.box(0, 1.0, -6.4, 5.4, deck - 1.0, 5.4);
  mb.box(0, deck, -6.4, 5.0, 4.4, 4.8);
  mb.set(M.SLATE, 0x58606e);
  mb.gable(0, deck + 4.4, -6.4, 5.0, 4.8, 3.2, 0.3, [M.ASHLAR, 0xd8c8a6]);
  mb.push(0, deck, -8.8, PI);
  lancet(mb, 0, 0.9, 1.4, 2.9, 80);
  mb.pop();
  mb.set(M.GOLD, 0xd0a840);
  mb.box(0, deck + 7.5, -6.4, 0.12, 1.2, 0.12);
  mb.box(0, deck + 8.2, -6.4, 0.6, 0.12, 0.12);
  // ramps
  for (const dir of [-1, 1]) {
    const e = dir * (half + 1.5), f = dir * (half + 24);
    const wx = x + dx * f, wz = z + dz * f;
    const yF = g.height(wx, wz) + 0.05;
    mb.set(M.COBBLE, 0x9c9282);
    mb.sheet([e, deck, -3.7], [e, deck, 3.7], [f, yF, 3.7], [f, yF, -3.7]);
    mb.set(M.ASHLAR, 0xc4b292);
    for (const s of [-1, 1]) {
      mb.sheet([e, -1, s * 3.7], [e, deck + 1, s * 3.7], [f, yF + 1, s * 3.7], [f, -1, s * 3.7]);
    }
  }
  mb.pop();
  for (let i = 1; i < n; i++) {
    const u = -half + i * bay;
    S.water.rock(x + dx * u, z + dz * u, 2.6, 1);
  }
  for (let u = -half - 20; u <= half + 20; u += 4) g.markCircle(x + dx * u, z + dz * u, 4.5, OCC.ROAD);
  // traffic over the bridge
  const pts = [];
  const nz = [], hAt = (u) => (Math.abs(u) <= half + 1.5 ? deck + 0.08 : lerp(deck + 0.08, g.height(x + dx * Math.sign(u) * (half + 24), z + dz * Math.sign(u) * (half + 24)) + 0.1, clamp((Math.abs(u) - half - 1.5) / 22.5, 0, 1)));
  for (let u = -half - 30; u <= half + 30; u += 4) pts.push([x + dx * u, Math.abs(u) > half + 24 ? g.height(x + dx * u, z + dz * u) + 0.05 : hAt(u), z + dz * u]);
  const id = S.paths.addLane(pts, 1.6);
  P_.man.walk(id, 9, { speed: 1.05, spread: 0.7 });
  P_.woman.walk(id, 6, { speed: 0.95, spread: 0.7 });
  P_.porter.walk(id, 4, { speed: 0.85, spread: 0.6 });
  P_.monk.walk(id, 3, { speed: 0.8, spread: 0.4 });
  const len = S.paths.length(id);
  const horse = new Creature(S, 'mCartHorse', quadruped(BEASTS.horse), quadWalk(1.9, 0.38), { lods: 'beast', scale: 0.65, belly: 0.9 });
  for (let k = 0; k < 2; k++) {
    const s0 = k * len * 0.5 + 20;
    fleet(S, 'mWain', wain, { path: id, count: 1, start: s0, speed: 0.95, ranges: [[0, 0, 160, 200], [200, 200, 700, 800]] });
    horse.walk(id, 1, { speed: 0.95, jitter: 0, spread: 0, scaleVar: 0.02, start: s0 + 3.2, gap: 1 });
    P_.man2.walk(id, 1, { speed: 0.95, jitter: 0, spread: 0, start: s0 + 2.2, gap: 1, lateral: 1.4 });
  }
}

function wain(mb, l) {
  const n = l ? 7 : 14;
  mb.set(M.TIMBER, 0x7a5430);
  mb.box(0, 0.78, 0, 2.6, 0.12, 1.4);
  for (const s of [-1, 1]) {
    mb.box(0, 0.9, s * 0.68, 2.6, 0.55, 0.06);
    mb.set(M.TIMBER, 0x553a20);
    for (const wx of [-0.85, 0.85]) {
      mb.tube(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU; return [wx + Math.cos(a) * 0.55, 0.58 + Math.sin(a) * 0.55, s * 0.86]; }), 0.06, 5, false);
      for (let k = 0; k < 4; k++) { const a = (k / 4) * PI + 0.3; mb.beam([wx + Math.cos(a) * 0.53, 0.58 + Math.sin(a) * 0.53, s * 0.86], [wx - Math.cos(a) * 0.53, 0.58 - Math.sin(a) * 0.53, s * 0.86], 0.06); }
    }
    mb.set(M.TIMBER, 0x7a5430);
    mb.beam([1.3, 0.85, s * 0.4], [3.3, 1.05, s * 0.32], 0.08);
  }
  mb.set(M.THATCH, 0xd0ac54);
  mb.ellipsoid(-0.1, 1.55, 0, 1.45, 0.7, 0.85, l ? 8 : 14, 8);
}

// ── watermill ─────────────────────────────────────────────────────────────
function watermill(S, K) {
  const mb = S.mb;
  const g = S.ground;
  const P_ = K.people;
  const x = -476;
  const s = RIVER.nearest(x, 198).s;
  const p = RIVER.at(s, new THREE.Vector3()), t = new THREE.Vector3();
  RIVER.tangent(s, t);
  const hw = riverHalfWidth(s);
  let nx = -t.z, nz = t.x;
  if (nz > 0) { nx = -nx; nz = -nz; } // towards the north bank
  const bx = p.x + nx * (hw + 4.5), bz = p.z + nz * (hw + 4.5);
  const yaw = Math.atan2(-nx, -nz); // front (+z local) faces the river
  mb.push(bx, 0, bz, yaw);
  mb.set(M.ASHLAR, 0xbcac8c);
  mb.box(0, -5, 0, 14, 9.2, 10);
  mb.set(M.PLASTER, 0xe4d6b6, 1);
  mb.box(0, 4.2, 0, 14, 3.4, 10);
  mb.set(M.TILE, 0x94482c);
  mb.gable(0, 7.6, 0, 14, 10, 5.2, 0.55, [M.PLASTER, 0xe4d6b6]);
  for (let side = 0; side < 4; side++) onFace(mb, side, 14, 10, (fw) => {
    frame(mb, fw, 4.2, 7.6, 0x3c2818, S.rand);
    for (let u = -fw / 2 + 2; u < fw / 2 - 1; u += 3.4) opening(mb, u, 5.1, 0.85, 1.1, { frameColor: 0x3c2818, mullion: true, glow: S.rand() < 0.3 ? 1 : 0 });
    opening(mb, side === 2 ? 0 : -3, side === 2 ? 3.4 : 1.2, 1.2, side === 2 ? 2.2 : 1.4, { frameColor: 0x3c2818 });
  });
  // timber launder and sluice
  mb.set(M.TIMBER, 0x5a3c22);
  for (let i = 0; i < 6; i++) mb.cyl(-9 + i * 1.1, -4, 5.6 + (i % 2) * 3.2, 0.2, 0.2, 7.4, 7, true, true);
  mb.box(-6.4, 3.0, 7.2, 8, 0.12, 2.2);
  mb.box(-6.4, 3.1, 6.1, 8, 0.45, 0.12);
  mb.box(-6.4, 3.1, 8.3, 8, 0.45, 0.12);
  mb.pop();
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const W = (u, v) => [bx + c * u + sn * v, bz - sn * u + c * v];
  const [wx, wz] = W(1.2, 7.3);
  // the wheel turns on an axle that runs out from the wall
  mover(S, (m) => {
    const R = 4.1, seg = 28;
    m.set(M.TIMBER, 0x5a3c22);
    for (const dz of [-0.85, 0.85]) {
      m.tube(Array.from({ length: seg + 1 }, (_, i) => { const a = (i / seg) * TAU; return [Math.cos(a) * R, Math.sin(a) * R, dz]; }), 0.15, 6, false);
      m.tube(Array.from({ length: seg + 1 }, (_, i) => { const a = (i / seg) * TAU; return [Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72, dz]; }), 0.09, 5, false);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        m.beam([0, 0, dz], [Math.cos(a) * R, Math.sin(a) * R, dz], 0.18);
      }
    }
    m.set(M.TIMBER, 0x6e4c2a);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU;
      m.push(Math.cos(a) * R * 1.03, Math.sin(a) * R * 1.03, 0, 0, 0, a);
      m.box(0, -0.06, 0, 0.75, 0.12, 1.9);
      m.pop();
    }
    m.set(M.IRON, 0x2c2824);
    m.beam([0, 0, -2.4], [0, 0, 1.3], 0.5);
  }, (group, time) => {
    group.position.set(wx, 2.6, wz);
    group.rotation.set(0, yaw, -time * 0.62, 'YXZ');
  }, { at: [wx, 2.6, wz], radius: 7, far: 1800 });
  S.water.rock(wx, wz, 3.4, 1.6);
  const [sx, sz] = W(-2.4, 7.4);
  S.particles.emit({ pos: [sx, 0.2, sz], vel: [0, 1.6, 0], count: 120, life: 0.9, size: [0.18, 0.7], type: P.SPRAY, spread: 1.3, gravity: 5, alpha: 0.55 });
  S.particles.emit({ pos: [...[W(-2.4, 7.2)[0], 3.0, W(-2.4, 7.2)[1]]], vel: [c * 2, -1.5, -sn * 2], count: 70, life: 0.6, size: [0.12, 0.22], type: P.SPRAY, spread: 0.4, gravity: 9, alpha: 0.85 });
  // miller, sacks, a cart waiting
  for (let i = 0; i < 16; i++) K.sack.add(...W(-5 + (i % 6) * 0.65, -6.4 - Math.floor(i / 6) * 0.6), 1.2);
  P_.porter.place(...W(-1, -7.4), yaw + PI / 2, 1);
  P_.porter.place(...W(2.2, -8.6), yaw, 1);
  P_.talk.place(...W(4.4, -7.2), yaw - 1, 1);
  mb.push(...[W(6.5, -10)[0], g.height(...W(6.5, -10)), W(6.5, -10)[1]], yaw);
  wain(mb, 0);
  mb.pop();
  const loopId = loop(S, ...W(0, -9), 9, 4, { n: 10 });
  P_.porter.walk(loopId, 4, { speed: 0.8, spread: 0.6 });
  for (let u = -9; u <= 9; u += 4) g.markCircle(...W(u, 0), 6, OCC.BUILD);
  S.point(wx, 6, wz, 12, 0xffa040, 0.5, 0.4);
}

// ── ploughing, sowing, reaping ────────────────────────────────────────────
function ploughModel(mb, l) {
  mb.set(M.TIMBER, 0x6a4a28);
  mb.beam([1.9, 0.72, 0], [0.0, 0.45, 0], 0.11);
  mb.beam([0.0, 0.45, 0], [-0.35, 0.08, 0], 0.14);
  for (const s of [-1, 1]) mb.beam([0.0, 0.42, s * 0.05], [-0.95, 1.0, s * 0.26], 0.07);
  mb.set(M.IRON, 0x3c3630);
  mb.beam([-0.3, 0.07, 0], [0.12, 0.03, 0], 0.17, 0.05);
  if (!l) for (const s of [-0.5, 0.5]) mb.tube(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU; return [1.3 + Math.cos(a) * 0.3, 0.32 + Math.sin(a) * 0.3, s]; }), 0.04, 5, false);
}

function fields(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const ox = new Creature(S, 'mOx', quadruped(BEASTS.ox), quadWalk(1.7, 0.32), { lods: 'beast', scale: 0.8, belly: 0.9 });
  FIELDS.forEach(([x0, z0, x1, z1, alongX], fi) => {
    const len = alongX ? z1 - z0 : x1 - x0;
    for (let a = 0, k = 0; a < len - 6; a += 11, k++) {
      const crop = STRIP_CROPS[(fi * 3 + k) % STRIP_CROPS.length];
      const mid = a + 5;
      const P0 = alongX ? [x0 + 4, z0 + mid] : [x0 + mid, z0 + 4];
      const P1 = alongX ? [x1 - 4, z0 + mid] : [x0 + mid, z1 - 4];
      if (crop === 7 && k % 2 === 0) {
        const L = [[P0[0], P0[1]], [P1[0], P1[1]]];
        const back = alongX ? [[P1[0], P1[1] + 2.4], [P0[0], P0[1] + 2.4]] : [[P1[0] + 2.4, P1[1]], [P0[0] + 2.4, P0[1]]];
        const id = lane(S, [...L, ...back, L[0]], 0);
        const total = S.paths.length(id);
        const s0 = r() * total, speed = 0.8;
        fleet(S, 'mPlough', ploughModel, { path: id, count: 1, start: s0, speed, ranges: [[0, 0, 180, 230], [230, 230, 700, 800]] });
        const o = { speed, jitter: 0, spread: 0, scaleVar: 0.02, gap: 1 };
        for (const lead of [3.6, 6.0]) for (const lat of [-0.45, 0.45]) ox.walk(id, 1, { ...o, start: s0 + lead, lateral: lat });
        P_.man.walk(id, 1, { ...o, start: s0 - 1.35 });
        P_.man2.walk(id, 1, { ...o, start: s0 + 6.2, lateral: 1.4 });
      } else if (crop === 4) {
        // stooks after harvest
        for (let v = 6; v < (alongX ? x1 - x0 : z1 - z0) - 4; v += 7) {
          const x = alongX ? x0 + v : x0 + mid, z = alongX ? z0 + mid : z0 + v;
          if (!g.free(x, z, OCC.WATER | OCC.ROAD | OCC.BUILD)) continue;
          const y = g.height(x, z);
          mb.set(M.THATCH, 0xd4ac50);
          mb.cone(x - 0.4, y - 0.05, z, 0.45, 1.25, 8);
          mb.cone(x + 0.4, y - 0.05, z + 0.2, 0.45, 1.2, 8);
          mb.cone(x, y - 0.05, z - 0.35, 0.45, 1.3, 8);
        }
        for (let i = 0; i < 3; i++) {
          const v = r.range(8, (alongX ? x1 - x0 : z1 - z0) - 8);
          P_.work.place(alongX ? x0 + v : x0 + mid + 1.5, alongX ? z0 + mid + 1.5 : z0 + v, r() * TAU, 1);
        }
      } else if (k % 3 === 0) {
        for (let i = 0; i < 4; i++) {
          const v = r.range(8, (alongX ? x1 - x0 : z1 - z0) - 8);
          (i % 2 ? P_.work : P_.kneel).place(alongX ? x0 + v : x0 + mid + r.range(-3, 3), alongX ? z0 + mid + r.range(-3, 3) : z0 + v, r() * TAU, 1);
        }
      }
    }
    // a scarecrow and a rick at the corner
    const sx = x0 + 3, sz = z0 + 3, y = g.height(sx, sz);
    mb.set(M.TIMBER, 0x5a4028);
    mb.box(sx, y, sz, 0.12, 1.9, 0.12);
    mb.box(sx, y + 1.3, sz, 1.4, 0.1, 0.1);
    mb.set(M.FABRIC, 0x7a4a34, 0, 0, 0.1);
    mb.box(sx, y + 0.75, sz, 0.55, 0.75, 0.24);
    mb.set(M.THATCH, 0xd0ac54);
    mb.ellipsoid(sx, y + 1.78, sz, 0.17, 0.19, 0.17, 7, 5);
    mb.cone(sx, y + 1.9, sz, 0.36, 0.3, 9);
    K.haystack.add(x1 + 5, z0 + 6, 1);
    K.haystack.add(x1 + 6, z0 + 11, 0.8);
  });
}

// ── a tournament in the meadow ────────────────────────────────────────────
function tournament(S, K, x, z) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const y = g.height(x, z);
  // the tilt barrier
  mb.set(M.TIMBER, 0x7a5634);
  for (let u = -28; u <= 28; u += 3.5) mb.box(x + u, y, z, 0.2, 1.2, 0.2);
  for (const h of [0.65, 1.15]) mb.box(x, y + h, z, 57, 0.14, 0.14);
  for (let u = -28; u < 28; u += 3.5) {
    mb.set(M.FABRIC, (u / 3.5) % 2 ? 0xa82418 : 0xe0d4b0);
    mb.sheet([x + u, y + 0.2, z], [x + u + 3.5, y + 0.2, z], [x + u + 3.5, y + 1.1, z], [x + u, y + 1.1, z]);
  }
  // pavilions
  const tent = (tx, tz, c1) => {
    const ty = g.height(tx, tz);
    mb.set(M.STRIPE, c1);
    mb.cyl(tx, ty, tz, 3.0, 3.0, 2.8, 14, false, false);
    mb.set(M.STRIPE, c1);
    mb.cone(tx, ty + 2.8, tz, 3.3, 2.6, 14);
    mb.set(M.PLAIN, 0x1c1008);
    mb.tri([tx - 0.8, ty, tz + 3.02], [tx + 0.8, ty, tz + 3.02], [tx, ty + 2.2, tz + 3.02]);
    banner(mb, tx, ty + 5.3, tz, 1.8, c1, 0xd8a830, 0.55);
  };
  const colors = [0xa82418, 0x2c4a8a, 0x3a6a34, 0xc89830, 0x6a2a60];
  for (let i = 0; i < 6; i++) tent(x - 34 + i * 13.6, z - 31 - (i % 2) * 3, colors[i % 5]);
  tent(x - 40, z + 12, 0xa82418);
  tent(x + 40, z + 12, 0x2c4a8a);
  // the stand under an awning
  mb.set(M.TIMBER, 0x6a4a2c);
  for (let row = 0; row < 4; row++) mb.box(x, y + row * 0.55, z + 14 + row * 1.1, 34, 0.55 + 0.01, 1.1);
  for (let u = -17; u <= 17; u += 8.5) mb.box(x + u, y, z + 18.4, 0.22, 5.4, 0.22);
  for (let u = -17; u < 17; u += 4.25) {
    mb.set(M.FABRIC, (u / 4.25) % 2 ? 0xa82418 : 0xe8dcc0, 0, 0, 0.04);
    mb.sheet([x + u, y + 4.6, z + 13], [x + u + 4.25, y + 4.6, z + 13], [x + u + 4.25, y + 5.4, z + 18.6], [x + u, y + 5.4, z + 18.6], [[0, 0], [4, 0], [4, 5], [0, 5]]);
  }
  for (let row = 0; row < 4; row++)
    for (let u = -16; u <= 16; u += 1.05) if (r() < 0.85) (r() < 0.3 ? P_.talkW : P_.sit).place(x + u + r.range(-0.2, 0.2), z + 14 + row * 1.1, PI / 2, 1, y + 0.55 * (row + 1) - (r() < 0.3 ? 0 : 0.42));
  for (let i = 0; i < 80; i++) {
    const px = x + r.range(-46, 46), pz = z + (r() < 0.5 ? r.range(9, 12) : r.range(-15, -8));
    [P_.talk, P_.talkW, P_.stand][i % 3].place(px, pz, pz > z ? PI / 2 : -PI / 2, 1);
  }
  // two knights riding the lists, and others waiting
  const horse = new Creature(S, 'mDestrier', quadruped(BEASTS.horse), quadWalk(2.6, 0.62), { lods: 'beast', scale: 0.7, belly: 0.9 });
  for (const [side, dir] of [[-2.2, 1], [2.2, -1]]) {
    const pts = dir > 0 ? [[-34, side], [34, side], [36, side * 2.6], [-36, side * 2.6], [-34, side]] : [[34, side], [-34, side], [-36, side * 2.6], [36, side * 2.6], [34, side]];
    const ground = pts.map(([u, v]) => [x + u, y + 0.02, z + v]);
    const dense = [], high = [];
    for (let i = 0; i < ground.length - 1; i++)
      for (let k = 0; k < 8; k++) {
        const p = [lerp(ground[i][0], ground[i + 1][0], k / 8), y + 0.02, lerp(ground[i][2], ground[i + 1][2], k / 8)];
        dense.push(p);
        high.push([p[0], y + 0.88, p[2]]);
      }
    const a = S.paths.addLane(dense, 0), b = S.paths.addLane(high, 0);
    // timed so the two charges meet at the middle of the lists as the camera
    // gets there, t = 41.4 s,
    // with a second pair half a lap behind
    const L = S.paths.length(a);
    for (const half of [0, 0.5]) {
      const o = { speed: 7.5, jitter: 0, spread: 0, scaleVar: 0, gap: 1, start: (((30 - 7.5 * 41.4 + half * L) % L) + L) % L };
      horse.walk(a, 1, o);
      P_.rider.walk(b, 1, o);
      // caparison and couched lance ride with the pair
      const [house, trim] = (dir > 0) === (half === 0) ? [0xa82418, 0xe8b830] : [0x1c3c8a, 0xe8e0d0];
      fleet(S, `caparison${dir}${half}`, (m) => {
        caparison(m, house, trim);
        // war saddle with high bow and cantle, and the rider's armoured legs
        // reaching down outside the housing to the stirrups
        m.set(M.TIMBER, 0x4a2a18);
        m.beam([-0.3, 1.76, 0], [0.36, 1.76, 0], 0.17, 0.17);
        m.beam([-0.31, 1.74, 0], [-0.36, 2.02, 0], 0.26, 0.16);
        m.beam([0.36, 1.74, 0], [0.42, 1.98, 0], 0.2, 0.09);
        for (const s of [-1, 1]) {
          m.set(M.IRON, 0xb4bac2);
          m.beam([-0.02, 1.84, s * 0.14], [0.3, 1.63, s * 0.43], 0.15, 0.11);
          m.beam([0.3, 1.63, s * 0.43], [0.2, 1.16, s * 0.48], 0.11, 0.08);
          m.beam([0.18, 1.14, s * 0.48], [0.36, 1.11, s * 0.48], 0.09, 0.06);
          m.set(M.TIMBER, 0x3a2012);
          m.beam([0.08, 1.74, s * 0.4], [0.21, 1.12, s * 0.5], 0.035, 0.035);
        }
        // couched lance with its vamplate and pennon
        m.set(M.TIMBER, 0xd8c8a8);
        m.beam([-0.35, 1.98, 0.34], [1.1, 2.035, 0.318], 0.075, 0.095);
        m.beam([1.1, 2.035, 0.318], [3.3, 2.12, 0.28], 0.07, 0.038);
        m.set(M.IRON, 0x9aa0a8);
        m.beam([0.5, 2.012, 0.327], [0.62, 2.017, 0.325], 0.24, 0.1);
        m.beam([3.3, 2.12, 0.28], [3.62, 2.135, 0.278], 0.055, 0.005);
        m.set(M.FABRIC, trim, 0, 0, 0);
        m.sheet([2.72, 2.1, 0.29], [2.42, 1.9, 0.29], [2.62, 1.78, 0.29], [3.18, 2.115, 0.285]);
        // heater shield on the bridle arm: field, rim and a pale cross
        const shield = (z, grow, color) => {
          m.set(M.PAINT, color);
          const cx = 0.1, pts = [[-0.19, 2.13], [0.0, 2.15], [0.19, 2.13], [0.185, 1.93], [0.12, 1.76], [0.0, 1.62], [-0.12, 1.76], [-0.185, 1.93]];
          const P = pts.map(([u, v]) => [cx + u * grow, 1.9 + (v - 1.9) * grow, z]);
          for (let k = 1; k < P.length - 1; k++) m.sheet(P[0], P[k], P[k + 1], P[k + 1]);
        };
        shield(-0.37, 1.1, trim);
        shield(-0.388, 1, house);
        shield(-0.352, 1, house);
        m.set(M.PAINT, trim);
        for (const z of [-0.396, -0.344]) {
          m.sheet([0.075, 1.68, z], [0.125, 1.68, z], [0.125, 2.11, z], [0.075, 2.11, z]);
          m.sheet([-0.07, 1.93, z], [0.27, 1.93, z], [0.27, 1.985, z], [-0.07, 1.985, z]);
        }
        // plume on the helm
        m.set(M.FABRIC, house, 0, 0, 0);
        for (let k = 0; k < 7; k++) {
          const a0 = -0.5 + k * 0.17;
          m.sheet([0.02 - k * 0.012, 2.58, -0.03 + a0 * 0.05], [-0.06 - k * 0.045, 2.78 - k * 0.028, a0 * 0.2], [-0.16 - k * 0.05, 2.7 - k * 0.04, a0 * 0.18], [-0.04 - k * 0.012, 2.57, a0 * 0.05]);
        }
      }, { path: a, count: 1, speed: o.speed, start: o.start, gap: 1, ranges: [[0, 0, 600, 700]] });
    }
  }
  for (const [u, v] of [[-30, 7], [-26, 8], [30, -7], [26, -8]]) {
    horse.walk(loop(S, x + u, z + v, 1.4, 0.9, { n: 8 }), 1, { speed: 0.5 });
    P_.stand.place(x + u + 1.8, z + v, PI, 1);
  }
  for (let i = 0; i < 5; i++) {
    P_.guard.place(x - 20 + i * 10, z - 9, -PI / 2, 1);
  }
}

// a destrier's housing: cloth draped over back and flanks, falling in folds to
// a dagged hem, two house colours quartered, open at the neck
function caparison(m, house, trim) {
  // x, spine height, half width, hem height
  const st = [[-1.04, 1.4, 0.19, 0.86], [-0.9, 1.6, 0.3, 0.74], [-0.58, 1.69, 0.37, 0.7], [-0.22, 1.69, 0.38, 0.68], [0.18, 1.71, 0.38, 0.68], [0.54, 1.73, 0.35, 0.7], [0.82, 1.62, 0.29, 0.76], [0.97, 1.4, 0.17, 0.88]];
  const SUB = 4;
  const rows = [];
  for (let i = 0; i < st.length - 1; i++)
    for (let k = 0; k < SUB; k++) rows.push(st[i].map((v, c) => lerp(v, st[i + 1][c], k / SUB)));
  rows.push(st[st.length - 1]);
  // cross-section from one hem over the spine to the other, rippled with folds
  const section = ([x, top, w, hem], n) => {
    const fold = Math.sin(n * 1.65) * 0.045;
    const half = (s) => [[x, hem, s * (w + 0.075 + fold)], [x, lerp(hem, 1.18, 0.6), s * (w + 0.05 + fold * 0.55)], [x, 1.3, s * (w + 0.015)], [x, 1.5, s * w * 0.88], [x, top - 0.045, s * w * 0.55]];
    return [...half(-1), [x, top + 0.012, 0], ...half(1).reverse()];
  };
  const S_ = rows.map(section);
  for (let n = 0; n < rows.length - 1; n++) {
    const a = S_[n], b = S_[n + 1];
    const fore = rows[n][0] > -0.05;
    for (let k = 0; k < a.length - 1; k++) {
      const left = k < 5;
      m.set(M.FABRIC, fore === left ? house : trim, 0, 0, 0);
      m.sheet(a[k], b[k], b[k + 1], a[k + 1]);
    }
    // dags along both hems
    for (const [k, color] of [[0, fore ? house : trim], [a.length - 1, fore ? trim : house]]) {
      m.set(M.FABRIC, color, 0, 0, 0);
      const p = a[k], q = b[k];
      const tip = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.09, (p[2] + q[2]) / 2 * 1.02];
      m.sheet(p, q, tip, tip);
    }
  }
}

// ── cottages, a windmill, shepherds, carts on the roads ───────────────────
function countryside(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  for (const [x, z] of [[-430, 82], [-404, 128], [-458, 135], [-398, 62], [292, 150], [330, 196], [278, 118], [-300, 380], [-340, 420], [-262, 410], [60, 430], [-40, 470], [20, 645], [-150, 500], [320, 560], [-520, 410], [-640, 380], [500, 130], [560, 215], [-740, 100], [-800, 140], [370, 640], [-200, -60], [170, -50], [-720, 300], [450, 560]]) {
    for (let k = 0; k < 2; k++) {
      const px = x + k * r.range(11, 15), pz = z + r.range(-8, 8);
      const yaw = Math.round(r() * 4) * (PI / 2) + r.range(-0.3, 0.3);
      if (!g.freeRect(px, pz, 5.5, 4.5, yaw, OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.KEEP | OCC.FIELD) || riverDist(px, pz).edge < 12) continue;
      const h = house(S, K, px, pz, yaw, r.range(7, 10), r.range(5.5, 6.5), { floors: 1, thatch: true, gableFront: false, smoke: r() < 0.55 });
      P_.work.place(...h.W(r.range(-3, 3), 6), r() * TAU, 1);
      K.logpile.add(...h.W(-6, 0), 1);
      if (r() < 0.6) washing(S, ...h.W(-4, 7), ...h.W(3, 8));
      if (r() < 0.5) K.haystack.add(...h.W(7, 2), 0.9);
      for (let i = 0; i < 18; i++) S.flora.add('greens', ...h.W(r.range(-3.5, 3.5), -r.range(4.5, 8)), r.range(0.7, 1));
      if (r() < 0.6) S.flora.add('apple', ...h.W(r.range(5, 9), r.range(-6, 6)), r.range(0.7, 1));
      P_.child.walk(loop(S, ...h.W(0, 8), 5, 3, { n: 8 }), 1, { speed: 2.0, scale: 0.6 });
    }
  }
  // post mill on the rise
  const mx = 352, mz = -58;
  const my = g.height(mx, mz);
  mb.set(M.TIMBER, 0x4a3422);
  mb.cyl(mx, my - 0.3, mz, 0.55, 0.5, 4.6, 8, true, false);
  for (const [dx, dz] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) mb.beam([mx + dx, my, mz + dz], [mx, my + 3.4, mz], 0.35);
  mb.set(M.TIMBER, 0x8a6a46, 0, 22);
  mb.box(mx, my + 4.3, mz, 5, 6.4, 5.6);
  mb.set(M.SLATE, 0x5a4c40);
  mb.push(mx, 0, mz, PI / 2);
  mb.gable(0, my + 10.7, 0, 5.6, 5, 2.4, 0.35, [M.TIMBER, 0x8a6a46]);
  mb.pop();
  mb.set(M.TIMBER, 0x6a4c30);
  mb.beam([mx, my + 0.2, mz - 8], [mx, my + 5, mz - 2.8], 0.28);
  mover(S, (m) => {
    for (let k = 0; k < 4; k++) {
      m.push(0, 0, 0, 0, 0, (k / 4) * TAU);
      m.set(M.TIMBER, 0x5a3c22);
      m.box(0, 0, 0, 0.26, 8.4, 0.18);
      for (let i = 0; i < 9; i++) m.box(0.8, 1.6 + i * 0.78, 0, 1.5, 0.07, 0.06);
      m.box(1.55, 1.6, 0, 0.07, 6.35, 0.06);
      m.set(M.FABRIC, 0xd8ccb0, 0, 0, 0);
      m.sheet([0.15, 2.2, -0.03], [1.45, 2.2, -0.03], [1.45, 7.6, -0.03], [0.15, 7.6, -0.03]);
      m.pop();
    }
    m.set(M.IRON, 0x2c2824);
    m.beam([0, 0, -0.9], [0, 0, 0.35], 0.4);
  }, (group, time) => {
    group.position.set(mx, my + 8.6, mz + 3.4);
    group.rotation.set(0, 0, time * 0.55);
  }, { at: [mx, my + 8.6, mz + 3.4], radius: 10, far: 2200 });
  P_.porter.place(mx + 3, mz + 4, 1.2, 1);
  for (let i = 0; i < 6; i++) K.sack.add(mx - 3 - (i % 3) * 0.6, mz + 2 + Math.floor(i / 3) * 0.6, 1.2);
  g.markCircle(mx, mz, 10, OCC.BUILD);

  // sheep on the downs with shepherds
  const sheepG = new Creature(S, 'mSheepG', quadruped(BEASTS.sheep), quadGraze(-1.0), { lods: 'small', scale: 0.25 });
  const sheepW = new Creature(S, 'mSheepW', quadruped(BEASTS.sheep), quadWalk(0.8, 0.45), { lods: 'small', scale: 0.25 });
  const cow = new Creature(S, 'mCowG', quadruped(BEASTS.cow), quadGraze(-0.9), { lods: 'beast', scale: 0.7, belly: 0.9, pattern: 0xd8cfc0, stripes: 0.4 });
  for (const [x, z] of [[-540, -40], [-780, 330], [420, 470], [-250, -80], [250, -80], [620, 90], [-460, 460], [120, 840]]) {
    for (let i = 0; i < 34; i++) {
      const px = x + r.range(-26, 26), pz = z + r.range(-18, 18);
      if (g.free(px, pz, OCC.WATER | OCC.BUILD | OCC.ROAD | OCC.FIELD | OCC.KEEP)) sheepG.place(px, pz, r() * TAU, r.range(0.8, 1.1));
    }
    sheepW.walk(loop(S, x, z, 28, 20), 8, { speed: 0.5, spread: 2.4 });
    P_.stand.place(x + 16, z + 14, r() * TAU, 1);
  }
  for (let i = 0; i < 30; i++) {
    const x = -500 + r.range(-90, 60), z = 150 + r.range(-20, 18);
    if (g.free(x, z, OCC.WATER | OCC.BUILD | OCC.ROAD | OCC.FIELD | OCC.KEEP) && riverDist(x, z).edge > 5) cow.place(x, z, r() * TAU);
  }
  // carts, riders and walkers on the roads
  const horse = new Creature(S, 'mRoadHorse', quadruped(BEASTS.horse), quadWalk(2.0, 0.42), { lods: 'beast', scale: 0.65, belly: 0.9 });
  const ox = new Creature(S, 'mRoadOx', quadruped(BEASTS.ox), quadWalk(1.7, 0.32), { lods: 'beast', scale: 0.8, belly: 0.9 });
  ROADS.slice(0, 4).forEach((road, ri) => {
    const id = lane(S, road, 1.5);
    const len = S.paths.length(id);
    P_.man.walk(id, Math.round(len / 55), { speed: 1.15, spread: 0.7 });
    P_.woman.walk(id, Math.round(len / 90), { speed: 1.0, spread: 0.7 });
    P_.porter.walk(id, Math.round(len / 110), { speed: 0.9, spread: 0.6 });
    const carts = ri < 2 ? 4 : 2;
    for (let k = 0; k < carts; k++) {
      const s0 = ((k + r() * 0.5) / carts) * len;
      fleet(S, 'mWain', wain, { path: id, count: 1, start: s0, speed: 0.9, ranges: [[0, 0, 160, 200], [200, 200, 700, 800]] });
      const o = { speed: 0.9, jitter: 0, spread: 0, scaleVar: 0.02, gap: 1, start: s0 + 3.4 };
      if (k % 2) { ox.walk(id, 1, { ...o, lateral: 0.45 }); ox.walk(id, 1, { ...o, lateral: -0.45 }); }
      else horse.walk(id, 1, o);
      P_.man2.walk(id, 1, { ...o, start: s0 + 2.0, lateral: 1.5 });
    }
    horse.walk(id, 3, { speed: 2.4, spread: 0.4 });
  });
  // wayside crosses and a gibbet
  mb.set(M.ASHLAR, 0xc8bca0);
  for (const [x, z] of [[-700, 124], [-430, 114], [330, 182], [-330, 372]]) {
    const y = g.height(x, z + 5);
    mb.box(x, y - 0.1, z + 5, 1.1, 0.4, 1.1);
    mb.box(x, y + 0.3, z + 5, 0.24, 2.2, 0.24);
    mb.box(x, y + 1.9, z + 5, 1.0, 0.22, 0.2);
  }
}

// ── boats, anglers, washerwomen ───────────────────────────────────────────
function riverLife(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const a = new THREE.Vector3(), t = new THREE.Vector3();
  const pts = [];
  const sA = RIVER.nearest(560, 410).s, sB = RIVER.nearest(-40, 410).s;
  for (let s = sA; s <= sB; s += 14) {
    RIVER.at(s, a);
    pts.push([a.x, 0, a.z]);
  }
  const water = S.paths.addLane(pts, 12);
  const deck = S.paths.addLane(pts.map((p) => [p[0], 0.45, p[2]]), 12);
  const len = S.paths.length(water);
  const barge = (m, l) => {
    const n = l ? 6 : 14;
    const hull = (u) => 1.6 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 3)), 0.6);
    for (let i = 0; i < n; i++) {
      const u0 = (i / n) * 2 - 1, u1 = ((i + 1) / n) * 2 - 1;
      const x0 = u0 * 5.5, x1 = u1 * 5.5, w0 = hull(u0), w1 = hull(u1);
      const h0 = 0.7 + Math.pow(Math.abs(u0), 3) * 0.7, h1 = 0.7 + Math.pow(Math.abs(u1), 3) * 0.7;
      m.set(M.TIMBER, 0x5c3c22);
      m.quad([x0, -0.3, w0 * 0.7], [x1, -0.3, w1 * 0.7], [x1, h1, w1], [x0, h0, w0]);
      m.quad([x1, -0.3, -w1 * 0.7], [x0, -0.3, -w0 * 0.7], [x0, h0, -w0], [x1, h1, -w1]);
      m.set(M.TIMBER, 0x8a6a40);
      m.quad([x0, 0.2, w0 * 0.9], [x1, 0.2, w1 * 0.9], [x1, 0.2, -w1 * 0.9], [x0, 0.2, -w0 * 0.9]);
    }
    m.set(M.TIMBER, 0x7a5430);
    for (let i = 0; i < 5; i++) m.lathe(-2.4 + i * 0.85, ((i % 2) - 0.5) * 0.9, [[0.28, 0.2], [0.36, 0.55], [0.28, 0.95], [0.01, 0.95]], l ? 6 : 10);
    m.set(M.FABRIC, 0xb8a078);
    for (let i = 0; i < 4; i++) m.ellipsoid(2.0 + (i % 2) * 0.55, 0.48 + Math.floor(i / 2) * 0.3, ((i % 2) - 0.5) * 0.4, 0.34, 0.24, 0.42, 8, 5);
  };
  fleet(S, 'mBarge', barge, { path: water, count: 4, start: 10, speed: 1.1 });
  const gap = len / 4;
  P_.rower.walk(deck, 4, { speed: 1.1, jitter: 0, spread: 0, scaleVar: 0.02, start: 5.8, gap });
  P_.stand.walk(deck, 4, { speed: 1.1, jitter: 0, spread: 0, scaleVar: 0.02, start: 13.8, gap });
  for (let i = 0; i < 4; i++)
    S.boats.push((time) => {
      const s = (10 + i * gap + 1.1 * time) % len;
      S.paths.at(water, s, a);
      S.paths.tangent(water, s, t);
      return { x: a.x, z: a.z, heading: Math.atan2(t.z, t.x), strength: 0.6 };
    });
  // washerwomen and anglers on the banks
  for (const [x, z0] of [[-190, 232], [-370, 190], [-100, 330]]) {
    const s = RIVER.nearest(x, z0).s;
    const spots = bank(s - 14, s + 14, 0.4, -1, 4);
    spots.forEach(([px, pz], i) => {
      if (Math.hypot(px - BRIDGE.x, pz - BRIDGE.z) < 18) return;
      RIVER.nearest(px, pz);
      const rs = RIVER.nearest(px, pz);
      const c = RIVER.at(rs.s, a);
      const yaw = Math.atan2(-(c.z - pz), c.x - px);
      (i % 3 === 2 ? P_.stand : P_.kneel).place(px, pz, yaw, 1, Math.max(g.height(px, pz), 0.1));
      if (i % 2) K.crate.add(px + 1.1, pz + 0.3, 0.8);
      if (i % 3 === 0) {
        mb.set(M.FABRIC, 0xe8e4d8);
        mb.box(px + 0.6, g.height(px + 0.6, pz + 0.5), pz + 0.5, 0.5, 0.18, 0.4);
      }
      if (i % 3 === 2) {
        mb.set(M.TIMBER, 0x6a5030);
        mb.beam([px, Math.max(g.height(px, pz), 0.1) + 1.2, pz], [px + (c.x - px) * 0.12, 2.2, pz + (c.z - pz) * 0.12], 0.035);
      }
    });
  }
  // a quay with a few moored boats below the south gate
  const s = RIVER.nearest(36, 430).s;
  const [qx, qz] = bank(s, s + 1, -1, -1, 1)[0];
  RIVER.tangent(s, t);
  const yaw = Math.atan2(-t.z, t.x);
  mb.push(qx, 0, qz, yaw);
  mb.set(M.TIMBER, 0x4c3420);
  for (let i = -8; i <= 8; i++) mb.cyl(i * 2.2, -4, 3.2, 0.2, 0.2, 6.6, 7, true, true);
  mb.set(M.TIMBER, 0x7a5834, 1, 20);
  mb.box(0, 2.4, 1.2, 36, 0.28, 4.4);
  mb.pop();
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  for (let i = 0; i < 26; i++) {
    const u = r.range(-17, 17), v = r.range(-0.6, 2.4);
    const px = qx + c * u + sn * v, pz = qz - sn * u + c * v;
    if (i % 3 === 0) K.barrel.add(px, pz, 1, null, 2.68); else if (i % 3 === 1) K.sack.add(px, pz, 1.2, null, 2.68); else K.crate.add(px, pz, 1, null, 2.68);
  }
  const q = S.paths.addLane([-16, -8, 0, 8, 16].map((u) => [qx + c * u + sn * 1.2, 2.7, qz - sn * u + c * 1.2]), 0.9);
  P_.porter.walk(q, 7, { speed: 0.9, spread: 0.5 });
  g.markCircle(qx, qz, 8, OCC.BUILD);
}

function birds(S) {
  const rook = { span: 0.9, body: 0.42, color: 0x121214, wing: 0x17171b, beak: 0x3c3c40, tail: 0.18, scale: 0.18 };
  const pigeon = { span: 0.62, body: 0.3, color: 0x9a9aa4, wing: 0x7a7a88, beak: 0x30282c, tail: 0.14, scale: 0.15 };
  const swan = { span: 2.0, body: 1.0, color: 0xece8e0, wing: 0xf4f0e8, beak: 0xd87820, tail: 0.2, neck: 0.7, scale: 0.4 };
  const kite = { span: 1.6, body: 0.6, color: 0x5a3018, wing: 0x4a2814, beak: 0xd0a030, tail: 0.4, scale: 0.28 };
  flock(S, 'rook', { model: rook, count: 44, at: [CATH.x + 20, 80, CATH.z], rx: 42, rz: 34, speed: 9, rate: 3.4, amp: 0.8, gap: 1.6, spread: 12 });
  flock(S, 'rook', { model: rook, count: 20, at: [-16, 240, -440], rx: 60, rz: 50, speed: 9, rate: 3.2, amp: 0.7, gap: 4, spread: 9, dir: -1 });
  flock(S, 'pigeonM', { model: pigeon, count: 34, at: [-42, 20, 152], rx: 48, rz: 36, speed: 10, rate: 4.5, amp: 0.8, gap: 1.4, spread: 3 });
  flock(S, 'swanM', { model: swan, count: 5, at: [-380, 16, 200], rx: 90, rz: 30, speed: 11, rate: 2.2, amp: 0.6, gap: 3.5, spread: 1.5 });
  flock(S, 'kiteM', { model: kite, count: 4, at: [-100, 150, 60], rx: 220, rz: 190, speed: 12, rate: 0.8, amp: 0.2, gap: 90, spread: 20 });
}

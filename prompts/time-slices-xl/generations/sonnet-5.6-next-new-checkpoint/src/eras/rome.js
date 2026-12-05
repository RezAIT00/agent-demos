// ───────────────────────────────────────────────────────────────────────────
// AD 100. A marble temple on the hill above a colonnaded forum, an aqueduct on
// tall arches across the river, red-tiled streets, a villa with a mosaic court,
// vineyards, a crowded amphitheatre cut into the bluff, carts, legionaries and
// a rowing galley.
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
import { RIVER, riverDist, HILL, riverHalfWidth } from '../landform.js';
import { Polyline, TAU, PI, clamp, lerp, smoothstep, fbm2, noise2, rng } from '../util.js';
import { onFace, panel, opening, windowRow, column, archRing, archBay, stairs, parapet, crenels } from '../arch.js';
import { rocks, pebbles, route, lane, loop, bank, flock, fire, ribbon, propSet, fleet, mover } from './common.js';

const AMPH = { x: -552, z: 446, a: 30, b: 22, tiers: 13, tw: 2.15, th: 1.42 };
const FORUM = { x0: -22, x1: 118, z0: 88, z1: 186 };
const TOWN = { x0: -205, x1: 332, z0: 16, z1: 296 };
const AQ_X = -262;
const BRIDGE_X = -335;
const VILLAS = [[-70, 600, 0.12], [215, 640, -0.3]];
const ROADS = [
  [[-900, 128], [-700, 118], [-520, 108], [-340, 120], [-205, 116], [40, 116], [330, 116], [430, 150], [560, 168], [760, 150]],
  [[48, 14], [48, 296]],
  [[-335, 120], [-336, 170], [-335, 262], [-352, 300], [-430, 350], [-520, 372], [-552, 382]],
  [[-335, 262], [-200, 400], [-120, 500], [-70, 570]],
  [[-120, 500], [60, 590], [215, 610], [330, 640]],
];
const STREETS = [
  ...[38, 72, 148, 183, 221, 257].map((z) => [[-199, z], [-110, z], [-30, z]]),
  ...[38, 72, 148, 183, 221, 257].map((z) => [[128, z], [220, z], [328, z]]),
  [[-170, 22], [-170, 190]], [[-80, 22], [-80, 280]], [[180, 22], [180, 290]], [[270, 22], [270, 292]],
];
const WAY = [[-18, 16], [-30, -50], [-100, -130], [-74, -182], [66, -232], [56, -280], [6, -312], [0, -348]];

export default {
  label: 'AD 100',
  baseMat: GM.GRASS,
  water: 'clear',
  haze: [0.74, 0.74, 0.74, 0.00011],
  terrain: { rockTint: [1.14, 1.0, 0.84] },

  shape(S) {
    const g = S.ground;
    S.templeY = g.height(0, -420);
    g.flattenCircle(0, -420, 74, S.templeY, 36);
    S.way = g.gradeAlong(WAY, 5.5, 11, 5);
    g.flattenPoly([[FORUM.x0 - 8, FORUM.z0 - 8], [FORUM.x1 + 8, FORUM.z0 - 8], [FORUM.x1 + 8, FORUM.z1 + 8], [FORUM.x0 - 8, FORUM.z1 + 8]], 3.4, 10);
    for (const [x, z] of VILLAS) g.flattenCircle(x, z, 34, g.height(x, z), 14);
    // the amphitheatre: arena floor and the half of the bowl hewn into the bluff
    const A = AMPH;
    S.arenaY = 3.4;
    const out = A.tiers * A.tw;
    g.edit(A.x - A.a - out - 14, A.z - A.b - out - 14, A.x + A.a + out + 14, A.z + A.b + out + 14, (x, z, h) => {
      const re = Math.hypot((x - A.x) / A.a, (z - A.z) / A.b);
      const m = (re - 1) * (A.a + A.b) * 0.5;
      if (m <= 0.5) return S.arenaY;
      if (m < out) {
        const bowl = S.arenaY + 1.2 + (m / A.tw) * A.th - 1.4;
        return z > A.z - 6 ? Math.min(Math.max(bowl, S.arenaY), Math.max(h, S.arenaY)) : S.arenaY;
      }
      if (m < out + 12 && z > A.z) return lerp(Math.max(h, S.arenaY + A.tiers * A.th), h, (m - out) / 12);
      return undefined;
    });

    // paint
    g.paintLine(GM.MUD, RIVER.pts, 16, 0.8);
    g.scatterBlobs(GM.DRY, 420, 6, 28, 0.7, (x, z) => riverDist(x, z).edge > 30);
    g.paintPoly(GM.SOIL, [[TOWN.x0, TOWN.z0], [TOWN.x1, TOWN.z0], [TOWN.x1, 296], [-205, 200]], 0.7);
    g.paintPoly(GM.PAVING, [[FORUM.x0, FORUM.z0], [FORUM.x1, FORUM.z0], [FORUM.x1, FORUM.z1], [FORUM.x0, FORUM.z1]], 1);
    for (const road of ROADS) {
      g.paintLine(GM.SAND, road, 11, 0.8);
      g.paintLine(GM.PAVING, road, 6.4, 1);
      g.markLine(road, 5.5, OCC.ROAD);
    }
    for (const st of STREETS) {
      const pts = st.filter(([x, z]) => riverDist(x, z).edge > 10);
      if (pts.length < 2) continue;
      g.paintLine(GM.COBBLE, pts, 4.4, 1);
      g.markLine(pts, 2.3, OCC.ROAD);
    }
    g.paintLine(GM.PAVING, WAY, 9, 1);
    g.markLine(WAY, 7, OCC.ROAD);
    g.paintPoly(GM.PAVING, [[-62, -480], [62, -480], [62, -352], [-62, -352]], 0.95);
    g.markRect(0, -420, 66, 64, 0, OCC.PLAZA);
    g.markRect((FORUM.x0 + FORUM.x1) / 2, (FORUM.z0 + FORUM.z1) / 2, (FORUM.x1 - FORUM.x0) / 2 + 2, (FORUM.z1 - FORUM.z0) / 2 + 2, 0, OCC.PLAZA);
    for (let m = 0; m <= 1; m += 1) g.markCircle(A.x, A.z, A.a + out + 3, OCC.PLAZA);
    g.paintBlob(GM.SAND, A.x, A.z, A.b + 2, 1);
    g.paintBlob(GM.SAND, A.x, A.z - 40, 26, 0.8);
    // vineyards and olive terraces
    for (const [x0, z0, x1, z1, ang] of VINEYARDS) {
      g.field([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], ang, 7, GM.SOIL);
    }
    for (const [x0, z0, x1, z1, crop] of [[-900, 20, -720, 100, 1], [-700, 20, -540, 92, 1], [-520, -30, -380, 80, 3], [-860, 150, -760, 230, 4], [340, 620, 460, 720, 1], [350, -40, 480, 100, 3], [500, 200, 640, 320, 1], [-660, 560, -520, 660, 4]]) {
      g.field([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.12, crop);
    }
  },

  build(S) {
    const g = S.ground;
    const r = S.rand;
    const F = S.flora;
    const K = kit(S);

    // ── plants ───────────────────────────────────────────────────────────
    F.define('cypress', 'cypress', { h: 15, leaf: 0x6f8c5c });
    F.define('pine', 'umbrella', { h: 12, leaf: 0x7e9a56 });
    F.define('olive', 'olive', { h: 5.2, leaf: 0xb4c4a4 });
    F.define('oak', 'broad', { h: 11, leaf: 0x9ab468 });
    F.define('poplar', 'cypress', { h: 18, leaf: 0xa8c46c });
    F.define('laurel', 'shrub', { h: 2.2, leaf: 0x84a460 });
    F.define('shrubD', 'shrub', { h: 1.0, leaf: 0xa8ac74 });
    F.define('vine', 'vine', { leaf: 0xb4c870 });
    F.define('wheat', 'crop', { h: 1.0, leaf: 0xffdc80 });
    F.define('greens', 'shrub', { h: 0.55, leaf: 0x8cb44c }, { band: 'small' });
    F.define('grass', 'clump', { h: 0.6, cell: LEAF.GRASS, leaf: 0xc8c878, aspect: 0.9, spread: 0.45 }, { cast: false });
    F.define('reed', 'clump', { h: 2.0, cell: LEAF.REED, leaf: 0xc8cc84, aspect: 0.5, spread: 0.8 }, { band: 'mid' });
    F.define('flower', 'flowers', { h: 0.45, leaf: 0xffffff });

    sanctuary(S, K);
    forum(S, K);
    town(S, K);
    baths(S, K, 236, 188);
    aqueduct(S, K);
    bridge(S, K);
    amphitheatre(S, K);
    for (const [x, z, yaw] of VILLAS) villa(S, K, x, z, yaw);
    roads(S, K);
    riverLife(S, K);
    country(S, K);

    const mask = OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.KEEP | OCC.FIELD | OCC.PLAZA;
    const inTown = (x, z) => x > TOWN.x0 && x < TOWN.x1 && z > TOWN.z0 && z < TOWN.z1;
    // cypress avenues along the way up and the villa approaches
    const v = new THREE.Vector3(), t = new THREE.Vector3();
    for (let s = 8; s < S.way.line.length - 4; s += 9) {
      S.way.line.at(s, v);
      S.way.line.tangent(s, t);
      for (const side of [-1, 1]) F.add('cypress', v.x - t.z * 8.2 * side, v.z + t.x * 8.2 * side, r.range(0.55, 0.85));
    }
    for (const road of [ROADS[3], ROADS[4]]) {
      const line = new Polyline(road.map((p) => new THREE.Vector3(p[0], 0, p[1])));
      for (let s = 5; s < line.length; s += 12) {
        line.at(s, v);
        line.tangent(s, t);
        for (const side of [-1, 1]) {
          const x = v.x - t.z * 8 * side, z = v.z + t.x * 8 * side;
          if (g.free(x, z, mask)) F.add(road === ROADS[3] ? 'poplar' : 'cypress', x, z, r.range(0.6, 0.95));
        }
      }
    }
    F.scatter('pine', 420, (x, z) => (!inTown(x, z) && (g.height(x, z) > 8 || fbm2(x / 90, z / 90, 3) > 0.22) ? 0.6 : 0.02), { mask, min: 0.7, max: 1.25 });
    F.scatter('cypress', 500, (x, z) => (g.height(x, z) > 20 && g.height(x, z) < 180 ? 0.5 : inTown(x, z) ? 0.06 : 0.04), { mask, min: 0.5, max: 1.0 });
    F.scatter('olive', 1100, (x, z) => (!inTown(x, z) && fbm2(x / 130 + 6, z / 130, 3) > 0.05 ? 0.7 : 0.02), { mask, min: 0.7, max: 1.2 });
    F.scatter('oak', 520, (x, z) => (!inTown(x, z) && fbm2(x / 160 - 3, z / 160 + 2, 3) > 0.18 ? 0.8 : 0.01), { mask, min: 0.6, max: 1.15 });
    F.scatter('poplar', 220, (x, z) => { const e = riverDist(x, z).edge; return e > 5 && e < 28 ? 0.6 : 0; }, { mask, min: 0.5, max: 0.9, tries: 40 });
    F.scatter('laurel', 800, () => 0.4, { mask });
    F.scatter('shrubD', 2200, (x, z) => (g.height(x, z) > 6 ? 0.6 : 0.2), { mask });
    F.scatter('reed', 1500, (x, z) => { const e = riverDist(x, z).edge; return e > -2 && e < 2.5 ? 0.8 : 0; }, { mask: OCC.KEEP | OCC.BUILD, tries: 120 });
    F.scatter('grass', 6000, (x, z) => clamp(0.3 + fbm2(x / 40, z / 40, 3), 0, 1), { mask, min: 0.6, max: 1.3 });
    F.scatter('flower', 2600, (x, z) => (fbm2(x / 38 + 9, z / 38, 3) > 0.15 ? 0.7 : 0.02), { mask });

    for (const [x0, z0, x1, z1, ang] of VINEYARDS) {
      const alongX = Math.abs(Math.sin(ang)) < 0.5;
      const [a0, a1, b0, b1] = alongX ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
      for (let b = b0 + 1.5; b < b1 - 1; b += 2.7)
        for (let a = a0 + 1.7; a < a1 - 1.5; a += 3.0) {
          const x = alongX ? a : b, z = alongX ? b : a;
          if (g.free(x, z, OCC.BUILD | OCC.ROAD | OCC.WATER | OCC.KEEP)) F.add('vine', x, z, 1, alongX ? 0 : PI / 2);
        }
    }
    for (const [x0, z0, x1, z1, name] of [[-900, 20, -720, 100, 'wheat'], [-700, 20, -540, 92, 'wheat'], [340, 620, 460, 720, 'wheat'], [500, 200, 640, 320, 'wheat'], [-520, -30, -380, 80, 'greens'], [350, -40, 480, 100, 'greens']]) {
      for (let x = x0 + 1; x < x1; x += 1.8)
        for (let z = z0 + 1; z < z1; z += 1.8) if (g.free(x, z, OCC.BUILD | OCC.ROAD | OCC.WATER)) F.add(name, x + r.range(-0.3, 0.3), z + r.range(-0.3, 0.3), r.range(0.85, 1.1));
    }

    const st = rocks(S, 'stone', 0x9c9078);
    st.scatter(800, (x, z) => (g.height(x, z) > 20 ? 0.6 : 0.05), { min: 0.3, max: 2.0, sink: 0.2, mask });
    pebbles(S, 'pebble', 0x9a9286).scatter(1500, (x, z) => { const e = riverDist(x, z).edge; return e > -1 && e < 8 ? 1 : 0.04; }, { mask: OCC.KEEP | OCC.BUILD, tries: 14 });

    groundCover(
      S,
      [
        { cell: LEAF.GRASS, width: 0.5, height: 0.34, color: 0xb8bc60, sway: 1.0 },
        { cell: LEAF.GRASS, width: 0.45, height: 0.45, color: 0xd8c470, sway: 1.0 },
        { cell: LEAF.FLOWER, width: 0.42, height: 0.32, color: 0xe8e0b8, sway: 0.8 },
        { cell: LEAF.SMALL, width: 0.45, height: 0.22, color: 0x90a450, sway: 0.4 },
      ],
      (x, z) => {
        if (!g.free(x, z, OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.PLAZA | OCC.FIELD)) return null;
        if (riverDist(x, z).edge < 1.5) return null;
        const n = fbm2(x / 23, z / 23 + 4, 3);
        const town = inTown(x, z) ? 0.2 : 1;
        return [clamp(0.45 + n * 1.2, 0.03, 0.85) * town, n > 0.2 ? 2 : fbm2(x / 60, z / 60, 2) > 0.05 ? 1 : n < -0.12 ? 3 : 0, 0.5 + n, 0.5 + fbm2(x / 51, z / 51, 2)];
      },
    );
  },
};

const VINEYARDS = [
  [150, -150, 300, -40, 0], [-270, -120, -150, 6, PI / 2], [30, 660, 170, 760, 0], [-240, 640, -110, 730, PI / 2], [360, 130, 480, 100 + 150, 0], [-560, 20, -540, 92, 0],
];

// ── shared people and props ───────────────────────────────────────────────
function kit(S) {
  const amphora = propSet(S, 'amphora', (mb, l, v) => {
    const seg = l ? 6 : 12;
    mb.set(M.POTTERY, [0xb86a40, 0xc88458, 0xa65c36][v]);
    mb.lathe(0, 0, l ? [[0.04, 0], [0.2, 0.35], [0.19, 0.68], [0.06, 0.86], [0.09, 1.02]] : [[0.03, 0], [0.07, 0.04], [0.17, 0.2], [0.22, 0.45], [0.2, 0.66], [0.09, 0.8], [0.065, 0.93], [0.1, 0.99], [0.06, 1.0]], seg);
    if (!l) for (const s of [-1, 1]) mb.tube([[s * 0.07, 0.93, 0], [s * 0.2, 0.9, 0], [s * 0.19, 0.7, 0]], 0.022, 5, false);
  }, { variants: 3, bands: [[0, 0, 55, 70], [55, 70, 170, 210]], cell: 96 });
  const basket = propSet(S, 'basketR', (mb, l, v) => {
    const seg = l ? 6 : 12;
    mb.set(M.THATCH, 0xa8854c);
    mb.cyl(0, 0, 0, 0.27, 0.36, 0.34, seg, false, true);
    mb.set(M.SOIL, [0xd8b040, 0x5a1838, 0x88a838][v]);
    mb.dome(0, 0.31, 0, 0.34, 0.16, seg, 3);
  }, { variants: 3, bands: [[0, 0, 50, 62], [50, 62, 150, 190]], cell: 96 });
  const barrel = propSet(S, 'barrel', (mb, l) => {
    const seg = l ? 7 : 14;
    mb.set(M.TIMBER, 0x7a5430);
    mb.lathe(0, 0, [[0.32, 0], [0.42, 0.28], [0.44, 0.5], [0.42, 0.72], [0.32, 1.0], [0.01, 1.0]], seg);
    if (!l) {
      mb.set(M.IRON, 0x3a3632);
      for (const [y, rr] of [[0.14, 0.375], [0.86, 0.375], [0.5, 0.448]]) mb.lathe(0, 0, [[rr, y - 0.03], [rr + 0.012, y], [rr, y + 0.03]], seg);
    }
  }, { variants: 1, bands: [[0, 0, 55, 70], [55, 70, 160, 200]], cell: 96 });

  const skin = [0xd09a74, 0xb88058, 0x9a6844, 0xe0b090];
  const pal = palette({ a: [0xe6dfd0, 0xa02c1c, 0x8a6a44, 0x2c4a74, 0xc89c48, 0x5a6c3c, 0xd8cbb0, 0x7a3060], b: [0xeee8dc, 0x8a2418, 0xc8b490, 0x34304a], skin, hair: [0x1a100a, 0x3a2414, 0x100c0a, 0x5a3c1c] });
  const army = palette({ a: [0x9a1c14], b: [0x8a1810], skin, hair: [0x2a1a10] });
  const mk = (name, look, anim, p = pal) => new Creature(S, name, human(look), ANIM[anim], { lods: 'person', pal: p });
  const people = {
    toga: mk('toga', { torso: 'robe', hat: 'hair', cape: false }, 'walk'),
    tunic: mk('tunic', { torso: 'tunic', hat: 'hair' }, 'walk'),
    woman: mk('stola', { torso: 'dress', hat: 'long' }, 'walk'),
    porter: mk('porter', { torso: 'tunic', hat: 'hair', hold: 'sack' }, 'walk'),
    carry: mk('carryR', { torso: 'dress', hat: 'headcloth', hold: 'basket' }, 'carry'),
    talk: mk('talkT', { torso: 'robe', hat: 'hair' }, 'talk'),
    talkW: mk('talkW', { torso: 'dress', hat: 'long' }, 'talk'),
    stand: mk('standT', { torso: 'tunic', hat: 'wide' }, 'stand'),
    sit: mk('sitT', { torso: 'tunic', hat: 'hair' }, 'sit'),
    sitW: mk('sitS', { torso: 'dress', hat: 'long' }, 'sit'),
    sitG: mk('sitG', { torso: 'robe', hat: 'hair' }, 'sit'),
    cheer: mk('cheer', { torso: 'tunic', hat: 'hair' }, 'cheer'),
    work: mk('workR', { torso: 'bare', hat: 'hair', hold: 'tool' }, 'work'),
    kneel: mk('kneelR', { torso: 'tunic', hat: 'hair' }, 'kneel'),
    child: mk('childR', { torso: 'tunic', hat: 'hair' }, 'run'),
    legion: mk('legion', { torso: 'armor', hat: 'helmet', hold: 'shield', cape: false, legs: 'skin' }, 'walk', army),
    centurion: mk('centurion', { torso: 'armor', hat: 'crest', hold: 'spear', cape: true }, 'spearwalk', army),
    sentry: mk('sentry', { torso: 'armor', hat: 'helmet', hold: 'spear', cape: true }, 'stand', army),
    gladiator: mk('gladiator', { torso: 'bare', hat: 'helmet', hold: 'shield' }, 'hammer'),
    rower: mk('rower', { torso: 'bare', hat: 'hair' }, 'row'),
  };
  return { amphora, basket, barrel, people, pal };
}

// ── a peripteral temple on a podium, front toward +z ──────────────────────
function temple(mb, x, y, z, { nx = 8, nz = 15, gap = 4.3, colH = 17, r = 0.85, podium = 4.5, roofColor = 0xb4502c } = {}) {
  const w = (nx - 1) * gap, d = (nz - 1) * gap;
  const marble = 0xe9e2d4;
  mb.set(M.MARBLE, 0xd8d0c0, 1);
  mb.box(x, y - 0.5, z, w + 7, podium * 0.12 + 0.5, d + 7);
  mb.set(M.ASHLAR, 0xd4c8b0);
  mb.box(x, y + podium * 0.1, z, w + 5, podium * 0.8, d + 5);
  mb.set(M.MARBLE, marble, 1);
  mb.box(x, y + podium * 0.9, z, w + 6, podium * 0.1, d + 6);
  // front stair between two plinths
  stairs(mb, x, y, z + d / 2 + 3 + podium * 1.45, w * 0.62, podium, podium * 1.45, { step: 0.28 });
  for (const s of [-1, 1]) {
    mb.set(M.ASHLAR, 0xd4c8b0);
    mb.box(x + s * (w * 0.31 + 1.4), y - 0.2, z + d / 2 + 3 + podium * 0.7, 2.6, podium + 0.2, podium * 1.4);
  }
  const yb = y + podium;
  const col = (cx, cz) => column(mb, cx, yb, cz, r, colH, { color: 0xefe9dc, order: 2 });
  for (let i = 0; i < nx; i++) {
    col(x - w / 2 + i * gap, z + d / 2);
    col(x - w / 2 + i * gap, z - d / 2);
    if (i > 0 && i < nx - 1) col(x - w / 2 + i * gap, z + d / 2 - gap);
  }
  for (let i = 1; i < nz - 1; i++) {
    col(x - w / 2, z - d / 2 + i * gap);
    col(x + w / 2, z - d / 2 + i * gap);
  }
  // cella with tall bronze doors
  mb.set(M.ASHLAR, 0xe4dccb);
  const cw = w - gap * 2.1, cd = d - gap * 3.6, cz = z - gap * 0.8;
  mb.box(x, yb, cz, cw, colH, cd);
  mb.set(M.BRONZE, 0x7a5a30, 1);
  mb.box(x, yb, cz + cd / 2 + 0.1, 3.8, colH * 0.62, 0.25);
  mb.set(M.GOLD, 0xd8a838);
  mb.box(x, yb + colH * 0.62, cz + cd / 2 + 0.15, 5.0, 0.7, 0.45);
  for (const s of [-1, 1]) mb.box(x + s * 2.25, yb, cz + cd / 2 + 0.15, 0.5, colH * 0.62, 0.4);
  // entablature: architrave, painted frieze, dentil cornice
  const top = yb + colH;
  const W = w + r * 3, D = d + r * 3;
  mb.set(M.MARBLE, marble);
  mb.box(x, top, z, W, 1.1, D);
  mb.set(M.PLASTER, 0xa8402c);
  mb.box(x, top + 1.1, z, W - 0.15, 1.05, D - 0.15);
  mb.set(M.MARBLE, marble);
  mb.box(x, top + 2.15, z, W + 1.2, 0.55, D + 1.2);
  mb.detail(2);
  for (let i = 0; i <= nx * 3 - 3; i++) {
    const fx = x - w / 2 + (i * gap) / 3;
    for (const s of [-1, 1]) {
      mb.set(M.MARBLE, 0xe4dccc);
      mb.box(fx, top + 1.15, z + (s * D) / 2, 0.5, 0.95, 0.16);
      mb.set(M.GOLD, 0xd0a040);
      mb.box(fx + gap / 6, top + 1.3, z + (s * D) / 2, 0.34, 0.6, 0.1);
    }
  }
  mb.set(M.MARBLE, marble);
  for (let fx = -W / 2; fx <= W / 2; fx += 0.7) for (const s of [-1, 1]) mb.box(x + fx, top + 1.95, z + s * (D / 2 + 0.38), 0.34, 0.22, 0.34);
  for (let fz = -D / 2; fz <= D / 2; fz += 0.7) for (const s of [-1, 1]) mb.box(x + s * (W / 2 + 0.38), top + 1.95, z + fz, 0.34, 0.22, 0.34);
  mb.detail(0);
  // roof and pediments
  const ye = top + 2.7;
  const rise = W * 0.17;
  const hw = W / 2 + 0.7, hd = D / 2 + 0.9;
  mb.set(M.TILE, roofColor);
  mb.quad([x - hw, ye, z - hd], [x - hw, ye, z + hd], [x, ye + rise, z + hd], [x, ye + rise, z - hd]);
  mb.quad([x + hw, ye, z + hd], [x + hw, ye, z - hd], [x, ye + rise, z - hd], [x, ye + rise, z + hd]);
  for (const s of [-1, 1]) {
    const zf = z + s * (D / 2 - 0.35);
    mb.set(M.PLASTER, 0x35567c);
    mb.tri([x - (W / 2) * s, ye, zf], [x + (W / 2) * s, ye, zf], [x, ye + rise - 0.15, zf]);
    // raking cornices
    mb.set(M.MARBLE, marble);
    mb.beam([x - hw, ye + 0.15, z + s * (D / 2 + 0.2)], [x, ye + rise + 0.15, z + s * (D / 2 + 0.2)], 0.55, 1.3);
    mb.beam([x + hw, ye + 0.15, z + s * (D / 2 + 0.2)], [x, ye + rise + 0.15, z + s * (D / 2 + 0.2)], 0.55, 1.3);
    // the gods in the pediment
    for (let i = -5; i <= 5; i++) {
      const fx = x + i * (W / 13);
      const h = (1 - Math.abs(i) / 6.2) * rise * 0.66;
      const recline = Math.abs(i) > 3;
      mb.set(M.MARBLE, i === 0 ? 0xf6f0e4 : 0xe8e0d0);
      const zz = zf + s * 0.35;
      if (recline) {
        mb.tube([[fx - 0.9, ye + 0.35, zz], [fx, ye + 0.5, zz], [fx + 0.5 * Math.sign(-i), ye + 0.5 + h * 0.5, zz]], 0.3, 7, true);
      } else {
        mb.tube([[fx, ye + 0.1, zz], [fx, ye + h * 0.55, zz]], (u) => 0.5 - u * 0.2, 8, true);
        mb.tube([[fx, ye + h * 0.55, zz], [fx, ye + h * 0.8, zz]], 0.3, 7, true);
        mb.ellipsoid(fx, ye + h * 0.92, zz, 0.24, 0.3, 0.24, 8, 6);
        mb.tube([[fx - 0.3, ye + h * 0.72, zz], [fx - 0.85, ye + h * (i % 2 ? 0.95 : 0.55), zz]], 0.12, 5, true);
        mb.tube([[fx + 0.3, ye + h * 0.72, zz], [fx + 0.75, ye + h * 0.48, zz + s * 0.2]], 0.12, 5, true);
      }
    }
    // gilded acroteria
    mb.set(M.GOLD, 0xe0b040);
    for (const [ax, ay] of [[-hw + 0.4, ye + 0.4], [hw - 0.4, ye + 0.4], [0, ye + rise + 0.45]]) {
      mb.lathe(x + ax, z + s * (D / 2 + 0.2), [[0.55, ay], [0.18, ay + 0.5], [0.45, ay + 1.0], [0.12, ay + 1.5], [0.3, ay + 1.9], [0.02, ay + 2.5]], 10);
    }
  }
  return { W, D, floor: yb, top: ye + rise };
}

// a figure in marble or bronze on a pedestal
function statue(mb, x, y, z, yaw, { mat = M.BRONZE, color = 0x6a5030, h = 2.4, plinth = 2.2 } = {}) {
  mb.push(x, y, z, yaw);
  mb.set(M.MARBLE, 0xd8d0c0, 1);
  mb.box(0, 0, 0, 1.6, 0.3, 1.6);
  mb.box(0, 0.3, 0, 1.1, plinth - 0.5, 1.1);
  mb.box(0, plinth - 0.2, 0, 1.4, 0.2, 1.4);
  mb.set(mat, color, 1);
  const s = h / 2;
  mb.push(0, plinth, 0, 0, 0, 0, s);
  for (const side of [-1, 1]) mb.tube([[0.02, 0, side * 0.14], [0, 0.5, side * 0.12], [0, 0.95, side * 0.1]], (u) => 0.06 + u * 0.05, 7, true);
  mb.tube([[0, 0.9, 0], [0, 1.2, 0], [0.02, 1.52, 0]], (u) => 0.19 - u * 0.03, 9, true);
  mb.tube([[-0.05, 1.45, 0.17], [-0.18, 0.9, 0.2], [-0.2, 0.35, 0.14]], (u) => 0.1 + u * 0.1, 7, true); // drapery
  mb.ellipsoid(0.02, 1.76, 0, 0.12, 0.15, 0.12, 10, 7);
  mb.tube([[0, 1.45, -0.2], [0.18, 1.5, -0.36], [0.42, 1.72, -0.4]], 0.055, 6, true);
  mb.tube([[0, 1.45, 0.2], [0.05, 1.12, 0.3], [0.2, 0.98, 0.26]], 0.055, 6, true);
  mb.pop();
  mb.pop();
}

// ── the sanctuary on the hill ─────────────────────────────────────────────
function sanctuary(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const y = S.templeY - 0.1;
  const P_ = K.people;
  const info = temple(mb, 0, y, -432, { nx: 8, nz: 14, gap: 4.6, colH: 19, r: 0.95, podium: 5 });
  S.templeTop = info.top;
  // altar with a sacrificial fire
  mb.set(M.MARBLE, 0xe4dccc, 1);
  mb.box(0, y, -372, 6, 1.5, 3.4);
  mb.box(0, y + 1.5, -372, 6.6, 0.3, 4);
  fire(S, 0, -372, { y: y + 1.8, size: 0.9, stones: false, light: 9 });
  // porticoes closing three sides of the precinct
  const side = (x0, z0, x1, z1) => colonnade(mb, x0, z0, x1, z1, y, { h: 6.5, depth: 6, gap: 3.6 });
  side(-62, -482, 62, -482);
  side(-62, -352, -62, -482);
  side(62, -482, 62, -352);
  for (const s of [-1, 1]) {
    statue(mb, s * 14, y, -358, -PI / 2, { h: 3.0, plinth: 2.6, color: 0x8a6a30 });
    statue(mb, s * 34, y, -372, -PI / 2, { mat: M.MARBLE, color: 0xeee8dc });
    for (let i = 0; i < 6; i++) K.amphora.add(s * 50 + r.range(-3, 3), -380 - i * 11, 1.1, null, y);
    P_.sentry.place(s * 10.5, -349, -PI / 2, 1.05, y);
    P_.sentry.place(s * 17, -386, -PI / 2, 1.05, info.floor);
  }
  for (let i = 0; i < 60; i++) {
    const x = r.range(-52, 52), z = r.range(-376, -354);
    if (Math.abs(x) < 4) continue;
    (i % 3 === 0 ? P_.talk : i % 3 === 1 ? P_.talkW : P_.stand).place(x, z, r() * TAU, 1, y);
  }
  for (let i = 0; i < 14; i++) P_.talk.place(r.range(-14, 14), -400 + r.range(-3, 1), r() * TAU, 1, info.floor);
  const wayPts = [];
  const v = new THREE.Vector3();
  for (let s = 0; s <= S.way.line.length; s += 5) {
    S.way.line.at(Math.min(s, S.way.line.length - 0.01), v);
    wayPts.push([v.x, S.ground.height(v.x, v.z) + 0.05, v.z]);
  }
  const way = S.paths.addLane(wayPts, 2.0);
  P_.toga.walk(way, 20, { speed: 0.9, spread: 1.2 });
  P_.woman.walk(way, 16, { speed: 0.85, spread: 1.2 });
  P_.porter.walk(way, 10, { speed: 0.95, spread: 1.2 });
  const loopTop = loop(S, 0, -372, 30, 8, { n: 12, y: () => y });
  P_.toga.walk(loopTop, 10, { speed: 0.6, spread: 1 });
  mb.set(M.ASHLAR, 0xcfc2a4);
  for (let i = 2; i < wayPts.length - 2; i++) {
    const a = wayPts[i], b = wayPts[i + 1];
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
    for (const s of [-1, 1]) {
      const ox = (-dz / l) * 5.2 * s, oz = (dx / l) * 5.2 * s;
      mb.beam([a[0] + ox, a[1] + 0.2, a[2] + oz], [b[0] + ox, b[1] + 0.2, b[2] + oz], 0.6, 0.7);
    }
  }
}

// a covered walk of columns from (x0,z0) to (x1,z1); the back wall is on the left
function colonnade(mb, x0, z0, x1, z1, y, { h = 6, depth = 5, gap = 3.2, two = false } = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const yaw = Math.atan2(-(z1 - z0), x1 - x0);
  mb.push((x0 + x1) / 2, y, (z0 + z1) / 2, yaw);
  const n = Math.floor(len / gap);
  const H = two ? h * 1.75 : h;
  mb.set(M.MARBLE, 0xd8d0c0, 1);
  mb.box(0, -0.4, -depth / 2 + 0.3, len + 1, 0.7, depth + 1.2);
  mb.set(M.PLASTER, 0xe0c89c, 1);
  mb.box(0, 0, -depth, len, H + 0.6, 0.5);
  mb.set(M.PLASTER, 0x9a3a24);
  mb.box(0, 0, -depth + 0.28, len, 1.7, 0.08);
  for (let i = 0; i <= n; i++) {
    const u = -len / 2 + (i * len) / n;
    column(mb, u, 0.3, 0.5, h * 0.063, h - 0.3, { color: 0xece4d4, order: 1, flutes: true, seg: 10 });
    if (two) {
      column(mb, u, h + 0.7, 0.2, h * 0.045, H - h - 0.7, { color: 0xe8e0d0, order: 2, flutes: false, seg: 8 });
    }
  }
  mb.set(M.MARBLE, 0xe4dccc);
  mb.box(0, h, 0.45, len + 0.6, 0.65, 0.95);
  if (two) {
    mb.box(0, h + 0.65, -depth / 2, len, 0.18, depth);
    mb.set(M.MARBLE, 0xd8d0c0);
    mb.box(0, h + 0.83, 0.6, len, 0.9, 0.18);
    mb.set(M.MARBLE, 0xe4dccc);
    mb.box(0, H, 0.25, len + 0.6, 0.55, 0.9);
  }
  // lean-to tile roof
  mb.set(M.TILE, 0xb4522c);
  mb.quad([-len / 2 - 0.3, H + 0.6, 1.0], [len / 2 + 0.3, H + 0.6, 1.0], [len / 2 + 0.3, H + 2.0, -depth - 0.3], [-len / 2 - 0.3, H + 2.0, -depth - 0.3]);
  mb.pop();
}

// ── the forum ─────────────────────────────────────────────────────────────
function forum(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const y = 3.4;
  const { x0, x1, z0, z1 } = FORUM;
  // colonnades on west, east and south
  colonnade(mb, x0 + 2, z1 - 4, x0 + 2, z0 + 20, y, { h: 6.2, depth: 6.5, gap: 3.6, two: true });
  colonnade(mb, x1 - 2, z0 + 4, x1 - 2, z1 - 4, y, { h: 6.2, depth: 6.5, gap: 3.6, two: true });
  colonnade(mb, x1 - 12, z1 - 1, x0 + 74, z1 - 1, y, { h: 5.5, depth: 5, gap: 3.4 });
  // a second, smaller temple at the head of the square
  temple(mb, 12, y, 103, { nx: 6, nz: 7, gap: 3.1, colH: 9.5, r: 0.46, podium: 2.8, roofColor: 0xa8482a });
  // basilica
  basilica(mb, 84, y, 99, 42, 18);
  // rostra, columns of honour and statues
  mb.set(M.ASHLAR, 0xd8ccb4);
  mb.box(10, y - 0.2, 146, 18, 2.0, 5);
  mb.set(M.BRONZE, 0x8a6428, 1);
  for (let i = -3; i <= 3; i++) mb.cone(10 + i * 2.4, y + 0.6, 148.7, 0.3, 0.8, 8);
  P_.toga.place(10, 145.5, -PI / 2, 1, y + 1.8);
  P_.talk.place(7.5, 145, -PI / 2, 1, y + 1.8);
  for (const [sx, sz, s] of [[36, 160, 1], [66, 160, 1], [36, 124, 1], [66, 124, 1]]) statue(mb, sx, y, sz, -PI / 2, { mat: s ? M.BRONZE : M.MARBLE, color: 0x7a6030 });
  for (const sx of [48, 56]) {
    column(mb, sx, y, 140, 0.55, 10.5, { color: 0xd0a090, order: 2 });
    statue(mb, sx, y + 10.5, 140, -PI / 2, { h: 2.2, plinth: 0.5, mat: M.GOLD, color: 0xd8a840 });
  }
  // fountain
  const fx = 52, fz = 168;
  mb.set(M.MARBLE, 0xe4dccc);
  mb.lathe(fx, fz, [[3.6, y], [3.7, y + 0.85], [3.2, y + 0.9], [3.2, y + 0.4]], 24);
  mb.lathe(fx, fz, [[0.6, y], [0.3, y + 1.6], [1.4, y + 1.9], [1.5, y + 2.1], [0.2, y + 2.15], [0.15, y + 2.9]], 16);
  S.water.disc(fx, fz, 3.2, y + 0.68, 0.05, 24, 3);
  S.particles.emit({ pos: [fx, y + 2.9, fz], vel: [0, 2.2, 0], count: 90, life: 0.9, size: [0.06, 0.1], type: P.SPRAY, spread: 0.1, gravity: 6, alpha: 0.9 });
  for (let i = 0; i < 6; i++) P_.talkW.place(fx + Math.cos(i * 1.05) * 4.6, fz + Math.sin(i * 1.05) * 4.6, Math.atan2(Math.sin(i * 1.05), -Math.cos(i * 1.05)), 1);
  // triumphal arch over the road
  triumphalArch(mb, 48, y, z1 + 4);
  // market stalls under the colonnades and crowds across the square
  const cloths = [0xb02c1c, 0xe0d0a8, 0x3a5a8a, 0xc8902c];
  for (let i = 0; i < 9; i++) {
    const sx = x0 + 11 + (i % 2) * 3, sz = z0 + 26 + i * 7.2;
    mb.set(M.TIMBER, 0x6a4a2c);
    mb.box(sx, y + 0.75, sz, 1.1, 0.1, 3.2);
    for (const dz of [-1.5, 1.5]) {
      mb.box(sx, y, sz + dz, 0.1, 0.8, 0.1);
      mb.box(sx + 0.6, y, sz + dz, 0.09, 2.5, 0.09);
      mb.box(sx - 0.8, y, sz + dz, 0.09, 2.9, 0.09);
    }
    mb.set(M.FABRIC, cloths[i % 4], 1, 0, 0.07);
    mb.sheet([sx + 1.1, y + 2.45, sz - 1.8], [sx + 1.1, y + 2.45, sz + 1.8], [sx - 0.9, y + 2.95, sz + 1.8], [sx - 0.9, y + 2.95, sz - 1.8], [[0, 0], [3.6, 0], [3.6, 2], [0, 2]]);
    mb.detail(2);
    for (let k = 0; k < 24; k++) {
      mb.set(M.SOIL, r.pick([0xc8a028, 0x8a1830, 0x6a8828, 0xd87028, 0xd8c8a0]));
      mb.ellipsoid(sx - 0.3 + (k % 4) * 0.22, y + 0.92, sz - 1.35 + Math.floor(k / 4) * 0.52, 0.1, 0.09, 0.1, 7, 5);
    }
    mb.detail(0);
    P_.stand.place(sx - 1.3, sz, 0, 1);
    P_.talkW.place(sx + 1.5, sz + r.range(-1, 1), PI, 1);
    for (let k = 0; k < 3; k++) K.basket.add(sx + 1.0, sz - 1.4 + k * 1.3, 0.9, null, y);
    K.amphora.add(sx - 0.8, sz + 2.1, 1.0, null, y);
  }
  for (let i = 0; i < 7; i++) {
    const id = loop(S, r.range(x0 + 34, x1 - 34), r.range(z0 + 46, z1 - 28), r.range(9, 20), r.range(7, 16), { n: 10, y: () => y + 0.02 });
    P_.toga.walk(id, 7, { speed: 0.7, spread: 1.4 });
    P_.woman.walk(id, 6, { speed: 0.65, spread: 1.4 });
    P_.tunic.walk(id, 6, { speed: 0.9, spread: 1.4 });
    if (i < 3) P_.child.walk(id, 3, { speed: 2.2, scale: 0.62, spread: 2 });
  }
  for (let i = 0; i < 120; i++) {
    const x = r.range(x0 + 14, x1 - 12), z = r.range(z0 + 30, z1 - 8);
    if (!S.ground.free(x, z, OCC.BUILD) || (Math.abs(x - fx) < 6 && Math.abs(z - fz) < 6)) continue;
    const c = [P_.talk, P_.talkW, P_.stand][i % 3];
    c.place(x, z, r() * TAU, 1, y);
    if (i % 3 < 2) P_.talk.place(x + 0.9, z + 0.5, r() * TAU, 1, y);
  }
  g.markRect(12, 103, 14, 16, 0, OCC.BUILD);
  g.markRect(84, 99, 23, 11, 0, OCC.BUILD);
}

function basilica(mb, x, y, z, w, d) {
  mb.set(M.ASHLAR, 0xe0d4bc);
  mb.box(x, y, z, w, 9, d);
  mb.box(x, y + 9, z, w - 5, 5.5, d - 7);
  mb.set(M.TILE, 0xb04a28);
  mb.gable(x, y + 14.5, z, w - 5, d - 7, 3.2, 0.7);
  mb.quad([x - w / 2 - 0.5, y + 9, z + d / 2 + 0.5], [x + w / 2 + 0.5, y + 9, z + d / 2 + 0.5], [x + w / 2 - 2.5, y + 11, z + d / 2 - 3.5], [x - w / 2 + 2.5, y + 11, z + d / 2 - 3.5]);
  mb.quad([x + w / 2 + 0.5, y + 9, z - d / 2 - 0.5], [x - w / 2 - 0.5, y + 9, z - d / 2 - 0.5], [x - w / 2 + 2.5, y + 11, z - d / 2 + 3.5], [x + w / 2 - 2.5, y + 11, z - d / 2 + 3.5]);
  mb.push(x, y, z);
  onFace(mb, 0, w, d, (fw) => {
    for (let u = -fw / 2 + 2.6; u < fw / 2 - 1.5; u += 4.2) {
      opening(mb, u, 0.1, 2.4, 3.8, { arched: true, frame: M.MARBLE, frameColor: 0xe8e0d0, t: 0.35, depth: 0.35, sill: false });
      opening(mb, u, 6.2, 1.2, 1.7, { arched: true, frame: M.MARBLE, frameColor: 0xe8e0d0 });
    }
    for (let u = -fw / 2 + 0.5; u <= fw / 2; u += 4.2) column(mb, u, 0, 0.5, 0.35, 8.6, { order: 2, seg: 9 });
  });
  for (const side of [1, 2, 3]) onFace(mb, side, w, d, (fw) => windowRow(mb, fw, 6.0, 1.2, 1.9, 4.2, { arched: true, frame: M.MARBLE, frameColor: 0xe0d8c8 }, 1.5));
  mb.pop();
  mb.push(x, y + 9, z);
  for (const side of [0, 2]) onFace(mb, side, w - 5, d - 7, (fw) => windowRow(mb, fw, 2.0, 1.4, 1.8, 3.4, { arched: true, frame: M.MARBLE, frameColor: 0xe0d8c8 }));
  mb.pop();
}

function triumphalArch(mb, x, y, z) {
  const marble = 0xe8e0d0;
  mb.set(M.MARBLE, marble, 1);
  // piers beside one great and two small passages
  for (const [px, pw] of [[-7.2, 2.6], [-3.9, 1.6], [3.9, 1.6], [7.2, 2.6]]) mb.box(x + px, y, z, pw, 9, 5);
  mb.push(x, y, z);
  archBay(mb, 0, 6.4, 0, 6.2, 3.1, 11, 5);
  archBay(mb, -5.2, 4.2, 0, 1.4 + 1.4, 1.4, 11, 5);
  archBay(mb, 5.2, 4.2, 0, 2.8, 1.4, 11, 5);
  mb.set(M.MARBLE, marble, 1);
  for (const px of [-7.2, -3.9, 3.9, 7.2]) mb.box(px, 9, 0, px === 3.9 || px === -3.9 ? 1.6 : 2.6, 2, 5);
  mb.box(0, 11, 0, 17.6, 0.7, 5.8);
  mb.box(0, 11.7, 0, 16.6, 3.4, 4.8);
  mb.box(0, 15.1, 0, 17.4, 0.4, 5.4);
  for (const s of [-1, 1]) {
    mb.set(M.PLASTER, 0xd8cdb4);
    mb.box(0, 12.2, s * 2.45, 9, 2.4, 0.12);
    mb.set(M.BRONZE, 0x6a4a1c, 1);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 22 - row * 3; i++) mb.box(-3.6 + i * 0.34 + row * 0.5, 14.0 - row * 0.65, s * 2.55, 0.2, 0.38, 0.06);
    for (const px of [-7.9, -4.6, -3.2, 3.2, 4.6, 7.9]) column(mb, px, 0.8, s * 2.8, 0.32, 9.4, { order: 2, seg: 9 });
  }
  // quadriga
  mb.set(M.GOLD, 0xd0a038);
  for (let i = 0; i < 4; i++) {
    const hx = -2.1 + i * 1.4;
    mb.ellipsoid(hx, 16.9, 0.3, 0.32, 0.45, 0.8, 9, 7);
    mb.tube([[hx, 17.1, 0.9], [hx, 18.0, 1.3], [hx, 17.9, 1.75]], 0.17, 7, true);
    for (const dz of [-0.2, 0.8]) for (const dx of [-0.18, 0.18]) mb.tube([[hx + dx, 15.5, dz], [hx + dx, 16.6, dz]], 0.07, 5, true);
  }
  mb.box(0, 15.9, -1.1, 2.0, 0.9, 1.2);
  mb.tube([[0, 16.8, -1.1], [0, 18.3, -1.1]], 0.2, 7, true);
  mb.ellipsoid(0, 18.6, -1.1, 0.17, 0.2, 0.17, 8, 6);
  mb.pop();
}

// ── houses ────────────────────────────────────────────────────────────────
const WALLS = [0xe4cfa4, 0xd8b484, 0xc88c64, 0xe8dcc0, 0xd4a070, 0xc4745a, 0xdcc8a0];
const ROOFS = [0xb4502c, 0xa8462a, 0xc05c34, 0x9c4228, 0xb85838];

// atrium house: four tiled ranges around a little court
function domus(S, K, x, z, yaw, w, d, shops) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const y = Math.min(g.height(x - w / 2, z - d / 2), g.height(x + w / 2, z + d / 2), g.height(x, z)) - 0.15;
  const wall = r.pick(WALLS);
  const roof = r.pick(ROOFS);
  const h = r.range(4.2, 5.4);
  const t = 3.6;
  const cw = w - t * 2, cd = d - t * 2;
  mb.push(x, y, z, yaw);
  mb.set(M.PLASTER, wall, 1);
  mb.box(0, 0, -d / 2 + t / 2, w, h, t);
  mb.box(0, 0, d / 2 - t / 2, w, h, t);
  mb.box(-w / 2 + t / 2, 0, 0, t, h, cd);
  mb.box(w / 2 - t / 2, 0, 0, t, h, cd);
  // red dado
  mb.set(M.PLASTER, 0x8a3220);
  for (let side = 0; side < 4; side++) onFace(mb, side, w, d, (fw) => panel(mb, 0, 0, fw, 1.15, 0.02));
  // roofs pitched into and out of the court
  mb.set(M.TILE, roof);
  const e = 0.45, rh = 1.35;
  const O = [[-w / 2 - e, h, d / 2 + e], [w / 2 + e, h, d / 2 + e], [w / 2 + e, h, -d / 2 - e], [-w / 2 - e, h, -d / 2 - e]];
  const R = [[-w / 2 + t / 2, h + rh, d / 2 - t / 2], [w / 2 - t / 2, h + rh, d / 2 - t / 2], [w / 2 - t / 2, h + rh, -d / 2 + t / 2], [-w / 2 + t / 2, h + rh, -d / 2 + t / 2]];
  const I = [[-cw / 2 + e, h - 0.05, cd / 2 - e], [cw / 2 - e, h - 0.05, cd / 2 - e], [cw / 2 - e, h - 0.05, -cd / 2 + e], [-cw / 2 + e, h - 0.05, -cd / 2 + e]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    mb.quad(O[i], O[j], R[j], R[i]);
    mb.quad(R[i], R[j], I[j], I[i]);
  }
  mb.set(M.TILE, 0x8a3c22);
  mb.detail(1);
  for (let i = 0; i < 4; i++) mb.beam(R[i], R[(i + 1) % 4], 0.28);
  mb.detail(0);
  // court: columns, impluvium, planting
  mb.set(M.MOSAIC, 0xffffff, r.int(0, 3), 24);
  mb.quad([-cw / 2, 0.06, cd / 2], [cw / 2, 0.06, cd / 2], [cw / 2, 0.06, -cd / 2], [-cw / 2, 0.06, -cd / 2], [[0, 0], [cw, 0], [cw, cd], [0, cd]]);
  mb.set(M.MARBLE, 0xd8d0c0);
  mb.detail(1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) column(mb, sx * (cw / 2 - 0.5), 0.05, sz * (cd / 2 - 0.5), 0.2, h - 0.1, { order: 0, flutes: false, seg: 8 });
  mb.box(0, 0.06, 0, Math.min(2.4, cw - 2), 0.28, Math.min(2.4, cd - 2));
  mb.set(M.PLAIN, 0x2c5460);
  mb.box(0, 0.34, 0, Math.min(2.0, cw - 2.4), 0.02, Math.min(2.0, cd - 2.4));
  mb.detail(0);
  // street front: door, small windows, shops
  onFace(mb, 0, w, d, (fw) => {
    opening(mb, 0, 0.1, 1.5, 2.6, { frame: M.MARBLE, frameColor: 0xd8d0c0, t: 0.22, depth: 0.2, glassColor: 0x180e08, sill: false });
    mb.set(M.TILE, roof);
    mb.quad([-1.5, 3.0, 0.8], [1.5, 3.0, 0.8], [1.5, 3.55, 0], [-1.5, 3.55, 0]);
    for (let u = -fw / 2 + 2.0; u < fw / 2 - 1.4; u += 3.2) {
      if (Math.abs(u) < 2.4) continue;
      if (shops) {
        mb.set(M.PLAIN, 0x180f0a);
        panel(mb, u, 0.1, 2.5, 2.6, 0.03);
        mb.set(M.PLASTER, 0xd8cbb0);
        mb.box(u - 0.55, 0, 0.35, 1.3, 1.0, 0.6);
        mb.set(M.MARBLE, 0xc0b4a0);
        mb.box(u - 0.55, 1.0, 0.35, 1.45, 0.1, 0.72);
        mb.set(M.TIMBER, 0x5a3c22);
        mb.box(u, 2.75, 0.1, 2.8, 0.18, 0.18);
        mb.detail(2);
        for (let k = 0; k < 5; k++) {
          mb.set(M.POTTERY, 0xb06c42);
          mb.lathe(u + 0.35 + (k % 3) * 0.34, 0.35 + Math.floor(k / 3) * 0.3, [[0.03, 0], [0.13, 0.25], [0.13, 0.55], [0.05, 0.74], [0.07, 0.82]], 8);
          mb.lathe(u - 1.0 + k * 0.24, 0.3, [[0.05, 1.1], [0.1, 1.18], [0.06, 1.34], [0.08, 1.38]], 8);
        }
        mb.detail(0);
        if (r() < 0.6) {
          mb.set(M.FABRIC, r.pick([0xa82c1c, 0xd8c498, 0x3a5a7a]), 1, 0, 0.07);
          mb.sheet([u - 1.4, 2.45, 1.4], [u + 1.4, 2.45, 1.4], [u + 1.4, 2.95, 0.05], [u - 1.4, 2.95, 0.05], [[0, 0], [2.8, 0], [2.8, 1.5], [0, 1.5]]);
        }
      } else if (r() < 0.8) opening(mb, u, 2.6, 0.7, 0.8, { frameColor: 0x5a3c24 });
    }
  });
  for (const side of [1, 2, 3]) onFace(mb, side, w, d, (fw) => {
    for (let u = -fw / 2 + 2.2; u < fw / 2 - 1.5; u += 3.4) if (r() < 0.6) opening(mb, u, h - 1.7, 0.6, 0.75, { frameColor: 0x5a3c24 });
    if (r() < 0.2) {
      const uv = AT.graffiti(r.int(0, 3));
      mb.detail(2);
      mb.set(M.ATLAS, 0xffffff, 0, 90);
      panel(mb, r.range(-fw / 4, fw / 4), 1.35, 1.9, 0.95, 0.045, [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
      mb.detail(0);
    }
  });
  mb.pop();
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const W = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  if (shops) for (let i = 0; i < 4; i++) {
    const [px, pz] = W(r.range(-w / 2 + 1, w / 2 - 1), d / 2 + r.range(0.7, 1.7));
    if (r() < 0.6) K.amphora.add(px, pz, r.range(0.8, 1.15)); else if (r() < 0.5) K.basket.add(px, pz, 1); else K.barrel.add(px, pz, 0.9);
  }
  if (shops) { const [px, pz] = W(r.range(-w / 3, w / 3), d / 2 + 1.9); r.pick([K.people.talk, K.people.talkW, K.people.stand]).place(px, pz, yaw + PI / 2, 1); }
  if (r() < 0.3) { const [px, pz] = W(r.range(-cw / 4, cw / 4), r.range(-cd / 4, cd / 4)); r.pick([K.people.sit, K.people.sitW, K.people.talk]).place(px, pz, r() * TAU, 1, y + 0.1); }
  g.markRect(x, z, w / 2 + 0.3, d / 2 + 0.3, yaw, OCC.BUILD);
}

// apartment block with shops below
function insula(S, K, x, z, yaw, w, d) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const y = Math.min(g.height(x, z), g.height(x + w / 2, z), g.height(x - w / 2, z)) - 0.15;
  const floors = r.int(3, 4);
  const wall = r.pick(WALLS);
  const roof = r.pick(ROOFS);
  const H = 3.6 + (floors - 1) * 3.0;
  mb.push(x, y, z, yaw);
  mb.set(M.BRICK, 0xb87450);
  mb.box(0, 0, 0, w, 3.6, d);
  mb.set(M.PLASTER, wall, 1);
  mb.box(0, 3.6, 0, w, H - 3.6, d);
  mb.set(M.MARBLE, 0xd0c4ac);
  mb.box(0, 3.45, 0, w + 0.35, 0.22, d + 0.35);
  mb.set(M.TILE, roof);
  mb.hip(0, H, 0, w, d, Math.min(w, d) * 0.2, 0.55);
  for (let side = 0; side < 4; side++) {
    onFace(mb, side, w, d, (fw) => {
      // arched shop fronts on the long sides
      if (side % 2 === 0) {
        for (let u = -fw / 2 + 2.2; u < fw / 2 - 1.5; u += 3.6) {
          opening(mb, u, 0.1, 2.4, 1.9, { arched: true, frame: M.BRICK, frameColor: 0x9a5c3c, t: 0.28, depth: 0.2, glassColor: 0x160e0a, sill: false });
          if (r() < 0.5) {
            mb.set(M.TIMBER, 0x6a482c);
            mb.box(u, 0.9, 0.35, 2.0, 0.1, 0.55);
          }
        }
      }
      for (let f = 1; f < floors; f++) windowRow(mb, fw, 3.6 + (f - 1) * 3.0 + 0.85, 0.85, 1.35, 2.9, { frameColor: 0x6a4a2c, shutters: r() < 0.5 ? r.pick([0x5a3c22, 0x3a5a4a, 0x6a2c20]) : null }, 1.0);
      if (side === 0 && r() < 0.7) {
        // timber balcony
        mb.set(M.TIMBER, 0x6a482c);
        const by = 3.6 + 0.7;
        mb.box(0, by - 0.15, 0.55, fw * 0.7, 0.15, 1.1);
        mb.detail(2);
        for (let u = -fw * 0.35; u <= fw * 0.35; u += 0.45) mb.box(u, by, 1.05, 0.07, 0.95, 0.07);
        mb.box(0, by + 0.95, 1.05, fw * 0.7, 0.09, 0.1);
        for (let u = -fw * 0.33; u <= fw * 0.33; u += 2.4) mb.beam([u, by - 0.9, 0.05], [u, by - 0.15, 0.9], 0.12);
        if (r() < 0.7) for (let u = -fw * 0.28; u < fw * 0.28; u += r.range(0.7, 1.4)) {
          mb.set(M.FABRIC, r.pick([0xe8e0d0, 0xb04030, 0x8aa0b8, 0xd8c070]), 0, 0, 0.5);
          mb.sheet([u, by + 0.1, 1.18], [u + 0.6, by + 0.1, 1.18], [u + 0.6, by + 1.0, 1.18], [u, by + 1.0, 1.18], [[0.5, 0], [1.1, 0], [1.1, 0.9], [0.5, 0.9]]);
        }
        mb.detail(0);
      }
      if (r() < 0.25) {
        const uv = AT.graffiti(r.int(0, 3));
        mb.detail(2);
        mb.set(M.ATLAS, 0xffffff, 0, 90);
        panel(mb, r.range(-fw / 3, fw / 3), 2.45, 1.8, 0.9, 0.05, [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
        mb.detail(0);
      }
    });
  }
  mb.pop();
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const W = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  for (let i = 0; i < 5; i++) {
    const [px, pz] = W(r.range(-w / 2 + 1, w / 2 - 1), (r() < 0.5 ? 1 : -1) * (d / 2 + r.range(0.5, 1.3)));
    if (r() < 0.5) K.amphora.add(px, pz, 1); else if (r() < 0.5) K.basket.add(px, pz, 1); else K.barrel.add(px, pz, 0.9);
  }
  const [px, pz] = W(r.range(-w / 3, w / 3), d / 2 + 1.5);
  r.pick([K.people.talk, K.people.talkW, K.people.stand]).place(px, pz, yaw + PI / 2, 1);
  g.markRect(x, z, w / 2 + 0.3, d / 2 + 0.3, yaw, OCC.BUILD);
}

function town(S, K) {
  const g = S.ground;
  const r = S.rand;
  const mb = S.mb;
  const P_ = K.people;
  // the footprint (inset by a hand's width) must be clear of streets and neighbours
  const free = (x, z, w, d) => {
    for (let i = 0; i <= 4; i++)
      for (let j = 0; j <= 4; j++) {
        const px = x + ((i / 4) - 0.5) * (w - 1.1), pz = z + ((j / 4) - 0.5) * (d - 1.1);
        if (px < TOWN.x0 || px > TOWN.x1 || pz < TOWN.z0 || pz > TOWN.z1) return false;
        if (riverDist(px, pz).edge < 14 || !g.free(px, pz, OCC.WATER | OCC.ROAD | OCC.PLAZA | OCC.BUILD)) return false;
        if (g.height(px, pz) > 13 || Math.abs(px - AQ_X) < 7) return false;
      }
    return true;
  };
  // a gridded quarter: lanes between the rows, houses wall to wall
  const streetZ = [38, 72, 116, 148, 183, 221, 257];
  const rows = [[17, 35.5], [40.5, 56], [56.5, 69.5], [74.5, 92], [92.5, 110.5], [121.5, 145.5], [150.5, 165], [165.5, 180.5], [185.5, 203], [203.5, 218.5], [223.5, 240], [240.5, 254.5], [259.5, 277], [277.5, 295]];
  for (const [za, zb] of rows) {
    const mid = (za + zb) / 2;
    let near = streetZ[0];
    for (const z of streetZ) if (Math.abs(z - mid) < Math.abs(near - mid)) near = z;
    const yaw = near > mid ? 0 : PI;
    let x = TOWN.x0 + 3;
    while (x < TOWN.x1 - 8) {
      const w = r.range(10.5, 17);
      const d = zb - za - r.range(0.15, 0.9);
      const cx = x + w / 2, cz = mid;
      if (!free(cx, cz, w, d)) { x += 1.8; continue; }
      const nearForum = Math.abs(cx - 48) < 130 && Math.abs(cz - 135) < 90;
      if (r() < (nearForum ? 0.34 : 0.12)) insula(S, K, cx, cz, yaw, w, Math.min(d, 15));
      else domus(S, K, cx, cz, yaw, w, d, r() < (nearForum ? 0.8 : 0.45));
      x += w + (r() < 0.1 ? r.range(3, 4.2) : r.range(0.05, 0.4));
    }
  }
  // back yards, market corners, wells and garden trees in whatever is left over
  for (let i = 0; i < 2600; i++) {
    const x = r.range(TOWN.x0, TOWN.x1), z = r.range(TOWN.z0, TOWN.z1);
    if (!g.free(x, z, OCC.WATER | OCC.ROAD | OCC.PLAZA | OCC.BUILD | OCC.KEEP) || riverDist(x, z).edge < 8 || g.height(x, z) > 16) continue;
    const k = r();
    if (k < 0.2) { for (let j = 0; j < r.int(2, 6); j++) K.amphora.add(x + r.range(-0.7, 0.7), z + r.range(-0.5, 0.5), r.range(0.8, 1.15)); }
    else if (k < 0.32) { K.barrel.add(x, z, 0.9); K.basket.add(x + 0.9, z + 0.2, 1.1); }
    else if (k < 0.5) S.flora.add(r.pick(['olive', 'cypress', 'laurel', 'laurel', 'pine']), x, z, r.range(0.4, 0.75));
    else if (k < 0.56) {
      const y = g.height(x, z);
      mb.set(M.ASHLAR, 0xc8b894);
      mb.lathe(x, z, [[0.8, y - 0.1], [0.85, y + 0.75], [0.62, y + 0.8], [0.6, y + 0.3]], 14);
      mb.set(M.TIMBER, 0x5a3c22);
      for (const s of [-1, 1]) mb.box(x + s * 0.8, y, z, 0.14, 2.1, 0.14);
      mb.beam([x - 0.9, y + 2.1, z], [x + 0.9, y + 2.1, z], 0.1);
      P_.carry.place(x + 1.4, z + 0.3, PI, 1);
    } else if (k < 0.64) {
      const y = g.height(x, z);
      mb.set(M.TIMBER, 0x6a4a2c);
      mb.box(x, y + 0.75, z, 2.2, 0.08, 1.0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) mb.box(x + sx, y, z + sz * 0.4, 0.09, 2.3, 0.09);
      mb.set(M.FABRIC, r.pick([0xa82c1c, 0xd8c498, 0x3a5a7a, 0xc8902c]), 1, 0, 0.06);
      mb.sheet([x - 1.3, y + 2.3, z + 0.9], [x + 1.3, y + 2.3, z + 0.9], [x + 1.3, y + 2.55, z - 0.7], [x - 1.3, y + 2.55, z - 0.7], [[0, 0], [2.6, 0], [2.6, 1.6], [0, 1.6]]);
      for (let j = 0; j < 4; j++) K.basket.add(x - 0.8 + j * 0.52, z, 0.62, null, y + 0.8);
      P_.stand.place(x, z - 0.8, -PI / 2, 1);
      P_.talkW.place(x + 0.4, z + 1.2, PI / 2, 1);
    } else if (k < 0.76) { r.pick([P_.talk, P_.talkW, P_.stand, P_.work, P_.kneel, P_.child]).place(x, z, r() * TAU, 1); }
    else if (k < 0.8) {
      mb.push(x, g.height(x, z), z, r() * TAU);
      cartModel(mb, 0, r.int(0, 2));
      mb.pop();
    }
  }
  const streets = STREETS;
  streets.forEach((st, i) => {
    const pts = st.filter(([x, z]) => riverDist(x, z).edge > 10);
    if (pts.length < 2) return;
    const id = lane(S, pts, 1.0);
    P_.tunic.walk(id, 12, { speed: 1.1, spread: 0.9 });
    P_.woman.walk(id, 10, { speed: 0.95, spread: 0.9 });
    P_.toga.walk(id, 5, { speed: 0.85, spread: 0.9 });
    P_.porter.walk(id, 4, { speed: 0.95, spread: 0.8 });
    P_.carry.walk(id, 3, { speed: 0.9, spread: 0.8 });
    if (i % 2) P_.child.walk(id, 3, { speed: 2.1, scale: 0.62, spread: 1.2 });
  });
}

// ── public baths ──────────────────────────────────────────────────────────
function baths(S, K, x, z) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const y = g.height(x, z) - 0.1;
  g.markRect(x, z, 30, 22, 0, OCC.BUILD);
  // vaulted halls
  const vault = (cx, cz, w, d, h) => {
    mb.set(M.BRICK, 0xb87450);
    mb.box(cx, y, cz, w, h, d);
    mb.set(M.TILE, 0xb0502c);
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI, b = ((i + 1) / n) * PI;
      const A = [cx - Math.cos(a) * (w / 2), y + h + Math.sin(a) * (w * 0.32)], B = [cx - Math.cos(b) * (w / 2), y + h + Math.sin(b) * (w * 0.32)];
      mb.quad([A[0], A[1], cz + d / 2], [B[0], B[1], cz + d / 2], [B[0], B[1], cz - d / 2], [A[0], A[1], cz - d / 2]);
      mb.set(M.PLASTER, 0xd8b888);
      mb.tri([cx, y + h, cz + d / 2], [B[0], B[1], cz + d / 2], [A[0], A[1], cz + d / 2]);
      mb.tri([cx, y + h, cz - d / 2], [A[0], A[1], cz - d / 2], [B[0], B[1], cz - d / 2]);
      mb.set(M.TILE, 0xb0502c);
    }
    mb.push(cx, y, cz);
    for (const side of [0, 2]) onFace(mb, side, w, d, () => opening(mb, 0, h - 0.2, w * 0.45, 0.2, { arched: true, frame: M.MARBLE, frameColor: 0xe0d8c8, sill: false, t: 0.25, depth: 0.2 }));
    for (const side of [1, 3]) onFace(mb, side, w, d, (fw) => windowRow(mb, fw, h - 2.8, 1.1, 1.4, 3.2, { arched: true, frame: M.MARBLE, frameColor: 0xd8d0c0 }));
    mb.pop();
  };
  vault(x - 17, z - 4, 13, 28, 8.5);
  vault(x - 3, z - 4, 14, 34, 11);
  // the domed hot room
  mb.set(M.BRICK, 0xb87450);
  mb.cyl(x + 15, y, z - 12, 9, 9, 9, 26, false, true);
  mb.set(M.TILE, 0xa8482a);
  mb.dome(x + 15, y + 9, z - 12, 9.2, 6.4, 26, 9);
  mb.set(M.BRONZE, 0x6a8a70, 1);
  mb.cyl(x + 15, y + 15.2, z - 12, 1.3, 1.2, 0.6, 14, true, true);
  S.particles.emit({ pos: [x + 15, y + 16.2, z - 12], vel: [0, 1.4, 0], count: 18, life: 8, size: [0.8, 3.4], type: P.STEAM, spread: 0.4, alpha: 0.3 });
  // palaestra with a swimming pool
  const px = x + 16, pz = z + 10;
  mb.set(M.MOSAIC, 0xffffff, 1, 30);
  mb.quad([px - 13, y + 0.16, pz + 11], [px + 13, y + 0.16, pz + 11], [px + 13, y + 0.16, pz - 11], [px - 13, y + 0.16, pz - 11], [[0, 0], [26, 0], [26, 22], [0, 22]]);
  mb.set(M.MARBLE, 0xe4dccc);
  for (const [bx, bz, bw, bd] of [[0, -4.4, 15, 0.8], [0, 4.4, 15, 0.8], [-7.1, 0, 0.8, 8], [7.1, 0, 0.8, 8]]) mb.box(px + bx, y, pz + bz, bw, 0.75, bd);
  S.water.channel([[px - 6.7, pz], [px + 6.7, pz]], 4.1, y + 0.6, 0.05, 3);
  for (let i = 0; i < 6; i++) P_.talk.place(px + r.range(-5.5, 5.5), pz + r.range(-3, 3), r() * TAU, 1, y - 0.35);
  for (let i = 0; i < 5; i++) P_.sit.place(px - 6 + i * 2.8, pz - 5.1, -PI / 2, 1, y + 0.75);
  for (let i = -3; i <= 3; i++) {
    column(mb, px + i * 4.1, y, pz + 12, 0.35, 4.6, { order: 1, seg: 10 });
    column(mb, px + 12.5, y, pz + i * 3.4, 0.35, 4.6, { order: 1, seg: 10 });
  }
  mb.set(M.TILE, 0xb4522c);
  mb.quad([px - 13.5, y + 4.6, pz + 13], [px + 13.5, y + 4.6, pz + 13], [px + 13.5, y + 5.6, pz + 10.5], [px - 13.5, y + 5.6, pz + 10.5]);
  mb.quad([px + 13.5, y + 4.6, pz + 11.5], [px + 13.5, y + 4.6, pz - 11.5], [px + 11, y + 5.6, pz - 11.5], [px + 11, y + 5.6, pz + 11.5]);
  for (let i = 0; i < 12; i++) (i % 2 ? P_.talk : P_.work).place(px + r.range(-11, 10), pz + r.range(5.5, 10), r() * TAU, 1, y + 0.17);
}

// ── aqueduct ──────────────────────────────────────────────────────────────
function aqueduct(S, K) {
  const mb = S.mb;
  const g = S.ground;
  const deck = 36;
  const span = 24, pier = 4.4;
  const bay = span + pier;
  const stone = 0xd2c09c;
  // the great arch is centred where the low path crosses
  const zc = 290;
  const first = -3 * bay, last = 22;
  for (let k = -14; k <= last; k++) {
    const z = zc + (k + 0.5) * bay;
    if (z < -64 || z > 930 || Math.hypot(AQ_X, z) > 962) continue;
    const base = g.height(AQ_X, z);
    if (base > 24) continue;
    // pier
    mb.set(M.ASHLAR, stone);
    mb.box(AQ_X, base - 4, z, 6.2, 20.5 - base, pier);
    mb.set(M.RUBBLE, 0xb8a684);
    mb.box(AQ_X, base - 4, z, 7.2, 5.5, pier + 1.2);
    mb.set(M.ASHLAR, 0xdccca8);
    mb.box(AQ_X, 16, z, 6.9, 0.7, pier + 0.7);
    if (riverDist(AQ_X, z).edge < 1) {
      mb.set(M.ASHLAR, stone);
      for (const s of [-1, 1]) {
        mb.tri([AQ_X + 3.6, -3, z - s * 2.2], [AQ_X + 6.5, -3, z], [AQ_X + 3.6, 3, z - s * 2.2]);
        mb.tri([AQ_X + 6.5, -3, z], [AQ_X + 3.6, -3, z + s * 2.2], [AQ_X + 3.6, 3, z + s * 2.2]);
      }
      S.water.rock(AQ_X, z, 3.6, 1);
    }
    g.markRect(AQ_X, z, 4, pier / 2 + 1, 0, OCC.BUILD);
    // lower arch to the next pier, voussoirs and spandrel
    const prevZ = z - bay;
    if (prevZ < -64) continue;
    const mid = z - bay / 2;
    mb.push(AQ_X, 0, mid, PI / 2);
    mb.set(M.ASHLAR, stone);
    archBay(mb, 0, 16.7, 0, span, 11.2, 29, 5.6, 18);
    mb.set(M.ASHLAR, 0xe2d4b2);
    archRing(mb, 0, 16.7, 0, span, 11.2, 1.0, 6.0, 22);
    // the upper arcade of small arches
    mb.set(M.ASHLAR, stone);
    const n = 3;
    const sw = bay / n;
    for (let i = 0; i < n; i++) {
      const u = -bay / 2 + (i + 0.5) * sw;
      mb.box(u - sw / 2 + 0.75, 29.6, 0, 1.5, 3.0, 4.2);
      mb.box(u + sw / 2 - 0.75, 29.6, 0, 1.5, 3.0, 4.2);
      archBay(mb, u, 32.6, 0, sw - 3, (sw - 3) / 2, deck - 1.2, 4.2, 8);
    }
    mb.set(M.ASHLAR, 0xe2d4b2);
    mb.box(0, 29, 0, bay + 0.1, 0.6, 6.4);
    mb.box(0, deck - 1.2, 0, bay + 0.1, 0.5, 5.4);
    // the water channel
    mb.set(M.ASHLAR, 0xd8c8a4);
    mb.box(0, deck - 0.7, -1.7, bay + 0.1, 1.5, 0.55);
    mb.box(0, deck - 0.7, 1.7, bay + 0.1, 1.5, 0.55);
    mb.box(0, deck - 0.9, 0, bay + 0.1, 0.35, 3.9);
    mb.pop();
    S.water.channel([[AQ_X, mid - bay / 2], [AQ_X, mid + bay / 2]], 1.45, deck + 0.35, 2.0, 7);
    // drips from the channel
    if (k % 3 === 0) S.particles.emit({ pos: [AQ_X + 2.2, deck - 0.8, mid], vel: [0.2, -1, 0], count: 26, life: 2.3, size: [0.07, 0.1], type: P.SPRAY, spread: 0.1, gravity: 9, alpha: 0.7 });
  }
}

// ── the stone bridge ──────────────────────────────────────────────────────
function bridge(S, K) {
  const mb = S.mb;
  const g = S.ground;
  const x = BRIDGE_X;
  const s = RIVER.nearest(x, 215).s;
  const v = RIVER.at(s, new THREE.Vector3());
  const w = riverHalfWidth(s);
  const z0 = v.z - w - 12, z1 = v.z + w + 12;
  const n = 5;
  const bay = (z1 - z0) / n;
  const deck = 8.2;
  for (let i = 0; i <= n; i++) {
    const z = z0 + i * bay;
    mb.set(M.ASHLAR, 0xcdbb98);
    mb.box(x, -6, z, 8, deck + 4.5, 2.6);
    for (const dir of [-1, 1]) {
      const A = [x + dir * 4, -3, z - 1.3], B = [x + dir * 6.4, -3, z], C = [x + dir * 4, -3, z + 1.3], D = [x + dir * 4, 3.4, z - 1.3], E = [x + dir * 4, 3.4, z + 1.3], F = [x + dir * 5.2, 3.4, z];
      if (dir > 0) { mb.quad(B, A, D, F); mb.quad(C, B, F, E); mb.tri(D, E, F); }
      else { mb.quad(A, B, F, D); mb.quad(B, C, E, F); mb.tri(E, D, F); }
    }
    if (i > 0 && i < n) S.water.rock(x, z, 2.6, 1);
    g.markRect(x, z, 5, 2, 0, OCC.BUILD);
    if (i < n) {
      mb.push(x, 0, z + bay / 2, PI / 2);
      mb.set(M.ASHLAR, 0xcdbb98);
      archBay(mb, 0, 2.2, 0, bay - 2.6, Math.min(4.4, (bay - 2.6) / 2), deck - 0.4, 7.6, 14);
      mb.set(M.ASHLAR, 0xddceac);
      archRing(mb, 0, 2.2, 0, bay - 2.6, Math.min(4.4, (bay - 2.6) / 2), 0.7, 8.1, 14);
      mb.pop();
    }
  }
  mb.set(M.COBBLE, 0xa89c88);
  mb.box(x, deck - 0.4, (z0 + z1) / 2, 7.4, 0.45, z1 - z0 + 3);
  mb.set(M.ASHLAR, 0xd8c8a8);
  for (const side of [-1, 1]) {
    mb.box(x + side * 3.7, deck, (z0 + z1) / 2, 0.4, 1.05, z1 - z0 + 3);
    // ramps down to the banks
  }
  for (const [end, dir] of [[z0 - 1.5, -1], [z1 + 1.5, 1]]) {
    const far = end + dir * 24;
    const yF = g.height(x, far);
    mb.set(M.COBBLE, 0xa89c88);
    mb.sheet([x - 3.7, deck, end], [x + 3.7, deck, end], [x + 3.7, yF + 0.05, far], [x - 3.7, yF + 0.05, far]);
    mb.set(M.ASHLAR, 0xc8b690);
    for (const side of [-1, 1]) {
      mb.sheet([x + side * 3.7, -1, end], [x + side * 3.7, deck, end], [x + side * 3.7, yF, far], [x + side * 3.7, -1, far]);
    }
  }
  // traffic across it
  const pts = [[x, g.height(x, z0 - 30) + 0.05, z0 - 30], [x, g.height(x, z0 - 25) + 0.1, z0 - 25.5], [x, deck + 0.08, z0 - 1.5], [x, deck + 0.08, (z0 + z1) / 2], [x, deck + 0.08, z1 + 1.5], [x, g.height(x, z1 + 25) + 0.1, z1 + 25.5], [x, g.height(x, z1 + 40) + 0.05, z1 + 40]];
  const dense = [];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 6; k++) dense.push([x, lerp(pts[i][1], pts[i + 1][1], k / 6), lerp(pts[i][2], pts[i + 1][2], k / 6)]);
  dense.push(pts[pts.length - 1]);
  const id = S.paths.addLane(dense, 1.7);
  K.people.tunic.walk(id, 9, { speed: 1.1, spread: 0.5 });
  K.people.porter.walk(id, 5, { speed: 0.9, spread: 0.5 });
  K.people.woman.walk(id, 6, { speed: 0.95, spread: 0.5 });
}

// ── the amphitheatre ──────────────────────────────────────────────────────
function amphitheatre(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const A = AMPH;
  const P_ = K.people;
  const y0 = S.arenaY;
  const SEG = 96;
  const ring = (m, a) => [A.x + Math.cos(a) * (A.a + m), A.z + Math.sin(a) * (A.b + m)];
  const gate = (i) => i % 24 === 0 || i % 24 === 23;
  // arena wall
  mb.set(M.MARBLE, 0xd8ccb4, 1);
  for (let i = 0; i < SEG; i++) {
    const a = (i / SEG) * TAU, b = ((i + 1) / SEG) * TAU;
    const [x0, z0] = ring(0, a), [x1, z1] = ring(0, b);
    const [x2, z2] = ring(0.8, a), [x3, z3] = ring(0.8, b);
    const top = y0 + 2.6;
    if (!(i % 48 === 0 || i % 48 === 47)) mb.quad([x0, y0 - 0.2, z0], [x1, y0 - 0.2, z1], [x1, top, z1], [x0, top, z0]);
    mb.quad([x0, top, z0], [x1, top, z1], [x3, top, z3], [x2, top, z2]);
  }
  // tiers of stone benches with stair aisles
  for (let t = 0; t < A.tiers; t++) {
    const m0 = 0.8 + t * A.tw, m1 = m0 + A.tw;
    const y = y0 + 2.6 + t * A.th;
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * TAU, b = ((i + 1) / SEG) * TAU;
      const p0 = ring(m0, a), p1 = ring(m0, b), p2 = ring(m1, b), p3 = ring(m1, a);
      const aisle = i % 12 === 0;
      mb.set(M.ASHLAR, aisle ? 0xb8a888 : t % 4 === 3 ? 0xe4d8bc : 0xd2c4a4);
      mb.quad([p0[0], y, p0[1]], [p1[0], y, p1[1]], [p2[0], y, p2[1]], [p3[0], y, p3[1]]);
      mb.quad([p3[0], y, p3[1]], [p2[0], y, p2[1]], [p2[0], y + A.th, p2[1]], [p3[0], y + A.th, p3[1]]);
      if (!aisle) {
        mb.detail(1);
        const q0 = ring(m0 + 1.05, a), q1 = ring(m0 + 1.05, b), q2 = ring(m0 + 1.6, b), q3 = ring(m0 + 1.6, a);
        mb.set(M.MARBLE, 0xcfc2a8);
        mb.quad([q0[0], y + 0.45, q0[1]], [q1[0], y + 0.45, q1[1]], [q2[0], y + 0.45, q2[1]], [q3[0], y + 0.45, q3[1]]);
        mb.quad([q0[0], y, q0[1]], [q1[0], y, q1[1]], [q1[0], y + 0.45, q1[1]], [q0[0], y + 0.45, q0[1]]);
        mb.detail(0);
        // the crowd
        for (let k = 0; k < 2; k++) {
          if (r() < 0.2) continue;
          const am = lerp(a, b, 0.25 + k * 0.5 + r.range(-0.08, 0.08));
          const [sx, sz] = ring(m0 + 1.2, am);
          const yaw = Math.atan2(sz - A.z, -(sx - A.x));
          const who = r();
          if (who < 0.07) P_.cheer.place(sx, sz, yaw, 1, y + 0.05);
          else (who < 0.4 ? P_.sit : who < 0.7 ? P_.sitW : P_.sitG).place(sx, sz, yaw, 1, y + 0.46);
        }
      }
    }
  }
  // outer wall: arcades on the free-standing side, parapet and velarium masts
  const mOut = 0.8 + A.tiers * A.tw;
  const topY = y0 + 2.6 + A.tiers * A.th;
  const bays = 56;
  for (let i = 0; i < bays; i++) {
    const a = (i / bays) * TAU, b = ((i + 1) / bays) * TAU, am = (a + b) / 2;
    const p0 = ring(mOut + 1.2, a), p1 = ring(mOut + 1.2, b);
    const mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2;
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const yaw = Math.atan2(-(p0[1] - p1[1]), p0[0] - p1[0]);
    const free = Math.sin(am) < 0.15;
    mb.push(mx, 0, mz, yaw);
    if (free) {
      mb.set(M.ASHLAR, 0xd4c4a0);
      for (let storey = 0; storey < 2; storey++) {
        const base = y0 - 0.4 + storey * 8.6;
        mb.box(-len / 2 + 0.55, base, 0, 1.1, 5.2, 2.4);
        mb.box(len / 2 - 0.55, base, 0, 1.1, 5.2, 2.4);
        archBay(mb, 0, base + 5.2, 0, len - 2.2, (len - 2.2) / 2, base + 8.2, 2.4, 8);
        mb.set(M.MARBLE, 0xe4dccc);
        mb.box(0, base + 8.2, 0, len + 0.1, 0.5, 3.0);
        column(mb, -len / 2 + 0.05, base, 1.45, 0.34, 8.2, { order: storey ? 2 : 1, seg: 9 });
        mb.set(M.ASHLAR, 0xd4c4a0);
      }
      mb.box(0, y0 + 16.8, 0, len + 0.15, topY - y0 - 15.6, 1.8);
    } else {
      mb.set(M.ASHLAR, 0xc8b894);
      const g0 = S.ground.height(mx, mz);
      mb.box(0, g0 - 3, 0, len + 0.2, Math.max(1, topY + 1.2 - g0 + 3), 1.4);
    }
    mb.set(M.MARBLE, 0xe4dccc);
    mb.box(0, topY + 1.2, 0, len + 0.2, 0.4, 2.2);
    if (i % 2 === 0) {
      mb.set(M.TIMBER, 0x6a4a2c);
      mb.cyl(0, topY + 1.4, 0, 0.14, 0.1, 6.5, 7, true, true);
      mb.set(M.FABRIC, i % 4 ? 0xb02c1c : 0xe8dcc0, 0, 0, 0.8);
      mb.sheet([0, topY + 6.2, 0], [1.8, topY + 6.0, 0], [1.8, topY + 7.6, 0], [0, topY + 7.8, 0], [[0, 0], [1.8, 0], [1.8, 1.6], [0, 1.6]]);
    }
    mb.pop();
  }
  // awning sectors shading the upper seats
  for (let i = 0; i < 20; i += 2) {
    const a = (i / 20) * TAU + 0.05, b = ((i + 1.55) / 20) * TAU;
    const o0 = ring(mOut + 0.8, a), o1 = ring(mOut + 0.8, b), n0 = ring(mOut - 9, a), n1 = ring(mOut - 9, b);
    mb.set(M.FABRIC, i % 4 ? 0xe8dcc0 : 0xc88c5c, 1, 0, 0.07);
    mb.sheet([n0[0], topY + 3.8, n0[1]], [n1[0], topY + 3.8, n1[1]], [o1[0], topY + 6.4, o1[1]], [o0[0], topY + 6.4, o0[1]], [[0, 0], [8, 0], [8, 9], [0, 9]]);
  }
  // governor's box
  const [bx, bz] = ring(2, PI / 2);
  mb.set(M.MARBLE, 0xe8e0d0);
  mb.box(bx, y0 + 2.6, bz + 1.5, 9, 1.4, 4);
  for (const s of [-1, 1]) for (const dz of [0, 3]) column(mb, bx + s * 4, y0 + 4, bz + dz, 0.25, 4.2, { order: 2, seg: 8 });
  mb.set(M.FABRIC, 0x7a1c5a);
  mb.box(bx, y0 + 8.2, bz + 1.5, 9.4, 0.3, 4.4);
  P_.sitG.place(bx, bz + 1, PI / 2, 1.05, y0 + 4.4);
  for (const s of [-2.4, -1.2, 1.2, 2.4]) P_.sitG.place(bx + s, bz + 1.4, PI / 2, 1, y0 + 4.4);
  // the contest on the sand
  for (const [gx, gz] of [[-9, -3], [8, 4], [2, -9], [-3, 8]]) {
    P_.gladiator.place(A.x + gx, A.z + gz, 0, 1.08, y0);
    P_.gladiator.place(A.x + gx + 1.5, A.z + gz + 0.2, PI, 1.08, y0);
    S.particles.emit({ pos: [A.x + gx + 0.7, y0 + 0.2, A.z + gz], vel: [0.1, 0.5, 0.1], count: 10, life: 2.4, size: [0.2, 1.0], type: P.DUST, spread: 0.7, alpha: 0.22 });
  }
  const bear = new Creature(S, 'bear', quadruped({ ...BEASTS.pig, color: 0x4a3020, kind: BEASTS.dog.kind, len: 1.25, hip: 1.05, shoulder: 1.22, girth: 0.46, wide: 0.42, hump: 0.14, neck: 0.52, neckAngle: 0.22, headLen: 0.48, headR: 0.25, headDrop: 0.4, snout: 0.42, ears: 0.15, legR: 0.14, tail: 0.1 }), quadWalk(1.5, 0.4), { lods: 'beast', scale: 0.5 });
  const arena = loop(S, A.x + 8, A.z - 2, 9, 7, { n: 10, y: () => y0 });
  bear.walk(arena, 2, { speed: 1.1, spread: 0.5 });
  P_.sentry.walk(arena, 3, { speed: 1.4, spread: 1.5 });
  P_.centurion.place(A.x, A.z, 1.2, 1.1, y0);
  // arriving crowds and stalls outside
  const gatePts = [[A.x, A.z - A.b - mOut - 30], [A.x + 14, A.z - A.b - mOut - 8], [A.x + 40, A.z - A.b - mOut + 6], [A.x + 64, A.z - A.b - 14]];
  const id = lane(S, gatePts, 1.6);
  P_.tunic.walk(id, 18, { speed: 1.0, spread: 1.4 });
  P_.woman.walk(id, 14, { speed: 0.9, spread: 1.4 });
  P_.toga.walk(id, 8, { speed: 0.8, spread: 1.4 });
  for (let i = 0; i < 60; i++) {
    const x = A.x + r.range(-42, 42), z = A.z - A.b - mOut - r.range(3, 20);
    (i % 3 ? P_.talk : P_.talkW).place(x, z, r() * TAU, 1);
    if (i % 4 === 0) K.amphora.add(x + 1.2, z, 1);
  }
  S.point(A.x, y0 + 6, A.z - A.b - 8, 26, 0xffa850, 0.8, 0.2);
}

// ── villa with a mosaic court and fountain ────────────────────────────────
function villa(S, K, x, z, yaw) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const y = g.height(x, z) - 0.05;
  const W = 46, D = 36, t = 7, h = 5;
  const cw = W - t * 2, cd = D - t * 2;
  mb.push(x, y, z, yaw);
  mb.set(M.PLASTER, 0xe8d4a8, 1);
  mb.box(0, 0, -D / 2 + t / 2, W, h + 1.6, t);
  mb.box(-W / 2 + t / 2, 0, 0, t, h, cd);
  mb.box(W / 2 - t / 2, 0, 0, t, h, cd);
  for (const s of [-1, 1]) mb.box(s * (W / 4 + 2), 0, D / 2 - t / 2, W / 2 - 4, h, t);
  mb.set(M.TILE, 0xb4502c);
  mb.hip(0, h + 1.6, -D / 2 + t / 2, W, t, 2.1, 0.7);
  mb.hip(-W / 2 + t / 2, h, 0, t, cd + 1, 1.9, 0.6);
  mb.hip(W / 2 - t / 2, h, 0, t, cd + 1, 1.9, 0.6);
  for (const s of [-1, 1]) mb.hip(s * (W / 4 + 2), h, D / 2 - t / 2, W / 2 - 4, t, 1.9, 0.6);
  // entrance porch
  mb.set(M.MARBLE, 0xe8e0d0);
  for (const s of [-3.6, -1.2, 1.2, 3.6]) column(mb, s, 0, D / 2 + 0.6, 0.28, 4.1, { order: 1, seg: 10 });
  mb.box(0, 4.1, D / 2 - 0.4, 8.6, 0.5, 3.0);
  mb.set(M.TILE, 0xb4502c);
  mb.gable(0, 4.6, D / 2 - 0.4, 8.6, 3.0, 1.3, 0.3);
  // windows outside
  for (let side = 0; side < 4; side++) onFace(mb, side, W, D, (fw) => {
    mb.set(M.PLASTER, 0x8a3220);
    if (side) panel(mb, 0, 0, fw, 1.2, 0.02);
    for (let u = -fw / 2 + 3; u < fw / 2 - 2; u += 5) if (side !== 0 || Math.abs(u) > 6) opening(mb, u, 2.0, 0.9, 1.5, { arched: true, frame: M.MARBLE, frameColor: 0xd8d0c0, shutters: r() < 0.4 ? 0x4a6a54 : null });
  });
  // peristyle
  mb.set(M.MOSAIC, 0xffffff, 0, 34);
  mb.quad([-cw / 2, 0.08, cd / 2 + t], [cw / 2, 0.08, cd / 2 + t], [cw / 2, 0.08, -cd / 2], [-cw / 2, 0.08, -cd / 2], [[0, 0], [cw, 0], [cw, cd + t], [0, cd + t]]);
  const cols = (x0, z0, x1, z1) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 3.1));
    for (let i = 0; i <= n; i++) column(mb, lerp(x0, x1, i / n), 0.1, lerp(z0, z1, i / n), 0.24, 3.6, { color: 0xece4d4, order: 1, seg: 10 });
  };
  const ix = cw / 2 - 2.6, iz = cd / 2 - 2.6;
  cols(-ix, -iz, ix, -iz);
  cols(-ix, iz, ix, iz);
  cols(-ix, -iz, -ix, iz);
  cols(ix, -iz, ix, iz);
  mb.set(M.TILE, 0xa8482a);
  const O = [[-cw / 2, 4.6, cd / 2], [cw / 2, 4.6, cd / 2], [cw / 2, 4.6, -cd / 2], [-cw / 2, 4.6, -cd / 2]];
  const I = [[-ix + 0.4, 3.7, iz - 0.4], [ix - 0.4, 3.7, iz - 0.4], [ix - 0.4, 3.7, -iz + 0.4], [-ix + 0.4, 3.7, -iz + 0.4]];
  for (let i = 0; i < 4; i++) mb.quad(O[i], O[(i + 1) % 4], I[(i + 1) % 4], I[i]);
  // frescoed walls under the roof
  const fres = (cx, cz, ry, i) => {
    const uv = AT.fresco(i);
    mb.set(M.ATLAS, 0xffffff, 0, 30);
    mb.push(cx, 0, cz, ry);
    panel(mb, 0, 1.0, 4.6, 2.3, 0.03, [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
    mb.pop();
  };
  for (let i = -2; i <= 2; i++) fres(i * 5.2, -cd / 2, 0, (i + 6) % 4);
  for (let i = -1; i <= 1; i++) {
    fres(-cw / 2, i * 6, PI / 2, (i + 1) % 4);
    fres(cw / 2, i * 6, -PI / 2, (i + 3) % 4);
  }
  // fountain, pool and garden beds
  mb.set(M.MARBLE, 0xe8e0d0);
  for (const [bx, bz, bw, bd] of [[0, -2.4, 9.4, 0.5], [0, 2.4, 9.4, 0.5], [-4.6, 0, 0.5, 5.2], [4.6, 0, 0.5, 5.2]]) mb.box(bx, 0, bz, bw, 0.55, bd);
  mb.lathe(0, 0, [[0.55, 0.1], [0.22, 1.1], [0.95, 1.35], [1.0, 1.52], [0.15, 1.55], [0.1, 2.0]], 16);
  for (const sx of [-1, 1]) {
    mb.set(M.SOIL, 0x4a3420);
    mb.box(sx * 7.6, 0.05, 0, 3.0, 0.25, 7);
    mb.set(M.MARBLE, 0xd8d0c0);
    statue(mb, sx * 7.6, 0.1, -4.6, -PI / 2, { mat: M.MARBLE, color: 0xf0ebe0, h: 1.8, plinth: 1.1 });
  }
  mb.pop();
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const T = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  const [fx, fz] = T(0, 0);
  S.water.disc(fx, fz, 2.25, y + 0.42, 0.05, 20, 2);
  S.particles.emit({ pos: [fx, y + 2.0, fz], vel: [0, 2.6, 0], count: 120, life: 0.95, size: [0.05, 0.09], type: P.SPRAY, spread: 0.12, gravity: 6.5, alpha: 0.95 });
  for (const sx of [-1, 1]) for (let i = 0; i < 18; i++) {
    const [px, pz] = T(sx * 7.6 + r.range(-1.2, 1.2), r.range(-3.2, 3.2));
    S.flora.add(i % 3 ? 'flower' : 'laurel', px, pz, i % 3 ? 1.2 : 0.35, null, y + 0.3);
  }
  const at = (cr, u, v, face) => { const [px, pz] = T(u, v); cr.place(px, pz, face ?? r() * TAU, 1, y + 0.1); };
  at(P_.sitG, -6, 5.5, PI / 2);
  at(P_.sitW, -4.4, 5.8, PI / 2);
  at(P_.talk, 5.5, -5.5);
  at(P_.talkW, 6.6, -5.0);
  at(P_.carry, -9, -2);
  at(P_.stand, 0, D / 2 + 3 - t);
  at(P_.child, 3, 5);
  const garden = loop(S, x, z, 7, 5, { n: 10, y: () => y + 0.1 });
  P_.woman.walk(garden, 2, { speed: 0.5 });
  P_.porter.walk(garden, 2, { speed: 0.7 });
  for (let i = 0; i < 10; i++) { const [px, pz] = T(r.range(-20, 20), D / 2 + r.range(1.5, 4)); K.amphora.add(px, pz, 1.1); }
  g.markRect(x, z, W / 2 + 2, D / 2 + 3, yaw, OCC.BUILD);
}

// ── carts, legion, travellers on the paved road ───────────────────────────
function cartModel(mb, l, load) {
  const n = l ? 7 : 14;
  mb.set(M.TIMBER, 0x7a5430);
  mb.box(0, 0.78, 0, 2.4, 0.14, 1.35);
  for (const s of [-1, 1]) {
    mb.box(0, 0.92, s * 0.66, 2.4, 0.5, 0.07);
    // spoked wheels
    mb.set(M.TIMBER, 0x5a3c20);
    mb.tube(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU; return [Math.cos(a) * 0.62, 0.65 + Math.sin(a) * 0.62, s * 0.82]; }), 0.065, 6, false);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * PI + 0.3;
      mb.beam([Math.cos(a) * 0.6, 0.65 + Math.sin(a) * 0.6, s * 0.82], [-Math.cos(a) * 0.6, 0.65 - Math.sin(a) * 0.6, s * 0.82], 0.07);
    }
    mb.set(M.TIMBER, 0x7a5430);
  }
  mb.beam([1.2, 0.82, 0.35], [3.5, 1.05, 0.0], 0.09);
  mb.beam([1.2, 0.82, -0.35], [3.5, 1.05, 0.0], 0.09);
  if (load === 0) {
    mb.set(M.POTTERY, 0xb06a42);
    for (let i = 0; i < (l ? 4 : 9); i++) mb.lathe(-0.8 + (i % 3) * 0.7, -0.38 + Math.floor(i / 3) * 0.38, [[0.05, 0.92], [0.18, 1.2], [0.17, 1.45], [0.06, 1.66], [0.08, 1.75]], l ? 6 : 9);
  } else if (load === 1) {
    mb.set(M.FABRIC, 0xc8b080);
    for (let i = 0; i < 6; i++) mb.ellipsoid(-0.75 + (i % 3) * 0.72, 1.15 + Math.floor(i / 3) * 0.28, 0, 0.38, 0.24, 0.55, l ? 6 : 10, 5);
  } else {
    mb.set(M.THATCH, 0xd8b058);
    mb.ellipsoid(0, 1.45, 0, 1.3, 0.75, 0.8, l ? 8 : 14, 8);
  }
}

function roads(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const v = new THREE.Vector3(), t = new THREE.Vector3();
  const oxOpt = { lods: 'beast', scale: 0.8, belly: 0.9 };
  const ox = new Creature(S, 'oxR', quadruped(BEASTS.ox), quadWalk(1.7, 0.34), oxOpt);
  const horse = new Creature(S, 'horseR', quadruped(BEASTS.horse), quadWalk(2.0, 0.42), { lods: 'beast', scale: 0.6, belly: 0.9 });
  ROADS.forEach((road, ri) => {
    const line = new Polyline(road.map((p) => new THREE.Vector3(p[0], 0, p[1])));
    // cart ruts worn into the paving, and kerbstones
    for (const off of [-0.72, 0.72]) {
      const pts = [];
      for (let s = 0; s <= line.length; s += 6) {
        line.at(Math.min(s, line.length - 0.01), v);
        line.tangent(Math.min(s, line.length - 0.01), t);
        pts.push([v.x - t.z * off, v.z + t.x * off]);
      }
      let seg = [];
      for (const p of pts) {
        if (riverDist(p[0], p[1]).edge > 12) seg.push(p);
        else { if (seg.length > 1) ribbon(S, seg, 0.17, M.SOIL, 0x57493a, { lift: 0.035, detail: 2 }); seg = []; }
      }
      if (seg.length > 1) ribbon(S, seg, 0.17, M.SOIL, 0x57493a, { lift: 0.035, detail: 2 });
    }
    mb.set(M.ASHLAR, 0xc0b498);
    mb.detail(2);
    for (let s = 1; s < line.length; s += 1.6) {
      line.at(s, v);
      line.tangent(s, t);
      for (const side of [-1, 1]) {
        const x = v.x - t.z * 3.4 * side, z = v.z + t.x * 3.4 * side;
        if (riverDist(x, z).edge < 12) continue;
        mb.push(x, g.height(x, z) - 0.08, z, Math.atan2(-t.z, t.x));
        mb.box(0, 0, 0, 1.45, 0.3, 0.34);
        mb.pop();
      }
    }
    mb.detail(0);
    if (ri === 2) return; // bridge traffic handled separately
    const pts = road.filter(([x, z]) => riverDist(x, z).edge > 8);
    const id = lane(S, pts, 1.55);
    const len = S.paths.length(id);
    P_.tunic.walk(id, Math.round(len / 60), { speed: 1.15, spread: 0.7 });
    P_.woman.walk(id, Math.round(len / 90), { speed: 1.0, spread: 0.7 });
    P_.porter.walk(id, Math.round(len / 110), { speed: 0.95, spread: 0.6 });
    // ox carts in step with their teams
    const carts = ri === 0 ? 7 : 2;
    for (let c = 0; c < carts; c++) {
      const s0 = ((c + r() * 0.5) / carts) * len;
      const speed = 0.9;
      fleet(S, `cart${c % 3}`, (m, l) => cartModel(m, l, c % 3), { path: id, count: 1, start: s0, speed, ranges: [[0, 0, 180, 230], [180, 230, 900, 1000]] });
      const o = { speed, jitter: 0, spread: 0, scaleVar: 0.02, start: s0 + 3.6, gap: 1 };
      ox.walk(id, 1, { ...o, lateral: 0.5 });
      ox.walk(id, 1, { ...o, lateral: -0.5 });
      P_.stand.walk(id, 1, { ...o, start: s0 + 1.5, lateral: 1.6 });
    }
    horse.walk(id, ri === 0 ? 8 : 3, { speed: 2.2, spread: 0.4 });
  });
  // a century on the march
  const road = ROADS[0].filter(([x]) => x <= -200);
  const id = lane(S, road, 1.6);
  const start = 90, speed = 1.35;
  for (let file = 0; file < 4; file++) {
    P_.legion.walk(id, 20, { speed, jitter: 0, spread: 0, scaleVar: 0.02, start, gap: 1.35, lateral: -1.2 + file * 0.8 });
  }
  P_.centurion.walk(id, 1, { speed, jitter: 0, spread: 0, start: start + 30, gap: 1 });
  P_.centurion.walk(id, 2, { speed, jitter: 0, spread: 0, start: start + 28.4, gap: 0.1, lateral: 0.9 });
  horse.walk(id, 1, { speed, jitter: 0, spread: 0, start: start + 34, gap: 1 });
  // milestones
  mb.set(M.ASHLAR, 0xd0c4a8);
  for (const x of [-760, -600, -440, 420, 600]) {
    const z = x < 0 ? 114 + (x + 600) * -0.06 : 150;
    mb.cyl(x, g.height(x, z + 4.6) - 0.2, z + 4.6, 0.34, 0.3, 1.9, 12, true, true);
  }
}

// ── galley, merchantmen and boats ─────────────────────────────────────────
function riverLife(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const pts = [], deckPts = [];
  const a = new THREE.Vector3(), t = new THREE.Vector3();
  const sA = RIVER.nearest(520, 430).s, sB = RIVER.nearest(-210, 265).s;
  for (let s = sA; s <= sB; s += 14) {
    RIVER.at(s, a);
    pts.push([a.x, 0, a.z]);
    deckPts.push([a.x, 1.55, a.z]);
  }
  const water = S.paths.addLane(pts, 11);
  const deck = S.paths.addLane(deckPts, 11);
  const len = S.paths.length(water);
  const speed = 2.6;
  galley(S, K, water, deck, 30, speed);
  galley(S, K, water, deck, 30 + len / 2, speed);
  // merchantmen under square sail
  const merchant = (m, l) => {
    hullShape(m, l, 17, 5.2, 2.1, 0x6a4428);
    m.set(M.TIMBER, 0x8a6438);
    m.cyl(0.5, 1.2, 0, 0.18, 0.12, 10.5, l ? 6 : 10, true, true);
    m.beam([0.5, 9.8, -4.2], [0.5, 9.8, 4.2], 0.14);
    m.set(M.FABRIC, 0xe0cca0, 1, 0, 0.12);
    const n = l ? 4 : 10;
    for (let i = 0; i < n; i++) {
      const z0 = -4 + (i * 8) / n, z1 = -4 + ((i + 1) * 8) / n;
      const b0 = Math.sin((i / n) * PI) * 1.2, b1 = Math.sin(((i + 1) / n) * PI) * 1.2;
      m.sheet([0.7 + b0, 4.2, z0], [0.7 + b1, 4.2, z1], [0.65, 9.7, z1], [0.65, 9.7, z0], [[i, 0], [i + 1, 0], [i + 1, 5], [i, 5]]);
    }
    m.set(M.POTTERY, 0xb06a42);
    for (let i = 0; i < (l ? 4 : 18); i++) m.lathe(-5 + (i % 6) * 0.65, -1.1 + Math.floor(i / 6) * 1.05, [[0.05, 1.2], [0.22, 1.55], [0.2, 1.85], [0.07, 2.1], [0.09, 2.2]], l ? 6 : 9);
    m.set(M.FABRIC, 0xc8b080);
    for (let i = 0; i < 5; i++) m.ellipsoid(2.5 + i * 0.7, 1.5, -0.9 + (i % 2) * 1.7, 0.5, 0.35, 0.55, 8, 5);
  };
  fleet(S, 'merchant', merchant, { path: water, count: 3, start: 30 + len * 0.25, gap: len * 0.25, speed: 1.8, ranges: [[0, 0, 300, 360], [300, 360, 1e7, 1e7 + 1]] });
  for (let i = 0; i < 3; i++) P_.stand.walk(deck, 1, { speed: 1.8, jitter: 0, spread: 0, start: 30 + len * 0.25 + i * len * 0.25 - 5.5, gap: 1 });
  const wake = (s0, sp, k) => (time) => {
    const s = (s0 + sp * time) % len;
    S.paths.at(water, s, a);
    S.paths.tangent(water, s, t);
    return { x: a.x, z: a.z, heading: Math.atan2(t.z, t.x), strength: k };
  };
  S.boats.push(wake(30, speed, 1.0), wake(30 + len / 2, speed, 1.0));
  for (let i = 0; i < 3; i++) S.boats.push(wake(30 + len * (0.25 + i * 0.25), 1.8, 0.6));
  // small boats west of the bridge, fishing
  const west = [];
  for (let s = RIVER.nearest(-400, 188).s; s <= RIVER.nearest(-840, 268).s; s += 14) {
    RIVER.at(s, a);
    west.push([a.x, 0, a.z]);
  }
  const wid = S.paths.addLane(west, 14);
  const wdeck = S.paths.addLane(west.map((p) => [p[0], 0.35, p[2]]), 14);
  const skiff = (m, l) => {
    hullShape(m, l, 7, 2.1, 0.8, 0x5c3a22);
    m.set(M.NET, 0x6a5c40);
    m.ellipsoid(1.4, 0.6, 0, 0.8, 0.2, 0.6, 8, 4);
    m.set(M.TIMBER, 0x7a5a30);
    for (const s of [-1, 1]) m.beam([-0.4, 0.8, s * 0.7], [-1.6, -0.2, s * 2.2], 0.08);
  };
  fleet(S, 'skiff', skiff, { path: wid, count: 5, start: 12, speed: 1.2 });
  P_.rower.walk(wdeck, 5, { speed: 1.2, jitter: 0, spread: 0, start: 11.6, gap: S.paths.length(wid) / 5 });
  // quay with a wharf crane below the town
  const x = 120;
  const s = RIVER.nearest(x, 500).s;
  const [qx, qz] = bank(s, s + 1, -1, -1, 1)[0];
  RIVER.tangent(s, t);
  const yaw = Math.atan2(-t.z, t.x);
  mb.push(qx, 0, qz, yaw);
  mb.set(M.ASHLAR, 0xc8b894);
  mb.box(0, -5, -1, 64, 8.4, 7);
  mb.set(M.TIMBER, 0x4c3420);
  for (let i = -15; i <= 15; i++) mb.cyl(i * 2.1, -4, 2.8, 0.18, 0.18, 6.4, 8, true, true);
  // treadwheel crane
  mb.set(M.TIMBER, 0x6a4a2c);
  for (const sx of [-1.2, 1.2]) mb.beam([sx, 3.4, -2.2], [0, 11, 1.4], 0.3);
  mb.beam([0, 11, 1.4], [0, 3.4, -4.4], 0.22);
  for (const sx of [-0.8, 0.8]) mb.tube(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * TAU; return [sx, 5.4 + Math.sin(a) * 1.9, -2 + Math.cos(a) * 1.9]; }), 0.1, 6, false);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    mb.beam([-0.8, 5.4 + Math.sin(a) * 1.9, -2 + Math.cos(a) * 1.9], [0.8, 5.4 + Math.sin(a) * 1.9, -2 + Math.cos(a) * 1.9], 0.1);
  }
  mb.set(M.FABRIC, 0x8a7850);
  mb.beam([0, 11, 1.4], [0, 6.0, 3.6], 0.05);
  mb.set(M.TIMBER, 0x8a6438);
  mb.box(0, 5.2, 3.6, 1.1, 0.8, 1.1);
  mb.pop();
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  for (let i = 0; i < 40; i++) {
    const u = r.range(-30, 30), v2 = r.range(-4, 1.4);
    const px = qx + c * u + sn * v2, pz = qz - sn * u + c * v2;
    if (i % 3 === 0) K.barrel.add(px, pz, 1, null, 3.4); else if (i % 3 === 1) K.amphora.add(px, pz, 1.1, null, 3.4); else K.basket.add(px, pz, 1.2, null, 3.4);
  }
  const quayPts = [];
  for (let u = -28; u <= 28; u += 7) quayPts.push([qx + c * u + sn * -0.5, 3.42, qz - sn * u + c * -0.5]);
  const q = S.paths.addLane(quayPts, 1.4);
  P_.porter.walk(q, 12, { speed: 0.9, spread: 0.6 });
  P_.tunic.walk(q, 6, { speed: 1.1, spread: 0.6 });
  g.markCircle(qx, qz, 8, OCC.BUILD);
}

// clinker hull facing +x, waterline at y = 0
function hullShape(m, l, L, B, H, color) {
  const n = l ? 8 : 20;
  const sec = (u) => {
    const w = (B / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.4)), 0.7);
    const sheer = H * 0.5 + Math.pow(Math.abs(u), 3) * H * 0.55;
    return [
      [u * L / 2, sheer, w],
      [u * L / 2, H * 0.1, w * 0.9],
      [u * L / 2, -H * 0.35, w * 0.45],
      [u * L / 2, -H * 0.45, 0],
    ];
  };
  for (let i = 0; i < n; i++) {
    const a = sec((i / n) * 2 - 1), b = sec(((i + 1) / n) * 2 - 1);
    for (let k = 0; k < 3; k++) {
      m.set(M.TIMBER, k === 0 ? color : 0x2c1c10, 1, 20);
      m.quad(a[k + 1], b[k + 1], b[k], a[k]);
      const mir = (p) => [p[0], p[1], -p[2]];
      m.quad(mir(b[k + 1]), mir(a[k + 1]), mir(a[k]), mir(b[k]));
    }
    m.set(M.TIMBER, 0x8a6a40, 1);
    m.quad([a[0][0], H * 0.35, a[0][2] * 0.95], [b[0][0], H * 0.35, b[0][2] * 0.95], [b[0][0], H * 0.35, -b[0][2] * 0.95], [a[0][0], H * 0.35, -a[0][2] * 0.95]);
    m.set(M.TIMBER, 0x3a2414);
    for (const s of [1, -1]) m.beam([a[0][0], a[0][1] + 0.05, s * a[0][2]], [b[0][0], b[0][1] + 0.05, s * b[0][2]], 0.16);
  }
}

// a 35 m rowing galley: its own moving group with two banks of oars
function galley(S, K, water, deck, s0, speed) {
  const group = new THREE.Group();
  S.group.add(group);
  const hull = new MB(16000);
  hullShape(hull, 0, 35, 5.6, 2.6, 0x7a2c1c);
  hull.set(M.BRONZE, 0x9a7430, 1);
  hull.tube([[16.5, 0.1, 0], [19.2, 0.0, 0]], (u) => 0.34 - u * 0.28, 8, true);
  for (const s of [-1, 1]) {
    hull.set(M.PLAIN, 0xe8e4d8);
    hull.ellipsoid(14.2, 1.15, s * 1.62, 0.62, 0.36, 0.14, 12, 8);
    hull.set(M.PLAIN, 0x101014);
    hull.ellipsoid(14.4, 1.15, s * 1.72, 0.2, 0.22, 0.1, 10, 7);
    hull.set(M.GOLD, 0xd8a838);
    hull.beam([-14, 2.1, s * 1.9], [14, 1.9, s * 2.0], 0.14);
    // shields hung along the rail
    for (let i = -6; i <= 6; i++) {
      hull.set(i % 2 ? M.PLAIN : M.BRONZE, i % 2 ? 0x8a1c14 : 0xa88438, 1);
      hull.ellipsoid(i * 1.75, 1.85, s * 2.72, 0.52, 0.52, 0.09, 12, 6);
    }
  }
  // stern fan and bow post
  hull.set(M.TIMBER, 0x7a2c1c);
  hull.tube([[-16.6, 2.2, 0], [-18.2, 3.6, 0], [-17.9, 5.2, 0], [-16.6, 5.6, 0]], (u) => 0.4 - u * 0.2, 8, true);
  hull.tube([[16.4, 2.0, 0], [17.4, 3.4, 0], [17.0, 4.2, 0]], (u) => 0.3 - u * 0.18, 8, true);
  hull.set(M.GOLD, 0xd8a838);
  for (let i = 0; i < 5; i++) hull.tube([[-17.4, 4.6, 0], [-16.0 + i * 0.2, 5.4 + i * 0.3, (i - 2) * 0.5]], 0.07, 5, true);
  // mast, yard and striped sail
  hull.set(M.TIMBER, 0x8a6438);
  hull.cyl(1, 1.0, 0, 0.26, 0.17, 14, 10, true, true);
  hull.beam([1, 12.6, -6.2], [1, 12.6, 6.2], 0.2);
  for (let i = 0; i < 12; i++) {
    const z0 = -6 + i, z1 = z0 + 1;
    const b0 = Math.sin((i / 12) * PI) * 1.6, b1 = Math.sin(((i + 1) / 12) * PI) * 1.6;
    hull.set(M.FABRIC, i % 2 ? 0xa82c1c : 0xe8dcc0, 0, 0, 0.08);
    hull.sheet([1.2 + b0, 5.4, z0], [1.2 + b1, 5.4, z1], [1.15, 12.5, z1], [1.15, 12.5, z0], [[i, 0], [i + 1, 0], [i + 1, 7], [i, 7]]);
  }
  hull.set(M.FABRIC, 0xa81c14, 0, 0, 1);
  hull.sheet([1, 14.0, 0], [-1.6, 13.8, 0], [-1.6, 14.8, 0], [1, 15.0, 0], [[0, 0], [2.6, 0], [2.6, 1], [0, 1]]);
  // stern cabin and steering oars
  hull.set(M.FABRIC, 0x7a1c5a);
  hull.box(-13, 2.9, 0, 3.4, 0.2, 2.6);
  hull.set(M.GOLD, 0xc89830);
  for (const sx of [-14.5, -11.5]) for (const sz of [-1.2, 1.2]) hull.box(sx, 1.0, sz, 0.12, 1.9, 0.12);
  hull.set(M.TIMBER, 0x6a4a2c);
  for (const s of [-1, 1]) hull.beam([-14, 2.2, s * 2.0], [-18, -1.2, s * 3.0], 0.2);
  for (const mesh of hull.build(S.mats, group)) S.add(mesh, { box: S.box, cast: true, refl: true, bake: false });
  // oars: one sheared group per side so every blade swings about its own thole
  const banks = [-1, 1].map((side) => {
    const sub = new THREE.Group();
    sub.matrixAutoUpdate = false;
    group.add(sub);
    const m = new MB(8000);
    for (let i = 0; i < 22; i++) {
      const x = -11.5 + i * 1.05;
      m.set(M.TIMBER, 0xa88458);
      m.beam([x, 1.55, side * 1.7], [x, -0.15, side * 6.0], 0.09);
      m.set(M.TIMBER, 0x8a2c1c);
      m.beam([x, 0.12, side * 5.35], [x, -0.42, side * 6.7], 0.34, 0.07);
    }
    for (const mesh of m.build(S.mats, sub)) S.add(mesh, { box: S.box, cast: true, refl: true, bake: false });
    return { sub, side };
  });
  const p = new THREE.Vector3(), t = new THREE.Vector3(), p2 = new THREE.Vector3();
  const len = S.paths.length(water);
  const shear = new THREE.Matrix4(), rot = new THREE.Matrix4(), t0 = new THREE.Matrix4(), t1 = new THREE.Matrix4();
  S.animate((time) => {
    const s = (s0 + speed * time) % len;
    S.paths.at(water, (s - 9 + len) % len, p);
    S.paths.at(water, (s + 9) % len, p2);
    group.position.set((p.x + p2.x) / 2, 0.15 + Math.sin(time * 1.1 + s0) * 0.06, (p.z + p2.z) / 2);
    t.subVectors(p2, p);
    group.rotation.set(Math.sin(time * 0.9 + s0) * 0.012, Math.atan2(-t.z, t.x), 0);
    group.updateMatrix();
    for (const { sub, side } of banks) {
      const ph = time * 2.4;
      const sweep = Math.sin(ph) * 0.28 * side;
      const lift = (Math.max(0, Math.cos(ph)) * 0.16 - 0.02) * -side;
      // pivot line at y = 1.5, z = ±2.3
      shear.set(1, 0, sweep, -sweep * side * 2.3, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
      t0.makeTranslation(0, -1.5, -side * 2.3);
      t1.makeTranslation(0, 1.5, side * 2.3);
      rot.makeRotationX(lift);
      sub.matrix.copy(t1).multiply(rot).multiply(t0).multiply(shear);
      sub.matrixWorldNeedsUpdate = true;
    }
  });
  // oarsmen, helmsman and marines ride along
  const o = { speed, jitter: 0, spread: 0, scaleVar: 0.03 };
  K.people.rower.walk(deck, 11, { ...o, start: s0 - 10.5, gap: 2.1, lateral: 1.35 });
  K.people.rower.walk(deck, 11, { ...o, start: s0 - 10.5, gap: 2.1, lateral: -1.35 });
  K.people.centurion.walk(deck, 1, { ...o, start: s0 + 12, gap: 1 });
  K.people.sentry.walk(deck, 2, { ...o, start: s0 - 13.6, gap: 1.4 });
}

// ── vineyard workers, flocks, fires and birds ─────────────────────────────
function country(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  for (const [x0, z0, x1, z1] of VINEYARDS) {
    if (x1 - x0 < 40) continue;
    for (let i = 0; i < 14; i++) {
      const x = r.range(x0, x1), z = r.range(z0, z1);
      if (!g.free(x, z, OCC.BUILD | OCC.ROAD | OCC.WATER)) continue;
      (i % 3 ? P_.work : P_.kneel).place(x, z, r() * TAU, 1);
      K.basket.add(x + 0.9, z + 0.4, 1);
    }
    P_.porter.walk(lane(S, [[x0 + 4, z0 - 3], [x1 - 4, z0 - 3], [x1 + 3, z1 - 8]], 0.5), 4, { speed: 0.9 });
  }
  // farmsteads
  for (const [x, z, yaw] of [[-640, 55, 0.2], [-420, -40, 1.4], [420, 560, -0.5], [-780, 180, 0.1], [560, 110, 0.9], [-300, 680, -0.2], [120, 800, 0.1], [-520, 640, 0.6]]) {
    if (!g.free(x, z, OCC.WATER | OCC.BUILD | OCC.ROAD)) continue;
    domus(S, K, x, z, yaw, r.range(14, 18), r.range(12, 15), false);
    for (let i = 0; i < 7; i++) K.amphora.add(x + r.range(-12, 12), z + r.range(9, 14), 1.1);
    fire(S, x + 11, z + 9, { size: 0.45, light: 4 });
    P_.sit.place(x + 12.5, z + 9, PI, 1);
    P_.work.place(x - 9, z + 12, r() * TAU, 1);
  }
  const sheepG = new Creature(S, 'sheepR', quadruped(BEASTS.sheep), quadGraze(-1.0), { lods: 'small', scale: 0.25 });
  const sheepW = new Creature(S, 'sheepRW', quadruped(BEASTS.sheep), quadWalk(0.8, 0.45), { lods: 'small', scale: 0.25 });
  const cowG = new Creature(S, 'cowR', quadruped(BEASTS.cow), quadGraze(-0.9), { lods: 'beast', scale: 0.7, belly: 0.9, pattern: 0xd8cfc0, stripes: 0.35 });
  for (const [x, z] of [[-200, -60], [-730, 300], [260, 720], [450, 40], [-120, -90], [620, 260], [-380, 720]]) {
    for (let i = 0; i < 24; i++) {
      const px = x + r.range(-22, 22), pz = z + r.range(-16, 16);
      if (g.free(px, pz, OCC.WATER | OCC.BUILD | OCC.ROAD | OCC.FIELD)) sheepG.place(px, pz, r() * TAU, r.range(0.8, 1.1));
    }
    sheepW.walk(loop(S, x, z, 24, 18), 6, { speed: 0.5, spread: 2 });
    P_.stand.place(x + 14, z + 12, r() * TAU, 1);
  }
  for (let i = 0; i < 24; i++) {
    const x = -620 + r.range(-70, 70), z = 130 + r.range(10, 40);
    if (g.free(x, z, OCC.WATER | OCC.BUILD | OCC.ROAD | OCC.FIELD) && riverDist(x, z).edge > 6) cowG.place(x, z, r() * TAU);
  }
  // cooking smoke over the town
  for (let i = 0; i < 40; i++) {
    const x = r.range(TOWN.x0, TOWN.x1), z = r.range(TOWN.z0, TOWN.z1);
    S.particles.emit({ pos: [x, g.height(x, z) + 6, z], vel: [0, 1.0, 0], count: 8, life: 10, size: [0.5, 3.0], type: P.SMOKE, spread: 0.2, alpha: 0.13 });
  }
  const swallow = { span: 0.34, body: 0.18, color: 0x14141e, wing: 0x202030, beak: 0x202020, tail: 0.12, scale: 0.1 };
  const pigeon = { span: 0.62, body: 0.3, color: 0x9a9aa4, wing: 0x7a7a88, beak: 0x30282c, tail: 0.14, scale: 0.15 };
  const eagle = { span: 2.2, body: 0.8, color: 0x3c2a1a, wing: 0x2c1e12, beak: 0xd0a030, tail: 0.35, scale: 0.35 };
  flock(S, 'swallow', { model: swallow, count: 40, at: [-262, 30, 240], rx: 60, rz: 90, speed: 13, rate: 6, amp: 0.8, gap: 2, spread: 8 });
  flock(S, 'pigeonR', { model: pigeon, count: 36, at: [48, 24, 135], rx: 55, rz: 42, speed: 10, rate: 4.5, amp: 0.8, gap: 1.5, spread: 3 });
  flock(S, 'pigeonR', { model: pigeon, count: 30, at: [AMPH.x, 46, AMPH.z], rx: 75, rz: 60, speed: 10, rate: 4.2, amp: 0.8, gap: 2, spread: 4, dir: -1 });
  flock(S, 'eagle', { model: eagle, count: 3, at: [0, 270, -420], rx: 180, rz: 150, speed: 12, rate: 0.6, amp: 0.18, gap: 90, spread: 18 });
}

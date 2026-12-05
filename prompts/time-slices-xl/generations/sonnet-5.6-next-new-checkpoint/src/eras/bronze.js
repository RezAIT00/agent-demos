// ───────────────────────────────────────────────────────────────────────────
// 2500 BC. A stepped mud-brick ziggurat on the hill; a dense town of flat-
// roofed courtyard houses with a market, kilns, granaries and looms; canals
// lifted by shadufs into barley; ox ploughs, reed boats and fishermen.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GM, OCC } from '../ground.js';
import { M } from '../mesh.js';
import { LEAF } from '../textures.js';
import { P } from '../particles.js';
import { groundCover } from '../flora.js';
import { Creature, palette } from '../rigs.js';
import { quadruped, quadWalk, quadGraze, quadStand, BEASTS, ANIM, human } from '../models.js';
import { RIVER, riverDist, HILL } from '../landform.js';
import { Polyline, TAU, PI, clamp, lerp, smoothstep, fbm2, noise2, rng, pointInPoly } from '../util.js';
import { onFace, panel, opening, parapet, stairs, crenels } from '../arch.js';
import { rocks, pebbles, route, lane, loop, bank, flock, fire, footprints, ribbon, propSet, fleet, mover } from './common.js';

const CANALS = [
  [[298, 545], [292, 600], [255, 660], [250, 740], [200, 800], [60, 830]],
  [[-420, 190], [-428, 130], [-405, 70], [-420, 0], [-470, -50], [-560, -70]],
  [[455, 488], [500, 420], [495, 300], [450, 200], [440, 80], [380, 10]],
  [[-140, 332], [-150, 380], [-200, 430], [-290, 455], [-390, 520], [-520, 540]],
];
const SIDE_CANALS = [
  [[292, 600], [380, 620], [470, 610]], [[250, 740], [160, 720], [60, 735]],
  [[-405, 70], [-340, 60], [-310, 55]], [[-420, 0], [-520, 20], [-640, 5]],
  [[495, 300], [560, 290], [640, 300]], [[440, 80], [520, 60], [620, 70]],
  [[-200, 430], [-190, 540], [-230, 640]], [[-390, 520], [-420, 620], [-520, 650]],
];
// cultivated plots [cx, cz, w, d, angle, crop]  crop 1 ripe, 2 young, 3 greens, 4 stubble, 7 ploughed
const PLOTS = [];
{
  const r = rng(2500);
  const blocks = [[-830, -40, -450, 150], [-400, 80, -300, 150], [-660, 330, -330, 500], [-640, 560, -250, 690], [-180, 400, 0, 620], [60, 560, 220, 700], [300, 640, 480, 760], [350, 60, 640, 280], [500, 320, 700, 480], [-150, 660, 120, 790], [-800, 20, -480, 160]];
  for (const [x0, z0, x1, z1] of blocks) {
    const ang = r.range(-0.25, 0.25);
    for (let x = x0; x < x1 - 30; x += 56)
      for (let z = z0; z < z1 - 20; z += 38) {
        const cx = x + 27 + r.range(-4, 4), cz = z + 18 + r.range(-3, 3);
        const c = r();
        PLOTS.push([cx, cz, 47, 30, ang, c < 0.46 ? 1 : c < 0.62 ? 2 : c < 0.72 ? 3 : c < 0.84 ? 4 : 7]);
      }
  }
}
const rectPoly = (cx, cz, w, d, a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => [cx + c * x + s * z, cz - s * x + c * z]);
};
const plotOk = (g, p) => {
  const poly = rectPoly(p[0], p[1], p[2] + 4, p[3] + 4, p[4]);
  return poly.every(([x, z]) => riverDist(x, z).edge > 9 && Math.hypot(x, z) < 955 && g.free(x, z, OCC.WATER | OCC.PLAZA | OCC.BUILD | OCC.KEEP) && g.height(x, z) < 9);
};

// the processional way up the hill to the sanctuary
const WAY = [[0, 12], [-8, -60], [-96, -140], [-80, -178], [60, -228], [52, -268], [4, -300], [0, -338]];
const TOWN = { x0: -272, x1: 332, z0: 14, z1: 300 };
const inTown = (x, z) => x > TOWN.x0 && x < TOWN.x1 && z > TOWN.z0 && z < TOWN.z1 && riverDist(x, z).edge > 30;
const MARKET = { x: 66, z: 212, hw: 40, hd: 36 };

export default {
  label: '2500 BC',
  baseMat: GM.DRY,
  water: 'silt',
  haze: [0.78, 0.66, 0.50, 0.00017],
  terrain: { rockTint: [1.38, 1.04, 0.70] },
  fallTint: [0.30, 0.34, 0.24],

  shape(S) {
    const g = S.ground;
    S.zigY = g.height(0, -420);
    g.flattenCircle(0, -420, 92, S.zigY, 36);
    S.way = g.gradeAlong(WAY, 6, 12, 5);
    for (const c of CANALS) g.carveAlong(c, 3.4, -1.0, 3.4);
    for (const c of SIDE_CANALS) g.carveAlong(c, 1.8, -0.7, 2.4);
    for (const c of [...CANALS, ...SIDE_CANALS]) g.markLine(c, 6, OCC.WATER);

    // green strips along the water, dry land elsewhere
    g.paintLine(GM.GRASS, RIVER.pts, 110, 0.85);
    for (const c of CANALS) g.paintLine(GM.GRASS, c, 20, 0.9);
    for (const c of SIDE_CANALS) g.paintLine(GM.GRASS, c, 11, 0.85);
    g.paintLine(GM.MUD, RIVER.pts, 20, 0.9);
    for (const c of [...CANALS, ...SIDE_CANALS]) g.paintLine(GM.MUD, c, 8, 0.9);
    g.paintPoly(GM.SOIL, [[TOWN.x0, TOWN.z0], [TOWN.x1, TOWN.z0], [TOWN.x1, 262], [180, 300], [-40, 300], [-140, 250], [TOWN.x0, 170]], 0.95);
    g.scatterBlobs(GM.SAND, 500, 4, 22, 0.55, (x, z) => riverDist(x, z).edge > 50);
    g.paintLine(GM.SAND, WAY, 12, 1);
    g.paintLine(GM.SOIL, WAY, 4, 0.5);
    g.paintLine(GM.SAND, [[0, 12], [0, 130], [20, 210], [40, 300]], 11, 0.9);
    g.paintPoly(GM.SAND, rectPoly(MARKET.x, MARKET.z, MARKET.hw * 2, MARKET.hd * 2, 0), 0.9);
    g.scatterBlobs(GM.SOIL, 120, 2, 7, 0.55, (x, z) => Math.abs(x - MARKET.x) < MARKET.hw && Math.abs(z - MARKET.z) < MARKET.hd);
    g.paintPoly(GM.SAND, rectPoly(0, -420, 168, 150, 0), 0.9);
    g.scatterBlobs(GM.DRY, 200, 3, 12, 0.8, (x, z) => Math.hypot(x, z + 420) < 150 && g.height(x, z) > 40);
    g.markLine(WAY, 8, OCC.ROAD);
    g.markRect(MARKET.x, MARKET.z, MARKET.hw, MARKET.hd, 0, OCC.PLAZA);
    g.markRect(0, -420, 84, 74, 0, OCC.PLAZA);
    for (const p of PLOTS) {
      if (inTown(p[0], p[1]) || !plotOk(g, p)) continue;
      g.field(rectPoly(p[0], p[1], p[2], p[3], p[4]), p[4], p[5]);
      p[6] = true;
    }
    for (const p of PLOTS) if (p[6]) g.paintLine(GM.PATH, [...rectPoly(p[0], p[1], p[2] + 3, p[3] + 3, p[4]), rectPoly(p[0], p[1], p[2] + 3, p[3] + 3, p[4])[0]], 1.6, 0.8);
  },

  build(S) {
    const g = S.ground;
    const r = S.rand;
    const F = S.flora;
    for (const c of CANALS) S.water.channel(c, 3.9, 0, 0.7, 3);
    for (const c of SIDE_CANALS) S.water.channel(c, 2.4, 0, 0.4, 3);

    const K = kit(S);
    ziggurat(S, K);
    town(S, K);
    market(S, K);
    craftQuarter(S, K);
    cityWall(S, K);
    farms(S, K);
    river(S, K);
    clutter(S, K);
    wildlife(S, K);

    // ── plants ───────────────────────────────────────────────────────────
    F.define('date', 'palm', { h: 12, dates: true, leaf: 0xaec470 });
    F.define('dateS', 'palm', { h: 6.5, dates: false, leaf: 0xbed078 }, { band: 'mid' });
    F.define('tamarisk', 'shrub', { h: 3.4, cell: LEAF.PINE, leaf: 0xa8bc84 });
    F.define('acacia', 'umbrella', { h: 7, leaf: 0x93a860 });
    F.define('reedB', 'clump', { h: 2.6, cell: LEAF.REED, leaf: 0xd8d488, aspect: 0.5, spread: 1.0 }, { band: 'mid' });
    F.define('drytuft', 'clump', { h: 0.7, cell: LEAF.GRASS, leaf: 0xe6c880, aspect: 0.9, spread: 0.45 }, { cast: false });
    F.define('thorn', 'shrub', { h: 1.2, leaf: 0xb4ac70 });
    F.define('barley', 'crop', { h: 1.05, leaf: 0xffd878 });
    F.define('sprout', 'crop', { h: 0.55, leaf: 0xb8e070 });
    F.define('beans', 'shrub', { h: 0.6, leaf: 0x8cb44c }, { band: 'small' });

    const mask = OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.KEEP | OCC.FIELD | OCC.PLAZA;
    const nearWater = (x, z) => {
      let d = riverDist(x, z).edge;
      for (const [cx, cz] of CANAL_PTS) d = Math.min(d, Math.hypot(x - cx, z - cz) - 4);
      return d;
    };
    for (const c of CANALS) {
      const line = new Polyline(c.map((p) => new THREE.Vector3(p[0], 0, p[1])));
      const v = new THREE.Vector3(), t = new THREE.Vector3();
      for (let s = 6; s < line.length; s += r.range(7, 13)) {
        line.at(s, v);
        line.tangent(s, t);
        const side = r.sign();
        const x = v.x - t.z * side * r.range(6.5, 9), z = v.z + t.x * side * r.range(6.5, 9);
        if (g.free(x, z, mask)) F.add('date', x, z, r.range(0.65, 1.15));
        if (r() < 0.8) F.add('reedB', v.x + t.z * side * 3.9, v.z - t.x * side * 3.9, r.range(0.6, 1.1), null, 0);
      }
    }
    F.scatter('date', 900, (x, z) => { const e = riverDist(x, z).edge; return e > 5 && e < 60 && g.height(x, z) < 12 ? 0.7 : fbm2(x / 90, z / 90, 3) > 0.25 && g.height(x, z) < 8 ? 0.35 : 0.01; }, { mask, min: 0.6, max: 1.2 });
    F.scatter('dateS', 600, (x, z) => (riverDist(x, z).edge < 70 && g.height(x, z) < 10 ? 0.5 : 0.04), { mask });
    F.scatter('tamarisk', 700, (x, z) => (g.height(x, z) < 30 && fbm2(x / 70 + 8, z / 70, 3) > 0 ? 0.6 : 0.05), { mask });
    F.scatter('acacia', 160, (x, z) => (g.height(x, z) > 6 || Math.hypot(x, z) > 700 ? 0.5 : 0.03), { mask });
    F.scatter('reedB', 2600, (x, z) => { const e = riverDist(x, z).edge; return e > -2.5 && e < 3 ? 0.9 : 0; }, { mask: OCC.KEEP | OCC.BUILD, tries: 120 });
    F.scatter('drytuft', 7000, (x, z) => clamp(0.25 + fbm2(x / 40, z / 40, 3), 0, 1), { mask, min: 0.5, max: 1.3 });
    F.scatter('thorn', 1500, (x, z) => (g.height(x, z) > 5 || fbm2(x / 55, z / 55, 3) > 0.2 ? 0.5 : 0.05), { mask });
    for (const p of PLOTS) {
      if (!p[6] || p[5] > 3) continue;
      const [cx, cz, w, d, a] = p;
      const c = Math.cos(a), s = Math.sin(a);
      const name = p[5] === 1 ? 'barley' : p[5] === 2 ? 'sprout' : 'beans';
      const dx = p[5] === 3 ? 1.5 : 1.7, dz = p[5] === 3 ? 1.9 : 1.55;
      for (let u = -w / 2 + 1; u < w / 2 - 0.6; u += dx)
        for (let v = -d / 2 + 1; v < d / 2 - 0.6; v += dz) {
          const x = cx + c * u + s * v + r.range(-0.25, 0.25), z = cz - s * u + c * v + r.range(-0.25, 0.25);
          F.add(name, x, z, r.range(0.85, 1.1), r.range(-0.25, 0.25) + a);
        }
    }

    // ── stones ───────────────────────────────────────────────────────────
    const st = rocks(S, 'stone', 0x9a8262);
    st.scatter(900, (x, z) => (g.height(x, z) > 20 ? 0.6 : 0.06), { min: 0.3, max: 2.2, sink: 0.2, mask });
    const pb = pebbles(S, 'pebble', 0x9c8a6e);
    pb.scatter(1500, (x, z) => { const e = riverDist(x, z).edge; return e > -1 && e < 9 ? 1 : 0.05; }, { mask: OCC.KEEP | OCC.BUILD, tries: 12 });

    groundCover(
      S,
      [
        { cell: LEAF.GRASS, width: 0.5, height: 0.34, color: 0xd8b868, sway: 1.0 },
        { cell: LEAF.GRASS, width: 0.45, height: 0.45, color: 0x9cb454, sway: 1.0 },
        { cell: LEAF.SMALL, width: 0.45, height: 0.22, color: 0xb0985c, sway: 0.4 },
        { cell: LEAF.FLOWER, width: 0.4, height: 0.3, color: 0xe8d8a0, sway: 0.8 },
      ],
      (x, z) => {
        if (!g.free(x, z, OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.PLAZA | OCC.FIELD)) return null;
        const e = riverDist(x, z).edge;
        if (e < 1.5) return null;
        const green = e < 55 ? 1 : 0;
        const n = fbm2(x / 23, z / 23 + 4, 3);
        const town = inTown(x, z) ? 0.12 : 1;
        return [clamp(0.22 + n * 1.2 + green * 0.35, 0.02, 0.8) * town, green ? 1 : n > 0.18 ? 3 : n < -0.1 ? 2 : 0, 0.5 + n, 0.5 + fbm2(x / 51, z / 51, 2)];
      },
    );
  },
};

const CANAL_PTS = [];
for (const c of CANALS) {
  const line = new Polyline(c.map((p) => new THREE.Vector3(p[0], 0, p[1])));
  const v = new THREE.Vector3();
  for (let s = 0; s < line.length; s += 12) {
    line.at(s, v);
    CANAL_PTS.push([v.x, v.z]);
  }
}

// ── shared props and people ───────────────────────────────────────────────
function kit(S) {
  const pot = propSet(S, 'pot', (mb, l, v) => {
    const seg = l ? 6 : 12;
    const prof = [
      [[0.06, 0], [0.27, 0.12], [0.34, 0.38], [0.27, 0.62], [0.12, 0.74], [0.16, 0.84], [0.12, 0.84]],
      [[0.1, 0], [0.27, 0.07], [0.35, 0.2], [0.37, 0.26], [0.31, 0.25], [0.1, 0.1]],
      [[0.04, 0], [0.18, 0.2], [0.22, 0.55], [0.11, 0.8], [0.09, 0.96], [0.14, 1.02], [0.08, 1.0]],
    ][v];
    mb.set(M.POTTERY, [0xb4673c, 0xc08050, 0xa85c38][v], 1);
    mb.lathe(0, 0, l ? [prof[0], prof[2], prof[4] || prof[2], prof[prof.length - 1]] : prof, seg);
  }, { variants: 3, bands: [[0, 0, 55, 70], [55, 70, 170, 210]], cell: 96 });
  const basket = propSet(S, 'basket', (mb, l, v) => {
    const seg = l ? 6 : 12;
    mb.set(M.THATCH, 0xa8854c);
    mb.cyl(0, 0, 0, 0.27, 0.37, 0.36, seg, false, true);
    mb.set(M.SOIL, [0xd8a838, 0x7a3820, 0x8ca030][v]);
    mb.dome(0, 0.33, 0, 0.35, 0.17, seg, 3);
    if (!l) {
      mb.set(M.THATCH, 0x8a6a38);
      for (let i = 0; i < 2; i++) mb.tube(Array.from({ length: seg + 1 }, (_, k) => [Math.cos((k / seg) * TAU) * (0.3 + i * 0.07), 0.12 + i * 0.22, Math.sin((k / seg) * TAU) * (0.3 + i * 0.07)]), 0.022, 4, false);
    }
  }, { variants: 3, bands: [[0, 0, 50, 62], [50, 62, 150, 190]], cell: 96 });

  const skin = [0xb07850, 0x96603c, 0x7c4c30, 0xc08a60];
  const linen = [0xe8dcc0, 0xd8c4a0, 0xc89860, 0xe0d4b8, 0xa84830, 0x4a6488, 0xcab080, 0xece4d0];
  const pal = palette({ a: linen, b: [0xe8dcc0, 0xb85c34, 0xd8c4a0, 0x7a4a30], skin, hair: [0x140c08, 0x1e120a, 0x2a1a10, 0x100c0a] });
  const mk = (name, look, anim) => new Creature(S, name, human(look), ANIM[anim], { lods: 'person', pal });
  const people = {
    manWalk: mk('mW', { torso: 'bare', hat: 'headcloth' }, 'walk'),
    manWalk2: mk('mW2', { torso: 'tunic', hat: 'hair' }, 'walk'),
    womanWalk: mk('wW', { torso: 'dress', hat: 'long' }, 'walk'),
    carry: mk('wC', { torso: 'dress', hat: 'headcloth', hold: 'basket' }, 'carry'),
    sack: mk('mS', { torso: 'bare', hat: 'headcloth', hold: 'sack' }, 'walk'),
    stand: mk('mSt', { torso: 'tunic', hat: 'headcloth' }, 'stand'),
    talk: mk('wT', { torso: 'dress', hat: 'long' }, 'talk'),
    talk2: mk('mT', { torso: 'bare', hat: 'hair' }, 'talk'),
    sit: mk('mSit', { torso: 'bare', hat: 'headcloth' }, 'sit'),
    sitW: mk('wSit', { torso: 'dress', hat: 'long' }, 'sit'),
    kneel: mk('wK', { torso: 'dress', hat: 'headcloth' }, 'kneel'),
    work: mk('mWk', { torso: 'bare', hat: 'hair', hold: 'tool' }, 'work'),
    scribe: mk('scribe', { torso: 'robe', hat: 'hair', hold: 'papers' }, 'sit'),
    priest: mk('priest', { torso: 'robe', hat: 'headcloth', hold: 'staff' }, 'walk'),
    guard: mk('guard', { torso: 'tunic', hat: 'helmet', hold: 'spear' }, 'stand'),
    child: mk('child', { torso: 'bare', hat: 'hair' }, 'run'),
    paddle: mk('paddle', { torso: 'bare', hat: 'headcloth' }, 'row'),
  };
  return { pot, basket, people, pal };
}

// ── the ziggurat and its precinct ─────────────────────────────────────────
function ziggurat(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const y0 = S.zigY - 0.3;
  const cz = -420;
  const brick = 0xb08254, burnt = 0x94603e, pale = 0xc89c6a;
  const tiers = [[104, 78, 21, burnt], [76, 56, 16, brick], [52, 38, 12, brick], [30, 22, 8, pale]];
  let y = y0;
  tiers.forEach(([w, d, h, col], t) => {
    const batter = h * 0.09;
    mb.set(M.MUDBRICK, col);
    mb.walls(
      [[-w / 2, cz - d / 2], [w / 2, cz - d / 2], [w / 2, cz + d / 2], [-w / 2, cz + d / 2]].reverse(),
      y, y + h, false,
      [[-w / 2 + batter, cz - d / 2 + batter], [w / 2 - batter, cz - d / 2 + batter], [w / 2 - batter, cz + d / 2 - batter], [-w / 2 + batter, cz + d / 2 - batter]].reverse(),
    );
    mb.set(M.PAVE, 0xc0a078);
    mb.poly([[-w / 2 + batter, cz - d / 2 + batter], [w / 2 - batter, cz - d / 2 + batter], [w / 2 - batter, cz + d / 2 - batter], [-w / 2 + batter, cz + d / 2 - batter]], y + h, true);
    // buttresses with stepped niches, leaning with the wall
    mb.set(M.MUDBRICK, col === burnt ? 0xa06c46 : 0xb88c5c);
    const lean = (hh) => (batter * hh) / h;
    const pilaster = (x, z, nx, nz) => {
      const tx = -nz, tz = nx;
      for (const [wid, dep, top] of [[2.4, 0.9, 1.0], [1.1, 1.45, 0.9]]) {
        const hh = h * top;
        const A = [x - tx * wid / 2, y, z - tz * wid / 2], B = [x + tx * wid / 2, y, z + tz * wid / 2];
        const l = lean(hh);
        const C = [x + tx * wid / 2 - nx * l, y + hh, z + tz * wid / 2 - nz * l], D = [x - tx * wid / 2 - nx * l, y + hh, z - tz * wid / 2 - nz * l];
        const o = (p, k) => [p[0] + nx * k, p[1], p[2] + nz * k];
        mb.quad(o(B, dep), o(A, dep), o(D, dep), o(C, dep));
        mb.quad(o(A, dep), A, D, o(D, dep));
        mb.quad(B, o(B, dep), o(C, dep), C);
        mb.quad(o(D, dep), D, C, o(C, dep));
      }
    };
    const nx = Math.floor(w / 6.4), nz = Math.floor(d / 6.4);
    for (let i = 0; i < nx; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / nx;
      pilaster(x, cz - d / 2, 0, -1);
      if (!(t === 0 && Math.abs(x) < 9)) pilaster(x, cz + d / 2, 0, 1);
    }
    for (let i = 0; i < nz; i++) {
      const z = cz - d / 2 + ((i + 0.5) * d) / nz;
      pilaster(-w / 2, z, -1, 0);
      pilaster(w / 2, z, 1, 0);
    }
    // weep holes and the bitumen band
    mb.detail(2);
    mb.set(M.PLAIN, 0x2a1c14);
    for (let i = 0; i < nx * 2; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / (nx * 2);
      for (const [zz, s] of [[cz - d / 2, -1], [cz + d / 2, 1]]) mb.box(x, y + h * 0.28, zz - s * lean(h * 0.28) + s * 0.05, 0.22, 0.45, 0.12);
    }
    mb.detail(0);
    mb.set(M.MUDBRICK, 0x6a442c);
    for (const s of [-1, 1]) {
      mb.box(0, y + h - 1.0, cz + s * (d / 2 - batter + 0.12), w - batter * 2 + 0.5, 0.45, 0.3);
      mb.box(s * (w / 2 - batter + 0.12), y + h - 1.0, cz, 0.3, 0.45, d - batter * 2 + 0.5);
    }
    mb.set(M.MUDBRICK, col);
    mb.push(0, 0, cz);
    parapet(mb, w - batter * 2, d - batter * 2, y + h, 1.0, 0.7);
    mb.pop();
    // greenery on the terraces
    if (t < 2) {
      const nw = tiers[t + 1][0], nd = tiers[t + 1][1];
      for (let i = 0; i < 12 - t * 4; i++) {
        const side = i % 2 ? 1 : -1;
        const x = side * (nw / 2 + (w - nw) / 4 - 0.5), z = cz + r.range(-nd / 2, nd / 2);
        K.pot.add(x, z, 2.2, null, y + h);
      }
    }
    y += h;
  });
  const topY = y;

  // the shrine, glazed blue with a golden doorway
  mb.set(M.BRICK, 0x2e5a96);
  mb.box(0, topY, cz, 17, 8, 12);
  mb.set(M.BRICK, 0x1e4478);
  for (let i = -4; i <= 4; i++) mb.box(i * 2.0, topY, cz + 6.05, 0.8, 7.4, 0.35);
  mb.set(M.GOLD, 0xd8a840);
  mb.box(0, topY + 8, cz, 17.8, 0.5, 12.8);
  for (let i = -8; i <= 8; i += 2) {
    mb.cone(i, topY + 8.5, cz + 6, 0.35, 0.9, 6);
    mb.cone(i, topY + 8.5, cz - 6, 0.35, 0.9, 6);
  }
  mb.set(M.PLAIN, 0x100a06);
  mb.box(0, topY, cz + 6.3, 3.4, 4.8, 0.1);
  mb.set(M.GOLD, 0xe0b048);
  for (const s of [-1, 1]) mb.cyl(s * 2.4, topY, cz + 6.6, 0.38, 0.32, 5.4, 12, true, true);
  mb.box(0, topY + 5.2, cz + 6.6, 6.2, 0.6, 0.9);
  // crescent standard
  mb.tube(Array.from({ length: 13 }, (_, i) => { const a = PI * 1.15 + (i / 12) * PI * 0.7; return [Math.cos(a) * 2.2, topY + 12.6 + Math.sin(a) * 2.2 + 2.2, cz]; }), (t) => 0.05 + Math.sin(t * PI) * 0.3, 8, true);
  mb.box(0, topY + 8.4, cz, 0.18, 3.2, 0.18);

  // processional stairs: one straight at the front, two along the face
  const base0 = y0, landing = y0 + 21;
  mb.set(M.MUDBRICK, 0xb89060);
  stairs(mb, 0, base0, cz + 39 + 38, 9, 21, 38, { step: 0.34 });
  for (const s of [-1, 1]) {
    // balustrades following the pitch
    mb.beam([s * 5.2, base0 + 1.0, cz + 77], [s * 5.2, landing + 1.2, cz + 39], 1.1, 1.5);
    // side flights hugging the front face
    mb.push(s * 46, 0, cz + 41.5, s * PI / 2);
    stairs(mb, 0, base0, 0, 5, 21, 38, { step: 0.34 });
    mb.pop();
    // gate towers at the foot
    mb.set(M.MUDBRICK, 0xaa7c50);
    mb.box(s * 9.5, base0, cz + 80, 6, 7.5, 6);
    crenels(mb, s * 9.5 - 3, cz + 83, s * 9.5 + 3, cz + 83, base0 + 7.5, { w: 0.9, gap: 0.6, h: 0.8 });
    mb.set(M.MUDBRICK, 0xb89060);
  }
  stairs(mb, 0, landing, cz + 39 - 1.5, 6, 16, 10, { step: 0.34 });
  stairs(mb, 0, landing + 16, cz + 28 - 1.5, 4.5, 12, 8.5, { step: 0.34 });
  stairs(mb, 0, landing + 28, cz + 19 - 1.5, 3.5, 8, 5.5, { step: 0.34 });
  mb.set(M.MUDBRICK, 0x9a6c46);
  mb.box(0, landing, cz + 40, 14, 2.4, 3.2);

  // braziers, banners, offering tables
  for (const s of [-1, 1]) {
    fire(S, s * 8, cz + 37, { y: landing + 0.2, size: 0.9, stones: false, light: 0 });
    fire(S, s * 12, cz + 9.5, { y: topY - 8 + 0.2, size: 0.6, stones: false, light: 0 });
    S.point(s * 8, landing + 2, cz + 37, 18, 0xff7a28, 1.4, 1);
    for (const [bx, by, bz, h] of [[s * 50, landing, cz + 37, 12], [s * 13, topY - 8, cz + 9, 8], [s * 9.5, y0 + 7.5, cz + 80, 7]]) {
      mb.set(M.TIMBER, 0x5a4028);
      mb.box(bx, by, bz, 0.22, h, 0.22);
      mb.set(M.FABRIC, s > 0 ? 0xa83020 : 0x2c4a80, 0, 0, 0.7);
      const n = 8;
      for (let i = 0; i < n; i++) mb.quad([bx + i * 0.32, by + h - 2.4, bz], [bx + (i + 1) * 0.32, by + h - 2.4, bz], [bx + (i + 1) * 0.32, by + h - 0.1, bz], [bx + i * 0.32, by + h - 0.1, bz], [[i * 0.32, 0], [(i + 1) * 0.32, 0], [(i + 1) * 0.32, 2.3], [i * 0.32, 2.3]]);
    }
  }

  // precinct: wall, storerooms with painted cone mosaic, courtyard
  const pw = 160, pd = 140, py = S.zigY;
  const seg = (x0, z0, x1, z1, h = 4.5) => {
    const len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(z1 - z0), x1 - x0);
    mb.push((x0 + x1) / 2, py - 0.4, (z0 + z1) / 2, yaw);
    mb.set(M.MUDBRICK, 0xbc9466);
    mb.box(0, 0, 0, len, h, 1.6);
    crenels(mb, -len / 2, 0, len / 2, 0, h, { w: 1.2, gap: 0.9, h: 0.9, t: 1.6 });
    for (let u = -len / 2 + 3; u < len / 2 - 2; u += 5.5) {
      mb.set(M.MUDBRICK, 0xae8458);
      mb.box(u, 0, 0.95, 1.8, h - 0.4, 0.45);
      mb.box(u, 0, -0.95, 1.8, h - 0.4, 0.45);
    }
    mb.pop();
  };
  const x1 = pw / 2, za = cz - pd / 2, zb = cz + pd / 2 + 22;
  seg(-x1, za, x1, za);
  seg(-x1, za, -x1, zb);
  seg(x1, za, x1, zb);
  seg(-x1, zb, -9, zb);
  seg(9, zb, x1, zb);
  for (const s of [-1, 1]) {
    mb.push(s * 11, py, zb);
    mb.set(M.MUDBRICK, 0xb08458);
    mb.box(0, -0.3, 0, 6, 9, 5);
    mb.set(M.MOSAIC, 0xe0c8a0, 2, 22);
    onFace(mb, 0, 6, 5, () => panel(mb, 0, 0.8, 4.6, 5.6, 0.03, [[0, 0], [4.6, 0], [4.6, 5.6], [0, 5.6]]));
    mb.set(M.MUDBRICK, 0xb08458);
    crenels(mb, -3, 2.4, 3, 2.4, 8.7, { w: 0.8, gap: 0.5, h: 0.8 });
    mb.pop();
    // store rooms along the sides
    for (let i = 0; i < 7; i++) {
      const x = s * (x1 - 6), z = cz - 46 + i * 15;
      mb.set(M.PLASTER, 0xd4b488, 1);
      mb.box(x, py - 0.2, z, 8, 4.2, 12);
      mb.set(M.MOSAIC, 0xd8b080, 1, 14);
      mb.push(x - s * 4.03, py, z, -s * PI / 2);
      panel(mb, 0, 2.6, 11, 1.1, 0, [[0, 0], [11, 0], [11, 1.1], [0, 1.1]]);
      opening(mb, 0, 0, 1.3, 2.2, { sill: false });
      mb.pop();
      mb.set(M.MUDBRICK, 0xbc9466);
      mb.push(x, 0, z);
      parapet(mb, 8, 12, py + 4, 0.45, 0.3);
      mb.pop();
      K.pot.add(x - s * 5.4, z + 3.2, 1.2, null, py);
      K.pot.add(x - s * 5.6, z + 4.4, 0.9, null, py);
      K.basket.add(x - s * 5.5, z - 3.5, 1.1, null, py);
    }
  }

  // worshippers on every level and a procession climbing the stair
  const P_ = K.people;
  const up = [];
  for (let i = 0; i <= 14; i++) up.push([0, py + 0.1, zb + 22 - i * 3.2]);
  for (let i = 1; i <= 12; i++) up.push([0, base0 + (21 * i) / 12 + 0.1, cz + 77 - (38 * i) / 12]);
  up.push([0, landing + 0.1, cz + 38.5]);
  const climb = S.paths.addLane(up.filter((p) => p[2] <= cz + 100), 1.7);
  P_.priest.walk(climb, 22, { speed: 0.75, spread: 0.5 });
  P_.carry.walk(climb, 12, { speed: 0.72, spread: 0.8 });
  for (let i = 0; i < 26; i++) {
    const x = r.range(-66, 66), z = cz + r.range(46, 84);
    if (Math.abs(x) < 7) continue;
    (i % 3 === 0 ? P_.talk : i % 3 === 1 ? P_.talk2 : P_.stand).place(x, z, r() * TAU, 1, py);
    if (i % 4 === 0) K.basket.add(x + 0.8, z, 1, null, py);
  }
  for (const [x, by, z] of [[-40, landing, cz + 34], [34, landing, cz + 34], [-30, landing, cz - 20], [-6, topY, cz + 8], [6, topY, cz + 8], [18, landing + 16, cz + 22]]) P_.priest.place(x, z, r() * TAU, 1, by);
  for (const s of [-1, 1]) {
    P_.guard.place(s * 5.8, cz + 79, -PI / 2, 1.05, py);
    P_.guard.place(s * 7.5, zb + 2, -PI / 2, 1.05, py);
    P_.guard.place(s * 3.4, cz + 8.5, -PI / 2, 1.05, topY);
  }
  // people on the processional way
  const wayPts = [];
  const v = new THREE.Vector3();
  for (let s = 0; s <= S.way.line.length; s += 5) {
    S.way.line.at(Math.min(s, S.way.line.length - 0.01), v);
    wayPts.push([v.x, S.ground.height(v.x, v.z) + 0.05, v.z]);
  }
  const way = S.paths.addLane(wayPts, 2.2);
  P_.manWalk2.walk(way, 26, { speed: 1.05, spread: 1.4 });
  P_.carry.walk(way, 16, { speed: 0.95, spread: 1.4 });
  P_.priest.walk(way, 8, { speed: 0.8, spread: 1 });
  // low retaining stones and torches along the way
  mb.set(M.RUBBLE, 0x9a7a54);
  for (let i = 2; i < wayPts.length - 2; i++) {
    const a = wayPts[i], b = wayPts[i + 1];
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
    for (const s of [-1, 1]) {
      const ox = (-dz / l) * 6.6 * s, oz = (dx / l) * 6.6 * s;
      mb.beam([a[0] + ox, a[1] + 0.1, a[2] + oz], [b[0] + ox, b[1] + 0.1, b[2] + oz], 0.7, 0.9);
    }
    if (i % 9 === 4) for (const s of [-1, 1]) {
      const x = a[0] + (-dz / l) * 7.6 * s, z = a[2] + (dx / l) * 7.6 * s;
      mb.set(M.TIMBER, 0x4a3420);
      mb.box(x, a[1] - 0.2, z, 0.2, 2.6, 0.2);
      mb.set(M.RUBBLE, 0x9a7a54);
      S.particles.emit({ pos: [x, a[1] + 2.5, z], vel: [0, 1.1, 0], count: 7, life: 0.7, size: [0.34, 0.1], type: P.FIRE, spread: 0.08, alpha: 0.85 });
      S.light(x, z, 5, 0xff8a30, 0.45, 0.8);
    }
  }
}

// ── one courtyard house ───────────────────────────────────────────────────
function house(S, K, x, z, yaw, w, d, h) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const y = Math.min(g.height(x - w / 2, z), g.height(x + w / 2, z), g.height(x, z - d / 2), g.height(x, z + d / 2)) - 0.15;
  const base = r.pick([0xc09264, 0xcaa070, 0xb4865a, 0xd2ac7c, 0xbc9060]);
  const plaster = r() < 0.3;
  const wall = plaster ? r.pick([0xe0cca4, 0xd8bc90, 0xe8dcc0]) : base;
  const t = r.range(2.6, 3.4);
  const two = r() < 0.28;
  const hh = two ? h + 2.6 : h;
  mb.push(x, y, z, yaw);
  mb.set(plaster ? M.PLASTER : M.MUDBRICK, wall, plaster ? 1 : 0);
  // four ranges round the court; the back one may rise a storey higher
  mb.box(0, 0, -d / 2 + t / 2, w, hh, t);
  mb.box(0, 0, d / 2 - t / 2, w, h, t);
  mb.box(-w / 2 + t / 2, 0, 0, t, h * 0.96, d - t * 2);
  mb.box(w / 2 - t / 2, 0, 0, t, h * 0.96, d - t * 2);
  // parapets
  mb.set(M.MUDBRICK, base);
  mb.detail(1);
  parapet(mb, w, d, h, 0.42, 0.24);
  mb.push(0, 0, -d / 2 + t / 2);
  parapet(mb, w, t, hh, 0.42, 0.22);
  mb.pop();
  // doorway toward +z and a few small high windows
  onFace(mb, 0, w, d, (fw) => {
    const du = r.range(-fw / 4, fw / 4);
    opening(mb, du, 0.15, 1.05, 1.95, { glassColor: 0x120c08, frameColor: r.pick([0x6a4428, 0x7a5030, 0x2c4a6a]), sill: false });
    for (let u = -fw / 2 + 1.2; u < fw / 2 - 1; u += 2.6) if (Math.abs(u - du) > 1.4 && r() < 0.65) opening(mb, u, h - 1.35, 0.5, 0.55, { frameColor: 0x6a4c30, detail: 2 });
  });
  for (const side of [1, 2, 3]) {
    onFace(mb, side, w, d, (fw) => {
      for (let u = -fw / 2 + 1.4; u < fw / 2 - 1.2; u += 3.1) if (r() < 0.4) opening(mb, u, h - 1.3, 0.45, 0.5, { frameColor: 0x6a4c30 });
      if (side === 2 && two) for (let u = -fw / 2 + 1.5; u < fw / 2 - 1.2; u += 2.8) if (r() < 0.6) opening(mb, u, hh - 1.5, 0.7, 0.8, { frameColor: 0x5a3c24, shutters: r() < 0.4 ? 0x7a5434 : null });
      // protruding palm-wood roof beams
      mb.detail(2);
      if (side !== 2 || !two) {
        mb.set(M.ENDWOOD, 0x6a4a2c);
        for (let u = -fw / 2 + 0.8; u < fw / 2 - 0.6; u += 1.1) mb.box(u, h - 0.42, 0.18, 0.17, 0.17, 0.5);
      }
    });
  }
  // the court: doors, an oven, jars, a mat, someone at work
  const cw = w - t * 2, cd = d - t * 2;
  mb.detail(1);
  mb.set(M.PLAIN, 0x140e0a);
  mb.box(r.range(-cw / 4, cw / 4), 0, -cd / 2 + 0.03, 1.0, 1.9, 0.06);
  mb.box(-cw / 2 + 0.03, 0, r.range(-cd / 4, cd / 4), 0.06, 1.9, 1.0);
  if (r() < 0.55) {
    const ox = cw * 0.27, oz = cd * 0.22;
    mb.detail(2);
    mb.set(M.MUDBRICK, 0x8a5c3c);
    mb.dome(ox, 0, oz, 0.75, 0.85, 12, 5);
    mb.set(M.EMIT, 0xff6a18, 1, 0, 0.7);
    mb.box(ox - 0.72, 0.12, oz, 0.08, 0.3, 0.34);
    if (r() < 0.6) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      S.particles.emit({ pos: [x + c * ox + s * oz, y + 1.0, z - s * ox + c * oz], vel: [0, 1.0, 0], count: 9, life: 8, size: [0.4, 2.2], type: P.SMOKE, spread: 0.2, alpha: 0.2 });
    }
  }
  mb.detail(2);
  mb.set(M.THATCH, 0xb89450);
  mb.box(-cw * 0.18, 0.02, cd * 0.1, 1.5, 0.04, 1.1);
  // reed awning over part of the roof or court
  if (r() < 0.4) {
    mb.set(M.THATCH, 0xb09050);
    const ax = r.range(-cw / 4, cw / 4);
    mb.box(ax, h + 1.9, -d / 2 + t + 0.4, 3.0, 0.1, 2.2);
    mb.set(M.TIMBER, 0x5c4026);
    for (const sx of [-1.4, 1.4]) for (const sz of [-1, 1]) mb.box(ax + sx, h, -d / 2 + t + 0.4 + sz, 0.09, 1.95, 0.09);
  } else if (r() < 0.5) {
    mb.set(M.FABRIC, r.pick([0xb04a28, 0x35587a, 0xd8c498]), 1, 0, 0.25);
    const ax = r.range(-cw / 4, cw / 4), az = d / 2 + 0.05;
    mb.quad([ax - 1.5, 2.2, az + 1.3], [ax + 1.5, 2.2, az + 1.3], [ax + 1.5, 2.7, az], [ax - 1.5, 2.7, az]);
    mb.set(M.TIMBER, 0x5c4026);
    for (const sx of [-1.45, 1.45]) mb.box(ax + sx, 0, az + 1.28, 0.08, 2.2, 0.08);
  }
  // ladder to the roof
  if (r() < 0.45) {
    mb.set(M.TIMBER, 0x7a5a38);
    mb.detail(2);
    const lx = -cw / 2 + 0.5;
    for (const sz of [-0.25, 0.25]) mb.beam([lx + 0.9, 0, sz], [lx + 0.05, h + 0.7, sz], 0.07);
    for (let k = 1; k < 10; k++) mb.beam([lx + 0.9 - 0.085 * k, (h / 10) * k, -0.25], [lx + 0.9 - 0.085 * k, (h / 10) * k, 0.25], 0.045);
  }
  mb.detail(0);
  mb.pop();

  const c = Math.cos(yaw), s = Math.sin(yaw);
  const W = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  // things on the roof and in the court
  for (let k = 0; k < 3; k++) if (r() < 0.55) { const [px, pz] = W(r.range(-w / 2 + 0.6, w / 2 - 0.6), -d / 2 + r.range(0.6, t - 0.6)); (r() < 0.6 ? K.pot : K.basket).add(px, pz, r.range(0.6, 1.0), null, y + hh); }
  for (let k = 0; k < 3; k++) if (r() < 0.6) { const [px, pz] = W(r.range(-cw / 2 + 0.4, cw / 2 - 0.4), r.range(-cd / 2 + 0.4, cd / 2 - 0.4)); (r() < 0.7 ? K.pot : K.basket).add(px, pz, r.range(0.7, 1.2), null, y + 0.15); }
  const P_ = K.people;
  if (r() < 0.3) { const [px, pz] = W(r.range(-cw / 4, cw / 4), r.range(-cd / 4, cd / 4)); r.pick([P_.kneel, P_.sitW, P_.talk, P_.work]).place(px, pz, r() * TAU, 1, y + 0.15); }
  if (r() < 0.13) { const [px, pz] = W(r.range(-w / 3, w / 3), d / 2 - t / 2); r.pick([P_.stand, P_.talk2, P_.sit, P_.kneel]).place(px, pz, r() * TAU, 1, y + h); }
  if (r() < 0.09) { const [px, pz] = W(r.range(-w / 3, w / 3), d / 2 + 0.6); r.pick([P_.sit, P_.talk, P_.stand]).place(px, pz, -yaw - PI / 2, 1); }
  g.markRect(x, z, w / 2 + 0.3, d / 2 + 0.3, yaw, OCC.BUILD);
}

function town(S, K) {
  const g = S.ground;
  const r = S.rand;
  // irregular blocks between streets
  const xs = [TOWN.x0];
  while (xs[xs.length - 1] < TOWN.x1) xs.push(xs[xs.length - 1] + r.range(12.5, 18));
  let count = 0;
  for (let i = 0; i < xs.length - 1; i++) {
    let z = TOWN.z0 + r.range(0, 4);
    while (z < TOWN.z1) {
      const d = r.range(11, 16);
      const w = xs[i + 1] - xs[i] - r.range(0.2, 1.4);
      const x = (xs[i] + xs[i + 1]) / 2 + r.range(-0.4, 0.4);
      const cz = z + d / 2;
      z += d + (r() < 0.3 ? r.range(2.6, 3.8) : r.range(0.15, 0.7));
      if (Math.abs(x) < w / 2 + 6.5) continue; // processional avenue
      if (Math.abs(x - MARKET.x) < MARKET.hw + w / 2 && Math.abs(cz - MARKET.z) < MARKET.hd + d / 2) continue;
      if (Math.abs(cz - 74) < d / 2 + 2.5 || Math.abs(cz - 148) < d / 2 + 2.5) continue; // cross streets
      if (![[x - w / 2, cz - d / 2], [x + w / 2, cz - d / 2], [x - w / 2, cz + d / 2], [x + w / 2, cz + d / 2], [x, cz]].every(([px, pz]) => inTown(px, pz) && g.free(px, pz, OCC.WATER | OCC.ROAD | OCC.PLAZA) && g.height(px, pz) < 14)) continue;
      if (x > -262 && x < -196 && cz > 30 && cz < 92) continue; // potters' yard
      if (x > 150 && x < 232 && cz > 20 && cz < 62) continue; // granaries
      house(S, K, x, cz, r.range(-0.045, 0.045) + (r() < 0.5 ? 0 : PI), w, d, r.range(3.1, 4.6));
      count++;
    }
  }
  // street life
  const P_ = K.people;
  const streets = [
    [[0, 16], [0, 120], [8, 200], [30, 286]], [[-250, 74], [-100, 74], [40, 74], [200, 74], [318, 74]], [[-240, 148], [-90, 148], [-4, 148], [140, 148], [305, 148]],
    [[MARKET.x - 38, MARKET.z + 40], [MARKET.x + 38, MARKET.z + 40]], [[-250, 22], [-120, 20], [120, 20], [320, 22]],
  ];
  streets.forEach((st, i) => {
    const id = lane(S, st, 1.3);
    P_.manWalk.walk(id, 22, { speed: 1.15, spread: 0.8 });
    P_.womanWalk.walk(id, 18, { speed: 1.0, spread: 0.8 });
    P_.carry.walk(id, 12, { speed: 0.9, spread: 0.8 });
    P_.sack.walk(id, 7, { speed: 1.0, spread: 0.6 });
    P_.child.walk(id, 4, { speed: 2.4, scale: 0.62, spread: 1 });
    const donkey = new Creature(S, `donkey`, quadruped(BEASTS.donkey), quadWalk(1.35, 0.42), { lods: 'beast', scale: 0.4, belly: 0.8 });
    if (i < 3) donkey.walk(id, 5, { speed: 0.95, spread: 0.4 });
    for (let k = 0; k < 8; k++) {
      const a = st[Math.floor(r() * (st.length - 1))], b = st[st.indexOf(a) + 1];
      const u = r();
      K.pot.add(lerp(a[0], b[0], u) + r.range(-2.2, 2.2), lerp(a[1], b[1], u) + r.range(-2.2, 2.2), r.range(0.6, 1.2));
    }
  });
  return count;
}

// ── market square ─────────────────────────────────────────────────────────
function market(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const cloths = [0xb8482c, 0x2f5c80, 0xd8b058, 0x7a8a40, 0xe4d8bc, 0x8a3858];
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 4; j++) {
      const x = MARKET.x - 30 + i * 15 + r.range(-1.5, 1.5), z = MARKET.z - 25 + j * 16 + r.range(-1.5, 1.5);
      if (i === 2 && j === 1) continue;
      const y = g.height(x, z);
      const yaw = j % 2 ? PI : 0;
      mb.push(x, y, z, yaw);
      mb.set(M.TIMBER, 0x6a4a2c);
      for (const sx of [-2.1, 2.1]) {
        mb.box(sx, 0, -1.3, 0.12, 2.9, 0.12);
        mb.box(sx, 0, 1.3, 0.12, 2.4, 0.12);
      }
      mb.set(M.FABRIC, cloths[(i * 3 + j) % cloths.length], r() < 0.5 ? 1 : 0, 0, 0.2);
      for (let k = 0; k < 6; k++) {
        const a = -2.3 + k * 0.766, b = a + 0.766;
        mb.quad([a, 2.42, 1.55], [b, 2.42, 1.55], [b, 2.92, -1.4], [a, 2.92, -1.4], [[a, 0], [b, 0], [b, 3], [a, 3]]);
      }
      mb.set(M.TIMBER, 0x82603a);
      mb.detail(1);
      mb.box(0, 0.78, 0.9, 3.8, 0.09, 1.0);
      for (const sx of [-1.8, 1.8]) mb.box(sx, 0, 0.9, 0.1, 0.8, 0.85);
      // heaps of produce, fish, cloth bolts
      const kind = (i + j * 2) % 4;
      mb.detail(2);
      if (kind === 0) {
        for (let k = 0; k < 46; k++) {
          mb.set(M.SOIL, r.pick([0xc8a028, 0xa03820, 0x6a8828, 0xd87028, 0x5a2840]));
          const px = -1.6 + (k % 12) * 0.29, pz = 0.55 + Math.floor(k / 12) * 0.22;
          mb.ellipsoid(px, 0.94 + (k > 35 ? 0.1 : 0), pz, 0.1, 0.09, 0.1, 7, 5);
        }
      } else if (kind === 1) {
        mb.set(M.CHROME, 0x98a4a8);
        for (let k = 0; k < 18; k++) mb.ellipsoid(-1.6 + (k % 9) * 0.4, 0.92, 0.7 + Math.floor(k / 9) * 0.36, 0.17, 0.05, 0.065, 8, 5);
      } else if (kind === 2) {
        for (let k = 0; k < 9; k++) {
          mb.set(M.FABRIC, cloths[k % 6], 0, 0, 0);
          mb.tube([[-1.6 + k * 0.4, 0.96, 0.5], [-1.6 + k * 0.4, 0.96, 1.3]], 0.11, 8, true);
        }
      } else {
        mb.set(M.POTTERY, 0xb8784a, 1);
        for (let k = 0; k < 8; k++) mb.lathe(-1.55 + k * 0.44, 0.9, [[0.05, 0.87], [0.17, 0.95], [0.15, 1.1], [0.07, 1.17], [0.09, 1.22]], 9);
      }
      mb.detail(0);
      mb.pop();
      const f = Math.cos(yaw);
      for (let k = 0; k < 4; k++) K.basket.add(x - 1.8 + k * 1.2 + r.range(-0.2, 0.2), z + f * r.range(1.9, 2.4), r.range(0.8, 1.15));
      K.pot.add(x + 2.5, z - f * 0.6, 1.1);
      (r() < 0.5 ? P_.stand : P_.sit).place(x + r.range(-0.8, 0.8), z - f * 0.2, f > 0 ? -PI / 2 : PI / 2, 1);
      P_.talk.place(x + r.range(-1.4, 0), z + f * 2.9, f > 0 ? PI / 2 : -PI / 2, 1);
      if (r() < 0.7) P_.talk2.place(x + r.range(0.3, 1.6), z + f * 3.1, f > 0 ? PI / 2 : -PI / 2, 1);
      g.markRect(x, z, 2.4, 1.7, 0, OCC.BUILD);
    }
  // the well and the weights-and-measures scale
  const wx = MARKET.x, wz = MARKET.z - 9;
  const wy = g.height(wx, wz);
  mb.set(M.RUBBLE, 0xa89070);
  mb.lathe(wx, wz, [[1.5, wy], [1.55, wy + 0.8], [1.15, wy + 0.82], [1.15, wy + 0.2]], 18);
  mb.set(M.PLAIN, 0x10181a);
  mb.cyl(wx, wy + 0.25, wz, 1.15, 1.15, 0.02, 18, true);
  for (let i = 0; i < 4; i++) K.pot.add(wx + Math.cos(i * 1.7) * 2.2, wz + Math.sin(i * 1.7) * 2.2, 1.1);
  P_.carry.place(wx + 1.9, wz + 1.1, 2.4, 1);
  P_.kneel.place(wx - 2.0, wz + 0.3, 0, 1);
  // scribe with a stack of clay tablets
  const sx = MARKET.x - 34, sz = MARKET.z + 30, sy = g.height(sx, sz);
  mb.set(M.THATCH, 0xb89450);
  mb.box(sx, sy + 0.01, sz, 3.2, 0.05, 2.6);
  mb.detail(2);
  mb.set(M.POTTERY, 0xc09868);
  for (let k = 0; k < 22; k++) {
    const col = k % 4;
    mb.push(sx + 0.7 + col * 0.28, sy + 0.06 + Math.floor(k / 4) * 0.05, sz - 0.5 + noise2(k, 3) * 0.06, noise2(k, 9) * 0.3);
    mb.box(0, 0, 0, 0.2, 0.045, 0.3);
    mb.pop();
  }
  mb.set(M.PLAIN, 0x5a3c20);
  for (let k = 0; k < 5; k++) for (let m = 0; m < 4; m++) mb.box(sx + 0.65 + m * 0.045, sy + 0.34, sz - 0.62 + k * 0.05, 0.02, 0.006, 0.012);
  mb.detail(0);
  P_.scribe.place(sx, sz, 0, 1);
  P_.talk2.place(sx + 1.0, sz + 1.6, 2.1, 1);
  // shoppers
  for (let i = 0; i < 6; i++) {
    const id = loop(S, MARKET.x + r.range(-16, 16), MARKET.z + r.range(-14, 14), r.range(8, 22), r.range(6, 18), { n: 10 });
    P_.manWalk.walk(id, 8, { speed: 0.75, spread: 1.2 });
    P_.womanWalk.walk(id, 8, { speed: 0.7, spread: 1.2 });
    P_.carry.walk(id, 4, { speed: 0.65, spread: 1 });
  }
  const goat = new Creature(S, 'goatS', quadruped(BEASTS.goat), quadStand(), { lods: 'small', scale: 0.25, belly: 0.4, pattern: 0x2a1e14 });
  for (let i = 0; i < 9; i++) goat.place(MARKET.x + 38 + r.range(-3, 3), MARKET.z - 30 + r.range(-4, 4), r() * TAU, r.range(0.8, 1.05));
}

// ── potters, kilns, weavers, granaries ────────────────────────────────────
function craftQuarter(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  // kilns
  for (const [x, z, s] of [[-244, 48, 1.2], [-232, 66, 1.0], [-214, 44, 0.9], [-250, 82, 0.8]]) {
    const y = g.height(x, z);
    mb.set(M.MUDBRICK, 0x8c5a38);
    mb.cyl(x, y - 0.2, z, 1.9 * s, 1.75 * s, 1.5 * s, 18, false, true);
    mb.dome(x, y + 1.3 * s - 0.2, z, 1.75 * s, 1.5 * s, 18, 7);
    mb.set(M.PLAIN, 0x1a0e08);
    mb.cyl(x, y + 2.75 * s - 0.25, z, 0.4 * s, 0.36 * s, 0.35, 12, true, true);
    mb.set(M.EMIT, 0xff6410, 1, 0, 0.8);
    mb.box(x + 1.84 * s, y + 0.1, z, 0.12, 0.75 * s, 0.8 * s);
    S.particles.emit({ pos: [x, y + 2.9 * s, z], vel: [0, 1.6, 0], count: 16, life: 9, size: [0.5, 3.6], type: P.SOOT, spread: 0.2, alpha: 0.24 });
    S.point(x + 2.4 * s, y + 0.8, z, 9, 0xff6a1c, 1.0, 1);
    S.light(x + 2.4 * s, z, 4.5, 0xff7a22, 0.6, 0.6);
    P_.work.place(x + 3.2 * s, z + 0.4, PI, 1);
    g.markCircle(x, z, 2.5 * s, OCC.BUILD);
  }
  // potter at the wheel, drying shelves in rows
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 12; i++) K.pot.add(-228 + i * 0.85, 76 + row * 1.4, r.range(0.55, 0.85));
  for (const [x, z] of [[-218, 62], [-208, 68]]) {
    const y = g.height(x, z);
    mb.set(M.TIMBER, 0x5c3c22);
    mb.cyl(x + 0.55, y, z, 0.42, 0.42, 0.5, 14, true, true);
    mb.set(M.POTTERY, 0xa8643c);
    mb.lathe(x + 0.55, z, [[0.16, y + 0.5], [0.22, y + 0.62], [0.14, y + 0.76], [0.16, y + 0.8]], 14);
    P_.sit.place(x - 0.15, z, 0, 1);
  }
  fire(S, -200, 52, { size: 0.6, light: 5 });
  // weavers: upright looms under reed shades
  for (const [x, z] of [[-232, 104], [-218, 108], [-204, 103]]) {
    if (!g.free(x, z, OCC.WATER)) continue;
    const y = g.height(x, z);
    mb.set(M.TIMBER, 0x6a4a2c);
    for (const s of [-1, 1]) mb.box(x + s * 1.1, y, z, 0.11, 2.1, 0.11);
    mb.box(x, y + 2.0, z, 2.5, 0.1, 0.1);
    mb.box(x, y + 0.5, z, 2.5, 0.1, 0.1);
    mb.detail(2);
    mb.set(M.FABRIC, 0xe8dcc0);
    for (let k = 0; k < 38; k++) mb.box(x - 0.95 + k * 0.05, y + 0.55, z, 0.012, 1.45, 0.012);
    mb.set(M.FABRIC, 0xa84428, 1);
    mb.quad([x - 0.97, y + 0.55, z + 0.02], [x + 0.9, y + 0.55, z + 0.02], [x + 0.9, y + 1.15, z + 0.02], [x - 0.97, y + 1.15, z + 0.02], [[0, 0], [2, 0], [2, 0.6], [0, 0.6]]);
    for (let k = 0; k < 14; k++) {
      mb.set(M.POTTERY, 0x9a6c48);
      mb.ellipsoid(x - 0.9 + k * 0.14, y + 0.4, z, 0.045, 0.07, 0.045, 6, 4);
    }
    mb.detail(0);
    mb.set(M.THATCH, 0xb09050);
    mb.box(x, y + 2.7, z + 0.6, 4.2, 0.12, 3.4);
    mb.set(M.TIMBER, 0x5c4026);
    for (const sx of [-2, 2]) for (const sz of [-1, 2.2]) mb.box(x + sx, y, z + sz, 0.12, 2.75, 0.12);
    P_.sitW.place(x, z + 0.9, PI / 2, 1);
    K.basket.add(x + 1.5, z + 1.1, 1);
    g.markRect(x, z, 2.4, 2, 0, OCC.BUILD);
  }
  // granaries: a row of domed silos and sacks
  for (let i = 0; i < 5; i++) {
    const x = 160 + i * 15, z = 40, y = g.height(x, z);
    mb.set(M.PLASTER, 0xd8bc8c, 1);
    mb.cyl(x, y - 0.2, z, 4.4, 4.0, 5.2, 24, false, true);
    mb.dome(x, y + 5.0, z, 4.0, 3.2, 24, 8);
    mb.set(M.MUDBRICK, 0x9a6c44);
    mb.lathe(x, z, [[4.55, y + 4.9], [4.6, y + 5.25], [4.0, y + 5.3]], 24);
    mb.cyl(x, y + 8.1, z, 0.55, 0.5, 0.45, 12, true, true);
    mb.set(M.PLAIN, 0x1a100a);
    mb.box(x, y + 0.1, z + 4.32, 1.0, 1.5, 0.2);
    mb.box(x, y + 3.2, z + 4.18, 0.8, 0.8, 0.2);
    mb.set(M.TIMBER, 0x7a5a38);
    for (const sx of [-0.35, 0.35]) mb.beam([x + sx, y, z + 5.9], [x + sx, y + 4.0, z + 4.2], 0.08);
    for (let k = 1; k < 9; k++) mb.beam([x - 0.35, y + k * 0.45, z + 5.9 - k * 0.19], [x + 0.35, y + k * 0.45, z + 5.9 - k * 0.19], 0.05);
    for (let k = 0; k < 7; k++) K.basket.add(x + r.range(-4, 4), z + r.range(6.5, 9), r.range(0.9, 1.3));
    if (i % 2 === 0) P_.sack.place(x + 1.2, z + 6.8, PI / 2, 1);
    P_.work.place(x - 2.5, z + 8, r() * TAU, 1);
    g.markCircle(x, z, 4.8, OCC.BUILD);
  }
  P_.scribe.place(152, 52, 0.4, 1);
  P_.sack.walk(lane(S, [[155, 54], [190, 54], [228, 54], [232, 74], [180, 76]], 0.6), 9, { speed: 0.9, spread: 0.4 });
}

// ── town wall on the landward sides ───────────────────────────────────────
function cityWall(S, K) {
  const mb = S.mb;
  const g = S.ground;
  const runs = [[[-282, 150], [-284, 8]], [[-284, 8], [-12, 6]], [[12, 6], [342, 8]], [[342, 8], [342, 272]]];
  for (const [a, b] of runs) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.ceil(len / 8);
    const yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u);
      if (!g.free(x, z, OCC.WATER)) continue;
      mb.push(x, g.height(x, z) - 0.6, z, yaw);
      mb.set(M.MUDBRICK, 0xaa7e52);
      mb.box(0, 0, 0, len / n + 0.3, 5.2, 2.2);
      crenels(mb, -len / n / 2, 0.8, len / n / 2, 0.8, 5.2, { w: 0.9, gap: 0.7, h: 0.8, t: 0.6 });
      if (i % 5 === 2) {
        mb.set(M.MUDBRICK, 0xb48a5c);
        mb.box(0, 0, 0, 6, 7.6, 5);
        crenels(mb, -3, 2.3, 3, 2.3, 7.6, { w: 0.9, gap: 0.6, h: 0.8, t: 0.6 });
        crenels(mb, -3, -2.3, 3, -2.3, 7.6, { w: 0.9, gap: 0.6, h: 0.8, t: 0.6 });
        mb.set(M.PLAIN, 0x140c08);
        mb.box(0, 5.4, 2.52, 0.4, 1.0, 0.06);
        mb.box(0, 5.4, -2.52, 0.4, 1.0, 0.06);
      }
      mb.pop();
      g.markRect(x, z, len / n / 2, 2.6, yaw, OCC.BUILD);
    }
  }
  // the north gate onto the processional way
  for (const s of [-1, 1]) {
    mb.set(M.MUDBRICK, 0xb48a5c);
    mb.box(s * 8, g.height(s * 8, 6) - 0.5, 6, 7, 10, 7);
    mb.set(M.BRICK, 0x2e5a96);
    mb.box(s * 8, g.height(s * 8, 6) + 7.4, 6, 7.3, 1.4, 7.3);
    mb.set(M.MUDBRICK, 0xb48a5c);
    crenels(mb, s * 8 - 3.5, 9.2, s * 8 + 3.5, 9.2, g.height(s * 8, 6) + 9.5, { w: 1, gap: 0.6, h: 0.9 });
    K.people.guard.place(s * 3.6, 11, -PI / 2, 1.05);
  }
  mb.set(M.BRICK, 0x2e5a96);
  mb.box(0, g.height(0, 6) + 6.2, 6, 9.4, 2.4, 3);
}

// ── fields: shadufs, ox ploughs, reapers, threshing, herds ────────────────
function farms(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  // shadufs lifting water out of the canals
  let n = 0;
  for (const c of CANALS) {
    const line = new Polyline(c.map((p) => new THREE.Vector3(p[0], 0, p[1])));
    const v = new THREE.Vector3(), t = new THREE.Vector3();
    for (let s = 34; s < line.length - 10; s += 52) {
      line.at(s, v);
      line.tangent(s, t);
      const side = n % 2 ? 1 : -1;
      const ox = -t.z * side, oz = t.x * side;
      const x = v.x + ox * 6.4, z = v.z + oz * 6.4;
      if (!g.free(x, z, OCC.BUILD) || n > 17) continue;
      n++;
      const y = g.height(x, z);
      const yaw = Math.atan2(oz, -ox); // +x toward the water
      // fixed posts and basin
      mb.push(x, y, z, yaw);
      mb.set(M.MUDBRICK, 0x9a7048);
      for (const sz of [-0.7, 0.7]) mb.box(0, -0.2, sz, 0.5, 2.5, 0.42);
      mb.set(M.TIMBER, 0x5c4026);
      mb.beam([0, 2.25, -0.95], [0, 2.25, 0.95], 0.14);
      mb.set(M.MUDBRICK, 0x8a6240);
      mb.box(-0.4, -0.05, 1.7, 1.6, 0.35, 1.2);
      mb.set(M.PLAIN, 0x2c4a48);
      mb.box(-0.4, 0.29, 1.7, 1.3, 0.04, 0.9);
      mb.pop();
      const phase = n * 1.7;
      const group = mover(
        S,
        (m) => {
          m.set(M.TIMBER, 0x6a4c2e);
          m.tube([[-1.9, 0, 0], [0, 0, 0], [3.4, 0, 0]], (u) => 0.11 - u * 0.05, 7, true);
          m.set(M.MUDBRICK, 0x7a5436);
          m.ellipsoid(-1.95, -0.1, 0, 0.42, 0.36, 0.36, 10, 7);
          m.set(M.FABRIC, 0x9a8460);
          m.box(3.38, -2.5, 0, 0.025, 2.5, 0.025);
          m.set(M.HIDE, 0x6a4424);
          m.cyl(3.4, -2.9, 0, 0.2, 0.28, 0.42, 10, false, true);
        },
        (grp, time) => {
          const a = Math.sin(time * 0.9 + phase);
          grp.position.set(x, y + 2.25, z);
          grp.rotation.set(0, yaw, -0.18 - 0.52 * a, 'YXZ');
        },
        { at: [x, y + 2, z], radius: 6, far: 900 },
      );
      group.name = 'shaduf';
      P_.work.place(x + ox * 0.2 + t.x * 1.0, z + oz * 0.2 + t.z * 1.0, yaw, 1);
      g.markCircle(x, z, 2.4, OCC.BUILD);
    }
  }
  // ox teams on the ploughed plots
  const oxOpt = { lods: 'beast', scale: 0.8, belly: 0.9 };
  const ox = new Creature(S, 'ox', quadruped(BEASTS.ox), quadWalk(1.7, 0.34), oxOpt);
  const ploughman = new Creature(S, 'ploughman', human({ torso: 'bare', hat: 'headcloth' }), ANIM.walk, { lods: 'person', pal: K.pal });
  let teams = 0;
  for (const p of PLOTS) {
    if (!p[6] || p[5] !== 7 || teams > 9) continue;
    teams++;
    const [cx, cz, w, d, a] = p;
    const c = Math.cos(a), s = Math.sin(a);
    const W = (u, v) => [cx + c * u + s * v, cz - s * u + c * v];
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const v = -d / 2 + 3 + k * ((d - 6) / 5);
      const u = k % 2 ? -1 : 1;
      pts.push(W(-u * (w / 2 - 4), v), W(u * (w / 2 - 4), v));
    }
    for (let k = 4; k >= 0; k--) pts.push(W(-w / 2 + 1.5, -d / 2 + 3 + k * ((d - 6) / 5)));
    const path = route(S, pts, { step: 3 });
    const speed = 0.62;
    const s0 = r() * S.paths.length(path);
    const opts = { speed, jitter: 0, spread: 0, scaleVar: 0, start: s0, gap: 1 };
    ox.walk(path, 1, { ...opts, lateral: 0.65 });
    ox.walk(path, 1, { ...opts, lateral: -0.65, phase: 0.3 });
    fleet(
      S,
      `plough`,
      (m) => {
        m.set(M.TIMBER, 0x5c3e22);
        m.beam([2.2, 1.15, 0], [-0.1, 0.35, 0], 0.11);
        m.beam([-0.1, 0.35, 0], [-0.8, 1.0, 0.18], 0.08);
        m.beam([-0.1, 0.35, 0], [-0.8, 1.0, -0.18], 0.08);
        m.set(M.BRONZE, 0x8a6430);
        m.tri([0.35, 0.02, 0], [-0.25, 0.32, 0.13], [-0.25, 0.32, -0.13]);
        m.set(M.TIMBER, 0x6a4a2a);
        m.beam([2.35, 1.2, -1.0], [2.35, 1.2, 1.0], 0.1);
      },
      { path, count: 1, start: s0 - 2.6, speed, ranges: [[0, 0, 500, 600]] },
    );
    ploughman.walk(path, 1, { ...opts, start: s0 - 3.7 });
    P_.sack.walk(path, 1, { ...opts, start: s0 - 8, speed });
  }
  // reapers, sheaves and carriers in the ripe barley
  let ripe = 0;
  const sheaf = propSet(S, 'sheaf', (m, l) => {
    m.set(M.THATCH, 0xd8ac50);
    m.cyl(0, 0, 0, 0.3, 0.12, 0.7, l ? 6 : 10, false, true);
    m.cone(0, 0.7, 0, 0.3, 0.38, l ? 6 : 10);
    m.set(M.FABRIC, 0x8a6030);
    m.cyl(0, 0.62, 0, 0.15, 0.15, 0.09, l ? 6 : 10, false, true);
  }, { bands: [[0, 0, 80, 100], [80, 100, 420, 520]], cell: 128 });
  for (const p of PLOTS) {
    if (!p[6]) continue;
    const [cx, cz, w, d] = p;
    if (p[5] === 4) for (let i = 0; i < 30; i++) sheaf.add(cx - w / 2 + 3 + (i % 10) * 4.4, cz - d / 2 + 5 + Math.floor(i / 10) * 9 + r.range(-0.5, 0.5), r.range(0.9, 1.15));
    if (p[5] === 1 && ripe++ % 3 === 0) {
      for (let k = 0; k < 6; k++) P_.work.place(cx - w / 2 - 0.6 + r.range(-0.4, 0.4), cz - d / 2 + 4 + k * 4.4, r.range(-0.3, 0.3), 1);
      P_.kneel.place(cx - w / 2 - 2.2, cz, r() * TAU, 1);
      for (let k = 0; k < 6; k++) sheaf.add(cx - w / 2 - 2.5 - r.range(0, 2), cz - 8 + k * 3, 1);
      P_.sack.walk(lane(S, [[cx - w / 2 - 3, cz - 14], [cx - w / 2 - 3, cz + 14]], 0.5), 2, { speed: 0.9 });
    }
  }
  // threshing floor with oxen treading in a circle
  for (const [x, z] of [[372, 40], [-560, 190]]) {
    if (!g.free(x, z, OCC.WATER | OCC.BUILD)) continue;
    const y = g.height(x, z);
    mb.set(M.PAVE, 0xc0a070);
    mb.cyl(x, y - 0.25, z, 9, 9, 0.32, 28, true);
    mb.set(M.THATCH, 0xe0b858);
    mb.cyl(x, y + 0.07, z, 7, 5.5, 0.14, 24, true);
    mb.cone(x + 11, y, z + 3, 3.2, 3.0, 16);
    mb.cone(x + 10, y, z - 5, 2.4, 2.2, 16);
    const circ = S.paths.add(Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * TAU; return [x + Math.cos(a) * 4.6, y + 0.2, z + Math.sin(a) * 4.6]; }));
    ox.walk(circ, 4, { speed: 0.7, jitter: 0, spread: 0.3, start: 0, gap: S.paths.length(circ) / 4 });
    for (let k = 0; k < 6; k++) P_.work.place(x + Math.cos(k * 1.05) * 8, z + Math.sin(k * 1.05) * 8, Math.atan2(Math.sin(k * 1.05), -Math.cos(k * 1.05)), 1);
    S.particles.emit({ pos: [x, y + 0.6, z], vel: [0.8, 0.7, 0.2], count: 26, life: 3.5, size: [0.25, 1.4], type: P.DUST, spread: 4, alpha: 0.2 });
    g.markCircle(x, z, 10, OCC.BUILD);
  }
  // herds of goats and sheep with their herders
  const goatW = new Creature(S, 'goatW', quadruped(BEASTS.goat), quadWalk(0.9, 0.5), { lods: 'small', scale: 0.25, belly: 0.4, pattern: 0x2a1e14 });
  const goatG = new Creature(S, 'goatG', quadruped(BEASTS.goat), quadGraze(-1.0), { lods: 'small', scale: 0.25, belly: 0.4, pattern: 0x2a1e14 });
  const sheepG = new Creature(S, 'sheepG', quadruped(BEASTS.sheep), quadGraze(-1.0), { lods: 'small', scale: 0.25 });
  for (const [x, z] of [[-330, -20], [-690, 190], [420, -60], [-250, 700], [130, 650], [-120, -60], [180, -40], [620, 200]]) {
    for (let i = 0; i < 22; i++) {
      const px = x + r.range(-20, 20), pz = z + r.range(-15, 15);
      if (!g.free(px, pz, OCC.WATER | OCC.BUILD | OCC.ROAD | OCC.FIELD)) continue;
      (i % 2 ? goatG : sheepG).place(px, pz, r() * TAU, r.range(0.8, 1.1));
    }
    goatW.walk(loop(S, x, z, 26, 20), 7, { speed: 0.55, spread: 2 });
    P_.priest.place(x + r.range(-8, 8), z + 18, r() * TAU, 1);
  }
  // paths between fields, with people and laden donkeys
  const donkey = new Creature(S, `donkeyF`, quadruped(BEASTS.donkey), quadWalk(1.35, 0.42), { lods: 'beast', scale: 0.4, belly: 0.8 });
  for (const road of [
    [[-780, 175], [-640, 168], [-520, 105], [-440, 110], [-330, 120], [-286, 112]],
    [[-640, 320], [-520, 318], [-420, 300], [-360, 330], [-300, 420], [-230, 470]],
    [[344, 120], [420, 130], [470, 170], [560, 180], [700, 170]],
    [[-120, 470], [-60, 540], [40, 570], [140, 640], [210, 700]],
    [[60, 320], [90, 380], [70, 430]],
  ]) {
    const id = lane(S, road, 1.0);
    P_.manWalk2.walk(id, 6, { speed: 1.1, spread: 0.6 });
    P_.carry.walk(id, 4, { speed: 0.95 });
    donkey.walk(id, 4, { speed: 0.95 });
    ribbon(S, road, 2.6, M.SOIL, 0xb89668, { lift: 0.02, detail: 1 });
  }
  // reed halls on the far bank
  for (const [x, z, yaw] of [[-520, 345, 0.2], [-488, 372, 0.15], [-556, 380, -0.3]]) {
    mudhif(S, K, x, z, yaw);
  }
}

function mudhif(S, K, x, z, yaw) {
  const mb = S.mb;
  const g = S.ground;
  const y = g.height(x, z);
  const L = 20, W = 7, H = 5.4;
  mb.push(x, y - 0.2, z, yaw);
  const n = 14;
  const prof = (u) => [Math.cos(u * PI) * (W / 2), Math.pow(Math.sin(u * PI), 0.75) * H];
  const bays = 9;
  for (let i = 0; i < n; i++) {
    const [z0, y0] = prof(i / n), [z1, y1] = prof((i + 1) / n);
    mb.set(M.THATCH, i % 2 ? 0xc0a05c : 0xb49452);
    mb.quad([-L / 2, y0, z0], [L / 2, y0, z0], [L / 2, y1, z1], [-L / 2, y1, z1]);
    mb.quad([L / 2, y0, z0], [-L / 2, y0, z0], [-L / 2, y1, z1], [L / 2, y1, z1]);
    // gable ends of woven matting
    mb.set(M.THATCH, 0x9a7c40);
    mb.tri([L / 2 - 0.4, 0, 0], [L / 2 - 0.4, y1, z1], [L / 2 - 0.4, y0, z0]);
    mb.tri([-L / 2 + 0.4, 0, 0], [-L / 2 + 0.4, y0, z0], [-L / 2 + 0.4, y1, z1]);
  }
  // bundled reed ribs
  mb.set(M.THATCH, 0xd8bc74);
  for (let b = 0; b <= bays; b++) {
    const px = -L / 2 + (b * L) / bays;
    mb.tube(Array.from({ length: 13 }, (_, i) => { const [pz, py] = prof(i / 12); return [px, py * 1.015, pz * 1.02]; }), 0.2, 8, false);
  }
  for (const s of [-1, 1]) {
    for (const pz of [-2.9, -1.5, 1.5, 2.9]) mb.tube([[s * (L / 2 + 0.1), 0, pz], [s * (L / 2 + 0.1), 3.5, pz * 0.9], [s * (L / 2 + 0.1), 6.2, pz * 0.62]], (u) => 0.3 - u * 0.18, 8, true);
  }
  mb.set(M.PLAIN, 0x16100a);
  mb.box(L / 2 - 0.36, 0.2, 0, 0.08, 2.4, 1.6);
  mb.pop();
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const ex = x + c * (L / 2 + 2.5), ez = z - s * (L / 2 + 2.5);
  fire(S, ex + 1.5, ez + 1.5, { size: 0.55, light: 4 });
  K.people.sit.place(ex, ez + 1.5, 0, 1);
  K.people.sitW.place(ex + 3, ez + 1.2, PI, 1);
  K.people.talk.place(ex - 0.5, ez - 1.5, -0.8, 1);
  for (let i = 0; i < 6; i++) K.pot.add(ex + Math.cos(i) * 3, ez - 3 + Math.sin(i * 2), 1);
  g.markRect(x, z, L / 2 + 1, W / 2 + 1, yaw, OCC.BUILD);
}

// ── the river: reed boats, fishermen, quay and nets ───────────────────────
function river(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const reedBoat = (m, l) => {
    const n = l ? 6 : 16;
    const L = 8.4;
    // three fat bundles lashed side by side, ends swept up
    for (const [off, rad, yk] of [[0, 0.3, 0.1], [0.46, 0.25, 0.26], [-0.46, 0.25, 0.26]]) {
      m.set(M.THATCH, off ? 0xc8a458 : 0xb89448);
      m.tube(Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * 2 - 1; return [u * L / 2, yk + Math.pow(Math.abs(u), 4) * 1.15 - 0.05, off * (1 - Math.pow(Math.abs(u), 3) * 0.85)]; }), (t) => rad * (0.35 + 0.65 * Math.sin(Math.max(0.04, Math.min(0.96, t)) * PI)), l ? 6 : 9, true);
    }
    if (!l) {
      m.set(M.FABRIC, 0x5a3a20);
      for (let i = -3; i <= 3; i++) m.tube(Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * PI; return [i * 1.0, 0.18 - Math.sin(a) * 0.34 + 0.08, Math.cos(a) * 0.72 * (1 - Math.abs(i) * 0.1)]; }), 0.025, 4, false);
      m.set(M.SOIL, 0xc8a040);
      m.ellipsoid(1.4, 0.55, 0, 0.55, 0.28, 0.4, 10, 6);
      m.set(M.POTTERY, 0xb06a40, 1);
      for (const [px, pz] of [[-1.2, 0.2], [-1.65, -0.16], [-2.1, 0.12]]) m.lathe(px, pz, [[0.06, 0.38], [0.22, 0.52], [0.18, 0.76], [0.08, 0.84], [0.1, 0.9]], 10);
      m.set(M.TIMBER, 0x6a4a28);
      m.beam([-3.0, 1.3, 0.55], [-3.9, -0.4, 0.9], 0.07);
    }
  };
  // two lanes of river traffic
  const pts = [], pts2 = [];
  const a = new THREE.Vector3(), t = new THREE.Vector3();
  for (let s = RIVER.nearest(520, 420).s; s <= RIVER.nearest(-820, 270).s; s += 16) {
    RIVER.at(s, a);
    pts.push([a.x, 0.05, a.z]);
    pts2.push([a.x, 0.5, a.z]);
  }
  const water = S.paths.addLane(pts, 13);
  const deck = S.paths.addLane(pts2, 13);
  const len = S.paths.length(water);
  const speed = 1.5, count = 14;
  fleet(S, 'reedboat', reedBoat, { path: water, count, start: 40, gap: len / count, speed, ranges: [[0, 0, 200, 250], [200, 250, 1e7, 1e7 + 1]] });
  P_.paddle.walk(deck, count, { speed, jitter: 0, spread: 0, scaleVar: 0.03, start: 40 - 2.4, gap: len / count });
  P_.stand.walk(deck, count, { speed, jitter: 0, spread: 0, scaleVar: 0.03, start: 40 + 0.2, gap: len / count });
  for (let i = 0; i < Math.min(count, 12); i++) {
    S.boats.push((time) => {
      const s = (40 + (i * len) / count + speed * time) % len;
      S.paths.at(water, s, a);
      S.paths.tangent(water, s, t);
      return { x: a.x, z: a.z, heading: Math.atan2(t.z, t.x), strength: 0.45 };
    });
  }
  // the quay below the town: mud-brick landing stages, moored boats, nets drying
  for (const x of [-60, -22, 26]) {
    const s = RIVER.nearest(x, 420).s;
    const e = bank(s, s + 1, 0, -1, 1)[0];
    const [qx, qz] = e;
    RIVER.tangent(s, t);
    const yaw = Math.atan2(-t.z, t.x);
    mb.push(qx, 0, qz, yaw);
    mb.set(M.MUDBRICK, 0x8c6844);
    mb.box(0, -4, 0.6, 14, 5.0, 5);
    mb.set(M.TIMBER, 0x4c3420);
    for (let i = -3; i <= 3; i++) mb.cyl(i * 2.1, -4, 3.3, 0.16, 0.16, 5.6, 8, true, true);
    mb.pop();
    for (let i = 0; i < 6; i++) K.pot.add(qx + r.range(-5, 5), qz + r.range(-1.5, 0.5), r.range(0.8, 1.2), null, 1.0);
    for (let i = 0; i < 4; i++) K.basket.add(qx + r.range(-5, 5), qz + r.range(-1.8, 0.2), 1.1, null, 1.0);
    P_.sack.place(qx + 2, qz - 0.3, r() * TAU, 1, 1.0);
    P_.talk2.place(qx - 2.6, qz - 0.6, r() * TAU, 1, 1.0);
    P_.kneel.place(qx - 0.4, qz + 0.2, -PI / 2, 1, 1.0);
    g.markCircle(qx, qz, 8, OCC.BUILD);
    // a moored boat
    mb.push(qx + t.x * 3 - t.z * 5.2, 0.05, qz + t.z * 3 + t.x * 5.2, yaw);
    reedBoat(mb, 0);
    mb.pop();
    S.water.rock(qx - t.z * 5.2, qz + t.x * 5.2, 2.5, 0.5);
  }
  // fishing nets hung to dry and men casting from the shallows
  for (const [nx, nz] of [[-96, 350], [-120, 336], [150, 505], [-330, 218]]) {
    const y = g.height(nx, nz);
    mb.set(M.TIMBER, 0x5c4228);
    for (let k = 0; k < 4; k++) mb.box(nx + k * 2.4 - 3.6, y - 0.3, nz, 0.11, 2.5, 0.11);
    mb.box(nx, y + 2.1, nz, 7.4, 0.07, 0.07);
    mb.set(M.NET, 0x7a6848);
    for (let k = 0; k < 3; k++) {
      const x0 = nx + k * 2.4 - 3.6;
      mb.quad([x0, y + 0.5, nz + 0.25], [x0 + 2.4, y + 0.55, nz + 0.2], [x0 + 2.4, y + 2.12, nz], [x0, y + 2.12, nz], [[0, 0], [2.4, 0], [2.4, 1.7], [0, 1.7]]);
    }
    P_.sit.place(nx + 5, nz + 0.5, r() * TAU, 1);
    P_.work.place(nx - 2, nz - 1.4, -PI / 2, 1);
    K.basket.add(nx + 4.2, nz + 1.2, 1);
  }
  const fisher = new Creature(S, 'fisher', human({ torso: 'bare', hat: 'headcloth' }), ANIM.work, { lods: 'person', pal: K.pal });
  for (const s of [RIVER.nearest(-190, 300).s, RIVER.nearest(110, 515).s, RIVER.nearest(-520, 205).s, RIVER.nearest(420, 460).s]) {
    for (const side of [-1, 1]) {
      const [fx, fz] = bank(s, s + 1, -3.5, side, 1)[0];
      fisher.place(fx, fz, r() * TAU, 1, -0.55);
      S.water.rock(fx, fz, 0.6, 0.6);
    }
  }
}

// ── birds ─────────────────────────────────────────────────────────────────
function wildlife(S) {
  const ibis = { span: 1.1, body: 0.55, color: 0xe8e4dc, wing: 0xd8d4cc, beak: 0x2a2420, neck: 0.3, tail: 0.16, scale: 0.25 };
  const pigeon = { span: 0.62, body: 0.3, color: 0x8a8a94, wing: 0x70707c, beak: 0x30282c, tail: 0.14, scale: 0.15 };
  const kite = { span: 1.8, body: 0.6, color: 0x5a3c24, wing: 0x422c1a, beak: 0xd0a030, tail: 0.35, scale: 0.3 };
  flock(S, 'ibis', { model: ibis, count: 24, at: [-250, 22, 270], rx: 190, rz: 70, speed: 11, rate: 2.4, amp: 0.55, gap: 3.2, spread: 3 });
  flock(S, 'ibis', { model: ibis, count: 16, at: [200, 40, 480], rx: 230, rz: 110, speed: 12, rate: 2.2, amp: 0.55, gap: 3.4, spread: 3, dir: -1 });
  flock(S, 'pigeon', { model: pigeon, count: 40, at: [20, 22, 190], rx: 60, rz: 45, speed: 10, rate: 4.5, amp: 0.8, gap: 1.4, spread: 3 });
  flock(S, 'pigeon', { model: pigeon, count: 30, at: [0, 282, -420], rx: 70, rz: 60, speed: 10, rate: 4.5, amp: 0.8, gap: 1.6, spread: 4, dir: -1 });
  flock(S, 'kite', { model: kite, count: 6, at: [-100, 150, 100], rx: 330, rz: 260, speed: 10, rate: 0.7, amp: 0.2, gap: 45, spread: 14 });
}

// ── the litter of daily life in every open space ──────────────────────────
function clutter(S, K) {
  const mb = S.mb;
  const r = S.rand;
  const g = S.ground;
  const P_ = K.people;
  const cloths = [0xb8482c, 0x2f5c80, 0xd8b058, 0x7a8a40, 0xe4d8bc, 0x8a3858];
  const goat = new Creature(S, 'goatY', quadruped(BEASTS.goat), quadGraze(-0.9), { lods: 'small', scale: 0.25, belly: 0.4, pattern: 0x2a1e14 });
  const dog = new Creature(S, 'dogB', quadruped(BEASTS.dog), quadStand(), { lods: 'small', scale: 0.25, belly: 0.4 });
  const vendor = (x, z) => {
    // goods spread on a mat on the ground, the seller squatting beside them
    const y = g.height(x, z);
    const yaw = r() * TAU;
    mb.push(x, y, z, yaw);
    mb.detail(1);
    mb.set(r() < 0.5 ? M.THATCH : M.FABRIC, r() < 0.5 ? 0xb89450 : r.pick(cloths), 1);
    mb.box(0, 0.01, 0, 2.3, 0.035, 1.6);
    mb.detail(2);
    const kind = r.int(0, 2);
    for (let k = 0; k < 14; k++) {
      const px = -0.9 + (k % 7) * 0.3, pz = -0.4 + Math.floor(k / 7) * 0.5;
      if (kind === 0) { mb.set(M.SOIL, r.pick([0xc8a028, 0xa03820, 0x6a8828, 0xd87028])); mb.dome(px, 0.045, pz, 0.14, 0.13, 8, 3); }
      else if (kind === 1) { mb.set(M.POTTERY, 0xb4703e, 1); mb.lathe(px, pz, [[0.04, 0.045], [0.12, 0.12], [0.1, 0.24], [0.05, 0.29], [0.07, 0.33]], 8); }
      else { mb.set(M.THATCH, 0xa8854c); mb.cyl(px, 0.045, pz, 0.08, 0.11, 0.12, 8, true, true); }
    }
    mb.detail(0);
    mb.pop();
    (r() < 0.5 ? P_.sit : P_.sitW).place(x - Math.sin(yaw) * 1.15, z - Math.cos(yaw) * 1.15, yaw - PI / 2, 1);
    if (r() < 0.6) (r() < 0.5 ? P_.talk : P_.talk2).place(x + Math.sin(yaw) * 1.5, z + Math.cos(yaw) * 1.5, yaw + PI / 2, 1);
  };
  const fill = (x0, z0, x1, z1, n, vendors = 0) => {
    for (let i = 0; i < n; i++) {
      const x = r.range(x0, x1), z = r.range(z0, z1);
      if (!g.free(x, z, OCC.WATER | OCC.BUILD) || riverDist(x, z).edge < 4) continue;
      const k = r();
      if (k < 0.34) { K.pot.add(x, z, r.range(0.6, 1.3)); if (r() < 0.5) K.pot.add(x + 0.8, z + 0.3, r.range(0.5, 1.0)); }
      else if (k < 0.52) K.basket.add(x, z, r.range(0.7, 1.2));
      else if (k < 0.6) {
        // woodpile or stacked reed bundles
        const y = g.height(x, z);
        mb.detail(1);
        const reeds = r() < 0.5;
        mb.set(reeds ? M.THATCH : M.BARK, reeds ? 0xc8a860 : 0x5c4028);
        const yaw = r() * TAU;
        mb.push(x, y, z, yaw);
        for (let j = 0; j < 9; j++) {
          const row = j < 4 ? 0 : j < 7 ? 1 : 2;
          const off = (j - (row === 0 ? 1.5 : row === 1 ? 5 : 7.5)) * 0.24;
          mb.tube([[-1.1, 0.11 + row * 0.2, off], [1.1, 0.11 + row * 0.2, off + r.range(-0.04, 0.04)]], 0.11, 7, true);
        }
        mb.pop();
        mb.detail(0);
      } else if (k < 0.68) goat.place(x, z, r() * TAU, r.range(0.8, 1.05));
      else if (k < 0.71) dog.place(x, z, r() * TAU, r.range(0.85, 1.05));
      else if (k < 0.8) { (r() < 0.5 ? P_.stand : P_.talk).place(x, z, r() * TAU, 1); P_.talk2.place(x + 1.1, z + 0.4, 2.8, 1); }
      else if (k < 0.86) P_.work.place(x, z, r() * TAU, 1);
      else if (k < 0.9) { P_.kneel.place(x, z, r() * TAU, 1); K.pot.add(x + 0.7, z, 0.9); }
    }
    for (let i = 0; i < vendors; i++) {
      const x = r.range(x0, x1), z = r.range(z0, z1);
      if (g.free(x, z, OCC.WATER | OCC.BUILD)) { vendor(x, z); g.markCircle(x, z, 1.6, OCC.BUILD); }
    }
  };
  fill(MARKET.x - 39, MARKET.z - 35, MARKET.x + 39, MARKET.z + 35, 150, 34); // market square
  fill(-262, 30, -196, 118, 170, 6);                                        // potters' yard
  fill(-250, 70, 318, 78, 90, 6);                                           // cross streets
  fill(-240, 144, 305, 152, 90, 6);
  fill(-6, 16, 6, 250, 46, 8);                                              // processional avenue
  fill(-130, 296, 40, 330, 110, 5);                                         // river strand
  fill(40, 290, 330, 360, 200, 8);
  fill(150, 20, 232, 70, 70, 0);                                            // granary yard
}

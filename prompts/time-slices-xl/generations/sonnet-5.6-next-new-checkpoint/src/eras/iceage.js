// ───────────────────────────────────────────────────────────────────────────
// 20,000 BC. A glacier pours off the hill and calves into milky meltwater;
// tundra and drifted snow; mammoths, woolly rhinos and a great reindeer herd;
// fur-clad hunters at smoking fires among huts of mammoth bone; a painted
// rock shelter in the bluff.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GM, OCC } from '../ground.js';
import { M } from '../mesh.js';
import { AT } from '../atlas.js';
import { LEAF } from '../textures.js';
import { P } from '../particles.js';
import { groundCover } from '../flora.js';
import { Creature, palette } from '../rigs.js';
import { quadruped, quadWalk, quadGraze, quadStand, BEASTS, ANIM, human } from '../models.js';
import { RIVER, riverDist, riverHalfWidth, HILL, bluffInfo } from '../landform.js';
import { Polyline, PolyField, splinePoints, TAU, clamp, lerp, smoothstep, fbm2, noise2, noise3, fract, rng } from '../util.js';
import { rocks, pebbles, logs, route, lane, loop, flock, fire, footprints, ribbon, bank } from './common.js';

const ICE_PATH = new Polyline(
  splinePoints([[26, -468], [-38, -352], [-128, -236], [-198, -92], [-246, 52], [-282, 148], [-297, 214]], 10).map((p) => new THREE.Vector3(p.x, 0, p.z)),
);
const ICE_L = ICE_PATH.length;
const iceHalf = (s) => lerp(165, 58, smoothstep(0, ICE_L * 0.8, s)) + Math.sin(s / 61) * 6;
const iceField = new PolyField(ICE_PATH, 200, 30);

export default {
  label: '20,000 BC',
  baseMat: GM.TUNDRA,
  water: 'melt',
  haze: [0.70, 0.76, 0.88, 0.00014],
  terrain: { snowLine: 52, rockTint: [0.92, 0.94, 1.0] },
  fallTint: [0.22, 0.38, 0.40],
  cliffVeg: { bush: 0x8c6c48, grass: 0xb89a58, snow: 0.45 },

  shape(S) {
    const g = S.ground;
    // notch for the painted shelter in the bluff face
    g.edit(-578, 436, -540, 462, (x, z, h) => {
      const u = 1 - smoothstep(8.0, 14.5, Math.abs(x + 559));
      const v = smoothstep(436, 441, z) * (1 - smoothstep(455.5, 458, z));
      const k = u * v;
      return k > 0 ? lerp(h, 3.6, k) : undefined;
    });
    // meltwater streams running from the ice into the river
    g.carveAlong([[-352, 96], [-372, 140], [-396, 170], [-408, 196]], 4.5, -0.7, 5);
    g.carveAlong([[-196, 190], [-170, 226], [-158, 268], [-170, 300]], 3.5, -0.6, 5);
    // paint
    g.scatterBlobs(GM.SNOW, 420, 5, 30, 0.95, (x, z) => riverDist(x, z).edge > 7);
    g.scatterBlobs(GM.GRAVEL, 120, 6, 24, 0.8, (x, z) => riverDist(x, z).edge < 60);
    g.paintLine(GM.GRAVEL, RIVER.pts, 90, 0.95);
    g.paintLine(GM.GRAVEL, ICE_PATH.pts, 215, 0.55);
    g.paintFn(GM.ICE, (x, z) => {
      const q = iceField.query(x, z);
      if (!q) return 0;
      return 1 - smoothstep(iceHalf(q.s) * 0.8, iceHalf(q.s) * 0.98, q.d);
    });
    // trodden ground at the camp and in the shelter
    for (const [x, z, r] of [[-474, 292, 22], [-558, 447, 12], [-545, 420, 16], [-500, 130, 13]]) g.paintBlob(GM.SOIL, x, z, r, 0.7);
    for (const [x, z, r] of [[-468, 286, 15], [-482, 299, 13], [-455, 310, 12], [-506, 134, 9]]) g.paintBlob(GM.MUD, x, z, r, 0.55);
    g.paintBlob(GM.ROCK, -558, 450, 14, 0.9);
    // nothing grows or stands on the ice
    for (let s = 0; s < ICE_L; s += 14) {
      const p = ICE_PATH.at(s, new THREE.Vector3());
      g.markCircle(p.x, p.z, iceHalf(s) * 0.92, OCC.PLAZA);
    }
  },

  build(S) {
    const g = S.ground;
    const r = S.rand;
    const mb = S.mb;
    const F = S.flora;

    S.water.channel([[-352, 96], [-372, 140], [-396, 170], [-408, 196]], 7, 0, 1.2, 3);
    S.water.channel([[-196, 190], [-170, 226], [-158, 268], [-170, 300]], 6, 0, 0.9, 3);
    glacier(S);

    // ── vegetation: dwarf willow, birch, a few dark spruce stands ─────────
    F.define('spruce', 'conifer', { h: 11, w: 4.2, leaf: 0x708a74 }, { snow: 0.85 });
    F.define('spruceS', 'conifer', { h: 5.5, w: 2.6, leaf: 0x78927a }, { snow: 0.9, band: 'mid' });
    F.define('dbirch', 'birch', { h: 3.2, leaf: 0xc89a4a }, { snow: 0.35, band: 'mid' });
    F.define('dwillow', 'clump', { h: 0.6, cell: LEAF.SMALL, leaf: 0xb08848, aspect: 1.25, spread: 0.55 }, { snow: 0.12, band: 'mid', cast: false });
    F.define('juniper', 'shrub', { h: 1.4, cell: LEAF.PINE, leaf: 0x7e946e }, { snow: 0.65 });
    F.define('tuft', 'clump', { h: 0.7, cell: LEAF.GRASS, leaf: 0xd8bc74, aspect: 0.9, spread: 0.4 }, { snow: 0.25, cast: false });
    F.define('sedge', 'clump', { h: 1.1, cell: LEAF.REED, leaf: 0xc8a868, aspect: 0.5, spread: 0.7 }, { snow: 0.3, cast: false });
    F.define('deadtree', 'snag', { h: 6 }, { variants: 2 });

    const mask = OCC.WATER | OCC.BUILD | OCC.KEEP | OCC.PLAZA;
    const stand = (x, z) => {
      const n = fbm2(x / 150 + 2.7, z / 150 + 5.3, 3);
      const camp = Math.hypot(x + 476, z - 292) < 75 || Math.hypot(x + 558, z - 430) < 40 ? 0 : 1;
      const view = Math.hypot(x - 120, z - 780) < 170 ? 0.12 : 1;
      return riverDist(x, z).edge > 12 && g.height(x, z) < 70 ? clamp((n - 0.06) * 3.2, 0, 1) * camp * view : 0;
    };
    F.scatter('spruce', 1000, stand, { mask, min: 0.65, max: 1.3 });
    F.scatter('spruceS', 800, (x, z) => stand(x, z) * 0.8 + 0.015, { mask, min: 0.6, max: 1.4 });
    F.scatter('dbirch', 700, (x, z) => (riverDist(x, z).edge > 5 ? 0.25 + Math.max(0, fbm2(x / 80, z / 80, 2)) : 0), { mask });
    F.scatter('dwillow', 2200, (x, z) => (riverDist(x, z).edge > 2 && g.height(x, z) < 60 ? clamp(0.3 + fbm2(x / 40, z / 40, 3), 0, 1) : 0), { mask, min: 0.6, max: 1.5 });
    F.scatter('juniper', 900, (x, z) => (riverDist(x, z).edge > 6 && g.height(x, z) < 80 ? 0.4 : 0), { mask });
    F.scatter('tuft', 9000, (x, z) => (riverDist(x, z).edge > 1 && g.height(x, z) < 70 ? clamp(0.45 + fbm2(x / 28, z / 28, 3), 0, 1) : 0), { mask, min: 0.6, max: 1.4 });
    F.scatter('sedge', 1600, (x, z) => { const e = riverDist(x, z).edge; return e > 0 && e < 9 ? 0.8 : 0; }, { mask: OCC.BUILD | OCC.KEEP, tries: 60 });
    F.scatter('deadtree', 80, (x, z) => (riverDist(x, z).edge > 6 ? 0.5 : 0), { mask });

    // glacial debris: moraines, erratics, pebble bars
    const stone = rocks(S, 'erratic', 0x6c6a70);
    const dark = rocks(S, 'moraine', 0x3e3a38);
    const tmp = new THREE.Vector3(), tan = new THREE.Vector3();
    for (let s = 60; s < ICE_L; s += 2.4) {
      ICE_PATH.at(s, tmp);
      ICE_PATH.tangent(s, tan);
      for (const side of [-1, 1]) {
        const o = (iceHalf(s) * r.range(0.9, 1.12)) * side;
        const x = tmp.x - tan.z * o, z = tmp.z + tan.x * o;
        if (g.free(x, z, OCC.WATER)) dark.add(x, z, r.range(0.4, r() < 0.04 ? 5 : 2.2));
      }
    }
    stone.scatter(240, () => 1, { min: 0.8, max: 3.6, sink: 0.25, mask });
    stone.scatter(900, (x, z) => { const e = riverDist(x, z).edge; return e > -1 && e < 10 ? 1 : 0; }, { min: 0.3, max: 1.4, mask: OCC.KEEP | OCC.BUILD, tries: 40 });
    const pb = pebbles(S, 'pebble', 0x57524c);
    pb.scatter(1100, (x, z) => (riverDist(x, z).edge > -0.5 && riverDist(x, z).edge < 22 ? 1 : 0.06), { min: 0.6, max: 1.5, mask: OCC.KEEP, tries: 12 });
    logs(S, 'driftwood', 0x7a6a56).scatter(90, (x, z) => { const e = riverDist(x, z).edge; return e > 0 && e < 8 ? 1 : 0; }, { min: 0.6, max: 1.1, mask: OCC.KEEP | OCC.BUILD, tries: 80 });
    for (const [x, z, k] of [[-640, 214, 2.4], [-520, 168, 3.2], [-120, 330, 2.4], [60, 466, 3], [-760, 268, 2.6]]) {
      stone.add(x, z, k, null, -1.0);
      S.water.rock(x, z, k * 0.8, 1);
    }

    // ── people ───────────────────────────────────────────────────────────
    const furs = palette({ a: [0x7a5a38, 0x5e4228, 0x93744c, 0x4c3826, 0xa8896058, 0x6b4a30, 0x836240, 0x584434], skin: [0xc08a64, 0xa87450, 0x8e5e40, 0xd0a080], hair: [0x1a100a, 0x2a1a0e, 0x40281a, 0x14100c] });
    const man = (name, o, anim) => new Creature(S, name, human({ torso: 'fur', ...o }), anim, { lods: 'person', pal: furs });
    const sitter = man('hSit', { hat: 'hood' }, ANIM.sit);
    const stander = man('hStand', { hat: 'long', hold: 'spear' }, ANIM.stand);
    const talker = man('hTalk', { hat: 'hood' }, ANIM.talk);
    const worker = man('hKneel', { hat: 'long' }, ANIM.kneel);
    const scraper = man('hWork', { hat: 'hair', hold: 'tool' }, ANIM.work);
    const hunter = man('hWalk', { hat: 'hood', hold: 'spear' }, ANIM.spearwalk);
    const porter = man('hCarry', { hat: 'long', hold: 'sack' }, ANIM.walk);
    const child = man('hChild', { hat: 'hood' }, ANIM.run);
    const breathe = (x, y, z, k = 1) => S.particles.emit({ pos: [x, y, z], vel: [0.3, 0.14, 0.1], count: 2, life: 2.4, size: [0.07 * k, 0.34 * k], type: P.BREATH, spread: 0.03 * k, alpha: 0.24 });
    const put = (c, x, z, yaw, sc = 1, h = 1.62) => {
      c.place(x, z, yaw, sc);
      breathe(x + Math.cos(yaw) * 0.2, g.height(x, z) + h * sc, z - Math.sin(yaw) * 0.2);
    };

    // ── the camp ─────────────────────────────────────────────────────────
    const CX = -474, CZ = 292;
    for (const [dx, dz, s, yaw] of [[-13, 7, 1.0, 0.4], [11, 11, 1.15, 2.5], [2, -14, 0.9, -1.4], [-18, -9, 0.85, 1.1]]) boneHut(S, CX + dx, CZ + dz, s, yaw);
    fire(S, CX, CZ, { size: 1.25, light: 7 });
    fire(S, CX + 15, CZ - 6, { size: 0.8, light: 6 });
    fire(S, CX - 9, CZ + 17, { size: 0.7, light: 5 });
    g.markCircle(CX, CZ, 24, OCC.BUILD);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      const x = CX + Math.cos(a) * 2.3, z = CZ + Math.sin(a) * 2.3;
      put(i % 3 === 2 ? talker : sitter, x, z, Math.atan2(-(CZ - z), CX - x), i === 4 ? 0.7 : 1, i % 3 === 2 ? 1.62 : 1.15);
      // a skin to sit on
      mb.detail(3);
      mb.set(M.HIDE, i % 2 ? 0x5a3c22 : 0x8a6c48);
      mb.push(x, g.height(x, z) + 0.03, z, a);
      mb.ellipsoid(0, 0, 0, 0.7, 0.04, 0.55, 12, 3);
      mb.pop();
      mb.detail(0);
    }
    put(talker, CX + 13.2, CZ - 5.2, -2.4);
    put(stander, CX + 14.4, CZ - 7.9, 2.2);
    put(sitter, CX - 8, CZ + 15.4, -2.1, 1, 1.15);
    put(worker, CX - 10.6, CZ + 16.4, -0.3, 1, 1.0);
    put(stander, CX - 20, CZ + 3, 0.2);
    put(stander, CX + 22, CZ + 8, 3.3);
    // flint knapper and a litter of flakes
    put(worker, CX + 5.2, CZ + 3.4, 3.6, 1, 1.0);
    mb.detail(3);
    for (let i = 0; i < 70; i++) {
      const x = CX + 4.6 + r.range(-1, 1), z = CZ + 3.2 + r.range(-1, 1);
      mb.set(M.ROCK, i % 5 ? 0x2c2e36 : 0x6a6258);
      const y = g.height(x, z) + 0.02;
      const a = r() * TAU, s = r.range(0.03, 0.1);
      mb.tri([x + Math.cos(a) * s, y, z + Math.sin(a) * s], [x - Math.sin(a) * s * 0.5, y + s * 0.5, z + Math.cos(a) * s * 0.5], [x - Math.cos(a) * s, y, z - Math.sin(a) * s]);
    }
    mb.detail(0);
    // drying racks with stretched hides, and the women scraping them
    for (const [x, z, yaw] of [[CX - 4, CZ + 10, 0.1], [CX + 8, CZ - 9.5, 1.3], [CX + 18, CZ + 3, -0.8], [CX - 15, CZ - 1, 1.9]]) {
      dryingRack(S, x, z, yaw);
      const sx = x + Math.sin(yaw) * 1.1, sz = z + Math.cos(yaw) * 1.1;
      put(scraper, sx, sz, yaw + Math.PI / 2, 0.97, 1.35);
    }
    // spears stacked, tools, baskets of bone
    for (const [x, z] of [[CX - 6, CZ - 5], [CX + 9, CZ + 3]]) spearStack(S, x, z);
    child.walk(loop(S, CX, CZ + 2, 9, 7), 4, { speed: 2.6, scale: 0.62, spread: 0.6 });
    hunter.walk(lane(S, [[CX + 6, CZ - 2], [-455, 250], [-420, 244], [-380, 262], [-330, 305]], 0.9), 7, { speed: 1.25, spread: 0.7 });
    porter.walk(lane(S, [[CX - 8, CZ + 8], [-510, 340], [-540, 400], [-556, 438]], 0.8), 6, { speed: 1.0, spread: 0.5 });
    footprints(S, [[CX + 6, CZ - 2], [-455, 250], [-420, 244], [-380, 262], [-330, 305]], { stride: 0.72, width: 0.35, size: [0.27, 0.12], color: 0x5a6274 });
    footprints(S, [[CX - 8, CZ + 8], [-510, 340], [-540, 400], [-556, 438]], { stride: 0.7, width: 0.3, size: [0.26, 0.12], color: 0x5a6274 });
    footprints(S, [[CX + 20, CZ + 10], [-430, 330], [-410, 380], [-420, 420]], { stride: 0.68, width: 0.3, size: [0.26, 0.12], color: 0x5a6274 });

    // a family of mammoths filing past the camp, hunters walking wide of them
    const passing = S.paths.addLane([[-518, 300], [-504, 289], [-491, 279], [-477, 268], [-462, 258]].map(([px, pz]) => [px, g.height(px, pz), pz]), 0);
    const escort = lane(S, [[-516, 281], [-500, 268], [-482, 255], [-468, 246]], 1.2);
    hunter.walk(escort, 6, { speed: 1.15, spread: 0.8 });
    const family = new Creature(S, 'mammothClose', quadruped(BEASTS.mammoth), quadWalk(3.7, 0.27), { lods: 'giant', scale: 1.6, belly: 1.7 });
    family.walk(passing, 1, { speed: 0.9, spread: 0, start: 0.6, scale: 1.08 });
    family.walk(passing, 1, { speed: 0.9, spread: 0, start: -7.4, scale: 0.55 });
    family.walk(passing, 1, { speed: 0.9, spread: 0, start: -15, scale: 0.95 });

    // a second party butchering a mammoth by the water
    butchered(S, -505, 128);
    for (const [dx, dz, c, h] of [[-3.2, 1.8, worker, 1.0], [1.4, 3.0, scraper, 1.35], [3.8, -0.8, worker, 1.0], [-1.0, -3.2, scraper, 1.35], [-5.4, -1.2, stander, 1.62], [6.0, 2.6, talker, 1.62]]) put(c, -505 + dx, 128 + dz, Math.atan2(dz, -dx), 1, h);
    fire(S, -497, 138, { size: 0.85, light: 6 });
    porter.walk(lane(S, [[-505, 132], [-492, 150], [-474, 155]], 0.6), 3, { speed: 0.9 });
    dryingRack(S, -496, 119, 0.5);
    g.markCircle(-505, 128, 11, OCC.BUILD);

    // ── dogs ─────────────────────────────────────────────────────────────
    const dogPal = { lods: 'small', scale: 0.25, pattern: 0x4a3a2a, belly: 0.35 };
    const dogRun = new Creature(S, 'dogWalk', quadruped(BEASTS.dog), quadWalk(0.95, 0.55), dogPal);
    dogRun.walk(loop(S, CX + 2, CZ - 1, 13, 10), 4, { speed: 2.4, spread: 0.8 });
    dogRun.walk(loop(S, -505, 128, 9, 8), 3, { speed: 1.2, spread: 0.5 });
    dogRun.walk(lane(S, [[CX + 6, CZ - 4], [-455, 247], [-420, 240]], 2.0), 2, { speed: 1.25 });
    const dogSit = new Creature(S, 'dogStand', quadruped(BEASTS.dog), quadStand(), dogPal);
    dogSit.place(CX + 2.8, CZ - 3.2, 2.2).place(-501, 124, 2.8).place(CX - 11, CZ + 14, -0.8);

    // ── the painted shelter ──────────────────────────────────────────────
    shelter(S);
    put(stander, -563.5, 447.5, -1.1);
    put(talker, -555, 449.5, -1.9);
    put(sitter, -556.8, 443.4, 2.0, 1, 1.15);
    put(sitter, -561.4, 443.0, 0.9, 1, 1.15);
    put(worker, -553.8, 451.7, -2.6, 1, 1.0);
    stander.place(-559.2, 452.7, Math.PI / 2, 1.0);

    // ── great beasts ─────────────────────────────────────────────────────
    const mamOpt = { lods: 'giant', scale: 1.6, belly: 1.7 };
    const mammothW = new Creature(S, 'mammothWalk', quadruped(BEASTS.mammoth), quadWalk(3.7, 0.27), mamOpt);
    const mammothG = new Creature(S, 'mammothGraze', quadruped(BEASTS.mammoth), quadGraze(-0.28, { 12: [0.35, 0.25, 0, 0, 0, 0, 0.3, 0.8], 13: [0.55, 0.45, 0.2, 0, 0, 0, 0.2, 1.4] }), mamOpt);
    const m1 = lane(S, bank(RIVER.nearest(-640, 215).s, RIVER.nearest(-400, 190).s, 24, -1), 9);
    mammothW.walk(m1, 4, { speed: 0.9, spread: 3, start: 10, gap: 11 });
    mammothW.walk(m1, 2, { speed: 0.9, spread: 2, start: 37, gap: 9, scale: 0.55 });
    mammothW.walk(loop(S, -60, 230, 80, 40), 7, { speed: 0.8, spread: 5, scaleVar: 0.15 });
    mammothW.walk(loop(S, -120, 430, 55, 40), 4, { speed: 0.75, spread: 4 });
    const grazers = [[-372, 306, -0.4, 1.0], [-352, 322, 2.8, 0.92], [-388, 330, 0.9, 0.55], [-205, 296, 1.9, 1.05], [-188, 322, -2.0, 0.85], [-612, 168, 0.3, 1.02], [-640, 150, 1.4, 0.7], [-262, 388, 2.4, 1.1], [120, 380, -0.6, 1.0], [96, 402, 2.0, 0.6]];
    for (const [x, z, yaw, sc] of grazers) {
      mammothG.place(x, z, yaw, sc);
      breathe(x + Math.cos(yaw) * 3.0 * sc, g.height(x, z) + 1.3 * sc, z - Math.sin(yaw) * 3.0 * sc, 3.2);
      g.markCircle(x, z, 4, OCC.BUILD);
    }
    footprints(S, bank(RIVER.nearest(-640, 215).s, RIVER.nearest(-400, 190).s, 24, -1), { stride: 1.8, width: 1.8, size: [0.62, 0.56], color: 0x4a4c58 });

    const rhinoOpt = { lods: 'beast', scale: 0.9, belly: 0.9 };
    const rhinoW = new Creature(S, 'rhinoWalk', quadruped(BEASTS.rhino), quadWalk(2.3, 0.3), rhinoOpt);
    const rhinoG = new Creature(S, 'rhinoGraze', quadruped(BEASTS.rhino), quadGraze(-0.55), rhinoOpt);
    rhinoW.walk(loop(S, -620, 120, 34, 24), 3, { speed: 0.8, spread: 2 });
    rhinoW.walk(loop(S, 230, 250, 48, 30), 3, { speed: 0.9, spread: 3 });
    for (const [x, z, yaw] of [[-575, 132, 0.7], [-585, 118, -0.5], [-330, 296, -2.6], [-90, 360, 1.2]]) {
      rhinoG.place(x, z, yaw);
      breathe(x + Math.cos(yaw) * 2.2, g.height(x, z) + 0.55, z - Math.sin(yaw) * 2.2, 2.2);
    }

    const deerOpt = { lods: 'beast', scale: 0.5, belly: 0.8 };
    const deerW = new Creature(S, 'reindeerWalk', quadruped(BEASTS.reindeer), quadWalk(1.7, 0.42), deerOpt);
    const herd = lane(S, [[330, 190], [210, 235], [90, 262], [-20, 290], [-100, 352], [-190, 405], [-300, 420]], 13);
    deerW.walk(herd, 130, { speed: 1.15, spread: 10, scaleVar: 0.18 });
    const herd2 = lane(S, bank(RIVER.nearest(-300, 245).s, RIVER.nearest(-60, 420).s, 20, -1), 6);
    deerW.walk(herd2, 40, { speed: 1.05, spread: 5, scaleVar: 0.2 });
    const deerG = new Creature(S, 'reindeerGraze', quadruped(BEASTS.reindeer), quadGraze(-1.25), deerOpt);
    for (let i = 0; i < 80; i++) {
      const x = (i < 50 ? 40 : -340) + r.range(-90, 90), z = (i < 50 ? 330 : 370) + r.range(-45, 45);
      if (riverDist(x, z).edge > 6 && g.free(x, z, OCC.BUILD | OCC.PLAZA)) deerG.place(x, z, r() * TAU, r.range(0.75, 1.1));
    }
    // wolves shadowing the herd
    const wolf = new Creature(S, 'wolf', quadruped({ ...BEASTS.dog, color: 0x77787e, len: 0.75, hip: 0.74, shoulder: 0.8, girth: 0.22, headLen: 0.32, headR: 0.12 }), quadWalk(1.4, 0.5), { lods: 'beast', scale: 0.3, belly: 0.5 });
    wolf.walk(loop(S, 190, 330, 60, 36), 5, { speed: 1.9, spread: 2 });

    // ── birds ────────────────────────────────────────────────────────────
    const raven = { span: 1.2, body: 0.48, color: 0x15141a, wing: 0x1e1c24, beak: 0x202024, tail: 0.28, scale: 0.2 };
    flock(S, 'raven', { model: raven, count: 12, at: [-505, 22, 128], rx: 22, rz: 18, speed: 8, rate: 2.6, amp: 0.55, gap: 7, spread: 6 });
    flock(S, 'raven', { model: raven, count: 8, at: [CX, 26, CZ], rx: 55, rz: 40, speed: 9, rate: 2.4, amp: 0.5, gap: 12, dir: -1 });
    const goose = { span: 1.6, body: 0.8, color: 0x8a7c6c, wing: 0x6a5e52, beak: 0xd08030, neck: 0.26, tail: 0.14, scale: 0.3 };
    flock(S, 'goose', { model: goose, count: 28, at: [-250, 75, 260], rx: 330, rz: 170, speed: 15, rate: 2.2, amp: 0.55, gap: 3.4, spread: 3 });
    flock(S, 'goose', { model: goose, count: 22, at: [150, 120, 100], rx: 420, rz: 300, speed: 16, rate: 2.1, amp: 0.55, gap: 3.6, spread: 3, dir: -1 });

    // ── weather ──────────────────────────────────────────────────────────
    for (let x = -840; x <= 420; x += 70)
      for (let z = -20; z <= 540; z += 70) {
        S.particles.emit({ pos: [x + r.range(-20, 20), 24, z + r.range(-20, 20)], vel: [0.9, -1.7, 0.4], count: 46, life: 13, size: [0.07, 0.08], type: P.SNOW, spread: 38, alpha: 0.85 });
      }
    // spindrift blowing off the ice
    for (let s = 40; s < ICE_L - 30; s += 38) {
      ICE_PATH.at(s, tmp);
      S.particles.emit({ pos: [tmp.x, g.height(tmp.x, tmp.z) + 22, tmp.z], vel: [7, 0.6, 3], count: 9, life: 7, size: [3, 13], type: P.MIST, spread: iceHalf(s) * 0.7, alpha: 0.12 });
    }

    groundCover(
      S,
      [
        { cell: LEAF.GRASS, width: 0.5, height: 0.34, color: 0xd0b46c, sway: 1.0 },
        { cell: LEAF.GRASS, width: 0.4, height: 0.22, color: 0xa89458, sway: 0.7 },
        { cell: LEAF.GRASS, width: 0.34, height: 0.2, color: 0x9a6638, sway: 0.5 },
        { cell: LEAF.REED, width: 0.22, height: 0.3, color: 0x8c8a54, sway: 0.8 },
      ],
      (x, z) => {
        if (!g.free(x, z, OCC.WATER | OCC.BUILD | OCC.PLAZA) || g.height(x, z) > 58 || g.slope(x, z) > 0.2) return null;
        const e = riverDist(x, z).edge;
        if (e < 1.5) return null;
        const n = fbm2(x / 19 + 4, z / 19, 3);
        const t = fbm2(x / 47, z / 47 + 3, 2);
        return [clamp(0.4 + n * 1.4, 0.02, 0.85), t > 0.14 ? 2 : t < -0.15 ? 3 : n > 0 ? 0 : 1, 0.45 + n, 0.5 + t];
      },
      { snow: 0.3 },
    );
  },
};

// ── the glacier ───────────────────────────────────────────────────────────
function glacier(S) {
  const g = S.ground;
  const mb = S.mb;
  const NS = Math.ceil(ICE_L / 1.4);
  const NU = 84;
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  // smoothed bed along the centre line, never rising downhill
  const prof = [];
  for (let i = 0; i <= NS; i++) {
    ICE_PATH.at(Math.min(ICE_L - 0.01, (i / NS) * ICE_L), p);
    prof.push(Math.max(g.height(p.x, p.z), 1.5));
  }
  for (let k = 0; k < 30; k++) for (let i = 1; i < NS; i++) prof[i] = (prof[i - 1] + prof[i] * 2 + prof[i + 1]) / 4;
  const pos = new Float32Array((NS + 1) * (NU + 1) * 3);
  const dep = new Float32Array((NS + 1) * (NU + 1));
  for (let i = 0; i <= NS; i++) {
    const s = Math.min(ICE_L - 0.01, (i / NS) * ICE_L);
    ICE_PATH.at(s, p);
    ICE_PATH.tangent(s, t);
    const w = iceHalf(s);
    const thick = lerp(9, 19, smoothstep(20, 190, s)) * smoothstep(0, 40, s);
    for (let j = 0; j <= NU; j++) {
      const u = (j / NU) * 2 - 1;
      // the margins break into seracs and bays instead of running straight
      const margin = smoothstep(0.52, 0.8, Math.abs(u));
      const bay = noise2(s / 29, Math.sign(u) * 7.3) * 9 + noise2(s / 11.3 + noise2(s / 17, 2.2) * 1.8, Math.sign(u) * 3.1) * 4.2 + noise2(s / 3.7, u * 5) * 1.1;
      const uw = u * w + Math.sign(u) * bay * margin;
      const x = p.x - t.z * uw, z = p.z + t.x * uw;
      const ground = g.height(x, z);
      const lobe = 1 - smoothstep(0.74 + noise2(s / 23, u * 2.1) * 0.14 + noise2(s / 6.5, u * 9) * 0.07, 0.99, Math.abs(u));
      const serac = margin * (Math.round(noise2(x / 13, z / 13) * 2.4 + noise2(x / 6, z / 6) * 0.9) * 1.8 + noise2(x / 3.1, z / 3.1) * 0.9) * (0.35 + 0.65 * smoothstep(-0.3, 0.3, noise2(x / 41, z / 41)));
      const top = Math.max(ground, prof[i]) + thick * (1 - 0.42 * u * u) + fbm2(x / 29, z / 29, 3) * 3.4 + fbm2(x / 6.5, z / 6.5, 2) * 0.5 + serac;
      // transverse crevasses, thickest where the ice steepens and near the snout
      const slope = (prof[Math.max(0, i - 8)] - prof[Math.min(NS, i + 8)]) / 22;
      const phase = s / 17 + fbm2(u * 2.3 + 5, s / 55, 3) * 2.2 + u * u * 0.9;
      const slot = Math.max(0, 1 - Math.abs((phase - Math.floor(phase)) - 0.5) / 0.14);
      const where = smoothstep(-0.12, 0.2, fbm2(x / 47, z / 47, 3) + slope * 0.7 - 0.12 + smoothstep(ICE_L - 130, ICE_L, s) * 0.3);
      const crev = Math.pow(slot, 0.7) * where * 8.5 * (1 - smoothstep(0.62, 0.86, Math.abs(u)));
      const y = lerp(ground - 2.2, top - crev, lobe);
      const k = i * (NU + 1) + j;
      pos[k * 3] = x;
      pos[k * 3 + 1] = y;
      pos[k * 3 + 2] = z;
      dep[k] = crev / 8.5;
    }
  }
  const ids = new Int32Array((NS + 1) * (NU + 1));
  const white = new THREE.Color(0xc8dce8), slotC = new THREE.Color(0x2c7aa8), grit = new THREE.Color(0x4c4a48), col = new THREE.Color();
  const at = (i, j) => (clamp(i, 0, NS) * (NU + 1) + clamp(j, 0, NU)) * 3;
  mb.set(M.ICE, 0xbfd8e8);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= NS; i++)
    for (let j = 0; j <= NU; j++) {
      const k = at(i, j);
      const u0 = at(i - 1, j), u1 = at(i + 1, j), v0 = at(i, j - 1), v1 = at(i, j + 1);
      a.set(pos[u1] - pos[u0], pos[u1 + 1] - pos[u0 + 1], pos[u1 + 2] - pos[u0 + 2]);
      b.set(pos[v1] - pos[v0], pos[v1 + 1] - pos[v0 + 1], pos[v1 + 2] - pos[v0 + 2]);
      n.crossVectors(b, a).normalize();
      if (n.y < 0) n.negate();
      const u = (j / NU) * 2 - 1;
      const wob = fbm2(i / 37, u * 3, 3) * 0.08;
      const stripe = Math.max(0, 1 - Math.abs(Math.abs(u + wob) - 0.3) / 0.035) + Math.max(0, 1 - Math.abs(u + wob * 1.6 - 0.04) / 0.022);
      const edge = smoothstep(0.6, 0.92, Math.abs(u));
      const dirt = clamp(stripe * (0.75 + noise2(i * 0.35, j * 0.35) * 0.6) + edge * (0.45 + fbm2(i / 9, j / 9, 3)), 0, 1);
      col.copy(white).lerp(slotC, clamp(dep[i * (NU + 1) + j] * 1.25, 0, 1)).lerp(grit, dirt * smoothstep(20, 80, i * 1.4));
      mb.set(M.ICE, col);
      ids[i * (NU + 1) + j] = mb.vert(pos[k], pos[k + 1], pos[k + 2], n.x, n.y, n.z, j * 2.5, i * 1.4);
    }
  for (let i = 0; i < NS; i++)
    for (let j = 0; j < NU; j++) {
      const A = ids[i * (NU + 1) + j], B = ids[i * (NU + 1) + j + 1], C = ids[(i + 1) * (NU + 1) + j + 1], D = ids[(i + 1) * (NU + 1) + j];
      mb.face(A, B, C);
      mb.face(A, C, D);
    }
  // ── the calving front: a broken blue cliff standing in the river ────────
  const rows = 14;
  const front = [];
  ICE_PATH.tangent(ICE_L - 0.5, t);
  for (let v = 0; v <= rows; v++) {
    const row = [];
    for (let j = 0; j <= NU; j++) {
      const k = at(NS, j);
      const f = v / rows;
      const y = lerp(pos[k + 1], -3.5, f);
      const jag = (noise2(j * 0.42, v * 0.23) * 4.2 + noise2(j * 1.3, v * 0.9) * 1.4 + (j % 7 === 3 ? -2.6 : 0)) * smoothstep(0, 0.12, f) + Math.sin(f * Math.PI) * 1.4 - (f > 0.86 ? (f - 0.86) * 20 : 0);
      row.push([pos[k] + t.x * jag, y, pos[k + 2] + t.z * jag]);
    }
    front.push(row);
  }
  mb.set(M.ICE, 0xa9cfe6);
  for (let v = 0; v < rows; v++)
    for (let j = 0; j < NU; j++) mb.quad(front[v][j], front[v + 1][j], front[v + 1][j + 1], front[v][j + 1]);

  // spray where blocks hit the water
  ICE_PATH.at(ICE_L - 0.5, p);
  for (let i = -3; i <= 3; i++) {
    const x = p.x - t.z * i * 12, z = p.z + t.x * i * 12;
    S.particles.emit({ pos: [x + t.x * 4, 0.2, z + t.z * 4], vel: [t.x * 2, 5, t.z * 2], count: 34, life: 1.9, size: [0.22, 0.4], type: P.SPRAY, spread: 3.5, gravity: 7, alpha: 0.8 });
    S.particles.emit({ pos: [x + t.x * 5, 1, z + t.z * 5], vel: [t.x * 1.2, 1.4, t.z * 1.2], count: 5, life: 6, size: [3, 11], type: P.MIST, spread: 4, alpha: 0.18 });
    S.water.rock(x + t.x * 3, z + t.z * 3, 4.5, 0.9);
  }

  // ── calving blocks and drifting bergs (moved on the CPU, a pure function of time) ──
  const iceBlock = (size, seed) => {
    const geo = new THREE.IcosahedronGeometry(size, 2);
    const q = geo.getAttribute('position');
    const v = new THREE.Vector3();
    const rr = rng(500 + seed);
    const sy = rr.range(0.5, 1.1), sx = rr.range(0.8, 1.4);
    for (let i = 0; i < q.count; i++) {
      v.fromBufferAttribute(q, i);
      v.multiplyScalar(1 + noise2(v.x * 1.1 / size * 2 + seed, (v.y + v.z) * 1.7 / size) * 0.55);
      v.x *= sx;
      v.y *= sy;
      q.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    const group = new THREE.Group();
    S.group.add(group);
    const m = new (mb.constructor)(4096);
    m.set(M.ICE, 0xcfe4f0);
    m.geo(geo);
    for (const mesh of m.build(S.mats, group)) S.add(mesh, { box: S.box, cast: true, refl: true, bake: false });
    return group;
  };
  const bergs = [];
  const sA = RIVER.nearest(-318, 238).s;
  const sB = RIVER.nearest(-905, 250).s;
  const r = rng(42);
  for (let i = 0; i < 22; i++) {
    const size = i % 5 === 0 ? r.range(4, 6.5) : r.range(0.9, 3.2);
    bergs.push({ g: iceBlock(size, i), size, s0: r() * (sB - sA), off: r.range(-22, 22), sp: r.range(0.7, 1.15), yaw: r() * TAU, w: r.range(-0.05, 0.05) });
  }
  const calves = [0, 1, 2].map((i) => ({ g: iceBlock(3.2 + i, 40 + i), phase: i / 3, off: -18 + i * 17 }));
  const front0 = ICE_PATH.at(ICE_L - 0.5, new THREE.Vector3()).clone();
  const ft = t.clone();
  const tmp = new THREE.Vector3(), tan = new THREE.Vector3();
  S.animate((time) => {
    for (const b of bergs) {
      const span = sB - sA;
      const s = sA + ((b.s0 + time * b.sp) % span);
      RIVER.at(s, tmp);
      RIVER.tangent(s, tan);
      const edge = smoothstep(0, 18, s - sA) * smoothstep(0, 30, sB - s);
      b.g.position.set(tmp.x - tan.z * b.off, -b.size * 0.22 + Math.sin(time * 0.9 + b.s0) * 0.12 - (1 - edge) * b.size * 1.5, tmp.z + tan.x * b.off);
      b.g.rotation.set(Math.sin(time * 0.5 + b.s0) * 0.04, b.yaw + time * b.w, Math.sin(time * 0.61 + b.s0 * 2) * 0.04);
    }
    for (const c of calves) {
      const u = (time / 12 + c.phase) % 1;
      const fall = Math.min(1, Math.max(0, (u - 0.1) / 0.17));
      const sink = smoothstep(0.27, 0.62, u);
      const x = front0.x - ft.z * c.off + ft.x * (1.5 + fall * 6 + sink * 8);
      const z = front0.z + ft.x * c.off + ft.z * (1.5 + fall * 6 + sink * 8);
      c.g.position.set(x, lerp(15, 0, fall * fall) - sink * 9, z);
      c.g.rotation.set(fall * 1.6, 0.4 * c.off, fall * 0.9);
      c.g.visible = u > 0.02 && u < 0.62;
    }
  });
}

// ── a hut framed with mammoth tusks and roofed with hides ─────────────────
function boneHut(S, x, z, s, yaw) {
  const g = S.ground;
  const mb = S.mb;
  const r = S.rand;
  const y = g.height(x, z);
  mb.push(x, y, z, yaw, 0, 0, s);
  const R = 3.1, H = 2.7;
  // hides
  const seg = 18, rows = 6;
  const hump = (i, j) => 1 + noise2(((i % seg) + seg) % seg * 0.9 + x, j * 1.7 + z) * 0.2;
  const P_ = (i, j, out = 0) => {
    const a = (i / seg) * TAU;
    const v = j / rows;
    const rr = R * Math.cos(v * 1.35) * hump(i, j) + out;
    // the hides sag between the poles
    const sag = i % 3 === 0 ? 0 : -0.1 * Math.sin(v * 3.1);
    return [Math.cos(a) * (rr + sag), Math.sin(v * 1.35) * H * (0.96 + 0.1 * noise2(i * 0.7, j + x)) - 0.05 + out * 0.3, Math.sin(a) * (rr + sag)];
  };
  const hides = [0x5a3f2a, 0x4c3626, 0x6e5238, 0x3e2e22, 0x7a6248, 0x8a7458];
  mb.detail(0);
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < rows; j++) {
      // the doorway faces +x
      if ((i === 0 || i === seg - 1) && j < 3) continue;
      mb.set(M.HIDE, hides[Math.floor(Math.abs(noise2(Math.floor((i + j * 2) / 4) * 3.1, Math.floor(j / 2) * 5.3 + z)) * 17) % 4], 0);
      mb.quad(P_(i + 1, j), P_(i, j), P_(i, j + 1), P_(i + 1, j + 1));
      mb.quad(P_(i, j), P_(i + 1, j), P_(i + 1, j + 1), P_(i, j + 1));
    }
  }
  // overlapping skins thrown over the frame, ragged at the lower edge
  mb.detail(1);
  for (let k = 0; k < 11; k++) {
    const i0 = r.int(1, seg - 5), j0 = r.int(1, rows - 3);
    const wide = r.int(2, 4);
    mb.set(M.HIDE, r.pick(hides), 0);
    for (let i = i0; i < i0 + wide; i++) {
      const d0 = r.range(-0.35, 0.15), d1 = r.range(-0.35, 0.15);
      const lowA = P_(i, j0, 0.09), lowB = P_(i + 1, j0, 0.09);
      lowA[1] += d0;
      lowB[1] += d1;
      for (const [q0, q1, q2, q3] of [[lowA, lowB, P_(i + 1, j0 + 1, 0.1), P_(i, j0 + 1, 0.1)], [P_(i, j0 + 1, 0.1), P_(i + 1, j0 + 1, 0.1), P_(i + 1, j0 + 2, 0.06), P_(i, j0 + 2, 0.06)]]) {
        mb.quad(q1, q0, q3, q2);
        mb.quad(q0, q1, q2, q3);
      }
    }
  }
  // lashings of sinew round the dome
  mb.set(M.HIDE, 0x2a1c12, 0);
  for (const j of [1.4, 3.3]) {
    const ring = [];
    for (let i = 1; i <= seg - 1; i++) ring.push(P_(i, j, 0.13));
    mb.tube(ring, 0.035, 5, false);
  }
  mb.set(M.BONE, 0xb7a784);
  // a few uneven bone poles and tusks pinning the skins down
  for (const [a0, top, thick] of [[0.55, 0.92, 0.15], [1.45, 0.7, 0.11], [2.2, 0.98, 0.17], [3.45, 0.75, 0.12], [4.3, 0.96, 0.16], [5.4, 0.6, 0.1]]) {
    const i = (a0 / TAU) * seg;
    const pts = [];
    for (let k = 0; k <= 5; k++) {
      const v = (k / 5) * top * rows;
      const q = P_(i + Math.sin(k * 1.7 + a0 * 3) * 0.28, v, 0.16 + (k === 0 ? 0.18 : 0));
      pts.push(q);
    }
    mb.tube(pts, (t) => thick * (1 - t * 0.72), 7, true);
  }
  // antlers and poles sticking out of the smoke hole
  mb.set(M.TIMBER, 0x4a3422);
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3 + 0.4;
    mb.beam([Math.cos(a) * 0.5, H * 0.9, Math.sin(a) * 0.5], [-Math.cos(a) * 0.55, H + 0.75 + (k % 2) * 0.25, -Math.sin(a) * 0.55], 0.09, 0.04);
  }
  mb.set(M.BONE, 0xd8c8a0);
  for (const side of [-1, 1]) {
    mb.tube([[R * 0.55, H * 0.8, side * 0.25], [R * 0.62, H * 1.02, side * 0.6], [R * 0.45, H * 1.2, side * 0.9]], (t) => 0.07 - t * 0.04, 6, true);
    mb.tube([[R * 0.6, H * 0.96, side * 0.52], [R * 0.78, H * 1.1, side * 0.55]], (t) => 0.04 - t * 0.02, 5, true);
  }
  // stones holding the hem, and drifted snow against the weather side
  mb.set(M.ROCK, 0x5c5a58);
  for (let k = 0; k < 26; k++) {
    const a = r.range(0.4, TAU - 0.4);
    const rr = R * hump((a / TAU) * seg, 0) + r.range(0.02, 0.3);
    mb.ellipsoid(Math.cos(a) * rr, 0.08, Math.sin(a) * rr, r.range(0.12, 0.3), r.range(0.1, 0.2), r.range(0.12, 0.3), 7, 4);
  }
  mb.set(M.SNOW, 0xdfe6f2);
  for (let k = 0; k < 9; k++) {
    const a = 2.6 + k * 0.17 + r.range(-0.1, 0.1);
    mb.dome(Math.cos(a) * (R + 0.15), -0.1, Math.sin(a) * (R + 0.15), r.range(0.5, 0.95), r.range(0.3, 0.75), 10, 4);
  }
  // the door: two great tusks bowed together
  for (const side of [-1, 1]) mb.tube([[R + 0.25, 0, side * 1.0], [R + 0.55, 0.9, side * 1.05], [R + 0.45, 1.75, side * 0.65], [R + 0.18, 2.05, side * 0.06]], (t) => 0.16 - t * 0.09, 8, true);
  // jaws, skulls and long bones weighting the base
  mb.detail(2);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.42) continue;
    const c = Math.cos(a) * (R + 0.36), sn = Math.sin(a) * (R + 0.36);
    if (k % 6 === 3) {
      // a mammoth skull set on its chin, tusk sockets outward
      mb.push(c, 0, sn, -a);
      mb.set(M.BONE, 0xa8956c);
      mb.ellipsoid(0, 0.42, 0, 0.24, 0.36, 0.34, 10, 7);
      mb.ellipsoid(0.12, 0.17, 0, 0.17, 0.2, 0.2, 8, 5);
      mb.set(M.PLAIN, 0x241a12);
      mb.ellipsoid(0.21, 0.46, 0.15, 0.06, 0.08, 0.07, 7, 4);
      mb.ellipsoid(0.21, 0.46, -0.15, 0.06, 0.08, 0.07, 7, 4);
      mb.ellipsoid(0.23, 0.63, 0, 0.04, 0.09, 0.06, 7, 4);
      mb.set(M.BONE, 0xc8b690);
      for (const t of [-0.14, 0.14]) mb.tube([[0.18, 0.16, t], [0.42, 0.04, t * 1.6], [0.62, 0.14, t * 2.2], [0.66, 0.36, t * 1.8]], (u) => 0.055 - u * 0.045, 7, true);
      mb.pop();
    } else {
      mb.set(M.BONE, k % 2 ? 0xb8a47c : 0xd0bf98);
      const t1 = [c - Math.sin(a) * 0.4, 0.12 + (k % 3) * 0.16, sn + Math.cos(a) * 0.4];
      const t2 = [c + Math.sin(a) * 0.4, 0.18 + ((k + 1) % 3) * 0.14, sn - Math.cos(a) * 0.4];
      mb.beam(t1, t2, 0.11);
      mb.ellipsoid(t1[0], t1[1], t1[2], 0.11, 0.1, 0.11, 6, 4);
      mb.ellipsoid(t2[0], t2[1], t2[2], 0.11, 0.1, 0.11, 6, 4);
    }
  }
  // snow caught on the roof
  mb.set(M.SNOW, 0xdfe6f2);
  mb.dome(0, H * 0.86, 0, R * 0.34, 0.34, 14, 4);
  mb.set(M.EMIT, 0xff8a30, 1, 0, 0.16);
  mb.quad([R * 0.82, 0.02, 0.5], [R * 0.82, 0.02, -0.5], [R * 0.72, 1.15, -0.4], [R * 0.72, 1.15, 0.4]);
  mb.detail(0);
  mb.pop();
  S.light(x + Math.cos(yaw) * 4 * s, z - Math.sin(yaw) * 4 * s, 3.5, 0xff8a30, 0.35, 0.4);
  // smoke from the roof hole
  S.particles.emit({ pos: [x, y + H * s + 0.3, z], vel: [0, 1.3, 0], count: 14, life: 9, size: [0.4, 2.8], type: P.SMOKE, spread: 0.25, alpha: 0.22 });
  g.markCircle(x, z, R * s + 0.6, OCC.BUILD);
}

function dryingRack(S, x, z, yaw) {
  const mb = S.mb;
  const y = S.ground.height(x, z);
  mb.push(x, y, z, yaw);
  mb.detail(2);
  mb.set(M.BARK, 0x5a4430, 0);
  for (const sx of [-1.5, 1.5]) mb.tube([[sx, -0.1, 0.05], [sx * 0.97, 2.05, 0]], 0.065, 7, true);
  mb.tube([[-1.7, 1.95, 0], [1.7, 1.98, 0]], 0.045, 6, true);
  mb.tube([[-1.65, 0.55, 0], [1.65, 0.52, 0]], 0.04, 6, true);
  // the stretched skin, pegged out with thongs
  const outline = [[-1.15, 1.75], [-0.6, 1.82], [0, 1.72], [0.65, 1.84], [1.2, 1.7], [1.0, 1.3], [1.22, 0.78], [0.55, 0.86], [0.05, 0.68], [-0.5, 0.88], [-1.18, 0.74], [-0.95, 1.28]];
  mb.set(M.HIDE, 0x9a7448, 1);
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    mb.tri([0, 1.27, 0.0], [a[0], a[1], 0.0], [b[0], b[1], 0.0]);
    mb.tri([0, 1.27, -0.012], [b[0], b[1], -0.012], [a[0], a[1], -0.012]);
  }
  mb.detail(3);
  mb.set(M.HIDE, 0x3a2a18);
  for (const p of outline) mb.beam([p[0], p[1], 0], [p[0] * 1.2, p[1] > 1.27 ? 1.96 : 0.53, 0], 0.012);
  // strips of meat
  mb.set(M.HIDE, 0x6e1c14);
  for (let i = 0; i < 9; i++) mb.box(-1.3 + i * 0.32, 1.97 - 0.42, 0.07, 0.09, 0.42, 0.025);
  mb.detail(0);
  mb.pop();
}

function spearStack(S, x, z) {
  const mb = S.mb;
  const y = S.ground.height(x, z);
  mb.detail(2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const bx = x + Math.cos(a) * 0.6, bz = z + Math.sin(a) * 0.6;
    const tx = x - Math.cos(a) * 0.16, tz = z - Math.sin(a) * 0.16;
    mb.set(M.BARK, 0x6a5236, 0);
    mb.tube([[bx, y, bz], [tx, y + 2.1, tz]], 0.022, 5, true);
    mb.set(M.ROCK, 0x2a2a32);
    mb.tube([[tx, y + 2.08, tz], [tx - Math.cos(a) * 0.04, y + 2.34, tz - Math.sin(a) * 0.04]], (t) => 0.05 * (1 - t) + 0.003, 5, false);
  }
  mb.detail(0);
}

function butchered(S, x, z) {
  const mb = S.mb;
  const y = S.ground.height(x, z);
  const r = S.rand;
  const fur = 0x4a2c18, meat = 0x6a1a10, ivory = 0xd8c8a0, boneC = 0xc4ae82;
  mb.push(x, y, z, 0.35);
  mb.detail(1);
  // lower flank still furred and resting on the ground, opened above
  mb.set(M.HIDE, fur);
  mb.ellipsoid(-0.3, 0.42, -0.2, 2.2, 0.55, 1.15, 22, 11);
  mb.ellipsoid(-2.45, 0.7, -0.1, 0.85, 0.8, 0.85, 16, 10);
  mb.ellipsoid(1.55, 0.78, -0.2, 0.95, 0.85, 0.85, 16, 10);
  mb.set(M.HIDE, meat);
  mb.ellipsoid(-0.35, 0.82, -0.15, 1.75, 0.28, 0.86, 18, 8);
  mb.detail(2);
  for (let i = 0; i < 26; i++) mb.ellipsoid(r.range(-1.9, 1.1), r.range(0.85, 1.02), r.range(-0.75, 0.55), r.range(0.12, 0.34), r.range(0.07, 0.16), r.range(0.1, 0.28), 8, 5);
  mb.detail(1);
  // spine and the open cage of ribs
  mb.set(M.BONE, boneC);
  mb.tube([[1.5, 1.55, -0.62], [0.4, 1.95, -0.75], [-0.9, 1.8, -0.72], [-2.2, 1.35, -0.55]], 0.12, 8, true);
  for (let i = 0; i < 17; i++) {
    const u = i / 16;
    const px = 1.25 - u * 3.0;
    const top = 1.66 + Math.sin(u * 3.14) * 0.3;
    mb.ellipsoid(px, top + 0.08, -0.7, 0.07, 0.17, 0.07, 6, 5);
    if (i % 2) continue;
    const h = 0.55 + Math.sin(u * 3.0 + 0.1) * 0.45;
    mb.tube([[px, top, -0.68], [px - 0.03, top + h * 0.32, -0.18], [px - 0.08, top + h * 0.12, 0.42], [px - 0.14, 1.0, 0.86], [px - 0.16, 0.62, 0.9]], (t) => 0.062 - t * 0.032, 7, true);
    mb.tube([[px, top, -0.74], [px - 0.03, top - 0.22, -1.2], [px - 0.08, 0.72, -1.34]], (t) => 0.06 - t * 0.026, 6, true);
  }
  // four legs lying out, thick and shaggy, with broad round feet
  mb.set(M.HIDE, fur);
  for (const [lx, lz, ex, ez] of [[1.5, 0.4, 2.1, 2.4], [0.9, 0.5, 0.9, 2.5], [-1.9, 0.5, -1.5, 2.3], [-2.5, 0.2, -3.0, 2.0]]) {
    mb.tube([[lx, 0.72, lz - 0.2], [(lx + ex) / 2, 0.46, (lz + ez) / 2], [ex, 0.3, ez]], (t) => 0.4 - t * 0.14, 11, true);
    mb.set(M.HIDE, 0x2c2016);
    mb.ellipsoid(ex + (ex - lx) * 0.07, 0.3, ez + 0.16, 0.3, 0.3, 0.2, 12, 8);
    mb.set(M.HIDE, fur);
  }
  mb.tube([[-3.1, 0.8, -0.2], [-3.55, 0.4, -0.1], [-3.8, 0.1, 0.25]], (t) => 0.13 - t * 0.08, 7, true);
  // head: domed skull, hanging ears, trunk curled on the ground
  mb.ellipsoid(2.75, 0.95, -0.25, 0.78, 0.92, 0.72, 18, 12);
  mb.ellipsoid(2.6, 1.55, -0.25, 0.5, 0.42, 0.5, 12, 8);
  mb.ellipsoid(2.55, 1.0, 0.46, 0.34, 0.45, 0.06, 10, 8);
  mb.tube([[3.2, 0.85, -0.2], [3.85, 0.42, 0.1], [4.3, 0.2, 0.8], [4.2, 0.15, 1.65], [3.7, 0.14, 2.0], [3.4, 0.14, 1.7]], (t) => 0.34 - t * 0.25, 12, true);
  mb.set(M.PLAIN, 0x140c08);
  mb.ellipsoid(3.2, 1.3, 0.34, 0.07, 0.05, 0.05, 8, 5);
  // the great spiralling tusks
  mb.set(M.BONE, ivory);
  mb.tube([[3.15, 0.62, 0.12], [3.85, 0.2, 0.55], [4.75, 0.24, 0.62], [5.35, 0.75, 0.15], [5.25, 1.5, -0.3], [4.7, 1.75, -0.35]], (t) => 0.17 - t * 0.155, 11, true);
  mb.tube([[3.1, 0.66, -0.62], [3.8, 0.3, -1.1], [4.7, 0.42, -1.3], [5.25, 1.05, -0.95], [5.05, 1.75, -0.45], [4.5, 1.95, -0.2]], (t) => 0.17 - t * 0.155, 11, true);
  // the hide peeled back and pinned out, joints of meat laid on it
  mb.set(M.HIDE, 0x8a6240);
  mb.ellipsoid(-0.4, 0.03, 3.9, 1.8, 0.035, 1.05, 18, 3);
  mb.set(M.HIDE, meat);
  mb.detail(2);
  for (let i = 0; i < 11; i++) mb.ellipsoid(-1.7 + (i % 6) * 0.48, 0.15, 3.5 + Math.floor(i / 6) * 0.65, 0.2, 0.13, 0.28, 9, 6);
  mb.set(M.BONE, boneC);
  for (let i = 0; i < 8; i++) {
    const bx = r.range(-3.6, 3.6), bz = r.range(2.9, 5.0), a = r() * TAU;
    mb.beam([bx, 0.09, bz], [bx + Math.cos(a) * 0.7, 0.09, bz + Math.sin(a) * 0.7], 0.09);
    mb.ellipsoid(bx, 0.09, bz, 0.09, 0.08, 0.09, 6, 4);
    mb.ellipsoid(bx + Math.cos(a) * 0.7, 0.09, bz + Math.sin(a) * 0.7, 0.09, 0.08, 0.09, 6, 4);
  }
  // flint knives
  mb.set(M.ROCK, 0x24262e);
  mb.detail(3);
  for (let i = 0; i < 14; i++) {
    const bx = r.range(-2.6, 2.4), bz = r.range(2.4, 4.8), a = r() * TAU;
    mb.tri([bx + Math.cos(a) * 0.14, 0.07, bz + Math.sin(a) * 0.14], [bx - Math.sin(a) * 0.035, 0.1, bz + Math.cos(a) * 0.035], [bx + Math.sin(a) * 0.035, 0.07, bz - Math.cos(a) * 0.035]);
  }
  mb.detail(0);
  mb.pop();
  // blood on the snow and mud
  ribbon(S, [[x - 2.8, z + 0.6], [x - 0.2, z + 1.4], [x + 2.2, z + 0.4]], (s) => 1.4 + Math.sin(s * 1.7) * 0.7, M.SOIL, 0x4a1410, { lift: 0.02, detail: 2 });
}

// ── the painted rock shelter ──────────────────────────────────────────────
function shelter(S) {
  const g = S.ground;
  const mb = S.mb;
  const x = -559, z = 456.6;
  const y = 3.5;
  mb.detail(0);
  // back wall: a bowed, uneven face of bare rock with the paintings on it
  const W = 15, H = 7.4, NX = 30, NY = 12;
  const uv = AT.cave;
  const wz = (a, t) => 454.2 - Math.pow(a * 2 - 1, 2) * 2.4 + t * 0.45 + noise3(a * 9.0, t * 4.0, 3.1) * 0.34 + noise3(a * 27.0, t * 12.0, 7.7) * 0.09;
  const at = (a, t, out) => [x - W / 2 + a * W, y + t * H, wz(a, t) - out];
  mb.set(M.ROCK, 0x8f7c64);
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NY; j++) {
      const a = i / NX, b = (i + 1) / NX, c = j / NY, d = (j + 1) / NY;
      mb.quad(at(b, c, 0), at(a, c, 0), at(a, d, 0), at(b, d, 0));
    }
  // pigment lies on the stone itself, so it follows every bump of it
  mb.set(M.ATLAS, 0x8f7c64, 5, 90);
  const U = (t) => lerp(uv[0], uv[2], t);
  const V = (t) => lerp(uv[1], uv[3], t);
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NY - 2; j++) {
      const a = i / NX, b = (i + 1) / NX, c = j / NY, d = (j + 1) / NY;
      const u = (k) => clamp((k - 0.04) / 0.92, 0, 1), v = (k) => k / ((NY - 2) / NY);
      mb.quad(at(b, c, 0.025), at(a, c, 0.025), at(a, d, 0.025), at(b, d, 0.025), [[U(1 - u(b)), V(v(c))], [U(1 - u(a)), V(v(c))], [U(1 - u(a)), V(v(d))], [U(1 - u(b)), V(v(d))]]);
    }
  // rock framing it: jambs and a deep overhanging lintel
  const rr = rng(808);
  const boulder = (bx, by, bz, sx, sy, sz, col = 0x76685a) => crag(mb, bx, by, bz, sx * 0.62, sy * 0.58, sz * 0.62, rr.int(0, 999), col, rr() * TAU);
  for (const side of [-1, 1]) for (let k = 0; k < 4; k++) boulder(x + side * (8.4 + k * 0.5), y + k * 1.9 - 0.4, 453.5 - k * 0.2, 3.4, 2.9, 3.6, k % 2 ? 0x6a5c50 : 0x7c6e5e);
  for (let i = 0; i < 9; i++) boulder(x - 9 + i * 2.25, y + 8.2 + rr.range(-0.3, 0.4), 454.9 + rr.range(-0.5, 0.6), 3.6, 2.2, 5.2, i % 2 ? 0x726456 : 0x84766a);
  for (let i = 0; i < 6; i++) boulder(x - 8 + i * 3.2, y + 10.0, 457 + rr.range(-0.5, 0.5), 4.2, 2.8, 4.4);
  for (let i = 0; i < 16; i++) {
    const bx = x + rr.sign() * rr.range(7.5, 15), bz = 439 + rr.range(-6, 2);
    boulder(bx, S.ground.height(bx, bz) - 0.2, bz, rr.range(0.9, 2.2), rr.range(0.8, 1.5), rr.range(0.9, 2.0));
  }
  for (const side of [-1, 1])
    for (let k = 0; k < 22; k++) {
      const bz = 437 + k * 1.05, bx = x + side * (10.2 + rr.range(-0.9, 1.4));
      boulder(bx, S.ground.height(bx, bz) * rr.range(0.35, 0.95), bz, rr.range(2, 4.4), rr.range(1.6, 3.4), rr.range(1.8, 3.6), k % 2 ? 0x75675a : 0x66594c);
    }
  // icicles
  mb.set(M.ICE, 0xe4f2fa);
  mb.detail(2);
  for (let i = 0; i < 38; i++) {
    const ix = x + rr.range(-7.5, 7.5), iz = 453.6 + rr.range(-0.6, 0.9);
    const top = y + 7.6 + rr.range(-0.15, 0.2);
    const len = rr.range(0.2, 0.8);
    mb.tube([[ix, top, iz], [ix, top - len * 0.55, iz], [ix, top - len, iz]], (t) => 0.07 * (1 - t) + 0.004, 5, false);
  }
  mb.detail(0);
  fire(S, x + 0.4, 445.5, { size: 1.0, light: 6 });
  S.point(x, y + 2.4, 452, 10, 0xff8a38, 0.9, 1);
  S.light(x, 453, 7, 0xff7a28, 0.45, 0.5);
  g.markRect(x, 449, 20, 14, 0, OCC.BUILD);
}

// a rounded, bedded block of rock with smooth shading
function crag(mb, x, y, z, rx, ry, rz, seed, color, yaw) {
  const g = new THREE.SphereGeometry(1, 30, 20);
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const big = noise3(v.x * 1.4 + seed, v.y * 1.4, v.z * 1.4);
    const mid = noise3(v.x * 3.4, v.y * 3.4 + seed, v.z * 3.4);
    const fine = noise3(v.x * 8.5, v.y * 8.5, v.z * 8.5 + seed);
    // squarish blocks cut by shallow bedding grooves
    const box = 1 / Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
    const k = lerp(1, box, 0.38) * (1 + big * 0.3 + mid * 0.14 + fine * 0.05) - Math.max(0, 0.06 - Math.abs(fract(v.y * 2.3 + seed * 0.13) - 0.5)) * 1.1;
    v.multiplyScalar(k);
    p.setXYZ(i, v.x * rx, v.y * ry, v.z * rz);
  }
  g.computeVertexNormals();
  mb.push(x, y, z, yaw);
  mb.set(M.ROCK, color);
  mb.geo(g);
  mb.pop();
}

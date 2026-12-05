// ───────────────────────────────────────────────────────────────────────────
// 66,000,000 BC. A smoking volcano on the hill with a lava runnel, steaming
// oxbow swamps among conifers and tree ferns, titanosaurs wading, a horned
// herd, a tyrannosaur on the bluff, pterosaurs, and the asteroid overhead.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GM, OCC } from '../ground.js';
import { MB, M } from '../mesh.js';
import { LEAF } from '../textures.js';
import { P, Particles } from '../particles.js';
import { groundCover } from '../flora.js';
import { Creature, SCALE, MEMBRANE, FEATHER, HIDE } from '../rigs.js';
import { quadruped, quadWalk, quadGraze, quadStand, BEASTS, theropod, THERO_ANIM, sauropod, SAURO_ANIM } from '../models.js';
import { RIVER, riverDist, riverHalfWidth, HILL, BLUFF_LINE, bluffInfo } from '../landform.js';
import { Polyline, PolyField, TAU, clamp, lerp, smoothstep, fbm2, rng, distSeg } from '../util.js';
import { propSet, rockGeo, rocks, pebbles, logs, route, lane, loop, flock, dragonflies, footprints, ribbon, bank } from './common.js';

const VX = 0, VZ = HILL.z;
const LAVA_PATH = [[8, -386], [24, -334], [50, -292], [68, -232], [96, -172], [118, -112], [142, -62], [150, -8], [158, 28]];
const SWAMPS = [
  { c: [-232, 452], R: 62, a0: 0.5, a1: 4.3, w: 11 },
  { c: [452, 318], R: 55, a0: -2.6, a1: 1.1, w: 9 },
  { c: [-430, 40], R: 46, a0: 1.6, a1: 5.0, w: 8 },
];
const swampPts = (s) => {
  const out = [];
  for (let i = 0; i <= 24; i++) {
    const a = lerp(s.a0, s.a1, i / 24);
    out.push([s.c[0] + Math.cos(a) * s.R, s.c[1] + Math.sin(a) * s.R * 0.75]);
  }
  return out;
};
const volcD = (x, z) => Math.hypot(x - VX, z - VZ);

export default {
  label: '66,000,000 BC',
  baseMat: GM.FOREST,
  water: 'jungle',
  haze: [0.60, 0.63, 0.52, 0.00026],
  terrain: { rockTint: [0.72, 0.64, 0.6] },

  shape(S) {
    const g = S.ground;
    // the cone on the hill
    g.edit(VX - 232, VZ - 232, VX + 232, VZ + 232, (x, z, h) => {
      const d = volcD(x, z);
      if (d > 232) return;
      const ang = Math.atan2(z - VZ, x - VX);
      const k = Math.max(0, 1 - d / 232);
      let add = 158 * Math.pow(k, 1.55);
      add *= 1 + 0.12 * Math.sin(ang * 19 + fbm2(d / 40, ang * 3, 3) * 5) * Math.min(1, d / 70);
      add += fbm2(x / 17, z / 17, 3) * 5 * k;
      if (d < 56) add -= (1 - (d / 56) ** 2) * 84 + (d > 34 ? fbm2(x / 7, z / 7, 2) * 6 : 0);
      // breach in the front lip where the lava spills
      const gap = Math.max(0, 1 - Math.abs(ang - 1.38) / 0.3) * smoothstep(20, 40, d) * (1 - smoothstep(48, 64, d));
      return h + add - gap * 20;
    });
    // lava runnel
    const line = new Polyline(LAVA_PATH.map((p) => new THREE.Vector3(p[0], 0, p[1])));
    const field = new PolyField(line, 20, 12);
    g.edit(-20, -400, 190, 40, (x, z, h) => {
      const q = field.query(x, z);
      if (!q || q.d > 11) return;
      return h - 3.2 * (1 - smoothstep(3.5, 11, q.d));
    });
    g.markLine(LAVA_PATH, 9, OCC.WATER);
    g.carvePool(160, 36, 26, 19, 0.4, 0.4, 8);

    // oxbow swamps sitting at river level
    for (const s of SWAMPS) {
      const pts = swampPts(s);
      g.carveAlong(pts, s.w, -1.3, 11);
    }

    // ground paint, bottom layer first
    g.scatterBlobs(GM.MOSS, 260, 10, 44, 0.85, (x, z) => volcD(x, z) > 240 && riverDist(x, z).edge > 4);
    g.scatterBlobs(GM.SOIL, 90, 8, 30, 0.85, (x, z) => volcD(x, z) > 220);
    // trampled ground where the herds walk
    for (const [x, z, r] of [[-150, 215, 70], [-40, 200, 55], [-566, 156, 42], [-640, 110, 36], [-260, 100, 50]]) g.paintBlob(GM.SOIL, x, z, r, 0.9);
    g.paintLine(GM.SAND, RIVER.pts, 92, 0.95);
    for (const s of SWAMPS) g.paintLine(GM.MUD, swampPts(s), s.w * 2 + 20, 0.95);
    for (const [x, z, r] of [[-401, 251, 14], [-262, 308, 12], [-600, 150, 22]]) g.paintBlob(GM.MUD, x, z, r, 1);
    g.paintFn(GM.ASH, (x, z) => {
      const d = volcD(x, z) + fbm2(x / 38, z / 38, 3) * 55;
      return 1 - smoothstep(190, 300, d);
    });
    g.paintBlob(GM.ROCK, VX, VZ, 108, 0.95);
    g.paintLine(GM.ROCK, LAVA_PATH, 26, 0.9);
    g.markCircle(VX, VZ, 235, OCC.PLAZA);
  },

  build(S) {
    const g = S.ground;
    const r = S.rand;
    const mb = S.mb;
    const F = S.flora;

    // ── water ────────────────────────────────────────────────────────────
    for (const s of SWAMPS) S.water.channel(swampPts(s), s.w + 9, 0, 0.04, 5);

    // ── lava ─────────────────────────────────────────────────────────────
    ribbon(S, LAVA_PATH, (s) => 6.5 + Math.sin(s * 0.07) * 1.6 + smoothstep(300, 440, s) * 6, M.LAVA, 0x401008, { lift: 0.9, detail: 0, step: 4, aux: 1 });
    mb.set(M.LAVA, 0x401008, 0, 0, 1);
    const circle = (cx, cz, rx, rz, n = 22) => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU;
      const k = 1 + fbm2(Math.cos(a) * 2 + cx, Math.sin(a) * 2, 2) * 0.25;
      return [cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k];
    });
    mb.poly(circle(160, 36, 19, 14), 2.0);
    const craterY = g.height(VX, VZ) + 4;
    mb.poly(circle(VX, VZ, 25, 25), craterY);
    // black rubble banking the flows
    const basalt = rocks(S, 'basalt', 0x2e2824);
    const lavaLine = new Polyline(LAVA_PATH.map((p) => new THREE.Vector3(p[0], 0, p[1])));
    const tmp = new THREE.Vector3(), tan = new THREE.Vector3();
    for (let s = 4; s < lavaLine.length; s += 3.2) {
      lavaLine.at(s, tmp);
      lavaLine.tangent(s, tan);
      for (const side of [-1, 1]) {
        const o = r.range(4.5, 8.5) * side;
        basalt.add(tmp.x - tan.z * o, tmp.z + tan.x * o, r.range(0.7, 2.6));
      }
      if (r() < 0.25) {
        S.light(tmp.x, tmp.z, 26, 0xff4a0c, 0.75, 0.25);
        S.particles.emit({ pos: [tmp.x, g.height(tmp.x, tmp.z) + 1, tmp.z], vel: [0, 3.5, 0], count: 6, life: 3.2, size: [0.18, 0.08], type: P.EMBER, spread: 3, gravity: -0.4, alpha: 0.9 });
        S.particles.emit({ pos: [tmp.x, g.height(tmp.x, tmp.z) + 2, tmp.z], vel: [0, 3, 0], count: 5, life: 7, size: [2, 8], type: P.STEAM, spread: 3, alpha: 0.16 });
      }
    }
    S.light(160, 36, 52, 0xff4a0c, 1, 0.2);
    S.point(160, 8, 36, 70, 0xff4408, 4, 0.25);
    S.point(70, g.height(70, -230) + 5, -230, 80, 0xff4408, 4, 0.25);
    S.point(VX, craterY + 8, VZ, 110, 0xff5010, 6, 0.3);
    S.light(VX, VZ, 60, 0xff5010, 1, 0.3);

    // crater: fire fountains, embers, and the great ash column
    for (const [dx, dz] of [[0, 0], [-11, 6], [10, -8]]) {
      S.particles.emit({ pos: [VX + dx, craterY + 1, VZ + dz], vel: [0, 22, 0], count: 90, life: 3.4, size: [0.9, 0.4], type: P.EMBER, spread: 4, gravity: 12, alpha: 1 });
      S.particles.emit({ pos: [VX + dx, craterY + 2, VZ + dz], vel: [0, 9, 0], count: 24, life: 1.4, size: [9, 3], type: P.FIRE, spread: 5, alpha: 0.8 });
    }
    S.particles.emit({ pos: [VX, craterY + 14, VZ], vel: [0, 11, 0], count: 150, life: 22, size: [13, 62], type: P.ASH, spread: 11, alpha: 0.62 });
    S.particles.emit({ pos: [VX - 8, craterY + 22, VZ + 4], vel: [1.5, 8, 0], count: 90, life: 26, size: [10, 78], type: P.SOOT, spread: 14, alpha: 0.36 });
    S.particles.emit({ pos: [VX + 10, craterY + 8, VZ - 5], vel: [0, 7, 0], count: 60, life: 14, size: [8, 40], type: P.SMOKE, spread: 12, alpha: 0.35 });

    // steam vents ringed with sulphur crust
    const sulphur = rocks(S, 'sulphur', 0x9a8a2c);
    const vents = [[-150, -150], [176, -214], [-216, -70], [96, 52], [-92, -52], [214, -300], [-40, -150]];
    for (const [x, z] of vents) {
      const y = g.height(x, z);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        sulphur.add(x + Math.cos(a) * r.range(1.4, 3), z + Math.sin(a) * r.range(1.4, 3), r.range(0.5, 1.4));
      }
      S.particles.emit({ pos: [x, y + 0.4, z], vel: [0, 5.5, 0], count: 34, life: 6, size: [1.0, 9], type: P.STEAM, spread: 0.9, alpha: 0.4 });
      g.markCircle(x, z, 4, OCC.BUILD);
    }
    // swamp steam and low mist
    for (const s of SWAMPS) {
      for (const p of swampPts(s).filter((_, i) => i % 3 === 0)) {
        S.particles.emit({ pos: [p[0], 0.5, p[1]], vel: [0.5, 0.9, 0.2], count: 7, life: 11, size: [3, 11], type: P.MIST, spread: 8, alpha: 0.15 });
        S.particles.emit({ pos: [p[0] + r.range(-6, 6), 0.1, p[1] + r.range(-6, 6)], vel: [0, 1.6, 0], count: 5, life: 5, size: [0.5, 3], type: P.STEAM, spread: 1.5, alpha: 0.22 });
      }
    }

    // ── vegetation ───────────────────────────────────────────────────────
    F.define('araucaria', 'araucaria', { h: 24, leaf: 0x7c9a64 });
    F.define('redwood', 'conifer', { h: 27, w: 9, leaf: 0x7ea46c, bark: 0x6a4028 });
    F.define('pine', 'conifer', { h: 15, w: 7, leaf: 0x93b06c, upturned: true });
    F.define('ginkgo', 'ginkgo', { h: 14, w: 9 });
    F.define('treefern', 'treefern', { h: 6.5 });
    F.define('treefern2', 'treefern', { h: 3.8, leaf: 0xb0d878 });
    F.define('cycad', 'cycad', { h: 2.7 });
    F.define('palm', 'palm', { h: 11, dates: false, leaf: 0xaac878 });
    F.define('ferns', 'ferns', { h: 1.15 }, { variants: 3 });
    F.define('bigfern', 'ferns', { h: 2.3, leaf: 0x9cc86c }, { variants: 2, band: 'mid' });
    F.define('horsetail', 'clump', { h: 2.4, cell: LEAF.HORSETAIL, leaf: 0xc4d890, aspect: 0.4, spread: 0.9 });
    F.define('lily', 'lily', {}, { variants: 2, cast: false });
    F.define('magnolia', 'shrub', { h: 2.6, cell: LEAF.BROAD, leaf: 0xaad084 });
    F.define('bloom', 'flowers', { h: 0.7, leaf: 0xfff2e8 }, { variants: 2, cast: false });
    F.define('snag', 'snag', { h: 10 }, { variants: 2, band: 'tree' });

    const open = (x, z) => {
      // keep a view down onto the year marker
      const t = clamp(((x + 80) * 330 + (z - 470) * 470) / (330 * 330 + 470 * 470), 0, 1);
      // and a clear stage round the kill for the camera
      return Math.hypot(x - (-80 + 330 * t), z - (470 + 470 * t)) < 70 + t * 40 || distSeg(x, z, -612, 206, -548, 148) < 34;
    };
    const forest = (x, z) => {
      if (volcD(x, z) < 245) return 0;
      const d = riverDist(x, z);
      if (d.edge < 16) return 0;
      if (open(x, z)) return 0.04;
      const n = fbm2(x / 170 + 4.2, z / 170, 3);
      const herd = Math.hypot(x + 120, z - 210) < 110 || Math.hypot(x + 566, z - 156) < 60 ? 0.1 : 1;
      return clamp(0.42 + n * 1.5, 0.03, 1) * herd * (g.slope(x, z) > 0.28 ? 0.1 : 1);
    };
    const mask = OCC.WATER | OCC.BUILD | OCC.KEEP;
    F.scatter('redwood', 1700, (x, z) => forest(x, z) * (fbm2(x / 210, z / 210, 2) > -0.05 ? 1 : 0.15), { mask, min: 0.7, max: 1.3 });
    F.scatter('araucaria', 950, (x, z) => forest(x, z) * (fbm2(x / 190 + 9, z / 190, 2) > 0 ? 1 : 0.2), { mask, min: 0.75, max: 1.25 });
    F.scatter('pine', 1300, forest, { mask });
    F.scatter('ginkgo', 420, forest, { mask, min: 0.7, max: 1.15 });
    F.scatter('palm', 360, (x, z) => { const e = riverDist(x, z).edge; return e > 6 && e < 70 && volcD(x, z) > 245 && !open(x, z) ? 0.6 : 0; }, { mask, tries: 24 });
    F.scatter('treefern', 1500, (x, z) => { const d = riverDist(x, z).edge; if (volcD(x, z) < 235 || d < 7 || open(x, z)) return 0; return d < 110 ? 0.7 : forest(x, z) * 0.4; }, { mask });
    F.scatter('treefern2', 1900, (x, z) => (volcD(x, z) > 240 && riverDist(x, z).edge > 5 ? 0.25 + forest(x, z) * 0.6 : 0), { mask });
    F.scatter('cycad', 1800, (x, z) => (volcD(x, z) > 230 && riverDist(x, z).edge > 6 ? 0.3 + 0.4 * Math.max(0, fbm2(x / 60, z / 60, 2)) : 0), { mask, min: 0.6, max: 1.4 });
    F.scatter('ferns', 9000, (x, z) => (volcD(x, z) > 235 && riverDist(x, z).edge > 3 ? clamp(0.45 + fbm2(x / 45, z / 45, 3), 0, 1) : 0), { mask, min: 0.55, max: 1.5 });
    F.scatter('bigfern', 1500, (x, z) => (volcD(x, z) > 250 && riverDist(x, z).edge > 8 && !open(x, z) ? clamp(fbm2(x / 55 + 7, z / 55, 3) * 2.4, 0, 1) : 0), { mask });
    F.scatter('magnolia', 900, (x, z) => (volcD(x, z) > 260 && riverDist(x, z).edge > 10 ? 0.4 : 0), { mask });
    F.scatter('bloom', 1400, (x, z) => (volcD(x, z) > 260 && riverDist(x, z).edge > 3 && fbm2(x / 26 + 3, z / 26, 2) > 0.18 ? 1 : 0), { mask });
    F.scatter('snag', 260, (x, z) => { const d = volcD(x, z); return d > 170 && d < 300 ? 1 : 0; }, { mask: OCC.WATER | OCC.KEEP, bounds: [-310, -730, 310, -100] });
    // horsetail beds along every shore
    for (const side of [1, -1]) {
      for (const p of bank(60, RIVER.length - 140, 3, side, 3.4)) {
        if (fbm2(p[0] / 40, p[1] / 40, 2) < -0.08) continue;
        const x = p[0] + r.range(-3, 3), z = p[1] + r.range(-3, 3);
        if (g.height(x, z) > -0.5 && x * x + z * z < 970 * 970) F.add('horsetail', x, z, r.range(0.6, 1.2));
      }
    }
    for (const s of SWAMPS) {
      const pts = swampPts(s);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const l = Math.hypot(dx, dz) || 1;
        for (let k = 0; k < 14; k++) {
          const t = r(), side = r.sign();
          const o = s.w + r.range(-1.5, 6);
          const x = a[0] + dx * t - (dz / l) * o * side, z = a[1] + dz * t + (dx / l) * o * side;
          F.add(k % 3 === 0 ? 'ferns' : 'horsetail', x, z, r.range(0.6, 1.25));
        }
        if (i % 2 === 0) F.add('lily', a[0] + r.range(-4, 4), a[1] + r.range(-4, 4), r.range(0.7, 1.3), null, 0.01);
        if (i % 3 === 1) F.add('treefern', a[0] - (dz / l) * (s.w + 9), a[1] + (dx / l) * (s.w + 9), r.range(0.8, 1.2));
      }
    }
    // rocks, driftwood, pebble bars
    const stone = rocks(S, 'rock', 0x6a5c50);
    stone.scatter(1000, (x, z) => { const e = riverDist(x, z).edge; return e > -1 && e < 9 ? 1 : 0.04; }, { min: 0.3, max: 1.8, sink: 0.12, mask: OCC.KEEP | OCC.BUILD });
    stone.scatter(500, (x, z) => (g.slope(x, z) > 0.2 ? 1 : 0), { min: 0.8, max: 3.4, sink: 0.25 });
    basalt.scatter(900, (x, z) => { const d = volcD(x, z); return d < 250 && d > 45 ? 0.6 : 0; }, { min: 0.4, max: 3.2, sink: 0.2, mask: OCC.KEEP, bounds: [-250, -670, 250, -170] });
    const pb = pebbles(S, 'pebble', 0x7a6e62);
    pb.scatter(1500, (x, z) => { const e = riverDist(x, z).edge; return e > -0.5 && e < 12 ? 1 : 0; }, { min: 0.6, max: 1.4, mask: OCC.KEEP, tries: 40 });
    for (const [x, z, k] of [[-640, 214, 3.2], [-515, 214, 2.4], [-300, 262, 3.4], [-60, 395, 2.6], [230, 540, 3]]) {
      stone.add(x, z, k, null, -0.9);
      S.water.rock(x, z, k * 0.75, 1);
    }
    const lg = logs(S);
    for (const s of SWAMPS) for (const p of swampPts(s).filter((_, i) => i % 5 === 2)) lg.add(p[0] + r.range(-8, 8), p[1] + r.range(-8, 8), r.range(0.8, 1.5), null, r.range(-0.2, 0.5));
    lg.scatter(260, (x, z) => (volcD(x, z) > 240 && riverDist(x, z).edge > 4 ? 0.7 : 0), { min: 0.7, max: 1.4 });

    // ── titanosaurs ──────────────────────────────────────────────────────
    const sauroWade = new Creature(S, 'titanosaur', sauropod({ color: 0x6c6a52 }), SAURO_ANIM.walk, { lods: 'giant', scale: 2.2, pattern: 0x363220, stripes: 0.6, belly: 3.4 });
    const wadeRoute = (x0, z0, x1, z1, off) => {
      const s0 = RIVER.nearest(x0, z0).s, s1 = RIVER.nearest(x1, z1).s;
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const s = lerp(s0, s1, i / 14);
        RIVER.at(s, tmp);
        RIVER.tangent(s, tan);
        pts.push([tmp.x - tan.z * off, -2.7, tmp.z + tan.x * off]);
      }
      return S.paths.addLane(pts, 7);
    };
    const w1 = wadeRoute(-400, 188, -590, 220, 9);
    sauroWade.walk(w1, 1, { speed: 1.0, spread: 0, start: 20, scale: 1.0 });
    sauroWade.walk(w1, 1, { speed: 1.0, spread: 0, start: 68, scale: 0.86 });
    sauroWade.walk(w1, 1, { speed: 1.0, spread: 0, start: 250, scale: 0.55 });
    const w2 = wadeRoute(120, 515, -70, 400, -8);
    sauroWade.walk(w2, 1, { speed: 0.95, spread: 0, start: 40, scale: 1.12 });
    sauroWade.walk(w2, 1, { speed: 0.95, spread: 0, start: 310, scale: 0.9 });
    new Creature(S, 'titanoDrink', sauropod({ color: 0x74684e }), SAURO_ANIM.drink, { lods: 'giant', scale: 2.2, pattern: 0x383020, stripes: 0.5, belly: 3.4 })
      .place(-704, 232, -Math.PI / 2 - 0.15, 0.92, -1.2)
      .place(318, 505, -Math.PI / 2 + 0.3, 0.8, -1.0);
    new Creature(S, 'titanoBrowse', sauropod({ color: 0x66664c }), SAURO_ANIM.browse, { lods: 'giant', scale: 2.2, pattern: 0x32301e, stripes: 0.6, belly: 3.4 })
      .place(-395, 90, 0.4, 1.05)
      .place(-352, 58, 1.2, 0.74)
      .place(250, 250, 2.4, 0.95)
      .place(-640, -80, -0.5, 0.88);
    // their trackway down to the water, with the tail drag between
    const trail = [[-668, 70], [-640, 118], [-600, 150], [-570, 176]];
    footprints(S, trail, { stride: 2.6, width: 3.2, size: [1.15, 1.0], color: 0x46301c, lift: 0.04 });
    // the drag: a shallow wandering furrow with the mud rolled up on each side
    const drag = [];
    for (let i = 0; i < trail.length - 1; i++)
      for (let k = 0; k < 12; k++) {
        const a = trail[i], b = trail[i + 1], u = k / 12, s = i * 12 + k;
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
        const sway = Math.sin(s * 0.8) * 0.35;
        drag.push([lerp(a[0], b[0], u) + nx * sway, lerp(a[1], b[1], u) + nz * sway]);
      }
    // it scuffs and lifts clear again, so the furrow comes and goes
    const scuffs = [drag.slice(0, 7), drag.slice(10, 17), drag.slice(21, 27), drag.slice(30)];
    for (const part of scuffs) ribbon(S, part, (s) => 0.28 + 0.12 * Math.sin(s * 1.9), M.SOIL, 0x6a4a2e, { lift: 0.035, detail: 3, step: 0.8 });
    for (const side of [-1, 1]) {
      const lip = drag.map(([x, z], i) => {
        const [ax, az] = drag[Math.max(0, i - 1)], [bx, bz] = drag[Math.min(drag.length - 1, i + 1)];
        const L = Math.hypot(bx - ax, bz - az) || 1;
        return [x - ((bz - az) / L) * side * 0.24, z + ((bx - ax) / L) * side * 0.24];
      });
      for (const [a0, a1] of [[0, 7], [10, 17], [21, 27], [30, lip.length]]) ribbon(S, lip.slice(a0, a1), (s) => 0.14 + 0.07 * Math.sin(s * 2.3 + side), M.SOIL, 0xa07c52, { lift: 0.07, detail: 3, step: 0.8 });
    }
    footprints(S, [[-505, 122], [-470, 150], [-440, 178]], { stride: 2.2, width: 0.5, size: [0.62, 0.5], toes: 3, color: 0x46301c, lift: 0.045 });
    footprints(S, [[-372, 250], [-330, 276], [-276, 282]], { stride: 1.9, width: 0.45, size: [0.5, 0.42], toes: 3, color: 0x4a331f, lift: 0.045 });
    footprints(S, [[-200, 175], [-130, 208], [-60, 240], [-20, 290]], { stride: 1.7, width: 1.4, size: [0.6, 0.55], color: 0x46301c, lift: 0.045 });

    // ── horned herd and duck-bills ───────────────────────────────────────
    const cera = quadruped(BEASTS.ceratops);
    const ceraOpt = { lods: 'beast', scale: 1.1, pattern: 0x2e2410, stripes: 0.55, belly: 1.7 };
    const ceraWalk = new Creature(S, 'ceraWalk', cera, quadWalk(3.0, 0.3), ceraOpt);
    for (const [cx, cz, rx, n, sc] of [[-140, 212, 62, 7, 1], [-140, 212, 44, 4, 0.55], [-62, 188, 34, 3, 0.9], [-262, 108, 40, 4, 1.05]]) {
      const path = loop(S, cx, cz, rx, rx * 0.55, { jitter: 0.12 });
      ceraWalk.walk(path, n, { speed: 0.9, spread: 5, scale: sc, scaleVar: 0.12 });
    }
    const ceraGraze = new Creature(S, 'ceraGraze', cera, quadGraze(-0.5), ceraOpt);
    for (let i = 0; i < 13; i++) {
      const x = -130 + r.range(-90, 90), z = 215 + r.range(-55, 55);
      if (riverDist(x, z).edge > 8) ceraGraze.place(x, z, r.range(-0.8, 0.8) + (i % 3 ? 0 : 2.6), r.range(0.7, 1.12));
    }
    for (const [x, z, yaw] of [[-318, 322, 0.2], [-300, 338, -0.3], [-338, 336, 0.5], [-690, 150, 1.2]]) ceraGraze.place(x, z, yaw, r.range(0.85, 1.05));

    const duckBill = { len: 2.7, hip: 2.9, shoulder: 2.15, girth: 0.88, wide: 0.72, neck: 1.5, neckAngle: 0.7, headLen: 1.05, headR: 0.3, headDrop: 0.45, snout: 0.62, color: 0x56684a, kind: SCALE, legR: 0.22, tail: 3.9, tailR: 0.55, tailDroop: 0.12, hoof: 0x2a2418, neckCrest: 0.22 };
    const hadOpt = { lods: 'beast', scale: 1.0, pattern: 0xa8581e, stripes: 0.75, belly: 1.8 };
    const had = new Creature(S, 'hadroWalk', quadruped(duckBill), quadWalk(3.2, 0.34), hadOpt);
    const hp = lane(S, bank(RIVER.nearest(-730, 300).s, RIVER.nearest(-430, 190).s, 17, -1), 5);
    had.walk(hp, 14, { speed: 1.2, spread: 4, scale: 0.95, scaleVar: 0.2 });
    const hadG = new Creature(S, 'hadroGraze', quadruped(duckBill), quadGraze(-0.95), hadOpt);
    for (let i = 0; i < 12; i++) {
      const x = -330 + r.range(-55, 55), z = 340 + r.range(-26, 30);
      if (riverDist(x, z).edge > 7) hadG.place(x, z, r() * TAU, r.range(0.55, 1.05));
    }

    // armoured grazers: low, wide, spiked
    const anky = { len: 2.2, hip: 1.25, shoulder: 1.05, girth: 0.62, wide: 0.92, neck: 0.45, neckAngle: 0.0, headLen: 0.62, headR: 0.28, headDrop: 0.35, snout: 0.62, color: 0x6a5a40, kind: SCALE, legR: 0.19, column: true, tail: 2.4, tailR: 0.5, tailDroop: 0.25, tuft: 0.24, horns: 0.28, hump: 0.12 };
    const ankyC = new Creature(S, 'anky', quadruped(anky), quadWalk(1.7, 0.28), { lods: 'beast', scale: 0.5, pattern: 0x2a2012, stripes: 0.4, belly: 0.7 });
    ankyC.walk(loop(S, -470, 296, 26, 18), 3, { speed: 0.55, spread: 2 });
    ankyC.walk(loop(S, 180, 190, 34, 22), 4, { speed: 0.6, spread: 3 });

    // ── tyrannosaurs and raptors ─────────────────────────────────────────
    const rexModel = theropod({ color: 0x64492a });
    const rexOpt = { lods: 'giant', scale: 1.5, pattern: 0x261a0c, stripes: 0.75, belly: 3.0 };
    // the one on the bluff, roaring over the valley
    let bx = -566, bz = 462;
    for (let dz = -30; dz < 60; dz += 2) {
      const info = bluffInfo(-566, 450 + dz);
      if (info && info.sd > 9) {
        bz = 450 + dz;
        break;
      }
    }
    new Creature(S, 'rexRoar', rexModel, THERO_ANIM.roar, rexOpt).place(bx, bz, Math.PI / 2 + 0.25, 1.08);
    g.markCircle(bx, bz, 12, OCC.BUILD);
    const rexW = new Creature(S, 'rexWalk', rexModel, THERO_ANIM.walk, rexOpt);
    rexW.walk(loop(S, -255, 110, 66, 42, { jitter: 0.1 }), 1, { speed: 2.1, spread: 0, scale: 1 });
    rexW.walk(loop(S, 330, 130, 80, 46, { jitter: 0.12 }), 2, { speed: 1.7, spread: 3, scale: 0.8 });

    const raptor = theropod({ color: 0x7a5434, feathers: 0x2a1c12, scale: 0.2 });
    const rapOpt = { lods: 'beast', scale: 0.3, pattern: 0x1a1008, stripes: 0.8, belly: 0.55 };
    const rapFeed = new Creature(S, 'raptorFeed', raptor, THERO_ANIM.feed, rapOpt);
    const rapRun = new Creature(S, 'raptorRun', raptor, { ...THERO_ANIM.walk, stride: 1.4, bob: 0.025 }, rapOpt);

    // ── the carcass ──────────────────────────────────────────────────────
    const CX = -566, CZ = 156;
    const cy = g.height(CX, CZ);
    mb.detail(2);
    mb.push(CX, cy, CZ, -0.5);
    // a horned grazer brought down and opened: hide on the flanks, ribs bare
    const HIDE_C = 0x5e532f, BELLY = 0x8a7a50, MEAT = 0x4e130c, FAT = 0x8c5a40, BONE_C = 0xb29d72;
    const limb = (pts, r0, r1, col = HIDE_C, seg = 12) => {
      mb.set(M.HIDE, col);
      mb.tube(pts, (t) => r0 + (r1 - r0) * t, seg, true);
    };
    // hindquarters, tail, shoulders and neck still whole
    mb.set(M.HIDE, HIDE_C);
    mb.tube([[-2.5, 0.42, 0.0], [-1.8, 0.62, 0.02], [-1.1, 0.6, 0.05], [-0.7, 0.4, 0.05]], (t) => 0.3 + 0.55 * Math.sin(Math.PI * (0.12 + t * 0.76)), 18, true);
    mb.tube([[-2.3, 0.45, 0.0], [-3.5, 0.3, 0.3], [-4.8, 0.15, 0.2], [-6.1, 0.07, -0.25]], (t) => 0.46 * Math.pow(1 - t, 0.8) + 0.03, 12, true);
    mb.tube([[1.2, 0.44, -0.02], [1.8, 0.65, 0.02], [2.4, 0.6, 0.12], [2.85, 0.55, 0.22]], (t) => 0.4 + 0.42 * Math.sin(Math.PI * (0.1 + t * 0.7)), 18, true);
    limb([[2.6, 0.55, 0.16], [3.1, 0.52, 0.3], [3.55, 0.56, 0.42]], 0.5, 0.4);
    // the back, lying along the ground behind the open belly
    mb.set(M.HIDE, HIDE_C);
    mb.tube([[-1.0, 0.3, -0.6], [0.2, 0.34, -0.72], [1.5, 0.34, -0.6]], 0.42, 14, true);
    // the opened side: dark cavity, torn flesh, a rim of fat under the hide
    mb.set(M.HIDE, MEAT);
    mb.ellipsoid(0.3, 0.2, 0.05, 1.55, 0.34, 0.78, 22, 10);
    for (let i = 0; i < 38; i++) {
      mb.set(M.HIDE, r.chance(0.2) ? FAT : r.chance(0.5) ? MEAT : 0x6a1a10);
      const x = r.range(-1.0, 1.5), z = r.range(-0.5, 0.75);
      mb.tube([[x, r.range(0.22, 0.42), z], [x + r.range(-0.35, 0.35), r.range(0.35, 0.6), z + r.range(-0.2, 0.25)], [x + r.range(-0.5, 0.5), r.range(0.2, 0.4), z + r.range(-0.35, 0.45)]], r.range(0.035, 0.11), 7, true);
    }
    for (const side of [[-1.0, 1], [1.45, -1]]) {
      mb.set(M.HIDE, FAT);
      const x = side[0];
      mb.tube([[x, 0.1, -0.7], [x + 0.08 * side[1], 0.9, -0.35], [x, 1.1, 0.15], [x + 0.05 * side[1], 0.7, 0.6], [x, 0.1, 0.82]], 0.07, 8, true);
    }
    // spine and ribs standing out of it
    mb.set(M.BONE, BONE_C);
    for (let i = 0; i < 12; i++) {
      const x = -0.85 + i * 0.21;
      const y = 0.82 + Math.sin((i / 11) * Math.PI) * 0.22;
      mb.ellipsoid(x, y, -0.5, 0.095, 0.1, 0.11, 8, 6);
      mb.tube([[x, y + 0.05, -0.55], [x - 0.07, y + 0.3, -0.68]], (t) => 0.04 - t * 0.03, 6, true);
      const lift = 0.78 + Math.sin(((i + 1) / 13) * Math.PI) * 0.58;
      const broken = i % 5 === 3;
      const pts = [[x, y, -0.45], [x - 0.02, lift + 0.12, -0.14], [x - 0.07, lift + 0.02, 0.3], [x - 0.12, lift * 0.66, 0.66], [x - 0.15, 0.2, 0.8]];
      mb.tube(broken ? pts.slice(0, 3) : pts, (t) => 0.052 - t * 0.026, 7, true);
    }
    // legs stiff in the air
    for (const [hip, knee, foot, r0] of [[[1.9, 0.5, 0.55], [2.35, 0.42, 1.35], [2.05, 0.16, 2.05], 0.34], [[-1.5, 0.55, 0.5], [-0.95, 0.5, 1.5], [-1.7, 0.2, 2.3], 0.46], [[1.7, 0.18, -0.8], [2.4, 0.14, -1.35], [2.15, 0.1, -1.95], 0.24], [[-1.7, 0.2, -0.7], [-1.05, 0.14, -1.4], [-1.65, 0.1, -2.0], 0.28]]) {
      limb([hip, knee], r0, r0 * 0.55);
      limb([knee, foot], r0 * 0.55, r0 * 0.36);
      mb.set(M.HIDE, HIDE_C);
      mb.ellipsoid(knee[0], knee[1], knee[2], r0 * 0.58, r0 * 0.55, r0 * 0.58, 10, 7);
      mb.ellipsoid(foot[0], foot[1], foot[2], r0 * 0.5, r0 * 0.36, r0 * 0.5, 10, 7);
      mb.set(M.BONE, 0x3a3020);
      for (let t = -1; t <= 1; t++) mb.tube([[foot[0] + t * r0 * 0.3, foot[1] - 0.02, foot[2] + (hip[2] > 0 ? 0.1 : -0.1)], [foot[0] + t * r0 * 0.46, 0.03, foot[2] + (hip[2] > 0 ? 0.34 : -0.34)]], (u) => 0.07 - u * 0.055, 6, true);
    }
    // pale belly skin peeled back onto the ground
    mb.set(M.HIDE, BELLY);
    mb.tube([[-0.6, 0.08, 0.92], [0.3, 0.1, 1.08], [1.2, 0.07, 0.95]], (t) => 0.1 + 0.07 * Math.sin(t * 9), 8, true);
    // skull with frill and horns lolled to one side
    mb.set(M.HIDE, 0x74603a);
    mb.push(3.5, 0.72, 0.38, 0.12, 0, 0.45);
    mb.ellipsoid(0, 0.18, 0, 0.13, 0.92, 1.04, 22, 12);
    mb.set(M.BONE, 0xc2b08a);
    for (let i = -6; i <= 6; i++) {
      const an = (i / 6) * 1.75;
      const cy2 = 0.18 + Math.cos(an) * 0.9, cz2 = Math.sin(an) * 1.02;
      mb.tube([[0.02, cy2, cz2], [-0.04, cy2 + Math.cos(an) * 0.17, cz2 + Math.sin(an) * 0.17]], (u) => 0.065 - u * 0.055, 6, true);
    }
    mb.pop();
    mb.set(M.HIDE, HIDE_C);
    mb.tube([[3.45, 0.62, 0.4], [3.95, 0.52, 0.5], [4.45, 0.4, 0.58], [4.85, 0.2, 0.64]], (t) => 0.46 - t * 0.34, 14, true);
    mb.set(M.BONE, 0x2c2418);
    mb.ellipsoid(3.92, 0.78, 0.84, 0.09, 0.07, 0.04, 8, 5);
    mb.set(M.BONE, 0xb8a57c);
    mb.tube([[3.95, 0.9, 0.72], [4.6, 1.34, 0.95], [5.3, 1.42, 1.02]], (t) => 0.12 - t * 0.11, 9, true);
    mb.tube([[3.95, 0.9, 0.2], [4.6, 1.52, 0.06], [5.28, 1.74, 0.0]], (t) => 0.12 - t * 0.11, 9, true);
    mb.tube([[4.6, 0.55, 0.6], [4.86, 0.98, 0.64]], (t) => 0.1 - t * 0.09, 8, true);
    // bones already dragged off and picked clean
    mb.set(M.BONE, BONE_C);
    for (const [a, b] of [[[1.4, 0.1, 2.6], [2.5, 0.09, 3.1]], [[-3.0, 0.1, 1.5], [-3.7, 0.09, 2.3]], [[-0.4, 0.09, -1.9], [0.5, 0.08, -2.6]]]) {
      mb.tube([a, [(a[0] + b[0]) / 2, a[1] + 0.03, (a[2] + b[2]) / 2], b], 0.07, 8, true);
      mb.ellipsoid(a[0], a[1], a[2], 0.14, 0.12, 0.14, 9, 6);
      mb.ellipsoid(b[0], b[1], b[2], 0.12, 0.1, 0.12, 9, 6);
    }
    mb.pop();
    mb.detail(0);
    ribbon(S, [[CX - 5, CZ - 2], [CX + 1, CZ + 1], [CX + 6, CZ + 3]], 6.5, M.SOIL, 0x2a0e08, { lift: 0.02, detail: 3 });
    g.markCircle(CX, CZ, 9, OCC.BUILD);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + r.range(-0.2, 0.2);
      const rr = i % 3 === 0 ? r.range(7, 9) : r.range(3.6, 5);
      const x = CX + Math.cos(a) * rr, z = CZ + Math.sin(a) * rr;
      // face the meat
      rapFeed.place(x, z, Math.atan2(-(CZ - z), CX - x), r.range(0.85, 1.15));
    }
    rapRun.walk(loop(S, CX, CZ, 15, 12), 5, { speed: 2.6, spread: 1.5 });
    rapRun.walk(loop(S, -420, 270, 24, 14), 6, { speed: 3.4, spread: 2 });
    rapRun.walk(loop(S, 90, 140, 40, 20), 7, { speed: 4.2, spread: 3 });
    new Creature(S, 'bigScavenger', theropod({ color: 0x4c4632, scale: 0.46 }), THERO_ANIM.feed, rexOpt).place(CX - 7.2, CZ + 2.4, Math.atan2(2.4, 7.2), 1.0);
    // the owner of the kill, and a rival working round it
    new Creature(S, 'rexFeed', rexModel, THERO_ANIM.feed, rexOpt).place(CX + 7.4, CZ - 3.4, Math.atan2(-3.4, -7.4), 1.2);
    rexW.walk(loop(S, CX - 1, CZ - 15, 13, 8, { jitter: 0.08 }), 1, { speed: 1.5, spread: 0, scale: 0.95 });
    ceraWalk.walk(loop(S, CX + 22, CZ + 6, 9, 7), 3, { speed: 0.7, spread: 2, scale: 0.9, scaleVar: 0.1 });
    // flies over the meat
    dragonflies(S, [[CX, CZ, 2.6], [CX + 1, CZ - 1, 1.8]], { count: 26, scale: 0.055, name: 'carrionfly' });

    // ── nests with eggs and hatchlings ───────────────────────────────────
    const nests = [[-401, 251], [-409, 258], [-393, 260], [-262, 308], [-270, 303], [-612, 131]];
    const hatch = new Creature(S, 'hatchling', cera, quadWalk(0.42, 0.45), { lods: 'small', scale: 0.12, pattern: 0x1c140a, stripes: 0.8, belly: 1.7 });
    for (const [x, z] of nests) {
      const y = g.height(x, z);
      mb.detail(2);
      mb.set(M.SOIL, 0x3a2c1a);
      mb.lathe(x, z, [[1.75, y - 0.15], [1.45, y + 0.22], [1.05, y + 0.42], [0.82, y + 0.24], [0.2, y + 0.14], [0.01, y + 0.13]], 16);
      mb.set(M.THATCH, 0x6a5a2c);
      for (let i = 0; i < 46; i++) {
        const a = r() * TAU, a2 = a + r.range(0.5, 1.4), rr = r.range(0.8, 1.35);
        mb.beam([x + Math.cos(a) * rr, y + r.range(0.2, 0.45), z + Math.sin(a) * rr], [x + Math.cos(a2) * rr, y + r.range(0.2, 0.45), z + Math.sin(a2) * rr], 0.03);
      }
      mb.detail(3);
      const n = r.int(8, 13);
      for (let i = 0; i < n; i++) {
        const a = i * 2.4, rr = 0.12 + (i / n) * 0.55;
        const ex = x + Math.cos(a) * rr, ez = z + Math.sin(a) * rr;
        mb.set(M.POTTERY, i % 5 === 4 ? 0xb8ac88 : 0xd8cfae);
        mb.push(ex, y + 0.3, ez, a, r.range(-0.5, 0.5), r.range(-0.5, 0.5));
        mb.ellipsoid(0, 0, 0, 0.11, 0.145, 0.11, 10, 7);
        mb.pop();
      }
      mb.detail(0);
      g.markCircle(x, z, 2.4, OCC.BUILD);
      hatch.walk(loop(S, x, z, 2.6, 2.2, { n: 10, jitter: 0.35 }), 3, { speed: 0.35, spread: 0.2, scale: 0.13, scaleVar: 0.25 });
    }
    ceraGraze.place(-396, 245, 2.2, 1.0).place(-258, 316, -2.4, 0.95);

    // ── small things underfoot ───────────────────────────────────────────
    const lizard = new Creature(S, 'lizard', quadruped({ len: 0.5, hip: 0.2, shoulder: 0.2, girth: 0.09, wide: 0.09, neck: 0.12, neckAngle: 0.25, headLen: 0.18, headR: 0.055, color: 0x4a6a2a, kind: SCALE, legR: 0.025, tail: 0.65, tailR: 0.6, tailDroop: 0.2 }), quadWalk(0.34, 0.6), { lods: 'small', scale: 0.08, pattern: 0x0e1a08, stripes: 0.8, belly: 0.1 });
    for (let i = 0; i < 40; i++) {
      const x = r.range(-760, -150), z = r.range(80, 380);
      if (riverDist(x, z).edge > 4 && g.free(x, z, OCC.BUILD)) lizard.walk(loop(S, x, z, r.range(1.5, 4), r.range(1, 3), { n: 9, jitter: 0.4 }), 1, { speed: r.range(0.3, 1.0), spread: 0.1, scale: r.range(0.7, 1.6) });
    }

    // ── the air ──────────────────────────────────────────────────────────
    const ptero = { span: 7.4, body: 1.7, color: 0x8a6446, wing: 0xb48866, beak: 0xa8803c, kind: MEMBRANE, crest: 0.95, neck: 0.17, tail: 0.08, scale: 0.8 };
    flock(S, 'ptero', { model: ptero, count: 6, at: [-430, 52, 230], rx: 170, rz: 90, speed: 14, rate: 0.8, amp: 0.42, gap: 16, spread: 14 });
    flock(S, 'ptero', { model: ptero, count: 5, at: [-560, 78, 470], rx: 110, rz: 80, speed: 12, rate: 0.7, amp: 0.38, gap: 19, spread: 10, dir: -1 });
    flock(S, 'ptero', { model: ptero, count: 7, at: [40, 275, -360], rx: 190, rz: 150, speed: 16, rate: 0.6, amp: 0.3, gap: 28, spread: 22 });
    flock(S, 'ptero', { model: ptero, count: 4, at: [200, 46, 430], rx: 130, rz: 80, speed: 13, rate: 0.85, amp: 0.45, gap: 20, spread: 8, dir: -1 });
    const earlyBird = { span: 0.62, body: 0.24, color: 0x2c2418, wing: 0x4a3c24, beak: 0x8a7440, tail: 0.18, scale: 0.15 };
    flock(S, 'earlybird', { model: earlyBird, count: 44, at: [-300, 22, 300], rx: 60, rz: 40, speed: 9, rate: 4.2, amp: 0.75, spread: 6, gap: 1.1 });
    flock(S, 'earlybird', { model: earlyBird, count: 36, at: [-690, 30, 160], rx: 50, rz: 34, speed: 10, rate: 4.0, amp: 0.75, spread: 5, gap: 1.0, dir: -1 });
    flock(S, 'earlybird', { model: earlyBird, count: 50, at: [350, 40, 260], rx: 90, rz: 60, speed: 11, rate: 3.8, amp: 0.7, spread: 8, gap: 1.2 });
    const spots = [];
    for (const s of SWAMPS) for (const p of swampPts(s).filter((_, i) => i % 4 === 1)) spots.push([p[0], p[1], 5]);
    for (const p of bank(RIVER.nearest(-760, 270).s, RIVER.nearest(-150, 330).s, -1, 1, 60)) spots.push([p[0], p[1], 6]);
    dragonflies(S, spots, { count: 3 });

    groundCover(
      S,
      [
        { cell: LEAF.FERN, width: 0.8, height: 0.46, color: 0x88ae5c, sway: 0.7 },
        { cell: LEAF.HORSETAIL, width: 0.42, height: 0.85, color: 0xb4cc84 },
        { cell: LEAF.SMALL, width: 0.55, height: 0.26, color: 0x7a9c52 },
        { cell: LEAF.MOSS, width: 0.65, height: 0.16, color: 0x80a044, sway: 0.15 },
        { cell: LEAF.GRASS, width: 0.5, height: 0.34, color: 0x8ea85c, sway: 0.9 },
      ],
      (x, z) => {
        if (!g.free(x, z, OCC.WATER | OCC.BUILD) || volcD(x, z) < 225 || g.slope(x, z) > 0.24) return null;
        const e = riverDist(x, z).edge;
        if (e < 2) return null;
        const n = fbm2(x / 23, z / 23, 3);
        if (e < 11) return [0.55 + n, 1, 0.6, 0.5 + n];
        const t = fbm2(x / 51 + 8, z / 51, 2);
        const m = fbm2(x / 9, z / 9, 2);
        return [clamp(0.55 + n * 1.2, 0.05, 0.9), m > 0.18 ? 4 : t > 0.12 ? 0 : t > -0.12 ? 2 : 3, 0.5 + n, 0.5 + t];
      },
    );

    asteroid(S);
  },
};

// The visitor: a burning head with a long smoking trail, high above this slice.
function asteroid(S) {
  const head = new THREE.Vector3(-250, 372, 590);
  const tail = new THREE.Vector3(0.52, 0.66, 0.30).normalize();
  const group = new THREE.Group();
  S.group.add(group);
  const mb = new MB(4096);
  mb.set(M.LIGHT, [1.0, 0.62, 0.24], 0, 0, 0.55);
  const g = new THREE.IcosahedronGeometry(5.5, 3);
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + fbm2(v.x * 0.35 + v.z * 0.2, v.y * 0.35, 3) * 0.35);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  mb.push(head.x, head.y, head.z);
  mb.geo(g);
  mb.pop();
  // dark fragments breaking away
  const r = rng(99);
  mb.set(M.ROCK, 0x1c1410);
  for (let i = 0; i < 14; i++) {
    const d = r.range(9, 70);
    mb.push(head.x + tail.x * d + r.range(-6, 6), head.y + tail.y * d + r.range(-5, 5), head.z + tail.z * d + r.range(-6, 6), r() * TAU, r() * TAU, 0, r.range(0.5, 2.4));
    rockGeo(mb, 1, i, 0x241812);
    mb.pop();
  }
  for (const m of mb.build(S.mats, group)) S.add(m, { cast: false, refl: true, bake: false, box: S.box });

  const trans = new THREE.Group();
  S.trans.add(trans);
  const parts = new Particles(S.i, 41);
  const at = (d) => [head.x + tail.x * d, head.y + tail.y * d, head.z + tail.z * d];
  parts.emit({ pos: at(-2), vel: [tail.x * 40, tail.y * 40, tail.z * 40], count: 70, life: 0.9, size: [17, 5], type: P.FIRE, spread: 3, alpha: 0.85 });
  parts.emit({ pos: at(6), vel: [tail.x * 60, tail.y * 60, tail.z * 60], count: 90, life: 1.6, size: [9, 3], type: P.FIRE, spread: 5, alpha: 0.7 });
  parts.emit({ pos: at(8), vel: [tail.x * 55, tail.y * 55, tail.z * 55], count: 160, life: 2.2, size: [1.6, 0.5], type: P.EMBER, spread: 8, gravity: 2, alpha: 1 });
  for (let d = 30; d < 330; d += 16) {
    parts.emit({ pos: at(d), vel: [tail.x * 6, tail.y * 6, tail.z * 6], count: 9, life: 7, size: [7 + d * 0.04, 16 + d * 0.14], type: d < 90 ? P.ASH : P.SMOKE, spread: 4 + d * 0.03, alpha: d < 90 ? 0.6 : 0.4 * (1 - d / 380) });
  }
  const m = parts.build('asteroid-trail');
  trans.add(m);
  S.add(m, { trans: true, refl: false, box: S.box });
  S.animate((t) => {
    const k = -t * 0.55;
    group.position.set(tail.x * k, tail.y * k, tail.z * k);
    trans.position.copy(group.position);
  });
}

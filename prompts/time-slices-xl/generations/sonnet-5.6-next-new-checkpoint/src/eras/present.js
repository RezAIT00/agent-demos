// ───────────────────────────────────────────────────────────────────────────
// 2025. A downtown of towers on the hill and, below it, a grid of busy blocks:
// signal-timed traffic, crossings, storefronts, cafés, billboards, lobbies.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GM, OCC } from '../ground.js';
import { M, MB } from '../mesh.js';
import { AT } from '../atlas.js';
import { LEAF } from '../textures.js';
import { P } from '../particles.js';
import { groundCover } from '../flora.js';
import { archMaterials } from '../mats.js';
import { RIVER, riverDist } from '../landform.js';
import { TAU, PI, clamp, lerp, smoothstep, fbm2, mod } from '../util.js';
import { panel } from '../arch.js';
import { rocks, pebbles, flock, fleet, mover, ribbon } from './common.js';
import { sedan, suv, van, truck, bus, bike, scooter, crowd, furniture, pickWalker } from './city_kit.js';
import { hillTowers } from './towers.js';
import { hillShape } from './hill.js';
import { infrastructure, infraShape } from './infra.js';
import { outer2025, outerShape2025 } from './outer.js';

export const GX = [-300, -210, -120, -30, 60, 150, 240, 330, 420]; // north–south streets
export const GZ = [10, 100, 190, 280, 370]; // east–west streets
export const AVE = 60; // the hero avenue
export const BLVD = 100; // the boulevard
const halfX = (x) => (x === AVE ? 11 : 6.5);
const halfZ = (z) => (z === BLVD ? 12 : 6.5);
export const ROAD_Y = 3.4;
const WALK = 6;

export const dry = (g, x, z, m = 14) => riverDist(x, z).edge > m && g.height(x, z) < 7;

export default {
  label: '2025',
  baseMat: GM.GRASS,
  water: 'urban',
  terrain: { rockEdge: [0.34, 0.52] },

  shape(S) {
    const g = S.ground;
    S.hillTop = g.height(0, -420);
    S.HP = S.hillTop - 6;
    // level the shoulder, then ease its flanks to a walkable-looking 40° so they stay green
    g.edit(-430, -850, 430, -20, (x, z, h) => {
      const d = Math.hypot(x, z + 420);
      if (d <= 198) return S.HP;
      const cone = S.HP - (d - 198) * 0.86;
      return cone > h ? lerp(cone, h, smoothstep(340, 400, d)) : undefined;
    });
    // the downtown floodplain, dead level but never into the river
    g.edit(-370, -40, 490, 420, (x, z, h) => {
      const e = riverDist(x, z).edge;
      if (e < 8) return undefined;
      const k = Math.min(smoothstep(8, 22, e), smoothstep(-370, -350, x), 1 - smoothstep(470, 490, x), smoothstep(-40, -22, z), 1 - smoothstep(400, 420, z));
      return lerp(h, ROAD_Y, k);
    });
    // segments of street that exist
    S.streets = [];
    for (const z of GZ)
      for (let i = 0; i < GX.length - 1; i++) {
        const a = GX[i], b = GX[i + 1];
        if (dry(g, a, z, 20) && dry(g, b, z, 20) && dry(g, (a + b) / 2, z, 20)) S.streets.push({ axis: 'x', c: z, a, b });
      }
    for (const x of GX)
      for (let j = 0; j < GZ.length - 1; j++) {
        const a = GZ[j], b = GZ[j + 1];
        if (dry(g, x, a, 20) && dry(g, x, b, 20) && dry(g, x, (a + b) / 2, 20)) S.streets.push({ axis: 'z', c: x, a, b });
      }
    for (const s of S.streets) {
      const hw = s.axis === 'x' ? halfZ(s.c) : halfX(s.c);
      const pts = s.axis === 'x' ? [[s.a - 8, s.c], [s.b + 8, s.c]] : [[s.c, s.a - 8], [s.c, s.b + 8]];
      g.paintLine(GM.ASPHALT, pts, hw * 2 + 1.5, 1);
      g.markLine(pts, hw + 0.2, OCC.ROAD);
    }
    // blocks
    S.blocks = [];
    const has = (axis, c, a, b) => S.streets.some((s) => s.axis === axis && s.c === c && s.a <= a && s.b >= b);
    for (let i = 0; i < GX.length - 1; i++)
      for (let j = 0; j < GZ.length - 1; j++) {
        const x0 = GX[i] + halfX(GX[i]), x1 = GX[i + 1] - halfX(GX[i + 1]);
        const z0 = GZ[j] + halfZ(GZ[j]), z1 = GZ[j + 1] - halfZ(GZ[j + 1]);
        let ok = true;
        for (const x of [x0, (x0 + x1) / 2, x1]) for (const z of [z0, (z0 + z1) / 2, z1]) if (!dry(g, x, z, 10)) ok = false;
        if (!ok) continue;
        const n = has('x', GZ[j], GX[i], GX[i + 1]), s = has('x', GZ[j + 1], GX[i], GX[i + 1]);
        const w = has('z', GX[i], GZ[j], GZ[j + 1]), e = has('z', GX[i + 1], GZ[j], GZ[j + 1]);
        if (!(n || s || w || e)) continue;
        S.blocks.push({ i, j, x0, x1, z0, z1, streets: { n, s, w, e } });
      }
    // north and south fringe blocks
    for (let i = 0; i < GX.length - 1; i++) {
      const x0 = GX[i] + halfX(GX[i]), x1 = GX[i + 1] - halfX(GX[i + 1]);
      if (dry(g, x0, -26, 10) && dry(g, x1, -26, 10) && GX[i] >= -120) S.blocks.push({ i, j: -1, x0, x1, z0: -32, z1: GZ[0] - 6.5, streets: { s: true } });
    }
    for (const b of S.blocks) g.markRect((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, (b.x1 - b.x0) / 2 - 0.8, (b.z1 - b.z0) / 2 - 0.8, 0, OCC.PLAZA);
    infraShape(S);
    // hill plaza and ring road
    g.paintFn(GM.PAVING, (x, z) => 1 - smoothstep(150, 158, Math.hypot(x, z + 420)));
    g.paintFn(GM.LAWN, (x, z) => smoothstep(150, 158, Math.hypot(x, z + 420)) * (1 - smoothstep(206, 214, Math.hypot(x, z + 420))));
    const ring = [];
    for (let k = 0; k <= 48; k++) ring.push([Math.cos((k / 48) * TAU) * 176, -420 + Math.sin((k / 48) * TAU) * 176]);
    g.paintLine(GM.ASPHALT, ring, 11, 1);
    g.markLine(ring, 6, OCC.ROAD);
    S.ringRoad = ring;
    const WAY = [[-215, 8], [-262, -86], [-226, -184], [-122, -216], [4, -196], [96, -232], [112, -268]];
    S.way = g.gradeAlong(WAY, 5.5, 12, 7);
    g.paintLine(GM.ASPHALT, WAY, 10, 1);
    g.markLine(WAY, 6, OCC.ROAD);
    S.wayPts = WAY;
    // parkland on the hill flanks and along the river
    g.paintFn(GM.FOREST, (x, z) => {
      const d = Math.hypot(x, z + 420);
      return d > 225 && d < 420 && fbm2(x / 55, z / 55, 3) > 0.05 ? 0.7 : 0;
    });
    hillShape(S);
    outerShape2025(S);
  },

  build(S) {
    const g = S.ground;
    const r = S.rand;
    const F = S.flora;
    F.define('street', 'broad', { h: 5.8, leaf: 0x87984e });
    F.define('lime', 'broad', { h: 9, leaf: 0x7f9248 });
    F.define('oak', 'broad', { h: 13, leaf: 0x768a3e });
    F.define('willow', 'willow', { h: 9, leaf: 0xaac060 });
    F.define('pine', 'conifer', { h: 12, leaf: 0x6a8c48 });
    F.define('column', 'cypress', { h: 9, leaf: 0x84a050 });
    F.define('shrub', 'shrub', { h: 1.1, leaf: 0x74983c });
    F.define('bloom', 'flowers', { h: 0.4, leaf: 0xe86a8a }, { band: 'small' });
    F.define('grass', 'clump', { h: 0.5, cell: LEAF.GRASS, leaf: 0xa8c060, aspect: 0.9, spread: 0.45 }, { cast: false });
    F.define('reed', 'clump', { h: 1.7, cell: LEAF.REED, leaf: 0xb0b470, aspect: 0.5, spread: 0.8 }, { band: 'mid' });

    const P_ = crowd(S);
    const K = furniture(S);
    // glazing you can see through (lobbies, hero floors, skybridges)
    const glass = new MB(192);
    const C = { P: P_, K, glass, shopI: 0 };

    streets(S, C);
    blocks(S, C);
    traffic(S, C);
    streetPeople(S, C);
    hillTowers(S, C);
    infrastructure(S, C);
    birds(S);

    for (const mesh of glass.build(archMaterials(S.i, 'static', { camLocal: S.camLocal, seeThrough: true, key: 'see' }), S.trans)) {
      S.add(mesh, { trans: true, refl: false, cast: false, box: mesh.userData.box, max: mesh.userData.range > 0 ? mesh.userData.range : Infinity });
    }

    const mask = OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.KEEP | OCC.PLAZA | OCC.FIELD;
    const city = (x, z) => x > -370 && x < 490 && z > -45 && z < 410;
    F.scatter('oak', 1500, (x, z) => {
      if (city(x, z)) return 0.05;
      const d = Math.hypot(x, z + 420);
      if (d > 212 && d < 430) return fbm2(x / 55, z / 55, 3) > 0.02 ? 0.9 : 0.05;
      return fbm2(x / 150 - 3, z / 150 + 1, 3) > 0.12 ? 0.7 : 0.015;
    }, { mask, min: 0.6, max: 1.1 });
    F.scatter('pine', 500, (x, z) => { const d = Math.hypot(x, z + 420); return d > 230 && d < 440 ? 0.5 : 0.01; }, { mask, min: 0.6, max: 1.0 });
    F.scatter('lime', 500, (x, z) => { const e = riverDist(x, z).edge; return e > 8 && e < 60 && x > -400 && x < 520 ? 0.35 : 0.02; }, { mask, min: 0.7, max: 1.0, tries: 40 });
    F.scatter('willow', 120, (x, z) => { const e = riverDist(x, z).edge; return e > 1 && e < 9 ? 0.5 : 0; }, { mask, min: 0.7, max: 1.0, tries: 80 });
    F.scatter('shrub', 2200, (x, z) => (city(x, z) ? 0.05 : 0.45), { mask });
    F.scatter('reed', 700, (x, z) => { const e = riverDist(x, z).edge; return e > -2 && e < 2 && !city(x, z) ? 0.6 : 0; }, { mask: OCC.KEEP | OCC.BUILD, tries: 140 });
    F.scatter('grass', 4500, (x, z) => (city(x, z) || !g.freeRect(x, z, 1.4, 1.4, 0, OCC.ROAD) ? 0 : 0.6), { mask, min: 0.6, max: 1.2 });
    // woods out toward the rim
    const woods = (x, z) => (Math.hypot(x, z) > 560 && fbm2(x / 90 + 11, z / 90 - 5, 3) > 0.08 ? 0.9 : 0);
    F.scatter('oak', 1300, woods, { mask, min: 0.6, max: 1.05, tries: 14 });
    F.scatter('pine', 600, woods, { mask, min: 0.6, max: 1.0, tries: 14 });
    F.scatter('shrub', 900, woods, { mask, min: 0.8, max: 1.8, tries: 14 });
    rocks(S, 'stone', 0x8a8278).scatter(300, (x, z) => (g.height(x, z) > 40 && Math.hypot(x, z + 420) > 220 ? 0.6 : 0.02), { min: 0.3, max: 1.4, sink: 0.2, mask });
    pebbles(S, 'pebble', 0x7a746a).scatter(900, (x, z) => { const e = riverDist(x, z).edge; return e > -1 && e < 5 ? 1 : 0; }, { mask: OCC.KEEP | OCC.BUILD | OCC.PLAZA, tries: 20 });
    groundCover(
      S,
      [
        { cell: LEAF.GRASS, width: 0.5, height: 0.28, color: 0x98b050, sway: 1.0 },
        { cell: LEAF.GRASS, width: 0.45, height: 0.36, color: 0xb0b464, sway: 1.0 },
        { cell: LEAF.FLOWER, width: 0.4, height: 0.24, color: 0xe8d070, sway: 0.8 },
      ],
      (x, z) => {
        // the cover map is coarse: keep a margin off carriageways and walls
        if (!g.freeRect(x, z, 3.6, 3.6, 0, OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.PLAZA | OCC.FIELD)) return null;
        if (riverDist(x, z).edge < 2) return null;
        if (Math.hypot(x, z + 420) < 156) return null;
        const n = fbm2(x / 23, z / 23 + 4, 3);
        return [clamp(0.5 + n * 1.2, 0.05, 0.85), n > 0.14 ? 1 : n < -0.2 ? 2 : 0, 0.5 + n, 0.5];
      },
    );
    // farms, sports park, retail park and coach park beyond the grid
    outer2025(S, C);
  },
};

// ── road surfaces, markings, crossings, signals ───────────────────────────
function streets(S, C) {
  const mb = S.mb;
  const g = S.ground;
  const flatRect = (x0, z0, x1, z1, y) => mb.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]);
  for (const s of S.streets) {
    const hw = s.axis === 'x' ? halfZ(s.c) : halfX(s.c);
    const lanes = hw > 11.5 ? 6 : hw > 10 ? 4 : 2;
    const cross0 = s.axis === 'x' ? halfX(s.a) : halfZ(s.a);
    const cross1 = s.axis === 'x' ? halfX(s.b) : halfZ(s.b);
    const a = s.a + cross0 + 4.6, b = s.b - cross1 - 4.6;
    if (b > a) {
      const pts = s.axis === 'x' ? [[a, s.c], [b, s.c]] : [[s.c, a], [s.c, b]];
      ribbon(S, pts, lanes * 3.5 + 0.6, M.ROAD, 0x2c2c30, { lift: 0.025, p1: lanes, detail: 1, step: 8 });
    }
    mb.detail(1);
    // bike lanes and kerb-side parking bays on the wide streets
    if (lanes >= 4) {
      const off = (lanes * 3.5) / 2 + 0.95;
      for (const side of [-1, 1]) {
        mb.set(M.PLAIN, 0x1f7a52);
        if (s.axis === 'x') flatRect(a, s.c + side * off - 0.65, b, s.c + side * off + 0.65, ROAD_Y + 0.035);
        else flatRect(s.c + side * off - 0.65, a, s.c + side * off + 0.65, b, ROAD_Y + 0.035);
        mb.set(M.PLAIN, 0xd8d8d4);
        const edge = side * (off - 0.72);
        if (s.axis === 'x') flatRect(a, s.c + edge - 0.07, b, s.c + edge + 0.07, ROAD_Y + 0.04);
        else flatRect(s.c + edge - 0.07, a, s.c + edge + 0.07, b, ROAD_Y + 0.04);
        // cycle symbols
        mb.detail(2);
        for (let u = a + 8; u < b - 4; u += 22) {
          const [cx, cz] = s.axis === 'x' ? [u, s.c + side * off] : [s.c + side * off, u];
          for (const d of [-0.45, 0.45]) {
            for (let k = 0; k < 8; k++) {
              const t0 = (k / 8) * TAU, t1 = ((k + 1) / 8) * TAU;
              const q = (t) => (s.axis === 'x' ? [cx + d + Math.cos(t) * 0.3, ROAD_Y + 0.045, cz + Math.sin(t) * 0.3] : [cx + Math.cos(t) * 0.3, ROAD_Y + 0.045, cz + d + Math.sin(t) * 0.3]);
              mb.beam(q(t0), q(t1), 0.05, 0.05);
            }
          }
        }
        mb.detail(1);
      }
    }
    // zebra crossings and stop lines at both ends
    for (const [end, dir, cross] of [[s.a, 1, cross0], [s.b, -1, cross1]]) {
      const u0 = end + dir * (cross + 0.7);
      mb.set(M.PLAIN, 0xdcdcd6);
      for (let v = -hw + 0.5; v <= hw - 0.5; v += 1.25) {
        if (s.axis === 'x') flatRect(Math.min(u0, u0 + dir * 3), s.c + v - 0.3, Math.max(u0, u0 + dir * 3), s.c + v + 0.3, ROAD_Y + 0.045);
        else flatRect(s.c + v - 0.3, Math.min(u0, u0 + dir * 3), s.c + v + 0.3, Math.max(u0, u0 + dir * 3), ROAD_Y + 0.045);
      }
      // stop line across the lanes that arrive here (right-hand traffic)
      const u1 = end + dir * (cross + 4.2);
      const side = s.axis === 'x' ? -dir : dir;
      if (s.axis === 'x') flatRect(u1 - 0.18, s.c + Math.min(0, side * (hw - 0.4)), u1 + 0.18, s.c + Math.max(0, side * (hw - 0.4)), ROAD_Y + 0.047);
      else flatRect(s.c + Math.min(0, side * (hw - 0.4)), u1 - 0.18, s.c + Math.max(0, side * (hw - 0.4)), u1 + 0.18, ROAD_Y + 0.047);
    }
    mb.detail(0);
  }
  // signal posts at every junction
  const joins = new Map();
  for (const s of S.streets) for (const e of [s.a, s.b]) {
    const x = s.axis === 'x' ? e : s.c, z = s.axis === 'x' ? s.c : e;
    const k = `${x},${z}`;
    const j = joins.get(k) || { x, z, n: 0, ax: false, az: false };
    j.n++;
    j[s.axis === 'x' ? 'ax' : 'az'] = true;
    joins.set(k, j);
  }
  S.joins = [...joins.values()].filter((j) => j.ax && j.az && j.n >= 2);
  for (const j of S.joins) {
    const hx = halfX(j.x), hz = halfZ(j.z);
    for (const [sx, sz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const x = j.x + sx * (hx + 0.8), z = j.z + sz * (hz + 0.8);
      // each corner post reaches out over one of the two roads
      const alongX = sx * sz > 0; // arm reaches along x (over the n–s road)
      mb.detail(1);
      mb.set(M.STEEL, 0x30363c);
      mb.cyl(x, ROAD_Y, z, 0.17, 0.13, 6.4, 9, true, true);
      const armL = (alongX ? hx : hz) * 0.9;
      const ex = alongX ? x - sx * armL : x, ez = alongX ? z : z - sz * armL;
      mb.beam([x, ROAD_Y + 6.2, z], [ex, ROAD_Y + 6.3, ez], 0.13);
      // the head faces the traffic of the road it hangs over
      const phase = alongX ? 128 : 0;
      const face = alongX ? [0, sz] : [sx, 0];
      for (const [px, pz, py] of [[ex, ez, 5.3], [alongX ? x - sx * armL * 0.5 : x, alongX ? z : z - sz * armL * 0.5, 5.3], [x, z, 3.6]]) {
        mb.set(M.PLAIN, 0x141618);
        mb.box(px, ROAD_Y + py, pz, alongX ? 0.36 : 0.3, 1.0, alongX ? 0.3 : 0.36);
        const fx = px + face[0] * 0.17, fz = pz + face[1] * 0.17;
        for (const [k, color, mode] of [[0.78, 0xff1808, 4], [0.48, 0xffb000, 5], [0.18, 0x10ff70, 6]]) {
          mb.set(M.EMIT, color, mode, phase, 2.6);
          mb.box(fx, ROAD_Y + py + k - 0.1, fz, face[0] ? 0.05 : 0.2, 0.2, face[1] ? 0.05 : 0.2);
        }
      }
      // pedestrian figures
      mb.detail(2);
      mb.set(M.PLAIN, 0x141618);
      mb.box(x - face[0] * 0.2, ROAD_Y + 2.5, z - face[1] * 0.2, 0.3, 0.5, 0.3);
      mb.set(M.EMIT, 0x40ffd0, 7, alongX ? 0 : 128, 1.8);
      mb.box(x - face[0] * 0.36, ROAD_Y + 2.62, z - face[1] * 0.36, face[0] ? 0.03 : 0.18, 0.26, face[1] ? 0.03 : 0.18);
      // street name blade
      mb.set(M.PLAIN, 0x0c5c34);
      mb.box(x, ROAD_Y + 6.5, z, alongX ? 1.4 : 0.05, 0.26, alongX ? 0.05 : 1.4);
      mb.detail(0);
    }
  }
}

// ── blocks ────────────────────────────────────────────────────────────────
// A window as one shaded quad on a wall facing +z in the local frame.
function win(mb, u, v, w, h, z, color, cols, rows, seed, lit) {
  mb.set(M.WINDOW, color, cols * 16 + rows, seed, lit);
  mb.quad([u - w / 2, v, z], [u + w / 2, v, z], [u + w / 2, v + h, z], [u - w / 2, v + h, z], [[0, 0], [1, 0], [1, 1], [0, 1]]);
}

// run fn(length) in a frame sitting on one face of a rectangle: +z outward, u along the face
function face(mb, x0, z0, x1, z1, side, fn) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const w = x1 - x0, d = z1 - z0;
  if (side === 's') mb.push(cx, 0, z1, 0);
  else if (side === 'n') mb.push(cx, 0, z0, PI);
  else if (side === 'e') mb.push(x1, 0, cz, PI / 2);
  else mb.push(x0, 0, cz, -PI / 2);
  fn(side === 's' || side === 'n' ? w : d);
  mb.pop();
}
// world position of local (u, v) on a face
function facePos(x0, z0, x1, z1, side, u, out) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (side === 's') return [cx + u, z1 + out];
  if (side === 'n') return [cx - u, z0 - out];
  if (side === 'e') return [x1 + out, cz - u];
  return [x0 - out, cz + u];
}
const faceYaw = { s: -PI / 2, n: PI / 2, e: 0, w: PI }; // facing outward from the wall

// ground floor of shops: recessed, lit, furnished, with signs and awnings
function storefront(S, C, x0, z0, x1, z1, side, { cafe = false, y = ROAD_Y + 0.15 } = {}) {
  const mb = S.mb;
  const r = S.rand;
  const P_ = C.P;
  const D = 3.4;
  face(mb, x0, z0, x1, z1, side, (L) => {
    const n = Math.max(1, Math.round(L / 6.4));
    const bw = L / n;
    for (let i = 0; i < n; i++) {
      const u = -L / 2 + (i + 0.5) * bw;
      const shop = C.shopI++ % 16;
      const lobby = r() < 0.12;
      const accent = r.pick([0x1c2228, 0x2c1c14, 0x14303a, 0xd8d4cc, 0x3a1418, 0x283424]);
      // pillars
      mb.detail(1);
      mb.set(M.CONCRETE, 0xb0aaa0);
      mb.box(u - bw / 2 + 0.2, y, -0.2, 0.4, 4.4, 0.4);
      // sign band
      mb.set(M.PAINT, accent);
      mb.box(u, y + 3.25, -0.12, bw - 0.4, 1.15, 0.24);
      const uv = AT.shop(shop);
      mb.set(M.ATLAS, 0xffffff, r() < 0.75 ? 105 : 40, 10);
      panel(mb, u, y + 3.4, Math.min(4.6, bw - 1.2), 0.85, 0.02, [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
      // interior: floor, back wall, ceiling light
      mb.detail(2);
      mb.set(M.CONCRETE, lobby ? 0xc8c0b0 : 0x6a5a4a);
      mb.box(u, y - 0.12, -D / 2 - 0.2, bw - 0.4, 0.14, D);
      const wallC = r.pick([0xd8c8a8, 0x8a5a44, 0x2c4450, 0xe8e4dc, 0x7a2c34, 0x405840]);
      mb.set(M.PLASTER, wallC);
      mb.box(u, y, -D - 0.2, bw - 0.4, 3.3, 0.2);
      mb.set(M.PLASTER, 0xc8c0b4);
      mb.box(u - bw / 2 + 0.25, y, -D / 2 - 0.2, 0.1, 3.3, D);
      mb.set(M.EMIT, 0xfff0d8, 0, 0, r.range(0.5, 1.0));
      mb.box(u, y + 3.18, -1.2, bw - 1.6, 0.06, 0.3);
      mb.box(u, y + 3.18, -2.6, bw - 1.6, 0.06, 0.3);
      mb.set(M.EMIT, wallC, 0, 0, 0.12);
      mb.box(u, y + 0.1, -D - 0.08, bw - 0.5, 3.1, 0.03);
      // fittings by trade
      if (!lobby) {
        mb.set(M.TIMBER, 0x5a4030);
        mb.box(u + bw * 0.18, y, -2.5, 1.9, 1.05, 0.7);
        for (let k = 0; k < 3; k++) {
          mb.set(M.TIMBER, 0x8a6a48);
          mb.box(u - bw * 0.18, y + 0.8 + k * 0.7, -D + 0.05, bw * 0.45, 0.06, 0.34);
          mb.detail(3);
          for (let m = 0; m < 8; m++) {
            mb.set(M.PAINT, r.pick([0xc83428, 0x2c6ab0, 0xe8c030, 0x3a8a4a, 0xe8e4dc, 0x8a3c8a, 0xd86a20]));
            mb.box(u - bw * 0.38 + m * bw * 0.056, y + 0.86 + k * 0.7, -D + 0.1, bw * 0.035, r.range(0.18, 0.42), 0.2);
          }
          mb.detail(2);
        }
        // window display
        mb.set(M.PAINT, 0xe8e4dc);
        mb.box(u - bw * 0.25, y, -0.9, bw * 0.34, 0.45, 0.8);
        mb.detail(3);
        for (let m = 0; m < 4; m++) {
          mb.set(M.PAINT, r.pick([0xc83428, 0x2c6ab0, 0xe8c030, 0x3a8a4a, 0x1c1c20]));
          mb.cyl(u - bw * 0.39 + m * bw * 0.09, y + 0.45, -0.9, 0.12, 0.09, r.range(0.25, 0.6), 8, true, true);
        }
        mb.detail(2);
      } else {
        mb.set(M.MARBLE, 0xd8d4cc);
        mb.box(u, y, -2.7, 2.4, 1.1, 0.6);
        mb.set(M.LEAFY, 0x3c6a28);
        mb.ellipsoid(u + bw * 0.3, y + 1.0, -2.8, 0.4, 0.7, 0.4, 7, 5);
      }
      // shopfront frame: mullions, transom, door
      mb.set(M.IRON, 0x1c2024);
      for (const du of [-bw / 2 + 0.45, -bw * 0.12, bw * 0.12, bw / 2 - 0.05]) mb.box(u + du, y, -0.22, 0.08, 3.25, 0.08);
      mb.box(u, y + 2.45, -0.22, bw - 0.4, 0.07, 0.07);
      mb.box(u - bw * 0.31, y, -0.22, bw * 0.36, 0.28, 0.1);
      mb.box(u + bw * 0.31, y, -0.22, bw * 0.36, 0.28, 0.1);
      mb.set(M.CHROME, 0xc8ccd0);
      mb.box(u + 0.1, y + 0.9, -0.14, 0.04, 0.5, 0.04);
      mb.box(u - 0.1, y + 0.9, -0.14, 0.04, 0.5, 0.04);
      // awning
      if (r() < 0.42) {
        const col = r.pick([0x8a2018, 0x1c5c40, 0x1c3c74, 0x2c2c30, 0xc87818]);
        mb.set(r() < 0.5 ? M.STRIPE : M.FABRIC, col);
        mb.sheet([u - bw / 2 + 0.35, y + 2.55, 1.35], [u + bw / 2 - 0.35, y + 2.55, 1.35], [u + bw / 2 - 0.35, y + 3.2, 0], [u - bw / 2 + 0.35, y + 3.2, 0], [[0, 0], [bw, 0], [bw, 1.4], [0, 1.4]]);
        mb.set(M.IRON, 0x1c2024);
        for (const du of [-bw / 2 + 0.4, bw / 2 - 0.4]) mb.beam([u + du, y + 2.55, 1.32], [u + du, y + 2.3, 0], 0.03);
      }
      // blade sign
      if (r() < 0.3) {
        mb.set(M.PLAIN, 0x181a1e);
        mb.box(u + bw / 2 - 0.25, y + 3.0, 0.55, 0.12, 0.85, 0.9);
        mb.set(M.EMIT, r.pick([0xff3860, 0x30d8ff, 0xffd030, 0x60ff80, 0xff7820]), 0, 0, 1.1);
        for (const s of [-0.075, 0.075]) mb.box(u + bw / 2 - 0.25 + s, y + 3.15, 0.55, 0.02, 0.55, 0.6);
      }
      mb.detail(0);
      // people inside and at the window
      if (r() < 0.5) {
        const [px, pz] = facePos(x0, z0, x1, z1, side, u + r.range(-bw * 0.3, bw * 0.3), -r.range(1.2, 2.2));
        (r() < 0.5 ? P_.stand : P_.talk).place(px, pz, r() * TAU, 1, y);
      }
      if (r() < 0.14) {
        const [px, pz] = facePos(x0, z0, x1, z1, side, u + r.range(-2, 2), 1.0);
        P_.phone.place(px, pz, faceYaw[side] + r.range(-0.6, 0.6), 1, y);
      }
      // tables on the pavement
      if (cafe && r() < 0.55) {
        for (const du of [-1.4, 1.4]) {
          const [px, pz] = facePos(x0, z0, x1, z1, side, u + du, 2.3);
          const yaw = side === 's' || side === 'n' ? 0 : PI / 2;
          C.K.cafe.add(px, pz, 1, yaw, y);
          const dx = Math.cos(yaw) * 0.72, dz = -Math.sin(yaw) * 0.72;
          for (const s of [-1, 1]) if (r() < 0.72) (r() < 0.6 ? P_.sit : P_.sitB).place(px + dx * s, pz + dz * s, Math.atan2(dz * s, -dx * s), 1, y);
          if (r() < 0.5) r.pick(C.K.umbrellas).add(px, pz, 1, r() * TAU, y);
        }
        const [px, pz] = facePos(x0, z0, x1, z1, side, u, 3.05);
        C.K.planter.add(px, pz, 1, side === 's' || side === 'n' ? 0 : PI / 2, y);
        if (r() < 0.4) {
          const [wx, wz] = facePos(x0, z0, x1, z1, side, u + r.range(-1, 1), 1.4);
          P_.foreman.place(wx, wz, faceYaw[side], 1, y);
        }
      }
    }
  });
}

function rooftop(S, C, x0, z0, x1, z1, H, kind) {
  const mb = S.mb;
  const r = S.rand;
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  mb.set(M.CONCRETE, 0x6c6a66);
  mb.box(cx, H - 0.25, cz, w, 0.3, d);
  mb.set(M.CONCRETE, 0xb4b0a8);
  mb.detail(1);
  mb.box(cx, H, z0 + 0.15, w, 1.0, 0.3);
  mb.box(cx, H, z1 - 0.15, w, 1.0, 0.3);
  mb.box(x0 + 0.15, H, cz, 0.3, 1.0, d - 0.6);
  mb.box(x1 - 0.15, H, cz, 0.3, 1.0, d - 0.6);
  // stair and lift penthouse
  const px = cx + r.range(-w * 0.2, w * 0.2), pz = cz + r.range(-d * 0.2, d * 0.2);
  mb.box(px, H, pz, 5, 3.0, 4);
  mb.set(M.PLAIN, 0x24282c);
  mb.box(px + 2.52, H, pz, 0.04, 2.1, 0.9);
  mb.set(M.EMIT, 0xff2010, 2, r.int(0, 255), 2.2);
  mb.box(px, H + 3.1, pz, 0.22, 0.22, 0.22);
  mb.detail(2);
  // air handlers with fans
  for (let k = 0; k < r.int(3, 9); k++) {
    const x = r.range(x0 + 2.2, x1 - 2.2), z = r.range(z0 + 2.2, z1 - 2.2);
    if (Math.abs(x - px) < 4 && Math.abs(z - pz) < 3.5) continue;
    mb.set(M.CORRUGATED, 0xb8bcc0);
    mb.box(x, H, z, 2.2, 1.0, 1.5);
    mb.set(M.PLAIN, 0x1c2024);
    mb.cyl(x - 0.5, H + 1.0, z, 0.45, 0.45, 0.12, 12, true, false);
    mb.cyl(x + 0.5, H + 1.0, z, 0.45, 0.45, 0.12, 12, true, false);
    mb.set(M.STEEL, 0x8a9096);
    for (const dx of [-0.5, 0.5]) { mb.box(x + dx, H + 1.12, z, 0.86, 0.03, 0.06); mb.box(x + dx, H + 1.12, z, 0.06, 0.03, 0.86); }
    mb.tube([[x + 1.1, H + 0.5, z], [x + 1.7, H + 0.5, z], [x + 1.7, H + 0.05, z]], 0.22, 7, false);
  }
  if (kind === 'solar' || (kind !== 'pool' && r() < 0.25)) {
    for (let x = x0 + 2.5; x < x1 - 2.5; x += 3.4)
      for (let z = z0 + 2; z < z1 - 3; z += 3.2) {
        if (Math.abs(x - px) < 4.5 && Math.abs(z - pz) < 4) continue;
        mb.set(M.SOLAR, 0x12204a);
        mb.sheet([x - 1.5, H + 0.4, z + 1.6], [x + 1.5, H + 0.4, z + 1.6], [x + 1.5, H + 1.25, z], [x - 1.5, H + 1.25, z], [[0, 0], [3, 0], [3, 1.8], [0, 1.8]]);
        mb.set(M.STEEL, 0x6a7076);
        mb.box(x - 1.3, H, z + 0.3, 0.07, 1.1, 0.07);
        mb.box(x + 1.3, H, z + 0.3, 0.07, 1.1, 0.07);
      }
  } else if (kind === 'garden') {
    mb.set(M.TIMBER, 0x8a6440);
    mb.box(cx, H + 0.02, cz + d * 0.22, w * 0.7, 0.1, d * 0.4);
    for (let k = 0; k < 14; k++) {
      const x = r.range(x0 + 1.5, x1 - 1.5), z = r.range(cz + 0.5, z1 - 1.2);
      C.K.planter.add(x, z, r.range(0.9, 1.2), r() * PI, H);
    }
    for (let k = 0; k < 4; k++) S.flora.add('column', r.range(x0 + 2, x1 - 2), z0 + 1.5, 0.45, 0, H);
    for (let k = 0; k < 7; k++) (r() < 0.5 ? C.P.talk : C.P.stand).place(r.range(x0 + 2, x1 - 2), r.range(cz + 1, z1 - 2), r() * TAU, 1, H + 0.1);
    for (let k = 0; k < 3; k++) C.K.cafe.add(r.range(x0 + 3, x1 - 3), r.range(cz + 1.5, z1 - 2.5), 1, r() * PI, H + 0.1);
  } else if (kind === 'tank') {
    const x = x0 + 4, z = z0 + 4;
    mb.set(M.IRON, 0x30282a);
    for (const dx of [-1.4, 1.4]) for (const dz of [-1.4, 1.4]) mb.beam([x + dx, H, z + dz], [x + dx * 0.9, H + 3, z + dz * 0.9], 0.18);
    mb.set(M.TIMBER, 0x7a5030);
    mb.cyl(x, H + 3, z, 2.0, 1.9, 3.4, 16, true, true);
    mb.set(M.SLATE, 0x3c3c40);
    mb.cone(x, H + 6.4, z, 2.2, 1.1, 16);
    mb.set(M.IRON, 0x30282a);
    for (const yy of [3.4, 4.5, 5.6]) mb.cyl(x, H + yy, z, 2.02, 2.02, 0.12, 16, false, true);
  }
  mb.detail(1);
  if (r() < 0.3) {
    mb.set(M.STEEL, 0xb0b4b8);
    const x = x1 - 3, z = z0 + 3;
    mb.cyl(x, H, z, 0.12, 0.04, r.range(6, 12), 6, true, true);
    for (let k = 1; k < 4; k++) mb.box(x, H + k * 1.7, z, 1.3 - k * 0.25, 0.05, 0.05);
    S.glints.emit({ pos: [x, H + 12, z], vel: [0, 0, 0], count: 1, life: 2, size: [0.7, 0.7], type: P.GLINT, spread: 0, alpha: 0.9 });
  }
  mb.detail(0);
}

// one building on a rectangle; sides = which faces front a street
function building(S, C, x0, z0, x1, z1, H, type, sides, opts = {}) {
  const mb = S.mb;
  const r = S.rand;
  const y = ROAD_Y + 0.15;
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const g0 = y + 4.4; // top of the ground floor
  // the ground floor core, set back behind the shopfronts
  const inset = (k) => (sides[k] ? 3.6 : 0);
  mb.set(M.CONCRETE, 0x8a847c);
  mb.box((x0 + inset('w') + x1 - inset('e')) / 2, y - 0.2, (z0 + inset('n') + z1 - inset('s')) / 2, w - inset('w') - inset('e'), 4.6, d - inset('n') - inset('s'));
  for (const k of ['n', 's', 'e', 'w']) {
    if (sides[k]) storefront(S, C, x0, z0, x1, z1, k, { cafe: opts.cafe && (k === 's' || k === 'e' || k === 'w') });
    else face(mb, x0, z0, x1, z1, k, (L) => {
      mb.detail(2);
      for (let u = -L / 2 + 2.5; u < L / 2 - 1.5; u += 5) win(mb, u, y + 1.2, 2.2, 1.8, 0.02, 0x2a2c30, 3, 2, r.int(0, 255), 0.2);
      mb.set(M.IRON, 0x2c3034);
      mb.box(-L / 2 + 1.2, y, 0.05, 1.2, 2.4, 0.08);
      mb.detail(0);
    });
  }
  // corner columns carry the mass above
  mb.set(M.CONCRETE, 0xb0aaa0);
  for (const [a, b] of [[x0 + 0.3, z0 + 0.3], [x1 - 0.3, z0 + 0.3], [x0 + 0.3, z1 - 0.3], [x1 - 0.3, z1 - 0.3]]) mb.box(a, y - 0.2, b, 0.6, 4.6, 0.6);
  mb.set(M.CONCRETE, 0x9a948a);
  mb.box(cx, g0, cz, w + 0.3, 0.45, d + 0.3);
  const base = g0 + 0.45;
  const seed = r.int(0, 255);
  const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  if (type === 'office') {
    const style = opts.style ?? r.pick([0, 1, 2, 3, 4]);
    const tint = r.pick([0x8fb6c8, 0x9cc0b4, 0xc8b898, 0x6a8cb0, 0xb8c4cc, 0x7aa8a0]);
    mb.set(M.CURTAIN, tint, style, seed);
    mb.walls(pts, base, H);
    mb.detail(2);
    mb.set(M.STEEL, 0x8a9096);
    for (let yy = base + 3.9; yy < H - 1; yy += 3.9 * (opts.fins ? 1 : 3)) {
      mb.box(cx, yy - 0.06, z0 - 0.12, w + 0.3, 0.12, 0.24);
      mb.box(cx, yy - 0.06, z1 + 0.12, w + 0.3, 0.12, 0.24);
      mb.box(x0 - 0.12, yy - 0.06, cz, 0.24, 0.12, d);
      mb.box(x1 + 0.12, yy - 0.06, cz, 0.24, 0.12, d);
    }
    mb.detail(0);
    rooftop(S, C, x0, z0, x1, z1, H, r.pick(['plant', 'solar', 'garden', 'plant']));
  } else if (type === 'resi') {
    mb.set(M.CURTAIN, r.pick([0xd8d0c0, 0xc8b8a0, 0xb8c8c8]), 5, seed);
    mb.walls(pts, base, H);
    const bays = r.int(0, 1);
    for (const k of ['n', 's', 'e', 'w']) {
      if ((k === 'n' || k === 's') !== (bays === 0)) continue;
      face(mb, x0, z0, x1, z1, k, (L) => {
        for (let f = 0; base + f * 3.25 + 3.25 < H - 1; f++) {
          const yy = base + f * 3.25;
          for (let u = -L / 2 + 3.2; u < L / 2 - 2; u += 6.2) {
            mb.detail(1);
            mb.set(M.CONCRETE, 0xd8d4cc);
            mb.box(u, yy - 0.12, 0.65, 3.8, 0.14, 1.3);
            mb.detail(2);
            mb.set(M.DARKGLASS, 0x2c4450, 0, 0, 0.08);
            mb.box(u, yy + 0.02, 1.27, 3.8, 0.95, 0.04);
            mb.set(M.STEEL, 0x9aa0a6);
            mb.box(u, yy + 0.98, 1.27, 3.82, 0.05, 0.07);
            for (const s of [-1.88, 1.88]) mb.box(u + s, yy + 0.02, 0.65, 0.05, 1.0, 1.28);
            mb.detail(3);
            if (r() < 0.45) { mb.set(M.LEAFY, 0x3c6a28); mb.ellipsoid(u + r.range(-1.4, 1.4), yy + 0.4, 0.9, 0.26, 0.38, 0.26, 6, 4); }
            if (r() < 0.25) { mb.set(M.PAINT, r.pick([0xe8e4dc, 0xc83428, 0x2c6ab0])); mb.box(u + r.range(-1, 1), yy, 0.55, 0.5, 0.45, 0.5); }
            if (r() < 0.06) { const [px, pz] = facePos(x0, z0, x1, z1, k, u + r.range(-1, 1), 0.8); C.P.stand.place(px, pz, faceYaw[k], 1, yy + 0.02); }
          }
        }
        mb.detail(0);
      });
    }
    rooftop(S, C, x0, z0, x1, z1, H, r.pick(['garden', 'solar', 'plant']));
  } else {
    // masonry: brick lofts and stone blocks with punched windows
    const brick = type === 'brick';
    const col = brick ? r.pick([0x8c4a34, 0x7a3c2c, 0xa8664a, 0x6e4238]) : r.pick([0xc8b898, 0xd8ccb0, 0xa8a498, 0xe0d8c8]);
    mb.set(brick ? M.BRICK : M.ASHLAR, col);
    mb.box(cx, base, cz, w, H - base, d);
    const frame = brick ? 0xd8d0c0 : 0x3a3c40;
    for (const k of ['n', 's', 'e', 'w']) {
      face(mb, x0, z0, x1, z1, k, (L) => {
        const n = Math.max(1, Math.floor((L - 1.6) / (brick ? 2.7 : 2.4)));
        const bw = (L - 1.6) / n;
        for (let f = 0; base + f * 3.4 + 2.8 < H - 0.4; f++) {
          const yy = base + f * 3.4;
          mb.detail(1);
          for (let i = 0; i < n; i++) {
            const u = -L / 2 + 0.8 + (i + 0.5) * bw;
            win(mb, u, yy + 0.7, Math.min(1.5, bw - 0.8), 2.05, 0.03, frame, 2, 3, r.int(0, 255), 0.3);
            mb.detail(3);
            mb.set(M.ASHLAR, 0xd8d0c0);
            mb.box(u, yy + 0.56, 0.09, Math.min(1.5, bw - 0.8) + 0.25, 0.13, 0.18);
            mb.box(u, yy + 2.77, 0.07, Math.min(1.5, bw - 0.8) + 0.2, 0.2, 0.13);
            if (r() < 0.1) { mb.set(M.CORRUGATED, 0xc8ccd0); mb.box(u, yy + 0.72, 0.18, 0.7, 0.42, 0.34); }
            mb.detail(1);
          }
          if (f % 4 === 3) { mb.detail(2); mb.set(M.ASHLAR, 0xd0c4a8); mb.box(0, yy + 3.2, 0.14, L + 0.2, 0.22, 0.28); mb.detail(1); }
        }
        // cornice
        mb.set(M.ASHLAR, 0xc8bca4);
        mb.box(0, H - 0.45, 0.28, L + 0.5, 0.45, 0.56);
        // fire escape
        if (brick && sides[k] && r() < 0.45) {
          mb.detail(2);
          mb.set(M.IRON, 0x181a1e);
          for (let f = 1; base + f * 3.4 < H - 2; f++) {
            const yy = base + f * 3.4;
            mb.box(0, yy, 0.55, 4.0, 0.07, 1.0);
            mb.box(0, yy + 1.0, 1.04, 4.0, 0.05, 0.05);
            for (let q = -2; q <= 2.01; q += 0.5) mb.box(q, yy, 1.04, 0.035, 1.0, 0.035);
            mb.beam([f % 2 ? -1.6 : 1.6, yy - 3.4, 0.55], [f % 2 ? 1.0 : -1.0, yy, 0.55], 0.1);
          }
        }
        mb.detail(0);
      });
    }
    rooftop(S, C, x0, z0, x1, z1, H, brick ? 'tank' : r.pick(['plant', 'solar']));
  }
  // billboards facing the busy streets
  if (opts.billboard && sides[opts.billboard]) {
    face(mb, x0, z0, x1, z1, opts.billboard, (L) => {
      const bw = Math.min(L - 3, 15), bh = bw * 0.5;
      const by = Math.min(H - bh - 3, base + 8);
      if (by > base) {
        mb.detail(0);
        mb.set(M.STEEL, 0x1c2024);
        mb.box(0, by - 0.35, 0.7, bw + 0.7, bh + 0.7, 0.3);
        mb.set(M.BILLBOARD, 0xffffff, r.int(0, 7), 96);
        mb.quad([-bw / 2, by, 0.87], [bw / 2, by, 0.87], [bw / 2, by + bh, 0.87], [-bw / 2, by + bh, 0.87], [[0, 0], [1, 0], [1, 1], [0, 1]]);
        mb.set(M.STEEL, 0x2c3034);
        for (const u of [-bw / 2 + 0.6, bw / 2 - 0.6]) mb.box(u, by + 0.4, 0.3, 0.18, bh - 0.8, 0.6);
      }
    });
    const [lx, lz] = facePos(x0, z0, x1, z1, opts.billboard, 0, 7);
    S.light(lx, lz, 22, r.pick([0x60a0ff, 0xff70a0, 0x70ffd0]), 0.2, 0);
  }
  S.ground.markRect(cx, cz, w / 2, d / 2, 0, OCC.BUILD);
}

function kerbSlab(S, x0, z0, x1, z1) {
  const mb = S.mb;
  mb.detail(0);
  mb.set(M.PAVE, 0xa8a298);
  mb.box((x0 + x1) / 2, ROAD_Y - 0.35, (z0 + z1) / 2, x1 - x0, 0.5, z1 - z0);
  mb.detail(1);
  mb.set(M.CONCRETE, 0xc8c4bc);
  mb.box((x0 + x1) / 2, ROAD_Y + 0.02, z0 + 0.12, x1 - x0, 0.15, 0.24);
  mb.box((x0 + x1) / 2, ROAD_Y + 0.02, z1 - 0.12, x1 - x0, 0.15, 0.24);
  mb.box(x0 + 0.12, ROAD_Y + 0.02, (z0 + z1) / 2, 0.24, 0.15, z1 - z0);
  mb.box(x1 - 0.12, ROAD_Y + 0.02, (z0 + z1) / 2, 0.24, 0.15, z1 - z0);
  mb.detail(0);
}

// street trees, lamps, benches, bins, hydrants round a block's pavement
function kerbDressing(S, C, b) {
  const mb = S.mb;
  const r = S.rand;
  const y = ROAD_Y + 0.15;
  const K = C.K;
  const edges = [
    ['n', b.x0, b.z0 + 1.0, 1, 0, b.x1 - b.x0, 0],
    ['s', b.x0, b.z1 - 1.0, 1, 0, b.x1 - b.x0, PI],
    ['w', b.x0 + 1.0, b.z0, 0, 1, b.z1 - b.z0, -PI / 2],
    ['e', b.x1 - 1.0, b.z0, 0, 1, b.z1 - b.z0, PI / 2],
  ];
  for (const [k, x, z, dx, dz, L, yaw] of edges) {
    if (!b.streets[k]) continue;
    // lamp arms reach over the road
    const lampYaw = { n: PI / 2, s: -PI / 2, w: PI, e: 0 }[k];
    let n = 0;
    for (let u = 5; u < L - 4; u += 8.4, n++) {
      const px = x + dx * u, pz = z + dz * u;
      if (n % 3 === 0) {
        K.streetLamp.add(px, pz, 1, lampYaw, y);
        S.light(px + (k === 'w' ? -2 : k === 'e' ? 2 : 0), pz + (k === 'n' ? -2 : k === 's' ? 2 : 0), 9, 0xffd8a0, 0.16, 0);
      } else {
        S.flora.add('street', px, pz, r.range(0.8, 1.0), r() * TAU, y);
        mb.detail(2);
        mb.set(M.IRON, 0x24201c);
        mb.box(px, y - 0.1, pz, 1.3, 0.13, 1.3);
        mb.set(M.SOIL, 0x3a2818);
        mb.box(px, y - 0.08, pz, 0.9, 0.13, 0.9);
        mb.detail(0);
      }
      const q = r();
      const off = { n: [0, 0.9], s: [0, -0.9], w: [0.9, 0], e: [-0.9, 0] }[k];
      if (q < 0.12) K.bench.add(px + dx * 3 + off[0], pz + dz * 3 + off[1], 1, yaw, y);
      else if (q < 0.2) K.bin.add(px + dx * 3, pz + dz * 3, 1, 0, y);
      else if (q < 0.25) K.hydrant.add(px + dx * 3, pz + dz * 3, 1, 0, y);
      else if (q < 0.32) for (let m = 0; m < 4; m++) K.bollard.add(px + dx * (2.4 + m * 1.2), pz + dz * (2.4 + m * 1.2), 1, 0, y);
    }
  }
}

function subway(S, C, x, z, yaw) {
  const mb = S.mb;
  const y = ROAD_Y + 0.15;
  mb.push(x, y, z, yaw);
  mb.detail(1);
  // the stair going down, railed on three sides
  mb.set(M.PLAIN, 0x060708);
  mb.box(0, 0.005, 0, 5.4, 0.015, 2.4);
  mb.detail(2);
  for (let i = 0; i < 9; i++) {
    mb.set(M.CONCRETE, 0x8a8680);
    mb.box(2.5 - i * 0.56, 0.02, 0, 0.5, 0.02, 2.3);
    mb.set(M.EMIT, 0xfff0d0, 0, 0, 0.14 + i * 0.03);
    mb.box(2.5 - i * 0.56, 0.04, 0, 0.42, 0.01, 2.2);
  }
  mb.set(M.CHROME, 0xc8ccd0);
  for (const s of [-1.25, 1.25]) {
    mb.box(0, 1.0, s, 5.5, 0.07, 0.07);
    for (let u = -2.7; u <= 2.71; u += 0.45) mb.box(u, 0, s, 0.04, 1.0, 0.04);
    mb.set(M.DARKGLASS, 0x2c5040, 0, 0, 0.06);
    mb.box(0, 0.08, s, 5.4, 0.8, 0.02);
    mb.set(M.CHROME, 0xc8ccd0);
  }
  mb.box(-2.72, 1.0, 0, 0.07, 0.07, 2.5);
  mb.detail(1);
  // glass canopy and sign pylon
  mb.set(M.STEEL, 0x2c3c34);
  for (const u of [-2.6, 2.0]) for (const s of [-1.35, 1.35]) mb.cyl(u, 0, s, 0.07, 0.07, 2.7, 8, true, true);
  mb.box(-0.3, 2.7, 0, 5.4, 0.12, 3.1);
  mb.set(M.DARKGLASS, 0x3c7060, 0, 0, 0.12);
  mb.box(-0.3, 2.82, 0, 5.2, 0.03, 2.9);
  mb.set(M.STEEL, 0x2c3c34);
  mb.cyl(3.4, 0, 1.5, 0.09, 0.09, 3.6, 8, true, true);
  const uv = AT.shop(6);
  mb.set(M.ATLAS, 0xffffff, 130, 0);
  for (const s of [1, -1]) {
    const zz = 1.5 + s * 0.08;
    mb.quad(s > 0 ? [2.5, 3.0, zz] : [4.3, 3.0, zz], s > 0 ? [4.3, 3.0, zz] : [2.5, 3.0, zz], s > 0 ? [4.3, 3.6, zz] : [2.5, 3.6, zz], s > 0 ? [2.5, 3.6, zz] : [4.3, 3.6, zz], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
  }
  mb.detail(0);
  mb.pop();
  S.point(x, y + 2.4, z, 9, 0xfff0d8, 0.7, 0);
  for (let i = 0; i < 6; i++) C.P.walkC.place(x + S.rand.range(-4, 4), z + S.rand.range(2.2, 4.5), S.rand() * TAU, 1, y);
}

function plazaBlock(S, C, b) {
  const mb = S.mb;
  const r = S.rand;
  const y = ROAD_Y + 0.15;
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  // fountain
  mb.set(M.MARBLE, 0xc8c4bc);
  mb.cyl(cx, y, cz, 8, 8, 0.55, 36, false, true);
  mb.cyl(cx, y, cz, 7.4, 7.4, 0.55, 36, false, true);
  mb.cyl(cx, y, cz, 1.3, 1.0, 1.5, 18, true, true);
  S.water.disc(cx, cz, 7.4, y + 0.42, 0.2, 36, 3);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    S.particles.emit({ pos: [cx + Math.cos(a) * 5.4, y + 0.5, cz + Math.sin(a) * 5.4], vel: [-Math.cos(a) * 2.4, 5.0, -Math.sin(a) * 2.4], count: 40, life: 1.0, size: [0.12, 0.26], type: P.SPRAY, spread: 0.06, gravity: 9.8, alpha: 0.7 });
  }
  S.particles.emit({ pos: [cx, y + 1.5, cz], vel: [0, 7.5, 0], count: 80, life: 1.5, size: [0.16, 0.5], type: P.SPRAY, spread: 0.12, gravity: 9.8, alpha: 0.7 });
  // lawns, trees, benches
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = cx + sx * (b.x1 - b.x0) * 0.3, z = cz + sz * (b.z1 - b.z0) * 0.3;
    mb.set(M.LEAFY, 0x4a7a2c);
    mb.box(x, y - 0.1, z, 13, 0.16, 11);
    mb.set(M.CONCRETE, 0xc8c4bc);
    for (const s of [-5.6, 5.6]) mb.box(x, y, z + s, 13.4, 0.3, 0.3);
    for (let k = 0; k < 4; k++) S.flora.add('lime', x + r.range(-5, 5), z + r.range(-4, 4), r.range(0.7, 0.95), r() * TAU, y);
    for (let k = 0; k < 40; k++) S.flora.add('bloom', x + r.range(-6, 6), z + r.range(-5, 5), r.range(0.8, 1.4), r() * TAU, y + 0.04);
    C.K.bench.add(x, z - sz * 6.6, 1, sz > 0 ? 0 : PI, y);
    C.P.sit.place(x + 0.4, z - sz * 6.6, sz > 0 ? -PI / 2 : PI / 2, 1, y);
  }
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU, d = r.range(9, 22);
    [C.P.talk, C.P.phone, C.P.stand, C.P.talk][i % 4].place(cx + Math.cos(a) * d, cz + Math.sin(a) * d * 0.8, r() * TAU, 1, y);
  }
  const path = S.paths.add(Array.from({ length: 16 }, (_, i) => [cx + Math.cos((i / 16) * TAU) * 12, y, cz + Math.sin((i / 16) * TAU) * 11]));
  C.P.walkA.walk(path, 12, { speed: 1.0, spread: 1.5 });
  C.P.walkE.walk(path, 8, { speed: 0.8, spread: 1.5 });
  C.P.scoot.walk(path, 3, { speed: 3.2, spread: 0.6 });
  for (let k = 0; k < 4; k++) subwayLamp(S, cx + Math.cos(k * PI / 2 + PI / 4) * 14, cz + Math.sin(k * PI / 2 + PI / 4) * 14);
  S.ground.markRect(cx, cz, (b.x1 - b.x0) / 2, (b.z1 - b.z0) / 2, 0, OCC.BUILD);
}
function subwayLamp(S, x, z) {
  const mb = S.mb;
  const y = ROAD_Y + 0.15;
  mb.detail(1);
  mb.set(M.STEEL, 0x3a4048);
  mb.cyl(x, y, z, 0.08, 0.06, 3.8, 8, true, true);
  mb.set(M.EMIT, 0xffe0b0, 0, 0, 2.2);
  mb.dome(x, y + 3.8, z, 0.28, 0.2, 10, 3);
  mb.detail(0);
  S.light(x, z, 8, 0xffd090, 0.2, 0);
}

// surface car park with a row of chargers
function evPark(S, C, b) {
  const mb = S.mb;
  const r = S.rand;
  const y = ROAD_Y + 0.15;
  mb.set(M.ASPHALT, 0x303034);
  mb.box((b.x0 + b.x1) / 2, y - 0.1, (b.z0 + b.z1) / 2, b.x1 - b.x0 - 12, 0.13, b.z1 - b.z0 - 12);
  const cols = [0xe8e8ec, 0x14161a, 0xb01c18, 0x1c3c78, 0x8a9096, 0x2c5c48];
  const parked = [];
  for (let row = 0; row < 4; row++) {
    const z = b.z0 + 12 + row * ((b.z1 - b.z0 - 24) / 3);
    for (let x = b.x0 + 10; x < b.x1 - 9; x += 2.9) {
      mb.detail(2);
      mb.set(M.PLAIN, 0xd0d0cc);
      mb.box(x - 1.45, y + 0.035, z, 0.1, 0.01, 5.0);
      if (row < 2) {
        mb.set(M.PAINT, 0xe8ecf0);
        mb.box(x, y, z - 2.9, 0.36, 1.45, 0.24);
        mb.set(M.EMIT, 0x30ff90, 0, 0, 1.6);
        mb.box(x, y + 1.15, z - 2.76, 0.2, 0.14, 0.02);
        mb.set(M.PLAIN, 0x101214);
        mb.tube([[x + 0.18, y + 1.1, z - 2.85], [x + 0.55, y + 0.45, z - 2.5], [x + 0.35, y + 0.75, z - 2.0]], 0.025, 5, false);
      }
      mb.detail(0);
      if (r() < 0.72) parked.push([x, z + r.range(-0.2, 0.2), (row % 2 ? PI / 2 : -PI / 2) + r.range(-0.03, 0.03), r.pick(cols)]);
    }
    if (row < 2) {
      mb.set(M.STEEL, 0x50565c);
      for (let x = b.x0 + 10; x < b.x1 - 9; x += 8.7) mb.box(x, y, z - 3.3, 0.18, 3.1, 0.18);
      mb.set(M.SOLAR, 0x12204a);
      mb.sheet([b.x0 + 8, y + 3.0, z + 0.6], [b.x1 - 8, y + 3.0, z + 0.6], [b.x1 - 8, y + 3.5, z - 3.8], [b.x0 + 8, y + 3.5, z - 3.8], [[0, 0], [b.x1 - b.x0, 0], [b.x1 - b.x0, 4.4], [0, 4.4]]);
    }
  }
  for (const [x, z, yaw, col] of parked) {
    mb.push(x, y + 0.04, z, yaw);
    mb.detail(1);
    sedan(col, { parked: true })(mb, 1);
    mb.detail(0);
    mb.pop();
  }
  for (let i = 0; i < 12; i++) C.P.walkC.place(r.range(b.x0 + 8, b.x1 - 8), r.range(b.z0 + 8, b.z1 - 8), r() * TAU, 1, y);
  S.ground.markRect((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, (b.x1 - b.x0) / 2, (b.z1 - b.z0) / 2, 0, OCC.BUILD);
}

function blocks(S, C) {
  const r = S.rand;
  for (const b of S.blocks) {
    kerbSlab(S, b.x0, b.z0, b.x1, b.z1);
    kerbDressing(S, C, b);
    const nearAve = GX[b.i] === AVE || GX[b.i + 1] === AVE;
    const nearBlvd = GZ[b.j] === BLVD || GZ[b.j + 1] === BLVD;
    const key = `${GX[b.i]},${GZ[b.j] ?? -1}`;
    if (key === '60,100' || key === '-120,100') { plazaBlock(S, C, b); continue; }
    if (key === '150,280' || key === '60,280') { plazaBlock(S, C, b); continue; }
    if (key === '240,280' || key === '-210,10') { evPark(S, C, b); continue; }
    const x0 = b.x0 + WALK, x1 = b.x1 - WALK, z0 = b.z0 + (b.j < 0 ? 2 : WALK), z1 = b.z1 - WALK;
    const mx = lerp(x0, x1, r.range(0.42, 0.58)), mz = lerp(z0, z1, r.range(0.42, 0.58));
    const lots = [];
    const gap = 1.2;
    if (b.j < 0) lots.push([x0, z0, mx - gap, z1, { s: true, w: true }], [mx + gap, z0, x1, z1, { s: true, e: true }]);
    else if (r() < 0.16) lots.push([x0, z0, x1, z1, { n: true, s: true, e: true, w: true }]);
    else
      lots.push(
        [x0, z0, mx - gap, mz - gap, { n: true, w: true }],
        [mx + gap, z0, x1, mz - gap, { n: true, e: true }],
        [x0, mz + gap, mx - gap, z1, { s: true, w: true }],
        [mx + gap, mz + gap, x1, z1, { s: true, e: true }],
      );
    for (const [a, c, d, e, sides0] of lots) {
      const sides = {};
      for (const k of Object.keys(sides0)) if (b.streets[k]) sides[k] = true;
      // heights: tallest along the avenue and boulevard, low at the fringes
      let h = r.range(14, 34);
      if (nearBlvd) h = r.range(22, 62);
      if (nearAve) h = r.range(30, 72);
      if (nearAve && nearBlvd && r() < 0.5) h = r.range(70, 112);
      if (b.j >= 2) h *= 0.72;
      if (b.j < 0) h = r.range(14, 28);
      const type = h > 46 ? r.pick(['office', 'office', 'office', 'resi', 'stone']) : r.pick(['office', 'resi', 'brick', 'brick', 'stone']);
      // billboards look down the avenue and across the boulevard
      let board = null;
      if (nearAve && h > 28 && r() < 0.5) board = GX[b.i] === AVE ? 'w' : 'e';
      if (!board && nearBlvd && h > 28 && r() < 0.35) board = GZ[b.j] === BLVD ? 'n' : 's';
      building(S, C, a, c, d, e, ROAD_Y + h, type, sides, { cafe: r() < (nearAve ? 0.7 : 0.4), billboard: board });
    }
    // passage between lots
    for (let i = 0; i < 3; i++) C.K.bin.add(mx, lerp(z0, z1, r.range(0.1, 0.9)), 1, 0, ROAD_Y + 0.15);
  }
  // subway entrances by the big junctions
  subway(S, C, AVE - 15.5, BLVD - 22, PI / 2);
  subway(S, C, AVE + 15.5, BLVD + 24, -PI / 2);
  subway(S, C, -52, BLVD + 15.5, 0);
  subway(S, C, AVE - 15.5, 196, PI / 2);
}

// ── traffic ───────────────────────────────────────────────────────────────
// An out-and-back loop along one road, sized so it is a whole number of 90 m
// signal blocks and every rest position falls on a stop line.
function signalLane(S, axis, c, from, to, d, y = ROAD_Y + 0.03) {
  const B = axis === 'x' ? GX[0] : GZ[0];
  const arc = (PI * d) / 2;
  let end = B - arc;
  end += Math.ceil((to - end) / 45) * 45;
  let start = B + arc;
  start += Math.floor((from - start) / 45) * 45;
  const L = end - start;
  const pts = [];
  const P3 = (u, v) => (axis === 'x' ? [u, y, c + v] : [c - v, y, u]);
  const n = Math.max(2, Math.round(L / 3.4));
  for (let i = 0; i < n; i++) pts.push(P3(start + (i / n) * L, d));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * PI; pts.push(P3(end + Math.sin(a) * d, Math.cos(a) * d)); }
  for (let i = 0; i < n; i++) pts.push(P3(end - (i / n) * L, -d));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * PI; pts.push(P3(start - Math.sin(a) * d, -Math.cos(a) * d)); }
  const id = S.paths.add(pts);
  return { id, start, end, L: S.paths.length(id), axis, d, phase: axis === 'x' ? 0 : 0.5 };
}

// the longest run of consecutive street segments on one line
function runs(S, axis, c) {
  const segs = S.streets.filter((s) => s.axis === axis && s.c === c).sort((p, q) => p.a - q.a);
  const out = [];
  for (const s of segs) {
    const last = out[out.length - 1];
    if (last && Math.abs(last[1] - s.a) < 0.1) last[1] = s.b;
    else out.push([s.a, s.b]);
  }
  return out.filter(([a, b]) => b - a > 80);
}

function traffic(S, C) {
  const r = S.rand;
  const P_ = C.P;
  const lanes = [];
  const bikes = [];
  for (const axis of ['x', 'z']) {
    for (const c of axis === 'x' ? GZ : GX) {
      const hw = axis === 'x' ? halfZ(c) : halfX(c);
      for (const [a, b] of runs(S, axis, c)) {
        const offs = hw > 11.5 ? [1.9, 5.4, 8.9] : hw > 10 ? [1.9, 5.4] : [1.9];
        offs.forEach((d, k) => {
          lanes.push({ ...signalLane(S, axis, c, a - 12, b + 12, d), busy: c === BLVD || c === AVE ? 1 : 0.62, outer: k === offs.length - 1 && offs.length > 1, q: axis === 'x' ? 14 : 15 });
        });
        if (hw > 10) bikes.push({ ...signalLane(S, axis, c, a - 6, b + 6, (offs.length * 3.5) + 0.95), q: axis === 'x' ? 14 : 15 });
      }
    }
  }
  // fill the stop-line queues
  const types = {
    sedanW: { build: sedan(0xdde0e4), len: 4.6, items: [] },
    sedanK: { build: sedan(0x14161c), len: 4.6, items: [] },
    sedanR: { build: sedan(0xa81c18), len: 4.6, items: [] },
    sedanB: { build: sedan(0x1c4a8c), len: 4.6, items: [] },
    sedanG: { build: sedan(0x80868e), len: 4.6, items: [] },
    suvW: { build: suv(0xc8ccd0), len: 4.8, items: [] },
    suvG: { build: suv(0x2c4a40), len: 4.8, items: [] },
    taxi: { build: sedan(0xf0b408, { taxi: true }), len: 4.6, items: [] },
    police: { build: sedan(0xe8ecf0, { police: true }), len: 4.6, items: [] },
    van: { build: van(0xe8e8e4, 0x1c6a48), len: 5.5, items: [] },
    vanB: { build: van(0x2c3c6a, 0xd8a820), len: 5.5, items: [] },
    truck: { build: truck(0xa82818, 0xd8dce0), len: 8.8, items: [] },
    busR: { build: bus(0xb81c18), len: 12.0, items: [] },
    busG: { build: bus(0x1c7a4c), len: 12.0, items: [] },
  };
  const bag = ['sedanW', 'sedanW', 'sedanK', 'sedanK', 'sedanR', 'sedanB', 'sedanG', 'sedanG', 'suvW', 'suvW', 'suvG', 'taxi', 'taxi', 'taxi', 'van', 'vanB', 'truck'];
  for (const lane of lanes) {
    const blocksN = Math.round(lane.L / 90);
    const s0 = mod((lane.axis === 'x' ? GX[0] : GZ[0]) - lane.q - lane.start, 90);
    for (let k = 0; k < blocksN; k++) {
      let back = 0;
      const n = r() < 0.12 ? 0 : r.int(1, lane.busy > 0.9 ? 6 : 4);
      for (let i = 0; i < n; i++) {
        let name = r.pick(bag);
        if (lane.outer && i === 0 && r() < 0.3) name = r() < 0.5 ? 'busR' : 'busG';
        if (r() < 0.015) name = 'police';
        const t = types[name];
        const s = s0 + k * 90 - back - t.len / 2 - r.range(0, 0.4);
        back += t.len + r.range(1.4, 2.4);
        if (back > 64) break;
        t.items.push([lane.id, mod(s, lane.L), lane.phase, 0]);
      }
    }
  }
  for (const [name, t] of Object.entries(types)) fleet(S, `city_${name}`, t.build, { items: t.items, signal: true, ranges: [[0, 0, 170, 220], [170, 220, 1e7, 1e7 + 1]] });
  // cyclists (bike and rider travel together) and e-scooters
  const bikeCols = [0x1c8a6a, 0xc82c20, 0x1c1c20];
  const bikeItems = bikeCols.map(() => []);
  const scootItems = [];
  for (const lane of bikes) {
    const s0 = mod((lane.axis === 'x' ? GX[0] : GZ[0]) - lane.q - lane.start, 90);
    for (let k = 0; k < Math.round(lane.L / 90); k++) {
      const n = r.int(0, 4);
      for (let i = 0; i < n; i++) {
        const s = mod(s0 + k * 90 - 1.5 - i * 2.6, lane.L);
        const scootr = r() < 0.3;
        const lat = r.range(-0.2, 0.2);
        if (scootr) {
          scootItems.push([lane.id, s, lane.phase, lat]);
          P_.scoot.walk(lane.id, 1, { signal: true, phase: lane.phase, start: s, spread: 0, lateral: lat, scaleVar: 0.02 });
        } else {
          bikeItems[r.int(0, 2)].push([lane.id, s, lane.phase, lat]);
          P_.rider.walk(lane.id, 1, { signal: true, phase: lane.phase, start: s, spread: 0, lateral: lat, scaleVar: 0.02 });
        }
      }
    }
  }
  bikeCols.forEach((c, i) => fleet(S, `city_bike${i}`, bike(c), { items: bikeItems[i], signal: true, ranges: [[0, 0, 110, 140], [140, 140, 141, 142]] }));
  fleet(S, 'city_scooter', scooter(0x30c890), { items: scootItems, signal: true, ranges: [[0, 0, 110, 140], [140, 140, 141, 142]] });
  // the hill ring road and the climb to it, free-flowing
  const ring = S.paths.addLane(S.ringRoad.slice(0, -1).filter((_, i) => i % 2 === 0).concat([S.ringRoad[0]]).map(([x, z]) => [x, S.HP + 0.05, z]), 2.2);
  const way = [];
  const v = new THREE.Vector3();
  for (let s = 0; s < S.way.line.length; s += 7) {
    S.way.line.at(s, v);
    way.push([v.x, S.ground.height(v.x, v.z) + 0.08, v.z]);
  }
  const climb = S.paths.addLane(way, 2.2);
  mbRoad(S, way);
  const flow = (path, n, speed) => ['sedanW', 'sedanK', 'taxi', 'suvW', 'sedanR'].forEach((k, i) => {
    const len = S.paths.length(path);
    fleet(S, `flow_${k}`, types[k].build, { items: Array.from({ length: n }, (_, j) => [path, ((j + i / 5 + r.range(0, 0.1)) / n) * len, speed, 0]), ranges: [[0, 0, 170, 220], [170, 220, 1e7, 1e7 + 1]] });
  });
  flow(ring, 5, 9);
  flow(climb, 3, 8);
}

// marked ribbon on a graded road
function mbRoad(S, pts) {
  const mb = S.mb;
  mb.detail(1);
  mb.set(M.ROAD, 0x2c2c30, 2, 0);
  let s = 0, prev = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[2] - a[2];
    const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l;
    if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
    const L = [pts[i][0] + nx * 3.8, pts[i][1] + 0.02, pts[i][2] + nz * 3.8], R = [pts[i][0] - nx * 3.8, pts[i][1] + 0.02, pts[i][2] - nz * 3.8];
    if (prev) mb.quad(prev.L, L, R, prev.R, [[-3.8, prev.s], [-3.8, s], [3.8, s], [3.8, prev.s]]);
    prev = { L, R, s };
  }
  mb.detail(0);
}

// ── pedestrians ───────────────────────────────────────────────────────────
function streetPeople(S, C) {
  const r = S.rand;
  const P_ = C.P;
  const y = ROAD_Y + 0.16;
  for (const b of S.blocks) {
    const nearAve = GX[b.i] === AVE || GX[b.i + 1] === AVE;
    const nearBlvd = GZ[b.j] === BLVD || GZ[b.j + 1] === BLVD;
    // a lap of the block on the pavement, wiggled so it is not a perfect box
    const loopAt = (inset, back = false) => {
      const pts = [];
      const x0 = b.x0 + inset, x1 = b.x1 - inset, z0 = b.z0 + inset, z1 = b.z1 - inset;
      const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
      for (let i = 0; i < 4; i++) {
        const [ax, az] = corners[i], [bx, bz] = corners[(i + 1) % 4];
        const n = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 7));
        for (let k = 0; k < n; k++) pts.push([lerp(ax, bx, (k + 0.12) / n), y, lerp(az, bz, (k + 0.12) / n)]);
      }
      if (back) pts.reverse();
      return S.paths.add(pts);
    };
    const a = loopAt(1.75), c = loopAt(2.4, true);
    const busy = nearAve ? 2.0 : nearBlvd ? 1.4 : 0.75;
    const per = S.paths.length(a);
    for (const [path, k] of [[a, 0.95], [c, 0.8]]) {
      const total = Math.round((per / 7.5) * busy * k);
      for (let i = 0; i < total; i++) pickWalker(P_, r).walk(path, 1, { speed: r.range(0.9, 1.55), spread: 0.3 });
    }
    // people waiting, chatting, on phones
    for (let i = 0; i < Math.round(8 * busy); i++) {
      const edge = r.int(0, 3);
      const u = r(), d = r.range(1.6, 5);
      const x = edge < 2 ? lerp(b.x0 + 2, b.x1 - 2, u) : edge === 2 ? b.x0 + d : b.x1 - d;
      const z = edge >= 2 ? lerp(b.z0 + 2, b.z1 - 2, u) : edge === 0 ? b.z0 + d : b.z1 - d;
      const k = r.int(0, 3);
      if (k === 0) { P_.talk.place(x, z, 0, 1, y); P_.talk.place(x + 0.9, z + 0.15, PI, 1, y); }
      else (k === 1 ? P_.phone : P_.stand).place(x, z, r() * TAU, 1, y);
    }
  }
  // crowds crossing with the lights
  for (const j of S.joins) {
    const hx = halfX(j.x), hz = halfZ(j.z);
    const big = j.x === AVE || j.z === BLVD;
    const crossRoad = (axis, at, c, hw, creature, n) => {
      // crossing the road that runs along `axis`, at coordinate `at`
      const W = hw * 2 + 2;
      const P3 = (v, o) => (axis === 'x' ? [at + o, ROAD_Y + 0.05, c + v] : [c + v, ROAD_Y + 0.05, at + o]);
      const id = S.paths.add([P3(-W / 2, 0), P3(0, 0), P3(W / 2, 0), P3(W / 2, 0.02), P3(0, 0.02), P3(-W / 2, 0.02)]);
      for (let i = 0; i < n; i++) creature.walk(id, 1, { signal: true, phase: axis === 'x' ? 0.5 : 0, start: (i % 2) * W + r.range(0.15, 1.9), spread: 1.35, jitter: 0 });
    };
    for (const s of [-1, 1]) {
      const has = (axis, c, from) => S.streets.some((q) => q.axis === axis && q.c === c && (s > 0 ? q.a === from : q.b === from));
      if (has('x', j.z, j.x)) crossRoad('x', j.x + s * (hx + 2.2), j.z, hz, hz > 11.5 ? P_.crossW : P_.crossN, big ? 13 : 5);
      if (has('z', j.x, j.z)) crossRoad('z', j.z + s * (hz + 2.2), j.x, hx, hx > 10 ? P_.crossA : P_.crossN, big ? 13 : 5);
    }
  }
}

function birds(S) {
  const pigeon = { span: 0.62, body: 0.3, color: 0x787880, wing: 0x5a5a66, beak: 0x30282c, tail: 0.14, scale: 0.15 };
  const gull = { span: 1.35, body: 0.5, color: 0xe0e0dc, wing: 0xc0c4c8, beak: 0xd8a030, tail: 0.18, scale: 0.24 };
  const falcon = { span: 1.1, body: 0.45, color: 0x3a3c44, wing: 0x2c2e36, beak: 0xd8b040, tail: 0.2, scale: 0.2 };
  flock(S, 'pigeonN', { model: pigeon, count: 46, at: [60, 36, 140], rx: 60, rz: 90, speed: 11, rate: 4.5, amp: 0.8, gap: 1.3, spread: 4 });
  flock(S, 'pigeonN', { model: pigeon, count: 28, at: [-90, 24, 100], rx: 40, rz: 36, speed: 10, rate: 4.2, amp: 0.8, gap: 1.5, spread: 3, dir: -1 });
  flock(S, 'gullN', { model: gull, count: 26, at: [60, 30, 460], rx: 130, rz: 60, speed: 9, rate: 2.4, amp: 0.55, gap: 9, spread: 7 });
  flock(S, 'gullN', { model: gull, count: 14, at: [-420, 34, 210], rx: 80, rz: 70, speed: 9, rate: 2.4, amp: 0.55, gap: 10, spread: 7 });
  flock(S, 'falconN', { model: falcon, count: 6, at: [20, S.HP + 150, -420], rx: 210, rz: 190, speed: 13, rate: 2.2, amp: 0.5, gap: 60, spread: 18 });
}

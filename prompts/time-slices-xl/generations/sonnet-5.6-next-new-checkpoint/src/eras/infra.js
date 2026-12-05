// ───────────────────────────────────────────────────────────────────────────
// 2025 beyond the grid: the highway interchange, the cable-stayed bridge, the
// floodlit stadium, the riverside park, the suburbs across the water, the
// wind farm on the bluff and an airliner climbing out.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GM, OCC } from '../ground.js';
import { M, MB } from '../mesh.js';
import { AT } from '../atlas.js';
import { P } from '../particles.js';
import { Creature, palette } from '../rigs.js';
import { human, ANIM, quadruped, quadWalk, BEASTS } from '../models.js';
import { RIVER, riverDist, riverHalfWidth } from '../landform.js';
import { TAU, PI, clamp, lerp, smoothstep } from '../util.js';
import { fleet, mover, ribbon, bank, flock } from './common.js';
import { sedan, suv, van, truck, bus, bike } from './city_kit.js';

const Y = 3.4;
const STADIUM = { x: 562, z: 118 };
const EW = [[-952, 14, -100], [-800, 14, -100], [-650, 14, -100], [-545, 14, -96], [-490, 12, -56], [-456, 8.5, 8], [-436, 5, 62], [-421, 3.45, 100]];
const NS = [[-650, -632], [-650, -440], [-650, -260], [-650, -100], [-650, 55], [-668, 118], [-714, 152], [-800, 160], [-868, 128], [-918, 70]];
const BLVD_W = [[-306, 100], [-362, 100], [-421, 100]];
const SOUTH = [[-421, 304], [-398, 388], [-338, 466], [-272, 560], [-230, 624], [-200, 660]];
const SUB_Z = [602, 662, 722];
const SUB_X = [-200, -78, 44, 166, 288, 410];

export function infraShape(S) {
  const g = S.ground;
  const road = (pts, w) => {
    g.paintLine(GM.ASPHALT, pts, w, 1);
    g.markLine(pts, w / 2 + 1, OCC.ROAD);
  };
  road(NS, 22);
  road(BLVD_W, 25);
  road(SOUTH, 13);
  // gravel and grass verges under the elevated highway
  g.paintLine(GM.GRAVEL, EW.map(([x, , z]) => [x, z]), 18, 0.8);
  g.markLine(EW.map(([x, , z]) => [x, z]), 12, OCC.KEEP);
  // stadium apron
  g.flattenCircle(STADIUM.x, STADIUM.z, 122, Y, 34);
  g.paintBlob(GM.PAVING, STADIUM.x, STADIUM.z, 121, 1);
  g.markCircle(STADIUM.x, STADIUM.z, 118, OCC.BUILD);
  const way = [[424, 100], [470, 108]];
  g.paintLine(GM.PAVING, way, 26, 1);
  g.markLine(way, 13, OCC.ROAD);
  // suburbs across the river
  S.subStreets = [];
  const ok = (x, z) => riverDist(x, z).edge > 24 && g.height(x, z) < 9;
  for (const z of SUB_Z)
    for (let i = 0; i < SUB_X.length - 1; i++) {
      const a = SUB_X[i], b = SUB_X[i + 1];
      if (ok(a, z) && ok(b, z) && ok((a + b) / 2, z)) S.subStreets.push({ axis: 'x', c: z, a, b });
    }
  for (const x of SUB_X)
    for (let j = 0; j < SUB_Z.length - 1; j++) {
      const a = SUB_Z[j], b = SUB_Z[j + 1];
      if (ok(x, a) && ok(x, b)) S.subStreets.push({ axis: 'z', c: x, a, b });
    }
  // a second suburb north-west of the downtown, off the motorway's service road
  for (const z of [-600, -524, -448, -376]) S.subStreets.push({ axis: 'x', c: z, a: -540, b: -432 });
  S.subStreets.push({ axis: 'x', c: -448, a: -650, b: -540 });
  S.subStreets.push({ axis: 'z', c: -432, a: -600, b: -376 });
  for (const s of S.subStreets) {
    const pts = s.axis === 'x' ? [[s.a - 4, s.c], [s.b + 4, s.c]] : [[s.c, s.a - 4], [s.c, s.b + 4]];
    road(pts, 8);
  }
}

export function infrastructure(S, C) {
  const lanes = highway(S, C);
  const southPath = cableBridge(S, C);
  traffic(S, C, lanes, southPath);
  stadium(S, C);
  riverPark(S, C);
  suburbs(S, C);
  windFarm(S);
  airliner(S);
}

// Catmull-Rom through [x,y,z] control points, resampled about every `step` metres
function smooth3(ctrl, step = 6) {
  const out = [];
  const n = ctrl.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(n - 1, i + 2)];
    const L = Math.hypot(p2[0] - p1[0], p2[2] - p1[2]);
    const k = Math.max(1, Math.ceil(L / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map((a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  out.push(ctrl[n - 1].slice());
  return out;
}
const sideOf = (pts, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
  const dx = b[0] - a[0], dz = b[2] - a[2];
  const l = Math.hypot(dx, dz) || 1;
  return [-dz / l, dx / l];
};
const offsetLine = (pts, d, dy = 0) => pts.map((p, i) => { const [nx, nz] = sideOf(pts, i); return [p[0] + nx * d, p[1] + dy, p[2] + nz * d]; });

// a road deck along [x,y,z] points: surface, slab, parapets, median, piers, lamps
function deck(S, pts, { lanes = 4, extra = 1.2, piers = 32, lamps = 40, median = false, parapet = 1.1, underClear = true } = {}) {
  const mb = S.mb;
  const g = S.ground;
  const hw = (lanes * 3.5 + 0.6) / 2 + extra;
  const rw = (lanes * 3.5 + 0.6) / 2;
  let s = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const [ax, az] = sideOf(pts, i), [bx, bz] = sideOf(pts, i + 1);
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const at = (p, nx, nz, d, dy = 0) => [p[0] + nx * d, p[1] + dy, p[2] + nz * d];
    mb.detail(0);
    mb.set(M.ROAD, 0x2a2a2e, lanes, 0);
    mb.quad(at(a, ax, az, -rw, 0.04), at(a, ax, az, rw, 0.04), at(b, bx, bz, rw, 0.04), at(b, bx, bz, -rw, 0.04), [[-rw, s], [rw, s], [rw, s + L], [-rw, s + L]]);
    mb.set(M.CONCRETE, 0xa8a49c);
    mb.quad(at(a, ax, az, -hw), at(a, ax, az, hw), at(b, bx, bz, hw), at(b, bx, bz, -hw));
    const raised = a[1] > g.height(a[0], a[2]) + 1.2;
    if (raised) {
      // sides and soffit of the box girder
      mb.set(M.CONCRETE, 0x8e8a82);
      for (const sgn of [-1, 1]) {
        const p = at(a, ax, az, hw * sgn), q = at(b, bx, bz, hw * sgn);
        const p1 = at(a, ax, az, hw * 0.6 * sgn, -1.7), q1 = at(b, bx, bz, hw * 0.6 * sgn, -1.7);
        mb.sheet(p1, q1, q, p);
      }
      mb.sheet(at(a, ax, az, -hw * 0.6, -1.7), at(a, ax, az, hw * 0.6, -1.7), at(b, bx, bz, hw * 0.6, -1.7), at(b, bx, bz, -hw * 0.6, -1.7));
    }
    // parapets
    mb.set(M.CONCRETE, 0xc4c0b8);
    mb.detail(1);
    if (a[1] > g.height(a[0], a[2]) + 0.4 || parapet < 1) {
      for (const sgn of [-1, 1]) mb.beam(at(a, ax, az, (hw - 0.2) * sgn, parapet / 2), at(b, bx, bz, (hw - 0.2) * sgn, parapet / 2), 0.35, 0.35);
      mb.detail(2);
      mb.set(M.STEEL, 0xb8bcc2);
      for (const sgn of [-1, 1]) mb.beam(at(a, ax, az, (hw - 0.2) * sgn, parapet + 0.25), at(b, bx, bz, (hw - 0.2) * sgn, parapet + 0.25), 0.09, 0.09);
      mb.detail(1);
    }
    if (median) { mb.set(M.CONCRETE, 0xc4c0b8); mb.beam(at(a, 0, 0, 0, 0.45), at(b, 0, 0, 0, 0.45), 0.55, 0.55); }
    mb.detail(0);
    s += L;
  }
  // piers and lamp columns at regular stations
  let acc = piers * 0.5, lacc = 12, flip = 1;
  for (let i = 1; i < pts.length; i++) {
    const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
    acc += L;
    lacc += L;
    const p = pts[i];
    const [nx, nz] = sideOf(pts, i);
    if (piers && acc >= piers) {
      acc = 0;
      const gy = g.height(p[0], p[2]);
      const onRoad = underClear && Math.abs(p[0] + 650) < 14;
      if (p[1] - gy > 3.2 && !onRoad) {
        mb.set(M.CONCRETE, 0xa29e96);
        mb.cyl(p[0], gy - 0.5, p[2], 1.15, 0.95, p[1] - gy - 2.4, 10, false, true);
        const yaw = Math.atan2(-nz, nx);
        mb.push(p[0], p[1] - 2.9, p[2], yaw);
        mb.box(0, 0, 0, hw * 1.5, 1.25, 2.1);
        mb.pop();
      }
    }
    if (lamps && lacc >= lamps) {
      lacc = 0;
      flip = -flip;
      const x = p[0] + nx * (hw - 0.4) * flip, z = p[2] + nz * (hw - 0.4) * flip;
      mb.detail(1);
      mb.set(M.STEEL, 0x8a929a);
      mb.cyl(x, p[1], z, 0.14, 0.09, 9, 7, true, true);
      const ex = x - nx * 2.4 * flip, ez = z - nz * 2.4 * flip;
      mb.beam([x, p[1] + 9, z], [ex, p[1] + 9.2, ez], 0.1);
      mb.set(M.EMIT, 0xffd8a0, 0, 0, 2.6);
      mb.box(ex, p[1] + 9.0, ez, 0.55, 0.18, 0.55);
      mb.detail(0);
      S.light(p[0], p[2], 16, 0xffc070, 0.18, 0);
    }
  }
  return hw;
}

// overhead sign gantry
function gantry(S, x, y, z, yaw, hw) {
  const mb = S.mb;
  mb.push(x, y, z, yaw);
  mb.detail(1);
  mb.set(M.STEEL, 0x7a828a);
  for (const s of [-hw, hw]) mb.box(0, 0, s, 0.34, 7.4, 0.34);
  mb.box(0, 6.4, 0, 0.3, 0.3, hw * 2);
  mb.box(0, 7.3, 0, 0.3, 0.2, hw * 2);
  mb.detail(2);
  for (let u = -hw; u < hw - 1; u += 1.6) mb.beam([0, 6.5, u], [0, 7.4, u + 0.8], 0.09);
  mb.detail(1);
  for (const [zc, w] of [[-hw * 0.5, hw * 0.8], [hw * 0.48, hw * 0.72]]) {
    mb.set(M.PLAIN, 0x0c6a3c);
    mb.box(0.22, 5.2, zc, 0.12, 2.3, w);
    mb.box(-0.22, 5.2, zc, 0.12, 2.3, w);
    mb.detail(2);
    mb.set(M.EMIT, 0xf0f4f0, 0, 0, 0.45);
    for (const s of [0.29, -0.29]) {
      mb.box(s, 6.75, zc - w * 0.08, 0.02, 0.34, w * 0.72);
      mb.box(s, 6.15, zc + w * 0.12, 0.02, 0.24, w * 0.52);
      mb.box(s, 5.45, zc - w * 0.3, 0.02, 0.5, 0.16);
      mb.box(s, 5.82, zc - w * 0.3, 0.02, 0.14, 0.5);
    }
    mb.detail(1);
  }
  mb.detail(0);
  mb.pop();
}

function highway(S, C) {
  const g = S.ground;
  const lanes = [];
  // elevated east–west motorway coming down to the boulevard
  const ew = smooth3(EW, 7);
  deck(S, ew, { lanes: 4, median: true, piers: 34, lamps: 42 });
  lanes.push({ pts: offsetLine(ew, 0, 0.08), offs: [2.2, 5.7], speed: 24 });
  // north–south motorway at grade
  const ns = smooth3(NS.map(([x, z]) => [x, g.height(x, z) + 0.09, z]), 8);
  deck(S, ns, { lanes: 4, extra: 2.6, median: true, piers: 0, lamps: 46, parapet: 0.8 });
  lanes.push({ pts: offsetLine(ns, 0, 0.1), offs: [2.2, 5.7], speed: 26 });
  // four cloverleaf loops
  const R = 54, c = { x: -650, z: -100 };
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = c.x + sx * (R + 15), cz = c.z + sz * (R + 15);
    // start beside the east–west road, run three quarters of a turn, end beside the north–south road
    const a0 = sz > 0 ? -PI / 2 : PI / 2;
    const a1 = sx > 0 ? PI : 0;
    let sweep = (a1 - a0 + TAU * 2) % TAU;
    if (sweep < PI) sweep -= TAU;
    const pts = [];
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const a = a0 + sweep * u;
      const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
      pts.push([x, lerp(13.95, g.height(x, z) + 0.11, smoothstep(0.04, 0.96, u)), z]);
    }
    // merge tapers that peel off one motorway and slide into the other
    const taper = (i, j, toward, dir) => {
      const p = pts[i], q = pts[j];
      const tx = (p[0] - q[0]), tz = (p[2] - q[2]);
      const l = Math.hypot(tx, tz) || 1;
      const out = [];
      for (const [along, over] of [[16, 1.6], [32, 4.4], [50, 7.2]]) {
        const x = p[0] + (tx / l) * along + toward[0] * over, z = p[2] + (tz / l) * along + toward[1] * over;
        out.push([x, dir > 0 ? 13.93 : g.height(x, z) + 0.12, z]);
      }
      return out;
    };
    const head = taper(0, 1, [0, -sz], 1).reverse();
    const tail = taper(pts.length - 1, pts.length - 2, [-sx, 0], -1);
    pts.unshift(...head);
    pts.push(...tail);
    deck(S, pts, { lanes: 1, extra: 1.3, piers: 22, lamps: 56, underClear: false });
    lanes.push({ pts: offsetLine(pts, 0, 0.09), offs: [0], speed: 13, oneWay: true });
    S.ground.markCircle(cx, cz, R + 5, OCC.KEEP);
    for (let k = 0; k < 14; k++) {
      const a = S.rand() * TAU, d = Math.sqrt(S.rand()) * (R - 12);
      S.flora.add(k % 3 ? 'oak' : 'pine', cx + Math.cos(a) * d, cz + Math.sin(a) * d, S.rand.range(0.6, 0.95), S.rand() * TAU);
    }
  }
  gantry(S, -800, 14, -100, 0, 9.4);
  gantry(S, -566, 14, -99, 0.05, 9.4);
  gantry(S, -650, g.height(-650, -330), -330, PI / 2, 10.8);
  gantry(S, -650, g.height(-650, 30), 30, PI / 2, 10.8);
  return lanes;
}

// ── the cable-stayed bridge ───────────────────────────────────────────────
function cableBridge(S, C) {
  const mb = S.mb;
  const g = S.ground;
  const X = -421;
  const ys = (z) => lerp(Y + 0.06, 12.5, smoothstep(98, 150, z) * (1 - smoothstep(236, 304, z)));
  const pts = [];
  for (let z = 100; z <= 304.01; z += 6) pts.push([X, ys(z), z]);
  // deck carried by cables over the water: no piers
  deck(S, pts, { lanes: 4, extra: 3.6, piers: 0, lamps: 30, median: false, underClear: false });
  for (const z of [112, 128, 268, 288]) {
    const gy = g.height(X, z);
    mb.set(M.CONCRETE, 0xa29e96);
    mb.box(X, gy - 0.5, z, 12, Math.max(0.4, ys(z) - gy - 1.4), 2.2);
  }
  const H = 74;
  for (const [z, reach] of [[146, [-40, 76]], [234, [-76, 62]]]) {
    // A-frame pylon straddling the deck
    mb.set(M.PAINT, 0xe8ecf0);
    for (const s of [-1, 1]) {
      mb.beam([X + s * 13.4, -3, z], [X + s * 11.8, ys(z) - 2, z], 3.0, 2.8);
      mb.beam([X + s * 11.8, ys(z) - 2, z], [X + s * 1.1, H - 18, z], 2.8, 2.0);
    }
    mb.beam([X, H - 20, z], [X, H, z], 2.8, 1.4);
    mb.box(X, ys(z) - 3.4, z, 24, 1.8, 2.2);
    mb.set(M.CONCRETE, 0x9a968e);
    mb.box(X, -4, z, 31, 5.2, 6.4);
    mb.set(M.EMIT, 0xff2010, 2, z, 3.5);
    mb.box(X, H, z, 0.6, 0.6, 0.6);
    mb.set(M.EMIT, 0xdce8ff, 0, 0, 1.4);
    for (const s of [-1, 1]) mb.box(X + s * 6.5, 40.5, z, 0.3, 4, 2.3);
    S.point(X, 26, z, 40, 0xd8e8ff, 0.7, 0);
    // fans of cables
    mb.set(M.PAINT, 0xf4f4f0);
    for (const s of [-1, 1])
      for (const dir of [-1, 1]) {
        const span = Math.abs(reach[dir < 0 ? 0 : 1]);
        for (let k = 1; k <= 8; k++) {
          const zz = z + dir * (4 + (k / 8) * (span - 4));
          if (zz < 108 || zz > 296 || (z === 146 && zz > 192) || (z === 234 && zz < 190)) continue;
          mb.beam([X + s * 0.6, H - 17 + k * 1.9, z], [X + s * 9.7, ys(zz) + 0.4, zz], 0.16);
        }
      }
    S.light(X, z, 30, 0xd8e8ff, 0.4, 0);
  }
  // footway people and cyclists
  for (const s of [-1, 1]) {
    const walk = S.paths.addLane(pts.map(([x, y, z]) => [x + s * 9.2, y + 0.08, z]), 0.8);
    for (let i = 0; i < 16; i++) [C.P.walkA, C.P.walkB, C.P.walkC, C.P.walkE][i % 4].walk(walk, 1, { speed: S.rand.range(0.9, 1.5), spread: 0.4 });
    C.P.run.walk(walk, 3, { speed: 3.1, spread: 0.3 });
  }
  // road on south into the suburbs
  const south = [];
  for (const [x, z] of SOUTH) south.push([x, g.height(x, z) + 0.09, z]);
  const sp = smooth3(south, 8).map(([x, , z]) => [x, g.height(x, z) + 0.09, z]);
  deck(S, sp, { lanes: 2, extra: 1.8, piers: 0, lamps: 34, underClear: false, parapet: 0.8 });
  // boulevard extension to the motorway
  ribbon(S, BLVD_W, 21.6, M.ROAD, 0x2a2a2e, { lift: 0.05, p1: 6, detail: 0, step: 8 });
  const full = smooth3([[-306, Y + 0.08, 100], [-362, Y + 0.08, 100], [-414, Y + 0.1, 103]], 8).concat(pts.slice(2).map(([x, y, z]) => [x, y + 0.08, z]), sp.slice(1).map(([x, y, z]) => [x, y + 0.02, z]));
  return full;
}

// ── free-flowing traffic ──────────────────────────────────────────────────
function traffic(S, C, lanes, southPath) {
  const r = S.rand;
  const kinds = [
    ['hwW', sedan(0xdde0e4)], ['hwK', sedan(0x14161c)], ['hwB', sedan(0x1c4a8c)], ['hwR', sedan(0xa81c18)],
    ['hwS', suv(0x80868e)], ['hwV', van(0xe8e8e4, 0xd83818)], ['hwT', truck(0x1c3c74, 0xe0e4e8)], ['hwU', truck(0xb89018, 0xb8341c)], ['hwC', bus(0x2c4ab0)],
  ];
  const items = kinds.map(() => []);
  const add = (path, speed, density) => {
    const L = S.paths.length(path);
    const n = Math.max(1, Math.round(L / density));
    for (let i = 0; i < n; i++) {
      const k = r() < 0.12 ? 6 + r.int(0, 2) : r.int(0, 5);
      items[k].push([path, ((i + r.range(0.1, 0.6)) / n) * L, speed, 0]);
    }
  };
  for (const lane of lanes) {
    if (lane.oneWay) add(S.paths.add(lane.pts.concat(lane.pts.slice().reverse().map(([x, y, z]) => [x, y - 40, z])), { closed: true }), lane.speed, 120);
    else for (const d of lane.offs) add(S.paths.addLane(lane.pts, d), lane.speed * (d > 3 ? 0.84 : 1), 62);
  }
  for (const d of [2.0, 5.4]) add(S.paths.addLane(southPath, d), d > 3 ? 11 : 13, 52);
  kinds.forEach(([name, build], i) => fleet(S, name, build, { items: items[i], ranges: [[0, 0, 200, 260], [200, 260, 1e7, 1e7 + 1]] }));
}

// ── the stadium ───────────────────────────────────────────────────────────
function stadium(S, C) {
  const mb = S.mb;
  const r = S.rand;
  const { x: cx, z: cz } = STADIUM;
  const SEG = 96;
  const el = (rx, rz, y) => Array.from({ length: SEG + 1 }, (_, i) => { const a = (i / SEG) * TAU; return [cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz]; });
  // band: faces up / away from the centre; bandIn: faces the pitch
  const band = (p, q) => { for (let i = 0; i < SEG; i++) mb.quad(p[i + 1], p[i], q[i], q[i + 1]); };
  const bandIn = (p, q) => { for (let i = 0; i < SEG; i++) mb.quad(p[i], p[i + 1], q[i + 1], q[i]); };
  // pitch: mown stripes
  for (let i = 0; i < 14; i++) {
    const x0 = cx - 52 + (i * 104) / 14, x1 = x0 + 104 / 14;
    mb.set(M.PLAIN, i % 2 ? 0x3c8a30 : 0x2c7426);
    mb.quad([x0, Y + 0.05, cz + 34], [x1, Y + 0.05, cz + 34], [x1, Y + 0.05, cz - 34], [x0, Y + 0.05, cz - 34]);
  }
  mb.set(M.PLAIN, 0xf0f0ea);
  const line = (x0, z0, x1, z1) => mb.box(cx + (x0 + x1) / 2, Y + 0.055, cz + (z0 + z1) / 2, Math.max(0.14, Math.abs(x1 - x0)), 0.012, Math.max(0.14, Math.abs(z1 - z0)));
  line(-50, -32, 50, -32); line(-50, 32, 50, 32); line(-50, -32, -50, 32); line(50, -32, 50, 32); line(0, -32, 0, 32);
  for (const s of [-1, 1]) {
    line(s * 50, -18, s * 34, -18); line(s * 50, 18, s * 34, 18); line(s * 34, -18, s * 34, 18);
    line(s * 50, -8, s * 45, -8); line(s * 50, 8, s * 45, 8); line(s * 45, -8, s * 45, 8);
    // goals
    mb.set(M.PAINT, 0xf4f4f4);
    for (const dz of [-3.66, 3.66]) mb.box(cx + s * 50, Y, cz + dz, 0.12, 2.44, 0.12);
    mb.box(cx + s * 50, Y + 2.44, cz, 0.12, 0.12, 7.44);
    mb.set(M.NET, 0xe8e8e8);
    mb.sheet([cx + s * 52, Y, cz - 3.66], [cx + s * 52, Y, cz + 3.66], [cx + s * 50, Y + 2.44, cz + 3.66], [cx + s * 50, Y + 2.44, cz - 3.66], [[0, 0], [7, 0], [7, 3], [0, 3]]);
    mb.set(M.PLAIN, 0xf0f0ea);
  }
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * TAU, b = ((k + 1) / 48) * TAU;
    mb.beam([cx + Math.cos(a) * 9.15, Y + 0.06, cz + Math.sin(a) * 9.15], [cx + Math.cos(b) * 9.15, Y + 0.06, cz + Math.sin(b) * 9.15], 0.12, 0.12);
  }
  // running track and LED boards
  mb.set(M.PLAIN, 0x9a4030);
  band(el(71, 54, Y + 0.03), el(58, 43, Y + 0.03));
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU, b = ((i + 0.94) / 60) * TAU;
    const p = [cx + Math.cos(a) * 62, cz + Math.sin(a) * 45], q = [cx + Math.cos(b) * 62, cz + Math.sin(b) * 45];
    mb.set(M.BILLBOARD, 0xffffff, (i >> 3) % 8, 96);
    mb.quad([p[0], Y + 0.05, p[1]], [q[0], Y + 0.05, q[1]], [q[0], Y + 1.05, q[1]], [p[0], Y + 1.05, p[1]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  // two tiers of seating
  const seatCols = [0xc8201c, 0xc8201c, 0xe8e8e8, 0x1c3c8a];
  const rows = [];
  for (let i = 0; i < 11; i++) rows.push({ rx: 72 + i * 1.5, rz: 56 + i * 1.5, y: Y + 1.6 + i * 0.72, tier: 0 });
  for (let i = 0; i < 12; i++) rows.push({ rx: 87 + i * 1.45, rz: 71 + i * 1.45, y: Y + 13.5 + i * 0.95, tier: 1 });
  mb.set(M.CONCRETE, 0x9a968e);
  bandIn(el(72, 56, Y), el(72, 56, Y + 1.6));
  rows.forEach((row, i) => {
    const nx = rows[i + 1];
    const step = 1.5;
    mb.set(M.CONCRETE, 0xa8a49c);
    band(el(row.rx + step, row.rz + step, row.y), el(row.rx, row.rz, row.y));
    if (nx && nx.tier === row.tier) bandIn(el(row.rx + step, row.rz + step, row.y), el(row.rx + step, row.rz + step, nx.y));
    // seats in club colours
    mb.detail(2);
    for (let k = 0; k < 190; k++) {
      const a = ((k + 0.5) / 190) * TAU;
      if (k % 19 === 0) continue;
      const x = cx + Math.cos(a) * (row.rx + 0.85), z = cz + Math.sin(a) * (row.rz + 0.85);
      mb.set(M.PAINT, seatCols[Math.floor((k / 190) * 16 + (row.tier ? 1 : 0)) % 4]);
      mb.box(x, row.y, z, 0.6, 0.45, 0.6);
    }
    mb.detail(0);
  });
  // concourse between the tiers
  mb.set(M.CONCRETE, 0x8a867e);
  bandIn(el(88, 72, Y + 12.4), el(88.5, 72.5, Y + 13.5));
  mb.set(M.CURTAIN, 0xb0d8f0, 1, 17);
  for (let i = 0; i < SEG; i++) {
    const a = el(87.4, 71.4, Y + 9.4), b = el(87.4, 71.4, Y + 12.4);
    mb.quad(a[i], a[i + 1], b[i + 1], b[i], [[i * 6, 0], [i * 6 + 6, 0], [i * 6 + 6, 3.9], [i * 6, 3.9]]);
  }
  // outer shell with lit concourse bands and ribs
  mb.set(M.PAINT, 0xd8dce2);
  band(el(106, 90, Y), el(110, 94, Y + 27));
  mb.set(M.EMIT, 0xff3850, 3, 0, 0.8);
  band(el(108.3, 92.3, Y + 14), el(108.6, 92.6, Y + 16.2));
  mb.set(M.EMIT, 0xffd8a0, 0, 0, 0.9);
  band(el(106.5, 90.5, Y + 3), el(107.0, 91.0, Y + 6));
  mb.set(M.STEEL, 0xe8ecf0);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    const p = (rx, rz, y) => [cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz];
    mb.beam(p(112, 96, Y), p(111.5, 95.5, Y + 30), 1.0, 0.7);
    mb.beam(p(111.5, 95.5, Y + 30), p(90, 74, Y + 31), 0.7, 0.35);
    mb.detail(1);
    mb.beam(p(111.5, 95.5, Y + 37), p(90, 74, Y + 31), 0.14);
    mb.beam(p(111.5, 95.5, Y + 30), p(111.5, 95.5, Y + 37), 0.3);
    mb.detail(0);
  }
  mb.set(M.CORRUGATED, 0xe0e4e8);
  const o = el(112, 96, Y + 30.4), inn = el(88, 72, Y + 31.4);
  for (let i = 0; i < SEG; i++) mb.sheet(o[i], o[i + 1], inn[i + 1], inn[i]);
  mb.set(M.EMIT, 0xfff4e0, 0, 0, 2.0);
  const lip = el(88.4, 72.4, Y + 30.9);
  for (let i = 0; i < SEG; i += 2) mb.beam(lip[i], lip[i + 1], 0.45, 0.45);
  // scoreboards
  for (const s of [-1, 1]) {
    const x = cx + s * 96;
    mb.set(M.STEEL, 0x14181c);
    mb.box(x + s * 0.5, Y + 32, cz, 0.8, 9.6, 18);
    mb.set(M.BILLBOARD, 0xffffff, s > 0 ? 2 : 5, 128);
    const z0 = cz - 8.6 * s, z1 = cz + 8.6 * s;
    mb.quad([x, Y + 32.6, z0], [x, Y + 32.6, z1], [x, Y + 40.8, z1], [x, Y + 40.8, z0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  // floodlight masts
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = cx + sx * 92, z = cz + sz * 80;
    mb.set(M.STEEL, 0xb8c0c8);
    mb.cyl(x, Y, z, 1.1, 0.55, 54, 10, true, true);
    const yaw = Math.atan2(sz * 80, -sx * 92);
    mb.push(x, Y + 56.5, z, yaw, 0, -0.35);
    mb.set(M.STEEL, 0x3a4048);
    mb.box(0, -2.4, 0, 0.5, 5, 9.4);
    mb.set(M.EMIT, 0xfff8ec, 0, 0, 6);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 7; col++) mb.box(0.3, -2.0 + row * 1.15, -3.9 + col * 1.3, 0.16, 0.8, 0.9);
    mb.pop();
    S.point(cx + sx * 55, Y + 30, cz + sz * 45, 90, 0xfff4e4, 1.1, 0);
    S.glints.emit({ pos: [x - sx * 1.2, Y + 56, z - sz * 1], vel: [0, 0, 0], count: 3, life: 3, size: [7, 7], type: P.GLINT, spread: 0.4, alpha: 0.55 });
  }
  for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) S.light(cx + i * 24, cz + j * 24, 30, 0xf8f4e8, 0.42, 0);

  // the crowd: some on their feet, most seated
  const pal = (a) => palette({ a, b: [0x1c2434, 0x2c2c30, 0x4a5a78], skin: [0xe0b090, 0xc89070, 0xa87050, 0x7a4c34, 0xf0c8a8], hair: [0x120c08, 0x2c1a0c, 0x6a4420, 0xb8904c] });
  const mk = (name, anim, p, hat) => new Creature(S, name, human({ torso: 'shirt', hat }), ANIM[anim], { lods: 'person', pal: p });
  const reds = pal([0xd81c18, 0xe82820, 0xb81410, 0xf0f0f0]), blues = pal([0x1c40a8, 0x2c58c8, 0xe8e8e8, 0x102870]);
  const fans = [mk('fanCheerR', 'cheer', reds, 'cap'), mk('fanSitR', 'sit', reds, 'hair'), mk('fanCheerB', 'cheer', blues, 'hair'), mk('fanSitB', 'sit', blues, 'long')];
  rows.forEach((row, i) => {
    const n = Math.round((row.rx + row.rz) * 1.75);
    for (let k = 0; k < n; k++) {
      if (r() < 0.14) continue;
      const a = ((k + r.range(0.2, 0.8)) / n) * TAU;
      const x = cx + Math.cos(a) * (row.rx + 0.75), z = cz + Math.sin(a) * (row.rz + 0.75);
      const away = x > cx + 40 ? 2 : 0;
      const up = r() < 0.18;
      const yaw = Math.atan2(z - cz, cx - x);
      if (i % 3 === 0 || up) fans[away + (up ? 0 : 1)].place(x, z, yaw, 0.96, row.y + (up ? 0.02 : 0.4));
      else {
        mb.detail(3);
        mb.set(M.FABRIC, r.pick(away ? [0x1c40a8, 0xe8e8e8, 0x2c58c8, 0x102870] : [0xd81c18, 0xf0f0f0, 0xb81410, 0x1c1c20]));
        mb.box(x, row.y + 0.45, z, 0.4, 0.55, 0.4);
        mb.set(M.PLAIN, r.pick([0xc89070, 0xa87050, 0xe0b090, 0x7a4c34]));
        mb.box(x, row.y + 1.02, z, 0.2, 0.24, 0.2);
        mb.detail(0);
      }
    }
  });
  // a match in play
  const kit = [pal([0xe82820]), pal([0xf0f0f0]), pal([0xf0e020])];
  const team = [0, 1, 2].map((t) => new Creature(S, `player${t}`, human({ torso: 'shirt', hat: 'hair' }), ANIM.run, { lods: 'person', pal: kit[t] }));
  for (let t = 0; t < 2; t++)
    for (let i = 0; i < 11; i++) {
      const hx = i === 0 ? (t ? 44 : -44) : r.range(-34, 34) + (t ? 6 : -6), hz = i === 0 ? 0 : r.range(-27, 27);
      const rad = i === 0 ? 3 : r.range(4, 12);
      const path = S.paths.add(Array.from({ length: 12 }, (_, k) => [cx + hx + Math.cos((k / 12) * TAU * (t ? 1 : -1)) * rad * r.range(0.6, 1.3), Y + 0.06, cz + hz + Math.sin((k / 12) * TAU * (t ? 1 : -1)) * rad * r.range(0.6, 1.3)]));
      team[t].walk(path, 1, { speed: i === 0 ? 1.2 : r.range(2.4, 4.4), spread: 0, jitter: 0 });
    }
  team[2].walk(S.paths.add([[cx - 12, Y + 0.06, cz - 6], [cx + 10, Y + 0.06, cz - 10], [cx + 14, Y + 0.06, cz + 8], [cx - 8, Y + 0.06, cz + 10]]), 1, { speed: 2.4, spread: 0 });
  mover(S, (m) => { m.set(M.PAINT, 0xf8f8f4); m.ellipsoid(0, 0, 0, 0.16, 0.16, 0.16, 10, 8); }, (grp, t) => {
    const x = Math.sin(t * 0.37) * 28 + Math.sin(t * 0.91) * 10, z = Math.sin(t * 0.53 + 1) * 20;
    grp.position.set(cx + x, Y + 0.2 + Math.abs(Math.sin(t * 2.3)) * 1.6, cz + z);
  }, { at: [cx, Y, cz], radius: 50, far: 500 });
  // crowds on the apron
  for (let i = 0; i < 4; i++) {
    const path = S.paths.add([[428, Y + 0.2, 92 + i * 4], [447, Y + 0.2, 100 + i * 4], [445, Y + 0.2, 128 + i * 3], [430, Y + 0.2, 112 + i * 3]]);
    for (let k = 0; k < 14; k++) [C.P.walkA, C.P.walkB, C.P.walkC, C.P.walkE][k % 4].walk(path, 1, { speed: r.range(0.8, 1.4), spread: 1.4 });
  }
  const apron = S.paths.add(Array.from({ length: 48 }, (_, k) => [cx + Math.cos((k / 48) * TAU) * 118, Y + 0.05, cz + Math.sin((k / 48) * TAU) * 103]));
  for (let k = 0; k < 90; k++) [C.P.walkA, C.P.walkB, C.P.walkD, C.P.walkE][k % 4].walk(apron, 1, { speed: r.range(0.7, 1.4), spread: 3 });
  for (let k = 0; k < 40; k++) {
    const a = r() * TAU;
    const x = cx + Math.cos(a) * r.range(112, 119), z = cz + Math.sin(a) * r.range(97, 104);
    if (k % 5 === 0) {
      mb.detail(2);
      mb.set(M.STRIPE, r.pick([0xc8201c, 0x1c3c8a, 0xe8a018]));
      mb.gable(x, Y + 2.3, z, 3, 2.2, 0.9, 0.3, [M.STRIPE, 0xc8201c]);
      mb.set(M.TIMBER, 0x6a4a30);
      mb.box(x, Y, z, 2.6, 1.0, 1.2);
      mb.detail(0);
    } else C.P[k % 2 ? 'talk' : 'stand'].place(x, z, r() * TAU, 1, Y + 0.05);
  }
}

// ── the riverside park ────────────────────────────────────────────────────
function riverPark(S, C) {
  const mb = S.mb;
  const g = S.ground;
  const r = S.rand;
  const P_ = C.P;
  const sA = RIVER.nearest(430, 470).s, sB = RIVER.nearest(-250, 240).s;
  // which side of the river is north
  const mid = (sA + sB) / 2;
  const a1 = bank(mid, mid + 1, 10, 1, 1)[0], a2 = bank(mid, mid + 1, 10, -1, 1)[0];
  const north = a1[1] < a2[1] ? 1 : -1;
  const prom = bank(sA, sB, 7, north, 14);
  const cycle = bank(sA, sB, 19, north, 14);
  const south = bank(sA, sB, 9, -north, 14);
  const wet = (p) => g.height(p[0], p[1]) > 0.6;
  for (const [pts, w, mat] of [[prom, 4.2, GM.PAVING], [cycle, 3.2, GM.ASPHALT], [south, 2.6, GM.PATH]]) g.paintLine(mat, pts.filter(wet), w, 1);
  const to3 = (pts, lift = 0.08) => pts.filter(wet).map(([x, z]) => [x, g.height(x, z) + lift, z]);
  const pLane = S.paths.addLane(to3(prom), 1.0);
  const cLane = S.paths.addLane(to3(cycle), 0.8);
  const sLane = S.paths.addLane(to3(south), 0.7);
  const L = S.paths.length(pLane);
  for (let i = 0; i < 160; i++) [P_.walkA, P_.walkB, P_.walkC, P_.walkE][i % 4].walk(pLane, 1, { speed: r.range(0.8, 1.45), spread: 0.8 });
  for (let i = 0; i < 46; i++) P_.run.walk(pLane, 1, { speed: r.range(2.6, 3.8), spread: 0.8 });
  for (let i = 0; i < 40; i++) P_.run.walk(sLane, 1, { speed: r.range(2.4, 3.4), spread: 0.5 });
  // dog walkers: owner and dog share a path and a speed
  const dogCols = [0x8a7458, 0x2c241c, 0xd8c8a0, 0x9a5c2c];
  const dogs = dogCols.map((color, i) => new Creature(S, `dog${i}`, quadruped({ ...BEASTS.dog, color }), quadWalk(0.8, 0.46), { lods: 'small', scale: 0.2 }));
  for (let i = 0; i < 36; i++) {
    const path = i % 3 === 0 ? sLane : pLane;
    const s = (i / 36) * S.paths.length(path) + r.range(0, 8), speed = r.range(0.9, 1.3), lat = r.range(-0.5, 0.5);
    P_.walkC.walk(path, 1, { speed, start: s, spread: 0, lateral: lat });
    dogs[i % 4].walk(path, 1, { speed, start: s + r.range(1.0, 1.8), spread: 0, lateral: lat + r.pick([-0.45, 0.45]), scale: r.range(0.8, 1.15) });
  }
  // cyclists with their bikes
  const cols = [0x1c8a6a, 0xc82c20, 0xe8a018];
  const items = cols.map(() => []);
  const CL = S.paths.length(cLane);
  for (let i = 0; i < 54; i++) {
    const s = (i / 54) * CL + r.range(0, 6), speed = r.pick([4.2, 4.8, 5.4]), lat = r.range(-0.2, 0.2);
    items[i % 3].push([cLane, s, speed, lat]);
    P_.rider.walk(cLane, 1, { speed, start: s, spread: 0, lateral: lat, scaleVar: 0.02 });
  }
  cols.forEach((c, i) => fleet(S, `park_bike${i}`, bike(c), { items: items[i], ranges: [[0, 0, 110, 140], [140, 140, 141, 142]] }));
  // benches, lamps, trees, picnics, kiosks along the promenade
  const dir = (pts, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const inland = bank(sA, sB, 12, north, 14);
  inland.forEach(([x, z], i) => {
    if (!wet([x, z]) || !g.free(x, z, OCC.ROAD | OCC.WATER | OCC.BUILD | OCC.PLAZA)) return;
    const [dx, dz] = dir(inland, i);
    const toRiver = [prom[i][0] - x, prom[i][1] - z];
    const l = Math.hypot(toRiver[0], toRiver[1]) || 1;
    const yaw = Math.atan2(toRiver[0] / l, toRiver[1] / l);
    if (i % 3 === 0) {
      C.K.bench.add(x, z, 1, yaw);
      const face = Math.atan2(-toRiver[1], toRiver[0]);
      if (r() < 0.7) P_.sit.place(x + dx * 0.4, z + dz * 0.4, face, 1, g.height(x, z));
      if (r() < 0.4) P_.sitB.place(x - dx * 0.4, z - dz * 0.4, face, 1, g.height(x, z));
      C.K.bin.add(x + dx * 2, z + dz * 2, 1, 0);
    } else if (i % 3 === 1) {
      C.K.streetLamp.add(x + dx, z + dz, 0.55, Math.atan2(-toRiver[1], toRiver[0]));
      S.light(x, z, 8, 0xffd8a0, 0.35, 0);
    }
    // willows by the water
    const [wx, wz] = [prom[i][0] + (toRiver[0] / l) * 4.4, prom[i][1] + (toRiver[1] / l) * 4.4];
    if (i % 2 === 0 && g.height(wx, wz) > 0.5) S.flora.add('willow', wx, wz, r.range(0.7, 1.0), r() * TAU);
  });
  // picnics on the grass
  let made = 0;
  for (let t = 0; t < 600 && made < 46; t++) {
    const s = r.range(sA, sB);
    const [[x, z]] = bank(s, s + 1, r.range(24, 52), north, 1);
    if (!g.free(x, z, OCC.ROAD | OCC.WATER | OCC.BUILD | OCC.PLAZA) || g.height(x, z) < 1) continue;
    made++;
    const y = g.height(x, z);
    mb.detail(2);
    mb.set(M.STRIPE, r.pick([0xc83028, 0x1c5ca8, 0xe8a818, 0x2c8a5a]));
    mb.box(x, y - 0.02, z, 2.2, 0.06, 1.8);
    mb.set(M.TIMBER, 0x9a7040);
    mb.box(x + 0.2, y + 0.04, z - 0.2, 0.55, 0.32, 0.36);
    mb.set(M.PAINT, 0xe8e8e0);
    mb.cyl(x - 0.3, y + 0.04, z + 0.2, 0.06, 0.06, 0.28, 8, true, true);
    mb.detail(0);
    for (let k = 0; k < r.int(2, 4); k++) {
      const a = (k / 4) * TAU + r.range(-0.4, 0.4);
      (k % 2 ? P_.sit : P_.sitB).place(x + Math.cos(a) * 1.0, z + Math.sin(a) * 0.85, Math.atan2(Math.sin(a), -Math.cos(a)), 1, y - 0.02);
    }
    if (r() < 0.3) dogs[r.int(0, 3)].place(x + 2, z + 1, r() * TAU, 1, y);
  }
  // playground with swings
  const sp = RIVER.nearest(180, 480).s;
  const [[px, pz]] = bank(sp, sp + 1, 40, north, 1);
  const py = g.height(px, pz);
  g.paintBlob(GM.SAND, px, pz, 16, 1);
  g.markCircle(px, pz, 15, OCC.BUILD);
  mb.set(M.PAINT, 0xd83828);
  for (const s of [-4, 4]) for (const q of [-1.4, 1.4]) mb.beam([px + s, py, pz + q], [px + s, py + 3.2, pz], 0.14);
  mb.box(px, py + 3.15, pz, 8.2, 0.14, 0.14);
  for (let k = 0; k < 3; k++) {
    const x = px - 2.4 + k * 2.4;
    mover(S, (m) => {
      m.set(M.STEEL, 0x8a9096);
      for (const s of [-0.32, 0.32]) m.box(s, -2.45, 0, 0.035, 2.45, 0.035);
      m.set(M.PAINT, 0x181a1e);
      m.box(0, -2.5, 0, 0.74, 0.07, 0.3);
      m.set(M.FABRIC, [0xf0c018, 0x28a0d8, 0xe85888][k]);
      m.box(0, -2.43, 0, 0.3, 0.42, 0.2);
      m.set(M.PLAIN, 0xc89070);
      m.ellipsoid(0, -1.86, 0, 0.12, 0.14, 0.12, 8, 6);
      m.set(M.PLAIN, 0x2c3450);
      m.box(0, -2.5, 0.28, 0.26, 0.1, 0.42);
    }, (grp, t) => {
      grp.position.set(x, py + 3.15, pz);
      grp.rotation.x = Math.sin(t * 2.1 + k * 2.2) * 0.62;
    }, { at: [x, py + 1.5, pz], radius: 4, far: 260 });
  }
  // slide, climbing frame, parents and children
  mb.set(M.PAINT, 0x1c6ac0);
  mb.beam([px + 9, py + 2.0, pz + 4], [px + 5.4, py + 0.2, pz + 4], 0.12, 0.12);
  mb.box(px + 9.4, py + 2.0, pz + 4, 1.4, 0.1, 1.4);
  for (const s of [-0.65, 0.65]) for (const q of [-0.65, 0.65]) mb.box(px + 9.4 + s, py, pz + 4 + q, 0.12, 3.1, 0.12);
  mb.set(M.CHROME, 0xd0d4d8);
  mb.sheet([px + 8.7, py + 2.02, pz + 3.6], [px + 5.4, py + 0.25, pz + 3.6], [px + 5.4, py + 0.25, pz + 4.4], [px + 8.7, py + 2.02, pz + 4.4]);
  const romp = S.paths.add(Array.from({ length: 10 }, (_, k) => [px + Math.cos(k * 0.628) * (10 + (k % 3)), py + 0.05, pz + Math.sin(k * 0.628) * (8 + (k % 2) * 2)]));
  P_.run.walk(romp, 7, { speed: 2.2, spread: 1.2, scale: 0.62 });
  for (let i = 0; i < 10; i++) P_[i % 2 ? 'talk' : 'stand'].place(px + r.range(-12, 12), pz + r.range(-12, -7), PI / 2 + r.range(-1, 1), 1);
  // café pavilion by the water
  for (const [sx, off] of [[-40, 20], [330, 20]]) {
    const sk = RIVER.nearest(sx, sx < 100 ? 380 : 520).s;
    const [[x, z]] = bank(sk, sk + 1, off + 11, north, 1);
    const y = g.height(x, z);
    g.paintBlob(GM.PAVING, x, z, 17, 1);
    g.markCircle(x, z, 15, OCC.BUILD);
    mb.set(M.TIMBER, 0x8a6038);
    mb.box(x, y, z, 9, 3.2, 6);
    mb.set(M.EMIT, 0xffd090, 0, 0, 1.0);
    mb.box(x, y + 1.0, z + 3.03, 6.4, 1.5, 0.05);
    mb.set(M.SOLAR, 0x12204a);
    mb.box(x, y + 3.5, z, 11, 0.12, 8);
    mb.set(M.ATLAS, 0xffffff, 200, 0);
    const uv = AT.shop(11);
    mb.quad([x - 2.4, y + 2.6, z + 3.06], [x + 2.4, y + 2.6, z + 3.06], [x + 2.4, y + 3.35, z + 3.06], [x - 2.4, y + 3.35, z + 3.06], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
    for (let i = 0; i < 10; i++) {
      const tx = x - 9 + (i % 5) * 4.5, tz = z + 6.5 + Math.floor(i / 5) * 3.6;
      const ty = g.height(tx, tz);
      C.K.cafe.add(tx, tz, 1, 0, ty);
      if (r() < 0.8) P_.sit.place(tx - 0.72, tz, 0, 1, ty);
      if (r() < 0.7) P_.sitB.place(tx + 0.72, tz, PI, 1, ty);
      if (i % 2 === 0) r.pick(C.K.umbrellas).add(tx, tz, 1, 0, ty);
    }
    S.point(x, y + 3, z + 4, 18, 0xffd090, 1.0, 0);
    S.light(x, z + 6, 16, 0xffd090, 0.5, 0);
  }
  // kayaks, a river bus and ducks
  const t3 = new THREE.Vector3(), tg = new THREE.Vector3();
  const channel = (offset) => {
    const pts = [];
    for (let s = sA - 40; s <= sB + 40; s += 16) {
      RIVER.at(s, t3);
      RIVER.tangent(s, tg);
      pts.push([t3.x - tg.z * offset, 0.02, t3.z + tg.x * offset]);
    }
    return S.paths.addLane(pts, 5);
  };
  const mid1 = channel(-6), mid2 = channel(12);
  const kayak = (hull) => (m, l) => {
    m.set(M.PAINT, hull);
    m.ellipsoid(0, 0.08, 0, 2.0, 0.24, 0.36, l ? 8 : 14, 6);
    m.set(M.PLAIN, 0x101214);
    m.ellipsoid(0, 0.3, 0, 0.55, 0.05, 0.24, 8, 4);
    m.set(M.TIMBER, 0x30343a);
    m.beam([-0.2, 0.5, -1.1], [0.35, 0.9, 1.1], 0.04);
    m.set(M.PAINT, 0xf0f0f0);
    m.box(-0.22, 0.38, -1.15, 0.12, 0.22, 0.05);
    m.box(0.37, 0.8, 1.15, 0.12, 0.22, 0.05);
  };
  const M1 = S.paths.length(mid1);
  [0xe85818, 0x28a0c8, 0xe8c818].forEach((col, i) => {
    const n = 4;
    fleet(S, `kayak${i}`, kayak(col), { path: mid1, count: n, start: (i * M1) / 12, gap: M1 / n, speed: 1.6 });
    P_.sit.walk(mid1, n, { speed: 1.6, start: (i * M1) / 12, gap: M1 / n, spread: 0, jitter: 0, scaleVar: 0 });
  });
  const wakeOn = (path, s0, speed, strength) => {
    const len = S.paths.length(path);
    const a = new THREE.Vector3(), t = new THREE.Vector3();
    S.boats.push((time) => {
      const s = (s0 + speed * time + len * 8) % len;
      S.paths.at(path, s, a);
      S.paths.tangent(path, s, t);
      return { x: a.x, z: a.z, heading: Math.atan2(t.z, t.x), strength };
    });
  };
  for (let k = 0; k < 6; k++) wakeOn(mid1, (k * M1) / 12, 1.6, 0.35);
  const ferry = (m, l) => {
    m.set(M.PAINT, 0xf0f2f4);
    m.box(0, -0.3, 0, 16, 1.2, 4.6);
    for (const s of [-1, 1]) {
      m.tri([8, -0.3, 2.3 * s], [11.5, 0.9, 0], [8, 0.9, 2.3 * s]);
      m.tri([8, 0.9, 2.3 * s], [11.5, 0.9, 0], [8, 0.9, 0]);
    }
    m.set(M.PAINT, 0x14487a);
    m.box(0, 0.4, 0, 16.2, 0.35, 4.8);
    m.set(M.EMIT, 0xffe0b0, 0, 0, 0.5);
    m.box(-0.8, 0.95, 0, 11, 1.5, 3.7);
    m.set(M.PAINT, 0xf0f2f4);
    for (let x = -6.3; x <= 4.8; x += 1.6) m.box(x, 0.9, 0, 0.14, 1.6, 3.9);
    m.box(-0.8, 2.45, 0, 11.8, 0.2, 4.2);
    m.box(4.2, 2.65, 0, 2.2, 1.3, 2.6);
    m.set(M.DARKGLASS, 0x203848, 0, 0, 0.1);
    m.box(5.35, 3.0, 0, 0.05, 0.8, 2.3);
    m.set(M.STEEL, 0xc8ccd0);
    for (const s of [-2.0, 2.0]) { m.box(-2.6, 3.5, s, 7.4, 0.06, 0.06); for (let x = -6.2; x <= 1.1; x += 1.2) m.box(x, 2.65, s, 0.05, 0.9, 0.05); }
    if (!l) for (let i = 0; i < 22; i++) {
      m.set(M.FABRIC, [0xc83428, 0x2c6ab0, 0xe8c030, 0x3a8a4a, 0x1c1c20][i % 5]);
      const x = -5.8 + (i % 8) * 0.9, z = -1.4 + Math.floor(i / 8) * 1.4;
      m.box(x, 2.65, z, 0.34, 1.1, 0.4);
      m.set(M.PLAIN, 0xb88060);
      m.ellipsoid(x, 3.93, z, 0.13, 0.15, 0.13, 6, 4);
    }
  };
  const M2 = S.paths.length(mid2);
  fleet(S, 'ferry', ferry, { path: mid2, count: 2, start: 40, gap: M2 / 2, speed: 3.4, ranges: [[0, 0, 300, 360], [300, 360, 1e7, 1e7 + 1]] });
  for (let k = 0; k < 2; k++) wakeOn(mid2, 40 + (k * M2) / 2, 3.4, 1.1);
  const duck = (m) => {
    m.set(M.PLAIN, 0x8a6a4a);
    m.ellipsoid(0, 0.07, 0, 0.22, 0.11, 0.13, 10, 6);
    m.set(M.PLAIN, 0x1c5c3a);
    m.ellipsoid(0.17, 0.22, 0, 0.075, 0.07, 0.065, 8, 5);
    m.set(M.PLAIN, 0xe8a818);
    m.box(0.27, 0.19, 0, 0.08, 0.025, 0.045);
    m.set(M.PLAIN, 0xe8e4dc);
    m.ellipsoid(-0.18, 0.12, 0, 0.09, 0.05, 0.07, 6, 4);
  };
  const edge = bank(sA, sB, -3.5, north, 14);
  const duckPath = S.paths.addLane(edge.map(([x, z]) => [x, 0.02, z]), 1.2);
  const DL = S.paths.length(duckPath);
  const ducks = [];
  for (let k = 0; k < 10; k++) for (let i = 0; i < 7; i++) ducks.push([duckPath, (k / 10) * DL + i * 0.8 + r.range(-0.2, 0.2), 0.45, r.range(-0.5, 0.5)]);
  fleet(S, 'ducks', duck, { items: ducks, ranges: [[0, 0, 90, 120], [120, 120, 121, 122]], cast: false });
}

// ── suburbs across the river ──────────────────────────────────────────────
export function house(S, C, x, z, yaw, opts = {}) {
  const mb = S.mb;
  const g = S.ground;
  const r = S.rand;
  const y = g.height(x, z);
  const w = r.range(8.5, 11), d = r.range(7, 8.5), H = r.pick([3.2, 5.8, 5.8]), rh = r.range(1.9, 2.7), o = 0.45;
  const wall = r.pick([0xe8e0d0, 0xc8b49a, 0x9ab0b8, 0xd8c0a0, 0xa86a50, 0xb8c0a8, 0xf0ece4]);
  mb.push(x, y, z, yaw);
  mb.set(r() < 0.35 ? M.BRICK : M.PLASTER, wall);
  mb.box(0, -0.4, 0, w, H + 0.4, d);
  mb.tri([-w / 2, H, -d / 2], [-w / 2, H, d / 2], [-w / 2, H + rh, 0]);
  mb.tri([w / 2, H, d / 2], [w / 2, H, -d / 2], [w / 2, H + rh, 0]);
  mb.set(r() < 0.5 ? M.SLATE : M.TILE, r.pick([0x4a4a52, 0x8a4430, 0x3a3c44, 0x6a3a2c]));
  const E = H - (rh * o) / (d / 2);
  mb.sheet([-w / 2 - o, E, d / 2 + o], [w / 2 + o, E, d / 2 + o], [w / 2 + o, H + rh + 0.05, 0], [-w / 2 - o, H + rh + 0.05, 0], [[0, 0], [w, 0], [w, 4], [0, 4]]);
  mb.sheet([w / 2 + o, E, -d / 2 - o], [-w / 2 - o, E, -d / 2 - o], [-w / 2 - o, H + rh + 0.05, 0], [w / 2 + o, H + rh + 0.05, 0], [[0, 0], [w, 0], [w, 4], [0, 4]]);
  mb.detail(1);
  // solar array on the street-side slope
  if (r() < 0.72) {
    mb.set(M.SOLAR, 0x14224c);
    const p = (u, t) => [u, lerp(E, H + rh, t) + 0.12, lerp(d / 2 + o, 0, t)];
    mb.sheet(p(-w * 0.36, 0.16), p(w * 0.28, 0.16), p(w * 0.28, 0.82), p(-w * 0.36, 0.82), [[0, 0], [w * 0.64, 0], [w * 0.64, 3], [0, 3]]);
  }
  mb.set(M.BRICK, 0x7a3a2c);
  mb.box(w * 0.3, H + rh * 0.3, -d * 0.18, 0.7, rh * 0.95, 0.7);
  // windows and door, front and back
  const win = (u, v, ww, hh, zz, face) => {
    mb.set(M.WINDOW, 0xe8e4dc, 2 * 16 + 2, r.int(0, 255), 0.45);
    if (face > 0) mb.quad([u - ww / 2, v, zz], [u + ww / 2, v, zz], [u + ww / 2, v + hh, zz], [u - ww / 2, v + hh, zz], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    else mb.quad([u + ww / 2, v, zz], [u - ww / 2, v, zz], [u - ww / 2, v + hh, zz], [u + ww / 2, v + hh, zz], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  };
  for (let f = 0; f * 2.7 + 2.2 < H; f++)
    for (const u of [-w * 0.3, 0.05, w * 0.3]) {
      if (!(f === 0 && u === 0.05)) win(u, 0.9 + f * 2.7, 1.35, 1.3, d / 2 + 0.02, 1);
      win(u, 0.9 + f * 2.7, 1.35, 1.3, -d / 2 - 0.02, -1);
    }
  mb.set(M.TIMBER, r.pick([0x7a1c14, 0x14406a, 0x2c4a30, 0x3a2818]));
  mb.box(0.05, 0, d / 2 + 0.03, 1.0, 2.15, 0.08);
  mb.set(M.CONCRETE, 0xc8c4bc);
  mb.box(0.05, -0.05, d / 2 + 0.7, 1.8, 0.2, 1.3);
  mb.set(M.PAINT, 0xe8e4dc);
  mb.box(0.05, 2.35, d / 2 + 0.6, 1.8, 0.09, 1.2);
  mb.set(M.EMIT, 0xffd090, 0, 0, 1.6);
  mb.box(0.75, 1.8, d / 2 + 0.1, 0.14, 0.22, 0.1);
  // drive, parked car, fence, path
  mb.set(M.PAVE, 0x8a867e);
  mb.box(w / 2 + 2.0, -0.12, d / 2 + 1.4, 3.0, 0.16, 7.5);
  mb.detail(2);
  mb.set(M.PAINT, 0xf0ece4);
  for (let u = -w / 2 - 1.5; u <= w / 2 + 0.2; u += 0.42) if (Math.abs(u) > 0.9) mb.box(u, -0.1, d / 2 + 5.4, 0.1, 1.0, 0.05);
  mb.box(-w * 0.35 - 0.7, 0.6, d / 2 + 5.38, w * 0.62, 0.08, 0.05);
  mb.set(M.LEAFY, 0x44742a);
  mb.box(-w / 2 - 1.6, -0.1, 0, 0.7, 1.4, d + 3);
  mb.set(M.PAINT, 0x2c3c34);
  mb.box(-1.9, 0, d / 2 + 5.0, 0.55, 1.05, 0.55);
  mb.detail(1);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const W = (u, v) => [x + c * u + s * v, z - s * u + c * v];
  if (r() < 0.65) {
    mb.push(w / 2 + 2.0, 0.04, d / 2 + 1.6, PI / 2);
    (r() < 0.5 ? sedan : suv)(r.pick([0xe8e8ec, 0x14161a, 0xb01c18, 0x1c3c78, 0x8a9096, 0x2c5c48]), { parked: true })(mb, 1);
    mb.pop();
  }
  mb.detail(0);
  mb.pop();
  if (r() < 0.55) { const [px, pz] = W(r.range(-3, 3), d / 2 + r.range(1.5, 4.5)); C.P[r() < 0.5 ? 'stand' : 'talk'].place(px, pz, r() * TAU, 1); }
  if (r() < 0.3) { const [px, pz] = W(r.range(-3, 3), -d / 2 - 3); C.P.sit.place(px, pz, r() * TAU, 1); C.K.cafe.add(px + 0.8, pz, 1, 0); }
  for (let k = 0; k < 2; k++) {
    const [px, pz] = W(r.range(-w / 2, w / 2), -d / 2 - r.range(3.5, 7));
    // farmhouses back on to their barns, so only shrubs there
    if (g.free(px, pz, OCC.ROAD | OCC.WATER)) S.flora.add(k || opts.farm ? 'shrub' : 'street', px, pz, r.range(0.7, 1.1), r() * TAU);
  }
  for (let k = 0; k < 8; k++) { const [px, pz] = W(r.range(-w / 2, w / 2), d / 2 + 0.5); S.flora.add('bloom', px, pz, r.range(0.7, 1.2), r() * TAU); }
  S.light(x, z, 11, 0xffc880, 0.22, 0);
}

function suburbs(S, C) {
  const g = S.ground;
  const r = S.rand;
  const items = [[], [], []];
  const cars = [sedan(0xdde0e4), sedan(0xa81c18), van(0xe8e8e4, 0x1c6a48)];
  for (const s of S.subStreets) {
    const len = s.b - s.a;
    const pts = [];
    for (let u = s.a; u <= s.b + 0.01; u += 12) {
      const [x, z] = s.axis === 'x' ? [Math.min(u, s.b), s.c] : [s.c, Math.min(u, s.b)];
      pts.push([x, g.height(x, z) + 0.07, z]);
    }
    ribbon(S, pts.map(([x, , z]) => [x, z]), 7.6, M.ROAD, 0x2c2c30, { lift: 0.06, p1: 2, detail: 1, step: 10 });
    const lane = S.paths.addLane(pts, 5.2);
    const L = S.paths.length(lane);
    for (let i = 0; i < Math.max(1, Math.round(L / 40)); i++) (i % 2 ? C.P.walkA : C.P.walkE).walk(lane, 1, { speed: r.range(0.9, 1.4), spread: 0.3 });
    if (s.axis === 'x') {
      if (r() < 0.6) items[r.int(0, 2)].push([S.paths.addLane(pts, 1.9), r.range(0, len), 7, 0]);
      for (let u = s.a + 13; u < s.b - 8; u += 20) {
        for (const side of [-1, 1]) {
          const x = u + r.range(-2, 2), z = s.c + side * 13.5;
          if (riverDist(x, z).edge < 20 || g.height(x, z) > 9 || !g.freeRect(x, z, 7, 7, 0, OCC.ROAD | OCC.BUILD)) continue;
          // front doors face the street
          house(S, C, x, z, side < 0 ? 0 : PI);
          g.markRect(x, z, 7.5, 8, 0, OCC.BUILD);
          g.paintBlob(GM.LAWN, x, z, 11, 0.9);
        }
        C.K.streetLamp.add(u + 10, s.c - 4.8, 0.62, PI * 1.5);
        S.light(u + 10, s.c, 9, 0xffd8a0, 0.3, 0);
      }
    }
  }
  cars.forEach((c, i) => fleet(S, `sub_car${i}`, c, { items: items[i], ranges: [[0, 0, 150, 200], [200, 200, 201, 202]] }));
}

// ── wind farm ─────────────────────────────────────────────────────────────
function windFarm(S) {
  const mb = S.mb;
  const g = S.ground;
  [[-762, 478], [-642, 522], [-524, 524], [-462, 604], [-704, 590]].forEach(([x, z], i) => {
    const y = g.height(x, z);
    const H = 62;
    mb.set(M.PAINT, 0xeceef0);
    mb.cyl(x, y - 1, z, 2.1, 1.15, H + 1, 20, true, true);
    mb.set(M.CONCRETE, 0xa8a49c);
    mb.cyl(x, y - 0.6, z, 4.6, 4.2, 1.1, 24, true, true);
    mb.set(M.PLAIN, 0x30343a);
    mb.box(x - 2.05, y + 0.5, z, 0.1, 2.0, 0.9);
    mb.set(M.PAINT, 0xeceef0);
    mb.box(x + 0.6, y + H - 0.6, z, 7.2, 2.8, 2.6);
    mb.set(M.EMIT, 0xff2010, 2, i * 40, 3.5);
    mb.box(x + 2.5, y + H + 2.3, z, 0.4, 0.3, 0.4);
    g.paintBlob(GM.GRAVEL, x, z, 9, 0.9);
    mover(S, (m) => {
      m.set(M.PAINT, 0xf0f2f4);
      m.push(0, 0, 0, 0, 0, PI / 2);
      m.cone(0, 0.5, 0, 1.15, 1.9, 16);
      m.cyl(0, -0.5, 0, 1.15, 1.15, 1.0, 16, true, true);
      m.pop();
      for (let b = 0; b < 3; b++) {
        const a = (b / 3) * TAU;
        const c = Math.cos(a), s = Math.sin(a);
        const at = (u, v, t) => [t, c * u - s * v, s * u + c * v];
        const prof = [[1.0, 0.55], [4, 1.35], [9, 1.15], [18, 0.75], [27, 0.35], [29, 0.06]];
        for (let k = 0; k < prof.length - 1; k++) {
          const [u0, w0] = prof[k], [u1, w1] = prof[k + 1];
          m.sheet(at(u0, -w0 * 0.35, 0.14), at(u1, -w1 * 0.35, 0.08), at(u1, w1, -0.2), at(u0, w0, -0.24));
          m.sheet(at(u0, -w0 * 0.35, 0.14), at(u1, -w1 * 0.35, 0.08), at(u1, w1 * 0.3, 0.28 * (1 - u1 / 32)), at(u0, w0 * 0.3, 0.28 * (1 - u0 / 32)));
        }
      }
    }, (grp, t) => {
      grp.position.set(x - 3.8, y + H + 0.8, z);
      grp.rotation.x = t * (1.15 + (i % 3) * 0.07) + i * 1.3;
    }, { at: [x - 3.8, y + H, z], radius: 32, far: 1e7, cast: true });
  });
}

// ── an airliner climbing out ──────────────────────────────────────────────
function airliner(S) {
  const group = new THREE.Group();
  S.group.add(group);
  const m = new MB(4000);
  m.set(M.PAINT, 0xf0f2f6);
  m.tube([[-18, 0.9, 0], [-12, 0.2, 0], [-4, 0, 0], [12, 0, 0], [17, -0.1, 0], [19.4, -0.45, 0]], (t) => (t < 0.35 ? 0.5 + (t / 0.35) * 1.45 : t > 0.8 ? 1.95 - ((t - 0.8) / 0.2) * 1.45 : 1.95), 18, true);
  m.set(M.PAINT, 0x14487a);
  for (const s of [-1, 1]) m.box(0, -0.55, s * 1.93, 26, 0.45, 0.06);
  m.set(M.EMIT, 0xffd8a0, 0, 0, 1.4);
  for (let x = -11; x < 13; x += 1.1) for (const s of [-1, 1]) m.box(x, 0.35, s * 1.945, 0.34, 0.46, 0.03);
  m.set(M.DARKGLASS, 0x101820, 0, 0, 0.1);
  m.box(17.2, 0.5, 0, 1.2, 0.55, 2.2);
  m.set(M.PAINT, 0xe0e4ea);
  for (const s of [-1, 1]) {
    // wings, tailplanes
    m.sheet([3, -0.9, s * 1.6], [-5, -0.9, s * 1.6], [-9.5, 0.3, s * 18], [-6.8, 0.3, s * 18]);
    m.sheet([-13.5, 0.7, s * 1.0], [-17, 0.7, s * 1.0], [-19.6, 1.3, s * 7], [-18, 1.3, s * 7]);
    m.set(M.CHROME, 0xb8c0cc);
    m.tube([[-2.6, -2.0, s * 6.5], [2.6, -2.0, s * 6.5]], (t) => 1.0 + 0.12 * Math.sin(t * PI), 14, false);
    m.set(M.PLAIN, 0x14161a);
    m.tube([[1.9, -2.0, s * 6.5], [2.1, -2.0, s * 6.5]], 0.92, 14, true);
    m.set(M.PAINT, 0xe0e4ea);
    m.box(-0.5, -1.5, s * 6.5, 3, 0.7, 0.2);
    m.set(M.EMIT, s < 0 ? 0xff2018 : 0x18ff50, 0, 0, 3);
    m.box(-7.8, 0.35, s * 18.1, 0.4, 0.25, 0.25);
    m.set(M.EMIT, 0xffffff, 2, 0, 5);
    m.box(-9.5, 0.35, s * 18.1, 0.25, 0.25, 0.25);
    m.set(M.PAINT, 0xe0e4ea);
  }
  m.set(M.PAINT, 0x14487a);
  m.sheet([-12.5, 1.6, 0], [-17.5, 1.4, 0], [-20.6, 8.8, 0], [-17.8, 8.8, 0]);
  m.set(M.EMIT, 0xff2010, 2, 90, 4);
  m.box(-2, 2.1, 0, 0.35, 0.3, 0.35);
  const box = new THREE.Box3(new THREE.Vector3(-1150, 60, 850), new THREE.Vector3(750, 470, 1650));
  for (const mesh of m.build(S.mats, group)) S.add(mesh, { box, cast: false, refl: false, bake: false });
  S.animate((t) => {
    const th = t * 0.11 + 0.7;
    const x = -200 - 880 * Math.cos(th), y = 262 + 150 * Math.sin(th), z = 1250 + 340 * Math.sin(th);
    const vx = 880 * Math.sin(th), vy = 150 * Math.cos(th), vz = 340 * Math.cos(th);
    group.position.set(x, y, z);
    group.rotation.set(0, Math.atan2(-vz, vx), Math.atan2(vy, Math.hypot(vx, vz)) + 0.03, 'YZX');
    // bank into the turn
    group.rotateX(0.18 * Math.abs(Math.cos(th)) + 0.05);
  });
}

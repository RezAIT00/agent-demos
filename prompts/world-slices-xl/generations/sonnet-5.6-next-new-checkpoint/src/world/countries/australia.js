// Australia: sail shells on the harbour, the great steel arch, a bright city and,
// toward the tip of the wedge, the red centre.
import * as THREE from 'three';
import { Geo, M } from '../geo.js';
import { S, C, windowAt, doorAt, gableRoof, hipRoof, awning, fence, bench, table, chair, umbrella, crate, barrel, pot, lampPost, signBoard, cable, laundry } from '../kit.js';
import { Path, ACT, AACT, BACT } from '../life.js';
import { rock, linePoints, stroll, mill, streetLoop, ovalPoints } from './common.js';
import { heading, facing } from './taj.js';
import { scatter } from '../vegetation.js';
import { SEA, BRIDGE, OPERA, QUAY, ULURU, CBD, BOTANIC, WINDMILL, CAMPFIRE, STATION, shoreCity, shoreNorth, rimChannel, outbackRoad, highway, cityStreets, suburbStreets, uluruDist } from '../../layout/australia.js';
import { TAU, lerp, clamp, smooth, rng, noise2, fbm, catmull } from '../../lib/math.js';
import { HALF_ANGLE } from '../../config.js';

const W = 6;
const TAN = Math.tan(HALF_ANGLE);
const faceA = (x) => -x * TAN;

const CREAM = [0.74, 0.69, 0.58];
const GRANITE = [0.36, 0.25, 0.19];
const SANDSTONE = [0.52, 0.34, 0.16];
const STEEL = [0.13, 0.15, 0.16];
const CARS = [[0.7, 0.7, 0.72], [0.06, 0.07, 0.09], [0.5, 0.02, 0.02], [0.02, 0.09, 0.3], [0.75, 0.73, 0.68], [0.18, 0.2, 0.22], [0.6, 0.36, 0.02], [0.03, 0.18, 0.12]];
const ROOFS = [[0.34, 0.07, 0.035], [0.42, 0.44, 0.46], [0.05, 0.16, 0.11], [0.16, 0.17, 0.19], [0.5, 0.24, 0.12], [0.62, 0.62, 0.6]];
const WALLS = [[0.68, 0.6, 0.44], [0.74, 0.72, 0.66], [0.44, 0.17, 0.08], [0.4, 0.52, 0.55], [0.66, 0.4, 0.22], [0.5, 0.54, 0.4], [0.72, 0.5, 0.45]];
const JACARANDA = [3.4, 1.0, 6.0];

let ATLAS = null, FX = null;

export function australia(ctx, world) {
  const { water, fx, life } = world;
  ATLAS = world.atlas;
  FX = fx;
  opera(ctx, life);
  bridge(ctx, world, life);
  harbour(ctx, world, life, water, fx);
  quay(ctx, life);
  city(ctx, life);
  suburbs(ctx, life);
  gardens(ctx, life, fx);
  northShore(ctx, life);
  uluru(ctx, life);
  outback(ctx, world, life, fx);
  wildlife(ctx, life);
}

// ===========================================================================
// the Opera House
// ===========================================================================
const SHELL_R = 75.2;

// centre of the sphere that carries a shell half: through tip, rear ridge point and foot
function shellCentre(T, B, F, side) {
  const A = new THREE.Vector3(...T);
  const a = new THREE.Vector3(...B).sub(A), b = new THREE.Vector3(...F).sub(A);
  const n = a.clone().cross(b);
  const cc = b.clone().multiplyScalar(a.lengthSq()).sub(a.clone().multiplyScalar(b.lengthSq())).cross(n).multiplyScalar(1 / (2 * n.lengthSq()));
  const h = Math.sqrt(Math.max(0, SHELL_R * SHELL_R - cc.lengthSq()));
  n.normalize();
  if (n.dot(new THREE.Vector3(0, -1, -side * 0.8)) < 0) n.negate();
  return cc.add(A).addScaledVector(n, h);
}

// builds both halves of one shell and returns the mouth edges
function shell(g, m, { foot, tip, tipY, back, backY, wid, base }) {
  const mouths = [];
  const fwd = Math.sign(tip - foot);
  const T = [tip, tipY, 0], B = [back, backY, 0];
  for (const side of [1, -1]) {
    const F = [foot, base, side * wid];
    const O = shellCentre(T, B, F, side);
    const r0 = Math.sqrt(Math.max(1, SHELL_R * SHELL_R - O.z * O.z));
    const aB = Math.atan2(B[1] - O.y, B[0] - O.x), aT = Math.atan2(T[1] - O.y, T[0] - O.x);
    let da = aT - aB;
    while (da > Math.PI) da -= TAU;
    while (da < -Math.PI) da += TAU;
    const ridge = (u) => new THREE.Vector3(O.x + Math.cos(aB + da * u) * r0, O.y + Math.sin(aB + da * u) * r0, 0);
    const df = new THREE.Vector3(...F).sub(O).normalize();
    const point = (u, v, R = SHELL_R) => {
      const d0 = ridge(u).sub(O).normalize();
      const om = Math.acos(clamp(d0.dot(df), -1, 1));
      const s = Math.sin(om) || 1e-6;
      const d = d0.multiplyScalar(Math.sin((1 - v) * om) / s).addScaledVector(df, Math.sin(v * om) / s);
      return { p: d.clone().multiplyScalar(R).add(O), n: d, len: om * SHELL_R };
    };
    const NU = 30, NV = 28;
    const ridgeLen = Math.abs(da) * r0;
    const sheet = (R, inward, style) => {
      g.style(style);
      const first = g.count;
      for (let i = 0; i <= NU; i++) {
        for (let j = 0; j <= NV; j++) {
          const q = point(i / NU, j / NV, R);
          const k = inward ? -1 : 1;
          g.vert(q.p.x, q.p.y, q.p.z, q.n.x * k, q.n.y * k, q.n.z * k, (i / NU) * ridgeLen, (1 - j / NV) * q.len);
        }
      }
      // pick the winding that faces the wanted way
      const a = point(0.5, 0.4, R).p, b = point(0.5 + 1 / NU, 0.4, R).p, c = point(0.5, 0.4 + 1 / NV, R).p;
      const face = b.clone().sub(a).cross(c.clone().sub(a)).dot(point(0.5, 0.4, R).n);
      const flip = (face < 0) !== inward;
      for (let i = 0; i < NU; i++) {
        for (let j = 0; j < NV; j++) {
          const p = first + i * (NV + 1) + j, q = p + NV + 1;
          if (flip) g.idx.push(p, p + 1, q, q, p + 1, q + 1);
          else g.idx.push(p, q, p + 1, q, q + 1, p + 1);
        }
      }
    };
    sheet(SHELL_R, false, S([0.9, 0.86, 0.76], M.CHEVRON));
    sheet(SHELL_R - 0.85, true, S([0.46, 0.4, 0.31], M.CONCRETE));
    // thickness at the open edges and along the ridge
    const rib = (u, rad) => {
      const pts = [];
      for (let j = 0; j <= 24; j++) { const q = point(u, j / 24, SHELL_R - 0.42).p; pts.push([q.x, q.y, q.z]); }
      g.tube(pts, rad, 8);
    };
    g.style(S(CREAM, M.CONCRETE));
    rib(0, 0.52);
    rib(1, 0.62);
    const rp = [];
    for (let i = 0; i <= 28; i++) { const q = point(i / 28, 0, SHELL_R - 0.3).p; rp.push([q.x, q.y, q.z]); }
    g.tube(rp, 0.42, 8);
    // precast rib joints, seen from below
    g.style(S([0.34, 0.29, 0.22], M.CONCRETE));
    for (let i = 1; i < 10; i++) {
      const pts = [];
      for (let j = 0; j <= 16; j++) { const q = point(i / 10, (j / 16) * 0.96, SHELL_R - 1.05).p; pts.push([q.x, q.y, q.z]); }
      m.style(S([0.34, 0.29, 0.22], M.CONCRETE));
      m.tube(pts, 0.2, 5, { caps: false });
    }
    // pedestal
    g.style(S(GRANITE, M.ASHLAR, 0.4));
    g.rbox(F[0], base - 0.3, F[2], 5.5, 2.0, 3.2, 0.3);
    const edge = [];
    for (let j = 0; j <= 16; j++) { const q = point(1, j / 16, SHELL_R - 0.6).p; edge.push([q.x, q.y, q.z]); }
    mouths.push(edge);
  }
  // the folded glass wall that closes the mouth
  const [L, R] = mouths;
  const K = 16, N = 12;
  const P = (k, w) => {
    const v = k / K;
    const a = R[k], b = L[k];
    const rec = (2.2 + 1.6 * v) * -fwd;
    const bulge = (1 - Math.abs(2 * w - 1)) * 5.5 * Math.pow(v, 1.3) * fwd;
    return [lerp(a[0], b[0], w) + rec * (1 - v * 0.2) + bulge, lerp(a[1], b[1], w), lerp(a[2], b[2], w) * 0.985];
  };
  for (let k = 1; k < K; k++) {
    for (let i = 0; i < N; i++) {
      g.style(S([0.34, 0.2, 0.09], M.GLASS, 0, k > K * 0.55 ? 0.14 : 0.035));
      const a = P(k, i / N), b = P(k, (i + 1) / N), c = P(k + 1, (i + 1) / N), d = P(k + 1, i / N);
      if (fwd > 0) g.quad(d, c, b, a);
      else g.quad(c, d, a, b);
      if (fwd > 0) g.quad(a, b, c, d);
      else g.quad(b, a, d, c);
    }
  }
  m.style(S([0.2, 0.13, 0.06], M.METAL));
  for (let i = 0; i <= N; i++) {
    const pts = [];
    for (let k = 1; k <= K; k++) { const q = P(k, i / N); pts.push([q[0] + 0.12 * fwd, q[1], q[2]]); }
    m.tube(pts, 0.11, 5, { caps: false });
  }
  for (const k of [6, 10, 13, 15]) {
    const pts = [];
    for (let i = 0; i <= N; i++) { const q = P(k, i / N); pts.push([q[0] + 0.14 * fwd, q[1], q[2]]); }
    m.tube(pts, 0.09, 5, { caps: false });
  }
}

const HALL = [
  { foot: 40, tip: 72, tipY: 38, back: 22, backY: 25, wid: 18 },
  { foot: 12, tip: 48, tipY: 52, back: -8, backY: 35, wid: 22 },
  { foot: -16, tip: 22, tipY: 67, back: -40, backY: 40, wid: 26 },
  { foot: -46, tip: -72, tipY: 40, back: -28, backY: 30, wid: 18 },
];

function opera(ctx, life) {
  const R = rng(6101);
  const { x: ox, z: oz } = OPERA;
  const BASE = 3.4, TOP = 12;
  const g = ctx.geo(ox, oz), d = ctx.detail(ox, oz), m = ctx.micro(ox, oz);

  // granite podium: two stepped tiers
  const poly = [[-64, -55], [66, -55], [84, -44], [89, -20], [89, 20], [84, 44], [66, 55], [-64, 55]];
  const ring = (k, y) => poly.map(([x, z]) => [ox + x * k, y, oz + z * k]);
  g.style(S(GRANITE, M.ASHLAR, 0.45));
  const slab = (k, y0, y1) => {
    const a = ring(k, y0), b = ring(k, y1);
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      g.quad(a[j], a[i], b[i], b[j]);
    }
    g.polygon(b.slice().reverse(), false);
  };
  slab(1.0, 2.0, 7.6);
  slab(0.972, 7.6, TOP);
  g.style(S([0.46, 0.34, 0.26], M.ASHLAR, 0.3));
  for (const [k, y] of [[1.012, 7.6], [0.985, TOP]]) {
    const pts = ring(k, y);
    pts.push(pts[0]);
    for (let i = 0; i < pts.length - 1; i++) g.tube([pts[i], pts[i + 1]], 0.34, 6);
  }
  // window slits along the lower tier, glowing foyers behind
  for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i], b = poly[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len;
    for (let s = 4; s < len - 3; s += 5.2) {
      const x = ox + lerp(a[0], b[0], s / len) + nx * 0.05, z = oz + lerp(a[1], b[1], s / len) + nz * 0.05;
      d.at(x, 0, z, facing(nx, nz), () => windowAt(d, 0, 5.4, 0, 3.4, 1.9, { frame: [0.16, 0.1, 0.05], lit: R.chance(0.7) ? 0.35 : 0.05, sill: false }));
    }
  }
  // glass rail round the terrace
  const rail = ring(0.945, TOP);
  for (let i = 0; i < rail.length - 1; i++) {
    const a = rail[i], b = rail[i + 1];
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    for (let s = 0; s <= len; s += 2.1) {
      const x = lerp(a[0], b[0], s / len), z = lerp(a[2], b[2], s / len);
      m.style(S(C.steel, M.METAL));
      m.cylinder(x, TOP, z, 0.035, 0.035, 1.05, 6);
    }
    m.style(S([0.3, 0.2, 0.1], M.WOOD));
    m.tube([[a[0], TOP + 1.08, a[2]], [b[0], TOP + 1.08, b[2]]], 0.06, 6);
    m.style(S(C.steel, M.METAL));
    m.tube([[a[0], TOP + 0.55, a[2]], [b[0], TOP + 0.55, b[2]]], 0.02, 4);
  }
  // the monumental stair
  const SX0 = ox - 91, SX1 = ox - 62, STEPS = 50;
  const rise = (TOP - BASE) / STEPS, run = (SX1 - SX0) / STEPS;
  d.style(S([0.44, 0.31, 0.24], M.ASHLAR, 0.28));
  for (let i = 0; i < STEPS; i++) {
    const x0 = SX0 + i * run;
    d.box((x0 + SX1) / 2, BASE + i * rise - 0.02, oz, SX1 - x0, rise + 0.02, 96, 'yX');
  }
  for (const s of [-1, 1]) {
    g.style(S(GRANITE, M.ASHLAR, 0.45));
    const z = oz + s * 50.5;
    g.quad([SX0, BASE, z - 2.5], [SX0, BASE, z + 2.5], [SX1, TOP + 0.9, z + 2.5], [SX1, TOP + 0.9, z - 2.5]);
    g.quad([SX1, BASE, z + 2.5], [SX0, BASE, z + 2.5], [SX0, BASE + 0.01, z + 2.5], [SX1, TOP + 0.9, z + 2.5]);
    g.quad([SX0, BASE, z - 2.5], [SX1, BASE, z - 2.5], [SX1, TOP + 0.9, z - 2.5], [SX0, BASE + 0.01, z - 2.5]);
  }
  for (const zz of [-24, 24]) {
    d.style(S(C.steel, M.METAL));
    d.tube([[SX0 + 0.5, BASE + 1.05, oz + zz], [SX1 - 0.4, TOP + 0.95, oz + zz]], 0.05, 6);
    for (let i = 2; i < STEPS; i += 6) d.cylinder(SX0 + i * run, BASE + i * rise, oz + zz, 0.03, 0.03, 1.0, 5);
  }

  // the shells: concert hall, theatre and the little restaurant pair
  const halls = (dx, dz, k, spec) => {
    g.at(ox + dx, TOP, oz + dz, 0, () => {
      d.at(ox + dx, TOP, oz + dz, 0, () => {
        for (const s of spec) {
          shell(g, d, {
            foot: s.foot * k, tip: s.tip * k, tipY: (s.tipY - TOP) * k, back: s.back * k, backY: (s.backY - TOP) * k, wid: s.wid * k, base: 0,
          });
        }
      }, 1);
    });
  };
  halls(2, -24, 0.99, HALL);
  halls(-4, 27, 0.81, HALL);
  const small = ctx.detail(ox - 52, oz - 44), fine = ctx.micro(ox - 52, oz - 44);
  small.at(ox - 46, TOP, oz - 41, 0, () => {
    fine.at(ox - 46, TOP, oz - 41, 0, () => {
      shell(small, fine, { foot: 2, tip: 14, tipY: 15, back: -4, backY: 9, wid: 8, base: 0 });
      shell(small, fine, { foot: -4, tip: -15, tipY: 12, back: 0, backY: 8, wid: 7, base: 0 });
    });
  });
  ctx.block(ox + 12, oz, 78, 57, 0, TOP + 0.5);
  ctx.block(ox + 2, oz - 24, 34, 20, 0, 46);
  ctx.block(ox - 12, oz - 24, 18, 18, 0, 68);
  ctx.block(ox + 40, oz - 24, 28, 14, 0, 50);
  ctx.block(ox - 6, oz + 27, 28, 17, 0, 54);
  ctx.block(ox + 34, oz + 27, 24, 12, 0, 40);
  ctx.clear(ox, oz, 96, 62, 0);

  // forecourt: lamps, bollards, planters
  for (let z = oz - 56; z <= oz + 56; z += 14) {
    d.at(SX0 - 7, BASE, z, 0, () => lampPost(d, { h: 4.4, arm: 0.0, glow: 0.8 }));
    ctx.lamp(SX0 - 7, BASE + 4.2, z, [1.0, 0.7, 0.35], 8, 0.7);
  }
  for (let z = oz - 52; z <= oz + 52; z += 2.6) { m.style(S(C.darkSteel, M.METAL)); m.cylinder(SX0 - 2.2, BASE, z, 0.1, 0.09, 0.75, 8, true); }

  // crowds on the steps: sitting, climbing, photographing
  const stairY = (x) => BASE + clamp((x - SX0) / (SX1 - SX0), 0, 1) * (TOP - BASE);
  for (let i = 0; i < 230; i++) {
    const k = R.int(1, STEPS - 3);
    const x = SX0 + k * run + 0.06, z = oz + R.range(-46, 46);
    const y = BASE + (k + 1) * rise;
    if (R.chance(0.62)) life.person(ctx, R.pick(['man', 'woman', 'beach']), x, y - 0.46, z, heading(-1, R.range(-0.5, 0.5)), { act: ACT.sit });
    else life.person(ctx, R.pick(['man', 'woman', 'photog']), x + 0.15, y, z, heading(-1, R.range(-1.4, 1.4)), { act: R.pick([ACT.idle, ACT.photo, ACT.idle, ACT.wave]) });
  }
  for (let i = 0; i < 46; i++) {
    const z = oz + R.range(-45, 45);
    const path = new Path(ctx, [[SX0 - R.range(1, 9), z], [SX1 + R.range(3, 14), z + R.range(-3, 3)]], { closed: false, y: (x) => stairY(x), step: 0.5, smooth: false });
    life.walk(ctx, R.pick(['man', 'woman', 'photog']), path, { speed: R.range(0.55, 0.9) });
  }
  const terrace = new Path(ctx, [[ox - 56, oz - 50], [ox + 60, oz - 50], [ox + 81, oz - 30], [ox + 83, oz + 30], [ox + 60, oz + 50], [ox - 56, oz + 50], [ox - 58, oz + 4]], { y: TOP, smooth: false });
  stroll(life, ctx, ['man', 'woman', 'man', 'photog'], terrace, 70, { lane: 1.8, speed: [0.5, 1.1] });
  mill(life, ctx, ['man', 'woman', 'photog'], ox - 55, oz, 6, 44, 60, { y: TOP, act: [ACT.idle, ACT.photo, ACT.idle, ACT.wave] });
  const fore = new Path(ctx, ovalPoints(SX0 - 12, oz, 6.5, 52, 16, 0.1, 3), { y: BASE });
  stroll(life, ctx, ['man', 'woman', 'man', 'woman', 'beach'], fore, 90, { lane: 3.5 });
  // an open-air bar on the lower concourse
  for (let i = 0; i < 14; i++) {
    const x = ox - 40 + i * 8.4, z = oz - 60.5;
    d.at(x, BASE, z, 0, () => {
      umbrella(d, [0.72, 0.7, 0.62], { r: 1.7, h: 2.5, stripes: false });
      table(d, 0.5, 0.74);
    });
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.4;
      const cx = x + Math.cos(a) * 0.95, cz = z + Math.sin(a) * 0.95;
      m.at(cx, BASE, cz, facing(-Math.cos(a), -Math.sin(a)), () => chair(m));
      if (R.chance(0.8)) life.person(ctx, R.pick(['man', 'woman']), cx, BASE + 0.02, cz, heading(-Math.cos(a), -Math.sin(a)), { act: ACT.sit });
    }
    ctx.lamp(x, BASE + 2.2, z, [1.0, 0.66, 0.3], 5, 0.5);
  }
}

// ===========================================================================
// the Harbour Bridge
// ===========================================================================
const MID = (BRIDGE.x0 + BRIDGE.x1) / 2, HALF = (BRIDGE.x1 - BRIDGE.x0) / 2;
const archBottom = (u) => 8 + 108 * (1 - u * u);
const archTop = (u) => 65 + 67 * (1 - u * u);

// centre line of the road and rail deck, city approach to north shore
const DECK_LINE = (() => {
  const pts = [[1222, 6.1, BRIDGE.z], [1260, 6.6, BRIDGE.z], [1300, 10.5, BRIDGE.z], [1400, 24, BRIDGE.z], [1500, 40, BRIDGE.z], [1550, 48.2, BRIDGE.z], [1580, 50, BRIDGE.z], [1700, 50, BRIDGE.z], [1850, 50, BRIDGE.z], [2000, 50, BRIDGE.z], [2074, 50, BRIDGE.z], [2104, 49.4, -192], [2128, 47, -214], [2141, 43, -254], [2144, 36, -330], [2137, 27, -420], [2124, 19.5, -505]];
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[2] - p1[2]) / 9));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const straight = p1[2] === p2[2];
      out.push([straight ? lerp(p1[0], p2[0], t) : catmull(p0[0], p1[0], p2[0], p3[0], t), lerp(p1[1], p2[1], t), straight ? p1[2] : catmull(p0[2], p1[2], p2[2], p3[2], t)]);
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
})();

const tangents = (line) => line.map((p, i) => {
  const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
  return [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
});
const DECK_T = tangents(DECK_LINE);
// offset to the right of the direction of travel
const side = (i, o, dy = 0) => [DECK_LINE[i][0] - DECK_T[i][1] * o, DECK_LINE[i][1] + dy, DECK_LINE[i][2] + DECK_T[i][0] * o];

// closed circuit: out along one offset, turn, back along the other, turn
function circuit(ctx, outOff, backOff, turn = 13) {
  const pts = [];
  for (let i = 0; i < DECK_LINE.length; i += 1) pts.push(side(i, outOff));
  const cap = (i, from, to, dir) => {
    const p = DECK_LINE[i], t = DECK_T[i];
    const mid = (from + to) / 2;
    const at = (along, off) => [p[0] + t[0] * along * dir - t[1] * off, p[1], p[2] + t[1] * along * dir + t[0] * off];
    const s = Math.sign(from - to) || -1;
    pts.push(at(turn * 0.8, mid + s * turn * 0.85), at(turn * 1.9, mid), at(turn * 0.8, mid - s * turn * 0.85));
  };
  cap(DECK_LINE.length - 1, outOff, backOff, 1);
  for (let i = DECK_LINE.length - 1; i >= 0; i -= 1) pts.push(side(i, backOff));
  cap(0, backOff, outOff, -1);
  return new Path(ctx, pts, { closed: true, step: 1.0, smooth: false });
}

function bridge(ctx, world, life) {
  const R = rng(6202);
  const Z = BRIDGE.z;
  const g = ctx.geo(MID, Z);
  const x = (u) => MID + u * HALF;
  const N = 28;
  const steel = S(STEEL, M.METAL, 0.9);
  const U = (k) => -1 + (2 * k) / N;
  for (const sz of [-15, 15]) {
    const z = Z + sz;
    const bot = [], top = [];
    for (let k = 0; k <= N * 2; k++) {
      const u = -1 + k / N;
      bot.push([x(u), archBottom(u), z]);
      top.push([x(u), archTop(u), z]);
    }
    g.style(steel);
    g.tube(bot, [[1.15, 1.7]], 4);
    g.tube(top, [[1.0, 1.25]], 4);
    for (let k = 0; k <= N; k++) {
      const u = U(k);
      const gd = ctx.geo(x(u), Z);
      gd.style(steel);
      gd.tube([[x(u), archBottom(u), z], [x(u), archTop(u), z]], [[0.5, 0.62]], 4, { up: [1, 0, 0] });
      if (k < N) {
        const v = U(k + 1);
        if (k < N / 2) gd.tube([[x(u), archTop(u), z], [x(v), archBottom(v), z]], 0.52, 4);
        else gd.tube([[x(u), archBottom(u), z], [x(v), archTop(v), z]], 0.52, 4);
      }
      // gusset plates with their rivet rows
      const dd = ctx.detail(x(u), Z);
      dd.style(S([0.15, 0.17, 0.18], M.METAL, 1));
      for (const y of [archBottom(u), archTop(u)]) for (const o of [-0.74, 0.74]) dd.box(x(u), y - 1.9, z + o, 4.4, 3.8, 0.14);
      // hangers to the deck, or struts up from the arch near the ends
      const yb = archBottom(u);
      gd.style(steel);
      if (yb > 52) for (const o of [-0.55, 0.55]) gd.tube([[x(u) + o, yb, z], [x(u) + o, 49.5, z]], 0.24, 6, { caps: false, up: [1, 0, 0] });
      else if (yb < 47) gd.tube([[x(u), yb, z], [x(u), 48.8, z]], [[0.55, 0.55]], 4, { up: [1, 0, 0] });
    }
    // walkway rails along the top chord for the climbers
    const md = ctx.detail(MID, Z);
    md.style(S([0.4, 0.42, 0.44], M.METAL));
    for (const o of [-0.85, 0.85]) {
      md.tube(top.map((p) => [p[0], p[1] + 2.15, p[2] + o]), 0.045, 4, { caps: false });
      for (let k = 0; k < top.length - 1; k++) {
        for (let q = 0; q < 3; q++) {
          const t = q / 3;
          const a = top[k], b = top[k + 1];
          md.box(lerp(a[0], b[0], t), lerp(a[1], b[1], t) + 1.1, z + o, 0.07, 1.05, 0.07);
        }
      }
    }
    md.style(S([0.2, 0.21, 0.22], M.METAL, 0.5));
    for (let k = 0; k < top.length - 1; k++) {
      const a = top[k], b = top[k + 1];
      md.quad([a[0], a[1] + 1.18, z - 0.85], [a[0], a[1] + 1.18, z + 0.85], [b[0], b[1] + 1.18, z + 0.85], [b[0], b[1] + 1.18, z - 0.85]);
    }
  }
  // lateral bracing between the ribs, clear of the traffic
  for (let k = 0; k <= N; k++) {
    const u = U(k);
    const gd = ctx.geo(x(u), Z);
    gd.style(steel);
    gd.tube([[x(u), archTop(u), Z - 15], [x(u), archTop(u), Z + 15]], 0.45, 4);
    const yb = archBottom(u);
    if (yb > 63 || yb < 44) gd.tube([[x(u), yb, Z - 15], [x(u), yb, Z + 15]], 0.45, 4);
    if (k < N) {
      const v = U(k + 1);
      gd.tube([[x(u), archTop(u), Z - 15], [x(v), archTop(v), Z + 15]], 0.26, 4);
      gd.tube([[x(u), archTop(u), Z + 15], [x(v), archTop(v), Z - 15]], 0.26, 4);
      const yv = archBottom(v);
      if (Math.min(yb, yv) > 63) {
        gd.tube([[x(u), yb, Z - 15], [x(v), yv, Z + 15]], 0.26, 4);
        gd.tube([[x(u), yb, Z + 15], [x(v), yv, Z - 15]], 0.26, 4);
      }
    }
  }
  // catwalks joining the two climbing lines at either end
  const dg = ctx.detail(MID, Z);
  dg.style(S([0.2, 0.21, 0.22], M.METAL, 0.5));
  for (const u of [-0.97, 0.97]) {
    dg.box(x(u), archTop(u) + 0.98, Z, 2.0, 0.2, 31);
    dg.style(S([0.4, 0.42, 0.44], M.METAL));
    for (const o of [-1, 1]) dg.tube([[x(u) + o, archTop(u) + 2.2, Z - 15], [x(u) + o, archTop(u) + 2.2, Z + 15]], 0.045, 4);
  }

  // deck: road strips, tracks, footway and cycleway following the centre line
  for (let i = 0; i < DECK_LINE.length - 1; i++) {
    const a = DECK_LINE[i], b = DECK_LINE[i + 1];
    const gd = ctx.geo((a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
    const dd = ctx.detail((a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const strip = (o0, o1, dy, style, uvx = null) => {
      gd.style(style);
      const p0 = side(i, o0, dy), p1 = side(i, o1, dy), p2 = side(i + 1, o1, dy), p3 = side(i + 1, o0, dy);
      const u0 = uvx ? uvx[0] : o0, u1 = uvx ? uvx[1] : o1;
      gd.quad(p0, p1, p2, p3, [[u0, i * 9], [u1, i * 9], [u1, i * 9 + len], [u0, i * 9 + len]]);
    };
    for (const c of [-10.5, -3.5, 3.5, 10.5]) strip(c - 3.5, c + 3.5, 0.06, S([0.05, 0.05, 0.055], M.ASPHALT, 3.5 / 20), [-3.5, 3.5]);
    strip(16.5, 21, 0.06, S([0.05, 0.05, 0.055], M.ASPHALT, 2.25 / 20), [-2.25, 2.25]);
    strip(-22, -15, 0.02, S([0.11, 0.085, 0.065], M.CONCRETE));
    strip(-24.5, -22, 0.16, S([0.45, 0.4, 0.33], M.CONCRETE));
    strip(14, 16.5, 0.2, S([0.4, 0.36, 0.3], M.CONCRETE));
    strip(21, 24.5, 0.16, S([0.3, 0.14, 0.09], M.CONCRETE));
    strip(-15, -14, 0.2, S([0.4, 0.36, 0.3], M.CONCRETE));
    // fascia girders and underside
    gd.style(steel);
    for (const o of [-24.5, 24.5]) {
      const p0 = side(i, o, -1.9), p1 = side(i + 1, o, -1.9), p2 = side(i + 1, o, 0.2), p3 = side(i, o, 0.2);
      if (o > 0) gd.quad(p1, p0, p3, p2);
      else gd.quad(p0, p1, p2, p3);
    }
    gd.quad(side(i + 1, -24.5, -1.9), side(i + 1, 24.5, -1.9), side(i, 24.5, -1.9), side(i, -24.5, -1.9));
    gd.tube([side(i, -24.5, -2.1), side(i, 24.5, -2.1)], 0.5, 4);
    // rails and sleepers
    for (const c of [-20.2, -16.8]) {
      dd.style(S([0.22, 0.17, 0.12], M.METAL));
      for (const o of [-0.72, 0.72]) dd.tube([side(i, c + o, 0.16), side(i + 1, c + o, 0.16)], 0.07, 4, { caps: false });
      const md = ctx.micro((a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
      md.style(S([0.14, 0.1, 0.07], M.WOOD));
      for (let s = 0; s < len; s += 0.75) {
        const t = s / len;
        md.at(lerp(a[0], b[0], t), lerp(a[1], b[1], t) + 0.02, lerp(a[2], b[2], t), facing(DECK_T[i][0], DECK_T[i][1]), () => md.box(-c, 0, 0, 2.4, 0.09, 0.26));
      }
    }
    // parapets: posts, rails and an anti-climb mesh of bars
    dd.style(S([0.18, 0.2, 0.22], M.METAL));
    for (const o of [-24.4, -22, 21, 24.4]) {
      dd.tube([side(i, o, 1.35), side(i + 1, o, 1.35)], 0.07, 4, { caps: false });
      dd.tube([side(i, o, 0.75), side(i + 1, o, 0.75)], 0.035, 4, { caps: false });
      const md = ctx.micro((a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
      md.style(S([0.18, 0.2, 0.22], M.METAL));
      for (let s = 0; s < len; s += 0.65) {
        const t = s / len;
        const p = side(i, o), q = side(i + 1, o);
        md.box(lerp(p[0], q[0], t), lerp(p[1], q[1], t) + 0.1, lerp(p[2], q[2], t), 0.045, 1.25, 0.045);
      }
    }
    // lamp standards
    if (i % 3 === 0) {
      for (const o of [-14.5, 15.2]) {
        const p = side(i, o, 0.2);
        const s = o < 0 ? 1 : -1;
        const q = side(i, o + s * 2.4, 8.4);
        dd.style(S([0.14, 0.16, 0.17], M.METAL));
        dd.tube([p, [p[0], p[1] + 8, p[2]], q], [0.14, 0.09, 0.07], 6);
        dd.style(S([1.0, 0.72, 0.36], M.LAMP, 0, 0.12));
        dd.sphere(q[0], q[1] - 0.12, q[2], 0.35, 0.16, 0.25, 8, 5);
        if (i % 6 === 0) ctx.lamp(q[0], q[1] - 0.4, q[2], [1.0, 0.68, 0.32], 11, 0.5);
      }
    }
    // piers under the approaches
    const onSpan = a[0] > BRIDGE.x0 - 8 && a[0] < BRIDGE.x1 + 8 && Math.abs(a[2] - Z) < 2;
    if (!onSpan && i % 3 === 1 && a[1] > 9) {
      const gy = ctx.h(a[0], a[2]);
      gd.style(S([0.46, 0.38, 0.27], M.ASHLAR, 0.4));
      for (const o of [-18, 18]) {
        const p = side(i, o);
        gd.box(p[0], gy - 1, p[2], 4.2, a[1] - 3 - gy, 4.2);
        gd.rbox(p[0], a[1] - 4, p[2], 5.2, 2.0, 5.2, 0.3);
        ctx.block(p[0], p[2], 2.4, 2.4, 0, a[1] - 2);
      }
      gd.tube([side(i, -18, -3), side(i, 18, -3)], 1.0, 4);
    }
    ctx.block((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, len / 2 + 0.5, 25, Math.atan2(DECK_T[i][0], DECK_T[i][1]) - Math.PI / 2, -1e6);
  }

  // abutments and the four granite pylons
  for (const [px, dir] of [[BRIDGE.x0, -1], [BRIDGE.x1, 1]]) {
    const gd = ctx.geo(px, Z);
    const dd = ctx.detail(px, Z);
    gd.style(S([0.44, 0.35, 0.25], M.ASHLAR, 0.45));
    gd.box(px + dir * 6, -6, Z, 24, 22, 44);
    gd.style(S([0.5, 0.4, 0.28], M.ASHLAR, 0.45));
    for (const o of [-28, 28]) {
      const cx = px + dir * 6, cz = Z + o;
      const rect = (w, d, y) => [[cx - w, y, cz + d], [cx + w, y, cz + d], [cx + w, y, cz - d], [cx - w, y, cz - d]];
      const rings = [rect(9.5, 7.5, -4), rect(9.5, 7.5, 7), rect(8.4, 6.4, 8), rect(7.4, 5.6, 62), rect(7.9, 6.1, 63), rect(7.9, 6.1, 65), rect(6.6, 5.0, 65.5), rect(6.2, 4.7, 82), rect(7.0, 5.4, 83), rect(7.0, 5.4, 85), rect(5.4, 4.0, 85.5), rect(5.2, 3.8, 89)];
      for (let i = 0; i < rings.length - 1; i++) {
        for (let k = 0; k < 4; k++) gd.quad(rings[i][k], rings[i][(k + 1) % 4], rings[i + 1][(k + 1) % 4], rings[i + 1][k]);
      }
      gd.polygon(rings[rings.length - 1], false);
      // tall arched slits, a lookout parapet and a flagpole
      for (const [fx_, fz, ww, yaw] of [[0, 1, 5.2, 0], [0, -1, 5.2, Math.PI], [1, 0, 3.8, Math.PI / 2], [-1, 0, 3.8, -Math.PI / 2]]) {
        const depth = fx_ ? 6.4 : 4.7;
        for (let q = -1; q <= 1; q++) {
          dd.at(cx + fx_ * depth, 0, cz + fz * depth, yaw, () => {
            windowAt(dd, q * ww * 0.45, 72.5, 0.06, 0.9, 6.5, { frame: [0.3, 0.22, 0.14], lit: R.chance(0.3) ? 0.2 : 0.0, sill: true });
          });
        }
      }
      for (let k = -3; k <= 3; k++) {
        dd.style(S([0.5, 0.4, 0.28], M.ASHLAR, 0.2));
        for (const o2 of [-3.8, 3.8]) dd.box(cx + k * 1.6, 89, cz + o2, 0.9, 1.2, 0.6);
        dd.box(cx - 5.2, 89, cz + k * 1.1, 0.6, 1.2, 0.7);
        dd.box(cx + 5.2, 89, cz + k * 1.1, 0.6, 1.2, 0.7);
      }
      ctx.block(cx, cz, 9.5, 7.5, 0, 91);
      if (px === BRIDGE.x0) mill(life, ctx, ['man', 'woman', 'photog'], cx, cz, 4.4, 3.0, 8, { y: 89.05, act: [ACT.idle, ACT.photo] });
    }
  }

  // flags at the crown: one rippled sheet each, swinging on its pole
  for (const sz of [-15, 15]) {
    const fy = archTop(0) + 1.2;
    dg.style(S([0.7, 0.7, 0.72], M.METAL));
    dg.cylinder(MID, fy, Z + sz, 0.16, 0.08, 11, 8);
    const cloth = new Geo();
    // u runs out from the mast, v up the hoist; layer lifts each charge off the one below
    const at = (u, v, face, layer = 0) => [-5.4 * u, 7.4 + 3.4 * v - 0.16 * u * u, Math.sin(u * 7.5) * 0.3 * u + face * (1 + layer)];
    const sheet = (face, layer, pts) => {
      const q = pts.map(([u, v]) => at(u, v, face, layer));
      if (q.length === 3) { cloth.triangle(q[0], q[1], q[2]); cloth.triangle(q[0], q[2], q[1]); }
      else { cloth.quad(q[0], q[1], q[2], q[3]); cloth.quad(q[3], q[2], q[1], q[0]); }
    };
    // a band from (u0,v0) to (u1,v1), cut into short pieces so it follows the ripple
    const band = (face, layer, u0, v0, u1, v1, wu, wv) => {
      for (let i = 0; i < 8; i++) {
        const a = i / 8, b = (i + 1) / 8;
        const p0 = [lerp(u0, u1, a), lerp(v0, v1, a)], p1 = [lerp(u0, u1, b), lerp(v0, v1, b)];
        sheet(face, layer, [[p0[0] - wu, p0[1] - wv], [p1[0] - wu, p1[1] - wv], [p1[0] + wu, p1[1] + wv], [p0[0] + wu, p0[1] + wv]]);
      }
    };
    cloth.style(S(sz < 0 ? [0.008, 0.022, 0.16] : [0.008, 0.03, 0.18], M.FABRIC, 0));
    for (let i = 0; i < 14; i++) sheet(0, 0, [[i / 14, 0], [(i + 1) / 14, 0], [(i + 1) / 14, 1], [i / 14, 1]]);
    for (const face of [-0.025, 0.025]) {
      cloth.style(S([0.8, 0.8, 0.8], M.PLAIN, 0.8));
      band(face, 0, 0.012, 0.515, 0.448, 0.985, 0, 0.045);
      band(face, 0, 0.012, 0.985, 0.448, 0.515, 0, 0.045);
      cloth.style(S([0.6, 0.015, 0.015], M.PLAIN, 0.8));
      band(face, 0.35, 0.02, 0.52, 0.44, 0.98, 0, 0.016);
      band(face, 0.35, 0.02, 0.98, 0.44, 0.52, 0, 0.016);
      cloth.style(S([0.8, 0.8, 0.8], M.PLAIN, 0.8));
      band(face, 0.7, 0.0, 0.75, 0.46, 0.75, 0, 0.082);
      band(face, 0.7, 0.23, 0.5, 0.23, 1.0, 0.042, 0);
      cloth.style(S([0.6, 0.015, 0.015], M.PLAIN, 0.8));
      band(face, 1.05, 0.0, 0.75, 0.46, 0.75, 0, 0.048);
      band(face, 1.05, 0.23, 0.5, 0.23, 1.0, 0.024, 0);
      cloth.style(S([0.82, 0.82, 0.8], M.PLAIN, 0.8));
      const star = (u, v, r) => {
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * TAU, b = ((k + 0.5) / 7) * TAU, c = ((k + 1) / 7) * TAU;
          const q = (ang, rr) => [u + (Math.cos(ang) * rr) / 5.4, v + (Math.sin(ang) * rr) / 3.4];
          sheet(face, 0.4, [[u, v], q(a, r * 0.45), q(b, r)]);
          sheet(face, 0.4, [[u, v], q(b, r), q(c, r * 0.45)]);
        }
      };
      star(0.23, 0.26, 0.52);
      for (const [u, v, r] of [[0.74, 0.84, 0.24], [0.63, 0.55, 0.24], [0.87, 0.6, 0.24], [0.75, 0.17, 0.26], [0.8, 0.45, 0.14]]) star(u, v, r);
    }
    const mast = ctx.node(MID, fy, Z + sz, -0.11);
    ctx.mesh(cloth, { parent: mast, shadow: 0b0001, name: 'flag' });
    ctx.on((t) => {
      mast.rotation.y = -0.11 + Math.sin(t * 1.9 + sz) * 0.1 + Math.sin(t * 4.7 + sz * 2) * 0.035;
      mast.updateMatrixWorld(true);
    });
  }
  for (const u of [-0.5, 0, 0.5]) {
    dg.style(S([1.0, 0.15, 0.05], M.LAMP, 0, 0.5));
    for (const sz of [-15, 15]) dg.sphere(x(u), archTop(u) + 2.6, Z + sz, 0.3, 0.3, 0.3, 8, 6);
  }

  // ---- traffic ---------------------------------------------------------------
  const lanes = [[-1.75, 1.75], [-5.25, 5.25], [-8.75, 8.75], [-12.25, 12.25]];
  lanes.forEach(([a, b], li) => {
    const path = circuit(ctx, a, b, 13 + li * 1.5);
    const n = Math.floor(path.length / 62);
    for (let i = 0; i < n; i++) {
      const kind = R.pick(['car', 'car', 'hatch', 'suv', 'car', 'taxi', 'hatch', li === 3 ? 'bus' : 'suv']);
      life.drive(ctx, kind, path, { speed: 13 - li * 0.5, offset: (i / n) * path.length + R.range(-14, 14), tint: R.pick(CARS), yOff: 0.07 });
    }
  });
  const buses = circuit(ctx, 18.75, 18.75, 12);
  for (let i = 0; i < 12; i++) life.drive(ctx, 'bus', buses, { speed: 10, offset: (i / 12) * buses.length, tint: R.pick([[0.02, 0.1, 0.35], [0.75, 0.75, 0.7]]), yOff: 0.07 });
  const rail = circuit(ctx, -20.2, -16.8, 12);
  for (let t = 0; t < 3; t++) {
    for (let c = 0; c < 4; c++) life.drive(ctx, 'metro', rail, { speed: 15, offset: (t / 3) * rail.length + 40 - c * 20.3, yOff: 0.05 });
  }

  // walkers and cyclists on the outer paths
  const foot = new Path(ctx, DECK_LINE.map((p, i) => side(i, -23.2, 0.18)), { closed: false, smooth: false });
  stroll(life, ctx, ['man', 'woman', 'photog', 'man'], foot, 110, { lane: 0.6, speed: [0.9, 1.5] });
  const cycle = new Path(ctx, DECK_LINE.map((p, i) => side(i, 22.8, 0.18)), { closed: false, smooth: false });
  for (let i = 0; i < 22; i++) {
    life.drive(ctx, 'bike', cycle, { speed: R.range(4, 6.5), offset: (i / 22) * cycle.length * 2, lane: R.range(-0.8, 0.8), tint: R.pick(CARS), riders: [{ kind: R.pick(['man', 'woman']), x: -0.05, y: 0.28, z: 0, act: ACT.cycle }] });
  }

  // lines of climbers roped to the rails: up one chord, over the crown, back down the other
  const climb = [];
  for (let k = 0; k <= 56; k++) { const u = -0.97 + (1.94 * k) / 56; climb.push([x(u), archTop(u) + 1.2, Z - 15]); }
  for (let k = 56; k >= 0; k--) { const u = -0.97 + (1.94 * k) / 56; climb.push([x(u), archTop(u) + 1.2, Z + 15]); }
  const route = new Path(ctx, climb, { closed: true, step: 0.5, smooth: false });
  // (the first group is timed to stand at the crown as the flight passes)
  const crown = HALF * 0.97 * 1.02;
  [crown - 0.55 * 73, crown * 3 + 40, route.length * 0.12, route.length * 0.63].forEach((s0, grp) => {
    for (let i = 0; i < 13; i++) {
      life.walk(ctx, 'hiker', route, { speed: 0.55, offset: s0 - i * 1.35, lane: 0, tint: grp % 2 ? [0.07, 0.11, 0.19] : [0.1, 0.14, 0.2], scale: 1 });
    }
  });
}

// ===========================================================================
// the harbour: water, ferries, yachts, the wreck of a midget submarine
// ===========================================================================
function cruise(ctx, life, water, kind, at, { speed, half, wid, scale = 1, tint = null }) {
  const bob = (x, z) => SEA + Math.sin(x * 0.13) * 0.02;
  life.custom(ctx, 'v', kind, (t, out) => {
    const q = at(t);
    out.x = q.x; out.z = q.z;
    out.y = bob(q.x, q.z) + Math.sin(t * 1.1 + q.x * 0.2) * 0.06;
    out.yaw = heading(q.hx, q.hz);
    out.phase = 0;
  }, { tint: tint || [0.7, 0.7, 0.7], scale });
  water.boat(W, (t) => {
    const q = at(t);
    const l = Math.hypot(q.hx, q.hz) || 1;
    return { x: q.x, z: q.z, y: SEA, hx: q.hx / l, hz: q.hz / l, speed: q.speed ?? speed };
  }, half * scale, wid * scale);
}

// shuttles along a line and eases to a stop at each wharf (double-ended hulls need not turn)
function shuttle(path, speed, s0) {
  const o = {};
  return (t) => {
    const L = path.length;
    let s = (((s0 + speed * t) % (2 * L)) + 2 * L) % (2 * L);
    const dir = s > L ? -1 : 1;
    if (s > L) s = 2 * L - s;
    const ease = 26;
    const e = s < ease ? (s * s) / (2 * ease) + ease / 2 : s > L - ease ? L - ((L - s) * (L - s)) / (2 * ease) - ease / 2 : s;
    path.at(e, o);
    const sp = speed * clamp(Math.min(s, L - s) / ease, 0.05, 1);
    return { x: o.x, z: o.z, hx: o.hx * dir, hz: o.hz * dir, speed: sp };
  };
}

function harbour(ctx, world, life, water, fx) {
  const R = rng(6303);
  water.area(W, 'harbour', {
    x0: 1440, x1: 2140, z0: -900, z1: 900, step: 4.2, level: SEA,
    inside: (x, z) => x > shoreCity(z) - 2.5 && x < shoreNorth(z) + 2.5,
    shore: (x, z) => Math.max(0, Math.min(x - shoreCity(z), shoreNorth(z) - x)),
    flow: () => [0.02, 0.14],
  });
  water.river(W, 'harbour', rimChannel, { speed: 3.2, widen: 1.25, lift: -0.02 });

  // sea walls along the city shore and rocks along the north side
  const wall = [];
  for (let z = -640; z <= 640; z += 0.25) {
    const x = shoreCity(z);
    const q = wall[wall.length - 1];
    if (!q || Math.hypot(x - q[0], z - q[1]) > 3.2) wall.push([x, z]);
  }
  // one continuous wall: normals are mitred at every joint and the courses run on
  const segN = [];
  for (let i = 0; i < wall.length - 1; i++) {
    const a = wall[i], b = wall[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    segN.push([(b[1] - a[1]) / len, -(b[0] - a[0]) / len, len]);
  }
  const joint = wall.map((q, i) => {
    const m = segN[Math.max(0, i - 1)], n = segN[Math.min(segN.length - 1, i)];
    const ax = m[0] + n[0], az = m[1] + n[1], l = Math.hypot(ax, az) || 1;
    const k = 1 / Math.max(0.45, (ax / l) * n[0] + (az / l) * n[1]);
    return [(ax / l) * k, (az / l) * k];
  });
  let run = 0;
  for (let i = 0; i < wall.length - 1; i++) {
    const a = wall[i], b = wall[i + 1], na = joint[i], nb = joint[i + 1];
    const u0 = run, u1 = (run += segN[i][2]);
    const A_ = (o, y) => [a[0] + na[0] * o, y, a[1] + na[1] * o];
    const B_ = (o, y) => [b[0] + nb[0] * o, y, b[1] + nb[1] * o];
    const g = ctx.detail(a[0], a[1]);
    g.style(S([0.4, 0.3, 0.19], M.ASHLAR, 0.35));
    g.quad(A_(2.0, -3.0), B_(2.0, -3.0), B_(1.1, 3.42), A_(1.1, 3.42), [[u0, 0], [u1, 0], [u1, 6.5], [u0, 6.5]]);
    g.quad(B_(2.0, -3.0), A_(2.0, -3.0), A_(1.1, 3.42), B_(1.1, 3.42), [[u1, 0], [u0, 0], [u0, 6.5], [u1, 6.5]]);
    g.style(S([0.46, 0.38, 0.27], M.ASHLAR, 0.25));
    g.quad(A_(1.25, 3.5), B_(1.25, 3.5), B_(-0.6, 3.5), A_(-0.6, 3.5), [[u0, 0], [u1, 0], [u1, 1.85], [u0, 1.85]]);
    g.quad(A_(-0.6, 3.5), B_(-0.6, 3.5), B_(1.25, 3.5), A_(1.25, 3.5), [[u0, 0], [u1, 0], [u1, 1.85], [u0, 1.85]]);
    g.tube([A_(1.2, 3.46), B_(1.2, 3.46)], 0.2, 4, { caps: false });
    // iron mooring rings and the tide's weed line
    if (i % 4 === 0) {
      g.style(S([0.03, 0.025, 0.02], M.METAL, 0.8));
      g.sphere(...A_(1.72, 1.9), 0.14, 0.18, 0.14, 8, 5);
    }
    g.style(S([0.07, 0.1, 0.05], M.ROCK, 0.9));
    g.quad(A_(1.77, SEA - 0.5), B_(1.77, SEA - 0.5), B_(1.68, SEA + 0.42), A_(1.68, SEA + 0.42), [[u0, 0], [u1, 0], [u1, 0.9], [u0, 0.9]]);
  }
  for (let i = 0; i < 1500; i++) {
    const z = R.range(-780, 760);
    const x = shoreNorth(z) + R.range(-3, 3.5);
    if (Math.abs(z) > x * TAN - 4) continue;
    const n = rimChannel.near(x, z);
    if (n.d < n.w * 0.6) continue;
    rock(ctx, x, z, R.range(0.5, 2.2), [0.34, 0.19, 0.09], { y: SEA + R.range(-0.5, 0.9) });
  }
  // channel markers
  for (let i = 0; i < 16; i++) {
    const z = -560 + i * 70;
    const x = lerp(shoreCity(z), shoreNorth(z), i % 2 ? 0.2 : 0.82);
    const g = ctx.detail(x, z);
    g.style(S(i % 2 ? [0.55, 0.02, 0.01] : [0.01, 0.28, 0.08], M.PAINT, 0.4));
    g.cylinder(x, SEA - 0.6, z, 1.0, 0.8, 1.5, 12, true);
    g.cylinder(x, SEA + 0.9, z, 0.12, 0.1, 2.2, 6);
    g.cylinder(x, SEA + 2.4, z, 0.45, 0.05, 0.8, 10);
    g.style(S([1.0, 0.8, 0.4], M.LAMP, 0, 0.3));
    g.sphere(x, SEA + 3.3, z, 0.16, 0.16, 0.16, 8, 5);
  }

  // ---- ferries ---------------------------------------------------------------
  // the one the flight runs beside: under the arch, past the shells
  const hero = new Path(ctx, [[1778, -600], [1777, -320], [1776, -188], [1779, -20], [1784, 110], [1778, 300], [1765, 520]], { closed: false, y: SEA });
  const heroAt = shuttle(hero, 10.5, 414 - 10.5 * 73.4);
  cruise(ctx, life, water, 'ferry', heroAt, { speed: 10.5, half: 14, wid: 4.5 });
  const routes = [
    [[[1536, -60], [1610, -62], [1700, -90], [1830, -170], [1930, -270], [2028, -300]], 7.5, 90],
    [[[1536, -36], [1630, -30], [1720, -4], [1850, 40], [1960, 130], [2028, 166]], 8, 300],
    [[[1536, -108], [1620, -118], [1700, -230], [1760, -380], [1900, -470], [2016, -520]], 7, 520],
    [[[1536, -12], [1630, -4], [1690, 12], [1752, 70], [1850, 260], [1940, 330], [2036, 300]], 9, 40],
    [[[1640, -420], [1720, -330], [1880, -60], [1900, 200], [1860, 520]], 8.5, 700],
  ];
  routes.forEach(([pts, speed, s0]) => {
    const path = new Path(ctx, pts, { closed: false, y: SEA });
    cruise(ctx, life, water, 'ferry', shuttle(path, speed, s0), { speed, half: 14, wid: 4.5, scale: 0.92 });
  });
  // passengers on the ferry nearest the flight
  for (let i = 0; i < 46; i++) {
    const upper = i % 2 === 0;
    const lx = R.range(upper ? -7.8 : -9.4, upper ? 7.8 : 9.4), lz = (R.chance(0.5) ? 1 : -1) * R.range(2.4, upper ? 3.0 : 3.4);
    const ly = upper ? 4.28 : 1.64, off = R.range(-1.4, 1.4), ph = R() * TAU;
    life.custom(ctx, 'p', R.pick(['man', 'woman', 'photog']), (t, out) => {
      const q = heroAt(t);
      const l = Math.hypot(q.hx, q.hz) || 1, hx = q.hx / l, hz = q.hz / l;
      out.x = q.x + hx * lx - hz * lz;
      out.z = q.z + hz * lx + hx * lz;
      out.y = SEA + ly + Math.sin(t * 1.1 + q.x * 0.2) * 0.06;
      out.yaw = heading(-hz * Math.sign(lz), hx * Math.sign(lz)) + off * 0.4;
      out.phase = (t * 1.3 + ph) % TAU;
    }, { act: R.pick([ACT.idle, ACT.idle, ACT.photo, ACT.wave]) });
  }

  // ---- yachts ------------------------------------------------------------------
  const SAILS = [[0.88, 0.86, 0.8], [0.88, 0.86, 0.8], [0.8, 0.1, 0.03], [0.05, 0.22, 0.55], [0.92, 0.62, 0.05], [0.88, 0.86, 0.8], [0.1, 0.42, 0.22]];
  const loops = [[1850, 330, 40, 120], [1930, -70, 60, 110], [1860, -500, 90, 90], [1930, 430, 50, 70], [1680, 330, 50, 70], [1700, -330, 40, 60], [1950, -400, 50, 60], [1670, -560, 50, 60], [1860, 110, 34, 90], [1990, 300, 24, 80], [1860, 620, 100, 90], [1840, -660, 100, 70], [1670, 520, 40, 60], [1950, 20, 40, 50], [1850, -260, 36, 70], [2000, -180, 26, 60]];
  loops.forEach(([cx, cz, rx, rz], i) => {
    const speed = 2.6 + (i % 4) * 0.9;
    const per = TAU * Math.sqrt((rx * rx + rz * rz) / 2);
    const w = (speed / per) * TAU * (i % 2 ? -1 : 1);
    const ph = i * 2.13;
    for (let k = 0; k < (i < 4 ? 3 : 1); k++) {
      const a0 = ph + k * 0.45, grow = 1 - k * 0.14;
      cruise(ctx, life, water, 'sailboat', (t) => {
        const a = a0 + w * t;
        return { x: cx + Math.cos(a) * rx * grow, z: cz + Math.sin(a) * rz * grow, hx: -Math.sin(a) * rx * Math.sign(w), hz: Math.cos(a) * rz * Math.sign(w) };
      }, { speed, half: 5, wid: 1.6, scale: 0.8 + ((i + k) % 3) * 0.16, tint: SAILS[(i + k) % SAILS.length] });
    }
  });
  // water taxis cutting across
  [[[1545, -80], [1760, -150], [1990, -250]], [[1620, 440], [1780, 360], [2000, 220]], [[1630, -300], [1800, -420], [2000, -440]]].forEach((pts, i) => {
    const path = new Path(ctx, pts, { closed: false, y: SEA });
    cruise(ctx, life, water, 'fishing', shuttle(path, 11, i * 170), { speed: 11, half: 7, wid: 2.3, scale: 0.55 });
  });
  // gulls over the quay and the ferries' wakes
  for (let i = 0; i < 70; i++) {
    const cx = i < 30 ? R.range(1500, 1580) : R.range(1600, 1980), cz = i < 30 ? R.range(-110, 0) : R.range(-300, 300);
    const rad = R.range(8, 34), h = R.range(7, 30), w = R.range(0.2, 0.45) * R.sign(), ph = R() * TAU;
    life.custom(ctx, 'b', 'gull', (t, out) => {
      const a = ph + w * t;
      out.x = cx + Math.cos(a) * rad + Math.sin(t * 0.13 + ph) * 8;
      out.z = cz + Math.sin(a) * rad;
      out.y = h + Math.sin(t * 0.5 + ph) * 3;
      out.yaw = heading(-Math.sin(a) * Math.sign(w), Math.cos(a) * Math.sign(w));
      out.phase = (t * 7 + ph) % TAU;
    }, { act: R.chance(0.6) ? BACT.soar : BACT.flap });
  }
  for (let i = 0; i < 46; i++) {
    const z = R.range(-120, 40);
    const x = z < -6 && z > -122 ? 1499.2 : shoreCity(z) - 1.0;
    if (Math.abs(x - shoreCity(z)) > 3) continue;
    life.bird(ctx, 'gull', x - 0.2, 3.7, z, R() * TAU, { act: R.pick([BACT.perch, BACT.waddle]) });
  }

  // ---- the water column on the cut face -----------------------------------------
  const bed = (x, d) => ctx.h(x, faceA(x) + d);
  // kelp and sponges along the foot of the glass
  for (let i = 0; i < 1900; i++) {
    const x = R.range(1600, 2010), d = 0.8 + Math.pow(R(), 1.6) * 34, z = faceA(x) + d;
    if (noise2(x * 0.09, d * 0.16) < 0.04 && i % 5) continue;
    const y = ctx.h(x, z);
    if (y > -5) continue;
    if (Math.abs(x - 1821) < 16 && d < 12) continue;
    if (i % 5 === 0) { const size = R.range(0.5, 2.2); rock(ctx, x, faceA(x) + Math.max(d, size * 1.6), size, [0.15, 0.11, 0.07], { y: y + 0.2 }); }
    else ctx.add(R.pick(['reed', 'fern', 'reed']), x, y - 0.2, z, R() * TAU, [R.range(0.8, 1.6), R.range(1.2, 3.4), R.range(0.8, 1.6)], R.pick([[0.3, 0.34, 0.12], [0.42, 0.24, 0.07], [0.16, 0.3, 0.2], [0.4, 0.14, 0.1], [0.24, 0.2, 0.08]]));
  }
  midgetSub(ctx, R, life, 1822, faceA(1822) + 8.5);
  // schools of silver fish
  [[1795, -17, 8, 5.0, 260], [1848, -22, 10, 6.0, 300], [1905, -11, 11, 6.5, 220], [1740, -8, 7, 3.6, 130], [1822, -6, 6, 3.0, 90]].forEach(([sx, sy, sd, sr, n], k) => {
    const sz = faceA(sx) + sd;
    for (let i = 0; i < n; i++) {
      const u = R(), v = R();
      const h = (v - 0.5) * sr * 1.5;
      const rr = (0.5 + u) * sr * (1 - Math.pow(h / (sr * 1.1), 2) * 0.5);
      const a0 = R() * TAU, w = (0.55 + R.range(-0.06, 0.06)) * (k % 2 ? -1 : 1);
      life.custom(ctx, 'f', 'fish', (t, out) => {
        const a = a0 + w * t;
        out.x = sx + Math.cos(a) * rr + Math.sin(t * 0.13 + k) * 7;
        out.z = sz + Math.sin(a) * rr * 0.62;
        out.y = sy + h + Math.sin(t * 0.9 + a0) * 0.22;
        out.yaw = heading(-Math.sin(a) * Math.sign(w), Math.cos(a) * 0.62 * Math.sign(w));
      }, { tint: [R.range(1.0, 1.3), R.range(1.15, 1.4), R.range(1.25, 1.5)], scale: R.range(0.55, 0.9) });
    }
  });
  // snapper, kingfish and little bright parties
  for (let i = 0; i < 46; i++) {
    const cx = R.range(1620, 1990), d = R.range(2, 16), cz = faceA(cx) + d, cy = Math.min(-3, bed(cx, d) + R.range(2, 12));
    const rx = R.range(5, 16), w = R.range(0.1, 0.28) * R.sign(), a0 = R() * TAU;
    const tint = R.pick([[1.1, 0.45, 0.3], [0.7, 0.85, 1.0], [1.1, 0.9, 0.1], [0.3, 0.5, 0.9], [1.0, 0.7, 0.5]]);
    const n = R.int(1, 6), sc = R.range(0.45, 1.3);
    for (let k = 0; k < n; k++) {
      const da = k * 0.11, dy = R.range(-0.6, 0.6), dr = R.range(-0.8, 0.8);
      life.custom(ctx, 'f', 'fish', (t, out) => {
        const a = a0 + w * t - da;
        out.x = cx + Math.cos(a) * (rx + dr);
        out.z = cz + Math.sin(a) * Math.min(d - 1.2, 4.5);
        out.y = cy + dy + Math.sin(t * 1.1 + k) * 0.2;
        out.yaw = heading(-Math.sin(a) * rx * Math.sign(w), Math.cos(a) * Math.min(d - 1.2, 4.5) * Math.sign(w));
      }, { tint, scale: sc });
    }
  }
  // a bloom of jellyfish drifting up and down beside the glass
  for (let i = 0; i < 150; i++) {
    const x = i < 96 ? 1850 + R.gauss() * 28 : R.range(1640, 1990);
    const z = faceA(x) + R.range(1.2, 13), y = R.range(-17, -2.2), ph = R() * TAU;
    life.custom(ctx, 'f', 'jelly', (t, out) => {
      out.x = x + Math.sin(t * 0.07 + ph) * 2.2;
      out.z = z + Math.sin(t * 0.11 + ph * 2) * 0.6;
      out.y = y + Math.sin(t * 0.34 + ph) * 1.4;
      out.yaw = ph;
    }, { scale: R.range(0.28, 0.9) });
  }
  fx.add(W, 'motes', 1822, -14, faceA(1822) + 7, { radius: 9, count: 500 });
}

// a small wartime submarine on the sand shoal, plates sprung and weed-grown,
// being surveyed by a pair of divers under their work lamps
function midgetSub(ctx, R, life, x, z) {
  const y = ctx.h(x, z) + 0.95;
  const g = ctx.detail(x, z);
  const rust = S([0.46, 0.22, 0.085], M.ROCK, 0.22);
  const plate = S([0.3, 0.2, 0.12], M.ROCK, 0.1);
  g.at(x, y, z, -HALF_ANGLE + 0.06, () => {
    g.style(rust);
    const st = [[-12, 0.18], [-11, 0.42], [-8.6, 0.82], [-5, 0.92], [5, 0.92], [8.4, 0.84], [10.4, 0.62], [11.6, 0.2]];
    const rings = st.map(([px, r]) => Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU; return [px, Math.cos(a) * r, Math.sin(a) * r]; }));
    g.loft(rings, { closed: true, caps: true, smooth: true, flip: false });
    g.style(plate);
    for (const px of [-8.6, -5, -1.5, 2, 5, 8]) g.at(px, 0, 0, 0, () => g.lathe(0, -0.08, 0, [[0.95, 0], [0.98, 0.08], [0.95, 0.16]], 24), 1, 0, Math.PI / 2);
    // rivet seams, hatches and the torn bow caps
    g.style(S([0.62, 0.44, 0.2], M.METAL, 0.8));
    for (let px = -8; px <= 8; px += 0.42) for (const a of [-0.7, 0.7]) g.sphere(px, Math.cos(a) * 0.93, Math.sin(a) * 0.93, 0.035, 0.035, 0.035, 5, 3);
    for (const px of [-3.6, 3.4]) { g.cylinder(px, 0.86, 0, 0.42, 0.42, 0.14, 16, true); g.cylinder(px, 1.0, 0, 0.12, 0.12, 0.06, 8, true); }
    for (const s of [-0.34, 0.34]) { g.at(11.45, s, 0, 0, () => g.lathe(0, -0.1, 0, [[0.22, 0], [0.25, 0.2]], 14), 1, 0, Math.PI / 2); }
    g.style(rust);
    // conning tower with its periscopes
    g.rbox(-0.5, 0.75, 0, 2.6, 1.15, 0.85, 0.32);
    g.style(S([0.85, 0.7, 0.38], M.GOLD, 0.6, 0.05));
    for (const s of [-1, 1]) for (const px of [-1.2, -0.5, 0.2]) g.sphere(px, 1.4, s * 0.43, 0.11, 0.11, 0.04, 10, 6);
    g.cylinder(-0.9, 1.9, 0, 0.09, 0.07, 1.5, 8, true);
    g.cylinder(0.2, 1.9, 0, 0.06, 0.05, 0.9, 8, true);
    g.tube([[-8, 0.9, 0], [-1.8, 1.9, 0]], 0.035, 4);
    g.tube([[8, 0.9, 0], [0.8, 1.9, 0]], 0.035, 4);
    // stern planes and the twin screws in their guard
    g.style(plate);
    for (const s of [-1, 1]) { g.box(-10.8, -0.05, s * 0.9, 1.2, 0.1, 0.9); g.box(-10.8, s * 0.8 - 0.4, 0, 1.2, 0.85, 0.08); }
    g.style(S([0.75, 0.52, 0.18], M.GOLD, 0.7));
    for (const k of [-12.35, -12.65]) for (let b = 0; b < 3; b++) g.at(k, 0, 0, 0, () => g.box(0, 0.05, 0, 0.07, 0.6, 0.2), 1, (b / 3) * TAU + (k < -12.5 ? 1 : 0), 0);
    g.style(plate);
    const hoop = Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * TAU; return [-12.5, Math.cos(a) * 0.8, Math.sin(a) * 0.8]; });
    g.tube(hoop, 0.06, 5, { caps: false, up: [1, 0, 0] });
    // growth: weed pads, sponges, pale barnacle crusts
    const GROWTH = [[0.1, 0.3, 0.14], [0.12, 0.34, 0.18], [0.75, 0.28, 0.06], [0.45, 0.12, 0.3], [0.62, 0.66, 0.5], [0.62, 0.66, 0.5]];
    for (let i = 0; i < 170; i++) {
      const px = R.range(-11, 11), a = R.range(-1.25, 1.25), c = R.pick(GROWTH);
      g.style(S(c, M.ROCK, 0.7));
      const big = c[0] > 0.6 && c[1] > 0.5 ? 0.45 : 1;
      g.sphere(px, Math.cos(a) * 0.91, Math.sin(a) * 0.91, R.range(0.07, 0.3) * big, R.range(0.04, 0.16) * big, R.range(0.07, 0.28) * big, 7, 4);
    }
  }, 1, 0, 0.05);
  for (let i = 0; i < 26; i++) {
    const rx = x + R.range(-13, 13), dz = R.range(-1.5, 4.5);
    rock(ctx, rx, z - (rx - x) * TAN + dz + (Math.abs(dz) < 1.6 ? 2.6 : 0), R.range(0.25, 0.8), [0.2, 0.15, 0.1], {});
  }
  // survey lamps on tripods, staked grid lines
  for (const [k, off, col] of [[-9, -4.2, [1.0, 0.88, 0.66]], [1.5, -4.6, [0.72, 0.9, 1.0]], [10, -3.8, [1.0, 0.88, 0.66]]]) {
    const lx = x + k, lz = z - k * TAN + off, ly = ctx.h(lx, lz);
    g.style(S([0.55, 0.42, 0.05], M.PAINT, 0.5));
    for (let q = 0; q < 3; q++) { const a = (q / 3) * TAU; g.tube([[lx + Math.cos(a) * 0.5, ly, lz + Math.sin(a) * 0.5], [lx, ly + 1.3, lz]], 0.035, 5); }
    g.rbox(lx, ly + 1.28, lz, 0.5, 0.34, 0.34, 0.08);
    g.style(S(col, M.LAMP, 0, 2.2));
    g.sphere(lx, ly + 1.45, lz + 0.2, 0.14, 0.14, 0.06, 10, 6);
    ctx.lamp(lx, ly + 2.2, lz + 1.6, col, 13, 2.6);
  }
  g.style(S([0.85, 0.78, 0.35], M.PLAIN, 0.7));
  for (let k = -12; k <= 12; k += 4) {
    const p0 = [x + k, 0, z - k * TAN - 2.8], p1 = [x + k, 0, z - k * TAN + 2.8];
    p0[1] = ctx.h(p0[0], p0[2]) + 0.35; p1[1] = ctx.h(p1[0], p1[2]) + 0.35;
    g.cylinder(p0[0], p0[1] - 0.4, p0[2], 0.04, 0.04, 0.5, 6);
    g.tube([p0, [p0[0], p0[1] + 0.02, p0[2] + 0.4]], 0.018, 4);
  }
  // two divers and their bubbles
  for (const [k, off, h, ph] of [[-5.5, -3.0, 2.2, 0.4], [6.5, -2.4, 3.1, 2.9]]) {
    const cx = x + k, cz = z - k * TAN + off, cy = y + h;
    const pose = (t) => ({ x: cx + Math.sin(t * 0.17 + ph) * 1.8, y: cy + Math.sin(t * 0.43 + ph) * 0.35, z: cz - Math.sin(t * 0.17 + ph) * 1.8 * TAN });
    life.custom(ctx, 'p', 'rafter', (t, out) => {
      const q = pose(t);
      out.x = q.x; out.y = q.y - 0.9; out.z = q.z;
      out.yaw = heading(Math.sin(t * 0.11 + ph), 1);
      out.phase = (t * 2.1 + ph) % TAU;
    }, { act: ACT.work, tint: [0.03, 0.03, 0.035] });
    for (let i = 0; i < 16; i++) {
      const u0 = R(), wob = R() * TAU, sc = R.range(0.04, 0.11);
      life.custom(ctx, 'f', 'jelly', (t, out) => {
        const u = (u0 + t * 0.11) % 1;
        const q = pose(t - u * 3);
        out.x = q.x + Math.sin(t * 3 + wob) * 0.18 * (1 + u);
        out.y = q.y + 0.8 + u * Math.max(2, SEA - q.y - 1.5);
        out.z = q.z + Math.cos(t * 2.4 + wob) * 0.18;
        out.yaw = wob;
        out.hidden = u > 0.97;
      }, { scale: sc });
    }
  }
}

// ===========================================================================
// Circular Quay and the foreshore promenade
// ===========================================================================
function quay(ctx, life) {
  const R = rng(6404);
  const Q = QUAY;
  for (let k = 0; k < 5; k++) {
    const z = Q.z0 + 13 + k * 24;
    const g = ctx.detail(1515, z), m = ctx.micro(1515, z);
    g.style(S([0.24, 0.15, 0.08], M.BOARDS));
    g.box(1513, 1.45, z, 28, 0.35, 7.0);
    g.style(S([0.12, 0.08, 0.045], M.BARK));
    for (let x = 1501; x <= 1527; x += 4.2) for (const s of [-3.3, 3.3]) g.cylinder(x, -4, z + s, 0.22, 0.2, 5.8, 8, true);
    // ramp from the promenade
    g.style(S([0.3, 0.2, 0.1], M.BOARDS));
    g.quad([1496, 3.42, z + 2], [1500.5, 1.82, z + 2], [1500.5, 1.82, z - 2], [1496, 3.42, z - 2]);
    // curved canopy on slender posts
    g.style(S([0.74, 0.72, 0.66], M.CORRUGATED, 0.04));
    const arc = (s) => [Math.sin(s * 1.15) * 3.4 / Math.sin(1.15), 4.4 + Math.cos(s * 1.15) * 1.2];
    for (let i = 0; i < 12; i++) {
      const a = arc(-1 + i / 6), b = arc(-1 + (i + 1) / 6);
      g.quad([1503, a[1], z + a[0]], [1523, a[1], z + a[0]], [1523, b[1], z + b[0]], [1503, b[1], z + b[0]]);
      g.quad([1503, b[1] - 0.06, z + b[0]], [1523, b[1] - 0.06, z + b[0]], [1523, a[1] - 0.06, z + a[0]], [1503, a[1] - 0.06, z + a[0]]);
    }
    g.style(S([0.02, 0.14, 0.09], M.METAL));
    for (let x = 1504; x <= 1522; x += 6) for (const s of [-3.1, 3.1]) g.cylinder(x, 1.8, z + s, 0.09, 0.08, 3.2, 8, true);
    g.at(1502.8, 4.55, z, -Math.PI / 2, () => signBoard(g, ATLAS[k % 2 ? 'wharf' : 'ferryName'], 0, 0, 0, 4.6, 0.9, { emissive: 0.12, back: [0.02, 0.1, 0.07] }));
    m.style(S([0.7, 0.55, 0.05], M.PAINT, 0.4));
    for (const s of [-3.35, 3.35]) m.tube([[1500, 2.85, z + s], [1527, 2.85, z + s]], 0.05, 5);
    for (let x = 1501; x <= 1527; x += 2) for (const s of [-3.35, 3.35]) m.box(x, 1.8, z + s, 0.07, 1.05, 0.07);
    for (let x = 1505; x <= 1522; x += 5.5) m.at(x, 1.8, z - 2.2, 0, () => bench(m, 2.0));
    ctx.lamp(1514, 4.6, z, [1.0, 0.72, 0.4], 9, 0.8);
    g.style(S([1.0, 0.75, 0.42], M.LAMP, 0, 0.35));
    for (let x = 1506; x <= 1520; x += 7) g.box(x, 5.35, z, 0.9, 0.08, 0.3);
    for (let i = 0; i < 18; i++) life.person(ctx, R.pick(['man', 'woman', 'photog']), R.range(1502, 1526), 1.8, z + R.range(-2.8, 2.8), R() * TAU, { act: R.pick([ACT.idle, ACT.idle, ACT.photo]) });
    const walkway = new Path(ctx, [[1490, z + R.range(-1.5, 1.5)], [1498, z], [1500.6, z], [1525, z + R.range(-1, 1)]], { closed: false, y: (x) => (x < 1496 ? 3.42 : x < 1500.5 ? lerp(3.42, 1.82, (x - 1496) / 4.5) : 1.82), smooth: false });
    stroll(life, ctx, ['man', 'woman'], walkway, 6, { lane: 1.4 });
  }
  // terminal arcade behind the wharves
  const g = ctx.geo(1480, -58), d = ctx.detail(1480, -58);
  g.style(S([0.6, 0.45, 0.26], M.SANDSTONE));
  for (let z = Q.z0 + 4; z <= Q.z1 - 4; z += 8) g.box(1476, 3.4, z, 1.2, 5.2, 1.2);
  g.box(1473, 8.6, (Q.z0 + Q.z1) / 2, 11, 1.1, Q.z1 - Q.z0 - 4);
  g.style(S([0.34, 0.3, 0.24], M.CONCRETE));
  g.box(1470, 3.4, (Q.z0 + Q.z1) / 2, 0.6, 5.2, Q.z1 - Q.z0 - 10);
  for (let z = Q.z0 + 8; z <= Q.z1 - 8; z += 8) d.at(1470.35, 3.4, z, Math.PI / 2, () => { doorAt(d, -1.6, 0, 1.4, 2.8, { color: [0.05, 0.2, 0.16] }); windowAt(d, 1.4, 1.7, 0, 3.0, 2.0, { frame: [0.05, 0.18, 0.14], lit: 0.35 }); });
  d.at(1478.6, 9.1, -58, Math.PI / 2, () => signBoard(d, ATLAS['circular'], 0, 0, 0, 14, 1.0, { emissive: 0.1 }));
  ctx.block(1473, -58, 5.5, (Q.z1 - Q.z0) / 2 - 3, 0, 10);

  // the foreshore: lamps, benches, bollards, cafes and strolling crowds
  const shorePts = [];
  for (let z = -430; z <= 430; z += 9) shorePts.push([shoreCity(z) - 9, z]);
  const promenade = [];
  for (let z = -150; z <= -124; z += 6) promenade.push([shoreCity(z) - 9, z]);
  promenade.push([1493, -120], [1491, -90], [1491, -40], [1492, -10], [1500, 6], [1530, 14], [1550, 24], [1550, 42], [1550, 52]);
  const walk = new Path(ctx, promenade, { closed: false, y: 3.42, smooth: false });
  stroll(life, ctx, ['man', 'woman', 'man', 'woman', 'beach', 'photog'], walk, 210, { lane: 4.2, speed: [0.7, 1.5] });
  const south = new Path(ctx, shorePts.filter((p) => p[1] <= -222), { closed: false, y: 3.42 });
  stroll(life, ctx, ['man', 'woman', 'photog'], south, 70, { lane: 3 });
  const north = new Path(ctx, shorePts.filter((p) => p[1] >= 180), { closed: false, y: 3.42 });
  stroll(life, ctx, ['man', 'woman', 'beach'], north, 80, { lane: 3 });
  for (let z = -420; z <= 420; z += 17) {
    if (z > -124 && z < 52) continue;
    const x = shoreCity(z) - 3.4;
    if (z > 52 && z < 180) continue;
    const d2 = ctx.detail(x, z), m2 = ctx.micro(x, z);
    d2.at(x, 3.4, z, 0, () => lampPost(d2, { h: 4.0, arm: 0.0, glow: 0.7 }));
    ctx.lamp(x, 7.2, z, [1.0, 0.68, 0.32], 8, 0.7);
    m2.at(x - 1.4, 3.4, z + 6, Math.PI / 2, () => bench(m2, 2.0));
    if (R.chance(0.5)) life.person(ctx, R.pick(['man', 'woman']), x - 1.4, 3.42, z + 6, heading(1, 0), { act: ACT.sit });
    m2.style(S([0.8, 0.8, 0.78], M.METAL));
    for (let k = 0; k < 8; k++) m2.cylinder(shoreCity(z + k * 2.1) - 1.2, 3.4, z + k * 2.1, 0.05, 0.05, 1.0, 6);
    m2.tube(Array.from({ length: 9 }, (_, k) => [shoreCity(z + k * 2.1) - 1.2, 4.4, z + k * 2.1]), 0.05, 5, { caps: false });
  }
  for (let z = -118; z <= 2; z += 9) {
    const m2 = ctx.micro(1498, z), d2 = ctx.detail(1498, z);
    d2.at(1493.5, 3.4, z, 0, () => lampPost(d2, { h: 3.8, arm: 0.0, glow: 0.7 }));
    ctx.lamp(1493.5, 6.8, z, [1.0, 0.68, 0.32], 7, 0.6);
    m2.style(S(C.darkSteel, M.METAL));
    for (let k = 0; k < 4; k++) m2.cylinder(1498.8, 3.4, z + k * 2.2, 0.09, 0.07, 0.7, 8, true);
  }
  // quayside cafes under striped umbrellas
  const cafes = [];
  for (let x = 1504; x <= 1546; x += 6) cafes.push([x, 20 + (x - 1504) * 0.2]);
  for (let x = 1502; x <= 1548; x += 6.5) cafes.push([x, 30 + (x - 1504) * 0.22]);
  for (let z = -330; z <= -240; z += 7) cafes.push([shoreCity(z) - 14, z]);
  cafes.forEach(([x, z], i) => {
    const d2 = ctx.detail(x, z), m2 = ctx.micro(x, z);
    const col = [[0.6, 0.04, 0.03], [0.03, 0.16, 0.36], [0.75, 0.72, 0.62], [0.04, 0.24, 0.16]][i % 4];
    d2.at(x, 3.4, z, 0, () => { umbrella(d2, col, { r: 1.5, h: 2.4, stripes: i % 3 === 0 }); table(d2, 0.48, 0.74); });
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + i;
      const cx = x + Math.cos(a) * 0.92, cz = z + Math.sin(a) * 0.92;
      m2.at(cx, 3.4, cz, facing(-Math.cos(a), -Math.sin(a)), () => chair(m2));
      if (R.chance(0.75)) life.person(ctx, R.pick(['man', 'woman']), cx, 3.42, cz, heading(-Math.cos(a), -Math.sin(a)), { act: ACT.sit });
    }
    for (let k = 0; k < 3; k++) {
      m2.style(S([0.8, 0.8, 0.76], M.PAINT, 0.25));
      m2.cylinder(x + R.range(-0.3, 0.3), 4.14, z + R.range(-0.3, 0.3), 0.04, 0.05, 0.1, 8, true);
    }
    ctx.lamp(x, 5.4, z, [1.0, 0.65, 0.3], 4.5, 0.45);
    if (i % 4 === 0) life.walk(ctx, 'man', new Path(ctx, ovalPoints(x + 3, z, 2.2, 3.2, 8, 0.2, i + 1), { y: 3.42 }), { speed: 0.8, act: ACT.carry, tint: [0.02, 0.02, 0.025] });
  });
  const row = ctx.detail(1515, 48);
  for (let x = 1506; x <= 1540; x += 11) {
    const g2 = ctx.geo(x, 50);
    g2.style(S([0.5, 0.35, 0.2], M.SANDSTONE));
    g2.box(x, 3.4, 52, 10.4, 7.4, 9);
    g2.at(x, 0, 52, 0, () => hipRoof(g2, 10.6, 9.4, 10.8, 2.2, 0.5, S([0.34, 0.07, 0.035], M.CORRUGATED, 0.1)));
    row.at(x, 3.4, 47.45, Math.PI, () => {
      windowAt(row, -2.8, 1.7, 0, 3.0, 2.2, { frame: [0.05, 0.14, 0.1], lit: 0.45 });
      doorAt(row, 1.0, 0, 1.3, 2.6, { color: [0.4, 0.05, 0.03] });
      windowAt(row, 3.6, 1.7, 0, 1.8, 2.2, { frame: [0.05, 0.14, 0.1], lit: 0.35 });
      for (const wx of [-3.4, 0, 3.4]) windowAt(row, wx, 5.2, 0, 1.2, 1.8, { frame: [0.7, 0.66, 0.56], lit: R.chance(0.4) ? 0.3 : 0, sill: true });
      awning(row, 0, 3.4, 0.0, 9.6, 1.9, 0.5, S(R.pick([[0.6, 0.04, 0.03], [0.04, 0.2, 0.14], [0.62, 0.5, 0.25]]), M.FABRIC, 0.5), { poles: false });
      signBoard(row, ATLAS['cafe'], 0, 3.75, 0.1, 3.6, 0.6, { emissive: 0.15 });
    });
    ctx.block(x, 52, 5.3, 4.6, 0, 13);
  }
}

// ===========================================================================
// the city centre
// ===========================================================================
function towerBox(g, x, y, z, w, h, d, color, lit, wide, off) {
  const cell = wide ? 3.0 : 1.55;
  g.style({ c: color, m: M.TOWER, p: wide ? 1 : 0, e: lit });
  const u = Math.floor(off * 97) * cell, v = Math.floor(off * 53) * 3.5;
  const face = (a, b, len, k) => {
    const du = u + k * 40 * cell;
    g.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], [[du, v], [du + len, v], [du + len, v + h], [du, v + h]]);
  };
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  face([x0, z1], [x1, z1], w, 0);
  face([x1, z1], [x1, z0], d, 1);
  face([x1, z0], [x0, z0], w, 2);
  face([x0, z0], [x0, z1], d, 3);
}

function skyscraper(ctx, R, x, z, w, d, H) {
  const gy = 5.4;
  const g = ctx.geo(x, z), dt = ctx.detail(x, z);
  const glass = R.pick([[0.12, 0.2, 0.28], [0.1, 0.24, 0.22], [0.28, 0.22, 0.14], [0.18, 0.19, 0.22], [0.08, 0.13, 0.24]]);
  const trim = R.pick([[0.5, 0.47, 0.42], [0.18, 0.18, 0.2], [0.62, 0.56, 0.46], [0.34, 0.2, 0.13]]);
  const style = R.int(0, 2);
  const lit = R.range(0.16, 0.45);
  // lobby: taller glazed storey behind columns
  g.style(S(trim, M.ASHLAR, 0.4));
  for (let px = -w / 2 + 0.4; px <= w / 2; px += (w - 0.8) / 4) for (const s of [-1, 1]) g.box(x + px, gy - 0.4, z + s * (d / 2 - 0.4), 0.8, 7.4, 0.8);
  for (let pz = -d / 2 + 0.4; pz <= d / 2; pz += (d - 0.8) / 4) for (const s of [-1, 1]) g.box(x + s * (w / 2 - 0.4), gy - 0.4, z + pz, 0.8, 7.4, 0.8);
  g.style(S([0.4, 0.28, 0.14], M.GLASS, 0, 0.2));
  g.box(x, gy - 0.2, z, w - 2.6, 7.0, d - 2.6, 'yY');
  g.style(S(trim, M.CONCRETE));
  g.box(x, gy + 6.9, z, w + 0.8, 0.8, d + 0.8);
  let y = gy + 7.7;
  const tiers = H > 90 ? R.int(2, 3) : R.int(1, 2);
  let cw = w, cd = d;
  for (let t = 0; t < tiers; t++) {
    const th = t === tiers - 1 ? gy + H - y : Math.floor((H * (t === 0 ? 0.62 : 0.25)) / 3.5) * 3.5;
    if (th < 3.5) break;
    towerBox(g, x, y, z, cw, th, cd, glass, lit, style === 1, R());
    g.style(S(trim, M.CONCRETE));
    if (style === 1) {
      for (let yy = y; yy < y + th; yy += 3.5) g.box(x, yy - 0.18, z, cw + 0.7, 0.36, cd + 0.7);
    } else if (style === 2) {
      const n = Math.max(2, Math.round(cw / 4.6));
      for (let i = 0; i <= n; i++) for (const s of [-1, 1]) g.box(x - cw / 2 + (i * cw) / n, y, z + s * (cd / 2 + 0.2), 0.55, th, 0.45);
      const m = Math.max(2, Math.round(cd / 4.6));
      for (let i = 0; i <= m; i++) for (const s of [-1, 1]) g.box(x + s * (cw / 2 + 0.2), y, z - cd / 2 + (i * cd) / m, 0.45, th, 0.55);
    } else {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(x + sx * (cw / 2), y, z + sz * (cd / 2), 0.7, th, 0.7);
    }
    y += th;
    g.style(S(trim, M.CONCRETE));
    g.box(x, y, z, cw + 0.5, 1.2, cd + 0.5);
    // parapet, plant rooms, tanks and a window cleaner's gantry
    for (let k = 0; k < (t === tiers - 1 ? 7 : 3); k++) {
      const kw = R.range(2, cw * 0.28), kd = R.range(2, cd * 0.28);
      dt.style(S(R.pick([[0.4, 0.4, 0.4], [0.55, 0.52, 0.46], [0.24, 0.25, 0.27]]), M.METAL));
      const px = x + R.range(-cw / 2 + kw, cw / 2 - kw) * (t === tiers - 1 ? 1 : 1.7), pz = z + R.range(-cd / 2 + kd, cd / 2 - kd) * (t === tiers - 1 ? 1 : 1.7);
      if (Math.abs(px - x) > cw / 2 - kw / 2 || Math.abs(pz - z) > cd / 2 - kd / 2) continue;
      dt.rbox(px, y + 1.2, pz, kw, R.range(0.8, 2.6), kd, 0.12);
      if (k % 3 === 0) dt.cylinder(px, y + 3.4, pz, 0.7, 0.7, 1.3, 12, true);
    }
    y += 1.2;
    cw *= R.range(0.66, 0.84);
    cd *= R.range(0.66, 0.84);
  }
  if (R.chance(0.45)) {
    g.style(S([0.6, 0.62, 0.66], M.METAL));
    g.cylinder(x, y, z, 0.5, 0.08, R.range(10, 26), 8, true);
    dt.style(S([1.0, 0.1, 0.05], M.LAMP, 0, 0.7));
    dt.sphere(x, y + 10, z, 0.35, 0.35, 0.35, 8, 6);
  } else if (R.chance(0.5)) {
    dt.style(S([0.6, 0.6, 0.62], M.METAL));
    for (let k = 0; k < 3; k++) dt.cylinder(x + R.range(-3, 3), y, z + R.range(-3, 3), 0.09, 0.04, R.range(3, 8), 5);
  }
  ctx.block(x, z, w / 2 + 0.5, d / 2 + 0.5, 0, y + 4);
  ctx.clear(x, z, w / 2 + 1, d / 2 + 1, 0);
}

// plate glass, a painted timber frame, transom lights and a tiled stall board
function shopfront(g, R, wx, w) {
  const paintC = R.pick([[0.02, 0.09, 0.07], [0.16, 0.03, 0.02], [0.03, 0.05, 0.12], [0.3, 0.26, 0.18]]);
  g.style(S([0.3, 0.26, 0.2], M.GLASS, 0, R.range(0.04, 0.2)));
  g.box(wx, 0.62, 0.05, w - 0.16, 2.5, 0.04, 'zyY');
  g.style(S(paintC, M.PAINT, 0.4));
  g.box(wx, 0.0, 0.08, w, 0.62, 0.14);
  g.box(wx, 3.12, 0.08, w, 0.18, 0.16);
  g.box(wx, 2.52, 0.09, w, 0.08, 0.05);
  for (const k of [-0.5, -0.17, 0.17, 0.5]) g.box(wx + k * (w - 0.09), 0.62, 0.09, 0.08, 2.5, 0.06);
  // goods on show
  for (let i = 0; i < 4; i++) {
    g.style(S(R.pick([[0.5, 0.05, 0.03], [0.65, 0.45, 0.06], [0.05, 0.2, 0.4], [0.7, 0.66, 0.56], [0.1, 0.3, 0.14]]), M.PLAIN, 0.5));
    g.rbox(wx - w / 2 + 0.35 + i * (w - 0.7) / 3, 0.64, 0.1, R.range(0.2, 0.42), R.range(0.18, 0.55), 0.08, 0.03);
  }
}

function heritage(ctx, R, x, z, w, d) {
  const gy = 5.4;
  const g = ctx.geo(x, z), dt = ctx.detail(x, z), m = ctx.micro(x, z);
  const stone = R.pick([SANDSTONE, [0.5, 0.36, 0.2], [0.62, 0.5, 0.32], [0.36, 0.14, 0.07]]);
  const floors = R.int(3, 4), fh = 4.2;
  const H = floors * fh + 1;
  g.style(S(stone, M.SANDSTONE));
  g.box(x, gy - 0.3, z, w, H + 0.3, d);
  g.style(S([0.62, 0.5, 0.34], M.ASHLAR, 0.25));
  for (let f = 1; f <= floors; f++) g.box(x, gy + f * fh, z, w + 0.6, 0.35, d + 0.6);
  g.box(x, gy + H, z, w + 1.0, 0.6, d + 1.0);
  hipRoofAt(g, x, z, w - 0.4, d - 0.4, gy + H + 0.6, 3.2, S(R.pick(ROOFS), M.CORRUGATED, 0.12));
  const faces = [[0, d / 2, 0, w], [Math.PI, -d / 2, 0, w], [Math.PI / 2, 0, w / 2, d], [-Math.PI / 2, 0, -w / 2, d]];
  faces.forEach(([yaw, oz, ox, len]) => {
    dt.at(x + ox, gy, z + oz, yaw, () => {
      const n = Math.floor((len - 1.6) / 2.9);
      for (let i = 0; i < n; i++) {
        const wx = -((n - 1) * 2.9) / 2 + i * 2.9;
        for (let f = 1; f < floors; f++) {
          windowAt(dt, wx, f * fh + 2.1, 0.02, 1.25, 2.2, { frame: [0.72, 0.68, 0.58], lit: R.chance(0.3) ? 0.3 : 0.02, sill: true });
          dt.style(S([0.62, 0.5, 0.34], M.ASHLAR, 0.15));
          dt.box(wx, f * fh + 3.3, 0.14, 1.7, 0.22, 0.3);
        }
        shopfront(dt, R, wx, 2.35);
        dt.style(S([0.62, 0.5, 0.34], M.ASHLAR, 0.15));
        dt.box(wx - 1.45, 0, 0.1, 0.45, fh - 0.2, 0.28);
      }
      if (R.chance(0.65)) awning(dt, 0, 3.7, 0.1, len - 0.6, 2.2, 0.35, S(R.pick([[0.5, 0.04, 0.03], [0.03, 0.16, 0.3], [0.62, 0.56, 0.4], [0.04, 0.2, 0.14]]), M.FABRIC, R.chance(0.5) ? 0.5 : 0), { poles: true });
      if (R.chance(0.4)) signBoard(dt, ATLAS[R.pick(['cafe', 'milkbar', 'pub', 'bakery', 'roo'])], 0, 4.1, 0.2, Math.min(6, len * 0.4), 0.7, { emissive: 0.1 });
    });
    m.at(x + ox, gy, z + oz, yaw, () => {
      m.style(S([0.3, 0.22, 0.12], M.WOOD));
      for (let k = 0; k < 4; k++) m.at(R.range(-len / 2 + 1, len / 2 - 1), 0, R.range(0.6, 1.4), 0, () => pot(m, R.range(0.6, 1.0), S(C.terracotta, M.PLAIN, 0.8)));
    });
  });
  if (R.chance(0.35)) {
    const tx = x + (R.chance(0.5) ? 1 : -1) * (w / 2 - 3);
    g.style(S(stone, M.SANDSTONE));
    g.box(tx, gy + H, z, 5.5, 12, 5.5);
    hipRoofAt(g, tx, z, 6.4, 6.4, gy + H + 12, 6.5, S([0.08, 0.2, 0.17], M.METAL));
    dt.style(S([0.9, 0.86, 0.72], M.LAMP, 0, 0.06));
    for (const [ox, oz, yaw] of [[0, 2.8, 0], [0, -2.8, Math.PI], [2.8, 0, Math.PI / 2], [-2.8, 0, -Math.PI / 2]]) {
      dt.at(tx + ox, gy + H + 9, z + oz, yaw, () => {
        dt.style(S([0.9, 0.86, 0.72], M.LAMP, 0, 0.06));
        const disc = Array.from({ length: 20 }, (_, i) => [Math.cos((i / 20) * TAU) * 1.5, Math.sin((i / 20) * TAU) * 1.5, 0.06]);
        dt.polygon(disc, false);
        dt.style(S([0.02, 0.02, 0.02], M.PLAIN, 0.5));
        dt.box(0, -0.05, 0.1, 0.12, 1.15, 0.04);
        dt.box(0.4, -0.06, 0.12, 0.85, 0.12, 0.04);
      });
    }
  }
  ctx.block(x, z, w / 2 + 0.6, d / 2 + 0.6, 0, gy + H + 6);
  ctx.clear(x, z, w / 2 + 1, d / 2 + 1, 0);
}

function hipRoofAt(g, x, z, w, d, y, rise, style) {
  g.at(x, 0, z, 0, () => hipRoof(g, w, d, y, rise, 0.4, style));
}

function city(ctx, life) {
  const R = rng(6505);
  const xs = [1262, 1284, 1346, 1408, 1470];
  const zs = [-430, -372, -276, -180, -84, 12, 108, 204, 300, 330];
  const occupied = (x0, x1, z0, z1) => (z1 > BRIDGE.z - 28 && z0 < BRIDGE.z + 28);
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < zs.length - 1; j++) {
      let x0 = xs[i] + (i === 0 ? 0 : 10), x1 = xs[i + 1] - 10, z0 = zs[j] + 10, z1 = zs[j + 1] - 10;
      if (i === 0) x0 = 1252, x1 = 1274;
      // keep the bridge approach open
      const parts = occupied(x0, x1, z0, z1)
        ? [[z0, Math.min(z1, BRIDGE.z - 31)], [Math.max(z0, BRIDGE.z + 31), z1]]
        : [[z0, z1]];
      for (const [a, b] of parts) {
        if (b - a < 14 || x1 - x0 < 14) continue;
        const cz = (a + b) / 2, cx = (x0 + x1) / 2;
        if (Math.abs(cz) > cx * TAN - 40) continue;
        const tallness = Math.exp(-Math.pow((cx - 1370) / 90, 2) - Math.pow((cz + 40) / 230, 2));
        const n = Math.max(1, Math.round((b - a) / 34));
        for (let k = 0; k < n; k++) {
          const lz = a + ((k + 0.5) * (b - a)) / n;
          const ld = (b - a) / n - 4, lw = x1 - x0 - R.range(0, 6);
          // the tall observation tower stands on its own plaza
          if (Math.hypot(cx - 1377, lz - 62) < 36) continue;
          if (R() < 0.28 + (1 - tallness) * 0.3 || i === 0) heritage(ctx, R, cx, lz, Math.min(lw, 34), Math.min(ld, 28));
          else skyscraper(ctx, R, cx, lz, Math.min(lw - 4, R.range(20, 32)), Math.min(ld, R.range(18, 30)), Math.round(R.range(34, 60) + tallness * R.range(40, 105)));
        }
      }
    }
  }
  observationTower(ctx, R, life, 1377, 62);
  carriageways(ctx);

  // streets: traffic drives on the left, crowds on the footpaths
  cityStreets.forEach((line, si) => {
    const pts = linePoints(line, 34);
    const cars = new Path(ctx, streetLoop(pts, -3.1), { smooth: false });
    const n = Math.floor(cars.length / 62);
    for (let i = 0; i < n; i++) {
      const kind = R.pick(['car', 'car', 'hatch', 'suv', 'taxi', 'car', 'bus', 'hatch']);
      life.drive(ctx, kind, cars, { speed: 7.5, offset: (i / n) * cars.length + R.range(-9, 9), tint: kind === 'bus' ? [0.02, 0.1, 0.36] : R.pick(CARS), yOff: 0.04 });
    }
    for (const s of [-1, 1]) {
      const path = new Path(ctx, linePoints(line, 28).map(([x, z], k, arr) => {
        const a = arr[Math.max(0, k - 1)], b = arr[Math.min(arr.length - 1, k + 1)];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [x - ((b[1] - a[1]) / l) * 8.4 * s, z + ((b[0] - a[0]) / l) * 8.4 * s];
      }), { closed: false, y: 5.44 });
      stroll(life, ctx, ['man', 'woman', 'man', 'woman', 'photog'], path, Math.round(path.length / 9), { lane: 1.2, speed: [0.8, 1.6] });
    }
    // street trees, lamps, signals
    const o = {};
    for (let s = 14; s < line.length; s += 19) {
      line.at(s, o);
      for (const k of [-1, 1]) {
        const x = o.x - o.tz * 9.6 * k, z = o.z + o.tx * 9.6 * k;
        if (Math.abs(z - BRIDGE.z) < 30 || Math.abs(z) > x * TAN - 6) continue;
        const near = cityStreets.some((q, qi) => qi !== si && q.near(x, z).d < 8.5);
        if (near) continue;
        if ((Math.round(s / 19) + (k > 0 ? 1 : 0)) % 3 === 0) {
          const d = ctx.detail(x, z);
          d.at(x, 5.4, z, facing(o.tz * k, -o.tx * k), () => lampPost(d, { h: 6, arm: 0.9, glow: 0.6 }));
          if (R.chance(0.4)) ctx.lamp(x, 11, z, [1.0, 0.7, 0.36], 11, 0.5);
        } else {
          ctx.add(R.pick(['broad', 'eucalypt', 'broad2']), x, null, z, R() * TAU, R.range(0.48, 0.72), R.chance(0.2) ? JACARANDA : null);
        }
      }
    }
  });
  const hw = new Path(ctx, streetLoop(linePoints(highway, 30), -2.8), { smooth: false });
  for (let i = 0; i < 18; i++) life.drive(ctx, R.pick(['car', 'suv', 'hatch', 'camper']), hw, { speed: 12, offset: (i / 18) * hw.length, tint: R.pick(CARS), yOff: 0.04 });
  // plazas with market umbrellas, buskers and queues
  for (let i = 0; i < 380; i++) {
    const x = R.range(1478, 1496), z = R.range(-420, 320);
    if (x > shoreCity(z) - 12 || Math.abs(z - BRIDGE.z) < 30 || (z > -128 && z < 10 && x > 1466)) continue;
    life.person(ctx, R.pick(['man', 'woman', 'photog']), x, null, z, R() * TAU, { act: R.pick([ACT.idle, ACT.idle, ACT.wave, ACT.photo]) });
  }
}

// worn asphalt, kerbs, lane lines and zebra crossings over the painted streets
function carriageways(ctx) {
  const o = {}, p = {};
  cityStreets.forEach((line, si) => {
    const northSouth = si < 4;
    const at = (q, w, y) => [q.x - q.tz * w, y, q.z + q.tx * w];
    const flatQuad = (g, a, b, w0, w1, y) => g.quad(at(a, w0, y), at(a, w1, y), at(b, w1, y), at(b, w0, y));
    // where the other direction of streets crosses this one
    const other = (x, z) => {
      let d = 1e9;
      cityStreets.forEach((q, qi) => { if ((qi < 4) !== northSouth) d = Math.min(d, q.near(x, z).d); });
      return d;
    };
    const crossings = [];
    let prev = 1e9, falling = false;
    for (let s = 0; s <= line.length; s += 1) {
      line.at(s, o);
      const d = other(o.x, o.z);
      if (d > prev && falling && prev < 2.5) crossings.push(s - 1);
      falling = d < prev;
      prev = d;
    }
    for (let s = 0; s < line.length - 0.5; s += 4) {
      const a = { ...line.at(s, o) }, b = { ...line.at(Math.min(line.length, s + 4), p) };
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      if (Math.abs(mz) > mx * TAN - 8) continue;
      const crossD = other(mx, mz);
      // north-south roads run through; the east-west ones butt against them
      if (!northSouth && crossD < 4.4) continue;
      const g = ctx.geo(mx, mz), d = ctx.detail(mx, mz);
      const y = northSouth ? 5.43 : 5.425;
      g.style(S([0.082, 0.074, 0.066], M.ASPHALT, 0.85));
      flatQuad(g, a, b, -6.2, 6.2, y);
      if (crossD < 8.5) continue;
      g.style(S([0.4, 0.34, 0.25], M.CONCRETE, 0.8));
      for (const k of [-1, 1]) flatQuad(g, a, b, k * 6.2 - 0.18, k * 6.2 + 0.18, y + 0.09);
      d.style(S([0.7, 0.68, 0.6], M.PAINT, 0.7));
      const mid = { ...line.at(s + 2.2, p) };
      flatQuad(d, a, mid, -0.08, 0.08, y + 0.012);
      for (const k of [-1, 1]) flatQuad(d, a, b, k * 5.55 - 0.06, k * 5.55 + 0.06, y + 0.012);
    }
    for (const c of crossings) {
      for (const k of [-1, 1]) {
        const s0 = c + k * 10 - 1.6;
        if (s0 < 0 || s0 + 3.2 > line.length) continue;
        const a = { ...line.at(s0, o) }, b = { ...line.at(s0 + 3.2, p) };
        if (Math.abs(a.z) > a.x * TAN - 8) continue;
        const d = ctx.detail(a.x, a.z);
        d.style(S([0.76, 0.74, 0.66], M.PAINT, 0.7));
        for (let w = -5.4; w <= 5.41; w += 1.2) flatQuad(d, a, b, w - 0.3, w + 0.3, 5.447);
        // signal posts at either kerb
        for (const e of [-1, 1]) {
          const q = at(a, e * 6.8, 5.4);
          d.style(S([0.035, 0.035, 0.03], M.METAL, 0.7));
          d.cylinder(q[0], 5.4, q[2], 0.09, 0.07, 3.4, 8, true);
          d.box(q[0], 8.8, q[2], 0.32, 0.9, 0.32);
          d.style(S(e > 0 ? [0.1, 1.0, 0.3] : [1.0, 0.12, 0.05], M.LAMP, 0, 0.5));
          for (const f of [-1, 1]) d.sphere(q[0] + a.tx * 0.17 * f, e > 0 ? 9.0 : 9.52, q[2] + a.tz * 0.17 * f, 0.09, 0.09, 0.09, 7, 5);
        }
      }
    }
  });
}

function observationTower(ctx, R, life, x, z) {
  const gy = 5.4, H = 196;
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  g.style(S([0.62, 0.56, 0.44], M.CONCRETE));
  g.lathe(x, gy, z, [[7.4, 0], [5.0, 9], [3.6, 26], [3.4, H - 34]], 20);
  // guy cables
  g.style(S([0.5, 0.44, 0.32], M.METAL));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, b = a + 0.9;
    g.tube([[x + Math.cos(a) * 17, gy, z + Math.sin(a) * 17], [x + Math.cos(b) * 4.4, gy + H - 36, z + Math.sin(b) * 4.4]], 0.16, 4, { caps: false });
  }
  // the golden turret
  g.style(S([0.9, 0.6, 0.14], M.GOLD, 0.3, 0.02));
  g.lathe(x, gy + H - 34, z, [[3.4, 0], [9, 5], [13.5, 8], [13.8, 10]], 32);
  g.lathe(x, gy + H - 11, z, [[13.8, 0], [13.2, 2], [9, 5], [6.4, 7]], 32);
  g.style(S([0.4, 0.28, 0.12], M.GLASS, 0, 0.18));
  g.lathe(x, gy + H - 24, z, [[13.8, 0], [14.4, 5.5]], 32, { smooth: false });
  g.lathe(x, gy + H - 18.5, z, [[14.4, 0], [14.0, 7.5]], 32, { smooth: false });
  g.style(S([0.9, 0.6, 0.14], M.GOLD, 0.35));
  for (const y of [H - 24, H - 18.5, H - 11]) g.lathe(x, gy + y - 0.3, z, [[14.1, 0], [14.8, 0.3], [14.1, 0.6]], 32);
  for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU; d.style(S([0.7, 0.5, 0.2], M.METAL)); d.tube([[x + Math.cos(a) * 14, gy + H - 24, z + Math.sin(a) * 14], [x + Math.cos(a) * 14.6, gy + H - 18.5, z + Math.sin(a) * 14.6], [x + Math.cos(a) * 14.2, gy + H - 11, z + Math.sin(a) * 14.2]], 0.1, 4); }
  g.style(S([0.7, 0.7, 0.72], M.METAL));
  g.lathe(x, gy + H - 4, z, [[6.4, 0], [3.0, 4], [1.4, 7], [0.7, 22], [0.25, 40]], 14);
  d.style(S([1.0, 0.12, 0.05], M.LAMP, 0, 0.8));
  d.sphere(x, gy + H + 36.5, z, 0.7, 0.7, 0.7, 8, 6);
  // visitors on the open skywalk
  const sky = new Path(ctx, ovalPoints(x, z, 15.4, 15.4, 18, 0, 5), { y: gy + H - 10.6 });
  d.style(S([0.3, 0.3, 0.32], M.METAL, 0.5));
  d.lathe(x, gy + H - 11, z, [[14.2, 0], [16.4, 0.2], [16.4, 0.4], [14.2, 0.42]], 32);
  for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; d.box(x + Math.cos(a) * 16.3, gy + H - 10.6, z + Math.sin(a) * 16.3, 0.07, 1.1, 0.07); }
  stroll(life, ctx, ['hiker'], sky, 14, { lane: 0.3, speed: [0.4, 0.5], tints: [[0.2, 0.3, 0.42]] });
  ctx.cyl(x, z, 7.5, gy + H - 36);
  ctx.cyl(x, z, 17, gy + H + 2);
  // plaza
  mill(life, ctx, ['man', 'woman', 'photog'], x, z + 22, 16, 8, 60, { act: [ACT.idle, ACT.photo, ACT.idle] });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const px = x + Math.cos(a) * 24, pz = z + Math.sin(a) * 24;
    d.at(px, gy, pz, facing(-Math.cos(a), -Math.sin(a)), () => bench(d, 2.2));
    ctx.add('broad', x + Math.cos(a + 0.31) * 25, null, z + Math.sin(a + 0.31) * 25, R() * TAU, 0.7, JACARANDA);
  }
}

// ===========================================================================
// suburbs: tin roofs, verandahs, rotary clotheslines and backyard cricket
// ===========================================================================
function house(ctx, R, x, z, yaw, life) {
  const gy = ctx.h(x, z);
  const g = ctx.geo(x, z), d = ctx.detail(x, z), m = ctx.micro(x, z);
  const w = R.range(8, 11.5), dp = R.range(7, 9), H = 3.2;
  const wall = R.pick(WALLS), roof = R.pick(ROOFS), trim = R.pick([[0.75, 0.72, 0.64], [0.05, 0.18, 0.13], [0.36, 0.08, 0.05]]);
  const brick = R.chance(0.35);
  g.at(x, gy, z, yaw, () => {
    g.style(S([0.24, 0.2, 0.16], M.CONCRETE));
    g.box(0, -0.8, 0, w + 0.2, 1.2, dp + 0.2);
    g.style(S(wall, brick ? M.BRICK : M.BOARDS));
    g.box(0, 0.4, 0, w, H, dp, 'y');
    hipRoof(g, w + 0.5, dp + 0.5, 0.4 + H, R.range(1.7, 2.6), 0.4, S(roof, M.CORRUGATED, R.range(0.08, 0.4)));
  });
  d.at(x, gy, z, yaw, () => {
    // verandah across the front
    d.style(S(roof, M.CORRUGATED, 0.2));
    d.quad([-w / 2 - 0.3, 2.9, dp / 2 + 2.4], [w / 2 + 0.3, 2.9, dp / 2 + 2.4], [w / 2 + 0.3, 3.5, dp / 2], [-w / 2 - 0.3, 3.5, dp / 2]);
    d.quad([-w / 2 - 0.3, 3.44, dp / 2], [w / 2 + 0.3, 3.44, dp / 2], [w / 2 + 0.3, 2.84, dp / 2 + 2.4], [-w / 2 - 0.3, 2.84, dp / 2 + 2.4]);
    d.style(S(trim, M.PAINT, 0.45));
    for (let px = -w / 2; px <= w / 2 + 0.05; px += w / 4) d.box(px, 0.4, dp / 2 + 2.25, 0.13, 2.5, 0.13);
    d.style(S([0.3, 0.19, 0.1], M.BOARDS));
    d.box(0, 0.22, dp / 2 + 1.2, w + 0.4, 0.2, 2.5);
    doorAt(d, 0, dp / 2 + 0.02, 1.0, 2.5, { color: trim, step: false });
    for (const wx of [-w * 0.3, w * 0.3]) windowAt(d, wx, 2.0, dp / 2 + 0.02, 1.7, 1.4, { frame: trim, lit: R.chance(0.35) ? 0.32 : 0, sill: true });
    for (const wx of [-w * 0.28, w * 0.28]) d.at(0, 0, -dp / 2 - 0.02, Math.PI, () => windowAt(d, wx, 2.1, 0, 1.3, 1.2, { frame: trim, lit: R.chance(0.25) ? 0.25 : 0 }));
    for (const s of [-1, 1]) d.at(s * (w / 2 + 0.02), 0, 0, (s * Math.PI) / 2, () => windowAt(d, 0, 2.1, 0, 1.4, 1.3, { frame: trim, lit: R.chance(0.25) ? 0.25 : 0 }));
    // chimney, water tank, solar panels
    d.style(S([0.4, 0.15, 0.08], M.BRICK));
    d.box(w * 0.26, H + 0.9, -dp * 0.14, 0.7, 2.2, 0.7);
    if (R.chance(0.45)) {
      d.style(S([0.5, 0.52, 0.54], M.CORRUGATED, 0.15));
      d.cylinder(-w / 2 - 1.4, 0, -dp * 0.2, 1.05, 1.05, 2.3, 18, true);
    }
    if (R.chance(0.35)) {
      d.style(S([0.015, 0.03, 0.09], M.GLASS));
      for (let i = 0; i < 4; i++) d.quad([-w * 0.3 + i * 1.15, H + 1.25, -dp * 0.4], [-w * 0.3 + i * 1.15 + 1.05, H + 1.25, -dp * 0.4], [-w * 0.3 + i * 1.15 + 1.05, H + 2.1, -dp * 0.2], [-w * 0.3 + i * 1.15, H + 2.1, -dp * 0.2]);
    }
    // front fence and letterbox
    const fz = dp / 2 + 7.2;
    fence(d, [[-w / 2 - 2.4, 0, fz], [-1.2, 0, fz]], { h: 0.9, gap: 1.8, style: S(trim, M.PAINT, 0.5), rails: 2, picket: 0.18 });
    fence(d, [[1.2, 0, fz], [w / 2 + 2.4, 0, fz]], { h: 0.9, gap: 1.8, style: S(trim, M.PAINT, 0.5), rails: 2, picket: 0.18 });
    fence(d, [[-w / 2 - 2.4, 0, fz], [-w / 2 - 2.4, 0, -dp / 2 - 8]], { h: 1.3, gap: 2.2, style: S([0.22, 0.15, 0.09], M.WOOD), rails: 3 });
    fence(d, [[w / 2 + 2.4, 0, fz], [w / 2 + 2.4, 0, -dp / 2 - 8]], { h: 1.3, gap: 2.2, style: S([0.22, 0.15, 0.09], M.WOOD), rails: 3 });
    d.style(S(trim, M.PAINT, 0.35));
    d.box(1.5, 0, fz + 0.15, 0.09, 1.0, 0.09);
    d.rbox(1.5, 1.0, fz + 0.15, 0.3, 0.24, 0.42, 0.08);
    d.style(S([0.4, 0.36, 0.3], M.CONCRETE));
    d.box(0, 0.0, dp / 2 + 4.8, 1.2, 0.07, 4.8);
  });
  // rotary clothesline out the back
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const place = (lx, lz) => [x + c * lx + s * lz, z - s * lx + c * lz];
  if (R.chance(0.6)) {
    const [px, pz] = place(R.range(-2, 2), -dp / 2 - 4.5);
    const py = ctx.h(px, pz);
    m.style(S([0.6, 0.62, 0.64], M.METAL));
    m.cylinder(px, py, pz, 0.05, 0.045, 2.05, 8);
    const spin = R() * TAU;
    const ends = [0, 1, 2, 3].map((k) => [px + Math.cos(spin + k * 1.5708) * 1.7, py + 2.05, pz + Math.sin(spin + k * 1.5708) * 1.7]);
    for (const e of ends) m.tube([[px, py + 1.75, pz], e], 0.025, 4);
    for (let k = 0; k < 4; k++) {
      cable(m, ends[k], ends[(k + 1) % 4], 0.02, 0.006);
      if (R.chance(0.7)) laundry(m, ends[k], ends[(k + 1) % 4], R, { colors: [[0.75, 0.74, 0.7], [0.5, 0.04, 0.03], [0.03, 0.14, 0.4], [0.8, 0.55, 0.05], [0.1, 0.35, 0.3]], sag: 0.03, size: [0.5, 0.65] });
    }
  }
  if (R.chance(0.4)) {
    const [px, pz] = place(R.range(-3, 3), -dp / 2 - 2);
    life.person(ctx, R.pick(['man', 'woman']), px, null, pz, R() * TAU, { act: R.pick([ACT.work, ACT.idle, ACT.wave]) });
  }
  if (R.chance(0.45)) {
    const [px, pz] = place(R.pick([-1, 1]) * w * 0.3, dp / 2 + 1.0);
    life.person(ctx, R.pick(['man', 'woman']), px, ctx.h(px, pz) + 0.02, pz, yaw - Math.PI / 2, { act: ACT.sit });
  }
  if (R.chance(0.6)) {
    const [px, pz] = place(w / 2 + 0.9 * (R.chance(0.5) ? 1 : -1), dp / 2 + 3.6);
    life.vehicle(ctx, R.pick(['car', 'hatch', 'suv', 'suv']), px, null, pz, yaw - Math.PI / 2 + Math.PI, { tint: R.pick(CARS) });
  }
  for (let k = 0; k < R.int(1, 3); k++) {
    const [px, pz] = place(R.range(-w / 2 - 1.5, w / 2 + 1.5), -dp / 2 - R.range(5, 8));
    ctx.add(R.pick(['eucalypt', 'broad', 'broad2', 'mango']), px, null, pz, R() * TAU, R.range(0.45, 0.85), R.chance(0.28) ? JACARANDA : null);
  }
  for (let k = 0; k < 5; k++) {
    const [px, pz] = place(R.range(-w / 2 - 1.5, w / 2 + 1.5), dp / 2 + R.range(3, 6.5));
    ctx.add(R.pick(['flowers', 'bush', 'flowers']), px, null, pz, R() * TAU, R.range(0.5, 1.0), R.chance(0.4) ? [3.0, 1.2, 1.2] : null);
  }
  ctx.block(x, z, w / 2 + 0.4, dp / 2 + 0.4, yaw, gy + 6);
  ctx.clear(x, z, w / 2 + 0.6, dp / 2 + 2.8, yaw);
}

function sportsOval(ctx, life, R, cx, cz, rx, rz) {
  const gy = ctx.h(cx, cz);
  const g = ctx.geo(cx, cz), d = ctx.detail(cx, cz), m = ctx.micro(cx, cz);
  // mown stripes
  for (let i = -9; i < 9; i++) {
    const u0 = i / 9, u1 = (i + 1) / 9;
    const h0 = Math.sqrt(1 - u0 * u0) * rz, h1 = Math.sqrt(1 - u1 * u1) * rz;
    g.style(S(i % 2 ? [0.07, 0.17, 0.035] : [0.1, 0.22, 0.045], M.TURF));
    g.quad([cx + u0 * rx, gy + 0.09, cz + h0], [cx + u1 * rx, gy + 0.09, cz + h1], [cx + u1 * rx, gy + 0.09, cz - h1], [cx + u0 * rx, gy + 0.09, cz - h0]);
  }
  d.style(S([0.8, 0.8, 0.76], M.PAINT, 0.5));
  const rim = Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * TAU; return [cx + Math.cos(a) * (rx + 0.6), gy + 0.8, cz + Math.sin(a) * (rz + 0.6)]; });
  d.tube(rim, 0.07, 5, { caps: false });
  for (let i = 0; i < 64; i++) d.box(rim[i][0], gy, rim[i][2], 0.08, 0.8, 0.08);
  for (const s of [-1, 1]) for (const [o, h] of [[-3.2, 7], [-1.1, 11], [1.1, 11], [3.2, 7]]) d.cylinder(cx + s * (rx - 3), gy, cz + o, 0.09, 0.07, h, 8, true);
  // grandstand with a tin roof and a crowd
  const sz = cz - rz - 7;
  for (let row = 0; row < 7; row++) {
    d.style(S([0.4, 0.36, 0.3], M.CONCRETE));
    d.box(cx, gy, sz - row * 0.85, 26, 0.5 + row * 0.45, 0.85);
    for (let k = -12; k <= 12; k += 0.85) {
      if (R() < 0.45) continue;
      life.person(ctx, R.pick(['man', 'woman', 'photog']), cx + k, gy + 0.5 + row * 0.45 - 0.42, sz - row * 0.85, heading(0, 1), { act: R() < 0.85 ? ACT.sit : ACT.wave });
    }
  }
  d.style(S([0.34, 0.07, 0.035], M.CORRUGATED, 0.15));
  d.quad([cx - 14, gy + 6.4, sz + 1.0], [cx + 14, gy + 6.4, sz + 1.0], [cx + 14, gy + 7.4, sz - 6.6], [cx - 14, gy + 7.4, sz - 6.6]);
  d.quad([cx - 14, gy + 7.35, sz - 6.6], [cx + 14, gy + 7.35, sz - 6.6], [cx + 14, gy + 6.35, sz + 1.0], [cx - 14, gy + 6.35, sz + 1.0]);
  d.style(S([0.7, 0.68, 0.6], M.METAL));
  for (let k = -13; k <= 13; k += 6.5) d.cylinder(cx + k, gy, sz - 6.2, 0.1, 0.1, 7.3, 8);
  ctx.block(cx, sz - 3, 14, 4, 0, gy + 8);
  // two sides in the middle of a game
  for (let i = 0; i < 30; i++) {
    const ax = R.range(-rx * 0.75, rx * 0.75), az = R.range(-rz * 0.7, rz * 0.7), ph = R() * TAU, rr = R.range(2, 9), w = R.range(0.25, 0.6) * R.sign();
    life.custom(ctx, 'p', 'beachm', (t, out) => {
      const a = ph + t * w;
      out.x = cx + ax + Math.cos(a) * rr; out.z = cz + az + Math.sin(a) * rr * 0.7; out.y = gy + 0.1;
      out.yaw = heading(-Math.sin(a) * Math.sign(w), Math.cos(a) * 0.7 * Math.sign(w));
      out.phase = (t * Math.abs(w) * rr * 4.0 + ph) % TAU;
    }, { act: ACT.run, tint: i % 2 ? [0.65, 0.5, 0.02] : [0.03, 0.16, 0.1] });
  }
  for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const px = cx + a * (rx + 4), pz = cz + b * (rz + 4);
    d.style(S([0.6, 0.62, 0.66], M.METAL));
    d.cylinder(px, gy, pz, 0.28, 0.16, 20, 8, true);
    d.style(S([1.0, 0.95, 0.8], M.LAMP, 0, 0.05));
    d.box(px - a * 0.4, gy + 19, pz - b * 0.4, 2.4, 1.1, 0.5);
  }
  ctx.clear(cx, cz, rx + 1, rz + 1, 0);
  mill(life, ctx, ['man', 'woman'], cx, cz + rz + 4, 18, 2, 20, { act: [ACT.idle, ACT.wave, ACT.photo], face: [cx, cz] });
}

const OVALS = [[1318, -492, 36, 27], [1330, 505, 38, 29]];

function suburbs(ctx, life) {
  const R = rng(6606);
  const o = {};
  OVALS.forEach(([cx, cz, rx, rz]) => sportsOval(ctx, life, R, cx, cz, rx, rz));
  const onOval = (x, z, m) => OVALS.some(([cx, cz, rx, rz]) => Math.abs(x - cx) < rx + m && z > cz - rz - 15 - m && z < cz + rz + m);
  suburbStreets.forEach((line) => {
    for (let s = 12; s < line.length - 8; s += R.range(16.5, 19.5)) {
      line.at(s, o);
      for (const k of [-1, 1]) {
        const x = o.x - o.tz * 14.5 * k, z = o.z + o.tx * 14.5 * k;
        if ((x > 1236 && Math.abs(z) < 436) || x > shoreCity(z) - 34 || Math.abs(z) > x * TAN - 18 || Math.abs(z - BRIDGE.z) < 44 || highway.near(x, z).d < 18 || onOval(x, z, 10)) continue;
        if (suburbStreets.some((q) => q !== line && q.near(x, z).d < 12)) continue;
        // a reserve with a cricket pitch
        if (Math.hypot(x - 1135, z - 96) < 38) continue;
        house(ctx, R, x, z, facing(o.tz * k, -o.tx * k), life);
      }
    }
    const pts = linePoints(line, 30);
    const cars = new Path(ctx, streetLoop(pts, -2.0), { smooth: false });
    for (let i = 0; i < 4; i++) life.drive(ctx, R.pick(['car', 'hatch', 'suv']), cars, { speed: 6, offset: (i / 4) * cars.length + R.range(-20, 20), tint: R.pick(CARS), yOff: 0.04 });
    const walk = new Path(ctx, streetLoop(pts, 5.8), { smooth: false });
    stroll(life, ctx, ['man', 'woman', 'beach'], walk, 22, { lane: 0.7 });
    for (let s = 26; s < line.length; s += 38) {
      line.at(s, o);
      const x = o.x - o.tz * 6.8, z = o.z + o.tx * 6.8;
      const d = ctx.detail(x, z);
      d.style(S([0.2, 0.13, 0.07], M.BARK));
      d.cylinder(x, ctx.h(x, z), z, 0.17, 0.12, 9, 7, true);
      d.style(S(C.darkSteel, M.METAL));
      d.at(x, ctx.h(x, z), z, facing(o.tx, o.tz), () => d.box(0, 8.6, 0, 1.8, 0.1, 0.1));
      line.at(Math.min(line.length, s + 38), o);
      const x2 = o.x - o.tz * 6.8, z2 = o.z + o.tx * 6.8;
      for (const off of [-0.7, 0.7]) cable(d, [x + off, ctx.h(x, z) + 8.7, z], [x2 + off, ctx.h(x2, z2) + 8.7, z2], 0.5, 0.012);
    }
  });
  for (let i = 0; i < 2600; i++) {
    const x = R.range(1240, 1590), z = R.range(330, 650) * R.sign();
    if (x > shoreCity(z) - 22 || Math.abs(z) > x * TAN - 6 || onOval(x, z, 6)) continue;
    if (x > 1250 && x < 1505 && z > CBD.z0 - 8 && z < CBD.z1 + 8) continue;
    if (x > 1470 && z > BOTANIC.z0 - 8 && z < BOTANIC.z1 + 8) continue;
    if (suburbStreets.some((q) => q.near(x, z).d < 9)) continue;
    if (noise2(x * 0.03, z * 0.03) < -0.1) continue;
    ctx.add(R.pick(['eucalypt', 'broad', 'broad2', 'eucalypt', 'bush', 'mango']), x, null, z, R() * TAU, R.range(0.5, 0.95), R.chance(0.1) ? JACARANDA : null);
  }
  // backyard cricket on the reserve
  const cx = 1135, cz = 96, gy = ctx.h(cx, cz);
  const m = ctx.micro(cx, cz), d = ctx.detail(cx, cz);
  d.style(S([0.55, 0.42, 0.22], M.GRAIN));
  d.box(cx, gy - 0.02, cz, 2.6, 0.08, 20);
  for (const s of [-1, 1]) {
    m.style(S([0.72, 0.62, 0.4], M.WOOD));
    for (let k = -1; k <= 1; k++) m.cylinder(cx + k * 0.12, gy, cz + s * 9.2, 0.02, 0.02, 0.72, 6, true);
    m.box(cx, gy + 0.72, cz + s * 9.2, 0.3, 0.04, 0.05);
  }
  life.person(ctx, 'man', cx, gy + 0.06, cz - 8.4, heading(0, 1), { act: ACT.work, tint: [0.85, 0.85, 0.82] });
  life.person(ctx, 'man', cx - 0.4, gy + 0.06, cz - 10.4, heading(0, 1), { act: ACT.idle, tint: [0.85, 0.85, 0.82] });
  life.walk(ctx, 'man', new Path(ctx, [[cx + 0.5, cz + 17], [cx + 0.5, cz + 8]], { closed: false, y: gy + 0.06 }), { speed: 3.2, act: ACT.run, tint: [0.85, 0.85, 0.82] });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.3;
    const px = cx + Math.cos(a) * R.range(11, 22), pz = cz + Math.sin(a) * R.range(14, 28);
    life.person(ctx, 'man', px, null, pz, heading(cx - px, cz - pz), { act: ACT.idle, tint: [0.85, 0.85, 0.82] });
  }
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    ctx.add(R.pick(['eucalypt', 'broad']), cx + Math.cos(a) * R.range(31, 36), null, cz + Math.sin(a) * R.range(31, 36), R() * TAU, R.range(0.5, 0.9), i % 7 === 0 ? JACARANDA : null);
  }
  mill(life, ctx, ['man', 'woman'], cx + 26, cz, 4, 10, 16, { act: [ACT.sit, ACT.idle, ACT.wave], face: [cx, cz] });
}

// ===========================================================================
// the botanic gardens
// ===========================================================================
function gardens(ctx, life, fx) {
  const R = rng(6707);
  const inside = (x, z) => x > 1422 && x < shoreCity(z) - 20 && x > 1476 && z > BOTANIC.z0 + 6 && z < BOTANIC.z1 - 6 && Math.abs(z) < x * TAN - 8;
  for (let i = 0; i < 520; i++) {
    const x = R.range(1476, 1575), z = R.range(BOTANIC.z0, BOTANIC.z1);
    if (!inside(x, z)) continue;
    if (Math.abs(noise2(x * 0.022, z * 0.022)) < 0.1) continue;
    const kind = R.pick(['mango', 'broad', 'mango', 'broad2', 'eucalypt', 'datepalm', 'coconut']);
    const fig = kind === 'mango' && R.chance(0.35);
    ctx.add(kind, x, null, z, R() * TAU, fig ? R.range(1.2, 1.7) : R.range(0.6, 1.0), R.chance(0.1) ? JACARANDA : null);
  }
  for (let i = 0; i < 2600; i++) {
    const x = R.range(1476, 1575), z = R.range(BOTANIC.z0, BOTANIC.z1);
    if (!inside(x, z) || Math.abs(noise2(x * 0.022, z * 0.022)) < 0.09) continue;
    const bed = noise2(x * 0.08, z * 0.08) > 0.3;
    if (bed) ctx.add('flowers', x, null, z, R() * TAU, R.range(0.6, 1.1), R.pick([[3, 0.5, 0.5], [3.2, 2.4, 0.4], [1.4, 0.8, 3.5], null]));
    else if (i % 3 === 0) ctx.add(R.pick(['fern', 'bush', 'agave', 'lupin']), x, null, z, R() * TAU, R.range(0.5, 1.1));
  }
  // picnics on the lawns
  for (let i = 0; i < 46; i++) {
    const x = R.range(1480, 1570), z = R.range(BOTANIC.z0 + 12, BOTANIC.z1 - 12);
    if (!inside(x, z)) continue;
    const y = ctx.h(x, z) + 0.05;
    const m = ctx.micro(x, z);
    m.style(S(R.pick([[0.5, 0.03, 0.03], [0.03, 0.12, 0.35], [0.6, 0.45, 0.1]]), M.CARPET));
    m.quad([x - 1.1, y, z + 0.9], [x + 1.1, y, z + 0.9], [x + 1.1, y, z - 0.9], [x - 1.1, y, z - 0.9], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    m.at(x, y, z, R() * TAU, () => { crate(m, 0.45, 0.28, 0.3, S([0.4, 0.26, 0.1], M.THATCH)); });
    for (let k = 0; k < R.int(2, 4); k++) {
      const a = (k / 4) * TAU + i;
      life.person(ctx, R.pick(['man', 'woman', 'beach']), x + Math.cos(a) * 1.2, y - 0.4, z + Math.sin(a) * 1.0, heading(-Math.cos(a), -Math.sin(a)), { act: R.pick([ACT.sit, ACT.crosslegged]) });
    }
  }
  // a fountain pool with a bronze figure
  const fx0 = 1520, fz0 = 262, fy = ctx.h(fx0, fz0);
  const d = ctx.detail(fx0, fz0);
  d.style(S(SANDSTONE, M.SANDSTONE));
  d.lathe(fx0, fy - 0.2, fz0, [[7.4, 0], [7.4, 0.85], [6.8, 0.95], [6.6, 0.5]], 28);
  d.style(S([0.03, 0.1, 0.12], M.GLASS));
  d.lathe(fx0, fy + 0.42, fz0, [[6.7, 0], [0.01, 0.01]], 28);
  d.style(S(SANDSTONE, M.SANDSTONE));
  d.lathe(fx0, fy + 0.2, fz0, [[1.5, 0], [0.9, 1.1], [1.9, 1.5], [1.9, 1.75], [0.5, 1.8], [0.4, 3.0], [0.9, 3.2], [0.1, 3.4]], 16);
  d.style(S([0.16, 0.22, 0.17], M.METAL));
  d.cylinder(fx0, fy + 3.5, fz0, 0.28, 0.2, 1.5, 8, true);
  d.sphere(fx0, fy + 5.25, fz0, 0.22, 0.28, 0.22, 10, 8);
  d.tube([[fx0, fy + 4.8, fz0], [fx0 + 0.8, fy + 5.5, fz0]], 0.08, 6);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; fx.add(W, 'spray', fx0 + Math.cos(a) * 3.2, fy + 0.7, fz0 + Math.sin(a) * 3.2, { radius: 0.3, scale: 0.28, count: 20 }); }
  ctx.cyl(fx0, fz0, 7.6, fy + 5.6);
  const walk = new Path(ctx, ovalPoints(1519.6, 262, 8.9, 11, 12, 0.08, 9));
  stroll(life, ctx, ['man', 'woman', 'photog'], walk, 16, { lane: 1 });
  const paths = [[[1482, 200], [1520, 240], [1508, 300], [1536, 350], [1500, 420]], [[1544, 198], [1514, 250], [1532, 300], [1560, 370], [1576, 432]]];
  for (const p of paths) stroll(life, ctx, ['man', 'woman', 'beach', 'photog'], new Path(ctx, p, { closed: false }), 34, { lane: 1.2 });
  // sulphur-crested cockatoos on the lawn and in the figs
  for (let i = 0; i < 90; i++) {
    const x = 1512 + R.gauss() * 18, z = 232 + R.gauss() * 22;
    if (!inside(x, z)) continue;
    const high = i % 4 === 0;
    life.bird(ctx, 'cockatoo', x, ctx.h(x, z) + (high ? R.range(4, 8) : 0.0), z, R() * TAU, { act: high ? BACT.perch : R.pick([BACT.waddle, BACT.perch]) });
  }
}

// ===========================================================================
// the north shore: red roofs on the hills, wharves and a big wheel
// ===========================================================================
function northShore(ctx, life) {
  const R = rng(6808);
  const free = (x, z) => x > shoreNorth(z) + 20 && Math.hypot(x, z) < 2176 && Math.abs(z) < x * TAN - 12 && DECK_LINE.every((p) => Math.hypot(p[0] - x, p[2] - z) > 32) && rimChannel.near(x, z).d > 30 && Math.hypot(x - 2092, z - 108) > 34;
  const placed = [];
  for (let i = 0; i < 1500 && placed.length < 190; i++) {
    const z = R.range(-760, 760), x = shoreNorth(z) + R.range(22, 130);
    if (!free(x, z) || placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 17)) continue;
    placed.push([x, z]);
    const gy = ctx.h(x, z);
    const w = R.range(7, 11), dp = R.range(6.5, 9), H = R.range(3.4, 6.4);
    const yaw = facing(-1, R.range(-0.25, 0.25));
    const g = ctx.geo(x, z), d = ctx.detail(x, z);
    g.at(x, gy, z, yaw, () => {
      g.style(S(R.pick(WALLS), R.chance(0.4) ? M.BRICK : M.PLASTER));
      g.box(0, -2.5, 0, w, H + 2.5, dp, 'y');
      hipRoof(g, w + 0.6, dp + 0.6, H, R.range(1.8, 3.0), 0.45, S(R.pick([[0.4, 0.09, 0.04], [0.45, 0.14, 0.06], [0.16, 0.17, 0.19]]), M.ROOF_TILE));
    });
    d.at(x, gy, z, yaw, () => {
      for (let f = 0; f < (H > 4.8 ? 2 : 1); f++) for (const wx of [-w * 0.3, 0, w * 0.3]) windowAt(d, wx, 1.7 + f * 2.9, dp / 2 + 0.02, 1.5, 1.6, { frame: [0.75, 0.72, 0.64], lit: R.chance(0.3) ? 0.3 : 0.02 });
      d.style(S([0.72, 0.68, 0.58], M.CONCRETE));
      d.box(0, 2.9, dp / 2 + 1.0, w * 0.8, 0.14, 2.0);
      for (let k = -3; k <= 3; k++) d.box(k * w * 0.12, 3.0, dp / 2 + 1.9, 0.06, 0.95, 0.06);
      d.box(0, 3.95, dp / 2 + 1.9, w * 0.8, 0.07, 0.07);
    });
    if (R.chance(0.2)) life.person(ctx, R.pick(['man', 'woman']), x + Math.sin(yaw) * (dp / 2 + 1.1), gy + 3.0, z + Math.cos(yaw) * (dp / 2 + 1.1), yaw - Math.PI / 2, { act: R.pick([ACT.idle, ACT.wave]) });
    ctx.block(x, z, w / 2 + 0.4, dp / 2 + 0.4, yaw, gy + H + 3);
    ctx.clear(x, z, w / 2 + 0.6, dp / 2 + 0.6, yaw);
  }
  for (let i = 0; i < 2600; i++) {
    const z = R.range(-860, 860), x = shoreNorth(z) + Math.pow(R(), 0.8) * 150 + 2;
    if (Math.hypot(x, z) > 2188 || Math.abs(z) > x * TAN - 5) continue;
    if (Math.abs(x - shoreNorth(z) - 12) < 5) continue;
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 8) || rimChannel.near(x, z).d < 18 || Math.hypot(x - 2092, z - 108) < 30) continue;
    if (DECK_LINE.some((p) => Math.hypot(p[0] - x, p[2] - z) < 27)) continue;
    ctx.add(R.pick(['eucalypt', 'broad', 'eucalypt', 'bush', 'broad2', 'coconut', 'bush']), x, null, z, R() * TAU, R.range(0.6, 1.15), R.chance(0.06) ? JACARANDA : null);
  }
  // wharves
  for (const z of [-520, -300, 166, 300]) {
    const x = shoreNorth(z);
    const d = ctx.detail(x, z);
    d.style(S([0.26, 0.16, 0.08], M.BOARDS));
    d.box(x - 7, 1.4, z, 22, 0.35, 6);
    d.style(S([0.12, 0.08, 0.045], M.BARK));
    for (let k = 0; k < 6; k++) for (const s of [-2.7, 2.7]) d.cylinder(x - 17 + k * 4, -5, z + s, 0.2, 0.18, 6.5, 7, true);
    d.at(x - 8, 1.75, z, 0, () => {
      d.style(S([0.74, 0.72, 0.66], M.CONCRETE));
      for (const px of [-4, 4]) for (const s of [-2.4, 2.4]) d.cylinder(px, 0, s, 0.1, 0.1, 2.8, 8);
      gableRoof(d, 9.4, 5.8, 2.8, 1.2, 0.3, S([0.34, 0.07, 0.035], M.CORRUGATED, 0.15));
    });
    ctx.lamp(x - 8, 4.2, z, [1.0, 0.7, 0.36], 8, 0.7);
    mill(life, ctx, ['man', 'woman', 'photog'], x - 8, z, 8, 2.2, 14, { y: 1.76 });
  }
  // the shore walk, broken where the channel runs out to the rim
  for (const [z0, z1, n] of [[-700, 466, 102], [532, 700, 18]]) {
    const coast = [];
    for (let z = z0; z <= z1; z += 24) coast.push([shoreNorth(z) + 12, z]);
    stroll(life, ctx, ['man', 'woman', 'beach', 'hiker'], new Path(ctx, coast, { closed: false }), n, { lane: 2 });
  }

  // the big wheel by the water
  const wx = 2092, wz = 108, base = ctx.h(wx, wz), RAD = 21, hub = base + RAD + 3;
  const d = ctx.detail(wx, wz);
  d.style(S([0.8, 0.78, 0.72], M.METAL));
  for (const s of [-1, 1]) for (const k of [-1, 1]) d.tube([[wx + s * 2.6, base - 0.5, wz + k * 10], [wx + s * 1.1, hub, wz]], 0.34, 8);
  d.tube([[wx - 1.4, hub, wz], [wx + 1.4, hub, wz]], 0.7, 12);
  const wheel = new Geo();
  for (const s of [-1.0, 1.0]) {
    wheel.style(S([0.8, 0.78, 0.72], M.METAL));
    const rim = Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU; return [s, Math.cos(a) * RAD, Math.sin(a) * RAD]; });
    wheel.tube(rim, 0.2, 6, { caps: false, up: [1, 0, 0] });
    wheel.tube(rim.map((p) => [p[0], p[1] * 0.86, p[2] * 0.86]), 0.1, 5, { caps: false, up: [1, 0, 0] });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; wheel.tube([[s * 0.8, 0, 0], [s, Math.cos(a) * RAD, Math.sin(a) * RAD]], 0.07, 4); }
  }
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    wheel.style(S([[1, 0.2, 0.1], [1, 0.75, 0.15], [0.2, 0.55, 1]][i % 3], M.LAMP, 0, 0.35));
    wheel.sphere(1.25, Math.cos(a) * RAD, Math.sin(a) * RAD, 0.18, 0.18, 0.18, 6, 4);
  }
  const rotor = ctx.node(wx, hub, wz);
  ctx.mesh(wheel, { parent: rotor, name: 'bigwheel' });
  const cabins = [];
  for (let i = 0; i < 16; i++) {
    const c = new Geo();
    const col = [[0.6, 0.04, 0.03], [0.75, 0.5, 0.03], [0.03, 0.2, 0.45], [0.05, 0.3, 0.18]][i % 4];
    c.style(S([0.4, 0.4, 0.42], M.METAL));
    c.tube([[0, 0, 0], [0, -0.7, 0]], 0.07, 5);
    c.style(S(col, M.PAINT, 0.35));
    c.rbox(0, -2.7, 0, 1.9, 1.0, 2.0, 0.28);
    c.rbox(0, -0.95, 0, 2.1, 0.28, 2.2, 0.1);
    c.style(S([0.4, 0.4, 0.42], M.METAL));
    for (const sx of [-0.85, 0.85]) for (const sz of [-0.9, 0.9]) c.cylinder(sx, -1.75, sz, 0.04, 0.04, 0.85, 5);
    for (const k of [-0.45, 0.45]) {
      c.style(S([[0.5, 0.2, 0.1], [0.1, 0.2, 0.4]][k > 0 ? 1 : 0], M.FABRIC));
      c.rbox(0, -2.0, k, 0.38, 0.62, 0.3, 0.1);
      c.style(S([0.62, 0.34, 0.2], M.PLAIN));
      c.sphere(0, -1.22, k, 0.16, 0.19, 0.16, 8, 6);
    }
    const n = ctx.node(wx, hub, wz);
    ctx.mesh(c, { parent: n, name: 'cabin', shadow: 0b0011 });
    cabins.push(n);
  }
  ctx.on((t) => {
    const a0 = t * 0.09;
    rotor.rotation.x = a0;
    for (let i = 0; i < cabins.length; i++) {
      const a = (i / cabins.length) * TAU + a0;
      cabins[i].position.set(wx, hub + Math.cos(a) * RAD, wz + Math.sin(a) * RAD);
      cabins[i].rotation.x = Math.sin(t * 0.8 + i) * 0.04;
    }
  });
  ctx.block(wx, wz, 3, 22, 0, hub + RAD + 1);
  // sideshow stalls beneath it
  for (let i = 0; i < 6; i++) {
    const x = wx - 9, z = wz - 15 + i * 6;
    const g = ctx.detail(x, z);
    const gy = ctx.h(x, z);
    g.at(x, gy, z, -Math.PI / 2, () => {
      g.style(S([0.3, 0.2, 0.1], M.BOARDS));
      g.box(0, 0, -0.8, 3.6, 2.4, 0.4);
      g.box(0, 0, 0.6, 3.6, 1.0, 0.5);
      awning(g, 0, 2.9, -0.8, 4.0, 2.4, 0.5, S(i % 2 ? [0.6, 0.04, 0.03] : [0.03, 0.2, 0.45], M.STRIPES, 0.12), { poles: true });
    });
    ctx.lamp(x - 0.6, gy + 2.4, z, [1.0, 0.65, 0.3], 5, 0.7);
  }
  mill(life, ctx, ['man', 'woman', 'photog', 'beach'], wx - 13, wz, 4, 19, 50, { act: [ACT.idle, ACT.photo, ACT.wave] });
}

// ===========================================================================
// Uluru
// ===========================================================================
const ULURU_BASE = 5.6;

function uluruPoint(th, rho, hf) {
  const c = Math.cos(th), s = Math.sin(th);
  const k = 1 + 0.1 * noise2(c * 2.2, s * 2.2 + 4) + 0.04 * noise2(c * 9, s * 9);
  const sides = smooth(0.62, 0.84, rho);
  let r = rho * k;
  // buttresses, deep vertical gullies, finer fluting and hollows at the foot
  r *= 1 + 0.045 * noise2(c * 7 + 3, s * 7 + hf * 0.4) * sides;
  const w = noise2(c * 4 + hf * 2.5, s * 4) * 1.4;
  const gully = Math.pow(1 - Math.min(1, Math.abs(noise2(c * 10 + w, s * 10 - hf * 0.5)) * 2.4), 4);
  r *= 1 - 0.085 * gully * sides * smooth(0.02, 0.25, hf);
  const flute = Math.pow(1 - Math.min(1, Math.abs(noise2(c * 44 + w * 2, s * 44)) * 2.4), 3);
  r *= 1 - 0.009 * flute * sides * smooth(0.1, 0.4, hf);
  r *= 1 + 0.004 * noise2(c * 60 + hf * 9, s * 60 - hf * 13);
  const cave = Math.max(0, noise2(c * 21 + 9, s * 21) - 0.28);
  r *= 1 - 0.2 * cave * smooth(0.26, 0.1, hf) * smooth(0.0, 0.05, hf);
  const x = ULURU.x + c * ULURU.a * r, z = ULURU.z + s * ULURU.b * r;
  const top = smooth(0.7, 0.95, hf);
  let y = ULURU_BASE + hf * ULURU.h * (1 + 0.07 * noise2(x * 0.022, z * 0.022));
  const ridge = Math.abs(Math.sin((x * 0.34 + z * 0.94) * 0.26 + noise2(x * 0.02, z * 0.02) * 2.6));
  y -= (1 - Math.pow(ridge, 0.35)) * 3.4 * top * smooth(1.0, 0.9, hf + (1 - rho) * 0.0);
  y -= Math.max(0, noise2(x * 0.06 + 4, z * 0.06) - 0.2) * 5 * top;
  y -= gully * 3.2 * smooth(0.55, 0.9, hf) * sides;
  return [x, y, z];
}

function uluru(ctx, life) {
  const R = rng(6909);
  const prof = [[1.08, -0.05], [1.0, 0.0], [0.958, 0.07], [0.93, 0.2], [0.905, 0.4], [0.87, 0.59], [0.825, 0.73], [0.755, 0.845], [0.655, 0.92], [0.52, 0.962], [0.36, 0.985], [0.18, 0.996], [0.004, 1.0]];
  const SUB = 6, N = 560;
  const rings = [];
  for (let i = 0; i < prof.length - 1; i++) {
    const p0 = prof[Math.max(0, i - 1)], p1 = prof[i], p2 = prof[i + 1], p3 = prof[Math.min(prof.length - 1, i + 2)];
    for (let k = 0; k < SUB; k++) {
      const t = k / SUB;
      const rho = catmull(p0[0], p1[0], p2[0], p3[0], t), hf = catmull(p0[1], p1[1], p2[1], p3[1], t);
      rings.push(Array.from({ length: N }, (_, j) => uluruPoint((j / N) * TAU, rho, hf)));
    }
  }
  rings.push(Array.from({ length: N }, (_, j) => uluruPoint((j / N) * TAU, 0.004, 1.0)));
  const g = new Geo();
  g.style(S([0.44, 0.12, 0.032], M.PYRAMID, 0.85));
  g.loft(rings, { closed: true, caps: false, smooth: true, flip: true });
  ctx.mesh(g, { name: 'uluru' });
  for (let k = -4; k <= 4; k++) {
    const dx = (k / 4.6) * ULURU.a;
    const rr = ULURU.b * Math.sqrt(Math.max(0, 1 - Math.pow(dx / ULURU.a, 2))) * 0.96;
    ctx.cyl(ULURU.x + dx, ULURU.z, rr, ULURU_BASE + ULURU.h * (Math.abs(k) > 3 ? 0.86 : 0.97));
  }
  ctx.clear(ULURU.x, ULURU.z, ULURU.a * 0.98, ULURU.b * 0.98, 0);

  // fallen slabs and boulders round the foot
  for (let i = 0; i < 900; i++) {
    const th = R() * TAU, out = 1.0 + Math.pow(R(), 2.4) * 0.12;
    const p = uluruPoint(th, out, 0);
    const d = uluruDist(p[0], p[2]);
    if (Math.abs(d - 17) < 4) continue;
    const size = Math.pow(R(), 3) * 3.4 + 0.25;
    rock(ctx, p[0], p[2], size, [0.4 * R.range(0.8, 1.1), 0.115, 0.036], { kind: R.chance(0.5) ? 'rock' : 'rock2', squash: R.range(0.5, 1.0) });
  }
  // the green fringe the run-off feeds
  for (let i = 0; i < 2400; i++) {
    const th = R() * TAU;
    const x = ULURU.x + Math.cos(th) * (ULURU.a + R.range(2, 40)), z = ULURU.z + Math.sin(th) * (ULURU.b + R.range(2, 40));
    const d = uluruDist(x, z);
    if (d < 2 || Math.abs(d - 17) < 3.4 || outbackRoad.near(x, z).d < 7) continue;
    const kind = i % 9 === 0 ? 'eucalypt' : i % 4 === 0 ? 'drybush' : i % 7 === 0 ? 'acacia' : 'tuft';
    const s = kind === 'eucalypt' ? R.range(0.4, 0.7) : kind === 'acacia' ? R.range(0.3, 0.55) : R.range(0.6, 1.4);
    ctx.add(kind, x, null, z, R() * TAU, s, kind === 'tuft' ? [1.9, 1.35, 0.6] : null);
  }
  // the base walk
  const track = [];
  for (let i = 0; i < 64; i++) {
    const th = (i / 64) * TAU;
    let lo = 1.0, hi = 1.6;
    for (let k = 0; k < 18; k++) {
      const mid = (lo + hi) / 2;
      const x = ULURU.x + Math.cos(th) * ULURU.a * mid, z = ULURU.z + Math.sin(th) * ULURU.b * mid;
      if (uluruDist(x, z) < 17) lo = mid; else hi = mid;
    }
    track.push([ULURU.x + Math.cos(th) * ULURU.a * lo, ULURU.z + Math.sin(th) * ULURU.b * lo]);
  }
  const walk = new Path(ctx, track);
  stroll(life, ctx, ['hiker', 'photog', 'hiker', 'man', 'woman'], walk, 64, { lane: 1.4 });
  for (let s = 0; s < walk.length; s += 5.5) {
    const o = walk.at(s, {}, (Math.floor(s / 5.5) % 2 ? 2.4 : -2.4));
    const d = ctx.micro(o.x, o.z);
    d.style(S([0.35, 0.22, 0.11], M.WOOD));
    d.cylinder(o.x, ctx.h(o.x, o.z) - 0.1, o.z, 0.06, 0.05, 0.75, 6, true);
  }
  // sunset viewing area on the city side
  const vx = ULURU.x + ULURU.a + 62, vz = ULURU.z + 46, vy = ctx.h(vx, vz);
  const d = ctx.detail(vx, vz);
  d.style(S([0.34, 0.22, 0.11], M.BOARDS));
  d.box(vx, vy - 0.6, vz, 9, 1.3, 13);
  d.style(S([0.3, 0.17, 0.09], M.METAL));
  for (let k = -6; k <= 6; k += 1.5) d.box(vx - 4.4, vy + 0.7, vz + k, 0.08, 1.05, 0.08);
  d.box(vx - 4.4, vy + 1.75, vz, 0.12, 0.09, 12.6);
  mill(life, ctx, ['photog', 'man', 'woman', 'hiker'], vx - 2.4, vz, 1.6, 5.6, 24, { y: vy + 0.72, act: [ACT.photo, ACT.idle, ACT.photo, ACT.wave], face: [ULURU.x, ULURU.z], spread: 0.4 });
  for (let i = 0; i < 7; i++) {
    const cx = vx + 11, cz = vz - 20 + i * 6.2;
    life.vehicle(ctx, i % 3 === 0 ? 'camper' : i % 3 === 1 ? 'suv' : 'rv', cx, null, cz, heading(-1, 0.05), { tint: R.pick(CARS) });
    if (i % 2 === 0) {
      const t = ctx.micro(cx + 5, cz);
      const ty = ctx.h(cx + 5, cz);
      t.at(cx + 5, ty, cz + 2.4, 0, () => { table(t, 0.6, 0.72); chair(t); });
      life.person(ctx, R.pick(['man', 'woman']), cx + 4.2, ty + 0.02, cz + 2.4, heading(1, 0), { act: ACT.sit });
      life.person(ctx, 'man', cx + 5.9, ty + 0.02, cz + 2.6, heading(-1, 0), { act: ACT.sit });
    }
  }
}

// ===========================================================================
// the red centre
// ===========================================================================
function roadTrain(ctx, world, life, path, speed, s0, tint) {
  life.drive(ctx, 'tractor', path, { speed, offset: s0, lane: -2.2, tint, yOff: 0.05, riders: [{ kind: 'man', x: 0.6, y: 0.9, z: -0.45, act: ACT.sit }] });
  for (let i = 0; i < 3; i++) life.drive(ctx, 'trailer', path, { speed, offset: s0 - 9.6 - i * 12.2, lane: -2.2, tint: [0.5, 0.52, 0.55], yOff: 0.05 });
  const o = {};
  world.fx.trail(W, (t) => {
    path.at(s0 + speed * t - 42, o, -2.2);
    return { x: o.x, y: o.y, z: o.z };
  }, { count: 150, life: 5.5, size: [1.4, 8.5], color: [0.62, 0.24, 0.09], opacity: 0.4, rise: 0.8, radius: 1.6 });
}

function termiteMound(g, R, x, y, z, h) {
  const col = [0.4 * R.range(0.8, 1.15), 0.13, 0.04];
  g.style(S(col, M.MUDBRICK, 0, 0));
  g.at(x, y, z, R() * TAU, () => {
    const lumps = (px, pz, hh, rr) => {
      const prof = [];
      const n = 9;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        prof.push([rr * (1 - Math.pow(t, 1.6) * 0.92) * (1 + (i % 2 ? 0.16 : -0.04)), t * hh - 0.1]);
      }
      g.lathe(px, 0, pz, prof, 11);
    };
    lumps(0, 0, h, h * 0.24);
    for (let i = 0; i < 5; i++) {
      const a = R() * TAU, rr = h * R.range(0.1, 0.22);
      lumps(Math.cos(a) * rr, Math.sin(a) * rr, h * R.range(0.35, 0.78), h * R.range(0.09, 0.15));
    }
  }, [1, 1, R.range(0.55, 1)]);
}

function outback(ctx, world, life, fx) {
  const R = rng(7010);
  const clear = (x, z, r = 6) => uluruDist(x, z) > 26 + r && outbackRoad.near(x, z).d > 6 + r && Math.hypot(x - WINDMILL.x, z - WINDMILL.z) > 18 + r && Math.hypot(x - STATION.x, z - STATION.z) > 26 + r && Math.hypot(x - CAMPFIRE.x, z - CAMPFIRE.z) > 11 + r && highway.near(x, z).d > 6 + r;

  // spinifex hummocks, saltbush, mulga and desert oaks
  scatter(ctx, { x0: 150, x1: 1000, spacing: 4.4, seed: 77 }, (x, z, r) => {
    if (!clear(x, z, 0)) return;
    const n = fbm(x * 0.012, z * 0.012, 3);
    const k = r();
    if (k < 0.34 + n * 0.5) ctx.add('tuft', x, null, z, r() * TAU, r.range(0.55, 1.5), r.chance(0.6) ? [2.6, 1.7, 0.55] : [1.5, 1.4, 0.7]);
    else if (k < 0.45 + n * 0.4) ctx.add(r.pick(['drybush', 'scrub', 'drybush']), x, null, z, r() * TAU, r.range(0.4, 1.1), r.chance(0.4) ? [1.3, 1.2, 1.0] : null);
  });
  scatter(ctx, { x0: 160, x1: 1000, spacing: 17, seed: 91 }, (x, z, r) => {
    if (!clear(x, z, 4)) return;
    const n = fbm(x * 0.008 + 3, z * 0.008, 3);
    if (r() > 0.28 + n * 0.8) return;
    const kind = r.pick(['eucalypt', 'acacia', 'acacia2', 'snag', 'eucalypt', 'acacia']);
    ctx.add(kind, x, null, z, r() * TAU, kind === 'eucalypt' ? r.range(0.45, 0.85) : r.range(0.4, 0.75), kind.startsWith('acacia') ? [0.85, 0.9, 0.8] : null);
  });
  // red boulders and gibbers
  for (let i = 0; i < 2600; i++) {
    const x = R.range(150, 990), z = R.range(-400, 400);
    if (Math.abs(z) > x * TAN - 3 || !clear(x, z, 0)) continue;
    const inner = smooth(380, 200, x);
    const size = Math.pow(R(), 3) * (1.1 + inner * 4.5) + 0.12;
    rock(ctx, x, z, size, [0.34 * R.range(0.7, 1.2), 0.1, 0.035], { kind: i % 2 ? 'rock' : 'rock2', squash: R.range(0.45, 0.95) });
  }
  // termite mounds
  for (let i = 0; i < 260; i++) {
    const cluster = i % 3 === 0;
    const x = cluster ? 884 + R.gauss() * 34 : R.range(250, 985);
    const z = cluster ? 130 + R.gauss() * 40 : R.range(-370, 370);
    if (Math.abs(z) > x * TAN - 5 || !clear(x, z, 1)) continue;
    const h = R.range(0.5, 1.5) + (R.chance(0.14) ? R.range(1, 2.4) : 0);
    termiteMound(ctx.detail(x, z), R, x, ctx.h(x, z), z, h);
    ctx.cyl(x, z, h * 0.28, ctx.h(x, z) + h);
  }

  windmill(ctx, life, R);
  homestead(ctx, life, R);
  campfire(ctx, life, fx, R);

  // road trains: one round the rock, one down the highway
  const ring = new Path(ctx, linePoints(outbackRoad, 22), { closed: true });
  roadTrain(ctx, world, life, ring, 17, ring.length * 0.02, [0.5, 0.03, 0.02]);
  roadTrain(ctx, world, life, ring, 17, ring.length * 0.55, [0.03, 0.12, 0.36]);
  for (let i = 0; i < 5; i++) life.drive(ctx, R.pick(['suv', 'camper', 'rv', 'suv']), ring, { speed: 17, offset: ring.length * (0.2 + i * 0.075 + (i > 2 ? 0.45 : 0)), lane: -2.2, tint: R.pick(CARS), yOff: 0.05 });
  // reflector posts and warning signs
  for (let s = 0; s < ring.length; s += 14) {
    const o = ring.at(s, {}, 5.4);
    const m = ctx.micro(o.x, o.z);
    const y = ctx.h(o.x, o.z);
    m.style(S([0.8, 0.8, 0.76], M.PAINT, 0.5));
    m.box(o.x, y - 0.1, o.z, 0.1, 1.05, 0.1);
    m.style(S([1.0, 0.2, 0.05], M.LAMP, 0, 0.1));
    m.box(o.x, y + 0.74, o.z, 0.11, 0.12, 0.11);
  }
  for (const [s, rect] of [[0.08, 'roadsignRoo'], [0.4, 'roadsignRoo'], [0.7, 'desert'], [0.9, 'roadsignRoo']]) {
    const o = ring.at(s * ring.length, {}, 7.0);
    const d = ctx.detail(o.x, o.z);
    const y = ctx.h(o.x, o.z);
    d.at(o.x, y, o.z, facing(-o.hx, -o.hz), () => {
      d.style(S(C.steel, M.METAL));
      for (const p of [-0.5, 0.5]) d.cylinder(p, -0.2, 0, 0.05, 0.05, 2.0, 6);
      signBoard(d, ATLAS[rect], 0, 2.1, 0.05, rect === 'desert' ? 2.4 : 1.3, rect === 'desert' ? 0.9 : 1.3, {});
    });
  }
}

function windmill(ctx, life, R) {
  const { x, z } = WINDMILL;
  const y = ctx.h(x, z);
  const d = ctx.detail(x, z), m = ctx.micro(x, z);
  const H = 12.5;
  d.style(S([0.42, 0.44, 0.46], M.METAL));
  const leg = (sx, sz, t) => [x + sx * lerp(2.0, 0.3, t), y + H * t, z + sz * lerp(2.0, 0.3, t)];
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (const [sx, sz] of corners) d.tube([leg(sx, sz, -0.02), leg(sx, sz, 1)], 0.09, 6);
  for (let k = 0; k < 5; k++) {
    for (let i = 0; i < 4; i++) {
      const a = corners[i], b = corners[(i + 1) % 4];
      d.tube([leg(a[0], a[1], k / 5), leg(b[0], b[1], (k + 1) / 5)], 0.03, 4);
      d.tube([leg(b[0], b[1], k / 5), leg(a[0], a[1], (k + 1) / 5)], 0.03, 4);
      d.tube([leg(a[0], a[1], (k + 1) / 5), leg(b[0], b[1], (k + 1) / 5)], 0.035, 4);
    }
  }
  d.style(S([0.3, 0.2, 0.1], M.BOARDS));
  d.box(x, y + H - 0.9, z, 1.9, 0.1, 1.9);
  d.cylinder(x, y, z, 0.05, 0.05, H, 5);
  const wheel = new Geo();
  wheel.style(S([0.6, 0.63, 0.66], M.METAL));
  for (let i = 0; i < 18; i++) {
    wheel.at(0, 0, 0, 0, () => {
      wheel.quad([-0.04, 0.55, -0.09], [0.1, 0.55, 0.09], [0.2, 2.3, 0.33], [-0.1, 2.3, -0.33]);
      wheel.quad([0.1, 0.55, 0.09], [-0.04, 0.55, -0.09], [-0.1, 2.3, -0.33], [0.2, 2.3, 0.33]);
    }, 1, (i / 18) * TAU, 0);
  }
  for (const r of [0.6, 2.05]) {
    const rim = Array.from({ length: 37 }, (_, i) => { const a = (i / 36) * TAU; return [0, Math.cos(a) * r, Math.sin(a) * r]; });
    wheel.tube(rim, 0.035, 4, { caps: false, up: [1, 0, 0] });
  }
  wheel.tube([[-0.4, 0, 0], [0.2, 0, 0]], 0.16, 10);
  const yaw = heading(0.8, 0.6);
  const head = ctx.node(x, y + H + 0.3, z, yaw);
  const hub = ctx.node(0.75, 0, 0, 0, head);
  ctx.mesh(wheel, { parent: hub, name: 'windmill' });
  const tail = new Geo();
  tail.style(S([0.55, 0.57, 0.6], M.METAL));
  tail.tube([[0.4, 0, 0], [-2.2, 0.1, 0]], 0.05, 5);
  tail.quad([-1.7, -0.55, 0.02], [-3.2, -0.8, 0.02], [-3.2, 0.9, 0.02], [-1.7, 0.7, 0.02]);
  tail.quad([-3.2, -0.8, -0.02], [-1.7, -0.55, -0.02], [-1.7, 0.7, -0.02], [-3.2, 0.9, -0.02]);
  ctx.mesh(tail, { parent: head, name: 'vane' });
  ctx.on((t) => {
    hub.rotation.x = t * 2.1 + Math.sin(t * 0.37) * 1.2;
    head.rotation.y = yaw + Math.sin(t * 0.13) * 0.18;
  });
  ctx.cyl(x, z, 2.4, y + H + 3);
  // tank, trough and the cattle drinking at it
  d.style(S([0.5, 0.52, 0.54], M.CORRUGATED, 0.35));
  d.cylinder(x - 8, y - 0.2, z + 2, 3.2, 3.2, 2.4, 26, false);
  d.style(S([0.35, 0.22, 0.1], M.METAL));
  d.lathe(x - 8, y + 2.15, z + 2, [[3.25, 0], [3.3, 0.1], [3.1, 0.12]], 26);
  d.style(S([0.03, 0.09, 0.1], M.GLASS));
  d.lathe(x - 8, y + 1.9, z + 2, [[3.18, 0], [0.01, 0.01]], 26);
  ctx.cyl(x - 8, z + 2, 3.3, y + 2.4);
  d.style(S([0.4, 0.3, 0.2], M.CONCRETE));
  d.box(x + 7, y - 0.1, z, 1.1, 0.65, 6.4);
  d.style(S([0.04, 0.11, 0.12], M.GLASS));
  d.box(x + 7, y + 0.5, z, 0.85, 0.07, 6.1, 'y');
  for (let i = 0; i < 6; i++) {
    const side_ = i % 2 ? 1 : -1;
    const px = x + 7 + side_ * 1.5, pz = z - 2.4 + i * 0.95;
    life.animal(ctx, 'cow', px, null, pz, heading(-side_, R.range(-0.2, 0.2)), { act: AACT.drink, tint: R.pick([[0.55, 0.25, 0.13], [0.4, 0.2, 0.1], [0.9, 0.8, 0.66]]) });
  }
  for (let i = 0; i < 24; i++) {
    const a = R() * TAU, r = R.range(14, 44);
    life.animal(ctx, 'cow', x + Math.cos(a) * r, null, z + Math.sin(a) * r, R() * TAU, { act: R.pick([AACT.graze, AACT.graze, AACT.idle, AACT.lie]), tint: R.pick([[0.55, 0.25, 0.13], [0.4, 0.2, 0.1], [0.9, 0.8, 0.66]]) });
  }
  // galahs and cockatoos about the water
  for (let i = 0; i < 60; i++) {
    const a = R() * TAU, r = R.range(4, 15);
    life.bird(ctx, 'cockatoo', x + Math.cos(a) * r, ctx.h(x + Math.cos(a) * r, z + Math.sin(a) * r), z + Math.sin(a) * r, R() * TAU, { act: R.pick([BACT.waddle, BACT.perch]) });
  }
  m.style(S([0.3, 0.2, 0.1], M.WOOD));
  for (let k = 0; k < 9; k++) m.cylinder(x + 11 + R.range(-1, 1), y, z - 6 + k * 1.4, 0.07, 0.06, 1.2, 6, true);
}

function homestead(ctx, life, R) {
  const { x, z } = STATION;
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), d = ctx.detail(x, z), m = ctx.micro(x, z);
  g.at(x, y, z, 0, () => {
    g.style(S([0.62, 0.45, 0.24], M.SANDSTONE));
    g.box(0, -0.4, 0, 15, 3.9, 9);
    hipRoof(g, 15.4, 9.4, 3.5, 3.0, 0.2, S([0.5, 0.52, 0.55], M.CORRUGATED, 0.35));
  });
  d.at(x, y, z, 0, () => {
    // verandah all round
    d.style(S([0.55, 0.57, 0.6], M.CORRUGATED, 0.4));
    const rim = [[-10.2, -7.2], [10.2, -7.2], [10.2, 7.2], [-10.2, 7.2]], inner = [[-7.7, -4.7], [7.7, -4.7], [7.7, 4.7], [-7.7, 4.7]];
    for (let i = 0; i < 4; i++) {
      const a = rim[i], b = rim[(i + 1) % 4], c = inner[(i + 1) % 4], e = inner[i];
      d.quad([b[0], 2.7, b[1]], [a[0], 2.7, a[1]], [e[0], 3.55, e[1]], [c[0], 3.55, c[1]]);
      d.quad([a[0], 2.65, a[1]], [b[0], 2.65, b[1]], [c[0], 3.5, c[1]], [e[0], 3.5, e[1]]);
    }
    d.style(S([0.4, 0.28, 0.14], M.WOOD));
    for (let px = -10; px <= 10; px += 4) for (const s of [-7, 7]) d.box(px, 0, s, 0.14, 2.7, 0.14);
    for (let pz = -3; pz <= 3; pz += 3) for (const s of [-10, 10]) d.box(s, 0, pz, 0.14, 2.7, 0.14);
    d.style(S([0.3, 0.18, 0.09], M.BOARDS));
    d.box(0, -0.15, 0, 20.4, 0.22, 14.4);
    for (const [yaw, off, len] of [[0, 4.52, 15], [Math.PI, 4.52, 15], [Math.PI / 2, 7.52, 9], [-Math.PI / 2, 7.52, 9]]) {
      d.at(0, 0, 0, yaw, () => {
        for (let wx = -len / 2 + 2; wx <= len / 2 - 1.8; wx += 3.6) windowAt(d, wx, 1.6, off, 1.2, 1.5, { frame: [0.05, 0.2, 0.15], lit: R.chance(0.45) ? 0.35 : 0, shutter: [0.05, 0.18, 0.13] });
        if (yaw === 0) doorAt(d, 0, off, 1.1, 2.4, { color: [0.3, 0.06, 0.04] });
      });
    }
    d.style(S([0.35, 0.14, 0.08], M.BRICK));
    d.box(-7.9, 0, 0, 1.1, 7.2, 1.4);
    for (let k = 0; k < 4; k++) d.at(-6 + k * 4, 0.1, 5.8, R() * TAU, () => chair(d));
  });
  ctx.lamp(x, y + 2.6, z + 5.6, [1.0, 0.66, 0.3], 8, 0.9);
  ctx.block(x, z, 8, 5, 0, y + 7);
  ctx.clear(x, z, 11, 8, 0);
  life.person(ctx, 'hiker', x - 2, y + 0.08, z + 5.8, heading(0, 1), { act: ACT.sit });
  life.person(ctx, 'woman', x + 2, y + 0.08, z + 6.0, heading(-0.3, 1), { act: ACT.idle });
  FX.add(W, 'smoke', x - 7.9, y + 7.4, z, { radius: 0.2, scale: 0.4, count: 30 });
  // machinery shed, stockyard, ute and horses
  const sx = x + 30, sz = z - 6;
  const sy = ctx.h(sx, sz);
  g.at(sx, sy, sz, 0, () => {
    g.style(S([0.42, 0.36, 0.3], M.CORRUGATED, 0.85));
    g.box(0, -0.3, -4, 12, 4.3, 0.2);
    g.box(-5.9, -0.3, 0, 0.2, 4.3, 8);
    g.box(5.9, -0.3, 0, 0.2, 4.3, 8);
    gableRoof(g, 12, 8, 4, 1.8, 0.5, S([0.44, 0.38, 0.32], M.CORRUGATED, 0.75), { gable: S([0.42, 0.36, 0.3], M.CORRUGATED, 0.85) });
  });
  ctx.block(sx, sz - 4, 6, 0.3, 0, sy + 5);
  life.vehicle(ctx, 'farmtractor', sx - 2.4, null, sz, heading(0.1, 1), { tint: [0.05, 0.2, 0.06] });
  life.vehicle(ctx, 'suv', sx + 2.6, null, sz + 1, heading(-0.1, 1), { tint: [0.74, 0.72, 0.66] });
  for (let i = 0; i < 5; i++) d.at(sx + 4.4, sy, sz - 3 + i * 0.7, 0, () => barrel(d, 0.32, 0.85, S([0.3, 0.12, 0.05], M.METAL)));
  const yard = [[x - 6, z - 18], [x + 22, z - 20], [x + 24, z - 38], [x - 8, z - 36], [x - 6, z - 18]];
  fence(d, yard.map(([px, pz]) => [px, ctx.h(px, pz), pz]), { h: 1.4, gap: 2.6, style: S([0.3, 0.19, 0.09], M.WOOD), rails: 3 });
  for (let i = 0; i < 7; i++) life.animal(ctx, 'horse', x + R.range(-3, 19), null, z - R.range(22, 33), R() * TAU, { act: R.pick([AACT.graze, AACT.idle]), tint: R.pick([[0.5, 0.24, 0.1], [0.16, 0.09, 0.05], [0.8, 0.7, 0.55]]) });
  life.person(ctx, 'hiker', x + 2, null, z - 20.5, heading(0, -1), { act: ACT.idle });
  // wind-bent gums for shade
  for (let i = 0; i < 9; i++) ctx.add('eucalypt', x - 22 + R.range(-6, 6), null, z + R.range(-16, 18), R() * TAU, R.range(0.7, 1.1));
  d.style(S([0.5, 0.52, 0.54], M.CORRUGATED, 0.5));
  d.cylinder(x - 15, ctx.h(x - 15, z - 8) + 2.4, z - 8, 1.6, 1.6, 2.2, 18, true);
  d.style(S([0.25, 0.16, 0.08], M.WOOD));
  for (const a of [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]]) d.cylinder(x - 15 + a[0], ctx.h(x - 15, z - 8) - 0.2, z - 8 + a[1], 0.12, 0.11, 2.7, 6);
  m.style(S([0.3, 0.2, 0.1], M.WOOD));
  for (let i = 0; i < 12; i++) m.at(x + 12 + R.range(-1, 1), y + 0.1, z + 3 + R.range(-1, 1), R() * TAU, () => m.cylinder(0, 0, 0, 0.12, 0.12, 0.9, 6, true), 1, 0, 1.5708);
}

function campfire(ctx, life, fx, R) {
  const { x, z } = CAMPFIRE;
  const y = ctx.h(x, z);
  const d = ctx.detail(x, z), m = ctx.micro(x, z);
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU;
    rock(ctx, x + Math.cos(a) * 0.85, z + Math.sin(a) * 0.85, 0.2, [0.12, 0.06, 0.04], { y: y + 0.14, sink: 0.1 });
  }
  m.style(S([0.14, 0.07, 0.03], M.BARK));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    m.tube([[x + Math.cos(a) * 0.65, y + 0.06, z + Math.sin(a) * 0.65], [x - Math.cos(a) * 0.1, y + 0.42, z - Math.sin(a) * 0.1]], 0.075, 6);
  }
  m.style(S([1.0, 0.24, 0.02], M.EMBER, 0, 0.35));
  for (let i = 0; i < 26; i++) m.sphere(x + R.range(-0.4, 0.4), y + 0.07, z + R.range(-0.4, 0.4), 0.1, 0.05, 0.1, 6, 4);
  fx.add(W, 'flame', x, y + 0.25, z, { radius: 0.3, scale: 0.75, count: 60 });
  fx.add(W, 'sparks', x, y + 0.7, z, { radius: 0.2, scale: 0.7, count: 40 });
  fx.add(W, 'smoke', x, y + 2.2, z, { radius: 0.2, scale: 0.34, count: 26 });
  ctx.lamp(x, y + 0.9, z, [1.0, 0.45, 0.12], 11, 2.6);
  // a billy on a tripod
  m.style(S([0.05, 0.05, 0.055], M.METAL));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; m.tube([[x + Math.cos(a) * 1.0, y, z + Math.sin(a) * 1.0], [x, y + 1.7, z]], 0.02, 4); }
  m.tube([[x, y + 1.7, z], [x, y + 1.1, z]], 0.008, 3);
  m.cylinder(x, y + 0.84, z, 0.16, 0.16, 0.26, 12, true);
  // log seats, swags, a tent and camp gear
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.3;
    const lx = x + Math.cos(a) * 2.4, lz = z + Math.sin(a) * 2.4;
    d.style(S([0.24, 0.13, 0.06], M.BARK));
    d.tube([[lx - Math.sin(a) * 0.9, y + 0.22, lz + Math.cos(a) * 0.9], [lx + Math.sin(a) * 0.9, y + 0.22, lz - Math.cos(a) * 0.9]], 0.24, 9);
    for (const k of [-0.45, 0.45]) {
      if (i === 2 && k > 0) continue;
      life.person(ctx, R.pick(['hiker', 'hiker', 'man', 'woman']), lx - Math.sin(a) * k * 1.4, y + 0.02, lz + Math.cos(a) * k * 1.4, heading(-Math.cos(a), -Math.sin(a)), { act: ACT.sit });
    }
  }
  life.person(ctx, 'hiker', x + 1.5, y, z - 1.1, heading(-1.5, 1.1), { act: ACT.work });
  for (let i = 0; i < 3; i++) {
    const a = 3.6 + i * 0.55;
    const sx = x + Math.cos(a) * 5.4, sz = z + Math.sin(a) * 5.4;
    d.at(sx, ctx.h(sx, sz), sz, facing(Math.cos(a), Math.sin(a)), () => {
      d.style(S([0.24, 0.2, 0.09], M.FABRIC));
      d.rbox(0, 0, 0, 0.95, 0.22, 2.2, 0.1);
      d.style(S([0.4, 0.34, 0.2], M.FABRIC));
      d.rbox(0, 0.16, -0.9, 0.7, 0.2, 0.4, 0.1);
    });
  }
  const tx = x - 6.5, tz = z - 4;
  d.at(tx, ctx.h(tx, tz), tz, heading(1, 0.6), () => {
    d.style(S([0.08, 0.24, 0.3], M.FABRIC));
    d.quad([-1.5, 0, 1.2], [1.5, 0, 1.2], [1.5, 1.7, 0], [-1.5, 1.7, 0]);
    d.quad([1.5, 0, -1.2], [-1.5, 0, -1.2], [-1.5, 1.7, 0], [1.5, 1.7, 0]);
    d.quad([-1.5, 1.7, 0], [1.5, 1.7, 0], [1.5, 0.01, 1.18], [-1.5, 0.01, 1.18]);
    d.triangle([-1.5, 0, 1.2], [-1.5, 1.7, 0], [-1.5, 0, -1.2]);
  });
  life.vehicle(ctx, 'camper', x + 8, null, z - 4, heading(0.4, 1), { tint: [0.74, 0.72, 0.66] });
  m.at(x + 4.6, y, z + 1.6, 0.4, () => { crate(m, 0.7, 0.42, 0.45); });
  m.at(x + 4.2, y, z + 2.6, 1.1, () => {
    m.style(S([0.04, 0.12, 0.3], M.PAINT, 0.35));
    m.rbox(0, 0, 0, 0.62, 0.34, 0.4, 0.05);
    m.style(S([0.78, 0.78, 0.74], M.PAINT, 0.35));
    m.rbox(0, 0.34, 0, 0.66, 0.1, 0.44, 0.04);
    m.tube([[-0.24, 0.44, 0], [-0.2, 0.54, 0], [0.2, 0.54, 0], [0.24, 0.44, 0]], 0.018, 5);
  });
  d.style(S([0.26, 0.17, 0.08], M.BARK));
  for (let i = 0; i < 9; i++) d.tube([[x - 3.4 + R.range(-0.4, 0.4), y + 0.1 + i * 0.05, z + 3.2 + R.range(-0.3, 0.3)], [x - 2.0 + R.range(-0.4, 0.4), y + 0.12 + i * 0.05, z + 3.8 + R.range(-0.3, 0.3)]], 0.06, 5);
}

// ===========================================================================
// kangaroos, camels, eagles and flocks
// ===========================================================================
function wildlife(ctx, life) {
  const R = rng(7111);
  // mobs bounding across the plain
  const mobs = [[868, 36, 54, 70], [820, 188, 60, 46], [430, 96, 70, 70], [900, -110, 36, 64], [372, -66, 48, 50], [706, -190, 44, 36]];
  mobs.forEach(([cx, cz, rx, rz], k) => {
    const path = new Path(ctx, ovalPoints(cx, cz, rx, rz, 12, 0.35, k + 11));
    const n = k < 2 ? 14 : 9;
    for (let i = 0; i < n; i++) {
      life.walk(ctx, 'kangaroo', path, { category: 'a', speed: 6.2, act: AACT.run, offset: i * R.range(2.6, 4.0) + R.range(-1, 1), lane: R.range(-5, 5) });
    }
    for (let i = 0; i < 10; i++) {
      const x = cx + R.range(-rx, rx) * 0.45, z = cz + R.range(-rz, rz) * 0.45;
      if (uluruDist(x, z) < 6) continue;
      life.animal(ctx, 'kangaroo', x, null, z, R() * TAU, { act: R.pick([AACT.graze, AACT.idle, AACT.idle, AACT.lie]), scale: R.range(0.65, 1.1) });
    }
  });
  // a string of wild camels along a dune
  const dune = new Path(ctx, [[430, -140], [520, -150], [600, -178], [660, -214], [700, -250], [610, -240], [500, -192]]);
  for (let i = 0; i < 11; i++) life.walk(ctx, 'camel', dune, { category: 'a', speed: 1.4, offset: i * 4.6, lane: R.range(-0.6, 0.6) });
  // flocks of cockatoos wheeling
  [[760, -90, 22, 28], [905, 70, 26, 40], [640, 130, 30, 34], [1505, 300, 18, 30]].forEach(([cx, cz, rad, h], k) => {
    for (let i = 0; i < 38; i++) {
      const a0 = R.range(-0.7, 0.7), dr = R.range(-6, 6), dy = R.range(-3.5, 3.5), ph = R() * TAU;
      life.custom(ctx, 'b', 'cockatoo', (t, out) => {
        const a = a0 + t * 0.33 + k * 2;
        out.x = cx + Math.cos(a) * (rad + dr) + Math.sin(t * 0.09 + k) * 16;
        out.z = cz + Math.sin(a) * (rad + dr);
        out.y = h + dy + Math.sin(t * 0.61 + ph) * 1.2;
        out.yaw = heading(-Math.sin(a), Math.cos(a));
        out.phase = (t * 8 + ph) % TAU;
      }, { act: BACT.flap });
    }
  });
  // wedge-tailed eagles riding the heat over the rock
  for (let i = 0; i < 5; i++) {
    const rad = R.range(40, 110), h = R.range(110, 160), ph = R() * TAU, w = 0.1 * R.sign();
    life.custom(ctx, 'b', 'raven', (t, out) => {
      const a = ph + t * w;
      out.x = ULURU.x + Math.cos(a) * rad;
      out.z = ULURU.z + Math.sin(a) * rad * 0.7;
      out.y = h + Math.sin(t * 0.2 + ph) * 5;
      out.yaw = heading(-Math.sin(a) * Math.sign(w), Math.cos(a) * 0.7 * Math.sign(w));
      out.phase = (t * 3 + ph) % TAU;
    }, { act: BACT.soar, scale: 2.2 });
  }
}

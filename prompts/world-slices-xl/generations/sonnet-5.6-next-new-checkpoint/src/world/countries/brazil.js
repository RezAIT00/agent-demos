// Brazil: the Redeemer on its granite spike, Sugarloaf and its cable cars, rainforest
// pressing against a hillside of bright houses, the long curve of Copacabana with its
// wave-pattern promenade, and a coral reef cut open at the face of the wedge.
import * as THREE from 'three';
import { M, Geo } from '../geo.js';
import { S, C, windowAt, doorAt, walls, hipRoof, flatRoof, bench, signBoard, fence, cable, awning, balconyAt, umbrella, table, chair, crate, laundry } from '../kit.js';
import { fadeRange } from '../instances.js';
import { propMaterial } from '../../render/props.js';
import { G } from '../../render/uniforms.js';
import { B, SEA, coast, CORCOVADO, FAVELA, URCA, SUGARLOAF, CABLE_CITY, CITY, BEACH, REEF, inlandDist, domeHill, hillRoads } from '../../layout/brazil.js';
import { Path, ACT, AACT, BACT } from '../life.js';
import { scatter } from '../vegetation.js';
import { rock, ovalPoints, stroll, mill } from './common.js';
import { rng, TAU, smooth, noise2, fbm, clamp, lerp, sat } from '../../lib/math.js';
import { HALF_ANGLE } from '../../config.js';

const W = 3;
const TAN = Math.tan(HALF_ANGLE);
const heading = (dx, dz) => Math.atan2(-dz, dx);     // models that face +x
const facing = (dx, dz) => Math.atan2(dx, dz);       // buildings that face +z

const SWIM = [[0.75, 0.03, 0.03], [0.02, 0.2, 0.62], [0.9, 0.62, 0.02], [0.02, 0.38, 0.18], [0.85, 0.22, 0.01], [0.55, 0.03, 0.36], [0.02, 0.45, 0.5], [0.78, 0.76, 0.72], [0.04, 0.04, 0.05]];
const STREET = ['man', 'woman', 'man', 'woman', 'beach'];
const VISIT = ['man', 'woman', 'photog', 'photog', 'hiker'];
const HOUSE_PAINT = [[0.74, 0.24, 0.035], [0.8, 0.52, 0.03], [0.03, 0.34, 0.36], [0.72, 0.12, 0.2], [0.06, 0.18, 0.56], [0.14, 0.42, 0.1], [0.78, 0.72, 0.6], [0.55, 0.07, 0.04], [0.84, 0.76, 0.16], [0.45, 0.2, 0.52], [0.18, 0.5, 0.62], [0.8, 0.4, 0.36]];
const TOWER_PAINT = [[0.74, 0.7, 0.62], [0.66, 0.52, 0.32], [0.55, 0.24, 0.15], [0.3, 0.48, 0.6], [0.76, 0.75, 0.72], [0.4, 0.52, 0.34], [0.68, 0.44, 0.14], [0.46, 0.42, 0.46], [0.72, 0.38, 0.3], [0.14, 0.3, 0.36], [0.76, 0.73, 0.66]];

// a point `sd` metres inland of the shoreline at along-shore position x, with the local frame
function shore(x, sd) {
  const slope = (coast(x + 4) - coast(x - 4)) / 8;
  const k = 1 / Math.hypot(1, slope);
  return { x: x + slope * k * sd, z: coast(x) - k * sd, tx: k, tz: slope * k, nx: -slope * k, nz: k };
}
const shorePts = (sd, x0, x1, step = 14) => {
  const out = [];
  for (let x = x0; x <= x1 + 0.1; x += step) { const p = shore(x, sd); out.push([p.x, p.z]); }
  return out;
};

// ---- the swell, evaluated on the CPU exactly as the water shader does --------
function noiseTex(u, v, ch = 0) {
  const tex = G.uNoise.value.image;
  const N = tex.width, d = tex.data;
  const x = (((u % 1) + 1) % 1) * N - 0.5, y = (((v % 1) + 1) % 1) * N - 0.5;
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const at = (i, j) => d[((((j % N) + N) % N) * N + (((i % N) + N) % N)) * 4 + ch] / 255;
  return lerp(lerp(at(ix, iy), at(ix + 1, iy), fx), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), fx), fy);
}
function seaHeight(x, z, sd, t) {
  const n = noiseTex(x * 0.0031, z * 0.0031);
  const ph = sd * 0.165 + t * 1.18 + n * 5.5;
  const c = Math.pow(0.5 + 0.5 * Math.sin(ph), 5);
  const amp = smooth(130, 34, sd) * smooth(1, 17, sd) * (0.65 + 0.7 * noiseTex(x * 0.011, z * 0.011 + t * 0.004, 1));
  let y = c * amp * 1.9;
  y += Math.max(0, Math.sin(t * 1.18 + n * 5.5 + 1.2)) * 0.3 * smooth(16, 0, Math.abs(sd));
  const off = smooth(20, 90, sd);
  y += (Math.sin(x * 0.121 + z * 0.071 + t * 0.92) * 0.28 + Math.sin(x * -0.058 + z * 0.205 + t * 1.31) * 0.14) * off;
  return SEA + y;
}

// ---- granite domes -------------------------------------------------------------
function domeShape(D) {
  const prof = (u) => Math.pow(Math.max(0, 1 - Math.pow(u, 2.9)), 0.56) * (1 + 0.2 * Math.pow(1 - u, 5));
  const H = D.top - D.base;
  const pt = (a, u) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    const f = prof(u);
    const n = 1 + 0.075 * noise2(ca * 2.2 + D.seed, sa * 2.2 + u * 3.1) + 0.018 * noise2(ca * 7 + u * 9, sa * 7 + D.seed) + 0.005 * noise2(a * 31, u * 22 + D.seed);
    // vertical water-worn flutes
    const flute = 1 - 0.016 * Math.pow(Math.abs(noise2(a * 15 + noise2(a * 4, u * 2) * 0.7, u * 0.6 + D.seed)), 0.6) * smooth(0.95, 0.7, u);
    return [D.x + D.lean[0] * u * u + ca * D.rx * f * n * flute, Math.min(D.base + u * H, D.flat), D.z + D.lean[1] * u * u + sa * D.rz * f * n * flute];
  };
  return { ...D, H, pt, prof, uFlat: (D.flat - D.base) / H };
}

function graniteDome(ctx, world, D, R) {
  // stacked cylinders keep the viewer's camera outside the rock
  const levels = [0, 0.25, 0.45, 0.62, 0.76, 0.88, D.uFlat];
  for (let k = 1; k < levels.length; k++) {
    const lo = levels[k - 1], hi = Math.min(levels[k], D.uFlat);
    ctx.cyl(D.x + D.lean[0] * lo * lo, D.z + D.lean[1] * lo * lo, D.prof(lo) * (D.rx + D.rz) * 0.5, Math.min(D.base + hi * D.H, D.flat));
  }
  const g = new Geo();
  g.style({ c: [1, 1, 1], m: M.ROCK, p: 0.0 });
  const NA = 200, J = 120;
  const rings = [];
  for (let j = 0; j <= J; j++) {
    const u = (j / J) * D.uFlat;
    const ring = [];
    for (let i = 0; i < NA; i++) ring.push(D.pt((i / NA) * TAU, u));
    rings.push(ring);
  }
  const base = g.count;
  g.loft(rings, { closed: true, caps: false, smooth: true, flip: true });
  // stains, warm patches and clinging vegetation painted per vertex
  const cols = NA + 1;
  for (let j = 0; j <= J; j++) {
    const u = (j / J) * D.uFlat;
    for (let k = 0; k < cols; k++) {
      const a = (k / NA) * TAU;
      const v = (base + j * cols + k) * 3;
      const warm = smooth(0.05, 0.45, noise2(Math.cos(a) * 3.1 + u * 5, Math.sin(a) * 3.1 + D.seed));
      let c = [lerp(0.2, 0.27, warm), lerp(0.178, 0.19, warm), lerp(0.16, 0.13, warm)];
      const s = noise2(a * 24 + noise2(a * 5, u * 3) * 1.1, u * 1.1 + D.seed) + 0.35 * noise2(a * 57, u * 2.6);
      const dark = smooth(0.06, 0.5, s) * smooth(0.98, 0.8, u);
      c = c.map((q, i) => lerp(q, [0.062, 0.056, 0.05][i], dark));
      const pale = smooth(0.2, 0.55, -s);
      c = c.map((q) => q * (1 + pale * 0.28));
      const patch = noise2(Math.cos(a) * 6 + u * 11, Math.sin(a) * 6 - u * 7 + D.seed);
      const veg = Math.max(smooth(0.2, 0.08, u + patch * 0.1), smooth(0.2, 0.42, patch) * smooth(0.62, 0.4, u) * 0.9, smooth(0.86, 0.95, u + patch * 0.08));
      c = c.map((q, i) => lerp(q, [0.034, 0.062, 0.016][i], sat(veg)));
      g.col[v] = c[0]; g.col[v + 1] = c[1]; g.col[v + 2] = c[2];
    }
  }
  // flat summit
  const top = rings[J];
  const cx = D.x + D.lean[0] * D.uFlat * D.uFlat, cz = D.z + D.lean[1] * D.uFlat * D.uFlat;
  g.style({ c: [0.17, 0.15, 0.12], m: M.ROCK, p: 0.2 });
  for (let i = 0; i < NA; i++) g.triangle(top[(i + 1) % NA], top[i], [cx, D.flat + 0.2, cz]);
  ctx.mesh(g, { name: 'dome' });

  // shrubs and small trees on every ledge that will hold them
  const place = (n, u0, u1, set, s0, s1, test) => {
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, u = R.range(u0, u1) * D.uFlat;
      if (test && !test(a, u)) continue;
      const p = D.pt(a, u), q = D.pt(a, Math.max(0, u - 0.01));
      const inx = (D.x - p[0]), inz = (D.z - p[2]), l = Math.hypot(inx, inz) || 1;
      const k = R.range(s0, s1);
      ctx.add(R.pick(set), p[0] + (inx / l) * 0.5, p[1] - 0.5 * k - Math.max(0, p[1] - q[1]) * 0.2, p[2] + (inz / l) * 0.5, R() * TAU, k, [R.range(0.8, 1.1), R.range(0.85, 1.1), 0.9]);
    }
  };
  const patchy = (a, u) => noise2(Math.cos(a) * 6 + u * 11, Math.sin(a) * 6 - u * 7 + D.seed) > 0.2;
  place(900, 0.0, 0.17, ['jungle2', 'jungle2', 'tropicbush', 'jungle'], 0.55, 1.0);
  place(2600, 0.14, 0.6, ['tropicbush', 'tropicbush', 'fern'], 0.5, 1.3, patchy);
  place(380, 0.88, 0.985, ['tropicbush', 'jungle2', 'tropicbush'], 0.45, 0.85);
  // boulders at the foot
  for (let i = 0; i < 90; i++) {
    const a = R() * TAU, p = D.pt(a, R.range(0.0, 0.05));
    rock(ctx, p[0] + Math.cos(a) * R.range(0, 8), p[2] + Math.sin(a) * R.range(0, 8), R.range(0.8, 3.4), [0.16, 0.14, 0.12], { kind: R.chance(0.3) ? 'mossrock' : 'rock2' });
  }
  // camera colliders
  for (const u of [0.15, 0.45, 0.7, 0.88]) {
    ctx.cyl(D.x, D.z, D.prof(u) * (D.rx + D.rz) * 0.5 * 1.04, D.base + (u + 0.13) * D.H);
  }
  ctx.cyl(D.x, D.z, D.rx * 0.2, D.flat);
}

const URCA_D = domeShape({ ...URCA, base: 6, top: 124, flat: 117, lean: [-6, -4], seed: 11.3 });
const SUGAR_D = domeShape({ ...SUGARLOAF, base: 6, top: 240, flat: 232, lean: [9, 6], seed: 4.1 });
const summit = (D) => [D.x + D.lean[0] * D.uFlat * D.uFlat, D.flat + 0.25, D.z + D.lean[1] * D.uFlat * D.uFlat];

// ---- the cableway --------------------------------------------------------------
// a second, continuously circulating line over the valley below the Redeemer
const GONDOLA = {
  stations: [[1543.8, -271.8], [1750, -54]],
  pylons: [[1588.5, -224.5], [1691.5, -115.5]],
  top: 90,
};
const nearGondola = (x, z) => GONDOLA.stations.some((p) => Math.hypot(x - p[0], z - p[1]) < 15)
  || GONDOLA.pylons.some((p) => Math.hypot(x - p[0], z - p[1]) < 7);

function gondola(ctx, life, atlas, gantry) {
  const R = rng(633);
  const { stations: [s0, s1], pylons: [p0, p1], top } = GONDOLA;
  const len = Math.hypot(s1[0] - s0[0], s1[1] - s0[1]);
  const dx = (s1[0] - s0[0]) / len, dz = (s1[1] - s0[1]) / len;
  const h0 = ctx.h(s0[0], s0[1]), h1 = ctx.h(s1[0], s1[1]);
  stationHouse(ctx, s0[0] - dx * 3, h0 + 0.15, s0[1] - dz * 3, facing(dx, dz), atlas, { sign: false });
  stationHouse(ctx, s1[0] + dx * 3, h1 + 0.15, s1[1] + dz * 3, facing(-dx, -dz), atlas);
  // footings, so the downhill corners never hang in the air
  for (const [x, h, z] of [[s0[0] - dx * 3, h0, s0[1] - dz * 3], [s1[0] + dx * 3, h1, s1[1] + dz * 3]]) {
    const g = ctx.geo(x, z);
    g.style(S([0.24, 0.22, 0.18], M.COBBLE));
    g.at(x, h, z, facing(dx, dz), () => g.box(0, -9, 0, 12, 8.8, 10, 'y'));
  }
  const nodes = [[s0[0] + dx * 4, h0 + 11, s0[1] + dz * 4], [p0[0], top, p0[1]], [p1[0], top + 3, p1[1]], [s1[0] - dx * 4, h1 + 11, s1[1] - dz * 4]];
  gantry(nodes[0][0], h0 - 0.2, nodes[0][1], nodes[0][2], dx, dz);
  gantry(nodes[3][0], h1 - 0.2, nodes[3][1], nodes[3][2], dx, dz);
  for (const k of [1, 2]) {
    const [x, y, z] = nodes[k];
    gantry(x, ctx.h(x, z) - 0.5, y, z, dx, dz);
    ctx.block(x, z, 5, 5, 0, y + 1);
  }
  const spans = [0, 1, 2].map((k) => {
    const a = nodes[k], b = nodes[k + 1];
    return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), sag: k === 1 ? 4.5 : 2.5 };
  });
  const total = spans.reduce((m, s) => m + s.len, 0);
  const SIDE = 2.7;
  const at = (s, side) => {
    let k = 0, rest = s;
    while (k < 2 && rest > spans[k].len) rest -= spans[k++].len;
    const sp = spans[k], u = clamp(rest / sp.len, 0, 1);
    return [lerp(sp.a[0], sp.b[0], u) - dz * side, lerp(sp.a[1], sp.b[1], u) - sp.sag * 4 * u * (1 - u), lerp(sp.a[2], sp.b[2], u) + dx * side];
  };
  for (const sp of spans) {
    const g = ctx.geo((sp.a[0] + sp.b[0]) / 2, (sp.a[2] + sp.b[2]) / 2);
    for (const side of [-SIDE, SIDE]) {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        pts.push([lerp(sp.a[0], sp.b[0], u) - dz * side, lerp(sp.a[1], sp.b[1], u) - sp.sag * 4 * u * (1 - u), lerp(sp.a[2], sp.b[2], u) + dx * side]);
      }
      g.style(S([0.03, 0.032, 0.035], M.METAL));
      g.tube(pts, 0.09, 5, { caps: false });
    }
  }
  // one endless loop: out on one cable, home on the other, swinging round in the stations
  const yaw = heading(dx, dz);
  const loop = total * 2, count = Math.floor(loop / 36), SPEED = 7.5;
  const state = (k, t) => {
    const u = (((k * loop) / count + SPEED * t) % loop + loop) % loop;
    const s = u < total ? u : loop - u;
    const turn = clamp(Math.min(u, loop - u) / 7, 0, 1), turn2 = clamp(Math.abs(u - total) / 7, 0, 1);
    const side = SIDE * (u < total ? 1 : -1) * Math.min(turn, turn2);
    return at(s, side);
  };
  const TINTS = [[1.15, 0.12, 0.08], [1, 0.82, 0.12], [1, 1, 1], [0.1, 0.5, 0.95]];
  for (let k = 0; k < count; k++) {
    life.custom(ctx, 'v', 'cablecar', (t, out) => {
      const p = state(k, t);
      out.x = p[0]; out.y = p[1]; out.z = p[2]; out.yaw = yaw; out.phase = 0;
    }, { tint: TINTS[k % TINTS.length] });
    for (let i = 0; i < 6; i++) {
      const lx = -1.4 + (i % 3) * 1.4 + R.range(-0.15, 0.15), lz = (i < 3 ? -0.9 : 0.9) + R.range(-0.12, 0.12);
      const face = R.range(-0.7, 0.7) + (i < 3 ? Math.PI / 2 : -Math.PI / 2);
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      life.custom(ctx, 'p', R.pick(VISIT), (t, out) => {
        const p = state(k, t);
        out.x = p[0] + c * lx + sn * lz; out.y = p[1] - 4.12; out.z = p[2] - sn * lx + c * lz; out.yaw = yaw + face;
      }, { act: R.pick([ACT.idle, ACT.photo, ACT.wave]), scale: 0.97 });
    }
  }
  for (const [p, sgn] of [[s0, 1], [s1, -1]]) {
    for (let i = 0; i < 16; i++) {
      life.person(ctx, R.pick(VISIT), p[0] - dx * sgn * (7 + i * 0.9) + R.range(-0.8, 0.8), null, p[1] - dz * sgn * (7 + i * 0.9) + R.range(-0.8, 0.8),
        heading(dx * sgn, dz * sgn) + R.range(-0.5, 0.5), { act: ACT.idle });
    }
  }
}

function stationHouse(ctx, x, y, z, yaw, atlas, { sign = true } = {}) {
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  const body = S([0.74, 0.72, 0.66], M.PLASTER);
  g.at(x, y, z, yaw, () => {
    // open-fronted hall: back wall, two side walls, columns, red roof
    g.style(S([0.28, 0.25, 0.2], M.CONCRETE));
    g.box(0, -0.4, 0, 12.6, 0.4, 10.6, 'y');
    g.style(body);
    g.box(0, 0, -4.8, 11.6, 5.2, 0.35, 'y');
    g.box(-5.6, 0, -2.6, 0.35, 5.2, 4.4, 'y');
    g.box(5.6, 0, -2.6, 0.35, 5.2, 4.4, 'y');
    g.style(S(C.steel, M.METAL));
    for (const px of [-5.6, -1.9, 1.9, 5.6]) g.cylinder(px, 0, 4.8, 0.14, 0.14, 5.2, 8, false);
    hipRoof(g, 12, 10.2, 5.2, 1.9, 0.8, S([0.5, 0.05, 0.025], M.ROOF_TILE), { soffit: C.darkWood });
  });
  d.at(x, y, z, yaw, () => {
    for (let i = -4; i <= 4; i += 2) windowAt(d, i * 1.15, 2.4, -4.62, 1.5, 1.4, { frame: C.darkSteel });
    d.style(S(C.darkSteel, M.METAL));
    for (const s of [-1, 1]) {
      d.cylinder(s * 2.1, 0, 2.6, 0.08, 0.08, 1.1, 6);
      d.cylinder(s * 3.9, 0, 2.6, 0.08, 0.08, 1.1, 6);
      d.box(s * 3.0, 1.05, 2.6, 1.9, 0.07, 0.07);
    }
    if (sign) signBoard(d, atlas.bondinho, 0, 4.55, 5.0, 7.2, 1.08);
    d.at(-3.8, 0, -3.8, 0, () => bench(d, 2.4));
    d.at(3.8, 0, -3.8, 0, () => bench(d, 2.4));
  });
  ctx.block(x, z, 6.0, 5.2, yaw, y + 7.2);
}

function cableway(ctx, world, life, atlas) {
  const R = rng(611);
  graniteDome(ctx, world, URCA_D, rng(71));
  graniteDome(ctx, world, SUGAR_D, rng(72));
  const A = [CABLE_CITY.x, ctx.h(CABLE_CITY.x, CABLE_CITY.z), CABLE_CITY.z];
  const Um = summit(URCA_D), Sm = summit(SUGAR_D);
  const dirOf = (p, q) => { const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz); return [dx / l, dz / l]; };
  const d1 = dirOf(A, Um), d2 = dirOf(Um, Sm);
  const spans = [
    { a: [A[0] + d1[0] * 8, A[1] + 11, A[2] + d1[1] * 8], b: [Um[0] - d1[0] * 9, Um[1] + 11.5, Um[2] - d1[1] * 9], off: 46 },
    { a: [Um[0] + d2[0] * 9, Um[1] + 11.5, Um[2] + d2[1] * 9], b: [Sm[0] - d2[0] * 9, Sm[1] + 12, Sm[2] - d2[1] * 9], off: 13 },
  ];
  // stations
  stationHouse(ctx, A[0] - d1[0] * 2, A[1] + 0.15, A[2] - d1[1] * 2, facing(d1[0], d1[1]), atlas);
  stationHouse(ctx, Um[0], Um[1], Um[2], facing(d2[0], d2[1]), atlas, { sign: false });
  stationHouse(ctx, Sm[0], Sm[1], Sm[2], facing(-d2[0], -d2[1]), atlas);
  // gantries carrying the cables
  const gantry = (x, y0, y1, z, dx, dz) => {
    const g = ctx.geo(x, z);
    const ox = -dz, oz = dx;
    g.style(S([0.25, 0.27, 0.29], M.METAL));
    for (const s of [-3.6, 3.6]) g.tube([[x + ox * s, y0, z + oz * s], [x + ox * s * 0.8, y1 + 0.3, z + oz * s * 0.8]], 0.28, 8);
    g.tube([[x - ox * 3.6, y1 + 0.35, z - oz * 3.6], [x + ox * 3.6, y1 + 0.35, z + oz * 3.6]], 0.24, 8);
    for (let k = 0; k < 4; k++) {
      const a = lerp(y0, y1, k / 4), b = lerp(y0, y1, (k + 1) / 4);
      g.tube([[x - ox * 3.4, a, z - oz * 3.4], [x + ox * 3.2, b, z + oz * 3.2]], 0.07, 4);
      g.tube([[x + ox * 3.4, a, z + oz * 3.4], [x - ox * 3.2, b, z - oz * 3.2]], 0.07, 4);
    }
  };
  gantry(spans[0].a[0], A[1] - 0.2, spans[0].a[1], spans[0].a[2], d1[0], d1[1]);
  gantry(spans[0].b[0], Um[1] - 2.5, spans[0].b[1], spans[0].b[2], d1[0], d1[1]);
  gantry(spans[1].a[0], Um[1] - 2.5, spans[1].a[1], spans[1].a[2], d2[0], d2[1]);
  gantry(spans[1].b[0], Sm[1] - 2.5, spans[1].b[1], spans[1].b[2], d2[0], d2[1]);

  const SAG = 4.5, SIDE = 2.6;
  const along = (sp, u, side) => {
    const [dx, dz] = dirOf(sp.a, sp.b);
    return [lerp(sp.a[0], sp.b[0], u) - dz * side, lerp(sp.a[1], sp.b[1], u) - SAG * 4 * u * (1 - u), lerp(sp.a[2], sp.b[2], u) + dx * side];
  };
  for (const sp of spans) {
    const g = ctx.geo((sp.a[0] + sp.b[0]) / 2, (sp.a[2] + sp.b[2]) / 2);
    for (const side of [-SIDE, SIDE]) {
      for (const [dy, r] of [[0, 0.085], [-0.34, 0.04]]) {
        const pts = [];
        for (let i = 0; i <= 30; i++) { const p = along(sp, i / 30, side); pts.push([p[0], p[1] + dy, p[2]]); }
        g.style(S([0.03, 0.032, 0.035], M.METAL));
        g.tube(pts, r, 5, { caps: false });
      }
    }
    // two counter-running cabins with their passengers
    const [dx, dz] = dirOf(sp.a, sp.b);
    const yaw = heading(dx, dz);
    const TRAVEL = 28, DWELL = 6, P = 2 * (TRAVEL + DWELL);
    const progress = (t) => {
      const tau = (((t + sp.off) % P) + P) % P;
      const ease = (x) => x * 0.2 + 0.8 * x * x * (3 - 2 * x);
      if (tau < DWELL) return 0;
      if (tau < DWELL + TRAVEL) return ease((tau - DWELL) / TRAVEL);
      if (tau < 2 * DWELL + TRAVEL) return 1;
      return 1 - ease((tau - 2 * DWELL - TRAVEL) / TRAVEL);
    };
    for (const car of [0, 1]) {
      const side = car ? SIDE : -SIDE;
      const place = (t) => along(sp, car ? 1 - progress(t) : progress(t), side);
      life.custom(ctx, 'v', 'cablecar', (t, out) => {
        const p = place(t);
        out.x = p[0]; out.y = p[1]; out.z = p[2]; out.yaw = yaw; out.phase = 0;
      }, { tint: [1, 1, 1] });
      for (let i = 0; i < 12; i++) {
        const lx = -1.65 + (i % 6) * 0.66 + R.range(-0.1, 0.1), lz = (i < 6 ? -0.9 : 0.9) + R.range(-0.15, 0.15);
        const turn = R.range(-0.8, 0.8) + (i < 6 ? Math.PI / 2 : -Math.PI / 2);
        const c = Math.cos(yaw), s = Math.sin(yaw);
        life.custom(ctx, 'p', R.pick(VISIT), (t, out) => {
          const p = place(t);
          out.x = p[0] + c * lx + s * lz; out.y = p[1] - 4.12; out.z = p[2] - s * lx + c * lz; out.yaw = yaw + turn;
        }, { act: R.pick([ACT.idle, ACT.idle, ACT.photo, ACT.wave]), scale: 0.97 });
      }
    }
  }

  gondola(ctx, life, atlas, gantry);

  // queues and sightseers at all three stations
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const x = A[0] - d1[0] * (9 + t * 20) + R.range(-1, 1) + Math.sin(t * 9) * 3 * d1[1];
    const z = A[2] - d1[1] * (9 + t * 20) + R.range(-1, 1) - Math.sin(t * 9) * 3 * d1[0];
    life.person(ctx, R.pick(VISIT), x, null, z, heading(d1[0], d1[1]) + R.range(-0.5, 0.5), { act: ACT.idle });
  }
  mill(life, ctx, VISIT, A[0], A[2], 13, 13, 40, { act: [ACT.idle, ACT.photo] });
  for (const [m, rad] of [[Um, 15], [Sm, 17]]) {
    const g = ctx.detail(m[0], m[2]);
    g.style(S([0.27, 0.24, 0.2], M.COBBLE));
    g.cylinder(m[0], m[1] - 0.3, m[2], rad + 0.6, rad + 0.6, 0.32, 40);
    const posts = [];
    for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; posts.push([m[0] + Math.cos(a) * rad, m[1], m[2] + Math.sin(a) * rad]); }
    fence(g, posts, { h: 1.1, gap: 1.3, rails: 3, style: S(C.darkSteel, M.METAL) });
    for (let i = 0; i < 52; i++) {
      const a = R() * TAU;
      const rr = i < 34 ? rad - R.range(0.45, 1.1) : R.range(7.5, rad - 2);
      const x = m[0] + Math.cos(a) * rr, z = m[2] + Math.sin(a) * rr;
      life.person(ctx, R.pick(VISIT), x, m[1], z, heading(Math.cos(a), Math.sin(a)) + R.range(-0.4, 0.4), { act: R.pick([ACT.idle, ACT.photo, ACT.photo, ACT.wave]) });
    }
    for (let i = 0; i < 6; i++) {
      const a = R() * TAU;
      life.animal(ctx, 'monkey', m[0] + Math.cos(a) * rad, m[1] + 1.12, m[2] + Math.sin(a) * rad, R() * TAU, { act: AACT.idle });
    }
    ctx.lamp(m[0], m[1] + 3.5, m[2], [1.2, 0.8, 0.4], 12, 0.6);
  }
  // access stair and terrace by the city station
  const g = ctx.detail(A[0], A[2]);
  signBoard(g, atlas.bondinho, A[0] - d1[0] * 31, A[1] + 3.1, A[2] - d1[1] * 31, 5.4, 0.82);
  g.style(S(C.darkSteel, M.METAL));
  for (const s of [-2.5, 2.5]) g.box(A[0] - d1[0] * 31 + s, A[1], A[2] - d1[1] * 31, 0.14, 2.7, 0.14);
}

// ---- Corcovado and the Redeemer -------------------------------------------------
function redeemerGeometry() {
  const g = new Geo();
  const stone = S([0.52, 0.535, 0.47], M.ASHLAR, 0.11);
  const shade = S([0.4, 0.42, 0.37], M.ASHLAR, 0.09);
  // robe: a fluted column of drapery widening to the shoulders
  g.style(stone);
  const NA = 96;
  const key = [[0, 3.5, 2.55, 1], [1.2, 3.15, 2.3, 1], [5, 2.8, 2.0, 1], [9, 2.5, 1.8, 0.85], [13, 2.35, 1.68, 0.7], [16, 2.55, 1.74, 0.5], [18.4, 2.5, 1.62, 0.3], [21, 2.85, 1.7, 0.18], [23.3, 3.2, 1.62, 0.1], [24.5, 2.4, 1.35, 0.04], [25.3, 1.05, 0.98, 0], [26.1, 0.82, 0.86, 0]];
  const rings = [];
  const sample = (y) => {
    let i = 0;
    while (i < key.length - 2 && key[i + 1][0] < y) i++;
    const a = key[i], b = key[i + 1];
    const f = sat((y - a[0]) / (b[0] - a[0]));
    return [lerp(a[1], b[1], f), lerp(a[2], b[2], f), lerp(a[3], b[3], f)];
  };
  for (let j = 0; j <= 80; j++) {
    const y = (j / 80) * 26.1;
    const [rx, rz, fold] = sample(y);
    const ring = [];
    for (let i = 0; i < NA; i++) {
      const a = (i / NA) * TAU;
      const front = Math.sin(a) > 0 ? 1 : 0.55;
      const pleat = Math.pow(Math.abs(Math.sin(a * 11 + Math.sin(a * 3) * 1.3 + y * 0.05)), 0.7) - 0.6;
      const k = 1 + fold * front * pleat * 0.11 + fold * 0.025 * Math.sin(a * 31 + y);
      ring.push([Math.cos(a) * rx * k, y, Math.sin(a) * rz * k]);
    }
    rings.push(ring);
  }
  g.loft(rings, { closed: true, caps: false, smooth: true, flip: true });
  // arms with the long hanging sleeves
  for (const s of [-1, 1]) {
    const seg = 40;
    const sleeve = [];
    for (let j = 0; j <= seg; j++) {
      const u = j / seg;
      const x = lerp(1.7, 11.9, u);
      const top = 24.75 - u * 1.05 - 0.18 * Math.sin(u * Math.PI);
      const droop = lerp(4.9, 1.45, Math.pow(u, 0.75)) + 0.22 * Math.sin(u * 17) * (1 - u);
      const half = lerp(1.15, 0.62, u);
      const ring = [];
      const n = 28;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const c = Math.cos(a), sn = Math.sin(a);
        // flat-topped, deep below: y from the crest down to the hanging hem
        const yy = sn > 0 ? top - 0.55 + sn * 0.55 : top - 0.55 + sn * (droop - 0.55);
        const pleat = sn < 0 ? 1 + 0.16 * Math.sin(u * 38 + a * 3) * -sn : 1;
        const zz = c * half * pleat * (sn < 0 ? 1 - 0.55 * sn * sn : 1);
        ring.push([s * x, yy, zz]);
      }
      sleeve.push(ring);
    }
    g.style(stone);
    g.loft(sleeve, { closed: true, caps: true, smooth: true, flip: s > 0 });
    // cuff, wrist and open hand with fingers
    g.style(shade);
    g.tube([[s * 11.75, 23.2, 0], [s * 12.25, 23.18, 0]], [[0.85, 0.68], [0.8, 0.62]], 16);
    g.style(stone);
    g.tube([[s * 12.1, 23.2, 0], [s * 12.75, 23.2, 0.08]], [[0.4, 0.3], [0.36, 0.2]], 12);
    g.tube([[s * 12.7, 23.2, 0.08], [s * 13.15, 23.2, 0.12], [s * 13.5, 23.2, 0.14]], [[0.42, 0.2], [0.52, 0.19], [0.48, 0.15]], 10);
    for (let f = 0; f < 4; f++) {
      const y = 23.55 - f * 0.235;
      const len = [0.52, 0.66, 0.6, 0.45][f];
      g.tube([[s * 13.45, y, 0.14], [s * (13.45 + len * 0.55), y, 0.15], [s * (13.45 + len), y - 0.02, 0.2]], [0.12, 0.105, 0.075], 7);
    }
    g.tube([[s * 12.85, 23.45, 0.16], [s * 13.2, 23.85, 0.22], [s * 13.55, 24.0, 0.26]], [0.17, 0.13, 0.085], 7);
  }
  // collar, sash and the hem of the mantle
  g.style(shade);
  g.tube([[-1.25, 24.9, 0.75], [-0.55, 23.9, 1.45], [0, 23.2, 1.66], [0.55, 23.9, 1.45], [1.25, 24.9, 0.75]], 0.13, 8);
  for (const s of [-1, 1]) {
    g.tube([[s * 2.2, 24.3, 1.15], [s * 1.55, 20, 1.78], [s * 0.75, 16.6, 1.85], [s * 0.25, 12, 1.8], [s * 0.35, 6, 2.05], [s * 0.8, 1.4, 2.4]], 0.15, 8);
  }
  g.tube([[-2.35, 16.4, 0.9], [-1.2, 16.0, 1.75], [0, 15.85, 1.92], [1.2, 16.0, 1.75], [2.35, 16.4, 0.9]], 0.2, 8);
  // the sacred heart
  g.style(S([0.46, 0.47, 0.42], M.ASHLAR, 0.06));
  g.sphere(0.0, 20.9, 1.68, 0.42, 0.5, 0.2, 12, 8);
  // neck, head bowed a little forward
  g.style(stone);
  g.cylinder(0, 25.5, 0.1, 0.72, 0.66, 1.1, 18, false);
  g.at(0, 27.9, 0.25, 0, () => {
    g.style(stone);
    g.sphere(0, 0, 0, 1.12, 1.52, 1.18, 28, 22);
    // hair falling to the shoulders in ridged locks
    g.style(shade);
    g.sphere(0, 0.2, -0.28, 1.4, 1.62, 1.3, 26, 18);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const o = k * 0.17;
        g.tube([[s * (0.18 + o * 0.7), 1.55 - o * 0.5, 0.55 - o], [s * (1.12 + o * 0.12), 0.75 - o * 0.3, 0.62 - o], [s * (1.28 + o * 0.1), -0.6, 0.45 - o], [s * (1.2 + o * 0.35), -1.9, 0.3 - o], [s * (1.35 + o * 0.5), -2.75, 0.1 - o]], [0.12, 0.2, 0.22, 0.2, 0.06], 8);
      }
    }
    // brow, nose, eyes, lips
    g.style(stone);
    for (const s of [-1, 1]) g.tube([[s * 0.1, 0.36, 1.12], [s * 0.45, 0.46, 1.1], [s * 0.78, 0.3, 0.9]], 0.1, 8);
    g.tube([[0, 0.38, 1.1], [0, -0.05, 1.34], [0, -0.28, 1.4]], [0.09, 0.12, 0.17], 10);
    g.tube([[-0.28, -0.62, 1.1], [0, -0.58, 1.2], [0.28, -0.62, 1.1]], 0.07, 8);
    g.style(S([0.2, 0.21, 0.19], M.PLAIN, 0.9));
    for (const s of [-1, 1]) g.sphere(s * 0.4, 0.2, 1.08, 0.2, 0.07, 0.08, 10, 6);
    // moustache and parted beard
    g.style(shade);
    for (const s of [-1, 1]) {
      g.tube([[s * 0.08, -0.45, 1.24], [s * 0.4, -0.62, 1.12], [s * 0.62, -1.0, 0.92]], [0.13, 0.12, 0.04], 8);
      g.tube([[s * 0.22, -0.85, 1.0], [s * 0.3, -1.4, 0.98], [s * 0.14, -1.95, 0.86]], [0.34, 0.26, 0.07], 10);
    }
    g.sphere(0, -1.05, 0.66, 0.62, 0.55, 0.52, 14, 10);
  }, 1, 0.1);
  // feet beneath the hem
  g.style(stone);
  for (const s of [-1, 1]) g.tube([[s * 0.75, 0.25, 1.8], [s * 0.8, 0.2, 2.75], [s * 0.82, 0.16, 3.0]], [[0.4, 0.28], [0.34, 0.2], [0.2, 0.12]], 10);
  return g;
}

function christ(ctx, world, life, atlas) {
  const R = rng(777);
  const { x, z } = CORCOVADO;
  const y = ctx.h(x, z);
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  // terrace: paved deck cantilevered a little past the summit rock
  g.style(S([0.3, 0.27, 0.23], M.COBBLE));
  g.cylinder(x, y - 0.8, z, 16.6, 16.6, 1.0, 56);
  g.style(S([0.24, 0.22, 0.19], M.ASHLAR));
  g.lathe(x, y - 11, z, [[11.5, 0], [13.5, 4], [15.8, 8], [16.4, 10.2]], 56);
  // pedestal: black granite chapel plinth
  const plinth = S([0.075, 0.07, 0.065], M.ASHLAR, 0.3);
  g.style(S([0.3, 0.28, 0.25], M.ASHLAR, 0.25));
  g.box(x, y + 0.2, z, 13, 0.5, 11.5, 'y');
  g.box(x, y + 0.7, z, 11.4, 0.5, 10, 'y');
  g.style(plinth);
  g.lathe(x, y + 1.2, z, [[5.5, 0], [5.3, 0.6], [4.55, 1.0], [4.3, 5.4], [4.65, 5.9], [4.65, 6.4], [4.0, 6.7], [4.0, 6.85]], 8, { smooth: false });
  g.style(S([0.4, 0.38, 0.33], M.ASHLAR, 0.1));
  g.cylinder(x, y + 8.0, z, 3.9, 3.9, 0.3, 8);
  d.at(x, y + 1.2, z, 0, () => {
    doorAt(d, 0, -4.9, 1.5, 2.5, { color: C.darkWood, frame: [0.3, 0.28, 0.24] });
    for (let i = 0; i < 8; i++) {
      d.at(0, 0, 0, (i / 8) * TAU, () => { d.style(S([0.8, 0.6, 0.3], M.GOLD, 0.3)); d.box(0, 5.55, 4.38, 2.2, 0.08, 0.04); });
    }
  });
  const statue = redeemerGeometry().build();
  const node = ctx.node(x, y + 8.25, z, 0);
  ctx.mesh(statue, { parent: node, name: 'redeemer' });
  ctx.cyl(x, z, 6.0, y + 34);
  ctx.block(x, z, 14.2, 1.6, 0, y + 36.5);
  // floodlight boxes
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.4;
    d.style(S(C.darkSteel, M.METAL));
    d.box(x + Math.cos(a) * 8.6, y + 0.2, z + Math.sin(a) * 8.6, 0.6, 0.35, 0.6);
    d.style(S([1.0, 0.85, 0.55], M.LAMP, 0, 0.5));
    d.box(x + Math.cos(a) * 8.45, y + 0.5, z + Math.sin(a) * 8.45, 0.4, 0.08, 0.4);
  }
  ctx.lamp(x, y + 5, z + 6, [1.4, 0.9, 0.45], 16, 0.7);
  // balustrade
  const rail = [];
  for (let i = 0; i <= 56; i++) { const a = (i / 56) * TAU; rail.push([x + Math.cos(a) * 15.9, y + 0.2, z + Math.sin(a) * 15.9]); }
  d.style(S([0.52, 0.5, 0.44], M.MARBLE));
  for (let i = 0; i < 56; i++) {
    const a = rail[i], b = rail[i + 1];
    d.tube([[a[0], y + 1.28, a[2]], [b[0], y + 1.28, b[2]]], 0.11, 6, { caps: false });
    for (let k = 0; k < 4; k++) {
      const px = lerp(a[0], b[0], k / 4), pz = lerp(a[2], b[2], k / 4);
      d.lathe(px, y + 0.2, pz, [[0.09, 0], [0.05, 0.12], [0.12, 0.4], [0.05, 0.85], [0.08, 1.02]], 7);
    }
  }
  // visitors: at the rails, crowding the steps, lying back to frame the whole statue
  for (let i = 0; i < 96; i++) {
    const a = R() * TAU;
    const rim = i < 38;
    const rr = rim ? R.range(14.6, 15.4) : R.range(7.4, 13.6);
    const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
    const act = rim ? R.pick([ACT.photo, ACT.idle, ACT.photo]) : R.pick([ACT.photo, ACT.photo, ACT.idle, ACT.wave, ACT.walk]);
    const yaw = rim ? heading(Math.cos(a), Math.sin(a)) + R.range(-0.4, 0.4) : heading(x - px, z - pz) + R.range(-0.3, 0.3);
    life.person(ctx, R.pick(VISIT), px, y + 0.2, pz, yaw, { act });
  }
  for (let i = 0; i < 6; i++) life.person(ctx, 'photog', x + R.range(-4, 4), y + 0.32, z + R.range(8, 13), R() * TAU, { act: ACT.lie });
  stroll(life, ctx, VISIT, new Path(ctx, ovalPoints(x, z, 11.5, 11.5, 16, 0.05, 3), { y: y + 0.2 }), 26, { speed: [0.5, 1.0], lane: 1.2 });
  // café umbrellas on a side of the deck
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 1.15 + i * 0.24;
    const px = x + Math.cos(a) * 12.6, pz = z + Math.sin(a) * 12.6;
    d.at(px, y + 0.2, pz, 0, () => { umbrella(d, [0.05, 0.25, 0.09], { r: 1.3, h: 2.35 }); table(d, 0.45); });
    for (let k = 0; k < 3; k++) life.person(ctx, R.pick(VISIT), px + Math.cos(k * 2.1) * 0.85, y + 0.2, pz + Math.sin(k * 2.1) * 0.85, heading(-Math.cos(k * 2.1), -Math.sin(k * 2.1)), { act: ACT.sit });
  }

  // zig-zag stair up the last face from the end of the road
  const foot = [1900, -336];
  const y0 = ctx.h(foot[0], foot[1]) + 0.4, y1 = y + 0.2;
  const flights = 10;
  const top = [x + 14.5, z + 7.5];
  const route = [[foot[0] + 4, y0 - 0.4, foot[1] + 6]];
  for (let k = 0; k <= flights; k++) {
    const t = k / flights;
    const bx = lerp(foot[0], top[0], t), bz = lerp(foot[1], top[1], t);
    const side = (k % 2 ? 1 : -1) * 5.5 * (k === 0 || k === flights ? 0 : 1);
    const dx = top[0] - foot[0], dz = top[1] - foot[1], l = Math.hypot(dx, dz);
    const px = bx - (dz / l) * side, pz = bz + (dx / l) * side;
    const yy = Math.max(lerp(y0, y1, t), ctx.h(px, pz) + 0.6);
    route.push([px, k === flights ? y1 : yy, pz]);
  }
  for (let k = 1; k < route.length - 1; k++) {
    const a = route[k], b = route[k + 1];
    const run = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const steps = Math.max(8, Math.round(Math.abs(b[1] - a[1]) / 0.2));
    const yaw = facing(b[0] - a[0], b[2] - a[2]);
    d.style(S([0.36, 0.33, 0.28], M.ASHLAR));
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      d.at(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - 0.25, lerp(a[2], b[2], t), yaw, () => d.box(0, 0, 0, 2.2, 0.28, run / steps + 0.1));
    }
    const ox = -(b[2] - a[2]) / run * 1.15, oz = (b[0] - a[0]) / run * 1.15;
    for (const s of [-1, 1]) {
      d.style(S(C.darkSteel, M.METAL));
      d.tube([[a[0] + ox * s, a[1] + 1.0, a[2] + oz * s], [b[0] + ox * s, b[1] + 1.0, b[2] + oz * s]], 0.05, 5);
      for (let i = 0; i <= 6; i++) d.box(lerp(a[0], b[0], i / 6) + ox * s, lerp(a[1], b[1], i / 6), lerp(a[2], b[2], i / 6) + oz * s, 0.07, 1.0, 0.07);
    }
    // piers down to the rock
    g.style(S([0.27, 0.25, 0.22], M.CONCRETE));
    for (const t of [0.0, 0.5]) {
      const px = lerp(a[0], b[0], t), pz = lerp(a[2], b[2], t), py = lerp(a[1], b[1], t);
      const gy = ctx.h(px, pz);
      if (py - gy > 1.5) g.box(px, gy - 1, pz, 0.7, py - gy + 0.6, 0.7);
    }
    ctx.clear((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, run / 2 + 3, 5, Math.atan2(-(b[2] - a[2]), b[0] - a[0]));
  }
  stroll(life, ctx, VISIT, new Path(ctx, route, { closed: false, smooth: false }), 40, { speed: [0.35, 0.65], lane: 0.5 });
  // souvenir stall and station at the foot
  const sx = 1911, sz = -331, sy = ctx.h(sx, sz);
  stationHouse(ctx, sx, sy + 0.3, sz, facing(-1, 0.4), atlas, { sign: false });
  mill(life, ctx, VISIT, sx - 6, sz + 6, 7, 6, 28, { act: [ACT.idle, ACT.photo] });
  // granite crags around the summit
  for (let i = 0; i < 420; i++) {
    const a = R() * TAU, rr = R.range(17, 62);
    const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
    if (Math.hypot(px - 1887, pz + 354) < 17) continue;
    rock(ctx, px, pz, R.range(0.7, 3.6), [0.17, 0.15, 0.13], { kind: R.chance(0.25) ? 'mossrock' : R.chance(0.5) ? 'rock2' : 'rock', sink: 0.8 });
  }
}

// ---- rainforest ---------------------------------------------------------------
function inCity(x, sd) {
  return x > CITY.x0 - 24 && x < CITY.x1 + 34 && sd < 244;
}

function rainforest(ctx, world) {
  const t = ctx.terrain;
  const keepOut = (x, z) => {
    const sd = inlandDist(x, z);
    if (sd < 22) return true;
    if (inCity(x, sd)) return true;
    if (x > BEACH.x0 - 10 && x < BEACH.x1 + 10 && sd < 112) return true;
    if (hillRoads[0].near(x, z).d < 6.5 || hillRoads[1].near(x, z).d < 6.5) return true;
    if (Math.abs(x - 1015) < 46 && Math.abs(z + 90) < 36) return true;
    if (Math.hypot(x - CABLE_CITY.x, z - CABLE_CITY.z) < 33) return true;
    if (nearGondola(x, z)) return true;
    if (Math.hypot(x - CORCOVADO.x, z - CORCOVADO.z) < 21) return true;
    if (Math.hypot(x - 1911, z + 331) < 13) return true;
    for (const D of [URCA_D, SUGAR_D]) if (Math.hypot((x - D.x) / D.rx, (z - D.z) / D.rz) < 1.08) return true;
    return false;
  };
  const tint = (r) => { const k = r.range(0.72, 1.18); return [k * r.range(0.82, 1.25), k * r.range(0.9, 1.1), k * r.range(0.8, 1.05)]; };
  // canopy
  scatter(ctx, { x0: 120, x1: 2185, spacing: 6.6, seed: 5 }, (x, z, r) => {
    if (keepOut(x, z)) return;
    const fav = Math.hypot(x - FAVELA.x, z - FAVELA.z);
    if (fav < 186 && !r.chance(fav > 168 ? 0.5 : 0.035)) return;
    const granite = t.material(W, x, z, B.granite);
    if (granite > 0.45 && !r.chance(0.06)) return;
    if (t.material(W, x, z, B.road) > 0.3 || t.material(W, x, z, B.sand) > 0.5) return;
    const pick = r();
    const sd = inlandDist(x, z);
    if (sd < 70 && pick < 0.45) ctx.add('coconut', x, null, z, r() * TAU, r.range(0.7, 1.15), tint(r));
    else if (pick < 0.05) ctx.add('emergent', x, null, z, r() * TAU, r.range(0.65, 1.05), tint(r));
    else if (pick < 0.46) ctx.add('jungle', x, null, z, r() * TAU, r.range(0.62, 1.08), tint(r));
    else if (pick < 0.9) ctx.add('jungle2', x, null, z, r() * TAU, r.range(0.7, 1.25), tint(r));
    else if (pick < 0.903) ctx.add('cherry', x, null, z, r() * TAU, r.range(0.6, 0.85), r.chance(0.5) ? [1.05, 1.25, 0.1] : [0.5, 0.32, 0.95]);
    else if (pick < 0.94) ctx.add('coconut', x, null, z, r() * TAU, r.range(0.8, 1.2), tint(r));
    else ctx.add('tropicbush', x, null, z, r() * TAU, r.range(0.9, 1.8), tint(r));
  });
  // understorey
  scatter(ctx, { x0: 320, x1: 2185, spacing: 8.4, seed: 9 }, (x, z, r) => {
    if (keepOut(x, z)) return;
    if (Math.hypot(x - FAVELA.x, z - FAVELA.z) < 182) return;
    if (t.material(W, x, z, B.road) > 0.2 || t.material(W, x, z, B.sand) > 0.5) return;
    if (t.material(W, x, z, B.granite) > 0.5 && !r.chance(0.2)) return;
    ctx.add(r.chance(0.62) ? 'tropicbush' : 'fern', x, null, z, r() * TAU, r.range(0.7, 1.5), tint(r));
  });
}

// ---- the hillside of bright houses -----------------------------------------------
function favelaHouse(ctx, R, x, z, yaw, w, d, floors, color) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  let lo = 1e9, hi = -1e9;
  for (const [u, v] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0]]) {
    const h = ctx.h(x + c * u + s * v, z - s * u + c * v);
    lo = Math.min(lo, h); hi = Math.max(hi, h);
  }
  const y = lerp(lo, hi, 0.42);
  const H = floors * 2.7;
  const g = ctx.geo(x, z), det = ctx.detail(x, z), m = ctx.micro(x, z);
  const brick = R.chance(0.14);
  const style = brick ? S([0.5, 0.2, 0.09], M.BRICK) : S(color, M.PLASTER);
  const roofKind = R();
  g.at(x, y, z, yaw, () => {
    g.style(style);
    g.box(0, 0, 0, w, H, d, 'yY');
    // the underside stepping down the slope: raw brick or concrete, a little set back
    const drop = y - lo + 0.8;
    g.style(R.chance(0.6) ? S([0.36, 0.15, 0.075], M.BRICK) : S([0.3, 0.27, 0.23], M.CONCRETE));
    g.box(0, -drop, -0.1, w - 0.3, drop, d - 0.4, 'yY');
    g.style(S([0.34, 0.31, 0.27], M.CONCRETE));
    g.box(0, -0.16, 0, w + 0.18, 0.2, d + 0.18);
    if (drop > 2.4) {
      for (const k of [-1, 1]) g.box(k * (w / 2 - 0.2), -drop, d / 2 - 0.2, 0.24, drop, 0.24, 'yY');
      g.style(S([0.04, 0.04, 0.05], M.PLAIN, 0.6));
      g.box(R.range(-w / 5, w / 5), -drop * 0.62, d / 2 - 0.28, 0.9, 1.0, 0.06, 'z');
    }
    if (roofKind < 0.62) {
      flatRoof(g, w, d, H, style, { parapet: R.range(0.2, 0.6) });
    } else {
      // low corrugated or tiled shed roof
      const over = 0.35, rise = R.range(0.5, 1.1);
      g.style(R.chance(0.5) ? S([0.4, 0.4, 0.4], M.CORRUGATED, 0.4) : S([0.45, 0.14, 0.055], M.ROOF_TILE));
      g.quad([-w / 2 - over, H, d / 2 + over], [w / 2 + over, H, d / 2 + over], [w / 2 + over, H + rise, -d / 2 - over], [-w / 2 - over, H + rise, -d / 2 - over]);
      g.style(style);
      g.triangle([w / 2, H, d / 2], [w / 2, H, -d / 2], [w / 2, H + rise * 0.95, -d / 2]);
      g.triangle([-w / 2, H, -d / 2], [-w / 2, H, d / 2], [-w / 2, H + rise * 0.95, -d / 2]);
      g.box(0, H, -d / 2 + 0.05, w, rise, 0.1, 'y');
    }
    // water tank, the signature of these roofs
    if (roofKind < 0.62 && R.chance(0.72)) {
      const tx = R.range(-w / 2 + 0.8, w / 2 - 0.8), tz = R.range(-d / 2 + 0.8, d / 2 - 0.8);
      g.style(S([0.015, 0.14, 0.5], M.PLAIN, 0.35));
      g.cylinder(tx, H + 0.45, tz, 0.55, 0.62, 0.95, 10);
      g.style(S([0.012, 0.1, 0.4], M.PLAIN, 0.35));
      g.cylinder(tx, H + 1.4, tz, 0.64, 0.25, 0.22, 10);
      g.style(S([0.2, 0.19, 0.17], M.CONCRETE));
      g.box(tx, H, tz, 1.2, 0.45, 1.2, 'y');
    }
  });
  det.at(x, y, z, yaw, () => {
    // front and side openings
    for (let f = 0; f < floors; f++) {
      const n = Math.max(1, Math.floor(w / 2.1));
      for (let i = 0; i < n; i++) {
        const px = (i - (n - 1) / 2) * (w / n);
        if (f === 0 && i === 0) { doorAt(det, px, d / 2, 0.95, 2.05, { color: R.pick(HOUSE_PAINT), frame: [0.6, 0.55, 0.45], step: true }); continue; }
        det.style(S(R.chance(0.5) ? [0.7, 0.66, 0.56] : [0.05, 0.12, 0.3], M.WINDOW, 0, R.chance(0.22) ? R.range(0.4, 0.8) : 0));
        const yy = f * 2.7 + 1.55;
        det.quad([px - 0.55, yy - 0.55, d / 2 + 0.03], [px + 0.55, yy - 0.55, d / 2 + 0.03], [px + 0.55, yy + 0.55, d / 2 + 0.03], [px - 0.55, yy + 0.55, d / 2 + 0.03], [[0, 0], [1, 0], [1, 1], [0, 1]]);
        det.style(S([0.5, 0.45, 0.36], M.CONCRETE));
        det.box(px, yy - 0.66, d / 2 + 0.08, 1.3, 0.09, 0.18, 'z');
      }
      for (const side of [-1, 1]) {
        det.at(side * w / 2, 0, 0, side * Math.PI / 2, () => {
          if (R.chance(0.75)) windowAt(det, R.range(-d / 4, d / 4), f * 2.7 + 1.55, 0, 0.9, 0.95, { frame: [0.62, 0.56, 0.46], lit: R.chance(0.18) ? 0.55 : 0, sill: false });
        });
      }
      if (f > 0) {
        det.style(S([0.42, 0.38, 0.32], M.CONCRETE));
        det.box(0, f * 2.7 - 0.1, 0.06, w + 0.14, 0.14, d + 0.14);
        if (R.chance(0.3)) balconyAt(det, 0, f * 2.7 + 0.04, d / 2, w * 0.8, { depth: 0.7, solid: R.chance(0.5) ? S(R.pick(HOUSE_PAINT), M.PLASTER) : null });
      }
    }
  });
  m.at(x, y, z, yaw, () => {
    if (roofKind < 0.62 && R.chance(0.55)) {
      const z0 = R.range(-d / 3, d / 3);
      m.style(S(C.darkWood, M.WOOD));
      for (const px of [-w / 2 + 0.3, w / 2 - 0.3]) m.box(px, H, z0, 0.07, 1.7, 0.07);
      laundry(m, [-w / 2 + 0.3, H + 1.65, z0], [w / 2 - 0.3, H + 1.65, z0], R, { colors: HOUSE_PAINT.concat([[0.82, 0.8, 0.76], [0.82, 0.8, 0.76]]), sag: 0.14 });
    }
    if (R.chance(0.3)) {
      m.style(S([0.6, 0.6, 0.62], M.METAL));
      m.sphere(w / 2 + 0.2, H - 0.5, R.range(-1, 1), 0.1, 0.35, 0.35, 10, 6);
    }
    if (R.chance(0.25)) {
      m.style(S([0.1, 0.1, 0.1], M.METAL));
      const px = R.range(-w / 2, w / 2);
      m.tube([[px, H, 0], [px, H + 1.6, 0]], 0.02, 4);
      for (let k = 0; k < 3; k++) m.tube([[px - 0.3 + k * 0.05, H + 1.2 + k * 0.17, 0], [px + 0.3 - k * 0.05, H + 1.2 + k * 0.17, 0]], 0.012, 3);
    }
  });
  ctx.clear(x, z, w / 2 + 0.6, d / 2 + 0.6, yaw);
  ctx.block(x, z, w / 2, d / 2, yaw, y + H + 1.2);
  // life on the roof
  if (roofKind < 0.62 && R.chance(0.07)) {
    const px = x + R.range(-1, 1), pz = z + R.range(-1, 1);
    ctx.world.roofs = ctx.world.roofs || [];
    ctx.world.roofs.push([px, y + H + 0.04, pz]);
  }
  return { y, H, roofKind };
}

function favela(ctx, world, life, atlas) {
  const R = rng(1962);
  const stairs = [-1.35, -0.62, 0.02, 0.7, 1.38].map((a, k) => {
    const pts = [];
    for (let r = 188; r >= 14; r -= 14) {
      const w = a + noise2(r * 0.03, k * 7.7) * 0.22;
      pts.push([FAVELA.x + Math.sin(w) * r, FAVELA.z + Math.cos(w) * r]);
    }
    return pts;
  });
  const nearStair = (x, z) => {
    let best = 1e9;
    for (const s of stairs) {
      for (let i = 0; i < s.length - 1; i++) {
        const [ax, az] = s[i], [bx, bz] = s[i + 1];
        const vx = bx - ax, vz = bz - az;
        const t = sat(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz));
        best = Math.min(best, Math.hypot(x - ax - vx * t, z - az - vz * t));
      }
    }
    return best;
  };
  // houses crowd the slopes in ragged terraces
  let n = 0;
  const placed = [];
  for (let gz = -188; gz <= 188; gz += 6.4) {
    for (let gx = -188 + ((Math.round(gz / 6.4) & 1) * 3.2); gx <= 188; gx += 6.7) {
      const x = FAVELA.x + gx + R.range(-1.3, 1.3), z = FAVELA.z + gz + R.range(-1.3, 1.3);
      const rr = Math.hypot(x - FAVELA.x, z - FAVELA.z);
      if (rr > 180 + noise2(x * 0.05, z * 0.05) * 18 || rr < 9) continue;
      if (rr > 150 && R.chance((rr - 150) / 45)) continue;
      if (ctx.world.edgeDistance(x, z) < 6) continue;
      const sd = inlandDist(x, z);
      if (inCity(x, sd)) continue;
      if (hillRoads[0].near(x, z).d < 8 || hillRoads[1].near(x, z).d < 8) continue;
      if (nearStair(x, z) < 4.4) continue;
      if (noise2(x * 0.035, z * 0.035) > 0.6) continue;      // pockets of trees
      const dx = x - FAVELA.x, dz = z - FAVELA.z;
      const yaw = facing(dx, dz) + R.range(-0.28, 0.28);
      const w = R.range(4.4, 6.8), d = R.range(4.2, 5.8);
      const floors = R.chance(0.14) ? 3 : R.chance(0.5) ? 2 : 1;
      favelaHouse(ctx, R, x, z, yaw, w, d, floors, R.pick(HOUSE_PAINT));
      placed.push([x, z]);
      n++;
    }
  }
  // lean-to sheds and shrubs squeezed into whatever room is left
  const free = (x, z, r) => placed.every(([px, pz]) => Math.abs(px - x) > r || Math.abs(pz - z) > r);
  for (let i = 0; i < 2600; i++) {
    const a = R() * TAU, rr = Math.sqrt(R()) * 184;
    const x = FAVELA.x + Math.cos(a) * rr, z = FAVELA.z + Math.sin(a) * rr;
    if (rr < 11 || ctx.world.edgeDistance(x, z) < 5 || inCity(x, inlandDist(x, z))) continue;
    if (hillRoads[0].near(x, z).d < 6 || hillRoads[1].near(x, z).d < 6 || nearStair(x, z) < 3) continue;
    if (!free(x, z, 4.6)) continue;
    if (i % 3 === 0) {
      favelaHouse(ctx, R, x, z, facing(x - FAVELA.x, z - FAVELA.z) + R.range(-0.5, 0.5), R.range(2.8, 3.8), R.range(2.6, 3.4), 1, R.pick(HOUSE_PAINT));
      placed.push([x, z]);
    } else {
      ctx.add(R.chance(0.7) ? 'tropicbush' : 'fern', x, null, z, R() * TAU, R.range(0.6, 1.3), [R.range(0.7, 1.1), R.range(0.8, 1.1), 0.8]);
    }
  }
  // stairways between them, with neighbours going up and down
  stairs.forEach((pts, k) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const steps = Math.ceil(len / 0.55);
      const yaw = facing(bx - ax, bz - az);
      const dd = ctx.detail((ax + bx) / 2, (az + bz) / 2);
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const px = lerp(ax, bx, t), pz = lerp(az, bz, t);
        dd.style(S(s % 9 === 0 ? [0.45, 0.42, 0.36] : [0.3, 0.28, 0.25], M.CONCRETE));
        dd.at(px, ctx.h(px, pz) - 0.24, pz, yaw, () => dd.box(0, 0, 0, 2.3, 0.36, len / steps + 0.06));
      }
      ctx.clear((ax + bx) / 2, (az + bz) / 2, len / 2 + 1, 2.2, Math.atan2(-(bz - az), bx - ax));
      if (i % 2 === 0) {
        const lx = ax + 1.8, lz = az;
        dd.style(S(C.darkSteel, M.METAL));
        dd.cylinder(lx, ctx.h(lx, lz) - 0.2, lz, 0.07, 0.05, 3.6, 6);
        dd.style(S([1.0, 0.68, 0.3], M.LAMP, 0, 0.7));
        dd.sphere(lx, ctx.h(lx, lz) + 3.45, lz, 0.17, 0.12, 0.17, 8, 5);
        ctx.lamp(lx, ctx.h(lx, lz) + 3.2, lz, [1.3, 0.75, 0.3], 7, 0.8);
      }
    }
    const path = new Path(ctx, pts, { closed: false, smooth: true });
    stroll(life, ctx, STREET, path, 22, { speed: [0.4, 0.9], lane: 0.6 });
  });
  // washing, neighbours, kids with kites
  const roofs = ctx.world.roofs || [];
  for (let i = 0; i < roofs.length; i++) {
    const [x, y, z] = roofs[i];
    life.person(ctx, R.pick(STREET), x, y, z, R() * TAU, { act: R.pick([ACT.idle, ACT.wave, ACT.idle]), tint: R.pick(SWIM) });
    if (i % 7 === 3) kite(ctx, life, R, x + 1, y, z);
  }
  // a little square at the top with a chapel
  const tx = FAVELA.x, tz = FAVELA.z;
  const ty = ctx.h(tx, tz);
  const g = ctx.geo(tx, tz), d = ctx.detail(tx, tz);
  g.at(tx, ty, tz, 0, () => {
    walls(g, 5.4, 4.4, 7.2, S([0.8, 0.78, 0.72], M.PLASTER));
    hipRoof(g, 5.4, 7.2, 4.4, 1.6, 0.4, S([0.45, 0.14, 0.055], M.ROOF_TILE));
    g.style(S([0.8, 0.78, 0.72], M.PLASTER));
    g.box(0, 4.4, 3.0, 1.9, 3.4, 1.5);
    g.style(S([0.05, 0.16, 0.44], M.PLASTER));
    g.lathe(0, 7.8, 3.0, [[1.15, 0], [0.7, 0.75], [0.08, 1.2]], 8);
    g.style(S(C.white, M.PAINT, 0.4));
    g.box(0, 9.0, 3.0, 0.09, 0.9, 0.09);
    g.box(0, 9.45, 3.0, 0.5, 0.09, 0.09);
  });
  d.at(tx, ty, tz, 0, () => {
    doorAt(d, 0, 3.75, 1.2, 2.4, { color: [0.05, 0.16, 0.44] });
    windowAt(d, 0, 6.3, 3.75, 0.7, 1.1, { frame: [0.05, 0.16, 0.44], lit: 0.5 });
  });
  ctx.block(tx, tz, 3, 4, 0, ty + 9);
  mill(life, ctx, STREET, tx, tz + 9, 6, 4, 18, { tints: SWIM, act: [ACT.idle, ACT.wave] });
  signBoard(ctx.detail(1352, -146), atlas.padaria, 1352, ctx.h(1352, -146) + 3.2, -146, 4.2, 0.75);
  // monkeys along rooftops, dogs are scarce
  for (let i = 0; i < 24 && roofs.length; i++) {
    const [x, y, z] = R.pick(roofs);
    life.animal(ctx, 'monkey', x + R.range(-1.6, 1.6), y, z + R.range(-1.6, 1.6), R() * TAU, { act: AACT.idle, scale: 0.9 });
  }
  return n;
}

// a paper kite on its string, tugging in the breeze
function kite(ctx, life, R, x, y, z) {
  life.person(ctx, 'beach', x, y, z, heading(-0.5, 1), { act: ACT.kite, scale: 0.82, tint: R.pick(SWIM) });
  const g = new Geo();
  const color = R.pick(HOUSE_PAINT);
  const dx = R.range(-9, -3), dy = R.range(12, 20), dz = R.range(7, 15);
  g.style(S([0.7, 0.68, 0.62], M.PLAIN, 0.8));
  g.tube([[0, 0, 0], [dx * 0.5, dy * 0.4, dz * 0.5], [dx, dy, dz]], 0.006, 3, { caps: false });
  g.style(S(color, M.FABRIC, 0, 0.08));
  g.card([dx - 0.55, dy, dz], [dx, dy - 0.55, dz], [dx + 0.55, dy, dz], [dx, dy + 0.75, dz]);
  g.style(S(R.pick(HOUSE_PAINT), M.FABRIC, 0, 0.1));
  for (let i = 1; i <= 7; i++) {
    const t = i * 0.34;
    g.card([dx - 0.12, dy - 0.55 - t, dz + Math.sin(i * 1.7) * 0.2], [dx, dy - 0.64 - t, dz + Math.sin(i * 1.7) * 0.2], [dx + 0.12, dy - 0.55 - t, dz + Math.sin(i * 1.7) * 0.2], [dx, dy - 0.46 - t, dz + Math.sin(i * 1.7) * 0.2]);
  }
  const node = ctx.node(x, y + 1.25, z, 0);
  ctx.mesh(g, { parent: node, shadow: 0, name: 'kite' });
  const ph = R() * TAU;
  ctx.on((t) => {
    node.rotation.y = Math.sin(t * 0.43 + ph) * 0.14 + Math.sin(t * 1.3 + ph * 2) * 0.03;
    node.rotation.x = Math.sin(t * 0.71 + ph) * 0.05;
    node.rotation.z = Math.sin(t * 0.57 + ph * 3) * 0.05;
  });
}

// ---- the city behind the beach ---------------------------------------------------
const CROSS = [950, 1078, 1198, 1318, 1438, 1552];
const ROOF_PITCH = { x: 1137, sd: 158, w: 46, d: 24 };

// a flat ribbon following the shore between two inland offsets
function strip(ctx, x0, x1, sdA, sdB, y, style, { step = 4, mode = 'along' } = {}) {
  let u = 0;
  for (let x = x0; x < x1 - 0.01; x += step) {
    const xb = Math.min(x1, x + step);
    const a = shore(x, sdA), b = shore(xb, sdA), c = shore(xb, sdB), d = shore(x, sdB);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const w = sdB - sdA;
    const g = ctx.geo(a.x, a.z);
    g.style(style);
    const uv = mode === 'road'
      ? [[-w / 2, u], [-w / 2, u + len], [w / 2, u + len], [w / 2, u]]
      : [[u, 0], [u + len, 0], [u + len, w], [u, w]];
    g.quad([a.x, y, a.z], [b.x, y, b.z], [c.x, y, c.z], [d.x, y, d.z], uv);
    u += len;
  }
}

function roofClutter(g, R, w, d, H) {
  g.style(S([0.55, 0.53, 0.48], M.CONCRETE));
  g.box(R.range(-w / 4, w / 4), H, R.range(-d / 4, 0), R.range(3, 5), R.range(2.0, 3.2), R.range(3, 4.5), 'y');
  for (let i = 0; i < R.int(2, 5); i++) {
    g.style(S([0.62, 0.62, 0.6], M.METAL));
    g.box(R.range(-w / 2 + 1, w / 2 - 1), H, R.range(-d / 2 + 1, d / 2 - 1), 1.1, 0.7, 0.9, 'y');
  }
  if (R.chance(0.5)) {
    g.style(S([0.015, 0.14, 0.5], M.PLAIN, 0.35));
    g.cylinder(R.range(-w / 3, w / 3), H, R.range(-d / 3, d / 3), 1.1, 1.1, 1.8, 12);
  }
  g.style(S([0.2, 0.2, 0.22], M.METAL));
  const ax = R.range(-w / 3, w / 3);
  g.tube([[ax, H, -d / 4], [ax, H + R.range(3, 7), -d / 4]], 0.07, 5);
}

function tower(ctx, life, R, atlas, x, sd, w, depth, floors, { sign = null, front = true } = {}) {
  const p = shore(x, sd);
  const yaw = facing(p.nx, p.nz);
  const y = ctx.h(p.x, p.z) - 0.1;
  const FH = 3.15, GH = 4.2;
  const H = GH + (floors - 1) * FH;
  const color = R.pick(TOWER_PAINT);
  const wall = S(color, M.PLASTER);
  const trim = S(R.chance(0.5) ? [0.8, 0.78, 0.72] : color.map((c) => c * 0.62), M.CONCRETE);
  const g = ctx.geo(p.x, p.z), d = ctx.detail(p.x, p.z), m = ctx.micro(p.x, p.z);
  const style = R.int(0, 2);          // balcony type: solid band, glass, railing
  const bays = Math.max(3, Math.round(w / 3.4));
  const bw = w / bays;
  g.at(p.x, y, p.z, yaw, () => {
    g.style(wall);
    g.box(0, -0.4, 0, w, H + 0.4, depth, 'yY');
    flatRoof(g, w, depth, H, wall, { parapet: 0.9, trim });
    roofClutter(g, R, w, depth, H);
    // side and rear windows
    for (let f = 1; f < floors; f++) {
      const yy = GH + (f - 1) * FH + 1.65;
      const lit = () => (R.chance(0.14) ? R.range(0.45, 0.85) : 0);
      for (const [rot, span, off] of [[Math.PI / 2, depth, w / 2], [-Math.PI / 2, depth, w / 2], [Math.PI, w, depth / 2]]) {
        const n = Math.max(1, Math.floor(span / 3.3));
        g.at(0, 0, 0, rot, () => {
          for (let i = 0; i < n; i++) {
            const px = (i - (n - 1) / 2) * (span / n);
            g.style(S([0.35, 0.34, 0.32], M.WINDOW, 0, lit()));
            g.quad([px - 0.75, yy - 0.75, off + 0.03], [px + 0.75, yy - 0.75, off + 0.03], [px + 0.75, yy + 0.75, off + 0.03], [px - 0.75, yy + 0.75, off + 0.03], [[0, 0], [1, 0], [1, 1], [0, 1]]);
          }
        });
      }
    }
    // front: glazed doors behind continuous balconies
    for (let f = 1; f < floors; f++) {
      const y0 = GH + (f - 1) * FH;
      for (let i = 0; i < bays; i++) {
        const px = (i - (bays - 1) / 2) * bw;
        g.style(S([0.72, 0.7, 0.66], M.WINDOW, 0, R.chance(0.2) ? R.range(0.45, 0.85) : 0));
        g.quad([px - bw * 0.36, y0 + 0.12, depth / 2 + 0.03], [px + bw * 0.36, y0 + 0.12, depth / 2 + 0.03], [px + bw * 0.36, y0 + 2.5, depth / 2 + 0.03], [px - bw * 0.36, y0 + 2.5, depth / 2 + 0.03], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
      if (front) {
        g.style(trim);
        g.box(0, y0 - 0.16, depth / 2 + 0.6, w * 0.97, 0.18, 1.2, 'z');
        if (style === 0) { g.style(wall); g.box(0, y0 + 0.02, depth / 2 + 1.16, w * 0.97, 0.95, 0.09, 'y'); }
        else if (style === 1) { g.style({ c: [0.2, 0.34, 0.36], m: M.GLASS }); g.box(0, y0 + 0.08, depth / 2 + 1.17, w * 0.96, 0.9, 0.04, 'y'); }
      }
    }
    // ground floor
    g.style(S([0.09, 0.08, 0.07], M.ASHLAR));
    g.box(0, -0.1, depth / 2 + 0.05, w, 0.5, 0.12);
  });
  d.at(p.x, y, p.z, yaw, () => {
    for (let f = 1; f < floors; f++) {
      const y0 = GH + (f - 1) * FH;
      if (front && style === 2) balconyAt(d, 0, y0 + 0.02, depth / 2 + 0.05, w * 0.96, { depth: 1.15 });
      if (front && style < 2) { d.style(S(C.darkSteel, M.METAL)); d.box(0, y0 + 0.99, depth / 2 + 1.17, w * 0.97, 0.06, 0.09); }
      if (front) for (let i = 1; i < bays; i++) { d.style(wall); d.box((i - bays / 2) * bw, y0, depth / 2 + 0.55, 0.14, FH - 0.18, 1.1, 'z'); }
    }
    for (let i = 0; i < bays; i++) {
      const px = (i - (bays - 1) / 2) * bw;
      d.style({ c: [0.1, 0.14, 0.18], m: M.GLASS });
      d.box(px, 0.4, depth / 2 + 0.04, bw * 0.8, 2.7, 0.06, 'z');
      d.style(S(C.darkSteel, M.METAL));
      d.box(px, 0.4, depth / 2 + 0.08, 0.07, 2.7, 0.05);
      d.box(px, 3.1, depth / 2 + 0.08, bw * 0.82, 0.08, 0.06);
    }
    if (front) {
      const cloth = R.pick([[0.02, 0.2, 0.12], [0.5, 0.03, 0.02], [0.02, 0.1, 0.35], [0.75, 0.45, 0.02]]);
      awning(d, 0, 3.75, depth / 2, w * 0.86, 1.9, 0.5, S(cloth, M.FABRIC, 0.45), { poles: false });
      if (sign) signBoard(d, atlas[sign], 0, H + 1.6, depth / 2 - 0.1, Math.min(w * 0.85, 13), 1.7, { emissive: 0.25 });
      else signBoard(d, atlas[R.pick(['padaria', 'bar', 'merc', 'suco', 'coco'])], R.range(-w / 5, w / 5), 4.1, depth / 2 + 0.06, 3.6, 0.66, { emissive: 0.2 });
    }
  });
  // people out on their balconies and at the door
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const local = (u, v) => [p.x + c * u + s * v, p.z - s * u + c * v];
  if (front) {
    for (let i = 0; i < R.int(2, 7); i++) {
      const f = R.int(1, floors - 1);
      const [px, pz] = local(R.range(-w * 0.44, w * 0.44), depth / 2 + 0.72);
      life.person(ctx, R.pick(STREET), px, y + GH + (f - 1) * FH + 0.02, pz, heading(p.nx, p.nz) + R.range(-0.7, 0.7), { act: R.pick([ACT.idle, ACT.idle, ACT.wave]), tint: R.pick(SWIM) });
    }
    m.at(p.x, y, p.z, yaw, () => {
      for (let i = 0; i < 3; i++) {
        const px = R.range(-w / 2 + 1.5, w / 2 - 1.5);
        m.at(px, 0, depth / 2 + 1.5, 0, () => table(m, 0.38));
        for (const k of [-1, 1]) m.at(px + k * 0.6, 0, depth / 2 + 1.5, -k * Math.PI / 2, () => chair(m, S(C.white, M.PAINT, 0.4)));
      }
    });
    for (let i = 0; i < 5; i++) {
      const [px, pz] = local(R.range(-w / 2, w / 2), depth / 2 + R.range(0.8, 3));
      life.person(ctx, R.pick(STREET), px, null, pz, R() * TAU, { act: R.pick([ACT.idle, ACT.sit, ACT.idle]), tint: R.pick(SWIM) });
    }
  }
  ctx.block(p.x, p.z, w / 2 + 1.3, depth / 2 + 1.3, yaw, y + H + 3.5);
  ctx.clear(p.x, p.z, w / 2 + 2, depth / 2 + 2, yaw);
}

function rooftopPitch(ctx, life, R) {
  const { x, sd, w, d } = ROOF_PITCH;
  const p = shore(x, sd);
  const yaw = facing(p.nx, p.nz);
  const y = ctx.h(p.x, p.z) - 0.1;
  const H = 11.5;
  const g = ctx.geo(p.x, p.z), det = ctx.detail(p.x, p.z);
  g.at(p.x, y, p.z, yaw, () => {
    g.style(S([0.7, 0.6, 0.44], M.PLASTER));
    g.box(0, -0.4, 0, w, H + 0.4, d, 'yY');
    flatRoof(g, w, d, H, S([0.7, 0.6, 0.44], M.PLASTER), { parapet: 0.6 });
    g.style(S([0.05, 0.2, 0.045], M.PITCH));
    g.quad([-w / 2 + 2, H + 0.08, d / 2 - 2], [w / 2 - 2, H + 0.08, d / 2 - 2], [w / 2 - 2, H + 0.08, -d / 2 + 2], [-w / 2 + 2, H + 0.08, -d / 2 + 2], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    for (let f = 0; f < 3; f++) {
      for (const [rot, span, off] of [[0, w, d / 2], [Math.PI, w, d / 2], [Math.PI / 2, d, w / 2], [-Math.PI / 2, d, w / 2]]) {
        g.at(0, 0, 0, rot, () => {
          for (let i = 0; i < Math.floor(span / 4); i++) {
            const px = (i - (Math.floor(span / 4) - 1) / 2) * 4;
            g.style(S([0.3, 0.28, 0.26], M.WINDOW, 0, R.chance(0.2) ? 0.6 : 0));
            g.quad([px - 1.1, 1.2 + f * 3.4, off + 0.03], [px + 1.1, 1.2 + f * 3.4, off + 0.03], [px + 1.1, 3.1 + f * 3.4, off + 0.03], [px - 1.1, 3.1 + f * 3.4, off + 0.03], [[0, 0], [1, 0], [1, 1], [0, 1]]);
          }
        });
      }
    }
  });
  det.at(p.x, y, p.z, yaw, () => {
    // tall net cage round the court
    det.style(S([0.18, 0.2, 0.22], M.METAL));
    const corners = [[-w / 2 + 0.6, -d / 2 + 0.6], [w / 2 - 0.6, -d / 2 + 0.6], [w / 2 - 0.6, d / 2 - 0.6], [-w / 2 + 0.6, d / 2 - 0.6]];
    for (let k = 0; k < 4; k++) {
      const a = corners[k], b = corners[(k + 1) % 4];
      const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4);
      for (let i = 0; i <= n; i++) det.cylinder(lerp(a[0], b[0], i / n), H, lerp(a[1], b[1], i / n), 0.05, 0.05, 4.4, 5, false);
      for (const hh of [1.2, 2.8, 4.4]) det.tube([[a[0], H + hh, a[1]], [b[0], H + hh, b[1]]], 0.028, 4);
      for (let i = 0; i < n * 8; i++) det.tube([[lerp(a[0], b[0], i / (n * 8)), H + 1.2, lerp(a[1], b[1], i / (n * 8))], [lerp(a[0], b[0], i / (n * 8)), H + 4.4, lerp(a[1], b[1], i / (n * 8))]], 0.006, 3, { caps: false });
    }
    for (const s of [-1, 1]) goal(det, s * (w / 2 - 2.2), H + 0.08, 0, 3.0, 2.0, 1.0, s);
    for (const [px, pz] of [[-w / 2 + 1, -d / 2 + 1], [w / 2 - 1, -d / 2 + 1], [-w / 2 + 1, d / 2 - 1], [w / 2 - 1, d / 2 - 1]]) {
      det.style(S([0.3, 0.32, 0.34], M.METAL));
      det.cylinder(px, H, pz, 0.09, 0.07, 7, 6);
      det.style(S([1.0, 0.92, 0.75], M.LAMP, 0, 0.8));
      det.box(px * 0.97, H + 6.9, pz * 0.95, 0.9, 0.35, 0.4);
    }
  });
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const world = (u, v) => [p.x + c * u + s * v, p.z - s * u + c * v];
  match(ctx, life, R, world, y + H + 0.08, w / 2 - 3, d / 2 - 2.8, 5);
  for (let i = 0; i < 14; i++) {
    const [px, pz] = world(R.range(-w / 2 + 2, w / 2 - 2), d / 2 - 1.2);
    life.person(ctx, R.pick(STREET), px, y + H + 0.08, pz, heading(-p.nx, -p.nz), { act: R.pick([ACT.idle, ACT.wave, ACT.sit]), tint: R.pick(SWIM) });
  }
  ctx.block(p.x, p.z, w / 2, d / 2, yaw, y + H + 5);
}

function goal(g, x, y, z, width, height, depth, s) {
  g.style(S([0.85, 0.85, 0.83], M.PAINT, 0.4));
  for (const k of [-1, 1]) {
    g.tube([[x, y, z + k * width / 2], [x, y + height, z + k * width / 2], [x + s * depth * 0.6, y + height, z + k * width / 2], [x + s * depth, y, z + k * width / 2]], 0.06, 6);
  }
  g.tube([[x, y + height, z - width / 2], [x, y + height, z + width / 2]], 0.06, 6);
  g.style(S([0.7, 0.7, 0.68], M.ROPE));
  for (let i = 1; i < 12; i++) {
    const pz = z - width / 2 + (i * width) / 12;
    g.tube([[x + s * depth * 0.6, y + height, pz], [x + s * depth, y, pz]], 0.006, 3, { caps: false });
    g.tube([[x, y + height, pz], [x + s * depth * 0.6, y + height, pz]], 0.006, 3, { caps: false });
  }
  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    g.tube([[x + s * lerp(depth, depth * 0.6, t), y + t * height, z - width / 2], [x + s * lerp(depth, depth * 0.6, t), y + t * height, z + width / 2]], 0.006, 3, { caps: false });
  }
}

// players drawn towards a ball that works its way round the field
function match(ctx, life, R, world, y, hw, hd, perSide) {
  const ball = (t) => [Math.sin(t * 0.37) * hw * 0.7 + Math.sin(t * 1.13) * hw * 0.22, Math.sin(t * 0.61 + 1.3) * hd * 0.66 + Math.sin(t * 1.71) * hd * 0.2];
  for (let i = 0; i < perSide * 2; i++) {
    const team = i < perSide ? 0 : 1;
    const k = i % perSide;
    const home = [(team ? 1 : -1) * hw * (k === 0 ? 0.92 : 0.12 + ((k - 1) / perSide) * 0.65), (((k * 0.618) % 1) - 0.5) * hd * 1.6];
    const pull = k === 0 ? 0.08 : 0.25 + ((k * 0.37) % 1) * 0.4;
    const a = R.range(0.5, 1.1), b = R.range(0.6, 1.3), ph = R() * TAU;
    const pos = (t) => {
      const q = ball(t - 0.5 - k * 0.12);
      return [
        clamp(lerp(home[0], q[0], pull) + Math.sin(t * a + ph) * hw * 0.09 * (k ? 1 : 0.2), -hw, hw),
        clamp(lerp(home[1], q[1], pull) + Math.cos(t * b + ph) * hd * 0.13, -hd, hd),
      ];
    };
    life.custom(ctx, 'p', 'beach', (t, out) => {
      const u = pos(t), v = pos(t + 0.15);
      const a0 = world(u[0], u[1]), a1 = world(v[0], v[1]);
      out.x = a0[0]; out.y = y; out.z = a0[1];
      out.yaw = heading(a1[0] - a0[0], a1[1] - a0[1]);
      out.phase = (t * 7.5 + ph) % TAU;
    }, { act: ACT.run, tint: team ? [0.85, 0.68, 0.01] : [0.02, 0.12, 0.55] });
  }
  const g = new Geo();
  g.style(S([0.85, 0.85, 0.83], M.PAINT, 0.35));
  g.sphere(0, 0, 0, 0.11, 0.11, 0.11, 10, 7);
  const node = ctx.node(0, y, 0);
  ctx.mesh(g, { parent: node, shadow: 0b0001, name: 'ball' });
  ctx.on((t) => {
    const u = ball(t);
    const q = world(u[0], u[1]);
    node.position.set(q[0], y + 0.11 + Math.abs(Math.sin(t * 3.1)) * 0.5 * Math.max(0, Math.sin(t * 0.9)), q[1]);
  });
}

function city(ctx, world, life, atlas) {
  const R = rng(2222);
  const taken = (x, half, sd) => CROSS.some((c) => Math.abs(x - c) < half + 7.5) || (Math.abs(sd - ROOF_PITCH.sd) < 22 && Math.abs(x - ROOF_PITCH.x) < half + ROOF_PITCH.w / 2 + 2);
  const rows = [
    { sd: 119, depth: 19, f: [9, 13], x0: 922, x1: 1560, front: true },
    { sd: 158, depth: 21, f: [7, 12], x0: 916, x1: 1558, front: true },
    { sd: 199, depth: 23, f: [5, 9], x0: 925, x1: 1550, front: true },
  ];
  rows.forEach((row, ri) => {
    let x = row.x0;
    let n = 0;
    while (x < row.x1) {
      const w = R.range(15, 25);
      const mid = x + w / 2;
      if (taken(mid, w / 2, row.sd)) { x += 3; continue; }
      const sign = ri === 0 && (n === 3 || n === 14) ? 'hotelBR' : null;
      tower(ctx, life, R, atlas, mid, row.sd, w, row.depth - R.range(0, 4), R.int(row.f[0], row.f[1]), { sign, front: row.front });
      x += w + R.range(2.2, 4.5);
      n++;
    }
  });
  // low houses climbing to the foot of the hills
  for (let x = 912; x < 1565; x += R.range(9, 12)) {
    for (const sd0 of [222, 235]) {
      if (CROSS.some((c) => Math.abs(x - c) < 9)) continue;
      const p = shore(x, sd0 + R.range(-1.5, 1.5));
      const yaw = facing(p.nx, p.nz) + R.range(-0.1, 0.1);
      const y = ctx.h(p.x, p.z);
      const g = ctx.geo(p.x, p.z), d = ctx.detail(p.x, p.z);
      const w = R.range(6, 9), floors = R.int(1, 3), H = floors * 2.9;
      const color = R.pick(HOUSE_PAINT).map((c, i) => lerp(c, 0.62, 0.35));
      g.at(p.x, y, p.z, yaw, () => {
        walls(g, w, H, 8, S(color, M.PLASTER), { plinth: [0.2, 0.18, 0.15] });
        hipRoof(g, w, 8, H, R.range(1.2, 2.0), 0.45, S([0.46, 0.15, 0.06], M.ROOF_TILE));
      });
      d.at(p.x, y, p.z, yaw, () => {
        for (let f = 0; f < floors; f++) {
          for (const px of [-w / 4, w / 4]) windowAt(d, px, f * 2.9 + 1.6, 4, 1.1, 1.2, { frame: [0.7, 0.66, 0.56], lit: R.chance(0.2) ? 0.6 : 0 });
        }
        doorAt(d, 0, 4, 1.1, 2.2, { color: [0.18, 0.1, 0.05] });
      });
      ctx.block(p.x, p.z, w / 2, 4, yaw, y + H + 2);
      ctx.clear(p.x, p.z, w / 2 + 1, 5, yaw);
    }
  }
  rooftopPitch(ctx, life, rng(88));

  // the two back streets and the cross streets
  const road = S([0.05, 0.05, 0.052], M.ASPHALT, 3.6 / 20);
  for (const sd of [138.5, 178.5]) {
    strip(ctx, 918, 1566, sd - 3.6, sd + 3.6, ctx.h(shore(1200, sd).x, shore(1200, sd).z) + 0.035, road, { mode: 'road', step: 5 });
    const loop = new Path(ctx, shorePts(sd - 1.8, 935, 1555).concat(shorePts(sd + 1.8, 935, 1555).reverse()));
    for (let i = 0; i < 12; i++) {
      const kind = R.pick(['car', 'hatch', 'taxi', 'suv', 'car', 'hatch']);
      life.drive(ctx, kind, loop, { speed: 6.5, offset: (i / 12) * loop.length + R.range(-6, 6), tint: carTint(R, kind) });
    }
    for (const side of [-5.0, 5.0]) {
      const walk = new Path(ctx, shorePts(sd + side, 935, 1550, 20), { closed: false });
      stroll(life, ctx, STREET, walk, 46, { speed: [0.8, 1.4], lane: 0.9, tints: SWIM });
    }
  }
  for (const cx of CROSS) {
    const a = shore(cx, 102), b = shore(cx, 236);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
    for (let s = 0; s < len; s += 4) {
      const s1 = Math.min(len, s + 4);
      const g = ctx.geo(a.x + dx * s, a.z + dz * s);
      const y = ctx.h(a.x + dx * s, a.z + dz * s) + 0.05;
      g.style(S([0.05, 0.05, 0.052], M.ASPHALT, 3.2 / 20));
      g.quad([a.x + dx * s + dz * 3.2, y, a.z + dz * s - dx * 3.2], [a.x + dx * s - dz * 3.2, y, a.z + dz * s + dx * 3.2], [a.x + dx * s1 - dz * 3.2, y, a.z + dz * s1 + dx * 3.2], [a.x + dx * s1 + dz * 3.2, y, a.z + dz * s1 - dx * 3.2], [[-3.2, s], [3.2, s], [3.2, s1], [-3.2, s1]]);
    }
    const walk = new Path(ctx, [[a.x + dz * 4.6, a.z - dx * 4.6], [b.x + dz * 4.6, b.z - dx * 4.6]], { closed: false });
    stroll(life, ctx, STREET, walk, 14, { speed: [0.8, 1.4], lane: 0.7, tints: SWIM });
    // street trees
    for (let s = 12; s < len - 4; s += 11) {
      if (Math.abs(s - 36.5) < 7 || Math.abs(s - 76.5) < 7) continue;
      for (const side of [-5.6, 5.6]) ctx.add(R.chance(0.5) ? 'jungle2' : 'coconut', a.x + dx * s + dz * side, null, a.z + dz * s - dx * side, R() * TAU, R.range(0.35, 0.55), [1, 1, 1]);
    }
  }
  // trees and palms between the blocks
  for (let i = 0; i < 560; i++) {
    const x = R.range(915, 1560);
    const sd = R.pick([132, 145, 172, 185, 214]) + R.range(-1, 1);
    const p = shore(x, sd);
    if (CROSS.some((c) => Math.abs(x - c) < 6)) continue;
    ctx.add(R.chance(0.45) ? 'coconut' : 'jungle2', p.x, null, p.z, R() * TAU, R.range(0.4, 0.7), [R.range(0.85, 1.1), R.range(0.9, 1.1), 0.9]);
  }
}

function carTint(R, kind) {
  if (kind === 'taxi') return [0.86, 0.58, 0.012];
  if (kind === 'bus') return R.pick([[0.88, 0.62, 0.02], [0.03, 0.2, 0.55], [0.78, 0.78, 0.75], [0.04, 0.32, 0.16], [0.6, 0.05, 0.03]]);
  return R.pick([[0.65, 0.66, 0.68], [0.03, 0.035, 0.045], [0.75, 0.75, 0.73], [0.5, 0.025, 0.018], [0.025, 0.07, 0.22], [0.2, 0.22, 0.24], [0.06, 0.2, 0.18]]);
}

// ---- Copacabana ------------------------------------------------------------------
function beachSets(world) {
  const levels = (geometry, far1, far2, size, shadow) => [[0, far1, 48, shadow], [far1, far2, 320, 0]].map(([near, far, cell, sh]) => ({
    geometry, near, far, cell, shadow: sh, size, material: propMaterial({ instanced: true, lod: fadeRange(near, far), side: THREE.DoubleSide }),
  }));
  const colors = [[0.72, 0.03, 0.02], [0.02, 0.2, 0.6], [0.02, 0.36, 0.1], [0.86, 0.6, 0.01], [0.82, 0.24, 0.01], [0.62, 0.04, 0.34], [0.02, 0.4, 0.46]];
  colors.forEach((c, i) => {
    const g = new Geo();
    umbrella(g, c, { r: 1.2, h: 2.15, stripes: i % 3 !== 1 });
    world.defineSet('parasol' + i, levels(g.build(), 220, 1700, 2.6, 0b0011));
  });
  const t = new Geo();
  t.style(S([1, 1, 1], M.FABRIC, 0.35));
  t.box(0, 0, 0, 1.85, 0.025, 0.85, 'y');
  world.defineSet('towel', levels(t.build(), 90, 500, 2, 0));
  const ch = new Geo();
  ch.style(S([0.8, 0.8, 0.78], M.METAL));
  for (const s of [-0.28, 0.28]) {
    ch.tube([[0.35, 0.0, s], [-0.2, 0.34, s], [-0.45, 0.86, s]], 0.02, 5);
    ch.tube([[-0.35, 0.0, s], [0.32, 0.36, s]], 0.02, 5);
  }
  ch.style(S([1, 1, 1], M.FABRIC, 0.55));
  ch.quad([0.32, 0.36, 0.28], [0.32, 0.36, -0.28], [-0.2, 0.3, -0.28], [-0.2, 0.3, 0.28]);
  ch.quad([-0.2, 0.3, 0.28], [-0.2, 0.3, -0.28], [-0.45, 0.86, -0.28], [-0.45, 0.86, 0.28]);
  world.defineSet('deckchair', levels(ch.build(), 80, 420, 1.2, 0b0001));
}

const COURTS = [1002, 1128, 1256, 1384, 1502];
const COURT_SD = 42;

function volleyball(ctx, life, R, x) {
  const p = shore(x, COURT_SD);
  const y = ctx.h(p.x, p.z) + 0.02;
  const yaw = heading(p.tx, p.tz);                 // court length runs along the shore
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const local = (u, v) => [p.x + c * u + s * v, p.z - s * u + c * v];
  const g = ctx.detail(p.x, p.z);
  g.at(p.x, y, p.z, yaw, () => {
    g.style(S(C.darkSteel, M.METAL));
    for (const k of [-4.6, 4.6]) g.cylinder(0, -0.2, k, 0.07, 0.06, 2.8, 8);
    g.style(S([0.85, 0.85, 0.82], M.FABRIC));
    g.box(0, 2.38, 0, 0.03, 0.09, 9.2);
    g.box(0, 1.45, 0, 0.02, 0.06, 9.2);
    g.style(S([0.12, 0.12, 0.13], M.ROPE));
    for (let i = 0; i <= 46; i++) g.tube([[0, 1.48, -4.6 + i * 0.2], [0, 2.4, -4.6 + i * 0.2]], 0.006, 3, { caps: false });
    for (let j = 1; j < 5; j++) g.tube([[0, 1.48 + j * 0.18, -4.6], [0, 1.48 + j * 0.18, 4.6]], 0.006, 3, { caps: false });
    // court tapes
    g.style(S([0.05, 0.16, 0.55], M.FABRIC));
    for (const k of [-4.5, 4.5]) g.box(0, 0.0, k, 16, 0.03, 0.08);
    for (const k of [-8, 8]) g.box(k, 0.0, 0, 0.08, 0.03, 9);
  });
  ctx.clear(p.x, p.z, 10, 6, yaw);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const [px, pz] = local(side * (2.2 + i * 3.2), (i ? 1 : -1) * 2.1 + R.range(-0.6, 0.6));
      const [qx, qz] = local(0, 0);
      life.person(ctx, 'beach', px, y, pz, heading(qx - px, qz - pz), { act: ACT.volley, tint: side > 0 ? [0.86, 0.62, 0.01] : [0.02, 0.3, 0.62] });
    }
  }
  for (let i = 0; i < 12; i++) {
    const [px, pz] = local(R.range(-9, 9), (R.chance(0.5) ? 1 : -1) * R.range(5.8, 7.5));
    const [qx, qz] = local(0, 0);
    life.person(ctx, 'beach', px, null, pz, heading(qx - px, qz - pz), { act: R.pick([ACT.idle, ACT.sit, ACT.wave]), tint: R.pick(SWIM) });
  }
  const bg = new Geo();
  bg.style(S([0.85, 0.7, 0.05], M.PAINT, 0.35));
  bg.sphere(0, 0, 0, 0.11, 0.11, 0.11, 10, 7);
  const node = ctx.node(p.x, y + 3, p.z);
  ctx.mesh(bg, { parent: node, shadow: 0b0001, name: 'ball' });
  const ph = R() * 3;
  ctx.on((t) => {
    const beat = (t + ph) / 1.5;
    const k = Math.floor(beat), f = beat - k;
    const dir = k % 2 ? 1 : -1;
    const [px, pz] = local(dir * lerp(-3.6, 3.6, f), Math.sin(k * 2.4) * 2.2 * (f - 0.5));
    node.position.set(px, y + 2.1 + 4 * f * (1 - f) * 2.4, pz);
  });
}

function kiosk(ctx, life, atlas, R, x, k) {
  const p = shore(x, 69.5);
  const y = 3.93;
  const yaw = facing(p.nx, p.nz);
  const g = ctx.geo(p.x, p.z), d = ctx.detail(p.x, p.z), m = ctx.micro(p.x, p.z);
  const roof = k % 2 ? [0.82, 0.55, 0.02] : [0.03, 0.34, 0.36];
  g.at(p.x, y, p.z, yaw, () => {
    g.style(S([0.8, 0.77, 0.68], M.BOARDS, 1));
    g.lathe(0, 0, 0, [[1.85, 0], [1.85, 1.05], [2.05, 1.1], [2.05, 1.18], [1.7, 1.2]], 8, { smooth: false });
    g.style(S(C.steel, M.METAL));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + TAU / 16; g.cylinder(Math.cos(a) * 1.8, 1.15, Math.sin(a) * 1.8, 0.05, 0.05, 1.75, 6, false); }
    g.style(S(roof, M.CORRUGATED, 0.05));
    g.lathe(0, 2.75, 0, [[3.1, 0], [2.4, 0.28], [0.9, 0.9], [0.1, 1.12]], 8, { smooth: false });
    g.style(S([0.1, 0.07, 0.05], M.WOOD));
    g.lathe(0, 2.7, 0, [[0.2, 0.0], [3.05, 0.04]], 8, { smooth: false });
  });
  d.at(p.x, y, p.z, yaw, () => {
    signBoard(d, atlas[k % 2 ? 'coco' : 'suco'], 0, 2.5, 1.95, 2.3, 0.55, { emissive: 0.3 });
    signBoard(d, atlas[k % 2 ? 'suco' : 'coco'], 0, 0.62, 1.76, 1.7, 0.42);
  });
  m.at(p.x, y, p.z, yaw, () => {
    // stacked green coconuts, bottles, stools
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 6 - j * 2; i++) {
        m.style(S([0.13, 0.3, 0.025], M.PLAIN, 0.5));
        m.sphere(-0.75 + i * 0.27 + j * 0.27, 1.32 + j * 0.2, 1.55, 0.13, 0.14, 0.13, 8, 6);
      }
    }
    for (let i = 0; i < 12; i++) {
      m.style(S(R.pick([[0.5, 0.2, 0.01], [0.02, 0.2, 0.08], [0.55, 0.04, 0.02]]), M.PLAIN, 0.2));
      m.cylinder(R.range(0.5, 1.3), 1.2, R.range(0.6, 1.2), 0.04, 0.03, 0.26, 6);
    }
  });
  // vendor, stools, tables under parasols
  life.person(ctx, 'man', p.x, y, p.z, heading(p.nx, p.nz), { act: ACT.work, tint: [0.8, 0.8, 0.76] });
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const local = (u, v) => [p.x + c * u + s * v, p.z - s * u + c * v];
  for (let i = 0; i < 6; i++) {
    const a = -0.9 + i * 0.36;
    const [px, pz] = local(Math.sin(a) * 2.55, Math.cos(a) * 2.55);
    d.style(S(C.darkSteel, M.METAL));
    d.cylinder(px, y, pz, 0.04, 0.04, 0.62, 6, false);
    d.style(S([0.7, 0.05, 0.03], M.PAINT, 0.4));
    d.cylinder(px, y + 0.62, pz, 0.2, 0.2, 0.07, 10);
    if (R.chance(0.7)) life.person(ctx, 'beach', px, y + 0.18, pz, heading(p.x - px, p.z - pz), { act: ACT.sit, tint: R.pick(SWIM) });
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const [px, pz] = local(side * (4.4 + i * 2.6), -0.6 + R.range(-1, 1));
      d.at(px, y, pz, R() * TAU, () => {
        table(d, 0.42);
        d.at(0, 0, 0, 0, () => umbrella(d, R.pick([[0.72, 0.03, 0.02], [0.86, 0.6, 0.01], [0.02, 0.36, 0.1]]), { r: 1.15, h: 2.3 }));
        for (let q = 0; q < 3; q++) d.at(Math.cos(q * 2.1) * 0.72, 0, Math.sin(q * 2.1) * 0.72, -q * 2.1 - Math.PI / 2, () => chair(d, S(C.white, M.PAINT, 0.4)));
      });
      for (let q = 0; q < 3; q++) {
        if (R.chance(0.35)) continue;
        life.person(ctx, 'beach', px + Math.cos(q * 2.1) * 0.7, y + 0.05, pz + Math.sin(q * 2.1) * 0.7, heading(-Math.cos(q * 2.1), -Math.sin(q * 2.1)), { act: ACT.sit, tint: R.pick(SWIM) });
      }
    }
  }
  ctx.cyl(p.x, p.z, 3.2, y + 4);
  ctx.lamp(p.x, y + 2.4, p.z, [1.3, 0.8, 0.4], 6, 0.7);
}

function copacabana(ctx, world, life, atlas) {
  const R = rng(4040);
  beachSets(world);
  const x0 = BEACH.x0 + 6, x1 = BEACH.x1 - 6;
  // the wave-mosaic promenade, retaining edge, avenue and sidewalks
  strip(ctx, x0, x1, BEACH.sand + 0.2, BEACH.sand + BEACH.walk, 3.93, S([0.6, 0.57, 0.5], M.MOSAIC), { step: 3 });
  for (let x = x0; x < x1; x += 4) {
    const a = shore(x, BEACH.sand), b = shore(x + 4, BEACH.sand);
    const g = ctx.geo(a.x, a.z);
    g.style(S([0.42, 0.39, 0.33], M.ASHLAR, 0.1));
    g.quad([b.x, 2.7, b.z], [a.x, 2.7, a.z], [a.x, 4.02, a.z], [b.x, 4.02, b.z]);
    const c = shore(x + 4, BEACH.sand + 0.35), d = shore(x, BEACH.sand + 0.35);
    g.quad([a.x, 4.02, a.z], [d.x, 4.02, d.z], [c.x, 4.02, c.z], [b.x, 4.02, b.z]);
    g.quad([a.x, 4.02, a.z], [b.x, 4.02, b.z], [c.x, 4.02, c.z], [d.x, 4.02, d.z]);
  }
  const A = BEACH.sand + BEACH.walk;                       // 79
  const lane = S([0.045, 0.045, 0.048], M.ASPHALT, 4.3 / 20);
  strip(ctx, x0, x1, A + 0.6, A + 9.2, 3.94, lane, { mode: 'road', step: 5 });
  strip(ctx, x0, x1, A + 13.8, A + 22.4, 3.94, lane, { mode: 'road', step: 5 });
  strip(ctx, x0, x1, A + 9.2, A + 13.8, 4.08, S([0.3, 0.27, 0.22], M.COBBLE), { step: 5 });
  strip(ctx, x0, x1, A, A + 0.6, 4.07, S([0.5, 0.48, 0.42], M.CONCRETE), { step: 5 });
  strip(ctx, CITY.x0, CITY.x1, A + 22.4, A + 29.5, 4.28, S([0.42, 0.38, 0.31], M.COBBLE), { step: 5 });

  // palms and lamps
  for (let x = x0 + 4; x < x1; x += 12.5) {
    const p = shore(x, BEACH.sand + BEACH.walk - 1.3);
    ctx.add('coconut', p.x, 3.9, p.z, R() * TAU, R.range(0.62, 0.9), [1, 1, 1]);
    const q = shore(x + 6, A + 11.5);
    ctx.add('coconut', q.x, 4.0, q.z, R() * TAU, R.range(0.55, 0.82), [1, 1, 1]);
  }
  for (let x = x0 + 12; x < x1; x += 27) {
    const p = shore(x, A + 0.3);
    const d = ctx.detail(p.x, p.z);
    d.at(p.x, 3.95, p.z, facing(p.nx, p.nz), () => {
      d.style(S([0.08, 0.09, 0.1], M.METAL));
      d.cylinder(0, 0, 0, 0.14, 0.08, 6.4, 8);
      for (const s of [-1, 1]) {
        d.tube([[0, 6.3, 0], [0, 6.75, s * 0.4], [0, 6.7, s * 1.0]], 0.045, 6);
        d.style(S([1.0, 0.76, 0.42], M.LAMP, 0, 1.3));
        d.sphere(0, 6.55, s * 1.0, 0.24, 0.17, 0.24, 10, 7);
        d.style(S([0.08, 0.09, 0.1], M.METAL));
        d.sphere(0, 6.72, s * 1.0, 0.27, 0.09, 0.27, 10, 5);
      }
    });
    ctx.cyl(p.x, p.z, 0.25, 11);
    for (const s of [-3.2, 3.2]) { const q = shore(x, A + 0.3 + s); ctx.lamp(q.x, 6.2, q.z, [1.5, 0.95, 0.45], 8.5, 0.85); }
  }
  // benches facing the sea
  for (let x = x0 + 20; x < x1; x += 31) {
    const p = shore(x, BEACH.sand + 2.2);
    const d = ctx.detail(p.x, p.z);
    d.at(p.x, 3.93, p.z, facing(p.nx, p.nz), () => bench(d, 2.0));
    for (let i = 0; i < 2; i++) if (R.chance(0.6)) life.person(ctx, R.pick(STREET), p.x + p.tx * (i - 0.5), 3.93 + 0.02, p.z + p.tz * (i - 0.5), heading(p.nx, p.nz), { act: ACT.sit, tint: R.pick(SWIM) });
  }
  let k = 0;
  for (let x = x0 + 40; x < x1 - 20; x += 66) kiosk(ctx, life, atlas, R, x, k++);

  // courts, towels, parasols, bathers
  for (const x of COURTS) volleyball(ctx, life, R, x);
  const inCourt = (x, sd) => sd > 31 && sd < 54 && COURTS.some((c) => Math.abs(x - c) < 12);
  for (let i = 0; i < 1050; i++) {
    const x = R.range(x0 + 6, x1 - 6), sd = R.range(9, 59);
    if (inCourt(x, sd)) continue;
    const crowdness = noise2(x * 0.021, sd * 0.06);
    if (crowdness < -0.18 && R.chance(0.7)) continue;
    const p = shore(x, sd);
    const y = ctx.h(p.x, p.z);
    ctx.add('parasol' + R.int(0, 6), p.x, y - 0.12, p.z, R() * TAU, R.range(0.85, 1.12), [1, 1, 1]);
    ctx.cyl(p.x, p.z, 0.2, y + 2.4);
    const n = R.int(0, 3);
    for (let j = 0; j < n; j++) {
      const ox = R.range(-1.5, 1.5), oz = R.range(-1.4, 1.4);
      const px = p.x + ox, pz = p.z + oz;
      const py = ctx.h(px, pz);
      const seaYaw = heading(p.nx, p.nz) + R.range(-0.5, 0.5);
      const mode = R();
      const towel = R.pick(SWIM);
      if (mode < 0.38) {
        ctx.add('towel', px, py + 0.015, pz, seaYaw, 1, towel);
        life.person(ctx, 'beach', px, py + 0.06, pz, seaYaw, { act: ACT.lie, tint: R.pick(SWIM) });
      } else if (mode < 0.62) {
        ctx.add('towel', px, py + 0.015, pz, seaYaw, 1, towel);
        life.person(ctx, 'beach', px, py + 0.04, pz, seaYaw, { act: ACT.crosslegged, tint: R.pick(SWIM) });
      } else if (mode < 0.82) {
        ctx.add('deckchair', px, py, pz, seaYaw, 1, towel);
        if (R.chance(0.75)) life.person(ctx, 'beach', px, py - 0.12, pz, seaYaw, { act: ACT.sit, tint: R.pick(SWIM) });
      } else {
        life.person(ctx, 'beach', px, py, pz, R() * TAU, { act: R.pick([ACT.idle, ACT.wave, ACT.photo]), tint: R.pick(SWIM) });
      }
    }
  }
  // coolers, bags, balls
  for (let i = 0; i < 420; i++) {
    const p = shore(R.range(x0, x1), R.range(8, 58));
    const m = ctx.micro(p.x, p.z);
    m.at(p.x, ctx.h(p.x, p.z), p.z, R() * TAU, () => {
      if (i % 3 === 0) { m.style(S([0.8, 0.8, 0.78], M.PAINT, 0.4)); m.box(0, 0, 0, 0.52, 0.34, 0.32); m.style(S(R.pick(SWIM), M.PAINT, 0.35)); m.box(0, 0.34, 0, 0.55, 0.07, 0.35); }
      else if (i % 3 === 1) { m.style(S(R.pick(SWIM), M.FABRIC)); m.sphere(0, 0.14, 0, 0.24, 0.17, 0.17, 10, 7); }
      else { m.style(S(R.pick(SWIM), M.PAINT, 0.35)); m.sphere(0, 0.14, 0, 0.14, 0.14, 0.14, 10, 7); }
    });
  }
  // walkers along the water's edge and games in the shallows
  for (const sd of [4.5, 7.5]) {
    stroll(life, ctx, ['beach'], new Path(ctx, shorePts(sd, x0 + 10, x1 - 10, 12), { closed: false }), 90, { speed: [0.7, 1.4], lane: 1.1, tints: SWIM });
  }
  stroll(life, ctx, ['beach'], new Path(ctx, shorePts(19, x0 + 10, x1 - 10, 14), { closed: false }), 14, { speed: [2.8, 3.4], lane: 2, tints: SWIM });
  // lifeguard towers
  for (const x of [880, 1066, 1196, 1318, 1446, 1566]) {
    const p = shore(x, 16);
    const y = ctx.h(p.x, p.z);
    const d = ctx.detail(p.x, p.z);
    d.at(p.x, y, p.z, facing(p.nx, p.nz), () => {
      d.style(S([0.82, 0.8, 0.74], M.BOARDS, 1));
      for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) d.tube([[px * 1.2, -0.3, pz * 1.2], [px * 0.85, 2.4, pz * 0.85]], 0.09, 6);
      d.box(0, 2.4, 0, 2.3, 0.14, 2.3);
      fence(d, [[-1.1, 2.54, 1.1], [-1.1, 2.54, -1.1], [1.1, 2.54, -1.1], [1.1, 2.54, 1.1]], { h: 0.85, gap: 0.7, style: S([0.82, 0.8, 0.74], M.WOOD) });
      for (const px of [-1, 1]) d.box(px, 2.5, -1, 0.1, 2.1, 0.1);
      d.style(S([0.75, 0.04, 0.02], M.CORRUGATED, 0.02));
      d.box(0, 4.55, -0.15, 2.7, 0.12, 2.4);
      d.style(S([0.8, 0.8, 0.78], M.METAL));
      d.tube([[1.1, 2.5, -1.1], [1.1, 6.2, -1.1]], 0.03, 5);
      d.style(S([0.8, 0.08, 0.01], M.FABRIC, 0, 0, 0.4));
      d.card([1.12, 5.5, -1.1], [2.0, 5.5, -1.1], [2.0, 6.15, -1.1], [1.12, 6.15, -1.1]);
    });
    life.person(ctx, 'beach', p.x, y + 2.54, p.z, heading(p.nx, p.nz), { act: ACT.idle, tint: [0.8, 0.12, 0.01] });
    ctx.cyl(p.x, p.z, 1.8, y + 5);
  }

  // promenade: strollers, joggers, cyclists
  for (const [sd, n, speed] of [[66.2, 120, [0.8, 1.3]], [73.4, 120, [0.8, 1.4]], [76.0, 34, [2.8, 3.5]]]) {
    const loop = new Path(ctx, shorePts(sd, x0 + 6, x1 - 6, 14).concat(shorePts(sd + 0.9, x0 + 6, x1 - 6, 14).reverse()), { y: 3.93 });
    stroll(life, ctx, STREET, loop, n * 2, { speed, lane: 0.35, tints: SWIM });
  }
  const bikeway = new Path(ctx, shorePts(77.2, x0 + 8, x1 - 8, 14).concat(shorePts(78.4, x0 + 8, x1 - 8, 14).reverse()), { y: 3.93 });
  for (let i = 0; i < 44; i++) {
    life.drive(ctx, 'bike', bikeway, {
      speed: 4.4, offset: (i / 44) * bikeway.length + R.range(-5, 5), tint: R.pick(SWIM),
      riders: [{ kind: R.pick(['man', 'woman', 'beach']), x: -0.05, y: 0.28, z: 0, act: ACT.cycle, tint: R.pick(SWIM) }],
    });
  }
  // avenue traffic, right-hand
  const east = shorePts(A + 3.0, x0 + 14, x1 - 14, 16), west = shorePts(A + 20.0, x0 + 14, x1 - 14, 16);
  const east2 = shorePts(A + 7.0, x0 + 20, x1 - 20, 16), west2 = shorePts(A + 16.0, x0 + 20, x1 - 20, 16);
  for (const [pts, n, speed] of [[east.concat(west.slice().reverse()), 44, 10], [east2.concat(west2.slice().reverse()), 36, 12.5]]) {
    const loop = new Path(ctx, pts, { y: 3.95 });
    for (let i = 0; i < n; i++) {
      const kind = i % 7 === 2 ? 'bus' : R.pick(['car', 'hatch', 'taxi', 'car', 'suv', 'hatch', 'taxi']);
      life.drive(ctx, kind, loop, { speed, offset: (i / n) * loop.length + R.range(-3, 3), tint: carTint(R, kind) });
    }
  }
  // bus shelters
  for (const x of [900, 1040, 1230, 1360, 1480]) {
    const p = shore(x, A + 25);
    const d = ctx.detail(p.x, p.z);
    d.at(p.x, 4.28, p.z, facing(p.nx, p.nz), () => {
      d.style(S(C.darkSteel, M.METAL));
      for (const s of [-2, 2]) d.box(s, 0, -0.6, 0.12, 2.5, 0.12);
      d.box(0, 2.5, 0, 4.6, 0.1, 1.9);
      d.style({ c: [0.15, 0.2, 0.22], m: M.GLASS });
      d.box(0, 0.4, -0.68, 4.0, 1.7, 0.04);
      signBoard(d, atlas.bus1, 0, 2.85, 0.9, 2.2, 0.42, { emissive: 0.5 });
      bench(d, 3.0);
    });
    mill(life, ctx, STREET, p.x, p.z, 2.4, 1.0, 9, { tints: SWIM, face: [p.x + p.nx * 20, p.z + p.nz * 20] });
  }
}

// ---- the sea: surf, swimmers, surfers and boats -----------------------------------
function sea(ctx, world, water, fx, life) {
  const R = rng(5150);
  const sdOf = (x, z) => -inlandDist(x, z);
  water.area(W, 'sea', {
    x0: 600, x1: 2200, z0: 20, z1: 915, step: 4.2, level: SEA,
    inside: (x, z) => inlandDist(x, z) < 7 || (x > 1620 && ctx.h(x, z) < SEA + 0.35 && z > coast(x) - 8),
    shore: (x, z) => sdOf(x, z),
    foam: (x, z) => (sdOf(x, z) > 34 ? smooth(SEA - 3.5, SEA - 0.2, ctx.h(x, z)) * 0.85 : 0),
  });
  // breaking foam thrown up along the beach
  for (let x = BEACH.x0 + 20; x < BEACH.x1; x += 46) {
    const p = shore(x, -17);
    fx.add(W, 'surfSpray', p.x, SEA + 0.6, p.z, { radius: 12, count: 14 });
  }
  // spray against the rocks below the domes
  for (const D of [URCA_D, SUGAR_D]) {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      for (let r = 1.2; r < 2.0; r += 0.03) {
        const x = D.x + Math.cos(a) * D.rx * r, z = D.z + Math.sin(a) * D.rz * r;
        if (ctx.world.edgeDistance(x, z) < 4) break;
        if (ctx.h(x, z) < SEA - 0.4) {
          if (i % 3 === 0) fx.add(W, 'surfSpray', x, SEA + 0.3, z, { radius: 4, count: 16 });
          break;
        }
      }
    }
  }
  // surfers: paddle out, sit in the line-up, take a wave in
  const board = (color) => {
    const g = new Geo();
    g.style(S(color, M.PAINT, 0.2));
    const rings = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const x = lerp(-1.05, 1.1, u);
      const w = 0.27 * Math.pow(Math.sin(Math.PI * clamp(u * 0.92 + 0.06, 0, 1)), 0.7);
      const ring = [];
      for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; ring.push([x, Math.sin(a) * 0.035, Math.cos(a) * w]); }
      rings.push(ring);
    }
    g.loft(rings, { closed: true, caps: true, smooth: true });
    g.style(S([0.8, 0.8, 0.78], M.PAINT, 0.25));
    g.box(0, 0.032, 0, 1.7, 0.008, 0.05);
    return g.build();
  };
  const boards = [[0.8, 0.05, 0.02], [0.9, 0.66, 0.02], [0.02, 0.3, 0.7], [0.82, 0.82, 0.8], [0.02, 0.5, 0.3]].map(board);
  const PERIOD = (TAU / 1.18) * 6, RIDE = 7.2, SPEED = 1.18 / 0.165;
  for (let i = 0; i < 30; i++) {
    const x = lerp(BEACH.x0 + 40, BEACH.x1 - 50, (i + R.range(0.1, 0.9)) / 30);
    const off = R.range(0, PERIOD);
    const dir = R.sign();
    const crest = (px, pz, t, near) => {
      const n = noiseTex(px * 0.0031, pz * 0.0031);
      const k = Math.round((0.165 * near + 1.18 * t + n * 5.5 - Math.PI / 2) / TAU);
      return (Math.PI / 2 + TAU * k - 1.18 * t - n * 5.5) / 0.165;
    };
    const pose = (t, out) => {
      const tau = (((t + off) % PERIOD) + PERIOD) % PERIOD;
      if (tau < RIDE) {
        // riding: stay just ahead of one crest all the way in
        const t0 = t - tau;
        const startSd = 70;
        const p0 = shore(x, -startSd);
        const c0 = crest(p0.x, p0.z, t0, startSd);
        let sd = c0 - SPEED * tau;
        for (let it = 0; it < 2; it++) {
          const q = shore(x + dir * tau * 3.2, -sd);
          sd = crest(q.x, q.z, t, sd);
        }
        const s = sd - 1.7;
        const q = shore(x + dir * tau * 3.2, -s);
        out.px = q.x; out.pz = q.z;
        out.y = seaHeight(q.x, q.z, s, t) + 0.05;
        const vx = q.tx * dir * 3.2 - q.nx * SPEED * 0.6, vz = q.tz * dir * 3.2 - q.nz * SPEED * 0.6;
        out.yaw = heading(vx, vz);
        out.riding = Math.min(1, tau * 2, (RIDE - tau) * 2);
        return out;
      }
      const u = (tau - RIDE) / (PERIOD - RIDE);
      const e = u * u * (3 - 2 * u);
      const s = lerp(70 - SPEED * RIDE, 70, e);
      const q = shore(x + dir * RIDE * 3.2 * (1 - e), -s);
      out.px = q.x; out.pz = q.z;
      out.y = seaHeight(q.x, q.z, s, t) - 0.04;
      out.yaw = heading(q.nx * (u < 0.85 ? 1 : -1), q.nz * (u < 0.85 ? 1 : -1));
      out.riding = 0;
      return out;
    };
    const tmp = {};
    life.custom(ctx, 'p', 'beach', (t, out) => {
      pose(t, tmp);
      out.x = tmp.px; out.z = tmp.pz; out.yaw = tmp.yaw;
      out.act = tmp.riding > 0.5 ? ACT.surf : ACT.sit;
      out.y = tmp.y - (tmp.riding > 0.5 ? 0 : 0.42);
    }, { act: ACT.surf, tint: R.pick(SWIM) });
    const node = ctx.node(0, 0, 0);
    ctx.mesh(boards[i % boards.length], { parent: node, shadow: 0, name: 'surfboard' });
    ctx.on((t) => {
      pose(t, tmp);
      node.position.set(tmp.px, tmp.y + 0.01, tmp.pz);
      node.rotation.y = tmp.yaw;
    });
    water.boat(W, (t) => { pose(t, tmp); return { x: tmp.px, z: tmp.pz, y: SEA, hx: Math.cos(tmp.yaw), hz: -Math.sin(tmp.yaw), speed: tmp.riding * 2.2 }; }, 0.7, 0.28);
  }
  // swimmers bobbing in the breakers
  for (let i = 0; i < 190; i++) {
    const x = R.range(BEACH.x0 + 20, BEACH.x1 - 20), s = R.range(4, 27);
    const p = shore(x, -s);
    const yaw = R() * TAU;
    const ph = R() * TAU;
    const deep = smooth(2, 12, s);
    const bed = ctx.h(p.x, p.z);
    life.custom(ctx, 'p', 'beach', (t, out) => {
      const w = seaHeight(p.x, p.z, s, t);
      out.x = p.x + Math.sin(t * 0.31 + ph) * 0.5;
      out.z = p.z + Math.cos(t * 0.27 + ph) * 0.5;
      out.y = Math.max(bed, lerp(bed, w - 1.32, deep));
      out.yaw = yaw + Math.sin(t * 0.2 + ph) * 0.8;
      out.phase = (t * 2 + ph) % TAU;
    }, { act: R.pick([ACT.idle, ACT.wave, ACT.volley]), tint: R.pick(SWIM) });
  }
  // sailing boats and launches offshore
  const cruise = (cx, cz, rx, rz, speed, kind, tint, off, size) => {
    const per = TAU * Math.sqrt((rx * rx + rz * rz) / 2);
    const w = (speed / per) * TAU;
    const at = (t) => {
      const a = off + w * t;
      return { x: cx + Math.cos(a) * rx, z: cz + Math.sin(a) * rz, hx: -Math.sin(a) * rx, hz: Math.cos(a) * rz };
    };
    life.custom(ctx, 'v', kind, (t, out) => {
      const q = at(t);
      out.x = q.x; out.z = q.z;
      out.y = seaHeight(q.x, q.z, sdOf(q.x, q.z), t) * 0.6 + SEA * 0.4;
      out.yaw = heading(q.hx, q.hz);
      out.phase = 0;
    }, { tint, scale: size });
    water.boat(W, (t) => {
      const q = at(t);
      const l = Math.hypot(q.hx, q.hz) || 1;
      return { x: q.x, z: q.z, y: SEA, hx: q.hx / l, hz: q.hz / l, speed };
    }, 5 * size, 1.6 * size);
  };
  const SAILS = [[0.85, 0.83, 0.78], [0.85, 0.83, 0.78], [0.75, 0.08, 0.02], [0.02, 0.2, 0.55], [0.9, 0.6, 0.02]];
  [[1050, 270, 90, 44], [1180, 330, 120, 52], [1390, 300, 100, 48], [1510, 400, 110, 60], [1320, 430, 160, 40], [900, 300, 60, 40], [1830, 560, 140, 90], [2060, 280, 80, 90], [1640, 480, 90, 70], [1150, 210, 60, 30], [1420, 235, 80, 34]].forEach(([cx, cz, rx, rz], i) => {
    cruise(cx, cz, rx, rz, 3.2 + (i % 3), i % 4 === 3 ? 'fishing' : 'sailboat', SAILS[i % SAILS.length], i * 2.1, 0.85 + (i % 3) * 0.15);
  });
  // moorings in the sheltered bay behind the Sugarloaf neck
  const g = ctx.detail(1875, 285);
  for (let j = 0; j < 3; j++) {
    const jx = 1840 + j * 44;
    const z0 = coast(jx) - 3;
    g.style(S([0.28, 0.2, 0.11], M.BOARDS, 1));
    g.box(jx, SEA + 0.45, z0 + 28, 2.4, 0.18, 58);
    g.style(S(C.darkWood, M.WOOD));
    for (let s = 2; s < 58; s += 5) for (const k of [-1.1, 1.1]) g.cylinder(jx + k, SEA - 4, z0 + s, 0.16, 0.16, 5.1, 7);
    for (let s = 8; s < 56; s += 7.5) {
      for (const k of [-1, 1]) {
        const kind = R.pick(['rowboat', 'rowboat', 'sailboat', 'fishing']);
        const bx = jx + k * (kind === 'rowboat' ? 3.2 : 6.2), bz = z0 + s + R.range(-1, 1);
        const ph = R() * TAU, yaw = heading(k, 0), scale = kind === 'sailboat' ? 0.75 : 0.8;
        life.custom(ctx, 'v', kind, (t, out) => {
          out.x = bx; out.z = bz; out.y = SEA + Math.sin(t * 1.3 + ph) * 0.07; out.yaw = yaw + Math.sin(t * 0.5 + ph) * 0.04; out.phase = 0;
        }, { tint: R.pick([[0.8, 0.8, 0.76], [0.05, 0.2, 0.5], [0.6, 0.05, 0.03], [0.85, 0.6, 0.02], [0.02, 0.35, 0.3]]), scale });
      }
    }
    stroll(life, ctx, STREET, new Path(ctx, [[jx, SEA + 0.64, z0 + 2], [jx, SEA + 0.64, z0 + 54]], { closed: false }), 5, { speed: [0.5, 1.0], lane: 0.6 });
  }
}

// ---- the reef cut open at the face ----------------------------------------------
function coralSets(world) {
  const make = [];
  // staghorn
  make.push(() => {
    const g = new Geo(), r = rng(31);
    g.style({ c: [1, 1, 1], m: M.PLAIN, p: 0.85 });
    const branch = (from, dir, len, rad, depth) => {
      const mid = [from[0] + dir[0] * len * 0.55 + r.range(-0.1, 0.1), from[1] + dir[1] * len * 0.55, from[2] + dir[2] * len * 0.55 + r.range(-0.1, 0.1)];
      const to = [from[0] + dir[0] * len, from[1] + dir[1] * len + 0.08, from[2] + dir[2] * len];
      g.tube([from, mid, to], [rad, rad * 0.8, rad * 0.5], 5);
      if (depth > 0) {
        for (let i = 0; i < 3; i++) {
          const d = [dir[0] + r.range(-0.8, 0.8), dir[1] + r.range(0.0, 0.5), dir[2] + r.range(-0.8, 0.8)];
          const l = Math.hypot(...d);
          branch(i ? mid : to, d.map((v) => v / l), len * 0.68, rad * 0.6, depth - 1);
        }
      }
    };
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + r.range(-0.4, 0.4);
      branch([0, -0.1, 0], [Math.cos(a) * 0.5, 0.86, Math.sin(a) * 0.5], 0.75, 0.13, 2);
    }
    return g.build();
  });
  // brain coral
  make.push(() => {
    const g = new Geo();
    g.style({ c: [1, 1, 1], m: M.PLAIN, p: 0.9 });
    const rings = [];
    for (let j = 0; j <= 18; j++) {
      const ph = (j / 18) * Math.PI * 0.55;
      const ring = [];
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * TAU;
        const groove = 1 - 0.1 * Math.pow(Math.abs(Math.sin(a * 7 + Math.sin(ph * 9) * 2.2)), 0.4);
        const rr = Math.cos(ph) * groove;
        ring.push([Math.cos(a) * rr, Math.sin(ph) * 0.72 * groove - 0.05, Math.sin(a) * rr]);
      }
      rings.push(ring);
    }
    const base = g.count;
    g.loft(rings, { closed: true, caps: false, smooth: true, flip: true });
    for (let v = base; v < g.count; v++) {
      const k = 0.65 + 0.5 * Math.abs(Math.sin(v * 0.37));
      g.col[v * 3] *= k; g.col[v * 3 + 1] *= k; g.col[v * 3 + 2] *= k;
    }
    return g.build();
  });
  // table coral
  make.push(() => {
    const g = new Geo(), r = rng(41);
    g.style({ c: [1, 1, 1], m: M.PLAIN, p: 0.85 });
    g.tube([[0, -0.1, 0], [0.1, 0.5, 0.0], [0.05, 0.85, 0]], [0.3, 0.16, 0.3], 8);
    g.lathe(0.05, 0.8, 0, [[0.2, 0], [0.9, 0.1], [1.35, 0.2], [1.3, 0.27], [0.6, 0.24], [0.05, 0.22]], 22);
    for (let i = 0; i < 70; i++) {
      const a = r() * TAU, rr = Math.sqrt(r()) * 1.28;
      g.tube([[0.05 + Math.cos(a) * rr, 1.0, Math.sin(a) * rr], [0.05 + Math.cos(a) * (rr + 0.05), 1.18 + r.range(0, 0.12), Math.sin(a) * (rr + 0.05)]], [0.05, 0.02], 4);
    }
    return g.build();
  });
  // barrel and tube sponges
  make.push(() => {
    const g = new Geo(), r = rng(53);
    g.style({ c: [1, 1, 1], m: M.PLAIN, p: 0.9 });
    for (let i = 0; i < 6; i++) {
      const x = r.range(-0.45, 0.45), z = r.range(-0.45, 0.45), h = r.range(0.5, 1.5), rad = r.range(0.11, 0.2);
      g.lathe(x, -0.1, z, [[rad * 0.7, 0], [rad, h * 0.5], [rad * 1.25, h], [rad * 0.85, h], [rad * 0.6, h * 0.75]], 10);
    }
    return g.build();
  });
  // sea fan
  make.push(() => {
    const g = new Geo(), r = rng(67);
    g.style({ c: [1, 1, 1], m: M.PLAIN, p: 0.8 });
    g.tube([[0, -0.1, 0], [0, 0.35, 0]], 0.09, 6);
    const twig = (x, y, a, len, depth) => {
      const nx = x + Math.sin(a) * len, ny = y + Math.cos(a) * len;
      g.tube([[x, y, r.range(-0.03, 0.03)], [nx, ny, r.range(-0.03, 0.03)]], [0.02 + depth * 0.012, 0.012 + depth * 0.008], 4, { caps: false });
      if (depth > 0) { twig(nx, ny, a - r.range(0.25, 0.65), len * 0.76, depth - 1); twig(nx, ny, a + r.range(0.25, 0.65), len * 0.76, depth - 1); if (r.chance(0.5)) twig(nx, ny, a + r.range(-0.15, 0.15), len * 0.7, depth - 1); }
    };
    for (const a of [-0.6, 0, 0.6]) twig(0, 0.3, a, 0.5, 4);
    return g.build();
  });
  make.forEach((fn, i) => {
    const geometry = fn();
    world.defineSet('coral' + i, [{ geometry, near: 0, far: 620, cell: 80, shadow: 0, size: 3, material: propMaterial({ instanced: true, lod: fadeRange(0, 620), side: THREE.DoubleSide }) }]);
  });
}

function wreck(ctx, R, x, z, yaw) {
  const y = ctx.h(x, z) + 0.4;
  const g = ctx.detail(x, z);
  const timber = S([0.1, 0.065, 0.035], M.WOOD);
  const weed = S([0.05, 0.1, 0.04], M.WOOD);
  g.at(x, y, z, yaw, () => {
    // keel and ribs of an old hull heeled on its side
    g.style(timber);
    g.tube([[-11, 0.2, 0], [-6, -0.1, 0], [5, 0, 0], [10, 0.9, 0], [11.5, 3.0, 0]], 0.28, 8);
    for (let i = 0; i <= 17; i++) {
      const px = -10 + i * 1.18;
      const w = 3.1 * Math.pow(Math.sin(Math.PI * clamp((i + 1.2) / 20, 0, 1)), 0.7);
      for (const s of [-1, 1]) {
        const broken = R.chance(0.24) ? 0.45 : 1;
        const pts = [];
        for (let k = 0; k <= 6; k++) {
          const t = (k / 6) * broken;
          pts.push([px, Math.pow(t, 1.8) * 3.2, s * w * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2)]);
        }
        g.style(R.chance(0.3) ? weed : timber);
        g.tube(pts, 0.14, 6);
      }
    }
    for (let k = 1; k < 7; k++) {
      const t = k / 8;
      for (const s of [-1, 1]) {
        if (R.chance(0.35)) continue;
        const a = R.int(0, 6), b = a + R.int(5, 10);
        const pts = [];
        for (let i = a; i <= Math.min(17, b); i++) {
          const w = 3.1 * Math.pow(Math.sin(Math.PI * clamp((i + 1.2) / 20, 0, 1)), 0.7);
          pts.push([-10 + i * 1.18, Math.pow(t, 1.8) * 3.2, s * (w * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2) + 0.12)]);
        }
        if (pts.length > 1) { g.style(timber); g.tube(pts, [[0.07, 0.22]], 6); }
      }
    }
    // fallen mast with its yard, anchor, scattered cargo and coin
    g.style(timber);
    g.tube([[-1, 0.8, 0], [1.5, 3.2, 3.0], [4.5, 4.4, 8.5]], [0.3, 0.24, 0.15], 8);
    g.tube([[0.2, 2.6, 4.9], [4.2, 3.9, 3.4]], 0.11, 6);
    g.style(S([0.09, 0.05, 0.035], M.METAL));
    g.tube([[12.5, 0.0, 2.2], [12.8, 2.4, 2.4]], 0.14, 8);
    g.tube([[11.4, 0.7, 1.7], [12.1, 0.0, 2.1], [12.5, -0.1, 2.2], [13.0, 0.0, 2.4], [13.8, 0.7, 2.9]], 0.14, 8);
    g.tube([[12.1, 2.2, 2.0], [13.5, 2.2, 2.9]], 0.1, 6);
    for (let i = 0; i < 16; i++) {
      g.style(S([0.4, 0.2, 0.09], M.PLAIN, 0.8));
      g.at(R.range(-8, 8), -0.2, R.range(3.5, 7.5) * R.sign(), R() * TAU, () => g.lathe(0, 0, 0, [[0.07, 0], [0.28, 0.2], [0.34, 0.55], [0.16, 0.9], [0.09, 0.98], [0.14, 1.06]], 12), 1, R.range(0.4, 1.5));
    }
    g.style(S([0.14, 0.08, 0.035], M.WOOD));
    g.box(-3.2, -0.1, 0.9, 1.3, 0.7, 0.8);
    g.style(S([0.9, 0.62, 0.16], M.GOLD, 0.28, 0.15));
    for (let i = 0; i < 240; i++) g.sphere(-3.2 + R.range(-0.9, 1.4), 0.58 - Math.abs(R.gauss()) * 0.3, 0.9 + R.range(-0.5, 0.8), 0.07, 0.02, 0.07, 6, 3);
  });
}

function reef(ctx, world, life, water) {
  const R = rng(9090);
  coralSets(world);
  const faceZ = (x) => x * TAN;
  const CORAL = [[0.85, 0.22, 0.08], [0.75, 0.1, 0.32], [0.45, 0.14, 0.6], [0.9, 0.58, 0.05], [0.16, 0.46, 0.2], [0.8, 0.36, 0.28], [0.1, 0.4, 0.55], [0.82, 0.7, 0.48], [0.6, 0.05, 0.05]];
  for (let i = 0; i < 5200; i++) {
    const x = REEF.x + R.range(-190, 200);
    const near = i < 3800;
    const z = faceZ(x) - (near ? 0.8 + Math.pow(R(), 1.5) * 34 : R.range(20, 130));
    if (noise2(x * 0.055, z * 0.055) < -0.28) continue;
    const y = ctx.h(x, z);
    if (y > -6) continue;
    const kind = R.int(0, 4);
    const s = R.range(0.5, 1.8) * (kind === 2 ? 1.1 : 1);
    const lift = faceZ(x) - z < 9 ? 1.5 : 1.15;
    ctx.add('coral' + kind, x, y - 0.15, z, R() * TAU, [s, s * R.range(0.8, 1.3), s], R.pick(CORAL).map((v) => v * lift));
  }
  for (let i = 0; i < 1100; i++) {
    const x = REEF.x + R.range(-200, 210), z = faceZ(x) - 0.8 - Math.pow(R(), 1.4) * 46;
    const y = ctx.h(x, z);
    if (y > -5) continue;
    if (i % 3 === 0) rock(ctx, x, z, R.range(0.5, 2.4), [0.2, 0.15, 0.13], { kind: 'rock', y: y + 0.2 });
    else ctx.add(R.chance(0.5) ? 'fern' : 'reed', x, y - 0.2, z, R() * TAU, R.range(0.6, 1.5), [0.45, 0.95, 0.5]);
  }
  wreck(ctx, R, 1322, faceZ(1322) - 12, 0.5);

  // the great turning school
  const sx = REEF.x, sz = faceZ(REEF.x) - 11, sy = -10.5;
  for (let i = 0; i < 900; i++) {
    const u = R(), v = R();
    const h = (v - 0.5) * 13;
    const rr = (2.6 + u * 4.4) * (1 - Math.pow(Math.abs(h) / 8.2, 2) * 0.55);
    const a0 = R() * TAU, w = (0.62 + R.range(-0.07, 0.07)) * (4.6 / (rr + 1.4)) * 0.9;
    const bob = R() * TAU;
    life.custom(ctx, 'f', 'fish', (t, out) => {
      const a = a0 + w * t;
      const k = 1 + 0.1 * Math.sin(t * 0.37 + h * 0.5);
      out.x = sx + Math.cos(a) * rr * k + Math.sin(t * 0.11) * 5;
      out.z = sz + Math.sin(a) * rr * k * 0.82;
      out.y = sy + h + Math.sin(t * 0.9 + bob) * 0.25 + Math.sin(a * 2 + t * 0.5) * 0.35;
      out.yaw = heading(-Math.sin(a), Math.cos(a) * 0.82);
    }, { tint: R.chance(0.1) ? [0.9, 0.9, 0.5] : [R.range(0.75, 1.0), R.range(0.85, 1.05), R.range(1.0, 1.25)], scale: R.range(0.5, 0.78) });
  }
  // bright reef fish in small parties
  for (let g = 0; g < 46; g++) {
    const cx = REEF.x + R.range(-140, 150), cz = faceZ(cx) - R.range(2.5, 20);
    const cy = Math.min(-3.5, ctx.h(cx, cz) + R.range(1.4, 7));
    const color = R.pick([[1.2, 0.75, 0.02], [0.05, 0.3, 1.2], [1.2, 0.25, 0.02], [1.2, 1.1, 0.05], [0.7, 0.05, 0.5], [0.1, 0.9, 0.7]]);
    const rx = R.range(2, 7), w = R.range(0.2, 0.5) * R.sign();
    for (let i = 0; i < 9; i++) {
      const a0 = R.range(-0.5, 0.5) + g, oy = R.range(-0.7, 0.7), orad = R.range(-0.8, 0.8);
      life.custom(ctx, 'f', 'fish', (t, out) => {
        const a = a0 + w * t;
        out.x = cx + Math.cos(a) * (rx + orad);
        out.z = cz + Math.sin(a) * (rx * 0.35 + orad * 0.4);
        out.y = cy + oy + Math.sin(t * 1.3 + i) * 0.15;
        out.yaw = heading(-Math.sin(a) * rx * Math.sign(w), Math.cos(a) * rx * 0.35 * Math.sign(w));
      }, { tint: color, scale: R.range(0.28, 0.55) });
    }
  }
  // turtles gliding past the glass
  [[1236, -6.5, 3.6, 14, 1.6], [1266, -12.5, 4.2, 12, 4.6], [1218, -13, 3.2, 10, 4.1], [1292, -7, 5, 16, 1.2], [1170, -14, 5, 12, 5.0]].forEach(([x, y, depth, rx, ph], i) => {
    const z = faceZ(x) - depth;
    life.custom(ctx, 'f', 'turtle', (t, out) => {
      const a = ph + t * 0.085 * (i % 2 ? -1 : 1);
      out.x = x + Math.cos(a) * rx;
      out.z = z + Math.sin(a) * Math.min(depth - 1.5, 4.5);
      out.y = y + Math.sin(t * 0.43 + ph) * 0.9;
      const dir = i % 2 ? -1 : 1;
      out.yaw = heading(-Math.sin(a) * rx * dir, Math.cos(a) * Math.min(depth - 1.5, 4.5) * dir);
    }, { scale: 2.5 - i * 0.13 });
  });
  // a few drifting jellies
  for (let i = 0; i < 18; i++) {
    const x = REEF.x + R.range(-90, 120), z = faceZ(x) - R.range(2, 14), y = R.range(-14, -3.5), ph = R() * TAU;
    life.custom(ctx, 'f', 'jelly', (t, out) => {
      out.x = x + Math.sin(t * 0.09 + ph) * 2; out.z = z; out.y = y + Math.sin(t * 0.55 + ph) * 0.7; out.yaw = ph;
    }, { scale: R.range(0.35, 0.75) });
  }
}

// ---- birds, gliders and sundry wildlife ------------------------------------------
function wildlife(ctx, world, life) {
  const R = rng(13131);
  // perches with toucans and macaws where they will be seen close
  const perch = (x, y, z, yaw, kind, n) => {
    const d = ctx.detail(x, z);
    d.at(x, y, z, yaw, () => {
      d.style(S([0.14, 0.09, 0.05], M.BARK));
      d.tube([[-2.2, -0.35, 0.1], [-0.6, -0.12, 0], [0.9, -0.05, 0.05], [2.1, 0.12, -0.1]], [0.17, 0.11, 0.09, 0.05], 8);
      d.tube([[-1.6, -0.3, 0], [-1.9, 0.5, 0.2]], [0.07, 0.03], 6);
    });
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < n; i++) {
      const u = -1.1 + (i * 2.4) / Math.max(1, n - 1) + R.range(-0.15, 0.15);
      life.bird(ctx, kind, x + c * u, y + 0.03, z - s * u, R() * TAU, { act: BACT.perch, scale: 1.05 });
    }
    // trunk down to the ground
    const gy = ctx.h(x - c * 2.2, z + s * 2.2);
    d.style(S([0.14, 0.09, 0.05], M.BARK));
    d.tube([[x - c * 2.2, gy - 0.5, z + s * 2.2], [x - c * 2.35, (gy + y) / 2, z + s * 2.3], [x - c * 2.2, y - 0.3, z + s * 2.2]], [0.42, 0.28, 0.18], 9);
    ctx.add('jungle2', x - c * 3.4, null, z + s * 3.4, R() * TAU, 0.9, [1, 1.05, 0.9]);
  };
  const spots = [[1846, -352], [1889, -386], [1520, -252], [1236, -250], [1030, -126], [1668, 128], [1900, -318], [1480, -180]];
  spots.forEach(([x, z], i) => {
    const y = Math.max(ctx.h(x, z) + R.range(3.5, 6), i < 2 ? ctx.h(CORCOVADO.x, CORCOVADO.z) + 1.5 : 0);
    perch(x, y, z, R() * TAU, i % 2 ? 'toucan' : 'macaw', R.int(3, 5));
  });
  // flocks over the canopy
  const flock = (cx, cy, cz, rad, kind, n, speed) => {
    for (let i = 0; i < n; i++) {
      const lag = i * 0.055 + R.range(-0.02, 0.02), dr = R.range(-5, 5), dy = R.range(-2.5, 2.5);
      const w = speed / rad;
      life.custom(ctx, 'b', kind, (t, out) => {
        const a = w * t - lag;
        out.x = cx + Math.cos(a) * (rad + dr);
        out.z = cz + Math.sin(a) * (rad * 0.55 + dr);
        out.y = cy + dy + Math.sin(a * 3) * 3 + Math.sin(t * 2 + i) * 0.4;
        out.yaw = heading(-Math.sin(a), Math.cos(a) * 0.55);
      }, { act: BACT.flap });
    }
  };
  flock(1560, 66, 40, 150, 'macaw', 14, 12);
  flock(1830, 330, -340, 70, 'toucan', 7, 9);
  flock(1100, 56, -180, 130, 'toucan', 9, 10);
  flock(1900, 190, 200, 210, 'gull', 18, 11);
  flock(1300, 26, 150, 190, 'gull', 24, 10);
  // hang gliders drifting off the mountain
  const colors = [[0.82, 0.05, 0.02], [0.9, 0.64, 0.02], [0.02, 0.32, 0.6]];
  for (let k = 0; k < 3; k++) {
    const g = new Geo();
    g.style(S(colors[k], M.FABRIC, 0.4, 0.05));
    for (const s of [-1, 1]) {
      g.card([1.8, 0, 0], [-0.9, -0.1, s * 5.2], [-1.6, -0.12, s * 5.0], [-0.7, 0.06, 0]);
    }
    g.style(S([0.7, 0.7, 0.72], M.METAL));
    g.tube([[1.8, -0.02, 0], [-0.7, 0.02, 0]], 0.04, 5);
    g.tube([[0.1, 0, 0], [0.6, -1.5, 0.6], [0.6, -1.5, -0.6], [0.1, 0, 0]], 0.025, 4);
    g.style(S([0.05, 0.06, 0.08], M.FABRIC));
    g.tube([[-0.9, -0.9, 0], [0.2, -0.95, 0], [0.75, -1.1, 0]], [0.17, 0.2, 0.12], 8);
    g.style(S([0.7, 0.3, 0.05], M.PLAIN, 0.4));
    g.sphere(0.9, -1.08, 0, 0.14, 0.14, 0.14, 8, 6);
    const node = ctx.node(0, 0, 0);
    ctx.mesh(g, { parent: node, shadow: 0, name: 'glider' });
    const [cx, cy, cz, rad] = [[1720, 210, -60, 150], [1480, 150, -240, 190], [1960, 300, -220, 130]][k];
    ctx.on((t) => {
      const a = (k * 2.2) + t * (8 / rad);
      node.position.set(cx + Math.cos(a) * rad, cy + Math.sin(t * 0.3 + k) * 6, cz + Math.sin(a) * rad * 0.7);
      node.rotation.y = heading(-Math.sin(a), Math.cos(a) * 0.7);
      node.rotation.x = -0.18;
    });
  }
}

function groundPitch(ctx, life) {
  const R = rng(660);
  const x = 1015, z = -90;
  const y = ctx.h(x, z) + 0.06;
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  g.style(S([0.1, 0.2, 0.045], M.PITCH));
  g.quad([x - 32, y, z + 20], [x + 32, y, z + 20], [x + 32, y, z - 20], [x - 32, y, z - 20], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  for (const s of [-1, 1]) goal(d, x + s * 30.2, y, z, 7.3, 2.44, 1.8, s);
  // stand, fence, floodlights
  for (let k = 0; k < 4; k++) {
    g.style(S([0.4, 0.38, 0.33], M.CONCRETE));
    g.box(x, y - 0.1, z - 23.5 - k * 1.1, 40, 0.45 + k * 0.45, 1.1, 'y');
    for (let i = 0; i < 46; i++) {
      if (R.chance(0.28)) continue;
      life.person(ctx, R.pick(STREET), x - 19.5 + i * 0.86 + R.range(-0.2, 0.2), y + 0.2 + k * 0.45, z - 23.5 - k * 1.1, heading(0, 1), { act: R.chance(0.2) ? ACT.wave : ACT.sit, tint: R.pick(SWIM) });
    }
  }
  fence(d, [[x - 35, y, z + 23], [x + 35, y, z + 23], [x + 35, y, z - 21.5]], { h: 2.2, gap: 3.5, rails: 4, style: S(C.darkSteel, M.METAL) });
  fence(d, [[x - 35, y, z + 23], [x - 35, y, z - 21.5]], { h: 2.2, gap: 3.5, rails: 4, style: S(C.darkSteel, M.METAL) });
  for (const [px, pz] of [[-35, -22], [35, -22], [-35, 24], [35, 24]]) {
    d.style(S([0.3, 0.32, 0.34], M.METAL));
    d.cylinder(x + px, y, z + pz, 0.2, 0.12, 14, 8);
    d.style(S([1.0, 0.92, 0.75], M.LAMP, 0, 1.0));
    d.box(x + px, y + 14, z + pz, 1.8, 0.8, 0.4);
    ctx.lamp(x + px * 0.8, y + 4, z + pz * 0.8, [1.2, 0.9, 0.55], 14, 0.6);
  }
  match(ctx, life, R, (u, v) => [x + u, z + v], y, 29, 18, 11);
  mill(life, ctx, STREET, x, z + 25.5, 28, 1.2, 34, { tints: SWIM, face: [x, z], act: [ACT.idle, ACT.wave] });
}

// ---- hill roads ------------------------------------------------------------------
function roads(ctx, life) {
  const R = rng(818);
  const o = {};
  hillRoads.forEach((line, ri) => {
    const pts = [];
    for (let s = 0; s <= line.length; s += 4) {
      line.at(s, o);
      pts.push([o.x, o.z, o.tx, o.tz]);
    }
    let u = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az, atx, atz] = pts[i], [bx, bz, btx, btz] = pts[i + 1];
      const h = 3.4;
      const a0 = [ax + atz * h, az - atx * h], a1 = [ax - atz * h, az + atx * h];
      const b0 = [bx + btz * h, bz - btx * h], b1 = [bx - btz * h, bz + btx * h];
      const len = Math.hypot(bx - ax, bz - az);
      if (inlandDist(ax, az) < 18) continue;
      const g = ctx.geo(ax, az);
      const y = (p) => ctx.h(p[0], p[1]) + 0.18;
      const ya = Math.max(y(a0), y(a1), y([ax, az])), yb = Math.max(y(b0), y(b1), y([bx, bz]));
      g.style(S([0.06, 0.058, 0.056], M.ASPHALT, h / 20));
      g.quad([a0[0], ya, a0[1]], [a1[0], ya, a1[1]], [b1[0], yb, b1[1]], [b0[0], yb, b0[1]], [[-h, u], [h, u], [h, u + len], [-h, u + len]]);
      // retaining walls under the edges
      g.style(S([0.25, 0.22, 0.18], M.ASHLAR));
      g.quad([a1[0], ya - 3.2, a1[1]], [b1[0], yb - 3.2, b1[1]], [b1[0], yb, b1[1]], [a1[0], ya, a1[1]]);
      g.quad([b0[0], yb - 3.2, b0[1]], [a0[0], ya - 3.2, a0[1]], [a0[0], ya, a0[1]], [b0[0], yb, b0[1]]);
      if (i % 5 === 0) {
        const d = ctx.detail(ax, az);
        d.style(S([0.75, 0.73, 0.68], M.CONCRETE));
        d.box(a0[0], ya, a0[1], 0.18, 0.7, 0.18);
      }
      u += len;
    }
    const route = pts.filter((p) => inlandDist(p[0], p[1]) >= 18).map(([x, z]) => [x, Math.max(ctx.h(x, z)) + 0.24, z]);
    const path = new Path(ctx, route.filter((_, i) => i % 3 === 0 || i === route.length - 1), { closed: false });
    const n = ri ? 10 : 7;
    for (let i = 0; i < n; i++) {
      const kind = R.pick(['camper', 'car', 'hatch', 'camper', 'taxi']);
      life.drive(ctx, kind, path, { speed: 6, offset: (i / n) * path.length * 2, lane: 1.7, tint: carTint(R, kind), yOff: 0.05 });
    }
  });
}

export function brazil(ctx, world) {
  const { water, fx, life, atlas } = world;
  world.roofs = [];
  cableway(ctx, world, life, atlas);
  christ(ctx, world, life, atlas);
  rainforest(ctx, world);
  favela(ctx, world, life, atlas);
  city(ctx, world, life, atlas);
  copacabana(ctx, world, life, atlas);
  sea(ctx, world, water, fx, life);
  reef(ctx, world, life, water);
  groundPitch(ctx, life);
  roads(ctx, life);
  wildlife(ctx, world, life);
  // morning haze lying in the valleys of the forest
  for (const [x, z] of [[820, -190], [640, -80], [1060, -330], [1560, -480], [2010, -260]]) fx.add(W, 'bigmist', x, ctx.h(x, z) + 14, z, { radius: 20, count: 12 });
}

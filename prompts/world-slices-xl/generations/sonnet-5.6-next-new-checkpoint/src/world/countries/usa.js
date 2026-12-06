// United States: the Grand Canyon. The green Colorado with rafts running its rapids,
// a river camp on a sandbar, a swaying footbridge, mules and hikers on the
// switchbacks, the stone watchtower and the lodge on the juniper rim, condors on
// the thermals, and a long-necked sea reptile turned to stone in the cut face.
import { M, Geo } from '../geo.js';
import { S, C, windowAt, doorAt, gableRoof, bench, table, chair, signBoard, fence, cable, barrel, crate, stoneWall, lampPost, laundry } from '../kit.js';
import { fadeRange } from '../instances.js';
import { propMaterial } from '../../render/props.js';
import { RIM_Y, colorado, canyonBase, BUTTES, WATCHTOWER, OVERLOOK, LODGE, rimRoad, rimPath, trail, SANDBAR, RAPIDS } from '../../layout/usa.js';
import { Path, ACT, AACT, BACT } from '../life.js';
import { scatter } from '../vegetation.js';
import { rock, cavityFrame, linePoints, stroll, mill } from './common.js';
import { rng, TAU, smooth, noise2, fbm, clamp, lerp, sat, boxSD } from '../../lib/math.js';

const W = 4;
const heading = (dx, dz) => Math.atan2(-dz, dx);   // models whose front is +x
const facing = (dx, dz) => Math.atan2(dx, dz);     // buildings whose front is +z

const WALKERS = ['man', 'woman', 'hiker', 'hiker', 'photog'];
const HIKE_TINTS = [[0.65, 0.05, 0.02], [0.02, 0.14, 0.42], [0.05, 0.28, 0.14], [0.78, 0.45, 0.03], [0.55, 0.5, 0.38], [0.28, 0.05, 0.3], [0.04, 0.34, 0.4], [0.72, 0.7, 0.66], [0.8, 0.2, 0.02]];
const TIMBER = S([0.17, 0.085, 0.035], M.WOOD);
const DARKWOOD = S(C.darkWood, M.WOOD);
const LOG = S([0.2, 0.1, 0.042], M.BARK);
const RUBBLE = S([0.34, 0.2, 0.11], M.ROCK);
const STEEL = S([0.17, 0.18, 0.19], M.METAL);
const RAIL = S([0.09, 0.075, 0.062], M.METAL);

// the same rock column the shaders paint, for boulders that must match their wall
export function strataColor(y) {
  if (y > 27) return [0.50, 0.41, 0.28];
  if (y > 17) return [0.40, 0.27, 0.16];
  if (y > -11) return [0.60, 0.49, 0.33];
  if (y > -31) return [0.30, 0.075, 0.036];
  if (y > -63) return [0.40, 0.16, 0.08];
  if (y > -122) return [0.37, 0.10, 0.052];
  if (y > -132) return [0.27, 0.20, 0.13];
  if (y > -151) return [0.19, 0.185, 0.115];
  if (y > -178) return [0.24, 0.13, 0.07];
  return [0.075, 0.062, 0.062];
}

const riverAt = (x) => {
  let best = null;
  for (let z = -110; z <= 130; z += 8) {
    const n = colorado.near(x, z);
    if (n.d < 1e8 && (!best || n.d < best.d)) best = { d: n.d, s: n.s, x: n.px, z: n.pz, y: n.y, w: n.w, tx: n.tx, tz: n.tz };
  }
  return best;
};

// first solid ground met coming out of the canyon (towards +z)
const rimEdge = (ctx, x, from, to) => {
  for (let z = from; z <= to; z += 0.8) if (ctx.h(x, z) > RIM_Y - 0.9) return z;
  return null;
};

const slopeAt = (ctx, x, z, e = 1.4) => Math.hypot(ctx.h(x + e, z) - ctx.h(x - e, z), ctx.h(x, z + e) - ctx.h(x, z - e)) / (2 * e);

// asphalt ribbon with painted lines, laid on the ground along a Line
function road(ctx, line, half, from = 0, to = null) {
  const end = to ?? line.length;
  const n = Math.ceil((end - from) / 3);
  const a = {}, b = {};
  for (let i = 0; i < n; i++) {
    line.at(from + ((end - from) * i) / n, a);
    line.at(from + ((end - from) * (i + 1)) / n, b);
    const g = ctx.geo(a.x, a.z);
    g.style({ c: [1, 1, 1], m: M.ASPHALT, p: half / 20, e: 1 });
    const pt = (q, s) => {
      const x = q.x - q.tz * s * half, z = q.z + q.tx * s * half;
      return [x, ctx.h(q.x, q.z) + 0.07, z];
    };
    const s0 = from + ((end - from) * i) / n, s1 = from + ((end - from) * (i + 1)) / n;
    g.quad(pt(a, 1), pt(a, -1), pt(b, -1), pt(b, 1), [[half, s0], [-half, s0], [-half, s1], [half, s1]]);
    g.quad(pt(b, 1), pt(b, -1), pt(a, -1), pt(a, 1), [[half, s1], [-half, s1], [-half, s0], [half, s0]]);
  }
}

// ---- desert plants and creatures ---------------------------------------------------
function plantSets(world) {
  const define = (name, build, far = 240) => {
    world.defineSet(name, [[0, 70, 48, 0b0011], [70, far, 128, 0b0010]].map(([near, f, cell, shadow], lod) => ({
      geometry: build(lod), near, far: f, cell, shadow, size: 2, material: propMaterial({ instanced: true, lod: fadeRange(near, f), side: 2 }),
    })));
  };
  define('pricklypear', (lod) => {
    const g = new Geo();
    const r = rng(41);
    const pad = (x, y, z, yaw, tilt, k) => {
      g.style(S([0.115, 0.185, 0.07], M.PLAIN, 0.65));
      g.at(x, y, z, yaw, () => {
        g.sphere(0, 0.19 * k, 0, 0.15 * k, 0.21 * k, 0.045 * k, lod ? 6 : 10, lod ? 4 : 7);
        if (!lod) {
          g.style(S([0.7, 0.68, 0.5], M.PLAIN, 0.7));
          for (let i = 0; i < 10; i++) g.sphere(r.range(-0.1, 0.1) * k, r.range(0.06, 0.34) * k, (r() < 0.5 ? -1 : 1) * 0.045 * k, 0.007, 0.007, 0.007, 4, 3);
          if (r.chance(0.5)) { g.style(S([0.5, 0.02, 0.09], M.PLAIN, 0.4)); for (let i = 0; i < 3; i++) g.sphere((i - 1) * 0.07 * k, 0.4 * k - Math.abs(i - 1) * 0.03, 0, 0.028, 0.045, 0.028, 6, 4); }
        }
      }, 1, 0, tilt);
    };
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU, x = Math.cos(a) * 0.22, z = Math.sin(a) * 0.22;
      pad(x, 0, z, a * 2.3, r.range(-0.3, 0.3), r.range(0.9, 1.25));
      pad(x * 1.5, 0.34, z * 1.4, a * 3.7, r.range(-0.7, 0.7), r.range(0.65, 0.95));
      if (i % 2) pad(x * 1.9, 0.62, z * 1.7, a * 1.3, r.range(-0.8, 0.8), r.range(0.45, 0.7));
    }
    return g.build();
  });
  define('agave', (lod) => {
    const g = new Geo();
    const r = rng(42);
    const n = lod ? 14 : 34;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, up = 0.25 + (i / n) * 1.15;
      const len = r.range(0.55, 0.85) * (1 - (i / n) * 0.2);
      const dx = Math.cos(a), dz = Math.sin(a);
      const c = Math.cos(up), s = Math.sin(up);
      const base = [dx * 0.05, 0.05, dz * 0.05];
      const mid = [dx * c * len * 0.55, 0.06 + s * len * 0.55, dz * c * len * 0.55];
      const tip = [dx * c * len, 0.06 + s * len + 0.04, dz * c * len];
      g.style(S([0.14 + (i % 3) * 0.015, 0.22, 0.17], M.PLAIN, 0.55));
      g.tube([base, mid, tip], [[0.06, 0.018], [0.05, 0.014], [0.004, 0.003]], 4);
    }
    return g.build();
  });
  define('yucca', (lod) => {
    const g = new Geo();
    const r = rng(43);
    g.style(S([0.2, 0.13, 0.07], M.BARK));
    g.tube([[0, 0, 0], [0.04, 0.5, 0], [0.02, 0.95, 0.03]], [0.12, 0.1, 0.09], 6);
    const n = lod ? 26 : 90;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, e = Math.acos(1 - 1.6 * ((i + 0.5) / n));
      const dx = Math.cos(a) * Math.sin(e), dy = Math.cos(e), dz = Math.sin(a) * Math.sin(e);
      const len = r.range(0.38, 0.55);
      g.style(S([0.13, 0.2, 0.09], M.PLAIN, 0.6));
      g.tube([[0.02, 1.0, 0.03], [0.02 + dx * len, 1.0 + dy * len, 0.03 + dz * len]], [0.017, 0.002], 3);
    }
    g.style(S([0.35, 0.28, 0.14], M.WOOD));
    g.tube([[0.02, 1.0, 0.03], [0.06, 2.3, 0.02]], [0.026, 0.012], 5);
    g.style(S([0.86, 0.8, 0.62], M.PLAIN, 0.6));
    for (let i = 0; i < (lod ? 12 : 46); i++) g.sphere(0.06 + r.range(-0.13, 0.13), 1.85 + r.range(-0.1, 0.55), 0.02 + r.range(-0.13, 0.13), 0.035, 0.05, 0.035, 5, 3);
    return g.build();
  });
  define('snag', (lod) => {
    const g = new Geo();
    const r = rng(44);
    g.style(S([0.32, 0.28, 0.23], M.BARK));
    g.tube([[0, -0.1, 0], [0.18, 0.8, 0.06], [-0.05, 1.6, 0.18], [0.14, 2.5, 0.0]], [0.2, 0.14, 0.09, 0.02], lod ? 5 : 8);
    for (let i = 0; i < 7; i++) {
      const a = r() * TAU, y = r.range(0.6, 2.1);
      const mx = Math.cos(a) * 0.45, mz = Math.sin(a) * 0.45;
      g.tube([[0.05, y, 0.08], [mx, y + r.range(0.05, 0.35), mz], [mx * 1.7 + r.range(-0.2, 0.2), y + r.range(0.0, 0.8), mz * 1.7]], [0.055, 0.03, 0.006], 4);
    }
    return g.build();
  });
}

function lizardGeometry(color) {
  const g = new Geo();
  g.style(S(color, M.PLAIN, 0.6));
  g.tube([[-0.075, 0.022, 0], [-0.02, 0.03, 0], [0.05, 0.03, 0], [0.09, 0.034, 0]], [[0.016, 0.014], [0.028, 0.019], [0.024, 0.018], [0.014, 0.012]], 8);
  g.sphere(0.112, 0.037, 0, 0.026, 0.015, 0.017, 8, 5);
  g.tube([[-0.07, 0.022, 0], [-0.15, 0.012, 0.02], [-0.23, 0.007, -0.012], [-0.3, 0.005, 0.006]], [0.014, 0.008, 0.004, 0.0012], 5);
  for (const [x, s] of [[0.05, 1], [0.05, -1], [-0.045, 1], [-0.045, -1]]) {
    g.tube([[x, 0.024, s * 0.018], [x + 0.012, 0.022, s * 0.052], [x + (x > 0 ? 0.035 : 0.008), 0.004, s * 0.062]], [0.007, 0.0052, 0.0035], 4);
    for (const k of [-1, 0, 1]) g.tube([[x + (x > 0 ? 0.035 : 0.008), 0.004, s * 0.062], [x + (x > 0 ? 0.052 : 0.025) + k * 0.006, 0.002, s * (0.066 + k * 0.012)]], 0.0016, 3);
  }
  g.style(S([0.01, 0.008, 0.006], M.PLAIN, 0.2));
  for (const s of [-1, 1]) g.sphere(0.12, 0.044, s * 0.013, 0.0042, 0.0042, 0.0042, 5, 3);
  return g.build();
}

function lizards(ctx, spots) {
  const R = rng(77);
  const geos = [lizardGeometry([0.17, 0.12, 0.07]), lizardGeometry([0.05, 0.09, 0.08]), lizardGeometry([0.3, 0.15, 0.06])];
  const list = [];
  spots.forEach(([x, y, z], i) => {
    const node = ctx.node(x, y, z, R() * TAU);
    ctx.mesh(geos[i % 3], { parent: node, shadow: 0b0001, name: 'lizard' });
    node.scale.setScalar(R.range(1.2, 1.8));
    list.push({ node, x, y, z, yaw: node.rotation.y, k: R() * 20, period: R.range(2.2, 4.6), reach: R.range(0.15, 0.5) });
  });
  ctx.on((t) => {
    for (const q of list) {
      const u = (t + q.k) / q.period;
      const n = Math.floor(u), f = u - n;
      // sit still, then dart
      const go = smooth(0.78, 0.92, f);
      const at = (i) => { const a = i * 2.4 + q.k; return [Math.cos(a) * q.reach, Math.sin(a * 1.7) * q.reach]; };
      const p0 = at(n), p1 = at(n + 1);
      q.node.position.set(q.x + lerp(p0[0], p1[0], go), q.y, q.z + lerp(p0[1], p1[1], go));
      const moving = f > 0.74 && f < 0.95;
      q.node.rotation.y = moving ? heading(p1[0] - p0[0], p1[1] - p0[1]) + Math.sin(t * 40) * 0.12 : heading(p1[0] - p0[0], p1[1] - p0[1]);
      // push-ups while basking
      q.node.rotation.z = !moving && f < 0.3 ? Math.max(0, Math.sin(f * 90)) * 0.16 : 0;
    }
  });
}

// ---- the river -----------------------------------------------------------------
function river(ctx, world, water, fx, life) {
  const rapidness = (s) => {
    let k = 0;
    for (const r of RAPIDS) k = Math.max(k, Math.exp(-(((s - r.s - 6) / 24) ** 2)));
    return k;
  };
  water.river(W, 'green', colorado, { speed: 2.7, widen: 1.52, step: 2.5, foam: (s) => rapidness(s) * 0.95 + 0.03 });
  const R = rng(401);
  const o = {};
  // boulders that make the rapids
  for (const r of RAPIDS) {
    for (let i = 0; i < 64; i++) {
      colorado.at(r.s + R.range(-26, 34), o);
      const edge = i % 3 === 0 ? R.range(-0.18, 0.18) : R.sign() * R.range(0.27, 0.58);
      const x = o.x - o.tz * edge * o.w, z = o.z + o.tx * edge * o.w;
      const size = Math.abs(edge) < 0.2 ? R.range(0.35, 0.9) : R.range(0.5, 2.1);
      // dark and wet, standing well proud of the water (barely awash they read as floating discs)
      rock(ctx, x, z, size, [0.17 + R() * 0.09, 0.115 + R() * 0.05, 0.082 + R() * 0.04], { y: o.y + size * 0.04, sink: 0.2, squash: 0.92, kind: R.chance(0.5) ? 'rock' : 'rock2' });
      if (i % 4 === 0) fx.add(W, 'spray', x - o.tx * 0.8, o.y + 0.15, z - o.tz * 0.8, { radius: 1.5, count: 70 });
    }
    colorado.at(r.s + 10, o);
    fx.add(W, 'mist', o.x, o.y + 1.2, o.z, { radius: 9, scale: 0.5, count: 26 });
  }
  // cobbles and driftwood along both banks
  for (let s = 60; s < colorado.length - 8; s += 1.5) {
    colorado.at(s, o);
    for (const side of [-1, 1]) {
      if (R() > 0.55) continue;
      const off = side * (o.w * 0.57 + R.range(-0.8, 5));
      const x = o.x - o.tz * off, z = o.z + o.tx * off;
      if (Math.hypot(x - SANDBAR.x, (z - SANDBAR.z) * 3) < 46) continue;
      const k = 0.75 + R() * 0.5;
      rock(ctx, x, z, R() < 0.06 ? R.range(1.1, 2.6) : R.range(0.18, 0.7), [0.2 * k, 0.12 * k, 0.075 * k], { kind: R.chance(0.5) ? 'rock' : 'rock2' });
    }
    if (R() < 0.025) {
      const off = R.sign() * (o.w * 0.6 + R.range(0, 2));
      const x = o.x - o.tz * off, z = o.z + o.tx * off;
      const g = ctx.detail(x, z);
      const a = R() * TAU, y = ctx.h(x, z) + 0.12;
      g.style(S([0.34, 0.27, 0.19], M.BARK));
      g.tube([[x, y, z], [x + Math.cos(a) * 1.4, y + 0.08, z + Math.sin(a) * 1.4], [x + Math.cos(a + 0.3) * 2.8, y + 0.2, z + Math.sin(a + 0.3) * 2.8]], [0.16, 0.13, 0.05], 6);
    }
  }
}

function rafts(ctx, world, water, life) {
  const S0 = 230, S1 = colorado.length - 130, L = S1 - S0;
  const speed = 2.9;
  const rapidness = (s) => {
    let k = 0;
    for (const r of RAPIDS) k = Math.max(k, Math.exp(-(((s - r.s - 8) / 20) ** 2)));
    return k;
  };
  const sAt = (x) => riverAt(x).s;
  // where each raft should be as the flight camera comes down into the canyon
  const marks = [[1488, -3], [1452, 4], [1404, -1], [1362, 5], [1600, -4], [1188, 2], [905, -2], [1800, 3]];
  const tints = [[1, 1, 1], [1.05, 0.42, 0.5], [1, 1, 1], [0.9, 0.22, 0.6], [1.05, 0.55, 0.5], [1, 1, 1], [0.9, 0.22, 0.6], [1.05, 0.42, 0.5]];
  const seats = [[1.05, 0.62, 0], [1.05, -0.62, 0], [0.05, 0.66, 0], [0.05, -0.66, 0], [-1.1, 0.12, 0]];
  marks.forEach(([mx, lane], k) => {
    const s0 = sAt(mx) - speed * 54;
    const o = {};
    const pose = (t, out) => {
      const s = S0 + ((((s0 + speed * t - S0) % L) + L) % L);
      colorado.at(s, o);
      const rough = rapidness(s);
      const lat = lane + Math.sin(t * 0.23 + k * 2.1) * 2.4 * (1 - rough * 0.7);
      out.x = o.x - o.tz * lat;
      out.z = o.z + o.tx * lat;
      out.y = o.y + 0.08 + Math.sin(t * 2.1 + k * 3) * 0.045 + rough * Math.sin(t * 5.4 + k * 2) * 0.34;
      out.yaw = heading(o.tx, o.tz) + Math.sin(t * 0.52 + k) * 0.16 + rough * Math.sin(t * 2.9 + k) * 0.3;
      out.s = s;
      return out;
    };
    life.custom(ctx, 'v', 'raft', (t, out) => { pose(t, out); out.phase = 0; }, { tint: tints[k] });
    seats.forEach(([dx, dz], j) => {
      const q = {};
      life.custom(ctx, 'p', 'rafter', (t, out) => {
        pose(t, q);
        const c = Math.cos(q.yaw), sn = Math.sin(q.yaw);
        out.x = q.x + c * dx + sn * dz;
        out.z = q.z - sn * dx + c * dz;
        out.y = q.y + (j === 4 ? 0.36 : 0.24);
        out.yaw = q.yaw + (j < 4 ? -Math.sign(dz) * 0.12 : 0);
        out.act = j === 4 ? ACT.sit : ACT.paddle;
        out.phase = j * 0.13 + k;
      }, { tint: HIKE_TINTS[(k + j * 2) % HIKE_TINTS.length], scale: 0.98 });
    });
    const w = {};
    water.boat(W, (t) => { pose(t, w); return { x: w.x, z: w.z, y: w.y - 0.08, hx: Math.cos(w.yaw), hz: -Math.sin(w.yaw), speed: 1.8 }; }, 2.1, 0.95);
  });

  // kayaks playing in the big rapid
  const kayak = (color) => {
    const g = new Geo();
    g.style(S(color, M.PAINT, 0.3));
    g.tube([[-1.35, 0.1, 0], [-0.9, 0.12, 0], [-0.2, 0.14, 0], [0.4, 0.13, 0], [1.0, 0.12, 0], [1.4, 0.14, 0]], [[0.03, 0.03], [0.18, 0.15], [0.3, 0.19], [0.28, 0.18], [0.14, 0.12], [0.02, 0.02]], 10);
    g.style(S([0.015, 0.015, 0.018], M.PLAIN, 0.6));
    g.lathe(-0.05, 0.28, 0, [[0.2, 0], [0.24, 0.05], [0.18, 0.06]], 14);
    return g;
  };
  [[0.1, [0.7, 0.04, 0.02]], [0.55, [0.02, 0.2, 0.6]], [0.8, [0.8, 0.55, 0.02]]].forEach(([phase, color], i) => {
    const node = ctx.node(0, 0, 0, 0);
    ctx.mesh(kayak(color), { parent: node, shadow: 0b0011, name: 'kayak' });
    const r = RAPIDS[1];
    const o = {};
    const pose = (t, out) => {
      const u = ((t * 0.045 + phase) % 1 + 1) % 1;
      // surf down the tongue, then eddy back up the side
      const s = r.s - 18 + 46 * (0.5 - 0.5 * Math.cos(u * TAU));
      const lat = Math.sin(u * TAU) * 8 + (i - 1) * 1.5;
      colorado.at(s, o);
      out.x = o.x - o.tz * lat;
      out.z = o.z + o.tx * lat;
      out.y = o.y + 0.02 + Math.sin(t * 4.1 + i * 2) * 0.14;
      out.yaw = heading(o.tx, o.tz) + Math.sin(u * TAU) * 0.9 + Math.sin(t * 2 + i) * 0.2;
      return out;
    };
    const q = {};
    ctx.on((t) => {
      pose(t, q);
      node.position.set(q.x, q.y, q.z);
      node.rotation.set(Math.sin(t * 3.2 + i) * 0.14, q.yaw, Math.sin(t * 2.3 + i * 5) * 0.09, 'YXZ');
    });
    const p = {};
    life.custom(ctx, 'p', 'rafter', (t, out) => {
      pose(t, p);
      out.x = p.x; out.z = p.z; out.y = p.y + 0.16; out.yaw = p.yaw;
      out.act = ACT.paddle;
      out.phase = i * 1.7;
    }, { tint: HIKE_TINTS[i * 3], scale: 0.95 });
  });
}

// ---- river camp --------------------------------------------------------------------
function tent(g, color, w = 2.3, d = 2.7, h = 1.35) {
  const seg = 10;
  const pt = (a, z) => [Math.cos(a) * w * 0.5, Math.sin(a) * h * (1 - Math.pow(Math.abs(z) / (d * 0.5), 4) * 0.55), z];
  g.style(S(color, M.FABRIC, 0, 0, 0.012));
  for (let j = 0; j < 8; j++) {
    const z0 = -d / 2 + (j / 8) * d, z1 = -d / 2 + ((j + 1) / 8) * d;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI, b = ((i + 1) / seg) * Math.PI;
      g.card(pt(a, z0), pt(b, z0), pt(b, z1), pt(a, z1));
    }
  }
  for (const s of [-1, 1]) {
    const z = (s * d) / 2;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI, b = ((i + 1) / seg) * Math.PI;
      g.card(pt(a, z), pt(b, z), [0, 0.02, z], [0, 0.02, z]);
    }
  }
  g.style(S([0.025, 0.02, 0.016], M.PLAIN, 0.9));
  g.card([-0.45, 0.02, d / 2 + 0.012], [0.45, 0.02, d / 2 + 0.012], [0.16, 0.9, d / 2 - 0.02], [-0.16, 0.9, d / 2 - 0.02]);
  g.style(S([0.55, 0.55, 0.57], M.METAL));
  for (const off of [-0.34, 0.34]) {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; pts.push(pt(a, off * d)); }
    g.tube(pts, 0.016, 4, { caps: false });
  }
}

function camp(ctx, world, fx, life) {
  const R = rng(433);
  const { tx, tz } = SANDBAR;
  const at = (u, v) => [SANDBAR.x + tx * u - tz * v, SANDBAR.z + tz * u + tx * v];
  const toRiver = [tz, -tx];
  const yawRiver = facing(toRiver[0], toRiver[1]);
  const y = SANDBAR.y + 0.02;
  const colors = [[0.75, 0.08, 0.02], [0.02, 0.2, 0.55], [0.85, 0.5, 0.02], [0.05, 0.35, 0.2], [0.5, 0.5, 0.52], [0.7, 0.08, 0.02], [0.02, 0.35, 0.4]];
  const g = ctx.detail(SANDBAR.x, SANDBAR.z), m = ctx.micro(SANDBAR.x, SANDBAR.z);
  ctx.clear(SANDBAR.x, SANDBAR.z, 44, 14, heading(tx, tz));
  [[-26, 5], [-20, 8.5], [-13, 6.5], [10, 8], [17, 5.5], [24, 8.5], [29, 4]].forEach(([u, v], i) => {
    const [x, z] = at(u, v);
    g.at(x, ctx.h(x, z) - 0.03, z, yawRiver + R.range(-0.5, 0.5), () => tent(g, colors[i], R.range(2.1, 2.7), R.range(2.5, 3.1), R.range(1.2, 1.55)));
    ctx.block(x, z, 1.3, 1.5, yawRiver, y + 1.6);
  });
  // fire ring and the evening's fire
  const [fx0, fz0] = at(1, 0.5);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    rock(ctx, fx0 + Math.cos(a) * 0.55, fz0 + Math.sin(a) * 0.55, 0.19, [0.13, 0.1, 0.08], { y: y + 0.02, sink: 0.3 });
  }
  m.style(S([0.05, 0.03, 0.02], M.BARK));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; m.tube([[fx0 + Math.cos(a) * 0.46, y + 0.04, fz0 + Math.sin(a) * 0.46], [fx0 - Math.cos(a) * 0.08, y + 0.34, fz0 - Math.sin(a) * 0.08]], 0.055, 6); }
  fx.add(W, 'flame', fx0, y + 0.18, fz0, { radius: 0.42, scale: 1.0, count: 60 });
  fx.add(W, 'sparks', fx0, y + 0.5, fz0, { radius: 0.3, count: 40 });
  fx.add(W, 'wisp', fx0, y + 1.2, fz0, { radius: 0.7, scale: 1.6, count: 22 });
  ctx.lamp(fx0, y + 0.8, fz0, [1.0, 0.46, 0.1], 14, 1.7);
  // people round the fire on camp chairs
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    const x = fx0 + Math.cos(a) * 1.9, z = fz0 + Math.sin(a) * 1.9;
    const sit = i % 3 !== 2;
    if (sit) g.at(x, y, z, facing(fx0 - x, fz0 - z), () => chair(g, S(colors[(i + 2) % 7], M.FABRIC)));
    life.person(ctx, R.pick(['man', 'woman', 'hiker', 'rafter']), x, y, z, heading(fx0 - x, fz0 - z), { act: sit ? ACT.sit : R.pick([ACT.idle, ACT.wave]), tint: R.pick(HIKE_TINTS) });
  }
  // camp kitchen
  const [kx, kz] = at(-7, 3.4);
  g.at(kx, y, kz, yawRiver, () => {
    g.style(S([0.55, 0.57, 0.6], M.METAL));
    g.box(0, 0.82, 0, 2.4, 0.06, 0.8);
    for (const sx of [-1.1, 1.1]) for (const sz of [-0.32, 0.32]) g.box(sx, 0, sz, 0.05, 0.82, 0.05);
    g.style(S([0.05, 0.16, 0.1], M.PAINT, 0.4));
    g.box(-0.6, 0.88, 0, 0.7, 0.12, 0.45);
    g.style(S([0.4, 0.42, 0.44], M.METAL));
    g.cylinder(-0.78, 1.0, 0, 0.14, 0.14, 0.16, 12);
    g.cylinder(-0.42, 1.0, 0, 0.11, 0.11, 0.1, 10);
    g.style(S([0.7, 0.7, 0.68], M.PAINT, 0.3));
    g.rbox(0.55, 0.88, 0, 0.6, 0.3, 0.42, 0.04);
    g.style(S([0.6, 0.04, 0.02], M.PAINT, 0.4));
    g.rbox(1.55, 0, 0.1, 0.55, 0.42, 0.5, 0.05);
    g.style(S([0.02, 0.13, 0.4], M.PAINT, 0.4));
    g.rbox(-1.6, 0, 0.05, 0.7, 0.46, 0.5, 0.05);
  });
  life.person(ctx, 'woman', ...(() => { const [x, z] = at(-7.4, 2.5); return [x, y, z, heading(-toRiver[0], -toRiver[1])]; })(), { act: ACT.work, tint: [0.05, 0.3, 0.34] });
  life.person(ctx, 'man', ...(() => { const [x, z] = at(-6.2, 2.4); return [x, y, z, heading(-toRiver[0], -toRiver[1])]; })(), { act: ACT.idle, tint: [0.62, 0.05, 0.03] });
  // drybags, paddles, helmets
  for (let i = 0; i < 26; i++) {
    const [x, z] = at(R.range(-12, 16), R.range(-3.2, -1.0));
    const col = colors[R.int(0, 6)];
    m.style(S(col, M.PAINT, 0.5));
    if (R.chance(0.7)) m.at(x, ctx.h(x, z), z, R() * TAU, () => { m.rbox(0, 0, 0, 0.6, 0.34, 0.36, 0.16); m.style(S([0.02, 0.02, 0.02], M.PLAIN, 0.6)); m.box(0, 0.33, 0, 0.3, 0.05, 0.08); });
    else m.sphere(x, ctx.h(x, z) + 0.09, z, 0.14, 0.12, 0.13, 10, 6, -0.1, Math.PI / 2);
  }
  m.style(TIMBER);
  for (let i = 0; i < 6; i++) {
    const [x, z] = at(-14 + i * 0.5, -3.6);
    m.tube([[x, y, z], [x - toRiver[0] * 0.5, y + 1.6, z - toRiver[1] * 0.5]], 0.018, 5);
    m.style(S([0.8, 0.55, 0.05], M.PAINT, 0.4));
    m.rbox(x - toRiver[0] * 0.55, y + 1.5, z - toRiver[1] * 0.55, 0.18, 0.4, 0.03, 0.012);
    m.style(TIMBER);
  }
  // laundry on a line between two driftwood posts
  const a = at(14, 2.0), b = at(22, 1.6);
  g.style(TIMBER);
  for (const [x, z] of [a, b]) g.cylinder(x, y - 0.1, z, 0.06, 0.05, 1.9, 6);
  laundry(m, [a[0], y + 1.75, a[1]], [b[0], y + 1.75, b[1]], rng(5), { colors: colors, sag: 0.14, size: [0.5, 0.6] });
  // rafts nosed onto the beach, kayaks hauled out
  [[-6, -11.4, 0.12], [3.5, -11.8, -0.08], [13, -11.2, 0.18]].forEach(([u, v, tw], i) => {
    const [x, z] = at(u, v);
    const yy = colorado.near(x, z).y + 0.1;
    life.vehicle(ctx, 'raft', x, yy, z, heading(-toRiver[0], -toRiver[1]) + tw, { tint: i === 1 ? [1.05, 0.42, 0.5] : [1, 1, 1] });
  });
  // swimmers and waders at the edge, a bather towelling off
  for (let i = 0; i < 5; i++) {
    const [x, z] = at(-20 + i * 9 + R.range(-2, 2), -8.6);
    life.person(ctx, R.pick(['beach', 'man', 'rafter']), x, Math.min(ctx.h(x, z), colorado.near(x, z).y - 0.1), z, R() * TAU, { act: R.pick([ACT.idle, ACT.wave, ACT.work]), tint: R.pick(HIKE_TINTS) });
  }
  // a walker between tents and fire
  stroll(life, ctx, ['hiker', 'man', 'woman'], new Path(ctx, [at(-24, 1), at(-10, 0.5), at(-3, 3.5), at(8, 4.5), at(22, 2.6), at(10, -2), at(-8, -2.4)]), 6, { speed: [0.4, 0.9], lane: 0.5, tints: HIKE_TINTS });
  // lanterns by the tents
  for (const u of [-22, 14, 26]) {
    const [x, z] = at(u, 4);
    m.style(S([1.0, 0.7, 0.3], M.LAMP, 0, 0.9));
    m.sphere(x, y + 0.28, z, 0.08, 0.12, 0.08, 8, 6);
    ctx.lamp(x, y + 0.5, z, [1.0, 0.62, 0.22], 6, 0.9);
  }
}

// ---- footbridge ------------------------------------------------------------------
function footbridge(ctx, life) {
  const n = riverAt(1492);
  const x = n.x, zc = n.z, level = n.y;
  const deck = level + 5.4;
  const g = ctx.geo(x, zc), d = ctx.detail(x, zc);
  const z0 = zc - 38, z1 = zc + 38;
  const towers = [zc - 28, zc + 28];
  const cableY = (z) => {
    const u = clamp((z - zc) / 28, -1, 1);
    return deck + 1.15 + 9.6 * u * u;
  };
  for (const tzv of towers) {
    g.style(STEEL);
    for (const s of [-1.5, 1.5]) {
      g.tube([[x + s * 1.5, ctx.h(x + s * 1.5, tzv) - 1, tzv], [x + s, deck + 11, tzv]], 0.17, 7);
    }
    for (const yy of [deck - 0.5, deck + 5.4, deck + 10.6]) g.box(x, yy, tzv, 3.5, 0.22, 0.22);
    g.style(RUBBLE);
    for (const s of [-2.3, 2.3]) g.rbox(x + s, ctx.h(x + s, tzv) - 0.8, tzv, 1.6, 1.6, 1.6, 0.2);
    ctx.cyl(x - 1.8, tzv, 0.5, deck + 11);
    ctx.cyl(x + 1.8, tzv, 0.5, deck + 11);
  }
  for (const s of [-1.05, 1.05]) {
    g.style(RAIL);
    const pts = [];
    for (let i = 0; i <= 40; i++) { const z = towers[0] + (i / 40) * 56; pts.push([x + s, cableY(z), z]); }
    g.tube(pts, 0.085, 5);
    // back stays down into the rock
    for (const [tzv, dir] of [[towers[0], -1], [towers[1], 1]]) g.tube([[x + s, deck + 10.8, tzv], [x + s * 1.8, ctx.h(x + s * 1.8, tzv + dir * 20) - 0.3, tzv + dir * 20]], 0.085, 5);
    for (let z = towers[0] + 1.5; z < towers[1] - 1; z += 1.55) d.style(RAIL), d.tube([[x + s, deck, z], [x + s, cableY(z), z]], 0.022, 3, { caps: false });
    d.style(RAIL);
    for (const h of [0.55, 1.05]) d.tube([[x + s, deck + h, z0], [x + s, deck + h, z1]], 0.025, 4, { caps: false });
  }
  for (let z = z0; z < z1; z += 0.42) {
    d.style(S([0.24, 0.17, 0.1], M.BOARDS, 1));
    d.box(x, deck - 0.1, z + 0.2, 2.0, 0.08, 0.36);
  }
  g.style(STEEL);
  for (const s of [-0.9, 0.9]) g.box(x + s, deck - 0.34, zc, 0.14, 0.24, 76);
  // a ramp down onto the near bank; the far end meets the ground under the gorge wall
  for (const [from, dir] of [[z0, -1]]) {
    const len = 9;
    const yEnd = ctx.h(x, from + dir * len);
    d.style(S([0.24, 0.17, 0.1], M.BOARDS, 1));
    for (let i = 0; i < 18; i++) {
      const u = (i + 0.5) / 18;
      d.box(x, lerp(deck, yEnd, u) - 0.12, from + dir * u * len, 2.0, 0.1, 0.56);
    }
  }
  const path = new Path(ctx, [[x, ctx.h(x, z0 - 12), z0 - 12], [x, ctx.h(x, z0 - 9), z0 - 9], [x, deck, z0], [x, deck, zc], [x, deck, z1], [x + 6, ctx.h(x + 6, 97.5), 97.5]], { closed: false, smooth: false });
  stroll(life, ctx, ['hiker', 'hiker', 'man', 'woman'], path, 12, { speed: [0.6, 1.1], lane: 0.45, tints: HIKE_TINTS });
  // the path along the bank joining bridge, trail foot and camp
  const bank = [[x + 6, 97.5], [1525, 96], [1550, 96], [1572, 95], [1590, 94], [SANDBAR.x - 14, SANDBAR.z + 2]];
  stroll(life, ctx, ['hiker', 'hiker', 'photog'], new Path(ctx, bank, { closed: false }), 10, { speed: [0.6, 1.1], lane: 0.6, tints: HIKE_TINTS });
}

// ---- switchback trail ----------------------------------------------------------------
function switchbacks(ctx, life, atlas) {
  const R = rng(611);
  const pts = trail.pts.map((p) => [p[0], p[2] + 0.04, p[1]]);
  const path = new Path(ctx, pts, { closed: false, smooth: false, step: 0.6 });
  // edging stones and the odd rail post along the outer side
  const o = {};
  for (let s = 6; s < trail.length - 4; s += 1.7) {
    trail.at(s, o);
    for (const side of [-1, 1]) {
      if (R() > 0.36) continue;
      const x = o.x - o.tz * side * 2.3, z = o.z + o.tx * side * 2.3;
      const col = strataColor(o.y);
      rock(ctx, x, z, R.range(0.18, 0.55), col, { y: o.y + 0.02, sink: 0.4, kind: R.chance(0.5) ? 'rock' : 'rock2' });
    }
  }
  // a dry-stone kerb along the drop, so the ledge reads from across the canyon
  const K = rng(613);
  for (let s = 4; s < trail.length - 90; s += 1.05) {
    trail.at(s, o);
    const lx = -o.tz, lz = o.tx;
    const drop = ctx.h(o.x + lx * 6, o.z + lz * 6) < ctx.h(o.x - lx * 6, o.z - lz * 6) ? 1 : -1;
    const col = strataColor(o.y).map((v) => Math.min(1, v * 1.5 + 0.05));
    const size = K.range(0.42, 0.62);
    ctx.add(K.chance(0.5) ? 'rock' : 'rock2', o.x + lx * drop * 2.05, o.y + 0.12 - size * 0.22, o.z + lz * drop * 2.05, K() * TAU, [size, size * 0.8 * K.range(0.75, 1.2), size * K.range(0.8, 1.2)], col);
  }
  // hikers going both ways
  for (let i = 0; i < 46; i++) {
    life.walk(ctx, R.pick(['hiker', 'hiker', 'hiker', 'man', 'woman', 'photog']), path, {
      speed: R.range(0.45, 0.9), offset: (i / 46) * path.length * 2 + R.range(0, 20), lane: R.range(-0.7, 0.7), tint: R.pick(HIKE_TINTS),
    });
  }
  // two mule trains, riders swaying
  for (const [start, count] of [[110, 9], [path.length * 2 - 918, 7]]) {
    for (let i = 0; i < count; i++) {
      const s0 = start - i * 3.6, speed = 0.85, scale = 1.22 + (i % 3) * 0.04;
      const tint = [[0.8, 0.62, 0.5], [0.45, 0.36, 0.3], [1.0, 0.82, 0.62], [0.62, 0.45, 0.34]][i % 4];
      life.walk(ctx, 'donkey', path, { category: 'a', speed, offset: s0, lane: 0, tint, scale });
      const q = {};
      const rt = HIKE_TINTS[(i * 3 + count) % HIKE_TINTS.length];
      life.custom(ctx, 'p', i === 0 ? 'hiker' : R.pick(['hiker', 'man', 'woman', 'photog']), (t, out) => {
        path.at(s0 + speed * t, q, 0);
        out.x = q.x - q.hx * 0.08;
        out.z = q.z - q.hz * 0.08;
        out.y = q.y + 1.17 * scale - 0.45 + Math.abs(Math.sin((s0 + speed * t) * 3.6)) * 0.04;
        out.yaw = q.yaw;
        out.phase = i;
        out.act = ACT.sit;
      }, { tint: rt, scale: 0.97 });
    }
  }
  // rest stops on the hairpins
  for (let i = 1; i < 11; i += 2) {
    const p = trail.pts.find((q) => Math.abs(q[2] - lerp(RIM_Y - 3, -184 + 4.5, (i + 0.35) / 11.7)) < 2.5);
    if (!p) continue;
    const y = ctx.h(p[0], p[1]);
    for (let k = 0; k < 3; k++) {
      const x = p[0] + R.range(-1.4, 1.4), z = p[1] + R.range(-0.9, 0.9);
      life.person(ctx, R.pick(['hiker', 'woman', 'man']), x, y, z, R() * TAU, { act: R.pick([ACT.idle, ACT.photo, ACT.crosslegged, ACT.wave]), tint: R.pick(HIKE_TINTS) });
    }
  }
  const d = ctx.detail(1468, 250);
  signBoard(d, atlas.trail, 1463, ctx.h(1463, 250) + 1.7, 250, 2.0, 0.42);
  d.style(TIMBER);
  for (const s of [-0.85, 0.85]) d.box(1463 + s, ctx.h(1463, 250) - 0.1, 249.94, 0.12, 2.0, 0.1);
  return path;
}

// ---- the rim -----------------------------------------------------------------------
function telescope(g) {
  g.style(S([0.1, 0.16, 0.19], M.METAL));
  g.cylinder(0, 0, 0, 0.17, 0.11, 0.08, 12);
  g.cylinder(0, 0.08, 0, 0.055, 0.05, 1.08, 10);
  g.style(S([0.16, 0.26, 0.3], M.PAINT, 0.3));
  g.rbox(0, 1.16, 0, 0.26, 0.24, 0.46, 0.1);
  g.style(S([0.05, 0.05, 0.06], M.METAL));
  for (const s of [-0.065, 0.065]) {
    g.tube([[s, 1.29, -0.22], [s, 1.3, -0.31]], 0.032, 9);
    g.tube([[s * 1.15, 1.28, 0.22], [s * 1.15, 1.27, 0.3]], 0.05, 10);
  }
  g.style(S([0.75, 0.55, 0.12], M.METAL));
  g.box(0.135, 1.2, 0, 0.012, 0.09, 0.07);
}

function railRun(ctx, pts, { h = 1.08 } = {}) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const g = ctx.detail(ax, az);
    const ya = ctx.h(ax, az), yb = ctx.h(bx, bz);
    g.style(RAIL);
    g.cylinder(ax, ya - 0.15, az, 0.05, 0.045, h + 0.18, 8);
    g.tube([[ax, ya + h, az], [bx, yb + h, bz]], 0.038, 6, { caps: false });
    g.tube([[ax, ya + h * 0.55, az], [bx, yb + h * 0.55, bz]], 0.018, 4, { caps: false });
    g.tube([[ax, ya + h * 0.2, az], [bx, yb + h * 0.2, bz]], 0.018, 4, { caps: false });
    if (i === pts.length - 2) g.cylinder(bx, yb - 0.15, bz, 0.05, 0.045, h + 0.18, 8);
  }
}

function overlook(ctx, life, atlas, lizardSpots) {
  const R = rng(733);
  const { x, z } = OVERLOOK;
  const y = ctx.h(x, z);
  const d = ctx.detail(x, z), m = ctx.micro(x, z);
  ctx.clear(x, z, 16, 16, 0);
  // railing wherever the ground falls away
  const open = [];
  let run = [];
  for (let i = 0; i <= 56; i++) {
    const a = (i / 56) * TAU;
    let r = 8;
    while (r < 17 && ctx.h(x + Math.cos(a) * (r + 1.2), z + Math.sin(a) * (r + 1.2) * 1.3) > RIM_Y - 1.2) r += 0.4;
    if (r < 16.6) run.push([x + Math.cos(a) * r, z + Math.sin(a) * r * 1.3]);
    else if (run.length) { open.push(run); run = []; }
  }
  if (run.length) open.push(run);
  for (const seg of open) {
    // never span a gap in the ground with a single rail
    let part = [];
    for (const p of seg) {
      const q = part[part.length - 1];
      if (q && Math.hypot(p[0] - q[0], p[1] - q[1]) > 3.6) { if (part.length > 1) railRun(ctx, part); part = []; }
      part.push(p);
    }
    if (part.length > 1) railRun(ctx, part);
  }
  // flagstones
  for (let i = 0; i < 200; i++) {
    const a = R() * TAU, r = Math.sqrt(R()) * 9.5;
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r * 1.2;
    d.style(S([0.4 + R() * 0.12, 0.25 + R() * 0.08, 0.15 + R() * 0.05], M.SANDSTONE));
    d.at(px, ctx.h(px, pz) - 0.07, pz, R() * TAU, () => d.rbox(0, 0, 0, R.range(0.8, 1.5), 0.11, R.range(0.6, 1.1), 0.05));
  }
  // telescopes, benches, an interpretive panel
  const rail = open.flat();
  let placed = 0;
  for (let i = 3; i < rail.length && placed < 4; i += Math.max(1, Math.floor(rail.length / 5))) {
    const [px, pz] = rail[i];
    const dx = px - x, dz = pz - z, l = Math.hypot(dx, dz) || 1;
    const qx = px - (dx / l) * 0.75, qz = pz - (dz / l) * 0.75;
    d.at(qx, ctx.h(qx, qz), qz, facing(dx, dz), () => telescope(d));
    life.person(ctx, placed % 2 ? 'woman' : 'man', qx - (dx / l) * 0.42, ctx.h(qx, qz), qz - (dz / l) * 0.42, heading(dx, dz), { act: ACT.work, tint: R.pick(HIKE_TINTS), scale: placed === 2 ? 0.7 : 1 });
    placed++;
  }
  for (let i = 1; i < rail.length; i += 2) {
    if (R() > 0.7) continue;
    const [px, pz] = rail[i];
    const dx = px - x, dz = pz - z, l = Math.hypot(dx, dz) || 1;
    const qx = px - (dx / l) * R.range(0.55, 1.3), qz = pz - (dz / l) * R.range(0.55, 1.3);
    const kid = R.chance(0.14);
    life.person(ctx, R.pick(WALKERS), qx, ctx.h(qx, qz), qz, heading(dx, dz) + R.range(-0.4, 0.4), { act: R.pick([ACT.photo, ACT.photo, ACT.idle, ACT.idle, ACT.wave]), tint: R.pick(HIKE_TINTS), scale: kid ? 0.66 : null });
  }
  for (const [u, v, ya] of [[-4.5, 4, Math.PI], [4.2, 4.6, Math.PI]]) {
    d.at(x + u, ctx.h(x + u, z + v), z + v, ya, () => bench(d, 1.9));
    life.person(ctx, 'woman', x + u - 0.35, ctx.h(x + u, z + v), z + v - 0.05, Math.PI / 2, { act: ACT.sit, tint: R.pick(HIKE_TINTS) });
    life.person(ctx, 'hiker', x + u + 0.4, ctx.h(x + u, z + v), z + v - 0.05, Math.PI / 2, { act: ACT.sit, tint: R.pick(HIKE_TINTS) });
  }
  signBoard(d, atlas.desert, x + 6.5, y + 1.15, z + 2, 1.8, 0.3);
  d.style(TIMBER);
  d.box(x + 6.5, y, z + 1.95, 0.12, 1.2, 0.1);
  mill(life, ctx, WALKERS, x, z + 2, 6, 6, 16, { act: [ACT.idle, ACT.photo, ACT.wave], tints: HIKE_TINTS });
  // ravens on the rail posts, lizards on warm stone
  for (let i = 2; i < rail.length; i += 7) {
    const [px, pz] = rail[i];
    life.bird(ctx, 'raven', px, ctx.h(px, pz) + 1.12, pz, R() * TAU);
  }
  for (let i = 0; i < 7; i++) {
    const a = R() * TAU, r = R.range(5, 9);
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    lizardSpots.push([px, ctx.h(px, pz) + 0.05, pz]);
  }
}

function watchtower(ctx, life, atlas, lizardSpots) {
  const R = rng(802);
  const { x, z } = WATCHTOWER;
  const y = ctx.h(x, z) - 0.1;
  const g = ctx.geo(x, z), d = ctx.detail(x, z), m = ctx.micro(x, z);
  ctx.clear(x, z, 20, 20, 0);
  const radius = (h) => lerp(4.7, 3.75, Math.pow(h / 18, 0.8));
  const WALL = S([0.33, 0.19, 0.105], M.ASHLAR, 0.35);
  g.style(WALL);
  g.lathe(x, y, z, [[5.3, -1.2], [5.05, 0.6], [radius(1.6), 1.6], [radius(5), 5], [radius(10), 10], [radius(14), 14], [radius(17), 17.2]], 40, { smooth: true });
  // coursed rubble: thousands of stones standing proud of the wall
  for (let h = 0.2; h < 21.2; h += 0.42) {
    const rr = h < 17.2 ? radius(h) : 3.86;
    const n = Math.round((TAU * rr) / 0.72);
    for (let i = 0; i < n; i++) {
      if (h >= 17.2 && h < 19.5) break;
      const a = ((i + (Math.round(h / 0.42) % 2) * 0.5) / n) * TAU + R.range(-0.02, 0.02);
      if (R() < 0.2) continue;
      const k = 0.7 + R() * 0.6;
      const dark = h > 6.2 && h < 7.6 ? 0.55 : h > 12.8 && h < 13.4 ? 1.55 : 1;      // inlaid decorative bands
      d.style(S([0.36 * k * dark, 0.205 * k * dark, 0.11 * k * dark], M.ROCK));
      d.at(x + Math.cos(a) * rr, y + h, z + Math.sin(a) * rr, -a + Math.PI / 2, () => d.rbox(0, 0, 0, R.range(0.38, 0.68), R.range(0.24, 0.4), R.range(0.14, 0.34), 0.06));
    }
  }
  // small irregular windows up the shaft
  const win = (a, h, ww, wh, lit) => {
    const rr = radius(Math.min(h, 17));
    g.at(x + Math.cos(a) * (rr + 0.17), y + h, z + Math.sin(a) * (rr + 0.17), facing(Math.cos(a), Math.sin(a)), () => {
      g.style(S([0.02, 0.016, 0.012], M.WINDOW, 0, lit));
      g.quad([-ww / 2, 0, 0.05], [ww / 2, 0, 0.05], [ww / 2, wh, 0.05], [-ww / 2, wh, 0.05], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      g.style(S([0.42, 0.28, 0.16], M.SANDSTONE));
      g.box(0, wh, 0.03, ww + 0.34, 0.2, 0.22);
      g.box(0, -0.17, 0.05, ww + 0.26, 0.17, 0.26);
      for (const s of [-1, 1]) g.box(s * (ww / 2 + 0.08), 0, 0.03, 0.15, wh, 0.18);
    });
  };
  for (const [a, h, ww, wh] of [[-1.55, 4.2, 0.55, 0.95], [-0.7, 6.4, 0.4, 0.5], [-2.4, 8.6, 0.65, 1.0], [-1.2, 10.8, 0.45, 0.45], [-1.9, 13.6, 0.7, 1.1], [0.4, 5.0, 0.5, 0.8], [1.9, 9.2, 0.45, 0.7], [2.9, 12.4, 0.55, 0.9], [-0.2, 14.8, 0.5, 0.65]]) win(a, h, ww, wh, R() < 0.4 ? 0.5 : 0);
  // observation room: tall windows between stone piers, viewers inside
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    g.at(x, y, z, -a, () => {
      g.style(WALL);
      g.box(3.78, 17.2, 0, 0.55, 2.5, 0.75);
      g.style(S([0.05, 0.06, 0.07], M.GLASS, 0, 0.08));
      g.at(3.74, 17.45, 1.17, Math.PI / 2, () => g.quad([-0.8, 0, 0], [0.8, 0, 0], [0.8, 1.75, 0], [-0.8, 1.75, 0]), 1, 0, 0);
    });
    if (i % 2) life.person(ctx, R.pick(WALKERS), x + Math.cos(a + 0.3) * 3.3, y + 17.2, z + Math.sin(a + 0.3) * 3.3, heading(Math.cos(a + 0.3), Math.sin(a + 0.3)), { act: ACT.photo, tint: R.pick(HIKE_TINTS) });
  }
  g.style(S([0.3, 0.17, 0.095], M.SANDSTONE));
  g.cylinder(x, y + 17.05, z, 4.15, 4.15, 0.25, 36);
  g.cylinder(x, y + 19.65, z, 4.3, 4.2, 0.45, 36);
  g.cylinder(x, y + 20.1, z, 3.95, 3.9, 0.9, 36);
  // jagged parapet
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    d.style(S([0.34, 0.2, 0.11], M.ROCK));
    d.at(x + Math.cos(a) * 3.8, y + 20.9, z + Math.sin(a) * 3.8, -a + Math.PI / 2, () => d.rbox(0, 0, 0, 0.5, R.range(0.15, 0.85), 0.42, 0.08));
  }
  d.style(S([1.0, 0.65, 0.28], M.LAMP, 0, 0.55));
  d.sphere(x, y + 19.4, z, 0.25, 0.2, 0.25, 8, 5);
  ctx.lamp(x, y + 19, z, [1.0, 0.6, 0.24], 11, 1.0);
  ctx.cyl(x, z, 5.4, y + 22);

  // the round kiva-like room joined on the landward side
  const kx = x - 10.2, kz = z + 6.4;
  g.style(WALL);
  g.lathe(kx, y, kz, [[6.2, -1], [6.0, 0.4], [5.8, 4.1], [5.95, 4.35], [5.6, 4.4], [5.5, 3.95], [0, 3.95]], 36, { smooth: false });
  for (let h = 0.2; h < 4; h += 0.42) {
    for (let i = 0; i < 54; i++) {
      if (R() < 0.3) continue;
      const a = ((i + (Math.round(h / 0.42) % 2) * 0.5) / 54) * TAU;
      const k = 0.7 + R() * 0.6;
      d.style(S([0.36 * k, 0.205 * k, 0.11 * k], M.ROCK));
      d.at(kx + Math.cos(a) * 5.95, y + h, kz + Math.sin(a) * 5.95, -a + Math.PI / 2, () => d.rbox(0, 0, 0, R.range(0.4, 0.66), R.range(0.24, 0.38), 0.22, 0.06));
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.13;
    g.at(kx + Math.cos(a) * 6.14, y + 1.2, kz + Math.sin(a) * 6.14, facing(Math.cos(a), Math.sin(a)), () => {
      g.style(S([0.03, 0.02, 0.012], M.WINDOW, 0, R() < 0.6 ? R.range(0.4, 0.8) : 0));
      g.quad([-0.55, 0, 0], [0.55, 0, 0], [0.55, 1.1, 0], [-0.55, 1.1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      g.style(S([0.4, 0.26, 0.15], M.SANDSTONE));
      g.box(0, 1.1, -0.04, 1.4, 0.2, 0.24);
      g.box(0, -0.16, -0.02, 1.3, 0.16, 0.28);
    });
    // roof beams poking through
    g.style(LOG);
    g.tube([[kx + Math.cos(a + 0.26) * 5.4, y + 3.62, kz + Math.sin(a + 0.26) * 5.4], [kx + Math.cos(a + 0.26) * 6.75, y + 3.62, kz + Math.sin(a + 0.26) * 6.75]], 0.13, 8);
  }
  g.at(kx - 6.0, y, kz + 0.9, facing(-1, 0.15), () => doorAt(g, 0, 0.1, 1.3, 2.3, { color: [0.2, 0.09, 0.035] }));
  ctx.cyl(kx, kz, 6.2, y + 4.6);
  // a ladder up to the roof terrace
  d.style(TIMBER);
  for (const s of [-0.3, 0.3]) d.tube([[kx + s, y, kz + 7.1], [kx + s, y + 5.2, kz + 5.7]], 0.05, 6);
  for (let i = 1; i < 14; i++) d.box(kx, y + i * 0.34, kz + 7.1 - (i * 0.34 / 5.2) * 1.4, 0.66, 0.045, 0.045);
  for (let i = 0; i < 9; i++) {
    const a = R() * TAU, r = R.range(0.5, 4.6);
    life.person(ctx, R.pick(WALKERS), kx + Math.cos(a) * r, y + 3.97, kz + Math.sin(a) * r, R() * TAU, { act: R.pick([ACT.photo, ACT.idle, ACT.wave]), tint: R.pick(HIKE_TINTS) });
  }
  // rail along the edge below the tower
  const edge = [];
  for (let px = x - 20; px <= x + 12; px += 2.1) {
    const ez = rimEdge(ctx, px, z - 60, z + 4);
    if (ez !== null && (!edge.length || Math.abs(ez + 1.0 - edge[edge.length - 1][1]) < 3.5)) edge.push([px, ez + 1.0]);
    else if (edge.length > 3) break;
    else edge.length = 0;
  }
  if (edge.length > 1) {
    railRun(ctx, edge);
    for (let i = 0; i < edge.length; i++) {
      const [px, pz] = edge[i];
      if (R() < 0.65) life.person(ctx, R.pick(WALKERS), px + R.range(-0.6, 0.6), ctx.h(px, pz + 0.7), pz + 0.7, Math.PI / 2 + R.range(-0.4, 0.4), { act: R.pick([ACT.photo, ACT.idle, ACT.wave]), tint: R.pick(HIKE_TINTS) });
      if (i % 5 === 2) life.bird(ctx, 'raven', px, ctx.h(px, pz) + 1.12, pz, R() * TAU);
      if (i % 3 === 1) lizardSpots.push([px + 0.4, ctx.h(px + 0.4, pz + 0.3) + 0.05, pz + 0.3]);
    }
  }
  // visitors strolling round the base
  const ring = [];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; ring.push([x - 3 + Math.cos(a) * 13.5, z + 3 + Math.sin(a) * 12]); }
  const solid = ring.filter(([px, pz]) => ctx.h(px, pz) > RIM_Y - 1);
  stroll(life, ctx, WALKERS, new Path(ctx, solid.length > 5 ? solid : ring, { closed: solid.length === ring.length }), 16, { speed: [0.5, 1.1], lane: 0.9, tints: HIKE_TINTS });
  signBoard(d, atlas.desert, x + 7.5, ctx.h(x + 7.5, z + 8) + 1.5, z + 8, 1.9, 0.32);
  d.style(TIMBER);
  d.box(x + 7.5, ctx.h(x + 7.5, z + 8), z + 7.95, 0.12, 1.55, 0.1);
}

function lodge(ctx, world, fx, life, atlas) {
  const R = rng(915);
  const { x, z } = LODGE;
  const y = ctx.h(x, z) - 0.05;
  const g = ctx.geo(x, z), d = ctx.detail(x, z), m = ctx.micro(x, z);
  ctx.clear(x, z, 30, 18, 0);
  // front faces -z: toward the car park, the road and the canyon
  const wing = (ox, w, dp, h, rise, oz = 0) => {
    g.at(x + ox, y, z + oz, Math.PI, () => {
      g.style(RUBBLE);
      g.box(0, -0.5, 0, w + 0.5, 1.55, dp + 0.5, 'y');
      g.style(S([0.13, 0.062, 0.028], M.BOARDS, 1));
      g.box(0, 1.0, 0, w - 0.1, h - 1.0, dp - 0.1, 'yY');
      gableRoof(g, w, dp, h, rise, 0.9, S([0.075, 0.095, 0.075], M.BOARDS), { gable: S([0.17, 0.085, 0.035], M.BOARDS, 1), ridge: LOG });
    });
    d.at(x + ox, y, z + oz, Math.PI, () => {
      // stacked round logs with crossed ends
      d.style(LOG);
      for (let hy = 1.15; hy < h; hy += 0.33) {
        for (const s of [-1, 1]) {
          d.tube([[-w / 2 - 0.35, hy, (s * dp) / 2], [w / 2 + 0.35, hy, (s * dp) / 2]], 0.165, 8);
          d.tube([[(s * w) / 2, hy + 0.16, -dp / 2 - 0.35], [(s * w) / 2, hy + 0.16, dp / 2 + 0.35]], 0.165, 8);
        }
      }
      // river-stone foundation
      for (let i = 0; i < Math.round((w + dp) * 2.6); i++) {
        const front = R() < w / (w + dp);
        const s = R.sign();
        const k = 0.6 + R() * 0.8;
        d.style(S([0.34 * k, 0.22 * k, 0.14 * k], M.ROCK));
        if (front) d.sphere(R.range(-w / 2, w / 2), R.range(0.05, 0.9), (s * (dp + 0.5)) / 2, R.range(0.14, 0.34), R.range(0.11, 0.24), 0.14, 8, 5);
        else d.sphere((s * (w + 0.5)) / 2, R.range(0.05, 0.9), R.range(-dp / 2, dp / 2), 0.14, R.range(0.11, 0.24), R.range(0.14, 0.34), 8, 5);
      }
      const floors = h > 5.5 ? 2 : 1;
      for (let f = 0; f < floors; f++) {
        const n = Math.floor((w - 1.4) / 2.5);
        for (let i = 0; i < n; i++) {
          const wx = (i - (n - 1) / 2) * 2.5;
          for (const s of [1, -1]) {
            if (f === 0 && s === 1 && Math.abs(wx) < 1.3 && ox === 0) continue;
            d.at(0, 0, 0, s > 0 ? 0 : Math.PI, () => windowAt(d, wx, 2.35 + f * 2.75, dp / 2 + 0.17, 1.25, 1.35, { frame: [0.55, 0.5, 0.4], lit: R() < 0.62 ? R.range(0.35, 0.85) : 0 }));
          }
        }
      }
    });
    ctx.block(x + ox, z + oz, w / 2, dp / 2, 0, y + h + rise);
  };
  wing(0, 15, 12, 7.2, 4.6);
  wing(-14, 13, 9, 4.4, 2.8, 1);
  wing(14, 13, 9, 4.4, 2.8, 1);
  g.at(x, y, z, Math.PI, () => doorAt(g, 0, 6.2, 1.9, 2.7, { color: [0.24, 0.1, 0.04] }));
  // chimneys with smoke
  for (const [ox, h] of [[-5.5, 12.6], [18.6, 8.6]]) {
    g.style(RUBBLE);
    g.rbox(x + ox, y, z + 2.2, 1.5, h, 1.3, 0.16);
    g.style(S([0.1, 0.07, 0.05], M.PLAIN, 0.8));
    g.box(x + ox, y + h, z + 2.2, 1.7, 0.25, 1.5);
    fx.add(W, 'wisp', x + ox, y + h + 0.8, z + 2.2, { radius: 1.1, scale: 2.8, count: 30 });
  }
  // deep porch on log posts
  const pz = z - 8.6;
  d.style(S([0.24, 0.15, 0.08], M.BOARDS, 1));
  d.box(x, y - 0.1, pz + 0.6, 40, 0.34, 4.2);
  g.style(S([0.075, 0.095, 0.075], M.BOARDS));
  g.quad([x - 20.4, y + 3.35, pz - 1.5], [x + 20.4, y + 3.35, pz - 1.5], [x + 20.4, y + 4.1, pz + 2.6], [x - 20.4, y + 4.1, pz + 2.6]);
  g.quad([x - 20.4, y + 3.25, pz - 1.5], [x - 20.4, y + 4.0, pz + 2.6], [x + 20.4, y + 4.0, pz + 2.6], [x + 20.4, y + 3.25, pz - 1.5]);
  d.style(LOG);
  for (let i = -8; i <= 8; i++) {
    const px = x + i * 2.5;
    d.cylinder(px, y + 0.2, pz - 1.2, 0.16, 0.15, 3.15, 9);
    if (i === 0 || i === -1) continue;
    d.tube([[px, y + 1.2, pz - 1.2], [px + 2.5, y + 1.2, pz - 1.2]], 0.07, 6);
    d.tube([[px, y + 0.75, pz - 1.2], [px + 2.5, y + 0.75, pz - 1.2]], 0.05, 6);
  }
  for (const i of [-12, -7, -3, 4, 9, 14]) {
    m.style(S([1.0, 0.7, 0.32], M.LAMP, 0, 0.8));
    m.sphere(x + i, y + 2.75, pz - 0.9, 0.12, 0.17, 0.12, 8, 6);
    m.style(S([0.05, 0.04, 0.03], M.METAL));
    m.tube([[x + i, y + 3.35, pz - 0.9], [x + i, y + 2.9, pz - 0.9]], 0.008, 4);
    ctx.lamp(x + i, y + 2.6, pz - 0.9, [1.0, 0.64, 0.26], 6.5, 0.8);
  }
  // porch sitters in rocking chairs
  for (let i = 0; i < 9; i++) {
    const px = x - 17 + i * 4.1 + (i > 3 ? 1.5 : 0);
    d.at(px, y + 0.24, pz + 0.7, Math.PI, () => chair(d, TIMBER));
    if (R() < 0.7) life.person(ctx, R.pick(['man', 'woman', 'hiker']), px, y + 0.24, pz + 0.65, Math.PI / 2, { act: ACT.sit, tint: R.pick(HIKE_TINTS) });
  }
  signBoard(d, atlas.lodge, x, y + 4.7, pz - 0.9, 5.4, 0.9, { emissive: 0.2 });
  // flag
  const fp = [x - 24, ctx.h(x - 24, z - 9), z - 9];
  g.style(S([0.72, 0.72, 0.74], M.METAL));
  g.cylinder(fp[0], fp[1], fp[2], 0.09, 0.055, 10.5, 10);
  g.style(S([0.85, 0.65, 0.2], M.GOLD, 0.3));
  g.sphere(fp[0], fp[1] + 10.6, fp[2], 0.14, 0.14, 0.14, 8, 6);
  const nodes = [];
  let parent = ctx.node(fp[0], fp[1] + 8.55, fp[2], 0);
  const SEG = 8, FW = 3.2, FH = 1.8;
  for (let k = 0; k < SEG; k++) {
    const f = new Geo();
    const w = FW / SEG;
    for (let s = 0; s < 13; s++) {
      const y0 = FH - ((s + 1) * FH) / 13, y1 = FH - (s * FH) / 13;
      const canton = k < 4 && s < 7;
      f.style(S(canton ? [0.012, 0.022, 0.16] : s % 2 ? [0.82, 0.8, 0.76] : [0.55, 0.015, 0.02], M.FABRIC));
      f.card([0, y0, 0], [w + 0.01, y0, 0], [w + 0.01, y1, 0], [0, y1, 0]);
    }
    if (k < 4) {
      f.style(S([0.86, 0.86, 0.84], M.PAINT, 0.5));
      for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) f.sphere(0.1 + c * 0.2 + (r % 2) * 0.05, FH - 0.12 - r * 0.22, 0, 0.028, 0.028, 0.012, 5, 3);
    }
    const node = ctx.node(k ? w : 0, 0, 0, 0, parent);
    ctx.mesh(f, { parent: node, shadow: 0b0001, name: 'flag' });
    nodes.push(node);
    parent = node;
  }
  ctx.on((t) => nodes.forEach((n, k) => { n.rotation.y = Math.sin(t * 3.1 - k * 0.85) * 0.2 + (k === 0 ? 0.5 + Math.sin(t * 0.31) * 0.2 : 0); n.rotation.z = -0.012 * k * (1 + Math.sin(t * 1.3)); }));

  // car park: painted bays, a mix of cars, campers and long RVs
  const py = (px, qz) => ctx.h(px, qz) + 0.08;
  for (let px = x - 30; px <= x + 38; px += 3.2) {
    d.style(S([0.72, 0.7, 0.64], M.PAINT, 0.7));
    d.box(px - 1.6, py(px - 1.6, z - 17.4) - 0.075, z - 17.4, 0.1, 0.012, 5.2);
  }
  const carTints = [[0.6, 0.03, 0.02], [0.02, 0.1, 0.35], [0.8, 0.8, 0.78], [0.09, 0.09, 0.1], [0.35, 0.37, 0.4], [0.05, 0.22, 0.16], [0.7, 0.36, 0.03], [0.55, 0.55, 0.57]];
  for (let px = x - 30; px <= x + 36.5; px += 3.2) {
    if (R() < 0.18) continue;
    const kind = R.pick(['car', 'suv', 'suv', 'hatch', 'car', 'suv']);
    life.vehicle(ctx, kind, px, py(px, z - 17.4), z - 17.4, heading(0, R() < 0.5 ? 1 : -1), { tint: R.pick(carTints) });
    ctx.block(px, z - 17.4, 1.0, 2.35, 0, y + 1.8);
  }
  life.vehicle(ctx, 'rv', x - 40, py(x - 40, z - 15), z - 15, heading(1, 0.06), { tint: [1, 1, 1] });
  life.vehicle(ctx, 'camper', x - 40, py(x - 40, z - 20), z - 20, heading(1, -0.03), { tint: [1, 1, 1] });
  life.vehicle(ctx, 'rv', x + 44, py(x + 44, z - 14), z - 14, heading(0.15, 1), { tint: [0.95, 0.96, 1] });
  ctx.block(x - 40, z - 15, 4, 1.5, 0, y + 3.2);
  ctx.block(x - 40, z - 20, 3, 1.4, 0, y + 2.8);
  ctx.block(x + 44, z - 14, 1.6, 4, 0, y + 3.2);
  // people loading up, picnic tables behind the RVs
  mill(life, ctx, WALKERS, x + 2, z - 13, 30, 2.2, 22, { act: [ACT.idle, ACT.work, ACT.wave, ACT.photo], tints: HIKE_TINTS });
  stroll(life, ctx, WALKERS, new Path(ctx, [[x - 32, z - 12], [x + 36, z - 12.4], [x + 36, z - 10.6], [x - 32, z - 10.4]]), 18, { speed: [0.7, 1.3], lane: 0.5, tints: HIKE_TINTS });
  for (const [px, qz] of [[x - 34, z - 2], [x - 38, z + 5], [x - 30, z + 8], [x + 30, z + 6], [x + 35, z - 2]]) {
    const qy = ctx.h(px, qz);
    ctx.clear(px, qz, 2.2, 2.2, 0);
    d.at(px, qy, qz, R() * 0.6, () => {
      d.style(TIMBER);
      d.box(0, 0.74, 0, 2.0, 0.08, 0.9);
      for (const s of [-1, 1]) { d.box(0, 0.44, s * 0.8, 2.0, 0.07, 0.3); d.box(s * 0.8, 0, 0, 0.1, 0.76, 1.8); }
      m.at(px, qy + 0.82, qz, 0, () => { m.style(S([0.6, 0.05, 0.03], M.PAINT, 0.4)); m.cylinder(0.3, 0, 0, 0.05, 0.05, 0.13, 8); m.style(S([0.8, 0.75, 0.55], M.PAINT, 0.6)); m.box(-0.3, 0, 0.1, 0.3, 0.06, 0.22); });
    });
    for (const s of [-1, 1]) {
      if (R() < 0.8) life.person(ctx, R.pick(['man', 'woman', 'hiker']), px + R.range(-0.5, 0.5), qy + 0.02, qz + s * 0.78, heading(0, -s), { act: ACT.sit, tint: R.pick(HIKE_TINTS), scale: R.chance(0.2) ? 0.68 : null });
    }
  }
  for (const [px, qz] of [[x - 22, z - 12], [x + 22, z - 12]]) {
    d.at(px, ctx.h(px, qz), qz, 0, () => lampPost(d, { h: 3.8, glow: 0.8 }));
    ctx.lamp(px, ctx.h(px, qz) + 3.6, qz, [1.0, 0.7, 0.36], 11, 1.0);
  }
}

function rimLife(ctx, life) {
  const R = rng(1021);
  road(ctx, rimRoad, 3.4);
  const pts = linePoints(rimRoad, 14);
  const path = new Path(ctx, pts, { closed: false, y: (px, pz) => ctx.h(px, pz) + 0.1 });
  const tints = [[0.6, 0.03, 0.02], [0.02, 0.1, 0.35], [0.8, 0.8, 0.78], [0.09, 0.09, 0.1], [0.35, 0.37, 0.4], [0.72, 0.5, 0.04]];
  const kinds = ['car', 'suv', 'rv', 'suv', 'camper', 'car', 'bus', 'hatch', 'suv', 'car'];
  // one lane each way: reversed path for the return
  const back = new Path(ctx, pts.slice().reverse(), { closed: false, y: (px, pz) => ctx.h(px, pz) + 0.1 });
  [path, back].forEach((p, dir) => {
    for (let i = 0; i < 8; i++) {
      const kind = kinds[(i + dir * 3) % kinds.length];
      const o = {};
      const s0 = (i / 8) * p.length + R.range(-20, 20), speed = 11;
      life.custom(ctx, 'v', kind, (t, out) => {
        const s = (((s0 + speed * t) % p.length) + p.length) % p.length;
        p.at(s, o, 1.7);
        out.x = o.x; out.y = o.y; out.z = o.z; out.yaw = o.yaw; out.phase = s0 + speed * t;
      }, { tint: kind === 'rv' || kind === 'camper' ? [1, 1, 1] : R.pick(tints) });
    }
  });
  // rim walk
  const walk = linePoints(rimPath, 6);
  stroll(life, ctx, WALKERS, new Path(ctx, walk, { closed: false }), 44, { speed: [0.5, 1.2], lane: 0.9, tints: HIKE_TINTS });
  const walk2 = [[1332, 318], [1348, 280], [1330, 240], [1342, 226]];
  stroll(life, ctx, WALKERS, new Path(ctx, walk2, { closed: false }), 12, { speed: [0.6, 1.2], lane: 0.8, tints: HIKE_TINTS });
  const walk3 = [[1470, 247], [1488, 262], [1496, 276]];
  stroll(life, ctx, WALKERS, new Path(ctx, walk3, { closed: false }), 7, { speed: [0.6, 1.1], lane: 0.6, tints: HIKE_TINTS });
}

function corral(ctx, life) {
  const R = rng(1130);
  const x = 1447, z = 266;
  const y = ctx.h(x, z);
  const d = ctx.detail(x, z);
  ctx.clear(x, z, 12, 9, 0);
  const loop = [[x - 10, z - 7], [x + 10, z - 7], [x + 10, z + 7], [x - 10, z + 7], [x - 10, z - 7]];
  fence(d, loop.map(([px, pz]) => [px, ctx.h(px, pz), pz]), { h: 1.35, gap: 2.2, style: LOG, rails: 3 });
  for (let i = 0; i < 10; i++) {
    const px = x + R.range(-8, 8), pz = z + R.range(-5, 5);
    life.animal(ctx, R.chance(0.3) ? 'horse' : 'donkey', px, ctx.h(px, pz), pz, R() * TAU, { act: R.pick([AACT.idle, AACT.graze, AACT.graze]), scale: 1.18, tint: R.pick([[0.8, 0.62, 0.5], [0.45, 0.36, 0.3], [1, 0.82, 0.62], [0.6, 0.44, 0.32]]) });
  }
  d.style(S([0.62, 0.47, 0.16], M.THATCH));
  for (let i = 0; i < 7; i++) d.rbox(x + 7.8 + (i % 2) * 0.1, y + Math.floor(i / 3) * 0.5, z - 5 + (i % 3) * 1.1, 1.0, 0.48, 0.9, 0.1);
  for (const [px, pz, a] of [[x - 3, z - 8.2, 0], [x + 4, z - 8.4, 0]]) {
    life.person(ctx, 'man', px, ctx.h(px, pz), pz, -Math.PI / 2 + a, { act: ACT.idle, tint: [0.18, 0.09, 0.04] });
    life.person(ctx, 'woman', px + 1.1, ctx.h(px + 1.1, pz), pz, -Math.PI / 2, { act: ACT.photo, tint: R.pick(HIKE_TINTS) });
  }
}

// ---- vegetation, boulders, wildlife -----------------------------------------------
function landscape(ctx, world, life, lizardSpots) {
  const R = rng(1204);
  const keepOut = (x, z) => rimRoad.near(x, z).d < 7.5 || rimPath.near(x, z).d < 3.2 || trail.near(x, z).d < 3.5
    || boxSD(x, z, LODGE.x, LODGE.z - 9, 48, 22, 4) < 0 || Math.hypot(x - WATCHTOWER.x + 3, z - WATCHTOWER.z - 3) < 19
    || Math.hypot(x - OVERLOOK.x, z - OVERLOOK.z) < 17 || boxSD(x, z, 1447, 266, 12, 9, 2) < 0;
  // pinyon-juniper woodland on both rims
  scatter(ctx, { x0: 90, x1: 2192, spacing: 8.2, seed: 41 }, (x, z, r) => {
    const h = ctx.h(x, z);
    if (h < RIM_Y - 3.5 || keepOut(x, z)) return;
    const dens = fbm(x * 0.011 + 3, z * 0.011, 3);
    if (dens < -0.14 && r() < 0.86) return;
    const k = 0.75 + r() * 0.5;
    const u = r();
    if (u < 0.5) ctx.add('juniper', x, h - 0.1, z, r() * TAU, k, [0.85 + r() * 0.35, 0.9 + r() * 0.2, 0.9]);
    else if (u < 0.8) ctx.add('pinyon', x, h - 0.1, z, r() * TAU, k * 0.95, [0.9, 0.9 + r() * 0.25, 0.9]);
    else if (u < 0.83) ctx.add('snag', x, h, z, r() * TAU, k);
    else ctx.add('scrub', x, h, z, r() * TAU, k * 1.2, [1.1, 1.0, 0.85]);
  });
  // sagebrush, rabbitbrush and cactus between
  scatter(ctx, { x0: 90, x1: 2192, spacing: 6.2, seed: 42 }, (x, z, r) => {
    const h = ctx.h(x, z);
    if (h < RIM_Y - 3.5 || keepOut(x, z) || r() < 0.34) return;
    const u = r();
    const k = 0.55 + r() * 0.7;
    if (u < 0.42) ctx.add('scrub', x, h, z, r() * TAU, k, [1.25, 1.2, 1.35]);       // silver sage
    else if (u < 0.7) ctx.add('drybush', x, h, z, r() * TAU, k * 0.8, r() < 0.25 ? [2.4, 1.9, 0.5] : [1.1, 0.9, 0.7]);
    else if (u < 0.78) ctx.add('pricklypear', x, h, z, r() * TAU, 0.7 + r() * 0.7);
    else if (u < 0.82) ctx.add('agave', x, h, z, r() * TAU, 0.7 + r() * 0.8);
    else if (u < 0.85) ctx.add('yucca', x, h, z, r() * TAU, 0.7 + r() * 0.5);
    else if (u < 0.9) ctx.add('flowers', x, h, z, r() * TAU, 0.6 + r() * 0.7, [1.4, 0.9, 0.4]);
    else ctx.add('tuft', x, h, z, r() * TAU, 0.8 + r() * 0.6, [1.9, 1.5, 0.8]);
  });
  // extra succulents where people stand
  for (const [cx, cz, rad] of [[OVERLOOK.x, OVERLOOK.z, 30], [WATCHTOWER.x, WATCHTOWER.z, 36], [LODGE.x, LODGE.z, 60], [1465, 250, 28]]) {
    for (let i = 0; i < 150; i++) {
      const a = R() * TAU, d = R.range(8, rad);
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const h = ctx.h(x, z);
      if (h < RIM_Y - 2 || rimRoad.near(x, z).d < 5 || rimPath.near(x, z).d < 2.2 || boxSD(x, z, LODGE.x, LODGE.z - 9, 46, 20, 3) < 0 || boxSD(x, z, 1447, 266, 11, 8, 1) < 0 || Math.hypot(x - WATCHTOWER.x, z - WATCHTOWER.z) < 7) continue;
      const u = R();
      if (u < 0.25) ctx.add('pricklypear', x, h, z, R() * TAU, 0.5 + R() * 0.8);
      else if (u < 0.4) ctx.add('agave', x, h, z, R() * TAU, 0.5 + R() * 0.8);
      else if (u < 0.48) ctx.add('yucca', x, h, z, R() * TAU, 0.6 + R() * 0.6);
      else if (u < 0.68) ctx.add('tuft', x, h, z, R() * TAU, 0.6 + R() * 0.7, [1.9, 1.5, 0.8]);
      else if (u < 0.74) ctx.add('flowers', x, h, z, R() * TAU, 0.5 + R() * 0.6, R() < 0.5 ? [1.5, 0.7, 0.3] : [0.9, 0.6, 1.5]);
      else rock(ctx, x, z, R.range(0.15, 0.9), strataColor(h - 3), { kind: R.chance(0.5) ? 'rock' : 'rock2', sink: 0.5 });
    }
  }
  // boulders along the lip of the rim
  scatter(ctx, { x0: 90, x1: 2190, spacing: 5.5, seed: 43 }, (x, z, r) => {
    const h = ctx.h(x, z);
    if (h < RIM_Y - 6 || keepOut(x, z)) return;
    const c = canyonBase(x, z);
    const lip = c.de * c.k < 232;
    if (!lip && r() > 0.055) return;
    if (lip && r() > 0.42) return;
    const col = strataColor(h > RIM_Y - 3 ? 30 : h);
    const k = 0.75 + r() * 0.45;
    rock(ctx, x, z, r() < 0.07 ? 1.6 + r() * 2.4 : 0.3 + r() * 1.1, [col[0] * k, col[1] * k, col[2] * k], { kind: r() < 0.5 ? 'rock' : 'rock2', sink: 0.45 });
  });
  // talus, ledge scrub and cactus down the walls
  const o = {};
  for (let i = 0; i < 12500; i++) {
    const x = R.range(110, 2185);
    const n = riverAt(x);
    if (!n) continue;
    const z = n.z + R.sign() * R.range(n.w * 0.7 + 4, 232);
    if (ctx.world.edgeDistance(x, z) < 3) continue;
    const h = ctx.h(x, z);
    if (h > RIM_Y - 4 || trail.near(x, z).d < 6) continue;
    const slope = slopeAt(ctx, x, z, 2.2);
    if (slope > 1.9) continue;
    const col = strataColor(h + 5);
    const k = 0.7 + R() * 0.55;
    if (R() < 0.55) rock(ctx, x, z, R() < 0.05 ? R.range(2.2, 5) : R.range(0.4, 1.8), [col[0] * k, col[1] * k, col[2] * k], { kind: R() < 0.5 ? 'rock' : 'rock2', sink: 0.55 });
    else if (slope < 0.9) {
      const u = R();
      if (u < 0.4) ctx.add('scrub', x, h - 0.1, z, R() * TAU, R.range(0.5, 1.2), [1.15, 1.1, 1.0]);
      else if (u < 0.65) ctx.add('drybush', x, h - 0.1, z, R() * TAU, R.range(0.4, 0.9), [1.2, 1.0, 0.7]);
      else if (u < 0.75) ctx.add('agave', x, h, z, R() * TAU, R.range(0.6, 1.3));
      else if (u < 0.83) ctx.add('pricklypear', x, h, z, R() * TAU, R.range(0.6, 1.2));
      else if (u < 0.87 && h < -100) ctx.add('juniper', x, h - 0.2, z, R() * TAU, R.range(0.4, 0.7));
      else ctx.add('tuft', x, h, z, R() * TAU, R.range(0.6, 1.1), [1.8, 1.45, 0.8]);
    }
  }
  // cottonwoods, tamarisk and reeds by the water
  for (let s = 80; s < colorado.length - 30; s += 2.4) {
    colorado.at(s, o);
    for (const side of [-1, 1]) {
      if (R() > 0.55) continue;
      const off = side * (o.w * 0.62 + R.range(2, 16));
      const x = o.x - o.tz * off, z = o.z + o.tx * off;
      if (Math.hypot((x - SANDBAR.x) / 46, (z - SANDBAR.z) / 15) < 1 || Math.abs(x - 1492) < 8 || trail.near(x, z).d < 4 || ctx.world.edgeDistance(x, z) < 3) continue;
      const h = ctx.h(x, z);
      if (h > o.y + 12 || h < o.y - 0.2) continue;
      const patch = noise2(x * 0.03, z * 0.03);
      const u = R();
      if (u < 0.1 && patch > 0.05) ctx.add('broad2', x, h - 0.15, z, R() * TAU, R.range(0.6, 1.05), [1.35, 1.3, 0.7]);
      else if (u < 0.45 && patch > -0.2) ctx.add('tropicbush', x, h - 0.15, z, R() * TAU, R.range(0.7, 1.4), [1.5, 1.15, 1.1]);
      else if (u < 0.65) ctx.add('reed', x, h - 0.1, z, R() * TAU, R.range(0.35, 0.7), [1.2, 1.1, 0.8]);
      else if (u < 0.8) ctx.add('tallgrass', x, h, z, R() * TAU, R.range(0.5, 0.9), [1.5, 1.3, 0.8]);
    }
  }
  // cottonwoods shading the camp
  for (const [u, v, k] of [[-34, 12, 1.0], [-29, 15, 0.85], [-3, 14, 1.1], [34, 11, 0.95], [38, 14, 0.8], [5, 17, 0.7]]) {
    const x = SANDBAR.x + SANDBAR.tx * u - SANDBAR.tz * v, z = SANDBAR.z + SANDBAR.tz * u + SANDBAR.tx * v;
    ctx.add('broad2', x, ctx.h(x, z) - 0.2, z, R() * TAU, k, [1.35, 1.3, 0.7]);
  }
  // juniper crowning the buttes
  for (const [bx, bz, br, top] of BUTTES) {
    for (let i = 0; i < br * 1.6; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * br * 0.55;
      const x = bx + Math.cos(a) * d, z = bz + Math.sin(a) * d;
      const h = ctx.h(x, z);
      if (Math.abs(h - top) > 4) continue;
      if (R() < 0.45) ctx.add('juniper', x, h - 0.15, z, R() * TAU, R.range(0.4, 0.8));
      else if (R() < 0.7) ctx.add('scrub', x, h, z, R() * TAU, R.range(0.5, 1.0), [1.2, 1.15, 1.2]);
      else rock(ctx, x, z, R.range(0.4, 2), strataColor(top), { sink: 0.5 });
    }
  }

  // bighorn sheep on the ledges, ravens about the rim
  let sheep = 0;
  for (let i = 0; i < 900 && sheep < 28; i++) {
    const x = R.range(1150, 1900);
    const n = riverAt(x);
    const z = n.z + R.sign() * R.range(40, 190);
    if (ctx.world.edgeDistance(x, z) < 4 || slopeAt(ctx, x, z, 1.6) > 0.45 || trail.near(x, z).d < 8) continue;
    const h = ctx.h(x, z);
    if (h > 20 || h < -160) continue;
    for (let k = 0; k < 4; k++) {
      const px = x + R.range(-3, 3), pz = z + R.range(-3, 3);
      if (slopeAt(ctx, px, pz, 1) > 0.6) continue;
      life.animal(ctx, 'sheep', px, ctx.h(px, pz), pz, R() * TAU, { act: R.pick([AACT.graze, AACT.idle, AACT.lie]), tint: [0.62, 0.44, 0.3], scale: k === 3 ? 0.6 : 1.05 });
      sheep++;
    }
  }
  // California condors riding the thermals
  const thermals = [[1620, -20, 70, 10], [1440, 60, 110, 34], [1750, 20, 55, -30], [1300, -40, 90, 58], [1530, 130, 45, 74], [980, 10, 60, 20], [1850, -40, 80, 62]];
  thermals.forEach(([cx, cz, rad, cy], i) => {
    for (let k = 0; k < (i < 3 ? 2 : 1); k++) {
      const speed = 10 + (i % 3), phase = (i * 1.7 + k * 2.9) % TAU, dir = (i + k) % 2 ? 1 : -1;
      life.custom(ctx, 'b', 'condor', (t, out) => {
        const a = phase + (dir * speed * t) / rad;
        out.x = cx + Math.cos(a) * rad;
        out.z = cz + Math.sin(a) * rad * 0.7;
        out.y = cy + k * 9 + Math.sin(t * 0.17 + phase) * 7;
        out.yaw = heading(-Math.sin(a) * dir, Math.cos(a) * 0.7 * dir);
        out.phase = phase;
      }, { act: BACT.soar });
    }
  });
  // ravens tumbling over the lodge and watchtower
  for (let i = 0; i < 14; i++) {
    const cx = i % 2 ? WATCHTOWER.x : OVERLOOK.x, cz = i % 2 ? WATCHTOWER.z - 18 : OVERLOOK.z - 6;
    const rad = 9 + (i % 5) * 4, speed = 7 + (i % 3), phase = i * 2.1;
    life.custom(ctx, 'b', 'raven', (t, out) => {
      const a = phase + (speed * t) / rad;
      out.x = cx + Math.cos(a) * rad + Math.sin(a * 2.3) * 3;
      out.z = cz + Math.sin(a) * rad;
      out.y = RIM_Y + 8 + (i % 4) * 4 + Math.sin(t * 0.7 + phase) * 3;
      out.yaw = heading(-Math.sin(a), Math.cos(a));
      out.phase = phase;
      out.act = Math.sin(t * 0.6 + i) > 0.2 ? BACT.soar : BACT.flap;
    });
  }
}

// ancient granaries tucked on a ledge under the rim
function granaries(ctx) {
  const R = rng(1311);
  let placed = 0;
  for (let i = 0; i < 4000 && placed < 5; i++) {
    const x = R.range(1452, 1500), z = R.range(195, 236);
    const h = ctx.h(x, z);
    if (h > 30 || h < -30 || slopeAt(ctx, x, z, 1.3) > 0.5 || trail.near(x, z).d < 9) continue;
    const g = ctx.detail(x, z);
    const w = R.range(1.6, 2.8), hh = R.range(1.2, 1.9);
    g.at(x, h - 0.25, z, facing(0, -1) + R.range(-0.3, 0.3), () => {
      g.style(S([0.4, 0.24, 0.13], M.ASHLAR, 0.15));
      g.rbox(0, 0, 0, w, hh, 1.5, 0.12);
      g.style(S([0.02, 0.014, 0.01], M.PLAIN, 0.9));
      g.box(R.range(-0.3, 0.3), 0.5, 0.74, 0.42, 0.55, 0.03);
      g.style(S([0.45, 0.3, 0.17], M.SANDSTONE));
      g.box(0, hh, 0, w + 0.25, 0.14, 1.7);
      g.style(LOG);
      for (let k = 0; k < 4; k++) g.tube([[-w / 2 + 0.25 + k * (w / 4), hh - 0.12, 0.6], [-w / 2 + 0.25 + k * (w / 4), hh - 0.12, 1.05]], 0.05, 6);
    });
    placed++;
  }
}

// ---- the buried secret: a plesiosaur laid bare in the south face --------------------
function fossil(ctx) {
  const f = cavityFrame(W);
  if (!f) return;
  const R = rng(1415);
  const g = ctx.geo(f.px, f.pz), d = ctx.detail(f.px, f.pz);
  const BONE = S([0.74, 0.63, 0.43], M.SANDSTONE);
  const BONE_DARK = S([0.5, 0.38, 0.23], M.SANDSTONE);
  const SHELL = S([0.8, 0.68, 0.5], M.SANDSTONE);
  // spine as a smooth curve [u, v]
  const spine = [[10.4, -2.9], [8.2, -1.9], [6.0, -0.9], [3.8, 0.1], [1.4, 0.75], [-1.0, 0.8], [-2.9, 0.65], [-4.4, 1.1], [-5.7, 2.15], [-6.9, 3.35], [-8.1, 3.95], [-9.1, 3.75]];
  const at = (u) => {
    // interpolate along the control points by parameter u in [0, n-1]
    const i = Math.min(spine.length - 2, Math.floor(u)), t = u - i;
    const p0 = spine[Math.max(0, i - 1)], p1 = spine[i], p2 = spine[i + 1], p3 = spine[Math.min(spine.length - 1, i + 2)];
    const c = (a, b, cc, dd) => 0.5 * (2 * b + (cc - a) * t + (2 * a - 5 * b + 4 * cc - dd) * t * t + (3 * b - a - 3 * cc + dd) * t * t * t);
    return [c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])];
  };
  f.run(g, () => {
    // a paler excavated slab with a raised rim of broken rock
    const outline = [];
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * TAU;
      const k = 1 + noise2(Math.cos(a) * 1.7, Math.sin(a) * 1.7) * 0.16 + noise2(Math.cos(a) * 7, Math.sin(a) * 7) * 0.05;
      outline.push([Math.cos(a) * f.hw * 1.1 * k, Math.sin(a) * f.hh * 1.02 * k]);
    }
    g.style(S([0.23, 0.125, 0.075], M.ROCK));
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i], b = outline[(i + 1) % outline.length];
      g.triangle([0, 0, 0.1], [a[0], a[1], 0.06], [b[0], b[1], 0.06]);
    }
    g.style(S([0.4, 0.17, 0.085], M.ROCK));
    for (let i = 0; i < outline.length; i++) {
      const [u, v] = outline[i];
      for (let k = 0; k < 3; k++) g.sphere(u * R.range(0.98, 1.07), v * R.range(0.98, 1.07), 0.05, R.range(0.25, 0.7), R.range(0.18, 0.5), R.range(0.18, 0.45), 6, 4);
    }
    // vertebrae with their spines
    let acc = 0;
    let prev = at(0);
    for (let u = 0.02; u <= spine.length - 1; u += 0.02) {
      const p = at(u);
      acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      const dir = [p[0] - prev[0], p[1] - prev[1]];
      prev = p;
      const size = u < 3 ? 0.1 + u * 0.075 : u < 6.4 ? 0.34 : u < 8 ? 0.27 : 0.2;
      if (acc < size * 1.35) continue;
      acc = 0;
      const ang = Math.atan2(dir[1], dir[0]);
      g.style(BONE);
      g.at(p[0], p[1], 0.3, 0, () => {
        g.rbox(0, -size * 0.55, 0, size * 1.05, size * 1.1, size * 1.2, size * 0.4);
        g.style(BONE_DARK);
        g.tube([[0, size * 0.45, 0], [size * 0.25, size * (u > 2.5 && u < 7 ? 2.0 : 1.15), 0.02]], [size * 0.28, size * 0.1], 6);
      }, 1, 0, ang + Math.PI);
    }
    // ribs and belly ribs
    for (let i = 0; i < 17; i++) {
      const u = 2.9 + i * 0.22;
      const [x, v] = at(u);
      const k = Math.sin(((i + 1) / 19) * Math.PI) * 0.75 + 0.35;
      g.style(i % 5 === 0 ? BONE_DARK : BONE);
      g.tube([[x, v - 0.2, 0.34], [x + 0.35, v - 1.1 * k, 0.55], [x + 0.28, v - 2.3 * k, 0.5], [x - 0.15, v - 3.0 * k, 0.33]], [0.13, 0.12, 0.095, 0.045], 7);
    }
    g.style(BONE_DARK);
    for (let i = 0; i < 12; i++) {
      const x = -1.7 + i * 0.4, v = -2.35 - Math.sin((i / 11) * Math.PI) * 0.45;
      g.tube([[x, v, 0.34], [x + 0.22, v - 0.16, 0.42], [x + 0.46, v + 0.02, 0.34]], 0.06, 6);
    }
    // shoulder and hip plates
    for (const [x, v, w, h] of [[-2.3, -1.9, 1.7, 1.0], [3.3, -1.55, 1.45, 0.9]]) {
      g.style(BONE);
      g.sphere(x, v, 0.22, w * 0.55, h * 0.55, 0.2, 14, 8);
      g.sphere(x + w * 0.45, v + h * 0.3, 0.2, w * 0.28, h * 0.35, 0.18, 10, 6);
    }
    // four paddle limbs: upper bone, forearm, then rows of small bones
    for (const [sx, sv, ang, len] of [[-2.6, -2.0, -2.15, 3.9], [-1.5, -2.3, -1.4, 3.2], [3.2, -1.9, -1.75, 3.4], [4.3, -1.8, -0.95, 3.1]]) {
      const c = Math.cos(ang), s = Math.sin(ang);
      const P = (a, b) => [sx + c * a - s * b, sv + s * a + c * b];
      g.style(BONE);
      const h0 = P(0, 0), h1 = P(len * 0.27, 0.08);
      g.tube([[h0[0], h0[1], 0.42], [h1[0], h1[1], 0.45]], [0.2, 0.3], 9);
      for (const off of [-0.19, 0.2]) {
        const a = P(len * 0.31, off), b = P(len * 0.45, off * 1.4);
        g.tube([[a[0], a[1], 0.4], [b[0], b[1], 0.4]], [0.15, 0.13], 8);
      }
      for (let finger = 0; finger < 5; finger++) {
        const spread = (finger - 2) * 0.17;
        for (let j = 0; j < 8 - Math.abs(finger - 2); j++) {
          const a = len * (0.49 + j * 0.066);
          const [x, v] = P(a, spread * (1 + j * 0.2) + j * j * 0.008);
          g.style(j % 3 === 2 ? BONE_DARK : BONE);
          g.sphere(x, v, 0.36, 0.1 - j * 0.008, 0.1 - j * 0.008, 0.11 - j * 0.008, 7, 5);
        }
      }
    }
    // the long-jawed skull at the end of the neck
    const [hx, hv] = at(spine.length - 1);
    g.style(BONE);
    g.tube([[hx + 0.1, hv, 0.4], [hx - 0.5, hv + 0.12, 0.45], [hx - 1.25, hv - 0.06, 0.42], [hx - 2.05, hv - 0.35, 0.34]], [[0.34, 0.28], [0.44, 0.3], [0.24, 0.2], [0.07, 0.07]], 10);
    g.tube([[hx + 0.05, hv - 0.28, 0.38], [hx - 0.7, hv - 0.66, 0.4], [hx - 2.0, hv - 0.8, 0.3]], [0.17, 0.13, 0.05], 8);
    g.style(S([0.06, 0.03, 0.016], M.PLAIN, 0.9));
    g.sphere(hx - 0.52, hv + 0.14, 0.72, 0.19, 0.19, 0.08, 14, 8);
    g.sphere(hx - 1.32, hv + 0.03, 0.62, 0.09, 0.05, 0.04, 8, 5);
    g.style(BONE_DARK);
    {
      const ring = [];
      for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU; ring.push([hx - 0.52 + Math.cos(a) * 0.22, hv + 0.14 + Math.sin(a) * 0.22, 0.73]); }
      g.tube(ring, 0.04, 5, { caps: false });
    }
    g.style(S([0.86, 0.78, 0.6], M.PLAIN, 0.35));
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const x = hx - 0.6 - t * 1.35;
      const upper = hv - 0.18 - t * 0.22, lower = hv - 0.62 - t * 0.16;
      g.tube([[x, upper, 0.5], [x - 0.05, upper - 0.24, 0.52]], [0.035, 0.004], 5);
      g.tube([[x - 0.07, lower, 0.48], [x - 0.04, lower + 0.2, 0.5]], [0.03, 0.004], 5);
    }
    // ammonites, trilobites and sea-lily stems scattered around it
    const ammonite = (u, v, r, turn) => {
      const pts = [], rad = [];
      for (let i = 0; i <= 70; i++) {
        const a = turn + i * 0.21;
        const k = r * Math.pow(i / 70, 0.9);
        pts.push([u + Math.cos(a) * k, v + Math.sin(a) * k, 0.18 + (i / 70) * 0.12]);
        rad.push(0.025 + k * 0.2);
      }
      g.style(SHELL);
      g.tube(pts, rad, 8);
      g.style(BONE_DARK);
      for (let i = 16; i <= 68; i += 4) {
        const a = turn + i * 0.21, k = r * Math.pow(i / 70, 0.9);
        g.tube([[u + Math.cos(a) * k * 0.82, v + Math.sin(a) * k * 0.82, 0.4], [u + Math.cos(a + 0.1) * k * 1.17, v + Math.sin(a + 0.1) * k * 1.17, 0.36]], 0.022, 4);
      }
    };
    ammonite(7.8, 2.9, 1.15, 0.4);
    ammonite(9.6, 0.9, 0.6, 2.2);
    ammonite(-9.4, -2.2, 0.95, 3.9);
    ammonite(-6.8, -3.7, 0.55, 1.1);
    ammonite(5.6, 4.1, 0.42, 5.2);
    for (const [u, v, a, k] of [[6.9, -3.9, 0.5, 1], [-8.5, 0.6, 2.4, 0.75], [1.9, 3.7, -0.4, 0.62], [-3.6, -4.4, 1.2, 0.8]]) {
      g.at(u, v, 0.16, 0, () => {
        g.style(S([0.36, 0.27, 0.18], M.SANDSTONE));
        g.sphere(0, 0, 0, 0.62 * k, 0.4 * k, 0.14, 14, 8);
        g.style(BONE_DARK);
        for (let i = -4; i <= 4; i++) {
          const x = i * 0.12 * k;
          const h = Math.sqrt(Math.max(0, 1 - (x / (0.62 * k)) ** 2)) * 0.38 * k;
          g.tube([[x - 0.05 * k, -h, 0.08], [x, 0, 0.18], [x - 0.05 * k, h, 0.08]], 0.028 * k, 5);
        }
        g.style(BONE);
        g.tube([[-0.55 * k, 0, 0.14], [0.55 * k, 0, 0.16]], 0.07 * k, 6);
        g.sphere(0.45 * k, 0, 0.06, 0.22 * k, 0.36 * k, 0.14, 10, 6);
      }, 1, 0, a);
    }
    for (const [u0, v0, a, n] of [[-1.5, 4.6, 0.25, 22], [8.4, -1.4, 1.9, 15], [-10.6, 2.2, -1.2, 14]]) {
      for (let i = 0; i < n; i++) {
        const u = u0 + Math.cos(a + Math.sin(i * 0.3) * 0.25) * i * 0.13, v = v0 + Math.sin(a + Math.sin(i * 0.3) * 0.25) * i * 0.13;
        g.style(i % 2 ? SHELL : BONE_DARK);
        g.sphere(u, v, 0.14, 0.085, 0.085, 0.07, 8, 5);
      }
    }
  });
  // small shells and shards that reward a close look
  f.run(d, () => {
    for (let i = 0; i < 260; i++) {
      const u = R.range(-f.hw * 1.5, f.hw * 1.5), v = R.range(-f.hh * 1.7, f.hh * 1.7);
      const k = R.range(0.05, 0.17);
      d.style(R() < 0.5 ? SHELL : BONE_DARK);
      if (R() < 0.5) {
        d.sphere(u, v, 0.06, k, k * 0.75, k * 0.45, 8, 5);
        for (let j = -2; j <= 2; j++) d.tube([[u, v - k * 0.6, 0.1], [u + j * k * 0.4, v + k * 0.7, 0.09]], k * 0.07, 3);
      } else d.tube([[u, v, 0.07], [u + R.range(-0.3, 0.3), v + R.range(-0.2, 0.2), 0.09]], k * 0.3, 5);
    }
  });
  // warm light so the find reads from out in the gap
  for (const [u, v] of [[-7, 1], [0, -1.5], [7, 0.5]]) {
    const [x, y, z] = f.pt(u, v, -3.4);
    ctx.lamp(x, y, z, [1.0, 0.7, 0.4], 11, 1.15);
  }
}

export function usa(ctx, world) {
  const { water, fx, life, atlas } = world;
  plantSets(world);
  const lizardSpots = [];
  river(ctx, world, water, fx, life);
  rafts(ctx, world, water, life);
  camp(ctx, world, fx, life);
  footbridge(ctx, life);
  switchbacks(ctx, life, atlas);
  overlook(ctx, life, atlas, lizardSpots);
  watchtower(ctx, life, atlas, lizardSpots);
  lodge(ctx, world, fx, life, atlas);
  corral(ctx, life);
  rimLife(ctx, life);
  landscape(ctx, world, life, lizardSpots);
  granaries(ctx);
  lizards(ctx, lizardSpots);
  fossil(ctx);
}

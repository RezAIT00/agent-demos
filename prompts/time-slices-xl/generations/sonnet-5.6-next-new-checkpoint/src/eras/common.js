// ───────────────────────────────────────────────────────────────────────────
// Things every age needs: boulders, logs, flocks, routes over the ground,
// footprints, small fires and the occupancy-aware ways of placing them.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { MB, M } from '../mesh.js';
import { archMaterial } from '../mats.js';
import { Creature, palette } from '../rigs.js';
import { flyer, flockAnim, flyAnim, dragonfly, DRAGON_ANIM, orbit, human, ANIM } from '../models.js';
import { P } from '../particles.js';
import { OCC } from '../ground.js';
import { RIVER, riverHalfWidth, riverDist, BLUFF_LINE } from '../landform.js';
import { rng, TAU, clamp, lerp, fbm3, noise3 } from '../util.js';

export const G_ = (S) => S.ground;

// ── instanced geometry sets ───────────────────────────────────────────────
// build(mb, lod) writes one object at the origin; returns an InstanceSet
export function propSet(S, name, build, { bands = [[0, 0, 60, 75], [60, 75, 220, 270]], cell = 128, family = 0, variants = 1, cast = true, side = null } = {}) {
  const sets = [];
  for (let v = 0; v < variants; v++) {
    const lods = bands.map((range, l) => {
      const mb = new MB(4096);
      build(mb, l, v);
      return {
        geometry: mb.geometry(),
        material: (u) => archMaterial(S.i, family, 'instanced', { key: `${name}-${v}-${l}`, camLocal: S.camLocal, lodRange: u, ...(side !== null ? { side } : {}) }),
        range,
        cast: cast && l === 0,
        refl: l === 0,
        bake: false,
        far: false,
      };
    });
    sets.push(S.instances({ name: `${name}-${v}`, cell, lods }));
  }
  const api = {
    sets,
    add(x, z, scale = 1, yaw = null, y = null, sy = 1) {
      const r = S.rand;
      sets[r.int(0, sets.length - 1)].add(x, y ?? S.ground.height(x, z), z, yaw ?? r() * TAU, scale, sy);
      return api;
    },
    scatter(count, where, { min = 0.6, max = 1.4, radius = 985, mask = OCC.BUILD | OCC.KEEP, bounds = null, sink = 0, tries = 8 } = {}) {
      const r = S.rand;
      let n = 0;
      for (let i = 0; i < count * tries && n < count; i++) {
        let x, z;
        if (bounds) {
          x = r.range(bounds[0], bounds[2]);
          z = r.range(bounds[1], bounds[3]);
        } else {
          const a = r() * TAU, d = Math.sqrt(r()) * radius;
          x = Math.cos(a) * d;
          z = Math.sin(a) * d;
        }
        if (x * x + z * z > radius * radius) continue;
        if (mask && !S.ground.free(x, z, mask)) continue;
        const p = where ? where(x, z) : 1;
        if (p <= 0 || r() > p) continue;
        const s = r.range(min, max);
        api.add(x, z, s, null, S.ground.height(x, z) - sink * s, r.range(0.8, 1.2));
        n++;
      }
      return n;
    },
  };
  return api;
}

// ── rocks ─────────────────────────────────────────────────────────────────
// an irregular boulder about 1 m across, bedded in the ground
// blend flat facet normals with smoothed ones on non-indexed geometry
export function softenNormals(g, amount = 0.6) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal');
  const sums = new Map();
  const key = (i) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
  const keys = [];
  for (let i = 0; i < p.count; i++) {
    const k = key(i);
    keys.push(k);
    let s = sums.get(k);
    if (!s) sums.set(k, (s = [0, 0, 0]));
    s[0] += n.getX(i);
    s[1] += n.getY(i);
    s[2] += n.getZ(i);
  }
  for (let i = 0; i < p.count; i++) {
    const s = sums.get(keys[i]);
    const l = Math.hypot(s[0], s[1], s[2]) || 1;
    const x = lerp(n.getX(i), s[0] / l, amount), y = lerp(n.getY(i), s[1] / l, amount), z = lerp(n.getZ(i), s[2] / l, amount);
    const m = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / m, y / m, z / m);
  }
}

export function rockGeo(mb, lod, seed, color = 0x6f6458, mat = M.ROCK) {
  const detail = lod === 0 ? 3 : 1;
  const g = new THREE.IcosahedronGeometry(0.62, detail);
  const pos = g.getAttribute('position');
  const r = rng(310 + seed);
  const sx = r.range(0.85, 1.35), sy = r.range(0.55, 0.9), sz = r.range(0.8, 1.2);
  const planes = [];
  for (let i = 0; i < 7; i++) {
    const a = r() * TAU, b = r.range(-0.4, 1);
    const q = Math.sqrt(1 - b * b);
    planes.push([Math.cos(a) * q, b, Math.sin(a) * q, r.range(0.4, 0.6)]);
  }
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = fbm3(v.x * 2.2 + seed * 3.1, v.y * 2.2, v.z * 2.2, 4);
    v.multiplyScalar(1 + n * 0.55);
    // flat fracture faces
    for (const p of planes) {
      const d = v.x * p[0] + v.y * p[1] + v.z * p[2] - p[3];
      if (d > 0) v.addScaledVector(new THREE.Vector3(p[0], p[1], p[2]), -d * 0.92);
    }
    v.x *= sx;
    v.y = v.y * sy + 0.16;
    v.z *= sz;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  softenNormals(g, 0.62);
  mb.set(mat, color);
  mb.geo(g);
  return mb;
}

export function rocks(S, name, color, { mat = M.ROCK, variants = 4 } = {}) {
  return propSet(S, name, (mb, l, v) => rockGeo(mb, l, v * 13 + name.length, color, mat), {
    variants,
    bands: [[0, 0, 80, 100], [80, 100, 460, 560]],
    cell: 160,
  });
}

// an angular, bedded, fractured block about 2 m across
function bluffBlock(mb, lod, seed, color, hy, hz) {
  const g = new THREE.IcosahedronGeometry(1, lod === 0 ? 9 : 3);
  const p = g.getAttribute('position');
  const r = rng(900 + seed);
  // joint planes: a few near-upright and near-level breaks, the rest at random
  const planes = [];
  for (let i = 0; i < 12; i++) {
    let a = r() * TAU, y = r.range(-0.55, 0.75);
    if (i < 4) {
      a = (i * Math.PI) / 2 + r.range(-0.3, 0.3);
      y = r.range(-0.16, 0.16);
    } else if (i === 4) y = 0.98;
    const q = Math.sqrt(Math.max(0, 1 - y * y));
    planes.push([Math.cos(a) * q, y, Math.sin(a) * q, i < 5 ? r.range(0.62, 0.82) : r.range(0.72, 0.98)]);
  }
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + noise3(v.x * 1.3 + seed * 1.7, v.y * 1.3, v.z * 1.3) * 0.55 + noise3(v.x * 2.9, v.y * 2.9 + seed, v.z * 2.9) * 0.24);
    for (const q of planes) {
      n.set(q[0], q[1], q[2]);
      const d = v.dot(n) - q[3];
      if (d > 0) v.addScaledVector(n, -d * 0.94);
    }
    // stepped beds: each course juts or recedes
    const bed = Math.floor((v.y + 2) * 3.1 + noise3(v.x * 0.9, seed, v.z * 0.9) * 0.9);
    const step = 1 + (((bed * 7 + seed) % 5) - 2) * 0.045;
    const grain = 1 + noise3(v.x * 7.5, v.y * 7.5, v.z * 7.5 + seed) * 0.07;
    p.setXYZ(i, v.x * step * grain, v.y * hy * grain, v.z * step * hz * grain);
  }
  g.computeVertexNormals();
  softenNormals(g, 0.28);
  mb.set(M.ROCK, color);
  mb.geo(g);
}

// The bluff is the same cliff on every slice: buttresses, cap-rock ledges and a
// foot of fallen blocks give the heightfield face real relief and a broken edge.
export function dressBluff(S, tint = [1, 1, 1], veg = {}) {
  const g = S.ground;
  const r = rng(5150);
  const hex = (k) => new THREE.Color().setRGB(0.27 * tint[0] * k, 0.212 * tint[1] * k, 0.16 * tint[2] * k, THREE.LinearSRGBColorSpace).getHex();
  const bands = [[0, 0, 230, 280], [230, 280, 1900, 2200]];
  const make = (name, hy, hz, k) => propSet(S, name, (mb, l, v) => bluffBlock(mb, l, v * 7 + name.length, hex(k * (1 - v * 0.07)), hy, hz), { variants: 3, bands, cell: 192 });
  const column = make('bluff-column', 1.15, 0.62, 1.0);
  const ledge = make('bluff-ledge', 0.34, 0.72, 1.12);
  const fallen = make('bluff-fallen', 0.7, 0.85, 0.88);
  const blocked = OCC.BUILD | OCC.KEEP | OCC.ROAD | OCC.PLAZA | OCC.FIELD | OCC.WATER;
  const { bush = 0x86a45a, grass = 0xc4bc7c, snow = 0 } = veg;
  S.flora.define('cliffbush', 'shrub', { h: 1.4, leaf: bush }, { snow, band: 'mid', cast: false });
  S.flora.define('cliffgrass', 'clump', { h: 0.9, leaf: grass, aspect: 1.0, spread: 0.45 }, { snow, band: 'mid', cast: false });
  const sprout = (x, y, z, k) => {
    if (r() < 0.45) S.flora.add('cliffbush', x, z, k * r.range(0.6, 1.3), null, y - 0.25 * k);
    else S.flora.add('cliffgrass', x, z, k * r.range(0.7, 1.4), null, y - 0.1);
  };
  const P_ = new THREE.Vector3(), T = new THREE.Vector3();
  // walk in from the foot of the face until the ground reaches height y
  const face = (s, y) => {
    BLUFF_LINE.at(s, P_);
    BLUFF_LINE.tangent(s, T);
    const nx = -T.z, nz = T.x;
    for (let u = -17; u <= 18; u += 0.5) {
      const x = P_.x + nx * u, z = P_.z + nz * u;
      if (g.height(x, z) >= y) return { x, z, nx, nz, yaw: Math.atan2(-nx, -nz) };
    }
    return null;
  };
  const open = (f) => g.free(f.x, f.z, blocked) && g.free(f.x - f.nx * 5, f.z - f.nz * 5, blocked);
  const heightsAt = (s) => {
    BLUFF_LINE.at(s, P_);
    BLUFF_LINE.tangent(s, T);
    const top = g.height(P_.x - T.z * 15, P_.z + T.x * 15);
    const foot = g.height(P_.x + T.z * 15, P_.z - T.x * 15);
    return top - foot > 12 ? { top, foot } : null;
  };
  // top: height of the block's upper face above its centre, where plants can root
  const put = (set, s, y, scale, sy, back, yawJ, top = 0) => {
    const f = face(s, y);
    if (!f || !open(f)) return;
    set.add(f.x + f.nx * back, f.z + f.nz * back, scale, f.yaw + r.range(-yawJ, yawJ), y, sy);
    if (top > 0) for (let i = r.int(0, 3); i > 0; i--) {
      const u = r.range(-0.6, 0.6) * scale, o = back - r.range(0.15, 0.5) * scale;
      sprout(f.x - f.nz * u + f.nx * o, y + top * scale * sy * 0.82, f.z + f.nx * u + f.nz * o, 1);
    }
  };
  const L = BLUFF_LINE.length;
  // buttresses: stacked columns that step out from the wall
  for (let s = 30 + r.range(0, 9); s < L - 30; s += r.range(8, 19)) {
    const h = heightsAt(s);
    if (!h) continue;
    const H = h.top - h.foot;
    const w = r.range(3.2, 7.0);
    const reach = r.range(0.55, 1.0);
    for (let y = h.foot + w * 0.4; y < h.foot + H * reach; y += w * r.range(0.72, 1.05)) {
      const k = w * r.range(0.7, 1.12) * (1 - (0.3 * (y - h.foot)) / H);
      put(column, s + r.range(-2.2, 2.2), y, k, r.range(0.85, 1.25), k * 0.1, 0.22, 1.1);
    }
  }
  // cap rock along the lip and broken ledges across the face
  for (let s = 26; s < L - 26; s += r.range(2.8, 5.5)) {
    const h = heightsAt(s);
    if (!h) continue;
    const H = h.top - h.foot;
    const k = r.range(2.4, 4.8);
    put(ledge, s, h.top - r.range(1.4, 3.0), k, r.range(0.8, 1.4), k * 0.28, 0.2, 0.36);
    const k2 = r.range(1.8, 5.0);
    put(ledge, s + r.range(-3, 3), h.foot + H * r.range(0.18, 0.8), k2, r.range(0.7, 1.6), k2 * 0.16, 0.3, 0.36);
    if (r() < 0.65) {
      const k3 = r.range(1.5, 3.4);
      put(column, s + r.range(-3, 3), h.foot + H * r.range(0.12, 0.86), k3, r.range(0.8, 1.5), k3 * 0.1, 0.5, 1.0);
    }
    // grass and scrub overhanging the lip
    const f = face(s + r.range(-2, 2), h.top - 0.8);
    if (f && open(f)) for (let i = 0; i < 3; i++) {
      const x = f.x + r.range(-2, 2) + f.nx * r.range(0, 1.8), z = f.z + r.range(-2, 2) + f.nz * r.range(0, 1.8);
      sprout(x, g.height(x, z), z, 1.1);
    }
  }
  // fallen blocks, biggest right under the wall
  for (let n = 0; n < 520; n++) {
    const s = r.range(24, L - 24);
    const h = heightsAt(s);
    const f = h && face(s, h.foot + 2.5);
    if (!f) continue;
    const out = r() * r() * 26 - 1;
    const x = f.x - f.nx * out, z = f.z - f.nz * out;
    if (!g.free(x, z, blocked)) continue;
    const k = r.range(0.45, 1.3) + Math.max(0, 1 - out / 12) * r() * 2.0;
    fallen.add(x, z, k, r() * TAU, g.height(x, z) + k * 0.12, r.range(0.7, 1.2));
    if (r() < 0.6) sprout(x + r.range(-1.5, 1.5), g.height(x, z), z + r.range(-1.5, 1.5), 1.2);
  }
}

export function pebbles(S, name, color) {
  return propSet(
    S,
    name,
    (mb, l, v) => {
      const r = rng(77 + v);
      for (let i = 0; i < 9; i++) {
        mb.push(r.range(-0.9, 0.9), 0, r.range(-0.9, 0.9), r() * TAU, 0, 0, r.range(0.08, 0.24));
        rockGeo(mb, 1, v * 7 + i, color);
        mb.pop();
      }
    },
    { variants: 3, bands: [[0, 0, 38, 50]], cell: 64, cast: false },
  );
}

export function logs(S, name = 'log', color = 0x4a3524) {
  return propSet(
    S,
    name,
    (mb, l, v) => {
      const seg = l === 0 ? 10 : 6;
      mb.set(M.BARK, color, 110);
      mb.tube([[-2.4, 0.28, 0], [-0.8, 0.34, 0.1], [0.9, 0.3, -0.06], [2.4, 0.22, 0.12]], (t) => 0.34 - t * 0.1, seg, false);
      mb.set(M.ENDWOOD, 0x9a7048);
      for (const [x, y, z, rr] of [[-2.4, 0.28, 0, 0.34], [2.4, 0.22, 0.12, 0.24]]) {
        mb.push(x, y, z, x < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI / 2, 0);
        mb.cyl(0, -0.02, 0, rr, rr, 0.04, seg, 2);
        mb.pop();
      }
      if (l === 0) {
        mb.set(M.BARK, color, 60);
        mb.tube([[-0.9, 0.4, 0.1], [-1.2, 0.9, 0.5], [-1.15, 1.25, 0.75]], (t) => 0.11 - t * 0.08, 6, true);
        mb.tube([[1.0, 0.35, -0.1], [1.4, 0.75, -0.55]], (t) => 0.09 - t * 0.06, 5, true);
      }
    },
    { variants: 2, bands: [[0, 0, 55, 70], [70, 70, 200, 250]] },
  );
}

// ── routes and groups ─────────────────────────────────────────────────────
// closed route from ground-plan points [[x,z]], heights from the ground
export function route(S, pts, { lift = 0, step = 6, closed = true, y = null } = {}) {
  const out = [];
  const n = pts.length;
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = Math.max(1, Math.ceil(L / step));
    for (let j = 0; j < k; j++) {
      const t = j / k;
      const x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t);
      out.push([x, (y ? y(x, z) : S.ground.height(x, z)) + lift, z]);
    }
  }
  if (!closed) {
    const b = pts[n - 1];
    out.push([b[0], (y ? y(b[0], b[1]) : S.ground.height(b[0], b[1])) + lift, b[1]]);
  }
  return S.paths.add(out, { closed });
}
// out-and-back lane along an open ground route
export function lane(S, pts, offset = 1.0, { lift = 0, step = 5, y = null } = {}) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = Math.max(1, Math.ceil(L / step));
    for (let j = 0; j < k; j++) {
      const t = j / k;
      const x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t);
      out.push([x, (y ? y(x, z) : S.ground.height(x, z)) + lift, z]);
    }
  }
  const b = pts[pts.length - 1];
  out.push([b[0], (y ? y(b[0], b[1]) : S.ground.height(b[0], b[1])) + lift, b[1]]);
  return S.paths.addLane(out, offset);
}
// a wandering loop around a point
export function loop(S, cx, cz, rx, rz = rx, { n = 14, jitter = 0.25, lift = 0, y = null } = {}) {
  const r = S.rand;
  const pts = [];
  const ph = r() * TAU;
  for (let i = 0; i < n; i++) {
    const a = ph + (i / n) * TAU;
    const k = 1 + r.range(-jitter, jitter);
    pts.push([cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k]);
  }
  return route(S, pts, { lift, y, step: 3 });
}

// points along the shared river, offset sideways from the bank (metres from water's edge)
export function bank(sFrom, sTo, offset, side = 1, step = 18) {
  const out = [];
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  const n = Math.max(2, Math.ceil(Math.abs(sTo - sFrom) / step));
  for (let i = 0; i <= n; i++) {
    const s = lerp(sFrom, sTo, i / n);
    RIVER.at(s, p);
    RIVER.tangent(s, t);
    const w = riverHalfWidth(s) + offset;
    out.push([p.x - t.z * w * side, p.z + t.x * w * side]);
  }
  return out;
}

// ── birds ─────────────────────────────────────────────────────────────────
// flocks circling over places; each flock loosely strung along its orbit
export function flock(S, name, { model = {}, count = 24, at = [0, 60, 200], rx = 80, rz = 60, speed = 11, rate = 3, amp = 0.6, spread = 9, gap = 2.6, scale = 1, dir = 1, wobble = 5, lods = 'flyer' } = {}) {
  S.birdKinds ||= new Map();
  let c = S.birdKinds.get(name);
  if (!c) {
    c = new Creature(S, name, flyer(model), flockAnim(rate, amp, 0.22), { lods, side: THREE.DoubleSide, scale: model.scale || 0.6 });
    S.birdKinds.set(name, c);
  }
  const r = S.rand;
  const path = S.paths.add(orbit(at[0], at[1], at[2], rx, rz, wobble, 28, r() * TAU, dir));
  const len = S.paths.length(path);
  const s0 = r() * len;
  // ragged formation: vary height with several sibling paths
  const rows = [path];
  for (let k = 1; k < 3; k++) rows.push(S.paths.add(orbit(at[0] + r.range(-4, 4), at[1] + r.range(-spread, spread) * 0.5, at[2] + r.range(-4, 4), rx * r.range(0.94, 1.06), rz * r.range(0.94, 1.06), wobble, 28, r() * 0.2, dir)));
  for (let i = 0; i < count; i++) {
    c.walk(rows[i % 3], 1, { speed, start: (s0 + i * gap + r.range(-1, 1)) % len, spread: spread * 0.5, scale, scaleVar: 0.15 });
  }
  return c;
}

export function dragonflies(S, spots, { count = 5, scale = 0.45, name = 'dragonfly' } = {}) {
  const c = new Creature(S, name, dragonfly(), DRAGON_ANIM, { lods: 'small', side: THREE.DoubleSide, scale: 0.1 });
  const r = S.rand;
  for (const [x, z, rad = 6] of spots) {
    const y = Math.max(S.ground.height(x, z), 0) + r.range(0.7, 2.0);
    const pts = [];
    for (let i = 0; i < 14; i++) pts.push([x + r.range(-rad, rad), y + r.range(-0.5, 0.8), z + r.range(-rad, rad)]);
    const p = S.paths.add(pts);
    c.walk(p, count, { speed: r.range(2.5, 4.5), spread: 0.5, scale: scale * r.range(0.8, 1.3) });
  }
  return c;
}

// ── people ────────────────────────────────────────────────────────────────
export function folk(S, name, look, anim, pal, { lods = 'person' } = {}) {
  return new Creature(S, name, human(look), ANIM[anim], { lods, pal, scale: 1 });
}

// ── small marks on the ground ─────────────────────────────────────────────
// a trail of footprints: shape(mb) draws one print at the origin facing +x
export function footprints(S, pts, { stride = 1.2, width = 0.3, color = 0x2a2218, size = [0.28, 0.13], toes = 0, lift = 0.015 } = {}) {
  const mb = S.mb;
  mb.detail(3);
  const g = S.ground;
  let carry = 0, side = 1;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / (L || 1), uz = (b[1] - a[1]) / (L || 1);
    const yaw = Math.atan2(-uz, ux);
    for (let s = carry; s < L; s += stride) {
      side = -side;
      const x = a[0] + ux * s - uz * width * side * 0.5;
      const z = a[1] + uz * s + ux * width * side * 0.5;
      const y = g.height(x, z);
      if (y < 0.05) continue;
      const ring = 11;
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      const P_ = (u, v, dy = 0) => {
        const px = x + c * u + sn * v, pz = z - sn * u + c * v;
        return [px, g.height(px, pz) + lift + dy, pz];
      };
      // a print is a darker, damp floor inside a low lip of pushed-up earth
      // that catches the sun on one side and shades the other
      const wob = (k) => 1 + 0.16 * Math.sin((k % ring) * 2.7 + x * 3.1 + z * 1.7);
      const lipH = Math.min(0.085, size[0] * 0.075);
      const at = (k, scale, dy) => {
        const a = (k / ring) * TAU, w = scale * wob(k);
        return P_(Math.cos(a) * size[0] * 0.5 * w, Math.sin(a) * size[1] * 0.5 * w, dy);
      };
      const lipColor = new THREE.Color(color).multiplyScalar(1.9);
      for (let k = 0; k < ring; k++) {
        mb.set(M.SOIL, color);
        mb.tri(P_(0, 0), at(k + 1, 0.8, 0), at(k, 0.8, 0));
        mb.set(M.SOIL, lipColor);
        mb.quad(at(k, 0.8, 0), at(k + 1, 0.8, 0), at(k + 1, 1.05, lipH), at(k, 1.05, lipH));
        mb.quad(at(k, 1.05, lipH), at(k + 1, 1.05, lipH), at(k + 1, 1.36, -lift), at(k, 1.36, -lift));
      }
      mb.set(M.SOIL, color);
      for (let t = 0; t < toes; t++) {
        const ang = (t - (toes - 1) / 2) * 0.55;
        const tx = Math.cos(ang) * size[0] * 0.72, tz = Math.sin(ang) * size[0] * 0.72;
        const wx = size[1] * 0.14 * Math.sin(ang), wz = size[1] * 0.14 * Math.cos(ang);
        mb.tri(P_(tx * 0.35 - wx, tz * 0.35 + wz, 0.004), P_(tx * 0.35 + wx, tz * 0.35 - wz, 0.004), P_(tx * 1.3, tz * 1.3, 0.004));
      }
    }
    carry = (Math.ceil((L - carry) / stride) * stride + carry - L) % stride;
  }
  mb.detail(0);
}

// a ribbon lying on the ground (tail drag, path of beaten earth, cart rut)
export function ribbon(S, pts, width, mat, color, { lift = 0.02, p1 = 0, p2 = 0, detail = 2, step = 2, aux = 0 } = {}) {
  const mb = S.mb;
  mb.detail(detail);
  mb.set(mat, color, p1, p2, aux);
  const g = S.ground;
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = Math.max(1, Math.ceil(L / step));
    for (let j = 0; j < k; j++) out.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]);
  }
  out.push(pts[pts.length - 1]);
  let s = 0;
  let prev = null;
  for (let i = 0; i < out.length; i++) {
    const p = out[i];
    const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l;
    if (i) s += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]);
    const w = (typeof width === 'function' ? width(s) : width) / 2;
    const L_ = [p[0] + nx * w, 0, p[1] + nz * w], R = [p[0] - nx * w, 0, p[1] - nz * w];
    L_[1] = g.height(L_[0], L_[2]) + lift;
    R[1] = g.height(R[0], R[2]) + lift;
    if (prev) mb.quad(prev.L, L_, R, prev.R, [[-prev.w, prev.s], [-w, s], [w, s], [prev.w, prev.s]]);
    prev = { L: L_, R, s, w };
  }
  mb.detail(0);
}

// ── fire ──────────────────────────────────────────────────────────────────
export function fire(S, x, z, { y = null, size = 1, smoke = true, light = 14, stones = true, logsOn = true } = {}) {
  const gy = y ?? S.ground.height(x, z);
  const mb = S.mb;
  mb.detail(2);
  if (stones) {
    const r = S.rand;
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU;
      mb.push(x + Math.cos(a) * 0.62 * size, gy - 0.04, z + Math.sin(a) * 0.62 * size, r() * TAU, 0, 0, r.range(0.22, 0.34) * size);
      rockGeo(mb, 1, i, 0x4a4440);
      mb.pop();
    }
  }
  if (logsOn) {
    mb.set(M.BARK, 0x2a1a10, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      mb.tube([[x + Math.cos(a) * 0.55 * size, gy + 0.05, z + Math.sin(a) * 0.55 * size], [x - Math.cos(a) * 0.1 * size, gy + 0.34 * size, z - Math.sin(a) * 0.1 * size]], 0.06 * size, 6, true);
    }
    mb.set(M.EMIT, 0xff5a10, 1, 0, 0.55);
    mb.ellipsoid(x, gy + 0.05, z, 0.34 * size, 0.1 * size, 0.34 * size, 8, 4);
  }
  mb.detail(0);
  S.particles.emit({ pos: [x, gy + 0.12 * size, z], vel: [0, 1.5 * size, 0], count: 16, life: 0.8, size: [0.55 * size, 0.2 * size], type: P.FIRE, spread: 0.2 * size, alpha: 0.85 });
  S.particles.emit({ pos: [x, gy + 0.4, z], vel: [0, 2.3, 0], count: 12, life: 1.3, size: [0.024, 0.012], type: P.SPARK, spread: 0.3 * size, gravity: -0.6, alpha: 1 });
  if (smoke) S.particles.emit({ pos: [x, gy + 0.9 * size, z], vel: [0, 2.2, 0], count: 22, life: 9, size: [0.45 * size, 3.6 * size], type: P.SMOKE, spread: 0.2, alpha: 0.28 });
  if (light) {
    S.light(x, z, light * size, 0xff7a22, 0.9, 0.7);
    S.point(x, gy + 1.0, z, light * 1.4 * size, 0xff6a1c, 2.4 * size, 1);
  }
}

export { orbit, riverDist, palette, flyAnim };

// ── travelling objects (carts, boats, cars, trains) ───────────────────────
// build(mb, lod) draws one vehicle facing +x with its wheels at y = 0.
// opts: path id, count, speed (m/s) or start/gap, lateral offset
// items: [[pathId, startDistance, speedOrPhase, lateral], ...] puts one vehicle type
// on many routes in a single draw.
export function fleet(S, name, build, { path, count = 1, speed = 2, start = null, gap = null, lateral = 0, spread = 0, scale = 1, signal = false, phase = 0, ranges = [[0, 0, 260, 320], [260, 320, 1e7, 1e7 + 1]], cast = true, refl = true, side = null, items = null } = {}) {
  const r = S.rand;
  if (items) count = items.length;
  if (!count) return;
  const len = items ? 0 : S.paths.length(path);
  const iPath = new Float32Array(count * 4);
  const iVar = new Float32Array(count * 4);
  const pb = new THREE.Box3();
  for (let i = 0; i < count; i++) {
    if (items) {
      const [p, s, v, lat = 0] = items[i];
      iPath.set([p, s, v, lat], i * 4);
      pb.union(S.paths.paths[p].box);
    } else {
      const s = start !== null ? start + i * (gap ?? len / count) : ((i + r.range(0.15, 0.85)) / count) * len;
      iPath.set([path, s, signal ? phase : speed, lateral + r.range(-spread, spread)], i * 4);
    }
    iVar.set([scale, signal ? 1 : 0, r(), r()], i * 4);
  }
  if (!items) pb.copy(S.paths.paths[path].box);
  ranges.forEach((range, l) => {
    const mb = new MB(4096);
    build(mb, l);
    const uLod = { value: new THREE.Vector4(...range) };
    for (const b of mb.bufs.values()) {
      if (!b.ni) continue;
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(b.pos.slice(0, b.n * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(b.nrm.slice(0, b.n * 4), 4, true));
      g.setAttribute('uv', new THREE.BufferAttribute(b.uv.slice(0, b.n * 2), 2));
      g.setAttribute('aColor', new THREE.BufferAttribute(b.col.slice(0, b.n * 4), 4, true));
      g.setAttribute('aMat', new THREE.BufferAttribute(b.mat.slice(0, b.n * 4), 4, false));
      g.setIndex(new THREE.BufferAttribute(b.n < 65535 ? new Uint16Array(b.idx.subarray(0, b.ni)) : b.idx.slice(0, b.ni), 1));
      g.setAttribute('iPath', new THREE.InstancedBufferAttribute(iPath, 4));
      g.setAttribute('iVar', new THREE.InstancedBufferAttribute(iVar, 4));
      g.instanceCount = count;
      const reach = Math.max(b.max[0], -b.min[0], b.max[2], -b.min[2], b.max[1]) * scale + Math.abs(lateral) + spread + 4;
      const box = pb.clone().expandByScalar(reach);
      g.boundingBox = box;
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const mat = archMaterial(S.i, b.fam, 'pathed', { key: `${name}-${l}`, pathTex: { value: S.paths.tex }, lodRange: uLod, camLocal: S.camLocal, ...(side !== null ? { side } : {}) });
      const mesh = new THREE.Mesh(g, mat);
      S.add(mesh, { box, min: range[0], max: range[3], cast: cast && l === 0, refl: refl && l === 0, bake: false });
    }
  });
}

// ── scenery that moves by itself: a small mesh group posed from time ──────
export function mover(S, build, pose, { cast = true, radius = 12, at = [0, 0, 0], far = 1500 } = {}) {
  const group = new THREE.Group();
  group.matrixAutoUpdate = true;
  S.group.add(group);
  const mb = new MB(2048);
  build(mb);
  const box = new THREE.Box3(new THREE.Vector3(at[0] - radius, at[1] - radius, at[2] - radius), new THREE.Vector3(at[0] + radius, at[1] + radius, at[2] + radius));
  for (const mesh of mb.build(S.mats, group)) S.add(mesh, { box, cast, refl: false, bake: false, max: far });
  S.animate((t) => pose(group, t));
  return group;
}

// bounding helper for placing many people: stand a creature at each spot
export function stand(creatures, spots, yawJitter = 0.6) {
  let k = 0;
  for (const [x, z, yaw, y, scale] of spots) {
    const c = creatures[k++ % creatures.length];
    c.place(x, z, yaw ?? null, scale ?? 1, y ?? null);
  }
}


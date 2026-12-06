// Places and moves every person, animal, bird, fish and vehicle. All motion is a pure
// function of time. Standing figures are static instances animated in the vertex shader;
// travellers are written into dynamic instance buffers each frame.
import * as THREE from 'three';
import { personGeometry } from './models/people.js';
import { animalGeometry, animalRig, SPECIES, birdGeometry, birdRig, birdPose, BIRDS, fishGeometry } from './models/animals.js';
import { VEHICLES, WHEELS, SIMPLE_LOD } from './models/vehicles.js';
import { rigMaterial } from '../render/rig.js';
import { propMaterial } from '../render/props.js';
import { fadeRange } from './instances.js';
import { catmull, rng, TAU, lerp, clamp } from '../lib/math.js';

export const ACT = {
  idle: 0, walk: 1, run: 2, sit: 3, work: 4, wave: 5, photo: 6, paddle: 7, net: 8, climb: 9, surf: 10, volley: 11, lie: 12, crosslegged: 13, kite: 14, cycle: 15, carry: 16,
};
export const AACT = { idle: 0, walk: 1, run: 2, graze: 3, lie: 4, drink: 5, swim: 6 };
export const BACT = { flap: 0, soar: 1, perch: 2, waddle: 3 };

const TOPS = [[0.62, 0.05, 0.03], [0.02, 0.12, 0.42], [0.78, 0.76, 0.7], [0.78, 0.48, 0.02], [0.03, 0.25, 0.12], [0.1, 0.1, 0.12], [0.55, 0.12, 0.2], [0.05, 0.3, 0.34], [0.8, 0.22, 0.02], [0.35, 0.36, 0.4], [0.25, 0.04, 0.28], [0.5, 0.62, 0.75]];
export const SARIS = [[0.75, 0.02, 0.12], [0.85, 0.25, 0.005], [0.9, 0.55, 0.01], [0.02, 0.3, 0.16], [0.02, 0.12, 0.55], [0.55, 0.01, 0.35], [0.02, 0.38, 0.4], [0.7, 0.03, 0.02]];
const ROBES = [[0.75, 0.73, 0.66], [0.06, 0.1, 0.2], [0.28, 0.2, 0.12], [0.1, 0.1, 0.1], [0.4, 0.45, 0.55], [0.55, 0.5, 0.4], [0.18, 0.24, 0.2]];
const KURTAS = [[0.72, 0.68, 0.58], [0.6, 0.55, 0.42], [0.45, 0.2, 0.05], [0.06, 0.16, 0.3], [0.7, 0.3, 0.02], [0.12, 0.2, 0.1], [0.35, 0.05, 0.06], [0.5, 0.5, 0.52]];

// a route over the ground: Catmull-Rom through control points, resampled evenly
export class Path {
  constructor(ctx, pts, { closed = true, y = null, step = 0.5, smooth = true, lift = 0 } = {}) {
    this.closed = closed;
    const P = pts.map((p) => (p.length > 2 ? p : [p[0], null, p[1]]));
    const raw = [];
    const n = P.length;
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const p0 = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
      const len = Math.hypot(p2[0] - p1[0], p2[2] - p1[2]);
      const m = Math.max(2, Math.ceil(len / 1.0));
      for (let k = 0; k < m; k++) {
        const t = k / m;
        const x = smooth ? catmull(p0[0], p1[0], p2[0], p3[0], t) : lerp(p1[0], p2[0], t);
        const z = smooth ? catmull(p0[2], p1[2], p2[2], p3[2], t) : lerp(p1[2], p2[2], t);
        const py = p1[1] === null ? null : smooth ? catmull(p0[1], p1[1], p2[1], p3[1], t) : lerp(p1[1], p2[1], t);
        raw.push([x, py, z]);
      }
    }
    raw.push(closed ? raw[0] : [P[n - 1][0], P[n - 1][1], P[n - 1][2]]);
    const acc = [0];
    for (let i = 1; i < raw.length; i++) acc.push(acc[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][2] - raw[i - 1][2], (raw[i][1] ?? 0) - (raw[i - 1][1] ?? 0)));
    this.length = acc[acc.length - 1];
    const count = Math.max(2, Math.ceil(this.length / step) + 1);
    this.step = this.length / (count - 1);
    this.n = count;
    const d = (this.data = new Float32Array(count * 6));   // x y z hx hz pitch
    let seg = 0;
    for (let i = 0; i < count; i++) {
      const s = i * this.step;
      while (seg < raw.length - 2 && acc[seg + 1] < s) seg++;
      const f = clamp((s - acc[seg]) / Math.max(1e-6, acc[seg + 1] - acc[seg]), 0, 1);
      const a = raw[seg], b = raw[seg + 1];
      const x = lerp(a[0], b[0], f), z = lerp(a[2], b[2], f);
      let py = a[1] === null ? null : lerp(a[1], b[1], f);
      if (py === null) py = typeof y === 'number' ? y : typeof y === 'function' ? y(x, z) : ctx.h(x, z);
      d[i * 6] = x;
      d[i * 6 + 1] = py + lift;
      d[i * 6 + 2] = z;
    }
    for (let i = 0; i < count; i++) {
      let a = i - 3, b = i + 3;
      if (closed) { a = (a + count - 1) % (count - 1); b %= count - 1; } else { a = Math.max(0, a); b = Math.min(count - 1, b); }
      const dx = d[b * 6] - d[a * 6], dz = d[b * 6 + 2] - d[a * 6 + 2], l = Math.hypot(dx, dz) || 1;
      d[i * 6 + 3] = dx / l;
      d[i * 6 + 4] = dz / l;
      d[i * 6 + 5] = Math.atan2(d[b * 6 + 1] - d[a * 6 + 1], l);
    }
  }

  // s in metres; open paths are walked there and back
  at(s, out, lateral = 0) {
    const L = this.length;
    let dir = 1;
    if (this.closed) s = ((s % L) + L) % L;
    else {
      s = ((s % (2 * L)) + 2 * L) % (2 * L);
      if (s > L) { s = 2 * L - s; dir = -1; }
    }
    const f = s / this.step;
    let i = Math.floor(f);
    if (i >= this.n - 1) i = this.n - 2;
    const t = f - i;
    const d = this.data, a = i * 6, b = a + 6;
    const hx = lerp(d[a + 3], d[b + 3], t) * dir, hz = lerp(d[a + 4], d[b + 4], t) * dir;
    out.x = lerp(d[a], d[b], t) - hz * lateral;
    out.y = lerp(d[a + 1], d[b + 1], t);
    out.z = lerp(d[a + 2], d[b + 2], t) + hx * lateral;
    out.hx = hx;
    out.hz = hz;
    out.pitch = lerp(d[a + 5], d[b + 5], t) * dir;
    out.yaw = Math.atan2(-hz, hx);
    return out;
  }
}

export class Life {
  constructor(world) {
    this.world = world;
    this.movers = [];
    this.need = new Map();      // dynamic set name -> instance count
    this.r = rng(8181);
    this.o = {};
    this.persons = 0;
    this.animals = 0;
    this.vehicles = 0;
  }

  // ---- set definitions -------------------------------------------------------
  // geometry and materials are shared between the static and dynamic sets of a kind
  levels(category, kind) {
    this.cache = this.cache || new Map();
    const key = `${category}:${kind}`;
    if (!this.cache.has(key)) this.cache.set(key, this.makeLevels(category, kind));
    return this.cache.get(key).map((l) => ({ ...l }));
  }

  makeLevels(category, kind) {
    if (category === 'p') {
      return [[0, 36, 48, 0b0011], [36, 150, 96, 0b0110], [150, 1500, 320, 0]].map(([near, far, cell, shadow], i) => ({
        geometry: personGeometry(kind, i), material: rigMaterial('human', fadeRange(near, far)), near, far, cell, shadow, size: 2,
      }));
    }
    if (category === 'a') {
      const rigDef = animalRig(kind);
      const extra = () => ({
        uPiv: { value: rigDef.pivots.map((p) => new THREE.Vector3(...p)) },
        uGait: { value: new THREE.Vector4(...rigDef.gait) },
        uStyle: { value: new THREE.Vector4(...rigDef.style) },
      });
      const R = rigDef.radius;
      const near = [0, 22 + R * 16, 80 + R * 70, 700 + R * 420];
      return [0, 1, 2].map((i) => ({
        geometry: animalGeometry(kind, i), material: rigMaterial('quad', fadeRange(near[i], near[i + 1]), extra()), near: near[i], far: near[i + 1],
        cell: [48, 128, 400][i], shadow: [0b0011, 0b0110, 0b0100][i], size: R * 2.4,
      }));
    }
    if (category === 'b') {
      const b = BIRDS[kind];
      const cut = 25 + b.span * 22;
      const far = 260 + b.span * 420;
      return [[0, cut, 48, 0b0001], [cut, far, 160, 0b0010]].map(([near, f, cell, shadow], i) => ({
        geometry: birdGeometry(kind, i), material: rigMaterial('bird', fadeRange(near, f), { uBird: { value: new THREE.Vector4(...birdRig(kind)) }, uBirdPose: { value: new THREE.Vector4(...birdPose(kind)) } }), near, far: f, cell, shadow, size: b.span,
      }));
    }
    if (category === 'f') {
      const params = kind === 'turtle' ? [0, 0, 1.5, 1] : kind === 'jelly' ? [0, 0, 1.9, 2] : [5.5, 0.12, 7.0, 0];
      return [{ geometry: fishGeometry(kind, 0), material: rigMaterial('fish', fadeRange(0, 420), { uFish: { value: new THREE.Vector4(...params) } }), near: 0, far: 420, cell: 80, shadow: 0, size: 3 }];
    }
    // vehicles
    const wheels = WHEELS[kind] || null;
    const boat = ['felucca', 'fishing', 'trawler', 'ferry', 'sailboat', 'raft', 'rowboat', 'cablecar', 'bullet_head', 'bullet_car', 'metro', 'tractor', 'trailer'].includes(kind);
    const mk = (near, far) => propMaterial({ instanced: true, lod: fadeRange(near, far), wheels, side: THREE.DoubleSide });
    if (kind === 'bullet_head' || kind === 'bullet_car') {
      return [[0, 220, 128, 0b0111], [220, 1e9, 640, 0b1100]].map(([near, far, cell, shadow], i) => ({ geometry: VEHICLES[kind](i), material: mk(near, far), near, far, cell, shadow, size: 15 }));
    }
    if (SIMPLE_LOD.has(kind)) {
      const far = boat ? 1e9 : 900;
      return [{ geometry: VEHICLES[kind](0), material: mk(0, far), near: 0, far, cell: 160, shadow: 0b0111, size: 15 }];
    }
    return [[0, 90, 64, 0b0011], [90, 420, 128, 0b0110], [420, 2200, 400, 0b0100]].map(([near, far, cell, shadow], i) => ({
      geometry: VEHICLES[kind](i), material: mk(near, far), near, far, cell, shadow, size: 7,
    }));
  }

  staticSet(category, kind) {
    const name = `${category}:${kind}`;
    if (!this.world.sets.has(name)) this.world.defineSet(name, this.levels(category, kind));
    return name;
  }

  // ---- standing figures ------------------------------------------------------
  defaultTint(kind) {
    if (kind === 'shuka') return this.r.pick([[0.5, 0.012, 0.008], [0.5, 0.012, 0.008], [0.5, 0.012, 0.008], [0.38, 0.008, 0.012], [0.55, 0.05, 0.008], [0.5, 0.012, 0.008], [0.03, 0.05, 0.3], [0.22, 0.015, 0.14]]);
    if (kind === 'sari' || kind === 'sariveil') return this.r.pick(SARIS);
    if (kind === 'kurta') return this.r.pick(KURTAS);
    if (kind === 'robe') return this.r.pick(ROBES);
    if (kind === 'kimono') return this.r.pick([[0.04, 0.06, 0.2], [0.28, 0.02, 0.05], [0.12, 0.04, 0.16], [0.5, 0.24, 0.3], [0.05, 0.14, 0.12], [0.6, 0.55, 0.45], [0.02, 0.02, 0.025]]);
    if (kind === 'farmer') return this.r.pick([[0.03, 0.06, 0.16], [0.09, 0.1, 0.12], [0.16, 0.12, 0.07], [0.05, 0.1, 0.09], [0.3, 0.27, 0.2], [0.18, 0.05, 0.04]]);
    return this.r.pick(TOPS);
  }

  // beachgoers come in two builds
  variant(kind) {
    if (kind === 'beach' && this.r() < 0.5) return 'beachm';
    if (kind === 'sari' && this.r() < 0.4) return 'sariveil';
    return kind;
  }

  person(ctx, kind, x, y, z, yaw = 0, { act = ACT.idle, tint = null, scale = null, phase = null } = {}) {
    kind = this.variant(kind);
    const set = this.staticSet('p', kind);
    const s = scale ?? this.r.range(0.93, 1.06);
    ctx.add(set, x, y, z, yaw, s, tint || this.defaultTint(kind), act * 16 + (phase ?? this.r.range(0, TAU)), ctx.i + this.r() * 0.999);
    this.persons++;
  }

  animal(ctx, species, x, y, z, yaw = 0, { act = AACT.idle, tint = null, scale = 1 } = {}) {
    const set = this.staticSet('a', species);
    const k = 0.9 + this.r() * 0.2;
    ctx.add(set, x, y, z, yaw, scale * this.r.range(0.95, 1.05), tint || [k, k, k], act * 16 + this.r.range(0, TAU), ctx.i + this.r() * 0.999);
    this.animals++;
  }

  bird(ctx, kind, x, y, z, yaw = 0, { act = BACT.perch, scale = 1 } = {}) {
    const set = this.staticSet('b', kind);
    ctx.add(set, x, y, z, yaw, scale, null, act * 16 + this.r.range(0, TAU), this.r());
    this.animals++;
  }

  // parked or moored
  vehicle(ctx, kind, x, y, z, yaw = 0, { tint = null, scale = 1 } = {}) {
    const set = this.staticSet('v', kind);
    ctx.add(set, x, y, z, yaw, scale, tint || [0.7, 0.7, 0.7], 0, this.r());
    this.vehicles++;
  }

  // ---- movers ------------------------------------------------------------------
  count(name, n = 1) {
    this.need.set(name, (this.need.get(name) || 0) + n);
    return name;
  }

  // travel along a path. For people kind is a person variant; set category 'a' for animals
  walk(ctx, kind, path, { category = 'p', speed = 1.3, offset = null, lane = 0, act = null, tint = null, scale = null, yOff = 0, stride = null, bob = 0 } = {}) {
    if (category === 'p') kind = this.variant(kind);
    const name = this.count(`${category}:${kind}`);
    const s = scale ?? (category === 'p' ? this.r.range(0.93, 1.06) : this.r.range(0.94, 1.06));
    const a = act ?? (category === 'p' ? (speed > 2.4 ? ACT.run : ACT.walk) : speed > 3 ? AACT.run : AACT.walk);
    if (category === 'p') this.persons++; else this.animals++;
    const k = 0.9 + this.r() * 0.2;
    // radians of gait per metre travelled
    const leg = category === 'p' ? 0.85 : SPECIES[kind].d.legTop;
    const perM = stride ?? (category === 'p' ? (a === ACT.run ? 2.4 : 4.1) : (a === AACT.run ? 1.9 : 3.1) / Math.max(0.25, leg));
    this.movers.push({
      type: 0, ctx, name, path, speed, s0: offset ?? this.r() * path.length * 2, lane, act: a, scale: s, yOff, perM,
      tint: tint || (category === 'p' ? this.defaultTint(kind) : [k, k, k]), seed: ctx.i + this.r() * 0.999,
    });
  }

  // vehicle on a path; 'wheel' animation uses distance travelled
  drive(ctx, kind, path, { speed = 8, offset = null, lane = 0, tint = null, scale = 1, yOff = 0, boat = null, riders = null, bob = 0 } = {}) {
    const name = this.count(`v:${kind}`);
    this.vehicles++;
    const m = { type: 1, ctx, name, path, speed, s0: offset ?? this.r() * path.length, lane, scale, yOff, tint: tint || [0.7, 0.7, 0.7], seed: this.r(), bob, riders: null };
    if (riders) {
      m.riders = riders.map((q) => {
        const set = this.count(`p:${q.kind}`);
        this.persons++;
        return { name: set, x: q.x, y: q.y, z: q.z, yaw: q.yaw || 0, act: q.act ?? ACT.sit, tint: q.tint || this.defaultTint(q.kind), seed: ctx.i + this.r() * 0.999, phase: this.r() * TAU, scale: q.scale || 1 };
      });
    }
    this.movers.push(m);
    return m;
  }

  // arbitrary motion: pose(t, out) writes x, y, z, yaw (wedge local) and optionally phase
  custom(ctx, category, kind, pose, { act = 0, tint = null, scale = 1, seed = null, count = true } = {}) {
    if (category === 'p') kind = this.variant(kind);
    const name = this.count(`${category}:${kind}`);
    if (category === 'p') this.persons++; else if (category === 'v') this.vehicles++; else this.animals++;
    const k = 0.9 + this.r() * 0.2;
    this.movers.push({
      type: 2, ctx, name, pose, act, scale, tint: tint || (category === 'p' ? this.defaultTint(kind) : category === 'v' ? [0.7, 0.7, 0.7] : [k, k, k]),
      seed: seed ?? (category === 'p' ? ctx.i + this.r() * 0.999 : this.r()), phase: this.r() * TAU, veh: category === 'v',
    });
  }

  finalize() {
    const world = this.world;
    for (const [name, n] of this.need) {
      const [category, kind] = name.split(':');
      world.defineDynamic(name, this.levels(category, kind), n);
    }
    const sets = new Map([...this.need.keys()].map((k) => [k, world.dynamics.get(k)]));
    const o = {};
    world.updaters.push((t, camera, offset) => {
      for (const s of sets.values()) s.begin();
      const cam = camera.position;
      const push = (ctx, name, x, y, z, yaw, scale, seed, tint, w) => {
        const X = ctx.X(x, z), Z = ctx.Z(x, z);
        const dist = Math.hypot(cam.x - X - ctx.dir.x * offset, cam.y - y, cam.z - Z - ctx.dir.z * offset);
        sets.get(name).push(dist, X, y, Z, yaw + ctx.rot, scale, scale, scale, seed, tint[0], tint[1], tint[2], w);
      };
      for (const m of this.movers) {
        if (m.type === 0) {
          const s = m.s0 + m.speed * t;
          m.path.at(s, o, m.lane);
          const ph = (s * m.perM) % TAU;
          push(m.ctx, m.name, o.x, o.y + m.yOff, o.z, o.yaw, m.scale, m.seed, m.tint, m.act * 16 + (ph < 0 ? ph + TAU : ph));
        } else if (m.type === 1) {
          const s = m.s0 + m.speed * t;
          m.path.at(s, o, m.lane);
          const y = o.y + m.yOff + (m.bob ? Math.sin(t * 1.7 + m.seed * 9) * m.bob : 0);
          push(m.ctx, m.name, o.x, y, o.z, o.yaw, m.scale, m.seed, m.tint, s);
          if (m.riders) {
            const c = Math.cos(o.yaw), sn = Math.sin(o.yaw);
            for (const q of m.riders) {
              const x = o.x + c * q.x + sn * q.z, z = o.z - sn * q.x + c * q.z;
              push(m.ctx, q.name, x, y + q.y, z, o.yaw + q.yaw, q.scale, q.seed, q.tint, q.act * 16 + q.phase);
            }
          }
        } else {
          o.phase = null;
          o.act = null;
          o.hidden = false;
          m.pose(t, o);
          if (o.hidden) continue;
          const act = o.act ?? m.act;
          push(m.ctx, m.name, o.x, o.y, o.z, o.yaw, m.scale, m.seed, m.tint, m.veh ? o.phase ?? 0 : act * 16 + (o.phase ?? m.phase));
        }
      }
      for (const s of sets.values()) s.end();
    });
  }
}

// ---------------------------------------------------------------------------------------------
// ENTITIES: box rigs posed by animation functions, voxel physics, A* pathfinding and the
// entity manager. The simulation runs at 20 ticks per second; rendering interpolates.
// ---------------------------------------------------------------------------------------------
const TICK = 1 / 20;
const RIGS = {};
const SPECIES = {};

// part(name, parent, pivot, boxes); box = [cx,cy,cz, sx,sy,sz, material, flagsExtra]
function makeRig(mats, parts, anim, opts = {}) {
  const list = parts.map(([name, parent, at, boxes]) => ({ name, parent, at, boxes: boxes || [] }));
  const index = {}; list.forEach((p, i) => { index[p.name] = i; });
  for (const p of list) p.pi = p.parent === null ? -1 : index[p.parent];
  const colour = (m) => { const c = PH.hexRGB(m); return [c[0] / 255, c[1] / 255, c[2] / 255]; };
  const mm = {};
  for (const k in mats) { const [a, b, pat, flags] = mats[k]; mm[k] = { a: colour(a), b: colour(b || a), pat: pat === undefined ? 0 : pat, flags: flags || 0, hexA: a, hexB: b || a }; }
  return Object.assign({ parts: list, index, mats: mm, anim }, opts);
}

const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _s = new THREE.Matrix4(), _t = new THREE.Matrix4(), _e = new THREE.Euler();
const MATRIX_POOL = Array.from({ length: 96 }, () => new THREE.Matrix4());
const FUR_SHELLS = { n: 0 };

// draw a rig into the box batch. root is the entity's world matrix, pose maps part -> transforms
function drawRig(batch, rig, root, pose, light, o = {}) {
  const mats = MATRIX_POOL;
  for (let i = 0; i < rig.parts.length; i++) {
    const p = rig.parts[i], q = pose[p.name];
    const m = mats[i];
    m.copy(p.pi < 0 ? root : mats[p.pi]);
    _t.makeTranslation(p.at[0] + (q && q.x || 0), p.at[1] + (q && q.y || 0), p.at[2] + (q && q.z || 0));
    m.multiply(_t);
    if (q && (q.rx || q.ry || q.rz)) { _e.set(q.rx || 0, q.ry || 0, q.rz || 0, 'YXZ'); _r.makeRotationFromEuler(_e); m.multiply(_r); }
    if (q && q.s !== undefined) { _s.makeScale(q.s, q.sy === undefined ? q.s : q.sy, q.s); m.multiply(_s); }
    if (q && q.hide) continue;
    for (let bi = 0; bi < p.boxes.length; bi++) {
      const b = p.boxes[bi];
      let mat = rig.mats[b[6]];
      if (o.recolor && o.recolor[b[6]]) mat = o.recolor[b[6]];
      const flags = mat.flags | (b[7] || 0);
      _m.copy(m); _t.makeTranslation(b[0], b[1], b[2]); _m.multiply(_t); _s.makeScale(b[3], b[4], b[5]); _m.multiply(_s);
      const size = [b[3] * (o.scale || 1), b[4] * (o.scale || 1), b[5] * (o.scale || 1)];
      batch.push(_m, size, mat.a, mat.b, mat.pat, flags, light, ((i * 7 + bi * 13) % 97) / 97 + (o.seed || 0), mat.tex || null, o.flash || 0, o.dissolve || 0, 0);
      if ((flags & BF.fur) && o.fur) {
        for (let k = 1; k <= 2; k++) {
          const g = 0.022 * k;
          _m.copy(m); _t.makeTranslation(b[0], b[1], b[2]); _m.multiply(_t); _s.makeScale(b[3] + g * 2, b[4] + g * 2, b[5] + g * 2); _m.multiply(_s);
          batch.push(_m, size, mat.a, mat.b, mat.pat, flags, light, ((i * 7 + bi * 13) % 97) / 97 + (o.seed || 0), null, o.flash || 0, o.dissolve || 0, 0);
          batch.data[(batch.n - 1) * BOX_STRIDE + 34] = k;
        }
      }
    }
  }
}

// ---- generic animations ------------------------------------------------------------------------
const ANIM = {
  quadruped(e, p, t) {
    const w = e.anim.walk, a = Math.min(1, e.anim.speed * 0.45);
    p.legFL = { rx: Math.sin(w) * 0.7 * a }; p.legBR = { rx: Math.sin(w) * 0.7 * a };
    p.legFR = { rx: Math.sin(w + Math.PI) * 0.7 * a }; p.legBL = { rx: Math.sin(w + Math.PI) * 0.7 * a };
    const idle = Math.sin(t * 1.7 + e.id);
    p.body = { y: Math.abs(Math.sin(w)) * 0.045 * a + idle * 0.006 };
    const graze = e.anim.graze || 0;
    p.head = { rx: e.headPitch + graze * 0.9 + idle * 0.03, ry: e.headYaw, y: -graze * 0.22, z: graze * 0.06 };
    p.tail = { ry: Math.sin(t * 3.1 + e.id * 2) * 0.35, rx: Math.sin(w * 0.5) * 0.15 * a };
    p.earL = { rz: Math.max(0, Math.sin(t * 2.3 + e.id)) ** 12 * 0.5 }; p.earR = { rz: -(Math.max(0, Math.sin(t * 2.9 + e.id * 3)) ** 12) * 0.5 };
    if (e.anim.attack > 0) { const k = Math.sin(e.anim.attack * Math.PI); p.head.rx -= k * 0.5; p.body.z = k * 0.22; p.body.rx = k * 0.12; }
    if (e.sitting) { p.body = { y: -0.12, rx: -0.45 }; p.legBL = { rx: -1.4 }; p.legBR = { rx: -1.4 }; p.legFL = { rx: 0.45 }; p.legFR = { rx: 0.45 }; p.head.rx += 0.4; }
    if (e.anim.rear) { const k = e.anim.rear; p.body = { rx: -0.75 * k, y: 0.3 * k }; p.legFL = { rx: -1.2 * k + Math.sin(t * 9) * 0.4 * k }; p.legFR = { rx: -1.2 * k - Math.sin(t * 9) * 0.4 * k }; p.legBL = { rx: 0.65 * k }; p.legBR = { rx: 0.65 * k }; }
  },
  biped(e, p, t) {
    const w = e.anim.walk, a = Math.min(1, e.anim.speed * 0.42);
    p.legL = { rx: Math.sin(w) * 0.75 * a }; p.legR = { rx: -Math.sin(w) * 0.75 * a };
    const idle = Math.sin(t * 1.9 + e.id);
    p.armL = { rx: -Math.sin(w) * 0.6 * a + idle * 0.04, rz: -0.07 - idle * 0.02 };
    p.armR = { rx: Math.sin(w) * 0.6 * a - idle * 0.04, rz: 0.07 + idle * 0.02 };
    p.torso = { y: Math.abs(Math.sin(w)) * 0.05 * a, ry: Math.sin(w) * 0.09 * a, rx: a * 0.08 };
    p.head = { rx: e.headPitch + idle * 0.025, ry: e.headYaw };
    if (e.anim.attack > 0) { const k = Math.sin(e.anim.attack * Math.PI); p.armR = { rx: -2.1 * k - 0.1, rz: 0.1 }; p.torso.ry = -0.35 * k; p.torso.rx += 0.15 * k; }
    if (e.anim.aim) { p.armR = { rx: -1.52 + e.headPitch, ry: -0.05 + e.headYaw }; p.armL = { rx: -1.4 + e.headPitch, ry: 0.55 + e.headYaw }; }
    if (e.anim.wave > 0) { p.armR = { rx: -2.7, rz: 0.3 + Math.sin(t * 11) * 0.38 }; }
    if (e.anim.work > 0) {
      const k = (t * (e.anim.workRate || 1.6) + e.id * 0.37) % 1, sw = k < 0.65 ? -2.2 * (k / 0.65) : -2.2 + 2.0 * ((k - 0.65) / 0.35);
      p.armR = { rx: sw - 0.2, rz: 0.05 }; p.torso.rx = 0.22 + (k > 0.65 ? 0.14 : 0); p.head.rx = 0.35;
      if (e.anim.workType === 'cast') { p.armR = { rx: -1.15 + Math.sin(t * 0.9 + e.id) * 0.08 }; p.armL = { rx: -0.8, ry: 0.3 }; p.torso.rx = 0.05; p.head.rx = 0.2; }
      if (e.anim.workType === 'weave') { p.armR = { rx: -1.3 + Math.sin(t * 6) * 0.25, ry: -0.2 }; p.armL = { rx: -1.3 - Math.sin(t * 6) * 0.25, ry: 0.2 }; p.torso.rx = 0.12; }
      if (e.anim.workType === 'read') { p.armR = { rx: -1.05, ry: -0.25 }; p.armL = { rx: -1.05, ry: 0.25 }; p.head.rx = 0.45 + Math.sin(t * 0.8) * 0.06; p.torso.rx = 0.05; }
    }
    if (e.sleeping) { p.legL = {}; p.legR = {}; p.armL = { rz: -0.05 }; p.armR = { rz: 0.05 }; p.torso = {}; p.head = {}; }
    if (e.sitting) { p.legL = { rx: -1.5 }; p.legR = { rx: -1.5 }; p.torso.y = -0.4; }
  },
  bird(e, p, t) {
    const w = e.anim.walk, a = Math.min(1, e.anim.speed * 0.6);
    p.legL = { rx: Math.sin(w * 1.4) * 0.8 * a }; p.legR = { rx: -Math.sin(w * 1.4) * 0.8 * a };
    const flap = e.flying || !e.onGround ? Math.sin(t * 22 + e.id) * 1.15 : Math.max(0, Math.sin(t * 1.1 + e.id)) ** 20 * 0.8;
    p.wingL = { rz: -flap - 0.05 }; p.wingR = { rz: flap + 0.05 };
    const peck = e.anim.graze || 0;
    p.head = { rx: e.headPitch + peck * (0.8 + Math.sin(t * 14) * 0.3), ry: e.headYaw, y: -peck * 0.14, z: Math.sin(w * 2.8) * 0.025 * a + peck * 0.1 };
    p.tail = { rx: Math.sin(t * 2 + e.id) * 0.1 };
    p.body = { y: Math.abs(Math.sin(w * 1.4)) * 0.02 * a };
  },
  fish(e, p, t) {
    const s = Math.sin(t * (6 + e.anim.speed * 3) + e.id * 1.7);
    p.body = { ry: s * 0.12, y: Math.sin(t * 1.3 + e.id) * 0.03 };
    p.tail = { ry: -s * 0.6 }; p.finL = { rz: Math.sin(t * 5 + e.id) * 0.4 }; p.finR = { rz: -Math.sin(t * 5 + e.id) * 0.4 };
    if (!e.inWater) p.body = { rz: 1.4 + s * 0.4 };
  },
  squid(e, p, t) {
    const k = Math.sin(t * 2.4 + e.id);
    for (let i = 0; i < 8; i++) p['arm' + i] = { rx: Math.cos(i * 0.785) * (0.25 + k * 0.28), rz: -Math.sin(i * 0.785) * (0.25 + k * 0.28) };
    p.body = { s: 1 - k * 0.04, sy: 1 + k * 0.07 };
  },
  crawler(e, p, t) {
    const w = e.anim.walk;
    for (let i = 0; i < 12; i++) {
      const s = i % 2 ? 1 : -1, seg = Math.floor(i / 2);
      p['leg' + i] = { rz: s * Math.max(0, Math.sin(w * 2.2 + seg * 1.1 + (i % 2) * Math.PI)) * 0.5, ry: Math.sin(w * 2.2 + seg * 1.1 + (i % 2) * Math.PI) * 0.4 };
    }
    for (let i = 1; i < 8; i++) p['seg' + i] = { ry: Math.sin(w * 1.1 - i * 0.85 + t * 0.4) * 0.2 * (0.4 + Math.min(1, e.anim.speed)), y: Math.sin(t * 3 + i) * 0.008 };
    p.head = { ry: e.headYaw * 0.6, rx: e.headPitch };
    p.fangL = { ry: -0.15 - e.anim.attack * 0.7 + Math.sin(t * 7) * 0.08 }; p.fangR = { ry: 0.15 + e.anim.attack * 0.7 - Math.sin(t * 7) * 0.08 };
  },
  floater(e, p, t) {
    p.body = { y: Math.sin(t * 2.2 + e.id) * 0.1, ry: Math.sin(t * 0.7 + e.id) * 0.2 };
    p.head = { ry: e.headYaw, rx: e.headPitch };
    for (let i = 0; i < 8; i++) if (p) p['orb' + i] = { ry: t * (1.4 + (i % 3) * 0.5) + i * 0.785, y: Math.sin(t * 3 + i * 2) * 0.08 };
    p.armL = { rx: -0.2 + Math.sin(t * 1.6) * 0.2 - e.anim.attack * 1.6, rz: -0.25 }; p.armR = { rx: -0.2 - Math.sin(t * 1.6) * 0.2 - e.anim.attack * 1.6, rz: 0.25 };
  },
  flutter(e, p, t) {
    const f = Math.sin(t * 19 + e.id * 3) * 1.1;
    p.wingL = { rz: f }; p.wingR = { rz: -f }; p.body = { y: Math.sin(t * 6 + e.id) * 0.03 };
  },
  hopper(e, p, t) {
    const air = e.onGround ? 0 : 1;
    p.body = { rx: air ? -0.25 : 0, y: e.onGround ? Math.sin(t * 2 + e.id) * 0.006 : 0 };
    p.legBL = { rx: air ? 0.9 : -0.1 }; p.legBR = { rx: air ? 0.9 : -0.1 }; p.legFL = { rx: air ? -0.8 : 0 }; p.legFR = { rx: air ? -0.8 : 0 };
    p.head = { rx: e.headPitch, ry: e.headYaw };
    p.earL = { rx: air ? -0.5 : Math.sin(t * 1.3 + e.id) * 0.08, rz: 0.08 }; p.earR = { rx: air ? -0.5 : -Math.sin(t * 1.7 + e.id) * 0.08, rz: -0.08 };
    p.throat = { s: 1 + Math.max(0, Math.sin(t * 5 + e.id)) * 0.25 };
  },
};

// ---- A* over the voxel grid: walking, jumping, dropping, swimming, ladders and doors ------------
const PATH = {
  passable(world, x, y, z, canDoor) {
    const v = world.get(x, y, z);
    if (!v) return 1;
    const id = v & 1023, B = PH.BLOCKS[id];
    if (id === PH.ID.lava || id === PH.ID.fire || id === PH.ID.cactus || id === PH.ID.powder_keg) return 0;
    if (B.orient === 'door') return canDoor || (v >> 10) & 8 ? 3 : 0;
    if (id === PH.ID.water) return 2;
    if (B.climb) return 4;
    if (!B.solid) return 1;
    return 0;
  },
  // cost multiplier for standing at feet position (x,y,z), 0 if not standable
  node(world, x, y, z, tall, canDoor, canSwim) {
    const a = this.passable(world, x, y, z, canDoor);
    if (!a) return 0;
    if (tall > 1) for (let k = 1; k < tall; k++) if (!this.passable(world, x, y + k, z, canDoor)) return 0;
    if (a === 4) return 1.5;
    if (a === 2) return canSwim === false ? 0 : 2.6;
    const below = world.get(x, y - 1, z), bid = below & 1023, B = PH.BLOCKS[bid];
    if (bid === PH.ID.lava || bid === PH.ID.magma_rock || bid === PH.ID.cactus) return 0;
    if (B.climb) return 1.5;
    if (bid === PH.ID.water) return canSwim === false ? 0 : 2.6;
    if (!B.solid || PH.isFence(bid)) return 0;
    return a === 3 ? 1.8 : bid === PH.ID.path ? 0.75 : 1;
  },
  find(world, from, to, opts = {}) {
    const tall = opts.tall || 2, canDoor = !!opts.doors, maxNodes = opts.max || 900;
    const sx = Math.floor(from.x), sy = Math.floor(from.y + 0.2), sz = Math.floor(from.z);
    let tx = Math.floor(to.x), ty = Math.floor(to.y + 0.2), tz = Math.floor(to.z);
    for (let k = 0; k < 4 && !this.node(world, tx, ty, tz, tall, canDoor, opts.swim); k++) ty = ty + (k % 2 ? -(k + 1) : (k + 1));
    const key = (x, y, z) => ((x - sx + 128) * 256 + (z - sz + 128)) * 400 + (y + 70);
    const h = (x, y, z) => { const dx = Math.abs(x - tx), dz = Math.abs(z - tz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz) + Math.abs(y - ty) * 0.6; };
    const open = [{ x: sx, y: sy, z: sz, g: 0, f: h(sx, sy, sz), p: null }];
    const best = new Map([[key(sx, sy, sz), 0]]);
    let closest = open[0], closestH = h(sx, sy, sz), count = 0;
    const heapPush = (n) => { open.push(n); let i = open.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (open[j].f <= n.f) break; open[i] = open[j]; i = j; } open[i] = n; };
    const heapPop = () => { const top = open[0], last = open.pop(); if (open.length) { let i = 0; for (;;) { let l = 2 * i + 1; if (l >= open.length) break; if (l + 1 < open.length && open[l + 1].f < open[l].f) l++; if (open[l].f >= last.f) break; open[i] = open[l]; i = l; } open[i] = last; } return top; };
    const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    while (open.length && count++ < maxNodes) {
      const n = heapPop();
      const hh = h(n.x, n.y, n.z);
      if (hh < closestH) { closestH = hh; closest = n; }
      if (hh < 0.9) { closest = n; break; }
      const push = (x, y, z, cost) => {
        const k = key(x, y, z), g = n.g + cost, old = best.get(k);
        if (old !== undefined && old <= g) return;
        best.set(k, g); heapPush({ x, y, z, g, f: g + h(x, y, z), p: n });
      };
      for (let d = 0; d < 8; d++) {
        const [dx, dz] = DIR[d], x = n.x + dx, z = n.z + dz;
        if (d >= 4 && (!this.node(world, n.x + dx, n.y, n.z, tall, canDoor, opts.swim) || !this.node(world, n.x, n.y, n.z + dz, tall, canDoor, opts.swim))) continue;
        const base = d >= 4 ? 1.414 : 1;
        const c = this.node(world, x, n.y, z, tall, canDoor, opts.swim);
        if (c) { push(x, n.y, z, base * c); continue; }
        if (d >= 4) continue;
        // jump up one block, if there is headroom to jump from here
        const up = this.node(world, x, n.y + 1, z, tall, canDoor, opts.swim);
        if (up && this.passable(world, n.x, n.y + tall, n.z, canDoor)) { push(x, n.y + 1, z, base * up + 0.7); continue; }
        // drop down to three blocks
        let clear = true;
        for (let k = 0; k < tall; k++) if (!this.passable(world, x, n.y + k, z, canDoor)) clear = false;
        if (!clear) continue;
        for (let k = 1; k <= 3; k++) {
          const dn = this.node(world, x, n.y - k, z, tall, canDoor, opts.swim);
          if (dn) { push(x, n.y - k, z, base * dn + k * 0.35); break; }
          if (!this.passable(world, x, n.y - k, z, canDoor)) break;
        }
      }
      // ladders, vines and swimming straight up or down
      for (const dy of [1, -1]) {
        const here = this.passable(world, n.x, n.y, n.z), there = this.passable(world, n.x, n.y + dy, n.z);
        if ((here === 4 || there === 4 || (here === 2 && there)) && this.node(world, n.x, n.y + dy, n.z, tall, canDoor, opts.swim)) push(n.x, n.y + dy, n.z, 1.3);
      }
    }
    const path = [];
    for (let n = closest; n && n.p; n = n.p) path.push([n.x + 0.5, n.y, n.z + 0.5]);
    path.reverse();
    return { path, complete: closestH < 0.9 };
  },
};

// ---- the entity ----------------------------------------------------------------------------------
class Entity {
  constructor(mgr, type, x, y, z, data = {}) {
    const def = SPECIES[type];
    if (!def) throw new Error('unknown species ' + type);
    this.mgr = mgr; this.id = mgr.nextId++; this.type = type; this.def = def;
    this.x = this.px = x; this.y = this.py = y; this.z = this.pz = z;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.rng = PH.rng(PH.hashI(mgr.seed, this.id, Math.floor(x), Math.floor(z)));
    this.yaw = this.pyaw = data.yaw !== undefined ? data.yaw : this.rng() * 6.283;
    this.headYaw = 0; this.headPitch = 0;
    this.scale = data.scale || def.scale || 1;
    this.baby = !!data.baby;
    this.hw = def.w / 2 * this.scale * (this.baby ? 0.55 : 1); this.h = def.h * this.scale * (this.baby ? 0.55 : 1);
    this.maxHp = data.maxHp || def.hp; this.hp = data.hp !== undefined ? data.hp : this.maxHp;
    this.age = 0; this.dead = false; this.deathT = 0; this.hurtT = 0; this.invuln = 0; this.fireT = 0;
    this.onGround = false; this.inWater = false; this.fallStart = y;
    this.flying = !!def.flies;
    this.anim = { walk: this.rng() * 6, speed: 0, attack: 0, graze: 0, work: 0, wave: 0, aim: 0 };
    this.ai = { t: 0, state: 'idle', target: null, path: null, pi: 0, cool: 0, repath: 0 };
    this.data = data;
    this.persistent = !!data.persistent || !def.hostile;
    this.lightCache = [1, 0, 0, 0];
  }
  distTo(o) { return Math.hypot(o.x - this.x, o.y - this.y, o.z - this.z); }
  eyeY() { return this.y + this.h * 0.85; }
  lookAt(tx, ty, tz, rate = 0.25) {
    const dx = tx - this.x, dz = tz - this.z;
    let want = Math.atan2(dx, dz) - this.yaw;
    want = Math.atan2(Math.sin(want), Math.cos(want));
    this.headYaw += (PH.clamp(want, -1.1, 1.1) - this.headYaw) * rate;
    const pitch = -Math.atan2(ty - this.eyeY(), Math.hypot(dx, dz));
    this.headPitch += (PH.clamp(pitch, -0.7, 0.7) - this.headPitch) * rate;
  }
  turnToward(tx, tz, max = 0.35) {
    let d = Math.atan2(tx - this.x, tz - this.z) - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += PH.clamp(d, -max, max);
    return Math.abs(d);
  }
  // choose a path toward a point; recomputed at most every few ticks
  goTo(tx, ty, tz, speed) {
    const a = this.ai;
    a.goal = { x: tx, y: ty, z: tz }; a.speed = speed;
    if (a.repath > 0 && a.path && a.pi < a.path.length && a.pathGoal && Math.hypot(a.pathGoal.x - tx, a.pathGoal.z - tz) < 2) return;
    if (this.mgr.pathBudget <= 0) return;
    this.mgr.pathBudget--;
    if (this.flying || this.def.swims) { a.path = [[tx, ty, tz]]; a.pi = 0; a.repath = 10; a.pathGoal = a.goal; return; }
    const r = PATH.find(this.mgr.world, this, a.goal, { tall: Math.max(1, Math.ceil(this.h - 0.05)), doors: this.def.opensDoors, max: this.def.pathNodes || 700 });
    a.path = r.path; a.pi = 0; a.repath = 14 + this.rng.int(10); a.pathGoal = a.goal; a.complete = r.complete;
    a.stuck = 0;
  }
  stop() { this.ai.path = null; this.ai.goal = null; }
  arrived(tx, tz, r = 0.7) { return Math.hypot(tx - this.x, tz - this.z) < r; }
  // translate the current path into a desired horizontal velocity
  steer() {
    const a = this.ai;
    let wx = 0, wz = 0, wy = 0, jump = false;
    if (a.path && a.pi < a.path.length) {
      let wp = a.path[a.pi];
      let dx = wp[0] - this.x, dz = wp[2] - this.z, d = Math.hypot(dx, dz);
      const reach = this.flying || this.def.swims ? 0.5 : 0.36;
      if (d < reach && Math.abs(wp[1] - this.y) < (this.flying || this.def.swims ? 0.7 : 1.2)) { a.pi++; if (a.pi >= a.path.length) { a.path = null; return { wx: 0, wy: 0, wz: 0, jump: false }; } wp = a.path[a.pi]; dx = wp[0] - this.x; dz = wp[2] - this.z; d = Math.hypot(dx, dz); }
      const sp = a.speed || this.def.speed;
      if (d > 0.05) { wx = dx / d * sp; wz = dz / d * sp; this.turnToward(wp[0], wp[2], 0.45); }
      if (this.flying || this.def.swims) wy = PH.clamp((wp[1] - this.y) * 2.2, -sp, sp);
      else {
        if (wp[1] > this.y + 0.45 && this.onGround && d < 1.35) jump = true;
        if (this.inWater && wp[1] >= this.y - 0.3) jump = true;
        const climb = PH.BLOCKS[this.mgr.world.id(Math.floor(this.x), Math.floor(this.y + 0.3), Math.floor(this.z))].climb;
        if (climb) { wy = wp[1] > this.y + 0.1 ? 2.4 : wp[1] < this.y - 0.2 ? -2.2 : 0; }
      }
      // notice when no progress is being made and try again
      if ((a.stuck = (a.lastD !== undefined && d > a.lastD - 0.012) ? (a.stuck || 0) + 1 : 0) > 24) { jump = this.onGround; if (a.stuck > 48) { a.path = null; a.repath = 0; a.stuck = 0; a.gaveUp = (a.gaveUp || 0) + 1; } }
      a.lastD = d;
    }
    return { wx, wy, wz, jump };
  }
  physics() {
    const world = this.mgr.world;
    if (!world.isLoaded(this.x, this.z)) return;
    const fluid = PHYS.fluidAt(world, this.x, this.y + this.h * 0.45, this.z);
    this.inWater = fluid === 1; this.inLava = fluid === 2 || PHYS.fluidAt(world, this.x, this.y + 0.1, this.z) === 2;
    const s = this.steer();
    const ground = this.onGround;
    const k = this.flying ? 0.16 : this.def.swims && this.inWater ? 0.14 : ground ? 0.42 : this.inWater ? 0.2 : 0.07;
    if (!this.knocked) { this.vx += (s.wx - this.vx) * k; this.vz += (s.wz - this.vz) * k; } else { this.knocked--; this.vx *= 0.92; this.vz *= 0.92; }
    if (this.flying) this.vy += (s.wy - this.vy) * 0.14;
    else if (this.def.swims && this.inWater) this.vy += (s.wy - this.vy) * 0.12;
    else {
      const climbing = PH.BLOCKS[world.id(Math.floor(this.x), Math.floor(this.y + 0.3), Math.floor(this.z))].climb;
      if (climbing && s.wy !== 0) this.vy = s.wy;
      else if (this.inWater || this.inLava) { this.vy = this.vy * 0.84 - 0.12; if (s.jump || (!this.def.sinks && PHYS.fluidAt(world, this.x, this.y + this.h * 0.75, this.z))) this.vy += 0.55; }
      else { this.vy -= 32 * TICK * (this.def.gravity === undefined ? 1 : this.def.gravity); if (this.vy < -55) this.vy = -55; if (s.jump && ground) this.vy = 8.6; }
    }
    const res = PHYS.move(world, this, this.hw, this.h, this.vx * TICK, this.vy * TICK, this.vz * TICK, 0.55);
    this.onGround = res.ground; this.hitWall = !!(res.x || res.z); this.lastRes = res;
    if (res.x) this.vx *= 0.3; if (res.z) this.vz *= 0.3;
    if (res.y) { if (this.vy < -13 && !this.flying && !this.inWater && !this.def.noFall) this.damage(Math.floor((-this.vy - 12) * 0.8), null, 'fall'); this.vy = 0; }
    if ((res.x || res.z) && this.onGround && s.wx * s.wx + s.wz * s.wz > 0.2 && !this.flying) this.vy = 8.6;
    // currents push entities along
    if (this.inWater) { const f = this.mgr.currentAt(Math.floor(this.x), Math.floor(this.y + 0.2), Math.floor(this.z)); if (f) { this.vx += f[0] * 0.22; this.vz += f[1] * 0.22; this.vy += f[2] * 0.2; } }
    if (this.y < -90) this.kill();
  }
  damage(amount, source, cause) {
    if (this.dead || this.invuln > 0 || amount <= 0) return false;
    if (this.def.immune && this.def.immune.includes(cause)) return false;
    if (this.def.armor && cause !== 'void' && cause !== 'debug') amount *= 1 - this.def.armor;
    if (this.onDamage && this.onDamage(amount, source, cause) === false) return false;
    if (this.def.onDamage && cause !== 'debug') { const r = this.def.onDamage(this, amount, source, cause); if (r === false) return false; if (typeof r === 'number') amount = r; }
    this.hp -= amount; this.hurtT = 8; this.invuln = cause === 'debug' ? 0 : 6;
    if (source && source.x !== undefined && !this.def.heavy) {
      const dx = this.x - source.x, dz = this.z - source.z, d = Math.hypot(dx, dz) || 1;
      const power = cause === 'knock' ? 9 : 5.2;
      this.vx = dx / d * power; this.vz = dz / d * power; this.vy = Math.max(this.vy, 4.2); this.knocked = 6; this.onGround = false;
    }
    this.mgr.emit('hurt', this, { source, cause });
    if (this.def.onHurt) this.def.onHurt(this, source, cause);
    if (this.hp <= 0) this.die(source, cause);
    return true;
  }
  die(source, cause) {
    if (this.dead) return;
    this.dead = true; this.hp = 0; this.deathT = 0; this.ai.path = null;
    this.mgr.emit('death', this, { source, cause });
  }
  kill() { this.removed = true; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.yaw;
    this.age++;
    if (this.hurtT > 0) this.hurtT--;
    if (this.invuln > 0) this.invuln--;
    if (this.anim.attack > 0) this.anim.attack = Math.max(0, this.anim.attack - 0.14);
    if (this.anim.wave > 0) this.anim.wave--;
    if (this.dead) {
      this.deathT++;
      if (!this.flying) { this.vy -= 1.4; this.vx *= 0.85; this.vz *= 0.85; const r = PHYS.move(this.mgr.world, this, this.hw, Math.min(0.4, this.h), this.vx * TICK, this.vy * TICK, this.vz * TICK, 0); if (r.y) this.vy = 0; }
      if (this.deathT > (this.def.deathTicks || 26)) this.removed = true;
      return;
    }
    if (this.ai.repath > 0) this.ai.repath--;
    if (this.ai.cool > 0) this.ai.cool--;
    if (this.def.ai && !this.noAI) this.def.ai(this);
    if (!this.noPhysics) this.physics();
    const moved = Math.hypot(this.x - this.px, this.z - this.pz) / TICK;
    this.anim.speed += (moved - this.anim.speed) * 0.35;
    this.anim.walk += Math.min(moved, 7) * TICK * (this.def.stride || 3.4);
    // hazards
    if (this.inLava && !(this.def.immune && this.def.immune.includes('fire'))) { this.fireT = 80; if (this.age % 10 === 0) this.damage(4, null, 'fire'); }
    if (this.fireT > 0) { this.fireT--; if (this.inWater) this.fireT = 0; if (this.fireT % 20 === 0 && !(this.def.immune && this.def.immune.includes('fire'))) this.damage(1, null, 'fire'); }
    if (this.inWater && !this.def.swims && !this.def.amphibious && !this.def.undead) { if (PHYS.fluidAt(this.mgr.world, this.x, this.eyeY(), this.z) === 1) { this.air = (this.air === undefined ? 300 : this.air) - 1; if (this.air < 0 && this.age % 20 === 0) this.damage(2, null, 'drown'); } else this.air = 300; }
    if (this.def.swims && !this.inWater && !this.def.amphibious && this.age % 20 === 0) this.damage(1, null, 'dry');
  }
  // world matrix at an interpolated point of the tick
  matrix(alpha, out) {
    const x = this.px + (this.x - this.px) * alpha, y = this.py + (this.y - this.py) * alpha, z = this.pz + (this.z - this.pz) * alpha;
    let dy = this.yaw - this.pyaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const yaw = this.pyaw + dy * alpha;
    const sc = this.scale * (this.baby ? 0.55 : 1);
    out.makeRotationY(yaw);
    if (this.sleeping) { _r.makeRotationX(-Math.PI / 2); out.multiply(_r); }
    if (this.dead && !this.def.noTopple) { const k = Math.min(1, (this.deathT + alpha) / 9); _r.makeRotationZ(k * k * 1.5708); out.multiply(_r); }
    out.scale(new THREE.Vector3(sc, sc, sc));
    out.setPosition(x, y + (this.sleeping ? 0.2 : 0), z);
    return out;
  }
  sampleLight() {
    const w = this.mgr.world;
    const l = w.getLightPacked(Math.floor(this.x), Math.floor(this.y + Math.min(this.h * 0.7, 2)), Math.floor(this.z));
    const t = [((l >> 12) & 15) / 15, ((l >> 8) & 15) / 15, ((l >> 4) & 15) / 15, (l & 15) / 15];
    const k = this.mgr.world.film ? 1 : 0.2; // film frames must not depend on how often an entity was drawn
    for (let i = 0; i < 4; i++) this.lightCache[i] += (t[i] - this.lightCache[i]) * k;
    return this.lightCache;
  }
  render(batch, alpha, time, lensOpts) {
    if (this.hidden) return;
    const def = this.def;
    const root = this.matrix(alpha, this._mat || (this._mat = new THREE.Matrix4()));
    const rig = RIGS[def.rig];
    const pose = {};
    const t = time + this.id * 0.13;
    if (rig.anim) rig.anim(this, pose, t);
    if (def.pose) def.pose(this, pose, t);
    if (this.baby && pose.head) pose.head.s = 1.35;
    const light = this.age < 3 ? this.sampleLight() : this.lightCache;
    const opts = { flash: this.hurtT > 0 ? this.hurtT / 8 : (this.fireT > 0 ? 0.25 : 0), dissolve: this.dead && this.deathT > 12 ? (this.deathT - 12) / ((def.deathTicks || 26) - 12) : (this.dissolve || 0), seed: (this.id % 13) / 13, recolor: this.recolor, fur: lensOpts && lensOpts.fur, scale: this.scale };
    drawRig(batch, rig, root, pose, light, opts);
    if (def.extra) def.extra(this, batch, root, pose, light, t, opts);
  }
  save() {
    const d = Object.assign({}, this.data, { hp: this.hp, maxHp: this.maxHp, yaw: this.yaw, baby: this.baby, scale: this.scale === 1 ? undefined : this.scale });
    if (this.def.save) Object.assign(d, this.def.save(this));
    return { type: this.type, x: this.x, y: this.y, z: this.z, data: JSON.parse(JSON.stringify(d)) };
  }
}

class EntityManager {
  constructor(world, game) {
    this.world = world; this.game = game; this.list = []; this.nextId = 1; this.seed = world.seed; this.pathBudget = 8; this.listeners = {};
    this.byType = new Map();
  }
  on(name, fn) { (this.listeners[name] || (this.listeners[name] = [])).push(fn); }
  emit(name, e, info) { const l = this.listeners[name]; if (l) for (const f of l) f(e, info || {}); }
  spawn(type, x, y, z, data) {
    const E = SPECIES[type] && SPECIES[type].cls || Entity;
    const e = new E(this, type, x, y, z, data);
    this.list.push(e);
    if (e.def.init) e.def.init(e);
    e.sampleLight(); for (let i = 0; i < 12; i++) e.sampleLight();
    this.emit('spawn', e);
    return e;
  }
  remove(e) { e.removed = true; }
  count(filter) { let n = 0; for (const e of this.list) if (!e.removed && filter(e)) n++; return n; }
  near(x, y, z, r, filter) { const out = []; const r2 = r * r; for (const e of this.list) { if (e.removed) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2 + (e.z - z) ** 2; if (d <= r2 && (!filter || filter(e))) out.push(e); } return out; }
  nearest(x, y, z, r, filter) { let best = null, bd = r * r; for (const e of this.list) { if (e.removed || e.dead) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2 + (e.z - z) ** 2; if (d < bd && (!filter || filter(e))) { bd = d; best = e; } } return best; }
  currentAt(x, y, z) {
    const w = this.world, v = w.get(x, y, z);
    if ((v & 1023) !== PH.ID.water) return null;
    const s = v >> 10;
    if (s & 16) return [0, 0, -1.2];
    if (this.game && this.game.mech && this.game.mech.rush) { const r = this.game.mech.rush(x, y, z); if (r) return r; }
    const lvl = s & 15;
    if (!lvl) return null;
    let fx = 0, fz = 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = w.get(x + dx, y, z + dz); if ((n & 1023) === PH.ID.water) { const nl = (n >> 10) & 15; if (nl > lvl) { fx += dx; fz += dz; } else if (nl < lvl) { fx -= dx; fz -= dz; } } }
    const d = Math.hypot(fx, fz);
    return d ? [fx / d, fz / d, 0] : null;
  }
  tick(player) {
    this.pathBudget = 5;
    this.player = player;
    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i];
      if (e.removed) continue;
      if (player && !this.world.film) {
        const d = Math.hypot(e.x - player.x, e.z - player.z);
        if (!e.persistent && !e.def.boss && (d > 110 || (d > 48 && this.game.rng() < 0.0016))) { e.removed = true; continue; }
        if (d > 90 && !e.def.boss) continue;
      }
      e.tick();
      if (this.game.trackEntityLens) this.game.trackEntityLens(e);
    }
    this.separate();
    if (this.list.some(e => e.removed)) this.list = this.list.filter(e => !e.removed);
  }
  // living bodies push each other apart so herds do not stack
  separate() {
    const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const a = L[i]; if (a.removed || a.dead || a.def.noCollide) continue;
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j]; if (b.removed || b.dead || b.def.noCollide) continue;
        const dx = b.x - a.x, dz = b.z - a.z, rr = a.hw + b.hw;
        if (Math.abs(dx) > rr || Math.abs(dz) > rr || Math.abs(a.y - b.y) > Math.max(a.h, b.h) * 0.8) continue;
        const d = Math.hypot(dx, dz) || 0.01; if (d >= rr) continue;
        const push = (rr - d) * 1.6, nx = dx / d, nz = dz / d;
        if (!a.def.heavy) { a.vx -= nx * push; a.vz -= nz * push; } if (!b.def.heavy) { b.vx += nx * push; b.vz += nz * push; }
      }
    }
  }
  render(batch, alpha, time, camPos, lensOpts) {
    for (const e of this.list) {
      if (e.removed) continue;
      if (camPos && Math.abs(e.x - camPos.x) + Math.abs(e.z - camPos.z) > 130 && !e.def.boss) continue;
      if (e.age % 3 === 0 || !e.lit) { e.sampleLight(); e.lit = true; }
      if (e.lens === undefined && this.game.trackEntityLens) this.game.trackEntityLens(e);
      const o = lensOpts && camPos ? { fur: e.lens === 0 && (e.x - camPos.x) ** 2 + (e.z - camPos.z) ** 2 < 900 } : lensOpts;
      // a creature wears the Lens of the realm at its feet; for a moment after crossing a border its boxes turn over one by one
      BOX_LENS = e.lens === undefined ? -1 : e.lens;
      if (e.lensT < CROSS_TICKS && e.lensFrom !== e.lens) BOX_MIX = { a: e.lensFrom, b: e.lens, p: Math.min(1, (e.lensT + alpha) / CROSS_TICKS) };
      e.render(batch, alpha, time, o);
      BOX_LENS = -1; BOX_MIX = null;
    }
  }
  raycast(ox, oy, oz, dx, dy, dz, maxDist, filter) {
    let best = null;
    for (const e of this.list) {
      if (e.removed || e.dead || (filter && !filter(e))) continue;
      const pad = e.def.hitPad || 0.08;
      const h = PHYS.rayBox(ox, oy, oz, dx, dy, dz, [e.x - e.hw - pad, e.y - pad, e.z - e.hw - pad, e.x + e.hw + pad, e.y + e.h + pad, e.z + e.hw + pad]);
      if (h && h.t <= maxDist && (!best || h.t < best.t)) best = { e, t: h.t };
    }
    return best;
  }
  clear() { this.list.length = 0; }
}

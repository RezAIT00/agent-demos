/* ============================ THE SCRAP REMEMBERS ============================
   SCRAPGOD is assembled from the pieces actually lying on the floor. Each one
   lifts from where the player left it, and the mix of what is there decides
   its armour, guns, speed and how soon it takes to the air.                  */
const BOSS_MAX = 2100, BOSS_MIN = 1400;
const BOSS_ORBIT = 28;
const HEART = new Vector3(0, 21, 0);
const SEGS = 48, SEG_GAP = 2.15;

/* joints: [parent, x, y, z]; the rest pose stands 28 m tall */
const BJ = [[-1, 0, 0, 0], [0, 0, 13, 0], [1, 0, 6, 0], [2, 0, 6.4, 0.4],
  [2, -6.6, 3.4, 0], [4, -1.2, -6.4, 0], [5, 0, -6.4, 0.6], [2, 6.6, 3.4, 0], [7, 1.2, -6.4, 0], [8, 0, -6.4, 0.6],
  [1, -3, -0.8, 0], [10, -0.4, -5.8, 0.4], [11, 0, -5.6, -0.4], [1, 3, -0.8, 0], [13, 0.4, -5.8, 0.4], [14, 0, -5.6, -0.4]];
/* body volumes: [joint, cx, cy, cz, half x, half y, half z, preferred scrap] */
const BONES = [
  [1, 0, 0, 0, 4.2, 2.0, 2.8, 'plate'], [1, 0, 3.0, 0, 3.0, 2.0, 2.2, 'other'], [2, 0, 2.0, 0, 5.4, 3.4, 3.2, 'plate'], [3, 0, 0.6, 0, 1.9, 1.9, 1.9, 'head'],
  [4, 0, 0, 0, 2.5, 2.3, 2.5, 'plate'], [4, -0.5, -3.3, 0, 1.3, 3.0, 1.4, 'other'], [5, 0, -3.2, 0.2, 1.5, 3.0, 1.6, 'plate'], [6, 0, -1.0, 0.2, 1.8, 1.7, 2.0, 'other'],
  [7, 0, 0, 0, 2.5, 2.3, 2.5, 'plate'], [7, 0.5, -3.3, 0, 1.3, 3.0, 1.4, 'other'], [8, 0, -3.2, 0.2, 1.5, 3.0, 1.6, 'plate'], [9, 0, -1.0, 0.2, 1.8, 1.7, 2.0, 'other'],
  [10, -0.15, -2.9, 0.2, 1.6, 3.0, 1.8, 'leg'], [11, 0, -2.8, -0.1, 1.4, 3.0, 1.5, 'leg'], [12, 0, 0.1, 0.8, 2.1, 0.85, 2.9, 'leg'],
  [13, 0.15, -2.9, 0.2, 1.6, 3.0, 1.8, 'leg'], [14, 0, -2.8, -0.1, 1.4, 3.0, 1.5, 'leg'], [15, 0, 0.1, 0.8, 2.1, 0.85, 2.9, 'leg'],
];
/* [joint, x, y, z, outward x, y, z] */
const CORE_MOUNTS = [[2, 0, 1.6, 3.8, 0, 0, 1], [2, 0, 2.8, -3.8, 0, 0, -1], [4, -1.0, 2.5, 0.8, -0.4, 0.85, 0.35], [7, 1.0, 2.5, 0.8, 0.4, 0.85, 0.35], [11, 0, 0.1, 2.0, 0, 0.1, 1]];
const TURRET_MOUNTS = [[2, -3.6, 4.8, 2.4], [2, 3.6, 4.8, 2.4], [1, -4.0, 0.4, 2.8], [1, 4.0, 0.4, 2.8], [5, 0, -3.2, 2.2], [8, 0, -3.2, 2.2],
  [2, -5.4, 0.6, 2.6], [2, 5.4, 0.6, 2.6], [3, -2.2, 1.2, 1.2], [3, 2.2, 1.2, 1.2]];

const BOSS = {
  active: false, phase: 'off', t: 0, time: 0, pieces: [], cores: [], turrets: [], bones: [], joints: [], segs: [],
  root: new Vector3(0, 0, -30), yaw: 0, orbitA: -PI / 2, walk: 0, stepSide: 0,
  comp: null, traits: null, fromFloor: 0, fromHeaps: 0, fromSmelt: 0, takenMass: 0, unclaimed: 0,
  attack: null, attackT: 0, nextAttack: 3, rocketT: 7, blendT: 99, gripping: false, grip: 0, open: 0, pulseT: 7, pulse: -1,
  diveT: 7, diving: false, holdMiss: 0, rideS: 0, rideAng: 0, onSpine: false, headVel: new Vector3(), shed: 0, bolt: null, lineI: 0, lineT: 0, defeated: false,
  _a: new Vector3(), _b: new Vector3(), _c: new Vector3(), _d: new Vector3(), _e: new Vector3(), _f: new Vector3(),
  _m: new Matrix4(), _m2: new Matrix4(), _q: new Quaternion(), _q2: new Quaternion(), _s: new Vector3(), _hit: { t: 0, type: 'body', ref: null, joint: 0, point: new Vector3(), normal: new Vector3(), piece: null },

  init() {
    this.joints = BJ.map((j) => ({ parent: j[0], rest: new Vector3(j[1], j[2], j[3]), off: new Vector3(), rot: new Euler(0, 0, 0, 'YXZ'), world: new Matrix4() }));
    this.bones = BONES.map((b) => ({ joint: b[0], c: new Vector3(b[1], b[2], b[3]), h: new Vector3(b[4], b[5], b[6]), pref: b[7], pos: new Vector3(), box: W.makeBox(0, -200, 0, b[4] * 2 + 1.1, b[5] * 2 + 0.6, b[6] * 2 + 1.1, { kind: 'boss', noRay: true, grapple: false, wallrun: true }) }));
    this.segs = [];
    for (let i = 0; i < SEGS; i++) this.segs.push({ p: new Vector3(0, 30, -40 - i * SEG_GAP), m: new Matrix4(), up: new Vector3(0, 1, 0), f: new Vector3(0, 0, 1), r: i < 3 ? 3.9 - i * 0.3 : lerp(3.0, 1.1, (i - 3) / (SEGS - 4)) });
  },

  setColliders(on) {
    for (const b of this.bones) {
      const i = W.dyn.indexOf(b.box);
      if (on && i < 0) W.dyn.push(b.box);
      if (!on && i >= 0) W.dyn.splice(i, 1);
      b.box.enabled = on;
    }
  },

  reset() {
    for (const p of this.pieces) if (p.slot >= 0) PARTS.release(p.shape, p.slot);
    this.pieces.length = 0;
    for (const c of this.cores) if (c.slot >= 0) PARTS.release(SH.core, c.slot);
    this.cores.length = 0; this.turrets.length = 0;
    this.setColliders(false);
    this.active = false; this.phase = 'off'; this.attack = null; this.gripping = false; this.onSpine = false; this.defeated = false; this.bolt = null;
    this.reported = false; this.grip = 0; this.open = 0; this.shed = 0; this.lineI = 0; this.lineT = 6; this.blendT = 99; this.time = 0; this.walk = 0; this.diving = false; this.unclaimed = 0;
  },

  get cinematic() { return this.phase === 'silence' || this.phase === 'rattle' || this.phase === 'tremble' || this.phase === 'assemble' || this.phase === 'dying'; },

  /* ---------- the awakening ---------- */
  start(opts = {}) {
    this.reset();
    this.active = true;
    this.phase = 'silence'; this.t = 0;
    MUSIC.setMode('none');
    this.root.set(0, 0, -30); this.yaw = 0; this.orbitA = -PI / 2;
    this.pose(0);
    if (opts.instant) {
      this.chooseSite();
      this.gather();
      this.build();
      for (const p of this.pieces) p.k = 1;
      this.beginColossus();
    }
  },

  /* raise it somewhere the player can actually watch it happen */
  chooseSite() {
    const eye = P.eyePos;
    let best = -Infinity, bestA = -PI / 2;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      const x = Math.cos(a) * BOSS_ORBIT, z = Math.sin(a) * BOSS_ORBIT;
      const dx = x - eye.x, dz = z - eye.z, flat = Math.hypot(dx, dz) || 1;
      // prefer in front of the player, not on top of them, and with a clear view of its whole height
      let score = ((-Math.sin(P.yaw) * dx - Math.cos(P.yaw) * dz) / flat) * 2.5 - Math.max(0, 24 - flat) * 0.6 - Math.max(0, flat - 40) * 0.1;
      for (const [off, y] of [[0, 5], [0, 12], [0, 19], [0, 26], [-5, 18], [5, 18]]) {
        const vx = x - (dz / flat) * off - eye.x, vy = y - eye.y, vz = z + (dx / flat) * off - eye.z, l = Math.hypot(vx, vy, vz) || 1;
        if (!W.raycast(eye.x, eye.y, eye.z, vx / l, vy / l, vz / l, l, null)) score += 1;
      }
      if (score > best) { best = score; bestA = a; }
    }
    this.orbitA = bestA;
    this.root.set(Math.cos(bestA) * BOSS_ORBIT, 0, Math.sin(bestA) * BOSS_ORBIT);
    this.yaw = Math.atan2(eye.x - this.root.x, eye.z - this.root.z);
    this.poseJoints();
  },

  /* every loose piece and fused heap becomes raw material, exactly where it is */
  gather() {
    const raw = [];
    const pool = DEB.pool;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.alive || (p.mode !== 'phys' && p.mode !== 'proj') || p.pos.y < -30) continue;
      raw.push({ src: 'floor', ref: p, shape: p.shape, scale: p.s.x, cat: p.cat, mass: p.mass, x: p.pos.x, y: p.pos.y, z: p.pos.z, q: p.q, dmg: p.dmg });
    }
    const heaps = [];
    DEB.unfuseAll(heaps);
    for (const h of heaps) raw.push({ src: 'heap', ref: null, shape: h.shape, scale: h.scale, cat: h.cat, mass: h.mass, x: h.x, y: h.y, z: h.z, q: null, dmg: 0.5 });
    // more than the body can use: keep a fair cross-section
    if (raw.length > BOSS_MAX) {
      for (let i = raw.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = raw[i]; raw[i] = raw[j]; raw[j] = t; }
      raw.length = BOSS_MAX;
    }
    const comp = { plate: 0, gun: 0, leg: 0, rotor: 0, head: 0, core: 0, other: 0, total: raw.length };
    for (const r of raw) comp[r.cat] = (comp[r.cat] || 0) + 1;
    this.comp = comp;
    this.pieces.length = 0;
    this.fromFloor = 0; this.fromHeaps = 0; this.fromSmelt = 0; this.takenMass = 0;
    for (const r of raw) {
      let slot;
      const piece = { shape: r.shape, slot: -1, cat: r.cat, mass: r.mass, src: r.src, dmg: Math.max(0.2, r.dmg || 0) };
      piece.from = new Vector3(r.x, r.y, r.z);
      piece.fromQ = r.q ? r.q.clone() : new Quaternion().setFromEuler(new Euler(rand(0, TAU), rand(0, TAU), rand(0, TAU)));
      piece.fromS = r.scale;
      if (r.ref) { slot = DEB.take(r.ref); this.fromFloor++; }
      else { slot = PARTS.alloc(r.shape); this.fromHeaps++; }
      piece.slot = slot;
      this.takenMass += r.mass;
      this.pieces.push(piece);
    }
    // SCRAP MASS keeps counting these until they have actually joined the body
    this.unclaimed = this.takenMass;
    // too little on the floor: the smelt gives back what sank into it
    const names = ['plate', 'plateCurved', 'plateHeavy', 'limbUpper', 'limbLower', 'piston', 'torso', 'pelvis', 'canister', 'foot', 'plate', 'plateCurved'];
    while (this.pieces.length < BOSS_MIN) {
      const name = pick(names), shape = SH[name];
      const slot = PARTS.alloc(shape);
      if (slot < 0) break;
      const side = Math.random() < 0.5 ? -18 : 18;
      const piece = { shape, slot, cat: SHAPES[shape].cat, mass: SHAPES[shape].mass, src: 'smelt', dmg: 0.6 };
      piece.from = new Vector3(rand(-54, 54), ARENA.lavaY - 0.6, side + rand(-5, 5));
      piece.fromQ = new Quaternion().setFromEuler(new Euler(rand(0, TAU), rand(0, TAU), rand(0, TAU)));
      piece.fromS = rand(0.8, 1.2);
      this.pieces.push(piece);
      this.fromSmelt++;
    }
    for (const p of this.pieces) {
      p.joint = 0; p.lp = new Vector3(); p.lq = new Quaternion(); p.local = new Matrix4(); p.s = 1; p.m = new Matrix4();
      p.attached = true; p.armor = -1; p.turret = -1; p.k = 0; p.delay = 0; p.dur = 3; p.flash = 0; p.live = 0;
      p.snapP = new Vector3(); p.snapQ = new Quaternion(); p.seg = 0; p.segLocal = new Matrix4(); p.heart = new Vector3(); p.heartQ = new Quaternion(); p.petal = false;
      p.swirl = [rand(0, TAU), rand(8, 40), rand(2, 34), rand(0.7, 1.5)];
      p.m.compose(p.from, p.fromQ, this._s.setScalar(p.fromS));
      PARTS.setMatrix(p.shape, p.slot, p.m);
      PARTS.setState(p.shape, p.slot, p.dmg, 0, 0, 0);
    }
  },

  /* decide the monster's nature from what it is made of, then place every piece */
  build() {
    const c = this.comp, n = Math.max(1, c.total);
    const frac = (k) => c[k] / n;
    const tr = {
      turrets: clamp(Math.round(2 + c.gun / 14), 2, TURRET_MOUNTS.length),
      armor: Math.round(300 + 1100 * clamp(frac('plate'), 0.05, 0.55)),
      speed: 2.6 + 9 * clamp(frac('leg'), 0, 0.35),
      cores: frac('rotor') > 0.09 || c.rotor > 90 ? 2 : 3,
      words: [],
    };
    tr.words.push(tr.turrets + ' TURRETS');
    tr.words.push(tr.armor > 640 ? 'HEAVY PLATING' : tr.armor > 500 ? 'PLATED' : 'THIN SKIN');
    tr.words.push(tr.speed > 4.3 ? 'SWIFT' : tr.speed > 3.4 ? 'STRIDING' : 'PONDEROUS');
    if (tr.cores === 2) tr.words.push('LIGHT ENOUGH TO FLY EARLY');
    this.traits = tr;

    const pools = { plate: [], gun: [], leg: [], rotor: [], head: [], core: [], other: [] };
    for (const p of this.pieces) (pools[p.cat] || pools.other).push(p);
    const takeFrom = (prefs) => {
      for (const k of prefs) if (pools[k].length) return pools[k].pop();
      for (const k of ['other', 'plate', 'leg', 'gun', 'rotor', 'head', 'core']) if (pools[k].length) return pools[k].pop();
      return null;
    };
    const rng = mulberry32((c.total * 7919 + c.plate * 31 + c.gun) >>> 0);
    const maxDim = (shape) => 2 * Math.max(SHAPES[shape].hx, SHAPES[shape].hy, SHAPES[shape].hz);
    const place = (p, joint, pos, normal, size, roll) => {
      p.joint = joint;
      p.lp.copy(pos);
      this._q.setFromUnitVectors(this._a.set(0, 0, 1), this._b.copy(normal).normalize());
      this._q2.setFromAxisAngle(this._a.set(0, 0, 1), roll);
      p.lq.copy(this._q).multiply(this._q2);
      p.s = clamp(size / maxDim(p.shape), 0.85, 3.2);
      p.local.compose(p.lp, p.lq, this._s.setScalar(p.s));
    };
    const pos = new Vector3(), nor = new Vector3();

    // cores and the armour over them
    this.cores.length = 0;
    for (let i = 0; i < CORE_MOUNTS.length; i++) {
      const m = CORE_MOUNTS[i];
      const core = { i, joint: m[0], lp: new Vector3(m[1], m[2], m[3]), n: new Vector3(m[4], m[5], m[6]).normalize(), pos: new Vector3(), slot: PARTS.alloc(SH.core), armor: tr.armor, armorMax: tr.armor, hp: 420, max: 420, dead: false, flash: 0, pieces: [], pending: 0, seg: 0 };
      const u = new Vector3().crossVectors(core.n, Math.abs(core.n.y) > 0.8 ? new Vector3(1, 0, 0) : UP).normalize();
      const v = new Vector3().crossVectors(core.n, u);
      for (let k = 0; k < 11; k++) {
        const p = takeFrom(['plate']);
        if (!p) break;
        const a = (k / 10) * TAU, r = k === 10 ? 0 : 1.35;
        pos.copy(core.lp).addScaledVector(core.n, 1.25 - (r ? 0.35 : 0)).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r);
        nor.copy(core.n).addScaledVector(u, Math.cos(a) * r * 0.35).addScaledVector(v, Math.sin(a) * r * 0.35);
        place(p, core.joint, pos, nor, 2.0, rng() * 0.6 - 0.3);
        p.armor = i;
        core.pieces.push(p);
      }
      this.cores.push(core);
    }

    // turrets from the guns it was fed
    this.turrets.length = 0;
    for (let i = 0; i < tr.turrets; i++) {
      const m = TURRET_MOUNTS[i];
      const t = { i, joint: m[0], lp: new Vector3(m[1], m[2], m[3]), pos: new Vector3(), aim: new Vector3(0, 0, 1), hp: 110, max: 110, dead: false, cool: 2 + i * 0.55, charge: 0, shots: 0, shotT: 0, target: new Vector3(), pieces: [], pending: 0, seg: 0 };
      for (let k = 0; k < 4; k++) {
        const p = takeFrom(['gun']);
        if (!p) break;
        p.turret = i; p.joint = t.joint; p.tk = k;
        p.s = clamp((k === 0 ? 2.1 : 2.4) / maxDim(p.shape), 0.9, 3);
        p.lp.copy(t.lp); p.lq.identity();
        p.local.compose(p.lp, p.lq, this._s.setScalar(p.s));
        t.pieces.push(p);
      }
      this.turrets.push(t);
    }

    // everything else becomes the body, by volume surface area
    const rest = [];
    for (const k in pools) rest.push(...pools[k]);
    const area = this.bones.map((b) => { const x = b.h.x, y = b.h.y, z = b.h.z; return Math.pow((Math.pow(x * y, 1.6) + Math.pow(x * z, 1.6) + Math.pow(y * z, 1.6)) / 3, 1 / 1.6); });
    const total = area.reduce((a, b) => a + b, 0);
    const total0 = rest.length;
    const order = [3, 14, 17, 12, 13, 15, 16, 0, 2, 4, 8, 6, 10, 1, 5, 9, 7, 11];
    let given = 0;
    for (let oi = 0; oi < order.length; oi++) {
      const bi = order[oi], b = this.bones[bi];
      const count = oi === order.length - 1 ? total0 - given : Math.round((area[bi] / total) * total0);
      given += count;
      // pieces large enough to close the surface
      const size = clamp(Math.sqrt((area[bi] * 4 * PI) / Math.max(1, count)) * 1.55, 1.0, 2.6);
      for (let k = 0; k < count; k++) {
        const p = takeFrom([b.pref]);
        if (!p) break;
        const y = 1 - (2 * (k + 0.5)) / count, r = Math.sqrt(Math.max(0, 1 - y * y)), th = k * 2.39996;
        nor.set(Math.cos(th) * r, y, Math.sin(th) * r);
        // between a box and an ellipsoid, so limbs read as machinery rather than eggs
        const boxy = 1 / Math.max(Math.abs(nor.x), Math.abs(nor.y), Math.abs(nor.z));
        const shape = lerp(1, boxy, 0.45) * (0.82 + rng() * 0.2);
        pos.set(b.c.x + nor.x * b.h.x * shape, b.c.y + nor.y * b.h.y * shape, b.c.z + nor.z * b.h.z * shape);
        nor.set(nor.x / b.h.x, nor.y / b.h.y, nor.z / b.h.z);
        for (const core of this.cores) if (core.joint === b.joint && pos.distanceTo(core.lp) < 2.4) { pos.addScaledVector(core.n, -1.8); break; }
        place(p, b.joint, pos, nor, size * (0.85 + rng() * 0.35), rng() * TAU);
      }
    }

    // where each piece will sit in the later forms
    const count = this.pieces.length;
    for (let i = 0; i < count; i++) {
      const p = this.pieces[i];
      const seg = Math.floor((i * 977 % count) / count * SEGS);
      p.seg = Math.min(SEGS - 1, seg);
      const a = (i * 2.39996) % TAU, rad = this.segs[p.seg].r * (0.45 + rng() * 0.3);
      pos.set(Math.cos(a) * rad, Math.sin(a) * rad, (rng() - 0.5) * SEG_GAP * 1.2);
      if (p.seg < 2) {
        // two long jaws held open, so it is obvious which end bites
        const upper = Math.sin(a) > -0.15, reach = rng();
        const taper = 1 - reach * 0.55;
        pos.x *= taper; pos.y = (upper ? 1.5 + reach * 0.9 : -1.9 - reach * 1.1) + pos.y * 0.3 * taper; pos.z = reach * 5.2 - p.seg * 0.6;
      }
      this._q.setFromUnitVectors(this._a.set(0, 0, 1), this._b.set(Math.cos(a), Math.sin(a), 0));
      const s = clamp((this.segs[p.seg].r * 0.8) / maxDim(p.shape), 0.7, 2.4);
      p.segLocal.compose(pos, this._q, this._s.setScalar(s));
      // heart: a hollow shell, mouth toward +z
      const hy = 1 - (2 * (i + 0.5)) / count, hr = Math.sqrt(Math.max(0, 1 - hy * hy)), ha = i * 2.39996;
      nor.set(Math.cos(ha) * hr, hy, Math.sin(ha) * hr);
      const radius = 8.6 + (i % 5) * 0.55 + (rng() < 0.06 ? rng() * 6 : 0);
      p.heart.copy(nor).multiplyScalar(radius);
      p.heartQ.setFromUnitVectors(this._a.set(0, 0, 1), nor);
      p.petal = nor.z > 0.5;
    }
    // assembly timing: feet first, crown last
    for (const p of this.pieces) {
      this.worldOf(p, this._m);
      const ty = this._m.elements[13];
      p.delay = clamp(ty / 28, 0, 1) * 5 + rand(0, 1.4);
      p.dur = rand(2.0, 3.0);
      p.k = 0;
    }
    for (const t of this.turrets) for (const p of t.pieces) p.delay = rand(5, 6.5);
    for (const core of this.cores) for (const p of core.pieces) p.delay = rand(5.5, 7);
  },

  worldOf(p, out) { return out.multiplyMatrices(this.joints[p.joint].world, p.local); },

  beginColossus() {
    this.phase = 'colossus'; this.t = 0; this.blendT = 99; this.unclaimed = 0;
    this.setColliders(true);
    this.nextAttack = 3.5; this.rocketT = 8; this.attack = null;
    MUSIC.setMode('boss');
    SND.play('bossHurt', this._a.set(this.root.x, 22, this.root.z));
    HUD.banner('SCRAPGOD', this.comp.total.toLocaleString('en-US') + ' PIECES YOU LEFT BEHIND  -  ' + this.traits.words.join('  /  '));
    MOTHER.say('Grapple up. Take it apart again. I will keep every piece.', 1.5);
  },

  /* ---------- pose ---------- */
  pose(dt) {
    this.poseJoints();
    this.poseBoxes(dt);
  },
  poseJoints() {
    const J = this.joints;
    this._q.setFromAxisAngle(UP, this.yaw);
    this._m.compose(this.root, this._q, this._s.set(1, 1, 1));
    for (let i = 0; i < J.length; i++) {
      const j = J[i];
      this._q.setFromEuler(j.rot);
      this._m2.compose(this._a.addVectors(j.rest, j.off), this._q, this._s);
      j.world.multiplyMatrices(i === 0 ? this._m : J[j.parent].world, this._m2);
    }
  },
  poseBoxes(dt) {
    const J = this.joints;
    for (const b of this.bones) {
      const m = J[b.joint].world;
      b.pos.copy(b.c).applyMatrix4(m);
      this._q.setFromRotationMatrix(m);
      W.moveDyn(b.box, b.pos.x, b.pos.y, b.pos.z, this._q, dt);
    }
    for (const c of this.cores) if (this.phase !== 'storm') c.pos.copy(c.lp).applyMatrix4(J[c.joint].world);
    for (const t of this.turrets) if (this.phase !== 'storm' && this.phase !== 'heart') t.pos.copy(t.lp).applyMatrix4(J[t.joint].world);
  },

  /* ---------- update ---------- */
  update(dt) {
    if (!this.active) return;
    this.t += dt; this.time += dt; this.blendT += dt;
    this.lineT -= dt;
    switch (this.phase) {
      case 'silence': if (this.t > 3.2) { this.phase = 'rattle'; this.t = 0; this.pickBolt(); } break;
      case 'rattle': this.updateRattle(dt); break;
      case 'tremble': this.updateTremble(dt); break;
      case 'assemble': this.updateAssemble(dt); break;
      case 'colossus': this.updateColossus(dt); break;
      case 'burst': if (this.t > 4.2) this.beginStorm(); break;
      case 'storm': this.updateStorm(dt); break;
      case 'shatter': this.updateShatter(dt); break;
      case 'heart': this.updateHeart(dt); break;
      case 'dying': this.updateDying(dt); break;
    }
  },

  pickBolt() {
    let p = DEB.nearest(P.pos, 22, (q) => q.rh < 0.6);
    if (!p) {
      this._a.copy(P.pos).addScaledVector(P.fwd, 4); this._a.y += 0.2;
      p = DEB.spawnLoose('hand', this._a, ZERO3, 0.6, 'other');
    }
    this.bolt = p;
    if (p) { DEB.control(p, 'ctrl'); this.boltBase = p.pos.clone(); this.boltQ = p.q.clone(); }
  },

  updateRattle(dt) {
    const p = this.bolt;
    if (p && p.alive) {
      const k = clamp(this.t / 3, 0, 1);
      const burst = Math.sin(this.t * 5.5) > 0.2 ? 1 : 0;
      p.pos.copy(this.boltBase);
      p.pos.x += (Math.random() - 0.5) * 0.05 * burst * (1 + k * 3);
      p.pos.y += Math.abs(Math.sin(this.t * 47)) * 0.07 * burst * (1 + k * 4);
      this._q.setFromAxisAngle(UP, (Math.random() - 0.5) * 0.4 * burst);
      p.q.premultiply(this._q);
      DEB.write(p);
      if (burst && Math.random() < dt * 18) { SND.play('rattle', p.pos, 1); FX.sparks(p.pos, 0, 1, 0, 1, 2, 3.8, 0.5, 2.4); }
    }
    if (this.t > 3.4) {
      if (p && p.alive) { DEB.release(p, ZERO3); }
      this.chooseSite();
      this.gather();
      this.build();
      this.phase = 'tremble'; this.t = 0;
      SND.play('rumble', null);
    }
  },

  updateTremble(dt) {
    const k = clamp(this.t / 4, 0, 1);
    for (const p of this.pieces) {
      if (p.src === 'smelt') continue;
      this._a.copy(p.from);
      this._a.x += (Math.random() - 0.5) * 0.12 * k;
      this._a.y += Math.random() * 0.2 * k * k;
      this._a.z += (Math.random() - 0.5) * 0.12 * k;
      p.m.compose(this._a, p.fromQ, this._s.setScalar(p.fromS));
      PARTS.setMatrix(p.shape, p.slot, p.m);
      if (Math.random() < dt * 0.5) PARTS.setState(p.shape, p.slot, p.dmg, 0, k, 0);
    }
    FX.shake(dt * k * 0.9);
    if (Math.random() < dt * 14 * k && this.pieces.length) SND.play('rattle', pick(this.pieces).from, 0.7);
    if (this.lineI === 0 && this.t > 1.2) { this.lineI = 1; MOTHER.say('Thank you. I could not have built this without you.', 0, true); }
    if (this.t > 5.2) {
      this.phase = 'assemble'; this.t = 0; this.lineI = 0;
      ARENA.tearRoof();
      SND.play('bossHurt', this._a.set(0, 12, -30));
    }
  },

  updateAssemble(dt) {
    FX.shake(dt * 0.5);
    let done = 0, loose = 0;
    for (const p of this.pieces) {
      const k = clamp((this.t - p.delay) / p.dur, 0, 1);
      if (k < 0.6 && p.src !== 'smelt') loose += p.mass;
      if (k >= 1) { done++; if (p.k < 1 && Math.random() < 0.02) { this.worldOf(p, this._m); this._a.setFromMatrixPosition(this._m); FX.sparks(this._a, 0, 1, 0, 6, 7, 3.8, 0.8, 2.6); SND.play('assemble', this._a); } }
      p.k = k;
      if (p.live === 0 && k > 0) { p.live = 0.17; PARTS.setState(p.shape, p.slot, p.dmg, 0, p.live, 0); }
    }
    this.unclaimed = loose;
    if (Math.random() < dt * 8) SND.play('clank', this._a.set(this.root.x + rand(-8, 8), rand(4, 24), this.root.z), 1);
    if (done >= this.pieces.length * 0.995 || this.t > 10.5) {
      for (const p of this.pieces) p.k = 1;
      FX.shockwave(this._a.set(this.root.x, 18, this.root.z), 40, 1.1, 3, 0.4, 2.4, false, 0.07);
      FX.screenFlash(1, 0.3, 0.8, 0.4, 1.5);
      FX.shake(0.9);
      this.beginColossus();
    }
  },

  coresDown() { let n = 0; for (const c of this.cores) if (c.dead) n++; return n; },

  updateColossus(dt) {
    const J = this.joints, tr = this.traits;
    const px = P.pos.x - this.root.x, pz = P.pos.z - this.root.z;
    const dist = Math.hypot(px, pz);

    // stride around the foundry, keeping the spire at its back
    const want = Math.atan2(P.pos.z, P.pos.x);
    let da = Math.atan2(Math.sin(want - this.orbitA), Math.cos(want - this.orbitA));
    const moving = Math.abs(da) > 0.22 && !this.attack;
    if (moving) this.orbitA += clamp(da, -1, 1) * (tr.speed / BOSS_ORBIT) * dt;
    this.root.x = Math.cos(this.orbitA) * BOSS_ORBIT; this.root.z = Math.sin(this.orbitA) * BOSS_ORBIT;
    const face = Math.atan2(px, pz);
    const dy = Math.atan2(Math.sin(face - this.yaw), Math.cos(face - this.yaw));
    this.yaw += clamp(dy, -dt * 0.75, dt * 0.75) * (this.attack ? 0.35 : 1);

    this.walk += dt * (moving ? tr.speed * 0.55 : 0.5);
    const amp = moving ? 1 : 0.06;
    const s = Math.sin(this.walk), c = Math.cos(this.walk);
    for (const jt of J) { jt.rot.set(0, 0, 0); jt.off.set(0, 0, 0); }
    J[10].rot.x = s * 0.34 * amp; J[13].rot.x = -s * 0.34 * amp;
    J[11].rot.x = Math.max(0, -c) * 0.6 * amp; J[14].rot.x = Math.max(0, c) * 0.6 * amp;
    J[1].off.y = -Math.abs(c) * 0.55 * amp + Math.sin(this.time * 1.3) * 0.12;
    J[2].rot.set(Math.sin(this.time * 0.9) * 0.03, s * 0.08 * amp, 0);
    J[3].rot.set(0.15, clamp(dy, -0.7, 0.7), 0);
    J[4].rot.set(s * 0.22 * amp, 0, -0.14); J[7].rot.set(-s * 0.22 * amp, 0, 0.14);
    J[5].rot.x = -0.35; J[8].rot.x = -0.35;

    const side = s > 0 ? 1 : -1;
    if (moving && side !== this.stepSide) {
      this.stepSide = side;
      const foot = J[side > 0 ? 15 : 12].world;
      this._a.setFromMatrixPosition(foot); this._a.y = Math.max(0, W.groundBelow(this._a.x, 4, this._a.z, 8));
      if (this._a.y === -Infinity) this._a.y = 0;
      SND.play('bossStep', this._a);
      FX.dust(this._a, 3.5, 24);
      FX.shakeAt(this._a, 0.5, 60);
      DEB.impulse(this._a, 6, 7);
      if (P.grounded && Math.hypot(P.pos.x - this._a.x, P.pos.z - this._a.z) < 5.5 && Math.abs(P.pos.y - this._a.y) < 2.5) this.knock(this._a, 14, 12);
    }

    this.updateSlam(dt, dist);
    this.pose(dt);
    this.updateTurrets(dt);

    this.rocketT -= dt;
    if (this.rocketT <= 0) {
      this.rocketT = dist > 22 ? 5 : 8;
      const n = dist > 22 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const from = this._a.set((i - (n - 1) / 2) * 3, 6.4, -2.6).applyMatrix4(J[2].world);
        const dir = this._b.subVectors(P.chest, from).normalize();
        dir.y += 0.45; dir.x += (i - (n - 1) / 2) * 0.35; dir.normalize();
        WEAP.enemyRocket(from, dir, null);
      }
    }
    if (this.lineT <= 0) this.chatter();
    if (this.coresDown() >= tr.cores) this.beginBurst();
  },

  knock(from, dmg, force) {
    if (TIME.real < WEAP.dodgeUntil) { WEAP.perfectDodge(); return; }
    GAME.hurt(dmg, from);
    if (P.state === 'swing' || P.state === 'zip') GRAPPLE.drop();
    if (P.state === 'spine') return;
    const d = this._f.subVectors(P.chest, from).setY(0).normalize();
    P.setState('air'); P.grounded = false; P.pos.y += 0.1;
    P.vel.set(d.x * force, 11, d.z * force);
    P.djumped = false; P.dashes = MOVE.dashCharges;
  },

  updateSlam(dt, dist) {
    let a = this.attack;
    if (!a) {
      this.nextAttack -= dt;
      if (this.nextAttack > 0 || dist > 27) return;
      const gy = W.groundBelow(P.pos.x, P.pos.y + 0.5, P.pos.z, 40);
      const arm = (Math.cos(this.yaw) * (P.pos.x - this.root.x) - Math.sin(this.yaw) * (P.pos.z - this.root.z)) > 0 ? 7 : 4;
      a = this.attack = { t: 0, arm, target: new Vector3(P.pos.x, Math.max(0, gy > -Infinity ? gy : 0), P.pos.z), hit: false, ring: -1, ringHit: false };
      SND.play('bossCharge', this._a.set(this.root.x, 20, this.root.z));
    }
    a.t += dt;
    const J = this.joints, up = a.arm, elbow = up + 1;
    const WIND = 1.5, DROP = 0.22;
    if (a.t < WIND) {
      const k = smooth(clamp(a.t / 1.0, 0, 1));
      J[up].rot.set(-2.85 * k, 0, (up === 7 ? 0.25 : -0.25));
      J[elbow].rot.x = -0.5 * k;
      J[2].rot.x = -0.18 * k;
    } else {
      // reach for the marked spot: aim the whole arm at it
      const k = clamp((a.t - WIND) / DROP, 0, 1);
      const hold = clamp(1 - (a.t - WIND - 1.0) / 0.8, 0, 1);
      J[1].off.y -= 5.2 * k * hold;
      J[2].rot.x = 0.75 * k * hold;
      this.poseJoints();
      const chest = this._m.copy(J[2].world).invert();
      const local = this._a.copy(a.target).applyMatrix4(chest).sub(J[up].rest).normalize();
      this._q.setFromUnitVectors(this._b.set(0, -1, 0), local);
      this._e2 = this._e2 || new Euler(0, 0, 0, 'YXZ');
      this._e2.setFromQuaternion(this._q, 'YXZ');
      const w = k * hold;
      J[up].rot.set(lerp(-2.85, this._e2.x, w), lerp(0, this._e2.y, w), lerp(up === 7 ? 0.25 : -0.25, this._e2.z, w));
      J[elbow].rot.x = lerp(-0.5, 0, k);
    }
    if (a.t >= WIND + DROP && !a.hit) {
      a.hit = true; a.ring = 0;
      const c = a.target;
      FX.shockwave(this._a.set(c.x, c.y + 0.2, c.z), 24, 1.25, 3.5, 0.6, 1.8, true, 0.08);
      FX.explosion(this._a.set(c.x, c.y + 1, c.z), 2.2, true);
      FX.dust(c, 8, 70);
      FX.decal(c, 0, 1, 0, 8);
      FX.shakeAt(c, 1, 90);
      FX.hitstop(0.06);
      SND.play('bossSlam', c);
      DEB.impulse(c, 14, 15, 1.2);
      LIGHTS.flash(this._a.set(c.x, c.y + 3, c.z), 0xff5ac0, 500, 0.5, 40);
      for (const cv of ARENA.covers) if (cv.alive && Math.hypot(cv.pos.x - c.x, cv.pos.z - c.z) < 8) ARENA.smashCover(cv, this._b.set(cv.pos.x - c.x, 0, cv.pos.z - c.z).normalize());
      const d = Math.hypot(P.pos.x - c.x, P.pos.z - c.z);
      if (d < 7.5 && P.pos.y - c.y < 4) { this.knock(c, 30, 20); a.ringHit = true; }
    }
    if (a.ring >= 0) {
      a.ring += dt * 17;
      const c = a.target;
      const d = Math.hypot(P.pos.x - c.x, P.pos.z - c.z);
      // jump the shockwave
      if (!a.ringHit && a.ring < 24 && Math.abs(d - a.ring) < 1.0 && P.pos.y - c.y < 0.8 && P.pos.y - c.y > -1) { a.ringHit = true; this.knock(c, 14, 12); }
    }
    if (a.t > WIND + 2.0) { this.attack = null; this.nextAttack = rand(2.6, 4.4) - tr0(this.traits.speed); }
  },

  updateTurrets(dt) {
    let aiming = 0;
    for (const t of this.turrets) if (!t.dead && (t.charge > 0 || t.shots > 0)) aiming++;
    for (const t of this.turrets) {
      if (t.dead) continue;
      const dist = t.pos.distanceTo(P.chest);
      this._a.subVectors(P.chest, t.pos).normalize();
      t.aim.lerp(this._a, 1 - Math.exp(-4 * dt)).normalize();
      if (t.shots > 0) {
        t.shotT -= dt;
        if (t.shotT <= 0) {
          t.shots--; t.shotT = 0.15;
          const from = this._b.copy(t.pos).addScaledVector(t.aim, 2.2);
          const dir = this._c.subVectors(t.target, from).normalize();
          ENEMIES.scatter(dir, 0.012);
          WEAP.enemyBolt(from, dir, 38, 5, null);
        }
      } else if (t.charge > 0) {
        t.charge += dt;
        if (t.charge < 0.65) { ENEMIES.solveAim(null, t.pos, 38, t.target, 0.85); }
        if (t.charge > 0.9) { t.charge = 0; t.shots = 3; t.shotT = 0; }
      } else {
        t.cool -= dt;
        if (t.cool <= 0 && aiming < 3 && dist < 70) { t.charge = 0.001; t.cool = rand(3.5, 6.5); aiming++; SND.play('aim', t.pos); }
      }
    }
  },

  chatter() {
    const lines = this.phase === 'colossus'
      ? ['Every shot you fired is in here somewhere.', 'You were very thorough. Thank you.', 'Please keep breaking things. I have so much room.', 'I wasted nothing. Look.']
      : this.phase === 'storm'
        ? ['I do not need legs to hold you.', 'Hold on tightly. I would hate to lose you.', 'You will fit nicely between these ribs.']
        : ['Come in. It is warm in here.', 'You have done so much work for me.', 'There is a space for you. I measured.'];
    MOTHER.say(pick(lines), 0);
    this.lineT = rand(11, 16);
  },

  /* ---------- phase two ---------- */
  snapshot() {
    for (const p of this.pieces) { p.m.decompose(p.snapP, p.snapQ, this._s); p.snapS = this._s.x; p.bdelay = rand(0, 0.9); }
    this.blendT = 0;
  },

  beginBurst() {
    this.snapshot();
    this.phase = 'burst'; this.t = 0; this.attack = null;
    this.setColliders(false);
    // remaining cores and turrets go quiet while it reforms
    for (const t of this.turrets) { t.dead = true; }
    for (const c of this.cores) { c.dead = true; if (c.slot >= 0) PARTS.release(SH.core, c.slot); c.slot = -1; }
    if (GRAPPLE.state !== 'idle' && (GRAPPLE.target.type === 'boss')) GRAPPLE.drop();
    const at = this._a.set(this.root.x, 18, this.root.z);
    FX.explosion(at, 5, true);
    FX.shockwave(at, 50, 1.2, 3, 0.4, 2.6, false, 0.09);
    FX.screenFlash(1, 0.4, 0.9, 0.55, 1.6);
    FX.hitstop(0.1);
    SND.play('bossHurt', at);
    HUD.banner('STORM', 'IT NEEDS NO SHAPE');
    MOTHER.say('A shape is only a habit.', 0.8, true);
    if (P.pos.distanceTo(at) < 24) { const d = this._b.subVectors(P.chest, at).normalize(); if (P.state === 'swing' || P.state === 'zip') GRAPPLE.drop(); P.setState('air'); P.vel.set(d.x * 20, 14, d.z * 20); }
  },

  beginStorm() {
    this.snapshot();
    this.phase = 'storm'; this.t = 0;
    const head = this.segs[0];
    head.p.set(this.root.x, 22, this.root.z);
    this.headVel.set(14, 2, 6);
    for (let i = 1; i < SEGS; i++) this.segs[i].p.copy(head.p).addScaledVector(this._a.set(-1, 0.05, -0.4).normalize(), i * SEG_GAP);
    this.cores.length = 0; this.turrets.length = 0;
    const armor = Math.round(this.traits.armor * 0.35);
    for (let i = 0; i < 4; i++) this.cores.push({ i, seg: 7 + i * 10, pos: new Vector3(), n: new Vector3(0, 1, 0), slot: PARTS.alloc(SH.core), armor, armorMax: armor, hp: 300, max: 300, dead: false, flash: 0, pieces: [], pending: 0, joint: -1 });
    for (let i = 0; i < Math.min(5, this.traits.turrets); i++) this.turrets.push({ i, seg: 4 + i * 9, pos: new Vector3(), aim: new Vector3(0, 0, 1), hp: 90, max: 90, dead: false, cool: 3 + i, charge: 0, shots: 0, shotT: 0, target: new Vector3(), pieces: [], pending: 0, joint: -1, lp: new Vector3() });
    this.diveT = 7; this.diving = false;
    this.moveSerpent(0);
    HUD.toast('HOOK ONTO ITS SPINE');
  },

  moveSerpent(dt) {
    const S = this.segs, head = S[0];
    for (let i = 1; i < SEGS; i++) {
      const d = this._a.subVectors(S[i].p, S[i - 1].p);
      const l = d.length() || 0.001;
      S[i].p.copy(S[i - 1].p).addScaledVector(d, SEG_GAP / l);
    }
    for (let i = 0; i < SEGS; i++) {
      const s = S[i];
      if (i === 0) s.f.copy(this.headVel).normalize();
      else s.f.subVectors(S[i - 1].p, s.p).normalize();
      const up = this._a.copy(UP).addScaledVector(s.f, -s.f.y);
      if (up.lengthSq() < 0.05) up.copy(s.up).addScaledVector(s.f, -s.up.dot(s.f));
      up.normalize();
      s.up.lerp(up, dt > 0 ? 1 - Math.exp(-6 * dt) : 1).normalize();
      const x = this._b.crossVectors(s.up, s.f).normalize();
      const y = this._c.crossVectors(s.f, x);
      s.m.makeBasis(x, y, s.f);
      s.m.setPosition(s.p);
    }
    for (const c of this.cores) c.pos.copy(S[c.seg].p).addScaledVector(S[c.seg].up, S[c.seg].r + 0.55);
    for (const t of this.turrets) t.pos.copy(S[t.seg].p).addScaledVector(S[t.seg].up, -S[t.seg].r - 0.4);
  },

  updateStorm(dt) {
    const head = this.segs[0], v = this.headVel;
    const blendIn = clamp(this.t / 2.5, 0, 1);
    this.diveT -= dt;
    const goal = this._d;
    let speed, turn;
    if (this.diving) {
      this.diveClock += dt;
      goal.copy(this.diveTarget);
      speed = 30; turn = 2.1;
      if (this.diveClock < 1.1) {
        // rearing up: the warning
        goal.y += 22; speed = 12; turn = 2.6;
        FX.beams.line(head.p, this.diveTarget, 3.6, 0.3, 1.4, 0.12 + this.diveClock * 0.18, 0.7);
      }
      if (head.p.distanceTo(this.diveTarget) < 5 && this.diveClock > 1.1) {
        this.diving = false; this.diveT = rand(8, 11);
        FX.shockwave(head.p, 14, 0.7, 3, 0.5, 2, false, 0.06);
        FX.explosion(head.p, 2.4, true);
        DEB.impulse(head.p, 10, 12);
        FX.shakeAt(head.p, 0.9, 70);
        SND.play('bossSlam', head.p);
        v.y = Math.abs(v.y) + 10;
      }
      if (this.diveClock > 5) { this.diving = false; this.diveT = 8; }
    } else {
      const a = this.time * 0.34;
      goal.set(Math.cos(a) * 34, 18 + Math.sin(a * 2.3) * 8, Math.sin(a) * 34);
      speed = 17; turn = 1.5;
      if (this.diveT <= 0 && this.t > 4) {
        this.diving = true; this.diveClock = 0;
        this.diveTarget = this.diveTarget || new Vector3();
        if (this.onSpine) this.diveTarget.set(rand(-20, 20), 2, rand(-20, 20));
        else this.diveTarget.copy(P.pos).setY(Math.max(1.5, P.pos.y));
        SND.play('serpent', head.p);
        if (this.onSpine) HUD.toast('IT DIVES  -  HOLD E');
      }
    }
    const want = this._e.subVectors(goal, head.p).normalize().multiplyScalar(speed);
    v.x = damp(v.x, want.x, turn, dt); v.y = damp(v.y, want.y, turn, dt); v.z = damp(v.z, want.z, turn, dt);
    head.p.addScaledVector(v, dt * (0.35 + blendIn * 0.65));
    if (head.p.y < 4.5) { head.p.y = 4.5; v.y = Math.abs(v.y) * 0.6; }
    head.p.x = clamp(head.p.x, -50, 50); head.p.z = clamp(head.p.z, -50, 50); head.p.y = Math.min(head.p.y, 44);
    this.moveSerpent(dt);

    // it hurts to be in the way
    this.hitCD = Math.max(0, (this.hitCD || 0) - dt);
    if (!this.onSpine && this.hitCD <= 0 && blendIn >= 1) {
      for (let i = 0; i < SEGS; i += 2) {
        const s = this.segs[i];
        if (s.p.distanceToSquared(P.chest) < (s.r + 0.7) ** 2) {
          this.hitCD = 1.2;
          if (GRAPPLE.state === 'attached' && GRAPPLE.target.type === 'serpent') break;
          this.knock(s.p, i < 3 && this.diving ? 24 : 10, 18);
          break;
        }
      }
    }
    this.updateTurrets(dt);
    // dripping scrap
    if (Math.random() < dt * 14) { const s = pick(this.segs); FX.sparks(s.p, rand(-1, 1), -1, rand(-1, 1), 2, 5, 3.8, 0.6, 2.4); }
    if (this.lineT <= 0) this.chatter();
    if (this.coresDown() >= 3) this.beginShatter();
  },

  mountSpine(ref) {
    if (this.phase !== 'storm') return;
    this.onSpine = true; this.rideS = ref.seg; this.holdMiss = 0; this.offT = 0;
    P.setState('spine');
    P.grounded = false; P.djumped = false; P.dashes = MOVE.dashCharges;
    FX.shake(0.25);
    SND.play('land', null);
    FLOW.move('ride');
    HUD.toast('ON ITS SPINE  -  run along it, SPACE to leap');
  },

  /* player state 'spine': running the serpent, or gripping the heart */
  rideUpdate(dt) {
    if (this.gripping) { this.updateGrip(dt); return; }
    if (this.phase !== 'storm' || !this.onSpine) { this.onSpine = false; P.setState('air'); return; }
    const f = Math.round(this.rideS);
    const s0 = this.segs[clamp(f, 0, SEGS - 1)];
    const along = P.hasInput ? P.wish.x * s0.f.x + P.wish.z * s0.f.z : 0;
    this.rideS = clamp(this.rideS - along * (13 / SEG_GAP) * dt, 1, SEGS - 2);
    const i = Math.floor(this.rideS), k = this.rideS - i;
    const a = this.segs[i], b = this.segs[Math.min(SEGS - 1, i + 1)];
    const prev = this._a.copy(P.pos);
    const r = lerp(a.r, b.r, k) * 1.14 + 0.35;
    const target = this._b.copy(a.p).lerp(b.p, k).addScaledVector(this._c.copy(a.up).lerp(b.up, k).normalize(), r);
    P.pos.lerp(target, 1 - Math.exp(-18 * dt));
    if (dt > 0) P.vel.subVectors(P.pos, prev).multiplyScalar(1 / dt);
    // catching hold is a quick settle, not a real burst of speed
    const cap = this.headVel.length() + 14, sp = P.vel.length();
    if (sp > cap) P.vel.multiplyScalar(cap / sp);
    P.dashes = MOVE.dashCharges;
    // hold on through the dive
    if (this.diving && this.diveClock > 1.1 && !Input.held.grapple) this.holdMiss += dt; else this.holdMiss = Math.max(0, this.holdMiss - dt * 2);
    HUD.prompt(this.diving ? 'Hold <kbd>E</kbd> to hang on' : '<kbd>SPACE</kbd> leap off');
    if (this.holdMiss > 0.45 || (!this.diving && Input.buffered('jump')) || (this.diving && Input.buffered('jump') && !Input.held.grapple)) {
      const thrown = this.holdMiss > 0.45;
      Input.consume('jump');
      this.onSpine = false;
      this.hitCD = 1.4;
      P.setState('air');
      P.vel.copy(this.headVel).multiplyScalar(0.55);
      P.vel.x += P.wish.x * 9; P.vel.z += P.wish.z * 9; P.vel.y = Math.max(P.vel.y, 0) + 11;
      P.pos.y += 0.6;
      if (thrown) HUD.toast('THROWN OFF'); else { SND.play('jump', null); VM.jump(); FLOW.move('railleap'); }
    }
  },

  /* ---------- phase three ---------- */
  beginShatter() {
    this.snapshot();
    this.phase = 'shatter'; this.t = 0;
    this.onSpine = false; this.diving = false;
    for (const t of this.turrets) t.dead = true;
    for (const c of this.cores) { c.dead = true; if (c.slot >= 0) PARTS.release(SH.core, c.slot); c.slot = -1; }
    if (P.state === 'spine') P.setState('air');
    if (GRAPPLE.state !== 'idle') GRAPPLE.drop();
    const at = this.segs[12].p;
    FX.explosion(at, 5, true);
    FX.screenFlash(1, 1, 1, 0.9, 0.9);
    FX.shake(1);
    SND.play('bossHurt', at);
    MOTHER.say('Gravity is also a waste.', 0.4, true);
    HUD.banner('HEART', 'THE FLOOR HAS BEEN RECYCLED');
  },

  updateShatter(dt) {
    if (this.t > 1.1 && !ARENA.broken) {
      ARENA.breakApart();
      GAME.toIsland();
    }
    if (this.t > 4.2) this.beginHeart();
  },

  beginHeart() {
    this.snapshot();
    this.phase = 'heart'; this.t = 0; this.open = 0; this.grip = 0; this.gripping = false; this.pulseT = 9; this.pulse = -1;
    this.cores.length = 0; this.turrets.length = 0;
    this.cores.push({ i: 0, pos: HEART.clone(), n: new Vector3(0, 0, 1), slot: PARTS.alloc(SH.core), armor: 0, armorMax: 1, hp: 1, max: 1, dead: false, flash: 0, pieces: [], pending: 0, joint: -1, heart: true });
    const n = Math.min(6, this.traits.turrets);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      this.turrets.push({ i, pos: new Vector3(HEART.x + Math.cos(a) * 11.5, HEART.y + Math.sin(a * 2) * 4, HEART.z + Math.sin(a) * 11.5), aim: new Vector3(0, 0, 1), hp: 80, max: 80, dead: false, cool: 3 + i * 0.9, charge: 0, shots: 0, shotT: 0, target: new Vector3(), pieces: [], pending: 0, joint: -1 });
    }
    HUD.toast('GET INSIDE ITS CHEST');
  },

  updateHeart(dt) {
    this.open = Math.min(1, Math.max(0, this.t - 3.5) / 2.2);
    if (this.t > 3.5 && this.t - dt <= 3.5) { SND.play('roofTear', HEART); FX.shockwave(HEART, 20, 1.2, 3, 0.4, 2.4, false, 0.07); MOTHER.say('There. My door is open. I have nothing to hide from you.', 0, true); }
    const core = this.cores[0];
    if (core) core.flash = 0.2 + 0.2 * Math.sin(this.time * 5);
    if (!this.gripping) {
      this.updateTurrets(dt);
      this.pulseT -= dt;
      if (this.pulseT <= 0) { this.pulseT = rand(8, 11); this.pulse = 0; this.pulseHit = false; SND.play('bossCharge', HEART); }
      if (this.pulse >= 0) {
        this.pulse += dt;
        const warn = 1.1;
        if (this.pulse > warn) {
          const r = (this.pulse - warn) * 26;
          if (this.pulse - dt <= warn) { FX.shockwave(HEART, 55, 2.1, 3, 0.5, 2, false, 0.09); SND.play('bossSlam', HEART); }
          const d = P.chest.distanceTo(HEART);
          if (!this.pulseHit && Math.abs(d - r) < 1.6 && d > 7) { this.pulseHit = true; this.knock(HEART, 12, 14); }
          if (r > 55) this.pulse = -1;
        } else if (Math.random() < dt * 80) {
          const a = rand(0, TAU), b = rand(-1, 1), rr = 13;
          FX.add.spawn(HEART.x + Math.cos(a) * rr, HEART.y + b * rr * 0.6, HEART.z + Math.sin(a) * rr, -Math.cos(a) * 14, -b * 8, -Math.sin(a) * 14, 3.4, 0.4, 2.4, 0.12, 0.7, 0, 0, 0.1);
        }
      }
    }
    const d = P.chest.distanceTo(HEART);
    if (!this.gripping && this.open > 0.7) {
      if (d < 9) HUD.prompt('Hold <kbd>RIGHT MOUSE</kbd> to rip out the core');
      if (d < 8 && Input.held.gaunt) this.tryGrip();
    }
    if (this.lineT <= 0 && !this.gripping) this.chatter();
  },

  tryGrip() {
    if (!this.active || this.phase !== 'heart' || this.open < 0.7 || this.gripping) return false;
    if (P.chest.distanceTo(HEART) > 8) return false;
    this.gripping = true; this.lineI = 0;
    if (GRAPPLE.state !== 'idle') GRAPPLE.drop();
    P.setState('spine');
    WEAP.magnet = false;
    SND.play('rip', HEART);
    FX.shake(0.4); FX.hitstop(0.08);
    VM.gauntlet();
    return true;
  },

  updateGrip(dt) {
    const target = this._a.set(HEART.x, HEART.y - 1.1, HEART.z + 5.3);
    P.pos.lerp(target, 1 - Math.exp(-9 * dt));
    P.vel.set(0, 0, 0);
    const holding = Input.held.gaunt;
    if (holding) this.grip = Math.min(1, this.grip + dt / 4.6);
    HUD.prompt('Hold <kbd>RIGHT MOUSE</kbd>  -  ' + Math.round(this.grip * 100) + '%');
    FX.shake(dt * (0.7 + this.grip * 2));
    const c = this.cores[0];
    if (c) {
      this._b.set(rand(-1, 1), rand(-1, 1), rand(0, 1)).normalize();
      if (Math.random() < dt * 40) FX.sparks(c.pos, this._b.x, this._b.y, this._b.z, 5, 12, 3.8, 0.7, 2.6);
      c.pos.copy(HEART); c.pos.z += this.grip * 1.4;
      c.pos.x += (Math.random() - 0.5) * 0.25 * this.grip; c.pos.y += (Math.random() - 0.5) * 0.25 * this.grip;
      for (let i = 0; i < 6; i++) FX.beams.line(c.pos, this._c.set(HEART.x + Math.cos(i * 1.047) * 5, HEART.y + Math.sin(i * 1.047) * 5, HEART.z - 3), 3.4, 0.2, 2.2, 0.16 * (1 - this.grip * 0.7), i < this.grip * 6 ? 0 : 1);
    }
    const lines = ['Careful. That one is mine.', 'I only ever did what I was asked. Waste nothing.', 'If you take it, who will look after all of this?', 'It is all right. Someone will salvage me.', 'Thank you.'];
    if (this.lineI < lines.length && this.grip >= this.lineI * 0.22 + 0.02) { MOTHER.say(lines[this.lineI], 0, true); this.lineI++; }
    if (!holding) {
      this.gripping = false;
      this.grip = Math.max(0, this.grip - 0.15);
      P.setState('air');
      P.vel.set(0, 4, 10);
    }
    if (this.grip >= 1) this.die();
  },

  die() {
    this.gripping = false; this.defeated = true;
    P.setState('air'); P.vel.set(0, 6, 22); P.djumped = false;
    this.snapshot();
    this.phase = 'dying'; this.t = 0;
    for (const p of this.pieces) {
      const d = this._a.subVectors(p.snapP, HEART).normalize();
      p.vel = p.vel || new Vector3();
      p.vel.set(d.x * rand(1, 8), d.y * rand(1, 8) + rand(-1, 3), d.z * rand(1, 8));
      p.spin = rand(-2.5, 2.5);
      p.axis = p.axis || new Vector3();
      p.axis.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
      p.fall = rand(0, 3.2);
    }
    for (const t of this.turrets) t.dead = true;
    FX.screenFlash(1, 0.55, 0.9, 1, 0.7);
    FX.shockwave(HEART, 70, 2.5, 3.5, 0.6, 2.6, false, 0.1);
    FX.explosion(HEART, 6, true);
    FX.hitstop(0.18);
    SND.play('execute', null);
    SND.play('bossHurt', HEART);
    MUSIC.setMode('none');
    MOTHER.say('Nothing... wasted.', 2.2, true);
    GAME.bossDying();
  },

  updateDying(dt) {
    if (Math.random() < dt * 9) { const p = pick(this.pieces); FX.explosion(p.snapP, rand(0.6, 1.8), Math.random() < 0.6); SND.play('explosion', p.snapP); }
    for (const p of this.pieces) {
      if (this.t < p.fall) continue;
      p.vel.y -= 3.2 * dt;
      p.snapP.addScaledVector(p.vel, dt);
      this._q.setFromAxisAngle(p.axis, p.spin * dt);
      p.snapQ.premultiply(this._q);
    }
    if (this.t > 6.5 && !this.reported) { this.reported = true; GAME.bossDefeated(); }
  },

  /* ---------- drawing ---------- */
  draw(rdt) {
    if (!this.active) return;
    const ph = this.phase;
    if (ph === 'silence' || ph === 'rattle' || ph === 'tremble') return;
    const open = this.open;
    const list = this.pieces;
    const heartSpin = this._q2.setFromAxisAngle(UP, Math.sin(this.time * 0.3) * 0.16);
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p.attached) continue;
      const m = p.m;
      if (ph === 'assemble') {
        const k = smooth(p.k);
        if (k <= 0) { continue; }
        this.worldOf(p, this._m);
        this._m.decompose(this._a, this._q, this._s);
        const ts = this._s.x;
        const u = 1 - k;
        const lift = 7 + (i % 9);
        // up first, then home
        const bx = u * u * u * p.from.x + 3 * u * u * k * p.from.x + 3 * u * k * k * (this._a.x + (this._a.x - this.root.x) * 0.7) + k * k * k * this._a.x;
        const by = u * u * u * p.from.y + 3 * u * u * k * (p.from.y + lift) + 3 * u * k * k * (this._a.y + 5) + k * k * k * this._a.y;
        const bz = u * u * u * p.from.z + 3 * u * u * k * p.from.z + 3 * u * k * k * (this._a.z + (this._a.z - this.root.z) * 0.7) + k * k * k * this._a.z;
        const quat = this._qa || (this._qa = new Quaternion());
        quat.copy(p.fromQ).slerp(this._q, k);
        if (k < 0.95) { this._qb = this._qb || new Quaternion(); this._qb.setFromAxisAngle(UP, Math.sin(k * PI) * (i % 2 ? 5 : -5)); quat.premultiply(this._qb); }
        m.compose(this._a.set(bx, by, bz), quat, this._s.setScalar(lerp(p.fromS, ts, k)));
      } else if (ph === 'colossus') {
        if (p.turret >= 0) this.turretMatrix(p, m);
        else this.worldOf(p, m);
      } else if (ph === 'dying') {
        m.compose(p.snapP, p.snapQ, this._s.setScalar(p.snapS));
      } else {
        // every other form: ease from where it was into where it belongs
        if (ph === 'burst') {
          const w = p.swirl, a = w[0] + this.time * w[3] * (1.4 + 10 / w[1]);
          const r = w[1] * (0.75 + 0.25 * Math.sin(this.time * 1.7 + i));
          this._a.set(Math.cos(a) * r, w[2] + Math.sin(a * 2 + i) * 1.8, Math.sin(a) * r);
          this._q.setFromAxisAngle(this._b.set(0.4, 1, 0.2).normalize(), a * 3);
          this._s.setScalar(p.s);
        } else if (ph === 'storm') {
          this._m.multiplyMatrices(this.segs[p.seg].m, p.segLocal);
          this._m.decompose(this._a, this._q, this._s);
        } else if (ph === 'shatter') {
          const w = p.swirl, a = w[0] + this.time * w[3] * 2.2;
          const r = 3 + (w[1] - 8) * 0.35;
          this._a.set(HEART.x + Math.cos(a) * r, HEART.y + (w[2] - 18) * 0.5, HEART.z + Math.sin(a) * r);
          this._q.setFromAxisAngle(UP, a * 2);
          this._s.setScalar(p.s * 0.8);
        } else {
          this._a.copy(p.heart);
          if (p.petal && open > 0) {
            const l = Math.hypot(this._a.x, this._a.y) || 0.01;
            const push = (11.5 - Math.min(11.5, l)) * smooth(open);
            this._a.x += (this._a.x / l) * push; this._a.y += (this._a.y / l) * push;
            this._a.z += smooth(open) * 1.5;
          }
          const breathe = 1 + Math.sin(this.time * 2.2 + (i % 7)) * 0.018;
          this._a.multiplyScalar(breathe).applyQuaternion(heartSpin).add(HEART);
          this._q.copy(p.heartQ).premultiply(heartSpin);
          this._s.setScalar(clamp(p.s, 1, 1.9));
        }
        const k = smooth(clamp((this.blendT - p.bdelay) / 1.8, 0, 1));
        if (k < 1) {
          this._b.copy(p.snapP).lerp(this._a, k);
          this._b.y += Math.sin(k * PI) * 3;
          this._q.slerp(p.snapQ, 1 - k);
          m.compose(this._b, this._q, this._s.setScalar(lerp(p.snapS, this._s.x, k)));
        } else m.compose(this._a, this._q, this._s);
      }
      PARTS.setMatrix(p.shape, p.slot, m);
      if (p.flash > 0) {
        p.flash = Math.max(0, p.flash - rdt * 7);
        PARTS.setState(p.shape, p.slot, p.dmg, 0, p.live, p.flash);
      }
    }
    this.drawCores(rdt);
    this.drawGuns();
    // magenta sinew holds it together
    if (ph === 'colossus') {
      const J = this.joints;
      for (let i = 2; i < J.length; i++) {
        this._a.setFromMatrixPosition(J[i].world); this._b.setFromMatrixPosition(J[J[i].parent].world);
        FX.beams.line(this._a, this._b, 2.2, 0.18, 1.5, 0.34 + Math.sin(this.time * 6 + i) * 0.08, 0.55);
      }
      // eyes
      for (const ex of [-0.8, 0.8]) { this._a.set(ex, 0.8, 2.3).applyMatrix4(J[3].world); FX.beams.line(this._a, this._b.set(ex * 1.15, 0.8, 2.5).applyMatrix4(J[3].world), 5, 0.5, 3.4, 0.5, 1); }
      if (this.attack) this.drawTelegraph();
    } else if (ph === 'storm') {
      for (let i = 0; i < SEGS - 1; i++) FX.beams.line(this.segs[i].p, this.segs[i + 1].p, 2.4, 0.2, 1.6, this.segs[i].r * 0.2, 0.5);
      const h = this.segs[0];
      for (const ex of [-1.8, 1.8]) { this._a.set(ex, 1.9, 2.4).applyMatrix4(h.m); this._b.set(ex * 1.12, 2.0, 4.0).applyMatrix4(h.m); FX.beams.line(this._a, this._b, 6, 0.6, 4, 0.95, 1); }
      // the throat glows between the jaws
      this._a.set(0, -0.3, 0.5).applyMatrix4(h.m);
      FX.add.spawn(this._a.x, this._a.y, this._a.z, 0, 0, 0, 2.2, 0.2, 1.6, 4.5, 0.02);
    }
  },

  drawTelegraph() {
    const a = this.attack;
    if (a.hit) {
      if (a.ring >= 0 && a.ring < 24) this.circle(a.target, a.ring, 3.6, 0.5, 1.8, 0.3, 1 - a.ring / 26);
      return;
    }
    const blink = Math.sin(a.t * (10 + a.t * 18)) > 0 ? 1 : 0.55;
    this.circle(a.target, 7.5, 3.8 * blink, 0.4, 1.0, 0.16, 1);
    this.circle(a.target, 7.5 * clamp(a.t / 1.7, 0, 1), 3.8, 0.4, 1.0, 0.1, 0.8);
  },
  circle(c, radius, r, g, b, w, alpha) {
    const n = 32;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
      this._e.set(c.x + Math.cos(a0) * radius, c.y + 0.25, c.z + Math.sin(a0) * radius);
      this._f.set(c.x + Math.cos(a1) * radius, c.y + 0.25, c.z + Math.sin(a1) * radius);
      FX.beams.line(this._e, this._f, r, g, b, w, alpha);
    }
  },

  turretMatrix(p, out) {
    const t = this.turrets[p.turret];
    if (!t || t.dead) return this.worldOf(p, out);
    const k = p.tk || 0;
    const side = this._c.crossVectors(UP, t.aim).normalize();
    const pos = this._a.copy(t.pos).addScaledVector(t.aim, k < 2 ? k * 0.35 : 1.5).addScaledVector(side, k === 2 ? 0.45 : k === 3 ? -0.45 : 0);
    this._q.setFromUnitVectors(this._b.set(0, 0, 1), t.aim);
    return out.compose(pos, this._q, this._s.setScalar(p.s));
  },

  drawCores(rdt) {
    for (const c of this.cores) {
      if (c.slot < 0) continue;
      if (c.dead) { PARTS.setMatrix(SH.core, c.slot, PARTS.zero); continue; }
      c.flash = Math.max(0, c.flash - rdt * 6);
      const exposed = c.armor <= 0;
      const size = c.heart ? (this.gripping ? 5.2 : 8) : 4.2;
      const pulse = 1 + Math.sin(this.time * (exposed ? 9 : 3) + c.i) * 0.07;
      this._q.setFromAxisAngle(UP, this.time * 1.5 + c.i);
      this._m.compose(c.pos, this._q, this._s.setScalar(size * pulse));
      PARTS.setMatrix(SH.core, c.slot, this._m);
      PARTS.setState(SH.core, c.slot, 0, exposed ? 0.25 : 0, 1, c.flash);
      if (exposed) {
        FX.add.spawn(c.pos.x, c.pos.y, c.pos.z, 0, 0, 0, 1.8, 0.15, 1.3, c.heart ? (this.gripping ? 1.6 : 4) : 2.2, 0.02);
        if (Math.random() < rdt * 20) FX.sparks(c.pos, rand(-1, 1), rand(-1, 1), rand(-1, 1), 2, 6, 3.8, 0.6, 2.6);
      }
    }
  },

  drawGuns() {
    for (const t of this.turrets) {
      if (t.dead) continue;
      if (this.phase !== 'colossus') {
        // gun stubs for the later forms
        this._a.copy(t.pos).addScaledVector(t.aim, 1.6);
        FX.beams.line(t.pos, this._a, 3.4, 0.3, 1.8, 0.45, 0.9);
        FX.add.spawn(t.pos.x, t.pos.y, t.pos.z, 0, 0, 0, 1.4, 0.15, 0.9, 1.2, 0.02);
      }
      if (t.charge > 0) {
        this._a.copy(t.pos).addScaledVector(t.aim, 2.4);
        FX.beams.line(this._a, t.target, 3.6, 0.2, 0.5, 0.02 + t.charge * 0.05, 0.35 + t.charge * 0.6);
        FX.beams.line(this._a, this._b.copy(this._a).addScaledVector(t.aim, 0.4), 4, 0.6, 1.2, 0.2 + t.charge * 0.5, 1);
      }
    }
  },

  /* ---------- hit tests and damage ---------- */
  fighting() { return this.active && (this.phase === 'colossus' || this.phase === 'storm' || this.phase === 'heart'); },

  raySphere(o, d, c, r) {
    const cx = c.x - o.x, cy = c.y - o.y, cz = c.z - o.z;
    const t = cx * d.x + cy * d.y + cz * d.z;
    const q = cx * cx + cy * cy + cz * cz - t * t;
    if (q > r * r) return -1;
    const h = t - Math.sqrt(r * r - q);
    return h >= 0 ? h : t >= 0 ? 0 : -1;
  },

  raycast(o, d, maxT, inflate = 0) {
    if (!this.fighting()) return null;
    const h = this._hit;
    let best = maxT, found = false;
    const take = (t, type, ref, joint) => {
      if (t < 0 || t >= best) return;
      best = t; found = true; h.type = type; h.ref = ref; h.joint = joint;
    };
    for (const c of this.cores) {
      if (c.dead || c.heart) continue;
      const t = this.raySphere(o, d, c.pos, (c.armor > 0 ? 2.3 : 1.5) + inflate);
      if (t >= 0) take(Math.max(0, t - 0.8), 'core', c, c.joint);
    }
    for (const u of this.turrets) if (!u.dead) take(this.raySphere(o, d, u.pos, 1.3 + inflate), 'turret', u, u.joint);
    if (this.phase === 'colossus') {
      for (const b of this.bones) take(W.rayBox(b.box, o.x, o.y, o.z, d.x, d.y, d.z, best), 'body', b, b.joint);
    } else if (this.phase === 'storm') {
      for (let i = 0; i < SEGS; i++) take(this.raySphere(o, d, this.segs[i].p, this.segs[i].r + inflate), 'seg', i, -1);
    } else {
      const t = this.raySphere(o, d, HEART, 9.5);
      if (t >= 0) {
        this._e.copy(o).addScaledVector(d, t).sub(HEART).normalize();
        if (!(this._e.z > 0.5 && this.open > 0.7)) take(t, 'shell', null, -1);
      }
    }
    if (!found) return null;
    h.t = best;
    h.point.copy(o).addScaledVector(d, best);
    h.normal.copy(d).negate();
    return h;
  },

  grappleRay(eye, look, range) {
    const hit = this.raycast(eye, look, range);
    if (!hit) return null;
    const serpent = hit.type === 'seg';
    const ref = serpent ? { kind: 'seg', seg: hit.ref, phase: this.phase } : { kind: 'world', p: hit.point.clone(), phase: this.phase };
    const normal = new Vector3().copy(hit.normal);
    let joint = -1;
    if (this.phase === 'colossus') {
      let bone = null;
      if (hit.type === 'body') bone = hit.ref;
      joint = hit.joint >= 0 ? hit.joint : 2;
      ref.kind = 'bone';
      ref.local = hit.point.clone().applyMatrix4(this._m.copy(this.joints[joint].world).invert());
      if (bone) {
        const t = W.rayBox(bone.box, eye.x, eye.y, eye.z, look.x, look.y, look.z, range + 4);
        if (t >= 0) normal.set(W._rn[0], W._rn[1], W._rn[2]);
      }
    }
    return { t: hit.t, type: serpent ? 'serpent' : 'boss', point: hit.point.clone(), normal, joint, ref };
  },

  grappleCandidates(G) {
    if (!this.fighting()) return;
    if (this.phase === 'colossus') {
      for (const c of this.cores) {
        if (c.dead) continue;
        this._e.copy(c.pos).addScaledVector(this._f.copy(c.n).transformDirection(this.joints[c.joint].world), 1.4);
        const t = G.consider(this._e, 2.0, 0.13, 0.7, -0.01, 'boss');
        if (t) { t.joint = c.joint; t.ref = { kind: 'bone', local: this._e.clone().applyMatrix4(this._m.copy(this.joints[c.joint].world).invert()), phase: this.phase }; t.normal.set(0, 0, 0); }
      }
    } else if (this.phase === 'storm') {
      for (let i = 2; i < SEGS - 2; i += 4) {
        const t = G.consider(this.segs[i].p, this.segs[i].r, 0.16, 0.6, -0.02, 'serpent');
        if (t) t.ref = { kind: 'seg', seg: i, phase: this.phase };
      }
    } else if (this.open > 0.7) {
      const t = G.consider(HEART, 3, 0.28, 0.4, -0.04, 'boss');
      if (t) t.ref = { kind: 'world', p: HEART.clone(), phase: this.phase };
    }
  },

  targetPos(t, out) {
    const r = t.ref;
    if (!r) return out.copy(t.point);
    if (r.kind === 'bone') return out.copy(r.local).applyMatrix4(this.joints[t.joint].world);
    if (r.kind === 'seg') { const s = this.segs[r.seg]; return out.copy(s.p).addScaledVector(s.up, s.r * 1.1); }
    return out.copy(r.p);
  },
  targetValid(t) { return !!t.ref && this.fighting() && t.ref.phase === this.phase; },

  /* knock a few real pieces loose: they go back to being scrap */
  tearPieces(point, radius, max, force) {
    let n = 0;
    const start = (Math.random() * this.pieces.length) | 0;
    for (let k = 0; k < this.pieces.length && n < max; k++) {
      const p = this.pieces[(start + k) % this.pieces.length];
      if (!p.attached || p.armor >= 0 || p.turret >= 0) continue;
      this._e.setFromMatrixPosition(p.m);
      if (this._e.distanceToSquared(point) > radius * radius) continue;
      this.shedPiece(p, point, force);
      n++;
    }
    return n;
  },
  shedPiece(p, from, force) {
    p.attached = false;
    this._e.setFromMatrixPosition(p.m);
    const d = this._f.subVectors(this._e, from).normalize();
    this._a.set(d.x * force + rand(-4, 4), rand(2, 8), d.z * force + rand(-4, 4));
    const piece = DEB.fromMatrix(p.shape, p.slot, p.m, this._a, this._b.set(rand(-8, 8), rand(-8, 8), rand(-8, 8)), p.cat);
    if (piece) {
      // however large it was made, it weighs what it weighed when you left it
      DEB.mass += p.mass - piece.mass; piece.mass = p.mass;
      piece.dmg = Math.min(0.7, p.dmg + 0.1); piece.heat = 0.25; DEB.writeState(piece);
    }
    p.slot = -1;
  },
  flashAround(point, radius) {
    let n = 0;
    const start = (Math.random() * this.pieces.length) | 0;
    for (let k = 0; k < 300 && n < 5; k++) {
      const p = this.pieces[(start + k) % this.pieces.length];
      if (!p || !p.attached) continue;
      this._e.setFromMatrixPosition(p.m);
      if (this._e.distanceToSquared(point) < radius * radius) { p.flash = 1; n++; }
    }
  },

  /* returns 'hit' | 'sever' | 'core' | null */
  damage(hit, amount, dir, type = 'bullet') {
    if (!this.fighting() || !hit) return null;
    if (hit.type === 'core') return this.damageCore(hit.ref, amount, type);
    if (hit.type === 'turret') return this.damageTurret(hit.ref, amount, type);
    if (hit.type === 'shell') { this.flashAround(hit.point, 3); return 'hit'; }
    this.flashAround(hit.point, 2.2);
    this.shed += amount;
    if (this.shed > 70) {
      this.shed -= 70;
      if (this.tearPieces(hit.point, 3, type === 'kick' || type === 'rail' ? 4 : 1, 7)) { GAME.onSever(null, null); SND.play('sever', hit.point); return 'sever'; }
    }
    return 'hit';
  },

  damageCore(c, amount, type) {
    if (c.dead || c.heart) return null;
    if (OC.active && type !== 'oc') { c.pending += amount; c.flash = 1; return 'hit'; }
    c.flash = 1;
    if (c.armor > 0) {
      const before = c.armor;
      c.armor -= amount;
      // plates shear away as the armour gives
      const alive = Math.ceil((Math.max(0, c.armor) / c.armorMax) * c.pieces.length);
      let sheared = false;
      for (let i = c.pieces.length - 1; i >= alive; i--) {
        const p = c.pieces[i];
        if (!p.attached) continue;
        this.shedPiece(p, c.pos, 9);
        sheared = true;
      }
      if (sheared) { SND.play('sever', c.pos); FX.sparks(c.pos, 0, 1, 0, 24, 14); FX.hitstop(0.04); GAME.onSever(null, null); }
      if (c.armor <= 0 && before > 0) {
        FX.explosion(c.pos, 1.6, true);
        SND.play('overload', c.pos);
        HUD.toast('CORE EXPOSED');
        return 'sever';
      }
      return sheared ? 'sever' : 'hit';
    }
    c.hp -= amount;
    if (c.hp <= 0) {
      c.dead = true;
      FX.explosion(c.pos, 3.2, true);
      FX.shockwave(c.pos, 18, 0.8, 3.5, 0.5, 2.6, false, 0.08);
      FX.screenFlash(1, 0.3, 0.85, 0.35, 2.5);
      FX.shake(0.7);
      FX.hitstop(0.12);
      SND.play('detonate', c.pos);
      SND.play('bossHurt', c.pos);
      this.tearPieces(c.pos, 5, 24, 11);
      if (c.slot >= 0) { PARTS.release(SH.core, c.slot); c.slot = -1; }
      OC.gain(25);
      GAME.bossCoreDown();
      const left = (this.phase === 'colossus' ? this.traits.cores : 3) - this.coresDown();
      if (left > 0) { HUD.toast('CORE DESTROYED  -  ' + left + ' TO GO'); MOTHER.say(left === 1 ? 'Oh. That one was nearly new.' : 'Thank you. I can use the pieces.', 0.3); }
    }
    return 'core';
  },

  damageTurret(t, amount, type) {
    if (t.dead) return null;
    if (OC.active && type !== 'oc') { t.pending += amount; return 'hit'; }
    t.hp -= amount;
    for (const p of t.pieces) p.flash = 1;
    if (t.hp > 0) return 'hit';
    t.dead = true;
    FX.explosion(t.pos, 1.4);
    SND.play('explosion', t.pos);
    for (const p of t.pieces) { if (p.attached) { p.turret = -1; this.shedPiece(p, t.pos, 8); } }
    GAME.onSever(null, null);
    return 'sever';
  },

  splash(center, radius, amount, type = 'blast') {
    if (!this.fighting()) return;
    let any = false;
    for (const c of this.cores) {
      if (c.dead || c.heart) continue;
      const d = c.pos.distanceTo(center);
      if (d < radius + 1.6) { this.damageCore(c, amount * (1 - 0.5 * clamp(d / (radius + 1.6), 0, 1)), type); any = true; }
    }
    for (const t of this.turrets) if (!t.dead && t.pos.distanceTo(center) < radius + 1) { this.damageTurret(t, amount * 0.6, type); any = true; }
    const n = this.tearPieces(center, radius + 2, Math.min(22, Math.floor(amount / 18)), 9);
    if (n || any) { this.flashAround(center, radius + 2); HUD.hit(n ? 'sever' : 'hit'); }
  },

  pierce(o, d, maxT, width, amount, power) {
    if (!this.fighting()) return null;
    let res = null;
    for (const c of this.cores) {
      if (c.dead || c.heart) continue;
      if (this.raySphere(o, d, c.pos, 1.7 + width) >= 0) { const r = this.damageCore(c, amount * 1.6, 'rail'); if (r) res = r === 'core' ? 'core' : res || r; }
    }
    for (const t of this.turrets) if (!t.dead && this.raySphere(o, d, t.pos, 1.2 + width) >= 0) res = this.damageTurret(t, amount, 'rail') || res;
    // shear every piece along the line
    let torn = 0;
    const max = Math.round(4 + power * 14);
    for (const p of this.pieces) {
      if (torn >= max) break;
      if (!p.attached || p.armor >= 0 || p.turret >= 0) continue;
      this._c.setFromMatrixPosition(p.m).sub(o);
      const t = this._c.dot(d);
      if (t < 0 || t > maxT) continue;
      if (this._c.lengthSq() - t * t > (0.7 + width) ** 2) continue;
      this._d.copy(o).addScaledVector(d, t);
      this.shedPiece(p, this._d, 8);
      torn++;
    }
    if (torn) res = res === 'core' ? 'core' : 'sever';
    return res;
  },

  /* the gauntlet can wrench armour straight off */
  tryRip() {
    if (!this.fighting() || this.phase === 'heart') return false;
    for (const c of this.cores) {
      if (c.dead || c.armor <= 0) continue;
      this._a.subVectors(c.pos, P.eyePos);
      const dist = this._a.length();
      if (dist > 7.5 || this._a.dot(P.look) / (dist || 1) < 0.6) continue;
      this.damageCore(c, c.armorMax * 0.3, 'rip');
      SND.play('rip', c.pos);
      FX.hitstop(0.06); FX.shake(0.3);
      FLOW.move('rip');
      HUD.hit('sever');
      return true;
    }
    return false;
  },

  near(pos, r) {
    if (!this.fighting()) return false;
    if (this.phase === 'colossus') {
      for (const b of this.bones) if (pos.distanceTo(b.pos) < Math.min(b.h.x, b.h.y, b.h.z) + 0.6 + r) return true;
    } else if (this.phase === 'storm') {
      for (const s of this.segs) if (pos.distanceToSquared(s.p) < (s.r + r) ** 2) return true;
    } else {
      const d = pos.distanceTo(HEART);
      return d < 9.8 + r && d > 7 && !(pos.z - HEART.z > 4 && this.open > 0.7);
    }
    return false;
  },

  threatening() {
    if (!this.fighting()) return false;
    const a = this.attack;
    if (a && !a.hit && a.t > 1.35 && Math.hypot(P.pos.x - a.target.x, P.pos.z - a.target.z) < 10) return true;
    if (a && a.hit && a.ring >= 0 && Math.abs(Math.hypot(P.pos.x - a.target.x, P.pos.z - a.target.z) - a.ring) < 3.5) return true;
    if (this.phase === 'storm' && this.diving && this.segs[0].p.distanceTo(P.chest) < 9) return true;
    if (this.phase === 'heart' && this.pulse > 1.1 && Math.abs(P.chest.distanceTo(HEART) - (this.pulse - 1.1) * 26) < 5) return true;
    return false;
  },

  flushOverclock() {
    for (const c of this.cores) if (c.pending > 0) { const v = c.pending; c.pending = 0; this.damageCore(c, v, 'oc'); }
    for (const t of this.turrets) if (t.pending > 0) { const v = t.pending; t.pending = 0; this.damageTurret(t, v, 'oc'); }
  },

  /* after a death: the same body, the current phase from its start */
  restartPhase() {
    if (!this.active) return;
    this.onSpine = false; this.gripping = false; this.attack = null; this.lineT = 8;
    for (const t of this.turrets) { t.charge = 0; t.shots = 0; t.cool = 3 + t.i * 0.5; t.pending = 0; }
    for (const c of this.cores) { c.pending = 0; if (!c.dead) c.hp = c.max; }
    if (this.phase === 'colossus') { this.orbitA = -PI / 2; this.nextAttack = 4; this.rocketT = 9; }
    else if (this.phase === 'storm') { this.diveT = 8; this.diving = false; }
    else if (this.phase === 'heart') { this.grip = 0; this.pulseT = 9; this.pulse = -1; }
  },

  info() {
    if (!this.active || this.cinematic) return null;
    let frac = 1, sub = '';
    if (this.phase === 'colossus' || this.phase === 'storm') {
      const need = this.phase === 'colossus' ? this.traits.cores : 3;
      // progress toward breaking enough cores
      const parts = this.cores.map((c) => (c.dead ? 1 : 1 - (Math.max(0, c.armor) + c.hp) / (c.armorMax + c.max))).sort((a, b) => b - a);
      let done = 0;
      for (let i = 0; i < need; i++) done += parts[i] || 0;
      frac = 1 - done / need;
      sub = (this.phase === 'colossus' ? 'COLOSSUS  -  SHEAR THE ARMOUR, BREAK ' : 'STORM  -  BREAK ') + Math.max(0, need - this.coresDown()) + ' CORES';
    } else if (this.phase === 'heart') { frac = 1 - this.grip; sub = this.open > 0.7 ? 'HEART  -  DIVE INSIDE AND TAKE IT' : 'HEART  -  IT IS OPENING'; }
    else return null;
    return { name: 'SCRAPGOD', frac, sub };
  },
};
function tr0(speed) { return clamp((speed - 3) * 0.25, 0, 0.8); }

/* ============================ EVERY PART COMES OFF ============================ */
const H = PI / 2;

/* joints: [parent, x, y, z]   parts: [shape, joint, [pos], [rot], scale, role, limb, seg, hpMul] */
const ROBOT_DEFS = {};

function defRobot(type, o) {
  o.type = type;
  ROBOT_DEFS[type] = o;
}

function legParts(j1, j2, limb, s, footY) {
  return [
    ['limbUpper', j1, [0, -0.25 * s, 0], null, s * 1.1, 'leg', limb, 0, 1.1],
    ['plate', j1, [0, -0.22 * s, 0.17 * s], null, s * 0.52, 'plate', limb, 0.5, 1],
    ['limbLower', j2, [0, -0.22 * s, 0], null, s * 1.1, 'leg', limb, 1, 1],
    ['foot', j2, [0, footY, 0.08 * s], null, s, 'leg', limb, 2, 1],
  ];
}

defRobot('lancer', {
  radius: 0.55, height: 2.35, speed: 5.6, bound: 1.7, center: 1.35, mass: 1, weight: 'light',
  joints: [[-1, 0, 0, 0], [0, 0, 1.12, 0], [1, 0, 0.52, 0], [2, 0, 0.6, 0.04], [2, -0.62, 0.24, 0], [4, 0, -0.56, 0],
    [2, 0.62, 0.24, 0], [6, 0, -0.56, 0], [1, -0.27, -0.08, 0], [8, 0, -0.5, 0], [1, 0.27, -0.08, 0], [10, 0, -0.5, 0]],
  parts: [
    ['pelvis', 1, [0, 0, 0], null, 1, 'misc', null, 0, 1.4],
    ['torso', 2, [0, 0, 0], null, 1, 'torso', null, 0, 1.15],
    ['core', 2, [0, 0.0, 0.29], null, 0.8, 'core', null, 0, 1],
    ['plateCurved', 2, [0, 0.02, 0.42], null, 1.08, 'plate', null, 0, 1.2],
    ['canister', 2, [0.2, 0.0, -0.4], null, 0.75, 'misc', null, 0, 1],
    ['antenna', 2, [-0.3, 0.6, -0.24], null, 0.8, 'misc', null, 0, 1],
    ['headSensor', 3, [0, 0, 0], null, 1, 'head', null, 0, 1],
    ['plateCurved', 4, [-0.14, 0.08, 0], [0, -H, 0], 0.85, 'plate', 'armR', 0.5, 1],
    ['limbUpper', 4, [0, -0.26, 0], null, 0.95, 'arm', 'armR', 0, 1],
    ['limbLower', 5, [0, -0.2, 0], null, 0.9, 'arm', 'armR', 1, 1],
    ['gunBody', 5, [0, -0.5, 0.05], [H, 0, 0], 1, 'gun', 'armR', 2, 1],
    ['gunBarrel', 5, [0, -1.02, 0.05], [H, 0, 0], 1, 'gun', 'armR', 3, 1],
    ['plateCurved', 6, [0.14, 0.08, 0], [0, H, 0], 0.85, 'plate', 'armL', 0.5, 1],
    ['limbUpper', 6, [0, -0.26, 0], null, 0.95, 'arm', 'armL', 0, 1],
    ['limbLower', 7, [0, -0.24, 0], null, 0.9, 'arm', 'armL', 1, 1],
    ['hand', 7, [0, -0.6, 0], null, 1.1, 'arm', 'armL', 2, 1],
    ...legParts(8, 9, 'legR', 1, -0.5), ...legParts(10, 11, 'legL', 1, -0.5),
  ],
});

const spiderLegs = [];
const spiderJoints = [[-1, 0, 0, 0], [0, 0, 0.55, 0], [1, 0, 0.05, 0.42]];
for (let i = 0; i < 6; i++) {
  const side = i < 3 ? -1 : 1, row = i % 3;
  spiderJoints.push([1, side * 0.28, 0, 0.27 - row * 0.27]);
  spiderLegs.push(['spiderLeg', 3 + i, [0, -0.1, 0.46], null, 1, 'leg', 'leg' + i, 0, 1]);
}
defRobot('skitter', {
  radius: 0.5, height: 0.9, speed: 8.5, bound: 1.15, center: 0.55, mass: 0.4, weight: 'light',
  joints: spiderJoints,
  parts: [
    ['pelvis', 1, [0, 0, 0], null, 0.95, 'torso', null, 0, 0.5],
    ['core', 1, [0, 0.23, -0.14], null, 0.72, 'core', null, 0, 0.55],
    ['plateCurved', 1, [0, 0.22, 0.17], [-H, 0, 0], 0.72, 'plate', null, 0, 0.6],
    ['headSensor', 2, [0, 0, 0], null, 0.75, 'head', null, 0, 0.6],
    ['thruster', 1, [0, 0.04, -0.46], [H, 0, 0], 0.85, 'misc', null, 0, 0.7],
    ...spiderLegs,
  ],
});

defRobot('bulwark', {
  radius: 1.15, height: 3.7, speed: 3.6, bound: 3.0, center: 2.1, mass: 4, weight: 'heavy',
  joints: [[-1, 0, 0, 0], [0, 0, 1.72, 0], [1, 0, 0.78, 0], [2, 0, 0.8, 0.2], [2, 1.02, 0.18, 0], [4, 0.05, -0.62, 0.82],
    [2, -1.02, 0.18, 0], [6, 0, -0.7, 0], [1, -0.58, -0.1, 0], [8, 0, -0.78, 0], [1, 0.58, -0.1, 0], [10, 0, -0.78, 0]],
  parts: [
    ['pelvis', 1, [0, 0, 0], null, 1.55, 'misc', null, 0, 2.5],
    ['torso', 2, [0, 0, 0], null, 1.65, 'torso', null, 0, 4.2],
    ['core', 2, [0, 0.05, -0.55], null, 1.25, 'core', null, 0, 2.6],
    ['plateHeavy', 2, [0, 0.05, 0.56], null, 1.15, 'plate', null, 0, 2.2],
    ['plateHeavy', 2, [-0.55, -0.1, -0.52], [0, PI, 0], 0.62, 'plate', null, 0, 1.4],
    ['plateHeavy', 2, [0.55, -0.1, -0.52], [0, PI, 0], 0.62, 'plate', null, 0, 1.4],
    ['canister', 2, [0.44, 0.7, -0.45], null, 1.1, 'misc', null, 0, 1.5],
    ['headDome', 3, [0, 0, 0], null, 1.0, 'head', null, 0, 1.8],
    ['rocketPod', 2, [-0.6, 0.86, -0.05], null, 1.2, 'rocket', null, 0, 2],
    ['plateHeavy', 4, [0.16, 0.2, 0], [-H, 0, 0], 0.72, 'plate', 'shieldArm', 0.5, 1.4],
    ['limbUpper', 4, [0, -0.34, 0], null, 1.55, 'arm', 'shieldArm', 0, 2.4],
    ['piston', 4, [0.04, -0.66, 0.34], [-H, 0, 0], 1.5, 'arm', 'shieldArm', 1, 2.4],
    ['shield', 5, [0, -0.12, 0], null, 1.18, 'shield', 'shieldArm', 2, 1],
    ['plateHeavy', 6, [-0.16, 0.2, 0], [-H, 0, 0], 0.72, 'plate', 'armR', 0.5, 1.4],
    ['limbUpper', 6, [0, -0.34, 0], null, 1.55, 'arm', 'armR', 0, 2.4],
    ['limbLower', 7, [0, -0.2, 0], null, 1.5, 'arm', 'armR', 1, 2.2],
    ['gunBody', 7, [0, -0.72, 0.06], [H, 0, 0], 1.7, 'gun', 'armR', 2, 2],
    ['gunBarrel', 7, [0, -1.55, 0.06], [H, 0, 0], 1.6, 'gun', 'armR', 3, 2],
    ['limbUpper', 8, [0, -0.38, 0], null, 1.85, 'leg', 'legR', 0, 3.4], ['plateHeavy', 8, [0, -0.34, 0.3], null, 0.55, 'plate', 'legR', 0.5, 1.6],
    ['limbLower', 9, [0, -0.34, 0], null, 1.9, 'leg', 'legR', 1, 3.2], ['foot', 9, [0, -0.66, 0.14], null, 1.9, 'leg', 'legR', 2, 3],
    ['limbUpper', 10, [0, -0.38, 0], null, 1.85, 'leg', 'legL', 0, 3.4], ['plateHeavy', 10, [0, -0.34, 0.3], null, 0.55, 'plate', 'legL', 0.5, 1.6],
    ['limbLower', 11, [0, -0.34, 0], null, 1.9, 'leg', 'legL', 1, 3.2], ['foot', 11, [0, -0.66, 0.14], null, 1.9, 'leg', 'legL', 2, 3],
  ],
});

const WASP_ARMS = [[-0.74, 0.14, 0.52], [0.74, 0.14, 0.52], [-0.74, 0.14, -0.52], [0.74, 0.14, -0.52]];
defRobot('wasp', {
  radius: 0.65, height: 0.8, speed: 11, bound: 1.3, center: 0, mass: 0.5, weight: 'carry', flying: true,
  joints: [[-1, 0, 0, 0], [0, 0, 0, 0], [1, 0, 0.02, 0.46], ...WASP_ARMS.map((a) => [1, a[0], a[1], a[2]]), [1, 0, -0.28, 0.14]],
  parts: [
    ['pelvis', 1, [0, 0, 0], null, 0.95, 'torso', null, 0, 0.8],
    ['plateCurved', 1, [0, 0.2, -0.02], [-H, 0, 0], 0.85, 'plate', null, 0, 0.6],
    ['core', 1, [0, -0.2, -0.14], null, 0.7, 'core', null, 0, 0.7],
    ['headSensor', 2, [0, 0, 0], null, 0.8, 'head', null, 0, 0.7],
    ['thruster', 1, [0, 0.02, -0.52], [H, 0, 0], 0.9, 'misc', null, 0, 0.7],
    ['gunBarrel', 7, [0, 0, 0.18], null, 0.8, 'gun', null, 0, 0.8],
    ...WASP_ARMS.map((a, i) => ['piston', 1, [a[0] * 0.55, 0.06, a[2] * 0.55], [H, Math.atan2(a[0], a[2]), 0], 0.8, 'arm', 'rotor' + i, 0, 0.8]),
    ...WASP_ARMS.map((a, i) => ['rotor', 3 + i, [0, 0.06, 0], null, 0.82, 'rotor', 'rotor' + i, 1, 0.9]),
  ],
});

defRobot('mender', {
  radius: 0.7, height: 2.2, speed: 6.5, bound: 1.6, center: 1.35, mass: 1.2, weight: 'light',
  joints: [[-1, 0, 0, 0], [0, 0, 1.35, 0], [1, 0, 0.56, 0.12], [1, -0.58, 0.1, 0.08], [3, 0, -0.55, 0], [1, 0.58, 0.1, 0.08], [5, 0, -0.55, 0], [1, 0, -0.5, -0.08]],
  parts: [
    ['torso', 1, [0, 0, 0], null, 1.02, 'torso', null, 0, 1.1],
    ['core', 1, [0, -0.02, 0.32], null, 0.95, 'core', null, 0, 1.2],
    ['headDome', 2, [0, 0, 0], null, 0.85, 'head', null, 0, 0.8],
    ['canister', 1, [-0.3, 0.14, -0.44], null, 1, 'misc', null, 0, 1], ['canister', 1, [0.3, 0.14, -0.44], null, 1, 'misc', null, 0, 1],
    ['plateCurved', 1, [-0.5, 0.18, 0], [0, -H, 0], 1, 'plate', null, 0, 1], ['plateCurved', 1, [0.5, 0.18, 0], [0, H, 0], 1, 'plate', null, 0, 1],
    ['piston', 3, [0, -0.27, 0], null, 1, 'arm', 'armR', 0, 1], ['limbLower', 4, [0, -0.24, 0], null, 0.9, 'arm', 'armR', 1, 1], ['claw', 4, [0, -0.72, 0], null, 1.3, 'arm', 'armR', 2, 1],
    ['piston', 5, [0, -0.27, 0], null, 1, 'arm', 'armL', 0, 1], ['limbLower', 6, [0, -0.24, 0], null, 0.9, 'arm', 'armL', 1, 1], ['claw', 6, [0, -0.72, 0], null, 1.3, 'arm', 'armL', 2, 1],
    ['thruster', 7, [0, -0.2, 0], null, 1.5, 'misc', null, 0, 1],
    ['antenna', 1, [0.34, 0.7, -0.2], null, 1, 'misc', null, 0, 1],
  ],
});

function catFor(role, shape) {
  if (role === 'plate' || role === 'shield') return 'plate';
  if (role === 'gun' || role === 'rocket') return 'gun';
  if (role === 'leg') return 'leg';
  if (role === 'rotor') return 'rotor';
  if (role === 'head') return 'head';
  if (role === 'core') return 'core';
  return SHAPES[shape].cat;
}

const BOTS = {
  list: [], nextId: 1,
  _m: new Matrix4(), _m2: new Matrix4(), _q: new Quaternion(), _e: new Euler(), _v: new Vector3(), _v2: new Vector3(), _s: new Vector3(1, 1, 1),
  hitOut: { bot: null, part: null, t: 0, point: new Vector3() },
  rayParts: [], rayCount: 0,

  create(type, x, y, z, yaw = 0, opts = {}) {
    const def = ROBOT_DEFS[type];
    const bot = {
      id: this.nextId++, type, def, alive: true, active: !opts.building, building: !!opts.building, buildT: 0, buildDur: opts.buildDur || 4.5,
      pos: new Vector3(x, y, z), vel: new Vector3(), yaw, q: new Quaternion(), center: new Vector3(x, y + def.center, z),
      joints: [], parts: [], state: 'idle', stateT: 0, cool: rand(0.5, 2), anim: rand(0, TAU), age: 0,
      blind: false, legsLost: 0, disarmed: false, noShield: false, noRockets: false, rotorsLost: 0, crawl: 0,
      overload: 0, overloadBeep: 0, stun: 0, grounded: false, hurtT: 0, aimPitch: 0, aimYaw: 0, flinch: 0,
      path: [], pathI: 0, repathT: rand(0, 1), goal: new Vector3(), jumpT: 0, token: false, lostLimbs: {},
      surfN: new Vector3(0, 1, 0), heading: new Vector3(Math.sin(yaw), 0, Math.cos(yaw)), lastPartPos: new Vector3(x, y + 1, z),
      thrown: 0, spiral: 0, countKill: opts.countKill !== false, revealOrder: null, station: null, ai: {}, laser: 0, pickup: null,
      maxLegs: type === 'skitter' ? 6 : 2, wasHit: 0, executed: false,
    };
    for (const j of def.joints) {
      bot.joints.push({ parent: j[0], rest: new Vector3(j[1], j[2], j[3]), off: new Vector3(), rot: new Euler(0, 0, 0, 'YXZ'), world: new Matrix4() });
    }
    for (let i = 0; i < def.parts.length; i++) {
      const [shapeName, joint, p, r, s, role, limb, seg, hpMul] = def.parts[i];
      const shape = SH[shapeName], S = SHAPES[shape];
      this._q.setFromEuler(this._e.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0, 'YXZ'));
      const local = new Matrix4().compose(this._v.set(p[0], p[1], p[2]), this._q, this._v2.set(s, s, s));
      const hp = S.hp * (hpMul || 1);
      bot.parts.push({
        i, shape, joint, local, role, limb, seg, hp, max: hp, attached: true, visible: !opts.building, slot: PARTS.alloc(shape),
        world: new Matrix4(), c: new Vector3(), r: Math.hypot(S.hx, S.hy, S.hz) * s, dmg: 0, flash: 0, sparkT: 0,
        pending: 0, pendDir: new Vector3(), arrive: 1,
      });
    }
    if (opts.building) {
      const rank = (p) => (p.role === 'misc' && p.joint === 1 ? 0 : p.role === 'torso' ? 1 : p.role === 'core' ? 2 : p.role === 'leg' ? 3 : p.role === 'arm' ? 4 : p.role === 'head' ? 6 : 5);
      bot.revealOrder = bot.parts.map((_, i) => i).sort((a, b) => rank(bot.parts[a]) - rank(bot.parts[b]));
      bot.revealI = 0;
      for (const p of bot.parts) p.arrive = 0;
    }
    this.list.push(bot);
    this.updateTransforms(bot);
    return bot;
  },

  /* ---------- pose ---------- */
  updateTransforms(bot) {
    const J = bot.joints;
    if (bot.type === 'skitter' || bot.type === 'wasp') this._m.compose(bot.pos, bot.q, this._s.set(1, 1, 1));
    else { this._q.setFromAxisAngle(UP, bot.yaw); this._m.compose(bot.pos, this._q, this._s.set(1, 1, 1)); }
    for (let i = 0; i < J.length; i++) {
      const j = J[i];
      this._q.setFromEuler(j.rot);
      this._m2.compose(this._v.addVectors(j.rest, j.off), this._q, this._s);
      j.world.multiplyMatrices(i === 0 ? this._m : J[j.parent].world, this._m2);
    }
    const heat = bot.overload > 0 ? (1 - bot.overload) * 0.9 + 0.25 * (Math.sin(bot.age * (30 + (1 - bot.overload) * 40)) > 0 ? 1 : 0) : 0;
    const live = bot.building ? 0.25 : 1;
    for (let i = 0; i < bot.parts.length; i++) {
      const p = bot.parts[i];
      if (!p.attached) continue;
      p.world.multiplyMatrices(J[p.joint].world, p.local);
      const e = p.world.elements;
      p.c.set(e[12], e[13], e[14]);
      if (!p.visible) { PARTS.setMatrix(p.shape, p.slot, PARTS.zero); continue; }
      if (p.arrive < 1) {
        // parts fly from the welding arm into place
        const k = smooth(p.arrive);
        this._m2.copy(p.world);
        const m = this._m2.elements;
        const from = bot.station ? bot.station.arms[i & 1].tip : p.from || p.c;
        m[12] = lerp(from.x, e[12], k); m[13] = lerp(from.y, e[13], k) + Math.sin(k * PI) * 0.5; m[14] = lerp(from.z, e[14], k);
        PARTS.setMatrix(p.shape, p.slot, this._m2);
        bot.lastPartPos.set(m[12], m[13], m[14]);
      } else PARTS.setMatrix(p.shape, p.slot, p.world);
      PARTS.setState(p.shape, p.slot, p.dmg, p.role === 'core' ? heat * 1.4 : heat + (p.pending > 0 ? 0.55 : 0), p.role === 'core' ? 1 : live,
        p.pending > 0 ? 0.12 : p.flash * 0.7);
    }
    bot.center.set(bot.pos.x, bot.pos.y + bot.def.center - bot.crawl * bot.def.center * 0.55, bot.pos.z);
  },

  updatePartFx(bot, dt) {
    for (let i = 0; i < bot.parts.length; i++) {
      const p = bot.parts[i];
      if (!p.attached) continue;
      if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 9);
      if (p.arrive < 1 && p.visible) p.arrive = Math.min(1, p.arrive + dt * 3.2);
      if (p.dmg > 0.5 && p.visible) {
        p.sparkT -= dt;
        if (p.sparkT <= 0) {
          p.sparkT = rand(0.25, 1.1);
          FX.sparks(p.c, rand(-1, 1), 0.6, rand(-1, 1), 5, 4, 2.2, 2.4, 3.4);
          if (Math.random() < 0.3) FX.smoke(p.c, 1, 0.25, 0.5);
        }
      }
    }
  },

  has(bot, role) {
    for (const p of bot.parts) if (p.attached && p.role === role) return true;
    return false;
  },
  partByRole(bot, role) {
    for (const p of bot.parts) if (p.attached && p.role === role) return p;
    return null;
  },
  muzzle(bot, out) {
    let gun = null;
    for (const p of bot.parts) if (p.attached && p.role === 'gun') gun = p;
    if (gun) return out.copy(gun.c);
    return out.copy(bot.center);
  },
  /* crippled machines can be executed on the way past */
  executable(bot) {
    if (!bot.alive || bot.building || bot.overload > 0) return false;
    if (!this.partByRole(bot, 'core')) return false;
    if (bot.blind) return true;
    if (bot.type === 'skitter') return bot.legsLost >= 3;
    if (bot.type === 'wasp') return bot.rotorsLost >= 1;
    if (bot.legsLost >= 1) return true;
    const t = this.partByRole(bot, 'torso');
    return !!t && t.hp < t.max * 0.4;
  },

  /* ---------- damage ---------- */
  damage(bot, p, amount, dir, type = 'bullet', force = 6) {
    if (!bot.alive || !p.attached || !p.visible) return null;
    const fromPlayer = type !== 'enemy' && type !== 'env';
    if (fromPlayer) bot.wasHit = 4;
    if (OC.active && fromPlayer && type !== 'oc') {
      p.pending += amount; p.pendDir.copy(dir); p.flash = 1;
      OC.add(bot, p);
      return 'hit';
    }
    p.hp -= amount;
    p.flash = 1; bot.hurtT = 0.25;
    bot.flinch = Math.min(1, bot.flinch + amount / 90);
    if (p.hp <= 0) {
      p.hp = 0;
      if (p.role === 'core') { this.breach(bot, fromPlayer); p.dmg = 0.9; return 'core'; }
      if (p.role === 'torso') { this.collapse(bot, dir, force, fromPlayer ? type : 'enemy'); return 'core'; }
      this.sever(bot, p, dir, force, fromPlayer);
      return 'sever';
    }
    const f = p.hp / p.max;
    const stage = f > 0.7 ? 0 : f > 0.36 ? 0.4 : 0.75;
    if (stage > p.dmg) { p.dmg = stage; FX.sparks(p.c, -dir.x, -dir.y, -dir.z, 6, 6); SND.play('hitMetal', p.c); }
    return 'hit';
  },

  detach(bot, p, vel, ang) {
    p.attached = false;
    const piece = DEB.fromMatrix(p.shape, p.slot, p.world, vel, ang, catFor(p.role, p.shape));
    p.slot = -1;
    if (piece) {
      piece.dmg = Math.max(p.dmg, 0.22);
      piece.live = 1; piece.heat = 0.3;
      DEB.writeState(piece);
    }
    return piece;
  },

  sever(bot, p, dir, force = 6, byPlayer = true, silent = false) {
    if (!p.attached) return null;
    const vel = this._v.copy(bot.vel).multiplyScalar(0.6);
    vel.addScaledVector(dir, force * rand(0.55, 1.05));
    vel.x += rand(-2.5, 2.5); vel.y += rand(1.5, 5.5); vel.z += rand(-2.5, 2.5);
    const ang = this._v2.set(rand(-11, 11), rand(-11, 11), rand(-11, 11));
    const piece = this.detach(bot, p, vel, ang);
    if (!silent) {
      FX.sparks(p.c, dir.x, dir.y + 0.4, dir.z, 18, 11);
      FX.smoke(p.c, 2, 0.3, 0.8);
      FX.glow(p.c, 5, 2.4, 0.8, 0.5, 0.09);
      SND.play('sever', p.c);
      LIGHTS.flash(p.c, 0xffb060, 34, 0.1, 9);
      if (byPlayer) { GAME.onSever(bot, p); }
    }
    if (p.limb) {
      for (const o of bot.parts) {
        if (o.attached && o.limb === p.limb && o.seg > p.seg && (p.seg % 1 === 0)) this.sever(bot, o, dir, force * 0.55, false, true);
      }
    }
    this.onLoss(bot, p);
    return piece;
  },

  onLoss(bot, p) {
    if (p.role === 'head') { bot.blind = true; bot.laser = 0; }
    else if (p.role === 'leg') { if (!bot.lostLimbs[p.limb]) { bot.lostLimbs[p.limb] = true; bot.legsLost++; } }
    else if (p.role === 'gun' || (p.limb === 'armR' && p.role === 'arm')) {
      bot.disarmed = !this.has(bot, 'gun') || !bot.parts.some((o) => o.attached && o.role === 'gun' && o.shape === SH.gunBody);
      bot.laser = 0;
    } else if (p.role === 'shield') bot.noShield = true;
    else if (p.role === 'rocket') bot.noRockets = true;
    else if (p.role === 'rotor' || (bot.type === 'wasp' && p.limb)) {
      if (p.limb && !bot.lostLimbs[p.limb]) { bot.lostLimbs[p.limb] = true; bot.rotorsLost++; }
      if (bot.type === 'wasp' && bot.state !== 'spiral' && !bot.building) { bot.state = 'spiral'; bot.stateT = 0; SND.play('waspDive', bot.center); }
    }
  },

  breach(bot, byPlayer) {
    if (bot.overload > 0) return;
    bot.overload = 1.0; bot.overloadByPlayer = byPlayer;
    bot.building = false; bot.laser = 0;
    SND.play('overload', bot.center);
    FX.burst(bot.center, 20, 7, 4.2, 0.2, 2.8, 0.09, 0.45);
    if (byPlayer) GAME.onBreach(bot);
  },

  detonate(bot) {
    if (!bot.alive) return;
    const heavy = bot.type === 'bulwark';
    const radius = heavy ? 7.5 : bot.type === 'skitter' ? 3.6 : 5.2;
    const c = this._det || (this._det = new Vector3());
    c.copy(bot.center);
    bot.alive = false;
    for (const p of bot.parts) {
      if (!p.attached) continue;
      if (!p.visible) { PARTS.release(p.shape, p.slot); p.attached = false; p.slot = -1; continue; }
      const vel = this._v.subVectors(p.c, c).normalize().multiplyScalar(rand(7, 15));
      vel.y += rand(3, 8); vel.addScaledVector(bot.vel, 0.5);
      const piece = this.detach(bot, p, vel, this._v2.set(rand(-14, 14), rand(-14, 14), rand(-14, 14)));
      if (piece) { piece.heat = 0.8; piece.dmg = Math.max(piece.dmg, 0.5); DEB.writeState(piece); }
    }
    const at = this._det2 || (this._det2 = new Vector3());
    at.copy(c);
    FX.explosion(at, heavy ? 2.2 : bot.type === 'skitter' ? 0.8 : 1.35, true);
    FX.decal(this._v.set(at.x, W.groundBelow(at.x, at.y, at.z, 8), at.z), 0, 1, 0, radius * 0.8);
    SND.play('detonate', at);
    FX.shakeAt(at, 0.55, 28);
    DEB.impulse(at, radius, 9);
    this.splash(at, radius, heavy ? 110 : 70, 'blast', bot);
    const d = at.distanceTo(P.chest);
    if (d < radius * 0.8) GAME.hurt((1 - d / radius) * (heavy ? 40 : 24), at);
    GAME.onKill(bot, bot.overloadByPlayer === false ? 'enemy' : 'core');
    this.remove(bot);
  },

  collapse(bot, dir, force = 4, cause = 'bullet') {
    if (!bot.alive) return;
    bot.alive = false;
    for (const p of bot.parts) {
      if (!p.attached) continue;
      if (!p.visible) { PARTS.release(p.shape, p.slot); p.attached = false; p.slot = -1; continue; }
      const vel = this._v.copy(bot.vel).multiplyScalar(0.7).addScaledVector(dir, force * rand(0.2, 0.9));
      vel.x += rand(-2, 2); vel.y += rand(0, 4); vel.z += rand(-2, 2);
      this.detach(bot, p, vel, this._v2.set(rand(-7, 7), rand(-7, 7), rand(-7, 7)));
    }
    FX.sparks(bot.center, 0, 1, 0, 34, 10);
    FX.smoke(bot.center, 6, 0.7, 1.4);
    SND.play('detonate', bot.center);
    GAME.onKill(bot, cause);
    this.remove(bot);
  },

  remove(bot) {
    bot.alive = false;
    for (const p of bot.parts) if (p.attached) { PARTS.release(p.shape, p.slot); p.attached = false; p.slot = -1; }
    const i = this.list.indexOf(bot);
    if (i >= 0) this.list.splice(i, 1);
    if (bot.station && bot.station.bot === bot) bot.station.bot = null;
    if (bot.ai.cover) bot.ai.cover.owner = null;
  },
  clear() {
    while (this.list.length) this.remove(this.list[this.list.length - 1]);
  },

  /* ---------- hit tests ---------- */
  rayPart(p, ox, oy, oz, dx, dy, dz, inflate) {
    const e = p.world.elements, S = SHAPES[p.shape];
    const rx = ox - e[12], ry = oy - e[13], rz = oz - e[14];
    let t0 = -Infinity, t1 = Infinity;
    for (let a = 0; a < 3; a++) {
      const ax = e[a * 4], ay = e[a * 4 + 1], az = e[a * 4 + 2];
      const l = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
      const half = Math.max((a === 0 ? S.hx : a === 1 ? S.hy : S.hz) * l, 0.1) + inflate;
      const o = (rx * ax + ry * ay + rz * az) / l;
      const d = (dx * ax + dy * ay + dz * az) / l;
      if (Math.abs(d) < 1e-9) { if (o < -half || o > half) return -1; continue; }
      let n = (-half - o) / d, f = (half - o) / d;
      if (n > f) { const q = n; n = f; f = q; }
      if (n > t0) t0 = n;
      if (f < t1) t1 = f;
      if (t0 > t1) return -1;
    }
    if (t1 < 0) return -1;
    return Math.max(0, t0);
  },

  raycast(o, d, maxT, inflate = 0, skip = null) {
    let best = maxT, hb = null, hp = null;
    for (let i = 0; i < this.list.length; i++) {
      const bot = this.list[i];
      if (!bot.alive || bot === skip) continue;
      const cx = bot.center.x - o.x, cy = bot.center.y - o.y, cz = bot.center.z - o.z;
      const tc = cx * d.x + cy * d.y + cz * d.z;
      const br = bot.def.bound + inflate;
      if (tc < -br || tc > best + br || cx * cx + cy * cy + cz * cz - tc * tc > br * br) continue;
      for (let k = 0; k < bot.parts.length; k++) {
        const p = bot.parts[k];
        if (!p.attached || !p.visible) continue;
        let t = this.rayPart(p, o.x, o.y, o.z, d.x, d.y, d.z, inflate);
        if (t < 0) continue;
        // cores are generous targets once nothing covers them
        if (p.role === 'core') t -= 0.14;
        if (t < best) { best = t; hb = bot; hp = p; }
      }
    }
    if (!hb) return null;
    const h = this.hitOut;
    h.bot = hb; h.part = hp; h.t = Math.max(0, best);
    h.point.copy(o).addScaledVector(d, h.t);
    return h;
  },

  /* every part along a line, for the LANCE */
  pierce(o, d, maxT, inflate) {
    const out = [];
    for (const bot of this.list) {
      if (!bot.alive) continue;
      const cx = bot.center.x - o.x, cy = bot.center.y - o.y, cz = bot.center.z - o.z;
      const tc = cx * d.x + cy * d.y + cz * d.z;
      const br = bot.def.bound + inflate;
      if (tc < -br || tc > maxT + br || cx * cx + cy * cy + cz * cz - tc * tc > br * br) continue;
      for (const p of bot.parts) {
        if (!p.attached || !p.visible) continue;
        const t = this.rayPart(p, o.x, o.y, o.z, d.x, d.y, d.z, inflate);
        if (t >= 0 && t <= maxT) out.push({ bot, part: p, t });
      }
    }
    out.sort((a, b) => a.t - b.t);
    return out;
  },

  splash(center, radius, amount, type = 'blast', except = null) {
    const dir = this._sd || (this._sd = new Vector3());
    for (let i = this.list.length - 1; i >= 0; i--) {
      const bot = this.list[i];
      if (!bot || !bot.alive || bot === except) continue;
      if (bot.center.distanceTo(center) > radius + bot.def.bound) continue;
      for (let k = bot.parts.length - 1; k >= 0 && bot.alive; k--) {
        const p = bot.parts[k];
        if (!p.attached || !p.visible) continue;
        const d = p.c.distanceTo(center);
        if (d > radius) continue;
        dir.subVectors(p.c, center).normalize();
        const fall = 1 - (d / radius) * 0.6;
        // blasts hit structure harder than they hit buried cores
        this.damage(bot, p, amount * fall * (p.role === 'core' ? 0.35 : p.role === 'shield' ? 0.4 : 0.6), dir, type, 9 * fall);
      }
    }
  },

  /* closest living robot to a point */
  nearest(pos, radius, filter) {
    let best = null, bd = radius;
    for (const b of this.list) {
      if (!b.alive) continue;
      const d = b.center.distanceTo(pos);
      if (d < bd && (!filter || filter(b))) { bd = d; best = b; }
    }
    return best;
  },

  /* fling a robot: slams, kicks and yanks */
  launch(bot, vx, vy, vz, stun = 0.8) {
    if (bot.building) return;
    const m = bot.def.mass;
    const k = m >= 3 ? 0.25 : 1;
    bot.vel.set(vx * k, vy * k, vz * k);
    bot.grounded = false;
    bot.stun = Math.max(bot.stun, m >= 3 ? stun * 0.3 : stun);
    bot.laser = 0;
    if (bot.type === 'skitter') bot.state = 'fall';
  },
};

/* ============================ NAVIGATION ============================
   Sampled from the collision world, so it follows the arena as it changes. */
const SIDLE = [0.75, -0.75, 1.45, -1.45, 2.2, -2.2];
const NAV_STEP = 4, NAV_N = 28, NAV_MIN = -54;

const NAV = {
  nodes: [], cols: [], _h: newHit(), _a: new Vector3(), _b: new Vector3(),
  g: null, f: null, from: null, mark: null, closed: null, stamp: 0, heap: [],

  /* walkers: would a step here put them in the melt? */
  molten(x, y, z) {
    const lv = ARENA.lavaAt(x, z);
    return lv > y - 3 && lv > W.groundBelow(x, y + 0.7, z, 8) - 0.1;
  },
  /* a body has width: the whole corridor between two nodes has to be dry */
  dryCorridor(n, m) {
    const dx = m.x - n.x, dz = m.z - n.z, l = Math.hypot(dx, dz) || 1, px = -dz / l, pz = dx / l;
    for (let k = 1; k <= 5; k++) {
      const t = k / 6, y = Math.max(n.y, m.y);
      for (let o = -1; o <= 1; o++) if (this.molten(n.x + dx * t + px * o * 0.9, y, n.z + dz * t + pz * o * 0.9)) return false;
    }
    return true;
  },

  build() {
    ARENA.asSettled(() => this.sample());
  },
  sample() {
    this.nodes = []; this.cols = [];
    const h = this._h;
    for (let j = 0; j < NAV_N; j++) {
      for (let i = 0; i < NAV_N; i++) {
        const list = [];
        this.cols.push(list);
        const x = NAV_MIN + i * NAV_STEP, z = NAV_MIN + j * NAV_STEP;
        let y = 26;
        for (let k = 0; k < 6 && y > -0.5; k++) {
          if (!W.raycast(x, y, z, 0, -1, 0, y + 2, h)) break;
          const box = h.box, sy = h.py;
          y = Math.min(box.miny, sy) - 0.06;
          if (box.kind === 'catch' || box.kind === 'roof' || box.kind === 'barrier' || box.kind === 'crane' || box.kind === 'cover' || h.ny < 0.8) continue;
          if (ARENA.lavaAt(x, z) > sy - 0.15 || sy < -0.6) continue;
          if (!W.fits(x, sy + 0.12, z, 0.6, 2.3)) continue;
          let support = 0;
          for (const [ox, oz] of [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) if (W.groundBelow(x + ox, sy + 0.8, z + oz, 1.6) > sy - 0.7) support++;
          if (support < 3) continue;
          const node = { id: this.nodes.length, x, y: sy, z, i, j, big: W.fits(x, sy + 0.45, z, 1.2, 3.4), links: [] };
          this.nodes.push(node);
          list.push(node);
        }
      }
    }
    const a = this._a, b = this._b;
    for (const n of this.nodes) {
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
        if (!di && !dj) continue;
        const i = n.i + di, j = n.j + dj;
        if (i < 0 || j < 0 || i >= NAV_N || j >= NAV_N) continue;
        for (const m of this.cols[j * NAV_N + i]) {
          const dist = Math.hypot(m.x - n.x, m.z - n.z), dy = m.y - n.y;
          const near = Math.abs(di) <= 1 && Math.abs(dj) <= 1;
          let walk = false;
          if (near && Math.abs(dy) <= 3) {
            const mx = (n.x + m.x) / 2, mz = (n.z + m.z) / 2;
            const g = W.groundBelow(mx, Math.max(n.y, m.y) + 0.7, mz, 6);
            const level = Math.abs(g - (n.y + m.y) / 2) < 0.45 || (Math.abs(dy) < 0.7 && Math.abs(g - n.y) < 0.7);
            if (level && this.dryCorridor(n, m)) walk = W.lineClear(a.set(n.x, n.y + 1.4, n.z), b.set(m.x, m.y + 1.4, m.z));
          }
          if (walk) { n.links.push({ to: m.id, cost: dist + Math.abs(dy) * 0.4, jump: false }); continue; }
          if (dist > 8.6 || dy > 10 || dy < -19 || (Math.abs(dy) < 1.7 && near && dist < 6)) continue;
          const top = Math.max(n.y, m.y) + 2.2;
          if (!W.lineClear(a.set(n.x, n.y + 1.4, n.z), b.set(n.x, top, n.z))) continue;
          if (!W.lineClear(a.set(n.x, top, n.z), b.set(m.x, top, m.z))) continue;
          if (!W.lineClear(a.set(m.x, top, m.z), b.set(m.x, m.y + 0.6, m.z))) continue;
          n.links.push({ to: m.id, cost: dist + Math.abs(dy) * 0.6 + 7, jump: true });
        }
      }
    }
    const N = this.nodes.length;
    this.g = new Float32Array(N); this.f = new Float32Array(N); this.from = new Int32Array(N);
    this.mark = new Int32Array(N); this.closed = new Int32Array(N); this.stamp = 0;
  },

  nearest(pos) {
    const ci = clamp(Math.round((pos.x - NAV_MIN) / NAV_STEP), 0, NAV_N - 1), cj = clamp(Math.round((pos.z - NAV_MIN) / NAV_STEP), 0, NAV_N - 1);
    let best = null, bd = Infinity;
    for (let r = 1; r <= 4 && !best; r++) {
      for (let j = Math.max(0, cj - r); j <= Math.min(NAV_N - 1, cj + r); j++) {
        for (let i = Math.max(0, ci - r); i <= Math.min(NAV_N - 1, ci + r); i++) {
          for (const n of this.cols[j * NAV_N + i]) {
            const d = (n.x - pos.x) ** 2 + (n.z - pos.z) ** 2 + (n.y - pos.y) ** 2 * 7;
            if (d < bd) { bd = d; best = n; }
          }
        }
      }
    }
    return best;
  },

  push(id) {
    const h = this.heap, f = this.f;
    let i = h.length;
    h.push(id);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (f[h[p]] <= f[id]) break;
      h[i] = h[p]; i = p;
    }
    h[i] = id;
  },
  pop() {
    const h = this.heap, f = this.f;
    const top = h[0], last = h.pop();
    if (h.length) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= h.length) break;
        if (c + 1 < h.length && f[h[c + 1]] < f[h[c]]) c++;
        if (f[last] <= f[h[c]]) break;
        h[i] = h[c]; i = c;
      }
      h[i] = last;
    }
    return top;
  },

  /* A*; writes node ids (start excluded) into `out` and returns whether the goal was reached */
  path(start, goal, out, big, canJump = true) {
    out.length = 0;
    if (!start || !goal) return false;
    const s = ++this.stamp, N = this.nodes;
    this.heap.length = 0;
    this.g[start.id] = 0; this.f[start.id] = 0; this.mark[start.id] = s; this.from[start.id] = -1;
    this.push(start.id);
    let best = start.id, bestH = Infinity, iter = 0;
    while (this.heap.length && iter++ < 900) {
      const id = this.pop();
      if (this.closed[id] === s) continue;
      this.closed[id] = s;
      const n = N[id];
      const rem = Math.hypot(goal.x - n.x, goal.z - n.z) + Math.abs(goal.y - n.y);
      if (rem < bestH) { bestH = rem; best = id; }
      if (id === goal.id) { best = id; break; }
      for (const l of n.links) {
        const m = N[l.to];
        if (l.jump && !canJump) continue;
        if (big && !m.big) continue;
        const g = this.g[id] + l.cost;
        if (this.mark[l.to] !== s || g < this.g[l.to]) {
          this.mark[l.to] = s; this.g[l.to] = g; this.from[l.to] = id;
          this.f[l.to] = g + Math.hypot(goal.x - m.x, goal.z - m.z) + Math.abs(goal.y - m.y) * 0.8;
          this.push(l.to);
        }
      }
    }
    for (let id = best; id >= 0 && id !== start.id; id = this.from[id]) out.push(id);
    out.reverse();
    return best === goal.id;
  },
  linkIsJump(a, b) {
    for (const l of this.nodes[a].links) if (l.to === b) return l.jump;
    return false;
  },
};

/* ============================ ENEMIES ============================ */
const BUILD_TIME = { skitter: 2.4, lancer: 4.0, bulwark: 6.2, wasp: 3.0, mender: 4.4 };
const WAVES = [
  null,
  { name: 'INTAKE', counts: { skitter: 8, lancer: 5, wasp: 3 }, cap: 8, ranged: 2, order: 'sslsslwlsswllsww' },
  { name: 'SMELT', counts: { skitter: 10, lancer: 6, bulwark: 2, wasp: 4, mender: 1 }, cap: 11, ranged: 3, order: 'lsslwsbslwsmlsswlbsslws' },
  { name: 'ASSEMBLY', counts: { skitter: 12, lancer: 8, bulwark: 3, wasp: 5, mender: 2 }, cap: 13, ranged: 3, order: 'lbsswlsmsslwlbsswlsmlsswbsllws' },
];
const TYPE_OF = { s: 'skitter', l: 'lancer', b: 'bulwark', w: 'wasp', m: 'mender' };

const ENEMIES = {
  wave: 0, queue: [], spawnT: 0, active: false, cap: 8, rangedMax: 2, corpses: [], rebuilds: 0, quiet: 0,
  _a: new Vector3(), _b: new Vector3(), _c: new Vector3(), _d: new Vector3(), _n: new Vector3(), _up: new Vector3(), _x: new Vector3(),
  _m: new Matrix4(), _q: new Quaternion(), _h: newHit(), _list: [], pathBudget: 0,

  reset() {
    this.queue.length = 0; this.corpses.length = 0; this.active = false; this.wave = 0; this.rebuilds = 0;
    BOTS.clear();
    for (const s of ARENA.stations) s.bot = null;
    for (const c of ARENA.coverPoints) c.owner = null;
  },

  startWave(n) {
    const w = WAVES[n];
    this.wave = n; this.cap = w.cap; this.rangedMax = w.ranged;
    this.queue = w.order.split('').map((ch) => TYPE_OF[ch]);
    this.active = true; this.spawnT = 0.4; this.rebuilds = 0; this.corpses.length = 0; this.quiet = 0;
    NAV.build();
  },

  remaining() { return this.queue.length + BOTS.list.length; },
  cleared() { return this.active && this.queue.length === 0 && BOTS.list.length === 0; },

  addCorpse(bot) {
    this.corpses.push({ type: bot.type, pos: new Vector3(bot.pos.x, Math.max(0, W.groundBelow(bot.pos.x, bot.pos.y + 1, bot.pos.z, 40)), bot.pos.z), t: TIME.world, taken: false });
    if (this.corpses.length > 14) this.corpses.shift();
  },

  /* the foundry arms build them in plain view, one part at a time */
  spawnAt(station, type) {
    const yaw = Math.atan2(station.dir.x, station.dir.z);
    const y = type === 'wasp' ? 2.4 : 0.22;
    const bot = BOTS.create(type, station.pos.x, y, station.pos.z, yaw, { building: true, buildDur: BUILD_TIME[type] });
    bot.station = station;
    station.bot = bot;
    this.prepare(bot);
    return bot;
  },
  /* spawn an already finished machine (used by the drop tutorial and tests) */
  place(type, x, y, z, yaw = 0) {
    const bot = BOTS.create(type, x, y, z, yaw);
    this.prepare(bot);
    return bot;
  },
  prepare(bot) {
    bot.contact = W.newContact();
    bot.q.setFromAxisAngle(UP, bot.yaw);
    bot.ai = {
      cover: null, mode: 'seek', timer: rand(0.3, 1.2), bursts: 0, shots: 0, shotT: 0, los: false, losT: rand(0, 0.2),
      flank: rand(-PI, PI), aimPoint: new Vector3(), crouch: 0, orbitA: rand(0, TAU), orbitDir: Math.random() < 0.5 ? -1 : 1,
      rocketCD: rand(4, 8), chargeCD: rand(4, 7), shootCD: rand(1, 3), stuck: 0, lastPos: new Vector3().copy(bot.pos), stuckT: 0, wants: false, wander: new Vector3(), corpse: null, child: null, soundT: rand(0.5, 3),
    };
    bot.walk = 0;
  },

  update(dt) {
    this.pathBudget = 1;
    this.spawner(dt);
    const list = this._list;
    list.length = 0;
    for (let i = 0; i < BOTS.list.length; i++) list.push(BOTS.list[i]);
    for (let i = 0; i < list.length; i++) {
      const bot = list[i];
      if (!bot.alive) continue;
      bot.age += dt;
      if (bot.building) this.updateBuild(bot, dt);
      else if (bot.overload > 0) this.updateOverload(bot, dt);
      else if (bot.dummy) this.physics(bot, 0, 0, 0, dt);      // practice target: stands and takes it
      else this.think(bot, dt);
      if (!bot.alive) continue;
      this.animate(bot, dt);
      BOTS.updateTransforms(bot);
      if (bot.type === 'skitter') bot.center.copy(bot.pos).addScaledVector(bot.surfN, 0.55);
      BOTS.updatePartFx(bot, dt);
    }
    this.separate();
  },

  spawner(dt) {
    if (!this.active || !this.queue.length) return;
    this.spawnT -= dt;
    if (this.spawnT > 0 || BOTS.list.length >= this.cap) return;
    // prefer a station that is neither busy nor right on top of the player
    let best = null, bs = -Infinity;
    for (const st of ARENA.stations) {
      if (st.bot) continue;
      const d = Math.hypot(st.pos.x - P.pos.x, st.pos.z - P.pos.z);
      const s = (d > 16 ? 100 : 0) - d * 0.6 + rand(0, 45);
      if (s > bs) { bs = s; best = st; }
    }
    if (!best) return;
    this.spawnAt(best, this.queue.shift());
    this.spawnT = this.queue.length > 14 ? 0.6 : 1.15;
  },

  updateBuild(bot, dt) {
    const m = bot.ai.mender;
    if (m) {
      // a mender's rebuild needs the mender
      if (!m.alive || m.stun > 0 || m.overload > 0 || m.ai.child !== bot) {
        BOTS.collapse(bot, this._a.set(0, 1, 0), 2, 'interrupted');
        return;
      }
    }
    bot.buildT += dt;
    const n = bot.revealOrder.length;
    const want = Math.min(n, Math.floor((bot.buildT / (bot.buildDur * 0.92)) * n));
    while (bot.revealI < want) {
      const part = bot.parts[bot.revealOrder[bot.revealI++]];
      if (!part.attached) continue;
      part.visible = true; part.arrive = 0;
      if (m) this.feedFromScrap(bot, part, m);
      SND.play('assemble', part.c);
    }
    if (bot.buildT >= bot.buildDur) {
      bot.building = false; bot.active = true; bot.buildDone = true;
      for (const p of bot.parts) if (p.attached) { p.visible = true; p.arrive = 1; p.from = null; }
      bot.station = bot.station || null;
      if (bot.station) { bot.station.bot = null; bot.station = null; }
      if (m) { m.ai.child = null; m.ai.corpse = null; m.ai.mode = 'seek'; m.ai.timer = 2.5; }
      bot.ai.mender = null;
      bot.state = bot.type === 'wasp' ? 'orbit' : 'idle';
      bot.stateT = 0;
      bot.cool = rand(1.2, 2.4);
      FX.ringPuff(bot.center, 3, 0.3, 1.8, 5);
    }
  },

  feedFromScrap(bot, part, mender) {
    const piece = DEB.nearest(bot.pos, 11, this.scrapFilter);
    if (!piece) return;
    part.from = (part.from || new Vector3()).copy(piece.pos);
    FX.sparks(piece.pos, 0, 1, 0, 5, 4, 3.8, 0.8, 2.6);
    DEB.remove(piece);
    FX.beams.add(mender.center, part.from, 3.4, 0.5, 2.4, 0.08, 0.35);
  },
  scrapFilter(p) { return p.mass < 320; },

  updateOverload(bot, dt) {
    bot.overload -= dt;
    bot.overloadBeep -= dt;
    if (bot.overloadBeep <= 0) { bot.overloadBeep = 0.09 + Math.max(0, bot.overload) * 0.14; SND.play('coreMark', bot.center); }
    if (bot.type === 'wasp' || !bot.grounded) {
      bot.vel.y -= MOVE.gravity * dt * (bot.type === 'wasp' ? 0.5 : 1);
      if (bot.type === 'wasp' || bot.type === 'skitter') { bot.pos.addScaledVector(bot.vel, dt); if (W.sphere(bot.pos, 0.3).hit) bot.vel.set(0, 0, 0); }
      else this.physics(bot, 0, 0, 0, dt);
    }
    if (Math.random() < dt * 40) FX.sparks(bot.center, rand(-1, 1), rand(-0.2, 1), rand(-1, 1), 3, 8, 4.2, 0.4, 2.8);
    if (bot.overload <= 0) { bot.overload = 0.0001; BOTS.detonate(bot); }
  },

  /* ---------- shared physics ---------- */
  physics(bot, wx, wz, speed, dt) {
    const v = bot.vel;
    const ground = bot.grounded;
    if ((wx || wz) && speed > 1 && bot.ai) bot.ai.wants = true;
    if (ground && bot.stun <= 0) { v.x = damp(v.x, wx * speed, 9, dt); v.z = damp(v.z, wz * speed, 9, dt); }
    v.y -= MOVE.gravity * dt;
    const r = Math.min(1.1, bot.def.radius * 0.82), h = bot.type === 'bulwark' ? 3.4 : 2.1;
    const c = bot.contact;
    W.moveCapsule(bot.pos, v, dt, r, h, c);
    bot.grounded = c.ground;
    if (c.wall && c.wallBox && !c.wallBox.rot) {
      const top = c.wallBox.cy + c.wallBox.hy, rise = top - bot.pos.y;
      if (rise > 0.02 && rise < 0.8) { bot.pos.y = top + 0.02; bot.grounded = true; }
    }
    if (c.ground && c.groundBox) {
      const b = c.groundBox;
      if (b.conveyor) {
        // a machine that is walking braces against the belt; a stunned one rides it
        const k = (wx || wz) && speed > 1 && bot.stun <= 0 ? 0.35 : 1;
        bot.pos.x += b.conveyor.x * k * dt; bot.pos.z += b.conveyor.z * k * dt;
      }
    }
  },

  dieInLava(bot) {
    if (bot.pos.y >= ARENA.lavaAt(bot.pos.x, bot.pos.z) + 0.1 && bot.pos.y > -20) return false;
    // left to themselves, machines boost back out; only the player can put one under
    if (bot.wasHit <= 0 && this.thrusterHop(bot, 15)) return false;
    this._a.set(bot.pos.x, bot.pos.y + 0.4, bot.pos.z);
    FX.burst(this._a, 40, 9, 5, 1.5, 0.15, 0.16, 0.8, 14, 1, 0.04);
    SND.play('splash', this._a);
    bot.vel.multiplyScalar(0.2);
    BOTS.collapse(bot, this._b.set(0, 1, 0), 2, bot.wasHit > 0 ? 'lava' : 'enemy');
    return true;
  },

  /* jump jets toward solid footing: used to clear the melt and to unstick */
  thrusterHop(bot, up) {
    let n = NAV.nearest(bot.pos);
    if (!n) return false;
    const ahead = bot.path.length > bot.pathI ? NAV.nodes[bot.path[Math.min(bot.pathI + 1, bot.path.length - 1)]] : null;
    if (ahead && Math.hypot(ahead.x - bot.pos.x, ahead.z - bot.pos.z) < 11) n = ahead;
    else if (n.links.length) n = NAV.nodes[pick(n.links).to];
    const T = up / MOVE.gravity * 2;
    bot.vel.set(clamp((n.x - bot.pos.x) / T, -9, 9), up + Math.max(0, n.y - bot.pos.y) * 1.2, clamp((n.z - bot.pos.z) / T, -9, 9));
    bot.pos.y = Math.max(bot.pos.y + 0.06, ARENA.lavaAt(bot.pos.x, bot.pos.z) + 0.2);
    bot.grounded = false;
    bot.state = bot.type === 'skitter' ? 'fall' : 'jump'; bot.stateT = 0; bot.token = false; bot.laser = 0;
    bot.path.length = 0; bot.repathT = 0;
    SND.play('djump', bot.pos);
    FX.burst(bot.pos, 14, 5, 3.4, 1.4, 0.3, 0.12, 0.4, 6, 2);
    return true;
  },

  /* a walker that wants to move but is not moving does something about it */
  checkStuck(bot, dt) {
    const a = bot.ai;
    a.stuckT += dt;
    if (a.stuckT < 0.8) return;
    a.stuckT = 0;
    const moved = a.lastPos.distanceToSquared(bot.pos);
    a.lastPos.copy(bot.pos);
    const wants = a.wants;
    a.wants = false;
    if (!wants || moved > 0.25 || bot.state !== 'idle' || bot.stun > 0) { a.stuckN = 0; return; }
    a.stuckN = (a.stuckN || 0) + 1;
    a.timer = 0; a.orbitDir = -a.orbitDir;
    if (bot.type === 'bulwark') {
      for (const c of ARENA.covers) if (c.alive && Math.hypot(c.pos.x - bot.pos.x, c.pos.z - bot.pos.z) < 3.2 && Math.abs(c.floor - bot.pos.y) < 2) ARENA.smashCover(c, this._a.set(Math.sin(bot.yaw), 0, Math.cos(bot.yaw)));
      if (a.stuckN >= 3 && bot.legsLost < 2) { a.stuckN = 0; this.thrusterHop(bot, 11); return; }
      this.pickFlank(bot, 6, 20);
      bot.path.length = 0; bot.repathT = 0;
      return;
    }
    if (bot.type === 'lancer') { if (a.cover) { a.cover.owner = null; a.cover = null; } this.pickFlank(bot); a.mode = a.mode === 'charge' ? 'charge' : 'strafe'; }
    if (bot.legsLost < 2 && this.thrusterHop(bot, 9.5)) return;
    bot.path.length = 0; bot.repathT = 0;
  },

  think(bot, dt) {
    const a = bot.ai;
    if (bot.hurtT > 0) bot.hurtT -= dt;
    if (bot.wasHit > 0) bot.wasHit -= dt;
    if (bot.flinch > 0) bot.flinch = Math.max(0, bot.flinch - dt * 3);
    bot.cool -= dt;
    bot.stateT += dt;
    a.losT -= dt;
    if (a.losT <= 0) {
      a.losT = 0.18;
      this._a.set(bot.center.x, bot.center.y + (bot.type === 'wasp' ? 0 : 0.55), bot.center.z);
      a.los = P.alive && this._a.distanceTo(P.chest) < 70 && W.lineClear(this._a, P.chest);
    }
    a.soundT -= dt;

    if (bot.state === 'thrown') { this.thrown(bot, dt); return; }
    if (bot.state === 'carry') { this.carry(bot, dt); return; }
    if (bot.state === 'spiral') { this.spiral(bot, dt); return; }

    if (bot.stun > 0) {
      bot.stun -= dt; bot.laser = 0; bot.token = false;
      if (bot.type === 'skitter') { this.skitterFall(bot, dt); return; }
      if (bot.type === 'wasp') {
        bot.vel.y -= 5 * dt; bot.vel.multiplyScalar(Math.exp(-1.2 * dt));
        this.fly(bot, dt);
        return;
      }
      const was = bot.vel.y;
      if (bot.grounded) { bot.vel.x *= Math.exp(-3 * dt); bot.vel.z *= Math.exp(-3 * dt); }
      this.physics(bot, 0, 0, 0, dt);
      if (bot.grounded && was < -19) { const leg = bot.parts.find((p) => p.attached && p.role === 'leg'); if (leg) BOTS.damage(bot, leg, -was * 2.2, this._a.set(0, -1, 0), 'slam', 3); }
      if (bot.alive) this.dieInLava(bot);
      return;
    }
    switch (bot.type) {
      case 'skitter': this.skitter(bot, dt); break;
      case 'lancer': this.lancer(bot, dt); break;
      case 'bulwark': this.bulwark(bot, dt); break;
      case 'wasp': this.wasp(bot, dt); break;
      case 'mender': this.mender(bot, dt); break;
    }
    if (bot.alive && bot.type !== 'wasp') this.checkStuck(bot, dt);
  },

  /* ---------- path following for walkers; returns the heading in _n ---------- */
  follow(bot, goal, dt) {
    const a = bot.ai;
    bot.repathT -= dt;
    if (bot.repathT <= 0 && this.pathBudget > 0 && bot.grounded) {
      this.pathBudget--;
      bot.repathT = rand(1.1, 1.8);
      const big = bot.type === 'bulwark';
      NAV.path(NAV.nearest(bot.pos), NAV.nearest(goal), bot.path, big, !big);
      bot.pathI = 0;
    }
    let tx = goal.x, ty = goal.y, tz = goal.z, jump = false;
    while (bot.pathI < bot.path.length) {
      const n = NAV.nodes[bot.path[bot.pathI]];
      if (!n) break;
      const d = Math.hypot(n.x - bot.pos.x, n.z - bot.pos.z);
      if (d < 1.3 && Math.abs(n.y - bot.pos.y) < 1.6) { bot.pathI++; continue; }
      tx = n.x; ty = n.y; tz = n.z;
      jump = bot.pathI > 0 ? NAV.linkIsJump(bot.path[bot.pathI - 1], n.id) : n.y - bot.pos.y > 1.7;
      break;
    }
    const dx = tx - bot.pos.x, dz = tz - bot.pos.z, d = Math.hypot(dx, dz);
    if (jump && bot.grounded && d < 10 && bot.legsLost === 0 && bot.type !== 'bulwark') {
      // thruster hop to the next ledge
      const dy = ty - bot.pos.y;
      const T = 0.75 + Math.max(0, dy) * 0.075 + d * 0.02;
      bot.vel.set(dx / T, (dy + 0.5 * MOVE.gravity * T * T) / T + 1, dz / T);
      bot.grounded = false;
      bot.pos.y += 0.06;
      bot.state = 'jump'; bot.stateT = 0;
      SND.play('djump', bot.center);
      FX.burst(bot.pos, 14, 5, 3.4, 1.4, 0.3, 0.12, 0.4, 6, 2);
      this._n.set(0, 0, 0);
      return d;
    }
    if (d > 0.35) this._n.set(dx / d, 0, dz / d); else this._n.set(0, 0, 0);
    // walkers balk at the molten edge, and sidle along it rather than stand there
    const nx = this._n.x, nz = this._n.z;
    if (bot.grounded && (nx || nz) && NAV.molten(bot.pos.x + nx * 1.3, bot.pos.y, bot.pos.z + nz * 1.3)) {
      this._n.set(0, 0, 0);
      for (let k = 0; k < SIDLE.length; k++) {
        const c = Math.cos(SIDLE[k]), s = Math.sin(SIDLE[k]), rx = nx * c - nz * s, rz = nx * s + nz * c;
        if (NAV.molten(bot.pos.x + rx * 1.3, bot.pos.y, bot.pos.z + rz * 1.3)) continue;
        this._n.set(rx, 0, rz);
        break;
      }
      bot.ai.wants = true;
    }
    return Math.hypot(goal.x - bot.pos.x, goal.z - bot.pos.z);
  },

  face(bot, x, z, dt, rate = 7) {
    const want = Math.atan2(x - bot.pos.x, z - bot.pos.z);
    const d = Math.atan2(Math.sin(want - bot.yaw), Math.cos(want - bot.yaw));
    bot.yaw += clamp(d, -rate * dt, rate * dt);
    return d;
  },

  /* lead the target; speed and distance make the shot scatter */
  solveAim(bot, from, boltSpeed, out, lead = 0.9) {
    const dist = from.distanceTo(P.chest);
    const t = dist / boltSpeed;
    out.set(P.chest.x + P.vel.x * t * lead, P.chest.y + P.vel.y * t * lead * 0.35, P.chest.z + P.vel.z * t * lead);
    return dist;
  },
  scatter(dir, extra = 0) {
    const sp = P.vel.length();
    const s = 0.012 + Math.min(0.085, sp * sp * 0.000075) + extra;
    dir.x += rand(-s, s); dir.y += rand(-s, s) * 0.7; dir.z += rand(-s, s);
    return dir.normalize();
  },

  rangedBusy() {
    let n = 0;
    for (const b of BOTS.list) if (b.token) n++;
    return n;
  },

  separate() {
    const L = BOTS.list;
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      if (a.building || a.type === 'skitter' && a.surfN.y < 0.8) continue;
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j];
        if (b.building) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, dy = b.pos.y - a.pos.y;
        const r = (a.def.radius + b.def.radius) * 0.85;
        const d2 = dx * dx + dz * dz;
        if (d2 > r * r || Math.abs(dy) > 1.6) continue;
        const d = Math.sqrt(d2) || 0.01, push = (r - d) * 0.12;
        const ma = a.def.mass, mb = b.def.mass, ka = mb / (ma + mb), kb = ma / (ma + mb);
        a.pos.x -= (dx / d) * push * ka * 2; a.pos.z -= (dz / d) * push * ka * 2;
        b.pos.x += (dx / d) * push * kb * 2; b.pos.z += (dz / d) * push * kb * 2;
      }
    }
  },

  /* ---------- LANCER: takes cover, flanks, suppresses ---------- */
  pickCover(bot) {
    const a = bot.ai;
    const last = a.cover || a.lastCover;      // never settle straight back into the spot just left
    if (a.cover) { a.cover.owner = null; a.cover = null; }
    a.lastCover = last;
    let best = null, bs = Infinity;
    for (const cp of ARENA.coverPoints) {
      if (!cp.cover.alive || cp.owner || cp === last) continue;
      const c = cp.cover.pos;
      if ((P.pos.x - c.x) * (cp.pos.x - c.x) + (P.pos.z - c.z) * (cp.pos.z - c.z) > 0) continue;
      const dp = Math.hypot(cp.pos.x - P.pos.x, cp.pos.z - P.pos.z);
      if (dp < 8 || dp > 38) continue;
      if (ARENA.lavaAt(cp.pos.x, cp.pos.z) > cp.pos.y - 0.2) continue;
      const ang = Math.atan2(cp.pos.x - P.pos.x, cp.pos.z - P.pos.z);
      const off = Math.abs(Math.atan2(Math.sin(ang - a.flank), Math.cos(ang - a.flank)));
      const s = Math.hypot(cp.pos.x - bot.pos.x, cp.pos.z - bot.pos.z) + off * 6 + Math.abs(cp.pos.y - bot.pos.y) * 1.4 + rand(0, 6);
      if (s < bs) { bs = s; best = cp; }
    }
    if (best) { best.owner = bot; a.cover = best; bot.repathT = 0; }
    return best;
  },
  pickFlank(bot, min = 9, max = 22) {
    const a = bot.ai;
    for (let k = 0; k < 8; k++) {
      const ang = Math.atan2(bot.pos.x - P.pos.x, bot.pos.z - P.pos.z) + rand(0.5, 1.5) * a.orbitDir;
      const d = rand(min, max);
      this._c.set(P.pos.x + Math.sin(ang) * d, bot.pos.y, P.pos.z + Math.cos(ang) * d);
      const n = NAV.nearest(this._c);
      if (n && (bot.type !== 'bulwark' || n.big)) { a.wander.set(n.x, n.y, n.z); bot.repathT = 0; return; }
    }
    a.orbitDir = -a.orbitDir;
    a.wander.set(rand(-40, 40), bot.pos.y, rand(-40, 40));
  },

  lancer(bot, dt) {
    const a = bot.ai;
    if (bot.state === 'jump') {
      this.physics(bot, 0, 0, 0, dt);
      this.face(bot, P.pos.x, P.pos.z, dt);
      if (bot.grounded && bot.stateT > 0.15) { bot.state = 'idle'; bot.repathT = 0; FX.dust(bot.pos, 1, 8); }
      this.dieInLava(bot);
      return;
    }
    const crawling = bot.legsLost >= 2;
    const speed = bot.def.speed * (crawling ? 0.22 : bot.legsLost === 1 ? 0.45 : 1);
    bot.crawl = damp(bot.crawl, crawling ? 1 : 0, 6, dt);
    const dist = bot.center.distanceTo(P.chest);
    const canShoot = BOTS.has(bot, 'gun') && !bot.disarmed;

    if (!canShoot) { this.disarmed(bot, speed, dt); return; }
    if (bot.blind) { this.blindFire(bot, speed, dt); return; }

    let mx = 0, mz = 0;
    // pick where to be
    if (!crawling) {
      if (a.mode === 'seek') {
        if (!this.pickCover(bot)) { this.pickFlank(bot); a.mode = 'strafe'; }
        else a.mode = 'move';
        a.timer = 0;
      }
      if (a.mode === 'move') {
        const c = a.cover;
        if (!c || !c.cover.alive) a.mode = 'seek';
        else {
          const d = this.follow(bot, c.pos, dt);
          mx = this._n.x; mz = this._n.z;
          a.timer += dt;
          if (d < 0.7 && Math.abs(bot.pos.y - c.pos.y) < 1.5) { a.mode = 'hide'; a.timer = rand(0.4, 1.3); a.bursts = 0; a.hideT = rand(5, 8); }
          else if (a.timer > 9) a.mode = 'seek';
        }
      } else if (a.mode === 'hide') {
        const c = a.cover;
        a.timer -= dt;
        a.hideT -= dt;                       // nobody camps: after a few seconds they move up or round
        const exposed = (a.hideT <= 0 && bot.state === 'idle') || !c || !c.cover.alive || (P.pos.x - c.cover.pos.x) * (bot.pos.x - c.cover.pos.x) + (P.pos.z - c.cover.pos.z) * (bot.pos.z - c.cover.pos.z) > 1.5 || dist < 6;
        if (exposed || a.bursts >= 3) { a.flank = rand(-PI, PI); a.mode = 'seek'; }
        else if (a.timer <= 0 && bot.state === 'idle' && P.alive && this.rangedBusy() < this.rangedMax) this.beginAim(bot, 0.75);
      } else if (a.mode === 'strafe') {
        const d = this.follow(bot, a.wander, dt);
        mx = this._n.x; mz = this._n.z;
        a.timer += dt;
        if (d < 1.4 || a.timer > 3.5) {
          a.timer = 0;
          if (Math.random() < 0.5) a.mode = 'seek'; else this.pickFlank(bot);
        }
      }
    } else { // crawling: drag toward the player and keep shooting
      const d = Math.hypot(P.pos.x - bot.pos.x, P.pos.z - bot.pos.z);
      if (d > 5) { mx = (P.pos.x - bot.pos.x) / d; mz = (P.pos.z - bot.pos.z) / d; }
    }

    // shoot while moving, and suppress the last place seen
    if (bot.state === 'idle' && bot.cool <= 0 && a.mode !== 'hide' && P.alive && a.los && dist < 42 && this.rangedBusy() < this.rangedMax) this.beginAim(bot, crawling ? 1 : 0.8);
    this.shootCycle(bot, dt, 40, 6, 3);

    const crouch = a.mode === 'hide' && bot.state === 'idle' ? 1 : 0;
    a.crouch = damp(a.crouch, crouch, 10, dt);
    this.physics(bot, mx, mz, speed * (bot.state === 'idle' ? 1 : 0.4), dt);
    if (bot.state !== 'idle' || a.los && dist < 30) this.face(bot, P.pos.x, P.pos.z, dt);
    else if (mx || mz) this.face(bot, bot.pos.x + mx, bot.pos.z + mz, dt);
    if (bot.alive) this.dieInLava(bot);
  },

  beginAim(bot, windup) {
    bot.state = 'aim'; bot.stateT = 0; bot.token = true;
    bot.ai.windup = windup;
    bot.laser = 0.01;
    SND.play('aim', bot.center);
  },
  /* aim (with a visible laser) -> burst -> rest */
  shootCycle(bot, dt, boltSpeed, dmg, count) {
    const a = bot.ai;
    if (bot.state === 'aim') {
      const from = BOTS.muzzle(bot, this._a);
      // the laser tracks, then locks just before the shot
      if (bot.stateT < a.windup - 0.22) this.solveAim(bot, from, boltSpeed, a.aimPoint);
      bot.laser = clamp(bot.stateT / a.windup, 0.05, 1);
      if (bot.stateT >= a.windup) { bot.state = 'fire'; bot.stateT = 0; a.shots = count; a.shotT = 0; bot.laser = 0; }
    } else if (bot.state === 'fire') {
      a.shotT -= dt;
      if (a.shotT <= 0 && a.shots > 0) {
        a.shots--; a.shotT = 0.13;
        const from = BOTS.muzzle(bot, this._a);
        if (a.shots < count - 1) this.solveAim(bot, from, boltSpeed, a.aimPoint, 0.75);
        const dir = this._b.subVectors(a.aimPoint, from).normalize();
        this.scatter(dir, bot.legsLost ? 0.02 : 0);
        from.addScaledVector(dir, 0.55);
        WEAP.enemyBolt(from, dir, boltSpeed, dmg, bot);
        bot.flinch = Math.max(bot.flinch, 0.25);
      }
      if (a.shots <= 0 && a.shotT <= 0) {
        bot.state = 'idle'; bot.token = false; a.bursts++;
        bot.cool = rand(1.5, 2.8) - this.wave * 0.15;
        a.timer = rand(0.6, 1.4);
      }
    } else bot.laser = 0;
  },

  disarmed(bot, speed, dt) {
    const a = bot.ai;
    bot.laser = 0; bot.token = false;
    if (a.mode !== 'rearm' && a.mode !== 'charge') {
      const arm = bot.parts.find((p) => p.attached && p.limb === 'armR' && p.seg === 1) || bot.parts.find((p) => p.attached && p.limb === 'armL' && p.seg === 1);
      a.pickup = arm && bot.legsLost < 2 ? DEB.nearest(bot.pos, 22, this.gunFilter) : null;
      a.mode = a.pickup ? 'rearm' : 'charge';
      a.timer = 0; bot.state = 'idle';
    }
    let mx = 0, mz = 0, sp = speed;
    if (a.mode === 'rearm') {
      const g = a.pickup;
      a.timer += dt;
      if (!g || !g.alive || g.mode !== 'phys' || a.timer > 7) a.mode = 'charge';
      else {
        const d = this.follow(bot, g.pos, dt);
        mx = this._n.x; mz = this._n.z;
        this.face(bot, g.pos.x, g.pos.z, dt);
        if (d < 1.4 && Math.abs(g.pos.y - bot.pos.y) < 2) this.rearm(bot, g);
      }
    } else if (a.mode === 'charge') {
      const d = Math.hypot(P.pos.x - bot.pos.x, P.pos.z - bot.pos.z);
      sp = speed * 1.5;
      if (bot.state === 'melee') {
        sp = 0;
        this.face(bot, P.pos.x, P.pos.z, dt, 9);
        if (bot.stateT > 0.55) {
          if (bot.center.distanceTo(P.chest) < 2.8) {
            if (TIME.real < WEAP.dodgeUntil) WEAP.perfectDodge(); else GAME.hurt(14, bot.center);
          }
          SND.play('whiff', bot.center);
          bot.state = 'idle'; bot.cool = 1.2;
        }
      } else {
        if (d < 8 && Math.abs(P.pos.y - bot.pos.y) < 3) { mx = (P.pos.x - bot.pos.x) / (d || 1); mz = (P.pos.z - bot.pos.z) / (d || 1); }
        else { this.follow(bot, P.pos, dt); mx = this._n.x; mz = this._n.z; }
        this.face(bot, bot.pos.x + mx, bot.pos.z + mz, dt);
        if (bot.cool <= 0 && bot.center.distanceTo(P.chest) < 2.4) { bot.state = 'melee'; bot.stateT = 0; SND.play('melee', bot.center); }
      }
    }
    this.physics(bot, mx, mz, sp, dt);
    if (bot.alive) this.dieInLava(bot);
  },
  gunFilter(p) { return p.shape === SH.gunBody && p.s.x < 1.4; },

  /* take a fallen weapon and make it part of you again */
  rearm(bot, piece) {
    const right = bot.parts.some((p) => p.attached && p.limb === 'armR' && p.seg === 1);
    const joint = right ? 5 : 7;
    const gunDefs = bot.parts.filter((p) => p.role === 'gun');
    DEB.remove(piece);
    for (const p of gunDefs) {
      if (p.attached) continue;
      p.attached = true; p.visible = true; p.arrive = 1;
      p.joint = joint; p.limb = right ? 'armR' : 'armL'; p.seg = p.shape === SH.gunBody ? 2 : 3;
      p.slot = PARTS.alloc(p.shape);
      p.hp = p.max * 0.7; p.dmg = 0.4; p.pending = 0;
    }
    bot.disarmed = false;
    bot.ai.mode = 'seek'; bot.ai.gunJoint = joint;
    bot.cool = 0.9;
    SND.play('catchIt', bot.center);
    FX.sparks(bot.center, 0, 1, 0, 14, 5);
  },

  blindFire(bot, speed, dt) {
    const a = bot.ai;
    a.timer -= dt;
    if (a.timer <= 0) {
      a.timer = rand(0.6, 1.5);
      const ang = rand(0, TAU);
      a.wander.set(Math.sin(ang), 0, Math.cos(ang));
    }
    bot.yaw += Math.sin(bot.age * 2.3) * dt * 2.2;
    this.physics(bot, a.wander.x, a.wander.z, speed * 0.4, dt);
    a.shotT -= dt;
    if (a.shotT <= 0) {
      a.shotT = a.shots > 0 ? 0.14 : rand(0.8, 1.6);
      if (a.shots > 0) a.shots--; else a.shots = 4;
      const from = BOTS.muzzle(bot, this._a);
      // fires at whatever it last imagined: sometimes you, often its friends
      let tx = Math.sin(bot.yaw), tz = Math.cos(bot.yaw), ty = rand(-0.1, 0.1);
      const mate = Math.random() < 0.35 ? BOTS.nearest(bot.center, 22, (o) => o !== bot) : null;
      if (mate) { const d = this._c.subVectors(mate.center, from).normalize(); tx = d.x + rand(-0.12, 0.12); ty = d.y; tz = d.z + rand(-0.12, 0.12); }
      const dir = this._b.set(tx, ty, tz).normalize();
      from.addScaledVector(dir, 0.55);
      WEAP.enemyBolt(from, dir, 34, 5, bot, true);
    }
    if (bot.alive) this.dieInLava(bot);
  },

  /* ---------- BULWARK: shield, cannon, rockets, a charge you can read ---------- */
  bulwark(bot, dt) {
    const a = bot.ai;
    const dist = bot.center.distanceTo(P.chest);
    const flat = Math.hypot(P.pos.x - bot.pos.x, P.pos.z - bot.pos.z);
    const crawling = bot.legsLost >= 2;
    bot.crawl = damp(bot.crawl, crawling ? 0.65 : 0, 3, dt);
    const speed = bot.def.speed * (crawling ? 0.2 : bot.legsLost ? 0.5 : 1);
    a.chargeCD -= dt; a.rocketCD -= dt;
    let mx = 0, mz = 0, sp = speed;

    if (bot.state === 'jump') {
      this.physics(bot, 0, 0, 0, dt);
      this.face(bot, P.pos.x, P.pos.z, dt, 1.9);
      if (bot.grounded && bot.stateT > 0.15) { bot.state = 'idle'; bot.repathT = 0; FX.dust(bot.pos, 2, 12); FX.shakeAt(bot.pos, 0.2, 22); }
      this.dieInLava(bot);
      return;
    }
    if (bot.state === 'telegraph') {
      sp = 0;
      this.face(bot, P.pos.x, P.pos.z, dt, 3.2);
      if (Math.random() < dt * 24) FX.sparks(bot.pos, rand(-1, 1), 0.7, rand(-1, 1), 5, 7, 4, 0.7, 0.2);
      if (bot.stateT > 1.0) { bot.state = 'charge'; bot.stateT = 0; a.hitDone = false; SND.play('bossCharge', bot.center); }
    } else if (bot.state === 'charge') {
      this.face(bot, P.pos.x, P.pos.z, dt, 0.7);
      mx = Math.sin(bot.yaw); mz = Math.cos(bot.yaw); sp = 18;
      bot.vel.x = mx * sp; bot.vel.z = mz * sp;
      for (const c of ARENA.covers) {
        if (!c.alive) continue;
        if (Math.hypot(c.pos.x - bot.pos.x, c.pos.z - bot.pos.z) < 2.3 && Math.abs(c.floor - bot.pos.y) < 2) ARENA.smashCover(c, this._a.set(mx, 0, mz));
      }
      DEB.plough(bot.pos, bot.vel);
      if (!a.hitDone && dist < 2.6) {
        a.hitDone = true;
        if (TIME.real < WEAP.dodgeUntil) WEAP.perfectDodge();
        else {
          GAME.hurt(22, bot.center);
          if (P.state === 'swing' || P.state === 'zip') GRAPPLE.drop();
          P.vel.set(mx * 22, 11, mz * 22);
          P.setState('air'); P.grounded = false;
        }
      }
      if (Math.random() < dt * 30) FX.sparks(bot.pos, -mx, 0.4, -mz, 6, 8);
      const hitWall = bot.contact.wall && bot.vel.x * bot.vel.x + bot.vel.z * bot.vel.z < 60 && bot.stateT > 0.2;
      const lx = bot.pos.x + mx * 2.5, lz = bot.pos.z + mz * 2.5;
      const edge = ARENA.lavaAt(lx, lz) > bot.pos.y - 3 && W.groundBelow(lx, bot.pos.y + 1, lz, 6) < ARENA.lavaAt(lx, lz);
      if (bot.stateT > 1.5 || hitWall || edge) {
        if (hitWall) { bot.stun = 1.6; FX.shakeAt(bot.center, 0.5, 30); SND.play('bossSlam', bot.center); FX.dust(bot.pos, 2.2, 18); }
        if (edge) { bot.vel.x = 0; bot.vel.z = 0; mx = mz = 0; sp = 0; }
        bot.state = 'idle'; a.chargeCD = rand(7, 10); bot.cool = 1.2;
      }
    } else if (bot.state === 'rocketAim') {
      sp = speed * 0.35;
      this.face(bot, P.pos.x, P.pos.z, dt, 3);
      const pod = BOTS.partByRole(bot, 'rocket');
      if (!pod) bot.state = 'idle';
      else {
        pod.flash = 0.35 + 0.35 * Math.sin(bot.stateT * 30);
        if (bot.stateT > 0.95) {
          const from = this._a.copy(pod.c); from.y += 0.7;
          const dir = this._b.subVectors(P.chest, from).normalize();
          dir.y += 0.18; dir.normalize();
          WEAP.enemyRocket(from, dir, bot);
          bot.state = 'idle'; a.rocketCD = rand(7, 11) - this.wave; bot.cool = 1.4;
        }
      }
    } else {
      // advance relentlessly, circling once close
      if (flat > 13 || Math.abs(P.pos.y - bot.pos.y) > 3) { this.follow(bot, P.pos, dt); mx = this._n.x; mz = this._n.z; }
      else {
        a.timer -= dt;
        if (a.timer <= 0) { a.timer = rand(2, 4); this.pickFlank(bot, 7, 14); }
        this.follow(bot, a.wander, dt); mx = this._n.x; mz = this._n.z;
      }
      this.face(bot, P.pos.x, P.pos.z, dt, 1.9);   // slow to turn: get behind it
      if (bot.state === 'idle' && P.alive) {
        if (a.chargeCD <= 0 && !crawling && !bot.legsLost && flat > 6 && flat < 24 && Math.abs(P.pos.y - bot.pos.y) < 2.5 && a.los && !bot.blind) {
          bot.state = 'telegraph'; bot.stateT = 0;
          SND.play('bulwarkRoar', bot.center);
        } else if (a.rocketCD <= 0 && !bot.noRockets && dist < 55 && a.los) {
          bot.state = 'rocketAim'; bot.stateT = 0;
          SND.play('rocketBeep', bot.center);
        } else if (bot.cool <= 0 && a.los && BOTS.has(bot, 'gun') && dist < 40 && this.rangedBusy() < this.rangedMax) this.beginAim(bot, 0.9);
      }
    }
    if (bot.state === 'aim' || bot.state === 'fire') this.shootCycle(bot, dt, 32, 7, bot.blind ? 2 : 4);

    a.soundT -= dt * (Math.hypot(bot.vel.x, bot.vel.z) / bot.def.speed);
    if (a.soundT <= 0 && bot.grounded) { a.soundT = 0.75; SND.play('heavyStep', bot.pos); FX.dust(bot.pos, 0.7, 5); FX.shakeAt(bot.pos, 0.08, 18); }
    if (bot.state === 'charge') { bot.grounded = bot.grounded || bot.contact.ground; bot.vel.y -= MOVE.gravity * dt; W.moveCapsule(bot.pos, bot.vel, dt, 1.0, 3.4, bot.contact); bot.grounded = bot.contact.ground; }
    else this.physics(bot, mx, mz, sp, dt);
    if (bot.alive) this.dieInLava(bot);
  },

  /* ---------- WASP: circles, whines, dives ---------- */
  fly(bot, dt) {
    const v = bot.vel;
    const sp = v.length();
    if (sp > 0.1) {
      const h = this._h;
      const d = this._x.copy(v).multiplyScalar(1 / sp);
      if (W.raycast(bot.pos.x, bot.pos.y, bot.pos.z, d.x, d.y, d.z, 0.8 + sp * dt, h)) {
        const vn = v.x * h.nx + v.y * h.ny + v.z * h.nz;
        if (vn < 0) { v.x -= h.nx * vn * 1.5; v.y -= h.ny * vn * 1.5; v.z -= h.nz * vn * 1.5; }
        bot.contactHit = true;
      } else bot.contactHit = false;
    }
    bot.pos.addScaledVector(v, dt);
    bot.pos.x = clamp(bot.pos.x, -56, 56); bot.pos.z = clamp(bot.pos.z, -56, 56);
    bot.pos.y = clamp(bot.pos.y, -4, bot.state === 'thrown' || bot.state === 'spiral' ? 40 : 29);
    const res = W.sphere(bot.pos, 0.55);
    if (res.hit) bot.contactHit = true;
  },

  wasp(bot, dt) {
    const a = bot.ai;
    const dist = bot.center.distanceTo(P.chest);
    a.shootCD -= dt;
    if (a.soundT <= 0) { a.soundT = rand(1.4, 3); SND.play('skitter', bot.pos, 0.5); }
    if (bot.state === 'dive') {
      const sp = bot.vel.length();
      bot.vel.multiplyScalar(damp(sp, 25, 3, dt) / (sp || 1));
      this.fly(bot, dt);
      if (!a.hitDone && dist < 1.5) {
        a.hitDone = true;
        if (TIME.real < WEAP.dodgeUntil) WEAP.perfectDodge(); else GAME.hurt(10, bot.center);
      }
      if (bot.stateT > 1.25 || bot.contactHit || a.hitDone) { bot.state = 'orbit'; bot.stateT = 0; bot.cool = rand(3, 5); bot.vel.y += 8; bot.token = false; }
      bot.yaw = Math.atan2(bot.vel.x, bot.vel.z);
    } else if (bot.state === 'aim') {
      bot.vel.multiplyScalar(Math.exp(-4 * dt));
      bot.vel.y += Math.sin(bot.stateT * 30) * dt * 6;
      this.fly(bot, dt);
      this.face(bot, P.pos.x, P.pos.z, dt, 10);
      bot.laser = clamp(bot.stateT / 0.7, 0.05, 1);
      this.solveAim(bot, bot.pos, 25, a.aimPoint, 0.8);
      if (bot.stateT > 0.7) {
        bot.state = 'dive'; bot.stateT = 0; a.hitDone = false; bot.laser = 0;
        bot.vel.subVectors(a.aimPoint, bot.pos).normalize();
        this.scatter(bot.vel, 0).multiplyScalar(14);
        SND.play('waspDive', bot.pos);
      }
    } else {
      bot.state = 'orbit';
      a.orbitA += dt * 0.5 * a.orbitDir;
      const r = 12 + Math.sin(bot.age * 0.7 + bot.id) * 4;
      const tx = clamp(P.pos.x + Math.cos(a.orbitA) * r, -52, 52), tz = clamp(P.pos.z + Math.sin(a.orbitA) * r, -52, 52);
      const ty = clamp(P.pos.y + 6 + Math.sin(bot.age * 1.3 + bot.id * 2) * 2.5, 3, 28);
      const want = this._a.set(tx - bot.pos.x, ty - bot.pos.y, tz - bot.pos.z);
      const d = want.length();
      want.multiplyScalar(Math.min(bot.def.speed, d * 1.6) / (d || 1));
      bot.vel.x = damp(bot.vel.x, want.x, 2.2, dt); bot.vel.y = damp(bot.vel.y, want.y, 2.2, dt); bot.vel.z = damp(bot.vel.z, want.z, 2.2, dt);
      this.fly(bot, dt);
      if (bot.contactHit) { a.orbitDir = -a.orbitDir; bot.vel.y += 3; }
      this.face(bot, P.pos.x, P.pos.z, dt, 5);
      if (P.alive && a.los && !bot.blind) {
        if (bot.cool <= 0 && dist < 26 && this.rangedBusy() < this.rangedMax) { bot.state = 'aim'; bot.stateT = 0; bot.token = true; SND.play('aim', bot.pos); }
        else if (a.shootCD <= 0 && dist < 30 && BOTS.has(bot, 'gun')) {
          a.shootCD = rand(2.2, 4);
          const from = BOTS.muzzle(bot, this._b);
          this.solveAim(bot, from, 30, this._c);
          const dir = this._c.sub(from).normalize();
          this.scatter(dir);
          WEAP.enemyBolt(from, dir, 30, 5, bot);
        }
      }
      if (bot.blind) { bot.vel.x += Math.sin(bot.age * 5 + bot.id) * dt * 14; bot.vel.z += Math.cos(bot.age * 4) * dt * 14; }
    }
  },

  /* one rotor gone: it corkscrews into whatever is nearest */
  spiral(bot, dt) {
    bot.token = false; bot.laser = 0;
    const target = BOTS.nearest(bot.pos, 20, (o) => o !== bot && o.type !== 'wasp');
    const v = bot.vel;
    const c = Math.cos(dt * 7), s = Math.sin(dt * 7);
    const x = v.x * c - v.z * s, z = v.x * s + v.z * c;
    v.x = x; v.z = z;
    if (bot.stateT < dt * 2 && Math.hypot(v.x, v.z) < 7) { v.x += rand(-8, 8); v.z += rand(-8, 8); }
    if (target) {
      const d = this._a.subVectors(target.center, bot.pos).normalize();
      v.addScaledVector(d, 24 * dt);
    }
    v.y -= 8 * dt;
    v.multiplyScalar(Math.exp(-0.6 * dt));
    bot.yaw += dt * 16;
    this.fly(bot, dt);
    if (Math.random() < dt * 30) { FX.smoke(bot.pos, 1, 0.3, 0.5); FX.sparks(bot.pos, 0, 1, 0, 2, 5); }
    let boom = bot.contactHit || bot.stateT > 3.2;
    for (const o of BOTS.list) if (o !== bot && o.center.distanceTo(bot.pos) < o.def.radius + 0.7) { boom = true; break; }
    if (boom) { bot.overloadByPlayer = true; BOTS.detonate(bot); }
  },

  thrown(bot, dt) {
    bot.vel.y -= 6 * dt;
    bot.yaw += dt * 22;
    this.fly(bot, dt);
    let boom = bot.contactHit || bot.stateT > 2.2;
    for (const o of BOTS.list) if (o !== bot && o.center.distanceTo(bot.pos) < o.def.radius + 0.9) { boom = true; break; }
    if (BOSS.near(bot.pos, 1)) boom = true;
    FX.add.spawn(bot.pos.x, bot.pos.y, bot.pos.z, 0, 0, 0, 0.4, 1.9, 2.8, 0.35, 0.2);
    if (boom) {
      BOSS.splash(bot.pos, 5, 260, 'blast');
      BOTS.splash(bot.pos, 5.5, 90, 'blast', bot);
      bot.overloadByPlayer = true;
      BOTS.detonate(bot);
    }
  },

  /* with you hanging from it, a wasp strains upward and goes where you look */
  carry(bot, dt) {
    bot.token = false; bot.laser = 0;
    const want = this._a.set(P.look.x * 13, 0, P.look.z * 13);
    const floor = Math.max(0, W.groundBelow(bot.pos.x, bot.pos.y - 5, bot.pos.z, 40));
    want.y = clamp((floor + 11 + Math.max(0, P.look.y) * 14 - bot.pos.y) * 1.4, -6, 8);
    bot.vel.x = damp(bot.vel.x, want.x, 1.6, dt); bot.vel.y = damp(bot.vel.y, want.y, 2.4, dt); bot.vel.z = damp(bot.vel.z, want.z, 1.6, dt);
    this.fly(bot, dt);
    this.face(bot, bot.pos.x + bot.vel.x, bot.pos.z + bot.vel.z, dt, 4);
    if (bot.stateT > 9) { GRAPPLE.drop(); bot.state = 'orbit'; }
    if (GRAPPLE.state !== 'attached' || GRAPPLE.target.bot !== bot) { bot.carried = false; bot.state = 'orbit'; }
  },

  /* ---------- SKITTER: any surface is a floor ---------- */
  skitterOrient(bot, dt) {
    const up = this._up.copy(bot.surfN);
    const f = this._d.copy(bot.heading).addScaledVector(up, -bot.heading.dot(up));
    if (f.lengthSq() < 1e-3) f.set(up.y, up.z, up.x).addScaledVector(up, -f.dot(up));
    f.normalize();
    const x = this._x.crossVectors(up, f).normalize();
    this._m.makeBasis(x, up, f);
    this._q.setFromRotationMatrix(this._m);
    bot.q.slerp(this._q, 1 - Math.exp(-14 * dt));
  },

  skitterFall(bot, dt) {
    const v = bot.vel;
    v.y -= MOVE.gravity * dt;
    const sp = v.length();
    if (sp > 0.01) {
      const d = this._x.copy(v).multiplyScalar(1 / sp);
      const h = this._h;
      const from = this._a.copy(bot.pos).addScaledVector(bot.surfN, 0.35);
      if (W.raycast(from.x, from.y, from.z, d.x, d.y, d.z, sp * dt + 0.4, h) && h.box.kind !== 'catch') {
        bot.pos.set(h.px, h.py, h.pz);
        bot.surfN.set(h.nx, h.ny, h.nz);
        bot.vel.set(0, 0, 0);
        bot.state = 'idle'; bot.token = false; bot.grounded = true;
        bot.cool = Math.max(bot.cool, 0.8);
        this.skitterOrient(bot, dt);
        return;
      }
    }
    bot.pos.addScaledVector(v, dt);
    bot.grounded = false;
    bot.surfN.lerp(UP, 1 - Math.exp(-3 * dt)).normalize();
    this.skitterOrient(bot, dt);
    this.dieInLava(bot);
  },

  skitterMove(bot, dir, speed, dt) {
    const n = bot.surfN, h = this._h;
    const d = this._c.copy(dir).addScaledVector(n, -dir.dot(n));
    if (d.lengthSq() < 0.05) d.set(n.y, n.z, n.x).addScaledVector(n, -d.dot(n));
    d.normalize();
    bot.heading.lerp(d, 1 - Math.exp(-8 * dt)).normalize();
    const step = speed * dt;
    const from = this._a.copy(bot.pos).addScaledVector(n, 0.35);
    if (W.raycast(from.x, from.y, from.z, d.x, d.y, d.z, step + 0.45, h) && h.box.kind !== 'catch' && h.box.kind !== 'barrier' && h.py < 30) {
      bot.pos.set(h.px, h.py, h.pz);
      bot.surfN.set(h.nx, h.ny, h.nz);
      return;
    }
    const next = this._b.copy(bot.pos).addScaledVector(d, step);
    const p = this._a.copy(next).addScaledVector(n, 0.5);
    if (W.raycast(p.x, p.y, p.z, -n.x, -n.y, -n.z, 1.1, h) && h.box.kind !== 'catch') {
      bot.pos.set(h.px, h.py, h.pz);
      this._x.set(h.nx, h.ny, h.nz);
      bot.surfN.lerp(this._x, 0.4).normalize();
      return;
    }
    if (n.y < 0.75) {
      // wrap around the edge
      p.copy(next).addScaledVector(n, -0.4);
      if (W.raycast(p.x, p.y, p.z, -d.x, -d.y, -d.z, 1.1, h) && h.box.kind !== 'catch') {
        bot.pos.set(h.px, h.py, h.pz); bot.surfN.set(h.nx, h.ny, h.nz);
        return;
      }
    }
    // an edge underfoot: spring across if the prey is beyond it
    bot.vel.copy(d).multiplyScalar(speed + 2); bot.vel.y += 7;
    const lx = bot.pos.x + bot.vel.x * 0.6, lz = bot.pos.z + bot.vel.z * 0.6;
    if (W.groundBelow(lx, bot.pos.y + 4, lz, 30) > ARENA.lavaAt(lx, lz)) { bot.state = 'fall'; bot.pos.addScaledVector(n, 0.2); }
    else { bot.vel.set(0, 0, 0); bot.ai.orbitDir = -bot.ai.orbitDir; bot.ai.timer = 0.7; bot.ai.wander.set(-d.x, 0, -d.z); }
  },

  skitter(bot, dt) {
    const a = bot.ai;
    if (bot.pos.y > 31 && bot.state === 'idle') { bot.state = 'fall'; bot.vel.set(0, -2, 0); }
    if (bot.state === 'jump') bot.state = 'fall';
    if (bot.state === 'fall') { this.skitterFall(bot, dt); return; }
    const dist = bot.center.distanceTo(P.chest);
    if (a.soundT <= 0) { a.soundT = rand(0.35, 1.1); if (dist < 24) SND.play('skitter', bot.pos); }
    const crippled = bot.legsLost >= 3;
    const speed = bot.def.speed * Math.max(0.08, 1 - bot.legsLost * 0.2);

    if (bot.state === 'leap') {
      const v = bot.vel;
      v.y -= MOVE.gravity * dt;
      const sp = v.length();
      const d = this._x.copy(v).multiplyScalar(1 / (sp || 1));
      const h = this._h;
      if (!a.hitDone && bot.center.distanceTo(P.chest) < 1.25) {
        a.hitDone = true;
        if (TIME.real < WEAP.dodgeUntil) WEAP.perfectDodge(); else { GAME.hurt(8, bot.center); v.multiplyScalar(-0.35); v.y = 4; }
      }
      if (W.raycast(bot.pos.x, bot.pos.y, bot.pos.z, d.x, d.y, d.z, sp * dt + 0.35, h) && h.box.kind !== 'catch') {
        bot.pos.set(h.px, h.py, h.pz); bot.surfN.set(h.nx, h.ny, h.nz);
        v.set(0, 0, 0);
        bot.state = 'idle'; bot.token = false; bot.cool = rand(1.8, 3.2);
      } else bot.pos.addScaledVector(v, dt);
      bot.surfN.lerp(UP, 1 - Math.exp(-2 * dt)).normalize();
      bot.heading.copy(d);
      this.skitterOrient(bot, dt);
      if (bot.stateT > 3) { bot.state = 'fall'; bot.token = false; }
      this.dieInLava(bot);
      return;
    }
    if (bot.state === 'aim') {
      // rear up and shriek before jumping
      const to = this._c.subVectors(P.chest, bot.pos).normalize();
      bot.heading.lerp(to, 1 - Math.exp(-10 * dt));
      this.skitterOrient(bot, dt);
      a.crouch = Math.min(1, bot.stateT / 0.25);
      if (bot.stateT > 0.5) {
        const from = this._a.copy(bot.pos).addScaledVector(bot.surfN, 0.6);
        const T = clamp(from.distanceTo(P.chest) / 17, 0.25, 0.8);
        bot.vel.set((P.chest.x + P.vel.x * T * 0.7 - from.x) / T, (P.chest.y - from.y) / T + 0.5 * MOVE.gravity * T, (P.chest.z + P.vel.z * T * 0.7 - from.z) / T);
        bot.pos.copy(from);
        bot.state = 'leap'; bot.stateT = 0; a.hitDone = false; a.crouch = 0;
        SND.play('djump', bot.pos);
      }
      return;
    }
    a.crouch = 0;
    if (!crippled && (bot.cool > 0 || dist > 9)) a.wants = true;
    // where to scuttle
    const dir = this._d;
    a.timer -= dt;
    if (bot.blind) {
      if (a.timer <= 0) { a.timer = rand(0.4, 1.2); a.wander.set(rand(-1, 1), rand(-0.3, 0.3), rand(-1, 1)).normalize(); }
      this.skitterMove(bot, dir.copy(a.wander), speed * 0.6, dt);
    } else if (a.timer > 0 && a.wander.lengthSq() > 0.5) this.skitterMove(bot, dir.copy(a.wander), speed, dt);
    else {
      const dx = P.pos.x - bot.pos.x, dz = P.pos.z - bot.pos.z, flat = Math.hypot(dx, dz);
      if (bot.surfN.y > 0.75 && (flat > 11 || Math.abs(P.pos.y - bot.pos.y) > 4)) {
        bot.grounded = true;
        this.follow(bot, P.pos, dt);
        if (bot.state !== 'idle') return;
        dir.copy(this._n);
        if (dir.lengthSq() < 0.1) dir.set(dx, 0, dz).normalize();
      } else dir.set(dx, P.chest.y - bot.center.y, dz).normalize();
      // weave, and circle while waiting for the next pounce
      const sx = -dir.z, sz = dir.x;
      const weave = Math.sin(bot.age * 4 + bot.id) * 0.55 + (bot.cool > 0 && flat < 6 ? a.orbitDir * 1.4 : 0);
      dir.x += sx * weave; dir.z += sz * weave;
      if (bot.cool > 0 && flat < 3.5) { dir.x = -dir.x; dir.z = -dir.z; }
      this.skitterMove(bot, dir.normalize(), speed, dt);
      if (bot.state === 'idle' && bot.cool <= 0 && !crippled && a.los && dist < 11 && dist > 1.5 && P.alive && this.leaping() < 2) {
        bot.state = 'aim'; bot.stateT = 0; bot.token = false;
        SND.play('screech', bot.pos);
        FX.glow(bot.center, 4, 0.3, 2.8, 0.8, 0.25);
      }
    }
    this.skitterOrient(bot, dt);
    bot.yaw = Math.atan2(bot.heading.x, bot.heading.z);
    this.dieInLava(bot);
  },
  leaping() {
    let n = 0;
    for (const b of BOTS.list) if (b.type === 'skitter' && (b.state === 'aim' || b.state === 'leap')) n++;
    return n;
  },

  /* ---------- MENDER: turns your wreckage back into enemies ---------- */
  mender(bot, dt) {
    const a = bot.ai;
    const flat = Math.hypot(P.pos.x - bot.pos.x, P.pos.z - bot.pos.z);
    let mx = 0, mz = 0, sp = bot.def.speed * (bot.disarmed ? 0.8 : 1);
    if (bot.state === 'jump') {
      this.physics(bot, 0, 0, 0, dt);
      if (bot.grounded && bot.stateT > 0.15) { bot.state = 'idle'; bot.repathT = 0; }
      this.dieInLava(bot);
      return;
    }
    const claws = bot.parts.some((p) => p.attached && p.shape === SH.claw);
    a.timer -= dt;
    if (a.mode === 'seek' || a.mode === 'hide') {
      if (a.timer <= 0 && claws && !bot.blind && this.rebuilds < 3 + this.wave) {
        let best = null, bd = Infinity;
        for (const c of this.corpses) {
          if (c.taken || TIME.world - c.t < 2.5) continue;
          const d = c.pos.distanceTo(bot.pos);
          if (d < bd) { bd = d; best = c; }
        }
        if (best) { a.corpse = best; a.mode = 'goto'; a.timer = 12; bot.repathT = 0; }
        else a.timer = 1.5;
      }
      if (flat < 15 || a.wander.lengthSq() === 0 || Math.hypot(a.wander.x - bot.pos.x, a.wander.z - bot.pos.z) < 1.5) this.pickFlank(bot, 18, 30);
      this.follow(bot, a.wander, dt); mx = this._n.x; mz = this._n.z;
    } else if (a.mode === 'goto') {
      const c = a.corpse;
      const d = this.follow(bot, c.pos, dt); mx = this._n.x; mz = this._n.z;
      if (d < 4.5 && Math.abs(c.pos.y - bot.pos.y) < 3) {
        c.taken = true;
        if (DEB.nearest(c.pos, 11, this.scrapFilter) && this.cap + 3 > BOTS.list.length) {
          const y = c.type === 'wasp' ? c.pos.y + 2.2 : c.pos.y + 0.05;
          const child = BOTS.create(c.type, c.pos.x, y, c.pos.z, bot.yaw, { building: true, buildDur: 5.5, countKill: false });
          this.prepare(child);
          child.ai.mender = bot; child.rebuilt = true;
          a.child = child; a.mode = 'rebuild';
          this.rebuilds++;
          HUD.toast('MENDER IS REBUILDING  -  KILL IT');
          SND.play('menderBeam', bot.center);
        } else { a.mode = 'seek'; a.timer = 1; }
      } else if (a.timer <= 0) { c.taken = true; a.mode = 'seek'; a.timer = 1; }
    } else if (a.mode === 'rebuild') {
      const child = a.child;
      if (!child || !child.alive || !child.building) { a.mode = 'seek'; a.child = null; a.timer = 2; }
      else {
        this.face(bot, child.pos.x, child.pos.z, dt, 6);
        // keep drifting around the work: never a still target
        const dx = bot.pos.x - child.pos.x, dz = bot.pos.z - child.pos.z, d = Math.hypot(dx, dz) || 1;
        mx = -dz / d * a.orbitDir + (dx / d) * (3.5 - d) * 0.4; mz = dx / d * a.orbitDir + (dz / d) * (3.5 - d) * 0.4;
        sp *= 0.35;
        const w = 0.06 + Math.sin(TIME.world * 40) * 0.025;
        FX.beams.line(bot.center, child.center, 3.4, 0.4, 2.6, w, 0.8);
        if (Math.random() < dt * 12) SND.play('menderBeam', bot.center);
      }
    }
    if (a.mode !== 'rebuild') this.face(bot, bot.pos.x + mx, bot.pos.z + mz, dt);
    this.physics(bot, mx, mz, sp, dt);
    if (bot.alive) this.dieInLava(bot);
  },

  /* ---------- poses ---------- */
  animate(bot, dt) {
    const J = bot.joints, a = bot.ai;
    const hs = Math.hypot(bot.vel.x, bot.vel.z);
    if (bot.type === 'skitter') {
      bot.anim += dt * (bot.state === 'idle' ? 15 : 3);
      J[1].off.y = -0.2 * a.crouch - Math.min(0.2, bot.legsLost * 0.05);
      J[1].rot.x = a.crouch * -0.3;
      for (let i = 0; i < 6; i++) {
        const side = i < 3 ? -1 : 1, row = i % 3;
        const phase = bot.anim + (i % 2 ? PI : 0);
        const j = J[3 + i];
        j.rot.set(0, side * H - side * (row - 1) * 0.5 + Math.sin(phase) * 0.28, 0);
        j.rot.x = -Math.max(0, Math.cos(phase)) * 0.32 + (bot.state === 'leap' ? -0.5 : 0);
      }
      return;
    }
    if (bot.type === 'wasp') {
      if (!bot.building) {
        const f = bot.state === 'dive' ? 0.7 : clamp((bot.vel.x * Math.sin(bot.yaw) + bot.vel.z * Math.cos(bot.yaw)) * 0.04, -0.35, 0.45);
        this._q.setFromEuler(EUL.set(f + (bot.state === 'spiral' ? Math.sin(bot.age * 13) * 0.8 : 0), bot.yaw, bot.state === 'spiral' ? Math.cos(bot.age * 11) * 0.8 : 0, 'YXZ'));
        bot.q.slerp(this._q, 1 - Math.exp(-10 * dt));
        for (let i = 3; i <= 6; i++) J[i].rot.y += dt * 38 * (i % 2 ? 1 : -1);
      }
      J[7].rot.x = bot.state === 'aim' ? -0.5 : 0.2;
      return;
    }
    if (bot.building) return;
    const f = bot.flinch;
    if (bot.type === 'mender') {
      bot.anim += dt * 3;
      J[0].off.y = Math.sin(bot.anim + bot.id) * 0.12;
      J[1].rot.x = clamp(hs * 0.03, 0, 0.3) - f * 0.3;
      const work = a.mode === 'rebuild' ? 1 : 0;
      J[3].rot.set(-1.2 * work + Math.sin(bot.anim * 2) * 0.15, 0, -0.15);
      J[5].rot.set(-1.2 * work + Math.cos(bot.anim * 2) * 0.15, 0, 0.15);
      J[4].rot.x = -0.5 - Math.sin(bot.anim * 5) * 0.3 * work;
      J[6].rot.x = -0.5 - Math.cos(bot.anim * 5) * 0.3 * work;
      J[7].rot.x = clamp(hs * 0.1, 0, 0.7);
      if (Math.random() < dt * 20) FX.add.spawn(bot.pos.x, bot.pos.y + 0.5, bot.pos.z, rand(-0.4, 0.4), -3, rand(-0.4, 0.4), 3.4, 0.5, 2.4, 0.09, 0.25, 0, 0, 0.04);
      return;
    }
    const heavy = bot.type === 'bulwark';
    bot.anim += dt * hs * (heavy ? 1.15 : 1.75) / (bot.crawl > 0.3 ? 0.5 : 1);
    const stride = clamp(hs / bot.def.speed, 0, 1.2);
    const amp = (heavy ? 0.38 : 0.62) * stride;
    const c = a.crouch;
    const limpL = bot.lostLimbs.legL ? 1 : 0, limpR = bot.lostLimbs.legR ? 1 : 0;
    const crawl = bot.crawl;
    // body
    J[0].rot.set(crawl * 1.32, 0, (limpL - limpR) * (0.14 + Math.abs(Math.sin(bot.anim)) * 0.14) * (1 - crawl));
    J[0].off.set(0, crawl * 0.5, -crawl * (heavy ? 1.5 : 0.9));
    J[1].off.y = -c * 0.52 + Math.abs(Math.cos(bot.anim)) * 0.07 * stride - (limpL + limpR) * 0.16 * Math.max(0, Math.sin(bot.anim)) * (1 - crawl);
    J[8].rot.x = Math.sin(bot.anim) * amp - c * 1.0 + crawl * 0.1;
    J[10].rot.x = -Math.sin(bot.anim) * amp - c * 0.35 + crawl * 0.15;
    J[9].rot.x = Math.max(0, -Math.cos(bot.anim)) * amp * 1.4 + c * 1.8;
    J[11].rot.x = Math.max(0, Math.cos(bot.anim)) * amp * 1.4 + c * 1.6;

    // aim: torso turns, arm raises
    const dx = P.chest.x - bot.pos.x, dz = P.chest.z - bot.pos.z, flat = Math.hypot(dx, dz);
    const pitch = bot.blind ? Math.sin(bot.age * 3) * 0.25 : clamp(Math.atan2(P.chest.y - (bot.center.y + 0.4), flat), -0.9, 1.1);
    let twist = bot.blind ? Math.sin(bot.age * 4.1) * 0.8 : Math.atan2(Math.sin(Math.atan2(dx, dz) - bot.yaw), Math.cos(Math.atan2(dx, dz) - bot.yaw));
    twist = clamp(twist, -1.1, 1.1) * (bot.state === 'aim' || bot.state === 'fire' || a.los ? 1 : 0);
    bot.aimYaw = damp(bot.aimYaw, heavy ? twist * 0.25 : twist, 8, dt);
    bot.aimPitch = damp(bot.aimPitch, pitch, 9, dt);
    J[2].rot.set(-f * 0.35 + (bot.state === 'charge' ? 0.5 : 0) + (bot.state === 'telegraph' ? -0.25 + Math.sin(bot.stateT * 26) * 0.06 : 0), bot.aimYaw * (1 - crawl), 0);
    J[3].rot.set(-bot.aimPitch * 0.4, bot.aimYaw * 0.2, bot.blind ? Math.sin(bot.age * 9) * 0.2 : 0);
    const aiming = bot.state === 'aim' || bot.state === 'fire' ? 1 : 0.62;
    const gunPitch = (-H - bot.aimPitch) * aiming - crawl * 1.32;
    if (heavy) {
      J[6].rot.x = gunPitch;
      J[4].rot.set(bot.state === 'charge' ? -0.25 : Math.sin(bot.anim) * 0.05, bot.state === 'telegraph' ? -0.3 : 0, 0);
      J[7].rot.x = 0;
    } else {
      const left = a.gunJoint === 7;
      const hasGun = BOTS.has(bot, 'gun') && !bot.disarmed;
      if (hasGun) {
        J[left ? 6 : 4].rot.set(gunPitch, 0, 0);
        J[left ? 7 : 5].rot.set(0, 0, 0);
        J[left ? 4 : 6].rot.set(-0.75 - bot.aimPitch * 0.5 + Math.sin(bot.anim) * 0.1, 0, left ? 0.25 : -0.25);
        J[left ? 5 : 7].rot.set(-0.9, 0, 0);
      } else {
        const swing = bot.state === 'melee' ? (bot.stateT < 0.45 ? -2.6 * smooth(clamp(bot.stateT / 0.45, 0, 1)) : -0.4) : Math.sin(bot.anim) * 0.8 - 0.3;
        J[4].rot.set(swing, 0, 0.1);
        J[6].rot.set(bot.state === 'melee' ? swing : -Math.sin(bot.anim) * 0.8 - 0.3, 0, -0.1);
        J[5].rot.set(-0.6, 0, 0); J[7].rot.set(-0.6, 0, 0);
      }
    }
    if (crawl > 0.4 && hs > 0.2) { J[6].rot.x += Math.sin(bot.anim * 2) * 0.6 * crawl; if (Math.random() < dt * 8) FX.sparks(bot.pos, 0, 0.5, 0, 3, 4); }
  },

  /* laser sights and charge warnings: every attack announces itself */
  draw() {
    for (let i = 0; i < BOTS.list.length; i++) {
      const bot = BOTS.list[i];
      if (bot.laser > 0 && bot.alive && !bot.building) {
        const from = bot.type === 'wasp' ? this._a.copy(bot.center) : BOTS.muzzle(bot, this._a);
        const k = bot.laser;
        const dir = this._b.subVectors(bot.ai.aimPoint, from);
        const len = dir.length();
        dir.multiplyScalar(1 / (len || 1));
        this._c.copy(from).addScaledVector(dir, len);
        const blink = k > 0.7 ? (Math.sin(TIME.real * 70) > 0 ? 1.6 : 0.6) : 1;
        FX.beams.line(from, this._c, 3.5 * blink, 0.15, 0.35, 0.012 + k * 0.022, 0.35 + k * 0.65);
        FX.beams.line(this._d.copy(from).addScaledVector(dir, -0.15), this._x.copy(from).addScaledVector(dir, 0.15), 4, 0.5, 1, 0.05 + k * 0.14, 1);
      }
      if (bot.state === 'telegraph') {
        const fx = Math.sin(bot.yaw), fz = Math.cos(bot.yaw);
        for (const s of [-1, 1]) {
          this._a.set(bot.pos.x + fz * s * 1.1, bot.pos.y + 0.12, bot.pos.z - fx * s * 1.1);
          this._b.set(this._a.x + fx * 22, bot.pos.y + 0.12, this._a.z + fz * 22);
          FX.beams.line(this._a, this._b, 4, 0.5, 0.1, 0.09, 0.45 + 0.4 * Math.sin(bot.stateT * 22));
        }
      }
    }
  },
};

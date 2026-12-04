// ===================================================================================
// 08 SIM — deterministic world simulation: assembly, locomotion+IK, secondary motion,
//          debris rigid bodies, particle emission, event log
// ===================================================================================
const SIM_DT = 1 / 240;
const ASM = { // assembly choreography (seconds)
  footL: 0.38, footR: 0.62, legL: 0.92, legR: 1.06, pelvis: 1.62, rise0: 1.66, rise1: 2.45,
  torso0: 1.85, torso: 3.0, clamp0: 3.0, armL0: 3.08, armL: 3.52, armR0: 3.22, armR: 3.72, head0: 3.55, head: 4.3,
  visor: 4.45, running: 4.62, flood: 4.72, doors: 6.0, vent: 4.85, done: 5.05,
};
const MECH_HOME = [8, 0];
const CROUCH_Y = 14.6;

class Debris { constructor() { this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.w = [0, 0, 0]; this.r = 0.5; this.s = [1, 1, 1]; this.seed = 0; this.alive = false; this.rest = false; this.pp = [0, 0, 0]; this.pq = [0, 0, 0, 1]; this.t0 = 0; } }

class Sim {
  constructor(terrain, mech, dock, opts) {
    this.terrain = terrain; this.mech = mech; this.dock = dock; this.opts = opts; // opts.film, opts.driver(sim)->{speed, heading, run}
    this.nb = BONES.names.length;
    this.reset();
  }
  reset() {
    this.t = 0; this.stepN = 0; this.rng = new RNG(12345);
    this.terrain.resetCraters();
    this.events = []; this.parts = []; this.partsDirty = true; this.shocks = []; this.dusts = [];
    this.debris = []; for (let i = 0; i < 700; i++) this.debris.push(new Debris()); this.debrisNext = 0;
    // locomotion state
    const yaw = 0;
    this.root = { p: [MECH_HOME[0], 0, MECH_HOME[1]], yaw, v: [0, 0, 0], w: 0 };
    this.feet = [-1, 1].map(s => {
      const p = [MECH_HOME[0] + 0.4, 0, MECH_HOME[1] + s * LEG.hipW]; p[1] = this.groundY(p[0], p[2]);
      return { side: s, p, q: Q.axis([0, 1, 0], -yaw), planted: true, swing: null, toe: [0, 0, 0, 0], load: 0.5, lastLand: -10, liftQ: null, rays: [] };
    });
    this.gait = { active: false, swingIdx: 0, stepStart: 0, stepCount: 0, Ts: 1.4, Tsw: 1.08, nextAllowed: 0 };
    this.body = { y: { x: 0, v: 0 }, lat: { x: 0, v: 0 }, pitch: { x: 0, v: 0 }, roll: { x: 0, v: 0 }, yawc: { x: 0, v: 0 }, fwd: { x: 0, v: 0 }, tpitch: { x: 0, v: 0 }, troll: { x: 0, v: 0 }, hpitch: { x: 0, v: 0 }, hroll: { x: 0, v: 0 } };
    this.armSw = [{ x: 0, v: 0 }, { x: 0, v: 0 }];
    this.rattleS = this.mech.rattle.map(() => ({ x: 0, v: 0 }));
    this.antS = this.mech.antennas.map(() => ({ x: 0, v: 0, z: 0, vz: 0 }));
    this.headLook = { yaw: { x: 0, v: 0 }, pitch: { x: 0, v: 0 } };
    this.cables = null;
    this.assembling = true; this.asmT = 0;
    this.prevPose = null; this.pose = null; this.prevCables = null;
    this.emit = { visor: 0, run: 0, flood: 0, vent: 0, cabin: 0, instr: 0, doors: 0 };
    this.walkTarget = null; this.stopped = false; this.prevPelvis = null;
    this.instr = { gaitHist: [], loadHist: [], reactor: 0.42, warn: 0, warnT: -10, lastImpact: -10, stepPhase: 0, gyro: [0, 0] };
    this.firedAsm = {};
    this.vel = [0, 0, 0];
    this.computePose(); this.prevPose = this.pose; this.initCables(); this.prevCables = this.cables.map(c => c.pts.map(p => p.slice()));
    this.prevDebris = null;
    this.ambientParticles();
  }
  groundY(x, z) { if (this.terrain.isConcrete(x, z)) return 0; return this.terrain.height(x, z, this.t); }
  groundN(x, z) { if (this.terrain.isConcrete(x, z)) return [0, 1, 0]; return this.terrain.normal(x, z, this.t, 0.7); }
  log(ev) { ev.t = ev.t !== undefined ? ev.t : this.t; this.events.push(ev); return ev; }

  // ============================ assembly =========================================
  asmOffsets(t) {
    // returns per-group transform offsets {p, q} applied in world about group pivot, plus pelvis height
    const o = {}; const g = 9.81;
    const drop = (tImpact, h0) => { // released free fall (started earlier), plus small bounce
      const tr = Math.sqrt(2 * h0 / g); const ts = tImpact - tr; if (t < ts) return h0 + (ts - t) * 1.2; if (t < tImpact) { const u = t - ts; return h0 - 0.5 * g * u * u; }
      const u = t - tImpact; return Math.max(0, 0.12 * Math.sin(u * 22) * Math.exp(-u * 9)); };
    const lower = (t0, t1, h, sw) => { if (t <= t0) return { y: h, sw: 0 }; if (t >= t1) { const u = t - t1; return { y: -0.06 * Math.sin(u * 18) * Math.exp(-u * 8) * (u < 0.6 ? 1 : 0), sw: 0 }; } const u = (t - t0) / (t1 - t0); const e = 1 - Math.pow(1 - u, 2.4); return { y: h * (1 - e), sw: sw * Math.sin(u * 9) * (1 - u) }; };
    o.footL = { p: [0, drop(ASM.footL, 3.0), 0] }; o.footR = { p: [0, drop(ASM.footR, 3.0), 0] };
    const ll = lower(-0.6, ASM.legL, 26, 0.03), lr = lower(-0.4, ASM.legR, 26, 0.03);
    o.legL = { p: [0, ll.y, 0], rz: ll.sw }; o.legR = { p: [0, lr.y, 0], rz: lr.sw };
    const pv = lower(0.55, ASM.pelvis, 22, 0.02); o.pelvis = { p: [0, pv.y, 0], rz: pv.sw };
    const ts = lower(ASM.torso0, ASM.torso, 24, 0.015); o.torso = { p: [0, ts.y, 0], rz: ts.sw };
    const slide = (t0, t1, d) => { if (t <= t0) return d; if (t >= t1) { const u = t - t1; return -0.15 * Math.sin(u * 20) * Math.exp(-u * 10); } const u = (t - t0) / (t1 - t0); return d * Math.pow(1 - u, 2.2); };
    o.armL = { p: [0, 0, -slide(ASM.armL0, ASM.armL, 24)] }; o.armR = { p: [0, 0, slide(ASM.armR0, ASM.armR, 24)] };
    const hd = lower(ASM.head0, ASM.head, 9, 0.02); o.head = { p: [0, hd.y, 0], rz: hd.sw };
    // pelvis height (legs rise)
    let py; if (t < ASM.rise0) py = CROUCH_Y; else if (t < ASM.rise1) { const u = (t - ASM.rise0) / (ASM.rise1 - ASM.rise0); py = CROUCH_Y + (LEG.hipY - CROUCH_Y) * (1 - Math.pow(1 - u, 3)); } else { const u = t - ASM.rise1; py = LEG.hipY + 0.35 * Math.sin(u * 7) * Math.exp(-u * 4); }
    o.pelvisY = py; return o;
  }
  asmEvents(t0, t1) {
    // fire scripted events crossing (t0,t1]
    const fire = (name, tt, fn) => { if (tt > t0 && tt <= t1 && !this.firedAsm[name]) { this.firedAsm[name] = 1; fn(tt); } };
    const P = this.pose; const world = (bone, lp) => T.apply(P[BONES.idx[bone]], lp);
    fire('footL', ASM.footL, tt => this.footSlam(0, tt)); fire('footR', ASM.footR, tt => this.footSlam(1, tt));
    for (let k = 0; k < 4; k++) { fire('dclampL' + k, ASM.footL + 0.1 + k * 0.03, tt => this.clampFx(this.deckClampPos(-1, k), tt, 'deckclamp', 0.7)); fire('dclampR' + k, ASM.footR + 0.1 + k * 0.03, tt => this.clampFx(this.deckClampPos(1, k), tt, 'deckclamp', 0.7)); }
    fire('legL', ASM.legL, tt => { this.clampFx(world('footL', [0, LEG.ankleH + 0.5, 0]), tt, 'couple', 1.0); this.steamFx(world('footL', [0, 2.6, -1.2]), [0, 0.3, -1], tt, 18, 1.0); });
    fire('legR', ASM.legR, tt => { this.clampFx(world('footR', [0, LEG.ankleH + 0.5, 0]), tt, 'couple', 1.0); this.steamFx(world('footR', [0, 2.6, 1.2]), [0, 0.3, 1], tt, 18, 1.0); });
    fire('pelvis', ASM.pelvis, tt => { for (const s of [-1, 1]) { this.clampFx(world('pelvis', [0, 0, s * 5.2]), tt, 'couple', 1.2); this.steamFx(world('pelvis', [0, -1, s * 5.6]), [0, 0, s], tt, 22, 1.2); } });
    fire('rise', ASM.rise0, tt => { this.log({ type: 'hydraulic', t: tt, dur: ASM.rise1 - ASM.rise0, pos: world('pelvis', [0, 0, 0]) });
      for (const s of ['L', 'R']) { this.steamFx(world('shin' + s, [0, 0, 0]), [0.6, 0.2, 0], tt + 0.05, 26, 1.1); this.steamFx(world('meta' + s, [0, 0, 0]), [-0.6, 0.3, 0], tt + 0.15, 20, 0.9); } });
    fire('torso', ASM.torso, tt => { this.log({ type: 'couple', part: 'torso', t: tt, pos: world('torso', [0, 0, 0]), size: 1.5 }); this.camKick(world('torso', [0, 0, 0]), tt, 0.5); });
    for (let i = 0; i < 8; i++) fire('wclamp' + i, ASM.clamp0 + 0.04 + i * 0.045, tt => { const a = this.mech.waistClamps[i].angle; const p = world('pelvis', [Math.cos(a) * 3.4, 3.0, Math.sin(a) * 3.4]); this.clampFx(p, tt, 'waistclamp', 0.8); if (i % 2 === 0) this.steamFx(p, [Math.cos(a), 0.4, Math.sin(a)], tt + 0.02, 10, 0.8); });
    fire('armL', ASM.armL, tt => { this.clampFx(world('torso', [0.5, 10.6, -8.8]), tt, 'armlock', 1.1); this.steamFx(world('torso', [0.5, 10.6, -8.8]), [0, 0.2, -1], tt, 16, 1.0); });
    fire('armR', ASM.armR, tt => { this.clampFx(world('torso', [0.5, 10.6, 8.8]), tt, 'armlock', 1.1); this.steamFx(world('torso', [0.5, 10.6, 8.8]), [0, 0.2, 1], tt, 16, 1.0); });
    fire('head', ASM.head, tt => { this.clampFx(world('torso', [3.2, 14.6, 0]), tt, 'headlock', 1.0); this.steamFx(world('torso', [3.2, 14.6, 1.6]), [0, 0.5, 1], tt, 12, 0.8); this.steamFx(world('torso', [3.2, 14.6, -1.6]), [0, 0.5, -1], tt, 12, 0.8); });
    fire('visor', ASM.visor, tt => this.log({ type: 'visor', t: tt, pos: world('head', [4.6, 3.8, 0]) }));
    fire('running', ASM.running, tt => this.log({ type: 'running', t: tt, pos: world('torso', [0, 13, 0]) }));
    fire('flood', ASM.flood, tt => this.log({ type: 'flood', t: tt, pos: world('torso', [5.9, 13.1, 0]) }));
    fire('doors', ASM.doors, tt => this.log({ type: 'doors', t: tt, dur: 1.7, pos: [DOCK.x1 + 2, 30, 0] }));
    fire('vent', ASM.vent, tt => this.ventBlast(tt, 0.8));
    // continuous welding sparks 0..3.4s (emitted per step)
    if (t1 < 3.4) for (let i = 0; i < this.dock.welders.length; i++) {
      const w = this.dock.welders[i]; const on = Math.sin(t1 * 3.1 + i * 1.7) > -0.2; if (!on) continue;
      const tip = this.welderTip(i, t1); if (this.rng.f() < 0.55) this.spark(tip, this.rng.unitVec(), t1 - this.rng.f() * SIM_DT, 4.0, 1.2, 0.5);
      if (this.rng.f() < 0.02) this.log({ type: 'weld', t: t1, pos: tip, i });
    }
  }
  dockAmbient(t1) { // dock wall steam vents (ambient, deterministic own rng)
    if (!this.ambRng) this.ambRng = new RNG(4242);
    if (this.ambRng.f() < 0.15) { const k = this.ambRng.int(0, 3); const p = [[-30, 6, -32.2], [-6, 8, 32.2], [14, 6, -32.2], [-42, 24, 31.5]][k]; this.steamPuff(p, [0, 0.2, -Math.sign(p[2]) * 1.0], t1, 1.3, 0.55, 1.0, 6.0); }
  }
  welderTip(i, t) { const w = this.dock.welders[i]; const a = w.yaw + 0.25 * Math.sin(t * 1.3 + i); return V.add(w.base, Q.rot(Q.axis([0, 1, 0], -a), [2.9, 1.4 + 0.2 * Math.sin(t * 2 + i), 0])); }
  deckClampPos(s, k) { const f = this.feet[s < 0 ? 0 : 1]; const lp = [[3.5, 0.6, 0], [-4.4, 0.6, 0], [-0.8, 0.6, 2.6], [-0.8, 0.6, -2.6]][k]; return V.add(f.p, Q.rot(f.q, lp)); }
  footSlam(i, tt) {
    const f = this.feet[i]; const p = V.add(f.p, [0.5, 0.3, 0]);
    this.log({ type: 'slam', t: tt, pos: p, energy: 1.0, side: f.side });
    for (let k = 0; k < 70; k++) { const d = this.rng.unitVec(); d[1] = Math.abs(d[1]) * 0.6; this.spark(V.add(p, [this.rng.range(-4, 4), 0.1, this.rng.range(-2, 2)]), d, tt, this.rng.range(4, 11), 1.0, 0.9); }
    for (let k = 0; k < 26; k++) { const a = this.rng.range(0, TAU); this.dustPuff(V.add(f.p, [Math.cos(a) * 4, 0.4, Math.sin(a) * 3]), [Math.cos(a), 0.05, Math.sin(a)], tt, this.rng.range(1.2, 2.4), 2.5, 0.35, 0, 3.0); }
    this.addShock(f.p, tt, 0.25); this.camKick(p, tt, 1.0); this.rattleKick(0.6);
  }
  clampFx(p, tt, kind, size) {
    this.log({ type: 'clamp', kind, t: tt, pos: p, size });
    const n = Math.round(45 * size); for (let k = 0; k < n; k++) { const d = this.rng.unitVec(); d[1] = d[1] * 0.5 + 0.5; this.spark(p, d, tt + this.rng.f() * 0.05, this.rng.range(3, 9) * size, 1.4, 1.0); }
    this.parts.push({ o: p, t0: tt, v: [0, 0, 0], size: 1.2 * size, life: 0.12, type: 6, seed: this.rng.f() * 100, ex: [0, 0, 6, 0] });
    this.camKick(p, tt, 0.25 * size);
  }
  steamFx(p, dir, tt, n, size) { this.log({ type: 'steam', t: tt, pos: p, size }); for (let k = 0; k < n; k++) { const d = V.norm(V.add(dir, V.mul(this.rng.unitVec(), 0.45))); this.steamPuff(p, d, tt + k * 0.012, this.rng.range(0.7, 1.4) * size, this.rng.range(4, 9) * size, 1.0, 2.6 + this.rng.f()); } }
  ventBlast(tt, size) {
    const P = this.pose; this.log({ type: 'vent', t: tt, pos: T.apply(P[BONES.idx.torso], [-6.2, 20.9, 0]), size });
    for (const s of [-1, 1]) {
      const top = T.apply(P[BONES.idx.torso], [-6.2, 20.9, s * 3.3]); const up = T.applyDir(P[BONES.idx.torso], [-0.1, 1, 0]);
      for (let k = 0; k < 70 * size; k++) this.steamPuff(top, V.norm(V.add(up, V.mul(this.rng.unitVec(), 0.25))), tt + k * 0.015, this.rng.range(1.0, 2.2) * (0.3 + 0.7 * size), this.rng.range(10, 18) * (0.7 + 0.3 * size), 1.0, 3.5 + this.rng.f() * 1.5 * size);
      for (const vz of [-1, 1]) { const vp = T.apply(P[BONES.idx.torso], [-7.1, 10.0, vz * 3.1]); const vd = T.applyDir(P[BONES.idx.torso], [-1, 0.25, 0]); for (let k = 0; k < 18 * size; k++) this.steamPuff(vp, V.norm(V.add(vd, V.mul(this.rng.unitVec(), 0.35))), tt + k * 0.02, this.rng.range(0.8, 1.6) * (0.5 + 0.5 * size), this.rng.range(6, 10), 0.9, 2.8 + size); }
    }
  }
  // ============================ particles =========================================
  spark(p, d, t0, speed, life, bright) { this.parts.push({ o: p.slice(), t0, v: V.mul(d, speed), size: 0.06, life: life * (0.5 + this.rng.f() * 0.8), type: 1, seed: this.rng.f() * 100, ex: [p[1] < 0.5 ? 0.02 : this.groundY(p[0], p[2]) + 0.02, 2.4, bright, 0] }); this.partsDirty = true; }
  dustPuff(p, d, t0, size, speed, alpha, rise, life) { this.parts.push({ o: p.slice(), t0, v: V.mul(d, speed), size, life: life || 5, type: 0, seed: this.rng.f() * 100, ex: [p[1] - 1.0, 1.1, alpha, rise] }); this.partsDirty = true; }
  steamPuff(p, d, t0, size, speed, alpha, life) { this.parts.push({ o: p.slice(), t0, v: d, size, life, type: 2, seed: this.rng.f() * 100, ex: [0, 1.6 / Math.max(speed, 0.1) * 3, alpha, speed * 0.25] }); this.partsDirty = true; }
  gravel(p, v, t0, size, floorY) { this.parts.push({ o: p.slice(), t0, v, size, life: 6, type: 3, seed: this.rng.f() * 100, ex: [floorY, 0, 1, 0] }); this.partsDirty = true; }
  haze(p, t0, size, rise, amt) { this.parts.push({ o: p.slice(), t0, v: [0, 0, 0], size, life: 2.2, type: 7, seed: this.rng.f() * 100, ex: [0, 0, amt, rise] }); this.partsDirty = true; }
  ambientParticles() { const r = new RNG(555); for (let i = 0; i < 3500; i++) this.parts.push({ o: [r.range(-30, 30), r.range(-15, 15), r.range(-30, 30)], t0: -1e5, v: [0, 0, 0], size: r.range(0.015, 0.05), life: 1e9, type: 4, seed: r.f() * 100, ex: [0, 0, 1, 0] }); }
  addShock(p, tt, e) { this.shocks.push({ p: p.slice(), t0: tt, e }); if (this.shocks.length > 8) this.shocks.shift(); }
  camKick(p, tt, amp) { this.log({ type: 'shake', t: tt, pos: p.slice(), amp }); }
  rattleKick(a) { for (const s of this.rattleS) s.v += (this.rng.f() * 2 - 1) * 2.5 * a + 1.5 * a; for (const s of this.antS) { s.v += (this.rng.f() - 0.5) * 3 * a; s.vz += (this.rng.f() - 0.5) * 3 * a; } }

  // ============================ footfall ==========================================
  footfall(fi, energy, tt) {
    const f = this.feet[fi]; const yaw = this.footYaw(f); const concrete = this.terrain.isConcrete(f.p[0], f.p[2]);
    const seed = this.rng.f();
    const ev = this.log({ type: 'footfall', t: tt, pos: f.p.slice(), energy, side: f.side, concrete, yaw });
    if (!concrete) this.terrain.addCrater({ x: f.p[0], z: f.p[2], yaw, s: 1.0, e: clamp(energy, 0.5, 1.6), t0: tt, seed });
    this.addShock(f.p, tt, energy);
    this.dusts.push({ p: f.p.slice(), t0: tt, e: energy * (concrete ? 0.35 : 1.0), seed: seed * 10 }); if (this.dusts.length > 12) this.dusts.shift();
    // debris chunks
    const nD = concrete ? 6 : Math.round(34 * energy);
    for (let k = 0; k < nD; k++) {
      const d = this.debris[this.debrisNext]; this.debrisNext = (this.debrisNext + 1) % this.debris.length;
      const a = this.rng.range(0, TAU), r = this.rng.range(3.5, 7.5); const big = this.rng.f() < 0.25;
      d.p = [f.p[0] + Math.cos(a) * r, f.p[1] + 0.6, f.p[2] + Math.sin(a) * r];
      const sp = this.rng.range(3, 9) * energy, up = this.rng.range(5, 15) * Math.sqrt(energy) * (big ? 0.6 : 1);
      d.v = [Math.cos(a) * sp, up, Math.sin(a) * sp]; d.w = V.mul(this.rng.unitVec(), this.rng.range(2, 12));
      d.r = big ? this.rng.range(0.6, 1.3) : this.rng.range(0.18, 0.55); d.s = [d.r * this.rng.range(0.8, 1.3), d.r * this.rng.range(0.6, 1.0), d.r * this.rng.range(0.8, 1.3)];
      d.q = Q.norm([this.rng.f() - 0.5, this.rng.f() - 0.5, this.rng.f() - 0.5, this.rng.f()]); d.seed = this.rng.int(0, 7); d.alive = true; d.rest = false; d.t0 = tt; d.pp = d.p.slice(); d.pq = d.q.slice(); d.restT = 0;
    }
    // gravel spray (GPU analytic)
    const nG = concrete ? 30 : Math.round(260 * energy);
    for (let k = 0; k < nG; k++) { const a = this.rng.range(0, TAU), r = this.rng.range(2.5, 7); const o = [f.p[0] + Math.cos(a) * r, f.p[1] + 0.3, f.p[2] + Math.sin(a) * r]; const sp = this.rng.range(2, 10) * energy; const v = [Math.cos(a) * sp, this.rng.range(2, 13) * energy, Math.sin(a) * sp]; this.gravel(o, v, tt + this.rng.f() * 0.03, this.rng.range(0.04, 0.16), this.groundY(o[0], o[2]) - 0.05); }
    // dust puffs ring
    const nP = concrete ? 14 : Math.round(46 * energy);
    for (let k = 0; k < nP; k++) { const a = this.rng.range(0, TAU); const r = this.rng.range(4, 6.5); const o = [f.p[0] + Math.cos(a) * r, f.p[1] + this.rng.range(0.2, 1.2), f.p[2] + Math.sin(a) * r]; this.dustPuff(o, [Math.cos(a), this.rng.range(0, 0.25), Math.sin(a)], tt + this.rng.f() * 0.06, this.rng.range(1.6, 3.4) * (concrete ? 0.7 : 1), this.rng.range(5, 14) * energy, concrete ? 0.25 : 0.42, this.rng.range(0.4, 1.4), this.rng.range(4, 7)); }
    if (concrete) for (let k = 0; k < 30; k++) { const d = this.rng.unitVec(); d[1] = Math.abs(d[1]) * 0.4; this.spark(V.add(f.p, [this.rng.range(-3, 4), 0.1, this.rng.range(-2, 2)]), d, tt, this.rng.range(3, 8), 0.7, 0.7); }
    this.camKick(f.p, tt, energy);
    this.rattleKick(energy);
    this.body.y.v -= 0.9 * energy; this.body.roll.v += f.side * 0.012 * energy; this.body.tpitch.v += 0.02 * energy; this.body.hpitch.v -= 0.015 * energy;
    this.instr.lastImpact = tt; if (energy > 1.15) { this.instr.warn = 1; this.instr.warnT = tt; }
    return ev;
  }
  footYaw(f) { const fx = Q.rot(f.q, [1, 0, 0]); return Math.atan2(fx[2], fx[0]); }

  // ============================ locomotion ========================================
  plannerTarget(fi, Tsw) {
    const f = this.feet[fi]; const r = this.root; const sp = Math.hypot(r.v[0], r.v[2]);
    const yawL = r.yaw - r.w * Tsw * 0.9; // predicted heading (yaw positive = turn left? our yaw: heading angle around -Y)
    const head = this.desired.heading; const yawPred = r.yaw + clamp(wrapAngle(head - r.yaw), -0.35, 0.35) * 0.6;
    const fwd = [Math.cos(yawPred), 0, Math.sin(yawPred)], right = [-Math.sin(yawPred), 0, Math.cos(yawPred)];
    const rp = V.add(r.p, V.mul(r.v, Tsw));
    const lead = V.dot(r.v, fwd) * this.gait.Ts * 0.5 * (this.desired.run ? 1.05 : 1.0);
    const nominal = V.add(V.add(rp, V.mul(fwd, lead + (lead >= 0 ? 0.5 : 0.0))), V.mul(right, f.side * LEG.hipW * 1.0));
    // terrain-aware search: score candidates by slope, roughness and distance
    let best = null, bestS = 1e9; const rays = [];
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const c = V.add(V.add(nominal, V.mul(fwd, i * 0.9)), V.mul(right, j * 0.6));
      const h = this.groundY(c[0], c[2]); const n = this.groundN(c[0], c[2]);
      // roughness under footprint
      let hmin = 1e9, hmax = -1e9;
      for (const [ox, oz] of [[4.5, 0], [4, 2.3], [4, -2.3], [-2.5, 0], [0.5, 1.4], [0.5, -1.4]]) { const pp = V.add(V.add(c, V.mul(fwd, ox)), V.mul(right, oz)); const hh = this.groundY(pp[0], pp[2]); hmin = Math.min(hmin, hh); hmax = Math.max(hmax, hh); }
      const slope = Math.acos(clamp(n[1], -1, 1));
      const s = (i * i * 0.9 + j * j * 1.2) * 0.35 + Math.max(0, slope - deg(8)) * 30 + (hmax - hmin) * 1.2 + Math.abs(h - f.p[1]) * 0.15;
      rays.push([c[0], h, c[2], s]);
      if (s < bestS) { bestS = s; best = c.slice(); best[1] = h; }
    }
    f.rays = rays;
    // orientation from local ground normal averaged under the pad
    let nAvg = [0, 0, 0]; for (const [ox, oz] of [[0, 0], [2, 1], [2, -1], [-2, 0], [4, 0]]) { const pp = V.add(V.add(best, V.mul(fwd, ox)), V.mul(right, oz)); nAvg = V.add(nAvg, this.groundN(pp[0], pp[2])); }
    nAvg = V.norm(nAvg); if (nAvg[1] < 0.8) nAvg = V.norm(V.lerp(nAvg, [0, 1, 0], 0.5));
    const toeOut = f.side * deg(3);
    const fx0 = [Math.cos(yawPred + toeOut), 0, Math.sin(yawPred + toeOut)];
    const fz = V.norm(V.cross(fx0, nAvg)); const fxx = V.cross(nAvg, fz);
    const q = Q.fromBasis(fxx, nAvg, fz);
    // sole height: use pad centre height but keep above toe/heel sample
    best[1] = this.groundY(best[0], best[2]);
    return { p: best, q, n: nAvg };
  }
  startSwing(fi) {
    const f = this.feet[fi]; const g = this.gait;
    const tgt = this.plannerTarget(fi, g.Tsw);
    // clearance profile: sample terrain along path
    const samples = []; const N = 14;
    for (let k = 0; k <= N; k++) { const u = k / N; const p = V.lerp(f.p, tgt.p, u); samples.push(this.groundY(p[0], p[2])); }
    f.swing = { t0: this.t, dur: g.Tsw, from: f.p.slice(), fromQ: f.q.slice(), to: tgt.p, toQ: tgt.q, samples, h: this.desired.run ? 3.2 : 2.6 };
    f.planted = false; f.liftQ = f.q.slice();
    this.log({ type: 'lift', side: f.side, pos: f.p.slice() });
  }
  swingPose(f, tNow) {
    const s = f.swing; const u = clamp((tNow - s.t0) / s.dur, 0, 1);
    const sh = smootherstep(0.06, 0.94, u);
    const p = V.lerp(s.from, s.to, sh);
    // arc peaking early, accelerating descent ("slam")
    const up = u < 0.42 ? Math.sin(u / 0.42 * PI / 2) : Math.pow(Math.cos((u - 0.42) / 0.58 * PI / 2), 1.35);
    let arc = s.h * up;
    // obstacle clearance
    const k = u * (s.samples.length - 1); const k0 = Math.floor(k), k1 = Math.min(k0 + 1, s.samples.length - 1);
    let need = 0; for (let i = 0; i < s.samples.length; i++) { const uu = i / (s.samples.length - 1); const base = lerp(s.from[1], s.to[1], smootherstep(0.06, 0.94, uu)); const req = s.samples[i] + 1.0 - base; const env = Math.sin(PI * clamp(uu, 0, 1)); if (env > 0.05) need = Math.max(need, req - s.h * (uu < 0.42 ? Math.sin(uu / 0.42 * PI / 2) : Math.pow(Math.cos((uu - 0.42) / 0.58 * PI / 2), 1.35))); }
    arc += Math.max(0, need) * Math.sin(PI * u);
    p[1] += arc;
    // orientation: heel-off pitch at start, level mid, slight toe-up pre-contact
    let q = Q.slerp(s.fromQ, s.toQ, smootherstep(0.15, 0.85, u));
    const pitch = -deg(24) * Math.sin(PI * clamp(u / 0.35, 0, 1)) * (1 - smoothstep(0.25, 0.4, u)) + deg(7) * Math.sin(PI * clamp((u - 0.55) / 0.4, 0, 1));
    q = Q.mul(q, Q.axis([0, 0, 1], pitch));
    return { p, q, u };
  }
  updateToes(f, dt) {
    // conform each toe to local ground when planted; curl during swing
    const side = f.side < 0 ? 'L' : 'R'; const toes = this.mech.toes[side];
    for (let i = 0; i < toes.length; i++) {
      const td = toes[i]; let target;
      if (f.planted || (f.swing && (this.t - f.swing.t0) / f.swing.dur > 0.97)) {
        const hinge = V.add(f.p, Q.rot(f.q, td.hinge)); const dirW = Q.rot(f.q, td.dir); const tip = V.add(hinge, V.mul(dirW, td.len));
        const gy = this.groundY(tip[0], tip[2]); const dy = (gy + 0.25) - (tip[1] - 0.6);
        target = clamp(Math.atan2(dy, td.len), deg(-28), deg(24));
      } else { const u = (this.t - f.swing.t0) / f.swing.dur; target = td.spur ? deg(10) : -deg(18) * Math.sin(PI * clamp(u * 1.3, 0, 1)) + deg(10) * smoothstep(0.7, 0.95, u); }
      f.toe[i] += (target - f.toe[i]) * Math.min(1, dt * (f.planted ? 30 : 8));
    }
  }
  updateLocomotion(dt) {
    const r = this.root, g = this.gait; const d = this.desired;
    // root kinematics with inertia (heavy acceleration limits)
    const fwd = [Math.cos(r.yaw), 0, Math.sin(r.yaw)];
    let slopeAhead = 0; { const a = this.groundY(r.p[0] + fwd[0] * 6, r.p[2] + fwd[2] * 6), b = this.groundY(r.p[0] - fwd[0] * 6, r.p[2] - fwd[2] * 6); slopeAhead = (a - b) / 12; }
    this.slope = slopeAhead;
    const slopeK = 1 - clamp(Math.abs(slopeAhead) * 1.6, 0, 0.45);
    const vT = V.mul([Math.cos(d.heading), 0, Math.sin(d.heading)], d.speed * slopeK);
    // only accelerate while the gait is running
    const maxA = d.accel || (d.run ? 3.4 : 2.2);
    const dv = V.sub(vT, r.v); const dl = V.len(dv); const step = Math.min(dl, maxA * dt);
    if (dl > 1e-6) r.v = V.add(r.v, V.mul(dv, step / dl));
    const sp = Math.hypot(r.v[0], r.v[2]);
    const yawErr = wrapAngle(d.heading - r.yaw);
    const wT = clamp(yawErr * 0.9, -0.42, 0.42) * (d.speed > 0.1 || Math.abs(yawErr) > 0.05 ? 1 : 0);
    r.w += clamp(wT - r.w, -0.6 * dt, 0.6 * dt);
    r.yaw += r.w * dt;
    r.p = V.add(r.p, V.mul(r.v, dt));
    // gait scheduling
    const moving = sp > 0.25 || Math.abs(yawErr) > 0.08 || this.feetNeedSettle();
    g.Ts = d.run ? 0.98 : 1.42; g.Tsw = d.run ? 0.78 : 1.08;
    if (!g.active && moving && this.t >= g.nextAllowed) { g.active = true; g.stepStart = this.t; g.swingIdx = this.chooseFirstFoot(); this.startSwing(g.swingIdx); }
    if (g.active) {
      const f = this.feet[g.swingIdx];
      if (f.swing) {
        const sp2 = this.swingPose(f, this.t); f.p = sp2.p; f.q = sp2.q;
        if (sp2.u >= 1) {
          f.p = f.swing.to.slice(); f.q = f.swing.toQ.slice(); f.planted = true; f.lastLand = this.t;
          const energy = clamp((d.run ? 1.3 : 1.0) * (0.55 + sp / 16) * (1 + sp * 0.03), 0.5, 1.75);
          this.footfall(g.swingIdx, energy, this.t); f.swing = null; g.stepCount++;
        }
      }
      if (this.t - g.stepStart >= g.Ts) {
        if (moving) { g.swingIdx = 1 - g.swingIdx; g.stepStart = this.t; this.startSwing(g.swingIdx); }
        else { g.active = false; g.nextAllowed = this.t + 0.2; this.log({ type: 'stop', pos: r.p.slice() }); }
      }
    }
    // planted feet sink with crater growth
    for (const f of this.feet) if (f.planted) { const gy = this.groundY(f.p[0], f.p[2]); f.p[1] += (gy - f.p[1]) * Math.min(1, dt * 25); }
  }
  feetNeedSettle() {
    if (this.desired.speed > 0.1) return false; const r = this.root; const fwd = [Math.cos(r.yaw), 0, Math.sin(r.yaw)];
    for (const f of this.feet) { const rel = V.sub(f.p, r.p); const along = V.dot(rel, fwd); if (Math.abs(along - 0.5) > 2.2) return true; const fy = this.footYaw(f); if (Math.abs(wrapAngle(fy - r.yaw)) > 0.2) return true; }
    return false;
  }
  chooseFirstFoot() { const r = this.root; const fwd = [Math.cos(r.yaw), 0, Math.sin(r.yaw)]; const a = V.dot(V.sub(this.feet[0].p, r.p), fwd), b = V.dot(V.sub(this.feet[1].p, r.p), fwd); return a < b ? 0 : 1; }

  // body dynamics: pelvis over stance foot, counter-rotation, sway with overshoot
  updateBody(dt) {
    const r = this.root, g = this.gait, B = this.body; const sp = Math.hypot(r.v[0], r.v[2]);
    const phase = g.active ? clamp((this.t - g.stepStart) / g.Ts, 0, 1) : 0;
    const swingSide = g.active ? this.feet[g.swingIdx].side : 0;
    // lateral weight shift toward stance foot
    const latT = g.active ? -swingSide * 1.05 * Math.sin(PI * clamp(phase / 0.85, 0, 1)) : 0;
    springStep(B.lat, latT, 0.55, 0.45, dt);
    // vertical: inverted-pendulum bob + impact dip (spring with overshoot)
    const bobT = g.active ? (Math.sin(PI * clamp(phase / 0.8, 0, 1)) * 0.55 - 0.25) * (0.6 + sp / 10) : 0;
    springStep(B.y, bobT, 1.25, 0.32, dt);
    // pitch: lean into acceleration and slope
    const acc = this.prevSp !== undefined ? (sp - this.prevSp) / dt : 0; this.prevSp = sp;
    springStep(B.pitch, clamp(-acc * 0.018 - sp * 0.006 - (this.slope || 0) * 0.25, -0.12, 0.12), 0.45, 0.5, dt);
    springStep(B.roll, -B.lat.x * 0.018 + swingSide * 0.012 * Math.sin(PI * phase), 0.9, 0.3, dt);
    springStep(B.yawc, swingSide * deg(5.5) * Math.sin(PI * phase) * Math.min(1, sp / 4), 0.8, 0.45, dt);
    springStep(B.tpitch, B.pitch.x * 0.6, 1.1, 0.25, dt); springStep(B.troll, -B.roll.x * 0.5, 1.2, 0.25, dt);
    springStep(B.hpitch, -B.pitch.x * 0.8 - B.tpitch.x * 0.7, 1.6, 0.4, dt); springStep(B.hroll, -B.roll.x * 0.7, 1.6, 0.4, dt);
    // arm swing counter to legs, lagged
    for (let i = 0; i < 2; i++) { const s = i === 0 ? -1 : 1; const tgt = g.active ? s * swingSide * deg(9) * Math.sin(PI * phase) * Math.min(1, sp / 5) : 0; springStep(this.armSw[i], tgt, 0.7, 0.35, dt); }
    // rattle plates & antennas (driven by pelvis acceleration)
    for (let i = 0; i < this.rattleS.length; i++) { const s = this.rattleS[i]; const rd = this.mech.rattle[i]; springStep(s, 0, rd.k, rd.d, dt); s.v += -B.y.v * 0.02 * rd.amp; }
    for (let i = 0; i < this.antS.length; i++) { const s = this.antS[i]; const a = this.mech.antennas[i]; const w = TAU * a.k; s.v += (-w * w * s.x - 2 * a.d * w * s.v) * dt - (B.pitch.v * 0.8 + B.y.v * 0.02) * dt * 60; s.x += s.v * dt; s.vz += (-w * w * s.z - 2 * a.d * w * s.vz) * dt - B.roll.v * dt * 50; s.z += s.vz * dt; }
    // foot loads
    for (const f of this.feet) { const tl = f.planted ? (g.active ? (f.side === swingSide ? 0 : 1) : 0.5) : 0; f.load += (tl - f.load) * Math.min(1, dt * 12); }
  }
  // ============================ pose =============================================
  computePose() {
    const P = new Array(this.nb); for (let i = 0; i < this.nb; i++) P[i] = { p: [0, 0, 0], q: [0, 0, 0, 1] };
    const M = this.mech, idx = BONES.idx, r = this.root, B = this.body;
    const asm = this.assembling ? this.asmOffsets(this.asmT) : null;
    // pelvis
    const yawQ = Q.axis([0, 1, 0], -r.yaw);
    const fwd = [Math.cos(r.yaw), 0, Math.sin(r.yaw)], right = [-Math.sin(r.yaw), 0, Math.cos(r.yaw)];
    const fref = this.feet.map(f => { if (f.planted || !f.swing) return f.p[1]; const u = clamp((this.t - f.swing.t0) / f.swing.dur, 0, 1); return lerp(f.swing.from[1], f.swing.to[1], smootherstep(0, 1, u)); });
    const gref = (fref[0] + fref[1]) * 0.5; if (this.gref === undefined) this.gref = gref; this.gref += (gref - this.gref) * 0.08;
    const baseY = this.assembling ? asm.pelvisY : LEG.hipY + this.gref - (this.desired && this.desired.run ? 0.9 : 0) + B.y.x;
    const pelvisP = V.add(V.add([r.p[0], baseY, r.p[2]], V.mul(right, B.lat.x)), V.mul(fwd, -0.4));
    const pelvisQ = Q.mul(yawQ, Q.mul(Q.axis([0, 1, 0], B.yawc.x), Q.mul(Q.axis([1, 0, 0], B.roll.x), Q.axis([0, 0, 1], B.pitch.x))));
    P[idx.pelvis] = { p: pelvisP, q: pelvisQ };
    for (let i = 0; i < 8; i++) { const c = M.waistClamps[i]; const close = this.assembling ? smoothstep(ASM.clamp0 + i * 0.045 - 0.06, ASM.clamp0 + i * 0.045 + 0.04, this.asmT) : 1; const ql = Q.mul(Q.axis([0, 1, 0], -c.angle), Q.axis([0, 0, 1], -deg(70) * (1 - close)));
      P[idx['wclamp' + i]] = T.mul(P[idx.pelvis], { p: [Math.cos(c.angle) * 3.35, 2.6, Math.sin(c.angle) * 3.35], q: ql }); }
    // torso (counter-rotates hips)
    const torsoQ = Q.mul(Q.axis([0, 1, 0], -B.yawc.x * 1.7), Q.mul(Q.axis([1, 0, 0], B.troll.x), Q.axis([0, 0, 1], B.tpitch.x)));
    P[idx.torso] = T.mul(P[idx.pelvis], { p: [0, 3.2, 0], q: Q.mul(Q.axis([0, 1, 0], B.yawc.x * -1.0), torsoQ) });
    // head: stabilised, with look offsets (sweep at end)
    const hl = this.headLook;
    const headLocal = Q.mul(Q.axis([0, 1, 0], -hl.yaw.x), Q.mul(Q.axis([1, 0, 0], B.hroll.x), Q.axis([0, 0, 1], B.hpitch.x + hl.pitch.x)));
    P[idx.head] = T.mul(P[idx.torso], { p: [3.2, 14.4, 0], q: headLocal });
    // legs
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i]; const side = f.side < 0 ? 'L' : 'R';
      const footT = { p: f.p, q: f.q }; P[idx['foot' + side]] = footT;
      const toes = M.toes[side]; for (let k = 0; k < toes.length; k++) { const td = toes[k]; const yawT = Math.atan2(td.dir[2], td.dir[0]); const ql = Q.mul(Q.axis([0, 1, 0], -yawT), Q.axis([0, 0, 1], f.toe[k] * (td.spur ? -1 : 1))); P[idx[td.spur ? 'spur' + side : 'toeT' + k + side]] = T.mul(footT, { p: td.hinge, q: td.spur ? Q.mul(Q.axis([0, 1, 0], PI), Q.axis([0, 0, 1], f.toe[k])) : ql }); }
      const hip = T.apply(P[idx.pelvis], [0, 0, f.side * LEG.hipW]);
      const ankle = T.apply(footT, [0, LEG.ankleH, 0]);
      const bodyFwd = T.applyDir(P[idx.pelvis], [1, 0, 0]);
      const sol = solveDigitigrade(hip, ankle, bodyFwd, T.applyDir(footT, [1, 0, 0]));
      P[idx['thigh' + side]] = { p: hip, q: sol.qT }; P[idx['shin' + side]] = { p: sol.knee, q: sol.qS }; P[idx['meta' + side]] = { p: sol.hock, q: sol.qM };
      this['ik' + side] = sol;
    }
    // arms (FK from shoulder with swing & spring)
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1, side = s < 0 ? 'L' : 'R'; const sw = this.armSw[i].x;
      const sh = T.mul(P[idx.torso], { p: [0.5, 10.6, s * 9.4], q: Q.mul(Q.axis([1, 0, 0], s * deg(4)), Q.axis([0, 0, 1], deg(6) + sw)) });
      P[idx['uarm' + side]] = sh;
      const el = T.mul(sh, { p: [0, -9.0, 0], q: Q.axis([0, 0, 1], deg(28) + sw * 0.6) }); P[idx['farm' + side]] = el;
      const wr = T.mul(el, { p: [0, -8.6, 0], q: Q.axis([0, 0, 1], deg(8)) }); P[idx['hand' + side]] = wr;
      for (const fg of M.fingers.filter(x => x.side === side)) { const a = T.mul(wr, { p: [0.3, -1.8, fg.z], q: Q.axis([0, 0, 1], deg(14 + fg.k * 4)) }); P[fg.a] = a; P[fg.b] = T.mul(a, { p: [0, -1.7, 0], q: Q.axis([0, 0, 1], deg(22)) }); }
      P[M.thumbs[side]] = T.mul(wr, { p: [-0.8, -1.6, s * 0.3], q: Q.axis([0, 0, 1], -deg(20)) });
    }
    // rattle plates & antennas
    for (let i = 0; i < M.rattle.length; i++) { const rd = M.rattle[i]; const s = this.rattleS[i]; const base = Q.axis([0, 1, 0], -rd.yaw); P[rd.bone] = T.mul(P[rd.parent], { p: rd.pos, q: Q.mul(base, Q.axis(rd.axis, s.x * 0.06 * rd.amp * (rd.side || 1))) }); }
    for (let i = 0; i < M.antennas.length; i++) { const a = M.antennas[i]; const s = this.antS[i]; P[a.bone] = T.mul(P[a.parent], { p: a.pos, q: Q.mul(Q.axis([0, 0, 1], s.x * 0.08), Q.axis([1, 0, 0], s.z * 0.08)) }); }
    // pistons (computed on the assembled pose, then carried by their group's assembly offset)
    for (const pi of M.pistons) {
      const A = T.apply(P[pi.boneA], pi.anchorA), Bp = T.apply(P[pi.boneB], pi.anchorB); const d = V.sub(Bp, A);
      const hint = T.applyDir(P[pi.boneA], pi.hint);
      P[pi.bar] = { p: A, q: basisY(d, hint) }; P[pi.rod] = { p: Bp, q: basisY(V.neg(d), hint) };
      pi.ext = V.len(d);
    }
    // assembly offsets (rigid group transforms applied in world)
    if (asm) {
      const applyG = (grp, off) => { if (!off) return; const piv = P[idx.pelvis].p; const rq = off.rz ? Q.axis([1, 0, 0], off.rz) : null;
        for (const b of M.groups[grp] || []) { let t = P[b]; if (rq) t = { p: V.add(piv, Q.rot(rq, V.sub(t.p, piv))), q: Q.mul(rq, t.q) }; P[b] = { p: V.add(t.p, off.p), q: t.q }; } };
      applyG('footL', asm.footL); applyG('footR', asm.footR); applyG('legL', asm.legL); applyG('legR', asm.legR);
      applyG('pelvis', asm.pelvis); applyG('torso', asm.torso); applyG('armL', asm.armL); applyG('armR', asm.armR); applyG('head', asm.head);
      // torso offset also carries head & arms (if not separately offset they ride with torso)
      this.asmCur = asm;
    }
    this.poseDock(P);
    this.pose = P;
  }
  poseDock(P) {
    const idx = BONES.idx, D = this.dock, t = this.assembling ? this.asmT : 99;
    // doors
    const dOpen = smootherstep(ASM.doors, ASM.doors + 1.9, this.t);
    this.doorOpen = dOpen;
    P[idx.doorL] = { p: [DOCK.x1 + 1.2, 0, -0.3 - dOpen * 27.5], q: [0, 0, 0, 1] }; P[idx.doorR] = { p: [DOCK.x1 + 1.2, 0, 0.3 + dOpen * 27.5], q: [0, 0, 0, 1] }; // pocket doors slide into the 3 m front wall
    // cranes: one dedicated hook per craned part; hook follows the part until release, then rises to park
    const wpos = (bone, lp) => T.apply(P[idx[bone]], lp);
    const plans = [
      { att: () => wpos('footL', [-0.8, 2.2, 0]), until: ASM.footL - 0.78 },
      { att: () => wpos('footR', [-0.8, 2.2, 0]), until: ASM.footR - 0.78 },
      { att: () => wpos('thighL', [0, 1.8, 0]), until: ASM.legL + 0.1 },
      { att: () => wpos('thighR', [0, 1.8, 0]), until: ASM.legR + 0.1 },
      { att: () => wpos('pelvis', [0, 4.6, 0]), until: ASM.pelvis + 0.12 },
      { att: () => wpos('torso', [0, 15.6, 0]), until: ASM.torso + 0.12 },
      { att: () => wpos('head', [0.6, 5.0, 0]), until: ASM.head + 0.1 },
    ];
    const bridgeX = []; for (const br of D.bridges) bridgeX.push(br.x);
    for (let i = 0; i < D.hooks.length; i++) {
      const c = D.hooks[i], pl = plans[i]; let hookP, slingTo = null; const hold = t <= pl.until; const att = pl.att();
      if (hold) { hookP = V.add(att, [0, 4.2, 0]); slingTo = att; }
      else { const pk = this._park || (this._park = {}); if (!pk['h' + i]) pk['h' + i] = att.slice(); const u = smootherstep(pl.until, pl.until + 1.8, t); hookP = V.add(pk['h' + i], [0, 4.2 + u * 30, 0]); }
      hookP[1] = Math.min(hookP[1], DOCK.railY - 5);
      const bx = D.bridges[c.bridge].x; const sway = 0.03 * Math.sin(t * 2.3 + i) * (hold ? 1 : 0.4);
      const trP = [bx, DOCK.railY + 1.2, hookP[2]]; P[c.tr] = { p: trP, q: [0, 0, 0, 1] };
      P[c.hk] = { p: hookP, q: Q.axis([1, 0, 0], sway) };
      for (let k = 0; k < 2; k++) { const top = [bx + (k ? 0.8 : -0.8), DOCK.railY + 0.9, hookP[2]]; const bot = V.add(hookP, [k ? 0.6 : -0.6, 0.7, 0]); const dd = V.sub(bot, top); P[c.cab[k]] = { p: top, q: basisY(dd, [1, 0, 0]), s: [1, V.len(dd), 1] }; }
      for (let k = 0; k < 4; k++) {
        const from = V.add(hookP, [0, -1.4, 0]); let to;
        if (slingTo) to = V.add(slingTo, [(k & 1 ? 1 : -1) * 1.5, 0, (k & 2 ? 1 : -1) * 1.5]); else to = V.add(from, [(k & 1 ? 1 : -1) * 0.3, -2.5, (k & 2 ? 1 : -1) * 0.3]);
        const dd = V.sub(to, from); P[c.sl[k]] = { p: from, q: basisY(dd, [1, 0, 0]), s: [1, V.len(dd), 1] };
      }
    }
    for (const br of D.bridges) P[br.bone] = { p: [br.x, DOCK.railY + 1.5, 0], q: [0, 0, 0, 1] };
    // arm carts on monorails
    for (const s of [-1, 1]) { const ac = D.armCarts[s]; const side = s < 0 ? 'L' : 'R'; const sh = wpos('uarm' + side, [0, 2.2, 0]); const lockT = s < 0 ? ASM.armL : ASM.armR;
      const away = smootherstep(lockT + 0.15, lockT + 1.2, t); const pk = this._park || (this._park = {}); if (away > 0 && pk['a' + s] === undefined) pk['a' + s] = sh[2]; const cz = (away > 0 ? pk['a' + s] : sh[2]) + s * away * 14; const cartP = [8.5, 53.2, cz]; P[ac.cart] = { p: cartP, q: [0, 0, 0, 1] };
      const bot = away > 0.01 ? V.add(cartP, [0, -3 - away * 2, 0]) : sh; const dd = V.sub(bot, V.add(cartP, [0, -1, 0])); P[ac.cab] = { p: V.add(cartP, [0, -1, 0]), q: basisY(dd, [1, 0, 0]) }; P[ac.cab].s = [1, Math.max(0.1, V.len(dd)), 1]; }
    // deck clamps
    for (const dc of D.deckClamps) { const fi = dc.side < 0 ? 0 : 1; const slamT = fi === 0 ? ASM.footL : ASM.footR; const close = smootherstep(slamT + 0.04, slamT + 0.14, t) * (1 - smootherstep(ASM.done - 0.3, ASM.done + 0.2, this.t));
      const f = this.feet[fi]; const lp = [[3.9, 0, 0], [-4.8, 0, 0], [-0.8, 0, 3.0], [-0.8, 0, -3.0]][dc.k]; const yaw = [0, PI, -PI / 2, PI / 2][dc.k];
      const base = { p: [MECH_HOME[0] + 0.4 + lp[0], -2.2 + close * 2.2 + (1 - close) * 0, MECH_HOME[1] + dc.side * LEG.hipW + lp[2]], q: Q.axis([0, 1, 0], yaw) };
      P[dc.bone] = { p: base.p, q: Q.mul(base.q, Q.axis([0, 0, 1], -deg(50) * (1 - close))) }; }
    // welders & beacons
    for (let i = 0; i < D.welders.length; i++) { const w = D.welders[i]; const a = w.yaw + 0.25 * Math.sin(t * 1.3 + i); P[w.bone] = { p: w.base, q: Q.axis([0, 1, 0], -a) }; }
    for (let i = 0; i < D.beacons.length; i++) { const b = D.beacons[i]; P[b.bone] = { p: b.p, q: Q.axis([0, 1, 0], this.t * 5.5 + i) }; }
  }
  // ============================ cables (verlet) ===================================
  cableAttachT(cd) {
    const gT = { footL: ASM.footL, footR: ASM.footR, legL: ASM.legL, legR: ASM.legR, pelvis: ASM.pelvis, torso: ASM.torso, armL: ASM.armL, armR: ASM.armR, head: ASM.head };
    const gOf = (bn) => { const id = BONES.idx[bn]; for (const g in this.mech.groups) if (this.mech.groups[g].includes(id)) return g; return null; };
    const ga = gOf(cd.a), gb = gOf(cd.b); if (ga === gb) return -1; return Math.max(gT[ga] || 0, gT[gb] || 0) + 0.02;
  }
  initCables() {
    this.cables = this.mech.cableDefs.map(cd => {
      const A = T.apply(this.pose[BONES.idx[cd.a]], cd.pa), Bp = T.apply(this.pose[BONES.idx[cd.b]], cd.pb); const pts = [], prev = [];
      for (let i = 0; i < cd.n; i++) { const u = i / (cd.n - 1); const p = V.lerp(A, Bp, u); p[1] -= Math.sin(u * PI) * 1.0; pts.push(p); prev.push(p.slice()); }
      return { cd, pts, prev, rest: V.dist(A, Bp) * cd.slack / (cd.n - 1), attachT: this.cableAttachT(cd), vis: true };
    });
  }
  updateCables(dt) {
    for (const c of this.cables) {
      const cd = c.cd; const A = T.apply(this.pose[BONES.idx[cd.a]], cd.pa), Bp = T.apply(this.pose[BONES.idx[cd.b]], cd.pb);
      c.vis = !(this.assembling && this.asmT < c.attachT);
      if (!c.vis) { for (let i = 0; i < cd.n; i++) { const u = i / (cd.n - 1); const p = V.lerp(A, Bp, u); p[1] -= Math.sin(u * PI) * 1.0; c.pts[i] = p; c.prev[i] = p.slice(); } c.rest = Math.max(V.dist(A, Bp), 0.5) * cd.slack / (cd.n - 1); continue; }
      if (c.restFix === undefined) { c.restFix = true; c.rest = V.dist(A, Bp) * cd.slack / (cd.n - 1); }
      for (let i = 1; i < cd.n - 1; i++) { const p = c.pts[i], q = c.prev[i]; const v = V.mul(V.sub(p, q), 0.985); c.prev[i] = p.slice(); c.pts[i] = V.add(V.add(p, v), [0, -9.81 * dt * dt, 0]); }
      c.pts[0] = A; c.pts[cd.n - 1] = Bp;
      for (let it = 0; it < 6; it++) for (let i = 0; i < cd.n - 1; i++) {
        const a = c.pts[i], b = c.pts[i + 1]; const d = V.sub(b, a); const L = V.len(d) || 1e-6; const diff = (L - c.rest) / L;
        const wa = i === 0 ? 0 : 0.5, wb = i + 1 === cd.n - 1 ? 0 : 0.5; const k = wa + wb; if (k === 0) continue;
        c.pts[i] = V.add(a, V.mul(d, diff * wa / k)); c.pts[i + 1] = V.sub(b, V.mul(d, diff * wb / k));
      }
    }
  }
  // ============================ debris ===========================================
  updateDebris(dt) {
    for (const d of this.debris) {
      if (!d.alive) continue; d.pp = d.p.slice(); d.pq = d.q.slice(); if (d.rest) continue;
      d.v[1] -= 9.81 * dt; d.v = V.mul(d.v, 1 - 0.02 * dt); d.p = V.add(d.p, V.mul(d.v, dt));
      const wl = V.len(d.w); if (wl > 1e-5) d.q = Q.norm(Q.mul(Q.axis(V.mul(d.w, 1 / wl), wl * dt), d.q));
      const gy = this.groundY(d.p[0], d.p[2]);
      if (d.p[1] - d.r * 0.55 < gy) {
        d.p[1] = gy + d.r * 0.55; const n = this.groundN(d.p[0], d.p[2]); const vn = V.dot(d.v, n);
        if (vn < 0) {
          const vt = V.sub(d.v, V.mul(n, vn)); d.v = V.add(V.mul(vt, 0.62), V.mul(n, -vn * 0.32)); d.w = V.mul(d.w, 0.65);
          if (-vn > 3.5) { this.dustPuff(d.p, [this.rng.f() - 0.5, 0.3, this.rng.f() - 0.5], this.t, d.r * 2.2, 1.5, 0.3, 0.3, 2.0); if (d.r > 0.5 && -vn > 6) this.log({ type: 'debris', pos: d.p.slice(), size: d.r, speed: -vn }); }
          if (V.len(d.v) < 0.6) { d.restT += dt; if (d.restT > 0.15) { d.rest = true; d.v = [0, 0, 0]; } }
        }
      }
    }
  }
  // ============================ main step ========================================
  step(dt) {
    this.prevPose = this.pose; this.prevCables = this.cables.map(c => c.pts.map(p => p.slice()));
    const t0 = this.t; this.t += dt; this.stepN++;
    this.desired = this.opts.driver(this);
    if (this.assembling) {
      this.asmT = this.t; if (this.asmT >= ASM.done) { this.assembling = false; }
    }
    // emissive groups
    const E = this.emit, t = this.t;
    E.visor = t < ASM.visor ? 0 : (t < ASM.visor + 0.25 ? (Math.sin((t - ASM.visor) * 90) > 0 ? 0.8 : 0.1) : 1);
    E.run = t < ASM.running ? 0 : (0.5 + 0.5 * (Math.sin(t * 4.2) > 0.6 ? 1 : 0.15));
    E.flood = t < ASM.flood ? 0 : smoothstep(ASM.flood, ASM.flood + 0.12, t) * (t < ASM.flood + 0.2 ? (0.7 + 0.3 * Math.sin(t * 120)) : 1);
    E.cabin = t < ASM.visor ? 0.15 : 1; E.instr = t < ASM.visor - 0.2 ? 0.1 : 1;
    E.vent = t < ASM.vent ? 0.05 : 0.6 + 0.4 * Math.sin(t * 2.0);
    if (!this.assembling) { this.updateLocomotion(dt); }
    this.updateBody(dt);
    for (const f of this.feet) this.updateToes(f, dt);
    // end-of-film head sweep (floodlights sweep through dust)
    const hs = this.desired.headSweep || 0; springStep(this.headLook.yaw, hs, 0.35, 0.6, dt); springStep(this.headLook.pitch, this.desired.headPitch || 0, 0.5, 0.6, dt);
    this.computePose();
    if (this.t < ASM.doors + 0.5) this.asmEvents(t0, this.t);
    this.dockAmbient(this.t);
    this.updateCables(dt); this.updateDebris(dt);
    // continuous emitters: exhaust heat haze & wisps once running
    if (t > ASM.vent) {
      const P = this.pose; for (const s of [-1, 1]) { const top = T.apply(P[BONES.idx.torso], [-6.2, 21.1, s * 3.3]); if (this.rng.f() < 0.35) this.haze(top, t, 3.0, 4.0, 0.9); if (this.rng.f() < 0.06) this.steamPuff(top, [0, 1, 0], t, 0.9, 3, 0.35, 3.0); }
      if (this.desired.ventBlast && !this.firedVent2) { this.firedVent2 = true; this.ventBlast(t, 1.8); }
    }
    // instrument histories
    const I = this.instr; if (this.stepN % 4 === 0) { const g = this.gait; I.gaitHist.push([g.active ? (this.t - g.stepStart) / g.Ts : 0, this.feet[0].load, this.feet[1].load, this.feet[0].p[1] - this.root.p[1], this.feet[1].p[1] - this.root.p[1], this.body.y.x]); if (I.gaitHist.length > 240) I.gaitHist.shift(); }
    I.reactor += ((this.gait.active ? 0.62 + (this.desired.run ? 0.2 : 0) : 0.45) - I.reactor) * dt * 0.3 + (this.t - I.lastImpact < 0.3 ? dt * 0.02 : 0);
  }
  // lerped pose for rendering between prevPose and pose
  renderPose(a) {
    const out = new Array(this.nb);
    for (let i = 0; i < this.nb; i++) { const p0 = this.prevPose[i], p1 = this.pose[i]; out[i] = { p: V.lerp(p0.p, p1.p, a), q: Q.slerp(p0.q, p1.q, a), s: p1.s ? (p0.s ? V.lerp(p0.s, p1.s, a) : p1.s) : null }; }
    return out;
  }
}
// ---- digitigrade 3-segment leg IK ----
function solveDigitigrade(hip, ankle, bodyFwd, footFwd) {
  const { L1, L2, L3 } = LEG;
  let d = V.sub(hip, ankle); let Dha = V.len(d); const e1 = V.mul(d, 1 / Dha);
  let f = V.sub(bodyFwd, V.mul(e1, V.dot(bodyFwd, e1))); f = V.norm(f);
  // target hip-hock distance adapts with leg extension
  const Dt = clamp(0.62 * Dha + 2.2, 8.5, 0.975 * (L1 + L2));
  let a = (Dha * Dha + L3 * L3 - Dt * Dt) / (2 * Dha * L3); a = clamp(a, 0.25, 0.985); const b = Math.sqrt(1 - a * a);
  const hock = V.add(ankle, V.add(V.mul(e1, L3 * a), V.mul(f, -L3 * b)));
  // two-bone: hip->knee->hock, knee forward
  let u = V.sub(hock, hip); let D2 = V.len(u); u = V.mul(u, 1 / D2); D2 = clamp(D2, Math.abs(L1 - L2) + 0.05, L1 + L2 - 0.01);
  const cosA = clamp((L1 * L1 + D2 * D2 - L2 * L2) / (2 * L1 * D2), -1, 1); const sinA = Math.sqrt(1 - cosA * cosA);
  let fp = V.sub(f, V.mul(u, V.dot(f, u))); fp = V.norm(fp);
  const knee = V.add(hip, V.add(V.mul(u, L1 * cosA), V.mul(fp, L1 * sinA)));
  const hinge = V.norm(V.cross(f, e1)); // lateral axis (+Z right)
  const mk = (top, bot) => { const y = V.norm(V.sub(top, bot)); let z = V.sub(hinge, V.mul(y, V.dot(hinge, y))); z = V.norm(z); const x = V.cross(y, z); return Q.fromBasis(x, y, z); };
  return { knee, hock, qT: mk(hip, knee), qS: mk(knee, hock), qM: mk(hock, ankle), hip, ankle };
}

// WP-G demo pilot: flies the PLAYER ship through a dogfight by injecting engine.input every frame (pitch/yaw/rollL/rollR/thrustFwd/boost/brake/strafe/up/down/fire1/fire2).
// Same pursuit maths as the enemy AI (lead targeting), bank-and-pull turns, standoff control (~420 m), jink/break manoeuvres, target switching, planet/star avoidance and
// seeded wave spawning, so a showcase dogfight with many kills + explosions plays itself.  Deterministic: Rng(seed) + dt only.
//   engine.combat.demoPilot.enable({ seed, standoff, boost, fire2, autoSpawn, difficulty, waveCount, protect, energy })   /   .disable()
import * as THREE from 'three';
import { Rng, hash32 } from '../core/rng.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const KIND_W = { drone: 0.8, fighter: 1, gunship: 1.5, cruiser: 3 };
const RELEASE = { pitch: null, yaw: null, rollL: null, rollR: null, thrustFwd: null, thrustBack: null, strafeL: null, strafeR: null, up: null, down: null, boost: null, brake: null, fire1: null, fire2: null };
const _f = new V3(), _u = new V3(), _r = new V3(), _lead = new V3(), _d = new V3(), _l = new V3(), _a = new V3(), _b = new V3(), _q = new Q4();

function leadDir(out, sp, sv, tp, tv, speed) {          // intercept direction for a projectile of `speed` that inherits the shooter's velocity
  const rx = tp.x - sp.x, ry = tp.y - sp.y, rz = tp.z - sp.z, vx = tv.x - sv.x, vy = tv.y - sv.y, vz = tv.z - sv.z;
  const a = vx * vx + vy * vy + vz * vz - speed * speed, b = 2 * (rx * vx + ry * vy + rz * vz), c = rx * rx + ry * ry + rz * rz;
  let t;
  if (Math.abs(a) < 1e-6) t = b < 0 ? -c / b : 0;
  else { const disc = b * b - 4 * a * c; if (disc < 0) t = 0; else { const sq = Math.sqrt(disc), t1 = (-b - sq) / (2 * a), t2 = (-b + sq) / (2 * a); t = t1 > 0 && t2 > 0 ? Math.min(t1, t2) : Math.max(t1, t2); } }
  if (!(t > 0) || t > 8) t = Math.sqrt(c) / speed;
  out.set(rx + vx * t, ry + vy * t, rz + vz * t); const l = out.length() || 1; return out.multiplyScalar(1 / l);
}

export class DemoPilot {
  constructor(combat) { this.c = combat; this.engine = combat.engine; this.enabled = false; this.o = {}; this._sys = null; this.waves = 0; }
  enable(opts = {}) {
    this.o = Object.assign({ seed: 1, standoff: 420, boost: true, fire2: true, autoSpawn: true, difficulty: 0.4, waveCount: 6, protect: true, energy: true, minGap: 3.5 }, opts);
    const o = this.o; this.rng = new Rng(hash32(o.seed, 'demopilot'));
    this.t = 0; this.target = null; this.retargetT = 0; this.onTarget = 0; this.jinkT = this.rng.range(0.6, 1.6); this.jinkLeft = 0; this.jx = 0; this.jy = 0;
    this.breakT = 0; this.breakDir = new V3(); this.missileT = this.rng.range(2, 5); this.idleT = 0; this.phase = this.rng.range(0, 6.28); this.waves = 0;
    this.enabled = true;
    if (o.autoSpawn) this.spawnWave(true);                                  // a visible fight from frame 0
    if (!this._sys) { this._sys = { order: 18, update: (dt) => this.update(dt) }; this.engine.addSystem(this._sys); }
    return this;
  }
  disable() {
    if (!this.enabled) return; this.enabled = false;
    const inp = this.engine.input; if (inp && inp.inject) inp.inject(RELEASE);
    if (this._sys) { this.engine.removeSystem(this._sys); this._sys = null; }
  }
  /** spawn a wave in front of the player. first=true: 3-6 drones/fighters at 800-1200 m + a gunship behind them (+ a far cruiser silhouette if opts.cruiser) -> first engagement within ~3 s */
  spawnWave(first = false) {
    const eng = this.engine, c = this.c, P = eng.player && eng.player.ship, o = this.o, rng = this.rng; if (!P) return;
    _f.set(0, 0, -1).applyQuaternion(P.quat); _u.set(0, 1, 0).applyQuaternion(P.quat); _r.set(1, 0, 0).applyQuaternion(P.quat);
    const at = (dist, side, up) => new V3().copy(P.pos).addScaledVector(_f, dist).addScaledVector(_r, side).addScaledVector(_u, up);
    if (first) {
      c.spawnWave({ center: at(rng.range(800, 1200), rng.range(-220, 220), rng.range(-110, 110)), count: rng.int(3, 6), kinds: ['drone', 'fighter', 'drone', 'fighter', 'drone', 'fighter'], difficulty: o.difficulty });
      c.spawnWave({ center: at(rng.range(1300, 1600), rng.range(-300, 300), rng.range(-150, 150)), count: 1, kinds: ['gunship'], difficulty: o.difficulty });
      if (o.cruiser) c.spawnWave({ center: at(rng.range(4500, 6500), rng.range(-1800, -900), rng.range(300, 700)), count: 1, kinds: ['cruiser'], difficulty: o.difficulty });
    } else {
      const n = o.waveCount + rng.int(-1, 1), kinds = ['drone', 'fighter', 'drone', 'fighter', 'drone', rng.chance(0.3) ? 'gunship' : 'fighter'];
      c.spawnWave({ center: at(1500, rng.range(-350, 350), rng.range(-180, 180)), count: n, kinds, difficulty: o.difficulty });
    }
    this.waves++;
  }
  _choose(P) {
    const c = this.c; let best = null, bs = 1e18;
    _f.set(0, 0, -1).applyQuaternion(P.quat);
    for (const e of c.enemies) {
      if (e.dead) continue;
      _a.copy(e.pos).sub(P.pos); const d = _a.length() || 1, ang = Math.acos(clamp(_a.dot(_f) / d, -1, 1));
      const s = d * (KIND_W[e.kind] || 1) * (1 + 0.45 * ang) + this.rng.range(0, 160) - (e === this.target && d < 1600 ? 350 : 0);
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }
  update(dt) {
    const eng = this.engine, c = this.c, P = eng.player && eng.player.ship, st = eng.player && eng.player.stats, inp = eng.input, o = this.o, rng = this.rng;
    if (!this.enabled || !(dt > 0) || !P || !inp || !inp.inject) return;
    if (P.mode === 'dead' || P.mode === 'warp' || P.mode === 'landed') { inp.inject(RELEASE); return; }
    this.t += dt;
    if (o.protect && st) { if (st.hull < st.hullMax * 0.4) st.hull = st.hullMax * 0.4; if (st.shield < st.shieldMax * 0.25) st.shield += st.shieldMax * 0.5 * dt; }
    if (o.energy && st && st.energy < 35) st.energy = 35;
    _f.set(0, 0, -1).applyQuaternion(P.quat); _u.set(0, 1, 0).applyQuaternion(P.quat); _r.set(1, 0, 0).applyQuaternion(P.quat);

    // ---- keep the show going: seeded waves when the sky is empty
    let alive = 0; for (const e of c.enemies) if (!e.dead) alive++;
    this.idleT = alive < 2 ? this.idleT + dt : 0;
    if (o.autoSpawn && this.idleT > o.minGap) {
      this.idleT = 0; this.spawnWave(false);
    }

    // ---- planet / star avoidance: pull away from anything we are too close to
    const w = eng.world, nb = w && w.nearestBody && w.nearestBody(P.pos); let avoid = false;
    if (nb && nb.body && nb.body.centerUniv) {
      const R = nb.body.radius || 1, lim = nb.body.kind === 'star' ? R * 0.5 : Math.max(9000, R * 0.12), alt = nb.altitude != null ? nb.altitude : nb.dist - R;
      if (alt < lim) { avoid = true; _d.copy(P.pos).sub(nb.body.centerUniv).normalize(); }
    }

    // ---- target
    this.retargetT -= dt;
    if (!this.target || this.target.dead || this.retargetT <= 0) { this.target = this._choose(P); this.retargetT = rng.range(4, 8); this.onTarget = 0; if (this.target) c.target = this.target; }
    const tgt = this.target; let dist = 1e9, off = 3, fire1 = 0, fire2 = 0, thrust = 0.6, boost = 0, brake = 0, pitch = 0, yaw = 0, roll = 0, sx = 0, sy = 0;
    if (tgt) {
      this.onTarget += dt;
      dist = tgt.pos.distanceTo(P.pos);
      leadDir(_lead, P.pos, P.vel, tgt.pos, tgt.vel, c.projectileSpeed || 1800);
      // break off when we are about to collide or have been chewing one target for too long
      if (this.breakT <= 0 && (dist < 90 || this.onTarget > 11)) {
        this.breakT = rng.range(1.1, 1.9); this.onTarget = 0;
        _a.crossVectors(_f, _u).multiplyScalar(rng.chance(0.5) ? 1 : -1); _b.copy(_u).multiplyScalar(rng.range(-0.6, 0.6));
        this.breakDir.copy(_f).addScaledVector(_a, 0.9).add(_b).normalize();
      }
      this.breakT -= dt;
      if (avoid) _d.multiplyScalar(1); else if (this.breakT > 0) _d.copy(this.breakDir); else _d.copy(_lead);
    } else if (avoid) { /* _d set */ } else {
      // sky clear: sweep up loot (nearest pickup within 3 km), otherwise cruise gently
      let pk = null, pd = 3000; for (const k of c.pickups) { const d2 = k.pos.distanceTo(P.pos); if (d2 < pd) { pd = d2; pk = k; } }
      if (pk) { _d.copy(pk.pos).sub(P.pos).normalize(); this.sweep = pd; } else { this.sweep = 0; _d.copy(_f).addScaledVector(_r, Math.sin(this.t * 0.5 + this.phase) * 0.12); }
    }

    // ---- steering: bank-and-pull when far off the nose, fine yaw/pitch tracking when close
    _q.copy(P.quat).invert(); _l.copy(_d).applyQuaternion(_q).normalize();
    const offNose = Math.acos(clamp(-_l.z, -1, 1)); off = tgt && !avoid && this.breakT <= 0 ? offNose : off;
    if (offNose > 0.38) {
      const rollAng = Math.atan2(_l.x, _l.y);
      roll = clamp(rollAng * 1.8, -1, 1); pitch = clamp(offNose * 1.7, 0.3, 1) * (Math.abs(rollAng) < 1.3 ? 1 : 0.35);
    } else {
      yaw = clamp(Math.atan2(_l.x, -_l.z) * 3.4, -1, 1); pitch = clamp(Math.atan2(_l.y, -_l.z) * 3.4, -1, 1);
      roll = clamp(yaw * 0.45 + Math.sin(this.t * 0.7 + this.phase) * 0.12, -1, 1);          // lean into the turn
    }

    // ---- throttle / standoff / jinks / fire
    if (tgt) {
      const so = o.standoff, vclose = _a.copy(tgt.vel).sub(P.vel).dot(_a.copy(tgt.pos).sub(P.pos).normalize());
      if (dist > 1500) { thrust = 1; boost = o.boost && offNose < 0.5 && st && st.energy > 45 ? 1 : 0; }
      else if (dist > so * 1.6) thrust = 1;
      else if (dist > so * 0.7) thrust = 0.7;
      else { thrust = 0.25; if (vclose < -220 && dist < so * 0.55) brake = 1; }
      if (this.breakT > 0) { thrust = 1; boost = o.boost && st && st.energy > 55 ? 1 : 0; brake = 0; }
      // enemies lining up on us -> jink sooner
      this.jinkT -= dt;
      if (this.jinkT <= 0) { this.jinkT = rng.range(1.2, 2.8); this.jinkLeft = rng.range(0.4, 0.8); this.jx = rng.range(-1, 1); this.jy = rng.range(-0.8, 0.8); }
      else if (this.jinkLeft <= 0) { for (const e of c.enemies) { if (e.dead) continue; _a.copy(P.pos).sub(e.pos); const d2 = _a.length(); if (d2 < 1300 && e.fwd.dot(_a.multiplyScalar(1 / d2)) > 0.995) { this.jinkT = Math.min(this.jinkT, 0.05); break; } } }
      if (this.jinkLeft > 0) { this.jinkLeft -= dt; sx = this.jx * 0.9; sy = this.jy * 0.9; }
      fire1 = off < 0.28 && dist < 1800 ? 1 : 0;
      this.missileT -= dt;
      if (o.fire2 && this.missileT <= 0 && off < 0.35 && dist > 450 && dist < 1600 && c.ammo.missiles > 0 && (tgt.kind === 'gunship' || tgt.kind === 'cruiser' || tgt.kind === 'fighter')) { fire2 = 1; this.missileT = rng.range(4, 8); }
    } else { thrust = this.sweep ? (this.sweep < 60 ? 0.25 : 0.85) : 0.6; }
    if (avoid) { thrust = 1; fire1 = fire2 = 0; boost = 0; pitch = Math.max(pitch, 0.4); }
    inp.inject({ pitch, yaw, rollR: roll > 0 ? roll : 0, rollL: roll < 0 ? -roll : 0, thrustFwd: thrust, thrustBack: 0, boost, brake, strafeR: sx > 0 ? sx : 0, strafeL: sx < 0 ? -sx : 0, up: sy > 0 ? sy : 0, down: sy < 0 ? -sy : 0, fire1, fire2 });
  }
  status() { return { enabled: this.enabled, target: this.target && this.target.kind, waves: this.waves, kills: this.c.kills }; }
}

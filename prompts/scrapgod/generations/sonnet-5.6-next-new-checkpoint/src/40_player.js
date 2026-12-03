/* ============================ MOVEMENT ============================
   A capsule controller built around two laws: every move chains into every
   other move, and a well-timed chain never loses speed.                   */
const hLen = (v) => Math.hypot(v.x, v.z);

/* rotate the horizontal part of v toward unit w by at most `max` radians */
function steerToward(v, wx, wz, max) {
  const a = Math.atan2(v.x * wz - v.z * wx, v.x * wx + v.z * wz);
  const t = clamp(a, -max, max);
  const c = Math.cos(t), s = Math.sin(t);
  const x = v.x * c - v.z * s, z = v.x * s + v.z * c;
  v.x = x; v.z = z;
}

const MANTLE_CARRY = ['jump', 'dash', 'slide'];
const P = {
  pos: new Vector3(0, 0.02, 32), vel: new Vector3(), prev: new Vector3(), chest: new Vector3(), eyePos: new Vector3(),
  fwd: new Vector3(0, 0, -1), right: new Vector3(1, 0, 0), look: new Vector3(0, 0, -1), wish: new Vector3(),
  yaw: 0, pitch: 0, state: 'air', stateT: 0, radius: 0.4, height: 1.8, hasInput: false,
  contact: W.newContact(), grounded: false, groundN: new Vector3(0, 1, 0), groundBox: null,
  wallN: new Vector3(), wallT: -9, coyoteT: -9, wallCoyoteT: -9,
  lastWallN: new Vector3(), lastWallP: new Vector3(), lastWallValid: false, wallRunEndT: -9,
  djumped: false, dashes: 2, dashRegen: 0, dashT: 0, dashDir: new Vector3(), dashExit: 0, dashStartT: -9,
  slideBoostT: -9, slamStartY: 0, slamT: -9, slamFall: 0, landT: -9, lavaT: -9,
  rail: null, railS: 0, railSign: 1, railSpeed: 0, railCD: 0,
  mant: { from: new Vector3(), to: new Vector3(), t: 0, dur: 0.2, speed: 0, dir: new Vector3(), vault: false },
  surf: null, ride: null,
  health: 100, alive: true, hurtT: -9, god: false, frozen: false,
  airTime: 0, longestAir: 0, topSpeed: 0, safePos: new Vector3(0, 0.02, 32),
  stepT: 0, sparkT: 0, ploughT: 0,
  _h: newHit(), _v: new Vector3(), _v2: new Vector3(), _t: new Vector3(), _p: new Vector3(),

  reset(x = 0, y = 0.02, z = 32, yaw = 0) {
    this.pos.set(x, y, z); this.prev.copy(this.pos); this.vel.set(0, 0, 0);
    this.safePos.copy(this.pos);
    this.yaw = yaw; this.pitch = 0;
    this.state = 'air'; this.stateT = 0; this.height = 1.8;
    this.grounded = false; this.djumped = false; this.dashes = MOVE.dashCharges; this.dashRegen = 0;
    this.coyoteT = this.wallCoyoteT = this.wallRunEndT = this.slamT = this.landT = this.wallT = this.lavaT = -9;
    this.slideBoostT = -9; this.railCD = 0; this.lastWallValid = false;
    this.rail = null; this.ride = null;
    if (this.surf) { DEB.release(this.surf, ZERO3); this.surf = null; }
    this.health = 100; this.alive = true; this.airTime = 0; this.frozen = false;
    this.chest.set(x, y + 1.1, z); this.eyePos.set(x, y + 1.62, z);
    GRAPPLE.reset();
  },

  basis() {
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), cp = Math.cos(this.pitch);
    this.fwd.set(-sy, 0, -cy);
    this.right.set(cy, 0, -sy);
    this.look.set(-sy * cp, Math.sin(this.pitch), -cy * cp);
    const f = (Input.held.fwd ? 1 : 0) - (Input.held.back ? 1 : 0);
    const r = (Input.held.right ? 1 : 0) - (Input.held.left ? 1 : 0);
    this.wish.set(this.fwd.x * f + this.right.x * r, 0, this.fwd.z * f + this.right.z * r);
    const l = this.wish.length();
    this.hasInput = l > 0.01;
    if (this.hasInput) this.wish.multiplyScalar(1 / l);
  },

  setHeight(h) {
    if (h > this.height && !W.fits(this.pos.x, this.pos.y + 0.03, this.pos.z, this.radius, h)) return false;
    this.height = h;
    return true;
  },
  setState(s) {
    if (s === this.state) return;
    if (this.state === 'surf' && s !== 'surf') this.dropSurf();
    this.state = s; this.stateT = 0;
    if (s === 'slide') this.height = 1.1;
    else if (this.height < 1.8) this.setHeight(1.8);
  },

  heightAboveGround() {
    if (W.raycast(this.pos.x, this.pos.y + 0.5, this.pos.z, 0, -1, 0, 60, this._h)) return this.pos.y - this._h.py;
    return 60;
  },

  /* ---------- the step ---------- */
  update(dt) {
    if (!this.alive || this.frozen) { this.prev.copy(this.pos); return; }
    this.prev.copy(this.pos);
    this.basis();
    this.stateT += dt;
    if (this.height < 1.8 && this.state !== 'slide') this.setHeight(1.8);

    GRAPPLE.update(dt);

    switch (this.state) {
      case 'ground': this.stGround(dt); break;
      case 'slide': this.stSlide(dt); break;
      case 'air': this.stAir(dt); break;
      case 'dash': this.stDash(dt); break;
      case 'wallrun': this.stWallRun(dt); break;
      case 'swing': this.stSwing(dt); break;
      case 'zip': this.stZip(dt); break;
      case 'rail': this.stRail(dt); break;
      case 'slam': this.stSlam(dt); break;
      case 'mantle': this.stMantle(dt); break;
      case 'surf': this.stSurf(dt); break;
      case 'ride': this.stRide(dt); break;
      case 'spine': BOSS.rideUpdate(dt); break;
      case 'pod': break;
    }
    if (this.state !== 'pod') this.postStep(dt);
  },

  move(dt) {
    const c = this.contact;
    W.moveCapsule(this.pos, this.vel, dt, this.radius, this.height, c);
    this.grounded = c.ground;
    if (c.ground) {
      this.groundN.set(c.gx, c.gy, c.gz); this.groundBox = c.groundBox;
      const b = c.groundBox;
      if (b.vx || b.vz) { this.pos.x += b.vx * dt; this.pos.z += b.vz * dt; }
      if (b.conveyor) { this.pos.x += b.conveyor.x * dt; this.pos.z += b.conveyor.z * dt; }
    } else this.groundBox = null;
    if (c.wall) { this.wallT = TIME.real; this.wallN.set(c.wx, 0, c.wz).normalize(); }
    return c;
  },

  /* keep contact with ramps and small drops */
  snapToGround(range) {
    if (W.raycast(this.pos.x, this.pos.y + 0.4, this.pos.z, 0, -1, 0, 0.4 + range, this._h) && this._h.ny > 0.65) {
      this.pos.y = this._h.py + 0.001;
      this.grounded = true;
      this.groundN.set(this._h.nx, this._h.ny, this._h.nz);
      this.groundBox = this._h.box;
      return true;
    }
    return false;
  },

  /* low lips are climbed without breaking stride, on foot or in mid air */
  stepUp(vx, vz, airborne = false) {
    const c = this.contact;
    const b = c.wallBox;
    if (!c.wall || !b || b.rot) return;
    const top = b.cy + b.hy, rise = top - this.pos.y;
    if (rise <= 0.02 || rise > 0.56) return;
    if (airborne && (this.vel.y > 7 || vx * c.wx + vz * c.wz > -1)) return;
    const nx = this.pos.x - c.wx * 0.2, nz = this.pos.z - c.wz * 0.2;
    if (W.fits(nx, top + 0.02, nz, this.radius, this.height)) {
      this.pos.set(nx, top + 0.02, nz);
      this.vel.x = vx; this.vel.z = vz;
      if (airborne) this.vel.y = Math.max(this.vel.y, 1.5);
      else this.grounded = true;
    }
  },

  postStep(dt) {
    const now = TIME.real, v = this.vel;
    const free = !this.grounded && this.state !== 'rail' && this.state !== 'wallrun' && this.state !== 'mantle' && this.state !== 'spine' && this.state !== 'surf';
    if (free) { this.airTime += dt; if (this.airTime > this.longestAir) this.longestAir = this.airTime; }
    else this.airTime = 0;

    // soft speed cap: drag grows past it, nothing is ever clamped
    let sp = v.length();
    if (sp > this.topSpeed && this.state !== 'mantle') this.topSpeed = sp;
    if (sp > MOVE.softCap && this.state !== 'dash' && this.state !== 'zip') {
      const k = 1 - Math.min(0.5, (MOVE.softCapDrag * dt * (sp - MOVE.softCap)) / sp);
      v.multiplyScalar(k); sp *= k;
    }

    if (this.dashRegen > 0 && this.grounded) {
      this.dashRegen -= dt;
      if (this.dashRegen <= 0) this.dashes = MOVE.dashCharges;
    }
    if (this.grounded && this.state === 'ground' && this.dashes < MOVE.dashCharges && this.dashRegen <= 0) this.dashRegen = MOVE.dashGroundRegen;

    // jump pads
    if (this.state !== 'rail' && this.state !== 'zip' && this.state !== 'swing' && this.state !== 'ride' && v.y < 5 && !ARENA.broken) {
      const pads = ARENA.pads;
      for (let i = 0; i < pads.length; i++) {
        const pd = pads[i];
        const dx = this.pos.x - pd.pos.x, dz = this.pos.z - pd.pos.z, dy = this.pos.y - pd.pos.y;
        if (dx * dx + dz * dz > pd.r * pd.r || dy < -0.3 || dy > 0.8) continue;
        this.launchPad(pd);
        break;
      }
    }

    // molten metal throws you back out
    const ly = ARENA.lavaAt(this.pos.x, this.pos.z);
    if (this.pos.y < ly + 0.12 && this.state !== 'surf' && now - this.lavaT > 0.4) {
      this.lavaT = now;
      if (this.state === 'swing' || this.state === 'zip') GRAPPLE.drop();
      this.setState('air');
      v.y = 19; this.djumped = false; this.dashes = MOVE.dashCharges; this.grounded = false;
      GAME.hurt(14, null);
      FX.burst(this.pos, 40, 9, 5, 1.6, 0.15, 0.13, 0.8, 14, 1, 0.04);
      FX.smoke(this.pos, 6, 0.7, 2);
      SND.play('splash', null); SND.play('hurt', null);
      FX.screenFlash(1, 0.35, 0.02, 0.35, 2);
    }
    if (this.pos.y < -28) GAME.fellOut();

    // remember somewhere safe
    if (this.grounded && this.groundBox && this.groundBox.kind !== 'catch' && !this.groundBox.vx && ly === -Infinity) this.safePos.copy(this.pos);

    this.chest.set(this.pos.x, this.pos.y + this.height * 0.62, this.pos.z);
    this.eyePos.set(this.pos.x, this.pos.y + this.height - 0.18, this.pos.z);
    DEB.plough(this.pos, v);
    // slide into a loose shield to ride it
    if (this.state === 'slide') {
      this.ploughT -= dt;
      if (this.ploughT <= 0) {
        this.ploughT = 0.08;
        const s = DEB.nearest(this.pos, 1.4, SHIELD_FILTER);
        if (s) this.startSurf(s);
      }
    }
  },

  launchPad(pd) {
    const v = this.vel;
    v.y = pd.vy;
    if (pd.push) {
      const along = v.x * pd.dx + v.z * pd.dz;
      if (along < pd.push) { v.x += pd.dx * (pd.push - along); v.z += pd.dz * (pd.push - along); }
    }
    this.setState('air');
    this.grounded = false; this.djumped = false; this.dashes = MOVE.dashCharges; this.coyoteT = -9;
    this.railCD = TIME.real + 0.45; this.lastWallValid = false;
    pd.flash = 1;
    SND.play('pad', null);
    FX.ringPuff(pd.pos, 0.2, 2.2, 3, 8);
    FX.burst(this.pos, 22, 7, 0.2, 2, 2.8, 0.08, 0.5);
    LIGHTS.flash(this.pos, 0x44ddff, 50, 0.25, 10);
    VM.punch(0.5);
    FLOW.move('pad');
  },

  /* ---------- ground ---------- */
  groundJump() {
    const slide = this.state === 'slide';
    const v = this.vel;
    if (slide) {
      let hs = hLen(v);
      const add = MOVE.slideHopBoost * (hs < 33 ? 1 : 0.2);
      if (hs > 0.5) { const k = (hs + add) / hs; v.x *= k; v.z *= k; }
      v.y = MOVE.slideHopUp;
      SND.play('slidehop', null);
      FX.sparks(this.pos, 0, 0.5, 0, 22, 9);
      FX.ringPuff(this.pos, 3, 1.4, 0.3, 6);
      FLOW.move('slidehop');
      VM.punch(0.35);
    } else {
      v.y = MOVE.jump;
      SND.play('jump', null);
      FX.dust(this.pos, 0.5, 5);
      FLOW.move('jump');
    }
    if (this.groundBox && (this.groundBox.vx || this.groundBox.vz)) { v.x += this.groundBox.vx; v.z += this.groundBox.vz; }
    this.setState('air');
    this.grounded = false; this.coyoteT = -9; this.slamT = -9;
    VM.jump();
  },

  startSlide() {
    const v = this.vel;
    let hs = hLen(v);
    const dx = hs > 1 ? v.x / hs : this.fwd.x, dz = hs > 1 ? v.z / hs : this.fwd.z;
    const now = TIME.real;
    if (now - this.slideBoostT > MOVE.slideBoostCD && hs < MOVE.slideBoostCap) {
      hs += MOVE.slideBoost * clamp(1 - ((hs - MOVE.sprint) / (MOVE.slideBoostCap - MOVE.sprint)) * 0.6, 0.3, 1);
      this.slideBoostT = now;
    }
    v.x = dx * hs; v.z = dz * hs;
    this.setState('slide');
    SND.play('slide', null);
    FX.sparks(this.pos, -dx, 0.3, -dz, 16, 8);
    VM.punch(0.25);
    FLOW.move('slide');
  },

  stGround(dt) {
    const now = TIME.real, v = this.vel;
    if (Input.buffered('jump')) {
      Input.consume('jump');
      if (now - this.slamT < 0.2) this.bounce(); else this.groundJump();
      this.stAir(dt);
      return;
    }
    if (this.tryDash()) return;
    let hs = hLen(v);
    if ((Input.held.slide || Input.buffered('slide')) && hs > MOVE.slideMin) { Input.consume('slide'); this.startSlide(); this.stSlide(dt); return; }

    const max = MOVE.sprint * FLOW.speedMult();
    const grace = now - this.landT < MOVE.landGrace;
    if (this.hasInput) {
      if (hs <= max + 0.05) {
        const dx = this.wish.x * max - v.x, dz = this.wish.z * max - v.z;
        const l = Math.hypot(dx, dz);
        const step = Math.min(l, MOVE.groundAccel * dt);
        if (l > 1e-4) { v.x += (dx / l) * step; v.z += (dz / l) * step; }
      } else {
        // carrying momentum: steer freely, bleed it off only gradually
        const dot = (v.x * this.wish.x + v.z * this.wish.z) / hs;
        let ns = grace ? hs : Math.max(max, hs - MOVE.overDecel * dt);
        if (dot < -0.3) ns = Math.max(0, hs - 70 * dt);
        else steerToward(v, this.wish.x, this.wish.z, 4.5 * dt);
        const l = hLen(v) || 1;
        v.x *= ns / l; v.z *= ns / l;
      }
    } else if (!grace && hs > 0) {
      const ns = Math.max(0, hs - (hs > max ? MOVE.overDecel * 2 : MOVE.groundFriction) * dt);
      v.x *= ns / hs; v.z *= ns / hs;
    }
    if (this.tryMantle()) return;

    const n = this.groundN;
    v.y = -(v.x * n.x + v.z * n.z) / Math.max(0.5, n.y) - 1.5;
    const vx = v.x, vz = v.z;
    this.move(dt);
    this.stepUp(vx, vz);
    if (!this.grounded && !this.snapToGround(0.45)) {
      this.coyoteT = now;
      if (v.y < 0) v.y = 0;
      this.setState('air');
      return;
    }
    hs = hLen(v);
    if (hs > 4) {
      this.stepT -= dt * hs;
      if (this.stepT <= 0) { this.stepT = 3.6; SND.play('step', null, clamp(hs / 18, 0.4, 1)); VM.footfall(); }
    }
  },

  stSlide(dt) {
    const now = TIME.real, v = this.vel;
    if (Input.buffered('jump') && this.grounded) {
      Input.consume('jump');
      if (now - this.slamT < 0.2) this.bounce(); else this.groundJump();
      this.stAir(dt);
      return;
    }
    if (this.tryDash()) return;
    const n = this.groundN;
    v.x += MOVE.gravity * n.y * n.x * MOVE.slideSlope * dt;
    v.z += MOVE.gravity * n.y * n.z * MOVE.slideSlope * dt;
    let hs = hLen(v);
    if (n.y > 0.985 && hs > 0 && now - this.landT > MOVE.landGrace) {
      const ns = Math.max(0, hs - MOVE.slideFriction * dt);
      v.x *= ns / hs; v.z *= ns / hs; hs = ns;
    }
    if (this.hasInput && (v.x * this.wish.x + v.z * this.wish.z) > -0.2 * hs) steerToward(v, this.wish.x, this.wish.z, MOVE.slideSteer * dt);
    if (this.tryMantle()) return;
    v.y = -(v.x * n.x + v.z * n.z) / Math.max(0.5, n.y) - 2.5;
    const vx = v.x, vz = v.z;
    this.move(dt);
    this.stepUp(vx, vz);
    if (!this.grounded && !this.snapToGround(0.5)) {
      this.coyoteT = now;
      if (v.y < 0) v.y = Math.max(v.y, -3);
      this.setState('air');
      return;
    }
    hs = hLen(v);
    this.sparkT -= dt;
    if (this.sparkT <= 0 && hs > 8) {
      this.sparkT = 0.035;
      this._p.set(this.pos.x + this.fwd.x * 0.5, this.pos.y + 0.05, this.pos.z + this.fwd.z * 0.5);
      FX.sparks(this._p, -v.x / hs, 0.35, -v.z / hs, 3, 6 + hs * 0.18);
    }
    if ((!Input.held.slide && this.stateT > 0.22) || hs < 4.5) {
      if (this.setHeight(1.8)) { this.setState('ground'); this.landT = now - MOVE.landGrace * 0.5; }
      else if (hs < 4.5) { v.x = this.fwd.x * 4.5; v.z = this.fwd.z * 4.5; }
    }
  },

  /* ---------- air ---------- */
  airControl(dt, scale = 1) {
    if (!this.hasInput) return;
    const v = this.vel, w = this.wish;
    const hs = hLen(v);
    const cur = v.x * w.x + v.z * w.z;
    const add = MOVE.airWish - cur;
    if (add > 0) {
      const a = Math.min(add, MOVE.airAccel * dt * scale);
      v.x += w.x * a; v.z += w.z * a;
    }
    if (hs > 1) {
      const dot = (v.x * w.x + v.z * w.z) / (hLen(v) || 1);
      if (dot > -0.35) steerToward(v, w.x, w.z, MOVE.airTurnRate * dt * scale * clamp(dot + 0.35, 0, 1));
      else {
        const ns = Math.max(0, hs - MOVE.airBrake * dt * scale), l = hLen(v) || 1;
        v.x *= ns / l; v.z *= ns / l;
      }
    }
  },

  doubleJump() {
    const v = this.vel;
    this.djumped = true;
    v.y = Math.max(v.y, MOVE.doubleJump);
    if (this.hasInput) {
      let hs = hLen(v);
      if (hs < MOVE.sprint * 0.8) { v.x = this.wish.x * MOVE.sprint * 0.85; v.z = this.wish.z * MOVE.sprint * 0.85; }
      else steerToward(v, this.wish.x, this.wish.z, 1.35);
    }
    SND.play('djump', null);
    this._p.set(this.pos.x, this.pos.y + 0.1, this.pos.z);
    FX.ringPuff(this._p, 0.15, 1.9, 2.8, 6);
    FX.burst(this._p, 10, 4, 0.2, 1.8, 2.6, 0.06, 0.35);
    VM.jump();
    FLOW.move('doublejump');
  },

  airJump() {
    const now = TIME.real;
    if (now - this.coyoteT <= MOVE.coyote) { Input.consume('jump'); this.coyoteT = -9; this.groundJump(); return; }
    if (now - this.wallCoyoteT <= MOVE.coyote * 1.5) { Input.consume('jump'); this.wallKick(this.lastWallN); return; }
    if (now - this.wallT <= 0.09 && !(this.lastWallValid && this.wallN.dot(this.lastWallN) > 0.9 && now - this.wallRunEndT < 0.4)) {
      Input.consume('jump'); this.wallKick(this.wallN); return;
    }
    // about to land: keep the press buffered for the ground
    if (this.vel.y < -3 && this.heightAboveGround() < 0.7) return;
    if (!this.djumped) { Input.consume('jump'); this.doubleJump(); }
  },

  trySlam() {
    if (!Input.buffered('slide')) return false;
    if (this.heightAboveGround() <= MOVE.slamMinHeight) return false;
    Input.consume('slide');
    this.slamStartY = this.pos.y;
    this.setState('slam');
    this.vel.y = -MOVE.slamSpeed;
    SND.play('slamStart', null);
    FX.ringPuff(this.pos, 3.2, 1.5, 0.3, 5);
    VM.punch(0.4);
    return true;
  },

  stAir(dt) {
    const v = this.vel;
    if (Input.buffered('jump')) this.airJump();
    if (this.state !== 'air') return;
    if (this.tryDash()) return;
    if (this.trySlam()) return;
    this.airControl(dt);
    v.y -= MOVE.gravity * (ARENA.broken ? 0.45 : 1) * dt;
    if (this.tryMantle()) return;
    if (this.tryRail()) return;
    if (this.tryWallRun()) return;
    const vy = v.y, vx = v.x, vz = v.z;
    this.move(dt);
    if (!this.grounded) this.stepUp(vx, vz, true);
    if (this.grounded && v.y <= 1.5 + Math.max(0, this.groundBox ? this.groundBox.vy : 0)) this.onLand(Math.max(0, -vy));
  },

  onLand(impact) {
    const now = TIME.real;
    this.landT = now;
    this.djumped = false; this.dashes = MOVE.dashCharges; this.dashRegen = 0; this.lastWallValid = false;
    if (impact > 5) {
      VM.land(impact);
      SND.play('land', null, clamp(impact / 9, 0.5, 4));
    }
    if (impact > 15) {
      FX.dust(this.pos, impact * 0.09, 14);
      FX.shake(clamp((impact - 14) / 50, 0, 0.45));
    }
    if (impact > 30) { FX.decal(this.pos, 0, 1, 0, 2.2); DEB.impulse(this.pos, 4, 5); }
    const hs = hLen(this.vel);
    if ((Input.held.slide || Input.buffered('slide')) && hs > MOVE.slideMin * 0.8) {
      Input.consume('slide');
      this.state = 'ground';
      this.startSlide();
    } else this.setState('ground');
  },

  /* ---------- dash ---------- */
  tryDash() {
    if (!Input.buffered('dash') || this.dashes <= 0) return false;
    if (TIME.real - this.dashStartT < MOVE.dashTime * 0.9) return false;
    Input.consume('dash');
    const v = this.vel;
    const d = this.hasInput ? this.wish : this.fwd;
    const hs = hLen(v);
    this.dashStartT = TIME.real;
    this.dashes--;
    if (this.grounded) this.dashRegen = MOVE.dashGroundRegen;
    WEAP.perfectDodgeCheck();
    SND.play('dash', null);
    this._p.set(this.pos.x - d.x * 0.5, this.pos.y + 0.9, this.pos.z - d.z * 0.5);
    FX.burst(this._p, 16, 6, 0.2, 1.9, 2.8, 0.07, 0.35, 0, 4, 0.08);
    VM.dash(d);
    FLOW.move('dash');
    if (this.state === 'swing') {          // a dash on the rope pumps the swing
      const dir = this.hasInput ? d : this.look;
      v.x += dir.x * 12; v.y = v.y * 0.5 + dir.y * 10; v.z += dir.z * 12;
      return false;
    }
    if (this.state === 'zip') GRAPPLE.drop();
    if (this.state === 'rail') this.railCD = TIME.real + 0.3;
    if (this.state === 'wallrun') this.endWallRun();
    if (this.state === 'ride') this.bailRocket();
    const speed = Math.max(MOVE.dashSpeed, hs);
    this.dashExit = Math.max(hs, MOVE.dashExit);
    this.dashDir.set(d.x, 0, d.z);
    this.setState('dash');
    this.dashT = MOVE.dashTime;
    v.set(d.x * speed, 0, d.z * speed);
    return true;
  },

  stDash(dt) {
    const now = TIME.real, v = this.vel;
    if (Input.buffered('jump')) {
      if (this.grounded || now - this.coyoteT <= MOVE.coyote) { Input.consume('jump'); this.state = 'ground'; this.groundJump(); return; }
      this.state = 'air';
      this.airJump();
      if (!Input.buffered('jump')) return;      // wall kick or double jump took over
      this.state = 'dash';
    }
    if (Input.held.slide && this.grounded && this.stateT > 0.04) { Input.consume('slide'); this.state = 'ground'; this.startSlide(); return; }
    if (!this.grounded && this.trySlam()) return;
    if (this.tryDash()) return;
    if (this.tryMantle()) return;
    if (!this.grounded && this.stateT > 0.05) { if (this.tryRail()) return; if (this.tryWallRun()) return; }
    const was = this.grounded;
    v.y = was ? -(v.x * this.groundN.x + v.z * this.groundN.z) / Math.max(0.5, this.groundN.y) - 1.5 : 0;
    const vx = v.x, vz = v.z;
    this.move(dt);
    this.stepUp(vx, vz, !this.grounded);
    if (was && !this.grounded && !this.snapToGround(0.4)) { this.coyoteT = now; v.y = 0; }
    if (this.grounded) { this.djumped = false; }
    this.dashT -= dt;
    if (this.dashT <= 0) {
      const hs = hLen(v);
      if (hs > 0.5) { const k = Math.min(1, this.dashExit / hs); v.x *= k; v.z *= k; }
      if (this.grounded) { this.landT = now; this.setState('ground'); }
      else this.setState('air');
    }
  },

  /* ---------- walls ---------- */
  tryWallRun() {
    const now = TIME.real, v = this.vel;
    if (this.grounded || v.y > 8.5 || !Input.held.fwd || now - this.wallRunEndT < 0.12) return false;
    const hs = hLen(v);
    if (hs < MOVE.wallMinSpeed) return false;
    const reach = this.radius + 0.55;
    for (let i = 0; i < 4; i++) {
      const side = i & 1 ? -1 : 1, f = i < 2 ? 0 : 0.8;
      let dx = this.right.x * side + this.fwd.x * f, dz = this.right.z * side + this.fwd.z * f;
      const l = Math.hypot(dx, dz); dx /= l; dz /= l;
      const h = this._h;
      if (!W.raycast(this.pos.x, this.pos.y + 0.9, this.pos.z, dx, 0, dz, reach, h)) continue;
      if (Math.abs(h.ny) > 0.15 || !h.box.wallrun) continue;
      const nx = h.nx, nz = h.nz;
      if (this.lastWallValid && nx * this.lastWallN.x + nz * this.lastWallN.z > 0.9 &&
        Math.abs((h.px - this.lastWallP.x) * nx + (h.pz - this.lastWallP.z) * nz) < 0.6) continue;
      const into = v.x * nx + v.z * nz;
      const tx = v.x - nx * into, tz = v.z - nz * into;
      const tl = Math.hypot(tx, tz);
      if (tl < hs * 0.45 || into > 3.5) continue;
      if (this.heightAboveGround() < 0.7) return false;
      const speed = Math.max(hs, tl);
      v.x = (tx / tl) * speed; v.z = (tz / tl) * speed;
      v.y = clamp(v.y * 0.3 + 3.2, -0.5, 5.5);
      this.wallN.set(nx, 0, nz).normalize();
      this.lastWallP.set(h.px, h.py, h.pz);
      this.setState('wallrun');
      this.dashes = MOVE.dashCharges; this.djumped = false;
      SND.play('wallrun', null);
      this._p.set(h.px, this.pos.y + 0.2, h.pz);
      FX.sparks(this._p, nx, 0.3, nz, 14, 7);
      FLOW.move('wallrun');
      return true;
    }
    return false;
  },

  endWallRun() {
    const now = TIME.real;
    this.lastWallN.copy(this.wallN); this.lastWallValid = true;
    this.wallCoyoteT = now; this.wallRunEndT = now; this.wallT = -9;
    this.setState('air');
  },

  stWallRun(dt) {
    const v = this.vel, n = this.wallN;
    if (Input.buffered('jump')) { Input.consume('jump'); this.wallKick(n); this.stAir(dt); return; }
    if (this.tryDash()) return;
    const h = this._h;
    if (!W.raycast(this.pos.x, this.pos.y + 0.9, this.pos.z, -n.x, 0, -n.z, this.radius + 0.8, h) || Math.abs(h.ny) > 0.3) {
      this.endWallRun(); return;
    }
    n.set(h.nx, 0, h.nz).normalize();
    this.lastWallP.set(h.px, h.py, h.pz);
    if (Input.held.back || (!Input.held.fwd && this.stateT > 0.2) || Input.buffered('slide')) {
      v.x += n.x * 4; v.z += n.z * 4;
      this.endWallRun(); return;
    }
    const into = v.x * n.x + v.z * n.z;
    let tx = v.x - n.x * into, tz = v.z - n.z * into;
    let speed = Math.hypot(tx, tz);
    if (speed < 4) { this.endWallRun(); return; }
    tx /= speed; tz /= speed;
    if (speed < MOVE.wallMax) speed = Math.min(MOVE.wallMax, speed + MOVE.wallAccel * dt);
    const g = MOVE.wallGravity + Math.max(0, this.stateT - MOVE.wallTime) * 18;
    v.y = Math.max(-10, v.y - g * dt);
    v.x = tx * speed - n.x * 3; v.z = tz * speed - n.z * 3;
    if (this.tryMantle()) return;
    this.move(dt);
    v.x = tx * speed; v.z = tz * speed;
    if (this.grounded) { this.landT = TIME.real; this.djumped = false; this.setState('ground'); return; }
    this.stepT -= dt * speed;
    if (this.stepT <= 0) {
      this.stepT = 3.4;
      SND.play('step', null, 1);
      this._p.set(h.px, this.pos.y + 0.15, h.pz);
      FX.sparks(this._p, n.x - tx, 0.2, n.z - tz, 7, 6);
    }
    this.wallT = TIME.real;
  },

  wallKick(n) {
    const v = this.vel, now = TIME.real;
    const nx = n.x, nz = n.z;
    const hs = hLen(v);
    const into = v.x * nx + v.z * nz;
    let x = v.x - nx * into + nx * MOVE.wallKickOut, z = v.z - nz * into + nz * MOVE.wallKickOut;
    if (this.hasInput) {
      let wx = this.wish.x, wz = this.wish.z;
      const wi = wx * nx + wz * nz;
      if (wi < 0) { wx -= nx * wi; wz -= nz * wi; }
      x += wx * 4; z += wz * 4;
    }
    const l = Math.hypot(x, z) || 1;
    const want = Math.max(l, hs, 11);
    v.x = (x / l) * want; v.z = (z / l) * want;
    v.y = MOVE.wallKickUp;
    this.lastWallN.set(nx, 0, nz); this.lastWallValid = true;
    this.lastWallP.set(this.pos.x - nx * this.radius, this.pos.y, this.pos.z - nz * this.radius);
    this.wallRunEndT = now; this.wallCoyoteT = -9; this.wallT = -9; this.coyoteT = -9;
    this.dashes = MOVE.dashCharges; this.djumped = false;
    this.state = 'air'; this.stateT = 0;
    SND.play('wallkick', null);
    this._p.set(this.lastWallP.x, this.pos.y + 0.4, this.lastWallP.z);
    FX.sparks(this._p, nx, 0.2, nz, 24, 10);
    FX.shockwave(this._p, 1.4, 0.22, 1.6, 0.8, 0.2, false, 0.012);
    VM.kickOff(nx * this.right.x + nz * this.right.z);
    FLOW.move('wallkick');
  },

  /* ---------- mantle and vault ---------- */
  tryMantle() {
    const v = this.vel;
    const hs = hLen(v);
    if (!Input.held.fwd && hs < 7) return false;
    let dx = this.fwd.x, dz = this.fwd.z;
    if (hs > 4) { dx = v.x / hs; dz = v.z / hs; }
    if (dx * this.fwd.x + dz * this.fwd.z < 0.25 && !this.hasInput) return false;
    const reach = this.radius + 0.28 + Math.min(0.7, hs * 0.028);
    const h = this._h;
    const x = this.pos.x, y = this.pos.y, z = this.pos.z;
    if (!(W.raycast(x, y + 0.6, z, dx, 0, dz, reach, h) || W.raycast(x, y + 1.25, z, dx, 0, dz, reach, h) || W.raycast(x, y + 1.75, z, dx, 0, dz, reach, h))) return false;
    if (Math.abs(h.ny) > 0.4 || h.box.kind === 'roof') return false;
    const dist = h.t;
    const px = x + dx * (dist + 0.3), pz = z + dz * (dist + 0.3);
    const top = MOVE.mantleMax + 0.35;
    if (!W.raycast(px, y + top, pz, 0, -1, 0, top - 0.35, h) || h.ny < 0.7) return false;
    const rise = h.py - y;
    if (rise < 0.42 || rise > MOVE.mantleMax) return false;
    if (v.y > 7.5 && rise < 0.9) return false;
    const ly = h.py + 0.03;
    const tx = x + dx * (dist + 0.55), tz = z + dz * (dist + 0.55);
    if (!W.fits(tx, ly, tz, this.radius, 1.1) || !W.fits(x, ly, z, this.radius, 1.1)) return false;
    const m = this.mant;
    m.from.copy(this.pos); m.to.set(tx, ly, tz); m.t = 0; m.start = TIME.real;
    m.vault = rise < MOVE.vaultMax;
    m.dur = m.vault ? 0.1 + rise * 0.03 : 0.11 + rise * 0.055;
    m.speed = Math.max(hs, m.vault ? 10 : 8);
    m.dir.set(dx, 0, dz);
    if (this.state === 'swing' || this.state === 'zip') GRAPPLE.drop();
    this.setState('mantle');
    this.grounded = false;
    SND.play(m.vault ? 'vault' : 'mantle', null);
    this._p.set(px, ly, pz);
    FX.sparks(this._p, -dx, 0.8, -dz, 8, 4);
    VM.mantle(m.vault);
    FLOW.move(m.vault ? 'vault' : 'mantle');
    return true;
  },

  stMantle(dt) {
    const m = this.mant;
    m.t += dt / m.dur;
    const k = Math.min(1, m.t);
    const up = 1 - Math.pow(1 - Math.min(1, k * 1.4), 2);
    const fw = Math.pow(k, 1.5);
    this.pos.set(lerp(m.from.x, m.to.x, fw), lerp(m.from.y, m.to.y, up) + Math.sin(k * PI) * 0.08, lerp(m.from.z, m.to.z, fw));
    this.vel.set(m.dir.x * m.speed, 0, m.dir.z * m.speed);
    if (k >= 1) {
      this.pos.copy(m.to);
      this.vel.y = m.vault ? 3 : 0.5;
      this.coyoteT = TIME.real; this.djumped = false; this.dashes = MOVE.dashCharges; this.lastWallValid = false;
      this.landT = TIME.real;
      this.setState('air');
      /* anything pressed during the climb fires the moment it ends */
      for (const key of MANTLE_CARRY) if (Input.pressT[key] >= m.start - MOVE.buffer) Input.pressT[key] = TIME.real;
    }
  },

  /* ---------- magnetic grind rails ---------- */
  railPoint(rail, s, outPos, outTan) {
    const cum = rail.cum;
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const a = rail.pts[lo], b = rail.pts[hi];
    const seg = cum[hi] - cum[lo] || 1;
    outPos.lerpVectors(a, b, clamp((s - cum[lo]) / seg, 0, 1));
    outTan.subVectors(b, a).normalize();
  },

  tryRail() {
    if (TIME.real < this.railCD || this.vel.y > 6 || ARENA.broken) return false;
    const fx = this.pos.x, fy = this.pos.y + 0.1, fz = this.pos.z;
    const rails = ARENA.rails;
    const snap = MOVE.railSnap * MOVE.railSnap;
    for (let r = 0; r < rails.length; r++) {
      const rail = rails[r], bb = rail.bb;
      if (fx < bb.min.x || fx > bb.max.x || fy < bb.min.y || fy > bb.max.y || fz < bb.min.z || fz > bb.max.z) continue;
      let best = snap, bs = -1;
      const pts = rail.pts;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z;
        const l2 = ex * ex + ey * ey + ez * ez || 1;
        const t = clamp(((fx - a.x) * ex + (fy - a.y) * ey + (fz - a.z) * ez) / l2, 0, 1);
        const dx = a.x + ex * t - fx, dy = a.y + ey * t - fy, dz = a.z + ez * t - fz;
        const d = dx * dx + dy * dy + dz * dz;
        if (d < best) { best = d; bs = rail.cum[i] + t * Math.sqrt(l2); }
      }
      if (bs < 0) continue;
      this.startRail(rail, bs);
      return true;
    }
    return false;
  },

  startRail(rail, s) {
    this.railPoint(rail, s, this._v, this._t);
    const v = this.vel, t = this._t;
    let d = v.x * t.x + v.y * t.y + v.z * t.z;
    const hs = hLen(v);
    const along = Math.abs(d);
    if (along < 4) d = this.look.dot(t);
    this.railSign = d >= 0 ? 1 : -1;
    this.railSpeed = Math.max(along, hs * 0.92, MOVE.railMin);
    this.rail = rail; this.railS = s;
    if (this.state === 'swing' || this.state === 'zip') GRAPPLE.drop();
    this.setState('rail');
    this.dashes = MOVE.dashCharges; this.djumped = false; this.lastWallValid = false;
    this.pos.set(this._v.x, this._v.y + 0.12, this._v.z);
    SND.play('railOn', null);
    FX.sparks(this.pos, 0, 1, 0, 18, 9);
    VM.punch(0.2);
    FLOW.move('rail');
  },

  leaveRail(up) {
    this.railCD = TIME.real + 0.3;
    this.vel.y += up;
    this.setState('air');
  },

  stRail(dt) {
    const v = this.vel, t = this._t;
    this.railPoint(this.rail, this.railS, this._v, t);
    if (Input.buffered('jump')) {
      Input.consume('jump');
      v.set(t.x * this.railSign * this.railSpeed, Math.max(0, t.y * this.railSign * this.railSpeed) + MOVE.railJump, t.z * this.railSign * this.railSpeed);
      if (this.hasInput) { v.x += this.wish.x * 5; v.z += this.wish.z * 5; }
      this.railCD = TIME.real + 0.28;
      this.setState('air');
      SND.play('railLeap', null);
      FX.sparks(this.pos, 0, 1, 0, 24, 10);
      VM.jump();
      FLOW.move('railleap');
      return;
    }
    if (this.tryDash()) return;
    if (Input.buffered('slide')) { Input.consume('slide'); this.leaveRail(0); return; }
    const sg = this.railSign;
    if (this.railSpeed < MOVE.railMax) this.railSpeed = Math.min(MOVE.railMax, this.railSpeed + MOVE.railAccel * dt);
    this.railSpeed = Math.max(12, this.railSpeed - t.y * sg * MOVE.gravity * 0.55 * dt);
    this.railS += this.railSpeed * sg * dt;
    const len = this.rail.len;
    if (this.rail.closed) this.railS = ((this.railS % len) + len) % len;
    else if (this.railS <= 0 || this.railS >= len) {
      v.set(t.x * sg * this.railSpeed, t.y * sg * this.railSpeed, t.z * sg * this.railSpeed);
      this.leaveRail(5);
      return;
    }
    this.railPoint(this.rail, this.railS, this._v, t);
    const nx = this._v.x, ny = this._v.y + 0.12, nz = this._v.z;
    v.set(t.x * sg * this.railSpeed, t.y * sg * this.railSpeed, t.z * sg * this.railSpeed);
    if (!W.fits(nx, ny + 0.1, nz, this.radius * 0.7, 1.3)) { this.leaveRail(2); return; }
    this.pos.set(nx, ny, nz);
    this.grounded = false;
    this.sparkT -= dt;
    if (this.sparkT <= 0) { this.sparkT = 0.03; FX.sparks(this.pos, -t.x * sg, 0.4, -t.z * sg, 3, 8, 3.4, 2.4, 1.4); }
  },

  /* ---------- meteor slam ---------- */
  stSlam(dt) {
    const v = this.vel;
    if (this.tryDash()) return;
    if (this.tryRail()) return;
    this.airControl(dt, 0.35);
    v.y = -MOVE.slamSpeed;
    this.move(dt);
    FX.add.spawn(this.pos.x + rand(-0.4, 0.4), this.pos.y + 1.6, this.pos.z + rand(-0.4, 0.4), 0, 18, 0, 3.2, 1.3, 0.25, 0.08, 0.2, 0, 0, 0.06);
    let onBot = false;
    for (let i = 0; i < BOTS.list.length; i++) {
      const b = BOTS.list[i];
      const dx = b.center.x - this.pos.x, dz = b.center.z - this.pos.z, dy = this.pos.y - b.center.y;
      if (dx * dx + dz * dz < (b.def.radius + 0.8) ** 2 && dy > -0.5 && dy < b.def.height * 0.8) { onBot = true; break; }
    }
    if (this.grounded || onBot) this.slamImpact(onBot);
  },

  slamImpact(onBot) {
    const now = TIME.real;
    const fall = Math.max(0, this.slamStartY - this.pos.y);
    const radius = 3.5 + Math.min(fall, 40) * 0.38;
    this.slamFall = fall;
    this.slamT = now; this.landT = now; this.djumped = false; this.dashes = MOVE.dashCharges; this.lastWallValid = false;
    this.vel.y = 0;
    this.setState(onBot ? 'air' : 'ground');
    WEAP.slamWave(this.pos, radius, fall);
    VM.land(20 + fall);
    FX.shake(0.35 + Math.min(0.45, fall / 60), 0, -1, 0);
    FX.hitstop(0.045);
    FLOW.move('slam');
    const pressed = Input.pressT.jump;
    if ((pressed > 0 && now - pressed < 0.25) || onBot && Input.held.jump) { Input.consume('jump'); this.bounce(); }
    else if (onBot) { this.vel.y = 9; }
  },

  bounce() {
    const v = this.vel;
    v.y = MOVE.bounceBase + Math.sqrt(Math.min(60, this.slamFall)) * MOVE.bounceScale;
    if (this.hasInput && hLen(v) < MOVE.sprint) { v.x = this.wish.x * MOVE.sprint; v.z = this.wish.z * MOVE.sprint; }
    this.setState('air');
    this.grounded = false; this.slamT = -9; this.djumped = false; this.coyoteT = -9;
    SND.play('bounce', null);
    FX.ringPuff(this.pos, 3.4, 1.7, 0.35, 11);
    FX.burst(this.pos, 30, 12, 3.6, 1.8, 0.4, 0.1, 0.6, 10, 2);
    VM.jump(); VM.punch(0.6);
    FLOW.move('bounce');
  },

  /* ---------- shield surf ---------- */
  startSurf(piece) {
    if (this.state === 'surf' || !piece.alive) return;
    if (this.state === 'swing' || this.state === 'zip') GRAPPLE.drop();
    DEB.control(piece, 'surf');
    this.surf = piece;
    const v = this.vel;
    let hs = hLen(v);
    if (hs < 17) { const dx = hs > 1 ? v.x / hs : this.fwd.x, dz = hs > 1 ? v.z / hs : this.fwd.z; v.x = dx * 17; v.z = dz * 17; }
    this.state = 'surf'; this.stateT = 0; this.height = 1.8;
    this.pos.y += 0.15;
    SND.play('surf', null);
    FX.sparks(this.pos, 0, 1, 0, 24, 9);
    FLOW.move('surf');
    HUD.toast('SHIELD SURF');
  },
  dropSurf() {
    const p = this.surf;
    if (!p) return;
    this.surf = null;
    this._v.copy(this.vel).multiplyScalar(0.7); this._v.y = 1;
    DEB.release(p, this._v);
    p.ang.set(rand(-4, 4), rand(-4, 4), rand(-4, 4));
  },
  /* the shield rides up over bridges and ledges rather than stopping against them */
  surfHop(vx, vz) {
    const c = this.contact, b = c.wallBox;
    if (!c.wall || !b || b.rot || vx * c.wx + vz * c.wz > -2) return;
    const top = b.cy + b.hy, rise = top - this.pos.y;
    if (rise <= 0.02 || rise > 1.7) return;
    const nx = this.pos.x - c.wx * 0.3, nz = this.pos.z - c.wz * 0.3;
    if (!W.fits(nx, top + 0.04, nz, this.radius, this.height)) return;
    this.pos.set(nx, top + 0.04, nz);
    this.vel.x = vx; this.vel.z = vz;
    this.vel.y = Math.max(this.vel.y, 4.5);
    this.grounded = false;
    FX.sparks(this.pos, 0, 1, 0, 18, 8);
    SND.play('slidehop', null);
  },
  stSurf(dt) {
    const v = this.vel;
    if (!this.surf || !this.surf.alive) { this.surf = null; this.setState('air'); return; }
    if (Input.buffered('jump')) {
      Input.consume('jump');
      v.y = MOVE.jump + 3;
      this.setState('air');            // drops the shield
      this.djumped = false; this.grounded = false;
      SND.play('slidehop', null);
      FX.sparks(this.pos, 0, 1, 0, 30, 10);
      VM.jump();
      FLOW.move('surfleap');
      return;
    }
    if (this.tryDash()) return;
    let hs = hLen(v);
    if (this.hasInput) {
      if (v.x * this.wish.x + v.z * this.wish.z > -0.3 * hs) steerToward(v, this.wish.x, this.wish.z, 2.1 * dt);
      else { const ns = Math.max(0, hs - 12 * dt); v.x *= ns / (hs || 1); v.z *= ns / (hs || 1); }
    }
    const ly = ARENA.lavaAt(this.pos.x, this.pos.z);
    const overLava = this.pos.y < ly + 0.6;
    v.y -= MOVE.gravity * dt;
    const vx = v.x, vz = v.z;
    this.move(dt);
    this.surfHop(vx, vz);
    hs = hLen(v);
    let ns = hs;
    if (overLava) {
      if (this.pos.y < ly + 0.16) { this.pos.y = ly + 0.16; v.y = 0; this.grounded = true; }
      if (hs < MOVE.surfMax) ns = Math.min(MOVE.surfMax, hs + MOVE.surfBoost * dt);
      this.sparkT -= dt;
      if (this.sparkT <= 0) {
        this.sparkT = 0.025;
        this._p.set(this.pos.x - v.x * 0.03, ly + 0.1, this.pos.z - v.z * 0.03);
        FX.burst(this._p, 4, 5, 5, 1.7, 0.18, 0.12, 0.5, 14, 1, 0.04);
      }
    } else if (this.grounded) {
      ns = Math.max(0, hs - 3.2 * dt);
      this.sparkT -= dt;
      if (this.sparkT <= 0) { this.sparkT = 0.04; FX.sparks(this.pos, -v.x / (hs || 1), 0.4, -v.z / (hs || 1), 4, 9); }
    }
    if (hs > 0.1) { v.x *= ns / hs; v.z *= ns / hs; }
    // seat the shield under the boots
    const p = this.surf;
    const yaw = Math.atan2(v.x, v.z);
    p.q.setFromAxisAngle(UP, yaw);
    SURF_TILT.setFromAxisAngle(SURF_X, H);
    p.q.multiply(SURF_TILT);
    p.pos.set(this.pos.x, this.pos.y - 0.06, this.pos.z);
    DEB.write(p);
    if (hs < 5 && this.grounded && !overLava) this.setState('ground');
  },

  /* ---------- rocket ride ---------- */
  startRide(rocket) {
    this.ride = rocket;
    rocket.ridden = true; rocket.life = Math.max(rocket.life, 6);
    this.setState('ride');
    this.djumped = false; this.dashes = MOVE.dashCharges;
    SND.play('ride', null);
    FLOW.move('rocketride');
    HUD.toast('ROCKET RIDE  -  steer with the mouse, SPACE to bail');
  },
  bailRocket() {
    const r = this.ride;
    if (!r) return;
    this.ride = null;
    r.ridden = false; r.owner = 'player';
    const v = this.vel;
    v.copy(r.vel).multiplyScalar(0.9);
    v.y = Math.max(v.y, 0) + 10;
    if (this.hasInput) { v.x += this.wish.x * 5; v.z += this.wish.z * 5; }
    this.state = 'air'; this.stateT = 0;
    this.djumped = false; this.dashes = MOVE.dashCharges;
    SND.play('fling', null);
    FLOW.move('rocketbail');
  },
  stRide(dt) {
    const r = this.ride;
    if (!r || !r.alive) { this.ride = null; this.setState('air'); return; }
    if (Input.buffered('jump') || Input.buffered('grapple')) { Input.consume('jump'); Input.consume('grapple'); this.bailRocket(); return; }
    if (this.tryDash()) return;
    const x = r.pos.x, y = r.pos.y + 0.1, z = r.pos.z;
    if (!W.fits(x, y, z, this.radius * 0.8, 1.2)) { this.bailRocket(); return; }
    this.pos.set(x, y, z);
    this.vel.copy(r.vel);
    this.grounded = false;
  },
};
const SHIELD_FILTER = (p) => p.shape === SH.shield;
const SURF_TILT = new Quaternion(), SURF_X = new Vector3(1, 0, 0);

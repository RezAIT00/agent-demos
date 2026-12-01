// ---------------------------------------------------------------- the pilgrim: walking, flying, photographing
const BODY = { r: 0.34, h: 1.76, eye: 1.66, step: 0.52, walk: 4.3, run: 8.6, jump: 5.4, gravity: 16.5 };
const SPAWN = { pos: [0, 0.02, 534.5], yaw: 0, pitch: 0.075 };

class Physics {
  constructor(W) { this.W = W; this._cands = new Set(); }
  candidates(x, z) {
    const set = this._cands; set.clear();
    for (const [dx, dz] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) for (const c of this.W.near(x + dx, z + dz)) set.add(c);
    for (const c of this.W.dynamicColliders) set.add(c);
    return set;
  }
  groundSurface(x, z) {
    for (const [ax, az, bx, bz, hw] of this.W.pavingSegs) {
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1);
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < hw) return 'stone';
    }
    return 'gravel';
  }
  // highest walkable surface under (x, z) that can be reached from feet height
  support(x, z, feet, reach = BODY.step) {
    const R = BODY.r, limit = feet + reach;
    let best = -Infinity, surf = null, spiral = null, su = 0, col = null;
    if (limit >= 0 && this.W.onPlateau(x, z)) { best = 0; surf = 'ground'; }
    for (const c of this.candidates(x, z)) {
      if (!c.on) continue;
      if (c.t === 0 || c.t === 2) {
        const dx = x - c.x, dz = z - c.z;
        const lx = c.c * dx - c.s * dz, lz = c.s * dx + c.c * dz;
        if (c.t === 0) {
          if (Math.abs(lx) > c.hx + R * 0.45 || Math.abs(lz) > c.hz + R * 0.45) continue;
          if (c.y1 <= limit && c.y1 > best) { best = c.y1; surf = c.surf; spiral = null; col = c; }
        } else {
          if (Math.abs(lx) > c.hx + R * 0.3 || Math.abs(lz) > c.hz + 0.12) continue;
          const top = lerp(c.yA, c.yB, sat((lz + c.hz) / (2 * c.hz)));
          if (top <= limit && top >= best - 0.001) { best = top; surf = c.surf; spiral = null; col = c; }
        }
      } else if (c.t === 1) {
        if (Math.hypot(x - c.x, z - c.z) > c.r + R * 0.25) continue;
        if (c.y1 <= limit && c.y1 > best) { best = c.y1; surf = c.surf; spiral = null; col = c; }
      } else if (c.t === 3) {
        const dx = x - c.x, dz = z - c.z, r = Math.hypot(dx, dz);
        const a = Math.atan2(dz, dx);
        const turns = (c.y1 - c.y0) / c.pitch;
        const base = mod((a - c.a0) * c.dir, TAU) / TAU;
        for (let k = -1; k <= turns + 1; k++) {
          let y = c.y0 + (base + k) * c.pitch;
          if (y < c.y0 - 0.5 || y > c.y1 + 0.45) continue;
          y = clamp(y, c.y0, c.y1);
          const u = (y - c.y0) / (c.y1 - c.y0);
          const r0 = c.r0f ? c.r0f(u) : c.r0, r1 = c.r1f ? c.r1f(u) : c.r1;
          if (r < r0 - 0.12 || r > r1 + 0.12) continue;
          if (y + 0.06 <= limit && y + 0.06 > best) { best = y + 0.06; surf = c.surf; spiral = c; su = u; col = c; }
        }
      }
    }
    if (surf === 'ground') surf = this.groundSurface(x, z);
    return { y: best, surf, spiral, u: su, col };
  }
  // push the body out of anything solid that rises above a step
  resolve(p) {
    const R = BODY.r;
    const lo = p.y + BODY.step + 0.001, hi = p.y + BODY.h;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const c of this.candidates(p.x, p.z)) {
        if (!c.on || c.t === 3) continue;
        if (c.y0 >= hi) continue;
        if (c.t === 0 || c.t === 2) {
          const dx = p.x - c.x, dz = p.z - c.z;
          let lx = c.c * dx - c.s * dz, lz = c.s * dx + c.c * dz;
          if (Math.abs(lx) >= c.hx + R || Math.abs(lz) >= c.hz + R) continue;
          let top = c.y1;
          if (c.t === 2) top = lerp(c.yA, c.yB, sat((lz + c.hz) / (2 * c.hz)));
          if (top <= lo) continue;
          const qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
          const ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
          if (d > 1e-6) {
            if (d >= R) continue;
            lx = qx + (ex / d) * R; lz = qz + (ez / d) * R;
          } else {
            const px = c.hx + R - Math.abs(lx), pz = c.hz + R - Math.abs(lz);
            if (px < pz) lx += (lx < 0 ? -1 : 1) * px; else lz += (lz < 0 ? -1 : 1) * pz;
          }
          p.x = c.x + c.c * lx + c.s * lz;
          p.z = c.z - c.s * lx + c.c * lz;
          moved = true;
        } else if (c.t === 1) {
          if (c.y1 <= lo) continue;
          const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
          if (d >= c.r + R) continue;
          const k = (c.r + R) / (d || 1e-4);
          p.x = c.x + (d ? dx : 1) * k; p.z = c.z + dz * k;
          moved = true;
        }
      }
      if (!moved) break;
    }
  }
  ceiling(x, z, fromHead, toHead) {
    for (const c of this.candidates(x, z)) {
      if (!c.on || c.t === 3) continue;
      if (c.y0 < fromHead - 0.05 || c.y0 > toHead) continue;
      if (c.t === 1) { if (Math.hypot(x - c.x, z - c.z) < c.r) return c.y0; continue; }
      const dx = x - c.x, dz = z - c.z;
      if (Math.abs(c.c * dx - c.s * dz) < c.hx && Math.abs(c.s * dx + c.c * dz) < c.hz) return c.y0;
    }
    return null;
  }
}

class Player {
  constructor(W, canvas) {
    this.W = W; this.canvas = canvas;
    this.physics = new Physics(W);
    this.pos = V3(...SPAWN.pos); this.vel = V3(); this.yaw = SPAWN.yaw; this.pitch = SPAWN.pitch;
    this.mode = 'walk';
    this.onGround = true;
    this.surface = 'stone';
    this.keys = new Set();
    this.headBob = true;
    this.bobPhase = 0; this.bobAmt = 0; this.eyeY = this.pos.y + BODY.eye;
    this.flySpeed = 16;
    this.fov = 70;
    this.sensitivity = 0.0021;
    this.safe = [this.pos.clone()]; this.safeTimer = 0;
    this.photo = { pos: V3(), yaw: 0, pitch: 0, roll: 0, fov: 55, focus: 12, aperture: 0.0, autofocus: true };
    this.enabled = false;
    this.onStep = null; this.onLand = null; this.onRespawn = null;
    this.travelled = 0;
    this.bind();
  }
  bind() {
    let dragging = false;
    const look = (dx, dy) => {
      if (!this.enabled) return;
      const cam = this.mode === 'photo' ? this.photo : this;
      cam.yaw -= dx * this.sensitivity;
      cam.pitch = clamp(cam.pitch - dy * this.sensitivity, -1.52, 1.52);
    };
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvas || dragging) look(e.movementX, e.movementY);
    });
    this.canvas.addEventListener('mousedown', (e) => { if (e.button === 2 || this.mode === 'photo') dragging = true; });
    window.addEventListener('mouseup', () => { dragging = false; });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('wheel', (e) => {
      if (!this.enabled || (this.mode !== 'fly' && this.mode !== 'photo') || e.target !== this.canvas) return;
      this.flySpeed = clamp(this.flySpeed * (e.deltaY > 0 ? 0.85 : 1.18), 1.5, 160);
      if (this.onSpeed) this.onSpeed(this.flySpeed);
    }, { passive: true });
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') && !['Escape', 'KeyP', 'KeyH'].includes(e.code)) return;
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code) && this.enabled) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }
  teleport(x, y, z, yaw, pitch) {
    this.pos.set(x, y, z); this.vel.set(0, 0, 0);
    if (yaw !== undefined) this.yaw = yaw;
    if (pitch !== undefined) this.pitch = pitch;
    this.eyeY = y + BODY.eye;
    this.onGround = false;
    this.safe = [this.pos.clone()];
  }
  setMode(m) {
    if (m === this.mode) return;
    if (m === 'photo') {
      const p = this.photo;
      p.pos.copy(this.eyePosition()); p.yaw = this.yaw; p.pitch = this.pitch; p.roll = 0; p.fov = 55;
      this.prevMode = this.mode;
    }
    if (m === 'walk') this.vel.set(0, 0, 0);
    if (m === 'fly' && this.mode === 'walk') { this.pos.y += 0.4; this.vel.set(0, 0, 0); }
    this.mode = m;
    this.keys.clear();
  }
  eyePosition() { return V3(this.pos.x, this.eyeY, this.pos.z); }
  axis(a, b) { return (this.keys.has(a) ? 1 : 0) - (this.keys.has(b) ? 1 : 0); }
  moveInput() {
    const f = clamp(this.axis('KeyW', 'KeyS') + this.axis('ArrowUp', 'ArrowDown'), -1, 1);
    const s = clamp(this.axis('KeyD', 'KeyA'), -1, 1);
    // arrow keys left and right turn, for those without a mouse
    return { f, s, turn: this.axis('ArrowLeft', 'ArrowRight') };
  }
  update(dt) {
    if (!this.enabled) return;
    const m = this.moveInput();
    const cam = this.mode === 'photo' ? this.photo : this;
    cam.yaw += m.turn * dt * 1.9;
    if (this.mode === 'walk') this.walk(dt, m);
    else this.fly(dt, m, cam);
  }
  fly(dt, m, cam) {
    const run = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const sp = (this.mode === 'photo' ? Math.min(this.flySpeed, 14) : this.flySpeed) * (run ? 3 : 1);
    const cp = Math.cos(cam.pitch);
    const fwd = V3(-Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), -Math.cos(cam.yaw) * cp);
    const right = V3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
    const up = this.axis('Space', 'KeyC') + this.axis('KeyR', 'KeyF') * 0;
    const want = V3().addScaledVector(fwd, m.f).addScaledVector(right, m.s);
    want.y += up;
    if (want.lengthSq() > 1) want.normalize();
    want.multiplyScalar(sp);
    this.vel.lerp(want, 1 - Math.exp(-dt * 9));
    const target = this.mode === 'photo' ? this.photo.pos : this.pos;
    target.addScaledVector(this.vel, dt);
    if (this.mode === 'photo') {
      if (this.keys.has('KeyZ')) this.photo.roll += dt * 0.6;
      if (this.keys.has('KeyX')) this.photo.roll -= dt * 0.6;
    } else this.eyeY = this.pos.y + BODY.eye;
  }
  walk(dt, m) {
    const run = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const speed = run ? BODY.run : BODY.walk;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let wx = fx * m.f + rx * m.s, wz = fz * m.f + rz * m.s;
    const l = Math.hypot(wx, wz);
    if (l > 1) { wx /= l; wz /= l; }
    const accel = this.onGround ? 14 : 3;
    const k = 1 - Math.exp(-dt * accel);
    this.vel.x += (wx * speed - this.vel.x) * k;
    this.vel.z += (wz * speed - this.vel.z) * k;
    if (this.keys.has('Space') && this.onGround) { this.vel.y = BODY.jump; this.onGround = false; this.keys.delete('Space'); }
    const steps = Math.max(1, Math.ceil(dt / (1 / 100)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) this.stepPhysics(h);
    // footsteps and head bob follow the ground covered
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && hs > 0.6) {
      const stride = run ? 1.65 : 1.18;
      const before = this.bobPhase;
      this.bobPhase += (hs * dt / stride) * PI;
      if (Math.floor(before / PI) !== Math.floor(this.bobPhase / PI) && this.onStep) this.onStep(this.surface, run);
      this.bobAmt += (1 - this.bobAmt) * (1 - Math.exp(-dt * 8));
    } else this.bobAmt *= Math.exp(-dt * 7);
    // the eye glides over stair treads instead of jolting
    const goal = this.pos.y + BODY.eye;
    this.eyeY += (goal - this.eyeY) * (1 - Math.exp(-dt * (this.onGround ? 17 : 60)));
    if (Math.abs(goal - this.eyeY) > 0.65) this.eyeY = goal - Math.sign(goal - this.eyeY) * 0.65;
  }
  stepPhysics(dt) {
    const P = this.physics, p = this.pos;
    const ox = p.x, oz = p.z;
    p.x += this.vel.x * dt; p.z += this.vel.z * dt;
    P.resolve(p);
    // stay on the winding stairs unless at their ends
    const sp = this.onSpiral;
    if (sp && sp.col.rail && p.y > sp.col.y0 + 1.1 && p.y < sp.col.y1 - 0.9) {
      const c = sp.col, dx = p.x - c.x, dz = p.z - c.z, r = Math.hypot(dx, dz);
      const r0 = (c.r0f ? c.r0f(sp.u) : c.r0) + BODY.r * 0.7, r1 = (c.r1f ? c.r1f(sp.u) : c.r1) - BODY.r * 0.75;
      const cr = clamp(r, r0, r1);
      if (cr !== r && r > 1e-4) { p.x = c.x + (dx / r) * cr; p.z = c.z + (dz / r) * cr; }
    }
    this.travelled += Math.hypot(p.x - ox, p.z - oz);
    this.vel.y -= BODY.gravity * dt;
    let ny = p.y + this.vel.y * dt;
    if (this.vel.y > 0) {
      const c = P.ceiling(p.x, p.z, p.y + BODY.h, ny + BODY.h);
      if (c !== null) { ny = Math.min(ny, c - BODY.h); this.vel.y = 0; }
    }
    const s = P.support(p.x, p.z, p.y, this.onGround ? BODY.step : Math.max(0.15, -this.vel.y * dt + 0.12));
    if (this.vel.y <= 0 && (ny <= s.y || (this.onGround && s.y > p.y - BODY.step * 1.05))) {
      const fall = -this.vel.y;
      if (!this.onGround && fall > 5 && this.onLand) this.onLand(s.surf, fall);
      ny = s.y; this.vel.y = 0; this.onGround = true; this.surface = s.surf || this.surface;
      this.onSpiral = s.spiral ? { col: s.spiral, u: s.u } : null;
    } else { this.onGround = false; if (ny < p.y - 1.2) this.onSpiral = null; }
    p.y = ny;
    if (this.onGround) {
      this.safeTimer += dt;
      if (this.safeTimer > 0.4) { this.safeTimer = 0; this.safe.push(p.clone()); if (this.safe.length > 6) this.safe.shift(); }
    }
    // the clouds take whoever steps off; the road gives them back
    const floorLimit = Math.min(-38, this.safe[0].y - 30);
    if (p.y < floorLimit) {
      const back = this.safe[0];
      p.copy(back); this.vel.set(0, 0, 0); this.onGround = false; this.eyeY = p.y + BODY.eye;
      if (this.onRespawn) this.onRespawn();
    }
  }
  applyCamera(camera) {
    if (this.mode === 'photo') {
      const p = this.photo;
      camera.position.copy(p.pos);
      camera.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ');
      camera.fov = p.fov;
    } else {
      const bob = this.mode === 'walk' && this.headBob ? this.bobAmt : 0;
      const run = this.keys.has('ShiftLeft') ? 1.35 : 1;
      const bx = Math.sin(this.bobPhase) * 0.028 * bob * run, by = (Math.abs(Math.sin(this.bobPhase)) - 0.5) * 0.058 * bob * run;
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      camera.position.set(this.pos.x + rx * bx, this.eyeY + by, this.pos.z + rz * bx);
      camera.rotation.set(this.pitch, this.yaw, Math.sin(this.bobPhase) * 0.0022 * bob, 'YXZ');
      camera.fov = this.fov;
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}

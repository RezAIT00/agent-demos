/* ============================ THE GRAPPLE ============================
   The rope only ever constrains distance. Gravity and the player's own
   speed draw the arc.                                                  */
function newTarget() {
  return { type: null, point: new Vector3(), normal: new Vector3(), box: null, local: new Vector3(), bot: null, part: null, ref: null, joint: -1, dist: 0 };
}
function copyTarget(to, from) {
  to.type = from.type; to.point.copy(from.point); to.normal.copy(from.normal); to.box = from.box; to.local.copy(from.local);
  to.bot = from.bot; to.part = from.part; to.ref = from.ref; to.joint = from.joint; to.dist = from.dist;
}

const GRAPPLE = {
  state: 'idle', mode: null,
  target: newTarget(), marker: newTarget(), hasMarker: false,
  anchor: new Vector3(), anchorVel: new Vector3(), tip: new Vector3(), wrist: new Vector3(), from: new Vector3(),
  len: 0, maxLen: 99, t: 0, dur: 0.1, pressT: -9, tension: 0, zipStart: 0, bestD: 0, stuck: 0, startDir: new Vector3(), scanT: 0, attachT: -9,
  cand: [], candN: 0,
  _h: newHit(), _v: new Vector3(), _v2: new Vector3(), _d: new Vector3(), _n: new Vector3(), _w: new Vector3(),
  cable: null, SEG: 36,

  init() {
    for (let i = 0; i < 96; i++) this.cand.push({ score: 0, t: newTarget(), los: true });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.SEG * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const uv = new Float32Array(this.SEG * 2 * 2);
    const idx = [];
    for (let i = 0; i < this.SEG; i++) {
      uv[i * 4] = i / (this.SEG - 1); uv[i * 4 + 1] = -1; uv[i * 4 + 2] = i / (this.SEG - 1); uv[i * 4 + 3] = 1;
      if (i < this.SEG - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.cable = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uTension: { value: 0 }, uGlow: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform float uTime; uniform float uTension; uniform float uGlow; varying vec2 vUv;
        void main(){
          float x = 1.0 - abs(vUv.y);
          float core = smoothstep(0.35, 0.75, x);
          float pulse = 0.75 + 0.25*sin(vUv.x*70.0 - uTime*38.0);
          vec3 c = vec3(0.1,1.5,2.3)*x*x*uGlow*pulse + vec3(1.7,2.7,3.0)*core*(0.75+uTension*0.6);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    this.cable.frustumCulled = false;
    this.cable.renderOrder = 15;
    this.cable.visible = false;
    scene.add(this.cable);
  },

  reset() {
    this.state = 'idle'; this.mode = null; this.hasMarker = false; this.tension = 0;
    if (this.target.bot) this.target.bot.carried = false;
    this.target.bot = null;
    if (this.cable) this.cable.visible = false;
  },

  /* ---------- choosing what to hook ---------- */
  push(score, type, point) {
    if (this.candN >= this.cand.length) return null;
    const c = this.cand[this.candN++];
    c.score = score; c.los = true;
    const t = c.t;
    t.type = type; t.point.copy(point); t.box = null; t.bot = null; t.part = null; t.ref = null; t.joint = -1;
    t.normal.set(0, 0, 0);
    t.dist = point.distanceTo(P.eyePos);
    return t;
  },
  consider(point, radius, tol, weight, bias, type) {
    const e = P.eyePos, d = this._v.subVectors(point, e);
    const dist = d.length();
    if (dist > MOVE.grappleRange || dist < 1.6) return null;
    const ang = Math.acos(clamp(d.dot(P.look) / dist, -1, 1));
    const size = Math.atan(radius / dist);
    if (ang > tol + size) return null;
    return this.push(Math.max(0, ang - size) * weight + bias + dist * 0.0009, type, point);
  },

  find(out) {
    this.candN = 0;
    const e = P.eyePos, look = P.look, h = this._h;
    if (!ARENA.broken) {
      const A = ARENA.anchors;
      for (let i = 0; i < A.length; i++) this.consider(A[i], 0.5, 0.25, 1, 0.01, 'anchor');
      for (const c of ARENA.cranes) this.consider(c.pos, 1.8, 0.12, 1, 0.05, 'crane') && (this.cand[this.candN - 1].t.box = c.box);
    } else {
      for (const is of ARENA.islands) {
        this.consider(is.anchor, 0.8, 0.28, 1, 0.0, 'island');
        const t = this.consider(is.pos, 3.5, 0.08, 1, 0.07, 'island');
        if (t) t.box = is.box;
      }
    }
    const bots = BOTS.list;
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (!b.alive || b.building) continue;
      const t = this.consider(b.center, b.def.radius, b.type === 'wasp' ? 0.17 : 0.1, 1.1, BOTS.executable(b) ? 0.0 : 0.035, 'bot');
      if (t) t.bot = b;
    }
    for (const r of WEAP.rockets) {
      if (!r.alive || r.ridden) continue;
      const t = this.consider(r.pos, 0.6, 0.34, 0.4, -0.02, 'rocket');
      if (t) t.ref = r;
    }
    for (const s of WEAP.sings) {
      if (!s.alive) continue;
      const t = this.consider(s.pos, 1.2, 0.3, 0.5, -0.01, 'sing');
      if (t) t.ref = s;
    }
    BOSS.grappleCandidates(this);

    // whatever the crosshair is actually on
    let surface = false;
    const bossHit = BOSS.grappleRay(e, look, MOVE.grappleRange);
    const worldHit = W.raycast(e.x, e.y, e.z, look.x, look.y, look.z, bossHit ? bossHit.t : MOVE.grappleRange, h, true);
    if (worldHit && h.box.kind !== 'catch') {
      const t = this.push(0.12, 'surface', this._v2.set(h.px, h.py, h.pz));
      if (t) { t.normal.set(h.nx, h.ny, h.nz); t.box = h.box; surface = true; }
    } else if (bossHit) {
      const t = this.push(0.1, bossHit.type, bossHit.point);
      if (t) { t.normal.copy(bossHit.normal); t.joint = bossHit.joint; t.ref = bossHit.ref; surface = true; }
    }
    // generous assist: sweep a small cone for something to catch
    if (!surface && this.candN === 0) {
      const u = this._d.crossVectors(look, UP).normalize();
      const w = this._n.crossVectors(u, look);
      for (let ring = 1; ring <= 3 && !surface; ring++) {
        const a = ring * 0.055;
        for (let k = 0; k < 8; k++) {
          const th = (k / 8) * TAU;
          const dir = this._w.copy(look).addScaledVector(u, Math.cos(th) * a).addScaledVector(w, Math.sin(th) * a).normalize();
          if (!W.raycast(e.x, e.y, e.z, dir.x, dir.y, dir.z, MOVE.grappleRange, h, true) || h.box.kind === 'catch') continue;
          const t = this.push(0.2 + ring * 0.01, 'surface', this._v2.set(h.px, h.py, h.pz));
          if (t) { t.normal.set(h.nx, h.ny, h.nz); t.box = h.box; surface = true; }
          break;
        }
      }
    }

    // best score first, rejecting anything behind a wall
    for (let tries = 0; tries < 8; tries++) {
      let best = null;
      for (let i = 0; i < this.candN; i++) { const c = this.cand[i]; if (c.los && (!best || c.score < best.score)) best = c; }
      if (!best) return false;
      const t = best.t;
      if (t.type === 'anchor' || t.type === 'bot' || t.type === 'rocket' || t.type === 'sing' || (t.type === 'island' && !t.box)) {
        const d = this._v.subVectors(t.point, e);
        const dist = d.length(); d.multiplyScalar(1 / dist);
        if (W.raycast(e.x, e.y, e.z, d.x, d.y, d.z, dist - 0.7, h)) { best.los = false; continue; }
      }
      if (t.box && t.box.vx !== undefined && (t.box.kind === 'crane' || t.box.kind === 'island')) {
        const b = t.box, rx = t.point.x - b.cx, ry = t.point.y - b.cy, rz = t.point.z - b.cz;
        t.local.set(rx * b.ax + ry * b.ay + rz * b.az, rx * b.bx + ry * b.by + rz * b.bz, rx * b.dx + ry * b.dy + rz * b.dz);
      }
      copyTarget(out, t);
      return true;
    }
    return false;
  },

  computeWrist(out) {
    const e = P.eyePos, f = P.look, r = P.right;
    const ux = r.y * f.z - r.z * f.y, uy = r.z * f.x - r.x * f.z, uz = r.x * f.y - r.y * f.x;
    out.set(e.x + f.x * 0.65 - r.x * 0.33 + ux * -0.22, e.y + f.y * 0.65 - r.y * 0.33 + uy * -0.22, e.z + f.z * 0.65 - r.z * 0.33 + uz * -0.22);
    return out;
  },

  /* ---------- lifecycle ---------- */
  fire() {
    if (this.state === 'attached' || this.state === 'out') this.drop();
    this.pressT = TIME.real;
    this.computeWrist(this.wrist);
    if (P.state === 'ride' || P.state === 'spine') return;
    if (!this.find(this.target)) {
      this.state = 'retract'; this.t = 0; this.dur = 0.16;
      this.tip.copy(P.eyePos).addScaledVector(P.look, 14);
      SND.play('grappleMiss', null);
      VM.grappleFire();
      return;
    }
    this.state = 'out'; this.t = 0;
    this.dur = this.target.dist / MOVE.grappleSpeed + 0.015;
    SND.play('grappleFire', null);
    VM.grappleFire();
  },

  targetPos(out) {
    const t = this.target;
    switch (t.type) {
      case 'bot': return out.copy(t.bot.center);
      case 'rocket': case 'sing': return out.copy(t.ref.pos);
      case 'boss': case 'serpent': return BOSS.targetPos(t, out);
      case 'island': if (!t.box) return out.copy(t.point); break;
    }
    const b = t.box;
    if (b && (b.kind === 'crane' || b.kind === 'island')) {
      const l = t.local;
      return out.set(b.cx + b.ax * l.x + b.bx * l.y + b.dx * l.z, b.cy + b.ay * l.x + b.by * l.y + b.dy * l.z, b.cz + b.az * l.x + b.bz * l.y + b.dz * l.z);
    }
    return out.copy(t.point);
  },
  valid() {
    const t = this.target;
    if (t.type === 'bot') return t.bot.alive;
    if (t.type === 'rocket' || t.type === 'sing') return t.ref.alive;
    if (t.type === 'boss' || t.type === 'serpent') return BOSS.targetValid(t);
    if (t.box && !t.box.enabled) return false;
    return true;
  },

  attach() {
    const t = this.target;
    if (!this.valid()) { this.drop(); return; }
    this.targetPos(this.anchor);
    this.anchorVel.set(0, 0, 0);
    this.state = 'attached';
    this.attachT = TIME.real;
    const held = Input.held.grapple;
    SND.play('grappleHit', null);
    FX.sparks(this.anchor, t.normal.x, t.normal.y + 0.3, t.normal.z, 14, 9, 0.5, 2.6, 3.4);
    FX.glow(this.anchor, 0.4, 2.4, 3.2, 0.45, 0.12);
    FX.shake(0.07);
    VM.punch(0.16);

    if (t.type === 'rocket') { const r = t.ref; this.drop(); P.startRide(r); return; }

    if (t.type === 'bot') {
      const b = t.bot;
      b.wasHit = 3;
      if (b.type === 'wasp' && held && !BOTS.executable(b)) {
        b.carried = true; b.state = 'carry'; b.stateT = 0;
        this.beginSwing(3.6);
        FLOW.move('wasphang');
        HUD.toast('WASP CARRY  -  right mouse to throw it');
        return;
      }
      if (!BOTS.executable(b) && b.def.weight !== 'heavy') {
        // little machines come to you
        const d = this._v.subVectors(P.chest, b.center);
        const dist = d.length();
        const speed = clamp(dist * 2.3, 17, 36);
        d.multiplyScalar(speed / (dist || 1));
        BOTS.launch(b, d.x + P.vel.x * 0.5, d.y + 6, d.z + P.vel.z * 0.5, 1.5);
        b.yanked = 0.9;
        SND.play('yank', null);
        FLOW.move('yank');
        this.state = 'retract'; this.t = 0; this.dur = 0.18; this.tip.copy(b.center);
        return;
      }
      // heavy and crippled machines: you go to them
      this.beginZip();
      return;
    }
    if (held && t.type !== 'serpent') this.beginSwing(0);
    else this.beginZip();
  },

  beginSwing(fixedLen) {
    const d = P.chest.distanceTo(this.anchor);
    this.mode = 'swing';
    this.len = fixedLen || d;
    this.maxLen = this.len;
    const t = this.target;
    if (!fixedLen && t.type !== 'bot' && t.type !== 'sing') {
      // shorten until the bottom of the arc clears the floor
      const g = W.groundBelow(this.anchor.x, this.anchor.y - 0.8, this.anchor.z);
      const clear = this.anchor.y - g - 1.9;
      if (clear > 4) this.maxLen = Math.min(d, clear);
    }
    if (t.type === 'sing') this.maxLen = this.len = clamp(d, 3, 16);
    P.setState('swing');
    P.djumped = false;
    if (P.grounded && this.anchor.y > P.pos.y + 3) { P.vel.y = Math.max(P.vel.y, 5); P.grounded = false; }
    Input.consume('jump');
    FLOW.move(t.type === 'sing' ? 'orbit' : 'grapple');
  },

  beginZip() {
    this.mode = 'zip';
    this.zipStart = P.vel.length();
    this.bestD = P.chest.distanceTo(this.anchor);
    this.stuck = 0;
    this.startDir.subVectors(this.anchor, P.chest).normalize();
    if (P.grounded) { P.pos.y += 0.06; P.vel.y = Math.max(P.vel.y, 3); }
    P.setState('zip');
    SND.play('zip', null);
    FLOW.move('zip');
  },

  drop() {
    if (this.target.bot && this.target.bot.carried) { this.target.bot.carried = false; if (this.target.bot.alive && this.target.bot.state === 'carry') this.target.bot.state = 'orbit'; }
    if (this.state === 'attached') { this.tip.copy(this.anchor); this.state = 'retract'; this.t = 0; this.dur = 0.12; }
    else if (this.state === 'out') { this.state = 'retract'; this.t = 0; this.dur = 0.08; }
    this.mode = null; this.tension = 0;
    if (P.state === 'swing' || P.state === 'zip') P.setState('air');
  },

  /* letting go: near the bottom of the arc it throws you */
  release() {
    if (this.state !== 'attached' || this.mode !== 'swing') { this.drop(); return; }
    const v = P.vel;
    const sp = v.length();
    const t = this.target;
    if (t.type === 'sing') {
      const boost = Math.min(64, sp * 1.38 + 6);
      if (sp > 1) v.multiplyScalar(boost / sp);
      v.y += 3;
      SND.play('slingshot', null);
      FX.burst(P.chest, 50, 16, 2.2, 0.6, 3.6, 0.1, 0.6, 0, 3, 0.1);
      FX.screenFlash(0.5, 0.2, 1, 0.25, 3);
      VM.punch(1);
      FLOW.move('slingshot');
      HUD.toast('SLINGSHOT');
    } else {
      const ny = (P.chest.y - this.anchor.y) / (P.chest.distanceTo(this.anchor) || 1);
      if (ny < -0.78 && sp > 15 && TIME.real - this.attachT > 0.25) {
        const k = (sp + MOVE.grappleBonus) / sp;
        v.multiplyScalar(k);
        v.y += 2.4;
        SND.play('releaseBonus', null);
        FX.ringPuff(P.chest, 0.4, 2.8, 3.4, 9);
        FX.burst(P.chest, 24, 10, 0.6, 2.6, 3.4, 0.08, 0.5);
        VM.punch(0.55);
        FLOW.move('swingboost');
        HUD.toast('PERFECT RELEASE');
      } else SND.play('release', null);
      if (v.y > -9) v.y += MOVE.grappleReleaseUp;
    }
    P.djumped = false;
    this.drop();
  },

  update(dt) {
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 1 / 30;
      this.hasMarker = this.find(this.marker);
    }
    if (P.state !== 'ride' && Input.buffered('grapple', 0.15)) { Input.consume('grapple'); this.fire(); }

    if (this.state === 'out') {
      this.t += dt;
      if (!this.valid()) { this.drop(); return; }
      if (this.t >= this.dur) this.attach();
    } else if (this.state === 'attached') {
      if (!this.valid()) { this.drop(); return; }
      this.targetPos(this._v);
      if (dt > 0) this.anchorVel.subVectors(this._v, this.anchor).multiplyScalar(1 / dt);
      this.anchor.copy(this._v);
      if (this.mode === 'swing' && !Input.held.grapple) {
        // a quick tap means "take me there"
        if (TIME.real - this.pressT < MOVE.grappleTap && this.target.type !== 'bot' && this.target.type !== 'sing') this.beginZip();
        else this.release();
      }
      if (P.state !== 'swing' && P.state !== 'zip') this.drop();
    } else if (this.state === 'retract') {
      this.t += dt;
      if (this.t >= this.dur) this.state = 'idle';
    }
  },

  /* ---------- swing physics ---------- */
  swing(dt) {
    const v = P.vel, a = this.anchor;
    v.y -= MOVE.gravity * (ARENA.broken ? 0.6 : 1) * dt;
    const n = this._n.set(P.pos.x - a.x, P.pos.y + 1.1 - a.y, P.pos.z - a.z);
    let d = n.length() || 0.001;
    n.multiplyScalar(1 / d);
    // pump: push along the tangent in the direction you steer
    const f = (Input.held.fwd ? 1 : 0) - (Input.held.back ? 1 : 0);
    const r = (Input.held.right ? 1 : 0) - (Input.held.left ? 1 : 0);
    if (f || r) {
      const w = this._w.set(0, 0, 0).addScaledVector(P.look, f).addScaledVector(P.right, r);
      w.addScaledVector(n, -w.dot(n));
      const l = w.length();
      if (l > 0.05 && v.length() < 40) v.addScaledVector(w, (MOVE.grapplePump * dt) / l);
    }
    // reel in: shortening the rope speeds the arc
    if (Input.held.jump) {
      const nl = Math.max(2.6, this.len - MOVE.grappleReel * dt);
      if (nl < this.len) {
        const k = Math.pow(this.len / nl, MOVE.grappleReelBoost);
        const vr = v.dot(n);
        const tv = this._d.copy(v).addScaledVector(n, -vr);
        if (tv.length() < 42) tv.multiplyScalar(k);
        v.copy(tv).addScaledVector(n, Math.min(vr, 0));
        v.addScaledVector(n, -MOVE.grappleReel * 4 * dt);
        this.len = nl;
        this.maxLen = Math.min(this.maxLen, nl);
      }
    }
    if (this.len > this.maxLen) this.len = Math.max(this.maxLen, this.len - 13 * dt);
    if (this.target.type === 'sing') {
      const tv = this._d.copy(v).addScaledVector(n, -v.dot(n));
      const l = tv.length();
      if (l < 0.5) tv.crossVectors(n, UP);
      tv.normalize();
      if (v.length() < 46) v.addScaledVector(tv, 34 * dt);
      v.y += MOVE.gravity * 0.7 * dt;
    }

    P.move(dt);

    // the one and only constraint: |chest - anchor| <= len
    n.set(P.pos.x - a.x, P.pos.y + 1.1 - a.y, P.pos.z - a.z);
    d = n.length() || 0.001;
    if (d > this.len) {
      n.multiplyScalar(1 / d);
      const over = d - this.len;
      P.pos.addScaledVector(n, -over);
      const av = this.anchorVel;
      const rv = this._d.subVectors(v, av);
      const vr = rv.dot(n);
      if (vr > 0) {
        const before = rv.length();
        rv.addScaledVector(n, -vr);
        const after = rv.length();
        // keep the speed: the rope turns momentum, it does not eat it
        if (after > 1.5) rv.multiplyScalar(Math.min(before, after * 1.22) / after);
        v.addVectors(rv, av);
      }
      W.depenetrate(P.pos, v, P.radius, P.height, P.contact);
      if (P.contact.ground) { P.grounded = true; P.groundN.set(P.contact.gx, P.contact.gy, P.contact.gz); }
      this.tension = clamp((v.lengthSq() / Math.max(3, this.len) + MOVE.gravity) / 90, 0, 1);
    } else this.tension *= Math.exp(-dt * 8);
    if (P.grounded) {
      P.djumped = false;
      const hs = hLen(v);
      if (hs < MOVE.sprint && P.hasInput) { v.x += P.wish.x * 40 * dt; v.z += P.wish.z * 40 * dt; }
    }
  },

  /* ---------- zip ---------- */
  zip(dt) {
    const t = this.target, v = P.vel;
    const goal = this._w.copy(this.anchor).addScaledVector(t.normal, 0.45);
    const to = this._d.set(goal.x - P.pos.x, goal.y - (P.pos.y + 1.1), goal.z - P.pos.z);
    const d = to.length() || 0.001;
    const dir = this._n.copy(to).multiplyScalar(1 / d);
    if (Input.buffered('jump')) { Input.consume('jump'); this.fling(dir); return; }
    const along = v.dot(dir);
    const want = Math.max(MOVE.zipSpeed, this.zipStart);
    let na = Math.min(want, Math.max(along, 14) + MOVE.zipAccel * dt);
    const s2 = v.lengthSq();
    const perp = this._v2.copy(v).addScaledVector(dir, -along).multiplyScalar(Math.exp(-12 * dt));
    /* like the rope, the zip turns momentum towards the anchor without eating it */
    if (along > 0) na = Math.max(na, Math.min(want, Math.sqrt(Math.max(0, s2 - perp.lengthSq()))));
    v.copy(perp).addScaledVector(dir, na);
    P.move(dt);
    const nd = Math.hypot(goal.x - P.pos.x, goal.y - (P.pos.y + 1.1), goal.z - P.pos.z);
    if (nd < this.bestD - 0.06) { this.bestD = nd; this.stuck = 0; } else this.stuck += dt;
    let reach = 1.5;
    if (t.type === 'bot') reach = t.bot.def.radius + 1.5;
    else if (t.type === 'anchor' || t.type === 'island') reach = 2.2;
    else if (t.type === 'serpent') reach = 3.2;
    else if (t.type === 'boss') reach = 2;
    const passed = dir.dot(this.startDir) < 0;
    if (nd < reach + na * dt || this.stuck > 0.1 || passed) this.arrive(dir);
  },

  fling(dir) {
    const v = P.vel;
    const s0 = v.length(), h0 = Math.hypot(v.x, v.z);
    v.copy(dir).multiplyScalar(Math.max(22, s0));
    v.y = Math.max(v.y * 0.5, 0) + MOVE.flingUp;
    const h = Math.hypot(v.x, v.z);
    if (h > 0.5 && h < h0) { v.x *= h0 / h; v.z *= h0 / h; }
    if (v.length() < s0) v.setLength(s0);
    this.drop();
    P.setState('air');
    P.djumped = false;
    SND.play('fling', null);
    FX.burst(P.chest, 20, 8, 0.4, 2, 3, 0.08, 0.4);
    VM.jump(); VM.punch(0.4);
    FLOW.move('fling');
  },

  arrive(dir) {
    const t = this.target, v = P.vel, n = t.normal;
    P.djumped = false;
    if (t.type === 'bot') {
      const b = t.bot;
      this.drop();
      P.setState('air');
      if (BOTS.executable(b)) WEAP.execute(b);
      else WEAP.zipStrike(b, dir);
      return;
    }
    if (t.type === 'serpent') { const ref = t.ref; this.drop(); BOSS.mountSpine(ref); return; }
    if (n.y > 0.65) { v.y = 1; const k = 0.85; v.x *= k; v.z *= k; }
    else if (n.y < -0.5) v.multiplyScalar(0.22);
    else if (n.lengthSq() > 0.1) {
      const into = v.x * n.x + v.z * n.z;
      v.x -= n.x * into; v.z -= n.z * into;
      v.x -= n.x * 2.5; v.z -= n.z * 2.5;
      v.y = Math.max(8.5, v.y * 0.35);
      P.dashes = MOVE.dashCharges;
      P.lastWallValid = false;
    } else {
      // flying past an anchor keeps nearly everything
      v.multiplyScalar(0.82);
      v.y = Math.max(v.y, 0) + 5.5;
    }
    this.drop();
    P.setState('air');
  },

  /* ---------- the cable ---------- */
  draw(time, camPos) {
    const m = this.cable;
    if (this.state === 'idle' || !P.alive) { m.visible = false; return; }
    m.visible = true;
    const start = VM.wristWorld(this.from);
    const end = this._v;
    let whip = 0, sag = 0, vib = 0;
    if (this.state === 'out') {
      const k = clamp(this.t / this.dur, 0, 1);
      this.targetPos(this._v2);
      end.lerpVectors(start, this._v2, k);
      whip = (1 - k) * 0.7;
    } else if (this.state === 'attached') {
      end.copy(this.anchor);
      const since = TIME.real - this.attachT;
      vib = this.tension * 0.025 + Math.max(0, 0.22 - since) * 0.9;
      if (this.mode === 'swing') sag = Math.max(0, this.len - P.chest.distanceTo(this.anchor)) * 0.35;
    } else {
      const k = clamp(this.t / this.dur, 0, 1);
      end.lerpVectors(this.tip, start, k);
      whip = k * 0.9;
    }
    const pos = m.geometry.attributes.position.array;
    const dir = this._d.subVectors(end, start);
    const len = dir.length() || 0.001;
    dir.multiplyScalar(1 / len);
    const u = this._n.crossVectors(dir, UP);
    if (u.lengthSq() < 1e-4) u.set(1, 0, 0);
    u.normalize();
    const w = this._w.crossVectors(dir, u);
    const SEG = this.SEG;
    for (let i = 0; i < SEG; i++) {
      const k = i / (SEG - 1), env = Math.sin(k * PI);
      let px = start.x + dir.x * len * k, py = start.y + dir.y * len * k, pz = start.z + dir.z * len * k;
      const wa = whip * env * Math.sin(k * 17 - time * 40);
      const wb = vib * env * Math.sin(k * 29 + time * 90) + whip * env * Math.cos(k * 13 - time * 33) * 0.7;
      px += u.x * wa + w.x * wb; py += u.y * wa + w.y * wb - sag * env; pz += u.z * wa + w.z * wb;
      // camera-facing width
      const cx = camPos.x - px, cy = camPos.y - py, cz = camPos.z - pz;
      let sx = dir.y * cz - dir.z * cy, sy = dir.z * cx - dir.x * cz, sz = dir.x * cy - dir.y * cx;
      const sl = Math.hypot(sx, sy, sz) || 1;
      const dist = Math.hypot(cx, cy, cz);
      const width = Math.min(0.1, 0.008 + dist * 0.0022);
      sx *= width / sl; sy *= width / sl; sz *= width / sl;
      const o = i * 6;
      pos[o] = px - sx; pos[o + 1] = py - sy; pos[o + 2] = pz - sz;
      pos[o + 3] = px + sx; pos[o + 4] = py + sy; pos[o + 5] = pz + sz;
    }
    m.geometry.attributes.position.needsUpdate = true;
    m.material.uniforms.uTime.value = time;
    m.material.uniforms.uTension.value = this.tension;
    m.material.uniforms.uGlow.value = 0.8 + FLOW.tier * 0.35;
  },
};

P.stSwing = function (dt) {
  if (GRAPPLE.state !== 'attached' || GRAPPLE.mode !== 'swing') { this.setState('air'); return; }
  Input.consume('jump');          // space reels while the rope is out
  this.tryDash();
  if (this.state !== 'swing') return;
  GRAPPLE.swing(dt);
};
P.stZip = function (dt) {
  if (GRAPPLE.state !== 'attached' || GRAPPLE.mode !== 'zip') { this.setState('air'); return; }
  if (this.tryDash()) return;
  GRAPPLE.zip(dt);
};

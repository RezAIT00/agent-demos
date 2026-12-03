/* ============================ ARSENAL ============================ */
const WNAMES = ['HALO', 'LANCE', 'EVENT'];
const EVENT_CD = 9;

const WEAP = {
  current: 0, last: 0, switchT: 0,
  halo: { heat: 0, cool: 0, idle: 0, venting: false, ventT: 0, ventDur: 1.1, tried: false, forced: false },
  lance: { charge: 0, charging: false, cool: 0 },
  event: { cool: 0 },
  // gauntlet
  magnet: false, orbit: [], orbitT: 0, held: null, heldKind: null, heldAmmo: 0, heldRocket: null, gauntMode: null,
  kickT: 0, kickCool: 0, dodgeUntil: -9, dodged: false,
  rockets: [], sings: [], bolts: [], shots: [],
  rocketMesh: null, singViews: [], hasFired: false,
  _o: new Vector3(), _d: new Vector3(), _e: new Vector3(), _f: new Vector3(), _g: new Vector3(), _h: newHit(),
  _m: new Matrix4(), _q: new Quaternion(), _s: new Vector3(), _z: new Vector3(0, 0, 1),
  _ray: { kind: null, t: 0, bot: null, part: null, point: new Vector3(), normal: new Vector3(), rocket: null, piece: null, boss: null },

  init() {
    for (let i = 0; i < 12; i++) this.rockets.push({ alive: false, pos: new Vector3(), vel: new Vector3(), life: 0, owner: 'enemy', ridden: false, held: false, beep: 0, smoke: 0, by: null });
    for (let i = 0; i < 240; i++) this.bolts.push({ alive: false, pos: new Vector3(), vel: new Vector3(), life: 0, dmg: 8, by: null, friendly: false, blind: false, whizzed: false, r: 3.6, g: 0.3, b: 1.5 });
    for (let i = 0; i < 2; i++) this.shots.push({ alive: false, pos: new Vector3(), vel: new Vector3(), life: 0 });
    for (let i = 0; i < 2; i++) this.sings.push({ alive: false, pos: new Vector3(), t: 0, dur: 2.4, spawnN: 0 });

    const body = mergeGeometries([
      new THREE.CylinderGeometry(0.16, 0.16, 0.9, 10).rotateX(PI / 2).toNonIndexed(),
      new THREE.ConeGeometry(0.16, 0.34, 10).rotateX(PI / 2).translate(0, 0, 0.62).toNonIndexed(),
      ...[0, 1, 2, 3].map((i) => chamferBox(0.04, 0.3, 0.26, 0.01).translate(0, 0.2, -0.36).rotateZ((i * PI) / 2)),
      new THREE.CylinderGeometry(0.2, 0.2, 0.1, 10).rotateX(PI / 2).translate(0, 0, 0.18).toNonIndexed(),
    ]);
    this.rocketMesh = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ color: 0xc9c2b8, metalness: 0.8, roughness: 0.35, emissive: 0x5a1206 }), this.rockets.length);
    this.rocketMesh.frustumCulled = false;
    this._m.makeScale(0, 0, 0);
    for (let i = 0; i < this.rockets.length; i++) this.rocketMesh.setMatrixAt(i, this._m);
    scene.add(this.rocketMesh);

    const sphere = new THREE.SphereGeometry(1, 24, 16);
    const ringG = new THREE.RingGeometry(1.15, 2.3, 48);
    const quad = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 2; i++) {
      const core = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
      const disk = new THREE.Mesh(ringG, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uA: { value: 1 } },
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `uniform float uTime; uniform float uA; varying vec3 vP;
          void main(){ float r = length(vP.xy); float a = atan(vP.y, vP.x);
            float s = 0.55 + 0.45*sin(a*5.0 + r*9.0 - uTime*14.0);
            float k = smoothstep(2.3, 1.3, r) * smoothstep(1.12, 1.3, r);
            gl_FragColor = vec4(mix(vec3(0.9,0.15,3.0), vec3(3.4,2.2,3.8), smoothstep(1.7,1.15,r))*k*s*uA, 1.0); }`,
      }));
      const lens = new THREE.Mesh(quad, distortMat(`void main(){ float r = length(vD); vec2 o = r > 0.001 ? vD/r : vec2(0.0);
          float k = smoothstep(1.0, 0.15, r) * smoothstep(0.02, 0.2, r);
          vec2 sw = vec2(-o.y, o.x);
          gl_FragColor = vec4((o*1.0 + sw*0.6*sin(r*18.0 - uTime*12.0))*k*uAmp, 0.0, 1.0); }`));
      core.visible = disk.visible = lens.visible = false;
      core.frustumCulled = disk.frustumCulled = lens.frustumCulled = false;
      disk.renderOrder = 16;
      scene.add(core, disk); distortScene.add(lens);
      this.singViews.push({ core, disk, lens });
    }
  },

  reset() {
    this.dropAll();
    const h = this.halo;
    h.heat = 0; h.cool = 0; h.venting = false; h.forced = false;
    this.lance.charge = 0; this.lance.charging = false; this.lance.cool = 0;
    this.event.cool = 0; this.kickT = 0; this.dodgeUntil = -9;
    for (const r of this.rockets) r.alive = false, r.ridden = false, r.held = false;
    for (const b of this.bolts) b.alive = false;
    for (const s of this.shots) s.alive = false;
    for (const s of this.sings) s.alive = false;
    this.hideSingViews();
    this.syncRockets();
    SND.loop('charge', 0); SND.loop('sing', 0);
  },
  hideSingViews() { for (const v of this.singViews) v.core.visible = v.disk.visible = v.lens.visible = false; },
  dropAll() {
    for (const p of this.orbit) if (p.alive) DEB.release(p, ZERO3);
    this.orbit.length = 0;
    if (this.held && this.held.alive) DEB.release(this.held, ZERO3);
    this.held = null; this.heldKind = null;
    this.heldRocket = null; this.magnet = false; this.gauntMode = null;
  },

  select(i) {
    if (i === this.current) return;
    this.last = this.current;
    this.current = i;
    this.switchT = 0.22;
    this.lance.charge = 0; this.lance.charging = false;
    SND.loop('charge', 0);
    SND.play('swap', null);
    VM.swap();
  },

  /* ---------- one trace for everything that can be shot ---------- */
  trace(o, d, maxT, inflate = 0) {
    const r = this._ray;
    r.kind = null; r.t = maxT; r.bot = null; r.part = null; r.rocket = null; r.piece = null; r.boss = null;
    const wh = this._h;
    if (W.raycast(o.x, o.y, o.z, d.x, d.y, d.z, maxT, wh)) {
      if (wh.box.kind !== 'catch' && wh.box.kind !== 'barrier') { r.kind = 'world'; r.t = wh.t; r.normal.set(wh.nx, wh.ny, wh.nz); r.box = wh.box; }
    }
    const bh = BOTS.raycast(o, d, r.t, inflate);
    if (bh) { r.kind = 'bot'; r.t = bh.t; r.bot = bh.bot; r.part = bh.part; r.normal.copy(d).negate(); }
    const boss = BOSS.raycast(o, d, r.t);
    if (boss) { r.kind = 'boss'; r.t = boss.t; r.boss = boss; r.normal.copy(d).negate(); }
    for (let i = 0; i < this.rockets.length; i++) {
      const m = this.rockets[i];
      if (!m.alive || m.held || m.ridden || m.owner === 'player') continue;
      const cx = m.pos.x - o.x, cy = m.pos.y - o.y, cz = m.pos.z - o.z;
      const t = cx * d.x + cy * d.y + cz * d.z;
      if (t < 0 || t > r.t) continue;
      if (cx * cx + cy * cy + cz * cz - t * t < 0.5) { r.kind = 'rocket'; r.t = t; r.rocket = m; }
    }
    const dt = DEB.raycast(o, d, r.t, 0.22);
    if (dt > 0 && dt < r.t) { r.kind = 'debris'; r.t = dt; r.piece = DEB.hit; r.normal.copy(d).negate(); }
    r.point.copy(o).addScaledVector(d, r.t);
    return r.kind ? r : null;
  },

  hurtTarget(r, dmg, dir, type, force) {
    if (r.kind === 'bot') return BOTS.damage(r.bot, r.part, dmg, dir, type, force);
    if (r.kind === 'boss') return BOSS.damage(r.boss, dmg, dir, type);
    return null;
  },

  /* ---------- HALO ---------- */
  fireHalo() {
    const h = this.halo;
    h.cool = 1 / 11;
    h.heat = Math.min(100, h.heat + 4.3);
    h.idle = 0;
    const o = this._o.copy(P.eyePos), d = this._d.copy(P.look);
    const spread = 0.004 + h.heat * 0.00007;
    d.x += rand(-spread, spread); d.y += rand(-spread, spread); d.z += rand(-spread, spread); d.normalize();
    const mz = VM.muzzleWorld(this._e);
    const r = this.trace(o, d, 160, 0.06);
    const end = r ? r.point : this._f.copy(o).addScaledVector(d, 160);
    FX.beams.add(mz, end, 0.35, 1.9, 2.8, 0.045, 0.07);
    FX.glow(mz, 0.5, 2.2, 3, 0.16, 0.05);
    LIGHTS.flash(mz, 0x66dfff, 22, 0.07, 12);
    SND.play(h.heat > 80 ? 'haloOverheat' : 'halo', null);
    VM.fire(0);
    FX.shake(0.018);
    if (r) this.impact(r, d, 9, 'bullet', 5);
    if (h.heat >= 100 && !h.venting) this.startVent(true);
  },

  impact(r, dir, dmg, type, force) {
    const p = r.point;
    if (r.kind === 'bot' || r.kind === 'boss') {
      const res = this.hurtTarget(r, dmg, dir, type, force);
      FX.sparks(p, -dir.x, -dir.y, -dir.z, 6, 7, 2.2, 2.6, 3.4);
      FX.glow(p, 1.5, 2.4, 3.2, 0.22, 0.07);
      if (res) { HUD.hit(res); if (res === 'hit') SND.play('hit', null); }
    } else if (r.kind === 'rocket') {
      this.explodeRocket(r.rocket);
      HUD.hit('sever');
    } else if (r.kind === 'debris') {
      const piece = r.piece;
      if (piece.alive && piece.mode === 'phys') {
        DEB.wake(piece);
        piece.vel.addScaledVector(dir, clamp(260 / (piece.mass + 20), 1, 7));
        piece.vel.y += 2;
        piece.ang.set(rand(-8, 8), rand(-8, 8), rand(-8, 8));
        piece.flash = 0.6;
      }
      FX.sparks(p, -dir.x, -dir.y + 0.3, -dir.z, 5, 6);
      SND.play('clank', p, 0.5);
    } else {
      const n = r.normal;
      FX.sparks(p, n.x, n.y, n.z, 6, 7);
      if (Math.random() < 0.6 && !(r.box && (r.box.vx || r.box.kind === 'crane' || r.box.kind === 'island'))) FX.decal(p, n.x, n.y, n.z, rand(0.22, 0.4));
      SND.play('clank', p, 0.35);
    }
  },

  startVent(forced) {
    const h = this.halo;
    if (h.venting || h.heat < 8) return;
    h.venting = true; h.ventT = 0; h.tried = false; h.forced = forced;
    h.ventDur = forced ? 1.7 : 1.1;
    SND.play('vent', null);
    VM.vent(h.ventDur);
  },

  /* a perfectly timed vent releases the stored heat as a ring of plasma */
  nova() {
    const h = this.halo;
    const power = 0.45 + (h.heat / 100) * 0.55;
    h.venting = false; h.heat = 0;
    VM.tVent = 0;
    const radius = 6 + power * 5;
    const c = this._g.copy(P.chest);
    BOTS.splash(c, radius, 55 * power + 15, 'blast');
    BOSS.splash(c, radius, 90 * power, 'blast');
    for (let i = BOTS.list.length - 1; i >= 0; i--) {
      const b = BOTS.list[i];
      const d = this._e.subVectors(b.center, c);
      const l = d.length();
      if (l < radius && l > 0.01) { d.multiplyScalar(1 / l); BOTS.launch(b, d.x * 14, 7, d.z * 14, 1); }
    }
    for (const bolt of this.bolts) if (bolt.alive && !bolt.friendly && bolt.pos.distanceTo(c) < radius) bolt.alive = false;
    DEB.impulse(c, radius * 0.8, 9);
    FX.shockwave(c, radius, 0.45, 0.4, 2.4, 3.4, false, 0.05);
    this._e.set(P.pos.x, P.pos.y + 0.3, P.pos.z);
    FX.shockwave(this._e, radius, 0.5, 0.2, 1.4, 2.2, true, 0.02);
    FX.burst(c, 70, 20, 0.5, 2.6, 3.6, 0.11, 0.6, 0, 3, 0.05);
    LIGHTS.flash(c, 0x66e8ff, 260, 0.35, 22);
    FX.screenFlash(0.4, 0.95, 1, 0.28, 3.5);
    FX.shake(0.4);
    SND.play('nova', null);
    FLOW.move('nova');
    HUD.toast('NOVA VENT');
  },

  updateVent(dt) {
    const h = this.halo;
    if (!h.venting) return;
    h.ventT += dt;
    const k = h.ventT / h.ventDur;
    if (Input.buffered('vent') && !h.tried && h.ventT > 0.08) {
      Input.consume('vent');
      h.tried = true;
      if (k >= 0.52 && k <= 0.76) { this.nova(); return; }
      SND.play('ventFail', null);
      h.ventDur += 0.35;
      VM.vent(h.ventDur - h.ventT);
    }
    if (k >= 1) { h.venting = false; h.heat = 0; SND.play('ready', null); }
  },

  /* ---------- LANCE ---------- */
  fireLance(power) {
    const L = this.lance;
    L.cool = 0.75;
    const o = this._o.copy(P.eyePos), d = this._d.copy(P.look);
    const wh = this._h;
    let end = 220, hitWorld = false;
    if (W.raycast(o.x, o.y, o.z, d.x, d.y, d.z, 220, wh) && wh.box.kind !== 'barrier') { end = wh.t; hitWorld = wh.box.kind !== 'catch'; }
    const endP = this._f.copy(o).addScaledVector(d, end);
    const mz = VM.muzzleWorld(this._e);
    FX.railTrail(mz, endP, power);

    const dmg = 35 + 75 * power;
    const hits = BOTS.pierce(o, d, end, 0.12 + power * 0.25);
    let best = null;
    const seen = new Set();
    for (const hit of hits) {
      if (!hit.bot.alive || !hit.part.attached) continue;
      seen.add(hit.bot);
      const res = BOTS.damage(hit.bot, hit.part, dmg, d, 'rail', 14 + power * 10);
      if (res && (!best || res === 'core' || (res === 'sever' && best === 'hit'))) best = res;
      FX.sparks(hit.part.c, d.x, d.y, d.z, 8, 14, 1.6, 2.8, 3.6);
    }
    const bossRes = BOSS.pierce(o, d, end, 0.6 + power, dmg, power);
    if (bossRes) best = bossRes === 'core' ? 'core' : best || bossRes;
    if (best) HUD.hit(best);
    if (seen.size >= 3) HUD.toast(seen.size + ' PIERCED');
    for (const m of this.rockets) {
      if (!m.alive || m.held || m.ridden) continue;
      const cx = m.pos.x - o.x, cy = m.pos.y - o.y, cz = m.pos.z - o.z;
      const t = cx * d.x + cy * d.y + cz * d.z;
      if (t > 0 && t < end && cx * cx + cy * cy + cz * cz - t * t < 1.2) this.explodeRocket(m);
    }
    // loose scrap along the beam jumps
    for (let t = 3; t < end; t += 5) { this._g.copy(o).addScaledVector(d, t); DEB.impulse(this._g, 1.8, 4 + power * 4, 0.5); }

    if (hitWorld) {
      FX.sparks(endP, wh.nx, wh.ny, wh.nz, 30 + power * 30, 14, 2.4, 3, 3.6);
      FX.decal(endP, wh.nx, wh.ny, wh.nz, 0.8 + power);
      FX.shockwave(endP, 2 + power * 2.5, 0.3, 0.3, 1.6, 2.4, false, 0.03);
      LIGHTS.flash(endP, 0x66dfff, 130 * power, 0.25, 16);
      DEB.impulse(endP, 3 + power * 2, 6);
    }
    SND.play('lanceFire', null);
    LIGHTS.flash(mz, 0x8fe8ff, 90, 0.16, 18);
    VM.fire(1, 0.4 + power * 0.6);
    FX.shake(0.18 + power * 0.28, -d.x * 0.5, -d.y * 0.5, -d.z * 0.5);
    VM.punch(0.3 * power);

    // RAIL JUMP: a charged shot into the floor throws you into the sky
    if (hitWorld && end < 5.5 && power > 0.8) {
      if (P.state === 'swing' || P.state === 'zip') GRAPPLE.drop();
      if (P.state === 'ground' || P.state === 'slide') { P.pos.y += 0.06; P.setState('air'); P.grounded = false; }
      const v = P.vel;
      if (v.y < 0 && d.y < -0.3) v.y = 0;
      const ox = v.x, oz = v.z, h0 = Math.hypot(ox, oz);
      v.addScaledVector(d, -MOVE.railjumpPower);
      /* the recoil may add to a run or turn it, never brake it */
      const h1 = Math.hypot(v.x, v.z);
      if (h1 < h0) {
        if (h1 > 0.5 && v.x * ox + v.z * oz > 0) { v.x *= h0 / h1; v.z *= h0 / h1; }
        else { v.x = ox; v.z = oz; }
      }
      P.djumped = false; P.dashes = MOVE.dashCharges; P.coyoteT = -9;
      FX.burst(endP, 40, 16, 0.5, 2.4, 3.6, 0.12, 0.6, 6, 2);
      FX.ringPuff(endP, 0.4, 2.2, 3.4, 14);
      SND.play('railLeap', null);
      FLOW.move('railjump');
      HUD.toast('RAIL JUMP');
    } else if (power > 0.5 && !P.grounded) P.vel.addScaledVector(d, -3 * power);
  },

  /* ---------- EVENT ---------- */
  fireEvent() {
    const s = this.shots.find((x) => !x.alive);
    if (!s) return;
    this.event.cool = EVENT_CD;
    s.alive = true; s.life = 1.15;
    const mz = VM.muzzleWorld(this._e);
    s.pos.copy(P.eyePos).addScaledVector(P.look, 0.8);
    s.vel.copy(P.look).multiplyScalar(32).addScaledVector(P.vel, 0.45);
    SND.play('eventFire', null);
    LIGHTS.flash(mz, 0xb060ff, 80, 0.2, 14);
    VM.fire(2);
    FX.shake(0.3, -P.look.x, -P.look.y, -P.look.z);
  },

  openSingularity(pos) {
    const s = this.sings.find((x) => !x.alive) || this.sings[0];
    s.alive = true; s.t = 0; s.pos.copy(pos);
    SND.play('singOpen', s.pos);
    FX.shockwave(s.pos, 7, 0.5, 1.2, 0.3, 3.4, false, 0.05);
    FX.hitstop(0.05);
  },

  updateSingularities(dt, time) {
    let anyIdx = 0, hum = 0;
    for (let i = 0; i < this.sings.length; i++) {
      const s = this.sings[i], view = this.singViews[i];
      if (!s.alive) { view.core.visible = view.disk.visible = view.lens.visible = false; continue; }
      anyIdx = i;
      s.t += dt;
      const k = s.t / s.dur;
      const R = 14;
      // drag in robots
      for (let j = BOTS.list.length - 1; j >= 0; j--) {
        const b = BOTS.list[j];
        if (b.building) continue;
        const dx = s.pos.x - b.center.x, dy = s.pos.y - b.center.y, dz = s.pos.z - b.center.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > R) continue;
        const pull = (b.def.mass >= 3 ? 10 : 46) * (1 - dist / (R * 1.2)) * dt;
        const inv = 1 / (dist || 1);
        b.vel.x += dx * inv * pull; b.vel.y += dy * inv * pull + MOVE.gravity * dt * 0.9; b.vel.z += dz * inv * pull;
        if (dist < 3) b.vel.multiplyScalar(Math.exp(-3 * dt));
        b.stun = Math.max(b.stun, 0.5); b.grounded = false;
        if (b.type === 'skitter') b.state = 'fall';
        if (dist < 2.5 && Math.random() < dt * 4) {
          const part = b.parts.find((q) => q.attached && q.visible && q.role !== 'core' && q.role !== 'torso');
          if (part) { this._d.set(dx, dy, dz).normalize(); BOTS.damage(b, part, part.hp + 1, this._d, 'blast', 2); }
        }
      }
      // and every loose piece of scrap
      const pool = DEB.pool;
      for (let j = 0; j < pool.length; j++) {
        const p = pool[j];
        if (!p.alive || (p.mode !== 'phys' && p.mode !== 'proj')) continue;
        const dx = s.pos.x - p.pos.x, dy = s.pos.y - p.pos.y, dz = s.pos.z - p.pos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > R * R) continue;
        const dist = Math.sqrt(d2) || 0.01;
        DEB.wake(p);
        p.mode = 'phys'; p.sleepT = 0; p.life = 0;
        const pull = 70 * (1 - dist / (R * 1.15)) * dt / dist;
        p.vel.x += dx * pull - dz * pull * 0.65; p.vel.y += dy * pull + MOVE.gravity * dt; p.vel.z += dz * pull + dx * pull * 0.65;
        const damping = Math.exp(-(dist < 3.5 ? 4.5 : 0.8) * dt);
        p.vel.multiplyScalar(damping);
        if (dist < 3.5) { p.heat = Math.min(0.9, p.heat + dt); p.vel.x += dx * dt * 9; p.vel.y += dy * dt * 9; p.vel.z += dz * dt * 9; }
      }
      const dp = P.chest.distanceTo(s.pos);
      hum = Math.max(hum, clamp(1 - dp / 40, 0, 1));
      // visuals
      const grow = Math.min(1, s.t * 6) * (k > 0.9 ? 1 - (k - 0.9) * 6 : 1);
      view.core.visible = view.disk.visible = view.lens.visible = true;
      view.core.position.copy(s.pos); view.core.scale.setScalar(0.75 * grow * (1 + Math.sin(s.t * 40) * 0.04));
      view.disk.position.copy(s.pos); view.disk.quaternion.copy(camera.quaternion); view.disk.rotateZ(s.t * 4); view.disk.rotateX(1.15);
      view.disk.scale.setScalar(grow * (1 + k * 0.35));
      view.disk.material.uniforms.uTime.value = time;
      view.lens.position.copy(s.pos);
      view.lens.material.uniforms.uScale.value = 6 * grow;
      view.lens.material.uniforms.uAmp.value = -0.05 * grow;
      view.lens.material.uniforms.uTime.value = time;
      if (Math.random() < dt * 60) {
        const a = rand(0, TAU), b = rand(-0.6, 0.6), r = rand(3, 7);
        const x = Math.cos(a) * r, y = b * r, z = Math.sin(a) * r;
        FX.add.spawn(s.pos.x + x, s.pos.y + y, s.pos.z + z, -x * 2.6, -y * 2.6, -z * 2.6, 1.6, 0.5, 3.4, 0.06, 0.35, 0, 0, 0.06);
      }
      LIGHTS.flash(s.pos, 0x9a40ff, 14, 0.04, 14);
      if (k >= 1) this.collapseSingularity(s);
    }
    SND.loop('sing', hum * 0.45, 38 + Math.sin(time * 9) * 3 + (this.sings[anyIdx].alive ? this.sings[anyIdx].t * 22 : 0));
  },

  collapseSingularity(s) {
    s.alive = false;
    if (P.state === 'swing' && GRAPPLE.target.ref === s) GRAPPLE.release();
    const c = s.pos;
    BOTS.splash(c, 10, 330, 'blast');
    BOSS.splash(c, 10, 420, 'blast');
    const pool = DEB.pool;
    let shrapnel = 0;
    for (let j = 0; j < pool.length; j++) {
      const p = pool[j];
      if (!p.alive || (p.mode !== 'phys' && p.mode !== 'proj')) continue;
      const dx = p.pos.x - c.x, dy = p.pos.y - c.y, dz = p.pos.z - c.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 36) continue;
      const dist = Math.sqrt(d2) || 0.01;
      const sp = rand(18, 36) / dist;
      DEB.wake(p);
      p.vel.set(dx * sp + rand(-5, 5), dy * sp + rand(0, 12), dz * sp + rand(-5, 5));
      p.ang.set(rand(-14, 14), rand(-14, 14), rand(-14, 14));
      if (shrapnel++ < 60) { p.mode = 'proj'; p.projT = 1.1; p.heat = 0.9; }
    }
    if (c.distanceTo(P.chest) < 5) GAME.hurt(12, c);
    FX.explosion(c, 2.6, true);
    FX.shockwave(c, 15, 0.65, 1.6, 0.5, 3.6, false, 0.075);
    FX.burst(c, 120, 30, 2.4, 0.8, 4, 0.13, 0.8, 4, 2, 0.045);
    const gy = W.groundBelow(c.x, c.y, c.z, 14);
    if (gy > -Infinity) { this._e.set(c.x, gy, c.z); FX.decal(this._e, 0, 1, 0, 7); }
    FX.screenFlash(0.75, 0.5, 1, 0.45, 2.6);
    FX.shakeAt(c, 0.85, 50);
    FX.hitstop(0.07);
    SND.play('singBoom', c);
  },

  /* ---------- enemy ordnance ---------- */
  enemyBolt(from, dir, speed, dmg, bot, blind = false) {
    let b = null;
    for (const x of this.bolts) if (!x.alive) { b = x; break; }
    if (!b) return;
    b.alive = true; b.pos.copy(from); b.vel.copy(dir).multiplyScalar(speed); b.life = 3.5; b.dmg = dmg; b.by = bot;
    b.friendly = false; b.blind = blind; b.whizzed = false; b.r = 3.8; b.g = 0.35; b.b = 1.5;
    SND.play('bolt', from);
    FX.glow(from, 3, 0.4, 1.5, 0.3, 0.07);
  },
  playerBolt(from, dir) {
    let b = null;
    for (const x of this.bolts) if (!x.alive) { b = x; break; }
    if (!b) return;
    b.alive = true; b.pos.copy(from); b.vel.copy(dir).multiplyScalar(75); b.life = 2; b.dmg = 18; b.by = null;
    b.friendly = true; b.blind = false; b.r = 0.4; b.g = 2.2; b.b = 3.6;
  },
  enemyRocket(from, dir, bot) {
    let m = null;
    for (const x of this.rockets) if (!x.alive) { m = x; break; }
    if (!m) return null;
    m.alive = true; m.ridden = false; m.held = false; m.owner = 'enemy'; m.by = bot;
    m.pos.copy(from); m.vel.copy(dir).multiplyScalar(19); m.life = 7; m.beep = 0; m.smoke = 0;
    SND.play('rocket', from);
    FX.smoke(from, 6, 0.4, 1.5, 0.12);
    return m;
  },
  playerRocket(from, dir) {
    const m = this.enemyRocket(from, dir, null);
    if (m) { m.owner = 'player'; m.vel.copy(dir).multiplyScalar(44); }
    return m;
  },

  explodeRocket(m) {
    if (!m.alive) return;
    m.alive = false; m.held = false;
    if (P.ride === m) P.bailRocket();
    m.ridden = false;
    const c = m.pos;
    BOTS.splash(c, 4.8, 80, m.owner === 'player' ? 'blast' : 'enemy');
    if (m.owner === 'player') BOSS.splash(c, 5, 220, 'blast');
    FX.explosion(c, 1.5);
    FX.shakeAt(c, 0.5, 26);
    SND.play('explosion', c);
    DEB.impulse(c, 5, 9);
    const d = c.distanceTo(P.chest);
    if (d < 4.2 && m.owner !== 'player') GAME.hurt(26 * (1 - d / 5.5), c);
    const gy = W.groundBelow(c.x, c.y + 0.5, c.z, 3);
    if (gy > -Infinity) { this._g.set(c.x, gy, c.z); FX.decal(this._g, 0, 1, 0, 2.6); }
  },

  updateRockets(dt) {
    for (let i = 0; i < this.rockets.length; i++) {
      const m = this.rockets[i];
      if (!m.alive) continue;
      if (m.held) { VM.wristWorld(m.pos); m.pos.addScaledVector(P.look, 0.25); continue; }
      m.life -= m.ridden ? dt * 0.5 : dt;
      const v = m.vel;
      let speed = v.length();
      if (m.ridden) {
        // the rider steers with the mouse
        speed = damp(speed, 31, 3, dt);
        const k = 1 - Math.exp(-4.2 * dt);
        v.multiplyScalar(1 / (v.length() || 1)).lerp(P.look, k).normalize().multiplyScalar(speed);
      } else if (m.owner === 'enemy') {
        speed = Math.min(27, speed + 8 * dt);
        const want = this._d.subVectors(P.chest, m.pos);
        const dist = want.length();
        want.multiplyScalar(1 / (dist || 1));
        const turn = dist > 6 ? 1 - Math.exp(-1.15 * dt) : 0;
        v.multiplyScalar(1 / (v.length() || 1)).lerp(want, turn).normalize().multiplyScalar(speed);
        m.beep -= dt;
        if (m.beep <= 0 && dist < 32) { m.beep = clamp(dist / 55, 0.09, 0.5); SND.play('rocketBeep', m.pos); }
      }
      const step = speed * dt;
      const dir = this._d.copy(v).multiplyScalar(1 / (speed || 1));
      const probe = m.ridden ? step + 2.6 : step + 0.3;
      const h = this._h;
      if (W.raycast(m.pos.x, m.pos.y, m.pos.z, dir.x, dir.y, dir.z, probe, h) && h.box.kind !== 'catch') {
        if (m.ridden) { P.bailRocket(); m.owner = 'player'; }
        else { m.pos.addScaledVector(dir, Math.max(0, h.t - 0.2)); this.explodeRocket(m); continue; }
      }
      m.pos.addScaledVector(v, dt);
      if (m.life <= 0) { this.explodeRocket(m); continue; }
      if (m.owner === 'player' && !m.ridden) {
        let hit = false;
        for (const b of BOTS.list) if (b.alive && b.center.distanceTo(m.pos) < b.def.radius + 0.6) { hit = true; break; }
        if (!hit && BOSS.near(m.pos, 1)) hit = true;
        if (hit) { this.explodeRocket(m); continue; }
      } else if (m.owner === 'enemy' && !m.ridden && m.pos.distanceTo(P.chest) < 1.1) { this.explodeRocket(m); continue; }
      m.smoke -= dt;
      if (m.smoke <= 0) {
        m.smoke = 0.025;
        const bx = m.pos.x - dir.x * 0.7, by = m.pos.y - dir.y * 0.7, bz = m.pos.z - dir.z * 0.7;
        FX.add.spawn(bx, by, bz, -v.x * 0.1, -v.y * 0.1, -v.z * 0.1, 4.2, 1.6, 0.25, 0.22, 0.14);
        FX.soft.spawn(bx, by, bz, rand(-0.4, 0.4), rand(0, 0.8), rand(-0.4, 0.4), 0.18, 0.16, 0.17, 0.18, 0.9, -0.3, 1, 0, 0.9);
      }
    }
    this.syncRockets();
  },
  syncRockets() {
    for (let i = 0; i < this.rockets.length; i++) {
      const m = this.rockets[i];
      if (m.alive) {
        const d = this._g.copy(m.held ? P.look : m.vel).normalize();
        this._q.setFromUnitVectors(this._z, d);
        this._s.setScalar(m.held ? 0.45 : 1);
        this._m.compose(m.pos, this._q, this._s);
      } else this._m.makeScale(0, 0, 0);
      this.rocketMesh.setMatrixAt(i, this._m);
    }
    this.rocketMesh.instanceMatrix.needsUpdate = true;
  },

  /* distance test between a travelling point and the player's capsule */
  hitsPlayer(ax, ay, az, bx, by, bz, radius) {
    const c = P.chest;
    const ex = bx - ax, ey = by - ay, ez = bz - az;
    const l2 = ex * ex + ey * ey + ez * ez || 1e-6;
    const t = clamp(((c.x - ax) * ex + (c.y - ay) * ey + (c.z - az) * ez) / l2, 0, 1);
    const qx = ax + ex * t, qy = ay + ey * t, qz = az + ez * t;
    const cy = clamp(qy, P.pos.y + 0.3, P.pos.y + P.height - 0.15);
    const dx = qx - P.pos.x, dy = qy - cy, dz = qz - P.pos.z;
    return dx * dx + dy * dy + dz * dz < radius * radius;
  },

  blocked(b) {
    // orbiting scrap soaks the shot
    for (let i = this.orbit.length - 1; i >= 0; i--) {
      const p = this.orbit[i];
      if (p.pos.distanceToSquared(b.pos) < 0.5) {
        p.flash = 1; p.heat = Math.min(1, p.heat + 0.35); DEB.writeState(p);
        if (p.heat > 0.9) { this.orbit.splice(i, 1); DEB.release(p, this._g.set(rand(-4, 4), 3, rand(-4, 4))); }
        return true;
      }
    }
    // a held shield covers everything in front of you
    const near = b.pos.distanceTo(P.chest) < 2.1;
    if (!near) return false;
    const d = this._g.subVectors(b.pos, P.chest).normalize();
    if (this.held && this.heldKind === 'shield' && d.dot(P.look) > 0.45) { this.held.flash = 1; return true; }
    // and a full orbit leaves few gaps
    if (this.orbit.length >= 6 && b.pos.distanceTo(P.chest) < 1.6 && Math.random() < this.orbit.length / 14) return true;
    return false;
  },

  updateBolts(dt) {
    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (!b.alive) continue;
      b.life -= dt;
      if (b.life <= 0) { b.alive = false; continue; }
      const p = b.pos, v = b.vel;
      const sp = v.length() || 1;
      const dx = v.x / sp, dy = v.y / sp, dz = v.z / sp;
      const len = sp * dt;
      const ax = p.x, ay = p.y, az = p.z;
      const h = this._h;
      let travel = len, wall = false;
      if (W.raycast(ax, ay, az, dx, dy, dz, len, h) && h.box.kind !== 'catch') { travel = h.t; wall = true; }
      p.set(ax + dx * travel, ay + dy * travel, az + dz * travel);

      if (!b.friendly) {
        if (this.orbit.length || this.held) {
          if (this.blocked(b)) { b.alive = false; FX.sparks(p, -dx, -dy, -dz, 8, 7, 0.6, 2.4, 3.4); SND.play('deflect', p); continue; }
        }
        if (P.alive && this.hitsPlayer(ax, ay, az, p.x, p.y, p.z, 0.46)) {
          if (TIME.real < this.dodgeUntil) { this.perfectDodge(); continue; }
          b.alive = false;
          GAME.hurt(b.dmg, this._g.set(p.x - dx * 6, p.y - dy * 6, p.z - dz * 6));
          continue;
        }
        if (TIME.real < this.dodgeUntil && !this.dodged && this.hitsPlayer(ax, ay, az, p.x, p.y, p.z, 1.5)) this.perfectDodge();
        if (!b.whizzed && p.distanceToSquared(P.eyePos) < 5) { b.whizzed = true; SND.play('deflect', p, 0.4); }
      }
      // blind gunners hit their own side; the player's captured guns hit everything
      if (b.friendly || b.blind) {
        this._o.set(ax, ay, az); this._d.set(dx, dy, dz);
        const hit = BOTS.raycast(this._o, this._d, travel, 0.1, b.by);
        if (hit) {
          b.alive = false;
          const res = BOTS.damage(hit.bot, hit.part, b.friendly ? b.dmg : b.dmg * 1.6, this._d, b.friendly ? 'bullet' : 'enemy', 6);
          FX.sparks(hit.point, -dx, -dy, -dz, 8, 7);
          if (b.friendly && res) HUD.hit(res);
          continue;
        }
        if (b.friendly) { const bh = BOSS.raycast(this._o, this._d, travel); if (bh) { b.alive = false; BOSS.damage(bh, b.dmg, this._d, 'bullet'); HUD.hit('hit'); continue; } }
      }
      if (wall) { b.alive = false; FX.sparks(p, h.nx, h.ny, h.nz, 4, 5, 3.6, 0.5, 1.6); if (Math.random() < 0.3) FX.decal(p, h.nx, h.ny, h.nz, 0.3); continue; }
    }
  },

  /* ---------- PERFECT DODGE ---------- */
  perfectDodgeCheck() {
    this.dodgeUntil = TIME.real + 0.2;
    this.dodged = false;
    let threat = false;
    for (const b of this.bolts) {
      if (!b.alive || b.friendly) continue;
      const rx = P.chest.x - b.pos.x, ry = P.chest.y - b.pos.y, rz = P.chest.z - b.pos.z;
      const v2 = b.vel.lengthSq() || 1;
      const t = (rx * b.vel.x + ry * b.vel.y + rz * b.vel.z) / v2;
      if (t < 0 || t > 0.22) continue;
      const mx = rx - b.vel.x * t, my = ry - b.vel.y * t, mz = rz - b.vel.z * t;
      if (mx * mx + my * my + mz * mz < 1.0) { threat = true; break; }
    }
    if (!threat) for (const m of this.rockets) if (m.alive && m.owner === 'enemy' && !m.held && m.pos.distanceTo(P.chest) < 6) { threat = true; break; }
    if (!threat) for (const b of BOTS.list) if ((b.state === 'leap' || b.state === 'charge' || b.state === 'dive' || b.state === 'melee') && b.center.distanceTo(P.chest) < 4.5 + b.def.radius) { threat = true; break; }
    if (!threat && BOSS.threatening()) threat = true;
    if (threat) this.perfectDodge();
  },
  perfectDodge() {
    if (this.dodged) return;
    this.dodged = true;
    OC.gain(35);
    SND.play('perfect', null);
    FX.screenFlash(0.35, 0.9, 1, 0.22, 4);
    FX.hitstop(0.06);
    FX.ringPuff(P.chest, 0.5, 2.8, 3.6, 7);
    P.dashes = Math.min(MOVE.dashCharges, P.dashes + 1);
    FLOW.move('perfect');
    HUD.toast('PERFECT DODGE');
  },

  /* ---------- KICK and DROPKICK ---------- */
  kick() {
    if (this.kickCool > 0) return;
    this.kickCool = 0.42;
    this.kickT = 0.24;
    VM.kick();
    SND.play('kick', null);
  },
  updateKick(dt) {
    if (this.kickT <= 0) return;
    this.kickT -= dt;
    const speed = P.vel.length();
    const reach = MOVE.kickRange + speed * 0.035;
    let best = null, bd = Infinity;
    for (const b of BOTS.list) {
      if (!b.alive) continue;
      const d = this._d.subVectors(b.center, P.chest);
      const dist = d.length();
      const gap = dist - b.def.radius;
      if (gap > reach || gap >= bd) continue;
      if (d.dot(P.look) / (dist || 1) < 0.42 && gap > 0.7) continue;
      bd = gap; best = b;
    }
    if (best) { this.kickT = 0; this.landKick(best, speed); return; }
    const bh = BOSS.raycast(this._o.copy(P.chest), P.look, reach + 0.5);
    if (bh) {
      this.kickT = 0;
      BOSS.damage(bh, 30 + speed * 7, P.look, 'kick');
      this.kickImpact(bh.point, speed);
      HUD.hit('hit');
      if (!P.grounded) { P.vel.y = Math.max(P.vel.y, 7); P.djumped = false; P.dashes = MOVE.dashCharges; }
      return;
    }
    if (this.kickT <= 0) {
      this._e.copy(P.chest).addScaledVector(P.look, 1.6);
      DEB.impulse(this._e, 1.8, 7 + speed * 0.3, 0.5);
      SND.play('whiff', null);
    }
  },
  kickImpact(point, speed) {
    FX.sparks(point, -P.look.x, 0.5, -P.look.z, 24, 10);
    FX.shockwave(point, 1.8 + speed * 0.05, 0.28, 1.8, 1.0, 0.3, false, 0.03);
    FX.shake(0.2 + Math.min(0.4, speed * 0.012), P.look.x * 0.4, 0, P.look.z * 0.4);
    FX.hitstop(clamp(speed * 0.0028, 0.035, 0.09));
    SND.play('hitMetal', point);
    DEB.impulse(point, 2.5, 6);
  },
  landKick(bot, speed) {
    const look = this._f.copy(P.look);
    const full = speed >= MOVE.dropkickSpeed;
    this.kickImpact(bot.center, speed);
    if (full && bot.def.mass < 3 && !bot.building) {
      this.shatter(bot, look, speed);
      FLOW.move('dropkick');
      HUD.toast('DROPKICK');
      SND.play('detonate', bot.center);
    } else {
      let part = null, pd = Infinity;
      const probe = this._g.copy(P.chest).addScaledVector(look, 1.1);
      for (const q of bot.parts) {
        if (!q.attached || !q.visible) continue;
        const d = q.c.distanceToSquared(probe);
        if (d < pd) { pd = d; part = q; }
      }
      if (part) {
        const res = BOTS.damage(bot, part, 18 + speed * 4.5, look, 'kick', 6 + speed * 0.45);
        if (res) HUD.hit(res);
      }
      if (bot.alive) BOTS.launch(bot, look.x * (7 + speed * 0.65), 4.5 + speed * 0.12, look.z * (7 + speed * 0.65), 1.1);
      FLOW.move(full ? 'dropkick' : 'kick');
    }
    if (!P.grounded) { P.vel.y = Math.max(P.vel.y, 5.5); P.djumped = false; }
  },
  /* the machine comes apart and its parts fly like pins */
  shatter(bot, dir, speed) {
    const parts = bot.parts.slice();
    let n = 0;
    for (const p of parts) {
      if (!p.attached || !p.visible) continue;
      const vel = this._e.copy(dir).multiplyScalar(speed * rand(0.55, 1.0));
      vel.x += rand(-6, 6); vel.y += rand(1, 8); vel.z += rand(-6, 6);
      const piece = BOTS.detach(bot, p, vel, this._g.set(rand(-16, 16), rand(-16, 16), rand(-16, 16)));
      if (piece) { piece.mode = 'proj'; piece.projT = 1.3; piece.heat = 0.5; n++; }
    }
    FX.explosion(bot.center, 0.9, true);
    bot.alive = false;
    GAME.onKill(bot, 'dropkick');
    BOTS.remove(bot);
    return n;
  },

  debrisProjectile(p, dt) {
    const sp = p.vel.length();
    if (sp < 12) return;
    for (let i = BOTS.list.length - 1; i >= 0; i--) {
      const b = BOTS.list[i];
      const reach = b.def.radius + p.rh + 0.25;
      if (Math.abs(p.pos.x - b.center.x) > reach + 1 || Math.abs(p.pos.z - b.center.z) > reach + 1) continue;
      if (p.pos.distanceToSquared(b.center) > (reach + 0.5) ** 2) continue;
      let part = null, pd = Infinity;
      for (const q of b.parts) {
        if (!q.attached || !q.visible) continue;
        const d = q.c.distanceToSquared(p.pos) - q.r * q.r * 0.4;
        if (d < pd) { pd = d; part = q; }
      }
      if (!part) continue;
      const dir = this._d.copy(p.vel).multiplyScalar(1 / sp);
      const dmg = clamp(p.mass * 0.16 + sp * 0.75, 10, p.tag === 'shieldthrow' ? 220 : 70);
      const res = BOTS.damage(b, part, dmg, dir, 'scrap', 10);
      if (res) HUD.hit(res);
      if (b.alive && b.def.mass < 3) BOTS.launch(b, dir.x * 9, 4, dir.z * 9, 0.5);
      FX.sparks(p.pos, -dir.x, 0.4, -dir.z, 10, 8);
      SND.play('clank', p.pos);
      p.vel.multiplyScalar(-0.25); p.vel.y += 3;
      p.mode = 'phys'; p.heat = 0.4;
      return;
    }
    if (BOSS.near(p.pos, p.rh)) {
      BOSS.splash(p.pos, 2.5, clamp(p.mass * 0.2 + sp * 0.9, 12, 80), 'scrap');
      p.vel.multiplyScalar(-0.2); p.mode = 'phys';
      HUD.hit('hit');
    }
  },

  /* ---------- slam, execution, zip strike ---------- */
  slamWave(pos, radius, fall) {
    const c = this._g.set(pos.x, pos.y + 0.4, pos.z);
    for (let i = BOTS.list.length - 1; i >= 0; i--) {
      const b = BOTS.list[i];
      const dx = b.center.x - c.x, dz = b.center.z - c.z, dy = b.center.y - c.y;
      const d = Math.hypot(dx, dz);
      if (d > radius + b.def.radius || Math.abs(dy) > 4.5) continue;
      const k = 1 - clamp(d / (radius + b.def.radius), 0, 1) * 0.6;
      const part = b.parts.find((q) => q.attached && q.visible && (q.role === 'leg' || q.role === 'rotor')) || b.parts.find((q) => q.attached && q.visible);
      this._d.set(dx, 0.5, dz).normalize();
      if (part) BOTS.damage(b, part, (28 + fall * 2.6) * k, this._d, 'slam', 10);
      if (b.alive) BOTS.launch(b, (dx / (d || 1)) * 9 * k, (9 + Math.min(fall, 30) * 0.35) * k, (dz / (d || 1)) * 9 * k, 1.4);
    }
    BOSS.splash(c, radius, 60 + fall * 7, 'slam');
    DEB.impulse(c, radius, 8 + Math.min(fall, 35) * 0.3, 1.1);
    const flat = this._e.set(pos.x, pos.y + 0.15, pos.z);
    FX.shockwave(flat, radius, 0.5, 3, 1.4, 0.35, true, 0.055);
    FX.shockwave(flat, radius * 0.6, 0.35, 1.2, 2.4, 3, true, 0.02);
    FX.dust(pos, radius * 0.45, 30);
    FX.sparks(flat, 0, 1, 0, 40, 13);
    FX.decal(pos, 0, 1, 0, Math.min(8, radius * 0.75));
    LIGHTS.flash(c, 0xff9a40, 180, 0.3, radius * 2.5);
    SND.play('slamImpact', pos, 1 + fall * 0.03);
  },

  execute(bot) {
    const core = BOTS.partByRole(bot, 'core');
    const v = P.vel;
    const dir = this._f.copy(v);
    if (dir.lengthSq() < 1) dir.copy(P.look);
    dir.normalize();
    // keep every bit of speed through the strike
    const sp = Math.max(30, v.length());
    v.copy(dir).multiplyScalar(sp * 0.92); v.y = Math.max(v.y, 0) + 7;
    P.djumped = false; P.dashes = MOVE.dashCharges;
    if (core) {
      const piece = BOTS.detach(bot, core, this._e.copy(v).multiplyScalar(0.55), this._g.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)));
      if (piece) { piece.heat = 1; DEB.writeState(piece); }
    }
    bot.executed = true;
    FX.burst(bot.center, 40, 14, 4.2, 0.3, 2.8, 0.11, 0.55);
    FX.shockwave(bot.center, 3, 0.35, 3, 0.3, 2, false, 0.04);
    FX.hitstop(0.085);
    FX.shake(0.35);
    FX.screenFlash(1, 0.25, 0.8, 0.2, 5);
    SND.play('execute', null);
    VM.execute();
    OC.gain(18);
    BOTS.collapse(bot, dir, 12, 'execute');
    HUD.hit('core');
    HUD.toast('EXECUTION');
    FLOW.move('execute');
  },

  zipStrike(bot, dir) {
    const v = P.vel;
    const speed = v.length();
    let part = null, pd = Infinity;
    for (const q of bot.parts) {
      if (!q.attached || !q.visible) continue;
      const d = q.c.distanceToSquared(P.chest);
      if (d < pd) { pd = d; part = q; }
    }
    if (part) { const res = BOTS.damage(bot, part, 20 + speed * 1.6, dir, 'kick', 10); if (res) HUD.hit(res); }
    if (bot.alive) BOTS.launch(bot, dir.x * 8, 3, dir.z * 8, 0.9);
    v.set(v.x * 0.35, 11, v.z * 0.35);
    VM.kick();
    this.kickImpact(this._e.copy(bot.center), speed);
  },

  /* ---------- the MAG-GAUNTLET ---------- */
  gauntletPress() {
    this.gauntMode = null;
    // a hijacked wasp becomes a thrown weapon
    const t = GRAPPLE.target;
    if (GRAPPLE.state === 'attached' && t.type === 'bot' && t.bot.type === 'wasp' && t.bot.carried) {
      const b = t.bot;
      GRAPPLE.drop();
      b.carried = false; b.thrown = 2.5; b.state = 'thrown'; b.stateT = 0; b.stun = 3;
      b.vel.copy(P.look).multiplyScalar(48).addScaledVector(P.vel, 0.3);
      P.vel.y = Math.max(P.vel.y, 8); P.djumped = false; P.dashes = MOVE.dashCharges;
      SND.play('throwIt', null); VM.gauntlet(); FLOW.move('hijack'); HUD.toast('WASP HIJACK');
      this.gauntMode = 'done';
      return;
    }
    if (BOSS.tryGrip()) { this.gauntMode = 'done'; return; }
    if (this.held) { this.useHeld(); this.gauntMode = 'done'; return; }
    // catch a rocket
    let rocket = null, rd = 9;
    for (const m of this.rockets) {
      if (!m.alive || m.ridden || m.held || m.owner === 'player') continue;
      const d = this._d.subVectors(m.pos, P.eyePos);
      const dist = d.length();
      if (dist < rd && (d.dot(P.look) / (dist || 1) > 0.55 || dist < 3)) { rd = dist; rocket = m; }
    }
    if (rocket) {
      rocket.held = true; this.heldRocket = rocket; this.gauntMode = 'rocket';
      SND.play('catchIt', null); VM.gauntlet(); FX.shake(0.15); FX.hitstop(0.05);
      FX.sparks(rocket.pos, 0, 1, 0, 16, 6, 0.6, 2.4, 3.4);
      HUD.toast('CAUGHT  -  release to throw');
      return;
    }
    if (this.tryRip() || BOSS.tryRip() || this.tryPickup()) { this.gauntMode = 'done'; VM.gauntlet(); return; }
    // otherwise: magnetise
    this.magnet = true; this.gauntMode = 'orbit'; this.orbitT = 0;
    SND.play('catchIt', null, 0.4);
    // and a swat for anything in your face
    for (const b of BOTS.list) {
      const d = this._d.subVectors(b.center, P.chest);
      const dist = d.length();
      if (dist - b.def.radius < 1.4 && d.dot(P.look) / (dist || 1) > 0.4) {
        const part = b.parts.find((q) => q.attached && q.visible && q.role !== 'core') || b.parts.find((q) => q.attached);
        d.multiplyScalar(1 / (dist || 1));
        if (part) { const res = BOTS.damage(b, part, 26, d, 'kick', 8); if (res) HUD.hit(res); }
        if (b.alive) BOTS.launch(b, d.x * 11, 4, d.z * 11, 0.6);
        VM.gauntlet(); FX.hitstop(0.035); SND.play('hitMetal', b.center);
        break;
      }
    }
  },

  /* rip a shield, or a damaged part, off a living machine */
  tryRip() {
    const o = this._o.copy(P.eyePos), d = P.look;
    const hit = BOTS.raycast(o, d, 7.5, 0.25);
    if (!hit) return false;
    const bot = hit.bot;
    let part = hit.part;
    const ripable = (q) => q.attached && q.visible && q.role !== 'core' && q.role !== 'torso' && (q.role === 'shield' || q.hp < q.max * 0.72);
    if (!ripable(part)) {
      part = null;
      let pd = 2.6;
      for (const q of bot.parts) {
        if (!ripable(q)) continue;
        const dist = q.c.distanceTo(hit.point);
        if (dist < pd) { pd = dist; part = q; }
      }
    }
    if (!part) return false;
    const dir = this._f.subVectors(P.chest, part.c).normalize();
    const isShield = part.role === 'shield', isGun = part.role === 'gun' || part.role === 'rocket';
    SND.play('rip', part.c);
    FX.sparks(part.c, dir.x, dir.y, dir.z, 30, 11);
    FX.hitstop(0.06);
    FX.shake(0.2);
    const piece = BOTS.sever(bot, part, dir, 9, true);
    BOTS.launch(bot, -dir.x * 3, 2, -dir.z * 3, 0.8);
    OC.gain(6);
    HUD.hit('sever');
    if (piece && (isShield || isGun)) this.hold(piece, isShield ? 'shield' : 'gun');
    else if (piece) piece.vel.copy(dir).multiplyScalar(11);
    FLOW.move('rip');
    return true;
  },

  tryPickup() {
    const e = P.eyePos, look = P.look;
    let best = null, bs = Infinity;
    const pool = DEB.pool;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.alive || p.mode !== 'phys') continue;
      if (p.shape !== SH.shield && p.shape !== SH.gunBody && p.shape !== SH.rocketPod) continue;
      const dx = p.pos.x - e.x, dy = p.pos.y - e.y, dz = p.pos.z - e.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 7) continue;
      const dot = (dx * look.x + dy * look.y + dz * look.z) / (dist || 1);
      if (dot < 0.88) continue;
      const score = (1 - dot) * 30 + dist * 0.1;
      if (score < bs) { bs = score; best = p; }
    }
    if (!best) return false;
    this.hold(best, best.shape === SH.shield ? 'shield' : 'gun');
    SND.play('catchIt', null);
    return true;
  },

  hold(piece, kind) {
    DEB.control(piece, 'held');
    this.held = piece; this.heldKind = kind;
    this.heldAmmo = kind === 'gun' ? 4 : 1;
    HUD.toast(kind === 'shield' ? 'SHIELD  -  right mouse throws, C to surf it' : 'CAPTURED GUN  -  right mouse fires it');
  },

  useHeld() {
    const p = this.held;
    if (!p) return;
    VM.gauntlet();
    if (this.heldKind === 'shield') {
      this.held = null; this.heldKind = null;
      p.pos.copy(P.eyePos).addScaledVector(P.look, 1.4);
      DEB.release(p, this._e.copy(P.look).multiplyScalar(42).addScaledVector(P.vel, 0.4), 'proj');
      p.projT = 1.6; p.tag = 'shieldthrow'; p.ang.set(0, 22, 0);
      SND.play('throwIt', null);
      return;
    }
    const from = this._g.copy(p.pos).addScaledVector(P.look, 0.5);
    const aimAt = this.trace(P.eyePos, P.look, 120, 0.1);
    const target = aimAt ? aimAt.point : this._f.copy(P.eyePos).addScaledVector(P.look, 80);
    const dir = this._f.subVectors(target, from).normalize();
    if (p.shape === SH.rocketPod) this.playerRocket(from, dir);
    else {
      for (let k = 0; k < 6; k++) {
        const d = this._e.copy(dir);
        d.x += rand(-0.025, 0.025); d.y += rand(-0.025, 0.025); d.z += rand(-0.025, 0.025); d.normalize();
        this.playerBolt(from, d);
      }
      SND.play('shotgun', null);
    }
    LIGHTS.flash(from, 0x66dfff, 40, 0.1, 12);
    FX.shake(0.12);
    this.heldAmmo--;
    if (this.heldAmmo <= 0) {
      this.held = null; this.heldKind = null;
      DEB.release(p, this._e.copy(P.look).multiplyScalar(16), 'proj');
      p.projT = 1;
    }
  },

  gauntletRelease() {
    if (this.heldRocket) {
      const m = this.heldRocket;
      this.heldRocket = null;
      if (m.alive) {
        m.held = false; m.owner = 'player'; m.life = 5;
        m.pos.copy(P.eyePos).addScaledVector(P.look, 1.3);
        m.vel.copy(P.look).multiplyScalar(48);
        SND.play('throwIt', null); VM.gauntlet(); FLOW.move('hijack');
      }
    }
    if (this.orbit.length) this.fireOrbit();
    this.magnet = false;
    this.gauntMode = null;
  },

  fireOrbit() {
    const aimAt = this.trace(P.eyePos, P.look, 90, 0.2);
    const target = this._f.copy(aimAt ? aimAt.point : this._f.copy(P.eyePos).addScaledVector(P.look, 40));
    const n = this.orbit.length;
    for (const p of this.orbit) {
      if (!p.alive) continue;
      // converge on the crosshair from a short spread in front of the visor
      p.pos.copy(P.eyePos).addScaledVector(P.look, 1.3);
      p.pos.x += rand(-0.5, 0.5); p.pos.y += rand(-0.4, 0.3); p.pos.z += rand(-0.5, 0.5);
      const d = this._e.subVectors(target, p.pos).normalize();
      d.x += rand(-0.05, 0.05); d.y += rand(-0.04, 0.05); d.z += rand(-0.05, 0.05); d.normalize();
      d.multiplyScalar(rand(48, 62)).addScaledVector(P.vel, 0.3);
      DEB.release(p, d, 'proj');
      p.projT = 1.4; p.heat = 0.6; p.ang.set(rand(-15, 15), rand(-15, 15), rand(-15, 15));
    }
    this.orbit.length = 0;
    SND.play('shotgun', null);
    VM.fire(2);
    FX.shake(0.15 + n * 0.02, -P.look.x, -P.look.y, -P.look.z);
    this._e.copy(P.eyePos).addScaledVector(P.look, 1.6);
    FX.shockwave(this._e, 1.6 + n * 0.1, 0.25, 0.4, 1.8, 2.8, false, 0.03);
    LIGHTS.flash(this._e, 0x66dfff, 70, 0.14, 14);
    if (!P.grounded) P.vel.addScaledVector(P.look, -0.5 * n);
    FLOW.move('shotgun');
  },

  updateGauntlet(dt) {
    if (Input.buffered('gaunt', 0.15)) { Input.consume('gaunt'); this.gauntletPress(); }
    if (this.gauntMode && !Input.held.gaunt) this.gauntletRelease();
    if (this.heldRocket && !this.heldRocket.alive) this.heldRocket = null;

    if (this.magnet && this.orbit.length < 12) {
      this.orbitT -= dt;
      if (this.orbitT <= 0) {
        this.orbitT = 0.055;
        const piece = DEB.nearest(P.chest, 10, this.orbitFilter);
        if (piece) {
          DEB.control(piece, 'orbit');
          piece.heat = 0;
          this.orbit.push(piece);
          SND.play('orbit', null, this.orbit.length / 12);
        }
      }
    }
    const n = this.orbit.length;
    for (let i = n - 1; i >= 0; i--) {
      const p = this.orbit[i];
      if (!p.alive) { this.orbit.splice(i, 1); continue; }
      const a = TIME.real * 4.2 + (i / Math.max(1, n)) * TAU;
      const rad = 1.55 + (i % 3) * 0.12;
      const tx = P.pos.x + Math.cos(a) * rad + P.vel.x * 0.02, tz = P.pos.z + Math.sin(a) * rad + P.vel.z * 0.02;
      const ty = P.pos.y + 0.75 + Math.sin(a * 2 + i) * 0.35 + (i % 2) * 0.25;
      const k = 1 - Math.exp(-16 * dt);
      p.pos.x = lerp(p.pos.x, tx, k); p.pos.y = lerp(p.pos.y, ty, k); p.pos.z = lerp(p.pos.z, tz, k);
      this._q.setFromAxisAngle(UP, dt * 5);
      p.q.premultiply(this._q);
      // shrunk while orbiting so they shield without blinding
      const shrink = Math.min(1, 0.42 / Math.max(0.1, p.rh));
      this._m.compose(p.pos, p.q, this._s.copy(p.s).multiplyScalar(shrink));
      PARTS.setMatrix(p.shape, p.slot, this._m);
      PARTS.setState(p.shape, p.slot, p.dmg, p.heat, 0.5, 0);
    }

    const h = this.held;
    if (h) {
      if (!h.alive) { this.held = null; this.heldKind = null; }
      else {
        const e = P.eyePos, f = P.look, r = P.right;
        const shield = this.heldKind === 'shield';
        const side = shield ? 0.95 : 0.55, down = shield ? 0.55 : 0.42, ahead = shield ? 1.25 : 0.95;
        h.pos.set(e.x + f.x * ahead - r.x * side, e.y + f.y * ahead - down, e.z + f.z * ahead - r.z * side);
        this._e.set(0, 0, 0);
        h.q.setFromEuler(EUL.set(shield ? 0 : P.pitch, P.yaw + PI + (shield ? 0.45 : 0), 0, 'YXZ'));
        if (!shield) { SURF_TILT.setFromAxisAngle(SURF_X, H); h.q.multiply(SURF_TILT); }
        this._m.compose(h.pos, h.q, this._s.copy(h.s).multiplyScalar(shield ? 0.34 : 0.45));
        PARTS.setMatrix(h.shape, h.slot, this._m);
        PARTS.setState(h.shape, h.slot, h.dmg, 0, 0.8, h.flash);
        h.flash = Math.max(0, h.flash - dt * 6);
        if (shield && Input.buffered('slide') && P.state !== 'swing' && P.state !== 'zip') {
          Input.consume('slide');
          this.held = null; this.heldKind = null;
          h.pos.set(P.pos.x, P.pos.y, P.pos.z);
          DEB.release(h, ZERO3);
          P.startSurf(h);
        }
      }
    }
  },
  orbitFilter(p) { return p.rh < 1.0 && p.mass < 260; },

  /* ---------- per tick, on the player's clock ---------- */
  update(dt) {
    const h = this.halo, L = this.lance;
    if (this.switchT > 0) this.switchT -= dt;
    if (h.cool > 0) h.cool -= dt;
    if (L.cool > 0) L.cool -= dt;
    if (this.event.cool > 0) { this.event.cool -= dt; if (this.event.cool <= 0) SND.play('ready', null, 0.6); }
    if (this.kickCool > 0) this.kickCool -= dt;

    if (!P.alive) return;
    if (Input.buffered('w1')) { Input.consume('w1'); this.select(0); }
    if (Input.buffered('w2')) { Input.consume('w2'); this.select(1); }
    if (Input.buffered('w3')) { Input.consume('w3'); this.select(2); }
    if (Input.buffered('overclock')) { Input.consume('overclock'); OC.toggle(); }
    if (Input.buffered('kick')) { Input.consume('kick'); this.kick(); }

    this.updateGauntlet(dt);
    this.updateKick(dt);

    // HALO cools slowly on its own
    h.idle += dt;
    if (!h.venting && h.idle > 0.35 && h.heat > 0) h.heat = Math.max(0, h.heat - 22 * dt);
    if (this.current === 0 && Input.buffered('vent') && !h.venting) { Input.consume('vent'); this.startVent(false); }
    this.updateVent(dt);

    const ready = this.switchT <= 0;
    if (this.current === 0) {
      if (ready && Input.held.fire && h.cool <= 0 && !h.venting) this.fireHalo();
    } else if (this.current === 1) {
      if (ready && L.cool <= 0) {
        if (Input.held.fire) {
          if (!L.charging) { L.charging = true; L.charge = 0; }
          const was = L.charge;
          L.charge = Math.min(1, L.charge + dt / 0.95);
          if (was < 1 && L.charge >= 1) SND.play('ready', null);
        } else if (L.charging) {
          const power = L.charge;
          L.charging = false; L.charge = 0;
          this.fireLance(Math.max(0.15, power));
        }
      }
    } else if (this.current === 2) {
      if (ready && Input.buffered('fire')) {
        if (this.event.cool <= 0) { Input.consume('fire'); this.fireEvent(); }
        else { Input.consume('fire'); SND.play('empty', null); }
      }
    }
    SND.loop('charge', L.charging ? 0.05 + L.charge * 0.16 : 0, 90 + L.charge * 420);
    if (L.charging && L.charge > 0.2 && Math.random() < dt * 40 * L.charge) {
      const mz = VM.muzzleWorld(this._e);
      const a = rand(0, TAU), r = 0.35;
      FX.add.spawn(mz.x + Math.cos(a) * r, mz.y + Math.sin(a) * r, mz.z, -Math.cos(a) * 2 + P.vel.x, -Math.sin(a) * 2 + P.vel.y, P.vel.z, 0.5, 2.4, 3.6, 0.02, 0.17, 0, 0, 0.03);
    }
  },

  /* ---------- per tick, on the world's clock ---------- */
  updateWorld(dt, time) {
    for (let i = 0; i < this.shots.length; i++) {
      const s = this.shots[i];
      if (!s.alive) continue;
      s.life -= dt;
      const sp = s.vel.length() || 1;
      const dir = this._d.copy(s.vel).multiplyScalar(1 / sp);
      const step = sp * dt;
      let open = s.life <= 0;
      const h = this._h;
      if (W.raycast(s.pos.x, s.pos.y, s.pos.z, dir.x, dir.y, dir.z, step + 0.8, h) && h.box.kind !== 'catch') {
        s.pos.addScaledVector(dir, Math.max(0, h.t - 2.0)); open = true;
      } else {
        s.pos.addScaledVector(s.vel, dt);
        if (BOTS.raycast(s.pos, dir, 0.5, 0.6) || BOSS.near(s.pos, 1)) open = true;
      }
      FX.add.spawn(s.pos.x, s.pos.y, s.pos.z, 0, 0, 0, 1.8, 0.4, 3.6, 0.45, 0.12);
      FX.add.spawn(s.pos.x, s.pos.y, s.pos.z, rand(-3, 3), rand(-3, 3), rand(-3, 3), 3, 1.6, 3.6, 0.06, 0.25, 0, 2, 0.04);
      if (open) { s.alive = false; this.openSingularity(s.pos); }
    }
    this.updateSingularities(dt, time);
    this.updateRockets(dt);
    this.updateBolts(dt);
  },

  /* drawn every rendered frame */
  draw() {
    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (!b.alive) continue;
      const sp = b.vel.length() || 1;
      const len = Math.min(1.7, sp * 0.035);
      this._g.copy(b.pos).addScaledVector(b.vel, -len / sp);
      FX.beams.line(this._g, b.pos, b.r, b.g, b.b, 0.11, 1);
    }
  },
};

/* ============================ OVERCLOCK ============================ */
const OC = {
  meter: 0, active: false, t: 0, list: [], blend: 0,
  reset() { this.meter = 0; this.list.length = 0; this.active = false; this.blend = 0; SND.setSlowmo(false); MUSIC.duck(false); },
  gain(v) {
    if (this.active) return;
    const was = this.meter;
    this.meter = Math.min(100, this.meter + v);
    if (was < 50 && this.meter >= 50) { SND.play('ready', null); HUD.toast('OVERCLOCK READY  -  F'); }
  },
  toggle() {
    if (this.active) { this.end(); return; }
    if (this.meter < 50) { SND.play('empty', null); return; }
    this.active = true; this.t = 0;
    SND.play('ocStart', null);
    SND.setSlowmo(true); MUSIC.duck(true);
    FX.screenFlash(0.6, 0.85, 1, 0.3, 3);
    HUD.toast('OVERCLOCK');
  },
  add(bot, part) {
    for (const e of this.list) if (e.part === part) return;
    this.list.push({ bot, part });
  },
  update(rdt) {
    this.blend = damp(this.blend, this.active ? 1 : 0, 9, rdt);
    if (!this.active) return;
    this.t += rdt;
    this.meter = Math.max(0, this.meter - rdt * 15);
    if (this.meter <= 0) this.end();
  },
  /* time snaps back and every stored blow lands in the same instant */
  end() {
    if (!this.active) return;
    this.active = false;
    SND.setSlowmo(false); MUSIC.duck(false);
    SND.play('ocEnd', null);
    const list = this.list.splice(0);
    let kills = 0;
    for (const e of list) {
      const p = e.part, amount = p.pending;
      p.pending = 0;
      if (!e.bot.alive || !p.attached || amount <= 0) continue;
      const res = BOTS.damage(e.bot, p, amount, p.pendDir, 'oc', 13);
      FX.glow(p.c, 3.8, 0.6, 3, 0.7, 0.14);
      if (res === 'core') kills++;
    }
    BOSS.flushOverclock();
    if (list.length) {
      FX.screenFlash(1, 0.6, 0.95, 0.35, 3);
      FX.shake(0.5);
      FX.hitstop(0.09);
      if (kills) HUD.hit('core');
    }
  },
  worldScale() { return this.active ? 0.15 : 1; },
  playerScale() { return this.active ? 0.6 : 1; },
};

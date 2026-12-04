// ---------------------------------------------------------------------------
// pose.js — evaluate the battle at one instant: ship transforms and materials,
// every live weapon, explosion, engine, shield, light and lens.
// ---------------------------------------------------------------------------
const _va = V3(), _vb = V3(), _vc = V3();

function missileGeometry() {
  const g = new Geo();
  g.cyl(V3(-3.6, 0, 0), V3(2.4, 0, 0), 0.55, 0.55, 10, MAT.GUN, true, { p1: 0.3 });
  g.cyl(V3(2.4, 0, 0), V3(4.4, 0, 0), 0.55, 0.05, 10, MAT.BARE);
  g.cyl(V3(-4.2, 0, 0), V3(-3.6, 0, 0), 0.42, 0.5, 10, MAT.BLACK, true, { p1: 1 });
  g.cyl(V3(0.8, 0, 0), V3(1.4, 0, 0), 0.58, 0.58, 10, MAT.HAZARD);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.78;
    g.box(1.5, 1.1, 0.09, matAt(-2.8, Math.cos(a) * 0.95, Math.sin(a) * 0.95, a, 0, 0), MAT.DARK, 0.02);
  }
  return g.build();
}

Object.assign(Battle.prototype, {
  // The film camera must never fly through the ice: drop every ambient boulder
  // that comes within a couple of its own radii of the lens during the chase.
  _clearCameraLane() {
    const eyes = [];
    for (let t = 24; t < 34; t += 1 / 120) eyes.push(Shots.camera(t, this).pos.clone());
    const field = this.boulders;
    const before = field.rocks.length;
    field.rocks = field.rocks.filter((r) => r.hideAt !== undefined || eyes.every((e) => e.distanceToSquared(r.pos) > (r.r * 2.3 + 4) ** 2));
    console.log('init lens clearance removed ' + (before - field.rocks.length) + ' boulders');
  },

  initPose() {
    this._clearCameraLane();
    const u = makeShipUniforms({ uDetail: { value: 0.05 } });
    this.missileMesh = instanced(missileGeometry(), makeShipMaterial('kharr', u, { INSTDATA: 1 }), new Array(140).fill(new THREE.Matrix4()), []);
    this.engine.register(this.missileMesh);
    const ringCentre = lensCentre();
    this.swarm.place(toWorld(arkXf(38.5), V3(80, -30, 40)), ringCentre, AXIS);
    this.lensDisc.position.copy(ringCentre);
    this.lensDisc.quaternion.copy(BL_Q);
    this.lensDisc.scale.setScalar(740);
    this._m4 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._one = V3(1, 1, 1);
  },

  _setShip(ship, xf, visible = true) {
    const g = ship.group;
    g.visible = visible;
    if (!visible) return false;
    g.position.copy(xf.p);
    g.quaternion.copy(xf.q);
    g.scale.setScalar(xf.scale ?? 1);
    ship.xf = xf;
    ship.uniforms.uSunLocal.value.copy(SUN_DIR).applyQuaternion(this._q.copy(xf.q).invert());
    if (ship.uniforms.uUnfold) ship.uniforms.uUnfold.value = xf.unfold ?? 1;
    return true;
  },

  _scars(ship, t) {
    const list = this.scars.get(ship);
    const u = ship.uniforms;
    let n = 0;
    if (list) {
      for (let i = list.length - 1; i >= 0 && n < 8; i--) {
        const s = list[i];
        if (s.t > t) continue;
        u.uScar.value[n].set(s.local.x, s.local.y, s.local.z, s.r);
        u.uScarT.value[n] = s.t;
        n++;
      }
    }
    for (; n < 8; n++) u.uScar.value[n].w = 0;
  },

  // slew and recoil every turret of one mesh pair toward its aim point
  _turrets(group, xf, t, aimPoint, slewStart, ownerKey) {
    const turrets = group.userData.turrets;
    const base = group.userData.turretBase, barrels = group.userData.turretBarrels;
    const local = aimPoint.clone().sub(xf.p).applyQuaternion(this._q.copy(xf.q).invert());
    for (let i = 0; i < turrets.length; i++) {
      const tu = turrets[i];
      const j = hashI(tu.id, 41);
      const s = smoother(slewStart + j * 0.16, slewStart + 1.45 + j * 0.16, t);
      const n = tu.n;
      // rest: trained outboard on the broadside
      const rest = Math.abs(n.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0).cross(n).multiplyScalar(Math.sign(n.z) || 1).normalize().lerp(V3(n.x, 0, n.z), 0.4).normalize();
      if (Math.abs(n.y) <= 0.9) rest.set(0.25, 1, 0).normalize();
      const aim = local.clone().sub(tu.pos).normalize();
      // project onto the turret ring for traverse, keep a little elevation
      const flat = (v) => v.clone().addScaledVector(n, -v.dot(n)).normalize();
      const a = flat(rest), b = flat(aim);
      const ang = Math.atan2(a.clone().cross(b).dot(n), a.dot(b));
      const yawDir = a.applyAxisAngle(n, ang * s);
      const elev = clamp(Math.asin(clamp(aim.dot(n), -1, 1)), -0.04, 0.75) * s + 0.08 * (1 - s);
      base.setMatrixAt(i, frameMatrix(tu.pos, n, yawDir, tu.scale, this._m4));
      const dir = yawDir.clone().multiplyScalar(Math.cos(elev)).addScaledVector(n, Math.sin(elev));
      const up = n.clone().addScaledVector(dir, -n.dot(dir)).normalize();
      let recoil = 0;
      const ft = this.fireTimes.get(ownerKey + ':' + tu.id);
      if (ft) for (const f of ft) if (t >= f && t < f + 1) recoil = Math.max(recoil, Math.exp(-(t - f) * 6));
      const pivot = tu.pos.clone().addScaledVector(n, 6.2 * tu.scale).addScaledVector(dir, -3.4 * recoil * tu.scale);
      barrels.setMatrixAt(i, frameMatrix(pivot, up, dir, tu.scale, this._m4));
    }
    base.instanceMatrix.needsUpdate = true;
    barrels.instanceMatrix.needsUpdate = true;
  },

  _plume(xf, local, dirLocal, radius, length, throttle, seed, kind = 0) {
    this.plumes.add(toWorld(xf, local), dirWorld(xf, dirLocal), radius, length, throttle, seed, kind);
  },
  // short white cold-gas puffs, fired in bursts
  _rcs(xf, t, seed, points, size, rate = 3) {
    const slot = Math.floor(t * rate + hashI(seed, 3) * 7);
    const a = t * rate + hashI(seed, 3) * 7 - slot;
    if (hashI(slot, seed) > 0.34 || a > 0.45) return;
    const pt = points[Math.floor(hashI(slot, seed + 5) * points.length)];
    const f = Math.sin((a / 0.45) * Math.PI);
    this._plume(xf, pt[0], pt[1], size * 0.45, size * (4 + 5 * a), f, hashI(slot, 9) * 9, 1);
  },

  _drives(ship, xf, t, n, spacing, radius, intensity, hue = 0) {
    for (let k = 0; k < n; k++) {
      const p = toWorld(xf, _va.copy(ship.drive).add(_vb.set(-k * spacing, 0, 0)));
      this.drive.add(p, xf.q, radius * (xf.scale ?? 1) * (1 - k * 0.14), intensity * (1 - k * 0.22), k * 0.31 + hashI(ship.group.id, 2), hue);
    }
  },

  // ---------------------------------------------------------------- explosions
  _explosion(e, t, camPos) {
    const age = t - e.t;
    if (age < 0 || age > e.dur * 1.05) return;
    const k = age / e.dur;
    const p = _vc.copy(e.p).addScaledVector(e.v, age);
    const grow = 1 - Math.exp(-age * (e.r > 100 ? 4.5 : 11));
    const R = e.r * (0.22 + 0.95 * grow + 0.55 * k);
    const temp = e.temp * (0.34 + 0.66 * Math.exp(-k * 3.1));
    const fade = 1 - sstep(0.7, 1.0, k);
    this.volumes.ball(p, camPos, { radius: R, age: clamp(k), temp, soot: e.soot * (0.5 + k * 1.4), bright: fade * (e.flak ? 0.12 : 0.17), seed: e.seed, vapour: 0 });
    const flash = Math.max(0, 1 - age / (e.r > 100 ? 0.3 : 0.11));
    if (flash > 0) this.glow.point(p, e.r * 4.2, [1.0, 0.93, 0.84], 11 * flash * flash * Math.min(1.5, e.light + 0.4), 2, e.r * 2);
    const hot = Math.exp(-age * 3.2);
    this.glow.point(p, e.r * 2.4, blackbodyJS(temp), 0.65 * hot * fade, 1, e.r * 1.5);
    if (e.shock) {
      const rs = e.r * 0.9 + (e.shockV || e.r * 14) * age;
      this.volumes.shell(p, camPos, rs, [0.7, 0.78, 1.0], 0.17 * Math.exp(-age * 3.8) * Math.min(1.6, e.light), e.seed, 4);
    }
    const li = e.light * Math.exp(-age * 3.0) * (1 - sstep(0.8, 1.05, k));
    if (li > 0.01) this.lights.add(p.clone(), blackbodyJS(Math.max(2200, temp)), 90 * li, e.r * 0.75, e.r * 38);
  },

  // ------------------------------------------------------------------- weapons
  _slugs(t, cam) {
    const g = this.glow;
    for (const s of this.slugs) {
      const a = t - s.t0;
      if (a < 0 || a > s.life + 0.4) continue;
      const end = Math.min(a, s.life);
      if (a <= s.life) {
        const head = _va.copy(s.p0).addScaledVector(s.v, end);
        const far = clamp(head.distanceTo(cam) / 4500, 1, 3.2);
        const tail = _vb.copy(s.p0).addScaledVector(s.v, Math.max(0, end - 0.0075 * far));
        // never thinner than a couple of pixels of light on the longest lenses
          const wide = Math.max(1.4 * s.size, head.distanceTo(cam) * 0.0003);
          g.add(tail, head, wide, [1.0, 0.62, 0.24], 36 * Math.sqrt(far), 0, 2);
        g.point(head, Math.max(10 * s.size, head.distanceTo(cam) * 0.0011), [1.0, 0.46, 0.16], 1.7 + (far - 1) * 0.8, 1, 4);
        if (head.distanceToSquared(cam) < 9e6) this.lights.add(head.clone(), [1.0, 0.55, 0.2], 7, 3, 130);
      }
      // ionised trail that fades behind the round
      let t1 = end;
      for (let k = 0; k < 4; k++) {
        const t2 = Math.max(0, t1 - 0.016 - k * 0.007);
        if (t1 <= t2) break;
        const b = Math.exp(-(a - t1) * 11) * (1 - k / 5);
        if (b > 0.01) {
          g.add(_va.copy(s.p0).addScaledVector(s.v, t2), _vb.copy(s.p0).addScaledVector(s.v, t1), (0.8 + k * 0.35) * s.size, k < 2 ? [1.0, 0.45, 0.3] : [0.55, 0.45, 1.0], 4.2 * b, 4, 2);
        }
        t1 = t2;
      }
    }
  },

  _missiles(t, cam) {
    const g = this.glow;
    let n = 0;
    const draw = (m) => {
      const a = t - m.t0;
      if (a < 0 || a > m.life + 1.8) return;
      if (a <= m.life) {
        const head = pathAt(m.path, a, V3());
        const dir = pathAt(m.path, a, V3()).sub(pathAt(m.path, Math.max(0, a - 0.03), _vb)).normalize();
        if (n < 140 && head.distanceToSquared(cam) < 4e6) {
          this.missileMesh.setMatrixAt(n, this._m4.compose(head, quatLook(dir, V3(0, 1, 0), this._q), this._one));
          this.missileMesh.userData.instAttr.array.set([hashI(m.seed, 1), 0, 0, 0], n * 4);
          n++;
        }
        const noz = head.clone().addScaledVector(dir, -4.4);
        const flick = 0.8 + 0.4 * hashI(Math.floor(t * 120) + m.seed, 4);
        const md = noz.distanceTo(cam);
        g.add(_va.copy(noz).addScaledVector(dir, -6.5 * flick), noz, Math.max(0.62, md * 0.00012), [1.0, 0.72, 0.42], 20 * flick, 0, 1);
        g.point(noz, Math.max(4.2, md * 0.0014), [1.0, 0.62, 0.3], 4.2 * flick, 1, 2);
        if (head.distanceToSquared(cam) < 5e5) this.lights.add(noz.clone(), [1.0, 0.65, 0.35], 5, 2.5, 110);
      }
      // faint exhaust trail, gone within half a second
      let t1 = Math.min(a, m.life);
      // from kilometres away the hot end of each trail is what draws the curve
      const mdist = pathAt(m.path, t1, _va).distanceTo(cam);
      const farM = clamp((mdist - 2500) / 6000);
      for (let k = 0; k < 11; k++) {
        const t2 = Math.max(0, t1 - 0.048 * (1 + 2.2 * farM));
        if (t2 >= t1) break;
        const b = Math.max(0, 1 - (a - t2) / (0.62 * (1 + 2.2 * farM)));
        if (b > 0) g.add(pathAt(m.path, t2, _va), pathAt(m.path, t1, _vb), Math.max(0.7 + (a - t2) * 4.2, mdist * 0.00022), [0.62, 0.55, 0.52], (0.34 + 0.5 * farM) * b * b, 4, 3);
        if (farM > 0 && k < 5) g.add(pathAt(m.path, t2, _va), pathAt(m.path, t1, _vb), mdist * 0.00016, [1.0, 0.56, 0.24], 2.4 * farM * (1 - k / 5), 0, 3);
        t1 = t2;
      }
    };
    for (const m of this.missiles) draw(m);
    // the torpedo that opens shot 8
    const tp = this.torpedoPath;
    const dur = TORP_T - tp.t0;
    if (t >= tp.t0 && t < TORP_T) {
      const u = (t - tp.t0) / dur;
      const head = tp.from.clone().lerp(tp.to, u);
      const dir = tp.to.clone().sub(tp.from).normalize();
      this.missileMesh.setMatrixAt(n, this._m4.compose(head, quatLook(dir, V3(0, 1, 0), this._q), V3(3.2, 3.2, 3.2)));
      this.missileMesh.userData.instAttr.array.set([0.5, 0, 0, 0], n * 4);
      n++;
      const noz = head.clone().addScaledVector(dir, -14);
      g.add(noz.clone().addScaledVector(dir, -40), noz, 2.6, [0.75, 0.82, 1.0], 26, 0, 3);
      g.point(noz, 22, [0.7, 0.8, 1.0], 5, 1, 4);
      g.add(noz.clone().addScaledVector(dir, -420), noz.clone().addScaledVector(dir, -40), 4, [0.55, 0.55, 0.62], 0.5, 4, 4);
      this.lights.add(noz, [0.7, 0.8, 1.0], 40, 6, 500);
    }
    this.missileMesh.count = n;
    this.missileMesh.visible = n > 0;
    this.missileMesh.instanceMatrix.needsUpdate = true;
    this.missileMesh.userData.instAttr.needsUpdate = true;
  },

  _lances(t, camPos) {
    for (const L of this.lances) {
      if (t < L.t0 - 0.22 || t > L.t1 + 0.22) continue;
      const a = this.emitterOf(L.sk, L.si, t);
      const txf = targetXf(L.tk, L.ti, t);
      let b = toWorld(txf, L.local);
      const charge = smoother(L.t0 - 0.22, L.t0, t) * (t < L.t0 ? 1 : 0);
      const big = L.sk === 'ark' ? 2 : 1;
      if (charge > 0) this.glow.point(a, 40 * big * charge, C_VEYL, 6 * charge, 2, 20);
      const ramp = smoother(L.t0 - 0.01, L.t0 + 0.05, t) * (1 - smoother(L.t1 - 0.04, L.t1 + 0.16, t));
      if (ramp <= 0) continue;
      if (L.shielded) {
        const h = hitEllipsoid(a, b.clone().sub(a), txf, SHIELD_R[L.tk]);
        if (h) b = a.clone().lerp(b, h.t);
      }
      const flick = 0.85 + 0.3 * hashI(Math.floor(t * 90), L.seed * 100);
      const radius = L.radius * (0.4 + 0.6 * ramp);
      // on a long lens the plasma sheath is what reads: widen it and keep the core fine
      const md = _va.copy(a).lerp(b, 0.5).distanceTo(camPos);
      const wide = Math.max(1, (md * 0.00078) / L.radius);
      const sheath = wide > 1.2 ? { core: [9, 10, 12], inner: [0.1, 0.62, 1.45], outer: [0.6, 0.12, 1.55] } : null;
      this.beams.add(a, b, camPos, radius * wide * 0.9, (ramp * L.gain * flick) / Math.pow(wide, 0.18), L.seed, false, sheath, 0.55 / Math.pow(wide, 0.8));
      if (wide > 1.2) {
        // writhing filaments of plasma around the column
        const frame = Math.floor(t * 30);
        const ar = makeRng((Math.floor(L.seed * 1000) * 131 + frame) >>> 0);
        const axis = _vb.copy(b).sub(a);
        const len = axis.length();
        axis.multiplyScalar(1 / len);
        for (let k = 0; k < 2; k++) {
          const s0 = ar.range(0, 0.7), s1 = s0 + ar.range(0.14, 0.3);
          const p0 = a.clone().addScaledVector(axis, len * s0);
          const p1 = a.clone().addScaledVector(axis, len * s1).add(ar.sphere().multiplyScalar(radius * wide * 5));
          addArc(this.glow, p0, p1, ar, 0.11, 4, Math.max(0.8, md * 0.00011), k === 1 ? [0.55, 0.3, 1.0] : [0.2, 0.7, 1.0], 1.5 * ramp * flick, 0);
        }
      }
      this.glow.point(a, 46 * big, [0.45, 0.8, 1.0], 7 * ramp * flick, 2, 12);
      this.glow.point(b, 70 * big, [0.7, 0.85, 1.0], 9 * ramp * flick, 2, 25);
      this.lights.add(a.clone(), C_VEYL, 16 * ramp, 9 * big, 700 * big, b.clone());
      this.lights.add(b.clone(), [0.7, 0.85, 1.0], 70 * ramp * flick, 12 * big, 900 * big);
    }
  },

  _muzzles(t, cam) {
    for (const m of this.muzzles) {
      const a = t - m.t;
      if (a < 0 || a > 0.26) continue;
      // seen from kilometres off, a broadside still has to read as a flash and a lick of burning gas
      const md = m.p.distanceTo(cam);
      const far = clamp((md - 2500) / 6000);
      if (a > 0.13 && far <= 0) continue;
      if (far > 0) {
        const g2 = 1 - a / 0.26;
        this.glow.point(_va.copy(m.p).addScaledVector(m.dir, m.size * (3 + a * 110)), Math.max(m.size * 2, md * 0.0013) * (0.7 + a * 3.5), [1.0, 0.42, 0.12], 1.5 * g2 * g2 * far, 1, m.size * 3);
      }
      if (a > 0.13) continue;
      const f = 1 - a / 0.13;
      this.glow.point(m.p, Math.max(m.size * 3.4, md * 0.0038), m.color, 15 * f * f, 2, m.size);
      this.glow.add(m.p, _va.copy(m.p).addScaledVector(m.dir, Math.max(m.size, md * 0.00035) * (2.5 + a * 70)), Math.max(m.size * 0.75, md * 0.0003), [1.0, 0.78, 0.48], 20 * f * f, 0, m.size);
      this.lights.add(m.p.clone().addScaledVector(m.dir, 4), [1.0, 0.65, 0.3], 34 * f * f, m.size * 1.3, m.size * 48);
    }
  },

  _heavy(t, camPos) {
    const h = this.heavy;
    const a = t - h.t0;
    if (a < 0 || a > 3.2) return;
    const flight = h.tShield - h.t0;
    const head = h.p0.clone().addScaledVector(h.v, Math.min(a, flight));
    const dir = h.v.clone().normalize();
    // muzzle flash
    const f = Math.max(0, 1 - a / 0.28);
    if (f > 0) {
      this.glow.point(h.p0, 520, [1.0, 0.78, 0.55], 24 * f * f, 2, 90);
      this.glow.add(h.p0, h.p0.clone().addScaledVector(dir, 60 + a * 900), 30, [1.0, 0.72, 0.45], 30 * f * f, 0, 20);
      this.lights.add(h.p0.clone().addScaledVector(dir, 30), [1.0, 0.7, 0.45], 400 * f * f, 45, 3600);
      this.volumes.ball(h.p0.clone().addScaledVector(dir, 25 + a * 260), camPos, { radius: 28 + a * 300, age: clamp(a / 0.3), temp: 6800 - a * 12000, soot: 0.1, bright: f, seed: 2.2 });
    }
    if (a <= flight) {
      this.glow.add(head.clone().addScaledVector(dir, -Math.min(120, a * h.v.length())), head, 8, [1.0, 0.94, 0.86], 70, 0, 8);
      this.glow.point(head, 70, [1.0, 0.52, 0.26], 4.5, 1, 20);
      this.glow.point(head, 28, [1.0, 0.8, 0.6], 14, 1, 10);
      this.lights.add(head.clone(), [1.0, 0.65, 0.4], 160, 25, 1500);
    }
    // ionised trail: a hot filament inside a boiling plasma sheath, wrapped in arcs
    const total = Math.min(a, flight);
    const N = 40;
    const wob = (k, amp) => h.p0.clone().addScaledVector(h.v, k).add(V3(0, fbm1(k * 31, 3) * (a - k + 0.04) * amp, fbm1(k * 31, 9) * (a - k + 0.04) * amp));
    for (let i = 0; i < N; i++) {
      const s0 = (total * i) / N, s1 = (total * (i + 1)) / N;
      const age = a - s1;
      const b = Math.exp(-age * 2.4);
      if (b < 0.02) continue;
      const hot = Math.max(0, 1 - age / 0.45);
      this.glow.add(wob(s0, 14), wob(s1, 14), 5 + age * 34, [0.46, 0.52, 1.0], 3.4 * b * b + 5 * hot * hot, 4, 10);
      this.glow.add(wob(s0, 36), wob(s1, 36), 16 + age * 60, [0.55, 0.36, 1.0], (0.55 * b + 1.1 * hot) * (0.6 + 0.4 * hashI(i, 7)), 1, 16);
      if (hot > 0) this.glow.add(wob(s0, 14), wob(s1, 14), 2.4, [1.0, 0.82, 0.62], 30 * hot * hot, 4, 4);
      // beads of recombining plasma
      if (i % 2 === 0 && b > 0.1) this.glow.point(wob(s1, 50), 7 + age * 16 + 6 * hashI(i, 3), [0.7, 0.75, 1.0], 1.6 * b * hashI(i, 11), 1, 8);
    }
    if (a <= flight + 0.15) {
      const ar = makeRng((0x4ea7 + Math.floor(t * 90) * 7919) >>> 0);
      const len = Math.min(a, flight) * h.v.length();
      const fall = 1 - sstep(flight, flight + 0.15, a);
      for (let k = 0; k < 7; k++) {
        const d1 = len - ar.range(0, Math.min(len, 520));
        const d0 = Math.max(0, d1 - ar.range(40, 130));
        if (d1 - d0 < 5) continue;
        const p0 = h.p0.clone().addScaledVector(dir, d0).add(ar.sphere().multiplyScalar(9));
        const p1 = h.p0.clone().addScaledVector(dir, d1).add(ar.sphere().multiplyScalar(ar.range(6, 20)));
        addArc(this.glow, p0, p1, ar, 0.24, 5, 0.4, k % 3 === 0 ? [0.95, 0.9, 1.0] : [0.42, 0.55, 1.0], 4.2 * fall, 0);
      }
    }
  },

  _lightfall(t, camPos) {
    const pre = smoother(49.45, 50.0, t) * (t < BEAM_T0 ? 1 : 0);
    const c = lensCentre();
    if (pre > 0) {
      this.glow.point(c, 900 * pre, [0.6, 0.85, 1.0], 6 * pre, 2, 200);
      this.lights.add(c.clone(), [0.55, 0.8, 1.0], 120 * pre, 220, 9000);
    }
    const ramp = smoother(BEAM_T0 - 0.03, BEAM_T0 + 0.04, t) * (1 - smoother(BEAM_T1, BEAM_T1 + 0.35, t));
    if (ramp > 0) {
      const xf = dreadXf(t);
      const fx = clamp(cutFrontX(t), -1180, 1230);
      const b = toWorld(xf, V3(fx, 6, 60));
      const d = b.clone().sub(c).normalize();
      const flick = 0.9 + 0.2 * hashI(Math.floor(t * 120), 77);
      this.beams.add(c, b.clone().addScaledVector(d, 20), camPos, 40 * (0.35 + 0.65 * ramp), 2.1 * ramp * flick, 3.1, true, { core: [26, 27, 30], inner: [0.5, 2.3, 3.5], outer: [1.0, 0.38, 2.5] });
      // molten splash where it bites
      this.glow.point(toWorld(xf, V3(fx, 20, 130)), 190, [1.0, 0.72, 0.42], 5 * ramp * flick, 2, 60);
      this.glow.point(b, 380, [0.85, 0.9, 1.0], 8 * ramp * flick, 2, 150);
      this.glow.point(c, 1100, [0.55, 0.8, 1.0], 5 * ramp, 2, 200);
      this.lights.add(c.clone(), [0.55, 0.78, 1.0], 34 * ramp, 420, 7000, b.clone());
      this.lights.add(toWorld(xf, V3(fx, 70, 300)), [0.75, 0.85, 1.0], 52 * ramp * flick, 120, 2000);
    }
    // atmosphere and slag jetting out of the opened hull
    if (t > BEAM_T0 + 0.1 && t < 55.6) {
      const xf = dreadXf(t);
      for (let i = 0; i < 17; i++) {
        const x = 1060 - i * 134 + (hashI(i, 41) - 0.5) * 90;
        const a = t - (50.16 + (CUT_START_X - x) / CUT_SPEED);
        if (a < 0) continue;
        const side = hashI(i, 43) < 0.74 ? 1 : -1;
        const W = profileAt(DREAD_PROFILE, x)[0];
        const dir = V3((hashI(i, 47) - 0.5) * 0.8, (hashI(i, 53) - 0.5) * 1.5, side).normalize();
        const f = Math.exp(-a / 2.4) * (0.55 + 0.45 * hashI(Math.floor(t * 14) + i, 59));
        const len = smoother(0, 0.55, a) * (45 + 150 * hashI(i, 67));
        if (len > 4) this._plume(xf, V3(x, (hashI(i, 71) - 0.5) * 16, side * W * 0.93), dir, 3.5 + 7 * hashI(i, 61), len, 0.75 * f, i * 2.3, 1);
      }
    }

    // the molten trench keeps lighting the wreck
    if (t > BEAM_T0 + 0.1) {
      const heat = Math.exp(-(t - BEAM_T0) / 4.5);
      const xf = dreadXf(t);
      const front = clamp(cutFrontX(t), -1150, 1200);
      for (const z of [190, -190]) {
        this.lights.add(toWorld(xf, V3(CUT_START_X, 0, z)), [1.0, 0.4, 0.1], 22 * heat, 50, 900, toWorld(xf, V3(front, 0, z)));
      }
    }
  },

  _charge(t) {
    const lower = this.dread.lower;
    const coils = lower.userData.coils;
    const arr = coils.userData.instAttr.array;
    const rng = makeRng(Math.floor(t * 30) * 31 + 7);
    const xf = this.dread.xf;
    const decay = t > SHOT_FIRE ? Math.exp(-(t - SHOT_FIRE) * 1.4) : 1;
    let lit = 0;
    for (let k = 0; k < this.dread.coilX.length; k++) {
      // the front runs just ahead of the camera; each ring lights orange and
      // then climbs to white heat
      const tk = 43.05 + k * 0.062;
      const g = smoother(tk, tk + 0.18, t) * (0.46 + 0.54 * smoother(tk + 0.25, tk + 1.9, t)) * decay;
      arr[k * 4 + 2] = g;
      if (g > 0.05) {
        lit = k;
        const surge = smoother(46.7, 47.35, t) * (t < SHOT_FIRE ? 1 : 0);
        if (xf && k % 4 === 1) this.lights.add(toWorld(xf, V3(this.dread.coilX[k], DRIVER.y, 0)), [1.0, 0.36 + 0.5 * g * g, 0.1 + 0.68 * g * g * g], 48 * g * (1 + surge), 22, 620);
        // each ring blooms as it catches
        if (xf && t < SHOT_FIRE + 0.4) {
          const flare = Math.exp(-Math.pow((t - (43.05 + k * 0.062) - 0.2) / 0.22, 2));
          for (let side = -1; side <= 1; side += 2) this.glow.point(toWorld(xf, V3(this.dread.coilX[k], DRIVER.y, side * 37)), 15 + 22 * flare, [1.0, 0.42 + 0.46 * g * g, 0.14 + 0.78 * g * g * g], (1.3 * g + 3.2 * flare + 1.4 * surge) , 1, 1.2);
        }
        // crawling plasma arcs
        if (xf && rng.f() < 0.17 * g * (1 + surge * 2) && t < SHOT_FIRE + 0.5) {
          const x = this.dread.coilX[k];
          const a1 = rng.f() * TAU, a2 = a1 + rng.range(-1.4, 1.4);
          const from = V3(x, DRIVER.y + Math.cos(a1) * 34, Math.sin(a1) * 34);
          const to = rng.f() < 0.55 ? V3(x + 50, DRIVER.y + Math.cos(a2) * 34, Math.sin(a2) * 34)
            : V3(x + rng.range(-60, 60), rng.range(-72, -95), rng.range(-70, 70));
          addArc(this.glow, toWorld(xf, from), toWorld(xf, to), rng, 0.2, 4, 0.45, [0.55, 0.68, 1.0], 15 * g);
        }
        if (xf && surge > 0 && rng.f() < 0.12 * surge) {
          const x = this.dread.coilX[k];
          addArc(this.glow, toWorld(xf, V3(x, DRIVER.y, rng.range(-8, 8))), toWorld(xf, V3(x + rng.range(60, 140), DRIVER.y + rng.range(-8, 8), rng.range(-8, 8))), rng, 0.12, 4, 0.7, [0.85, 0.9, 1.0], 22 * surge, 0.1);
        }
      }
    }
    coils.userData.instAttr.needsUpdate = true;
    return lit;
  },

  _shields(t, state) {
    const cyan = [0.35, 0.8, 1.0], amber = [1.0, 0.55, 0.15];
    for (const [key, sh] of Object.entries(this.shields)) {
      const veyl = key === 'ark' || key.startsWith('lancer');
      const idx = veyl ? (key === 'ark' ? 0 : +key.slice(6)) : (key === 'dread' ? 0 : +key.slice(6));
      const kind = veyl ? (key === 'ark' ? 'ark' : 'lancer') : (key === 'dread' ? 'dread' : 'escort');
      const xf = targetXf(kind, idx, t);
      if (veyl && t < (key === 'ark' ? ARRIVE_ARK + 0.6 : lancerArrive(idx) + 0.4)) { sh.group.visible = false; continue; }
      sh.group.position.copy(xf.p);
      sh.group.quaternion.copy(xf.q);
      const hits = this.hits[key] || [];
      const brk = this.shatterAt[key] ?? 1e9;
      const on = sh.update(t, hits, brk, this.shatterDir[key]);
      if (on && veyl) state.refract = true;
      // flashes and light where rounds strike
      let lit = 0;
      for (const h of hits) {
        const a = t - h.t;
        if (a < 0 || a > 0.4 || h.t > brk) continue;
        const p = toWorld(xf, _va.copy(h.dir).multiply(SHIELD_R[kind]));
        const far = p.distanceTo(this._camPos);
        this.glow.point(p, Math.max(kind === 'ark' ? 60 : 24, far * 0.0042), veyl ? cyan : amber, 3 * Math.exp(-a * 17) + (far > 6000 ? 2.6 * Math.exp(-a * 6) : 0), 2, 12);
        if (lit++ < 3) this.lights.add(p.clone(), veyl ? cyan : amber, 34 * Math.exp(-a * 9), 10, 380);
      }
      if (veyl && t >= brk && t < brk + 0.5) {
        const p = toWorld(xf, _va.copy(this.shatterDir[key]).multiply(SHIELD_R[kind]));
        const f = Math.exp(-(t - brk) * 8);
        this.glow.point(p, kind === 'ark' ? 420 : 110, [0.6, 0.85, 1.0], 2.4 * f, 2, 40);
        this.lights.add(p, [0.55, 0.8, 1.0], 34 * f, kind === 'ark' ? 80 : 30, kind === 'ark' ? 3000 : 1200);
      }
    }
  },

  _warps(t, camPos, state) {
    for (const w of this.warps) {
      const a = t - w.t;
      if (a < -w.pre || a > 1.6) continue;
      const big = w.r > 400;
      // space bends before anything is there
      const R = a < 0 ? w.r * smoother(-w.pre, 0, a) : w.r * Math.exp(-a * (big ? 3.4 : 6)) * (1 - sstep(0.7, 1.1, a));
      if (R > 2 && w.r > 100) state.lenses.push({ pos: w.p, radius: R * 0.82, type: 0 });
      if (a < 0) {
        const f = smoother(-w.pre * 0.5, 0, a);
        this.glow.point(w.p, w.r * 0.55 * f, [0.65, 0.75, 1.0], 5 * f * f, 2, w.r * 0.5);
        this.glow.point(w.p, w.r * 0.16 * f, [0.85, 0.9, 1.0], 11 * f * f * f, 1, w.r * 0.3);
        continue;
      }
      const f = Math.exp(-a * 7);
      this.glow.point(w.p, w.r * (big ? 4.6 : 2.0), [0.72, 0.8, 1.0], (big ? 8 : 2.6) * f, 2, w.r);
      this.glow.point(w.p, w.r * (big ? 1.8 : 1.4), [0.5, 0.42, 1.0], (big ? 1.5 : 0.7) * Math.exp(-a * 3.4), 1, w.r);
      if (w.r > 100) this.volumes.shell(w.p, camPos, w.r * 0.55 + a * w.r * (big ? 4.6 : 6), [0.55, 0.62, 1.0], 0.22 * Math.exp(-a * 6.0), w.r, 4);
      this.lights.add(w.p.clone(), [0.62, 0.74, 1.0], (big ? 330 : 80) * f, w.r * 0.6, big ? 26000 : w.r * 24);
    }
  },

  // =================================================================== the pose
  pose(t, engine) {
    const sim = BT.sim(t);
    const shot = shotIndex(t);
    GLOBAL_U.uTime.value = sim;
    FX_U.uShutter.value = Math.max(0.00025, (engine.baseShutter || 1 / 120) * BT.rate(t));
    const cam = Shots.camera(t, this);
    const camPos = cam.pos;
    this._camPos = camPos;
    this.lights = engine.lights;
    this.lights.clear();
    this.glow.reset();
    this.volumes.reset();
    this.beams.reset();
    this.plumes.reset();
    this.drive.reset();
    // every ship starts each frame from the same state, so no frame can inherit
    // anything from whichever frame happened to be drawn before it
    for (const s of this.ships) {
      s.group.visible = false;
      const u = s.uniforms;
      u.uHit.value = 0;
      u.uActivity.value = 0;
      u.uHeat.value = 0;
      for (const v of u.uScar.value) v.w = 0;
      if (s.canopy) s.canopy.material.uniforms.uNumRefl.value = 0;
    }
    for (const k in this.shields) this.shields[k].group.visible = false;
    this.lensDisc.visible = false;
    this.missileMesh.visible = false;

    const state = {
      worldTime: sim, cam, lenses: [], refract: false, distort: true, haze: cam.haze || 0, ringNear: cam.ringNear || 0.01,
      grade: cam.grade, sunVis: cam.sunVis ?? 1, starGain: cam.starGain ?? 1, dawn: cam.dawn, shadow: null,
    };
    const sc = cam.shadowC || camPos.clone().addScaledVector(cam.fwd, cam.shadowR || 300);
    const sr = cam.shadowR || 300;
    state.shadow = [{ c: cam.nearC || sc, r: cam.nearR || sr * 0.3 }, { c: sc, r: sr }, { c: sc, r: sr * 4, depth: sr * 9 }];

    const sector = shot === 0 ? 'dawn' : shot === 6 ? 'chase' : 'fleet';
    for (const c of this.clouds) {
      c.update(sim);
      if (c.sector !== sector) c.mesh.visible = false;
    }
    this.boulders.setVisible(sector === 'chase');
    this.swarm.update(sim, 0, 0);

    if (sector === 'dawn') this._dawn(t, cam);
    else if (sector === 'chase') this._poseChase(sim, t, cam, state);
    else this._poseFleet(sim, t, shot, cam, state);

    this.debrisPlate.update(sim, sector);
    this.debrisNacre.update(sim, sector);
    this.debrisIce.update(sim, sector);
    this.glow.commit();
    this.plumes.commit();
    this.drive.commit();
    return state;
  },

  // distant glints of the Kharr fleet near the ring plane
  _dawn(t, cam) {
    if (!cam.glint) return;
    const rng = makeRng(0xda3);
    const d = 4000;
    const g = cam.glint;
    for (let i = 0; i < 16; i++) {
      const dir = g.clone().addScaledVector(cam.right, (i < 9 ? -0.012 : 0.02) + rng.range(-0.022, 0.022))
        .addScaledVector(cam.upv, rng.range(-0.0035, 0.0035));
      const p = cam.pos.clone().addScaledVector(dir.normalize(), d).addScaledVector(cam.right, (t - 2) * 1.6);
      const tw = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(t * rng.range(0.7, 2.6) + rng.f() * TAU)), 6);
      const big = i === 2;
      this.glow.point(p, big ? 2.6 : 1.4, big ? [1.0, 0.86, 0.66] : [0.82, 0.88, 1.0], (big ? 3.2 : 1.5) * tw * smoother(0.5, 2.2, t), 1);
      if (i % 5 === 0) this.glow.point(p.clone().addScaledVector(cam.right, -3), 1.0, [0.35, 0.55, 1.0], 1.6 * smoother(0.8, 2.5, t), 1);
    }
  },

  _poseFleet(t, filmT, shot, cam, state) {
    const camPos = cam.pos;
    // ---------------- Kharr ----------------
    const dxf = dreadXf(t);
    const d = this.dread;
    this._setShip(d, dxf);
    if (t > 4.4 && t < 9.2) {
      const ph = ((t + 0.43) % 0.9) / 0.9;
      if (ph < 0.07 || Math.abs(ph - 0.15) < 0.03) {
        const sp0 = toWorld(dxf, V3(322, 53.8, 106));
        this.glow.point(sp0, 6, [1.0, 0.1, 0.05], 5, 2, 1);
        this.lights.add(sp0.clone(), [1.0, 0.1, 0.05], 5, 1, 70);
      }
    }
    d.uniforms.uThrust.value = t < SPLIT_T ? 0.34 : 0;
    d.uniforms.uRadT.value = 1130 + 340 * smoother(13.4, 17, t) + 1050 * smoother(43, 46.8, t) - 800 * smoother(48, 53, t) - 500 * smoother(53.5, 58, t);
    d.uniforms.uCut.value.set(Math.max(-1300, cutFrontX(Math.max(t, BEAM_T0))), CUT_START_X, t >= BEAM_T0 ? CUT_SPEED : 0, BEAM_T0);
    const ra = t - SHOT_FIRE;
    d.uniforms.uRecoilAmp.value = ra > 0 && ra < 2.2 ? 11 * Math.exp(-ra * 1.7) * smoother(0, 0.05, ra) : 0;
    d.uniforms.uRecoilX.value = 1300 - ra * 1900;
    // the two halves part after the cut
    const sp = Math.max(0, t - SPLIT_T), rx = Math.max(0, t - REACTOR_T);
    const open = sp * sp / (sp + 0.8) * 31 + 66 * (1 - Math.exp(-rx * 1.1)) + 24 * smoother(0, 1.3, sp);
    d.upper.position.set(sp * 3 + rx * 4, open, open * 0.22);
    d.lower.position.set(-sp * 2 - rx * 3, -open, -open * 0.15);
    d.upper.rotation.set(sp * 0.017, 0, sp * 0.022 + rx * 0.01);
    d.lower.rotation.set(-sp * 0.012, 0, -sp * 0.015 - rx * 0.007);
    // the break opens like a wedge: sterns stay close while the bows swing apart
    if (shot !== 12) {
      const wedge = 0.15 * smoother(0, 4.2, sp) + rx * 0.012;
      d.upper.rotation.z += wedge;
      d.upper.position.y += wedge * 880;
      d.lower.rotation.z -= wedge * 0.75;
      d.lower.position.y -= wedge * 0.75 * 880;
    }
    const fall = smoother(54.5, 60, t);
    d.uniforms.uHeat.value = fall * 0.85;
    if (fall > 0) {
      const f = Math.max(0, t - 54.5);
      d.group.position.addScaledVector(AFTER_CAM.fall, f * f * 9);
      d.uniforms.uHeatDir.value.copy(AFTER_CAM.fall).applyQuaternion(this._q.copy(dxf.q).invert());
    }
    this._scars(d, t);
    // by the last shot the blast has set the wreck tumbling: broadside to us,
    // the two halves rolled apart so the burning cut faces show
    if (shot === 12) {
      const a = t - 56;
      d.group.quaternion.premultiply(this._q.setFromAxisAngle(V3(0, 1, 0), (-62 + 2.6 * a) * DEG));
      d.upper.position.y += 95 + 9 * a;
      d.lower.position.y -= 70 + 7 * a;
      d.upper.position.x += 130 + 10 * a;
      d.upper.rotation.x += 0.46 + 0.018 * a;
      d.upper.rotation.z += 0.07;
      d.lower.rotation.x -= 0.3 + 0.012 * a;
      d.lower.rotation.z -= 0.1;
    }
    const aimAt = BL(5200, 100, -100);
    this._turrets(d.upper, dxf, Math.min(t, 51.5), aimAt, 6.85, 'dread');
    this._turrets(d.lower, dxf, Math.min(t, 51.5), aimAt, 6.95, 'dread');
    this._charge(t);
    for (let i = 0; i < d.engines.length; i++) {
      const e = d.engines[i];
      if (t >= SPLIT_T - 0.3) continue;
      this._plume(dxf, _va.set(e.x - 8, e.y, e.z).clone(), V3(-1, 0, 0), e.r * 0.74, e.r * 8.5, 0.34, i * 3.7);
    }
    if (t < SPLIT_T) {
      this.lights.add(toWorld(dxf, V3(-1330, 0, 0)), [0.35, 0.55, 1.0], 14, 90, 1100);
      for (let i = 0; i < 4; i++) {
        this._rcs(dxf, t, 100 + i, [[V3(1050, 118, 200), V3(0, 1, 0.4)], [V3(-1000, 120, -200), V3(0, 1, -0.4)], [V3(900, -80, -260), V3(0, -0.3, -1)], [V3(-900, 0, 300), V3(0, 0, 1)]], 7, 1.2);
      }
    }
    // strobe the camera finds in shot 2
    {
      const ph = (t * 0.83) % 1;
      const on = (ph < 0.06 ? 1 : 0) + (ph > 0.13 && ph < 0.17 ? 0.8 : 0);
      const p = toWorld(dxf, V3(318, 82, 138));
      if (shot === 1) {
        this.glow.point(p, 0.7, [1.0, 0.9, 0.82], 3 + 60 * on, 0);
        this.glow.point(p, 7, [1.0, 0.9, 0.85], 5 * on, 2, 2);
        if (on) this.lights.add(p.clone().add(V3(0, 1.5, 0)), [1.0, 0.92, 0.85], 18 * on, 1.4, 60);
      }
    }

    for (let i = 0; i < 5; i++) {
      const e = this.escorts[i];
      const xf = escortXf(i, t);
      this._setShip(e, xf);
      e.uniforms.uThrust.value = 0.42;
      e.uniforms.uRadT.value = 1130 + 390 * smoother(13.5, 18, t);
      this._scars(e, t);
      this._turrets(e.group, xf, t, aimAt, 6.7 + i * 0.07, 'escort' + i);
      e.engines.forEach((en, k) => this._plume(xf, V3(en.x - 2, en.y, en.z), V3(-1, 0, 0), en.r * 0.72, en.r * 9, 0.45, i + k * 2.3));
      this._rcs(xf, t, 200 + i, [[V3(120, 28, 20), V3(0, 1, 0)], [V3(-120, -28, -20), V3(0, -1, 0)], [V3(100, 0, 40), V3(0, 0, 1)]], 2.4, 1.6);
    }

    for (let i = 0; i < TALON_COUNT; i++) {
      const s = this.talons[i];
      if (i < 4 && (filmT < 19 || filmT > 24)) continue;
      const xf = talonXf(i, t);
      if (!xf.arrived) continue;
      this._setShip(s, xf);
      s.uniforms.uThrust.value = xf.thrust;
      this._scars(s, t);
      s.engines.forEach((en, k) => {
        if (xf.thrust > 0.06) this._plume(xf, V3(en.x, en.y, en.z), V3(-1, 0, 0), en.r * 0.8, 5 + 15 * xf.thrust, xf.thrust, i * 1.7 + k);
        this.glow.point(toWorld(xf, V3(en.x - 0.3, en.y, en.z)), 2.4 * xf.thrust + 0.3, [0.45, 0.65, 1.0], 3.5 * xf.thrust, 1, 1.5);
      });
      if (xf.p.distanceToSquared(camPos) < 250000) {
        this.lights.add(toWorld(xf, V3(-13, 0, 0)), [0.45, 0.62, 1.0], 18 * xf.thrust, 3, 75);
        if (i < 4) {
          const a = t - LAUNCH_T[i];
          if (a > -0.1 && a < 0.75) {
            for (const [pt, dir] of [[V3(5, 1.8, 1.8), V3(0, 1, 0.3)], [V3(-6, 1.8, -1.8), V3(0, 1, -0.3)], [V3(8, 0, 1.6), V3(0, 0.3, 1)]]) {
              if (hashI(Math.floor(a * 14) + i, pt.x * 3 | 0) < 0.55) this._plume(xf, pt, dir, 0.28, 3.2, 0.9, i + pt.x, 1);
            }
          }
        } else this._rcs(xf, t, 300 + i, [[V3(7, 1.6, 0), V3(0, 1, 0)], [V3(7, -1.4, 0), V3(0, -1, 0)], [V3(6, 0, 1.7), V3(0, 0, 1)], [V3(6, 0, -1.7), V3(0, 0, -1)]], 0.5, 5);
      }
    }

    // ---------------- Veyl ----------------
    const firing = (sk, si) => {
      let a = 0;
      for (const L of this.lances) if (L.sk === sk && L.si === si && t > L.t0 - 0.3 && t < L.t1 + 0.3) a = Math.max(a, smoother(L.t0 - 0.3, L.t0, t) * (1 - smoother(L.t1, L.t1 + 0.3, t)));
      return a;
    };
    const hurt = (key) => {
      let a = 0;
      const hits = this.hits[key];
      if (hits) for (const h of hits) if (t >= h.t && t < h.t + 0.8) a = Math.max(a, Math.exp(-(t - h.t) * 4));
      return a;
    };
    if (t >= ARRIVE_ARK) {
      const xf = arkXf(t);
      const ark = this.ark;
      // in the closing frame the Ark stands well off, so the hero owns the shot
      if (shot === 12 && !cam.free) xf.p = xf.p.clone().sub(camPos).multiplyScalar(2.7).add(camPos);
      this._setShip(ark, xf);
      const swarmGlow = smoother(37.6, 38.4, t) * (1 - smoother(41, 42.5, t));
      ark.uniforms.uActivity.value = 0.12 + 0.7 * firing('ark', 0) + 0.8 * swarmGlow + 1.2 * Math.exp(-Math.max(0, t - ARRIVE_ARK) * 1.6);
      ark.uniforms.uHit.value = hurt('ark') + (t > SHOT_HIT ? 0.8 * Math.exp(-(t - SHOT_HIT) * 0.8) : 0);
      this._scars(ark, t);
      this._drives(ark, xf, t, 5, 62, 175, 0.62 * smoother(ARRIVE_ARK, ARRIVE_ARK + 1, t), 0.35);
      if (xf.p.distanceToSquared(camPos) < 4e8) state.lenses.push({ pos: toWorld(xf, _va.copy(ark.drive).add(V3(-120, 0, 0))).clone(), radius: 300, type: 1.55 });
      this.lights.add(toWorld(xf, V3(-60, 40, 150)), [0.3, 0.6, 1.0], 1.4 + 3 * ark.uniforms.uActivity.value, 150, 1100);
    }
    for (let i = 0; i < 6; i++) {
      const s = this.lancers[i];
      const xf = lancerXf(i, t);
      if (!xf.arrived) continue;
      this._setShip(s, xf);
      s.uniforms.uActivity.value = 0.15 + firing('lancer', i) + Math.exp(-Math.max(0, t - lancerArrive(i)) * 2);
      s.uniforms.uHit.value = hurt('lancer' + i);
      this._scars(s, t);
      this._drives(s, xf, t, 3, 20, 34, 0.7, 0.1);
      if (i < 3 && xf.p.distanceToSquared(camPos) < 4e7) state.lenses.push({ pos: toWorld(xf, _va.copy(s.drive).add(V3(-30, 0, 0))).clone(), radius: 62, type: 1.4 });
    }
    for (let i = 1; i < 36; i++) {
      const s = this.glaives[i];
      const xf = glaiveXf(i, t);
      if (!xf.arrived) continue;
      this._setShip(s, xf);
      s.uniforms.uActivity.value = 0.35;
      this._drives(s, xf, t, 2, 1.6, 3.4, 0.85, i % 3 === 0 ? 0.7 : 0.05);
      this.glow.point(toWorld(xf, s.drive), 2.6, [0.35, 0.7, 1.0], 2.6, 1, 2);
    }
    if (shot === 12) {
      const s = this.glaives[0];
      const xf = this.heroAfterXf(t);
      this._setShip(s, xf);
      s.uniforms.uActivity.value = 0.2 + 0.5 * hashI(Math.floor(t * 11), 5) * (hashI(Math.floor(t * 3), 8) > 0.6 ? 1 : 0.15);
      const u = s.uniforms;
      u.uScar.value[0].set(-1.4, 0.15, 3.4, 0.95); u.uScarT.value[0] = 55.2;
      u.uScar.value[1].set(-2.6, 0.2, 2.3, 0.6); u.uScarT.value[1] = 54.6;
      for (let k = 2; k < 8; k++) u.uScar.value[k].w = 0;
      this._drives(s, xf, t, 2, 0.9, 2.0, 0.3 + 0.2 * hashI(Math.floor(t * 14), 2), 0.75);
      this.glow.point(toWorld(xf, s.drive), 1.2, [0.55, 0.45, 1.0], 1.8, 1, 2);
      // warm light thrown back by Kessra and the burning wreck picks out the nacre
      this.lights.add(xf.p.clone().addScaledVector(AFTER_CAM.up, 11).addScaledVector(AFTER_CAM.right, -13).addScaledVector(AFTER_CAM.fwd, -7), [1.0, 0.72, 0.5], 24, 4, 90);
      this.lights.add(xf.p.clone().addScaledVector(AFTER_CAM.up, -5).addScaledVector(AFTER_CAM.right, 14).addScaledVector(AFTER_CAM.fwd, 12), [0.85, 0.9, 1.0], 18, 2, 70);
      // vapour bleeding from the wound: it keeps most of the ship's speed and
      // spreads as it freezes, so the trail curls away behind the wing
      {
        const wound = V3(-1.4, 0.15, 3.4);
        const vel = this.heroAfterXf(t + 0.05).p.sub(this.heroAfterXf(t).p).multiplyScalar(20);
        const side = this.heroAfterXf(t).p.sub(camPos).cross(vel).normalize();
        let prev = null;
        for (let j = 0; j <= 22; j++) {
          const age = j * j * 0.0085 + j * 0.035;
          const t0 = t - age;
          const p = toWorld(this.heroAfterXf(t0), wound.clone()).addScaledVector(vel, 0.36 * age)
            .addScaledVector(side, noise1(t0 * 3.1, 23) * 0.55 * age);
          p.y += noise1(t0 * 2.3, 29) * 0.35 * age - 0.12 * age;
          if (prev) {
            const knot = Math.max(0.15, 0.7 + 0.8 * noise1(t0 * 11, 31));
            this.glow.add(prev, p, 0.1 + age * 0.62, [0.72, 0.84, 1.0], 0.55 * knot * Math.exp(-age * 0.85), 2, 1);
          }
          prev = p;
        }
      }
      // the burning halves streak as they fall: a glowing sheath on the leading
      // faces, long cooling trails of stripped plating, and open fires
      const fall = 0.45 + 0.55 * smoother(54.8, 59, t);
      const back = AFTER_CAM.fall.clone().negate();
      d.group.updateMatrixWorld(true);
      const place = (half, lp) => lp.applyQuaternion(half.quaternion).add(half.position).applyQuaternion(d.group.quaternion).add(d.group.position).clone();
      // a compressed plasma sheath standing off the faces that lead the fall
      for (const [half, h] of [[d.upper, 0], [d.lower, 1]]) {
        let prev = null;
        for (let j = 0; j <= 18; j++) {
          const x = -1060 + j * 122;
          const p = place(half, V3(x, h ? -35 : 25, 0)).addScaledVector(AFTER_CAM.fall, 130 + 25 * noise1(j * 0.8 - t * 2.2, 41 + h));
          if (prev) {
            const k = Math.max(0.1, 0.75 + 0.7 * noise1(j * 1.7 - t * 3.4, 43 + h)) * Math.sin(Math.PI * (j - 0.5) / 18);
            this.glow.add(prev, p, 95, [1.0, 0.36, 0.1], 0.2 * k * fall, 2, 4);
            this.glow.add(prev, p, 26, [1.0, 0.7, 0.42], 0.3 * k * k * fall, 2, 4);
          }
          prev = p;
        }
      }
      for (let i = 0; i < 54; i++) {
        const half = i % 2 ? d.upper : d.lower;
        const wp = place(half, V3(-1100 + hashI(i, 5) * 2250, (i % 2 ? 1 : -1) * (hashI(i, 6) * 70), (hashI(i, 7) - 0.5) * 280));
        const flick = 0.75 + 0.25 * noise1(t * 9 + i * 7.3, 11);
        const len = (150 + 900 * Math.pow(hashI(i, 8), 1.7)) * fall * flick;
        const wander = V3(hashI(i, 12) - 0.5, hashI(i, 13) - 0.5, hashI(i, 14) - 0.5).multiplyScalar(len * 0.3);
        const wob = V3(hashI(i, 17) - 0.5, hashI(i, 18) - 0.5, hashI(i, 19) - 0.5).normalize();
        const w0 = 4 + 9 * hashI(i, 9);
        // the trail is a boiling plume cooling from yellow to deep red: soft
        // overlapping segments with knots of brighter matter drifting down it
        let prev = wp;
        for (let j = 1; j <= 14; j++) {
          const v = j / 14;
          const turb = noise1(v * 2.6 - t * 1.7 + i * 3.1, 7), turb2 = noise1(v * 3.4 - t * 2.1 + i * 1.7, 17);
          const p = wp.clone().addScaledVector(back, len * v)
            .addScaledVector(wander, v * v)
            .addScaledVector(wob, turb * len * 0.035 * v);
          p.y += turb2 * len * 0.02 * v;
          const heat = Math.pow(1 - v, 1.6);
          const knot = Math.max(0.12, 0.62 + 0.85 * noise1(v * 13 - t * 6 + i, 5));
          const r = w0 * (2.6 + 7.5 * v) * (0.8 + 0.4 * hashI(i * 31 + j, 3));
          this.glow.add(prev, p, r, [1.0, 0.15 + 0.4 * heat, 0.022 + 0.18 * heat * heat], (0.055 + 0.7 * heat) * fall * flick * knot, 2, 2);
          if (j < 8 && hashI(i * 7 + j, 4) > 0.5) this.glow.point(p, w0 * 0.3, [1.0, 0.55, 0.2], 7 * heat * fall * flick * knot, 1, 2);
          prev = p;
        }
        this.glow.add(wp.clone().addScaledVector(back, len * 0.07), wp, 1.5, [1.0, 0.74, 0.42], 3.2 * fall * flick, 0, 10);
        // sparks shedding off the end of each trail
        if (i % 2 === 0) {
          const k = (t * (0.32 + 0.3 * hashI(i, 15)) + hashI(i, 16)) % 1;
          this.glow.point(wp.clone().addScaledVector(back, len * (1 + k * 1.1)).addScaledVector(wander, 1 + k * 2), 2.6, [1.0, 0.45, 0.14], 5 * (1 - k) * fall, 1, 1);
        }
      }
      for (let i = 0; i < 14; i++) {
        const half = i % 2 ? d.upper : d.lower;
        const wp = place(half, V3(-980 + i * 148 + hashI(i, 21) * 110, (i % 2 ? -1 : 1) * (10 + 26 * hashI(i, 25)), (hashI(i, 22) - 0.5) * 170));
        const flick = 0.7 + 0.3 * noise1(t * 7 + i * 3.1, 23);
        this.glow.point(wp, 44 + 60 * hashI(i, 24), [1.0, 0.36, 0.08], 5.5 * flick, 2, 2);
        this.glow.point(wp, 13, [1.0, 0.72, 0.4], 16 * flick * hashI(i, 26), 1, 4);
        this.lights.add(wp, [1.0, 0.42, 0.12], 70 * flick, 26, 620);
      }
      // the little ship bleeds: frozen vapour streaming from the wound
      {
        const hx = this.heroAfterXf(t);
        for (let j = 0; j < 90; j++) {
          const u = ((j / 90) + t * 0.55) % 1;
          const born = this.heroAfterXf(t - u * 1.5);
          const p = toWorld(born, V3(-1.4 - u * 1.2, 0.15, 3.4))
            .add(V3(noise1(j * 3.7 + t, 31), noise1(j * 2.9 + t, 37), noise1(j * 4.3 + t, 41)).multiplyScalar(0.25 + u * 2.4));
          this.glow.point(p, 0.12 + u * 1.5, [0.55, 0.66, 0.85], 0.34 * (1 - u) * (1 - u), 2, 0.5);
          if (j % 3 === 0) this.glow.point(p, 0.045, [0.85, 0.92, 1.0], 14 * (1 - u) * Math.pow(Math.max(0, Math.sin(t * 17 + j * 5.7)), 6), 1, 0.3);
        }
        this.lights.add(toWorld(hx, V3(-1.4, 0.6, 3.4)), [1.0, 0.5, 0.2], 0.35, 0.4, 6);
      }
    }

    this._slugs(t, camPos);
    this._missiles(t, camPos);
    this._lances(t, camPos);
    this._muzzles(t, camPos);
    this._shields(t, state);
    this._warps(t, camPos, state);
    this._heavy(t, camPos);
    this._lightfall(t, camPos);
    for (const e of this.explosions) if (!e.chase) this._explosion(e, t, camPos);

    // ---------------- swarm and lens ----------------
    const fire = smoother(49.5, 50.02, t) * (1 - smoother(BEAM_T1, BEAM_T1 + 0.5, t));
    this.swarm.update(t, fire, 52.45);
    if (t > 41.2 && t < 52.6) {
      this.lensDisc.visible = true;
      const u = this.lensDisc.material.uniforms;
      u.uForm.value = smoother(41.2, 43.2, t) * (1 - smoother(51.8, 52.5, t));
      u.uFire.value = fire;
    }
    // reactor: planar ring shockwave whose light sweeps the planet
    const ra2 = t - REACTOR_T;
    if (ra2 > 0 && ra2 < 3.5) {
      const rp = this.reactor.p;
      const normal = BL(0.12, 1, 0.1).normalize();
      this.volumes.shell(rp, camPos, 180 + ra2 * 2100, [0.75, 0.82, 1.0], 2.6 * Math.exp(-ra2 * 0.95), 3.3, 2, normal);
      this.volumes.shell(rp, camPos, 160 + ra2 * 1350, [1.0, 0.62, 0.35], 1.2 * Math.exp(-ra2 * 1.2), 5.1, 3, normal);
      const dir = rp.clone().sub(camPos).normalize();
      state.sweep = new THREE.Vector4(dir.x, dir.y, dir.z, ra2 * 0.52);
      state.sweepCol = new THREE.Vector4(1.0, 0.78, 0.55, 5.5 * Math.exp(-ra2 * 0.75));
      this.lights.add(rp.clone().add(camPos.clone().sub(rp).setLength(420)), [1.0, 0.82, 0.62], 36 * Math.exp(-ra2 * 1.6), 420, 26000);
    }
  },

  _poseChase(t, filmT, cam, state) {
    const camPos = cam.pos;
    const hero = this.glaives[0];
    const hx = heroChaseXf(t);
    this._setShip(hero, hx);
    hero.uniforms.uActivity.value = 0.3 + (t > 30.25 && t < 31.3 ? 0.8 : 0);
    hero.uniforms.uHit.value = t > 28.1 && t < 28.7 ? Math.exp(-(t - 28.1) * 6) : 0;
    for (let k = 0; k < 8; k++) hero.uniforms.uScar.value[k].w = 0;
    this._drives(hero, hx, t, 3, 1.7, 3.6, 0.8 * (1 - 0.6 * Math.sin(clamp((t - FLIP0) / (FLIP1 - FLIP0)) * Math.PI)), 0.75);
    this.glow.point(toWorld(hx, hero.drive), 2.0, [0.5, 0.45, 1.0], 3, 1, 1.5);
    this.lights.add(toWorld(hx, V3(-7.5, 0, 0)), [0.5, 0.45, 1.0], 9, 1.2, 40);
    state.lenses.push({ pos: toWorld(hx, V3(-9.5, 0, 0)).clone(), radius: 5.5, type: 1.5 });
    // glyph light on the pilot
    this.lights.add(toWorld(hx, V3(2.5, 0.95, 0)), [0.2, 0.75, 1.0], 1.9, 0.16, 3.2);
    this.lights.add(toWorld(hx, V3(2.3, 0.7, 0.5)), [0.5, 0.3, 1.0], 0.8, 0.12, 2.6);
    // flip thrusters
    if (t > FLIP0 - 0.05 && t < FLIP1 + 0.25) {
      const first = t < (FLIP0 + FLIP1) / 2;
      for (const [pt, dir] of [[V3(4.5, 0.2, first ? 1.2 : -1.2), V3(0, 0.15, first ? 1 : -1)], [V3(-5, 0.2, first ? -1 : 1), V3(0, 0.15, first ? -1 : 1)]]) {
        this._plume(hx, pt, dir, 0.24, 3.6, 0.9, 3, 1);
      }
    }
    for (let k = 0; k < 2; k++) {
      const die = k ? T2_DIE : T1_DIE;
      if (t >= die) continue;
      const s = this.talons[k];
      const xf = chaseTalonXf(k, t);
      this._setShip(s, xf);
      s.uniforms.uThrust.value = 0.92;
      for (let j = 0; j < 8; j++) s.uniforms.uScar.value[j].w = 0;
      s.engines.forEach((en, i) => {
        this._plume(xf, V3(en.x, en.y, en.z), V3(-1, 0, 0), en.r * 0.8, 19, 0.92, k * 3 + i);
        this.glow.point(toWorld(xf, V3(en.x - 0.3, en.y, en.z)), 2.8, [0.45, 0.65, 1.0], 3.8, 1, 1.5);
      });
      this.lights.add(toWorld(xf, V3(-13, 0, 0)), [0.45, 0.62, 1.0], 20, 3, 80);
      this._rcs(xf, t, 400 + k, [[V3(7, 1.6, 0), V3(0, 1, 0)], [V3(7, -1.4, 0), V3(0, -1, 0)], [V3(6, 0, 1.7), V3(0, 0, 1)], [V3(6, 0, -1.7), V3(0, 0, -1)]], 0.55, 7);
    }
    for (const sh of this.chaseShots) {
      const a = t - sh.t;
      if (a < 0 || a > 0.05) continue;
      const f = 1 - a / 0.05;
      this.glow.point(sh.p, 3.5, [1.0, 0.6, 0.25], 9 * f, 2, 1);
      this.lights.add(sh.p, [1.0, 0.6, 0.25], 20 * f, 1.5, 45);
    }
    for (const b of this.heroBolts) {
      const a = t - b.t;
      if (a < -0.02 || a > b.dur + 0.1) continue;
      const ramp = smoother(-0.01, 0.015, a) * (1 - smoother(b.dur - 0.02, b.dur + 0.08, a));
      if (ramp <= 0) continue;
      const from = toWorld(heroChaseXf(t), V3(9.4, 0.45, b.side * 8.2));
      this.beams.add(from, b.b, camPos, 0.12, ramp * 0.95, b.t * 3, false, { core: [14, 16, 20], inner: [0.2, 1.1, 2.2], outer: [0.7, 0.2, 1.7] }, 0.42);
      this.glow.point(from, 3.5, [0.5, 0.8, 1.0], 7 * ramp, 2, 1);
      this.glow.point(b.b, 7, [0.7, 0.85, 1.0], 8 * ramp, 2, 2);
      this.lights.add(from, C_VEYL, 12 * ramp, 1.2, 50, b.b);
      this.lights.add(b.b.clone(), [0.65, 0.85, 1.0], 30 * ramp, 2.5, 90);
    }
    for (const e of this.explosions) if (e.chase) this._explosion(e, t, camPos);
    // a distant echo of the fleet action
    for (let i = 0; i < 18; i++) {
      const slot = Math.floor(t * 2.3 + i * 0.77);
      const a = t * 2.3 + i * 0.77 - slot;
      if (hashI(slot, i) > 0.3 || a > 0.25) continue;
      const p = V3().addScaledVector(CH_F, 9000 + hashI(slot, i + 1) * 5000).addScaledVector(CH_R, (hashI(slot, i + 2) - 0.2) * 7000).add(V3(0, 300 + hashI(slot, i + 3) * 1800, 0));
      this.glow.point(p, 40 + 60 * hashI(slot, i + 4), hashI(slot, i + 5) > 0.5 ? [1.0, 0.7, 0.4] : [0.5, 0.8, 1.0], 5 * (1 - a / 0.25), 1);
    }
    this.boulders.update(t, camPos);
    // reflections in the canopy glass
    const cu = hero.canopy.material.uniforms;
    let n = 0;
    const refl = (p, r, col, k) => {
      if (n >= 12) return;
      const d = _va.copy(p).sub(camPos);
      cu.uRefl.value[n].set(d.x, d.y, d.z, r);
      cu.uReflC.value[n].set(col[0] * k, col[1] * k, col[2] * k, 0);
      n++;
    };
    for (let k = 0; k < 2; k++) if (t < (k ? T2_DIE : T1_DIE)) refl(chaseTalonPos(k, t), 4.5, [0.45, 0.65, 1.0], 9);
    for (const sh of this.chaseShots) if (t >= sh.t && t < sh.t + 0.12) refl(sh.p, 2.2, [1.0, 0.6, 0.25], 14);
    for (const e of this.explosions) if (e.chase && t >= e.t && t < e.t + 1) refl(e.p, e.r * 1.6, [1.0, 0.6, 0.3], 14 * Math.exp(-(t - e.t) * 3));
    for (let i = 0; i < 4; i++) refl(heroChasePos(t).add(V3(Math.sin(i * 2.4) * 900, 160 + i * 80, Math.cos(i * 2.4) * 900)), 6 + i * 3, i % 2 ? [1.0, 0.65, 0.35] : [0.4, 0.75, 1.0], 3 + 3 * hashI(Math.floor(t * 6) + i, 2));
    cu.uNumRefl.value = n;
    state.refract = false;
  },
});

// linear-RGB colour of a blackbody, mirrored from the shader version
function blackbodyJS(T) {
  const t = clamp(T, 800, 40000) / 100;
  let r, g, b;
  if (t <= 66) {
    r = 1;
    g = clamp(0.39008158 * Math.log(t) - 0.63184144);
    b = t <= 19 ? 0 : clamp(0.54320679 * Math.log(t - 10) - 1.19625409);
  } else {
    r = clamp(1.29293618 * Math.pow(t - 60, -0.1332047592));
    g = clamp(1.12989086 * Math.pow(t - 60, -0.0755148492));
    b = 1;
  }
  return [Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(b, 2.2)];
}

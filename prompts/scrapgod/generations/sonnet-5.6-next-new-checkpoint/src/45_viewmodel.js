/* ============================ CAMERA, ARMS AND LEGS ============================ */
const VM = {
  left: null, right: null, legL: null, legR: null, weapons: [], mats: {},
  eyeH: 1.62, dip: 0, dipV: 0, roll: 0, fov: 78, fovKick: 0, bob: 0, bobAmp: 0, step: 0,
  swayX: 0, swayY: 0, lastYaw: 0, lastPitch: 0, bounceY: 0, bounceV: 0, recoil: 0, recoilV: 0,
  tMantle: 0, tGrapple: 0, tKick: 0, tPunch: 0, tDash: 0, tSwitch: 0, tVent: 0, ventDur: 1, tKickOff: 0, kickSide: 0, tExec: 0,
  vaulting: false, dashX: 0, dashZ: 0, shown: -1, muzzleT: 0,
  camPos: new Vector3(), _v: new Vector3(), _v2: new Vector3(), _q: new Quaternion(), _e: new Euler(),

  init() {
    const M = this.mats;
    M.suit = new THREE.MeshStandardMaterial({ color: 0x41465a, metalness: 0.45, roughness: 0.55 });
    M.armor = new THREE.MeshStandardMaterial({ color: 0xaab4c8, metalness: 0.72, roughness: 0.34, map: TEX.trim.map, roughnessMap: TEX.trim.roughnessMap });
    M.rust = new THREE.MeshStandardMaterial({ color: 0xb05a20, metalness: 0.6, roughness: 0.45 });
    M.cyan = glowMat(0.06, 1.05, 1.55);
    M.cyanHot = glowMat(0.5, 3.2, 4);
    M.heat = glowMat(0.06, 1.05, 1.55);
    M.violet = glowMat(1.9, 0.35, 3.4);

    const group = (parts) => {
      const g = new THREE.Group();
      const by = {};
      for (const [mat, geo] of parts) (by[mat] || (by[mat] = [])).push(geo.index ? geo.toNonIndexed() : geo);
      for (const mat in by) {
        const mesh = new THREE.Mesh(mergeGeometries(by[mat], false), M[mat]);
        mesh.frustumCulled = false;
        g.add(mesh);
      }
      return g;
    };
    const b = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, bv) => {
      const g = chamferBox(w, h, d, bv === undefined ? Math.min(w, h, d) * 0.28 : bv);
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      return g.translate(x, y, z);
    };
    const c = (rt, rb, h, seg, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const g = new THREE.CylinderGeometry(rt, rb, h, seg);
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      return g.translate(x, y, z);
    };

    // left arm: the MAG-GAUNTLET and cable launcher (origin at the wrist)
    const finger = (x, y, curl) => [
      ['armor', b(0.022, 0.024, 0.07, x, y, -0.115, curl * 0.5)],
      ['suit', b(0.02, 0.022, 0.05, x, y - curl * 0.028, -0.165 + curl * 0.012, curl)],
    ];
    this.left = group([
      ['suit', c(0.052, 0.064, 0.34, 10, 0, 0, 0.2, H)],
      ['armor', b(0.145, 0.105, 0.22, 0, 0.012, 0.16)],
      ['armor', b(0.17, 0.06, 0.1, 0, 0.055, 0.04)],
      ['rust', b(0.15, 0.02, 0.035, 0, 0.068, 0.2)],
      ['armor', c(0.043, 0.043, 0.13, 12, -0.07, 0.075, 0.08, H)],
      ['cyan', c(0.027, 0.027, 0.02, 12, -0.07, 0.075, 0.005, H)],
      ['cyan', b(0.012, 0.012, 0.18, 0.062, 0.062, 0.16)],
      ['cyan', new THREE.TorusGeometry(0.066, 0.008, 6, 20).translate(0, 0, 0.01)],
      ['armor', b(0.115, 0.05, 0.09, 0, 0, -0.055)],
      ['cyanHot', c(0.02, 0.02, 0.012, 10, 0, 0.03, -0.055)],
      ...finger(-0.036, 0.002, 0.5), ...finger(-0.006, 0.006, 0.35), ...finger(0.025, 0.004, 0.45),
      ['armor', b(0.026, 0.028, 0.08, 0.07, -0.008, -0.085, 0, -0.5)],
    ]);

    // right arm
    this.right = group([
      ['suit', c(0.052, 0.068, 0.36, 10, 0, -0.02, 0.22, H)],
      ['armor', b(0.13, 0.1, 0.2, 0, -0.012, 0.18)],
      ['rust', b(0.135, 0.02, 0.03, 0, 0.04, 0.2)],
      ['armor', b(0.1, 0.075, 0.09, 0, -0.03, 0.01)],
      ['suit', b(0.09, 0.03, 0.06, 0, -0.07, -0.01)],
      ['cyan', b(0.01, 0.01, 0.15, -0.064, 0.025, 0.18)],
    ]);

    // HALO pulse carbine
    const halo = group([
      ['armor', b(0.1, 0.1, 0.34, 0, 0.06, -0.08)],
      ['suit', b(0.07, 0.14, 0.07, 0, -0.03, 0.02, 0.25)],
      ['armor', b(0.115, 0.035, 0.2, 0, 0.12, -0.1)],
      ['suit', b(0.06, 0.05, 0.2, 0, 0.01, -0.17)],
      ['rust', b(0.108, 0.03, 0.05, 0, 0.06, 0.05)],
      ['armor', c(0.03, 0.03, 0.14, 10, 0, 0.065, -0.3, H)],
      ['heat', new THREE.TorusGeometry(0.058, 0.011, 8, 24).translate(0, 0.065, -0.34)],
      ['heat', b(0.012, 0.016, 0.2, 0.053, 0.07, -0.1)],
      ['heat', b(0.012, 0.016, 0.2, -0.053, 0.07, -0.1)],
      ['armor', b(0.02, 0.05, 0.05, 0, 0.16, -0.02)],
      ['cyanHot', b(0.008, 0.008, 0.012, 0, 0.19, -0.02)],
    ]);
    // LANCE railgun
    const lance = group([
      ['armor', b(0.11, 0.11, 0.26, 0, 0.055, 0.02)],
      ['suit', b(0.07, 0.14, 0.07, 0, -0.035, 0.03, 0.25)],
      ['armor', b(0.03, 0.045, 0.56, -0.042, 0.075, -0.38)],
      ['armor', b(0.03, 0.045, 0.56, 0.042, 0.075, -0.38)],
      ['suit', b(0.05, 0.03, 0.5, 0, 0.025, -0.33)],
      ['cyan', b(0.012, 0.012, 0.52, 0, 0.075, -0.37)],
      ...[-0.18, -0.31, -0.44, -0.57].map((z) => ['rust', b(0.13, 0.085, 0.032, 0, 0.065, z)]),
      ...[-0.245, -0.375, -0.505].map((z) => ['heat', new THREE.TorusGeometry(0.05, 0.007, 6, 18).translate(0, 0.075, z)]),
      ['armor', c(0.05, 0.05, 0.12, 12, 0, 0.14, -0.01, H)],
      ['cyanHot', c(0.025, 0.025, 0.01, 12, 0, 0.14, -0.075, H)],
    ]);
    // EVENT singularity launcher
    const event = group([
      ['armor', b(0.16, 0.14, 0.24, 0, 0.055, 0.0)],
      ['suit', b(0.07, 0.14, 0.07, 0, -0.045, 0.04, 0.25)],
      ['armor', c(0.095, 0.075, 0.14, 8, 0, 0.065, -0.19, H)],
      ['violet', new THREE.IcosahedronGeometry(0.05, 1).translate(0, 0.065, -0.3)],
      ...[0, 1, 2].map((i) => { const a = (i / 3) * TAU + H; return ['armor', b(0.028, 0.028, 0.17, Math.cos(a) * 0.088, 0.065 + Math.sin(a) * 0.088, -0.31)]; }),
      ['violet', new THREE.TorusGeometry(0.094, 0.007, 6, 24).translate(0, 0.065, -0.25)],
      ['rust', b(0.165, 0.03, 0.06, 0, 0.1, 0.06)],
      ['violet', b(0.012, 0.012, 0.16, 0.082, 0.09, 0)],
    ]);
    this.weapons = [halo, lance, event];

    // legs (origin at the hip)
    const leg = (side) => group([
      ['suit', c(0.092, 0.075, 0.42, 10, 0, -0.22, 0)],
      ['armor', b(0.15, 0.26, 0.09, 0, -0.2, -0.07)],
      ['armor', b(0.13, 0.11, 0.13, 0, -0.45, -0.02)],
      ['suit', c(0.068, 0.056, 0.4, 10, 0, -0.68, 0.01)],
      ['armor', b(0.14, 0.28, 0.12, 0, -0.68, -0.035)],
      ['cyan', b(0.012, 0.22, 0.012, side * 0.074, -0.66, -0.06)],
      ['armor', b(0.15, 0.12, 0.27, 0, -0.92, -0.07)],
      ['rust', b(0.155, 0.035, 0.09, 0, -0.9, -0.17)],
      ['suit', b(0.155, 0.035, 0.29, 0, -0.985, -0.07)],
      ['cyan', b(0.08, 0.014, 0.02, 0, -0.9, 0.07)],
    ]);
    this.legL = leg(-1); this.legR = leg(1);

    viewScene.add(this.left, this.right, this.legL, this.legR);
    for (const w of this.weapons) { viewScene.add(w); w.visible = false; w.scale.setScalar(0.88); }
    this.right.scale.setScalar(0.92); this.left.scale.setScalar(0.92);
  },

  /* ---------- one-shot triggers ---------- */
  jump() { this.bounceV -= 0.45; },
  footfall() { this.step ^= 1; },
  land(impact) {
    const k = clamp(impact / 28, 0.12, 1.4);
    this.dipV -= k * 3.4;
    this.bounceV -= k * 0.9;
  },
  punch(v) { this.fovKick = Math.max(this.fovKick, v); },
  dash(d) { this.tDash = 0.28; this.fovKick = Math.max(this.fovKick, 0.8); this.dashX = d.x * P.right.x + d.z * P.right.z; this.dashZ = d.x * P.fwd.x + d.z * P.fwd.z; },
  mantle(vault) { this.tMantle = 0.36; this.vaulting = vault; this.dipV -= vault ? 0.8 : 1.4; },
  kickOff(side) { this.tKickOff = 0.3; this.kickSide = side; this.fovKick = Math.max(this.fovKick, 0.45); },
  grappleFire() { this.tGrapple = 0.3; },
  kick() { this.tKick = 0.42; this.fovKick = Math.max(this.fovKick, 0.4); },
  gauntlet() { this.tPunch = 0.3; },
  execute() { this.tExec = 0.4; this.fovKick = 1; },
  fire(kind, power = 1) {
    this.recoilV += kind === 0 ? 1.1 : kind === 1 ? 4.5 * power : 5;
    this.muzzleT = kind === 0 ? 0.05 : 0.12;
    LIGHTS.viewFlash.color.setHex(kind === 2 ? 0xb060ff : 0x7fe8ff);
    LIGHTS.viewFlash.intensity = kind === 0 ? 3 : 8;
  },
  vent(dur) { this.tVent = dur; this.ventDur = dur; },
  swap() { this.tSwitch = 0.3; },

  /* ---------- camera ---------- */
  updateCamera(dt, alpha) {
    const p = this.camPos.lerpVectors(P.prev, P.pos, alpha);
    const targetEye = P.state === 'slide' ? 0.78 : P.height - 0.18;
    this.eyeH = damp(this.eyeH, targetEye, 16, dt);
    // landing dip spring
    this.dipV += (-this.dip * 170 - this.dipV * 19) * dt;
    this.dip += this.dipV * dt;
    this.dip = clamp(this.dip, -0.7, 0.25);

    const v = P.vel;
    const hs = hLen(v);
    const lateral = v.x * P.right.x + v.z * P.right.z;
    let roll = 0;
    if (P.state === 'wallrun') roll = -0.15 * (P.wallN.x * P.right.x + P.wallN.z * P.right.z);
    else if (P.state === 'swing') roll = -clamp(lateral * 0.0055, -0.16, 0.16);
    else if (P.state === 'slide') roll = 0.045 - clamp(lateral * 0.003, -0.03, 0.03);
    else if (P.state === 'surf' || P.state === 'rail' || P.state === 'ride') roll = -clamp(lateral * 0.004 + (P.look.x * v.z - P.look.z * v.x) * 0.002, -0.09, 0.09);
    else roll = -clamp(lateral * 0.0014, -0.025, 0.025);
    if (this.tDash > 0) roll -= this.dashX * 0.05 * (this.tDash / 0.28);
    if (!SETTINGS.tilt) roll = 0;
    this.roll = damp(this.roll, roll, 11, dt);

    const walking = P.grounded && P.state === 'ground' && hs > 1.5;
    this.bobAmp = damp(this.bobAmp, walking ? Math.min(1, hs / 14) : 0, 9, dt);
    if (walking) this.bob += dt * Math.min(hs, 18) * 0.82;
    const bobY = Math.abs(Math.sin(this.bob)) * 0.055 * this.bobAmp;

    const speed = v.length();
    let fov = 78;
    if (SETTINGS.fovfx) fov += smooth(clamp((speed - 14) / 34, 0, 1)) * 20 + this.fovKick * 6 + FLOW.tier * 0.8;
    this.fov = damp(this.fov, fov, 9, dt);
    this.fovKick = Math.max(0, this.fovKick - dt * 3.4);

    const tr = FX.trauma * FX.trauma;
    const t = TIME.frame * 0.9;
    const sx = (Math.sin(t * 1.31) + Math.sin(t * 2.77)) * 0.5, sy = (Math.sin(t * 1.73 + 2) + Math.sin(t * 3.11)) * 0.5, sz = Math.sin(t * 2.03 + 4);
    const shake = SETTINGS.shake ? 1 : 0;

    camera.position.set(p.x, p.y + this.eyeH + this.dip * 0.55 + bobY, p.z);
    camera.position.addScaledVector(FX.kickDir, 0.18 * shake);
    camera.rotation.set(
      clamp(P.pitch + this.dip * 0.06 + (sy * tr * 0.045 - this.recoil * 0.011) * 1, -1.55, 1.55),
      P.yaw + sx * tr * 0.04,
      this.roll + sz * tr * 0.05 * shake);
    if (!P.alive) { camera.position.y = p.y + 0.35; camera.rotation.z = 0.5; }
    if (Math.abs(camera.fov - this.fov) > 0.01) { camera.fov = this.fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  },

  /* map a point in view-model space into the world, matching its screen position */
  toWorld(local, out, depth) {
    out.copy(local).project(viewCamera);
    out.z = 0.5;
    out.unproject(camera);
    out.sub(camera.position).normalize().multiplyScalar(depth).add(camera.position);
    return out;
  },
  wristWorld(out) { return this.toWorld(this._v2.set(this.left.position.x - 0.06, this.left.position.y + 0.07, this.left.position.z), out, 0.8); },
  muzzleWorld(out) {
    const r = this.right.position;
    return this.toWorld(this._v2.set(r.x - 0.015, r.y + 0.07, r.z - (WEAP.current === 1 ? 0.72 : 0.38)), out, 1.1);
  },

  update(dt, time) {
    if (this.shown !== WEAP.current) { this.shown = WEAP.current; for (let i = 0; i < 3; i++) this.weapons[i].visible = i === this.shown; }
    for (const k of ['tMantle', 'tGrapple', 'tKick', 'tPunch', 'tDash', 'tSwitch', 'tVent', 'tKickOff', 'muzzleT', 'tExec']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);

    this.bounceV += (-this.bounceY * 130 - this.bounceV * 15) * dt;
    this.bounceY += this.bounceV * dt;
    this.bounceY = clamp(this.bounceY, -0.16, 0.1);
    this.recoilV += (-this.recoil * 190 - this.recoilV * 21) * dt;
    this.recoil += this.recoilV * dt;
    this.recoil = clamp(this.recoil, -0.2, 0.55);

    let dy = P.yaw - this.lastYaw, dp = P.pitch - this.lastPitch;
    this.lastYaw = P.yaw; this.lastPitch = P.pitch;
    this.swayX = damp(this.swayX, clamp(dy * 1.4, -0.09, 0.09), 12, dt);
    this.swayY = damp(this.swayY, clamp(-dp * 1.4, -0.07, 0.07), 12, dt);

    const bx = Math.cos(this.bob) * 0.016 * this.bobAmp, by = Math.abs(Math.sin(this.bob)) * 0.018 * this.bobAmp;
    const breathe = Math.sin(time * 1.7) * 0.0035;
    const airLift = !P.grounded && P.state === 'air' ? clamp(-P.vel.y * 0.0017, -0.035, 0.05) : 0;
    const st = P.state;

    // ----- left arm -----
    const L = this.left;
    let lx = -0.31, ly = -0.285, lz = -0.52, lrx = 0.12, lry = -0.2, lrz = 0.12;
    // ----- right arm -----
    let rx = 0.27, ry = -0.265, rz = -0.45, rrx = 0, rry = 0.04, rrz = 0;

    if (this.tGrapple > 0 || GRAPPLE.state === 'attached') {
      // the launcher arm reaches for whatever the cable holds
      lx = -0.31; ly = -0.21; lz = -0.68; lrx = 0.05; lry = -0.06; lrz = -0.3;
      if (GRAPPLE.state === 'attached') {
        const d = this._v.copy(GRAPPLE.anchor).applyMatrix4(camera.matrixWorldInverse).normalize();
        lry = clamp(Math.atan2(-d.x, -d.z), -0.8, 0.8) * 0.8 - 0.05;
        lrx = clamp(Math.asin(clamp(d.y, -1, 1)), -0.8, 0.9) * 0.8;
        ly += d.y * 0.07; lx += d.x * 0.06;
      }
    }
    if (WEAP.magnet || WEAP.orbit.length) { lx = -0.22; ly = -0.15; lz = -0.55; lrz = -0.9; lry = 0.05; lrx = 0.35; }
    if (WEAP.held) { lx = -0.36; ly = -0.24; lz = -0.56; lrz = 0.2; }
    if (this.tPunch > 0) { const k = Math.sin((1 - this.tPunch / 0.3) * PI); lz -= 0.25 * k; lx += 0.12 * k; ly += 0.1 * k; lrz -= 0.8 * k; }
    if (this.tExec > 0) { const k = Math.sin((1 - this.tExec / 0.4) * PI); lz -= 0.32 * k; lx += 0.2 * k; ly += 0.1 * k; lrz -= 2.2 * k; }
    if (BOSS.gripping) {
      // buried in her chest, hauling the core out
      const g = BOSS.grip, j = (Math.random() - 0.5) * 0.018 * (0.4 + g);
      lx = -0.1 + j; ly = -0.14 + j; lz = -0.82 + g * 0.22; lrx = 0.05; lry = -0.25; lrz = -1.3;
      ry -= 0.15; rz += 0.07;
    }
    if (st === 'ride') { lx = -0.2; ly = -0.24; lz = -0.6; lrx = -0.4; lrz = 1.3; }
    if (st === 'wallrun') {
      const side = P.wallN.x * P.right.x + P.wallN.z * P.right.z;   // positive: wall on the left
      if (side > 0.2) { lx = -0.46; ly = -0.14; lz = -0.55; lrz = 1.2; lry = 0.45; }
      else { rx = 0.4; rrz = -0.35; lx = -0.22; ly = -0.22; }
    }
    if (st === 'rail' || st === 'surf') { lx = -0.46; ly = -0.2; lz = -0.5; lrz = 0.7; lry = 0.35; rx = 0.33; rrz = -0.12; }
    if (st === 'slam') { lx = -0.36; ly = -0.02; lz = -0.45; lrx = 0.9; lrz = 0.4; ry = -0.18; rrx = 0.35; }
    if (st === 'dash' || this.tDash > 0) { const k = this.tDash / 0.28; lz += 0.09 * k * this.dashZ; rz += 0.07 * k * this.dashZ; lx -= 0.05 * k; rx += 0.05 * k; lrz += 0.3 * k * this.dashX; rrz += 0.2 * k * this.dashX; }
    if (this.tMantle > 0) {
      // hands slap the ledge, then push down past the hips
      const k = 1 - this.tMantle / 0.36;
      const reach = Math.sin(Math.min(1, k * 1.5) * PI * 0.5);
      const push = smooth(clamp((k - 0.45) / 0.55, 0, 1));
      const w = Math.sin(clamp(k, 0, 1) * PI) ** 0.4;
      lx = lerp(lx, -0.25, w); ly = lerp(ly, -0.08 - push * 0.38, w); lz = lerp(lz, -0.58 + reach * 0.02, w);
      lrx = lerp(lrx, -0.35 - push * 0.4, w); lrz = lerp(lrz, 0, w);
      if (!this.vaulting) { rx = lerp(rx, 0.25, w); ry = lerp(ry, -0.09 - push * 0.38, w); rrx = lerp(rrx, -0.3 - push * 0.4, w); }
      else ry -= w * 0.08;
    }
    if (this.tKickOff > 0) { const k = Math.sin((1 - this.tKickOff / 0.3) * PI); lz += 0.06 * k; rz += 0.06 * k; lrz += this.kickSide * 0.4 * k; rrz += this.kickSide * 0.3 * k; }
    if (this.tKick > 0) { ly -= 0.05; rx += 0.05; rrz -= 0.2; }

    L.position.set(lx + this.swayX * 0.7 + bx, ly + this.swayY * 0.7 - by + this.bounceY + breathe + airLift, lz);
    L.rotation.set(lrx + this.swayY, lry + this.swayX * 1.4, lrz + this.swayX * 1.6, 'YXZ');

    // weapon pose
    const sw = this.tSwitch > 0 ? Math.sin((this.tSwitch / 0.3) * PI * 0.5) : 0;
    let vx = 0, vz = 0, vrz = 0;
    if (this.tVent > 0) {
      const k = 1 - this.tVent / this.ventDur;
      const e = Math.sin(clamp(k * 1.15, 0, 1) * PI) ** 0.5;
      vrz = e * 1.1; vx = -e * 0.07; vz = e * 0.05;
      if (Math.random() < dt * 40) {
        this.muzzleWorld(this._v);
        FX.soft.spawn(this._v.x, this._v.y, this._v.z, P.vel.x + rand(-0.4, 0.4), P.vel.y + rand(0.4, 1.2), P.vel.z + rand(-0.4, 0.4), 0.45, 0.5, 0.55, 0.05, 0.4, -0.5, 1, 0, 0.25);
      }
    }
    const charge = WEAP.lance.charge;
    const tremble = WEAP.current === 1 && charge > 0 ? charge * 0.004 : 0;
    const R = this.right;
    R.position.set(rx + vx + this.swayX * 0.9 + bx * 1.2 + rand(-tremble, tremble), ry + this.swayY * 0.9 - by * 1.2 + this.bounceY * 1.15 + breathe + airLift - sw * 0.3 + rand(-tremble, tremble), rz + vz + this.recoil * 0.13);
    R.rotation.set(rrx + this.recoil * 0.28 + this.swayY * 1.3 - sw * 0.7, rry + this.swayX * 1.5, rrz + vrz + this.swayX * 1.8, 'YXZ');
    const W3 = this.weapons[WEAP.current];
    W3.position.copy(R.position); W3.rotation.copy(R.rotation);

    // glow on the weapon tracks its heat or charge
    if (WEAP.current === 0) {
      const h = WEAP.halo.heat / 100;
      this.mats.heat.color.setRGB(0.06 + h * 3.4, 1.05 - h * 0.7, 1.55 - h * 1.45);
    } else if (WEAP.current === 1) {
      this.mats.heat.color.setRGB(0.1 + charge * 1.6, 1.0 + charge * 3, 1.5 + charge * 3.5);
    }
    const magnetOn = WEAP.magnet || WEAP.orbit.length > 0;
    this.mats.cyanHot.color.setRGB(0.5, magnetOn ? 3.2 + Math.sin(time * 30) : 3.2, magnetOn ? 5 : 4);

    this.updateLegs(dt, time);
  },

  updateLegs(dt, time) {
    const st = P.state;
    const A = this.legL, B = this.legR;
    let show = false;
    const camP = camera.rotation.x;
    // hips sit below and behind the eye; legs follow the view down
    A.position.set(-0.13, -0.62, 0.02); B.position.set(0.13, -0.62, 0.02);
    A.rotation.set(0, 0, 0); B.rotation.set(0, 0, 0);
    if (this.tKick > 0) {
      const k = 1 - this.tKick / 0.42;
      const ext = k < 0.32 ? smooth(k / 0.32) : 1 - smooth(clamp((k - 0.6) / 0.4, 0, 1));
      B.position.set(0.16 - ext * 0.1, -0.5 + ext * 0.28, -0.05 - ext * 0.22);
      B.rotation.set(0.35 + ext * 1.35, 0, 0.1 * (1 - ext));
      B.visible = true; A.visible = P.state === 'slide';
      return;
    }
    if (st === 'slide') {
      show = true;
      const j = Math.sin(time * 45) * 0.006;
      A.position.set(-0.2, -0.36 + j, -0.14); A.rotation.set(1.46, 0.14, -0.05);
      B.position.set(0.09, -0.43 - j, 0.04); B.rotation.set(1.34, -0.04, 0.08);
    } else if (st === 'slam') {
      show = true;
      A.position.set(-0.16, -0.52, -0.2); A.rotation.set(0.55, 0, -0.08);
      B.position.set(0.16, -0.5, -0.32); B.rotation.set(0.8, 0, 0.08);
    } else if (st === 'surf') {
      show = true;
      const bank = this.roll * 2;
      A.position.set(-0.2, -0.56, -0.34); A.rotation.set(0.34, 0.3, -0.12 + bank);
      B.position.set(0.22, -0.56, -0.12); B.rotation.set(0.12, -0.3, 0.14 + bank);
    } else if (st === 'wallrun' || st === 'swing' || st === 'zip' || st === 'rail' || (st === 'air' && camP < -0.5) || st === 'mantle' || st === 'spine') {
      show = camP < -0.35 || st === 'wallrun' && camP < -0.15;
      const cyc = st === 'wallrun' ? time * 13 : time * 2.3;
      const amp = st === 'wallrun' ? 0.55 : 0.14;
      A.position.set(-0.15, -0.66, -0.1); B.position.set(0.15, -0.66, -0.1);
      A.rotation.x = 0.22 + Math.sin(cyc) * amp; B.rotation.x = 0.22 - Math.sin(cyc) * amp;
    } else if (st === 'ground') {
      show = camP < -0.75;
      A.position.set(-0.15, -0.66, -0.16); B.position.set(0.15, -0.66, -0.16);
      A.rotation.x = Math.sin(this.bob) * 0.45 * this.bobAmp; B.rotation.x = -A.rotation.x;
    }
    A.visible = B.visible = show;
    // counter the view pitch so the legs stay in the world, not on the visor
    if (show && st !== 'slide') {
      const k = clamp(-camP, 0, 1.2) * 0.35;
      A.position.y += k * 0.1; B.position.y += k * 0.1;
    }
  },
};

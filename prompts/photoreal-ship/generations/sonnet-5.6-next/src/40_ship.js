// ---------------------------------------------------------------------------
// Assembles the Storm Petrel and turns a moment of weather + motion into the
// state of her gear: bracing, sail plan, helm, swinging lamps and lights.
// ---------------------------------------------------------------------------
class Ship {
  constructor(world) {
    this.world = world;
    this.lights = [];
    this.lamps = [];
    this.dyn = [];
  }

  addStatic(G, mats, o = {}) {
    if (!G.count) return null;
    const mesh = new THREE.Mesh(G.build(), mats.gbuf);
    mesh.matrixAutoUpdate = false;
    this.world.add(mesh, Object.assign({ gbuf: mats.gbuf, shadow: mats.shadow, pshadow: mats.pshadow }, o));
    return mesh;
  }
  addMoving(geo, mats, o = {}) {
    const mesh = new THREE.Mesh(geo, mats.gbuf);
    mesh.matrixAutoUpdate = false;
    this.world.add(mesh, Object.assign({ gbuf: mats.gbuf, shadow: mats.shadow, pshadow: mats.pshadow }, o));
    return mesh;
  }

  build() {
    const world = this.world;
    const mats = makeMaterialSet();
    this.mats = mats;
    makeHullLUT();
    const rust = [];
    const H = new Geo(), D = new Geo(), Sp = new Geo(), Rg = new Geo(), F = new Geo();
    const GL = new GlassBuilder();
    this.glass = GL;
    buildHullShell(H);
    buildHullTrim(H, rust);
    buildDecks(D, GL, rust);
    buildDeckFittings(F, GL, rust);
    buildSpars(Sp, rust);

    // ---- rig description -------------------------------------------------
    const R = new RigDesc();
    const rig = { R, S: null, sails: {} };
    this.rig = rig;
    buildPinRails(R);
    buildStandingRigging(R, Rg);
    for (const d of SQUARE_SAILS) rig.sails[d.id] = new Sail(d.id, 'square', d);
    for (const d of TRI_SAILS) rig.sails[d.id] = new Sail(d.id, 'tri', d);
    rig.sails.spanker = new Sail('spanker', 'quad', {});
    const ens = new Sail('ensign', 'flag', { len: 3.4, hgt: 2.1, hoistFn: S => V3().copy(S.spanker.gE).add(V3(-0.1, -0.12, 0)) });
    const pen = new Sail('pennant', 'flag', { len: 11.0, hgt: 0.42, pennant: true, hoistFn: () => mastPt('main', MASTS.main.truck - 0.12, 2) });
    this.flags = [ens, pen];
    // the rig functions need a state before the first update
    rig.S = this.makeState(0, fullWeather(PRESETS.trade), null, {});
    for (const id in rig.sails) this.shapeSail(rig.sails[id], rig.S, true);
    buildRunningRigging(R, Rg, rig);
    this.wheelPos = V3(-29.25, walkDeckY(-29.25, 0) + 0.86, 0);
    for (const side of [-1, 1]) {
      const w = side < 0 ? 'P' : 'S';
      const grip = R.fit('wheel:grip' + w, 'spar', () => {
        const a = side * 2.2 + rig.S.helm * 3.2;
        return V3(-29.59, this.wheelPos.y + Math.cos(a) * 0.84, Math.sin(a) * 0.84);
      }, { type: 'wheel' });
      const eye = R.fit('wheel:eye' + w, 'cleat', V3(-29.66, walkDeckY(-29.66, side * 1.28) + 0.09, side * 1.28), { type: 'deck' });
      R.rope('wheel becket ' + w, 'running', [grip, eye], 0.016, { sag: 0.02, seg: 6 });
      Rg.add(new THREE.TorusGeometry(0.05, 0.013, 8, 18), mAt(R.P(eye).clone().add(V3(0, -0.03, 0)), 0.2, 0.3), { mat: MAT.IRON });
    }
    buildRailGeo(Rg, R);
    buildPinCoils(Rg, R);
    buildDeckCoils(F);
    const decor = [];
    buildHardware(this, Rg, R, decor);

    this.addStatic(H, mats, {});
    this.addStatic(D, mats, {});
    this.addStatic(F, mats, {});
    this.addStatic(Sp, mats, {});
    this.addStatic(Rg, mats, {});

    this.rigSys = new RigSystem(world, rig, decor);

    // ---- sails ------------------------------------------------------------
    const sm = makeSailMaterials();
    for (const s of [...Object.values(rig.sails), ...this.flags]) {
      s.mesh.material = sm.gbuf; s.mesh.matrixAutoUpdate = false;
      s.item = world.add(s.mesh, { gbuf: sm.gbuf, shadow: sm.shadow, pshadow: sm.pshadow, cull: false });
    }

    // ---- yards, furled bundles and reef rolls -------------------------------
    this.yardMeshes = {};
    this.furls = {};
    for (const Y of YARDS) {
      this.yardMeshes[Y.id] = this.addMoving(buildYardGeo(Y), mats);
      const fr = [0.235, 0.19, 0.135, 0.105][Y.lvl];
      this.furls[Y.id] = { m: this.addMoving(furlBundleGeo(Y.L * 0.9, fr, Y.L * 31), mats), r: fr };
      if (Y.lvl === 1) this.furls[Y.id + ':reef'] = { m: this.addMoving(furlBundleGeo(Y.L * 0.86, 0.17, Y.L * 77), mats), r: 0.17 };
    }
    this.headBundles = {};
    for (const T of TRI_SAILS) this.headBundles[T.id] = this.addMoving(furlBundleGeo(1, 0.15, T.clewX * 13 + 500), mats);
    this.spankerBundle = this.addMoving(furlBundleGeo(1, 0.17, 4321), mats);
    {
      const boom = new Geo();
      const L = SPANKER.boomLen;
      boom.tube([V3(0, 0, 0), V3(0, 0, -L * 0.5), V3(0, 0, -L - 0.35)], s => 0.13 + 0.07 * Math.sin(Math.PI * clamp(s * 0.8 + 0.1, 0, 1)), 18, { mat: MAT.SPAR });
      for (const z of [0.5, L * 0.45, L - 0.1]) boom.add(new THREE.TorusGeometry(0.19, 0.018, 6, 22), mT(0, 0, -z), { mat: MAT.IRON });
      this.boomMesh = this.addMoving(boom.build(), mats);
      const gaff = new Geo();
      const Lg = SPANKER.gaffLen;
      gaff.tube([V3(0, 0, 0), V3(0, 0, -Lg * 0.5), V3(0, 0, -Lg - 0.3)], s => lerp(0.14, 0.075, s), 16, { mat: MAT.BLACKWOOD });
      for (const e of [-1, 1]) gaff.tube([V3(e * 0.28, 0, 0.46), V3(e * 0.2, 0, 0.12), V3(e * 0.08, 0, -0.45)], 0.05, 8, { mat: MAT.VARNISH });
      this.gaffMesh = this.addMoving(gaff.build(), mats);
    }
    // ---- wheel and bell ----------------------------------------------------
    { const w = new Geo(); buildWheel(w); this.wheelMesh = this.addMoving(w.build(), mats); }
    { const b = new Geo(); buildBell(b); this.bellMesh = this.addMoving(b.build(), mats); const c = new Geo(); buildClapper(c); this.clapperMesh = this.addMoving(c.build(), mats); }

    // ---- lamps --------------------------------------------------------------
    this.buildLights(mats);

    rust.sort((a, b) => b[3] - a[3]);
    const rl = [];
    for (const r of rust) { if (rl.length >= 20) break; if (r[2] !== 0) rl.push(r); }
    for (const m of ['fore', 'main']) for (const side of [-1, 1]) rl.push([MASTS[m].x0 - 2.4, sheerY(MASTS[m].x0 - 2.4) + 0.05, side, 0.8]);
    for (let i = 0; i < 24; i++) { const r = rl[i]; U.uRustX.value[i].set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0, r ? r[3] : 0); }
  }

  buildLights(mats) {
    const add = o => { this.lights.push(Object.assign({ type: 1, axis: V3(1, 0, 0), cos: 0, room: 0, size: 0.12, range: 14, vol: 1, shadow: 0, group: 'ship', pos: V3(), cur: V3(), I: 0 }, o)); return this.lights[this.lights.length - 1]; };
    const hang = (name, pivot, drop, size, emit, room, color, intensity, range, o = {}) => {
      const g = new Geo(); lanternGeo(g, size, emit, { room });
      const stem = new Geo(); stem.tube([V3(0, 0, 0), V3(0, drop, 0)], 0.008, 5, { mat: MAT.IRON, room });
      const lg = new Geo(); lg.append(g, mT(0, 0, 0));
      if (drop > 0.01) lg.append(stem, mT(0, 0, 0));
      const geo = lg.build();
      geo.translate(0, -drop, 0);
      const mesh = this.addMoving(geo, mats, { room, rooms: room ? [room] : null, interior: room > 0, cast: false });
      const L = drop + 0.2 * size;
      const light = add({ name, color, intensity, range, room, size: 0.09 * size, shadow: o.shadow || 0, group: o.group || (room ? 'cabin' : 'lantern'), emit, vol: o.vol === undefined ? 1 : o.vol });
      const lamp = { name, pivot, L, mesh, light, pend: o.pend || 1, phase: this.lamps.length * 1.37 };
      this.lamps.push(lamp);
      // hook the lamp hangs from
      return lamp;
    };
    const warm = [1.0, 0.55, 0.2], white = [1.0, 0.86, 0.62];
    const dyl = (x, z, h) => V3(x, walkDeckY(x, z) + h, z);
    hang('lantern poop front', V3(POOP_X + 0.28, sheerY(POOP_X) + 1.36, 2.2), 0.06, 1.15, EMIT.LANTERN, 0, warm, 2.6, 13, { shadow: 3, pend: 1 });
    hang('lantern galley', V3(GALLEY_BOX.x0 - 0.3, sheerY(2.1) + 2.06, -1.55), 0.1, 1.15, EMIT.LANTERN, 0, warm, 2.4, 12, { shadow: 2, pend: 1 });
    hang('lantern galley fore', V3(GALLEY_BOX.x1 + 0.28, sheerY(7.9) + 2.06, 1.5), 0.1, 1.15, EMIT.LANTERN, 0, warm, 2.2, 12, { shadow: 2, pend: 1 });
    hang('lantern focsle break', V3(FOCS_X - 0.28, sheerY(FOCS_X) + 1.3, 1.0), 0.04, 1.1, EMIT.LANTERN, 0, warm, 2.2, 12, { shadow: 2, pend: 1 });
    hang('lantern waist', V3(-11.2, sheerY(-11.2) + 3.05, -3.4), 0.55, 1.15, EMIT.LANTERN, 0, warm, 2.0, 13, { shadow: 1, pend: 2 });
    // brackets that the deck lanterns hang from
    const br = new Geo();
    for (const l of this.lamps) br.tube([l.pivot.clone().add(V3(l.name.includes('poop') ? -0.28 : l.name.includes('fore') && l.name.includes('galley') ? -0.28 : l.name === 'lantern galley' ? 0.3 : l.name.includes('focsle') ? 0.28 : 0, 0.05, 0)), l.pivot.clone().add(V3(0, 0.07, 0)), l.pivot.clone()], 0.016, 6, { mat: MAT.IRON });
    br.tube([V3(-11.2, sheerY(-11.2) + 3.12, -3.4), V3(-11.2, sheerY(-11.2) + 3.55, -3.9), V3(-11.1, sheerY(-11.2) + 3.7, -4.9)], 0.014, 5, { mat: MAT.IRON });
    this.addStatic(br, mats, {});

    // sidelights in their painted boards on the fore rigging, masthead light on the fore stay
    const sb = new Geo();
    for (const side of [-1, 1]) {
      const x = 13.9, y = sheerY(x) + 2.62, z = side * (hullHalf(x, sheerY(x) + 0.9) + 0.34);
      const col = side < 0 ? [0.11, 0.008, 0.006] : [0.004, 0.052, 0.020];
      sb.box(0.95, 0.5, 0.06, mT(x + 0.12, y, z - side * 0.2), { mat: MAT.PLAIN, tint: col, p1: 0.5 });
      sb.box(0.06, 0.5, 0.34, mT(x - 0.34, y, z - side * 0.05), { mat: MAT.PLAIN, tint: col, p1: 0.5 });
      sb.box(0.95, 0.05, 0.4, mT(x + 0.12, y - 0.27, z - side * 0.03), { mat: MAT.BLACKWOOD });
      const lg = new Geo(); lanternGeo(lg, 1.2, side < 0 ? EMIT.PORT : EMIT.STBD, {});
      sb.append(lg, mT(x, y + 0.2, z));
      add({ name: side < 0 ? 'port light' : 'starboard light', pos: V3(x + 0.04, y - 0.04, z + side * 0.06), color: side < 0 ? [1.0, 0.045, 0.02] : [0.04, 1.0, 0.36], intensity: 2.6, range: 22, type: 2, axis: V3(0.556, 0, side * 0.831), cos: 0.556, group: 'lantern', size: 0.12, vol: 1.2 });
    }
    {
      const p = mastPt('fore', MASTS.fore.top - 1.0, 0, 0, MASTS.fore.r + 0.42);
      const lg = new Geo(); lanternGeo(lg, 1.2, EMIT.MASTHEAD, {});
      sb.append(lg, mT(p.x, p.y + 0.25, p.z));
      sb.tube([p.clone().add(V3(-0.42, 0.3, 0)), p.clone().add(V3(0, 0.26, 0))], 0.016, 6, { mat: MAT.IRON });
      add({ name: 'masthead light', pos: p.clone().add(V3(0.06, 0.0, 0)), color: white, intensity: 2.8, range: 26, type: 2, axis: V3(1, 0, 0), cos: -0.383, group: 'lantern', size: 0.12, vol: 1.2 });
    }
    for (const side of [-1, 1]) {
      const p = sternLanternPos(side);
      sternLanternGeo(sb, p);
      add({ name: 'stern lantern', pos: p.clone().add(V3(-0.02, 0.02, 0)), color: [1.0, 0.57, 0.22], intensity: 2.7, range: 15, group: 'lantern', size: 0.2, vol: 1.1, shadow: 0 });
    }
    this.addStatic(sb, mats, { cast: false });
    add({ name: 'binnacle', pos: V3(-28.12, walkDeckY(-28, 0) + 1.12, 0), color: [1.0, 0.52, 0.2], intensity: 0.20, range: 3.2, group: 'lantern', size: 0.06, vol: 0 });
    // light spilling out of windows, skylights and deck prisms
    const spill = (name, pos, axis, cos, intensity, range, color = [1.0, 0.56, 0.23], size = 0.4) => add({ name, pos, axis: axis.normalize(), cos, intensity, range, color, type: 3, size, group: 'cabin', vol: 0.35 });
    for (const z of [-1.55, 0, 1.55]) spill('stern window glow', V3(transomX(3.3, z) - 0.12, 3.3, z), V3(-1, -0.42, 0), 0.42, 1.15, 17);
    for (const side of [-1, 1]) spill('quarter badge glow', V3(-29.9, 3.3, side * (hullHalf(-29.9, 3.3) + 0.5)), V3(-0.35, -0.55, side), 0.3, 0.45, 10);
    spill('skylight glow', V3(-26.4, poopDeckY(-26.4, 0) + 0.52, 0), V3(0, 1, 0), 0.18, 0.9, 13);
    spill('saloon skylight glow', V3(-21.65, poopDeckY(-21.6, 0) + 0.48, 0), V3(0, 1, 0), 0.2, 0.55, 10);
    for (const z of [-1.15, 1.15]) spill('poop door glow', V3(POOP_X + 0.14, sheerY(POOP_X) + 1.2, z), V3(1, -0.35, 0), 0.35, 0.45, 7);
    for (const side of [-1, 1]) spill('galley window glow', V3(5.0, sheerY(5) + 1.35, side * (GALLEY_BOX.hz + 0.12)), V3(0, -0.45, side), 0.35, 0.4, 7);
    spill('prism glow', V3(-3.6, mainDeckY(-3.6, 2.7) + 0.06, 2.7), V3(0, 1, 0), 0.3, 0.06, 3.5, [1.0, 0.7, 0.4], 0.1);

    // interior lamps (positions inside the rooms)
    buildInteriorLights(this, hang, add);
  }

  // ------------------------------------------------------------------ state
  makeState(t, W, motion, extra) {
    const wa = W.windDir * DEG;
    const yaw = motion ? motion.yaw : 0;
    const speed = motion ? motion.speed : W.speed;
    // apparent wind in the ship's frame
    const ax = Math.cos(wa) * W.wind - speed, az = Math.sin(wa) * W.wind;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const windShip = V3(c * ax + s * az, 0, -s * ax + c * az);
    const appSpeed = windShip.length();
    windShip.normalize();
    const ang = Math.atan2(Math.sin(wa), Math.cos(wa) - Math.min(speed / Math.max(W.wind, 0.5), 0.85) * 0.45);
    const brace = clamp(ang * 0.66, -0.62, 0.62);
    const leeSign = Math.sin(wa) >= 0 ? 1 : -1;
    const S = { t, W, wind: W.wind, windShip, appSpeed, leeSign, brace, yards: {}, sailSet: {}, flog: extra.flog || {}, reef: W.sails.reef };
    const B = windBeaufort(W.wind);
    const plan = W.sails;
    const deepStorm = smooth(9.45, 10.05, B);
    for (const Y of YARDS) {
      let set;
      if (Y.lvl === 0) set = Y.mast === 'mizzen' ? plan.course * (1 - smooth(6.9, 7.8, B)) : plan.course;
      else if (Y.lvl === 1) set = Y.mast === 'main' ? 1 : 1 - deepStorm;
      else set = Y.lvl === 2 ? plan.tgallant : plan.royal;
      S.sailSet[Y.id] = set;
    }
    for (const T of TRI_SAILS) {
      let set = plan[T.plan] !== undefined ? plan[T.plan] : 1;
      if (T.id === 'foreStaysail') set = plan.jibInner * (1 - deepStorm);
      S.sailSet[T.id] = set;
    }
    S.sailSet.spanker = plan.spanker;
    if (extra.sailOverride) Object.assign(S.sailSet, extra.sailOverride);
    const lvlFan = [0.93, 1.0, 1.05, 1.1];
    for (const Y of YARDS) {
      let y = Y.yH;
      if (Y.lvl === 1) y = lerp(Y.yL, Y.yH - (Y.yH - Y.yL) * 0.38 * S.reef, smooth(0.04, 0.9, S.sailSet[Y.id]));
      else if (Y.lvl >= 2) y = lerp(Y.yL, Y.yH, smooth(0.04, 0.9, S.sailSet[Y.id]));
      const beta = brace * lvlFan[Y.lvl] * (Y.mast === 'mizzen' && Y.lvl === 0 ? 0.9 : 1) + 0.006 * fbm1(t * 0.6 + Y.lvl, 41, 2);
      S.yards[Y.id] = yardPose(Y, y, beta);
    }
    S.rig = this.rig.R;
    S.spanker = spankerPose(S);
    // the lashed wheel eases a few degrees in its beckets as the sea works the rudder
    S.helm = helmAngle(t, W.wind, motion ? motion.rollRate : 0);
    S.motion = motion;
    return S;
  }
  shapeSail(sail, S, force) {
    if (sail.type === 'square') shapeSquare(sail, S);
    else if (sail.type === 'tri') shapeTri(sail, S);
    else if (sail.type === 'quad') shapeSpanker(sail, S);
    else shapeFlag(sail, S);
  }

  // pose everything that moves relative to the hull
  update(S, view) {
    const rig = this.rig;
    rig.S = S;
    this.rigSys.updateDynamicFits();
    for (const id in rig.sails) { const s = rig.sails[id]; this.shapeSail(s, S); s.item.visible = s.visible; }
    for (const f of this.flags) { this.shapeSail(f, S); f.item.visible = true; }
    this.rigSys.update();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V3(1, 1, 1);
    for (const Y of YARDS) {
      const p = S.yards[Y.id], mesh = this.yardMeshes[Y.id];
      q.setFromAxisAngle(V3(0, 1, 0), -p.beta);
      mesh.matrix.compose(p.c, q, one);
      const set = S.sailSet[Y.id];
      const furl = this.furls[Y.id];
      const grow = smooth(0.22, 0.035, set);
      furl.m.userData.item.visible = grow > 0.03;
      if (grow > 0.03) furl.m.matrix.compose(onYard(p, 0, p.r * 0.78 + furl.r * grow * 0.42, p.r * 0.42), q, V3(grow, grow, 1));
      const reef = this.furls[Y.id + ':reef'];
      if (reef) {
        const g = smooth(0.06, 0.65, S.reef) * (set > 0.045 ? 1 : 0);
        reef.m.userData.item.visible = g > 0.05;
        if (g > 0.05) reef.m.matrix.compose(onYard(p, 0, -p.r - 0.12 * g, p.r * 0.75), q, V3(g, g, 1));
      }
    }
    // headsail bundles stowed along their stays
    for (const T of TRI_SAILS) {
      const set = S.sailSet[T.id], b = this.headBundles[T.id];
      const grow = smooth(0.25, 0.05, set) * (T.plan === 'storm' ? 0 : 1);
      b.userData.item.visible = grow > 0.05;
      if (grow > 0.05) {
        const A = rig.R.P(T.stayA), B = rig.R.P(T.stayB);
        const a = V3().lerpVectors(B, A, T.tack), c = V3().lerpVectors(B, A, T.tack + 0.15);
        const len = a.distanceTo(c), dir = V3().subVectors(c, a).normalize();
        q.setFromUnitVectors(V3(0, 0, 1), dir);
        b.matrix.compose(V3().addVectors(a, c).multiplyScalar(0.5).add(V3(0, 0.12, 0)), q, V3(grow, grow, len));
      }
    }
    {
      const sp = S.spanker;
      const set = S.sailSet.spanker, grow = smooth(0.3, 0.05, set);
      this.spankerBundle.userData.item.visible = grow > 0.05;
      if (grow > 0.05) {
        const a = sp.bA.clone().add(V3(-0.42, 0.55, 0)), c = sp.gA.clone().add(V3(-0.46, -0.4, 0));
        q.setFromUnitVectors(V3(0, 0, 1), V3().subVectors(c, a).normalize());
        this.spankerBundle.matrix.compose(V3().addVectors(a, c).multiplyScalar(0.5), q, V3(grow, grow, a.distanceTo(c)));
      }
      q.setFromUnitVectors(V3(0, 0, -1), sp.dirB); this.boomMesh.matrix.compose(sp.bA, q, one);
      q.setFromUnitVectors(V3(0, 0, -1), sp.dirG); this.gaffMesh.matrix.compose(sp.gA, q, one);
    }
    // wheel, bell and lamps
    q.setFromAxisAngle(V3(1, 0, 0), S.helm * 3.2);
    this.wheelMesh.matrix.compose(this.wheelPos, q, one);
    const bell = view.bell || { swing: 0, clapper: 0 };
    const bp = BELL_POS();
    q.setFromAxisAngle(V3(0, 0, 1), bell.swing);
    this.bellMesh.matrix.compose(bp, q, one);
    q.setFromAxisAngle(V3(1, 0, 0), bell.clapper);
    this.clapperMesh.matrix.compose(bp.clone().add(V3(0, -0.075, 0)), q, one);
    for (const lamp of this.lamps) {
      const p = view.pendulum(lamp);
      // lamp hangs along p (unit vector in ship space)
      q.setFromUnitVectors(V3(0, -1, 0), p);
      lamp.mesh.matrix.compose(lamp.pivot, q, one);
      lamp.light.pos.copy(lamp.pivot).addScaledVector(p, lamp.L);
    }
    for (const w of this.world.items) w.mesh.matrixWorldNeedsUpdate = true;
  }
}

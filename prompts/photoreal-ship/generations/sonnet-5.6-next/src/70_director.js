// ---------------------------------------------------------------------------
// The director turns a moment (time, weather, hour, ship motion, camera) into
// one rendered frame. The film and the live view both come through here.
// ---------------------------------------------------------------------------
const ROOM_OPEN = [0, 1.0, 0.55, 0.8, 0.34, 0.2, 0, 0];
const ROOM_SHAFT = [0, 0.030, 0.014, 0.016, 0.012, 0.042, 0, 0];

function roomAt(p) {
  if (p.x > -31.6 && p.x < -23.85 && p.y > 1.75 && p.y < poopY(p.x) - 0.02 && Math.abs(p.z) < hullHalf(p.x, clamp(p.y, 1.8, 4)) - 0.05) return ROOM.CABIN;
  if (p.x >= -23.85 && p.x < POOP_X - 0.02 && p.y > 1.75 && p.y < poopY(p.x) - 0.02 && Math.abs(p.z) < hullHalf(p.x, p.y) - 0.05) return ROOM.SALOON;
  if (p.x > GALLEY_BOX.x0 && p.x < GALLEY_BOX.x1 && Math.abs(p.z) < GALLEY_BOX.hz - 0.02 && p.y > sheerY(p.x) && p.y < sheerY(p.x) + GALLEY_BOX.h + 0.1) return ROOM.GALLEY;
  if (p.x > FOCS_X + 0.1 && p.x < 29.4 && p.y > 1.2 && p.y < focsY(p.x) - 0.04 && Math.abs(p.z) < hullHalf(p.x, p.y) - 0.05) return ROOM.FOCSLE;
  if (p.x > -16.1 && p.x < 23.6 && p.y > -5 && p.y < Math.min(sheerY(p.x) - 0.1, p.x > FOCS_X ? 1.6 : 9) && Math.abs(p.z) < hullHalf(p.x, p.y) - 0.05) return ROOM.HOLD;
  return 0;
}
let probe = null;
function seaHeightGPU(x, z) {
  if (!probe) {
    probe = {
      rt: makeRT(1, 1, { type: THREE.FloatType, nearest: true }), buf: new Float32Array(4),
      mat: fsPass(GLSL_COMMON + GLSL_FOCUS + GLSL_OCEANSAMPLE + `out vec4 o; uniform vec2 uProbe; void main(){ o = vec4(oceanHeightAt(uProbe), 0.0, 0.0, 1.0); }`, { uProbe: { value: new THREE.Vector2() } }),
    };
  }
  probe.mat.uniforms.uProbe.value.set(x, z);
  runPass(probe.mat, probe.rt);
  renderer.readRenderTargetPixels(probe.rt, 0, 0, 1, 1, probe.buf);
  return probe.buf[0];
}
const insideHull = p => { const b = hullHalf(p.x, p.y); return b > 0 && Math.abs(p.z) < b - 0.03 && p.y < deckAt(p.x) + 0.1; };

class Director {
  constructor(app) {
    this.app = app;
    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.12, 60000);
    this.out = [1280, 720];
    this.shipM = new THREE.Matrix4();
    this.size = '';
    this.shadowLamps = [];
  }
  async init() {
    bootMsg('reading the sea'); await yieldUI();
    const t0 = performance.now();
    this.track = new MotionTrack(this.app.waves, filmWeather, FILM_FOCUS, -32, 62.5);
    console.log(`SP: motion track ${(performance.now() - t0).toFixed(0)} ms, ${this.track.slams.length} bow slams, ${this.track.slaps.length} counter slaps`);
    if (typeof FilmEvents === 'function') this.events = new FilmEvents(this.track);
    if (typeof Controls === 'function') this.controls = new Controls(this);
    if (typeof SoundSystem === 'function') this.sound = new SoundSystem(this);
    if (typeof UI === 'function') this.ui = new UI(this);
  }
  start() {
    if (this.controls && !/[?&]bench\b/.test(location.search)) this.controls.start();
  }

  setSize(w, h, qname, over) {
    const q = Object.assign({}, QUALITY[qname], over || {});
    const key = `${w}x${h}:${qname}:${JSON.stringify(over || {})}`;
    if (key === this.size) return this.q;
    this.size = key; this.q = q; this.qname = qname;
    renderer.setSize(w, h, false);
    const iw = Math.round(w * q.scale), ih = Math.round(h * q.scale);
    this.app.pipe.setQuality(q); this.app.pipe.resize(iw, ih); this.app.post.resize(iw, ih);
    this.app.post.histValid = false;
    this.camera.aspect = w / h;
    this.out = [w, h];
    return q;
  }

  // ---- one lighting sample -------------------------------------------------
  // d: {t, W, tod, moon, motion, cam, flog, bell, flash, lights, focus, epoch, weatherAt, sub, jitter, lens, amortize, newFrame}
  renderSample(d) {
    const app = this.app, ship = app.ship, W = d.W, m = d.motion, t = d.t;
    const shipX = m.x, shipZ = m.z;
    shipMatrix(m, this.shipM);
    U.uShipMat.value.copy(this.shipM); U.uShipInv.value.copy(this.shipM).invert();
    app.world.ship.matrix.copy(this.shipM); app.world.shipFx.matrix.copy(this.shipM);

    // the sea itself does not depend on the camera, so it is raised first
    const sim = app.oceanSim;
    sim.update(t, W);
    sim.updateFoam(t, d.weatherAt || (() => W), d.epoch || 'live');
    for (let i = 0; i < 3; i++) {
      const L = CASCADES[i].L;
      U.uCascOff.value[i].set(fract(shipX / L) + 0.5 / sim.N, fract(shipZ / L) + 0.5 / sim.N);
    }
    U.uOceanOrigin.value.set(shipX, shipZ);
    const fw = d.focus;
    if (fw && fw.A > 0) { U.uFocus.value.set(fw.x - shipX, fw.z - shipZ, t - fw.t, fw.A); U.uFocus2.value.set(fw.dx, fw.dz, fw.L, 0); }
    else U.uFocus.value.set(0, 0, 0, 0);

    // camera -------------------------------------------------------------
    const cam = this.camera, c = d.cam;
    const toRender = (v, frame) => {
      const p = v.clone();
      if (frame === 'ship') p.applyMatrix4(this.shipM);
      else if (frame === 'yaw') p.applyAxisAngle(V3(0, 1, 0), -m.yaw);
      return p;
    };
    const pos = toRender(c.pos, c.frame || 'world'), tgt = toRender(c.target, c.targetFrame || c.frame || 'world');
    // never let an exterior drone dip through the sea by accident
    if (c.minAbove !== undefined) {
      // look a little ahead and to the sides so the lens clears the next crest too
      let wh = -1e9;
      for (const [ox, oz] of [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) wh = Math.max(wh, seaHeightGPU(pos.x + ox, pos.z + oz) - (ox || oz ? 0.35 : 0));
      const floor = wh + c.minAbove;
      if (pos.y < floor + 0.8) pos.y = floor + 0.8 * Math.exp((pos.y - floor - 0.8) / 0.8);
    }
    if (c.waterline !== undefined) pos.y = seaHeightGPU(pos.x, pos.z) + c.waterline;
    const up = V3(0, 1, 0);
    if (c.frame === 'ship') up.lerp(V3(0, 1, 0).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(this.shipM)), c.rideRoll === undefined ? 0.8 : c.rideRoll).normalize();
    if (c.roll) up.applyAxisAngle(V3().subVectors(tgt, pos).normalize(), c.roll);
    cam.fov = c.fov || 40;
    cam.near = c.near || 0.12; cam.far = 60000;
    // a lens skimming the surface needs its near plane pulled in, or the sea at its glass is clipped away
    if (pos.y < 6 && c.frame !== 'ship' && Math.abs(pos.y - seaHeightGPU(pos.x, pos.z)) < 0.45) cam.near = Math.min(cam.near, 0.025);
    cam.position.copy(pos); cam.up.copy(up); cam.lookAt(tgt);
    // thin-lens jitter for depth of field, sub-pixel jitter for anti-aliasing
    if (d.lens && c.aperture > 0) {
      const focus = c.focus || pos.distanceTo(tgt);
      const rm = new THREE.Matrix4().makeRotationFromQuaternion(cam.quaternion);
      const right = V3().setFromMatrixColumn(rm, 0), upv = V3().setFromMatrixColumn(rm, 1);
      const fp = pos.clone().addScaledVector(V3().subVectors(tgt, pos).normalize(), focus);
      cam.position.addScaledVector(right, d.lens[0] * c.aperture).addScaledVector(upv, d.lens[1] * c.aperture);
      cam.lookAt(fp);
    }
    cam.updateProjectionMatrix();
    if (d.jitter) {
      cam.projectionMatrix.elements[8] += (d.jitter[0] * 2) / app.pipe.w;
      cam.projectionMatrix.elements[9] += (d.jitter[1] * 2) / app.pipe.h;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    }
    cam.updateMatrixWorld(true);
    U.uSubSample.value = d.sub || 0;

    // sky and light ------------------------------------------------------
    const flash = d.flash || null;
    let flashR = null;
    if (flash && flash.intensity > 0.002) flashR = Object.assign({}, flash, { pos: V3(flash.world.x - shipX, flash.world.y, flash.world.z - shipZ), cloudPos: V3(flash.world.x - shipX, flash.cloudY, flash.world.z - shipZ) });
    applyEnvironment(W, d.tod, d.moon, t, flashR);
    const camShip = cam.position.clone().applyMatrix4(U.uShipInv.value);
    const room = roomAt(camShip);
    const cd = V3(), ce = V3(); cloudLight(W, cd, ce);
    if (d.newFrame !== false || (flash && flash.intensity > 0.002)) {
      U.uCamPos.value.copy(cam.position);
      // squalls on the horizon while the gale builds and as it moves away
      app.sky.cloudU.uCurtain.value = clamp(smooth(0.3, 0.8, W.overcast) * 0.75 + W.rain * 0.4 + (W.biolum || 0) * 0.55 + (d.curtain || 0), 0, 1);
      app.sky.update(env.sunDir, env.moonDir, W.haze, cd, ce, d.amortize || 1);
    }
    U.uCloudShadowXf.value.set(0, 0, 6500, 1);

    // ocean ----------------------------------------------------------------
    const spd = m.speed;
    U.uShipState.value.set(spd, m.yaw, 1.0 - 0.35 * smooth(14, 26, W.wind), clamp(spd * spd * 0.026, 0, 1.1) * (1 + 0.5 * clamp(-m.bowVel * 0.6, 0, 1.2)));
    U.uHullEnds.value.set(29.3, -28.6, 5.45, clamp((Math.abs(m.portWash) + Math.abs(m.stbdWash) + Math.abs(m.bowVel) * 0.35) * 0.35, 0, 1));
    app.ocean.extra.uSeaLook.value.set(W.foam, W.streaks, 1 - smooth(2, 7, W.wind), 1 - 0.88 * smooth(7, 20, W.wind));

    // ship ------------------------------------------------------------------
    const S = ship.makeState(t, W, m, { flog: d.flog || {} });
    const view = { bell: d.bell, pendulum: lamp => pendDir(m, lamp.pend, lamp.phase, t) };
    ship.update(S, view);
    if (app.interior) app.interior.update(S, m, t, W, d, room, camShip);
    if (app.scenery) app.scenery.update(t, W, d, m, cam, this.shipM);
    this.applyLights(d, cam, camShip, room, m, flashR);
    if (app.fx) app.fx.update(t, W, d, m, cam, room, this.shipM, this.track, S);
    app.world.ship.updateMatrixWorld(true);
    app.world.scene.updateMatrixWorld(true);
    app.world.fx.updateMatrixWorld(true);

    // underwater state ---------------------------------------------------------
    let underState = 0;
    if (room === 0 && !insideHull(camShip) && cam.position.y < 9) {
      const dh = cam.position.y - seaHeightGPU(cam.position.x, cam.position.z);
      underState = dh < -0.7 ? 1 : dh < 0.7 ? 2 : 0;
    }
    U.uCamUnder.value = underState === 1 ? 1 : 0;
    const fog = app.pipe.mFog.uniforms;
    fog.uUnderState.value = underState;
    fog.uRoomInfo.value.set(room, ROOM_SHAFT[room] * (0.25 + 0.75 * (1 - env.nightF)), room === ROOM.HOLD ? 1.0 : 0.35, 0);

    // shadows ------------------------------------------------------------------
    let focus, half0;
    if (room > 0) { focus = cam.position.clone(); half0 = 9; }
    else {
      const fwd = V3(0, 0, -1).applyQuaternion(cam.quaternion);
      const distShip = cam.position.distanceTo(V3(0, 6, 0));
      half0 = clamp(distShip * 0.28, 9, 30);
      focus = cam.position.clone().addScaledVector(fwd, half0 * 0.8);
      if (distShip > 55) focus.set(0, 7, 0);
      focus.x = clamp(focus.x, -34, 38); focus.z = clamp(focus.z, -14, 14); focus.y = clamp(focus.y, 0, 40);
    }
    const frame = {
      keyDir: env.keyDir, shadowFocus: focus, shadowHalf0: half0, shadowCenter: V3(2, 16, 0).applyMatrix4(this.shipM),
      shadowLamps: this.shadowLamps, reflection: underState === 0 && room === 0 && cam.position.distanceTo(V3(0, 8, 0)) < 420, wet: W.wet,
    };
    // broken cloud and a low light make shafts; solid overcast or clear sky do not
    const broken = smooth(0.14, 0.38, W.cloudCover) * (1 - smooth(0.72, 0.96, W.cloudCover));
    const lowSun = 1 - smooth(0.2, 0.62, env.keyDir.y);
    fog.uRays.value = broken * lowSun * (env.keyIsBolt ? 0 : 1) * (1 - smooth(1500, 500, W.vis));
    fog.uRayMean.value = clamp(1 - W.cloudCover * 0.85, 0.2, 0.85);
    fog.uCloudBaseY.value = W.cloudBase;
    this.lastRoom = room; this.lastUnder = underState;
    app.pipe.render(cam, frame);
    return { room, underState };
  }

  applyLights(d, cam, camShip, room, m, flashR) {
    const ship = this.app.ship, W = d.W, t = d.t;
    const on = d.lights || { lantern: true, cabin: true, lighthouse: true };
    const lampsOn = Math.max(smooth(7, -0.5, env.sunEl), smooth(1600, 520, W.vis), smooth(0.45, 0.8, W.overcast));
    const cabinLevel = lerp(0.42, 1.0, lampsOn);
    const day = smooth(-7, 28, env.sunEl);
    const skyE = (0.012 + 3.6 * day) * (1 - 0.62 * W.overcast) + 0.012 * (1 - W.overcast) * env.nightF;
    const dayTint = [lerp(0.55, 0.78, day), lerp(0.68, 0.90, day), 1.0];
    const flick = seed => 1 + 0.07 * fbm1(t * 7.3, seed, 3) + 0.035 * fbm1(t * 17, seed + 9, 2);
    const emit = U.uEmit.value;
    const set = (i, r, g, b, k) => emit[i].set(r * k, g * k, b * k);
    const L = on.lantern ? lampsOn : 0, C = on.cabin ? 1 : 0;
    set(EMIT.LANTERN, 1.0, 0.56, 0.2, 5.2 * L * flick(1));
    set(EMIT.PORT, 1.0, 0.03, 0.012, 4.6 * L);
    set(EMIT.STBD, 0.02, 1.0, 0.3, 3.6 * L);
    set(EMIT.MASTHEAD, 1.0, 0.86, 0.62, 5.4 * L);
    set(EMIT.BINNACLE, 1.0, 0.5, 0.16, 0.55 * L * flick(2));
    set(EMIT.STERN, 1.0, 0.55, 0.19, 4.4 * L * flick(3));
    set(EMIT.WINDOW, 1.0, 0.49, 0.16, 1.25 * C * lampsOn);
    set(EMIT.CABINLAMP, 1.0, 0.55, 0.2, 4.2 * C * cabinLevel * flick(4));
    set(EMIT.SMALL, 1.0, 0.55, 0.2, 2.0 * C * cabinLevel * flick(6));
    set(EMIT.STOVE, 1.0, 0.30, 0.06, 3.4 * flick(5));
    const cand = [];
    const camPos = cam.position;
    for (const l of ship.lights) {
      let k, col = l.color;
      if (l.group === 'daylight') { k = skyE * l.intensity; col = [l.color[0] * dayTint[0], l.color[1] * dayTint[1], l.color[2] * dayTint[2]]; }
      else if (l.group === 'cabin') k = l.intensity * C * (l.room > 0 ? cabinLevel : lampsOn) * flick(l.name.length);
      else if (l.group === 'fire') k = l.intensity * (0.8 + 0.2 * flick(8));
      else k = l.intensity * L * flick(l.name.length + 11);
      if (k < 1e-4) continue;
      // which lights can matter to this view
      if (room > 0) { if (!(l.room === room || (l.room === 0 && l.type !== 3 && l.pos.distanceTo(camShip) < 12))) continue; }
      else if (l.room > 0) { if (!d.section && !(camShip.distanceTo(l.pos) < 22 && l.group !== 'daylight')) continue; }
      l.cur.copy(l.pos).applyMatrix4(this.shipM);
      const dist = camPos.distanceTo(l.cur);
      const score = k * (l.room === room ? 20 : 1) * l.range / (6 + dist);
      cand.push({ l, k, col, score });
    }
    cand.sort((a, b) => b.score - a.score);
    const sel = cand.slice(0, MAX_LIGHTS - 1);
    // the lighthouse: a narrow, hugely intense beam that lights whatever it crosses
    const sc = this.app.scenery;
    const lhU = this.app.pipe.mFog.uniforms;
    if (sc && sc.dir && sc.on > 0.02 && sc.lampPos.length() < 2600) {
      lhU.uLHPos.value.copy(sc.lampPos); lhU.uLHDir.value.copy(sc.dir);
      lhU.uLHInfo.value.set(6500 * sc.on, 0.045, 1, 0);
      if (room === 0) {
        const toShip = V3(0, 9, 0).sub(sc.lampPos).normalize();
        const side = Math.sign(toShip.x * sc.dir.x + toShip.z * sc.dir.z) || 1;
        const axis = side > 0 ? sc.dir : V3(-sc.dir.x, sc.dir.y, -sc.dir.z);
        const dd = sc.lampPos.length();
        sel.push({ l: { type: 4, cur: sc.lampPos, axis, cos: Math.cos(0.105), range: 3200, size: 1.5, room: 0, vol: 0, beam: true }, k: (0.06 + 0.16 * smooth(1500, 450, W.vis)) * dd * dd * sc.on, col: [1.0, 0.92, 0.74] });
      }
    } else lhU.uLHInfo.value.set(0, 0.03, 0, 0);
    // up to four lamps cast shadows
    const shadowers = sel.filter(e => e.l.shadow > 0).sort((a, b) => (b.l.room === room) - (a.l.room === room) || (b.l.shadow * b.score) - (a.l.shadow * a.score)).slice(0, POINT_SLOTS);
    this.shadowLamps = [];
    const slotOf = new Map();
    shadowers.forEach((e, i) => { slotOf.set(e.l, i); this.shadowLamps.push({ pos: e.l.cur.clone(), range: Math.min(e.l.range, 22), room: e.l.room, slot: i }); });
    const q = new THREE.Quaternion().setFromRotationMatrix(this.shipM);
    for (let i = 0; i < MAX_LIGHTS; i++) {
      const e = sel[i];
      if (!e) { U.uLightPos.value[i].set(0, -999, 0, 0.001); U.uLightCol.value[i].set(0, 0, 0, 1); U.uLightAxis.value[i].set(0, 1, 0, 0); U.uLightMeta.value[i].set(9, -1, 0.1, 0); continue; }
      const l = e.l;
      U.uLightPos.value[i].set(l.cur.x, l.cur.y, l.cur.z, l.range);
      U.uLightCol.value[i].set(e.col[0] * e.k, e.col[1] * e.k, e.col[2] * e.k, l.type);
      // arcs stay in ship space (the shader rotates back); cones are carried with the hull
      const ax = l.type === 3 ? l.axis.clone().applyQuaternion(q) : l.axis;
      U.uLightAxis.value[i].set(ax.x, ax.y, ax.z, l.cos);
      U.uLightMeta.value[i].set(l.room, slotOf.has(l) ? slotOf.get(l) : -1, l.size, l.vol);
    }
    U.uNumLights.value = sel.length;
    this.lightCount = sel.length;
    // bounce light inside each room
    for (let r = 1; r < 8; r++) {
      const open = ROOM_OPEN[r] || 0;
      const a = U.uRoomAmb.value[r];
      a.set(dayTint[0], dayTint[1], dayTint[2]).multiplyScalar(skyE * open * 0.075);
      const warmK = C * cabinLevel * (r === ROOM.HOLD ? 0.006 : 0.014);
      a.x += 1.0 * warmK + 0.0006; a.y += 0.55 * warmK + 0.0006; a.z += 0.24 * warmK + 0.0006;
      if (d.section) a.multiplyScalar(5).addScalar(0.05 + 0.1 * day);   // cutaways are drawn as if the side were open to the sky
    }
    // deck prisms glow downward into the hold
    const fog = this.app.pipe.mFog.uniforms;
    DECK_PRISMS.forEach(([x, z], i) => fog.uPrism.value[i].set(x, sheerY(x), z, ((i % 3) - 1) * 0.6));
    fog.uPrismCount.value = DECK_PRISMS.length;
    fog.uPrismCol.value.set(0.55, 0.88, 0.76).multiplyScalar(skyE * 0.55 + env.sunLight.y * 0.16);
  }

  exposureFor(d, room) {
    let e = autoExposureEV(d.W);
    if (room > 0) {
      // indoors the iris opens: daylight rooms sit between window and shadow
      const inside = lerp(1.25, 5.2, env.nightF) * (room === ROOM.HOLD ? 1.75 : room === ROOM.FOCSLE ? 1.45 : 1.0);
      e = Math.max(e * 2.6, inside);
    }
    return e * Math.pow(2, d.ev || 0);
  }

  look(d, room, extra) {
    const g = gradeFor(d.W);
    const c = d.cam;
    return Object.assign({
      exposure: this.exposureFor(d, room), bloom: 0.045 + 0.035 * smooth(2500, 300, d.W.vis) + 0.02 * d.W.rain + 0.02 * env.nightF,
      grain: 0.011 + 0.014 * env.nightF, vignette: 0.22, flare: 1.0, drops: c.drops || 0, dropSeed: c.dropSeed || 0, frameSeed: Math.floor((d.t + 100) * 60) % 997,
    }, g, extra || {});
  }

  present(tex, look) {
    this.app.post.finish(tex, look, this.out[0], this.out[1], null);
  }
}

const HALTON = [[0.5, 0.333], [0.25, 0.667], [0.75, 0.111], [0.125, 0.444], [0.625, 0.778], [0.375, 0.222], [0.875, 0.556], [0.0625, 0.889], [0.5625, 0.037], [0.3125, 0.37], [0.8125, 0.704], [0.1875, 0.148]];

// ---- the film -------------------------------------------------------------
const MOON_PHASE_FILM = 0.64;
Director.prototype.filmDesc = function (t, frameT) {
  const W = filmWeather(t), motion = this.track.sample(t);
  const cam = filmCamera(t, frameT);
  return {
    t, W, tod: filmTod(t), moon: MOON_PHASE_FILM, motion, cam, flash: this.events.flashAt(t), flog: filmFlog(t), bell: this.events.bellPose(t),
    focus: FILM_FOCUS, epoch: 'film', weatherAt: filmWeather, ev: FILM_EV(t), film: true,
  };
};
// One film frame: several samples spread across a 180 degree shutter with sub-pixel
// and lens jitter, accumulated in linear light. A pure function of t.
Director.prototype.renderFilmFrame = function (t, opts) {
  const o = opts || {};
  const w = o.width || 1920, h = o.height || 1080;
  this.setSize(w, h, 'film', o.q);
  const K = o.samples || 4, shutter = 1 / 120;
  const frameT = clamp(t, 0, FILM_LEN);
  let tex = null, last = null, room = 0;
  for (let k = 0; k < K; k++) {
    const ts = clamp(frameT + ((k + 0.5) / K - 0.5) * shutter, 0, FILM_LEN);
    const d = this.filmDesc(ts, frameT);
    d.jitter = [HALTON[k % 12][0] - 0.5, HALTON[k % 12][1] - 0.5];
    const a = (k + 0.5) / K * TAU * 1.618, r = Math.sqrt((k + 0.5) / K);
    d.lens = [Math.cos(a * 2.4) * r, Math.sin(a * 2.4) * r];
    d.sub = k;
    d.newFrame = k === 0;
    // the cloud field is evaluated once per frame at its central time
    const res = this.renderSample(d);
    if (k === (K >> 1)) { last = d; room = res.room; }
    tex = this.app.post.accumulate(this.app.pipe.out.texture, k);
  }
  const dc = this.filmDesc(frameT, frameT);
  const look = this.look(dc, room);
  const lensDrops = look.drops;
  look.drops = lensDrops;
  this.present(tex, look);
  return { room, exposure: look.exposure };
};
const WARM_TIMES = [2.0, 9.0, 13.1, 15.8, 20.5, 23.0, 25.5, 30.9, 36.0, 41.0, 44.36, 52.0, 58.0];
window.__warmup = async () => {
  const dir = APP.director;
  if (dir.warmed) return;
  for (let pass = 0; pass < 2; pass++) {
    for (const t of WARM_TIMES) { dir.renderFilmFrame(t, Object.assign({}, dir.filmOpts || {}, { samples: 2 })); await new Promise(r => setTimeout(r, 40)); }
    renderer.getContext().finish();
    await new Promise(r => setTimeout(r, 1200));
  }
  dir.warmed = true;
};
window.renderAt = t => {
  const live = APP.director.controls && APP.director.controls.live;
  if (live) live.manual = true;                      // the film takes over the canvas
  if (!APP.director.warmed) { for (const w of WARM_TIMES) APP.director.renderFilmFrame(w, { samples: 2 }); APP.director.warmed = true; }
  APP.director.renderFilmFrame(t, APP.director.filmOpts || {});
};

// ---- debug stills ----------------------------------------------------------
window.__still = async (o) => {
  const dir = APP.director;
  dir.setSize(o.width || 1280, o.height || 720, o.quality || 'film', o.q);
  const t = o.t || 0;
  if (o.film) {
    const info = dir.renderFilmFrame(t, { width: o.width || 1280, height: o.height || 720, samples: o.samples || 4, q: o.q });
    return { info: Object.assign(info, { sunEl: +env.sunEl.toFixed(1), lights: dir.lightCount }), url: APP.canvas.toDataURL('image/png') };
  }
  const W = o.preset ? fullWeather(PRESETS[o.preset]) : filmWeather(t);
  const tod = o.tod !== undefined ? o.tod : filmTod(t);
  let motion = dir.track.sample(t);
  if (o.rest) motion = Object.assign({}, motion, { heave: 0, pitch: 0, roll: o.roll || 0, yaw: 0 });
  const cam = { pos: V3().fromArray(o.cam.pos), target: V3().fromArray(o.cam.target || [0, 0, 0]), fov: o.cam.fov || 40, frame: o.cam.frame || 'yaw', targetFrame: o.cam.targetFrame, drops: o.drops || 0, near: o.cam.near, waterline: o.cam.waterline, minAbove: o.cam.minAbove, aperture: 0, rideRoll: o.cam.rideRoll };
  if (o.cam.towardSun) { const az = sunAzimuth(((tod % 24) + 24) % 24) + (o.cam.towardSun.az || 0); cam.target.copy(dirFromAzEl(az, o.cam.towardSun.el || 4, V3())).multiplyScalar(1000).add(cam.pos); cam.frame = 'world'; cam.targetFrame = 'world'; }
  const samples = o.samples || 3;
  U.uDebugBack.value = o.debugBack ? 1 : 0;
  let tex = null, info = null;
  const flash = o.flash ? { intensity: o.flash, world: V3(motion.x + (o.flashPos ? o.flashPos[0] : 500), 330, motion.z + (o.flashPos ? o.flashPos[2] : -300)), cloudY: 800, power: 0.4, cloudPower: 0.9 } : (dir.events && o.film ? dir.events.flashAt(t) : null);
  for (let k = 0; k < samples; k++) {
    const jx = samples > 1 ? HALTON[k % 12][0] - 0.5 : 0, jy = samples > 1 ? HALTON[k % 12][1] - 0.5 : 0;
    U.uOceanMask.value = o.oceanMask ? 1 : 0;
    if (o.section) U.uSection.value.set(o.section[0], o.section[1], o.section[2], 1); else U.uSection.value.set(0, 0, 0, 0);
    const d = { t, W, section: !!o.section, tod, moon: o.moon !== undefined ? o.moon : 0.64, motion, cam, jitter: [jx, jy], sub: k, newFrame: k === 0, flash, lights: o.lights, bell: dir.events.bellPose(t), events: o.preset ? null : dir.events, focus: o.noFocus ? null : FILM_FOCUS, epoch: 'still:' + (o.preset || 'film'), weatherAt: o.preset ? () => W : filmWeather, flog: o.flog, ev: o.ev || 0 };
    const r = dir.renderSample(d);
    tex = APP.post.accumulate(APP.pipe.out.texture, k);
    info = { d, r };
  }
  const look = dir.look(info.d, info.r.room, o.look);
  if (o.debugBack || o.oceanMask) Object.assign(look, { exposure: 1.0, bloom: 0, flare: 0, grain: 0, vignette: 0, drops: 0 });
  dir.present(tex, look);
  U.uDebugBack.value = 0; U.uOceanMask.value = 0; U.uSection.value.set(0, 0, 0, 0);
  return { info: { exp: +look.exposure.toFixed(3), room: info.r.room, under: info.r.underState, sunEl: +env.sunEl.toFixed(1), lights: dir.lightCount }, url: APP.canvas.toDataURL('image/png') };
};
window.__rigCheck = () => APP.ship.rigSys.check();

// compare the CPU wave field that floats the ship with the GPU surface that is drawn
window.__heightCheck = (t) => {
  const dir = APP.director, m = dir.track.sample(t), n = 64;
  const mat = fsPass(GLSL_COMMON + GLSL_FOCUS + GLSL_OCEANSAMPLE + `out vec4 o; uniform vec2 uPts[64]; void main(){ int i = int(gl_FragCoord.x); o = vec4(oceanHeightAt(uPts[i]), 0.0, 0.0, 1.0); }`, { uPts: { value: Array.from({ length: n }, () => new THREE.Vector2()) } });
  const pts = [];
  for (let i = 0; i < n; i++) { const x = -30 + (i % 16) * 4, z = -12 + Math.floor(i / 16) * 8; pts.push([x, z]); mat.uniforms.uPts.value[i].set(x, z); }
  const rt = makeRT(n, 1, { type: THREE.FloatType, nearest: true });
  runPass(mat, rt);
  const buf = new Float32Array(n * 4); renderer.readRenderTargetPixels(rt, 0, 0, n, 1, buf);
  APP.waves.setWeather(filmWeather(t));
  let se = 0, mx = 0, sg = 0, sc = 0; const ex = [];
  for (let i = 0; i < n; i++) { const g = buf[i * 4], c = APP.waves.height(pts[i][0] + m.x, pts[i][1] + m.z, t, FILM_FOCUS, 3); se += (g - c) ** 2; mx = Math.max(mx, Math.abs(g - c)); sg += g * g; sc += c * c; if (i % 13 === 0) ex.push([pts[i], +g.toFixed(2), +c.toFixed(2)]); }
  return { t, rmsErr: +Math.sqrt(se / n).toFixed(3), maxErr: +mx.toFixed(3), rmsGPU: +Math.sqrt(sg / n).toFixed(3), rmsCPU: +Math.sqrt(sc / n).toFixed(3), heave: +m.heave.toFixed(2), pitch: +m.pitch.toFixed(3), roll: +m.roll.toFixed(3), ex };
};

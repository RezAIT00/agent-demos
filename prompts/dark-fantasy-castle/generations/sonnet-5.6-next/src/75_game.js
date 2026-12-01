// ---------------------------------------------------------------- the living world
function lerpEnv(a, b, k) {
  if (k >= 1) return b;
  if (k <= 0) return a;
  const out = {};
  for (const key of Object.keys(b)) {
    const x = a[key], y = b[key];
    if (y && y.isColor) out[key] = x.clone().lerp(y, k);
    else if (y && y.isVector3) out[key] = x.clone().lerp(y, k).normalize();
    else if (typeof y === 'number') out[key] = lerp(x, y, k);
    else if (key === 'grade') {
      const g = {};
      for (const gk of Object.keys(y)) g[gk] = Array.isArray(y[gk]) ? y[gk].map((v, i) => lerp(x[gk][i], v, k)) : lerp(x[gk], y[gk], k);
      out[key] = g;
    } else out[key] = k < 0.5 ? x : y;
  }
  return out;
}

class Game {
  constructor(W, fx, lights) {
    this.W = W; this.fx = fx; this.lights = lights;
    this.time = 0;
    this.hour = PRESETS.dyingsun.hour;
    this.weatherName = 'clear';
    this.weather = Object.assign({}, WEATHERS.clear);
    this.presetName = 'dyingsun';
    this.over = PRESETS.dyingsun.over; this.grade = PRESETS.dyingsun.grade;
    this.fromEnv = null; this.blend = 1; this.blendTime = 3.5;
    this.wetness = 0;
    this.env = computeEnvironment(this.hour, this.weather, this.over, this.grade);
    this.listeners = [];
    this.focus = null;
    this.forcedStrikes = [];
    this.pending = [];
    this.knockNext = 6;
    this.flash = null;
    this.lastStrikeId = null;
    W.mech.listeners.push((phase, m, dir) => this.emit('mech', { phase, id: m.id, kind: m.sound, pos: m.pos, dir, duration: m.duration }));
    this.initFires();
    this.proxy = this.makeProxy();
    this.initialLit = W.lights.map((l) => l.lit);
  }
  on(fn) { this.listeners.push(fn); }
  emit(type, data) { for (const fn of this.listeners) fn(type, data); }

  // every torch and brazier can be lit or put out
  initFires() {
    const W = this.W;
    let n = 0;
    for (const l of W.lights) {
      if (l.coals) l.coals.material = l.lit ? W.coalLit : W.coalDead;
      if (l.kind !== 'torch' && l.kind !== 'brazier') continue;
      const id = `${l.kind}-${n++}`;
      l.fireId = id;
      const word = l.kind;
      interactable(W, {
        id, light: l, pos: l.kind === 'brazier' ? V3(l.pos.x, l.pos.y - 0.7, l.pos.z) : V3(l.pos.x, l.pos.y - 0.1, l.pos.z), radius: l.kind === 'brazier' ? 3.0 : 2.8,
        prompt: () => (l.lit ? `Snuff the ${word}` : `Light the ${word}`),
        use: () => this.setFire(l, !l.lit),
      });
    }
  }
  setFire(l, on) {
    l.lit = on;
    l.power = on ? 0.05 : 1;
    l.ramp = on ? 1 : 0;
    if (l.coals) l.coals.material = on ? this.W.coalLit : this.W.coalDead;
    this.W.shadowVersion++;
    this.emit('sound', { name: on ? 'ignite' : 'snuff', pos: l.pos });
  }

  // a ring of faint gold marks interactables that have no mesh of their own
  makeProxy() {
    const g = mergeParts([{ g: new THREE.TorusGeometry(0.2, 0.012, 6, 36), layer: L.GOLD }]);
    const mat = surfaceMaterial({ objectSpace: true });
    const mesh = this.W.mesh(g, { material: mat, cast: false });
    mesh.visible = false;
    return mesh;
  }

  // ---------- sky and weather
  setPreset(name, instant = false) {
    const p = PRESETS[name];
    if (!p) return;
    this.fromEnv = this.env;
    this.blend = instant ? 1 : 0; this.blendTime = 3.5;
    this.presetName = name;
    this.over = p.over; this.grade = p.grade;
    this.hour = p.hour;
    this.setWeather(p.weather, instant);
    if (instant) { this.wetness = WEATHERS[p.weather].wet; this.env = this.targetEnv(); }
    this.emit('preset', { name });
  }
  setWeather(name, instant = false) {
    if (!WEATHERS[name]) return;
    this.weatherName = name;
    if (instant) { this.weather = Object.assign({}, WEATHERS[name]); this.wetness = WEATHERS[name].wet; }
    this.emit('weather', { name });
  }
  setHour(h) {
    if (this.presetName !== 'custom') {
      // the hand on the slider takes the sky back from any preset's painting
      this.fromEnv = this.env; this.blend = 0; this.blendTime = 0.7;
      this.presetName = 'custom'; this.over = {}; this.grade = {};
    }
    this.hour = mod(h, 24);
  }
  targetEnv() { return computeEnvironment(this.hour, this.weather, this.over, this.grade); }

  strikeSchedule(t) {
    // forced strikes (tests, tours) plus the storm's own rhythm
    let best = null;
    for (const s of this.forcedStrikes) {
      const a = strikeFlash(t - s.t) * s.strength;
      if (a > 0.004 && (!best || a > best.amount)) best = { amount: a, strike: s };
    }
    if (this.weather.bolt > 0.35) {
      const k = Math.floor(t / 6.4);
      for (let i = Math.max(0, k - 1); i <= k; i++) {
        const s = liveStrike(i);
        const a = strikeFlash(t - s.t) * s.strength * this.weather.bolt;
        if (a > 0.004 && (!best || a > best.amount)) best = { amount: a, strike: s };
        if (t >= s.t && t - s.t < 0.25 && this.lastStrikeId !== s.id) { this.lastStrikeId = s.id; this.emit('lightning', { pos: s.pos, strength: s.strength, t: s.t, id: s.id }); }
      }
    }
    if (!best) return null;
    const dir = best.strike.pos.clone().sub(V3(8, 0, -60)).setY(0).normalize().multiplyScalar(0.7).setY(0.72).normalize();
    return { amount: best.amount, dir, pos: best.strike.pos, id: best.strike.id };
  }
  forceStrike(pos) {
    const s = { id: 9000 + this.forcedStrikes.length, t: this.time + 0.05, pos: pos || V3(-240, -40, -420), strength: 1 };
    this.forcedStrikes.push(s);
    this.emit('lightning', { pos: s.pos, strength: 1, t: s.t, id: s.id });
    return s;
  }

  // ---------- interaction
  findFocus(camera, reachFrom) {
    const eye = reachFrom || camera.position;
    const fwd = camera.getWorldDirection(V3());
    let best = null, bestScore = -1e9;
    const to = V3();
    for (const it of this.W.interactables) {
      to.subVectors(it.pos, eye);
      const d = to.length();
      if (d > it.radius + 0.6 || !it.enabled()) continue;
      const dot = to.dot(fwd) / (d || 1);
      const need = d < 1.6 ? 0.45 : 0.8;
      if (dot < need) continue;
      const score = dot * 3 - d * 0.28;
      if (score > bestScore) { bestScore = score; best = it; }
    }
    return best;
  }
  setFocus(it) {
    if (this.focus === it) return;
    if (this.focus) for (const m of this.focus.meshes) m.material.uniforms.uHighlight.value = 0;
    this.focus = it;
    this.emit('focus', { it });
  }
  pulseHighlight() {
    const it = this.focus;
    const k = 0.34 + 0.14 * Math.sin(this.time * 4.2);
    this.proxy.visible = !!it && !it.meshes.length;
    if (!it) return;
    for (const m of it.meshes) m.material.uniforms.uHighlight.value = k;
    if (this.proxy.visible) {
      this.proxy.position.copy(it.pos);
      if (it.light && it.light.kind === 'brazier') this.proxy.position.y -= 0.0;
      this.proxy.scale.setScalar(it.light && it.light.kind === 'brazier' ? 3.4 : it.strikeOnly ? 2.4 : 1.1);
      this.proxy.material.uniforms.uHighlight.value = k * 1.8;
      if (this.camera) this.proxy.lookAt(this.camera.position);
      this.proxy.updateMatrixWorld(true);
    }
  }
  clearHighlight() { this.setFocus(null); this.proxy.visible = false; }
  use() {
    const it = this.focus;
    if (!it || it.strikeOnly) return false;
    it.use(this);
    this.emit('used', { id: it.id });
    return true;
  }
  strike(camera) {
    this.emit('sound', { name: 'swing', pos: camera.position });
    const ill = this.W.illusion;
    if (!ill || ill.mech.target > 0.5) return false;
    const to = V3().subVectors(ill.pos, camera.position);
    const d = to.length();
    if (d > 3.8 || to.dot(camera.getWorldDirection(V3())) / d < 0.7) return false;
    ill.mech.go(1);
    this.emit('used', { id: 'illusion' });
    return true;
  }
  ringBell() {
    this.W.bell.ringT = this.time;
    this.emit('sound', { name: 'bell', pos: this.W.bell.pos });
    this.emit('message', { text: 'The bell of the Last Flame tolls across the clouds.' });
  }
  onCandle(light) {
    this.emit('sound', { name: 'ignite', pos: light.pos });
    light.power = 0.1; light.ramp = 1;
    const lit = this.W.candelabra.filter((c) => c.lit).length;
    if (lit === this.W.candelabra.length) {
      this.pending.push({ at: this.time + 1.3, fn: () => { this.W.mech.get('crypt').go(1); this.emit('message', { text: 'Something vast and heavy moves beneath the altar.' }); } });
    }
  }
  igniteBeacon() {
    const b = this.W.beacon;
    if (b.lit) return;
    b.lit = true; b.power = 0.02; b.ramp = 1;
    b.coals.material = this.W.coalLit;
    this.W.shadowVersion++;
    this.emit('sound', { name: 'beacon', pos: b.pos });
    this.emit('message', { text: 'The beacon wakes. For the first time in an age, Vaelmorrow can be seen.' });
  }
  knock() {
    const b = this.W.barricade;
    if (this.time - b.knockT < 3.4) return;
    b.knockT = this.time;
    this.emit('sound', { name: 'knock', pos: b.pos });
  }

  // ---------- one simulation step
  update(dt, camera, walker) {
    const W = this.W;
    this.time += dt;
    this.camera = camera;
    const t = this.time;
    // weather eases toward its target
    const target = WEATHERS[this.weatherName];
    const k = 1 - Math.exp(-dt / 1.9);
    for (const key of WEATHER_KEYS) this.weather[key] += (target[key] - this.weather[key]) * k;
    // stone drinks slowly and dries slower
    const wetGoal = target.wet;
    this.wetness += clamp(wetGoal - this.wetness, -dt / 28, dt / 7);
    this.blend = Math.min(1, this.blend + dt / this.blendTime);
    const te = this.targetEnv();
    this.env = this.fromEnv && this.blend < 1 ? lerpEnv(this.fromEnv, te, ease(this.blend)) : te;
    this.flash = this.strikeSchedule(t);
    this.forcedStrikes = this.forcedStrikes.filter((s) => t - s.t < 2);
    for (let i = this.pending.length - 1; i >= 0; i--) if (t >= this.pending[i].at) { const p = this.pending.splice(i, 1)[0]; p.fn(); }
    W.mech.update(dt);
    for (const l of W.lights) {
      if (!l.ramp) continue;
      l.power = Math.min(1, l.power + dt / (l.kind === 'beacon' ? 1.8 : 0.7));
      if (l.power >= 1) l.ramp = 0;
    }
    for (const sw of W.swingers) sw.update(t, this.env.wind);
    poseBell(W, t);
    poseBarricade(W, t);
    if (walker) {
      const d = walker.distanceTo(W.barricade.pos);
      if (d < 7.5 && t > this.knockNext) { this.knock(); this.knockNext = t + 11 + hash1(Math.floor(t)) * 9; }
      // crows will not let you near
      const n = this.fx.crows.startle(walker, 6.8, t);
      if (n > 0) this.emit('sound', { name: 'crowburst', pos: walker.clone(), count: n });
    }
  }
  applyGlobals(t = this.time) {
    const e = this.env;
    G.uTime.value = t;
    G.uWetness.value = this.wetness;
    G.uPuddle.value = this.wetness;
    G.uRain.value = e.rain;
    G.uAsh.value = e.ash * 0.85;
    const wa = 0.9 + Math.sin(t * 0.07) * 0.35;
    G.uWind.value.set(Math.cos(wa), Math.sin(wa) * 0.7, e.wind * (0.85 + 0.25 * vnoise3(t * 0.21, 3.3, 0.7)), 0);
    G.uGlassSun.value.copy(e.sunLight).multiplyScalar(0.62).add(e.horSun.clone().multiplyScalar(0.9)).add(e.isSun ? rgb(0, 0, 0) : e.lightColor.clone().multiplyScalar(2.2));
    G.uGlassSky.value.copy(e.ambUp).multiplyScalar(1.5).add(rgb(0.05, 0.04, 0.045));
    G.uGlassInner.value.setRGB(0.20, 0.095, 0.03).multiplyScalar(0.7 + e.night * 1.5 + e.dark * 3.2 * (1 - e.sunBreak));
    if (this.flash) {
      const fk = this.flash.amount;
      G.uGlassSky.value.add(rgb(0.55 * fk * 3, 0.65 * fk * 3, 1.0 * fk * 3));
    }
  }

  // everything the renderer needs to draw one view of the world right now
  frame(camera, o = {}) {
    const W = this.W, e = this.env, t = o.time ?? this.time;
    this.lights.update(t, camera, e, e.fogDensity);
    const wi = W.windowInfo;
    windowColor(wi.color, e);
    const here = W.interiorAt(camera.position);
    const eye = here.it ? here.it.eye : 1;
    let flash = o.flash !== undefined ? o.flash : this.flash;
    if (flash) flash = Object.assign({}, flash, { amount: flash.amount * 3.4 });
    this.fx.update(t, camera, e);
    this.fx.setFlash(o.flash !== undefined ? o.flash : this.flash);
    return {
      camera, env: e, world: W, lights: this.lights, time: t, frameSeed: o.frameSeed ?? Math.floor(t * 60), windowInfo: wi, flash,
      transparent: this.fx, exposureMul: lerp(1, eye, here.weight) * (o.exposure ?? 1), dof: o.dof || null, fade: o.fade ?? 1,
      groundY: o.groundY ?? 0, grain: o.grain,
    };
  }

  // return every mechanism, flame and bird to how the world is first found
  resetWorld() {
    const W = this.W;
    W.mech.reset();
    W.lights.forEach((l, i) => { l.lit = this.initialLit[i]; l.power = 1; l.ramp = 0; if (l.coals) l.coals.material = l.lit ? W.coalLit : W.coalDead; });
    this.fx.crows.reset();
    W.bell.ringT = -99;
    W.barricade.knockT = -99;
    this.pending.length = 0;
    this.forcedStrikes.length = 0;
    W.shadowVersion++;
  }
  snapshotWorld() {
    return {
      mech: this.W.mech.list.map((m) => [m.id, m.value, m.target]),
      lights: this.W.lights.map((l) => [l.lit, l.power]),
      time: this.time, hour: this.hour, weather: Object.assign({}, this.weather), weatherName: this.weatherName, presetName: this.presetName, over: this.over, grade: this.grade, wetness: this.wetness,
      bell: this.W.bell.ringT, knock: this.W.barricade.knockT, crows: this.fx.crows.crows.map((c) => [c.t0, c.delay]),
    };
  }
  restoreWorld(s) {
    const W = this.W;
    for (const [id, v, tg] of s.mech) { const m = W.mech.get(id); m.set(v); m.target = tg; }
    s.lights.forEach(([lit, power], i) => { const l = W.lights[i]; l.lit = lit; l.power = power; if (l.coals) l.coals.material = lit ? W.coalLit : W.coalDead; });
    s.crows.forEach(([t0, delay], i) => { this.fx.crows.crows[i].t0 = t0; this.fx.crows.crows[i].delay = delay; });
    Object.assign(this, { time: s.time, hour: s.hour, weather: s.weather, weatherName: s.weatherName, presetName: s.presetName, over: s.over, grade: s.grade, wetness: s.wetness, blend: 1, fromEnv: null });
    W.bell.ringT = s.bell; W.barricade.knockT = s.knock;
    this.env = this.targetEnv();
    W.shadowVersion++;
  }
}

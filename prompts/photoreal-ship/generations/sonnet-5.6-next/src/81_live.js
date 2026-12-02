// ---------------------------------------------------------------------------
// The live view: weather, clock, ship physics and events running in real time,
// drawn through exactly the same director as the film.
// ---------------------------------------------------------------------------
const PRESET_TOD = { calm: 5.95, trade: 10.8, fog: 17.6, gale: 21.4, clearing: 28.1 };

class LiveSim {
  constructor(director) {
    this.director = director;
    this.app = director.app;
    this.t = 240;
    this.preset = 'trade';
    this.over = { wind: null, cloud: null, fog: null, rain: null };
    this.Wt = this.targetWeather();
    this.W = lerpWeather(this.Wt, this.Wt, 0);
    this.tod = PRESET_TOD.trade;
    this.todGoal = null;
    this.moon = 0.64;
    this.cycle = false;
    this.lights = { lantern: true, cabin: true, lighthouse: true };
    this.quality = /[?&]q=(performance|high|ultra)/.test(location.search) ? RegExp.$1 : 'high';
    this.paused = false;
    this.film = { playing: false, t: 0 };
    this.sim = new MotionSim(this.app.waves);
    this.sim.reset(this.t - 24, 0, 0);
    this.accum = 0;
    this.prevRec = null; this.curRec = null;
    this.events = { slams: [], green: [], slaps: [] };
    this.bellStrikes = [];
    this.strikes = [];
    this.nextStrike = null;
    this.strikeCount = 0;
    this.rnd = mulberry32(90210);
    this.lastSlam = -99; this.lastSlap = -99; this.lastGreen = -99;
    this.frame = 0;
    this.prevVP = new THREE.Matrix4();
    this.prevShip = new THREE.Matrix4();
    this.expo = null;
    this.fps = 0; this.fpsAcc = 0; this.fpsN = 0;
    this.listeners = [];
    this.lastHalf = Math.floor(this.tod * 2);
    this.nextFogBell = 0;
    // let the hull find her trim before the first picture
    for (let i = 0; i < 24 * 60; i++) this.physicsStep(false);
  }
  onFrame(fn) { this.listeners.push(fn); }

  targetWeather() {
    const base = PRESETS[this.preset], o = this.over;
    const p = Object.assign({}, base);
    if (o.wind !== null) {
      p.wind = beaufortWind(o.wind);
      for (const k of ['seaHsOverride', 'seaLOverride', 'foamOverride', 'streaksOverride', 'sprayOverride']) delete p[k];
    }
    if (o.cloud !== null) {
      p.cloudCover = o.cloud;
      p.overcast = Math.max(smooth(0.76, 1.0, o.cloud) * 0.9, base.overcast * smooth(0.45, 0.9, o.cloud));
      if (base.cloudDensity < 0.5 && o.cloud > 0.4) { p.cloudDensity = 0.9; p.cloudType = Math.max(p.cloudType, 0.45); p.cloudThick = Math.max(p.cloudThick, 1300); }
    }
    if (o.fog !== null) {
      const f = o.fog;
      p.vis = Math.exp(lerp(Math.log(Math.max(base.vis, 22000)), Math.log(230), Math.pow(f, 0.7)));
      p.fogH = lerp(Math.max(base.fogH, 600), 95, f); p.fogPatch = 0.8 * f; p.mist = Math.max(base.mist * (1 - f), 0.55 * f);
    }
    if (o.rain !== null) { p.rain = o.rain; p.wet = Math.max(base.wet * (o.rain > 0 ? 1 : 0.7), Math.min(1, o.rain * 1.5)); }
    return fullWeather(p);
  }
  setPreset(id, opts = {}) {
    if (!PRESETS[id]) return;
    this.preset = id;
    this.over = { wind: null, cloud: null, fog: null, rain: null };
    this.Wt = this.targetWeather();
    if (opts.time !== false) this.todGoal = PRESET_TOD[id] % 24;
    if (opts.instant) { this.W = lerpWeather(this.Wt, this.Wt, 0); if (this.todGoal !== null) { this.tod = this.todGoal; this.todGoal = null; } this.resettle(); }
    this.nextStrike = null;
  }
  setOverride(key, v) { this.over[key] = v; this.Wt = this.targetWeather(); }
  setTime(h) { this.tod = ((h % 24) + 24) % 24; this.todGoal = null; this.lastHalf = Math.floor(this.tod * 2); }
  // after an abrupt change, run the physics until she has settled to the new sea
  resettle() { this.sim.reset(this.t - 20, this.sim.s.x, this.sim.s.z); for (let i = 0; i < 20 * 60; i++) this.physicsStep(false); this.app.post.histValid = false; this.expo = null; }
  setQuality(q) { if (QUALITY[q]) { this.quality = q; this.app.post.histValid = false; } }

  physicsStep(fire) {
    const s = this.sim.step(this.W, null);
    this.prevRec = this.curRec; this.curRec = this.sim.record();
    if (!fire) return;
    const h = this.bowHist || (this.bowHist = [0, 0, 0]);
    h.shift(); h.push(s.bowVel);
    const q = this.sternHist || (this.sternHist = [0, 0, 0]);
    q.shift(); q.push(s.sternVel);
    const tPrev = s.t - SIM_DT;
    if (h[1] < -1.05 && h[1] <= h[0] && h[1] < h[2] && tPrev - this.lastSlam > 2.4) {
      this.lastSlam = tPrev;
      const strength = clamp((-h[1] - 1.05) / 2.6 + 0.25, 0.2, 1.2);
      this.events.slams.push({ t: tPrev, strength });
      this.sound({ type: 'slam', at: tPrev, strength });
      if (this.W.wind > 17 && strength > 0.5 && tPrev - this.lastGreen > 6.5) {
        this.lastGreen = tPrev;
        this.events.green.push({ t: tPrev + 0.25, strength: clamp(strength + 0.25, 0.5, 1) });
        this.sound({ type: 'green', at: tPrev + 0.25, strength: clamp(strength + 0.25, 0.5, 1) });
      }
    }
    if (q[1] < -0.8 && q[1] <= q[0] && q[1] < q[2] && tPrev - this.lastSlap > 2.0) {
      this.lastSlap = tPrev;
      this.sound({ type: 'slap', at: tPrev, strength: clamp((-q[1] - 0.8) / 2.6 + 0.25, 0.2, 1.2) });
    }
  }
  sound(ev) { const s = this.director.sound; if (s && s.running && !this.film.playing) s.trigger(ev, this.t); }

  ring(n) {
    const base = this.t + 0.5;
    for (let i = 0; i < n; i++) {
      const at = base + Math.floor(i / 2) * 1.65 + (i % 2) * 0.43;
      this.bellStrikes.push({ t: at, kind: 'watch' });
      this.sound({ type: 'bell', at, kind: 'watch' });
    }
  }
  strikeNow(dist, azDeg) {
    const r = this.rnd;
    const az = azDeg === undefined ? r() * 360 - 180 : azDeg, d = dist === undefined ? 350 + r() * r() * 3200 : dist;
    const strokes = [{ dt: 0, a: 1.0 }];
    let acc = 0;
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) { acc += 0.05 + r() * 0.12; strokes.push({ dt: acc, a: 0.35 + r() * 0.6 }); }
    const m = this.sim.s;
    const s = { t: this.t + 0.02, az, dist: d, strokes, k: this.strikeCount++, x: m.x + Math.cos(az * DEG) * d, z: m.z + Math.sin(az * DEG) * d, seed: Math.floor(r() * 1e6) };
    this.strikes.push(s);
    this.sound({ type: 'thunder', at: s.t + d / 343, dist: d, az, seed: s.seed });
    return s;
  }
  flashAt(t) {
    let best = null;
    for (const s of this.strikes) {
      if (t < s.t || t > s.t + 1.0) continue;
      const v = FilmEvents.prototype.strikeEnvelope(s, t);
      if (v > 0.002 && (!best || v > best.intensity)) {
        const near = clamp(1000 / s.dist, 0.3, 1.8);
        best = { intensity: Math.min(v, 1.35), index: s.k % 3, live: true, strike: s, world: V3(s.x, 330, s.z), cloudY: 760, power: 0.3 * near, cloudPower: 0.75 };
      }
    }
    return best;
  }

  // advance the world by dt seconds
  advance(dt) {
    const k = 1 - Math.exp(-dt / 2.4);
    this.W = lerpWeather(this.W, this.Wt, k);
    if (this.todGoal !== null) {
      let d = ((this.todGoal - this.tod + 36) % 24) - 12;
      if (Math.abs(d) < 0.02) { this.tod = this.todGoal; this.todGoal = null; }
      else this.tod = (this.tod + d * (1 - Math.exp(-dt / 0.9)) + 24) % 24;
      this.lastHalf = Math.floor(this.tod * 2);
    } else if (this.cycle) {
      this.tod = (this.tod + dt * 0.2) % 24;
      const half = Math.floor(this.tod * 2);
      // ship's bells: one to eight strokes through each four-hour watch
      if (half !== this.lastHalf) { this.lastHalf = half; this.ring(((half - 1 + 48) % 8) + 1); }
    }
    this.accum += dt;
    let n = 0;
    while (this.accum >= SIM_DT && n < 8) { this.physicsStep(true); this.accum -= SIM_DT; this.t = this.sim.s.t; n++; }
    if (n >= 8) this.accum = 0;
    // events age out
    const t = this.t;
    for (const key of ['slams', 'green']) this.events[key] = this.events[key].filter(e => t - e.t < 8);
    this.bellStrikes = this.bellStrikes.filter(b => t - b.t < 2);
    this.strikes = this.strikes.filter(s => t - s.t < 1.5);
    // lightning
    if (this.W.lightning > 0.6) {
      const mean = 60 / this.W.lightning;
      if (this.nextStrike === null) this.nextStrike = t + this.rnd() * mean * 0.7;
      if (t >= this.nextStrike) { this.strikeNow(); this.nextStrike = t + Math.max(1.6, -Math.log(1 - this.rnd() * 0.98) * mean); }
    } else this.nextStrike = null;
    // fog signal
    if (this.W.vis < 700 && !this.film.playing) {
      if (t >= this.nextFogBell) {
        if (this.nextFogBell > 0) { const at = t + 0.5; this.bellStrikes.push({ t: at, kind: 'fog' }); this.sound({ type: 'bell', at, kind: 'fog' }); }
        this.nextFogBell = t + 16;
      }
    }
  }
  motion() {
    const a = this.accum / SIM_DT, p = this.prevRec || this.curRec, c = this.curRec, o = {};
    // render one physics step behind so motion between steps is interpolated
    for (let i = 0; i < CHANNELS.length; i++) o[CHANNELS[i]] = p[i] + (c[i] - p[i]) * clamp(a, 0, 1);
    return o;
  }
  flogs(W, t) {
    const B = windBeaufort(W.wind), s = smooth(7.2, 9.4, B), o = {};
    if (s <= 0) return o;
    ['flyingJib', 'outerJib', 'spanker', 'main_tgallant', 'fore_tgallant', 'mizzenTopmastStaysail'].forEach((id, i) => { o[id] = s * clamp(fbm1(t * 0.23 + i * 7.3, 300 + i, 2) * 2.2 - 0.25, 0, 1); });
    return o;
  }

  outputSize() {
    const c = this.app.canvas;
    const dpr = window.devicePixelRatio || 1;
    let w = Math.max(320, Math.round((c.clientWidth || window.innerWidth) * dpr)), h = Math.max(180, Math.round((c.clientHeight || window.innerHeight) * dpr));
    const maxPx = this.quality === 'ultra' ? 3686400 : 2073600;
    const k = Math.min(1, Math.sqrt(maxPx / (w * h)));
    return [Math.round(w * k / 2) * 2, Math.round(h * k / 2) * 2];
  }

  // one live picture; dt is real elapsed time
  tick(dt, size) {
    const dir = this.director, controls = dir.controls;
    const [w, h] = size || this.outputSize();
    const q = dir.setSize(w, h, this.quality);
    let d, motion;
    if (this.film.playing) {
      this.film.t += dt;
      if (this.film.t >= FILM_LEN) { this.stopFilm(); return this.tick(dt, size); }
      d = dir.filmDesc(this.film.t, this.film.t);
      motion = d.motion;
      if (d.cam.shot !== this.film.shot) { this.film.shot = d.cam.shot; this.app.post.histValid = false; this.expo = null; }
    } else {
      if (!this.paused) this.advance(dt);
      motion = this.motion();
      const M = shipMatrix(motion, new THREE.Matrix4());
      controls.update(dt, motion, M);
      const cam = controls.camera();
      const W = this.W, t = this.t;
      d = {
        t, W, tod: this.tod, moon: this.moon, motion, cam, flash: this.flashAt(t), flog: this.flogs(W, t), bell: bellPoseFor(this.bellStrikes, t), lights: this.lights,
        focus: null, epoch: 'live:' + this.preset, weatherAt: () => this.W, events: this.events, ev: 0,
      };
    }
    const j = HALTON[this.frame % 8];
    d.jitter = q.taa ? [j[0] - 0.5, j[1] - 0.5] : null;
    d.sub = this.frame % 64;
    d.newFrame = true;
    d.amortize = q.amortize;
    const r = dir.renderSample(d);
    const cam = dir.camera, pipe = this.app.pipe;
    let tex = pipe.out.texture;
    if (q.taa) {
      const V = cam.matrixWorldInverse;
      const invVP = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, V).invert();
      const Pu = cam.projectionMatrix.clone();
      Pu.elements[8] -= (d.jitter[0] * 2) / pipe.w; Pu.elements[9] -= (d.jitter[1] * 2) / pipe.h;
      const VP = new THREE.Matrix4().multiplyMatrices(Pu, V);
      const M = dir.shipM;
      let prev = this.prevVP;
      // below decks everything in view is carried by the hull, so history follows the hull
      if (r.room > 0) prev = this.prevVP.clone().multiply(this.prevShip.clone().multiply(M.clone().invert()));
      if (this.lastCamPos && this.lastCamPos.distanceTo(cam.position) > 4) this.app.post.histValid = false;
      tex = this.app.post.taa(pipe.out.texture, pipe.lit.depthTexture, invVP, prev);
      this.prevVP.copy(VP); this.prevShip.copy(M);
      this.lastCamPos = cam.position.clone();
    }
    const look = dir.look(d, r.room);
    if (!this.film.playing && r.room === 0) look.exposure *= Math.pow(2, env.nightF * (0.7 * smooth(0.4, 0.9, d.W.overcast) + 0.3 * (1 - d.W.overcast)));
    const targetExp = look.exposure;
    this.expo = this.expo === null ? targetExp : Math.exp(lerp(Math.log(this.expo), Math.log(targetExp), 1 - Math.exp(-dt / 0.55)));
    if (!this.film.playing) {
      look.exposure = this.expo;
      look.drops = r.room === 0 && r.underState === 0 ? clamp(d.W.rain * 0.38 + smooth(18, 26, d.W.wind) * 0.15, 0, 0.55) : 0;
    }
    dir.present(tex, look);
    this.frame++;
    this.last = { d, r };
    if (dir.sound && dir.sound.running) dir.sound.frame(dir.soundStateFor(d, r), this.film.playing ? this.film.t : this.t, this.film.playing);
    for (const f of this.listeners) f(this, dt);
    return r;
  }

  playFilm() {
    this.film = { playing: true, t: 0, shot: null };
    const s = this.director.sound;
    if (s) s.filmStart();
    this.app.post.histValid = false; this.expo = null;
    for (const f of this.listeners) f(this, 0);
  }
  stopFilm() {
    this.film = { playing: false, t: 0 };
    const s = this.director.sound;
    if (s) s.filmStop();
    this.app.post.histValid = false; this.expo = null;
  }

  start() {
    let last = performance.now();
    const loop = now => {
      this.raf = requestAnimationFrame(loop);
      if (this.manual) { last = now; return; }
      const dt = clamp((now - last) / 1000, 0.001, 0.1);
      last = now;
      this.tick(dt);
      this.fpsAcc += dt; this.fpsN++;
      if (this.fpsAcc >= 0.5) { this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0; }
    };
    this.raf = requestAnimationFrame(loop);
  }
}

// everything the sound engine needs to know about one moment
Director.prototype.soundStateFor = function (d, r) {
  const cam = this.camera;
  const inv = U.uShipInv.value;
  const pos = cam.position.clone().applyMatrix4(inv);
  const qs = new THREE.Quaternion().setFromRotationMatrix(this.shipM);
  const q = qs.invert().multiply(cam.quaternion);
  return soundState(d.t, d.W, d.motion, { pos, q }, r.room, r.underState, d.flog, d.film);
};

// frame-time probe used by the tests: renders live frames as fast as the GPU allows
window.__bench = async (quality, frames, w, h) => {
  const live = APP.director.controls.live;
  live.manual = true;
  live.setQuality(quality);
  const gl = renderer.getContext(), px = new Uint8Array(4);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (let i = 0; i < 20; i++) live.tick(1 / 60, [w, h]);
  sync();
  const t0 = performance.now();
  for (let i = 0; i < frames; i++) { live.tick(1 / 60, [w, h]); if (i % 10 === 9) { sync(); await new Promise(r => setTimeout(r, 0)); } }
  sync();
  const ms = (performance.now() - t0) / frames;
  live.manual = false;
  return { quality, frames, width: w, height: h, msPerFrame: +ms.toFixed(2), fps: +(1000 / ms).toFixed(1) };
};

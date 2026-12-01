// ---------------------------------------------------------------- the application
const DISTRICT_BUILDERS = [
  ['Raising the Pale Causeway', buildBridge], ['Hanging the Vigil Gate', buildGatehouse], ['Walling the crag', buildWalls], ['Ruining the Sootmarket Ward', buildWard],
  ['Vaulting the Cathedral', buildCathedral], ['Planting the dead garden', buildCloister], ['Drowning the cistern', buildCistern], ['Spanning the aqueduct', buildAqueduct],
  ['Crowning the Great Keep', buildKeep], ["Drawing up Vael's Needle", buildSpire], ['Paving the court', buildGround], ['Cutting the granite', buildCliffs], ['Setting the far ruins', buildVistas], ['Carving the Forgotten King', buildKing],
];
// scatter across the open court so no stretch of ground is left bare
function buildCourtScatter(W) {
  const rng = new RNG(9090);
  const physics = new Physics(W);
  const clear = (x, z, r) => {
    if (!pointInPoly(x, z, SITE.plateau)) return false;
    for (let a = 0; a < TAU; a += PI / 3) if (!pointInPoly(x + Math.cos(a) * (r + 5), z + Math.sin(a) * (r + 5), SITE.plateau)) return false;
    for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
      for (const c of physics.candidates(x + dx, z + dz)) {
        if (!c.on || c.y1 < 0.2 || c.y0 > 2) continue;
        const ex = x + dx - c.x, ez = z + dz - c.z;
        if (c.t === 1) { if (Math.hypot(ex, ez) < c.r + 0.6) return false; }
        else if (c.t === 0 || c.t === 2) { if (Math.abs(c.c * ex - c.s * ez) < c.hx + 0.6 && Math.abs(c.s * ex + c.c * ez) < c.hz + 0.6) return false; }
        else if (c.t === 3) { if (Math.hypot(ex, ez) < c.r1 + 1) return false; }
      }
      if (physics.groundSurface(x + dx, z + dz) === 'stone') return false;
      for (const h of W.holes) { const hx = x + dx - h.x, hz = z + dz - h.z; if (Math.abs(h.c * hx - h.s * hz) < h.hx + 1 && Math.abs(h.s * hx + h.c * hz) < h.hz + 1) return false; }
    }
    // the cathedral and keep floors are not open ground
    const ca = cathedralFrame().local(V3(x, 0, z));
    if (Math.abs(ca.x) < 26 && ca.z < 10 && ca.z > -96) return false;
    if (x > KEEP.x0 - 3 && x < KEEP.x1 + 3 && z > KEEP.z0 - 3 && z < KEEP.z1 + 8) return false;
    const cl = cloisterFrame().local(V3(x, 0, z));
    if (Math.abs(cl.x) < 22 && Math.abs(cl.z) < 22) return false;
    return true;
  };
  let placed = 0;
  for (let i = 0; i < 2600 && placed < 420; i++) {
    const x = rng.range(-150, 134), z = rng.range(-215, 104);
    if (!clear(x, z, 2.2)) continue;
    placed++;
    const kind = rng.next();
    if (kind < 0.34) grassTufts(W, x, 0, z, rng.range(1.5, 5), rng.range(1.5, 5), rng.int(14, 46), { rng });
    else if (kind < 0.62) { rubblePile(W, x, 0, z, rng.range(0.8, 2.6), rng.int(8, 34), { rng, size: rng.range(0.35, 0.8) }); grassTufts(W, x, 0, z, 2.4, 2.4, 8, { rng }); }
    else if (kind < 0.7) { deadTree(W, x, 0, z, { scale: rng.range(0.6, 1.15) }); groundLeaves(W, x, 0, z, 3, 3, 30); }
    else if (kind < 0.83) {
      // the footings of something that burned long ago
      const yaw = rng.range(0, PI), f = new Frame(x, 0, z, yaw), len = rng.range(3, 7.5);
      for (let k = 0; k < len / 0.9; k++) {
        const hh = Math.max(0.15, fbm3(k * 0.7 + x, z, 0.3, 2) * 1.5 + rng.range(0.2, 0.8));
        W.add(chamferBox(0.92, hh, 0.55, 0.07, 0.04, rng), f.mat(-len / 2 + k * 0.9, hh / 2 - 0.05, 0, rng.jitter(0.05), 0, rng.jitter(0.04)), { layer: L.ASHLAR, group: 'footing', detail: 1 });
        W.fbox(f, -len / 2 + k * 0.9, hh / 2, 0, 0.46, hh / 2, 0.28, 'stone');
      }
      rubblePile(W, f.wx(rng.jitter(2), 1.2), 0, f.wz(rng.jitter(2), 1.2), 1.4, 14, { rng, size: 0.45 });
    } else if (kind < 0.88) cart(W, x, 0, z, rng.range(0, TAU), { broken: true, tipped: rng.chance(0.5) });
    else if (kind < 0.94) weaponsScatter(W, x, 0, z, 2.5, 2.5, { spears: 3, shields: 3, swords: 2, arrows: 8, helmets: 2, rng });
    else { barrel(W, x, 0, z, { tip: rng.chance(0.5) }); crate(W, x + 1.1, 0, z + 0.4); }
  }
}

class App {
  constructor() {
    this.state = 'loading';
    this.hold = false;
    this.panelOpen = false;
    this.photoExposure = 0;
    this.captureRequested = false;
    this.canvas = $('#view');
    this.titleTime = 0;
    this.tour = null;
    this.filmAudio = null;
    this.stats = { frames: 0, ms: 0 };
    this.filmQuality = { scale: +(URLP.get('ss') || 1.5), samples: +(URLP.get('samples') || 2) };
    this.liveStep = true;
  }
  progress(f, text) {
    $('#loadbar i').style.width = `${Math.round(f * 100)}%`;
    if (text) $('#loadtext').textContent = text;
  }
  async boot() {
    const t0 = performance.now();
    this.progress(0.02, 'Kindling');
    await nextFrame();
    const pipe = (this.pipe = new Pipeline(this.canvas));
    if (!pipe.r.capabilities.isWebGL2) throw new Error('WebGL2 is required');
    this.progress(0.05, 'Painting stone, slate and iron');
    await yieldUI();
    const tex = bakeTextures(pipe.r, Q.tex);
    G.uTexA.value = tex.albedo; G.uTexB.value = tex.normal;
    this.progress(0.18, 'Brewing clouds');
    await yieldUI();
    G.uNoise3.value = bakeNoise3D(pipe.r);
    pipe.initResources(G.uNoise3.value);
    const W = (this.world = createWorld());
    const steps = DISTRICT_BUILDERS.slice();
    steps.splice(10, 0, ['Strewing the wreckage', buildCourtScatter]);
    for (let i = 0; i < steps.length; i++) {
      this.progress(0.22 + (i / steps.length) * 0.62, steps[i][0]);
      await yieldUI();
      steps[i][1](W);
    }
    this.progress(0.86, 'Setting the stones');
    await yieldUI();
    W.finalize();
    W.writeInteriorUniforms();
    this.fx = new FX(W);
    this.lights = new LightSystem(W);
    this.game = new Game(W, this.fx, this.lights);
    this.player = new Player(W, this.canvas);
    this.camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.18, 9000);
    this.audio = new LiveAudio(this.game);
    this.player.onStep = (s, run) => this.audio.step(s, run);
    this.player.onLand = (s) => this.audio.land(s);
    this.player.onRespawn = () => { this.flashVeil(); this.ui.toast('The clouds give nothing back. You wake upon the road.'); };
    this.ui = new UI(this);
    this.wireInput();
    this.progress(0.9, 'Lighting the lamps');
    this.resize();
    this.game.setPreset('dyingsun', true);
    this.titleCamera(0);
    this.game.applyGlobals();
    await yieldUI();
    const frame = this.game.frame(this.camera, {});
    await pipe.warmup(frame, W);
    // draw a few frames so every pass and shadow map exists before the veil lifts
    this.progress(0.96, 'Waking the crows');
    for (let i = 0; i < 4; i++) { this.game.update(1 / 60, this.camera, null); this.game.applyGlobals(); pipe.renderLive(this.game.frame(this.camera, {})); await nextFrame(); }
    this.progress(1, 'The road is open');
    this.loadSeconds = (performance.now() - t0) / 1000;
    console.log(`[vm] ready in ${this.loadSeconds.toFixed(1)}s  tris ${(W.tris / 1e6).toFixed(2)}M  gpu ${pipe.gpuName}`);
    this.state = 'title';
    $('#loading').classList.add('done');
    setTimeout(() => $('#loading').classList.add('hidden'), 1000);
    $('#title').classList.remove('gone');
    window.addEventListener('resize', () => this.resize());
    this.last = performance.now();
    const loop = (ts) => { this.raf = requestAnimationFrame(loop); this.tick(ts); };
    this.raf = requestAnimationFrame(loop);
    window.__ready = true;
  }
  resize() {
    if (this.hold) return;
    const w = Math.max(320, window.innerWidth), h = Math.max(240, window.innerHeight);
    this.pipe.setSize(w, h, Q.scale);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  setQuality(name) {
    const keep = { tex: Q.tex, shadow: Q.shadow, cascades: Q.cascades };
    Object.assign(Q, QUALITY[name], keep);
    this.pipe.shadowU.uCascadeCount.value = Q.cascades;
    this.pipe.invalidateShadows();
    const f = this.fx;
    for (const m of [f.ash, f.rain, f.splash, f.motes]) m.geometry.instanceCount = Math.min(m.userData.max, Math.round((m.userData.max * Q.particles) / (this.bootParticles || Q.particles)));
    this.resize();
  }

  // ---------- modes
  titleCamera(t) {
    const s = Math.sin(t * 0.045), c = Math.cos(t * 0.031);
    this.camera.position.set(34 + s * 17, 20 + c * 4.5, 424 + c * 22);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(-46 + s * 6, 48, 20);
    this.camera.fov = 56;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
  enter() {
    this.audio.start();
    $('#title').classList.add('gone');
    $('#hud').classList.remove('hidden');
    this.state = 'play';
    this.player.enabled = true;
    this.pipe.historyValid = false;
    this.ui.closeAll();
    this.ui.current = null;
    this.canvas.focus();
    this.lockPointer();
    this.ui.toast('The drawbridge is raised. Find the lever at the end of the causeway.', 7);
  }
  lockPointer() { try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* not available */ } }
  flashVeil() { const v = $('#veil'); v.classList.add('on'); setTimeout(() => v.classList.remove('on'), 380); }
  travel(id) {
    const d = this.ui.districts.find((x) => x.id === id);
    if (!d) return;
    if (this.state === 'title') this.enter();
    this.flashVeil();
    this.player.setMode('walk');
    this.player.teleport(d.pos[0], d.pos[1], d.pos[2], d.yaw, d.pitch);
    this.pipe.historyValid = false;
    this.ui.current = id; this.ui.pendingId = id;
    this.ui.announce(d);
  }
  togglePhoto(on) {
    if (this.state !== 'play') return;
    const active = this.player.mode === 'photo';
    if (on === active) return;
    this.ui.closeAll();
    this.player.setMode(on ? 'photo' : this.player.prevMode || 'walk');
    $('#photo').classList.toggle('hidden', !on);
    $('#hud').classList.toggle('hidden', on);
    $('#focusdot').classList.toggle('hidden', !on);
    if (on) { if (document.pointerLockElement) document.exitPointerLock(); this.game.clearHighlight(); this.ui.syncPhoto(); }
    else this.photoExposure = 0;
  }
  async soundtrack() { return (this.filmAudio ||= await this.renderSoundtrack()); }
  // While the live audio context is running, Chrome's positional audio in an offline render is not
  // repeatable to the sample. The live context is paused for as long as the offline one is working.
  renderSoundtrack(opts) {
    const run = async () => {
      const live = this.audio.engine && this.audio.engine.ctx;
      const wake = !!live && live.state === 'running';
      this.audio.offlineBusy = true;
      try {
        if (wake) await live.suspend();
        return await renderFilmAudio(this.game, opts);
      } finally {
        this.audio.offlineBusy = false;
        if (wake) await live.resume();
      }
    };
    // one at a time
    const next = (this.soundtrackQueue || Promise.resolve()).then(run, run);
    this.soundtrackQueue = next.catch(() => {});
    return next;
  }
  async playFilm() {
    if (this.state === 'film' || this.preparing) return;
    this.audio.start();
    this.ui.closeAll();
    this.endTour(true);
    this.preparing = true;
    $('#veil').classList.add('on');
    $('#hud').classList.remove('hidden');
    this.ui.toast('Gathering the choir…', 30);
    await new Promise((r) => setTimeout(r, 500));
    const sound = await this.soundtrack();
    this.preparing = false;
    $('#title').classList.add('gone'); $('#hud').classList.add('hidden'); $('#photo').classList.add('hidden');
    $('#toast').classList.remove('show');
    this.snapshot = this.game.snapshotWorld();
    await this.audio.playFilm(sound);
    this.state = 'film';
    this.filmStart = performance.now();
    this.player.enabled = false;
    this.pipe.historyValid = false;
    $('#tourbar').classList.remove('hidden');
    $('#tourbar .name').textContent = 'The Cinematic Tour';
    setTimeout(() => $('#veil').classList.remove('on'), 80);
  }
  playTour(id) {
    const def = TOURS[id];
    if (!def) return;
    this.audio.start();
    this.ui.closeAll();
    this.endTour(true);
    this.flashVeil();
    this.snapshot = this.game.snapshotWorld();
    this.returnTo = { fromTitle: this.state === 'title' };
    this.game.resetWorld();
    // doors the walk passes through stand open
    if (id !== 'siege') { this.game.W.mech.get('drawbridge').set(1); this.game.W.mech.get('portcullis').set(1); }
    this.tour = { id, def, t: 0, cue: 0, caption: -1 };
    this.state = 'tour';
    this.player.enabled = false;
    $('#title').classList.add('gone'); $('#hud').classList.add('hidden'); $('#photo').classList.add('hidden');
    $('#tourbar').classList.remove('hidden');
    $('#tourbar .name').textContent = def.title;
    this.pipe.historyValid = false;
  }
  endTour(silent = false) {
    if (this.state !== 'film' && this.state !== 'tour') return;
    this.audio.stopFilm();
    if (this.snapshot) { this.game.restoreWorld(this.snapshot); this.snapshot = null; }
    this.tour = null;
    this.ui.caption(null);
    $('#tourbar').classList.add('hidden');
    this.pipe.historyValid = false;
    this.pipe.invalidateShadows();
    this.state = 'play';
    this.player.enabled = true;
    $('#hud').classList.remove('hidden');
    if (!silent) this.flashVeil();
  }
  backToTitle() {
    this.state = 'title';
    this.player.enabled = false;
    $('#title').classList.remove('gone');
    $('#hud').classList.add('hidden');
  }

  // ---------- input
  wireInput() {
    const unlockAudio = () => this.audio.start();
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state !== 'play' || this.player.mode === 'photo' || e.button !== 0) return;
      if (this.panelOpen) { this.ui.closeAll(); return; }
      if (document.pointerLockElement !== this.canvas) this.lockPointer();
      else this.game.strike(this.camera);
    });
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const inField = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT');
      if (e.code === 'F3') { e.preventDefault(); this.ui.showFps(!this.ui.fpsOn); return; }
      if (e.code === 'Escape') {
        if (this.state === 'film' || this.state === 'tour') this.endTour();
        else if (this.panelOpen) this.ui.closeAll();
        else if (!$('#bigmap').classList.contains('hidden')) this.ui.toggleMap(false);
        else if (this.player.mode === 'photo') this.togglePhoto(false);
        else if (this.state === 'play') this.ui.open('settings');
        return;
      }
      if (this.state !== 'play' || (inField && !['KeyP', 'KeyH'].includes(e.code))) return;
      const k = e.code;
      if (k === 'KeyP') this.togglePhoto(this.player.mode !== 'photo');
      else if (k === 'KeyH' && this.player.mode === 'photo') { $('#photo').classList.toggle('hidden'); $('#focusdot').classList.toggle('hidden', $('#photo').classList.contains('hidden')); }
      else if (this.player.mode === 'photo') return;
      else if (k === 'KeyE') this.game.use();
      else if (k === 'KeyF') this.game.strike(this.camera);
      else if (k === 'KeyV') { this.player.setMode(this.player.mode === 'walk' ? 'fly' : 'walk'); this.ui.toast(this.player.mode === 'fly' ? 'Free flight. Space rises, C sinks, the wheel sets your speed.' : 'On foot.', 3); }
      else if (k === 'KeyB') { this.player.headBob = !this.player.headBob; this.ui.toast(this.player.headBob ? 'Head bob on.' : 'Head bob off.', 2); }
      else if (k === 'KeyT') this.ui.open(this.panelOpen ? null : 'travel');
      else if (k === 'KeyG') this.ui.open(this.panelOpen ? null : 'walkpanel');
      else if (k === 'KeyO') this.ui.open(this.panelOpen ? null : 'settings');
      else if (k === 'KeyM') this.ui.toggleMap();
    });
  }

  groundUnder(camera) {
    const s = this.player.physics.support(camera.position.x, camera.position.z, camera.position.y - 1.0, 0.4);
    return Number.isFinite(s.y) && camera.position.y - s.y < 14 ? s.y : camera.position.y - 2.4;
  }

  // ---------- the loop
  tick(ts) {
    const raw = (ts - this.last) / 1000;
    const dt = clamp(raw, 0, 0.05);
    this.last = ts;
    if (this.hold || !this.liveStep) return;
    this.frameStats(raw);
    this.step(dt);
    this.draw(dt);
    this.updateSound(dt);
  }
  updateSound(dt) {
    if (!this.audio.engine || this.state === 'film') return;
    const where = this.state === 'play' ? this.player.pos : this.camera.position;
    const id = this.state === 'title' ? 'bridge' : districtAt(where);
    const d = this.ui.districts.find((x) => x.id === id) || this.ui.districts[0];
    this.audio.update(dt, this.camera, d.theme);
  }
  frameStats(raw) {
    const s = this.stats;
    s.frames++; s.ms += raw * 1000;
    if (s.ms >= 500) {
      s.fps = (s.frames * 1000) / s.ms;
      if (this.ui.fpsOn) $('#fps').textContent = `${s.fps.toFixed(0)} fps  ${(s.ms / s.frames).toFixed(1)} ms\ncalls ${this.pipe.r.info.render.calls}  tris ${(this.pipe.r.info.render.triangles / 1e6).toFixed(1)}M\n${Q.name}  ${this.pipe.W}x${this.pipe.H}`;
      s.frames = 0; s.ms = 0;
    }
  }
  step(dt) {
    const game = this.game;
    if (this.state === 'film') {
      const t = this.audio.filmTime() ?? (performance.now() - this.filmStart) / 1000;
      if (t >= FILM_LENGTH + 1.4) { this.endTour(); return; }
      this.filmT = Math.min(t, FILM_LENGTH - 0.001);
      poseFilm(game, this.filmT);
      $('#tourbar i b').style.width = `${(this.filmT / FILM_LENGTH) * 100}%`;
      return;
    }
    if (this.state === 'tour') {
      const tr = this.tour;
      tr.t += dt;
      while (tr.cue < tr.def.cues.length && tr.def.cues[tr.cue][0] <= tr.t) tr.def.cues[tr.cue++][1](game);
      let cap = -1;
      tr.def.captions.forEach((c, i) => { if (tr.t >= c[0] && tr.t < c[0] + 6.2) cap = i; });
      if (cap !== tr.caption) { tr.caption = cap; if (cap >= 0) this.ui.caption(tr.def.captions[cap][1], tr.def.captions[cap][2]); else this.ui.caption(null); }
      $('#tourbar i b').style.width = `${(tr.t / tr.def.length) * 100}%`;
      applyShotCamera(this.camera, shotCamera(tr.def.shots, Math.min(tr.t, tr.def.length - 0.001)));
      game.update(dt, this.camera, this.camera.position.clone().setY(this.camera.position.y - 1.6));
      if (tr.t >= tr.def.length) this.endTour();
      return;
    }
    if (this.state === 'play') {
      this.player.update(dt);
      this.player.applyCamera(this.camera);
      const walker = this.player.mode === 'walk' || this.player.mode === 'fly' ? this.player.pos : null;
      game.update(dt, this.camera, walker);
      if (this.player.mode !== 'photo') game.setFocus(this.panelOpen ? null : game.findFocus(this.camera));
      game.pulseHighlight();
      return;
    }
    this.titleTime += dt;
    this.titleCamera(this.titleTime);
    game.update(dt, this.camera, null);
  }
  draw(dt) {
    const game = this.game;
    let dof = null, fade = 1, time = game.time, flash;
    if (this.state === 'film') {
      const c = shotCamera(FILM_SHOTS, this.filmT);
      applyShotCamera(this.camera, c);
      dof = { focus: c.focus, aperture: c.aperture, maxR: 12 };
      fade = smooth(-0.5, 1.15, this.filmT);
      time = this.filmT;
      flash = filmFlash(this.filmT);
    } else if (this.state === 'tour') {
      const c = shotCamera(this.tour.def.shots, Math.min(this.tour.t, this.tour.def.length - 0.001));
      if (c.aperture > 0.01) dof = { focus: c.focus, aperture: c.aperture, maxR: 11 };
    } else if (this.state === 'play' && this.player.mode === 'photo') {
      const ph = this.player.photo;
      if (ph.autofocus) {
        const d = this.centreDistance();
        if (d !== null) { ph.focus += (d - ph.focus) * Math.min(1, dt * 8); if ((this.ui.tick || 0) % 8 === 0) this.ui.syncPhoto(true); }
      }
      if (ph.aperture > 0.005) dof = { focus: ph.focus, aperture: ph.aperture, maxR: 18 };
    }
    game.applyGlobals(time);
    const frame = game.frame(this.camera, { time, flash, dof, fade, groundY: this.groundUnder(this.camera), exposure: this.state === 'play' && this.player.mode === 'photo' ? Math.pow(2, this.photoExposure) : 1 });
    this.pipe.renderLive(frame);
    if (this.captureRequested) { this.captureRequested = false; this.capture(); }
    if (this.state === 'play' || this.state === 'tour') this.ui.update(dt, this.state === 'play' ? this.player.pos : this.camera.position, this.state === 'play' ? this.player.yaw : this.camera.rotation.y);
  }
  centreDistance() {
    const px = new Float32Array(4);
    this.pipe.r.readRenderTargetPixels(this.pipe.targets.linDepth, Math.floor(this.pipe.W / 2), Math.floor(this.pipe.H / 2), 1, 1, px);
    return px[0] > 0 && px[0] < 20000 ? px[0] : null;
  }
  capture() {
    this.canvas.toBlob((blob) => {
      if (!blob) return;
      this.lastCapture = { bytes: blob.size, w: this.canvas.width, h: this.canvas.height };
      const a = el('a', { href: URL.createObjectURL(blob), download: `vaelmorrow-${Date.now()}.png` });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      this.ui.toast('Photograph kept.', 2.5);
    }, 'image/png');
  }

  // ---------- deterministic film frames
  async renderAt(t) {
    if (!this.hold) {
      this.hold = true;
      document.body.classList.add('film');
      const w = window.innerWidth, h = window.innerHeight;
      this.pipe.setSize(w, h, this.filmQuality.scale);
      this.camera.aspect = w / h;
      this.audio.stopFilm();
    }
    t = clamp(t, 0, FILM_LENGTH);
    if (!this.primed) {
      // The graphics driver may swap in re-optimised shaders during the first few uses, which can move a handful
      // of pixels by one level. Before the first frame that counts, every kind of shot is drawn twice over.
      this.primed = true;
      for (let pass = 0; pass < 2; pass++) {
        for (const p of [1.5, 9, 14, 24, 33, 38.6, 44, 46.7, 52, 59]) { this.drawFilmFrame(p); await nextFrame(); }
        await new Promise((r) => setTimeout(r, 500));
      }
    }
    this.drawFilmFrame(t);
    return true;
  }
  // one film frame, entirely from the number t
  drawFilmFrame(t) {
    const game = this.game;
    poseFilm(game, Math.min(t, FILM_LENGTH));
    game.clearHighlight();
    const c = shotCamera(FILM_SHOTS, Math.min(t, FILM_LENGTH));
    applyShotCamera(this.camera, c);
    game.applyGlobals(t);
    // forget everything that earlier frames might have cached
    this.fx.riseKey = ''; this.fx.boltKey = null;
    this.lights.shadowLights = [];
    this.pipe.invalidateShadows();
    const frame = game.frame(this.camera, { time: t, flash: filmFlash(t), dof: { focus: c.focus, aperture: c.aperture, maxR: 13 }, fade: smooth(-0.5, 1.15, t), frameSeed: Math.round(t * 60), groundY: this.groundUnder(this.camera) });
    this.pipe.renderDeterministic(frame, this.filmQuality.samples);
  }
}

// ---------------------------------------------------------------- development and test surface
function exposeTestApi(app) {
  const ready = () => app.state !== 'loading';
  window.__vm = {
    app,
    ready,
    state() {
      const g = app.game, p = app.player;
      return {
        app: app.state, mode: p.mode, pos: p.pos.toArray().map((v) => +v.toFixed(3)), yaw: p.yaw, pitch: p.pitch, onGround: p.onGround, surface: p.surface,
        mech: Object.fromEntries(app.world.mech.list.map((m) => [m.id, +m.value.toFixed(3)])),
        weather: g.weatherName, weatherNow: Object.assign({}, g.weather), wetness: +g.wetness.toFixed(3), preset: g.presetName, hour: +g.hour.toFixed(2),
        focus: g.focus ? g.focus.id : null, district: app.ui.current, time: +g.time.toFixed(2), fps: app.stats.fps,
        litCandelabra: app.world.candelabra.filter((c) => c.lit).length, beacon: app.world.beacon.lit, crowsUp: app.fx.crows.airborne(g.time),
        env: { sunY: +g.env.sunDir.y.toFixed(3), sun: g.env.lightColor.toArray().map((v) => +v.toFixed(3)), zen: g.env.zen.toArray().map((v) => +v.toFixed(4)), fog: g.env.fog.toArray().map((v) => +v.toFixed(4)), fogDensity: +g.env.fogDensity.toFixed(5), rain: +g.env.rain.toFixed(3), ash: +g.env.ash.toFixed(3), stars: +g.env.stars.toFixed(3), night: +g.env.night.toFixed(3), exposure: +g.env.exposure.toFixed(3) },
      };
    },
    forceStrike(p) { app.game.forceStrike(V3(p[0], p[1], p[2])); return app.audio.lastThunder; },
    soundNow() { const E = app.audio.engine; return E ? { space: E.space, theme: E.themeName, windGain: E.beds.windLow.g.gain.value, rainGain: E.beds.rain.g.gain.value, fires: app.audio.fireSlots.filter((s) => s.light).length, time: E.ctx.currentTime } : null; },
    interactables() { return app.world.interactables.map((it) => ({ id: it.id, pos: it.pos.toArray().map((v) => +v.toFixed(2)), radius: it.radius, enabled: it.enabled(), lit: it.light ? it.light.lit : undefined })); },
    interactable(id) { return this.interactables().find((i) => i.id === id); },
    teleport(x, y, z, yaw, pitch) { app.player.teleport(x, y, z, yaw, pitch); app.pipe.historyValid = false; },
    lookAt(x, y, z) {
      const e = app.player.eyePosition();
      const dx = x - e.x, dy = y - e.y, dz = z - e.z;
      app.player.yaw = Math.atan2(-dx, -dz);
      app.player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    },
    // step the simulation without waiting for the display (used by the tests for long waits)
    advance(seconds) {
      const n = Math.ceil(seconds * 60);
      for (let i = 0; i < n; i++) app.step(1 / 60);
      app.draw(1 / 60);
    },
    support(x, y, z) { const s = app.player.physics.support(x, z, y, 0.6); return { y: s.y, surf: s.surf }; },
    pixel() { const T = app.pipe.targets.ldr; const buf = new Uint8Array(64 * 36 * 4); const out = []; for (let j = 0; j < 36; j++) for (let i = 0; i < 64; i++) { const p = new Uint8Array(4); app.pipe.r.readRenderTargetPixels(T, Math.floor(((i + 0.5) / 64) * T.width), Math.floor(((j + 0.5) / 36) * T.height), 1, 1, p); out.push(p[0], p[1], p[2]); } return out; },
    async soundtrack() { const s = await app.soundtrack(); return { lufs: s.lufs, truePeakDb: s.truePeakDb, length: s.length, sampleRate: s.sampleRate }; },
    // for the audio checks: one stem of the film mix on its own, and what the picture does when
    async stem(opts) { return app.renderSoundtrack(opts); },
    // the first 120 ms of a source from the sound bank, at its playback rate
    voiceHead(name, rate = 1) {
      const bank = new SoundBank(new OfflineAudioContext(1, 128, SR));
      const buf = bank.get(...name.split(' ').map((v) => (/^-?[\d.]+$/.test(v) ? +v : v)));
      const d = buf.getChannelData(0), n = Math.floor(0.12 * SR), out = new Array(n);
      for (let i = 0; i < n; i++) { const q = i * rate, a = Math.floor(q); out[i] = (d[a] || 0) + ((d[a + 1] || 0) - (d[a] || 0)) * (q - a); }
      return out;
    },
    filmInfo() {
      const crowDelay = [[V3(2, 1, 62), 44], [V3(56, 1, 22), 30]].map(([from, radius]) => {
        app.game.fx.crows.reset();
        app.game.fx.crows.startle(from, radius, 1);
        const d = Math.min(...app.game.fx.crows.crows.filter((c) => c.t0 === 1).map((c) => c.delay));
        app.game.fx.crows.reset();
        return d;
      });
      return {
        FILM_EVENTS, candles: FILM_CANDLE_TIMES, crowDelay,
        strikes: FILM_STRIKES.map((s) => {
          let first = null;
          for (let u = s.t - 0.3; u < s.t + 0.4 && first === null; u += 1 / 120) { const f = filmFlash(u); if (f && f.amount > 0.05 && f.id === s.id) first = u; }
          return { t: s.t, dist: shotCamera(FILM_SHOTS, s.t).p.distanceTo(s.pos), flash: first };
        }),
      };
    },
    // one deterministic still from any viewpoint, in any sky
    async still(s) {
      app.hold = true;
      document.body.classList.add('film');
      const game = app.game, W = app.world, cam = app.camera;
      app.pipe.setSize(s.width || window.innerWidth, s.height || window.innerHeight, s.scale || 1.5);
      cam.aspect = (s.width || window.innerWidth) / (s.height || window.innerHeight);
      game.resetWorld();
      const t = s.t ?? 12;
      game.time = t;
      const fr = frameOf(s.frame);
      const cp = fr ? fr.pt(...s.cam) : V3(...s.cam), tp = fr ? fr.pt(...s.target) : V3(...s.target);
      cam.position.copy(cp); cam.up.set(0, 1, 0); cam.lookAt(tp); cam.fov = s.fov || 60; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      if (s.mech) for (const [k, v] of Object.entries(s.mech)) W.mech.get(k).set(v);
      if (s.lightAll) for (const l of W.lights) if (l.kind !== 'beacon') l.lit = true;
      if (s.beacon) { W.beacon.lit = true; W.beacon.power = 1; }
      for (const l of W.lights) if (l.coals) l.coals.material = l.lit ? W.coalLit : W.coalDead;
      game.setPreset(s.preset || 'dyingsun', true);
      if (s.weather) game.setWeather(s.weather, true);
      if (s.hour !== undefined) { game.presetName = 'custom'; game.over = {}; game.grade = {}; game.hour = s.hour; }
      game.env = game.targetEnv();
      game.wetness = WEATHERS[game.weatherName].wet;
      if (s.crows) game.fx.crows.startle(V3(...s.crows.slice(0, 3)), s.crows[3], t - s.crows[4]);
      let flash = null;
      if (s.strike) { const dir = V3(...s.strike).sub(V3(8, 0, -60)).setY(0).normalize().multiplyScalar(0.72).setY(0.7).normalize(); flash = { amount: s.flash ?? 0.8, dir, pos: V3(...s.strike), id: 77 }; }
      game.flash = flash;
      for (const sw of W.swingers) sw.update(t, game.env.wind);
      poseBell(W, t); poseBarricade(W, t);
      game.clearHighlight();
      game.applyGlobals(t);
      app.fx.riseKey = ''; app.fx.boltKey = null; app.lights.shadowLights = []; app.pipe.invalidateShadows();
      const frame = game.frame(cam, { time: t, flash, dof: s.aperture ? { focus: cp.distanceTo(tp), aperture: s.aperture, maxR: 14 } : null, frameSeed: 5, groundY: app.groundUnder(cam), exposure: s.exposure });
      app.pipe.renderDeterministic(frame, s.samples || 4);
      return { calls: app.pipe.r.info.render.calls, tris: app.pipe.r.info.render.triangles };
    },
  };
}

const app = new App();
app.bootParticles = Q.particles;
const booted = app.boot().then(() => exposeTestApi(app)).catch((e) => {
  window.__error = e.stack || String(e);
  console.error(e);
  $('#loadtext').textContent = 'The page could not be raised: ' + (e.message || e);
});
window.renderAt = async (t) => { await booted; return app.renderAt(t); };
window.renderAudio = async () => { await booted; return app.renderSoundtrack(); };

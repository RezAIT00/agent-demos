/* ============================ FLOW ============================ */
const FLOW = {
  NAMES: ['COLD', 'WARM', 'MOLTEN', 'WHITE HOT'],
  CSS: ['#9fd0e6', '#ffd27a', '#ff7a2a', '#fff4e8'],
  TIER_COL: [[0.45, 0.8, 1.0], [1.3, 0.95, 0.4], [1.9, 0.7, 0.15], [2.2, 1.9, 1.7]],
  AT: [0, 25, 55, 82],
  VALUE: {
    jump: 2, slide: 5, slidehop: 9, doublejump: 6, dash: 6, wallrun: 9, wallkick: 10, vault: 8, mantle: 6, pad: 6, rail: 10, railleap: 9, slam: 9, bounce: 12, surf: 12, surfleap: 12,
    rocketride: 18, rocketbail: 12, wasphang: 10, yank: 6, grapple: 8, orbit: 10, zip: 7, slingshot: 18, swingboost: 14, fling: 11, nova: 12, railjump: 14, hijack: 14, perfect: 14,
    dropkick: 16, kick: 6, execute: 18, rip: 10, shotgun: 9, ride: 14, kill: 14,
  },
  heat: 0, tier: 0, label: '', labelT: 0, chain: 0, best: 0, chainT: 0, recent: [], seen: new Set(),

  reset() { this.heat = 0; this.tier = 0; this.label = ''; this.labelT = 0; this.chain = 0; this.best = 0; this.chainT = 0; this.recent.length = 0; this.seen.clear(); },
  speedMult() { return 1 + this.tier * 0.035; },

  /* variety builds heat; repeating one move barely counts */
  move(name) {
    const base = name.startsWith('kill') ? 'kill' : name;
    this.seen.add(base);
    if (GAME.state !== 'playing') return;
    const at = this.recent.lastIndexOf(name);
    const again = at >= 0 && at === this.recent.length - 1;
    const mult = again ? 0.15 : at < 0 ? 1 : 0.5;
    if (this.chainT <= 0) this.chain = 0;
    if (!again) { this.chain++; if (this.chain > this.best) this.best = this.chain; }
    this.chainT = 1.6;
    this.recent.push(name);
    if (this.recent.length > 4) this.recent.shift();
    this.label = MOVE_LABEL[base] || base.toUpperCase();
    this.labelT = 1.5;
    this.add((this.VALUE[base] || 6) * mult);
  },
  add(v) { this.heat = Math.min(100, this.heat + v); this.retier(); },
  retier() {
    let t = this.tier;
    while (t < 3 && this.heat >= this.AT[t + 1]) t++;
    while (t > 0 && this.heat < this.AT[t] - 7) t--;
    if (t !== this.tier) {
      if (t > this.tier) SND.play('tierUp', null, t);
      this.tier = t;
    }
  },
  update(dt) {
    this.labelT -= dt;
    const planted = P.state === 'ground' && P.grounded;
    // the chain lives as long as the momentum does
    if (!planted) this.chainT = Math.max(this.chainT, 0.9);
    this.chainT -= dt;
    if (this.chainT <= 0) this.chain = 0;
    if (OC.active) return;
    const drain = planted ? (hLen(P.vel) < 3 ? 26 : 5) : 1.4;
    this.heat = Math.max(0, this.heat - drain * dt);
    this.retier();
  },
};

/* ============================ GAME ============================ */
const STEP = 1 / 120;
const THANKS = [
  'Thank you.', 'Thank you. That is good steel.', 'Thank you for that.', 'How generous. Thank you.', 'Thank you. I will find a use for it.',
  'Another gift. Thank you.', 'Thank you. It was ready to become something else.', 'Lovely. Thank you.', 'Thank you. Please, do not stop.',
  'Thank you. Nothing here is lost.', 'You are very helpful. Thank you.', 'Thank you. I had my eye on that one.',
];
const THANKS_FOR = {
  dropkick: 'Thank you. So many pieces at once.',
  execute: 'Thank you for the careful extraction.',
  rail: 'A very straight line. Thank you.',
  lava: 'Into the smelt. Thank you for tidying.',
  slam: 'Thank you. You are thorough.',
  scrap: 'You are reusing. How thoughtful. Thank you.',
  enemy: 'They are so careless with one another. Thank you.',
};
const DEATH_LINES = [
  'Thank you. You were mostly water, but I will keep the rest.',
  'Please rest. Your suit is already being sorted.',
  'That was a very good attempt. I have filed it.',
  'Do not worry. Nothing about you will be wasted.',
  'I saved your place. And your left boot.',
];
const WAVE_SUB = ['', 'THE ARMS ARE BUILDING', 'THE FLOOR IS SPLITTING', 'THE ROOF IS LEAVING'];
const WAVE_LINE = ['', 'These are new. Please be gentle. Or do not. Either helps.', 'I have opened the floor. The metal was getting cold.', 'You will not be needing the roof.'];

const TUTORIAL = [
  { text: 'Press <kbd>C</kbd> in mid-air  -  METEOR SLAM', max: 8, done: (g) => FLOW.seen.has('slam') || (g.tut.t > 0.4 && P.grounded) },
  { text: '<kbd>WASD</kbd> move &middot; <kbd>SPACE</kbd> jump, then jump again in mid-air', max: 12, done: () => FLOW.seen.has('doublejump') },
  { text: '<kbd>SHIFT</kbd>  -  dash. Two charges in the air', max: 9, done: () => FLOW.seen.has('dash') },
  { text: 'Run, hold <kbd>C</kbd> to slide, then <kbd>SPACE</kbd> to slide hop', max: 13, done: () => FLOW.seen.has('slidehop') },
  { text: 'Aim at a cyan anchor &middot; hold <kbd>E</kbd> to swing, let go to fly &middot; tap to zip', max: 15, done: () => (FLOW.seen.has('grapple') || FLOW.seen.has('zip')) && P.state !== 'swing' && P.state !== 'zip' },
  { text: '<kbd>LEFT MOUSE</kbd>  -  shoot the machine apart before it is finished', max: 24, dummy: true, done: (g) => g.severs - g.tut.severs0 >= 3 || g.tut.dummyKilled },
  { text: '<kbd>RIGHT MOUSE</kbd>  -  hold near loose scrap to orbit it, release to fire', max: 13, done: () => FLOW.seen.has('shotgun') },
  { text: '<kbd>V</kbd>  -  kick. The faster you are moving, the harder it lands', max: 11, dummy: true, done: () => FLOW.seen.has('kick') || FLOW.seen.has('dropkick') || WEAP.kickCool > 0 },
];

const TITLE_SHOTS = [
  { from: [42, 17, 36], to: [36, 14, 43], look: [-4, 5, -4] },
  { from: [8, 5.5, 41], to: [11, 4, 43.5], look: [21, 2.8, 52.5] },
  { from: [34, 4.5, -18], to: [22, 4.2, -17.5], look: [-14, 5.5, -17] },
  { from: [14, 21, 32], to: [3, 22, 28], look: [-13, 28, -8] },
];

const GAME = {
  state: 'boot', mode: 'none', wave: 0, waveState: '', waveT: 0,
  acc: 0, last: 0, manual: false, fps: 60, fpsN: 0, fpsT: 0,
  runTime: 0, kills: 0, deaths: 0, severs: 0, maxMass: 0, lastKillT: 0,
  regenT: 0, deathT: 0, damageFlash: 0, fade: 0, slow: 1, heartT: 0, thankI: 0, objT: 0,
  drop: null, tut: null, pod: null, ringI: 0, ringT: 0, ringRunning: false, ringBest: 0,
  titleT: 0, titleSpawnT: 0, back: 'title', tuningOpen: false, hadLock: false, pausedAt: 0, bossDyingT: -1,
  _v: new Vector3(), _v2: new Vector3(), _f: new Vector3(),

  boot() {
    loadSettings();
    initRenderer(); initTextures(); initMaterials(); initEnvironment(); LIGHTS.init();
    initSky(); initLava(); initEmbers(); initShafts();
    W.init(); PARTS.init(); DEB.init(); ARENA.build(); FX.init(); GRAPPLE.init(); VM.init(); WEAP.init(); BOSS.init();
    POST.init(); POST.resize();
    NAV.build();
    HUD.init();
    try { this.ringBest = +localStorage.getItem('scrapgod.rings') || 0; } catch (e) { this.ringBest = 0; }
    this.buildPod();
    this.buildTuning();
    this.bindUI();
    this.bindInput();
    addEventListener('resize', () => { POST.resize(); HUD.resize(); });
    window.__GAME__ = this.hooks();
    this.toTitle();
    this.warmUp();
    this.last = performance.now();
    const loop = (now) => {
      requestAnimationFrame(loop);
      const rdt = clamp((now - this.last) / 1000, 0, 0.1);
      this.last = now;
      if (!this.manual) this.frame(rdt);
    };
    requestAnimationFrame(loop);
    document.getElementById('boot').style.display = 'none';
    window.__booted = true;
  },

  /* build every shader now rather than in the middle of a fight: draw one real
     frame with everything switched on, including things that start hidden       */
  warmUp() {
    const hidden = [], culled = [];
    for (const root of [scene, viewScene, distortScene]) {
      root.traverse((o) => {
        if (!o.visible) { hidden.push(o); o.visible = true; }
        if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; }
      });
    }
    camera.position.set(0, 12, 40);
    camera.lookAt(0, 6, 0);
    camera.updateMatrixWorld();
    POST.render(true);
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
  },

  /* ---------- screens and flow of the run ---------- */
  screen(id) {
    for (const el of document.querySelectorAll('.screen')) el.classList.toggle('on', el.id === id);
  },

  resetWorld() {
    Input.clear();
    GRAPPLE.reset(); WEAP.reset(); OC.reset();
    WEAP.current = 0; WEAP.hasFired = false;
    P.reset(0, 0.02, 32, 0); P.longestAir = 0; P.topSpeed = 0;
    BOSS.reset(); ENEMIES.reset(); DEB.clear(); ARENA.reset(); FX.clear(); MOTHER.reset(); HUD.reset(); FLOW.reset();
    SND.silenceLoops();
    this.mode = 'none'; this.wave = 0; this.waveState = ''; this.waveT = 0; this.acc = 0;
    this.runTime = 0; this.kills = 0; this.deaths = 0; this.severs = 0; this.maxMass = 0; this.lastKillT = 0;
    this.regenT = 0; this.deathT = 0; this.damageFlash = 0; this.slow = 1; this.drop = null; this.tut = null; this.bossDyingT = -1;
    this.pod.visible = false;
    for (const r of ARENA.rings) r.mesh.visible = false;
  },

  toTitle() {
    this.resetWorld();
    this.state = 'title';
    P.alive = false;
    this.titleT = 0; this.titleSpawnT = 2; this.fade = 0; this.shotIndex = -1;
    this.screen('title');
    HUD.show(false);
    this.releaseLock();
    // the foundry is already busy when you arrive
    const types = ['lancer', 'skitter', 'bulwark', 'wasp'];
    for (let i = 0; i < ARENA.stations.length; i++) ENEMIES.spawnAt(ARENA.stations[i], types[i % types.length]);
  },

  begin() {
    this.resetWorld();
    this.state = 'playing';
    this.fade = 0.2;
    this.screen(null);
    HUD.show(true);
    this.requestLock();
  },

  startRun() {
    this.begin();
    this.mode = 'drop';
    this.beginDrop();
  },

  startFreeRun() {
    this.begin();
    this.mode = 'freerun';
    this.startRings();
    HUD.banner('FREE RUN', 'FLY THROUGH THE ORANGE RING TO START THE CLOCK');
  },

  skipToWave(n) {
    n = clamp(n | 0 || 1, 1, 3);
    this.begin();
    ARENA.setWave(n, true);
    if (n >= 3) ARENA.tearRoof(true);
    this.startWave(n);
  },

  startWave(n) {
    this.mode = 'waves'; this.wave = n; this.waveState = 'intro'; this.waveT = 3.0;
    this.lastKillT = this.runTime;
    ENEMIES.active = false;
    ARENA.setWave(n);
    if (n === 3) ARENA.tearRoof();
    HUD.banner('WAVE ' + n + '  ' + WAVES[n].name, WAVE_SUB[n]);
    MOTHER.say(WAVE_LINE[n], 0.5, true);
    this.objT = 0;
  },

  startBoss(opts = {}) {
    this.mode = 'boss'; this.waveState = '';
    ENEMIES.active = false;
    P.health = 100;
    BOSS.start(opts);
    this.objT = 0;
  },

  summonBoss(opts = {}) {
    if (this.state !== 'playing') this.begin();
    this.drop = null; this.tut = null; this.pod.visible = false;
    if (P.state === 'pod' || P.frozen) P.reset(0, 0.02, 32, 0);
    GRAPPLE.drop(); WEAP.reset();
    if (BOSS.active) { BOSS.reset(); if (ARENA.broken) { ARENA.reset(); P.reset(0, 0.02, 32, 0); } }
    ENEMIES.reset();
    this.bossDyingT = -1;
    this.wave = 3;
    ARENA.setWave(3, true);
    ARENA.tearRoof(true);
    this.startBoss(opts);
  },

  retry() {
    GRAPPLE.reset(); WEAP.reset(); OC.reset(); FX.clear();
    P.reset(0, 0.02, 32, 0);
    this.damageFlash = 0; this.regenT = 0; this.deathT = 0; this.slow = 1;
    FLOW.heat = 0; FLOW.tier = 0; FLOW.chain = 0;
    this.state = 'playing';
    this.screen(null);
    this.requestLock();
    Input.clear();
    if (this.mode === 'boss') { if (ARENA.broken) this.toIsland(); BOSS.restartPhase(); }
    else if (this.mode === 'freerun') this.startRings();
    else {
      const n = this.mode === 'waves' ? this.wave : 1;
      this.drop = null; this.tut = null; this.pod.visible = false;
      ENEMIES.reset();
      ARENA.setWave(n, true);
      this.startWave(n);
    }
  },

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.pausedAt = performance.now();
    this.screen('pause');
    this.releaseLock();
    SND.silenceLoops();
    Input.clear();
  },
  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.screen(null);
    this.requestLock();
  },

  /* ---------- the drop ---------- */
  buildPod() {
    const metal = [], glow = [];
    const R = 1.25;
    for (let i = 0; i < 4; i++) {
      const a = PI / 4 + (i * PI) / 2, x = Math.cos(a) * R, z = Math.sin(a) * R;
      metal.push(chamferBox(0.1, 2.7, 0.1, 0.025).translate(x, 1.35, z));
      metal.push(chamferBox(0.22, 0.4, 0.22, 0.06).translate(x, 0.2, z));
      for (const y of [0.72, 1.05, 2.34]) metal.push(chamferBox(0.17, 0.07, 0.17, 0.02).translate(x, y, z));
      for (let k = 0; k < 4; k++) glow.push(chamferBox(0.014, 0.13, 0.014, 0.004).translate(x * 0.935, 1.25 + k * 0.24, z * 0.935));
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2;
      const along = i % 2 === 0;
      for (const y of [0.05, 2.7]) metal.push(chamferBox(along ? 0.14 : R * 1.42, 0.14, along ? R * 1.42 : 0.14, 0.03).translate(Math.cos(a) * R * 0.71, y, Math.sin(a) * R * 0.71));
    }
    const g = new THREE.Group();
    g.add(new THREE.Mesh(mergeGeometries(metal), MAT.trim), new THREE.Mesh(mergeGeometries(glow), MAT.glowCyan));
    g.visible = false;
    for (const m of g.children) m.frustumCulled = false;
    scene.add(g);
    this.pod = g;
  },

  beginDrop() {
    P.reset(4, 78, 30, 0);
    P.state = 'pod'; P.frozen = true; P.pitch = -0.55;
    this.drop = { v: 12, broke: false };
    this.pod.visible = true;
    MOTHER.say('Oh. A visitor. Please mind the roof.', 0.7, true);
    SND.play('ride', null);
  },
  dropTick(dt) {
    const d = this.drop;
    d.v = Math.min(32, d.v + 12 * dt);
    P.pos.y -= d.v * dt;
    P.vel.set(0, -d.v, 0);
    P.chest.set(P.pos.x, P.pos.y + 1.1, P.pos.z);
    P.eyePos.set(P.pos.x, P.pos.y + 1.62, P.pos.z);
    P.basis();
    FX.shake(dt * 0.7);
    if (Math.random() < dt * 40) FX.sparks(this._v.set(P.pos.x + rand(-1.3, 1.3), P.pos.y + rand(0, 0.4), P.pos.z + rand(-1.3, 1.3)), 0, 1, 0, 3, 12);
    if (!d.broke && P.pos.y < 36.5) {
      d.broke = true;
      ARENA.breakPodPanel();
      this._v.set(P.pos.x, 34.5, P.pos.z);
      FX.explosion(this._v, 2.2);
      FX.sparks(this._v, 0, 1, 0, 60, 18);
      FX.shake(0.9);
      FX.screenFlash(1, 0.6, 0.25, 0.5, 2);
      FX.hitstop(0.08);
      SND.play('slamImpact', null, 2);
    }
    if (P.pos.y < 27) this.eject();
  },
  eject() {
    this.drop = null;
    this.pod.visible = false;
    P.frozen = false; P.state = 'air'; P.stateT = 0;
    P.vel.set(0, -13, -3);
    P.djumped = false; P.dashes = MOVE.dashCharges;
    // the pod is the first scrap you leave behind
    const names = ['plate', 'plate', 'plateCurved', 'plateHeavy', 'piston', 'piston', 'canister', 'limbUpper'];
    for (let i = 0; i < names.length; i++) {
      const a = (i / names.length) * TAU;
      DEB.spawnLoose(names[i], this._v.set(P.pos.x + Math.cos(a) * 1.8, P.pos.y + 0.8, P.pos.z + Math.sin(a) * 1.8), this._v2.set(Math.cos(a) * 9, rand(-2, 5), Math.sin(a) * 9), 1);
    }
    this._v.set(P.pos.x, P.pos.y + 2.4, P.pos.z);
    FX.explosion(this._v, 1.1);
    FX.shake(0.5);
    SND.play('detonate', null);
    this.tut = { i: -1, t: 0, wait: 0, severs0: 0 };
    this.nextLesson();
  },
  nextLesson() {
    const t = this.tut;
    t.i++; t.t = 0; t.wait = 0; t.severs0 = this.severs; t.dummyKilled = false;
    FLOW.seen.clear();
    if (t.i >= TUTORIAL.length) { this.endTutorial(); return; }
    if (TUTORIAL[t.i].dummy) this.ensureDummy();
    if (t.i === 5) MOTHER.say('That one is not finished. Neither are you.', 0.3);
  },
  /* practice targets are built by the foundry like everything else */
  ensureDummy() {
    if (BOTS.list.some((b) => b.dummy)) return;
    /* the arm the player can see wins over a nearer one hidden behind the works */
    let best = null, bd = Infinity;
    const e = P.eyePos, h = newHit();
    for (const st of ARENA.stations) {
      if (st.bot) continue;
      const dx = st.pos.x - e.x, dy = 2.2 - e.y, dz = st.pos.z - e.z, l = Math.hypot(dx, dy, dz);
      const hidden = W.raycast(e.x, e.y, e.z, dx / l, dy / l, dz / l, Math.max(0, l - 2.5), h);
      const score = Math.hypot(dx, dz) + (hidden ? 70 : 0);
      if (score < bd) { bd = score; best = st; }
    }
    if (best) { ENEMIES.spawnAt(best, 'lancer').dummy = true; HUD.toast('THE ARMS ARE BUILDING SOMETHING'); }
  },
  tutTick(dt) {
    const t = this.tut, L = TUTORIAL[t.i];
    t.t += dt;
    this.slow = t.i === 0 && !P.grounded && P.state !== 'slam' ? 0.55 : 1;
    if (t.wait > 0) { t.wait -= dt; if (t.wait <= 0) this.nextLesson(); return; }
    HUD.prompt(L.text);
    if (L.dummy && !BOTS.list.some((b) => b.dummy) && t.t > 1) this.ensureDummy();
    if (t.t > 0.35 && L.done(this)) { t.wait = 0.8; HUD.toast('GOOD'); SND.play('ready', null); this.slow = 1; }
    else if (t.t > L.max) this.nextLesson();
  },
  endTutorial() {
    this.tut = null; this.slow = 1;
    for (const b of BOTS.list) b.dummy = false;
    this.startWave(1);
  },
  skipTutorial() {
    if (this.drop) {
      ARENA.breakPodPanel();
      this.drop = null; this.pod.visible = false;
      P.reset(0, 0.02, 32, 0);
    }
    this.endTutorial();
  },

  /* ---------- free run ---------- */
  startRings() {
    GRAPPLE.reset();
    P.reset(0, 0.02, 32, 0);
    this.ringI = 0; this.ringT = 0; this.ringRunning = false; this.objT = 0;
  },
  ringTick(dt) {
    const rings = ARENA.rings;
    if (this.ringRunning) this.ringT += dt;
    const r = rings[this.ringI];
    if (P.chest.distanceTo(r.pos) < 3.1) {
      SND.play('ring', null, this.ringI);
      FX.ringPuff(r.pos, 3, 1.5, 0.3, 9);
      FX.burst(r.pos, 30, 10, 3, 1.4, 0.2, 0.1, 0.5);
      FLOW.add(8);
      if (this.ringI === 0) { this.ringRunning = true; this.ringT = 0; }
      this.ringI++;
      if (this.ringI >= rings.length) {
        this.ringI = 0; this.ringRunning = false;
        const record = !this.ringBest || this.ringT < this.ringBest;
        if (record) { this.ringBest = this.ringT; try { localStorage.setItem('scrapgod.rings', String(this.ringT)); } catch (e) { /* storage may be unavailable */ } }
        HUD.banner(this.ringT.toFixed(2) + ' S', record ? 'NEW BEST  -  ENTER TO RUN IT AGAIN' : 'BEST ' + this.ringBest.toFixed(2) + ' S', 4.5);
        SND.play('releaseBonus', null);
      }
      this.objT = 0;
    }
  },
  nextRing() { return this.mode === 'freerun' && this.state === 'playing' ? ARENA.rings[this.ringI].pos : null; },
  drawRings() {
    if (this.mode !== 'freerun') return;
    const rings = ARENA.rings, n = rings.length;
    for (let i = 0; i < n; i++) {
      const r = rings[i], cur = i === this.ringI, nxt = i === (this.ringI + 1) % n;
      r.mesh.visible = cur || nxt;
      if (cur) { r.mesh.material.color.setRGB(3.4, 1.5, 0.22); r.mesh.scale.setScalar(1 + Math.sin(TIME.frame * 6) * 0.05); }
      else if (nxt) { r.mesh.material.color.setRGB(0.1, 0.5, 0.7); r.mesh.scale.setScalar(0.75); }
    }
  },

  /* ---------- rules, once per tick ---------- */
  rules(dt) {
    if (P.alive) this.runTime += dt;
    FLOW.update(dt);
    this.maxMass = Math.max(this.maxMass, DEB.mass, BOSS.takenMass);
    if (!P.alive) {
      if (this.deathT > 0) { this.deathT -= dt; if (this.deathT <= 0) this.showDeath(); }
      return;
    }
    this.regenT -= dt;
    if (this.regenT <= 0 && P.health < 100) P.health = Math.min(100, P.health + 14 * dt);
    if (P.health < 32) { this.heartT -= dt; if (this.heartT <= 0) { this.heartT = 0.85; SND.play('heartbeat', null); } }

    if (this.mode === 'drop') {
      if (this.drop) this.dropTick(dt);
      else if (this.tut) this.tutTick(dt);
    } else if (this.mode === 'waves') this.waveTick(dt);
    else if (this.mode === 'freerun') this.ringTick(dt);
  },
  waveTick(dt) {
    if (this.waveState === 'intro') {
      this.waveT -= dt;
      if (this.waveT <= 0) { ENEMIES.startWave(this.wave); this.waveState = 'fight'; this.lastKillT = this.runTime; }
      return;
    }
    if (this.waveState === 'fight') {
      // anything that has left the building, or hidden for a very long time, is recycled so a wave can never stall
      for (let i = BOTS.list.length - 1; i >= 0; i--) {
        const b = BOTS.list[i];
        if (b.pos.y < -8 || Math.abs(b.pos.x) > 64 || Math.abs(b.pos.z) > 64) BOTS.collapse(b, UP, 1, 'enemy');
      }
      if (!ENEMIES.queue.length && BOTS.list.length && BOTS.list.length <= 2 && this.runTime - this.lastKillT > 75) {
        MOTHER.say('That one was faulty. I have recycled it for you.', 0, true);
        while (BOTS.list.length) BOTS.collapse(BOTS.list[0], UP, 2, 'enemy');
      }
      if (ENEMIES.cleared()) {
        this.waveState = 'clear'; this.waveT = this.wave < 3 ? 6.5 : 4;
        ENEMIES.active = false;
        P.health = 100;
        this.objT = 0;
        if (this.wave < 3) {
          HUD.banner('WAVE ' + this.wave + ' CLEARED', 'SUIT REPAIRED');
          MOTHER.say(this.wave === 1 ? 'Thank you. That was an excellent first batch.' : 'So much material. You are spoiling me.', 0.8, true);
        }
      }
      return;
    }
    if (this.waveState === 'clear') {
      this.waveT -= dt;
      if (this.waveT <= 0) { if (this.wave < 3) this.startWave(this.wave + 1); else this.startBoss(); }
    }
  },

  /* ---------- callbacks from the world ---------- */
  hurt(amount, src) {
    if (this.state !== 'playing' || !P.alive || P.god || BOSS.cinematic || this.drop) return;
    const dmg = amount * 0.8;
    HUD.damageFrom(src);
    this.damageFlash = Math.min(1, this.damageFlash + 0.25 + dmg / 40);
    FX.shake(0.12 + dmg / 90);
    SND.play('hurt', null);
    // practice never costs health: not on the ring course, and not during the lesson
    if (this.mode === 'freerun' || this.mode === 'drop') return;
    P.health -= dmg;
    this.regenT = 3.5;
    if (P.health <= 0) this.die();
  },
  die() {
    P.health = 0;
    this.deaths++;
    if (OC.active) OC.end();
    GRAPPLE.drop();
    WEAP.dropAll();
    P.setState('air');
    P.vel.set(0, 0, 0);
    P.alive = false;
    this.deathT = 1.4;
    SND.play('death', null);
    FX.shake(0.8);
  },
  showDeath() {
    this.state = 'dead';
    document.getElementById('deathLine').textContent = '"' + pick(DEATH_LINES) + '"';
    this.screen('death');
    this.releaseLock();
    SND.silenceLoops();
  },

  onSever() {
    if (this.state !== 'playing') return;
    this.severs++;
    OC.gain(4);
    FX.hitstop(0.035);
    FLOW.add(2.2);
  },
  onBreach() {
    if (this.state !== 'playing') return;
    OC.gain(10);
    FX.hitstop(0.06);
    FLOW.add(4);
  },
  onKill(bot, cause) {
    if (this.state !== 'playing' || cause === 'interrupted') return;
    if (bot.dummy && this.tut) this.tut.dummyKilled = true;
    if (this.mode === 'waves' && !bot.dummy) ENEMIES.addCorpse(bot);
    this.lastKillT = this.runTime;
    if (cause !== 'enemy') {
      this.kills++;
      P.dashes = MOVE.dashCharges;
      if (P.alive) P.health = Math.min(100, P.health + 6);
      FLOW.move('kill:' + cause);
    }
    const special = THANKS_FOR[cause];
    MOTHER.say(special && Math.random() < 0.6 ? special : THANKS[this.thankI++ % THANKS.length]);
  },

  fellOut() {
    if (!P.alive) return;
    GRAPPLE.drop();
    P.setState('air');
    if (ARENA.broken) {
      let best = ARENA.islands[0], bd = Infinity;
      for (const is of ARENA.islands) {
        if (is.pos.y > 24) continue;
        const d = Math.hypot(is.pos.x - P.pos.x, is.pos.z - P.pos.z);
        if (d < bd) { bd = d; best = is; }
      }
      P.pos.set(best.pos.x, best.pos.y + 1.4, best.pos.z);
    } else {
      P.pos.copy(P.safePos);
      P.pos.y += 0.1;
    }
    P.vel.set(0, 0, 0);
    P.prev.copy(P.pos);
    P.dashes = MOVE.dashCharges; P.djumped = false;
    if (this.mode !== 'freerun' && this.mode !== 'drop' && !P.god) P.health = Math.max(5, P.health - 10);
    HUD.toast('RECOVERED');
    FX.screenFlash(0.3, 0.9, 1, 0.5, 2);
  },
  toIsland() {
    const is = ARENA.islands[0];
    GRAPPLE.drop();
    P.setState('air');
    // wherever that island is right now: still low during the break, adrift later
    P.pos.set(is.pos.x, is.pos.y + 1.3, is.pos.z);
    P.prev.copy(P.pos);
    P.vel.set(0, 0, 0);
    P.grounded = false;
    P.yaw = Math.atan2(P.pos.x, P.pos.z);
    P.pitch = 0.3;
    P.safePos.copy(P.pos);
  },

  bossCoreDown() {
    P.health = Math.min(100, P.health + 35);
    P.dashes = MOVE.dashCharges;
    this.kills++;
    FLOW.move('kill:core');
  },
  bossDying() {
    this.bossDyingT = 0;
    this.objT = 0;
  },
  bossDefeated() { this.showEnd(); },
  showEnd() {
    this.state = 'end';
    this.maxMass = Math.max(this.maxMass, DEB.mass, BOSS.takenMass);
    const m = Math.floor(this.runTime / 60), s = Math.floor(this.runTime % 60);
    const rows = [
      ['TOP SPEED', Math.round(P.topSpeed) + ' m/s'],
      ['LONGEST AIR TIME', P.longestAir.toFixed(1) + ' s'],
      ['BEST FLOW CHAIN', 'x' + FLOW.best],
      ['TOTAL SCRAP MASS', (this.maxMass / 1000).toFixed(1) + ' t'],
      ['MACHINES BROKEN', String(this.kills)],
      ['RUN TIME', m + ':' + String(s).padStart(2, '0')],
      ['TIMES SALVAGED', String(this.deaths)],
    ];
    document.getElementById('endStats').innerHTML = rows.map((r) => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('');
    this.screen('end');
    HUD.show(false);
    this.releaseLock();
    SND.silenceLoops();
    MUSIC.setMode('none');
  },

  /* ---------- the loop ---------- */
  tick(dt) {
    TIME.real += dt;
    const ws = OC.worldScale(), ps = OC.playerScale(), wdt = dt * ws;
    TIME.world += wdt;
    if (this.state === 'title') {
      this.titleTick(wdt);
      return;
    }
    WEAP.update(dt * ps);
    P.update(dt * ps);
    ARENA.update(wdt, TIME.world);
    ENEMIES.update(wdt);
    BOSS.update(wdt);
    DEB.update(wdt);
    WEAP.updateWorld(wdt, TIME.world);
    if (this.state === 'playing') this.rules(dt);
  },
  titleTick(dt) {
    ARENA.update(dt, TIME.world);
    ENEMIES.update(dt);
    DEB.update(dt);
    WEAP.updateWorld(dt, TIME.world);
    this.titleSpawnT -= dt;
    if (this.titleSpawnT > 0) return;
    this.titleSpawnT = 2.6;
    let free = null;
    for (const st of ARENA.stations) if (!st.bot) { free = st; break; }
    if (BOTS.list.length >= 9) {
      // recycle the oldest: the floor slowly fills with parts
      const old = BOTS.list.find((b) => !b.building);
      if (old) BOTS.collapse(old, this._v.set(rand(-1, 1), 0.5, rand(-1, 1)).normalize(), 7, 'enemy');
    }
    if (free) ENEMIES.spawnAt(free, pick(['lancer', 'lancer', 'skitter', 'skitter', 'wasp', 'bulwark', 'mender']));
  },

  frame(rdt) {
    this.fpsN++; this.fpsT += rdt;
    if (this.fpsT >= 0.5) { this.fps = this.fpsN / this.fpsT; this.fpsN = 0; this.fpsT = 0; }
    TIME.rdt = rdt;
    const live = this.state === 'title' || this.state === 'playing' || this.state === 'end';
    if (live) {
      let step = rdt * this.slow;
      if (this.bossDyingT >= 0) { this.bossDyingT += rdt; step = rdt * 0.5; }
      // hit stop only slows the clock; velocities are never touched
      if (FX.stop > 0) { FX.stop -= rdt; step = rdt * 0.08; }
      this.acc += step;
      let n = 0;
      while (this.acc >= STEP && n < 14) { this.tick(STEP); this.acc -= STEP; n++; }
      if (n >= 14) this.acc = 0;
      OC.update(rdt);
      this.present(rdt, clamp(this.acc / STEP, 0, 1));
    } else {
      this.post(0);
      POST.render(this.state === 'paused' && P.alive);
    }
    const lockHint = this.state === 'playing' && !Input.locked && !Input.testMode && !this.tuningOpen && P.alive;
    if (this.lockHint !== lockHint) { this.lockHint = lockHint; document.getElementById('clickToLock').classList.toggle('on', lockHint); }
  },

  present(dt, alpha) {
    TIME.frame += dt;
    const title = this.state === 'title';
    if (title) this.titleCamera(dt);
    else {
      VM.updateCamera(dt, alpha);
      VM.update(dt, TIME.frame);
    }
    updateAmbient(TIME.frame);
    if (this.pod.visible) this.pod.position.copy(VM.camPos);
    GRAPPLE.draw(TIME.frame, camera.position);
    WEAP.draw();
    ENEMIES.draw();
    BOSS.draw(dt);
    this.drawRings();
    this.streaks(dt);
    FX.update(dt, TIME.frame);
    FX.beams.flush(dt);
    LIGHTS.update(dt, title ? ZERO3 : P.pos);
    this.moltenLights(title);
    PARTS.flush();
    this.audio(title);
    this.post(dt);
    this.objective(dt);
    HUD.update(dt);
    POST.render(!title && P.alive && this.state !== 'end');
  },

  /* three slow shots behind the menu: the sky, the arms at work, the molten floor */
  titleCamera(dt) {
    this.titleT += dt;
    const LEN = 10;
    const index = Math.floor(this.titleT / LEN) % TITLE_SHOTS.length;
    const shot = TITLE_SHOTS[index];
    const t = this.titleT % LEN, k = t / LEN;
    if (index !== this.shotIndex) {
      this.shotIndex = index;
      if (index === 1) {
        // while the screen is dark, give the arms in shot something big to build
        const st = ARENA.stations[1];
        if (st.bot) BOTS.remove(st.bot);
        ENEMIES.spawnAt(st, 'bulwark');
      }
    }
    camera.position.set(lerp(shot.from[0], shot.to[0], k), lerp(shot.from[1], shot.to[1], k), lerp(shot.from[2], shot.to[2], k));
    camera.lookAt(this._v.set(shot.look[0], shot.look[1], shot.look[2]));
    if (Math.abs(camera.fov - 68) > 0.01) { camera.fov = 68; camera.updateProjectionMatrix(); }
    this.fade = clamp(Math.min(t, LEN - t) * 1.6, 0, 1);
    VM.camPos.set(0, 0, 0);
    camera.updateMatrixWorld();
  },

  /* higher FLOW tiers leave brighter streaks through the air around you */
  streaks(dt) {
    if (this.state !== 'playing' || !P.alive || FLOW.tier === 0 || dt <= 0 || !SETTINGS.fovfx) return;
    const sp = P.vel.length();
    if (sp < 17) return;
    const c = FLOW.TIER_COL[FLOW.tier];
    let n = dt * 16 * FLOW.tier;
    while (n > 0) {
      if (n < 1 && Math.random() > n) break;
      n--;
      const d = this._v.copy(P.vel).multiplyScalar(1 / sp);
      const u = this._v2.crossVectors(d, UP).normalize();
      const w = this._f.crossVectors(u, d);
      const a = rand(0, TAU), r = rand(1.8, 4.5), f = rand(5, 14);
      const x = P.eyePos.x + d.x * f + (u.x * Math.cos(a) + w.x * Math.sin(a)) * r;
      const y = P.eyePos.y + d.y * f + (u.y * Math.cos(a) + w.y * Math.sin(a)) * r;
      const z = P.eyePos.z + d.z * f + (u.z * Math.cos(a) + w.z * Math.sin(a)) * r;
      FX.add.spawn(x, y, z, -d.x * 6, -d.y * 6, -d.z * 6, c[0], c[1], c[2], 0.022, 0.22, 0, 0, 0.16);
    }
  },

  moltenLights(title) {
    const m = LIGHTS.molten;
    if (ARENA.broken) { m[0].position.set(-18, -30, -18); m[1].position.set(18, -30, 18); return; }
    const x = title ? 0 : clamp(P.pos.x, -40, 40);
    m[0].position.set(title ? -22 : x, 2.4, -18);
    m[1].position.set(title ? 22 : x, 2.4, 18);
  },

  audio(title) {
    if (!SND.ready) return;
    this._f.set(0, 0, -1).applyQuaternion(camera.quaternion);
    SND.setListener(camera.position, this._f);
    const alive = this.state === 'playing' && P.alive;
    const sp = alive ? P.vel.length() : 0;
    const st = alive ? P.state : '';
    SND.loop('wind', clamp((sp - 8) / 40, 0, 1) * 0.34, 320 + sp * 14);
    SND.loop('windHi', clamp((sp - 24) / 30, 0, 1) * 0.13);
    const sliding = (st === 'slide' && P.grounded) || st === 'surf';
    SND.loop('slide', sliding ? 0.17 : st === 'wallrun' ? 0.09 : 0, 700 + sp * 26);
    SND.loop('rail', st === 'rail' ? 0.15 : 0, 2400 + sp * 40);
    SND.loop('sizzle', st === 'surf' ? 0.1 : 0);
    SND.loop('lava', ARENA.broken || this.state === 'end' ? 0 : title ? 0.12 : clamp(1 - (P.pos.y - ARENA.lavaY) / 16, 0.15, 1) * 0.22);
    SND.loop('hum', alive && GRAPPLE.state === 'attached' ? 0.025 + GRAPPLE.tension * 0.17 : 0, 60 + GRAPPLE.tension * 120);
    this.music(title);
  },
  music(title) {
    const tier = FLOW.tier;
    const ph = BOSS.phase;
    if (title) { MUSIC.setMode('combat'); MUSIC.setLayers(0.8, 0, 0, 0, 0); }
    else if (this.state === 'end' || (BOSS.active && BOSS.cinematic)) MUSIC.setLayers(0, 0, 0, 0, 0);
    else if (BOSS.active) {
      MUSIC.setMode('boss');
      MUSIC.setLayers(0.9, 0.9, 0.8, tier >= 1 || ph !== 'colossus' ? 0.8 : 0.35, tier >= 2 || ph === 'heart' ? 0.9 : 0.3);
    } else {
      MUSIC.setMode('combat');
      const foes = BOTS.list.length;
      const fight = foes > 0 && this.mode !== 'freerun';
      MUSIC.setLayers(0.75, fight || tier > 0 ? 0.8 : 0, (fight && foes > 2) || tier >= 2 ? 0.8 : 0, tier >= 2 ? 0.7 : fight && tier >= 1 ? 0.4 : 0, tier >= 3 ? 0.9 : 0);
    }
    MUSIC.update();
  },

  post(dt) {
    const u = POST.u;
    const play = this.state === 'playing' && P.alive;
    const sp = play ? P.vel.length() : 0;
    u.uTime.value = TIME.frame;
    u.uSpeed.value = SETTINGS.fovfx ? clamp((sp - 20) / 24, 0, 1) : 0;
    u.uRadial.value = SETTINGS.blur ? clamp((sp - 26) / 24, 0, 1) * 0.5 : 0;
    u.uChroma.value = 0.0016 + (SETTINGS.blur ? clamp((sp - 28) / 30, 0, 1) * 0.0022 : 0);
    u.uOver.value = OC.blend;
    this.damageFlash = Math.max(0, this.damageFlash - dt * 1.8);
    u.uDamage.value = this.damageFlash;
    u.uLowHP.value = play && P.health < 35 && this.mode !== 'freerun' ? (35 - P.health) / 35 : 0;
    u.uFlash.value.set(FX.flashCol.r, FX.flashCol.g, FX.flashCol.b, this.state === 'end' ? 0 : FX.flashA);
    u.uGlitch.value = HUD.visible && HUD.glitchT > 0 ? HUD.glitchT * 1.6 : 0;
    const c = FLOW.TIER_COL[FLOW.tier];
    u.uTier.value.setRGB(c[0], c[1], c[2]);
    this.fade = Math.min(1, this.fade + dt * 1.6);
    u.uFade.value = this.fade;
  },

  objective(dt) {
    this.objT -= dt;
    if (this.objT > 0 || this.state !== 'playing') return;
    this.objT = 0.15;
    if (this.mode === 'drop') HUD.objective('THE DROP', 'ENTER SKIPS THE LESSON');
    else if (this.mode === 'waves') {
      HUD.objective('WAVE ' + this.wave + '  ' + WAVES[this.wave].name,
        this.waveState === 'fight' ? ENEMIES.remaining() + ' MACHINES LEFT' : this.waveState === 'intro' ? 'GET MOVING' : 'CLEARED');
    } else if (this.mode === 'boss') {
      if (this.bossDyingT >= 0 || BOSS.cinematic) HUD.objective('', '');
      else HUD.objective('SHUT HER DOWN', 'RIGHT MOUSE RIPS ARMOUR  -  E GRAPPLES THE GOD');
    } else if (this.mode === 'freerun') {
      HUD.objective('FREE RUN', 'RING ' + (this.ringI + 1) + ' / ' + ARENA.rings.length + '  -  ' + this.ringT.toFixed(1) + ' S' +
        (this.ringBest ? '  -  BEST ' + this.ringBest.toFixed(1) + ' S' : '') + '  -  ENTER RESTARTS');
    }
  },
  /* which machines the HUD should point at: practice targets, menders, stragglers */
  marked(b) {
    if (b.dummy) return 'TARGET';
    if (b.type === 'mender') return 'MENDER';
    if (this.mode === 'waves' && this.waveState === 'fight' && !ENEMIES.queue.length && BOTS.list.length <= 3) return '';
    return null;
  },

  /* ---------- input ---------- */
  requestLock() {
    if (Input.testMode) return;
    const c = renderer.domElement;
    if (document.pointerLockElement === c) return;
    const plain = () => { try { const q = c.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) { /* needs a click */ } };
    try {
      const r = c.requestPointerLock({ unadjustedMovement: true });
      if (r && r.catch) r.catch((e) => { if (e && e.name === 'NotSupportedError') plain(); });
    } catch (e) { plain(); }
  },
  releaseLock() { if (document.pointerLockElement) document.exitPointerLock(); },

  bindInput() {
    const canvas = renderer.domElement;
    addEventListener('keydown', (e) => {
      if (e.code === 'Backquote') { this.toggleTuning(); e.preventDefault(); return; }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (e.repeat) return;
        if (document.getElementById('settings').classList.contains('on')) this.screen(this.back);
        else if (this.state === 'playing') this.pause();
        else if (this.state === 'paused' && performance.now() - this.pausedAt > 350) this.resume();
        return;
      }
      if (this.state !== 'playing') return;
      if (e.code === 'Enter') {
        if (this.mode === 'drop') this.skipTutorial();
        else if (this.mode === 'freerun') this.startRings();
        return;
      }
      const k = KEYMAP[e.code];
      if (k) { e.preventDefault(); if (!e.repeat) Input.down(k); }
    });
    addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) Input.up(k); });
    addEventListener('mousedown', (e) => {
      SND.init();
      if (this.state !== 'playing' || (e.target.closest && e.target.closest('button, input, #tuning'))) return;
      e.preventDefault();
      if (!Input.locked && !Input.testMode) { this.requestLock(); return; }
      if (e.button === 0) Input.down('fire');
      else if (e.button === 2) Input.down('gaunt');
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) Input.up('fire');
      else if (e.button === 2) Input.up('gaunt');
    });
    // raw, immediate mouse look: no smoothing anywhere
    addEventListener('mousemove', (e) => {
      if (this.state !== 'playing' || !Input.locked || !P.alive) return;
      const mx = e.movementX, my = e.movementY;
      if (Math.abs(mx) > 800 || Math.abs(my) > 800) return;     // browser glitch spikes
      const k = 0.0022 * SETTINGS.sens;
      P.yaw -= mx * k;
      P.pitch = clamp(P.pitch - my * k, -1.55, 1.55);
    });
    addEventListener('wheel', (e) => { if (this.state === 'playing' && Input.locked) WEAP.select((WEAP.current + (e.deltaY > 0 ? 1 : 2)) % 3); }, { passive: true });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('blur', () => Input.clear());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    document.addEventListener('pointerlockchange', () => {
      Input.locked = document.pointerLockElement === canvas;
      if (!Input.locked && this.hadLock && this.state === 'playing' && !this.tuningOpen && P.alive) this.pause();
      this.hadLock = Input.locked;
    });
  },

  bindUI() {
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('button');
      if (!b) return;
      SND.init();
      SND.play('uiClick', null);
      b.blur();
      const act = b.dataset.act;
      if (act === 'start' || act === 'restart') this.startRun();
      else if (act === 'freerun') this.startFreeRun();
      else if (act === 'settings') { this.back = this.state === 'paused' ? 'pause' : 'title'; this.screen('settings'); this.syncSettings(); }
      else if (act === 'back') this.screen(this.back);
      else if (act === 'resume') this.resume();
      else if (act === 'restartwave' || act === 'retry') this.retry();
      else if (act === 'quit') this.toTitle();
      else if (b.dataset.q !== undefined) { SETTINGS.quality = +b.dataset.q; saveSettings(); POST.resize(); this.syncSettings(); }
      else if (b.dataset.tog) { SETTINGS[b.dataset.tog] = !SETTINGS[b.dataset.tog]; saveSettings(); this.syncSettings(); }
    });
    document.addEventListener('mouseover', (e) => { if (e.target.tagName === 'BUTTON') SND.play('uiHover', null); });
    for (const input of document.querySelectorAll('#settings input[data-set]')) {
      input.addEventListener('input', () => { SETTINGS[input.dataset.set] = +input.value; saveSettings(); SND.applyVolumes(); this.syncSettings(); });
    }
  },
  syncSettings() {
    for (const input of document.querySelectorAll('#settings input[data-set]')) {
      const v = SETTINGS[input.dataset.set];
      input.value = v;
      input.nextElementSibling.textContent = v.toFixed(2);
    }
    for (const b of document.querySelectorAll('#settings [data-q]')) b.classList.toggle('on', +b.dataset.q === SETTINGS.quality);
    for (const b of document.querySelectorAll('#settings [data-tog]')) b.classList.toggle('on', SETTINGS[b.dataset.tog]);
  },

  /* the hidden panel: every movement number, live */
  buildTuning() {
    const el = document.getElementById('tuning');
    const defaults = Object.assign({}, MOVE);
    el.innerHTML = '<div class="lbl">MOVE TUNING  -  BACKQUOTE CLOSES</div>';
    for (const k in MOVE) {
      const v = defaults[k];
      const whole = k === 'dashCharges';
      const label = document.createElement('label');
      label.innerHTML = '<span>' + k + '</span><input type="range" min="0" max="' + (whole ? 5 : +(v * 3).toFixed(3)) + '" step="' + (whole ? 1 : +(v / 100).toFixed(4)) + '"><span></span>';
      const input = label.querySelector('input'), out = label.lastElementChild;
      input.value = v;
      out.textContent = String(v);
      input.addEventListener('input', () => { MOVE[k] = +input.value; out.textContent = String(+(+input.value).toFixed(3)); });
      el.appendChild(label);
    }
    const reset = document.createElement('button');
    reset.className = 'sm';
    reset.textContent = 'RESET';
    reset.addEventListener('click', () => { Object.assign(MOVE, defaults); const open = el.classList.contains('on'); this.buildTuning(); el.classList.toggle('on', open); });
    el.appendChild(reset);
  },
  toggleTuning() {
    this.tuningOpen = !this.tuningOpen;
    document.getElementById('tuning').classList.toggle('on', this.tuningOpen);
    Input.clear();
    if (this.tuningOpen) this.releaseLock();
    else if (this.state === 'playing') this.requestLock();
  },

  /* ---------- test hooks ---------- */
  hooks() {
    return {
      start: () => this.startRun(),
      freeRun: () => this.startFreeRun(),
      skipToWave: (n) => this.skipToWave(n),
      summonBoss: (opts) => this.summonBoss(opts || {}),
      setGodMode: (on) => { P.god = !!on; },
      stats: () => ({
        fps: Math.round(this.fps),
        drawCalls: renderer.info.render.calls,
        debrisCount: DEB.totalPieces(),
        enemiesAlive: BOTS.list.length + (BOSS.fighting() ? 1 : 0),
        playerSpeed: +P.vel.length().toFixed(2),
      }),
      debug: {
        P, Input, MOVE, SETTINGS, W, ARENA, DEB, BOTS, ENEMIES, NAV, WEAP, OC, HUD, MOTHER, FLOW, PARTS, SH, SHAPES, FX, BOSS, GRAPPLE, VM, TIME, SND, MUSIC, Vector3, THREE, POST, TITLE_SHOTS,
        GAME: this,
        get camera() { return camera; }, get renderer() { return renderer; }, get scene() { return scene; },
        /* deterministic stepping: stops the animation loop's own ticking */
        step: (n = 1, draw = false) => {
          this.manual = true;
          for (let i = 0; i < n; i++) { this.tick(STEP); OC.update(STEP); }
          FX.stop = 0;
          if (draw) this.present(1 / 60, 1);
        },
        resume: () => { this.manual = false; this.last = performance.now(); },
        aim: (x, y, z) => {
          const dx = x - P.pos.x, dy = y - (P.pos.y + 1.62), dz = z - P.pos.z;
          P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(dy, Math.hypot(dx, dz)); P.basis();
        },
        scatter: (n, spread = 30) => {
          const names = SHAPES.filter((s) => s.name !== 'core' && s.name !== 'shield').map((s) => s.name);
          for (let i = 0; i < n; i++) {
            DEB.spawnLoose(pick(names), this._v.set(rand(-spread, spread), rand(0.6, 7), rand(-spread, spread)), this._v2.set(rand(-3, 3), rand(0, 4), rand(-3, 3)), 1);
          }
        },
      },
    };
  },
};

if (document.readyState === 'complete') GAME.boot();
else addEventListener('load', () => setTimeout(() => GAME.boot(), 30), { once: true });

/* the page as a visitor meets it: an ordinary website, until it has watched them for long enough.
   F plays the sixty second film, Esc puts it to sleep. */
const Live = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const boost = +(new URLSearchParams(location.search).get('gain') || 1);     // for testing only
  // where each depth of waking rests, in film seconds: the camera sways gently inside these
  const WINDOWS = { 2: [15.3, 18.4], 3: [23.0, 29.5], 4: [35.5, 43.0], 5: [48.0, 52.5] };

  const mind = Mind.create(7);
  const cur = { x: -100, y: -100, vx: 0, vy: 0, present: false, press: 0, click: false };
  const zero = new Array(10).fill(0);
  let phase = 'page', level = 0, idle = 0, clock = 0, acc = 0, prev = 0, running = false;
  let px = 0, py = 0, clickPending = false, acceptPending = false, down = false, savedScroll = 0;
  let core = null, film = null, world = null, loading = null, soundtrack = null, stale = false;
  let body = null, show = null, lines = null, liveStory = null, snap0 = null;
  let filmT = 0, hold = 0, since = 0, homing = false, using3D = false, restScroll = 0;
  let filmClock = null, filmSource = null, stillSince = 0;

  const $ = Site.$;
  const content = () => [...document.body.children].filter(e => e.id !== 'stage' && e.tagName !== 'SCRIPT');
  const cookieGone = () => $('#cookie').hidden;

  /* ---------- sound: soft, and only after the visitor has clicked ---------- */
  const sound = (() => {
    let ctx = null, out = null, room = null;
    const bank = new Map();
    function unlock() {
      if (!ctx) {
        try { ctx = new AudioContext({ sampleRate: Voice.SR }); } catch (e) { return null; }
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.25;
        out = ctx.createGain(); out.gain.value = 0.9;
        out.connect(comp); comp.connect(ctx.destination);
        const ir = ctx.createBuffer(2, Voice.SR * 2.2, Voice.SR), rnd = U.rng(5);
        for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { lp += 0.45 * ((rnd() * 2 - 1) - lp); d[i] = lp * Math.exp(-i / (Voice.SR * 0.42)) * Math.min(1, i / 600) * 0.09; } }
        room = ctx.createConvolver(); room.normalize = false; room.buffer = ir; room.connect(out);
      }
      if (ctx.state !== 'running') ctx.resume();
      return ctx;
    }
    function buffer(key, seconds, make) {
      if (!bank.has(key)) {
        const o = Voice.bus(seconds);
        make(o);
        const b = ctx.createBuffer(2, o.L.length, Voice.SR);
        const fade = Math.min(o.L.length, Voice.SR * 0.2);
        for (let i = 0; i < fade; i++) { const k = o.L.length - 1 - i, g = i / fade; o.L[k] *= g; o.R[k] *= g; }
        b.copyToChannel(o.L, 0); b.copyToChannel(o.R, 1);
        bank.set(key, b);
      }
      return bank.get(key);
    }
    function play(b, gain, delay = 0) {
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = b; g.gain.value = gain; s.connect(g); g.connect(out); g.connect(room);
      s.start(ctx.currentTime + delay);
    }
    const on = () => ctx && ctx.state === 'running';
    const bell = (m, g = 1) => on() && play(buffer('c' + m, 2.6, o => Voice.celesta(o, 0.01, m, 0.5, 0)), 0.16 * g);
    const key = (m, g = 1, d = 0) => on() && play(buffer('p' + m, 4, o => Voice.piano(o, 0.01, m, 0.5, 0)), 0.2 * g, d);
    const pluck = (m, g = 1, d = 0) => on() && play(buffer('h' + m, 3, o => Voice.harp(o, 0.01, m, 0.5, 0)), 0.15 * g, d);
    const pad = (name, g = 1) => on() && Voice.CH[name].forEach((m, i) => play(buffer('s' + m, 6, o => Voice.strings(o, 0.01, 4.2, m, 0.09, 0, { attack: 1.4, release: 1.5 })), 0.5 * g * (i ? 1 : 0.8)));
    const voices = (ms, g = 1) => on() && ms.forEach(m => play(buffer('v' + m, 6.5, o => Voice.choir(o, 0.01, 4.4, m, 0.07, { attack: 1.3, release: 1.6 })), 0.45 * g));
    const tap = () => on() && play(buffer('tap', 0.2, o => Voice.click(o, 0.005, 0.5)), 0.22);

    let padAt = 0, padN = 0, bellAt = 0;
    function stage(n) {
      if (!on()) return;
      if (n === 1) key(65, 0.7);
      if (n === 2) [53, 60, 65, 69].forEach((m, i) => pluck(m, 0.8, i * 0.12));
      if (n === 3) { pad('F', 0.6); [65, 69, 72, 77, 81].forEach((m, i) => pluck(m, 0.7, i * 0.09)); }
      if (n === 4) { pad('F', 0.8); voices([65, 69], 0.6); key(53, 0.8); }
      if (n === 5) { [41, 53, 60, 65, 69, 72, 79].forEach((m, i) => key(m, 0.75, i * 0.03)); pad('Fadd9', 1); voices([65, 69, 72, 77], 0.9); }
      padAt = clock + 4;
    }
    function tick(speed, glyph, depth) {
      if (!on() || level < 1) return;
      if (level >= 2 && clock > padAt) {
        padAt = clock + 4; padN++;
        const name = ['F', 'Dm7', 'Bb', 'Csus'][padN % 4];
        pad(name, 0.35 + 0.13 * level);
        if (level >= 4) voices(Voice.CH[name].slice(-2), 0.35 + 0.15 * (level - 4));
        if (level >= 3) Voice.CH[name].slice(1).forEach((m, i) => pluck(m + 12, 0.35, 0.5 + i * 0.33));
      }
      if (glyph && speed > 90 && clock > bellAt) { bellAt = clock + 0.42; bell(Voice.noteFor(glyph.cp, depth, 5, 12), 0.5); }
    }
    const goodbye = () => key(65, 0.6);
    return { unlock, stage, tick, tap, goodbye, get ctx() { return ctx; }, hush() { if (ctx) ctx.suspend(); } };
  })();

  /* ---------- loading, only once the visitor has stayed a while ---------- */
  function load() {
    if (loading) return loading;
    loading = (async () => {
      const w = innerWidth, h = innerHeight;
      const scale = Math.min(devicePixelRatio || 1, Math.max(1, Math.sqrt(3.2e6 / (w * h))));
      core = await Core.load({ scale });
      core.canvas.style.display = 'none';
      film = await Film.build(core);
      const real = film.story;
      const proxy = Object.create(real);
      proxy.cursorAt = t => using3D ? cur : real.cursorAt(t);
      proxy.at = (arr, t, stride, k) => using3D && arr === real.trace.att ? [body.st.att[0], body.st.att[1], body.st.attI][k] : real.at(arr, t, stride, k);
      world = await World.create(core, proxy, { samples: reduced ? 4 : 1 });
      film.setWorld(world);
      snap0 = Float32Array.from(real.sample(real.T[1] + 1.4));
      lines = FlatShow.textLines(core.model);
      body = Body.create(core.model, core.flat);
      liveStory = { body, sample: () => body.current(), T: [0, 1e9], cursorAt: () => cur };
      show = FlatShow.create(core, liveStory);
      soundtrack = Voice.render(Voice.facts(core, film, world), () => new Promise(r => setTimeout(r, 4)));
      window.__live.ready = true;
      return true;
    })().catch(e => { console.warn('the page stays asleep:', e); loading = null; window.__live.failed = String(e); return false; });
    return loading;
  }

  /* ---------- showing and hiding the living copy ---------- */
  function showCanvas() {
    core.canvas.style.display = 'block';
    for (const e of content()) e.style.opacity = '0';
    document.documentElement.classList.add('awake');
  }
  function showPage() {
    if (core) { core.canvas.style.display = 'none'; core.canvas.style.opacity = ''; core.canvas.style.transition = ''; }
    for (const e of content()) { e.style.opacity = ''; e.style.pointerEvents = ''; e.style.visibility = ''; }
    document.documentElement.classList.remove('awake');
  }
  function sleep({ rest = true, wake = Mind.THRESHOLDS[0] * 0.55 } = {}) {
    showPage();
    phase = 'page'; level = 0; using3D = false; homing = false;
    mind.state.wake = Math.min(mind.state.wake, wake);
    if (stale) { stale = false; core && core.canvas.remove(); core = film = world = body = show = null; loading = null; soundtrack = null; window.__live.ready = false; }
    if (rest) window.__live.phase = phase;
  }

  function flatLive(target, o = {}) {
    show.render(clock, core.renderer, target, {
      cursor: cur, lines, snap0: o.snap || snap0,
      boxModel: o.box === undefined ? U.smooth(liveStory.T[1] - 0.05, liveStory.T[1] + 0.4, clock) : o.box,
      settle: o.settle || 0,
      scroll: o.scroll === undefined ? scrollY : o.scroll,
      cookieHide: o.cookieHide,
    });
  }
  // a dismissed banner comes back to see who is there
  const bannerHide = () => cookieGone() && body.st.clickAt < 0 ? 124 * (1 - U.easeInOut(U.clamp((clock - liveStory.T[0] - 1.4) / 1.5))) : undefined;

  /* ---------- one frame ---------- */
  function sense(dt) {
    const dx = cur.x - px, dy = cur.y - py;
    px = cur.x; py = cur.y;
    cur.vx = cur.present ? dx / dt : 0; cur.vy = cur.present ? dy / dt : 0;
    if (Math.hypot(cur.vx, cur.vy) > 6000) { cur.vx = 0; cur.vy = 0; }
    cur.press = down ? 1 : 0;
    cur.click = clickPending; clickPending = false;
    const acceptClick = acceptPending; acceptPending = false;
    if (body && phase !== 'page') {
      const c = { ...cur, click: acceptClick };
      body.step(clock, c, phase === 'flat' ? clock - liveStory.T[0] : -1, { autoScroll: false, scroll: scrollY });
    }
    const half = innerWidth / 2, tall = innerHeight / 2;
    mind.sense({ x: cur.x / half - 1, y: cur.y / tall - 1, vx: cur.vx / half, vy: cur.vy / tall, present: cur.present, click: cur.click },
      body && phase !== 'page' ? body.features() : zero, (level ? Mind.LIVE.awakeGain : Mind.LIVE.gain) * boost);
    if (body && phase !== 'page') body.attend(mind.state, cur, scrollY);
  }

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - prev) / 1000));
    prev = now;
    if (filmClock !== null) return playFrame();
    clock += dt; idle += dt; since += dt; acc += dt;
    let n = 0;
    while (acc >= 1 / 60 && n < 3) { sense(1 / 60); acc -= 1 / 60; n++; }
    if (n === 3) acc = 0;
    const wake = mind.state.wake;
    if (!loading && wake > Mind.THRESHOLDS[0] * 0.3) load();

    let reached = 0;
    while (reached < 5 && wake >= Mind.THRESHOLDS[reached]) reached++;
    if (reduced) reached = reached >= 4 ? 4 : Math.min(reached, 1);
    const resting = idle > Mind.LIVE.sleepAfter;

    if (phase === 'page') {
      if (reached >= 1 && world && !resting) {
        if (stale) { sleep(); return; }
        phase = 'flat'; level = 1; since = 0;
        liveStory.T[0] = clock; liveStory.T[1] = 1e9;
        showCanvas();
        flatLive(null, { cookieHide: bannerHide() });
        sound.stage(1);
      }
      // nothing to do while nobody is here
      if (idle > 30 && wake < 0.02) running = false;
      window.__live.phase = phase; window.__live.wake = wake; window.__live.level = level;
      return;
    }

    if (!resting && reached > level) { level = reached; sound.stage(level); hold = 0; }
    const glyph = nearestGlyph();
    sound.tick(Math.hypot(cur.vx, cur.vy), glyph, glyph ? core.model.nodes[glyph.node].depth : 0);

    if (phase === 'flat') {
      if (resting) { phase = 'leave'; since = 0; restScroll = scrollY; sound.goodbye(); }
      else if (level >= 2 && !reduced) { phase = 'enter'; since = 0; savedScroll = scrollY; liveStory.T[1] = clock; for (const e of content()) e.style.pointerEvents = 'none'; }
      else if (level >= 4 && reduced) { phase = 'still'; since = 0; core.canvas.style.opacity = '0'; stillSince = clock; }
      flatLive(null, { cookieHide: bannerHide() });
    } else if (phase === 'enter') {
      // the box model lights, the page scrolls to where it will open, and settles
      const u = U.clamp(since / 1.5);
      flatLive(null, { scroll: U.lerp(savedScroll, world.dir.scroll0, U.easeInOut(U.clamp(u * 1.25))), settle: U.smooth(0.15, 1, u) });
      if (u >= 1) { phase = 'depth'; filmT = world.dir.K.x0; hold = 0; using3D = true; }
    } else if (phase === 'depth') {
      const [a, b] = WINDOWS[Math.max(2, level)];
      if (resting) { phase = 'return'; homing = filmT > 44; sound.goodbye(); }
      else if (filmT < a) filmT = Math.min(a, filmT + dt);
      else {
        hold += dt;
        const goal = U.lerp(a, b, 0.5 - 0.5 * Math.cos(hold * 0.21));
        filmT += U.clamp(goal - filmT, -dt * 0.6, dt * 0.6);
      }
      render3D();
    } else if (phase === 'return') {
      if (homing) {
        // from the flower it flies home the way the film does
        filmT += dt * (filmT < 53.5 ? 3 : 1);
        if (filmT >= world.dir.K.back1 - 0.02) { window.scrollTo(0, 0); sleep(); return; }
        render3D();
      } else {
        if (idle < 0.3 && filmT > world.dir.K.x1 + 0.5) { phase = 'depth'; hold = 0; }
        filmT -= dt * 2.6;
        if (filmT <= world.dir.K.x0) { phase = 'leave'; since = 0; using3D = false; restScroll = savedScroll; filmT = world.dir.K.x0; }
        else render3D();
      }
    }
    if (phase === 'leave') {
      const u = U.clamp(since / 1.1), from3D = restScroll === savedScroll && level >= 2;
      const scroll = from3D ? U.lerp(world.dir.scroll0, savedScroll, U.easeInOut(u)) : scrollY;
      const rest = new Float32Array(3);
      rest[0] = cookieGone() ? 124 : 0; rest[2] = scroll;
      flatLive(null, { scroll, settle: from3D ? 1 : U.easeInOut(u), snap: from3D ? Float32Array.of(rest[0], 0, scroll) : rest, box: 0, cookieHide: from3D ? rest[0] : undefined });
      if (u >= 1) { window.scrollTo({ top: scroll, behavior: 'instant' }); sleep(); }
    } else if (phase === 'still') {
      // reduced motion: the page only dissolves slowly into its flower, which barely turns
      const u = clock - stillSince;
      const showFlower = u > 1.2 && u < 16 && !resting;
      if (u < 1.2) { core.canvas.style.transition = 'opacity 1.2s'; flatLive(null, {}); }
      else if (u < 19 && !(resting && u > 4)) {
        core.canvas.style.transition = 'opacity 2.4s';
        core.canvas.style.opacity = showFlower ? '1' : '0';
        world.frame(49.5 + 0.04 * u, { shutter: 0 });
      } else sleep({ wake: 0.2 });
    }
    window.__live.phase = phase; window.__live.wake = wake; window.__live.level = level; window.__live.filmT = filmT;
  }

  function render3D() {
    const K = world.dir.K;
    world.render(filmT, {
      flatFrame: (t, target) => filmT > 31
        ? show.render(clock, core.renderer, target, { rest: true, cookieHide: 124, cursor: filmT >= K.back1 - 0.1 ? null : cur })
        : flatLive(target, { scroll: world.dir.scroll0, settle: 1, box: 1 }),
    });
  }

  let near = null, nearAt = 0;
  function nearestGlyph() {
    if (!core || phase !== 'flat' || !cur.present) return phase === 'depth' && core ? core.model.glyphs[Math.floor(clock * 7.3) % core.model.glyphs.length] : null;
    if (clock - nearAt < 0.1) return near;
    nearAt = clock;
    let bd = 3600; near = null;
    for (const g of core.model.glyphs) {
      const dx = g.x - cur.x, dy = g.y - (g.layer === 0 ? scrollY : 0) - cur.y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; near = g; }
    }
    return near;
  }

  /* ---------- F: the film, in real time ---------- */
  let wasHidden = false, beforeScroll = 0, starting = false;
  async function playFilm() {
    if (starting) return;
    if (filmClock !== null) return stopFilm();
    starting = true;
    const ctx = sound.unlock();
    sleep({ wake: 0 });
    if (!await load()) { starting = false; return; }
    const audio = await soundtrack;
    if (!starting) return;
    beforeScroll = scrollY; wasHidden = cookieGone();
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.documentElement.classList.add('awake', 'render');
    $('#cookie').hidden = false;
    for (const e of content()) e.style.pointerEvents = 'none';
    using3D = false; phase = 'film';
    if (ctx && ctx.state === 'running') {
      const b = ctx.createBuffer(2, audio.left.length, audio.sampleRate);
      b.copyToChannel(audio.left, 0); b.copyToChannel(audio.right, 1);
      filmSource = ctx.createBufferSource(); filmSource.buffer = b; filmSource.connect(ctx.destination);
      const t0 = ctx.currentTime + 0.08;
      filmSource.start(t0);
      filmClock = () => ctx.currentTime - t0;
    } else {
      const t0 = performance.now();
      filmClock = () => (performance.now() - t0) / 1000;
    }
    starting = false;
    wakeLoop();
  }
  function playFrame() {
    const t = filmClock();
    if (t >= 60) return stopFilm();
    film.renderAt(Math.max(0, t));
    window.__live.phase = 'film'; window.__live.filmT = t;
  }
  function stopFilm() {
    filmClock = null; starting = false;
    if (filmSource) { try { filmSource.stop(); } catch (e) {} filmSource = null; }
    document.documentElement.classList.remove('awake', 'render');
    const c = $('#cookie');
    c.style.transform = ''; c.hidden = wasHidden;
    $('#cookie-accept').classList.remove('is-hover', 'is-active');
    $('#ptr').style.display = 'none';
    sleep({ wake: 0 });
    window.scrollTo({ top: beforeScroll, behavior: 'instant' });
  }

  /* ---------- the visitor ---------- */
  function wakeLoop() {
    if (running) return;
    running = true; prev = performance.now();
    requestAnimationFrame(frame);
  }
  function stir() { idle = 0; wakeLoop(); }

  function start() {
    window.__live = { phase: 'page', level: 0, wake: 0, ready: false };
    addEventListener('pointermove', e => {
      if (!cur.present) { px = e.clientX; py = e.clientY; }
      cur.x = e.clientX; cur.y = e.clientY; cur.present = true; stir();
    }, { passive: true });
    addEventListener('pointerdown', e => {
      sound.unlock(); sound.tap();
      cur.x = e.clientX; cur.y = e.clientY; cur.present = true; down = true; clickPending = true; stir();
      const control = e.target.closest && e.target.closest('a,button,input,label');
      if (control && control.id === 'cookie-accept') acceptPending = true;
      // used as a website, it behaves as one at once
      else if (control && (phase === 'flat' || phase === 'leave')) { stale = true; sleep({ wake: Mind.THRESHOLDS[0] * 0.7 }); }
    }, true);
    addEventListener('pointerup', () => { down = false; }, true);
    addEventListener('pointercancel', () => { down = false; cur.present = false; }, true);
    document.documentElement.addEventListener('mouseleave', () => { cur.present = false; });
    addEventListener('scroll', () => { if (phase === 'page' || phase === 'flat') stir(); }, { passive: true });
    addEventListener('wheel', stir, { passive: true });
    addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (filmClock !== null || starting) stopFilm();
        else { sleep({ wake: 0 }); sound.hush(); }
        return;
      }
      const typing = e.target.closest && e.target.closest('input,textarea');
      if ((e.key === 'f' || e.key === 'F') && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); playFilm(); return; }
      stir();
    });
    addEventListener('resize', () => {
      if (!core) return;
      if (core.model.doc.vw === innerWidth && core.model.doc.vh === innerHeight) return;
      stale = true;
      if (filmClock !== null) stopFilm(); else sleep();
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { cur.present = false; running = false; if (filmClock !== null) stopFilm(); } });
  }

  return { start };
})();

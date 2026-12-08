// ---------------------------------------------------------------- boot
const Q = new URLSearchParams(location.search);
const RENDER = Q.get('render') === '1';
const canvas = document.getElementById('film');
const $ = (id) => document.getElementById(id);

async function boot(progress) {
  const film = new FilmRenderer(canvas);
  const gl = film.gl;
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  window.gpuInfo = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  buildEnvironment(film.r);
  const world = await buildWorld(film, progress);
  film.collectCasters(world.scene);
  return { film, world };
}
const nextTick = () => new Promise((r) => setTimeout(r, 0));

// ---------- ?render=1 : a deterministic frame server
function startRender() {
  $('ring').classList.add('hidden');
  const W = Number(Q.get('w') || 1080), H = Number(Q.get('h') || 1350);
  const spp = Number(Q.get('spp') || 48), ss = Number(Q.get('ss') || 1.5);
  const frameEl = $('frame');
  frameEl.style.width = W + 'px'; frameEl.style.height = H + 'px';
  window.ready = boot().then(({ film, world }) => {
    film.setSize(W, H, ss);
    window.renderAt = (t) => {
      // the far shadow map is shared between sub-frames, so every frame starts by redrawing it
      film.renderFilmFrame(world, Math.min(40, Math.max(0, t)), { spp, frame: Math.round(t * 60) });
    };
    window.renderAudio = async () => Soundtrack.render();
    window.filmInternals = { film, world, THREE, CAM_KEYS, KNIFE_KEYS };
    window.__melonH = melonHeight;
  });
}

// ---------- the live page
function startAudioWorker() {
  return new Promise((resolve) => {
    try {
      const src = `const Soundtrack = (${SoundtrackFactory.toString()})(); const a = Soundtrack.render(); const f = Soundtrack.foley(); postMessage({ a, f }, [a.left.buffer, a.right.buffer, f.left.buffer, f.right.buffer]);`;
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = (e) => { resolve(e.data); w.terminate(); };
      w.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

async function startLive() {
  const frameEl = $('frame'), ring = $('ring'), play = $('play'), bar = $('bar');
  const LEVELS = [0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.15];
  const S = { mode: 'loading', paused: false, level: 5, ceiling: LEVELS.length - 1, t: 0, frame: 0, ema: 16.7, since: 0, startAt: 0, last: 0, outW: 0, outH: 0, idle: 0 };
  let film = null, world = null, explorer = null;
  let actx = null, track = null, foleyBuf = null, source = null, sound = null;

  const layout = () => {
    const w = Math.floor(Math.min(innerWidth, innerHeight * 0.8)), h = Math.round(w * 1.25);
    frameEl.style.width = w + 'px'; frameEl.style.height = h + 'px';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const outW = Math.max(240, Math.min(1080, Math.round(w * dpr)));
    S.outW = outW; S.outH = Math.round(outW * 1.25);
    if (film) { film.setSize(S.outW, S.outH, LEVELS[S.level]); film._forceWide = true; if (S.mode === 'ready') poster(); else if (S.paused) still(); }
  };
  layout();
  addEventListener('resize', layout);
  const audioReady = startAudioWorker().then((r) => { sound = r; });

  // a beautiful first frame, accumulated at film quality
  const poster = () => { film.renderFilmFrame(world, 0, { spp: 20, frame: 0 }); };
  const still = () => { film._forceWide = true; film.renderLiveFrame(world, S.mode === 'explore' ? explorer.clock : S.t, S.frame); };

  const marks = window.__boot = [];
  const mark = (name) => marks.push(`${name} ${Math.round(performance.now())}`);
  mark('start');
  const built = await boot(() => {});
  film = built.film; world = built.world;
  mark('built');
  film.setSize(216, 270, 1);
  try { await film.precompile(world.scene); } catch (e) { console.warn('precompile skipped', e); }
  mark('compiled');
  // draw each kind of view once, tiny, so nothing is left to prepare during the film
  for (const t of [0, 3, 6.5, 8.2, 10.2, 12.6, 14.4, 15.6, 17.4, 19, 21.5, 23.4, 24.3, 26.5, 28.5, 31.5, 33.5, 35.2, 37.55, 38.2]) {
    film._forceWide = true;
    film.renderLiveFrame(world, t, 0);
    await nextTick();
  }
  mark('warmed');
  film.setSize(S.outW, S.outH, LEVELS[S.level]);
  poster();
  mark('poster');
  await audioReady;
  mark('sound');
  explorer = new Explorer(world, film, () => {
    if (!actx || !foleyBuf) return;
    const s = actx.createBufferSource(); s.buffer = foleyBuf; s.connect(actx.destination); s.start();
  });
  ring.classList.add('hidden');
  play.classList.remove('hidden');
  S.mode = 'ready';

  const toBuffer = (a) => { const b = actx.createBuffer(2, a.left.length, a.sampleRate); b.copyToChannel(a.left, 0); b.copyToChannel(a.right, 1); return b; };
  const ensureAudio = () => {
    if (actx) return;
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 });
      if (!sound) sound = { a: Soundtrack.render(), f: Soundtrack.foley() };
      track = toBuffer(sound.a); foleyBuf = toBuffer(sound.f);
    } catch { actx = null; }
  };
  const stopSound = () => { if (source) { try { source.stop(); } catch { /* already stopped */ } source = null; } };
  const setPaused = (p) => {
    S.paused = p;
    $('iPause').classList.toggle('hidden', p); $('iPlay').classList.toggle('hidden', !p);
    if (actx) { if (p) actx.suspend(); else actx.resume(); }
  };
  const clockNow = () => (actx ? actx.currentTime : performance.now() / 1000);
  const playFilm = () => {
    ensureAudio();
    stopSound();
    if (S.mode === 'explore') explorer.reset();
    world.explore = null;
    film.collectCasters(world.scene);
    setPaused(false);
    if (actx) { actx.resume(); source = actx.createBufferSource(); source.buffer = track; source.connect(actx.destination); }
    S.startAt = clockNow() + 0.08;
    if (source) source.start(S.startAt);
    S.mode = 'film'; S.t = 0; film._forceWide = true;
    play.classList.add('hidden'); bar.classList.remove('hidden'); S.idle = performance.now();
  };
  const goExplore = (fromEnd = false) => {
    if (S.mode === 'explore') return;
    ensureAudio();
    if (!fromEnd) stopSound();
    const from = world.rig.eval(fromEnd ? 40 : S.t);
    setPaused(false);
    explorer.enter(from);
    explorer.clock = 41;
    if (fromEnd || S.mode === 'ready') explorer.overview();
    world.explore = explorer;
    S.mode = 'explore'; film._forceWide = true;
    play.classList.add('hidden'); bar.classList.remove('hidden'); S.idle = performance.now();
  };

  play.addEventListener('click', playFilm);
  $('bReplay').addEventListener('click', playFilm);
  $('bExplore').addEventListener('click', () => goExplore());
  $('bPause').addEventListener('click', () => setPaused(!S.paused));
  addEventListener('keydown', (e) => {
    if (S.mode === 'loading') return;
    if (e.code === 'Space') { e.preventDefault(); if (S.mode === 'ready') playFilm(); else setPaused(!S.paused); }
    else if (e.code === 'KeyT') playFilm();
    else if (e.code === 'KeyE') goExplore();
    S.idle = performance.now();
  });

  // pointer: orbit, pinch, click
  const ptrs = new Map();
  let moved = 0, pinch = 0;
  const ndc = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 1) moved = 0; pinch = 0; });
  canvas.addEventListener('pointermove', (e) => {
    S.idle = performance.now();
    if (S.mode === 'explore' && !ptrs.size) canvas.style.cursor = explorer.wholeFruitAt(...ndc(e)) ? 'pointer' : 'grab';
    const p = ptrs.get(e.pointerId);
    if (!p || S.mode !== 'explore') return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    moved += Math.abs(dx) + Math.abs(dy);
    if (ptrs.size === 1) explorer.drag(dx, dy);
    else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) explorer.zoom(pinch / d, ...ndc({ clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 }));
      pinch = d;
    }
  });
  const up = (e) => {
    const had = ptrs.delete(e.pointerId);
    pinch = 0;
    if (had && S.mode === 'explore' && !ptrs.size && moved < 6 && e.type === 'pointerup') explorer.click(...ndc(e));
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (S.mode === 'film') goExplore();
    if (S.mode !== 'explore') return;
    explorer.zoom(Math.exp(clamp(e.deltaY, -240, 240) * 0.0016), ...ndc(e));
  }, { passive: false });

  // keep the frame rate above 40: trade resolution, never frames
  const adapt = (dt) => {
    S.ema += (dt * 1000 - S.ema) * 0.08;
    S.since += dt;
    if (S.since < 1.6) return;
    let next = S.level;
    if (S.ema > 22.5 && S.level > 0) { next = S.level - 1; S.ceiling = next; }
    else if (S.ema < 17.6 && S.level < S.ceiling && S.since > 4) next = S.level + 1;
    else return;
    S.level = next; S.since = 0; S.ema = 16.7;
    film.setSize(S.outW, S.outH, LEVELS[next]); film._forceWide = true;
  };

  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - (S.last || now)) / 1000);
    S.last = now;
    bar.classList.toggle('faded', S.mode !== 'ready' && !S.paused && now - S.idle > 2600);
    if (S.mode === 'film') {
      if (S.paused) return;
      S.t = clamp(clockNow() - S.startAt, 0, 40);
      S.frame++;
      film.renderLiveFrame(world, S.t, S.frame);
      adapt(dt);
      if (S.t >= 40) goExplore(true);
    } else if (S.mode === 'explore') {
      explorer.tick(dt, S.paused);
      S.frame++;
      film.renderLiveFrame(world, explorer.clock, S.frame);
      adapt(dt);
    }
  };
  requestAnimationFrame(loop);
  window.__live = { S, film, world, explorer, playFilm, goExplore, LEVELS };
}

if (RENDER) startRender();
else window.ready = startLive();

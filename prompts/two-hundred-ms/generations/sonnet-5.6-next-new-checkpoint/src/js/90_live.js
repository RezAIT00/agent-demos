// ------------------------------------------------------------------ the live page: play once, then explore
// internal render scale per shot, chosen so each holds a comfortable frame rate at 1920x1080 output
const LIVE_SCALE = { thumb: 0.65, city: 0.9, coast: 0.85, seabed: 0.7 };
// Loading order. The page waits for the shaders of the first 18 s of the film, and nothing else is
// started until they are done (slow compiles delay one another). The rest follow in film order while
// the film plays.
const FIRST_SCENES = ['thumb', 'stack', 'board', 'die', 'city'];
const STAGE_TIMES = [1.2, 10.3, 16.2, 19.0, 28.4, 36.2, 42.7, 47.9, 52.9];
const HOP_SHORT = {
  touch: 'Touch', app: 'App', ul: '5G up', air1: 'Air', backhaul: 'Backhaul', toshore: 'To shore', termEs: 'Terminal', sea: 'Atlantic',
  termUs: 'Terminal', inland: 'Inland', lb: 'Balancer', api: 'Server', db: 'Database', fan: 'Fan-out', toNy: 'To NY', nyCore: 'NY core',
  drx: 'DRX wait', dl: '5G down', air2: 'Air', rx: 'Phone', scan: 'Screen',
};

function makeScaler(engine) {
  const sets = new Map([[`${engine.w}x${engine.h}`, engine.targets]]);
  return (s) => {
    const w = Math.round((engine.W * s) / 2) * 2, h = Math.round((engine.H * s) / 2) * 2;
    if (engine.w === w && engine.h === h) return;
    const key = `${w}x${h}`;
    if (!sets.has(key)) { engine.targets = {}; engine.allocate(w, h); sets.set(key, engine.targets); }
    engine.targets = sets.get(key); engine.w = w; engine.h = h;
  };
}

async function setupLive() {
  const canvas = document.getElementById('view');
  canvas.width = 1920; canvas.height = 1080;
  const ui = (id) => document.getElementById(id);
  const loading = ui('loading'), bar = loading.firstElementChild, play = ui('play'), explore = ui('explore'), card = ui('card');
  const t0 = performance.now();
  const engine = new Engine(canvas, { width: 1920, height: 1080, ss: 1, live: true });
  window.__engine = engine;
  window.__shots = () => SHOTS.map((s) => ({ name: s.name, t0: s.t0, t1: s.t1 }));
  const useScale = makeScaler(engine);

  // ---- load: shaders in parallel, the soundtrack in a worker
  canvas.style.visibility = 'hidden';
  let shaderP = 0, audioDone = 0;
  const progress = () => { bar.style.width = `${Math.round((shaderP * 0.8 + audioDone * 0.2) * 100)}%`; };
  const audioJob = renderAudio().then((a) => { audioDone = 1; progress(); return a; }).catch((e) => { console.warn('audio failed', e); audioDone = 1; progress(); return null; });
  if (document.fonts && document.fonts.ready) await document.fonts.ready;

  const compiled = new Set();
  const warm = engine.rt(192, 108);
  const midOf = (s) => (s.t0 + Math.min(s.t1, 60)) / 2;
  window.__compiledAt = {};
  const stamp = (name) => { window.__compiledAt[name] = +((performance.now() - t0) / 1000).toFixed(1); };
  // a later scene is drawn once, small and off screen, as soon as it is compiled
  const arrived = (p, name) => {
    for (const s of SHOTS) if (s.scene === name) engine.renderLayer(director(midOf(s)).a, warm, [0, 0]);
    compiled.add(name);
    stamp(name);
  };
  const first = engine.compileAll(FIRST_SCENES, (p, name) => { stamp(name); shaderP = p * 0.85; progress(); });
  await Promise.all([first, engine.compileExtras()]);
  const inFilmOrder = [...new Set([...SHOTS.map((s) => s.scene), ...Object.keys(SCENES)])];
  // Two at a time, in the order the film needs them. Started all at once they crawl, and the one needed
  // first can easily be the last to finish.
  const queue = inFilmOrder.filter((n) => SCENES[n] && !FIRST_SCENES.includes(n));
  for (const n of queue) engine.initScene(n);
  engine.compileExtras();                                    // their overlays, quietly
  const worker = async () => { while (queue.length) await engine.compileAll([queue.shift()], arrived); };
  const later = Promise.all([worker(), worker()]);
  later.then(() => { window.__allCompiled = ((performance.now() - t0) / 1000); });
  for (const n of FIRST_SCENES) compiled.add(n);
  for (const n of Object.keys(SCENES)) {
    for (const u of Object.values(SCENES[n].material.uniforms)) if (u.value && u.value.isDataTexture) engine.renderer.initTexture(u.value);
  }
  // draw each early shot once at its playing size, so nothing is left to do on first sight
  const early = SHOTS.filter((s) => FIRST_SCENES.includes(s.scene) && s.t0 < 33);
  for (let i = 0; i < early.length; i++) {
    useScale(LIVE_SCALE[early[i].name] ?? 1);
    engine.renderFrame(midOf(early[i]), { samples: 1 });
    shaderP = 0.85 + (0.15 * (i + 1)) / early.length; progress();
    await new Promise((ok) => setTimeout(ok, 0));
  }
  useScale(1);
  const audio = await audioJob;
  window.__loadSeconds = (performance.now() - t0) / 1000;
  console.log(`ready in ${window.__loadSeconds.toFixed(1)} s`);
  loading.hidden = true;
  play.hidden = false;
  play.focus();
  // true when the frame at `time` needs a shader that is still compiling
  const missing = (time) => {
    const st = director(time);
    return !compiled.has(st.a.scene) || Boolean(st.b && !compiled.has(st.b.scene));
  };

  // ---- state
  let ctx = null, buffer = null, source = null;
  let t = 0, playing = false, started = false, exploring = false, clockStart = 0;
  let view = { yaw: 0, pitch: 0, zoom: 1 }, dirty = true, refineAt = 0;
  let governor = 1, slow = [], last = 0;
  let heldAt = null;

  const makeBuffer = () => {
    if (!audio || buffer) return;
    ctx = ctx || new AudioContext({ sampleRate: audio.sampleRate });
    buffer = ctx.createBuffer(2, audio.left.length, audio.sampleRate);
    buffer.copyToChannel(audio.left, 0); buffer.copyToChannel(audio.right, 1);
  };
  const stopSound = () => { if (source) { source.onended = null; try { source.stop(); } catch { /* already stopped */ } source = null; } };
  const clock = () => (ctx && ctx.state === 'running' ? ctx.currentTime : performance.now() / 1000);
  const startPlayback = (from) => {
    makeBuffer();
    stopSound();
    t = clamp(from, 0, 59.999);
    if (ctx) {
      ctx.resume();
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0, t);
    }
    clockStart = clock() - t;
    playing = true;
    heldAt = null;
    loading.hidden = true;
    slow = []; last = 0;
  };
  const pause = () => { playing = false; heldAt = null; loading.hidden = true; stopSound(); dirty = true; refineAt = performance.now() + 250; };
  const resetView = () => { view = { yaw: 0, pitch: 0, zoom: 1 }; };
  const viewActive = () => view.yaw || view.pitch || view.zoom !== 1;

  const setExplore = (on) => {
    exploring = on;
    explore.hidden = !on;
    card.hidden = true;
    if (!on) resetView();
    dirty = true;
  };
  const seek = (time, keepPlaying = false) => {
    resetView();
    if (playing && keepPlaying) startPlayback(time);
    else { pause(); t = clamp(time, 0, 59.999); }
    dirty = true; refineAt = performance.now() + 250;
  };

  // ---- the hop bar
  const hopsEl = ui('hops');
  const chips = HOPS.map((h, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'hop';
    const ms = h.ms < 0.01 ? h.ms.toFixed(3) : h.ms < 1 ? h.ms.toFixed(2) : h.ms.toFixed(h.ms % 1 ? 2 : 0);
    b.innerHTML = `<b>${ms} ms</b><span>${HOP_SHORT[h.id]}</span>`;
    b.title = h.name;
    b.addEventListener('click', () => {
      const from = i ? HOPS[i - 1].film : T.tap;
      seek(Math.max(from, h.film - 0.6));
      showCard(h);
    });
    hopsEl.appendChild(b);
    return b;
  });
  const showCard = (h) => {
    const [text, url] = h.src;
    card.innerHTML = '';
    const el = (tag, content, cls) => { const e = document.createElement(tag); e.textContent = content; if (cls) e.className = cls; card.appendChild(e); return e; };
    el('h3', h.name);
    el('div', `${h.ms.toFixed(3)} ms${h.km ? ` · ${h.km.toLocaleString('en-US')} km` : ''} · from ${h.start.toFixed(3)} to ${h.end.toFixed(3)} ms`, 'ms');
    el('p', `Source: ${text}`);
    if (url) { const p = el('p', ''); const a = document.createElement('a'); a.href = url; a.textContent = url; a.target = '_blank'; a.rel = 'noreferrer'; p.appendChild(a); }
    card.hidden = false;
  };
  const ticks = ui('ticks');
  for (const h of HOPS) { const i = document.createElement('i'); i.style.left = `${(h.film / 60) * 100}%`; ticks.appendChild(i); }
  const fill = ui('fill'), head = ui('head'), scrub = ui('scrub');
  let shownHop = -2;
  const updateBar = () => {
    fill.style.width = head.style.left = `${(t / 60) * 100}%`;
    scrub.setAttribute('aria-valuenow', t.toFixed(1));
    const ms = eventAt(t);
    const idx = HOPS.findIndex((h) => ms < h.end - 1e-6);
    if (idx !== shownHop) {
      shownHop = idx;
      chips.forEach((c, i) => { c.classList.toggle('done', idx < 0 || i < idx); c.classList.toggle('now', i === idx && ms > 0); });
    }
  };
  let scrubbing = false;
  const scrubTo = (e) => { const r = scrub.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * 60); card.hidden = true; };
  scrub.addEventListener('pointerdown', (e) => { scrubbing = true; scrub.setPointerCapture(e.pointerId); scrubTo(e); });
  scrub.addEventListener('pointermove', (e) => { if (scrubbing) scrubTo(e); });
  scrub.addEventListener('pointerup', () => { scrubbing = false; });

  // ---- orbit and zoom
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!exploring) return;
    if (playing) pause();
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    view.yaw -= (e.clientX - drag.x) * 0.0045;
    view.pitch = clamp(view.pitch + (e.clientY - drag.y) * 0.0035, -1.2, 1.2);
    drag = { x: e.clientX, y: e.clientY };
    dirty = true; refineAt = performance.now() + 300;
  });
  const endDrag = () => { drag = null; canvas.style.cursor = ''; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('wheel', (e) => {
    if (!exploring) return;
    e.preventDefault();
    if (playing) pause();
    view.zoom = clamp(view.zoom * Math.exp(e.deltaY * 0.0011), 0.35, 3.2);
    dirty = true; refineAt = performance.now() + 300;
  }, { passive: false });

  // ---- keys
  const replay = () => { setExplore(false); startPlayback(0); started = true; };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!started) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); begin(); } return; }
    const k = e.key.toLowerCase();
    if (k === ' ') {
      e.preventDefault();
      if (playing) pause();
      else { resetView(); card.hidden = true; startPlayback(t >= 59.9 ? 0 : t); }
    } else if (k === 'e') {
      if (!exploring) { pause(); setExplore(true); }
      else { setExplore(false); if (!playing && t < 59.9) startPlayback(t); }
    } else if (k === 't') replay();
    else if (k >= '1' && k <= '9') { if (!exploring) { pause(); setExplore(true); } seek(STAGE_TIMES[+k - 1]); card.hidden = true; }
    else if (k === 'arrowleft' || k === 'arrowright') { e.preventDefault(); seek(t + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 0.1 : 1), true); }
    else if (k === 'escape') card.hidden = true;
  });
  const begin = () => {
    if (started) return;
    started = true;
    play.hidden = true;
    canvas.style.visibility = 'visible';
    startPlayback(0);
  };
  play.addEventListener('click', begin);

  // ---- loop
  const draw = (still) => {
    const v = viewActive() ? view : null;
    const shot = SHOTS[shotIndex(t)];
    if (still) {
      // a finished frame: full resolution, several sub-samples, drawn in tiles
      useScale(1);
      engine.live = false;
      engine.renderFrame(t, { samples: 8, shutter: 0, view: v });
      engine.live = true;
    } else {
      useScale(Math.min(1, Math.max(0.4, Math.round((LIVE_SCALE[shot.name] ?? 1) * governor * 20) / 20)));
      engine.renderFrame(t, { samples: 1, view: v });
    }
    if (exploring) updateBar();
  };
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (!started) return;
    if (heldAt !== null) {
      if (!missing(heldAt)) startPlayback(heldAt);
      return;
    }
    if (playing) {
      t = clock() - clockStart;
      if (t < 60 && missing(t)) {
        // a slow machine caught up with the compiler: hold picture and sound together
        const at = t;
        playing = false; stopSound(); heldAt = at; loading.hidden = false; bar.style.width = '90%';
        return;
      }
      if (t >= 60) {
        t = 59.999;
        playing = false;
        stopSound();
        setExplore(true);
        refineAt = now + 100; dirty = true;
        return;
      }
      draw(false);
      // keep the frame rate: ease the internal resolution down if frames run long
      if (last) {
        slow.push(now - last);
        if (slow.length >= 30) {
          const sorted = slow.slice().sort((a, b) => a - b), typical = sorted[20];
          if (typical > 24 && governor > 0.6) governor *= 0.9;
          else if (typical < 17.5 && governor < 1.15) governor *= 1.04;
          slow = [];
        }
      }
      last = now;
      return;
    }
    if (missing(t)) return;
    if (dirty) { dirty = false; draw(false); return; }
    if (refineAt && now > refineAt && !drag && !scrubbing) { refineAt = 0; draw(true); }
  };
  requestAnimationFrame(frame);
  window.__live = { seek, setExplore, startPlayback, begin, get t() { return t; }, get playing() { return playing; } };
}

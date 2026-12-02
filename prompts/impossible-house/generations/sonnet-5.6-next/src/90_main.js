// ---------------------------------------------------------------- main: renderAt, renderAudio, live tour
// renderAt supersamples 3x3 with MSAA off: blending into a multisampled half-float buffer was not
// bit-repeatable on the build machine (a few pixels of the water were off by 1/255), and a re-rendered
// frame should be identical. The live view keeps MSAA. This does not remove every difference: now and
// then up to a few hundred bytes still come back off by 1/255 although the GPU state at every draw is
// the same, so the variation is in the GPU or its driver (measured; see NOTES.md).
window.FILM = { ss: 3, samples: 0 };
const canvas = document.createElement('canvas');
document.body.prepend(canvas);

(async () => {
  const el = (id) => document.getElementById(id);
  const progress = (msg, f) => { el('loadmsg').textContent = msg; document.querySelector('#bar i').style.width = `${Math.round(f * 100)}%`; };
  const engine = new Engine(canvas);
  window.engine = engine;
  let sizeKey = '';
  const ensureSize = (w, h, ss, samples) => {
    const key = [w, h, ss, samples].join(',');
    if (key !== sizeKey) { engine.resize(w, h, ss, samples); sizeKey = key; }
  };
  ensureSize(Math.max(320, innerWidth), Math.max(180, innerHeight), 1, 4);
  await engine.build((m, f) => progress(m, f * 0.8));
  const path = new CameraPath(engine.cells);
  const walker = new Walker(engine, path);
  const audio = new LiveAudio(path);
  window.camPath = path; window.walker = walker; window.liveAudio = audio;
  // Warm up: show every room to the GPU twice, so every shader is compiled and used before the first
  // frame is asked for and the live tour does not hitch on a first sight.
  progress('Opening the shutters', 0.8);
  for (let pass = 0; pass < 2; pass++) {
    for (const t of [0.4, 5.6, 6.6, 9.9, 12.0, 15.2, 17.8, 20.9, 23.6, 26.2, 29.9, 32.66, 34.5, 35.5, 37.6, 38.6, 39.7]) {
      engine.frame(path.state(t));
      engine.r.getContext().finish();
      await yieldFrame();
    }
    await new Promise((res) => setTimeout(res, 250));
  }

  let external = false;                      // true while a capture script is driving renderAt
  window.renderAt = (t) => {
    external = true;
    if (walker.active) walker.stop();
    ensureSize(Math.max(320, innerWidth), Math.max(180, innerHeight), window.FILM.ss, window.FILM.samples);
    const st = path.state(wrapTime(t));
    engine.frame(st);
    return { tau: st.tau, visit: st.visit, cell: st.cell.name, ...engine.portals.stats };
  };
  // The whole soundtrack as 48 kHz stereo float PCM. {fresh:true} synthesises it again from nothing.
  window.renderAudio = async (opts = {}) => {
    const full = !opts.solo && !opts.fresh;
    const r = full && audio.rendered ? audio.rendered : await renderSoundtrack(path, opts);
    const channels = r.channels.map((c) => c.slice());
    return { sampleRate: r.sampleRate, length: r.length, channels, left: channels[0], right: channels[1], info: r.info };
  };
  window.__ready = true;

  await audio.prepare((m, f) => progress(m, 0.8 + 0.2 * f));
  window.__audioReady = true;
  el('load').style.opacity = 0;
  setTimeout(() => { el('load').style.display = 'none'; }, 700);
  el('hint').style.display = ''; el('keys').style.display = '';
  setTimeout(() => { el('keys').style.opacity = 0.0; }, 14000);

  // ---- live ------------------------------------------------------------------------
  let tau = 0, paused = false, last = performance.now(), lookYaw = 0, lookPitch = 0, dragging = null, restartTimer = 0;
  let scale = 1, slow = 0, fast = 0, current = path.state(0);
  const wake = () => {
    external = false;
    if (audio.init()) {
      audio.ctx.resume();
      if (!paused) audio.start(tau);
      el('hint').style.opacity = 0;
      setTimeout(() => { el('hint').style.display = 'none'; }, 900);
    }
  };
  const scrub = (dt) => {
    tau = wrapTime(tau + dt);
    if (walker.active) walker.stop(), audio.setWalking(false, tau), (canvas.style.cursor = '');
    if (audio.ctx) {
      audio.stopSources();
      clearTimeout(restartTimer);
      if (!paused) restartTimer = setTimeout(() => audio.start(tau), 140);
    }
  };
  canvas.addEventListener('pointerdown', (e) => { wake(); dragging = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragging.x, dy = e.clientY - dragging.y;
    dragging = { x: e.clientX, y: e.clientY };
    if (walker.active) walker.look(dx, dy);
    else { lookYaw = clamp(lookYaw + dx * 0.0038, -3.1, 3.1); lookPitch = clamp(lookPitch + dy * 0.0032, -1.1, 1.1); }
  });
  const release = () => { dragging = null; };
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); external = false; scrub(clamp(e.deltaY, -200, 200) * 0.0032); }, { passive: false });
  const WALK_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
  addEventListener('keydown', (e) => {
    wake();
    if (e.code === 'Space') {
      e.preventDefault();
      if (e.repeat) return;
      paused = !paused;
      if (audio.ctx) { if (paused) audio.stopSources(); else audio.start(tau); }
    } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { e.preventDefault(); scrub((e.code === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 2 : 0.4)); }
    else if (e.code === 'KeyM') audio.setMuted(!audio.muted);
    else if (e.code === 'KeyR') { if (walker.active) { walker.stop(); audio.setWalking(false, tau); } lookYaw = lookPitch = 0; }
    else if (WALK_KEYS.includes(e.code) && !walker.active) {
      walker.startFrom(current);
      lookYaw = lookPitch = 0;
      audio.setWalking(true, tau);
    }
    walker.keys.add(e.code);
  });
  addEventListener('keyup', (e) => walker.keys.delete(e.code));
  addEventListener('blur', () => walker.keys.clear());

  const liveSize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    let w = innerWidth * dpr, h = innerHeight * dpr;
    const cap = Math.min(1, 1920 / w, 1200 / h) * scale;
    ensureSize(Math.max(320, Math.round(w * cap)), Math.max(180, Math.round(h * cap)), 1, 4);
  };
  const tick = (now) => {
    requestAnimationFrame(tick);
    const dt = clamp((now - last) / 1000, 0, 0.06), raw = now - last;      // the first frame can be "early"
    last = now;
    if (external) return;
    // trade resolution for smoothness if the machine is struggling
    if (raw > 30) { slow++; fast = 0; } else if (raw < 18) { fast++; slow = 0; }
    if (slow > 40 && scale > 0.55) { scale -= 0.12; slow = 0; }
    if (fast > 400 && scale < 1) { scale = Math.min(1, scale + 0.12); fast = 0; }
    liveSize();
    if (!paused) tau = audio.playing ? audio.time() : (tau + dt) % DUR;
    let st;
    if (walker.active) {
      walker.update(dt);
      st = walker.state(wrapTime(tau));
      audio.place(walker, st, tau);
    } else {
      st = path.state(wrapTime(tau));
      if (!dragging && !paused) { const k = Math.exp(-dt / 2.6); lookYaw *= k; lookPitch *= k; }
      if (lookYaw || lookPitch) {
        const up = V3(0, 1, 0).applyQuaternion(st.quat);
        st.quat = new THREE.Quaternion().setFromAxisAngle(up, lookYaw).multiply(st.quat).multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), lookPitch));
      }
    }
    current = st;
    engine.frame(st);
  };
  requestAnimationFrame(tick);
  window.__live = { get tau() { return tau; }, set tau(v) { tau = v; }, get paused() { return paused; }, set paused(v) { paused = v; } };
})().catch((e) => {
  console.error(e.message + '\n' + e.stack);
  window.__error = e.message;
  document.getElementById('loadmsg').textContent = 'This house needs WebGL 2 with float render targets. ' + e.message;
});

/* ============ LUNARIUM app: theme wave, cursor, magnetics, capture hooks ============ */
(function () {
  const root = document.documentElement;
  const waveEl = document.getElementById('wave');
  const toggleBtn = document.getElementById('toggle');
  const cursorEl = document.getElementById('cursor');
  const dial = window.__dial;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  let theme = 'light';
  let wave = { on: false, p: 0, dur: 1.05, t0: 0, maxR: 1, flipped: true, frozen: false };
  let cur = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2, snap: false };

  function waveOrigin() {
    const r = toggleBtn.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }
  function maxRadius(x, y) {
    return Math.max(
      Math.hypot(x, y), Math.hypot(innerWidth - x, y),
      Math.hypot(x, innerHeight - y), Math.hypot(innerWidth - x, innerHeight - y)) + 240;
  }
  function applyWaveRadius() {
    waveEl.style.setProperty('--r', (wave.maxR * wave.p).toFixed(1) + 'px');
  }
  function flipTheme() {
    theme = theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = theme;
    toggleBtn.setAttribute('aria-pressed', String(theme === 'dark'));
    dial.setTarget(theme === 'dark' ? 1 : 0);
    dial.pulse();
    wave.flipped = true;
  }
  function stepWave(ts) {
    if (!wave.on || wave.frozen) return;
    const p = clamp((ts / 1000 - wave.t0) / wave.dur, 0, 1);
    wave.p = easeInOutCubic(p);
    applyWaveRadius();
    if (!wave.flipped && wave.p >= 0.42 && theme !== wave.wantTheme) flipTheme();
    if (p >= 1) { wave.on = false; waveEl.classList.remove('on'); }
  }

  function prepareWave() {
    const r = toggleBtn.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    waveEl.style.setProperty('--wx', x + 'px');
    waveEl.style.setProperty('--wy', y + 'px');
    const toDark = theme === 'light';
    waveEl.style.setProperty('--ring', toDark ? 'rgba(227,178,92,.5)' : 'rgba(240,232,214,.5)');
    waveEl.style.setProperty('--edge', toDark ? '#FFE9B8' : '#FFFDF4');
    waveEl.style.setProperty('--wash', toDark ? 'rgba(20,17,12,.16)' : 'rgba(255,250,238,.20)');
    wave.wantTheme = toDark ? 'dark' : 'light';
    wave.maxR = maxRadius(x, y);
  }
  function startWave() {
    prepareWave();
    wave.on = true; wave.frozen = false; wave.flipped = false; wave.p = 0;
    wave.t0 = performance.now() / 1000;
    waveEl.classList.add('on');
    applyWaveRadius();
  }

  function toggle() {
    if (wave.on && !wave.frozen) return; // one wave at a time
    startWave();
  }

  toggleBtn.addEventListener('click', toggle);
  addEventListener('keydown', (e) => {
    if ((e.key === 't' || e.key === 'T') && !e.metaKey && !e.ctrlKey && !e.altKey) toggle();
  });

  /* ---- custom cursor ---- */
  addEventListener('pointermove', (e) => {
    cur.tx = e.clientX; cur.ty = e.clientY;
    // dial parallax + orb hover
    const c = document.getElementById('dial');
    const r = c.getBoundingClientRect();
    const nx = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2));
    const ny = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2));
    dial.pointer(clamp(nx, -1.4, 1.4), clamp(ny, -1.4, 1.4));
    const orbR = Math.min(r.width, r.height) * 0.44 * 0.30;
    dial.hoverOrb(Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < orbR);
  });
  addEventListener('pointerdown', () => cursorEl.classList.add('down'));
  addEventListener('pointerup', () => cursorEl.classList.remove('down'));
  document.querySelectorAll('a, button').forEach((el) => {
    el.addEventListener('pointerenter', () => cursorEl.classList.add('link'));
    el.addEventListener('pointerleave', () => cursorEl.classList.remove('link'));
  });

  /* ---- dial interaction: flick to spin ---- */
  const stage = document.getElementById('stage');
  stage.addEventListener('pointerdown', (e) => {
    const r = stage.getBoundingClientRect();
    dial.spin(e.clientX < r.left + r.width / 2 ? 2.4 : -2.4);
    dial.pulse();
  });

  /* ---- magnetic buttons ---- */
  document.querySelectorAll('.btn').forEach((btn) => {
    btn.addEventListener('pointermove', (e) => {
      const r = btn.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      btn.style.transform = `translate(${clamp(dx * 0.18, -12, 12)}px, ${clamp(dy * 0.3, -8, 8)}px)`;
    });
    btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
  });

  /* ---- cursor follow loop ---- */
  function cursorFrame() {
    const k = cur.snap ? 1 : 0.22;
    cur.x += (cur.tx - cur.x) * k; cur.y += (cur.ty - cur.y) * k;
    cursorEl.style.transform = `translate(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px)`;
    stepWave(performance.now());
    requestAnimationFrame(cursorFrame);
  }
  requestAnimationFrame(cursorFrame);

  /* ---- capture / automation hooks ---- */
  const api = {
    ready: false, fontsReady: false,
    setTheme(name) {
      theme = name === 'dark' ? 'dark' : 'light';
      root.dataset.theme = theme;
      toggleBtn.setAttribute('aria-pressed', String(theme === 'dark'));
      dial.snapT(theme === 'dark' ? 1 : 0);
    },
    wave(p) {
      if (p === null) { wave.frozen = false; wave.t0 = performance.now() / 1000 - wave.p * wave.dur; return; }
      prepareWave();
      wave.frozen = true; wave.p = p; applyWaveRadius();
      if (p >= 0.42 && theme !== wave.wantTheme) flipTheme();
      waveEl.classList.add('on');
    },
    waveEnd() { wave.on = false; waveEl.classList.remove('on'); },
    cursor(x, y, snap = true) { cur.tx = cur.x = x; cur.ty = cur.y = y; cur.snap = snap; },
    cursorEase(on) { cur.snap = !on; },
    state() { return { theme, T: dial.getT(), waveP: wave.p, waveOn: wave.on }; },
    toggle,
  };
  window.__lunarium = api;

  document.fonts.ready.then(() => { api.fontsReady = true; });
  setTimeout(() => { api.ready = true; }, 400);
})();
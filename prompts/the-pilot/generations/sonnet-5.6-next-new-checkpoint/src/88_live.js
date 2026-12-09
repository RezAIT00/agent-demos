// ---------------------------------------------------------------------------
// the live page: one play icon, the film in real time with sound, then explore.
// drag: orbit   wheel: zoom through all five tiers   click a mech: sit behind it
// G: raise a hand   T: replay   Space: pause   E: explore
// ---------------------------------------------------------------------------
function startLive() {
  const frameEl = document.getElementById('frame');
  const play = document.getElementById('play');
  const bar = document.getElementById('bar');
  const S = {
    mode: 'loading', paused: false, filmT: 0, clock: 0, anim: 0,
    logd: Math.log(3.0), logdGoal: Math.log(3.0), yaw: 0, pitch: 0, vyaw: 0, vpitch: 0,
    seat: -1, lookYaw: 0, lookPitch: 0, gStart: null, ss: 0.75, frame: 0, fps: 0,
  };
  window.__live = S;

  // ------------------------------------------------------------ sound
  let sound = null, actx = null, node = null, nodeStart = 0;
  const soundReady = new Promise((resolve) => {
    const fallback = () => setTimeout(() => resolve(renderSoundtrack()), 30);
    try {
      const src = renderSoundtrack.toString() + '\nonmessage = () => { const a = renderSoundtrack(); postMessage(a, [a.left.buffer, a.right.buffer]); };';
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = (e) => { S.worker = true; resolve(e.data); w.terminate(); };
      w.onerror = fallback;
      w.postMessage(0);
    } catch { fallback(); }
  });
  function startSound(offset) {
    if (!sound) return;
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: sound.sampleRate });
    if (node) { try { node.stop(); } catch { /* already stopped */ } }
    const buf = actx.createBuffer(2, sound.left.length, sound.sampleRate);
    buf.copyToChannel(sound.left, 0); buf.copyToChannel(sound.right, 1);
    node = actx.createBufferSource();
    node.buffer = buf; node.loop = true;
    node.connect(actx.destination);
    actx.resume();
    node.start(0, offset);
    nodeStart = actx.currentTime - offset;
  }

  // ------------------------------------------------------------ explore camera
  const D_FILM_END = 31.4;
  const D_MAX = 3.2e7, D_MIN = 1.25;
  function tauFor(d) {
    let lo = 0, hi = D_FILM_END;
    for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (filmCamera(m).d < d) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  function basis(pos, target) {
    const fwd = target.clone().sub(pos).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, V3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd);
    return { fwd, right, up };
  }
  function lens(pos, target, d, focal, exposure, shiftY) {
    const b = basis(pos, target);
    return { t: S.anim, d, pos, target, fwd: b.fwd, right: b.right, up: b.up, inbound: false, focal, tanY: 15 / focal, tanX: 12 / focal, focus: d, aperture: 0, shiftY, exposure };
  }
  function orbitCam() {
    const d = Math.exp(S.logd);
    const tau = d <= 3.0 ? 0 : tauFor(Math.min(d, filmCamera(D_FILM_END).d));
    const c = filmCamera(tau);
    const target = c.target.clone();
    if (d < 6.5) target.copy(eyeAt(S.anim).lerp(c.target, smooth(3.1, 6.5, d)));
    // beyond the film's farthest point, ease down so the whole planet and its giant fit
    target.lerp(PLANET_C, 0.65 * smooth(Math.log(9e6), Math.log(3.0e7), S.logd));
    const back = c.fwd.clone().negate();
    const yaw = Math.atan2(back.x, back.z) + S.yaw;
    const pitch = clamp(Math.asin(clamp(back.y, -1, 1)) + S.pitch, -1.4, 1.45);
    const pos = target.clone().addScaledVector(V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), d);
    return lens(pos, target, d, c.focal, c.exposure, c.shiftY);
  }
  // behind and just above the pilot's head, looking out through its canopy and every one beyond
  const SEAT = { pos: [0.0, 3.7, -4.1], aim: [0.0, -5.6, 12.0], focal: 19 };
  const SEAT4 = { pos: [0.5, 6.7, -5.4], aim: [-0.4, -9.0, 7.5], focal: 21 };
  function seatCam(m) {
    let pos, aim, d, expo;
    if (m < 4) {
      const k = m + 1, s = SCALE[k], O = ORIGIN[k];
      const cfg = SEAT;
      pos = V3(...cfg.pos).multiplyScalar(s).add(O);
      aim = V3(...cfg.aim).multiplyScalar(s);
      d = 6.5 * s; expo = [0.82, 0.95, 1.0, 0.95][m];
    } else {
      const s = SCALE[5];
      const cfg = SEAT4;
      pos = V3(...cfg.pos).multiplyScalar(s).add(MECH4_ROOT);
      aim = V3(...cfg.aim).multiplyScalar(s);
      d = 7 * s; expo = 1.05;
    }
    const len = aim.length(), dir = aim.normalize();
    const yaw = Math.atan2(dir.x, dir.z) + S.lookYaw, pitch = clamp(Math.asin(dir.y) + S.lookPitch, -1.2, 1.2);
    const target = pos.clone().addScaledVector(V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), len);
    return lens(pos, target, d, (m < 4 ? SEAT : SEAT4).focal, expo, 0.02);
  }
  const exploreCam = () => (S.seat >= 0 ? seatCam(S.seat) : orbitCam());

  // which mech is under the pointer (innermost one that is big enough to be aimed at)
  function pick(nx, ny) {
    const c = exploreCam();
    const rd = c.fwd.clone().addScaledVector(c.right, nx * c.tanX).addScaledVector(c.up, (ny - c.shiftY) * c.tanY).normalize();
    for (let m = 0; m < 5; m++) {
      const centre = m < 4 ? V3(0, -1.5, -1.9).multiplyScalar(SCALE[m + 1]).add(ORIGIN[m + 1]) : MECH4_ROOT.clone().add(V3(0, 0.6 * SCALE[5], 0));
      const R = m < 4 ? 3.4 * SCALE[m + 1] : 5.2 * SCALE[5];
      const oc = centre.sub(c.pos), t = oc.dot(rd), miss = oc.lengthSq() - t * t, dist = oc.length();
      if (t < 0 || miss > R * R) continue;
      if ((R / Math.max(dist, R)) * (OUT_H / 2 / c.tanY) < 26) continue;
      return m;
    }
    return -1;
  }
  let fading = false;
  function cutTo(fn) {
    if (fading) return;
    fading = true;
    const cv = document.getElementById('c');
    cv.style.transition = 'opacity .18s'; cv.style.opacity = '0.06';
    setTimeout(() => { fn(); engine.invalidateHistory(); cv.style.opacity = '1'; setTimeout(() => { cv.style.transition = ''; cv.style.opacity = ''; fading = false; }, 220); }, 190);
  }

  // ------------------------------------------------------------ modes
  function toFilm() {
    S.mode = 'film'; S.paused = false; S.filmT = 0; S.seat = -1; S.gStart = null;
    play.classList.remove('on'); bar.classList.remove('on');
    engine.invalidateHistory();
    startSound(0);
  }
  function toExplore() {
    if (S.mode === 'explore' || S.mode === 'loading') return;
    const from = S.mode === 'film' ? S.filmT % LOOP : 0;
    const d = filmCamera(from).d;
    S.logd = S.logdGoal = Math.log(d);
    S.yaw = S.pitch = S.vyaw = S.vpitch = 0;
    S.clock = from; S.seat = -1;
    if (S.mode === 'idle') startSound(0);
    S.mode = 'explore'; S.paused = false;
    play.classList.remove('on'); bar.classList.add('on');
    engine.invalidateHistory();
  }
  function togglePause() {
    if (S.mode !== 'film' && S.mode !== 'explore') return;
    S.paused = !S.paused;
    bar.classList.toggle('paused', S.paused);
    if (actx) (S.paused ? actx.suspend() : actx.resume());
  }
  function gesture() {
    if (S.mode !== 'explore') toExplore();
    if (S.mode === 'explore') { S.gStart = S.clock; if (S.paused) togglePause(); }
  }

  play.addEventListener('click', toFilm);
  document.getElementById('bReplay').addEventListener('click', toFilm);
  document.getElementById('bPause').addEventListener('click', togglePause);
  document.getElementById('bHand').addEventListener('click', gesture);
  window.addEventListener('keydown', (e) => {
    if (e.repeat || S.mode === 'loading') return;
    const k = e.key.toLowerCase();
    if (k === 'e') toExplore();
    else if (k === 't') toFilm();
    else if (k === 'g') gesture();
    else if (e.code === 'Space') { e.preventDefault(); if (S.mode === 'idle') toFilm(); else togglePause(); }
  });

  const cv = document.getElementById('c');
  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    if (S.mode !== 'explore') return;
    cv.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
    S.vyaw = S.vpitch = 0;
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const r = cv.getBoundingClientRect();
    const dx = (e.clientX - drag.x) / r.height, dy = (e.clientY - drag.y) / r.height;
    drag.x = e.clientX; drag.y = e.clientY;
    if (S.seat >= 0) { S.lookYaw = clamp(S.lookYaw + dx * 1.6, -1.3, 1.3); S.lookPitch = clamp(S.lookPitch + dy * 1.4, -0.7, 0.7); }
    else { S.vyaw = -dx * 3.2; S.vpitch = dy * 2.6; S.yaw += S.vyaw; S.pitch = clamp(S.pitch + S.vpitch, -1.4, 1.4); }
  });
  cv.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const moved = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0);
    drag = null;
    if (moved > 5) return;
    S.vyaw = S.vpitch = 0;
    const r = cv.getBoundingClientRect();
    const m = pick(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    if (m >= 0 && m !== S.seat) cutTo(() => { S.seat = m; S.lookYaw = S.lookPitch = 0; });
  });
  frameEl.addEventListener('wheel', (e) => {
    if (S.mode !== 'explore') return;
    e.preventDefault();
    const step = (e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY) * 0.0024;
    if (S.seat >= 0) {
      const m = S.seat;
      cutTo(() => { S.seat = -1; S.logd = S.logdGoal = Math.log(m < 4 ? 13 * SCALE[m + 1] : 3.0e6); S.yaw = S.pitch = 0; });
      return;
    }
    S.logdGoal = clamp(S.logdGoal + step, Math.log(D_MIN), Math.log(D_MAX));
  }, { passive: false });

  // ------------------------------------------------------------ the loop
  const STEPS = [0.45, 0.55, 0.65, 0.75, 0.87, 1.0];
  let si = 3, acc = 0, dts = [], last = performance.now(), cooldown = 0, ceil = STEPS.length - 1, good = 0;
  function liveQuality(film) {
    return { film, taa: true, frame: S.frame, samples: 1, ss: STEPS[si], volPasses: 1, volSteps: 56, sync: false, blend: 0.16 };
  }
  function tick(now) {
    requestAnimationFrame(tick);
    const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.1, raw);
    last = now;
    if (S.mode === 'film') {
      if (!S.paused) S.filmT = actx && node ? actx.currentTime - nodeStart : S.filmT + dt;
      if (S.filmT >= LOOP) { toExplore(); return; }
      S.anim = Math.max(0, S.filmT);
      engine.render(S.anim, filmCamera, liveQuality(true));
    } else if (S.mode === 'explore') {
      if (!S.paused) S.clock += dt;
      S.anim = ((S.clock % LOOP) + LOOP) % LOOP;
      S.logd += (S.logdGoal - S.logd) * (1 - Math.exp(-dt * 9));
      if (!drag) { S.yaw += S.vyaw; S.pitch = clamp(S.pitch + S.vpitch, -1.4, 1.4); const k = Math.exp(-dt * 6); S.vyaw *= k; S.vpitch *= k; }
      const q = liveQuality(false);
      if (S.seat === 2) { const c = (SEAT).pos; q.clear = [c[0], c[1], c[2], 5.5]; }
      // the pilot only moves its controls when asked to
      const g0 = S.gStart;
      q.st = { gestureAt: (k) => (g0 === null ? 0 : gesture0((S.clock - g0 - GDELAY[k]) / Math.pow(SQ20, k))) };
      engine.render(S.anim, exploreCam, q);
    } else return;
    S.frame++;
    // dynamic resolution: hold at least 40 frames a second. The median frame time is
    // used, so a one-off stall (a screenshot, a tab switch) is not mistaken for a slow GPU.
    cooldown -= dt;
    acc += Math.min(raw, 0.1); dts.push(raw);
    if (acc > 0.8) {
      const med = dts.sort((a, b) => a - b)[dts.length >> 1];
      S.fps = 1 / Math.max(med, 1e-3); S.ss = STEPS[si];
      if (cooldown <= 0) {
        if (S.fps < 45 && si > 0) { si--; ceil = si; good = 0; cooldown = 2; engine.invalidateHistory(); }
        else if (S.fps > 54) {
          // a step that proved too slow is left alone for a long while, so the picture never see-saws
          if (++good > 20) ceil = STEPS.length - 1;
          if (si < ceil) { si++; cooldown = 3; engine.invalidateHistory(); }
        }
      }
      acc = 0; dts = [];
    }
  }

  // used by tools/livetest.mjs: real GPU time per live frame, in milliseconds
  window.__bench = (n, film, t, ss) => {
    const gl = renderer.getContext(), px = new Uint8Array(4);
    const run = (i) => { S.frame++; const q = liveQuality(film); q.ss = ss; if (!film && S.seat === 2) { const c = SEAT.pos; q.clear = [c[0], c[1], c[2], 5.5]; } engine.render(film ? t + i / 60 : S.anim, film ? filmCamera : exploreCam, q); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    run(0); run(1);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) run(i + 2);
    return (performance.now() - t0) / n;
  };

  window.ready.then(async () => {
    const marks = (S.marks = { world: Math.round(performance.now()) });
    showRing(0.9);
    await new Promise((r) => setTimeout(r, 0));
    sound = await soundReady;
    marks.sound = Math.round(performance.now()); marks.worker = !!S.worker;
    showRing(1);
    // the poster is frame 0 at film quality
    engine.render(0, filmCamera, { film: true, ss: 1.0, samples: 24, volPasses: 2, volSteps: 96, sync: true });
    S.mode = 'idle';
    marks.poster = Math.round(performance.now());
    document.body.classList.add('ready');
    play.classList.add('on');
    requestAnimationFrame(tick);
  });
}

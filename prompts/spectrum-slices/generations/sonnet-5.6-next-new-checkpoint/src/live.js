// ───────────────────────── the live page ─────────────────────────
// One play button. Then the film in real time with its sound, and afterwards (or on E)
// a free flight over the same world. No words anywhere: icons only.
function startLive(film) {
  const $ = (id) => document.getElementById(id);
  const canvas = $('view'), ring = $('ring'), arc = $('arc'), play = $('play'), bar = $('bar'), stage = $('stage');
  const pauseIcon = $('pauseIcon');
  const PAUSE_D = 'M6 4h3.4v14H6zM12.6 4H16v14h-3.4z', RESUME_D = 'M6 3.5 18 11 6 18.5Z';

  // ── size and dynamic resolution ──
  const SCALES = [1.0, 0.86, 0.74, 0.63, 0.54];
  let scaleIdx = 0, outW = 1080, outH = 1350;
  function fit() {
    const r = stage.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    outW = Math.max(320, Math.min(1080, Math.round(r.width * dpr)));
    outH = Math.round(outW * 1.25);
    if (film.rtA || ready) film.setSize(outW, outH, SCALES[scaleIdx]);
  }
  let ready = false;

  // ── state ──
  let mode = 'load';            // load | idle | play | explore
  let paused = false;
  let filmT = 0, animT = 0, last = 0;
  let audio = null, actx = null, node = null, startedAt = 0;
  let lastInput = performance.now();

  // free-flight camera: it orbits a target point at a distance
  const orbit = { tx: 0, ty: 0, tz: -2600, dist: 4200, yaw: 0, pitch: -0.5, fov: 46 };
  let flight = null;
  let glassIndex = FILM_GLASS, turn = 0, opticsDirty = false;

  const floorAt = (x, z) => {
    const v = Math.hypot(x, z);
    const l = v > R_TIP && v < R_END ? localOf(x, z) : null;
    if (!l) return CLOUD_TOP;
    const h = heightAt(l.i, l.u, l.v);
    return l.i === BLUE ? Math.max(h, 0) : h;
  };

  function orbitPose() {
    const cp = Math.cos(orbit.pitch), f = [Math.sin(orbit.yaw) * cp, Math.sin(orbit.pitch), -Math.cos(orbit.yaw) * cp];
    const pos = [orbit.tx - f[0] * orbit.dist, orbit.ty - f[1] * orbit.dist, orbit.tz - f[2] * orbit.dist];
    let yaw = orbit.yaw, pitch = orbit.pitch;
    const min = Math.max(floorAt(pos[0], pos[2]), CLOUD_TOP) + clamp(orbit.dist * 0.02, 1.7, 60);
    if (pos[1] < min) {
      pos[1] = min;
      pitch = Math.atan2(orbit.ty - pos[1], Math.hypot(orbit.tx - pos[0], orbit.tz - pos[2]));
    }
    return { pos, yaw, pitch, roll: 0, fov: orbit.fov, focus: orbit.dist, fnum: 8, shutter: 0.4 };
  }
  // adopt any film pose as the starting point of the free flight
  function orbitFrom(p, dist) {
    const b = camBasis({ yaw: p.yaw, pitch: p.pitch, roll: 0 });
    let d = dist;
    if (!d) {
      d = clamp(p.focus || 200, 20, 3000);
      if (b.f[1] < -0.05) d = clamp((p.pos[1] - 2) / -b.f[1], 12, 5000);
    }
    Object.assign(orbit, { tx: p.pos[0] + b.f[0] * d, ty: p.pos[1] + b.f[1] * d, tz: p.pos[2] + b.f[2] * d, dist: d, yaw: p.yaw, pitch: p.pitch, fov: p.fov });
  }

  // ── picking ──
  const currentPose = () => mode === 'explore' ? (flight ? flight.pose : orbitPose()) : CAM(filmT);
  function rayAt(e) {
    const r = canvas.getBoundingClientRect(), p = currentPose(), b = camBasis(p);
    const ty = Math.tan(p.fov * DEG / 2), tx = ty * r.width / r.height;
    const nx = ((e.clientX - r.left) / r.width * 2 - 1) * tx, ny = (1 - (e.clientY - r.top) / r.height * 2) * ty;
    const d = [0, 1, 2].map((i) => b.f[i] + b.r[i] * nx + b.u[i] * ny);
    const l = Math.hypot(...d);
    return { o: p.pos, d: d.map((v) => v / l) };
  }
  function hitGround({ o, d }) {
    let s = 0.5;
    for (let i = 0; i < 900 && s < 30000; i++) {
      const x = o[0] + d[0] * s, y = o[1] + d[1] * s, z = o[2] + d[2] * s;
      const g = floorAt(x, z);
      if (y <= g) return { x, y: g, z, s };
      s += Math.max(0.6, (y - g) * 0.45, s * 0.004);
    }
    return null;
  }
  // keep a point on solid land: inside the fan, between the tips and the far end
  function ontoLands(hit) {
    if (!hit) return null;
    const r = Math.hypot(hit.x, hit.z), az = Math.atan2(hit.x, -hit.z);
    const rr = clamp(r, R_TIP + 80, R_END - 400);
    const margin = Math.min(0.012, 10 / rr);
    const a = clamp(az, EDGE_AZ[0] + margin, EDGE_AZ[7] - margin);
    if (rr === r && a === az) return hit;
    const x = rr * Math.sin(a), z = -rr * Math.cos(a);
    return { x, y: floorAt(x, z), z };
  }
  function hitsPrism({ o, d }) {
    const f = film.prism.frame;
    let lo = 0, hi = 1e9;
    const planes = f.normals.map((n) => [n, PRISM.rin]);
    planes.push([[0, 1, 0], PRISM.half], [[0, -1, 0], PRISM.half]);
    for (const [n, off] of planes) {
      const dist = n[0] * (o[0] - PRISM.c[0]) + n[1] * (o[1] - PRISM.c[1]) + n[2] * (o[2] - PRISM.c[2]) - off;
      const den = n[0] * d[0] + n[1] * d[1] + n[2] * d[2];
      if (Math.abs(den) < 1e-9) { if (dist > 0) return false; continue; }
      const t = -dist / den;
      if (den < 0) lo = Math.max(lo, t); else hi = Math.min(hi, t);
      if (lo > hi) return false;
    }
    return true;
  }

  // ── flying into a band ──
  const HERO_T = [4.15, 7.3, 10.5, 15.2, 21.6, 26.9, 31.95];
  function flyTo(land) {
    const from = currentPose();
    const to = CAM(HERO_T[land]);
    let dy = to.yaw - from.yaw;
    dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI;
    const span = Math.hypot(to.pos[0] - from.pos[0], to.pos[1] - from.pos[1], to.pos[2] - from.pos[2]);
    flight = { from, to, dy, span, t: 0, dur: clamp(1.4 + span / 3500, 1.6, 3.2), pose: from, land };
    if (animT < HERO_T[land] - 1 || animT > HERO_T[land] + 4) animT = HERO_T[land] - 0.8;
  }
  function stepFlight(dt) {
    flight.t = Math.min(1, flight.t + dt / flight.dur);
    const s = flight.t * flight.t * flight.t * (flight.t * (flight.t * 6 - 15) + 10);
    const { from, to } = flight;
    const arch = Math.sin(Math.PI * s) * Math.min(flight.span * 0.22, 700);
    flight.pose = {
      pos: [lerp(from.pos[0], to.pos[0], s), lerp(from.pos[1], to.pos[1], s) + arch, lerp(from.pos[2], to.pos[2], s)],
      yaw: from.yaw + flight.dy * s, pitch: lerp(from.pitch, to.pitch, s) - Math.min(0.5, arch / 1400),
      roll: (from.roll || 0) * (1 - s), fov: lerp(from.fov, to.fov, s), focus: lerp(from.focus, to.focus, s), fnum: 8, shutter: 0.4,
    };
    if (flight.t >= 1) {
      orbitFrom({ ...to, roll: 0 }, clamp(to.focus, 40, 160));
      flight = null;
    }
  }

  // ── sound ──
  function stopSound() {
    if (node) { try { node.stop(); } catch (e) { /* already ended */ } node.disconnect(); node = null; }
  }
  async function startSound() {
    stopSound();
    const data = await renderSoundtrack();
    if (!actx) {
      try { actx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 }); } catch (e) { actx = null; }
    }
    if (!actx) return;
    if (!audio) {
      audio = actx.createBuffer(2, data.left.length, data.sampleRate);
      audio.getChannelData(0).set(data.left);
      audio.getChannelData(1).set(data.right);
    }
    await actx.resume();
    node = actx.createBufferSource();
    node.buffer = audio;
    node.connect(actx.destination);
    node.start();
    startedAt = actx.currentTime;
  }

  // ── modes ──
  function setPaused(p) {
    paused = p;
    pauseIcon.setAttribute('d', paused ? RESUME_D : PAUSE_D);
    if (actx) { if (paused) actx.suspend(); else actx.resume(); }
  }
  function showUi() {
    play.style.display = mode === 'idle' ? 'block' : 'none';
    bar.style.display = mode === 'play' || mode === 'explore' ? 'flex' : 'none';
    canvas.style.cursor = mode === 'explore' ? 'grab' : 'default';
  }
  async function playFilm() {
    // the film is always the SF11 prism at its own angle
    if (glassIndex !== FILM_GLASS || turn !== 0) { glassIndex = FILM_GLASS; turn = 0; film.setOptics(glassIndex, turn); drawGlassIcon(); }
    mode = 'starting';
    flight = null;
    showUi();
    setPaused(false);
    await startSound();
    filmT = 0; startedAt = actx ? actx.currentTime : performance.now() / 1000;
    mode = 'play';
    showUi();
  }
  function explore() {
    if (mode === 'explore') return;
    const p = CAM(Math.min(filmT, FILM_T));
    orbitFrom(p);
    animT = filmT % FILM_T;
    stopSound();
    mode = 'explore';
    setPaused(false);
    showUi();
  }

  // the glass button draws its own fan as wide as the glass spreads light
  function drawGlassIcon() {
    const f = computeFan(glassIndex, 0);
    let spread = f.azimuth(380) - f.azimuth(700);
    if (!Number.isFinite(spread)) spread = f.azimuth(430) - f.azimuth(700) || 0.3;
    const k = clamp(spread / (14.9 * DEG), 0.2, 1.7);
    const lines = $('bGlass').querySelectorAll('path')[1];
    lines.setAttribute('d', `M12.2 10.5 20 ${(11.5 - 3.5 * k).toFixed(1)}M12.6 11.8 20 11.5M13.2 12.9 20 ${(11.5 + 3.5 * k).toFixed(1)}`);
  }
  function cycleGlass() {
    glassIndex = (glassIndex + 1) % GLASSES.length;
    opticsDirty = true;
    drawGlassIcon();
    if (mode !== 'explore') { explore(); flyHome(); }
  }
  // a high view of the whole fan, where a change of glass is easiest to see
  function flyHome() {
    const from = currentPose();
    const to = { pos: [-60, 1050, 1150], yaw: 0.02, pitch: -0.37, roll: 0, fov: 40, focus: 2800, fnum: 8, shutter: 0.4 };
    let dy = to.yaw - from.yaw;
    dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI;
    flight = { from, to, dy, span: Math.hypot(...[0, 1, 2].map((i) => to.pos[i] - from.pos[i])), t: 0, dur: 1.8, pose: from, home: true };
  }

  // ── input ──
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    lastInput = performance.now();
    if (mode !== 'explore') return;
    canvas.setPointerCapture(e.pointerId);
    const ray = rayAt(e);
    drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: performance.now(), prism: e.button === 0 && hitsPrism(ray), pan: e.button === 2 || e.shiftKey };
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    lastInput = performance.now();
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) return;
    if (flight) { orbitFrom(flight.pose); flight = null; }
    if (drag.prism) {
      turn = clamp(turn + dx * 0.0016, -9 * DEG, 20 * DEG);
      opticsDirty = true;
    } else if (drag.pan) {
      const k = orbit.dist * 0.0016, cy = Math.cos(orbit.yaw), sy = Math.sin(orbit.yaw);
      orbit.tx += (-cy * dx + sy * dy) * k;
      orbit.tz += (-sy * dx - cy * dy) * k;
      orbit.ty = floorAt(orbit.tx, orbit.tz) + clamp(orbit.dist * 0.01, 1.8, 25);
    } else {
      orbit.yaw -= dx * 0.0048;
      orbit.pitch = clamp(orbit.pitch - dy * 0.0036, -1.45, 0.22);
    }
  });
  const release = (e) => {
    if (!drag) return;
    const click = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5 && performance.now() - drag.at < 450;
    drag = null;
    canvas.style.cursor = 'grab';
    if (!click) return;
    const ray = rayAt(e);
    if (hitsPrism(ray)) { flyHome(); return; }
    let hit = hitGround(ray);
    // the coloured light in the air above a band counts as the band too
    if (!hit || !localOf(hit.x, hit.z) || Math.hypot(hit.x, hit.z) < R_TIP) {
      const s = (PRISM.c[1] * 0.5 - ray.o[1]) / ray.d[1];
      hit = s > 0 ? { x: ray.o[0] + ray.d[0] * s, z: ray.o[2] + ray.d[2] * s } : null;
    }
    const l = hit ? localOf(hit.x, hit.z) : null;
    if (l) flyTo(l.i); else flyHome();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    lastInput = performance.now();
    if (mode !== 'explore') return;
    if (flight) { orbitFrom(flight.pose); flight = null; }
    const d0 = orbit.dist, d1 = clamp(d0 * Math.exp(clamp(e.deltaY, -300, 300) * 0.0016), 5, 4600);
    if (d1 === d0) return;
    if (d1 < d0) {
      // zoom toward whatever is under the pointer; open cloud leads to the nearest land
      const hit = ontoLands(hitGround(rayAt(e)));
      if (hit) {
        const k = 1 - d1 / d0;
        orbit.tx += (hit.x - orbit.tx) * k;
        orbit.tz += (hit.z - orbit.tz) * k;
        orbit.ty += (hit.y + clamp(d1 * 0.01, 1.8, 25) - orbit.ty) * Math.min(1, k * 1.6);
      }
      orbit.dist = d1;
    } else {
      const k = Math.min(0.6, (d1 / d0 - 1) * 0.7);
      // pulling back settles onto a view that holds the prism and the whole fan
      if (d1 > 900) {
        const k2 = d1 >= 4600 ? 1 : k;
        orbit.tx += (0 - orbit.tx) * k2; orbit.tz += (-1900 - orbit.tz) * k2; orbit.ty += (0 - orbit.ty) * k2;
        orbit.pitch += (-0.50 - orbit.pitch) * k2; orbit.fov += (44 - orbit.fov) * k2;
        orbit.yaw += Math.atan2(Math.sin(-orbit.yaw), Math.cos(-orbit.yaw)) * k2;
      }
      orbit.dist = d1;
    }
  }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (!ready) return;
    const k = e.key.toLowerCase();
    lastInput = performance.now();
    if (k === ' ') { e.preventDefault(); if (mode === 'idle') playFilm(); else if (mode === 'play' || mode === 'explore') setPaused(!paused); }
    else if (k === 'e') explore();
    else if (k === 't') playFilm();
    else if (k === 'g') cycleGlass();
  });
  play.addEventListener('click', () => playFilm());
  $('bReplay').addEventListener('click', () => playFilm());
  $('bGlass').addEventListener('click', () => cycleGlass());
  $('bPause').addEventListener('click', () => setPaused(!paused));
  window.addEventListener('resize', fit);

  // ── the loop ──
  let acc = 0, count = 0, calm = 0, dirtyFrame = true;
  function adapt(dt) {
    if (flight || dt > 0.06) return;          // one-off hitches say nothing about fill rate
    acc += dt; count++;
    if (count < 24) return;
    const avg = acc / count;
    acc = 0; count = 0;
    if (avg > 1 / 47 && scaleIdx < SCALES.length - 1) { scaleIdx++; calm = 0; film.setSize(outW, outH, SCALES[scaleIdx]); }
    else if (avg < 1 / 52 && scaleIdx > 0) { if (++calm >= 4) { scaleIdx--; calm = 0; film.setSize(outW, outH, SCALES[scaleIdx]); } }
    else calm = 0;
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    bar.style.opacity = mode === 'play' && !paused && performance.now() - lastInput > 2200 ? '0' : '1';
    if (opticsDirty) { opticsDirty = false; film.setOptics(glassIndex, turn); dirtyFrame = true; }
    if (mode === 'play') {
      if (!paused) {
        const clock = actx ? actx.currentTime : performance.now() / 1000;
        filmT = clamp(clock - startedAt, 0, FILM_T);
        if (!actx) filmT = Math.min(FILM_T, filmT);
        adapt(dt);
        film.frame(filmT, {});
        if (filmT >= FILM_T - 1e-3) { filmT = FILM_T; explore(); }
      }
    } else if (mode === 'explore') {
      if (!paused) { animT += dt; if (animT > 160) animT = 0; }
      if (flight) stepFlight(dt);
      const pose = flight ? flight.pose : orbitPose();
      if (!paused) adapt(dt);
      const l = localOf(orbit.tx, orbit.tz);
      // under the canopy and between the towers the eye opens up
      let exposure = 1.02;
      if (l && l.i === INDIGO && orbit.dist < 600) exposure = 1.2;
      if (l && l.i === GREEN) exposure = 1.02 + 0.8 * smooth(140, 25, orbit.dist);
      film.frame(animT, { pose, exposure, haze: clamp(500 / orbit.dist, 0.22, 1), fanGain: 1 + 1.3 * smooth(500, 2600, orbit.dist) });
    } else if (mode === 'idle' && dirtyFrame) {
      dirtyFrame = false;
      film.frame(0, { samples: 8 });
    }
  }

  // ── start ──
  const progress = (p) => { arc.style.strokeDashoffset = String(175.93 * (1 - p)); };
  (async () => {
    fit();
    renderSoundtrack();          // composes in a worker while the world is built
    await film.build(stepper(progress));
    film.setSize(outW, outH, 1);
    // touch every part of the world once, so nothing compiles during playback
    const warm = [4, 10.5, 16, 22.4, 27, 31, 37.8, 0];
    for (let i = 0; i < warm.length; i++) {
      film.frame(warm[i], { freshShadows: true });
      progress(0.97 + 0.03 * (i + 1) / warm.length);
      await new Promise((r) => setTimeout(r, 0));
    }
    await renderSoundtrack();
    film.frame(0, { samples: 8 });
    dirtyFrame = false;
    ready = true;
    mode = 'idle';
    ring.style.display = 'none';
    showUi();
    drawGlassIcon();
    // where a world point sits on the page, for scripted tests
    const screenOf = (x, y, z) => {
      const p = currentPose(), b = camBasis(p), r = canvas.getBoundingClientRect();
      const d = [x - p.pos[0], y - p.pos[1], z - p.pos[2]];
      const dot = (v) => v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
      const ty = Math.tan(p.fov * DEG / 2), tx = ty * r.width / r.height, f = dot(b.f);
      return f > 0 ? [r.left + (dot(b.r) / f / tx + 1) / 2 * r.width, r.top + (1 - dot(b.u) / f / ty) / 2 * r.height] : null;
    };
    const landPoint = (i, v) => { const [x, z] = world(i, 0, v); return screenOf(x, floorAt(x, z), z); };
    window.live = { screenOf, landPoint, get mode() { return mode; }, get t() { return filmT; }, get scale() { return SCALES[scaleIdx]; }, orbit, get glass() { return GLASSES[glassIndex].name; }, get turn() { return turn / DEG; } };
    last = performance.now();
    requestAnimationFrame(loop);
  })();
}

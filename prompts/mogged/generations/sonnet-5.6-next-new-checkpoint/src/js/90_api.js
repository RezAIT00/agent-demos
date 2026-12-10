// ---------- entry points ----------
function gpuName(renderer) {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
}
window.renderInfo = () => { const i = App.renderer.info; return `tris ${(i.render.triangles / 1e6).toFixed(1)}M calls ${i.render.calls}`; };
window.__dbg = { ALIEN, camera, timelineCamera, COSMOS, App, World, U, HERO, ASTRO, PLANET, skyUniforms, v3, THREE };

// ---------- the music, rendered offline in a worker (or here, if workers are unavailable) ----------
let audioPromise = null;
function renderAudioBuffers(opts) {
  if (audioPromise && !opts) return audioPromise;
  const run = () => new Promise((resolve) => {
    const src = 'const audioFactory = ' + audioFactory.toString() + ';\nself.onmessage = (e) => { const r = audioFactory().render(e.data || {}); const s = r.stats; self.postMessage({ left: r.left, right: r.right, sampleRate: r.sampleRate, stats: { integrated: s.integrated, truePeakDb: s.truePeakDb, octaves: s.octaves, hop: s.hop, shortTerm: Array.from(s.shortTerm), momentary: Array.from(s.momentary) } }, [r.left.buffer, r.right.buffer]); };';
    let done = false;
    const fallback = () => { if (done) return; done = true; resolve(audioFactory().render(opts || {})); };
    try {
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = (e) => { if (done) return; done = true; w.terminate(); resolve(e.data); };
      w.onerror = fallback;
      w.postMessage(opts || {});
    } catch (e) { setTimeout(fallback, 0); }
  });
  const p = run();
  if (!opts) audioPromise = p;
  return p;
}
function wavFromChannels(l, r, sr) {
  const n = l.length, buf = new ArrayBuffer(44 + n * 8), dv = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 8, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 3, true); dv.setUint16(22, 2, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * 8, true); dv.setUint16(32, 8, true); dv.setUint16(34, 32, true); str(36, 'data'); dv.setUint32(40, n * 8, true);
  for (let i = 0; i < n; i++) { dv.setFloat32(44 + i * 8, l[i], true); dv.setFloat32(48 + i * 8, r[i], true); }
  return buf;
}
window.renderAudio = async () => {
  const a = await renderAudioBuffers();
  return { sampleRate: a.sampleRate, channels: 2, length: a.left.length, left: a.left, right: a.right, wav: wavFromChannels(a.left, a.right, a.sampleRate), stats: a.stats };
};

if (RENDER_MODE) {
  document.body.classList.add('render');
  const w = +(params.get('w') || 1080);
  const stage = document.getElementById('stage');
  stage.style.width = w + 'px'; stage.style.height = Math.round(w * 1.25) + 'px';
  window.ready = params.has('audioonly') ? Promise.resolve(true) : (async () => {
    await boot();
    window.gpuName = gpuName(App.renderer);
    return true;
  })();
  window.renderAt = async (t) => { await window.ready; renderFrame(t); };
} else {
  startLive();
}

// ---------- the live page: play the film, then explore it ----------
function startLive() {
  const $ = (id) => document.getElementById(id);
  const canvas = $('c'), arc = $('arc'), ring = $('ring'), play = $('play'), bar = $('bar');
  const Live = { mode: 'idle', t: 0, paused: false, last: 0, turned: 0, finger: null, ex: { u: 0, close: 0, yaw: 0, pitch: 0, goal: null, budget: 0 }, scale: 0, times: [], lastScaleChange: 0, audio: null };
  window.__live = Live;
  const SCALES = [1, 0.86, 0.74, 0.63, 0.54, 0.46, 0.4];
  const OUT_W = 1080, OUT_H = 1350;

  // audio: the rendered buffer loops; film time = playback position
  async function audioStart(offset) {
    try {
      const a = await renderAudioBuffers();
      if (!Live.audio) {
        const ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: a.sampleRate });
        const buf = ctx.createBuffer(2, a.left.length, a.sampleRate);
        buf.copyToChannel(a.left, 0); buf.copyToChannel(a.right, 1);
        Live.audio = { ctx, buf, src: null };
      }
      const A = Live.audio;
      if (A.src) { try { A.src.stop(); } catch (e) { /* already stopped */ } }
      const src = A.ctx.createBufferSource(); src.buffer = A.buf; src.loop = true;
      const g = A.ctx.createGain(); g.gain.value = 1; src.connect(g); g.connect(A.ctx.destination);
      const when = A.ctx.currentTime; src.start(when, offset); A.src = src; A.t0 = when - offset;   // the audio is the master clock
      if (A.ctx.state === 'suspended' && !Live.paused) A.ctx.resume();
    } catch (e) { /* sound is optional */ }
  }
  const audioPause = (p) => { const A = Live.audio; if (A) { if (p) A.ctx.suspend(); else A.ctx.resume(); } };

  // quality: the render size follows the frame time so the film plays at 40+ fps on a 3090
  function setScale(i) {
    i = Math.max(0, Math.min(SCALES.length - 1, i));
    if (i === Live.scale) return;
    Live.scale = i;
    const s = SCALES[i];
    App.pipe.setSize(Math.round(OUT_W * s), Math.round(OUT_H * s), OUT_W, OUT_H);
  }
  function adapt(ms, now) {
    // frame time is capped by vsync (16.7 ms at 60 Hz), so "fast enough" means holding the refresh rate;
    // a level that just failed is not retried for 12 s, which stops the size from hunting
    Live.times.push(ms); if (Live.times.length > 30) Live.times.shift();
    if (Live.times.length < 12 || now - Live.lastScaleChange < 900) return;
    const avg = Live.times.reduce((a, b) => a + b, 0) / Live.times.length;
    if (avg > 23.5) { (Live.failed ||= {})[Live.scale - 1] = now; setScale(Live.scale + (avg > 40 ? 2 : 1)); Live.lastScaleChange = now; Live.times.length = 0; }
    else if (avg < 18.8 && Live.scale > 0 && now - Live.lastScaleChange > 3000 && now - ((Live.failed || {})[Live.scale - 1] ?? -1e9) > 12000) { setScale(Live.scale - 1); Live.lastScaleChange = now; Live.times.length = 0; }
  }

  // ---- exploring: the wheel runs the dive path back and forth, the drag orbits whatever is in view ----
  const dLn = (u) => { const h = 0.01; return (camLogD(u + h) - camLogD(u - h)) / (2 * h); };
  function astronautHead() {
    const hp = heroPose(0);
    return v3(0, 1.62, 0.1).applyMatrix4(ASTRO.mainM).applyQuaternion(hp.quat).add(hp.pos);
  }
  function exploreCamera() {
    const ex = Live.ex;
    const base = timelineCamera(ex.u);
    let pos = base.pos.clone(), tgt = base.tgt.clone(), D = base.dist, near = base.near;
    if (ex.close > 0) {
      const k = sstep(0, 1, ex.close), head = astronautHead(), hp = heroPose(0);
      const face = v3(0, 0, 1).transformDirection(ASTRO.mainM).applyQuaternion(hp.quat);
      const dir = pos.clone().sub(tgt).normalize().lerp(face, k).normalize();
      D = base.dist * Math.pow(0.55 / base.dist, ex.close);
      tgt = tgt.lerp(head, k); pos = tgt.clone().addScaledVector(dir, D); near = Math.min(near, D * 0.02);
    }
    const v = pos.clone().sub(tgt), up = base.up.clone();
    v.applyQuaternion(new Quat().setFromAxisAngle(up, ex.yaw));
    const right = new V3().crossVectors(v, up).normalize();
    v.applyQuaternion(new Quat().setFromAxisAngle(right, ex.pitch));
    return { pos: tgt.clone().add(v), tgt, up, fov: base.fov, near, far: base.far, dist: D };
  }
  function fromFilm(u) {   // the explore position nearest to the film's current scale
    const D = Math.log(timelineCamera(u).dist), ex = Live.ex;
    ex.close = 0; ex.yaw = 0; ex.pitch = 0; ex.goal = null;
    let lo = -2.5, hi = 0;
    if (D > camLogD(-2.5)) { ex.u = -2.5; return; }
    if (D < camLogD(0)) { ex.u = 0; ex.close = Math.min(1, Math.log(timelineCamera(0).dist / Math.exp(D)) / Math.log(timelineCamera(0).dist / 0.55)); return; }
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (camLogD(m) > D) lo = m; else hi = m; }
    ex.u = (lo + hi) / 2;
  }
  function zoomBy(lnD) {   // positive = in
    const ex = Live.ex;
    if (lnD > 0) {
      if (ex.u < 0) { const r = Math.max(0.4, Math.abs(dLn(ex.u))); const du = lnD / r; if (ex.u + du <= 0) ex.u += du; else { const rest = (ex.u + du) * r; ex.u = 0; ex.close = Math.min(1, ex.close + rest / 5.2); } }
      else ex.close = Math.min(1, ex.close + lnD / 5.2);
    } else {
      if (ex.close > 0) { ex.close = Math.max(0, ex.close + lnD / 5.2); }
      else { const r = Math.max(0.4, Math.abs(dLn(Math.min(ex.u, -0.001)))); ex.u = Math.max(-2.5, ex.u + lnD / r); }
    }
  }
  function ships() {
    return [
      { name: 'hero', p: World.heroRoot.position, r: 210, goal: { u: 0, close: 0 } },
      { name: 'dread', p: World.dreadT.position, r: 22000, goal: { u: -0.56, close: 0 } },
      { name: 'ws', p: wsPos, r: 3.2e7, goal: { u: -1.22, close: 0 } },
    ];
  }
  function pickShip(px, py) {
    const rect = canvas.getBoundingClientRect(), cs = Live.cam;
    if (!cs) return null;
    const nx = ((px - rect.left) / rect.width) * 2 - 1, ny = 1 - ((py - rect.top) / rect.height) * 2;
    const q = new Quat().setFromRotationMatrix(camera.matrixWorld).invert(), tanH = Math.tan(cs.fov * DEG / 2), asp = OUT_W / OUT_H;
    let best = null, bd = 1e9;
    for (const s of ships()) {
      const rel = vsub(s.p, cs.pos), dist = rel.length(); if (dist > s.r * 80 || dist < 1e-3) continue;
      const v = rel.clone().applyQuaternion(q); if (v.z >= 0) continue;
      const sx = (v.x / -v.z) / (tanH * asp), sy = (v.y / -v.z) / tanH;
      const rad = (s.r / dist) / tanH;
      const d = Math.hypot((sx - nx) * asp, sy - ny);
      if (d < Math.max(rad, 0.16) && d < bd) { bd = d; best = s; }
    }
    return best;
  }
  function exploreStep(dt) {
    const ex = Live.ex;
    if (Math.abs(ex.budget) > 1e-4) { const a = ex.budget * (1 - Math.exp(-dt * 7)); ex.budget -= a; zoomBy(a); }
    if (ex.goal) {
      const g = ex.goal; let moved = false;
      const rate = Math.max(0.4, Math.abs(dLn(Math.min(ex.u, -0.001))));
      const maxU = 2.4 * dt / rate;
      if (g.close > 0 || ex.close > 0) { ex.close += Math.max(-0.7 * dt, Math.min(0.7 * dt, g.close - ex.close)); moved = true; }
      if (Math.abs(g.u - ex.u) > 1e-3 && !(ex.close > 0 && g.u >= ex.u)) { ex.u += Math.max(-maxU, Math.min(maxU, g.u - ex.u)); moved = true; }
      ex.yaw += (g.yaw - ex.yaw) * (1 - Math.exp(-dt * 2.2)); ex.pitch += (g.pitch - ex.pitch) * (1 - Math.exp(-dt * 2.2));
      if (!moved || (Math.abs(g.u - ex.u) < 1e-3 && Math.abs(g.close - ex.close) < 1e-3)) ex.goal = null;
    }
    // the finger: press F and the hand moves, the ripple runs down the threads, every ship turns
    const f = Live.finger;
    let flex = 0, ripple = 0;
    if (f) {
      f.t += dt;
      flex = Math.sin(Math.PI * Math.min(1, f.t / 1.7)) * 0.9;
      ripple = Math.max(0, Math.min(2, (f.t - 0.12) / 0.95));
      Live.turned = f.from + (f.to - f.from) * sstep(0.3, 0.8, f.t);
      if (f.t > 3.2) Live.finger = null;
    }
    App.live = { flex, ripple, turn: Live.turned };
  }
  function pressFinger() {
    if (Live.mode !== 'explore') enterExplore();
    if (Live.ex.u > -2.32) { Live.ex.goal = { u: -2.46, close: 0, yaw: 0, pitch: 0 }; Live.fingerPending = true; }
    else if (!Live.finger) Live.finger = { t: 0, from: Live.turned, to: Live.turned > 0.5 ? 0 : 1 };
  }

  function enterExplore() {
    if (Live.mode === 'explore') return;
    if (Live.mode === 'film') fromFilm(Live.t >= 37.5 ? Live.t - 40 : Live.t); else { Live.ex.u = 0; Live.ex.close = 0; Live.ex.yaw = 0; Live.ex.pitch = 0; }
    Live.mode = 'explore';
    bar.classList.add('on');
  }
  function startFilm() {
    Live.mode = 'film'; Live.t = 0; Live.paused = false; Live.finger = null; Live.fingerPending = false; App.live = null; Live.turned = 0;
    play.classList.remove('on'); bar.classList.add('on');
    if (Live.audio) Live.audio.t0 = undefined;
    audioStart(0);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - Live.last) / 1000); Live.last = now;
    if (Live.mode === 'idle' || Live.paused) return;
    const t0 = performance.now();
    try {
      if (Live.mode === 'film') {
        Live.t += dt;
        const A = Live.audio;   // a slow frame must not let the picture fall behind the music: follow the audio clock
        if (A && A.t0 !== undefined && A.ctx.state === "running") { const d = (A.ctx.currentTime - A.t0) - Live.t; if (Math.abs(d) > 0.08) Live.t += d; else Live.t += d * 0.1; }
        if (Live.t >= 40) { Live.ex.u = 0; Live.ex.close = 0; Live.ex.yaw = 0; Live.ex.pitch = 0; Live.mode = 'explore'; }
        else renderFrame(Live.t, { samples: 1 });
      }
      if (Live.mode === 'explore') {
        exploreStep(dt);
        if (Live.fingerPending && !Live.ex.goal) { Live.fingerPending = false; Live.finger = { t: 0, from: Live.turned, to: Live.turned > 0.5 ? 0 : 1 }; }
        const cs = exploreCamera(); Live.cam = cs;
        App.debugCam = cs;
        renderFrame(Live.ex.u < 0 ? Live.ex.u + 40 : 0, { samples: 1 });
        App.debugCam = null;
      }
    } catch (e) { console.error(e); }
    App.renderer.getContext().flush();
    adapt(Math.max(dt * 1000, performance.now() - t0), now);
  }

  // input
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { if (Live.mode !== 'explore') return; drag = { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging'); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    const ex = Live.ex; ex.goal = null; ex.yaw -= dx * 0.006; ex.pitch = Math.max(-1.3, Math.min(1.3, ex.pitch + dy * 0.005));
  });
  canvas.addEventListener('pointerup', (e) => {
    const d = drag; drag = null; canvas.classList.remove('dragging');
    if (d && d.moved < 5 && performance.now() - d.t < 450) {
      const s = pickShip(e.clientX, e.clientY);
      if (s) Live.ex.goal = { u: s.goal.u, close: s.goal.close, yaw: 0.55, pitch: 0.12 };
    }
  });
  canvas.addEventListener('wheel', (e) => { if (Live.mode !== 'explore') return; e.preventDefault(); Live.ex.goal = null; Live.ex.budget += -Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 100) * 0.34; }, { passive: false });
  const togglePause = () => { if (Live.mode === 'idle') return; Live.paused = !Live.paused; audioPause(Live.paused); };
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); togglePause(); }
    else if (k === 'e') { if (Live.mode === 'explore') startFilm(); else if (Live.mode === 'film') enterExplore(); }
    else if (k === 't') { if (Live.mode !== 'idle') startFilm(); }
    else if (k === 'f') { if (Live.mode !== 'idle') pressFinger(); }
  });
  play.addEventListener('click', () => startFilm());
  $('bPause').addEventListener('click', togglePause);
  $('bReplay').addEventListener('click', () => { if (Live.mode !== 'idle') startFilm(); });
  $('bExplore').addEventListener('click', () => { if (Live.mode === 'explore') startFilm(); else if (Live.mode === 'film') enterExplore(); });
  $('bFinger').addEventListener('click', () => { if (Live.mode !== 'idle') pressFinger(); });

  Live.seek = (t) => { Live.t = t; };
  Live.setScale = setScale;
  window.ready = (async () => {
    renderAudioBuffers();   // in a worker, while the shaders build
    await boot((p) => { arc.style.strokeDashoffset = String(175.9 * (1 - p)); });
    window.gpuName = gpuName(App.renderer);
    renderFrame(0, { samples: 10 });          // frame 0 stays on screen behind the play icon
    ring.style.opacity = '0'; play.classList.add('on');
    // the cosmic and alien programs finish compiling in the background; once they have, draw those scales once while the play icon waits
    (App.heavyCompile || Promise.resolve()).then(async () => {
      canvas.style.visibility = 'hidden';
      try {
        for (const t of [23, 27.5, 32, 36]) {
          if (Live.mode !== 'idle') break;
          try { renderFrame(t, { samples: 1 }); App.renderer.getContext().finish(); } catch (e) { /* warm-up only */ }
          await new Promise((r) => setTimeout(r, 30));
        }
        if (Live.mode === 'idle') renderFrame(0, { samples: 10 });
      } finally { canvas.style.visibility = ''; }
    });
    Live.last = performance.now();
    requestAnimationFrame(frame);
    return true;
  })();
}

// ---------------------------------------------------------------- live -----
function fitCanvas() {
  const w = window.innerWidth, h = window.innerHeight;
  const s = Math.min(w / 16, h / 9);
  canvas.style.width = Math.floor(s * 16) + 'px';
  canvas.style.height = Math.floor(s * 9) + 'px';
}

function startLive(ui, msg) {
  fitCanvas();
  addEventListener('resize', fitCanvas);
  let started = false, paused = false;
  let zoomT = 0, anim = 0, last = null;
  let scrollVel = 0, lastScroll = -1e9, manual = 0;
  let actx = null, abuf = null, node = null, gainNode = null, audioStartCtx = 0, audioStartT = 0;
  let audioPromise = null;
  const stats = { frames: 0, t0: 0, fps: 0 };
  window.__stats = stats;

  const playAudioFrom = (t) => {
    if (!actx || !abuf) return;
    if (node) { try { gainNode.gain.setTargetAtTime(0, actx.currentTime, 0.04); node.stop(actx.currentTime + 0.2); } catch (e) { /* already stopped */ } }
    node = actx.createBufferSource(); node.buffer = abuf; node.loop = true;
    gainNode = actx.createGain();
    gainNode.gain.setValueAtTime(0, actx.currentTime);
    gainNode.gain.setTargetAtTime(1, actx.currentTime, 0.05);
    node.connect(gainNode).connect(actx.destination);
    const off = mod(t, 30);
    node.start(actx.currentTime, off);
    audioStartCtx = actx.currentTime; audioStartT = off;
  };
  const audioPos = () => mod(audioStartT + (actx.currentTime - audioStartCtx), 30);

  const begin = async () => {
    if (started) return;
    started = true;
    ui.classList.add('hide');
    actx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 });
    await actx.resume();
    const data = await audioPromise;
    abuf = actx.createBuffer(2, data[0].length, 48000);
    abuf.copyToChannel(data[0], 0); abuf.copyToChannel(data[1], 1);
    playAudioFrom(zoomT);
  };

  const loop = (now) => {
    requestAnimationFrame(loop);
    if (last === null) last = now;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!started || paused) return;
    const sinceScroll = (now - lastScroll) / 1000;
    // wheel takes over the zoom; three seconds after the last notch autoplay eases back in
    const auto = smooth(3.0, 4.6, sinceScroll);
    manual = 1 - auto;
    scrollVel *= Math.exp(-dt * 3.2);
    zoomT = mod(zoomT + scrollVel * dt + auto * dt, 30);
    anim = mod(anim + dt, 30);
    // while autoplaying, the story clock and the looping life stay locked together
    if (auto >= 1) { let diff = mod(zoomT - anim + 15, 30) - 15; anim = mod(anim + clamp(diff, -dt * 0.35, dt * 0.35), 30); }
    if (actx && abuf && node) {
      const diff = Math.abs(mod(audioPos() - zoomT + 15, 30) - 15);
      if (diff > 0.35 && (Math.abs(scrollVel) < 0.6 || diff > 2.5)) playAudioFrom(zoomT);
    }
    renderFrame(zoomT, { anim, samples: 1 });
    stats.frames++;
    if (!stats.t0) stats.t0 = now;
    else if (now - stats.t0 > 1000) { stats.fps = stats.frames * 1000 / (now - stats.t0); stats.frames = 0; stats.t0 = now; }
  };

  // Draw one frame in every part of the dive while the loading bar is still up, so no shader is
  // compiled, and no texture uploaded, the first time the viewer gets there.
  const warmUp = async () => {
    // hand every material to the driver at once so the shaders compile side by side
    const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.01, 100);
    const scenes = [], loose = new Set();
    for (const bag of [GAL, SOLAR, PLANET, COAST, CITY, ROOM, MARBLE, POST]) {
      for (const v of Object.values(bag)) { if (v && v.isScene) scenes.push(v); else if (v && v.isMaterial) loose.add(v); }
    }
    const quads = new THREE.Scene();
    for (const m of loose) quads.add(new THREE.Mesh(FS_GEO, m));
    renderer.setRenderTarget(POST.scene);
    await Promise.all([...scenes, quads].map(s => renderer.compileAsync(s, cam).catch(() => {})));
    renderer.setRenderTarget(null);
    const times = [3.0, 5.2, 8.0, 12.0, 14.2, 16.0, 20.0, 22.6, 23.5, 26.0, 28.5, 1.2, 0];
    const bar = document.querySelector('#bar i');
    for (let i = 0; i < times.length; i++) {
      renderFrame(times[i], { samples: 1 });
      if (bar) bar.style.width = (70 + 30 * (i + 1) / times.length).toFixed(0) + '%';
      await nextTick();
    }
  };

  if (QS.has('debug')) window.__live = { state: () => ({ t: zoomT, anim, paused, started, audio: actx ? actx.state : null, level: abuf ? abuf.length : 0 }), seek: (t) => { zoomT = mod(t, 30); anim = zoomT; } };

  (async () => {
    const t0 = performance.now();
    audioPromise = renderAudioLoop({ channels: true });
    progressSpan = 0.7;
    await buildAll();
    const t1 = performance.now();
    await warmUp();
    const t2 = performance.now();
    await audioPromise;
    window.__loadMs = Math.round(performance.now() - t0);
    window.__loadParts = { build: Math.round(t1 - t0), warm: Math.round(t2 - t1), audioWait: Math.round(performance.now() - t2) };
    msg.textContent = 'Click to start';
    document.getElementById('bar').classList.add('hide');
    ui.style.pointerEvents = 'auto';
    ui.style.cursor = 'pointer';
    ui.addEventListener('click', begin);
    canvas.addEventListener('click', begin);
    requestAnimationFrame(loop);
  })().catch(e => { msg.textContent = 'could not start: ' + e.message; console.error(e); });

  addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!started) return;
    const px = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
    // wheel forward (up) dives in, like zooming a map; wheel back pulls out
    scrollVel = clamp(scrollVel - clamp(px, -300, 300) * 0.0125, -9, 9);
    lastScroll = performance.now();
    if (paused) { zoomT = mod(zoomT - clamp(px, -300, 300) * 0.004, 30); renderFrame(zoomT, { anim, samples: 1 }); }
  }, { passive: false });

  addEventListener('keydown', (e) => {
    if (e.code !== 'Space') return;
    e.preventDefault();
    if (!started) { begin(); return; }
    paused = !paused;
    last = null;
    if (actx) paused ? actx.suspend() : actx.resume();
  });
}

boot();

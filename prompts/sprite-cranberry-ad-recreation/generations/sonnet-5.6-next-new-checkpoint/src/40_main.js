// ===================== master clock, rendering and transport UI =====================
const view = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(1920, 1080, false);
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
STAGE.renderer = renderer;
const post = new Post(renderer);

const LOGO = {};
function logoTexture(t) {
  if (t < 662 / FPS) return null;
  const scale = t < 686 / FPS ? 1 / 1.4 : 1;
  if (!LOGO[scale]) {
    const tex = new THREE.CanvasTexture(logoCanvas(scale));
    tex.colorSpace = THREE.NoColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    LOGO[scale] = tex;
  }
  return LOGO[scale];
}

function shotIndexAt(t) {
  let i = 0;
  while (i + 1 < SHOTS.length && t >= SHOTS[i + 1].from - 1e-6) i++;
  return i;
}
function ensureBuilt(s) {
  STAGE.shot = s;
  if (!s.update) s.update = s.build();
  return s.update;
}

// Draw the exact frame for time t (seconds). `samples` > 1 accumulates motion blur across the shutter.
function renderAt(t, { samples = 1 } = {}) {
  t = clamp(t, 0, DURATION - 1e-4);
  const s = SHOTS[shotIndexAt(t)];
  const update = ensureBuilt(s);
  const frame = Math.floor(t * FPS + 1e-4);
  post.begin();
  let first = null;
  let shutter = 0.4;
  for (let i = 0; i < samples; i++) {
    const ts = Math.min(t + (i / samples) * (shutter / FPS), s.to - 1e-4);
    U.time.value = ts;
    for (const p of Object.values(CAST)) p.g.visible = false; // each shot shows only the puppets it poses
    const out = update(ts);
    if (i === 0) {
      first = out;
      shutter = out.shutter ?? 0.4;
    }
    if (samples > 1) {
      // sub-pixel jitter doubles as anti-aliasing
      const jx = ((i * 0.7548776662) % 1) - 0.5, jy = ((i * 0.5698402909) % 1) - 0.5;
      out.cam.setViewOffset(1920, 1080, jx, jy, 1920, 1080);
    }
    out.cam.updateProjectionMatrix();
    post.sample(out.scene, out.cam, out.dof, 1 / samples, i, out.over);
    if (samples > 1) out.cam.clearViewOffset();
  }
  post.finish(first.grade, frame, logoTexture(t));
}

// ---------- transport ----------
const playBtn = document.getElementById('play');
const scrub = document.getElementById('scrub');
const timeEl = document.getElementById('time');
const hud = document.getElementById('hud');
const ui = document.getElementById('ui');
const transport = { playing: false, t: 0, ctx: null, src: null, buffer: null, t0: 0, lastFps: 0, frames: 0, stamp: 0 };

function show(t) {
  renderAt(t, { samples: 1 });
  scrub.value = t;
  timeEl.textContent = `${t.toFixed(2)} / ${DURATION.toFixed(2)}`;
  if (hud.style.display === 'block') {
    const i = shotIndexAt(t);
    hud.textContent = `${SHOTS[i].name}\nt ${t.toFixed(3)} s   frame ${Math.floor(t * FPS)}\n${transport.playing ? transport.lastFps + ' fps' : 'paused'}`;
  }
}
function stopAudio() {
  if (transport.src) {
    transport.src.onended = null;
    transport.src.stop();
    transport.src = null;
  }
}
async function startAudio(from) {
  if (!transport.ctx) transport.ctx = new AudioContext();
  await transport.ctx.resume();
  if (!transport.buffer) transport.buffer = await renderSoundtrack();
  stopAudio();
  const src = transport.ctx.createBufferSource();
  src.buffer = transport.buffer;
  src.connect(transport.ctx.destination);
  src.start(0, from);
  transport.src = src;
  transport.t0 = transport.ctx.currentTime - from;
}
let raf = 0;
let lastShown = -1;
async function tick() {
  if (!transport.playing) return;
  let t = transport.ctx.currentTime - transport.t0;
  if (t >= DURATION) {
    await startAudio(0);
    t = 0;
  }
  const frame = Math.floor(Math.max(0, t) * FPS);
  if (frame !== lastShown) {
    lastShown = frame;
    show(frame / FPS);
    transport.frames++;
  }
  const now = performance.now();
  if (now - transport.stamp > 1000) {
    transport.lastFps = Math.round((transport.frames * 1000) / (now - transport.stamp));
    transport.frames = 0;
    transport.stamp = now;
  }
  raf = requestAnimationFrame(tick);
}
async function setPlaying(on) {
  if (on === transport.playing) return;
  if (on) {
    playBtn.textContent = 'Preparing…';
    await startAudio(transport.t >= DURATION - 0.05 ? 0 : transport.t);
    transport.playing = true;
    playBtn.textContent = 'Pause';
    lastShown = -1;
    transport.stamp = performance.now();
    tick();
  } else {
    transport.t = Math.min(DURATION - 1 / FPS, Math.max(0, transport.ctx.currentTime - transport.t0));
    transport.playing = false;
    cancelAnimationFrame(raf);
    stopAudio();
    playBtn.textContent = 'Play';
  }
}
playBtn.addEventListener('click', () => setPlaying(!transport.playing));
scrub.addEventListener('input', async () => {
  const was = transport.playing;
  if (was) await setPlaying(false);
  transport.t = parseFloat(scrub.value);
  show(transport.t);
});
addEventListener('keydown', (e) => {
  if (e.key === 'h' || e.key === 'H') {
    hud.style.display = hud.style.display === 'block' ? 'none' : 'block';
    show(transport.playing ? parseFloat(scrub.value) : transport.t);
  } else if (e.code === 'Space') {
    e.preventDefault();
    setPlaying(!transport.playing);
  } else if ((e.code === 'ArrowRight' || e.code === 'ArrowLeft') && !transport.playing) {
    transport.t = clamp(transport.t + (e.code === 'ArrowRight' ? 1 : -1) / FPS, 0, DURATION - 1 / FPS);
    show(transport.t);
  }
});
let idleTimer = 0;
addEventListener('mousemove', () => {
  ui.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => transport.playing && ui.classList.add('idle'), 2200);
});

window.DURATION = DURATION;
window.renderAt = renderAt;
window.SHOT_LIST = () => SHOTS.map((s) => ({ name: s.name, from: s.from, to: s.to }));

const capture = new URLSearchParams(location.search).has('capture');
window.ready = (async () => {
  const bar = document.querySelector('#bar i');
  for (let i = 0; i < SHOTS.length; i++) {
    bar.style.width = `${((i + 0.5) / SHOTS.length) * 100}%`;
    if (!capture) await new Promise((r) => setTimeout(r, 0));
    ensureBuilt(SHOTS[i]);
    const { from, to } = SHOTS[i];
    for (const u of [0.003, 0.28, 0.52, 0.74, 0.985]) renderAt(from + (to - from) * u);
  }
  document.getElementById('loading').style.display = 'none';
  if (capture) ui.style.display = 'none';
  playBtn.disabled = false;
  show(0);
  return true;
})();

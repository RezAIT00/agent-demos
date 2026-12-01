/* =====================================================================
   Boot, renderAt(t), and the interactive player.
   ===================================================================== */
const params = new URLSearchParams(location.search);
const CAPTURE = params.has('capture') || navigator.webdriver === true;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true, stencil: false });
renderer.autoClear = false;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(1);

const loadEl = document.getElementById('load');
const tick = (msg) => { if (loadEl) loadEl.textContent = msg; return new Promise((r) => (CAPTURE ? r() : setTimeout(r, 30))); };

let journey, pipeline, WORLDS;
const stats = {};

function captureReflection(world, ch, tm) {
  const rt = new THREE.WebGLCubeRenderTarget(384, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cc = new THREE.CubeCamera(ch.r * 1.9, 420, rt);
  cc.position.copy(ch.pos); cc.updateMatrixWorld(true);
  world.update(tm);
  renderer.autoClear = true;
  cc.update(renderer, world.scene);
  renderer.autoClear = false;
  return rt.texture;
}

async function boot() {
  const builders = [buildVoid, buildFuture, buildModern, buildIndustrial, buildMedieval, buildStone];
  const names = ['the void', 'the far future', 'the present day', 'the age of industry', 'the middle ages', 'the stone age'];
  WORLDS = [];
  for (let i = 0; i < builders.length; i++) {
    await tick(`building ${names[i]}…`);
    const t0 = performance.now();
    WORLDS.push(builders[i](i));
    stats[names[i]] = Math.round(performance.now() - t0);
  }
  await tick('lighting the worlds…');
  journey = new Journey(WORLDS);
  pipeline = new Pipeline(renderer, WORLDS);
  pipeline.path = journey;
  resize();
  let tp = performance.now();
  for (const w of WORLDS) { w.unifyLights(); buildEnv(renderer, w, w.look.envInt); }
  stats.env = Math.round(performance.now() - tp); tp = performance.now();
  /* compile shaders in parallel (KHR_parallel_shader_compile) before the first draw */
  const cam0 = new THREE.PerspectiveCamera(55, 16 / 9, 0.3, 400);
  for (let i = 0; i < WORLDS.length; i++) {
    await tick(`compiling ${names[i]}…`);
    renderer.setRenderTarget(pipeline.slot(1).scene);
    await renderer.compileAsync(WORLDS[i].scene, cam0);
    renderer.setRenderTarget(pipeline.slot(1).out);
    await renderer.compileAsync(WORLDS[i].fx, cam0);
  }
  renderer.setRenderTarget(null);
  stats.compile = Math.round(performance.now() - tp); tp = performance.now();
  for (let k = 0; k < WORLDS.length - 1; k++) {
    const w = WORLDS[k];
    w.child.refl = captureReflection(w, w.child, T_CROSS[k + 1] - 2.2);
    stats['refl' + k] = Math.round(performance.now() - tp); tp = performance.now();
  }
}

function resize() {
  let W, H, ss;
  if (CAPTURE) { W = +(params.get('w') || 1920); H = +(params.get('h') || 1080); ss = +(params.get('ss') || 2); }
  else {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = window.innerWidth, ch = window.innerHeight;
    const maxW = +(params.get('w') || 1920);
    const k = Math.min(dpr, maxW / Math.max(cw, 1));
    W = Math.max(2, Math.round(cw * k)); H = Math.max(2, Math.round(ch * k)); ss = +(params.get('ss') || 1);
  }
  pipeline.setSize(W, H, ss);
}

let frameStamp = 0;
function renderFrame(t, look = null) {
  t = clamp(t, 0, DURATION);
  pipeline.stamp = ++frameStamp;
  const pose = journey.eval(t);
  if (look) { pose.yaw += look.yaw; pose.pitch = clamp(pose.pitch + look.pitch, -1.45, 1.45); }
  const k = pose.k;
  let outer = null; const see = journey.seeAmount(k, t);
  if (k > 0 && see > 0.004) outer = pipeline.renderWorld(k - 1, journey.toParent(pose, k), 0, t, { noPortal: true, noFx: true });
  const host = pipeline.renderWorld(k, pose, 1, t, { outer: outer ? outer.texture : null, see });
  postFrame(host, t, pose, k);
}
function postFrame(host, t, pose, k) {
  const cr = journey.crossing(t);
  /* per-world lens settings blend across each pane */
  const L = WORLDS[k].look;
  let bloom = L.bloom, thresh = L.bloomThresh, vig = L.vignette, glint = L.glintCol;
  if (cr.j > 0 && Math.abs(cr.tau) < 0.8) {
    const a = WORLDS[cr.j - 1].look, b = WORLDS[cr.j].look, w = smooth(-0.75, 0.75, cr.tau);
    bloom = lerp(a.bloom, b.bloom, w); thresh = lerp(a.bloomThresh, b.bloomThresh, w); vig = lerp(a.vignette, b.vignette, w);
    glint = [lerp(a.glintCol[0], b.glintCol[0], w), lerp(a.glintCol[1], b.glintCol[1], w), lerp(a.glintCol[2], b.glintCol[2], w)];
  }
  let near = 1e3; for (let i = 1; i < T_CROSS.length - 1; i++) near = Math.min(near, Math.abs(t - T_CROSS[i]));
  pipeline.post(host, pipeline.cams[1], {
    bloom, thresh, vig, glint, K: cr.K, tau: cr.tau, focus: pose.focus, aper: pose.ap * smooth(0.3, 1.25, near),
    frame: Math.round(t * 60), fade: smooth(-0.85, 0.45, t)
  });
}

/* free camera used while art-directing a single world */
window.debugView = (k, pos, lookAt, fov = 55, t = 8, withOuter = false) => {
  pipeline.stamp = ++frameStamp;
  const p = V3(...pos), d = V3(...lookAt).sub(p); const [yaw, pitch] = yawPitch(d);
  const pose = { k, pos: p, yaw, pitch, fov, roll: 0, focus: d.length(), ap: 0 };
  const host = pipeline.renderWorld(k, pose, 1, t, {});
  const L = WORLDS[k].look;
  pipeline.post(host, pipeline.cams[1], { bloom: L.bloom, thresh: L.bloomThresh, vig: L.vignette, glint: L.glintCol, K: 0, tau: 0, focus: d.length(), aper: 0, frame: Math.round(t * 60), fade: 1 });
};

window.__ready = (async () => {
  try {
    await boot();
  } catch (e) {
    if (loadEl) loadEl.textContent = 'failed: ' + e.message;
    throw e;
  }
  window.renderAt = (t) => { renderFrame(t); };
  window.__stats = () => ({ build: stats, tris: WORLDS.map((w) => { let n = 0; w.scene.traverse((o) => { if (o.isMesh && o.geometry) { const g = o.geometry; const c = g.index ? g.index.count : g.attributes.position.count; n += (c / 3) * (o.isInstancedMesh ? o.count : 1); } }); return Math.round(n); }) });
  window.__journey = journey; window.__worlds = WORLDS; window.__pipeline = pipeline;
  if (loadEl) loadEl.remove();
  if (CAPTURE) { renderFrame(0); return true; }
  startPlayer();
  return true;
})();

function startPlayer() {
  let t = +(params.get('t') || 0), playing = !params.has('paused'), last = null, dirty = true;
  const look = { yaw: 0, pitch: 0 }; let dragging = false, px = 0, py = 0, idle = 0;
  const hint = document.getElementById('hint'), bar = document.getElementById('bar');
  if (hint) { hint.classList.add('show'); setTimeout(() => hint.classList.remove('show'), 6000); }
  window.addEventListener('resize', () => { resize(); dirty = true; });
  window.addEventListener('wheel', (e) => { e.preventDefault(); t = clamp(t + clamp(e.deltaY, -240, 240) * 0.0028, 0, DURATION); dirty = true; }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); if (!playing && t >= DURATION - 0.01) t = 0; playing = !playing; }
    else if (e.code === 'ArrowRight' || e.code === 'ArrowUp') { e.preventDefault(); t = clamp(t + (e.shiftKey ? 2 : 0.35), 0, DURATION); }
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowDown') { e.preventDefault(); t = clamp(t - (e.shiftKey ? 2 : 0.35), 0, DURATION); }
    else if (e.code === 'Home') t = 0;
    else if (e.code === 'End') t = DURATION;
    else return;
    dirty = true;
  });
  canvas.addEventListener('pointerdown', (e) => { dragging = true; px = e.clientX; py = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', () => { dragging = false; idle = 0; });
  canvas.addEventListener('pointercancel', () => { dragging = false; idle = 0; });
  canvas.addEventListener('pointermove', (e) => { if (!dragging) return; look.yaw += (e.clientX - px) * 0.0042; look.pitch = clamp(look.pitch + (e.clientY - py) * 0.0036, -1.1, 1.1); px = e.clientX; py = e.clientY; dirty = true; });
  const loop = (now) => {
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05); last = now;
    if (playing) { t += dt; if (t >= DURATION) { t = DURATION; playing = false; } dirty = true; }
    if (!dragging && (look.yaw || look.pitch)) {
      idle += dt;
      if (idle > 1.6 && playing) { const k = Math.exp(-dt * 1.8); look.yaw *= k; look.pitch *= k; if (Math.abs(look.yaw) + Math.abs(look.pitch) < 0.002) look.yaw = look.pitch = 0; }
    }
    if (dirty) { renderFrame(t, look); dirty = false; if (bar) bar.style.transform = `scaleX(${t / DURATION})`; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

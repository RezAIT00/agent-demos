// ───────────────────────────── assembly + main loop ─────────────────────────────
const STATIC = [];
const addStatic = (vox, pos = [0, 0, 0], rotY = 0, opts = {}) => { STATIC.push({ vox, pos, rotY, opts }); return vox; };
let scene, fxScene;

async function main() {
  const canvas = document.getElementById('c');
  const loading = document.getElementById('loading');
  if (RENDER_MODE && loading) loading.remove();
  const tick = () => new Promise((r) => setTimeout(r, 0));
  await tick();

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: RENDER_MODE, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.localClippingEnabled = true;

  scene = new THREE.Scene();
  fxScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(VIEW.fov, 1, 100, 2400);
  const sky = makeSkyBackground();
  scene.add(sky);
  const env = makeEnvironment(renderer);
  scene.environment = env;
  scene.environmentIntensity = 0.5;
  const lights = makeLights(scene);

  initMaterials();
  const timings = {};
  const step = async (name, fn) => {
    const t0 = performance.now();
    fn();
    timings[name] = Math.round(performance.now() - t0);
    await tick();
  };

  await step('terrain', () => { addStatic(buildTerrain()); reserveLandmarks(); maskPath(RAIL, 3.6, 4); maskPath(MONO, 2.4, 4); });
  for (const [name, fn] of BUILDERS) await step(name, fn);
  await step('lightgrid', buildLightGrid);
  for (let i = 0; i < STATIC.length; i++) {
    const s = STATIC[i];
    await step('mesh' + i, () => { scene.add(voxMesh(s.vox, { pos: s.pos, rotY: s.rotY, bake: true, ...s.opts })); s.vox.chunks.clear(); });
  }
  const water = buildWaterMesh();
  scene.add(water);

  const pipeline = new Pipeline(renderer, scene, fxScene, camera, sky, lights.sun);
  pipeline.water = water;

  const frame = (t, samples) => {
    t = ((t % T_LOOP) + T_LOOP) % T_LOOP;
    if (T_LOOP - t < 1e-6) t = 0;
    U.uTime.value = t;
    for (const fn of ANIM) fn(t);
    poseCamera(camera, t);
    if (camera.aspect < 1 && !window.__debugCam) {
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(VIEW.fov / 2)) / camera.aspect));
      camera.updateProjectionMatrix();
    }
    pipeline.render(samples);
  };

  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  window.__stats = () => ({ guests: window.__guests });
  window.__info = {
    guests: window.__guests,
    gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown',
    faces: VOXEL_FACES, timings,
  };

  if (RENDER_MODE) {
    const size = +(params.get('size') || 1080);
    const ss = +(params.get('ss') || 2);
    const samples = +(params.get('samples') || 12);
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    renderer.setSize(size, size, false);
    camera.aspect = 1;
    pipeline.setSize(size, size, ss, 0);
    window.renderAt = (t) => { frame(t, samples); };
    window.__canvas = canvas;
    window.__three = { renderer, scene, camera };
    frame(0, samples);
    window.__ready = true;
  } else {
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      let w = Math.max(320, window.innerWidth), h = Math.max(320, window.innerHeight);
      const k = Math.min(1, Math.sqrt((1920 * 1200) / (w * h * dpr * dpr)));
      const pw = Math.round(w * dpr * k), ph = Math.round(h * dpr * k);
      renderer.setSize(pw, ph, false);
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      camera.aspect = pw / ph;
      pipeline.setSize(pw, ph, 1, 4);
    };
    resize();
    window.addEventListener('resize', resize);
    const start = performance.now();
    const loop = (now) => { frame((now - start) / 1000, 1); requestAnimationFrame(loop); };
    frame(0, 1);
    if (loading) loading.remove();
    requestAnimationFrame(loop);
  }
}

main().catch((e) => {
  console.error(e);
  window.__error = String(e && e.stack || e);
  const l = document.getElementById('loading');
  if (l) l.textContent = 'Error: ' + e.message;
});

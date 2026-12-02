// ---------------------------------------------------------------------------
// Boot.
// ---------------------------------------------------------------------------
const APP = {};
const bootMsg = s => { const e = document.getElementById('boot-msg'); if (e) e.textContent = s; };
const yieldUI = () => new Promise(r => setTimeout(r, 0));

function initRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.outputColorSpace = THREE.LinearSRGBColorSpace;
  r.autoClear = false;
  r.sortObjects = true;
  r.info.autoReset = false;
  const gl = r.getContext();
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('EXT_color_buffer_float is required');
  gl.getExtension('OES_texture_float_linear');
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  APP.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
  return r;
}

async function boot() {
  const canvas = document.getElementById('view');
  renderer = initRenderer(canvas);
  APP.canvas = canvas;
  bootMsg('weaving textures'); await yieldUI();
  bakeTextures();
  U.uNoiseTex.value = TEX.noise; U.uWoodTex.value = TEX.wood; U.uGrimeTex.value = TEX.grime;
  U.uCanvasTex.value = TEX.canvas; U.uFoamTex.value = TEX.foam; U.uRippleTex.value = TEX.ripple;
  bootMsg('raising the sky'); await yieldUI();
  APP.sky = new SkySystem(QUALITY.high);
  bootMsg('filling the ocean'); await yieldUI();
  APP.oceanSim = new OceanSim();
  APP.ocean = new OceanRender();
  APP.waves = new WaveCPU();
  APP.world = new World();
  bootMsg('building the Storm Petrel'); await yieldUI();
  if (typeof buildScene === 'function') await buildScene(APP);
  APP.pipe = new Pipeline(APP.world, APP.sky, APP.ocean);
  APP.post = new Post();
  APP.director = new Director(APP);
  await APP.director.init();
  console.log('SP: gpu ' + APP.gpu);
  APP.renderer = renderer;
  window.SP = APP;      // handle used by the test suite
  if (/[?&]bench/.test(location.search)) { bootMsg('warming the shaders'); await window.__warmup(); }
  window.__ready = true;
  window.__gpu = APP.gpu;
  document.getElementById('boot').classList.add('done');
  APP.director.start();
}

boot().catch(e => { console.error(e.stack || e); window.__bootError = String(e.stack || e); bootMsg('could not start: ' + e.message); });

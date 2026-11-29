/* ================= bootstrap, frame function, real-time loop, orbit camera ================= */
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: CAPTURE });
renderer.setPixelRatio(1);
if (CAPTURE) { renderer.setSize(OUT_W, OUT_H, false); renderer.domElement.style.width = OUT_W + 'px'; renderer.domElement.style.height = OUT_H + 'px'; }
else renderer.setSize(OUT_W, OUT_H);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x000000, 0.0001);   // only enables the fog code path; colour/density come from U.uFogD + sky cube
const camera = new THREE.PerspectiveCamera(30, OUT_W / OUT_H, 0.1, 1e5);
camera.position.set(0, 0, 3000);

let ORBIT = false, controls = null;
const rt0 = { ready: false };

async function init() {
  const cloudScale = CAPTURE ? Math.min(1.5, SS) : 0.6;
  buildSkyPass(renderer, Math.round(OUT_W * cloudScale), Math.round(OUT_H * cloudScale));
  worldSky.envInt = buildInteriorEnv(renderer);
  scene.add(worldSky.quad);
  scene.environment = worldSky.envExt;
  if (typeof buildLevScene === 'function') buildLevScene(scene);
  buildPost(renderer, scene, camera);
  POST.scenePass.pre = (r) => { if (U.uInterior.value < 0.999) { r.setRenderTarget(worldSky.rt); r.setClearColor(0x000000, 1); r.clear(); r.render(worldSky.cloudScene, worldSky.cloudCam); } };
  rt0.ready = true;
}

function applySkyUniforms(t) {
  const u = worldSky.uni;
  camera.updateMatrixWorld(true);
  u.uCamPos.value.copy(camera.position); u.uCamWorld.value.copy(camera.matrixWorld);
  u.uTanFov.value = Math.tan(THREE.MathUtils.degToRad(camera.fov) * 0.5); u.uAspect.value = camera.aspect;
  u.uOff.value.set(SEA_SPEED * t, 0, 0);
}

let currentT = 0;
function renderFrameAt(t) {
  currentT = t;
  U.uTime.value = t;
  if (typeof setupFrame === 'function') setupFrame(t); else defaultCamera(t);
  applySkyUniforms(t);
  U.uCamRot.value.setFromMatrix4(camera.matrixWorld);
  POST.uni.uFrame.value = Math.floor(t * 24.0) * 1.0 + (CAPTURE ? 0 : 0);
  POST.uni.uNear.value = camera.near; POST.uni.uFar.value = camera.far;
  POST.composer.render();
}
function defaultCamera(t) {
  const c = Q.get('cam');
  const v = c ? c.split(',').map(Number) : [-300, 260, 2900, 0, -60, 0, 32];
  camera.position.set(v[0], v[1], v[2]); camera.lookAt(v[3], v[4], v[5]); camera.fov = v[6] || 30; camera.updateProjectionMatrix();
  camera.near = 1; camera.far = 100000; camera.updateProjectionMatrix();
  U.uInterior.value = 0; U.uFogD.value = 0.0002;
  POST.uni.uFocus.value = 2800; POST.uni.uFN.value = 11;
}

window.__renderFrame = async (t) => {
  if (!rt0.ready) await window.__ready;
  renderFrameAt(t);
  renderer.getContext().finish();
  return true;
};
window.__ready = init().then(() => { window.__info = { renderer: (() => { const gl = renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; })(), ss: SS, w: OUT_W, h: OUT_H, gears: KEEP.gearCount, gearTris: Math.round(KEEP.gearTris || 0), buildings: KEEP.cityBuildings, portholes: KEEP.portholes, birds: FLOCK.N + FLOCK.NA, lanterns: LANT.count }; return true; });

if (!CAPTURE) {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'o' || e.key === 'O') {
      ORBIT = !ORBIT;
      if (ORBIT) { camera.near = 1; camera.far = 120000; camera.fov = 40; camera.updateProjectionMatrix(); controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.target.set(0, 0, 0); controls.update(); }
      else if (controls) { controls.dispose(); controls = null; }
      document.getElementById('hint').style.opacity = ORBIT ? '1' : '.65';
    }
  });
  window.addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (POST.composer) POST.composer.setSize(innerWidth, innerHeight); });
  window.__ready.then(() => {
    let t0 = null;
    const loop = (ts) => {
      if (t0 === null) t0 = ts;
      const t = ((ts - t0) / 1000) % DURATION;
      if (controls) controls.update();
      renderFrameAt(t);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

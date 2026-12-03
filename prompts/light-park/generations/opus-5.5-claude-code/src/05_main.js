
// ============================================================================
//  CAMERA, POST-PROCESSING, renderAt(t)
// ============================================================================
const CAM_T0 = new THREE.Vector3(0, 3.5, 6), CAM_T1 = new THREE.Vector3(1, 9.5, 8);
function camAt(t, pos, tgt) {
  const u = clamp(t / DUR);
  const e = 0.35 * u + 0.65 * (u * u * (3 - 2 * u));
  const az = THREE.MathUtils.degToRad(-16 + 30 * e);
  const el = THREE.MathUtils.degToRad(22 - 7 * e);
  const dist = lerp(176, 122, e);
  tgt.lerpVectors(CAM_T0, CAM_T1, e);
  pos.set(tgt.x + Math.sin(az) * Math.cos(el) * dist, tgt.y + Math.sin(el) * dist, tgt.z + Math.cos(az) * Math.cos(el) * dist);
}
// place the moon in the upper-left of the opening frame
(() => {
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  camAt(0, p, q);
  const f = q.sub(p).normalize();
  const yaw = Math.atan2(f.x, f.z) + THREE.MathUtils.degToRad(23);
  const pitch = Math.asin(f.y) + THREE.MathUtils.degToRad(15.5);
  MOON_DIR.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).normalize();
  moon.position.copy(MOON_DIR).multiplyScalar(MOON_DIST);
  moonHalo.position.copy(MOON_DIR).multiplyScalar(MOON_DIST * 1.01);
  MOONLIGHT_DIR.set(MOON_DIR.x, 0.62, MOON_DIR.z).normalize();
  moonLight.position.copy(MOONLIGHT_DIR).multiplyScalar(170);
})();
// the moon is effectively at infinity: keep it framed upper-left while the camera orbits,
// drifting a few degrees so it still feels anchored in the sky
function placeMoon(t, cp, ct) {
  const f = _mf.subVectors(ct, cp).normalize();
  const u = clamp(t / DUR);
  const yaw = Math.atan2(f.x, f.z) + THREE.MathUtils.degToRad(23 - 4 * u);
  const pitch = Math.asin(f.y) + THREE.MathUtils.degToRad(15.5 - 1.5 * u);
  MOON_DIR.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).normalize();
  moon.position.copy(MOON_DIR).multiplyScalar(MOON_DIST);
  moonHalo.position.copy(MOON_DIR).multiplyScalar(MOON_DIST * 1.01);
}
const _mf = new THREE.Vector3();

// build all static batches now that every installation has registered its parts
SB_VOX.build(); SB_MET.build(); SB_LEAF.build();
BULBS.build(); LANTS.build();
const BULB_SETS = [BULBS, LANTS, WBULB, CAR_BULB];

// post-processing
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(BW, BH, { type: THREE.HalfFloatType, samples: 4 }));
composer.setPixelRatio(SS);
composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(BW, BH), 0.5, 0.42, 1.0);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const _cp = new THREE.Vector3(), _ct = new THREE.Vector3();
const DEBUG_CAMT = QS.has('camt') ? +QS.get('camt') : null;
const DEBUG_CAM = QS.has('cam') ? QS.get('cam').split(',').map(Number) : null;
function renderAt(t) {
  t = clamp(+t || 0, 0, DUR);
  U.uTime.value = t; WU.uTime.value = t;
  camAt(DEBUG_CAMT !== null ? DEBUG_CAMT : t, _cp, _ct);
  if (DEBUG_CAM) { _cp.set(DEBUG_CAM[0], DEBUG_CAM[1], DEBUG_CAM[2]); _ct.set(DEBUG_CAM[3], DEBUG_CAM[4], DEBUG_CAM[5]); }
  camera.position.copy(_cp); camera.lookAt(_ct); camera.updateMatrixWorld();
  skyGroup.position.copy(camera.position);
  placeMoon(t, _cp, _ct);
  moon.quaternion.copy(camera.quaternion); moonHalo.quaternion.copy(camera.quaternion);
  LM.begin(); SPR_GLOW.begin(); SPR_SPARK.begin(); SPR_SMOKE.begin();
  for (const l of PL) l.intensity = 0;
  for (let i = 0; i < 10; i++) WU.uWakes.value[i].set(0, 0, 0, 0);
  for (const f of UPDATERS) f(t);
  LM.end(); SPR_GLOW.end(); SPR_SPARK.end(); SPR_SMOKE.end();
  for (const b of BULB_SETS) b.flush();
  renderer.setRenderTarget(lmRT);
  renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false);
  renderer.render(lmScene, lmCam);
  renderer.setRenderTarget(null);
  renderer.setClearColor(0x000000, 1);
  composer.render();
}
window.renderAt = renderAt;
window.DURATION = DUR; window.FPS = FPS;

// capture helper: render one frame, box-downsample the supersampled canvas, return PNG
const capCanvas = document.createElement('canvas'); capCanvas.width = W; capCanvas.height = H;
const capCtx = capCanvas.getContext('2d');
capCtx.imageSmoothingEnabled = true; capCtx.imageSmoothingQuality = 'high';
window.captureFrame = (t) => {
  renderAt(t);
  capCtx.clearRect(0, 0, W, H);
  capCtx.drawImage(renderer.domElement, 0, 0, W, H);
  return capCanvas.toDataURL('image/png');
};
(() => {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  window.__gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
})();

renderer.compile(scene, camera);
renderAt(0); renderAt(0.5);
window.__ready = true;
window.__stats = { tris: renderer.info.render.triangles, calls: renderer.info.render.calls, people: PEOPLE_B.n, bulbs: BULBS.count, lm: LM.n };

if (!CAPTURE) {
  const t0 = performance.now();
  const loop = () => { renderAt(((performance.now() - t0) / 1000) % DUR); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

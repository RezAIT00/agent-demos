// ===================== assemble =====================
plantTrees();
const VOX = meshGrid();
finalizeStatic();

// ===================== camera =====================
const PIVOT = new THREE.Vector3(-2, 4, -34);
const STEWARD_C = ST_C.clone();
const CAM = { dist: +(Q.get('dist') || 470), el: +(Q.get('el') || 22) * DEG, top: +(Q.get('top') || 4) * DEG, bot: +(Q.get('bot') || -36) * DEG, swing: 20 * DEG };
const _tgt = new THREE.Vector3();
function cameraAt(t) {
  camera.up.set(0, 1, 0);
  if (DEBUG_CAM === 'top') {
    camera.fov = 30; camera.position.set(-6, 950, -34); camera.up.set(0, 0, -1); camera.lookAt(-6, 0, -34);
    camera.updateProjectionMatrix(); return;
  }
  if (Q.get('lx')) {                                       // debug close-up: ?lx=&ly=&lz=&ld=&az=
    const a = (+(Q.get('az') || 0)) * DEG, d = +(Q.get('ld') || 80), el = (+(Q.get('lel') || 25)) * DEG;
    _tgt.set(+Q.get('lx'), +(Q.get('ly') || 10), +(Q.get('lz') || 0));
    camera.fov = 30;
    camera.position.set(_tgt.x + Math.sin(a) * Math.cos(el) * d, _tgt.y + Math.sin(el) * d, _tgt.z + Math.cos(a) * Math.cos(el) * d);
    camera.lookAt(_tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); return;
  }
  const a = osc(t, 1) * CAM.swing + (+(Q.get('az') || 0)) * DEG;
  const push = 0.5 - 0.5 * Math.cos(TAU * t / LOOP);
  const dist = CAM.dist * (1 - 0.045 * push);
  _tgt.copy(PIVOT).lerp(STEWARD_C, 0.05 * push);
  camera.position.set(_tgt.x + Math.sin(a) * Math.cos(CAM.el) * dist, _tgt.y + Math.sin(CAM.el) * dist, _tgt.z + Math.cos(a) * Math.cos(CAM.el) * dist);
  camera.lookAt(_tgt.x, camera.position.y, _tgt.z);        // level camera ...
  const f = 2 / (Math.tan(CAM.top) - Math.tan(CAM.bot));
  camera.fov = 2 * Math.atan(1 / f) / DEG;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[9] = f * Math.tan(CAM.top) - 1;   // ... with a lens shift: verticals stay vertical
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}

// ===================== frame =====================
function renderFrame(t) {
  const tt = ((t % LOOP) + LOOP) % LOOP;
  U_TIME.value = tt;
  cameraAt(tt);
  for (const f of ANIM) f(tt);
  composer.render();
}
window.renderAt = t => { renderFrame(t); return true; };
let _prevPix = null, _dbgCtx = null;
window.__diff = () => {   // debug: compare the current output frame against the previous call's frame
  if (!_dbgCtx) { const c = document.createElement('canvas'); c.width = VW; c.height = VH; _dbgCtx = c.getContext('2d', { willReadFrequently: true }); }
  _dbgCtx.drawImage(canvas, 0, 0);
  const d = _dbgCtx.getImageData(0, 0, VW, VH).data;
  let n = 0, mx = 0, sx = 0, sy = 0;
  if (_prevPix) for (let i = 0; i < d.length; i += 4) {
    const e = Math.max(Math.abs(d[i] - _prevPix[i]), Math.abs(d[i + 1] - _prevPix[i + 1]), Math.abs(d[i + 2] - _prevPix[i + 2]));
    if (e > 0) { n++; mx = Math.max(mx, e); sx += (i / 4) % VW; sy += Math.floor(i / 4 / VW); }
  }
  _prevPix = d.slice();
  return { n, mx, cx: n ? Math.round(sx / n) : -1, cy: n ? Math.round(sy / n) : -1 };
};
STATS.buildMs = Math.round(performance.now() - T_BUILD0);
renderFrame(0);
window.__buildMs = STATS.buildMs;
window.__stats = STATS;
window.__ready = true;
if (!RENDER) {
  const t0 = performance.now();
  const loop = () => { renderFrame(((performance.now() - t0) / 1000) % LOOP); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  addEventListener('resize', () => location.reload());
}

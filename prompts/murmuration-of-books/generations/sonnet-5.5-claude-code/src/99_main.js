/* =====================================================================
   Boot, public API and live playback
   ===================================================================== */
function fitCanvas() {
  const el = renderer.domElement;
  const s = Math.min(innerWidth / 16, innerHeight / 9);
  el.style.width = Math.round(s * 16) + 'px';
  el.style.height = Math.round(s * 9) + 'px';
}
addEventListener('resize', fitCanvas);

const CAPTURE_QUALITY = {
  w: 1920, h: 1080, ss: Number(PARAMS.get('ss') || 2), samples: Number(PARAMS.get('samples') || 0),
  volSteps: 48, dofStep: 1.05,
};
let qualityMode = '';
function useQuality(mode, liveW) {
  const key = mode + (liveW || '');
  if (qualityMode === key) return;
  qualityMode = key;
  if (mode === 'capture') setQuality(CAPTURE_QUALITY);
  else setQuality({ w: liveW, h: Math.round(liveW * 9 / 16), ss: 1, samples: 1, volSteps: 22, dofStep: 2.2 });
  fitCanvas();
}

async function boot() {
  const t0 = performance.now();
  G.uNoise.value = makeNoiseTexture();
  G.uNoise3.value = makeNoise3Texture();
  const spine = makeSpineAtlas();
  const heroTex = { cover: makeHeroCover(), spine: makeHeroSpine() };
  const pageTex = makeLastPage();
  await yieldNow();

  camSpline = buildCameraSpline();
  buildGuide();
  buildHeroPath();

  buildLibrary();
  buildFloor();
  bakeLightField();
  await yieldNow();

  buildFlockData();                       /* decides which shelf books will wake */
  const shelfGeo = shelfBookGeometry();
  const shelfMat = mat({ vertexShader: SHELF_VERT, fragmentShader: SHELF_FRAG, uniforms: { uSpine: { value: spine } } });
  for (const chunk of bookChunks) if (chunk.length) interior.add(bookChunkMesh(chunk, shelfMat, shelfGeo));
  scene.add(interior);
  await yieldNow();

  buildFlockCompute();
  buildFlockMesh(spine);
  buildSprites();
  buildSky();
  buildDome();
  buildClouds();
  buildExterior();
  buildFlames();
  buildMotes();
  buildHeroBook(heroTex);
  buildLoosePages();
  buildLastPageMesh(pageTex);
  buildPostMaterials();
  await yieldNow();

  useQuality('capture');
  /* warm every shader so the first requested frame is already complete */
  for (const t of [11.0, 30.0, 39.0, 45.0, 58.5]) drawFrame(t, false);
  window.__STATS__ = {
    shelfBooks: bookChunks.reduce((a, c) => a + c.length, 0), flyingBooks: NB, candles: candles.length,
    handwritingFont: pageTex.userData.family, bootMs: Math.round(performance.now() - t0),
  };
}

let externalControl = CAPTURE;
const ready = boot();

window.renderAt = function (t) {
  externalControl = true;
  document.getElementById('veil').classList.add('gone');
  useQuality('capture');
  drawFrame(t, true);
};
let audioPromise = null;
const soundtrack = () => (audioPromise || (audioPromise = ready.then(synthSoundtrack)));
window.renderAudio = () => soundtrack().then(wavBytes);

/* helpers used by capture.mjs */
let grabBuf = null;
window.__captureFrame = async function (t, url) {
  window.renderAt(t);
  if (!grabBuf) grabBuf = new Uint8Array(Q.w * Q.h * 4);
  readFrame(grabBuf);
  const r = await fetch(url, { method: 'POST', body: grabBuf, headers: { 'content-type': 'application/octet-stream' } });
  if (!r.ok) throw new Error('frame upload failed ' + r.status);
};
window.__gpuInfo = () => {
  const ext = GL.getExtension('WEBGL_debug_renderer_info');
  return ext ? GL.getParameter(ext.UNMASKED_RENDERER_WEBGL) : GL.getParameter(GL.RENDERER);
};
window.__camera = (t) => { const c = cameraAt(t); return { pos: c.pos.toArray(), tgt: c.tgt.toArray(), fov: c.fov }; };

/* ---------- live playback ---------- */
ready.then(async () => {
  window.__SCENE_READY__ = true;
  const veil = document.getElementById('veil');
  if (CAPTURE) { veil.classList.add('gone'); drawFrame(0, true); return; }
  let liveW = Math.min(1600, Math.max(960, Math.round(Math.min(innerWidth, innerHeight * 16 / 9) * devicePixelRatio / 16) * 16));
  const buffer = await soundtrack();
  if (externalControl) return;
  useQuality('live', liveW);
  drawFrame(3.0, true);
  veil.classList.remove('loading');
  veil.addEventListener('click', () => {
    veil.classList.add('gone');
    const actx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SR });
    const src = actx.createBufferSource();
    src.buffer = buffer; src.loop = true; src.connect(actx.destination);
    const start = actx.currentTime + 0.12;
    src.start(start);
    let last = performance.now(), slow = 0;
    const tick = (now) => {
      if (externalControl) { src.stop(); return; }
      const dt = now - last; last = now;
      slow = slow * 0.95 + (dt > 42 ? 0.05 : 0);
      if (slow > 0.6 && liveW > 960) { liveW = liveW > 1280 ? 1280 : 960; slow = 0; }
      useQuality('live', liveW);
      const latency = actx.outputLatency || actx.baseLatency || 0;
      const t = Math.max(0, actx.currentTime - start - latency) % DUR;
      drawFrame(t, true);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, { once: true });
}).catch((e) => { console.error('BOOT FAILED', e && e.stack || e); window.__SCENE_ERROR__ = String(e && e.stack || e); });

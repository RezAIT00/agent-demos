// ============================================================================
// MAIN: timeline, camera on ones, drawings on twos, renderAt / renderAudio,
// the live player.
// ============================================================================
if (RENDER_MODE) document.body.classList.add('render');
const stage = document.getElementById('stage');
if (RENDER_MODE) { stage.style.width = W + 'px'; stage.style.height = H + 'px'; }
const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, preserveDrawingBuffer: RENDER_MODE, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.autoClear = true;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
stage.insertBefore(renderer.domElement, stage.firstChild);
const gl = renderer.getContext();
const dbg = gl.getExtension('WEBGL_debug_renderer_info');
window.gpuRenderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
if (RENDER_MODE) window.__dbg = () => ({ renderer, rainRT, gbuf, THREE, rain, camera, SU, overlay, renderFrame, gl });

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(19, W / H, .1, 3200);
const reflCam = new THREE.PerspectiveCamera(19, W / H, .1, 3200);

const gbuf = new THREE.WebGLRenderTarget(W, H, { count: 3, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
const reflRT = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { type: THREE.HalfFloatType, depthBuffer: true });
const rainRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });

let atlas, paper, world, ronin, rain, painter, overlay, CUT;
const lightSlots = [];

// ---------------------------------------------------------------- camera path (on ones)
function camVel(t) {             // metres per second towards the ronin
  if (t < B.tension) return 1.0 + .06 * t;
  const u = inv(B.tension, B.cut, t);
  return 1.165 + 16 * u * u;
}
function camZ(t) {
  const n = 160; let z = 22.5;
  const a = 0, b = Math.min(t, B.cut), h = (b - a) / n;
  for (let i = 0; i < n; i++) z -= camVel(a + (i + .5) * h) * h;
  return z;
}
const Z_CUT = camZ(B.cut);
function camAt(t) {
  let z, y, ly, lx = 0, fov, shake = 0;
  if (t < B.cut) {
    z = camZ(t);
    const u = inv(B.tension, B.cut, t);
    y = lerp(.56, .53, Math.min(1, t / B.tension)) - .24 * easeInOut(u);
    ly = lerp(1.55, 1.42, easeInOut(u));
    fov = lerp(19, 21.5, easeInOut(u));
    shake = .0035 * u * u;
  } else if (t < B.sheathe) {
    const u = easeOut3(inv(B.cut, B.sheathe, t));
    z = Z_CUT + .75 * u; y = lerp(.29, .33, u); ly = lerp(1.24, 1.2, u); lx = lerp(-.1, -.08, u); fov = 21.5;
    shake = .006 * Math.exp(-(t - B.cut) * 2.2);
  } else if (t < B.click) {
    const u = easeInOut(inv(B.sheathe, B.click, t));
    z = Z_CUT + .75 - .15 * u; y = lerp(.33, .35, u); ly = lerp(1.2, 1.36, u); lx = lerp(-.08, 0, u); fov = 21.5;
  } else {
    const u = inv(B.click, DUR, t);
    z = Z_CUT + .6 - .25 * easeOut2(u); y = .35; ly = 1.36; fov = 21.5;
    shake = .006 * Math.exp(-(t - B.click) * 9);
  }
  // smash jolt
  if (t >= B.cut && t < B.after) shake = .01;
  return { pos: V3(.02, y, z), look: V3(lx, ly, 0), fov, shake };
}
function setCamera(cam, t) {
  const c = camAt(t);
  cam.fov = c.fov; cam.aspect = W / H; cam.updateProjectionMatrix();
  cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look);
  if (c.shake > 0) {
    const f = Math.floor(t * FPS + 1e-4);
    cam.rotateX(noise1(f * .73, 31) * c.shake);
    cam.rotateY(noise1(f * .61, 32) * c.shake);
    cam.rotateZ(noise1(f * .47, 33) * c.shake * .6);
  }
  cam.updateMatrixWorld(true);
  return c;
}
const toGL = (v, cam) => { const p = v.clone().project(cam); return [(p.x + 1) * .5 * W, (p.y + 1) * .5 * H]; };
const toCanvas = (v, cam) => { const p = v.clone().project(cam); return [(p.x + 1) * .5 * W, (1 - p.y) * .5 * H]; };

// the cut line: straight, diagonal, rising to the left, just above the crouched hat
function computeCut() {
  const ang = 19.5 * Math.PI / 180;
  const D = new THREE.Vector2(Math.cos(ang), -Math.sin(ang));
  const N = new THREE.Vector2(-D.y, D.x);
  const cam = camera.clone(); setCamera(cam, 4.30);
  const r0 = solveRig(Object.assign(poseAt(4.30), { _t: 4.3 }));
  const ht0 = toGL(r0.head.clone().add(V3(0, .26, 0).applyQuaternion(r0.qH)), cam);
  const P = new THREE.Vector2(ht0[0], ht0[1]);
  // clear the hat (crown and brim) through the whole crouched aftermath, plus a margin
  let need = -1e9;
  for (let f = Math.ceil(4.17 * FPS); f <= Math.floor(B.sheathe * FPS); f += 2) {
    const t = f / FPS; setCamera(cam, t);
    const r = solveRig(Object.assign(poseAt(t), { _t: t }));
    const pts = [[0, .26, 0], [.47, .06, 0], [-.47, .06, 0], [0, .06, .47], [0, .06, -.47], [.33, .06, .33], [-.33, .06, .33], [.33, .06, -.33], [-.33, .06, -.33]];
    for (const q of pts) {
      const g = toGL(r.head.clone().add(V3(...q).applyQuaternion(r.qH)), cam);
      need = Math.max(need, (g[0] - P.x) * N.x + (g[1] - P.y) * N.y);
    }
  }
  P.addScaledVector(N, need + .035 * H);
  // endpoints on the frame edges (GL), and in canvas coordinates
  const yAt = (x) => P.y + (x - P.x) * D.y / D.x;
  const a = [0, H - yAt(0)], b = [W, H - yAt(W)];
  return { P, D, canvas: [a, b], pivot: new THREE.Vector2(W, yAt(W)) };
}

// ---------------------------------------------------------------- build
async function build() {
  atlas = makeSignAtlas();
  paper = makePaperTexture(1024);
  world = buildWorld(scene, atlas);
  world.matGround.uniforms.uReflTex.value = reflRT.texture;
  // pick the lights that matter most for the shot
  const ref = V3(0, 3, 6);
  const L = world.lights.map(l => ({ ...l, score: (l.prio || .5) * Math.max(...l.col) * l.r / (1 + V3(...l.p).distanceTo(ref) * .25) }));
  L.sort((a, b) => b.score - a.score);
  for (let i = 0; i < NL; i++) lightSlots.push(L[i] || null);
  ronin = buildRonin(scene);
  rain = buildRain(gbuf.textures[1]);
  painter = new Painter(renderer, W, H);
  overlay = new Overlay(W, H);
  CUT = computeCut();
  // the sky / moon follow the camera
}

// ---------------------------------------------------------------- one frame
let lastRoninKey = null;
function renderFrame(t, target = null) {
  const f = frameOf(t), sch = scheduleOf(f);
  const td = sch.td, tc = f / FPS;
  const c = setCamera(camera, tc);
  const firstFrame = sch.ones ? f : sch.dn * 2;
  const camCanon = camera.clone(); setCamera(camCanon, firstFrame / FPS);

  // ---- world state on twos
  const duel = duelAmount(td);
  SU.uTime.value = td; SU.uDuel.value = duel; SU.uRainT.value = rainClock(td); SU.uRainSpeed.value = rainSpeed(td);
  const hit = f === 177 || f === 178;
  SU.uNeonBoost.value = hit ? .55 : (td >= B.click ? .25 * Math.exp(-(td - B.click) * 3) : 0);
  for (let k = 0; k < 8; k++) SU.uFlk.value[k] = flicker(k, td);
  for (let i = 0; i < NL; i++) {
    const l = lightSlots[i];
    if (!l) { SU.uLC.value[i].set(0, 0, 0, 0); continue; }
    const fl = flicker(l.flick || 0, td);
    SU.uLP.value[i].set(l.p[0], l.p[1], l.p[2], l.r);
    SU.uLC.value[i].set(l.col[0] * fl, l.col[1] * fl, l.col[2] * fl, 0);
  }
  // moon + sky follow the camera (infinitely far)
  const md = SU.uMoonDir.value;
  const mdist = 1300, mrad = mdist * Math.tan(3.3 * Math.PI / 180);
  world.moon.position.copy(camera.position).addScaledVector(md, mdist);
  world.moon.lookAt(camera.position); world.moon.scale.setScalar(mrad);
  world.sky.position.copy(camera.position);

  // ---- the ronin, posed once per drawing
  let smear = null;
  if (f >= 96 && f <= 97) smear = { kind: 'draw', from: (() => { const r0 = solveRig(Object.assign(poseAt(3.99), { _t: 3.99 })); return r0.mSword; })(), to: heldFrame(SWORD_HELD.mid) };
  if (f >= 102 && f <= 103) smear = { kind: 'draw', from: heldFrame(SWORD_HELD.mid), to: heldFrame(SWORD_HELD.follow) };
  if (f === 176) smear = { kind: 'sheathe' };
  const rkey = sch.dn;
  if (rkey !== lastRoninKey) { updateRonin(ronin, td, { smear, camPos: camCanon.position.clone() }); lastRoninKey = rkey; }
  const r = ronin.rig;
  // media flickers: one drawing each during the tension
  const media = sch.dn === 37 ? 1 : sch.dn === 41 ? 2 : sch.dn === 45 ? 3 : 0;
  ronin.meshes.forEach(m => { m.material = media === 1 ? ronin.matWire : ronin.mat; });
  if (media === 1) { ronin.parts.coat.visible = true; }

  // ---- screen-space anchors
  const eyeGL = toGL(r.eye, camera), eyeCv = toCanvas(r.eye, camCanon);
  SU.uDrainC.value.set(eyeGL[0] / W, eyeGL[1] / H);
  const smash = f >= 96 && f <= 97 ? 1 : f >= 98 && f <= 99 ? 2 : f >= 100 && f <= 101 ? 3 : 0;

  // ---- 3D passes (skipped for the pure brush smash drawings)
  if (smash < 2) {
    // reflection
    reflCam.copy(camera);
    reflCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
    const look = c.look.clone(); look.y = -look.y;
    reflCam.up.set(0, -1, 0); reflCam.lookAt(look); reflCam.updateMatrixWorld(true);
    reflCam.projectionMatrix.copy(camera.projectionMatrix);
    world.ground.visible = false;
    SU.uRefl.value = 1; SU.uRes.value.set(W >> 1, H >> 1);
    renderer.setRenderTarget(reflRT); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, reflCam);
    SU.uRefl.value = 0; SU.uRes.value.set(W, H);
    world.ground.visible = true;
    const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
    world.matGround.uniforms.uReflMat.value.copy(bias).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);
    // G-buffer
    renderer.setRenderTarget(gbuf); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera);
    // rain + splashes
    renderer.setRenderTarget(rainRT); renderer.setClearColor(0x000000, 0); renderer.clear();
    if (smash === 0) renderer.render(rain.scene, camera);
  }

  // ---- hand-drawn layer
  const seamOn = td >= B.after && td < B.click + .4 && !smash;
  const hiltCv = toCanvas(r.grip, camCanon), mouthCv = toCanvas(r.mouth, camCanon);
  const sd = r.sayaDir.clone(); const m2 = toCanvas(r.mouth.clone().add(sd.multiplyScalar(.3)), camCanon);
  overlay.draw({
    key: sch.dn, td, dn: sch.dn, frame: f, smash, duel,
    focus: td >= B.tension && td < B.cut ? sstep(B.tension, 3.95, td) : 0,
    eyePx: eyeCv, hiltPx: hiltCv, mouthPx: mouthCv, sayaAng: Math.atan2(m2[1] - mouthCv[1], m2[0] - mouthCv[0]),
    roninPx: toCanvas(r.chestBase, camCanon), cutCanvas: CUT.canvas, seam: seamOn ? 1 : 0,
    snap: f === 176, hit, fast: !RENDER_MODE,
  });

  // ---- painter
  const u = painter.cu;
  u.uDn.value = sch.dn % 997; u.uFrame.value = f; u.uTension.value = tension(td); u.uDuel.value = duel; u.uTime.value = td;
  u.uHT.value = .45 + .55 * tension(td);
  u.uFocus.value = camera.position.distanceTo(r.head); u.uCoc.value = 11;
  u.uSmash.value = smash; u.uMedia.value = media; u.uHit.value = hit ? 1 : 0; u.uNeonPop.value = hit ? 1 : (td >= B.click ? .5 * Math.exp(-(td - B.click) * 4) : 0);
  u.uEye.value.set(eyeGL[0], eyeGL[1]);
  const eyeScale = 1 / Math.max(.1, camera.position.distanceTo(r.eye)) * 26;
  u.uEyeSize.value = 4.2 * Math.max(1, eyeScale * .7) * (1 + .45 * sstep(7.9, B.flood + .1, td)); u.uEyeOn.value = 1;
  u.uSmearDir.value.set(1, -.08).normalize();
  const cutOn = td >= B.after && !smash;
  u.uCutOn.value = cutOn ? 1 : 0;
  u.uCutP.value.copy(CUT.P); u.uCutD.value.copy(CUT.D);
  const slide = slideAmount(td) * PX;
  const fall = Math.max(0, td - B.click - .03);
  u.uSlabT.value.set(CUT.D.x * slide, CUT.D.y * slide - fall * fall * 900 * PX);
  u.uPivot.value.copy(CUT.pivot);
  u.uSlabRot.value = -.9 * fall * fall;
  u.uSlabScale.value = 1 - .12 * fall;
  u.uSeam.value = seamOn ? (td < B.click ? 1 : 1 - inv(B.click, B.click + .4, td)) * (td < 4.35 ? 1.4 : 1) : 0;
  u.uOverOn.value = overlay.empty ? 0 : 1;
  painter.run(gbuf, rainRT, overlay.tex, paper, target);
  return { f, sch };
}

// ---------------------------------------------------------------- API for capture
let audioCache = null;
function getAudio() { if (!audioCache) audioCache = renderSoundtrack(); return audioCache; }
window.renderAt = async (t) => {
  renderFrame(t, null);
  const px = new Uint8Array(4); renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return true;
};
window.renderAudio = async () => {
  const a = getAudio();
  try {
    const ab = new AudioBuffer({ length: a.left.length, numberOfChannels: 2, sampleRate: a.sampleRate });
    ab.copyToChannel(a.left, 0); ab.copyToChannel(a.right, 1);
    ab.left = a.left; ab.right = a.right; ab.report = master.report;
    return ab;
  } catch (e) { return a; }
};
window.renderAudioWav = async () => {
  const a = getAudio();
  const wav = new Uint8Array(encodeWav(a.sampleRate, a.left, a.right));
  let s = ''; const CH = 0x8000;
  for (let i = 0; i < wav.length; i += CH) s += String.fromCharCode.apply(null, wav.subarray(i, i + CH));
  return { b64: btoa(s), report: master.report };
};
window.ready = (async () => {
  await (document.fonts ? document.fonts.ready : Promise.resolve());
  await build();
  if (!RENDER_MODE) {
    // pre-paint the tidal-wave drawings (the only overlay drawings too heavy for real time)
    for (const f of [96, 180, 182, 184, 186, 188, 190, 192, 194, 196]) { renderFrame(f / FPS + 1e-4); overlay.keep(); }
    lastRoninKey = null;
  }
  renderFrame(0);
  return true;
})();

// ---------------------------------------------------------------- live player
if (!RENDER_MODE) {
  const ui = document.getElementById('ui');
  let actx = null, src = null, playing = false, startAt = 0, offset = 0, lastF = -1, holdT = 1.4;
  const now = () => actx ? actx.currentTime : performance.now() / 1000;
  const startSource = (off) => {
    if (src) { try { src.stop(); } catch (e) { } src = null; }
    const a = getAudio();
    const buf = actx.createBuffer(2, a.left.length, a.sampleRate);
    buf.copyToChannel(a.left, 0); buf.copyToChannel(a.right, 1);
    src = actx.createBufferSource(); src.buffer = buf; src.connect(actx.destination);
    const when = actx.currentTime + .03;
    if (off < DUR) src.start(when, off);
    startAt = when - off;
  };
  const play = (from) => { offset = from; playing = true; if (actx.state === 'suspended') actx.resume(); startSource(from); };
  const pause = () => { if (!playing) return; offset = Math.min(DUR + holdT, now() - startAt); playing = false; if (src) { try { src.stop(); } catch (e) { } src = null; } };
  const curT = () => playing ? now() - startAt : offset;
  ui.addEventListener('click', async () => {
    await window.ready;
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 });
    ui.classList.add('hidden');
    play(0);
  });
  window.addEventListener('keydown', (e) => {
    if (!actx) return;
    if (e.code === 'Space') { e.preventDefault(); if (playing) pause(); else play(Math.min(offset, DUR - 1e-3)); }
    else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      e.preventDefault();
      const t = curT(); pause();
      const f = Math.max(0, Math.min(NFRAMES - 1, frameOf(Math.min(t, DUR - 1e-4)) + (e.code === 'ArrowRight' ? 1 : -1)));
      offset = f / FPS + 1e-4; lastF = -1;
    } else if (e.code === 'KeyR') { e.preventDefault(); play(0); lastF = -1; }
  });
  const loop = () => {
    requestAnimationFrame(loop);
    if (!painter) return;
    let t = curT();
    if (playing && t >= DUR + holdT) { play(0); t = 0; }
    const f = frameOf(Math.min(t, DUR - 1e-4));
    if (f !== lastF) { renderFrame(f / FPS + 1e-4); lastF = f; }
  };
  if (QS.get('bench') === '1') {
    // benchmark: every frame of the film rendered back to back at full quality, timed on the GPU
    window.ready.then(async () => {
      ui.classList.add('hidden');
      const times = [];
      for (let pass = 0; pass < 2; pass++) {
        for (let f = 0; f < NFRAMES; f++) {
          const a = performance.now();
          renderFrame(f / FPS + 1e-4);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));   // wait for the GPU
          if (pass === 1) times.push(performance.now() - a);
          await new Promise(r => requestAnimationFrame(r));
        }
      }
      const sum = times.reduce((p, q) => p + q, 0), sorted = [...times].sort((p, q) => p - q);
      window.benchResult = { frames: times.length, avgMs: sum / times.length, fps: 1000 * times.length / sum, p95Ms: sorted[Math.floor(times.length * .95)], maxMs: sorted[sorted.length - 1], worstFrame: times.indexOf(sorted[sorted.length - 1]) };
      console.log('bench', JSON.stringify(window.benchResult));
    });
  } else window.ready.then(() => requestAnimationFrame(loop));
}

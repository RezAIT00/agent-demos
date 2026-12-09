// ---------- runtime: build, render API, live page ----------
const OUT_W = 1080, OUT_H = 1350;
const params = new URLSearchParams(location.search);
const RENDER_MODE = params.has('render');

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: RENDER_MODE, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.info.autoReset = true;

const PLACE_BUILDERS = [
  typeof buildTulip === 'function' ? buildTulip : null,
  typeof buildReef === 'function' ? buildReef : null,
  typeof buildLava === 'function' ? buildLava : null,
  typeof buildNeon === 'function' ? buildNeon : null,
  typeof buildFalls === 'function' ? buildFalls : null,
  typeof buildBlossom === 'function' ? buildBlossom : null,
  typeof buildHotlake === 'function' ? buildHotlake : null,
  typeof buildDesert === 'function' ? buildDesert : null,
];

function stubPlace(i) {
  const cols = [0xd0304a, 0x1bb7c4, 0xe86a14, 0xb02bd0, 0x2fae5a, 0xf07ab0, 0x18c6b0, 0xe8b030];
  const c = lin(cols[i]);
  const world = new World({ name: 'stub', sunDir: [0.4, 0.5, 0.6], zen: cmul(c, 0.8), hor: cmix(c, [1, 1, 1], 0.45), cloud: [0.4, 1.2, 0.02, 0.2] });
  const gb = terrain(-60, 60, -120, 10, 80, 90, (x, z) => -4 + fbm2(x * 0.05, z * 0.05) * 9, (x, z, y) => ({ color: cmix(c, [0.05, 0.2, 0.05], clamp(noise2(x * 0.1, z * 0.1) + 0.5)), tex: 4 }));
  world.add(gb);
  const cam = new THREE.PerspectiveCamera(40, 1, 0.5, 2000);
  return { world, aspect: 1, map: [0.5, 0.5, 0, 0], camera(t, px, py) { cam.position.set(px * 6, 3 + py * 4, 22); cam.lookAt(0, 2, -20); return cam; } };
}

class PlaceSet {
  constructor(only) {
    this.places = PLACE_BUILDERS.map((b, i) => {
      const p = b && (!only || only.includes(i)) ? b() : stubPlace(i);
      queueWorld(p.world);
      return p;
    });
    this.rts = this.places.map(() => new Map());
    this.tex = new Array(8).fill(null);
    this.size = new Array(8).fill(512);
  }
  target(i, size) {
    const p = this.places[i];
    let rt = this.rts[i].get(size);
    if (!rt) {
      const w = size, h = Math.round(size / p.aspect);
      rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
      rt.texture.anisotropy = 4;
      this.rts[i].set(size, rt);
      if (this.rts[i].size > 3) { const k = this.rts[i].keys().next().value; this.rts[i].get(k).dispose(); this.rts[i].delete(k); }
    }
    return rt;
  }
  render(i, t, size, px = 0, py = 0, seed = 0, shadow = true) {
    const p = this.places[i];
    const rt = this.target(i, size);
    p.world.update(t);
    const cam = p.camera(t, px, py, size);
    cam.aspect = rt.width / rt.height; cam.updateProjectionMatrix();
    p.world.render(renderer, cam, rt, { seed, shadow: shadow || !p.world.shadowRT });
    this.tex[i] = rt.texture; this.size[i] = rt.width;
    return rt.texture;
  }
}

const SIZES = [384, 512, 640, 768, 1024, 1344, 1792];
const pickSize = (px) => SIZES.find((s) => s >= px) || SIZES[SIZES.length - 1];

const App = {
  built: false,
  W: Math.round(OUT_W * 1.5), H: Math.round(OUT_H * 1.5),
  samples: 10, quality: 1,
};

async function build() {
  const t0 = performance.now();
  const roll = makeTrack(ROLL_KEYS), cell = makeTrack(CELL_KEYS);
  App.sim = simulate(SIM.seed, roll, cell);
  await pause();
  App.kal = new Kaleidoscope(App.sim, roll);
  queueProgram(() => renderer.compile(App.kal.scene, FSQ_CAM));
  App.places = new PlaceSet(params.get('only') ? params.get('only').split(',').map(Number) : null);
  await pause();
  App.post = new Post(renderer);
  if (typeof buildFair === 'function') { App.fair = buildFair(); queueWorld(App.fair.world); await pause(); }
  renderer.setSize(OUT_W, OUT_H, false);
  App.built = true;
  App.buildMs = performance.now() - t0;
}
const pause = () => new Promise((r) => setTimeout(r, 0));

// update the eight place textures for a kaleidoscope view at time t
function updatePlaces(t, cam, s, { sizeScale = 1, only = null, portal = 0 } = {}) {
  const kal = App.kal;
  // live page: refresh two windows per frame in turn, shadows now and then
  const live = App.live;
  const tick = live ? (App._tick = (App._tick || 0) + 1) : 0;
  // the field seen through its window never has the mirrored sky of the flight
  App.places.places[0].mirror?.(0, 0);
  kal.pose(s);
  const ty = Math.tan((cam.vfov * DEG) / 2);
  const inv = cam.quat.clone().invert();
  for (let i = 0; i < 8; i++) {
    const body = kal.placeBody(i), st = kal.states[body];
    const rel = st.p.clone().sub(cam.pos);
    const dist = Math.max(rel.length() - 1.5, 2);
    const view = rel.clone().applyQuaternion(inv);
    const diamPx = (7.0 / (dist * 2 * ty)) * App.H;
    const size = pickSize(Math.min(diamPx * 1.15 * sizeScale, 1792));
    // parallax: viewing direction in the gem's own frame
    const v = cam.pos.clone().sub(st.p).normalize().applyQuaternion(st.q.clone().invert());
    if (only && !only.includes(i)) continue;
    const visible = view.z < 4;
    // diving in: the tulip window becomes the exact view the flight starts from
    const dive = i === 0 ? portal : 0;
    let sz = dive > 0 ? 1792 : visible ? size : 384;
    if (live) sz = dive > 0 ? 1344 : Math.min(sz, 640);
    // live page, diving in: the other windows are leaving the frame, so they are not redrawn
    const turn = !live || dive > 0 || !App.places.tex[i] || (portal < 0.5 && (i + tick * 2) % 8 < 2);
    if (turn) App.places.render(i, t, sz, clamp(v.x, -0.8, 0.8) * (1 - dive), clamp(v.y, -0.8, 0.8) * (1 - dive), 1, !live || tick % 16 < 2);
    const p = App.places.places[i];
    kal.u['uP' + i].value = App.places.tex[i];
    kal.u.uTexSize.value[i] = App.places.size[i];
    kal.u.uMap.value[i].set(...p.map);
  }
}

function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }

// one kaleidoscope frame with sub-frame motion blur, antialiasing and lens jitter
function renderKaleidoSamples(t, camFn, { samples, shutter = 0.5 / 60, aperture = 0.0, weight = 1, mirrors = true, mirrorEnd = null } = {}) {
  const { kal, post } = App;
  if (samples === 1) aperture = 0;
  for (let k = 0; k < samples; k++) {
    // centre sample last so its depth drives the lens blur
    const f = samples === 1 ? 0 : k === samples - 1 ? 0 : (k + 0.5) / (samples - 1) - 0.5;
    const ti = t + f * shutter;
    const cam = camFn(ti);
    kal.setState(simTimeAt(ti));
    kal.u.uTime.value = ti > 32 ? ti - FILM_DUR : ti; // the end of the film runs on the opening's clock
    kal.setCamera(cam, App.W, App.H);
    kal.u.uMirrors.value = mirrors ? 1 : 0;
    kal.u.uL.value = mirrorEnd ? mirrorEnd(ti, cam) : KAL.L; // how far down the tube the mirrors reach
    const a = halton(k + 1, 5) * TAU, r = Math.sqrt(halton(k + 1, 7)) * aperture;
    kal.u.uLens.value.set(Math.cos(a) * r, Math.sin(a) * r, aperture > 0 ? cam.focus : 0, 0);
    const jx = samples === 1 ? 0 : halton(k + 1, 2) - 0.5, jy = samples === 1 ? 0 : halton(k + 1, 3) - 0.5;
    kal.render(renderer, post.sample, jx, jy);
    post.add(post.sample.texture, weight / samples);
  }
}

// ---- layers ----
function kaleidoLayer(t, target, samples) {
  const { kal, post } = App;
  const cam = kaleidoCamera(t, kal);
  const portal = t < 20 ? ramp(14.6, 15.45, t) : 0;
  const winMix = t > 20 && t < 30 ? ramp(28.02, 28.52, t) : 0;
  if (winMix > 0 && App.fair) {
    if (!App.live || !App.winRT || (App._winTick = (App._winTick || 0) + 1) % 4 === 0) fairWindow(t);
    kal.u.uWinTex.value = App.winRT.texture;
    kal.u.uWinScreen.value = ramp(27.9, 28.55, t);
    kal.u.uWinLod.value = mix(4.6, 1.2, ramp(27.8, 29.0, t));
  }
  kal.u.uWinMix.value = winMix;
  updatePlaces(t > 32 ? t - FILM_DUR : t, cam, simTimeAt(t), { portal });
  kal.u.uPortal.value.set(portal > 0 ? 0 : -1, portal, 0, 0);
  post.clearAccum();
  // Passing the mirrors on the way in: their far ends slide back until they are behind the camera,
  // so the reflections shrink outwards and are gone before the camera leaves the wedge.
  const mirrorEnd = t < 20 ? (ti, c) => mix(KAL.L, -c.pos.z - 0.6, ramp(8.7, 9.55, ti)) : null;
  renderKaleidoSamples(t, (ti) => kaleidoCamera(ti, kal), { samples, aperture: cam.aperture, mirrors: t < 9.55 || t > 20, mirrorEnd });
  post.layer({}, target);
}

const _tcam = new THREE.PerspectiveCamera(52, 0.8, 0.3, 3000);
function setShotCamera(cam, shot, jx, jy) {
  cam.position.copy(shot.pos); cam.quaternion.copy(shot.quat); cam.fov = shot.vfov; cam.aspect = App.W / App.H;
  cam.setViewOffset(App.W, App.H, jx, jy, App.W, App.H);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  return cam;
}
const subTime = (t, k, samples) => {
  const f = samples === 1 ? 0 : k === samples - 1 ? 0 : (k + 0.5) / (samples - 1) - 0.5;
  return t + f * (0.5 / 60);
};

function tulipLayer(t, target, samples) {
  const { post } = App;
  const P = App.places.places[0], w = P.world;
  const mirrorK = ramp(16.5, 18.0, t);
  w.update(t);
  const tick = (App._tulipTick = (App._tulipTick || 0) + 1);
  if (mirrorK > 0 && (!App.live || tick % 5 === 1)) P.renderTop(renderer, 3);
  P.mirror(mirrorK, t * 0.055);
  post.clearAccum();
  let shot;
  for (let k = 0; k < samples; k++) {
    const ti = subTime(t, k, samples);
    shot = tulipShot(ti);
    w.update(ti);
    P.setCells(shot.pos.x - 2, shot.pos.z - 6, 30, 110, true);
    w.shadow.center.set(-5, 0, clamp(shot.pos.z - 49, -58, -18)); w.shadow.radius = 44;
    setShotCamera(_tcam, shot, halton(k + 1, 2) - 0.5, halton(k + 1, 3) - 0.5);
    w.render(renderer, _tcam, post.sample, { shadow: k === 0 && (!App.live || tick % 4 === 1 || !w.shadowRT), seed: k + 1 });
    post.add(post.sample.texture, 1 / samples);
  }
  post.layer({ dof: { focus: shot.focus, k: shot.blur } }, target);
}

const _fcam = new THREE.PerspectiveCamera(50, 0.8, 0.004, 3000);
const HEAD_POS = new THREE.Vector3(0, 1.07, -0.01);
function poseFair(ti, shot) {
  const F = App.fair;
  F.update(ti);
  F.child.pose(shot.lift, Math.sin(ti * 2.0));
  // at the very end the camera takes the child's own place behind the eyepiece
  F.child.head.userData.gone.value = 0;
  F.child.head.visible = shot.pos.distanceTo(HEAD_POS) > 0.2;
}
function fairLayer(t, target, samples) {
  const { post } = App, F = App.fair;
  post.clearAccum();
  let shot;
  for (let k = 0; k < samples; k++) {
    const ti = subTime(t, k, samples);
    shot = fairShot(ti);
    poseFair(ti, shot);
    setShotCamera(_fcam, shot, halton(k + 1, 2) - 0.5, halton(k + 1, 3) - 0.5);
    F.world.render(renderer, _fcam, post.sample, { shadow: k === 0 && (!App.live || (App._fairTick = (App._fairTick || 0) + 1) % 3 === 1), seed: k + 1 });
    post.add(post.sample.texture, 1 / samples);
  }
  setShotCamera(_fcam, shot, 0, 0);
  // the window crossfade starts soft and pulls into focus
  const soft = 1 + 2.6 * (1 - ramp(28.6, 29.7, t));
  const dof = { focus: shot.focus, k: shot.blur * (t < 30 ? soft : 1), max: t < 30 ? 34 : 28 };
  post.layer({ dof, overlay: (tg) => F.drawBokeh(renderer, _fcam, tg, post.sample.texture, { focus: dof.focus, k: Math.min(dof.k, 30), gain: 1 }) }, target);
}
// the fair as it appears through the frosted window
function fairWindow(t) {
  if (!App.winRT) App.winRT = new THREE.WebGLRenderTarget(540, 675, { type: THREE.HalfFloatType, depthBuffer: true, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const ti = Math.max(t, 28.4);
  const shot = fairShot(ti);
  poseFair(ti, shot);
  _fcam.position.copy(shot.pos); _fcam.quaternion.copy(shot.quat); _fcam.fov = shot.vfov; _fcam.aspect = 0.8; _fcam.clearViewOffset(); _fcam.updateProjectionMatrix();
  App.fair.world.render(renderer, _fcam, App.winRT, { seed: 1 });
}

const LAYERS = { kaleido: kaleidoLayer, tulip: tulipLayer, fair: fairLayer };
const SAMPLES = { kaleido: 10, tulip: 8, fair: 8 };

// where the eyepiece hole sits on screen, as an opening onto the next view of the mandala
function eyepieceCircle(t) {
  const shot = fairShot(t);
  setShotCamera(_fcam, shot, 0, 0);
  const c = new THREE.Vector3(...EYE.pos).project(_fcam);
  const depth = -new THREE.Vector3(...EYE.pos).applyMatrix4(_fcam.matrixWorldInverse).z;
  const fade = ramp(39.0, 39.3, t);
  const R = depth > 0 ? (TUBE.eye / (Math.max(depth, 1e-4) * Math.tan((shot.vfov * DEG) / 2))) * fade : 3;
  const x = c.x * 0.5 + 0.5, y = c.y * 0.5 + 0.5;
  const s = clamp(R * 1.26, 0.1, 1); // large enough that the mandala itself fills the opening
  const kc = kaleidoCamera(t, App.kal);
  const mx = 0.5, my = 0.5 + kc.shiftY * 0.5;
  return { x, y, r: R, soft: 0.008 + R * 0.035, scaleB: s, scaleC: [mix(mx, x, smooth(0.15, 1, s)), mix(my, y, smooth(0.15, 1, s))], rim: 0 };
}

function renderFrame(t, { live = false } = {}) {
  t = clamp(t, 0, FILM_DUR - 1e-4);
  const { post } = App;
  post.resize(App.W, App.H);
  const frame = Math.round(t * 60);
  const plan = filmPlan(t);
  const targets = [post.layerA, post.layerB];
  plan.layers.forEach((name, i) => LAYERS[name](t, targets[i], live ? 1 : SAMPLES[name]));
  let hdr = post.layerA.texture;
  if (plan.layers.length > 1) {
    const circle = plan.eyepiece ? eyepieceCircle(t) : plan.circle;
    hdr = post.composite(circle ? { circle } : { mix: plan.mix }).texture;
  }
  post.present(hdr, { ...plan.grade, frame }, null, OUT_W, OUT_H);
}

// compile every shader before declaring the page ready. Programs are queued as soon as their scene
// exists, so the driver compiles them in parallel while the rest of the geometry is still being built.
let _queueRT = null;
function queueProgram(draw) {
  const rt = _queueRT || (_queueRT = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 }));
  renderer.setRenderTarget(rt);
  draw();
  renderer.setRenderTarget(null);
  renderer.getContext().flush();
}
const _queueCam = new THREE.PerspectiveCamera(50, 1, 0.5, 100);
function queueWorld(w) {
  queueProgram(() => {
    renderer.compile(w.scene, _queueCam);
    renderer.compile(w.skyScene, FSQ_CAM);
    const saved = [];
    for (const m of w.casters) if (m.material.userData.depth) { saved.push([m, m.material]); m.material = m.material.userData.depth; }
    renderer.compile(w.scene, _queueCam);
    for (const [m, mat] of saved) m.material = mat;
  });
}
function queuePrograms() {
  for (const p of App.places.places) queueWorld(p.world);
  if (App.fair) queueWorld(App.fair.world);
  queueProgram(() => {
    renderer.compile(App.kal.scene, FSQ_CAM);
    for (const k of ['accum', 'coc', 'gather', 'dofMix', 'down', 'up', 'grade', 'out', 'blit', 'comp']) renderer.compile(App.post[k].s, FSQ_CAM);
    if (App.fair) renderer.compile(App.fair.bokehMesh.scene, _queueCam);
  });
  _queueRT.dispose(); _queueRT = null;
}
async function warmup() {
  const log = (label, t0) => { App.compileLog.push([label, Math.round(performance.now() - t0)]); };
  App.compileLog = [];
  const gl = renderer.getContext(), px = new Uint8Array(4);
  const flush = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  let t0 = performance.now();
  queuePrograms(); log('queue', t0); await pause();
  t0 = performance.now();
  const programs = renderer.info.programs;
  while (programs.some((p) => !p.isReady()) && performance.now() - t0 < 60000) await new Promise((r) => setTimeout(r, 60));
  log('compile ' + programs.length, t0);
  t0 = performance.now();
  App.post.resize(64, 80);
  const W = App.W, H = App.H;
  App.W = 64; App.H = 80;
  App.kal.setState(0);
  App.kal.setCamera(kaleidoCamera(0, App.kal), 64, 80);
  App.kal.render(renderer, App.post.sample); flush(); log('kaleido', t0); await pause();
  for (let i = 0; i < 8; i++) { t0 = performance.now(); App.places.render(i, 0, 64); flush(); log('place' + i, t0); await pause(); }
  t0 = performance.now();
  App.post.clearAccum(); App.post.add(App.post.sample.texture, 1);
  App.post.finish({ dof: { focus: 10, k: 4 } }, null, 64, 80);
  App.post.composite({ mix: 0.5 }); flush(); log('post', t0);
  if (App.fair) {
    t0 = performance.now();
    fairLayer(33, App.post.layerA, 1); flush(); log('fair', t0); await pause();
    t0 = performance.now();
    tulipLayer(20, App.post.layerA, 1); flush(); log('tulipFlight', t0);
  }
  App.W = W; App.H = H;
}

window.ready = (async () => {
  await build();
  await warmup();
  return true;
})();
window.renderAt = (t) => { renderFrame(t); return true; };
// read the finished frame and send it to the capture server as raw RGBA
window.capture = async (t, url) => {
  renderFrame(t);
  const gl = renderer.getContext();
  const buf = App._buf || (App._buf = new Uint8Array(OUT_W * OUT_H * 4));
  renderer.setRenderTarget(null);
  gl.readPixels(0, 0, OUT_W, OUT_H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  await fetch(url, { method: 'POST', body: buf });
  return true;
};
window.App = App; window.renderer = renderer; window.THREE = THREE;
App.kaleidoCamera = kaleidoCamera; App.fairShot = fairShot; App.tulipShot = tulipShot;
App.renderFrame = renderFrame; App.pick = pick; App.stepExplore = stepExplore; App.drawExplore = drawExplore;

// the soundtrack is synthesised once, off the main thread
function soundtrack() {
  if (!App._audio) App._audio = new Promise((resolve, reject) => {
    const src = document.getElementById('audio-src').textContent + '\nonmessage=()=>{const r=composeSoundtrack(); postMessage(r,[r.left.buffer,r.right.buffer]);};';
    const worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    worker.onmessage = (e) => { resolve(e.data); worker.terminate(); };
    worker.onerror = (e) => reject(new Error(e.message));
    worker.postMessage(0);
  });
  return App._audio;
}
window.renderAudio = async () => {
  const a = await soundtrack();
  return { sampleRate: a.sampleRate, left: a.left, right: a.right, channelData: [a.left, a.right], lufs: a.lufs };
};

// debugging: draw the eight place textures as a grid
window.debugPlaces = async (t, url, size = 640) => {
  const grid = App._grid || (App._grid = mkPass(`uniform sampler2D uT; uniform vec4 uR; void main(){ vec2 uv=vNdc*0.5+0.5; vec3 c=texture2D(uT,uv).rgb; c=c/(1.0+c*0.25); gl_FragColor=vec4(pow(c,vec3(1.0/2.2)),1.0); }`, { uT: { value: null }, uR: { value: new THREE.Vector4() } }));
  renderer.setRenderTarget(null); renderer.clear();
  for (let i = 0; i < 8; i++) {
    const tex = App.places.render(i, t, size, 0, 0, 1);
    renderer.setRenderTarget(null);
    renderer.setViewport((i % 2) * 540, 1350 - (Math.floor(i / 2) + 1) * 337.5, 540 * Math.min(1, App.places.places[i].aspect / 1.6) , 337.5);
    const w = 337.5 * App.places.places[i].aspect;
    renderer.setViewport((i % 2) * 540 + (540 - w) / 2, 1350 - (Math.floor(i / 2) + 1) * 337.5, w, 337.5);
    renderer.autoClear = false; grid.u.uT.value = tex; renderer.render(grid.s, FSQ_CAM); renderer.autoClear = true;
  }
  renderer.setViewport(0, 0, 1080, 1350);
  const gl = renderer.getContext();
  const buf = App._buf || (App._buf = new Uint8Array(OUT_W * OUT_H * 4));
  renderer.setRenderTarget(null);
  gl.readPixels(0, 0, OUT_W, OUT_H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  await fetch(url, { method: 'POST', body: buf });
};
// one place at full frame
window.debugPlace = async (i, t, url, px = 0, py = 0) => {
  const p = App.places.places[i];
  const size = Math.round(p.aspect >= 1 ? 1350 : 1080);
  const tex = App.places.render(i, t, size, px, py, 1);
  const grid = App._grid1 || (App._grid1 = mkPass(`uniform sampler2D uT; uniform float uA; void main(){ vec2 uv=vNdc*0.5+0.5;
    vec3 c=texture2D(uT,uv).rgb; vec3 a=(c*1.35*(c*1.35+0.0245786)-0.000090537)/(c*1.35*(0.983729*c*1.35+0.4329510)+0.238081); gl_FragColor=vec4(pow(clamp(a,0.0,1.0),vec3(1.0/2.2)),1.0); }`, { uT: { value: null }, uA: { value: 1 } }));
  renderer.setRenderTarget(null); renderer.clear();
  const h = 1080 / p.aspect;
  renderer.setViewport(0, (1350 - h) / 2, 1080, h);
  renderer.autoClear = false; grid.u.uT.value = tex; renderer.render(grid.s, FSQ_CAM); renderer.autoClear = true;
  renderer.setViewport(0, 0, 1080, 1350);
  const gl = renderer.getContext();
  const buf = App._buf || (App._buf = new Uint8Array(OUT_W * OUT_H * 4));
  gl.readPixels(0, 0, OUT_W, OUT_H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  await fetch(url, { method: 'POST', body: buf });
};

// Mirror symmetry proof. The camera sits exactly on the mirror junction and the tube is turned so
// that one mirror is vertical on screen: a mirror image is then an exact flip of pixel columns.
// Each pixel is divided by rho^k (k = its reflection count) before comparing.
App.symmetryProof = (s = 1.6, size = 1024, wedge = KAL.WEDGE) => {
  const kal = App.kal;
  kal.u.uWedge.value = wedge;
  kal.live = { bodies: liveBodies(App.sim, s), roll: wedge / 2, cell: simCell(App.sim, s) };
  const cam = { pos: new THREE.Vector3(0, 0, 0), quat: new THREE.Quaternion(), vfov: 15.6, shiftY: 0 };
  updatePlaces(s, cam, s);
  const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.FloatType, depthBuffer: false });
  const read = (proofMode) => {
    kal.setState(s);
    kal.setCamera(cam, size, size);
    kal.u.uMirrors.value = 1; kal.u.uProof.value = proofMode; kal.u.uWinMix.value = 0; kal.u.uPortal.value.set(-1, 0, 0, 0);
    kal.u.uLens.value.set(0, 0, 0, 0);
    kal.render(renderer, rt, 0, 0);
    const buf = new Float32Array(size * size * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, size, size, buf);
    return buf;
  };
  const img = read(1), kmap = read(2);
  kal.u.uProof.value = 0; kal.live = null; kal.u.uWedge.value = KAL.WEDGE;
  rt.dispose();
  const rho = kal.u.uRho.value;
  const tone = (v) => Math.round(255 * Math.pow(clamp((v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14)), 1 / 2.2));
  const flat = new Float32Array(size * size * 3), K = new Int32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    K[i] = Math.round(kmap[i * 4] * 6);
    const g = Math.pow(rho, K[i]);
    for (let c = 0; c < 3; c++) flat[i * 3 + c] = img[i * 4 + c] / g;
  }
  const check = (mirrorIndex) => {
    let sum = 0, max = 0, same = 0, n = 0;
    const diff = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x, j = mirrorIndex(x, y);
      let d = 0;
      for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(tone(flat[i * 3 + c]) - tone(flat[j * 3 + c])));
      diff[i] = d; sum += d; if (d > max) max = d; if (d <= 2) same++; n++;
    }
    return { mean: sum / n, max, within2: same / n, diff };
  };
  const lr = check((x, y) => y * size + (size - 1 - x));
  const tb = (Math.round(PI / wedge) % 2 === 0) ? check((x, y) => (size - 1 - y) * size + x) : null;
  // panels: the view, |view - mirror image| x 20, reflection count
  const cv = document.createElement('canvas'); cv.width = size * 3; cv.height = size;
  const cx = cv.getContext('2d'), out = cx.createImageData(size * 3, size);
  const hues = [[250, 248, 240], [242, 190, 60], [214, 70, 90], [120, 70, 190], [40, 130, 200], [30, 160, 110], [150, 150, 150]];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (size - 1 - y) * size + x;
    const put = (panel, r, g, b) => { const o = (y * size * 3 + panel * size + x) * 4; out.data[o] = r; out.data[o + 1] = g; out.data[o + 2] = b; out.data[o + 3] = 255; };
    put(0, tone(img[i * 4]), tone(img[i * 4 + 1]), tone(img[i * 4 + 2]));
    const d = Math.min(255, lr.diff[i] * 20); put(1, d, d, d);
    const h = hues[Math.min(6, K[i])], f = 0.35 + 0.65 * Math.pow(rho, K[i] * 3); put(2, h[0] * f, h[1] * f, h[2] * f);
  }
  cx.putImageData(out, 0, 0);
  const counts = {}; for (const k of K) counts[k] = (counts[k] || 0) + 1;
  const strip = (r) => r && { meanDiff8bit: +r.mean.toFixed(4), maxDiff8bit: r.max, fractionWithin2of255: +r.within2.toFixed(6) };
  return { wedgeDeg: wedge / DEG, size, rho, leftRight: strip(lr), topBottom: strip(tb), pixelsByReflectionCount: counts, png: cv.toDataURL('image/png') };
};

if (RENDER_MODE) {
  for (const id of ['loading', 'start', 'bar']) document.getElementById(id).classList.add('hidden');
  const frame = document.getElementById('frame');
  frame.style.width = OUT_W + 'px'; frame.style.height = OUT_H + 'px';
} else startLive();

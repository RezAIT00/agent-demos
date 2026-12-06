// ---------------------------------------------------------------------------
// Assembly, per-frame posing, the film, explore mode and the render hooks.
// ---------------------------------------------------------------------------
const canvas = document.createElement('canvas');
document.body.prepend(canvas);
const pipeline = new Pipeline(canvas, RENDER_MODE);
const WORLDS = {};
const VIEW = makeView();

function flushChunks(cyl) {
  const matBase = uberMaterial(['CYL']);
  const matLeaf = uberMaterial(['CYL', 'SWAY', 'LEAFY'], { double: true });
  const matCloth = uberMaterial(['CYL', 'SWAY'], { double: true });
  const matTower = uberMaterial(['TOWER', 'CYL']);
  const out = [];
  let tris = 0;
  // once a buffer is on the GPU the JavaScript copy is dead weight
  const release = function () { this.array = null; };
  WORLDS.triBy = {};
  CHUNKS.forEach((c, i) => {
    const entry = { s: Math.floor(i / NSLAB), k: i % NSLAB, meshes: {} };
    for (const [name, mat] of [['base', matBase], ['detail', matBase], ['trim', matBase], ['leaf', matLeaf], ['cloth', matCloth], ['tower', matTower]]) {
      const gb = c[name];
      if (!gb.ni) continue;
      tris += gb.triangles;
      WORLDS.triBy[name] = (WORLDS.triBy[name] || 0) + gb.triangles;
      const g = gb.build();
      if (name === 'tower') g.boundingSphere.radius += 3;
      for (const a of Object.values(g.attributes)) a.onUpload(release);
      g.index.onUpload(release);
      entry.meshes[name] = makeMesh(g, mat, cyl, { cast: name !== 'trim' });
      c[name] = null;
    }
    out.push(entry);
  });
  return { list: out, tris };
}

// metres from the camera inside which each layer is drawn (trim is sub-pixel beyond this)
const DETAIL = RENDER_MODE ? { detail: 430, trim: 190, leaf: 850, cloth: 850 } : { detail: 260, trim: 105, leaf: 520, cloth: 520 };
const _local = V3();
function cullChunks(camLocal, roomness) {
  const rc = Math.hypot(camLocal.y, camLocal.z), ac = Math.atan2(-camLocal.z, camLocal.y);
  const own = rc > R_CYL + 0.6 ? Math.acos(R_CYL / rc) : 0.08;
  const reachCity = own + Math.acos(R_CYL / (R_CYL + 40)), reachTower = own + Math.acos(R_CYL / (R_CYL + 57));
  for (const e of WORLDS.chunks.list) {
    const a = (e.s + 0.5) / NSEC * TAU, xc = -500 + 200 * (e.k + 0.5);
    const dang = Math.max(0, Math.abs(wrapPi(a - ac)) - PI / NSEC);
    const dx = Math.max(0, Math.abs(camLocal.x - xc) - 104);
    const dist = Math.hypot(dx, dang * R_CYL, Math.max(0, rc - R_CYL - 40));
    const vis = dang <= reachCity + 0.05;
    const m = e.meshes;
    if (m.base) m.base.visible = vis;
    if (m.detail) m.detail.visible = vis && dist < DETAIL.detail && roomness < 0.4;
    if (m.trim) m.trim.visible = vis && dist < DETAIL.trim && roomness < 0.4;
    if (m.leaf) m.leaf.visible = vis && dist < DETAIL.leaf && roomness < 0.4;
    if (m.cloth) m.cloth.visible = vis && dist < DETAIL.cloth && roomness < 0.4;
    if (m.tower) m.tower.visible = dang <= reachTower + 0.05;
  }
}

// pose the whole world: tAnim drives ambient motion, tm drives the music
function poseWorld(tAnim, view, tm = tAnim, rot) {
  G.uTime.value = tAnim; G.uTune.value = tm;
  const phi = rot !== undefined ? rot : Phi(tm);
  WORLDS.mech.update(tm, phi);
  const defl = G.uToothDefl.value;
  for (let i = 0; i < N_TEETH; i++) defl[i] = toothDeflection(i, tm);
  updateTowers(tm, view.pos, phi);
  ringPulses(tm, G.uRingPulse.value);
  _local.copy(view.pos); WORLDS.cyl.worldToLocal(_local);
  updateLife(tAnim, _local, view.roomness, tm, phi);
  cullChunks(_local, view.roomness);
  G.uFogAmt.value = 1 - view.roomness;
  G.uGlitter.value = smooth(0.15, 0.9, view.roomness);
}

// vibrating teeth and the governor are drawn at several sub-frame instants
function movers(tm, samples, rot) {
  const mech = WORLDS.mech;
  const teeth = [];
  const dt = 1 / 120;
  for (let i = 0; i < N_TEETH; i++) {
    const a = toothDeflection(i, tm - dt * 0.5), b = toothDeflection(i, tm), c = toothDeflection(i, tm + dt * 0.5);
    if (Math.max(Math.abs(a - b), Math.abs(c - b), Math.abs(a - c)) > 0.22) teeth.push(i);
  }
  const spinning = speedAt(tm) > 0.015 && rot === undefined;
  const meshes = teeth.map(i => mech.teeth[i]);
  if (spinning) meshes.push(mech.fan, mech.worm);
  if (!meshes.length) return null;
  const base = Phi(tm);
  const setRotor = a => {
    for (const m of [mech.fan, mech.worm]) { m.rotation.y = -840 * a; m.updateMatrix(); m.updateMatrixWorld(true); }
  };
  return {
    meshes, samples,
    apply(k, K) {
      const u = (k + 0.5) / K - 0.5;
      const ts = tm + u * dt;
      for (const i of teeth) G.uToothDefl.value[i] = toothDeflection(i, ts);
      if (spinning) setRotor(Phi(tm + u / 62));
    },
    restore() {
      for (const i of teeth) G.uToothDefl.value[i] = toothDeflection(i, tm);
      if (spinning) setRotor(base);
    },
  };
}

function renderFilmFrame(t) {
  t = clamp(t, 0, DURATION);
  const view = filmView(t, VIEW);
  poseWorld(t, view);
  pipeline.render(WORLDS, view, { movers: movers(t, RENDER_MODE ? 12 : 6), caption: captionAlpha(t), frame: Math.round(t * FPS) });
}

// link every shader program in parallel before the first frame needs it
async function precompile() {
  const r = pipeline.r;
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: pipeline.msaa });
  const proxy = new THREE.Scene(), seen = new Set();
  const add = (o, m) => {
    if (!m || seen.has(m.uuid)) return;
    seen.add(m.uuid);
    const p = o && o.isPoints ? new THREE.Points(o.geometry, m) : new THREE.Mesh(o ? o.geometry : fsGeo, m);
    p.frustumCulled = false;
    proxy.add(p);
  };
  for (const sc of [WORLDS.scene, WORLDS.room]) sc.traverse(o => { if (o.isMesh || o.isPoints) { add(o, o.material); add(o, o.userData.depth); } });
  for (const v of Object.values(pipeline)) if (v && v.isShaderMaterial) add(null, v);
  r.setRenderTarget(rt);
  await r.compileAsync(proxy, pipeline.camera);
  r.setRenderTarget(null);
  rt.dispose();
}

async function build() {
  const stage = async (f, label) => { setLoad(f); WORLDS.log.push([label, Math.round(performance.now() - t0)]); await yieldUI(); };
  const t0 = performance.now();
  WORLDS.log = [];
  await stage(0.03, 'start');
  const tex = generateTextures(pipeline.r);
  G.uAlb.value = tex.alb; G.uNrm.value = tex.nrm; G.uSign.value = makeSignAtlas();
  await stage(0.12, 'textures');
  const scene = new THREE.Scene(), room = new THREE.Scene(), cyl = new THREE.Group();
  scene.add(cyl);
  WORLDS.scene = scene; WORLDS.room = room; WORLDS.cyl = cyl;
  WORLDS.mech = buildMechanism(scene, cyl);
  await stage(0.2, 'mechanism');
  buildCity();
  await stage(0.42, 'city');
  buildTowers();
  WORLDS.scene.add(GLINTS);
  await stage(0.5, 'towers');
  WORLDS.chunks = flushChunks(cyl);
  await stage(0.56, 'chunks');
  buildLife(scene, cyl);
  await stage(0.6, 'life');
  buildSill(scene);
  buildRoomFar(room);
  await stage(0.64, 'room');
  const size = RENDER_MODE ? [1920, 1080, 1.5] : liveSize();
  pipeline.setSize(...size);
  // the live page writes the soundtrack while the driver links the shaders
  if (!RENDER_MODE) WORLDS.audio = synthesise();
  await precompile();
  await stage(0.68, 'shaders');
  renderFilmFrame(0);
  await stage(0.7, 'first frame');
}

// ------------------------------------------------------------------ live page
function liveSize() {
  const aspect = 16 / 9;
  let w = innerWidth, h = innerHeight;
  if (w / h > aspect) w = h * aspect; else h = w / aspect;
  canvas.style.width = Math.round(w) + 'px'; canvas.style.height = Math.round(h) + 'px';
  const px = Math.min(1920, Math.round(w * Math.min(devicePixelRatio || 1, 2)));
  return [px, Math.round(px / aspect), 1];
}

const live = {
  mode: 'idle', ctx: null, master: null, source: null, stems: null, t0: 0, paused: false,
  anim: 0, last: 0, tuneStart: null, tuneRot: null, wind: null,
  ex: { x: 0, th: 0, d: 8.4, dT: 8.4, yaw: 0, pitch: 0.4, blend: 1, from: null, drag: null },
  view: makeView(),
};

function audioBufferOf(ctx, L, R) {
  const b = ctx.createBuffer(2, L.length, SR);
  b.copyToChannel(L, 0); b.copyToChannel(R, 1);
  return b;
}
function stopAudio() {
  if (live.source) { try { live.source.stop(); } catch (e) { /* already stopped */ } live.source = null; }
  if (live.stems) { for (const s of live.stems.src) { try { s.stop(); } catch (e) { /* already stopped */ } } live.stems = null; }
}
function startFilm() {
  stopAudio();
  if (live.ctx.state === 'suspended') live.ctx.resume();
  live.paused = false;
  const src = live.ctx.createBufferSource();
  src.buffer = live.mixBuf; src.connect(live.ctx.destination);
  live.t0 = live.ctx.currentTime + 0.08;
  src.start(live.t0);
  live.source = src;
  live.mode = 'film';
  document.getElementById('wind').style.display = 'none';
  document.getElementById('hint').style.opacity = 0;
  canvas.style.cursor = 'default';
}

// explore mode plays the two perspectives side by side and crossfades them live
function playStems(offset) {
  const ctx = live.ctx;
  if (live.stems) for (const s of live.stems.src) { try { s.stop(); } catch (e) { /* done */ } }
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -8; comp.ratio.value = 12; comp.attack.value = 0.003; comp.release.value = 0.12; comp.knee.value = 4;
  comp.connect(ctx.destination);
  const gains = [ctx.createGain(), ctx.createGain()];
  const src = live.stemBufs.map((b, i) => {
    const s = ctx.createBufferSource(); s.buffer = b; s.connect(gains[i]); gains[i].connect(comp); s.start(0, Math.max(0, offset)); return s;
  });
  live.stems = { src, gains };
}
function ensureStemBuffers() {
  if (live.stemBufs) return;
  const a = AUDIO_CACHE;
  const scale = (st, g) => st.map(ch => { const o = new Float32Array(ch.length); for (let i = 0; i < ch.length; i++) o[i] = clamp(ch[i] * g, -1, 1); return o; });
  live.stemBufs = [scale(a.citizen, a.gain * 0.85), scale(a.room, a.gain * 1.1)].map(s => audioBufferOf(live.ctx, s[0], s[1]));
}
function ratchetSound() {
  const ctx = live.ctx, n = Math.round(0.9 * SR);
  const b = ctx.createBuffer(1, n, SR), d = b.getChannelData(0), rnd = mulberry32(5);
  for (let k = 0; k < 11; k++) {
    const s = Math.round((0.02 + k * 0.074) * SR);
    for (let i = 0; i < 700 && s + i < n; i++) d[s + i] += ((rnd() * 2 - 1) * 0.5 + Math.sin(i * 0.28) * 0.5) * Math.exp(-i / 110) * 0.35;
  }
  const src = ctx.createBufferSource(); src.buffer = b; src.connect(ctx.destination); src.start();
}

function startTune() {
  ensureStemBuffers();
  if (live.ctx.state === 'suspended') live.ctx.resume();
  live.paused = false;
  // wind first: ease the cylinder round to the start of the tune
  const cur = currentRot();
  let target = Phi(0);
  while (target <= cur + 0.05) target += TAU;
  stopAudio();
  ratchetSound();
  live.wind = { from: cur, to: target, t: 0, dur: 0.9 };
  live.tuneStart = null;
}
function currentTune() { return live.tuneStart === null ? null : live.ctx.currentTime - live.tuneStart; }
function currentRot() {
  if (live.wind) { const u = smooth(0, 1, live.wind.t / live.wind.dur); return lerp(live.wind.from, live.wind.to, u); }
  const t = currentTune();
  return Phi(t === null ? live.restT : Math.min(t, DURATION));
}

function enterExplore(fromTune) {
  const v = filmView(live.filmT || 0, makeView());
  const ex = live.ex;
  ex.from = { pos: v.pos.clone(), target: v.target.clone(), up: v.up.clone(), fov: v.fov };
  ex.blend = 0;
  const room = v.roomness > 0.5;
  const anchor = room ? V3(0, 285, -150) : V3(clamp(v.target.x, -480, 480), v.target.y, v.target.z);
  ex.x = room ? 0 : anchor.x;
  ex.th = Math.atan2(-anchor.z, anchor.y);
  const off = V3().subVectors(v.pos, anchor);
  const d = clamp(off.length(), 14, 6500);
  ex.d = ex.dT = Math.log(d);
  const f = exploreFrame(ex);
  off.normalize();
  ex.pitch = clamp(Math.asin(clamp(off.dot(f.up), -1, 1)), 0.04, 1.45);
  ex.yaw = Math.atan2(off.dot(f.right), off.dot(f.back));
  // keep the music going if we left the film early
  ensureStemBuffers();
  const t = live.filmT || 0;
  stopAudio();
  if (fromTune && t < DURATION - 0.1) { live.tuneStart = live.ctx.currentTime - t; playStems(t); }
  else { live.tuneStart = null; live.restT = DURATION; }
  live.mode = 'explore';
  live.anim = t;
  document.getElementById('hint').style.opacity = 0.8;
  canvas.style.cursor = 'grab';
}

function exploreFrame(ex) {
  const w = smooth(Math.log(140), Math.log(1500), ex.d);
  const radial = V3(0, Math.cos(ex.th), -Math.sin(ex.th));
  const up = radial.clone().lerp(V3(0, 1, 0), w).normalize();
  const right = V3(1, 0, 0);
  right.addScaledVector(up, -right.dot(up)).normalize();
  const back = V3().crossVectors(right, up).normalize();
  return { w, radial, up, right, back };
}
// tallest roof under a point given in cylinder coordinates (arc in metres)
function roofUnder(x, arc, margin) {
  let top = 0;
  for (const b of ROOFS) if (x > b.x0 - margin && x < b.x1 + margin && arc > b.a0 - margin && arc < b.a1 + margin && b.h > top) top = b.h;
  return top;
}
const streetness = d => 1 - smooth(Math.log(40), Math.log(170), d);

function exploreView(v, rot = 0, dt = 0) {
  const ex = live.ex;
  const f = exploreFrame(ex);
  // close to the ground the view settles into the nearest ring street
  const near = streetness(ex.d);
  const streetX = toothX(clamp(Math.round((ex.x + 490) / 20), 0, N_TEETH - 1));
  const surf = cylPos(lerp(ex.x, streetX, near), ex.th, R_CYL + lerp(6, 3.2, near));
  const pivot = surf.lerp(V3(0, 285, -150), f.w);
  const d = Math.exp(ex.d);
  const dir = V3().addScaledVector(f.back, Math.cos(ex.pitch) * Math.cos(ex.yaw))
    .addScaledVector(f.right, Math.cos(ex.pitch) * Math.sin(ex.yaw))
    .addScaledVector(f.up, Math.sin(ex.pitch));
  v.pos.copy(pivot).addScaledVector(dir, d);
  const r = Math.hypot(v.pos.y, v.pos.z);
  // never inside a house: lift straight up over whatever is there, settle back slowly
  let need = Math.abs(v.pos.x) < 526 ? 3.0 : 0;
  const h0 = r - R_CYL;
  if (need && h0 < 52) {
    const arc = mod(Math.atan2(-v.pos.z, v.pos.y) - rot, TAU) * R_CYL;
    const top = roofUnder(v.pos.x, arc, 0.7);
    if (top > 0 && h0 < top + 1.3) need = top + 1.3;
  }
  ex.floor = Math.max(need, (ex.floor || 0) - dt * 24);
  const minR = need ? R_CYL + ex.floor : 0;
  if (r < minR) { v.pos.y *= minR / r; v.pos.z *= minR / r; }
  v.target.copy(pivot);
  v.up.copy(f.up);
  v.fov = lerp(62, 36, f.w);
  if (ex.blend < 1 && ex.from) {
    const u = smooth(0, 1, ex.blend);
    v.pos.lerpVectors(ex.from.pos, v.pos.clone(), u);
    v.target.lerpVectors(ex.from.target, v.target.clone(), u);
    v.up.lerpVectors(ex.from.up, v.up.clone(), u).normalize();
    v.fov = lerp(ex.from.fov, v.fov, u);
  }
  const h = Math.max(1, Math.hypot(v.pos.y, v.pos.z) - R_CYL);
  finishView(v);
  v.near = v.roomness > 0.3 ? lerp(10, 200, v.roomness) : clamp(h * 0.08, 0.4, 20);
  v.exposure = 1.05 + 0.35 * clamp(-(Math.cos(ex.th) * SUN.y - Math.sin(ex.th) * SUN.z) * 3) * (1 - v.roomness);
  return v;
}

// keep the frame rate up by trading internal resolution, with hysteresis
const LIVE_SCALES = [1, 0.84, 0.72, 0.62];
function adaptResolution(ms) {
  const a = live.adapt || (live.adapt = { level: 0, avg: 16, since: 0, calm: 0 });
  if (ms <= 0 || ms > 200) return;
  a.avg += (ms - a.avg) * 0.06;
  a.since += ms;
  if (a.since < 900) return;
  let level = a.level;
  if (a.avg > 20 && level < LIVE_SCALES.length - 1) { level++; a.calm = 12000; }
  else if (a.avg < 17.2 && level > 0) { a.calm -= a.since; if (a.calm <= 0) { level--; a.calm = 6000; } }
  a.since = 0;
  if (level !== a.level) {
    a.level = level; a.avg = 16;
    const s = liveSize();
    pipeline.setSize(s[0], s[1], LIVE_SCALES[level]);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - (live.last || now)) / 1000);
  if (live.mode !== 'idle' && !live.paused && live.last) adaptResolution(now - live.last);
  live.last = now;
  if (live.mode === 'film') {
    if (live.paused) return;
    const t = clamp(live.ctx.currentTime - live.t0 - (live.ctx.outputLatency || 0), 0, DURATION);
    live.filmT = t;
    renderFilmFrame(t);
    if (t >= DURATION) enterExplore(false);
  } else if (live.mode === 'explore') {
    const ex = live.ex;
    if (!live.paused) live.anim += dt;
    ex.blend = Math.min(1, ex.blend + dt / 1.4);
    ex.d += (ex.dT - ex.d) * Math.min(1, dt * 6);
    const prevRot = live.rot === undefined ? currentRot() : live.rot;
    if (live.wind && !live.paused) {
      live.wind.t += dt;
      if (live.wind.t >= live.wind.dur) { live.wind = null; live.tuneStart = live.ctx.currentTime; playStems(0); }
    }
    const tt = currentTune();
    const tm = live.wind ? 0 : tt === null ? live.restT : Math.min(tt, DURATION);
    if (tt !== null && tt >= DURATION) { live.tuneStart = null; live.restT = DURATION; }
    live.rot = currentRot();
    // close to the surface the camera rides with the cylinder
    const ride = 1 - smooth(Math.log(90), Math.log(600), ex.d);
    ex.th += wrapPi(live.rot - prevRot) * ride;
    // while zooming down, swing round to look along the street rather than across it
    if (ex.dT < ex.d - 0.002 && ex.dT < Math.log(170) && !ex.drag) {
      const along = Math.round(ex.yaw / PI) * PI;
      ex.yaw += (along - ex.yaw) * Math.min(1, dt * 4);
      ex.pitch += (Math.min(ex.pitch, 0.3) - ex.pitch) * Math.min(1, dt * 2);
    }
    const v = exploreView(live.view, live.rot, dt);
    // coming down from the room towards a still cylinder winds it up
    if (live.tuneStart === null && !live.wind && !live.paused && Math.exp(ex.dT) < 700 && ex.blend >= 1) startTune();
    poseWorld(live.anim, v, tm, live.wind ? live.rot : undefined);
    if (live.stems) {
      const p = v.persp;
      live.stems.gains[0].gain.setTargetAtTime(Math.cos(p * PI / 2), live.ctx.currentTime, 0.08);
      live.stems.gains[1].gain.setTargetAtTime(Math.sin(p * PI / 2), live.ctx.currentTime, 0.08);
    }
    pipeline.render(WORLDS, v, { movers: movers(tm, 6, live.wind ? live.rot : undefined), caption: 0, frame: Math.round(live.anim * FPS) });
  }
}

function bindInput() {
  const ex = live.ex;
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (live.mode !== 'explore') return;
    ex.drag = { x: e.clientX, y: e.clientY, travel: e.button === 2 || e.shiftKey };
    canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', e => {
    if (!ex.drag || live.mode !== 'explore') return;
    const dx = e.clientX - ex.drag.x, dy = e.clientY - ex.drag.y;
    ex.drag.x = e.clientX; ex.drag.y = e.clientY;
    if (ex.drag.travel) {
      const k = Math.exp(ex.d) * 0.0014;
      ex.x = clamp(ex.x - (dx * Math.cos(ex.yaw) + dy * Math.sin(ex.yaw)) * k, -480, 480);
      ex.th += (dx * Math.sin(ex.yaw) - dy * Math.cos(ex.yaw)) * k / R_CYL;
    } else {
      ex.yaw -= dx * 0.0055;
      ex.pitch = clamp(ex.pitch + dy * 0.0042, 0.04, 1.45);
    }
  });
  const up = () => { ex.drag = null; if (live.mode === 'explore') canvas.style.cursor = 'grab'; };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  addEventListener('wheel', e => {
    if (live.mode !== 'explore') return;
    e.preventDefault();
    ex.dT = clamp(ex.dT + clamp(e.deltaY, -240, 240) * 0.0016, Math.log(14), Math.log(6200));
  }, { passive: false });
  addEventListener('keydown', e => {
    if (!live.ctx || e.repeat) return;
    if (e.code === 'Space') {
      e.preventDefault();
      live.paused = !live.paused;
      if (live.paused) live.ctx.suspend(); else live.ctx.resume();
    } else if (e.code === 'KeyT') { live.wind = null; startFilm(); }
    else if (e.code === 'KeyE' && live.mode === 'film') enterExplore(true);
    else if (e.code === 'KeyW' && live.mode === 'explore') startTune();
  });
  addEventListener('resize', () => {
    if (!WORLDS.chunks) return;
    const s = liveSize();
    pipeline.setSize(s[0], s[1], live.adapt ? LIVE_SCALES[live.adapt.level] : 1);
    if (live.mode === 'idle') renderFilmFrame(0);
  });
}

// ----------------------------------------------------------------------- boot
if (RENDER_MODE) {
  document.getElementById('ui').style.display = 'none';
  window.ready = (async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    await build();
    return true;
  })();
  window.renderAt = t => { renderFilmFrame(t); return true; };
  window.renderAudio = async () => { const a = await synthesise(); return wavBuffer(a.left, a.right); };
} else {
  window.ready = (async () => {
    await build();
    setLoad(0.85);
    const a = await WORLDS.audio;
    live.ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SR, latencyHint: 'interactive' });
    live.mixBuf = audioBufferOf(live.ctx, a.left, a.right);
    live.restT = DURATION;
    document.getElementById('load').style.display = 'none';
    const wind = document.getElementById('wind');
    wind.style.display = 'block';
    renderFilmFrame(0);
    bindInput();
    wind.addEventListener('click', () => startFilm());
    canvas.addEventListener('click', () => { if (live.mode === 'idle') startFilm(); });
    requestAnimationFrame(frame);
    return true;
  })();
  window.renderAudio = async () => { const a = await synthesise(); return wavBuffer(a.left, a.right); };
}
window.scoreJSON = scoreJSON;
// free camera for composing shots while authoring
function renderView(t, pos, target, fov = 50, near = 1, upw) {
  const v = filmView(t, VIEW);
  v.pos.set(...pos); v.target.set(...target); v.up.set(0, 1, 0);
  if (upw === 0) v.up.set(0, pos[1], pos[2]).normalize();
  v.fov = fov; v.near = near;
  finishView(v); v.near = near;
  poseWorld(t, v);
  pipeline.render(WORLDS, v, { movers: movers(t, 10), caption: captionAlpha(t), frame: Math.round(t * FPS) });
}
window.__mbc = { ROOFS, AVENUES, ZONES, CANAL, LIFE, pipeline, WORLDS, live, filmView, makeView, NOTES, TEETH, G, synthesise, renderFilmFrame, renderView, toothDeflection, Phi };

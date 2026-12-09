// ---------- live page: one play button, the film with sound, then the kaleidoscope in your hands ----------
const el = (id) => document.getElementById(id);
const MIRRORS = [{ wedge: PI / 6 }, { wedge: PI / 4 }, { wedge: PI / 3 }, { tri: true }];
const LEVELS = [0.5, 0.6, 0.72, 0.85, 1.0, 1.2];
const Live = {
  mode: 'loading', level: 3, paused: false, mirrors: 0, times: [], lastLevelChange: 0, filmT: 0,
  explore: null, audio: null, ctx: null, source: null, startAt: 0, clock: 0,
};

function fitFrame() {
  const f = el('frame');
  const h = Math.min(window.innerHeight, window.innerWidth / 0.8);
  f.style.width = Math.round(h * 0.8) + 'px';
  f.style.height = Math.round(h) + 'px';
}
function applyLevel() {
  const q = LEVELS[Live.level];
  App.W = Math.round((OUT_W * q) / 2) * 2;
  App.H = Math.round((OUT_H * q) / 2) * 2;
}
// keep the frame rate comfortably above 40 fps by trading resolution
function adapt(dt, now) {
  if (dt > 0.25) return;
  Live.times.push(dt);
  if (Live.times.length < 40 || now - Live.lastLevelChange < 1500) { if (Live.times.length > 40) Live.times.shift(); return; }
  const sorted = Live.times.slice().sort((a, b) => a - b);
  const med = sorted[sorted.length >> 1];
  let next = Live.level;
  if (med > 1 / 46 && Live.level > 0) next--;
  else if (med < 1 / 57 && Live.level < LEVELS.length - 1) next++;
  if (next !== Live.level) { Live.level = next; applyLevel(); Live.lastLevelChange = now; }
  Live.times.length = 0;
}

// ---- audio ----
async function startAudio(offset = 0) {
  if (!Live.ctx) Live.ctx = new AudioContext({ sampleRate: 48000 });
  await Live.ctx.resume();
  if (!Live.buffer) {
    const a = await soundtrack();
    const b = Live.ctx.createBuffer(2, a.left.length, a.sampleRate);
    b.copyToChannel(a.left, 0); b.copyToChannel(a.right, 1);
    Live.buffer = b;
    Live.gain = Live.ctx.createGain(); Live.gain.connect(Live.ctx.destination);
  }
  if (Live.source) { Live.source.stop(); Live.source.disconnect(); }
  const s = Live.ctx.createBufferSource();
  s.buffer = Live.buffer; s.loop = true; s.connect(Live.gain);
  const when = Live.ctx.currentTime + 0.05;
  s.start(when, offset % 40);
  Live.source = s; Live.startAt = when - offset;
  Live.gain.gain.setValueAtTime(1, when);
}

async function playFilm() {
  leaveExplore();
  Live.paused = false;
  await startAudio(0);
  Live.mode = 'film';
  el('start').classList.add('hidden');
  el('bar').classList.remove('hidden');
}

// ---- explore ----
function leaveExplore() { App.kal.live = null; Live.explore = null; setMirrors(0); }
function setMirrors(i) {
  Live.mirrors = i;
  const m = MIRRORS[i], u = App.kal.u;
  u.uTri.value = m.tri ? 1 : 0;
  u.uWedge.value = m.wedge || KAL.WEDGE;
}
function enterExplore(t) {
  const s = simTimeAt(clamp(t, 0, FILM_DUR - 0.001));
  const bodies = liveBodies(App.sim, s);
  const roll = App.kal.roll(s);
  App.kal.live = { bodies, roll, cell: simCell(App.sim, s) };
  Live.explore = { spin: 0.25, zoom: 0, zoomTo: 0, time: t, acc: 0, dive: null, look: [0, 0], lookTo: [0, 0], fov: 1 };
  Live.mode = 'explore';
}
function stepExplore(dt) {
  const E = Live.explore, L = App.kal.live;
  E.time += dt;
  E.zoom += (E.zoomTo - E.zoom) * Math.min(1, dt * 3.2);
  E.look[0] += (E.lookTo[0] - E.look[0]) * Math.min(1, dt * 5); E.look[1] += (E.lookTo[1] - E.look[1]) * Math.min(1, dt * 5);
  const drag = E.dragRoll || 0; E.dragRoll = 0;
  E.spin = E.spin * Math.exp(-dt * 1.4) + (drag / Math.max(dt, 1e-3)) * (1 - Math.exp(-dt * 12)) * 0.8;
  L.roll += drag + E.spin * dt * 0.15;
  const wc = 0.45 + Math.min(Math.abs(E.spin) * 0.8, 2.5);
  L.cell += wc * dt;
  E.acc = Math.min(E.acc + dt, 0.05);
  while (E.acc >= SIM.dt) { physicsStep(L.bodies, L.roll, wc, SIM.dt); E.acc -= SIM.dt; }
  const d = E.dive;
  if (d) {
    d.k = clamp(d.k + (d.out ? -dt / 1.1 : dt / 1.9));
    if (d.out && d.k <= 0) E.dive = null;
  }
}
function exploreCamera() {
  const E = Live.explore, kal = App.kal;
  const u = E.zoom * 10.4;
  const z = KC.z(u), roll = kal.live.roll, th = -PI / 2 + roll;
  const tri = MIRRORS[Live.mirrors].tri;
  const off = tri ? mix(kal.u.uTriC.value, 9, smooth(0.6, 1, E.zoom)) : KC.off(u);
  const pos = V3(Math.cos(th) * off, Math.sin(th) * off, -z), quat = new THREE.Quaternion();
  // looking further in: turn towards where the places have settled
  const k = smooth(0.45, 1, E.zoom);
  if (k > 0) {
    kal.pose(0);
    const c = V3(0, 0, 0);
    let sum = 0;
    for (let i = 0; i < kal.sim.N; i++) {
      if (kal.sim.defs[i].kind !== 'place') continue;
      const q = kal.states[i].p, dx = q.x - pos.x, dy = q.y - pos.y, w = 1 / (1 + (dx * dx + dy * dy) * 0.06);
      c.addScaledVector(q, w); sum += w;
    }
    c.multiplyScalar(1 / sum);
    E.aim = E.aim ? E.aim.lerp(c, 0.03) : c;
    quat.slerp(lookQuat(pos, E.aim, V3(0, 1, 0)), k);
  }
  return { pos, quat, vfov: KC.vfov(u), shiftY: 0, focus: Math.max(KAL.Z0 + 3 - z, 5), aperture: 0 };
}
function diveCamera() {
  const E = Live.explore, d = E.dive, kal = App.kal;
  const from = exploreCamera();
  const body = kal.placeBody(d.place);
  kal.pose(0);
  const st = kal.states[body];
  const n = V3(0, 0, 1).applyQuaternion(st.q).lerp(V3(0, 0, 1), 0.25).normalize(), up = V3(0, 1, 0).applyQuaternion(st.q);
  const k = smoother(0, 1, clamp(d.k / 0.85));
  const to = st.p.clone().addScaledVector(n, mix(9, 3.6, smooth(0.5, 1, d.k)));
  // travel down the tube along the junction first, then swing onto the piece
  const via = V3(st.p.x * 0.25, st.p.y * 0.25, -KAL.L + 6);
  const pos = from.pos.clone().lerp(via, k).lerp(via.clone().lerp(to, k), k);
  const q = from.quat.clone().slerp(lookQuat(to, st.p, up), smooth(0.35, 0.9, d.k));
  return { pos, quat: q, vfov: mix(from.vfov, 50, k), shiftY: 0, focus: Math.max(pos.distanceTo(st.p) - 1, 2), aperture: 0 };
}

// the same folding as the shader, to find which piece lies under the pointer
function foldRay(ro, rd) {
  const kal = App.kal, u = kal.u;
  if (!(ro.z > -KAL.L && rd.z < -1e-4)) return { o: ro, d: rd };
  const tm = (-KAL.L - ro.z) / rd.z;
  const px = ro.x + rd.x * tm, py = ro.y + rd.y * tm;
  const roll = kal.live ? kal.live.roll : 0;
  if (u.uTri.value > 0.5) {
    const a = u.uTriA.value, c = [Math.sin(roll) * u.uTriC.value, -Math.cos(roll) * u.uTriC.value];
    const N = [[Math.sin(roll), -Math.cos(roll)], [Math.cos(roll + PI / 6), Math.sin(roll + PI / 6)], [Math.cos(roll + (PI * 5) / 6), Math.sin(roll + (PI * 5) / 6)]];
    let q = [px - c[0], py - c[1]], dd = [rd.x, rd.y];
    for (let it = 0; it < 16; it++) {
      const ds = N.map((n) => q[0] * n[0] + q[1] * n[1] - a);
      const mx = Math.max(...ds);
      if (mx <= 0) break;
      const n = N[ds.indexOf(mx)];
      q = [q[0] - 2 * mx * n[0], q[1] - 2 * mx * n[1]];
      const dn = dd[0] * n[0] + dd[1] * n[1];
      dd = [dd[0] - 2 * dn * n[0], dd[1] - 2 * dn * n[1]];
    }
    return { o: V3(c[0] + q[0], c[1] + q[1], -KAL.L), d: V3(dd[0], dd[1], rd.z).normalize() };
  }
  const W = u.uWedge.value, th0 = -PI / 2 - W / 2 + roll;
  const wrap = (a) => ((((a + PI) % TAU) + TAU) % TAU) - PI;
  let xo = W / 2;
  if (Math.hypot(ro.x, ro.y) > 0.02) xo = clamp(wrap(Math.atan2(ro.y, ro.x) - th0), 0, W);
  const au = xo + wrap(Math.atan2(py, px) - th0 - xo);
  const m = Math.floor(au / W), odd = ((m % 2) + 2) % 2;
  const af = odd === 0 ? au - m * W : (m + 1) * W - au;
  const len = Math.hypot(px, py), ad = Math.atan2(rd.y, rd.x) - th0, adf = odd === 0 ? ad - m * W : (m + 1) * W - ad, dl = Math.hypot(rd.x, rd.y);
  return { o: V3(len * Math.cos(th0 + af), len * Math.sin(th0 + af), -KAL.L), d: V3(dl * Math.cos(th0 + adf), dl * Math.sin(th0 + adf), rd.z).normalize() };
}
function pick(ndcX, ndcY) {
  const kal = App.kal, cam = exploreCamera();
  const ty = Math.tan((cam.vfov * DEG) / 2), tx = ty * 0.8;
  const rd = V3(ndcX * tx, ndcY * ty, -1).normalize().applyQuaternion(cam.quat);
  const ray = foldRay(cam.pos, rd);
  kal.pose(0);
  let best = 1e9, hit = -1;
  for (let i = 0; i < kal.sim.N; i++) {
    const c = kal.states[i].p.clone().sub(ray.o);
    const along = c.dot(ray.d);
    if (along < 0) continue;
    const r = kal.sim.defs[i].r * (kal.sim.defs[i].kind === 'place' ? 1.05 : 0.85);
    const off2 = c.lengthSq() - along * along;
    if (off2 < r * r && along < best) { best = along; hit = i; }
  }
  return hit;
}

// ---- drawing ----
function placeView(place, t, target) {
  const { post } = App, P = App.places.places[place], w = P.world, E = Live.explore;
  w.update(t);
  P.mirror?.(0, 0);
  const base = P.camera(t, E.look[0], E.look[1], 1792);
  const cam = _tcam;
  cam.position.copy(base.position); cam.quaternion.copy(base.quaternion);
  cam.fov = base.fov * E.fov; cam.aspect = 0.8; cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  post.clearAccum();
  w.render(renderer, cam, post.sample, { seed: 1 });
  post.add(post.sample.texture, 1);
  post.layer({}, target);
}
function drawExplore(frame) {
  const { post, kal } = App, E = Live.explore, d = E.dive;
  post.resize(App.W, App.H);
  const t = E.time % 600;
  let hdr = null, grade = GRADE_KAL;
  const showPlace = d ? smooth(0.82, 1.0, d.k) : 0;
  if (showPlace < 1) {
    const cam = d ? diveCamera() : exploreCamera();
    kal.u.uWinMix.value = 0; kal.u.uPortal.value.set(-1, 0, 0, 0);
    updatePlaces(t, cam, 0);
    post.clearAccum();
    renderKaleidoSamples(t, () => cam, { samples: 1, mirrors: !d || d.k < 0.55, simTime: 0 });
    post.layer({}, post.layerA);
    hdr = post.layerA.texture;
  }
  if (showPlace > 0) {
    placeView(d.place, t, post.layerB);
    if (showPlace >= 1) { hdr = post.layerB.texture; grade = GRADE_TULIP; }
    else { hdr = post.composite({ mix: showPlace }).texture; grade = mixGrade(GRADE_KAL, GRADE_TULIP, showPlace); }
  }
  post.present(hdr, { ...grade, frame }, null, OUT_W, OUT_H);
}

// ---- input ----
function setupInput() {
  const canvasEl = el('c');
  let down = null;
  canvasEl.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: 0 }; canvasEl.setPointerCapture(e.pointerId); });
  canvasEl.addEventListener('pointermove', (e) => {
    showBar();
    if (!down || Live.mode !== 'explore') return;
    const r = canvasEl.getBoundingClientRect();
    const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
    down.lx = e.clientX; down.ly = e.clientY; down.moved += Math.abs(dx) + Math.abs(dy);
    const E = Live.explore;
    if (E.dive) { E.lookTo[0] = clamp(E.lookTo[0] - (dx / r.width) * 2.4, -1, 1); E.lookTo[1] = clamp(E.lookTo[1] + (dy / r.height) * 2.0, -0.8, 1); }
    else {
      // turn the tube: angle swept around the middle of the frame
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const a0 = Math.atan2(e.clientY - dy - cy, e.clientX - dx - cx), a1 = Math.atan2(e.clientY - cy, e.clientX - cx);
      let da = a1 - a0; if (da > PI) da -= TAU; if (da < -PI) da += TAU;
      E.dragRoll = (E.dragRoll || 0) - da * clamp(Math.hypot(e.clientX - cx, e.clientY - cy) / (r.width * 0.18)) + 0;
    }
  });
  canvasEl.addEventListener('pointerup', (e) => {
    const wasClick = down && down.moved < 7;
    down = null;
    if (!wasClick || Live.mode !== 'explore') return;
    const E = Live.explore;
    if (E.dive) { E.dive.out = true; E.lookTo = [0, 0]; E.fov = 1; return; }
    const r = canvasEl.getBoundingClientRect();
    const hit = pick(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    if (hit >= 0 && App.sim.defs[hit].kind === 'place') E.dive = { place: App.kal.assign.place[hit], k: 0, out: false };
    else E.zoomTo = clamp(E.zoomTo + 0.3);
  });
  canvasEl.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (Live.mode !== 'explore') return;
    const E = Live.explore;
    if (E.dive) E.fov = clamp(E.fov * Math.exp(e.deltaY * 0.001), 0.3, 1.15);
    else E.zoomTo = clamp(E.zoomTo - e.deltaY * 0.00065);
  }, { passive: false });
  const toggleExplore = () => {
    if (Live.mode === 'film') enterExplore(Live.filmT);
    else if (Live.mode === 'explore') { if (Live.explore.dive) { Live.explore.dive.out = true; Live.explore.fov = 1; } else playFilm(); }
  };
  const cycle = () => {
    if (Live.mode === 'film') enterExplore(Live.filmT);
    if (Live.mode !== 'explore') return;
    Live.explore.dive = null; Live.explore.zoomTo = Math.min(Live.explore.zoomTo, 0.35);
    setMirrors((Live.mirrors + 1) % MIRRORS.length);
  };
  const pause = () => {
    if (Live.mode !== 'film' && Live.mode !== 'explore') return;
    Live.paused = !Live.paused;
    if (Live.ctx) Live.paused ? Live.ctx.suspend() : Live.ctx.resume();
  };
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (Live.mode === 'ready' && (k === ' ' || k === 'enter')) { e.preventDefault(); playFilm(); return; }
    if (Live.mode === 'loading' || Live.mode === 'ready') return;
    if (k === 'e') toggleExplore();
    else if (k === 'm') cycle();
    else if (k === 't') playFilm();
    else if (k === ' ') { e.preventDefault(); pause(); }
    else if (k === 'escape' && Live.explore?.dive) { Live.explore.dive.out = true; Live.explore.fov = 1; }
  });
  el('play').addEventListener('click', () => playFilm());
  el('bReplay').addEventListener('click', () => playFilm());
  el('bPause').addEventListener('click', pause);
  el('bMirror').addEventListener('click', cycle);
  window.addEventListener('resize', fitFrame);
}
let barTimer = 0;
function showBar() {
  if (Live.mode !== 'explore' && !(Live.mode === 'film' && Live.paused)) return;
  const bar = el('bar');
  bar.classList.add('on');
  clearTimeout(barTimer);
  barTimer = setTimeout(() => bar.classList.remove('on'), 2200);
}

async function startLive() {
  fitFrame();
  setupInput();
  applyLevel();
  App.live = true;
  soundtrack(); // synthesised in a worker while the shaders compile; play waits for it if need be
  await window.ready;
  App.post.msaa = 4; App.post.W = 0; // the live view is antialiased by MSAA instead of many samples
  App.post.resize(App.W, App.H);
  renderFrame(0, { live: true }); // the first frame sits behind the play button
  el('loading').classList.add('hidden');
  el('start').classList.remove('hidden');
  Live.mode = 'ready';
  let last = performance.now(), frame = 0;
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    if (Live.mode === 'ready' || Live.paused) return;
    frame++;
    if (Live.mode === 'film') {
      const t = Math.max(0, Live.ctx.currentTime - Live.startAt);
      if (t >= FILM_DUR - 0.02) { enterExplore(0); Live.gain.gain.linearRampToValueAtTime(0.7, Live.ctx.currentTime + 2); return; }
      Live.filmT = t;
      renderFrame(t, { live: true });
    } else if (Live.mode === 'explore') {
      stepExplore(Math.min(dt, 1 / 30));
      drawExplore(frame);
    }
    adapt(dt, now);
  };
  requestAnimationFrame(loop);
}
window.Live = Live;

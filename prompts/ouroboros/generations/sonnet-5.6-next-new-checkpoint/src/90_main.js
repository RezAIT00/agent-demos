// ---------------------------------------------------------------------------
// Composition of the nested worlds, the render API and the live page.
// ---------------------------------------------------------------------------
const lin = (a, b, t) => lerp(a, b, t);
const BLACK = new THREE.Color(0, 0, 0);
const has = name => W[name] !== undefined;

// piecewise-linear (smoothed) curve over film time, periodic
function curve(keys, t) {
  const u = mod(t, 30);
  let a = keys[keys.length - 1], b = keys[0];
  if (u < keys[0][0]) return lerp(a[1], b[1], smooth(a[0] - 30, b[0], u));
  for (let i = 0; i < keys.length - 1; i++) if (u >= keys[i][0] && u < keys[i + 1][0]) { a = keys[i]; b = keys[i + 1]; return lerp(a[1], b[1], smooth(a[0], b[0], u)); }
  return lerp(a[1], b[1], smooth(a[0], b[0] + 30, u));
}

const EXPOSURE_KEYS = [[0, 1.0], [1.6, 1.05], [3.0, 1.12], [5.4, 0.98], [6.4, 0.96], [9.5, 1.0], [11.5, 1.02], [14.6, 1.0], [16.5, 1.04], [18.9, 1.05], [21.5, 1.05], [23.6, 1.0], [27.5, 1.0]];
const BLOOM_KEYS = [[0, 0.07], [2.5, 0.075], [5.2, 0.06], [6.2, 0.085], [9.5, 0.075], [11.5, 0.055], [16.5, 0.06], [21, 0.07], [24, 0.06], [27.5, 0.07]];

function timeInfo(cam) {
  const t = cam.t;
  const pPlanet = inWorld(cam, 3);
  const altKm = (pPlanet.pos.length() - 1) * PLANET_KM;
  const inSpace = (t >= 1.0 && t < 15.5);
  return { t, altKm, inSpace };
}

function clearDepth(target) { renderer.setRenderTarget(target); renderer.clear(false, true, false); }

function worldCamLocal(cam, j, near, far) {
  const w = inWorld(cam, j);
  return setCam(WORLD_CAMS[j], w.pos, cam.quat, cam.fov, near, far);
}

function worldCam(cam, j, nearA, farA) {
  const w = inWorld(cam, j);
  return setCam(WORLD_CAMS[j], w.pos, cam.quat, cam.fov, nearA / w.scale, farA / w.scale);
}

const FRAME_LOOK = { dof: null };

function renderScene(t, target, anim) {
  // `t` drives the camera and story state, `anim` drives looping life (same thing when rendering)
  const cam = cameraAt(t);
  const u = cam.t, k = cam.k, d = cam.d;
  const a = anim === undefined ? u : mod(anim, 30);
  renderer.setRenderTarget(target);
  renderer.setClearColor(BLACK, 1);
  renderer.clear(true, true, false);
  FRAME_LOOK.dof = null;

  const marbleZone = (u >= 21.8 || u < 1.9);
  if (k === 1 || k === 2 || k === 3) {
    // ---- space ----
    const tinfo = timeInfo(cam);
    if (has('galaxy')) drawGalaxy(target, worldCamLocal(cam, 1, 0.002, 2000), u, {});
    if (k === 1) {
      if (has('solar')) { clearDepth(target); W.solar.draw(target, worldCam(cam, 2, d * 0.004, d * 40), u, a, cam); }
      if (u < 2.4 && has('marble')) W.marble.drawShellOnly(target, cam, u, a);
    } else if (k === 2) {
      const nearA = d * 0.008, farA = d * 3000;
      clearDepth(target);
      if (has('solar')) W.solar.draw(target, worldCam(cam, 2, nearA, farA), u, a, cam);
      if (has('planet')) { W.planet.draw(target, worldCam(cam, 3, nearA, farA), u, a, cam); drawAtmosphere(target, WORLD_CAMS[3], 1); }
    } else {
      clearDepth(target);
      const nearA = Math.max(d * 0.01, 2e-6), farA = Math.max(d * 60, 30);
      if (has('solar') && tinfo.altKm > 1500) { W.solar.draw(target, worldCam(cam, 2, 0.02 * 0.22, 4000 * 0.22), u, a, cam); clearDepth(target); }
      const patch = has('coast') && tinfo.altKm < 900 ? () => W.coast.drawFromOrbit(target, cam, u, a, nearA, farA) : null;
      if (has('planet')) W.planet.draw(target, worldCam(cam, 3, nearA, farA), u, a, cam, patch);
      if (has('planet')) drawAtmosphere(target, WORLD_CAMS[3], 1 - lowSky(tinfo.altKm));
      if (has('coast')) W.coast.drawLowAtmosphere(target, cam, u, a, lowSky(tinfo.altKm));
    }
  } else if (k === 4 || k === 5) {
    // ---- under the dusk sky ----
    const unit = k === 4 ? 1 : 0.001;          // active units in km
    const dKm = d * unit;
    if (has('coast')) {
      const nearKm = k === 4 ? clamp(dKm * 0.03, 0.004, 0.4) : clamp(dKm * 0.05, 0.004, 0.05);
      W.coast.draw(target, cam, u, a, nearKm / unit, 1500 / unit, { deferClouds: true });
    }
    clearDepth(target);
    const nearA = k === 4 ? clamp(d * 0.02, 0.002, 0.2) : clamp(d * 0.035, 0.012, 6);
    const farA = k === 4 ? 40 : 40000;
    if (has('city') && u >= 14.0) W.city.draw(target, worldCam(cam, 5, nearA, farA), u, a, cam);
    if (has('coast')) W.coast.finishClouds(target);
    if (has('room') && u >= 19.0 && k === 5) W.room.draw(target, worldCam(cam, 6, nearA, farA), u, a, cam);
    if (has('marble') && u >= 22.6 && k === 5) W.marble.draw(target, cam, u, a, nearA, farA);
    if (k === 5 && u > 22.2) {
      const focusRoom = Math.max(0.05, inWorld(cam, 6).pos.z);       // pane first, then the child
      const toMarble = inWorld(cam, 6).pos.distanceTo(P6);
      const f = lerp(focusRoom, toMarble, smooth(22.95, 23.2, u) * 0.0);
      FRAME_LOOK.dof = { focus: f, near: nearA, far: farA, aperture: 3.0 * smooth(22.2, 23.0, u), sky: 200 };
    }
  } else {
    // ---- the room, and the marble in the child's hand ----
    const toRoom = k === 6 ? 1 : NEST[6];       // active units in metres
    const camRoom = inWorld(cam, 6).pos;
    const distM = camRoom.distanceTo(P6);
    const insideMarble = k === 0 && d < 1.0;
    const needRoom = !(k === 0 && u < 15 && d < 1.12);
    // until the camera is through the window we still see the facade around it
    const outside = k === 6 && camRoom.z > -0.15;
    if (needRoom && has('room')) {
      if (has('coast')) W.coast.draw(target, cam, u, a, 8 / toRoom, 1500000 / toRoom);
      clearDepth(target);
      if (has('city')) W.city.draw(target, worldCam(cam, 5, 3 / toRoom, 40000 / toRoom), u, a, cam, { noHero: true });
    }
    const nearM = clamp(distM * 0.04, 0.0006, 0.04), farM = 60;
    const nearA = nearM / toRoom, farA = farM / toRoom;
    clearDepth(target);
    if (outside && has('city')) W.city.drawHero(target, worldCam(cam, 5, nearA, farA), u, a, cam);
    if (needRoom && has('room')) W.room.draw(target, worldCam(cam, 6, nearA, farA), u, a, cam);
    if (has('marble')) W.marble.draw(target, cam, u, a, nearA, farA);

    // depth of field: rain-beaded pane first, then pulled to the child, then true macro
    const zPane = Math.abs(camRoom.z);
    const surf = Math.max(0.004, distM - 0.0074);
    let focus = surf, aperture;
    if (k === 6) {
      const pull = smooth(23.35, 24.15, u);
      focus = Math.exp(lerp(Math.log(Math.max(0.15, camRoom.z > 0 ? zPane : 0.5)), Math.log(Math.max(0.05, surf)), pull));
      aperture = lerp(3.2, 6.5, smooth(24.3, 26.2, u)) + 15 * smooth(26.0, 27.5, u);
    } else {
      aperture = u > 15 ? lerp(21.5, 30, smooth(27.5, 29.6, u)) : lerp(30, 0, smooth(0.45, 1.15, u));
    }
    FRAME_LOOK.dof = { focus, near: nearM, far: farM, aperture, sky: 40, unit: 1 };
    if (insideMarble) FRAME_LOOK.dof = null;
  }
  return cam;
}

function lookFor(t) {
  const u = mod(t, 30);
  return {
    exposure: curve(EXPOSURE_KEYS, u),
    bloom: curve(BLOOM_KEYS, u),
    vig: 0.30, sat: 1.05,
    tint: V3(1, 1, 1),
    dof: FRAME_LOOK.dof,
  };
}

// how far things move on screen during the shutter decides the sample count
function subframeCount(t) {
  const sh = 1 / 120;
  const a = cameraAt(t - sh / 2), b = cameraAt(t + sh / 2);
  const bi = inWorld(b, a.k).pos;
  const move = a.pos.distanceTo(bi) / a.d;
  const rot = 2 * Math.acos(Math.min(1, Math.abs(a.quat.dot(b.quat))));
  const px = (move * 0.9 + rot * 1.4) * (RH / 2) / Math.tan(a.fov * Math.PI / 360);
  return clamp(Math.ceil(px / 2.2) + 1, 4, 10);
}
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

function renderFrame(t, opts = {}) {
  const u = mod(t, 30);
  const frame = Math.round(u * FPS) % (DUR * FPS);
  const N = opts.samples || (RENDER_MODE ? subframeCount(u) : 1);
  const shutter = 1 / 120;
  const order = [...Array(N).keys()];
  const mid = Math.floor(N / 2);
  order.splice(mid, 1); order.push(mid);          // the central sample last: its depth feeds DOF
  let dof = null;
  renderer.setRenderTarget(POST.accum); renderer.setClearColor(BLACK, 1); renderer.clear(true, false, false);
  for (const i of order) {
    const off = N > 1 ? ((i + 0.5) / N - 0.5) * shutter : 0;
    JITTER.x = N > 1 ? halton(i + 1, 2) - 0.5 : 0;
    JITTER.y = N > 1 ? halton(i + 1, 3) - 0.5 : 0;
    const ts = mod(u + off, 30);
    renderScene(ts, POST.scene, opts.anim === undefined ? undefined : opts.anim + off);
    POST.add.uniforms.tex.value = POST.scene.texture; POST.add.uniforms.uW.value = 1 / N;
    fsPass(POST.add, POST.accum);
    if (i === mid) dof = FRAME_LOOK.dof;
  }
  JITTER.x = JITTER.y = 0;
  const look = lookFor(u);
  look.dof = dof;
  runPost(look, frame);
  return N;
}

// ---------------------------------------------------------------- build ----
let progressSpan = 1;
const progress = (p) => { const i = document.querySelector('#bar i'); if (i) i.style.width = (p * progressSpan * 100).toFixed(0) + '%'; };
const nextTick = () => new Promise(r => setTimeout(r, 0));

async function buildAll() {
  const steps = [['common', buildCommonAssets], ['post', buildPost]];
  for (const name of ['galaxy', 'solar', 'planet', 'coast', 'city', 'room', 'marble']) {
    if (has(name)) steps.push([name, () => W[name].build()]);
  }
  const times = {};
  for (let i = 0; i < steps.length; i++) {
    progress(i / steps.length); await nextTick();
    const t0 = performance.now();
    await steps[i][1]();
    times[steps[i][0]] = Math.round(performance.now() - t0);
  }
  for (const name of ['room', 'marble']) if (has(name) && W[name].bake) { const t0 = performance.now(); await W[name].bake(); times[name + 'Bake'] = Math.round(performance.now() - t0); }
  progress(1);
  window.__buildTimes = times;
}

function boot() {
  const ui = document.getElementById('ui');
  const msg = document.getElementById('msg');
  if (RENDER_MODE) {
    ui.classList.add('hide');
    window.ready = (async () => { await buildAll(); renderFrame(0); return true; })();
    window.renderAt = (t) => { renderFrame(t); };
    window.renderAudio = () => renderAudioLoop();
    return;
  }
  startLive(ui, msg);
}

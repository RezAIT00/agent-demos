// Boot, the deterministic film interface (renderAt / renderAudio) and the live interactive performance.
import * as THREE from 'three';
import { clamp, add, sub, mul, dot, norm, len, polar, wrapPi } from './math.js';
import { elements, elementByKey, colliders, TONGUE, TURRET, MORTAR, BALL_R, HEAVY_R, RAILS, tubeAz, barLength } from './layout.js';
import { SCORE, DURATION } from './score.js';
import { World, linkElements, makeBall, DT, G } from './physics.js';
import { Solver, SAMPLE, barrelTime } from './solver.js';
import { Machine, verifyScore } from './machine.js';
import { makeFilm } from './film.js';
import { renderSoundtrack, instrumentVoice, machineVoice, spatialGains, mixRolling, hallReverb, SR } from './synth.js';
import { buildScene } from './scene.js';
import { Post } from './post.js';

const params = new URLSearchParams(location.search);
const capture = params.has('capture');
const quality = {
  width: Number(params.get('w')) || (capture ? 1920 : 1280),
  height: Number(params.get('h')) || (capture ? 1080 : 720),
  ss: Number(params.get('ss')) || (capture ? 1.5 : 1),
};
const canvas = document.getElementById('view');
const loadEl = document.getElementById('load'), barEl = document.getElementById('bar'), hintEl = document.getElementById('hint');

let resolveReady, rejectReady;
window.ready = new Promise((a, b) => { resolveReady = a; rejectReady = b; });
const nextTick = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
const paint = () => new Promise((r) => setTimeout(r, 0));

async function drive(gen, from, span) {
  let last = performance.now();
  for (const p of gen) {
    if (performance.now() - last > 60) { barEl.style.width = `${(from + span * p) * 100}%`; await paint(); last = performance.now(); }
  }
}

async function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const fit = () => {
    if (!capture) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const aspect = 16 / 9;
      let cw = window.innerWidth, ch = window.innerHeight;
      if (cw / ch > aspect) cw = Math.round(ch * aspect); else ch = Math.round(cw / aspect);
      quality.width = Math.round(Math.min(cw * dpr, 1920)); quality.height = Math.round(quality.width / aspect);
      canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    } else { canvas.style.width = quality.width + 'px'; canvas.style.height = quality.height + 'px'; }
    renderer.setSize(quality.width, quality.height, false);
  };
  fit();

  // 1. compose -> solve every launch against the simulation -> run the whole machine
  const timing = {};
  let t0 = performance.now();
  const world = new World();
  linkElements();
  const solver = new Solver(world, SCORE);
  await drive(solver.run(), 0, 0.25);
  timing.solve = performance.now() - t0; t0 = performance.now();
  const machine = new Machine(world, solver.launches);
  await drive(machine.run(), 0.25, 0.6);
  timing.simulate = performance.now() - t0; t0 = performance.now();
  const film = makeFilm(machine, solver.launches);
  const stage = buildScene({ renderer, machine, launches: solver.launches, film, quality });
  const post = new Post(renderer, quality.width, quality.height, quality.ss);
  barEl.style.width = '92%';
  await paint();
  timing.build = performance.now() - t0;

  const verification = verifyScore(SCORE, machine.events, elements);

  function draw(t, cam) {
    const cue = film.lightsAt(clamp(t, 0, DURATION));
    stage.update(t, cam, cue);
    const fwd = norm(sub(cam.target, cam.pos));
    const focus = Math.max(0.25, dot(sub(cam.focus, cam.pos), fwd));
    const fade = Math.min(1, 0.25 + t / 0.5);
    post.render(stage.scene, stage.camera, stage.rig, {
      focus, aperture: cam.aperture, exposure: cue.exposure * 1.0, flare: cue.flare, time: t, frame: Math.round(t * 60), fade,
      fx: { scene: stage.fxScene, material: stage.fxMaterial, depth: stage.fxDepth },
    });
  }

  // 2. deterministic film interface
  let paused = false;
  window.renderAt = (t) => {
    paused = true;
    hintEl.style.display = 'none'; loadEl.style.display = 'none';
    stage.extraBalls.length = 0; stage.extraHits.length = 0; stage.override.clear();
    draw(t, film.camAt(clamp(t, 0, DURATION - 1e-6)));
  };
  let audioCache = null;
  window.renderAudio = async () => {
    if (!audioCache) audioCache = renderSoundtrack({ machine, elements, camAt: film.camAt, duration: DURATION, pause: nextTick });
    const a = await audioCache;
    return { sampleRate: a.sampleRate, channels: 2, length: a.L.length, left: a.L.slice(), right: a.R.slice(), stats: a.stats };
  };

  // data used by the render script and the checks in NOTES.md
  window.orchestra = {
    machine, solver, film, elements, SCORE, verification, timing, renderer, quality, colliders, stage, post,
    gpu() {
      const gl = renderer.getContext();
      const x = gl.getExtension('WEBGL_debug_renderer_info');
      return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown';
    },
    readPixels() {
      const gl = renderer.getContext();
      const px = new Uint8Array(quality.width * quality.height * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, quality.width, quality.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    },
    renderCam(t, cam) { paused = true; loadEl.style.display = 'none'; hintEl.style.display = 'none'; draw(t, { fov: 40, aperture: 0, focus: cam.target, ...cam }); },
    renderSoundtrack: (opts) => renderSoundtrack({ machine, elements, camAt: film.camAt, duration: DURATION, pause: nextTick, ...opts }),
    instrumentVoice,
    fire: null,
  };

  if (capture) {
    loadEl.style.display = 'none'; hintEl.style.display = 'none';
    draw(0, film.camAt(0));
    resolveReady(true);
    return;
  }
  await startInteractive({ renderer, machine, solver, film, stage, post, draw, fit, isPaused: () => paused });
  resolveReady(true);
}

// ====================================================================== live performance
class LiveAudio {
  constructor(machine) {
    this.machine = machine;
    this.cache = new Map();
    this.ctx = null;
    this.active = [];
  }
  voiceFor(ev, i) {
    let v = this.cache.get(ev);
    if (v === undefined) {
      v = ev.type === 'hit' && ev.tuned && ev.el >= 0 ? instrumentVoice(elements[ev.el], ev, i) : machineVoice(ev, i);
      this.cache.set(ev, v);
    }
    return v;
  }
  // synthesise the tuned strikes ahead of time so playback never waits on the synthesiser
  async warm(onProgress) {
    let n = 0;
    for (let i = 0; i < this.machine.events.length; i++) {
      const e = this.machine.events[i];
      if (e.t >= 0 && e.type === 'hit' && e.tuned) { this.voiceFor(e, i); if (++n % 8 === 0) { if (onProgress) onProgress(i / this.machine.events.length); await paint(); } }
    }
    const len = Math.round(DURATION * SR);
    const beds = [new Float32Array(len), new Float32Array(len), new Float32Array(len)];
    mixRolling(this.machine, null, new Float32Array(len), new Float32Array(len), null, null, 0, DURATION, beds);
    this.beds = beds;
    if (this.ctx) this.restartBeds(this.lastT);
  }
  open() {
    if (this.ctx) return;
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SR }));
    this.master = ctx.createGain(); this.master.gain.value = 0.62;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -5; comp.knee.value = 3; comp.ratio.value = 14; comp.attack.value = 0.002; comp.release.value = 0.11;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.dry = ctx.createChannelMerger(2); this.dry.connect(this.master);
    // the hall: an impulse response generated by the same feedback delay network the offline mix uses
    const n = Math.round(2.8 * SR);
    const imp = new Float32Array(n); imp[0] = 1;
    const zero = new Float32Array(n);
    const [a] = hallReverb(imp, zero, n);
    const [, b] = hallReverb(zero, imp, n);
    const ir = ctx.createBuffer(2, n, SR);
    ir.copyToChannel(a, 0); ir.copyToChannel(b, 1);
    const conv = ctx.createConvolver(); conv.normalize = false; conv.buffer = ir;
    this.wet = ctx.createChannelMerger(2);
    const wg = ctx.createGain(); wg.gain.value = 0.55;
    this.wet.connect(conv); conv.connect(wg); wg.connect(this.master);
    ctx.resume();
  }
  buffer(data) {
    const b = this.ctx.createBuffer(1, data.length, SR);
    b.copyToChannel(data, 0);
    return b;
  }
  play(vx, when, cam, offset = 0) {
    const ctx = this.ctx;
    if (!vx.buf || vx.bufCtx !== ctx) { vx.buf = this.buffer(vx.data); vx.bufCtx = ctx; }
    const src = ctx.createBufferSource(); src.buffer = vx.buf;
    const g = spatialGains(vx.pos, cam);
    const l = ctx.createGain(), r = ctx.createGain(), sl = ctx.createGain(), sr = ctx.createGain();
    l.gain.value = g[0] * vx.gain; r.gain.value = g[1] * vx.gain;
    const x = clamp(vx.pos[0] / 3.2, -1, 1);
    sl.gain.value = vx.gain * vx.send * Math.cos(((x * 0.6 + 1) * Math.PI) / 4) * 1.3;
    sr.gain.value = vx.gain * vx.send * Math.sin(((x * 0.6 + 1) * Math.PI) / 4) * 1.3;
    src.connect(l); src.connect(r); src.connect(sl); src.connect(sr);
    l.connect(this.dry, 0, 0); r.connect(this.dry, 0, 1); sl.connect(this.wet, 0, 0); sr.connect(this.wet, 0, 1);
    src.start(Math.max(ctx.currentTime, when), offset);
    this.active.push({ src, l, r, vx, end: when + vx.data.length / SR });
  }
  restart(t) {
    for (const a of this.active) { try { a.src.stop(); } catch { /* already finished */ } }
    this.active.length = 0;
    const ev = this.machine.events;
    let i = 0;
    while (i < ev.length && ev[i].t < t) i++;
    this.next = i;
    this.restartBeds(t);
  }
  restartBeds(t) {
    this.lastT = t;
    if (!this.ctx || !this.beds) return;
    for (const b of this.bedNodes || []) { try { b.src.stop(); } catch { /* not running */ } }
    this.bedNodes = this.beds.map((data, k) => {
      const src = this.ctx.createBufferSource(); src.buffer = this.buffer(data);
      const l = this.ctx.createGain(), r = this.ctx.createGain();
      src.connect(l); src.connect(r); l.connect(this.dry, 0, 0); r.connect(this.dry, 0, 1);
      src.start(0, clamp(t, 0, DURATION - 0.02));
      return { src, l, r, pos: [(k - 1) * 1.9, 0.3, 0] };
    });
  }
  tick(t, cam) {
    if (!this.ctx) return;
    this.lastT = t;
    const ctx = this.ctx, ev = this.machine.events;
    while (this.next < ev.length && ev[this.next].t < t + 0.18) {
      const e = ev[this.next], i = this.next++;
      if (e.t < t - 0.05) continue;
      const vx = this.voiceFor(e, i);
      if (vx) this.play(vx, ctx.currentTime + (e.t - t), cam);
    }
    const now = ctx.currentTime;
    const g = [0, 0];
    this.active = this.active.filter((a) => a.end > now);
    for (const a of this.active) if (a.end - now > 0.25) {
      spatialGains(a.vx.pos, cam, g);
      a.l.gain.setTargetAtTime(g[0] * a.vx.gain, now, 0.05); a.r.gain.setTargetAtTime(g[1] * a.vx.gain, now, 0.05);
    }
    for (const b of this.bedNodes || []) { spatialGains(b.pos, cam, g); b.l.gain.setTargetAtTime(g[0], now, 0.08); b.r.gain.setTargetAtTime(g[1], now, 0.08); }
  }
}

async function startInteractive({ renderer, machine, solver, film, stage, post, draw, fit, isPaused }) {
  const audio = new LiveAudio(machine);
  // voices are synthesised and shaders compiled behind the loading bar, so the performance never stalls
  draw(0, film.camAt(0));
  await audio.warm((p) => { barEl.style.width = `${92 + 8 * p}%`; });
  let origin = performance.now() / 1000, audioOrigin = 0, soundOn = false;
  let orbit = null, now = 0, lastCam = film.camAt(0);
  loadEl.style.display = 'none';
  hintEl.style.opacity = '1';
  const clock = () => (soundOn ? audio.ctx.currentTime - audioOrigin : performance.now() / 1000 - origin);
  function enableSound() {
    if (soundOn) return;
    const t = clock();
    audio.open();
    audioOrigin = audio.ctx.currentTime - t;
    soundOn = true;
    audio.restart(t);
    hintEl.style.opacity = '0';
    setTimeout(() => { hintEl.style.display = 'none'; }, 600);
  }
  function restart() {
    if (soundOn) audioOrigin = audio.ctx.currentTime; else origin = performance.now() / 1000;
    orbit = null;
    stage.extraBalls.length = 0; stage.extraHits.length = 0; stage.override.clear();
    if (soundOn) audio.restart(0);
  }
  function startOrbit() {
    if (orbit) return;
    const c = lastCam;
    // orbit around a point near the middle of the machine, starting from wherever the film camera is
    const target = [c.target[0] * 0.55, 0.7 + c.target[1] * 0.4, c.target[2] * 0.55];
    const d = sub(c.pos, target);
    const r = len(d);
    orbit = { target, r: clamp(r, 1.2, 9), yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(clamp(d[1] / r, -0.1, 0.99)) };
  }
  const orbitCam = () => {
    const cp = Math.cos(orbit.pitch);
    const pos = [orbit.target[0] + Math.sin(orbit.yaw) * cp * orbit.r, orbit.target[1] + Math.sin(orbit.pitch) * orbit.r, orbit.target[2] + Math.cos(orbit.yaw) * cp * orbit.r];
    return { pos, target: orbit.target, fov: 42, focus: orbit.target, aperture: 0.18 };
  };

  // ---------------------------------------------------------- click an instrument: solve and fire a new ball at it
  let fired = 0;
  const extraBall = makeBall(9000, BALL_R), extraHeavy = makeBall(9001, HEAVY_R);
  function fire(key) {
    const el = elementByKey.get(key);
    if (!el) return false;
    const t = clock();
    const heavy = el.inst === 'gong';
    const ball = heavy ? extraHeavy : extraBall;
    const lead = 0.22;
    const kL = Math.round((t + lead) / DT);
    const tL = kL * DT;
    const all = solver.candidates({ t: tL + 0.9, key, v: 0.62, heavy }, el, ball);
    // first insist on a clean shot that ends in a net; failing that, accept any shot that makes the strike
    const attempts = [...all.slice(0, 60).map((c) => [c, false]), ...all.slice(0, 150).map((c) => [c, true])];
    for (const [c, loose] of attempts) {
      const tHit = tL + c.T;
      const C = solver.strikeAt(el, c.u, c.v, ball.r, tHit).C;
      let tube = -1;
      if (!heavy) {
        const want = Math.atan2(C[0], C[2]);
        let best = 9;
        for (let i = 0; i < TURRET.N; i++) { const o = Math.abs(wrapPi(want - tubeAz(i, tL))); if (o < best) { best = o; tube = i; } }
      }
      const a = solver.aim(tube, kL, C, c.T, ball);
      if (a.err > 1e-4 || (!heavy && (Math.abs(a.yawRel) > TURRET.yawMax || a.pitch > TURRET.pitchMax || a.pitch < TURRET.pitchMin))) continue;
      const res = solver.trial({ ball, k0: kL, pos: a.M, vel: a.v0, expect: [{ el: el.index, t: tHit, tol: loose ? 0.006 : 0.003 }], clearance: false, loose, maxAfter: loose ? 3 : 6.5 });
      if (!res.ok) continue;
      // flight from the proving run, then the ride home along that net's rail
      const traj = res.traj, ts = traj.s0 * SAMPLE * DT, step = SAMPLE * DT, count = traj.pos.length / 3;
      const rail = res.capture ? RAILS.find((r) => r.net === res.capture.net.id) : null;
      const tCap = res.capture ? res.capture.k * DT : res.endK * DT;
      const ride = [];
      if (rail) {
        let s = 0, v = 0.5;
        while (s < rail.path.length - 0.01 && ride.length < 60 * 20) {
          const tg = rail.path.tangent(s);
          for (let j = 0; j < 4; j++) { v = Math.max(0.2, v + (-(5 / 7) * G * tg[1] - 0.02 - 0.06 * v) / 240); s += v / 240; }
          ride.push(rail.path.at(s));
        }
      }
      const barrel = barrelTime(a.speed);
      const entry = {
        at(tq) {
          if (tq < tL - barrel) return null;
          if (tq < tL) { const f = (tq - (tL - barrel)) / barrel; return heavy ? add(MORTAR.pivot, mul(norm(a.v0), MORTAR.barrelL * f * f)) : add([TURRET.pivotR * Math.sin(tubeAz(tube, tq)), TURRET.pivotY, TURRET.pivotR * Math.cos(tubeAz(tube, tq))], mul(norm(sub(a.M, [TURRET.pivotR * Math.sin(tubeAz(tube, tL)), TURRET.pivotY, TURRET.pivotR * Math.cos(tubeAz(tube, tL))])), TURRET.barrelL * f * f)); }
          const u = (tq - ts) / step;
          if (u < count - 1) { const i = Math.max(0, u | 0), f = clamp(u - i, 0, 1); return [0, 1, 2].map((q) => traj.pos[i * 3 + q] + (traj.pos[i * 3 + 3 + q] - traj.pos[i * 3 + q]) * f); }
          const w = Math.round((tq - tCap) * 60);
          return w >= 0 && w < ride.length ? ride[w] : null;
        },
        end: tCap + ride.length / 60,
      };
      if (!heavy) stage.override.set(tube, { yawRel: a.yawRel, pitch: a.pitch, tL });
      stage.extraBalls.push(entry);
      if (stage.extraBalls.length > 20) stage.extraBalls.shift();
      const sounds = [{ type: 'launch', t: tL, p: a.M, speed: a.speed, heavy, dir: norm(a.v0) }, ...res.events.map((e) => ({ ...e, type: 'hit' }))];
      for (const e of sounds) {
        const full = { ...e, extra: entry, pend: e.el >= 0 ? elements[e.el]?.pend : undefined };
        if (e.type === 'hit') stage.extraHits.push(full);
        if (soundOn) {
          const vx = e.type === 'hit' && e.tuned ? instrumentVoice(elements[e.el], e, 5000 + fired) : machineVoice(e, 5000 + fired);
          if (vx) audio.play(vx, audio.ctx.currentTime + Math.max(0, e.t - clock()), lastCam);
        }
        fired++;
      }
      stage.extraHits.sort((x, y) => x.t - y.t);
      if (stage.extraHits.length > 160) stage.extraHits.splice(0, stage.extraHits.length - 160);
      return true;
    }
    return false;
  }
  window.orchestra.fire = fire;
  window.orchestra.live = { audio, clock };

  const ray = new THREE.Raycaster();
  ray.params.Line.threshold = 0.02;
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { enableSound(); down = { x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved && Math.hypot(dx, dy) < 5) return;
    down.moved = true;
    startOrbit();
    orbit.yaw -= dx * 0.006; orbit.pitch = clamp(orbit.pitch + dy * 0.005, 0.02, 1.45);
    down.x = e.clientX; down.y = e.clientY;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (down && !down.moved) {
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), stage.camera);
      const hits = ray.intersectObjects(stage.pickables, false);
      if (hits.length) {
        const o = hits[0].object;
        let key = o.userData.key;
        if (o.userData.tongue) {
          const p = hits[0].point.toArray();
          let best = 1e9;
          for (const el of elements) if (el.inst === 'tongue') { const d = len(sub(el.strike(0, 0, 0).P, p)); if (d < best) { best = d; key = el.key; } }
        }
        if (key) fire(key);
      }
    }
    down = null;
  });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); startOrbit(); orbit.r = clamp(orbit.r * Math.exp(e.deltaY * 0.0011), 0.8, 9.5); }, { passive: false });
  window.addEventListener('keydown', (e) => { enableSound(); if (e.key === 'r' || e.key === 'R') restart(); });
  window.addEventListener('resize', () => { fit(); post.setSize(renderer.domElement.width, renderer.domElement.height, 1); });

  function loop() {
    requestAnimationFrame(loop);
    if (isPaused()) return;
    now = clock();
    if (now > DURATION + 2.5) { restart(); now = 0; }
    const t = clamp(now, 0, DURATION - 1e-3);
    lastCam = orbit ? orbitCam() : film.camAt(t);
    draw(t, lastCam);
    if (soundOn) audio.tick(now, lastCam);
  }
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  console.error(err);
  loadEl.textContent = 'failed to start: ' + err.message;
  rejectReady(err);
});

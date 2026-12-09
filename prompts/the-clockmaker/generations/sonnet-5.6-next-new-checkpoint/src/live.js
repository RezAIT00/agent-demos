// The live page: one play icon, the film in real time with its sound, then a world to explore.
// There are no words anywhere; everything is a shape.
import * as THREE from 'three';
import { cameraAt, resolveKey } from './camera.js';
import { MESHES } from './train.js';
import { FILM, tauAt } from './timeline.js';
import { POS } from './watch.js';
import { rockAmplitude } from './world.js';
import { renderScore } from './audio.js';
/* global AUDIO_WORKER_SOURCE */
import { clamp, smooth, lerp } from './util.js';

// the zoom ring: a dive into the ruby pallets, the whole film outward, and back down into them
const DIVE = 1.6;
const RING = FILM + 2 * DIVE;
const RATES = [1 / 16, 1 / 4, 1, 4, 16, 64, 256, 1024, 4096, 16384, 65536, 262144, 1048576, 4194304];
const WARM = [0, 5.7, 6.8, 9.6, 13, 17.5, 22.5, 28.5, 31, 36.5];
const DEG = Math.PI / 180;

// what each arbor drives, from the same table that turns the wheels
const DRIVES = { balance: ['fork'], fork: ['escape'] };
for (const m of MESHES) (DRIVES[m.from] ||= []).push(m.to);
const TIER_TIME = {
  balance: 1.2, fork: 1.2, escape: 1.2, fourth: 2.4, third: 3.6, centre: 4.4, barrel: 4.8, link1: 5.4, link2: 5.7, link3: 6.0, link4: 6.2,
  towerCentre: 7.5, towerThird: 7.5, towerEscape: 7.5, towerGreat: 7.5, cityMaster: 14, cityMid: 14, cityEscape: 14, planetDay: 23,
  mercury: 29, venus: 29, earth: 29, mars: 29, jupiter: 29, saturn: 29, uranus: 29, neptune: 29, moon: 29,
};

const ICON = {
  play: '<circle cx="50" cy="50" r="46" fill="rgba(8,10,20,0.38)" stroke="rgba(255,226,170,0.85)" stroke-width="1.6"/><path d="M40 32 L70 50 L40 68 Z" fill="rgba(255,232,186,0.95)" stroke="rgba(255,232,186,0.95)" stroke-width="3" stroke-linejoin="round"/>',
  pause: '<circle cx="50" cy="50" r="46" fill="rgba(8,10,20,0.38)" stroke="rgba(255,226,170,0.6)" stroke-width="1.6"/><path d="M40 34 V66 M60 34 V66" stroke="rgba(255,232,186,0.95)" stroke-width="7" stroke-linecap="round"/>',
  replay: '<circle cx="50" cy="50" r="46" fill="rgba(8,10,20,0.38)" stroke="rgba(255,226,170,0.55)" stroke-width="2"/><path d="M32 50 a18 18 0 1 0 6 -13.4" fill="none" stroke="rgba(255,232,186,0.92)" stroke-width="5" stroke-linecap="round"/><path d="M33 25 L38 38 L51 34" fill="none" stroke="rgba(255,232,186,0.92)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
};

export class Live {
  constructor(renderer, canvas) {
    this.r = renderer;
    this.canvas = canvas;
    this.mode = 'loading';
    this.t = 0;
    this.paused = false;
    this.z = DIVE;
    this.zGoal = DIVE;
    this.az = 0; this.el = 0; this.azGoal = 0; this.elGoal = 0;
    this.rate = 2;
    this.offset = 0;          // explore time added to the film's own clock at this zoom
    this.capped = 0;
    this.follow = null;
    this.still = 0;
    this.key = '';
    this.frame = 0;
    this.ms = 16;
    this.sinceResize = 0;
    this.buildUI();
  }

  buildUI() {
    const ui = document.getElementById('ui');
    const box = document.createElement('div');
    box.id = 'box';
    ui.appendChild(box);
    const svg = (cls, inner) => {
      const el = document.createElement('div');
      el.className = cls;
      el.innerHTML = `<svg viewBox="0 0 100 100">${inner}</svg>`;
      box.appendChild(el);
      return el;
    };
    this.ring = svg('ring', '<circle cx="50" cy="50" r="45" fill="none" stroke="rgba(224,179,90,0.16)" stroke-width="1.4"/><path d="M50 5 a45 45 0 0 1 45 45" fill="none" stroke="rgba(255,214,140,0.95)" stroke-width="1.8" stroke-linecap="round"/>');
    this.playBtn = svg('big hidden', ICON.play);
    this.flash = svg('big flash', ICON.pause);
    this.replayBtn = svg('corner hidden', ICON.replay);
    this.dots = document.createElement('div');
    this.dots.className = 'dots';
    this.dots.innerHTML = RATES.map(() => '<i></i>').join('');
    box.appendChild(this.dots);
    this.playBtn.addEventListener('click', () => this.start(0));
    this.replayBtn.addEventListener('click', () => this.start(0));
  }

  attach(film) {
    this.film = film;
    this.pipeline = film.pipeline;
  }

  // the soundtrack is synthesised alongside the rest of the loading
  composeScore() {
    this.scoreSoon = new Promise((res) => {
      try {
        const w = new Worker(URL.createObjectURL(new Blob([AUDIO_WORKER_SOURCE], { type: 'text/javascript' })));
        w.onmessage = (e) => { res(e.data); w.terminate(); };
        w.onerror = () => res(renderScore());
        w.postMessage(0);
      } catch { res(renderScore()); }
    });
  }

  // compile every material and upload every mesh before the play icon appears
  async load() {
    const film = this.film, pipe = this.pipeline;
    const next = () => new Promise((res) => requestAnimationFrame(() => res()));
    await next();
    const t0 = performance.now(), mark = (k) => { this.timings[k] = Math.round(performance.now() - t0) / 1000; };
    this.timings = {};
    await film.warmup();
    mark('compiled');
    for (const t of WARM) {
      await next();
      this.draw(t, {}, 1, 0);
      await pipe.fence();
      mark('t' + t);
    }
    this.score = await this.scoreSoon;
    mark('score');
    // leave the first frame on screen, built up to full quality
    for (let i = 0; i < 24; i++) {
      this.draw(0, {}, 1 / (i + 1), i);
      if (i % 4 === 3) await next();
    }
    this.ring.classList.add('hidden');
    this.playBtn.classList.remove('hidden');
    this.mode = 'idle';
    this.bind();
    this.last = performance.now();
    requestAnimationFrame((n) => this.loop(n));
  }

  draw(t, opts, alpha, index) {
    const film = this.film;
    this.pipeline.renderLive({
      apply: () => film.setupSample(t, 0.5, opts),
      grade: film.grade(t),
      frameIndex: this.frame % 1024,
    }, { alpha, index });
  }

  // -------------------------------------------------------------- playback
  audio(from) {
    if (!this.ctx) this.ctx = new AudioContext({ sampleRate: this.score.sampleRate });
    if (!this.buffer) {
      this.buffer = this.ctx.createBuffer(2, this.score.left.length, this.score.sampleRate);
      this.buffer.copyToChannel(this.score.left, 0);
      this.buffer.copyToChannel(this.score.right, 1);
    }
    this.silence();
    this.ctx.resume();
    this.source = this.ctx.createBufferSource();
    this.source.buffer = this.buffer;
    this.source.connect(this.ctx.destination);
    this.startAt = this.ctx.currentTime + 0.06 - from;
    this.source.start(this.ctx.currentTime + 0.06, from);
  }

  silence() {
    if (this.source) { try { this.source.stop(); } catch { /* already stopped */ } this.source = null; }
  }

  start(from) {
    this.mode = 'play';
    this.paused = false;
    this.follow = null;
    this.highlight(null);
    this.playBtn.classList.add('hidden');
    this.replayBtn.classList.add('hidden');
    this.audio(from);
    this.t = from;
  }

  explore(s = this.t) {
    this.silence();
    this.mode = 'explore';
    this.paused = false;
    this.playBtn.classList.add('hidden');
    this.replayBtn.classList.remove('hidden');
    this.z = this.zGoal = DIVE + clamp(s, 0, FILM);
    this.az = this.azGoal = 0;
    this.el = this.elGoal = 0;
    this.rate = 2;
    this.offset = 0;
    this.capped = s;
    this.still = 0;
  }

  // -------------------------------------------------------------- explore camera
  station() {
    const c = ((this.z % RING) + RING) % RING;
    if (c < DIVE) return { s: 0, dive: 1 - c / DIVE, late: false };
    if (c > RING - DIVE) return { s: FILM - 0.001, dive: 1 - (RING - c) / DIVE, late: true };
    return { s: Math.min(c - DIVE, FILM - 0.001), dive: 0, late: c - DIVE > FILM / 2 };
  }

  pathCamera(frames, st) {
    const base = cameraAt(st.s, frames);
    if (st.dive <= 0) return base;
    const mid = [(POS.P[0] + POS.E[0]) / 2, (POS.P[1] + POS.E[1]) / 2];
    const near = resolveKey([0, 'W', mid[0], -1.05, mid[1], 8.5, 12, 66, 26, 0.35, 0], frames, st.late);
    return blendCamera(base, near, smooth(0, 1, st.dive));
  }

  orbit(cam, frames, st) {
    const name = st.s < 11 ? 'A' : st.s < 19 ? 'C' : st.s < 25 ? 'P' : 'B';
    const e = frames[name].matrixWorld.elements;
    return turn(cam, new THREE.Vector3(e[4], e[5], e[6]).normalize(), this.az, this.el);
  }

  followCamera(frames, st) {
    const f = this.follow;
    const e = f.object.matrixWorld.elements;
    const T = f.centre.clone().applyMatrix4(f.object.matrixWorld);
    const radius = f.radius * Math.hypot(e[0], e[1], e[2]);
    const Y = new THREE.Vector3(e[4], e[5], e[6]).normalize();
    const X = new THREE.Vector3(e[0], e[1], e[2]).normalize();
    // a stable pair of horizontal axes that does not spin with the wheel
    const ref = this.pathCamera(frames, st);
    const flat = ref.dir.clone().addScaledVector(Y, -ref.dir.dot(Y));
    if (flat.lengthSq() < 1e-4) flat.copy(X);
    flat.normalize();
    const el = 48 * DEG;
    const dir = flat.clone().multiplyScalar(Math.cos(el)).addScaledVector(Y, Math.sin(el));
    const up = Y.clone().addScaledVector(dir, -Y.dot(dir)).normalize();
    const d = radius * 3.4 * f.zoom;
    const cam = turn({ T, d, dir, up, fov: 30, aperture: radius * 0.06, focus: d }, Y, this.az, this.el);
    return f.t < 1 ? blendCamera(ref, cam, smooth(0, 1, f.t)) : cam;
  }

  // -------------------------------------------------------------- picking and the chain of wheels
  pick(ev) {
    const rect = this.canvas.getBoundingClientRect();
    const p = new THREE.Vector2(((ev.clientX - rect.left) / rect.width) * 2 - 1, -(((ev.clientY - rect.top) / rect.height) * 2 - 1));
    if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(p, this.pipeline.camera);
    const targets = [];
    this.film.world.scene.traverseVisible((o) => { if (o.isMesh && o.userData.gear) targets.push(o); });
    const hit = ray.intersectObjects(targets, false)[0];
    if (!hit) {
      this.follow = null;
      this.highlight(null);
      return;
    }
    const name = hit.object.userData.gear;
    let inB = false;
    for (let o = hit.object; o; o = o.parent) if (o === this.film.world.watchB.root) inB = true;
    const object = hit.object.userData.focus || hit.object;
    const toLocal = new THREE.Matrix4().copy(object.matrixWorld).invert();
    const box = new THREE.Box3(), part = new THREE.Box3();
    object.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      part.copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(toLocal, o.matrixWorld));
      box.union(part);
    });
    this.follow = {
      name, object, zoom: 1, t: 0, s: TIER_TIME[name] ?? this.station().s,
      centre: box.getCenter(new THREE.Vector3()), radius: box.getSize(new THREE.Vector3()).length() * 0.5,
    };
    if (inB && (TIER_TIME[name] ?? 99) < 5) this.follow.s = 38;
    this.azGoal = this.az = 0;
    this.elGoal = this.el = 0;
    this.highlight(name);
  }

  highlight(name) {
    if (!this.meshes) {
      this.meshes = [];
      // materials are shared with parts that are not wheels, so every mesh sets its own value
      this.film.world.scene.traverse((o) => {
        if (!o.isMesh) return;
        if (o.userData.gear) this.meshes.push(o);
        o.onBeforeRender = (r, sc, cam, geom, material) => {
          const u = material.uniforms && material.uniforms.uHi;
          const v = o.userData.hi || 0;
          if (u && u.value !== v) { u.value = v; material.uniformsNeedUpdate = true; }
        };
      });
    }
    this.depth = new Map();
    if (name) {
      const queue = [[name, 0]];
      while (queue.length) {
        const [n, d] = queue.shift();
        if (this.depth.has(n)) continue;
        this.depth.set(n, d);
        for (const m of DRIVES[n] || []) queue.push([m, d + 1]);
      }
    }
    this.glow(0);
  }

  glow(now) {
    if (!this.meshes) return;
    const levels = new Map();
    for (const [n, d] of this.depth) {
      // a soft pulse that runs down the train, wheel by wheel
      const u = (((now / 1000) * 5 - d) % 12 + 12) % 12;
      levels.set(n, (d === 0 ? 0.34 : 0.13) + 0.36 * Math.exp(-((u - 1) * (u - 1)) / 0.7));
    }
    for (const m of this.meshes) m.userData.hi = levels.get(m.userData.gear) || 0;
  }

  // -------------------------------------------------------------- input
  bind() {
    const c = this.canvas;
    let down = null;
    c.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, moved: 0 }; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      down.x = e.clientX; down.y = e.clientY;
      down.moved += Math.abs(dx) + Math.abs(dy);
      if (this.mode === 'explore' && down.moved > 4) {
        this.azGoal -= dx * 0.006;
        this.elGoal = clamp(this.elGoal + dy * 0.005, -1.3, 1.1);
      }
    });
    c.addEventListener('pointerup', (e) => {
      if (down && down.moved <= 4) {
        if (this.mode === 'explore') this.pick(e);
        else if (this.mode === 'play') this.togglePause();
        else if (this.mode === 'idle') this.start(0);
      }
      down = null;
    });
    window.addEventListener('wheel', (e) => {
      if (this.mode !== 'explore') return;
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 33 : 1);
      if (this.follow) {
        this.follow.zoom *= Math.exp(delta * 0.0012);
        if (this.follow.zoom > 5) { this.zGoal = this.z = DIVE + this.follow.s; this.follow = null; this.highlight(null); }
        else this.follow.zoom = Math.max(0.35, this.follow.zoom);
      } else this.zGoal += delta * 0.0032;
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
      if (this.mode === 'loading') return;
      const k = e.key.toLowerCase();
      if (k === ' ') { e.preventDefault(); if (this.mode === 'idle') this.start(0); else this.togglePause(); }
      else if (k === 't') this.start(0);
      else if (k === 'e') {
        if (this.mode === 'explore') this.start(this.station().s);
        else this.explore(this.mode === 'idle' ? 0 : this.t);
      } else if (k === 'escape' && this.follow) { this.follow = null; this.highlight(null); }
      else if ((k === 'arrowup' || k === 'arrowdown') && this.mode === 'explore') {
        e.preventDefault();
        this.rate = clamp(this.rate + (k === 'arrowup' ? 1 : -1), 0, RATES.length - 1);
        this.showDots();
      }
    });
  }

  showDots() {
    [...this.dots.children].forEach((d, i) => d.classList.toggle('on', i <= this.rate));
    this.dots.classList.add('show');
    clearTimeout(this.dotTimer);
    this.dotTimer = setTimeout(() => this.dots.classList.remove('show'), 1600);
  }

  togglePause() {
    this.paused = !this.paused;
    if (this.mode === 'play' && this.ctx) { if (this.paused) this.ctx.suspend(); else this.ctx.resume(); }
    this.flash.innerHTML = `<svg viewBox="0 0 100 100">${this.paused ? ICON.pause : ICON.play}</svg>`;
    this.flash.classList.remove('go');
    void this.flash.offsetWidth;
    this.flash.classList.add('go');
    this.still = 0;
  }

  // -------------------------------------------------------------- the loop
  adapt(dt) {
    this.ms += (dt * 1000 - this.ms) * 0.08;
    this.sinceResize += dt;
    if (this.sinceResize < 1.2) return;
    const p = this.pipeline;
    let ss = p.ss;
    if (this.ms > 22 && ss > 0.55) ss = Math.max(0.55, ss - 0.1);
    else if (this.ms < 17.4 && ss < 1.0) ss = Math.min(1.0, ss + 0.05);
    if (Math.abs(ss - p.ss) > 0.01) { p.setSize(1080, 1350, ss); this.sinceResize = 0; this.still = 0; }
  }

  loop(now) {
    requestAnimationFrame((n) => this.loop(n));
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.frame++;
    this.fps = lerp(this.fps || 60, dt > 0 ? 1 / dt : 60, 0.05);
    if (this.mode === 'idle') return;
    if (this.mode === 'play') {
      if (!this.paused) {
        const t = this.ctx.currentTime - this.startAt;
        if (t >= FILM) { this.explore(FILM - 0.001); return; }
        this.t = Math.max(0, t);
        this.still = 0;
        this.adapt(dt);
        this.draw(this.t, {}, 1, this.frame);
      } else if (this.still < 64) {
        this.draw(this.t, {}, 1 / (this.still + 1), this.still);
        this.still++;
      }
      return;
    }
    // explore
    const k = 1 - Math.exp(-dt * 9);
    this.z += (this.zGoal - this.z) * k;
    this.az += (this.azGoal - this.az) * k;
    this.el += (this.elGoal - this.el) * k;
    if (!this.paused) {
      const rate = RATES[this.rate];
      this.offset += dt * rate;
      this.capped += dt * Math.min(1, rate);
    }
    if (this.follow) { this.follow.t = Math.min(1, this.follow.t + dt / 0.9); this.glow(now); }
    const moving = Math.abs(this.zGoal - this.z) > 0.002 || Math.abs(this.azGoal - this.az) > 0.002 || Math.abs(this.elGoal - this.el) > 0.002
      || (this.follow && this.follow.t < 1);
    this.still = moving ? 0 : this.still + 1;
    const st = this.station();
    const s = this.follow ? this.follow.s : st.s;
    const opts = {
      pose: { tau: tauAt(s) + this.offset, rate: this.paused ? 0 : RATES[this.rate], capped: this.capped, rockAmp: rockAmplitude(s) },
      camera: (frames) => (this.follow ? this.followCamera(frames, st) : this.orbit(this.pathCamera(frames, st), frames, st)),
    };
    // while time runs, average a little so that wheels too quick to see become a soft blur
    let alpha = 1;
    if (this.paused) {
      if (this.still > 64) return;
      alpha = 1 / (this.still + 1);
    } else if (!moving && RATES[this.rate] > 8) alpha = 0.3;
    this.adapt(dt);
    this.draw(s, opts, alpha, this.paused ? this.still : this.frame);
  }
}

// rotate a camera about its target: az around the given up axis, el towards it
function turn(cam, Y, az, el) {
  const dir = cam.dir.clone().applyAxisAngle(Y, az);
  const up = cam.up.clone().applyAxisAngle(Y, az);
  const right = new THREE.Vector3().crossVectors(up, dir).normalize();
  const now = Math.asin(clamp(dir.dot(Y), -1, 1));
  const want = clamp(now + el, -0.15, 1.52);
  const q = new THREE.Quaternion().setFromAxisAngle(right, -(want - now));
  dir.applyQuaternion(q);
  up.applyQuaternion(q);
  return { ...cam, dir, up };
}

// zoom from camera a to camera b at u in 0..1
function blendCamera(a, b, u) {
  const r = b.d / a.d;
  const d = a.d * Math.pow(r, u);
  const w = Math.abs(Math.log(r)) < 0.02 ? u : (Math.pow(r, u) - 1) / (r - 1);
  const T = a.T.clone().lerp(b.T, w);
  const q = new THREE.Quaternion().setFromUnitVectors(a.dir, b.dir);
  const dir = a.dir.clone().applyQuaternion(new THREE.Quaternion().slerp(q, u));
  const up = a.up.clone().lerp(b.up, u);
  up.addScaledVector(dir, -up.dot(dir)).normalize();
  return { T, d, dir, up, fov: lerp(a.fov, b.fov, u), aperture: lerp(a.aperture, b.aperture ?? b.ap, w), focus: d };
}

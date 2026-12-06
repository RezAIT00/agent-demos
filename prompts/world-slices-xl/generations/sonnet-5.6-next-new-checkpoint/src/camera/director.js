// Who is flying the camera: the 100 s flight, or the viewer (orbit, pan, zoom to the
// cursor, eased flights to each country, a dive to the core, free flight).
import * as THREE from 'three';
import { poseWedges, bottomAt } from '../world/disc.js';
import { offsetAt, FLIGHT_SECONDS, COUNTRIES } from '../config.js';
import { Flight, PLACES, resolve, Spline } from './flight.js';

const CLEAR = 2;                          // closest the viewer's camera comes to anything solid
const OVERVIEW = { focus: [0, -260, 0], dist: 5200, az: -0.28, el: 0.56 };

// one landmark view per country: [camera, target] in wedge-local metres
const VIEWS = [
  [[985, 92, 300], [1235, 70, 150]],
  [[1250, 105, 190], [1640, 80, -40]],
  [[1330, 48, 50], [1180, 44, -62]],
  [[1560, 250, 40], [1862, 290, -372]],
  [[1330, 120, 280], [1610, -70, 40]],
  [[1500, 46, 0], [1904, 34, 0]],
  [[1440, 90, 330], [1720, 36, -90]],
  [[1300, 30, -80], [1420, 12, 80]],
];

const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);

export class Director {
  constructor(world, camera, canvas) {
    this.world = world;
    this.camera = camera;
    this.canvas = canvas;
    this.flight = new Flight(world.heroes);
    this.time = 0;
    this.mode = 'auto';
    this.focus = new THREE.Vector3(...OVERVIEW.focus);
    this.dist = OVERVIEW.dist;
    this.az = OVERVIEW.az;
    this.el = OVERVIEW.el;
    this.goal = { focus: this.focus.clone(), dist: this.dist, az: this.az, el: this.el };
    this.keys = new Set();
    this.yaw = 0;
    this.pitch = 0;
    this.velocity = new THREE.Vector3();
    this.drag = null;
    this.path = null;
    this.offset = offsetAt(0);
    this.v = new THREE.Vector3();
    this.w = new THREE.Vector3();
    this.ray = new THREE.Vector3();
    this.hintEl = document.getElementById('hint');
    this.placeEl = document.getElementById('place');
    this.hintTimer = 0;
    this.placeTimer = 0;
    this.placeIndex = -1;
  }

  // ---- the scripted take (also the video) --------------------------------------
  poseFlight(t) {
    poseWedges(this.world.wedges, t);
    this.flight.pose(t, this.camera);
  }

  // ---- live ---------------------------------------------------------------------
  start() {
    const c = this.canvas;
    this.hintEl.innerHTML = [
      ['Drag', 'orbit'], ['Right / Shift-drag', 'pan'], ['Wheel', 'zoom to the cursor'], ['1 – 8', 'fly to a country'],
      ['0', 'overview'], ['C', 'dive to the core'], ['F', 'free flight · WASD, Q/E, mouse, Shift'], ['T', 'guided flight'], ['M', 'mute the sound'], ['H', 'show this help'],
    ].map(([k, v]) => `<div><b>${k}</b>${v}</div>`).join('');
    this.showHint(9);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => this.onDown(e));
    window.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', () => { this.drag = null; });
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.onWheel(e); }, { passive: false });
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  showHint(seconds = 5) {
    this.hintEl.style.opacity = '1';
    this.hintTimer = seconds;
  }
  showPlace(i, seconds = 3.2) {
    this.placeEl.textContent = COUNTRIES[i];
    this.placeEl.style.opacity = '1';
    this.placeTimer = seconds;
  }

  // hand control to the viewer, keeping the picture exactly where it is
  takeOver() {
    if (this.mode === 'orbit') return;
    if (this.mode === 'free') return;
    const dir = this.camera.getWorldDirection(this.v);
    const hit = this.cast(this.camera.position, dir, 14000);
    const reach = hit ?? Math.min(4000, Math.max(60, this.camera.position.length()));
    const focus = this.camera.position.clone().addScaledVector(dir, reach);
    this.adopt(this.camera.position, focus);
    this.mode = 'orbit';
    this.path = null;
    this.camera.fov = 48;
  }

  // set the orbit state from an eye and a point it looks at
  adopt(eye, focus) {
    const d = this.w.copy(eye).sub(focus);
    this.focus.copy(focus);
    this.dist = Math.max(3, d.length());
    this.az = Math.atan2(d.x, d.z);
    this.el = Math.asin(THREE.MathUtils.clamp(d.y / this.dist, -0.999, 0.999));
    Object.assign(this.goal, { dist: this.dist, az: this.az, el: this.el });
    this.goal.focus.copy(focus);
  }

  // height of whatever is solid under a world point, or -Infinity out over open air
  floorAt(p) {
    const W = this.world;
    const L = W.locate(p);
    if (W.edgeDistance(L.x, L.z) <= 0) return -Infinity;
    const wet = W.water.levelAt(L.w, L.x, L.z);
    return Math.max(W.surfaceHeight(L.w, L.x, L.z, 0.8), wet ? wet.level : -Infinity);
  }

  inside(p) {
    const W = this.world;
    const L = W.locate(p);
    const edge = W.edgeDistance(L.x, L.z);
    if (edge <= -CLEAR) return null;
    let floor = W.surfaceHeight(L.w, L.x, L.z, 0.8);
    // stay just above rivers, lakes and the sea
    const wet = edge > 0 ? W.water.levelAt(L.w, L.x, L.z) : null;
    if (wet) floor = Math.max(floor, wet.level - CLEAR + 0.9);
    if (p.y >= floor + CLEAR) return null;
    if (p.y < bottomAt(L.w, L.x, L.z) - CLEAR) return null;
    return { L, edge, floor };
  }

  // push a point out of the ground, a building or the rock behind a cut face
  collide(p) {
    for (let pass = 0; pass < 3; pass++) {
      const hit = this.inside(p);
      if (!hit) return p;
      const { L, edge, floor } = hit;
      const up = floor + CLEAR - p.y;
      const side = edge + CLEAR;
      if (up <= side * 1.5 + 1) p.y = floor + CLEAR;
      else {
        // out through the nearest face: sideways for a radial cut, outward for the rim
        const W = this.world, ctx = W.ctx[L.w];
        const half = Math.PI / 8;
        let nx = -Math.sin(half), nz = Math.cos(half) * Math.sign(L.z || 1);
        if (2200 - Math.hypot(L.x, L.z) < L.x * Math.sin(half) - Math.abs(L.z) * Math.cos(half)) {
          const r = Math.hypot(L.x, L.z) || 1;
          nx = L.x / r; nz = L.z / r;
        }
        p.x += (ctx.c * nx + ctx.s * nz) * (side + 0.1);
        p.z += (-ctx.s * nx + ctx.c * nz) * (side + 0.1);
      }
    }
    return p;
  }

  // distance along a ray to the first solid surface
  cast(origin, dir, far = 20000) {
    const p = this.ray;
    let t = 0.5, prev = 0;
    for (let i = 0; i < 400 && t < far; i++) {
      p.copy(origin).addScaledVector(dir, t);
      if (this.inside(p)) {
        let a = prev, b = t;
        for (let k = 0; k < 14; k++) {
          const m = (a + b) / 2;
          p.copy(origin).addScaledVector(dir, m);
          if (this.inside(p)) b = m; else a = m;
        }
        return b;
      }
      prev = t;
      const floor = this.floorAt(p);
      const gap = floor > -Infinity ? Math.abs(p.y - floor) : Math.max(6, Math.abs(p.y) * 0.25);
      t += Math.max(0.4, Math.min(120, gap * 0.45 + t * 0.004));
    }
    return null;
  }

  onDown(e) {
    if (this.mode === 'free') {
      this.canvas.requestPointerLock?.();
      this.drag = { x: e.clientX, y: e.clientY, pan: false };
      return;
    }
    this.takeOver();
    this.drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.button === 1 || e.shiftKey };
  }

  onMove(e) {
    const locked = document.pointerLockElement === this.canvas;
    if (this.mode === 'free' && (locked || this.drag)) {
      const dx = locked ? e.movementX : e.clientX - this.drag.x, dy = locked ? e.movementY : e.clientY - this.drag.y;
      if (!locked) { this.drag.x = e.clientX; this.drag.y = e.clientY; }
      this.yaw -= dx * 0.0023;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0023, -1.5, 1.5);
      return;
    }
    if (!this.drag || this.mode !== 'orbit') return;
    const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
    this.drag.x = e.clientX;
    this.drag.y = e.clientY;
    const g = this.goal;
    if (this.drag.pan) {
      const k = (g.dist * 2 * Math.tan((this.camera.fov * Math.PI) / 360)) / window.innerHeight;
      const rx = Math.cos(g.az), rz = -Math.sin(g.az);          // screen right on the ground
      const fx = -Math.sin(g.az), fz = -Math.cos(g.az);         // screen up on the ground
      g.focus.x += (-dx * rx + dy * fx) * k;
      g.focus.z += (-dx * rz + dy * fz) * k;
      const floor = this.floorAt(g.focus);
      if (floor > -Infinity) g.focus.y += (floor - g.focus.y) * 0.25;
    } else {
      g.az -= dx * 0.0042;
      g.el = THREE.MathUtils.clamp(g.el + dy * 0.0036, -0.55, 1.5);
    }
  }

  onWheel(e) {
    if (this.mode === 'free') return;
    this.takeOver();
    const g = this.goal;
    const step = THREE.MathUtils.clamp(e.deltaY * (e.deltaMode === 1 ? 33 : 1), -240, 240);
    const factor = Math.exp(step * 0.0017);
    const dist = THREE.MathUtils.clamp(g.dist * factor, 2.5, 11000);
    const k = dist / g.dist;
    // keep whatever is under the cursor under the cursor
    const cam = this.camera;
    const ndc = this.v.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1, 0.5);
    ndc.unproject(cam).sub(cam.position).normalize();
    const hit = this.cast(cam.position, ndc);
    if (hit !== null && k < 1) {
      const point = this.w.copy(cam.position).addScaledVector(ndc, hit);
      g.focus.lerp(point, 1 - k);
    } else if (k > 1) {
      // zooming out drifts the focus back to the middle of the disc
      g.focus.lerp(this.w.set(...OVERVIEW.focus), THREE.MathUtils.clamp((dist - 900) / 8000, 0, 0.3));
    }
    g.dist = dist;
  }

  onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (['ShiftLeft', 'ShiftRight', 'ControlLeft', 'AltLeft', 'MetaLeft'].includes(e.code)) { this.keys.add(e.code); return; }
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
    if (digit) {
      const n = +digit[1];
      if (n === 0) this.flyOverview();
      else if (n <= 8) this.flyCountry(n - 1);
      return;
    }
    if (e.code === 'KeyH') { this.showHint(8); return; }
    if (e.code === 'KeyM') return;                       // sound only: the camera carries on
    if (e.code === 'KeyT') { this.startTour(); return; }
    if (e.code === 'KeyC' && this.mode !== 'free') { this.flyCore(); return; }
    if (e.code === 'KeyF') { this.toggleFree(); return; }
    if (this.mode === 'free') {
      if (e.code === 'Escape') { this.toggleFree(); return; }
      this.keys.add(e.code);
      if (e.code === 'Space') e.preventDefault();
      return;
    }
    this.takeOver();
  }

  toggleFree() {
    if (this.mode === 'free') {
      document.exitPointerLock?.();
      this.mode = 'tour';            // so takeOver converts the pose
      this.takeOver();
      return;
    }
    const d = this.camera.getWorldDirection(this.v);
    this.yaw = Math.atan2(-d.x, -d.z);
    this.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
    this.velocity.set(0, 0, 0);
    this.keys.clear();
    this.path = null;
    this.mode = 'free';
    this.canvas.requestPointerLock?.()?.catch?.(() => {});
    this.showHint(5);
  }

  startTour() {
    document.exitPointerLock?.();
    this.mode = 'tour';
    this.time = 0;
    this.path = null;
    this.placeIndex = -1;
    this.offset = offsetAt(0);
  }

  // an eased flight through a list of [eye, target] stops (world space)
  fly(stops, seconds, arrive = null) {
    const from = [this.camera.position.clone(), this.camera.position.clone().addScaledVector(this.camera.getWorldDirection(this.v), Math.max(40, this.mode === 'orbit' ? this.dist : this.camera.position.length() * 0.7))];
    const all = [from, ...stops];
    const ts = [0];
    for (let i = 1; i < all.length; i++) ts.push(ts[i - 1] + Math.max(1, Math.sqrt(all[i][0].distanceTo(all[i - 1][0]))));
    const total = ts[ts.length - 1];
    const unit = ts.map((t) => t / total);
    this.path = { eye: new Spline(unit, all.map((s) => s[0].toArray())), look: new Spline(unit, all.map((s) => s[1].toArray())), s: 0, seconds, arrive, last: stops[stops.length - 1] };
    document.exitPointerLock?.();
    this.mode = 'fly';
  }

  // a stop high enough to clear the land between here and there
  arc(a, b) {
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const span = a.distanceTo(b);
    mid.y = Math.max(a.y, b.y) + span * 0.16;
    for (let k = 1; k < 20; k++) {
      this.w.copy(a).lerp(b, k / 20);
      const floor = this.floorAt(this.w);
      if (floor > mid.y - 60) mid.y = floor + 60;
    }
    return mid;
  }

  flyCountry(i) {
    const [p, l] = VIEWS[i];
    const eye = resolve([i, ...p], this.time, this.world.heroes);
    const target = resolve([i, ...l], this.time, this.world.heroes);
    const here = this.camera.position.clone();
    const span = here.distanceTo(eye);
    const stops = [];
    if (span > 250) {
      const mid = this.arc(here, eye);
      stops.push([mid, target.clone().lerp(mid, 0.15).setY(target.y)]);
    }
    stops.push([eye, target]);
    this.fly(stops, THREE.MathUtils.clamp(1.6 + span / 1400, 1.8, 4.2));
    this.showPlace(i);
  }

  flyOverview() {
    const o = OVERVIEW;
    const focus = new THREE.Vector3(...o.focus);
    const az = Math.atan2(this.camera.position.x, this.camera.position.z);
    const eye = new THREE.Vector3(Math.sin(az) * Math.cos(o.el), Math.sin(o.el), Math.cos(az) * Math.cos(o.el)).multiplyScalar(o.dist).add(focus);
    const mid = this.camera.position.clone().lerp(eye, 0.35);
    mid.y = Math.max(mid.y, this.camera.position.y + 420);
    this.fly([[mid, focus.clone()], [eye, focus]], 3.4);
  }

  // down the nearest gap to the molten heart
  flyCore() {
    const c = this.camera.position;
    const bearing = Math.atan2(c.x, -c.z);
    const i = ((Math.round(bearing / (Math.PI / 4) - 0.5) % 8) + 8) % 8;
    const at = (r, y) => resolve(['G', i, r, y, 0], this.time, this.world.heroes);
    const core = new THREE.Vector3(0, -310, 0);
    const stops = [
      [at(1500, 420), at(700, -80)],
      [at(1150, 30), at(600, -120)],
      [at(700, -90), core.clone()],
      [at(360, -170), core.clone()],
    ];
    this.fly(stops, 7.5);
  }

  update(dt) {
    const cam = this.camera;
    this.time += dt;
    if (this.mode === 'tour' && this.time >= FLIGHT_SECONDS) this.takeOver();
    const t = this.time;
    poseWedges(this.world.wedges, t);
    this.follow(t);

    if (this.mode === 'tour') {
      this.flight.pose(t, cam);
      let i = -1;
      for (let k = 0; k < PLACES.length; k++) if (t >= PLACES[k][0]) i = k;
      if (i !== this.placeIndex) { this.placeIndex = i; if (i >= 0) this.showPlace(i, 2.6); }
    } else if (this.mode === 'fly') {
      const f = this.path;
      f.s = Math.min(1, f.s + dt / f.seconds);
      const e = ease(f.s);
      const p = f.eye.at(e), l = f.look.at(e);
      cam.position.set(p[0], p[1], p[2]);
      this.collide(cam.position);
      cam.up.set(0, 1, 0);
      cam.lookAt(l[0], l[1], l[2]);
      cam.fov += (50 - cam.fov) * Math.min(1, dt * 3);
      cam.updateProjectionMatrix();
      if (f.s >= 1) {
        this.adopt(cam.position, f.last[1]);
        this.mode = 'orbit';
        this.path = null;
      }
    } else if (this.mode === 'free') {
      this.freeFlight(dt);
    } else {
      this.orbit(dt);
    }

    if (this.hintTimer > 0 && (this.hintTimer -= dt) <= 0) this.hintEl.style.opacity = '0';
    if (this.placeTimer > 0 && (this.placeTimer -= dt) <= 0) this.placeEl.style.opacity = '0';
    return t;
  }

  // close to a wedge, ride with it as the disc breathes
  follow(t) {
    const off = offsetAt(t), d = off - this.offset;
    this.offset = off;
    if (this.mode !== 'orbit' && this.mode !== 'free') return;
    const near = this.mode === 'orbit' ? this.dist < 1400 : this.camera.position.y < 900;
    if (!near) return;
    const ref = this.mode === 'orbit' ? this.focus : this.camera.position;
    if (Math.hypot(ref.x, ref.z) < 90) return;
    const b = Math.round(Math.atan2(ref.x, -ref.z) / (Math.PI / 4)) * (Math.PI / 4);
    const mx = Math.sin(b) * d, mz = -Math.cos(b) * d;
    if (this.mode === 'orbit') {
      this.focus.x += mx; this.focus.z += mz;
      this.goal.focus.x += mx; this.goal.focus.z += mz;
    } else {
      this.camera.position.x += mx; this.camera.position.z += mz;
    }
  }

  orbit(dt) {
    const cam = this.camera;
    const g = this.goal;
    if (this.mode === 'auto') {
      g.az += dt * 0.032;
      this.az = g.az;
    }
    const k = 1 - Math.exp(-dt * 9);
    this.az += (g.az - this.az) * k;
    this.el += (g.el - this.el) * k;
    this.dist *= Math.pow(g.dist / this.dist, k);
    this.focus.lerp(g.focus, k);
    const c = Math.cos(this.el);
    cam.position.set(Math.sin(this.az) * c, Math.sin(this.el), Math.cos(this.az) * c).multiplyScalar(this.dist).add(this.focus);
    this.collide(cam.position);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.focus);
    cam.fov += (48 - cam.fov) * Math.min(1, dt * 2);
    cam.updateProjectionMatrix();
  }

  freeFlight(dt) {
    const cam = this.camera;
    const has = (...codes) => codes.some((c) => this.keys.has(c));
    const forward = (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0);
    const right = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
    const up = (has('KeyE', 'Space') ? 1 : 0) - (has('KeyQ') ? 1 : 0);
    const height = this.world.groundDistance(cam.position);
    const speed = THREE.MathUtils.clamp(height * 0.85, 6, 650) * (has('ShiftLeft', 'ShiftRight') ? 3.5 : 1);
    const cp = Math.cos(this.pitch);
    const f = this.v.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
    const r = this.w.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const want = new THREE.Vector3().addScaledVector(f, forward).addScaledVector(r, right);
    want.y += up;
    if (want.lengthSq() > 0) want.normalize().multiplyScalar(speed);
    this.velocity.lerp(want, 1 - Math.exp(-dt * 6));
    // move in small steps so fast flight cannot tunnel through a wall
    const travel = this.velocity.length() * dt;
    const steps = Math.min(24, Math.max(1, Math.ceil(travel / 3)));
    for (let i = 0; i < steps; i++) {
      cam.position.addScaledVector(this.velocity, dt / steps);
      this.collide(cam.position);
    }
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    cam.fov += (60 - cam.fov) * Math.min(1, dt * 2);
    cam.updateProjectionMatrix();
  }
}

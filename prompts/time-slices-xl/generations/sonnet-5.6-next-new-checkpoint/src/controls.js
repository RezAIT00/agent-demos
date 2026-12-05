// ───────────────────────────────────────────────────────────────────────────
// The explorable page: slow overview orbit until the visitor takes over, then
// drag to orbit, right/Shift-drag to pan, wheel to zoom toward the cursor, keys
// for eased flights to every era, free flight and the guided tour.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { toWorld, SLICE_INV, SLICE_M, SLICE_CENTER, YEARS, R_SLICE, DURATION } from './config.js';
import { Collider } from './collide.js';
import { clamp, lerp, smoothstep, DEG } from './util.js';

const HEART = new THREE.Vector3(0, 2300, 0);
const UP = new THREE.Vector3(0, 1, 0);
const OVERVIEW = { dist: 10500, y: 5300, fov: 40, azim: 284, rate: 1.6 };

// where each number key lands: close enough that the age reads at once
const VIEWS = [
  { pos: [-760, 150, 600], look: [-330, 20, 20] },
  { pos: [-720, 130, 640], look: [-300, 20, 80] },
  { pos: [-170, 170, 620], look: [20, 20, 40] },
  { pos: [-700, 210, 780], look: [-280, 30, 150] },
  { pos: [-760, 190, 520], look: [-260, 40, -60] },
  { pos: [-680, 200, 600], look: [-180, 20, 0] },
  { pos: [470, 400, 560], look: [-20, 270, -330] },
  { pos: [-520, 260, 600], look: [-60, 60, -20] },
  { pos: [-620, 340, 760], look: [0, 150, -250] },
  { pos: [-650, 300, 780], look: [0, 230, -330] },
];

const smoother = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const orbitPoint = (azim, dist, y) => new THREE.Vector3(Math.sin(azim * DEG) * dist, y, Math.cos(azim * DEG) * dist);

export class Controls {
  constructor(world, flight, camera, canvas, pose, sound) {
    Object.assign(this, { world, flight, camera, canvas, pose, sound });
    this.collider = new Collider(world);
    this.mode = 'overview';
    this.pos = orbitPoint(OVERVIEW.azim, OVERVIEW.dist, OVERVIEW.y);
    this.target = HEART.clone();
    this.fov = OVERVIEW.fov;
    this.roll = 0;
    this.near = 6;
    this.exposure = 1;
    this.time = null;
    this.azim = OVERVIEW.azim;
    this.zoom = { pending: 0, point: new THREE.Vector3() };
    this.drag = null;
    this.pointers = new Map();
    this.keys = new Set();
    this.velocity = new THREE.Vector3();
    this.eraShown = -1;
    this.hintsEl = document.getElementById('hints');
    this.eraEl = document.getElementById('era');
    this.bind();
  }

  // ── input ───────────────────────────────────────────────────────────────
  bind() {
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.moveEvent(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    c.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    window.addEventListener('keydown', (e) => this.key(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  // take the camera back from a flight, the tour or the idle orbit
  takeOver() {
    if (this.mode === 'orbit' || this.mode === 'free') return;
    if (this.mode === 'tour') {
      this.time = null;
      this.roll = 0;
      this.exposure = 1;
      this.settleTarget();
    }
    this.mode = 'orbit';
    this.zoom.pending = 0;
  }

  // put the pivot on whatever is in the middle of the screen
  settleTarget() {
    const f = this.target.clone().sub(this.pos).normalize();
    const z = this.world.pipeline.pickDepth(0.5, 0.5);
    const dist = z > 0 && z < 20000 ? Math.max(z, 6) : clamp(this.pos.distanceTo(HEART), 200, 4000);
    this.target.copy(this.pos).addScaledVector(f, dist);
  }

  // world point under a screen position, and its depth along the view axis
  pick(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const u = (clientX - r.left) / r.width;
    const v = 1 - (clientY - r.top) / r.height;
    const th = Math.tan((this.camera.fov * Math.PI) / 360);
    const ray = new THREE.Vector3((u * 2 - 1) * th * (r.width / r.height), (v * 2 - 1) * th, -1).applyQuaternion(this.camera.quaternion);
    let z = this.world.pipeline.pickDepth(u, v);
    const hit = z > 0 && z < 30000;
    if (!hit) z = clamp(this.pos.distanceTo(this.target), 50, 6000);
    const point = this.pos.clone().addScaledVector(ray, z);
    // the river is glass to the depth buffer: aim at its surface, not its bed
    if (hit) {
      for (let i = 0; i < SLICE_M.length; i++) {
        const l = point.clone().applyMatrix4(SLICE_INV[i]);
        if (l.x * l.x + l.z * l.z < R_SLICE * R_SLICE && l.y < 0 && l.y > -14) {
          const c = this.pos.clone().applyMatrix4(SLICE_INV[i]);
          if (c.y > 0) point.lerpVectors(this.pos, point, c.y / (c.y - l.y));
        }
      }
    }
    return { point, depth: z, hit };
  }

  down(e) {
    this.canvas.focus();
    e.preventDefault();
    if (this.mode === 'free') {
      if (document.pointerLockElement !== this.canvas) this.canvas.requestPointerLock?.()?.catch?.(() => {});
      this.drag = { kind: 'look', x: e.clientX, y: e.clientY };
      return;
    }
    const wasTour = this.mode === 'tour';
    this.takeOver();
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (wasTour) return;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.drag = { kind: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y) };
      return;
    }
    this.zoom.pending = 0;
    const pan = e.button === 2 || e.button === 1 || e.shiftKey;
    if (pan) {
      const p = this.pick(e.clientX, e.clientY);
      this.drag = { kind: 'pan', x: e.clientX, y: e.clientY, depth: p.depth };
    } else {
      // orbit about the thing in the middle of the view
      const f = this.target.clone().sub(this.pos).normalize();
      const z = this.world.pipeline.pickDepth(0.5, 0.5);
      if (z > 0 && z < 9000) this.target.copy(this.pos).addScaledVector(f, Math.max(z, 5));
      this.drag = { kind: 'orbit', x: e.clientX, y: e.clientY };
    }
  }

  up(e) {
    this.pointers.delete(e.pointerId);
    this.drag = null;
  }

  moveEvent(e) {
    if (this.mode === 'free') {
      let dx = 0, dy = 0;
      if (document.pointerLockElement === this.canvas) {
        dx = e.movementX;
        dy = e.movementY;
      } else if (this.drag?.kind === 'look') {
        dx = e.clientX - this.drag.x;
        dy = e.clientY - this.drag.y;
        this.drag.x = e.clientX;
        this.drag.y = e.clientY;
      }
      if (dx || dy) this.look(dx, dy);
      return;
    }
    if (this.mode === 'tour') return;
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = this.drag;
    if (!d || this.mode !== 'orbit') return;
    if (d.kind === 'pinch') {
      if (this.pointers.size < 2) return;
      const [a, b] = [...this.pointers.values()];
      const dist = Math.max(Math.hypot(a.x - b.x, a.y - b.y), 1);
      this.zoomToward((a.x + b.x) / 2, (a.y + b.y) / 2, Math.log(d.dist / dist));
      d.dist = dist;
      return;
    }
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    if (d.kind === 'orbit') this.orbit(dx, dy);
    else this.pan(dx, dy, d.depth);
  }

  orbit(dx, dy) {
    const o = this.pos.clone().sub(this.target);
    const r = o.length();
    let yaw = Math.atan2(o.x, o.z) - dx * 0.0052;
    const pitch = clamp(Math.asin(clamp(o.y / r, -1, 1)) + dy * 0.0048, -1.1, 1.5);
    const next = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(r).add(this.target);
    this.pos.copy(this.collider.move(this.pos, next));
  }

  pan(dx, dy, depth) {
    const f = this.target.clone().sub(this.pos).normalize();
    const right = new THREE.Vector3().crossVectors(f, UP).normalize();
    const up = new THREE.Vector3().crossVectors(right, f);
    const k = (2 * Math.tan((this.camera.fov * Math.PI) / 360) * clamp(depth, 3, 16000)) / this.canvas.clientHeight;
    const next = this.pos.clone().addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
    const got = this.collider.move(this.pos, next);
    this.target.add(got.clone().sub(this.pos));
    this.pos.copy(got);
  }

  zoomToward(x, y, amount) {
    // re-aim only when the cursor has moved, so a long scroll homes on one spot
    const z = this.zoom;
    const now = performance.now();
    if (!z.at || Math.hypot(x - z.at.x, y - z.at.y) > 6 || now - z.at.t > 350) z.point.copy(this.pick(x, y).point);
    z.at = { x, y, t: now };
    z.pending = clamp(z.pending + amount, -2.5, 2.5);
  }

  wheel(e) {
    e.preventDefault();
    if (this.mode === 'free') return;
    const wasTour = this.mode === 'tour';
    this.takeOver();
    if (wasTour) return;
    const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1;
    this.zoomToward(e.clientX, e.clientY, clamp(e.deltaY * unit, -400, 400) * 0.0016);
  }

  applyZoom(dt) {
    const z = this.zoom;
    if (Math.abs(z.pending) < 1e-4) return;
    const step = z.pending * (1 - Math.exp(-dt * 11));
    z.pending -= step;
    let f = Math.exp(step);
    const gap = this.pos.distanceTo(z.point);
    if (gap * f < 2.2) {
      f = Math.min(1, 2.2 / Math.max(gap, 0.01));
      z.pending = 0;
    }
    if (gap * f > 22000) f = Math.max(1, 22000 / gap);
    const next = this.pos.clone().sub(z.point).multiplyScalar(f).add(z.point);
    const aim = this.target.clone().sub(z.point).multiplyScalar(f).add(z.point);
    const got = this.collider.move(this.pos, next.clone());
    aim.add(got.clone().sub(next));
    this.pos.copy(got);
    // the pivot stays on the view axis, never closer than a few metres
    const d = aim.sub(this.pos);
    if (d.length() < 4) d.setLength(4);
    this.target.copy(this.pos).add(d);
    this.fov = lerp(this.fov, 50, 1 - Math.exp(-Math.abs(step) * 1.5));
  }

  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const code = e.code;
    if (code === 'KeyM' && this.sound) {
      // the first press only starts the sound; after that it mutes and unmutes
      if (!this.sound.started) this.sound.start();
      else this.note(this.sound.toggle() ? 'sound off' : 'sound on');
      return;
    }
    const digit = /^(Digit|Numpad)(\d)$/.exec(code);
    if (this.mode === 'tour') {
      e.preventDefault();
      this.takeOver();
      if (code === 'KeyT' || code === 'Escape') return;
    }
    if (digit) {
      const n = Number(digit[2]);
      this.flyToEra(n === 0 ? 9 : n - 1);
    } else if (code === 'KeyO') this.flyToOverview();
    else if (code === 'KeyF') this.toggleFree();
    else if (code === 'KeyT') this.startTour();
    else if (code === 'KeyH') this.showHints();
    else if (code === 'Escape') {
      if (this.mode === 'free') this.toggleFree();
    } else {
      this.keys.add(code);
      if (code === 'Space') e.preventDefault();
    }
  }

  // ── free flight ─────────────────────────────────────────────────────────
  toggleFree() {
    if (this.mode === 'free') {
      this.mode = 'orbit';
      document.exitPointerLock?.();
      this.settleTarget();
      this.drag = null;
      this.note('orbit');
      return;
    }
    this.takeOver();
    this.mode = 'free';
    this.velocity.set(0, 0, 0);
    const d = this.target.clone().sub(this.pos).normalize();
    this.yaw = Math.atan2(d.x, d.z);
    this.pitch = Math.asin(clamp(d.y, -1, 1));
    this.fov = 60;
    this.canvas.requestPointerLock?.()?.catch?.(() => {});
    this.note('free flight — WASD · mouse · Shift · F to leave');
  }

  look(dx, dy) {
    this.yaw -= dx * 0.0023;
    this.pitch = clamp(this.pitch - dy * 0.0023, -1.45, 1.45);
  }

  stepFree(dt) {
    const k = this.keys;
    const f = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    const right = new THREE.Vector3().crossVectors(f, UP).normalize();
    const want = new THREE.Vector3();
    if (k.has('KeyW') || k.has('ArrowUp')) want.add(f);
    if (k.has('KeyS') || k.has('ArrowDown')) want.sub(f);
    if (k.has('KeyD') || k.has('ArrowRight')) want.add(right);
    if (k.has('KeyA') || k.has('ArrowLeft')) want.sub(right);
    if (k.has('KeyE') || k.has('Space')) want.y += 1;
    if (k.has('KeyQ') || k.has('KeyC')) want.y -= 1;
    let alt = this.collider.altitude(this.pos);
    if (!Number.isFinite(alt)) {
      alt = Infinity;
      for (const c of SLICE_CENTER) alt = Math.min(alt, this.pos.distanceTo(c) - 900);
    }
    const speed = clamp(Math.max(alt, 0) * 0.75 + 4, 4, 1100) * (k.has('ShiftLeft') || k.has('ShiftRight') ? 3.5 : 1);
    if (want.lengthSq() > 0) want.normalize().multiplyScalar(speed);
    this.velocity.lerp(want, 1 - Math.exp(-dt * 5));
    if (this.velocity.lengthSq() > 1e-4) {
      const next = this.pos.clone().addScaledVector(this.velocity, dt);
      this.pos.copy(this.collider.move(this.pos, next));
    }
    this.target.copy(this.pos).addScaledVector(f, 100);
  }

  // ── eased flights ───────────────────────────────────────────────────────
  flyToEra(i) {
    const v = VIEWS[i];
    const S = this.world.slices[i];
    const lift = i === 6 ? (S.HP || 193) - 193 : 0;
    const pos = toWorld(i, v.pos[0], v.pos[1] + lift, v.pos[2]);
    const look = toWorld(i, v.look[0], v.look[1] + lift, v.look[2]);
    this.fly(pos, look, v.fov || 52, 'orbit', i);
    this.note(YEARS[i]);
  }

  flyToOverview() {
    // come out on the side of the spiral we are already on
    const azim = (Math.atan2(this.pos.x, this.pos.z) / DEG + 360) % 360;
    this.fly(orbitPoint(azim, OVERVIEW.dist, OVERVIEW.y), HEART.clone(), OVERVIEW.fov, 'overview', -1, azim);
    this.note('overview');
  }

  fly(pos, look, fov, then, era, azim = 0) {
    if (this.mode === 'free') document.exitPointerLock?.();
    this.takeOver();
    this.mode = 'orbit';
    this.drag = null;
    this.zoom.pending = 0;
    const from = this.pos.clone();
    const fromDir = this.target.clone().sub(this.pos).normalize();
    const cyl = (p) => ({ r: Math.hypot(p.x, p.z), a: Math.atan2(p.x, p.z), y: p.y });
    const a = cyl(from), b = cyl(pos);
    const turn = Math.atan2(Math.sin(b.a - a.a), Math.cos(b.a - a.a));
    const dist = from.distanceTo(pos);
    const plan = { from, fromDir, to: pos, look, a, b, turn, fov0: this.fov, fov1: fov, then, azim, t: 0 };
    plan.dur = clamp(1.7 + Math.sqrt(dist) * 0.035, 1.8, 5.2);
    // try a modest hop first, then higher and wider ones, until the way is clear
    const lift0 = clamp(dist * 0.12, 20, 380);
    const bulge0 = dist > 900 ? clamp(dist * 0.2, 0, 1100) : 0;
    const options = [[lift0, bulge0], [lift0 * 2 + 80, bulge0], [lift0, bulge0 + 900], [320, bulge0 + 1500], [600, bulge0 + 600], [140, bulge0 + 2300]];
    let chosen = options[0];
    for (const o of options) {
      [plan.lift, plan.bulge] = o;
      if (this.clearPath(plan)) {
        chosen = o;
        break;
      }
    }
    [plan.lift, plan.bulge] = chosen;
    this.plan = plan;
    this.mode = 'flight';
    this.era = era;
  }

  pathPoint(p, s, out) {
    // rise first, then travel, then settle
    const h = smoother(0.08, 0.93, s);
    const bump = smoother(0, 0.42, s) * (1 - smoother(0.55, 1, s));
    const r = lerp(p.a.r, p.b.r, h) + p.bulge * bump;
    const ang = p.a.a + p.turn * h;
    return out.set(Math.sin(ang) * r, lerp(p.a.y, p.b.y, smoother(0, 1, s)) + p.lift * bump, Math.cos(ang) * r);
  }

  clearPath(plan) {
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    this.pathPoint(plan, 0, a);
    for (let k = 1; k <= 48; k++) {
      this.pathPoint(plan, k / 48, b);
      for (const i of this.collider.near(b)) {
        const l = b.clone().applyMatrix4(SLICE_INV[i]);
        const radial = Math.hypot(l.x, l.z);
        if (radial < R_SLICE && l.y > -320 && l.y < this.collider.floor(i, l.x, l.z) + 3) return false;
        if (this.collider.grids.get(i)?.ready && a.distanceTo(b) < 400) {
          const want = b.clone();
          this.collider.sweep(i, a, want);
          if (want.distanceTo(b) > 0.5) return false;
        }
      }
      a.copy(b);
    }
    return true;
  }

  stepFlight(dt) {
    const p = this.plan;
    p.t = Math.min(1, p.t + dt / p.dur);
    const s = p.t;
    this.pathPoint(p, s, this.pos);
    // turn early to face where we are going
    const dir = p.look.clone().sub(s < 0.999 ? this.pos.clone().lerp(p.to, smoothstep(0.45, 1, s)) : p.to).normalize();
    const k = smoother(0, 0.55, s);
    const q = new THREE.Quaternion().setFromUnitVectors(p.fromDir, dir);
    const look = p.fromDir.clone().applyQuaternion(new THREE.Quaternion().slerp(q, k));
    this.target.copy(this.pos).addScaledVector(look, lerp(200, p.look.distanceTo(p.to), s));
    this.fov = lerp(p.fov0, p.fov1, smoother(0, 1, s));
    if (p.t >= 1) {
      this.target.copy(p.look);
      this.pos.copy(p.to);
      this.mode = p.then;
      if (p.then === 'overview') this.azim = p.azim;
      this.plan = null;
    }
  }

  // ── guided tour ─────────────────────────────────────────────────────────
  startTour() {
    if (this.mode === 'free') document.exitPointerLock?.();
    this.mode = 'tour';
    this.tourTime = 0;
    this.drag = null;
    this.note('guided tour — any input returns control');
    this.hintsEl.classList.remove('show');
  }

  stepTour(dt) {
    this.tourTime += dt;
    if (this.tourTime >= DURATION) {
      this.time = null;
      this.roll = 0;
      this.exposure = 1;
      this.mode = 'overview';
      this.azim = (Math.atan2(this.pos.x, this.pos.z) / DEG + 360) % 360;
      return;
    }
    const a = this.flight.at(this.tourTime);
    this.time = this.tourTime;
    this.pos.copy(a.position);
    this.target.copy(a.target);
    this.fov = a.fov;
    this.roll = a.roll;
    this.exposure = a.exposure ?? 1;
    this.near = a.near;
  }

  // ── messages ────────────────────────────────────────────────────────────
  showHints() {
    const el = this.hintsEl;
    el.innerHTML = [
      ['Drag', 'orbit'],
      ['Right / Shift', 'drag to pan'],
      ['Wheel', 'zoom toward the cursor'],
      ['1 – 9, 0', 'fly to an era, oldest first'],
      ['O', 'overview'],
      ['F', 'free flight (WASD, mouse, Shift)'],
      ['T', 'guided tour'],
      ['M', 'sound on / off (starts on first click or key)'],
      ['H', 'show this again'],
    ]
      .map(([k, v]) => `<div><b>${k}</b>${v}</div>`)
      .join('');
    el.classList.add('show');
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => el.classList.remove('show'), 8000);
  }

  note(text) {
    this.eraEl.textContent = text.toUpperCase();
    this.eraEl.classList.add('show');
    clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => this.eraEl.classList.remove('show'), 2600);
  }

  // ── per frame ───────────────────────────────────────────────────────────
  update(dt, clock) {
    if (this.mode === 'overview') {
      this.azim += OVERVIEW.rate * dt;
      this.pos.copy(orbitPoint(this.azim, OVERVIEW.dist, OVERVIEW.y));
      this.target.copy(HEART);
      this.fov = OVERVIEW.fov;
    } else if (this.mode === 'orbit') this.applyZoom(dt);
    else if (this.mode === 'flight') this.stepFlight(dt);
    else if (this.mode === 'free') this.stepFree(dt);
    else if (this.mode === 'tour') this.stepTour(dt);

    if (this.mode !== 'tour') {
      this.collider.update(this.pos, 4);
      let clear = 1e9;
      for (const c of SLICE_CENTER) clear = Math.min(clear, this.pos.distanceTo(c) - 1100);
      this.near = clear > 1500 ? 6 : clear > 250 ? 2 : 0.5;
    }
    // wider screens keep the framing; tall ones widen the view to fit it
    const aspect = this.world.size.width / this.world.size.height;
    const fov = aspect < 1.6 ? (Math.atan(Math.tan((this.fov * DEG) / 2) * Math.min(1.6 / aspect, 1.9)) * 2) / DEG : this.fov;
    this.pose(this.camera, this.pos, this.target, fov, aspect, this.near, this.roll);

    // name the age we have arrived in
    const focus = this.world.focus;
    if (focus !== undefined && focus !== this.eraShown) {
      if (focus >= 0 && this.mode !== 'overview' && this.mode !== 'flight') this.note(YEARS[focus]);
      this.eraShown = focus;
    }
  }
}

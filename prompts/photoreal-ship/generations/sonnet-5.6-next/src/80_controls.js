// ---------------------------------------------------------------------------
// Cameras: orbit, free flight (inside and under water), walking aboard, and
// smooth flights between the points of interest. All positions are held either
// in the ship's frame or in a frame that follows her heading, so she never
// sails out from under the viewer.
// ---------------------------------------------------------------------------
const EYE = 1.62;

// ---- where a person can stand ---------------------------------------------
const rectIn = (x, z, r) => x > r[0] && x < r[1] && z > r[2] && z < r[3];
const circleIn = (x, z, c) => (x - c[0]) ** 2 + (z - c[1]) ** 2 < c[2] * c[2];
function holdPosts() {
  const out = [];
  for (let x = -15.75 + 0.35; x < FOCS_X - 0.4; x += 2.76) {
    if (Math.abs(x - MASTS.main.x0) < 1.0 || Math.abs(x - MASTS.fore.x0) < 1.0 || Math.abs(x + 7.1) < 1.8) continue;
    out.push([x, 0, 0.27]);
  }
  return out;
}
function buildWalkZones() {
  const Z = {};
  const add = (id, o) => { Z[id] = Object.assign({ id, rects: [], circles: [], links: [] }, o); };
  const halfIn = (x, y, m) => hullHalf(x, y) - m;
  const galleyFloor = x => sheerY(x) + 0.155;
  const slope = (x, xa, ya, xb, yb) => lerp(ya, yb, clamp((x - xa) / (xb - xa), 0, 1));

  add('main', {
    name: 'Main deck', ok: (x, z) => x > -15.92 && x < 20.4 && Math.abs(z) < halfIn(x, sheerY(x), 0.5), floor: mainDeckY,
    rects: [[2.2, 7.8, -2.42, 2.42], [-8.9, -5.35, -1.62, 1.62], [8.45, 10.5, -0.92, 0.92], [-9.0, -7.0, 1.95, 3.45],
      [-16.0, -14.9, 3.13, 3.97], [-16.0, -14.9, -3.97, -3.13], [19.75, 20.75, 2.72, 3.48], [19.75, 20.75, -3.48, -2.72]],
    circles: [[MASTS.main.x0, 0, 0.66], [MASTS.fore.x0, 0, 0.62], [-2.45, -0.95, 0.38], [-2.45, 0.95, 0.38], [1.15, -1.7, 0.62], [9.0, 2.7, 0.62], [11.9, -2.7, 0.55]],
  });
  add('poop', {
    name: 'Poop deck', ok: (x, z) => x > -30.35 && x < -16.05 && Math.abs(z) < halfIn(x, poopY(x), 0.55), floor: poopDeckY,
    rects: [[-27.55, -25.25, -1.05, 1.05], [-22.55, -20.75, -0.82, 0.82], [-19.85, -18.25, -2.55, -1.1]],
    circles: [[MASTS.mizzen.x0, 0, 0.56], [-29.35, 0, 0.78], [-28.0, 0, 0.4]],
  });
  add('fdeck', {
    name: "Fo'c'sle deck", ok: (x, z) => x > 20.72 && x < 28.1 && Math.abs(z) < halfIn(x, focsY(x), 0.55), floor: focsDeckY,
    rects: [[21.2, 22.65, 0.22, 1.5], [26.85, 27.9, -1.55, 1.55]], circles: [[24.45, 0, 0.86], [FOCS_X + 0.3, 0, 0.36]],
  });
  // ladders at the two breaks
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'S' : 'P';
    add('ladPoop' + k, { name: 'Poop ladder', ok: (x, z) => x > -16.3 && x < -14.5 && Math.abs(z - s * 3.55) < 0.4, floor: (x, z) => slope(x, -16.0, poopDeckY(-16, z), -14.65, mainDeckY(-14.65, z)), links: ['main', 'poop'] });
    add('ladFoc' + k, { name: "Fo'c'sle ladder", ok: (x, z) => x > 19.25 && x < 20.95 && Math.abs(z - s * 3.1) < 0.36, floor: (x, z) => slope(x, 19.4, mainDeckY(19.4, z), 20.6, focsDeckY(20.6, z)), links: ['main', 'fdeck'] });
    add('doorSal' + k, { name: 'Cabin door', ok: (x, z) => x > -16.55 && x < -15.55 && Math.abs(z - s * 1.15) < 0.34, floor: x => slope(x, -16.3, CABIN_FLOOR, -15.8, mainDeckY(-15.8, 1.15)), links: ['main', 'saloon'] });
    add('doorFoc' + k, { name: "Fo'c'sle door", ok: (x, z) => x > 20.2 && x < 21.15 && Math.abs(z - s * 2.1) < 0.34, floor: x => slope(x, 20.35, mainDeckY(20.35, 2.1), 20.95, focsFloor(20.95)), links: ['main', 'focsle'] });
  }
  add('doorGalley', { name: 'Galley door', ok: (x, z) => x > 2.82 && x < 3.5 && z > -2.75 && z < -1.9, floor: (x, z) => slope(z, -2.5, mainDeckY(x, -2.5), -2.1, galleyFloor(x)), links: ['main', 'galley'] });
  add('galley', {
    name: 'Galley', ok: (x, z) => x > 2.55 && x < 7.45 && Math.abs(z) < GALLEY_BOX.hz - 0.2, floor: x => galleyFloor(x),
    rects: [[5.95, 7.5, -0.95, 0.95], [4.35, 5.75, -2.3, -1.58], [3.65, 5.1, 1.5, 2.3]], circles: [[5.18, 0.62, 0.3]],
  });
  // aft accommodation
  add('saloon', {
    name: 'Saloon', ok: (x, z) => x > -23.75 && x < -16.25 && Math.abs(z) < Math.min(2.05, halfIn(x, 2.9, 0.5)), floor: () => CABIN_FLOOR,
    rects: [[-22.45, -20.25, -0.88, 1.28], [-19.95, -18.55, -2.25, -1.35]], circles: [],
  });
  add('doorCabin', { name: 'Cabin door', ok: (x, z) => x > -24.2 && x < -23.55 && z > -1.1 && z < -0.22, floor: () => CABIN_FLOOR, links: ['saloon', 'cabin'] });
  add('cabin', {
    name: "Captain's cabin", ok: (x, z) => x > -29.85 && x < -24.0 && Math.abs(z) < halfIn(x, 2.9, 0.55), floor: () => CABIN_FLOOR,
    rects: [[-28.35, -26.55, -0.32, 1.08], [-27.5, -25.7, -9, -2.35], [-27.5, -25.7, 2.35, 9]], circles: [],
  });
  add('companion', { name: 'Companionway', ok: (x, z) => x > -19.95 && x < -17.85 && Math.abs(z + 1.8) < 0.36, floor: (x, z) => slope(x, -19.75, CABIN_FLOOR, -18.15, poopDeckY(-18.15, z)), links: ['poop', 'saloon'] });
  // forward
  add('focsle', {
    name: "Fo'c'sle", ok: (x, z) => x > 20.85 && x < 28.35 && Math.abs(z) < halfIn(x, focsFloor(x) + 0.9, 0.62), floor: x => focsFloor(x),
    rects: [[26.7, 28.1, -0.2, 0.55], [21.1, 22.4, -1.42, -0.28]], circles: [],
  });
  add('foreLadder', { name: 'Fore hatch ladder', ok: (x, z) => x > 20.15 && x < 22.4 && z > -1.35 && z < -0.35, floor: x => slope(x, 20.35, HOLD_FLOOR, 22.3, focsFloor(22.3)), links: ['focsle', 'hold'] });
  add('mainLadder', { name: 'Main hatch ladder', ok: (x, z) => x > -8.85 && x < -5.2 && z > 0.22 && z < 0.92, floor: x => slope(x, -8.5, HOLD_FLOOR, -5.4, mainDeckY(-5.4, 0.55)), links: ['main', 'hold'] });
  add('hold', {
    name: 'Cargo hold', ok: (x, z) => x > -15.3 && x < 20.5 && Math.abs(z) < Math.min(x > -9.5 && x < 0.7 ? 1.9 : 0.58, halfIn(x, HOLD_FLOOR + 1.0, 0.7)), floor: () => HOLD_FLOOR,
    rects: [], circles: holdPosts().concat([[-2.45, 0, 0.5]]),
  });
  // who connects to whom (both ways)
  for (const id in Z) for (const other of Z[id].links.slice()) if (!Z[other].links.includes(id)) Z[other].links.push(id);
  return Z;
}
// a ladder is allowed to override the obstacle that covers its own hatch
function zoneOpen(z, x, zz) {
  if (!z.ok(x, zz)) return false;
  for (const r of z.rects) if (rectIn(x, zz, r)) return false;
  for (const c of z.circles) if (circleIn(x, zz, c)) return false;
  return true;
}
function walkTry(Z, w, nx, nz) {
  const cur = Z[w.zone], h = cur.floor(w.x, w.z);
  // prefer a connected zone that continues up or down from here, then stay put
  const order = [...cur.links, cur.id];
  if (cur.links.length > 2 || cur.id === 'main' || cur.id === 'poop' || cur.id === 'saloon' || cur.id === 'hold' || cur.id === 'focsle' || cur.id === 'fdeck' || cur.id === 'cabin' || cur.id === 'galley') {
    if (zoneOpen(cur, nx, nz)) return { zone: cur.id, x: nx, z: nz };
  }
  for (const id of order) {
    const q = Z[id];
    if (!zoneOpen(q, nx, nz)) continue;
    if (Math.abs(q.floor(nx, nz) - h) > 0.62) continue;
    return { zone: id, x: nx, z: nz };
  }
  return null;
}

// ---- points of interest ----------------------------------------------------
// route: ship-frame waypoints leading from open air to the spot, clear of timber
const ROUTE_CABIN = [[-14.6, 6.9, -1.8], [-16.55, 6.35, -1.80], [-18.35, 5.15, -1.80], [-19.35, 3.75, -1.62], [-22.4, 3.55, -0.62]];
const ROUTE_HOLD = [[-6.4, 6.2, 0.05], [-6.2, 3.2, 0.0], [-6.7, 0.35, -0.1], [-0.2, -0.7, -0.95]];
const ROUTE_FOCS = [...ROUTE_HOLD, [11.2, -0.15, -1.45], [19.2, 0.35, -1.05], [21.72, 1.75, -0.86], [22.55, 3.12, -0.86], [25.55, 3.26, -0.72]];
const ROUTE_GALLEY = [[3.15, 5.4, -6.2], [3.15, 3.75, -3.1], [3.15, 3.55, -2.0]];
const POIS = [
  { id: 'figurehead', name: 'Figurehead', mode: 'orbit', frame: 'yaw', pos: [38.4, 4.3, 7.4], target: [31.7, 3.35, 0.0], fov: 40 },
  { id: 'bowwave', name: 'Bow wave', mode: 'orbit', frame: 'yaw', pos: [37.0, 2.8, 14.0], target: [25.5, 0.9, 2.2], fov: 46, minAbove: 0.7 },
  { id: 'helm', name: 'Helm', mode: 'orbit', frame: 'ship', pos: [-26.3, 6.25, 2.5], target: [-29.25, 4.85, -0.1], fov: 54 },
  { id: 'maintop', name: 'Main top', mode: 'orbit', frame: 'ship', pos: [-2.6, 23.2, 3.0], target: [-10.5, 8.5, -0.8], fov: 62 },
  { id: 'cabin', name: "Captain's cabin", mode: 'fly', frame: 'ship', pos: [-24.55, 3.55, -0.95], target: [-30.6, 3.0, 0.75], fov: 66, route: ROUTE_CABIN, walk: ['cabin', -24.6, -0.75] },
  { id: 'galley', name: 'Galley', mode: 'fly', frame: 'ship', pos: [2.78, 3.92, -1.55], target: [6.7, 2.95, 0.45], fov: 72, route: ROUTE_GALLEY, walk: ['galley', 3.1, -1.4] },
  { id: 'focsle', name: "Fo'c'sle", mode: 'fly', frame: 'ship', pos: [27.35, 3.34, -1.15], target: [22.6, 2.8, 0.75], fov: 70, route: ROUTE_FOCS, walk: ['focsle', 25.6, -0.9] },
  { id: 'hold', name: 'Cargo hold', mode: 'fly', frame: 'ship', pos: [11.2, -0.35, -1.35], target: [2.0, -2.5, 0.65], fov: 66, route: ROUTE_HOLD, walk: ['hold', 0.0, -0.4] },
  { id: 'waterline', name: 'Waterline', mode: 'orbit', frame: 'yaw', pos: [9.0, 0.1, 15.0], target: [1.0, 0.7, 3.4], fov: 50, waterline: true },
  { id: 'keel', name: 'Beneath the keel', mode: 'orbit', frame: 'yaw', pos: [7.0, -8.2, 14.0], target: [0.0, -2.9, 0.0], fov: 56, route: [[8.0, 5.0, 17.0], [8.0, -3.5, 16.0]], routeFrame: 'yaw' },
];

const catmull = (p, i, u) => {
  const a = p[Math.max(i - 1, 0)], b = p[i], c = p[Math.min(i + 1, p.length - 1)], d = p[Math.min(i + 2, p.length - 1)];
  const u2 = u * u, u3 = u2 * u;
  const f = (av, bv, cv, dv) => 0.5 * (2 * bv + (-av + cv) * u + (2 * av - 5 * bv + 4 * cv - dv) * u2 + (-av + 3 * bv - 3 * cv + dv) * u3);
  return V3(f(a.x, b.x, c.x, d.x), f(a.y, b.y, c.y, d.y), f(a.z, b.z, c.z, d.z));
};

class Controls {
  constructor(director) {
    this.director = director;
    this.zones = null;
    this.mode = 'orbit';
    this.frame = 'yaw';
    this.fov = 42;
    this.orbit = { target: V3(0, 10, 0), az: 2.25, el: 0.13, dist: 88 };
    this.fly = { pos: V3(40, 12, 40), yaw: 0, pitch: 0, speed: 7 };
    this.walk = { zone: 'poop', x: -23.8, z: 2.2, yaw: 0.0, pitch: -0.02, bob: 0, y: null };
    this.keys = new Set();
    this.flight = null;
    this.poi = null;
    this.extra = {};
    this.matrix = new THREE.Matrix4();   // last ship matrix
    this.motion = { yaw: 0 };
    this.listeners = [];
    this.idle = 0;
  }
  on(fn) { this.listeners.push(fn); }
  emit() { for (const f of this.listeners) f(this); }

  start() { this.app = this.director.app; this.live = new LiveSim(this.director); this.attach(this.app.canvas); this.zones = buildWalkZones(); if (this.director.ui) this.director.ui.build(); this.live.start(); }

  attach(canvas) {
    let drag = null;
    const pts = new Map();
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
      canvas.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey };
      canvas.focus();
    });
    const up = e => { pts.delete(e.pointerId); if (!pts.size) drag = null; };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      if (pts.size === 2) {
        const before = [...pts.values()];
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        const after = [...pts.values()];
        const d0 = Math.hypot(before[0][0] - before[1][0], before[0][1] - before[1][1]), d1 = Math.hypot(after[0][0] - after[1][0], after[0][1] - after[1][1]);
        if (d1 > 1) this.zoom(Math.log(d0 / d1) * 900);
        return;
      }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      this.drag(dx, dy, drag.pan);
    });
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.zoom(e.deltaY); }, { passive: false });
    window.addEventListener('keydown', e => {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return;
      this.keys.add(e.code);
      if (e.code === 'Digit1') this.setMode('orbit');
      else if (e.code === 'Digit2') this.setMode('fly');
      else if (e.code === 'Digit3') this.setMode('walk');
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  drag(dx, dy, pan) {
    if (this.flight) return;
    this.idle = 0;
    if (this.mode === 'orbit') {
      const o = this.orbit;
      if (pan) {
        const right = V3(Math.sin(o.az), 0, -Math.cos(o.az));
        const k = o.dist * 0.0014;
        o.target.addScaledVector(right, -dx * k); o.target.y += dy * k;
        this.poiPatch = null;
      } else {
        o.az += dx * 0.0052;
        o.el = clamp(o.el + dy * 0.0044, -1.35, 1.48);
      }
    } else {
      const l = this.mode === 'fly' ? this.fly : this.walk;
      l.yaw += dx * 0.0042;
      l.pitch = clamp(l.pitch - dy * 0.0042, -1.45, 1.45);
    }
  }
  zoom(delta) {
    if (this.flight) return;
    if (this.mode === 'orbit') this.orbit.dist = clamp(this.orbit.dist * Math.exp(delta * 0.0011), 1.2, 520);
    else if (this.mode === 'fly') this.fly.speed = clamp(this.fly.speed * Math.exp(-delta * 0.001), 0.8, 60);
    else this.fov = clamp(this.fov * Math.exp(delta * 0.0006), 30, 85);
  }

  // ---- frames ---------------------------------------------------------------
  toShip(p, frame) {
    if (frame === 'ship') return p.clone();
    const w = p.clone().applyAxisAngle(V3(0, 1, 0), -this.motion.yaw);
    return w.applyMatrix4(this.matrix.clone().invert());
  }
  fromShip(p, frame) {
    if (frame === 'ship') return p.clone();
    return p.clone().applyMatrix4(this.matrix).applyAxisAngle(V3(0, 1, 0), this.motion.yaw);
  }
  // current eye and aim in the current frame
  current() {
    if (this.flight) return { pos: this.flight.cam.pos.clone(), target: this.flight.cam.target.clone(), frame: this.flight.cam.frame };
    if (this.mode === 'orbit') {
      const o = this.orbit, c = Math.cos(o.el);
      return { pos: V3(o.target.x + Math.cos(o.az) * c * o.dist, o.target.y + Math.sin(o.el) * o.dist, o.target.z + Math.sin(o.az) * c * o.dist), target: o.target.clone(), frame: this.frame };
    }
    if (this.mode === 'fly') {
      const f = this.fly, c = Math.cos(f.pitch);
      return { pos: f.pos.clone(), target: V3(f.pos.x + Math.cos(f.yaw) * c * 8, f.pos.y + Math.sin(f.pitch) * 8, f.pos.z + Math.sin(f.yaw) * c * 8), frame: this.frame };
    }
    const w = this.walk, zone = this.zones[w.zone];
    const y = (w.y === null ? zone.floor(w.x, w.z) : w.y) + EYE + w.bob, c = Math.cos(w.pitch);
    const pos = V3(w.x, y, w.z);
    return { pos, target: V3(w.x + Math.cos(w.yaw) * c * 8, y + Math.sin(w.pitch) * 8, w.z + Math.sin(w.yaw) * c * 8), frame: 'ship' };
  }
  setOrbit(pos, target, frame) {
    const d = pos.clone().sub(target), dist = Math.max(d.length(), 0.5);
    this.orbit.target.copy(target); this.orbit.dist = dist;
    this.orbit.az = Math.atan2(d.z, d.x); this.orbit.el = Math.asin(clamp(d.y / dist, -1, 1));
    this.frame = frame;
  }
  setLook(l, pos, target) {
    const d = target.clone().sub(pos).normalize();
    l.yaw = Math.atan2(d.z, d.x); l.pitch = Math.asin(clamp(d.y, -1, 1));
  }

  setMode(mode) {
    if (!this.zones) this.zones = buildWalkZones();
    if (mode === this.mode && !this.flight) return;
    const c = this.current();
    this.flight = null;
    if (mode === 'orbit') {
      // orbit about whatever she is looking at, a sensible distance ahead
      const inside = this.isInside(c);
      const dir = c.target.clone().sub(c.pos).normalize();
      const dist = inside ? 2.4 : clamp(c.pos.length() * 0.7, 6, 90);
      const tgt = this.mode === 'orbit' ? c.target : c.pos.clone().addScaledVector(dir, dist);
      this.setOrbit(c.pos, tgt, c.frame);
      this.fov = inside ? 66 : 44;
    } else if (mode === 'fly') {
      this.frame = c.frame; this.fly.pos.copy(c.pos); this.setLook(this.fly, c.pos, c.target);
      this.fov = this.isInside(c) ? 68 : 55;
    } else {
      this.enterWalk(c);
      this.fov = 66;
    }
    this.mode = mode;
    this.emit();
  }
  isInside(c) { return roomAt(this.toShip(c.pos, c.frame)) > 0; }
  // put the walker on the nearest standing place to where the camera is
  enterWalk(c) {
    const p = this.toShip(c.pos, c.frame);
    const preset = this.poi && this.poi.walk;
    let best = null;
    if (preset && p.distanceTo(V3().fromArray(this.poi.pos)) < 6) best = { zone: preset[0], x: preset[1], z: preset[2] };
    else {
      const room = roomAt(p);
      for (const id in this.zones) {
        const q = this.zones[id];
        for (let i = -6; i <= 6; i++) for (let k = -6; k <= 6; k++) {
          const x = p.x + i * 0.7, z = p.z + k * 0.7;
          if (!zoneOpen(q, x, z)) continue;
          const dy = p.y - (q.floor(x, z) + EYE);
          const score = (i * i + k * k) * 0.49 + dy * dy * 3 + (room > 0 ? 0 : 0);
          if (!best || score < best.score) best = { zone: id, x, z, score };
        }
      }
    }
    if (!best) best = { zone: 'poop', x: -23.8, z: 2.2 };
    this.walk.zone = best.zone; this.walk.x = best.x; this.walk.z = best.z; this.walk.y = null;
    const room = roomAt(p);
    const look = this.poi ? V3().fromArray(this.poi.target) : c.target;
    if (this.poi && this.poi.frame === 'ship') this.setLook(this.walk, p, look);
    else if (room > 0) this.setLook(this.walk, p, this.toShip(c.target, c.frame));
    else { this.walk.yaw = 0.0; this.walk.pitch = -0.03; }
    this.walk.pitch = clamp(this.walk.pitch, -0.6, 0.5);
  }
  // teleport the walker (used by tests and the places list while walking)
  placeWalker(zone, x, z, yaw, pitch) {
    if (!this.zones) this.zones = buildWalkZones();
    Object.assign(this.walk, { zone, x, z, y: null });
    if (yaw !== undefined) this.walk.yaw = yaw;
    if (pitch !== undefined) this.walk.pitch = pitch;
    this.mode = 'walk'; this.flight = null; this.fov = 66; this.emit();
  }

  // ---- fly to a point of interest -------------------------------------------
  flyTo(id) {
    if (!this.zones) this.zones = buildWalkZones();
    const dest = POIS.find(p => p.id === id);
    if (!dest) return false;
    const c = this.current();
    const fromShipPos = this.toShip(c.pos, c.frame), fromShipTgt = this.toShip(c.target, c.frame);
    // leave by the way in if we are below
    const legs = [];
    const here = roomAt(fromShipPos);
    const route = p => p.route ? p.route.map(a => ({ p: V3().fromArray(a), frame: p.routeFrame || 'ship' })) : [];
    let exitRoute = [];
    if (here > 0 || (this.poi && this.poi.id === 'keel' && fromShipPos.y < 0)) {
      const via = this.poi && this.poi.route ? this.poi : POIS.find(p => p.id === ({ 1: 'cabin', 2: 'cabin', 3: 'galley', 4: 'focsle', 5: 'hold' })[here]);
      if (via) {
        // join the route at its nearest point and walk it backwards
        const r = route(via);
        let ni = 0, nd = 1e9;
        r.forEach((w, i) => { const d = (w.frame === 'ship' ? w.p : this.toShip(w.p, 'yaw')).distanceTo(fromShipPos); if (d < nd) { nd = d; ni = i; } });
        exitRoute = r.slice(0, ni + 1).reverse();
      }
    }
    let enterRoute = route(dest);
    // between two places that share the start of a route, do not go all the way out
    if (exitRoute.length && enterRoute.length) {
      const key = w => w.p.toArray().join(',');
      const inEnter = new Map(enterRoute.map((w, i) => [key(w), i]));
      for (let i = 0; i < exitRoute.length; i++) {
        const j = inEnter.get(key(exitRoute[i]));
        if (j !== undefined) { exitRoute = exitRoute.slice(0, i + 1); enterRoute = enterRoute.slice(j + 1); break; }
      }
    }
    legs.push({ p: fromShipPos, frame: 'ship', live: false });
    legs.push(...exitRoute, ...enterRoute);
    legs.push({ p: V3().fromArray(dest.pos), frame: dest.frame, last: true });
    // an open-air hop arcs up and over instead of cutting through the rig
    if (legs.length === 2) {
      const a = fromShipPos, b = this.toShip(V3().fromArray(dest.pos), dest.frame);
      const mid = a.clone().lerp(b, 0.5);
      const len = a.distanceTo(b);
      const out = V3(0, 0, mid.z >= 0 ? 1 : -1);
      if (len > 8) { mid.y += clamp(len * 0.16, 1, 9); mid.addScaledVector(out, clamp(len * 0.22, 2, 20)); if (Math.abs(mid.z) < 11 && mid.y < 30) mid.z = out.z * 11; legs.splice(1, 0, { p: mid, frame: 'ship' }); }
    }
    let len = 0;
    for (let i = 1; i < legs.length; i++) len += this.legPos(legs[i]).distanceTo(this.legPos(legs[i - 1]));
    const dur = clamp(1.5 + len / 16, 1.8, 7.0);
    this.flight = { t: 0, dur, legs, dest, fromTgt: fromShipTgt, fromFov: this.fov, cam: { pos: c.pos.clone(), target: c.target.clone(), frame: c.frame } };
    this.poi = dest;
    this.emit();
    return true;
  }
  legPos(leg) { return leg.frame === 'ship' ? leg.p.clone() : this.toShip(leg.p, leg.frame); }
  stepFlight(dt) {
    const F = this.flight;
    F.t += dt;
    const u = clamp(F.t / F.dur, 0, 1), e = u * u * u * (u * (u * 6 - 15) + 10);
    const P = F.legs.map(l => this.legPos(l));
    const lens = [0];
    for (let i = 1; i < P.length; i++) lens.push(lens[i - 1] + P[i].distanceTo(P[i - 1]));
    const total = lens[lens.length - 1];
    const at = s => {
      s = clamp(s, 0, total);
      let i = 0;
      while (i < P.length - 2 && lens[i + 1] < s) i++;
      return catmull(P, i, clamp((s - lens[i]) / Math.max(lens[i + 1] - lens[i], 1e-4), 0, 1));
    };
    const pos = at(e * total);
    const finalTgt = this.toShip(V3().fromArray(F.dest.target), F.dest.frame);
    let tgt;
    if (F.legs.length > 3) {
      // threading a route: look ahead along it, then settle on the subject
      const ahead = at(e * total + 3.0);
      if (ahead.distanceTo(pos) < 1.2) ahead.copy(finalTgt);
      tgt = F.fromTgt.clone().lerp(ahead, smooth(0, 0.18, u)).lerp(finalTgt, smooth(0.68, 1.0, u));
    } else tgt = F.fromTgt.clone().lerp(finalTgt, smooth(0.05, 0.85, u));
    F.cam = { pos, target: tgt, frame: 'ship' };
    this.fov = lerp(F.fromFov, F.dest.fov, e);
    if (u >= 1) {
      const d = F.dest;
      this.flight = null;
      this.mode = d.mode;
      const p = V3().fromArray(d.pos), tg = V3().fromArray(d.target);
      if (d.mode === 'orbit') this.setOrbit(p, tg, d.frame);
      else { this.frame = d.frame; this.fly.pos.copy(p); this.setLook(this.fly, p, tg); this.fly.speed = 2.2; }
      this.fov = d.fov;
      this.emit();
    }
  }
  jumpTo(id) { if (this.flyTo(id)) { this.stepFlight(this.flight.dur + 1); } }

  // ---- per frame --------------------------------------------------------------
  update(dt, motion, shipM) {
    if (!this.zones) this.zones = buildWalkZones();
    this.matrix.copy(shipM);
    this.motion = motion;
    const k = this.keys, key = (...c) => c.some(x => k.has(x));
    const fwd = (key('KeyW', 'ArrowUp') ? 1 : 0) - (key('KeyS', 'ArrowDown') ? 1 : 0);
    const side = (key('KeyD', 'ArrowRight') ? 1 : 0) - (key('KeyA', 'ArrowLeft') ? 1 : 0);
    const upd = (key('KeyE', 'Space') ? 1 : 0) - (key('KeyQ', 'KeyC') ? 1 : 0);
    const run = key('ShiftLeft', 'ShiftRight');
    if (this.flight) this.stepFlight(dt);
    else if (this.mode === 'fly') {
      const f = this.fly;
      const inside = roomAt(this.toShip(f.pos, this.frame)) > 0;
      const sp = (inside ? Math.min(f.speed, 2.2) : f.speed) * (run ? 3.2 : 1) * dt;
      const c = Math.cos(f.pitch), dir = V3(Math.cos(f.yaw) * c, Math.sin(f.pitch), Math.sin(f.yaw) * c), right = V3(-Math.sin(f.yaw), 0, Math.cos(f.yaw));
      f.pos.addScaledVector(dir, fwd * sp).addScaledVector(right, side * sp);
      f.pos.y = clamp(f.pos.y + upd * sp, -60, 220);
      // ride with the ship while below decks, follow only her heading outside
      const sh = this.toShip(f.pos, this.frame);
      const wantShip = roomAt(sh) > 0 || (this.frame === 'ship' && Math.abs(sh.z) < hullHalf(sh.x, clamp(sh.y, -5, 6)) + 0.8 && sh.y < 7.5 && sh.x > -33 && sh.x < 31);
      const want = wantShip ? 'ship' : 'yaw';
      if (want !== this.frame) {
        const aim = f.pos.clone().add(dir);
        const sa = this.toShip(aim, this.frame);
        f.pos.copy(this.fromShip(sh, want));
        this.frame = want;
        this.setLook(f, f.pos, this.fromShip(sa, want));
      }
    } else if (this.mode === 'walk') {
      const w = this.walk;
      const sp = (run ? 3.4 : 1.55) * dt;
      if (fwd || side) {
        const dx = (Math.cos(w.yaw) * fwd - Math.sin(w.yaw) * side), dz = (Math.sin(w.yaw) * fwd + Math.cos(w.yaw) * side);
        const n = Math.hypot(dx, dz) || 1;
        // short sub-steps so a doorway is never jumped over
        const steps = Math.max(1, Math.ceil(sp / 0.08));
        for (let i = 0; i < steps; i++) {
          const mx = dx / n * sp / steps, mz = dz / n * sp / steps;
          const hit = walkTry(this.zones, w, w.x + mx, w.z + mz) || walkTry(this.zones, w, w.x + mx, w.z) || walkTry(this.zones, w, w.x, w.z + mz);
          if (hit) Object.assign(w, hit); else break;
        }
        this.walkPhase = (this.walkPhase || 0) + dt * (run ? 11 : 7.4);
      }
      const goalBob = (fwd || side) ? Math.abs(Math.sin(this.walkPhase)) * 0.035 : 0;
      w.bob += (goalBob - w.bob) * Math.min(1, dt * 12);
      const gy = this.zones[w.zone].floor(w.x, w.z);
      w.y = w.y === null ? gy : w.y + (gy - w.y) * Math.min(1, dt * 14);
    }
    this.idle += dt;
  }

  // the camera descriptor the director draws from
  camera() {
    const c = this.current();
    const cam = { pos: c.pos, target: c.target, fov: this.fov, frame: c.frame === 'ship' ? 'ship' : 'yaw', rideRoll: this.mode === 'walk' ? 0.62 : 0.55 };
    const poi = this.poi;
    if (!this.flight && poi && this.mode === poi.mode && this.mode === 'orbit') {
      const near = c.pos.distanceTo(V3().fromArray(poi.pos)) < 4;
      if (near && poi.waterline) cam.waterline = 0.04;
      if (near && poi.minAbove) cam.minAbove = poi.minAbove;
    }
    return cam;
  }
  hint() {
    if (this.mode === 'orbit') return 'Drag to orbit · Shift-drag to pan · Wheel to zoom';
    if (this.mode === 'fly') return 'Drag to look · W A S D to fly · E / Q up and down · Shift faster · Wheel sets speed';
    return 'Drag to look · W A S D to walk · Shift to hurry · doors, ladders and hatches lead below';
  }
}

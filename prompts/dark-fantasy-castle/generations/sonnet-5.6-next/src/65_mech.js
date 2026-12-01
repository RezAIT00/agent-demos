// ---------------------------------------------------------------- mechanisms and interactables
class Mechanism {
  constructor(id, o) {
    this.id = id;
    this.value = o.value ?? 0;
    this.target = this.value;
    this.duration = o.duration ?? 2;
    this.apply = o.apply || (() => {});
    this.sound = o.sound || null;
    this.pos = o.pos || V3();
    this.ease = o.ease !== false;
    this.initial = this.value;
    this.moving = false;
    this.onStart = null;
    this.onStop = null;
  }
  set(v) { this.value = this.target = v; this.moving = false; this.apply(this.shaped(), v); }
  shaped() { return this.ease ? ease(this.value) : this.value; }
  go(v) {
    if (v === this.target) return;
    this.target = v;
    this.moving = true;
    if (this.onStart) this.onStart(this, v > this.value ? 1 : -1);
  }
  toggle() { this.go(this.target > 0.5 ? 0 : 1); }
  update(dt) {
    if (this.value === this.target) return false;
    const step = dt / this.duration;
    this.value = this.value < this.target ? Math.min(this.target, this.value + step) : Math.max(this.target, this.value - step);
    this.apply(this.shaped(), this.value);
    if (this.value === this.target) { this.moving = false; if (this.onStop) this.onStop(this); }
    return true;
  }
}

class Mechanisms {
  constructor(W) { this.W = W; this.map = new Map(); this.list = []; this.listeners = []; }
  add(id, o) {
    const m = new Mechanism(id, o);
    this.map.set(id, m);
    this.list.push(m);
    m.onStart = (mm, dir) => this.listeners.forEach((fn) => fn('start', mm, dir));
    m.onStop = (mm) => this.listeners.forEach((fn) => fn('stop', mm));
    m.apply(m.shaped(), m.value);
    return m;
  }
  get(id) { return this.map.get(id); }
  value(id) { return this.map.get(id)?.value ?? 0; }
  update(dt) {
    let moved = false;
    for (const m of this.list) if (m.update(dt)) moved = true;
    if (moved) this.W.shadowVersion++;
  }
  reset() { for (const m of this.list) m.set(m.initial); this.W.shadowVersion++; }
}

// an interactable: something that glows when you look at it and answers to E
function interactable(W, o) {
  const it = Object.assign({ radius: 3.2, meshes: [], enabled: () => true, prompt: () => 'Use', use: () => {}, strike: null }, o);
  W.interactables.push(it);
  return it;
}
// dynamic meshes get their own material so they can be highlighted individually
function movingMesh(W, parts, parent, o = {}) {
  const mat = surfaceMaterial({ objectSpace: true });
  const g = Array.isArray(parts) ? mergeParts(parts) : parts;
  return W.mesh(g, Object.assign({ parent, material: mat, noPointShadow: false }, o));
}

// ------------------------------------------------------------ doors on their hinges
function doorLeafGeo(w, h, o = {}) {
  const parts = [];
  const rng = new RNG(Math.floor(w * 100 + h * 17) + (o.seed || 0));
  const rise = o.rise || 0, span = o.span || w;
  // height of the (possibly arched) top at distance x from the hinge
  const topAt = (x) => {
    if (!rise) return h;
    const half = span / 2;
    const cx = clamp(x - half, -half, half);
    const pts = archPts(span, rise, 14);
    let k = 0; while (k < pts.length - 2 && pts[k + 1].x < cx) k++;
    const a = pts[k], b = pts[k + 1];
    return h - rise + lerp(a.y, b.y, invLerp(a.x, b.x, cx));
  };
  const n = Math.max(2, Math.round(w / 0.26));
  const pw = w / n;
  for (let i = 0; i < n; i++) {
    const x0 = i * pw + 0.006, x1 = (i + 1) * pw - 0.006;
    const g = extrudeXY([[x0, 0.02], [x1, 0.02], [x1, topAt(x1)], [(x0 + x1) / 2, topAt((x0 + x1) / 2)], [x0, topAt(x0)]], 0.13 + rng.jitter(0.012), 0.012);
    parts.push({ g, layer: L.WOOD, tint: tintRand(rng, o.tone ?? 0.7, 0.2) });
  }
  const bands = o.bands || [0.35, h * 0.46, Math.min(h - rise - 0.25, h * 0.82)];
  for (const y of bands) {
    parts.push({ g: box(w * 0.9, 0.12, 0.17, 0.02), m: M(w * 0.46, y, 0), layer: L.IRON });
    parts.push({ g: new THREE.ConeGeometry(0.1, 0.3, 4), m: M(w * 0.94, y, 0, 0, 0, -PI / 2, 1, 1, 0.5), layer: L.IRON });
    for (let x = 0.2; x < w * 0.85; x += 0.34) for (const s of [-1, 1]) parts.push({ g: new THREE.SphereGeometry(0.035, 6, 4), m: M(x, y, s * 0.095), layer: L.IRON });
  }
  for (const s of [-1, 1]) {
    parts.push({ g: new THREE.TorusGeometry(0.11, 0.022, 6, 16), m: M(w * 0.78, 1.15, s * 0.11), layer: L.IRON });
    parts.push({ g: box(0.12, 0.2, 0.03, 0.008), m: M(w * 0.78, 1.28, s * 0.075), layer: L.IRON });
  }
  return mergeParts(parts);
}

// leaves: [{x, z, yaw, w, h, rise, span, open}] - each hinged at (x,z), spanning local +X when shut
function makeDoor(W, id, o) {
  const leaves = o.leaves.map((lf, i) => {
    const group = new THREE.Group();
    group.position.set(lf.x, lf.y ?? o.y ?? 0, lf.z);
    group.rotation.y = lf.yaw;
    W.scene.add(group);
    const mesh = movingMesh(W, doorLeafGeo(lf.w, lf.h, { rise: lf.rise, span: lf.span, seed: i, tone: o.tone }), group);
    const col = W.box(lf.x, (lf.y ?? o.y ?? 0) + lf.h / 2, lf.z, lf.w / 2, lf.h / 2, 0.13, lf.yaw, 'wood', { dynamic: true });
    return { group, mesh, col, lf };
  });
  const apply = (v) => {
    for (const lv of leaves) {
      const yaw = lv.lf.yaw + v * lv.lf.open;
      lv.group.rotation.y = yaw;
      lv.group.updateMatrixWorld(true);
      lv.col.c = Math.cos(yaw); lv.col.s = Math.sin(yaw);
      lv.col.x = lv.lf.x + Math.cos(yaw) * lv.lf.w / 2;
      lv.col.z = lv.lf.z - Math.sin(yaw) * lv.lf.w / 2;
    }
  };
  const first = o.leaves[0];
  const centre = o.center || V3(first.x + Math.cos(first.yaw) * first.w * (o.leaves.length > 1 ? 1 : 0.5), (first.y ?? o.y ?? 0) + 1.3, first.z - Math.sin(first.yaw) * first.w * (o.leaves.length > 1 ? 1 : 0.5));
  const mech = W.mech.add(id, { value: o.open ? 1 : 0, duration: o.duration ?? 1.9, apply, sound: o.sound || 'door', pos: centre });
  interactable(W, {
    id, pos: centre, radius: o.radius ?? 3.6, meshes: leaves.map((l) => l.mesh),
    enabled: () => (o.locked ? !o.locked() : true),
    prompt: () => (mech.target > 0.5 ? 'Close ' : 'Open ') + (o.label || 'the door'),
    use: () => mech.toggle(),
  });
  return mech;
}

// ---------------------------------------------------------------- props
const IRON = [0.55, 0.52, 0.5];

// ---------- fire ------------------------------------------------------------------
const torchGeo = () => lib('torch', () => mergeParts([
  { g: box(0.16, 0.42, 0.05, 0.015), m: M(0, -0.05, 0.025), layer: L.IRON },
  { g: tube([V3(0, -0.14, 0.04), V3(0, -0.2, 0.2), V3(0, 0.0, 0.31)], 0.022, 5), layer: L.IRON },
  { g: lathe([[0.035, 0], [0.05, 0.56]], 7), m: M(0, -0.3, 0.27, 0, 0.17), layer: L.WOOD },
  { g: lathe([[0.062, 0], [0.095, 0.03], [0.088, 0.2], [0.06, 0.23]], 8), m: M(0, 0.17, 0.355, 0, 0.17), layer: L.WOOD, tint: [0.16, 0.12, 0.1] },
  { g: new THREE.TorusGeometry(0.09, 0.016, 4, 10), m: M(0, 0.19, 0.358, 0, PI / 2 + 0.17), layer: L.IRON },
  { g: new THREE.TorusGeometry(0.075, 0.014, 4, 10), m: M(0, -0.02, 0.322, 0, PI / 2 + 0.17), layer: L.IRON },
]));
// f: on a wall face, +Z out, at hand height
function torch(W, f, o = {}) {
  W.inst('torch', torchGeo(), f.mat(0, 0, 0), { detail: 1, color: [1, 1, 1] });
  return W.light(Object.assign({
    kind: 'torch', pos: f.pt(0, 0.52, 0.42), shadowPos: f.pt(0, 0.62, 0.62), color: [1.0, 0.50, 0.17], intensity: 17, radius: 13, flame: 0.34, shadow: true,
  }, o));
}

const brazierGeo = () => lib('brazier', () => {
  const parts = [
    { g: lathe([[0, 0.9], [0.26, 0.92], [0.52, 1.12], [0.6, 1.34], [0.66, 1.36], [0.64, 1.42], [0.55, 1.38], [0.45, 1.18], [0, 1.06]], 12, { smooth: false }), layer: L.IRON },
    { g: new THREE.TorusGeometry(0.34, 0.025, 5, 16), m: M(0, 0.45, 0, 0, PI / 2), layer: L.IRON },
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + PI / 4;
    const pts = [V3(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55), V3(Math.cos(a) * 0.28, 0.45, Math.sin(a) * 0.28), V3(Math.cos(a) * 0.3, 0.96, Math.sin(a) * 0.3)];
    parts.push({ g: tube(pts, 0.04, 5), layer: L.IRON });
    parts.push({ g: new THREE.ConeGeometry(0.04, 0.2, 5), m: M(Math.cos(a) * 0.63, 1.5, Math.sin(a) * 0.63), layer: L.IRON });
  }
  return mergeParts(parts);
});
const coalGeo = () => lib('coals', () => {
  const rng = new RNG(5);
  const parts = [];
  for (let i = 0; i < 16; i++) {
    const a = rng.range(0, TAU), r = Math.sqrt(rng.next()) * 0.4;
    parts.push({ g: rubbleGeo(i % 4), m: M(Math.cos(a) * r, 1.2 + (0.4 - r) * 0.28, Math.sin(a) * r, rng.range(0, TAU), rng.next(), 0, rng.range(0.06, 0.13)), layer: L.ROCK });
  }
  return mergeParts(parts);
});
function brazier(W, x, y, z, o = {}) {
  const s = o.scale ?? 1;
  W.inst('brazier', brazierGeo(), M(x, y, z, o.yaw || 0, 0, 0, s), { detail: 1, color: [1, 1, 1], far: 420 });
  W.cyl(x, z, 0.55 * s, y, y + 1.4 * s, 'stone');
  const light = W.light(Object.assign({ kind: 'brazier', pos: V3(x, y + 2.0 * s, z), shadowPos: V3(x, y + 2.1 * s, z), color: [1.0, 0.45, 0.13], intensity: 34 * s, radius: 17 * s, flame: 1.0 * s, flameAt: V3(x, y + 1.38 * s, z), embers: true, shadow: true }, o));
  // glowing coals follow the light's state
  const coals = W.mesh(coalGeo().clone(), { material: W.coalMat(), matrix: M(x, y, z, 0, 0, 0, s), cast: false });
  light.coals = coals;
  return light;
}

// wax, wicks and little flames; one light stands in for the whole cluster
const candleGeo = () => lib('candle', () => mergeParts([
  { g: lathe([[0, 0], [1.0, 0], [1.08, 0.08], [0.92, 0.2], [0.9, 0.93], [1.06, 0.99], [0.7, 1.02], [0, 0.98]], 7, { smooth: false }), layer: L.BONE, tint: [1.15, 1.05, 0.86] },
  { g: lathe([[0.12, 0.98], [0.09, 1.14], [0, 1.15]], 4), layer: L.IRON, tint: [0.1, 0.08, 0.06] },
]));
function candleCluster(W, x, y, z, o = {}) {
  const { count = 14, radius = 0.5, rng = new RNG(Math.floor(Math.abs(x * 131 + z * 77 + y * 13)) + 1), lit = true, interior = -1, intensity = 5.5, lightRadius = 7.5, group = null, holder = true } = o;
  const flames = [];
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, TAU), r = Math.sqrt(rng.next()) * radius;
    const h = rng.range(0.1, 0.42), w = rng.range(0.026, 0.052);
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    W.inst('candle', candleGeo(), M(px, y, pz, rng.range(0, TAU), rng.jitter(0.04), rng.jitter(0.04), w, h, w), { detail: 2, cast: false, color: tintRand(rng, 1, 0.14), far: 130 });
    flames.push({ p: V3(px, y + h * 1.14 + 0.045, pz), size: rng.range(0.05, 0.075) });
  }
  if (holder) W.add(lathe([[0, -0.03], [radius * 1.12, -0.03], [radius * 1.15, 0.015], [0, 0.015]], 10), M(x, y, z), { layer: L.IRON, detail: 2 });
  const light = W.light({ kind: 'candle', pos: V3(x, y + 0.62, z), color: [1.0, 0.56, 0.21], intensity, radius: lightRadius, flicker: 0.13, lit, interior, group, flames, shadow: o.shadow || false, haze: 0.8 });
  return light;
}

// ---------- cloth ------------------------------------------------------------------
// banner hanging from its top edge (or flying from its left edge when side = true)
function banner(W, f, o = {}) {
  const { w = 1.8, h = 5, design = 0, amp = 0.3, side = false, rod = true, phase = (f.x * 1.7 + f.z * 0.9) % 6.28, detail = 0 } = o;
  const nx = side ? 22 : 12, ny = side ? 12 : 24;
  const g = new THREE.PlaneGeometry(w, h, nx, ny);
  g.translate(side ? w / 2 : 0, -h / 2, 0);
  const n = g.attributes.position.count;
  const cl = new Float32Array(n * 4), uv = g.attributes.uv;
  for (let i = 0; i < n; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const free = side ? u : 1 - v;
    cl[i * 4] = free; cl[i * 4 + 1] = phase; cl[i * 4 + 2] = amp; cl[i * 4 + 3] = design;
    if (side) uv.setXY(i, v, 1 - u);
  }
  W.add(g, f.m, { material: W.clothMat, extra: { aCloth: { size: 4, perVertex: cl } }, detail, group: 'cloth', tint: o.tint });
  if (rod && !side) {
    W.add(tube([V3(-w / 2 - 0.25, 0.03, 0), V3(w / 2 + 0.25, 0.03, 0)], 0.05, 6), f.m, { layer: L.IRON, detail: 1 });
    for (const s of [-1, 1]) W.add(new THREE.SphereGeometry(0.09, 8, 6), f.mat(s * (w / 2 + 0.28), 0.03, 0), { layer: L.GOLD, detail: 2 });
  }
}
function bannerPole(W, x, y, z, o = {}) {
  const h = o.h ?? 7, yaw = o.yaw ?? 0;
  const lean = o.lean ?? 0;
  const m = M(x, y, z, yaw, 0, lean);
  W.add(lathe([[0.1, 0], [0.07, h], [0.0, h + 0.05]], 8), m, { layer: L.WOOD, tint: [0.6, 0.5, 0.42] });
  W.add(lathe([[0.001, 0], [0.14, 0.14], [0.05, 0.3], [0.001, 0.75]], 8), sub(m, 0, h, 0), { layer: L.IRON, detail: 1 });
  const top = V3(0, h - 0.15, 0).applyMatrix4(m);
  banner(W, new Frame(top.x, top.y, top.z, yaw), { w: o.w ?? 1.5, h: o.bh ?? 3.6, design: o.design ?? 0, side: true, rod: false, amp: o.amp ?? 0.55, detail: 0 });
  if (o.collide !== false) W.cyl(x, z, 0.14, y, y + h, 'wood');
}

// ---------- things that swing in the wind ---------------------------------------------
class Swinger {
  constructor(pivot, group, o = {}) { this.pivot = pivot; this.group = group; this.amp = o.amp ?? 0.12; this.speed = o.speed ?? 1.5; this.phase = o.phase ?? 0; this.light = o.light || null; this.offset = o.offset || V3(0, -1, 0); this.axisYaw = o.yaw || 0; }
  update(t, wind) {
    const s = this.amp * (0.35 + wind * 0.65);
    const a = (Math.sin(t * this.speed + this.phase) * 0.8 + Math.sin(t * this.speed * 2.17 + this.phase * 3.1) * 0.25) * s;
    const b = Math.sin(t * this.speed * 0.73 + this.phase * 1.9) * s * 0.6;
    this.group.rotation.set(b, this.axisYaw, a, 'YXZ');
    this.group.updateMatrixWorld(true);
    if (this.light) {
      this.light.pos.copy(this.offset).applyMatrix4(this.group.matrixWorld);
    }
  }
}
const lanternGeo = () => lib('lantern', () => {
  const parts = [
    { g: lathe([[0, -0.02], [0.24, -0.02], [0.2, 0.05], [0.05, 0.2], [0, 0.22]], 6, { smooth: false }), m: M(0, -0.62, 0), layer: L.IRON },
    { g: lathe([[0, 0], [0.17, 0], [0.2, 0.06], [0, 0.07]], 6, { smooth: false }), m: M(0, -1.08, 0), layer: L.IRON },
    { g: new THREE.TorusGeometry(0.055, 0.012, 4, 10), m: M(0, -0.36, 0), layer: L.IRON },
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    parts.push({ g: box(0.022, 0.46, 0.022, 0.004), m: M(Math.cos(a) * 0.17, -0.82, Math.sin(a) * 0.17), layer: L.IRON });
  }
  for (const m of chainMatrices(V3(0, 0, 0), V3(0, -0.36, 0), 0.085)) parts.push({ g: linkGeo(), m, layer: L.IRON, keepMat: true });
  return mergeParts(parts);
});
function swingingLantern(W, pivot, o = {}) {
  const group = new THREE.Group();
  group.position.copy(pivot);
  W.scene.add(group);
  W.mesh(lanternGeo().clone(), { parent: group, noPointShadow: true });
  W.mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.36, 6, 1, true), { parent: group, material: W.lampGlass, cast: false }).position.y = -0.84;
  const light = W.light(Object.assign({ kind: 'lantern', pos: pivot.clone().add(V3(0, -0.84, 0)), color: [1.0, 0.55, 0.2], intensity: 15, radius: 12, flicker: 0.1, flame: 0.1, shadow: false }, o));
  light.shadowPos = light.pos;
  const sw = new Swinger(pivot, group, { amp: o.amp ?? 0.16, speed: o.speed ?? 1.7, phase: pivot.x * 3.1 + pivot.z, light, offset: V3(0, -0.84, 0) });
  W.swingers.push(sw);
  return light;
}
function lanternPost(W, x, y, z, yaw, o = {}) {
  const f = new Frame(x, y, z, yaw);
  const parts = [
    { g: lathe([[0.2, 0], [0.12, 0.25], [0.065, 0.35], [0.055, 3.6], [0.085, 3.66], [0.04, 3.74]], 7, { smooth: false }), layer: L.IRON },
    { g: tube([V3(0, 3.35, 0), V3(0, 3.78, 0.14), V3(0, 3.86, 0.46), V3(0, 3.7, 0.7), V3(0, 3.55, 0.72)], 0.035, 5), layer: L.IRON },
    { g: tube([V3(0, 2.9, 0), V3(0, 3.35, 0.3), V3(0, 3.82, 0.42)], 0.02, 4), layer: L.IRON },
    { g: new THREE.TorusGeometry(0.16, 0.016, 4, 14, PI * 1.6), m: M(0, 3.32, 0.18, PI / 2), layer: L.IRON },
  ];
  W.add(mergeParts(parts), f.m, { keepMat: true, detail: 1 });
  W.cyl(x, z, 0.16, y, y + 3.6, 'stone');
  return swingingLantern(W, f.pt(0, 3.54, 0.72), o);
}
function swingingChain(W, a, length, o = {}) {
  const group = new THREE.Group();
  group.position.copy(a);
  W.scene.add(group);
  const parts = chainMatrices(V3(0, 0, 0), V3(0, -length, 0), o.size ?? 0.22).map((m) => ({ g: linkGeo(), m, layer: L.IRON, keepMat: true }));
  if (o.hook) parts.push({ g: tube([V3(0, -length, 0), V3(0.02, -length - 0.2, 0), V3(0.16, -length - 0.28, 0), V3(0.2, -length - 0.14, 0)], 0.035, 5), layer: L.IRON });
  W.mesh(mergeParts(parts), { parent: group, noPointShadow: true, maxCascade: 1 });
  W.swingers.push(new Swinger(a, group, { amp: o.amp ?? 0.07, speed: o.speed ?? 1.15, phase: a.x + a.z * 2.3 }));
}

// ---------- arms and the fallen ------------------------------------------------------
const spearGeo = () => lib('spear', () => mergeParts([
  { g: lathe([[0.028, 0], [0.024, 2.3]], 6), layer: L.WOOD },
  { g: lathe([[0.034, 0], [0.04, 0.12], [0.075, 0.2], [0.001, 0.52]], 4, { smooth: false }), m: M(0, 2.28, 0, 0, 0, 0, 1, 1, 0.3), layer: L.IRON },
]));
const swordGeo = () => lib('sword', () => mergeParts([
  { g: extrudeXY([[-0.045, 0], [0.045, 0], [0.036, 0.82], [0, 0.98], [-0.036, 0.82]], 0.016, 0.005), layer: L.IRON },
  { g: box(0.3, 0.04, 0.05, 0.012), m: M(0, -0.015, 0), layer: L.IRON },
  { g: lathe([[0.022, 0], [0.019, 0.2]], 6), m: M(0, -0.23, 0), layer: L.WOOD, tint: [0.35, 0.25, 0.2] },
  { g: new THREE.SphereGeometry(0.038, 8, 6), m: M(0, -0.26, 0), layer: L.IRON },
]));
const roundShieldGeo = () => lib('rshield', () => mergeParts([
  { g: lathe([[0, 0.05], [0.2, 0.045], [0.46, 0.0], [0.46, -0.025], [0.2, 0.015], [0, 0.02]], 16), layer: L.WOOD, tint: [0.65, 0.42, 0.32] },
  { g: new THREE.TorusGeometry(0.455, 0.025, 5, 24), m: M(0, -0.008, 0, 0, PI / 2), layer: L.IRON },
  { g: new THREE.SphereGeometry(0.11, 10, 6, 0, TAU, 0, PI / 2), m: M(0, 0.04, 0, 0, 0, 0, 1, 0.8, 1), layer: L.IRON },
  { g: box(0.9, 0.012, 0.05, 0.004), m: M(0, 0.047, 0), layer: L.IRON },
]));
const heaterShieldGeo = () => lib('hshield', () => mergeParts([
  { g: extrudeXY([[-0.34, 0.42], [0.34, 0.42], [0.33, 0.05], [0.22, -0.25], [0, -0.48], [-0.22, -0.25], [-0.33, 0.05]], 0.05, 0.016), m: M(0, 0, 0, 0, -PI / 2), layer: L.WOOD, tint: [0.42, 0.14, 0.1] },
  { g: box(0.05, 0.04, 0.8, 0.012), m: M(0, 0.03, 0.02), layer: L.IRON },
  { g: box(0.6, 0.04, 0.05, 0.012), m: M(0, 0.03, -0.12), layer: L.IRON },
]));
const arrowGeo = () => lib('arrow', () => {
  const parts = [
    { g: lathe([[0.008, 0], [0.008, 0.76]], 4), layer: L.WOOD, tint: [0.9, 0.75, 0.55] },
    { g: new THREE.ConeGeometry(0.022, 0.08, 4), m: M(0, -0.03, 0, 0, PI), layer: L.IRON },
  ];
  for (let i = 0; i < 3; i++) parts.push({ g: box(0.004, 0.13, 0.034, 0.001), m: sub(M(0, 0, 0, (i * TAU) / 3), 0, 0.68, 0.02), layer: L.PLASTER, tint: [0.34, 0.3, 0.27] });
  return mergeParts(parts);
});
const helmetGeo = () => lib('helmet', () => mergeParts([
  { g: lathe([[0.165, 0], [0.175, 0.03], [0.15, 0.05], [0.145, 0.14], [0.11, 0.21], [0.05, 0.245], [0.001, 0.25]], 12), layer: L.IRON },
  { g: box(0.035, 0.17, 0.05, 0.01), m: M(0, 0.04, 0.148), layer: L.IRON },
  { g: box(0.02, 0.07, 0.27, 0.008), m: M(0, 0.25, 0), layer: L.IRON },
]));

// skeletons are assembled from tubes plus the sculpted skull
function skeletonGeo(pose, armoured) {
  return lib(`skel${pose}${armoured}`, () => {
    const parts = [];
    const bone = (a, b, r = 0.022) => {
      parts.push({ g: tube([V3(...a), V3().lerpVectors(V3(...a), V3(...b), 0.5), V3(...b)], [r * 1.35, r * 0.85, r * 1.35], 5), layer: L.BONE });
    };
    // joints for: 0 sprawled on the back, 1 face down reaching, 2 sitting slumped
    const J = [
      { head: [0.06, 0.07, -0.86], neck: [0, 0.08, -0.74], chest: [0, 0.1, -0.52], hip: [0.02, 0.08, -0.06], ls: [-0.2, 0.08, -0.66], rs: [0.2, 0.08, -0.66], le: [-0.48, 0.05, -0.5], re: [0.4, 0.05, -0.92], lh: [-0.66, 0.04, -0.24], rh: [0.55, 0.04, -1.14], lk: [-0.2, 0.2, 0.34], rk: [0.28, 0.06, 0.38], lf: [-0.16, 0.04, 0.78], rf: [0.52, 0.04, 0.74] },
      { head: [-0.08, 0.06, -0.82], neck: [0, 0.08, -0.72], chest: [0.02, 0.11, -0.5], hip: [0, 0.09, -0.04], ls: [-0.2, 0.08, -0.64], rs: [0.21, 0.08, -0.62], le: [-0.34, 0.05, -0.96], re: [0.44, 0.05, -0.4], lh: [-0.24, 0.03, -1.26], rh: [0.3, 0.03, -0.16], lk: [-0.15, 0.05, 0.4], rk: [0.3, 0.12, 0.28], lf: [-0.2, 0.04, 0.84], rf: [0.2, 0.05, 0.68] },
      { head: [0.07, 0.86, 0.16], neck: [0.02, 0.8, 0.09], chest: [0, 0.57, 0.06], hip: [0, 0.14, 0.14], ls: [-0.2, 0.73, 0.08], rs: [0.2, 0.71, 0.08], le: [-0.32, 0.42, 0.14], re: [0.33, 0.4, 0.2], lh: [-0.36, 0.08, 0.34], rh: [0.12, 0.2, 0.46], lk: [-0.24, 0.3, 0.52], rk: [0.2, 0.1, 0.6], lf: [-0.28, 0.04, 0.86], rf: [0.34, 0.04, 1.0] },
    ][pose];
    parts.push({ g: statueGeo('skulllo'), m: M(J.head[0], Math.max(J.head[1] - 0.06, 0), J.head[2], pose === 2 ? 0.5 : 2.4, pose === 2 ? 0.45 : -1.2, 0.3), layer: L.BONE });
    const spine = [V3(...J.neck), V3(...J.chest), V3().lerpVectors(V3(...J.chest), V3(...J.hip), 0.55), V3(...J.hip)];
    parts.push({ g: tube(spine, 0.026, 5, { rough: 0.35 }), layer: L.BONE });
    const axis = V3().subVectors(V3(...J.hip), V3(...J.neck)).normalize();
    const front = pose === 2 ? V3(0, 0, 1) : V3(0, 1, 0);
    const side = V3().crossVectors(axis, front).normalize();
    for (let i = 0; i < 6; i++) {
      const c = V3(...J.neck).lerp(V3(...J.chest), 0.25 + i * 0.22);
      const w = 0.1 + Math.sin((i / 6) * PI) * 0.065;
      for (const s of [-1, 1]) {
        const pts = [c.clone(), c.clone().addScaledVector(side, s * w).addScaledVector(front, 0.01), c.clone().addScaledVector(side, s * w * 0.82).addScaledVector(front, 0.085).addScaledVector(axis, 0.03), c.clone().addScaledVector(side, s * 0.025).addScaledVector(front, 0.1).addScaledVector(axis, 0.05)];
        parts.push({ g: tube(pts, 0.011, 4), layer: L.BONE });
      }
    }
    parts.push({ g: rockGeo(7, 1, 0.2, 0.6), m: M(J.hip[0], J.hip[1], J.hip[2], 0, 0, 0, 0.14, 0.1, 0.1), layer: L.BONE });
    for (const [a, b, c] of [['ls', 'le', 'lh'], ['rs', 're', 'rh']]) { bone(J.neck, J[a], 0.016); bone(J[a], J[b]); bone(J[b], J[c], 0.017); parts.push({ g: rockGeo(3, 0, 0.3, 0.5), m: M(...J[c], 0, 0, 0, 0.045), layer: L.BONE }); }
    for (const [a, b] of [['lk', 'lf'], ['rk', 'rf']]) { bone(J.hip, J[a], 0.028); bone(J[a], J[b], 0.022); parts.push({ g: box(0.08, 0.04, 0.2, 0.015), m: M(J[b][0], J[b][1], J[b][2] + 0.07, 0.2), layer: L.BONE }); }
    if (armoured) {
      const c = V3().lerpVectors(V3(...J.neck), V3(...J.hip), 0.32);
      const q = new THREE.Quaternion().setFromUnitVectors(UP, axis);
      parts.push({ g: lathe([[0.17, -0.24], [0.22, -0.08], [0.215, 0.1], [0.15, 0.2]], 12, { arc: PI * 1.55, start: PI * 0.72 }), m: new THREE.Matrix4().compose(c, q, V3(1, 1, 0.72)), layer: L.IRON });
      parts.push({ g: helmetGeo(), m: M(J.head[0] + 0.02, J.head[1] - 0.02, J.head[2], 0.8, pose === 2 ? 0.2 : -1.3, 0.2, 0.92), layer: L.IRON, keepMat: true });
      for (const k of ['ls', 'rs']) parts.push({ g: new THREE.SphereGeometry(0.1, 8, 5, 0, TAU, 0, PI * 0.55), m: M(...J[k]), layer: L.IRON });
      for (const [a, b] of [['lk', 'lf'], ['rk', 'rf']]) parts.push({ g: tube([V3().lerpVectors(V3(...J[a]), V3(...J[b]), 0.15), V3().lerpVectors(V3(...J[a]), V3(...J[b]), 0.85)], [0.07, 0.048], 7), layer: L.IRON });
    }
    return mergeParts(parts);
  });
}
function skeleton(W, x, y, z, yaw, pose = 0, armoured = true, o = {}) {
  W.inst(`skel${pose}${armoured}`, skeletonGeo(pose, armoured), M(x, y, z, yaw, 0, 0, o.scale ?? 1.05), { detail: 2, color: [1, 1, 1], far: 140 });
}

function weaponsScatter(W, cx, y, cz, rx, rz, o = {}) {
  const rng = o.rng || new RNG(Math.floor(Math.abs(cx * 7 + cz * 3)) + 11);
  const pt = () => [cx + rng.jitter(rx), cz + rng.jitter(rz)];
  for (let i = 0; i < (o.spears ?? 8); i++) {
    const [x, z] = pt();
    if (rng.chance(0.55)) W.inst('spear', spearGeo(), M(x, y - rng.range(0.15, 0.45), z, rng.range(0, TAU), rng.jitter(0.45), rng.jitter(0.45)), { detail: 1, color: [1, 1, 1] });
    else W.inst('spear', spearGeo(), M(x, y + 0.04, z, rng.range(0, TAU), PI / 2 + rng.jitter(0.03), 0), { detail: 2, color: [1, 1, 1] });
  }
  for (let i = 0; i < (o.shields ?? 7); i++) {
    const [x, z] = pt();
    const round = rng.chance(0.55);
    const lean = rng.chance(0.2);
    W.inst(round ? 'rshield' : 'hshield', round ? roundShieldGeo() : heaterShieldGeo(), M(x, y + (lean ? 0.38 : 0.05), z, rng.range(0, TAU), lean ? rng.range(0.9, 1.35) : rng.jitter(0.12), rng.jitter(0.1)), { detail: 2, color: tintRand(rng, 1, 0.3), far: 150 });
  }
  for (let i = 0; i < (o.swords ?? 4); i++) {
    const [x, z] = pt();
    if (rng.chance(0.4)) W.inst('sword', swordGeo(), M(x, y + 0.72, z, rng.range(0, TAU), PI + rng.jitter(0.25), rng.jitter(0.25)), { detail: 2, color: [1, 1, 1] });
    else W.inst('sword', swordGeo(), M(x, y + 0.03, z, rng.range(0, TAU), PI / 2, 0), { detail: 3, color: [1, 1, 1] });
  }
  for (let i = 0; i < (o.arrows ?? 30); i++) {
    const [x, z] = pt();
    W.inst('arrow', arrowGeo(), M(x, y + 0.02, z, o.arrowYaw ?? rng.range(0, TAU), -rng.range(0.2, 0.85), rng.jitter(0.2), 1.0), { detail: 2, cast: false, color: [1, 1, 1], far: 80 });
  }
  for (let i = 0; i < (o.helmets ?? 3); i++) {
    const [x, z] = pt();
    W.inst('helmet', helmetGeo(), M(x, y + 0.1, z, rng.range(0, TAU), rng.jitter(1.6), rng.jitter(1.6)), { detail: 2, color: [1, 1, 1] });
  }
}

// ---------- carts, barrels, market -----------------------------------------------------
const wheelGeo = () => lib('wheel', () => {
  const parts = [
    { g: new THREE.TorusGeometry(0.72, 0.07, 6, 28), layer: L.WOOD },
    { g: new THREE.TorusGeometry(0.79, 0.025, 4, 28), layer: L.IRON },
    { g: lathe([[0.1, -0.16], [0.15, -0.1], [0.15, 0.1], [0.1, 0.16], [0, 0.17]], 10), m: M(0, 0, 0, 0, PI / 2), layer: L.WOOD },
  ];
  for (let i = 0; i < 10; i++) parts.push({ g: box(0.075, 0.64, 0.06, 0.015), m: sub(M(0, 0, 0, 0, 0, (i / 10) * TAU), 0, 0.38, 0), layer: L.WOOD });
  return mergeParts(parts);
});
function wheel(W, m, o = {}) { W.inst('wheel', wheelGeo(), m, { detail: o.detail ?? 1, color: o.color || [0.8, 0.72, 0.62] }); }
function cart(W, x, y, z, yaw, o = {}) {
  const rng = new RNG(Math.floor(Math.abs(x * 19 + z * 23)) + 3);
  const f = new Frame(x, y, z, yaw);
  const tipped = o.tipped ? 1 : 0;
  const base = f.mat(0, tipped ? 0.75 : 0, 0, 0, 0, tipped ? 1.38 : 0);
  const add = (g, mm, layer = L.WOOD, tint) => W.add(g, new THREE.Matrix4().multiplyMatrices(base, mm), { layer, tint: tint || tintRand(rng, 0.8, 0.2), detail: 1 });
  for (let i = 0; i < 6; i++) add(box(0.23, 0.07, 2.5, 0.02), M(-0.62 + i * 0.25, 0.86, 0, rng.jitter(0.02)));
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) if (!(o.broken && rng.chance(0.3))) add(box(0.06, 0.2, 2.5, 0.015), M(s * 0.76, 1.05 + k * 0.24, 0, 0, 0, s * 0.06));
    for (const zz of [-1.1, 0, 1.1]) add(box(0.09, 0.62, 0.09, 0.02), M(s * 0.78, 1.14, zz));
    add(box(0.09, 0.09, 2.1, 0.02), M(s * 0.36, 0.76, 1.9, s * -0.07, 0.17));
  }
  add(box(1.9, 0.12, 0.12, 0.03), M(0, 0.74, -0.15), L.IRON);
  for (const s of [-1, 1]) {
    if (o.broken && s > 0) wheel(W, f.mat(1.7, 0.09, 0.6, 0.3, PI / 2, 0));
    else wheel(W, new THREE.Matrix4().multiplyMatrices(base, M(s * 0.92, 0.74, -0.15, PI / 2)));
  }
  if (o.load) for (let i = 0; i < 4; i++) barrel(W, f.wx(rng.jitter(0.35), -0.8 + i * 0.55), y + 0.9, f.wz(rng.jitter(0.35), -0.8 + i * 0.55), { collide: false, scale: 0.72, tip: rng.chance(0.3) });
  if (o.collide !== false) W.fbox(f, 0, 0.75, 0, tipped ? 0.55 : 0.95, 0.75, 1.35, 'wood');
}
const barrelGeo = () => lib('barrel', () => {
  const parts = [{ g: lathe([[0, 0], [0.36, 0], [0.43, 0.2], [0.47, 0.52], [0.43, 0.84], [0.36, 1.04], [0.32, 1.04], [0.32, 0.99], [0, 0.99]], 14, { smooth: true }), layer: L.WOOD }];
  for (const [yy, r] of [[0.1, 0.405], [0.3, 0.458], [0.74, 0.458], [0.94, 0.405]]) parts.push({ g: lathe([[r - 0.012, -0.03], [r + 0.012, -0.025], [r + 0.012, 0.025], [r - 0.012, 0.03]], 14), m: M(0, yy, 0), layer: L.IRON });
  return mergeParts(parts);
});
function barrel(W, x, y, z, o = {}) {
  const rng = new RNG(Math.floor(Math.abs(x * 43 + z * 29)) + 5);
  const s = (o.scale ?? 1) * rng.range(0.9, 1.08);
  const m = o.tip ? M(x, y + 0.42 * s, z, rng.range(0, TAU), PI / 2, 0, s) : M(x, y, z, rng.range(0, TAU), 0, 0, s);
  W.inst('barrel', barrelGeo(), m, { detail: 1, color: tintRand(rng, 0.9, 0.2) });
  if (o.collide !== false) W.cyl(x, z, 0.45 * s, y, y + (o.tip ? 0.85 : 1.05) * s, 'wood');
}
const crateGeo = () => lib('crate', () => {
  const parts = [{ g: box(0.82, 0.82, 0.82, 0.02), layer: L.WOOD, tint: [0.85, 0.8, 0.74] }];
  for (let ax = 0; ax < 3; ax++) for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const p = [0, 0, 0]; p[(ax + 1) % 3] = a * 0.39; p[(ax + 2) % 3] = b * 0.39;
    const d = [0.1, 0.1, 0.1]; d[ax] = 0.88;
    parts.push({ g: box(d[0], d[1], d[2], 0.018), m: M(...p), layer: L.WOOD, tint: [0.6, 0.52, 0.45] });
  }
  return mergeParts(parts);
});
function crate(W, x, y, z, o = {}) {
  const rng = new RNG(Math.floor(Math.abs(x * 47 + z * 31 + y * 11)) + 7);
  const s = (o.scale ?? 1) * rng.range(0.85, 1.1);
  W.inst('crate', crateGeo(), M(x, y + 0.42 * s, z, o.yaw ?? rng.range(0, TAU), o.rx || 0, o.rz || 0, s), { detail: 1, color: tintRand(rng, 0.95, 0.18) });
  if (o.collide !== false) W.cyl(x, z, 0.46 * s, y, y + 0.86 * s, 'wood');
}
const sackGeo = () => lib('sack', () => mergeParts([
  { g: lathe([[0, 0], [0.3, 0.02], [0.36, 0.2], [0.28, 0.46], [0.1, 0.6], [0.14, 0.68], [0, 0.66]], 9), layer: L.PLASTER, tint: [0.42, 0.32, 0.2] },
]));

function marketStall(W, x, y, z, yaw, o = {}) {
  const rng = new RNG(Math.floor(Math.abs(x * 3 + z * 41)) + 13);
  const f = new Frame(x, y, z, yaw);
  const broken = o.broken ?? rng.chance(0.55);
  for (const [px, pz, h] of [[-1.4, -0.9, 2.5], [1.4, -0.9, 2.5], [-1.4, 0.9, 2.1], [1.4, 0.9, 2.1]]) {
    const fallen = broken && rng.chance(0.28);
    if (fallen) W.add(box(0.13, h, 0.13, 0.03), f.mat(px + 0.8, 0.1, pz + 0.4, rng.range(0, 3), 0, PI / 2 - 0.05), { layer: L.WOOD, detail: 1 });
    else { W.add(box(0.13, h, 0.13, 0.03), f.mat(px, h / 2, pz, 0, rng.jitter(0.07), rng.jitter(0.07)), { layer: L.WOOD, detail: 1 }); W.cyl(f.wx(px, pz), f.wz(px, pz), 0.1, y, y + h, 'wood'); }
  }
  for (const [pz, h] of [[-0.9, 2.5], [0.9, 2.1]]) W.add(box(3.0, 0.1, 0.1, 0.025), f.mat(0, h, pz, 0, 0, broken ? rng.jitter(0.12) : 0), { layer: L.WOOD, detail: 1 });
  // sagging torn canvas
  const g = new THREE.PlaneGeometry(3.1, 2.15, 14, 10);
  const pos = g.attributes.position, uv = g.attributes.uv;
  const cl = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const sag = Math.sin(u * PI) * Math.sin(v * PI) * 0.22 + (broken && u > 0.6 ? (u - 0.6) * v * 1.6 : 0);
    pos.setXYZ(i, (u - 0.5) * 3.1, lerp(2.17, 2.56, v) - sag, lerp(1.05, -1.05, v));
    cl[i * 4] = Math.max(0, 0.7 - v) * 0.7; cl[i * 4 + 1] = x; cl[i * 4 + 2] = 0.12; cl[i * 4 + 3] = 4 + (Math.floor(Math.abs(x)) % 4);
    uv.setXY(i, u, 0.25 + v * 0.75);
  }
  g.computeVertexNormals();
  W.add(g, f.m, { material: W.clothMat, extra: { aCloth: { size: 4, perVertex: cl } }, detail: 1, group: 'cloth', tint: [1.3, 1.1, 0.9] });
  const tilt = broken && rng.chance(0.5) ? 0.35 : 0;
  W.add(box(2.7, 0.1, 1.2, 0.025), f.mat(0, 0.92 - tilt * 0.6, 0.35, 0, 0, tilt), { layer: L.WOOD, detail: 1 });
  for (const px of [-1.1, 1.1]) W.add(box(0.12, 0.88, 0.9, 0.03), f.mat(px, 0.44, 0.35), { layer: L.WOOD, detail: 1 });
  W.fbox(f, 0, 0.48, 0.35, 1.35, 0.48, 0.6, 'wood');
  for (let i = 0; i < 9; i++) {
    const px = rng.jitter(1.1), pz = rng.jitter(0.4) + 0.35;
    if (rng.chance(0.5)) W.inst('sack', sackGeo(), f.mat(px * 1.4, 0, pz + 0.9, rng.range(0, 3), 0, rng.jitter(0.3), rng.range(0.6, 1.0)), { detail: 2, color: tintRand(rng, 1, 0.2) });
    else W.add(lathe([[0, 0], [0.09, 0.0], [0.13, 0.12], [0.07, 0.24], [0.05, 0.3], [0.07, 0.32], [0, 0.31]], 9), f.mat(px, 0.97 - tilt * 0.6 + px * Math.tan(tilt), pz, 0, rng.chance(0.3) ? PI / 2 : 0, 0), { layer: L.PLASTER, tint: [0.42, 0.22, 0.13], detail: 2 });
  }
}

// ---------- growth --------------------------------------------------------------------
const leafQuad = () => lib('leafquad', () => { const g = new THREE.PlaneGeometry(1, 1, 1, 2); return g; });
// ivy creeping up a wall: f at the wall face, +Z out
function ivy(W, f, o = {}) {
  const { w = 4, h = 6, vines = 6, leaves = 110, rng = new RNG(Math.floor(Math.abs(f.x * 23 + f.z * 57 + f.y)) + 21), z = 0.04 } = o;
  for (let v = 0; v < vines; v++) {
    let x = rng.jitter(w * 0.45), y = 0, dir = PI / 2 + rng.jitter(0.6);
    const reach = rng.range(0.45, 1.0) * h;
    const pts = [V3(x, y, z)];
    while (y < reach && pts.length < 26) {
      dir += rng.jitter(0.7);
      dir = lerp(dir, PI / 2, 0.28);
      x = clamp(x + Math.cos(dir) * 0.42, -w / 2, w / 2); y += Math.sin(dir) * 0.42;
      pts.push(V3(x, y, z + rng.jitter(0.02)));
    }
    W.add(tube(pts, (t) => 0.05 * (1 - t) + 0.008, 4, { caps: false }), f.m, { layer: L.BARK, tint: [0.8, 0.7, 0.55], detail: 2, cast: false });
    const per = Math.round((leaves / vines) * (reach / h + 0.3));
    for (let i = 0; i < per; i++) {
      const t = Math.pow(rng.next(), 0.85) * (pts.length - 1);
      const k = Math.floor(t), p = V3().lerpVectors(pts[k], pts[Math.min(k + 1, pts.length - 1)], t - k);
      const spread = 0.12 + (1 - t / pts.length) * 0.35;
      const s = rng.range(0.13, 0.29);
      const dead = fbm3(p.x * 0.7, p.y * 0.7, f.x, 2) > 0.12;
      W.inst('ivyleaf', leafQuad(), f.mat(p.x + rng.jitter(spread), Math.max(0.05, p.y + rng.jitter(spread)), z + rng.range(0.02, 0.13), rng.jitter(0.7), rng.jitter(0.6), rng.jitter(1.5), s), { material: W.ivyMat, detail: 2, cast: false, far: 120, color: dead ? [rng.range(0.13, 0.22), rng.range(0.06, 0.09), 0.02] : [rng.range(0.028, 0.05), rng.range(0.058, 0.095), rng.range(0.018, 0.028)] });
    }
  }
}
function grassTufts(W, x, y, z, rx, rz, count, o = {}) {
  const rng = o.rng || new RNG(Math.floor(Math.abs(x * 13 + z * 61)) + 31);
  for (let i = 0; i < count; i++) {
    const px = x + rng.jitter(rx), pz = z + rng.jitter(rz);
    const s = rng.range(0.25, 0.6) * (o.scale ?? 1);
    const col = rng.chance(0.6) ? [rng.range(0.17, 0.27), rng.range(0.125, 0.18), rng.range(0.035, 0.06)] : [0.06, 0.085, 0.028];
    for (let k = 0; k < 2; k++) W.inst('tuft', lib('tuftquad', () => { const g = new THREE.PlaneGeometry(1, 1, 1, 2); g.translate(0, 0.5, 0); return g; }), M(px, y - 0.02, pz, rng.range(0, TAU) + k * 1.57, rng.jitter(0.2), 0, s, s * rng.range(0.7, 1.2), s), { material: W.grassMat, detail: 3, cast: false, color: col, far: 75 });
  }
}
function groundLeaves(W, x, y, z, rx, rz, count, o = {}) {
  const rng = new RNG(Math.floor(Math.abs(x * 71 + z * 17)) + 41);
  for (let i = 0; i < count; i++) {
    const px = x + rng.jitter(rx), pz = z + rng.jitter(rz), s = rng.range(0.1, 0.22);
    W.inst('deadleaf', leafQuad(), M(px, y + 0.015 + rng.next() * 0.02, pz, rng.range(0, TAU), -PI / 2 + rng.jitter(0.25), rng.jitter(0.25), s), { material: W.ivyMat, detail: 3, cast: false, far: 55, color: [rng.range(0.13, 0.27), rng.range(0.062, 0.11), rng.range(0.012, 0.035)] });
  }
}

// gnarled leafless tree; 'stone' makes it the petrified one
function deadTreeGeo(seed, stone = false) {
  return lib(`tree${seed}${stone}`, () => {
    const rng = new RNG(seed * 977 + 3);
    const parts = [];
    const layer = stone ? L.STATUE : L.BARK;
    const tint = stone ? [1.15, 1.12, 1.05] : [1, 1, 1];
    const grow = (p, dir, len, r, depth) => {
      const pts = [p.clone()];
      const radii = [r];
      const d = dir.clone();
      const segs = 4;
      const q = p.clone();
      for (let i = 1; i <= segs; i++) {
        d.x += rng.jitter(0.42); d.z += rng.jitter(0.42); d.y += rng.jitter(0.25) + (depth < 2 ? 0.12 : -0.02);
        d.normalize();
        q.addScaledVector(d, len / segs);
        pts.push(q.clone()); radii.push(r * (1 - (i / segs) * 0.42));
      }
      parts.push({ g: tube(pts, radii, depth === 0 ? 11 : depth === 1 ? 7 : 4, { rough: depth < 2 ? 0.22 : 0.1, seed: seed + depth, caps: depth > 1 }), layer, tint });
      if (depth >= 4 || r < 0.015) return;
      const kids = depth === 0 ? 4 : rng.int(2, 3);
      for (let k = 0; k < kids; k++) {
        const at = depth === 0 ? rng.int(2, 4) : k === 0 ? 4 : rng.int(1, 4);
        const nd = d.clone();
        const a = (k / kids) * TAU + rng.jitter(0.8);
        nd.x += Math.cos(a) * 0.95; nd.z += Math.sin(a) * 0.95; nd.y += rng.range(-0.25, 0.7);
        grow(pts[at], nd.normalize(), len * rng.range(0.62, 0.82), radii[at] * rng.range(0.55, 0.72), depth + 1);
      }
    };
    grow(V3(0, 0, 0), V3(rng.jitter(0.2), 1, rng.jitter(0.2)).normalize(), 3.2, 0.42, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + rng.jitter(0.4);
      parts.push({ g: tube([V3(0, 0.55, 0), V3(Math.cos(a) * 0.5, 0.18, Math.sin(a) * 0.5), V3(Math.cos(a) * 1.05, 0.02, Math.sin(a) * 1.05), V3(Math.cos(a) * 1.5, -0.2, Math.sin(a) * 1.5)], [0.24, 0.17, 0.09, 0.03], 6, { rough: 0.2, seed: i }), layer, tint });
    }
    return mergeParts(parts);
  });
}
function deadTree(W, x, y, z, o = {}) {
  const rng = new RNG(Math.floor(Math.abs(x * 5 + z * 9)) + 1);
  const v = o.variant ?? rng.int(1, 4);
  const s = o.scale ?? rng.range(0.85, 1.25);
  W.inst(`tree${v}${o.stone || false}`, deadTreeGeo(v, o.stone || false), M(x, y - 0.08, z, o.yaw ?? rng.range(0, TAU), rng.jitter(0.05), rng.jitter(0.05), s), { detail: 1, color: [1, 1, 1], far: 420 });
  W.cyl(x, z, 0.42 * s, y, y + 4 * s, 'wood');
}

// ---------- graves ------------------------------------------------------------------
function headstoneGeo(kind) {
  return lib('grave' + kind, () => {
    const parts = [];
    const add = (g, m, layer = L.STATUE) => parts.push({ g, m, layer });
    if (kind === 0) { const pts = [[-0.34, 0], [0.34, 0], [0.34, 0.8]]; for (let i = 1; i < 8; i++) { const a = (i / 8) * PI; pts.push([Math.cos(a) * 0.34, 0.8 + Math.sin(a) * 0.26]); } pts.push([-0.34, 0.8]); add(extrudeXY(pts, 0.14, 0.025)); }
    else if (kind === 1) { add(extrudeXY([[-0.09, 0], [0.09, 0], [0.09, 0.74], [0.34, 0.74], [0.34, 0.94], [0.09, 0.94], [0.09, 1.26], [-0.09, 1.26], [-0.09, 0.94], [-0.34, 0.94], [-0.34, 0.74], [-0.09, 0.74]], 0.14, 0.03)); add(new THREE.TorusGeometry(0.23, 0.04, 5, 18), M(0, 0.84, 0)); }
    else if (kind === 2) { const pts = [[-0.38, 0], [0.38, 0], [0.38, 0.72]]; for (const p of archPts(0.76, 0.5, 7).slice().reverse()) pts.push([p.x, 0.72 + p.y]); add(extrudeXY(pts, 0.16, 0.025)); add(box(0.5, 0.5, 0.04, 0.01), M(0, 0.5, 0.085), L.DRESSED); add(new THREE.TorusGeometry(0.12, 0.022, 5, 16), M(0, 0.98, 0.09)); }
    else { add(prism(4, 0.26, 0.17, 1.5), M(0, 0.18, 0)); add(prism(4, 0.17, 0.001, 0.3), M(0, 1.68, 0)); add(box(0.56, 0.2, 0.56, 0.04), M(0, 0.1, 0), L.DRESSED); }
    add(box(0.86, 0.1, 0.3, 0.035), M(0, 0.03, 0), L.DRESSED);
    return mergeParts(parts);
  });
}
function headstone(W, x, y, z, yaw, rng) {
  const k = rng.int(0, 3);
  const s = rng.range(0.8, 1.2);
  W.inst('grave' + k, headstoneGeo(k), M(x, y - rng.range(0, 0.18), z, yaw + rng.jitter(0.16), rng.jitter(0.17), rng.jitter(0.2), s, s * rng.range(0.85, 1.15), s), { detail: 1, color: tintRand(rng, 0.9, 0.2), far: 200 });
  W.box(x, y + 0.45 * s, z, 0.34 * s, 0.45 * s, 0.1, yaw, 'stone');
}

// ---------- furnishings ----------------------------------------------------------------
const pewGeo = () => lib('pew', () => {
  const parts = [
    { g: box(4.2, 0.08, 0.5, 0.02), m: M(0, 0.5, 0), layer: L.WOOD },
    { g: box(4.2, 0.62, 0.07, 0.02), m: M(0, 0.82, -0.28, 0, -0.13), layer: L.WOOD },
    { g: box(4.25, 0.09, 0.12, 0.025), m: M(0, 1.15, -0.33), layer: L.WOOD },
    { g: box(4.1, 0.1, 0.07, 0.02), m: M(0, 0.2, 0.05), layer: L.WOOD },
  ];
  for (const x of [-2.12, 0, 2.12]) {
    const end = x !== 0;
    parts.push({ g: extrudeXY(end ? [[-0.36, 0], [0.3, 0], [0.3, 0.62], [0.1, 0.72], [-0.2, 1.05], [-0.28, 1.3], [-0.38, 1.38], [-0.42, 1.2]] : [[-0.3, 0], [0.24, 0], [0.24, 0.47], [-0.3, 0.47]], 0.09, 0.02), m: M(x, 0, 0, -PI / 2), layer: L.WOOD, tint: [0.8, 0.74, 0.68] });
  }
  return mergeParts(parts);
});

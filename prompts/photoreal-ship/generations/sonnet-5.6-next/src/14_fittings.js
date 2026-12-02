// ---------------------------------------------------------------------------
// Fittings: steering gear, capstan, windlass, bell, casks, coops, tubs,
// grindstone, pumps and the lanterns.
// ---------------------------------------------------------------------------
function caskGeo(G, base, H, rMid, rEnd, o = {}) {
  const prof = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push([rEnd + (rMid - rEnd) * Math.sin(Math.PI * t), t * H]); }
  const m = o.m || mT(base.x, base.y, base.z);
  const seed = o.seed || 0;
  G.lathe(prof, 26, m, { mat: MAT.CASK, p1: H, p2: 0, room: o.room || 0, tint: o.tint });
  for (const [y, s] of [[0.035, -1], [H - 0.035, 1]]) {
    const head = new THREE.CircleGeometry(rEnd - 0.015, 26);
    G.add(head, m.clone().multiply(mT(0, y, 0)).multiply(new THREE.Matrix4().makeRotationX(-s * Math.PI / 2)), { mat: MAT.CRATE, room: o.room || 0, tint: [0.75, 0.7, 0.62] });
    head.dispose();
    G.add(new THREE.TorusGeometry(rEnd + 0.002, 0.016, 5, 26), m.clone().multiply(mT(0, s > 0 ? H : 0, 0)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), { mat: MAT.IRON, room: o.room || 0 });
  }
}

function bucketGeo(G, p, tint, o = {}) {
  G.lathe([[0.0, 0.02], [0.12, 0.02], [0.155, 0.29], [0.168, 0.29], [0.168, 0.305], [0.14, 0.305], [0.112, 0.05], [0, 0.05]], 18, mT(p.x, p.y, p.z), { mat: MAT.PLAIN, tint, p1: 0.55, room: o.room || 0 });
  for (const y of [0.07, 0.25]) G.add(new THREE.TorusGeometry(0.128 + y * 0.135, 0.008, 5, 22), mAt(V3(p.x, p.y + y, p.z), Math.PI / 2), { mat: MAT.IRON, room: o.room || 0 });
  const bail = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; bail.push(V3(p.x + Math.cos(a) * 0.16, p.y + 0.3 + Math.sin(a) * 0.07, p.z + Math.sin(a) * 0.1)); }
  G.tube(bail, 0.012, 5, { mat: MAT.HEMP, room: o.room || 0 });
}

function lanternGeo(G, size, emit, o = {}) {
  // hung from its ring at the origin; glass centre at y = -0.2*size
  const room = o.room || 0, s = size;
  G.add(new THREE.TorusGeometry(0.032 * s, 0.007 * s, 6, 14), mT(0, -0.025 * s, 0), { mat: MAT.BRASS, p1: 0.5, room });
  G.lathe([[0, -0.055 * s], [0.035 * s, -0.058 * s], [0.04 * s, -0.082 * s], [0.105 * s, -0.108 * s], [0.11 * s, -0.12 * s], [0, -0.12 * s]], 12, new THREE.Matrix4(), { mat: MAT.BRASS, p1: 0.62, room });
  G.lathe([[0.001, -0.122 * s], [0.072 * s, -0.13 * s], [0.086 * s, -0.2 * s], [0.072 * s, -0.272 * s], [0.001, -0.28 * s]], 14, new THREE.Matrix4(), { mat: MAT.LAMPGLASS, p1: emit, room });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; G.tube([V3(Math.cos(a) * 0.082 * s, -0.115 * s, Math.sin(a) * 0.082 * s), V3(Math.cos(a) * 0.102 * s, -0.2 * s, Math.sin(a) * 0.102 * s), V3(Math.cos(a) * 0.082 * s, -0.285 * s, Math.sin(a) * 0.082 * s)], 0.0055 * s, 5, { mat: MAT.BRASS, p1: 0.45, room }); }
  G.add(new THREE.TorusGeometry(0.099 * s, 0.007 * s, 5, 16), mAt(V3(0, -0.2 * s, 0), Math.PI / 2), { mat: MAT.BRASS, p1: 0.5, room });
  G.lathe([[0, -0.28 * s], [0.092 * s, -0.282 * s], [0.098 * s, -0.31 * s], [0.07 * s, -0.33 * s], [0.07 * s, -0.355 * s], [0, -0.36 * s]], 12, new THREE.Matrix4(), { mat: MAT.BRASS, p1: 0.42, room });
}

function buildWheel(G) {
  // two wheels on one fore-and-aft barrel, built about the hub (origin)
  for (const x of [-0.34, 0.34]) {
    const rim = new THREE.TorusGeometry(0.66, 0.045, 10, 56);
    G.add(rim, mAt(V3(x, 0, 0), 0, Math.PI / 2), { mat: MAT.VARNISH, uvScale: [4.2, 0.28] });
    G.add(new THREE.TorusGeometry(0.66, 0.013, 6, 56), mAt(V3(x + Math.sign(x) * 0.04, 0, 0), 0, Math.PI / 2), { mat: MAT.BRASS, p1: 0.95 });
    G.add(new THREE.TorusGeometry(0.52, 0.022, 8, 48), mAt(V3(x, 0, 0), 0, Math.PI / 2), { mat: MAT.VARNISH });
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * TAU, d = V3(0, Math.cos(a), Math.sin(a));
      const prof = [[0.03, 0.08], [0.036, 0.16], [0.022, 0.26], [0.031, 0.42], [0.027, 0.5], [0.034, 0.52], [0.024, 0.62], [0.028, 0.70], [0.018, 0.74], [0.03, 0.79], [0.033, 0.86], [0.022, 0.91], [0, 0.925]];
      G.lathe(prof, 8, mAlong(V3(x, 0, 0), d), { mat: MAT.VARNISH });
    }
    G.lathe([[0, -0.09], [0.13, -0.085], [0.14, -0.03], [0.14, 0.03], [0.13, 0.085], [0.075, 0.1], [0.05, 0.14], [0, 0.145]], 20, mAlong(V3(x, 0, 0), V3(Math.sign(x), 0, 0)), { mat: MAT.BRASS, p1: 0.8 });
  }
  G.cyl(V3(-0.5, 0, 0), V3(0.5, 0, 0), 0.055, 0.055, 14, { mat: MAT.IRON });
  G.cyl(V3(-0.24, 0, 0), V3(0.24, 0, 0), 0.16, 0.16, 20, { mat: MAT.SPAR });
  for (let i = -4; i <= 4; i++) G.add(new THREE.TorusGeometry(0.168, 0.013, 6, 28), mAt(V3(i * 0.045, 0, 0), 0, Math.PI / 2, 0), { mat: MAT.HEMP, uvScale: [1, 0.08] });
}

function buildWheelStand(G, x, y) {
  for (const dx of [-0.53, 0.53]) {
    G.prism([V3(x + dx - 0.05, y, -0.34), V3(x + dx - 0.05, y + 0.92, -0.11), V3(x + dx - 0.05, y + 0.92, 0.11), V3(x + dx - 0.05, y, 0.34)], V3(0.1, 0, 0), { mat: MAT.VARNISH });
    G.add(new THREE.TorusGeometry(0.09, 0.022, 8, 20), mAt(V3(x + dx, y + 0.86, 0), 0, Math.PI / 2), { mat: MAT.BRASS, p1: 0.7 });
  }
  G.box(1.3, 0.07, 0.85, mT(x, y + 0.035, 0), { mat: MAT.VARNISH });
  G.box(0.95, 0.12, 0.16, mT(x, y + 0.2, 0), { mat: MAT.VARNISH });
  // gratings to give a footing beside the wheel
  for (const side of [-1, 1]) grating(G, [x - 0.62, x + 0.62, side * 0.5 - 0.0 + (side < 0 ? -0.62 : 0), side * 0.5 + (side > 0 ? 0.62 : 0)], y + 0.05, 0.11);
}

function buildBinnacle(G, GLASS, x, y) {
  G.lathe([[0, 0], [0.34, 0], [0.34, 0.07], [0.25, 0.13], [0.2, 0.55], [0.21, 0.82], [0.29, 0.9], [0.29, 0.96], [0, 0.96]], 24, mT(x, y, 0), { mat: MAT.VARNISH });
  for (const yy of [0.1, 0.9]) G.add(new THREE.TorusGeometry(yy < 0.5 ? 0.29 : 0.292, 0.018, 8, 28), mAt(V3(x, y + yy, 0), Math.PI / 2), { mat: MAT.BRASS, p1: 0.9 });
  // compass card under the hood
  G.add(new THREE.CircleGeometry(0.2, 32), mAt(V3(x, y + 0.972, 0), -Math.PI / 2), { mat: MAT.PAPER, uvScale: [1, 1], tint: [1, 1, 1] });
  G.add(new THREE.CircleGeometry(0.205, 32), mAt(V3(x, y + 0.968, 0), -Math.PI / 2), { mat: MAT.LAMPGLASS, p1: EMIT.BINNACLE });
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; G.box(i % 4 === 0 ? 0.075 : 0.04, 0.004, 0.012, mAt(V3(x + Math.cos(a) * 0.14, y + 0.978, Math.sin(a) * 0.14), 0, -a), { mat: MAT.PLAIN, tint: [0.02, 0.015, 0.01], p1: 0.5 }); }
  G.prism([V3(x - 0.02, y + 0.982, 0.016), V3(x + 0.16, y + 0.982, 0), V3(x - 0.02, y + 0.982, -0.016)], V3(0, 0.004, 0), { mat: MAT.PLAIN, tint: [0.35, 0.03, 0.02], p1: 0.4 });
  // brass hood, open toward the helm (aft)
  G.grid(24, 12, (i, j) => { const a = lerp(-Math.PI * 0.62, Math.PI * 0.62, i / 24), e = j / 12 * Math.PI / 2; return { p: V3(x + Math.cos(a) * Math.cos(e) * 0.285, y + 0.97 + Math.sin(e) * 0.31, Math.sin(a) * Math.cos(e) * 0.285), u: i * 0.05, v: j * 0.04, a: [0.62, 0] }; }, { mat: MAT.BRASS, p1: 0.66 });
  G.add(new THREE.SphereGeometry(0.045, 12, 8), mT(x, y + 1.3, 0), { mat: MAT.BRASS, p1: 0.95 });
  for (const z of [-0.42, 0.42]) { G.cyl(V3(x, y + 0.84, z * 0.5), V3(x, y + 0.84, z * 0.85), 0.025, 0.025, 8, { mat: MAT.BRASS, p1: 0.5 }); G.add(new THREE.SphereGeometry(0.105, 18, 12), mT(x, y + 0.84, z), { mat: MAT.IRON }); }
}

function buildCapstan(G, x, y) {
  G.lathe([[0, 0], [0.74, 0], [0.74, 0.1], [0.55, 0.14], [0, 0.14]], 32, mT(x, y, 0), { mat: MAT.IRON });
  G.lathe([[0.48, 0.12], [0.38, 0.3], [0.31, 0.55], [0.34, 0.75], [0.42, 0.9]], 28, mT(x, y, 0), { mat: MAT.VARNISH });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const p = (r, h) => V3(x + Math.cos(a) * r, y + h, Math.sin(a) * r); G.tube([p(0.52, 0.14), p(0.40, 0.4), p(0.345, 0.62), p(0.44, 0.9)], 0.05, 6, { mat: MAT.VARNISH, square: 1 }); }
  G.lathe([[0, 0.88], [0.5, 0.88], [0.56, 0.92], [0.56, 1.1], [0.5, 1.14], [0.16, 1.16], [0, 1.18]], 32, mT(x, y, 0), { mat: MAT.VARNISH });
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; G.box(0.07, 0.09, 0.1, mAt(V3(x + Math.cos(a) * 0.54, y + 1.01, Math.sin(a) * 0.54), 0, -a), { mat: MAT.PLAIN, tint: [0.004, 0.003, 0.002], p1: 0.9 }); }
  G.add(new THREE.TorusGeometry(0.562, 0.016, 8, 40), mAt(V3(x, y + 1.1, 0), Math.PI / 2), { mat: MAT.BRASS, p1: 0.65 });
  G.lathe([[0, 1.15], [0.15, 1.16], [0.14, 1.2], [0.05, 1.23], [0, 1.23]], 20, mT(x, y, 0), { mat: MAT.BRASS, p1: 0.9 });
}

function buildWindlass(G, x, y) {
  G.cyl(V3(x, y + 0.55, -1.75), V3(x, y + 0.55, 1.75), 0.22, 0.22, 20, { mat: MAT.SPAR });
  for (const z of [-1.25, -0.65, 0.65, 1.25]) {
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; G.box(0.07, 0.07, 0.42, mAt(V3(x + Math.cos(a) * 0.23, y + 0.55 + Math.sin(a) * 0.23, z), 0, 0, a), { mat: MAT.VARNISH }); }
  }
  for (const z of [-1.86, 0, 1.86]) {
    G.prism([V3(x - 0.34, y, z - 0.09), V3(x - 0.2, y + 0.86, z - 0.09), V3(x + 0.2, y + 0.86, z - 0.09), V3(x + 0.34, y, z - 0.09)], V3(0, 0, 0.18), { mat: MAT.VARNISH });
    G.add(new THREE.TorusGeometry(0.25, 0.028, 8, 24), mT(x, y + 0.55, z + (z <= 0 ? 0.1 : -0.1)), { mat: MAT.IRON });
  }
  G.box(0.2, 1.1, 0.2, mT(x + 0.5, y + 0.55, 0), { mat: MAT.VARNISH, bevel: 0.03 });
  for (const side of [1, -1]) {
    const turns = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU * 3; turns.push(V3(x + Math.cos(a) * 0.27, y + 0.55 + Math.sin(a) * 0.27, side * (0.78 + i / 90 * 0.36))); }
    buildChain(G, turns, 0.065);
    const hx = 28.75, hz = side * (hullHalf(hx, sheerY(hx) - 0.4) - 0.2);
    buildChain(G, [V3(x + 0.1, y + 0.3, side * 1.14), V3(x + 0.55, y + 0.09, side * 1.25), V3(x + 0.85, y + 0.07, side * Math.min(Math.abs(hz), 1.3)), V3(x + 1.05, y - 0.12, side * Math.min(Math.abs(hz), 1.25))], 0.065);
    G.add(new THREE.TorusGeometry(0.17, 0.045, 8, 20), mAt(V3(x + 1.08, y + 0.04, side * 1.25), Math.PI / 2), { mat: MAT.IRON });
  }
}

function buildBellFrame(G, x, y) {
  for (const z of [-0.34, 0.34]) { turnedPost(G, V3(x, y, z), 1.12, 0.062, MAT.VARNISH); G.add(new THREE.SphereGeometry(0.055, 10, 8), mT(x, y + 1.3, z), { mat: MAT.BRASS, p1: 0.9 }); G.box(0.12, 0.2, 0.12, mT(x, y + 1.17, z), { mat: MAT.VARNISH }); }
  const arch = []; for (let i = 0; i <= 20; i++) { const t = i / 20; arch.push(V3(x, y + 1.24 + Math.sin(t * Math.PI) * 0.16, lerp(-0.42, 0.42, t))); }
  sweepRect(G, arch, 0.22, 0.07, { mat: MAT.VARNISH });
  G.cyl(V3(x, y + 1.19, -0.34), V3(x, y + 1.19, 0.34), 0.022, 0.022, 8, { mat: MAT.IRON });
}
const BELL_POS = () => V3(FOCS_X + 0.3, focsDeckY(FOCS_X + 0.3, 0) + 1.19, 0);
function buildBell(G) {
  // bell hangs from the origin
  G.lathe([[0, -0.07], [0.04, -0.075], [0.09, -0.095], [0.115, -0.13], [0.122, -0.22], [0.14, -0.32], [0.172, -0.375], [0.2, -0.4], [0.198, -0.418], [0.168, -0.4], [0.128, -0.32], [0.105, -0.2], [0.095, -0.12], [0, -0.1]], 36, new THREE.Matrix4(), { mat: MAT.BRASS, p1: 0.97 });
  for (const y of [-0.355, -0.15]) G.add(new THREE.TorusGeometry(y < -0.2 ? 0.163 : 0.119, 0.006, 6, 36), mAt(V3(0, y, 0), Math.PI / 2), { mat: MAT.BRASS, p1: 0.9 });
  G.box(0.06, 0.1, 0.09, mT(0, -0.03, 0), { mat: MAT.BRASS, p1: 0.7 });
}
function buildClapper(G) {
  G.cyl(V3(0, 0, 0), V3(0, -0.27, 0), 0.011, 0.011, 6, { mat: MAT.IRON });
  G.add(new THREE.SphereGeometry(0.036, 12, 8), mT(0, -0.285, 0), { mat: MAT.IRON });
  G.tube([V3(0, -0.31, 0), V3(0.004, -0.4, 0.005), V3(0, -0.52, 0)], 0.012, 6, { mat: MAT.HEMP });
  G.lathe([[0, -0.52], [0.022, -0.53], [0.026, -0.56], [0.014, -0.575], [0.024, -0.6], [0, -0.64]], 10, new THREE.Matrix4(), { mat: MAT.HEMP });
}

function buildCoop(G, x, y, z) {
  const m = mT(x, y, z);
  G.box(1.5, 0.07, 0.72, m.clone().multiply(mT(0, 0.14, 0)), { mat: MAT.CRATE });
  G.box(1.56, 0.06, 0.78, m.clone().multiply(mT(0, 0.74, 0)), { mat: MAT.CRATE });
  for (const dx of [-0.73, 0, 0.73]) for (const dz of [-0.34, 0.34]) G.box(0.07, 0.76, 0.07, m.clone().multiply(mT(dx, 0.38, dz)), { mat: MAT.CRATE });
  for (let i = -6; i <= 6; i++) for (const dz of [-0.35, 0.35]) G.box(0.028, 0.56, 0.018, m.clone().multiply(mT(i * 0.11, 0.45, dz)), { mat: MAT.SPAR });
  // hens settled inside
  for (const [dx, t] of [[-0.45, [0.22, 0.09, 0.035]], [0.1, [0.45, 0.4, 0.3]], [0.5, [0.05, 0.035, 0.025]]]) {
    G.add(new THREE.SphereGeometry(0.15, 12, 9), new THREE.Matrix4().compose(V3(x + dx, y + 0.34, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), dx * 4), V3(1.25, 0.9, 0.85)), { mat: MAT.FEATHER, tint: t });
    G.add(new THREE.SphereGeometry(0.062, 10, 8), mT(x + dx + 0.17, y + 0.49, z), { mat: MAT.FEATHER, tint: t });
    G.add(new THREE.SphereGeometry(0.025, 8, 6), mT(x + dx + 0.18, y + 0.555, z), { mat: MAT.PLAIN, tint: [0.35, 0.02, 0.015], p1: 0.6 });
  }
}

function buildGrindstone(G, x, y, z) {
  for (const dz of [-0.19, 0.19]) { for (const dx of [-0.34, 0.34]) G.tube([V3(x + dx * 1.15, y, z + dz * 1.25), V3(x + dx * 0.7, y + 0.66, z + dz)], 0.036, 6, { mat: MAT.VARNISH, square: 1 }); G.box(0.72, 0.075, 0.07, mT(x, y + 0.64, z + dz), { mat: MAT.VARNISH }); }
  G.cyl(V3(x, y + 0.68, z - 0.075), V3(x, y + 0.68, z + 0.075), 0.34, 0.34, 32, { mat: MAT.MASONRY, tint: [0.55, 0.5, 0.4] });
  G.cyl(V3(x, y + 0.68, z - 0.3), V3(x, y + 0.68, z + 0.3), 0.022, 0.022, 8, { mat: MAT.IRON });
  G.tube([V3(x, y + 0.68, z + 0.3), V3(x + 0.04, y + 0.52, z + 0.31), V3(x + 0.04, y + 0.52, z + 0.43)], 0.018, 6, { mat: MAT.IRON });
  G.box(0.8, 0.11, 0.24, mT(x, y + 0.34, z), { mat: MAT.CRATE, tint: [0.7, 0.7, 0.7] });
}

function buildPump(G, x, y, z) {
  G.cyl(V3(x, y, z), V3(x, y + 0.82, z), 0.14, 0.12, 18, { mat: MAT.IRON });
  G.add(new THREE.TorusGeometry(0.135, 0.022, 8, 22), mAt(V3(x, y + 0.8, z), Math.PI / 2), { mat: MAT.BRASS, p1: 0.6 });
  G.cyl(V3(x, y + 0.82, z), V3(x, y + 1.02, z), 0.026, 0.026, 8, { mat: MAT.IRON });
  G.tube([V3(x - 0.62, y + 0.9, z), V3(x, y + 1.02, z), V3(x + 0.5, y + 1.16, z)], 0.026, 8, { mat: MAT.IRON });
  G.cyl(V3(x + 0.5, y + 1.16, z - 0.22), V3(x + 0.5, y + 1.16, z + 0.22), 0.026, 0.026, 8, { mat: MAT.VARNISH });
  G.tube([V3(x, y + 0.5, z), V3(x, y + 0.52, z + 0.2 * Math.sign(z || 1)), V3(x, y + 0.34, z + 0.27 * Math.sign(z || 1))], 0.045, 10, { mat: MAT.IRON });
}

function lashing(G, pts, r = 0.017) { G.tube(spline(pts, pts.length * 6), r, 5, { mat: MAT.HEMP }); }

function buildDeckFittings(G, GLASS, rustList) {
  const dy = (x, z) => walkDeckY(x, z) - 0.005;
  buildWheelStand(G, -29.25, dy(-29.25, 0));
  buildBinnacle(G, GLASS, -28.0, dy(-28.0, 0));
  buildCapstan(G, 24.45, dy(24.45, 0));
  buildWindlass(G, 27.35, dy(27.35, 0));
  buildBellFrame(G, FOCS_X + 0.3, dy(FOCS_X + 0.3, 0));
  // water casks lashed in chocked racks along the waist
  const rack = (x0, z, n) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + i * 0.9;
      caskGeo(G, V3(x, dy(x, z) + 0.09, z), 1.02, 0.42, 0.35, { seed: i * 3.1 + z });
      G.box(0.82, 0.1, 0.12, mT(x, dy(x, z) + 0.05, z - 0.34), { mat: MAT.VARNISH }); G.box(0.82, 0.1, 0.12, mT(x, dy(x, z) + 0.05, z + 0.34), { mat: MAT.VARNISH });
    }
    const inner = -Math.sign(z) * 0.45;
    for (const h of [0.42, 0.86]) lashing(G, [V3(x0 - 0.7, dy(x0, z) + h * 0.6, z), V3(x0 - 0.35, dy(x0, z) + h, z + inner * 0.55), ...Array.from({ length: n }, (_, i) => V3(x0 + i * 0.9, dy(x0 + i * 0.9, z) + h, z + inner)), V3(x0 + (n - 1) * 0.9 + 0.35, dy(x0, z) + h, z + inner * 0.55), V3(x0 + (n - 1) * 0.9 + 0.7, dy(x0, z) + h * 0.6, z)], 0.021);
  };
  rack(-14.6, -3.75, 4); rack(17.2, 3.4, 3);
  // harness cask (salt meat) with a brass-bound lid, by the galley
  caskGeo(G, V3(1.45, dy(1.45, 2.3), 2.3), 0.74, 0.43, 0.36, { seed: 7, tint: [1.25, 1.1, 0.9] });
  for (const yy of [0.12, 0.62]) G.add(new THREE.TorusGeometry(0.415, 0.017, 6, 30), mAt(V3(1.45, dy(1.45, 2.3) + yy, 2.3), Math.PI / 2), { mat: MAT.BRASS, p1: 0.75 });
  buildCoop(G, 1.15, dy(1.15, -1.7), -1.7);
  buildCoop(G, 9.0, dy(9.0, 2.7), 2.7);
  buildGrindstone(G, 11.9, dy(11.9, -2.7), -2.7);
  for (const z of [-0.95, 0.95]) buildPump(G, -2.45, dy(-2.45, z), z);
  // scattered buckets, and the fire-bucket rack at the break of the poop
  for (const [x, z] of [[-14.2, -2.6], [0.9, 3.0], [12.6, -2.2], [19.4, -1.4]]) bucketGeo(G, V3(x, dy(x, z), z), [0.19, 0.115, 0.052]);
  const fy = poopDeckY(POOP_X, 0);
  G.box(0.06, 0.07, 2.3, mT(POOP_X + 0.16, fy - 0.34, -0.0), { mat: MAT.VARNISH });
  for (let i = -3; i <= 3; i++) if (Math.abs(i * 0.36) < 0.65) bucketGeo(G, V3(POOP_X + 0.3, fy - 0.72, i * 0.36), [0.23, 0.028, 0.018]);
  // mooring bitts and timberheads
  for (const [x, z] of [[-30.2, 2.6], [-17.6, 4.3], [-13.2, 4.55], [18.6, 3.9], [22.2, 3.5]]) for (const s of [-1, 1]) for (const d of [-0.28, 0.28]) {
    turnedPost(G, V3(x + d, dy(x, z * s), z * s), 0.52, 0.085, MAT.BLACKWOOD);
  }
  // gratings on the poop for the officers and a bench on the skylight
  grating(G, [-24.9, -23.6, -0.7, 0.7], poopDeckY(-24.3, 0) + 0.05, 0.1);
  G.box(1.7, 0.06, 0.34, mT(-26.4, poopDeckY(-26.4, 1.35) + 0.43, 1.38), { mat: MAT.VARNISH });
  for (const dx of [-0.65, 0.65]) G.box(0.08, 0.42, 0.28, mT(-26.4 + dx, poopDeckY(-26.4, 1.35) + 0.21, 1.38), { mat: MAT.VARNISH });
}

// stern lantern: tall six-sided brass lantern on a post at each quarter of the taffrail
function sternLanternGeo(G, p) {
  G.tube([V3(p.x + 0.18, p.y - 1.0, p.z), V3(p.x - 0.02, p.y - 0.55, p.z), V3(p.x, p.y - 0.3, p.z)], 0.045, 8, { mat: MAT.IRON });
  G.lathe([[0, -0.31], [0.09, -0.3], [0.14, -0.25], [0.14, -0.22]], 6, mT(p.x, p.y, p.z), { mat: MAT.BRASS, p1: 0.55 });
  G.lathe([[0.13, -0.22], [0.19, 0.2]], 6, mT(p.x, p.y, p.z), { mat: MAT.LAMPGLASS, p1: EMIT.STERN });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; G.tube([V3(p.x + Math.cos(a) * 0.138, p.y - 0.22, p.z - Math.sin(a) * 0.138), V3(p.x + Math.cos(a) * 0.198, p.y + 0.2, p.z - Math.sin(a) * 0.198)], 0.012, 5, { mat: MAT.BRASS, p1: 0.6 }); }
  G.lathe([[0.21, 0.19], [0.22, 0.23], [0.14, 0.29], [0.07, 0.31], [0.08, 0.36], [0.03, 0.39], [0, 0.43]], 6, mT(p.x, p.y, p.z), { mat: MAT.BRASS, p1: 0.7 });
}
const sternLanternPos = side => V3(transomX(topYAtS(0), side * 2.55) + 0.12, topYAtS(0) + 1.32, side * 2.55);

// ---------------------------------------------------------------------------
// The things that make her lived in: a meal left half eaten, a log book open on
// the chart table, wet clothes, tools put down mid-job.
// ---------------------------------------------------------------------------
const PEWTER = [0.36, 0.37, 0.36], TIN = [0.28, 0.285, 0.28], STEW = [0.085, 0.036, 0.012], BREAD = [0.30, 0.165, 0.055], CRUMB = [0.60, 0.47, 0.27];

const Props = {
  plate(G, p, r, room, food = 0, seed = 1) {
    G.lathe([[0, 0.004], [r * 0.72, 0.006], [r * 0.96, 0.019], [r, 0.024], [r * 0.93, 0.025], [r * 0.70, 0.012], [0, 0.011]], 28, mT(p.x, p.y, p.z), { mat: MAT.PLAIN, tint: PEWTER, p1: 0.30, p2: 0.82, room });
    if (!food) return;
    const rnd = mulberry32(seed);
    // gravy smeared where the plate was wiped with bread
    G.add(new THREE.CircleGeometry(r * 0.46, 18), mAt(V3(p.x + r * 0.12, p.y + 0.0135, p.z - r * 0.08), -Math.PI / 2), { mat: MAT.PLAIN, tint: [0.11, 0.045, 0.014], p1: 0.12, room });
    for (let i = 0; i < 7 * food; i++) {
      const a = rnd() * TAU, d = rnd() * r * 0.4;
      G.add(new THREE.IcosahedronGeometry(0.009 + rnd() * 0.012, 1), new THREE.Matrix4().compose(V3(p.x + r * 0.1 + Math.cos(a) * d, p.y + 0.02 + rnd() * 0.008, p.z + Math.sin(a) * d), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, 0)), V3(1, 0.62, 1)), { mat: MAT.PLAIN, tint: i % 3 === 0 ? [0.42, 0.25, 0.06] : i % 3 === 1 ? STEW : [0.17, 0.075, 0.03], p1: 0.26, room });
    }
    // ship's biscuit, broken
    const m = mAt(V3(p.x - r * 0.45, p.y + 0.027, p.z + r * 0.18), 0, rnd() * 3);
    G.box(0.055, 0.015, 0.075, m, { mat: MAT.BURLAP, room, tint: [2.1, 1.8, 1.2], bevel: 0.004 });
  },
  spoon(G, p, ang, room) {
    const d = V3(Math.cos(ang), 0, Math.sin(ang));
    G.tube([p.clone(), p.clone().addScaledVector(d, 0.07).add(V3(0, 0.006, 0)), p.clone().addScaledVector(d, 0.14)], t => 0.0042 + 0.0025 * Math.pow(t, 3), 7, { mat: MAT.PLAIN, tint: PEWTER, p1: 0.25, p2: 0.9, room, flat: 0.5 });
    G.add(new THREE.SphereGeometry(0.019, 12, 8), new THREE.Matrix4().compose(p.clone().addScaledVector(d, -0.016).add(V3(0, 0.002, 0)), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), -ang), V3(1.35, 0.32, 1)), { mat: MAT.PLAIN, tint: PEWTER, p1: 0.22, p2: 0.9, room });
  },
  knife(G, p, ang, room) {
    const d = V3(Math.cos(ang), 0, Math.sin(ang));
    G.tube([p.clone(), p.clone().addScaledVector(d, 0.095)], 0.0095, 8, { mat: MAT.CRATE, room, tint: [0.4, 0.3, 0.2], flat: 0.55 });
    G.prism([p.clone().addScaledVector(d, 0.095).add(V3(0, -0.001, 0)), p.clone().addScaledVector(d, 0.25), p.clone().addScaledVector(d, 0.10).addScaledVector(V3(-d.z, 0, d.x), 0.028)], V3(0, 0.002, 0), { mat: MAT.PLAIN, tint: [0.42, 0.43, 0.44], p1: 0.22, p2: 0.95, room });
  },
  mug(G, p, room, tint = TIN, fill = 0.6, seed = 0) {
    G.lathe([[0, 0], [0.04, 0], [0.043, 0.095], [0.047, 0.1], [0.04, 0.101], [0.035, 0.012], [0, 0.012]], 18, mT(p.x, p.y, p.z), { mat: MAT.PLAIN, tint, p1: 0.34, p2: 0.7, room });
    G.add(new THREE.TorusGeometry(0.027, 0.0065, 6, 14, Math.PI * 1.3), mAt(V3(p.x + 0.046 * Math.cos(seed), p.y + 0.052, p.z + 0.046 * Math.sin(seed)), 0, -seed, -Math.PI * 0.65), { mat: MAT.PLAIN, tint, p1: 0.34, p2: 0.7, room });
    if (fill > 0) G.add(new THREE.CircleGeometry(0.036, 18), mAt(V3(p.x, p.y + 0.012 + 0.08 * fill, p.z), -Math.PI / 2), { mat: MAT.PLAIN, tint: [0.045, 0.018, 0.006], p1: 0.05, room });
  },
  bottle(G, p, room, tint = [0.012, 0.045, 0.018], h = 0.28) {
    G.lathe([[0, 0], [0.043, 0], [0.047, 0.012], [0.047, h * 0.56], [0.036, h * 0.66], [0.016, h * 0.76], [0.015, h * 0.96], [0.019, h], [0, h]], 18, mT(p.x, p.y, p.z), { mat: MAT.PLAIN, tint, p1: 0.06, p2: 0.35, room });
    G.cyl(V3(p.x, p.y + h, p.z), V3(p.x, p.y + h + 0.025, p.z), 0.011, 0.012, 10, { mat: MAT.BURLAP, room, tint: [1.6, 1.2, 0.7] });
    G.cyl(V3(p.x, p.y + h * 0.2, p.z), V3(p.x, p.y + h * 0.44, p.z), 0.0478, 0.0478, 18, { mat: MAT.PLAIN, tint: [0.45, 0.38, 0.22], p1: 0.7, room });
  },
  loaf(G, p, ang, room) {
    const m = mAt(p, 0, -ang);
    G.add(new THREE.SphereGeometry(0.1, 20, 12), m.clone().multiply(new THREE.Matrix4().compose(V3(0, 0.055, 0), new THREE.Quaternion(), V3(1.35, 0.66, 0.9))), { mat: MAT.BURLAP, room, tint: [1.7, 1.15, 0.62] });
    // the cut end and two slices lying beside it
    G.add(new THREE.CircleGeometry(0.058, 20), m.clone().multiply(mT(0.118, 0.058, 0)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(1, 0.92, 1)), { mat: MAT.PLAIN, tint: CRUMB, p1: 0.93, room });
    for (let i = 0; i < 2; i++) { const s = m.clone().multiply(mT(0.19 + i * 0.045, 0.012 + i * 0.006, 0.02 - i * 0.05)).multiply(new THREE.Matrix4().makeRotationZ(0.06 * i)); G.add(new THREE.CylinderGeometry(0.055, 0.056, 0.018, 22), s, { mat: MAT.PLAIN, tint: BREAD, p1: 0.9, room }); G.add(new THREE.CircleGeometry(0.048, 20), s.clone().multiply(mT(0, 0.0095, 0)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)), { mat: MAT.PLAIN, tint: CRUMB, p1: 0.94, room }); }
    for (let i = 0; i < 26; i++) G.add(new THREE.IcosahedronGeometry(0.0028 + ihash(i) * 0.003, 0), mT(p.x + 0.12 + ihash(i * 3) * 0.14, p.y + 0.003, p.z - 0.09 + ihash(i * 7) * 0.18), { mat: MAT.PLAIN, tint: CRUMB, p1: 0.95, room });
  },
  candle(G, p, room, burnt = 0.5) {
    G.lathe([[0, 0], [0.055, 0], [0.062, 0.012], [0.05, 0.016], [0.016, 0.02], [0.018, 0.05], [0, 0.05]], 20, mT(p.x, p.y, p.z), { mat: MAT.BRASS, p1: 0.6, room });
    const h = 0.14 * (1 - burnt * 0.6);
    G.cyl(V3(p.x, p.y + 0.05, p.z), V3(p.x, p.y + 0.05 + h, p.z), 0.0135, 0.0128, 12, { mat: MAT.PLAIN, tint: [0.66, 0.59, 0.42], p1: 0.42, room });
    for (let i = 0; i < 5; i++) { const a = ihash(i + 11) * TAU, l = 0.02 + ihash(i + 3) * 0.045; G.tube([V3(p.x + Math.cos(a) * 0.0135, p.y + 0.052 + h, p.z + Math.sin(a) * 0.0135), V3(p.x + Math.cos(a) * 0.016, p.y + 0.05 + h - l, p.z + Math.sin(a) * 0.016)], t => 0.0028 + 0.0018 * t, 6, { mat: MAT.PLAIN, tint: [0.68, 0.6, 0.43], p1: 0.42, room }); }
    G.tube([V3(p.x, p.y + 0.05 + h, p.z), V3(p.x + 0.003, p.y + 0.062 + h, p.z)], 0.0016, 5, { mat: MAT.PLAIN, tint: [0.008, 0.006, 0.004], p1: 0.9, room });
  },
  openBook(G, p, w, d, ang, room, log = true) {
    const m = mAt(p, 0, -ang);
    G.box(w + 0.03, 0.012, d + 0.024, m.clone().multiply(mT(0, 0.006, 0)), { mat: MAT.LEATHER, room, tint: [0.07, 0.016, 0.008], bevel: 0.004 });
    for (const side of [-1, 1]) {
      const grid = new Geo();
      grid.grid(16, 10, (i, j) => {
        const u = i / 16, v = j / 10;
        const rise = 0.030 * Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5) * (1 - u * 0.45) + 0.012;
        return { p: V3(side * u * w / 2, rise + 0.001 * Math.sin(v * 14 + u * 5), (v - 0.5) * d), u: side > 0 ? u : 1 - u, v, a: [side > 0 ? 1 : 0, 0] };
      }, { mat: log ? MAT.LOGBOOK : MAT.PLAIN, room, tint: [0.62, 0.56, 0.42], p1: 0.85, flip: side > 0 });
      G.append(grid, m);
      // the block of leaves under each page
      G.box(w / 2 - 0.012, 0.018, d - 0.008, m.clone().multiply(mT(side * (w / 4 + 0.002), 0.019, 0)), { mat: MAT.PLAIN, room, tint: [0.5, 0.44, 0.31], p1: 0.9, bevel: 0.004 });
    }
    G.tube(spline([V3(0.004, 0.045, -d / 2).applyMatrix4(m), V3(0.012, 0.047, 0).applyMatrix4(m), V3(0.02, 0.022, d / 2 + 0.03).applyMatrix4(m), V3(0.03, 0.002, d / 2 + 0.09).applyMatrix4(m)], 20), 0.0035, 5, { mat: MAT.FABRIC, room, tint: [0.3, 0.012, 0.012], flat: 0.35 });
  },
  inkwell(G, p, room) {
    G.lathe([[0, 0], [0.036, 0], [0.038, 0.035], [0.022, 0.048], [0.016, 0.062], [0.021, 0.066], [0.012, 0.066], [0.012, 0.05], [0, 0.05]], 18, mT(p.x, p.y, p.z), { mat: MAT.PLAIN, tint: [0.006, 0.01, 0.022], p1: 0.07, p2: 0.4, room });
    const a = V3(p.x + 0.002, p.y + 0.05, p.z), b = V3(p.x + 0.09, p.y + 0.25, p.z + 0.04);
    G.tube([a, V3().lerpVectors(a, b, 0.5).add(V3(-0.008, 0.012, 0)), b], t => 0.0022 * (1 - t * 0.5), 5, { mat: MAT.FEATHER, room, tint: [0.55, 0.52, 0.44] });
    const dir = V3().subVectors(b, a).normalize(), side = V3(-dir.z, 0, dir.x).normalize();
    for (const s of [-1, 1]) G.prism([V3().lerpVectors(a, b, 0.35), V3().lerpVectors(a, b, 0.62).addScaledVector(side, s * 0.018), V3().lerpVectors(a, b, 0.88).addScaledVector(side, s * 0.014), b.clone()], V3(0, 0.0008, 0), { mat: MAT.FEATHER, room, tint: [0.62, 0.6, 0.52] });
  },
  spectacles(G, p, ang, room) {
    const m = mAt(p, 0, -ang);
    for (const s of [-1, 1]) {
      G.add(new THREE.TorusGeometry(0.024, 0.0022, 6, 24), m.clone().multiply(mT(s * 0.03, 0.006, 0)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)), { mat: MAT.BRASS, p1: 0.92, room });
      G.tube([V3(s * 0.054, 0.006, 0).applyMatrix4(m), V3(s * 0.062, 0.006, 0.06).applyMatrix4(m), V3(s * 0.05, 0.004, 0.1).applyMatrix4(m)], 0.0017, 5, { mat: MAT.BRASS, p1: 0.9, room });
    }
    G.tube([V3(-0.007, 0.008, 0).applyMatrix4(m), V3(0, 0.014, -0.004).applyMatrix4(m), V3(0.007, 0.008, 0).applyMatrix4(m)], 0.0017, 5, { mat: MAT.BRASS, p1: 0.9, room });
  },
  pipe(G, p, ang, room) {
    const m = mAt(p, 0, -ang);
    G.lathe([[0, 0.002], [0.017, 0.006], [0.02, 0.03], [0.017, 0.044], [0.011, 0.044], [0.009, 0.014], [0, 0.012]], 14, m, { mat: MAT.PLAIN, tint: [0.5, 0.45, 0.36], p1: 0.55, room });
    G.tube([V3(0.014, 0.016, 0), V3(0.07, 0.012, 0.004), V3(0.14, 0.02, 0)].map(v => v.applyMatrix4(m)), t => 0.0062 - 0.0024 * t, 8, { mat: MAT.PLAIN, tint: [0.45, 0.4, 0.32], p1: 0.55, room });
    for (let i = 0; i < 20; i++) G.add(new THREE.IcosahedronGeometry(0.0022, 0), mT(p.x - 0.03 - ihash(i) * 0.04, p.y + 0.002, p.z + (ihash(i + 5) - 0.5) * 0.05), { mat: MAT.PLAIN, tint: [0.1, 0.085, 0.06], p1: 0.95, room });
  },
  boot(G, p, ang, room, fallen = false) {
    const m = mAt(p, 0, -ang, fallen ? 1.48 : 0);
    const shaft = spline([V3(0.0, 0.40, 0), V3(0.005, 0.2, 0), V3(0.012, 0.075, 0)], 14).map(v => v.applyMatrix4(m));
    G.tube(shaft, t => 0.068 - 0.012 * t + 0.006 * Math.sin(t * 24) * smooth(0.45, 0.75, t), 14, { mat: MAT.LEATHER, room, tint: [0.028, 0.017, 0.009], caps: false });
    G.add(new THREE.SphereGeometry(0.062, 16, 10), m.clone().multiply(new THREE.Matrix4().compose(V3(0.062, 0.052, 0), new THREE.Quaternion(), V3(1.75, 0.82, 1.0))), { mat: MAT.LEATHER, room, tint: [0.026, 0.016, 0.009] });
    G.box(0.215, 0.022, 0.125, m.clone().multiply(mT(0.055, 0.012, 0)), { mat: MAT.LEATHER, room, tint: [0.012, 0.008, 0.005], bevel: 0.009 });
    G.add(new THREE.TorusGeometry(0.064, 0.0085, 8, 20), m.clone().multiply(mT(0, 0.40, 0)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), { mat: MAT.LEATHER, room, tint: [0.06, 0.035, 0.016] });
  },
  cap(G, p, ang, room) {
    const m = mAt(p, 0.12, -ang, 0.1);
    G.lathe([[0, 0.075], [0.118, 0.07], [0.125, 0.056], [0.095, 0.04], [0.092, 0.0], [0.085, 0.0], [0.083, 0.04], [0, 0.05]], 22, m, { mat: MAT.CLOTH, room, tint: [0.008, 0.011, 0.022] });
    G.add(new THREE.SphereGeometry(0.08, 18, 8, -0.9, 1.8, 1.2, 0.5), m.clone().multiply(mT(0.04, 0.018, 0)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(1.1, 0.35, 1.15)), { mat: MAT.LEATHER, room, tint: [0.004, 0.004, 0.004] });
    G.add(new THREE.SphereGeometry(0.016, 10, 8), m.clone().multiply(mT(0.095, 0.024, 0)), { mat: MAT.BRASS, p1: 0.9, room });
  },
  // soft kit bag, tied at the neck
  seabagGeo(room, tint, seed) {
    const G = new Geo();
    G.grid(26, 18, (i, j) => {
      const a = i / 26 * TAU, v = j / 18;
      const prof = v < 0.1 ? 0.035 + v * 0.2 : v < 0.2 ? 0.055 + (v - 0.1) * 1.4 : v > 0.92 ? 0.2 * (1 - (v - 0.92) / 0.12) : 0.2;
      const lump = 1 + 0.2 * vnoise2(a * 1.6 + seed, v * 6, 11) + 0.08 * Math.sin(a * 9 + v * 3) * (v < 0.3 ? 1 : 0.25);
      return { p: V3(Math.cos(a) * prof * lump, -v * 0.82, Math.sin(a) * prof * lump * 0.9), u: i * 0.05, v: v * 0.9 };
    }, { mat: MAT.CANVAS, room, tint, flip: true });
    G.add(new THREE.TorusGeometry(0.058, 0.011, 7, 18), mAt(V3(0, -0.095, 0), Math.PI / 2), { mat: MAT.HEMP, room });
    G.tube([V3(0, 0, 0), V3(0.012, -0.05, 0), V3(0.04, -0.095, 0)], 0.008, 6, { mat: MAT.HEMP, room });
    return G.build();
  },
  garmentGeo(room, tint, w, h, seed) {
    const G = new Geo();
    G.grid(18, 16, (i, j) => {
      const a = i / 18 * 2 - 1, v = j / 16;
      const drape = 0.032 * Math.sin(a * 7 + seed) * (0.3 + v) + 0.018 * vnoise2(a * 4, v * 5, seed);
      const width = w * (1 - 0.22 * Math.exp(-(((v - 0.55) / 0.25) ** 2)));
      return { p: V3(a * width / 2, -v * h - 0.02 * a * a, drape + 0.02), u: a * w, v: v * h };
    }, { mat: MAT.FABRIC, room, tint });
    for (const s of [-1, 1]) G.tube(spline([V3(s * w * 0.46, -0.05, 0.02), V3(s * w * 0.66, -h * 0.4, 0.05), V3(s * w * 0.6, -h * 0.82, 0.03)], 14), t => 0.052 - 0.018 * t + 0.006 * Math.sin(t * 28), 9, { mat: MAT.FABRIC, room, tint });
    return G.build();
  },
  jar(G, p, room, tint, h = 0.14, r = 0.05) {
    G.lathe([[0, 0], [r * 0.94, 0], [r, 0.012], [r, h * 0.74], [r * 0.62, h * 0.86], [r * 0.62, h * 0.93], [0, h * 0.93]], 16, mT(p.x, p.y, p.z), { mat: MAT.PLAIN, tint, p1: 0.22, room });
    G.cyl(V3(p.x, p.y + h * 0.93, p.z), V3(p.x, p.y + h, p.z), r * 0.68, r * 0.68, 14, { mat: MAT.CRATE, room, tint: [0.8, 0.7, 0.55] });
  },
  coil(G, p, r, turns, thick, room, seed = 1) {
    const rnd = mulberry32(seed);
    for (let k = 0; k < turns; k++) {
      const pts = []; const rr = r * (0.84 + rnd() * 0.2), ox = (rnd() - 0.5) * r * 0.14, oz = (rnd() - 0.5) * r * 0.14, ph = rnd() * 6;
      for (let i = 0; i <= 34; i++) { const a = i / 34 * TAU; pts.push(V3(p.x + ox + Math.cos(a) * rr, p.y + thick + k * thick * 1.15 + thick * 0.8 * Math.sin(a * 2 + ph), p.z + oz + Math.sin(a) * rr * 0.9)); }
      G.tube(pts, thick, 7, { mat: MAT.HEMP, room, caps: false });
    }
    G.tube(spline([V3(p.x + r, p.y + thick * turns, p.z), V3(p.x + r * 1.35, p.y + thick, p.z + r * 0.5), V3(p.x + r * 0.9, p.y + thick, p.z + r * 1.4)], 20), thick, 7, { mat: MAT.HEMP, room });
  },
};

Interior.prototype.clutterCabin = function () {
  const room = ROOM.CABIN, G = this.geo(room);
  const T = V3(-27.45, CABIN_FLOOR + 0.82, 0.38), top = T.y + 0.008;
  Props.openBook(G, V3(T.x - 0.1, top + 0.002, T.z + 0.40), 0.54, 0.36, 1.42, room);
  Props.spectacles(G, V3(T.x - 0.06, top + 0.052, T.z + 0.34), 0.7, room);
  Props.inkwell(G, V3(T.x + 0.30, top, T.z + 0.55), room);
  Props.pipe(G, V3(T.x + 0.68, top, T.z + 0.12), 2.3, room);
  Props.candle(G, V3(T.x + 0.72, top, T.z - 0.14), room, 0.7);
  Props.mug(G, V3(T.x - 0.72, top, T.z + 0.10), room, [0.6, 0.57, 0.5], 0.45, 2.2);
  // a dried ring where the mug stood earlier, and a stick of sealing wax
  G.add(new THREE.RingGeometry(0.038, 0.045, 28), mAt(V3(T.x - 0.58, top + 0.0012, T.z + 0.20), -Math.PI / 2), { mat: MAT.PLAIN, tint: [0.09, 0.05, 0.02], p1: 0.2, room });
  G.cyl(V3(T.x + 0.5, top + 0.008, T.z + 0.46), V3(T.x + 0.61, top + 0.008, T.z + 0.42), 0.0085, 0.0085, 10, { mat: MAT.PLAIN, tint: [0.28, 0.012, 0.008], p1: 0.3, room });
  // rolled charts racked on the forward bulkhead
  const x1 = -23.87;
  for (let r = 0; r < 2; r++) {
    G.box(0.28, 0.03, 1.0, mT(x1 - 0.15, CABIN_FLOOR + 0.22 + r * 0.24, -2.45), { mat: MAT.VARNISH, room });
    for (let i = 0; i < 5 - r; i++) {
      const c = V3(x1 - 0.17 + (i % 2) * 0.05, CABIN_FLOOR + 0.28 + r * 0.24, -2.84 + i * 0.19);
      G.cyl(c, c.clone().add(V3(0.015 * (i - 2), 0, 0.19 + ihash(i + r * 7) * 0.12)), 0.036, 0.036, 14, { mat: MAT.PLAIN, tint: [0.54, 0.47, 0.31], p1: 0.85, room });
      G.add(new THREE.TorusGeometry(0.039, 0.005, 5, 16), mT(c.x, c.y, c.z + 0.09), { mat: MAT.FABRIC, room, tint: [0.22, 0.02, 0.016] });
    }
  }
  // spyglass in its beckets above the shelves
  G.cyl(V3(x1 - 0.09, CABIN_FLOOR + 1.93, 0.45), V3(x1 - 0.09, CABIN_FLOOR + 1.93, 0.92), 0.029, 0.029, 16, { mat: MAT.LEATHER, room, tint: [0.045, 0.022, 0.01] });
  G.cyl(V3(x1 - 0.09, CABIN_FLOOR + 1.93, 0.92), V3(x1 - 0.09, CABIN_FLOOR + 1.93, 1.16), 0.022, 0.022, 14, { mat: MAT.BRASS, p1: 0.88, room });
  for (const z of [0.45, 0.9, 1.16]) G.add(new THREE.TorusGeometry(z > 1 ? 0.027 : 0.034, 0.006, 8, 22), mT(x1 - 0.09, CABIN_FLOOR + 1.93, z), { mat: MAT.BRASS, p1: 0.9, room });
  // sea boots kicked off by the bunk, the master's cap on a peg
  const zin = innerHalf(-25.1, 2.7) - 0.98;
  Props.boot(G, V3(-25.85, CABIN_FLOOR + 0.012, zin - 0.24), 2.0, room);
  Props.boot(G, V3(-25.52, CABIN_FLOOR + 0.07, zin - 0.34), 0.7, room, true);
  Props.cap(G, V3(x1 - 0.13, CABIN_FLOOR + 1.62, 2.12), Math.PI, room);
  // a blanket half off the bunk
  G.grid(14, 12, (i, j) => { const u = i / 14, v = j / 12; return { p: V3(-25.5 + u * 0.62 + 0.03 * Math.sin(v * 7), CABIN_FLOOR + 0.73 - Math.pow(Math.max(0, v - 0.25) / 0.75, 1.4) * 0.52 + 0.02 * Math.sin(u * 13 + v * 5), zin + 0.2 - v * 0.27 - 0.025 * Math.sin(u * 17)), u, v }; }, { mat: MAT.FABRIC, room, tint: [0.2, 0.17, 0.11] });
};

// ---- the officers' cabins: four narrow berths behind the saloon's louvred doors ----------
Interior.prototype.officersCabins = function () {
  const room = ROOM.SALOON, G = this.geo(room), F = CABIN_FLOOR, ceil = cabinCeil(-20) + 0.06, FACE = 2.575;
  const far = (x, y, m = 0.3) => innerHalf(x, y, m);
  // [side, aft end, forward end, which of the officer's things lie about]
  const list = [[-1, -23.8, -21.42, 0], [1, -23.8, -21.45, 1], [1, -21.45, -18.9, 2], [1, -18.9, -16.16, 3]];
  // athwartship partitions between neighbouring cabins and at the forward end of the mate's
  for (const [s, x] of [[-1, -21.39], [1, -21.45], [1, -18.9]]) {
    const w = far(x, F + 1.2, 0.22) - FACE;
    G.box(0.05, ceil - F, w, mT(x, (F + ceil) / 2, s * (FACE + w / 2)), { mat: MAT.PANEL, room, bevel: 0.004 });
  }
  for (const [s, xa, xb, who] of list) {
    const rnd = mulberry32(900 + who * 37);
    // berth along the ship's side, bedding thrown back
    const bx0 = xa + 0.12, bx1 = bx0 + 1.86, zb = far((bx0 + bx1) / 2, F + 0.45, 0.34), zf = zb - 0.66;
    G.box(bx1 - bx0, 0.46, 0.05, mT((bx0 + bx1) / 2, F + 0.29, s * zf), { mat: MAT.PANEL, room });
    G.box(bx1 - bx0 + 0.04, 0.07, 0.07, mT((bx0 + bx1) / 2, F + 0.58, s * zf), { mat: MAT.VARNISH, room });
    for (const x of [bx0, bx1]) G.box(0.05, 0.78, 0.66, mT(x, F + 0.39, s * (zf + 0.33)), { mat: MAT.PANEL, room });
    for (let k = 0; k < 3; k++) G.add(new THREE.SphereGeometry(0.016, 10, 8), mT(bx0 + 0.45 + k * 0.48, F + 0.3, s * (zf - 0.04)), { mat: MAT.BRASS, p1: 0.85, room });
    const wool = [[0.016, 0.028, 0.06], [0.13, 0.026, 0.018], [0.085, 0.075, 0.05], [0.03, 0.052, 0.038]][who];
    G.grid(26, 14, (i, j) => {
      const u = i / 26, v = j / 14, x = lerp(bx0 + 0.05, bx1 - 0.05, u), z = lerp(zf + 0.03, zf + 0.64, v);
      const heap = (who === 1 ? 0.025 : 0.085) * Math.exp(-(((u - 0.3 - 0.12 * who) / 0.16) ** 2)) * (0.5 + 0.5 * Math.sin(v * 8 + who));
      const creases = 0.022 * Math.sin(u * 23 + v * 7 + who) * Math.sin(v * 11) + 0.013 * Math.sin(u * 51 - v * 19 + who * 2) * (0.4 + 0.6 * Math.sin(u * 9));
      const y = F + 0.5 + heap * 1.35 + creases * (who === 1 ? 0.35 : 1) + 0.02 * Math.sin(Math.PI * v) - (v < 0.12 ? (0.12 - v) * 0.5 : 0);
      return { p: V3(x, y, s * z), u: u * 2, v };
    }, { mat: MAT.FABRIC, room, tint: wool, flip: s > 0 });
    {
      const px = bx1 - 0.28, pz = zf + 0.34, turn = (rnd() - 0.5) * 0.35, c = Math.cos(turn), sn = Math.sin(turn), dent = 0.35 + 0.4 * rnd();
      G.grid(18, 18, (i, j) => {
        const a = i / 18 * 2 - 1, b = j / 18 * 2 - 1;
        const edge = Math.pow(Math.max(0, 1 - a * a), 0.38) * Math.pow(Math.max(0, 1 - b * b), 0.38);
        const lx = a * 0.17 * (1 - 0.09 * (1 - b * b)), lz = b * 0.25 * (1 - 0.07 * (1 - a * a));
        const y = F + 0.545 + 0.085 * edge * (1 - dent * Math.exp(-(a * a * 5 + b * b * 7))) + 0.007 * Math.sin(a * 9 + b * 4 + who) * edge;
        return { p: V3(px + lx * c - lz * sn, y, s * (pz + lx * sn + lz * c)), u: a * 0.3, v: b * 0.4 };
      }, { mat: MAT.CLOTH, room, tint: [0.5, 0.47, 0.39], flip: s > 0 });
    }
    // a shelf of books over a flap desk, both fixed to the forward partition
    const wx = Math.min(xb - 0.06, -16.18), dz = FACE + 0.62;
    G.box(0.19, 0.025, 0.82, mT(wx - 0.1, F + 1.36, s * (dz + 0.04)), { mat: MAT.VARNISH, room });
    G.tube([V3(wx - 0.19, F + 1.43, s * (dz - 0.36)), V3(wx - 0.19, F + 1.43, s * (dz + 0.44))], 0.008, 6, { mat: MAT.BRASS, p1: 0.8, room });
    const za = Math.min(s * (dz - 0.34), s * (dz + 0.2)), zc = Math.max(s * (dz - 0.34), s * (dz + 0.2));
    this.bookRow(G, wx - 0.1, F + 1.374, za, zc, room, 40 + who);
    G.box(0.44, 0.035, 0.72, mT(wx - 0.23, F + 0.77, s * dz), { mat: MAT.VARNISH, room });
    for (const e of [-0.3, 0.3]) G.tube([V3(wx - 0.36, F + 0.755, s * (dz + e)), V3(wx - 0.02, F + 0.47, s * (dz + e))], 0.013, 6, { mat: MAT.IRON, room });
    const top = F + 0.789;
    Props.candle(G, V3(wx - 0.16, top, s * (dz + 0.24)), room, 0.25 + 0.2 * who);
    if (who === 0) { Props.openBook(G, V3(wx - 0.27, top, s * (dz - 0.07)), 0.3, 0.2, 1.65, room, true); Props.inkwell(G, V3(wx - 0.12, top, s * (dz - 0.24)), room); Props.spectacles(G, V3(wx - 0.31, top, s * (dz + 0.17)), 0.7, room); }
    if (who === 1) { Props.pipe(G, V3(wx - 0.27, top + 0.012, s * (dz + 0.05)), 0.9, room); Props.mug(G, V3(wx - 0.18, top, s * (dz - 0.2)), room, TIN, 0.4, 1.3); }
    if (who === 2) { for (let k = 0; k < 4; k++) G.cyl(V3(wx - 0.36 + k * 0.07, top + 0.022, s * (dz - 0.26)), V3(wx - 0.34 + k * 0.07, top + 0.022, s * (dz + 0.12)), 0.021, 0.021, 14, { mat: MAT.PAPER, room }); Props.cap(G, V3(wx - 0.25, top, s * (dz + 0.14)), 2.1, room); }
    if (who === 3) { G.lathe([[0, 0], [0.13, 0.004], [0.15, 0.075], [0.157, 0.08], [0.14, 0.076], [0.112, 0.016], [0, 0.012]], 26, mT(wx - 0.24, top, s * (dz - 0.06)), { mat: MAT.PLAIN, tint: [0.6, 0.59, 0.52], p1: 0.16, room }); Props.jar(G, V3(wx - 0.13, top, s * (dz - 0.28)), room, [0.45, 0.4, 0.28], 0.13, 0.036); }
    // sea chest under the desk with its rope beckets
    const cz = dz + 0.04, cx = wx - 0.3;
    G.box(0.46, 0.34, 0.74, mT(cx, F + 0.17, s * cz), { mat: MAT.CRATE, room, tint: [[0.42, 0.55, 0.5], [0.62, 0.34, 0.22], [0.3, 0.36, 0.5], [0.55, 0.42, 0.26]][who] });
    G.box(0.49, 0.06, 0.77, mT(cx, F + 0.37, s * cz), { mat: MAT.BLACKWOOD, room, bevel: 0.014 });
    for (const e of [-0.26, 0.26]) G.box(0.475, 0.345, 0.035, mT(cx, F + 0.172, s * (cz + e)), { mat: MAT.IRON, room });
    for (const e of [-1, 1]) G.add(new THREE.TorusGeometry(0.075, 0.012, 6, 18, Math.PI), mAt(V3(cx, F + 0.26, s * cz + e * 0.385), Math.PI, 0, 0), { mat: MAT.HEMP, room });
    // boots kicked off, a coat on the after partition
    Props.boot(G, V3(bx0 + 1.05, F, s * (zf - 0.17)), 0.4 * s + who, room, who === 2);
    Props.boot(G, V3(bx0 + 1.28, F, s * (zf - 0.22)), -0.5 * s + who, room, false);
    this.oilskin(V3(xa + 0.1, F + 1.7, s * (FACE + 0.36)), room, [[0.12, 0.07, 0.016], [0.022, 0.024, 0.02], [0.018, 0.026, 0.045], [0.1, 0.06, 0.016]][who], Math.PI / 2);
    // letters and a stocking on the sole
    for (let k = 0; k < 3; k++) G.box(0.11, 0.003, 0.16, mAt(V3(xa + 0.7 + rnd() * 0.9, F + 0.006 + k * 0.002, s * (FACE + 0.35 + rnd() * 0.45)), 0, rnd() * 3), { mat: MAT.PAPER, room, bevel: 0 });
  }
};

Interior.prototype.clutterSaloon = function () {
  const room = ROOM.SALOON, G = this.geo(room);
  const tc = V3(-21.35, CABIN_FLOOR + 0.78, 0.2), y = tc.y + 0.001;
  for (let i = 0; i < 4; i++) {
    const px = tc.x - 0.75 + i * 0.5, pz = tc.z + (i % 2 ? 0.24 : -0.24);
    Props.plate(G, V3(px, y + 0.002, pz), 0.128, room, i === 2 ? 0 : 1 + (i % 2), 70 + i);
    Props.spoon(G, V3(px + 0.04, y + 0.03, pz + (i % 2 ? -0.1 : 0.1)), 0.4 + i * 1.9, room);
    if (i !== 1) Props.knife(G, V3(px - 0.2, y + 0.008, pz - 0.05), 1.45 + 0.2 * i, room);
    // napkin thrown down as the call came to shorten sail
    G.grid(10, 10, (a, b) => { const u = a / 10 - 0.5, v = b / 10 - 0.5; return { p: V3(px - 0.12 + u * 0.15, y + 0.012 + 0.028 * Math.max(0, vnoise2(u * 6 + i, v * 6, 3)), pz + (i % 2 ? 0.14 : -0.14) + v * 0.13), u, v }; }, { mat: MAT.FABRIC, room, tint: [0.6, 0.57, 0.47] });
  }
  Props.loaf(G, V3(tc.x - 0.2, y, tc.z + 0.02), 0.2, room);
  Props.knife(G, V3(tc.x + 0.08, y + 0.008, tc.z + 0.12), 3.5, room);
  Props.bottle(G, V3(tc.x + 0.35, y, tc.z - 0.05), room, [0.01, 0.038, 0.015], 0.3);
  Props.jar(G, V3(tc.x + 0.55, y, tc.z + 0.08), room, [0.5, 0.45, 0.3], 0.1, 0.038);
  // a wedge of cheese on a board
  G.box(0.24, 0.016, 0.17, mAt(V3(tc.x + 0.82, y + 0.008, tc.z - 0.04), 0, 0.3), { mat: MAT.CRATE, room });
  G.prism([V3(tc.x + 0.76, y + 0.018, tc.z - 0.08), V3(tc.x + 0.9, y + 0.018, tc.z - 0.04), V3(tc.x + 0.78, y + 0.018, tc.z + 0.02)], V3(0, 0.055, 0), { mat: MAT.PLAIN, tint: [0.62, 0.38, 0.07], p1: 0.55, room });
  Props.openBook(G, V3(tc.x - 0.88, y, tc.z + 0.12), 0.3, 0.2, 0.6, room, true);
  // bottle rack on the after bulkhead
  G.box(0.2, 0.04, 1.0, mT(-23.7, CABIN_FLOOR + 1.1, 0.9), { mat: MAT.VARNISH, room });
  G.tube([V3(-23.61, CABIN_FLOOR + 1.22, 0.4), V3(-23.61, CABIN_FLOOR + 1.22, 1.4)], 0.01, 6, { mat: MAT.BRASS, p1: 0.85, room });
  for (let i = 0; i < 6; i++) Props.bottle(G, V3(-23.7, CABIN_FLOOR + 1.12, 0.48 + i * 0.17), room, i % 3 === 0 ? [0.12, 0.045, 0.008] : [0.012, 0.04, 0.016], 0.24 + (i % 2) * 0.05);
};

Interior.prototype.clutterGalley = function () {
  const room = ROOM.GALLEY, G = this.geo(room);
  const Y = sheerY(5) + 0.168, inner = GALLEY_BOX.hz - 0.065;
  const top = Y - 0.013 + 0.875;
  const tz = inner - 0.36;
  // ---- the half-finished meal ----
  G.lathe([[0, 0], [0.05, 0], [0.095, 0.045], [0.108, 0.075], [0.1, 0.078], [0.085, 0.048], [0.046, 0.014], [0, 0.014]], 26, mT(3.98, top, tz - 0.1), { mat: MAT.PLAIN, tint: [0.52, 0.47, 0.36], p1: 0.25, room });
  G.add(new THREE.CircleGeometry(0.086, 24), mAt(V3(3.98, top + 0.048, tz - 0.1), -Math.PI / 2), { mat: MAT.PLAIN, tint: STEW, p1: 0.14, room });
  for (let i = 0; i < 9; i++) G.add(new THREE.IcosahedronGeometry(0.009 + ihash(i) * 0.008, 1), mT(3.98 + (ihash(i * 3) - 0.5) * 0.11, top + 0.052, tz - 0.1 + (ihash(i * 5) - 0.5) * 0.11), { mat: MAT.PLAIN, tint: i % 2 ? [0.45, 0.2, 0.05] : [0.5, 0.4, 0.2], p1: 0.24, room });
  Props.spoon(G, V3(4.0, top + 0.083, tz - 0.12), -0.5, room);
  Props.mug(G, V3(4.2, top, tz - 0.19), room, TIN, 0.5, 0.6);
  Props.plate(G, V3(3.78, top, tz + 0.06), 0.112, room, 1, 12);
  Props.loaf(G, V3(4.42, top, tz + 0.02), -0.12, room);
  Props.knife(G, V3(4.58, top + 0.006, tz - 0.17), 2.9, room);
  // chopping board with onion halves and peelings
  G.box(0.34, 0.025, 0.24, mAt(V3(4.82, top + 0.012, tz - 0.04), 0, -0.1), { mat: MAT.CRATE, room, tint: [1.2, 1.1, 0.9] });
  for (const [dx, dz] of [[-0.06, 0.03], [0.05, -0.04]]) { G.add(new THREE.SphereGeometry(0.038, 14, 10, 0, TAU, 0, Math.PI / 2), mT(4.82 + dx, top + 0.026, tz - 0.04 + dz), { mat: MAT.PLAIN, tint: [0.4, 0.15, 0.03], p1: 0.4, room }); }
  for (let i = 0; i < 9; i++) G.tube(volute(V3(4.74 + ihash(i) * 0.2, top + 0.029, tz - 0.13 + ihash(i + 4) * 0.2), V3(1, 0, 0), V3(0, 0, 1), 0.018 + ihash(i * 9) * 0.014, 0.7, 12, 1, i), 0.0028, 4, { mat: MAT.PLAIN, tint: [0.45, 0.26, 0.07], p1: 0.6, room });
  // stool shoved back from the table
  G.cyl(V3(3.55, Y + 0.44, tz - 0.62), V3(3.55, Y + 0.48, tz - 0.62), 0.17, 0.17, 20, { mat: MAT.CRATE, room });
  for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 0.4; G.cyl(V3(3.55 + Math.cos(a) * 0.17, Y, tz - 0.62 + Math.sin(a) * 0.17), V3(3.55 + Math.cos(a) * 0.1, Y + 0.45, tz - 0.62 + Math.sin(a) * 0.1), 0.022, 0.026, 8, { mat: MAT.VARNISH, room }); }
  // ladle standing in the big pot, a cloth over the stove rail
  G.tube([V3(6.77, Y + 0.96, -0.44), V3(6.62, Y + 1.24, -0.3), V3(6.60, Y + 1.27, -0.28)], 0.011, 8, { mat: MAT.IRON, room });
  G.grid(10, 14, (i, j) => { const u = i / 10, v = j / 14; const over = v < 0.2 ? (0.2 - v) * 0.4 : 0; return { p: V3(6.9 - 0.48 - 0.1 - 0.017 + over, Y + 0.862 - Math.max(0, v - 0.2) * 0.48, 0.45 + u * 0.28 + 0.014 * Math.sin(v * 9 + u * 7)), u, v }; }, { mat: MAT.FABRIC, room, tint: [0.35, 0.3, 0.22] });
  // spice and pickle jars along the dresser, sacks of flour and a basket of potatoes
  for (let i = 0; i < 8; i++) Props.jar(G, V3(2.75 + i * 0.12, Y + 1.58, inner - 0.12), room, [[0.35, 0.28, 0.14], [0.12, 0.17, 0.08], [0.45, 0.4, 0.3], [0.2, 0.07, 0.03]][i % 4], 0.1 + (i % 3) * 0.025, 0.043);
  G.box(1.05, 0.028, 0.16, mT(3.17, Y + 1.565, inner - 0.09), { mat: MAT.CRATE, room });
  for (const [x, z, s] of [[5.55, 1.72, 1.0], [5.95, 1.68, 0.86]]) G.add(new THREE.SphereGeometry(0.24, 22, 16), new THREE.Matrix4().compose(V3(x, Y + 0.24 * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, x, 0.08)), V3(0.85 * s, 1.12 * s, 0.82 * s)), { mat: MAT.BURLAP, room, tint: [1.55, 1.4, 1.12] });
  G.lathe([[0, 0.01], [0.17, 0.014], [0.215, 0.2], [0.228, 0.215], [0.2, 0.21], [0.16, 0.035], [0, 0.032]], 24, mT(3.45, Y, -1.55), { mat: MAT.BURLAP, room, tint: [0.75, 0.55, 0.3] });
  for (let i = 0; i < 22; i++) G.add(new THREE.IcosahedronGeometry(0.042, 1), new THREE.Matrix4().compose(V3(3.45 + (ihash(i) - 0.5) * 0.28, Y + 0.14 + (i % 3) * 0.035, -1.55 + (ihash(i + 31) - 0.5) * 0.28), new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 2, 0)), V3(1.2, 0.85, 0.95)), { mat: MAT.BURLAP, room, tint: [1.25, 0.85, 0.5] });
  // a net of onions and a string of dried fish swinging from the beams
  const net = new Geo();
  net.tube([V3(0, 0, 0), V3(0, -0.2, 0)], 0.006, 5, { mat: MAT.HEMP, room });
  for (let i = 0; i < 14; i++) net.add(new THREE.SphereGeometry(0.037, 12, 9), mT((ihash(i) - 0.5) * 0.12, -0.24 - (i % 5) * 0.045, (ihash(i + 8) - 0.5) * 0.12), { mat: MAT.PLAIN, tint: [0.38, 0.16, 0.035], p1: 0.42, room });
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; net.tube(spline([V3(0, -0.2, 0), V3(Math.cos(a) * 0.1, -0.3, Math.sin(a) * 0.1), V3(Math.cos(a + 0.7) * 0.09, -0.44, Math.sin(a + 0.7) * 0.09), V3(0, -0.5, 0)], 18), 0.0028, 4, { mat: MAT.HEMP, room }); }
  this.hanging(net.build(), V3(3.05, Y + 1.97, 0.55), 1, { room });
  const fish = new Geo();
  fish.tube([V3(0, 0, 0), V3(0, -0.12, 0)], 0.005, 5, { mat: MAT.HEMP, room });
  for (let i = 0; i < 4; i++) fish.add(new THREE.SphereGeometry(0.05, 14, 9), new THREE.Matrix4().compose(V3((i - 1.5) * 0.045, -0.23 - (i % 2) * 0.04, 0), new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), (i - 1.5) * 0.12), V3(0.38, 2.3, 0.2)), { mat: MAT.CREATURE, room, tint: [0.22, 0.18, 0.1] });
  this.hanging(fish.build(), V3(5.45, Y + 1.97, -0.35), 1, { room });
  // an apron on its hook and a broom in the corner
  this.hanging(Props.garmentGeo(room, [0.42, 0.39, 0.3], 0.46, 0.7, 5), V3(2.6, Y + 1.55, -1.1), 2, { room, limit: 0.25 });
  this.swing[this.swing.length - 1].yaw = Math.PI / 2;
  G.cyl(V3(2.62, Y + 0.18, 2.0), V3(2.5, Y + 1.45, 2.1), 0.016, 0.016, 8, { mat: MAT.SPAR, room });
  for (let i = 0; i < 40; i++) G.tube([V3(2.62, Y + 0.2, 2.0), V3(2.62 + (ihash(i) - 0.5) * 0.17, Y + 0.005, 2.0 + (ihash(i + 3) - 0.5) * 0.13)], 0.0035, 4, { mat: MAT.HEMP, room, tint: [1.2, 1.0, 0.6] });

  // ---- second pass: the galley of a ship three weeks out is never tidy ----
  const rg = mulberry32(4401), x0g = GALLEY_BOX.x0;
  // scullery table under the starboard windows, stacked with the washing-up
  G.box(1.3, 0.055, 0.55, mT(5.05, Y + 0.8, -1.9), { mat: MAT.CRATE, room });
  for (const dx of [-0.58, 0.58]) G.box(0.07, 0.78, 0.45, mT(5.05 + dx, Y + 0.39, -1.9), { mat: MAT.CRATE, room });
  G.box(1.15, 0.035, 0.42, mT(5.05, Y + 0.28, -1.9), { mat: MAT.CRATE, room, tint: [0.8, 0.75, 0.65] });
  const tb = Y + 0.828;
  for (let k = 0; k < 7; k++) Props.plate(G, V3(4.62 + (rg() - 0.5) * 0.014, tb + k * 0.017, -1.92 + (rg() - 0.5) * 0.014), 0.112, room, k === 6 ? 1 : 0, 40 + k);
  for (const [x, z, i] of [[4.86, -1.76, 0], [4.97, -2.02, 1], [5.09, -1.82, 2]]) Props.mug(G, V3(x, tb, z), room, i === 1 ? PEWTER : TIN, i === 2 ? 0.35 : 0, i * 2.1);
  G.lathe([[0, 0], [0.15, 0], [0.17, 0.075], [0.185, 0.082], [0.16, 0.084], [0.14, 0.016], [0, 0.014]], 26, mT(5.38, tb, -1.93), { mat: MAT.IRON, room });
  G.tube([V3(5.52, tb + 0.07, -1.93), V3(5.78, tb + 0.12, -1.86)], 0.014, 8, { mat: MAT.IRON, room });
  Props.bottle(G, V3(5.6, tb, -2.03), room, [0.05, 0.022, 0.006], 0.25);
  Props.knife(G, V3(5.15, tb + 0.006, -1.74), 0.35, room);
  G.add(new THREE.CylinderGeometry(0.13, 0.135, 0.085, 28, 1, false, 0.5, TAU - 0.9), mT(4.75, Y + 0.34, -1.9), { mat: MAT.PLAIN, tint: [0.55, 0.36, 0.075], p1: 0.52, room });
  for (let i = 0; i < 3; i++) G.lathe([[0, 0], [0.075, 0], [0.08, 0.15], [0.072, 0.155], [0.068, 0.02], [0, 0.018]], 18, mT(5.05 + i * 0.22, Y + 0.3, -1.9 + (i % 2 ? 0.07 : -0.05)), { mat: MAT.PLAIN, tint: i % 2 ? [0.1, 0.11, 0.1] : [0.35, 0.28, 0.15], p1: 0.32, p2: 0.5, room });
  // washing-up tub on the sole, with a rag dropped beside it
  bucketGeo(G, V3(4.15, Y, -1.28), [0.2, 0.13, 0.06], { room });
  for (let i = 0; i < 3; i++) G.add(new THREE.TorusGeometry(0.07, 0.008, 6, 20), mAt(V3(4.15 + (i - 1) * 0.05, Y + 0.25 + i * 0.008, -1.28 + (i % 2) * 0.05), Math.PI / 2 - 0.3 * i, i), { mat: MAT.PLAIN, tint: PEWTER, p1: 0.3, p2: 0.8, room });
  G.grid(8, 8, (i, j) => { const u = i / 8, v = j / 8; return { p: V3(3.82 + u * 0.3 + 0.03 * Math.sin(v * 9), Y + 0.012 + 0.016 * Math.abs(Math.sin(u * 11 + v * 5)), -1.12 + v * 0.22 + 0.025 * Math.sin(u * 7)), u: u * 0.3, v: v * 0.2 }; }, { mat: MAT.CLOTH, room, tint: [0.2, 0.17, 0.12], flip: true });
  // coal bin beside the range, heaped, with its scoop and the spill around it
  G.box(0.5, 0.34, 0.46, mT(7.22, Y + 0.17, 1.78), { mat: MAT.BLACKWOOD, room });
  for (let i = 0; i < 90; i++) {
    const on = i < 62;
    const x = on ? 7.22 + (rg() - 0.5) * 0.42 : 7.12 + (rg() - 0.7) * 0.6, z = on ? 1.78 + (rg() - 0.5) * 0.38 : 1.52 + (rg() - 0.8) * 0.45;
    G.add(new THREE.IcosahedronGeometry(on ? 0.035 + rg() * 0.025 : 0.01 + rg() * 0.015, 0), new THREE.Matrix4().compose(V3(x, Y + (on ? 0.34 + rg() * 0.07 * Math.max(0, 1 - Math.abs(x - 7.22) * 3) : 0.012), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rg() * 3, rg() * 3, rg() * 3)), V3(1, 0.75, 1)), { mat: MAT.PLAIN, tint: [0.008, 0.008, 0.009], p1: 0.38, room });
  }
  G.tube([V3(7.15, Y + 0.42, 1.68), V3(6.86, Y + 0.55, 1.52)], 0.014, 8, { mat: MAT.SPAR, room });
  // salt-beef harness cask with its lid askew, another sack of flour, a crate of bottles
  caskGeo(G, V3(6.45, Y, 1.74), 0.66, 0.27, 0.23, { room, seed: 19 });
  G.cyl(V3(6.38, Y + 0.675, 1.71), V3(6.39, Y + 0.705, 1.71), 0.235, 0.235, 22, { mat: MAT.CRATE, room });
  G.add(new THREE.SphereGeometry(0.2, 22, 14), new THREE.Matrix4().compose(V3(2.74, Y + 0.17, 0.82), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.14, 0.7, -0.1)), V3(0.82, 1.05, 0.95)), { mat: MAT.BURLAP, room, tint: [1.55, 1.4, 1.1] });
  G.box(0.5, 0.2, 0.36, mAt(V3(2.76, Y + 0.1, 0.12), 0, 0.07), { mat: MAT.CRATE, room });
  for (let i = 0; i < 6; i++) Props.bottle(G, V3(2.62 + (i % 3) * 0.14, Y + 0.12, 0.03 + Math.floor(i / 3) * 0.17), room, i % 2 ? [0.012, 0.04, 0.016] : [0.04, 0.018, 0.005], 0.24);
  // shelves of tins, jars, bottles and mugs on the after bulkhead
  for (let s = 0; s < 3; s++) {
    const yy = Y + 0.95 + s * 0.34;
    G.box(0.17, 0.028, 1.5, mT(x0g + 0.16, yy, 0.55), { mat: MAT.CRATE, room });
    G.tube([V3(x0g + 0.24, yy + 0.07, -0.2), V3(x0g + 0.24, yy + 0.07, 1.3)], 0.009, 6, { mat: MAT.VARNISH, room });
    for (let i = 0; i < 10; i++) {
      const z = -0.13 + i * 0.15 + (rg() - 0.5) * 0.03, kind = Math.floor(rg() * 4);
      if (kind === 0) Props.jar(G, V3(x0g + 0.155, yy + 0.016, z), room, [[0.3, 0.2, 0.09], [0.1, 0.15, 0.1], [0.4, 0.36, 0.28]][i % 3], 0.1 + rg() * 0.09, 0.04 + rg() * 0.016);
      else if (kind === 1) Props.bottle(G, V3(x0g + 0.155, yy + 0.016, z), room, rg() > 0.5 ? [0.012, 0.045, 0.018] : [0.05, 0.02, 0.005], 0.18 + rg() * 0.07);
      else if (kind === 2) { const hh_ = 0.1 + rg() * 0.08; G.cyl(V3(x0g + 0.155, yy + 0.016, z), V3(x0g + 0.155, yy + 0.016 + hh_, z), 0.052, 0.052, 18, { mat: MAT.PLAIN, tint: TIN, p1: 0.38, p2: 0.75, room }); G.cyl(V3(x0g + 0.155, yy + 0.016 + hh_, z), V3(x0g + 0.155, yy + 0.03 + hh_, z), 0.056, 0.054, 18, { mat: MAT.IRON, room }); }
      else Props.mug(G, V3(x0g + 0.16, yy + 0.016, z), room, TIN, 0, i);
    }
  }
  // butcher's block with the cleaver left in it
  G.cyl(V3(5.18, Y, 0.62), V3(5.18, Y + 0.62, 0.62), 0.23, 0.215, 26, { mat: MAT.SPAR, room });
  for (const yy of [0.12, 0.52]) G.add(new THREE.TorusGeometry(0.228, 0.012, 6, 30), mAt(V3(5.18, Y + yy, 0.62), Math.PI / 2), { mat: MAT.IRON, room });
  G.box(0.19, 0.11, 0.008, mAt(V3(5.14, Y + 0.665, 0.62), 0, 0.6, 0.24), { mat: MAT.PLAIN, tint: [0.3, 0.3, 0.31], p1: 0.22, p2: 0.95, room });
  G.tube([V3(5.215, Y + 0.71, 0.574), V3(5.35, Y + 0.745, 0.48)], 0.016, 8, { mat: MAT.CRATE, room, tint: [0.6, 0.45, 0.3] });
  for (let i = 0; i < 6; i++) G.add(new THREE.IcosahedronGeometry(0.018 + rg() * 0.018, 1), mT(5.1 + rg() * 0.18, Y + 0.636, 0.55 + rg() * 0.16), { mat: MAT.PLAIN, tint: [0.2, 0.055, 0.035], p1: 0.4, room });
  // a mop in the forward corner; chips by the woodpile and peelings underfoot
  G.cyl(V3(7.42, Y + 0.14, -1.05), V3(7.5, Y + 1.6, -1.18), 0.017, 0.017, 8, { mat: MAT.SPAR, room });
  for (let i = 0; i < 55; i++) G.tube([V3(7.42, Y + 0.17, -1.05), V3(7.39 + (rg() - 0.5) * 0.2, Y + 0.008, -1.05 + (rg() - 0.5) * 0.24)], 0.004, 4, { mat: MAT.HEMP, room, tint: [0.75, 0.72, 0.66] });
  for (let i = 0; i < 70; i++) { const near = i < 40; G.box(0.012 + rg() * 0.04, 0.005 + rg() * 0.006, 0.008 + rg() * 0.014, mAt(V3(near ? 6.2 + rg() * 0.75 : 3.4 + rg() * 2.4, Y + 0.005, near ? -1.45 + rg() * 0.4 : -0.9 + rg() * 2.2), 0, rg() * 3.1), { mat: near ? MAT.SPAR : MAT.PLAIN, tint: near ? [1, 0.9, 0.7] : [0.3, 0.17, 0.05], p1: 0.7, room, bevel: 0 }); }
  // cloths airing on a brass rail by the range
  G.tube([V3(6.12, Y + 1.66, -1.42), V3(6.12, Y + 1.66, -0.55)], 0.009, 6, { mat: MAT.BRASS, p1: 0.7, room });
  for (const [z, w, c] of [[-1.28, 0.3, [0.4, 0.36, 0.27]], [-0.84, 0.24, [0.24, 0.07, 0.05]]]) {
    this.hanging(Props.garmentGeo(room, c, w, 0.46, Math.round(z * 31 + 77)), V3(6.12, Y + 1.66, z), 2, { room, limit: 0.2 });
    this.swing[this.swing.length - 1].yaw = Math.PI / 2;
  }
  // hams in their cloths and strings of garlic swinging from the beams
  for (const [x, z, s] of [[3.5, -0.4, 1.0], [3.95, 0.95, 0.97]]) {
    const H = new Geo();
    H.tube([V3(0, 0, 0), V3(0, -0.14, 0)], 0.006, 5, { mat: MAT.HEMP, room });
    H.add(new THREE.SphereGeometry(0.115, 24, 16), new THREE.Matrix4().compose(V3(0, -0.4, 0), new THREE.Quaternion(), V3(1.05, 1.28, 0.78)), { mat: MAT.PLAIN, tint: [0.085, 0.026, 0.012], p1: 0.46, room });
    H.cyl(V3(0, -0.29, 0), V3(0.006, -0.17, 0), 0.062, 0.022, 14, { mat: MAT.PLAIN, tint: [0.105, 0.036, 0.016], p1: 0.5, room });
    H.cyl(V3(0.006, -0.175, 0), V3(0.008, -0.135, 0), 0.019, 0.024, 10, { mat: MAT.PLAIN, tint: [0.52, 0.45, 0.31], p1: 0.55, room });
    H.add(new THREE.TorusGeometry(0.029, 0.0045, 5, 18), mAt(V3(0.006, -0.19, 0), Math.PI / 2, 0, 0.2), { mat: MAT.HEMP, room });
    this.hanging(H.build(), V3(x, Y + 1.95 * s, z), 1, { room });
  }
  for (const [x, z] of [[4.55, -1.25], [2.75, 1.55]]) {
    const R_ = new Geo();
    R_.tube([V3(0, 0, 0), V3(0.01, -0.46, 0)], 0.006, 5, { mat: MAT.HEMP, room });
    for (let k = 0; k < 16; k++) R_.add(new THREE.SphereGeometry(0.03, 10, 8), mT(Math.cos(k * 2.4) * 0.032, -0.12 - k * 0.022, Math.sin(k * 2.4) * 0.032), { mat: MAT.PLAIN, tint: [0.55, 0.48, 0.36], p1: 0.55, room });
    this.hanging(R_.build(), V3(x, Y + 1.94, z), 1, { room });
  }
};

Interior.prototype.clutterFocsle = function () {
  const room = ROOM.FOCSLE, G = this.geo(room);
  const fy = x => focsFloor(x);
  const chestTop = i => { const x = 22.9 + i * 0.9, s = i % 2 ? 1 : -1; return V3(x, fy(x) + 0.372, s * (innerHalf(x, fy(x) + 0.3, 0.26) - 0.34)); };
  // supper abandoned on the mess table
  const ty = fy(27.4) + 0.749;
  Props.plate(G, V3(27.55, ty, 0.26), 0.11, room, 1, 31); Props.plate(G, V3(27.15, ty, -0.0), 0.11, room, 1, 32);
  Props.spoon(G, V3(27.56, ty + 0.028, 0.17), 0.9, room); Props.knife(G, V3(27.08, ty + 0.006, 0.2), -0.4, room);
  Props.candle(G, V3(27.75, ty, 0.04), room, 0.85); Props.mug(G, V3(26.98, ty, 0.3), room, TIN, 0.3, 4);
  // a hand of cards left face down and the rest fanned on a chest
  const c1 = chestTop(1);
  for (let i = 0; i < 16; i++) {
    const hand = i < 5, other = i >= 5 && i < 10;
    const p = V3(c1.x - 0.2 + (hand ? i * 0.025 : other ? 0.34 + (i - 5) * 0.02 : 0.15 + ihash(i) * 0.06), c1.y + 0.001 + i * 0.0006, c1.z + (hand ? -0.1 : other ? 0.08 : ihash(i + 2) * 0.07 - 0.03));
    const m = mAt(p, 0, (ihash(i + 7) - 0.5) * (hand || other ? 0.5 : 2.4));
    G.box(0.058, 0.0012, 0.088, m, { mat: MAT.PLAIN, room, tint: i % 4 === 0 ? [0.62, 0.58, 0.47] : [0.16, 0.025, 0.022], p1: 0.55, bevel: 0 });
    if (i % 4 === 0) for (let k = 0; k < 3; k++) G.add(new THREE.CircleGeometry(0.0075, 6), m.clone().multiply(mT(0, 0.0009, -0.024 + k * 0.024)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)), { mat: MAT.PLAIN, room, tint: [0.3, 0.01, 0.008], p1: 0.6 });
  }
  // a concertina
  {
    const c = chestTop(3).add(V3(0.02, 0.085, 0));
    const hex = r => Array.from({ length: 6 }, (_, k) => [Math.cos(k / 6 * TAU) * r, Math.sin(k / 6 * TAU) * r]);
    for (let i = 0; i < 11; i++) { const r = i % 2 ? 0.078 : 0.066; G.prism(hex(r).map(([a, b]) => V3(c.x - 0.085 + i * 0.0155, c.y + a, c.z + b)), V3(0.0155, 0, 0), { mat: MAT.LEATHER, room, tint: i % 2 ? [0.012, 0.008, 0.006] : [0.07, 0.012, 0.008] }); }
    for (const s of [-1, 1]) { G.prism(hex(0.086).map(([a, b]) => V3(c.x + s * 0.1, c.y + a, c.z + b)), V3(s * 0.035, 0, 0), { mat: MAT.VARNISH, room }); for (let k = 0; k < 10; k++) G.add(new THREE.SphereGeometry(0.0062, 8, 6), mT(c.x + s * 0.137, c.y - 0.035 + (k % 4) * 0.024, c.z - 0.026 + Math.floor(k / 4) * 0.026), { mat: MAT.PLAIN, tint: [0.66, 0.63, 0.55], p1: 0.25, room }); }
  }
  Props.pipe(G, chestTop(2).add(V3(0.1, 0.0, 0.05)), 1.1, room);
  Props.mug(G, chestTop(0).add(V3(-0.18, 0.0, 0.04)), room, TIN, 0.0, 1.5);
  Props.openBook(G, chestTop(4).add(V3(0.0, 0.0, 0.0)), 0.24, 0.17, 0.4, room, true);
  // sea boots every which way
  for (const [x, z, a, fall] of [[23.35, -0.1, 0.4, false], [23.5, 0.1, 0.9, false], [26.65, -0.35, 2.6, true], [24.7, 0.62, -1.2, true], [27.9, -1.05, 3.4, false]]) Props.boot(G, V3(x, fy(x) + (fall ? 0.068 : 0.012), z), a, room, fall);
  // kit bags and clothes drying, all swinging with her
  for (const [x, z, i] of [[22.7, 2.35, 0], [28.3, -1.55, 1], [28.25, 1.55, 2], [22.65, -2.35, 3]]) this.hanging(Props.seabagGeo(room, [[0.55, 0.5, 0.38], [0.3, 0.3, 0.27], [0.62, 0.55, 0.4]][i % 3], i * 13 + 1), V3(x, focsCeil(x) - 0.14, clamp(z, -innerHalf(x, fy(x) + 1.2, 0.45), innerHalf(x, fy(x) + 1.2, 0.45))), 2, { room, limit: 0.3 });
  const lx = 22.75, lineY = focsCeil(lx) - 0.2;
  G.tube(catenary(V3(lx, lineY + 0.06, innerHalf(lx, lineY, 0.3)), V3(lx, lineY + 0.06, 0.02), 0.06, 16), 0.006, 5, { mat: MAT.HEMP, room });
  for (const [z, w, h, tint] of [[1.75, 0.4, 0.55, [0.016, 0.025, 0.045]], [1.2, 0.34, 0.44, [0.2, 0.03, 0.022]], [0.52, 0.14, 0.36, [0.3, 0.25, 0.16]], [0.31, 0.14, 0.34, [0.3, 0.25, 0.16]]]) {
    this.hanging(Props.garmentGeo(room, tint, w, h, Math.round(z * 31) + 90), V3(lx, lineY - 0.0, z), 2, { room, limit: 0.35 });
    this.swing[this.swing.length - 1].yaw = Math.PI / 2;
  }
  // a half-finished bit of ropework on the deck with its fid and knife
  Props.coil(G, V3(26.9, fy(26.9), 1.0), 0.16, 4, 0.012, room, 17);
  G.cyl(V3(26.65, fy(26.65) + 0.02, 0.78), V3(26.86, fy(26.86) + 0.02, 0.72), 0.018, 0.003, 10, { mat: MAT.VARNISH, room });
  Props.knife(G, V3(26.62, fy(26.62) + 0.008, 0.92), 0.3, room);
};

Interior.prototype.clutterHold = function () {
  const room = ROOM.HOLD, G = this.geo(room);
  const F = HOLD_FLOOR;
  // spare sails rolled and stropped
  for (let i = 0; i < 3; i++) {
    const z = -(innerHalf(-3, -2.6, 0.75)) + i * 0.1, y = F + 0.34 + i * 0.5;
    const pts = []; for (let k = 0; k <= 24; k++) pts.push(V3(-5.4 + k * 0.23, y + 0.02 * Math.sin(k * 1.1 + i), z + 0.04 * Math.sin(k * 0.7 + i * 2)));
    G.tube(pts, (t, k) => (0.23 - i * 0.025) * (1 + 0.1 * Math.sin(k * 2.2 + i) - (k % 5 === 0 ? 0.16 : 0)), 18, { mat: MAT.CANVAS, room, tint: [0.55, 0.5, 0.4] });
    for (let k = 0; k <= 24; k += 5) G.add(new THREE.TorusGeometry((0.23 - i * 0.025) * 0.87, 0.016, 7, 28), mAt(pts[k], 0, Math.PI / 2), { mat: MAT.HEMP, room });
  }
  // spare spars lashed along the other side
  for (let i = 0; i < 4; i++) { const z = innerHalf(-4, -3.3, 0.5) - i * 0.27, y = F + 0.17 + (i % 2) * 0.05; G.cyl(V3(-8.6, y, z), V3(0.2, y, z - 0.05), 0.12 - i * 0.008, 0.085, 16, { mat: MAT.SPAR, room }); for (const x of [-7.5, -4.2, -0.9]) G.add(new THREE.TorusGeometry(0.128, 0.016, 7, 24), mAt(V3(x, y, z), 0, Math.PI / 2), { mat: MAT.HEMP, room }); }
  // coils of spare hawser
  Props.coil(G, V3(15.4, F + 0.02, -1.35), 0.62, 7, 0.052, room, 3);
  Props.coil(G, V3(17.2, F + 0.02, -0.7), 0.44, 6, 0.036, room, 9);
  Props.coil(G, V3(-8.2, F + 0.02, 0.7), 0.4, 9, 0.026, room, 21);
  // tar barrels weeping at the seams
  for (const [x, z] of [[14.7, 2.35], [15.55, 2.28]]) {
    caskGeo(G, V3(x, F + 0.03, z), 0.9, 0.37, 0.31, { room, seed: x * 3, tint: [0.32, 0.3, 0.28] });
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (ihash(k + x * 9) - 0.5) * 1.9, y0 = F + 0.9 - ihash(k) * 0.1, len = 0.2 + ihash(k * 7) * 0.5; G.tube([V3(x + Math.cos(a) * 0.325, y0, z + Math.sin(a) * 0.325), V3(x + Math.cos(a) * 0.378, y0 - len * 0.55, z + Math.sin(a) * 0.378), V3(x + Math.cos(a) * 0.365, y0 - len, z + Math.sin(a) * 0.365)], t => 0.006 + 0.006 * t * t, 6, { mat: MAT.PLAIN, tint: [0.006, 0.0045, 0.003], p1: 0.07, room }); }
    G.add(new THREE.CircleGeometry(0.46, 28), mAt(V3(x, F + 0.022, z), -Math.PI / 2), { mat: MAT.PLAIN, tint: [0.012, 0.009, 0.006], p1: 0.09, room });
  }
  // the carpenter's chest left open with the tools out
  const t = V3(-0.4, F, -2.0);
  G.box(0.82, 0.32, 0.4, mT(t.x, t.y + 0.17, t.z), { mat: MAT.CRATE, room, tint: [0.6, 0.62, 0.6] });
  G.box(0.82, 0.36, 0.045, mAt(V3(t.x, t.y + 0.48, t.z - 0.26), -0.35), { mat: MAT.CRATE, room, tint: [0.6, 0.62, 0.6] });
  for (const x of [-0.39, 0.39]) G.box(0.04, 0.34, 0.42, mT(t.x + x, t.y + 0.17, t.z), { mat: MAT.IRON, room });
  G.cyl(V3(t.x + 0.55, F + 0.05, t.z + 0.45), V3(t.x + 0.9, F + 0.05, t.z + 0.38), 0.022, 0.022, 10, { mat: MAT.SPAR, room });
  G.box(0.1, 0.1, 0.19, mAt(V3(t.x + 0.93, F + 0.06, t.z + 0.375), 0, 0.2), { mat: MAT.CRATE, room, tint: [0.7, 0.5, 0.35] });
  G.prism([V3(t.x - 0.3, F + 0.012, t.z + 0.52), V3(t.x + 0.28, F + 0.012, t.z + 0.62), V3(t.x + 0.28, F + 0.012, t.z + 0.66), V3(t.x - 0.3, F + 0.012, t.z + 0.66)], V3(0, 0.003, 0), { mat: MAT.PLAIN, tint: [0.2, 0.21, 0.22], p1: 0.35, p2: 0.9, room });
  G.add(new THREE.TorusGeometry(0.07, 0.022, 8, 20, Math.PI * 1.5), mAt(V3(t.x + 0.36, F + 0.04, t.z + 0.65), Math.PI / 2, 0.5), { mat: MAT.CRATE, room, tint: [0.65, 0.45, 0.3] });
  for (let i = 0; i < 260; i++) G.box(0.015 + ihash(i) * 0.05, 0.003, 0.008 + ihash(i + 1) * 0.01, mAt(V3(t.x + (ihash(i + 2) - 0.35) * 1.5, F + 0.006, t.z + 0.35 + (ihash(i + 3) - 0.5) * 0.6), 0, ihash(i + 4) * 6), { mat: MAT.SPAR, room, bevel: 0 });
  // chain ranged in the cable tier forward
  const pile = []; for (let i = 0; i < 260; i++) { const a = i * 0.37, r = 0.2 + 0.72 * Math.abs(Math.sin(i * 0.113)); pile.push(V3(21.4 + Math.cos(a) * r * 0.9, F + 0.06 + Math.floor(i / 55) * 0.08 + 0.03 * Math.sin(i), Math.sin(a) * r * 0.8)); }
  buildChain(G, pile, 0.08);
  for (let i = 0; i < G.count; i++) if (G.a[i * 4 + 1] === 0) G.a[i * 4 + 1] = room;
  // nets of provisions slung clear of the rats
  for (const [x, z, n] of [[-2.2, 2.2, 9], [14.0, -2.3, 12]]) {
    const net = new Geo();
    net.tube([V3(0, 0, 0), V3(0, -0.5, 0)], 0.011, 6, { mat: MAT.HEMP, room });
    for (let i = 0; i < n; i++) net.add(new THREE.SphereGeometry(0.095, 14, 10), mT((ihash(i + x) - 0.5) * 0.34, -0.62 - (i % 4) * 0.095, (ihash(i + z) - 0.5) * 0.34), { mat: MAT.PLAIN, tint: i % 3 ? [0.16, 0.24, 0.08] : [0.45, 0.2, 0.04], p1: 0.6, room });
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; net.tube(spline([V3(0, -0.5, 0), V3(Math.cos(a) * 0.25, -0.7, Math.sin(a) * 0.25), V3(Math.cos(a + 0.8) * 0.22, -0.98, Math.sin(a + 0.8) * 0.22), V3(0, -1.08, 0)], 18), 0.0055, 5, { mat: MAT.HEMP, room }); }
    this.hanging(net.build(), V3(x, holdCeil(x) - 0.1, z), 2, { room, limit: 0.3 });
  }
};

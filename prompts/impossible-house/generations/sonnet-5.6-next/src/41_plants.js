// ---------------------------------------------------------------- planting
function leafGeometry(width = 0.3, fold = 0.32, curl = 0.16, rows = 5) {
  const pos = [], nrm = [], idx = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    const w = width * Math.pow(Math.sin(Math.PI * Math.min(0.98, t * 0.94 + 0.03)), 0.75);
    const bend = -curl * t * t;
    for (const s of [-1, 0, 1]) {
      pos.push(s * w, t, Math.abs(s) * w * fold + bend);
      const n = V3(-s * fold, curl * 2 * t * 0.5, 1).normalize();
      nrm.push(n.x, n.y, n.z);
    }
  }
  for (let j = 0; j < rows; j++) for (let s = 0; s < 2; s++) {
    const a = j * 3 + s, b = a + 1, c = a + 3, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  const col = new Float32Array(pos.length).fill(1);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
function bractGeometry() {                    // three papery bougainvillea bracts around a pale eye
  const leaf = leafGeometry(0.42, 0.2, 0.05, 3);
  const pos = [], nrm = [], col = [], idx = [];
  const p = V3(), n = V3();
  for (let k = 0; k < 3; k++) {
    const m = M4().makeRotationZ((k / 3) * TAU).multiply(M4().makeRotationX(0.55));
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const base = pos.length / 3;
    const a = leaf.attributes.position, b = leaf.attributes.normal;
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i).applyMatrix4(m); n.fromBufferAttribute(b, i).applyMatrix3(nm).normalize();
      pos.push(p.x, p.y, p.z); nrm.push(n.x, n.y, n.z); col.push(1, 1, 1);
    }
    for (const i of leaf.index.array) idx.push(base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
function fruitGeometry() {
  const g = new GB();
  g.lathe([[0.001, -0.62], [0.07, -0.55], [0.15, -0.5], [0.34, -0.3], [0.4, 0], [0.34, 0.3], [0.14, 0.5], [0.06, 0.55], [0.001, 0.62]], 12);
  const geo = g.geometry();
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.count * 3).fill(1), 3));
  return geo;
}

// Collects instances for one cell, then emits one InstancedMesh per leaf shape.
class Garden {
  constructor(cell, seed = 1) { this.cell = cell; this.r = rng(seed); this.leaves = []; this.bracts = []; this.fruit = []; this.blades = []; }
  add(list, p, dir, up, size, color, o = {}) {
    // orient the leaf: +y along dir, +z roughly toward up
    const y = dir.clone().normalize();
    let z = up.clone().sub(y.clone().multiplyScalar(up.dot(y)));
    if (z.lengthSq() < 1e-4) z = V3(1, 0, 0).sub(y.clone().multiplyScalar(y.x));
    z.normalize();
    const x = y.clone().cross(z);
    const m = M4().makeBasis(x, y, z).scale(V3(size, size, size));
    m.setPosition(p);
    if (this.m) m.premultiply(this.m);              // plants that grow under another gravity
    list.push({ m, c: rgb(color), sway: o.sway ?? 1, phase: o.phase ?? this.r() * TAU, trans: o.trans ?? 0.55 });
  }
  randomDir() {
    const u = this.r() * 2 - 1, a = this.r() * TAU, s = Math.sqrt(1 - u * u);
    return V3(s * Math.cos(a), u, s * Math.sin(a));
  }
  leaf(p, dir, size, color, o) { this.add(this.leaves, p, dir, V3(this.r.range(-0.4, 0.4), 1, this.r.range(-0.4, 0.4)), size, color, o); }
  cluster(p, radius, n, size, colors, o = {}) {
    for (let i = 0; i < n; i++) {
      const d = this.randomDir();
      const q = p.clone().addScaledVector(d, radius * Math.pow(this.r(), 0.45));
      const dir = d.clone().multiplyScalar(0.7).add(this.randomDir()).add(V3(0, -0.25, 0));
      this.leaf(q, dir, size * this.r.range(0.7, 1.25), jitterColor(this.r.pick(colors), this.r, 0.14), o);
    }
  }
  blooms(p, radius, n, size, colors, normal, o = {}) {
    for (let i = 0; i < n; i++) {
      const d = this.randomDir();
      const q = p.clone().addScaledVector(d, radius * Math.pow(this.r(), 0.5));
      const face = (normal || d).clone().add(this.randomDir().multiplyScalar(0.7)).normalize();
      const side = this.randomDir().cross(face).normalize();
      this.add(this.bracts, q, side, face, size * this.r.range(0.75, 1.2), jitterColor(this.r.pick(colors), this.r, 0.12), Object.assign({ trans: 0.65 }, o));
    }
  }
  lemon(p, size = 0.075, color = '#f2c418') {
    const d = this.randomDir().multiplyScalar(0.35).add(V3(0, 1, 0));
    this.add(this.fruit, p, d, this.randomDir(), size, jitterColor(color, this.r, 0.1), { sway: 0.55, trans: 0.12 });
  }
  blade(base, dir, len, color, width = 1, o = {}) {
    const d = dir.clone().normalize();
    const side = d.clone().cross(V3(0, 1, 0));
    const up = side.lengthSq() < 1e-4 ? V3(0, 0, 1) : side.cross(d).normalize();
    this.add(this.blades, base, d, up, len, color, Object.assign({ sway: 0.7 }, o));
    if (width !== 1) { const it = this.blades[this.blades.length - 1]; const s = V3(), q = new THREE.Quaternion(), t = V3(); it.m.decompose(t, q, s); it.m.compose(t, q, V3(len * width, len, len)); }
  }
  branch(g, pts, r0, r1, color = '#5d4630') {
    g.mat(MAT.WOOD, color, 0.95);
    const curve = new THREE.CatmullRomCurve3(pts);
    g.tube(curve.getPoints(Math.max(6, pts.length * 5)), (s) => lerp(r0, r1, s), 7);
  }
  lemonTree(g, x, y, z, s = 1, nLeaf = 2600, nLemon = 26) {
    const r = this.r;
    const base = V3(x, y, z);
    const P = (dx, dy, dz) => base.clone().add(V3(dx * s, dy * s, dz * s));
    const fork = P(r.range(-0.08, 0.08), 1.15, r.range(-0.08, 0.08));
    this.branch(g, [P(0, 0, 0), P(0.05, 0.5, -0.03), P(-0.03, 0.85, 0.02), fork], 0.085 * s, 0.062 * s);
    const tips = [];
    const nb = 6;
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * TAU + r.range(-0.3, 0.3), reach = r.range(0.45, 0.8);
      const mid = fork.clone().add(V3(Math.cos(a) * reach * 0.55 * s, r.range(0.25, 0.55) * s, Math.sin(a) * reach * 0.55 * s));
      const tip = fork.clone().add(V3(Math.cos(a) * reach * s, r.range(0.5, 1.15) * s, Math.sin(a) * reach * s));
      this.branch(g, [fork, mid, tip], 0.042 * s, 0.012 * s);
      tips.push(tip, mid.clone().lerp(tip, 0.4).add(V3(0, 0.15 * s, 0)));
    }
    tips.push(fork.clone().add(V3(0, 1.15 * s, 0)), fork.clone().add(V3(0, 0.75 * s, 0)));
    this.branch(g, [fork, tips[tips.length - 1], tips[tips.length - 2]], 0.04 * s, 0.01 * s);
    const greens = ['#3f6e23', '#4f8128', '#2f581d', '#6a9a30', '#476f1f'];
    const per = Math.floor(nLeaf / tips.length);
    for (const t of tips) {
      this.cluster(t, r.range(0.3, 0.46) * s, per, 0.105 * s, greens, { sway: 1.0, phase: r() * TAU });
      for (let k = 0; k < Math.ceil(nLemon / tips.length); k++) {
        const d = this.randomDir(); d.y = -Math.abs(d.y) * 0.6;
        this.lemon(t.clone().addScaledVector(d.normalize(), r.range(0.28, 0.42) * s), r.range(0.062, 0.085) * s, r() < 0.15 ? '#c8c91e' : '#f6c617');
      }
    }
  }
  // Climbing bougainvillea: stems follow `paths` (arrays of points on a wall), flowers bloom around them.
  bougainvillea(g, paths, normal, o = {}) {
    const r = this.r;
    const pinks = o.colors || ['#d9207a', '#e8348c', '#c4146a', '#ef4f96', '#b51668'];
    const greens = ['#3d6a22', '#52802a', '#2e5319'];
    for (const path of paths) {
      const curve = new THREE.CatmullRomCurve3(path);
      this.branch(g, path, 0.045, 0.008, '#6a5138');
      const L = curve.getLength();
      const n = Math.ceil(L * (o.density || 9));
      for (let i = 0; i < n; i++) {
        const t = (i + r()) / n;
        const grow = smooth(0.12, 0.5, t) * (o.spread || 1);
        if (r() > 0.28 + grow * 0.72) continue;
        const p = curve.getPointAt(Math.min(1, t));
        p.addScaledVector(normal, r.range(0.03, 0.22));
        p.add(V3(r.range(-0.22, 0.22), r.range(-0.24, 0.12), r.range(-0.22, 0.22)).multiplyScalar(0.4 + grow).multiply(V3(1 - Math.abs(normal.x), 1, 1 - Math.abs(normal.z))));
        if (r() < 0.55 * grow + 0.04) this.blooms(p, 0.17, o.bloomCount || 20, 0.052, pinks, normal, { sway: 0.55 });
        this.cluster(p, 0.18, o.leafCount || 9, 0.075, greens, { sway: 0.5 });
      }
    }
  }
  // Trailing vine hanging from a ledge.
  trail(g, from, len, n = 60, color = ['#46742a', '#5a8a30']) {
    const r = this.r;
    const pts = [from.clone()];
    let p = from.clone();
    for (let i = 1; i <= 6; i++) { p = p.clone().add(V3(r.range(-0.07, 0.07), -len / 6, r.range(-0.07, 0.07))); pts.push(p); }
    this.branch(g, pts, 0.008, 0.003, '#4a5a24');
    const curve = new THREE.CatmullRomCurve3(pts);
    for (let i = 0; i < n; i++) {
      const t = r();
      this.cluster(curve.getPointAt(t), 0.08, 2, 0.065, color, { sway: 0.4 + t * 1.4 });
    }
  }
  fern(g, x, y, z, s = 1, potColor = PAL.terra) {
    pot(g, x, y, z, 0.17 * s, 0.26 * s, potColor);
    const r = this.r;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + r.range(-0.2, 0.2), el = r.range(0.25, 1.25);
      let p = V3(x, y + 0.25 * s, z);
      let d = V3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
      const len = r.range(0.32, 0.55) * s;
      for (let k = 0; k < 8; k++) {
        const next = p.clone().addScaledVector(d, len / 8);
        const side = d.clone().cross(V3(0, 1, 0)).normalize();
        const col = jitterColor(k < 4 ? '#3f6f26' : '#5d902f', r, 0.12);
        for (const sg of [-1, 1]) this.leaf(next, side.clone().multiplyScalar(sg).addScaledVector(d, 0.7), 0.1 * s * (1 - k / 10), col, { sway: 0.2 + k * 0.08 });
        p = next; d = d.clone().add(V3(0, -0.2, 0)).normalize();
      }
    }
  }
  geranium(g, x, y, z, s = 1, flower = '#d92b2b', potColor = PAL.terra) {
    pot(g, x, y, z, 0.14 * s, 0.22 * s, potColor);
    const r = this.r;
    const c = V3(x, y + 0.32 * s, z);
    this.cluster(c, 0.17 * s, 120, 0.075 * s, ['#4d7a2b', '#3d6822', '#628e35'], { sway: 0.35 });
    for (let i = 0; i < 7; i++) {
      const p = c.clone().add(V3(r.range(-0.15, 0.15) * s, r.range(0.07, 0.2) * s, r.range(-0.15, 0.15) * s));
      this.blooms(p, 0.04 * s, 11, 0.027 * s, [flower], V3(0, 1, 0), { sway: 0.5 });
    }
  }
  spiky(g, x, y, z, s = 1, color = '#5f8a72', potColor = '#c9a77c') {     // agave in a low pot
    pot(g, x, y, z, 0.2 * s, 0.22 * s, potColor);
    const r = this.r;
    for (let i = 0; i < 34; i++) {
      const a = i * 2.39996, el = 0.35 + (i / 34) * 1.1;
      const d = V3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
      this.blade(V3(x, y + 0.21 * s, z), d, r.range(0.28, 0.46) * s, jitterColor(color, r, 0.12), 0.55, { sway: 0.08, trans: 0.15 });
    }
  }
  cypress(g, x, y, z, h = 3.4, n = 1500) {
    const r = this.r;
    g.mat(MAT.WOOD, '#4e3a27', 0.95); g.cyl(x, y, z, 0.07, h * 0.35, 8);
    for (let i = 0; i < n; i++) {
      const t = Math.pow(r(), 0.85);
      const rad = 0.34 * Math.sin(Math.PI * Math.min(0.97, t * 0.82 + 0.14)) * (h / 3.4);
      const a = r() * TAU, k = Math.pow(r(), 0.3);
      const p = V3(x + Math.cos(a) * rad * k, y + 0.45 + t * (h - 0.45), z + Math.sin(a) * rad * k);
      this.leaf(p, V3(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35), 0.17 * r.range(0.7, 1.2), jitterColor(r.pick(['#24421c', '#2f5222', '#1c351a']), r, 0.12), { sway: 0.18 + t * 0.5, trans: 0.25 });
    }
  }
  build(sway = 0.011) {
    const c = this.cell;
    c.foliage(leafGeometry(0.3, 0.3, 0.18), this.leaves, { sway });
    c.foliage(bractGeometry(), this.bracts, { sway });
    c.foliage(fruitGeometry(), this.fruit, { sway });
    c.foliage(leafGeometry(0.2, 0.55, 0.12, 5), this.blades, { sway: sway * 0.5 });
  }
}

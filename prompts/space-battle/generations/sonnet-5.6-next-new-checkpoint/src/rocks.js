// ---------------------------------------------------------------------------
// rocks.js — ring ice: faceted, cratered boulders (several base shapes,
// instanced) and a general closed-form debris field (hull plates, nacre shards,
// ice fragments) that keeps its velocity and tumbles.
// ---------------------------------------------------------------------------
function noise3js(x, y, z, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const f = (t) => t * t * (3 - 2 * t);
  const h = (a, b, c) => hashI(a * 1619 + b * 31337 + c * 6971, seed) * 2 - 1;
  const u = f(xf), v = f(yf), w = f(zf);
  return lerp(
    lerp(lerp(h(xi, yi, zi), h(xi + 1, yi, zi), u), lerp(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
    lerp(lerp(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), lerp(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w);
}

function buildBoulderGeometry(seed, detail) {
  const rng = makeRng(seed * 77 + 5);
  const src = new THREE.IcosahedronGeometry(1, detail);
  const pos = src.attributes.position;
  const planes = [];
  for (let i = 0; i < 16; i++) planes.push({ n: rng.sphere(), d: rng.range(0.6, 0.99) });
  const craters = [];
  for (let i = 0; i < 9; i++) craters.push({ c: rng.sphere(), r: rng.range(0.12, 0.45) });
  const stretch = V3(rng.range(0.75, 1.35), rng.range(0.6, 1.0), rng.range(0.75, 1.2));
  const out = new Float32Array(pos.count * 3);
  const p = V3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).normalize();
    let r = 1 + 0.30 * noise3js(p.x * 1.7, p.y * 1.7, p.z * 1.7, seed) + 0.12 * noise3js(p.x * 4.1, p.y * 4.1, p.z * 4.1, seed + 1)
      + 0.026 * noise3js(p.x * 9.5, p.y * 9.5, p.z * 9.5, seed + 2) + 0.006 * noise3js(p.x * 21, p.y * 21, p.z * 21, seed + 3);
    for (const c of craters) {
      const d = p.distanceTo(c.c) / c.r;
      if (d < 1.35) r += -0.16 * c.r * (1 - Math.min(1, d * d)) + 0.05 * c.r * Math.exp(-(((d - 1) / 0.18) ** 2));
    }
    const q = p.clone().multiplyScalar(r);
    // fracture faces
    for (const pl of planes) {
      const e = q.dot(pl.n) - pl.d;
      if (e > 0) q.addScaledVector(pl.n, -e * 0.93);
    }
    q.multiply(stretch);
    out.set([q.x, q.y, q.z], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  // non-indexed icosphere: compute flat-ish normals, then average for coincident vertices
  const key = (i) => `${out[i * 3].toFixed(4)},${out[i * 3 + 1].toFixed(4)},${out[i * 3 + 2].toFixed(4)}`;
  const acc = new Map();
  const a = V3(), b = V3(), c = V3(), n = V3();
  const face = [];
  for (let t = 0; t < pos.count; t += 3) {
    a.fromArray(out, t * 3); b.fromArray(out, t * 3 + 3); c.fromArray(out, t * 3 + 6);
    n.crossVectors(b.sub(a), c.sub(a));
    face.push(n.clone().normalize());
    for (let k = 0; k < 3; k++) {
      const id = key(t + k);
      if (!acc.has(id)) acc.set(id, V3());
      acc.get(id).add(n);
    }
  }
  const nrm = new Float32Array(pos.count * 3), data = new Float32Array(pos.count * 4), tile = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const s = acc.get(key(i)).clone().normalize();
    const f = face[Math.floor(i / 3)];
    // keep hard edges where the surface folds sharply
    const m = s.dot(f) > 0.86 ? s.lerp(f, 0.15).normalize() : f.clone().lerp(s, 0.3).normalize();
    nrm.set([m.x, m.y, m.z], i * 3);
    data.set([MAT.ICE, 0, 0, 0], i * 4);
    tile.set([500, 500, 1000, 1000], i * 4);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('aData', new THREE.BufferAttribute(data, 4));
  g.setAttribute('aTile', new THREE.BufferAttribute(tile, 4));
  return g;
}

let BOULDERS = null;
function boulderLibrary() {
  if (!BOULDERS) BOULDERS = [0, 1, 2, 3, 4].map((i) => ({ hi: buildBoulderGeometry(i + 1, 24), mid: buildBoulderGeometry(i + 1, 10), lo: buildBoulderGeometry(i + 1, 4) }));
  return BOULDERS;
}

// A set of boulders drawn with level of detail by apparent size.
class BoulderField {
  constructor(engine, rocks) {
    // rocks: [{pos, r, axis, spin, phase, shape, hideAt}]
    this.rocks = rocks;
    const lib = boulderLibrary();
    this.uniforms = makeShipUniforms({ uDetail: { value: 1 } });
    this.mat = makeShipMaterial('rock', this.uniforms, { INSTDATA: 1 });
    this.meshes = [];
    const cap = [60, 400, rocks.length];
    for (let s = 0; s < lib.length; s++) {
      const set = ['hi', 'mid', 'lo'].map((lvl, k) => {
        const m = instanced(lib[s][lvl], this.mat, new Array(Math.max(1, Math.min(cap[k], rocks.length))).fill(new THREE.Matrix4()), []);
        engine.register(m);
        return m;
      });
      this.meshes.push(set);
    }
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = V3();
    this.visible = true;
  }
  setVisible(v) {
    this.visible = v;
    if (!v) for (const set of this.meshes) for (const m of set) m.visible = false;
  }
  update(t, camPos) {
    if (!this.visible) return;
    const counts = this.meshes.map(() => [0, 0, 0]);
    for (const r of this.rocks) {
      if (r.hideAt !== undefined && t >= r.hideAt) continue;
      const d = r.pos.distanceTo(camPos);
      const apparent = r.r / Math.max(d, 1);
      if (apparent < 0.00045) continue;
      let lvl = apparent > 0.09 ? 0 : apparent > 0.012 ? 1 : 2;
      const set = this.meshes[r.shape];
      if (counts[r.shape][lvl] >= set[lvl].instanceMatrix.count) lvl = 2;
      const i = counts[r.shape][lvl]++;
      this._q.setFromAxisAngle(r.axis, r.phase + r.spin * t);
      this._s.setScalar(r.r);
      this._m.compose(r.pos, this._q, this._s);
      set[lvl].setMatrixAt(i, this._m);
      set[lvl].userData.instAttr.array.set([r.phase * 3.7 % 11, r.r, 0, 0], i * 4);
    }
    for (let s = 0; s < this.meshes.length; s++) {
      for (let l = 0; l < 3; l++) {
        const m = this.meshes[s][l];
        m.count = counts[s][l];
        m.visible = m.count > 0;
        m.instanceMatrix.needsUpdate = true;
        m.userData.instAttr.needsUpdate = true;
      }
    }
  }
}

// ------------------------------- debris ---------------------------------------
function chunkGeometry(kind, seed) {
  const rng = makeRng(seed);
  const g = new Geo();
  if (kind === 'plate') {
    // torn hull plate: irregular slab with a bit of framing
    const pts = [];
    const n = rng.int(5, 7);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, r = rng.range(0.45, 1);
      pts.push([Math.cos(a) * r, Math.sin(a) * r * rng.range(0.5, 0.9)]);
    }
    const th = rng.range(0.07, 0.16);
    const top = pts.map((p) => V3(p[0], th, p[1])), bot = pts.map((p) => V3(p[0], -th, p[1]));
    for (let i = 1; i < n - 1; i++) {
      g.face3(top[0], top[i + 1], top[i], MAT.GUN, { p1: 0.4 });
      g.face3(bot[0], bot[i], bot[i + 1], MAT.DARK, { p1: 0.7 });
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      g.quad(bot[i], top[i], top[j], bot[j], MAT.BARE, { p1: 0.5 });
    }
    for (let k = 0; k < 3; k++) g.box(rng.range(0.5, 1.3), 0.09, 0.09, matAt(rng.range(-0.2, 0.2), -th - 0.05, rng.range(-0.3, 0.3), 0, rng.range(0, 3), rng.range(-0.3, 0.3)), MAT.DARK, 0);
  } else if (kind === 'nacre') {
    // curved glassy shell fragment
    const a0 = rng.range(0.5, 1.1), th = rng.range(0.05, 0.1);
    g.surface((u, v) => V3((u - 0.5) * 2 * (1 - 0.7 * v), Math.sin(u * a0 * 2) * 0.28 + Math.sin(v * 2.4) * 0.2, (v - 0.5) * 1.5 * (0.35 + 0.65 * u)), 6, 6, MAT.NACRE, { data: (u, v) => [u * 5, v * 3, 0] });
    g.surface((u, v) => V3((u - 0.5) * 2 * (1 - 0.7 * v), Math.sin(u * a0 * 2) * 0.28 + Math.sin(v * 2.4) * 0.2 - th, (v - 0.5) * 1.5 * (0.35 + 0.65 * u)), 6, 6, MAT.OBSIDIAN, { flip: true });
  } else {
    const pts = [rng.sphere(), rng.sphere(), rng.sphere(), rng.sphere()];
    const c = pts.reduce((a, p) => a.add(p), V3()).multiplyScalar(0.25);
    const tri = (a, b, d) => {
      const n = V3().subVectors(b, a).cross(V3().subVectors(d, a));
      const out = n.dot(V3().subVectors(a, c)) > 0;
      g.face3(a, out ? b : d, out ? d : b, kind === 'ice' ? MAT.ICE : MAT.GUN, { p1: 0.6 });
    };
    tri(pts[0], pts[1], pts[2]); tri(pts[0], pts[1], pts[3]); tri(pts[0], pts[2], pts[3]); tri(pts[1], pts[2], pts[3]);
  }
  return g.build();
}

class DebrisField {
  // matKind: 'kharr' | 'veyl' | 'rock'
  constructor(engine, matKind, chunkKind, capacity = 900, detail = 0.04) {
    this.items = [];
    this.uniforms = makeShipUniforms({ uDetail: { value: detail }, uSeed: { value: 0.7 } });
    this.mat = makeShipMaterial(matKind, this.uniforms, { INSTDATA: 1 });
    this.meshes = [0, 1, 2].map((v) => {
      const m = instanced(chunkGeometry(chunkKind, v + 11), this.mat, new Array(capacity).fill(new THREE.Matrix4()), []);
      engine.register(m);
      m.visible = false;
      return m;
    });
    this.capacity = capacity;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = V3();
    this._p = V3();
  }
  // o: {p, v, t0, life, size, axis, spin, hot}
  add(o) { this.items.push(o); }
  burst(rng, o) {
    for (let i = 0; i < o.count; i++) {
      let d = rng.sphere();
      if (o.dir) d = d.multiplyScalar(o.spread ?? 0.7).add(o.dir).normalize();
      const v = d.multiplyScalar((o.minSpeed || 0) + o.speed * Math.pow(rng.f(), 0.8));
      if (o.carry) v.add(o.carry);
      const big = rng.f() < 0.06 ? 2.4 : 1;
      this.add({
        p: o.p.clone().addScaledVector(rng.sphere(), (o.radius || 0) * rng.f()), v, t0: o.t0 + rng.f() * (o.spreadTime || 0),
        life: o.life || 1e9, size: o.size * (0.25 + Math.pow(rng.f(), 2.2) * 1.6) * big, axis: rng.sphere(),
        spin: rng.range(0.6, 7) * rng.sign(), phase: rng.f() * TAU, seed: rng.f(), sector: o.sector || 'fleet',
      });
    }
  }
  update(t, sector = 'fleet') {
    const counts = [0, 0, 0];
    for (let k = 0; k < this.items.length; k++) {
      const it = this.items[k];
      const age = t - it.t0;
      if (age < 0 || age > it.life || it.sector !== sector) continue;
      const s = k % 3;
      if (counts[s] >= this.capacity) continue;
      const i = counts[s]++;
      this._p.copy(it.p).addScaledVector(it.v, age);
      this._q.setFromAxisAngle(it.axis, it.phase + it.spin * age);
      const fade = it.life < 1e8 ? sstep(it.life, it.life * 0.7, age) : 1;
      this._s.setScalar(it.size * Math.max(0.01, fade));
      this._m.compose(this._p, this._q, this._s);
      this.meshes[s].setMatrixAt(i, this._m);
      this.meshes[s].userData.instAttr.array.set([it.seed * 9, it.size, 0, 0], i * 4);
    }
    for (let s = 0; s < 3; s++) {
      const m = this.meshes[s];
      m.count = counts[s];
      m.visible = counts[s] > 0;
      m.instanceMatrix.needsUpdate = true;
      m.userData.instAttr.needsUpdate = true;
    }
  }
}

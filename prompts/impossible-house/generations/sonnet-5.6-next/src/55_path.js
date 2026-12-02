// ---------------------------------------------------------------- the forty second glide
// The path is a periodic cubic spline (C2) through timed keys. Each key is written in the coordinates of
// the room it is in; neighbouring keys are carried across doorways by the portal maps, so the curve is
// one smooth line through a space that cannot exist. Position, look vector, up, focus distance transform
// with the doorway; field of view, aperture and exposure do not.
//
// The last leg is special: the dive into the tabletop model. There the spline gives a "full size" path w
// and the camera is shrunk toward the model by sigma(t), which falls smoothly from 16 to 1.
const DIVE = {
  t0: 36.9, t1: 40.0, tSwitch: 39.42,
  sigma(t) { return Math.pow(MODEL.scale, 1 - smoother((t - this.t0) / (this.t1 - this.t0))); },
};
// Switch rooms just before the lens touches the doorway. 5 cm keeps the whole near plane (its far
// corner reaches 4 cm) on this side of the opening however the lens is turned.
const EPS_CROSS = 0.05;

function pathDefinition() {
  const C = STAIR.eye, A = AQ.eyeWorld;
  const aqc = AQ.toWorld(V3(2.55, 4.7, 2.05));
  const Fs = MODEL.Fs;
  const K = (t, pos, look, o = {}) => ({ t, pos: Array.isArray(pos) ? V3(...pos) : pos.clone(), look: Array.isArray(look) ? V3(...look) : look.clone(), o });
  // visit: {cell, via: portal that leads out of it (or special), keys}
  return [
    { cell: 'patio', exit: () => LINKS.passIn[0], keys: [
      K(0.0, [1.1, 4.1, 5.9], [0.64, 1.28, 0.84], { fov: 56, focus: 8.0, ap: 4, ex: 0.95 }),
      K(1.45, [1.8, 2.5, 4.7], [-1.1, 1.7, -4.2], { fov: 58, focus: 8.5, ap: 4, ex: 0.94 }),
      K(2.95, [0.85, 1.95, 2.15], [-2.75, 1.42, -2.5], { fov: 55, focus: 5.4, ap: 5, ex: 0.95 }),
      K(4.25, [-1.88, 1.74, 1.62], [-2.98, 1.45, -3.6], { fov: 56, focus: 4.2, ap: 4, ex: 1.0 }),
      K(5.0, [-2.88, 1.66, -0.02], [-2.9, 1.55, -9.0], { fov: 60, focus: 6.0, ap: 4, ex: 1.12 }),
    ] },
    { cell: 'gallery', exit: () => LINKS.passOut[0], keys: [
      K(5.95, [0.06, 1.7, -4.1], [-0.28, 1.56, -12.5], { fov: 64, focus: 7.5, ap: 5, ex: 1.62 }),
      K(7.35, [0.38, 1.94, -12.0], [-0.62, 1.38, -19.5], { fov: 64, focus: 6.5, ap: 5, ex: 1.74 }),
      K(8.75, [-0.06, 1.78, -20.4], [0.36, 1.42, -29.0], { fov: 63, focus: 7.0, ap: 5, ex: 1.68 }),
      K(9.8, [0.0, 1.67, -26.7], [0.0, 1.6, -36.0], { fov: 62, focus: 5.0, ap: 3, ex: 1.52 }),
    ] },
    { cell: 'patio', exit: () => LINKS.gdoor[0], keys: [
      K(10.9, [-2.5, 1.84, -4.92], [0.7, 1.55, -6.35], { fov: 62, focus: 5.0, ap: 4, ex: 1.0 }),
      K(11.62, [-0.7, 2.2, -5.32], [3.9, 1.55, -3.75], { fov: 62, focus: 5.0, ap: 4, ex: 0.94 }),
      K(12.4, [1.15, 2.36, -4.92], [-2.35, 1.25, -2.35], { fov: 60, focus: 4.6, ap: 4, ex: 0.94 }),
      K(13.1, [3.05, 2.02, -3.3], [5.5, 1.45, -0.25], { fov: 60, focus: 4.4, ap: 4, ex: 0.98 }),
      K(13.75, [5.3, 1.76, -2.14], [12.0, 1.66, -1.99], { fov: 62, focus: 5.0, ap: 4, ex: 1.15 }),
    ] },
    { cell: 'gravity', exit: () => LINKS.skyDoor[0], keys: [
      K(14.85, [-3.75, 1.72, 0.02], [0.8, 3.05, -0.35], { fov: 74, focus: 6.5, ap: 3, ex: 1.38, up: [0, 1, 0] }),
      K(15.7, [-1.45, 1.86, 0.08], [3.9, 4.5, -0.2], { fov: 76, focus: 6.5, ap: 3, ex: 1.42, up: [-0.12, 0.99, 0] }),
      K(16.5, [1.25, 2.6, 0.08], [4.35, 6.9, -0.05], { fov: 76, focus: 5.5, ap: 3, ex: 1.45, up: [-0.62, 0.78, 0] }),
      K(17.3, [2.88, 4.35, 0.06], [3.2, 10.0, -0.1], { fov: 76, focus: 5.6, ap: 3, ex: 1.5, up: [-0.97, 0.24, 0] }),
      K(18.1, [3.38, 6.75, 0.02], [2.55, 13.0, 0.0], { fov: 74, focus: 4.5, ap: 3, ex: 1.45, up: [-1, 0, 0] }),
      K(18.75, [3.4, 9.0, 0.0], [3.4, 16.0, 0.0], { fov: 62, focus: 6.0, ap: 3, ex: 1.15, up: [-1, 0, 0] }),
    ] },
    { cell: 'roof', exit: () => LINKS.stair[0], keys: [
      K(19.6, [-26.35, 18.5, -20.45], [-39.5, 8.5, -32.8], { fov: 48, focus: 19, ap: 2.5, ex: 0.86 }),
      K(20.55, A, aqc, { fov: 29.5, focus: 22, ap: 2.5, ex: 0.8 }),
      K(21.75, A.clone().lerp(aqc, 0.075).add(V3(0.42, 0.1, -0.4)), aqc.clone().add(V3(-0.1, -0.1, 0.08)), { fov: 28.6, focus: 20, ap: 2.5, ex: 0.8 }),
      K(22.5, [-27.4, 17.1, -23.1], [-37.5, 8.0, -34.5], { fov: 38, focus: 18, ap: 2.5, ex: 0.8 }),
      // swing round through the south, never letting the eye drop to the tiles
      K(22.98, [-24.3, 16.3, -22.1], [-22.0, 13.5, -31.4], { fov: 48, focus: 16, ap: 2.5, ex: 0.79 }),
      K(23.46, [-18.4, 14.5, -18.9], [-8.6, 11.0, -16.0], { fov: 54, focus: 14, ap: 2.5, ex: 0.79 }),
      K(24.05, [-8.9, 11.4, -12.4], [-2.1, 7.5, -4.2], { fov: 56, focus: 11, ap: 3, ex: 0.8 }),
      K(24.7, [-3.75, 8.65, -6.35], [-2.1, 7.15, -2.0], { fov: 62, focus: 4.5, ap: 4, ex: 0.82 }),
      K(25.3, [-2.85, 7.62, -3.2], [1.6, 7.0, -1.6], { fov: 72, focus: 4.5, ap: 3, ex: 0.82 }),
      // look straight through each arch, then lean the view into the well between them
      K(26.0, [0.72, 7.99, -3.02], [4.4, 7.65, -2.68], { fov: 72, focus: 3.8, ap: 3, ex: 0.82 }),
      K(26.42, [2.3, 8.13, -2.94], [4.6, 7.8, -1.75], { fov: 73, focus: 3.9, ap: 3, ex: 0.82 }),
      K(26.8, [2.96, 8.28, -2.15], [2.45, 7.8, 1.9], { fov: 74, focus: 3.9, ap: 3, ex: 0.82 }),
      K(27.22, [3.0, 8.6, 0.72], [2.7, 8.1, 4.6], { fov: 73, focus: 3.8, ap: 3, ex: 0.82 }),
      K(27.58, [2.98, 8.8, 2.28], [1.35, 8.35, 4.35], { fov: 73, focus: 3.8, ap: 3, ex: 0.82 }),
      K(27.98, [2.18, 8.92, 3.0], [-1.75, 8.45, 2.3], { fov: 74, focus: 3.9, ap: 3, ex: 0.82 }),
      K(28.5, [-0.98, 9.22, 3.0], [-5.1, 8.85, 2.55], { fov: 72, focus: 4.2, ap: 3, ex: 0.82 }),
      K(29.02, [-4.32, 9.52, 2.96], [-6.5, 9.1, 1.25], { fov: 72, focus: 4.0, ap: 3, ex: 0.82 }),
      K(29.42, [-5.07, 9.66, 2.18], [-4.5, 9.14, -1.8], { fov: 72, focus: 3.9, ap: 3, ex: 0.82 }),
      K(29.95, [-5.1, 9.87, -1.05], [-4.82, 9.45, -5.8], { fov: 68, focus: 3.6, ap: 3, ex: 0.83 }),
      K(30.36, [-5.1, 9.95, -3.15], [-5.0, 9.45, -7.9], { fov: 68, focus: 3.4, ap: 3, ex: 0.83 }),
    ] },
    { cell: 'roof', exit: () => LINKS.libDoor[0], keys: [
      // back where the climb began: the same spot, the same view as at 25.3
      K(30.8, [-2.96, 7.53, -2.84], [-1.7, 6.8, -5.0], { fov: 69, focus: 3.5, ap: 3, ex: 0.83 }),
      K(31.22, [-3.16, 7.72, -3.18], [1.5, 6.98, -1.7], { fov: 72, focus: 4.5, ap: 3, ex: 0.82 }),
      K(31.68, [-4.55, 10.1, -5.8], [-1.0, 6.95, -1.35], { fov: 56, focus: 5.5, ap: 3, ex: 0.8 }),
      K(32.1, [-9.4, 15.9, -10.4], [-1.2, 6.75, -0.8], { fov: 38, focus: 14, ap: 2.5, ex: 0.79 }),
      K(32.66, C, [-1.15, 6.45, -0.55], { fov: 27.5, focus: 25.5, ap: 2.0, ex: 0.77 }),
      K(33.08, C.clone().add(V3(0.15, -0.13, -0.06)), [-1.18, 6.5, -0.66], { fov: 27.7, focus: 25, ap: 2.0, ex: 0.78 }),
      K(33.72, [-16.8, 18.95, -8.92], [-18.35, 18.22, -3.4], { fov: 52, focus: 7, ap: 3, ex: 0.98 }),
    ] },
    { cell: 'library', exit: () => LINKS.window[0], keys: [
      K(34.42, [-2.5, 1.76, 2.06], [1.4, 1.7, 0.3], { fov: 62, focus: 5.5, ap: 3, ex: 1.3 }),
      K(35.02, [-0.4, 1.97, 2.2], [-0.12, 1.83, -4.0], { fov: 54, focus: 9.0, ap: 2.0, ex: 1.35 }),
      K(35.62, [0.22, 2.03, 1.42], [0.12, 1.84, -6.0], { fov: 49, focus: 10.5, ap: 1.8, ex: 1.35 }),
      K(36.16, [0.06, 2.02, -1.0], [-0.02, 1.9, -8.0], { fov: 53, focus: 9.0, ap: 2.0, ex: 1.35 }),
    ] },
    { cell: 'library', exit: 'dive', keys: [
      K(36.98, [0.02, 2.0, 2.0], [-1.45, 1.62, -0.35], { fov: 54, focus: 2.7, ap: 4, ex: 1.35 }),
      K(37.55, [-0.34, 1.95, 1.02], SCULPT.centre, { fov: 52, focus: 2.0, ap: 5, ex: 1.35 }),
      K(38.22, [-0.52, 2.68, 1.8], Fs.clone().add(V3(-0.06, 0.1, 0.0)), { fov: 55, focus: 3.3, ap: 5, ex: 1.2 }),
      K(39.0, [-0.37, 4.34, 2.13], Fs.clone().add(V3(0.02, 0.1, -0.06)), { fov: 56, focus: 5.6, ap: 4, ex: 1.03 }),
    ] },
    { cell: 'patio', exit: null, keys: [
      K(39.55, [1.085, 4.19, 6.045], [0.63, 1.33, 1.09], { fov: 56, focus: 7.6, ap: 4, ex: 0.965 }),
    ] },
  ];
}

class CameraPath {
  constructor(cells) {
    this.cells = cells;
    const def = pathDefinition();
    this.visits = def.map((v, i) => {
      const exit = typeof v.exit === 'function' ? v.exit() : v.exit;
      // map from this visit's coordinates into the next visit's
      const M = exit === 'dive' ? MODEL.G.clone() : exit ? exit.M.clone() : M4();
      return { cell: cells[v.cell], name: v.cell, portal: exit && exit !== 'dive' ? exit : null, dive: exit === 'dive', M, Minv: M.clone().invert(), start: 0, index: i };
    });
    this.keys = [];
    def.forEach((v, i) => v.keys.forEach((k) => {
      const look = k.look.clone().sub(k.pos).normalize();
      this.keys.push({ t: k.t, v: i, y: {
        pos: k.pos, look, up: V3(...(k.o.up || [0, 1, 0])).normalize(), lens: V3(k.o.fov, k.o.ap, k.o.ex), focus: V3(k.o.focus, 0, 0),
      }, m: {} });
    }));
    this.solve();
    this.findCrossings();
  }
  // map taking coordinates of visit a into those of visit b (indices may run past the end of the loop)
  between(a, b) {
    const n = this.visits.length, m = M4();
    if (b >= a) for (let i = a; i < b; i++) m.premultiply(this.visits[((i % n) + n) % n].M);
    else for (let i = a - 1; i >= b; i--) m.premultiply(this.visits[((i % n) + n) % n].Minv);
    return m;
  }
  carry(channel, v, M) {
    if (channel === 'lens') return v.clone();
    if (channel === 'focus') return v.clone().multiplyScalar(matScale(M));
    if (channel === 'pos') return v.clone().applyMatrix4(M);
    const e = M.elements, out = V3(e[0] * v.x + e[4] * v.y + e[8] * v.z, e[1] * v.x + e[5] * v.y + e[9] * v.z, e[2] * v.x + e[6] * v.y + e[10] * v.z);
    return out;
  }
  // second derivatives of a transformed value: linear part only
  carryD(channel, v, M) {
    if (channel === 'lens') return v.clone();
    if (channel === 'focus') return v.clone().multiplyScalar(matScale(M));
    return this.carry('look', v, M);
  }
  keyAt(i) {                       // key i of the endlessly repeating sequence
    const n = this.keys.length, wrap = Math.floor(i / n), k = this.keys[((i % n) + n) % n];
    return { k, t: k.t + wrap * DUR, v: k.v + wrap * this.visits.length };
  }
  solve() {
    const n = this.keys.length;
    const channels = ['pos', 'look', 'up', 'lens', 'focus'];
    for (const k of this.keys) for (const c of channels) k.m[c] = V3();
    for (let iter = 0; iter < 220; iter++) {
      for (let i = 0; i < n; i++) {
        const a = this.keyAt(i - 1), b = this.keyAt(i), c = this.keyAt(i + 1);
        const h0 = b.t - a.t, h1 = c.t - b.t;
        const Ma = this.between(a.v, b.v), Mc = this.between(c.v, b.v);
        for (const ch of channels) {
          const ya = this.carry(ch, a.k.y[ch], Ma), yc = this.carry(ch, c.k.y[ch], Mc), yb = b.k.y[ch];
          const rhs = yc.sub(yb).divideScalar(h1).sub(yb.clone().sub(ya).divideScalar(h0)).multiplyScalar(6);
          rhs.addScaledVector(this.carryD(ch, a.k.m[ch], Ma), -h0).addScaledVector(this.carryD(ch, c.k.m[ch], Mc), -h1);
          b.k.m[ch].copy(rhs.divideScalar(2 * (h0 + h1)));
        }
      }
    }
  }
  // spline value at time t, expressed in the coordinates of visit `inVisit`
  raw(t, inVisit) {
    const n = this.keys.length;
    const wraps = Math.floor((t - this.keys[0].t) / DUR);
    let i = wraps * n;
    while (this.keyAt(i + 1).t <= t) i++;
    while (this.keyAt(i).t > t) i--;
    const a = this.keyAt(i), b = this.keyAt(i + 1);
    const h = b.t - a.t, A = (b.t - t) / h, B = 1 - A;
    const Ma = this.between(a.v, inVisit), Mb = this.between(b.v, inVisit);
    const out = {};
    for (const ch of ['pos', 'look', 'up', 'lens', 'focus']) {
      const v = this.carry(ch, a.k.y[ch], Ma).multiplyScalar(A).addScaledVector(this.carry(ch, b.k.y[ch], Mb), B);
      v.addScaledVector(this.carryD(ch, a.k.m[ch], Ma), ((A * A * A - A) * h * h) / 6);
      v.addScaledVector(this.carryD(ch, b.k.m[ch], Mb), ((B * B * B - B) * h * h) / 6);
      out[ch] = v;
    }
    return out;
  }
  findCrossings() {
    this.crossings = [];
    for (let j = 0; j < this.visits.length - 1; j++) {
      const v = this.visits[j];
      if (v.dive) { this.visits[j + 1].start = DIVE.tSwitch; this.crossings.push({ t: DIVE.tSwitch, from: j, to: j + 1, name: 'into the tabletop model' }); continue; }
      const p = v.portal;
      const lastKey = [...this.keys].reverse().find((k) => k.v === j).t;
      const firstNext = this.keys.find((k) => k.v === j + 1).t;
      const dist = (t) => this.raw(t, j).pos.sub(p.origin).dot(p.normal) - EPS_CROSS * (p.mesh.userData.k || 1);
      let lo = lastKey, hi = firstNext;
      const dLo = dist(lo), dHi = dist(hi);
      if (!(dLo > 0 && dHi < 0)) console.warn(`path does not cross ${p.name}: ${dLo.toFixed(2)} ${dHi.toFixed(2)}`);
      for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (dist(mid) > 0) lo = mid; else hi = mid; }
      const t = Math.round(hi * 1e6) / 1e6;
      this.visits[j + 1].start = t;
      // check the lens really passes through the opening
      const at = this.raw(t, j).pos.applyMatrix4(p.frame.clone().invert());
      const inside = pointInPoly(at.x, at.y, p.shape, 0);
      this.crossings.push({ t, from: j, to: j + 1, name: p.name, inside, local: [+at.x.toFixed(3), +at.y.toFixed(3)] });
    }
  }
  visitAt(tau) {
    let j = 0;
    for (let i = 1; i < this.visits.length; i++) if (tau >= this.visits[i].start) j = i;
    return j;
  }
  basis(t, j) {
    const s = this.raw(t, j);
    const f = s.look.clone().normalize();
    return { f, up: s.up.clone().normalize(), s };
  }
  // Everything the renderer needs at loop time tau. `forceVisit` is used by the seam tests.
  state(tau, forceVisit = null) {
    const j = forceVisit ?? this.visitAt(tau);
    const visit = this.visits[j];
    const { f, up, s } = this.basis(tau, j);
    // gentle banking into turns, from the turn rate averaged over half a second
    let turn = 0, wsum = 0;
    for (let k = -4; k <= 4; k++) {
      const w = Math.exp(-k * k / 7), h = 0.09, c = tau + k * 0.07;
      const a = this.raw(c - h, j).look.normalize(), b = this.raw(c + h, j).look.normalize();
      turn += (w * a.cross(b).dot(up)) / (2 * h); wsum += w;
    }
    const bank = 0.085 * Math.tanh((turn / wsum) * 0.55);
    const right = f.clone().cross(up).normalize();
    const camUp = right.clone().cross(f).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(M4().makeBasis(right, camUp, f.clone().negate()));
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(f, bank));
    let pos = s.pos, k = 1;
    // the dive: shrink the full-size path toward the model
    if (visit.dive) {
      const sg = DIVE.sigma(tau);
      k = sg / MODEL.scale;
      pos = MODEL.Fs.clone().addScaledVector(s.pos.clone().sub(MODEL.Fs), k);
    } else if (j === this.visits.length - 1) {
      const sg = DIVE.sigma(tau);
      k = sg;
      pos = MODEL.Fc.clone().addScaledVector(s.pos.clone().sub(MODEL.Fc), sg);
    }
    return { tau, visit: j, cell: visit.cell, pos, quat: q, k, fov: s.lens.x, aperture: s.lens.y, exposure: s.lens.z, focus: s.focus.x, bloom: 0.07 };
  }
}

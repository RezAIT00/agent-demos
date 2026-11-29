
// ------------------------------------------------------------------------------------------
// GearSet: instanced gears grouped by tooth count; matrices driven by exact kinematics
// ------------------------------------------------------------------------------------------
class GearSet {
  constructor(name, opts = {}) { this.name = name; this.entries = []; this.meshes = []; this.group = new THREE.Group(); this.opts = opts; }
  add(e) { this.entries.push(e); return e; }
  build() {
    const groups = new Map();
    for (const e of this.entries) { const k = e.N + '_' + (e.q || 'mid'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
    for (const [k, list] of groups) {
      const geo = gearGeometry(list[0].N, list[0].q || 'mid');
      const o = Object.assign({ key: 'gear' + this.name, vtxHead: 'attribute vec4 aInst;', vary: 'vInst = aInst;', surf: SURF_GEAR,
        props: { metalness: 1, roughness: 1, iridescence: 0.85, iridescenceIOR: 1.42, iridescenceThicknessRange: [260, 620] } }, this.opts.mat || {});
      const mesh = deformedMesh(geo, o, list.length);
      const ai = new Float32Array(list.length * 4);
      list.forEach((e, i) => ai.set([e.N, e.seed ?? i * 1.31, e.metal ?? 0, e.dirt ?? 0.5], i * 4));
      mesh.geometry = geo.clone();
      mesh.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(ai, 4));
      mesh.userData.list = list;
      if (this.opts.envMap) { mesh.material.envMap = this.opts.envMap; mesh.material.envMapIntensity = this.opts.envI ?? 1; }
      this.meshes.push(mesh); this.group.add(mesh);
    }
    this.update(0);
  }
  update(t) {
    const m = new THREE.Matrix4(), r = new THREE.Matrix4(), s = new THREE.Matrix4();
    for (const mesh of this.meshes) {
      const list = mesh.userData.list;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        const th = e.angle ? e.angle(t) : e.theta0 + e.omega * t;
        m.copy(e.frame);
        r.makeRotationZ(th); r.setPosition(e.x, e.y, e.z || 0);
        m.multiply(r);
        s.makeScale(e.m, e.m, e.m);
        m.multiply(s);
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
// frame matrix from a surface frame: x = toward head, y = around (tp), z = outward normal
function surfaceMatrix(fr, lift = 0) {
  const x = fr.tu.clone().negate(), z = fr.n.clone(), y = z.clone().cross(x).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(fr.p.clone().addScaledVector(z, lift));
}

// ---- exterior clockwork bays -----------------------------------------------------------------
function buildBays() {
  const set = new GearSet('bay');
  const backs = [];
  let seed = 500;
  for (const b of BAYS) {
    const fr = surfFrame(b.u, b.phi);
    const hx = b.du * BODY_L * 0.95, hy = b.dphi * bodyR(b.u) * 0.95;
    const sag = (hy * hy) / (2 * bodyR(b.u));
    const F = surfaceMatrix(fr, sag + 1.2);
    const rng = new RNG(seed++ * 31);
    const gears = [];
    const roots = [];
    for (let q = 0; q < 3; q++) {
      const N = rng.pick([40, 48, 56, 64]);
      const m = Math.min(rng.pick([0.8, 1.0, 1.2]), 0.62 * hy / (N / 2 + 1));
      const ro = m * (N / 2 + 1) + 0.5;
      roots.push({ x: rng.range(-(hx - ro), hx - ro) * 0.9, y: rng.range(-(hy - ro), hy - ro) * 0.9, N, m, sub: q % 2, omega: rng.range(0.10, 0.32) * rng.sign(), theta0: rng.range(0, 6.28) });
    }
    growGearTrain({ rng, gears, roots, max: 60, attempts: 16, maxKids: 3, teeth: [12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 56], modules: [0.7, 0.9, 1.1], subs: 2, compound: 0.35, clear: 0.3, maxOmega: 2.0,
      inRegion: (x, y, r) => Math.abs(x) + r < hx && Math.abs(y) + r < hy });
    for (const g of gears) set.add({ N: g.N, m: g.m, x: g.x, y: g.y, z: g.sub * 3.4 + 0.8, theta0: g.theta0, omega: g.omega, frame: F, q: 'low', metal: rng.next() < 0.7 ? 0 : 1, dirt: rng.range(0.3, 0.9), seed: rng.next() * 50 });
    const bg = new THREE.BoxGeometry(hx * 2 + 3, hy * 2 + 3, 1.4);
    bg.translate(0, 0, -0.8);
    bg.applyMatrix4(F);
    backs.push(tagged(bg, 2, 0.4));
    // frame bars around the bay
    for (const [w, h, x, y] of [[hx * 2 + 6, 2.4, 0, hy + 1.5], [hx * 2 + 6, 2.4, 0, -hy - 1.5], [2.4, hy * 2 + 6, hx + 1.5, 0], [2.4, hy * 2 + 6, -hx - 1.5, 0]]) {
      const fb = new THREE.BoxGeometry(w, h, 3.2); fb.translate(x, y, 0.6); fb.applyMatrix4(F); backs.push(tagged(fb, 0, 0.6, 30 * DEG));
    }
  }
  set.build();
  const backMesh = deformedMesh(BGU.mergeGeometries(backs, false), Object.assign({ key: 'bayback' }, STRUCT_STATIC));
  return { set, backMesh };
}

// ---- tail engines: slider-crank units on the tail stock that visibly drive the tail beat ----
const ENGINES = [];
for (const s of [1, -1]) for (const u of [0.705, 0.835]) ENGINES.push({ u, phi: s * 90 * DEG, side: s });
function engineDims(u) { const k = clamp(bodyR(u) / 92, 0.55, 1.0); return { Rc: 17 * k, Lr: 62 * k, Lb: 58 * k, rb: 7.5 * k, wR: 25 * k, lift: 11 * k }; }
function buildEngines() {
  const n = ENGINES.length;
  const mk = (geo, key, mt, dirt) => {
    const m = deformedMesh(geo, Object.assign({ key }, STRUCT_INST), n);
    const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([0, i * 7.13 + mt, mt, dirt], i * 4);
    m.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(a, 4)); return m;
  };
  // barrel: lathe with flanges and bands, axis along +x from 0..1 (scaled per engine)
  const prof = [[0, 0], [1.08, 0], [1.08, 0.035], [0.94, 0.05], [0.94, 0.3], [1.0, 0.31], [1.0, 0.35], [0.94, 0.36], [0.94, 0.64], [1.0, 0.65], [1.0, 0.69], [0.94, 0.70], [0.94, 0.95], [1.08, 0.965], [1.08, 1.0], [0.3, 1.0], [0.3, 1.04], [0, 1.04]].map(([r, y]) => new THREE.Vector2(r, y));
  const bar = new THREE.LatheGeometry(prof, 32); bar.rotateZ(-Math.PI / 2);
  const rod = new THREE.CylinderGeometry(0.28, 0.28, 1, 18); rod.rotateZ(Math.PI / 2); rod.translate(0.5, 0, 0);
  const con = new THREE.BoxGeometry(1, 0.22, 0.12); con.translate(0.5, 0, 0);
  const xh = new THREE.BoxGeometry(1.25, 0.9, 0.8);
  const units = {
    barrel: mk(finishGeo([bar], 40 * DEG), 'engbar', 0, 0.6),
    rod: mk(finishGeo([rod], 40 * DEG), 'engrod', 3, 0.15),
    con: mk(finishGeo([con], 40 * DEG), 'engcon', 4, 0.4),
    xh: mk(finishGeo([xh], 40 * DEG), 'engxh', 6, 0.5),
    wheel: deformedMesh(gearGeometry(64, 'mid'), { key: 'engwheel', vtxHead: 'attribute vec4 aInst;', vary: 'vInst = aInst;', surf: SURF_GEAR, props: { iridescence: 0.85, iridescenceIOR: 1.42, iridescenceThicknessRange: [260, 620] } }, n),
  };
  { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([64, i * 3.3, i % 2 ? 1 : 0, 0.55], i * 4); units.wheel.geometry = units.wheel.geometry.clone(); units.wheel.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(a, 4)); }
  // static bed plates, guides and bearing blocks
  const bed = [];
  for (const e of ENGINES) {
    const d = engineDims(e.u); e.d = d;
    e.F = surfaceMatrix(surfFrame(e.u, e.phi), d.lift);
    e.xw = -(d.Lr * 0.5 + d.Rc + 12);
    const xb0 = e.xw + d.Lr + d.Rc + 5;
    const pieces = [];
    const pl = new THREE.BoxGeometry(xb0 + d.Lb - e.xw + 2 * d.wR, d.rb * 2.6, 2.4); pl.translate((xb0 + d.Lb + e.xw) / 2, 0, -d.lift + 1.4); pieces.push(pl);
    for (const yy of [-1, 1]) { const g = new THREE.BoxGeometry(d.Lr + 2 * d.Rc + 6, 1.4, 2.2); g.translate(e.xw + d.Lr, yy * d.rb * 0.75, -d.rb * 0.6); pieces.push(g); }
    const bear = new THREE.BoxGeometry(d.wR * 0.7, d.wR * 0.7, d.lift + 1.5); bear.translate(e.xw, 0, -d.lift / 2 - 2.5); pieces.push(bear);
    for (const xx of [xb0 + d.Lb * 0.15, xb0 + d.Lb * 0.85]) { const g = new THREE.BoxGeometry(5, d.rb * 2.2, d.lift + 0.5); g.translate(xx, 0, -d.lift / 2); pieces.push(g); }
    for (const g of pieces) { g.applyMatrix4(e.F); bed.push(tagged(g, 4, 0.55, 30 * DEG)); }
  }
  units.bed = deformedMesh(BGU.mergeGeometries(bed, false), Object.assign({ key: 'engbed' }, STRUCT_STATIC));
  return units;
}
function poseEngines(t, U) {
  const M = new THREE.Matrix4(), T = new THREE.Matrix4(), S = new THREE.Matrix4(), R = new THREE.Matrix4();
  ENGINES.forEach((e, i) => {
    const d = e.d;
    const sAt = e.u * BODY_L;
    const th = -(SWIM.k * sAt - SWIM.omega * t) + (e.side > 0 ? 0 : Math.PI) + e.u * 3.0;
    const px = e.xw + d.Rc * Math.cos(th), py = d.Rc * Math.sin(th);
    const xc = px + Math.sqrt(d.Lr * d.Lr - py * py);
    const xb0 = e.xw + d.Lr + d.Rc + 5;
    // wheel (gear-toothed flywheel) turns with the crank
    M.copy(e.F).multiply(T.makeTranslation(e.xw, 0, 0)).multiply(R.makeRotationZ(th)).multiply(S.makeScale(d.wR / 32, d.wR / 32, d.wR / 32));
    U.wheel.setMatrixAt(i, M);
    // connecting rod: crank pin -> crosshead
    const ang = Math.atan2(-py, xc - px), L = Math.hypot(xc - px, py);
    M.copy(e.F).multiply(T.makeTranslation(px, py, d.wR / 32 * 3.2)).multiply(R.makeRotationZ(ang)).multiply(S.makeScale(L, d.Rc * 0.9, d.Rc * 0.9));
    U.con.setMatrixAt(i, M);
    // crosshead
    M.copy(e.F).multiply(T.makeTranslation(xc, 0, 0)).multiply(S.makeScale(d.rb, d.rb, d.rb));
    U.xh.setMatrixAt(i, M);
    // piston rod from crosshead into the barrel
    M.copy(e.F).multiply(T.makeTranslation(xc, 0, 0)).multiply(S.makeScale(xb0 + d.Lb * 0.6 - xc, d.rb, d.rb));
    U.rod.setMatrixAt(i, M);
    // barrel
    M.copy(e.F).multiply(T.makeTranslation(xb0, 0, 0)).multiply(S.makeScale(d.Lb, d.rb, d.rb));
    U.barrel.setMatrixAt(i, M);
  });
  for (const k of ['wheel', 'con', 'xh', 'rod', 'barrel']) U[k].instanceMatrix.needsUpdate = true;
}

// ---- articulated pectoral fins + tail flukes (instanced plates, CPU-posed each frame) ------
const finPlateGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5); s.lineTo(0.92, -0.5); s.quadraticCurveTo(1.04, 0, 0.92, 0.5); s.lineTo(0, 0.5); s.quadraticCurveTo(-0.05, 0, 0, -0.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.03, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -0.5);
  return finishGeo([g], 40 * DEG);
})();
const knuckleGeo = (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 14, 1); return finishGeo([g], 40 * DEG); })();
const knobGeo = (() => finishGeo([new THREE.SphereGeometry(1, 12, 8)], 60 * DEG))();

const FINS = [];
function defineFins() {
  for (const s of [1, -1]) {
    const fr = surfFrame(0.252, s * 124 * DEG);
    FINS.push({ kind: 'pec', side: s, root: fr.p.clone().addScaledVector(fr.n, 3), segs: 14, segL: (i) => 44 - i * 1.6,
      chord: (f) => 125 * (1 - 0.72 * Math.pow(f, 1.3)) + 16, phase: s > 0 ? 0 : 0.35 });
  }
  for (const s of [1, -1]) {
    const u = 0.928;
    const d = bodyDims(u);
    FINS.push({ kind: 'fluke', side: s, root: V3(HEAD_X - u * BODY_L, d.yc, s * d.w * 0.8), segs: 10, segL: (i) => 34 - i * 1.2,
      chord: (f) => 118 * (1 - 0.62 * Math.pow(f, 1.25)) + 14, phase: 0 });
  }
}
defineFins();
const FIN_BANDS = [[0.0, 0.31], [0.27, 0.56], [0.52, 0.80], [0.76, 1.0]];
function finCounts() { let plates = 0, kn = 0; for (const f of FINS) { plates += f.segs * FIN_BANDS.length; kn += f.segs; } return { plates, kn }; }
// fin plates: one instanced shingle, tapered per instance so the planform follows the chord law exactly
const FIN_OPTS = { key: 'finplate', vtxHead: 'attribute vec4 aInst; attribute vec4 aTaper;', vary: 'vInst = aInst;', surf: SURF_STRUCT,
  local: `{ float tt = clamp(lp.y + 0.5, 0.0, 1.0); float xx = clamp(lp.x, 0.0, 1.0);
           lp.y = mix(mix(aTaper.x, aTaper.y, tt), mix(aTaper.z, aTaper.w, tt), xx); }` };
function buildFins() {
  const { plates, kn } = finCounts();
  const plateMesh = deformedMesh(finPlateGeo.clone(), FIN_OPTS, plates);
  const knMesh = deformedMesh(knuckleGeo.clone(), Object.assign({ key: 'finknuckle' }, STRUCT_INST), kn * 2);
  const ai = new Float32Array(plates * 4), ak = new Float32Array(kn * 2 * 4), at = new Float32Array(plates * 4);
  const rng = new RNG(4242);
  let pi = 0;
  for (const f of FINS) {
    let s = 0; const total = (() => { let a = 0; for (let i = 0; i < f.segs; i++) a += f.segL(i); return a; })();
    for (let i = 0; i < f.segs; i++) {
      const L = f.segL(i), c0 = f.chord(s / total), c1 = f.chord((s + L) / total);
      FIN_BANDS.forEach(([a, b], k) => {
        const mt = [4, 0, 0, 6][k];
        ai.set([0, rng.range(0, 100), mt, 0.18 + 0.15 * rng.next()], pi * 4);
        at.set([c0 * a / L, c0 * b / L, c1 * a / L, c1 * b / L], pi * 4);
        pi++;
      });
      s += L;
    }
  }
  for (let i = 0; i < kn * 2; i++) ak.set([0, i * 1.9, i % 2 ? 4 : 6, 0.4], i * 4);
  plateMesh.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(ai, 4));
  plateMesh.geometry.setAttribute('aTaper', new THREE.InstancedBufferAttribute(at, 4));
  knMesh.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(ak, 4));
  return { plateMesh, knMesh };
}
const _fm = new THREE.Matrix4(), _fr = new THREE.Matrix4(), _ft = new THREE.Matrix4(), _fs = new THREE.Matrix4(), _fq = new THREE.Quaternion();
function poseFins(t, fins) {
  let pi = 0, ki = 0;
  const w = SWIM.omega;
  for (const f of FINS) {
    // root frame: x = span, y = chord (toward trailing edge), z = thickness
    let span, chord;
    if (f.kind === 'pec') {
      span = V3(-0.42, -0.50, f.side * 0.76).normalize();
      chord = V3(-1, 0.15, 0); chord.sub(span.clone().multiplyScalar(chord.dot(span))).normalize();
    } else {
      span = V3(-0.20, 0.03, f.side).normalize();
      chord = V3(-1, 0, 0); chord.sub(span.clone().multiplyScalar(chord.dot(span))).normalize();
    }
    const thick = span.clone().cross(chord).normalize();
    const M = new THREE.Matrix4().makeBasis(span, chord, thick).setPosition(f.root);
    // root articulation
    const sAtRoot = HEAD_X - f.root.x;
    const phRoot = SWIM.k * sAtRoot - w * t;
    if (f.kind === 'pec') {
      const flap = 0.20 * Math.sin(-phRoot + f.phase + 0.6) - 0.05;
      _fr.makeRotationY(flap * f.side);
      M.multiply(_fr);
      _fr.makeRotationX(0.10 * Math.sin(-phRoot + 1.2)); M.multiply(_fr);
    } else {
      // fluke pitch lags the spine by ~70 degrees
      const pitch = 0.36 * Math.sin(-phRoot - 1.25);
      _fr.makeRotationX(pitch * f.side); M.multiply(_fr);
    }
    let s = 0;
    const total = (() => { let a = 0; for (let i = 0; i < f.segs; i++) a += f.segL(i); return a; })();
    for (let i = 0; i < f.segs; i++) {
      const L = f.segL(i);
      const f0 = s / total, f1 = (s + L) / total;
      const c0 = f.chord(f0), c1 = f.chord(f1);
      // per-segment lagged bend
      if (i > 0) {
        if (f.kind === 'pec') { _fr.makeRotationY(f.side * (0.048 * Math.sin(-phRoot + f.phase - 0.32 * i) + 0.013)); M.multiply(_fr); }
        else { _fr.makeRotationX(f.side * 0.035 * Math.sin(-phRoot - 1.25 - 0.22 * i)); M.multiply(_fr); _fr.makeRotationY(-0.014 * f.side); M.multiply(_fr); }
      }
      // knuckle at segment start (axis along chord)
      _ft.makeTranslation(L / 2, c0 * 0.16, 0);
      _fm.copy(M).multiply(_ft).multiply(_fs.makeRotationZ(Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(3.2 - i * 0.2, L * 0.98, 3.2 - i * 0.2));
      // spar along the span at leading edge
      fins.knMesh.setMatrixAt(ki * 2, _fm);
      _fm.copy(M).multiply(_ft.makeTranslation(0, c0 * 0.06, 0)).multiply(new THREE.Matrix4().makeScale(4.2 - i * 0.3, 4.2 - i * 0.3, 4.2 - i * 0.3));
      fins.knMesh.setMatrixAt(ki * 2 + 1, _fm.multiply(new THREE.Matrix4().makeScale(1, 1, 1)));
      ki++;
      // shingled chordwise plates; trailing plates lag (camber wave) and overlap like feathers
      const cc = (c0 + c1) / 2;
      for (let k = 0; k < FIN_BANDS.length; k++) {
        const a = FIN_BANDS[k][0];
        const camber = f.kind === 'fluke' ? f.side * 0.07 * Math.sin(-phRoot - 1.9 - 0.3 * i) * k : 0.035 * Math.sin(-phRoot + f.phase - 0.3 * i) * k;
        const P = M.clone().multiply(_ft.makeTranslation(0, a * cc, (k - 1.5) * 0.55)).multiply(_fr.makeRotationX(camber + 0.035 * (k % 2 ? 1 : -1)))
          .multiply(_ft.makeTranslation(0, -a * cc, 0));
        P.multiply(_fs.makeScale(L * 1.035, L, f.kind === 'fluke' ? 2.2 : 2.5));
        fins.plateMesh.setMatrixAt(pi++, P);
      }
      // advance along span; taper chord by shrinking toward tip
      M.multiply(_ft.makeTranslation(L, 0, 0));
      s += L;
    }
  }
  fins.plateMesh.instanceMatrix.needsUpdate = true;
  fins.knMesh.instanceMatrix.needsUpdate = true;
}

// ---- the eyes ------------------------------------------------------------------------------
const EYE_OUT = 31, EYE_IRIS_R = 12.6;
const BLADES = 10;
function bladeCenterline(s) { return { a: 1.95 * s, r: EYE_IRIS_R - 0.2 - 11.2 * Math.pow(Math.sin(s * Math.PI / 2), 1.15) }; }
function bladeShapeGeo() {
  // blade outline in "eye coords" for blade 0 (pivot at angle 0), then re-centred on its pivot
  const pts = [], inner = [];
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const s = i / n; const c = bladeCenterline(s); const w = 5.4 - 3.2 * s;
    pts.push(new THREE.Vector2((c.r + w / 2) * Math.cos(c.a), (c.r + w / 2) * Math.sin(c.a)));
    inner.push(new THREE.Vector2((c.r - w / 2) * Math.cos(c.a), (c.r - w / 2) * Math.sin(c.a)));
  }
  const pivot = new THREE.Vector2(EYE_IRIS_R - 0.2, 0);
  const all = pts.concat(inner.reverse()).map(p => p.clone().sub(pivot));
  const sh = new THREE.Shape(all);
  sh.holes.push(circlePath(0.55, 12, true));
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 1, curveSegments: 6 });
  return { geo: finishGeo([g], 40 * DEG), inner: inner.map(p => p.clone().sub(pivot)) };
}
const BLADE = bladeShapeGeo();
// aperture radius as a function of blade swing beta (sampled), inverted at runtime
const APERTURE_TABLE = (() => {
  const tab = [];
  for (let i = 0; i <= 90; i++) {
    const beta = i / 90 * 1.1;
    let rmin = 1e9;
    const c = Math.cos(-beta), s = Math.sin(-beta);
    const piv = EYE_IRIS_R - 0.2;
    for (const p of BLADE.inner) { const x = p.x * c - p.y * s + piv, y = p.x * s + p.y * c; rmin = Math.min(rmin, Math.hypot(x, y)); }
    tab.push([beta, rmin]);
  }
  return tab;
})();
function betaForAperture(r) {
  for (let i = 1; i < APERTURE_TABLE.length; i++) {
    const [b0, r0] = APERTURE_TABLE[i - 1], [b1, r1] = APERTURE_TABLE[i];
    if ((r - r0) * (r - r1) <= 0) return lerp(b0, b1, (r - r0) / ((r1 - r0) || 1));
  }
  return r < APERTURE_TABLE[0][1] ? 0 : APERTURE_TABLE[APERTURE_TABLE.length - 1][0];
}
function annulusGeo(r0, r1, depth, teeth = 0, windows = 0, segs = 128) {
  const pts = [];
  if (teeth) { for (let i = 0; i < teeth * 4; i++) { const a = i / (teeth * 4) * Math.PI * 2; const ph = i % 4; const rr = (ph === 1 || ph === 2) ? r1 : r1 - 0.9; pts.push(new THREE.Vector2(rr * Math.cos(a), rr * Math.sin(a))); } }
  else for (let i = 0; i < segs; i++) { const a = i / segs * Math.PI * 2; pts.push(new THREE.Vector2(r1 * Math.cos(a), r1 * Math.sin(a))); }
  const sh = new THREE.Shape(pts);
  sh.holes.push(circlePath(r0, segs, true));
  for (let w = 0; w < windows; w++) {
    const a0 = (w + 0.15) / windows * Math.PI * 2, a1 = (w + 0.85) / windows * Math.PI * 2;
    const ri = r0 + (r1 - r0) * 0.3, ro = r0 + (r1 - r0) * 0.72;
    const p = new THREE.Path();
    for (let i = 0; i <= 6; i++) { const a = a1 - (a1 - a0) * i / 6; const v = [ro * Math.cos(a), ro * Math.sin(a)]; i ? p.lineTo(...v) : p.moveTo(...v); }
    for (let i = 0; i <= 6; i++) { const a = a0 + (a1 - a0) * i / 6; p.lineTo(ri * Math.cos(a), ri * Math.sin(a)); }
    sh.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.16, bevelOffset: -0.16, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return finishGeo([g], 35 * DEG);
}
const SURF_RETINA = /* glsl */`
  vec2 q = vLocal.xy; float r = length(q); float a = atan(q.y, q.x);
  float rings = 0.5 + 0.5*sin(r*3.2 - uTime*1.5);
  float spokes = smoothstep(0.6, 1.0, sin(a*24.0 + r*0.4));
  vec3 core = vec3(1.0, 0.62, 0.22), outer = vec3(0.15, 0.75, 0.95);
  vec3 c = mix(core, outer, smoothstep(2.0, 11.0, r));
  float fall = 1.0 / (1.0 + r*r*0.02);
  sAlb = vec3(0.02); sMetal = 0.0; sRough = 0.3;
  sEm = c * (rings*0.6 + spokes*0.5 + 0.4) * fall * uEyeGlow * (1.1 + 5.5*exp(-r*r*0.10));
`;
function buildEye(fr, side) {
  const root = new THREE.Group();
  const x = fr.tu.clone().negate(), z = fr.n.clone(), y = z.clone().cross(x).normalize();
  const F = new THREE.Matrix4().makeBasis(x, y, z).setPosition(fr.p.clone().addScaledVector(z, -0.5));
  root.matrixAutoUpdate = false; root.matrix.copy(F);
  // socket housing
  const prof = [[EYE_OUT + 4, -2.0], [EYE_OUT + 2, 0.6], [EYE_OUT - 0.5, 3.6], [EYE_OUT - 3, 4.8], [EYE_OUT - 5, 4.6], [EYE_OUT - 6.2, 2.8], [EYE_OUT - 7.2, 1.0], [EYE_OUT - 8.4, 0.4], [EYE_OUT - 8.6, -3.5]].map(([r, z]) => new THREE.Vector2(r, z));
  const sock = new THREE.LatheGeometry(prof.reverse(), 96); sock.rotateX(Math.PI / 2);
  const sparts = [tagged(sock, 0, 0.7, 35 * DEG)];
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; const b = hexBolt(0.55, 0.7); b.translate((EYE_OUT - 1.6) * Math.cos(a), (EYE_OUT - 1.6) * Math.sin(a), 4.4); sparts.push(tagged(b, 4, 0.4)); }
  // heavy brow plate above the eye
  const brow = new THREE.TorusGeometry(EYE_OUT + 1.5, 2.4, 10, 60, Math.PI * 0.9); brow.rotateZ(Math.PI * 0.05); brow.translate(0, 0, 2.5);
  sparts.push(tagged(brow, 1, 0.6));
  const socket = deformedMesh(BGU.mergeGeometries(sparts, false), Object.assign({ key: 'eyesock' }, STRUCT_STATIC));
  root.add(socket);
  // rotating rings (outer, fixed to socket axis)
  const mk = (geo, mt, dirt) => { addAttr(geo, 'aM', 2, [mt, dirt]); return deformedMesh(geo, Object.assign({ key: 'eyering' }, STRUCT_STATIC)); };
  const ringA = mk(annulusGeo(EYE_OUT - 8.4, EYE_OUT - 4.0 + 0.4, 1.8, 120), 0, 0.35); ringA.position.z = 1.4; root.add(ringA);
  // the eyeball: aims at the camera
  const ball = new THREE.Group(); root.add(ball);
  const ringB = mk(annulusGeo(15.4, 18.3, 1.5, 0, 24), 1, 0.3); ringB.position.z = 2.2; ball.add(ringB);
  const ringC = mk(annulusGeo(EYE_IRIS_R + 0.3, 15.2, 1.2, 0, 0), 3, 0.1); ringC.position.z = 2.6; ball.add(ringC);
  // knobs on ringC
  const kn = [];
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const g = new THREE.CylinderGeometry(0.7, 0.9, 1.2, 10); g.rotateX(Math.PI / 2); g.translate(14.0 * Math.cos(a), 14.0 * Math.sin(a), 0.9); kn.push(tagged(g, 0, 0.2)); }
  const knobs = deformedMesh(BGU.mergeGeometries(kn), Object.assign({ key: 'eyeknob' }, STRUCT_STATIC)); ringC.add(knobs);
  // dark socket well behind the iris
  const well = new THREE.CylinderGeometry(EYE_OUT - 8.4, EYE_IRIS_R + 1, 7, 64, 1, true); well.rotateX(Math.PI / 2); well.translate(0, 0, -2.5);
  const wellMesh = deformedMesh(tagged(well, 2, 0.2), Object.assign({ key: 'eyewell', props: { side: THREE.DoubleSide } }, STRUCT_STATIC)); ball.add(wellMesh);
  // retina glow
  const ret = new THREE.CircleGeometry(EYE_IRIS_R + 1.2, 64); ret.translate(0, 0, -1.6);
  const retina = deformedMesh(ret, { key: 'retina', fragHead: 'uniform float uEyeGlow;', uniforms: { uEyeGlow: EYE_UNI.uEyeGlow }, surf: SURF_RETINA, castShadow: false });
  ball.add(retina);
  // iris blades
  const blades = [];
  for (let k = 0; k < BLADES; k++) {
    const g = BLADE.geo.clone(); addAttr(g, 'aM', 2, [2, 0.15]);
    const b = deformedMesh(g, Object.assign({ key: 'blade' }, STRUCT_STATIC));
    const pivotA = k / BLADES * Math.PI * 2;
    const holder = new THREE.Group();
    holder.rotation.z = pivotA; holder.position.z = 1.0 + k * 0.075;
    const piv = new THREE.Group(); piv.position.x = EYE_IRIS_R - 0.2; holder.add(piv); piv.add(b);
    ball.add(holder); blades.push(piv);
  }
  // glass dome (transmission)
  const RS = 22, cap = Math.asin(15.0 / RS);
  const dg = new THREE.SphereGeometry(RS, 96, 32, 0, Math.PI * 2, 0, cap); dg.rotateX(Math.PI / 2);
  dg.translate(0, 0, 3.0 + RS * (1 - Math.cos(cap)) - RS);
  const dome = deformedMesh(dg, { key: 'dome', surf: 'sRough = 1.0; sMetal = 1.0;', castShadow: false,
    props: { metalness: 0, roughness: 0.035, transmission: 1, thickness: 2.0, ior: 1.46, color: 0xfff4e4, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, attenuationColor: new THREE.Color(1.0, 0.86, 0.6), attenuationDistance: 25 } });
  ball.add(dome);
  return { root, ringA, ringB, ringC, ball, blades, dome, F, side, domeCenterLocal: V3(0, 0, 3.0 + RS * (1 - Math.cos(cap)) - RS), domeR: RS };
}
const EYE_UNI = { uEyeGlow: { value: 1 } };

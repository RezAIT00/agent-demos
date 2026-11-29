/* ================= gears: true involute spur gears, meshing trains, escapement, pistons ================= */
const GM0 = 0.1;                                  // module (tooth size) of the unit gear geometry; instances are scaled to the wanted module
const GEAR_NS = [12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 80];
const GEARS = [];                                 // every gear instance of the film: {N, M, anim, col}
const gearGeoCache = {};
const GEAR_PA = 25 * Math.PI / 180, GEAR_ADD = 0.85, GEAR_DED = 1.15, GEAR_BL = 0.06;

// outline of one gear in unit-module space (tooth 0 centred on angle 0). Exposed so the meshing can be verified numerically.
function gearOutlinePts(N, K = 6) {
  const m = GM0, pa = GEAR_PA, rp = N * m / 2, rb = rp * Math.cos(pa), ra = rp + GEAR_ADD * m, rf = rp - GEAR_DED * m;
  const inv = (a) => Math.tan(a) - a;
  const psiP = (Math.PI * m / 2 - GEAR_BL * m) / (2 * rp);
  const psi = (r) => psiP + inv(pa) - inv(Math.acos(Math.min(1, rb / Math.max(r, rb))));
  const pts = []; const P = (r, a) => pts.push([r * Math.cos(a), r * Math.sin(a)]);
  const r0 = Math.max(rb, rf + 1e-4);
  for (let i = 0; i < N; i++) {
    const c = i * TAU / N;
    for (let k = 0; k <= K; k++) { const r = lerp(r0, ra, k / K); P(r, c - psi(r)); }
    P(ra, c);
    for (let k = K; k >= 0; k--) { const r = lerp(r0, ra, k / K); P(r, c + psi(r)); }
    if (rb > rf) P(rf, c + psi(rb));
    P(rf, c + Math.PI / N);
    if (rb > rf) P(rf, c + TAU / N - psi(rb));
  }
  return { pts, rp, rb, ra, rf };
}

function makeGearGeometry(N) {
  if (gearGeoCache[N]) return gearGeoCache[N];
  const m = GM0; const { pts, rp, ra, rf } = gearOutlinePts(N, N >= 48 ? 4 : 6);
  const shape = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const hubR = N >= 24 ? 0.26 * rf : 0.50 * rf, boreR = 0.5 * hubR;
  const bore = new THREE.Path(); bore.absarc(0, 0, boreR, 0, TAU, true); shape.holes.push(bore);
  if (N >= 24) {
    const ns = N < 36 ? 5 : N < 56 ? 6 : 8, rI = hubR + 0.7 * m, rO = rf - 1.7 * m, ws = Math.max(0.9 * m, 0.085 * rp);
    for (let k = 0; k < ns; k++) {
      const th = (k + 0.5) * TAU / ns, aI = Math.PI / ns - ws / (2 * rI), aO = Math.PI / ns - ws / (2 * rO);
      if (aI < 0.05 || aO < 0.05 || rO < rI + m) continue;
      const w = [];
      for (let j = 0; j <= 6; j++) { const a = th - aO + 2 * aO * j / 6; w.push(new THREE.Vector2(rO * Math.cos(a), rO * Math.sin(a))); }
      for (let j = 6; j >= 0; j--) { const a = th - aI + 2 * aI * j / 6; w.push(new THREE.Vector2(rI * Math.cos(a), rI * Math.sin(a))); }
      shape.holes.push(new THREE.Path(w));
    }
  }
  const T = 4.0 * m;
  const ext = { depth: T, bevelEnabled: true, bevelThickness: 0.16 * m, bevelSize: 0.12 * m, bevelOffset: -0.12 * m, bevelSegments: 2, steps: 1, curveSegments: 1 };
  const g1 = new THREE.ExtrudeGeometry(shape, ext); g1.translate(0, 0, -T / 2);
  const hs = new THREE.Shape(); hs.absarc(0, 0, hubR, 0, TAU, false);
  const hb = new THREE.Path(); hb.absarc(0, 0, boreR, 0, TAU, true); hs.holes.push(hb);
  const g2 = new THREE.ExtrudeGeometry(hs, { depth: T * 1.6, bevelEnabled: true, bevelThickness: 0.2 * m, bevelSize: 0.16 * m, bevelOffset: -0.16 * m, bevelSegments: 2, curveSegments: 20 }); g2.translate(0, 0, -T * 0.8);
  const parts = [g1, g2];
  if (N >= 20) for (let k = 0; k < 6; k++) {
    const a = k * TAU / 6, br = (hubR + boreR) * 0.5 + 0.0;
    const c = new THREE.CylinderGeometry(0.22 * m, 0.22 * m, T * 1.85, 8, 1); c.rotateX(Math.PI / 2); c.translate(br * Math.cos(a), br * Math.sin(a), 0); parts.push(c.toNonIndexed());
  }
  let geo = BGU.mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g));
  geo = BGU.toCreasedNormals(geo, 0.72);
  geo.userData = { N, rp, ra, rf };
  gearGeoCache[N] = geo; return geo;
}

const gearR = (N, m) => N * m / 2, gearRa = (N, m) => N * m / 2 + GEAR_ADD * m;
function rndType(rnd) { const r = rnd(); return r < 0.46 ? rnd() * 0.16 : r < 0.72 ? 0.28 + rnd() * 0.14 : r < 0.90 ? 0.60 + rnd() * 0.1 : 0.92 + rnd() * 0.08; }

// grow a meshing train inside `region` of one gear plane. gears[] holds {x, y, N, m, omega, theta}
function growTrain(gears, region, m, rnd, o = {}) {
  const list = o.list || GEAR_NS, clear = o.clear ?? 0.10 * m * 4, excl = o.exclude || [];
  const ok = (x, y, N, skip) => {
    const ra = gearRa(N, m);
    if (x - ra < region.u0 || x + ra > region.u1 || y - ra < region.v0 || y + ra > region.v1) return false;
    for (const e of excl) if (x + ra > e.x0 && x - ra < e.x1 && y + ra > e.y0 && y - ra < e.y1) return false;
    for (const g of gears) { if (g === skip) continue; const lim = ra + gearRa(g.N, g.m) + clear; const dx = g.x - x, dy = g.y - y; if (dx * dx + dy * dy < lim * lim) return false; }
    return true;
  };
  const queue = [];
  const addRoot = (x, y, N, omega, theta) => { const g = { x, y, N, m, omega, theta, root: true }; gears.push(g); queue.push(g); return g; };
  (o.seeds || []).forEach(s => { const g = { x: s.x, y: s.y, N: s.N, m, omega: s.omega, theta: s.theta, root: true, fixed: true }; gears.push(g); queue.push(g); });
  const grow = () => {
    while (queue.length && gears.length < (o.max || 9999)) {
      const par = queue.shift(); let kids = 0;
      const a0 = rnd() * TAU, nTry = 14;
      for (let t = 0; t < nTry && kids < (o.kids || 3); t++) {
        const ang = a0 + t * TAU / nTry + (rnd() - 0.5) * 0.3;
        const N2 = list[Math.floor(rnd() * list.length)];
        const d = gearR(par.N, m) + gearR(N2, m) + 0.0008 * m;
        const x = par.x + d * Math.cos(ang), y = par.y + d * Math.sin(ang);
        if (!ok(x, y, N2, par)) continue;
        const theta = (par.N * (ang - par.theta) + N2 * (ang + Math.PI) - Math.PI) / N2;   // phase that makes tooth meet gap
        const g = { x, y, N: N2, m, omega: -par.omega * par.N / N2, theta, parent: par };
        gears.push(g); queue.push(g); kids++;
      }
    }
  };
  grow();
  // fill remaining free space with new independent trains
  for (let s = 0; s < (o.extra ?? 40) && gears.length < (o.max || 9999); s++) {
    const N = list[Math.floor(rnd() * list.length)], ra = gearRa(N, m);
    const x = lerp(region.u0 + ra, region.u1 - ra, rnd()), y = lerp(region.v0 + ra, region.v1 - ra, rnd());
    if (!(region.u1 - region.u0 > 2 * ra && region.v1 - region.v0 > 2 * ra) || !ok(x, y, N, null)) continue;
    const vp = (0.25 + rnd() * 0.7) * (rnd() < 0.5 ? -1 : 1);
    addRoot(x, y, N, vp / gearR(N, m), rnd() * TAU); grow();
  }
  return gears;
}

// frame of a gear plane: local x = u, local y = v, local z (gear axis) = n, right handed (u x v = n)
function planeFrame(o, u, v) { const n = new THREE.Vector3().crossVectors(u, v).normalize(); return { o: o.clone(), u: u.clone().normalize(), v: v.clone().normalize(), n }; }
const _m4 = new THREE.Matrix4();
function emitGears(fr, gears, zOff, rnd, opt = {}) {
  for (const g of gears) {
    const s = g.m / GM0;
    _m4.makeBasis(fr.u.clone().multiplyScalar(s), fr.v.clone().multiplyScalar(s), fr.n.clone().multiplyScalar(s));
    const pos = fr.o.clone().addScaledVector(fr.u, g.x).addScaledVector(fr.v, g.y).addScaledVector(fr.n, zOff);
    _m4.setPosition(pos);
    GEARS.push({ N: g.N, M: _m4.clone(), anim: [0, g.omega * (opt.speed || 1), g.theta, 0], col: opt.col ? opt.col(g) : [rndType(rnd), Math.pow(rnd(), 1.6) * (opt.pat ?? 0.85), 0.25 + rnd() * 0.7] });
  }
}
// stacked layers of gears on a plane: layer k+1 starts with gears coaxial to some gears of layer k (shared shaft, same speed)
function gearWall(fr, region, m, rnd, layers, pitch, o = {}) {
  let prev = null;
  for (let k = 0; k < layers; k++) {
    const gears = [];
    const seeds = [];
    if (prev) for (const g of prev) if (rnd() < 0.34) { const N2 = GEAR_NS[Math.floor(rnd() * GEAR_NS.length)]; if (gearRa(N2, m) < 6.0) seeds.push({ x: g.x, y: g.y, N: N2, omega: g.omega, theta: rnd() * TAU }); }
    const seedsOk = []; for (const s of seeds) { // seeds are coaxial, they must not overlap each other
      if (seedsOk.every(q => Math.hypot(q.x - s.x, q.y - s.y) > gearRa(q.N, m) + gearRa(s.N, m) + 0.2)) seedsOk.push(s); }
    const lo = { ...o, seeds: (k === 0 && o.seeds0) ? o.seeds0 : seedsOk, exclude: k === 0 ? o.exclude : [], max: o.max };
    growTrain(gears, region, m, rnd, lo);
    emitGears(fr, gears, -k * pitch, rnd, { pat: o.pat, speed: o.speed });
    prev = gears;
  }
}

/* ---------- escapement parts: escape wheel, pallet fork, balance wheel ---------- */
function makeEscapeWheel(N = 30) {
  const m = GM0, rp = N * m / 2, ro = rp + 1.0 * m, ri = rp - 1.4 * m; const pts = [];
  for (let i = 0; i < N; i++) { const a = i * TAU / N, p = TAU / N; const q = (r, f) => new THREE.Vector2(r * Math.cos(a + f * p), r * Math.sin(a + f * p));
    pts.push(q(ri, 0.0)); pts.push(q(ri + 0.35 * (ro - ri), 0.10)); pts.push(q(ro, 0.55)); pts.push(q(ro * 0.985, 0.62)); pts.push(q(ri * 1.02, 0.80)); }
  const sh = new THREE.Shape(pts);
  const bore = new THREE.Path(); bore.absarc(0, 0, 0.18 * ri, 0, TAU, true); sh.holes.push(bore);
  for (let k = 0; k < 5; k++) { const th = (k + 0.5) * TAU / 5, w = []; const r1 = 0.32 * ri, r2 = 0.86 * ri, a1 = 0.52, a2 = 0.30;
    for (let j = 0; j <= 5; j++) { const a = th - a2 + 2 * a2 * j / 5; w.push(new THREE.Vector2(r2 * Math.cos(a), r2 * Math.sin(a))); }
    for (let j = 5; j >= 0; j--) { const a = th - a1 + 2 * a1 * j / 5; w.push(new THREE.Vector2(r1 * Math.cos(a), r1 * Math.sin(a))); }
    sh.holes.push(new THREE.Path(w)); }
  const T = 3.0 * m; let g = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: true, bevelThickness: 0.14 * m, bevelSize: 0.1 * m, bevelOffset: -0.1 * m, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -T / 2);
  g = BGU.toCreasedNormals(g, 0.7); g.userData = { rp, ro }; return g;
}
function makePalletFork(R, D) {                // pivot at origin, wheel centre at (0, -D) in local space, arms reach the wheel rim at +-spread
  const w = 0.55, sp = 0.50;                   // arm half width scale, angular spread (rad)
  const sh = new THREE.Shape();
  const a1 = -Math.PI / 2 - sp, a2 = -Math.PI / 2 + sp;
  const tip = (a, s) => new THREE.Vector2(R * 0.0 + (Math.cos(a) * D * 0.0) + s * 0, 0);
  // arms: from pivot ring outwards to two pallets near the wheel rim
  const px = [-1.2 * R * Math.sin(sp) * 1.05, 1.2 * R * Math.sin(sp) * 1.05];
  sh.moveTo(-0.55 * R * 0.5, 0.1 * R); sh.lineTo(0.55 * R * 0.5, 0.1 * R);
  sh.lineTo(px[1] + 0.2 * R, -D * 0.95); sh.lineTo(px[1] - 0.12 * R, -D * 1.02); sh.lineTo(px[1] - 0.22 * R, -D * 0.8); sh.lineTo(0.22 * R, -0.25 * R);
  sh.lineTo(-0.22 * R, -0.25 * R); sh.lineTo(px[0] + 0.22 * R, -D * 0.8); sh.lineTo(px[0] + 0.12 * R, -D * 1.02); sh.lineTo(px[0] - 0.2 * R, -D * 0.95);
  sh.lineTo(-0.55 * R * 0.5, 0.1 * R);
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.1 * R, 0, TAU, true); sh.holes.push(hole);
  const T = 0.35 * R; let g = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: true, bevelThickness: 0.02 * R, bevelSize: 0.02 * R, bevelOffset: -0.02 * R, bevelSegments: 2 }); g.translate(0, 0, -T / 2);
  return BGU.toCreasedNormals(g, 0.7);
}
function makeBalanceWheel(R) {
  const sh = new THREE.Shape(); sh.absarc(0, 0, R, 0, TAU, false);
  const h = new THREE.Path(); h.absarc(0, 0, R * 0.86, 0, TAU, true); sh.holes.push(h);
  const T = 0.16 * R; const rim = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: true, bevelThickness: 0.015 * R, bevelSize: 0.015 * R, bevelOffset: -0.015 * R, bevelSegments: 2, curveSegments: 40 }); rim.translate(0, 0, -T / 2);
  const parts = [rim];
  for (let k = 0; k < 3; k++) { const a = k * TAU / 3; const b = new THREE.BoxGeometry(R * 0.9, R * 0.08, T * 0.7); b.translate(R * 0.45, 0, 0); b.rotateZ(a); parts.push(b.toNonIndexed()); }
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + 0.3; const c = new THREE.CylinderGeometry(R * 0.07, R * 0.07, T * 1.9, 10); c.rotateX(Math.PI / 2); c.translate(R * 0.93 * Math.cos(a), R * 0.93 * Math.sin(a), 0); parts.push(c.toNonIndexed()); }
  const hub = new THREE.CylinderGeometry(R * 0.12, R * 0.12, T * 2.6, 16); hub.rotateX(Math.PI / 2); parts.push(hub.toNonIndexed());
  // hairspring: flat spiral of small segments
  const sp = []; for (let i = 0; i <= 220; i++) { const a = i * 0.20, r = R * (0.14 + 0.55 * i / 220); sp.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 0)); }
  const spring = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 440, R * 0.012, 5, false); parts.push(spring.toNonIndexed());
  return BGU.toCreasedNormals(BGU.mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g)), 0.7);
}

/* ---------- generic prop geometries ---------- */
function lathe(profile, seg = 32) { return new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(p[0], p[1])), seg); }
function pistonHousing(R, Lh) {                // axis = +y, base at y=0
  const p = [[0.0, 0], [R * 1.25, 0], [R * 1.25, Lh * 0.05], [R * 1.12, Lh * 0.05], [R * 1.12, Lh * 0.12], [R * 1.0, Lh * 0.12], [R, Lh * 0.18], [R, Lh * 0.82], [R * 1.12, Lh * 0.88], [R * 1.12, Lh * 0.95], [R * 1.25, Lh * 0.95], [R * 1.25, Lh], [R * 0.45, Lh], [0.0, Lh]];
  const g = lathe(p, 28); return BGU.toCreasedNormals(g.toNonIndexed(), 0.7);
}
function pistonRod(R, Lr) {                    // axis = +y from y=0 (slides up)
  const p = [[0, 0], [R * 0.5, 0], [R * 0.5, Lr * 0.9], [R * 0.9, Lr * 0.9], [R * 0.9, Lr * 0.94], [R * 1.5, Lr * 0.94], [R * 1.5, Lr], [0, Lr]];
  return BGU.toCreasedNormals(lathe(p, 20).toNonIndexed(), 0.7);
}
function ringTorus(R, r, seg = 28, tub = 10) { return BGU.toCreasedNormals(new THREE.TorusGeometry(R, r, tub, seg).toNonIndexed(), 0.7); }


// ------------------------------------------------------------------------------------------
// Gears: true involute tooth profiles -> THREE.Shape -> ExtrudeGeometry (bevelled)
// Geometry is built at module 1; instances are scaled by the module.
// ------------------------------------------------------------------------------------------
const PRESSURE = 20 * DEG;
const invo = (a) => Math.tan(a) - a;

function involutePoints(N, fp) {
  const rp = N / 2, rb = rp * Math.cos(PRESSURE), ra = rp + 1.0, rf = rp - 1.25;
  const back = 0.04; // backlash per flank, module units -> meshing teeth never touch
  const psi = (r) => {
    const a = Math.acos(Math.min(1, rb / Math.max(r, rb)));
    return Math.PI / (2 * N) + invo(PRESSURE) - invo(a) - back / rp;
  };
  const r0 = Math.max(rb, rf);
  const pts = [];
  const P = (r, a) => pts.push(new THREE.Vector2(r * Math.cos(a), r * Math.sin(a)));
  for (let k = 0; k < N; k++) {
    const th = 2 * Math.PI * k / N;
    const psiB = psi(r0);
    // root (gap centre -> lower flank)
    const gapHalf = Math.PI / N;
    const rootEnd = psiB + Math.min(0.32 / rf, (gapHalf - psiB) * 0.45);
    P(rf, th - gapHalf);
    P(rf, th - lerp(gapHalf, rootEnd, 0.55));
    P(rf, th - rootEnd);
    if (rf < rb) {
      P(lerp(rf, rb, 0.40), th - psiB - (rootEnd - psiB) * 0.35);
      P(lerp(rf, rb, 0.80), th - psiB - (rootEnd - psiB) * 0.05);
    }
    // lower flank (rising)
    for (let i = 0; i <= fp; i++) { const r = r0 + (ra - r0) * Math.pow(i / fp, 1.35); P(r, th - psi(r)); }
    // tip land
    const pa = psi(ra);
    P(ra, th - pa * 0.4); P(ra, th + pa * 0.4);
    // upper flank (falling)
    for (let i = fp; i >= 0; i--) { const r = r0 + (ra - r0) * Math.pow(i / fp, 1.35); P(r, th + psi(r)); }
    if (rf < rb) {
      P(lerp(rf, rb, 0.80), th + psiB + (rootEnd - psiB) * 0.05);
      P(lerp(rf, rb, 0.40), th + psiB + (rootEnd - psiB) * 0.35);
    }
    P(rf, th + rootEnd);
    P(rf, th + lerp(gapHalf, rootEnd, 0.55));
  }
  return pts;
}
function circlePath(r, segs, cw, cx = 0, cy = 0) {
  const p = new THREE.Path();
  for (let i = 0; i <= segs; i++) {
    const a = (cw ? -1 : 1) * 2 * Math.PI * i / segs;
    const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
    if (i === 0) p.moveTo(x, y); else p.lineTo(x, y);
  }
  return p;
}
function gearDims(N) {
  const rp = N / 2, rf = rp - 1.25;
  const shaftR = Math.min(0.45 + 0.05 * N, 0.16 * rp + 0.45);
  const hubR = Math.min(shaftR + 0.8 + 0.05 * N, rf - 1.1);
  const thick = 1.7 + 0.03 * N;
  return { rp, rf, ra: rp + 1, shaftR, hubR, thick };
}
function finishGeo(parts, crease = 34 * DEG) {
  const list = parts.map(g => { const n = g.index ? g.toNonIndexed() : g; if (n.attributes.uv) n.deleteAttribute('uv'); return n; });
  let g = BGU.mergeGeometries(list, false);
  g = BGU.toCreasedNormals(g, crease);
  g = BGU.mergeVertices(g, 1e-4);
  g.computeBoundingSphere();
  return g;
}
function hexBolt(r, h) {
  const g = new THREE.CylinderGeometry(r, r, h, 6, 1); g.rotateX(Math.PI / 2);
  return g;
}
const _gearGeoCache = new Map();
function gearGeometry(N, quality = 'mid') {
  const key = N + quality;
  if (_gearGeoCache.has(key)) return _gearGeoCache.get(key);
  const q = quality === 'hero' ? { fp: 16, bs: 4, cs: 40 } : quality === 'low' ? { fp: 3, bs: 1, cs: 10 } : { fp: 5, bs: 2, cs: 14 };
  const d = gearDims(N);
  const shape = new THREE.Shape(involutePoints(N, q.fp));
  shape.holes.push(circlePath(d.shaftR, q.cs, true));
  if (N >= 26) {
    const ns = N >= 56 ? 6 : 5;
    const rimIn = d.rf - 1.25 - 0.012 * N, hubOut = d.hubR + 0.35;
    const sw = 0.8 + 0.03 * N;
    if (rimIn - hubOut > 1.2) {
      for (let j = 0; j < ns; j++) {
        const cj = 2 * Math.PI * (j + 0.5) / ns;
        const aO = Math.PI / ns - Math.asin(Math.min(0.99, sw / 2 / rimIn));
        const aI = Math.PI / ns - Math.asin(Math.min(0.99, sw / 2 / hubOut));
        if (aI < 0.06) continue;
        const p = new THREE.Path();
        const segO = Math.max(4, Math.round(q.cs * aO));
        const segI = Math.max(2, Math.round(q.cs * aI * 0.6));
        const cr = 0.35; // corner rounding pull
        for (let i = 0; i <= segO; i++) {
          const a = cj + aO - 2 * aO * i / segO;
          const rr = rimIn - (i === 0 || i === segO ? cr * 0.6 : 0);
          const x = rr * Math.cos(a), y = rr * Math.sin(a);
          if (i === 0) p.moveTo(x, y); else p.lineTo(x, y);
        }
        for (let i = 0; i <= segI; i++) {
          const a = cj - aI + 2 * aI * i / segI;
          const rr = hubOut + (i === 0 || i === segI ? cr * 0.6 : 0);
          p.lineTo(rr * Math.cos(a), rr * Math.sin(a));
        }
        p.lineTo((rimIn - cr * 0.6) * Math.cos(cj + aO), (rimIn - cr * 0.6) * Math.sin(cj + aO));
        shape.holes.push(p);
      }
    }
  } else if (N >= 16) {
    const nh = N >= 20 ? 5 : 4;
    const rm = (d.hubR + d.rf - 0.9) / 2;
    const hr = Math.min(d.rf - 0.9 - rm, rm - d.hubR - 0.2, rm * Math.sin(Math.PI / nh) - 0.35) * 0.9;
    if (hr > 0.35) for (let j = 0; j < nh; j++) {
      const a = 2 * Math.PI * (j + 0.5) / nh;
      shape.holes.push(circlePath(hr, Math.max(10, q.cs - 2), true, rm * Math.cos(a), rm * Math.sin(a)));
    }
  }
  const ext = new THREE.ExtrudeGeometry(shape, {
    depth: d.thick, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.11, bevelOffset: -0.11,
    bevelSegments: q.bs, curveSegments: q.cs, steps: 1
  });
  ext.translate(0, 0, -d.thick / 2);
  const parts = [ext];
  // hub boss (lathe) protruding on both faces
  const hb = d.thick / 2 + 0.45;
  const prof = [
    new THREE.Vector2(d.shaftR, -hb), new THREE.Vector2(d.hubR * 0.92, -hb), new THREE.Vector2(d.hubR, -hb + 0.12),
    new THREE.Vector2(d.hubR, hb - 0.12), new THREE.Vector2(d.hubR * 0.92, hb), new THREE.Vector2(d.shaftR, hb)
  ];
  const lathe = new THREE.LatheGeometry(prof, Math.max(12, q.cs + 4));
  lathe.rotateX(Math.PI / 2);
  parts.push(lathe);
  // bolt heads ring
  if (quality !== 'low') {
    const nb = 6, br = (d.shaftR + d.hubR) / 2 + 0.05;
    for (let i = 0; i < nb; i++) {
      const a = 2 * Math.PI * i / nb;
      for (const s of [-1, 1]) {
        const b = hexBolt(Math.min(0.32, (d.hubR - d.shaftR) * 0.22), 0.28);
        b.translate(br * Math.cos(a), br * Math.sin(a), s * (hb + 0.1));
        parts.push(b);
      }
    }
  }
  const g = finishGeo(parts);
  g.userData = d;
  _gearGeoCache.set(key, g);
  return g;
}

// Escape wheel (club-tooth ratchet) and pallet anchor
function escapeWheelGeometry(N = 30) {
  const R = 10, rr = 8.4;
  const pts = [];
  for (let k = 0; k < N; k++) {
    const a0 = 2 * Math.PI * k / N, da = 2 * Math.PI / N;
    pts.push(new THREE.Vector2(rr * Math.cos(a0), rr * Math.sin(a0)));
    const a1 = a0 + da * 0.62; pts.push(new THREE.Vector2(R * Math.cos(a1), R * Math.sin(a1)));
    const a2 = a0 + da * 0.74; pts.push(new THREE.Vector2(R * Math.cos(a2), R * Math.sin(a2)));
    const a3 = a0 + da * 0.80; pts.push(new THREE.Vector2((R - 0.6) * Math.cos(a3), (R - 0.6) * Math.sin(a3)));
    const a4 = a0 + da * 0.96; pts.push(new THREE.Vector2(rr * Math.cos(a4), rr * Math.sin(a4)));
  }
  const s = new THREE.Shape(pts);
  s.holes.push(circlePath(0.6, 20, true));
  for (let j = 0; j < 4; j++) {
    const cj = 2 * Math.PI * (j + 0.5) / 4, p = new THREE.Path();
    const aO = Math.PI / 4 - 0.12, aI = Math.PI / 4 - 0.45;
    const ro = 7.2, ri = 2.2;
    for (let i = 0; i <= 10; i++) { const a = cj + aO - 2 * aO * i / 10; const f = [ro * Math.cos(a), ro * Math.sin(a)]; i ? p.lineTo(...f) : p.moveTo(...f); }
    for (let i = 0; i <= 4; i++) { const a = cj - aI + 2 * aI * i / 4; p.lineTo(ri * Math.cos(a), ri * Math.sin(a)); }
    s.holes.push(p);
  }
  const ext = new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelOffset: -0.08, bevelSegments: 2, curveSegments: 16 });
  ext.translate(0, 0, -0.45);
  const hub = new THREE.CylinderGeometry(1.6, 1.6, 2.0, 24); hub.rotateX(Math.PI / 2);
  return finishGeo([ext, hub]);
}
function anchorGeometry() {
  // pallet fork: arc arm spanning ~ 90deg of the escape wheel, pivot at origin (above the wheel)
  const s = new THREE.Shape();
  const pts = [];
  const arc = (r, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push(new THREE.Vector2(r * Math.cos(a), r * Math.sin(a))); } };
  // outer arc then pallets, inner arc back
  arc(9.6, -Math.PI / 2 - 0.95, -Math.PI / 2 + 0.95, 24);
  // right pallet hook
  const ar = -Math.PI / 2 + 0.95;
  pts.push(new THREE.Vector2(12.0 * Math.cos(ar + 0.02), 12.0 * Math.sin(ar + 0.02)));
  pts.push(new THREE.Vector2(12.2 * Math.cos(ar - 0.12), 12.2 * Math.sin(ar - 0.12)));
  arc(8.0, ar - 0.14, -Math.PI / 2 - 0.81, 20);
  const al = -Math.PI / 2 - 0.95;
  pts.push(new THREE.Vector2(12.2 * Math.cos(al + 0.12), 12.2 * Math.sin(al + 0.12)));
  pts.push(new THREE.Vector2(12.0 * Math.cos(al - 0.02), 12.0 * Math.sin(al - 0.02)));
  s.setFromPoints(pts);
  const ext = new THREE.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelOffset: -0.08, bevelSegments: 2, curveSegments: 12 });
  ext.translate(0, 0, -0.4);
  // stem to pivot
  const stem = new THREE.BoxGeometry(1.2, 8.2, 0.9); stem.translate(0, -4.3, 0);
  const piv = new THREE.CylinderGeometry(1.3, 1.3, 1.6, 20); piv.rotateX(Math.PI / 2);
  const crutch = new THREE.BoxGeometry(0.7, 16, 0.6); crutch.translate(0, 8, -0.9);
  const bob = new THREE.CylinderGeometry(3.2, 3.2, 0.9, 32); bob.rotateX(Math.PI / 2); bob.translate(0, 16.5, -0.9);
  return finishGeo([ext, stem, piv, crutch, bob]);
}

// ------------------------------------------------------------------------------------------
// Gear-train growth with exact meshing kinematics.
//   theta_child(t) = phi + PI - PI/Nc + (phi - theta_parent(t)) * Np/Nc     (tooth meets gap)
//   omega_child   = -omega_parent * Np / Nc
// ------------------------------------------------------------------------------------------
function growGearTrain(o) {
  const rng = o.rng, gears = o.gears || [];
  const queue = (o.queue || []).slice();
  const outerR = (g) => g.m * (g.N / 2 + 1.0) + 0.02;
  const shaftR = (g) => g.m * gearDims(g.N).hubR;
  const ok = (c, parent) => {
    if (!o.inRegion(c.x, c.y, outerR(c))) return false;
    for (const g of gears) {
      const dx = g.x - c.x, dy = g.y - c.y, dd = Math.hypot(dx, dy);
      if (g === parent) continue;
      if (g.sub === c.sub) { if (dd < outerR(g) + outerR(c) + o.clear) return false; }
      else { if (dd < outerR(c) + shaftR(g) + 0.05 || dd < outerR(g) + shaftR(c) + 0.05) { if (!(g.x === c.x && g.y === c.y)) return false; } }
    }
    return true;
  };
  for (const r of o.roots) { if (o.forceRoots || ok(r, null)) { gears.push(r); queue.push(r); } }
  let guard = 0;
  while (queue.length && gears.length < o.max && guard++ < 100000) {
    const p = queue.shift();
    let kids = 0;
    for (let attempt = 0; attempt < o.attempts && kids < o.maxKids; attempt++) {
      const Nc = rng.pick(o.teeth);
      const m = p.m;
      const phi = rng.range(0, Math.PI * 2);
      const dist = m * (p.N + Nc) / 2;
      const c = { x: p.x + dist * Math.cos(phi), y: p.y + dist * Math.sin(phi), N: Nc, m, sub: p.sub, parent: p };
      c.omega = -p.omega * p.N / Nc;
      if (Math.abs(c.omega) > o.maxOmega) continue;
      c.theta0 = phi + Math.PI - Math.PI / Nc + (phi - p.theta0) * p.N / Nc;
      if (!ok(c, p)) continue;
      gears.push(c); queue.push(c); kids++;
      // compound gear sharing the shaft in a neighbouring sub-layer
      if (o.subs > 1 && rng.next() < o.compound) {
        const sub2 = (c.sub + 1 + rng.int(0, o.subs - 2)) % o.subs;
        const N2 = rng.pick(o.teeth);
        const m2 = rng.next() < 0.7 ? m : rng.pick(o.modules);
        const c2 = { x: c.x, y: c.y, N: N2, m: m2, sub: sub2, omega: c.omega, theta0: rng.range(0, 6.28), parent: null, compoundOf: c };
        if (ok(c2, null)) { gears.push(c2); queue.push(c2); }
      }
    }
  }
  return gears;
}

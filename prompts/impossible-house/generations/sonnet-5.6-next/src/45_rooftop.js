// ---------------------------------------------------------------- the roof: the endless stair and the aqueduct
// THE STAIR. From STAIR.eye the ring is the classic ever-rising staircase. Geometrically the fourth
// flight stops short of the first, higher and nearer to that eye: it is the exact homothetic image
// (about the eye, ratio mu) of the doorway on the first landing. A portal joins the two, and its map
// is that homothety's inverse, so (a) from the special viewpoint the join is invisible by construction
// and (b) walking it takes you from the top back to the bottom.
const STAIR = (() => {
  const eye = V3(-15, 22, -15), y0 = 6.0, rise = 0.1, W = 1.4;
  const n = [6, 6, 8, 8];
  const y = [y0]; for (const k of n) y.push(y[y.length - 1] + k * rise);
  const mu = (eye.y - y[4]) / (eye.y - y0);
  const x4 = eye.x + mu * (-3 - eye.x);
  const zEnd = eye.z + mu * (-2.3 - eye.z);
  const H = M4().makeTranslation(eye.x, eye.y, eye.z).multiply(M4().makeScale(mu, mu, mu)).multiply(M4().makeTranslation(-eye.x, -eye.y, -eye.z));
  return { eye, y0, y, rise, W, n, mu, x4, zEnd, H };
})();
// Tread layout of the fourth flight: tread lengths shrink with the taper.
const F4 = (() => {
  const z0 = 2.3, z1 = STAIR.zEnd, n = STAIR.n[3];
  const w = Array.from({ length: n }, (_, i) => lerp(1, STAIR.mu, (i + 0.5) / n));
  const total = w.reduce((a, b) => a + b, 0);
  const zs = [z0];
  for (let i = 0; i < n; i++) zs.push(zs[i] - ((z0 - z1) * w[i]) / total);
  const scaleAt = (z) => lerp(1, STAIR.mu, clamp((z0 - z) / (z0 - z1)));
  return { zs, scaleAt };
})();
// Height of the walking surface along each flight (used by the camera path and by walk mode).
function stairHeight(flightIndex, along) {
  const { y, n, rise } = STAIR;
  const k = Math.min(n[flightIndex], Math.max(1, Math.floor(along * n[flightIndex]) + 1));
  return y[flightIndex] + k * rise;
}

const AQ = (() => {
  const frame = frameM(-40, 0, -34, Math.PI);
  const eye = V3(-12, 18, -12);                       // local coordinates
  const P = [V3(0, 4.0, 0), V3(8, 3.85, 0), V3(8, 3.70, 6), V3(6, 3.60, 6)];
  const E = P[3];
  const mu = eye.x / (eye.x - E.x);                   // puts the open end of leg three exactly above the start
  const H = M4().makeTranslation(eye.x, eye.y, eye.z).multiply(M4().makeScale(mu, mu, mu)).multiply(M4().makeTranslation(-eye.x, -eye.y, -eye.z));
  const toWorld = (v) => v.clone().applyMatrix4(frame);
  return { frame, eye, P, E, mu, H, toWorld, eyeWorld: toWorld(eye) };
})();

// One slab of stair: from a to b along `axis`, centred on `c` across, with per-end tread, base and width.
function stairSlab(g, a, b, o) {
  // a, b: {p: Vector3 (centre line, y = tread top), w, base}; travel a -> b
  const dir = b.p.clone().sub(a.p).setY(0).normalize();
  const side = V3(0, 1, 0).cross(dir).normalize();            // left of travel
  const corner = (e, s, y) => V3(e.p.x + side.x * s * e.w / 2, y, e.p.z + side.z * s * e.w / 2);
  const quad = (p0, p1, p2, p3, n, seg = 0.28) => {
    const lu = Math.max(p0.distanceTo(p1), p3.distanceTo(p2)), lv = Math.max(p0.distanceTo(p3), p1.distanceTo(p2));
    g.surface(Math.max(1, Math.ceil(lu / seg)), Math.max(1, Math.ceil(lv / seg)), (s, t) => {
      const p = p0.clone().lerp(p1, s).lerp(p3.clone().lerp(p2, s), t);
      return { p, n, u: s * lu, v: t * lv };
    });
  };
  const ya = a.p.y, yb = b.p.y;
  // tread
  g.mat(MAT.STONE, o.stone || '#d6c29c', 0.72);
  quad(corner(a, -1, ya), corner(b, -1, yb), corner(b, 1, yb), corner(a, 1, ya), V3(0, 1, 0), 0.22);
  // riser
  if (o.riser) {
    g.mat(MAT.PLASTER, '#b9805a', 0.9);
    quad(corner(a, -1, ya - o.riser), corner(a, 1, ya - o.riser), corner(a, 1, ya), corner(a, -1, ya), dir.clone().negate());
    g.mat(MAT.STONE, '#e3d3b0', 0.65);
    const lip = dir.clone().multiplyScalar(-0.035);
    quad(corner(a, -1, ya).add(lip), corner(a, 1, ya).add(lip), corner(a, 1, ya + 0.002), corner(a, -1, ya + 0.002), V3(0, 1, 0));
    quad(corner(a, -1, ya - 0.035).add(lip), corner(a, 1, ya - 0.035).add(lip), corner(a, 1, ya).add(lip), corner(a, -1, ya).add(lip), dir.clone().negate());
  }
  // flanks down to the base
  for (const s of o.sides) {
    g.mat(MAT.PLASTER, o.color || PAL.limeWarm, 0.92);
    quad(corner(a, s, a.base), corner(b, s, b.base), corner(b, s, yb), corner(a, s, ya), side.clone().multiplyScalar(s), 0.45);
  }
}
function parapet(g, a, b, s, h = 0.36, t = 0.15) {
  // a, b as in stairSlab; sits on the edge `s` of the tread
  const dir = b.p.clone().sub(a.p).setY(0).normalize();
  const side = V3(0, 1, 0).cross(dir).normalize();
  const L = Math.hypot(b.p.x - a.p.x, b.p.z - a.p.z);
  const sc = a.w / STAIR.W;
  const mid = a.p.clone().add(b.p).multiplyScalar(0.5).addScaledVector(side, (s * (a.w + b.w)) / 4 - (s * t * sc) / 2);
  const m = basisM(V3(mid.x, a.p.y, mid.z), dir, V3(0, 1, 0), dir.clone().cross(V3(0, 1, 0)));
  g.within(m, () => {
    g.mat(MAT.PLASTER, PAL.lime, 0.92);
    g.box(-L / 2, 0, (-t * sc) / 2, L / 2, h * sc, (t * sc) / 2, 0.22, 'y');
    g.mat(MAT.CLAY, PAL.terra, 0.8);
    g.rbox(0, (h + 0.03) * sc, 0, L + 0.004, 0.06 * sc, (t + 0.06) * sc, 0.018 * sc, 0.25);
  });
}

function buildStair(cell, g, garden) {
  const { y, rise, W, mu, x4, H } = STAIR;
  const E = (p, w, base) => ({ p, w, base });
  const bases = [0, 0, 0, 0];
  const flights = [
    { from: V3(-2.3, 0, -3), to: V3(2.3, 0, -3), k: 0, outer: 1, inner: -1 },
    { from: V3(3, 0, -2.3), to: V3(3, 0, 2.3), k: 1, outer: 1, inner: -1 },
    { from: V3(2.3, 0, 3), to: V3(x4 + 0.7, 0, 3), k: 2, outer: 1, inner: -1 },
  ];
  for (const f of flights) {
    const n = STAIR.n[f.k];
    for (let i = 0; i < n; i++) {
      const p0 = f.from.clone().lerp(f.to, i / n), p1 = f.from.clone().lerp(f.to, (i + 1) / n);
      const top = y[f.k] + (i + 1) * rise;
      p0.y = p1.y = top;
      stairSlab(g, E(p0, W, bases[f.k]), E(p1, W, bases[f.k]), { riser: rise, sides: [-1, 1] });
      parapet(g, E(p0, W), E(p1, W), f.outer);
      parapet(g, E(p0, W), E(p1, W), f.inner, 0.14, 0.12);
    }
  }
  for (let i = 0; i < STAIR.n[3]; i++) {
    const za = F4.zs[i], zb = F4.zs[i + 1], sa = F4.scaleAt(za), sb = F4.scaleAt(zb);
    const top = y[3] + (i + 1) * rise;
    const a = E(V3(x4, top, za), W * sa, STAIR.eye.y * (1 - sa)), b = E(V3(x4, top, zb), W * sb, STAIR.eye.y * (1 - sb));
    stairSlab(g, a, b, { riser: rise * sa, sides: [-1, 1] });
    parapet(g, a, b, 1);
    parapet(g, a, b, -1, 0.14, 0.12);
    // its underside: the fourth flight leaves the ground as it climbs
    g.mat(MAT.PLASTER, '#cbb592', 0.92);
    const n = V3(0, zb - za, a.base - b.base).normalize();
    if (n.y > 0) n.negate();
    g.surface(2, 2, (u, v) => {
      const e = v ? b : a;
      return { p: V3(x4 + (u - 0.5) * e.w, e.base, e.p.z), n, u: u * e.w, v: v * Math.abs(zb - za) };
    });
  }
  // two slim columns under its raised end, so that from the ground it reads as a flying stair
  for (const side of [-1, 1]) {
    const z = STAIR.zEnd + 0.34, sc = F4.scaleAt(z), top = STAIR.eye.y * (1 - sc), x = x4 + side * 0.46 * sc;
    g.mat(MAT.MARBLE, '#d9cdb4', 0.35);
    g.lathe([[0.17, 0], [0.17, 0.16], [0.11, 0.22], [0.088, top * 0.55], [0.078, top - 0.34], [0.1, top - 0.28], [0.078, top - 0.22]], 16, x, 0, z);
    g.mat(MAT.STONE, PAL.stone, 0.7);
    g.lathe([[0.08, top - 0.22], [0.12, top - 0.14], [0.17, top - 0.08], [0.17, top - 0.05], [0.001, top - 0.05]], 16, x, 0, z);
    g.rbox(x, top - 0.015, z, 0.34, 0.07, 0.42, 0.014);
  }
  // landings: square blocks at the corners with their outer faces and parapets
  const landing = (cx, cz, top, faces) => {
    g.mat(MAT.STONE, '#d6c29c', 0.72);
    g.plane(V3(cx - 0.7, top, cz + 0.7), V3(1.4, 0, 0), V3(0, 0, -1.4), 0.22);
    for (const f of faces) {
      const [nx, nz] = f;
      g.mat(MAT.PLASTER, PAL.limeWarm, 0.92);
      const o = V3(cx + nx * 0.7 - nz * 0.7, 0, cz + nz * 0.7 + nx * 0.7);
      g.plane(o, V3(nz * 1.4, 0, -nx * 1.4), V3(0, top, 0), 0.45);
      const along = V3(-nz, 0, nx);
      const p0 = V3(cx + nx * 0.0, top, cz + nz * 0.0).addScaledVector(along, -0.7), p1 = V3(cx, top, cz).addScaledVector(along, 0.7);
      const dir = along, side = V3(0, 1, 0).cross(dir).normalize();
      const s = side.dot(V3(nx, 0, nz)) > 0 ? 1 : -1;
      parapet(g, E(p0, W), E(p1, W), s);
    }
  };
  landing(-3, -3, y[0], [[-1, 0], [0, -1]]);
  landing(3, -3, y[1], [[1, 0], [0, -1]]);
  landing(3, 3, y[2], [[1, 0], [0, 1]]);
  landing(x4, 3, y[3], [[-1, 0], [0, 1]]);

  // an arch stands at every corner; the one on the first landing also exists as its homothetic twin
  const archAt = (m) => g.within(m, () => {
    const o = { x: 0, y: 0, w: 1.2, spring: 1.86, kind: 'horseshoe' };
    g.mat(MAT.PLASTER, PAL.lime, 0.92);
    g.within(frameM(0, 0, 0.09, 0), () => wall(g, -0.77, 0, 0.77, 2.94, 0.18, [o], { seg: 0.15 }));
    archTrim(g, o, 0.115, 0.025, '#a8492f', '#f1e4cb', 17, 0.09);
    g.within(frameM(0, 0, -0.09, Math.PI), () => archTrim(g, o, 0.115, 0.025, '#a8492f', '#f1e4cb', 17));
    g.mat(MAT.STONE, PAL.stone, 0.7); g.rbox(0, 2.97, 0, 1.64, 0.07, 0.28, 0.02);
    g.mat(MAT.CLAY, PAL.terra, 0.8);
    for (let x = -0.72; x < 0.78; x += 0.18) g.tube([V3(x, 3.03, -0.17), V3(x, 3.03, 0.17)], 0.056, 8);
    g.mat(MAT.BRASS, PAL.brass, 0.3); g.ellipsoid(0, 3.24, 0, 0.08, 0.11, 0.08);
  });
  archAt(frameM(-3, y[0], -2.3, 0));
  g.within(H, () => archAt(frameM(-3, y[0], -2.3, 0)));
  archAt(frameM(2.3, y[1], -3, Math.PI / 2));
  archAt(frameM(3, y[2], 2.3, 0));
  archAt(frameM(x4 + 0.7, y[3], 3, Math.PI / 2));

  // windows on the outer faces, kept well clear of the seam
  const winAt = (x, ym, z, yaw, w = 0.62, h = 1.0, open = 0.0) => g.within(frameM(x, 0, z, yaw), () => shutteredWindow(g, 0, ym, w, h, { open }));
  for (const [x, o] of [[-0.9, 0.0], [1.2, 1.3], [3.0, 0]]) { winAt(x, 3.9, -3.702, Math.PI, 0.62, 1.0, o); winAt(x, 1.5, -3.702, Math.PI, 0.62, 1.0, 0); }
  for (const z of [-2.2, 0.4, 2.8]) { winAt(3.702, 4.4, z, Math.PI / 2, 0.62, 1.0, z > 0 ? 1.2 : 0); winAt(3.702, 1.9, z, Math.PI / 2); }
  for (const x of [-4.4, -2.0, 0.6, 2.6]) { winAt(x, 4.6, 3.702, 0); winAt(x, 1.8, 3.702, 0, 0.62, 1.0, 1.3); }
  for (const z of [1.4, 3.0]) { winAt(x4 - 0.7 * F4.scaleAt(z) - 0.012, 5.0, z, -Math.PI / 2, 0.6, 0.98, 0); winAt(x4 - 0.7 * F4.scaleAt(z) - 0.012, 2.3, z, -Math.PI / 2, 0.6, 0.98, 1.1); }
  // door at the foot of the first face
  g.within(frameM(-2.35, 0, -3.704, Math.PI), () => {
    g.mat(MAT.PAINT, PAL.blue, 0.55);
    g.polygon(archOutline(0, 0, 1.1, 1.65), [], (u, v) => V3(u, v, 0.012), V3(0, 0, 1), 0.3);
    archTrim(g, { x: 0, y: 0, w: 1.1, spring: 1.65, kind: 'round' }, 0.16, 0.07, '#1f5a96', '#f0e4ca', 13);
  });

  // inside the square well: inner walls, a pool far below and a lemon tree
  for (const [z, yaw] of [[-2.298, 0], [2.298, Math.PI]]) for (const x of [-1.4, 0.4]) g.within(frameM(x, 0, z, yaw), () => shutteredWindow(g, 0, 3.2, 0.55, 0.95, { open: 1.35 }));
  g.within(frameM(2.298, 0, 0, -Math.PI / 2), () => { shutteredWindow(g, -0.9, 3.7, 0.55, 0.95, { open: 0.1 }); shutteredWindow(g, 0.9, 1.7, 0.55, 0.95, { open: 1.3 }); });
  g.mat(MAT.AZULEJO, '#17706e', 0.2, 0.2);
  g.box(-1.9, 0, -0.2, -0.1, 0.34, 1.6, 0.25, 'y');
  const pool = new GB();
  pool.plane(V3(-1.8, 0.35, 1.5), V3(1.6, 0, 0), V3(0, 0, -1.6), 0.3);
  cell.water(pool.geometry(), { ripple: 0.014, opacity: 0.55 });
  pot(g, 0.9, 0, -0.9, 0.42, 0.6, PAL.terraDeep);
  garden.lemonTree(g, 0.9, 0.5, -0.9, 0.95, 1500, 20);
  garden.fern(g, 1.6, 0, 1.4, 1.3, '#2f6fa8');

  // each landing keeps its own keepsake, so that "back where we started" is unmistakable
  pot(g, -3.52, y[0] + 0.39, -3.52, 0.17, 0.24, '#2f6fa8');
  garden.lemonTree(g, -3.52, y[0] + 0.58, -3.52, 0.36, 520, 9);
  brassLamp(cell, g, -3.56, y[0] + 0.39, -2.72, 0.95, 0.12);
  urn(g, 3.52, y[1] + 0.39, -3.52, 0.82);
  garden.spiky(g, 3.5, y[2] + 0.39, 3.5, 0.85);
  garden.geranium(g, x4 - 0.52, y[3] + 0.39, 3.52, 1.05, '#d92b2b');
  // bougainvillea and ivy on the faces
  garden.bougainvillea(g, [[V3(1.9, 0.2, -3.74), V3(2.3, 2.2, -3.74), V3(1.7, 3.9, -3.74), V3(2.5, 5.4, -3.74), V3(3.5, 6.1, -3.74)], [V3(2.2, 2.5, -3.74), V3(0.9, 3.0, -3.74), V3(0.1, 2.75, -3.74)]], V3(0, 0, -1), { density: 12 });
  garden.bougainvillea(g, [[V3(-5.86, 0.2, 3.1), V3(-5.82, 2.0, 2.4), V3(-5.8, 3.6, 3.0), V3(-5.84, 5.4, 2.2), V3(-5.8, 6.9, 2.6)]], V3(-1, 0, 0), { density: 11 });
  for (let i = 0; i < 10; i++) garden.trail(g, V3(-2.3 + 0.04, 6.0 - 0.25, -1.9 + i * 0.4), 0.6 + (i % 3) * 0.5, 45);
}

// ---- the aqueduct ------------------------------------------------------------------------------
// Channel cross-section swept along a polyline. Every vertex also gets (across, height) coordinates so
// that the open end can be re-aimed at its partner (see the WARP vertex shader).
function aqueductSweep(g, pts, o) {
  // pts: [{p:Vector3 floor point, d:dir, a:across unit, s:arclength}], profile quads in (across, height)
  const W = 0.4, T = 0.16, wallH = 0.34;
  const bottom = (p) => o.bottom(p);
  const strips = [
    { id: MAT.AZULEJO, col: '#1e6d74', p1: 0.14, a: [-W, 0], b: [W, 0], n: [0, 1] },
    { id: MAT.PLASTER, col: '#d8c3a0', a: [W, 0], b: [W, wallH], n: [-1, 0] },
    { id: MAT.PLASTER, col: '#d8c3a0', a: [-W, wallH], b: [-W, 0], n: [1, 0] },
    { id: MAT.CLAY, col: PAL.terra, a: [W, wallH], b: [W + T, wallH], n: [0, 1] },
    { id: MAT.CLAY, col: PAL.terra, a: [-W - T, wallH], b: [-W, wallH], n: [0, 1] },
    { id: MAT.STONE, col: '#cdb690', a: [W + T, wallH], b: [W + T, null], n: [1, 0] },
    { id: MAT.STONE, col: '#cdb690', a: [-W - T, null], b: [-W - T, wallH], n: [-1, 0] },
  ];
  for (const st of strips) {
    g.mat(st.id, st.col, st.id === MAT.AZULEJO ? 0.25 : 0.82, st.p1 || 0);
    for (let i = 0; i < pts.length - 1; i++) {
      const q = [pts[i], pts[i + 1]];
      g.surface(1, st.b[1] === null || st.a[1] === null ? 3 : 2, (s, t) => {
        const e = q[s];
        const ac = lerp(st.a[0], st.b[0], t);
        const ha = st.a[1] === null ? bottom(e.p) - e.p.y : st.a[1], hb = st.b[1] === null ? bottom(e.p) - e.p.y : st.b[1];
        const h = lerp(ha, hb, t);
        const p = e.p.clone().addScaledVector(e.a, ac).add(V3(0, h, 0));
        const n = e.a.clone().multiplyScalar(st.n[0]).add(V3(0, st.n[1], 0)).normalize();
        return { p, n, u: e.s, v: st.n[1] ? ac : h };
      });
    }
  }
}
function aqueductPath() {
  // mitred polyline P0 -> P1 -> P2 -> E, subdivided
  const P = AQ.P, out = [];
  let s = 0;
  const outward = [V3(0, 0, -1), V3(1, 0, 0), V3(0, 0, 1)];
  for (let k = 0; k < 3; k++) {
    const a = P[k], b = P[k + 1], L = a.distanceTo(b), n = Math.ceil(L / 0.22);
    const across = outward[k];
    for (let i = k === 0 ? 0 : 1; i <= n; i++) {
      let ac = across;
      if (i === n && k < 2) ac = across.clone().add(outward[k + 1]);     // mitre: both offsets at once
      out.push({ p: a.clone().lerp(b, i / n), a: ac, s: s + (L * i) / n, leg: k });
    }
    s += L;
  }
  return out;
}
const AQ_LEN = (() => { let s = 0; for (let k = 0; k < 3; k++) s += AQ.P[k].distanceTo(AQ.P[k + 1]); return s; })();
// Warp attributes for a vertex (in world coords): [fromX, fromY, fromZ, toX, toY, toZ, weight]
function aqueductWarp(q) {
  const loc = q.clone().applyMatrix4(AQ.frame.clone().invert());
  const E = AQ.E;
  // arclength from the first corner along legs two and three
  let s, across;
  const onThree = loc.z > 6 - 0.62 && loc.x < 8 - 0.0 && (8 - loc.x) > (6 - loc.z);
  if (onThree) { s = 6 + (8 - loc.x); across = loc.z - 6; } else { s = clamp(loc.z, 0, 6); across = loc.x - 8; }
  const w = smooth(0.2, 8.0, s);
  if (w <= 0) return null;
  const near = smooth(6.0, 7.6, s);
  const from = V3(E.x, E.y + (loc.y - E.y) * near, E.z + clamp(across, -0.7, 0.7) * near);
  if (!onThree) from.y = E.y + (loc.y - E.y) * near;
  const to = from.clone().applyMatrix4(AQ.H);
  const f = AQ.toWorld(from), t = AQ.toWorld(to);
  const ground = smooth(0.0, E.y - 0.4, loc.y);                    // piers keep their feet on the ground
  return [f.x, f.y, f.z, t.x, t.y, t.z, w * ground];
}

function buildAqueduct(cell, g, garden, r) {
  const fixedG = new GB();                   // the parts that never move
  const wg = new GB(); wg.warp = []; wg.warpCur = aqueductWarp;
  const path = aqueductPath();
  const FOOT = 3.34;
  wg.within(AQ.frame, () => {
    aqueductSweep(wg, path, { bottom: () => FOOT });
    // underside
    wg.mat(MAT.STONE, '#bfa882', 0.85);
    for (let i = 0; i < path.length - 1; i++) {
      const q = [path[i], path[i + 1]];
      wg.surface(1, 2, (s, t) => ({ p: V3(q[s].p.x, FOOT, q[s].p.z).addScaledVector(q[s].a, lerp(-0.56, 0.56, t)), n: V3(0, -1, 0), u: q[s].s, v: t }));
    }
  });
  // arcaded piers under each leg
  const arcade = (from, to, count) => {
    const d = to.clone().sub(from), L = d.length(); d.normalize();
    const m = basisM(V3(from.x, 0, from.z), d, V3(0, 1, 0), d.clone().cross(V3(0, 1, 0)));
    wg.within(AQ.frame, () => wg.within(m, () => {
      const span = L / count;
      const openings = Array.from({ length: count }, (_, i) => ({ x: (i + 0.5) * span, y: 0, w: span - 0.62, spring: FOOT - 0.55 - (span - 0.62) / 2, kind: 'round' }));
      wg.mat(MAT.PLASTER, PAL.limeWarm, 0.92);
      wg.within(frameM(0, 0, 0.26, 0), () => wall(wg, -0.02, 0, L + 0.02, FOOT, 0.52, openings, { seg: 0.22 }));
      for (const o of openings) {
        archTrim(wg, o, 0.13, 0.035, '#a8492f', '#efe0c4', 13, 0.26);
        wg.within(frameM(2 * o.x, 0, -0.26, Math.PI), () => archTrim(wg, o, 0.13, 0.035, '#a8492f', '#efe0c4', 13));
      }
      for (let i = 0; i <= count; i++) { wg.mat(MAT.STONE, PAL.stone, 0.7); wg.rbox(clamp(i * span, 0.12, L - 0.12), FOOT - 0.52 - (span - 0.62) / 2, 0, 0.34, 0.09, 0.64, 0.02); }
    }));
  };
  arcade(V3(0.35, 0, 0), V3(8.0, 0, 0), 4);
  arcade(V3(8, 0, 0.28), V3(8, 0, 6.0), 3);
  arcade(V3(7.72, 0, 6), V3(6.25, 0, 6), 1);
  cell.warped(wg);

  // the spout: the homothetic continuation of leg three, so from the viewing line it IS leg three
  const stub = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, x = AQ.E.x - 1.2 * t;
    stub.push({ p: V3(x, AQ.E.y, 6), a: V3(0, 0, 1), s: AQ_LEN + 1.2 * t });
  }
  fixedG.within(AQ.frame, () => fixedG.within(AQ.H, () => {
    aqueductSweep(fixedG, stub, { bottom: () => FOOT });
    fixedG.mat(MAT.STONE, '#bfa882', 0.85);
    fixedG.plane(V3(6 - 1.2, FOOT, 6 - 0.56), V3(1.2, 0, 0), V3(0, 0, 1.12), 0.3);
  }));
  const lip = V3(AQ.E.x - 1.2, AQ.E.y, 6).applyMatrix4(AQ.H);          // local: where the water leaves

  fixedG.within(AQ.frame, () => {
    // two slender columns carry the spout
    for (const s of [-1, 1]) {
      fixedG.mat(MAT.MARBLE, '#d9cdb4', 0.35);
      fixedG.lathe([[0.15, 0], [0.15, 0.14], [0.1, 0.2], [0.085, 4.6], [0.1, 4.66], [0.085, 4.72]], 14, 0.2, 3.38, s * 0.5);
      fixedG.mat(MAT.STONE, PAL.stone, 0.7);
      fixedG.rbox(0.2, 8.16, s * 0.5, 0.3, 0.13, 0.28, 0.025);
    }
    fixedG.mat(MAT.STONE, PAL.stone, 0.7);
    fixedG.rbox(0.2, 8.2, 0, 0.24, 0.1, 1.2, 0.025);
    // wheel pit: a stone box with a pool, on a solid pier
    fixedG.mat(MAT.PLASTER, PAL.limeWarm, 0.92);
    fixedG.box(-2.45, 0, -0.74, 0.34, 2.62, 0.74, 0.35, 'y');
    fixedG.mat(MAT.STONE, PAL.stone, 0.75);
    fixedG.box(-2.5, 2.62, -0.8, 0.34, 2.74, 0.8, 0.3);
    for (const s of [-1, 1]) fixedG.rbox(-1.06, 3.05, s * 0.69, 2.84, 0.68, 0.15, 0.025, 0.25);
    fixedG.rbox(-2.42, 3.05, 0, 0.15, 0.68, 1.24, 0.025, 0.25);
    fixedG.box(0.0, 2.74, -0.62, 0.34, 3.74, 0.62, 0.25);
    fixedG.mat(MAT.AZULEJO, '#1f5a96', 0.2, 0.16);
    for (const s of [-1, 1]) fixedG.plane(V3(s < 0 ? 0.34 : -2.5, 2.74, s * 0.768), V3(s < 0 ? -2.84 : 2.84, 0, 0), V3(0, 0.6, 0), 0.3);
    // bearing posts for the axle
    fixedG.mat(MAT.WOOD, PAL.woodDark, 0.7);
    for (const s of [-1, 1]) { fixedG.rbox(-1.1, 3.78, s * 0.62, 0.2, 0.9, 0.12, 0.02); fixedG.rbox(-1.1, 4.2, s * 0.6, 0.3, 0.18, 0.16, 0.03); }
    // Escher's souvenirs: brass polyhedra on little pinnacles
    const poly = (p, kind) => {
      fixedG.mat(MAT.PLASTER, PAL.lime, 0.9);
      fixedG.lathe([[0.2, 0], [0.16, 0.08], [0.12, 1.15], [0.19, 1.22], [0.001, 1.24]], 8, p.x, p.y, p.z);
      fixedG.mat(MAT.BRASS, PAL.brass, 0.28);
      const geo = kind ? new THREE.IcosahedronGeometry(0.34, 0) : new THREE.OctahedronGeometry(0.36, 0);
      const add = (m) => {
        const pa = geo.attributes.position, na = geo.attributes.normal;
        for (let i = 0; i < pa.count; i += 3) {
          const ids = [0, 1, 2].map((k) => fixedG.vert(V3().fromBufferAttribute(pa, i + k).applyMatrix4(m).add(V3(p.x, p.y + 1.55, p.z)), V3().fromBufferAttribute(na, i + k).transformDirection(m), k, 0));
          fixedG.triF(...ids);
        }
      };
      add(M4()); add(M4().makeRotationFromEuler(new THREE.Euler(0.78, 0.78, 0)));
    };
    poly(V3(8.0, 4.15, 0), 0);
    poly(V3(-2.42, 3.38, -0.69), 1);
    // planting round the foot
    fixedG.mat(MAT.STONE, PAL.stoneDark, 0.8);
  });
  const L = (x, y, z) => AQ.toWorld(V3(x, y, z));
  for (const [x, z, s] of [[2.0, 1.1, 1.5], [4.2, 1.2, 1.2], [6.2, -1.0, 1.4], [9.4, 2.0, 1.6], [3.4, 6.8, 1.3], [-1.0, 1.6, 1.4], [-3.4, -0.4, 1.7]]) {
    const w = L(x, 0, z);
    const k = r.int(0, 2);
    if (k === 0) garden.fern(fixedG, w.x, 0, w.z, s); else if (k === 1) garden.geranium(fixedG, w.x, 0, w.z, s * 1.3, '#e23b30'); else garden.spiky(fixedG, w.x, 0, w.z, s * 1.2);
  }
  const tree = L(4.2, 0, 3.4);
  pot(fixedG, tree.x, 0, tree.z, 0.55, 0.65, PAL.terraDeep);
  garden.lemonTree(fixedG, tree.x, 0.55, tree.z, 0.9, 1400, 18);
  const cy = L(10.2, 0, 7.4); garden.cypress(fixedG, cy.x, 0, cy.z, 5.0, 1800);
  const cy2 = L(-2.0, 0, 5.6); garden.cypress(fixedG, cy2.x, 0, cy2.z, 4.2, 1500);
  const gb = L(1.6, 0, -0.55);
  garden.bougainvillea(fixedG, [[L(1.9, 0.1, -0.34), L(2.2, 1.4, -0.34), L(1.7, 2.6, -0.32), L(2.9, 3.25, -0.32), L(4.4, 3.15, -0.34)]], V3(0, 0, 1), { density: 11 });

  // ---- the water ----------------------------------------------------------------------------
  const sheet = (list, uOff, warped, half, uScale = 1, hh = 0.15) => {
    const b = new GB();
    if (warped) { b.warp = []; b.warpCur = aqueductWarp; }
    for (let i = 0; i < list.length - 1; i++) {
      const q = [list[i], list[i + 1]];
      const base = b.count;
      for (let k = 0; k <= 1; k++) for (let j = 0; j <= 6; j++) {
        const e = q[k], ac = lerp(-half, half, j / 6);
        const p = e.p.clone().addScaledVector(e.a, ac).add(V3(0, hh, 0));
        const m = warped ? AQ.frame : AQ.frame.clone().multiply(AQ.H);
        b.vert(p.applyMatrix4(m), V3(0, 1, 0), uOff + e.s * uScale, ac);
      }
      for (let j = 0; j < 6; j++) { b.triF(base + j, base + j + 7, base + j + 8); b.triF(base + j, base + j + 8, base + j + 1); }
    }
    return b.geometry();
  };
  cell.water(sheet(path, 0, true, 0.4), { flow: 28, ripple: 0.016, foam: 0.5, opacity: 0.62, warp: true });
  cell.water(sheet(stub, 0, false, 0.4), { flow: 28, ripple: 0.016, foam: 0.5, opacity: 0.62 });
  // pit pool
  const pg = new GB();
  pg.within(AQ.frame, () => pg.plane(V3(-2.36, 3.16, 0.62), V3(2.36, 0, 0), V3(0, 0, -1.24), 0.2));
  const pit = cell.water(pg.geometry(), { ripple: 0.016, foam: 0.35, opacity: 0.55 });
  // the fall: a sheet that leaves the lip and breaks on the wheel
  const fallW = 0.8 * AQ.mu;
  const wheelC = V3(-1.1, 4.2, 0), wheelR = 1.05;
  const topY = lip.y + 0.15 * AQ.mu, landY = wheelC.y + wheelR - 0.04;
  const makeSheet = (spread, push) => {
    const b = new GB();
    const rows = 40, cols = 10;
    b.within(AQ.frame, () => b.surface(cols, rows, (s, t) => {
      const drop = t * (topY - landY);
      const x = lip.x - 0.34 * Math.sqrt(t) - push * t;
      const wz = fallW * (1 + spread * t);
      return { p: V3(x - Math.sin(s * Math.PI) * 0.05 * t, topY - drop, (s - 0.5) * wz), n: V3(-1, 0.2, 0).normalize(), u: s, v: drop };
    }));
    return b.geometry();
  };
  cell.fall(makeSheet(0.25, 0.02));
  cell.fall(makeSheet(0.05, -0.07));
  // water carried over the wheel into the first leg
  const spill = new GB();
  spill.within(AQ.frame, () => spill.surface(10, 20, (s, t) => {
    const a = lerp(1.62, 0.05, t);
    const x = wheelC.x + Math.cos(a) * (wheelR + 0.06), yy = wheelC.y + Math.sin(a) * (wheelR + 0.06);
    return { p: V3(x + t * t * 0.1, yy - t * t * 0.12, (s - 0.5) * fallW * 1.1), n: V3(Math.cos(a), Math.sin(a), 0), u: s, v: t * 1.6 };
  }));
  cell.fall(spill.geometry());

  // spray and mist where the fall strikes the wheel, in step with the paddles
  const hit = L(lip.x - 0.36, landY, 0);
  const dir = (x, z) => V3(x, 0, z).transformDirection(AQ.frame);
  const burst = [], mist = [];
  for (let i = 0; i < 520; i++) {
    const side = dir(r.range(-1, 0.55), r.range(-0.9, 0.9));
    const sp = r.range(0.3, 1.5);
    // each droplet is born in the 70 ms after a paddle arrives, sixty times a loop
    const born = WHEEL.t0 + r.range(0, 0.07), life = DUR / 60;
    burst.push({ p: hit.clone().add(dir(r.range(-0.14, 0.14), r.range(-0.24, 0.24))), v: side.multiplyScalar(sp).add(V3(0, r.range(0.35, 1.7), 0)), phase: (((-born / life) % 1) + 1) % 1, cycles: 60, size: r.range(0.014, 0.034), alpha: r.range(0.5, 0.95) });
  }
  for (let i = 0; i < 110; i++) {
    const base = i < 70 ? hit : L(-1.7, 3.24, 0);
    mist.push({ p: base.clone().add(dir(r.range(-0.3, 0.3), r.range(-0.35, 0.35))), v: V3(r.range(-0.16, 0.16), r.range(0.1, 0.4), r.range(-0.16, 0.16)), phase: r(), cycles: r.int(24, 34), size: r.range(0.22, 0.5), alpha: r.range(0.045, 0.1) });
  }
  cell.spray(burst, { grav: 4.8 });
  cell.spray(mist, { grav: 0.05, soft: 1 });

  // drips from the wheel into the pit, with their rings
  const drop = new GB(); drop.mat(MAT.MARBLE, '#bfe4ea', 0.1); drop.ellipsoid(0, 0, 0, 0.026, 0.042, 0.026, 10, 8);
  const dropMesh = cell.dyn(drop, { cast: false });
  const dripFrom = L(DRIP.x, DRIP.y0, DRIP.z);
  cell.updates.push((tau) => {
    const t = ((tau - DRIP.t0) % DRIP.period + DRIP.period) % DRIP.period;
    dropMesh.visible = t < DRIP.fall;
    dropMesh.position.copy(dripFrom).add(V3(0, -4.9 * t * t, 0));
    const grow = t < DRIP.fall ? 1 : 0;
    dropMesh.scale.set(1, 1 + t * 1.4 * grow, 1);
    const rings = pit.material.uniforms.uRings.value;
    let n = 0;
    for (let k = 0; k < 2; k++) {
      const since = ((tau - DRIP.t0 - DRIP.fall) % DRIP.period + DRIP.period) % DRIP.period + k * DRIP.period;
      if (since < 1.6) rings[n++].set(dripFrom.x, dripFrom.z, since / 1.6, 2.2);
    }
    // unused slots must be cleared: the shader stops before them, yet a slot left over from an earlier
    // frame could still move the last bit of the water, so the picture depended on what came before
    for (let i = n; i < rings.length; i++) rings[i].set(0, 0, 0, 0);
    pit.material.uniforms.uRingN.value = n;
  });

  // ---- the wheel itself ----------------------------------------------------------------------
  const wheel = new THREE.Group();
  const w = new GB();
  w.mat(MAT.WOOD, '#7a4a24', 0.75);
  const rim = (rad, z, th) => { const c = []; for (let i = 0; i <= 48; i++) { const a = (i / 48) * TAU; c.push(V3(Math.cos(a) * rad, Math.sin(a) * rad, z)); } w.tube(c, th, 8, false); };
  for (const z of [-0.36, 0.36]) {
    rim(wheelR - 0.2, z, 0.052); rim(wheelR - 0.56, z, 0.034);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26; w.tube([V3(0, 0, z), V3(Math.cos(a) * (wheelR - 0.18), Math.sin(a) * (wheelR - 0.18), z)], 0.04, 8); }
  }
  for (let i = 0; i < WHEEL.paddles; i++) {
    const a = (i / WHEEL.paddles) * TAU;
    w.push(M4().makeRotationZ(a));
    w.mat(MAT.WOOD, i === 0 ? '#2f6fa8' : '#8a5a2e', 0.8);
    w.rbox(wheelR - 0.13, 0, 0, 0.28, 0.045, 0.86, 0.012, 0.2);
    w.rbox(wheelR - 0.02, 0.07, 0, 0.045, 0.17, 0.86, 0.012, 0.2);
    w.pop();
  }
  w.mat(MAT.IRON, PAL.iron, 0.4);
  w.tube([V3(0, 0, -0.72), V3(0, 0, 0.72)], 0.07, 12);
  w.mat(MAT.BRASS, PAL.brass, 0.3);
  for (const z of [-0.42, 0.42]) w.push(M4().makeRotationX(Math.PI / 2)).lathe([[0.001, z - 0.03], [0.17, z - 0.03], [0.17, z + 0.03], [0.001, z + 0.03]], 24).pop();
  cell.dyn(w, { parent: wheel });
  const holder = new THREE.Group();
  holder.applyMatrix4(AQ.frame);
  wheel.position.copy(wheelC);
  holder.add(wheel); cell.solid.add(holder);
  cell.updates.push((tau) => { wheel.rotation.z = wheelAngle(tau); });

  return fixedG;
}
const WHEEL = { revs: 5, paddles: 12, t0: 0.2 };
// A paddle arrives under the falling water every DUR/60 seconds; these are those moments.
const paddleTimes = () => Array.from({ length: WHEEL.revs * WHEEL.paddles }, (_, k) => WHEEL.t0 + (k * DUR) / (WHEEL.revs * WHEEL.paddles));
function wheelAngle(tau) {
  // paddle 0 sits at the splash point (95 degrees) at tau = t0; it turns toward the first leg
  return (95 * Math.PI) / 180 - ((tau - WHEEL.t0) / DUR) * TAU * WHEEL.revs;
}
const DRIP = { x: -1.95, y0: 3.86, z: 0.2, period: 1.25, t0: 0.35, get fall() { return Math.sqrt((this.y0 - 3.16) / 4.9); } };

// ---- the terrace garden and the country beyond its walls --------------------------------------
function roofGarden(cell, g, garden, r) {
  const X0 = -64, X1 = 24, Z0 = -62, Z1 = 24;
  g.mat(MAT.TILE, '#a9714f', 0.65, 0.5);
  g.plane(V3(X0, 0, Z1), V3(X1 - X0, 0, 0), V3(0, 0, Z0 - Z1), 0.62);
  // inlaid borders of glazed tile around the two monuments
  const band = (x0, z0, x1, z1, w = 0.45) => {
    g.mat(MAT.AZULEJO, '#1f5a96', 0.25, w / 2);
    for (const [a, b, c, d] of [[x0, z0, x1, z0 + w], [x0, z1 - w, x1, z1], [x0, z0 + w, x0 + w, z1 - w], [x1 - w, z0 + w, x1, z1 - w]]) g.plane(V3(a, 0.006, d), V3(c - a, 0, 0), V3(0, 0, b - d), 0.5);
  };
  band(-8.6, -7.6, 6.6, 6.6); band(-8.0, -7.0, 6.0, 6.0, 0.16);
  band(-52.6, -43.4, -37.2, -31.0); band(-22, -16, -10.5, -3.0, 0.3);
  // gravel beds with low clipped hedges
  const bed = (x, z, w, d, flower) => {
    g.mat(MAT.STONE, PAL.stone, 0.8);
    g.box(x - w / 2 - 0.12, 0, z - d / 2 - 0.12, x + w / 2 + 0.12, 0.16, z + d / 2 + 0.12, 0.6, 'y');
    g.mat(MAT.SOIL, '#4a3522'); g.plane(V3(x - w / 2, 0.165, z + d / 2), V3(w, 0, 0), V3(0, 0, -d), 0.4);
    const n = Math.floor(w * d * 55);
    for (let i = 0; i < n; i++) {
      const p = V3(x + r.range(-0.47, 0.47) * w, 0.2 + r.range(0, 0.18), z + r.range(-0.47, 0.47) * d);
      garden.leaf(p, garden.randomDir().add(V3(0, 0.8, 0)), r.range(0.09, 0.16), jitterColor(r.pick(['#4d7a2b', '#68923a', '#3a6420', '#7d9a4a']), r, 0.15), { sway: 0.2 });
      if (i % 9 === 0) garden.blooms(p.clone().add(V3(0, 0.13, 0)), 0.07, 6, 0.045, [flower], V3(0, 1, 0), { sway: 0.3 });
    }
  };
  for (const [x, z, w, d, f] of [[-11.5, 1.0, 1.6, 5.5, '#a97bd0'], [-1.0, 9.6, 6.5, 1.5, '#f2efe0'], [9.6, -1.0, 1.5, 6.5, '#a97bd0'], [-1.0, -10.4, 5.5, 1.4, '#f3b23a'], [-16.5, -22, 1.4, 6.0, '#d9207a'],
    [-34.0, -38, 1.5, 6.0, '#a97bd0'], [-44.5, -46.8, 8.0, 1.5, '#f2efe0'], [-56.2, -36, 1.5, 7.0, '#f3b23a'], [-45, -23.0, 7.0, 1.5, '#d9207a'], [-17, 11, 4, 1.4, '#f3b23a']]) bed(x, z, w, d, f);
  // a long reflecting pool beside the aqueduct
  g.mat(MAT.STONE, PAL.stone, 0.7);
  for (const [a, b, c, d] of [[-50.6, -30.2, -39.4, -29.9], [-50.6, -28.1, -39.4, -27.8], [-50.6, -29.9, -50.3, -28.1], [-39.7, -29.9, -39.4, -28.1]]) g.box(a, 0, b, c, 0.3, d, 0.5, 'y');
  g.mat(MAT.AZULEJO, '#17706e', 0.2, 0.3); g.plane(V3(-50.3, 0.04, -28.1), V3(10.6, 0, 0), V3(0, 0, -1.8), 0.5);
  const pw = new GB(); pw.plane(V3(-50.3, 0.24, -28.1), V3(10.6, 0, 0), V3(0, 0, -1.8), 0.6);
  cell.water(pw.geometry(), { ripple: 0.012, opacity: 0.55 });
  // parapet wall with a tiled coping
  for (const [x0, z0, x1, z1] of [[X0, Z0, X1, Z0 + 0.4], [X0, Z1 - 0.4, X1, Z1], [X0, Z0 + 0.4, X0 + 0.4, Z1 - 0.4], [X1 - 0.4, Z0 + 0.4, X1, Z1 - 0.4]]) {
    g.mat(MAT.PLASTER, PAL.lime, 0.92); g.box(x0, 0, z0, x1, 1.1, z1, 1.4, 'y');
    g.mat(MAT.CLAY, PAL.terra, 0.8); g.box(x0 - 0.06, 1.1, z0 - 0.06, x1 + 0.06, 1.2, z1 + 0.06, 1.4);
  }
  // beyond the wall: a patchwork of fields and orchards with a few white hamlets
  const rr = rng(77);
  const outside = (x, z) => x < X0 - 3 || x > X1 + 3 || z < Z0 - 3 || z > Z1 + 3;
  const far = new GB();
  const fields = ['#7d7a42', '#8f8348', '#69743a', '#a08a4e', '#5e6b34', '#946f44', '#768548'];
  const orchards = [];
  for (let x = -200; x < 160; x += 15) {
    for (let z = -200; z < 160; z += 15) {
      if (x + 15 > X0 && x < X1 && z + 15 > Z0 && z < Z1) continue;
      const x0 = x < X1 && x + 15 > X1 && z + 15 > Z0 && z < Z1 ? X1 : x, x1 = x < X0 && x + 15 > X0 && z + 15 > Z0 && z < Z1 ? X0 : x + 15;
      const z0 = z < Z1 && z + 15 > Z1 && x + 15 > X0 && x < X1 ? Z1 : z, z1 = z < Z0 && z + 15 > Z0 && x + 15 > X0 && x < X1 ? Z0 : z + 15;
      far.mat(MAT.SOIL, jitterColor(rr.pick(fields), rr, 0.1), 1.0);
      far.plane(V3(x0, -0.02, z1), V3(x1 - x0, 0, 0), V3(0, 0, z0 - z1), 8);
      if (rr() < 0.42) orchards.push([x, z, rr.range(0, 0.5)]);
    }
  }
  for (const [x, z, jit] of orchards) {
    const tone = rr.pick(['#566b36', '#667848', '#3f562c']);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
      const px = x + 2 + i * 3.6 + jit, pz = z + 2 + k * 3.6;
      if (!outside(px, pz)) continue;
      const s = rr.range(0.65, 1.05);
      far.mat(MAT.LEAF, jitterColor(tone, rr, 0.13), 1.0);
      far.clump(px, s * 0.8, pz, s, s * 0.72, s, rr() * 20);
      far.clump(px + rr.range(-0.5, 0.5) * s, s * 1.12, pz + rr.range(-0.5, 0.5) * s, s * 0.62, s * 0.5, s * 0.62, rr() * 20, 8, 6);
      far.mat(MAT.WOOD, '#4a3a28', 1.0); far.cyl(px, 0, pz, 0.09, s * 0.5, 5, false);
    }
  }
  const hamlets = [[-95, -20], [-82, -92], [-20, -102], [50, -60], [62, 30], [10, 70], [-70, 62], [-130, 40], [-140, -110], [95, -130]];
  for (const [hx, hz] of hamlets) for (let i = 0; i < 13; i++) {
    const x = hx + rr.range(-11, 11), z = hz + rr.range(-11, 11);
    if (!outside(x, z)) continue;
    const w = rr.range(2.2, 4.6), d = rr.range(2.2, 3.8), h = rr.range(1.6, 3.4);
    far.at(x, 0, z, rr.range(0, 3.14), () => {
      far.mat(MAT.PLAIN, jitterColor(rr.pick([PAL.lime, PAL.limeWarm, PAL.limeRose]), rr, 0.06), 0.95);
      far.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, 9, 'y');
      far.mat(MAT.PLAIN, jitterColor(PAL.terra, rr, 0.12), 0.95);
      for (const s of [-1, 1]) far.plane(V3(-w / 2 - 0.2, h, s * (d / 2 + 0.25)), V3(w + 0.4, 0, 0), V3(0, h * 0.28, -s * (d / 2 + 0.25)), 9);
      far.mat(MAT.PLAIN, PAL.blueDeep, 0.8);
      for (let k = -1; k <= 1; k++) far.box(k * w * 0.28 - 0.25, h * 0.35, d / 2, k * w * 0.28 + 0.25, h * 0.35 + 0.8, d / 2 + 0.04, 9, 'zy');
    });
  }
  for (let i = 0; i < 800; i++) {
    const x = rr.range(-185, 145), z = rr.range(-185, 145);
    if (!outside(x, z)) continue;
    const s = rr.range(0.7, 1.7), tall = rr() < 0.36;
    far.mat(MAT.LEAF, jitterColor(rr.pick(['#344c26', '#455e30', '#27401f', '#53673a']), rr, 0.12), 1.0);
    far.clump(x, tall ? s * 1.9 : s * 0.8, z, tall ? s * 0.4 : s, tall ? s * 2.1 : s * 0.75, tall ? s * 0.4 : s, rr() * 20, 10, 8, tall ? 0.16 : 0.34);
  }
  cell.dyn(far, { cast: false, side: THREE.DoubleSide });
}

// ---- doors that stand on the roof -----------------------------------------------------------------
function belvedere(cell, g, garden, x, z, top, rad) {
  // a square whitewashed campanile with a terrace on top
  const half = rad * 0.82;
  g.mat(MAT.PLASTER, PAL.limeWarm, 0.92);
  g.box(x - half, 0, z - half, x + half, top - 0.5, z + half, 0.8, 'yY');
  g.mat(MAT.STONE, PAL.stone, 0.72);
  for (const y of [0.5, 5.8, 11.2]) g.rbox(x, y, z, 2 * half + 0.16, 0.2, 2 * half + 0.16, 0.04, 0.8);
  g.rbox(x, top - 0.55, z, 2 * half + 0.34, 0.2, 2 * half + 0.34, 0.05, 0.6);
  g.rbox(x, top - 0.27, z, 2 * rad + 0.1, 0.36, 2 * rad + 0.1, 0.06, 0.6);
  g.mat(MAT.TILE, '#b0653f', 0.55, 0.3);
  g.plane(V3(x - rad, top, z + rad), V3(2 * rad, 0, 0), V3(0, 0, -2 * rad), 0.25);
  g.mat(MAT.CLAY, PAL.terraDeep, 0.85);
  for (let a = -rad + 0.12; a < rad; a += 0.3) for (const s of [-1, 1]) { g.rbox(x + a, top - 0.62, z + s * (half + 0.08), 0.1, 0.18, 0.22, 0.03); g.rbox(x + s * (half + 0.08), top - 0.62, z + a, 0.22, 0.18, 0.1, 0.03); }
  for (let k = 0; k < 4; k++) {
    const yaw = (k / 4) * TAU;
    g.within(frameM(x + Math.sin(yaw) * (half + 0.002), 0, z + Math.cos(yaw) * (half + 0.002), yaw), () => {
      shutteredWindow(g, 0, 2.4 + (k % 2) * 0.8, 0.56, 1.0, { open: k % 2 ? 1.25 : 0 });
      shutteredWindow(g, 0, 7.6 + ((k + 1) % 2) * 0.8, 0.56, 1.0, { open: k % 3 ? 0 : 1.3 });
      shutteredWindow(g, 0, top - 3.2, 0.62, 1.1, { open: k % 2 ? 0 : 1.1 });
    });
  }
}
// A free-standing arched gate; its +z face is the way in.
function gate(g, w, spring, wallW, wallH, col = PAL.limeRose, trimA = '#1f5a96') {
  const o = { x: 0, y: 0, w, spring, kind: 'round' };
  g.mat(MAT.PLASTER, col, 0.92);
  g.within(frameM(0, 0, 0.17, 0), () => wall(g, -wallW / 2, 0, wallW / 2, wallH, 0.34, [o], { seg: 0.15 }));
  archTrim(g, o, 0.17, 0.04, trimA, '#f0e4ca', 17, 0.17);
  g.within(frameM(0, 0, -0.17, Math.PI), () => archTrim(g, o, 0.17, 0.04, trimA, '#f0e4ca', 17));
  g.mat(MAT.STONE, PAL.stone, 0.72);
  g.rbox(0, wallH + 0.04, 0, wallW + 0.14, 0.09, 0.48, 0.02);
  g.mat(MAT.CLAY, PAL.terra, 0.8);
  for (let x = -wallW / 2 + 0.1; x < wallW / 2; x += 0.19) g.tube([V3(x, wallH + 0.12, -0.25), V3(x, wallH + 0.12, 0.25)], 0.066, 8);
}

const ROOF_GATE = { pos: V3(-25.1, 17.0, -19.3), travel: V3(-0.73, 0, -0.684).normalize() };
const LIB_DOOR = { pos: V3(-17.5, 17.0, -6.45), travel: V3(-0.27, 0, 0.963).normalize() };

function buildRooftop() {
  const cell = new Cell('roof', {
    sunDir: V3(-0.66, 0.66, 0.36), sunCol: new THREE.Color(3.5, 2.7, 1.82),
    sky: { zen: new THREE.Color(0.13, 0.30, 0.68), hor: new THREE.Color(0.84, 0.72, 0.60), gnd: new THREE.Color(0.30, 0.25, 0.16), mode: 0 },
    shadowBounds: new THREE.Box3(V3(-55, -0.3, -50), V3(12, 21, 13)), shadowRes: 4096, softness: 0.014,
    probeBounds: new THREE.Box3(V3(-54, 0.2, -49), V3(11, 20.5, 12)), probeStep: 1.8, skyBake: 1.15,
    haze: new THREE.Vector4(0.66, 0.62, 0.60, 0.0125),
  });
  const g = cell.g, r = rng(41), garden = new Garden(cell, 42);
  roofGarden(cell, g, garden, r);
  buildStair(cell, g, garden);
  const fixed = buildAqueduct(cell, g, garden, r);

  // two little towers with the doors on top
  belvedere(cell, g, garden, -25.55, -19.72, ROOF_GATE.pos.y, 1.75);
  belvedere(cell, g, garden, LIB_DOOR.pos.x, LIB_DOOR.pos.z, LIB_DOOR.pos.y, 1.35);
  for (const [d, wallW] of [[ROOF_GATE, 1.95], [LIB_DOOR, 1.95]]) {
    // the gate faces the direction people arrive from: for the roof gate they step out of it
    const yaw = d === ROOF_GATE ? Math.atan2(-d.travel.x, -d.travel.z) : Math.atan2(-d.travel.x, -d.travel.z);
    g.within(frameM(d.pos.x, d.pos.y, d.pos.z, yaw), () => gate(g, 1.4, 1.9, wallW, 2.95));
  }
  garden.geranium(g, LIB_DOOR.pos.x + 1.0, LIB_DOOR.pos.y, LIB_DOOR.pos.z - 0.75, 1.0);
  garden.fern(g, -26.6, ROOF_GATE.pos.y, -18.7, 0.9, '#2f6fa8');
  garden.bougainvillea(g, [[V3(-25.2, 0.2, -18.9), V3(-25.1, 4, -19.3), V3(-26.1, 8, -18.75), V3(-24.95, 12, -19.5), V3(-25.3, 15.8, -18.4)]], V3(0.5, 0, 0.86), { density: 8 });

  // terrace dressing: planters, trees and benches around the foot of the tower
  const planter = (x, z, s, tree) => {
    g.mat(MAT.CLAY, PAL.terra, 0.85);
    g.box(x - s / 2, 0, z - s / 2, x + s / 2, 0.45, z + s / 2, 0.3, 'y');
    g.mat(MAT.SOIL, '#3d2a1a'); g.plane(V3(x - s / 2 + 0.07, 0.452, z + s / 2 - 0.07), V3(s - 0.14, 0, 0), V3(0, 0, -(s - 0.14)), 0.2);
    if (tree === 0) garden.lemonTree(g, x, 0.45, z, 1.05, 1100, 14);
    else if (tree === 1) garden.cypress(g, x, 0.4, z, r.range(3.2, 4.6), 900);
    else garden.cluster(V3(x, 0.68, z), s * 0.4, 220, 0.08, ['#4d7a2b', '#8a6ab0', '#6a8f45'], { sway: 0.4 });
  };
  [[-7.6, 2.6, 1], [-7.7, -1.0, 2], [-2.0, 6.6, 0], [2.4, 6.4, 1], [6.8, 3.0, 0], [6.9, -2.6, 1], [3.4, -7.0, 2], [-0.8, -6.8, 0],
    [-13, 6, 1], [9, 8, 1], [-10, 9, 0], [-18, -4, 1], [-3, -13, 2], [-20, -10, 0], [-34, -22, 1], [-55, -28, 1], [-33, -48, 1], [4, -22, 0], [-48, -52, 1],
    [-35, -31, 2], [-53, -45, 0], [-45, -26, 0], [-35, -43, 2], [11, -4, 2], [-8, 14, 1], [4, 13, 0], [-17, -33, 1], [-26, -34, 0]].forEach(([x, z, t]) => planter(x, z, 1.2, t));
  rug(g, -1.2, 0.0, -5.5, 2.4, 1.7, '#215a58', 0.2);
  bench(g, 6.2, 0, 0.4, -Math.PI / 2, 1.8);
  cell.finish();
  cell.staticExtra(fixed);
  garden.build(0.012);
  return cell;
}

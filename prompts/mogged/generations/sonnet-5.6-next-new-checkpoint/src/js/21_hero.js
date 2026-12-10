// ---------- the hero ship: 400 m, bow +Z, stern -Z ----------
const cp = (a, z, r) => v3(r * Math.cos(a), r * Math.sin(a), z);
const radial = (a) => v3(Math.cos(a), Math.sin(a), 0);
const tang = (a) => v3(-Math.sin(a), Math.cos(a), 0);
const ZAX = v3(0, 0, 1);
const SZ = (z) => TRS(0, 0, z, PI / 2);           // lathe axis (+Y) -> ship +Z, lathe angle = atan2(y,x)
const surfM = (a, z, r) => basisMat(cp(a, z, r), tang(a).negate(), radial(a), ZAX); // y = outward

const HERO = { windows: [], ringWindows: [], rcs: [], lights: [], drones: [], dishes: [] };
const MODA = 0.70, MODZ = -63.9, MODR = 26.6;
const GIMBAL = v3(0.075, 0.385, -0.92).normalize();

function curvedPanel(g, a0, a1, z0, z1, r, h, mat, seed) {
  const na = Math.max(1, Math.ceil((a1 - a0) * r / 1.4));
  const R = r + h;
  const base = g.n;
  for (let j = 0; j <= 1; j++) {
    const z = j ? z1 : z0;
    for (let i = 0; i <= na; i++) {
      const a = lerp(a0, a1, i / na), c = Math.cos(a), s = Math.sin(a);
      g.v(R * c, R * s, z, c, s, 0, a * r, z, mat, seed);
    }
  }
  for (let i = 0; i < na; i++) g.quadI(base + i, base + i + 1, base + na + 2 + i, base + na + 1 + i);
  // skirts
  const edge = (pts) => { for (let i = 0; i < pts.length - 1; i++) g.quad(pts[i][1], pts[i + 1][1], pts[i + 1][0], pts[i][0], mat, seed); };
  const rowAt = (z, rev) => { const out = []; for (let i = 0; i <= na; i++) { const a = lerp(a0, a1, (rev ? na - i : i) / na); out.push([cp(a, z, R), cp(a, z, r)]); } return out; };
  edge(rowAt(z0, false)); edge(rowAt(z1, true));
  g.quad(cp(a0, z0, r), cp(a0, z0, R), cp(a0, z1, R), cp(a0, z1, r), mat, seed);
  g.quad(cp(a1, z0, R), cp(a1, z0, r), cp(a1, z1, r), cp(a1, z1, R), mat, seed);
}

// panelled cylindrical hull; skip(a,z) -> true to leave bare; matFn(a,z,R) -> material
function panelHull(g, R, z0, z1, r, opts = {}) {
  g.lathe(SZ(0), [[r - 0.03, z0], [r - 0.03, z1]], opts.seg ?? 96, MAT.DARK, 5);
  let z = z0;
  while (z < z1 - 0.2) {
    let dz = R.r(1.6, 3.4); if (z1 - z - dz < 1.2) dz = z1 - z;
    let a = R.r(0, 0.3);
    const aEnd = a + TAU;
    while (a < aEnd - 1e-3) {
      let da = R.r(1.7, 3.6) / r; if (aEnd - a - da < 1.0 / r) da = aEnd - a;
      const am = a + da / 2, zm = z + dz / 2;
      if (!(opts.skip && opts.skip(((am % TAU) + TAU) % TAU, zm))) {
        const mat = opts.matFn ? opts.matFn(((am % TAU) + TAU) % TAU, zm, R) : MAT.CERAMIC;
        const gap = 0.018;
        const h = mat === MAT.GOLD || mat === MAT.SILVER ? R.r(0.06, 0.16) : R.r(0.0, 0.055);
        curvedPanel(g, a + gap / r, a + da - gap / r, z + gap, z + dz - gap, r, h, mat, Math.floor(R.r(0, 900)));
      }
      a += da;
    }
    z += dz;
  }
}

function addWindow(list, c, n, up, w, h, seed, g, depth = 3.2) {
  const u = new V3().crossVectors(up, n).normalize();
  list.push({ c: c.clone().addScaledVector(n, 0.025), n: n.clone(), u, w, h, seed, depth });
  if (g) {
    const vv = new V3().crossVectors(n, u);
    const M = basisMat(c, u, vv, n);
    const t = Math.min(0.11, h * 0.12);
    g.box(mm(M, TRS(0, h / 2 + t / 2, 0.02)), w + 2 * t, t, 0.14, MAT.METAL, seed % 50, 0.025);
    g.box(mm(M, TRS(0, -h / 2 - t / 2, 0.02)), w + 2 * t, t, 0.14, MAT.METAL, seed % 50, 0.025);
    g.box(mm(M, TRS(-w / 2 - t / 2, 0, 0.02)), t, h, 0.14, MAT.METAL, seed % 50, 0.025);
    g.box(mm(M, TRS(w / 2 + t / 2, 0, 0.02)), t, h, 0.14, MAT.METAL, seed % 50, 0.025);
    if (w > 1.2) g.box(mm(M, TRS(0, 0, 0.035)), 0.045, h, 0.05, MAT.DARK, 2, 0.01);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.cyl(mm(M, TRS(sx * (w / 2 + t / 2), sy * (h / 2 + t / 2), 0.1, PI / 2)), 0.022, 0.022, 0.03, 8, MAT.METAL, 3);
  }
}

// handrail following surface points; each entry {p, n}
function handrail(g, pts, r = 0.019, off = 0.085) {
  const top = pts.map((q) => q.p.clone().addScaledVector(q.n, off));
  g.tube(top, r, 8, MAT.YELLOW, 3);
  let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) acc += pts[i].p.distanceTo(pts[i - 1].p);
    if (i === 0 || i === pts.length - 1 || acc > 0.65) {
      g.rod(pts[i].p, top[i], r * 0.8, 6, MAT.YELLOW, 3);
      g.cyl(alignY(pts[i].p.clone().addScaledVector(pts[i].n, 0.012), pts[i].n), 0.033, 0.03, 0.024, 8, MAT.METAL, 2);
      acc = 0;
    }
  }
}
function axialRail(g, a, z0, z1, r) {
  const pts = []; const n = Math.max(2, Math.ceil(Math.abs(z1 - z0) / 0.6));
  for (let i = 0; i <= n; i++) pts.push({ p: cp(a, lerp(z0, z1, i / n), r), n: radial(a) });
  handrail(g, pts);
}
function ringRail(g, z, r, a0, a1) {
  const pts = []; const n = Math.max(2, Math.ceil((a1 - a0) * r / 0.6));
  for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); pts.push({ p: cp(a, z, r), n: radial(a) }); }
  handrail(g, pts);
}

// a piece of machinery sitting on a surface; M has +Y outward
function greeble(g, M, s, R) {
  const seed = Math.floor(R.r(0, 900));
  const t = R.i(0, 9);
  const L = (x, y, z, rx = 0, ry = 0, rz = 0) => mm(M, TRS(x, y, z, rx, ry, rz));
  const mats = [MAT.CERAMIC, MAT.METAL, MAT.DARK, MAT.SILVER, MAT.CERAMIC, MAT.GOLD, MAT.METAL];
  const m = R.pick(mats);
  if (t === 0) { // equipment box with lid and latches
    const w = s * R.r(0.5, 1.2), h = s * R.r(0.25, 0.6), d = s * R.r(0.5, 1.4);
    g.box(L(0, h / 2, 0), w, h, d, m, seed, s * 0.05);
    g.box(L(0, h + s * 0.03, 0), w * 0.8, s * 0.06, d * 0.8, R.pick(mats), seed + 1, s * 0.02);
    for (let i = 0; i < 4; i++) g.cyl(L((i % 2 - 0.5) * w * 0.9, h + s * 0.04, (Math.floor(i / 2) - 0.5) * d * 0.9), s * 0.025, s * 0.025, s * 0.06, 8, MAT.METAL, 2);
  } else if (t === 1) { // bottle pair
    for (const k of [-1, 1]) {
      const rr = s * 0.2, len = s * R.r(0.8, 1.5);
      g.cyl(L(k * rr * 1.1, rr * 1.15, 0, PI / 2), rr, rr, len, 20, m, seed);
      g.sphere(L(k * rr * 1.1, rr * 1.15, len / 2, PI / 2), rr, 20, 8, m, seed, { t0: 0.5, t1: 1 });
      g.sphere(L(k * rr * 1.1, rr * 1.15, -len / 2, PI / 2), rr, 20, 8, m, seed, { t0: 0, t1: 0.5 });
      g.torus(L(k * rr * 1.1, rr * 1.15, len * 0.25, PI / 2), rr * 1.03, rr * 0.1, 20, 6, MAT.DARK, 1);
      g.torus(L(k * rr * 1.1, rr * 1.15, -len * 0.25, PI / 2), rr * 1.03, rr * 0.1, 20, 6, MAT.DARK, 1);
    }
  } else if (t === 2) { // louvred vent
    const w = s * R.r(0.7, 1.2), d = s * R.r(0.5, 1.0);
    g.box(L(0, s * 0.06, 0), w, s * 0.12, d, MAT.DARK, seed, s * 0.02);
    const n = 7;
    for (let i = 0; i < n; i++) g.box(L(0, s * 0.14, (i / (n - 1) - 0.5) * d * 0.82, 0.55), w * 0.86, s * 0.02, d / n * 0.75, MAT.METAL, seed + i, 0);
  } else if (t === 3) { // pipe elbow run
    const a = v3(-s * R.r(0.5, 1.5), 0, 0), b = v3(a.x * 0.6, s * 0.3, 0), c = v3(s * R.r(0.2, 1.0), s * 0.3, s * R.r(-0.8, 0.8)), d = v3(c.x * 1.2, 0, c.z * 1.3);
    const pts = [a, b, c, d].map((p) => p.applyMatrix4(M));
    g.tube(crPoints(pts, 24), s * R.r(0.05, 0.1), 10, R.pick([MAT.METAL, MAT.SILVER, MAT.CERAMIC, MAT.ORANGE]), seed);
    for (const p of [pts[0], pts[3]]) g.cyl(L(0, 0, 0).setPosition(p), s * 0.13, s * 0.13, s * 0.08, 12, MAT.DARK, 3);
    const mid = vlerp(pts[1], pts[2], 0.5);
    g.sphere(TRS(mid.x, mid.y, mid.z), s * 0.12, 12, 8, MAT.METAL, 5);
    g.torus(mm(M, TRS(0, 0, 0)).setPosition(vlerp(pts[1], pts[2], 0.3)), s * 0.15, s * 0.022, 16, 6, MAT.ORANGE, 2);
  } else if (t === 4) { // small dome sensor
    g.cyl(L(0, s * 0.08, 0), s * 0.34, s * 0.3, s * 0.16, 24, MAT.METAL, seed);
    g.sphere(L(0, s * 0.16, 0), s * 0.27, 24, 10, R.n() < 0.4 ? MAT.GLASS : m, seed, { t0: 0.5, t1: 1 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.cyl(L(Math.cos(a) * s * 0.3, s * 0.17, Math.sin(a) * s * 0.3), s * 0.022, s * 0.022, s * 0.03, 6, MAT.DARK, 1); }
  } else if (t === 5) { // antenna stub with whip
    g.box(L(0, s * 0.1, 0), s * 0.3, s * 0.2, s * 0.3, MAT.CERAMIC, seed, s * 0.04);
    g.rod(v3(0, s * 0.2, 0).applyMatrix4(M), v3(R.r(-0.2, 0.2) * s, s * R.r(1.2, 2.6), R.r(-0.2, 0.2) * s).applyMatrix4(M), s * 0.018, 6, MAT.METAL, 2, true);
    if (R.n() < 0.35) g.sphere(L(s * 0.2, s * 0.22, 0), s * 0.05, 8, 6, R.pick([MAT.L_RED, MAT.L_AMBER, MAT.L_STROBE]), seed);
  } else if (t === 6) { // blanket-wrapped module
    g.superEll(L(0, s * 0.22, 0), s * R.r(0.3, 0.6), s * 0.25, s * R.r(0.3, 0.75), 0.4, 0.4, 24, 14, R.pick([MAT.GOLD, MAT.SILVER, MAT.GOLD]), seed);
  } else if (t === 7) { // cable tray
    const len = s * R.r(1.5, 3.5);
    g.box(L(0, s * 0.03, 0), s * 0.36, s * 0.05, len, MAT.METAL, seed, 0);
    for (let k = 0; k < 4; k++) {
      const pts = []; for (let i = 0; i <= 10; i++) pts.push(v3((k - 1.5) * s * 0.075 + Math.sin(i * 1.3 + k) * s * 0.012, s * 0.085, (i / 10 - 0.5) * len).applyMatrix4(M));
      g.tube(pts, s * 0.028, 6, R.pick([MAT.DARK, MAT.ORANGE, MAT.DARK, MAT.SILVER, MAT.TEAL]), seed + k);
    }
    for (let i = 0; i < 4; i++) g.box(L(0, s * 0.11, (i / 3 - 0.5) * len * 0.9), s * 0.4, s * 0.03, s * 0.07, MAT.METAL, 2, 0.005);
  } else if (t === 8) { // valve wheel on stem
    g.cyl(L(0, s * 0.18, 0), s * 0.09, s * 0.09, s * 0.36, 12, MAT.METAL, seed);
    g.torus(L(0, s * 0.38, 0), s * 0.2, s * 0.028, 24, 8, R.n() < 0.5 ? MAT.ORANGE : MAT.TEAL, 2);
    for (let i = 0; i < 3; i++) g.rod(v3(0, s * 0.38, 0).applyMatrix4(M), v3(Math.cos(i * 2.094) * s * 0.2, s * 0.38, Math.sin(i * 2.094) * s * 0.2).applyMatrix4(M), s * 0.018, 6, MAT.METAL, 2);
  } else { // flat access plate
    const w = s * R.r(0.6, 1.4), d = s * R.r(0.5, 1.2);
    g.box(L(0, s * 0.035, 0), w, s * 0.07, d, R.pick([MAT.CERAMIC, MAT.METAL, MAT.CERAMIC, MAT.ORANGE, MAT.SILVER]), seed, s * 0.018);
    for (let i = 0; i < 10; i++) {
      const u = (i % 5) / 4 - 0.5, v = Math.floor(i / 5) - 0.5;
      g.cyl(L(u * w * 0.88, s * 0.08, v * d * 0.85), s * 0.022, s * 0.022, s * 0.03, 8, MAT.METAL, 2);
    }
  }
}

function scatterGreebles(g, R, r, z0, z1, count, sMin, sMax, skip) {
  for (let i = 0; i < count; i++) {
    const a = R.r(0, TAU), z = R.r(z0, z1);
    if (skip && skip(a, z)) continue;
    greeble(g, mm(surfM(a, z, r), TRS(0, 0, 0, 0, R.pick([0, 0, 0, PI / 2, PI, R.r(0, TAU)]))), lerp(sMin, sMax, Math.pow(R.n(), 2.2)), R);
  }
}

function trussBox(g, z0, z1, half, r, bay, mat = MAT.METAL) {
  const cs = [v3(-half, -half, 0), v3(half, -half, 0), v3(half, half, 0), v3(-half, half, 0)];
  for (const c of cs) g.rod(v3(c.x, c.y, z0), v3(c.x, c.y, z1), r, 10, mat, 1);
  const n = Math.round((z1 - z0) / bay);
  for (let i = 0; i <= n; i++) {
    const z = lerp(z0, z1, i / n);
    for (let k = 0; k < 4; k++) {
      const a = cs[k], b = cs[(k + 1) % 4];
      g.rod(v3(a.x, a.y, z), v3(b.x, b.y, z), r * 0.65, 8, mat, 2);
      if (i < n) { const z2 = lerp(z0, z1, (i + 1) / n); if ((i + k) % 2) g.rod(v3(a.x, a.y, z), v3(b.x, b.y, z2), r * 0.45, 6, mat, 3); else g.rod(v3(b.x, b.y, z), v3(a.x, a.y, z2), r * 0.45, 6, mat, 3); }
      g.box(TRS(a.x, a.y, z), r * 3.2, r * 3.2, r * 2.4, MAT.DARK, 4, r * 0.6);
    }
  }
}

function rcsPod(g, a, z, r, axialSign) {
  const M = surfM(a, z, r);
  g.box(mm(M, TRS(0, 0.55, 0)), 1.7, 1.1, 1.9, MAT.CERAMIC, 7, 0.18);
  g.box(mm(M, TRS(0, 1.13, 0)), 1.2, 0.08, 1.4, MAT.BLACKTILE, 7, 0.02);
  const nozz = (lx, ly, lz, dir) => {
    const p = v3(lx, ly, lz).applyMatrix4(M);
    const d = dir.clone().transformDirection(M);
    g.lathe(alignY(p.clone().addScaledVector(d, 0.18), d), [[0.1, -0.2], [0.15, 0.0], [0.27, 0.3], [0.255, 0.3], [0.12, 0.0], [0.05, -0.2]], 20, MAT.METAL, 3);
    HERO.rcs.push({ pos: p.clone().addScaledVector(d, 0.5), dir: d, z, a, kind: lx > 0.5 ? 'px' : lx < -0.5 ? 'mx' : lz * 1 > 0.5 ? 'pz' : lz < -0.5 ? 'mz' : 'up' });
  };
  nozz(0.9, 0.55, 0.3, v3(1, 0.15, 0));
  nozz(-0.9, 0.55, 0.3, v3(-1, 0.15, 0));
  nozz(0, 1.15, -0.4, v3(0, 1, 0));
  nozz(0, 0.55, axialSign * 1.0, v3(0, 0.15, axialSign));
}

function parabolicDish(radius, depth, seg = 48) {
  const g = new GB(2000);
  const prof = [];
  for (let i = 0; i <= 10; i++) { const r = radius * i / 10; prof.push([r, depth * (r / radius) ** 2]); }
  // front face (concave side toward +Y)
  const front = prof.slice().reverse();
  g.lathe(null, front, seg, MAT.CERAMIC, 11, { smooth: true });
  g.lathe(null, prof.map(([r, y]) => [r, y - 0.05]), seg, MAT.GOLD, 12, { smooth: true });
  g.torus(TRS(0, depth - 0.025, 0), radius, 0.045, seg, 8, MAT.METAL, 3);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; g.rod(v3(Math.cos(a) * radius * 0.85, depth * 0.72, Math.sin(a) * radius * 0.85), v3(0, radius * 0.75, 0), 0.04, 8, MAT.METAL, 4); }
  g.cyl(TRS(0, radius * 0.75, 0), 0.22, 0.14, 0.36, 16, MAT.DARK, 3);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.rod(v3(0, -0.06, 0), v3(Math.cos(a) * radius * 0.9, depth * 0.81 - 0.08, Math.sin(a) * radius * 0.9), 0.035, 6, MAT.DARK, 5); }
  return g;
}

// a boxy utility shuttle with no aerodynamic surfaces
function shuttleGeom() {
  const g = new GB(4000);
  g.superEll(TRS(0, 0, 0), 2.6, 2.1, 5.2, 0.45, 0.5, 40, 24, MAT.CERAMIC, 41);
  g.superEll(TRS(0, 0.15, 5.0), 1.7, 1.3, 1.3, 0.6, 0.6, 32, 16, MAT.BLACKTILE, 42);
  g.box(TRS(0, 0.75, 5.75), 2.0, 0.55, 0.3, MAT.GLASS, 1, 0.1);
  g.box(TRS(0, -0.2, -0.4), 5.4, 0.5, 6.8, MAT.ORANGE, 43, 0.12);
  g.box(TRS(0, 2.1, -1.0), 1.5, 0.5, 4.0, MAT.TEAL, 44, 0.1);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    g.cyl(TRS(sx * 2.4, sy * 1.5, -3.6, PI / 2), 0.55, 0.55, 3.0, 20, MAT.SILVER, 45);
    g.lathe(TRS(sx * 2.4, sy * 1.5, -5.4, PI / 2), [[0.55, -0.6], [0.3, 0.3], [0.2, 0.3]], 20, MAT.METAL, 46);
    g.box(TRS(sx * 2.75, sy * 1.2, 2.5), 0.55, 0.55, 0.7, MAT.DARK, 47, 0.1);
  }
  for (let i = 0; i < 5; i++) g.sphere(TRS(0, 2.45, -3 + i * 1.5), 0.09, 8, 6, i % 2 ? MAT.L_WHITE : MAT.L_AMBER, i);
  for (const sx of [-1, 1]) { g.sphere(TRS(sx * 2.65, 0, 4), 0.14, 8, 6, sx < 0 ? MAT.L_RED : MAT.L_GREEN, 1); }
  return g;
}

function buildRobotArm(g, base, elbow, wrist, tip) {
  const seg = (a, b, r) => {
    g.rod(a, b, r, 20, MAT.CERAMIC, 61, true);
    g.rod(vlerp(a, b, 0.2), vlerp(a, b, 0.8), r * 1.14, 20, MAT.SILVER, 62, true);
    const d = vn(vsub(b, a));
    for (const t of [0.07, 0.93]) g.torus(alignY(vlerp(a, b, t), d), r * 1.12, r * 0.2, 24, 8, MAT.ORANGE, 3);
  };
  const joint = (p, r) => { g.sphere(TRS(p.x, p.y, p.z), r, 24, 16, MAT.METAL, 63); g.cyl(TRS(p.x, p.y, p.z, 0, 0, PI / 2), r * 0.72, r * 0.72, r * 2.5, 20, MAT.DARK, 64); };
  seg(base, elbow, 0.42); seg(elbow, wrist, 0.36);
  joint(base, 0.65); joint(elbow, 0.56); joint(wrist, 0.45);
  g.rod(wrist, tip, 0.26, 16, MAT.DARK, 65, true);
  const d = vn(vsub(tip, wrist));
  const M = alignY(tip, d);
  g.cyl(M, 0.42, 0.42, 0.35, 24, MAT.METAL, 66);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; g.box(mm(M, TRS(Math.cos(a) * 0.3, 0.45, Math.sin(a) * 0.3, 0, -a, 0.25)), 0.09, 0.6, 0.12, MAT.METAL, 67, 0.02); }
  g.sphere(mm(M, TRS(0.45, 0, 0)), 0.09, 8, 6, MAT.L_WHITE, 2);
  // cable
  g.tube(crPoints([base, vadd(vlerp(base, elbow, 0.5), v3(0.6, 0.6, 0)), elbow, vadd(vlerp(elbow, wrist, 0.5), v3(0.5, 0.5, 0)), wrist], 48), 0.07, 8, MAT.DARK, 68);
}

function buildHeroShip(shipMat) {
  const R = new Rand(4242);
  const ship = new THREE.Group();
  const mesh = (g, name) => { const m = new THREE.Mesh(g.build(), shipMat); m.name = name; ship.add(m); return m; };
  const W = HERO.windows;
  let wseed = 100;

  // ---- bow shield ----
  {
    const g = new GB(30000);
    g.lathe(SZ(0), [[0, 200], [9, 199.4], [18, 197.8], [26, 195.2], [32, 192], [36.5, 188.6], [38, 186.6]].reverse(), 128, MAT.BLACKTILE, 1, { smooth: true });
    g.lathe(SZ(0), [[38, 186.6], [38.6, 185.2], [37.8, 183.8]].reverse(), 128, MAT.ORANGE, 2);
    g.lathe(SZ(0), [[0, 183.5], [14, 183.2], [37.8, 183.8]], 128, MAT.CERAMIC, 3);
    // armour sectors, ribs, impact scars and the forward sensor cluster
    for (let ring = 0; ring < 5; ring++) {
      const r0 = 6 + ring * 6.2, r1 = r0 + 5.6;
      const zAt = (r) => 200.15 - (r < 9 ? r / 9 * 0.6 : r < 18 ? 0.6 + (r - 9) / 9 * 1.6 : r < 26 ? 2.2 + (r - 18) / 8 * 2.6 : r < 32 ? 4.8 + (r - 26) / 6 * 3.2 : 8.0 + (r - 32) / 4.5 * 3.4);
      const n = 10 + ring * 6;
      for (let i = 0; i < n; i++) {
        const a0 = i / n * TAU + ring * 0.13, a1 = a0 + TAU / n - 0.012 / (ring + 1);
        const mat = R.n() < 0.07 ? MAT.METAL : R.n() < 0.05 ? MAT.CERAMIC : (ring === 2 && i % 4 === 0) ? MAT.ORANGE : (ring === 4 && i % 6 < 2) ? MAT.CERAMIC : MAT.BLACKTILE;
        const lift = R.r(0.02, 0.45);
        const P = (a, r) => cp(a, zAt(r) + lift, r);
        for (let k = 0; k < 3; k++) { const b0 = lerp(a0, a1, k / 3), b1 = lerp(a0, a1, (k + 1) / 3); g.quad(P(b0, r0), P(b0, r1), P(b1, r1), P(b1, r0), mat, i * 7 + ring); }
      }
      g.torus(SZ(zAt(r1 + 0.3) + 0.35), r1 + 0.3, 0.16, 128, 6, MAT.METAL, 3);
    }
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; for (let k = 0; k < 5; k++) { const rr = 6 + k * 6.2; if (R.n() < 0.5) g.box(mm(basisMat(cp(a, 201.0 - rr * rr / 125, rr), tang(a), radial(a), ZAX)), 0.5, R.r(1.5, 4), 0.35, MAT.METAL, i, 0.1); } }
    g.cyl(TRS(0, 0, 201.2, PI / 2), 4.6, 3.2, 2.4, 48, MAT.METAL, 5);
    g.sphere(TRS(0, 0, 202.4, PI / 2), 2.4, 32, 12, MAT.GOLD, 5, { t0: 0.5, t1: 1 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.sphere(TRS(...cp(a, 202.4, 3.9).toArray()), 0.35, 12, 8, i % 2 ? MAT.L_CYAN : MAT.L_AMBER, i); g.rod(cp(a + 0.4, 200.5, 8), cp(a + 0.4, 206, 8.6), 0.12, 8, MAT.METAL, i, true); }
    // spaced Whipple layers
    g.lathe(SZ(0), [[7, 178.6], [34, 179.2]], 96, MAT.SILVER, 4); g.lathe(SZ(0), [[34, 179.2], [7, 178.9]], 96, MAT.SILVER, 4);
    g.lathe(SZ(0), [[7, 174.4], [29, 174.9]], 96, MAT.DARK, 5); g.lathe(SZ(0), [[29, 174.9], [7, 174.7]], 96, MAT.DARK, 5);
    g.torus(SZ(179.05), 34, 0.28, 128, 8, MAT.METAL, 2);
    g.torus(SZ(174.8), 29, 0.24, 128, 8, MAT.ORANGE, 3);
    g.torus(SZ(183.8), 24, 0.4, 128, 8, MAT.TEAL, 3);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      g.rod(cp(a, 163, 9.5), cp(a, 183.4, 30), 0.28, 10, MAT.METAL, i);
      g.rod(cp(a, 174.7, 22), cp(a + TAU / 24, 183.4, 33), 0.16, 8, MAT.METAL, i);
      g.sphere(TRS(...cp(a, 185.3, 38.7).toArray()), 0.28, 10, 8, i % 3 === 0 ? MAT.L_STROBE : MAT.L_AMBER, i);
    }
    for (let i = 0; i < 90; i++) { const a = R.r(0, TAU), rr = R.r(10, 36); greeble(g, mm(basisMat(cp(a, 183.3, rr), tang(a), v3(0, 0, -1), radial(a))), R.r(0.6, 2.0), R); }
    mesh(g, 'shield');
  }
  // ---- docking neck ----
  {
    const g = new GB(30000);
    g.lathe(SZ(0), [[8.5, 160], [8.5, 163], [6.2, 164], [6.2, 171], [7.2, 171.4], [7.2, 173]], 64, MAT.CERAMIC, 7);
    g.torus(SZ(171.6), 7.4, 0.35, 96, 10, MAT.METAL, 1);
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.sphere(TRS(...cp(a, 172.2, 7.5).toArray()), 0.14, 8, 6, i % 3 === 0 ? MAT.L_GREEN : i % 3 === 1 ? MAT.L_AMBER : MAT.L_WHITE, i); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.box(mm(surfM(a, 166, 6.2), TRS(0, 0.6, 0)), 1.6, 1.2, 4, MAT.SILVER, i, 0.25); }
    scatterGreebles(g, R, 6.2, 164.5, 170.5, 90, 0.35, 1.2);
    mesh(g, 'neck');
  }
  // ---- command module r=13, z 128..160 ----
  {
    const g = new GB(200000);
    g.lathe(SZ(0), [[9, 124.5], [13, 128]], 96, MAT.CERAMIC, 8);
    g.lathe(SZ(0), [[13, 160], [8.5, 163]], 96, MAT.CERAMIC, 9);
    const skip = (a, z) => (z > 132 && z < 135.4) || (z > 141 && z < 144.4);
    panelHull(g, R, 128, 160, 13, { skip, matFn: (a, z, R) => (z > 155 ? MAT.ORANGE : z > 150 && z < 152.5 ? MAT.TEAL : R.n() < 0.07 ? MAT.GOLD : R.n() < 0.05 ? MAT.METAL : MAT.CERAMIC) });
    for (const [z, n, w, h] of [[133.7, 30, 1.55, 1.15], [142.7, 24, 1.9, 1.3]]) {
      g.lathe(SZ(0), [[13.0, z - 1.7], [13.0, z + 1.7]], 96, MAT.CERAMIC, 12);
      for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.07; if (R.n() < 0.12) continue; addWindow(W, cp(a, z, 13.06), radial(a), ZAX, w, h, wseed++, g); }
      ringRail(g, z - 1.45, 13.02, 0, TAU); ringRail(g, z + 1.45, 13.02, 0, TAU);
    }
    // cupola
    {
      const M = surfM(PI / 2, 150, 13);
      g.cyl(mm(M, TRS(0, 0.55, 0)), 2.7, 2.5, 1.1, 6, MAT.METAL, 3);
      g.cyl(mm(M, TRS(0, 2.55, 0)), 1.35, 1.1, 0.25, 6, MAT.CERAMIC, 4);
      for (let i = 0; i < 6; i++) {
        const a = (i + 0.5) / 6 * TAU;
        const c = v3(Math.cos(a) * 1.9, 1.75, -Math.sin(a) * 1.9).applyMatrix4(M);
        const n = v3(Math.cos(a) * 0.83, 0.56, -Math.sin(a) * 0.83).transformDirection(M);
        addWindow(W, c, n, ZAX, 1.55, 1.25, wseed++, g, 2.2);
        g.rod(v3(Math.cos(a + PI / 6) * 2.5, 1.0, -Math.sin(a + PI / 6) * 2.5).applyMatrix4(M), v3(Math.cos(a + PI / 6) * 1.15, 2.5, -Math.sin(a + PI / 6) * 1.15).applyMatrix4(M), 0.14, 8, MAT.METAL, 1);
      }
    }
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.5; axialRail(g, a, 145.5, 158, 13.06); }
    for (let i = 0; i < 4; i++) rcsPod(g, i / 4 * TAU + PI / 4, 157, 13.05, 1);
    scatterGreebles(g, R, 13.05, 128.5, 159.5, 520, 0.3, 2.1, skip);
    // sensor booms
    for (const a of [0.1, PI + 0.1]) {
      const base = cp(a, 146, 13), end = cp(a, 146, 38);
      for (let k = 0; k < 3; k++) {
        const off = (r) => v3(0, 0, Math.cos(k * 2.094) * r).add(vmul(tang(a), Math.sin(k * 2.094) * r));
        g.rod(vadd(base, off(0.9)), vadd(end, off(0.35)), 0.09, 8, MAT.METAL, 1);
        for (let i = 0; i < 14; i++) {
          const t0 = i / 14, t1 = (i + 1) / 14;
          const off2 = (r, kk) => v3(0, 0, Math.cos(kk * 2.094) * r).add(vmul(tang(a), Math.sin(kk * 2.094) * r));
          g.rod(vlerp(base, end, t0).add(off2(lerp(0.9, 0.35, t0), k)), vlerp(base, end, t1).add(off2(lerp(0.9, 0.35, t1), k + 1)), 0.045, 6, MAT.METAL, 2);
        }
      }
      g.box(TRS(end.x, end.y, end.z), 2.0, 2.0, 2.6, MAT.GOLD, 77, 0.3);
      g.cyl(TRS(end.x, end.y, end.z + 1.7, PI / 2), 0.7, 0.7, 0.8, 24, MAT.DARK, 3);
      g.sphere(TRS(end.x, end.y, end.z + 2.1, PI / 2), 0.5, 20, 8, MAT.GLASS, 3, { t0: 0.5, t1: 1 });
      g.sphere(TRS(...vmul(end, 1.05).toArray()), 0.2, 8, 6, MAT.L_STROBE, a < 1 ? 5 : 9);
    }
    mesh(g, 'command');
    // tracking dishes (animated separately)
    for (const [a, z, rad, len] of [[2.2, 137.5, 4.2, 5.5], [4.4, 148, 3.0, 4.2], [5.7, 130, 2.4, 3.4]]) {
      const base = cp(a, z, 13), head = cp(a, z, 13 + len);
      const mg = new GB(1000); mg.rod(base, head, 0.32, 16, MAT.METAL, 1); mg.cyl(alignY(cp(a, z, 13.4), radial(a)), 1.0, 0.7, 0.8, 24, MAT.CERAMIC, 3); mg.sphere(TRS(head.x, head.y, head.z), 0.55, 16, 12, MAT.DARK, 2);
      mesh(mg, 'mast');
      const dish = new THREE.Mesh(parabolicDish(rad, rad * 0.32).build(), shipMat);
      dish.position.copy(head); ship.add(dish);
      HERO.dishes.push({ mesh: dish, base: radial(a), phase: R.r(0, 6) });
    }
  }
  // ---- habitat hub and spinning ring (z = 112, r = 99.4 m, 3 rpm = 1 g) ----
  {
    const g = new GB(60000);
    g.lathe(SZ(0), [[7, 98], [11, 101], [11, 104], [9.2, 105], [9.2, 119], [11, 120], [11, 123], [9, 124.5]], 96, MAT.CERAMIC, 21);
    g.torus(SZ(105.4), 9.8, 0.6, 96, 12, MAT.DARK, 1); g.torus(SZ(118.6), 9.8, 0.6, 96, 12, MAT.DARK, 1);
    scatterGreebles(g, R, 11, 101.2, 103.8, 60, 0.4, 1.3);
    mesh(g, 'hub');
    const ring = new THREE.Group(); ring.position.set(0, 0, 112);
    const rg = new GB(300000);
    const RR = 99.4;
    const prof = [[RR + 4.2, -3.1], [RR + 4.2, 3.1], [RR + 3.2, 4.2], [RR - 3.4, 4.2], [RR - 4.4, 3.2], [RR - 4.4, -3.2], [RR - 3.4, -4.2], [RR + 3.2, -4.2], [RR + 4.2, -3.1]];
    const NS = 36;
    for (let s = 0; s < NS; s++) {
      const a0 = s / NS * TAU, a1 = (s + 1) / NS * TAU;
      const kind = s % 9;
      const m = kind === 0 ? MAT.ORANGE : kind === 4 ? MAT.TEAL : kind === 7 ? MAT.SILVER : MAT.CERAMIC;
      rg.lathe(SZ(0), prof, 8, m, s * 13 + 3, { a0: a0 + 0.004, a1: a1 - 0.004 });
      // joint collar
      const pm = prof.map(([r, z]) => [r > RR ? r + 0.35 : r - 0.35, z * 1.07]);
      rg.lathe(SZ(0), pm, 2, MAT.METAL, s, { a0: a0 - 0.006, a1: a0 + 0.006 });
      // windows on both faces (up = toward hub) and skylights on the inner face
      for (let i = 0; i < 5; i++) {
        const a = a0 + (i + 0.5) / 5 * (a1 - a0);
        for (const side of [-1, 1]) {
          if (R.n() < 0.18) continue;
          const c = cp(a, side * 4.23, RR - 0.1 + (i % 2) * 0.05);
          addWindow(HERO.ringWindows, c, v3(0, 0, side), radial(a).negate(), 2.0, 1.55, wseed++, i % 1 === 0 ? rg : null, 3.5);
        }
        if (i % 2 === 0 && kind !== 7) addWindow(HERO.ringWindows, cp(a, 0, RR - 4.45), radial(a).negate(), ZAX, 2.4, 1.8, wseed++, rg, 3.0);
      }
      // outer face detail
      for (let i = 0; i < 9; i++) {
        const a = R.r(a0, a1), z = R.r(-2.6, 2.6);
        greeble(rg, surfM(a, z, RR + 4.2), R.r(0.4, 1.8), R);
      }
      if (s % 3 === 0) rg.sphere(TRS(...cp(a0, 4.5, RR + 4).toArray()), 0.3, 8, 6, s % 6 === 0 ? MAT.L_STROBE : MAT.L_CYAN, s);
    }
    for (const z of [-4.35, 4.35]) { rg.torus(TRS(0, 0, z, PI / 2), RR + 2.4, 0.12, 360, 6, MAT.YELLOW, 1); rg.torus(TRS(0, 0, z, PI / 2), RR - 2.8, 0.12, 360, 6, MAT.YELLOW, 1); }
    rg.torus(TRS(0, 0, 0, PI / 2), RR + 4.9, 0.55, 360, 10, MAT.METAL, 4);
    // spokes with elevator cars and cross bracing
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + PI / 4;
      rg.rod(cp(a, 0, 11.2), cp(a, 0, RR - 4.2), 2.1, 24, MAT.CERAMIC, 90 + i);
      for (let k = 1; k < 9; k++) { const r = lerp(11.2, RR - 4.2, k / 9); rg.torus(alignY(cp(a, 0, r), radial(a)), 2.18, 0.2, 32, 8, k === 5 ? MAT.ORANGE : MAT.METAL, k); }
      for (let k = 0; k < 5; k++) { const r = R.r(20, 85); addWindow(HERO.ringWindows, vadd(cp(a, 0, r), v3(0, 0, 2.12)), ZAX, radial(a).negate(), 0.8, 1.1, wseed++, rg, 1.8); }
      for (const dz of [-2.8, 2.8]) rg.rod(cp(a, dz, 11), cp(a, dz, RR - 4), 0.2, 8, MAT.METAL, 2);
      rg.box(mm(surfM(a, 0, 52 + i * 7), TRS(0, 0, 0)), 6.2, 7.5, 6.2, MAT.SILVER, 99, 1.2);
      for (const s2 of [-1, 1]) {
        rg.rod(cp(a, s2 * 3.5, 12), cp(a + TAU / 8, s2 * 2, RR - 4.3), 0.11, 6, MAT.METAL, 1);
        rg.rod(cp(a, s2 * 3.5, 12), cp(a - TAU / 8, s2 * 2, RR - 4.3), 0.11, 6, MAT.METAL, 1);
      }
    }
    const rm = new THREE.Mesh(rg.build(), shipMat); ring.add(rm);
    const rw = new THREE.Mesh(buildWindowGeometry(HERO.ringWindows), windowMaterial); ring.add(rw);
    ship.add(ring); HERO.ring = ring;
  }
  // ---- propellant tank section z 30..98 ----
  {
    const g = new GB(250000);
    trussBox(g, 30, 98, 4.2, 0.36, 6.8);
    for (const z of [45, 78]) for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + PI / 4;
      const c = cp(a, z, 15.2);
      const seed = Math.floor(R.r(0, 900));
      g.sphere(TRS(c.x, c.y, c.z, PI / 2), 10.4, 96, 64, MAT.FROST, seed);
      g.torus(SZ(c.z).setPosition(c), 10.48, 0.26, 128, 8, MAT.METAL, 3);
      g.torus(alignY(c, radial(a)), 10.46, 0.18, 128, 8, MAT.ORANGE, 4);
      g.sphere(alignY(c.clone().addScaledVector(radial(a), 0.2), radial(a)), 10.36, 64, 12, MAT.GOLD, seed, { t0: 0.86, t1: 1 });
      g.cyl(alignY(cp(a, z, 25.8), radial(a)), 1.4, 1.2, 0.9, 32, MAT.METAL, 5);
      g.sphere(TRS(...cp(a, z, 26.5).toArray()), 0.25, 10, 8, MAT.L_STROBE, seed % 7);
      for (const dz of [-6, 6]) g.rod(cp(a, z + dz, 5), c.clone().addScaledVector(radial(a), -7.6).add(v3(0, 0, dz)), 0.4, 10, MAT.METAL, 6);
      g.tube(crPoints([cp(a, z + 10.2, 15.2), cp(a, z + 14, 10), cp(a + 0.2, z + 16, 6.5)], 20), 0.3, 12, MAT.SILVER, 7);
      g.tube(crPoints([cp(a + 0.05, z - 10.2, 15), cp(a + 0.2, z - 13, 11), cp(a + 0.3, z - 15, 6)], 20), 0.22, 10, MAT.GOLD, 8);
    }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.tube([cp(a, 30, 5.4), cp(a, 64, 5.4), cp(a, 98, 5.4)], 0.22, 10, i % 2 ? MAT.SILVER : MAT.ORANGE, i); }
    for (let i = 0; i < 70; i++) { const a = R.r(0, TAU), z = R.r(32, 96); greeble(g, surfM(a, z, 5.2), R.r(0.6, 1.7), R); }
    g.lathe(SZ(0), [[14, 28], [14, 30], [6, 31]], 96, MAT.CERAMIC, 31);
    mesh(g, 'tanks');
    HERO.vent = cp(PI / 4 + 0.1, 45, 26.5);
  }
  // ---- hangar and cargo module r=14, z -20..30 ----
  {
    const g = new GB(250000);
    const bayA0 = -0.62, bayA1 = 0.62, bayZ0 = -12, bayZ1 = 22;
    const inBay = (a, z) => z > bayZ0 && z < bayZ1 && (a < bayA1 || a > TAU + bayA0);
    panelHull(g, R, -20, bayZ0, 14, { matFn: (a, z, R) => (z < -17 ? MAT.TEAL : R.n() < 0.08 ? MAT.GOLD : MAT.CERAMIC) });
    panelHull(g, R, bayZ1, 28, 14, { matFn: (a, z) => (z > 25 ? MAT.ORANGE : MAT.CERAMIC) });
    // the rest of the hull beside the bay
    g.lathe(SZ(0), [[13.97, bayZ0], [13.97, bayZ1]], 96, MAT.DARK, 5, { a0: bayA1, a1: TAU + bayA0 });
    {
      let z = bayZ0;
      while (z < bayZ1 - 0.5) {
        const dz = Math.min(R.r(2.2, 3.4), bayZ1 - z);
        let a = bayA1;
        while (a < TAU + bayA0 - 0.01) {
          let da = R.r(1.8, 3.4) / 14; if (TAU + bayA0 - a - da < 0.08) da = TAU + bayA0 - a;
          curvedPanel(g, a + 0.0015, a + da - 0.0015, z + 0.02, z + dz - 0.02, 14, R.r(0, 0.05), R.n() < 0.06 ? MAT.GOLD : R.n() < 0.04 ? MAT.ORANGE : MAT.CERAMIC, Math.floor(R.r(0, 900)));
          a += da;
        }
        z += dz;
      }
    }
    // bay interior: floor, walls, lights
    const fx = 7.2;
    const hy = 14 * Math.sin(bayA1), hx = 14 * Math.cos(bayA1);
    g.quad(v3(fx, -hy, bayZ0), v3(fx, hy, bayZ0), v3(fx, hy, bayZ1), v3(fx, -hy, bayZ1), MAT.DECKLIT, 71);
    g.quad(v3(fx, hy, bayZ0), v3(hx, hy, bayZ0), v3(hx, hy, bayZ1), v3(fx, hy, bayZ1), MAT.METAL, 72);
    g.quad(v3(hx, -hy, bayZ0), v3(fx, -hy, bayZ0), v3(fx, -hy, bayZ1), v3(hx, -hy, bayZ1), MAT.METAL, 73);
    for (const z of [bayZ0, bayZ1]) {
      const sgn = z === bayZ0 ? 1 : -1;
      const pts = [v3(fx, -hy, z), v3(hx, -hy, z)];
      for (let i = 1; i < 12; i++) pts.push(cp(lerp(bayA0, bayA1, i / 12), z, 14));
      pts.push(v3(hx, hy, z), v3(fx, hy, z));
      const c = v3(10, 0, z);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (sgn > 0) g.quad(c, a, b, c, MAT.DECKLIT, 74); else g.quad(c, b, a, c, MAT.DECKLIT, 74);
      }
    }
    // bay rim and doors folded open
    for (const a of [bayA0, bayA1]) {
      g.rod(cp(a, bayZ0, 14.15), cp(a, bayZ1, 14.15), 0.35, 12, MAT.ORANGE, 1, true);
      const d = a > 0 ? 1 : -1;
      const hinge = cp(a, 5, 14.3);
      const dirOut = radial(a).multiplyScalar(0.62).add(tang(a).multiplyScalar(d * 0.78)).normalize();
      const c = hinge.clone().addScaledVector(dirOut, 4.4);
      const M = basisMat(c, dirOut, new V3().crossVectors(ZAX, dirOut), ZAX);
      g.box(M, 8.6, 0.35, 33.5, MAT.CERAMIC, 75, 0.12);
      for (let i = 0; i < 6; i++) g.box(mm(M, TRS(0, 0.25 * d, -14 + i * 5.6)), 8.2, 0.14, 0.3, MAT.METAL, 76, 0.04);
    }
    for (let i = 0; i < 12; i++) { const z = lerp(bayZ0 + 1, bayZ1 - 1, i / 11); for (const s of [-1, 1]) g.sphere(TRS(13.0, s * (hy - 0.35), z), 0.22, 8, 6, i % 3 ? MAT.L_WHITE : MAT.L_AMBER, i); }
    for (let i = 0; i < 40; i++) greeble(g, basisMat(v3(fx, R.r(-hy + 1, hy - 1), R.r(bayZ0 + 1, bayZ1 - 1)), v3(0, 1, 0), v3(1, 0, 0), v3(0, 0, -1)), R.r(0.5, 1.4), R);
    const sh = shuttleGeom(); g.append(sh, mm(TRS(10.6, -1.4, 6.0), new M4().makeRotationZ(-PI / 2)));
    buildRobotArm(g, v3(8.5, 5.6, -8), v3(19, 9.5, -2), v3(18.5, 3.2, 6.5), v3(15.2, 0.8, 6.8));
    buildRobotArm(g, cp(-0.85, 24, 14.2), cp(-0.8, 17, 24), cp(-0.55, 10, 22), cp(-0.45, 9, 18.5));
    // cargo containers in an external truss on the ventral side
    for (let k = 0; k < 5; k++) for (let j = -2; j <= 2; j++) for (let l = 0; l < 2; l++) {
      if (R.n() < 0.16) continue;
      const x = j * 3.5, y = -16.4 - l * 3.2, z = -15 + k * 9.0;
      g.box(TRS(x, y, z), 3.1, 2.8, 8.3, MAT.CARGO, Math.floor(R.r(0, 900)), 0.14);
      for (const dz of [-4.0, 0, 4.0]) g.box(TRS(x, y, z + dz), 3.25, 2.95, 0.24, MAT.DARK, 3, 0.06);
    }
    for (let k = 0; k <= 5; k++) for (const x of [-8.8, 8.8]) g.rod(v3(x, -11, -19.4 + k * 8.9), v3(x, -21.5, -19.4 + k * 8.9), 0.24, 8, MAT.METAL, 1);
    for (const x of [-8.8, 8.8]) for (const y of [-14.6, -21.4]) g.rod(v3(x, y, -19.4), v3(x, y, 25.1), 0.24, 8, MAT.METAL, 2);
    scatterGreebles(g, R, 14.05, -19.5, 27.5, 420, 0.3, 2.2, (a, z) => inBay(a, z) || (a > 4.0 && a < 5.4));
    for (let i = 0; i < 6; i++) { const a = 0.95 + i * 0.85; axialRail(g, a, -19, 27, 14.07); }
    ringRail(g, -13.2, 14.07, bayA1, TAU + bayA0); ringRail(g, 23.2, 14.07, 0, TAU);
    for (let i = 0; i < 10; i++) { const a = 1.0 + i * 0.19; addWindow(W, cp(a, -15.8, 14.08), radial(a), ZAX, 1.4, 1.1, wseed++, g); }
    mesh(g, 'hangar');
  }
  // ---- engineering section r=14.7, z -80..-20 (the foreground) ----
  {
    const g = new GB(500000);
    g.lathe(SZ(0), [[14.7, -20.6], [14, -20]], 128, MAT.METAL, 81);
    const winRows = [{ a: 0.82, z0: -66, z1: -35, n: 9, w: 1.55, h: 1.15 }, { a: 0.33, z0: -75, z1: -54, n: 6, w: 1.2, h: 0.95 }, { a: 1.28, z0: -76, z1: -30, n: 12, w: 1.3, h: 1.0 },
      { a: 2.3, z0: -72, z1: -28, n: 11, w: 1.4, h: 1.1 }, { a: 5.95, z0: -48, z1: -28, n: 5, w: 1.5, h: 1.1 }, { a: 3.9, z0: -70, z1: -30, n: 9, w: 1.3, h: 1.0 }];
    const inWin = (a, z) => winRows.some((r) => Math.abs(((a - r.a + PI * 3) % TAU) - PI) * 14.7 < r.h / 2 + 0.55 && z > r.z0 - 1.5 && z < r.z1 + 1.5);
    const hatchA = 0.66, hatchZ = -66.5;
    const nearHatch = (a, z) => Math.hypot((a - hatchA) * 14.7, z - hatchZ) < 2.1;
    panelHull(g, R, -80, -20.6, 14.7, {
      seg: 160, skip: (a, z) => inWin(a, z) || nearHatch(a, z),
      matFn: (a, z, R) => (z < -77 ? MAT.ORANGE : z > -27 && z < -24.5 ? MAT.ORANGE : z > -24.5 && z < -23 ? MAT.TEAL : R.n() < 0.07 ? MAT.GOLD : R.n() < 0.008 ? MAT.SILVER : R.n() < 0.045 ? MAT.BLACKTILE : MAT.CERAMIC),
    });
    // window bands: flat ceramic surrounds
    for (const r of winRows) {
      const half = (r.h / 2 + 0.55) / 14.7;
      curvedPanel(g, r.a - half, r.a + half, r.z0 - 1.5, r.z1 + 1.5, 14.7, 0.03, r.a === 0.82 ? MAT.CERAMIC : MAT.CERAMIC, 801);
      curvedPanel(g, r.a - half - 0.012, r.a - half, r.z0 - 1.5, r.z1 + 1.5, 14.7, 0.09, MAT.TEAL, 802);
      curvedPanel(g, r.a + half, r.a + half + 0.012, r.z0 - 1.5, r.z1 + 1.5, 14.7, 0.09, MAT.ORANGE, 803);
      for (let i = 0; i < r.n; i++) {
        const z = lerp(r.z0, r.z1, (i + 0.5) / r.n);
        addWindow(W, cp(r.a, z, 14.76), radial(r.a), ZAX, r.w, r.h, wseed++, g, 3.4);
      }
      axialRail(g, r.a - half - 0.04, r.z0 - 1, r.z1 + 1, 14.74);
      axialRail(g, r.a + half + 0.04, r.z0 - 1, r.z1 + 1, 14.74);
    }

    // ---- crew module on a tunnel pylon: big lit windows with people, right beside the EVA worker ----
    {
      const a = MODA, z = MODZ;
      const M = surfM(a, z, MODR);
      const L = (x, y, z2) => v3(x, y, z2).applyMatrix4(M);
      const dir = (x, y, z2) => v3(x, y, z2).transformDirection(M);
      const hx = 2.75, hy = 2.2, hz = 3.8;
      g.box(M, hx * 2, hy * 2, hz * 2, MAT.CERAMIC, 507, 0.55);
      // livery hoops
      for (const [dz, mat, t] of [[2.95, MAT.ORANGE, 0.34], [-2.7, MAT.TEAL, 0.5]]) g.box(mm(M, TRS(0, 0, dz)), hx * 2 + 0.07, hy * 2 + 0.07, t, mat, 508, 0.56);
      g.box(mm(M, TRS(0.2, hy + 0.04, -0.7)), 3.2, 0.1, 3.4, MAT.METAL, 509, 0.03);
      for (const [bx, bz, sx2, sz2, hh, mt] of [[-0.8, -1.7, 1.0, 0.9, 0.46, MAT.GOLD], [0.55, -1.8, 0.8, 0.7, 0.34, MAT.CERAMIC], [1.25, -0.5, 0.55, 1.1, 0.4, MAT.GOLD], [-0.7, -0.2, 1.1, 0.8, 0.14, MAT.CERAMIC], [0.55, 0.45, 0.7, 0.7, 0.2, MAT.DARK]]) g.box(mm(M, TRS(0.2 + bx, hy + 0.08 + hh / 2, -0.7 + bz * 0.8)), sx2, hh, sz2, mt, 511, 0.07);
      g.cyl(mm(M, TRS(-0.45, hy + 0.14, 0.55)), 0.46, 0.46, 0.12, 40, MAT.CERAMIC, 512);
      g.torus(mm(M, TRS(-0.45, hy + 0.2, 0.55)), 0.34, 0.035, 40, 8, MAT.ORANGE, 513);
      for (const sx of [-1.18, 1.18]) addWindow(W, L(sx, 0.12, hz + 0.02), dir(0, 0, 1), dir(0, 1, 0), 2.05, 1.62, sx < 0 ? 9001 : 9002, g, 3.4);
      for (let i = 0; i < 3; i++) addWindow(W, L(hx + 0.02, 0.1, -1.7 + i * 1.75), dir(1, 0, 0), dir(0, 1, 0), 1.35, 1.2, i === 1 ? 9003 : wseed++, g, 2.6);
      const rail = (pts, n) => handrail(g, pts.map((p) => ({ p, n })), 0.019, 0.1);
      const seg = (x0, y0, z0, x1, y1, z1) => { const out = []; for (let i = 0; i <= 8; i++) out.push(L(lerp(x0, x1, i / 8), lerp(y0, y1, i / 8), lerp(z0, z1, i / 8))); return out; };
      rail(seg(-2.2, -1.2, hz, 2.2, -1.2, hz), dir(0, 0, 1));
      rail(seg(-2.2, 1.45, hz, 2.2, 1.45, hz), dir(0, 0, 1));
      rail(seg(hx, -1.0, -2.9, hx, -1.0, 2.5), dir(1, 0, 0));
      rail(seg(hx, 1.2, -2.9, hx, 1.2, 2.5), dir(1, 0, 0));
      for (let i = 0; i < 60; i++) greeble(g, mm(M, TRS(R.r(-2.0, 2.0), hy + 0.02, R.r(-3.1, 3.1), 0, R.pick([0, PI / 2]))), R.r(0.1, 0.45), R);
      for (let i = 0; i < 22; i++) greeble(g, mm(M, TRS(R.r(-2.1, 2.1), R.pick([-1.55, -1.45, 1.78]), hz + 0.0), TRS(0, 0, 0, PI / 2)), R.r(0.08, 0.27), R);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.sphere(mm(M, TRS(sx * 2.3, sy * 1.75, hz + 0.04)), 0.085, 10, 8, sx < 0 ? MAT.L_AMBER : MAT.L_CYAN, sx + sy * 3);
      g.rod(L(-2.0, hy, -2.6), L(-2.8, hy + 2.8, -3.1), 0.04, 8, MAT.METAL, 2, true);
      g.sphere(mm(M, TRS(-2.8, hy + 2.85, -3.1)), 0.1, 10, 8, MAT.L_STROBE, 4);
      // thruster quads on the module's outer corners
      for (const [sx, sz] of [[1, -1], [-1, 1]]) {
        const base = L(sx * (hx - 0.5), hy + 0.2, sz * (hz - 0.45));
        g.box(mm(M, TRS(sx * (hx - 0.5), hy + 0.18, sz * (hz - 0.45))), 0.5, 0.36, 0.5, MAT.CERAMIC, 3, 0.08);
        for (const [dx, dy, dz, kind] of [[sx, 0.35, 0, 'modx'], [0, 1, 0, 'mod'], [0, 0.4, sz, 'modz']]) {
          const d = dir(dx, dy, dz).normalize();
          const p = base.clone().addScaledVector(d, 0.3);
          g.lathe(alignY(p.clone().addScaledVector(d, 0.06), d), [[0.05, -0.08], [0.07, 0.0], [0.13, 0.14], [0.12, 0.14], [0.05, 0.0], [0.02, -0.08]], 16, MAT.METAL, 3);
          HERO.rcs.push({ pos: p.clone().addScaledVector(d, 0.2), dir: d, z: -1000, a, kind });
        }
      }
      // pylon: pressurised tunnel and braces
      g.rod(cp(a, z, 14.7), cp(a, z, MODR - hy), 1.25, 32, MAT.CERAMIC, 510);
      for (const r of [15.2, 17.4, 19.6, 21.8, MODR - hy - 0.2]) g.torus(alignY(cp(a, z, r), radial(a)), 1.32, 0.13, 40, 8, r === 19.6 ? MAT.ORANGE : MAT.METAL, 3);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        g.rod(cp(a + sx * 0.3, z + sz * 4.6, 14.7), L(sx * 2.1, -hy, sz * 3.0), 0.16, 10, MAT.METAL, 5);
        g.rod(cp(a + sx * 0.07, z + sz * 1.0, 18), L(sx * 2.1, -hy, sz * 3.0), 0.08, 8, MAT.METAL, 5);
      }
    }
    // EVA hatch with hand wheel
    {
      const M = surfM(hatchA, hatchZ, 14.72);
      g.cyl(mm(M, TRS(0, 0.04, 0)), 1.62, 1.62, 0.1, 64, MAT.METAL, 3);
      g.torus(mm(M, TRS(0, 0.14, 0)), 1.18, 0.13, 72, 12, MAT.ORANGE, 4);
      g.cyl(mm(M, TRS(0, 0.17, 0)), 1.05, 0.98, 0.18, 64, MAT.CERAMIC, 5);
      g.torus(mm(M, TRS(0, 0.34, 0)), 0.42, 0.034, 40, 8, MAT.YELLOW, 2);
      for (let i = 0; i < 4; i++) g.rod(v3(0, 0.34, 0).applyMatrix4(M), v3(Math.cos(i * PI / 2) * 0.42, 0.34, Math.sin(i * PI / 2) * 0.42).applyMatrix4(M), 0.024, 8, MAT.YELLOW, 2);
      g.cyl(mm(M, TRS(0, 0.3, 0)), 0.1, 0.08, 0.16, 20, MAT.METAL, 6);
      for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; g.cyl(mm(M, TRS(Math.cos(a) * 1.42, 0.13, Math.sin(a) * 1.42)), 0.055, 0.055, 0.09, 8, MAT.METAL, 7); }
      for (const s of [-0.5, 0.5]) g.box(mm(M, TRS(1.34, 0.2, s)), 0.6, 0.18, 0.22, MAT.DARK, 8, 0.05);
      for (let i = 0; i < 4; i++) g.sphere(mm(M, TRS(Math.cos(i * PI / 2 + 0.79) * 1.75, 0.1, Math.sin(i * PI / 2 + 0.79) * 1.75)), 0.065, 8, 6, i % 2 ? MAT.L_GREEN : MAT.L_AMBER, i);
    }
    for (let i = 0; i < 4; i++) { const a = [0.18, 0.55, 1.05, 1.55][i]; axialRail(g, a, -79, -22, 14.76); }
    for (const z of [-76, -48.5, -22.5]) ringRail(g, z, 14.76, -0.4, 2.9);
    // pipe runs along the hull
    for (let i = 0; i < 14; i++) {
      const a = R.pick([0.1, 0.46, 1.1, 1.75, 2.0, 2.8, 3.4, 4.5, 5.2, 5.6]) + R.r(-0.04, 0.04);
      const z0 = R.r(-78, -50), z1 = z0 + R.r(8, 30);
      const rr = R.r(0.07, 0.24);
      const mat = R.pick([MAT.SILVER, MAT.METAL, MAT.CERAMIC, MAT.GOLD]);
      const pts = [cp(a, z0, 14.7), cp(a, z0 + 0.5, 14.8 + rr)];
      for (let z = z0 + 2; z < Math.min(z1, -22); z += 2) pts.push(cp(a, z, 14.8 + rr));
      pts.push(cp(a, Math.min(z1, -22), 14.7));
      g.tube(pts, rr, 12, mat, i);
      for (let z = z0 + 2; z < Math.min(z1, -23); z += 4) g.box(surfM(a, z, 14.8 + rr * 0.5), rr * 3, rr * 1.6, 0.25, MAT.DARK, 2, 0.03);
    }
    scatterGreebles(g, R, 14.74, -79, -21.5, 700, 0.18, 1.5, (a, z) => inWin(a, z) || nearHatch(a, z) || Math.hypot((a - 0.628) * 14.7, z + 61.6) < 1.6 || Math.hypot((a - 0.66) * 14.7, (z + 55.5) * 0.7) < 1.6);
    scatterGreebles(g, R, 14.74, -79, -48, 380, 0.07, 0.34, (a, z) => (a > 2.2 && a < 6.0) || inWin(a, z) || nearHatch(a, z));
    // fine hardware in the foreground: fasteners, clips, tether loops
    for (let i = 0; i < 2600; i++) {
      const a = R.r(0.15, 1.15), z = R.r(-72, -52);
      if (inWin(a, z) || nearHatch(a, z)) continue;
      const M = surfM(a, z, 14.74);
      const t = R.n();
      if (t < 0.7) { g.cyl(mm(M, TRS(0, 0.062, 0, 0, R.r(0, 1))), 0.018, 0.016, 0.018, 6, MAT.METAL, i % 30); g.cyl(mm(M, TRS(0, 0.057, 0)), 0.028, 0.028, 0.006, 10, MAT.DARK, 2); }
      else if (t < 0.84) g.torus(mm(M, TRS(0, 0.08, 0, PI / 2, 0, R.r(0, PI))), 0.04, 0.009, 14, 6, R.n() < 0.5 ? MAT.METAL : MAT.YELLOW, 2);
      else if (t < 0.94) g.box(mm(M, TRS(0, 0.07, 0, 0, R.r(0, PI))), 0.13, 0.04, 0.06, R.pick([MAT.METAL, MAT.DARK, MAT.ORANGE]), i % 40, 0.012);
      else { const p0 = v3(0, 0.07, 0).applyMatrix4(M), p1 = v3(R.r(-0.7, 0.7), 0.07, R.r(-0.7, 0.7)).applyMatrix4(M); g.tube(crPoints([p0, vlerp(p0, p1, 0.5).addScaledVector(radial(a), R.r(0.04, 0.16)), p1], 12), 0.011, 6, R.pick([MAT.DARK, MAT.SILVER, MAT.ORANGE]), 4); }
    }
    for (let i = 0; i < 4; i++) rcsPod(g, i / 4 * TAU + 3.0, -25, 14.75, 1);
    rcsPod(g, 1.9, -73, 14.75, -1); rcsPod(g, 5.35, -73, 14.75, -1);
    // floodlight posts
    for (const [a, z] of [[1.42, -56], [0.02, -66], [1.7, -34]]) {
      const b = cp(a, z, 14.7), t = cp(a, z, 17.2);
      g.rod(b, t, 0.08, 8, MAT.METAL, 1);
      g.box(basisMat(t, tang(a), radial(a), ZAX), 0.7, 0.32, 0.42, MAT.DARK, 2, 0.08);
      g.box(basisMat(t.clone().addScaledVector(radial(a), -0.18), tang(a), radial(a), ZAX), 0.58, 0.05, 0.3, MAT.L_WHITE, 3, 0.01);
    }
    mesh(g, 'engineering');
  }
  // ---- radiators z -140..-82 ----
  {
    const g = new GB(120000);
    panelHull(g, R, -88, -80, 10, { matFn: () => MAT.SILVER });
    g.lathe(SZ(0), [[10, -80.01], [14.7, -80]], 128, MAT.METAL, 5);
    trussBox(g, -142, -88, 3.6, 0.34, 6);
    for (let i = 0; i < 3; i++) {
      const a = PI / 2 + i * TAU / 3;
      const out = radial(a), n = tang(a);
      // coolant manifold at the root
      g.rod(cp(a, -139, 8), cp(a, -84, 8), 0.9, 24, MAT.METAL, 3, true);
      g.rod(cp(a, -139, 11.5), cp(a, -84, 11.5), 0.5, 16, MAT.GOLD, 4, true);
      for (let k = 0; k < 4; k++) {
        const z0 = -138 + k * 13.5, z1 = z0 + 12.9;
        const r0 = 12.2, r1 = 58 - (k === 0 ? 5 : 0);
        for (const s of [-1, 1]) {
          const p = (r, z) => vmul(out, r).addScaledVector(n, s * 0.16).add(v3(0, 0, z));
          const q = s > 0 ? [p(r0, z0), p(r1, z0), p(r1, z1), p(r0, z1)] : [p(r0, z1), p(r1, z1), p(r1, z0), p(r0, z0)];
          const nn = vmul(n, s);
          const ids = q.map((pt) => g.v(pt.x, pt.y, pt.z, nn.x, nn.y, nn.z, pt.z, Math.hypot(pt.x, pt.y) - r0, MAT.RADIATOR, i * 7 + k));
          // orient
          const e1 = vsub(q[1], q[0]).cross(vsub(q[3], q[0]));
          if (e1.dot(nn) > 0) g.quadI(ids[0], ids[1], ids[2], ids[3]); else g.quadI(ids[0], ids[3], ids[2], ids[1]);
        }
        g.rod(vmul(out, r1).add(v3(0, 0, z0)), vmul(out, r1).add(v3(0, 0, z1)), 0.32, 10, MAT.METAL, 5, true);
        for (const z of [z0, z1]) g.rod(vmul(out, 8).add(v3(0, 0, z)), vmul(out, r1).add(v3(0, 0, z)), 0.22, 8, MAT.METAL, 6, true);
        for (let j = 1; j < 5; j++) g.rod(vmul(out, lerp(r0, r1, j / 5)).add(v3(0, 0, z0)), vmul(out, lerp(r0, r1, j / 5)).add(v3(0, 0, z1)), 0.2, 8, MAT.DARK, 7);
        g.sphere(TRS(...vmul(out, r1 + 0.5).add(v3(0, 0, z1 - 0.2)).toArray()), 0.3, 10, 8, MAT.L_STROBE, i * 3 + k);
      }
      g.rod(cp(a, -82, 9), cp(a, -111, 53), 0.18, 8, MAT.METAL, 2);
    }
    for (let i = 0; i < 90; i++) { const a = R.r(0, TAU), z = R.r(-140, -90); greeble(g, surfM(a, z, 4.0), R.r(0.6, 1.8), R); }
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + 0.3;
      g.sphere(TRS(...cp(a, -127, 6.2).toArray()), 2.9, 48, 32, i % 2 ? MAT.GOLD : MAT.SILVER, i * 11);
      g.torus(SZ(0).setPosition(cp(a, -127, 6.2)), 2.95, 0.14, 48, 6, MAT.METAL, 2);
    }
    mesh(g, 'radiators');
  }
  // ---- drive: shadow shield, fusion chamber, magnetic nozzle ----
  {
    const g = new GB(150000);
    g.lathe(SZ(0), [[4, -145.5], [11.5, -144.2], [12, -142.6], [11, -141.4], [4, -140.4]], 96, MAT.BLACKTILE, 91);
    g.torus(SZ(-143.2), 12, 0.6, 128, 10, MAT.GOLD, 2);
    g.torus(SZ(-141.5), 9.5, 0.3, 128, 8, MAT.ORANGE, 3);
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; g.rod(cp(a, -145, 8), cp(a + 0.2, -158, 7.5), 0.34, 10, MAT.METAL, i); g.rod(cp(a, -145, 8), cp(a - 0.2, -158, 7.5), 0.34, 10, MAT.METAL, i); g.sphere(TRS(...cp(a, -142.8, 12.6).toArray()), 0.3, 8, 6, i % 4 === 0 ? MAT.L_STROBE : MAT.L_AMBER, i); }
    g.sphere(TRS(0, 0, -163, PI / 2), 9.4, 96, 64, MAT.GOLD, 92);
    for (const dz of [-5.5, 0, 5.5]) g.torus(SZ(-163 + dz), Math.sqrt(9.5 * 9.5 - dz * dz) + 0.1, 0.5, 96, 12, dz === 0 ? MAT.ORANGE : MAT.METAL, 3);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      g.tube(crPoints([cp(a, -146, 5), cp(a + 0.1, -152, 11), cp(a + 0.25, -163, 10.6), cp(a + 0.2, -171, 7)], 30), 0.42, 12, i % 3 === 0 ? MAT.SILVER : i % 3 === 1 ? MAT.METAL : MAT.GOLD, i);
    }
    mesh(g, 'drive');
    const gn = new GB(60000);
    const coils = [[-173, 7.4, 1.25], [-179.5, 9.2, 1.15], [-186.5, 11.6, 1.25], [-193.5, 14.2, 1.35], [-200, 17.0, 1.5]];
    for (const [z, r, t] of coils) {
      gn.torus(SZ(z), r, t, 160, 24, MAT.COIL, 93);
      gn.torus(SZ(z + t * 0.9), r + t * 0.45, t * 0.3, 128, 8, MAT.METAL, 3);
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; gn.box(basisMat(cp(a, z, r), tang(a).negate(), radial(a), ZAX), 0.7, t * 2.5, t * 2.35, MAT.DARK, 4, 0.12); }
    }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + 0.2;
      for (let k = 0; k < coils.length - 1; k++) {
        const [z0, r0] = coils[k], [z1, r1] = coils[k + 1];
        gn.rod(cp(a, z0, r0 + 1.4), cp(a, z1, r1 + 1.5), 0.35, 10, MAT.METAL, i);
      }
      gn.rod(cp(a, -166, 10), cp(a, -173, 8.8), 0.45, 10, MAT.METAL, i);
    }
    gn.lathe(SZ(0), [[3.2, -176], [5.6, -171.5], [6.0, -170]], 64, MAT.METAL, 95);
    const noz = new THREE.Group(); noz.position.set(0, 0, -168);
    noz.add(new THREE.Mesh(gn.build().translate(0, 0, 168), shipMat));
    noz.quaternion.setFromUnitVectors(v3(0, 0, -1), GIMBAL);
    ship.add(noz);
  }
  // windows (non-rotating)
  const wm = new THREE.Mesh(buildWindowGeometry(W), windowMaterial); wm.name = 'windows'; ship.add(wm);
  HERO.nozzle = v3(0, 0, -176);
  HERO.group = ship;
  return HERO;
}

// ---------- EVA crew, welder, drones ----------
const ASTRO = {};
function surfaceFrameForPerson(a, z, r, facing) {
  // y = outward from hull, z = facing (tangential/axial mix)
  const up = radial(a);
  const f = facing.clone().sub(up.clone().multiplyScalar(facing.dot(up))).normalize();
  const x = new V3().crossVectors(up, f).normalize();
  return basisMat(cp(a, z, r), x, up, f);
}
function buildCrew(shipMat, ship) {
  // main astronaut: standing in a foot restraint on the end of a robot arm, working beside the crew module
  const F = cp(0.585, -53.2, 28.45);
  const up0 = radial(0.585).add(v3(0, 0, 0.1)).normalize();
  const toCam = v3(27.1, 18.5, -48.2).sub(F).addScaledVector(tang(0.585), 3.4);
  const fz = toCam.sub(up0.clone().multiplyScalar(toCam.dot(up0))).normalize();
  const M = basisMat(F, new V3().crossVectors(up0, fz).normalize(), up0, fz);
  const pose = {
    footL: v3(-0.19, 0.09, 0.0), footR: v3(0.2, 0.09, -0.06), kneeL: v3(-0.17, 0.51, 0.13), kneeR: v3(0.17, 0.52, 0.07),
    elL: v3(-0.54, 1.25, 0.04), haL: v3(-0.7, 1.3, 0.32), elR: v3(0.47, 1.14, 0.16), haR: v3(0.31, 1.02, 0.45),
  };
  const body = new THREE.Mesh(buildAstronaut(pose, 3).build(), shipMat);
  body.applyMatrix4(M);
  ship.add(body);
  ASTRO.mainM = M; ASTRO.main = body;
  const g = new GB(20000);
  const W = (x, y, z2) => v3(x, y, z2).applyMatrix4(M);
  g.box(mm(M, TRS(0, -0.08, -0.02)), 0.74, 0.09, 0.6, MAT.METAL, 4, 0.025);
  for (const sx of [-0.19, 0.2]) g.torus(mm(M, TRS(sx, 0.08, 0.09, PI / 2)), 0.1, 0.014, 24, 8, MAT.YELLOW, 1);
  g.rod(W(0, -0.1, -0.28), W(0, 0.95, -0.52), 0.035, 12, MAT.METAL, 3, true);
  g.box(mm(M, TRS(0, 0.97, -0.52)), 0.3, 0.14, 0.1, MAT.ORANGE, 2, 0.03);
  buildRobotArm(g, cp(0.36, -70, 15.0), cp(0.45, -66, 27.5), cp(0.57, -56.2, 27.3), W(0, -0.14, -0.05));
  const t0 = W(0.18, 1.02, 0.1), t1 = v3(2.8, -1.0, 2.4).applyMatrix4(surfM(MODA, MODZ, MODR));
  const tpts = [];
  const curve = new THREE.CatmullRomCurve3([t0, W(0.7, 0.8, 0.42), W(0.95, 0.2, 0.05), vlerp(t1, W(0.6, 0.1, -0.1), 0.5), t1]);
  for (let i = 0; i <= 140; i++) {
    const u = i / 140;
    const wob = Math.sin(u * PI) * 0.045;
    tpts.push(curve.getPoint(u).add(v3(Math.sin(u * 61) * wob, Math.cos(u * 61) * wob, Math.sin(u * 47) * wob)));
  }
  g.tube(tpts, 0.012, 8, MAT.CERAMIC, 12);
  // power tool in the right hand
  g.cyl(mm(M, TRS(0.31, 1.01, 0.54, PI / 2 - 0.3)), 0.038, 0.038, 0.22, 18, MAT.DARK, 3);
  g.box(mm(M, TRS(0.31, 0.97, 0.49, -0.3)), 0.052, 0.11, 0.075, MAT.ORANGE, 2, 0.012);
  g.cyl(mm(M, TRS(0.31, 1.045, 0.66, PI / 2 - 0.3)), 0.013, 0.013, 0.11, 10, MAT.METAL, 3);
  g.sphere(mm(M, TRS(0.31, 1.062, 0.72)), 0.016, 8, 6, MAT.L_CYAN, 2);
  // welder, further aft
  const wa = 0.74, wz = -75.2;
  const WM = surfaceFrameForPerson(wa, wz, 14.86, v3(0, 0, -1).add(tang(wa).multiplyScalar(0.4)));
  const wpose = {
    footL: v3(-0.2, 0.09, -0.35), footR: v3(0.2, 0.09, 0.2), kneeL: v3(-0.2, 0.2, 0.15), kneeR: v3(0.2, 0.55, 0.3),
    hipL: v3(-0.12, 0.66, -0.1), hipR: v3(0.12, 0.66, -0.1), shL: v3(-0.28, 1.12, 0.08), shR: v3(0.28, 1.12, 0.08),
    elL: v3(-0.38, 0.84, 0.28), elR: v3(0.36, 0.86, 0.28), haL: v3(-0.12, 0.62, 0.58), haR: v3(0.12, 0.66, 0.6), head: v3(0, 1.36, 0.13), lean: 0.1,
  };
  const wg = buildAstronaut(wpose, 8);
  // shift the torso of the crouched pose down
  const wbody = new THREE.Mesh(wg.build(), shipMat);
  const pa = wbody.geometry.attributes.position;
  for (let i = 0; i < pa.count; i++) { const y = pa.getY(i); if (y > 0.93 && Math.abs(pa.getX(i)) < 0.4) { pa.setY(i, y - 0.3 * sstep(0.93, 1.12, y)); pa.setZ(i, pa.getZ(i) + 0.06); } }
  wbody.applyMatrix4(WM); ship.add(wbody);
  const wl = (x, y, z2) => v3(x, y, z2).applyMatrix4(WM);
  g.rod(wl(0.1, 0.64, 0.64), wl(0.02, 0.2, 0.86), 0.022, 10, MAT.METAL, 3, true);
  g.cyl(mm(WM, TRS(0.1, 0.66, 0.62, 0.5)), 0.05, 0.05, 0.18, 14, MAT.ORANGE, 5);
  ASTRO.spark = wl(0.02, 0.17, 0.87);
  ASTRO.sparkN = v3(0, 1, 0).transformDirection(WM);
  // more EVA crew along the ship
  for (const [ca, cz, r, s] of [[1.55, -33, 14.9, 12], [0.9, 26, 14.2, 21], [2.0, 139, 13.2, 33], [5.8, -42, 14.95, 44], [0.75, 156, 13.15, 55]]) {
    const R = new Rand(s);
    const CM = surfaceFrameForPerson(ca, cz, r, v3(R.r(-1, 1), R.r(-1, 1), R.r(-1, 1)));
    const body2 = new THREE.Mesh(buildAstronaut({ elL: v3(-0.55, 1.3, 0.2), haL: v3(-0.5, 1.45, 0.45) }, s).build(), shipMat);
    body2.applyMatrix4(CM); ship.add(body2);
    const p0 = v3(0.2, 1.0, 0).applyMatrix4(CM), p1 = cp(ca + 0.12, cz + 3.2, r - 0.05);
    g.tube(crPoints([p0, vlerp(p0, p1, 0.4).add(v3(0.2, 0.4, 0.3).applyQuaternion(new Quat().setFromRotationMatrix(CM))), p1], 30), 0.012, 6, MAT.CERAMIC, s);
  }
  ship.add(new THREE.Mesh(g.build(), shipMat));
  // maintenance drones
  const dg = new GB(2000);
  dg.superEll(null, 0.38, 0.3, 0.42, 0.5, 0.5, 24, 14, MAT.CERAMIC, 5);
  dg.superEll(TRS(0, 0, 0.36), 0.17, 0.15, 0.1, 0.8, 0.8, 18, 10, MAT.GLASS, 3);
  dg.box(TRS(0, 0.34, 0), 0.5, 0.08, 0.5, MAT.ORANGE, 2, 0.02);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { dg.cyl(TRS(sx * 0.44, 0, sz * 0.32, 0, 0, sx * PI / 2), 0.09, 0.12, 0.16, 12, MAT.DARK, 3); dg.sphere(TRS(sx * 0.3, 0.38, sz * 0.2), 0.035, 8, 6, sx < 0 ? MAT.L_STROBE : MAT.L_CYAN, sx + 2 * sz + 5); }
  dg.rod(v3(0.15, -0.28, 0.1), v3(0.3, -0.65, 0.35), 0.035, 8, MAT.METAL, 2, true);
  dg.rod(v3(-0.15, -0.28, 0.1), v3(-0.3, -0.65, 0.35), 0.035, 8, MAT.METAL, 2, true);
  dg.sphere(TRS(0.17, -0.1, 0.42), 0.04, 8, 6, MAT.L_WHITE, 1);
  const dgeo = dg.build();
  const places = [[v3(21.5, 9.5, -79), 1], [v3(4.5, 24.5, -88), 2], [v3(19, 5, -33), 3], [v3(22, 11, 8), 4], [v3(-6, 30, -120), 5], [v3(20, 20, 60), 6]];
  HERO.drones = places.map(([p, s]) => { const m = new THREE.Mesh(dgeo, shipMat); m.position.copy(p); ship.add(m); return { mesh: m, base: p, seed: s }; });
}

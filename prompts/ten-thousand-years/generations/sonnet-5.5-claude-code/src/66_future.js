// ------------------------------------------------------------------ 40-48 s : the living city and the space elevator
const ARCOLOGIES = [
  { x: -64, z: -314, R: 17, H: 70, lobes: 3, tw: 1.9, ph: 0.3, t0: 40.15 },
  { x: 24, z: -290, R: 14.5, H: 64, lobes: 4, tw: -1.5, ph: 2.1, t0: 40.35 },
  { x: -120, z: -270, R: 15, H: 56, lobes: 3, tw: -2.2, ph: 4.0, t0: 40.55 },
  { x: -98, z: -344, R: 16, H: 68, lobes: 5, tw: 1.2, ph: 1.2, t0: 40.8 },
  { x: 56, z: -352, R: 13, H: 58, lobes: 3, tw: 2.4, ph: 5.1, t0: 41.0 },
  { x: -170, z: -222, R: 11, H: 40, lobes: 4, tw: 1.7, ph: 0.9, t0: 40.7 },
  { x: 130, z: -150, R: 11.5, H: 40, lobes: 3, tw: -1.8, ph: 3.3, t0: 40.9 },
  { x: 62, z: -230, R: 9, H: 34, lobes: 3, tw: 2.6, ph: 2.6, t0: 41.2 },
];

function arcRadius(a, k, th) {
  const prof = 1.0 - 0.56 * Math.pow(k, 1.9) + 0.14 * Math.sin(k * Math.PI * 2.6 + a.ph) * (1 - k * 0.45) + 0.38 * Math.pow(1 - k, 7);
  const lobe = 1 + 0.17 * Math.cos(a.lobes * (th + a.tw * k));
  return a.R * 0.86 * prof * lobe;
}
function arcology(a, idx) {
  const rng = makeRng(4000 + idx * 17);
  const y = footing(a.x, a.z, a.R * 2, a.R * 2, 0);
  const H = a.H, ny = Math.round(H / 1.8), nt = 36;
  const dur = 1.55 + H / 110;
  const sd = rng();
  const death = [52.5 + rng() * 1.5, 1.8, idx % 3 === 0 ? DIE.CRUMBLE : DIE.DISSOLVE, sd];
  const stage = [a.t0, a.t0 + dur, y, y + H + 9];
  const white = C(0xe9e4d8);
  const garden = (i, k) => {
    const th = i / nt * TAU;
    const f = ((th + a.tw * k) * a.lobes / TAU + 0.5) % 1;
    return ((f + 1) % 1) < 0.30;
  };
  const P = (i, j, push = 0) => {
    const k = j / ny, th = (i % nt) / nt * TAU;
    const r = arcRadius(a, k, th) + push;
    return [a.x + Math.cos(th) * r, y + k * H, a.z - Math.sin(th) * r];
  };
  const nrm = (i, j) => {
    const p0 = P((i + nt - 1) % nt, j), p1 = P((i + 1) % nt, j), q0 = P(i, Math.max(0, j - 1)), q1 = P(i, Math.min(ny, j + 1));
    return S.faceNormal([0, 0, 0], [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]]);
  };
  S.reset();
  S.set({ stage, death, pivot: [a.x, y, a.z] });
  const circ = TAU * a.R * 0.86;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nt; i++) {
      const k = j / ny;
      const g = garden(i, k + 0.5 / ny);
      const push = g ? 0.35 : 0;
      S.set({ mat: g ? MAT.GARDEN : MAT.ARCO, color: g ? [0.1, 0.2, 0.05] : white });
      const A = P(i, j, push), B = P(i + 1, j, push), Cc = P(i + 1, j + 1, push), D = P(i, j + 1, push);
      const na = nrm(i, j), nb = nrm(i + 1, j), nc = nrm(i + 1, j + 1), nd = nrm(i, j + 1);
      const u0 = i / nt * circ, u1 = (i + 1) / nt * circ, v0 = j / ny * H, v1 = (j + 1) / ny * H;
      S.vert(A, na, u0, v0); S.vert(B, nb, u1, v0); S.vert(Cc, nc, u1, v1);
      S.vert(A, na, u0, v0); S.vert(Cc, nc, u1, v1); S.vert(D, nd, u0, v1);
    }
  }
  // sky terraces
  for (let h = 9 + rng() * 4; h < H - 8; h += 11.5 + rng() * 3) {
    const k = h / H, yy = y + h;
    for (let i = 0; i < nt; i++) {
      const th0 = i / nt * TAU, th1 = (i + 1) / nt * TAU;
      const wide = (t) => 1.2 + 2.2 * Math.max(0, Math.sin(t * a.lobes + a.tw * k * 3 + a.ph + h));
      const at = (t, extra, dy) => { const r = arcRadius(a, k, t) + extra; return [a.x + Math.cos(t) * r, yy + dy, a.z - Math.sin(t) * r]; };
      S.set({ mat: MAT.GARDEN, color: [0.12, 0.2, 0.05] });
      S.quad(at(th0, -0.2, 0.45), at(th0, wide(th0), 0.45), at(th1, wide(th1), 0.45), at(th1, -0.2, 0.45));
      S.set({ mat: MAT.PLASTER, color: white });
      S.quad(at(th0, wide(th0), -0.35), at(th1, wide(th1), -0.35), at(th1, wide(th1), 0.5), at(th0, wide(th0), 0.5));
      S.quad(at(th0, -0.2, -0.35), at(th1, -0.2, -0.35), at(th1, wide(th1), -0.35), at(th0, wide(th0), -0.35));
      if (i % 2 === 0 && wide(th0) > 1.8) {
        S.set({ mat: MAT.GARDEN, color: [0.12, 0.2, 0.05] });
        const p = at(th0, wide(th0) - 1.0, 0.4);
        S.cone(p[0], p[1], p[2], 0.9 + rng() * 0.5, 1.8 + rng() * 1.6, 5, { vBase: y });
      }
      if (i % 3 === 0 && wide(th0) > 2.3) {
        // trailing vines
        S.set({ mat: MAT.GARDEN, color: [0.12, 0.2, 0.05] });
        const p = at(th0, wide(th0) + 0.05, -0.3), len = 1.5 + rng() * 3.5;
        S.beam([p[0], p[1] - len, p[2]], p, 0.55, 0.2);
      }
    }
  }
  // crown
  const rt = arcRadius(a, 1, 0);
  S.set({ mat: MAT.ENERGY, color: [0.10, 0.72, 0.95] });
  S.cylinder(a.x, y + H - 0.4, a.z, rt * 1.22, rt * 1.22, 0.7, 24, { vBase: y, cap: true });
  const dome = [];
  for (let i = 0; i <= 5; i++) { const t = i / 5 * Math.PI / 2; dome.push({ y: y + H + 0.3 + Math.sin(t) * rt * 0.8, pts: ngon(a.x, a.z, 20, rt * Math.max(0.04, Math.cos(t))) }); }
  S.set({ mat: MAT.GLASS, color: C(TINT.teal) });
  S.loft(dome, { smooth: true, vBase: y });
  S.set({ mat: MAT.STEEL, color: C(0xe8e4dc) });
  S.beam([a.x, y + H + rt * 0.7, a.z], [a.x, y + H + rt * 0.7 + 7.5, a.z], 0.45);
  S.set({ mat: MAT.LAMP, color: [0.45, 0.95, 1.0] });
  S.box(a.x, y + H + rt * 0.7 + 7.4, a.z, 0.7, 0.7, 0.7);
  // buttress roots and entrance glow
  for (let i = 0; i < a.lobes; i++) {
    const th = i / a.lobes * TAU;
    const r0 = arcRadius(a, 0, th), r1 = arcRadius(a, 0.2, th - a.tw * 0.2);
    S.set({ mat: MAT.PLASTER, color: white });
    S.beam([a.x + Math.cos(th) * (r0 + 3), y - 1, a.z - Math.sin(th) * (r0 + 3)], [a.x + Math.cos(th) * (r1), y + H * 0.2, a.z - Math.sin(th) * r1], 1.5, 1.1);
    S.set({ mat: MAT.ENERGY, color: [0.12, 0.66, 0.9] });
    S.beam([a.x + Math.cos(th) * (r0 + 3.7), y - 0.4, a.z - Math.sin(th) * (r0 + 3.7)], [a.x + Math.cos(th) * (r1 + 0.8), y + H * 0.2 + 0.3, a.z - Math.sin(th) * (r1 + 0.8)], 0.3);
  }
  S.reset();
  occMark(a.x, a.z, a.R * 2.2, a.R * 2.2, 0, BIT.FUTURE);
}

function skyBridge(ai, bi, h, t0) {
  const a = ARCOLOGIES[ai], b = bi === 'elev' ? { x: ELEV.x, z: ELEV.z, H: 100, R: 3, lobes: 3, tw: 0, ph: 0 } : ARCOLOGIES[bi];
  const ya = footing(a.x, a.z, a.R * 2, a.R * 2, 0), yy = ya + h;
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
  const ra = arcRadius(a, h / a.H, 0) * 0.85, rb = bi === 'elev' ? 3.5 : arcRadius(b, h / b.H, 0) * 0.85;
  const n = 16;
  const pt = (u) => {
    const s = (ra + u * (L - ra - rb)) / L;
    return [a.x + dx * s - dz / L * Math.sin(Math.PI * u) * 4, yy + Math.sin(Math.PI * u) * 3.2, a.z + dz * s + dx / L * Math.sin(Math.PI * u) * 4];
  };
  const sd = fxRng();
  const ring = (u, r) => {
    const p = pt(u), q = pt(Math.min(1, u + 0.02)), o = pt(Math.max(0, u - 0.02));
    let tx = q[0] - o[0], tz = q[2] - o[2]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const out = [];
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; out.push([p[0] - tz * Math.cos(t) * r, p[1] + Math.sin(t) * r * 0.82, p[2] + tx * Math.cos(t) * r]); }
    return out;
  };
  for (let k = 0; k < n; k++) {
    const u0 = k / n, u1 = (k + 1) / n;
    const A = ring(u0, 1.45), B = ring(u1, 1.45);
    S.reset();
    S.set({ stage: [t0 + u0 * 1.0, t0 + u0 * 1.0 + 0.2, ya - 3, yy + 7], death: [50.4 + Math.sin(Math.PI * u0) * -0.5 + sd * 1.6, 1.4, DIE.SINK, fxRng()], mat: MAT.GLASS, color: C(TINT.teal) });
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      S.quad(A[i], B[i], B[j], A[j], [u0 * L, i * 1.1], [u1 * L, i * 1.1], [u1 * L, (i + 1) * 1.1], [u0 * L, (i + 1) * 1.1]);
    }
    const p = pt(u0), q = pt(u1);
    S.set({ mat: MAT.ENERGY, color: [0.15, 0.8, 1.0] });
    S.beam([p[0], p[1] - 1.45, p[2]], [q[0], q[1] - 1.45, q[2]], 0.42);
    S.set({ mat: MAT.PLASTER, color: C(0xe9e4d8) });
    S.beam([p[0], p[1] + 1.35, p[2]], [q[0], q[1] + 1.35, q[2]], 0.6, 0.3);
    if (k % 4 === 2) S.cylinder(p[0], p[1] - 0.3, p[2], 1.75, 1.75, 0.6, 10);
  }
  S.reset();
}

function dome(x, z, r, t0) {
  if (!onLand(x, z, r + 2)) return;
  const y = footing(x, z, r * 2, r * 2, 0);
  const sd = fxRng();
  const death = [52.6 + sd, 1.5, DIE.DISSOLVE, sd];
  S.reset();
  const rings = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6 * Math.PI / 2; rings.push({ y: y + Math.sin(t) * r * 0.8, pts: ngon(x, z, 18, r * Math.max(0.03, Math.cos(t))) }); }
  S.set({ mat: MAT.GLASS, color: C(TINT.teal), stage: [t0, t0 + 1.1, y, y + r], death });
  S.loft(rings, { vBase: y });
  S.set({ mat: MAT.PLASTER, color: C(0xeee8da) });
  for (let m = 0; m < 6; m++) {
    const a = m / 6 * TAU;
    for (let i = 0; i < 6; i++) {
      const t0a = i / 6 * Math.PI / 2, t1a = (i + 1) / 6 * Math.PI / 2;
      S.beam([x + Math.cos(a) * Math.cos(t0a) * (r + 0.15), y + Math.sin(t0a) * r * 0.8 + 0.1, z - Math.sin(a) * Math.cos(t0a) * (r + 0.15)],
        [x + Math.cos(a) * Math.cos(t1a) * (r + 0.15), y + Math.sin(t1a) * r * 0.8 + 0.1, z - Math.sin(a) * Math.cos(t1a) * (r + 0.15)], 0.35);
    }
  }
  S.set({ mat: MAT.ENERGY, color: [0.2, 0.8, 1.0] });
  S.cylinder(x, y, z, r * 1.06, r * 1.06, 0.5, 22);
  S.reset();
  occMark(x, z, r * 2.2, r * 2.2, 0, BIT.FUTURE);
}

function elevatorBase() {
  const { x, z } = ELEV;
  const y = footing(x, z, 30, 30, 0);
  ELEV.y = y;
  ELEV.anchor = y + 27;
  const white = C(0xf0ece2);
  const dth = (k) => [52.0 + k, 1.8, DIE.CRUMBLE, fxRng()];
  S.reset();
  S.set({ mat: MAT.ARCO, color: white, stage: [39.8, 40.7, y - 1, y + 4], death: [53.4, 1.6, DIE.SINK, 0.5] });
  S.cylinder(x, y - 1, z, 15, 13.5, 4, 28, { cap: true, vBase: y });
  S.set({ mat: MAT.ENERGY, color: [0.12, 0.75, 1.0], stage: [40.5, 40.9, y + 2.5, y + 4] });
  S.cylinder(x, y + 3.05, z, 11.4, 11.4, 0.35, 32);
  S.cylinder(x, y + 3.05, z, 6.2, 6.2, 0.35, 24);
  // three sweeping legs gathering into the collar
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU + 0.5;
    const leg = (u) => {
      const r = lerp(14.5, 1.9, Math.pow(u, 0.62));
      return [x + Math.cos(a) * r, y + 2 + u * 25.5, z - Math.sin(a) * r];
    };
    for (let k = 0; k < 10; k++) {
      const p = leg(k / 10), q = leg((k + 1) / 10);
      S.set({ mat: MAT.PLASTER, color: white, stage: [40.0 + k * 0.1, 40.15 + k * 0.1, y, y + 30], death: dth(i * 0.35 + (10 - k) * 0.02), pivot: [x, y, z] });
      S.beam(p, q, 2.1 - k * 0.1, 1.5 - k * 0.06);
      S.set({ mat: MAT.ENERGY, color: [0.12, 0.75, 1.0] });
      S.beam([p[0] + Math.cos(a) * 1.05, p[1], p[2] - Math.sin(a) * 1.05], [q[0] + Math.cos(a) * 0.95, q[1], q[2] - Math.sin(a) * 0.95], 0.28);
    }
  }
  S.set({ mat: MAT.ARCO, color: white, stage: [40.8, 41.3, y + 24, y + 32], death: dth(0.1), pivot: [x, y, z] });
  S.cylinder(x, y + 25, z, 3.4, 2.4, 3.2, 20, { cap: true, vBase: y });
  S.set({ mat: MAT.ENERGY, color: [0.25, 0.9, 1.1] });
  S.cylinder(x, y + 25.6, z, 3.55, 3.55, 0.45, 24);
  S.cylinder(x, y + 28.2, z, 1.3, 0.5, 2.2, 16);
  // two halo rings turning around the shaft
  for (const [h, r, spd] of [[13, 9.5, 1.7], [19.5, 6.6, -2.6]]) {
    S.set({ stage: [40.9, 41.4, y + h - 1, y + h + 1], death: [50.6, 1.5, DIE.CRUMBLE, fxRng()], anim: [1, spd, 0, 0], pivot: [x, y, z] });
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU, b = (i + 1) / 24 * TAU;
      S.set({ mat: i % 6 < 4 ? MAT.PLASTER : MAT.ENERGY, color: i % 6 < 4 ? white : [0.2, 0.85, 1.05] });
      S.beam([x + Math.cos(a) * r, y + h, z - Math.sin(a) * r], [x + Math.cos(b) * r, y + h, z - Math.sin(b) * r], 0.75, 0.5);
    }
  }
  S.reset();
  maskEllipse(mask1, 3, x, z, 22, 20, 0.0);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU;
    maskLine(mask1, 3, [[x + Math.cos(a) * 16, z + Math.sin(a) * 16], [x + Math.cos(a) * 46, z + Math.sin(a) * 40]], 0.9, 1, 0.45);
  }
  const ringPts = [];
  for (let i = 0; i <= 40; i++) ringPts.push([x + Math.cos(i / 40 * TAU) * 19, z + Math.sin(i / 40 * TAU) * 19]);
  maskLine(mask1, 3, ringPts, 1.0, 1, 0.5);
  occMark(x, z, 34, 34, 0, BIT.FUTURE);
}

function buildFuture() {
  const rng = makeRng(4848);
  elevatorBase();
  ARCOLOGIES.forEach(arcology);
  skyBridge(0, 1, 38, 42.2);
  skyBridge(2, 0, 30, 42.5);
  skyBridge(3, 0, 47, 42.8);
  skyBridge(1, 4, 33, 43.1);
  skyBridge(2, 5, 24, 43.0);
  skyBridge(1, 'elev', 21, 43.4);
  skyBridge(7, 1, 20, 43.2);
  dome(-48, -204, 9, 41.0);
  dome(40, -250, 7, 41.4);
  dome(-132, -214, 10, 41.2);
  dome(-22, -346, 12, 41.7);
  dome(92, -122, 8, 41.5);
  dome(-168, -274, 9, 41.9);
  // slender spindle towers filling the gaps
  const spots = [[-92, -252], [-36, -338], [44, -300], [-140, -322], [-10, -224], [-88, -204], [34, -332], [-176, -250], [76, -300], [26, -206], [-60, -226]];
  spots.forEach(([x, z], i) => {
    if (!onLand(x, z, 9, -1)) return;
    const y = footing(x, z, 8, 8, 0);
    const H = (i === 4 || i === 10) ? 15 : 18 + rng() * 24;
    const t0 = 40.3 + rng() * 1.4;
    const sd = rng();
    const stage = [t0, t0 + 1.2, y, y + H + 6];
    const death = [52.3 + rng() * 2.0, 1.4, DIE.DISSOLVE, sd];
    const rings = [];
    for (let k = 0; k <= 12; k++) {
      const u = k / 12;
      rings.push({ y: y + u * H, pts: ngon(x, z, 12, (2.6 + 1.9 * Math.sin(u * Math.PI * (1.2 + (i % 3) * 0.4) + i)) * (1 - u * 0.55) + 0.5, undefined, u * 1.4) });
    }
    S.reset();
    S.set({ mat: MAT.ARCO, color: C(0xe6e0d4), stage, death, pivot: [x, y, z] });
    S.loft(rings, { smooth: true, vBase: y });
    S.set({ mat: MAT.GARDEN, color: [0.1, 0.2, 0.05] });
    for (const u of [0.34, 0.68]) S.cylinder(x, y + u * H, z, 5.2 - u * 3, 4.0 - u * 2.4, 0.9, 12, { cap: true, vBase: y });
    S.set({ mat: MAT.ENERGY, color: [0.15, 0.75, 1.0] });
    S.cylinder(x, y + H, z, 0.6, 0.1, 5, 8, { vBase: y });
    S.reset();
  });
  // gardens return to the streets
  for (let i = 0, n = 0; i < 900 && n < 150; i++) {
    const x = -190 + rng() * 260, z = -180 - rng() * 190;
    if (!onLand(x, z, 8, -1) || occHit(x, z, 4, 4, 0, BIT.FUTURE)) continue;
    if (vnoise(x * 0.05, z * 0.05) < 0.46) continue;
    PARK_TREES.push({ x, z, s: rng.range(0.28, 0.5), born: 40.6 + rng() * 2.4, die: 52.8 + rng(), kind: rng() < 0.6 ? 1 : 2 });
    n++;
  }
  // aerial lanes
  const loop = (cx, cy, cz, rx, rz, tilt, phase, wob) => {
    const pts = [];
    for (let i = 0; i <= 72; i++) {
      const a = i / 72 * TAU + phase;
      pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * tilt + Math.sin(a * 3) * wob, cz + Math.sin(a) * rz]);
    }
    return pts;
  };
  const curve = (p0, p1, p2, p3) => {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, u = 1 - t;
      pts.push([0, 1, 2].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]));
    }
    return pts;
  };
  const cyan = [0.30, 2.2, 3.0], white = [2.4, 2.5, 2.7];
  const aerial = (pts, color, speed, spacing, dir, from, width = 0.55) => LANES.push({ pts, offset: 0, from, to: 48.1 + rng() * 0.9, color, speed, spacing, width, dir, aerial: true });
  aerial(loop(ELEV.x, 34, ELEV.z, 56, 30, 7, 0, 1.5), cyan, 46, 34, 1, 41.3, 0.5);
  aerial(loop(-62, 58, -300, 112, 52, -11, 1.0, 2.5), white, 58, 46, -1, 41.6, 0.5);
  aerial(curve([-250, 18, -150], [-120, 58, -210], [-50, 24, -190], [-20, 20, -170]), cyan, 70, 44, 1, 41.5, 0.55);
  aerial(curve([230, 24, -130], [90, 22, -160], [-40, 70, -330], [-270, 66, -380]), white, 64, 42, 1, 41.9, 0.5);
  aerial(curve([60, 14, -150], [100, 40, -230], [120, 62, -320], [240, 80, -440]), cyan, 55, 40, -1, 42.4, 0.45);
}

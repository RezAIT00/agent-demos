// ------------------------------------------------------------------ 24-32 s : mills, chimneys, iron and steam
const RAIL = (() => {
  // far-bank line, iron crossing, then away along the near bank
  let k = 0;
  for (let i = 0; i < RIVER.length; i++) if (Math.abs(RIVER[i].x - 68) < Math.abs(RIVER[k].x - 68)) k = i;
  const p = RIVER[k];
  const nx = -p.tz, nz = p.tx; // toward the near bank
  const far = [p.x - nx * (p.hw + 6), p.z - nz * (p.hw + 6)];
  const near = [p.x + nx * (p.hw + 6), p.z + nz * (p.hw + 6)];
  const pts = [[-420, -250], [-250, -222], [-170, -197], [-110, -186], [-40, -183], [6, -185], [far[0] - 14, far[1] - 4], far, near, [near[0] + 26, near[1] + 13], [190, -132], [320, -124], [480, -120]];
  return { pts, far, near, y: 6.2, iFar: 7, k };
})();

// brick terrace, warehouse and coal yard on the near bank, where the medieval farms stood
function nearBankWorks() {
  const rng = makeRng(2929);
  const end = () => [31.9 + rng() * 0.9, 0.9, DIE.SINK, rng()];
  const house = (x, z, ang, w, d, h, rise, t0, brickCol, roofCol) => {
    const y = footing(x, z, w, d, ang), death = end();
    const stage = [t0, t0 + 0.8, y, y + h + rise + 2.2];
    S.reset().frame(x, y, z, ang);
    S.set({ mat: MAT.BRICK, color: jitterC(C(brickCol), rng, 0.08), stage, death });
    S.box(0, -0.8, 0, w, h + 0.8, d, { top: false, vBase: y });
    S.set({ mat: MAT.SLATE, color: C(roofCol) });
    S.gable(0, h, 0, w, d, rise, { overhang: 0.35, gableMat: MAT.BRICKPLAIN, gableColor: C(brickCol), vBase: y });
    S.set({ mat: MAT.STONE, color: C(0xc9b995) });
    S.beam([-w / 2 - 0.35, h + rise + 0.04, 0], [w / 2 + 0.35, h + rise + 0.04, 0], 0.26);
    S.beam([-w / 2, h - 0.12, d / 2 + 0.06], [w / 2, h - 0.12, d / 2 + 0.06], 0.24);
    const c = Math.cos(ang), s = Math.sin(ang);
    for (const u of [-w * 0.36, w * 0.36]) {
      S.set({ mat: MAT.BRICKPLAIN, color: C(0x7a3a2c) });
      S.box(u, h + rise * 0.35, -0.35, 0.8, rise * 0.65 + 1.0, 0.6);
      for (const dx of [-0.2, 0.2]) { S.set({ mat: MAT.PLAIN, color: C(0xb0603c) }); S.cylinder(u + dx, h + rise + 1.0, -0.35, 0.13, 0.11, 0.5, 6, { cap: true }); }
      plume(x + u * c - 0.35 * s, y + h + rise + 1.6, z - u * s - 0.35 * c, t0 + 0.8, death[0], 4, { life: 2.2, wind: 5.5, rise: 2.2, s0: 0.4, s1: 2.5, color: [0.30, 0.27, 0.26], alpha: 0.30 });
    }
    S.set({ mat: MAT.TIMBER, color: C(0x33241a) });
    S.box(0, 0, d / 2 + 0.05, 1.0, 1.9, 0.08);
    S.reset();
    occMark(x, z, w, d, ang, BIT.INDUSTRIAL);
    scaffold(x, z, w, d, ang, y, y + h + 0.4, t0, t0 + 0.8, { thick: 0.18 });
  };
  house(8.5, -92.6, 0.06, 6.4, 5.4, 5.2, 2.6, 24.9, 0xa4483a, 0x46505c);
  house(15.0, -92.1, 0.06, 6.4, 5.4, 5.8, 2.6, 25.1, 0x8e3c30, 0x515a66);
  house(21.5, -91.6, 0.06, 6.4, 5.4, 5.0, 2.6, 25.3, 0xa4563c, 0x46505c);
  house(37.5, -92.6, 0.18, 12.5, 7.0, 7.4, 2.8, 25.4, 0x9a4132, 0x3d4650);
  house(55.0, -98.0, 0.38, 8.0, 6.0, 4.6, 2.6, 25.8, 0xa85038, 0x515a66);
  // yard walls, coal heaps and stacked casks between them
  const yard = (x, z, ang) => {
    const y = footing(x, z, 7, 5, ang), death = end();
    S.reset().frame(x, y, z, ang);
    S.set({ mat: MAT.BRICKPLAIN, color: C(0x84402f), stage: [25.4, 25.9, y - 0.5, y + 1.6], death });
    S.box(0, -0.5, -2.6, 7.0, 1.8, 0.35);
    S.box(-3.5, -0.5, 0, 0.35, 1.8, 5.2);
    S.set({ mat: MAT.PLAIN, color: C(0x17151a), stage: [25.8, 26.4, y, y + 2], death });
    S.cone(1.2, 0, 0.4, 1.7, 1.5, 9);
    S.cone(2.6, 0, -0.9, 1.2, 1.0, 8);
    for (let k = 0; k < 5; k++) {
      S.set({ mat: MAT.TIMBER, color: jitterC(C(0x6d4a2a), rng, 0.2) });
      S.cylinder(-2.4 + (k % 3) * 0.75, Math.floor(k / 3) * 0.85, -1.4 + Math.floor(k / 3) * 0.1, 0.34, 0.34, 0.85, 8, { cap: true });
    }
    S.reset();
  };
  yard(28.5, -92.0, 0.1);
  yard(47.0, -95.0, 0.28);
}

function sawtoothMill(x, z, ang, w, d, t0, death, rng) {
  const y = footing(x, z, w, d, ang);
  const h = rng.range(8, 10.5), teeth = Math.max(3, Math.round(w / 6.5)), rise = 3.2;
  const dur = 1.1 + rng() * 0.5;
  const brick = jitterC(C(rng.pick([0x9b4130, 0xa94b34, 0x86392b, 0xb0603c])), rng, 0.08);
  const sd = rng();
  const dth = [death[0], death[1], death[2], sd];
  S.reset().frame(x, y, z, ang);
  S.set({ mat: MAT.BRICK, color: brick, stage: [t0, t0 + dur, y, y + h + rise + 0.5], death: dth });
  S.box(0, -1, 0, w, h + 1, d, { top: false, vBase: y });
  S.set({ mat: MAT.STONE, color: C(0xc9b995) });
  S.box(0, h - 0.4, 0, w + 0.5, 0.5, d + 0.5, { top: false, vBase: y });
  const tw = w / teeth;
  for (let i = 0; i < teeth; i++) {
    const x0 = -w / 2 + i * tw, x1 = x0 + tw;
    S.set({ mat: MAT.SLATE, color: C(0x515a66), stage: [t0 + dur * 0.7, t0 + dur + 0.2, y + h - 1, y + h + rise + 0.3] });
    S.quad([x0, h, d / 2], [x1, h + rise, d / 2], [x1, h + rise, -d / 2], [x0, h, -d / 2]);
    S.set({ mat: MAT.SKYLIGHT, color: [0.1, 0.1, 0.1] });
    S.quad([x1, h, d / 2], [x1, h, -d / 2], [x1, h + rise, -d / 2], [x1, h + rise, d / 2]);
    S.set({ mat: MAT.BRICKPLAIN, color: brick });
    S.tri([x0, h, d / 2], [x1, h, d / 2], [x1, h + rise, d / 2]);
    S.tri([x1, h, -d / 2], [x0, h, -d / 2], [x1, h + rise, -d / 2]);
  }
  S.reset();
  scaffold(x, z, w, d, ang, y, y + h, t0, t0 + dur, { thick: 0.24, bay: 4.2 });
  if (rng() < 0.7) plume(x, y + h + rise, z, t0 + dur, Math.min(31.6, death[0]), 5, { life: 2.6, wind: 7, rise: 3, s0: 1.2, s1: 6, color: [0.52, 0.50, 0.50], alpha: 0.34, kind: 1 });
}
function chimney(x, z, h, t0, death, rng) {
  const y = footing(x, z, 6, 6, 0);
  const r0 = 1.8 + h * 0.016, r1 = r0 * 0.58;
  const dur = 1.4 + rng() * 0.4;
  const sd = rng();
  const dth = [death[0], death[1], death[2], sd];
  const brick = jitterC(C(rng.pick([0x9b4a34, 0x8a3d2c, 0xa65a3a])), rng, 0.06);
  S.reset();
  S.set({ mat: MAT.BRICKPLAIN, color: brick, stage: [t0, t0 + dur, y, y + h + 1.6], death: dth, pivot: [x, y, z] });
  S.box(x, y - 1, z, r0 * 2.5, 6, r0 * 2.5, { vBase: y });
  S.cylinder(x, y + 5, z, r0, r1, h - 5, 12, { vBase: y });
  S.set({ mat: MAT.STONE, color: C(0xd0bd98) });
  S.cylinder(x, y + h * 0.78, z, lerp(r0, r1, 0.76) + 0.22, lerp(r0, r1, 0.78) + 0.22, 0.7, 12, { vBase: y });
  S.set({ mat: MAT.PLAIN, color: C(0x241a16) });
  S.cylinder(x, y + h - 1.4, z, r1 + 0.35, r1 + 0.45, 1.8, 12, { vBase: y });
  S.reset();
  scaffold(x, z, r0 * 2.2, r0 * 2.2, 0, y, y + h * 0.92, t0, t0 + dur, { thick: 0.28, back: true, bay: 4 });
  const stop = Math.min(31.7, death[0]);
  plume(x, y + h + 0.6, z, t0 + dur - 0.15, stop, 24, { life: 4.6, wind: 14.5, rise: 2.4, s0: r1 * 1.8, s1: 13 + rng() * 5, color: [0.085, 0.068, 0.062], alpha: 0.46, kind: 0 });
}
function terrace(x, z, ang, len, t0, death, rng) {
  const d = 6.6;
  const y = footing(x, z, len, d, ang);
  const h = rng() < 0.4 ? 8.6 : 6.4;
  const dur = 0.8 + rng() * 0.6;
  const sd = rng();
  const dth = [death[0], death[1], death[2], sd];
  const brick = jitterC(C(rng.pick([0x94463a, 0xa65338, 0x7e3b30, 0xb2714a, 0x8c5446])), rng, 0.1);
  S.reset().frame(x, y, z, ang);
  S.set({ mat: MAT.BRICK, color: brick, stage: [t0, t0 + dur, y, y + h + 5], death: dth });
  S.box(0, -0.8, 0, len, h + 0.8, d, { top: false, vBase: y });
  S.set({ mat: MAT.SLATE, color: jitterC(C(0x4b525c), rng, 0.15) });
  S.gable(0, h, 0, len, d, 2.6, { overhang: 0.3, gableMat: MAT.BRICKPLAIN, gableColor: brick, vBase: y });
  for (let u = -len / 2 + 1.2; u < len / 2 - 0.5; u += 3.6) {
    S.set({ mat: MAT.BRICKPLAIN, color: brick });
    S.box(u, h + 1.4, 0, 0.8, 2.2, 1.1, { vBase: y });
    S.set({ mat: MAT.PLAIN, color: C(0xb45a30) });
    S.box(u - 0.2, h + 3.6, 0, 0.26, 0.5, 0.26);
    S.box(u + 0.2, h + 3.6, 0, 0.26, 0.5, 0.26);
    if (rng() < 0.06) {
      const p = S.P([u, h + 4.2, 0]);
      plume(p[0], p[1], p[2], t0 + dur, Math.min(31.6, death[0]), 3.5, { life: 2.2, wind: 6.5, rise: 2.2, s0: 0.6, s1: 3.4, color: [0.24, 0.20, 0.18], alpha: 0.34 });
    }
  }
  S.reset();
}
function gasometer(x, z, r, h, t0) {
  const y = footing(x, z, r * 2, r * 2, 0);
  const death = [32.1 + fxRng() * 0.7, 1.0, DIE.SINK, fxRng()];
  S.reset();
  S.set({ mat: MAT.IRON, color: C(0x5a4236), stage: [t0, t0 + 1.3, y, y + h + 1], death });
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, b = (i + 1) / n * TAU;
    const pa = [x + Math.cos(a) * r, z - Math.sin(a) * r], pb = [x + Math.cos(b) * r, z - Math.sin(b) * r];
    S.beam([pa[0], y, pa[1]], [pa[0], y + h, pa[1]], 0.5);
    for (const k of [0.34, 0.67, 1.0]) S.beam([pa[0], y + h * k, pa[1]], [pb[0], y + h * k, pb[1]], 0.34);
    S.beam([pa[0], y + h * 0.34, pa[1]], [pb[0], y + h * 0.67, pb[1]], 0.18);
    S.beam([pa[0], y + h * 0.67, pa[1]], [pb[0], y + h * 1.0, pb[1]], 0.18);
  }
  S.set({ mat: MAT.IRON, color: C(0x6d6a62) });
  S.cylinder(x, y, z, r - 0.8, r - 0.8, h * 0.58, 20, { cap: true });
  S.cone(x, y + h * 0.58, z, r - 0.8, 1.8, 20);
  S.reset();
}

function buildRail() {
  const rng = makeRng(2400);
  const R = RAIL;
  maskLine(mask3, 1, R.pts.slice(0, 8), 5.5, 1, 0.8);
  maskLine(mask3, 1, R.pts.slice(8), 5.5, 1, 0.8);
  occLine(R.pts, 8, BIT.INDUSTRIAL | BIT.MODERN | BIT.FUTURE | BIT.MEDIEVAL * 0);
  const res = polyResample(R.pts, 4.0);
  const L = polyLength(R.pts);
  const farS = polyLength(R.pts.slice(0, R.iFar + 1)), nearS = polyLength(R.pts.slice(0, R.iFar + 2));
  const death = (k) => [39.9 + k * 0.5, 0.9, DIE.SINK, rng()];
  for (let i = 0; i < res.length - 1; i++) {
    const p = res[i], q = res[i + 1];
    const s = i / (res.length - 1) * L;
    const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
    if (mx < -330 || mx > 360) continue;
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    const ang = Math.atan2(-(q.z - p.z), q.x - p.x);
    const over = s > farS - 2 && s < nearS + 2;
    const t0 = 23.9 + clamp((mx + 300) / 520) * 1.1;
    const gy = terrainHeight(mx, mz);
    S.reset().frame(mx, 0, mz, ang);
    S.uOff = s;
    if (!over) {
      // embankment arches or earth bank
      if (R.y - gy > 0.6) {
        S.set({ mat: MAT.BRICKPLAIN, color: C(0x7e4a38), stage: [t0, t0 + 0.6, gy - 1, R.y], death: death(rng()) });
        S.box(0, gy - 1, 0, len + 0.1, R.y - 0.45 - gy + 1, 3.6, { vBase: gy });
      }
    }
    S.set({ mat: MAT.PLAIN, color: C(0x2c2420), stage: [t0 + 0.4, t0 + 0.8, over ? -3.5 : gy - 1, R.y + 0.3], death: over ? [39.82 + rng() * 0.16, 0.5, DIE.DISSOLVE, rng()] : death(rng()) });
    S.box(0, R.y - 0.45, 0, len + 0.1, 0.45, 4.2, { bottom: true });
    S.set({ mat: MAT.STEEL, color: C(0x6b6560) });
    S.box(0, R.y, 0.75, len + 0.1, 0.16, 0.16);
    S.box(0, R.y, -0.75, len + 0.1, 0.16, 0.16);
    S.reset(); S.uOff = 0;
  }
  // the iron truss bridge
  const [fx, fz] = R.far, [nx, nz] = R.near;
  const bl = Math.hypot(nx - fx, nz - fz), ang = Math.atan2(-(nz - fz), nx - fx);
  S.reset().frame(fx, 0, fz, ang);
  const iron = C(0x8c3b24);
  for (let i = 0; i <= 3; i++) {
    const u = i / 3 * bl;
    S.set({ mat: MAT.STONE, color: C(0xb6a58a), stage: [23.95 + i * 0.08, 24.55 + i * 0.08, -3.5, R.y], death: death(i * 0.2) });
    S.box(u, -3.5, 0, 2.6, 3.5 + R.y - 0.6, 6.0, { vBase: 0 });
  }
  const panels = 15, pl = bl / panels, th = 6.4, W = 2.5;
  for (let i = 0; i < panels; i++) {
    const u0 = i * pl, u1 = u0 + pl;
    const t0 = 24.45 + i * 0.055;
    const spanPos = (i % 5) / 5;
    const topA = R.y + th * (0.62 + 0.38 * Math.sin(Math.PI * spanPos)), topB = R.y + th * (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, spanPos + 0.2)));
    S.set({ mat: MAT.IRON, color: iron, stage: [t0, t0 + 0.3, -3.5, R.y + th + 0.5], death: death(i * 0.04) });
    for (const z of [W, -W]) {
      S.beam([u0, R.y - 0.9, z], [u1, R.y - 0.9, z], 0.5, 0.7);
      S.beam([u0, topA, z], [u1, topB, z], 0.55);
      S.beam([u0, R.y - 0.9, z], [u0, topA, z], 0.38);
      S.beam([u1, R.y - 0.9, z], [u1, topB, z], 0.38);
      S.beam([u0, R.y - 0.9, z], [u1, topB, z], 0.28);
      S.beam([u0, topA, z], [u1, R.y - 0.9, z], 0.28);
    }
    S.beam([u0, topA, W], [u0, topA, -W], 0.24);
    S.beam([u0, topA, W], [u1, topB, -W], 0.18);
    S.box((u0 + u1) / 2, R.y - 1.0, 0, pl, 0.5, W * 2, { bottom: true });
  }
  S.reset();
}

function buildIndustrial() {
  const rng = makeRng(2432);
  buildRail();
  nearBankWorks();
  const end = (k = 0) => [32.0 + rng() * 1.5 + k, 0.9, DIE.SINK];
  // mills
  const mills = [
    [-128, -214, 0.14, 34, 17], [-110, -247, 0.12, 30, 16], [-142, -266, 0.08, 32, 18], [-92, -297, -0.05, 36, 18], [-46, -314, 0.0, 34, 16],
    [8, -299, -0.2, 32, 20], [37, -274, -0.42, 28, 16], [47, -224, -0.85, 26, 14], [-160, -204, 0.2, 28, 14], [-12, -340, 0.08, 40, 18],
    [-164, -310, 0.2, 34, 17], [56, -318, -0.3, 30, 16],
  ];
  mills.forEach(([x, z, a, w, d], i) => {
    occMark(x, z, w + 3, d + 3, a, BIT.INDUSTRIAL);
    sawtoothMill(x, z, a, w, d, 24.1 + (i * 0.37) % 2.6, end(), rng);
  });
  // right-bank works
  for (const [x, z, a, w, d] of [[98, -130, 0.5, 30, 15], [136, -170, 0.72, 28, 15], [64, -112, 0.2, 18, 10]]) {
    if (onLand(x, z, 9, 1)) {
      occMark(x, z, w + 2, d + 2, a, BIT.INDUSTRIAL);
      sawtoothMill(x, z, a, w, d, 24.6 + rng() * 1.8, [32.6 + rng(), 0.9, DIE.SINK], rng);
    }
  }
  // the chimneys
  [[-129, -233, 50], [-103, -266, 60], [-146, -286, 46], [-86, -314, 66], [-58, -334, 52], [20, -318, 64], [38, -252, 56], [57, -234, 44], [27, -296, 68], [-172, -230, 40], [-4, -356, 58], [70, -292, 42], [-122, -318, 52], [108, -142, 36], [140, -156, 44]].forEach(([x, z, h], i) => {
    if (!onLand(x, z, 5)) return;
    occMark(x, z, 9, 9, 0, BIT.INDUSTRIAL);
    chimney(x, z, h, 24.15 + (i * 0.53) % 2.5, [31.9 + rng() * 1.4, 1.3, DIE.SINK], rng);
  });
  gasometer(-196, -246, 13, 24, 24.6);
  gasometer(84, -334, 14, 26, 25.2);
  gasometer(160, -138, 10, 19, 25.6);
  occMark(-196, -246, 30, 30, 0, BIT.INDUSTRIAL);
  occMark(84, -334, 32, 32, 0, BIT.INDUSTRIAL);

  // station with an iron-and-glass train shed
  {
    const x = -96, z = -197, y = footing(x, z, 34, 10, 0.06);
    const death = [39.7, 0.9, DIE.SINK, 0.41];
    S.reset().frame(x, y, z, 0.06);
    S.set({ mat: MAT.BRICK, color: C(0xb5623c), stage: [24.8, 26.0, y, y + 17], death });
    S.box(0, 0, 0, 34, 8, 10, { top: false });
    S.box(-14, 0, 1, 6, 15, 7, { top: false });
    S.set({ mat: MAT.SLATE, color: C(0x3f4a58) });
    S.cone(-14, 15, 1, 5.2, 5.5, 4, { rot: Math.PI / 4, flat: true });
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI, b = (i + 1) / n * Math.PI;
      S.set({ mat: MAT.GLASS, color: C(0x7a8a8c) });
      S.quad([-11, 8 + Math.sin(a) * 4.5, Math.cos(a) * 5], [17, 8 + Math.sin(a) * 4.5, Math.cos(a) * 5], [17, 8 + Math.sin(b) * 4.5, Math.cos(b) * 5], [-11, 8 + Math.sin(b) * 4.5, Math.cos(b) * 5]);
    }
    S.set({ mat: MAT.LAMP, color: [1.0, 0.8, 0.45] });
    S.box(-14, 11.5, 4.6, 1.8, 1.8, 0.2);
    S.reset();
    occMark(x, z, 38, 14, 0.06, BIT.INDUSTRIAL);
  }

  // streets and brick terraces
  const streets = [
    [[-190, -228], [-140, -231], [-96, -234], [-70, -230], [-44, -216]],
    [[-180, -250], [-130, -258], [-92, -262], [-66, -268], [-24, -279], [10, -274], [44, -256]],
    [[-160, -290], [-116, -284], [-70, -292], [-30, -296], [20, -284], [52, -290]],
    [[-140, -336], [-80, -350], [-30, -332], [26, -344], [70, -352]],
    [[16, -166], [8, -186], [-2, -200], [-8, -222], [10, -244], [18, -264]],
    [[-70, -184], [-72, -230], [-74, -268], [-82, -294], [-88, -348]],
    [[-122, -190], [-126, -231], [-124, -258], [-118, -284], [-114, -318]],
  ];
  for (const p of streets) { maskLine(mask1, 1, p, 4.6, 1, 0.7); occLine(p, 5, BIT.INDUSTRIAL); }
  maskEllipse(mask3, 3, -80, -270, 125, 90, 1, 0.3);
  maskEllipse(mask2, 1, -45, -262, 160, 110, 0.75, 0.12);
  occMark(CATH.x, CATH.z, 62, 40, CATH.ang, BIT.INDUSTRIAL);
  occMark(MARKET.x, MARKET.z, MARKET.w, MARKET.d, MARKET.ang, BIT.INDUSTRIAL);

  let placed = 0;
  const place = (x, z, ang, len) => {
    if (occHit(x, z, len + 1.2, 8.2, ang, BIT.INDUSTRIAL) || !onLand(x, z, len * 0.4 + 5, -1) || OLD_CORE(x, z)) return false;
    if (Math.hypot((x + 40) / 165, (z + 262) / 112) > 1) return false;
    occMark(x, z, len + 0.8, 8, ang, BIT.INDUSTRIAL);
    const t0 = 24.2 + clamp((-z - 170) / 190) * 2.4 + rng() * 0.9;
    terrace(x, z, ang, len, t0, [31.9 + rng() * 1.9, 0.8, DIE.CRUMBLE], rng);
    return true;
  };
  for (const st of streets) {
    const L = polyLength(st);
    for (const side of [-1, 1]) {
      let s = 2;
      while (s < L - 4) {
        const len = rng.range(10, 22);
        const p = polyAt(st, s + len / 2);
        const x = p.x - p.tz * side * 6.2, z = p.z + p.tx * side * 6.2;
        if (place(x, z, Math.atan2(-p.tz, p.tx), len)) placed++;
        s += len + rng.range(0.6, 3);
      }
    }
  }
  for (let i = 0; i < 5000 && placed < 150; i++) {
    const x = -200 + rng() * 270, z = -178 - rng() * 192;
    if (place(x, z, rng.pick([0.08, 0.08, -0.15, 0.25, 1.62]), rng.range(9, 19))) placed++;
  }

  // gas lamps along the streets
  const lampStreets = [streets[0], streets[1], streets[4], [[-180, -190], [-120, -178], [-60, -172], [-10, -176], [14, -182]], [[BRIDGE.ax, BRIDGE.az], [-6, -106], [6, -100.5], [26, -99], [48, -103]]];
  for (const st of lampStreets) {
    for (const p of polyResample(st, 9)) {
      const x = p.x - p.tz * 2.9, z = p.z + p.tx * 2.9;
      if (!onLand(x, z, 2)) continue;
      if (z > -106 && x > -2 && x < 18) continue;   // this one would peep over the brow of the camera hill
      const y = terrainHeight(x, z);
      S.reset();
      const death = [39.8 + rng(), 0.4, DIE.SINK, rng()];
      const t0 = 25.0 + rng() * 1.6;
      S.set({ mat: MAT.IRON, color: C(0x2b2a2a), stage: [t0, t0 + 0.3, y, y + 4.6], death });
      S.beam([x, y, z], [x, y + 3.9, z], 0.2);
      S.set({ mat: MAT.LAMP, color: [1.0, 0.62, 0.22], death: [death[0], death[1], death[2], rng()] });
      S.box(x, y + 3.9, z, 0.5, 0.6, 0.5);
      S.reset();
    }
  }
  // steam cranes on the quay
  for (const x of [-132, -88, -54]) {
    const b = bankPoint(x, -1, 4);
    towerCrane(b.x, footing(b.x, b.z, 3, 3, 0), b.z, 8, 9, 25.0 + rng(), 32.2, { color: C(0x4b3a30) });
  }
  towerCrane(-64, footing(-64, -300, 4, 4, 0), -300, 30, 16, 24.0, 26.6, { color: C(0x6a4a34) });
  towerCrane(34, footing(34, -240, 4, 4, 0), -240, 26, 14, 24.4, 26.9, { color: C(0x6a4a34) });

  // carts give way to motor cars
  const roads = [streets[0], streets[1], streets[2], streets[4], [[-180, -190], [-120, -178], [-60, -172], [-10, -176], [14, -182]], [[BRIDGE.ax, BRIDGE.az], [BRIDGE.bx, BRIDGE.bz]]];
  roads.forEach((p, i) => {
    const bridge = i === 5;
    const o = bridge ? { y: (u) => 3.3 + 2.3 * Math.sin(Math.PI * clamp(u / BRIDGE.L)) } : {};
    const n = Math.max(3, Math.round(polyLength(p) / 22));
    WALKERS.push({ path: p, from: 24.3, to: 28.4, n, speed: [6, 9], kind: 1, ...o });
    WALKERS.push({ path: p, from: 27.8, to: 32.4, n: n + 2, speed: [17, 30], kind: 2, ...o });
    WALKERS.push({ path: p, from: 24.4, to: 32.0, n: n * 2, speed: [5, 11], kind: 0, width: 4.5, ...o });
  });
  for (let i = 0; i < 5; i++) {
    BOATS.push({ type: 'tug', from: 24.4 + i * 0.5, to: 31.8 + (i % 3) * 0.25, x0: -190 + i * 74 + rng() * 20, speed: (i % 2 ? 1 : -1) * rng.range(11, 17), lane: (i % 2 ? -0.35 : 0.35) });
  }
}

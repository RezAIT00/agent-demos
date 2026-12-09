// ---------- the fair at golden hour (metres; the child stands at the origin facing +z) ----------
function carouselHorse(coat, mane, cloth, cloth2) {
  const gb = new GB();
  const gold = lin(0xf0b83c);
  const prims = [
    ['e', [0, 0, 0], [0.33, 0.165, 0.14], 0, 0, 0], ['e', [0.21, 0.005, 0], [0.17, 0.19, 0.138], 0, 0, 0.09],
    ['e', [-0.23, 0.02, 0], [0.185, 0.188, 0.148], 0, 0, 0.09], ['c', [0.25, 0.06, 0], [0.43, 0.34, 0], 0.115, 0.062, 0.08],
    ['c', [0.43, 0.37, 0], [0.6, 0.25, 0], 0.072, 0.04, 0.04], ['e', [0.445, 0.35, 0], [0.085, 0.082, 0.062], 0, 0, 0.035],
  ];
  for (const s of [1, -1]) prims.push(['c', [0.43, 0.43, 0.035 * s], [0.405, 0.52, 0.058 * s], 0.025, 0.005, 0.014]);
  const legs = [
    [[0.27, -0.07, 0.085], [0.47, -0.17, 0.09], [0.4, -0.35, 0.09]], [[0.23, -0.08, -0.085], [0.34, -0.29, -0.09], [0.33, -0.48, -0.09]],
    [[-0.25, -0.05, 0.09], [-0.38, -0.27, 0.095], [-0.29, -0.47, 0.095]], [[-0.25, -0.05, -0.09], [-0.46, -0.23, -0.095], [-0.57, -0.4, -0.095]],
  ];
  for (const [a, b, c] of legs) {
    prims.push(['c', a, b, 0.072, 0.032, 0.05]);
    prims.push(['c', b, c, 0.031, 0.024, 0.012]);
    const d = [c[0] - b[0], c[1] - b[1], c[2] - b[2]], l = Math.hypot(...d);
    gb.tube([c, [c[0] + (d[0] / l) * 0.055, c[1] + (d[1] / l) * 0.055, c[2]]], (t) => mix(0.027, 0.04, t), 10, { color: gold, rough: 0.25, metal: 1 });
  }
  sdfMesh(gb, sdfPrims(prims), [-0.66, -0.53, -0.19], [0.68, 0.56, 0.19], 0.019, (p) => {
    const muzzle = smooth(0.53, 0.62, p[0]) * smooth(0.36, 0.26, p[1]);
    const dap = noise3(p[0] * 17, p[1] * 17, p[2] * 17);
    return { color: cmix(cmul(coat, 1 + dap * 0.22), lin(0x6a4038), muzzle), rough: 0.16 };
  });
  // eyes, mane, forelock, tail
  for (const s of [1, -1]) gb.sphere([0.5, 0.365, 0.058 * s], 0.014, { color: lin(0x0a0604), rough: 0.05 }, 10, 8);
  const rnd = rng(88);
  for (let i = 0; i < 90; i++) {
    const t = rnd();
    const b = [mix(0.2, 0.43, t) - 0.035, mix(0.17, 0.45, t), (rnd() - 0.5) * 0.045];
    const side = i % 3 === 0 ? -1 : 1;
    gb.tube([b, [b[0] - 0.07 - rnd() * 0.05, b[1] + 0.025 - rnd() * 0.05, b[2] + side * (0.04 + rnd() * 0.04)], [b[0] - 0.15 - rnd() * 0.09, b[1] - 0.07 - rnd() * 0.09, b[2] + side * (0.07 + rnd() * 0.04)]],
      (u) => 0.013 * (1 - u * 0.85), 5, { color: cjit(mane, rnd, 0.14), rough: 0.25 });
  }
  for (let i = 0; i < 70; i++) {
    const b = [-0.39, 0.09 + (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.06];
    gb.tube([b, [b[0] - 0.13, b[1] + 0.05 - rnd() * 0.07, b[2] * 2], [b[0] - 0.2 - rnd() * 0.1, b[1] - 0.17 - rnd() * 0.12, b[2] * 3.4], [b[0] - 0.19 - rnd() * 0.15, b[1] - 0.36 - rnd() * 0.1, b[2] * 3]],
      (u) => 0.016 * (1 - u * 0.9) + 0.002, 5, { color: cjit(mane, rnd, 0.14), rough: 0.25 });
  }
  // saddle cloth, saddle, straps with gold studs
  gb.surface((u, v) => {
    const a = mix(-1.9, 1.9, u), x = mix(-0.18, 0.12, v);
    return [x, Math.cos(a) * 0.182, Math.sin(a) * 0.156];
  }, 40, 12, (u, v) => ({ color: v < 0.1 || v > 0.9 || u < 0.07 || u > 0.93 ? gold : (Math.floor(u * 11 + Math.floor(v * 5)) % 2 ? cloth : cmul(cloth, 0.75)), rough: 0.3, metal: v < 0.1 || v > 0.9 ? 0.9 : 0 }), { flip: true });
  gb.ellipsoid([-0.03, 0.188, 0], [0.12, 0.038, 0.085], { color: cloth2, rough: 0.22 }, 20, 10);
  gb.ellipsoid([-0.12, 0.215, 0], [0.032, 0.042, 0.07], { color: gold, rough: 0.2, metal: 1 }, 14, 10);
  gb.ellipsoid([0.08, 0.212, 0], [0.024, 0.045, 0.03], { color: gold, rough: 0.2, metal: 1 }, 12, 10);
  const ring = (cx, cy, rx, ry, rz, n, tilt) => {
    const pts = [];
    for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; pts.push([cx + Math.cos(a) * rx + Math.sin(a) * tilt, cy + Math.cos(a) * ry, Math.sin(a) * rz]); }
    gb.tube(pts, 0.011, 6, { color: cloth2, rough: 0.2 }, { cap: false });
    for (let i = 0; i < n; i += 3) gb.sphere(pts[i], 0.015, { color: gold, rough: 0.18, metal: 1 }, 8, 6);
  };
  ring(0.38, 0.235, 0.095, 0.052, 0.09, 30, 0);
  ring(0.53, 0.305, 0.045, 0.062, 0.06, 24, 0);
  ring(0.28, 0.02, 0.07, 0.175, 0.15, 36, 0);
  return gb.build();
}

const BULB_WARM = [1.0, 0.62, 0.24];
function buildFair() {
  const rnd = rng(2027);
  const w = new World({
    name: 'fair', sunDir: [0.76, 0.3, 0.34], sunColor: [6.0, 3.75, 1.85], zen: [0.09, 0.24, 0.72], hor: [1.2, 0.74, 0.42], skyGnd: [0.4, 0.26, 0.15],
    glow: [0.55, 1.1, 30, 0.42], cloud: [0.5, 0.85, 0.006, 0.22], cloudLit: [2.0, 1.18, 0.62], cloudDark: [0.66, 0.4, 0.52],
    skyAmb: [0.36, 0.46, 0.82], gndAmb: [0.46, 0.28, 0.14], fogColor: [0.86, 0.6, 0.46], fogSun: [0.45, 0.24, 0.06], fog: [0.0075, 0.045, 6, 0.8], wind: [1, 0.3, 0.25, 2.2],
  });
  const bulbs = []; // {parent, p, c, r}
  const bulbGB = new Map();
  // glass bulbs: geometry plus a record for the lens-bokeh pass
  const bulbBuilder = (parent) => { if (!bulbGB.has(parent)) bulbGB.set(parent, new GB()); return bulbGB.get(parent); };
  const bulb = (parent, p, r = 0.03, col = BULB_WARM, k = 1) => {
    bulbBuilder(parent).sphere(p, r, { color: col, rough: 0.15, emit: 3.2 * k }, 8, 6);
    bulbs.push({ parent, p: new THREE.Vector3(...p), c: cmul(col, k), r });
  };
  const GOLD = { color: lin(0xf2b436), rough: 0.24, metal: 1 };
  const palette = [0xd7263d, 0xf4a024, 0x17a398, 0x2e6fd8, 0x8e3fb8, 0xf25c9a, 0xf2d024, 0x3aa655].map(lin);
  const cream = lin(0xf6e8c8), red = lin(0xc8202e);

  // ---- ground: meadow grass with trodden straw-coloured paths ----
  const pathMask = (x, z) => {
    const d = Math.hypot(x + 0.9, z - 9.0);
    let m = smooth(5.4, 4.2, d) + smooth(1.3, 0.4, Math.abs(x + 0.3 + Math.sin(z * 0.3) * 0.8)) * smooth(-9, -2, z) * smooth(8, 3, z);
    m += smooth(1.2, 0.3, Math.abs(z - 12.5 - Math.sin(x * 0.2) * 1.5)) * 0.8;
    return clamp(m + noise2(x * 0.9, z * 0.9) * 0.45 - 0.05);
  };
  w.add(terrain(-60, 60, -30, 90, 240, 240, (x, z) => fbm2(x * 0.08, z * 0.08) * 0.12 + smooth(30, 80, Math.hypot(x, z)) * fbm2(x * 0.03, z * 0.03) * 5, (x, z) => {
    const p = pathMask(x, z);
    const grass = cmix(lin(0x2c7426), lin(0x5f8a1e), clamp(noise2(x * 0.35, z * 0.35) + 0.5));
    return { color: cmix(grass, cmix(lin(0xb79e6e), lin(0x8d744e), clamp(noise2(x * 2.2, z * 2.2) + 0.5)), p), rough: 0.95, tex: 4 };
  }), { shadow: false });
  w.instances(grassTuftGeo(22, 0.085, 0.008, lin(0x4c9226), rng(5), 0.03), scatter(9000, rnd, () => {
    const x = (rnd() - 0.5) * 15, z = -6 + rnd() * 14;
    if (pathMask(x, z) > 0.25) return null;
    return { p: [x, 0, z], q: rnd() * TAU, s: 0.6 + rnd() * 0.9 };
  }), { shadow: false });
  // paper confetti
  const conf = new GB();
  for (let i = 0; i < 1500; i++) {
    const x = (rnd() - 0.5) * 12, z = -5 + rnd() * 14;
    conf.box([x, 0.035 + fbm2(x * 0.08, z * 0.08) * 0.12, z], [0.022, 0.002, 0.014], { color: rnd.pick(palette), rough: 0.5, trans: 0.4 }, [rnd() * 0.5, rnd() * TAU, rnd() * 0.5]);
  }
  w.add(conf.build(), { shadow: false });

  // ---- carousel ----
  const CC = [-0.9, 0, 9.0];
  const base = new THREE.Group(); base.position.set(...CC); w.scene.add(base);
  const spin = new THREE.Group(); base.add(spin);
  const deck = new GB();
  deck.lathe([[3.62, 0.0], [3.62, 0.1], [3.5, 0.14]], 96, { color: lin(0x5a1820), rough: 0.5, tex: 12 });
  deck.lathe([[3.5, 0.14], [3.5, 0.4], [3.58, 0.43], [3.58, 0.5], [3.45, 0.5]], 160, (u, i) => {
    if (i >= 1) return GOLD;
    const seg = Math.floor(u * 40), f = fract(u * 40);
    return f < 0.08 ? GOLD : { color: seg % 2 ? lin(0xb81e30) : lin(0x1c6a7a), rough: 0.3 };
  });
  deck.lathe([[3.45, 0.5], [0, 0.5]], 128, (u) => ({ color: cmul(lin(0xa8703a), Math.floor(u * 64) % 2 ? 1 : 0.8), rough: 0.35, tex: 12 }));
  // centre drum with mirrors and painted medallions
  deck.lathe([[1.15, 0.5], [1.2, 0.62], [1.0, 0.72], [0.98, 3.0], [1.18, 3.15], [1.15, 3.4]], 12 * 8, (u, i, r, y) => {
    const f = fract(u * 12);
    if (i !== 2) return GOLD;
    if (f < 0.1 || f > 0.9) return GOLD;
    return Math.floor(u * 12) % 2 ? { color: lin(0xcfd8e0), rough: 0.06, metal: 1 } : { color: lin(0xf0dcae), rough: 0.35 };
  });
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * TAU, ca = Math.cos(a), sa = -Math.sin(a);
    const c = [ca * 0.99, 1.95, sa * 0.99];
    deck.push(M4(c, [0, Math.atan2(ca, sa), 0]));
    deck.ellipsoid([0, 0, 0], [0.19, 0.36, 0.035], GOLD, 24, 16);
    deck.ellipsoid([0, 0, 0.025], [0.15, 0.3, 0.03], { color: palette[i % 8], rough: 0.18 }, 24, 16);
    deck.ellipsoid([0, 0.02, 0.05], [0.06, 0.1, 0.02], { color: cream, rough: 0.3 }, 14, 10);
    deck.pop();
    for (let k = 0; k < 7; k++) bulb(spin, [Math.cos((i / 12) * TAU) * 1.02, 0.95 + k * 0.32, -Math.sin((i / 12) * TAU) * 1.02], 0.028);
  }
  w.add(deck.build(), { parent: spin, cull: false });
  // canopy: striped tent roof, rounding board, scalloped fringe
  const top = new GB();
  const NS = 24;
  const roof = (u, v) => {
    const a = u * TAU, r = mix(3.95, 0.14, v) * (1 - 0.02 * Math.sin(fract(u * NS) * PI));
    const y = 3.62 + Math.pow(v, 1.45) * 1.75 - 0.07 * Math.sin(fract(u * NS) * PI) * (1 - v);
    return [Math.cos(a) * r, y, -Math.sin(a) * r];
  };
  top.surface(roof, NS * 10, 20, (u) => ({ color: Math.floor(u * NS) % 2 ? red : cream, rough: 0.55, tex: 12, trans: 0.2, emit: 0.015 }));
  for (let i = 0; i < NS; i++) {
    const pts = []; for (let k = 0; k <= 12; k++) { const p = roof(i / NS, k / 12); pts.push([p[0], p[1] + 0.015, p[2]]); }
    top.tube(pts, 0.028, 6, GOLD);
    for (let k = 1; k <= 4; k++) { const p = roof(i / NS, k / 6); bulb(spin, [p[0], p[1] + 0.07, p[2]], 0.03); }
  }
  top.lathe([[3.9, 3.2], [3.98, 3.24], [3.96, 3.62], [4.04, 3.66]], NS * 10, (u, i) => {
    if (i !== 1) return GOLD;
    const f = fract(u * NS);
    return f < 0.08 || f > 0.92 ? GOLD : { color: Math.floor(u * NS) % 2 ? lin(0x1a7080) : lin(0x8a2058), rough: 0.35 };
  });
  for (let i = 0; i < NS; i++) {
    const a = ((i + 0.5) / NS) * TAU;
    top.push(M4([Math.cos(a) * 3.99, 3.43, -Math.sin(a) * 3.99], [0, a + PI / 2, 0]));
    top.ellipsoid([0, 0, 0], [0.2, 0.15, 0.035], GOLD, 20, 12);
    top.ellipsoid([0, 0, 0.02], [0.145, 0.105, 0.03], { color: palette[(i * 3) % 8], rough: 0.2 }, 18, 10);
    top.pop();
  }
  // scallops hanging below the board
  for (let i = 0; i < NS * 2; i++) {
    const a0 = (i / (NS * 2)) * TAU, a1 = ((i + 1) / (NS * 2)) * TAU;
    top.surface((u, v) => {
      const a = mix(a0, a1, u), drop = Math.sin(u * PI) * 0.2 + 0.03;
      return [Math.cos(a) * 3.94, 3.2 - v * drop, -Math.sin(a) * 3.94];
    }, 10, 2, (u, v) => ({ color: v > 0.7 ? lin(0xf2b436) : i % 2 ? red : cream, rough: 0.6, trans: 0.5, wind: v * 0.1 }));
  }
  for (let i = 0; i < 96; i++) { const a = (i / 96) * TAU; bulb(spin, [Math.cos(a) * 4.05, 3.19, -Math.sin(a) * 4.05], 0.034); bulb(spin, [Math.cos(a + 0.03) * 4.08, 3.68, -Math.sin(a + 0.03) * 4.08], 0.034, i % 3 ? BULB_WARM : [1.0, 0.82, 0.55]); }
  top.cylinder([0, 5.3, 0], 0.06, 0.03, 0.7, 10, GOLD);
  top.sphere([0, 5.42, 0], 0.16, GOLD, 18, 12);
  top.sphere([0, 6.05, 0], 0.07, GOLD, 12, 8);
  top.surface((u, v) => [u * 0.75, 5.98 - v * 0.28 * (1 - u * 0.85), Math.sin(u * 7) * 0.05 * u], 16, 4, { color: red, rough: 0.6, trans: 0.5, wind: 0.1 });
  w.add(top.build(), { parent: spin, cull: false });
  // horses on brass poles
  const horseGeos = [
    carouselHorse(lin(0xf3eee4), lin(0xe8b23a), lin(0xc0203a), lin(0x1b6b78)),
    carouselHorse(lin(0x9a5a2a), lin(0xf4e8c8), lin(0x1f58b8), lin(0xc8202e)),
    carouselHorse(lin(0x1c1a1e), lin(0xd9d4cc), lin(0xe2a416), lin(0x8a2058)),
    carouselHorse(lin(0xe8c488), lin(0xfaf3e2), lin(0x138a6c), lin(0xb8302a)),
  ];
  const horses = [];
  const poles = new GB();
  const place = (R, n, off, scale) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + off;
      const x = Math.cos(a) * R, z = -Math.sin(a) * R;
      const m = w.add(horseGeos[(i + (R > 2.4 ? 0 : 2)) % 4], { parent: spin, cull: false });
      m.position.set(x, 1.35, z);
      m.rotation.y = a + PI / 2;
      m.scale.setScalar(scale);
      horses.push({ m, ph: a * 3 + R, y: 1.32 + (R > 2.4 ? 0 : 0.12) });
      // twisted brass pole through the saddle
      poles.cylinder([x, 0.5, z], 0.028, 0.028, 3.1, 10, GOLD, false);
      const tw = []; for (let k = 0; k <= 60; k++) { const y = 0.9 + (k / 60) * 2.4; tw.push([x + Math.cos(y * 22) * 0.03, y, z + Math.sin(y * 22) * 0.03]); }
      poles.tube(tw, 0.009, 5, { color: lin(0xfbe7a0), rough: 0.2, metal: 1 }, { cap: false });
    }
  };
  place(2.9, 12, 0.1, 1.08);
  place(1.9, 7, 0.4, 0.9);
  w.add(poles.build(), { parent: spin, cull: false });
  // riders
  for (let i = 0; i < horses.length; i += 3) {
    const g = personGeo({ top: rnd.pick(palette), legs: lin(0x2c3e66), hair: lin(rnd.pick([0x3b2416, 0x8a5a24, 0x1a1210, 0xc89040])), swing: 0 }).build();
    const m = w.add(g, { parent: horses[i].m, cull: false });
    m.scale.setScalar(0.5); m.position.set(-0.02, -0.26, 0); m.rotation.y = PI / 2;
  }

  // ---- striped tents ----
  const tent = (x, z, r, h, c1, c2, n = 20) => {
    const g = new GB();
    g.surface((u, v) => { const a = u * TAU, rr = r * (1 + 0.025 * Math.sin(u * n * TAU) * (1 - v)); return [x + Math.cos(a) * rr, v * h * 0.46, z - Math.sin(a) * rr]; }, n * 8, 4,
      (u, v) => ({ color: Math.floor(u * n) % 2 ? c1 : c2, rough: 0.8, tex: 12, trans: 0.2, emit: fract(u + 0.13) < 0.07 && v < 0.75 ? 0.0 : 0.012 }));
    g.surface((u, v) => { const a = u * TAU, rr = mix(r * 1.16, 0.06, Math.pow(v, 0.78)); return [x + Math.cos(a) * rr, h * 0.45 + Math.pow(v, 1.35) * h * 0.55, z - Math.sin(a) * rr]; }, n * 8, 14,
      (u) => ({ color: Math.floor(u * n) % 2 ? c1 : c2, rough: 0.75, tex: 12, trans: 0.25 }));
    for (let i = 0; i < n * 2; i++) {
      const a0 = (i / (n * 2)) * TAU, a1 = ((i + 1) / (n * 2)) * TAU;
      g.surface((u, v) => { const a = mix(a0, a1, u); return [x + Math.cos(a) * r * 1.165, h * 0.45 - v * (Math.sin(u * PI) * 0.16 + 0.1) * (r / 2), z - Math.sin(a) * r * 1.165]; }, 8, 2, { color: i % 2 ? c1 : c2, rough: 0.8, trans: 0.35 });
    }
    g.cylinder([x, h, z], 0.03, 0.02, 0.7, 6, GOLD);
    g.surface((u, v) => [x + u * 0.8, h + 0.68 - v * 0.3 * (1 - u * 0.9), z + Math.sin(u * 8) * 0.06 * u], 12, 3, { color: c1, rough: 0.6, trans: 0.5, wind: 0.12 });
    // open doorway glowing warm
    const d = Math.atan2(-(0 - z), 0 - x);
    for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; bulb(w.scene, [x + Math.cos(a) * r * 1.18, h * 0.46, z - Math.sin(a) * r * 1.18], 0.035, BULB_WARM, 0.8); }
    w.add(g.build());
  };
  tent(-7.6, 9.5, 2.0, 4.4, red, cream);
  tent(-11.5, 18, 3.0, 6.2, lin(0x1f5fc0), lin(0xf4c838), 24);
  tent(9.8, 15.5, 2.5, 5.2, lin(0x0f8f86), cream);
  tent(5.2, 24, 3.2, 6.6, lin(0x8e2f9e), lin(0xf6d8e8), 24);
  tent(-3.5, 27, 2.4, 5.0, lin(0xe0641c), cream);
  tent(14, 7.5, 2.2, 4.4, lin(0xd0307a), cream);
  tent(-14, 3, 2.3, 4.6, lin(0x2a8a48), cream);

  // ---- candy-floss stall ----
  const st = new GB();
  const SX = -2.75, SZ = 4.7;
  st.push(M4([SX, 0, SZ], [0, 0.55, 0]));
  st.box([0, 0.46, 0], [1.7, 0.92, 0.7], { color: lin(0x1a7a8c), rough: 0.4, tex: 12 });
  for (let i = 0; i < 8; i++) st.box([-0.745 + i * 0.213, 0.46, -0.356], [0.11, 0.8, 0.012], { color: i % 2 ? cream : lin(0xf25c9a), rough: 0.4 });
  st.box([0, 0.94, 0], [1.86, 0.06, 0.84], { color: lin(0x9a5a28), rough: 0.3, tex: 9 });
  for (const px of [-0.86, 0.86]) for (const pz of [-0.38, 0.38]) st.cylinder([px, 0.9, pz], 0.028, 0.028, 1.35, 8, GOLD);
  st.surface((u, v) => [mix(-1.08, 1.08, u), 2.45 - v * 0.34 + 0.06 * Math.sin(v * PI), mix(0.5, -0.72, v)], 90, 10, (u) => ({ color: Math.floor(u * 11) % 2 ? lin(0xf25c9a) : cream, rough: 0.7, tex: 12, trans: 0.5 }), { flip: true });
  for (let i = 0; i < 11; i++) st.surface((u, v) => [mix(-1.08 + i * 0.1964, -1.08 + (i + 1) * 0.1964, u), 2.11 - v * (Math.sin(u * PI) * 0.1 + 0.05), -0.72], 8, 2, { color: i % 2 ? lin(0xf25c9a) : cream, rough: 0.7, trans: 0.6, wind: 0.05 });
  // copper floss drum
  st.push(M4([-0.42, 0.97, 0]));
  st.lathe([[0.2, 0], [0.34, 0.06], [0.37, 0.18], [0.39, 0.19], [0.36, 0.2], [0.33, 0.1], [0.08, 0.06], [0.07, 0.2], [0, 0.2]], 40, { color: lin(0xd8885a), rough: 0.2, metal: 1 });
  st.pop();
  const puff = (c, r, col) => {
    const off = rnd() * 20;
    st.ellipsoid(c, [r, r * 1.2, r], { color: col, rough: 0.95, trans: 0.9, emit: 0.02 }, 30, 22, (x, y, z) => 1 + fbm3(x * 2.4 + off, y * 2.4, z * 2.4, 4) * 0.55 + noise3(x * 9 + off, y * 9, z * 9) * 0.14);
    st.tube([[c[0], c[1] - r * 0.7, c[2]], [c[0], c[1] - r * 2.3, c[2]]], 0.007, 5, { color: cream, rough: 0.6 });
  };
  for (let i = 0; i < 7; i++) puff([0.08 + (i % 4) * 0.22, 1.31 + (i > 3 ? 0.22 : 0) + rnd() * 0.04, (i > 3 ? 0.13 : -0.12)], 0.12, i % 3 === 1 ? lin(0x8fd8f2) : lin(0xf894c0));
  for (let i = 0; i < 24; i++) { const x = -0.96 + (i / 23) * 1.92; bulb(w.scene, new THREE.Vector3(x, 2.06 - Math.sin((i / 23) * PI) * 0.04, -0.74).applyMatrix4(M4([SX, 0, SZ], [0, 0.55, 0])).toArray(), 0.022); }
  st.pop();
  st.push(M4([SX + 0.15, 0, SZ + 0.55], [0, 0.55 + PI, 0]));
  personGeo({ gb: st, top: lin(0xf4f0e6), legs: lin(0x3a3a48), hat: lin(0xd0303a), armUp: 1 });
  st.pop();
  w.add(st.build());

  // ---- balloons ----
  const balloon = (g, p, col, anchor, s = 1) => {
    g.ellipsoid(p, [0.15 * s, 0.185 * s, 0.15 * s], { color: col, rough: 0.08, trans: 0.7, emit: 0.05 }, 28, 20, (x, y) => 1 - Math.max(0, -y - 0.55) * 0.22);
    g.ellipsoid([p[0], p[1] - 0.19 * s, p[2]], [0.022 * s, 0.02 * s, 0.022 * s], { color: col, rough: 0.3 }, 8, 6);
    if (anchor) g.tube([[p[0], p[1] - 0.2 * s, p[2]], [mix(p[0], anchor[0], 0.45) + 0.02, mix(p[1] - 0.2, anchor[1], 0.55), mix(p[2], anchor[2], 0.45)], anchor], 0.0022, 3, { color: cream, rough: 0.6 }, { cap: false });
  };
  const bunches = [];
  const bunch = (anchor, n, spread, lift, s = 1) => {
    const g = new GB();
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, r = Math.sqrt(i / n) * spread;
      balloon(g, [Math.cos(a) * r, lift + (rnd() - 0.5) * spread * 0.9 + (1 - r / spread) * spread * 0.5, Math.sin(a) * r * 0.7], palette[(i * 3 + 1) % 8], [0, 0, 0], s);
    }
    const m = w.add(g.build(), { pos: anchor, cull: false });
    bunches.push({ m, ph: rnd() * 6 });
  };
  bunch([-2.0, 1.05, 4.0], 16, 0.55, 1.75);
  bunch([3.65, 0.95, 4.6], 11, 0.45, 1.5, 0.95);
  bunch([-5.2, 1.1, 13], 18, 0.7, 2.1);
  bunch([7.5, 1.0, 11], 12, 0.55, 1.8);
  // the second bunch is tied to a painted post
  const post_ = new GB();
  post_.cylinder([3.65, 0, 4.6], 0.045, 0.035, 0.97, 12, { color: lin(0x8a2058), rough: 0.35 });
  post_.sphere([3.65, 0.98, 4.6], 0.065, GOLD, 16, 12);
  w.add(post_.build());
  const free = [];
  for (let i = 0; i < 14; i++) {
    const g = new GB();
    balloon(g, [0, 0, 0], palette[i % 8], null, 1);
    g.tube([[0, -0.2, 0], [0.02, -0.45, 0.01], [-0.01, -0.7, 0]], 0.002, 3, { color: cream, rough: 0.6 }, { cap: false });
    const m = w.add(g.build(), { cull: false, shadow: false });
    free.push({ m, x: (rnd() - 0.5) * 22, y: 3.5 + rnd() * 9, z: 8 + rnd() * 20, v: 0.16 + rnd() * 0.2, ph: rnd() * 6 });
  }

  // ---- bunting and festoon lights ----
  const bg = new GB();
  const catenary = (a, b, sag, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * 4 * t * (1 - t), mix(a[2], b[2], t)];
  const bunting = (a, b, sag) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const pts = []; for (let i = 0; i <= 30; i++) pts.push(catenary(a, b, sag, i / 30));
    bg.tube(pts, 0.006, 4, { color: cream, rough: 0.7 }, { cap: false });
    const n = Math.floor(len / 0.3);
    for (let i = 0; i < n; i++) {
      const p = catenary(a, b, sag, (i + 0.1) / n), q = catenary(a, b, sag, (i + 0.85) / n);
      const col = palette[i % 8];
      const m = { color: col, rough: 0.65, trans: 0.7 };
      const tip = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.27, (p[2] + q[2]) / 2];
      const A = bg.vert(p, [0, 0, -1], m), B = bg.vert(q, [0, 0, -1], m), C = bg.vert(tip, [0, 0, -1], { ...m, wind: 0.18 });
      bg.tri(A, B, C);
    }
  };
  const festoon = (a, b, sag, step = 0.42) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const pts = []; for (let i = 0; i <= 30; i++) pts.push(catenary(a, b, sag, i / 30));
    bg.tube(pts, 0.005, 4, { color: lin(0x201814), rough: 0.7 }, { cap: false });
    const n = Math.floor(len / step);
    for (let i = 0; i <= n; i++) { const p = catenary(a, b, sag, i / n); bulb(w.scene, [p[0], p[1] - 0.055, p[2]], 0.03, i % 5 === 2 ? [1.0, 0.3, 0.2] : i % 5 === 4 ? [0.35, 0.8, 1.0] : BULB_WARM); }
  };
  const mast = (x, z, h) => { bg.cylinder([x, 0, z], 0.06, 0.04, h, 8, { color: lin(0x7a4a28), rough: 0.6, tex: 1 }); bg.sphere([x, h, z], 0.08, GOLD, 10, 8); };
  const masts = [[-5.0, 3.2, 3.7], [5.6, 3.0, 3.7], [-6.2, 12.5, 4.2], [8.2, 12.0, 4.2], [-9, 24, 4.8], [11, 25, 4.8]];
  for (const [x, z, h] of masts) mast(x, z, h);
  bunting([-5, 3.65, 3.2], [-6.2, 4.15, 12.5], 0.45);
  bunting([5.6, 3.65, 3.0], [8.2, 4.15, 12.0], 0.45);
  bunting([-6.2, 4.1, 12.5], [-9, 4.7, 24], 0.6);
  bunting([8.2, 4.1, 12.0], [11, 4.7, 25], 0.6);
  bunting([-6.2, 4.15, 12.5], [-5.4, 4.0, 6.4], 0.35);
  festoon([-5, 3.55, 3.2], [-2.35, 2.55, 4.7], 0.25, 0.3);
  festoon([5.6, 3.55, 3.0], [8.2, 4.0, 12.0], 0.8);
  festoon([-9, 4.6, 24], [11, 4.6, 25], 1.4, 0.7);
  festoon([-6.2, 4.0, 12.5], [-9, 4.6, 24], 1.0, 0.6);
  w.add(bg.build(), { cull: false });

  // ---- Ferris wheel ----
  const WC = [-12.5, 9.6, 36], WR = 8.4;
  const wheel = new THREE.Group(); wheel.position.set(...WC); wheel.rotation.y = 0.25; w.scene.add(wheel);
  const rot = new THREE.Group(); wheel.add(rot);
  const wg = new GB();
  const white = { color: lin(0xe8e0d0), rough: 0.35, metal: 0.3 };
  for (const dz of [-0.55, 0.55]) {
    for (const R of [WR, WR * 0.78, 0.7]) {
      const pts = []; for (let i = 0; i <= 120; i++) { const a = (i / 120) * TAU; pts.push([Math.cos(a) * R, Math.sin(a) * R, dz]); }
      wg.tube(pts, R > 1 ? 0.065 : 0.16, 6, white, { cap: false });
    }
    for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU; wg.tube([[0, 0, dz], [Math.cos(a) * WR, Math.sin(a) * WR, dz]], 0.028, 4, white, { cap: false }); }
  }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; wg.tube([[Math.cos(a) * WR, Math.sin(a) * WR, -0.55], [Math.cos(a) * WR, Math.sin(a) * WR, 0.55]], 0.05, 5, white); }
  w.add(wg.build(), { parent: rot, cull: false, shadow: false });
  for (let i = 0; i < 128; i++) { const a = (i / 128) * TAU; bulb(rot, [Math.cos(a) * WR, Math.sin(a) * WR, -0.65], 0.07, palette[Math.floor(i / 8) % 8].map((v) => v * 0.7 + 0.3), 0.9); }
  for (let i = 0; i < 16; i++) for (let k = 1; k < 7; k++) { const a = (i / 16) * TAU, r = (k / 7) * WR; bulb(rot, [Math.cos(a) * r, Math.sin(a) * r, -0.62], 0.055, BULB_WARM, 0.7); }
  const gondolas = [];
  for (let i = 0; i < 16; i++) {
    const g = new GB();
    const col = palette[i % 8];
    g.lathe([[0, -1.25], [0.42, -1.2], [0.55, -0.9], [0.56, -0.7]], 16, { color: col, rough: 0.3 });
    g.lathe([[0.6, -0.12], [0.42, 0.05], [0, 0.12]], 16, { color: col, rough: 0.3 });
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4; g.tube([[Math.cos(a) * 0.5, -0.75, Math.sin(a) * 0.5], [Math.cos(a) * 0.5, -0.1, Math.sin(a) * 0.5]], 0.025, 4, white); }
    const m = w.add(g.build(), { parent: wheel, cull: false, shadow: false });
    gondolas.push({ m, a: (i / 16) * TAU });
  }
  const legs = new GB();
  for (const dz of [-1.3, 1.3]) for (const sx of [-1, 1]) legs.tube([[sx * 4.5, -WC[1], dz * 1.8], [0, 0, dz]], 0.22, 8, white);
  legs.cylinder([0, -0.15, -1.4], 0.3, 0.3, 0.3, 10, GOLD);
  w.add(legs.build(), { parent: wheel, cull: false, shadow: false });

  // ---- crowd ----
  const walkers = [];
  const crowdGeos = [];
  // twelve different fairgoers: coats, skirts, bags, hats, long hair, a few waving
  const coats = [0xd7263d, 0xf4a024, 0xe9e2d0, 0x2e6fd8, 0x6b4a2e, 0xf25c9a, 0x3d4a5c, 0x3aa655, 0xb85a38, 0xefe0b0, 0x8e3fb8, 0x2a2f3a];
  for (let i = 0; i < 12; i++) crowdGeos.push(personGeo({ top: lin(coats[i]), legs: lin([0x2c3e66, 0x4a3a2c, 0x1e1e26, 0x6a6a78, 0xb59a72][i % 5]), hair: lin([0x3b2416, 0x8a5a24, 0x1a1210, 0xc89040, 0x9a9490][(i * 3) % 5]), swing: [0.34, -0.12, -0.3, 0.05, 0.22, -0.36][i % 6], hat: i % 5 === 0 ? cream : i === 7 ? lin(0xb4202c) : null, skirt: i % 3 === 1 ? lin(coats[(i * 5 + 3) % 12]) : null, longHair: i % 3 === 1 || i === 8, bag: i % 4 === 2 ? lin(0x7a4a24) : null, armUp: i === 4 || i === 9 ? 1 : 0 }).build());
  for (let i = 0, n = 0; i < 400 && n < 70; i++) {
    const x = (rnd() - 0.5) * 30, z = 5 + rnd() * 26;
    if (Math.hypot(x - CC[0], z - CC[2]) < 4.6) continue;
    if (Math.abs(x) < 2.4 && z < 9) continue;
    if (Math.hypot(x - SX, z - SZ) < 1.6) continue;
    n++;
    const m = w.add(crowdGeos[n % 12], { cull: false });
    const dir = rnd() < 0.5 ? 1 : -1, sc = rnd() < 0.2 ? 0.6 + rnd() * 0.14 : 0.9 + rnd() * 0.16;
    const wide = sc * (0.92 + rnd() * 0.22);
    m.scale.set(wide, sc, wide);
    walkers.push({ m, x, z, v: dir * (0.12 + rnd() * 0.3), ph: rnd() * 6, yaw: dir * PI / 2 + (rnd() - 0.5) * 0.7 });
  }

  // ---- far trees ----
  const trees = [0, 1, 2].map((k) => treeGeo(new GB(), [0, 0, 0], 8, rng(31 + k), { leaf: k === 2 ? [lin(0x8a8a24), lin(0xb4962a)] : [lin(0x4a6e1e), lin(0x6e8e28), lin(0x35571a)], clumps: 10, leaves: 90, leafSize: 0.04, wind: 0.03 }).build());
  for (let k = 0; k < 3; k++) w.instances(trees[k], scatter(46, rnd, () => {
    const a = rnd() * TAU, r = 34 + rnd() * 26, x = Math.cos(a) * r, z = 8 + Math.sin(a) * r;
    if (z < -24 || z > 88 || (Math.abs(x - WC[0]) < 9 && Math.abs(z - WC[2]) < 5)) return null;
    return { p: [x, fbm2(x * 0.03, z * 0.03) * 3 * smooth(30, 80, Math.hypot(x, z)) - 0.3, z], q: rnd() * TAU, s: 0.7 + rnd() * 0.7 };
  }), { shadow: false });

  // ---- drifting soap bubbles and golden motes ----
  w.particles(70, {
    seed: 12, order: 6,
    motion: `float k=fract(s.x+t*(0.008+0.01*s.w));
      pos=vec3((s.y-0.5)*7.0+sin(t*0.5+s.z*20.0)*0.25+k*1.2, 0.5+k*3.4+sin(t*0.8+s.w*9.0)*0.12, 0.9+s.z*6.0);
      size=0.018+s.w*s.w*0.05; alpha=smoothstep(0.0,0.08,k)*smoothstep(1.0,0.85,k);`,
    frag: `float rim=pow(clamp(r,0.0,1.0),5.0); al*=smoothstep(1.0,0.92,r)*(0.05+0.85*rim);
      vec3 film=0.55+0.45*cos(6.2831*(r*1.4+vQ.x*0.35+vSeed.x)+vec3(0.0,2.1,4.2));
      col=film*(uSkyAmb*1.2+uSunColor*0.18);
      float g=smoothstep(0.16,0.02,length(vQ-vec2(-0.45,0.45)))+0.5*smoothstep(0.1,0.02,length(vQ-vec2(0.4,-0.5)));
      col+=uSunColor*g*0.9; al=max(al,g*vA*0.9);`,
  });
  w.particles(700, {
    seed: 23, additive: true, order: 7,
    motion: `pos=vec3((s.x-0.5)*8.0+sin(t*0.3+s.w*30.0)*0.2, mod(s.y*3.6+t*0.03*(s.w-0.3),3.6)+0.1, (s.z-0.35)*9.0+cos(t*0.27+s.x*30.0)*0.2);
      size=0.0022+s.w*0.004; alpha=0.35+0.65*sin(t*1.7+s.x*40.0)*sin(t*1.1+s.z*20.0);`,
    frag: `al*=smoothstep(1.0,0.1,r)*0.8; col=vec3(2.4,1.7,0.8);`,
  });

  // ---- the child ----
  const child = makeChild(w);

  // static and moving bulbs
  for (const [parent, g] of bulbGB) w.add(g.build(), { parent, cull: false, shadow: false });

  w.setShadow([0.3, 1.0, 4.0], 10.5, 4096, { soft: 2.2, bias: 0.004, depth: 4 });
  const setLamp = (i, p, r, c) => { w.u['uLamp' + i].value.set(p[0], p[1], p[2], r); w.u['uLampC' + i].value.set(...c); };
  setLamp(0, [CC[0], 2.9, CC[2] - 2.6], 3.4, [3.2, 1.8, 0.7]);
  setLamp(1, [SX + 0.4, 1.9, SZ - 0.5], 1.4, [2.2, 1.1, 0.7]);
  setLamp(2, [0.55, 1.35, 0.55], 0.55, [1.5, 0.95, 0.5]);   // warm rim from the lights ahead
  setLamp(3, [-0.9, 1.5, -0.55], 0.8, [0.7, 0.55, 0.42]);   // soft bounce on the back

  const bokeh = makeBokeh(bulbs);

  const fair = { world: w, child, bulbs, centre: CC, wheelCentre: WC };
  fair.update = (t) => {
    w.update(t);
    spin.rotation.y = -t * 0.34;
    for (const h of horses) h.m.position.y = h.y + Math.sin(t * 2.1 + h.ph) * 0.13;
    rot.rotation.z = t * 0.085;
    for (const g of gondolas) {
      const a = g.a + t * 0.085;
      g.m.position.set(Math.cos(a) * WR, Math.sin(a) * WR, 0);
    }
    for (const b of bunches) { b.m.rotation.z = Math.sin(t * 0.9 + b.ph) * 0.035; b.m.rotation.x = Math.sin(t * 0.7 + b.ph * 2) * 0.025; }
    for (const f of free) { f.m.position.set(f.x + Math.sin(t * 0.3 + f.ph) * 0.4 + (t - 32) * 0.08, f.y + (t - 32) * f.v, f.z); f.m.rotation.z = Math.sin(t * 0.8 + f.ph) * 0.1; }
    for (const p of walkers) {
      p.m.position.set(p.x + p.v * (t - 32), Math.abs(Math.sin(t * 4.2 + p.ph)) * 0.025, p.z);
      p.m.rotation.y = p.yaw;
    }
    base.updateMatrixWorld(true);
    wheel.updateMatrixWorld(true);
  };
  fair.drawBokeh = (renderer, camera, target, depthTex, dof) => bokeh.draw(renderer, camera, target, depthTex, dof);
  fair.bokehMesh = bokeh;
  fair.update(32);
  return fair;
}

// discs of confusion for the small bright bulbs, drawn after the depth of field pass
function makeBokeh(bulbs) {
  const n = bulbs.length;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const P = new Float32Array(n * 4), C = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) C.set(bulbs[i].c, i * 3);
  const aP = new THREE.InstancedBufferAttribute(P, 4);
  aP.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iP', aP);
  g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 3));
  g.instanceCount = n;
  const u = { uDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uFocus: { value: 1 }, uK: { value: 0 }, uGain: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `attribute vec4 iP; attribute vec3 iC; uniform sampler2D uDepth; uniform vec2 uRes; uniform float uFocus, uK, uGain;
      varying vec2 vQ; varying vec3 vC; varying float vR;
      void main(){
        vec4 mv=viewMatrix*vec4(iP.xyz,1.0); float d=-mv.z;
        vec4 clip=projectionMatrix*mv;
        if(d<0.05){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
        float rpx=iP.w*projectionMatrix[1][1]/d*uRes.y*0.5;
        float coc=abs(uK*(d-uFocus)/d);
        float R=max(sqrt(rpx*rpx+coc*coc), 1.5);
        // occlusion: how much of the bulb is hidden by nearer surfaces
        vec2 uv=clip.xy/clip.w*0.5+0.5; float vis=0.0;
        vec2 o=vec2(max(rpx,1.5))/uRes;
        vis+=step(d-0.12-iP.w*2.0, textureLod(uDepth,uv,0.0).a);
        vis+=step(d-0.12-iP.w*2.0, textureLod(uDepth,uv+vec2(o.x,0.0),0.0).a);
        vis+=step(d-0.12-iP.w*2.0, textureLod(uDepth,uv-vec2(o.x,0.0),0.0).a);
        vis+=step(d-0.12-iP.w*2.0, textureLod(uDepth,uv+vec2(0.0,o.y),0.0).a);
        vis+=step(d-0.12-iP.w*2.0, textureLod(uDepth,uv-vec2(0.0,o.y),0.0).a);
        vis*=0.2;
        float area=max(rpx*rpx,1.0)/(R*R);
        // gentle exposure compensation keeps discs visible, like highlights far above white
        float I=uGain*mix(area, 1.0, 0.07)*vis*smoothstep(1.6,5.0,R);
        float haze=exp(-d*0.012);
        vC=iC*I*haze; vR=R; vQ=position.xy*(R+1.0)/R;
        clip.xy+=position.xy*(R+1.0)*2.0/uRes*clip.w;
        gl_Position=clip;
        if(I<0.002) gl_Position=vec4(2.0,2.0,2.0,1.0);
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vR;
      void main(){ float r=length(vQ); float e=1.5/vR;
        float disc=smoothstep(1.0+e*0.5,1.0-e,r);
        if(disc<=0.0) discard;
        float rim=0.82+0.42*smoothstep(0.62,0.96,r);
        gl_FragColor=vec4(vC*disc*rim*1.9, 0.0); }`,
    transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh);
  const v = new THREE.Vector3();
  return {
    scene,
    draw(renderer, camera, target, depthTex, dof) {
      for (let i = 0; i < n; i++) {
        const b = bulbs[i];
        v.copy(b.p);
        if (b.parent.isObject3D && !b.parent.isScene) v.applyMatrix4(b.parent.matrixWorld);
        P[i * 4] = v.x; P[i * 4 + 1] = v.y; P[i * 4 + 2] = v.z; P[i * 4 + 3] = b.r;
      }
      aP.needsUpdate = true;
      u.uDepth.value = depthTex;
      u.uRes.value.set(target.width, target.height);
      u.uFocus.value = dof.focus;
      u.uK.value = dof.k * (target.height / 2025);
      u.uGain.value = dof.gain ?? 1;
      const ac = renderer.autoClear; renderer.autoClear = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.autoClear = ac;
    },
  };
}

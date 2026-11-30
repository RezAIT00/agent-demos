// ═════════ MOVING THINGS, PART 2: GUESTS, BIRDS, ANIMALS, SKY, FIREWORKS, WATER FX ═════════
// ───────── hundreds of tiny guests ─────────
(function () {
  const rnd = mulberry32(4242), GS = [];
  const SHIRT = [0xff3b4e, 0x3fa7ff, 0xffd23f, 0x58c060, 0xff7ab8, 0xa64dff, 0xff8a1f, 0xffffff, 0x19a7a8, 0xe6e6e6, 0x2f5fd0, 0xf06292];
  const PANTS = [0x2f3b55, 0x4a4f58, 0x7a5a3a, 0x35507a, 0xd9c9a8, 0x1f2a3a], SKIN = [0xf2c9a0, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const BALL = [0xff2d3d, 0xffd91a, 0x2f8fff, 0x3fd060, 0xff5fb0, 0xb04dff, 0xff8a1f, 0x19d3d3];
  const add = (cx, cz, dx, dz, A, w, y, o = {}) => { const l = Math.hypot(dx, dz) || 1; GS.push({ cx, cz, dx: dx / l, dz: dz / l, A, w, y: y === undefined ? G : y, ph: rnd(), bob: rnd() * TAU, s: rnd() < 0.2 ? 0.7 : 1, shirt: o.shirt || SHIRT[(rnd() * SHIRT.length) | 0], pants: PANTS[(rnd() * PANTS.length) | 0], skin: SKIN[(rnd() * SKIN.length) | 0], balloon: o.noB ? 0 : (rnd() < 0.4 ? BALL[(rnd() * BALL.length) | 0] : 0), stroller: !o.noB && rnd() < 0.085 ? [0x3f7fd0, 0xe23b3b, 0x2e9c5c, 0x5d4a80][(rnd() * 4) | 0] : 0, dir: rnd() < 0.5 ? 1 : -1 }); };
  const rect = (x0, z0, x1, z1, n, alongX, Amax = 8) => { for (let k = 0; k < n; k++) { const A = 2 + rnd() * (Amax - 2), w = 0.5 + rnd() * 1.1; let cx, cz; if (alongX) { cx = lerp(x0 + A, x1 - A, rnd()); cz = lerp(z0 + w, z1 - w, rnd()); } else { cx = lerp(x0 + w, x1 - w, rnd()); cz = lerp(z0 + A, z1 - A, rnd()); } add(cx, cz, alongX ? 1 : 0, alongX ? 0 : 1, A, w); } };
  const ring = (cx, cz, r0, r1, n, a0 = 0, a1 = TAU) => { for (let k = 0; k < n; k++) { const a = lerp(a0, a1, rnd()), r = lerp(r0, r1, rnd()), A = 1.5 + rnd() * Math.min(5, r * 0.5); add(cx + Math.cos(a) * r, cz + Math.sin(a) * r, -Math.sin(a), Math.cos(a), A, 0.5 + rnd() * 0.8); } };
  const poly = (pts, n, wmax = 1.2) => { const segs = []; let tot = 0; for (let k = 0; k < pts.length - 1; k++) { const l = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]); segs.push(l); tot += l; } for (let q = 0; q < n; q++) { let d = rnd() * tot, k = 0; while (k < segs.length - 1 && d > segs[k]) { d -= segs[k]; k++; } const f = clamp(d / segs[k], 0.15, 0.85), ax = pts[k][0], az = pts[k][1], bx = pts[k + 1][0], bz = pts[k + 1][1]; const cx = lerp(ax, bx, f), cz = lerp(az, bz, f); add(cx, cz, bx - ax, bz - az, Math.min(2 + rnd() * 5, segs[k] * Math.min(f, 1 - f) + 1), 0.4 + rnd() * (wmax - 0.4), groundY(cx, cz)); } };
  const L = LAY;
  rect(-7.5, 32, -3.2, 67, 46, false, 12); rect(3.2, 32, 7.5, 67, 46, false, 12); rect(-9.6, 32, -8.4, 67, 10, false, 6); rect(8.4, 32, 9.6, 67, 10, false, 6);   // Main Street (centre lane left for the parade)
  ring(L.hub.x, L.hub.z, 5.5, 10, 34, Math.PI * 0.55, Math.PI * 1.45); ring(L.hub.x, L.hub.z, 8.6, 10.2, 8, -0.5, 0.5);
  ring(L.tsq.x, L.tsq.z, 5.5, 10, 20, Math.PI * 0.6, Math.PI * 1.6); rect(-33, 92.3, 33, 95, 34, true, 7); rect(-3, 96, 3, 101.5, 6, false, 2.4);
  rect(-3.2, 4, -1.6, 12, 4, false, 3); rect(-40, -2, -30, 2, 0, true);
  ring(L.se.x, L.se.z, 9, 27, 60); ring(L.ws.x, L.ws.z, L.ws.r + 1.2, L.ws.r + 4.2, 46); ring(58, -10, 4, 8.6, 22); ring(0, -58, 3.4, 6.8, 14);
  rect(L.tower.x - 5, L.tower.z + 13.5, L.tower.x + 5, L.tower.z + 19.5, 12, true, 4); rect(-69, -6.5, -50, 1.5, 22, true, 6);
  rect(L.contemp.x0 - 2.5, L.contemp.z0 + 2, L.contemp.x0 - 0.8, L.contemp.z1 - 2, 12, false, 7); rect(L.contemp.x1 + 0.8, L.contemp.z0 + 2, L.contemp.x1 + 2.5, L.contemp.z1 - 2, 10, false, 7);
  rect(L.sm.x - 9, L.sm.z + L.sm.r + 6.3, L.sm.x + 5, L.sm.z + L.sm.r + 8, 10, true, 4);
  for (const [pts, n] of [[[[-10, 18], [-22, 14], [-36, 5], [-48, -4]], 14], [[[10, 18], [28, 16], [42, 9], [50, -1]], 14], [[[66, -8], [84, -4], [96, -6], [104, -14]], 12], [[[124, -49], [116, -52], [106, -58]], 8],
  [[[11, 73], [30, 72], [46, 70], [58, 68]], 14], [[[-11, 73], [-34, 76], [-60, 76], [-86, 70], [-98, 62]], 22], [[[-100, 62], [-106, 70], [-118, 72], [-132, 64], [-136, 50], [-130, 36], [-116, 30], [-102, 36], [-97, 50], [-100, 62]], 30],
  [[[-60, -4], [-72, -3], [-90, -4], [-100, -4], [-118, -22], [-121, -48], [-114, -64]], 22], [[[-26, -55], [-42, -46], [-50, -24], [-50, -6]], 12], [[[26, -55], [38, -52], [44, -40]], 8], [[[-26, -55], [0, -58], [26, -55]], 10],
  [[[0, -58], [0, -86]], 8], [[[-83, -93], [-60, -86], [-30, -84], [0, -86], [30, -84], [59, -92]], 22], [[[-98, 62], [-112, 84], [-126, 88]], 8]]) poly(pts, n);
  // marching band walking with the parade (between floats)
  const band = []; for (let s = 0; s < 10; s++) for (let r = 0; r < 2; r++) for (let c = -1; c <= 1; c++) band.push({ slot: s, back: 5.3 + r * 1.6, lat: c * 1.3, shirt: [0xe23b3b, 0x2f5fd0, 0xffffff, 0xffb81c, 0x9b5de5][s % 5], skin: SKIN[(rnd() * 5) | 0], bob: rnd() * TAU });
  const N = GS.length + band.length, nb = GS.filter(g => g.balloon).length, ns = GS.filter(g => g.stroller).length;
  const legs = new Inst(N, matLit, { shadow: true }), body = new Inst(N, matLit, { shadow: true }), head = new Inst(N, matLit, { shadow: true }), hat = new Inst(band.length, matLit);
  const ball = new Inst(nb, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x222222 }), { shadow: true, geo: new THREE.IcosahedronGeometry(0.6, 1) }), str = new Inst(nb, matLit), stro = new Inst(ns * 2, matLit, { shadow: true });
  let first = true;
  updaters.push((t) => {
    legs.begin(); body.begin(); head.begin(); ball.begin(); str.begin(); stro.begin(); hat.begin();
    const p = PH(t);
    for (const g of GS) {
      const a = TAU * g.ph + p * g.dir, ca = Math.cos(a), sa = Math.sin(a), lx = g.A * ca, lw = g.w * sa;
      const x = g.cx + g.dx * lx - g.dz * lw, z = g.cz + g.dz * lx + g.dx * lw, vx = (-g.A * sa * g.dx - g.w * ca * g.dz) * g.dir, vz = (-g.A * sa * g.dz + g.w * ca * g.dx) * g.dir;
      const yaw = Math.atan2(vx, vz), s = g.s, y = g.y + Math.abs(Math.sin(p * 13 + g.bob)) * 0.22;
      const i = legs.put(x, y + 0.4 * s, z, 0.7 * s, 0.8 * s, 0.5 * s, yaw); body.put(x, y + 1.25 * s, z, 0.9 * s, 0.9 * s, 0.6 * s, yaw); head.put(x, y + 2.0 * s, z, 0.62 * s, 0.62 * s, 0.62 * s, yaw);
      if (first) { legs.col(i, g.pants); body.col(i, g.shirt); head.col(i, g.skin); }
      if (g.balloon) { const bx = x + 0.5 * Math.sin(p * 3 + g.bob), bz = z + 0.4 * Math.cos(p * 2 + g.bob), by = y + 4.6 * s + 0.2 * Math.sin(p * 4 + g.bob); const j = ball.put(bx, by, bz, 1.15, 1.25, 1.15, yaw); str.put((x + bx) / 2, (y + 2 * s + by) / 2 - 0.3, (z + bz) / 2, 0.09, by - y - 2.2 * s, 0.09); if (first) { ball.col(j, g.balloon); str.col(j, 0xf2f2f2); } }
      if (g.stroller) { const sxp = x + Math.sin(yaw) * 1.25, szp = z + Math.cos(yaw) * 1.25; const j = stro.put(sxp, g.y + 0.55, szp, 0.85, 0.7, 1.1, yaw); const j2 = stro.put(sxp + Math.sin(yaw) * 0.15, g.y + 1.15, szp + Math.cos(yaw) * 0.15, 0.9, 0.45, 0.7, yaw); if (first) { stro.col(j, 0x3a3f48); stro.col(j2, g.stroller); } }
    }
    // band: positions tied to the parade slots
    const adv = (t / LOOP) * 5;
    for (const m of band) {
      const s = (m.slot + adv) / 10 - m.back / paradePath.len; let sc = 1; if (s <= 0.02 || s >= 0.98) sc = 0;
      paradePath.at(s, _v); paradePath.tan(s, _v2); const nx = -_v2.z, nz = _v2.x, x = _v.x + nx * m.lat, z = _v.z + nz * m.lat, yaw = Math.atan2(_v2.x, _v2.z), y = _v.y + Math.abs(Math.sin(p * 18 + m.bob)) * 0.25;
      const i = legs.put(x, y + 0.4, z, 0.7 * sc, 0.8 * sc, 0.5 * sc, yaw); body.put(x, y + 1.25, z, 0.9 * sc, 0.9 * sc, 0.6 * sc, yaw); head.put(x, y + 2.0, z, 0.62 * sc, 0.62 * sc, 0.62 * sc, yaw); const h = hat.put(x, y + 2.55, z, 0.5 * sc, 0.6 * sc, 0.5 * sc, yaw);
      if (first) { legs.col(i, 0xffffff); body.col(i, m.shirt); head.col(i, m.skin); hat.col(h, 0xffd23f); }
    }
    first = false; legs.end(); body.end(); head.end(); ball.end(); str.end(); stro.end(); hat.end();
  });
  window.__guests = GS.length + band.length;
})();

// ───────── smoke puffs + boat wakes ─────────
(function () {
  const nS = SMOKE.reduce((s, e) => s + e.n, 0), smoke = new Inst(nS, new THREE.MeshLambertMaterial({ color: 0xf2f0ec, emissive: 0x2a2826 }), {});
  const nW = WAKES.reduce((s, w) => s + w.n * 2, 0), wake = new Inst(nW, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x333333 }), { receive: true });
  let first = true;
  updaters.push((t) => {
    smoke.begin();
    for (const e of SMOKE) for (let j = 0; j < e.n; j++) {
      const a = ((t / e.life + j / e.n) % 1 + 1) % 1, tb = t - a * e.life; e.pos(tb, _v); const h = hash3(j, 3, e.n), sz = e.size * (0.45 + 1.5 * a) * (1 - a * a * a);
      smoke.put(_v.x + (h - 0.5) * 1.2 + 2.2 * a * a, _v.y + e.rise * Math.pow(a, 0.8), _v.z + (hash3(j, 9, e.n) - 0.5) * 1.2 - 1.5 * a, sz, sz, sz, h * 6 + a);
    }
    smoke.end(); wake.begin();
    for (const w of WAKES) for (let j = 0; j < w.n; j++) {
      const tau = t - (j + 0.5) * w.dt; w.pos(tau, _v); w.pos(tau + 0.03, _v2); const dx = _v2.x - _v.x, dz = _v2.z - _v.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, lat = w.w0 * 0.5 + w.spread * (j + 1) * 0.5, sc = (1.15 - 0.8 * j / w.n) * (0.75 + 0.25 * Math.sin(j * 2.1 + t * 0));
      for (const s of [-1, 1]) { const i = wake.put(_v.x + nx * lat * s, 1.06, _v.z + nz * lat * s, sc, 0.14, sc, Math.atan2(dx, dz)); if (first) wake.col(i, j % 3 === 0 ? 0xdff8f5 : 0xffffff); }
    }
    wake.end(); first = false;
  });
})();

// ───────── egrets and pelicans ─────────
(function () {
  const birds = [], rnd = mulberry32(88);
  const flock = (kind, cx, cy, cz, rx, rz, n, dir, ph0) => { for (let k = 0; k < n; k++) birds.push({ kind, cx, cy, cz, rx, rz, dir, ph: ph0 - dir * k * 0.022 * (kind ? 1.3 : 1), lat: (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2.6, up: -Math.ceil(k / 2) * 0.5, flap: rnd() * TAU }); };
  flock(0, -24, 30, 118, 62, 20, 5, 1, 0.1); flock(0, -52, 24, 28, 30, 24, 3, -1, 0.6); flock(0, 118, 34, 30, 34, 60, 4, 1, 0.35); flock(0, -110, 52, 20, 44, 70, 3, -1, 0.8);
  flock(1, 60, 40, 132, 96, 22, 5, -1, 0.3); flock(1, 122, 26, 66, 22, 30, 3, 1, 0.9); flock(1, -60, 62, -40, 120, 70, 4, 1, 0.5);
  const inst = new Inst(birds.length * 6, matLit, { shadow: true }); let first = true;
  const pos = (b, t, out) => { const a = TAU * (b.ph + b.dir * t / LOOP); return out.set(b.cx + Math.cos(a) * b.rx, b.cy + 2.2 * Math.sin(a * 3 + b.ph * 9), b.cz + Math.sin(a) * b.rz); };
  updaters.push((t) => {
    inst.begin();
    for (const b of birds) {
      pos(b, t, _v); pos(b, t + 0.05, _v2); const fx = _v2.x - _v.x, fz = _v2.z - _v.z, fl = Math.hypot(fx, fz) || 1, yaw = Math.atan2(fx, fz), cy = Math.cos(yaw), sy = Math.sin(yaw);
      const x = _v.x + cy * b.lat, y = _v.y + b.up, z = _v.z - sy * b.lat, pel = b.kind === 1;
      const fp = Math.sin(PH(t) * (pel ? 22 : 34) + b.flap), glide = pel ? Math.max(0, Math.sin(PH(t) * 2 + b.flap)) : 0, ang = (pel ? 0.5 : 0.75) * fp * (1 - 0.8 * glide);
      const BW = pel ? 0x8a8378 : 0xffffff, ws = pel ? 3.1 : 2.5;
      let i = inst.put(x, y, z, pel ? 1.1 : 0.8, pel ? 0.9 : 0.65, pel ? 2.3 : 2.0, yaw); if (first) inst.col(i, BW);
      i = inst.put(x + sy * 1.3, y + (pel ? 0.3 : 0.45), z + cy * 1.3, pel ? 0.65 : 0.4, pel ? 0.65 : 0.4, pel ? 0.8 : 1.2, yaw); if (first) inst.col(i, 0xffffff);
      i = inst.put(x + sy * (pel ? 2.3 : 2.2), y + (pel ? 0.05 : 0.4), z + cy * (pel ? 2.3 : 2.2), pel ? 0.35 : 0.22, pel ? 0.4 : 0.22, pel ? 1.6 : 0.8, yaw); if (first) inst.col(i, pel ? 0xff9a2e : 0xffc81a);
      for (const s of [-1, 1]) { const ox = s * ws * 0.55 * Math.cos(ang), oy = Math.abs(ws * 0.55) * Math.sin(ang); i = inst.put(x + cy * ox, y + 0.15 + oy, z - sy * ox, ws, 0.16, pel ? 1.4 : 1.15, yaw, 0, s * ang); if (first) inst.col(i, pel ? 0x6f695f : 0xf4f4f4); }
      i = inst.put(x - sy * 1.6, y - 0.1, z - cy * 1.6, 0.18, 0.18, pel ? 0.6 : 1.5, yaw); if (first) inst.col(i, pel ? 0x6f695f : 0x2b2b2e);
    }
    inst.end(); first = false;
  });
})();

// ───────── savanna animals ─────────
(function () {
  const giraffe = model(3, 12, 8, (V) => {
    const T = 0xe6b062, S = 0x9a5a2c; for (const [x, z] of [[0, 1], [2, 1], [0, 5], [2, 5]]) V.box(x, 0, z, x, 3, z, T);
    V.box(0, 4, 1, 2, 5, 5, (x, y, z) => hash3(x * 3, y * 5, z * 7) < 0.4 ? S : T); for (let k = 0; k < 5; k++) V.set(1, 6 + k, 5 + Math.floor(k / 2), k % 2 ? S : T); V.box(1, 10, 7, 1, 10, 7, T); V.set(1, 11, 7, T); V.set(1, 10, 8 - 1, T); V.set(1, 11, 6, 0x5a3d26); V.set(1, 5, 0, S);
  });
  const elephant = model(5, 7, 9, (V) => {
    const GY = [0x8f8f97, 0x86868e, 0x9a9aa2]; for (const [x, z] of [[0, 1], [3, 1], [0, 5], [3, 5]]) V.box(x, 0, z, x + 1, 2, z, GY);
    V.box(0, 3, 0, 4, 5, 6, GY); V.box(1, 3, 6, 3, 6, 7, GY); V.box(0, 3, 5, 0, 5, 6, 0x7b7b83); V.box(4, 3, 5, 4, 5, 6, 0x7b7b83); V.box(2, 1, 8, 2, 4, 8, GY); V.set(2, 0, 8, GY); V.set(1, 3, 8, 0xf6f1e5); V.set(3, 3, 8, 0xf6f1e5); V.set(2, 4, -0 + 0, GY);
  });
  const zebra = model(3, 6, 7, (V) => { const st = (x, y, z) => (z % 2) ? 0x26262a : 0xf4f4f4; for (const [x, z] of [[0, 1], [2, 1], [0, 4], [2, 4]]) V.box(x, 0, z, x, 1, z, st); V.box(0, 2, 0, 2, 3, 5, st); V.box(1, 3, 5, 1, 4, 6, st); V.set(1, 4, 6, 0x26262a); V.set(1, 3, 0, 0x26262a); });
  const L = LAY.tree, herd = [[giraffe, -146, 58, 5], [giraffe, -134, 30, 4], [giraffe, -100, 86, 5], [giraffe, -92, 20, 3.5], [giraffe, -150, 22, 4], [elephant, -122, 78, 3.5], [elephant, -146, 80, 3], [elephant, -127, 92, 2.5], [elephant, -104, 16, 3],
  [zebra, -112, 96, 4], [zebra, -118, 100, 4], [zebra, -156, 44, 3.5], [zebra, -88, 8, 3]];
  herd.forEach(([m, x, z, r], k) => { const o = cloneModel(m); dyn.add(o); const ph = k * 1.7, dir = k % 2 ? 1 : -1; updaters.push((t) => { const a = PH(t) * dir + ph, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r * 0.7; o.position.set(px, groundY(x, z) + Math.abs(Math.sin(PH(t) * 8 + ph)) * 0.18, pz); o.rotation.set(0.03 * Math.sin(PH(t) * 4 + ph), Math.atan2(-Math.sin(a) * dir, Math.cos(a) * 0.7 * dir), 0); }); });
  // Astro Orbiter rockets + planets
  const arm = new THREE.Group(); arm.position.set(58.5, G + 9, -9.5); dyn.add(arm);
  const rocket = model(1, 2, 4, (V) => { V.box(0, 0, 0, 0, 0, 3, 0xf4f6fa); V.set(0, 1, 1, 0xff5a4d); V.set(0, 0, 3, 0xff9a3d); V.set(0, 0, 0, E(0xffc46a)); });
  const planet = (c, r) => model(3, 3, 3, (V) => { V.sph(1, 1, 1, r, c); }, { oy: 1.5 });
  const rk = []; for (let k = 0; k < 6; k++) { const g = new THREE.Group(), r = cloneModel(rocket); r.position.set(7, 0, 0); g.add(r); const bar = new THREE.Mesh(BOX, matLit); bar.scale.set(6.4, 0.25, 0.25); bar.position.set(3.4, 0.6, 0); g.add(bar); g.rotation.y = k * TAU / 6; arm.add(g); rk.push(g); }
  const pl = new THREE.Group(); pl.position.set(58.5, G + 16, -9.5); dyn.add(pl);
  [[0xffb81c, 1.5, 3.2], [0x3fa7ff, 1.2, 4.6], [0xff5a4d, 1.0, 2.4], [0x58c060, 1.3, 4.0]].forEach(([c, r, d], k) => { const m = planet(c, r); m.position.set(Math.cos(k * TAU / 4) * d, k % 2 ? 1.5 : -1, Math.sin(k * TAU / 4) * d); pl.add(m); });
  updaters.push((t) => { arm.rotation.y = -PH(t) * 2; for (let k = 0; k < 6; k++) rk[k].position.y = 1.6 * Math.sin(PH(t) * 4 + k * TAU / 3); pl.rotation.y = PH(t) * 1; });
})();

// ───────── hot-air balloons + clouds ─────────
(function () {
  const balloon = (style) => model(19, 30, 19, (V) => {
    const R = 8.4, Hh = 20, y0 = 8, RD = 0xe2322f, WH = 0xfbfbf8, BL = 0x2a55c8;
    for (let y = 0; y <= Hh; y++) {
      const t = y / Hh, r = R * (t < 0.58 ? 0.24 + 0.76 * Math.sin((t / 0.58) * Math.PI / 2) : Math.pow(Math.cos(((t - 0.58) / 0.42) * Math.PI / 2), 0.8));
      for (let z = -9; z <= 9; z++) for (let x = -9; x <= 9; x++) { const d = Math.hypot(x, z); if (d > r || d < r - 1.6) continue; const g = Math.floor(((Math.atan2(z, x) / TAU) + 1) % 1 * 12); let c; if (style === 0) c = g % 2 ? RD : WH; else if (style === 1) c = (t > 0.36 && t < 0.52) ? RD : (g % 2 ? BL : WH); else c = [RD, WH, BL][g % 3]; V.set(9 + x, y0 + y, 9 + z, c); }
    }
    V.cyl(9, 9, 2.2, y0, y0, style === 1 ? 0xe2322f : 0x2a55c8); V.box(8, 2, 8, 10, 4, 10, [0x9a6b3f, 0x8c5f37]); V.box(8, 5, 8, 10, 5, 10, 0x6e4a2c); V.set(9, 5, 9, 0); V.set(9, 6, 9, E2(0xffb347)); V.set(9, 7, 9, E2(0xffd98a));
    for (const [x, z] of [[8, 8], [10, 8], [8, 10], [10, 10]]) V.set(x, 6, z, 0x4a3a2c), V.set(x, 7, z, 0x4a3a2c);
  }, { oy: 14 });
  const B = [[-150, 96, -30, 13, 9, 0.0], [156, 86, -52, 11, 12, 2.1], [86, 150, -70, 12, 8, 4.0]];
  B.forEach(([x, y, z, rx, rz, ph], k) => { const m = balloon(k); dyn.add(m); updaters.push((t) => { const a = PH(t) + ph; m.position.set(x + Math.cos(a) * rx, y + 3.5 * Math.sin(a * 2 + ph), z + Math.sin(a) * rz); m.rotation.set(0.03 * Math.sin(a * 2), 0.5 * Math.sin(a) + ph, 0.03 * Math.cos(a * 2)); }); });
  // small white voxel clouds
  const rnd = mulberry32(31), cloud = (seed) => { const r = mulberry32(seed), n = 4 + (r() * 4 | 0); return model(46, 14, 22, (V) => { for (let k = 0; k < n; k++) { const cx = 8 + r() * 30, cz = 7 + r() * 8, rx = 5 + r() * 6, ry = 2.2 + r() * 2.4, rz = 4 + r() * 4; V.ell(cx, 5 + r() * 2, cz, rx, ry, rz, (x, y, z) => y < 4 ? 0xe9dff0 : 0xffffff); } for (let x = 0; x < 46; x++) for (let z = 0; z < 22; z++) for (let y = 0; y < 3; y++) V.set(x, y, z, 0); }, { jit: 0.03, oy: 6 }); };
  const protos = [cloud(1), cloud(2), cloud(3), cloud(4), cloud(5)];
  const CL = [[-262, 26, 30, 1.2], [270, -8, -10, 1.0], [-236, -92, 140, 1.3], [244, -104, 110, 1.2], [-120, -158, 220, 1.0], [130, -166, 205, 1.1], [0, -182, 110, 1.2], [-282, 124, -70, 1.3], [290, 112, -60, 1.3], [-300, 176, 40, 1.4], [300, 170, 30, 1.4], [-290, 70, -110, 1.2], [296, 56, -120, 1.1], [-306, -40, 0, 1.0], [306, -52, 40, 1.0], [-90, -150, -150, 1.2], [110, -160, -140, 1.2], [210, -156, 0, 1.0], [-220, -166, 20, 1.1], [-200, 190, -40, 1.1], [215, 196, -50, 1.2]];
  CL.forEach(([x, y, z, s], k) => { const m = cloneModel(protos[k % 5]); m.children.forEach(c => { c.castShadow = false; c.receiveShadow = false; }); m.scale.setScalar(s); m.rotation.y = (k % 2) * Math.PI + (rnd() - 0.5) * 0.4; dyn.add(m); const ph = rnd() * TAU; updaters.push((t) => { m.position.set(x + 7 * Math.sin(PH(t) + ph), y + 1.5 * Math.sin(PH(t) * 2 + ph), z + 3 * Math.cos(PH(t) + ph)); }); });
})();

// ───────── fireworks above the castle (repeating 12 s show) ─────────
(function () {
  const C = LAY.castle, PAL = [[1.0, 0.72, 0.18], [1.0, 0.2, 0.5], [0.15, 0.75, 1.0], [1.0, 0.9, 0.7], [1.0, 0.16, 0.12], [0.6, 0.3, 1.0], [0.25, 1.0, 0.4], [1.0, 0.45, 0.08]];
  const SH = [], rnd = mulberry32(1955);
  // [t0, x, y, z, radius, palette, type]  type 0 sphere, 1 ring, 2 willow, 3 double-colour
  const plan = [[0.35, -22, 168, -28, 30, 0, 0], [0.9, 26, 182, -22, 26, 1, 3], [2.0, 0, 200, -30, 34, 2, 0], [2.9, -44, 150, -18, 22, 4, 1], [3.5, 46, 156, -26, 24, 5, 0], [4.6, -12, 186, -24, 30, 3, 2], [5.6, 22, 164, -30, 26, 6, 3],
  [6.5, -34, 178, -26, 28, 7, 0], [7.3, 40, 190, -20, 30, 0, 2], [8.3, 2, 160, -28, 24, 1, 1], [9.0, -24, 196, -22, 32, 5, 3], [9.9, 30, 172, -30, 28, 2, 0], [10.8, -4, 184, -24, 30, 4, 0], [11.5, 50, 148, -16, 20, 6, 1]];
  let total = 0;
  for (const p of plan) {
    const n = p[6] === 1 ? 70 : p[6] === 2 ? 110 : 130, dirs = [];
    for (let k = 0; k < n; k++) {
      let dx, dy, dz; if (p[6] === 1) { const a = k * TAU / n; dx = Math.cos(a); dz = Math.sin(a) * 0.45; dy = Math.sin(a) * 0.9; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; }
      else { const u = rnd() * 2 - 1, a = rnd() * TAU, s = Math.sqrt(1 - u * u); dx = s * Math.cos(a); dy = u; dz = s * Math.sin(a); }
      dirs.push([dx, dy, dz, 0.72 + 0.28 * rnd(), rnd()]);
    }
    SH.push({ t0: p[0], x: C.x + p[1], y: p[2] - 12, z: C.z + p[3] + 20, R: p[4], col: PAL[p[5]], col2: PAL[(p[5] + 3) % 8], type: p[6], dirs, lx: C.x + p[1] * 0.35 + (rnd() - 0.5) * 20, lz: C.z - 24 }); total += n + 10;
  }
  const inst = new Inst(total, matGlow, { noAO: true }), col = new THREE.Color(), gold = new THREE.Color();
  const flash = [new THREE.PointLight(0xffffff, 0, 420, 1.6), new THREE.PointLight(0xffffff, 0, 420, 1.6)]; flash.forEach(f => scene.add(f));
  updaters.push((t) => {
    inst.begin(); let fi = 0; flash[0].intensity = 0; flash[1].intensity = 0;
    for (const s of SH) {
      let tau = ((t - s.t0) % LOOP + LOOP) % LOOP; if (tau > LOOP - 1.0) tau -= LOOP;
      if (tau < 0) {            // rising shell with a short spark trail
        const f = 1 + tau;      // 0 → 1
        for (let k = 0; k < 10; k++) { const ff = Math.max(0, f - k * 0.022), e = 1 - (1 - ff) * (1 - ff), y = lerp(G + 30, s.y, e), x = lerp(s.lx, s.x, e), z = lerp(s.lz, s.z, e); const sz = 1.3 * (1 - k / 10); const i = inst.put(x + Math.sin(k * 2.1 + ff * 30) * 0.4, y, z, sz, sz, sz); col.setRGB(1.0, 0.8, 0.45).multiplyScalar(3.4); inst.m.setColorAt(i, col); }
        continue;
      }
      const life = s.type === 2 ? 2.7 : 2.1; if (tau > life) continue;
      const q = tau / life, ex = 1 - Math.exp(-tau * (s.type === 2 ? 2.2 : 3.2)), fade = Math.pow(1 - q, 1.5), grav = (s.type === 2 ? 16 : 7) * tau * tau;
      if (fi < 2 && tau < 0.9) { const fl = flash[fi++]; fl.position.set(s.x, s.y, s.z); fl.color.setRGB(s.col[0], s.col[1], s.col[2]); fl.intensity = 5200 * Math.pow(1 - tau / 0.9, 2); }
      for (let k = 0; k < s.dirs.length; k++) {
        const d = s.dirs[k], r = s.R * ex * d[3], c = (s.type === 3 && d[4] < 0.5) ? s.col2 : s.col, tw = 0.72 + 0.28 * Math.sin(tau * 26 + d[4] * 40), sz = (2.0 - 0.7 * q) * Math.pow(1 - q, 0.55) * (s.type === 2 ? 0.85 : 1) * Math.min(1, 0.35 + tau * 5);
        const i = inst.put(s.x + d[0] * r, s.y + d[1] * r - grav * (0.6 + 0.4 * d[3]), s.z + d[2] * r, sz, sz, sz, d[4] * 6);
        const g = (1.25 + 2.4 * fade) * tw; col.setRGB(c[0] * g + 0.05, c[1] * g + 0.05, c[2] * g + 0.05); if (s.type === 2) col.lerp(gold.setRGB(1.0 * g, 0.75 * g, 0.3 * g), q); inst.m.setColorAt(i, col);
      }
    }
    inst.end();
  });
})();

// ───────── waterfall foam + mist ─────────
(function () {
  let nP = 0, nM = 0; for (const f of FALLS) { f.np = f.cells.length * 5; f.nm = f.cells.length * (f.big ? 5 : 4); nP += f.np; nM += f.nm; }
  const foam = new Inst(nP, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x2a3a3a }), {}), mist = new Inst(nM, stippleMat(0xfff0ea, 0.2), { noAO: true, seed: true });
  updaters.push((t) => {
    foam.begin(); mist.begin(); let idx = 0;
    for (const f of FALLS) {
      for (let j = 0; j < f.np; j++, idx++) {
        const c = f.cells[j % f.cells.length], h = hash3(idx, 5, 1), h2 = hash3(idx, 8, 2), T = h2 < 0.5 ? 2 : 3, a = ((t / T + h) % 1 + 1) % 1, fall = (c[4] + 8) * Math.pow(a, 1.55);
        const out = 0.75 + 1.2 * a + h2 * 0.5, sz = (0.5 + 0.45 * h2) * (1 - 0.5 * a * a);
        foam.put(c[0] + 0.5 + c[2] * out + (h - 0.5) * 0.8, 0.6 - fall, c[1] + 0.5 + c[3] * out + (h2 - 0.5) * 0.8, sz, sz * (2.2 + 3.5 * a), sz, Math.atan2(c[2], c[3]));
      }
      for (let j = 0; j < f.nm; j++, idx++) {
        const c = f.cells[j % f.cells.length], h = hash3(idx, 2, 7), h2 = hash3(idx, 4, 3), T = h2 < 0.5 ? 3 : 4, a = ((t / T + h) % 1 + 1) % 1, env = Math.sin(Math.PI * a), sz = (2.2 + 6.5 * a) * (0.35 + 0.65 * env) * (f.big ? 1 : 0.6);
        mist.put(c[0] + c[2] * (2 + 9 * a) + (h - 0.5) * 7, -c[4] + 6 - 14 * (1 - a) * h2 + 12 * a * a, c[1] + c[3] * (2 + 9 * a) + (h2 - 0.5) * 7, sz, sz, sz, h * 6 + a, a * 2, 0);
      }
    }
    foam.end(); mist.end();
  });
})();

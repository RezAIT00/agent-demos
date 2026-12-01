/* =====================================================================
   Shared props: roads that follow lanes, birds, boats, small houses.
   ===================================================================== */
/* a ribbon road following a Lane, with kerbs, markings and pillars where elevated */
function road(b, lane, width, { ground = null, color = 0x34363c, mat = M.ASPHALT, lines = true, rail = false, pillar = 0, lineCol = 0xe8e2cc, centerCol = 0xe7b43a, y = 0, step = 1.2 } = {}) {
  const n = Math.max(2, Math.ceil(lane.len / step));
  const L = [], R = [], pts = [];
  const p = V3();
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * lane.len * (lane.closed ? 1 : 0.99999);
    const yaw = lane.frame(s, p, 0.8);
    const sx = Math.cos(yaw), sz = -Math.sin(yaw);
    pts.push([p.x, p.y + y, p.z, sx, sz, s]);
    L.push([p.x + sx * width / 2, p.y + y, p.z + sz * width / 2]);
    R.push([p.x - sx * width / 2, p.y + y, p.z - sz * width / 2]);
  }
  b.set(color, mat, 0); b.grid([R, L], false, true);
  const elevated = pts.some((q) => ground && q[1] - ground(q[0], q[2]) > 0.8);
  if (elevated) {
    b.set(0x9a948a, M.STONE, 0);
    const d = 0.35;
    const L2 = L.map((q) => [q[0], q[1] - d, q[2]]), R2 = R.map((q) => [q[0], q[1] - d, q[2]]);
    b.grid([L, L2], false, true); b.grid([R2, R], false, true); b.grid([L2, R2], false, true);
  }
  for (let i = 0; i < n; i++) {
    const a = pts[i], c = pts[i + 1];
    if (lines && i % 2 === 0) { b.set(lineCol, M.PLAIN); if (width > 2.4) { for (const o of [width * 0.24, -width * 0.24]) b.beam([a[0] + a[3] * o, a[1] + 0.025, a[2] + a[4] * o], [c[0] + c[3] * o, c[1] + 0.025, c[2] + c[4] * o], 0.055, 0.02); } }
    if (lines && centerCol !== null) { b.set(centerCol, M.PLAIN); b.beam([a[0], a[1] + 0.025, a[2]], [c[0], c[1] + 0.025, c[2]], 0.06, 0.02); }
    const high = ground && a[1] - ground(a[0], a[2]) > 0.8;
    if (rail || high) {
      b.set(0xb9b3a6, M.STONE);
      for (const s of [1, -1]) b.beam([a[0] + a[3] * s * width / 2, a[1] + 0.18, a[2] + a[4] * s * width / 2], [c[0] + c[3] * s * width / 2, c[1] + 0.18, c[2] + c[4] * s * width / 2], 0.12, 0.3);
    }
    if (pillar && high && i % pillar === 0) {
      const gy = ground(a[0], a[2]);
      b.set(0xa39d92, M.STONE); b.cyl(0.34, 0.3, a[1] - gy - 0.3, 8, a[0], gy, a[2]);
      b.push(); b.at(a[0], a[1] - 0.46, a[2]); b.ry(Math.atan2(c[0] - a[0], c[2] - a[2])); b.box(width * 0.85, 0.28, 0.6); b.pop();
    }
  }
}

/* small flapping birds: flock circling a centre */
function birdGeo() {
  const b = new MB(true);
  b.slot(1).set(WHITE, M.PLAIN); b.part(0, 0, 0, 0); b.sphere(0.07, 6, 4, 0, 0, 0, 0.6, 0.5, 2.0);
  for (const s of [1, -1]) { b.part(s > 0 ? 4 : 5, s * 0.03, 0, 0); b.tri([s * 0.03, 0, 0.09], [s * 0.42, 0, -0.04], [s * 0.03, 0, -0.07]); b.tri([s * 0.03, 0, 0.09], [s * 0.03, 0, -0.07], [s * 0.42, 0, -0.04]); }
  return b.geo();
}
function flocks(world, list, color = 0x222222) {
  const total = list.reduce((a, f) => a + f.n, 0);
  const t = new Troupe(world, birdGeo(), total, { cast: false });
  const rng = new RNG(991 + world.index);
  for (const f of list) {
    for (let k = 0; k < f.n; k++) {
      const ox = rng.range(-3, 3), oy = rng.range(-1.2, 1.2), oa = rng.range(-0.22, 0.22);
      t.add({ mode: 30, phase: rng.r() * 6, speed: rng.range(9, 13), c1: color, s: rng.range(0.8, 1.2) * (f.s || 1), move: (time, o) => {
        const a = f.a + time * f.w + oa;
        o.x = f.c[0] + Math.sin(a) * (f.r + ox); o.z = f.c[2] + Math.cos(a) * (f.r + ox); o.y = f.c[1] + oy + Math.sin(time * 1.3 + k) * 0.35;
        o.yaw = a + (f.w > 0 ? Math.PI / 2 : -Math.PI / 2); o.roll = f.w > 0 ? -0.2 : 0.2;
      } });
    }
  }
  return t;
}

/* boats on water */
function boatGeo(kind) {
  const b = new MB();
  const hull = (len, wdt, h, col) => {
    const rows = [];
    for (let j = 0; j <= 3; j++) {
      const u = j / 3; const row = [];
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * TAU; const x = Math.sin(a), z = Math.cos(a);
        const taper = z > 0 ? 1 - Math.pow(z, 3) * 0.9 : 1 - Math.pow(-z, 8) * 0.4;
        row.push([x * (wdt / 2) * taper * (0.55 + 0.45 * u), u * h, z * (len / 2) * (0.88 + 0.12 * u)]);
      }
      rows.push(row);
    }
    b.set(col, M.GLOSS); b.grid(rows, false, true);
    b.set(0x9a6b42, M.WOOD);
    for (let i = 0; i < 24; i++) b.tri([0, h * 0.94, 0], rows[3][i], rows[3][i + 1]);
  };
  if (kind === 'sail') { hull(2.6, 0.85, 0.34, 0xf4f1e8); b.set(0xd9d5cc, M.METAL); b.cyl(0.03, 0.02, 3.0, 5, 0, 0.3, 0.15); b.set(0xfaf6ec, M.CLOTH); const m = [0, 3.2, 0.15]; b.tri([0, 0.6, 0.18], [0, 0.62, 1.25], m); b.tri([0, 0.62, 1.25], [0, 0.6, 0.18], m); b.tri([0.02, 0.6, 0.1], m, [0.28, 0.65, -1.0]); b.tri(m, [0.02, 0.6, 0.1], [0.28, 0.65, -1.0]); }
  else if (kind === 'speed') { hull(2.2, 0.8, 0.32, 0xf0f2f5); b.set(0x14202c, M.DARKGLASS); b.box(0.5, 0.18, 0.5, 0, 0.4, 0.05); b.set(0xc03828, M.GLOSS); b.box(0.82, 0.05, 1.7, 0, 0.25, -0.1); }
  else { hull(5.4, 1.6, 0.55, 0x2c3a55); b.set(0xeae6dc, M.FACADE); b.box(1.2, 0.55, 3.0, 0, 0.82, -0.2); b.set(0xd5d0c4, M.PLAIN); b.box(1.35, 0.07, 3.2, 0, 1.13, -0.2); b.set(0xffd9a0, M.WINDOW, 1.2); b.box(1.23, 0.2, 2.8, 0, 0.88, -0.2); b.set(0xb9402c, M.GLOSS); b.cyl(0.17, 0.15, 0.55, 8, 0, 1.15, -0.9); }
  return b.geo();
}
function wake(world, rng, lane, speed, s0, n = 60, size = 0.28) {
  const g = new Glows(world, n, { flat: true, order: 11 });
  const ids = []; for (let k = 0; k < n; k++) ids.push(g.add(0, -90, 0, size, 0xcfe0e8, 0.16));
  const p = V3();
  world.onUpdate((t) => {
    for (let k = 0; k < n; k++) {
      const lag = (k / n) * 7 + 0.9; const s = s0 + speed * t - lag * Math.sign(speed);
      const yaw = lane.frame(mod(s, lane.len), p); const off = (k % 2 ? 1 : -1) * (0.15 + lag * 0.17) + Math.sin(k * 7.1 + t * 3) * 0.08;
      g.pos(ids[k], p.x + Math.cos(yaw) * off, p.y + 0.06, p.z - Math.sin(yaw) * off);
      g.size(ids[k], size * (0.7 + lag * 0.34)); const f = (1 - k / n) * (0.07 + 0.05 * hash2i(k, 7)); g.color(ids[k], 0.8 * f, 0.9 * f, f);
    }
    g.touch(true, true);
  });
}

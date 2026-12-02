// build an independently animated sub-assembly
function rig(fn, parent, tess = 0) {
  const b = new Builder();
  fn(b);
  const g = b.build(MATS, { tess });
  if (parent) parent.add(g);
  return g;
}

// ── lamppost with swinging lantern ───────────────────────────────────────────
function buildLamp(B, village) {
  reseed(707);
  const { x, z } = PLACE.lamp;
  const y = gy(x, z) - 0.003;
  const M = M4([x, y, z]);
  const iron = 0x15171d;
  B.add('iron', Glathe([[0.0001, 0], [0.019, 0], [0.019, 0.006], [0.0125, 0.01], [0.0075, 0.02], [0.0102, 0.027], [0.0056, 0.034], [0.0044, 0.062], [0.0038, 0.12], [0.0034, 0.176], [0.0001, 0.178]], 20), iron, M);
  for (const h of [0.062, 0.076, 0.14]) B.add('iron', Gtorus(0.0046, 0.0016, 6, 18), iron, mm(M, M4([0, h, 0], [PI / 2, 0, 0])));
  B.add('iron', Gtube([V3(0, 0.168, 0), V3(0.008, 0.187, 0), V3(0.026, 0.192, 0), V3(0.041, 0.184, 0), V3(0.0432, 0.1745, 0)], 0.0023, 24, 6), iron, M);
  B.add('iron', Gtube([V3(0.002, 0.148, 0), V3(0.016, 0.155, 0), V3(0.025, 0.17, 0), V3(0.021, 0.18, 0), V3(0.012, 0.177, 0), V3(0.012, 0.169, 0), V3(0.017, 0.168, 0)], 0.00135, 36, 5), iron, M);
  B.add('iron', Gbox(0.026, 0.0028, 0.0028), iron, mm(M, M4([-0.001, 0.122, 0])));
  for (const s of [-1, 1]) B.add('iron', Gsph(0.0027, 8, 6), iron, mm(M, M4([s * 0.0135 - 0.001, 0.122, 0])));
  B.add('metal', Gsph(0.0048, 12, 8), 0xd9a844, mm(M, M4([0, 0.181, 0])));
  B.add('snow', Gblob(0.0048, 0.0028, 0.0048, { detail: 2, flat: 0.1 }), 0xf4f7ff, mm(M, M4([0, 0.1862, 0])));
  B.add('snow', Gtube([V3(0.006, 0.1875, 0), V3(0.025, 0.1955, 0), V3(0.037, 0.1895, 0)], (u) => 0.0029 * Math.sin(PI * (0.12 + u * 0.76)), 14, 7), 0xf4f7ff, M);
  // a red ribbon tied to the post
  for (const s of [-1, 1]) {
    B.add('gloss', Gtorus(0.0068, 0.0024, 6, 16), 0xc4161c, mm(M, M4([s * 0.0072, 0.108, 0.0042], [0, 0, s * 0.5], [1, 0.6, 1])));
    B.add('gloss', Gbox(0.0045, 0.021, 0.0015), 0xb01218, mm(M, M4([s * 0.005, 0.097, 0.0045], [0, 0, s * 0.38])));
  }
  B.add('gloss', Gsph(0.0036, 8, 6), 0xd8202a, mm(M, M4([0, 0.108, 0.0052])));

  const pivot = new THREE.Group();
  pivot.position.set(x + 0.0432, y + 0.1735, z);
  village.add(pivot);
  rig((b) => {
    b.add('iron', Gtorus(0.0034, 0.001, 6, 16), iron, M4([0, -0.0033, 0]));
    b.add('iron', Gcyl(0.0008, 0.0008, 0.006, 5), iron, M4([0, -0.0085, 0]));
    b.add('iron', Gcone(0.0212, 0.013, 4), iron, M4([0, -0.0165, 0], [0, PI / 4, 0]));
    b.add('iron', Gbox(0.0285, 0.0026, 0.0285, 0.0008), iron, M4([0, -0.0235, 0]));
    const pane = new THREE.CylinderGeometry(0.0148, 0.0105, 0.029, 4, 1, true);
    b.add('glow', pane, new THREE.Color(1.0, 0.56, 0.16).multiplyScalar(3.4), M4([0, -0.039, 0], [0, PI / 4, 0]));
    b.add('glow', Gblob(0.0036, 0.0075, 0.0036, { detail: 2, noise: 0 }), new THREE.Color(1.0, 0.82, 0.5).multiplyScalar(9), M4([0, -0.04, 0.0072]));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const top = V3(sx * 0.0108, -0.0245, sz * 0.0108), bot = V3(sx * 0.0077, -0.0538, sz * 0.0077);
      b.add('iron', Gcyl(0.00105, 0.00105, top.distanceTo(bot), 5), iron, M4Between(bot, top));
    }
    for (let k = 0; k < 4; k++) {
      const R = M4([0, 0, 0], [0, k * PI / 2, 0]);
      b.add('iron', Gbox(0.0009, 0.029, 0.0009), iron, mm(R, M4([0, -0.039, 0.0092], [0.12, 0, 0])));
    }
    b.add('iron', Gbox(0.0195, 0.0034, 0.0195, 0.0008), iron, M4([0, -0.0552, 0]));
    b.add('metal', Gsph(0.0034, 10, 8), 0xd9a844, M4([0, -0.0595, 0]));
    b.add('snow', Gblob(0.0118, 0.0046, 0.0118, { detail: 2, flat: 0.1, seed: 3 }), 0xf4f7ff, M4([0, -0.0108, 0]));
  }, pivot);
  PLACE.lamp.pivot = pivot;
  PLACE.lamp.base = y;
  VLIGHTS.lantern = V3(x + 0.0432, y + 0.1335, z);
  collCapsule([x, y, z], [x, y + 0.178, z], 0.006);
  collSphere(x + 0.043, y + 0.155, z, 0.017);
}

// ── wooden footbridge ────────────────────────────────────────────────────────
function buildBridge(B) {
  reseed(808);
  const { x, z } = PLACE.bridge;
  const half = 0.083;
  const ya = gy(x, z - half), yb = gy(x, z + half);
  const yAt = (u) => lerp(ya, yb, u) + Math.sin(PI * u) * 0.033 + 0.0055;
  const zAt = (u) => z - half + u * 2 * half;
  const wood = [0x8b5a30, 0x7a4c27, 0x9a6838, 0x6e4422];
  const N = 15;
  for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N;
    const slope = Math.atan2(yAt(u + 0.02) - yAt(u - 0.02), 0.04 * 2 * half);
    B.add('wood', Gbox(0.0765 + rr(-0.003, 0.004), 0.0062, (2 * half / N) * 0.9, 0.0016, 1), pick(wood), M4([x + rr(-0.0012, 0.0012), yAt(u), zAt(u)], [-slope, rr(-0.025, 0.025), 0]), 0.12);
  }
  const line = (dx, dy, n = 12) => Array.from({ length: n + 1 }, (_, i) => V3(x + dx, yAt(i / n) + dy, zAt(i / n)));
  for (const s of [-1, 1]) {
    B.add('wood', Gtube(line(s * 0.034, -0.0065), 0.0045, 30, 7), 0x5a381c, null);
    for (const u of [0.04, 0.35, 0.65, 0.96]) {
      B.add('wood', Gbox(0.0074, 0.047, 0.0074, 0.0018, 1), 0x6e4422, M4([x + s * 0.0375, yAt(u) + 0.018, zAt(u)]), 0.1);
      B.add('wood', Gsph(0.0052, 10, 8), 0x8b5a30, M4([x + s * 0.0375, yAt(u) + 0.0425, zAt(u)]));
      B.add('snow', Gblob(0.0062, 0.0042, 0.0062, { detail: 2, flat: 0.1, seed: u * 31 + s }), 0xf4f7ff, M4([x + s * 0.0375, yAt(u) + 0.047, zAt(u)]));
    }
    B.add('wood', Gtube(line(s * 0.0375, 0.034), 0.0033, 30, 7), 0x8b5a30, null);
    B.add('wood', Gtube(line(s * 0.0375, 0.017), 0.0021, 30, 6), 0x7a4c27, null);
    B.add('snow', Gtube(line(s * 0.0375, 0.0372, 16), (u) => 0.0031 * (0.65 + 0.7 * vnoise(u * 17 + s, 1.5, 0.5)), 40, 7), 0xf4f7ff, null);
    B.add('snow', Gtube(line(s * 0.0305, 0.0042, 16), (u) => 0.0034 * (0.55 + 0.9 * vnoise(u * 13 - s, 4.5, 0.5)), 40, 7), 0xf4f7ff, null);
  }
  for (let k = 0; k < 3; k++) {
    const u0 = 0.04 + k * 0.307, u1 = u0 + 0.307, um = (u0 + u1) / 2;
    const slope = Math.atan2(yAt(u1) - yAt(u0), (u1 - u0) * 2 * half);
    collBox(M4([x, yAt(um) - 0.002, zAt(um)], [-slope, 0, 0]), 0.04, 0.0055, (u1 - u0) * half);
  }
}

// ── picket fence with a visiting cardinal ────────────────────────────────────
function buildFence(B) {
  reseed(909);
  const runs = [[[-0.556, 0.322], [-0.505, 0.37], [-0.43, 0.396]], [[-0.385, 0.215], [-0.335, 0.245], [-0.285, 0.248]]];
  let perch = null, count = 0;
  for (const run of runs) {
    const curve = new THREE.CatmullRomCurve3(run.map((p) => V3(p[0], 0, p[1])));
    const n = Math.round(curve.getLength() / 0.0152);
    const rail = [[], []];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n);
      const yaw = Math.atan2(-t.z, t.x);
      const y = gy(p.x, p.z);
      const h = 0.04 + rr(-0.0025, 0.0025);
      const lean = rr(-0.06, 0.06);
      B.add('wood', Gbox(0.0068, h, 0.0036, 0.001, 1), 0x8a6844, M4([p.x, y + h / 2 - 0.003, p.z], [0, yaw, lean]), 0.14);
      B.add('wood', Gcone(0.0047, 0.007, 4), 0x8a6844, M4([p.x - lean * h * 0.4, y + h - 0.0005, p.z], [0, yaw + PI / 4, lean], [1, 1, 0.55]));
      B.add('snow', Gblob(0.0052, 0.0034, 0.0038, { detail: 1, flat: 0.2, seed: i }), 0xf4f7ff, M4([p.x - lean * h * 0.45, y + h + 0.0028, p.z], [0, yaw, 0]));
      rail[0].push(V3(p.x, y + 0.012, p.z)); rail[1].push(V3(p.x, y + 0.028, p.z));
      if (count === 0 && i === Math.round(n * 0.68)) { perch = V3(p.x, y + h + 0.0045, p.z); }
    }
    count++;
    for (const r of rail) {
      B.add('wood', Gtube(r, 0.0022, n * 3, 5), 0x70502f, null);
      B.add('snow', Gtube(r.map((v) => v.clone().add(V3(0, 0.0024, 0))), (u) => 0.0019 * (0.4 + vnoise(u * 23, 0.5, 7.5)), n * 3, 5), 0xf4f7ff, null);
    }
  }
  PLACE.perch = perch;
}
function buildCardinal(village) {
  const bird = new THREE.Group();
  bird.position.copy(PLACE.perch);
  village.add(bird);
  const red = 0xc4161a, dk = 0x7e0d10;
  const g = meshSDF([
    { a: [0, 0.0098, -0.001], s: [0.0074, 0.0082, 0.0105], c: red },
    { a: [0, 0.0182, 0.0068], r: 0.0061, c: red, k: 0.003 },
    { a: [0, 0.022, 0.0062], b: [0, 0.0292, 0.001], ra: 0.0031, rb: 0.0005, c: red, k: 0.0022 },
    { a: [0, 0.0172, 0.0115], r: 0.0033, c: 0x130b0b, k: 0.001 },
    { a: [0, 0.0172, 0.0132], b: [0, 0.0163, 0.0172], ra: 0.0022, rb: 0.0004, c: 0xf08a1c, k: 0.0007 },
    { a: [0, 0.009, -0.008], b: [0, 0.0045, -0.023], ra: 0.0034, rb: 0.0018, c: dk, k: 0.003 },
    { a: [0.0064, 0.0102, -0.0028], s: [0.0023, 0.0054, 0.0088], c: dk, k: 0.0012 },
    { a: [-0.0064, 0.0102, -0.0028], s: [0.0023, 0.0054, 0.0088], c: dk, k: 0.0012 },
  ], 0.00115, { blend: 0.0006 });
  rig((b) => {
    b.add('fur', g, null, null);
    for (const s of [-1, 1]) {
      b.add('gloss', Gsph(0.00135, 8, 6), 0x050505, M4([s * 0.0043, 0.0192, 0.0103]));
      b.add('glow', Gsph(0.0004, 5, 4), new THREE.Color(1.6, 1.6, 1.8), M4([s * 0.0048, 0.0197, 0.0113]));
      b.add('iron', Gcyl(0.00055, 0.00055, 0.006, 4), 0x5a3418, M4([s * 0.0028, 0.002, 0]));
    }
  }, bird);
  bird.rotation.y = 0.65;
  ANIM.push((t) => {
    const k = Math.floor(t / 1.35), f = clamp((t / 1.35 - k) * 5, 0, 1);
    const look = (i) => 0.65 + (hash3(i, 7, 3) - 0.5) * 1.3;
    bird.rotation.y = lerp(look(k - 1), look(k), f * f * (3 - 2 * f));
    bird.rotation.x = 0.05 * Math.sin(t * 2.3);
  });
}

// ── snowman ──────────────────────────────────────────────────────────────────
function buildSnowman(B, village) {
  reseed(1010);
  const { x, z } = PLACE.snowman;
  const y = gy(x, z) - 0.005;
  const M = M4([x, y, z], [0, 0.28, 0]);
  B.add('snow', Gblob(0.0445, 0.041, 0.0445, { detail: 4, noise: 0.07, freq: 3, flat: 0.86, seed: 1 }), 0xf4f7ff, mm(M, M4([0, 0.036, 0])));
  B.add('snow', Gblob(0.0322, 0.0305, 0.0315, { detail: 4, noise: 0.07, freq: 3, seed: 2 }), 0xf6f9ff, mm(M, M4([0, 0.0905, 0])));
  B.add('snow', Gblob(0.0232, 0.0224, 0.0228, { detail: 4, noise: 0.055, freq: 3, seed: 3 }), 0xf8faff, mm(M, M4([0, 0.1355, 0])));
  const coal = (px, py, pz, r) => B.add('gloss', Gblob(r, r, r * 0.8, { detail: 1, noise: 0.35, seed: px * 900 + py * 70 }), 0x101014, mm(M, M4([px, py, pz])));
  for (const s of [-1, 1]) coal(s * 0.0078, 0.1425, 0.0212, 0.0033);
  for (let i = 0; i < 6; i++) { const a = -0.62 + (i / 5) * 1.24; coal(Math.sin(a) * 0.0118, 0.1285 - Math.cos(a) * 0.0042 + 0.0016, 0.0213 - a * a * 0.0042, 0.00165); }
  coal(0, 0.104, 0.0298, 0.0036); coal(0, 0.0905, 0.0322, 0.0038); coal(0, 0.0765, 0.0292, 0.0036);
  // carrot
  const carrot = new THREE.ConeGeometry(0.0048, 0.03, 14, 9);
  const cp = carrot.attributes.position;
  for (let i = 0; i < cp.count; i++) { const u = cp.getY(i) / 0.03 + 0.5; const k = 1 + 0.09 * Math.sin(u * 42); cp.setX(i, cp.getX(i) * k + Math.sin(u * PI) * 0.0006); cp.setZ(i, cp.getZ(i) * k); }
  carrot.computeVertexNormals();
  B.add('gloss2', carrot, 0xe8701a, mm(M, M4([0.0006, 0.135, 0.036], [PI / 2 + 0.09, 0, -0.06])));
  // knitted scarf
  const knit = (geo, along) => paintBy(geo, (c, px, py, pz) => {
    const q = along(px, py, pz);
    const band = Math.floor(q * 1);
    c.set(((band % 4) + 4) % 4 === 0 ? 0xeee4cc : ((band % 4) + 4) % 4 === 2 ? 0x1f5c3a : 0xb3141c);
    const rib = 0.86 + 0.28 * Math.abs(Math.sin(q * 9.5 + px * 1900));
    c.multiplyScalar(rib);
  });
  const sc = new THREE.TorusGeometry(0.0206, 0.0063, 16, 120);
  const sp = sc.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const a = Math.atan2(sp.getY(i), sp.getX(i)), k = 0.0006 * Math.sin(a * 62 + Math.atan2(sp.getZ(i), Math.hypot(sp.getX(i), sp.getY(i)) - 0.0206) * 5);
    const l = Math.hypot(sp.getX(i), sp.getY(i));
    sp.setXYZ(i, sp.getX(i) * (1 + k / l), sp.getY(i) * (1 + k / l), sp.getZ(i) * 1.12 + k);
  }
  sc.computeVertexNormals();
  knit(sc, (px, py) => Math.atan2(py, px) * 5.1);
  B.add('cloth', sc, null, mm(M, M4([0, 0.1165, 0], [PI / 2 - 0.08, 0, 0])));
  const tails = new THREE.Group();
  tails.position.set(0, 0.1165, 0);
  const holder = new THREE.Group();
  holder.position.set(x, y, z); holder.rotation.y = 0.28;
  holder.add(tails); village.add(holder);
  rig((b) => {
    for (const [ox, len, tilt, zz] of [[-0.0125, 0.058, -0.16, 0.0315], [-0.0035, 0.047, 0.07, 0.034]]) {
      const tail = Gsurf((u, v, o) => {
        const w = 0.0062 + v * 0.0016;
        o.set(ox + (u - 0.5) * 2 * w + tilt * v * len, -v * len + 0.001, lerp(0.0215, zz, Math.min(v * 3, 1)) + Math.sin(v * 5) * 0.0022 + Math.sin(u * PI) * 0.0016 + Math.sin(u * 38) * 0.00045 - v * v * 0.003);
      }, 24, 40, true);
      knit(tail, (px, py) => -py * 200);
      b.add('cloth', tail, null, null);
      for (let k = 0; k < 8; k++) {
        const u = k / 7;
        b.add('cloth', Gcyl(0.00062, 0.0004, 0.0085, 4), 0xb3141c, M4([ox + (u - 0.5) * 0.0145 + tilt * len, -len - 0.0032, zz + Math.sin(5) * 0.0022 - 0.003], [0, 0, (u - 0.5) * 0.35]));
      }
    }
    b.add('cloth', Gblob(0.0082, 0.007, 0.0062, { detail: 2, noise: 0.18 }), 0xb3141c, M4([-0.0085, -0.0015, 0.0235]));
  }, tails);
  ANIM.push((t, s) => { tails.rotation.z = Math.sin(t * 1.4) * 0.035 + (s ? s.swayX * 0.5 : 0); tails.rotation.x = Math.sin(t * 1.9 + 1) * 0.035 - Math.abs(s ? s.swayZ * 0.4 : 0); });
  // top hat
  const HM = mm(M, M4([0.002, 0.1545, -0.001], [-0.07, 0, -0.2]));
  B.add('cloth', Gcyl(0.0228, 0.0228, 0.0033, 32), 0x17171d, HM);
  B.add('cloth', Gcyl(0.0152, 0.0142, 0.026, 32), 0x17171d, mm(HM, M4([0, 0.0145, 0])));
  B.add('gloss', Gcyl(0.01485, 0.01465, 0.0065, 32), 0xb3141c, mm(HM, M4([0, 0.0058, 0])));
  for (let k = 0; k < 3; k++) B.add('matte', Gsph(0.0034, 8, 6), 0x1f5c2c, mm(HM, M4([0.0125 + k * 0.001, 0.0072 + (k - 1) * 0.002, 0.0095 - k * 0.003], [0, 0.7, (k - 1) * 0.8], [1.5, 0.6, 0.35])));
  for (let k = 0; k < 3; k++) B.add('gloss', Gsph(0.0021, 8, 6), 0xd0151c, mm(HM, M4([0.0122 - k * 0.0006, 0.0058 + (k % 2) * 0.002, 0.012 - k * 0.0016])));
  B.add('snow', Gblob(0.0148, 0.0052, 0.0148, { detail: 3, noise: 0.2, flat: 0.15, seed: 9 }), 0xf6f9ff, mm(HM, M4([0, 0.029, 0])));
  // twig arms
  const twig = (pts, r) => B.add('bark', Gtube(pts.map((p) => V3(...p)), (u) => r * (1 - u * 0.55), 14, 5), 0x4a2e18, M);
  twig([[-0.027, 0.098, 0], [-0.052, 0.108, 0.006], [-0.072, 0.128, 0.009]], 0.0026);
  twig([[-0.06, 0.1155, 0.0075], [-0.074, 0.115, 0.012], [-0.082, 0.118, 0.014]], 0.0015);
  twig([[-0.067, 0.1225, 0.0082], [-0.068, 0.137, 0.006]], 0.0013);
  twig([[0.027, 0.097, 0], [0.05, 0.09, 0.012], [0.071, 0.094, 0.018]], 0.0026);
  twig([[0.06, 0.0915, 0.0148], [0.068, 0.103, 0.016]], 0.0015);
  twig([[0.063, 0.0918, 0.0156], [0.076, 0.084, 0.02]], 0.0013);
  const c = V3(x, y, z);
  collSphere(c.x, c.y + 0.036, c.z, 0.043); collSphere(c.x, c.y + 0.09, c.z, 0.031); collSphere(c.x, c.y + 0.136, c.z, 0.023); collSphere(c.x, c.y + 0.166, c.z, 0.017);
}

// ── zig-zagging string lights ────────────────────────────────────────────────
function buildStringLights(B) {
  reseed(1111);
  const cm = PLACE.cottage.M, hm = PLACE.chapel.M;
  const pole = (x, z, h) => {
    const y = gy(x, z) - 0.006;
    B.add('wood', Gcyl(0.0034, 0.0052, h, 8), 0x5a3a20, M4([x, y + h / 2, z]));
    B.add('snow', Gblob(0.0052, 0.0044, 0.0052, { detail: 2, flat: 0.1 }), 0xf4f7ff, M4([x, y + h + 0.002, z]));
    B.add('gloss', Gtorus(0.0046, 0.0016, 6, 14), 0xc4161c, M4([x, y + h * 0.84, z], [PI / 2, 0, 0]));
    collCapsule([x, y, z], [x, y + h, z], 0.005);
    return V3(x, y + h - 0.006, z);
  };
  const pL = pole(-0.588, 0.258, 0.225), pR = pole(0.438, 0.205, 0.235), pB = pole(-0.035, -0.095, 0.245);
  const cL = V3(-0.196, 0.374, 0).applyMatrix4(cm), cR = V3(0.196, 0.374, 0).applyMatrix4(cm), cF = V3(0.182, 0.176, 0.156).applyMatrix4(cm);
  const tw = V3(-0.05, 0.232, 0.112 + 0.036 + 0.052).applyMatrix4(hm), tr = V3(0.056, 0.236, 0.112 + 0.036 + 0.044).applyMatrix4(hm);
  const lp = V3(PLACE.lamp.x, PLACE.lamp.base + 0.164, PLACE.lamp.z);
  const runs = [[pL, cL, 0.05], [cR, tw, 0.034], [tr, pR, 0.052], [cF, lp, 0.026], [cR, pB, 0.04]];
  const palette = [0xffd28a, 0xff3a2c, 0x49e06c, 0xffd28a, 0x4a94ff, 0xffa81e];
  let k = 0;
  for (const [a, b, sag] of runs) {
    const pt = (u) => V3().lerpVectors(a, b, u).add(V3(0, -sag * 4 * u * (1 - u), 0));
    const pts = Array.from({ length: 17 }, (_, i) => pt(i / 16));
    B.add('iron', Gtube(pts, 0.00095, 48, 4), 0x0e1a14, null);
    const len = a.distanceTo(b) + sag;
    const n = Math.max(3, Math.round(len / 0.0285));
    for (let i = 1; i < n; i++) {
      const p = pt(i / n);
      B.add('iron', Gcyl(0.002, 0.002, 0.0045, 6), 0x102418, M4([p.x, p.y - 0.0028, p.z]));
      BULBS.push({ p: p.clone().add(V3(0, -0.0083, 0)), color: COL(palette[k % palette.length]), phase: RND() * TAU, rate: rr(1.2, 3.4), size: 0.0055, group: 'string' });
      k++;
    }
  }
}

// bulbs are instanced so each can twinkle on its own
function buildBulbs(village) {
  const geo = new THREE.SphereGeometry(1, 10, 8);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y * 1.38); const k = 1 - Math.max(0, y) * 0.32; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  geo.computeVertexNormals();
  colorize(geo, 0xffffff);
  const mesh = new THREE.InstancedMesh(geo, sgGlow({}), BULBS.length);
  mesh.frustumCulled = false;
  BULBS.forEach((b, i) => { mesh.setMatrixAt(i, M4([b.p.x, b.p.y, b.p.z], [0, 0, 0], b.size)); mesh.setColorAt(i, b.color); });
  village.add(mesh);
  const tmp = new THREE.Color();
  ANIM.push((t) => {
    for (let i = 0; i < BULBS.length; i++) {
      const b = BULBS[i];
      const s = Math.sin(t * b.rate + b.phase);
      const tw = 0.7 + 0.3 * s + 0.35 * Math.pow(Math.max(0, Math.sin(t * b.rate * 0.53 + b.phase * 2.7)), 18);
      tmp.copy(b.color).multiplyScalar((b.group === 'xmas' ? 4.6 : 6.0) * tw);
      tmp.r += 0.05; tmp.g += 0.03;
      mesh.setColorAt(i, tmp);
    }
    mesh.instanceColor.needsUpdate = true;
  });
}

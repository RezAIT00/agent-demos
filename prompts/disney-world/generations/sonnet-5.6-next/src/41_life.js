// ───────────────────────────── guests ─────────────────────────────
const SHIRTS = [0xff3b4e, 0x2f8cff, 0xffd02a, 0x35c46a, 0xff6fb7, 0xffffff, 0x9a5cf0, 0xff8a1e, 0x1fc9c4, 0xe8e0d0, 0x3a4a9a, 0xd62f8a];
const BALLOON_COLS = [0xff2e46, 0xffcc12, 0x2a9bff, 0x3ad15a, 0xff63c0, 0xa45bff, 0xff8718, 0x22d6d0];
const GUEST_LOOKS = [
  { skin: 0xf2c4a0, pants: 0x30406a, hair: 0x4a2c18 },
  { skin: 0xd59a70, pants: 0xcdb892, hair: 0x201610 },
  { skin: 0x8e5c3c, pants: 0x2e2e38, hair: 0x14100c },
  { skin: 0xf6d0b0, pants: 0x4f77b8, hair: 0xd9a84a },
  { skin: 0xe9b48c, pants: 0x7a3a3a, hair: 0x7a4420 },
  { skin: 0xb87c54, pants: 0x6a7a52, hair: 0xe8e0d4 },
];
function guestVox(look, i) {
  const v = new Vox(0.29);
  v.box(-1, 0, -1, 1, 3, 0, look.pants); v.box(-1, 0, 1, 1, 3, 2, look.pants);
  v.box(-1, 3, -1, 1, 6, 2, 0xffffff, M.TINT);
  v.box(0, 3, -2, 1, 6, -1, 0xd8d8d8, M.TINT); v.box(0, 3, 2, 1, 6, 3, 0xd8d8d8, M.TINT);
  v.set(0, 2, -2, look.skin); v.set(0, 2, 2, look.skin);
  v.box(-1, 6, 0, 1, 8, 2, look.skin); v.box(-1, 6, -1, 1, 8, 0, look.skin);
  v.box(-1, 8, -1, 1, 9, 2, i % 3 === 1 ? 0xffffff : look.hair, i % 3 === 1 ? M.TINT : 0);
  v.box(-2, 6, -1, -1, 9, 2, look.hair);
  if (i % 3 === 1) v.box(1, 8, -1, 2, 9, 2, 0xffffff, M.TINT);
  return v;
}

const bridgeDeck = (x, z) => {
  const vz = (z - CASTLE.z) / CS_S, vx = x / CS_S;
  if (Math.abs(vx) > 9 || vz < 33 || vz > 56) return 0;
  return Math.max(1, Math.round(lerp(6, 1, smooth(36, 52, vz)))) * CS_S;
};
const walkable = (x, z) => isLandCell(Math.floor(x), Math.floor(z)) && !isWaterCell(Math.floor(x), Math.floor(z)) && maskAt(x, z) !== 3;

function buildGuests() {
  const rng = makeRng(1200);
  const guests = [];
  const add = (x, z, tx, tz, A, B, o = {}) => {
    const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    if (!o.force) {
      for (const [a, b] of [[A, 0], [-A, 0], [0, B], [0, -B], [0, 0]]) if (!walkable(x + tx * a - tz * b, z + tz * a + tx * b)) return false;
    }
    guests.push({ x, z, tx, tz, A, B, k: o.k ?? 1, ph: rng(), y: o.y, face: o.face, size: rng.chance(0.2) ? rng.range(0.66, 0.78) : rng.range(0.94, 1.1), look: rng.int(0, 5), shirt: rng.pick(SHIRTS), balloon: rng.chance(0.14) ? rng.pick(BALLOON_COLS) : null, stroller: false });
    const g = guests[guests.length - 1];
    if (g.size > 0.9 && !g.balloon && !o.still && rng.chance(0.09)) g.stroller = true;
    return true;
  };
  const fill = (n, gen) => { let made = 0; for (let i = 0; i < n * 8 && made < n; i++) if (gen()) made++; };

  // parade crowds lining both kerbs of Main Street
  for (const s of [-1, 1])
    for (let z = 38; z < 89; z += 1.6) {
      if (rng.chance(0.34)) continue;
      add(s * rng.range(6.2, 7.0), z + rng.range(-0.4, 0.4), 0, 1, 0.12, 0.05, { force: true, still: true, k: rng.int(4, 8), face: s > 0 ? Math.PI : 0 });
    }
  fill(34, () => add((rng.chance(0.5) ? -1 : 1) * rng.range(7.4, 8.2), rng.range(41, 83), 0, 1, rng.range(1.6, 3.6), 0.3, { force: true }));
  // hub
  fill(74, () => { const a = rng.range(0, TAU), r = rng.range(5.4, 14.6); const x = HUB.x + Math.cos(a) * r, z = HUB.z + Math.sin(a) * r; if (Math.abs(x) < 5.4 && z > 25) return false; if (z < 25.8 && z > 19 && x < -3) return false; return add(x, z, -Math.sin(a), Math.cos(a), rng.range(0.6, 2.6), rng.range(0.2, 0.8)); });
  // castle bridge
  fill(22, () => { const x = rng.range(-3.6, 3.6), z = rng.range(-2.2, 9); return add(x, z, 0, 1, rng.range(0.5, 1.7), 0.25, { force: true, y: 'bridge' }); });
  // paths, weighted by length
  for (const P of PATHS) for (let s = 0; s + 1 < P.p.length; s++) {
    const [ax, az] = P.p[s], [bx, bz] = P.p[s + 1];
    const L = Math.hypot(bx - ax, bz - az);
    fill(Math.round(L / 5.2), () => { const u = rng(), o = rng.range(-0.6, 0.6) * P.w; return add(ax + (bx - ax) * u - ((bz - az) / L) * o, az + (bz - az) * u + ((bx - ax) / L) * o, bx - ax, bz - az, rng.range(1.2, 3.4), rng.range(0.15, 0.55)); });
  }
  // plazas
  const ring = (cx, cz, r0, r1, n) => fill(n, () => { const a = rng.range(0, TAU), r = rng.range(r0, r1); return add(cx + Math.cos(a) * r, cz + Math.sin(a) * r, -Math.sin(a), Math.cos(a), rng.range(0.5, 2.4), rng.range(0.2, 0.8)); });
  ring(SM.x, SM.z, 24.5, 28, 44);
  ring(SE.x, SE.z, 22, 28, 46);
  ring(-122, -12, 3, 13, 22);
  ring(88, 84, 21.5, 26, 18);
  ring(WSL.x, WSL.z, WSL.rx + 1.2, WSL.rx + 4.6, 48);
  ring(47, 26, 6, 9.5, 12);
  fill(34, () => add(rng.range(-21, 21), rng.range(86.5, 92.5), 1, rng.range(-0.3, 0.3), rng.range(0.4, 2), 0.35, { force: true }));
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) add(s * rng.range(6.5, 14), rng.range(101.2, 102.4), 1, 0, 0.35, 0.1, { force: true, still: true, y: 1 });
  fill(16, () => add(rng.range(-16, -4), rng.range(30, 34), 1, 0.2, rng.range(0.4, 1.4), 0.3));

  const byLook = GUEST_LOOKS.map(() => []);
  guests.forEach((g) => byLook[g.look].push(g));
  const meshes = byLook.map((list, i) => {
    const m = voxInstanced(guestVox(GUEST_LOOKS[i], i), list.length, tintArray(list.map((g) => g.shirt)), { origin: [0, 0, 0.5] });
    scene.add(m);
    return m;
  });
  const ballooners = guests.filter((g) => g.balloon);
  const bv = new Vox(0.29);
  bv.ellipsoid(0.5, 1, 0.5, 2.2, 2.6, 2.2, 0xffffff, M.TINT);
  bv.set(0, -2, 0, 0xcccccc, M.TINT);
  const balloons = voxInstanced(bv, ballooners.length, tintArray(ballooners.map((g) => g.balloon)), { origin: [0.5, -0.0, 0.5], cast: false });
  scene.add(balloons);
  const strings = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 1, 0.07), new THREE.MeshBasicMaterial({ color: 0xd8d0e0 }), ballooners.length);
  strings.frustumCulled = false;
  scene.add(strings);
  const pushers = guests.filter((g) => g.stroller);
  const sv = new Vox(0.26);
  sv.box(-2, 2, -2, 3, 5, 2, 0xffffff, M.TINT);
  sv.box(-2, 5, -2, 0, 8, 2, 0xdddddd, M.TINT);
  for (const x of [-2, 2]) for (const z of [-2, 1]) sv.box(x, 0, z, x + 1, 2, z + 1, 0x26222c);
  sv.box(-4, 6, -2, -3, 7, 2, 0x50505c); sv.line([-3.5, 6, 0], [-2, 4, 0], 0x50505c);
  sv.box(1, 5, -1, 2, 6, 1, 0xf2c4a0);
  const strollers = voxInstanced(sv, pushers.length, tintArray(pushers.map((_, i) => BALLOON_COLS[(i * 3) % 8])), {});
  scene.add(strollers);

  const state = (g, t, out) => {
    const w = TAU * ((t / T_LOOP) * g.k + g.ph);
    const s = Math.sin(w), c = Math.cos(w);
    out.x = g.x + g.tx * g.A * s - g.tz * g.B * c;
    out.z = g.z + g.tz * g.A * s + g.tx * g.B * c;
    const vx = g.tx * g.A * c + g.tz * g.B * s, vz = g.tz * g.A * c - g.tx * g.B * s;
    out.ry = g.face !== undefined ? g.face + 0.45 * Math.sin(w * 0.5 * 2) : Math.atan2(-vz, vx);
    const walking = g.face === undefined;
    const hop = walking ? Math.abs(Math.sin(TAU * ((t / T_LOOP) * 24 + g.ph * 3))) * 0.13 : Math.max(0, Math.sin(TAU * ((t / T_LOOP) * (10 + g.k) + g.ph))) ** 3 * 0.34;
    out.y = (g.y === 'bridge' ? bridgeDeck(out.x, out.z) : g.y !== undefined ? g.y : groundY(out.x, out.z)) + hop;
    return out;
  };
  const s = {};
  onFrame((t) => {
    byLook.forEach((list, i) => {
      list.forEach((g, j) => { state(g, t, s); setInstance(meshes[i], j, s.x, s.y, s.z, s.ry, g.size); });
      meshes[i].instanceMatrix.needsUpdate = true;
    });
    ballooners.forEach((g, i) => {
      state(g, t, s);
      const sx = 0.34 * cyc(t, 2, g.ph), sz = 0.28 * cyc(t, 3, g.ph * 2);
      const top = 4.3 + g.ph * 1.2;
      setInstance(balloons, i, s.x + sx, s.y + top, s.z + sz, 0, 1.12);
      _obj.position.set(s.x + sx * 0.5, s.y + (1.4 + top) * 0.5 - 0.2, s.z + sz * 0.5);
      _obj.rotation.set(sz / (top - 1.4), 0, -sx / (top - 1.4));
      _obj.scale.set(1, top - 1.7, 1);
      _obj.updateMatrix();
      strings.setMatrixAt(i, _obj.matrix);
    });
    pushers.forEach((g, i) => { state(g, t, s); setInstance(strollers, i, s.x + Math.cos(s.ry) * 1.15, s.y, s.z - Math.sin(s.ry) * 1.15, s.ry, 1); });
    balloons.instanceMatrix.needsUpdate = strings.instanceMatrix.needsUpdate = strollers.instanceMatrix.needsUpdate = true;
  });
  window.__guests = guests.length;
}

// ───────────────────────────── Main Street parade ─────────────────────────────
function buildParade() {
  const route = new Path([[-34.5, 0, 22.5], [-28, 0, 22.4], [-18, 0, 22.2], [-9, 0, 25], [-3, 0, 31], [0, 0, 39], [0, 0, 55], [0, 0, 75], [0, 0, 92], [0, 0, 101]], false);
  // floats emerge through the flower gate and vanish into the station tunnel
  const clip = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 28.9), new THREE.Plane(new THREE.Vector3(0, 0, -1), 94.1)];
  const clipMat = makeVoxMaterial({ clippingPlanes: clip, sway: 0 });
  const S = 0.3;
  const GOLD = 0xf6c24a;
  const chassis = (v, main, trim) => {
    for (let x = -13; x < 14; x++) {
      const w = Math.abs(x) > 10 ? 8 - (Math.abs(x) - 10) : 8;
      v.box(x, 1, -w, x + 1, 5, w, (a, y, c) => (y === 4 ? trim : y === 1 ? ((a + 40) % 3 === 0 ? main : null) : main));
      for (const z of [-w - 1, w]) { if ((x + 40) % 2 === 0) v.set(x, 3, z, 0xfff0b0, M.LAMP); v.set(x, 4, z, GOLD, M.GOLD); }
    }
    v.box(-12, 5, -7, 13, 6, 7, trim);
  };
  const dancer = (v, x, y, z, c1, c2) => {
    v.box(x, y, z, x + 1, y + 2, z + 1, c2); v.box(x, y, z + 1, x + 1, y + 2, z + 2, c2);
    v.box(x - 1, y + 2, z - 1, x + 2, y + 3, z + 3, c1); v.box(x, y + 3, z, x + 1, y + 6, z + 2, c1);
    v.box(x, y + 6, z, x + 2, y + 8, z + 2, 0xf1bd96); v.box(x, y + 8, z, x + 2, y + 9, z + 2, c2);
    v.set(x, y + 6, z - 1, 0xf1bd96); v.set(x, y + 7, z - 2, 0xf1bd96); v.set(x, y + 6, z + 2, 0xf1bd96); v.set(x, y + 7, z + 3, 0xf1bd96);
    v.set(x, y + 8, z - 2, c2, M.SOFT); v.set(x, y + 8, z + 3, c2, M.SOFT);
  };
  const designs = [
    (v) => { // giant blossoms
      chassis(v, 0xff4fa0, 0xfff0c8);
      const bloom = (x, y, z, r, c) => { for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; v.ellipsoid(x + Math.cos(a) * r * 0.9, y, z + Math.sin(a) * r * 0.9, r * 0.75, 1.1, r * 0.75, c, M.SOFT); } v.ellipsoid(x, y + 1, z, r * 0.6, 1.4, r * 0.6, 0xffe23a, M.SOFT); };
      v.box(-1, 6, -1, 1, 17, 1, 0x3fa548); bloom(0, 17, 0, 4.2, 0xff3d6e);
      v.box(-9, 6, -3, -7, 12, -1, 0x3fa548); bloom(-8, 12, -2, 3.2, 0xffa11e);
      v.box(7, 6, 2, 9, 11, 4, 0x3fa548); bloom(8, 11, 3, 3.2, 0xb35cff);
      for (let i = 0; i < 40; i++) v.ellipsoid(hash2(i, 1) * 22 - 11, 6.5, hash2(i, 2) * 12 - 6, 1.4, 1.3, 1.4, [0x3fa548, 0xff86c0, 0xffffff, 0xffd23e][i % 4], M.SOFT);
      dancer(v, 5, 6, -4, 0xffe23a, 0xff3d6e); dancer(v, -5, 6, 2, 0xff86c0, 0x8a2cc0);
    },
    (v) => { // tiered celebration cake
      chassis(v, 0x4fc3ff, 0xffffff);
      [[8, 6, 4, 0xfff0f6], [6, 10, 4, 0xffa8cf], [4, 14, 4, 0xfff0f6]].forEach(([r, y, h, c]) => {
        v.cyl(0, 0, y, y + h, r, c);
        v.cyl(0, 0, y + h - 1, y + h, r + 0.4, GOLD, M.GOLD, r - 1);
        for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; v.dot(Math.cos(a) * (r - 0.3), y + 1, Math.sin(a) * (r - 0.3), [0xff3d6e, 0x35b4ff, 0xffd23e][k % 3], M.LAMP); }
      });
      for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; const x = Math.floor(Math.cos(a) * 2.4), z = Math.floor(Math.sin(a) * 2.4); v.box(x, 18, z, x + 1, 22, z + 1, [0xff3d6e, 0x35b4ff, 0x4fd86a, 0xb35cff, 0xff8a1e][k]); v.set(x, 22, z, 0xffc040, M.HOT); }
      dancer(v, 9, 6, -1, 0xff5fa8, 0x2f6fe0); dancer(v, -11, 6, -1, 0xffd23e, 0xe0384a);
    },
    (v) => { // balloon bouquet
      chassis(v, 0x9a5cf0, 0xffe27a);
      v.cyl(0, 0, 6, 10, 3.4, 0xffe27a); v.cyl(0, 0, 9, 10, 4, GOLD, M.GOLD);
      for (let i = 0; i < 17; i++) {
        const a = i * 2.4, r = 1.2 + (i % 5) * 1.25;
        const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.9, y = 20 - r * 0.7 + (i % 3) * 1.6;
        v.line([0, 10, 0], [x, y - 2.4, z], 0xf0e8ff);
        v.ellipsoid(x, y, z, 2.3, 2.8, 2.3, BALLOON_COLS[i % 8], M.SOFT);
      }
      dancer(v, 8, 6, 1, 0x22d6d0, 0xff63c0); dancer(v, -10, 6, -3, 0xff8718, 0x3a4a9a);
    },
    (v) => { // swan
      chassis(v, 0x1fb8b0, 0xd8fff6);
      v.ellipsoid(-2, 9, 0, 9, 4, 5.4, 0xfafaff);
      v.carve(-6, 11, -3, 2, 15, 3);
      v.box(-6, 10, -3, 2, 11, 3, 0xff6f9f);
      for (const z of [-6, 5]) for (let i = 0; i < 4; i++) v.ellipsoid(-4 - i * 1.7, 11 + i * 1.5, z + 0.5, 4 - i * 0.5, 1.4, 0.9, 0xffffff, M.SOFT);
      v.capsule([5, 9, 0], [10, 13, 0], 2, 1.5, 0xfafaff); v.capsule([10, 13, 0], [7.5, 18, 0], 1.5, 1.3, 0xfafaff); v.capsule([7.5, 18, 0], [10.5, 20.5, 0], 1.3, 1.5, 0xfafaff);
      v.box(11, 19, -1, 15, 21, 1, 0xff8a1e); v.box(10, 21, -1, 11, 22, 1, 0x1c1a24);
      v.box(7, 22, -2, 11, 23, 2, GOLD, M.GOLD); v.set(7, 23, -2, GOLD, M.GOLD); v.set(10, 23, 1, GOLD, M.GOLD); v.set(9, 24, 0, 0xff4a6a, M.LAMP);
      dancer(v, -4, 11, -1, 0xff86c0, 0xffffff);
      for (let i = 0; i < 18; i++) v.ellipsoid(hash2(i, 5) * 24 - 12, 6, (i % 2 ? 6 : -6), 1.2, 1, 1.2, i % 3 ? 0x7fe8ff : 0xffffff, M.SOFT);
    },
    (v) => { // rainbow arch and golden star
      chassis(v, 0xff8a1e, 0xfff4d0);
      const rb = [0xff3446, 0xff8a1e, 0xffd820, 0x3ccc58, 0x2f8cff, 0x9150e8];
      for (let x = -12; x < 12; x++) for (let y = 6; y < 23; y++) { const d = Math.hypot(x + 0.5, y - 6); const band = Math.floor((13.2 - d) / 1.25); if (band >= 0 && band < 6) v.box(x, y, -1, x + 1, y + 1, 1, rb[band], M.SOFT); }
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) v.ellipsoid(s * (9 + hash2(i, s) * 3), 6.5 + hash2(i, 3) * 1.5, hash2(i, 4) * 8 - 4, 2, 1.5, 2, 0xffffff);
      for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) { const a = Math.atan2(y, x) - Math.PI / 2, d = Math.hypot(x, y); const lim = 2 + 2.5 * Math.pow(Math.abs(Math.cos(a * 2.5)), 3); if (d <= lim) v.box(x, 11 + y, 2, x + 1, 12 + y, 3, 0xffd83a, M.LAMP); }
      dancer(v, -2, 6, 4, 0x2f8cff, 0xffd820); dancer(v, 1, 6, -6, 0xff3446, 0xffffff);
    },
  ];
  const floats = designs.map((fn, i) => {
    const g = new THREE.Group();
    const v = new Vox(S);
    fn(v);
    g.add(voxMesh(v, { dynamic: true, material: clipMat, aoStrength: 0.75, origin: [0, 0, 0] }));
    // walking performers with pennants beside each float
    const w = new Vox(S);
    for (const [x, z] of [[9, -12], [-3, -12], [-14, -11], [9, 11], [-3, 11], [-14, 10]]) {
      const c1 = BALLOON_COLS[(i * 3 + x + 20) % 8], c2 = BALLOON_COLS[(i * 5 + z + 20) % 8];
      dancer(w, x, 0, z, c1, c2);
    }
    const walkers = voxMesh(w, { dynamic: true, material: clipMat, aoStrength: 0.75 });
    g.add(walkers);
    g.scale.setScalar(1.16);
    scene.add(g);
    return { g, walkers };
  });
  const L = route.length;
  onFrame((t) => {
    floats.forEach((f, i) => {
      const d = fract(i / floats.length + t / T_LOOP) * L;
      route.place(f.g, d, 0.16 + 0.07 * Math.abs(cyc(t, 11, i * 0.2)));
      f.walkers.position.y = Math.abs(cyc(t, 18, i * 0.37)) * 0.42;
    });
  });
  // the floral parade gate on the Frontierland side
  const gv = new Vox(0.5);
  const gx = -57, gz = 45;
  const hedge = (x, y, z) => jit(hash3(x, y, z) < 0.14 ? [0xff4a7a, 0xffd23e, 0xffffff][(hash3(z, y, x) * 3) | 0] : 0x2f8236, 0.2, x, y, z);
  for (const s of [-1, 1]) {
    gv.box(gx - 2, 0, gz + s * 11 - 2, gx + 2, 18, gz + s * 11 + 2, 0xf4ead8);
    gv.hip(gx - 3, 18, gz + s * 11 - 3, gx + 3, gz + s * 11 + 3, 6, J(0x3558a8, 0.1));
    gv.set(gx, 24, gz + s * 11, GOLD, M.GOLD); gv.set(gx, 25, gz + s * 11, 0xfff0b0, M.LAMP);
    gv.box(gx - 5, 0, s > 0 ? gz + 13 : gz - 19, gx - 1, 9, s > 0 ? gz + 19 : gz - 13, hedge, M.FOLIAGE);
  }
  for (let z = -11; z <= 11; z++) {
    const y = 15 + Math.round(5 * Math.sqrt(Math.max(0, 1 - (z / 11) ** 2)));
    gv.box(gx - 2, y, gz + z, gx + 2, y + 3, gz + z + 1, hedge, M.FOLIAGE);
    if ((z + 12) % 3 === 0) gv.set(gx + 2, y, gz + z, 0xffe090, M.LAMP);
  }
  addStatic(gv);
  addLight(-27, 7, 22.5, 0xffc060, 10, 0.9);
  maskRect(-32, 12, -25, 33, 3);
}

// ───────────────────────────── egrets & pelicans ─────────────────────────────
function birdModel(kind) {
  const pel = kind === 'pelican';
  const root = new THREE.Group();
  const S = pel ? 0.34 : 0.28;
  root.add(prop(S, (v) => {
    if (pel) {
      v.ellipsoid(0, 0, 0, 5, 2.3, 2.3, 0x9c8e84);
      v.capsule([3, 0.5, 0], [6.5, 3, 0], 1.2, 1, 0xf4efe4);
      v.ellipsoid(7, 3.5, 0, 1.8, 1.5, 1.4, 0xfaf6ea);
      v.box(8, 2, -1, 14, 4, 1, 0xf09a28); v.box(8, 1, -1, 12, 2, 1, 0xe8b45a);
      v.box(-8, -1, -2, -4, 0, 2, 0x6e6058);
    } else {
      v.ellipsoid(0, 0, 0, 3.8, 1.6, 1.5, 0xffffff, M.SOFT);
      v.capsule([2.5, 0, 0], [5, 2.5, 0], 0.75, 0.65, 0xffffff); v.capsule([5, 2.5, 0], [6.5, 1.8, 0], 0.65, 0.85, 0xffffff);
      v.box(7, 1, -1, 11, 2, 0, 0xffb41e);
      v.box(-9, -1, -1, -3, 0, 0, 0x3a2e28); v.box(-9, -1, 0, -4, 0, 1, 0x3a2e28);
    }
  }, { cast: false }));
  const wings = [1, -1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.5 * S, s * 1.2 * S);
    pivot.add(prop(S, (v) => {
      const span = pel ? 12 : 10;
      for (let k = 0; k < span; k++) {
        const chord = Math.round((pel ? 5 : 4) * (1 - (k / span) * 0.6));
        const sweep = Math.round(k * 0.28);
        const z = s > 0 ? k : -k - 1;
        v.box(-sweep - chord + 2, 0, z, -sweep + 2, 1, z + 1, k > span - 4 && pel ? 0x3a302c : pel ? 0x8a7c72 : 0xffffff, pel ? 0 : M.SOFT);
      }
    }, { cast: false }));
    root.add(pivot);
    return [pivot, s];
  });
  scene.add(root);
  return { root, wings };
}
function buildBirds() {
  const rng = makeRng(1300);
  // each flock formation repeats `groups` times around its loop and advances one slot per cycle
  const flocks = [
    { kind: 'egret', c: [-10, 24, 128], rx: 96, rz: 30, groups: 3, n: 3, slots: 1, dir: 1, tilt: 3 },
    { kind: 'egret', c: [4, 80, -30], rx: 112, rz: 82, groups: 4, n: 3, slots: 1, dir: -1, tilt: 8 },
    { kind: 'egret', c: [-92, 56, -72], rx: 38, rz: 32, groups: 1, n: 4, slots: 1, dir: 1, tilt: 4 },
    { kind: 'pelican', c: [104, 22, 66], rx: 50, rz: 40, groups: 2, n: 2, slots: 1, dir: -1, tilt: 3 },
    { kind: 'pelican', c: [0, -30, 8], rx: 196, rz: 176, groups: 6, n: 2, slots: 1, dir: 1, tilt: 12 },
  ];
  for (const f of flocks) {
    const offs = Array.from({ length: f.n }, (_, i) => ({ a: -i * (0.9 / Math.max(f.rx, f.rz)) * 7, y: rng.range(-2, 2), r: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 3.4, ph: rng() }));
    for (let g = 0; g < f.groups; g++) {
      for (const o of offs) {
        const b = birdModel(f.kind);
        onFrame((t) => {
          const a = f.dir * TAU * (g / f.groups + (t / T_LOOP) * (f.slots / f.groups)) + o.a * f.dir;
          const rx = f.rx + o.r, rz = f.rz + o.r;
          const x = f.c[0] + Math.cos(a) * rx, z = f.c[2] + Math.sin(a) * rz;
          const y = f.c[1] + o.y + Math.sin(a * f.groups + 1) * f.tilt + 0.5 * cyc(t, 5, o.ph);
          const vx = -Math.sin(a) * rx * f.dir, vz = Math.cos(a) * rz * f.dir;
          b.root.position.set(x, y, z);
          b.root.rotation.set(0.12 * f.dir, Math.atan2(-vz, vx), 0, 'YXZ');
          // identical in every repeat of the formation, which keeps the loop seamless
          const glide = smooth(-0.2, 0.5, cyc(t, 3, o.ph));
          const flap = (0.14 + 0.62 * glide) * Math.sin(TAU * ((t / T_LOOP) * (f.kind === 'pelican' ? 17 : 24) + o.ph));
          for (const [w, s] of b.wings) w.rotation.x = -s * (flap + 0.08);
        });
      }
    }
  }
}
BUILDERS.push(['parade', buildParade], ['guests', buildGuests], ['birds', buildBirds]);

// ───────────────────────────── floating islets ─────────────────────────────
const IS = 0.62;
const ISLET_SCALE = 1.24;
const ISLETS = []; // { group, pos, … } – the waterfall module reads the pond islet

function isletBase(R, depth, seed, top) {
  const v = new Vox(IS);
  const U = 1 / IS, Rv = R * U, rng = makeRng(seed);
  const wob = (a) => 1 + 0.09 * Math.sin(3 * a + seed) + 0.06 * Math.sin(5 * a + seed * 2.3) + 0.035 * Math.sin(9 * a + 1);
  const spikes = Array.from({ length: 9 }, (_, i) => (i === 0 ? [0, 0, Rv * 0.42, depth * U * 0.55] : [rng.range(-Rv, Rv) * 0.55, rng.range(-Rv, Rv) * 0.55, rng.range(2.5, Rv * 0.24 + 2.5), rng.range(depth * 0.18, depth * 0.45) * U]));
  for (let z = Math.floor(-Rv * 1.2); z <= Rv * 1.2; z++)
    for (let x = Math.floor(-Rv * 1.2); x <= Rv * 1.2; x++) {
      const a = Math.atan2(z + 0.5, x + 0.5), rn = Math.hypot(x + 0.5, z + 0.5) / (Rv * wob(a));
      if (rn > 1) continue;
      let bot = (depth * U) * (0.2 + 0.5 * Math.pow(1 - rn * rn, 0.85)) + (vnoise2(x * 0.22 + seed, z * 0.22) - 0.5) * 7;
      let sp = 0;
      for (const s of spikes) { const k = 1 - Math.hypot(x - s[0], z - s[1]) / s[2]; if (k > 0) sp = Math.max(sp, s[3] * Math.pow(k, 1.5)); }
      bot = Math.max(4, Math.round(bot + sp));
      for (let y = -1; y >= -bot; y--) {
        const d = -y - 1;
        if (rn > 0.86 && d > 2 && vnoise3(x * 0.2, y * 0.24, z * 0.2 + seed) < 0.42 + (rn - 0.86) * 0.4) continue;
        let c;
        if (y === -1) c = top(x, z, rn);
        else if (d < 3) c = jit(rn > 0.8 ? 0x4e8a2c : 0x6a4527, 0.18, x, y, z);
        else c = strataColor(x, Math.round(y * IS * 2.3), z);
        v.set(x, y, z, c);
      }
    }
  // moss, hanging roots and flowers around the rim
  for (let i = 0; i < Math.round(Rv * 2.4); i++) {
    const a = rng.range(0, TAU), rr = Rv * wob(a) * rng.range(0.9, 1.04);
    const x = Math.floor(Math.cos(a) * rr), z = Math.floor(Math.sin(a) * rr);
    const kind = rng();
    const len = rng.int(3, kind < 0.4 ? 14 : 7);
    const col = kind < 0.4 ? 0x7a5232 : kind < 0.72 ? 0xaab99e : kind < 0.88 ? 0x4f8a2e : 0xe8478a;
    for (let j = 0; j < len; j++) v.set(x + (kind < 0.4 ? Math.round(Math.sin(j * 0.6 + i) * 0.7) : 0), -1 - j, z, jit(col, 0.16, x, j, z), kind < 0.4 ? 0 : M.FOLIAGE);
  }
  return v;
}

function palmVox(v, x, y, z, H, seed, lean = 2) {
  const rng = makeRng(seed);
  const la = rng.range(0, TAU);
  let tx = x, tz = z;
  for (let i = 0; i <= H; i++) {
    const k = i / H;
    tx = x + Math.cos(la) * lean * k * k * 2; tz = z + Math.sin(la) * lean * k * k * 2;
    v.put(Math.floor(tx), y + i, Math.floor(tz), jit(i % 2 ? 0x9a7248 : 0x7e582f, 0.1, i, seed, 1));
  }
  for (let f = 0; f < 8; f++) {
    const a = (f / 8) * TAU + rng.range(-0.2, 0.2), len = rng.range(6, 9), dx = Math.cos(a), dz = Math.sin(a), tint = f % 2 ? 0x46a83a : 0x2f8a35;
    for (let s = 0; s <= 1; s += 0.09) {
      const px = tx + 0.5 + dx * len * s, pz = tz + 0.5 + dz * len * s, py = y + H + 5 * s - 7.5 * s * s;
      v.dot(px, py, pz, jit(tint, 0.14, f, s * 30, seed), M.FOLIAGE);
      if (s > 0.12 && s < 0.86) { v.dot(px - dz, py - 0.5, pz + dx, shade(tint, 0.85), M.FOLIAGE); v.dot(px + dz, py - 0.5, pz - dx, shade(tint, 0.85), M.FOLIAGE); }
    }
  }
  for (let c = 0; c < 3; c++) v.dot(tx + Math.cos(c * 2.1) * 1.3, y + H - 1, tz + Math.sin(c * 2.1) * 1.3, 0x8a5a22);
}

function makeIslet(pos, R, depth, seed, top, decorate) {
  const group = new THREE.Group();
  group.position.set(...pos);
  const v = isletBase(R, depth, seed, top);
  decorate && decorate(v, 1 / IS);
  group.scale.setScalar(ISLET_SCALE);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion(), new THREE.Vector3().setScalar(ISLET_SCALE));
  // bake lamp light in world space at the rest position
  group.add(new THREE.Mesh(voxGeometry(v, { bake: true, matrix: m, aoStrength: 0.9 }), VOX_MAT));
  group.children[0].castShadow = true; group.children[0].receiveShadow = true;
  scene.add(group);
  const phase = hash2(seed, 77);
  const islet = { group, pos, R, phase };
  ISLETS.push(islet);
  onFrame((t) => {
    group.position.set(pos[0], pos[1] + 2.6 * cyc(t, 1, phase) + 0.5 * cyc(t, 2, phase * 3), pos[2]);
    group.rotation.set(0.012 * cyc(t, 2, phase + 0.3), 0, 0.016 * cyc(t, 1, phase + 0.6));
  });
  return islet;
}

const grassTop = (x, z, rn) => jit(rn > 0.86 ? 0x4e9a30 : GRASS[(vnoise2(x * 0.2, z * 0.2) * 3.99) | 0], 0.12, x, 0, z);

function buildIslets() {
  const rng = makeRng(1700);
  const GOLD = 0xf6c24a;

  // ── 1. carousel ──
  {
    const I = makeIslet([-183, -6, 44], 15.5, 25, 3, (x, z, rn) => (rn < 0.74 ? jit((Math.floor(Math.hypot(x, z) / 2.4) & 1) ? 0xe8c4a8 : 0xd9a890, 0.07, x, 0, z) : grassTop(x, z, rn)), (v, U) => {
      for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU + 0.2; const x = Math.cos(a) * 12.8 * U, z = Math.sin(a) * 12.8 * U; if (k % 2) v.ellipsoid(x, 1.4, z, 2.4, 2.2, 2.4, PAL([0x358a30, 0xff5aa8, 0xffd23e], 0.14), M.FOLIAGE); else { v.box(Math.floor(x), 0, Math.floor(z), Math.floor(x) + 1, 6, Math.floor(z) + 1, 0x3a3050); v.set(Math.floor(x), 6, Math.floor(z), 0xffd98a, M.LAMP); } }
    });
    addLight(-183, 0, 44, 0xffc070, 17, 0.9);
    const spin = new THREE.Group();
    spin.add(prop(0.42, (v) => {
      v.cyl(0, 0, 0, 2, 22, (x, y, z) => ((Math.floor((Math.atan2(z, x) / TAU + 1) * 24) & 1) ? 0x2e5aa8 : 0x1f3f86));
      v.cyl(0, 0, 2, 3, 22.4, GOLD, M.GOLD, 20.6);
      v.cyl(0, 0, 2, 26, 4.2, (x, y, z) => ((Math.floor((Math.atan2(z, x) / TAU + 1) * 12) & 1) ? 0xfff2c8 : 0xffd890), M.SOFT);
      for (const y of [4, 24]) v.cyl(0, 0, y, y + 1, 5, GOLD, M.GOLD);
    }));
    const horses = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU, rr = i % 2 ? 7.2 : 6.5;
      const h = new THREE.Group();
      h.add(prop(0.31, (v) => {
        const coat = [0xfdfaf4, 0xf2e2c4, 0xffffff, 0xd9c0a0][i % 4], saddle = [0xe0344c, 0x2f7ce8, 0x9a52d8, 0x18a88c, 0xf08a1e][i % 5];
        v.ellipsoid(0, 0, 0, 5, 2.7, 2, coat, M.GLOSS);
        v.capsule([3, 1, 0], [5.5, 5.5, 0], 1.5, 1.15, coat, M.GLOSS); v.ellipsoid(6.8, 5.8, 0, 2.2, 1.4, 1.2, coat, M.GLOSS);
        v.line([2, 3, 0], [5, 7.5, 0], GOLD, M.GOLD); v.box(5, 7, -1, 6, 9, 1, coat);
        for (const [x, y, bx, by] of [[3, -1, 6, -4], [2, -2, 3, -6], [-3, -1, -5, -5], [-3, -2, -2, -6]]) v.line([x, y, 0], [bx, by, 0], coat);
        v.capsule([-4.5, 1, 0], [-7, -3, 0], 1, 0.6, GOLD, M.GOLD);
        v.box(-2, 2, -2, 2, 3, 2, saddle); v.box(-2, -1, -3, 2, 2, -2, saddle); v.box(-2, -1, 2, 2, 2, 3, saddle);
      }));
      h.add(prop(0.26, (v) => v.box(0, -14, 0, 1, 22, 1, GOLD, M.GOLD)));
      h.position.set(Math.cos(a) * (rr + 0.6), 4.4, -Math.sin(a) * (rr + 0.6));
      h.rotation.y = a + Math.PI / 2;
      spin.add(h);
      horses.push(h);
    }
    const canopy = prop(0.42, (v) => {
      const stripe = (x, y, z) => ((Math.floor((Math.atan2(z, x) / TAU + 1) * 20) & 1) ? 0xfff6ea : 0xe3344e);
      v.cyl(0, 0, 24, 26, 22, (x, y, z) => (y === 24 ? GOLD : stripe(x, y, z)), 0, 19);
      for (let k = 0; k < 40; k++) { const a = (k / 40) * TAU; v.dot(Math.cos(a) * 22.2, 23, Math.sin(a) * 22.2, 0xffe49a, M.LAMP); v.dot(Math.cos(a) * 22.2, 22, Math.sin(a) * 22.2, k % 2 ? 0xe3344e : 0x2f7ce8, M.SOFT); }
      for (let i = 0; i < 12; i++) { const t = i / 12; v.cyl(0, 0, 26 + i, 27 + i, 22 * (1 - Math.pow(t, 0.8)) + 1, stripe); }
      v.ellipsoid(0, 39, 0, 2.2, 2.2, 2.2, GOLD, M.GOLD);
      v.box(0, 40, 0, 1, 47, 1, GOLD, M.GOLD); v.box(1, 44, 0, 7, 47, 1, 0x2f7ce8, M.SOFT);
    });
    canopy.position.y = 2.4;
    spin.add(canopy);
    spin.add(prop(0.42, (v) => { v.cyl(0, 0, 26, 31, 3.4, 0xfff2c8, M.SOFT); }));
    I.group.add(spin);
    onFrame((t) => {
      spin.rotation.y = TAU * (t / T_LOOP) * 1;
      horses.forEach((h, i) => { h.position.y = 4.3 + 1.05 * cyc(t, 8, (i % 2) * 0.5 + i * 0.05); });
    });
  }

  // ── 2. spinning teacups ──
  {
    const I = makeIslet([183, 6, 52], 15, 24, 8, (x, z, rn) => (rn < 0.76 ? jit(((x >> 2) + (z >> 2)) & 1 ? 0xd8c8f0 : 0xf2e4f8, 0.05, x, 0, z) : grassTop(x, z, rn)), (v, U) => {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU; const x = Math.cos(a) * 12.4 * U, z = Math.sin(a) * 12.4 * U;
        if (k % 3 === 0) {
          v.box(Math.floor(x), 0, Math.floor(z), Math.floor(x) + 1, 5, Math.floor(z) + 1, 0x4a3a66);
          v.box(Math.floor(x) - 1, 5, Math.floor(z) - 1, Math.floor(x) + 1, 7, Math.floor(z) + 1, [0xff7ac0, 0xffd45e, 0x7ae0ff, 0xb892ff][(k / 3) % 4], M.WINDOW);
        }
        const a2 = a + TAU / 32; v.ellipsoid(Math.cos(a2) * 13 * U, 1.2, Math.sin(a2) * 13 * U, 2.2, 2, 2.2, PAL([0x3f9a40, 0xff5aa8, 0x2f8236], 0.14), M.FOLIAGE);
      }
    });
    addLight(183, 10, 52, 0xffb0d8, 18, 0.8);
    const plate = new THREE.Group();
    plate.add(prop(0.42, (v) => {
      v.cyl(0, 0, 0, 2, 23.5, (x, y, z) => { const a = Math.atan2(z, x), d = Math.hypot(x, z); return (Math.floor((a / TAU + 1) * 10 + d * 0.09) & 1) ? 0x8ad8e8 : 0xff9ecb; });
      v.cyl(0, 0, 2, 3, 23.8, GOLD, M.GOLD, 22.2);
    }));
    plate.add(prop(0.36, (v) => { // the teapot centrepiece
      v.ellipsoid(0, 12, 0, 8, 7, 8, (x, y, z) => (y === 12 || y === 13 ? 0x4a8ae0 : 0xfff6ee), M.GLOSS);
      v.cyl(0, 0, 2, 6, 5, 0xfff0e4); v.cyl(0, 0, 18, 20, 4.5, 0x4a8ae0, M.GLOSS); v.sphere(0, 21.5, 0, 2, GOLD, M.GOLD);
      v.capsule([6, 11, 0], [13, 18, 0], 2.2, 1.3, 0xfff6ee, M.GLOSS);
      for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI - Math.PI / 2; v.sphere(-8 - Math.cos(a) * 4.5, 12 + Math.sin(a) * 4.5, 0, 1.3, 0x4a8ae0, M.GLOSS); }
    }));
    const cups = [];
    const CC = [0xff5f9e, 0x44b8f0, 0xffc928, 0x74d060, 0xa874ee];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      const cup = new THREE.Group();
      cup.add(prop(0.3, (v) => {
        const c = CC[i];
        v.cyl(0, 0, 0, 1, 11, 0xfaf6fa, M.GLOSS);
        for (let y = 1; y < 10; y++) { const r = 5 + 4 * Math.sqrt((y - 0.5) / 9); v.cyl(0, 0, y, y + 1, r, (x, yy, z) => { const an = Math.atan2(z, x); return (yy === 5 || (yy % 3 === 0 && fract(an * 8 / TAU) < 0.3)) ? 0xfffaf2 : c; }, M.GLOSS, y > 2 ? r - 1.6 : -1); }
        v.cyl(0, 0, 9, 10, 9.4, GOLD, M.GOLD, 7.8);
        for (let k = 0; k <= 10; k++) { const an = (k / 10) * Math.PI - Math.PI / 2; v.sphere(9 + Math.cos(an) * 3.4, 5.5 + Math.sin(an) * 3.2, 0, 1.05, c, M.GLOSS); }
        for (const [x, z, s] of [[-3, 1, 0], [2, -3, 1], [2, 3, 2]]) { const sh = SHIRTS[(i * 3 + s) % SHIRTS.length]; v.box(x, 3, z, x + 2, 10, z + 2, sh); v.box(x, 10, z, x + 2, 13, z + 2, 0xf1bd96); v.box(x, 13, z, x + 2, 14, z + 2, 0x4a2c18); }
        v.cyl(0, 0, 3, 11, 0.9, 0xdadcec, M.METAL); v.cyl(0, 0, 11, 12, 2.6, GOLD, M.GOLD, 1.2);
      }));
      cup.position.set(Math.cos(a) * 6.9, 0.85, Math.sin(a) * 6.9);
      plate.add(cup);
      cups.push(cup);
    }
    I.group.add(plate);
    onFrame((t) => {
      plate.rotation.y = TAU * (t / T_LOOP) * 1;
      cups.forEach((c, i) => { c.rotation.y = -TAU * (t / T_LOOP) * (i % 2 ? 3 : 4) + i; });
    });
  }

  // ── 3. balloon vendor ──
  {
    const I = makeIslet([-172, 52, -62], 10.5, 20, 13, (x, z, rn) => (rn < 0.55 ? jit(((x + z) >> 1) & 1 ? 0xe2c2a2 : 0xd3ad90, 0.07, x, 0, z) : grassTop(x, z, rn)), (v, U) => {
      palmVox(v, Math.round(-6 * U), 0, Math.round(-3 * U), 15, 61);
      for (let i = 0; i < 24; i++) { const a = rng.range(0, TAU), r = rng.range(6, 8.8) * U; v.ellipsoid(Math.cos(a) * r, 1, Math.sin(a) * r, rng.range(1, 2.4), 1.5, rng.range(1, 2.4), PAL([0x358a30, 0xff4a6e, 0xffd23e, 0xffffff], 0.14), M.FOLIAGE); }
    });
    I.group.add(prop(0.32, (v) => {
      v.box(-9, 3, -5, 9, 11, 5, 0xd62f44, M.GLOSS); v.box(-10, 11, -6, 10, 12, 6, GOLD, M.GOLD);
      v.box(-7, 5, 5, 7, 9, 6, 0xfff0d8); v.box(-5, 6, 6, 5, 8, 7, 0xffc860, M.SOFT);
      for (const x of [-7, 6]) for (const z of [-6, 5]) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const d = Math.hypot(a, b); if (d <= 3.3) v.set(x + a, 3 + b, z, d > 2.3 ? 0x3a2418 : (a === 0 || b === 0) ? GOLD : 0x8a5a2c); }
      for (const x of [-9, 8]) for (const z of [-5, 4]) v.box(x, 12, z, x + 1, 24, z + 1, GOLD, M.GOLD);
      v.box(-11, 24, -7, 11, 25, 7, (x) => (((x + 11) >> 1) & 1 ? 0xffffff : 0xe3344e));
      v.box(-9, 25, -5, 9, 26, 5, (x) => (((x + 11) >> 1) & 1 ? 0xffffff : 0xe3344e));
      v.box(13, 0, -1, 16, 5, 2, 0x30406a); v.box(13, 5, -2, 16, 11, 3, 0xfff6ea); v.box(13, 11, -1, 16, 14, 2, 0xe9b48c); v.box(13, 14, -2, 16, 15, 3, 0xd62f44);
    }));
    const bunch = new THREE.Group();
    bunch.position.set(4.8, 3.6, 0);
    const strings = [];
    const list = [];
    for (let i = 0; i < 46; i++) {
      const k = (i + 0.5) / 46, el = Math.acos(1 - 1.75 * k), az = i * 2.399963;
      const r = 4.9 + hash2(i, 4) * 1.5;
      list.push([-3.6 + Math.sin(el) * Math.cos(az) * r, 11.5 + Math.cos(el) * r * 1.05, Math.sin(el) * Math.sin(az) * r, i]);
    }
    const bv = new Vox(0.33);
    bv.ellipsoid(0.5, 0.5, 0.5, 3.2, 3.8, 3.2, 0xffffff, M.TINT);
    bv.set(0, -4, 0, 0xbbbbbb, M.TINT);
    const bm = voxInstanced(bv, list.length, tintArray(list.map((b) => BALLOON_COLS[b[3] % 8])), { origin: [0.5, 0.5, 0.5] });
    bunch.add(bm);
    for (const b of list) strings.push(beamBox(V3(0, 0, 0), V3(b[0], b[1] - 1.1, b[2]), 0.06, 0.06, 0xe8e0f4, 0));
    bunch.add(boxMesh(strings, { roughness: 1 }));
    I.group.add(bunch);
    onFrame((t) => {
      bunch.rotation.set(0.05 * cyc(t, 3, 0.2), 0.2 * cyc(t, 1), 0.065 * cyc(t, 2));
      list.forEach((b, i) => setInstance(bm, i, b[0] + 0.2 * cyc(t, 4, i * 0.13), b[1] + 0.24 * cyc(t, 5, i * 0.29), b[2] + 0.2 * cyc(t, 3, i * 0.41), 0, 1));
      bm.instanceMatrix.needsUpdate = true;
    });
    addLight(-172, 56, -56, 0xffc070, 12, 0.6);
  }

  // ── 4. flamingo pond (with its own little waterfall) ──
  {
    const inPond = (x, z) => ((x * IS + 0.5) / 10) ** 2 + ((z * IS - 1.0) / 8) ** 2 < 1;
    const spill = (x, z) => Math.abs(x * IS - 2.8 - (z * IS - 7) * 0.2) < 1.9 && z * IS > 6;
    const I = makeIslet([163, -72, 98], 14.5, 25, 21, (x, z, rn) => {
      if (inPond(x, z) || spill(x, z)) return jit(0x2fb8b0, 0.1, x, 0, z);
      const near = ((x * IS + 0.5) / 12) ** 2 + ((z * IS - 1) / 10) ** 2 < 1;
      return near ? jit(0xecd9a4, 0.09, x, 0, z) : grassTop(x, z, rn);
    }, (v, U) => {
      for (let x = -30; x < 30; x++) for (let z = -30; z < 30; z++) if ((inPond(x, z) || spill(x, z)) && v.get(x, -1, z)) v.del(x, -1, z), v.set(x, -2, z, jit(0x1f8f96, 0.16, x, -2, z));
      palmVox(v, Math.round(-9 * U), 0, Math.round(-6 * U), 18, 71);
      palmVox(v, Math.round(-5 * U), 0, Math.round(-10 * U), 13, 72);
      palmVox(v, Math.round(9.5 * U), 0, Math.round(-6 * U), 15, 73);
      for (let i = 0; i < 70; i++) {
        const a = rng.range(0, TAU), x = Math.round((Math.cos(a) * 10.8 - 0.5) * U), z = Math.round((Math.sin(a) * 8.8 + 1) * U);
        if (spill(x, z) || !v.get(x, -1, z)) continue;
        if (i % 3) { const h = rng.int(2, 6); for (let j = 0; j < h; j++) v.set(x, j, z, jit(j === h - 1 && i % 6 === 1 ? 0x7a4a22 : 0x6aa63a, 0.18, x, j, z), M.FOLIAGE); }
        else v.ellipsoid(x, 0.8, z, 2.2, 1.7, 2.2, PAL([0x3f9a40, 0xff5aa8, 0xb35cff], 0.14), M.FOLIAGE);
      }
    });
    const water = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: 0x1fc4bc, roughness: 0.14, metalness: 0.25, transparent: true, opacity: 0.9, envMap: scene.environment, envMapIntensity: 0.9 }));
    water.rotation.x = -Math.PI / 2; water.scale.set(10.2, 8.2, 1); water.position.set(-0.5, -0.34, 1);
    water.receiveShadow = true;
    I.group.add(water);
    I.group.add(prop(0.3, (v) => { for (const [x, z, c] of [[-20, 8, 0xff8ac8], [12, -8, 0xffffff], [-6, 18, 0xffd0e8], [20, 4, 0xff8ac8], [-24, -4, 0xffffff]]) { v.ecyl(x, z, -1, 0, 3.4, 3, 0x2f9a42); v.ellipsoid(x + 1, 0.6, z, 1.4, 1, 1.4, c, M.SOFT); } }));
    const PINK = 0xff6f9f, PINK2 = 0xff9ab8;
    const birds = [[-5, -1, 0.4], [-2.2, 3.4, 2.4], [1.4, -2.6, -0.8], [4.6, 1.6, 3.6], [-6.4, 4.2, -1.9], [0.6, 1.4, 1.3], [5.6, -2.8, 2.9]].map(([x, z, ry], i) => {
      const root = new THREE.Group();
      root.position.set(x, -0.3, z + 0.3); root.rotation.y = ry;
      root.add(prop(0.27, (v) => {
        v.box(0, 0, 1, 1, 8, 2, 0xe0557c); v.box(0, 4, -2, 1, 8, -1, 0xe0557c); v.box(0, 3, -2, 3, 4, -1, 0xe0557c);
        v.ellipsoid(0, 10, 0, 4.2, 2.6, 2.4, PINK); v.ellipsoid(-1, 11, 0, 3.4, 1.6, 2.6, PINK2); v.box(-6, 10, -1, -3, 11, 1, 0xd8396a);
      }));
      const neck = new THREE.Group();
      neck.position.set(3.2 * 0.27, 10.5 * 0.27, 0);
      neck.add(prop(0.27, (v) => {
        v.capsule([0, 0, 0], [3, 2, 0], 0.9, 0.75, PINK); v.capsule([3, 2, 0], [1.6, 5.5, 0], 0.75, 0.7, PINK); v.capsule([1.6, 5.5, 0], [3, 8.4, 0], 0.7, 0.75, PINK);
        v.ellipsoid(3.6, 8.8, 0, 1.6, 1.3, 1.2, PINK2); v.box(5, 8, -1, 7, 9, 1, 0xfff0e4); v.box(6, 6, -1, 7, 8, 1, 0x1c141a);
      }));
      root.add(neck);
      I.group.add(root);
      return { neck, i };
    });
    onFrame((t) => birds.forEach((b) => { b.neck.rotation.z = -2.1 * Math.pow(0.5 + 0.5 * cyc(t, b.i % 2 ? 2 : 1, b.i * 0.29), 5) + 0.06 * cyc(t, 4, b.i * 0.17); }));
    I.spill = true;
    addLight(155, -66, 102, 0xff9ac8, 13, 0.5);
  }

  // ── 5. lighthouse on a sandbar ──
  {
    const I = makeIslet([174, 44, -58], 12.5, 23, 34, (x, z, rn) => jit(rn > 0.84 ? 0x2fb8c0 : rn > 0.78 ? 0xdff4ee : 0xf2dca2, 0.08, x, 0, z), (v, U) => {
      for (let i = 0; i < 22; i++) { const a = rng.range(0, TAU), r = rng.range(5.4, 8) * U; v.ellipsoid(Math.cos(a) * r, 0.6, Math.sin(a) * r, rng.range(1.2, 3.2), rng.range(1, 2.4), rng.range(1.2, 3.2), PAL([0x9a8a7a, 0x7e7068, 0xb6a692], 0.14), 0, 0.6, 0.7); }
      palmVox(v, Math.round(-5.4 * U), 0, Math.round(2.4 * U), 13, 74);
      palmVox(v, Math.round(-4 * U), 0, Math.round(-4.6 * U), 10, 75);
    });
    I.group.add(prop(0.44, (v) => {
      v.cyl(0, 0, 0, 4, 9, J(0xc9bca8, 0.1));
      for (let y = 4; y < 38; y++) { const r = lerp(6.6, 4.1, (y - 4) / 34); v.cyl(0, 0, y, y + 1, r, (x, yy, z) => jit((yy > 13 && yy < 17) || (yy > 26 && yy < 30) ? 0xe0414c : 0xfdfaf4, 0.04, x, yy, z)); }
      for (const y of [8, 21, 33]) { v.box(-1, y, 3, 1, y + 3, 7, 0xffd890, M.WINDOW); }
      v.box(-2, 4, 5, 2, 10, 7, 0x7a4426);
      v.cyl(0, 0, 38, 39, 7, 0x2a2e3e);
      for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU; v.dot(Math.cos(a) * 6.4, 39, Math.sin(a) * 6.4, 0x2a2e3e); v.dot(Math.cos(a) * 6.4, 40, Math.sin(a) * 6.4, 0x2a2e3e); }
      v.cyl(0, 0, 39, 45, 3.4, 0xfff0b0, M.LAMP);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; for (let y = 39; y < 45; y++) v.dot(Math.cos(a) * 3.6, y, Math.sin(a) * 3.6, 0x2a2e3e); }
      v.cone(0, 0, 45, 51, 5.2, 0.8, 0xd8343f, M.GLOSS); v.box(0, 51, 0, 1, 55, 1, GOLD, M.GOLD);
    }));
    const beams = new THREE.Group();
    beams.position.set(0, 42 * 0.44, 0);
    const bg = new THREE.CylinderGeometry(3.6, 0.35, 26, 20, 1, true);
    bg.rotateZ(-Math.PI / 2); bg.translate(13.8, 0, 0);
    const bm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `varying float vX; varying vec3 vN; varying vec3 vV; void main() { vX = position.x / 27.0; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vX; varying vec3 vN; varying vec3 vV; void main() { float soft = pow(abs(dot(normalize(vN), normalize(vV))), 1.5); float a = pow(max(0.0, 1.0 - vX), 1.4) * soft * 0.36; gl_FragColor = vec4(vec3(1.0, 0.9, 0.62) * a, 1.0); }`,
    });
    for (const r of [0, Math.PI]) { const m = new THREE.Mesh(bg, bm); m.rotation.y = r; beams.add(m); }
    const fxg = new THREE.Group();
    fxg.add(beams);
    fxScene.add(fxg);
    onFrame((t) => {
      fxg.position.copy(I.group.position); fxg.rotation.copy(I.group.rotation); fxg.scale.copy(I.group.scale);
      beams.rotation.y = TAU * (t / T_LOOP) * 3;
    });
  }

  // ── 6. lifeguard tower on a palm beach ──
  {
    const I = makeIslet([-153, -70, 98], 14, 25, 55, (x, z, rn) => {
      const wet = z * IS > 6.5 + 1.4 * Math.sin(x * 0.17);
      if (wet) return jit(z * IS < 7.8 + 1.4 * Math.sin(x * 0.17) ? 0xeafaf6 : 0x25b4c4, 0.08, x, 0, z);
      return z * IS < -6.5 ? grassTop(x, z, rn) : jit(0xf4dda0, 0.08, x, 0, z);
    }, (v, U) => {
      palmVox(v, Math.round(-7.5 * U), 0, Math.round(-4 * U), 20, 76, 3);
      palmVox(v, Math.round(-3 * U), 0, Math.round(-8 * U), 15, 77);
      palmVox(v, Math.round(8.5 * U), 0, Math.round(-5 * U), 17, 78, 3);
      for (let i = 0; i < 16; i++) { const x = rng.range(-9, 9) * U, z = rng.range(-11, -7.5) * U; v.ellipsoid(x, 0.8, z, 2.2, 1.8, 2.2, PAL([0x3f9a40, 0xff5aa8, 0xffd23e], 0.14), M.FOLIAGE); }
      // umbrellas, towels, surfboards, sandcastle and beach balls
      for (const [wx, wz, c] of [[-6.5, 2.5, 0xe0344c], [7, 1.5, 0x2f7ce8], [4.5, -3.5, 0xf0a820]]) {
        const x = Math.round(wx * U), z = Math.round(wz * U);
        v.box(x, 0, z, x + 1, 8, z + 1, 0xf6f0e6);
        v.cone(x + 0.5, z + 0.5, 7, 10, 5.2, 0.8, (a, y, b) => ((Math.floor((Math.atan2(b - z, a - x) / TAU + 1) * 8) & 1) ? c : 0xfff6ea));
        v.box(x + 2, 0, z - 1, x + 6, 1, z + 5, (a, y, b) => (b & 1 ? c : 0xffffff));
        v.box(x + 3, 1, z, x + 5, 2, z + 3, [0xf1bd96, 0xc98a60][(x + 99) & 1]);
      }
      for (const [wx, wz, c] of [[-9.6, -0.6, 0x35b4f0], [-9.2, 1.2, 0xff5a8a]]) { const x = Math.round(wx * U), z = Math.round(wz * U); v.capsule([x + 0.5, 0, z], [x + 1.4, 8, z + 0.4], 1.1, 0.7, (a, y) => (y === 4 ? 0xffffff : c), M.GLOSS); }
      for (const [wx, wz] of [[2.5, 4], [-9, 5]]) v.sphere(wx * U, 1.4, wz * U, 1.5, (a, y, b) => [0xff3a4a, 0xffffff, 0x2f8cff, 0xffd820][(a + y + b + 400) & 3], M.GLOSS);
    });
    // stilts, cross braces and the access ramp lift the cabin well clear of the sand
    I.group.add(prop(0.34, (v) => {
      for (const x of [-7, 6]) for (const z of [-6, 5]) v.capsule([x * 1.25, 0, z * 1.25], [x, 23, z], 0.75, 0.75, 0xfaf6ee);
      for (const [y0, y1] of [[2, 11], [12, 21]]) {
        v.line([-7, y0, 6], [6, y1, 6], 0xe0d6c6); v.line([6, y0, 6], [-7, y1, 6], 0xe0d6c6);
        v.line([7, y0, -6], [7, y1, 5], 0xe0d6c6); v.line([7, y0, 5], [7, y1, -6], 0xe0d6c6);
      }
      v.box(-7, 11, 5, 7, 12, 6, 0xe8343f);
      for (let i = 0; i < 23; i++) { const x = 9 + Math.round(i * 0.62); v.box(x, 22 - i, -2, x + 2, 23 - i, 3, 0xc99a64); if (i % 4 === 0) v.box(x, 23 - i, 2, x + 1, 27 - i, 3, 0xfaf6ee); }
    }));
    const cabin = prop(0.34, (v) => {
      v.box(-9, 12, -7, 9, 13, 8, 0xc99a64);
      v.box(-6, 13, -5, 6, 23, 3, (x, y) => (((y - 13) >> 1) & 1 ? 0xfff6ea : 0xe8343f));
      v.box(-4, 16, 2, 4, 21, 3, 0xffd890, M.WINDOW);
      v.box(-9, 23, -7, 9, 24, 7, (x) => (((x + 9) >> 2) & 1 ? 0xffd23e : 0xfff6ea));
      v.hip(-8, 24, -6, 8, 6, 4, (x) => (((x + 9) >> 2) & 1 ? 0xe8343f : 0xfff6ea), 0, 6);
      for (let x = -9; x < 9; x += 3) v.box(x, 13, 7, x + 1, 17, 8, 0xfff6ea);
      v.box(-9, 16, 7, 9, 17, 8, 0xfff6ea);
      v.box(6, 28, -1, 7, 39, 0, 0xe8e8f0, M.METAL);
      v.box(-2, 13, 4, 0, 18, 6, 0xe8343f); v.box(-2, 18, 4, 0, 20, 6, 0xc98a60);
    });
    cabin.position.y = 11 * 0.34;
    I.group.add(cabin);
    const flag = prop(0.34, (v) => { v.box(1, -4, 0, 8, 0, 1, 0xff8a1e, M.SOFT); v.box(1, -3, 0, 6, -1, 1, 0xffd23e, M.SOFT); });
    flag.position.set(6.5 * 0.34, (39 + 11) * 0.34, -0.5 * 0.34);
    I.group.add(flag);
    onFrame((t) => { flag.rotation.y = 0.45 * cyc(t, 9) + 0.12 * cyc(t, 23, 0.3); });
    addLight(-153, -64, 106, 0xffb860, 13, 0.7);
  }
}
BUILDERS.push(['islets', buildIslets]);

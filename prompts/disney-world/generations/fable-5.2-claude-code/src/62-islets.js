// ═════════ SIX SMALL FLOATING ISLETS ═════════
(function () {
  function isletGrid(seed, R, depth, topKind) {
    const V = new Vox(-R - 9, -depth - 10, -R - 9, R + 9, 44, R + 9), r = mulberry32(seed), s1 = r() * 6, s2 = r() * 6, top = new Map();
    for (let z = -R - 3; z <= R + 3; z++) for (let x = -R - 3; x <= R + 3; x++) {
      const a = Math.atan2(z, x), rr = R * (1 + 0.13 * Math.sin(3 * a + s1) + 0.08 * Math.sin(5 * a + s2)), d = Math.hypot(x, z); if (d >= rr) continue;
      const e = rr - d, bot = -Math.round(4 + (depth - 4) * (1 - Math.exp(-e / (R * 0.42))) + 3 * (vnoise2(x * 0.3 + seed, z * 0.3) - 0.5) * Math.min(1, e / 2) + (d < 2.5 ? 5 : 0));
      top.set(x * 512 + z, e);
      for (let y = bot; y <= 0; y++) {
        if (y < -1 && e < 3) { const ins = Math.round((fbm3((x + seed * 9) * 0.16, y * 0.2, z * 0.16, 2) - 0.5) * 4); if (e < 0.6 + ins) continue; }
        let c; if (y === 0) c = topKind === 'sand' ? SANDC[(hash2(x + seed, z) * 3) | 0] : GRASS[(hash2(x + seed, z) * 4) | 0]; else if (y === -1) c = topKind === 'sand' ? 0xe0cc98 : 0x5a3d28; else c = strata(x + seed * 40, y + G - 1, z)[0];
        V.set(x, y, z, c);
      }
    }
    // hanging roots / moss / blossoms round the rim
    for (const [key, e] of top) { if (e > 1.3) continue; const x = Math.round(key / 512), z = key - x * 512, h = hash2(x * 5 + seed, z * 3); const a = Math.atan2(z, x), ox = Math.round(x + Math.cos(a) * 1.2), oz = Math.round(z + Math.sin(a) * 1.2); if (V.get(ox, 0, oz)) continue; if (h < 0.16) for (let k = 0; k < 2 + h * 30; k++) V.setIfEmpty(ox, -1 - k, oz, [0x6b4a2f, 0x7c5a3a]); else if (h < 0.3) for (let k = 0; k < 2 + (h - 0.16) * 30; k++) V.setIfEmpty(ox, -k, oz, [0xff4fa3, 0xe83e8c, 0xff7cc0]); else if (h < 0.42) for (let k = 0; k < 1 + (h - 0.3) * 30; k++) V.setIfEmpty(ox, -k, oz, [0x3f8f3a, 0x4fa343]); }
    return { V, top, R };
  }
  const vpalm = (V, x, z, h, lx = 0) => { let tx = x; for (let k = 0; k < h; k++) { tx = x + Math.round(lx * (k / h) ** 2 * 2); V.set(tx, 1 + k, z, TRUNK[k % 3]); } const ty = 1 + h; V.set(tx, ty, z, PALM_G); V.set(tx, ty + 1, z, PALM_G); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let k = 1; k <= (dx && dz ? 3 : 4); k++) V.setIfEmpty(tx + dx * k, ty + (k <= 2 ? 1 : k === 3 ? 0 : -1), z + dz * k, PALM_G); };
  const islets = [];
  function finish(I, pos, bob) { const g = voxObject(I.V); g.position.set(pos[0], pos[1], pos[2]); dyn.add(g); islets.push({ g, pos, bob }); return g; }

  // 1 ── carousel with a striped canopy and bobbing horses
  {
    const I = isletGrid(11, 12, 24, 'grass'), V = I.V;
    V.cyl(0, 0, 8.6, 1, 1, (x, y, z) => Math.hypot(x, z) > 7.4 ? 0xf2b632 : (((x + z) & 1) ? 0xf7ecd8 : 0xe9d9bd)); V.cyl(0, 0, 1.2, 2, 10, (x, y, z) => (y & 1) ? 0xf2b632 : 0xffffff);
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + 0.5; V.set(Math.round(Math.cos(a) * 10.4), 1, Math.round(Math.sin(a) * 10.4), FLOWERS[k % 5]); }
    const g = finish(I, [-192, 42, -52], [1.5, 0.0]);
    const spin = new THREE.Group(); spin.position.set(0.5, 0, 0.5); g.add(spin);
    const canopy = model(21, 9, 21, (V2) => { for (let y = 0; y <= 6; y++) { const r = 9.4 * (1 - y / 7.2) + 0.4; for (let z = -10; z <= 10; z++) for (let x = -10; x <= 10; x++) { const d = Math.hypot(x, z); if (d > r || (y < 6 && d < r - 1.8)) continue; const s = Math.floor(((Math.atan2(z, x) / TAU) + 1) % 1 * 16); V2.set(10 + x, 1 + y, 10 + z, s % 2 ? 0xff4f8b : 0xfff6e6); } } for (let k = 0; k < 16; k++) { const a = (k + 0.5) * TAU / 16; V2.set(Math.round(10 + Math.cos(a) * 9.3), 0, Math.round(10 + Math.sin(a) * 9.3), k % 2 ? E2(0xffe08a) : 0xf2b632); } V2.box(10, 8, 10, 10, 8, 10, 0xf2b632); V2.set(10, 7, 10, 0xf2b632); }, {});
    canopy.position.set(0, 10, 0); spin.add(canopy);
    const HC = [0xffffff, 0xd9c9a8, 0x4a4f58, 0xf7ecd8, 0xb5773f, 0xffffff, 0x8a8f96, 0xe9d9bd], SD = [0xe23b3b, 0x2f7fd0, 0x2e9c5c, 0xffb81c];
    const horses = []; for (let k = 0; k < 8; k++) { const h = model(1, 5, 4, (V2) => { V2.box(0, 1, 0, 0, 2, 2, HC[k]); V2.set(0, 2, 1, SD[k % 4]); V2.set(0, 3, 3, HC[k]); V2.set(0, 2, 3, HC[k]); V2.set(0, 0, 0, HC[k]); V2.set(0, 0, 2, HC[k]); V2.set(0, 3, 0, 0x6b4a2f); }); const hg = new THREE.Group(); const pole = new THREE.Mesh(BOX, new THREE.MeshLambertMaterial({ color: 0xf2b632 })); pole.scale.set(0.25, 9, 0.25); pole.position.set(0, 5.5, 0); hg.add(pole); hg.add(h); const a = k * TAU / 8; hg.position.set(Math.cos(a) * (k % 2 ? 6.2 : 4.2), 0, Math.sin(a) * (k % 2 ? 6.2 : 4.2)); hg.rotation.y = -a; spin.add(hg); horses.push(h); }
    updaters.push((t) => { spin.rotation.y = -PH(t); for (let k = 0; k < 8; k++) horses[k].position.y = 2.2 + 1.2 * Math.sin(PH(t) * 6 + k * 2.4); });
  }
  // 2 ── spinning teacups
  {
    const I = isletGrid(23, 12, 24, 'grass'), V = I.V;
    V.cyl(0, 0, 9.4, 1, 1, (x, y, z) => { const d = Math.hypot(x, z); return d > 8.3 ? 0xffffff : ((Math.floor(((Math.atan2(z, x) / TAU) + 1) % 1 * 12) + Math.floor(d / 3)) % 2 ? 0xb388ff : 0x7fd7d0); });
    for (let k = 0; k < 8; k++) { const a = k * TAU / 8; V.box(Math.round(Math.cos(a) * 10.6), 1, Math.round(Math.sin(a) * 10.6), Math.round(Math.cos(a) * 10.6), 4, Math.round(Math.sin(a) * 10.6), 0xfff6e6); V.set(Math.round(Math.cos(a) * 10.6), 5, Math.round(Math.sin(a) * 10.6), E2([0xff8ad0, 0x8ae0ff, 0xffe08a, 0xb0ff8a][k % 4])); }
    const g = finish(I, [190, 34, -40], [1.3, 1.9]);
    const table = new THREE.Group(); table.position.set(0.5, 2, 0.5); g.add(table);
    const pot = model(7, 8, 7, (V2) => { V2.ell(3, 3, 3, 2.6, 2.6, 2.6, [0x9b5de5, 0x8c50d6]); V2.box(2, 6, 2, 4, 6, 4, 0xf2b632); V2.set(3, 7, 3, 0xf2b632); V2.set(6, 3, 3, 0xf2b632); V2.set(6, 4, 3, 0xf2b632); V2.set(0, 3, 3, 0xf2b632); V2.set(0, 2, 3, 0xf2b632); V2.box(1, 2, 0, 5, 2, 6, (x, y, z) => Math.hypot(x - 3, z - 3) < 2.9 && Math.hypot(x - 3, z - 3) > 2 ? 0xffd23f : -1); }); table.add(pot);
    const CC = [0xff8ac4, 0x7fd7d0, 0xffd23f, 0xb388ff, 0xff9a5a, 0x8fe08a], cups = [];
    for (let k = 0; k < 6; k++) { const c = model(5, 4, 5, (V2) => { V2.cyl(2, 2, 2.3, 0, 0, 0xffffff); V2.cyl(2, 2, 1.9, 1, 2, (x, y, z) => (y === 2 && ((x + z) & 1)) ? 0xffffff : CC[k]); V2.cyl(2, 2, 0.9, 2, 2, 0); V2.set(2, 1, 2, CC[k]); V2.set(4, 1, 2, 0xffffff); V2.set(4, 2, 2, 0xffffff); V2.set(2, 2, 2, [0x3fa7ff, 0xff3b4e, 0xffd23f][k % 3]); V2.set(1, 2, 2, 0xf2c9a0); }); const a = k * TAU / 6; c.position.set(Math.cos(a) * 5.8, 0, Math.sin(a) * 5.8); table.add(c); cups.push(c); }
    updaters.push((t) => { table.rotation.y = PH(t); for (let k = 0; k < 6; k++) cups[k].rotation.y = PH(t) * (k % 2 ? -5 : 4) + k; });
  }
  // 3 ── balloon vendor cart with a big bunch of balloons
  {
    const I = isletGrid(37, 10, 20, 'grass'), V = I.V;
    V.cyl(0, 0, 6.2, 1, 1, (x, y, z) => ((x + z) & 1) ? 0xe9d5b0 : 0xdcc49a); vpalm(V, -6, 4, 7, -1); V.set(5, 1, -5, 0x3d9a3f); V.set(6, 1, -4, 0xff7ab8); V.set(4, 1, -6, 0xffd91a);
    V.box(-2, 2, -1, 2, 3, 1, (x, y, z) => (x & 1) ? 0xe23b3b : 0xfff6e6); V.box(-2, 4, -1, 2, 4, 1, 0xf2b632); for (const [x, z] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) V.box(x, 5, z, x, 6, z, 0xffffff);
    for (let x = -3; x <= 3; x++) for (let z = -2; z <= 2; z++) V.set(x, 7, z, ((x + 9) & 1) ? 0xe23b3b : 0xfff6e6); V.box(-2, 8, -1, 2, 8, 1, 0xe23b3b); V.set(-2, 1, -1, 0x2b2b2e); V.set(2, 1, -1, 0x2b2b2e); V.set(-2, 1, 1, 0x2b2b2e); V.set(2, 1, 1, 0x2b2b2e); V.set(3, 3, 0, 0x6b4a2f); V.set(4, 3, 0, 0x6b4a2f);
    V.set(4, 1, 2, 0x35507a); V.set(4, 2, 2, 0xffffff); V.set(4, 3, 2, 0xf2c9a0);       // the vendor
    const g = finish(I, [-186, -38, 70], [1.6, 3.1]);
    const BC = [0xff2d3d, 0xffd91a, 0x2f8fff, 0x3fd060, 0xff5fb0, 0xb04dff, 0xff8a1f, 0x19d3d3], rnd = mulberry32(5), bal = [];
    const inst = new Inst(26, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x1a1a1a }), { parent: g, shadow: true, geo: new THREE.IcosahedronGeometry(0.62, 1) }), strs = new Inst(26, matLit, { parent: g });
    for (let k = 0; k < 26; k++) { const a = rnd() * TAU, u = rnd(), rr = 3.6 * Math.sqrt(u); bal.push([Math.cos(a) * rr, 15 + (1 - u) * 5 + rnd() * 2.5, Math.sin(a) * rr * 0.8, BC[k % 8], rnd() * TAU]); }
    let first = true;
    updaters.push((t) => { inst.begin(); strs.begin(); for (const b of bal) { const sw = Math.sin(PH(t) * 2 + b[4]), x = 5 + b[0] + sw * 0.5 + 0.8 * Math.sin(PH(t)), y = b[1] + 0.3 * Math.sin(PH(t) * 3 + b[4]), z = 1 + b[2] + 0.4 * Math.cos(PH(t) * 2 + b[4]); const i = inst.put(x, y, z, 2.6, 3.0, 2.6); const L = Math.hypot(x - 4.5, y - 4, z - 2.5); _o.position.set((x + 4.5) / 2, (y + 4) / 2, (z + 2.5) / 2); _o.scale.set(0.07, 0.07, L); _o.lookAt(x, y, z); _o.updateMatrix(); strs.m.setMatrixAt(strs.i++, _o.matrix); if (first) { inst.col(i, b[3]); strs.col(strs.i - 1, 0xeeeeee); } } inst.end(); strs.end(); first = false; _o.rotation.set(0, 0, 0); });
  }
  // 4 ── pink flamingo pond with its own mini waterfall
  {
    const I = isletGrid(41, 12, 22, 'grass'), V = I.V, fallCells = [];
    for (let z = -12; z <= 12; z++) for (let x = -12; x <= 14; x++) { const q = Math.hypot((x - 1) / 7.2, (z + 0.5) / 5.6), ch = x > 6 && Math.abs(z - 1) <= 1; if (!(q < 1 || ch) || !I.top.has(x * 512 + z)) continue; V.set(x, 0, z, WAT(q < 1 ? (1 - q) * 9 + 1 : 3)); V.set(x, -1, z, 0xdccf9f); }
    for (let z = -12; z <= 12; z++) for (let x = -12; x <= 12; x++) { const v = V.get(x, 0, z); if (v && !(v & WATER) && (V.get(x + 1, 0, z) & WATER || V.get(x - 1, 0, z) & WATER || V.get(x, 0, z + 1) & WATER || V.get(x, 0, z - 1) & WATER)) V.set(x, 0, z, SANDC[(hash2(x, z) * 3) | 0]); }
    for (let z = 0; z <= 2; z++) for (let x = 6; x <= 16; x++) if ((V.get(x, 0, z) & WATER) && !V.get(x + 1, 0, z) && !I.top.has((x + 1) * 512 + z)) { for (let y = 0; y >= -19; y--) if (y > -11 || hash3(x, y, z) > (-y - 11) / 9) V.set(x + 1, y, z, WATFALL); fallCells.push([x + 1, z]); }
    const FL = [0xff7fb0, 0xff94bd, 0xff6fa5];
    const flamingo = (x, z, o) => { V.box(x, 1, z, x, 2, z, 0xff9ec4); V.box(x, 3, z, x + (o ? 1 : 0), 3, z + (o ? 0 : 1), FL); V.set(x + (o ? 1 : 0), 4, z + (o ? 0 : 1), FL); V.set(x + (o ? 1 : 0), 5, z + (o ? 0 : 1), FL); V.set(x + (o ? 2 : 0), 5, z + (o ? 0 : 2), 0x2b2b2e); };
    for (const [x, z, o] of [[-3, -1, 1], [0, 1, 0], [-1, -3, 1], [3, -1, 0], [-5, 1, 1], [2, 2, 1], [-2, 2, 0]]) flamingo(x, z, o);
    for (const [x, z] of [[-7, -4], [-8, 2], [5, -5], [-6, 5], [6, 4]]) for (let y = 1; y <= 2 + (hash2(x, z) * 3 | 0); y++) V.set(x, y, z, [0x5fae4a, 0x4f9a3f]);
    for (const [x, z] of [[1, -2], [-4, 0], [4, 1], [-1, 3]]) V.set(x, 1, z, hash2(x, z) < 0.5 ? 0x4fbf5a : 0xff9ec4);
    vpalm(V, -8, -7, 6, -1); vpalm(V, 6, -8, 5, 1);
    const g = finish(I, [182, -48, 82], [1.4, 4.4]);
    const foam = new Inst(fallCells.length * 8, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x2a3a3a }), { parent: g }), mist = new Inst(fallCells.length * 4, stippleMat(0xfff0ea, 0.22), { parent: g, noAO: true, seed: true });
    updaters.push((t) => { foam.begin(); mist.begin(); let idx = 0; for (const c of fallCells) { for (let j = 0; j < 8; j++, idx++) { const h = hash3(idx, 1, 77), a = ((t / 2 + h) % 1 + 1) % 1; foam.put(c[0] + 0.9 + a, 0.5 - 22 * Math.pow(a, 1.5), c[1] + 0.5 + (h - 0.5), 0.7, 0.8 + a, 0.7); } for (let j = 0; j < 4; j++, idx++) { const h = hash3(idx, 2, 78), a = ((t / 3 + h) % 1 + 1) % 1, s = (1.5 + 4 * a) * Math.sin(Math.PI * a); mist.put(c[0] + 1.5 + 3 * a + (h - 0.5) * 3, -19 + 6 * a, c[1] + 0.5 + (h - 0.5) * 4, s, s, s, h * 6); } } foam.end(); mist.end(); });
  }
  // 5 ── white lighthouse on a sandbar
  {
    const I = isletGrid(53, 11, 20, 'sand'), V = I.V;
    for (const [x, z] of [[-6, -3], [5, 5], [-4, 6], [7, -2]]) V.ell(x, 1, z, 1.6, 1.1, 1.4, [0x9a9488, 0x8a8478, 0xaaa498]);
    for (const [x, z] of [[-7, 2], [6, -6], [3, 7]]) { V.set(x, 1, z, 0x7fae5a); V.set(x, 2, z, 0x8fbf66); }
    V.cyl(0, 0, 4.2, 1, 1, [0xd9d4c8, 0xcfc9bc]); V.cone(0, 0, 3.4, 2.3, 2, 17, (x, y, z) => (y === 8 || y === 9) ? 0xe2322f : [0xfbfbf8, 0xf2f1ec][(hash3(x, y, z) * 2) | 0]);
    V.set(0, 3, 3, 0x3a3f48); V.set(0, 4, 3, 0x3a3f48); V.set(2, 12, 1, 0x26304f); V.set(-2, 6, 2, 0x26304f);
    V.cyl(0, 0, 3.4, 18, 18, 0x2b2b33); V.cyl(0, 0, 1.6, 19, 20, E2(0xffe9a8)); V.cone(0, 0, 2.6, 0.3, 21, 23, 0xe2322f); V.set(0, 24, 0, 0x2b2b33);
    for (let k = 0; k < 8; k++) { const a = k * TAU / 8; V.set(Math.round(Math.cos(a) * 3.3), 19, Math.round(Math.sin(a) * 3.3), 0x2b2b33); }
    const g = finish(I, [-108, -94, 160], [1.5, 0.9]);
    const beamMat = stippleMat(0xffffff, 0.2); beamMat.color.setRGB(1.5, 1.32, 0.86);
    const beams = new THREE.Group(); beams.position.set(0.5, 20, 0.5); g.add(beams);
    for (const s of [0, Math.PI]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 4.5, 34, 6, 1, true), beamMat); b.rotation.z = -Math.PI / 2; b.position.x = -17; b.userData.noAO = true; const h = new THREE.Group(); h.rotation.y = s; h.add(b); beams.add(h); }
    updaters.push((t) => { beams.rotation.y = PH(t) * 2; });
  }
  // 6 ── striped lifeguard tower on a little palm beach
  {
    const I = isletGrid(67, 12, 22, 'sand'), V = I.V;
    for (let z = -12; z <= 12; z++) for (let x = -12; x <= 12; x++) { if (!I.top.has(x * 512 + z)) continue; const d = x * 0.6 + z * 0.8; if (d > 5.5 + Math.sin(x * 0.6) * 1.2) { V.set(x, 0, z, WAT((d - 5.5) * 2)); V.set(x, -1, z, 0xe0cc98); } else if (d < -6) V.set(x, 0, z, GRASS[(hash2(x, z) * 4) | 0]); }
    vpalm(V, -7, -5, 8, -1); vpalm(V, -3, -8, 6, 1); V.set(-8, 1, -1, 0x3d9a3f); V.set(-9, 1, -3, 0x47a646);
    // tower
    for (const [x, z] of [[-1, -1], [3, -1], [-1, 3], [3, 3]]) V.box(x, 1, z, x, 4, z, 0xf7f3ea); V.box(-2, 5, -2, 4, 5, 4, 0xe9d9bd);
    V.box(-1, 6, -1, 3, 9, 3, (x, y, z) => (y & 1) ? 0xff4d5e : 0xfff6e6); V.box(0, 7, 3, 2, 8, 3, 0x26304f); V.box(3, 7, 0, 3, 8, 2, 0x7fd7d0);
    for (let k = 0; k < 3; k++) V.box(-2 + k, 10 + k, -2 + k, 4 - k, 10 + k, 4 - k, k === 2 ? 0xffd23f : 0x19a7a8); V.box(1, 13, 1, 1, 16, 1, 0xf2f2f2);
    for (let k = 0; k < 5; k++) V.box(0, 5 - k, 5 + k, 2, 5 - k, 5 + k, 0xd9c9a8);
    for (const [x, z] of [[-2, -2], [4, -2], [-2, 4], [4, 4]]) V.set(x, 6, z, 0xf7f3ea);
    // umbrella, towels, surfboard
    V.box(7, 1, -3, 7, 4, -3, 0xf2f2f2); for (let z = -6; z <= 0; z++) for (let x = 4; x <= 10; x++) if (Math.hypot(x - 7, z + 3) <= 3.2) V.set(x, 5, z, (Math.floor(((Math.atan2(z + 3, x - 7) / TAU) + 1) % 1 * 8) % 2) ? 0xe23b3b : 0xfff6e6); V.set(7, 6, -3, 0xe23b3b);
    V.box(5, 1, -2, 6, 1, -1, 0x3fa7ff); V.box(8, 1, -5, 9, 1, -4, 0xffd23f); V.box(-5, 1, 3, -5, 5, 3, 0xff9a2e); V.set(-5, 6, 3, 0xffc46a); V.set(-5, 3, 3, 0xffffff);
    const g = finish(I, [116, -98, 156], [1.4, 2.6]);
    const flag = new THREE.Mesh(BOX, new THREE.MeshLambertMaterial({ color: 0xff2d3d })); flag.geometry = new THREE.BoxGeometry(3, 2, 0.2).translate(1.5, 0, 0); flag.position.set(1.5, 16.4, 1.5); flag.castShadow = true; g.add(flag);
    updaters.push((t) => { flag.rotation.y = 0.5 * Math.sin(PH(t) * 6) + 0.2 * Math.sin(PH(t) * 14 + 1); flag.scale.y = 1 + 0.08 * Math.sin(PH(t) * 10); });
  }
  // gentle bobbing
  updaters.push((t) => { for (const s of islets) { s.g.position.y = s.pos[1] + s.bob[0] * Math.sin(PH(t) + s.bob[1]) + 0.5 * Math.sin(PH(t) * 2 + s.bob[1] * 2); s.g.rotation.set(0.012 * Math.sin(PH(t) + s.bob[1]), 0.05 * Math.sin(PH(t) + s.bob[1] * 3), 0.012 * Math.cos(PH(t) + s.bob[1])); } });
})();

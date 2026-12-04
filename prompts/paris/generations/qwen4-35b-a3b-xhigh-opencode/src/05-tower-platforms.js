// ================= TOWER : platforms, arches, scaffolds =================
const deckBatch = new Batch(BOX, MAT.iron);
const woodBatch = new Batch(BOX, MAT.wood);

// ---- first platform (finished): solid deck + skirt lattice + parapet ----
{
  // deck: square ring look via 4 slabs with open middle
  const y = 16.35, o = 10.4, inner = 4.6;
  deckBatch.addBox(TX, y, TZ - (o + inner) / 2, o * 2, 0.55, o - inner, tintIron());
  deckBatch.addBox(TX, y, TZ + (o + inner) / 2, o * 2, 0.55, o - inner, tintIron());
  deckBatch.addBox(TX - (o + inner) / 2, y, TZ, o - inner, 0.55, inner * 2, tintIron());
  deckBatch.addBox(TX + (o + inner) / 2, y, TZ, o - inner, 0.55, inner * 2, tintIron());
  // skirt: posts + X bracing hanging under the deck edge
  const N = 9;
  for (let f = 0; f < 4; f++) {
    for (let k = 0; k <= N; k++) {
      const u = k / N, s = -o + u * o * 2;
      let px, pz, dx = 0, dz = 0;
      if (f === 0) { px = TX + s; pz = TZ - o; }
      else if (f === 1) { px = TX + o; pz = TZ + s; }
      else if (f === 2) { px = TX + s; pz = TZ + o; }
      else { px = TX - o; pz = TZ + s; }
      deckBatch.addBox(px, 14.9, pz, 0.3, 2.4, 0.3, tintIron());
      if (k < N) {
        const u2 = (k + 1) / N, s2 = -o + u2 * o * 2;
        let qx, qz;
        if (f === 0) { qx = TX + s2; qz = TZ - o; }
        else if (f === 1) { qx = TX + o; qz = TZ + s2; }
        else if (f === 2) { qx = TX + s2; qz = TZ + o; }
        else { qx = TX - o; qz = TZ + s2; }
        deckBatch.addBeam(new THREE.Vector3(px, 13.8, pz), new THREE.Vector3(qx, 16.1, qz), 0.18, tintIron());
        deckBatch.addBeam(new THREE.Vector3(qx, 13.8, qz), new THREE.Vector3(px, 16.1, pz), 0.18, tintIron());
      }
    }
  }
  // parapet: posts + rail around deck top
  for (let f = 0; f < 4; f++) {
    for (let k = 0; k <= 12; k++) {
      const u = k / 12, s = -o + u * o * 2;
      let px, pz;
      if (f === 0) { px = TX + s; pz = TZ - o; }
      else if (f === 1) { px = TX + o; pz = TZ + s; }
      else if (f === 2) { px = TX + s; pz = TZ + o; }
      else { px = TX - o; pz = TZ + s; }
      deckBatch.addBox(px, 17.1, pz, 0.16, 1.1, 0.16, tintIron());
    }
    // continuous rail
    const rail = (ax, az, bx, bz) => deckBatch.addBeam(new THREE.Vector3(ax, 17.6, az), new THREE.Vector3(bx, 17.6, bz), 0.14, tintIron());
    if (f === 0) rail(TX - o, TZ - o, TX + o, TZ - o);
    else if (f === 1) rail(TX + o, TZ - o, TX + o, TZ + o);
    else if (f === 2) rail(TX - o, TZ + o, TX + o, TZ + o);
    else rail(TX - o, TZ - o, TX - o, TZ + o);
  }
}

// ---- decorative arches under the first platform (4 faces) ----
{
  const planes = [
    { cx: TX, cz: TZ - 9.1, dir: 'x' },
    { cx: TX, cz: TZ + 9.1, dir: 'x' },
    { cx: TX - 9.1, cz: TZ, dir: 'z' },
    { cx: TX + 9.1, cz: TZ, dir: 'z' },
  ];
  for (const pl of planes) {
    const R = 6.5, cy = 9.6;
    const pt = (th, r) => pl.dir === 'x'
      ? new THREE.Vector3(pl.cx + Math.cos(th) * r, cy + Math.sin(th) * r, pl.cz)
      : new THREE.Vector3(pl.cx, cy + Math.sin(th) * r, pl.cz + Math.cos(th) * r);
    const STEPS = 15;
    let prevO = null, prevI = null;
    for (let i = 0; i <= STEPS; i++) {
      const th = Math.PI * (0.06 + 0.88 * (i / STEPS));
      const o = pt(th, R), inn = pt(th, R - 1.05);
      if (prevO) {
        deckBatch.addBeam(prevO, o, 0.3, tintIron());
        deckBatch.addBeam(prevI, inn, 0.24, tintIron());
        if (i % 2 === 0) deckBatch.addBeam(prevO, inn, 0.16, tintIron());
        if (i % 2 === 1) deckBatch.addBeam(prevI, o, 0.16, tintIron());
      }
      prevO = o; prevI = inn;
    }
    // springing struts into the legs
    for (const th of [Math.PI * 0.06, Math.PI * 0.94]) {
      const e = pt(th, R - 0.5);
      deckBatch.addBeam(e, new THREE.Vector3(e.x, 13.6, e.z), 0.22, tintIron());
    }
  }
}

// ---- second level: HALF BUILT ----
{
  const y = 32.3, hw = 6.3;
  // deck covers only the -x ~60%
  deckBatch.addBox(TX - 2.6, y, TZ, (hw + 3.7) * 2 * 0.5, 0.5, hw * 2, tintIron());
  // edge girders sticking out over the unfinished side
  for (let k = 0; k < 3; k++) {
    const gz = TZ - 4 + k * 4;
    deckBatch.addBox(TX + 3.6, y + 0.1, gz, 7.5, 0.42, 0.42, tintIron());
    deckBatch.addBox(TX + 3.6, y + 0.34, gz, 7.5, 0.12, 0.7, tintIron());
    deckBatch.addBeam(new THREE.Vector3(TX + 1.2, y, gz), new THREE.Vector3(TX + 6.8, y - 2.2, gz), 0.16, tintIron());
  }
  // stub columns on unfinished corner
  for (const [px, pz] of [[TX + 5.6, TZ - 5.6], [TX + 5.6, TZ + 5.6]]) {
    deckBatch.addBox(px, y + 1.2, pz, 0.35, 2.4, 0.35, tintIron());
  }
  // parapet only on the built part
  for (let k = 0; k <= 8; k++) {
    const s = -hw + (k / 8) * hw * 2;
    deckBatch.addBox(TX - hw, y + 0.85, TZ + s, 0.16, 1.0, 0.16, tintIron());
    deckBatch.addBox(TX - 2.6 + (k / 8) * 7.4, y + 0.85, TZ - hw, 0.16, 1.0, 0.16, tintIron());
  }
  deckBatch.addBeam(new THREE.Vector3(TX - hw, y + 1.35, TZ - hw), new THREE.Vector3(TX - hw, y + 1.35, TZ + hw), 0.13, tintIron());
  deckBatch.addBeam(new THREE.Vector3(TX - hw, y + 1.35, TZ - hw), new THREE.Vector3(TX + 4.8, y + 1.35, TZ - hw), 0.13, tintIron());
  // underside X skirt under built deck (partial)
  for (let k = 0; k < 5; k++) {
    const s = -hw + (k / 5) * hw * 1.4;
    deckBatch.addBeam(new THREE.Vector3(TX - hw + 0.4, 30.4, TZ + s), new THREE.Vector3(TX - hw + 0.4, 32.1, TZ + s + 2.4), 0.15, tintIron());
  }
}

// ---- top skeleton cap: tiny work platform + mast stub ----
{
  deckBatch.addBox(TX, 52.2, TZ, 3.4, 0.35, 3.4, tintIron());
  deckBatch.addBox(TX, 53.6, TZ, 0.5, 2.6, 0.5, tintIron());
  deckBatch.addBeam(new THREE.Vector3(TX - 1.6, 52.4, TZ - 1.6), new THREE.Vector3(TX + 1.6, 52.4, TZ + 1.6), 0.14, tintIron());
  deckBatch.addBeam(new THREE.Vector3(TX - 1.6, 52.4, TZ + 1.6), new THREE.Vector3(TX + 1.6, 52.4, TZ - 1.6), 0.14, tintIron());
}

// ---- wooden scaffolding towers under the two front legs ----
{
  function scaffold(cx, cz, h) {
    const s = 1.5;
    for (const [ox, oz] of [[-s, -s], [s, -s], [-s, s], [s, s]]) {
      woodBatch.addBeam(new THREE.Vector3(cx + ox, 0, cz + oz), new THREE.Vector3(cx + ox * 0.75, h, cz + oz * 0.75), 0.3, pick(WOOD_TINTS));
    }
    for (const yy of [3.2, 6.4, 9.6, h - 0.6]) {
      const f = 1 - (yy / h) * 0.25;
      woodBatch.addBeam(new THREE.Vector3(cx - s * f, yy, cz - s * f), new THREE.Vector3(cx + s * f, yy, cz - s * f), 0.22, pick(WOOD_TINTS));
      woodBatch.addBeam(new THREE.Vector3(cx + s * f, yy, cz - s * f), new THREE.Vector3(cx + s * f, yy, cz + s * f), 0.22, pick(WOOD_TINTS));
      woodBatch.addBeam(new THREE.Vector3(cx + s * f, yy, cz + s * f), new THREE.Vector3(cx - s * f, yy, cz + s * f), 0.22, pick(WOOD_TINTS));
      woodBatch.addBeam(new THREE.Vector3(cx - s * f, yy, cz + s * f), new THREE.Vector3(cx - s * f, yy, cz - s * f), 0.22, pick(WOOD_TINTS));
    }
    // diagonals
    woodBatch.addBeam(new THREE.Vector3(cx - s, 0.5, cz + s), new THREE.Vector3(cx + s * 0.8, h - 1, cz + s * 0.8), 0.16, pick(WOOD_TINTS));
    woodBatch.addBeam(new THREE.Vector3(cx + s, 0.5, cz - s), new THREE.Vector3(cx - s * 0.8, h - 1, cz - s * 0.8), 0.16, pick(WOOD_TINTS));
    // plank decks
    woodBatch.addBox(cx, 6.2, cz, s * 2.3, 0.18, s * 2.3, 0x9a7a50);
    woodBatch.addBox(cx, h - 1.1, cz, s * 2.0, 0.18, s * 2.0, 0x9a7a50);
  }
  // front legs are at (sx,sz) = (-1,+1) and (+1,+1); place scaffolds just outside them
  scaffold(TX - legHW(10) - 2.6, TZ + legHW(10) + 2.6, 12.5);
  scaffold(TX + legHW(10) + 2.6, TZ + legHW(10) + 2.6, 12.5);
  // a lean-to scaffold against the back-left leg
  scaffold(TX - legHW(8) - 2.3, TZ - legHW(8) - 2.3, 9.5);
}
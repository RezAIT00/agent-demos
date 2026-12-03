// ------------------------------------------------------------------ 8-16 s : the wooden village
const VILLAGE = { cx: -30, cz: -202, rx: 54, rz: 36 };
const VILLAGE_PATHS = [];
function villageDeath(rng) {
  // huts give way to the walled town, crumbling shortly before houses rise on the same ground
  return [15.5 + rng() * 1.7, 0.75, DIE.CRUMBLE, rng()];
}
function roundHut(x, z, r, t0, death, rng) {
  const y = footing(x, z, r * 2, r * 2, 0);
  const wallH = 2.4 + rng() * 0.5, roofH = r * (1.18 + rng() * 0.3);
  S.reset().frame(x, y, z, rng() * TAU);
  const dur = 0.75 + rng() * 0.35;
  const stage = [t0, t0 + dur, y, y + wallH + roofH + 0.6];
  S.set({ mat: MAT.TIMBER, color: jitterC(C(0x7d5f3e), rng, 0.18), stage, death });
  S.cylinder(0, 0, 0, r, r * 0.97, wallH, 11, { flat: true });
  S.set({ mat: MAT.THATCH, color: jitterC(C(rng() < 0.5 ? 0xc09a52 : 0xa8874a), rng, 0.16) });
  S.cylinder(0, wallH - 0.5, 0, r * 1.32, r * 0.5, roofH * 0.68, 13, { vBase: y + wallH - 0.5 });
  S.cone(0, wallH - 0.5 + roofH * 0.68, 0, r * 0.5, roofH * 0.42, 13, { vBase: y + wallH - 0.5 });
  S.set({ mat: MAT.DARK, color: [0, 0, 0] });
  S.box(0, 0, r * 0.97, 1.0, 1.55, 0.25);
  S.reset();
  scaffold(x, z, r * 1.6, r * 1.6, 0.4, y, y + wallH + roofH * 0.6, t0, t0 + dur, { thick: 0.2, bay: 2.6 });
  plume(x, y + wallH + roofH * 0.9, z, t0 + dur, death[0], 6, { life: 2.6, wind: 5.5, rise: 2.6, s0: 0.6, s1: 3.4, color: [0.46, 0.43, 0.45], alpha: 0.30 });
}
function longhouse(x, z, ang, len, wid, t0, death, rng) {
  const y = footing(x, z, len, wid, ang);
  const wallH = 2.9, rise = wid * 0.74;
  const dur = 1.0 + rng() * 0.4;
  const stage = [t0, t0 + dur, y, y + wallH + rise + 0.6];
  S.reset().frame(x, y, z, ang);
  S.set({ mat: MAT.TIMBER, color: jitterC(C(0x6f4f30), rng, 0.15), stage, death });
  S.box(0, 0, 0, len, wallH, wid, { top: false });
  S.set({ mat: MAT.THATCH, color: jitterC(C(0xb38e4c), rng, 0.14) });
  S.gable(0, wallH - 0.1, 0, len, wid, rise, { overhang: 0.9, gableMat: MAT.TIMBER, gableColor: C(0x5b4128) });
  S.set({ mat: MAT.TIMBER, color: C(0x4a3420) });
  for (const sx of [-len / 2 - 0.9, len / 2 + 0.9]) {
    S.beam([sx, wallH + rise - 0.6, 0.7], [sx, wallH + rise + 1.0, -0.5], 0.22);
    S.beam([sx, wallH + rise - 0.6, -0.7], [sx, wallH + rise + 1.0, 0.5], 0.22);
  }
  S.set({ mat: MAT.DARK, color: [0, 0, 0] });
  S.box(len * 0.18, 0, wid / 2 + 0.05, 1.2, 1.9, 0.2);
  S.box(-len * 0.22, 0.9, wid / 2 + 0.05, 0.7, 0.8, 0.15);
  S.reset();
  scaffold(x, z, len, wid, ang, y, y + wallH + rise * 0.7, t0, t0 + dur, { thick: 0.22 });
  plume(x, y + wallH + rise + 0.2, z, t0 + dur, death[0], 7, { life: 2.8, wind: 5.5, rise: 2.5, s0: 0.8, s1: 4, color: [0.45, 0.42, 0.44], alpha: 0.30 });
}
function haystack(x, z, t0, death, rng) {
  const y = footing(x, z, 3, 3, 0);
  S.reset().frame(x, y, z, 0);
  S.set({ mat: MAT.THATCH, color: jitterC(C(0xd2a544), rng, 0.15), stage: [t0, t0 + 0.5, y, y + 3.2], death });
  S.cylinder(0, 0, 0, 1.5, 1.25, 1.2, 9);
  S.cone(0, 1.2, 0, 1.35, 1.7, 9);
  S.reset();
}
function jetty(x, side, len, t0, death) {
  const b = bankPoint(x, side, 0.6);
  const ang = Math.atan2(b.nz, -b.nx); // local +x points out over the water
  S.reset().frame(b.x, 0, b.z, ang);
  S.set({ mat: MAT.TIMBER, color: C(0x6a4b2c), stage: [t0, t0 + 0.7, -1.5, 1.4], death });
  S.box(len / 2 - 0.5, 0.55, 0, len, 0.22, 2.4, { bottom: true });
  for (let u = 0; u < len; u += 2.2) for (const v of [-1.1, 1.1]) S.beam([u, -1.4, v], [u, 1.2, v], 0.26);
  S.reset();
}

function buildVillage() {
  const rng = makeRng(8008);
  const V = VILLAGE;
  const gate = [-26, -171];
  const jettyFoot = bankPoint(-34, -1, 1.5);
  const center = [-31, -205];
  const paths = [
    [[jettyFoot.x, jettyFoot.z], gate, center],
    [center, [-55, -206], [-80, -214], [-112, -222], [-148, -222]],
    [center, [-22, -226], [-26, -246], [-30, -272], [-44, -298]],
    [center, [-8, -210], [14, -219], [30, -238]],
    [[-112, -222], [-118, -252], [-98, -282], [-70, -296]],
    [gate, [-46, -182], [-62, -192], [-70, -208], [-60, -222], [-40, -232], [-22, -226], [-4, -222], [4, -206], [-8, -190], [-26, -171]],
  ];
  for (const p of paths) {
    VILLAGE_PATHS.push(p);
    maskLine(mask1, 0, p, 2.6, 1, 0.9);
    occLine(p, 4, BIT.VILLAGE);
  }
  maskEllipse(mask1, 0, center[0], center[1], 9, 7, 0.9, 0.3);
  occMark(center[0], center[1], 11, 9, 0, BIT.VILLAGE);

  // palisade
  const gates = [Math.atan2(-(gate[1] - V.cz) / V.rz, (gate[0] - V.cx) / V.rx), Math.PI * 0.98, 0.12 * Math.PI];
  const per = TAU * Math.sqrt((V.rx * V.rx + V.rz * V.rz) / 2);
  const nLog = Math.round(per / 0.82);
  for (let i = 0; i < nLog; i++) {
    const a = i / nLog * TAU;
    if (gates.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.075)) continue;
    const x = V.cx + Math.cos(a) * V.rx, z = V.cz - Math.sin(a) * V.rz;
    if (!onLand(x, z, 3)) continue;
    const y = terrainHeight(x, z) - 0.2;
    // raised from the river side round to the back
    const sweep = (1 - Math.cos(a + Math.PI / 2)) / 2;
    const t0 = 10.2 + sweep * 2.0 + rng() * 0.15;
    const h = 3.3 + rng() * 0.6;
    S.reset();
    S.set({ mat: MAT.TIMBER, color: jitterC(C(0x77532f), rng, 0.22), stage: [t0, t0 + 0.35, y, y + h + 0.7], death: [15.5 + sweep * 1.0 + rng() * 0.2, 0.6, DIE.SINK, rng()] });
    S.cylinder(x, y, z, 0.40, 0.36, h, 5, { flat: true });
    S.cone(x, y + h, z, 0.36, 0.65, 5, { flat: true });
    occMark(x, z, 3, 3, 0, BIT.VILLAGE);
  }
  // gate towers
  for (const g of gates) {
    for (const off of [-0.095, 0.095]) {
      const x = V.cx + Math.cos(g + off) * V.rx, z = V.cz - Math.sin(g + off) * V.rz;
      const y = footing(x, z, 3, 3, 0);
      S.reset().frame(x, y, z, g);
      S.set({ mat: MAT.TIMBER, color: C(0x6b4a2a), stage: [11.6, 12.5, y, y + 8.6], death: [15.8 + rng() * 0.5, 0.6, DIE.CRUMBLE, rng()] });
      for (const [sx, sz] of [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]]) S.beam([sx, 0, sz], [sx * 0.8, 5.6, sz * 0.8], 0.3);
      S.box(0, 4.6, 0, 2.6, 1.5, 2.6);
      S.set({ mat: MAT.THATCH, color: C(0xaa8848) });
      S.cone(0, 6.1, 0, 2.2, 2.1, 4, { rot: Math.PI / 4, flat: true });
      S.reset();
    }
  }
  // great hall by the square
  longhouse(-44, -214, 0.35, 18, 8, 9.4, [15.9, 0.8, DIE.CRUMBLE, 0.3], rng);
  occMark(-44, -214, 22, 12, 0.35, BIT.VILLAGE);
  // longhouses and round huts, spreading outward from the river
  let placed = 0;
  for (let tries = 0; tries < 2400 && placed < 15; tries++) {
    const x = V.cx + (rng() - 0.5) * 1.8 * V.rx, z = V.cz + (rng() - 0.5) * 1.75 * V.rz;
    if (Math.hypot((x - V.cx) / V.rx, (z - V.cz) / V.rz) > 0.84) continue;
    const ang = rng.range(-0.5, 0.5) + (rng() < 0.25 ? 1.57 : 0);
    const len = rng.range(10.5, 16), wid = rng.range(5.6, 7.2);
    if (occHit(x, z, len + 2.4, wid + 2.4, ang, BIT.VILLAGE) || !onLand(x, z, 9)) continue;
    occMark(x, z, len + 1.5, wid + 1.5, ang, BIT.VILLAGE);
    const outward = clamp((riverInfo(x, z).e - 8) / 70);
    longhouse(x, z, ang, len, wid, 8.7 + outward * 2.9 + rng() * 0.7, villageDeath(rng), rng);
    placed++;
  }
  placed = 0;
  for (let tries = 0; tries < 6000 && placed < 66; tries++) {
    const inside = placed < 50;
    const x = V.cx + (rng() - 0.5) * (inside ? 2 : 3.4) * V.rx, z = V.cz + (rng() - 0.5) * (inside ? 2 : 3.0) * V.rz;
    const q = Math.hypot((x - V.cx) / V.rx, (z - V.cz) / V.rz);
    if (inside ? q > 0.9 : (q < 1.15 || q > 1.7)) continue;
    const r = rng.range(2.9, 4.4);
    if (occHit(x, z, r * 2.5, r * 2.5, 0, BIT.VILLAGE) || !onLand(x, z, 7, -1)) continue;
    occMark(x, z, r * 2.3, r * 2.3, 0, BIT.VILLAGE);
    const outward = clamp((riverInfo(x, z).e - 8) / 80);
    roundHut(x, z, r, 8.45 + outward * 3.4 + rng() * 0.9, villageDeath(rng), rng);
    placed++;
  }
  for (let i = 0, n = 0; i < 400 && n < 34; i++) {
    const x = V.cx + (rng() - 0.5) * 3.2 * V.rx, z = V.cz + (rng() - 0.5) * 2.8 * V.rz;
    if (occHit(x, z, 3.2, 3.2, 0, BIT.VILLAGE) || !onLand(x, z, 6, -1)) continue;
    occMark(x, z, 3, 3, 0, BIT.VILLAGE);
    haystack(x, z, 10.4 + rng() * 2.6, villageDeath(rng), rng);
    n++;
  }
  // bonfire at the heart of the village
  {
    const [x, z] = center;
    const y = terrainHeight(x, z);
    S.reset();
    S.set({ mat: MAT.LAMP, color: [1.0, 0.38, 0.06], stage: [10.0, 10.4, y, y + 2.5], death: [15.7, 0.4, DIE.SINK, 0.11] });
    S.cone(x, y, z, 1.3, 2.2, 7);
    plume(x, y + 2, z, 10.2, 15.8, 14, { life: 2.4, wind: 6, rise: 5, s0: 1.2, s1: 5, color: [0.36, 0.33, 0.34], alpha: 0.4 });
  }

  // field strips, painted into the ground, each with its own place in the season cycle
  let fid = 1;
  const fields = (cx, cz, w, d, ang, strips) => {
    const c = Math.cos(ang), s = Math.sin(ang);
    for (let i = 0; i < strips; i++) {
      const off = (i - (strips - 1) / 2) * (w / strips);
      const x = cx + off * c, z = cz - off * s;
      for (const half of [-1, 1]) {
        const hx = x + half * d * 0.25 * s, hz = z + half * d * 0.25 * c;
        if (!onLand(hx, hz, 7, -1) || fid > 250) continue;
        const sw = w / strips - 1.3, sd = d / 2 - 1.6;
        maskRect(mask2, 3, hx, hz, sw, sd, ang, fid / 255, 'set');
        maskRect(mask3, 0, hx, hz, sw + 1, sd + 1, ang, clamp((((ang + (half > 0 ? 0.05 : -0.05)) % Math.PI) + Math.PI) % Math.PI / Math.PI), 'set');
        fid++;
      }
    }
  };
  fields(-106, -196, 38, 38, 0.28, 6);
  fields(-118, -244, 44, 40, -0.32, 6);
  fields(-80, -270, 40, 34, 0.62, 5);
  fields(-38, -286, 54, 36, 0.10, 8);
  fields(18, -272, 44, 36, -0.22, 6);
  fields(38, -222, 38, 42, 0.34, 6);
  fields(60, -256, 30, 34, -0.1, 4);
  // split-rail fences along the nearer fields
  for (const [ax, az, bx, bz] of [[-126, -176, -86, -177], [-86, -177, -84, -216], [-140, -222, -96, -222], [-66, -264, -10, -262], [-4, -252, 34, -250], [20, -198, 56, -208]]) {
    const pts = polyResample([[ax, az], [bx, bz]], 2.4);
    pts.forEach((p, i) => {
      if (!onLand(p.x, p.z, 4)) return;
      const y = terrainHeight(p.x, p.z);
      const t0 = 10.6 + i * 0.03;
      S.reset();
      S.set({ mat: MAT.TIMBER, color: C(0x6d5236), stage: [t0, t0 + 0.2, y, y + 1.3], death: [24.2 + rng() * 0.8, 0.4, DIE.SINK, rng()] });
      S.beam([p.x, y - 0.1, p.z], [p.x, y + 1.2, p.z], 0.24);
      if (i < pts.length - 1) {
        const q = pts[i + 1];
        S.beam([p.x, y + 0.95, p.z], [q.x, terrainHeight(q.x, q.z) + 0.95, q.z], 0.16);
      }
    });
  }
  // riverside: jetties and drying racks
  jetty(-34, -1, 9, 9.6, [16.0, 0.7, DIE.SINK, 0.4]);
  jetty(-58, -1, 7, 10.8, [16.2, 0.7, DIE.SINK, 0.7]);
  jetty(12, -1, 7.5, 11.4, [16.1, 0.7, DIE.SINK, 0.2]);

  // villagers
  for (const p of paths) WALKERS.push({ path: p, from: 9.2, to: 16.4, n: Math.round(polyLength(p) / 5.5), speed: [7, 13], kind: 0 });
  // dugout canoes
  for (let i = 0; i < 7; i++) {
    BOATS.push({ type: 'dugout', from: 9.3 + i * 0.35, to: 16.3 + (i % 3) * 0.2, x0: -150 + i * 44 + rng() * 16, speed: (i % 2 ? 1 : -1) * rng.range(9, 15), lane: rng.range(-0.55, 0.45) });
  }
}

// ---------- the hero class at a distance ----------
// level 1: seen from hundreds of metres (docked beside the hero); level 2: seen from kilometres.
function buildHeroLOD(level, seed = 1) {
  const near = level === 1;
  const g = new GB(near ? 20000 : 2200);
  const R = new Rand(seed * 77 + 5);
  const seg = near ? 40 : 10;
  const rad = (a, z0, z1, r0, r1, mat) => {
    const c = Math.cos(a), s = Math.sin(a);
    const P = (r, z) => v3(c * r, s * r, z);
    g.quad(P(r0, z0), P(r0, z1), P(r1, z1), P(r1, z0), mat, 3);
    g.quad(P(r0, z0), P(r1, z0), P(r1, z1), P(r0, z1), mat, 4);
  };
  // engineering hull with livery bands
  g.lathe(SZ(0), [[9, -82], [14.7, -80]], seg, MAT.DARK, 2);
  const bands = [[-80, -77, MAT.ORANGE], [-77, -52, MAT.CERAMIC], [-52, -49.5, MAT.TEAL], [-49.5, -27, MAT.CERAMIC], [-27, -24, MAT.ORANGE], [-24, -20, MAT.CERAMIC]];
  for (const [z0, z1, m] of bands) g.lathe(SZ(0), [[14.7, z0], [14.7, z1]], seg, m, 10 + z0);
  // hangar and cargo block, truss, tanks
  g.box(TRS(0, 0, 5), 24, 22, 50, MAT.CERAMIC, 21, near ? 2 : 0);
  g.box(TRS(0, 11.5, 5), 10, 2, 30, MAT.DECKLIT, 22);
  for (let i = 0; i < (near ? 16 : 4); i++) g.box(TRS(R.pick([-14, 14]), R.r(-8, 8), R.r(-15, 25)), 4.5, 4.5, 8, MAT.CARGO, i);
  g.rod(v3(0, 0, 30), v3(0, 0, 150), 3.4, near ? 12 : 6, MAT.METAL, 5);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + k * 0.6, z = 52 + k * 30;
    g.sphere(TRS(...cp(a, z, 13).toArray()), 10.5, near ? 24 : 8, near ? 16 : 6, i % 2 ? MAT.FROST : MAT.SILVER, i + k * 4);
  }
  // spinning habitat ring and spokes
  g.torus(SZ(112), 99.4, 5.0, near ? 128 : 28, near ? 12 : 5, MAT.CERAMIC, 31);
  g.torus(SZ(117), 99.4, 1.2, near ? 96 : 20, 4, MAT.ORANGE, 32);
  g.torus(SZ(107), 99.4, 1.2, near ? 96 : 20, 4, MAT.TEAL, 33);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.35; g.rod(cp(a, 112, 5), cp(a, 112, 95), 1.6, near ? 10 : 4, MAT.CERAMIC, 34); }
  const nw = near ? 220 : 36;
  for (let i = 0; i < nw; i++) {
    const a = i / nw * TAU;
    if (R.n() < 0.25) continue;
    for (const dz of [-5.1, 5.1]) g.box(basisMat(cp(a, 112 + dz, 99.4 + R.r(-2, 2)), tang(a), radial(a), ZAX), near ? 1.6 : 6, near ? 1.2 : 2, 0.3, MAT.DWINDOW, i);
  }
  // command module and bow shield
  g.lathe(SZ(0), [[3.4, 148], [11, 152], [12, 176], [5, 184], [3, 190]], seg, MAT.CERAMIC, 41);
  g.lathe(SZ(0), [[12.2, 162], [12.2, 165]], seg, MAT.ORANGE, 42);
  g.lathe(SZ(0), [[6, 201], [18, 199], [32, 193], [36.5, 189], [34, 188], [16, 196], [3, 197]].reverse(), near ? 48 : 12, MAT.BLACKTILE, 43);
  g.lathe(SZ(0), [[36.6, 188], [36.6, 190]], near ? 48 : 12, MAT.GOLD, 44);
  // radiators
  for (const deg of [90, 210, 330]) rad(deg * DEG, -138, -84, 12.2, 58, MAT.RADIATOR);
  g.rod(v3(0, 0, -142), v3(0, 0, -82), 4.0, near ? 12 : 6, MAT.METAL, 45);
  // shadow shield, fusion chamber, nozzle coils
  g.lathe(SZ(0), [[4, -145.5], [12, -143], [4, -140.4]], seg, MAT.BLACKTILE, 46);
  g.sphere(TRS(0, 0, -163, PI / 2), 9.4, near ? 32 : 8, near ? 20 : 6, MAT.GOLD, 47);
  for (const [z, r] of [[-173, 7.4], [-186.5, 11.6], [-200, 17.0]]) g.torus(SZ(z), r, 1.3, near ? 48 : 10, near ? 8 : 4, MAT.METAL, 48);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.rod(cp(a, -166, 9), cp(a, -200, 18), 0.5, near ? 6 : 3, MAT.METAL, 49); }
  if (near) {
    for (let i = 0; i < 420; i++) {
      const a = R.r(0, TAU), z = R.r(-78, -22);
      g.box(basisMat(cp(a, z, 14.7), tang(a), radial(a), ZAX), R.r(0.6, 2.8), R.r(0.2, 1.1), R.r(0.6, 3.4), R.pick([MAT.CERAMIC, MAT.CERAMIC, MAT.METAL, MAT.GOLD, MAT.DARK]), i);
    }
    for (let i = 0; i < 130; i++) {
      const a = R.pick([0.35, 0.9, 1.5, 2.4, 3.9, 5.9]) + R.r(-0.03, 0.03), z = R.r(-74, -28);
      g.box(basisMat(cp(a, z, 14.85), tang(a), radial(a), ZAX), 1.2, 0.2, 1.5, R.n() < 0.7 ? MAT.L_WARM : MAT.L_CYAN, i);
    }
    for (let i = 0; i < 200; i++) greeble(g, mm(TRS(R.pick([-12, 12]), R.r(-9, 9), R.r(-18, 28)), TRS(0, 0, 0, 0, 0, R.pick([PI / 2, -PI / 2]))), R.r(0.6, 2.2), R);
    for (let i = 0; i < 6; i++) { const a = R.r(0, TAU); g.rod(cp(a, 170, 11), cp(a, 170 + R.r(4, 16), 24), 0.25, 6, MAT.METAL, i); }
  }
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; g.sphere(TRS(...cp(a, 190, 37).toArray()), near ? 0.9 : 1.8, 6, 4, i % 2 ? MAT.L_RED : MAT.L_GREEN, i); }
  return g.build();
}

// a hull still on the slips: keel, frames and only part of its plating
function buildHalfHero(seed, stage) {
  const g = new GB(9000);
  const R = new Rand(seed * 131 + 9);
  g.rod(v3(0, 0, -200), v3(0, 0, 195), 2.8, 8, MAT.METAL, 2);
  for (let z = -180; z <= 185; z += 15) {
    const r = z > 150 ? 12 : z > 30 ? 13 : z > -20 ? 15 : 14.7;
    g.torus(SZ(z), r, 0.95, 28, 6, R.n() < 0.25 ? MAT.YELLOW : MAT.METAL, z);
    for (let i = 0; i < 4; i++) g.rod(v3(0, 0, z), cp(i / 4 * TAU + 0.4, z, r), 0.45, 4, MAT.METAL, i);
  }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.rod(cp(a, -82, 14.7), cp(a, 150, i % 2 ? 12.2 : 13), 0.6, 5, MAT.METAL, i); }
  // pressure vessels and tankage already slung inside the frame
  for (const [z, r, m] of [[-62, 8.6, MAT.GOLD], [-40, 8.6, MAT.GOLD], [-8, 10.4, MAT.FROST], [18, 10.4, MAT.FROST], [62, 6.8, MAT.CERAMIC], [96, 6.8, MAT.CERAMIC]]) g.sphere(TRS(0, 0, z), r, 20, 14, m, z + 3);
  // plating goes on from the stern forward
  const edge = lerp(-80, 150, stage);
  for (let z = -80; z < Math.min(edge, 28); z += 9) for (let i = 0; i < 20; i++) {
    if (z + 9 > edge - 30 && R.n() < 0.55) continue;
    curvedPanel(g, i / 20 * TAU, (i + 0.92) / 20 * TAU, z, z + 8.4, 14.7, 0.2, R.n() < 0.1 ? MAT.ORANGE : R.n() < 0.12 ? MAT.GOLD : MAT.CERAMIC, i);
  }
  g.torus(SZ(112), 99.4, 3.0, 48, 5, MAT.METAL, 3);
  const arc = TAU * clamp(stage * 1.2 - 0.1, 0.08, 0.85);
  g.torus(SZ(112), 99.4, 5.2, Math.max(6, Math.round(arc * 10)), 8, MAT.CERAMIC, 5, 0, arc);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.35; g.rod(cp(a, 112, 5), cp(a, 112, 95), 1.2, 6, MAT.METAL, 4); }
  if (stage > 0.4) g.lathe(SZ(0), [[3.4, 148], [11, 152], [12, 176], [5, 184], [3, 190]], 20, MAT.CERAMIC, 41);
  if (stage > 0.7) for (const deg of [90, 210, 330]) { const a = deg * DEG; g.quad(cp(a, -138, 12), cp(a, -84, 12), cp(a, -84, 58), cp(a, -138, 58), MAT.RADIATOR, 3); g.quad(cp(a, -138, 12), cp(a, -138, 58), cp(a, -84, 58), cp(a, -84, 12), MAT.RADIATOR, 4); }
  g.sphere(TRS(0, 0, -163, PI / 2), 9.4, 20, 14, stage > 0.5 ? MAT.GOLD : MAT.METAL, 47);
  for (const [z, r] of [[-173, 7.4], [-186.5, 11.6]]) g.torus(SZ(z), r, 1.3, 24, 6, MAT.METAL, 48);
  return g.build();
}

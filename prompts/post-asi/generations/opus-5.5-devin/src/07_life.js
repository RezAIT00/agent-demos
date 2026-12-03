// ===================== PEOPLE & ROBOTS =====================
const PEOPLE = [], BOTS = [];
const SHIRTS = [0xe8453c, 0xf39c12, 0xf7d038, 0x2ecc71, 0x1abc9c, 0x3498db, 0x9b59b6, 0xf4f1ea, 0xff6fa8, 0x22a6f2, 0xe67e22, 0x8e44ad, 0x27ae60, 0xff9ff3, 0x54a0ff, 0xfd79a8, 0x00cec9, 0xfdcb6e];
const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0xa0522d, 0x6b4226, 0xf5d0b0];
// kinds: stand | dance | loop | sit | lie | swim | pace | work
function person(kind, x, y, z, o = {}) {
  const p = { kind, x, y, z, ...o, a: o.a ?? R(0, TAU), ph: o.ph ?? rng(), shirt: C(o.shirt ?? pick(SHIRTS)), skin: C(pick(SKINS)) };
  (o.bot ? BOTS : PEOPLE).push(p);
  return p;
}
const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
const bot = (kind, x, y, z, o = {}) => person(kind, x, y, z, { ...o, bot: true });

// --- concert in the amphitheater ---
{
  const sx = AGO.x + 0.5, sz = AGO.z - 7.6;
  for (let i = 0; i < 64; i++) {
    const r = Math.sqrt(rng()) * 4.7, a = R(0, TAU);
    const x = AGO.x + 0.5 + Math.cos(a) * r, z = AGO.z + 0.5 + Math.sin(a) * r;
    person('dance', x, AGO.y, z, { a: faceTo(x, z, sx, sz) + R(-0.5, 0.5) });
  }
  for (let i = 0; i < 70; i++) {
    const r = R(6.0, 12.6), a = R(0.08, Math.PI - 0.08);
    const x = AGO.x + 0.5 + Math.cos(a) * r, z = AGO.z + 0.5 + Math.sin(a) * r;
    person(rng() < 0.55 ? 'dance' : 'sit', x, surfY(x, z), z, { a: faceTo(x, z, sx, sz) });
  }
  for (let i = 0; i < 4; i++) person('dance', AGO.x + 0.5 - 4.5 + i * 3, AGO.y + 1, AGO.z - 7.2, { a: 0, amp: 0.12, shirt: [0xffffff, 0xff4fa0, 0x30e0ff, 0xffd040][i] });
}
// --- the Steward's plaza ---
for (let i = 0; i < 46; i++) {
  const a = R(0, TAU), r = R(3, 11);
  const x = PLZ.x + 0.5 + Math.cos(a) * r, z = PLZ.z + 0.5 + Math.sin(a) * r;
  if (i % 3 === 0) person('stand', x, PLZ.y, z, { a: faceTo(x, z, PLZ.x, PLZ.z) + Math.PI });
  else person('loop', x, PLZ.y, z, { rx: R(1.5, 3.2), rz: R(1.2, 2.6), dir: rng() < 0.5 ? 1 : -1 });
}
for (let i = 0; i < 6; i++) bot('work', PLZ.x + 0.5 + R(-18, 18), PLZ.y, PLZ.z + 0.5 + R(-11, 11), {});
// --- fusion plaza ---
for (let i = 0; i < 22; i++) {
  const a = R(0, TAU), r = R(9, 12);
  const x = FUS.x + 0.5 + Math.cos(a) * r, z = FUS.z + 0.5 + Math.sin(a) * r;
  person(i % 2 ? 'loop' : 'stand', x, FUS.y, z, { a: faceTo(x, z, FUS.x, FUS.z), rx: 1.6, rz: 1.2 });
}
// --- museum visitors peering in ---
for (let i = 0; i < 30; i++) {
  const a = i / 30 * TAU + R(-0.05, 0.05), r = MUS.r + R(0.2, 0.9);
  const x = MUS.x + Math.cos(a) * r, z = MUS.z + Math.sin(a) * r;
  person('stand', x, MUS.y, z, { a: faceTo(x, z, MUS.x, MUS.z), sway: 0.25 });
}
bot('pace', MUS.x - 9, MUS.y, MUS.z + 13, { x1: MUS.x + 9, z1: MUS.z + 13 });
// --- chess park ---
for (let i = 0; i < 14; i++) {
  const a = i / 14 * TAU, r = 6.6;
  const x = CHESS.x + 0.5 + Math.cos(a) * r, z = CHESS.z + 0.5 + Math.sin(a) * r;
  person('stand', x, CHESS.y, z, { a: faceTo(x, z, CHESS.x, CHESS.z), sway: 0.4 });
}
// --- open-air library readers ---
for (let i = 0; i < 12; i++) {
  const a = i / 12 * TAU + 0.5, r = R(1.6, 2.6);
  const x = LIB.x + 0.5 + Math.cos(a) * r, z = LIB.z + 0.5 + Math.sin(a) * r;
  person(i % 3 ? 'sit' : 'stand', x, LIB.y, z, { a: a + Math.PI });
}
// --- arcology garden decks and balconies ---
for (const P of PLATFORMS) {
  if (P.crown) continue;
  const n = 4 + Math.floor(rng() * 5);
  for (let i = 0; i < n; i++) {
    const a = R(0, TAU), r = R(0.5, Math.max(0.6, P.r - 0.6));
    const x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
    if (i % 2) person('loop', x, P.y, z, { rx: Math.min(1.4, P.r * 0.3), rz: Math.min(1.2, P.r * 0.25) });
    else person('stand', x, P.y, z, { a: a, sway: 0.3 });
  }
  if (rng() < 0.6) bot('work', P.x + R(-1, 1), P.y, P.z + R(-1, 1));
}
// --- space elevator terminal ---
for (let i = 0; i < 18; i++) {
  const a = R(0, TAU), r = R(6.5, 10.5);
  const x = ELEV.x + 0.5 + Math.cos(a) * r, z = ELEV.z + 0.5 + Math.sin(a) * r;
  person(i % 3 ? 'stand' : 'loop', x, surfY(x, z), z, { a: faceTo(x, z, ELEV.x, ELEV.z) + Math.PI, rx: 1.2, rz: 1.0 });
}
for (let i = 0; i < 3; i++) bot('pace', ELEV.x - 6 + i * 4, surfY(ELEV.x, ELEV.z + 9), ELEV.z + 9, { x1: ELEV.x - 3 + i * 4, z1: ELEV.z + 4, carry: true });
// --- beach: sunbathers, umbrellas, swimmers, strollers ---
{
  let placed = 0, swim = 0, walk = 0;
  for (let i = 0; i < 6000 && (placed < 46 || swim < 46 || walk < 18); i++) {
    const x = R(-24, 116), z = R(-30, 30), c = cidx(Math.round(x), Math.round(z));
    const D = COL_D[c];
    if (ZONE[c] === Z.beach && D > 11.5 && D < 17 && placed < 46) {
      const y = TOP[c] + 1;
      if (placed % 3 === 0) {
        SB.matte.box(x, y + 1.2, z, 0.1, 2.4, 0.1, 0xf4f4f4);
        SB.matte.geo(new THREE.ConeGeometry(1.5, 0.7, 8), M4(x, y + 2.5, z), pick([0xff5b5b, 0xffc93c, 0x4dc3ff, 0xff8fd1, 0x7bed9f, 0xffffff]));
      }
      SB.matte.box(x + 0.9, y + 0.04, z, 0.8, 0.06, 1.9, pick([0xff7675, 0x74b9ff, 0xffeaa7, 0x55efc4, 0xfab1a0]));
      person(rng() < 0.6 ? 'lie' : 'sit', x + 0.9, y, z, { a: R(-0.4, 0.4) });
      placed++;
    } else if (ZONE[c] === Z.lagoon && WAT[c] === 4 && D > 3 && D < 9 && swim < 46) {
      person('swim', x, 4.84, z, { r: R(0.6, 1.6) }); swim++;
    } else if (ZONE[c] === Z.beach && D > 9.5 && D < 11.5 && walk < 18) {
      const n = polyNearest(SPINE, x, z, null), s = SPINE[n.i], s2 = SPINE[n.i + 1];
      const tx = s2[0] - s[0], tz = s2[1] - s[1], tl = Math.hypot(tx, tz);
      const L = R(5, 9);
      person('pace', x, TOP[c] + 1, z, { x1: x + tx / tl * L, z1: z + tz / tl * L, ground: true }); walk++;
    }
  }
}
// --- picnics in the meadows, painters, river strollers ---
{
  let groups = 0;
  for (let i = 0; i < 8000 && groups < 16; i++) {
    const x = R(-150, 130), z = R(-90, 20), c = cidx(Math.round(x), Math.round(z));
    if (!(COL_D[c] > 14) || (ZONE[c] !== Z.meadow && ZONE[c] !== Z.valley) || TOP[c] > 16 || isReserved(x, z, 3)) continue;
    if (grid[gidx(Math.round(x), TOP[c] + 1, Math.round(z))]) continue;
    const y = TOP[c] + 1;
    SB.matte.box(x, y + 0.04, z, 2.4, 0.06, 2.4, pick([0xe84343, 0x3d7cf0, 0xf2c231, 0xf27ec2]));
    SB.matte.box(x, y + 0.08, z, 0.9, 0.12, 0.6, 0xc8955a);
    const n = 3 + (groups % 2);
    for (let k = 0; k < n; k++) { const a = k / n * TAU; person('sit', x + Math.cos(a) * 1.05, y, z + Math.sin(a) * 1.05, { a: a + Math.PI }); }
    groups++;
  }
  const painters = [[-30, 6], [10, -10], [-120, -6], [96, -12]];
  for (const [px, pz] of painters) {
    const y = gY(px, pz);
    SB.matte.box(px + 0.8, y + 1.0, pz - 0.3, 0.9, 1.1, 0.08, 0xffffff, 0.3);
    SB.matte.box(px + 0.8, y + 1.05, pz - 0.26, 0.75, 0.9, 0.04, pick([0x6ec6ff, 0xffb46e, 0x9be37b]), 0.3);
    SB.matte.box(px + 0.8, y + 0.5, pz - 0.2, 0.08, 1.0, 0.08, 0x8a5a36);
    person('stand', px, y, pz + 0.6, { a: Math.PI + 0.3, sway: 0.2 });
  }
  let w = 0;
  for (let i = 0; i < 9000 && w < 46; i++) {
    const x = R(-120, 0), z = R(-90, 20), c = cidx(Math.round(x), Math.round(z));
    if (ZONE[c] !== Z.bank || WAT[c] > TOP[c] || !(COL_D[c] > 6)) continue;
    if (grid[gidx(Math.round(x), TOP[c] + 1, Math.round(z))]) continue;
    const a = R(0, TAU), L = R(4, 8);
    person('pace', x, TOP[c] + 1, z, { x1: x + Math.cos(a) * L, z1: z + Math.sin(a) * L, ground: true }); w++;
  }
  // strollers on meadow paths everywhere
  for (let i = 0, n = 0; i < 9000 && n < 70; i++) {
    const x = R(-170, 175), z = R(-100, 40), c = cidx(Math.round(x), Math.round(z));
    if (!(COL_D[c] > 6) || TOP[c] > 18 || ZONE[c] === Z.lagoon || WAT[c] > TOP[c] || isReserved(x, z, 0)) continue;
    if (grid[gidx(Math.round(x), TOP[c] + 1, Math.round(z))]) continue;
    person('loop', x, TOP[c] + 1, z, { rx: R(1.5, 3.2), rz: R(1.2, 2.5), ground: true, dir: rng() < 0.5 ? 1 : -1 }); n++;
  }
}
// --- mass-driver spectators, keepers, workers ---
for (let i = 0; i < 8; i++) { const x = MD.station.x + R(-5, 5), z = MD.station.z + R(5, 9); person('stand', x, gY(x, z), z, { a: faceTo(x, z, MD.end.x, MD.end.z), sway: 0.2 }); }
for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; bot('work', SBD.x + 0.5 + Math.cos(a) * 9, SBD.g, SBD.z + 0.5 + Math.sin(a) * 9, {}); }
for (let i = 0; i < 4; i++) bot('pace', SBD.fab.x - 6 + i * 2, SBD.fab.y, SBD.fab.z + 7, { x1: SBD.x + 4, z1: SBD.z + 8, carry: true });
// harvester robots along the terraced farm rows
{
  let n = 0;
  for (let i = 0; i < 9000 && n < 26; i++) {
    const x = R(0, 70), z = R(-110, -70), c = cidx(Math.round(x), Math.round(z));
    if (ZONE[c] !== Z.farm || TOP[cidx(Math.round(x), Math.round(z) + 1)] !== TOP[c]) continue;
    bot('pace', x, TOP[c] + 1, z, { x1: x + R(4, 9), z1: z, ground: true, harvester: true }); n++;
  }
  for (let i = 0; i < 4; i++) { const s = SOLAR[i * 5 % SOLAR.length]; bot('pace', s.x - 2, s.y, s.z + 1.9, { x1: s.x + 6, z1: s.z + 1.9 }); }
}
// robots gardening / serving around the island
for (let i = 0, n = 0; i < 6000 && n < 24; i++) {
  const x = R(-160, 170), z = R(-95, 35), c = cidx(Math.round(x), Math.round(z));
  if (!(COL_D[c] > 8) || TOP[c] > 18 || WAT[c] > TOP[c] || isReserved(x, z, 0)) continue;
  if (grid[gidx(Math.round(x), TOP[c] + 1, Math.round(z))]) continue;
  bot(n % 2 ? 'work' : 'pace', x, TOP[c] + 1, z, { x1: x + R(-5, 5), z1: z + R(-5, 5), ground: true, carry: n % 4 === 1 }); n++;
}

// --- meshes ---
const humanBody = (() => {
  const g = new GB(), k = 0.22, L = new THREE.Color(k, k, k), W = C(0xffffff);
  g.box(-0.1, 0.38, 0, 0.17, 0.76, 0.2, L); g.box(0.1, 0.38, 0, 0.17, 0.76, 0.2, L);
  g.box(0, 1.07, 0, 0.48, 0.64, 0.27, W);
  g.box(-0.3, 1.03, 0, 0.12, 0.56, 0.15, W); g.box(0.3, 1.03, 0, 0.12, 0.56, 0.15, W);
  return g.build();
})();
const humanHead = (() => { const g = new GB(); g.box(0, 1.56, 0, 0.32, 0.32, 0.32, C(0xffffff)); g.box(0, 1.73, -0.02, 0.34, 0.08, 0.34, new THREE.Color(0.25, 0.2, 0.18)); return g.build(); })();
const robotBody = (() => {
  const g = new GB();
  g.box(-0.12, 0.38, 0, 0.18, 0.76, 0.22, 0x8f969f); g.box(0.12, 0.38, 0, 0.18, 0.76, 0.22, 0x8f969f);
  g.box(0, 1.08, 0, 0.56, 0.66, 0.34, 0xf7f7f5); g.box(-0.36, 1.04, 0, 0.13, 0.6, 0.16, 0xe9eaec); g.box(0.36, 1.04, 0, 0.13, 0.6, 0.16, 0xe9eaec);
  g.box(0, 1.6, 0, 0.36, 0.34, 0.34, 0xf7f7f5);
  return g.build();
})();
const robotVisor = (() => { const g = new GB(); g.box(0, 1.62, 0.17, 0.3, 0.1, 0.03, new THREE.Color(1.2, 4.0, 4.8)); g.box(0, 1.15, 0.175, 0.14, 0.14, 0.02, new THREE.Color(1.2, 4.0, 4.8)); return g.build(); })();
const crateGeo = new THREE.BoxGeometry(0.55, 0.45, 0.45);
const humanMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
const PB = makeInst(humanBody, humanMat, PEOPLE.length);
const PH = makeInst(humanHead, humanMat, PEOPLE.length);
PEOPLE.forEach((p, i) => { PB.setColorAt(i, p.shirt); PH.setColorAt(i, p.skin); });
const RB = makeInst(robotBody, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.1 }), BOTS.length);
const RV = makeInst(robotVisor, new THREE.MeshBasicMaterial({ vertexColors: true }), BOTS.length, { cast: false });
const RC = makeInst(crateGeo, new THREE.MeshStandardMaterial({ color: 0xc9945a, roughness: 0.8 }), BOTS.length);
STATS.people = PEOPLE.length; STATS.robots = BOTS.length;
function poseAgent(p, t, out) {
  let x = p.x, y = p.y, z = p.z, a = p.a, s = 1.3, rx = 0, sy = 1;
  const T = TAU * (t / LOOP);
  switch (p.kind) {
    case 'stand': a += (p.sway || 0.15) * Math.sin(T * 2 + p.ph * TAU); y += 0.02 * Math.sin(T * 8 + p.ph * 9); break;
    case 'dance': { const b = Math.abs(Math.sin(T * 16 + p.ph * TAU)); y += (p.amp ?? 0.32) * b; a += 0.5 * Math.sin(T * 4 + p.ph * TAU); break; }
    case 'sit': sy = 0.66; a += 0.1 * Math.sin(T * 2 + p.ph * 7); break;
    case 'lie': rx = -Math.PI / 2; y += 0.2; z -= 0.8; break;
    case 'swim': { const w = T + p.ph * TAU; x += Math.cos(w) * p.r; z += Math.sin(w) * p.r; y = 4.84 - 1.65 + 0.1 * Math.sin(T * 12 + p.ph * 5); a = w + Math.PI; break; }
    case 'loop': {
      const w = (p.dir || 1) * T + p.ph * TAU;
      x += Math.cos(w) * p.rx - Math.cos(p.ph * TAU) * p.rx; z += Math.sin(w) * p.rz - Math.sin(p.ph * TAU) * p.rz;
      a = Math.atan2(-Math.sin(w) * p.rx * (p.dir || 1), Math.cos(w) * p.rz * (p.dir || 1));
      if (p.ground) y = TOP[cidx(Math.round(x), Math.round(z))] + 1;
      y += 0.06 * Math.abs(Math.sin(T * 14 + p.ph * 3));
      break;
    }
    case 'pace': {
      const f = 0.5 - 0.5 * Math.cos(T + p.ph * TAU), v = Math.sin(T + p.ph * TAU);
      x = lerp(p.x, p.x1, f); z = lerp(p.z, p.z1, f);
      a = Math.atan2((p.x1 - p.x) * Math.sign(v || 1), (p.z1 - p.z) * Math.sign(v || 1));
      if (p.ground) y = TOP[cidx(Math.round(x), Math.round(z))] + 1;
      y += 0.05 * Math.abs(Math.sin(T * 12 + p.ph * 3));
      if (p.harvester) s = 1.0;
      break;
    }
    case 'work': { rx = 0.45 * (0.5 + 0.5 * Math.sin(T * 4 + p.ph * TAU)); a += 0.6 * Math.sin(T + p.ph * 5); break; }
  }
  out.x = x; out.y = y; out.z = z; out.a = a; out.s = s; out.rx = rx; out.sy = sy;
}
{
  const o = {};
  onFrame(t => {
    PEOPLE.forEach((p, i) => { poseAgent(p, t, o); setInst(PB, i, o.x, o.y, o.z, o.a, o.s, o.rx, 0, o.sy * o.s); setInst(PH, i, o.x, o.y, o.z, o.a, o.s, o.rx, 0, o.sy * o.s); });
    BOTS.forEach((p, i) => {
      poseAgent(p, t, o);
      setInst(RB, i, o.x, o.y, o.z, o.a, o.s, o.rx, 0, o.sy * o.s); setInst(RV, i, o.x, o.y, o.z, o.a, o.s, o.rx, 0, o.sy * o.s);
      if (p.carry) setInst(RC, i, o.x + Math.sin(o.a) * 0.42, o.y + 1.15, o.z + Math.cos(o.a) * 0.42, o.a); else RC.setMatrixAt(i, HIDE);
    });
    PB.instanceMatrix.needsUpdate = PH.instanceMatrix.needsUpdate = RB.instanceMatrix.needsUpdate = RV.instanceMatrix.needsUpdate = RC.instanceMatrix.needsUpdate = true;
  });
}

// ===================== REWILDED VALLEY: mammoths, dodos, elk =====================
const mammothGeo = (calf) => {
  const g = new GB(), fur = C(0x6b4329), dark = C(0x4a2d1b), tusk = C(0xf3ead6);
  g.box(0, 2.5, 0, 2.7, 2.3, 4.2, fur); g.box(0, 3.7, 0.6, 2.4, 0.9, 2.6, dark);   // body + hump
  g.box(0, 1.6, 0, 2.8, 0.5, 4.0, dark);                                          // shaggy skirt
  g.box(0, 3.3, 2.6, 1.9, 1.9, 1.5, fur); g.box(0, 4.3, 2.4, 1.4, 0.6, 1.0, dark); // head + dome
  g.box(0, 2.4, 3.45, 0.55, 1.1, 0.55, fur); g.box(0, 1.5, 3.6, 0.45, 1.0, 0.45, fur); g.box(0, 0.9, 3.85, 0.4, 0.6, 0.4, dark); // trunk
  if (!calf) for (const s of [-1, 1]) { g.box(s * 0.6, 2.4, 3.35, 0.24, 0.24, 0.9, tusk); g.box(s * 0.75, 2.05, 4.0, 0.22, 0.22, 0.8, tusk); g.box(s * 0.65, 2.25, 4.45, 0.2, 0.5, 0.2, tusk); }
  for (const s of [-1, 1]) g.box(s * 1.05, 3.4, 2.3, 0.3, 0.9, 0.7, dark);         // ears
  g.box(0, 2.6, -2.25, 0.25, 0.9, 0.25, dark);                                    // tail
  return g.build();
};
const legGeo = new THREE.BoxGeometry(0.75, 1.55, 0.75).translate(0, -0.78, 0);
const MAMMOTHS = [];
{
  const ctr = { x: -118, z: -40 };
  for (let i = 0; i < 8; i++) MAMMOTHS.push({ calf: i >= 6, delay: i * 1.4 + (i >= 6 ? -0.5 : 0), off: [(i % 2 ? 1 : -1) * (1.5 + (i % 3)), 0] });
  const geoA = mammothGeo(false), geoC = mammothGeo(true);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const bodies = makeInst(geoA, mat, 6), calves = makeInst(geoC, mat, 2);
  const legs = makeInst(legGeo, new THREE.MeshStandardMaterial({ color: 0x55331f, roughness: 0.95 }), 32);
  const herdPath = t => { const w = TAU * t / LOOP; return [ctr.x + 17 * Math.sin(w), ctr.z + 9 * Math.sin(2 * w)]; };
  const legM = new THREE.Matrix4(), base = new THREE.Matrix4(), tmp = new THREE.Matrix4(), q = new THREE.Quaternion();
  onFrame(t => {
    MAMMOTHS.forEach((m, i) => {
      const tt = t - m.delay;
      const [hx, hz] = herdPath(tt), [nx, nz] = herdPath(tt + 0.1);
      const head = Math.atan2(nx - hx, nz - hz);
      const ox = Math.cos(head) * m.off[0], oz = -Math.sin(head) * m.off[0];
      const x = hx + ox, z = hz + oz, sc = m.calf ? 0.55 : 1;
      const y = TOP[cidx(Math.round(x), Math.round(z))] + 1;
      const bob = 0.08 * Math.abs(Math.sin(TAU * t / LOOP * 10 + i));
      q.setFromEuler(new THREE.Euler(0, head, 0));
      base.compose(vec(x, y + bob * sc, z), q, vec(sc, sc, sc));
      (m.calf ? calves : bodies).setMatrixAt(m.calf ? i - 6 : i, base);
      for (let k = 0; k < 4; k++) {
        const lx = (k & 1 ? 0.85 : -0.85), lz = (k < 2 ? 1.3 : -1.3);
        const sw = 0.45 * Math.sin(TAU * t / LOOP * 10 + i + (k === 0 || k === 3 ? 0 : Math.PI));
        legM.makeRotationX(sw).setPosition(lx, 1.55, lz);
        tmp.multiplyMatrices(base, legM);
        legs.setMatrixAt(i * 4 + k, tmp);
      }
    });
    bodies.instanceMatrix.needsUpdate = calves.instanceMatrix.needsUpdate = legs.instanceMatrix.needsUpdate = true;
  });
  for (let i = 0; i < 3; i++) person('pace', ctr.x - 20 + i * 18, gY(ctr.x - 20 + i * 18, ctr.z + 14), ctr.z + 14, { x1: ctr.x - 14 + i * 18, z1: ctr.z + 16, ground: true, shirt: 0x6a9a3a });
}
{
  // dodos waddling in little circles
  const g = new GB();
  g.box(0, 0.55, 0, 0.7, 0.62, 0.9, 0x7d8a99); g.box(0, 1.0, 0.42, 0.42, 0.42, 0.42, 0x8d98a6);
  g.box(0, 0.95, 0.75, 0.22, 0.2, 0.4, 0xf2c94c); g.box(0, 0.7, -0.5, 0.4, 0.35, 0.25, 0xf4f1ea);
  g.box(-0.15, 0.12, 0.05, 0.12, 0.25, 0.12, 0xf2c94c); g.box(0.15, 0.12, 0.05, 0.12, 0.25, 0.12, 0xf2c94c);
  const DOD = [];
  for (let i = 0; i < 7; i++) DOD.push({ x: -96 + R(-8, 8), z: -30 + R(-6, 6), r: R(0.8, 1.8), ph: rng() });
  const im = makeInst(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), DOD.length);
  onFrame(t => {
    DOD.forEach((d, i) => {
      const w = TAU * (t / LOOP * 2 + d.ph);
      const x = d.x + Math.cos(w) * d.r, z = d.z + Math.sin(w) * d.r;
      setInst(im, i, x, TOP[cidx(Math.round(x), Math.round(z))] + 1 + 0.05 * Math.abs(Math.sin(w * 8)), z, w + Math.PI, 1.15, 0, 0.12 * Math.sin(w * 8));
    });
    im.instanceMatrix.needsUpdate = true;
  });
}
{
  // elk grazing at the forest edge
  const g = new GB(), b = C(0x8a5a33), d = C(0x5e3b22), an = C(0xd9c19a);
  g.box(0, 1.6, 0, 0.9, 0.9, 2.1, b); g.box(0, 1.55, -0.95, 0.75, 0.6, 0.3, C(0xe8d7b8));
  for (const [lx, lz] of [[-0.3, 0.8], [0.3, 0.8], [-0.3, -0.8], [0.3, -0.8]]) g.box(lx, 0.6, lz, 0.18, 1.2, 0.18, d);
  const head = new GB();
  head.box(0, 0.5, 0.25, 0.4, 0.9, 0.4, b); head.box(0, 0.85, 0.75, 0.38, 0.38, 0.7, d);
  for (const s of [-1, 1]) { head.box(s * 0.3, 1.35, 0.55, 0.08, 0.7, 0.08, an); head.box(s * 0.5, 1.6, 0.45, 0.4, 0.08, 0.08, an); head.box(s * 0.35, 1.75, 0.7, 0.08, 0.4, 0.08, an); }
  const ELK = [];
  for (let i = 0; i < 6; i++) ELK.push({ x: -150 + R(-10, 14), z: -58 + R(-8, 10), a: R(0, TAU), ph: rng() });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const bodies = makeInst(g.build(), mat, ELK.length), heads = makeInst(head.build(), mat, ELK.length);
  const base = new THREE.Matrix4(), hm = new THREE.Matrix4(), tmp = new THREE.Matrix4();
  onFrame(t => {
    ELK.forEach((e, i) => {
      const w = TAU * (t / LOOP + e.ph);
      const x = e.x + Math.cos(w) * 1.6, z = e.z + Math.sin(w) * 1.0, a = e.a + 0.25 * Math.sin(w);
      base.compose(vec(x, TOP[cidx(Math.round(x), Math.round(z))] + 1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)), vec(1.3, 1.3, 1.3));
      bodies.setMatrixAt(i, base);
      const graze = 0.5 + 0.5 * Math.sin(TAU * t / LOOP * 3 + e.ph * 7);
      hm.makeRotationX(graze * 1.2).setPosition(0, 1.8, 0.9);
      tmp.multiplyMatrices(base, hm);
      heads.setMatrixAt(i, tmp);
    });
    bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  });
}
addBeam(-118, gY(-118, -26), -26);
addBeam(32, gY(32, -88), -88);

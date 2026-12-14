// ================================================================ LIFE: crews, crowds, carts, boat, sparks, steam
_rng = mulberry32(777);
const PLANKS = [], BARROWS = [];
const loc = (x, z, yaw, lx, lz) => [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
const TEAMS = [];          // riveting teams (spark emitters)
const FORGES = [];         // glowing coal baskets
function bridgeY(x, z) {
  if (x > BR.x0 + 0.5 && x < BR.x1 - 0.5 && z > BR.z0 - 0.5 && z < BR.z1 + 1.5) { const u = Math.min(x - BR.x0, BR.x1 - x); return 2.02 + clamp(u / 1.4, 0, 3); }
  return GY;
}

// ---------------------------------------------------------------- tower crews
function mkTeam(wx, wy, wz, yaw, rivX, rivY, rivZ, pushX, pushZ, o = {}) {
  // riveter at (wx,wy,wz) facing yaw ; holder next to him ; spark point (rivX,rivY,rivZ)
  const T = 0.5 + rnd() * 0.18, ph0 = rnd() * 3;
  const rv = mkPerson('worker', { x: wx, y: wy, z: wz, yaw, mode: 'hammer', T, ph0, apron: true });
  const right = [Math.cos(yaw), -Math.sin(yaw)];
  const ho = mkPerson('worker', { x: wx + right[0] * -1.1 * (o.hs || 1), y: wy, z: wz + right[1] * -1.1 * (o.hs || 1), yaw, mode: 'hold' });
  TEAMS.push({ x: rivX, y: rivY, z: rivZ, dx: pushX, dz: pushZ, T, ph0 });
  if (o.heater) {
    const [hx, hz] = o.heater;
    mkPerson('worker', { x: hx, y: wy, z: hz, yaw: o.heaterYaw || 0, mode: 'heat', apron: true });
    FORGES.push({ x: hx + Math.sin(o.heaterYaw || 0) * 0.95, y: wy + 0.35, z: hz + Math.cos(o.heaterYaw || 0) * 0.95 });
  }
}
// hung staging on the legs
for (const st of TWM.stage) {
  const c = tw(st.x, st.y, st.z);
  const nx = st.nx, nz = st.nz, ax = st.ax, az = st.az;
  const yaw = st.yaw;
  const pos = (u, v) => [c[0] + ax * u + nx * v, c[2] + az * u + nz * v];
  const [rx, rz] = pos(-st.len * 0.22, -st.dep * 0.5 + 0.55);
  const spot = [c[0] + ax * (-st.len * 0.22 + 0.5) - nx * (st.dep / 2 + 0.05), c[1] + 1.15, c[2] + az * (-st.len * 0.22 + 0.5) - nz * (st.dep / 2 + 0.05)];
  const [hx, hz] = pos(st.len * 0.38, -0.2);
  mkTeam(rx, c[1], rz, yaw, spot[0], spot[1], spot[2], nx, nz, { heater: [hx, hz], heaterYaw: Math.atan2(ax, az) });
}
// first platform: crews at the pylon bases
{
  const d = TWM.decks.P1; const y = GY + d.y;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    // facing the pylon along x
    let c = tw(sx * 7.7, 0, sz * 11.8);
    mkTeam(c[0], y, c[2], sx > 0 ? PI / 2 : -PI / 2, c[0] + sx * 1.0, y + 1.2, c[2] - sz * 0.6, -sx * 0.4, 0, { hs: sz, heater: tw(sx * 3.4, 0, sz * 12.6).filter((v, i) => i !== 1), heaterYaw: sz > 0 ? PI : 0 });
    // facing the pylon along z
    c = tw(sx * 11.8, 0, sz * 7.7);
    mkTeam(c[0], y, c[2], sz > 0 ? 0 : PI, c[0] - sx * 0.6, y + 1.2, c[2] + sz * 1.0, 0, -sz * 0.4, { hs: sx });
  }
}
// second platform west half
for (const sz of [-1, 1]) {
  const y = GY + TWM.decks.P2.y;
  const c = tw(-3.9, 0, sz * 6.3);
  mkTeam(c[0], y, c[2], -PI / 2, c[0] - 1.0, y + 1.2, c[2] - sz * 0.5, 0.4, 0, { hs: sz });
  const c2 = tw(-6.6, 0, sz * 3.4); mkPerson('worker', { x: c2[0], y, z: c2[2], yaw: PI / 2, mode: 'stand', look: true });
}
// scaffold platforms
for (const sc of TWM.scaff) {
  const sx = Math.sign(sc.x), sz = Math.sign(sc.z);
  const c = tw(sc.x, sc.y, sc.z);
  const yaw = Math.atan2(sx, sz);
  const fwd = [Math.sin(yaw), Math.cos(yaw)];
  const rt = [Math.cos(yaw), -Math.sin(yaw)];
  mkTeam(c[0] - fwd[0] * 0.5 + rt[0] * 0.5, c[1], c[2] - fwd[1] * 0.5 + rt[1] * 0.5, yaw, c[0] + fwd[0] * 0.5 + rt[0] * 0.5, c[1] + 1.2, c[2] + fwd[1] * 0.5 + rt[1] * 0.5, -fwd[0], -fwd[1], { hs: 0.9 });
}
// workers balancing along beams
for (const wb of TWM.walk) {
  const a = tw(wb.a[0], 0, wb.a[2]), b = tw(wb.b[0], 0, wb.b[2]);
  const n = 1;
  for (let i = 0; i < n; i++) addWalker('worker', [[a[0], a[2]], [b[0], b[2]]], { y: GY + wb.y, speed: 0.7 + rnd() * 0.4, look: true });
}

// ---------------------------------------------------------------- walkers (sinusoidal ping-pong along a polyline)
function trimPts(pts, lane) { // keep only the part of a straight path whose (lane-offset) points lie on the island
  const [a, b] = pts; const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; const nx = dz / L, nz = -dx / L;
  const at = (u) => [a[0] + dx * u + nx * lane, a[1] + dz * u + nz * lane];
  const ok = (u) => { const p = at(u); return islandS(p[0], p[1]) < 0.9; };
  let lo = 0.5, hi = 0.5; if (!ok(0.5)) return [[a[0] + dx * 0.5, a[1] + dz * 0.5], [a[0] + dx * 0.5 + 0.01, a[1] + dz * 0.5]];
  while (lo > 0 && ok(lo - 0.01)) lo -= 0.01; while (hi < 1 && ok(hi + 0.01)) hi += 0.01;
  return [[a[0] + dx * Math.max(0, lo), a[1] + dz * Math.max(0, lo)], [a[0] + dx * Math.min(1, hi), a[1] + dz * Math.min(1, hi)]];
}
function trimEnd(p, q) { // pull q inwards (towards p) until it is on the island
  let [x, z] = q; for (let i = 0; i < 80 && islandS(x, z) > 0.86; i++) { x += (p[0] - x) * 0.05; z += (p[1] - z) * 0.05; } return [x, z];
}
function addWalker(kind, pts, o = {}) {
  if (pts.length === 2 && !o.noTrim) { pts = trimPts(pts, o.lane || 0); }
  const path = new Path(pts, false, 1.0);
  const L = Math.max(0.5, path.length);
  const sp = o.speed || (0.9 + rnd() * 0.5);
  const w = 2 * sp / L, phi = (o.phase !== undefined ? o.phase : rnd() * TAU);
  const P = mkPerson(kind, Object.assign({ mode: o.mode || 'walk', look: o.look, parasol: o.parasol }, o.pp || {}));
  P.upd = (P, t) => {
    const th = w * t + phi;
    const m = L * 0.5 * (1 - Math.cos(th));
    const v = Math.sin(th);
    const q = path.at(m);
    const nrm = [Math.cos(q.yaw), -Math.sin(q.yaw)];
    P.x = q.x + nrm[0] * (o.lane || 0); P.z = q.z + nrm[1] * (o.lane || 0);
    P.yaw = q.yaw + PI * sstep(-0.3, 0.3, -v);
    P.y = o.yFn ? o.yFn(P.x, P.z) : (o.y !== undefined ? o.y : GY);
    const D = (L / 2) * (2 * Math.floor(th / PI) + (1 - Math.cos(th - PI * Math.floor(th / PI))));
    P.gp = D * 2.5; P.gs = Math.min(1, Math.abs(v) * 2.2);
  };
  return P;
}
// deck stroll / carrying on first platform
{
  const y = GY + TWM.decks.P1.y;
  const rows = [[[-5.5, 13.4], [5.5, 13.4]], [[-5.5, -13.4], [5.5, -13.4]], [[13.4, -5.5], [13.4, 5.5]], [[-13.4, -5.5], [-13.4, 5.5]]];
  for (const r of rows) { const A = tw(r[0][0], 0, r[0][1]), B = tw(r[1][0], 0, r[1][1]); addWalker('worker', [[A[0], A[2]], [B[0], B[2]]], { y, speed: 0.8 }); addWalker('worker', [[A[0], A[2]], [B[0], B[2]]], { y, speed: 0.8, lane: 0.9, phase: 2.0 }); }
  // groups chatting near the hole
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4; const c = tw(Math.cos(a) * 5.8, 0, Math.sin(a) * 5.8); mkPerson('worker', { x: c[0], y, z: c[2], yaw: a + PI + (rnd() - 0.5), mode: 'stand', look: i % 2 === 0 }); }
}
// P1 steam hoist engines (dynamic pool boxes) + steam
const HOISTS = [[-6.8, 24.5, 9.8, 0], [6.6, 24.5, -10.0, PI], [-11.5, 24.5, -4, PI / 2]];
for (const h of HOISTS) {
  const w = tw(h[0], h[1], h[2]);
  addSmoke({ x: w[0] + Math.sin(h[3]) * 0.0, y: w[1] + 3.1, z: w[2], rate: 2.4, life: 2.8, rise: 2.0, s0: 0.5, s1: 1.9, c0: 0xffffff, c1: 0xdcdcdc, wind: [0.45, -0.25], jit: 0.12 });
}
function drawHoists(t) {
  for (const h of HOISTS) {
    const w = tw(h[0], h[1], h[2]); const yaw = h[3];
    rootMat(MA, w[0], w[1], w[2], yaw);
    partMat(MB, MA, 0, 0.65, 0, 0, 0, 0, 0, 0, 0, 2.3, 1.1, 1.2); POOL.push(MB, 0x2f3a34);
    partMat(MB, MA, 0, 0.35, 0, 0, 0, 0, 0, 0, 0, 2.4, 0.3, 1.3); POOL.push(MB, 0x7a2e26);
    partMat(MB, MA, 0.8, 2.0, 0, 0, 0, 0, 0, 0, 0, 0.5, 2.2, 0.5); POOL.push(MB, 0x1e1e20);
    partMat(MB, MA, 0.8, 3.15, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.2, 0.7); POOL.push(MB, 0xb79a45);
    partMat(MB, MA, -1.6, 0.6, 0, 0, 0, 0, 0, 0, 0, 1.0, 1.0, 1.4); POOL.push(MB, 0x8a6a42);
    // flywheel
    const ang = t * 4 + h[0];
    partMat(MF, MA, -0.4, 1.0, 0.85, 0, 0, ang, 0, 0, 0, 1, 1, 1);
    for (let i = 0; i < 3; i++) { partMat(MB, MF, 0, 0, 0, 0, 0, i * PI / 3, 0, 0, 0, 0.1, 1.4, 0.12); POOL.push(MB, 0x3a3a3e); }
  }
}
UPDATERS.push(drawHoists);

// ---------------------------------------------------------------- cranes
{
  const A = TWM.decks.P1.y, P2y = TWM.decks.P2.y;
  mkCrane({ x: TOWER.x + 0, y: GY + A, z: TOWER.z + 6.2, mast: 6, jib: 11.5, T: 14, off: 2, gl: 5, phiP: 0, phiL: 2.45, hLow: 6.5, hHigh: GY + A + 4.7, hPlace: GY + A + 1.35 });
  mkCrane({ x: TOWER.x + 0, y: GY + A, z: TOWER.z - 6.2, mast: 6, jib: 11.5, T: 14, off: 9.5, gl: 5, phiP: PI, phiL: -0.69, hLow: 6.5, hHigh: GY + A + 4.7, hPlace: GY + A + 1.35 });
  mkCrane({ x: TOWER.x - 3.2, y: GY + P2y, z: TOWER.z - 3.2, mast: 5, jib: 6.2, s: 0.85, T: 21, off: 9, gl: 4.5, phiP: 0.785, phiL: 2.2, hLow: 6.5, hHigh: GY + P2y + 3.3, hPlace: GY + 48.85, tint: 0xd0602f });
  mkCrane({ x: TOWER.x + 1.0, y: GY + 91.5, z: TOWER.z + 1.0, mast: 4, jib: 5, s: 0.55, T: 17, off: 3, gl: 3.6, phiP: -PI / 2, phiL: 0.0, hLow: GY + 48.5 + 1.35 + 0.0, hHigh: GY + 93.0, hPlace: GY + 91.5 + 1.35, tint: 0xd0602f });
  const cr = (sx, sz, y, mast, jib, s, T, off) => {
    const w = W(y) + 0.95; const p = tw(sx * w, y, sz * w);
    mkCrane({ x: p[0], y: p[1], z: p[2], mast, jib, s, T, off, gl: 3.4, phiP: Math.atan2(sx, sz), phiL: Math.atan2(-sx, -sz) + (sx * sz > 0 ? 0.35 : -0.35), hLow: p[1] - 8.4, hHigh: p[1] + mast * s - 0.6, hPlace: p[1] - 1.1, tint: 0xd0602f });
    // bracket under the crane
    return p;
  };
  cr(-1, 1, 58, 3.2, 4.6, 0.8, 12, 1); cr(1, 1, 76, 3, 4.2, 0.7, 10, 6); cr(1, -1, 40, 3.5, 5, 0.85, 11, 3); cr(-1, 1, 34.5, 3, 4.4, 0.75, 13, 8);
  // ground derricks
  mkCrane({ x: -32, y: GY, z: -21, mast: 9, jib: 9, s: 1, T: 15, off: 4, gl: 5.2, phiP: Math.atan2(-7, -5), phiL: Math.atan2(6, 7), hLow: 12.6, hHigh: 17.5, hPlace: 3.9 });
  mkCrane({ x: 33, y: GY, z: -21, mast: 9, jib: 9, s: 1, T: 16, off: 11, gl: 5.2, phiP: Math.atan2(7, -7), phiL: 1.15, hLow: 12.6, hHigh: 17.5, hPlace: 3.9 });
}
function drawCraneBrackets(t) {
  for (const C of CRANES) if (C.id >= 4 && C.id <= 7) { boxAt(POOL, C.x, C.y - 0.3, C.z, 1.6, 0.35, 1.6, 0x4a3f3a); }
}
UPDATERS.push(drawCraneBrackets);

// ---------------------------------------------------------------- sparks, hot rivets, forges
function drawSparks(t) {
  for (const T of TEAMS) {
    const strikeK = Math.floor((t - T.ph0) / T.T - 0.72);
    let lastAge = 9;
    for (let kk = strikeK - 1; kk <= strikeK; kk++) {
      const ts = T.ph0 + (kk + 0.72) * T.T; const age = t - ts;
      if (age < 0) continue;
      lastAge = Math.min(lastAge, age);
      if (age > 0.62) continue;
      for (let i = 0; i < 7; i++) {
        const h1 = ihash(kk, i, TEAMS.indexOf(T), 31), h2 = ihash(kk, i, TEAMS.indexOf(T), 32) - 0.5, h3 = ihash(kk, i, TEAMS.indexOf(T), 33), h4 = ihash(kk, i, TEAMS.indexOf(T), 34) - 0.5;
        const sp = 1.3 + 2.8 * h1;
        const vx = T.dx * sp * 1.4 + h2 * 3.2, vz = T.dz * sp * 1.4 + h4 * 3.2, vy = 1.0 + h3 * 3.0;
        const px = T.x + vx * age, pz = T.z + vz * age, py = T.y + vy * age - 5.5 * age * age;
        const b = 1 - age / 0.62;
        const s = 0.14 * (0.5 + 0.7 * b);
        glowAt(px, py, pz, s * 1.9, 10 * Math.pow(b, 0.8) + 0.4, 4.0 * Math.pow(b, 1.3) + 0.06, 0.9 * Math.pow(b, 2));
      }
    }
    // hot rivet glow
    const hot = 2.6 * Math.exp(-lastAge * 2.4) + 0.5;
    glowAt(T.x, T.y, T.z, 0.3, 4.5 * hot, 1.3 * hot, 0.15 * hot);
  }
  for (let i = 0; i < FORGES.length; i++) {
    const F = FORGES[i];
    const fl = 0.75 + 0.25 * Math.sin(t * 9 + i * 2.1) * Math.sin(t * 5.3 + i);
    boxAt(POOL, F.x, F.y - 0.1, F.z, 0.9, 0.5, 0.9, 0x2e2a28);
    glowAt(F.x, F.y + 0.28, F.z, 0.42, 2.6 * fl, 0.85 * fl, 0.14 * fl);
    // ember
    const e = frac(t * 1.1 + i * 0.37);
    glowAt(F.x + Math.sin(i * 3 + e * 4) * 0.2, F.y + 0.5 + e * 1.6, F.z + Math.cos(i * 2 + e * 3) * 0.2, 0.09 * (1 - e), 5 * (1 - e), 1.5 * (1 - e), 0.1);
  }
}
UPDATERS.push(drawSparks);
// stage forge smoke
FORGES.forEach((F, i) => { if (i % 3 === 0) addSmoke({ x: F.x, y: F.y + 0.8, z: F.z, rate: 1.3, life: 2.4, rise: 1.7, s0: 0.35, s1: 1.2, c0: 0x77706a, c1: 0xb8b0a8, wind: [0.45, -0.25], jit: 0.1 }); });

// ---------------------------------------------------------------- steam engine in the yard + chimneys
addSmoke({ x: SPOTS.engineChimney[0] + 0.0, y: SPOTS.engineChimney[1], z: SPOTS.engineChimney[2], rate: 3.4, life: 5.5, rise: 2.4, s0: 0.9, s1: 3.8, c0: 0x4a4a4e, c1: 0xb0aca8, wind: [0.9, -0.5], jit: 0.2 });
for (const c of SPOTS.chimneys) addSmoke({ x: c[0], y: c[1], z: c[2], rate: 2.0, life: 4.6, rise: 1.9, s0: 0.6, s1: 2.5, c0: 0x66625e, c1: 0xb8b4b0, wind: [0.8, -0.4], jit: 0.15 });
{
  const r = mulberry32(8080);
  const pickc = BUILDINGS_CH.filter(() => r() > 0.55).slice(0, 16);
  for (const c of pickc) addSmoke({ x: c[0], y: c[1], z: c[2], rate: 1.7, life: 5.5, rise: 1.7, s0: 0.55, s1: 2.3, c0: 0xcfcac4, c1: 0xe6e2de, wind: [0.8, -0.4], jit: 0.1 });
}
function drawEngine(t) {
  const [fx, fy, fz, R] = SPOTS.flywheel;
  const ang = t * 3.6;
  rootMat(MA, fx, fy, fz, 0);
  partMat(MF, MA, 0, 0, 0, 0, 0, ang, 0, 0, 0, 1, 1, 1);
  for (let i = 0; i < 3; i++) { partMat(MB, MF, 0, 0, 0, 0, 0, i * PI / 3, 0, 0, 0, 0.22, R * 2, 0.3); POOL.push(MB, 0x2c2c30); }
  for (let i = 0; i < 12; i++) { const a = i * TAU / 12; partMat(MB, MF, Math.cos(a) * R, Math.sin(a) * R, 0, 0, 0, a + PI / 2, 0, 0, 0, 0.6, 0.55, 0.42); POOL.push(MB, 0x7a2f26); }
  partMat(MB, MF, 0, 0, 0.3, 0, 0, 0, 0, 0, 0, 0.7, 0.7, 0.5); POOL.push(MB, 0xb79a45);
  const crank = [Math.cos(ang) * 0.9, Math.sin(ang) * 0.9];
  boxAt(POOL, fx + crank[0] - 2.4, fy + crank[1], fz + 0.4, 5.2, 0.16, 0.16, 0x4a4a4e);
  boxAt(POOL, fx - 4.9 + Math.cos(ang) * 0.9, fy - 0.1, fz + 0.4, 1.4, 0.55, 0.4, 0x3a3a3e);
}
UPDATERS.push(drawEngine);

// ---------------------------------------------------------------- carts + horses around the ring road
const RING = new Path([...CART_RING, CART_RING[0]].slice(0, -1), true, 0.5);
const RINGC = [{ s0: 0, col: 0x6b4429 }, { s0: RING.length / 3, col: 0x3d2b1f }, { s0: RING.length * 2 / 3, col: 0xd9cfc0 }];
const RING_DRIVERS = RINGC.map(() => mkPerson('worker', { mode: 'sit', hat: 'cap' }));
const RING_MATES = RINGC.map(() => mkPerson('worker', { mode: 'walk' }));
function drawRingCarts(t) {
  const v = 2.8;
  RINGC.forEach((C, i) => {
    const s = C.s0 + v * t;
    const q = RING.at(s), qc = RING.at(s - 4.8);
    const ph = (s / 1.7) * TAU;
    drawHorse(q.x, GY, q.z, q.yaw, ph, C.col, false, i);
    drawCart(qc.x, GY, qc.z, qc.yaw, s / 0.66, true);
    const d = RING_DRIVERS[i]; const [dx, dz] = loc(qc.x, qc.z, qc.yaw, 0, 1.2);
    d.x = dx; d.z = dz; d.yaw = qc.yaw; d.y = GY + 1.1;
    // a mate walking beside the horse
    const m = RING_MATES[i]; const [mx, mz] = loc(q.x, q.z, q.yaw, 1.7, -0.2);
    m.x = mx; m.z = mz; m.yaw = q.yaw; m.y = GY; m.gp = (s / 1.7) * TAU * 1.0; m.gs = 1;
  });
}
UPDATERS.push(drawRingCarts);
// parked loading carts at the derricks
const PARKED = [{ x: -26.1, z: -14.2, yaw: 0.9, col: 0x6b4429 }, { x: 41.8, z: -16.6, yaw: 1.2, col: 0x8a6a4a }];
function drawParked(t) {
  PARKED.forEach((c, i) => {
    drawCart(c.x, GY, c.z, c.yaw, 0, true);
    const [hx, hz] = loc(c.x, c.z, c.yaw, 0, 6.2);
    drawHorse(hx, GY, hz, c.yaw, t * 1.2 + i * 2, c.col, true, i * 3);
  });
}
UPDATERS.push(drawParked);
for (const c of PARKED) { const [ax, az] = loc(c.x, c.z, c.yaw, 1.8, 6.5); mkPerson('worker', { x: ax, y: GY, z: az, yaw: c.yaw + 2.3, mode: 'stand' }); }
// derrick crews
mkPerson('worker', { x: -33.5, y: GY, z: -17.5, yaw: 0.6, mode: 'stand', look: true, apron: true }); mkPerson('man', { x: -29, y: GY, z: -23.5, yaw: -2.4, mode: 'stand', point: true });
mkPerson('worker', { x: 31, y: GY, z: -17.6, yaw: 0.9, mode: 'stand', look: true }); mkPerson('man', { x: 36, y: GY, z: -24.5, yaw: PI, mode: 'stand', point: true });

// ---------------------------------------------------------------- carriages across the bridge
const CARRS = [
  { x0: 2, z: 61.0, v: 4.2, col: 0x6e1f24, hc: [0x2a2420, 0x2a2420] },
  { x0: 62, z: 56.8, v: -4.4, col: 0x1f3a4a, hc: [0x6b4429, 0x6b4429] },
  { x0: 40, z: 61.0, v: 3.4, col: 0x2a2f1f, hc: [0xd9cfc0, 0xd9cfc0] },
  { x0: -46, z: 56.8, v: 4.0, col: 0x4a2a2a, hc: [0x3d2b1f, 0x3d2b1f] },
];
const CARR_DRV = CARRS.map(() => mkPerson('man', { mode: 'sit', hat: 'top', hatCol: 0x16161a }));
function drawCarriages(t) {
  CARRS.forEach((C, i) => {
    const x = C.x0 + C.v * t; const dir = Math.sign(C.v); const yaw = dir > 0 ? PI / 2 : -PI / 2;
    const y = bridgeY(x, C.z);
    const dist = Math.abs(C.v) * t;
    const pitch = 0;
    drawCarriage(x, y, C.z, yaw, dist / 0.66, 0);
    for (const sx of [-0.62, 0.62]) {
      const hxx = x + dir * 4.7, hy = bridgeY(hxx, C.z);
      drawHorse(hxx, hy, C.z + sx * dir * -1.0 + 0, yaw, dist / 1.6 * TAU + (sx > 0 ? 0 : 0.3), C.hc[sx > 0 ? 0 : 1], false, i);
    }
    const d = CARR_DRV[i]; d.x = x + dir * 1.5; d.z = C.z; d.yaw = yaw; d.y = y + 2.03;
  });
}
UPDATERS.push(drawCarriages);

// ---------------------------------------------------------------- riverboat
const BOAT_PASS = [];
for (let i = 0; i < 9; i++) BOAT_PASS.push(mkPerson(i % 3 === 0 ? 'man' : 'woman', { mode: 'stand', look: i % 2 === 0, point: i === 3, parasol: i % 2 === 1 }));
const BP = [[-0.8, -3.9], [0.8, -4.2], [0.0, -3.5], [-0.5, -4.5], [-0.9, 3.7], [0.9, 4.1], [0.0, 4.5], [1.55, -1.0], [-1.55, 0.5]];
addSmoke({ x: 0, y: 5.0, z: 0, rate: 7, life: 4.2, rise: 2.0, s0: 0.6, s1: 2.5, c0: 0x4e4e54, c1: 0xc4c0bc, wind: [-0.6, -0.5], jit: 0.12, follow: (ts) => { const bx = boatX(ts); return [bx + 0.0, riverCenterZ(bx) + 0.0]; } });
function drawBoat(t) {
  const bx = boatX(t), bz = riverCenterZ(bx);
  const slope = 2.2 * 0.05 * Math.cos(bx * 0.05 + 0.7);
  const yaw = Math.atan2(1, slope);
  const wy = -2.0 + Math.sin(t * 1.9) * 0.05;
  rootMat(MA, bx, wy, bz, yaw, 0, Math.sin(t * 1.3) * 0.015);
  const bxs = (lx, ly, lz, sx, sy, sz, c, k) => { partMat(MB, MA, lx, ly, lz, 0, 0, 0, 0, 0, 0, sx, sy, sz); POOL.push(MB, c, k || 1); };
  bxs(0, -0.55, 0, 3.2, 1.0, 9.6, 0x232328);
  bxs(0, 0.25, 0, 3.5, 0.7, 10.0, 0x7a2a22);
  bxs(0, -0.35, 5.5, 2.4, 0.9, 1.6, 0x232328); bxs(0, 0.3, 5.4, 2.7, 0.6, 1.6, 0x7a2a22);
  bxs(0, -0.2, 6.5, 1.3, 0.8, 1.0, 0x232328); bxs(0, 0.35, 6.3, 1.5, 0.5, 1.0, 0x7a2a22);
  bxs(0, 0.66, 0, 3.4, 0.12, 9.8, 0xb08a58);
  bxs(0, 1.55, -0.8, 2.6, 1.8, 4.6, 0xe8dcc0);
  for (let i = -3; i <= 3; i++) for (const sg of [-1, 1]) bxs(sg * 1.32, 1.7, -0.8 + i * 0.62, 0.08, 0.55, 0.36, 0x3a4c60);
  bxs(0, 2.55, -0.8, 3.1, 0.22, 5.1, 0x6a2e26);
  bxs(0, 3.0, -0.8, 1.6, 0.7, 2.2, 0xe8dcc0); bxs(0, 3.4, -0.8, 1.9, 0.14, 2.5, 0x6a2e26);
  bxs(0, 3.4, 2.4, 0.95, 5.6, 0.95, 0x1c1c1f); bxs(0, 4.5, 2.4, 1.05, 0.7, 1.05, 0xa8382a); bxs(0, 6.25, 2.4, 1.15, 0.22, 1.15, 0x1c1c1f);
  bxs(0, 2.0, -5.1, 0.08, 3.0, 0.08, 0x3a3a3a);
  for (let i = 0; i < 3; i++) { const wv = Math.sin(t * 4 + i * 1.1) * 0.18; bxs(0.0, 3.2 - i * 0.28 + wv * 0.2, -5.4 - 0.2 - wv * 0.3, 0.05, 0.28, 0.7, [0x2a3a8a, 0xf2f0ea, 0xb02a2a][i]); }
  for (const sg of [-1, 1]) {
    partMat(MF, MA, sg * 2.15, 0.5, -0.8, t * 4.5, 0, 0, 0, 0, 0, 1, 1, 1);
    for (let i = 0; i < 6; i++) { partMat(MB, MF, 0, 0, 0, i * PI / 3, 0, 0, 0, 0, 0, 0.18, 2.2, 0.28); POOL.push(MB, 0x7a2a22); }
    partMat(MB, MF, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.4, 0.4); POOL.push(MB, 0x2a2a2c);
  }
  BOAT_PASS.forEach((P, i) => {
    const [px, pz] = [bx + BP[i][1] * Math.sin(yaw) + BP[i][0] * Math.cos(yaw), bz + BP[i][1] * Math.cos(yaw) - BP[i][0] * Math.sin(yaw)];
    P.x = px; P.z = pz; P.y = wy + 0.72; P.yaw = BP[i][0] > 0 ? PI + 0.3 : PI - 0.3;
  });
  // wake foam
  for (let j = 0; j < 34; j++) {
    const ts = t - j * 0.11; const xx = boatX(ts) - 3.5;
    const zc = riverCenterZ(xx + 3.5);
    const spread = 1.6 + j * 0.13;
    const sz = 0.7 * (1 - j / 38) * (0.7 + 0.5 * ihash(j, 3, 1, 4));
    for (const sg of [-1, 1]) boxAt(POOL, xx, -1.88, zc + sg * (spread + (ihash(j, sg, 2, 4) - 0.5) * 0.8), sz, 0.18, sz, 0xf2f6f6, ihash(j, sg, 5, 6) * 3, 1.08);
    if (j < 14) boxAt(POOL, xx - 0.5, -1.88, zc + (ihash(j, 9, 2, 4) - 0.5) * 1.4, sz * 1.1, 0.18, sz * 1.1, 0xf2f6f6, ihash(j, 9, 5, 6) * 3, 1.08);
  }
  // bow wave
  for (let i = 0; i < 5; i++) boxAt(POOL, bx + 7.0 - i * 0.4, -1.9, bz + (i - 2) * 0.45, 0.6, 0.2, 0.6, 0xf6fafa, i, 1.1);
}
UPDATERS.push(drawBoat);

// ---------------------------------------------------------------- crowds + strollers
function crowdKind() { const r = rnd(); return r < 0.46 ? 'man' : r < 0.86 ? 'woman' : 'child'; }
function onlooker(x, z, yaw, o = {}) {
  const k = crowdKind();
  const P = mkPerson(k, Object.assign({ x, y: o.y || GY, z, yaw, mode: 'stand', look: rnd() > 0.35, point: rnd() > 0.93, wave: rnd() > 0.97 }, o));
  if (k === 'woman' && rnd() > 0.15) P.parasol = true;
  return P;
}
// promenade crowd watching the tower
for (const zr of [28.2, 29.7, 31.1]) for (let x = -41; x <= 41; x += 1.5) {
  if (rnd() < 0.27) continue;
  const gap = Math.sin(x * 0.19 + zr) > 0.82; if (gap) continue;
  onlooker(x + (rnd() - 0.5) * 0.7, zr + (rnd() - 0.5) * 0.5, PI + (rnd() - 0.5) * 0.9);
}
// east bridge exit + SW block near the bridge
for (let i = 0; i < 26; i++) onlooker(rr(42, 58), rr(49.5, 55.5), PI + (rnd() - 0.5) * 1.2);
for (let i = 0; i < 20; i++) onlooker(rr(-9, 6), rr(66.5, 72), PI + (rnd() - 0.5) * 1.2);
for (let i = 0; i < 14; i++) onlooker(rr(-80, -58), rr(33, 40) > 0 ? rr(27.5, 31.5) : 30, PI + (rnd() - 0.5) * 0.9);
// onlookers gathered by the east yard road
for (let i = 0; i < 16; i++) onlooker(rr(66, 78), rr(-6, 24), -PI / 2 - 0.3 + (rnd() - 0.5) * 0.9);
// strollers on the boulevards / bridge / park
function stroll(pts, n, o = {}) { for (let i = 0; i < n; i++) { const k = crowdKind(); addWalker(k, pts, Object.assign({ speed: 0.75 + rnd() * 0.35, lane: (i - n / 2) * 0.9 }, o)); } }
stroll([[-92, -53], [92, -53]], 12); stroll([[-92, -50.5], [92, -50.5]], 5);
stroll([[-84.5, -46], [-84.5, 26]], 7); stroll([[84.5, -46], [84.5, 54]], 8);
stroll([[-84, 31], [10, 31]], 8, { lane: 0 });
stroll([[-74, 58.5], [86, 58.5]], 10, { yFn: bridgeY });
stroll([[-60, 60], [-60, 88]], 4); stroll([[10, 62], [10, 88]], 4); stroll([[-98, 89], [108, 89]], 7);
stroll([[-96, 74], [-62, 82]], 5); stroll([[-40, 70], [0, 80]], 5);
// yard workers
{
  const pairs = [[[-30, -34], [-30, -14]], [[30, -12], [30, 14]], [[-44, 12], [-20, 12]], [[22, -44], [44, -44]], [[-60, -10], [-44, 4]], [[56, -20], [44, -34]], [[-10, 16], [14, 16]], [[-20, -44], [8, -44]]];
  for (const p of pairs) {
    const ph = rnd() * TAU, sp = 0.9;
    const a = addWalker('worker', p, { mode: 'carry', speed: sp, phase: ph, lane: -0.45 });
    const b = addWalker('worker', p, { mode: 'carry', speed: sp, phase: ph, lane: 0.45 });
    PLANKS.push([a, b]);
  }
  for (let i = 0; i < 6; i++) { const q = [[rr(-60, -30), rr(-20, 20)], [rr(-60, -30), rr(-20, 20)]]; const P = addWalker('worker', q, { mode: 'push', speed: 0.8 }); BARROWS.push(P); }
  mkPerson('worker', { x: 28.5, y: GY, z: -34, yaw: PI / 2, mode: 'shovel', apron: true });
  mkPerson('man', { x: 29, y: GY, z: -31.2, yaw: PI / 2 + 0.6, mode: 'stand', point: true });
  for (const [mx, mz] of [[-48, -26], [50, 10], [-52, 14], [30, -46]]) { mkPerson('worker', { x: mx + 3.8, y: GY, z: mz, yaw: -PI / 2, mode: 'shovel', ph: rnd() * 6 }); mkPerson('worker', { x: mx - 0.5, y: GY, z: mz + 3.9, yaw: PI, mode: 'shovel', ph: rnd() * 6 }); }
  for (let i = 0; i < 12; i++) { const a = rnd() * TAU, r = rr(30, 38); mkPerson(rnd() > 0.5 ? 'man' : 'worker', { x: TOWER.x + Math.cos(a) * r, y: GY, z: TOWER.z + Math.sin(a) * r * 0.9, yaw: a + PI + (rnd() - 0.5), mode: 'stand', look: true, point: rnd() > 0.7 }); }
}
function drawProps(t) {
  for (const [a, b] of PLANKS) { boxAt(POOL, (a.x + b.x) / 2, a.y + 1.0, (a.z + b.z) / 2, 0.18, 0.18, 3.0, 0x9a7a52, a.yaw); }
  for (const P of BARROWS) { const [bx, bz] = loc(P.x, P.z, P.yaw, 0, 1.1); boxAt(POOL, bx, P.y + 0.55, bz, 0.7, 0.35, 1.0, 0x7a5a38, P.yaw); boxAt(POOL, bx, P.y + 0.35, bz + 0.1, 0.18, 0.5, 0.18, 0x2a2a2c, P.yaw); }
}
UPDATERS.push(drawProps);
function drawPeople(t) {
  for (const P of PEOPLE) { if (P.upd) P.upd(P, t); drawPerson(P, t); }
}
UPDATERS.push(drawPeople);

// fountain spray
function drawFountain(t) {
  const [fx, fy, fz] = SPOTS.fountain;
  for (let i = 0; i < 26; i++) {
    const per = 1.5, age = ((t + i * per / 26) % per + per) % per, u = age / per;
    const a = ihash(i, 1, 1, 77) * TAU, sp = 1.2 + ihash(i, 2, 1, 77) * 1.6;
    const px = fx + Math.cos(a) * sp * age * 1.3, pz = fz + Math.sin(a) * sp * age * 1.3, py = fy - 0.6 + 6.5 * age - 7.2 * age * age;
    if (py < 1.6) continue;
    boxAt(POOL, px, py, pz, 0.32, 0.38, 0.32, 0xdff2fa, 0, 1.12);
  }
}
UPDATERS.push(drawFountain);

// tricolore on the mast
function drawFlag(t) {
  const p = tw(0, TW.TOP + 6.0, 0);
  boxAt(POOL, p[0], p[1] + 1.3, p[2], 0.1, 2.6, 0.1, 0x2a2a2a);
  const cols = [0x2a3f9a, 0xf4f1ea, 0xc02a2e];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const wv = Math.sin(t * 7 - j * 1.1 + i * 0.1) * 0.12 * (j + 1);
    boxAt(POOL, p[0] + wv, p[1] + 2.2 - i * 0.0 - (2 - i) * 0.0 + (1 - i) * 0.5 - 0.0, p[2] + 0.45 + j * 0.62 + 0.0, 0.07, 0.5, 0.62, cols[i], 0, 1.1);
  }
}
UPDATERS.push(drawFlag);

// extra yard life: chatting groups, sawyers, loafers in the quieter corners
{
  _rng = mulberry32(60606);
  const spots = [[-58, -26], [-62, -6], [-52, 22], [-70, 8], [56, -30], [62, 0], [64, 14], [52, 22], [-20, -30], [22, -32], [-6, 20], [12, 18], [-40, 30.5], [40, 30.5]];
  for (const [sx, sz] of spots) {
    const n = ri(3, 4); const a0 = rnd() * TAU;
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * TAU, r = 1.1;
      const P = mkPerson(rnd() > 0.7 ? 'man' : 'worker', { x: sx + Math.cos(a) * r, y: GY, z: sz + Math.sin(a) * r, yaw: a + PI + (rnd() - 0.5) * 0.4, mode: 'stand', look: false, point: rnd() > 0.85 });
    }
  }
  // sawyers: two people with a see-saw motion beside the lumber piles
  for (const [x, z] of [[-60, -8], [66, -1]]) for (const sg of [-1, 1]) mkPerson('worker', { x: x + sg * 1.6, y: GY, z, yaw: sg > 0 ? -PI / 2 : PI / 2, mode: 'shovel', ph: sg * 0.5 });
  // idle horse with a cart near the east sheds
  PARKED.push({ x: 60, z: 32, yaw: -1.2, col: 0x8a6a4a });
}

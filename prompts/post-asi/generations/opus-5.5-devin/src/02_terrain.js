// ===================== palette =====================
defMat('grass', 0x5fb13a, 1, 0.07); defMat('grass2', 0x4e9e33, 1, 0.07); defMat('grassL', 0x86c94a, 1, 0.07);
defMat('meadow', 0x7cc444, 1, 0.08); defMat('forestF', 0x447f2c, 1, 0.07);
defMat('dirt', 0x8b5b36, 1, 0.08); defMat('dirtD', 0x6c4529, 1, 0.08);
defMat('basalt', 0x6c6f79, 1, 0.07); defMat('basaltD', 0x50535e, 1, 0.07); defMat('rust', 0xa4552f, 1, 0.08);
defMat('tan', 0xcda577, 1, 0.07); defMat('brownD', 0x5c3a27, 1, 0.08); defMat('ochre', 0xb97c45, 1, 0.08);
defMat('rockPH', 0x777777, 1, 0.0); // placeholder, recoloured into strata
defMat('mtnRock', 0x8c93a2, 1, 0.09); defMat('mtnRockD', 0x6b7180, 1, 0.08);
defMat('sand', 0xf4ead0, 1, 0.04); defMat('sandW', 0xe2d2ab, 1, 0.05);
defMat('snow', 0xf6f9ff, 1, 0.03); defMat('ice', 0xc4e6f6, 1, 0.04); defMat('ice2', 0x92cdea, 1, 0.05); defMat('iceD', 0x6eb0da, 1, 0.05);
defMat('water', 0x2bb3c9, 3, 0.0);
defMat('moss', 0x4f8f2f, 1, 0.08); defMat('mossB', 0x6cae3c, 1, 0.08);
defMat('vine', 0x3d8f35, 1, 0.1); defMat('vineD', 0x2f7330, 1, 0.1);
defMat('flW', 0xfdfcf6, 1, 0.03); defMat('flV', 0xa66cf2, 1, 0.05); defMat('flG', 0xffc53a, 1, 0.05);
defMat('flR', 0xf0506e, 1, 0.05); defMat('flB', 0x5aa8ff, 1, 0.05); defMat('flO', 0xff8a3a, 1, 0.05);
defMat('root', 0x6b4a2e, 1, 0.08);
defMat('leafA', 0x3f9a3a, 1, 0.08); defMat('leafB', 0x58b043, 1, 0.08); defMat('leafC', 0x2f7f37, 1, 0.08); defMat('leafD', 0x7cc44c, 1, 0.08);
defMat('pine', 0x2b6a3a, 1, 0.08); defMat('pine2', 0x23593a, 1, 0.08); defMat('rwLeaf', 0x2e6a33, 1, 0.09); defMat('rwLeaf2', 0x3b7d38, 1, 0.09);
defMat('pink', 0xf5a5c8, 1, 0.06); defMat('pinkW', 0xfde8f1, 1, 0.04); defMat('gold', 0xe0ad45, 1, 0.06);
defMat('bark', 0x6e4a2f, 1, 0.08); defMat('rwBark', 0x96432a, 1, 0.08); defMat('palm', 0x4fa83a, 1, 0.08);
defMat('stone', 0xece4d4, 1, 0.04); defMat('stoneW', 0xdacaae, 1, 0.05); defMat('stoneD', 0xab9c88, 1, 0.05);
defMat('white', 0xf6f3ec, 1, 0.025); defMat('whiteS', 0xe5e0d6, 1, 0.03);
defMat('win', 0xffc47a, 2, 0.15, 1.9); defMat('winC', 0xbfefff, 2, 0.08, 2.6);
defMat('fiber', 0x46f2ff, 2, 0.15, 5.0); defMat('fiberB', 0x8afcff, 2, 0.1, 7.0);
defMat('rack', 0x2a2e35, 1, 0.05); defMat('rackL', 0x3d434c, 1, 0.05);
defMat('ledG', 0x59ff8a, 2, 0.1, 4.5); defMat('ledB', 0x58b8ff, 2, 0.1, 4.5); defMat('ledA', 0xffb347, 2, 0.1, 4.5);
defMat('pcb', 0x1f6b3a, 1, 0.05); defMat('trace', 0xd8a640, 1, 0.05);
defMat('cropG', 0x5dbb3c, 1, 0.07); defMat('cropY', 0xe8c547, 1, 0.06); defMat('cropR', 0xc8453c, 1, 0.06);
defMat('cropP', 0x8f52bd, 1, 0.06); defMat('cropO', 0xf08a2e, 1, 0.06); defMat('cropL', 0x9ad85a, 1, 0.06);
defMat('path', 0xdcc8a2, 1, 0.05); defMat('asphalt', 0x3c3e43, 1, 0.04); defMat('concrete', 0x9ea3a8, 1, 0.04);
defMat('concreteD', 0x7c8186, 1, 0.04); defMat('glassB', 0x6fb6e0, 1, 0.05);
defMat('terraceW', 0x8f9a6a, 1, 0.08);

// ===================== island shape =====================
const NCOL = NX * NZ;
const cidx = (x, z) => (z - GZ0) * NX + (x - GX0);
const COL_D = new Float32Array(NCOL).fill(-99), COL_U = new Float32Array(NCOL), COL_Q = new Float32Array(NCOL);
const TOP = new Int16Array(NCOL).fill(-999), BOT = new Int16Array(NCOL), WAT = new Int16Array(NCOL).fill(-999);
const ZONE = new Uint8Array(NCOL);
const Z = { meadow: 0, forest: 1, beach: 2, mtn: 3, valley: 4, plaza: 5, farm: 6, bank: 7, lagoon: 8, plateau: 9, glacier: 10, solar: 11, grove: 12, reserved: 13 };

function catmull(cp, n, closed = false) {
  const out = [], L = cp.length;
  const g = i => closed ? cp[(i + L) % L] : cp[clamp(i, 0, L - 1)];
  const segs = closed ? L : L - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      out.push(p1.map((_, k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  if (!closed) out.push(cp[L - 1].slice());
  return out;
}
// kidney / crescent spine: [x, z, half-width]; concave side faces the camera (+z)
const SPINE = catmull([[-174, 22, 22], [-152, -6, 36], [-112, -34, 52], [-62, -54, 62], [-6, -61, 66], [48, -58, 64], [96, -42, 56], [134, -14, 43], [164, 20, 27]], 20);
const SPINE_LEN = [0];
for (let i = 1; i < SPINE.length; i++) SPINE_LEN.push(SPINE_LEN[i - 1] + Math.hypot(SPINE[i][0] - SPINE[i - 1][0], SPINE[i][1] - SPINE[i - 1][1]));
const SPINE_TOTAL = SPINE_LEN[SPINE_LEN.length - 1];

// closest point on a polyline: returns {d, s (signed lateral), u (0..1 arc param), i, t}
function polyNearest(P, x, z, lens) {
  let best = 1e9, bs = 0, bu = 0, bi = 0, bt = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const ax = P[i][0], az = P[i][1], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az;
    const l2 = dx * dx + dz * dz;
    let t = ((x - ax) * dx + (z - az) * dz) / l2; t = clamp(t, 0, 1);
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best) { best = d; bi = i; bt = t; bs = Math.sign(dx * (z - pz) - dz * (x - px)) * d; }
  }
  const u = lens ? (lens[bi] + (lens[bi + 1] - lens[bi]) * bt) / lens[lens.length - 1] : 0;
  return { d: best, s: bs, u, i: bi, t: bt };
}

const HEADLANDS = [[146, 44, 16], [-182, 34, 11], [104, 24, 8], [-128, 26, 9], [20, 10, 7]];
const BAYS = [[-12, 18, 12], [70, 20, 11], [-100, 26, 7], [158, -30, 9], [-60, -122, 9]];
for (let z = GZ0 + 2; z < GZ0 + NZ - 2; z++) for (let x = GX0 + 2; x < GX0 + NX - 2; x++) {
  const n = polyNearest(SPINE, x, z, SPINE_LEN);
  const fi = n.i + n.t, i0 = Math.floor(fi), i1 = Math.min(i0 + 1, SPINE.length - 1);
  const w = lerp(SPINE[i0][2], SPINE[i1][2], fi - i0);
  let D = w - n.d + 9.5 * fbm(x * 0.016, z * 0.016, 3) + 3.2 * fbm(x * 0.065 + 40, z * 0.065, 2);
  for (const [hx, hz, hr] of HEADLANDS) D = Math.max(D, hr - Math.hypot(x - hx, z - hz) + 2.5 * fbm(x * 0.1, z * 0.1, 2));
  for (const [bx, bz, br] of BAYS) D = Math.min(D, Math.hypot(x - bx, z - bz) - br);
  const c = cidx(x, z);
  COL_D[c] = D; COL_U[c] = n.u; COL_Q[c] = clamp(n.s / w, -1.3, 1.3);
}
const colD = (x, z) => COL_D[cidx(Math.round(x), Math.round(z))];

// ===================== district sites (shared with structures) =====================
const SITE = {
  plateau: { x: -6, z: -60, rx: 23, rz: 15, top: 20 },
  fusion: { x: -46, z: -40, r: 13, h: 11 },
  agora: { x: -8, z: -27, r: 13, h: 9 },
  chess: { x: 21, z: -36, r: 7, h: 10 },
  library: { x: 36, z: -22, r: 6, h: 9 },
  museum: { x: 62, z: -24, r: 12, h: 9 },
  build: { x: 140, z: -22, r: 12, h: 12 },
  fab: { x: 156, z: -4, r: 7, h: 11 },
  elevator: { x: 146, z: 44, r: 12, h: 9 },
  massStation: { x: -100, z: -92, r: 9, h: 13 },
  solar: { x: -142, z: 4, rx: 20, rz: 11, h: 8 },
  grove: [[62, -64, 60], [86, -52, 54], [108, -42, 46], [72, -36, 40], [124, -24, 42], [46, -44, 34]],
};
const PADS = [
  [SITE.fusion.x, SITE.fusion.z, SITE.fusion.r, SITE.fusion.h, 8],
  [SITE.agora.x, SITE.agora.z, SITE.agora.r, SITE.agora.h, 6],
  [SITE.chess.x, SITE.chess.z, SITE.chess.r, SITE.chess.h, 5],
  [SITE.library.x, SITE.library.z, SITE.library.r, SITE.library.h, 5],
  [SITE.museum.x, SITE.museum.z, SITE.museum.r, SITE.museum.h, 6],
  [SITE.build.x, SITE.build.z, SITE.build.r, SITE.build.h, 7],
  [SITE.fab.x, SITE.fab.z, SITE.fab.r, SITE.fab.h, 5],
  [SITE.elevator.x, SITE.elevator.z, SITE.elevator.r, SITE.elevator.h, 4],
  [SITE.massStation.x, SITE.massStation.z, SITE.massStation.r, SITE.massStation.h, 6],
  ...SITE.grove.map(([x, z]) => [x, z, 7, 11, 6]),
];

// ===================== rivers =====================
// [x, z, waterLevel, halfWidth]
const RIVER_MAIN = catmull([[-57, -80, 16, 2.8], [-64, -77, 15, 3], [-74, -74, 14, 3.2], [-86, -67, 13, 3.4], [-98, -54, 12, 3.7],
  [-106, -36, 11, 3.9], [-98, -22, 10, 4.1], [-86, -15, 9, 4.3], [-74, -13, 8, 4.5], [-66, -11, 8, 4.6]], 8);
const RIVER_A = catmull([[-66, -11, 8, 4.2], [-74, -3, 7, 4], [-80, 6, 7, 3.9], [-83, 16, 7, 3.8], [-85, 34, 7, 3.8]], 8);
const RIVER_B = catmull([[-66, -11, 8, 4.2], [-56, -5, 7, 4], [-48, 2, 7, 3.9], [-44, 10, 7, 3.8], [-43, 30, 7, 3.8]], 8);
const RIVER_C = catmull([[-66, -11, 8, 2], [-64, -2, 7, 1.8], [-63, 8, 7, 1.7], [-62.5, 30, 7, 1.6]], 8);
const RIVERS = [RIVER_MAIN, RIVER_A, RIVER_B, RIVER_C].map(P => {
  const lens = [0];
  for (let i = 1; i < P.length; i++) lens.push(lens[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return { P, lens };
});
// small rim streams feeding minor waterfalls: [x0,z0,x1,z1,level]
const STREAMS = [[-160, 14, -172, 40, 9], [100, 2, 108, 26, 8], [-150, -34, -168, -46, 11]];

// glacier tongue (center line): [x, z, -, halfWidth]
const GLACIER = catmull([[-52, -118, 0, 8], [-54, -109, 0, 11], [-56, -100, 0, 12], [-57, -92, 0, 10], [-57, -86, 0, 7]], 8);

// ===================== heights =====================
const FARM = { u0: 0.535, u1: 0.64, q0: -0.72, q1: -0.36 };
const inBay = (x, q) => sstep(-36, -24, x) * (1 - sstep(116, 128, x)) * sstep(0.22, 0.4, q);
function heightAt(x, z, D, u, q) {
  let h = 8.5 + 2.4 * fbm(x * 0.022, z * 0.022, 3) + 1.1 * fbm(x * 0.08 + 3, z * 0.08, 2);
  h += Math.max(0, -q - 0.05) * 11;                                     // land rises toward the ridge
  h -= 3.0 * (1 - sstep(0, 9, D));                                      // rounded rim
  // snow-capped ridge along the back
  const ridgeU = sstep(0.22, 0.33, u) * (1 - sstep(0.79, 0.9, u));
  const prof = Math.exp(-Math.pow((q + 0.75) / 0.23, 2));
  const Hm = 64 + 30 * fbm(u * 10.0, 1.7, 2);
  const cirque = Math.exp(-Math.pow((x + 56) / 15, 2)) * sstep(-1.05, -0.62, q);
  const rd = 1 - Math.abs(fbm(x * 0.028, z * 0.04, 4));
  const farmM = sstep(FARM.u0, FARM.u0 + 0.02, u) * (1 - sstep(FARM.u1 - 0.02, FARM.u1, u)) * sstep(FARM.q0, FARM.q0 + 0.04, q) * (1 - sstep(FARM.q1 - 0.04, FARM.q1, q));
  h += ridgeU * prof * Hm * (0.45 + 0.75 * rd * rd) * (1 - 0.6 * cirque) * (1 - 0.55 * sstep(-0.5, -0.3, q) * farmM);
  // terraced farms on the right flank
  if (farmM > 0.5) h = 10 + Math.floor((h - 10) / 2) * 2;
  // rewilded valley: gentle and green
  const valM = (1 - sstep(-94, -76, x)) * sstep(-0.95, -0.6, q);
  h = lerp(h, 8.5 + 1.8 * fbm(x * 0.03, z * 0.03, 2) + Math.max(0, -q) * 5, valM * 0.85);
  // central plateau (the Steward's mesa), two tiers
  const P = SITE.plateau;
  const pe = Math.pow((x - P.x) / P.rx, 2) + Math.pow((z - P.z) / P.rz, 2) + 0.12 * fbm(x * 0.09, z * 0.09, 2);
  if (pe < 1) h = P.top;
  else if (pe < 1.35) h = Math.max(h, P.top - 5);
  else if (pe < 1.8) h = Math.max(h, lerp(P.top - 5, h, sstep(1.35, 1.8, pe)));
  // beach and lagoon on the front bay
  const bay = inBay(x, q);
  if (bay > 0) {
    let hb;
    if (D < 2.0) hb = 5;
    else if (D < 13) hb = 2 + (D - 2) / 11 * 1.4;
    else if (D < 23) hb = 4.6 + (D - 13) / 10 * 1.6;
    else hb = lerp(6.2, h, sstep(23, 32, D));
    h = lerp(h, hb, bay);
  }
  // building pads
  for (const [px, pz, pr, ph_, soft] of PADS) {
    const d = Math.hypot(x - px, z - pz);
    if (d < pr + soft) h = lerp(ph_, h, sstep(pr, pr + soft, d));
  }
  return h;
}

// fill height maps
for (let z = GZ0 + 2; z < GZ0 + NZ - 2; z++) for (let x = GX0 + 2; x < GX0 + NX - 2; x++) {
  const c = cidx(x, z), D = COL_D[c];
  if (D <= 0) continue;
  const u = COL_U[c], q = COL_Q[c];
  TOP[c] = Math.round(heightAt(x, z, D, u, q));
  const farmM = u > FARM.u0 + 0.012 && u < FARM.u1 - 0.012 && q > FARM.q0 + 0.03 && q < FARM.q1 - 0.03;
  const P = SITE.plateau, pe = Math.pow((x - P.x) / P.rx, 2) + Math.pow((z - P.z) / P.rz, 2);
  const bay = inBay(x, q) > 0.5;
  ZONE[c] = farmM ? Z.farm : pe < 1.05 ? Z.plateau : (bay && D < 13) ? Z.lagoon : (bay && D < 23) ? Z.beach : (x < -80 && q > -0.8) ? Z.valley : Z.meadow;
}

// spikes on the underside
const SPIKES = [];
for (let i = 0; i < 90; i++) {
  const x = R(-185, 180), z = R(-125, 40), D = colD(x, z);
  if (!(D > 9)) continue;
  SPIKES.push([x, z, R(8, 16) + D * R(0.25, 0.6), R(5, 12)]);
}
SPIKES.push([-6, -60, 58, 36], [62, -58, 42, 26], [-86, -56, 44, 26], [128, -26, 28, 16], [-148, -16, 24, 14], [20, -30, 30, 18], [-50, -30, 30, 18]);
for (let z = GZ0 + 2; z < GZ0 + NZ - 2; z++) for (let x = GX0 + 2; x < GX0 + NX - 2; x++) {
  const c = cidx(x, z), D = COL_D[c];
  if (D <= 0) continue;
  let th = 15 + 0.82 * Math.min(D, 75) + 6 * fbm(x * 0.05 + 9, z * 0.05, 3) + 3 * fbm(x * 0.2, z * 0.2, 1);
  for (const [sx, sz, sh, sr] of SPIKES) {
    const r = Math.hypot(x - sx, z - sz);
    if (r < sr) th += sh * Math.pow(1 - r / sr, 1.7);
  }
  th *= sstep(-1, 3, D) * 0.55 + 0.45;
  BOT[c] = Math.round(Math.min(TOP[c], 7) - th);
}

// carve rivers
function riverSample(Rv, x, z) {
  const n = polyNearest(Rv.P, x, z, null);
  const fi = n.i + n.t, i0 = Math.floor(fi), i1 = Math.min(i0 + 1, Rv.P.length - 1), f = fi - i0;
  return { d: n.d, L: Math.round(lerp(Rv.P[i0][2], Rv.P[i1][2], f)), w: lerp(Rv.P[i0][3], Rv.P[i1][3], f) };
}
for (let z = -104; z < 45; z++) for (let x = -128; x < 2; x++) {
  const c = cidx(x, z);
  if (COL_D[c] <= -1) continue;
  for (const Rv of RIVERS) {
    const r = riverSample(Rv, x, z);
    const wj = r.w + 0.8 * fbm(x * 0.15, z * 0.15, 1);
    if (r.d < wj) {
      if (COL_D[c] <= 0) continue;
      TOP[c] = Math.min(TOP[c], r.L - (r.d < wj - 1.4 ? 2 : 1));
      WAT[c] = Math.max(WAT[c], r.L);
      ZONE[c] = Z.bank;
    } else if (r.d < wj + 14 && COL_D[c] > 0) {
      const bank = r.L + 1 + Math.floor((r.d - wj) * 0.55);
      if (TOP[c] > bank) TOP[c] = bank;
      if (r.d < wj + 2.5) { TOP[c] = Math.max(TOP[c], r.L + 1); if (ZONE[c] !== Z.bank) ZONE[c] = Z.bank; }
    }
  }
}
// rim streams
for (const [x0, z0, x1, z1, L] of STREAMS) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  for (let s = 0; s <= len; s += 0.5) {
    const x = Math.round(lerp(x0, x1, s / len)), z = Math.round(lerp(z0, z1, s / len));
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const c = cidx(x + dx, z + dz);
      if (COL_D[c] <= 0) continue;
      if (Math.abs(dx) + Math.abs(dz) <= 1) { TOP[c] = Math.min(TOP[c], L - 1); WAT[c] = L; ZONE[c] = Z.bank; }
      else TOP[c] = Math.max(Math.min(TOP[c], L + 1), L);
    }
  }
}
// lagoon water
for (let c = 0; c < NCOL; c++) if (ZONE[c] === Z.lagoon && COL_D[c] > 2.0 && TOP[c] < 4) WAT[c] = 4;
// glacier
const GLAC = new Int16Array(NCOL).fill(-999);
for (let z = -128; z < -78; z++) for (let x = -80; x < -32; x++) {
  const n = polyNearest(GLACIER, x, z, null);
  const fi = n.i + n.t, i0 = Math.floor(fi), i1 = Math.min(i0 + 1, GLACIER.length - 1);
  const w = lerp(GLACIER[i0][3], GLACIER[i1][3], fi - i0) + 1.5 * fbm(x * 0.2, z * 0.2, 1);
  const c = cidx(x, z);
  if (n.d < w && COL_D[c] > 3) {
    const thick = Math.round(1.5 + 3 * Math.sqrt(1 - n.d / w));
    GLAC[c] = TOP[c] + thick;
    ZONE[c] = Z.glacier;
  }
}
// glacier toe lake (river source)
for (let z = -90; z < -74; z++) for (let x = -70; x < -44; x++) {
  const c = cidx(x, z), e = Math.pow((x + 57) / 9, 2) + Math.pow((z + 82) / 4.5, 2);
  if (e < 1) { TOP[c] = Math.min(TOP[c], 14); WAT[c] = 16; ZONE[c] = Z.bank; GLAC[c] = -999; }
}

const topAt = (x, z) => TOP[cidx(Math.round(x), Math.round(z))];
const watAt = (x, z) => WAT[cidx(Math.round(x), Math.round(z))];

// ===================== voxel fill =====================
const SNOWLINE = 33;
for (let z = GZ0 + 2; z < GZ0 + NZ - 2; z++) for (let x = GX0 + 2; x < GX0 + NX - 2; x++) {
  const c = cidx(x, z);
  if (COL_D[c] <= 0) continue;
  const top = TOP[c], bot = BOT[c], zone = ZONE[c];
  let slope = 0;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const t2 = TOP[cidx(x + dx, z + dz)];
    slope = Math.max(slope, t2 > -999 ? Math.abs(t2 - top) : 0);
  }
  const hn = hash2(x, z), pn = fbm(x * 0.06, z * 0.06, 2);
  let surf, sub = M.dirt, subN = 2;
  const snow = top > SNOWLINE + 5 * fbm(x * 0.08, z * 0.08, 2);
  if (zone === Z.lagoon || zone === Z.beach) { surf = top <= 5 ? M.sandW : M.sand; sub = COL_D[c] < 3 ? M.dirt : M.sand; subN = COL_D[c] < 3 ? 1 : 2; }
  else if (zone === Z.bank) { surf = WAT[c] > top ? (hn < 0.5 ? M.sandW : M.path) : (hn < 0.7 ? M.grass : M.grassL); }
  else if (zone === Z.farm) {
    const row = Math.floor(x / 3 + hash2(top, 5) * 8) & 7;
    const edge = TOP[cidx(x, z + 1)] < top || TOP[cidx(x, z - 1)] < top - 3;
    surf = edge ? M.terraceW : [M.cropG, M.cropY, M.cropG, M.cropL, M.cropR, M.cropG, M.cropP, M.cropO][row];
    sub = M.terraceW;
  }
  else if (snow && (slope < 9 || top > SNOWLINE + 12)) surf = M.snow;
  else if (top > 22 && slope > 2) { surf = hn < 0.5 ? M.mtnRock : M.mtnRockD; sub = M.mtnRock; }
  else if (top > 30) { surf = snow ? M.snow : (hn < 0.5 ? M.mtnRock : M.grass2); sub = M.mtnRock; }
  else if (zone === Z.valley) {
    const f = hash2(x * 3 + 1, z * 5);
    surf = f < 0.035 ? M.flV : f < 0.07 ? M.flG : f < 0.095 ? M.flW : f < 0.11 ? M.flR : (pn > 0.15 ? M.meadow : M.grassL);
  }
  else surf = pn > 0.25 ? M.grass2 : pn < -0.3 ? M.grassL : M.grass;
  { // the Steward's mesa is faced with pale stone retaining walls
    const P = SITE.plateau, pe = ((x - P.x) / P.rx) ** 2 + ((z - P.z) / P.rz) ** 2;
    if (pe < 1.9 && top > 12) { sub = M.stoneW; subN = 12; }
  }
  for (let y = bot; y <= top; y++) {
    const dt = top - y;
    let id = dt === 0 ? surf : dt <= subN ? (sub === M.stoneW && (y % 4 === 0) ? M.white : sub) : M.rockPH;
    if (snow && dt < 2 && slope >= 9) id = M.snow;
    grid[gidx(x, y, z)] = id;
  }
  if (GLAC[c] > -999) {
    for (let y = top + 1; y <= GLAC[c]; y++) {
      const crev = Math.abs(Math.sin(z * 0.9 + fbm(x * 0.3, z * 0.2) * 3)) < 0.18;
      grid[gidx(x, y, z)] = y === GLAC[c] ? (crev ? M.ice2 : (hash3(x, y, z) < 0.3 ? M.snow : M.ice)) : M.iceD;
    }
  }
  if (WAT[c] > top) for (let y = top + 1; y <= WAT[c]; y++) grid[gidx(x, y, z)] = M.water;
}

// ===================== strata, fibre veins, moss (only on exposed rock) =====================
const STRATA = [M.basalt, M.rust, M.tan, M.basaltD, M.brownD, M.ochre, M.basalt, M.tan, M.brownD, M.rust, M.basaltD, M.basalt];
const strataW = (x, y, z) => y * 0.24 + 1.4 * fbm3(x * 0.016, y * 0.02, z * 0.016, 2) + 0.3 * vnoise3(x * 0.11, y * 0.2, z * 0.11);
function strataAt(x, y, z) {
  return STRATA[Math.floor(hash2(Math.floor(strataW(x, y, z)), 77) * STRATA.length)];
}
{
  const N6 = [1, -1, NX, -NX, SXY, -SXY];
  for (let z = GZ0 + 2; z < GZ0 + NZ - 2; z++) for (let x = GX0 + 2; x < GX0 + NX - 2; x++) {
    const c = cidx(x, z);
    if (COL_D[c] <= 0) continue;
    for (let y = BOT[c]; y <= TOP[c]; y++) {
      const i = gidx(x, y, z);
      if (grid[i] !== M.rockPH) continue;
      let exposed = false, airAbove = grid[i + SXY] === 0;
      for (const o of N6) if (grid[i + o] === 0 || grid[i + o] === M.water) { exposed = true; break; }
      if (!exposed) continue;
      const topD = TOP[c] - y;
      const inCliff = y < Math.min(TOP[c] - 4, 4) && y > BOT[c] + 2 && (COL_D[c] < 12 || y < BOT[c] + 30);
      const w0 = Math.floor(strataW(x, y, z)), w1 = Math.floor(strataW(x, y + 1, z));
      const seam = inCliff && w1 !== w0 && hash2(w1, 99) < 0.2;
      const vein = inCliff && Math.abs(fbm3(x * 0.04, y * 0.065, z * 0.04, 2)) < 0.016;
      if (seam || vein) grid[i] = hash3(x, y, z) < 0.12 ? M.fiberB : M.fiber;
      else if (airAbove && topD < 40 && hash3(x, y, z) < 0.75) grid[i] = hash3(z, x, y) < 0.5 ? M.moss : M.mossB;
      else if (y > 44 + 6 * fbm(x * 0.05, z * 0.05, 2)) grid[i] = M.snow;
      else if ((TOP[c] > 24 || COL_Q[c] < -0.42) && y > 7) grid[i] = hash3(x, z, y) < 0.5 ? M.mtnRock : M.mtnRockD;
      else grid[i] = strataAt(x, y, z);
    }
  }
}

// ===================== fossils of the old world embedded in the cliffs =====================
function cliffSurface(x, y, dirZ) { // first solid voxel scanning from outside along z
  for (let z = dirZ > 0 ? GZ0 + NZ - 3 : GZ0 + 2; dirZ > 0 ? z > GZ0 + 2 : z < GZ0 + NZ - 3; z -= dirZ) if (gget(x, y, z)) return z;
  return null;
}
// fossils are stamped into a flat slab at the median cliff depth so they read as embedded objects
function fossilPatch(x0, y0, w, h, fn) {
  const zs = [];
  for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < h; dy++) { const z = cliffSurface(x0 + dx, y0 + dy, 1); if (z !== null) zs.push(z); }
  if (!zs.length) return;
  zs.sort((a, b) => a - b);
  const zf = zs[Math.floor(zs.length * 0.7)];
  for (let dx = -1; dx <= w; dx++) for (let dy = -1; dy <= h; dy++) {
    for (let z = zf + 1; z <= zf + 4; z++) if (gget(x0 + dx, y0 + dy, z) && !(dx < 0 || dy < 0 || dx === w || dy === h)) gset(x0 + dx, y0 + dy, z, 0);
    if (dx < 0 || dy < 0 || dx === w || dy === h) { if (!gget(x0 + dx, y0 + dy, zf)) gset(x0 + dx, y0 + dy, zf, M.brownD); continue; }
    gset(x0 + dx, y0 + dy, zf, fn(dx, dy)); gset(x0 + dx, y0 + dy, zf - 1, M.rack);
  }
}
const fossilRack = (x0, y0) => fossilPatch(x0, y0, 6, 12, (dx, dy) => {
  if (dx === 0 || dx === 5 || dy === 0 || dy === 11) return M.concrete;
  if (dy % 2 === 0) return M.rackL;
  return dx === 1 ? (hash2(x0 + dy, dx) < 0.5 ? M.ledG : M.ledB) : dx === 4 && hash2(dy, x0) < 0.4 ? M.ledA : M.rack;
});
const fossilBoard = (x0, y0) => fossilPatch(x0, y0, 11, 6, (dx, dy) => {
  const tr = (dy === 2 && dx > 0 && dx < 10) || (dx === 3 && dy > 0) || (dx === 7 && dy < 5) || (dy === 4 && dx > 4);
  if (dx >= 4 && dx <= 6 && dy >= 1 && dy <= 3) return dx === 5 && dy === 2 ? M.ledG : M.rack;
  return tr ? M.trace : M.pcb;
});
fossilRack(-112, -14); fossilRack(-20, -26); fossilBoard(10, -14); fossilRack(78, -20); fossilBoard(-150, -6); fossilBoard(118, -6); fossilRack(150, -2);
fossilBoard(-84, -30); fossilRack(30, -40);

// ===================== rim: hanging vines, roots, flowers =====================
{
  const FL = [M.flW, M.flV, M.flG];
  for (let z = GZ0 + 3; z < GZ0 + NZ - 3; z++) for (let x = GX0 + 3; x < GX0 + NX - 3; x++) {
    const c = cidx(x, z);
    if (COL_D[c] <= 0 || COL_D[c] > 2.5) continue;
    const top = TOP[c];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c2 = cidx(x + dx, z + dz);
      if (COL_D[c2] > 0) continue;
      const h = hash3(x, z, dx * 3 + dz);
      if (h > 0.42) continue;
      const isRoot = h < 0.07;
      const len = isRoot ? RI(4, 12) : Math.floor(3 + 16 * Math.pow(hash3(z, x, 7), 2));
      for (let k = 0; k < len; k++) {
        const y = top - k;
        if (gget(x + dx, y, z + dz)) break;
        let id = isRoot ? M.root : (hash3(x, y, z) < 0.5 ? M.vine : M.vineD);
        if (!isRoot && hash3(y, x, z) < 0.22) id = FL[Math.floor(hash3(x, z, y) * 3)];
        gset(x + dx, y, z + dz, id);
      }
    }
  }
}

// ===================== vegetation =====================
const RESERVE = [];
const reserve = (x, z, r) => RESERVE.push([x, z, r]);
const isReserved = (x, z, pad = 0) => RESERVE.some(([rx, rz, rr]) => Math.hypot(x - rx, z - rz) < rr + pad);
reserve(SITE.plateau.x, SITE.plateau.z, 32);
for (const p of PADS) reserve(p[0], p[1], p[2] + 2);
reserve(SITE.solar.x, SITE.solar.z, 24);

const LEAVES = [M.leafA, M.leafB, M.leafC, M.leafD];
function blob(cx, cy, cz, rx, ry, rz, ids, keep = false) {
  for (let y = Math.floor(-ry); y <= Math.ceil(ry); y++) for (let z = Math.floor(-rz); z <= Math.ceil(rz); z++) for (let x = Math.floor(-rx); x <= Math.ceil(rx); x++) {
    const e = (x * x) / (rx * rx) + (y * y) / (ry * ry) + (z * z) / (rz * rz);
    if (e > 1 + 0.35 * (hash3(cx + x, cy + y, cz + z) - 0.5)) continue;
    if (keep && gget(cx + x, cy + y, cz + z)) continue;
    gset(cx + x, cy + y, cz + z, ids[Math.floor(hash3(cx + x * 3, cy + y * 5, cz + z * 7) * ids.length)]);
  }
}
function treeBroad(x, y, z, h, r, ids = LEAVES) {
  for (let k = 1; k <= h; k++) gset(x, y + k, z, M.bark);
  blob(x, y + h + 1, z, r, r * 0.8, r, ids, true);
  if (r > 2.5) blob(x + RI(-1, 1), y + h + r * 0.6, z + RI(-1, 1), r * 0.65, r * 0.55, r * 0.65, ids, true);
}
function treePine(x, y, z, h) {
  for (let k = 1; k <= h; k++) gset(x, y + k, z, M.bark);
  for (let k = 2; k <= h + 1; k++) {
    const r = (1 - (k - 2) / (h)) * (h * 0.3) + 0.6;
    for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++)
      if (dx * dx + dz * dz <= r * r && (k % 2 === 0 || dx * dx + dz * dz < r * r * 0.5)) gset(x + dx, y + k, z + dz, hash3(x + dx, k, z + dz) < 0.5 ? M.pine : M.pine2);
  }
  gset(x, y + h + 2, z, M.pine);
}
function treeRedwood(x, y, z, h) {
  for (let k = 1; k <= h - 4; k++) for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++) gset(x + dx, y + k, z + dz, M.rwBark);
  for (const [dx, dz] of [[-1, 0], [2, 1], [0, -1], [1, 2]]) gset(x + dx, y + 1, z + dz, M.rwBark);
  const c0 = Math.floor(h * 0.38);
  for (let k = c0; k <= h + 2; k++) {
    const f = (k - c0) / (h + 2 - c0);
    const r = (1 - f) * 5.2 + 1.0 + (k % 3 === 0 ? 0.9 : 0);
    for (let dz = -Math.ceil(r); dz <= Math.ceil(r) + 1; dz++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r) + 1; dx++) {
      const ddx = dx - 0.5, ddz = dz - 0.5;
      if (ddx * ddx + ddz * ddz <= r * r * (0.8 + 0.4 * hash3(x + dx, k, z + dz)) && !gget(x + dx, y + k, z + dz)) gset(x + dx, y + k, z + dz, hash3(dx, k, dz + x) < 0.55 ? M.rwLeaf : M.rwLeaf2);
    }
  }
}
function treePalm(x, y, z, h) {
  let px = x, pz = z;
  const lean = R(0, TAU);
  for (let k = 1; k <= h; k++) { px = x + Math.round(Math.cos(lean) * k * 0.18); pz = z + Math.round(Math.sin(lean) * k * 0.18); gset(px, y + k, pz, M.bark); }
  for (let a = 0; a < 6; a++) {
    const an = a / 6 * TAU;
    for (let k = 1; k <= 4; k++) gset(px + Math.round(Math.cos(an) * k), y + h + 1 - (k > 2 ? 1 : 0) - (k > 3 ? 1 : 0), pz + Math.round(Math.sin(an) * k), M.palm);
  }
  gset(px, y + h + 1, pz, M.palm);
}
const TREES = [];
function plantTrees() {
  const spacing = (x, z, d) => TREES.some(t => Math.abs(t[0] - x) < d && Math.abs(t[1] - z) < d);
  for (let i = 0; i < 26000; i++) {
    const x = RI(-188, 186), z = RI(-128, 62), c = cidx(x, z);
    const D = COL_D[c];
    if (!(D > 3)) continue;
    const zone = ZONE[c], top = TOP[c], id = grid[gidx(x, top, z)];
    if (WAT[c] > top || zone === Z.bank || zone === Z.lagoon || zone === Z.farm || zone === Z.plateau || zone === Z.glacier) continue;
    if (id === M.snow || id === M.mtnRock || id === M.mtnRockD) continue;
    if (isReserved(x, z, 1)) continue;
    const fd = fbm(x * 0.03 + 11, z * 0.03, 3);
    if (zone === Z.valley) {
      if (x < -112 && fd > -0.1 && !spacing(x, z, 7) && TREES.filter(t => t[2] === 'rw').length < 26) { TREES.push([x, z, 'rw']); treeRedwood(x, top, z, RI(24, 36)); continue; }
      if (fd > 0.25 && !spacing(x, z, 5)) { TREES.push([x, z, 'b']); treeBroad(x, top, z, RI(3, 5), R(2, 3.2)); }
      continue;
    }
    if (zone === Z.beach) {
      if (D > 15 && hash2(x, z) < 0.05 && !spacing(x, z, 5)) { TREES.push([x, z, 'p']); treePalm(x, top, z, RI(5, 7)); }
      continue;
    }
    if (top > 24) { if (fd > -0.2 && !spacing(x, z, 3)) { TREES.push([x, z, 'pine']); treePine(x, top, z, RI(4, 8)); } continue; }
    if (fd > 0.12 && !spacing(x, z, 4)) {
      TREES.push([x, z, 'b']);
      const blossom = hash2(x * 7, z) < 0.12;
      treeBroad(x, top, z, RI(3, 6), R(1.8, 3.4), blossom ? [M.pink, M.pinkW, M.pink] : LEAVES);
    } else if (fd > -0.05 && hash2(x, z * 3) < 0.25 && !spacing(x, z, 2)) {
      TREES.push([x, z, 'bush']);
      blob(x, top + 1, z, R(0.8, 1.6), R(0.7, 1.2), R(0.8, 1.6), LEAVES, true);
    }
  }
}

/* ================================ the island ================================= */
const GX = 360, GZ = 210, GY = 190, OX = 180, OZ = 105, OY = 112;
const NC = GX * GZ;
const SD = new Float32Array(NC), HT = new Int16Array(NC).fill(-999), BT = new Int16Array(NC), SURF = new Uint8Array(NC);
const SPX = new Float32Array(NC), SPV = new Float32Array(NC);        // spine param u and signed offset (neg = back/north side)
const ci = (gx, gz) => gx + GX * gz;
const wx2g = x => Math.floor(x + OX), wz2g = z => Math.floor(z + OZ);
const inGrid = (gx, gz) => gx >= 0 && gz >= 0 && gx < GX && gz < GZ;
const isLand = (x, z) => { const gx = wx2g(x), gz = wz2g(z); return inGrid(gx, gz) && HT[ci(gx, gz)] > -900; };
const groundY = (x, z) => { const gx = wx2g(x), gz = wz2g(z); return inGrid(gx, gz) && HT[ci(gx, gz)] > -900 ? HT[ci(gx, gz)] : -999; };
const groundMax = (x, z, r = 1) => { let m = -999; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) m = Math.max(m, groundY(x + dx, z + dz)); return m; };
const S = { GRASS: 0, SAND: 1, ROCK: 2, SNOW: 3, PLAZA: 4, WATER: 5, FARM: 6, PATH: 7, ICE: 8, FOREST: 9, MEADOW: 10, DELTA: 11, STONE: 12, LAWN: 13 };

/* ---------------------------------------------------------------- layout */
const LAY = {
  steward: { x: 0, z: -22, y: 14 },
  plaza: { x: 0, z: -1, r: 17, y: 14 },
  elevator: { x: -147, z: 50, r: 15 },
  driver: { x: 142, z: 40, r: 14 },
  glacier: { x: -42, z: -46 },
  arco: [
    { x: -72, z: -10, h: 60, s: 11 }, { x: -96, z: 0, h: 52, s: 12 }, { x: -144, z: 20, h: 46, s: 13 },
    { x: 76, z: -6, h: 58, s: 14 }, { x: 100, z: 0, h: 50, s: 15 },
  ],
  build: { x: 118, z: 22, r: 15 },
  museum: { x: -27, z: -5, r: 11, y: 14 },
  agora: { x: 54, z: 5, r: 15 },
  chess: { x: 24, z: 1, r: 10, y: 14 },
  solar: { x: 140, z: 44, r: 15 },
  farms: { x: 58, z: -38, rx: 26, rz: 15 },
  valley: { x: -112, z: 16, clear: { x: -114, z: 24, r: 21 } },
};

/* ----------------------------------------------------------------- shape */
const SPINE = [];
for (let i = 0; i <= 220; i++) {
  const u = -1 + 2 * i / 220;
  SPINE.push({ u, x: 142 * u, z: -20 + 64 * u * u, r: 22 + 38 * Math.pow(1 - Math.pow(Math.abs(u), 2.2), 0.9) + (u < -0.85 ? 5 * smooth(-0.85, -1, u) : 0) });
}
const BLOBS = [{ x: -104, z: -50, r: 15 }, { x: 98, z: -44, r: 14 }, { x: -14, z: -78, r: 15 }, { x: 40, z: -76, r: 12 }, { x: -146, z: 60, r: 14 }, { x: 146, z: 58, r: 14 }];
const BITES = [{ x: -74, z: 60, r: 12 }, { x: 78, z: 62, r: 11 }, { x: 24, z: -98, r: 10 }, { x: -60, z: -90, r: 10 }];
function genShape() {
  for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) {
    const x = gx - OX + 0.5, z = gz - OZ + 0.5;
    let best = 1e9, bi = 0;
    for (let i = 0; i < SPINE.length; i++) { const p = SPINE[i]; const dd = Math.hypot(x - p.x, z - p.z) - p.r; if (dd < best) { best = dd; bi = i; } }
    const sp = SPINE[bi]; let sd = best;
    for (const b of BLOBS) sd = Math.min(sd, Math.hypot(x - b.x, z - b.z) - b.r);
    for (const b of BITES) sd = Math.max(sd, b.r - Math.hypot(x - b.x, z - b.z));
    sd += 6.0 * NZ.fbm2(x / 52 + 3, z / 52 - 1, 3) + 2.4 * NZ.n2(x / 15 + 7, z / 15) + 0.8 * NZ.n2(x / 5, z / 5 + 9);
    const i = ci(gx, gz);
    SD[i] = sd; SPX[i] = sp.u;
    /* signed offset from spine: negative on the back (north) side */
    const tx = 142, tz = 128 * sp.u, tl = Math.hypot(tx, tz);
    const nxv = -tz / tl, nzv = tx / tl;
    SPV[i] = Math.sign((x - sp.x) * nxv + (z - sp.z) * nzv) * Math.hypot(x - sp.x, z - sp.z);
  }
}
const di_ = (gx, gz) => -SD[ci(gx, gz)];

/* ------------------------------------------------------------- hydrology */
const RIVERS = [
  { id: 0, name: 'main', pts: [[-44, -44, 18.2, 3.0], [-40, -38, 16.6, 3.4], [-47, -33, 15.2, 4], [-57, -27, 13.7, 4.4], [-52, -20, 12.4, 4.8], [-58, -12, 11.0, 5.2], [-48, -6, 9.6, 5.4], [-55, 2, 8.0, 5.8], [-45, 8, 6.6, 6.4], [-47, 14, 5.6, 7.2], [-44, 15, 5.2, 7.5]] },
  { id: 1, name: 'west', fall: { w: 8, len: 80 }, pts: [[-44, 15, 5.2, 7], [-54, 17, 4.4, 6], [-64, 20, 3.6, 5.6], [-74, 25, 3.0, 5.4], [-84, 31, 2.5, 5.2], [-93, 39, 2.1, 5.2], [-101, 48, 1.8, 5.2], [-108, 58, 1.6, 5.2], [-118, 68, 1.4, 5.2]] },
  { id: 2, name: 'center', pts: [[-44, 15, 5.2, 7], [-38, 20, 4.0, 6.5], [-32, 25, 2.8, 6.5], [-28, 31, 1.6, 7], [-26, 38, 0.8, 8]] },
  { id: 3, name: 'east', fall: { w: 8, len: 80 }, pts: [[-44, 15, 5.2, 6], [-28, 15, 4.6, 5.4], [-10, 16, 3.8, 5.2], [10, 17, 3.2, 5.2], [30, 19, 2.7, 5.2], [48, 23, 2.3, 5], [64, 28, 2.0, 5], [80, 35, 1.8, 5], [96, 44, 1.6, 5], [110, 54, 1.4, 5], [124, 64, 1.3, 5]] },
];
const NN = (GX + 1) * (GZ + 1);
const RV = { d: new Float32Array(NN).fill(1e9), y: new Float32Array(NN), w: new Float32Array(NN), s: new Float32Array(NN), id: new Int8Array(NN).fill(-1), hw: new Float32Array(NN) };
const nidx = (gx, gz) => gx + (GX + 1) * gz;
const riverPaths = [];
function stampRivers() {
  for (const r of RIVERS) {
    const cur = new THREE.CatmullRomCurve3(r.pts.map(p => new THREE.Vector3(p[0], p[2], p[1])), false, 'centripetal');
    const wcur = new THREE.CatmullRomCurve3(r.pts.map(p => new THREE.Vector3(p[3], 0, 0)), false, 'centripetal');
    const len = cur.getLength(), n = Math.round(len / 0.5);
    r.len = len; r.path = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = cur.getPoint(u), w = wcur.getPoint(u).x;
      /* meander: add sinusoidal lateral wiggle for non-delta flows */
      r.path.push({ x: p.x, z: p.z, yw: p.y, w, s: u * len });
    }
    riverPaths.push(r);
    for (const q of r.path) {
      const R = q.w / 2 + 14;
      const g0x = Math.floor(q.x + OX - R), g1x = Math.ceil(q.x + OX + R), g0z = Math.floor(q.z + OZ - R), g1z = Math.ceil(q.z + OZ + R);
      for (let gz = g0z; gz <= g1z; gz++) for (let gx = g0x; gx <= g1x; gx++) {
        if (gx < 0 || gz < 0 || gx > GX || gz > GZ) continue;
        const x = gx - OX, z = gz - OZ, d = Math.hypot(x - q.x, z - q.z), k = nidx(gx, gz);
        if (d < RV.d[k]) { RV.d[k] = d; RV.y[k] = q.yw; RV.w[k] = q.w; RV.s[k] = q.s; RV.id[k] = r.id; }
      }
    }
  }
}
/* node-sampled water level at world coords (for corner heights) */
const LAGOON_Y = 0.6;
const lagoonMask = (x, z) => { return z > 25 && Math.abs(x) < 72 && SD[ci(clamp(wx2g(x), 0, GX - 1), clamp(wz2g(z), 0, GZ - 1))] < -0.5; };

/* ------------------------------------------------------------- heightfield */
function mountainAmp(u) {
  const a = Math.abs(u);
  const west = u < 0 ? 1.0 : 0.82;
  const peak = smooth(0.12, 0.34, a) * (1 - smooth(0.62, 0.86, a));
  return 40 * west * peak + 13 * (1 - smooth(0.0, 0.3, a)) * 0.9;
}
function baseHeight(x, z, gx, gz, di) {
  const i = ci(gx, gz), u = SPX[i], v = SPV[i];
  let h = 5.5 + 3.4 * NZ.fbm2(x / 38 + 9, z / 38 + 2, 3) + 1.1 * NZ.n2(x / 11 + 4, z / 11);
  h += 2.4 * smooth(0, 5, di);
  /* mountains on the back side of the crescent */
  const r = SPINE[Math.round((u + 1) / 2 * 220)].r;
  const crest = -0.60 * r, vv = v - crest;
  const sg = vv > 0 ? 17 : 10;
  const prof = Math.exp(-(vv * vv) / (2 * sg * sg));
  const rid = NZ2.ridge2(x / 26 + 5, z / 26 - 3, 4);
  const m = mountainAmp(u) * prof * (0.55 + 0.75 * rid);
  h += m;
  /* plateau */
  const pr = Math.hypot((x - 0) / 43, (z + 20) / 35);
  const pw = 1 - smooth(0.80, 1.0, pr);
  h = lerp(h, LAY.steward.y + 0.0, pw);
  /* the back of the plateau lifts a little into the saddle */
  return h;
}
function resolveLayout() {
  const hb = (o) => { const gx = wx2g(o.x), gz = wz2g(o.z); return baseHeight(o.x, o.z, gx, gz, Math.max(8, -SD[ci(gx, gz)])); };
  for (const o of [...LAY.arco, LAY.build, LAY.agora, LAY.solar, LAY.elevator, LAY.driver]) if (o.y === undefined) o.y = Math.round(hb(o));
  LAY.elevator.y = Math.max(LAY.elevator.y, 8); LAY.driver.y = Math.max(LAY.driver.y, 8);
  for (const a of LAY.arco) a.y = clamp(a.y, 8, 16);
}
function genHeights() {
  resolveLayout();
  for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) {
    const i = ci(gx, gz), di = -SD[i]; if (di <= 0) continue;
    const x = gx - OX + 0.5, z = gz - OZ + 0.5;
    let h = baseHeight(x, z, gx, gz, di);
    SURF[i] = S.GRASS;
    /* flatten zones */
    const fl = (zx, zz, r, y, soft = 4) => { const d = Math.hypot(x - zx, z - zz); const w = 1 - smooth(r, r + soft, d); if (w > 0) h = lerp(h, y, w); return w; };
    for (const a of LAY.arco) fl(a.x, a.z, 11, a.y, 6);
    fl(LAY.build.x, LAY.build.z, LAY.build.r, LAY.build.y, 8);
    fl(LAY.museum.x, LAY.museum.z, LAY.museum.r, LAY.museum.y, 5);
    fl(LAY.agora.x, LAY.agora.z, LAY.agora.r, LAY.agora.y, 8);
    fl(LAY.chess.x, LAY.chess.z, LAY.chess.r, LAY.chess.y, 6);
    fl(LAY.solar.x, LAY.solar.z, LAY.solar.r, LAY.solar.y, 10);
    fl(LAY.elevator.x, LAY.elevator.z, 15, LAY.elevator.y, 8);
    fl(LAY.driver.x, LAY.driver.z, 14, LAY.driver.y, 8);
    fl(LAY.plaza.x, LAY.plaza.z, LAY.plaza.r, LAY.plaza.y, 2);
    /* delta plain (front centre) */
    const dz = smooth(8, 18, z) * (1 - smooth(34, 40, z)) * (1 - smooth(70, 100, Math.abs(x)));
    h = lerp(h, 4.2 + 0.8 * NZ.n2(x / 9, z / 9), dz * 0.75);
    /* beach + lagoon at the front coast */
    if (z > 20 && Math.abs(x) < 78) {
      const fw = (1 - smooth(54, 76, Math.abs(x))) * smooth(19, 25, z);
      const dd = di;
      let hb;
      if (dd < 1.4) hb = 1.0;
      else if (dd < 15) hb = -3 + (dd - 1.4) * 0.215 + 0.5 * NZ.n2(x / 6, z / 6);
      else if (dd < 20) hb = (dd - 15) * 0.8;
      else hb = 4 + (dd - 20) * 0.2;
      h = lerp(h, hb, fw * 0.96);
      for (const nt of NOTCHES) if (Math.abs(x - nt.x) < nt.w / 2 + 0.4 && di < 10 && z > 25 && fw > 0.6) h = Math.min(h, -1);
      if (fw > 0.45 && dd < 20) SURF[i] = S.SAND;
    }
    HT[i] = Math.round(h);
  }
}
function carveRivers() {
  for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) {
    const i = ci(gx, gz); if (HT[i] < -900) continue;
    /* average node values for the cell */
    let d = 0, yw = 0, w = 0, n = 0, id = -1;
    const ks = [nidx(gx, gz), nidx(gx + 1, gz), nidx(gx, gz + 1), nidx(gx + 1, gz + 1)];
    let dm = 1e9;
    for (const k of ks) { if (RV.id[k] >= 0) { d += RV.d[k]; yw += RV.y[k]; w += RV.w[k]; n++; if (RV.d[k] < dm) { dm = RV.d[k]; id = RV.id[k]; } } }
    if (n < 4) continue;
    d /= 4; yw /= 4; w /= 4;
    const hw = w / 2;
    const flo = Math.floor(yw);
    const di = -SD[i];
    if (d <= hw + 0.5) { HT[i] = flo - 1 - (d < hw * 0.55 ? 1 : 0); SURF[i] = S.WATER; }
    else if (d < hw + 16) {
      const limitHi = flo + 1 + Math.max(0, (d - hw - 1.2)) * 0.85;
      let h = Math.min(HT[i], Math.round(limitHi));
      h = Math.max(h, flo + 1 - Math.floor(Math.max(0, d - hw - 1.5) * 0.7));
      if (HT[i] < flo + 1 && d < hw + 3) h = flo + 1;
      HT[i] = h;
      if (d < hw + 1.6 && SURF[i] !== S.SAND) SURF[i] = S.SAND;
    }
  }
}
/* underside */
const SPIKES = [];
function genUnderside() {
  const r = rng(77);
  for (let k = 0; k < 120; k++) {
    const x = (r() * 2 - 1) * 150, z = -86 + r() * 150;
    const gx = wx2g(x), gz = wz2g(z); if (!inGrid(gx, gz)) continue;
    const di = -SD[ci(gx, gz)]; if (di < 9) continue;
    const big = r() < 0.25;
    SPIKES.push({ x, z, h: (big ? 26 : 9) + r() * (big ? 18 : 14), rad: 4 + r() * 6 + (big ? 4 : 0) });
  }
  for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) {
    const i = ci(gx, gz); if (HT[i] < -900) continue;
    const x = gx - OX + 0.5, z = gz - OZ + 0.5, di = -SD[i];
    const rimBot = 25 + 6 * NZ.n2(x / 17, z / 17) + 3 * NZ.n2(x / 6 + 5, z / 6);
    const cone = 46 * Math.pow(smooth(0, 48, di), 1.0) * (0.9 + 0.2 * NZ.n2(x / 30, z / 30));
    let sp = 0;
    for (const s of SPIKES) { const dd = Math.hypot(x - s.x, z - s.z); if (dd < s.rad) sp = Math.max(sp, s.h * Math.pow(1 - dd / s.rad, 0.9)); }
    const ridge = 9 * Math.pow(NZ2.ridge2(x / 17 + 2, z / 17 - 4, 3), 2.2) * smooth(6, 30, di);
    let b = -(rimBot + cone + ridge + sp);
    b = Math.max(b, -OY + 2);
    BT[i] = Math.round(b);
    if (BT[i] >= HT[i] - 1) BT[i] = HT[i] - 2;
  }
}

/* --------------------------------------------------------------- strata */
const STRATA = (() => {
  const r = rng(909), pal = [0x61656f, 0xb25a34, 0xd4b982, 0x4d382a, 0x8a8c93, 0xc4783a, 0x6c717d, 0x7d5338, 0xe0c898, 0x555a66, 0x9a4a2c];
  const arr = new Int32Array(OY + 40), cols = new Int32Array(OY + 40); let y = 0, last = -1, li = 0;
  while (y < arr.length) { let c; do { c = Math.floor(r() * pal.length); } while (c === last); last = c; const th = 2 + Math.floor(r() * 5); for (let k = 0; k < th && y < arr.length; k++, y++) { arr[y] = li; cols[y] = pal[c]; } li++; }
  return cols;
})();
function strataColor(x, y, z) {
  const warp = 2.4 * NZ.n3(x * 0.045, y * 0.06, z * 0.045) + 1.0 * NZ.n3(x * 0.12 + 9, y * 0.2, z * 0.12);
  const yy = clamp(Math.round(y + OY + warp), 0, STRATA.length - 1);
  return STRATA[yy];
}

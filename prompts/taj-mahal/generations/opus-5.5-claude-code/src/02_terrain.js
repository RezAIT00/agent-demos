// ============================================================================
//  Island, strata, the Yamuna
// ============================================================================
const WATER_Y = -3.8;          // river surface
const GROUND = 0;              // city ground top
const G = new Grid(440, 225, 364, -220, -175, -182, 1);   // main 1-unit grid
const GJ0 = G.cj(-1);          // top ground layer index

// island footprint: noisy superellipse
const ISL_A = 214, ISL_B = 174, ISL_P = 2.6;
function islandQ(x, z) {
  const q = Math.pow(Math.pow(Math.abs(x / ISL_A), ISL_P) + Math.pow(Math.abs(z / ISL_B), ISL_P), 1 / ISL_P);
  const ang = Math.atan2(z, x);
  const wob = 0.025 * (fbm(Math.cos(ang) * 3 + 10, Math.sin(ang) * 3 + 10, 3) - 0.5) * 2 + 0.012 * Math.sin(ang * 7.0);
  return q * (1 - wob);
}
const inIsland = (x, z) => islandQ(x, z) < 1;

// ---- river centreline
const RIVER_PTS = [[-236, -150], [-196, -146], [-150, -141], [-100, -141], [-40, -142], [30, -142], [96, -140], [138, -128],
  [164, -96], [174, -46], [172, 10], [164, 62], [142, 104], [104, 132], [50, 145], [-20, 148], [-90, 146], [-150, 142], [-196, 140], [-238, 138]];
const riverCurve = new THREE.CatmullRomCurve3(RIVER_PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
const RIV_LEN = riverCurve.getLength();
const RIV_N = Math.ceil(RIV_LEN / 0.5);
const RIV = [];  // samples {x,z,tx,tz,s,hw}
{
  const pts = riverCurve.getSpacedPoints(RIV_N);
  for (let i = 0; i <= RIV_N; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, RIV_N)], o = pts[Math.max(i - 1, 0)];
    let tx = q.x - o.x, tz = q.z - o.z; const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    const s = i / RIV_N * RIV_LEN;
    const hw = 13 + 2.2 * Math.sin(s * 0.011 + 1.3) + 1.2 * Math.sin(s * 0.031);
    RIV.push({ x: p.x, z: p.z, tx, tz, s, hw });
  }
}
function riverAt(s) { // sample by arc length (clamped)
  const f = clamp(s / RIV_LEN, 0, 1) * RIV_N; const i = Math.min(Math.floor(f), RIV_N - 1); const t = f - i;
  const a = RIV[i], b = RIV[i + 1];
  return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), tx: lerp(a.tx, b.tx, t), tz: lerp(a.tz, b.tz, t), hw: lerp(a.hw, b.hw, t), s };
}
// distance field over main-grid columns
const NCOL = G.nx * G.nz;
const rDist = new Float32Array(NCOL).fill(1e9);
const rSide = new Float32Array(NCOL);   // signed lateral offset (+ = inner/city side)
const rIdx = new Int32Array(NCOL).fill(-1);
for (let n = 0; n < RIV.length; n++) {
  const r = RIV[n];
  const rad = r.hw + 14;
  const i0 = G.ci(r.x - rad), i1 = G.ci(r.x + rad), k0 = G.ck(r.z - rad), k1 = G.ck(r.z + rad);
  for (let k = Math.max(0, k0); k <= Math.min(G.nz - 1, k1); k++) for (let i = Math.max(0, i0); i <= Math.min(G.nx - 1, i1); i++) {
    const x = G.wx(i), z = G.wz(k);
    const dx = x - r.x, dz = z - r.z;
    const d = Math.hypot(dx, dz);
    const c = k * G.nx + i;
    if (d < rDist[c]) { rDist[c] = d; rIdx[c] = n; rSide[c] = dx * -r.tz + dz * r.tx; }
  }
}
const colOf = (x, z) => G.ck(z) * G.nx + G.ci(x);
function riverInfo(x, z) {
  const c = colOf(x, z); if (c < 0 || c >= NCOL || rIdx[c] < 0) return null;
  const r = RIV[rIdx[c]]; return { d: rDist[c], side: rSide[c], hw: r.hw, s: r.s, r };
}
const isWater = (x, z) => { const c = colOf(x, z); return rIdx[c] >= 0 && rDist[c] < RIV[rIdx[c]].hw && inIsland(x, z); };

// zones of stepped ghats on the city bank (and the near bank) — by river arc length
function ghatZone(s, side, x, z) {
  // front river, city side: long ghats between x -120..120
  if (side > 0 && z > 115 && x > -130 && x < 125 && !(x > 82 && x < 96)) return 1;
  // front river, near (outer) bank: a few short ghats
  if (side < 0 && z > 130 && ((x > -60 && x < -20) || (x > 30 && x < 70))) return 2;
  // east bank, city side
  if (side > 0 && x > 140 && ((z > -40 && z < 20) || (z > 50 && z < 90))) return 1;
  // back river, opposite (north) bank near the Taj
  if (side < 0 && z < -140 && x > -30 && x < 30) return 2;
  return 0;
}
// stone embankments (vertical walls into the water): fort and Taj terrace
function embankZone(x, z, side) {
  if (side > 0 && z < -110 && x > -200 && x < 92) return true;
  return false;
}

// ---- strata palette for the underside
const STRATA = [C.rock4, C.rock1, C.rock2, C.rock5, C.rock6, C.rock3, C.rock7, C.rock1, C.rock5, C.rock2, C.rock4, C.rock6, C.rock3, C.rock7];
function strataAt(x, y, z) {
  const w = y + 5.5 * (fbm(x * 0.018 + 4, z * 0.018 - 2, 3) - 0.5) * 2 + 1.6 * Math.sin(x * 0.045 + z * 0.03);
  const li = Math.floor(-w / 4.2);
  const m = STRATA[((li % STRATA.length) + STRATA.length) % STRATA.length];
  // occasional speckles
  if (hash3(x, y, z) < 0.04) return C.rock3;
  return m;
}

// ---- build the island body
const islandBottom = new Float32Array(NCOL).fill(0);
function buildIsland() {
  for (let k = 0; k < G.nz; k++) for (let i = 0; i < G.nx; i++) {
    const x = G.wx(i), z = G.wz(k);
    const q = islandQ(x, z);
    if (q >= 1) continue;
    const c = k * G.nx + i;
    const e = 1 - q;
    const n1 = fbm(x * 0.03, z * 0.03, 4), n2 = vnoise(x * 0.11, z * 0.11);
    const lump = fbm(x * 0.012 + 7, z * 0.012 - 3, 3);
    let bot = -10 - 22 * Math.pow(e, 0.3) * (0.8 + 0.4 * n2) - 150 * Math.pow(e, 0.85) * (0.72 + 0.56 * lump) - 9 * n1;
    // hanging spurs
    const hs = hash2(Math.floor(x / 13), Math.floor(z / 13));
    if (hs > 0.74 && e > 0.04) bot -= 26 * (hs - 0.74) / 0.26 * Math.pow(Math.max(0, 1 - Math.hypot(fract(x / 13) - 0.5, fract(z / 13) - 0.5) * 2.0), 1.3) * (1 + e);
    if (rIdx[c] >= 0 && rDist[c] < RIV[rIdx[c]].hw + 4) bot = Math.min(bot, -14 - 5 * n2);
    bot = Math.max(bot, -172);
    islandBottom[c] = bot;
    const jb = G.cj(bot);
    // surface rim: the outermost ring drops a little for a softer silhouette
    let top = GROUND;
    if (q > 0.985) top = GROUND - 1;
    const jt = G.cj(top - 1);
    for (let j = jb; j <= jt; j++) {
      const y = G.wy(j);
      let m;
      if (j === jt) m = C.earth;
      else if (y > top - 3.2) m = C.soil;
      else m = strataAt(x, y, z);
      G.set(i, j, k, m);
    }
  }
}

// ---- carve the river, banks and ghats
const WATER_COLS = [];
function carveRiver() {
  for (let k = 0; k < G.nz; k++) for (let i = 0; i < G.nx; i++) {
    const c = k * G.nx + i;
    if (rIdx[c] < 0) continue;
    const x = G.wx(i), z = G.wz(k);
    if (!inIsland(x, z)) continue;
    const r = RIV[rIdx[c]], d = rDist[c], side = rSide[c], hw = r.hw;
    const gz = ghatZone(r.s, side, x, z);
    const emb = embankZone(x, z, side);
    let top = null, mtop = C.earth, sub = C.mud;
    if (d < hw) {
      // river bed
      const bed = -5.5 - 4.5 * Math.pow(1 - d / hw, 0.7);
      top = bed; mtop = C.mud;
      if (emb && d > hw - 1.0) { top = GROUND; mtop = C.sand2; sub = C.sand2; }
      else if (gz && d > hw - 5) { // submerged steps
        const st = Math.floor((d - (hw - 5)) / 1.3);
        top = Math.max(bed, -8 + st); mtop = C.wetstone; sub = C.ghat2;
      }
      WATER_COLS.push(c);
    } else if (d < hw + 7) {
      if (emb) continue;
      if (gz) {
        const st = Math.floor((d - (hw - 5)) / 1.3);
        top = Math.min(GROUND, -8 + st);
        mtop = top <= WATER_Y + 0.5 ? C.wetstone : (st % 2 ? C.ghat : C.ghat2); sub = C.ghat2;
      } else {
        // natural sloping bank
        const t = (d - hw) / 7;
        top = Math.round(lerp(WATER_Y - 0.6, GROUND, Math.pow(t, 0.8)) + (hash2(i, k) - 0.5) * 0.6);
        top = Math.min(top, GROUND);
        mtop = top < WATER_Y + 0.6 ? C.mud : (t < 0.55 ? C.sandbank : (hash2(i * 3, k) < 0.5 ? C.grass2 : C.sandbank));
        sub = C.mud;
      }
    } else continue;
    if (top === null) continue;
    // clear above top, set top & a few sub layers
    const jt = G.cj(top - 1);
    for (let j = jt + 1; j <= GJ0 + 2; j++) G.set(i, j, k, 0);
    if (G.get(i, jt, k) === 0 && islandBottom[c] > top - 1) continue;
    G.set(i, jt, k, mtop);
    for (let j = jt - 1; j >= jt - 2; j--) if (G.get(i, j, k)) G.set(i, j, k, sub);
  }
}

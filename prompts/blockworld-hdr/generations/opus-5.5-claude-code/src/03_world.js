// ------------------------------------------------------------ world gen -----
const blocks = new Uint8Array(WX * WY * WZ);
const HF = new Int16Array(EW * ED);       // surface height (first air y) of the extended heightfield
const HT = new Uint8Array(EW * ED);       // surface type: 0 grass 1 stone 2 sand 3 bed 4 snow 5 farm 6 path 7 village 8 mossy
const hfIdx = (x, z) => (x - EX0) + EW * (z - EZ0);
const isOpaqueB = (b) => b !== B.AIR && b !== B.WATER && b !== B.FALLS && b !== B.LEAVES && b !== B.PINE && b !== B.LAVA;
const isLeaf = (b) => b === B.LEAVES || b === B.PINE;

function getB(x, y, z) {
  if (y < 0) return B.STONE;
  if (y >= WY) return B.AIR;
  const i = x - OX, k = z - OZ;
  if (i < 0 || i >= WX || k < 0 || k >= WZ) {
    if (x < EX0 || x >= EX1 || z < EZ0 || z >= EZ1) return B.AIR;
    return y < HF[hfIdx(x, z)] ? B.STONE : B.AIR;
  }
  return blocks[i + WX * (y + WY * k)];
}
function setB(x, y, z, b) {
  const i = x - OX, k = z - OZ;
  if (i < 0 || i >= WX || k < 0 || k >= WZ || y < 0 || y >= WY) return;
  blocks[i + WX * (y + WY * k)] = b;
}

// ---- river & stream center lines ------------------------------------------
const RIVER_PTS = [[-760, 270], [-640, 205], [-520, 150], [-400, 102], [-304, 72], [-255, 57], [-210, 42], [-165, 27], [-125, 14],
  [-95, 6], [-70, 2], [-40, -2], [-10, 3.5], [20, 5], [50, -2.5], [80, -11], [112, -8], [160, -1]];
const STREAM_PTS = [[-150, -44], [-130, -38], [-112, -31], [-96, -25], [-84, -21], [-73, -20], [-60, -20]];
function crInterp(pts, z) {
  let i = 0;
  while (i < pts.length - 2 && z > pts[i + 1][0]) i++;
  const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
  const t = clamp((z - p1[0]) / (p2[0] - p1[0]), 0, 1), t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
}
const RC_LUT = new Float32Array(ED + 2);
for (let z = EZ0; z <= EZ1; z++) RC_LUT[z - EZ0] = crInterp(RIVER_PTS, z + 0.5);
const RC = (z) => { const f = clamp(z - EZ0 - 0.5, 0, ED); const i = Math.floor(f), t = f - i; return lerp(RC_LUT[i], RC_LUT[Math.min(i + 1, ED)], t); };
const RWID = (z) => 4.5 + 0.8 * Math.sin(z * 0.037 + 0.3) + 1.3 * smoothstep(45, 100, z) + (z < -120 ? 1.0 : 0) + (z < -330 ? 2.0 : 0);
const SX = (z) => crInterp(STREAM_PTS, z);

function westWallX(z) { return -34 + 2.4 * n2a(z * 0.045, 7.7) + 1.1 * n2b(z * 0.13, 3.3); }
function headZ(x) { return (x > -29 && x < -11) ? -72 : -72 + 2.0 * n2c(x * 0.07, 1.1); }
function terrace(v, step) { const f = v / step, b = Math.floor(f), fr = f - b; return (b + smoothstep(0.6, 1.0, fr)) * step; }

const PEAKS = [ // x, z, height, radius
  [-84, -196, 66, 58], [-148, -120, 40, 44], [-22, -300, 52, 70], [-128, -350, 72, 88], [-235, -235, 112, 92], [-130, -430, 74, 110], [-330, -200, 70, 120],
  [154, -200, 56, 46], [236, -336, 68, 92], [330, -170, 58, 90], [60, -585, 40, 130], [-40, -610, 62, 150], [250, -560, 66, 150],
];
function mountainAt(x, z) {
  let m = 0;
  for (const [px, pz, ph, pr] of PEAKS) {
    const d2 = ((x - px) * (x - px) + (z - pz) * (z - pz)) / (pr * pr);
    if (d2 < 6) m = Math.max(m, ph * Math.exp(-d2));
  }
  if (m <= 0.05) return 0;
  const rid = ridged2(n2c, x * 0.019, z * 0.019, 4);
  return m * (0.70 + 0.45 * rid) + (m > 8 ? 1.6 * n2d(x * 0.09, z * 0.09) : 0);
}

function baseHeight(x, z) {
  const rc = RC(z), rw = RWID(z);
  const dx = x + 0.5 - rc, ad = Math.abs(dx);
  const n1 = fbm2(n2a, x * 0.021, z * 0.021, 4);
  const n2 = fbm2(n2b, x * 0.06, z * 0.06, 3);
  const north = z < headZ(x);
  const wW = westWallX(z);
  let h, t = 0;
  if (ad < rw) {
    const k = ad / rw;
    h = WATER_TOP + 1 - Math.round(1 + 2.2 * (1 - k * k));
    t = 3;
    if (k > 0.72 && hash3i(x, 7, z, 24) < 0.10 && Math.abs(z - 88) > 6) { h = 40; t = 2; }
  } else if (dx < 0 && ad > rw + 4.5 && (north || x < wW)) {
    let p = 71 + 3.5 * n1 + 1.5 * n2;
    if (!north) p += Math.max(0, wW - x - 18) * 0.10;
    else p += Math.max(0, -z - 95) * 0.035;
    h = p + mountainAt(x, z);
    if (!north) {
      // stepped cliff bands with grassy ledges; sheer face around the cave mouth
      const e = Math.max(0, wW - x + 1.8 * n2b(x * 0.11 + 4.1, z * 0.11 - 2.0) + 0.9);
      const caveM = smoothstep(-16, -6, z) * (1 - smoothstep(24, 34, z));
      const k = lerp(1.25 + 0.35 * n2c(z * 0.05, 9.1), 4.2, caveM);
      const step = 5.0 + 1.6 * n2a(z * 0.03 + 1.7, 0.4);
      const tH = 43.5 + terrace(e * k + 1.4 * n2 + 0.6, step);
      h = Math.min(h, tH);
    }
  } else if (dx < 0) {
    const toWall = north ? (ad - rw) : (x - wW);
    h = 41 + Math.max(0, 1.1 * n2 + 0.3) + (toWall < 7 ? (7 - toWall) * 0.55 : 0);
    if (ad < rw + 0.7 + 0.9 * Math.max(0, n2d(z * 0.19, dx > 0 ? 2.0 : 6.0))) { h = 40; t = 2; }
    else if (ad < rw + 2.0 + 1.3 * n2c(z * 0.08, dx > 0 ? 5.0 : 9.0)) { h = 41; t = hash3i(x, 5, z, 23) < 0.3 ? 2 : 0; }
  } else {
    const e = x - 47 + 6 * n1;
    const lower = 42 + (e > 0 ? terrace(Math.min(e, 70) * 0.40 + 2.5 * n2, 3.0) : 0) + Math.max(0, mountainAt(x, z) - 2);
    const rise = clamp((-80 - z) * 0.016, 0, 6);
    const e2 = ad - rw - 3;
    const plain = 41.4 + Math.min(Math.max(e2, 0) * 0.07, 2.0) + rise * smoothstep(0, 40, e2) +
      terrace(Math.max(0, 2.4 * n1 + 1.2 * n2 + 0.8), 2.0) + mountainAt(x, z);
    h = lerp(lower, plain, smoothstep(-70, -105, z));
    if (ad < rw + 0.7 + 0.9 * Math.max(0, n2d(z * 0.19, dx > 0 ? 2.0 : 6.0))) { h = 40; t = 2; }
    else if (ad < rw + 2.0 + 1.3 * n2c(z * 0.08, dx > 0 ? 5.0 : 9.0)) { h = 41; t = hash3i(x, 5, z, 23) < 0.3 ? 2 : 0; }
    else if (ad < rw + 5) h = Math.min(h, 41.6);
  }
  return [h, t];
}

function columnHeight(x, z) {
  let [h, t] = baseHeight(x, z);
  const cx = x + 0.5, cz = z + 0.5;
  // stream on the north-west plateau that feeds the waterfall
  if (z <= -73 && z >= -150) {
    const d = Math.abs(cx - SX(cz)), sw = 2.4 + 1.0 * smoothstep(-95, -76, cz);
    if (d < sw) { h = 68; t = 3; }
    else if (d < 7 + sw - 2.4) { h = clamp(h, 71, 71 + (d - sw) * 1.3); if (t === 3) t = 0; }
  }
  // waterfall pool + outflow
  if (z >= -72) {
    const d = Math.hypot(cx + 20, cz + 64);
    if (d < 8.8) { h = Math.min(h, 35 + Math.round(3.2 * (d / 8.8) ** 2)); t = 3; }
    else if (d < 11.5) { h = Math.min(h, 41); t = 2; }
    if (x >= -14 && cx <= RC(cz) && z > -68 && z < -54) {
      const zc = -61 + 0.18 * (cx + 12);
      if (Math.abs(cz - zc) < 1.8) { h = Math.min(h, 38); t = 3; }
      else if (Math.abs(cz - zc) < 3.5) { h = Math.min(h, 41); t = 2; }
    }
  }
  // village terrace, fields, cave apron
  if (x >= 12 && x <= 47 && z >= -17 && z <= 43) { h = 42; t = 7; }
  if (x >= 13 && x <= 46 && z >= 45 && z <= 67) { h = 42; t = 5; }
  if (x >= -36 && x <= -22 && z >= -1 && z <= 18) { h = Math.min(Math.max(h, 42), 42); if (t === 3) t = 0; }
  h = Math.round(h);
  if (t === 0 && h >= 112 + 7 * n2d(x * 0.05, z * 0.05)) t = 4;
  return [Math.min(h, (inCoreXZ(x, z) ? WY - 3 : 400)), t];
}
function inCoreXZ(x, z) { return x >= OX && x < OX + WX && z >= OZ && z < OZ + WZ; }

const HOUSES = [
  { x0: 15, z0: -13, w: 7, d: 6 }, { x0: 27, z0: -15, w: 6, d: 8 }, { x0: 37, z0: -6, w: 7, d: 6 },
  { x0: 15, z0: 2, w: 6, d: 7 }, { x0: 30, z0: 5, w: 8, d: 6 }, { x0: 16, z0: 16, w: 7, d: 6 }, { x0: 33, z0: 19, w: 6, d: 7 },
];
const LIGHTS = [];      // emissive light sources for the bake: {p:[x,y,z], r, c:[r,g,b], range}
const SMOKES = [];      // chimney tops
const LANTERNS = [];
const TREES = [];       // {x, y, z, r, conifer}
const ORE_CELLS = [];
const BRIDGE = { z0: 27, z1: 31, x0: -8, x1: 14, y: 42 };
const CAVE = { mouth: [-30, 46.5, 7.5], center: [-56, 49.5, 26], pool: [-63.5, 31], fallX: -68, fallZ0: 29, fallZ1: 33, fallY0: 42, fallY1: 57 };
const FALLS = { x0: -23, x1: -18, z: -72, y0: 40, y1: 69 };

function generateWorld() {
  // 1. heightfield for the whole extended region
  for (let z = EZ0; z < EZ1; z++) for (let x = EX0; x < EX1; x++) {
    const [h, t] = columnHeight(x, z);
    HF[hfIdx(x, z)] = h; HT[hfIdx(x, z)] = t;
  }
  // slope -> exposed rock
  const slopeAt = (x, z) => {
    const h = HF[hfIdx(x, z)];
    let s = 0;
    if (x > EX0) s = Math.max(s, h - HF[hfIdx(x - 1, z)]);
    if (x < EX1 - 1) s = Math.max(s, h - HF[hfIdx(x + 1, z)]);
    if (z > EZ0) s = Math.max(s, h - HF[hfIdx(x, z - 1)]);
    if (z < EZ1 - 1) s = Math.max(s, h - HF[hfIdx(x, z + 1)]);
    return s;
  };
  const HT2 = HT.slice();
  for (let z = EZ0; z < EZ1; z++) for (let x = EX0; x < EX1; x++) {
    const id = hfIdx(x, z), t = HT[id], h = HF[id];
    if (t === 0 || t === 4) {
      const s = slopeAt(x, z);
      if (t === 0 && (s >= 4 || (h > 92 && n2e(x * 0.15, z * 0.15) > 0.1))) HT2[id] = 1;
      if (t === 4 && s >= 13) HT2[id] = 1;
    }
  }
  HT.set(HT2);

  // 2. fill the core voxels
  for (let k = 0; k < WZ; k++) for (let i = 0; i < WX; i++) {
    const x = i + OX, z = k + OZ, id = hfIdx(x, z);
    const H = HF[id], t = HT[id];
    const dirtDepth = 3 + Math.floor(hash3i(x, 0, z, 3) * 2);
    const nearFalls = Math.hypot(x + 20, z + 70) < 16;
    for (let y = 0; y < H; y++) {
      const d = H - 1 - y;
      let b = B.STONE;
      if (t === 0 || t === 7) b = d === 0 ? B.GRASS : d <= dirtDepth ? B.DIRT : B.STONE;
      else if (t === 1) b = (nearFalls && n3c(x * 0.3, y * 0.3, z * 0.3) > -0.1) ? B.MOSSY : B.STONE;
      else if (t === 2) {
        if (d <= 1) {
          const nb = n2e(x * 0.21 + 7.3, z * 0.21) + 0.35 * (hash3i(x, 1, z, 21) - 0.5);
          const hb = hash3i(x, 2, z, 22);
          b = nb > 0.42 ? B.SAND : hb < 0.13 ? B.MOSSY : nb < -0.18 ? B.DIRT : B.GRAVEL;
        } else b = d <= 3 ? B.DIRT : B.STONE;
      }
      else if (t === 3) b = d <= 1 ? ((n2e(x * 0.18, z * 0.18) > 0.35 && d === 0) ? B.SAND : B.GRAVEL) : B.STONE;
      else if (t === 4) b = d === 0 ? B.SNOW : (d === 1 && H > 112) ? B.SNOW : B.STONE;
      else if (t === 5) b = d === 0 ? B.FARM : d <= 3 ? B.DIRT : B.STONE;
      blocks[i + WX * (y + WY * k)] = b;
    }
  }
  erodeCliffs();
  carveCave();
  placeWater();
  buildVillage();
  buildBridge();
  placeTrees();
  placeBoulders();
}

// ---- break up tall flat rock faces: recesses, overhangs and small jutting ledges ----
function erodeCliffs() {
  const exposedH = (x, y, z) => {
    let n = 0;
    if (getB(x + 1, y, z) === B.AIR) n++; if (getB(x - 1, y, z) === B.AIR) n++;
    if (getB(x, y, z + 1) === B.AIR) n++; if (getB(x, y, z - 1) === B.AIR) n++;
    return n;
  };
  const noise = (x, y, z) => n3a(x * 0.19, y * 0.15, z * 0.19) + 0.55 * n3b(x * 0.47, y * 0.41, z * 0.47);
  for (let pass = 0; pass < 2; pass++) {
    const cut = [], add = [];
    for (let k = 1; k < WZ - 1; k++) for (let i = 1; i < WX - 1; i++) {
      const x = i + OX, z = k + OZ;
      if (x >= 10 && x <= 50 && z >= -20 && z <= 70) continue;      // village and fields stay tidy
      const H = HF[hfIdx(x, z)];
      for (let y = 44; y < H - 1; y++) {
        if (blocks[i + WX * (y + WY * k)] !== B.STONE || !exposedH(x, y, z)) continue;
        const n = noise(x, y, z);
        if (n > (pass === 0 ? 0.30 : 0.52)) cut.push(x, y, z);
        else if (pass === 0 && n < -0.62) {
          for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (getB(x + a, y, z + c) === B.AIR && getB(x + a, y - 1, z + c) !== B.WATER) { add.push(x + a, y, z + c); break; }
        }
      }
    }
    for (let j = 0; j < cut.length; j += 3) setB(cut[j], cut[j + 1], cut[j + 2], B.AIR);
    for (let j = 0; j < add.length; j += 3) setB(add[j], add[j + 1], add[j + 2], B.STONE);
  }
}

// ---- cave: tunnel + chamber + lava fall + ores --------------------------------
function carveCave() {
  const M = CAVE.mouth, C = CAVE.center;
  const dir = [C[0] - M[0], C[1] - M[1], C[2] - M[2]];
  const len2 = dir[0] * dir[0] + dir[1] * dir[1] + dir[2] * dir[2];
  const M0 = [M[0] - dir[0] * 0.35, M[1] - dir[1] * 0.35, M[2] - dir[2] * 0.35];   // extend outward through the cliff
  const d0 = [C[0] - M0[0], C[1] - M0[1], C[2] - M0[2]];
  const l0 = d0[0] * d0[0] + d0[1] * d0[1] + d0[2] * d0[2];
  for (let x = -76; x <= -18; x++) for (let y = 42; y <= 64; y++) for (let z = -8; z <= 46; z++) {
    const px = x + 0.5, py = y + 0.5, pz = z + 0.5;
    // tunnel capsule
    const t = clamp(((px - M0[0]) * d0[0] + (py - M0[1]) * d0[1] + (pz - M0[2]) * d0[2]) / l0, 0, 1);
    const qx = M0[0] + d0[0] * t, qy = M0[1] + d0[1] * t, qz = M0[2] + d0[2] * t;
    const rH = 5.4 + 1.1 * n3a(px * 0.16, py * 0.16, pz * 0.16) + 1.5 * t;
    const rV = 4.8 + 0.9 * n3b(px * 0.17, py * 0.17, pz * 0.17) + 1.2 * t;
    const dxz2 = (px - qx) ** 2 + (pz - qz) ** 2, dy = py - qy;
    let carve = dxz2 / (rH * rH) + (dy * dy) / (rV * rV) < 1;
    // chamber
    const ex = (px - C[0]) / 13.5, ey = (py - C[1]) / 8.8, ez = (pz - C[2]) / 12.5;
    if (ex * ex + ey * ey + ez * ez < 1 + 0.32 * n3c(px * 0.085, py * 0.085, pz * 0.085)) carve = true;
    if (carve) setB(x, y, z, B.AIR);
  }
  // lava fall against the back wall
  const L = CAVE;
  for (let y = 40; y <= 62; y++) for (let z = L.fallZ0 - 2; z <= L.fallZ1 + 2; z++) for (let x = -74; x <= L.fallX - 1; x++) setB(x, y, z, B.BASALT);
  for (let y = 42; y <= 56; y++) for (let z = L.fallZ0; z <= L.fallZ1; z++) {
    setB(L.fallX, y, z, B.LAVA);
    for (let x = L.fallX + 1; x <= L.fallX + 5; x++) setB(x, y, z, B.AIR);
  }
  for (let z = L.fallZ0 - 1; z <= L.fallZ1 + 1; z++) { setB(L.fallX, 57, z, B.BASALT); setB(L.fallX + 1, 57, z, B.BASALT); setB(L.fallX, 58, z, B.BASALT); }
  for (let z = L.fallZ0; z <= L.fallZ1; z++) setB(L.fallX - 1, 56, z, B.LAVA);
  // lava pool
  for (let x = -72; x <= -54; x++) for (let z = 22; z <= 40; z++) {
    const d = Math.hypot(x + 0.5 - L.pool[0], z + 0.5 - L.pool[1]) + 0.8 * n3a(x * 0.3, 1.7, z * 0.3);
    if (d < 5.2) { setB(x, 41, z, B.LAVA); setB(x, 40, z, B.LAVA); }
    else if (d < 8.0 && getB(x, 41, z) !== B.AIR) setB(x, 41, z, B.BASALT);
  }
  // basalt around the lava, ores in the walls
  for (let x = -76; x <= -18; x++) for (let y = 38; y <= 66; y++) for (let z = -8; z <= 46; z++) {
    const b = getB(x, y, z);
    if (b !== B.STONE && b !== B.DIRT && b !== B.GRASS) continue;
    let exposed = false;
    const nb = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const [a, c, e] of nb) if (getB(x + a, y + c, z + e) === B.AIR) { exposed = true; break; }
    if (!exposed) continue;
    if (x > westWallX(z + 0.5) - 7) continue;          // outside cliff face: leave alone
    const dl = Math.hypot(x + 0.5 - L.pool[0], (y - 42) * 1.3, z + 0.5 - L.pool[1]);
    if (b === B.STONE && dl < 9 + 2 * n3b(x * 0.2, y * 0.2, z * 0.2)) { setB(x, y, z, B.BASALT); continue; }
    if (b !== B.STONE) continue;
    const vein = Math.abs(n3a(x * 0.085, y * 0.12, z * 0.085));
    const blob = hash3i(x, y, z, 5);
    if (vein < 0.032 || blob < 0.007) {
      const sel = n3b(x * 0.045 + 3.1, y * 0.06, z * 0.045) + (dl < 14 ? 0.25 : 0);
      const type = sel > 0.16 ? B.ORE_R : sel < -0.14 ? B.ORE_G : B.ORE_B;
      setB(x, y, z, type);
      ORE_CELLS.push([x, y, z, type]);
    }
  }
}

// ---- water --------------------------------------------------------------------
function placeWater() {
  for (let k = 0; k < WZ; k++) for (let i = 0; i < WX; i++) {
    const x = i + OX, z = k + OZ, id = hfIdx(x, z);
    if (HT[id] !== 3) continue;
    const H = HF[id];
    if (z <= -73 && H === 68) { for (let y = 68; y <= 69; y++) setB(x, y, z, B.WATER); continue; }
    for (let y = H; y <= WATER_TOP; y++) setB(x, y, z, B.WATER);
  }
  // waterfall column
  for (let x = FALLS.x0; x <= FALLS.x1; x++) for (let y = FALLS.y0; y <= FALLS.y1; y++) setB(x, y, FALLS.z, B.FALLS);
  // make sure the stream reaches the lip across the whole falls width and the lip is solid stone underneath
  for (let x = FALLS.x0; x <= FALLS.x1; x++) { setB(x, 68, -73, B.WATER); setB(x, 69, -73, B.WATER); setB(x, 67, -73, B.MOSSY); }
  // field irrigation channels
  for (const zc of [50, 56, 62]) for (let x = 13; x <= 46; x++) { setB(x, 41, zc, B.WATER); setB(x, 40, zc, B.DIRT); }
}

// ---- village -------------------------------------------------------------------
function buildVillage() {
  const Y0 = 42;
  // paths: main street + branch to bridge + door stubs
  const pathAt = (x, z) => { if (getB(x, Y0 - 1, z) === B.GRASS) setB(x, Y0 - 1, z, B.PATH); };
  for (let z = -17; z <= 43; z++) for (let x = 24; x <= 26; x++) if (hash3i(x, 1, z, 9) > 0.08) pathAt(x, z);
  for (let x = 12; x <= 26; x++) for (let z = 28; z <= 30; z++) if (hash3i(x, 1, z, 9) > 0.08) pathAt(x, z);
  for (const h of HOUSES) {
    const { x0, z0, w, d } = h;
    const x1 = x0 + w - 1, z1 = z0 + d - 1;
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { setB(x, Y0 - 1, z, B.COBBLE); for (let y = Y0; y <= Y0 + 4; y++) setB(x, y, z, B.PLANKS); }
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const edgeX = x === x0 || x === x1, edgeZ = z === z0 || z === z1;
      if (!edgeX && !edgeZ) continue;
      setB(x, Y0, z, B.COBBLE);
      setB(x, Y0 + 4, z, B.TIMBER);
      if (edgeX && edgeZ) for (let y = Y0; y <= Y0 + 4; y++) setB(x, y, z, B.LOG);
    }
    // vertical timber posts mid-wall
    const midX = Math.floor((x0 + x1) / 2), midZ = Math.floor((z0 + z1) / 2);
    for (let y = Y0 + 1; y <= Y0 + 3; y++) { setB(midX, y, z0, B.TIMBER); setB(midX, y, z1, B.TIMBER); setB(x0, y, midZ, B.TIMBER); setB(x1, y, midZ, B.TIMBER); }
    // door toward the street
    const doorOnEast = x1 < 24;
    const dx = doorOnEast ? x1 : x0;
    const dz = midZ + 1;
    setB(dx, Y0 + 1, dz, B.DOOR); setB(dx, Y0 + 2, dz, B.DOOR);
    const streetX = doorOnEast ? 24 : 26;
    for (let px = Math.min(dx, streetX); px <= Math.max(dx, streetX); px++) if (px !== dx) pathAt(px, dz);
    h.door = [dx + (doorOnEast ? 1.5 : -0.5), Y0, dz + 0.5];
    // windows (2-high glass) on every wall, avoiding corners, posts and the door
    const wins = [];
    for (const x of [x0 + 1, x1 - 1]) if (x !== midX) { wins.push([x, z0, 0, -1]); wins.push([x, z1, 0, 1]); }
    for (const z of [z0 + 1, z1 - 1]) if (z !== midZ) {
      if (!(x0 === dx && Math.abs(z - dz) < 1)) wins.push([x0, z, -1, 0]);
      if (!(x1 === dx && Math.abs(z - dz) < 1)) wins.push([x1, z, 1, 0]);
    }
    for (const [wx, wz, nx, nz] of wins) {
      if (wx === dx && wz === dz) continue;
      setB(wx, Y0 + 1, wz, B.GLASS); setB(wx, Y0 + 2, wz, B.GLASS);
      LIGHTS.push({ p: [wx + 0.5 + nx * 1.0, Y0 + 2.0, wz + 0.5 + nz * 1.0], r: 0.7, c: [1.0, 0.55, 0.22], i: 5.0, range: 11 });
    }
    // gable roof along the long axis
    const alongX = w >= d;
    const across0 = alongX ? z0 : x0, across1 = alongX ? z1 : x1;
    const long0 = alongX ? x0 : z0, long1 = alongX ? x1 : z1;
    let level = 0, top = Y0 + 5;
    for (;;) {
      const a0 = across0 - 1 + level, a1 = across1 + 1 - level;
      if (a1 < a0) break;
      const y = Y0 + 5 + level; top = y;
      const ridge = a1 - a0 <= 1;
      for (let L = long0 - 1; L <= long1 + 1; L++) for (let a = a0; a <= a1; a++) {
        const edge = a === a0 || a === a1 || ridge;
        const inLong = L >= long0 && L <= long1;
        let b = B.AIR;
        if (edge) b = B.ROOF; else if (inLong) b = B.PLANKS;
        if (b === B.AIR) continue;
        if (alongX) setB(L, y, a, b); else setB(a, y, L, b);
      }
      if (ridge) break;
      level++;
    }
    // chimney
    const cx = alongX ? x0 + 1 : x0 + 1, cz = alongX ? z0 + 1 : z0 + 1;
    for (let y = Y0 + 5; y <= top + 2; y++) setB(cx, y, cz, B.COBBLE);
    SMOKES.push([cx + 0.5, top + 3.0, cz + 0.5]);
    h.top = top;
  }
  // lanterns along the street
  for (const [lx, lz] of [[23, -9], [27, 3], [23, 14], [27, 25], [23, 37], [13, 26], [13, 32]]) {
    setB(lx, Y0, lz, B.LOG); setB(lx, Y0 + 1, lz, B.LOG); setB(lx, Y0 + 2, lz, B.LANTERN);
    LANTERNS.push([lx + 0.5, Y0 + 2.5, lz + 0.5]);
    LIGHTS.push({ p: [lx + 0.5, Y0 + 2.5, lz + 0.5], r: 0.45, c: [1.0, 0.6, 0.25], i: 6.0, range: 12 });
  }
  // a little well / water trough block in the square
}

function buildBridge() {
  const { z0, z1, x0, x1, y } = BRIDGE;
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    setB(x, y, z, B.PLANKS);
    if (getB(x, y + 1, z) !== B.AIR) setB(x, y + 1, z, B.AIR);
    for (let yy = y + 1; yy <= y + 4; yy++) if (getB(x, yy, z) !== B.AIR && !isLeaf(getB(x, yy, z))) setB(x, yy, z, B.AIR);
  }
  // abutments
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const below = getB(x, y - 1, z);
    if (below === B.AIR) setB(x, y - 1, z, B.COBBLE);
  }
  // timber edge beams under the deck sides + river pillar
  const rc = Math.round(RC(29.5) - 0.5);
  for (let z = z0; z <= z1; z++) for (let yy = 35; yy < y; yy++) { const b = getB(rc, yy, z); if (b === B.WATER || b === B.AIR || b === B.GRAVEL || b === B.SAND) setB(rc, yy, z, B.COBBLE); }
  for (let x = x0; x <= x1; x++) { setB(x, y - 1, z0, getB(x, y - 1, z0) === B.WATER || getB(x, y - 1, z0) === B.AIR ? B.TIMBER : getB(x, y - 1, z0)); setB(x, y - 1, z1, getB(x, y - 1, z1) === B.WATER || getB(x, y - 1, z1) === B.AIR ? B.TIMBER : getB(x, y - 1, z1)); }
  // posts + lanterns
  for (const px of [x0, x0 + 4, x0 + 8, x0 + 13, x0 + 17, x1]) for (const pz of [z0, z1]) {
    setB(px, y + 1, pz, B.LOG);
    if (px === x0 || px === x1) { setB(px, y + 2, pz, B.LANTERN); LANTERNS.push([px + 0.5, y + 2.5, pz + 0.5]); LIGHTS.push({ p: [px + 0.5, y + 2.5, pz + 0.5], r: 0.45, c: [1.0, 0.6, 0.25], i: 6.0, range: 12 }); }
  }
}

// ---- trees -----------------------------------------------------------------------
function treeDensity(x, z) {
  const id = hfIdx(x, z), t = HT[id], H = HF[id];
  if (t !== 0) return 0;
  const rc = RC(z + 0.5), rw = RWID(z + 0.5), ad = Math.abs(x + 0.5 - rc);
  if (ad < rw + 3.5) return 0;
  if (H > 100) return 0;
  const forest = fbm2(n2e, x * 0.02, z * 0.02, 3);
  let d;
  if (x < westWallX(z) - 1 || z < headZ(x)) d = 0.30 + 0.40 * forest;
  else if (x + 0.5 - rc < 0) d = 0.035;
  else if (z > -80) d = x > 46 ? 0.42 + 0.4 * forest : 0.03;
  else d = 0.06 + 0.45 * Math.max(0, forest);
  if (ad < rw + 10) d = Math.max(d, 0.10);
  return clamp(d, 0, 0.85);
}
function placeTree(x, z, conifer, scale = 1) {
  const H = HF[hfIdx(x, z)];
  if (getB(x, H - 1, z) !== B.GRASS && getB(x, H - 1, z) !== B.DIRT) return false;
  const r = hash3i(x, 3, z, 21);
  if (conifer) {
    const th = Math.round((8 + r * 6) * scale);
    for (let y = H; y < H + th; y++) setB(x, y, z, B.PINELOG);
    const topY = H + th + 1;
    for (let y = H + 3; y <= topY; y++) {
      const rel = (topY - y);
      let rad = rel * 0.42 + 0.5 + ((y - H) % 2 === 0 ? 0.6 : 0);
      rad = Math.min(rad, 4.2 * scale);
      const R = Math.ceil(rad);
      for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
        const dd = Math.hypot(dx, dz);
        if (dd <= rad + 0.25 * n3a(x + dx, y * 0.7, z + dz) && getB(x + dx, y, z + dz) === B.AIR) setB(x + dx, y, z + dz, B.PINE);
      }
    }
    setB(x, topY + 1, z, B.PINE);
    TREES.push({ x: x + 0.5, y: H + th * 0.7, z: z + 0.5, r: 3, conifer: true });
  } else {
    const big = r < 0.18;
    const th = Math.round((big ? 7 : 4 + r * 3) * scale);
    const rx = (big ? 4.0 : 2.6 + r * 1.3) * scale, ry = (big ? 3.2 : 2.2 + r * 0.9) * scale;
    for (let y = H; y < H + th + 1; y++) setB(x, y, z, B.LOG);
    const cy = H + th;
    // branches
    for (let bI = 0; bI < (big ? 4 : 2); bI++) {
      const a = hash3i(x, bI, z, 31) * Math.PI * 2;
      const bx = Math.round(Math.cos(a) * 2), bz = Math.round(Math.sin(a) * 2);
      setB(x + Math.sign(bx), cy - 1, z + Math.sign(bz), B.LOG);
      setB(x + bx, cy, z + bz, B.LOG);
    }
    const lobes = [[0, 0.6, 0, rx * 0.85, ry * 0.9]];
    const nL = big ? 6 : 4;
    for (let l = 0; l < nL; l++) {
      const a = (l / nL + 0.35 * hash3i(x, l, z, 51)) * Math.PI * 2, el = hash3i(x, l, z, 52);
      const dist = rx * (0.5 + 0.3 * el);
      lobes.push([Math.cos(a) * dist, -0.6 + el * 2.0, Math.sin(a) * dist, rx * (0.48 + 0.2 * hash3i(x, l, z, 53)), ry * (0.55 + 0.25 * el)]);
    }
    const R = Math.ceil(rx * 1.45) + 1, RY = Math.ceil(ry * 1.4) + 1;
    for (let dx = -R; dx <= R; dx++) for (let dy = -RY; dy <= RY; dy++) for (let dz = -R; dz <= R; dz++) {
      const n = 0.32 * n3b((x + dx) * 0.45, (cy + dy) * 0.45, (z + dz) * 0.45);
      let e = 9;
      for (const [lx, ly, lz, lr, lh] of lobes) e = Math.min(e, ((dx - lx) / lr) ** 2 + ((dy - ly) / lh) ** 2 + ((dz - lz) / lr) ** 2);
      if (e < 1 + n && hash3i(x + dx, cy + dy, z + dz, 41) > (e > 0.55 ? 0.16 : 0.04)) {
        if (getB(x + dx, cy + dy, z + dz) === B.AIR) setB(x + dx, cy + dy, z + dz, B.LEAVES);
      }
    }
    TREES.push({ x: x + 0.5, y: cy, z: z + 0.5, r: rx, conifer: false });
  }
  return true;
}
// keep the opening shot's lines of sight to the waterfall and to the sun free of trees
function segDist2D(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
  const t = clamp(((px - ax) * vx + (pz - az) * vz) / l2, 0, 1);
  return Math.hypot(px - ax - vx * t, pz - az - vz * t);
}
function inViewCorridor(x, z) {
  const c0 = cameraAt(0).pos, c1 = cameraAt(2.5).pos;
  for (const c of [c0, c1]) {
    if (segDist2D(x, z, c.x, c.z, -20.5, -70) < 6.5) return true;
    if (segDist2D(x, z, c.x, c.z, c.x + SUN.x / Math.hypot(SUN.x, SUN.z) * 700, c.z + SUN.z / Math.hypot(SUN.x, SUN.z) * 700) < 9) return true;
  }
  return false;
}
function placeTrees() {
  const STEP = 4;
  for (let gz = OZ + 2; gz < OZ + WZ - 6; gz += STEP) for (let gx = OX + 2; gx < OX + WX - 6; gx += STEP) {
    const x = gx + Math.floor(hash3i(gx, 0, gz, 1) * STEP), z = gz + Math.floor(hash3i(gx, 0, gz, 2) * STEP);
    const d = treeDensity(x, z);
    if (hash3i(x, 0, z, 3) > d) continue;
    // keep clear of village, fields, cave apron, waterfall lip, bridge
    if (x >= 9 && x <= 50 && z >= -20 && z <= 70) continue;
    if (x >= -40 && x <= -18 && z >= -6 && z <= 22) continue;
    if (Math.abs(x + 20) < 9 && z > -84 && z < -52) continue;
    if (inViewCorridor(x + 0.5, z + 0.5)) continue;
    const H = HF[hfIdx(x, z)];
    // camera clearance (tree occupies roughly H..H+14, radius 5)
    let clear = true;
    for (const p of CAM_SAMPLES) {
      const dxz = Math.hypot(p.x - (x + 0.5), p.z - (z + 0.5));
      if (dxz < 7.5 && p.y < H + 16 && p.y > H - 3) { clear = false; break; }
    }
    if (!clear) continue;
    const conifer = H > 60 || (z < -100 && hash3i(x, 1, z, 4) < 0.5) || (x < -40 && hash3i(x, 1, z, 4) < 0.45);
    placeTree(x, z, conifer);
  }
  // hand-placed character trees: by the river bank and on the village green
  for (const [x, z, c, s] of [[-24, 71, false, 1.15], [-26, 33, false, 1.0], [11, 46, false, 0.9], [-30, 62, true, 1.0], [44, -16, false, 1.0], [6, 84, false, 1.1], [-4, 96, false, 1.2]]) {
    let clear = true;
    for (const p of CAM_SAMPLES) if (Math.hypot(p.x - x, p.z - z) < 7.5 && p.y < HF[hfIdx(x, z)] + 16) { clear = false; break; }
    if (clear) placeTree(x, z, c, s);
  }
}
function placeBoulders() {
  const rnd = mulberry32(777);
  for (let n = 0; n < 26; n++) {
    const x = Math.floor(-30 + rnd() * 26), z = Math.floor(22 + rnd() * 62);
    const rc = RC(z + 0.5);
    if (x + 0.5 > rc - RWID(z) - 3) continue;
    const H = HF[hfIdx(x, z)];
    if (getB(x, H - 1, z) !== B.GRASS || getB(x, H, z) !== B.AIR) continue;
    if (distToCamPath(x + 0.5, H + 0.5, z + 0.5) < 4) continue;
    const big = rnd() < 0.4;
    const pts = big ? [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1], [0, 1, 0], [1, 1, 1]] : [[0, 0, 0], [1, 0, 0]];
    for (const [a, b, c] of pts) setB(x + a, H + b, z + c, rnd() < 0.5 ? B.MOSSY : B.STONE);
  }
}

// ---- derived maps --------------------------------------------------------------
// water surface level, wetness and flow per column (core) -> RGBA float texture
const WORLD_MAP = new Float32Array(WX * WZ * 4);
function surfaceY(x, z, maxY = WY - 1) {
  for (let y = maxY; y >= 0; y--) { const b = getB(x, y, z); if (isOpaqueB(b)) return y + 1; }
  return 0;
}
function computeWorldMap() {
  const dist = new Float32Array(WX * WZ).fill(99);
  const q = [];
  for (let k = 0; k < WZ; k++) for (let i = 0; i < WX; i++) {
    const x = i + OX, z = k + OZ;
    let wl = -100;
    for (let y = WY - 1; y >= 30; y--) { const b = getB(x, y, z); if (b === B.WATER) { wl = y + 0.88; break; } if (isOpaqueB(b)) break; }
    const o = (k * WX + i) * 4;
    WORLD_MAP[o + 1] = wl;
    if (wl > -50) { dist[k * WX + i] = 0; q.push(k * WX + i); }
    // flow
    let fx = 0, fz = 0;
    if (wl > -50) {
      if (wl > 60) { const d = SX(z + 1) - SX(z - 1); fx = d * 0.5; fz = 1; const l = Math.hypot(fx, fz); fx = fx / l * 0.9; fz = fz / l * 0.9; }
      else if (wl > 41) { fx = 0.15; fz = 0; }
      else {
        const dp = Math.hypot(x + 20, z + 64);
        if (dp < 10) { fx = (x + 20) / (dp + 0.5) * 0.4 + 0.25; fz = (z + 64) / (dp + 0.5) * 0.4; }
        else { const d = RC(z + 1.5) - RC(z - 0.5); const l = Math.hypot(d * 0.5, 1); fx = d * 0.5 / l * 0.75; fz = 1 / l * 0.75; }
      }
    }
    WORLD_MAP[o + 2] = fx; WORLD_MAP[o + 3] = fz;
  }
  // BFS distance to water (2D)
  let head = 0;
  while (head < q.length) {
    const c = q[head++]; const i = c % WX, k = (c / WX) | 0; const d = dist[c];
    if (d >= 6) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + a, nk = k + b; if (ni < 0 || nk < 0 || ni >= WX || nk >= WZ) continue;
      const nc = nk * WX + ni; if (dist[nc] > d + 1) { dist[nc] = d + 1; q.push(nc); }
    }
  }
  for (let k = 0; k < WZ; k++) for (let i = 0; i < WX; i++) {
    const x = i + OX, z = k + OZ, o = (k * WX + i) * 4;
    let wet = clamp(1 - (dist[k * WX + i] - 1) / 2.5, 0, 1);
    const df = Math.hypot(x + 20, z + 70);
    wet = Math.max(wet, smoothstep(18, 7, df));
    WORLD_MAP[o] = wet;
  }
}

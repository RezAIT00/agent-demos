// ASCENDANT - WP-B terrain function. PURE JS (no imports): runs in workers, Node, and the main thread. Fully deterministic from desc.seed.
//   const T = createTerrainFn(desc);
//   T.height(x,y,z)        unit direction (planet-local, +Y north) -> metres ABOVE desc.radius (terrain only, ignores sea). Band-limited at ~1 m.
//   T.biome(x,y,z,h)       -> { id, temp, hum, slope, aux }  (h optional; computed when omitted). id indexes BIOMES.
//   T.sample(x,y,z,lamMin,out) -> fills out {h,temp,hum,aux}; lamMin = smallest wavelength (m) to evaluate (chunk LOD uses spacing*2.5).
//   T.BIOMES, T.seaLevel (m above radius or null), T.amplitude, T.minHeight, T.maxHeight, T.type
// Noise: hashed gradient noise with analytic derivatives, used with iq-style slope damping ("eroded" fbm) + ridged ranges.

// ------------------------------------------------------------------------------------------------------------------ biomes
// Colours are linear albedo (0..1). `emissive` is HDR radiance added by the terrain shader. ids are STABLE (B2 keys flora kits off them).
export const BIOMES = [
  { id: 0, name: 'deep_ocean', color: [0.020, 0.050, 0.075] },
  { id: 1, name: 'shallows', color: [0.200, 0.260, 0.230] },
  { id: 2, name: 'beach', color: [0.520, 0.440, 0.300] },
  { id: 3, name: 'grassland', color: [0.075, 0.135, 0.035] },
  { id: 4, name: 'forest', color: [0.030, 0.075, 0.025] },
  { id: 5, name: 'taiga', color: [0.025, 0.055, 0.030] },
  { id: 6, name: 'jungle', color: [0.020, 0.085, 0.030] },
  { id: 7, name: 'savanna', color: [0.230, 0.180, 0.070] },
  { id: 8, name: 'desert', color: [0.480, 0.320, 0.150] },
  { id: 9, name: 'rock', color: [0.150, 0.130, 0.115] },
  { id: 10, name: 'tundra', color: [0.190, 0.200, 0.160] },
  { id: 11, name: 'snow', color: [0.820, 0.850, 0.900] },
  { id: 12, name: 'ice', color: [0.520, 0.680, 0.800] },
  { id: 13, name: 'volcanic', color: [0.045, 0.040, 0.040] },
  { id: 14, name: 'lava', color: [0.100, 0.020, 0.005], emissive: [30, 7, 0.8] },
  { id: 15, name: 'crystal', color: [0.250, 0.300, 0.450], emissive: [0.6, 2.4, 4.0] },
  { id: 16, name: 'toxic', color: [0.220, 0.250, 0.060], emissive: [0.3, 1.2, 0.1] },
  { id: 17, name: 'fungal', color: [0.180, 0.060, 0.220], emissive: [1.4, 0.3, 2.0] },
  { id: 18, name: 'regolith', color: [0.200, 0.190, 0.175] },
  { id: 19, name: 'mesa', color: [0.340, 0.130, 0.065] },
  { id: 20, name: 'salt_flat', color: [0.650, 0.640, 0.600] },
  { id: 21, name: 'swamp', color: [0.050, 0.075, 0.035] },
];
export const BIOME = Object.fromEntries(BIOMES.map((b) => [b.name.toUpperCase(), b.id]));

// ------------------------------------------------------------------------------------------------------------------ noise
const G = new Float64Array([1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 1, 1, 0, -1, 1, 0, 0, -1, 1, 0, -1, -1]);
function hashi(ix, iy, iz, seed) {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iy, 0x165667b1) ^ Math.imul(iz, 0x9e3779b1) ^ seed;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) & 15) * 3;
}
function hashu(ix, iy, iz, seed) {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iy, 0x165667b1) ^ Math.imul(iz, 0x9e3779b1) ^ seed;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
const RFB = new Float64Array(1), RCF = new Float64Array(1), RRN = new Float64Array(1), RCR = new Float64Array(1); // return slots of the void hot helpers (WP-A perf patch)
export const ND = new Float64Array(4); // [value, dx, dy, dz] of the last noised() call
/** 3D gradient noise, value in ~[-1,1], with analytic derivative in ND[1..3]. */
function noised0(x, y, z, seed) {
  let ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const wx = x - ix, wy = y - iy, wz = z - iz;
  ix |= 0; iy |= 0; iz |= 0;
  const ux = wx * wx * wx * (wx * (wx * 6 - 15) + 10), uy = wy * wy * wy * (wy * (wy * 6 - 15) + 10), uz = wz * wz * wz * (wz * (wz * 6 - 15) + 10);
  const dux = 30 * wx * wx * (wx * (wx - 2) + 1), duy = 30 * wy * wy * (wy * (wy - 2) + 1), duz = 30 * wz * wz * (wz * (wz - 2) + 1);
  const a = hashi(ix, iy, iz, seed), b = hashi(ix + 1, iy, iz, seed), c = hashi(ix, iy + 1, iz, seed), d = hashi(ix + 1, iy + 1, iz, seed);
  const e = hashi(ix, iy, iz + 1, seed), f = hashi(ix + 1, iy, iz + 1, seed), g = hashi(ix, iy + 1, iz + 1, seed), h = hashi(ix + 1, iy + 1, iz + 1, seed);
  const wx1 = wx - 1, wy1 = wy - 1, wz1 = wz - 1;
  const va = G[a] * wx + G[a + 1] * wy + G[a + 2] * wz;
  const vb = G[b] * wx1 + G[b + 1] * wy + G[b + 2] * wz;
  const vc = G[c] * wx + G[c + 1] * wy1 + G[c + 2] * wz;
  const vd = G[d] * wx1 + G[d + 1] * wy1 + G[d + 2] * wz;
  const ve = G[e] * wx + G[e + 1] * wy + G[e + 2] * wz1;
  const vf = G[f] * wx1 + G[f + 1] * wy + G[f + 2] * wz1;
  const vg = G[g] * wx + G[g + 1] * wy1 + G[g + 2] * wz1;
  const vh = G[h] * wx1 + G[h + 1] * wy1 + G[h + 2] * wz1;
  const k1 = vb - va, k2 = vc - va, k3 = ve - va, k4 = va - vb - vc + vd, k5 = va - vc - ve + vg, k6 = va - vb - ve + vf, k7 = -va + vb + vc - vd + ve - vf - vg + vh;
  const uxy = ux * uy, uyz = uy * uz, uzx = uz * ux, uxyz = uxy * uz;
  ND[0] = va + ux * k1 + uy * k2 + uz * k3 + uxy * k4 + uyz * k5 + uzx * k6 + uxyz * k7;
  // gradient interpolation (same trilinear form applied to the corner gradients)
  let q0, q1, q2, q3, q4, q5, q6, q7;
  q0 = G[a]; q1 = G[b] - q0; q2 = G[c] - q0; q3 = G[e] - q0; q4 = q0 - G[b] - G[c] + G[d]; q5 = q0 - G[c] - G[e] + G[g]; q6 = q0 - G[b] - G[e] + G[f]; q7 = -q0 + G[b] + G[c] - G[d] + G[e] - G[f] - G[g] + G[h];
  ND[1] = q0 + ux * q1 + uy * q2 + uz * q3 + uxy * q4 + uyz * q5 + uzx * q6 + uxyz * q7 + dux * (k1 + uy * k4 + uz * k6 + uyz * k7);
  q0 = G[a + 1]; q1 = G[b + 1] - q0; q2 = G[c + 1] - q0; q3 = G[e + 1] - q0; q4 = q0 - G[b + 1] - G[c + 1] + G[d + 1]; q5 = q0 - G[c + 1] - G[e + 1] + G[g + 1]; q6 = q0 - G[b + 1] - G[e + 1] + G[f + 1]; q7 = -q0 + G[b + 1] + G[c + 1] - G[d + 1] + G[e + 1] - G[f + 1] - G[g + 1] + G[h + 1];
  ND[2] = q0 + ux * q1 + uy * q2 + uz * q3 + uxy * q4 + uyz * q5 + uzx * q6 + uxyz * q7 + duy * (k2 + ux * k4 + uz * k5 + uzx * k7);
  q0 = G[a + 2]; q1 = G[b + 2] - q0; q2 = G[c + 2] - q0; q3 = G[e + 2] - q0; q4 = q0 - G[b + 2] - G[c + 2] + G[d + 2]; q5 = q0 - G[c + 2] - G[e + 2] + G[g + 2]; q6 = q0 - G[b + 2] - G[e + 2] + G[f + 2]; q7 = -q0 + G[b + 2] + G[c + 2] - G[d + 2] + G[e + 2] - G[f + 2] - G[g + 2] + G[h + 2];
  ND[3] = q0 + ux * q1 + uy * q2 + uz * q3 + uxy * q4 + uyz * q5 + uzx * q6 + uxyz * q7 + duz * (k3 + uy * k5 + ux * k6 + uxy * k7);
  return;
}
/** original API: returns the value (ND[0..3] = value + analytic gradient of the LAST call). The hot internal paths use noised0() + ND[0] and never box a double. */
function noised(x, y, z, seed) { noised0(x, y, z, seed); return ND[0]; }
export { noised };

function fbm0(x, y, z, oct, seed) { // smooth fbm, ~[-1,1]
  let a = 0, b = 1, n = 0;
  for (let i = 0; i < oct; i++) {
    a += b * (noised0(x, y, z, seed + i * 977), ND[0]);
    n += b; b *= 0.5;
    const t = x; x = (x * 0.8 + y * 0.6 - z * 0.0) * 2.03 + 11.3; y = (-t * 0.6 + y * 0.8) * 2.03 - 7.1; z = z * 2.03 + 3.7;
  }
  { RFB[0] = a / n; return; }
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------------------------------------------------------------ type parameters
// land: baseline land fraction; mount: mountain amplitude (x A); ridge: ridged-vs-smooth blend for mountains; hills: plains relief; crater: crater density 0..1
// dune/canyon/terrace/spire/volc: feature strengths 0..1; temp0/hum0: climate shift for biome logic.
const TP = {
  terran: { land: 0.40, mount: 1.00, ridge: 0.80, hills: 0.35, crater: 0.00, dune: 0, canyon: 0.10, terrace: 0, spire: 0, volc: 0 },
  ocean: { land: 0.10, mount: 0.55, ridge: 0.70, hills: 0.25, crater: 0.00, dune: 0, canyon: 0.00, terrace: 0, spire: 0, volc: 0 },
  desert: { land: 0.62, mount: 0.75, ridge: 0.85, hills: 0.20, crater: 0.10, dune: 1.0, canyon: 0.80, terrace: 0.55, spire: 0, volc: 0 },
  ice: { land: 0.55, mount: 0.80, ridge: 0.90, hills: 0.16, crater: 0.12, dune: 0, canyon: 0.18, terrace: 0, spire: 0, volc: 0 },
  lava: { land: 0.52, mount: 0.85, ridge: 0.85, hills: 0.30, crater: 0.06, dune: 0, canyon: 0.00, terrace: 0, spire: 0, volc: 1.0 },
  jungle: { land: 0.48, mount: 0.90, ridge: 0.60, hills: 0.50, crater: 0.00, dune: 0, canyon: 0.20, terrace: 0.25, spire: 0, volc: 0 },
  crystal: { land: 0.50, mount: 1.00, ridge: 0.95, hills: 0.22, crater: 0.00, dune: 0, canyon: 0.00, terrace: 0.35, spire: 1.0, volc: 0 },
  toxic: { land: 0.42, mount: 0.55, ridge: 0.55, hills: 0.28, crater: 0.04, dune: 0, canyon: 0.00, terrace: 0, spire: 0, volc: 0.18 },
  barren: { land: 0.52, mount: 0.45, ridge: 0.80, hills: 0.22, crater: 1.00, dune: 0, canyon: 0.10, terrace: 0, spire: 0, volc: 0 },
};

function zq(f) { return 4.91 * (Math.pow(f, 0.14) - Math.pow(1 - f, 0.14)); } // ~ inverse normal CDF

// crater field: nearest-8-cells, jittered centres, bowl + rim profile. Returns metres (negative = pit).
function craters0(x, y, z, R, seed, lamMin, density, sMax) {
  let h = 0;
  let s = sMax; // cell size in metres at the largest scale
  for (let k = 0; k < 9; k++, s /= 2.6) {
    if (s * 0.5 < lamMin) break;
    const f = R / s;
    const px = x * f - 0.5, py = y * f - 0.5, pz = z * f - 0.5;
    const ix0 = Math.floor(px) | 0, iy0 = Math.floor(py) | 0, iz0 = Math.floor(pz) | 0;
    for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const cx = ix0 + dx, cy = iy0 + dy, cz = iz0 + dz;
      const hs = hashu(cx, cy, cz, seed + k * 131);
      if ((hs & 255) / 255 > density) continue;
      const jx = ((hs >>> 8) & 255) / 255 - 0.5, jy = ((hs >>> 16) & 255) / 255 - 0.5, jz = ((hs >>> 24) & 255) / 255 - 0.5;
      const hs2 = hashu(cz, cx, cy, seed + 77 + k * 31);
      const rr = 0.18 + 0.22 * ((hs2 & 255) / 255); // radius in cells
      const age = ((hs2 >>> 8) & 255) / 255;
      const ddx = px - (cx + 0.5 + jx * 0.4), ddy = py - (cy + 0.5 + jy * 0.4), ddz = pz - (cz + 0.5 + jz * 0.4);
      const d2 = ddx * ddx + ddy * ddy + ddz * ddz;
      const r = Math.sqrt(d2) / rr; // 0 centre .. 1 rim
      if (r > 1.6) continue;
      const radM = rr * s;
      const Dm = radM * 2; // diameter in metres; simple craters d/D~0.2, complex craters follow d ~ 1.04 km * D_km^0.301
      const depth = (Dm < 15000 ? 0.2 * Dm : 1040 * Math.pow(Dm / 1000, 0.301)) * (0.5 - 0.2 * age) * 2 * 0.5; // fresh craters are deeper
      let prof;
      if (r < 1) prof = -depth * (1 - r * r) * (1 - 0.35 * Math.exp(-r * r * 30)) + depth * 0.5 * Math.exp(-r * r * 30) * 0.0;
      else prof = 0;
      const rim = depth * 0.32 * Math.exp(-((r - 1.02) * (r - 1.02)) * 22) * (1 - 0.5 * age);
      const ejecta = depth * 0.06 * Math.exp(-(r - 1.0) * 1.8) * (r > 1 ? 1 : 0) * (1 - sstep(1.15, 1.6, r)); // fades to 0 at the r=1.6 cut-off (no ring)
      h += prof * (1 - 0.35 * age) + rim + ejecta;
    }
  }
  { RCR[0] = h; return; }
}

// branching network of thin lines (zero crossings of noise octaves), band-limited to lamMin so it is alias-free at every LOD. ~[0,1]; lines near 1.
function ridgeNet0(x, y, z, R, lamMin, seed, s0, o0, o1, o2, sharp) {
  let f = R / s0, px = x * f + o0, py = y * f + o1, pz = z * f + o2;
  let a = 0, w = 1, tot = 0, lam = s0;
  for (let i = 0; i < 11; i++) {
    if (lam < lamMin) break;
    const n = (noised0(px, py, pz, seed + i * 53), ND[0]);
    let r = 1 - Math.abs(n); r = sharp > 2 ? r * r * r : r * r;
    a += w * r; tot += w; w *= 0.66; lam *= 0.5;
    const t = px; px = (px * 0.8 + py * 0.6) * 2 + 7.1; py = (-t * 0.6 + py * 0.8) * 2 - 3.3; pz = pz * 2 + 1.9;
  }
  { RRN[0] = a / tot; return; }
}

/** Create the terrain/biome field for a PlanetDesc. */
export function createTerrainFn(desc) {
  const seed = (desc.seed >>> 0) || 1;
  const R = desc.radius || 1e6;
  const type = desc.type || 'terran';
  const tp = TP[type] || TP.terran;
  const ter = desc.terrain || {};
  const clim = desc.climate || {};
  const A = ter.amplitude || 8000;
  const rough = ter.roughness != null ? ter.roughness : 0.5;
  const cont = ter.continents != null ? ter.continents : 0.5;
  const seaLevel = ter.seaLevel === undefined ? null : ter.seaLevel;
  const sea0 = seaLevel == null ? 0 : seaLevel;
  const volc = clim.volcanism != null ? clim.volcanism : 0.2;
  const T0 = clim.temp != null ? clim.temp : 0.5, H0 = clim.humidity != null ? clim.humidity : 0.5, ICE = clim.ice != null ? clim.ice : 0.1, LIFE = clim.life != null ? clim.life : 0.3;

  // per-planet decorrelated noise seeds & offsets
  const sd = (k) => (Math.imul(seed ^ (k * 0x9e3779b1), 0x85ebca6b) ^ k * 1013) | 0;
  const S_CONT = sd(1), S_WARP = sd(2), S_RANGE = sd(3), S_MNT = sd(4), S_CLIM = sd(5), S_HUM = sd(6), S_AUX = sd(7), S_FEAT = sd(8), S_CRAT = sd(9), S_VOLC = sd(10);
  const off = (k) => [(((seed >>> 0) * (k + 1.7)) % 97.13) + 0.31, (((seed >>> 3) * (k + 2.3)) % 83.7) + 0.57, (((seed >>> 5) * (k + 3.1)) % 71.9) + 0.83];
  const oC = off(1), oW = off(2), oR = off(3), oM = off(4), oT = off(5), oH = off(6), oX = off(7), oF = off(8), oV = off(10);

  const landFrac = clamp(tp.land + (cont - 0.5) * 0.45, 0.04, 0.92);
  let bias = 0; // set by calibrate() below so that exactly landFrac of the sphere (area-weighted) is above sea level
  const sM = R * 0.15; // first mountain octave lattice size (m)
  const mountA = A * tp.mount * 0.60;
  const hillA = A * tp.hills * (0.05 + 0.07 * rough);
  const maxHeight = sea0 + A * 1.15;
  const minHeight = sea0 - A * 0.32;
  const Rbase = R;

  const CF = 1.25;
  function contField0(x, y, z) {
    const wf = 1.1;
    const wx = (noised0(x * wf + oW[0], y * wf + oW[1], z * wf + oW[2], S_WARP), ND[0]);
    const wy = (noised0(x * wf + oW[1] + 5.2, y * wf + oW[2] + 1.3, z * wf + oW[0] + 9.1, S_WARP + 1), ND[0]);
    const wz = (noised0(x * wf + oW[2] + 2.7, y * wf + oW[0] + 8.1, z * wf + oW[1] + 3.3, S_WARP + 2), ND[0]);
    { RCF[0] = (fbm0((x + wx * 0.30) * CF + oC[0], (y + wy * 0.30) * CF + oC[1], (z + wz * 0.30) * CF + oC[2], 6, S_CONT), RFB[0]) * 2.4; return; }
  }
  (function calibrate() {
    const N = 1400, v = new Float64Array(N);
    for (let i = 0; i < N; i++) { const y = 1 - 2 * ((i + 0.5) / N), r = Math.sqrt(1 - y * y), th = i * 2.399963229728653; v[i] = (contField0(Math.cos(th) * r, y, Math.sin(th) * r), RCF[0]); }
    v.sort();
    bias = -v[Math.min(N - 1, Math.max(0, Math.floor((1 - landFrac) * N)))];
  })();
  const tmp = { h: 0, temp: 0, hum: 0, aux: 0, land: 0 };

  /** Fill out {h,temp,hum,aux}. (x,y,z) unit direction. lamMin: smallest wavelength (m) evaluated. */
  function sample(x, y, z, lamMin, out) {
    // ---- continents -------------------------------------------------------------------------------------------------
    const cv = (contField0(x, y, z), RCF[0]);
    const land = cv + bias;
    // base elevation (units of A): smooth coast, gently rising continental interior, deep basins
    let base = land > 0 ? 0.085 * (1 - Math.exp(-land * 3.2)) : -0.27 * (1 - Math.exp(land * 2.4));

    // ---- mountain ranges mask --------------------------------------------------------------------------------------
    const rg = (fbm0(x * 2.1 + oR[0], y * 2.1 + oR[1], z * 2.1 + oR[2], 3, S_RANGE), RFB[0]);
    let mm = sstep(-0.42, 0.26, rg * 1.6 + 0.35 * sstep(0, 0.5, land));
    mm *= sstep(-0.02, 0.12, land + 0.05); // mountains only on land (and shelf)
    if (type === 'barren') mm *= 0.6;
    // ---- main cascade: hill country everywhere + ridged mountain ranges, slope-damped ("eroded") --------------------------
    // explicit amplitude spectrum (metres per octave): plains/hills a(lam) ~ Ah*(lam/20km)^0.95 (capped), mountains a(lam) ~ Am*(lam/sM)^0.88
    const rb = clamp(mm * tp.ridge + 0.15, 0, 1);
    const Ah = 380 * (tp.hills / 0.35) * (0.6 + 0.8 * rough), Am = A * 0.62 * tp.mount;
    const hcap = (0.085 * A * tp.hills) / 0.35 + 80;
    let aM = Am, aH = Ah * Math.pow(sM / 20000, 0.95);
    let f = R / sM;
    let px = x * f + oM[0], py = y * f + oM[1], pz = z * f + oM[2];
    let acc = 0, dxs = 0, dys = 0, dzs = 0, lam = sM;
    const mean = 0.5 + 0.16 * rb;
    for (let i = 0; i < 30; i++) {
      if (lam < lamMin) break;
      const n = (noised0(px, py, pz, S_MNT + i * 131), ND[0]);
      dxs += ND[1]; dys += ND[2]; dzs += ND[3];
      const r1 = 1 - Math.abs(n); const ridge = r1 * r1;
      const sm = n * 0.5 + 0.5;
      const v = sm + (ridge - sm) * rb;
      const damp = 1 / (1 + 0.10 * (dxs * dxs + dys * dys + dzs * dzs) * (0.4 + 0.6 * (i < 6 ? 1 : 0.5)));
      const aHc = aH < hcap ? aH : hcap;
      acc += (aHc + (aM - aHc) * mm) * (v - mean) * 2.2 * damp;
      aM *= 0.543; aH *= 0.518; lam *= 0.5;
      const t = px; px = (px * 0.8 + py * 0.6) * 2.0 + 13.7; py = (-t * 0.6 + py * 0.8) * 2.0 - 8.3; pz = pz * 2.0 + 5.9;
    }
    let h = base * A + acc;
    // ---- type features --------------------------------------------------------------------------------------------------
    let aux = 0;
    if (tp.crater > 0 && lam > 0) {
      const cd = tp.crater * (1 - 0.6 * sstep(0.2, 0.8, mm));
      h += (craters0(x, y, z, R, S_CRAT, Math.max(lamMin, 8), cd * (type === 'barren' ? 0.65 : 0.35), type === 'barren' ? R * 0.30 : R * 0.045), RCR[0]);
    }
    if (tp.canyon > 0) {
      // canyon / rille networks: zero-crossings of a low-frequency noise carve steep-walled trenches in elevated land
      const cn = (noised0(x * 6.5 + oF[0], y * 6.5 + oF[1], z * 6.5 + oF[2], S_FEAT), ND[0]);
      const wob = (noised0(x * 31 + oF[1], y * 31 + oF[2], z * 31 + oF[0], S_FEAT + 3), ND[0]) * 0.04;
      const w = Math.abs(cn + wob);
      const wid = 0.05 + 0.06 * tp.canyon;
      const cm = (1 - sstep(0.0, wid, w)) * sstep(0.02, 0.15, land) * tp.canyon;
      h -= cm * A * 0.22 * (0.6 + 0.4 * sstep(0, 0.4, mm + 0.3));
      aux = Math.max(aux, cm);
    }
    if (tp.terrace > 0) {
      const st = A * 0.035; // terrace step
      const q = (h + 1e5) / st; const fl = Math.floor(q); const fr = q - fl;
      const sh = fl + sstep(0.62 - 0.35 * tp.terrace, 0.62 + 0.0, fr);
      h = mix(h, sh * st - 1e5, tp.terrace * sstep(0.0, 0.15, land));
    }
    if (tp.dune > 0) {
      const lamD = 150; if (lamD * 0.5 >= lamMin) {
        const df = R / 260;
        const dn = (noised0(x * df + oX[0], y * df + oX[1], z * df + oX[2], S_FEAT + 9), ND[0]);
        const dn2 = (noised0(x * df * 0.37 + oX[1], y * df * 0.37 + oX[2], z * df * 0.37 + oX[0], S_FEAT + 11), ND[0]);
        const sandy = sstep(0.55, 0.0, mm) * sstep(-0.1, 0.2, land + 0.1);
        const crest = 1 - Math.abs(Math.sin((dn * 2.2 + dn2 * 1.5) * 3.1416));
        h += tp.dune * sandy * 28 * (crest * crest) * (0.6 + 0.4 * (dn2 * 0.5 + 0.5));
      }
    }
    if (tp.spire > 0) {
      // crystal spires: pointed Voronoi-ish cones in elevated clusters
      const sf = R / 5200; if (5200 * 0.5 >= lamMin * 0.25) {
        const px2 = x * sf + oX[0], py2 = y * sf + oX[1], pz2 = z * sf + oX[2];
        const ix = Math.floor(px2) | 0, iy = Math.floor(py2) | 0, iz = Math.floor(pz2) | 0;
        let d1 = 9, hv = 0;
        for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const hs = hashu(ix + dx, iy + dy, iz + dz, S_FEAT + 21);
          const cx = ix + dx + ((hs & 255) / 255), cy = iy + dy + (((hs >>> 8) & 255) / 255), cz = iz + dz + (((hs >>> 16) & 255) / 255);
          const ax2 = Math.abs(px2 - cx), ay2 = Math.abs(py2 - cy), az2 = Math.abs(pz2 - cz);
          const d = Math.max(ax2, ay2, az2) * 0.6 + (ax2 + ay2 + az2) * 0.28; // L-inf/L1 blend: angular, prismatic spires instead of round cones
          if (d < d1) { d1 = d; hv = ((hs >>> 24) & 255) / 255; }
        }
        const cone = Math.max(0, 1 - d1 * 1.9);
        const cl = sstep(0.1, 0.55, mm + 0.25 * sstep(0, 0.6, land)) * sstep(0.0, 0.1, land);
        h += tp.spire * cl * cone * cone * A * (0.10 + 0.30 * hv);
        aux = Math.max(aux, cl * cone);
      }
    }
    if (tp.volc > 0) {
      // volcanic cones with calderas on lava planets (and a few on toxic/others)
      const vf = 3.4;
      const px2 = x * vf + oV[0], py2 = y * vf + oV[1], pz2 = z * vf + oV[2];
      const ix = Math.floor(px2) | 0, iy = Math.floor(py2) | 0, iz = Math.floor(pz2) | 0;
      let best = 0, calderaMask = 0;
      for (let dz = 0; dz <= 1; dz++) for (let dy = 0; dy <= 1; dy++) for (let dx = 0; dx <= 1; dx++) {
        const hs = hashu(ix + dx, iy + dy, iz + dz, S_VOLC);
        if ((hs & 255) / 255 > 0.55 * tp.volc + 0.1) continue;
        const cx = ix + dx + ((hs >>> 8) & 255) / 255 * 0.7 - 0.2, cy = iy + dy + ((hs >>> 16) & 255) / 255 * 0.7 - 0.2, cz = iz + dz + ((hs >>> 24) & 255) / 255 * 0.7 - 0.2;
        const d = Math.hypot(px2 - cx, py2 - cy, pz2 - cz) / (0.30 + 0.12 * ((hs >>> 3) & 7) / 7);
        if (d < 1) {
          const cone = 1 - d; // 0 at foot, 1 at centre
          const prof = Math.pow(cone, 1.3);
          const calde = sstep(0.82, 0.93, cone);
          const heightV = prof * (1 - 0.55 * calde);
          if (heightV > best) { best = heightV; calderaMask = calde; }
        }
      }
      h += best * A * 0.55 * tp.volc * sstep(-0.1, 0.1, land + 0.1);
      aux = Math.max(aux, calderaMask);
    }
    h += sea0;

    // ---- climate ----------------------------------------------------------------------------------------------------------
    const lat = Math.abs(y);
    const eq = 1 - Math.pow(lat, 1.55);
    const hs = h - sea0;
    const tBase = T0 + (eq - 0.55) * 0.72 * (1 - 0.35 * ICE) + (fbm0(x * 2.6 + oT[0], y * 2.6 + oT[1], z * 2.6 + oT[2], 3, S_CLIM), RFB[0]) * 0.16;
    let temp = tBase - clamp(hs / (A * 1.0), -0.2, 1.4) * 1.25 * (type === 'desert' ? 0.8 : 1);
    temp = clamp(temp, 0, 1);
    // polar / frozen-sea ice: the ocean pass cannot draw ice, so cold sea gets a flat shelf a few metres above sea level (terrain-drawn polar caps)
    if (seaLevel != null && type !== 'lava' && h < sea0 + 3) {
      const ice = type === 'ice' ? 1 - sstep(0.26, 0.44, tBase) : 1 - sstep(0.07, 0.19, tBase); // ice worlds freeze most of their sea
      if (ice > 0.02) {
        const shelf = sea0 + 2.0 + 2.5 * (fbm0(x * 40 + oT[1], y * 40 + oT[2], z * 40 + oT[0], 2, S_AUX), RFB[0]);
        const k = ice * ice * (3 - 2 * ice);
        h += (shelf - h) * k; temp = temp + (Math.min(temp, 0.1) - temp) * k;
      }
    }
    let hum = H0 * 1.0 + 0.15 + (fbm0(x * 3.1 + oH[0], y * 3.1 + oH[1], z * 3.1 + oH[2], 4, S_HUM), RFB[0]) * 0.55 - 0.26 * sstep(0.35, 1.3, land) + 0.14 * (1 - sstep(0, 0.14, land)) - clamp(hs / (A * 1.2), 0, 1) * 0.12;
    hum += 0.10 * Math.sin(lat * 6.2) - 0.24 * Math.exp(-((lat - 0.46) * (lat - 0.46)) / 0.02); // banded circulation + dry subtropical (Hadley) belts near +-27 deg
    hum = clamp(hum, 0, 1);
    // aux: generic accent mask (lava heat / crystal veins / toxic pools) - low-frequency noise so shaders can threshold it
    // type accent field (0..1), band-limited like the height: lava fissures / crystal veins / ice cracks / toxic pools / bio patches / salt flats
    let ax;
    if (type === 'lava') { ax = (ridgeNet0(x, y, z, R, lamMin, S_AUX, R * 0.12, oX[0], oX[1], oX[2], 3), RRN[0]); ax = Math.max(ax * 1.35 - 0.12, aux * 0.98); }
    else if (type === 'crystal') { ax = (ridgeNet0(x, y, z, R, lamMin, S_AUX, R * 0.07, oX[1], oX[2], oX[0], 3), RRN[0]); ax = Math.max(ax * 1.35 - 0.1, aux * 0.9); }
    else if (type === 'ice') ax = (ridgeNet0(x, y, z, R, lamMin, S_AUX, R * 0.08, oX[2], oX[0], oX[1], 3), RRN[0]) * 1.3 - 0.08;
    else { const b1 = (fbm0(x * 4.2 + oX[2], y * 4.2 + oX[0], z * 4.2 + oX[1], 4, S_AUX), RFB[0]); ax = clamp(b1 * 0.9 + 0.5, 0, 1); ax = Math.max(ax, aux); }
    out.aux = clamp(ax, 0, 1);
    out.land = land; out.rg = mm;
    out.h = h; out.temp = temp; out.hum = hum;
    return out;
  }

  const sOut = { h: 0, temp: 0, hum: 0, aux: 0 };
  function height(x, y, z) { return sample(x, y, z, 0.6, sOut).h; } // 0.6 m = finest chunk band limit, so heightAt() == the displayed ground at max LOD

  // --------------------------------------------------------------------------------------------------------------- biome logic (CPU mirror of the terrain shader's palette thresholds)
  function pickBiome(temp, hum, hs, slope, aux, depth) {
    const t = type;
    if (seaLevel != null && hs < 0) {
      if (t === 'lava') return BIOME.LAVA;
      return hs < -A * 0.06 ? BIOME.DEEP_OCEAN : BIOME.SHALLOWS;
    }
    if (t === 'lava') {
      if (slope > 0.55) return BIOME.VOLCANIC;
      if (aux > 0.82 && hs > A * 0.2) return BIOME.LAVA;
      return hum > 0.55 && temp < 0.45 ? BIOME.ROCK : BIOME.VOLCANIC;
    }
    if (t === 'crystal') return aux > 0.7 || slope > 0.45 ? BIOME.CRYSTAL : (temp < 0.3 ? BIOME.SNOW : (hum > 0.5 ? BIOME.FUNGAL : BIOME.ROCK));
    if (t === 'barren') return slope > 0.5 ? BIOME.ROCK : BIOME.REGOLITH;
    if (t === 'toxic') return slope > 0.6 ? BIOME.ROCK : (hum > 0.45 ? (hs < A * 0.01 ? BIOME.SWAMP : BIOME.TOXIC) : BIOME.TOXIC);
    if (t === 'ice') return slope > 0.65 ? BIOME.ROCK : (hs > A * 0.5 ? BIOME.SNOW : BIOME.ICE);
    if (t === 'desert') {
      if (slope > 0.7) return BIOME.MESA;
      if (aux > 0.85) return BIOME.SALT_FLAT;
      return hs > A * 0.45 ? BIOME.ROCK : (hum > 0.5 ? BIOME.SAVANNA : BIOME.DESERT);
    }
    // terran / jungle / ocean
    if (hs < 12 && seaLevel != null) return BIOME.BEACH;
    if (slope > 0.62) return BIOME.ROCK;
    if (temp < 0.20 || hs > A * 0.78) return BIOME.SNOW;
    if (temp < 0.30) return hum > 0.4 ? BIOME.TAIGA : BIOME.TUNDRA;
    if (t === 'jungle' && temp > 0.45 && hum > 0.40) return BIOME.JUNGLE;
    if (temp > 0.72 && hum < 0.30) return BIOME.DESERT;
    if (temp > 0.60 && hum < 0.48) return BIOME.SAVANNA;
    if (temp > 0.65 && hum > 0.60) return BIOME.JUNGLE;
    if (hum > 0.50) return BIOME.FOREST;
    return BIOME.GRASSLAND;
  }

  const bOut = { h: 0, temp: 0, hum: 0, aux: 0 };
  /** Biome at a unit direction. h optional (metres above radius). slope = 0 (flat) .. 1 (vertical), measured over ~6 m. */
  function biome(x, y, z, h) {
    const s = sample(x, y, z, 1.0, bOut);
    const hh = h == null ? s.h : h;
    // slope via finite differences over a few metres on the sphere
    const e = 6 / R;
    let ax = 0, ay = 1, az = 0; if (Math.abs(y) > 0.9) { ax = 1; ay = 0; }
    // tangent 1 = normalize(cross(dir, a)), tangent 2 = cross(dir, t1)
    let t1x = y * az - z * ay, t1y = z * ax - x * az, t1z = x * ay - y * ax; const l1 = Math.hypot(t1x, t1y, t1z); t1x /= l1; t1y /= l1; t1z /= l1;
    const t2x = y * t1z - z * t1y, t2y = z * t1x - x * t1z, t2z = x * t1y - y * t1x;
    const temp = bOut.temp, hum = bOut.hum, aux = bOut.aux;
    const hx1 = height(x + t1x * e, y + t1y * e, z + t1z * e), hz1 = height(x + t2x * e, y + t2y * e, z + t2z * e);
    const g1 = (hx1 - hh) / 6, g2 = (hz1 - hh) / 6;
    const slope = 1 - 1 / Math.sqrt(1 + g1 * g1 + g2 * g2);
    const id = pickBiome(temp, hum, hh - sea0, slope * 1.6, aux);
    return { id, temp, hum, slope, aux, h: hh }; // h = height above radius (m): saves callers a second terrain sample
  }

  return { desc, type, radius: R, amplitude: A, seaLevel, minHeight, maxHeight, BIOMES, sample, height, biome, landFrac, params: tp };
}

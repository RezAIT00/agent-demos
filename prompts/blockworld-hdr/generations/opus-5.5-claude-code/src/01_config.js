// ============================================================================
//  BLOCKWORLD HDR — a photoreal sunrise over a valley made of 1 m cubes.
//  Everything (world, textures, sky, light) is generated in code. Deterministic:
//  window.renderAt(t) poses the whole world for time t and renders one frame.
// ============================================================================

// ---------------------------------------------------------------- config ----
const QS = new URLSearchParams(location.search);
const CAPTURE = QS.has('capture');
const SS = parseFloat(QS.get('ss') || (CAPTURE ? '2' : '1'));          // supersampling
const MSAA = parseInt(QS.get('msaa') || (CAPTURE ? '4' : '0'), 10);
const OUT_W = 1920, OUT_H = 1080;
const RW = Math.round(OUT_W * SS), RH = Math.round(OUT_H * SS);
const DURATION = 14.0;
const TEX_SIZE = parseInt(QS.get('tex') || '1024', 10);

// voxel grid (core world): x in [OX, OX+WX), y in [0, WY), z in [OZ, OZ+WZ)
const WX = 320, WY = 144, WZ = 416, OX = -160, OZ = -304;
// extended heightfield (distant blocks): x in [EX0,EX1), z in [EZ0,EZ1)
const EX0 = -400, EX1 = 400, EZ0 = -640, EZ1 = 112;
const EW = EX1 - EX0, ED = EZ1 - EZ0;
const WATER_TOP = 39;                    // highest river water cell (surface 39.88)

// low golden sun, just above the far hills, up the valley
const SUN_AZ = 18 * Math.PI / 180, SUN_EL = 7.5 * Math.PI / 180;
const SUN = new THREE.Vector3(Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), -Math.cos(SUN_AZ) * Math.cos(SUN_EL)).normalize();

// ----------------------------------------------------------------- blocks ---
const B = {
  AIR: 0, STONE: 1, DIRT: 2, GRASS: 3, SAND: 4, GRAVEL: 5, SNOW: 6, LOG: 7, LEAVES: 8, PINE: 9,
  PLANKS: 10, COBBLE: 11, GLASS: 12, ROOF: 13, FARM: 14, ORE_B: 15, ORE_R: 16, ORE_G: 17, LAVA: 18,
  WATER: 19, FALLS: 20, BASALT: 21, MOSSY: 22, LANTERN: 23, TIMBER: 24, PATH: 25, DOOR: 26, PINELOG: 27,
};
// texture layers
const LY = {
  STONE: 0, STONE2: 1, DIRT: 2, GRASS_TOP: 3, GRASS_SIDE: 4, BARK: 5, LOG_TOP: 6, LEAVES: 7, PINE: 8,
  PLANKS: 9, COBBLE: 10, GRAVEL: 11, SAND: 12, SNOW: 13, ORE_B: 14, ORE_R: 15, ORE_G: 16, LAVA: 17,
  BASALT: 18, MOSSY: 19, FARM: 20, ROOF: 21, TIMBER: 22, PATH: 23, GLASS: 24, LANTERN: 25, DOOR: 26,
  PINEBARK: 27, SNOW_SIDE: 28,
};
const NLAYERS = 29;
const LAYER_DEFINES = Object.entries(LY).map(([k, v]) => `#define L_${k} ${v}`).join('\n') + '\n' +
  Object.entries(B).map(([k, v]) => `#define B_${k} ${v}`).join('\n') + '\n';

// ------------------------------------------------------------- utilities ----
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash3i(x, y, z, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177) ^ Math.imul(s | 0, 1013904223);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
function smoothstep(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);

function makePerm(seed) {
  const rnd = mulberry32(seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const t = p[i]; p[i] = p[j]; p[j] = t; }
  const perm = new Uint16Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  return { perm, rnd };
}
function makeNoise2(seed) {
  const { perm, rnd } = makePerm(seed);
  const gx = new Float32Array(256), gy = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const a = rnd() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  return function (x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = fade(xf), v = fade(yf);
    const X = xi & 255, Y = yi & 255;
    const h00 = perm[X + perm[Y]], h10 = perm[X + 1 + perm[Y]], h01 = perm[X + perm[Y + 1]], h11 = perm[X + 1 + perm[Y + 1]];
    const n00 = gx[h00] * xf + gy[h00] * yf;
    const n10 = gx[h10] * (xf - 1) + gy[h10] * yf;
    const n01 = gx[h01] * xf + gy[h01] * (yf - 1);
    const n11 = gx[h11] * (xf - 1) + gy[h11] * (yf - 1);
    const a = n00 + (n10 - n00) * u, b = n01 + (n11 - n01) * u;
    return (a + (b - a) * v) * 1.41;
  };
}
function makeNoise3(seed) {
  const { perm } = makePerm(seed);
  const G = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
  const gx = new Float32Array(512), gy = new Float32Array(512), gz = new Float32Array(512);
  for (let i = 0; i < 512; i++) { const g = G[perm[i] % 12]; gx[i] = g[0]; gy[i] = g[1]; gz[i] = g[2]; }
  return function (x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X; y -= Y; z -= Z;
    const xi = X & 255, yi = Y & 255, zi = Z & 255;
    const u = fade(x), v = fade(y), w = fade(z);
    const A = perm[xi] + yi, AA = perm[A] + zi, AB = perm[A + 1] + zi;
    const Bq = perm[xi + 1] + yi, BA = perm[Bq] + zi, BB = perm[Bq + 1] + zi;
    let h;
    h = perm[AA];     const g000 = gx[h] * x + gy[h] * y + gz[h] * z;
    h = perm[BA];     const g100 = gx[h] * (x - 1) + gy[h] * y + gz[h] * z;
    h = perm[AB];     const g010 = gx[h] * x + gy[h] * (y - 1) + gz[h] * z;
    h = perm[BB];     const g110 = gx[h] * (x - 1) + gy[h] * (y - 1) + gz[h] * z;
    h = perm[AA + 1]; const g001 = gx[h] * x + gy[h] * y + gz[h] * (z - 1);
    h = perm[BA + 1]; const g101 = gx[h] * (x - 1) + gy[h] * y + gz[h] * (z - 1);
    h = perm[AB + 1]; const g011 = gx[h] * x + gy[h] * (y - 1) + gz[h] * (z - 1);
    h = perm[BB + 1]; const g111 = gx[h] * (x - 1) + gy[h] * (y - 1) + gz[h] * (z - 1);
    const x00 = g000 + (g100 - g000) * u, x10 = g010 + (g110 - g010) * u;
    const x01 = g001 + (g101 - g001) * u, x11 = g011 + (g111 - g011) * u;
    const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
    return y0 + (y1 - y0) * w;
  };
}
const n2a = makeNoise2(11), n2b = makeNoise2(23), n2c = makeNoise2(37), n2d = makeNoise2(41), n2e = makeNoise2(59);
const n3a = makeNoise3(53), n3b = makeNoise3(67), n3c = makeNoise3(79), n3d = makeNoise3(97);
function fbm2(n, x, y, oct) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * n(x * f + i * 17.3, y * f - i * 9.1); f *= 2.03; a *= 0.5; } return s; }
function ridged2(n, x, y, oct) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { const r = 1 - Math.abs(n(x * f, y * f)); s += a * r * r; f *= 2.1; a *= 0.5; } return s; }

const loadBar = (() => {
  if (CAPTURE) return () => {};
  const d = document.createElement('div'); d.id = 'ld'; d.innerHTML = '<i></i>'; document.body.appendChild(d);
  return (f) => { d.firstChild.style.width = (f * 100).toFixed(0) + '%'; if (f >= 1) d.remove(); };
})();
const tick = () => new Promise(r => setTimeout(r, 0));
const T0 = performance.now();
const logT = (msg) => console.log(`[${((performance.now() - T0) / 1000).toFixed(2)}s] ${msg}`);

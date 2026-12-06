import { sat, clamp, smooth, lerp, noise2, fbm, ridged, worley, Line, boxSD, curveFn, ellSD } from '../lib/math.js';
import { paint, flatten, carveRiver, halfWidth } from './common.js';

export const I = { moss: 0, grass: 1, sand: 2, basalt: 3, snow: 4, lava: 5, gravel: 6, soil: 7 };

export const SEA = 2.0;
// sea lies where z > coast(x), for x beyond the coastal start
export const coast = curveFn([[1120, 640], [1190, 484], [1262, 420], [1350, 326], [1452, 222], [1548, 168], [1660, 126], [1760, 124], [1880, 156], [2000, 236], [2120, 292], [2220, 310]]);
export const escarp = (z) => 1182 + noise2(z * 0.0105, 7.7) * 28 + noise2(z * 0.04, 2.1) * 7;
export const FALL = { z: -62, topY: 72, poolY: 8.2 };
export const GEYSER = { x: 1084, z: 36, y: 73 };
export const CHURCH = { x: 1392, z: -196 };
export const TURF_FARM = { x: 1344, z: -270 };
export const FARM2 = { x: 1448, z: -140 };
export const HARBOUR = { x: 1262, z: 404 };
export const STACKS = [
  { x: 1566, z: 318, r: 17, h: 58 }, { x: 1590, z: 348, r: 22, h: 71 }, { x: 1556, z: 376, r: 13, h: 40 },
];
export const PUFFIN_CLIFF = { x: 1822, z: 168, r: 62, h: 44 };
export const ICECAP = { x: 1905, z: -505, r: 390, h: 196 };
export const LAGOON = { x: 1590, z: 76, rx: 52, rz: 44, level: 2.6 };
export const glacier = new Line([
  [1920, -490, 168, 150], [1838, -390, 122, 138], [1742, -262, 74, 126], [1668, -150, 40, 120], [1616, -56, 20, 118], [1588, 22, 9, 108], [1586, 52, 5, 90],
], { step: 6, reach: 160 });

export const fallRiver = new Line([
  [610, -128, 79, 7], [668, -166, 78, 9], [722, -128, 77, 8], [790, -104, 76, 11], [846, -150, 75, 8], [902, -164, 74.2, 12], [952, -126, 73.6, 9], [1010, -128, 73, 13], [1052, -92, 72.6, 9], [1108, -88, 72.3, 12], [1142, -58, 72.1, 10], [1171, -62, 72, 15],
], { step: 4, reach: 90 });
export const lowRiver = new Line([
  [1206, -62, 8.2, 16], [1229, -44, 8.18, 13], [1246, -30, 7.2, 14], [1292, 26, 6.2, 14], [1338, 106, 5.0, 15], [1368, 192, 3.9, 17], [1386, 258, 2.8, 19], [1396, 310, 2.0, 26],
], { step: 4, reach: 90 });
export const ringRoad = new Line([
  [1236, -470], [1294, -390], [1304, -288], [1300, -190], [1320, -96], [1306, -20], [1270, 60], [1256, 160], [1238, 262], [1206, 350], [1180, 396],
], { step: 5, reach: 30 });
export const geyserPath = new Line([
  [1262, -96], [1232, -132], [1196, -128], [1160, -108], [1130, -40], [1108, 4], [1096, 22],
], { step: 3, reach: 24 });
export const farmTracks = [
  new Line([[1304, -230], [1350, -244], [1392, -216], [1404, -196]], { step: 4, reach: 20 }),
  new Line([[1316, -110], [1382, -124], [1440, -140]], { step: 4, reach: 20 }),
  new Line([[1228, 262], [1250, 330], [1262, 392]], { step: 4, reach: 20 }),
  new Line([[1232, -130], [1218, -112], [1214, -96]], { step: 3, reach: 18 }),
];

export const isSea = (x, z) => x > 1150 && z > coast(x);

// distance from the middle of the puffin headland, with its ragged outline
export const headland = (x, z) => Math.hypot(x - PUFFIN_CLIFF.x, (z - PUFFIN_CLIFF.z) * 0.9) * (1 + 0.2 * noise2(x * 0.03, z * 0.03));

export function lavaField(x, z) {
  const w = worley(x * 0.14 + noise2(x * 0.05, z * 0.05), z * 0.14);
  const crack = w[1] - w[0];
  const w2 = worley(x * 0.045, z * 0.045);
  return (1 - w2[0]) * 2.6 + Math.min(crack, 0.35) * 2.1 - 0.9 + noise2(x * 0.5, z * 0.5) * 0.12;
}

export function icelandTerrain(x, z, o) {
  const m = o.m;
  m.fill(0); m[I.grass] = 1;
  o.g = 0.7;
  const ex = escarp(z);
  const high = smooth(ex - 0.4, ex - 4.2, x);
  const lowH = 7.6 + fbm(x * 0.006, z * 0.006, 4) * 3.2;
  let highH = 72.5 + fbm(x * 0.0052 + 4, z * 0.0052, 4) * 7;
  // volcanic mountains inland
  const inland = smooth(900, 560, x);
  if (inland > 0) highH += inland * (ridged(x * 0.0058, z * 0.0058, 3) * 34 + (fbm(x * 0.004 + 9, z * 0.004, 3) + 0.5) * 22) * smooth(40, 220, x);
  // the plateau sinks away towards the southern face, letting evening sun onto the harbour
  {
    const south = smooth(130, 360, z) * smooth(760, 1060, x);
    if (south > 0) highH = lerp(highH, 21 + fbm(x * 0.008, z * 0.008, 3) * 6, south);
  }
  // keep the geyser basin flat
  {
    const d = Math.hypot(x - GEYSER.x, z - GEYSER.z);
    if (d < 90) highH = lerp(highH, GEYSER.y, smooth(90, 34, d));
  }
  o.h = lerp(lowH, highH, high);

  const lavaMask = sat(smooth(-0.22, 0.14, fbm(x * 0.0065 - 3, z * 0.0065 + 5, 3)));
  const lf = lavaField(x, z);
  const headDist = Math.hypot(x - PUFFIN_CLIFF.x, z - PUFFIN_CLIFF.z);
  const lavaAmt = lavaMask * (high > 0.5 ? 0.9 : 0.75) * smooth(PUFFIN_CLIFF.r, PUFFIN_CLIFF.r + 50, headDist);
  o.h += lf * lavaAmt;
  if (lavaAmt > 0.01) {
    paint(o, I.moss, lavaAmt * smooth(-0.5, 0.5, lf + noise2(x * 0.09, z * 0.09) * 0.6));
    paint(o, I.lava, lavaAmt * smooth(0.2, -0.7, lf));
    o.g *= 1 - lavaAmt * 0.65;
  }
  if (high > 0.5) paint(o, I.moss, 0.35);
  // escarpment cliff face: mossy basalt
  {
    const band = smooth(ex - 14, ex - 3, x) * smooth(ex + 20, ex + 5, x);
    if (band > 0.02) {
      const gully = ridged(z * 0.07, x * 0.02, 3);
      o.h += band * (gully - 0.55) * 7 * (1 - Math.abs(high - 0.5) * 1.4);
      paint(o, I.basalt, band * smooth(0.15, 0.55, gully));
      paint(o, I.moss, band * 0.45);
      o.g *= 1 - band;
    }
    const talus = smooth(ex + 34, ex + 8, x) * smooth(ex - 2, ex + 8, x);
    if (talus > 0) { o.h += talus * 6 * (0.5 + 0.5 * noise2(z * 0.03, 1.3)); paint(o, I.moss, talus * 0.6); }
  }
  // bare gravel and snow patches high inland
  {
    const sn = smooth(112, 138, o.h + noise2(x * 0.02, z * 0.02) * 18);
    if (sn > 0) { paint(o, I.snow, sn); o.g *= 1 - sn; }
    const gr = smooth(92, 110, o.h) * (1 - sn);
    if (gr > 0) { paint(o, I.gravel, gr * 0.6); o.g *= 1 - gr * 0.8; }
  }
  // ice cap mountain at the rim
  {
    const d = Math.hypot(x - ICECAP.x, (z - ICECAP.z) * 1.04) * (1 + 0.13 * noise2(x * 0.008, z * 0.008));
    if (d < ICECAP.r) {
      const u = d / ICECAP.r;
      const mh = 6 + ICECAP.h * Math.pow(1 - u * u, 1.7) + ridged(x * 0.014, z * 0.014, 4) * 26 * (1 - u) * smooth(0.0, 0.3, u);
      if (mh > o.h) {
        o.h = mh;
        paint(o, I.basalt, smooth(1, 0.82, u) * 0.85);
        paint(o, I.gravel, smooth(0.85, 0.6, u) * 0.3);
        paint(o, I.snow, smooth(70, 104, mh + noise2(x * 0.03, z * 0.03) * 22 + ridged(x * 0.03, z * 0.03, 2) * -18));
        o.g *= smooth(0.88, 1.0, u);
      }
    }
  }
  // glacier bed (the ice itself is a separate mesh)
  {
    const n = glacier.near(x, z);
    if (n.d < 120) {
      const half = n.w * 0.5;
      if (n.d < half + 26) {
        const u = n.d / (half + 26);
        const bed = Math.max(3.2, n.y - 15 + 16 * u * u * u);
        o.h = lerp(bed, o.h, smooth(0.72, 1.0, u));
        paint(o, I.gravel, 1 - smooth(0.8, 1, u));
        o.g *= smooth(0.8, 1.0, u);
        // lateral moraine
        o.h += Math.exp(-(((n.d - half - 12) / 7) ** 2)) * (4 + 3 * noise2(x * 0.08, z * 0.08)) * smooth(0, 60, n.s);
      }
    }
  }
  // puffin headland
  {
    const d = headland(x, z);
    if (d < PUFFIN_CLIFF.r + 3) {
      const top = PUFFIN_CLIFF.h - 6 * smooth(0, PUFFIN_CLIFF.r, d) + fbm(x * 0.05, z * 0.05, 3) * 3;
      const w = smooth(PUFFIN_CLIFF.r + 3, PUFFIN_CLIFF.r - 7, d);
      o.h = lerp(o.h, top, w);
      paint(o, I.basalt, smooth(PUFFIN_CLIFF.r - 16, PUFFIN_CLIFF.r - 6, d) * w);
      paint(o, I.grass, smooth(PUFFIN_CLIFF.r - 10, PUFFIN_CLIFF.r - 22, d));
      if (d < PUFFIN_CLIFF.r - 14) o.g = 0.85;
    }
  }
  // glacial lagoon
  {
    const d = ellSD(x, z, LAGOON.x, LAGOON.z, LAGOON.rx, LAGOON.rz) + noise2(x * 0.05, z * 0.05) * 7;
    if (d < 22) {
      if (d < 0) { o.h = Math.min(o.h, LAGOON.level - 0.4 - 5 * smooth(0, -22, d)); paint(o, I.sand, 1); o.g = 0; }
      else { o.h = lerp(LAGOON.level - 0.1, o.h, smooth(0, 22, d)); paint(o, I.sand, smooth(16, 4, d)); o.g *= smooth(2, 18, d); }
    }
  }
  // black beach and sea
  if (x > 1130) {
    const c = coast(x);
    const inlandDist = c - z + noise2(x * 0.016, z * 0.016) * 9;
    const onHead = headland(x, z) < PUFFIN_CLIFF.r + 2;
    if (inlandDist < 86 && !onHead) {
      const beach = smooth(86, 55, inlandDist);
      const slope = inlandDist > 0 ? SEA - 0.1 + inlandDist * 0.052 : SEA - 0.1 + Math.max(-38, inlandDist * 0.16);
      o.h = lerp(o.h, Math.min(o.h, slope), beach);
      if (inlandDist <= 0) o.h = Math.min(o.h, slope);
      paint(o, I.sand, beach);
      o.g *= 1 - beach;
    } else if (inlandDist < 130 && !onHead) {
      const t = smooth(130, 86, inlandDist);
      o.h = lerp(o.h, SEA + 5, t * 0.6);
    }
  }
  // harbour basin quay
  {
    const sd = boxSD(x, z, HARBOUR.x - 12, HARBOUR.z - 16, 44, 15, 4);
    if (sd < 12) { flatten(o, SEA + 1.7, smooth(12, 0, sd)); if (sd < 0) { paint(o, I.gravel, 1); o.g = 0; } }
  }
  // farm pads
  for (const [cx, cz, r] of [[CHURCH.x, CHURCH.z, 22], [TURF_FARM.x, TURF_FARM.z, 30], [FARM2.x, FARM2.z, 24]]) {
    const d = Math.hypot(x - cx, z - cz);
    if (d < r + 20) {
      flatten(o, 8.4, smooth(r + 20, r, d));
      if (d < r + 6) { paint(o, I.grass, 0.9); o.g = d < 9 ? 0.15 : 0.8; }
    }
  }
  // geyser mound with silica
  {
    const d = Math.hypot(x - GEYSER.x, z - GEYSER.z);
    if (d < 24) {
      paint(o, I.gravel, smooth(24, 12, d));
      o.g *= smooth(12, 24, d);
      o.h += smooth(17, 5, d) * 1.1 - smooth(5.2, 3, d) * 1.4;
    }
  }
  // rivers
  carveRiver(o, fallRiver, x, z, { depth: 1.4, bank: 6, bankMat: I.gravel, bedMat: I.gravel, shore: 0.9, ragged: 1 });
  carveRiver(o, lowRiver, x, z, { depth: 1.8, bank: 8, bankMat: I.sand, bedMat: I.gravel, shore: 0.8, ragged: 1 });
  // plunge pool
  {
    const d = Math.hypot(x - 1205, z - FALL.z);
    if (d < 26 && x > ex + 1) {
      o.h = Math.min(o.h, FALL.poolY - 0.4 - 3.5 * smooth(26, 6, d));
      paint(o, I.gravel, 1);
      o.g = 0;
    }
  }
  // roads and paths
  {
    const n = ringRoad.near(x, z);
    if (n.d < 12) {
      const w = smooth(11, 5, n.d);
      o.h = lerp(o.h, 8.6, w);
      if (n.d < 4.6) { paint(o, I.gravel, 1); o.g = 0; }
    }
  }
  for (const t of [geyserPath, ...farmTracks]) {
    const n = t.near(x, z);
    if (n.d < 2.4) { paint(o, I.soil, smooth(2.4, 1.3, n.d)); o.g *= smooth(1.2, 2.4, n.d); }
  }
}

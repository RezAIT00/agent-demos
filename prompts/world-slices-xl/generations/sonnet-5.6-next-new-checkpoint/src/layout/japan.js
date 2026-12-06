import { sat, clamp, smooth, lerp, noise2, fbm, ridged, Line, ellSD, boxSD, TAU } from '../lib/math.js';
import { paint, flatten, carveRiver, halfWidth } from './common.js';

// material channels
export const J = { grass: 0, forest: 1, rock: 2, snow: 3, soil: 4, mud: 5, gravel: 6, pave: 7 };

export const FUJI = { x: 1735, z: -15, r: 470, H: 385 };
export const LAKE = { x: 1108, z: -178, rx: 128, rz: 112, level: 3.2 };
export const PHILL = { x: 1192, z: 238, r: 188, H: 56 };
export const PAGODA = { x: 1150, z: 198 };
export const SHRINE = { x: 1032, z: 146 };
export const KOI = { x: 1006, z: 214, r: 12 };
export const ONSEN = { x: 884, z: -318, r: 15 };
export const BAMBOO = { x: 1032, z: 318, r: 58 };
export const VIADUCT = { x: 772, y: 16.5, tunnelZ: 214 };
export const STATION = { x: 772, z0: -66, z1: 66 };
export const TOWN = { x0: 800, x1: 1004, z0: -205, z1: 126 };
export const PADDY = { x0: 478, x1: 742, level: 4.62, cellX: 38, cellZ: 54 };

export const river = new Line([
  [1100, -262, 3.1, 14], [1180, -332, 3.0, 13], [1325, -402, 2.8, 14], [1500, -482, 2.4, 15],
  [1698, -566, 2.0, 16], [1878, -634, 1.6, 17], [2006, -692, 1.3, 19], [2100, -748, 1.0, 22],
]);
export const stream = new Line([
  [120, -8, 22, 4], [220, 22, 17, 5], [330, -18, 11, 5], [430, 30, 6.5, 6], [478, 150, 4.5, 6], [560, 205, 4.3, 5], [660, 258, 4.0, 6], [752, 300, 3.8, 7], [830, 346, 3.6, 8],
]);
export const stairs = new Line([[1036, 150], [1078, 156], [1102, 178], [1126, 186], [1146, 196]], { step: 2, reach: 40 });
export const lanes = [];
(() => {
  for (let x = TOWN.x0 + 12; x <= TOWN.x1 - 8; x += 38) lanes.push(new Line([[x, TOWN.z0 + 6], [x + 3, -60], [x - 2, 40], [x, TOWN.z1 - 6]], { step: 4, reach: 30 }));
  // the southern cross lanes stop short of the lake shore
  for (let z = TOWN.z0 + 22; z <= TOWN.z1 - 14; z += 52) lanes.push(new Line([[TOWN.x0 + 4, z], [870, z + 4], [930, z - 3], [z < -100 ? 962 : TOWN.x1, z]], { step: 4, reach: 30 }));
})();
export const farmRoad = new Line([[462, -150], [520, -112], [598, -108], [610, 20], [612, 120], [742, 128]], { step: 3, reach: 24 });
export const townRoad = new Line([[792, -190], [795, -80], [797, 0], [794, 80], [800, 130], [880, 142], [960, 140], [1034, 148]], { step: 4, reach: 24 });
export const lakeRoad = new Line([[966, -188], [972, -230], [982, -262], [968, -294], [940, -316], [905, -318]], { step: 4, reach: 24 });

export function fujiHeight(x, z) {
  const dx = x - FUJI.x, dz = z - FUJI.z;
  const d = Math.hypot(dx, dz);
  if (d >= FUJI.r * 1.12) return 0;
  const ang = Math.atan2(dz, dx);
  const wobble = 1 + 0.05 * noise2(Math.cos(ang) * 3.1 + 7, Math.sin(ang) * 3.1) + 0.02 * noise2(dx * 0.02, dz * 0.02);
  const u = sat((d * wobble - 36) / (FUJI.r - 36));
  let h = FUJI.H * Math.pow(1 - u, 1.62);
  // radial erosion gullies, stronger mid-slope
  const warp = noise2(d * 0.012, ang * 3) * 0.5;
  const g1 = ridged(Math.cos(ang) * 13 + warp, Math.sin(ang) * 13 + warp, 2);
  const g2 = ridged(Math.cos(ang) * 31 + warp * 2 + 5, Math.sin(ang) * 31 + d * 0.004, 2);
  const env = smooth(0.0, 0.14, u) * Math.pow(1 - u, 0.8);
  h -= (g1 * 17 + g2 * 5.5) * env;
  h += fbm(dx * 0.03, dz * 0.03, 3) * 3.2 * sat(h / 40);
  // summit crater
  if (d < 48) {
    const rim = FUJI.H - 2 + noise2(ang * 5, 3) * 6;
    const bowl = FUJI.H - 30 + 28 * (d / 38) ** 2;
    const t = smooth(34, 48, d);
    h = lerp(Math.min(bowl, rim), h, t);
  }
  return Math.max(0, h);
}

export function paddyInfo(x, z) {
  const hw = Math.min(halfWidth(x) - 26, 330);
  const inside = x > PADDY.x0 && x < PADDY.x1 && Math.abs(z) < hw;
  if (!inside) return null;
  const col = Math.floor((x - PADDY.x0) / PADDY.cellX);
  const zOff = (col % 2) * 21;
  const row = Math.floor((z + 400 + zOff) / PADDY.cellZ);
  const fx = x - PADDY.x0 - col * PADDY.cellX;
  const fz = z + 400 + zOff - row * PADDY.cellZ;
  const edge = Math.min(fx, PADDY.cellX - fx, fz, PADDY.cellZ - fz, x - PADDY.x0, PADDY.x1 - x, hw - Math.abs(z));
  return { col, row, fx, fz, edge };
}

export function japanTerrain(x, z, o) {
  const m = o.m;
  m.fill(0); m[J.grass] = 1;
  o.g = 0.95;
  const hw = halfWidth(x);
  let h = 5 + fbm(x * 0.006, z * 0.006, 4) * 2.6 + noise2(x * 0.045, z * 0.045) * 0.25;

  // inner forested highlands
  const inner = smooth(465, 330, x);
  if (inner > 0) {
    const r = ridged(x * 0.0085, z * 0.0085, 4);
    h += inner * (r * 58 * smooth(20, 130, x) + 6);
  }
  // forested ridges along the cut faces behind town and paddies
  const edgeRidge = smooth(52, 6, hw - Math.abs(z)) * smooth(840, 760, x) * smooth(420, 500, x);
  h += edgeRidge * (7 + 6 * ridged(x * 0.02, z * 0.02, 3));
  o.h = h;

  const forestNoise = fbm(x * 0.011 + 3, z * 0.011 - 8, 4);
  if (inner > 0.05) { paint(o, J.forest, inner * 0.9); o.g *= 1 - inner * 0.4; }
  if (forestNoise > 0.08 && x > 960) { const a = smooth(0.08, 0.2, forestNoise); paint(o, J.forest, a * 0.85); o.g *= 1 - 0.45 * a; }

  // paddies (flooded, flat)
  const p = paddyInfo(x, z);
  if (p) {
    if (p.edge > 1.7) {
      const t = smooth(1.7, 2.7, p.edge);
      o.h = lerp(5.05, PADDY.level - 0.28, t);
      paint(o, J.mud, t);
      o.g = 0.5 * (1 - t);
    } else {
      o.h = 5.12 + noise2(x * 0.4, z * 0.4) * 0.05;
      paint(o, J.grass, 0.65);
      paint(o, J.soil, 0.2);
      o.g = 0.8;
    }
  }
  // town platform
  const townD = boxSD(x, z, (TOWN.x0 + TOWN.x1) / 2, (TOWN.z0 + TOWN.z1) / 2, (TOWN.x1 - TOWN.x0) / 2, (TOWN.z1 - TOWN.z0) / 2, 24);
  if (townD < 30) {
    const w = smooth(30, 0, townD);
    flatten(o, 5.5, w);
    if (townD < 0) {
      paint(o, J.gravel, 0.55 * smooth(0, -8, townD));
      o.g *= 0.4;
    }
  }
  // viaduct corridor
  if (Math.abs(x - VIADUCT.x) < 40 && Math.abs(z) < 225) {
    const w = smooth(30, 12, Math.abs(x - VIADUCT.x));
    flatten(o, 5.0, w);
    if (Math.abs(x - VIADUCT.x) < 9) { paint(o, J.gravel, 0.9); o.g *= 0.2; }
  }
  // tunnel hills at both ends of the viaduct
  {
    const az = Math.abs(z);
    if (az > VIADUCT.tunnelZ - 6 && Math.abs(x - VIADUCT.x) < 118) {
      const t = smooth(VIADUCT.tunnelZ - 3, VIADUCT.tunnelZ + 10, az);
      const side = smooth(112, 26, Math.abs(x - VIADUCT.x) + noise2(x * 0.04, z * 0.04) * 8);
      const hh = 5 + (25 + 9 * fbm(x * 0.025, z * 0.025, 3)) * side;
      if (hh > o.h) {
        o.h = lerp(o.h, hh, t);
        if (t * side > 0.2) { paint(o, J.forest, t * 0.9); o.g *= 0.5; }
      }
    }
  }
  // pagoda hill
  {
    const d = Math.hypot(x - PHILL.x, (z - PHILL.z) * 1.08) * (1 + 0.14 * noise2(x * 0.015, z * 0.015));
    if (d < PHILL.r) {
      const u = d / PHILL.r;
      const hh = PHILL.H * Math.pow(1 - u * u, 1.45) + 2.2 * fbm(x * 0.04, z * 0.04, 3) * (1 - u);
      o.h += hh;
      const a = smooth(1.0, 0.65, u);
      paint(o, J.forest, a * 0.7);
      o.g *= 1 - 0.3 * a;
    }
    // pagoda terrace
    const dt = Math.hypot(x - PAGODA.x, z - PAGODA.z);
    if (dt < 34) {
      const w = smooth(34, 21, dt);
      flatten(o, 40, w);
      if (dt < 23) { paint(o, J.gravel, 0.95); o.g = 0.02; }
    }
  }
  // shrine precinct
  {
    const sd = boxSD(x, z, SHRINE.x - 4, SHRINE.z + 8, 22, 28, 6);
    if (sd < 14) {
      flatten(o, 6.4, smooth(14, 0, sd));
      if (sd < 0) { paint(o, J.gravel, 1); o.g = 0.03; }
    }
  }
  // stone stairs path up the hill
  {
    const n = stairs.near(x, z);
    if (n.d < 7) {
      const y = lerp(6.4, 40, sat(n.s / stairs.length));
      flatten(o, y, smooth(7, 2.4, n.d));
      if (n.d < 2.6) { paint(o, J.gravel, 1); o.g = 0; }
    }
  }
  // Mount Fuji
  const fh = fujiHeight(x, z);
  if (fh > 0.5) {
    o.h = Math.max(o.h, 5 + fh + (o.h - 5) * smooth(60, 0, fh));
    const alt = o.h;
    const dx = x - FUJI.x, dz = z - FUJI.z, ang = Math.atan2(dz, dx), d = Math.hypot(dx, dz);
    const streak = noise2(Math.cos(ang) * 22, Math.sin(ang) * 22 + d * 0.006) * 42 + noise2(Math.cos(ang) * 57, Math.sin(ang) * 57) * 16 + noise2(x * 0.05, z * 0.05) * 8;
    const forest = smooth(150, 80, alt + noise2(x * 0.02, z * 0.02) * 30) * smooth(8, 24, fh);
    if (forest > 0) { paint(o, J.forest, forest); o.g = Math.max(0, o.g - forest * 0.6); }
    const rock = smooth(80, 175, alt + noise2(x * 0.016, z * 0.016) * 36);
    if (rock > 0) { paint(o, J.rock, rock); o.g *= 1 - rock; }
    const snow = smooth(232, 268, alt + streak);
    if (snow > 0) paint(o, J.snow, snow);
  }
  // lake
  {
    const d = ellSD(x, z, LAKE.x, LAKE.z, LAKE.rx, LAKE.rz) + noise2(x * 0.024, z * 0.024) * 13 + noise2(x * 0.07, z * 0.07) * 3;
    if (d < 20) {
      if (d < 0) {
        o.h = Math.min(o.h, LAKE.level - 0.4 - 7 * smooth(0, -55, d));
        paint(o, J.gravel, 1);
        o.g = 0;
      } else {
        o.h = lerp(LAKE.level - 0.2, Math.max(o.h, LAKE.level + 0.9), smooth(0, 20, d));
        paint(o, J.gravel, smooth(5.5, 1, d));
        o.g *= smooth(1.5, 7, d);
      }
    }
  }
  // river from the lake to the rim, and the mountain stream
  carveRiver(o, river, x, z, { depth: 2.6, bank: 7, bankMat: J.gravel, bedMat: J.gravel });
  carveRiver(o, stream, x, z, { depth: 1.1, bank: 4, bankMat: J.gravel, bedMat: J.gravel, shore: 0.7 });

  // roads and lanes
  for (const road of [farmRoad, townRoad, lakeRoad]) {
    const n = road.near(x, z);
    // the farm road runs on a causeway above the flooded fields
    if (road === farmRoad && n.d < 4.6) o.h = Math.max(o.h, lerp(o.h, 5.18, smooth(4.6, 2.6, n.d)));
    if (n.d < 3.4) { paint(o, road === farmRoad ? J.soil : J.pave, smooth(3.4, 2.4, n.d)); o.g *= smooth(2.4, 3.4, n.d); }
  }
  if (townD < 8) {
    for (const l of lanes) {
      const n = l.near(x, z);
      if (n.d < 3.0) { paint(o, J.pave, smooth(3.0, 2.2, n.d)); o.g *= smooth(2.2, 3.0, n.d); }
    }
  }
  // the paved station forecourt: taxi rank and bus bays
  { const fc = boxSD(x, z, 815, 6, 22, 40, 3); if (fc < 1.5) { paint(o, J.pave, smooth(1.5, -0.5, fc)); o.g *= smooth(-0.5, 1.5, fc); } }
  // onsen terrace and pool
  {
    const d = Math.hypot(x - ONSEN.x, (z - ONSEN.z) * 1.2) + noise2(x * 0.12, z * 0.12) * 2.4;
    if (d < 40) {
      flatten(o, 6.4, smooth(40, 24, d));
      if (d < 22) { paint(o, J.rock, smooth(22, 17, d) * 0.85); o.g *= smooth(16, 24, d); }
      if (d < ONSEN.r) o.h = 6.4 - 0.9 * smooth(ONSEN.r, ONSEN.r - 4, d);
    }
  }
  // koi pond
  {
    const d = Math.hypot(x - KOI.x, (z - KOI.z) * 1.35) + noise2(x * 0.16, z * 0.16) * 2;
    if (d < 24) {
      flatten(o, 6.4, smooth(24, 15, d));
      if (d < KOI.r) { o.h = 6.4 - 1.1 * smooth(KOI.r, KOI.r - 3, d); paint(o, J.gravel, 1); o.g = 0; }
      else if (d < KOI.r + 3) { paint(o, J.gravel, 0.9); o.g = 0.05; }
    }
  }
  // bamboo grove floor
  {
    const d = Math.hypot(x - BAMBOO.x, z - BAMBOO.z);
    if (d < BAMBOO.r) { paint(o, J.soil, smooth(BAMBOO.r, BAMBOO.r * 0.7, d)); o.g *= 0.55; }
  }
}

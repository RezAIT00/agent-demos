import { sat, clamp, smooth, lerp, noise2, fbm, ridged, Line, boxSD, hash2i } from '../lib/math.js';
import { paint, flatten, carveRiver, halfWidth } from './common.js';

export const N = { lawn: 0, earth: 1, field: 2, mud: 3, stone: 4, sandstone: 5, marble: 6, road: 7 };

export const TAJ = { x: 1904, z: 0, plinth: 100, ground: 5, terrace: 7.0 };
export const MOSQUE_Z = -128;
export const GARDEN = { x0: 1546, x1: 1836, z0: -148, z1: 148 };
export const POOL = { x0: 1566, x1: 1824, half: 3.6, level: 5.35, pondX: 1695, pondHalf: 9 };
export const GATE = { x: 1522, z: 0 };
export const FORECOURT = { x0: 1450, x1: 1508 };
export const TOWN = { x0: 962, x1: 1440, z0: -330, z1: 330 };
export const GHAT = { x: 1980, z: -300 };
export const STEPWELL = { x: 1452, y: -17 };   // cut into the +z face
export const TEMPLE = { x: 1180, z: -140 };
export const SMALL_MOSQUE = { x: 1290, z: 170 };

export const yamuna = new Line([
  [2046, -842, 2.2, 70], [2018, -640, 2.15, 74], [2038, -430, 2.1, 78], [2028, -250, 2.05, 80], [2040, -60, 2.0, 84],
  [2032, 150, 1.95, 80], [2044, 340, 1.9, 74], [2024, 520, 1.85, 66], [2002, 700, 1.8, 62], [1988, 840, 1.8, 62],
], { step: 6, reach: 240 });
export const yamunaSpill = new Line([[2034, 250, 1.95, 22], [2080, 330, 1.8, 20], [2130, 400, 1.5, 20], [2172, 440, 1.0, 24]], { step: 5, reach: 80 });
export const stream = new Line([[110, 0, 14, 4], [260, -30, 8, 5], [430, 20, 5.0, 7], [640, -60, 4.2, 8], [820, -250, 3.8, 9], [900, -375, 3.6, 10]], { step: 5, reach: 80 });

export const mainRoad = new Line([[640, 0], [800, 14], [962, 8], [1100, -4], [1230, 6], [1350, 0], [1448, 0]], { step: 5, reach: 40 });
export const bazaarStreet = new Line([[1262, -300], [1270, -180], [1256, -60], [1262, 60], [1274, 180], [1262, 300]], { step: 5, reach: 40 });
export const townStreets = [];
(() => {
  for (let x = TOWN.x0 + 24; x <= TOWN.x1 - 20; x += 62) {
    if (Math.abs(x - 1262) < 36) continue;
    townStreets.push(new Line([[x, TOWN.z0 + 20], [x + 5, -150], [x - 4, 0], [x + 3, 150], [x, TOWN.z1 - 20]], { step: 5, reach: 22 }));
  }
  for (let z = -264; z <= 264; z += 88) {
    if (z === 0) continue;
    townStreets.push(new Line([[TOWN.x0 + 8, z], [1090, z + 7], [1200, z - 6], [1330, z + 5], [TOWN.x1 - 6, z]], { step: 5, reach: 22 }));
  }
})();
export const riverRoad = new Line([[1448, 0], [1470, -120], [1500, -220], [1620, -300], [1800, -318], [1950, -306]], { step: 5, reach: 24 });

// which farm plot a point falls in: id picks the crop, edge is metres from the bund
export function indiaField(x, z) {
  if (!(x < TOWN.x0 + 20 || (x < 1920 && Math.abs(z) > 340) || (x >= TOWN.x1 && Math.abs(z) > 200 && x < 1900))) return null;
  if (x < 262) return null;
  const sx = x + noise2(z * 0.004, 2) * 11, sz = z + noise2(x * 0.004, 9) * 11;
  const u = Math.floor(sx / 44), v = Math.floor(sz / 36);
  const fu = sx - u * 44, fv = sz - v * 36;
  return { id: hash2i(u, v), edge: Math.min(fu, 44 - fu, fv, 36 - fv) };
}

export function indiaTerrain(x, z, o) {
  const m = o.m;
  m.fill(0); m[N.earth] = 1;
  o.g = 0.25;
  let h = 5.0 + fbm(x * 0.004, z * 0.004, 4) * 1.4;
  const inner = smooth(520, 220, x);
  h += inner * ridged(x * 0.012, z * 0.012, 4) * 30;
  o.h = h;

  // countryside field patchwork
  if (x < TOWN.x0 + 20 || (x < 1920 && Math.abs(z) > 340) || (x >= TOWN.x1 && Math.abs(z) > 200 && x < 1900)) {
    const u = Math.floor((x + noise2(z * 0.004, 2) * 11) / 44), v = Math.floor((z + noise2(x * 0.004, 9) * 11) / 36);
    const fu = x + noise2(z * 0.004, 2) * 11 - u * 44, fv = z + noise2(x * 0.004, 9) * 11 - v * 36;
    const id = hash2i(u, v);
    const edge = Math.min(fu, 44 - fu, fv, 36 - fv);
    const farm = smooth(180, 300, x);
    if (farm > 0.5) {
      if (edge < 1.1) { o.h += 0.3; paint(o, N.earth, 1); o.g = 0.45; }
      else if (id < 0.62) { paint(o, N.field, 1); o.g = id < 0.22 ? 1.0 : id < 0.44 ? 0.9 : 0.45; o.h += Math.abs(Math.sin((id < 0.3 ? x : z) * 2.2)) * 0.1; }
      else if (id < 0.8) { paint(o, N.lawn, 1); o.g = 0.8; }
    }
  }
  if (x > 1915 && (x > 2085)) { paint(o, N.lawn, 0.75); o.g = 0.7; }

  // town ground
  {
    const sd = boxSD(x, z, (TOWN.x0 + TOWN.x1) / 2, 0, (TOWN.x1 - TOWN.x0) / 2, TOWN.z1, 40);
    if (sd < 24) {
      flatten(o, 5.2, smooth(24, 0, sd));
      if (sd < 0) {
        paint(o, N.earth, smooth(0, -10, sd));
        o.g = smooth(0.25, 0.45, fbm(x * 0.03, z * 0.03, 3)) * 0.4;
      }
    }
  }
  // forecourt before the great gate
  {
    const sd = boxSD(x, z, (FORECOURT.x0 + FORECOURT.x1) / 2, 0, (FORECOURT.x1 - FORECOURT.x0) / 2 + 4, 112, 4);
    if (sd < 14) { flatten(o, 5.0, smooth(14, 0, sd)); if (sd < 0) { paint(o, N.sandstone, 1); o.g = 0; } }
  }
  // gardens
  {
    const sd = boxSD(x, z, (GARDEN.x0 + GARDEN.x1) / 2, 0, (GARDEN.x1 - GARDEN.x0) / 2, (GARDEN.z1 - GARDEN.z0) / 2, 1);
    const around = boxSD(x, z, 1692, 0, 196, 168, 2);
    if (around < 18) flatten(o, 5.0, smooth(18, 0, around));
    if (around < 0) { paint(o, N.sandstone, 1); o.g = 0; o.h = 5.0; }
    if (sd < 0) {
      paint(o, N.lawn, 1); o.g = 0.42; o.h = 5.0;
      // charbagh walkways
      const axial = Math.abs(z), cross = Math.abs(x - POOL.pondX);
      const quarterZ = Math.abs(Math.abs(z) - 74), quarterX = Math.abs(Math.abs(x - POOL.pondX) - 72);
      if (axial < 14) {
        paint(o, N.sandstone, 1); o.g = 0;
        if (axial > 6.5 && axial < 10) { paint(o, N.lawn, 1); o.g = 0.35; }
      }
      if (cross < 10) { paint(o, N.sandstone, 1); o.g = 0; if (cross < 2.6 && axial > 14) paint(o, N.marble, 0.8); }
      if (quarterZ < 3 || quarterX < 3) { paint(o, N.stone, 1); o.g = 0; }
      const md = boxSD(x, z, POOL.pondX, 0, 17, 17, 1);
      if (md < 0) { paint(o, N.marble, 1); o.g = 0; }
    }
    // reflecting pool basin
    const pool = Math.min(boxSD(x, z, (POOL.x0 + POOL.x1) / 2, 0, (POOL.x1 - POOL.x0) / 2, POOL.half, 0.3), boxSD(x, z, POOL.pondX, 0, POOL.pondHalf, POOL.pondHalf, 0.3));
    if (pool < 0) { o.h = POOL.level - 0.75; paint(o, N.marble, 1); o.g = 0; }
    else if (pool < 1.1) { o.h = 5.45; paint(o, N.marble, 1); o.g = 0; }
  }
  // Taj terrace
  {
    const sd = boxSD(x, z, 1904, 0, 66, 166, 1);
    if (sd < 3) { flatten(o, TAJ.terrace, smooth(3, 0, sd)); if (sd < 0.5) { paint(o, N.sandstone, 1); o.g = 0; } }
  }
  carveRiver(o, stream, x, z, { depth: 1.2, bank: 4, bankMat: N.mud, bedMat: N.mud, shore: 0.7 });
  // river banks; hold the terrace side as a built embankment
  carveRiver(o, yamuna, x, z, { depth: 4.5, bank: 9, bankMat: N.mud, bedMat: N.mud, shore: 1.5 });
  carveRiver(o, yamunaSpill, x, z, { depth: 2.0, bank: 6, bankMat: N.mud, bedMat: N.mud, shore: 1.2 });

  // the bathing ghats are cut into the bank
  if (x > 1964 && x < 1997 && z > -340 && z < -260) {
    o.h = Math.min(o.h, 6.2 - Math.floor(Math.max(x, 1969) - 1969) * 0.2 - 0.55);
    paint(o, N.mud, 1); o.g = 0;
  }

  for (const r of [mainRoad, bazaarStreet, riverRoad]) {
    const n = r.near(x, z);
    const w = r === bazaarStreet ? 9 : 5;
    if (n.d < w) { paint(o, N.road, smooth(w, w - 1.4, n.d)); o.g *= smooth(w - 1.4, w, n.d); }
  }
  if (x > TOWN.x0 && x < TOWN.x1) {
    for (const r of townStreets) {
      const n = r.near(x, z);
      if (n.d < 4.2) { paint(o, N.road, smooth(4.2, 2.8, n.d) * 0.85); o.g *= smooth(2.8, 4.2, n.d); }
    }
  }
}

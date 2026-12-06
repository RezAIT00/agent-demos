import { sat, clamp, smooth, lerp, noise2, fbm, ridged, Line, boxSD, curveFn, hash2i } from '../lib/math.js';
import { paint, flatten, carveRiver, halfWidth } from './common.js';

export const E = { sand: 0, lime: 1, soil: 2, field: 3, path: 4, mud: 5, grass: 6, pave: 7 };

export const nile = new Line([
  [660, -292, 2.2, 54], [748, -158, 2.1, 56], [852, -52, 2.0, 60], [918, 62, 1.9, 62], [976, 202, 1.8, 58],
  [1110, 344, 1.7, 56], [1372, 478, 1.5, 54], [1640, 582, 1.3, 52], [1900, 656, 1.1, 52], [2115, 668, 0.9, 54],
], { step: 6, reach: 260 });

export const PLATEAU = { y: 28 };
export const PYRAMIDS = [
  { name: 'khufu', x: 1858, z: -316, base: 230.3, slope: 51.84, h: 139, y: 28.5 },
  { name: 'khafre', x: 1648, z: -14, base: 215.5, slope: 53.13, h: 136.4, y: 36, casing: true },
  { name: 'menkaure', x: 1484, z: 250, base: 104.6, slope: 51.34, h: 65, y: 29 },
];
export const QUEENS = [
  { x: 1704, z: -372, base: 46, h: 29, y: 28 },
  { x: 1704, z: -316, base: 48, h: 30, y: 28 },
  { x: 1704, z: -260, base: 44, h: 28, y: 28 },
  { x: 1396, z: 212, base: 34, h: 21, y: 28 },
  { x: 1396, z: 256, base: 33, h: 20, y: 28 },
  { x: 1396, z: 300, base: 31, h: 19, y: 28 },
];
export const SPHINX = { x: 1246, z: -86, y: 17 };
export const VALLEY_TEMPLE = { x: 1258, z: -36, y: 17 };
export const causeways = [
  new Line([[1274, -36, 17.6], [1330, -30, 26], [1420, -22, 31], [1512, -16, 36]], { step: 5, reach: 30 }),
  new Line([[1736, -330, 28.6], [1640, -322, 29], [1540, -318, 28], [1452, -300, 24]], { step: 5, reach: 30 }),
  new Line([[1424, 250, 28], [1350, 226, 27], [1272, 196, 20], [1222, 178, 12]], { step: 5, reach: 30 }),
];
export const MORTUARY = [
  { x: 1522, z: -15, w: 36, d: 46, y: 36 },
  { x: 1724, z: -316, w: 26, d: 38, y: 28.5 },
  { x: 1428, z: 250, w: 20, d: 28, y: 29 },
];
export const VILLAGE = { x: 792, z: 108, y: 4.4, hx: 62, hz: 74 };
export const MARKET = { x: 806, z: 84 };
export const MINARET = { x: 768, z: 122 };
export const TOURIST_PARK = { x: 1392, z: 118, y: 28 };
export const TOMB = { x: 1138, y: -26 };       // in the +z cut face
export const escarp = curveFn([[1100, 1150], [1200, 1200]]);

export const villageRoad = new Line([[520, 30], [640, 70], [730, 108], [792, 96], [820, 62], [826, 20]], { step: 4, reach: 24 });
export const riverRoad = new Line([[700, -170], [742, -60], [800, 20], [850, 110], [888, 220], [960, 300], [1048, 362]], { step: 4, reach: 24 });
export const pyramidRoad = new Line([[1128, 40], [1182, 80], [1260, 110], [1350, 120], [1392, 118]], { step: 4, reach: 24 });
export const caravanPath = new Line([[1030, -330], [1090, -250], [1126, -170], [1100, -80], [1136, 20], [1186, -40], [1210, -170], [1140, -300]], { step: 5, reach: 30, closed: true });

export const canals = [];
(() => {
  // irrigation canals leaving the Nile on both banks
  const spots = [[90, -1], [170, 1], [250, -1], [340, 1], [430, -1], [530, 1]];
  const tmp = {};
  for (const [s, side] of spots) {
    nile.at(s, tmp);
    const nx = -tmp.tz * side, nz = tmp.tx * side;
    const half = tmp.w * 0.5;
    // the canal that heads for the village stops short of its mound and goes into a culvert
    const culvert = s === 340;
    const far = culvert ? [half + 46, 10] : [half + 78, 24];
    const line = new Line([
      [tmp.x + nx * (half - 4), tmp.z + nz * (half - 4), tmp.y, 6.5],
      [tmp.x + nx * (half + 36) + tmp.tx * 6, tmp.z + nz * (half + 36) + tmp.tz * 6, tmp.y, 5.5],
      [tmp.x + nx * far[0] + tmp.tx * far[1], tmp.z + nz * far[0] + tmp.tz * far[1], tmp.y, 5],
    ], { step: 4, reach: 30 });
    if (culvert) { line.culvert = {}; line.at(line.length, line.culvert); }
    canals.push(line);
  }
})();

export function dune(x, z) {
  // transverse dunes with gentle windward and steep lee slopes
  const wx = x + noise2(x * 0.0042, z * 0.0042) * 70, wz = z + noise2(x * 0.0037 + 9, z * 0.0037) * 70;
  const a = (wx * 0.82 + wz * 0.57) / 96 + noise2(wz * 0.006, wx * 0.006) * 0.55;
  const ph = a - Math.floor(a);
  const prof = ph < 0.74 ? Math.pow(ph / 0.74, 1.4) : Math.pow(1 - (ph - 0.74) / 0.26, 1.25);
  const amp = 0.55 + 0.45 * noise2(wx * 0.0052 + 31, wz * 0.0052);
  const a2 = (wx * 0.45 - wz * 0.89) / 41;
  const p2 = a2 - Math.floor(a2);
  const prof2 = p2 < 0.68 ? p2 / 0.68 : 1 - (p2 - 0.68) / 0.32;
  return prof * amp * 9.5 + prof2 * 1.4 * amp;
}

// green belt around the Nile: field plots oriented to the river
export function fieldInfo(x, z) {
  const n = nile.near(x, z);
  if (n.d > 150) return null;
  const half = n.w * 0.5;
  const out = n.d - half;
  const reach = 74 + noise2(x * 0.011, z * 0.011) * 28;
  if (out < 9 || out > reach) return { out, reach, plot: null, s: n.s, side: n.side };
  const u = Math.floor(n.s / 34), v = Math.floor((out - 9) / 27);
  const fu = n.s - u * 34, fv = out - 9 - v * 27;
  const id = hash2i(u * 3 + (n.side > 0 ? 1 : 2), v + 17);
  const edge = Math.min(fu, 34 - fu, fv, 27 - fv, reach - out);
  return { out, reach, plot: { u, v, id, edge, side: n.side }, s: n.s, side: n.side };
}

export function egyptTerrain(x, z, o) {
  const m = o.m;
  m.fill(0); m[E.sand] = 1;
  o.g = 0;
  let h = 8 + fbm(x * 0.0035, z * 0.0035, 4) * 6 + dune(x, z) * smooth(60, 160, x);
  // inner rocky desert near the core
  const inner = smooth(430, 200, x);
  if (inner > 0) {
    h = lerp(h, 12 + ridged(x * 0.012, z * 0.012, 4) * 28, inner);
    paint(o, E.lime, inner * 0.75);
  }
  o.h = h;

  // pale limestone plateau
  const edge = 1182 + noise2(z * 0.011, 4.2) * 42 + noise2(z * 0.05, x * 0.05) * 9;
  const pw = smooth(edge - 16, edge + 34, x);
  if (pw > 0) {
    const rocky = fbm(x * 0.021, z * 0.021, 4);
    const ph = PLATEAU.y + rocky * 1.6 + dune(x, z) * 0.12 + smooth(0.12, 0.45, fbm(x * 0.007 - 4, z * 0.007, 3)) * dune(x, z) * 0.55;
    o.h = lerp(o.h, ph, pw);
    // stepped rocky lip
    const lip = smooth(edge - 16, edge + 6, x) * smooth(edge + 36, edge + 8, x);
    o.h += lip * (Math.round(ridged(x * 0.05, z * 0.05, 3) * 5) * 0.55);
    const limeA = pw * (0.6 + 0.4 * smooth(-0.25, 0.2, fbm(x * 0.016, z * 0.016, 3)));
    paint(o, E.lime, sat(limeA));
  }
  // Khafre sits on higher bedrock
  {
    const P = PYRAMIDS[1];
    const sd = boxSD(x, z, P.x, P.z, 118, 118, 6);
    if (sd < 60) flatten(o, P.y, smooth(60, 6, sd));
  }
  for (const P of [PYRAMIDS[0], PYRAMIDS[2], ...QUEENS]) {
    const sd = boxSD(x, z, P.x, P.z, P.base / 2 + 4, P.base / 2 + 4, 4);
    if (sd < 26) { flatten(o, P.y, smooth(26, 2, sd)); if (sd < 6) paint(o, E.lime, 0.85); }
  }
  for (const T of MORTUARY) {
    const sd = boxSD(x, z, T.x, T.z, T.w / 2 + 3, T.d / 2 + 3, 3);
    if (sd < 16) { flatten(o, T.y, smooth(16, 0, sd)); if (sd < 2) paint(o, E.pave, 0.8); }
  }
  // quarried enclosure of the Sphinx and its temples
  {
    const sd = boxSD(x, z, SPHINX.x + 8, (SPHINX.z + VALLEY_TEMPLE.z) / 2, 52, 52, 8);
    if (sd < 5) {
      const w = smooth(5, -1, sd);
      o.h = lerp(o.h, SPHINX.y, w);
      paint(o, E.lime, w);
      if (sd < -2) paint(o, E.pave, 0.35);
    }
  }
  // tourist car park
  {
    const sd = boxSD(x, z, TOURIST_PARK.x, TOURIST_PARK.z, 30, 42, 5);
    if (sd < 16) { flatten(o, TOURIST_PARK.y, smooth(16, 0, sd)); const ragged = sd + noise2(x * 0.11, z * 0.11) * 5 + noise2(x * 0.37, z * 0.37) * 1.6; if (ragged < 0) paint(o, E.path, 0.9 * smooth(0, -4, ragged)); }
  }
  // causeways
  for (const c of causeways) {
    const n = c.near(x, z);
    if (n.d < 16) {
      const w = smooth(14, 5, n.d);
      o.h = lerp(o.h, n.y, w);
      if (n.d < 5) paint(o, E.pave, smooth(5, 3.5, n.d));
    }
  }

  // the Nile and its green strip
  const f = fieldInfo(x, z);
  if (f && x < 2190) {
    const n = nile.near(x, z);
    const lvl = n.y;
    const green = smooth(f.reach + 16, f.reach - 6, f.out);
    if (green > 0) {
      const floor = lvl + 1.15 + noise2(x * 0.03, z * 0.03) * 0.16;
      o.h = lerp(o.h, floor, smooth(f.reach + 30, f.reach - 8, f.out));
      paint(o, E.soil, green);
      o.g = 0.25 * green;
      const pl = f.plot;
      if (pl) {
        if (pl.edge < 1.0) { o.h += 0.28; paint(o, E.path, 0.7); o.g = 0.55; }
        else {
          const kind = Math.floor(pl.id * 5);
          if (kind <= 2) { paint(o, E.field, 0.92); o.g = kind === 0 ? 0.95 : kind === 1 ? 0.7 : 0.35; }
          else if (kind === 3) { paint(o, E.soil, 0.9); o.h += Math.abs(Math.sin(f.s * 2.6)) * 0.12 - 0.06; o.g = 0.05; }
          else { paint(o, E.grass, 0.85); o.g = 0.9; }
        }
      }
      if (f.out < 10) { paint(o, E.grass, smooth(10, 3, f.out) * 0.8); o.g = Math.max(o.g, 0.7 * smooth(1, 6, f.out)); }
    }
  }
  // village mound
  {
    const sd = boxSD(x, z, VILLAGE.x, VILLAGE.z, VILLAGE.hx, VILLAGE.hz, 22);
    if (sd < 22) {
      flatten(o, VILLAGE.y, smooth(22, -2, sd));
      if (sd < 0) { paint(o, E.path, 0.92); o.g = 0.02; }
    }
  }
  for (const c of canals) {
    const h0 = o.h;
    const n = carveRiver(o, c, x, z, { depth: 1.0, bank: 3.2, bankMat: E.mud, bedMat: E.mud, shore: 0.65 });
    if (n && n.d < n.w * 0.5 + 3) o.g *= 0.6;
    // behind a culvert headwall the ground is whole again
    const e = c.culvert;
    if (e && (x - e.x) * e.tx + (z - e.z) * e.tz > 0.9) o.h = h0;
  }
  carveRiver(o, nile, x, z, { depth: 5.5, bank: 8, bankMat: E.mud, bedMat: E.mud, shore: 1.0 });

  for (const road of [villageRoad, riverRoad, pyramidRoad]) {
    const n = road.near(x, z);
    // the river road runs on a dyke, carried over the irrigation canals on culverts
    if (road === riverRoad && n.d < 6.5) o.h = Math.max(o.h, lerp(o.h, nile.near(x, z).y + 0.75, smooth(6.5, 3.0, n.d)));
    if (n.d < 3.2) { paint(o, E.path, smooth(3.2, 2.1, n.d)); o.g *= smooth(2, 3.2, n.d); }
  }
}

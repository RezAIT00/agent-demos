// The plan of the disc. Wedge-local coordinates: r = distance from the hub, phi = angle off the
// wedge's bisector (positive = clockwise = east). Radially outward is Hong Kong's north.
import { D2R, clamp, lerp, smooth, fbm2, ridged2 } from './math.js';
import { GAP_HALF, thetaOf, breathe } from './hours.js';

export const R_IN = 80;
export const R_OUT = 2500;
export const HALF = 7.5 * D2R;
export const SEA_FLOOR = -42;
export const HARBOUR = [1055, 1445];

export const X = (r, phi) => r * Math.sin(phi);
export const Z = (r, phi) => -r * Math.cos(phi);
export const P = (r, phi, y = 0) => [r * Math.sin(phi), y, -r * Math.cos(phi)];
export const polar = (x, z) => [Math.hypot(x, z), Math.atan2(x, -z)];

// largest |phi| at radius r that stays `margin` metres inside the cut faces
export function phiMax(r, margin = 0) {
  const s = clamp((GAP_HALF + margin) / Math.max(r, 1), 0, 0.99);
  return Math.max(0, HALF - Math.asin(s));
}

export const ABERDEEN = new Set([0, 22, 23]);   // wedges whose rim is the fishing harbour
export const LION = 1;                          // the 6 a.m. wedge holds Lion Rock

// ---- heights ----
function peakBase(r) {
  if (r < 190) return lerp(262, 300, smooth(80, 190, r));
  const t = clamp((r - 190) / 370);
  return 46 + 254 * Math.pow(1 - t, 1.28);
}

// terraces and paths cut into the Peak, per wedge
export function peakHeight(k, r, phi) {
  const x = X(r, phi), z = Z(r, phi);
  const n = fbm2(x / 95 + k * 13.1, z / 95, 4, 5) * 24 + fbm2(x / 31 + k * 7.7, z / 31, 3, 9) * 6;
  const gully = ridged2(x / 130 + k * 3.3, z / 130, 3, 17) * 18 - 8;
  let h = peakBase(r) + (n + gully * smooth(200, 300, r)) * smooth(85, 190, r) * (1 - smooth(520, 560, r));
  // Lugard Road: a level loop for the joggers
  const lug = 1 - smooth(3.4, 11, Math.abs(r - 345));
  h = lerp(h, peakBase(345) + 2, lug);
  if (k === 13) { // the lookout terrace and the Peak Tower's platform
    const t = (1 - smooth(20, 36, Math.abs(r - 270))) * (1 - smooth(0.09, 0.14, Math.abs(phi + 0.0)));
    h = lerp(h, 279, t);
    const p = 1 - smooth(18, 28, Math.hypot(x - X(228, 0.045), z - Z(228, 0.045)));
    h = lerp(h, 286, p);
  }
  if (k === 12) { // a clean slope for the Peak Tram
    const t = (1 - smooth(5, 22, Math.abs(x))) * smooth(215, 250, r);
    h = lerp(h, peakBase(r), t);
  }
  return h;
}

export const TEMPLE_HALF = 2 * D2R;
export function terraceHeight(r) {
  if (r < 622) return 46;
  if (r < 690) return 28;
  if (r < 734) return 14;
  return 4;
}

export function rimHeight(k, r, phi) {
  const x = X(r, phi), z = Z(r, phi);
  if (ABERDEEN.has(k)) {
    if (r < 2155) return 3.6;
    if (r < 2392) return SEA_FLOOR * 0.4;
    const t = smooth(2392, 2432, r);
    const ridge = 30 + 30 * ridged2(x / 120 + k, z / 120, 3, 3) - 18 * smooth(2465, 2500, r);
    return lerp(-8, ridge, t);
  }
  const t = smooth(2092, 2300, r);
  // drainage gullies run down the slopes between sharp spurs
  const gully = 1 - Math.abs(fbm2(x / 150 + 3.3, z / 150, 3, 31) * 2);
  const ridge = 62 + 128 * ridged2(x / 360 + k * 5.7, z / 360, 4, 21) + fbm2(x / 70, z / 70, 3, 8) * 24 - 34 * Math.pow(Math.max(0, gully), 5);
  let h = 4 + (ridge - 4) * t * (1 - 0.55 * smooth(2390, 2500, r));
  return h;
}

// Lion Rock: a crouching lion of bare granite along the eastern side of the 6 a.m. wedge.
// The sun rises through the notch behind its head.
export function lionHeight(r, phi) {
  const x = X(r, phi), z = Z(r, phi);
  // s runs along the lion's spine (radially), q across it
  const s = r, q = (phi - 4.6 * D2R) * r;
  const prof = [[1700, 4], [1735, 34], [1765, 70], [1795, 92], [1820, 82], [1848, 56], [1868, 47], [1884, 62], [1898, 116], [1908, 128],
    [1918, 164], [1930, 168], [1940, 150], [1952, 176], [1975, 170], [1988, 182], [2004, 174], [2012, 128], [2024, 122], [2034, 96], [2080, 88], [2160, 118], [2260, 150], [2360, 128], [2440, 90], [2500, 40]];
  let h = 4;
  for (let i = 0; i < prof.length - 1; i++) {
    const [a, ha] = prof[i], [b, hb] = prof[i + 1];
    if (s >= a && s <= b) { h = lerp(ha, hb, (s - a) / (b - a)); break; }
  }
  // cliffs: the head falls away steeply, the haunches gently
  const head = smooth(1880, 1915, s) * (1 - smooth(2025, 2060, s));
  const half = lerp(92, 62, head);
  const side = lerp(1 - Math.pow(clamp(Math.abs(q) / (half * 1.45)), 1.6), 1 - Math.pow(clamp(Math.abs(q) / (half * 1.12)), 5), head);
  const crag = ridged2(x / 34, z / 34, 4, 77) * 14 - 6 + fbm2(x / 9, z / 9, 3, 12) * 3 + head * (ridged2(x / 19, z / 19, 3, 31) * 17 - 9);
  const v = 4 + (h - 4) * Math.max(0, side) + crag * smooth(0.08, 0.35, side) * smooth(1710, 1760, s);
  return Math.max(4, v);
}

export function groundHeight(k, r, phi) {
  if (r < 560) return peakHeight(k, r, phi);
  if (k === 8 && r >= 690 && r < 734 && Math.abs(phi) < TEMPLE_HALF) return 4; // the temple court is cut into the slope
  if (r < 1038) return terraceHeight(r);
  if (r < HARBOUR[0]) return 3.2;
  if (r < HARBOUR[1]) return SEA_FLOOR;
  if (r < 1478) return 3.2;
  let base = r < 2092 ? 4 : rimHeight(k, r, phi);
  if (k === LION && r > 1698) base = Math.max(lionHeight(r, phi), r > 2092 ? lerp(4, rimHeight(k, r, phi) * 0.8, smooth(-0.02, -0.07, phi)) : 4);
  return base;
}

// the underside: broken granite tapering to a ragged keel
export function bottomY(k, r, phi) {
  const prof = [[R_IN, -330], [260, -415], [600, -395], [1000, -300], [1400, -262], [1750, -215], [2100, -165], [2380, -105], [2500, -62]];
  let y = -62;
  for (let i = 0; i < prof.length - 1; i++) {
    const [a, va] = prof[i], [b, vb] = prof[i + 1];
    if (r >= a && r <= b) { y = lerp(va, vb, (r - a) / (b - a)); break; }
  }
  const x = X(r, phi), z = Z(r, phi);
  y -= ridged2(x / 190 + k * 9.1, z / 190, 4, 41) * 95 - 40;
  y -= ridged2(x / 55 + k * 2.7, z / 55, 3, 43) * 30 - 12;
  return Math.min(y, -52);
}

// ---- streets ----
export const ISLAND_ROADS = [[585, 8], [655, 8], [715, 8], [760, 10], [820, 17], [885, 10], [945, 10], [1030, 13]];
export const KOWLOON_ROADS = [[1481, 8], [1530, 10], [1610, 11], [1690, 10], [1750, 10], [1830, 10], [1900, 10], [1980, 10], [2060, 10], [2146, 12]];

export function ringRoads(k) {
  let isl = ISLAND_ROADS, kow = KOWLOON_ROADS;
  if (k === 8) isl = isl.filter(([r]) => r !== 715);                       // temple precinct
  if (k === 1) kow = kow.filter(([r]) => r < 1700 || r > 2100);            // park and Lion Rock
  return { island: isl, kowloon: kow };
}

// world <-> wedge-local, including the breathing offset
export function bisector(k) { const th = thetaOf(k); return [Math.sin(th), 0, -Math.cos(th)]; }

// u = unrolled angle in degrees (0 at the 5 a.m. bisector, increasing clockwise)
export function unrolledToWorld(u, r, y, t, out) {
  const kf = Math.floor((u + 7.5) / 15);
  const phi = u - kf * 15;
  const k = ((kf % 24) + 24) % 24;
  const d = breathe(t);
  let bx = Math.sin(thetaOf(k)), bz = -Math.cos(thetaOf(k));
  const a = Math.abs(phi);
  if (a > 4.5) {
    const k2 = (k + (phi > 0 ? 1 : 23)) % 24;
    const w = smooth(4.5, 10.5, a);
    bx = lerp(bx, Math.sin(thetaOf(k2)), w);
    bz = lerp(bz, -Math.cos(thetaOf(k2)), w);
  }
  const ur = u * D2R;
  out = out || [0, 0, 0];
  out[0] = r * Math.sin(ur) + d * bx;
  out[1] = y;
  out[2] = -r * Math.cos(ur) + d * bz;
  return out;
}

export function localToWorld(k, x, y, z, t) {
  const th = thetaOf(k);
  const c = Math.cos(th), s = Math.sin(th);
  const d = breathe(t);
  return [x * c - z * s + d * s, y, x * s + z * c - d * c];
}
export function worldToLocal(k, wx, wy, wz, t) {
  const th = thetaOf(k);
  const c = Math.cos(th), s = Math.sin(th);
  const d = breathe(t);
  const x = wx - d * s, z = wz + d * c;
  return [x * c + z * s, wy, -x * s + z * c];
}
export function wedgeAt(wx, wz) {
  const a = Math.atan2(wx, -wz) / (15 * D2R);
  return ((Math.round(a) % 24) + 24) % 24;
}

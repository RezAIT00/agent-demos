import { sat, clamp, smooth, lerp, noise2, fbm, ridged, Line, boxSD, curveFn, ellSD, segDist } from '../lib/math.js';
import { paint, flatten, halfWidth } from './common.js';

export const A = { red: 0, rock: 1, grass: 2, pave: 3, road: 4, sand: 5, lawn: 6, iron: 7 };

export const SEA = 0.8;
export const BRIDGE = { z: -188, x0: 1571, x1: 2074, deck: 50, top: 132 };
export const OPERA = { x: 1648, z: 112, len: 182, wid: 118, podium: 9.5 };
export const QUAY = { x: 1522, z0: -122, z1: 6 };
export const ULURU = { x: 566, z: -4, a: 152, b: 82, h: 70 };
export const CBD = { x0: 1262, x1: 1492, z0: -430, z1: 330 };
export const BOTANIC = { z0: 190, z1: 440 };
export const WINDMILL = { x: 792, z: -176 };
export const CAMPFIRE = { x: 746, z: 96 };
export const STATION = { x: 812, z: -150 };

// city-side shoreline x(z) and north-shore x(z)
export const shoreCity = curveFn([
  [-900, 1560], [-620, 1598], [-460, 1556], [-330, 1600], [-240, 1570], [-188, 1578], [-136, 1566], [-122, 1504], [-6, 1500], [10, 1564], [52, 1560], [66, 1726],
  [90, 1744], [138, 1744], [164, 1720], [180, 1600], [196, 1556], [260, 1530], [330, 1600], [420, 1636], [520, 1588], [640, 1610], [900, 1590],
].map((p) => [p[0], p[1]]));
export const shoreNorth = curveFn([
  [-900, 2020], [-600, 2052], [-420, 2016], [-300, 2070], [-188, 2058], [-80, 2078], [40, 2020], [160, 2062], [300, 2028], [420, 2076], [560, 2040], [700, 2000], [900, 2000],
]);

export const isWater = (x, z) => x > shoreCity(z) && x < shoreNorth(z);

export const rimChannel = new Line([[2010, 470, SEA, 30], [2070, 498, SEA, 24], [2130, 520, SEA, 24], [2180, 540, SEA, 30]], { step: 5, reach: 80 });

export const outbackRoad = new Line([[968, -250], [880, -268], [780, -240], [700, -150], [668, -40], [690, 74], [770, 164], [872, 222], [952, 208], [1000, 130], [1006, -20], [1010, -150]], { step: 6, reach: 40, closed: true });
export const highway = new Line([[960, -2], [1050, 6], [1180, -4], [1262, 0], [1370, 6], [1470, 0], [1498, -40]], { step: 5, reach: 30 });
export const cityStreets = [];
(() => {
  for (let x = 1284; x <= 1470; x += 62) cityStreets.push(new Line([[x, CBD.z0 + 8], [x + 4, -150], [x, 0], [x - 3, 160], [x, CBD.z1 - 8]], { step: 6, reach: 22 }));
  for (let z = -372; z <= 300; z += 96) cityStreets.push(new Line([[CBD.x0 - 8, z], [1350, z + 4], [1440, z - 3], [1500, z]], { step: 6, reach: 22 }));
})();
export const suburbStreets = [];
(() => {
  for (let x = 1050; x <= 1220; x += 56) suburbStreets.push(new Line([[x, -360], [x + 10, -180], [x - 8, 0], [x + 6, 180], [x, 360]], { step: 6, reach: 22 }));
  // the neighbourhoods either side of the centre, running down toward the water
  suburbStreets.push(new Line([[1236, -440], [1320, -446], [1420, -440], [1500, -448]], { step: 6, reach: 22 }));
  suburbStreets.push(new Line([[1280, -548], [1380, -552], [1460, -544], [1520, -550]], { step: 6, reach: 22 }));
  suburbStreets.push(new Line([[1400, -600], [1404, -520], [1396, -440]], { step: 6, reach: 22 }));
  suburbStreets.push(new Line([[1236, 428], [1320, 436], [1420, 430], [1468, 436]], { step: 6, reach: 22 }));
  suburbStreets.push(new Line([[1260, 556], [1360, 560], [1470, 552], [1540, 560]], { step: 6, reach: 22 }));
  suburbStreets.push(new Line([[1404, 600], [1398, 520], [1406, 430]], { step: 6, reach: 22 }));
})();

export function uluruDist(x, z) {
  const ang = Math.atan2((z - ULURU.z) / ULURU.b, (x - ULURU.x) / ULURU.a);
  const k = 1 + 0.1 * noise2(Math.cos(ang) * 2.2, Math.sin(ang) * 2.2 + 4) + 0.04 * noise2(Math.cos(ang) * 9, Math.sin(ang) * 9);
  return ellSD(x, z, ULURU.x, ULURU.z, ULURU.a * k, ULURU.b * k);
}

export function australiaTerrain(x, z, o) {
  const m = o.m;
  m.fill(0); m[A.red] = 1;
  o.g = 0.18;
  // red outback with low dunes
  const wx = x + noise2(x * 0.006, z * 0.006) * 30;
  const duneRow = Math.pow(Math.abs(Math.sin(wx * 0.048 + noise2(z * 0.008, x * 0.004) * 2.2)), 3);
  let h = 6.2 + fbm(x * 0.0055, z * 0.0055, 4) * 2.2 + duneRow * 1.5 * smooth(960, 840, x) * smooth(100, 300, x);
  const inner = smooth(360, 190, x);
  h += inner * ridged(x * 0.016, z * 0.016, 4) * 22;
  o.h = h;
  if (inner > 0) paint(o, A.rock, inner * 0.8);
  const stony = smooth(0.18, 0.36, fbm(x * 0.017 + 8, z * 0.017, 4));
  paint(o, A.rock, stony * 0.5 * smooth(1000, 880, x));
  // iron-rich gibber patches
  paint(o, A.iron, smooth(0.28, 0.45, fbm(x * 0.012 - 5, z * 0.012 + 3, 3)) * 0.6 * smooth(1000, 880, x));
  // claypan near the windmill
  {
    const d = Math.hypot(x - WINDMILL.x, z - WINDMILL.z);
    if (d < 42) { flatten(o, 6.0, smooth(42, 18, d)); paint(o, A.sand, smooth(34, 16, d)); o.g *= smooth(10, 30, d); }
  }
  // Uluru's apron of grass and gravel
  {
    const d = uluruDist(x, z);
    if (d < 60) {
      flatten(o, 6.4 + 1.6 * smooth(20, 0, d), smooth(60, 20, d));
      paint(o, A.grass, smooth(46, 10, d) * smooth(2, 12, d) * 0.55);
      if (d < 30 && d > 0) o.g = 0.55;
      if (d <= 2) { paint(o, A.rock, 1); o.g = 0; }
    }
  }
  // suburbs
  const sub = smooth(985, 1060, x);
  if (sub > 0) {
    flatten(o, 6.0 + fbm(x * 0.007, z * 0.007, 3) * 1.8, sub);
    paint(o, A.lawn, sub * 0.9);
    o.g = lerp(o.g, 0.55, sub);
  }
  // central business district
  {
    const sd = boxSD(x, z, (CBD.x0 + 1560) / 2, (CBD.z0 + CBD.z1) / 2, (1560 - CBD.x0) / 2, (CBD.z1 - CBD.z0) / 2, 18);
    if (sd < 14) {
      flatten(o, 5.4, smooth(14, 0, sd));
      if (sd < 0) { paint(o, A.pave, smooth(0, -8, sd)); o.g *= smooth(-8, 0, sd); }
    }
  }
  // botanic gardens
  {
    const sd = boxSD(x, z, 1500, (BOTANIC.z0 + BOTANIC.z1) / 2, 80, (BOTANIC.z1 - BOTANIC.z0) / 2, 30);
    if (sd < 16) {
      flatten(o, 4.6 + fbm(x * 0.02, z * 0.02, 3) * 1.4, smooth(16, 0, sd));
      if (sd < 0) {
        paint(o, A.lawn, 1);
        o.g = 0.5;
        const walk = Math.abs(noise2(x * 0.022, z * 0.022));
        if (walk < 0.07) { paint(o, A.pave, 0.9); o.g = 0; }
      }
    }
  }
  // north shore hills
  const xn = shoreNorth(z);
  if (x > xn - 4) {
    const rise = smooth(xn + 3, xn + 60, x);
    o.h = 3.4 + rise * (8 + 9 * fbm(x * 0.011, z * 0.011, 3));
    m.fill(0); m[A.lawn] = 1;
    o.g = 0.5;
    if (Math.abs(x - xn - 12) < 3.4) { paint(o, A.pave, 1); o.g = 0; }
  }
  // quay promenade along the city shore
  const xc = shoreCity(z);
  if (x > xc - 18 && x <= xc + 0.5 && x > 1450) {
    o.h = lerp(o.h, 3.4, smooth(xc - 18, xc - 12, x));
    paint(o, A.pave, smooth(xc - 18, xc - 12, x));
    o.g *= smooth(xc - 8, xc - 18, x);
  }
  // the Opera House stands on a flat paved point
  {
    const sd = boxSD(x, z, 1632, OPERA.z, 104, 62, 6);
    if (sd < 8 && x <= xc + 0.5) {
      o.h = lerp(o.h, 3.4, smooth(8, 0, sd));
      if (sd < 0) { paint(o, A.pave, 1); o.g = 0; }
    }
  }
  // the forecourt steps down evenly from the city to the water
  {
    const k = smooth(38, 52, z) * smooth(192, 176, z) * smooth(1474, 1490, x);
    if (k > 0 && x <= xc + 0.5 && x < 1562) {
      o.h = lerp(o.h, lerp(5.4, 3.4, smooth(1494, 1524, x)), k);
      if (k > 0.5) { paint(o, A.pave, 1); o.g = 0; }
    }
  }
  // harbour water: steep stone walls on the city side, rocky shores to the north
  if (x > xc && x < xn) {
    const dc = x - xc, dn = xn - x;
    // measure the true distance to land across z as well, for the quay inlet
    let edge = Math.min(dc, dn);
    for (const dz of [-14, -7, 7, 14]) {
      if (x <= shoreCity(z + dz) || x >= shoreNorth(z + dz)) edge = Math.min(edge, Math.abs(dz));
    }
    const depth = Math.min(30, 3 + edge * 0.7);
    o.h = SEA - depth + fbm(x * 0.03, z * 0.03, 3) * 1.8;
    // a sand shoal just inside the glass carries the wreck up into view
    const dA = z + x * 0.41421356;
    if (dA < 30) o.h += 6.5 * smooth(1.5, 7.5, dA) * smooth(26, 11, dA) * smooth(34, 15, Math.abs(x - 1822));
    paint(o, A.sand, 1);
    o.g = 0;
  } else {
    // keep land a little above the water near the shore
    if (x > xc - 40 && x < xn + 40 && o.h < SEA + 1.6) o.h = SEA + 1.6;
  }
  // a channel spilling over the rim
  {
    const n = rimChannel.near(x, z);
    if (n.d < n.w * 0.5) { o.h = Math.min(o.h, SEA - 4); paint(o, A.sand, 1); o.g = 0; }
    else if (n.d < n.w * 0.5 + 8) o.h = Math.min(o.h, lerp(SEA, o.h, smooth(n.w * 0.5, n.w * 0.5 + 8, n.d)));
  }
  // roads
  {
    const r = outbackRoad.near(x, z);
    if (r.d < 7) {
      o.h = lerp(o.h, 6.4, smooth(7, 4, r.d));
      if (r.d < 4.4) { paint(o, A.road, 1); o.g = 0; }
      else paint(o, A.red, smooth(6, 4.4, r.d));
    }
    const h2 = highway.near(x, z);
    if (h2.d < 6) { paint(o, A.road, smooth(6, 4.6, h2.d)); o.g = 0; o.h = lerp(o.h, 5.8, smooth(9, 5, h2.d)); }
    if (x > CBD.x0 - 12 && x < 1505) {
      for (const s of cityStreets) {
        const n = s.near(x, z);
        if (n.d < 7) { paint(o, A.road, smooth(7, 6, n.d)); }
      }
    }
    if (x > 1030 && x < 1560 && (x < 1250 || Math.abs(z) > 400)) {
      for (const s of suburbStreets) {
        const n = s.near(x, z);
        if (n.d < 4.6) { paint(o, A.road, smooth(4.6, 3.6, n.d)); o.g *= smooth(3.6, 4.6, n.d); }
      }
    }
  }
}

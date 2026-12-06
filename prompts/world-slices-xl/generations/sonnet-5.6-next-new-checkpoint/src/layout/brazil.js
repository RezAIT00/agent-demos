import { sat, clamp, smooth, lerp, noise2, fbm, ridged, Line, boxSD, curveFn, ellSD, densify } from '../lib/math.js';
import { paint, flatten, halfWidth } from './common.js';

export const B = { forest: 0, grass: 1, sand: 2, granite: 3, soil: 4, pave: 5, reef: 6, road: 7 };

export const SEA = 0.6;
// sea lies where z > coast(x)
export const coast = curveFn([[600, 330], [720, 276], [860, 190], [1000, 116], [1150, 74], [1320, 72], [1470, 108], [1590, 178], [1690, 286], [1780, 330], [1900, 258], [2010, 128], [2120, 92], [2230, 80]]);

export const CORCOVADO = { x: 1862, z: -372, r: 340, h: 292 };
export const FAVELA = { x: 1362, z: -318, r: 196, h: 86 };
export const URCA = { x: 1772, z: 372, rx: 78, rz: 66, h: 112 };
export const SUGARLOAF = { x: 1996, z: 432, rx: 92, rz: 74, h: 224 };
export const CABLE_CITY = { x: 1648, z: 150, y: 10 };
export const CITY = { x0: 905, x1: 1560 };
export const BEACH = { x0: 800, x1: 1610, sand: 64, walk: 15, avenue: 23 };
export const REEF = { x: 1252, z: 488 };

export const beachLine = new Line((() => {
  const pts = [];
  for (let x = 760; x <= 1660; x += 40) pts.push([x, coast(x)]);
  return pts;
})(), { step: 4, reach: 340 });

// inland offset polyline of the shoreline (avenue, promenade routes)
export function shoreOffset(off, x0 = 840, x1 = 1580, step = 30) {
  const pts = [];
  for (let x = x0; x <= x1; x += step) {
    const c = coast(x), c2 = coast(x + 4), c1 = coast(x - 4);
    const slope = (c2 - c1) / 8;
    const k = 1 / Math.hypot(1, slope);
    pts.push([x + slope * k * off, c - k * off]);
  }
  return pts;
}

export const hillRoads = [
  new Line([[1090, -150], [1190, -208], [1262, -214], [1330, -230], [1420, -226], [1480, -280], [1560, -300]], { step: 5, reach: 24 }),
  new Line([[1560, -300], [1640, -250], [1700, -300], [1690, -380], [1760, -440], [1850, -462], [1935, -420], [1940, -352], [1900, -336]], { step: 5, reach: 24 }),
];

// signed distance inland of the sea (positive on land)
export function inlandDist(x, z) {
  if (x < 600) return 400;
  const n = beachLine.near(x, z);
  if (x >= 800 && x <= 1620 && n.d < 330) return z < coast(x) ? n.d : -n.d;
  return coast(x) - z;
}

export function domeHill(x, z, H) {
  const d = Math.hypot(x - H.x, z - H.z) * (1 + 0.18 * noise2(x * 0.01, z * 0.01) + 0.05 * noise2(x * 0.045, z * 0.045));
  if (d >= H.r) return 0;
  const u = d / H.r;
  return H.h * Math.pow(1 - u * u, 1.55);
}

export function corcovadoHeight(x, z) {
  const dx = x - CORCOVADO.x, dz = z - CORCOVADO.z;
  const d0 = Math.hypot(dx, dz);
  if (d0 >= CORCOVADO.r) return 0;
  // steeper toward the sea (+z), long forested shoulders elsewhere
  const ang = Math.atan2(dz, dx);
  const stretch = 1 + 0.42 * Math.max(0, Math.sin(ang)) - 0.1 * Math.max(0, -Math.sin(ang));
  const d = d0 * stretch * (1 + 0.12 * noise2(x * 0.012, z * 0.012));
  const u = sat(d / CORCOVADO.r);
  let h = CORCOVADO.h * (0.5 * Math.pow(1 - u, 1.5) + 0.5 * Math.exp(-u * u * 13));
  h *= smooth(1, 0.86, u) * 0.12 + 0.88;
  h += ridged(x * 0.017, z * 0.017, 4) * 26 * smooth(0.05, 0.3, u) * (1 - u);
  // flat summit terrace
  if (d0 < 26) h = lerp(h, CORCOVADO.h - 6, smooth(26, 14, d0));
  return Math.max(0, h);
}

export function brazilTerrain(x, z, o) {
  const m = o.m;
  m.fill(0); m[B.forest] = 1;
  o.g = 0.45;
  const sd = inlandDist(x, z);
  let h = 5 + fbm(x * 0.0055, z * 0.0055, 4) * 4;
  // inner rainforest hills
  const inner = smooth(980, 760, x);
  // rounded forested domes, with only a low ridge line running through them
  const roll = Math.max(0, fbm(x * 0.0041 + 3.1, z * 0.0041, 3) + 0.55);
  h += inner * (ridged(x * 0.0058, z * 0.0058, 3) * 22 + roll * 42) * smooth(60, 240, x) * smooth(-10, 150, sd);
  o.h = h;

  const fav = domeHill(x, z, FAVELA);
  if (fav > 0) o.h = Math.max(o.h, 5 + fav + fbm(x * 0.05, z * 0.05, 3) * 2.4 * sat(fav / 20));
  const cor = corcovadoHeight(x, z);
  if (cor > 0) {
    o.h = Math.max(o.h, 5 + cor);
    const dx = x - CORCOVADO.x, dz = z - CORCOVADO.z;
    const ang = Math.atan2(dz, dx);
    const bare = smooth(0.25, 0.75, Math.sin(ang) + noise2(x * 0.025, z * 0.025) * 0.6) * smooth(70, 130, cor) * smooth(CORCOVADO.h - 8, CORCOVADO.h - 30, cor);
    const top = smooth(CORCOVADO.h - 70, CORCOVADO.h - 24, cor);
    const g = sat(Math.max(bare, top * (0.35 + 0.65 * smooth(-0.2, 0.3, noise2(x * 0.05, z * 0.05)))));
    if (g > 0) { paint(o, B.granite, g); o.g *= 1 - g; }
  }
  // wooded ridges behind the city
  {
    const ridge = smooth(260, 380, sd) * smooth(780, 940, x) * smooth(1640, 1480, x) * (1 - smooth(0, 16, fav));
    if (ridge > 0) o.h += ridge * ridged(x * 0.009 + 5, z * 0.009, 4) * 44;
  }
  // trodden earth and concrete under the hillside houses
  if (fav > 1) {
    const w = smooth(1, 16, fav);
    paint(o, B.soil, w * 0.62);
    paint(o, B.pave, w * 0.1);
    o.g *= 1 - 0.6 * w;
  }
  // flat city strip behind the beach
  {
    const cityW = smooth(300, 232, sd) * smooth(CITY.x0 - 60, CITY.x0 + 20, x) * smooth(CITY.x1 + 80, CITY.x1 - 10, x);
    if (cityW > 0 && sd > 0) {
      flatten(o, 4.2, cityW);
      paint(o, B.pave, cityW);
      o.g *= 1 - cityW;
    }
  }
  // beach, promenade, avenue
  const beachZone = x > BEACH.x0 - 30 && x < BEACH.x1 + 40;
  if (sd < 130) {
    const bw = smooth(BEACH.x0 - 90, BEACH.x0 + 10, x) * smooth(BEACH.x1 + 80, BEACH.x1, x);
    const sandH = SEA - 0.15 + Math.max(0, sd) * 0.043 + noise2(x * 0.09, z * 0.09) * 0.07 * sat(sd / 20);
    if (bw > 0 && sd > 0) {
      if (sd < BEACH.sand) {
        o.h = lerp(o.h, sandH, bw);
        paint(o, B.sand, bw);
        o.g *= 1 - bw;
      } else if (sd < BEACH.sand + BEACH.walk + BEACH.avenue + 8) {
        const w = bw * smooth(BEACH.sand + BEACH.walk + BEACH.avenue + 8, BEACH.sand + BEACH.walk + BEACH.avenue, sd);
        o.h = lerp(o.h, 3.9, w);
        paint(o, sd < BEACH.sand + BEACH.walk ? B.pave : B.road, w);
        o.g *= 1 - w;
      }
    }
    if (bw < 1 && sd > 0 && sd < 26) {
      // rocky natural shore
      const w = (1 - bw) * smooth(26, 8, sd);
      o.h = lerp(o.h, Math.min(o.h, SEA + sd * 0.35 + fbm(x * 0.07, z * 0.07, 3) * 1.6), w);
      paint(o, B.granite, w);
      o.g *= 1 - w;
    }
  }
  // rock bases of Urca and Sugarloaf (the domes themselves are meshes)
  for (const M of [URCA, SUGARLOAF]) {
    const d = ellSD(x, z, M.x, M.z, M.rx, M.rz) + noise2(x * 0.03, z * 0.03) * 9;
    if (d < 42) {
      const base = d < 0 ? 15 + 9 * smooth(0, -60, d) : lerp(SEA - 2, 15, smooth(36, 0, d));
      if (base > o.h || sd < 10) {
        o.h = Math.max(o.h, base);
        paint(o, B.forest, smooth(34, 18, d));
        paint(o, B.granite, smooth(6, 18, d) * smooth(40, 26, d));
        o.g = 0.2;
      }
    }
  }
  // the neck joining Urca to Sugarloaf and the mainland
  {
    const necks = [[CABLE_CITY.x, CABLE_CITY.z - 6, URCA.x - 40, URCA.z - 50], [URCA.x + 50, URCA.z + 12, SUGARLOAF.x - 60, SUGARLOAF.z - 10]];
    for (const [ax, az, bx, bz] of necks) {
      const vx = bx - ax, vz = bz - az;
      const t = sat(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz));
      const d = Math.hypot(x - ax - vx * t, z - az - vz * t) + noise2(x * 0.04, z * 0.04) * 6;
      if (d < 32) {
        const nh = lerp(SEA - 1, 8.5, smooth(32, 12, d));
        if (nh > o.h) { o.h = nh; paint(o, B.forest, smooth(22, 14, d)); paint(o, B.granite, smooth(14, 22, d)); o.g = 0.25; }
      }
    }
  }
  // cable station pad
  {
    const d = Math.hypot(x - CABLE_CITY.x, z - CABLE_CITY.z);
    if (d < 30) { flatten(o, CABLE_CITY.y, smooth(30, 16, d)); if (d < 17) { paint(o, B.pave, 1); o.g = 0; } }
  }
  // sea floor
  {
    const onLandBase = ellSD(x, z, URCA.x, URCA.z, URCA.rx, URCA.rz) < 36 || ellSD(x, z, SUGARLOAF.x, SUGARLOAF.z, SUGARLOAF.rx, SUGARLOAF.rz) < 36 || o.h > 7.5 && sd > -90 && x > 1620;
    if (sd <= 0 && !onLandBase) {
      const depth = Math.min(58, -sd * 0.16 + smooth(40, 220, -sd) * 24);
      o.h = SEA - 0.25 - depth + fbm(x * 0.025, z * 0.025, 4) * 2.6 * smooth(5, 40, -sd);
      // a rocky apron around the domes so their bases don't end in a wall
      const dm = Math.min(ellSD(x, z, URCA.x, URCA.z, URCA.rx, URCA.rz), ellSD(x, z, SUGARLOAF.x, SUGARLOAF.z, SUGARLOAF.rx, SUGARLOAF.rz)) + noise2(x * 0.05, z * 0.05) * 8;
      if (dm < 86) o.h = lerp(o.h, Math.max(o.h, SEA - 2.2 + fbm(x * 0.12, z * 0.12, 3) * 2.2), smooth(86, 38, dm));
      // a coral shelf running out to the cut face, shallow enough to see into
      const rd = Math.hypot((x - REEF.x) * 0.55, z - REEF.z);
      if (rd < 150) {
        const w = smooth(150, 62, rd);
        o.h = lerp(o.h, SEA - 23 + fbm(x * 0.03, z * 0.03, 3) * 3, w);
        o.h += w * ridged(x * 0.07, z * 0.07, 3) * 7;
        paint(o, B.reef, 1);
      } else paint(o, B.reef, smooth(0, -30, sd));
      paint(o, B.sand, 1 - smooth(-6, -45, sd));
      o.g = 0;
    }
  }
  // winding roads up the hills
  for (const r of hillRoads) {
    const n = r.near(x, z);
    if (n.d < 5 && sd > 20) { paint(o, B.road, smooth(4.2, 2.8, n.d)); o.g *= smooth(3, 5, n.d); }
  }
  // football pitches and small plazas
  {
    const sd1 = boxSD(x, z, 1015, -90, 34, 22, 3);
    if (sd1 < 10) { flatten(o, 6, smooth(10, 0, sd1)); if (sd1 < 0) { paint(o, B.grass, 1); o.g = 0.15; } }
  }
}

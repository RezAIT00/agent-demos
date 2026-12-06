import { sat, clamp, smooth, lerp, noise2, fbm, ridged, worley, Line, boxSD, catmull } from '../lib/math.js';
import { paint, flatten, halfWidth } from './common.js';

export const U = { soil: 0, scrub: 1, rock: 2, sand: 3, trail: 4, pave: 5, talus: 6, wet: 7 };

export const RIM_Y = 42;
export const RIVER_Y = -184;

export const colorado = new Line([
  [70, 0, RIVER_Y + 16, 14], [260, -6, RIVER_Y + 12, 18], [470, 42, RIVER_Y + 9, 22], [700, -42, RIVER_Y + 7, 26], [952, 20, RIVER_Y + 5, 28],
  [1150, -64, RIVER_Y + 3.6, 30], [1352, -22, RIVER_Y + 2.6, 34], [1530, 66, RIVER_Y + 1.6, 36], [1730, 40, RIVER_Y + 0.8, 34],
  [1940, -58, RIVER_Y, 36], [2080, -26, RIVER_Y - 0.6, 40], [2230, -30, RIVER_Y - 1.2, 44],
], { step: 6, reach: 460 });

// wall profile: [distance from the river centre line, height]
const PROFILE = [
  [0, -192], [18, -186], [30, -178], [34, -176], [39, -150], [46, -147], [86, -122], [92, -121], [97, -82], [108, -78], [113, -66],
  [122, -62], [126, -46], [138, -42], [142, -30], [166, -12], [171, -10], [176, 17], [188, 24], [192, 26], [195, 40], [202, 42], [400, 42],
];
export function profile(d) {
  if (d <= 0) return PROFILE[0][1];
  for (let i = 1; i < PROFILE.length; i++) {
    const b = PROFILE[i];
    if (d <= b[0]) {
      const a = PROFILE[i - 1];
      return lerp(a[1], b[1], (d - a[0]) / (b[0] - a[0]));
    }
  }
  return RIM_Y;
}

// isolated buttes and mesas standing inside the canyon: [x, z, radius, topY]
export const BUTTES = [
  [884, -108, 62, 2], [1012, 152, 46, -34], [1214, 102, 52, -14], [1650, -178, 74, 20], [1802, 164, 56, -6], [1996, 108, 48, 12], [620, 100, 34, -40], [1436, -192, 40, -58],
];

export const WATCHTOWER = { x: 1520, z: 262 };
export const OVERLOOK = { x: 1388, z: 190 };
export const LODGE = { x: 1296, z: 342 };
export const CAMP = { x: 1612, s: 0 };

export const rimRoad = new Line([[500, 175], [760, 262], [1000, 305], [1180, 330], [1296, 312], [1420, 300], [1496, 290], [1620, 300], [1800, 336], [1980, 380]], { step: 5, reach: 24 });
export const rimPath = new Line([[1240, 262], [1330, 226], [1378, 200], [1420, 232], [1470, 244], [1510, 252]], { step: 3, reach: 20 });

// canyon half width scale: narrower toward the tip
const widthScale = (x) => lerp(0.36, 1.0, smooth(150, 860, x));

export function canyonBase(x, z) {
  const n = colorado.near(x, z);
  let d = n.d > 1e8 ? 400 : n.d;
  const k = widthScale(x);
  // buttresses, alcoves and side canyons
  const warp = fbm(x * 0.0092, z * 0.0092, 3) * 44 + noise2(x * 0.029, z * 0.029) * 6.5 + noise2(x * 0.1, z * 0.1) * 0.8;
  const sideA = ridged(x * 0.0063 + 11, z * 0.0028, 2);
  const side = smooth(0.6, 0.98, sideA) * 104;
  const spur = smooth(0.56, 0.92, ridged(x * 0.012 - 4, z * 0.006, 2)) * 21;
  const nearRiver = smooth(20, 70, d);
  // the water's edge wanders: coves, gravel points and fallen blocks, not two ruled lines
  const ragged = (noise2(x * 0.034 + 7, z * 0.034) * 7.5 + noise2(x * 0.093, z * 0.093 - 3) * 3.2 + noise2(x * 0.27, z * 0.27) * 1.1) * (1 - nearRiver);
  const de = Math.max(0, d / k + ragged + (warp - side + spur * 0.6) * nearRiver);
  return { h: profile(de), de, d, n, side, k };
}

export function butteHeight(x, z) {
  let best = -1e9;
  for (let i = 0; i < BUTTES.length; i++) {
    const b = BUTTES[i];
    const dx = x - b[0], dz = z - b[1];
    if (Math.abs(dx) > b[2] * 2.6 || Math.abs(dz) > b[2] * 2.6) continue;
    const ang = Math.atan2(dz, dx);
    const d = Math.hypot(dx, dz) * (1 + 0.24 * noise2(Math.cos(ang) * 2.4 + i * 7, Math.sin(ang) * 2.4) + 0.09 * noise2(x * 0.06, z * 0.06));
    // map distance from the butte centre onto the same strata staircase
    const core = b[2] * 0.34;
    const u = (d - core) / (b[2] * 1.7);
    if (u > 1) continue;
    const topY = b[3];
    // equivalent canyon distance: find where the profile reaches topY, then walk outwards-in
    let dTop = 0;
    for (let j = 1; j < PROFILE.length; j++) if (PROFILE[j][1] >= topY) { const a = PROFILE[j - 1], c = PROFILE[j]; dTop = lerp(a[0], c[0], (topY - a[1]) / (c[1] - a[1] || 1)); break; }
    const h = u <= 0 ? topY + noise2(x * 0.08, z * 0.08) * 1.4 : profile(dTop * (1 - u));
    if (h > best) best = h;
  }
  return best;
}

// switchback trail from the rim to the river
export const trail = (() => {
  const pts = [];
  const legs = 11;
  const top = { x: 1470, z: 244 };
  pts.push([top.x, top.z, RIM_Y + 0.2]);
  for (let i = 0; i <= legs; i++) {
    const f = (i + 0.35) / (legs + 0.7);
    const y = lerp(RIM_Y - 3, RIVER_Y + 4.5, f);
    const x = i % 2 === 0 ? 1424 + i * 2.5 : 1536 + i * 2.2;
    // find the wall distance where the natural height matches this elevation (+z side)
    let zz = colorado.near(x, 40).d < 1e8 ? 0 : 0;
    const n0 = colorado.near(x, 60);
    const cz = n0.pz;
    let lo = 8, hi = 260;
    for (let k = 0; k < 28; k++) {
      const m = (lo + hi) / 2;
      const hh = canyonBase(x, cz + m).h;
      if (hh > y) hi = m; else lo = m;
    }
    zz = cz + (lo + hi) / 2;
    pts.push([x, zz, y]);
  }
  // keep legs from crossing each other: z only descends toward the river
  for (let i = 2; i < 11; i++) pts[i][1] = Math.min(pts[i][1], pts[i - 1][1] - 6);
  // the last descent is laid by hand: along the platform, down the inner gorge and out onto
  // the flat beside the sandbar, always well clear of the water
  pts.length = 11;
  pts.push([1500, 112, -148], [1530, 106, -160], [1556, 103, -172], [1584, 99, -180], [1590, 94, RIVER_Y + 2.7]);
  return new Line(pts, { step: 3, reach: 40 });
})();

// sandbar camp beside the river
export const SANDBAR = (() => {
  const n = colorado.near(1612, 60);
  return { x: n.px, z: n.pz + n.w * 0.5 + 9, y: n.y + 1.1, tx: n.tx, tz: n.tz };
})();

export const RAPIDS = [[1180, 40], [1420, 52], [1668, 44]].map(([x, z]) => { const n = colorado.near(x, z); return { x: n.px, z: n.pz, y: n.y, s: n.s }; });

export function usaTerrain(x, z, o) {
  const m = o.m;
  m.fill(0); m[U.soil] = 1;
  o.g = 0.32;
  const c = canyonBase(x, z);
  let plateau = RIM_Y + fbm(x * 0.0046, z * 0.0046, 4) * 5 + noise2(x * 0.05, z * 0.05) * 0.45;
  const innerR = smooth(380, 150, x);
  plateau += innerR * ridged(x * 0.014, z * 0.014, 4) * 24;
  // little mesas on the plateau away from the canyon
  {
    const mm = fbm(x * 0.0036 + 20, z * 0.0036, 3);
    const away = smooth(250, 330, c.de * c.k) * smooth(16, 46, rimRoad.near(x, z).d);
    plateau += smooth(0.24, 0.33, mm) * 13 * away + smooth(0.4, 0.5, mm) * 8 * away;
  }
  let h = c.h >= RIM_Y - 0.01 ? plateau : c.h + (c.h > 24 ? (plateau - RIM_Y) * smooth(24, RIM_Y, c.h) : 0);
  const bt = butteHeight(x, z);
  let isButte = false;
  if (bt > h) { h = bt; isButte = true; }
  // the rim path keeps to a spine of solid rock out to the overlook
  {
    const sp = rimPath.near(x, z).d;
    const od = Math.hypot(x - OVERLOOK.x, (z - OVERLOOK.z) * 0.62);
    const w = Math.max(smooth(17, 8, sp + noise2(x * 0.09, z * 0.09) * 3), smooth(21, 14, od + noise2(x * 0.11, z * 0.11) * 2.5));
    if (w > 0 && h < RIM_Y) h = lerp(h, RIM_Y, w);
  }
  // strata benches carry small relief
  const detail = fbm(x * 0.06, z * 0.06, 3) * 1.5 + ridged(x * 0.03, z * 0.12, 2) * 1.1 - 0.5;
  const wall = smooth(RIVER_Y + 4, RIVER_Y + 16, h) * smooth(RIM_Y + 0.5, RIM_Y - 4, h);
  h += detail * wall * 1.6;
  o.h = h;

  if (wall > 0.02 || h < RIVER_Y + 8) {
    paint(o, U.rock, sat(wall * 1.5 + (h < RIM_Y - 3 ? 1 : 0)));
    o.g *= 1 - wall;
    if (h < RIM_Y - 4) o.g = 0.04;
  }
  const scrubN = fbm(x * 0.014 - 9, z * 0.014 + 2, 3);
  if (h > RIM_Y - 3) {
    paint(o, U.scrub, smooth(-0.12, 0.2, scrubN) * 0.75);
    o.g *= 0.5 + smooth(-0.3, 0.3, scrubN);
    // bare limestone along the very edge
    const lip = smooth(236, 196, c.de * c.k);
    if (lip > 0) { paint(o, U.rock, lip * 0.8); o.g *= 1 - lip * 0.8; }
  }
  // gully floors collect talus
  if (isButte === false && c.side > 20 && h < RIM_Y - 20) paint(o, U.talus, smooth(20, 70, c.side) * 0.6);

  // river channel, sandbars, wet rocks
  const n = colorado.near(x, z);
  if (n.d < 80) {
    const half = n.w * 0.5 * (1 + noise2(x * 0.041, z * 0.041 + 11) * 0.17 + noise2(x * 0.13 - 5, z * 0.13) * 0.08);
    const level = n.y;
    if (n.d < half) {
      const u = n.d / half;
      o.h = level - 0.6 - 3.4 * (1 - u * u * u);
      for (const r of RAPIDS) {
        const dr = Math.hypot(x - r.x, z - r.z);
        if (dr < 52) {
          const wr = worley(x * 0.16, z * 0.16);
          o.h += smooth(52, 18, dr) * sat(0.75 - wr[0]) * 6.4;
        }
      }
      paint(o, U.wet, 1);
      o.g = 0;
    } else if (n.d < half + 24) {
      const t = smooth(half, half + 24, n.d);
      const bank = noise2(x * 0.075, z * 0.075) * 0.55 + noise2(x * 0.21, z * 0.21) * 0.18;
      const shore = level - 0.5 + t * 6 + noise2(x * 0.11, z * 0.11) * 0.8;
      o.h = Math.min(o.h, Math.max(shore, level - 0.5 + (n.d - half) * 0.12 + bank));
      paint(o, U.sand, smooth(half + 16, half + 5, n.d));
      paint(o, U.talus, smooth(half + 6, half + 16, n.d) * 0.7);
      paint(o, U.wet, smooth(half + 2.5, half, n.d));
      o.g = 0.06;
    }
  }
  // sandbar camp
  {
    const dx = x - SANDBAR.x, dz = z - SANDBAR.z;
    const u = dx * SANDBAR.tx + dz * SANDBAR.tz, v = -dx * SANDBAR.tz + dz * SANDBAR.tx;
    const d = Math.hypot(u / 40, v / 13);
    if (d < 1.5 && n.d > n.w * 0.5 - 1) {
      const w = smooth(1.5, 0.9, d);
      o.h = lerp(o.h, SANDBAR.y + noise2(x * 0.2, z * 0.2) * 0.12, w);
      paint(o, U.sand, w);
      o.g *= 1 - w;
    }
  }
  // rim facilities
  {
    const lsd = boxSD(x, z, LODGE.x, LODGE.z, 44, 30, 8);
    if (lsd < 18) { flatten(o, RIM_Y + 0.4, smooth(18, 0, lsd)); if (lsd < 0) { paint(o, U.soil, 0.8); o.g = 0.1; } }
    const park = boxSD(x, z, LODGE.x + 4, LODGE.z - 22, 34, 11, 2);
    if (park < 0) { paint(o, U.pave, 1); o.g = 0; }
    const wd = Math.hypot(x - WATCHTOWER.x, z - WATCHTOWER.z);
    if (wd < 22) { flatten(o, RIM_Y + 0.6, smooth(22, 11, wd)); if (wd < 13) { paint(o, U.rock, 0.7); o.g = 0.02; } }
    const od = Math.hypot(x - OVERLOOK.x, (z - OVERLOOK.z) * 0.62);
    if (od < 17) {
      o.h = lerp(o.h, RIM_Y + 0.3, smooth(17, 12, od));
      if (od < 15) { paint(o, U.rock, 0.9); o.g = 0; }
    }
  }
  {
    const r = rimRoad.near(x, z);
    if (r.d < 8 && o.h > RIM_Y - 8) {
      o.h = lerp(o.h, RIM_Y + 0.3, smooth(8, 4, r.d));
      if (r.d < 3.8) { paint(o, U.pave, 1); o.g = 0; }
    }
    const p = rimPath.near(x, z);
    if (p.d < 2.6 && o.h > RIM_Y - 6) { paint(o, U.trail, smooth(2.6, 1.6, p.d)); o.g *= smooth(1.5, 2.6, p.d); }
    const t = trail.near(x, z);
    if (t.d < 7.6) {
      const w = smooth(7.6, 2.2, t.d);
      o.h = lerp(o.h, t.y, w);
      if (t.d < 2.2) { paint(o, U.trail, 1); o.g = 0; } else if (t.d < 3.4) paint(o, U.talus, w * 0.5);
    }
  }
}

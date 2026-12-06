import { sat, clamp, smooth, lerp, noise2, fbm, ridged, Line, ellSD } from '../lib/math.js';
import { paint, flatten, carveRiver, halfWidth } from './common.js';

export const K = { savanna: 0, track: 1, rock: 2, mud: 3, green: 4, sand: 5, dust: 6, dark: 7 };

export const mara = new Line([
  [690, -300, 4.6, 24], [900, -224, 4.2, 28], [1180, -186, 3.8, 30], [1372, -92, 3.5, 36], [1366, 40, 3.4, 42], [1322, 164, 3.3, 34],
  [1420, 282, 3.1, 34], [1604, 380, 2.7, 30], [1850, 482, 2.3, 28], [2040, 570, 1.8, 28], [2128, 616, 1.2, 32],
], { step: 5, reach: 160 });

export const CROSSING = (() => { const n = mara.near(1372, 22); return { x: n.px, z: n.pz, y: n.y, s: n.s, tx: n.tx, tz: n.tz, w: n.w }; })();
export const HIPPO_POOL = (() => { const n = mara.near(1330, 190); return { x: n.px, z: n.pz, y: n.y }; })();
export const VILLAGE = { x: 1008, z: 46, r: 46 };
export const LIONS = { x: 1652, z: -146 };
export const VULTURE_TREE = { x: 1712, z: -76 };
export const ELEPHANTS = { x: 1556, z: 196 };
export const GIRAFFES = { x: 1742, z: 92 };
export const KOPJES = [{ x: 1916, z: -214, r: 34 }, { x: 880, z: 150, r: 24 }, { x: 1530, z: -330, r: 22 }];
export const WATERHOLE = { x: 1770, z: 214, r: 30, level: 7.2 };
export const BURROW = { x: 1004, y: -15 };    // in the +z cut face

export const safariTrack = new Line([
  [1470, -70], [1530, -150], [1620, -180], [1706, -140], [1734, -40], [1690, 34], [1606, 62], [1520, 40],
], { step: 5, reach: 30, closed: true });
export const villageTrack = new Line([[700, 10], [840, 60], [962, 52], [1060, 90], [1150, 70], [1240, 108], [1290, 62]], { step: 5, reach: 24 });

export function kenyaTerrain(x, z, o) {
  const m = o.m;
  m.fill(0); m[K.savanna] = 1;
  o.g = 1.0;
  let h = 9 + fbm(x * 0.0036, z * 0.0036, 4) * 5.5 + noise2(x * 0.03, z * 0.03) * 0.35;
  const inner = smooth(520, 200, x);
  h += inner * ridged(x * 0.011, z * 0.011, 4) * 40 * smooth(20, 90, x);
  // low rise toward the rim for a horizon
  h += smooth(1880, 2150, x) * 8 * (0.5 + 0.5 * fbm(x * 0.01, z * 0.01, 3));
  o.h = h;
  if (inner > 0) { paint(o, K.rock, inner * 0.6); o.g *= 1 - inner * 0.6; }
  const dry = fbm(x * 0.012 + 40, z * 0.012, 4);
  paint(o, K.dust, smooth(0.3, 0.5, dry) * 0.75);
  o.g *= 1 - smooth(0.3, 0.5, dry) * 0.55;
  paint(o, K.green, smooth(0.2, 0.45, -dry) * 0.6);

  for (const k of KOPJES) {
    const d = Math.hypot(x - k.x, z - k.z) * (1 + 0.2 * noise2(x * 0.06, z * 0.06));
    if (d < k.r) {
      const u = d / k.r;
      o.h += (1 - u * u) * 4.2 + ridged(x * 0.08, z * 0.08, 3) * 3.5 * (1 - u);
      paint(o, K.rock, smooth(0.95, 0.6, u));
      o.g *= smooth(0.5, 1.0, u);
    }
  }
  // village clearing
  {
    const d = Math.hypot(x - VILLAGE.x, z - VILLAGE.z);
    if (d < VILLAGE.r + 28) {
      flatten(o, 10.2, smooth(VILLAGE.r + 28, VILLAGE.r, d));
      const w = smooth(VILLAGE.r + 14, VILLAGE.r - 4, d + noise2(x * 0.08, z * 0.08) * 6);
      paint(o, K.dust, w);
      o.g *= 1 - w * 0.96;
    }
  }
  // lions' glade
  {
    const d = Math.hypot(x - LIONS.x, z - LIONS.z);
    if (d < 36) { flatten(o, 9.6, smooth(36, 12, d)); o.g *= 0.16 + 0.84 * smooth(8, 28, d); paint(o, K.dust, 0.6 * smooth(16, 5, d)); }
  }
  // waterhole
  {
    const d = Math.hypot(x - WATERHOLE.x, (z - WATERHOLE.z) * 1.4) + noise2(x * 0.07, z * 0.07) * 5;
    if (d < WATERHOLE.r + 22) {
      if (d < WATERHOLE.r) { o.h = WATERHOLE.level - 0.3 - 1.4 * smooth(WATERHOLE.r, 6, d); paint(o, K.mud, 1); o.g = 0; }
      else {
        o.h = lerp(WATERHOLE.level - 0.15, o.h, smooth(WATERHOLE.r, WATERHOLE.r + 22, d));
        paint(o, K.mud, smooth(WATERHOLE.r + 9, WATERHOLE.r + 1, d));
        o.g *= smooth(WATERHOLE.r + 2, WATERHOLE.r + 14, d);
      }
    }
  }
  // river with cut mud banks; shallow ford at the crossing
  {
    const n = mara.near(x, z);
    if (n.d < 140) {
      const half = n.w * 0.5, level = n.y;
      const dc = Math.hypot(x - CROSSING.x, z - CROSSING.z);
      const ford = smooth(52, 22, dc);
      const bankW = lerp(5.5, 24, ford);
      // lush strip beside the water
      const lush = smooth(half + 46, half + 12, n.d);
      paint(o, K.green, lush * 0.7);
      o.g = Math.max(o.g, lush * 0.9);
      // pull the land toward the river
      const land = lerp(level + 3.4, o.h, smooth(half + bankW, half + 70, n.d));
      o.h = Math.max(level + 1.0 * (1 - ford) + 0.1, land);
      if (n.d < half) {
        const u = n.d / half;
        o.h = level - 0.3 - lerp(2.6, 0.55, ford) * (1 - u * u * u);
        paint(o, K.mud, 1);
        o.g = 0;
      } else if (n.d < half + bankW) {
        const t = (n.d - half) / bankW;
        o.h = lerp(level - 0.3, o.h, ford > 0.5 ? t : smooth(0, 1, t));
        paint(o, K.mud, smooth(1.0, 0.55, t) * lerp(1, 1, ford));
        o.g *= smooth(0.45, 1, t) * (1 - ford * 0.9);
      }
      if (ford > 0 && n.d < half + 40) { paint(o, K.mud, ford * smooth(half + 40, half + 12, n.d)); o.g *= 1 - ford * smooth(half + 36, half + 10, n.d); }
    }
  }
  for (const t of [safariTrack, villageTrack]) {
    const n = t.near(x, z);
    if (n.d < 3.4) {
      const ruts = Math.abs(n.d - 1.15);
      paint(o, K.track, ruts < 0.55 ? 1 : smooth(3.0, 1.4, n.d) * 0.55);
      o.g *= ruts < 0.65 ? 0.02 : smooth(0.2, 3.2, n.d) * 0.7 + 0.1;
      if (ruts < 0.5) o.h -= 0.09;
    }
  }
}

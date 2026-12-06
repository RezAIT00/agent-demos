// Japan: Fuji at the rim, a five-storey pagoda on a wooded hill, shrine and koi pond,
// a lantern-lit town, the shinkansen on its viaduct over mirrored paddies, a red torii
// in the lake, bamboo grove and an open-air hot spring.
import { M } from '../geo.js';
import { S, C, windowAt, walls, gableRoof, hipRoof, flatRoof, bench, lanternPaper, signBoard, picture, cable, laundry, bicycle, fence, pot, crate, barrel, post } from '../kit.js';
import { J, FUJI, LAKE, PHILL, PAGODA, SHRINE, KOI, ONSEN, BAMBOO, VIADUCT, STATION, TOWN, PADDY, river, stream, stairs, lanes, farmRoad, townRoad, lakeRoad, paddyInfo } from '../../layout/japan.js';
import { Path, ACT, AACT, BACT } from '../life.js';
import { fadeRange } from '../instances.js';
import { propMaterial } from '../../render/props.js';
import { Geo } from '../geo.js';
import { scatter } from '../vegetation.js';
import { rock, cavityFrame, caveShell, chamberLamp, streetLoop, linePoints, ovalPoints, stroll, mill, poleLine } from './common.js';
import { petalStream } from '../../render/fx.js';
import { rng, TAU, smooth, ellSD, noise2, boxSD, clamp, lerp } from '../../lib/math.js';
import { halfWidth } from '../../layout/common.js';

const VERM = S(C.vermilion, M.PAINT, 0.35);
const BLACK_LACQ = S([0.018, 0.016, 0.017], M.PAINT, 0.3);
const STONE = S([0.24, 0.23, 0.21], M.ROCK, 0.2);
const GOLD = S([0.9, 0.6, 0.18], M.GOLD, 0.35);
const PETAL = [0.86, 0.50, 0.58];

// ---- small shrine furniture ----------------------------------------------------
function stoneLantern(ctx, x, y, z, s = 1, light = true) {
  const g = ctx.detail(x, z);
  g.style(STONE);
  g.cylinder(x, y - 0.1, z, 0.44 * s, 0.36 * s, 0.32 * s, 8);
  g.cylinder(x, y + 0.22 * s, z, 0.16 * s, 0.13 * s, 0.92 * s, 8, false);
  g.cylinder(x, y + 0.66 * s, z, 0.2 * s, 0.2 * s, 0.07 * s, 8);
  g.lathe(x, y + 1.12 * s, z, [[0.2 * s, 0], [0.43 * s, 0.1 * s], [0.43 * s, 0.18 * s]], 8, { smooth: false });
  g.cylinder(x, y + 1.3 * s, z, 0.3 * s, 0.3 * s, 0.02, 8);
  g.style(S([1.0, 0.6, 0.22], M.LAMP, 0, light ? 0.32 : 0.0));
  g.box(x, y + 1.31 * s, z, 0.28 * s, 0.32 * s, 0.28 * s);
  g.style(STONE);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(x + sx * 0.18 * s, y + 1.3 * s, z + sz * 0.18 * s, 0.09 * s, 0.34 * s, 0.09 * s);
  g.lathe(x, y + 1.64 * s, z, [[0.58 * s, 0], [0.55 * s, 0.08 * s], [0.3 * s, 0.24 * s], [0.12 * s, 0.32 * s], [0.07 * s, 0.34 * s]], 8, { smooth: false });
  g.sphere(x, y + 2.06 * s, z, 0.1 * s, 0.13 * s, 0.1 * s, 8, 6);
  ctx.cyl(x, z, 0.55 * s, y + 2.2 * s);
  if (light) ctx.lamp(x, y + 1.4 * s, z, [1.0, 0.52, 0.18], 3.4 * s, 0.34);
}

// gateway: h = height, w = post spacing; front faces local z
function torii(g, h, w, { foot = -0.6, red = VERM, cap = BLACK_LACQ, plaque = null } = {}) {
  const r = h * 0.042;
  g.style(red);
  for (const s of [-1, 1]) {
    g.tube([[s * w * 0.5, foot, 0], [s * w * 0.478, h * 0.45, 0], [s * w * 0.462, h * 0.9, 0]], [r * 1.08, r, r * 0.9], 14);
    g.style(cap);
    g.cylinder(s * w * 0.499, foot, 0, r * 1.35, r * 1.3, -foot + h * 0.07, 14);
    g.style(red);
  }
  const top = [], black = [];
  for (let i = 0; i <= 16; i++) {
    const u = (i / 16) * 2 - 1;
    const x = u * w * 0.73, lift = Math.pow(Math.abs(u), 3.2) * h * 0.062;
    top.push([x, h * 0.915 + lift, 0]);
    black.push([x * 1.025, h * 0.972 + lift * 1.15, 0]);
  }
  g.tube(top, top.map(() => [r * 0.92, r * 0.8]), 8);
  g.style(cap);
  g.tube(black, black.map(() => [r * 1.18, r * 0.52]), 8);
  g.style(red);
  g.box(0, h * 0.69, 0, w * 1.17, h * 0.062, r * 0.95);
  g.box(0, h * 0.75, 0, r * 1.3, h * 0.13, r * 0.6);
  g.style(cap);
  for (const s of [-1, 1]) g.box(s * w * 0.472, h * 0.682, 0, r * 0.6, h * 0.082, r * 1.5);
  if (plaque) {
    signBoard(g, plaque, 0, h * 0.815, r * 0.42, h * 0.055, h * 0.12, { back: C.darkWood });
  }
}

// ---- pagoda --------------------------------------------------------------------
function pagoda(ctx) {
  const { x, z } = PAGODA;
  const y = ctx.h(x, z);
  const yaw = Math.atan2(1100 - x, 176 - z);           // doors face the stair head
  const g = ctx.geo(x, z), d = ctx.detail(x, z), m = ctx.micro(x, z);
  const red = S([0.56, 0.055, 0.012], M.WOOD);
  const white = S([0.78, 0.74, 0.66], M.PLASTER);
  const roof = S([0.062, 0.07, 0.09], M.ROOF_JP);
  const wood = S(C.darkWood, M.WOOD);
  ctx.clear(x, z, 12, 12, yaw);
  ctx.cyl(x, z, 8.5, y + 24);
  ctx.cyl(x, z, 1.2, y + 36);
  g.at(x, y, z, yaw, () => {
    g.style(S(C.stone, M.ASHLAR, 0.5));
    g.rbox(0, -0.8, 0, 13.6, 1.35, 13.6, 0.14);
    g.rbox(0, 0.55, 0, 12.0, 0.7, 12.0, 0.1);
    for (let i = 0; i < 6; i++) g.box(0, -0.1, 6.0 + 0.34 * (5.5 - i), 3.4, 0.1 + 0.225 * (i + 1), 0.34, 'y');
  });
  let yy = 1.25;
  for (let i = 0; i < 5; i++) {
    const bw = 7.4 - i * 0.74;
    const bh = i === 0 ? 3.9 : 2.45;
    const over = 2.65 - i * 0.13;
    const rise = i === 4 ? 3.0 : 1.45;
    const eave = yy + bh + 0.52;
    const W = bw / 2 + over;
    const topHalf = i === 4 ? 0.34 : (bw - 0.74) / 2 + 0.5;
    g.at(x, y, z, yaw, () => {
      g.style(white);
      g.box(0, yy, 0, bw - 0.3, bh + 0.4, bw - 0.3, 'yY');
      for (let side = 0; side < 4; side++) {
        g.at(0, yy, 0, (side * Math.PI) / 2, () => {
          const f = bw / 2 - 0.13;
          g.style(red);
          for (let k = 0; k < 4; k++) g.cylinder(-f + (k * 2 * f) / 3, 0, f, 0.17, 0.16, bh, 12, false);
          g.box(0, bh - 0.3, f + 0.05, bw, 0.24, 0.14);
          g.box(0, 0.02, f + 0.07, bw, 0.2, 0.14);
          // plank doors in the middle bay
          const bay = (2 * f) / 3;
          g.style(S([0.34, 0.035, 0.012], M.BOARDS));
          g.box(0, 0.2, f - 0.02, bay - 0.36, bh - 0.62, 0.08, 'z');
          g.style(GOLD);
          for (let a = 0; a < 4; a++) for (let b = -2; b <= 2; b++) if (b) g.sphere(b * (bay - 0.4) * 0.19, 0.55 + a * (bh - 1.3) / 3, f + 0.035, 0.032, 0.032, 0.03, 6, 4);
          // lattice windows either side
          for (const s of [-1, 1]) {
            g.style(S([0.02, 0.05, 0.035], M.PLAIN, 0.7));
            g.box(s * bay, bh * 0.3, f - 0.06, bay - 0.5, bh * 0.38, 0.05, 'z');
            g.style(S([0.05, 0.19, 0.11], M.WOOD));
            const n = Math.floor((bay - 0.5) / 0.13);
            for (let k = 0; k < n; k++) g.box(s * bay - (bay - 0.55) / 2 + (k * (bay - 0.55)) / (n - 1), bh * 0.3, f - 0.02, 0.055, bh * 0.38, 0.05, 'zyY');
            g.style(red);
            g.box(s * bay, bh * 0.27, f + 0.02, bay - 0.34, 0.1, 0.12);
            g.box(s * bay, bh * 0.68, f + 0.02, bay - 0.34, 0.1, 0.12);
          }
          // stacked bracket arms carrying the eaves
          for (let k = 0; k < 4; k++) {
            const px = -f + (k * 2 * f) / 3;
            g.style(red);
            g.box(px, bh, f + 0.02, 0.46, 0.17, 0.46);
            g.box(px, bh + 0.17, f + 0.3, 0.17, 0.14, 0.95);
            g.box(px, bh + 0.17, f + 0.04, 0.95, 0.14, 0.18);
            g.box(px, bh + 0.31, f + 0.62, 0.15, 0.14, 1.05);
            g.box(px, bh + 0.31, f + 0.52, 0.8, 0.12, 0.15);
            g.style(S(C.cream, M.WOOD));
            for (const [ox, oz, oy] of [[-0.38, 0.04, 0.31], [0.38, 0.04, 0.31], [0, 0.72, 0.31], [-0.33, 0.52, 0.43], [0.33, 0.52, 0.43], [0, 1.1, 0.45]]) g.box(px + ox, bh + oy, f + oz, 0.17, 0.11, 0.17);
          }
          g.style(red);
          g.box(0, bh + 0.45, f + 0.62, bw + 1.1, 0.14, 0.16);
        });
      }
    });
    // curved tiled roof with lifted corners
    g.at(x, y, z, yaw, () => {
      hipRoof(g, bw, bw, eave, rise, over, roof, { flare: 0.62, curve: 1.65, seg: 10, ridgeFrac: topHalf / W, steps: 6, ridgeStyle: S([0.045, 0.05, 0.062], M.PAINT, 0.4), thick: 0.16 });
    });
    // exposed rafters, in two tiers
    d.at(x, y, z, yaw, () => {
      for (let side = 0; side < 4; side++) {
        d.at(0, 0, 0, (side * Math.PI) / 2, () => {
          const n = Math.floor((2 * W) / 0.36);
          for (let k = 0; k <= n; k++) {
            const u = (k / n) * 2 - 1;
            const lift = 0.62 * Math.pow(Math.abs(u), 2.4);
            const xo = u * (W - 0.14);
            const xi = clamp(xo, -bw / 2 - 0.25, bw / 2 + 0.25);
            d.style(S([0.46, 0.05, 0.012], M.WOOD));
            d.tube([[xi, eave - 0.22, bw / 2 + 0.2], [xo, eave - 0.2 + lift, W - 0.18]], 0.052, 4);
            d.style(S([0.72, 0.5, 0.14], M.PAINT, 0.4));
            d.box(xo, eave - 0.25 + lift, W - 0.17, 0.085, 0.085, 0.03);
          }
        });
      }
    });
    // bronze wind bells at the corners
    d.at(x, y, z, yaw, () => {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cx = sx * (W - 0.12), cz = sz * (W - 0.12);
          d.style(S([0.18, 0.14, 0.08], M.METAL));
          d.cylinder(cx, eave + 0.2, cz, 0.012, 0.012, 0.28, 4, false);
          d.lathe(cx, eave - 0.1, cz, [[0.13, 0], [0.12, 0.05], [0.09, 0.22], [0.03, 0.3]], 10);
        }
      }
    });
    // balcony and railing around the upper storeys
    if (i > 0) {
      const R = bw / 2 + 0.62;
      d.at(x, y, z, yaw, () => {
        d.style(red);
        d.box(0, yy - 0.02, 0, R * 2, 0.14, R * 2);
        for (let side = 0; side < 4; side++) {
          d.at(0, yy + 0.12, 0, (side * Math.PI) / 2, () => {
            d.style(red);
            for (const [h, t] of [[0.72, 0.1], [0.46, 0.06], [0.16, 0.07]]) d.box(0, h, R - 0.07, R * 2 + 0.3, t, 0.09);
            const n = Math.floor((2 * R) / 0.62);
            for (let k = 0; k <= n; k++) d.box(-R + 0.07 + (k * (2 * R - 0.14)) / n, 0, R - 0.07, 0.08, 0.74, 0.08);
            d.style(GOLD);
            d.sphere(R - 0.07, 0.9, R - 0.07, 0.08, 0.11, 0.08, 8, 6);
          });
        }
      });
    }
    yy = eave + rise - 0.35;
  }
  // sorin finial: nine bronze rings, openwork flame and jewel
  const top = yy + 0.3;
  const bronze = S([0.34, 0.27, 0.12], M.METAL, 0.2);
  g.at(x, y, z, yaw, () => {
    g.style(bronze);
    g.box(0, top - 0.35, 0, 1.35, 0.7, 1.35);
    g.lathe(0, top + 0.35, 0, [[0.62, 0], [0.55, 0.3], [0.2, 0.55], [0.34, 0.75]], 16);
    g.cylinder(0, top + 0.9, 0, 0.13, 0.09, 8.6, 10);
    for (let k = 0; k < 9; k++) {
      const yk = top + 1.5 + k * 0.68, rr = 0.68 - k * 0.034;
      g.lathe(0, yk, 0, [[rr - 0.1, 0], [rr, 0.05], [rr, 0.17], [rr - 0.1, 0.22], [rr - 0.1, 0]], 18, { smooth: false });
      for (let s = 0; s < 4; s++) g.box(Math.cos((s * Math.PI) / 2) * rr * 0.5, yk + 0.09, Math.sin((s * Math.PI) / 2) * rr * 0.5, s % 2 ? 0.04 : rr, 0.04, s % 2 ? rr : 0.04);
    }
    for (let s = 0; s < 4; s++) {
      g.at(0, top + 7.9, 0, (s * Math.PI) / 2, () => {
        g.style(bronze);
        for (let k = 0; k < 4; k++) g.tube([[0.08, k * 0.34, 0], [0.55 - k * 0.07, 0.28 + k * 0.34, 0], [0.18, 0.72 + k * 0.3, 0]], [0.045, 0.04, 0.012], 4);
      });
    }
    g.style(GOLD);
    g.sphere(0, top + 9.55, 0, 0.24, 0.3, 0.24, 12, 8);
    g.sphere(0, top + 9.9, 0, 0.1, 0.16, 0.1, 8, 6);
  });
  // lamps around the plinth
  for (let k = 0; k < 8; k++) {
    const a = yaw + (k / 8) * TAU + 0.39;
    stoneLantern(ctx, x + Math.sin(a) * 11.5, y, z + Math.cos(a) * 11.5, 0.9);
  }
  m.style(S([0.18, 0.16, 0.13], M.COBBLE));
  for (let k = 0; k < 40; k++) {
    const a = yaw + ctx.rng.range(-0.1, 0.1), dd = 7.8 + k * 0.38;
    m.cylinder(x + Math.sin(a) * dd + ctx.rng.range(-0.9, 0.9), y - 0.04, z + Math.cos(a) * dd, 0.28, 0.24, 0.1, 7);
  }
}

// ---- stone stairway with a tunnel of small torii --------------------------------
function stairway(ctx) {
  const L = stairs.length;
  const n = Math.round(L / 0.46);
  const o = {};
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) / n) * L;
    stairs.at(s, o);
    const y = lerp(6.4, 40, (i + 1) / n);
    const g = ctx.detail(o.x, o.z);
    g.at(o.x, y, o.z, Math.atan2(o.tx, o.tz), () => {
      g.style(S([0.27, 0.25, 0.22], M.ROCK, 0.18));
      g.box(ctx.rng.range(-0.04, 0.04), -0.62, 0, 3.3, 0.62, L / n + 0.07, 'y');
      g.style(STONE);
      for (const sd of [-1, 1]) g.box(sd * 1.85, -0.7, 0, 0.4, 0.9, L / n + 0.05, 'y');
    });
    ctx.clear(o.x, o.z, 2.6);
  }
  for (let s = 9; s < 56; s += 2.05) {
    stairs.at(s, o);
    const y = lerp(6.4, 40, s / L);
    const g = ctx.detail(o.x, o.z);
    g.at(o.x, y, o.z, Math.atan2(o.tx, o.tz), () => torii(g, 3.35, 2.75, { foot: -0.7 }));
  }
  for (let s = 4; s < L - 3; s += 9.5) {
    stairs.at(s, o);
    if (s > 7 && s < 58) continue;
    const y = lerp(6.4, 40, s / L);
    for (const sd of [-1, 1]) stoneLantern(ctx, o.x - o.tz * sd * 2.7, y - 0.2, o.z + o.tx * sd * 2.7, 0.8, s % 19 < 9.5);
  }
}

// ---- shrine precinct -----------------------------------------------------------
function shrine(ctx, life, atlas) {
  const hx = 1030, hz = 171, y = ctx.h(hx, hz);
  const g = ctx.geo(hx, hz), d = ctx.detail(hx, hz), m = ctx.micro(hx, hz);
  const wood = S([0.13, 0.062, 0.028], M.WOOD);
  ctx.clear(hx, hz, 9, 8);
  ctx.block(hx, hz + 1, 6.6, 5, 0, y + 8.5);
  // hall, front facing -z
  g.at(hx, y, hz, Math.PI, () => {
    g.style(S(C.stone, M.ASHLAR));
    g.rbox(0, -0.4, 0, 13, 0.85, 9.4, 0.08);
    g.style(S([0.2, 0.1, 0.045], M.BOARDS));
    g.box(0, 0.45, 0, 11.6, 0.55, 8.2);
    g.style(S([0.72, 0.68, 0.58], M.PLASTER));
    g.box(0, 1.0, -1.1, 9, 3.2, 5.2, 'yY');
    g.style(wood);
    for (let i = 0; i < 6; i++) {
      const px = -4.6 + i * 1.84;
      g.cylinder(px, 1.0, 2.9, 0.16, 0.16, 3.3, 10, false);
      g.box(px, 1.0, 1.52, 0.24, 3.2, 0.2);
      g.box(px, 1.0, -3.72, 0.24, 3.2, 0.2);
    }
    g.box(0, 4.1, 2.9, 10, 0.34, 0.26);
    g.box(0, 3.2, 1.52, 9.2, 0.22, 0.2);
    for (let k = 0; k < 4; k++) windowAt(g, -3.3 + k * 2.2, 2.2, 1.5, 1.7, 2.1, { style: 'shoji', lit: 0.35, sill: false });
    hipRoof(g, 10.4, 8.6, 4.45, 3.4, 1.85, S([0.07, 0.09, 0.095], M.ROOF_JP), { flare: 0.8, curve: 1.9, seg: 12, ridgeFrac: 0.42, steps: 7, ridgeStyle: S([0.05, 0.06, 0.065], M.PAINT, 0.4), thick: 0.2 });
    // ridge logs and crossed finials
    g.style(S([0.05, 0.062, 0.07], M.PAINT, 0.35));
    g.box(0, 7.75, 0, 5.6, 0.5, 0.7);
    g.style(GOLD);
    for (let i = 0; i < 5; i++) g.tube([[-2.0 + i, 8.4, -0.55], [-2.0 + i, 8.4, 0.55]], 0.14, 8);
    for (const s of [-1, 1]) {
      g.tube([[s * 2.9, 7.7, -0.55], [s * 2.9, 9.25, 0.6]], 0.07, 5);
      g.tube([[s * 2.9, 7.7, 0.55], [s * 2.9, 9.25, -0.6]], 0.07, 5);
    }
    // curved porch gable
    g.style(S([0.07, 0.09, 0.095], M.ROOF_JP));
    for (let k = 0; k < 10; k++) {
      const u0 = k / 10, u1 = (k + 1) / 10;
      const yc = (u) => 3.78 + Math.sin(u * Math.PI) * 0.62 - 0.1 * Math.cos(u * TAU);
      const x0 = -2.7 + u0 * 5.4, x1 = -2.7 + u1 * 5.4;
      g.quad([x0, yc(u0) - 0.18, 6.1], [x1, yc(u1) - 0.18, 6.1], [x1, yc(u1) + 0.55, 3.9], [x0, yc(u0) + 0.55, 3.9], [[x0, 0], [x1, 0], [x1, 2.4], [x0, 2.4]]);
    }
    g.style(wood);
    for (const s of [-1, 1]) g.box(s * 2.45, 0.45, 5.7, 0.26, 3.2, 0.26);
    // steps
    g.style(S([0.22, 0.12, 0.055], M.BOARDS));
    for (let i = 0; i < 4; i++) g.box(0, 0, 4.3 + 0.32 * (3.5 - i), 4.2, 0.24 * (i + 1), 0.32, 'y');
  });
  // offering box, bell rope and sacred rope with paper streamers
  d.at(hx, y, hz, Math.PI, () => {
    d.style(S([0.16, 0.08, 0.035], M.WOOD));
    d.box(0, 1.0, 3.5, 1.9, 0.72, 0.8);
    for (let k = 0; k < 9; k++) d.box(-0.8 + k * 0.2, 1.72, 3.5, 0.07, 0.07, 0.82);
    d.style(S([0.7, 0.08, 0.04], M.ROPE));
    d.tube([[0, 4.0, 4.4], [0.04, 3.0, 4.42], [0, 1.9, 4.45]], [0.07, 0.065, 0.09], 8);
    d.style(S([0.82, 0.76, 0.62], M.ROPE));
    d.tube([[0.1, 4.0, 4.4], [0.14, 3.0, 4.42], [0.1, 2.1, 4.45]], 0.045, 6);
    d.style(GOLD);
    d.sphere(0.02, 4.15, 4.4, 0.2, 0.19, 0.2, 12, 8);
    const rope = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      rope.push([-4.5 + u * 9, 3.65 - Math.sin(u * Math.PI) * 0.34, 3.05]);
    }
    d.style(S([0.62, 0.48, 0.2], M.ROPE));
    d.tube(rope, rope.map((_, i) => 0.06 + Math.sin((i / 14) * Math.PI) * 0.1), 8);
    d.style(S([0.88, 0.86, 0.8], M.FABRIC, 0, 0, 0.08));
    for (let i = 2; i <= 12; i += 2.5) {
      const p = rope[Math.round(i)];
      for (let k = 0; k < 3; k++) d.card([p[0] - 0.07 + (k % 2) * 0.09, p[1] - 0.28 - k * 0.18, 3.09], [p[0] + 0.07 + (k % 2) * 0.09, p[1] - 0.28 - k * 0.18, 3.09], [p[0] + 0.07 + (k % 2) * 0.09, p[1] - 0.1 - k * 0.18, 3.09], [p[0] - 0.07 + (k % 2) * 0.09, p[1] - 0.1 - k * 0.18, 3.09]);
    }
  });
  lanternPaper(d, hx - 3.6, y + 2.9, hz - 3.2, { color: [0.82, 0.74, 0.55], r: 0.24, h: 0.58, glow: 0.55 });
  lanternPaper(d, hx + 3.6, y + 2.9, hz - 3.2, { color: [0.82, 0.74, 0.55], r: 0.24, h: 0.58, glow: 0.55 });
  ctx.lamp(hx, y + 3, hz - 4, [1.0, 0.55, 0.2], 8, 0.55);

  // ema rack: rows of wooden prayer plaques
  const rack = (cx, cz, yaw) => {
    const yy = ctx.h(cx, cz);
    d.at(cx, yy, cz, yaw, () => {
      d.style(wood);
      for (const s of [-1, 1]) d.box(s * 1.9, -0.2, 0, 0.14, 2.35, 0.14);
      for (let r = 0; r < 4; r++) d.box(0, 0.72 + r * 0.34, 0, 3.8, 0.05, 0.07);
      gableRoof(d, 4.0, 0.5, 2.1, 0.28, 0.16, S([0.07, 0.08, 0.1], M.ROOF_JP), { gable: wood });
    });
    m.at(cx, yy, cz, yaw, () => {
      for (let r = 0; r < 4; r++) {
        for (let k = 0; k < 17; k++) {
          const px = -1.72 + k * 0.215 + ctx.rng.range(-0.02, 0.02), py = 0.5 + r * 0.34 + ctx.rng.range(-0.02, 0.02);
          const zz = 0.055 + (k % 2) * 0.018;
          picture(m, atlas.ema, [px - 0.095, py, zz], [px + 0.095, py, zz], [px + 0.095, py + 0.15, zz], [px - 0.095, py + 0.15, zz]);
          m.style(S([0.35, 0.2, 0.09], M.WOOD));
          m.triangle([px - 0.095, py + 0.15, zz], [px + 0.095, py + 0.15, zz], [px, py + 0.2, zz]);
          m.style(S([0.6, 0.05, 0.03], M.ROPE));
          m.tube([[px, py + 0.19, zz], [px, py + 0.24, zz - 0.04]], 0.006, 3, { caps: false });
        }
      }
    });
    ctx.block(cx, cz, 2, 0.4, yaw, yy + 2.5);
  };
  rack(1043.5, 160, -Math.PI / 2);
  rack(1043.5, 165, -Math.PI / 2);
  // omikuji strings
  d.style(wood);
  for (let k = 0; k < 2; k++) d.box(1014, y - 0.2, 164 + k * 3.4, 0.12, 1.8, 0.12);
  for (let r = 0; r < 4; r++) {
    cable(d, [1014, y + 0.7 + r * 0.26, 164], [1014, y + 0.7 + r * 0.26, 167.4], 0.03, 0.008, S(C.rope, M.ROPE));
    m.style(S([0.9, 0.88, 0.84], M.FABRIC, 0, 0, 0.02));
    for (let k = 0; k < 30; k++) {
      const pz = 164.1 + k * 0.11;
      m.card([1014.02, y + 0.58 + r * 0.26, pz], [1014.02, y + 0.58 + r * 0.26, pz + 0.045], [1014.02 + ctx.rng.range(-0.03, 0.03), y + 0.72 + r * 0.26, pz + 0.045], [1014.02, y + 0.72 + r * 0.26, pz]);
    }
  }
  // water basin pavilion
  {
    const bx = 1014, bz = 150;
    d.at(bx, y, bz, 0, () => {
      d.style(wood);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) d.box(sx * 1.25, -0.2, sz * 0.9, 0.16, 2.5, 0.16);
      gableRoof(d, 2.9, 2.2, 2.3, 0.75, 0.45, S([0.07, 0.09, 0.095], M.ROOF_JP), { gable: wood });
      d.style(STONE);
      d.rbox(0, -0.1, 0, 1.7, 0.78, 0.9, 0.1);
      d.style(S([0.03, 0.12, 0.14], M.WATER));
      d.quad([-0.72, 0.66, 0.36], [0.72, 0.66, 0.36], [0.72, 0.66, -0.36], [-0.72, 0.66, -0.36]);
      d.style(S([0.4, 0.3, 0.12], M.WOOD));
      for (let k = 0; k < 4; k++) {
        d.tube([[-0.55 + k * 0.36, 0.73, -0.42], [-0.55 + k * 0.36, 0.76, 0.42]], 0.016, 5);
        d.cylinder(-0.55 + k * 0.36, 0.72, -0.44, 0.06, 0.06, 0.09, 8);
      }
    });
    ctx.block(bx, bz, 1.5, 1.2, 0, y + 3.2);
  }
  // guardian lion-dogs
  for (const s of [-1, 1]) {
    const cx = 1030 + s * 3.6, cz = 156;
    d.at(cx, y, cz, s > 0 ? -2.7 : 2.7, () => {
      d.style(S(C.stone, M.ASHLAR));
      d.rbox(0, -0.1, 0, 1.0, 1.0, 1.3, 0.06);
      d.style(STONE);
      d.sphere(0, 1.22, -0.12, 0.3, 0.34, 0.45, 12, 8);
      d.sphere(0, 1.42, 0.14, 0.27, 0.42, 0.27, 12, 8);
      d.sphere(0, 1.88, 0.28, 0.27, 0.25, 0.27, 12, 8);
      for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; d.sphere(Math.cos(a) * 0.24, 1.84 + Math.sin(a) * 0.22, 0.17, 0.1, 0.1, 0.1, 7, 5); }
      d.sphere(0, 1.8, 0.52, 0.13, 0.09, 0.11, 8, 6);
      for (const q of [-1, 1]) {
        d.tube([[q * 0.17, 1.5, 0.3], [q * 0.18, 0.96, 0.45]], [0.1, 0.075], 8);
        d.sphere(q * 0.2, 2.08, 0.2, 0.07, 0.12, 0.05, 7, 5);
        d.sphere(q * 0.25, 1.05, -0.2, 0.14, 0.17, 0.27, 8, 6);
      }
    });
    ctx.cyl(cx, cz, 0.8, y + 2.2);
  }
  // great gate at the head of the town road, and the approach
  {
    const gx = 1006, gz = 144.5;
    const yy = ctx.h(gx, gz);
    const gg = ctx.geo(gx, gz);
    gg.at(gx, yy, gz, -Math.PI / 2 + 0.1, () => torii(gg, 7.6, 6.4, { plaque: atlas.vsign1 }));
    for (const s of [-1, 1]) ctx.cyl(gx, gz + s * 3.15, 0.5, yy + 7.6);
  }
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) stoneLantern(ctx, 1009 + k * 4.4, ctx.h(1009 + k * 4.4, 146 + s * 3.4), 146 + s * 3.4, 1.0, k % 2 === 0);
  m.style(S([0.28, 0.26, 0.23], M.ASHLAR, 0.2));
  for (let k = 0; k < 34; k++) m.box(1004 + k * 0.78, ctx.h(1004 + k * 0.78, 146) - 0.06, 146 + ctx.rng.range(-0.06, 0.06), 0.72, 0.1, 2.2, 'y');
  for (let k = 0; k < 24; k++) m.box(1030, y - 0.06, 147 + k * 0.78, 2.0, 0.1, 0.72, 'y');

  // visitors
  const at = (x, z, face, kind, act) => life.person(ctx, kind, x, null, z, Math.atan2(-(face[1] - z), face[0] - x), { act });
  at(1030.4, 164.4, [1030, 171], 'woman', ACT.idle);
  at(1029.2, 164.7, [1030, 171], 'man', ACT.idle);
  at(1042.4, 160.6, [1043.5, 160], 'woman', ACT.work);
  at(1042.3, 164.2, [1043.5, 165], 'man', ACT.photo);
  at(1015.4, 151.2, [1014, 150], 'man', ACT.work);
  at(1022, 155, [1030, 171], 'photog', ACT.photo);
  mill(life, ctx, ['man', 'woman', 'woman', 'photog'], 1028, 154, 14, 9, 22, { act: [ACT.idle, ACT.idle, ACT.photo, ACT.wave] });
  for (let k = 0; k < 26; k++) {
    const px = 1024 + ctx.rng.range(-7, 7), pz = 152 + ctx.rng.range(-6, 6);
    life.bird(ctx, 'pigeon', px, ctx.h(px, pz), pz, ctx.rng() * TAU, { act: BACT.waddle });
  }
  stroll(life, ctx, ['man', 'woman', 'kimono'], new Path(ctx, [[990, 142], [1006, 144.5], [1024, 147], [1033, 150]], { closed: false }), 12, { speed: [0.6, 1.1], lane: 1.1 });
  // climbers on the stairway to the pagoda
  stroll(life, ctx, ['man', 'woman', 'hiker'], new Path(ctx, [[1036, 150], [1078, 156], [1102, 178], [1126, 186], [1145, 195.5]], { closed: false, smooth: false, y: (x, z) => lerp(6.4, 40, stairs.near(x, z).s / stairs.length) + 0.02 }), 26, { speed: [0.45, 0.85], lane: 0.9 });
}

// ---- koi pond --------------------------------------------------------------------
function koiPond(ctx, water, life, atlas) {
  const { x, z, r } = KOI;
  const level = 6.2;
  water.pond(0, 'clear', ovalPoints(x, z, r + 1.2, (r + 1.2) / 1.35, 22), level);
  const R = ctx.rng;
  for (let i = 0; i < 74; i++) {
    const a = (i / 74) * TAU + R.range(-0.03, 0.03);
    const k = r + 0.7 + noise2(Math.cos(a) * 3, Math.sin(a) * 3) * 1.4;
    rock(ctx, x + Math.cos(a) * k, z + (Math.sin(a) * k) / 1.35, R.range(0.28, 0.85), [0.12, 0.115, 0.1], { kind: i % 3 ? 'rock' : 'mossrock', y: level - 0.05 });
  }
  const colours = [[0.9, 0.28, 0.02], [0.92, 0.9, 0.84], [0.75, 0.05, 0.02], [0.9, 0.55, 0.04], [0.05, 0.045, 0.04], [0.92, 0.62, 0.4]];
  for (let i = 0; i < 34; i++) {
    const rad = R.range(2, r - 2.2), speed = R.range(0.08, 0.24) * (R.chance(0.5) ? 1 : -1), ph = R() * TAU, depth = R.range(0.12, 0.5), wob = R.range(0.4, 1.4);
    life.custom(ctx, 'f', 'koi', (t, o) => {
      const a = ph + t * speed + Math.sin(t * 0.31 + ph * 3) * 0.2;
      const rr = rad + Math.sin(t * 0.23 + ph) * wob;
      o.x = x + Math.cos(a) * rr;
      o.z = z + (Math.sin(a) * rr) / 1.35;
      o.y = level - depth;
      o.yaw = Math.atan2(-Math.cos(a) * Math.sign(speed) / 1.35, -Math.sin(a) * Math.sign(speed));
    }, { tint: colours[i % colours.length], scale: R.range(0.55, 0.85) });
  }
  // lily pads and fallen blossom on the water
  const m = ctx.micro(x, z);
  for (let i = 0; i < 90; i++) {
    const a = R() * TAU, rr = Math.sqrt(R()) * (r - 1.5);
    const px = x + Math.cos(a) * rr, pz = z + (Math.sin(a) * rr) / 1.35;
    if (i < 16) {
      m.style(S([0.05, 0.17, 0.035], M.PLAIN, 0.4));
      m.cylinder(px, level + 0.004, pz, R.range(0.18, 0.4), R.range(0.18, 0.4), 0.012, 10);
      if (i < 5) { m.style(S([0.9, 0.55, 0.65], M.PLAIN, 0.5)); m.sphere(px, level + 0.09, pz, 0.09, 0.07, 0.09, 8, 5); }
    } else {
      m.style(S(PETAL, M.PLAIN, 0.6));
      const u = R() * TAU;
      m.quad([px + Math.cos(u) * 0.045, level + 0.008, pz + Math.sin(u) * 0.045], [px - Math.sin(u) * 0.025, level + 0.008, pz + Math.cos(u) * 0.025], [px - Math.cos(u) * 0.045, level + 0.008, pz - Math.sin(u) * 0.045], [px + Math.sin(u) * 0.025, level + 0.008, pz - Math.cos(u) * 0.025]);
    }
  }
  // arched red bridge across the narrow axis
  const d = ctx.detail(x, z);
  const span = (r + 1.5) / 1.35;
  const arc = (u) => level + 0.35 + Math.sin(u * Math.PI) * 1.35;
  for (let i = 0; i < 24; i++) {
    const u0 = i / 24, u1 = (i + 1) / 24;
    const z0 = z - span + u0 * span * 2, z1 = z - span + u1 * span * 2;
    d.style(S([0.5, 0.06, 0.016], M.BOARDS, 1));
    d.quad([x - 4.9, arc(u0), z0], [x - 3.1, arc(u0), z0], [x - 3.1, arc(u1), z1], [x - 4.9, arc(u1), z1]);
    d.quad([x - 3.1, arc(u1), z1], [x - 3.1, arc(u0), z0], [x - 3.1, arc(u0) - 0.18, z0], [x - 3.1, arc(u1) - 0.18, z1]);
    d.quad([x - 4.9, arc(u0), z0], [x - 4.9, arc(u1), z1], [x - 4.9, arc(u1) - 0.18, z1], [x - 4.9, arc(u0) - 0.18, z0]);
    d.style(VERM);
    for (const sx of [-4.85, -3.15]) {
      d.tube([[sx, arc(u0) + 0.85, z0], [sx, arc(u1) + 0.85, z1]], 0.055, 6);
      if (i % 4 === 0) {
        d.box(sx, arc(u0), z0, 0.12, 0.95, 0.12);
        d.style(GOLD);
        d.sphere(sx, arc(u0) + 1.03, z0, 0.08, 0.11, 0.08, 8, 5);
        d.style(VERM);
      }
    }
  }
  stoneLantern(ctx, x + 11, 6.4, z - 6, 1.15);
  stoneLantern(ctx, x - 12.5, 6.4, z + 5, 0.9);
  life.person(ctx, 'woman', x - 4, arc(0.5), z - 0.4, 0, { act: ACT.photo });
  life.person(ctx, 'man', x - 4.2, arc(0.58), z + 1.2, Math.PI, { act: ACT.idle });
  bench(d, 1.8);
  d.at(x + 13, 6.4, z + 2, -Math.PI / 2, () => bench(d, 2));
  life.person(ctx, 'kimono', x + 13, 6.4, z + 2, Math.PI, { act: ACT.sit });
}

// ---- lake, torii and rowing boats --------------------------------------------------
function lake(ctx, water, life, atlas) {
  const inLake = (x, z) => ellSD(x, z, LAKE.x, LAKE.z, LAKE.rx, LAKE.rz) + noise2(x * 0.024, z * 0.024) * 13 + noise2(x * 0.07, z * 0.07) * 3 < 3 && ctx.h(x, z) < LAKE.level + 0.25;
  water.area(0, 'clear', { x0: 962, x1: 1254, z0: -308, z1: -48, step: 4, level: LAKE.level, inside: inLake });
  const tx = 1040, tz = -156;
  const g = ctx.geo(tx, tz);
  g.at(tx, LAKE.level, tz, -Math.PI / 2 + 0.12, () => torii(g, 12.5, 10.4, { foot: ctx.h(tx, tz) - LAKE.level - 0.8, plaque: atlas.vsign3 }));
  for (const s of [-1, 1]) ctx.cyl(tx + s * 0.6, tz + s * 5.1, 1.0, LAKE.level + 12.5);

  // shore stones, reeds and anglers
  const R = ctx.rng;
  for (let i = 0; i < 420; i++) {
    const a = R() * TAU;
    let x = LAKE.x, z = LAKE.z;
    for (let k = 0.7; k < 1.3; k += 0.01) {
      x = LAKE.x + Math.cos(a) * LAKE.rx * k;
      z = LAKE.z + Math.sin(a) * LAKE.rz * k;
      if (ctx.h(x, z) > LAKE.level - 0.05) break;
    }
    if (Math.abs(z) > halfWidth(x) - 6) continue;
    if (i < 190) rock(ctx, x + R.range(-1.5, 1.5), z + R.range(-1.5, 1.5), R.range(0.18, 0.9), [0.1, 0.1, 0.09], { kind: i % 4 ? 'rock2' : 'mossrock' });
    else for (let k = 0; k < 3; k++) {
      const px = x + R.range(-2, 2), pz = z + R.range(-2, 2);
      if (ctx.h(px, pz) > LAKE.level - 0.5 && ctx.h(px, pz) < LAKE.level + 0.9) ctx.add(R.chance(0.6) ? 'reed' : 'tuft', px, null, pz, R() * TAU, R.range(0.45, 0.8));
    }
  }
  // jetty with moored boats on the town side
  const d = ctx.detail(996, -150);
  const jz = -138;
  let jx0 = 978;
  while (ctx.h(jx0, jz) > LAKE.level + 0.1 && jx0 < 1040) jx0 += 1;
  for (let x = jx0 - 4; x < jx0 + 14; x += 0.42) {
    d.style(S([0.26, 0.17, 0.09], M.BOARDS, 1));
    d.box(x, LAKE.level + 0.42, jz, 0.38, 0.09, 2.3);
  }
  d.style(S(C.darkWood, M.WOOD, 1));
  for (let x = jx0 - 3; x < jx0 + 15; x += 3.4) for (const s of [-1, 1]) d.cylinder(x, LAKE.level - 3, jz + s * 1.15, 0.13, 0.12, 3.9, 8);
  for (let k = 0; k < 3; k++) life.vehicle(ctx, 'rowboat', jx0 + 4 + k * 4, LAKE.level, jz + 2.4, Math.PI / 2 + R.range(-0.1, 0.1), { tint: [[0.5, 0.06, 0.03], [0.6, 0.55, 0.42], [0.05, 0.15, 0.3]][k] });
  life.person(ctx, 'man', jx0 + 13.4, LAKE.level + 0.5, jz - 0.4, 0, { act: ACT.net });
  life.person(ctx, 'woman', jx0 + 9, LAKE.level + 0.5, jz + 0.6, 0.4, { act: ACT.photo });

  // boats rowing slow rings
  const rings = [[1064, -188, 24, 18], [1128, -140, 30, 26], [1156, -218, 26, 20], [1092, -232, 18, 14], [1084, -122, 14, 12]];
  rings.forEach(([cx, cz, rx, rz], i) => {
    const path = new Path(ctx, ovalPoints(cx, cz, rx, rz, 14, 0.12, 40 + i), { y: LAKE.level, closed: true });
    const speed = 0.7 + i * 0.13, offset = i * 31;
    life.drive(ctx, 'rowboat', path, { speed, offset, tint: [[0.55, 0.07, 0.03], [0.62, 0.57, 0.45], [0.05, 0.18, 0.32], [0.45, 0.3, 0.1], [0.1, 0.28, 0.2]][i], bob: 0.025, riders: [{ kind: i % 2 ? 'man' : 'woman', x: 0.1, y: -0.12, z: 0, yaw: Math.PI, act: ACT.paddle }, ...(i % 2 ? [] : [{ kind: 'woman', x: -1.15, y: -0.12, z: 0, yaw: 0, act: ACT.sit }])] });
    const o = {};
    water.boat(0, (t) => {
      path.at(offset + speed * t, o);
      return { x: o.x, z: o.z, y: LAKE.level, hx: o.hx, hz: o.hz, speed };
    }, 1.9, 0.75);
  });
  // carp under the surface near the gate
  for (let i = 0; i < 26; i++) {
    const cx = tx + R.range(-12, 8), cz = tz + R.range(-14, 14), rr = R.range(2, 7), sp = R.range(0.1, 0.3), ph = R() * TAU;
    life.custom(ctx, 'f', 'koi', (t, o) => {
      const a = ph + t * sp;
      o.x = cx + Math.cos(a) * rr;
      o.z = cz + Math.sin(a) * rr;
      o.y = LAKE.level - 0.55 - Math.sin(a * 2 + ph) * 0.18;
      o.yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
    }, { tint: R.pick([[0.8, 0.3, 0.04], [0.82, 0.8, 0.75], [0.12, 0.1, 0.07]]), scale: R.range(0.7, 1.1) });
  }
  // lakeside promenade people
  stroll(life, ctx, ['man', 'woman', 'photog', 'hiker'], new Path(ctx, linePoints(lakeRoad, 10), { closed: false }), 30, { speed: [0.7, 1.4], lane: 1.4 });
}

// ---- town ------------------------------------------------------------------------
function vending(ctx, x, y, z, yaw, atlas, kind) {
  const d = ctx.detail(x, z);
  const body = kind === 'vendRed' ? [0.42, 0.03, 0.02] : kind === 'vendBlue' ? [0.02, 0.07, 0.3] : [0.6, 0.62, 0.66];
  d.at(x, y, z, yaw, () => {
    d.style(S(body, M.PAINT, 0.25));
    d.rbox(0, 0.02, 0, 1.05, 1.86, 0.7, 0.045);
    picture(d, atlas[kind], [-0.47, 0.12, 0.357], [0.47, 0.12, 0.357], [0.47, 1.82, 0.357], [-0.47, 1.82, 0.357], { m: M.SIGN, emissive: 0.75 });
    d.style(S([0.75, 0.85, 1.0], M.LAMP, 0, 0.55));
    d.box(0, 1.87, 0.26, 0.96, 0.05, 0.16);
  });
  ctx.block(x, z, 0.55, 0.38, yaw, y + 1.95);
  ctx.lamp(x + Math.sin(yaw) * 0.9, y + 1.2, z + Math.cos(yaw) * 0.9, [0.55, 0.68, 0.9], 2.8, 0.45);
}

function machiya(ctx, x, y, z, yaw, w, d, atlas, R, life) {
  const g = ctx.geo(x, z), dt = ctx.detail(x, z), mc = ctx.micro(x, z);
  const floors = R.chance(0.72) ? 2 : 1;
  const H = floors === 2 ? 5.5 : 3.15;
  const dark = R.chance(0.55);
  const wallC = dark ? R.pick([[0.085, 0.05, 0.03], [0.15, 0.09, 0.05], [0.055, 0.05, 0.048], [0.2, 0.1, 0.05]]) : R.pick([[0.68, 0.63, 0.52], [0.55, 0.49, 0.38], [0.46, 0.45, 0.42], [0.5, 0.36, 0.24]]);
  const wallM = dark ? M.BOARDS : M.PLASTER;
  const roofC = R.pick([[0.058, 0.066, 0.085], [0.075, 0.082, 0.095], [0.045, 0.05, 0.06], [0.09, 0.065, 0.055], [0.05, 0.075, 0.085]]);
  const roof = S(roofC, M.ROOF_JP);
  const shop = R.chance(0.42);
  const front = d / 2;
  const frame = S([0.065, 0.038, 0.02], M.WOOD);
  ctx.clear(x, z, w / 2 + 0.9, d / 2 + 1.2, yaw);
  ctx.block(x, z, w / 2 + 0.35, d / 2 + 0.7, yaw, y + H + 1.9);
  g.at(x, y, z, yaw, () => {
    walls(g, w, H, d, S(wallC, wallM));
    gableRoof(g, w, d, H, floors === 2 ? 1.75 : 1.55, 0.72, roof, { gable: S(wallC, wallM), ridge: S([0.04, 0.045, 0.055], M.PAINT, 0.45) });
    if (floors === 2) {
      // tiled eave over the ground floor
      g.style(roof);
      g.quad([-w / 2 - 0.2, 2.62, front + 1.05], [w / 2 + 0.2, 2.62, front + 1.05], [w / 2 + 0.2, 3.12, front], [-w / 2 - 0.2, 3.12, front], [[0, 0], [w + 0.4, 0], [w + 0.4, 1.2], [0, 1.2]]);
      g.style(frame);
      g.quad([w / 2 + 0.2, 2.52, front + 1.05], [-w / 2 - 0.2, 2.52, front + 1.05], [-w / 2 - 0.2, 3.02, front], [w / 2 + 0.2, 3.02, front]);
      g.box(0, 2.5, front + 1.04, w + 0.4, 0.13, 0.07);
    }
  });
  dt.at(x, y, z, yaw, () => {
    // posts and rails
    dt.style(frame);
    for (const px of [-w / 2 + 0.07, w / 2 - 0.07]) dt.box(px, 0, front + 0.02, 0.15, H, 0.09, 'zy');
    dt.box(0, H - 0.18, front + 0.02, w, 0.16, 0.09, 'z');
    if (floors === 2) dt.box(0, 3.16, front + 0.02, w, 0.14, 0.09, 'z');
    // ground floor frontage
    const doorW = Math.min(w - 1.2, shop ? w - 1.1 : 2.1);
    const nPanel = Math.max(2, Math.round(doorW / 0.95));
    const lit = shop ? R.range(0.45, 0.85) : R.chance(0.35) ? 0.45 : 0.08;
    for (let k = 0; k < nPanel; k++) {
      const px = -doorW / 2 + (k + 0.5) * (doorW / nPanel);
      dt.style(S([0.62, 0.5, 0.3], M.SHOJI, 0, lit));
      dt.quad([px - doorW / nPanel / 2 + 0.03, 0.12, front + 0.012], [px + doorW / nPanel / 2 - 0.03, 0.12, front + 0.012], [px + doorW / nPanel / 2 - 0.03, 2.2, front + 0.012], [px - doorW / nPanel / 2 + 0.03, 2.2, front + 0.012]);
      dt.style(frame);
      dt.box(px - doorW / nPanel / 2, 0.08, front + 0.03, 0.065, 2.18, 0.05, 'zyY');
    }
    dt.style(frame);
    dt.box(doorW / 2, 0.08, front + 0.03, 0.065, 2.18, 0.05, 'zyY');
    dt.box(0, 2.2, front + 0.05, doorW + 0.2, 0.1, 0.08, 'z');
    // wooden lattice (koshi) beside the door
    const side = (w - doorW) / 2 - 0.25;
    if (side > 0.5) {
      for (const s of [-1, 1]) {
        const cx = s * (doorW / 2 + 0.12 + side / 2);
        dt.style(S([0.4, 0.3, 0.16], M.SHOJI, 0, R.chance(0.4) ? 0.4 : 0.05));
        dt.quad([cx - side / 2, 0.55, front + 0.01], [cx + side / 2, 0.55, front + 0.01], [cx + side / 2, 2.15, front + 0.01], [cx - side / 2, 2.15, front + 0.01]);
        dt.style(frame);
        for (let q = 0; q <= side / 0.14; q++) dt.box(cx - side / 2 + q * 0.14, 0.5, front + 0.09, 0.045, 1.7, 0.045, 'z');
        dt.box(cx, 0.5, front + 0.09, side + 0.1, 0.07, 0.07, 'z');
        dt.box(cx, 2.16, front + 0.09, side + 0.1, 0.07, 0.07, 'z');
      }
    }
    // upper windows
    if (floors === 2) {
      const n = Math.max(1, Math.floor((w - 0.8) / 2.0));
      for (let k = 0; k < n; k++) {
        const px = (k - (n - 1) / 2) * ((w - 0.6) / n);
        windowAt(dt, px, 4.2, front, 1.35, 1.25, { style: 'shoji', lit: R.chance(0.4) ? R.range(0.35, 0.8) : 0.02, frame: [0.07, 0.04, 0.02] });
      }
      if (R.chance(0.3)) {
        // futon airing over a rail
        dt.style(S([0.05, 0.03, 0.02], M.WOOD));
        dt.box(0, 3.55, front + 0.22, w * 0.66, 0.05, 0.05);
        dt.style(S(R.pick([[0.8, 0.76, 0.68], [0.55, 0.12, 0.1], [0.1, 0.2, 0.4]]), M.FABRIC, 0.4, 0, 0.04));
        dt.box(R.range(-w * 0.15, w * 0.15), 3.05, front + 0.23, R.range(0.9, 1.5), 0.55, 0.09);
      }
    }
    // side and back windows
    for (const [syaw, off, span] of [[Math.PI, d / 2, w], [Math.PI / 2, w / 2, d], [-Math.PI / 2, w / 2, d]]) {
      dt.at(0, 0, 0, syaw, () => {
        for (let f = 0; f < floors; f++) {
          if (R.chance(0.3)) continue;
          windowAt(dt, R.range(-span * 0.22, span * 0.22), 1.6 + f * 2.65, off, 1.15, 1.0, { lit: R.chance(0.2) ? 0.6 : 0, frame: [0.1, 0.06, 0.04] });
        }
      });
    }
    // air conditioner, drain pipe
    dt.style(S([0.6, 0.62, 0.6], M.PAINT, 0.5));
    if (R.chance(0.6)) dt.box(-w / 2 - 0.22, R.range(0.2, 3.2), R.range(-d * 0.25, d * 0.25), 0.32, 0.55, 0.8);
    dt.style(S([0.18, 0.17, 0.16], M.METAL));
    dt.cylinder(w / 2 + 0.07, 0, front - 0.3, 0.045, 0.045, H, 6, false);
    // noren curtain, sign and lanterns for shops
    if (shop) {
      const cols = [[0.03, 0.06, 0.2], [0.45, 0.03, 0.025], [0.05, 0.13, 0.08], [0.82, 0.76, 0.62], [0.35, 0.16, 0.03]];
      const nc = R.pick(cols);
      const nw = Math.min(doorW, 2.6);
      const panels = 4;
      dt.style(S([0.06, 0.04, 0.02], M.WOOD));
      dt.box(0, 2.23, front + 0.16, nw + 0.2, 0.05, 0.05);
      for (let k = 0; k < panels; k++) {
        const x0 = -nw / 2 + (k * nw) / panels + 0.025, x1 = x0 + nw / panels - 0.05;
        const i0 = dt.count;
        dt.style(S(nc, M.FABRIC));
        dt.card([x0, 1.55, front + 0.17], [x1, 1.55, front + 0.17], [x1, 2.23, front + 0.17], [x0, 2.23, front + 0.17]);
        for (const q of [0, 1, 4, 5]) dt.mat[(i0 + q) * 4 + 3] = 0.12;
      }
      const sign = R.pick(['ramen', 'sake', 'tea', 'rice', 'izakaya', 'hotelJ', 'ramen', 'izakaya']);
      const rect = atlas[sign];
      const sh = rect.aspect > 2 ? 0.52 : 0.75;
      signBoard(dt, rect, 0, floors === 2 ? 3.42 : 2.72, front + (floors === 2 ? 0.09 : 0.12), Math.min(w - 0.5, sh * rect.aspect), sh, { emissive: R.chance(0.45) ? 0.35 : 0 });
      if (R.chance(0.75)) {
        const red = R.chance(0.7);
        for (const s of [-1, 1]) {
          lanternPaper(dt, s * (nw / 2 + 0.28), 1.8, front + 0.3, { color: red ? [0.75, 0.06, 0.015] : [0.85, 0.76, 0.55], glow: 0.55, glyph: 1 + (R() * 5 | 0) });
        }
      }
      if (floors === 2 && R.chance(0.5)) {
        // vertical sign on a bracket
        const v = R.pick(['vsign1', 'vsign2', 'vsign3']);
        dt.at(w / 2 - 0.2, 0, front + 0.52, Math.PI / 2, () => {
          signBoard(dt, atlas[v], 0, 4.0, 0.045, 0.5, 2.0, { emissive: 0.4 });
          dt.at(0, 0, -0.07, Math.PI, () => signBoard(dt, atlas[v], 0, 4.0, 0.025, 0.5, 2.0, { emissive: 0.4 }));
        });
      }
      // crates, barrels and display bench
      dt.style(S([0.42, 0.28, 0.13], M.WOOD));
      if (R.chance(0.5)) for (let k = 0; k < 3; k++) dt.at(-w / 2 + 0.5 + k * 0.46, 0, front + 0.6, R.range(-0.2, 0.2), () => crate(dt, 0.42, 0.3, 0.38));
      if (sign === 'sake') for (let k = 0; k < 6; k++) dt.at(w / 2 - 0.5 - (k % 3) * 0.56, Math.floor(k / 3) * 0.56, front + 0.55, 0, () => barrel(dt, 0.27, 0.55, S([0.72, 0.66, 0.5], M.ROPE)));
    }
  });
  mc.at(x, y, z, yaw, () => {
    for (let k = 0; k < 6; k++) {
      if (!R.chance(0.6)) continue;
      const px = R.range(-w / 2 + 0.2, w / 2 - 0.2);
      if (Math.abs(px) < 1.1) continue;
      mc.at(px, 0, front + R.range(0.25, 0.55), 0, () => {
        const s = R.range(0.4, 0.75);
        pot(mc, s, S(R.pick([[0.35, 0.11, 0.05], [0.1, 0.12, 0.2], [0.18, 0.17, 0.15]]), M.PLAIN, 0.6));
        // sprigs of leaves spilling from the pot
        const leaf = R.pick([[0.045, 0.13, 0.025], [0.08, 0.17, 0.035], [0.06, 0.11, 0.03]]);
        const bloom = R.chance(0.35);
        for (let j = 0; j < 46; j++) {
          const a = R() * TAU, rr = Math.sqrt(R()) * 0.24, yy = 0.55 * s + R() * 0.28 * (1 - rr * 2);
          const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr, u = R() * TAU, l = R.range(0.045, 0.085);
          mc.style(S(bloom && j % 7 === 0 ? [0.6, 0.14, 0.24] : leaf, M.PLAIN, 0.6, 0, 0.04));
          const i0 = [cx - Math.cos(u) * l, yy, cz - Math.sin(u) * l], i1 = [cx + Math.sin(u) * l * 0.5, yy + 0.03, cz - Math.cos(u) * l * 0.5], i2 = [cx + Math.cos(u) * l, yy + 0.045, cz + Math.sin(u) * l];
          mc.triangle(i0, i1, i2);
          mc.triangle(i2, i1, i0);
        }
      });
    }
    if (R.chance(0.18)) mc.at(R.range(-w * 0.3, w * 0.3), 0, front + 0.75, Math.PI / 2 + R.range(-0.06, 0.06), () => bicycle(mc, R.pick([C.red, C.blue, C.darkSteel, C.green, C.white])), 1, 0, 0);
  });
  if (shop && R.chance(0.6)) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    ctx.lamp(x + fx * (front + 1.0), y + 2, z + fz * (front + 1.0), [1.0, 0.45, 0.14], 4.2, 0.55);
  }
}

function konbini(ctx, atlas, life, x, z) {
  const y = ctx.h(x, z), w = 19, d = 10, H = 4.1;
  const yaw = -Math.PI / 2;           // glass front faces -x
  const g = ctx.geo(x, z), dt = ctx.detail(x, z);
  ctx.clear(x - 3, z, 12, 12);
  ctx.block(x, z, w / 2 + 0.3, d / 2 + 0.3, yaw, y + H + 0.8);
  g.at(x, y, z, yaw, () => {
    walls(g, w, H, d, S([0.72, 0.71, 0.66], M.PLASTER));
    flatRoof(g, w, d, H, S([0.6, 0.6, 0.56], M.CONCRETE));
    g.style(S([0.12, 0.13, 0.14], M.METAL));
    for (let k = 0; k < 4; k++) g.box(-6 + k * 4, H + 0.05, -1.5, 1.6, 0.75, 1.4);
  });
  dt.at(x, y, z, yaw, () => {
    picture(dt, atlas.konbiniFront, [-w / 2 + 0.5, 0.12, d / 2 + 0.02], [w / 2 - 0.5, 0.12, d / 2 + 0.02], [w / 2 - 0.5, 2.92, d / 2 + 0.02], [-w / 2 + 0.5, 2.92, d / 2 + 0.02], { m: M.SIGN, emissive: 0.72 });
    dt.style(S([0.7, 0.72, 0.74], M.METAL, 0.2));
    for (let k = 0; k <= 8; k++) dt.box(-w / 2 + 0.5 + (k * (w - 1)) / 8, 0.1, d / 2 + 0.06, 0.07, 2.85, 0.08, 'z');
    dt.box(0, 2.9, d / 2 + 0.06, w - 0.9, 0.1, 0.1, 'z');
    signBoard(dt, atlas.konbiniSign, 0, 3.5, d / 2 + 0.2, w - 0.3, 0.98, { emissive: 0.8, back: [0.6, 0.6, 0.6], depth: 0.18 });
    for (let k = 0; k < 3; k++) {
      dt.style(S([[0.05, 0.24, 0.12], [0.7, 0.35, 0.02], [0.04, 0.1, 0.35]][k], M.PAINT, 0.4));
      dt.rbox(w / 2 - 1.2 - k * 0.62, 0, d / 2 + 0.55, 0.55, 1.05, 0.5, 0.05);
    }
  });
  for (let k = -2; k <= 2; k++) ctx.lamp(x - d / 2 - 1.6, y + 2.6, z + k * 3.6, [0.85, 0.9, 1.0], 4.5, 0.6);
  vending(ctx, x - d / 2 - 0.5, y, z + w / 2 + 0.9, yaw, atlas, 'vendRed');
  vending(ctx, x - d / 2 - 0.5, y, z + w / 2 + 2.05, yaw, atlas, 'vendBlue');
  for (let k = 0; k < 9; k++) {
    dt.at(x - d / 2 - 1.5, y, z - w / 2 - 0.4 + k * 0.58, ctx.rng.range(-0.05, 0.05), () => bicycle(dt, ctx.rng.pick([C.red, C.blue, C.darkSteel, C.white, C.teal])));
  }
  mill(life, ctx, ['man', 'woman', 'man'], x - d / 2 - 2.4, z + 3, 1.0, 5.5, 7, { act: [ACT.idle, ACT.wave, ACT.carry] });
}

function town(ctx, atlas, life) {
  const R = rng(5150);
  const xs = [812, 850, 888, 926, 964, 1003];
  const zs = [-203, -183, -131, -79, -27, 25, 77, 124];
  const laneX = (k, z) => (k < 5 ? lanes[k].near(xs[k], clamp(z, -195, 118)).px : 1006);
  // how far a point is out of the lake (nothing of the town stands in the water)
  const flooded = (px, pz, margin) => ellSD(px, pz, LAKE.x, LAKE.z, LAKE.rx, LAKE.rz) + noise2(px * 0.024, pz * 0.024) * 13 + noise2(px * 0.07, pz * 0.07) * 3 < margin;
  for (let col = 0; col < 5; col++) {
    for (let row = 0; row < 7; row++) {
      const za = zs[row] + 3.4, zb = zs[row + 1] - 3.4;
      if (col === 0 && (row === 3 || row === 4)) continue;        // station square
      if (col === 2 && row === 4) { konbini(ctx, atlas, life, 901, 0); }
      for (const side of [-1, 1]) {
        if (col === 2 && row === 4 && side === -1) continue;
        let z = za + R.range(0, 0.8);
        while (z < zb - 4.2) {
          const w = Math.min(R.range(5.2, 9.4), zb - z);
          const d = R.range(6.8, 10.2);
          const mid = z + w / 2;
          const lx = side < 0 ? laneX(col, mid) + 3.6 + d / 2 : laneX(col + 1, mid) - 3.6 - d / 2;
          // nothing is built out over the lake
          const afloat = [-1, 0, 1].some((k) => flooded(lx + d / 2 + 1.5, mid + (k * w) / 2, 6));
          if (!afloat && (mid < 112 || lx < 985)) {
            machiya(ctx, lx, ctx.h(lx, mid), mid, side < 0 ? -Math.PI / 2 : Math.PI / 2, w - 0.25, d, atlas, R, life);
          }
          z += w + R.range(0.15, 0.9);
        }
      }
      // back gardens between the two rows
      const cx = (xs[col] + xs[col + 1]) / 2;
      for (let k = 0; k < 9; k++) {
        const px = cx + R.range(-4.5, 4.5), pz = R.range(za + 2, zb - 2);
        if (flooded(px, pz, 3)) continue;
        if (R.chance(0.35)) ctx.add(R.pick(['cherry', 'cherry2', 'maple', 'broad2']), px, null, pz, R() * TAU, R.range(0.45, 0.72));
        else ctx.add(R.pick(['bush', 'scrub', 'tuft', 'flowers']), px, null, pz, R() * TAU, R.range(0.6, 1.1));
      }
      if (R.chance(0.55) && !flooded(cx, za + 8, 8)) {
        const pz = R.range(za + 4, zb - 8), py = ctx.h(cx, pz);
        const d = ctx.micro(cx, pz);
        d.style(S(C.darkSteel, M.METAL));
        for (const q of [0, 5]) d.cylinder(cx, py, pz + q, 0.04, 0.04, 2.1, 6, false);
        laundry(d, [cx, py + 2.05, pz], [cx, py + 2.05, pz + 5], R, { colors: [[0.82, 0.8, 0.76], [0.08, 0.16, 0.36], [0.55, 0.07, 0.05], [0.3, 0.32, 0.34], [0.8, 0.55, 0.2]] });
      }
    }
  }
  // station square: bicycle racks, bus stop, taxis, trees and a clock
  const sq = ctx.detail(822, 0);
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < 24; k++) {
      const px = 806 + row * 4.2, pz = -22 + k * 0.62;
      sq.at(px, ctx.h(px, pz), pz, ctx.rng.range(-0.05, 0.05), () => bicycle(sq, R.pick([C.red, C.blue, C.darkSteel, C.white, C.teal, C.green, C.yellow])));
    }
    cable(sq, [806 + row * 4.2 + 0.7, 6.0, -23], [806 + row * 4.2 + 0.7, 6.0, -7.5], 0.0, 0.03, S(C.steel, M.METAL), 2);
  }
  for (let k = 0; k < 4; k++) life.vehicle(ctx, 'taxi', 828, ctx.h(828, 4 + k * 6.2), 4 + k * 6.2, -Math.PI / 2, { tint: [[0.8, 0.6, 0.02], [0.04, 0.06, 0.1], [0.8, 0.8, 0.8], [0.05, 0.2, 0.12]][k] });
  life.vehicle(ctx, 'bus', 838, ctx.h(838, 14), 14, -Math.PI / 2, { tint: [0.75, 0.76, 0.72] });
  sq.style(S(C.darkSteel, M.METAL));
  sq.cylinder(819, 5.4, 14, 0.14, 0.1, 4.6, 8);
  sq.style(S([0.9, 0.9, 0.86], M.LAMP, 0, 0.5));
  sq.at(819, 10.4, 14, -Math.PI / 2, () => { sq.cylinder(0, -0.0, 0, 0.02, 0.02, 0.02, 4); sq.sphere(0, 0, 0, 0.55, 0.55, 0.12, 20, 10); });
  sq.style(S(C.black, M.PLAIN, 0.5));
  sq.box(818.86, 10.4, 14, 0.03, 0.4, 0.05);
  sq.box(818.86, 10.37, 13.86, 0.03, 0.05, 0.3);
  for (const [px, pz] of [[820, -2], [820, 24], [836, -24], [842, 26], [836, -4]]) ctx.add('cherry', px, null, pz, R() * TAU, R.range(0.7, 0.95));
  mill(life, ctx, ['man', 'woman', 'man', 'woman', 'kimono'], 818, 6, 9, 16, 46, { act: [ACT.idle, ACT.idle, ACT.carry, ACT.wave] });
  stroll(life, ctx, ['man', 'woman'], new Path(ctx, [[782, -20], [800, -6], [824, -2], [838, 18], [812, 30], [786, 12]]), 34, { speed: [0.9, 1.6], lane: 1.6 });
  // extra vending machines about the lanes
  const kinds = ['vendRed', 'vendBlue', 'vendWhite'];
  for (let i = 0; i < 30; i++) {
    const k = R.int(0, 5), z = R.range(-170, 105);
    const side = R.chance(0.5) ? -1 : 1;
    const x = laneX(k, z) + side * 3.15;
    const yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    const n = R.int(1, 3);
    for (let q = 0; q < n && !flooded(x, z, 5); q++) vending(ctx, x, ctx.h(x, z + q * 1.12), z + q * 1.12, yaw, atlas, R.pick(kinds));
  }
  // poles and wires over the lanes
  for (let k = 0; k < 5; k++) {
    const pts = [];
    for (let z = -192; z <= 114; z += 51) pts.push([laneX(k, z) + 2.75, z]);
    poleLine(ctx, pts, { h: 8.6 + (k % 2) * 0.6, gap: 26 });
  }
  for (let k = 5; k < lanes.length; k += 2) poleLine(ctx, linePoints(lanes[k], 30).map(([x, z]) => [x, z + 2.6]), { h: 7.8, gap: 28, wires: 2 });
  // lantern strings over the shopping lane
  const d = ctx.detail(888, -40);
  for (let z = -120; z <= 70; z += 7.5) {
    const lx = laneX(2, z);
    const g = ctx.detail(lx, z);
    cable(g, [lx - 3.4, 9.9, z], [lx + 3.4, 9.9, z], 0.35, 0.012);
    for (let k = -2; k <= 2; k++) {
      const u = (k + 3) / 6;
      lanternPaper(g, lx - 3.4 + u * 6.8, 9.9 - 0.35 * 4 * u * (1 - u) - 0.46, z, { color: k % 2 ? [0.82, 0.72, 0.5] : [0.78, 0.07, 0.015], r: 0.15, h: 0.36, glow: 0.6 });
    }
    ctx.lamp(lx, 7.5, z, [1.0, 0.45, 0.14], 5.5, 0.45);
  }
  // street lamps
  for (let k = 0; k < 5; k++) {
    for (let z = -170; z < 110; z += 34) {
      const x = laneX(k, z) - 2.8;
      const g = ctx.detail(x, z);
      const y = ctx.h(x, z);
      g.style(S(C.darkWood, M.WOOD));
      g.box(x, y, z, 0.14, 2.5, 0.14);
      g.style(S([0.9, 0.78, 0.5], M.SHOJI, 0, 0.8));
      g.box(x, y + 2.5, z, 0.36, 0.46, 0.36);
      g.style(S([0.06, 0.07, 0.09], M.PLAIN, 0.5));
      g.lathe(x, y + 2.96, z, [[0.34, 0], [0.12, 0.17], [0.02, 0.22]], 8);
      ctx.lamp(x, y + 2.4, z, [1.0, 0.58, 0.24], 5.0, 0.5);
    }
  }
  // carp streamers
  for (const [px, pz] of [[846, -150], [930, 60], [884, -168], [960, -90], [852, 90]]) {
    const y = ctx.h(px, pz);
    const g = ctx.detail(px, pz);
    g.style(S([0.8, 0.8, 0.78], M.PAINT, 0.4));
    g.cylinder(px, y, pz, 0.09, 0.06, 12, 8);
    g.style(GOLD);
    g.sphere(px, y + 12.15, pz, 0.18, 0.18, 0.18, 10, 6);
    const cols = [[0.04, 0.04, 0.05], [0.7, 0.05, 0.02], [0.03, 0.18, 0.5]];
    for (let k = 0; k < 3; k++) {
      const yy = y + 11.4 - k * 1.25, len = 3.2 - k * 0.45;
      const segs = 7;
      for (let s = 0; s < segs; s++) {
        const u0 = s / segs, u1 = (s + 1) / segs;
        const rad = (u) => (0.42 - k * 0.05) * (u < 0.1 ? 0.75 + u * 2.5 : 1 - (u - 0.1) * 0.72);
        const i0 = g.count;
        g.style(S(s % 2 ? cols[k] : [0.8, 0.76, 0.66], M.FABRIC));
        for (let q = 0; q < 6; q++) {
          const a0 = (q / 6) * TAU, a1 = ((q + 1) / 6) * TAU;
          const p = (u, a) => [px + u * len, yy + Math.sin(a) * rad(u) - u * u * 0.45, pz + Math.cos(a) * rad(u)];
          g.quad(p(u0, a0), p(u1, a0), p(u1, a1), p(u0, a1));
        }
        for (let v = i0; v < g.count; v++) g.mat[v * 4 + 3] = 0.5 * ((g.pos[v * 3] - px) / len) ** 2;
      }
    }
  }

  // townspeople on every lane
  lanes.forEach((line, k) => {
    const path = new Path(ctx, streetLoop(linePoints(line, 14), 1.45));
    stroll(life, ctx, ['man', 'woman', 'man', 'woman', 'kimono'], path, k === 2 ? 92 : k < 5 ? 30 : 18, { speed: [0.7, 1.5], lane: 0.65 });
    if (k % 2 === 0) {
      for (let i = 0; i < 3; i++) life.drive(ctx, 'bike', path, { speed: ctx.rng.range(3, 4.6), offset: ctx.rng() * path.length, lane: -0.5, tint: [ctx.rng() * 0.5, 0.1, ctx.rng() * 0.4], riders: [{ kind: ctx.rng.chance(0.5) ? 'man' : 'woman', x: -0.1, y: 0.0, z: 0, act: ACT.cycle }] });
    }
  });
  for (let i = 0; i < 60; i++) {
    const k = R.int(0, 5), z = R.range(-175, 108);
    const x = laneX(k, z) + R.range(-2.4, 2.4);
    const kind = R.pick(['man', 'woman', 'kimono', 'woman']), yaw = R() * TAU;
    const act = R.pick([ACT.idle, ACT.idle, ACT.wave, ACT.photo]);
    if (!flooded(x, z, 7)) life.person(ctx, kind, x, null, z, yaw, { act });
  }
  // cars on the ring road and farm road
  const ring = new Path(ctx, streetLoop(linePoints(townRoad, 14, 0, townRoad.length - 70), 1.55));
  for (let i = 0; i < 12; i++) life.drive(ctx, R.pick(['hatch', 'car', 'hatch', 'suv']), ring, { speed: 6.5, offset: (i / 12) * ring.length, tint: R.pick([[0.8, 0.8, 0.8], [0.5, 0.04, 0.02], [0.04, 0.09, 0.22], [0.2, 0.22, 0.24], [0.7, 0.68, 0.5]]) });
}

// ---- viaduct, station and shinkansen -----------------------------------------------
function viaduct(ctx, atlas, life) {
  const vx = VIADUCT.x, deck = VIADUCT.y, Z = VIADUCT.tunnelZ;
  const conc = S([0.42, 0.41, 0.37], M.CONCRETE);
  const steel = S([0.2, 0.2, 0.21], M.METAL);
  for (let z = -Z - 2; z < Z + 2; z += 12) {
    const g = ctx.geo(vx, z + 6);
    g.style(conc);
    g.box(vx, deck - 1.35, z + 6, 9.6, 0.95, 12.02);
    g.box(vx, deck - 2.0, z + 6, 5.6, 0.66, 12.02, 'Y');
    for (const s of [-1, 1]) {
      if (s > 0 && z > STATION.z0 - 12 && z < STATION.z1) continue;
      g.box(vx + s * 4.72, deck - 0.45, z + 6, 0.22, 1.35, 12.02);
      g.box(vx + s * 4.72, deck + 0.9, z + 6, 0.34, 0.12, 12.02);
    }
    g.style(S([0.15, 0.13, 0.115], M.COBBLE));
    g.box(vx, deck - 0.42, z + 6, 8.8, 0.16, 12.02, 'y');
    const d = ctx.detail(vx, z + 6);
    d.style(S([0.13, 0.11, 0.095], M.CONCRETE));
    for (let q = 0.3; q < 12; q += 0.65) for (const tx of [-2.2, 2.2]) d.box(vx + tx, deck - 0.28, z + q, 2.5, 0.1, 0.24, 'y');
    d.style(S([0.3, 0.27, 0.24], M.METAL));
    for (const tx of [-2.2, 2.2]) for (const s of [-0.72, 0.72]) d.box(vx + tx + s, deck - 0.2, z + 6, 0.075, 0.17, 12.02, 'yzZ');
  }
  for (let z = -Z + 10; z < Z; z += 24) {
    const g = ctx.geo(vx, z);
    const gy = ctx.h(vx, z);
    g.style(conc);
    g.rbox(vx, gy - 1, z, 3.4, deck - 2.4 - gy + 1, 2.2, 0.35);
    g.rbox(vx, deck - 2.6, z, 8.6, 0.65, 2.6, 0.12);
    ctx.block(vx, z, 1.9, 1.3, 0, deck - 2.2);
  }
  ctx.block(vx, 0, 5.2, Z, 0, deck + 1.0);
  // catenary masts and wires
  for (let z = -Z + 6; z <= Z - 6; z += 33) {
    const g = ctx.detail(vx, z);
    g.style(steel);
    g.cylinder(vx - 4.45, deck - 0.4, z, 0.14, 0.11, 7.2, 8);
    g.tube([[vx - 4.45, deck + 6.4, z], [vx + 3.0, deck + 6.4, z]], 0.07, 5);
    g.tube([[vx - 4.45, deck + 5.2, z], [vx - 0.9, deck + 6.4, z]], 0.04, 4);
    if (z + 33 <= Z - 6) {
      for (const tx of [-2.2, 2.2]) {
        cable(g, [vx + tx, deck + 6.35, z], [vx + tx, deck + 6.35, z + 33], 0.5, 0.012);
        cable(g, [vx + tx, deck + 5.2, z], [vx + tx, deck + 5.2, z + 33], 0.02, 0.012);
      }
    }
  }
  // tunnel portals
  for (const s of [-1, 1]) {
    const pz = s * (Z - 0.5);
    const g = ctx.geo(vx, pz);
    g.at(vx, deck - 0.45, pz, s > 0 ? Math.PI : 0, () => {
      g.style(conc);
      for (const q of [-1, 1]) g.box(q * 6.4, -6, -0.4, 2.8, 14.5, 2.2);
      const n = 12;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI;
        const p = (a, r) => [Math.cos(a) * r, 2.6 + Math.sin(a) * r * 0.78];
        const A = p(a0, 5.1), B = p(a1, 5.1);
        g.quad([A[0], A[1], 0.7], [A[0], 8.5, 0.7], [B[0], 8.5, 0.7], [B[0], B[1], 0.7]);
        g.quad([B[0], B[1], 0.7], [B[0], B[1], -5], [A[0], A[1], -5], [A[0], A[1], 0.7]);
      }
      g.box(0, 8.5, -0.2, 15.6, 0.55, 2.4);
      g.style(S([0.004, 0.004, 0.005], M.PLAIN, 1));
      g.quad([-5.2, 0, -4.8], [5.2, 0, -4.8], [5.2, 7, -4.8], [-5.2, 7, -4.8]);
    });
  }
  // station platform on the town side
  const px0 = vx + 4.05, px1 = vx + 10.2, top = deck + 0.85;
  const cx = (px0 + px1) / 2;
  const z0 = STATION.z0, z1 = STATION.z1, len = z1 - z0;
  const g = ctx.geo(cx, 0), d = ctx.detail(cx, 0);
  g.style(conc);
  g.box(cx, top - 0.45, 0, px1 - px0, 0.45, len);
  g.box(px0 + 0.4, deck - 1.4, 0, 0.8, 1.9, len, 'yY');
  for (let z = z0 + 4; z < z1; z += 12) {
    const gy = ctx.h(px1 - 0.6, z);
    g.box(px1 - 0.6, gy - 0.5, z, 0.5, top - 0.45 - gy + 0.5, 0.5);
  }
  d.style(S([0.75, 0.55, 0.02], M.PAINT, 0.6));
  d.box(px0 + 0.75, top + 0.005, 0, 0.35, 0.01, len, 'y');
  d.style(S([0.85, 0.85, 0.82], M.PAINT, 0.6));
  d.box(px0 + 0.15, top + 0.005, 0, 0.12, 0.012, len, 'y');
  // canopy
  for (let z = z0 + 6; z <= z1 - 6; z += 10) {
    d.style(steel);
    d.cylinder(cx + 1.0, top, z, 0.11, 0.1, 3.9, 8, false);
    d.tube([[cx - 2.4, top + 3.75, z], [cx + 1.0, top + 3.9, z], [cx + 2.8, top + 3.8, z]], 0.07, 5);
  }
  g.style(S([0.32, 0.36, 0.4], M.CORRUGATED));
  g.quad([cx - 2.7, top + 3.82, z1 - 2], [cx + 3.1, top + 4.06, z1 - 2], [cx + 3.1, top + 4.06, z0 + 2], [cx - 2.7, top + 3.82, z0 + 2], [[0, 0], [5.8, 0], [5.8, len - 4], [0, len - 4]]);
  g.style(S([0.72, 0.72, 0.68], M.PAINT, 0.5));
  g.quad([cx - 2.7, top + 3.74, z0 + 2], [cx + 3.1, top + 3.98, z0 + 2], [cx + 3.1, top + 3.98, z1 - 2], [cx - 2.7, top + 3.74, z1 - 2]);
  for (let z = z0 + 11; z < z1 - 8; z += 20) {
    d.at(cx - 1.4, top + 2.9, z, -Math.PI / 2, () => {
      signBoard(d, atlas.station, 0, 0, 0.05, 2.8, 0.7, { emissive: 0.6, back: [0.1, 0.1, 0.1] });
      d.at(0, 0, -0.07, Math.PI, () => signBoard(d, atlas.station, 0, 0, 0.03, 2.8, 0.7, { emissive: 0.6, back: [0.1, 0.1, 0.1] }));
    });
    d.style(S([0.9, 0.93, 1.0], M.LAMP, 0, 0.5));
    d.box(cx, top + 3.62, z + 5, 0.22, 0.08, 2.4);
    ctx.lamp(cx, top + 2, z + 5, [0.9, 0.92, 1.0], 5, 0.35);
    d.at(cx + 1.9, top, z + 5, -Math.PI / 2, () => bench(d, 2.2));
    vending(ctx, cx + 2.2, top, z - 3, -Math.PI / 2, atlas, z % 40 ? 'vendBlue' : 'vendWhite');
  }
  signBoard(d, atlas.stationK, px1 + 0.25, top + 4.6, 0, 6, 1.25, { emissive: 0.4 });
  fence(d, [[px1 - 0.05, top, z0], [px1 - 0.05, top, z1]], { h: 1.15, gap: 2.4, style: steel, rails: 3, picket: 0.3 });
  // stairs down to the square
  for (const [sz, dir] of [[-30, -1], [30, 1]]) {
    const n = 52;
    for (let i = 0; i < n; i++) {
      const yy = top - ((i + 1) / n) * (top - 5.45);
      d.style(conc);
      d.box(px1 + 1.2, yy - 0.35, sz + dir * i * 0.34, 2.2, 0.35, 0.36);
    }
    d.style(steel);
    for (const q of [0.12, 2.28]) d.tube([[px1 + q, top + 0.95, sz], [px1 + q, 6.45, sz + dir * (n - 1) * 0.34]], 0.04, 5);
  }
  // commuters
  const R = rng(66);
  for (let i = 0; i < 74; i++) {
    const z = R.range(z0 + 3, z1 - 3);
    const x = R.range(px0 + 1.1, px1 - 0.8);
    const waiting = R.chance(0.7);
    life.person(ctx, R.pick(['man', 'man', 'woman']), x, top, z, waiting ? Math.PI + R.range(-0.35, 0.35) : R() * TAU, { act: R.pick([ACT.idle, ACT.idle, ACT.idle, ACT.carry, ACT.photo]) });
  }
  stroll(life, ctx, ['man', 'woman'], new Path(ctx, [[px0 + 1.6, z0 + 3], [px0 + 1.7, z1 - 3], [px1 - 1.3, z1 - 3], [px1 - 1.4, z0 + 3]], { y: top, smooth: false }), 18, { speed: [0.7, 1.2], lane: 0.3 });

  // the shinkansen: sixteen-second cycle, hidden while inside the tunnels
  const trainZ = (t) => ((((t - 10.2) * 40 + 270) % 620) + 620) % 620 - 270;
  const cars = [['bullet_head', 37.8, -Math.PI / 2], ['bullet_car', 12.6, -Math.PI / 2], ['bullet_car', -12.6, -Math.PI / 2], ['bullet_head', -37.8, Math.PI / 2]];
  for (const [kind, off, yaw] of cars) {
    life.custom(ctx, 'v', kind, (t, o) => {
      const z = trainZ(t) + off;
      o.x = vx + 2.2;
      o.y = deck;
      o.z = z;
      o.yaw = yaw;
      o.hidden = Math.abs(z) > Z + 11;
    }, { tint: [1, 1, 1] });
  }
}

// ---- paddies and farms ---------------------------------------------------------------
function riceSet(world) {
  const make = (blades, h, w) => {
    const g = new Geo();
    const r = rng(77);
    for (let i = 0; i < blades; i++) {
      const a = (i / blades) * TAU + r.range(-0.3, 0.3);
      const lean = r.range(0.06, 0.17), hh = h * r.range(0.75, 1.15);
      const bx = Math.cos(a) * 0.04, bz = Math.sin(a) * 0.04;
      const sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
      g.style(S([0.13, 0.27, 0.035], M.PLAIN, 0.75, 0, 0));
      const i0 = g.count;
      g.triangle([bx - sx, 0, bz - sz], [bx + sx, 0, bz + sz], [Math.cos(a) * lean, hh, Math.sin(a) * lean]);
      g.triangle([bx + sx, 0, bz + sz], [bx - sx, 0, bz - sz], [Math.cos(a) * lean, hh, Math.sin(a) * lean]);
      g.mat[(i0 + 2) * 4 + 3] = 0.5;
      g.mat[(i0 + 5) * 4 + 3] = 0.5;
    }
    return g.build({ bones: false });
  };
  world.defineSet('rice', [
    { geometry: make(7, 0.52, 0.014), near: 0, far: 60, cell: 32, shadow: 0, size: 0.6, material: propMaterial({ instanced: true, lod: fadeRange(0, 60) }) },
    { geometry: make(3, 0.5, 0.045), near: 60, far: 230, cell: 96, shadow: 0, size: 0.6, material: propMaterial({ instanced: true, lod: fadeRange(60, 230) }) },
  ]);
}

function farmhouse(ctx, x, z, yaw, R) {
  const y = ctx.h(x, z), w = R.range(8, 10), d = R.range(6, 7);
  const g = ctx.geo(x, z), dt = ctx.detail(x, z);
  ctx.clear(x, z, w / 2 + 2, d / 2 + 2, yaw);
  ctx.block(x, z, w / 2 + 0.8, d / 2 + 0.8, yaw, y + 7);
  g.at(x, y, z, yaw, () => {
    walls(g, w, 2.7, d, S([0.17, 0.11, 0.065], M.BOARDS));
    gableRoof(g, w, d, 2.7, 4.1, 0.9, S([0.2, 0.15, 0.075], M.THATCH), { gable: S([0.5, 0.45, 0.33], M.PLASTER), ridge: S([0.1, 0.07, 0.04], M.THATCH), thick: 0.45 });
  });
  dt.at(x, y, z, yaw, () => {
    for (let k = -1; k <= 1; k++) windowAt(dt, k * (w / 3.1), 1.35, d / 2, 1.7, 1.9, { style: 'shoji', lit: k === 0 ? 0.4 : 0.05, sill: false });
    dt.style(S([0.3, 0.2, 0.11], M.BOARDS, 1));
    dt.box(0, 0.25, d / 2 + 0.7, w - 0.6, 0.14, 1.2);
    for (const s of [-1, 1]) dt.at(s * (w / 2), 0, 0, (s * Math.PI) / 2, () => windowAt(dt, 0, 3.9, 0.03, 1.1, 0.9, { style: 'shoji', lit: 0.1 }));
    // daikon drying and firewood
    for (let k = 0; k < 40; k++) {
      dt.style(S([0.26, 0.16, 0.08], M.BARK));
      dt.tube([[-w / 2 - 0.9, 0.12 + Math.floor(k / 10) * 0.18, -d / 2 + 0.4 + (k % 10) * 0.19], [-w / 2 - 0.25, 0.12 + Math.floor(k / 10) * 0.18, -d / 2 + 0.4 + (k % 10) * 0.19]], 0.085, 6);
    }
  });
}

function paddies(ctx, world, water, life) {
  riceSet(world);
  water.area(0, 'paddy', { x0: PADDY.x0, x1: PADDY.x1, z0: -312, z1: 312, step: 6, level: PADDY.level, inside: (x, z) => !!paddyInfo(x, z), section: false });
  const R = rng(2024);
  const floor = PADDY.level - 0.28;
  const cells = [];
  for (let col = 0; col < 7; col++) {
    for (let row = 0; row < 16; row++) {
      const zOff = (col % 2) * 21;
      const x0 = PADDY.x0 + col * PADDY.cellX, z0 = row * PADDY.cellZ - 400 - zOff;
      const p = paddyInfo(x0 + 19, z0 + 27);
      if (!p) continue;
      cells.push({ x0, z0, col, row });
    }
  }
  const inField = (x, z) => {
    const p = paddyInfo(x, z);
    return p && p.edge > 2.9 && stream.near(x, z).d > 6 && farmRoad.near(x, z).d > 4.8;
  };
  cells.forEach((c, i) => {
    const kind = (c.col * 5 + c.row * 3) % 7;
    const planted = kind !== 0 && kind !== 4;
    if (planted) {
      const alongX = (c.col + c.row) % 2 === 0;
      const rowGap = kind === 2 ? 1.05 : 1.25, plant = 0.62;
      const LA = alongX ? PADDY.cellX : PADDY.cellZ, LB = alongX ? PADDY.cellZ : PADDY.cellX;
      // some fields are only half planted, with farmers working the front
      const done = kind === 5 ? 0.55 : 1;
      for (let b = 3.2; b < LB - 3; b += rowGap) {
        for (let a = 3.2; a < (LA - 3) * done; a += plant) {
          const x = c.x0 + (alongX ? a : b) + R.range(-0.06, 0.06), z = c.z0 + (alongX ? b : a) + R.range(-0.06, 0.06);
          if (inField(x, z)) ctx.add('rice', x, floor, z, R() * TAU, R.range(0.8, 1.15) * (kind === 3 ? 1.35 : 1));
        }
      }
      if (done < 1) {
        const a = (LA - 3) * done + 1.2;
        for (let b = 5; b < LB - 4; b += R.range(2.4, 4)) {
          const x = c.x0 + (alongX ? a : b), z = c.z0 + (alongX ? b : a);
          if (inField(x, z)) life.person(ctx, 'farmer', x, floor - 0.04, z, alongX ? Math.PI : Math.PI / 2, { act: ACT.work });
        }
      }
    }
    // solitary farmers, egrets
    if (R.chance(0.55)) {
      for (let k = R.int(1, 4); k > 0; k--) {
        const x = c.x0 + R.range(6, 32), z = c.z0 + R.range(6, 48);
        if (inField(x, z)) life.person(ctx, 'farmer', x, floor - 0.04, z, R() * TAU, { act: R.chance(0.8) ? ACT.work : ACT.idle });
      }
    }
    if (!planted || R.chance(0.2)) {
      for (let k = R.int(1, 4); k > 0; k--) {
        const x = c.x0 + R.range(5, 33), z = c.z0 + R.range(5, 49);
        if (inField(x, z)) life.bird(ctx, 'egret', x, floor + 0.06, z, R() * TAU, { act: BACT.perch });
      }
    }
    // dike tufts and flowers
    for (let k = 0; k < 90; k++) {
      const alongZ = R.chance(0.5);
      const x = c.x0 + (alongZ ? R.range(-0.9, 0.9) : R.range(0, PADDY.cellX));
      const z = c.z0 + (alongZ ? R.range(0, PADDY.cellZ) : R.range(-0.9, 0.9));
      const p = paddyInfo(x, z);
      if (!p || p.edge > 1.3) continue;
      ctx.add(R.chance(0.12) ? 'flowers' : 'tuft', x, null, z, R() * TAU, R.range(0.35, 0.65));
    }
    if (i % 5 === 2) {
      // scarecrow: straw under an old work coat, a cloth head with a drawn face, a sedge hat
      const x = c.x0 + 1.0, z = c.z0 + R.range(10, 40);
      const y = ctx.h(x, z);
      const g = ctx.detail(x, z);
      g.style(S([0.3, 0.21, 0.1], M.WOOD));
      g.cylinder(x, y - 0.3, z, 0.045, 0.035, 1.92, 7);
      g.tube([[x, y + 1.28, z - 0.68], [x, y + 1.33, z], [x, y + 1.27, z + 0.7]], 0.028, 6);
      const coat = R.pick([[0.08, 0.14, 0.4], [0.55, 0.1, 0.05], [0.5, 0.45, 0.35]]);
      const Q = rng(Math.round(x * 31 + z * 7) + 5);
      g.style(S(coat.map((v) => v * 0.6), M.FABRIC, 0.5, 0, 0.12));
      g.lathe(x, y + 0.55, z, [[0.17, 0], [0.115, 0.34], [0.135, 0.6], [0.105, 0.78], [0.04, 0.87]], 14, { squash: 1.6 });
      for (const s of [-1, 1]) {
        g.tube([[x, y + 1.3, z + s * 0.13], [x - 0.01, y + 1.285, z + s * 0.34], [x - 0.015, y + 1.23 + s * 0.015, z + s * 0.54]], [0.085, 0.068, 0.058], 8);
        g.tube([[x - 0.012, y + 1.25, z + s * 0.42], [x - 0.03, y + 1.06, z + s * 0.45]], [0.05, 0.018], 6);
      }
      g.style(S([0.55, 0.42, 0.18], M.THATCH));
      g.lathe(x, y + 0.88, z, [[0.126, 0], [0.126, 0.05]], 14, { squash: 1.6 });
      for (const s of [-1, 1]) {
        for (let k = 0; k < 7; k++) g.tube([[x, y + 1.25, z + s * 0.55], [x + Q.range(-0.07, 0.07), y + Q.range(1.08, 1.3), z + s * Q.range(0.66, 0.8)]], [0.011, 0.002], 3);
      }
      for (let k = 0; k < 22; k++) {
        const ox = Q.range(-0.11, 0.11), oz = Q.range(-0.22, 0.22);
        g.tube([[x + ox * 0.7, y + 0.62, z + oz * 0.7], [x + ox * 1.35, y + Q.range(0.28, 0.46), z + oz * 1.3]], [0.013, 0.002], 3);
      }
      g.style(S([0.72, 0.68, 0.56], M.FABRIC, 0.4, 0, 0));
      g.sphere(x, y + 1.585, z, 0.125, 0.155, 0.13, 14, 10);
      g.style(S([0.015, 0.012, 0.01], M.PLAIN));
      for (const s of [-1, 1]) g.box(x - 0.12, y + 1.6, z + s * 0.045, 0.014, 0.022, 0.026);
      g.box(x - 0.121, y + 1.52, z, 0.014, 0.012, 0.062);
      g.style(S([0.62, 0.5, 0.26], M.THATCH));
      g.lathe(x, y + 1.665, z, [[0.33, 0], [0.19, 0.1], [0.02, 0.19]], 16);
    }
  });
  // farmers walking the dikes
  for (let col = 1; col < 7; col++) {
    const x = PADDY.x0 + col * PADDY.cellX;
    const hw = Math.min(halfWidth(x) - 34, 300);
    const path = new Path(ctx, [[x, -hw], [x, -hw * 0.3], [x, hw * 0.3], [x, hw]], { closed: false, smooth: false, y: 5.12 });
    stroll(life, ctx, ['farmer', 'farmer', 'man'], path, 5, { speed: [0.5, 1.0], lane: 0.2 });
  }
  // power tillers working two fields
  for (const [cx, cz] of [[PADDY.x0 + PADDY.cellX * 2.5, -36], [PADDY.x0 + PADDY.cellX * 4.5, 94]]) {
    const path = new Path(ctx, [[cx - 11, cz - 18], [cx + 11, cz - 18], [cx + 11, cz - 6], [cx - 11, cz - 6], [cx - 11, cz + 6], [cx + 11, cz + 6], [cx + 11, cz + 18], [cx - 11, cz + 18]], { y: floor - 0.1, smooth: false });
    life.drive(ctx, 'farmtractor', path, { speed: 1.2, tint: [0.7, 0.1, 0.03], riders: [{ kind: 'farmer', x: -0.35, y: 0.55, z: 0, act: ACT.sit }] });
  }
  // egrets crossing the fields
  for (let i = 0; i < 14; i++) {
    const cx = R.range(520, 700), cz = R.range(-150, 170), rx = R.range(30, 90), rz = R.range(40, 130), sp = R.range(0.07, 0.12), ph = R() * TAU, h = R.range(7, 19);
    life.custom(ctx, 'b', 'egret', (t, o) => {
      const a = ph + t * sp;
      o.x = cx + Math.cos(a) * rx;
      o.z = cz + Math.sin(a) * rz;
      o.y = h + Math.sin(a * 3 + ph) * 1.5;
      o.yaw = Math.atan2(-Math.cos(a) * rz, -Math.sin(a) * rx);
    }, { act: BACT.flap });
  }
  // farm road traffic
  const road = new Path(ctx, linePoints(farmRoad, 10), { closed: false });
  for (let i = 0; i < 3; i++) life.drive(ctx, 'hatch', road, { speed: 5, offset: i * 150, tint: [0.75, 0.75, 0.72], lane: 0.2 });
  for (let i = 0; i < 4; i++) life.drive(ctx, 'bike', road, { speed: 3.2, offset: 40 + i * 120, lane: 0.9, tint: [0.1, 0.2, 0.4], riders: [{ kind: i % 2 ? 'farmer' : 'woman', x: -0.1, y: 0, z: 0, act: ACT.cycle }] });
  // thatched farmhouses and kitchen gardens
  const homes = [[462, -96, 0.3], [458, 56, -1.4], [450, 118, -1.8], [752, -112, -1.5], [750, -52, -1.6], [748, 70, -1.55], [752, 146, -1.5], [455, -40, -1.3], [752, 232, -1.7], [748, -168, -1.45]];
  for (const [x, z, yaw] of homes) {
    if (Math.abs(z) > halfWidth(x) - 22) continue;
    farmhouse(ctx, x, z, yaw, R);
    for (let k = 0; k < 90; k++) {
      const px = x + R.range(-12, 12), pz = z + 11 + Math.floor(R() * 5) * 1.2;
      if (Math.abs(px - VIADUCT.x) < 8) continue;
      ctx.add(R.pick(['scrub', 'tuft', 'tuft', 'flowers']), px, null, pz, R() * TAU, R.range(0.35, 0.6));
    }
    for (let k = 0; k < 5; k++) {
      const px = x + R.range(-13, 13), pz = z - R.range(8, 15);
      if (Math.abs(px - VIADUCT.x) < 10) continue;
      ctx.add(R.pick(['cherry', 'broad2', 'maple', 'cedar2']), px, null, pz, R() * TAU, R.range(0.55, 0.85));
    }
    life.person(ctx, 'farmer', x + R.range(-4, 4), null, z + R.range(5.5, 8), R() * TAU, { act: ACT.carry });
    if (R.chance(0.5)) life.vehicle(ctx, 'hatch', x + 7, ctx.h(x + 7, z - 4), z - 4, R() * TAU, { tint: [0.8, 0.8, 0.78] });
  }
}

// ---- hot spring ---------------------------------------------------------------------
function onsen(ctx, water, life, fx, atlas) {
  const { x, z } = ONSEN;
  const level = 6.12;
  water.pond(0, 'onsen', ovalPoints(x, z, 14.8, 12.4, 26), level);
  const R = ctx.rng;
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU + R.range(-0.04, 0.04);
    const k = 14.6 + noise2(Math.cos(a) * 4, Math.sin(a) * 4) * 1.6 + R.range(-0.4, 0.9);
    rock(ctx, x + Math.cos(a) * k, z + (Math.sin(a) * k) / 1.2, R.range(0.45, i % 11 === 0 ? 2.1 : 1.15), [0.085, 0.078, 0.07], { kind: i % 3 === 0 ? 'mossrock' : i % 2 ? 'rock' : 'rock2', y: level - 0.12 });
  }
  for (const [ox, oz, s] of [[-4, -3, 1.5], [5, 4, 1.1], [-7, 5, 0.8], [3, -6, 0.7]]) rock(ctx, x + ox, z + oz, s, [0.07, 0.065, 0.06], { y: level - 0.25 });
  fx.add(0, 'wisp', x, level + 0.15, z, { radius: 10.5, count: 130 });
  fx.add(0, 'wisp', x - 6, level + 0.1, z + 3, { radius: 3.5, count: 30 });
  fx.add(0, 'vapor', x + 7, level + 0.05, z - 4, { radius: 3.5, count: 50 });
  // bathers: shoulders above the water
  const bathers = [[-5.5, 1.5, 0.3], [-4.4, 2.9, -0.4], [2.5, -2.0, 2.4], [6.4, 1.2, 3.3], [5.4, 3.0, 3.9], [-1.0, -6.0, 1.6], [0.5, 5.5, -1.6]];
  bathers.forEach(([ox, oz, yaw], i) => life.person(ctx, i % 2 ? 'beach' : 'beach', x + ox, level - 0.92, z + oz, yaw, { act: ACT.sit }));
  for (const [ox, oz, yaw] of [[-9.5, -4, 0.4], [-8.2, -5.4, 1.0], [9.5, -4.5, 2.6]]) life.animal(ctx, 'monkey', x + ox, level - 0.36, z + oz, yaw, { act: AACT.idle });
  life.animal(ctx, 'monkey', x - 11, level + 0.35, z - 7.4, 0.6, { act: AACT.lie });
  // cypress-wood deck, buckets and screens
  const d = ctx.detail(x, z), g = ctx.geo(x, z);
  for (let i = 0; i < 38; i++) {
    d.style(S([0.46, 0.3, 0.15], M.BOARDS, 1));
    d.box(x - 9.5 + i * 0.5, 6.34, z + 15.2, 0.46, 0.12, 5.4);
  }
  for (let i = 0; i < 9; i++) {
    const bx = x - 8 + i * 1.9 + R.range(-0.3, 0.3);
    d.style(S([0.5, 0.33, 0.16], M.WOOD, 1));
    d.lathe(bx, 6.46, z + 14 + R.range(-0.5, 1.5), [[0.15, 0], [0.18, 0.18]], 10, { smooth: false });
    if (i % 3 === 0) {
      d.style(S([0.85, 0.85, 0.82], M.FABRIC));
      d.box(bx + 0.55, 6.46, z + 14.4, 0.36, 0.07, 0.24);
    }
  }
  // bamboo screen on the far side
  for (let i = 0; i <= 150; i++) {
    const a = Math.PI * 0.82 + (i / 150) * Math.PI * 1.1;
    const px = x + Math.cos(a) * 21, pz = z + (Math.sin(a) * 21) / 1.2;
    if (Math.abs(pz) > halfWidth(px) - 3) continue;
    d.style(S([0.42, 0.33, 0.13], M.WOOD, 0.2));
    d.cylinder(px, ctx.h(px, pz) - 0.2, pz, 0.065, 0.06, 2.35 + R.range(-0.05, 0.05), 6);
    if (i % 2 === 0) { d.style(S([0.1, 0.07, 0.04], M.ROPE)); d.box(px, ctx.h(px, pz) + 1.6, pz, 0.17, 0.05, 0.17); }
  }
  // bathhouse
  const bx = x - 2, bz = z + 25;
  const by = ctx.h(bx, bz);
  ctx.clear(bx, bz, 8, 6);
  ctx.block(bx, bz, 7, 4.5, Math.PI, by + 6);
  g.at(bx, by, bz, Math.PI, () => {
    walls(g, 13, 3.1, 7, S([0.2, 0.12, 0.065], M.BOARDS));
    gableRoof(g, 13, 7, 3.1, 2.0, 1.1, S([0.07, 0.08, 0.1], M.ROOF_JP), { gable: S([0.6, 0.55, 0.42], M.PLASTER) });
  });
  d.at(bx, by, bz, Math.PI, () => {
    for (let k = -2; k <= 2; k++) if (k) windowAt(d, k * 2.5, 1.6, 3.5, 1.7, 1.7, { style: 'shoji', lit: 0.65 });
    d.style(S([0.02, 0.045, 0.2], M.FABRIC));
    for (let k = 0; k < 3; k++) {
      const i0 = d.count;
      d.card([-0.85 + k * 0.58, 1.3, 3.66], [-0.31 + k * 0.58, 1.3, 3.66], [-0.31 + k * 0.58, 2.25, 3.66], [-0.85 + k * 0.58, 2.25, 3.66]);
      for (const q of [0, 1, 4, 5]) d.mat[(i0 + q) * 4 + 3] = 0.1;
    }
    signBoard(d, atlas.yu, 0, 2.75, 3.62, 0.85, 0.85, { emissive: 0.45 });
    for (const s of [-1, 1]) lanternPaper(d, s * 1.5, 1.7, 3.8, { color: [0.85, 0.72, 0.45], r: 0.2, h: 0.5, glow: 0.7 });
  });
  ctx.lamp(bx, by + 2, bz - 5, [1.0, 0.55, 0.2], 7, 0.7);
  for (const [ox, oz] of [[-17, 6], [16, 8], [-14, -11], [14, -12]]) stoneLantern(ctx, x + ox, ctx.h(x + ox, z + oz), z + oz, 1.0);
  life.person(ctx, 'kimono', bx - 1.6, by, bz - 4.6, Math.PI / 2, { act: ACT.idle, tint: [0.06, 0.1, 0.25] });
  life.person(ctx, 'kimono', x + 7.5, 6.46, z + 15.5, 2.2, { act: ACT.sit });
  for (let i = 0; i < 26; i++) {
    const a = R.range(0.2, TAU), k = R.range(23, 30);
    const px = x + Math.cos(a) * k, pz = z + Math.sin(a) * k * 0.85;
    if (Math.abs(pz) > halfWidth(px) - 4 || Math.hypot(px - bx, pz - bz) < 9) continue;
    ctx.add(R.pick(['maple', 'maple', 'cherry', 'cedar2']), px, null, pz, R() * TAU, R.range(0.7, 1.0));
  }
  stroll(life, ctx, ['kimono', 'man', 'woman'], new Path(ctx, [[905, -318], [908, -300], [892, -292], [884, -296], [898, -306]]), 7, { speed: [0.5, 0.9] });
}

// ---- bamboo grove ---------------------------------------------------------------------
function bambooGrove(ctx, life) {
  const { x, z, r } = BAMBOO;
  const R = rng(808);
  const pathZ = (px) => z + Math.sin((px - x) * 0.055) * 7;
  for (let px = x - r; px < x + r; px += 2.55) {
    for (let pz = z - r; pz < z + r; pz += 2.55) {
      const qx = px + R.range(-1.1, 1.1), qz = pz + R.range(-1.1, 1.1);
      const dd = Math.hypot(qx - x, qz - z);
      if (dd > r - 2 || ctx.world.edgeDistance(qx, qz) < 3) continue;
      if (Math.abs(qz - pathZ(qx)) < 3.0) continue;
      ctx.add('bamboo', qx, null, qz, R() * TAU, R.range(0.72, 1.08));
      if (R.chance(0.22)) ctx.add('fern', qx + 1, null, qz + 0.6, R() * TAU, R.range(0.6, 1.1));
    }
  }
  const pts = [];
  for (let px = x - r - 4; px <= x + r - 4; px += 4) pts.push([px, pathZ(px)]);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const y = ctx.h(ax, az);
    const d = ctx.detail(ax, az);
    const yaw = Math.atan2(bx - ax, bz - az);
    d.at(ax, y, az, yaw, () => {
      d.style(S([0.27, 0.24, 0.2], M.COBBLE));
      d.box(0, -0.12, 2.1, 2.6, 0.16, 4.35, 'y');
      for (const s of [-1.7, 1.7]) {
        d.style(S([0.35, 0.27, 0.1], M.WOOD, 0.2));
        for (let k = 0; k < 5; k++) d.cylinder(s, -0.1, k * 0.85, 0.05, 0.045, 0.85, 6);
        d.tube([[s, 0.62, 0], [s, 0.62 + (ctx.h(bx, bz) - y), 4.2]], 0.045, 5);
      }
    });
    ctx.clear(ax, az, 2.5);
    if (i % 7 === 3) stoneLantern(ctx, ax, y, az + 2.4, 0.85);
  }
  stroll(life, ctx, ['man', 'woman', 'kimono', 'photog'], new Path(ctx, pts, { closed: false }), 12, { speed: [0.5, 0.95], lane: 0.7 });
}

// ---- open countryside -------------------------------------------------------------
// straw stacks, farmsteads, blossom picnics, wayside shrines and drifts of wildflowers
function countryside(ctx, life, clearOf, farmed) {
  const R = rng(6161);
  const T = ctx.terrain;
  const taken = farmed.map((f) => [f[0], f[1], f[2]]);
  const open = (x, z, rad) => {
    if (ctx.world.edgeDistance(x, z) < rad + 5 || taken.some((s) => Math.hypot(x - s[0], z - s[1]) < rad + s[2] + 9)) return false;
    const h0 = ctx.h(x, z);
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * TAU, k = i === 8 ? 0 : rad;
      const px = x + Math.cos(a) * k, pz = z + Math.sin(a) * k;
      if (!clearOf(px, pz) || T.material(0, px, pz, J.forest) > 0.45 || T.grassAt(0, px, pz) < 0.4) return false;
      if (Math.abs(ctx.h(px, pz) - h0) > 2.4) return false;
    }
    return true;
  };
  let made = 0;
  for (let tries = 0; tries < 5200 && made < 84; tries++) {
    const x = R.range(300, 1950), z = R.range(-700, 700), rad = 9;
    if (!open(x, z, rad)) continue;
    taken.push([x, z, rad]);
    const kind = made++ % 4;
    const yaw = R() * TAU, c = Math.cos(yaw), s = Math.sin(yaw);
    const at = (u, v) => [x + c * u + s * v, z - s * u + c * v];
    if (kind === 0) {
      // rice-straw stacks drying round their poles
      for (let i = 0, n = R.int(5, 9); i < n; i++) {
        const [px, pz] = at((i % 3) * 3.6 - 3.6 + R.range(-0.5, 0.5), Math.floor(i / 3) * 3.4 - 3.4 + R.range(-0.5, 0.5));
        const y = ctx.h(px, pz), d = ctx.detail(px, pz), k = R.range(0.85, 1.15);
        d.style(S([0.46, 0.31, 0.09], M.THATCH, 0.3));
        d.lathe(px, y - 0.05, pz, [[0.55 * k, 0], [0.92 * k, 0.45 * k], [0.78 * k, 1.1 * k], [0.34 * k, 1.75 * k], [0.06, 2.05 * k]], 11);
        d.style(S([0.14, 0.09, 0.05], M.WOOD));
        d.cylinder(px, y + 1.9 * k, pz, 0.05, 0.04, 0.55, 5);
        ctx.cyl(px, pz, 0.95 * k, y + 2.4);
      }
      const [px, pz] = at(5.5, 1);
      life.person(ctx, 'farmer', px, null, pz, R() * TAU, { act: ACT.work });
    } else if (kind === 1) {
      // a thatched farmhouse with its fenced kitchen garden
      farmhouse(ctx, x, z, yaw, R);
      for (let row = 0; row < 5; row++) {
        for (let k = 0; k < 11; k++) {
          const [px, pz] = at(-5 + k, 7 + row * 1.25);
          ctx.add(row % 2 ? 'scrub' : 'tuft', px, null, pz, R() * TAU, R.range(0.35, 0.5), row % 2 ? [0.7, 1.15, 0.5] : [0.9, 1.25, 0.6]);
        }
      }
      const corner = (u, v) => { const [px, pz] = at(u, v); return [px, ctx.h(px, pz), pz]; };
      fence(ctx.detail(x, z), [corner(-6.2, 6), corner(6.2, 6), corner(6.2, 13.4), corner(-6.2, 13.4), corner(-6.2, 6)], { h: 0.8, gap: 1.2, style: S([0.2, 0.12, 0.06], M.WOOD) });
      const [px, pz] = at(R.range(-4, 4), 9.5);
      life.person(ctx, 'farmer', px, null, pz, R() * TAU, { act: ACT.work });
      const [qx, qz] = at(2.5, 4.6);
      life.person(ctx, 'woman', qx, null, qz, R() * TAU, { act: ACT.idle });
      const [mx, mz] = at(-8.5, -1);
      ctx.add('maple', mx, null, mz, R() * TAU, R.range(0.55, 0.75));
    } else if (kind === 2) {
      // blossom picnic
      const [tx, tz] = at(0, -3.2);
      ctx.add(R.chance(0.5) ? 'cherry' : 'cherry2', tx, null, tz, R() * TAU, R.range(0.95, 1.2));
      for (let b = 0; b < 2; b++) {
        const [bx, bz] = at(b * 4.2 - 2.1, 1.6 + R.range(-0.4, 0.4)), y = ctx.h(bx, bz);
        const d = ctx.detail(bx, bz);
        d.style(S(b ? [0.04, 0.09, 0.3] : [0.42, 0.035, 0.03], M.CARPET, 0.2));
        d.quad([bx - 1.5, y + 0.07, bz + 1.2], [bx + 1.5, y + 0.07, bz + 1.2], [bx + 1.5, y + 0.07, bz - 1.2], [bx - 1.5, y + 0.07, bz - 1.2], [[0, 0], [1, 0], [1, 1], [0, 1]]);
        d.style(S([0.03, 0.012, 0.008], M.PAINT, 0.25));
        d.box(bx, y + 0.08, bz, 0.5, 0.16, 0.36);
        for (let i = 0, n = R.int(2, 4); i < n; i++) {
          const a = (i / n) * TAU + R.range(-0.3, 0.3);
          life.person(ctx, R.pick(['man', 'woman', 'kimono']), bx + Math.cos(a) * 0.95, null, bz + Math.sin(a) * 0.95, Math.atan2(Math.sin(a), -Math.cos(a)), { act: ACT.crosslegged });
        }
      }
      for (let i = 0; i < 5; i++) {
        const [px, pz] = at(R.range(-8, 8), R.range(-6, 8));
        ctx.add(R.chance(0.5) ? 'cherry' : 'cherry2', px, null, pz, R() * TAU, R.range(0.5, 0.75));
      }
    } else {
      // wayside shrine: a small gate, lanterns and a row of jizo in red bibs
      const [gx, gz] = at(0, 3.4);
      const d = ctx.detail(x, z);
      d.at(gx, ctx.h(gx, gz), gz, yaw, () => torii(d, 3.1, 2.4));
      for (const u of [-2.2, 2.2]) { const [px, pz] = at(u, 1.4); stoneLantern(ctx, px, ctx.h(px, pz), pz, 0.7); }
      for (let i = 0; i < 6; i++) {
        const [px, pz] = at(i * 0.62 - 1.55, -1.1), y = ctx.h(px, pz), k = R.range(0.8, 1.05);
        d.style(STONE);
        d.box(px, y - 0.05, pz, 0.46, 0.2, 0.46);
        d.lathe(px, y + 0.14, pz, [[0.17 * k, 0], [0.2 * k, 0.18 * k], [0.11 * k, 0.46 * k]], 9);
        d.sphere(px, y + 0.14 + 0.57 * k, pz, 0.13 * k, 0.14 * k, 0.13 * k, 9, 7);
        d.style(S([0.55, 0.03, 0.02], M.FABRIC));
        d.lathe(px, y + 0.14 + 0.27 * k, pz, [[0.19 * k, 0], [0.125 * k, 0.17 * k]], 9);
      }
      const [px, pz] = at(0.4, 0.6);
      life.person(ctx, R.pick(['kimono', 'woman', 'man']), px, null, pz, Math.atan2(c, -s), { act: ACT.idle });
      for (let i = 0; i < 4; i++) {
        const [qx, qz] = at(R.range(-7, 7), R.range(-7, -3));
        ctx.add(R.pick(['cedar', 'cedar2']), qx, null, qz, R() * TAU, R.range(0.55, 0.85));
      }
    }
  }
  // wildflower drifts through the long grass
  scatter(ctx, { x0: 300, x1: 1750, spacing: 2.3, seed: 61 }, (x, z) => {
    const drift = noise2(x * 0.031 + 7.3, z * 0.031 - 2.1) + noise2(x * 0.11, z * 0.11) * 0.35;
    if (drift < 0.34 || R() > 0.62 || T.grassAt(0, x, z) < 0.55 || !clearOf(x, z)) return;
    if (taken.some((s) => Math.abs(x - s[0]) < s[2] && Math.abs(z - s[1]) < s[2])) return;
    const hue = noise2(x * 0.014 - 3.7, z * 0.014 + 9.2);
    ctx.add('flowers', x, null, z, R() * TAU, R.range(0.4, 0.75), hue > 0.18 ? [2.5, 2.0, 0.14] : hue < -0.18 ? [1.25, 0.8, 2.3] : [2.5, 2.5, 2.1]);
  });
  return taken;
}

// ---- hills, forests and blossom ----------------------------------------------------
// tea rows, rapeseed and moss-phlox laid out wherever there is level open ground
function cultivate(ctx, life, clearOf) {
  const P = rng(5150);
  const T = ctx.terrain;
  const farmed = [];
  const open = (x, z, rad) => {
    if (ctx.world.edgeDistance(x, z) < rad + 4) return false;
    const h0 = ctx.h(x, z);
    for (let i = 0; i < 13; i++) {
      const a = (i / 12) * TAU, k = i === 12 ? 0 : rad * (i % 2 ? 0.6 : 1);
      const px = x + Math.cos(a) * k, pz = z + Math.sin(a) * k;
      if (!clearOf(px, pz) || T.material(0, px, pz, J.forest) > 0.4 || T.grassAt(0, px, pz) < 0.4) return false;
      if (Math.abs(ctx.h(px, pz) - h0) > 2 + rad * 0.2) return false;
    }
    return true;
  };
  for (let tries = 0; tries < 2600 && farmed.length < 44; tries++) {
    const x = P.range(340, 1900), z = P.range(-660, 660), rad = P.range(11, 23);
    if (!open(x, z, rad) || farmed.some((f) => Math.hypot(x - f[0], z - f[1]) < rad + f[2] + 5)) continue;
    farmed.push([x, z, rad]);
    const kind = farmed.length % 4;
    const a = P.range(-0.5, 0.5), c = Math.cos(a), s = Math.sin(a);
    const rw = rad * 1.05, rd = rad * 0.8;
    const [du, dv] = kind < 2 ? [0.82, 2.15] : kind === 2 ? [0.95, 0.9] : [0.8, 0.78];
    for (let v = -rd, row = 0; v <= rd; v += dv, row++) {
      for (let u = -rw + (row % 2) * du * 0.5; u <= rw; u += du) {
        if (kind < 2 ? false : Math.hypot(u / rw, v / rd) > 1 + noise2(u * 0.12, v * 0.12) * 0.25) continue;
        const px = x + c * u - s * v + (kind < 2 ? 0 : P.range(-0.3, 0.3)), pz = z + s * u + c * v + (kind < 2 ? 0 : P.range(-0.3, 0.3));
        if (!clearOf(px, pz)) continue;
        if (kind < 2) ctx.add('scrub', px, null, pz, P() * TAU, P.range(0.62, 0.72), [0.62, 1.0, 0.5]);
        else if (kind === 2) ctx.add('flowers', px, null, pz, P() * TAU, P.range(0.85, 1.2), [2.5, 2.0, 0.12]);
        else ctx.add('flowers', px + P.range(-0.25, 0.25), null, pz + P.range(-0.25, 0.25), P() * TAU, P.range(0.8, 1.15), [2.3, 0.7, 1.5]);
      }
    }
    // somebody is always out working or admiring them
    for (let i = 0, n = P.int(1, 3); i < n; i++) {
      const u = P.range(-rw * 0.8, rw * 0.8), v = kind < 2 ? -rd + 2.15 * (Math.floor(P() * (rd / 1.1)) + 0.5) : -rd - 1.6;
      life.person(ctx, kind < 2 ? 'farmer' : P.pick(['man', 'woman', 'kimono']), x + c * u - s * v, null, z + s * u + c * v, P() * TAU, { act: kind < 2 ? ACT.work : ACT.photo });
    }
  }
  return farmed;
}

function forests(ctx, life) {
  const R = rng(1212);
  const clearOf = (x, z) => {
    if (x > TOWN.x0 - 6 && x < TOWN.x1 + 4 && z > TOWN.z0 - 4 && z < TOWN.z1 + 6) return false;
    if (Math.hypot(x - PAGODA.x, z - PAGODA.z) < 25) return false;
    if (boxSD(x, z, SHRINE.x - 4, SHRINE.z + 8, 24, 30, 6) < 3) return false;
    if (Math.hypot(x - KOI.x, z - KOI.z) < 19) return false;
    if (Math.hypot(x - ONSEN.x, z - ONSEN.z) < 31) return false;
    if (Math.hypot(x - BAMBOO.x, z - BAMBOO.z) < BAMBOO.r + 1) return false;
    if (stairs.near(x, z).d < 4.2) return false;
    if (ellSD(x, z, LAKE.x, LAKE.z, LAKE.rx, LAKE.rz) < 7) return false;
    const rv = river.near(x, z);
    if (rv.d < rv.w * 0.5 + 3) return false;
    const st = stream.near(x, z);
    if (st.d < st.w * 0.5 + 2) return false;
    if (townRoad.near(x, z).d < 5 || lakeRoad.near(x, z).d < 5 || farmRoad.near(x, z).d < 4) return false;
    if (Math.abs(x - VIADUCT.x) < 13 && Math.abs(z) < VIADUCT.tunnelZ + 2) return false;
    if (paddyInfo(x, z)) return false;
    return true;
  };
  const T = ctx.terrain;
  scatter(ctx, { x0: 40, x1: 2190, spacing: 5.9, seed: 3 }, (x, z) => {
    const f = T.material(0, x, z, J.forest);
    if (f < 0.3 || R() > f * 1.15) return;
    if (!clearOf(x, z)) return;
    const nearHill = Math.hypot(x - PHILL.x, z - PHILL.z) < 200;
    const patch = noise2(x * 0.018, z * 0.018);
    let kind;
    if (Math.hypot(x - FUJI.x, z - FUJI.z) < FUJI.r * 1.04 && !nearHill) {
      // dark conifer belt on the mountain, with a few brighter drifts low down
      const u = R();
      kind = patch > 0.42 ? 'broad2' : u < 0.6 ? 'cedar' : u < 0.985 ? 'cedar2' : 'cherry';
    } else if (nearHill) {
      const u = R();
      kind = patch > 0.22 ? (u < 0.8 ? (u < 0.45 ? 'cherry' : 'cherry2') : 'broad2') : patch < -0.28 ? 'maple' : u < 0.62 ? (u < 0.34 ? 'cedar' : 'cedar2') : u < 0.85 ? 'broad2' : 'broad';
    } else {
      const u = R();
      kind = patch > 0.3 ? (u < 0.6 ? 'broad' : 'broad2') : patch < -0.34 ? (u < 0.5 ? 'maple' : 'broad2') : u < 0.58 ? 'cedar' : u < 0.9 ? 'cedar2' : 'cherry';
    }
    ctx.add(kind, x, null, z, R() * TAU, R.range(0.68, 1.12));
  });
  // undergrowth near the sights
  scatter(ctx, { x0: 960, x1: 1360, spacing: 4.6, seed: 5 }, (x, z) => {
    if (T.material(0, x, z, J.forest) < 0.3 || R() > 0.62 || !clearOf(x, z)) return;
    ctx.add(R.pick(['fern', 'fern', 'bush', 'tuft', 'scrub']), x, null, z, R() * TAU, R.range(0.6, 1.2));
  });
  // meadows: grasses and wildflowers on open ground
  scatter(ctx, { x0: 300, x1: 1500, spacing: 4.3, seed: 6 }, (x, z) => {
    const gr = T.grassAt(0, x, z);
    if (gr < 0.6 || R() > 0.24 || !clearOf(x, z)) return;
    const patch = noise2(x * 0.045, z * 0.045);
    ctx.add(patch > 0.25 ? 'flowers' : R.chance(0.2) ? 'bush' : 'tuft', x, null, z, R() * TAU, R.range(0.45, 0.95));
  });
  const taken = countryside(ctx, life, clearOf, cultivate(ctx, life, clearOf));
  // lone trees in the open country
  scatter(ctx, { x0: 380, x1: 1900, spacing: 23, seed: 7 }, (x, z) => {
    if (T.material(0, x, z, J.forest) > 0.3 || T.grassAt(0, x, z) < 0.55 || R() > 0.5 || !clearOf(x, z)) return;
    if (taken.some((f) => Math.hypot(x - f[0], z - f[1]) < f[2] + 4)) return;
    ctx.add(R.pick(['broad2', 'cherry', 'cedar2', 'maple', 'broad']), x, null, z, R() * TAU, R.range(0.6, 1.0));
  });
  // blossom where it will be seen
  const grove = (cx, cz, rx, rz, n, s0 = 0.8, s1 = 1.15) => {
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, k = Math.sqrt(R());
      const x = cx + Math.cos(a) * rx * k, z = cz + Math.sin(a) * rz * k;
      if (ctx.world.edgeDistance(x, z) < 3 || !clearOf(x, z)) continue;
      ctx.add(R.chance(0.5) ? 'cherry' : 'cherry2', x, null, z, R() * TAU, R.range(s0, s1));
    }
  };
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    grove(PAGODA.x + Math.cos(a) * 34, PAGODA.z + Math.sin(a) * 34, 8, 8, 5);
  }
  grove(1000, 118, 22, 8, 16);
  grove(1066, 128, 30, 16, 30);
  grove(1004, 190, 22, 10, 16);
  for (let s = 40; s < river.length - 200; s += 16) {
    const o = river.at(s, {});
    const side = (s / 16) % 2 ? 1 : -1;
    grove(o.x - o.tz * side * (o.w * 0.5 + 8), o.z + o.tx * side * (o.w * 0.5 + 8), 5, 5, 2);
  }
  // blossom along the clockwise cut face, shedding into the gap
  const sources = [];
  for (let x = 846; x < 1130; x += 13) {
    const z = halfWidth(x) - 13;
    grove(x, z - 3, 7, 7, 4, 0.9, 1.2);
    sources.push([x, ctx.h(x, z) + 6.5, z + 4]);
  }
  petalStream(ctx.world, 0, sources, 3200, { drift: [0.25, -0.42, 2.7], life: 20, spread: [18, 6, 10], size: 0.062, color: PETAL });
  petalStream(ctx.world, 0, [[PAGODA.x - 20, 50, PAGODA.z - 18], [PAGODA.x + 16, 52, PAGODA.z + 8], [PAGODA.x - 8, 49, PAGODA.z + 26], [1026, 14, 150], [1062, 18, 132]], 1700, { drift: [-0.8, -0.38, -0.5], life: 18, spread: [26, 8, 26], size: 0.058, color: PETAL });
  // boulders on the inner highlands, the river banks and Fuji's foot
  scatter(ctx, { x0: 60, x1: 480, spacing: 17, seed: 9 }, (x, z) => {
    if (R() < 0.5) rock(ctx, x, z, R.range(0.4, 2.8), [0.12, 0.11, 0.095], { kind: R.chance(0.5) ? 'mossrock' : 'rock2' });
  });
  scatter(ctx, { x0: 1280, x1: 2150, spacing: 27, seed: 10 }, (x, z) => {
    if (T.material(0, x, z, J.rock) > 0.3 && R() < 0.65) rock(ctx, x, z, R.range(0.5, 3.4), [0.075, 0.062, 0.056], { kind: 'rock2', sink: 0.55 });
  });
  for (const line of [river, stream]) {
    const o = {};
    for (let s = 0; s < line.length; s += 2.6) {
      line.at(s, o);
      for (const side of [-1, 1]) {
        if (R() > 0.55) continue;
        const k = o.w * 0.5 + R.range(-0.4, 1.8);
        const x = o.x - o.tz * side * k, z = o.z + o.tx * side * k;
        if (ctx.world.edgeDistance(x, z) < 2) continue;
        if (R() < 0.6) rock(ctx, x, z, R.range(0.2, 1.0), [0.11, 0.1, 0.085], { kind: R.chance(0.4) ? 'mossrock' : 'rock' });
        else ctx.add(R.pick(['reed', 'tuft', 'fern']), x, null, z, R() * TAU, R.range(0.45, 0.85));
      }
    }
  }
}

// ---- the pocket in the cliff: a hidden hot spring --------------------------------------
// the pool is sliced by the same cut as the cliff, so it shows as a standing column of water
function waterColumn(ctx, f, R, level) {
  const g = ctx.geo(f.px, f.pz);
  const top = level - f.y, floor = -f.hh * 0.72 - 1.5, W = f.hw * 0.8;
  const N = 56;
  // a natural rock bowl: deepest off-centre, shelving up to the rim, lumpy all the way
  const bed = (u) => Math.min(top - 0.12, floor + Math.pow(Math.abs((u + 2.2) / (u < -2.2 ? W - 2.2 : W + 2.2)), 2.2) * (top - floor) + noise2(u * 0.42, 3.1) * 0.75 + noise2(u * 1.5, 8.7) * 0.28);
  const TONES = [S([0.05, 0.27, 0.27], M.LAMP, 0), S([0.022, 0.15, 0.17], M.LAMP, 0), S([0.012, 0.08, 0.1], M.LAMP, 0), S([0.008, 0.038, 0.05], M.LAMP, 0)];
  const AT = [1, 0.86, 0.6, 0.3, 0];
  f.run(g, () => {
    for (let i = 0; i < N; i++) {
      const u0 = -W + (i / N) * W * 2, u1 = -W + ((i + 1) / N) * W * 2;
      for (let k = 0; k < 4; k++) {
        const y = (u, t) => bed(u) + (top - bed(u)) * t;
        g.style(TONES[k]);
        g.quad([u0, y(u0, AT[k + 1]), -0.32], [u1, y(u1, AT[k + 1]), -0.32], [u1, y(u1, AT[k]), -0.32], [u0, y(u0, AT[k]), -0.32]);
      }
      // bright meniscus where the surface meets the cut
      if (top - bed((u0 + u1) / 2) > 0.5) {
        g.style(S([0.24, 0.5, 0.47], M.LAMP, 0));
        g.quad([u0, top - 0.035, -0.3], [u1, top - 0.035, -0.3], [u1, top + 0.035, -0.3], [u0, top + 0.035, -0.3]);
      }
    }
    for (let i = 0; i < 150; i++) {
      const u = R.range(-W * 0.86, W * 0.86), v = lerp(bed(u) + 0.1, top - 0.1, R());
      const r = R.range(0.022, 0.07);
      g.style(S([0.2, 0.5, 0.5], M.LAMP, 0));
      g.sphere(u, v, -0.28, r, r, r * 0.4, 6, 4);
    }
    // pebbles and sinter on the bed, seen through the water
    // banks of boulders closing off both ends of the pool
    for (let i = 0; i < 90; i++) {
      const side = i % 2 ? 1 : -1, u = side * (W + R.range(-1.7, 2.6)), r = R.range(0.35, 1.25), k = R.range(0.6, 1.25);
      g.style(S([0.2 * k, 0.125 * k, 0.07 * k], M.ROCK, 0));
      g.sphere(u, top + R.range(-2.6, 0.15) - r * 0.15, -R.range(0.26, 0.9), r, r * 0.7, r * 0.55, 10, 7);
    }
    for (let i = 0; i < 150; i++) {
      const u = R.range(-W, W), r = R.range(0.14, i % 9 === 0 ? 0.95 : 0.5), k = R.range(0.7, 1.3);
      g.style(S([0.24 * k, 0.145 * k, 0.075 * k], M.ROCK, 0));
      g.sphere(u, bed(u) + R.range(-0.35, 0.2), -0.24, r, r * 0.62, r * 0.45, 8, 5);
    }
  });
}

function cavern(ctx, water, life, fx) {
  const f = cavityFrame(0);
  const g = ctx.geo(f.px, f.pz);
  const R = rng(99);
  f.run(g, () => {
    caveShell(g, f, S([0.17, 0.115, 0.085], M.ROCK, 0.0), { seed: 11 });
    // stalactites rooted well into the roof
    for (let i = 0; i < 90; i++) {
      const u = R.range(-f.hw * 0.95, f.hw * 0.95), d = R.range(0.8, f.depth - 1.5);
      const top = f.hh * 1.3 * Math.sqrt(Math.max(0.1, 1 - (u / (f.hw * 1.3)) ** 2));
      const len = R.range(0.3, i % 7 === 0 ? 3.0 : 1.5), w = len * R.range(0.1, 0.17) + 0.05;
      const k = R.range(0.7, 1.2);
      g.style(S([0.34 * k, 0.24 * k, 0.155 * k], M.ROCK, 0.0));
      const pts = [], rad = [];
      for (let q = 0; q <= 6; q++) {
        const t = q / 6;
        pts.push([u + noise2(i * 3.7, q * 1.3) * 0.12, top + 1.0 - (len + 1.0) * t, -d + noise2(q * 1.9, i * 2.1) * 0.12]);
        rad.push(Math.max(0.012, w * 2.1 * Math.pow(1 - t, 1.5) * (1 + noise2(q * 4.1, i) * 0.5)));
      }
      g.tube(pts, rad, 9);
    }
    // travertine terraces: scalloped basins stepping down to the pool
    for (let k = 0; k < 6; k++) {
      const cx = -f.hw * 0.74 + k * 0.62, cz = -f.depth * 0.6 + k * 0.62;
      const rx = 3.4 - k * 0.32, ry = -f.hh * 0.72 + 2.9 - k * 0.45;
      const ring = (scale, y, seed) => {
        const out = [];
        for (let q = 0; q < 34; q++) {
          const an = (q / 34) * TAU;
          const wob = 1 + noise2(Math.cos(an) * 2.4 + k * 5 + seed, Math.sin(an) * 2.4) * 0.34 + noise2(an * 4.7, k + seed) * 0.12;
          out.push([cx + Math.cos(an) * rx * scale * wob, y, cz + Math.sin(an) * rx * 0.72 * scale * wob]);
        }
        return out;
      };
      g.style(S(k % 2 ? [0.46, 0.27, 0.12] : [0.55, 0.42, 0.26], M.ROCK, 0.0));
      g.loft([ring(1.14, -f.hh * 0.78, 0), ring(0.92, ry - 0.55, 0), ring(1.04, ry - 0.08, 0), ring(1.0, ry + 0.02, 0), ring(0.88, ry - 0.1, 0)], { closed: true, caps: false, flip: true });
      g.polygon(ring(0.89, ry - 0.09, 0).reverse(), false);
    }
  });
  const level = f.y - f.hh * 0.72 + 2.5;
  waterColumn(ctx, f, R, level);
  const pts = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    const p = f.pt(Math.cos(a) * f.hw * 0.82, 0, f.depth * 0.46 + Math.sin(a) * f.depth * 0.44);
    pts.push([p[0], p[2]]);
  }
  water.pond(0, 'onsen', pts, level);
  // lip of rounded boulders holding the pool
  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? 1 : -1;
    const u = side * (f.hw * 0.9 + R.range(-1.1, 1.3));
    const p = f.pt(u, 0, R.range(0.5, 3.6));
    rock(ctx, p[0], p[2], R.range(0.42, 0.85), [0.075, 0.055, 0.042], { y: level - 0.28, kind: i % 2 ? 'rock' : 'rock2' });
  }
  for (let i = 0; i < 26; i++) {
    const p = f.pt(R.range(-f.hw, f.hw), 0, f.depth - R.range(0.4, 2.2));
    rock(ctx, p[0], p[2], R.range(0.5, 1.5), [0.08, 0.062, 0.052], { y: level - 0.15 });
  }
  for (const [u, d, c] of [[-4, 4, 34], [3.5, 6, 34], [0, 9, 24]]) {
    const p = f.pt(u, 0, d);
    fx.add(0, 'wisp', p[0], level + 0.1, p[2], { radius: 2.6, scale: 0.8, count: c });
  }
  chamberLamp(ctx, f, -5, -3.0, 3.2, [1.0, 0.5, 0.13], 17, 2.0);
  chamberLamp(ctx, f, 6, -1.8, 4.6, [1.0, 0.6, 0.2], 17, 1.7);
  chamberLamp(ctx, f, 0, 0.4, 8.5, [1.0, 0.4, 0.1], 18, 2.2);
  chamberLamp(ctx, f, 1, -2.0, 1.4, [0.45, 0.8, 0.85], 11, 1.3);
  // paper lanterns strung along the back wall and set on the rim rocks
  const lm = ctx.geo(f.px, f.pz);
  for (let i = 0; i < 9; i++) {
    const u = -9.2 + i * 2.3, p = f.pt(u, 0, 7.2 + Math.sin(i * 1.9) * 0.8);
    lanternPaper(lm, p[0], f.y + 1.3 - Math.sin((i / 8) * Math.PI) * 1.2, p[2], { color: i % 3 ? [0.92, 0.5, 0.14] : [0.85, 0.12, 0.05], r: 0.34, h: 0.72, glow: 1.0 });
  }
  for (const u of [-10.4, -2.6, 3.4, 10.6]) {
    const p = f.pt(u, 0, 1.5);
    lanternPaper(lm, p[0], level + 0.55, p[2], { color: [0.9, 0.55, 0.2], r: 0.28, h: 0.62, glow: 0.9 });
  }
  // snow monkeys soaking, and two bathers
  const yawOut = Math.atan2(-f.nz, f.nx);
  for (const [u, d, turn] of [[-5.2, 2.6, 0.3], [-3.7, 3.4, -0.5], [1.2, 2.4, 0.1], [4.8, 4.4, -0.9], [6.0, 3.2, 0.7]]) {
    const p = f.pt(u, 0, d);
    life.animal(ctx, 'monkey', p[0], level - 0.46, p[2], yawOut + turn, { act: AACT.idle, scale: 1.7 });
  }
  for (const [u, d, turn] of [[-0.9, 4.8, 0.5], [2.9, 5.6, -0.4]]) {
    const p = f.pt(u, 0, d);
    life.person(ctx, 'beach', p[0], level - 0.9, p[2], yawOut + turn, { act: ACT.sit, scale: 1.12 });
  }
  const ledge = f.pt(-7.4, 0, 3.6);
  life.animal(ctx, 'monkey', ledge[0], level + 1.55, ledge[2], yawOut - 0.4, { act: AACT.lie, scale: 1.2 });
  // lantern left on a rock
  const l = f.pt(7.8, 0, 2.2);
  const m = ctx.geo(l[0], l[2]);
  lanternPaper(m, l[0], level + 0.65, l[2], { color: [0.9, 0.55, 0.2], r: 0.26, h: 0.6, glow: 0.9 });
}

export function japan(ctx, world) {
  const { water, fx, life, atlas } = world;
  pagoda(ctx);
  stairway(ctx);
  shrine(ctx, life, atlas);
  koiPond(ctx, water, life, atlas);
  lake(ctx, water, life, atlas);
  town(ctx, atlas, life);
  viaduct(ctx, atlas, life);
  paddies(ctx, world, water, life);
  onsen(ctx, water, life, fx, atlas);
  bambooGrove(ctx, life);
  forests(ctx, life);
  cavern(ctx, water, life, fx);

  // waterways
  water.river(0, 'clear', river, { speed: 1.7, widen: 1.35, foam: (s) => (s > river.length - 90 ? smooth(river.length - 90, river.length, s) : 0) });
  water.river(0, 'clear', stream, { speed: 3.2, widen: 1.5, step: 2.2, foam: (s) => (s < 130 ? 0.55 : 0.08) });
  // red footbridge over the river
  {
    const o = river.at(118, {});
    const y = o.y;
    const g = ctx.detail(o.x, o.z);
    const yaw = Math.atan2(-o.tz, o.tx);
    g.at(o.x, y, o.z, yaw, () => {
      const span = o.w * 0.5 + 5;
      for (let i = 0; i < 20; i++) {
        const u0 = i / 20, u1 = (i + 1) / 20;
        const z0 = -span + u0 * span * 2, z1 = -span + u1 * span * 2;
        const y0 = 1.1 + Math.sin(u0 * Math.PI) * 1.7, y1 = 1.1 + Math.sin(u1 * Math.PI) * 1.7;
        g.style(S([0.28, 0.14, 0.06], M.BOARDS, 1));
        g.quad([-1.2, y0, z0], [1.2, y0, z0], [1.2, y1, z1], [-1.2, y1, z1]);
        g.quad([-1.2, y1 - 0.22, z1], [1.2, y1 - 0.22, z1], [1.2, y0 - 0.22, z0], [-1.2, y0 - 0.22, z0]);
        g.style(VERM);
        for (const s of [-1.15, 1.15]) {
          g.tube([[s, y0 + 0.92, z0], [s, y1 + 0.92, z1]], 0.06, 6);
          g.tube([[s, y0 - 0.12, z0], [s, y1 - 0.12, z1]], 0.11, 6);
          if (i % 3 === 0) g.box(s, y0 - 0.1, z0, 0.13, 1.12, 0.13);
        }
      }
    });
  }
  fx.add(0, 'snowWisp', FUJI.x + 6, 5 + FUJI.H - 6, FUJI.z + 4, { radius: 24, scale: 1.4 });
  fx.add(0, 'snowWisp', FUJI.x - 20, 5 + FUJI.H - 26, FUJI.z - 18, { radius: 12, scale: 0.8, count: 22 });
  // mountain birds and ravens on the wires
  const R = rng(31);
  for (let i = 0; i < 22; i++) {
    const cx = R.range(880, 1320), cz = R.range(-220, 280), rr = R.range(18, 80), sp = R.range(0.08, 0.2) * (R.chance(0.5) ? 1 : -1), ph = R() * TAU, h = R.range(28, 105);
    life.custom(ctx, 'b', i < 14 ? 'raven' : 'gull', (t, o) => {
      const a = ph + t * sp;
      o.x = cx + Math.cos(a) * rr;
      o.z = cz + Math.sin(a) * rr;
      o.y = h + Math.sin(a * 2.3 + ph) * 3;
      o.yaw = Math.atan2(-Math.cos(a) * Math.sign(sp), -Math.sin(a) * Math.sign(sp));
    }, { act: R.chance(0.5) ? BACT.flap : BACT.soar });
  }
}

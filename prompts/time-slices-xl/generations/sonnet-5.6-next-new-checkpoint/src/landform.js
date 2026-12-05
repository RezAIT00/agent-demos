// ───────────────────────────────────────────────────────────────────────────
// The one landform every slice shares: floodplain, rounded hill with a flat
// shoulder, low rocky bluff, and a river in a wide S-bend. Local metres.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { clamp, lerp, smoothstep, fbm2, ridged2, Polyline, PolyField, splinePoints, saturate } from './util.js';
import { R_HELIX, STEP, R_SLICE } from './config.js';
import { DEG } from './util.js';

export const GN = 1025;               // height samples per side
export const GS = 2;                  // metres per sample
export const G0 = -1024;              // first sample coordinate

export const HILL = { x: 0, z: -420, rTop: 135, r: 430, h: 196 };

// Exit notch (water leaves the slice here) and the landing pool of the fall
// that arrives from the slice above. The landing is the exit rotated by one step.
const EXIT_ANG = 170 * DEG;
export const EXIT = new THREE.Vector2(Math.cos(EXIT_ANG) * R_SLICE, Math.sin(EXIT_ANG) * R_SLICE);
export const FALL_REACH = 1.035;       // fall lands this far out from the lip (fraction of radius)
function landing() {
  const p = new THREE.Vector3(EXIT.x * FALL_REACH, 0, EXIT.y * FALL_REACH + R_HELIX);
  p.applyAxisAngle(new THREE.Vector3(0, 1, 0), 36 * DEG);
  return new THREE.Vector2(p.x, p.z - R_HELIX);
}
export const LAND = landing();

const RIVER_CTRL = [
  [LAND.x, LAND.y],
  [610, 372],
  [455, 488],
  [300, 545],
  [140, 520],
  [5, 438],
  [-135, 332],
  [-275, 236],
  [-420, 188],
  [-565, 212],
  [-702, 276],
  [-842, 268],
  [EXIT.x, EXIT.y],
  [EXIT.x * 1.06, EXIT.y * 1.06 - 4],
];

export const RIVER = new Polyline(splinePoints(RIVER_CTRL, 6).map((p) => new THREE.Vector3(p.x, 0, p.z)));
// arc length where the river passes the rim
export const RIVER_EXIT_S = (() => {
  for (let i = 0; i < RIVER.pts.length; i++) if (Math.hypot(RIVER.pts[i].x, RIVER.pts[i].z) >= R_SLICE - 1) return RIVER.cum[i];
  return RIVER.length;
})();

export function riverHalfWidth(s) {
  const e = RIVER_EXIT_S;
  let w = 36 + 6.5 * Math.sin(s / 231 + 0.7) + 3 * Math.sin(s / 83);
  w = lerp(40, w, smoothstep(0, 150, s));
  w = lerp(w, 31, smoothstep(e - 160, e, s));
  return w;
}

export const RIVER_FIELD = new PolyField(RIVER, 220, 40);

export function riverDist(x, z) {
  const q = RIVER_FIELD.query(x, z);
  if (!q) return { d: 999, s: 0, side: 1, w: 36, edge: 960 };
  const w = riverHalfWidth(q.s);
  return { d: q.d, s: q.s, side: q.side, w, edge: q.d - w };
}

// Bluff: cliff edge line; the plateau lies on the far (+z) side, face looks down-river.
export const BLUFF_LINE = new Polyline(
  splinePoints(
    [
      [-905, 330],
      [-810, 408],
      [-690, 438],
      [-560, 450],
      [-455, 492],
      [-372, 570],
      [-322, 668],
    ],
    8,
  ).map((p) => new THREE.Vector3(p.x, 0, p.z)),
);
export const BLUFF_H = 36;

export function bluffInfo(x, z) {
  if (x < -1000 || x > -230 || z < 250 || z > 860) return null;
  const q = BLUFF_LINE.nearest(x, z);
  // positive side = plateau side (+z of a left-to-right line)
  const sd = q.d * q.side;
  const ends = smoothstep(0, 85, q.s) * smoothstep(0, 85, BLUFF_LINE.length - q.s);
  return { sd, s: q.s, ends, d: q.d };
}

export function hillProfile(x, z) {
  const dx = x / 1.07;
  const dz = z - HILL.z;
  let d = Math.hypot(dx, dz);
  d += fbm2(x / 95 + 3.1, z / 95 - 7.7, 3) * 20 * smoothstep(40, 190, d);
  if (d >= HILL.r) return 0;
  if (d <= HILL.rTop) return 1;
  return 0.5 + 0.5 * Math.cos((Math.PI * (d - HILL.rTop)) / (HILL.r - HILL.rTop));
}

function rawHeight(x, z) {
  let h = 3.0 + fbm2(x / 340, z / 340, 4) * 2.0 + fbm2(x / 64 + 11, z / 64 + 5, 3) * 0.4;
  // hill
  const p = hillProfile(x, z);
  if (p > 0) {
    let hh = HILL.h * p;
    const flank = p * (1 - p) * 4;
    const ang = Math.atan2(z - HILL.z, x);
    // gullies wander, branch and die out; some shoulders have none at all
    const warp = fbm2(x / 130, z / 130, 2) * 3.4 + fbm2(x / 43 + 7, z / 43, 2) * 1.2;
    const gully = ridged2(ang * 4.7 + warp, Math.hypot(x, z - HILL.z) / 165 + fbm2(x / 88, z / 88 + 3, 2) * 1.1, 3);
    const bite = 0.2 + 0.8 * smoothstep(-0.22, 0.3, fbm2(x / 145 + 9, z / 145 - 4, 2));
    hh -= flank * Math.max(0, gully - 0.52) * 30 * bite;
    hh += flank * fbm2(x / 47, z / 47, 4) * 6.5;
    hh += fbm2(x / 55, z / 55, 3) * 1.1 * smoothstep(0.96, 1, p);
    h += Math.max(0, hh);
  }
  // bluff
  const b = bluffInfo(x, z);
  if (b) {
    const jag = fbm2(x / 23, z / 23, 4) * 7 + fbm2(x / 7.5, z / 7.5, 2) * 1.8;
    const face = smoothstep(-5, 6.5, b.sd + jag * 0.75);
    const talus = smoothstep(-42, 0, b.sd + jag) * 0.16;
    const back = 1 - smoothstep(150, 330, b.sd);
    let top = BLUFF_H + fbm2(x / 58, z / 58, 3) * 5;
    // rocky ledges
    let t = Math.max(face, talus);
    if (face > 0.02 && face < 0.98) t += Math.sin(face * 15 + jag) * 0.035;
    h += top * t * b.ends * back;
  }
  return h;
}

// Carve the river channel (water level y = 0).
export function carveRiver(h, x, z) {
  const r = riverDist(x, z);
  if (r.d < r.w + 34) {
    const w = r.w + fbm2(x / 21, z / 21, 3) * 3.2;
    const d = r.d;
    const bed = -5.4 - fbm2(x / 33, z / 33, 3) * 1.4;
    let c;
    if (d < w - 9) c = bed;
    else if (d < w + 1.5) c = lerp(bed, 0.35, smoothstep(w - 9, w + 1.5, d));
    else c = lerp(0.35, h, smoothstep(w + 1.5, w + 30, d));
    h = Math.min(h, c);
  }
  // plunge pool beneath the fall from the slice above
  const dl = Math.hypot(x - LAND.x, z - LAND.y);
  if (dl < 90) {
    const pool = lerp(-12, 1.0, smoothstep(26, 70, dl + fbm2(x / 15, z / 15, 3) * 8));
    h = Math.min(h, lerp(pool, h, smoothstep(60, 90, dl)));
  }
  return h;
}

let BASE = null;
export function baseGrid() {
  if (BASE) return BASE;
  BASE = new Float32Array(GN * GN);
  for (let j = 0; j < GN; j++) {
    const z = G0 + j * GS;
    for (let i = 0; i < GN; i++) {
      const x = G0 + i * GS;
      const r2 = x * x + z * z;
      if (r2 > 1070 * 1070) {
        BASE[j * GN + i] = 2.5;
        continue;
      }
      BASE[j * GN + i] = carveRiver(rawHeight(x, z), x, z);
    }
  }
  return BASE;
}

export function sampleGrid(grid, x, z) {
  let fx = (x - G0) / GS;
  let fz = (z - G0) / GS;
  fx = clamp(fx, 0, GN - 1.001);
  fz = clamp(fz, 0, GN - 1.001);
  const i = fx | 0;
  const j = fz | 0;
  const u = fx - i;
  const v = fz - j;
  const k = j * GN + i;
  // triangle interpolation matching the mesh diagonal
  const a = grid[k];
  const b = grid[k + 1];
  const c = grid[k + GN];
  const d = grid[k + GN + 1];
  if (u + v <= 1) return a + (b - a) * u + (c - a) * v;
  return d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

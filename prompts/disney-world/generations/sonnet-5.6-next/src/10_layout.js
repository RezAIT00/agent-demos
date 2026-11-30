// ───────────────────────────── layout ─────────────────────────────
// world axes: +x right, +y up, +z towards the camera. ground top is y = 0.
const WATER_Y = -0.75;
const ISL = { A: 170, B: 152, cz: 4 };

function coastWobble(th) {
  return 1 + 0.040 * Math.sin(3 * th + 1.1) + 0.030 * Math.sin(5 * th + 0.4) + 0.022 * Math.sin(8 * th + 2.0)
    + 0.015 * Math.sin(13 * th + 0.7) + 0.009 * Math.sin(23 * th + 3.1);
}
const islTheta = (x, z) => Math.atan2((z - ISL.cz) / ISL.B, x / ISL.A);
function islRN(x, z) {
  const nx = x / ISL.A, nz = (z - ISL.cz) / ISL.B;
  return Math.hypot(nx, nz) / coastWobble(Math.atan2(nz, nx));
}
function rimPoint(th, inset = 0) {
  const w = coastWobble(th);
  return [(ISL.A * w - inset) * Math.cos(th), ISL.cz + (ISL.B * w - inset) * Math.sin(th)];
}

// where water leaves the island. wide = the two big falls
const FALLS = [
  { th: 2.165, hw: 0.082, wide: true },   // Seven Seas Lagoon, front left
  { th: 0.318, hw: 0.082, wide: true },   // Bay Lake, right
  { th: -0.668, hw: 0.024 },              // World Showcase overflow
  { th: -2.725, hw: 0.024 },              // savanna creek
  { th: 1.045, hw: 0.020 },               // front-right spring
  { th: 2.838, hw: 0.019 },               // frontier creek
];
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const CASTLE = { x: 0, z: -22, mo: [41.5, 30], mi: [33, 22.6] };
const HUB = { x: 0, z: 22.5, r: 14 };
const LAGOON = { x: -14, z: 134, rx: 74, rz: 19 };
const PALMISLE = { x: -18, z: 135, r: 10.5 };
const BAYLAKE = { x: 130, z: 46, rx: 27, rz: 25 };
const RIVER = { x: -64, z: 48, rx: 23.5, rz: 17.5, irx: 13.5, irz: 8.5 };
const WSL = { x: 124, z: -50, rx: 19, rz: 16.5 };
const WATERHOLE = { x: -108, z: -72, r: 8 };

const STREAMS = [
  { r: 11.5, p: [[-68, 134], [-90, 137], [-112, 146]] },
  { r: 6.6, p: [[50, 135], [86, 131], [114, 112], [130, 86], [131, 62]] },
  { r: 12.5, p: [[142, 49], [188, 52]] },
  { r: 2.7, p: [[125, -65], [127, -78], [134, -91], [153, -106]] },
  { r: 2.7, p: [[-112, -74], [-134, -72], [-152, -66], [-180, -61]] },
  { r: 2.5, p: [[86, 132], [90, 150], [96, 166]] },
  { r: 2.6, p: [[-84, 52], [-108, 60], [-134, 52], [-182, 55]] },
];

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const h = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(px - ax - dx * h, pz - az - dz * h);
}
function polyDist(px, pz, pts, closed = false) {
  let d = 1e9;
  for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, segDist(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  if (closed) d = Math.min(d, segDist(px, pz, pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1]));
  return d;
}
const inEll = (x, z, cx, cz, rx, rz, wob = 0) => {
  const dx = (x - cx) / rx, dz = (z - cz) / rz;
  let d = Math.sqrt(dx * dx + dz * dz);
  if (wob) d += (vnoise2(x * 0.09 + 11, z * 0.09 + 5) - 0.5) * wob;
  return d < 1;
};

function isWaterRaw(x, z) {
  // castle moat
  if (inEll(x, z, CASTLE.x, CASTLE.z, CASTLE.mo[0], CASTLE.mo[1]) && !inEll(x, z, CASTLE.x, CASTLE.z, CASTLE.mi[0], CASTLE.mi[1])) return true;
  if (inEll(x, z, PALMISLE.x, PALMISLE.z, PALMISLE.r * 1.25, PALMISLE.r * 0.82, 0.22)) return false;
  if (inEll(x, z, LAGOON.x, LAGOON.z, LAGOON.rx, LAGOON.rz, 0.16)) return true;
  if (inEll(x, z, BAYLAKE.x, BAYLAKE.z, BAYLAKE.rx, BAYLAKE.rz, 0.2)) return true;
  if (inEll(x, z, RIVER.x, RIVER.z, RIVER.rx, RIVER.rz, 0.08)) return !inEll(x, z, RIVER.x + 0.5, RIVER.z, RIVER.irx, RIVER.irz, 0.14);
  if (inEll(x, z, WSL.x, WSL.z, WSL.rx, WSL.rz, 0.07)) return true;
  if (inEll(x, z, WATERHOLE.x, WATERHOLE.z, WATERHOLE.r * 1.3, WATERHOLE.r, 0.35)) return true;
  for (const s of STREAMS) {
    const w = (vnoise2(x * 0.13, z * 0.13) - 0.5) * s.r * 0.35;
    if (polyDist(x, z, s.p) < s.r + w) return true;
  }
  const rn = islRN(x, z);
  if (rn > 0.925) {
    const th = islTheta(x, z);
    for (const f of FALLS) if (Math.abs(angDiff(th, f.th)) < f.hw * (rn > 0.965 ? 1 : 0.8)) return true;
  }
  return false;
}

// ── paths & plazas (painted into the ground) ──
const PATHS = [
  { w: 3.2, p: [[-12, 22], [-26, 26], [-34, 20], [-46, 20], [-55, 26], [-66, 29]] },
  { w: 3.0, p: [[-46, 20], [-52, 6], [-47, -12], [-46, -36], [-44, -48], [-56, -58], [-70, -62]] },
  { w: 3.2, p: [[12, 22], [28, 22], [42, 14], [52, 12]] },
  { w: 3.0, p: [[42, 14], [43, -4], [44, -28], [42, -46], [52, -60], [64, -68]] },
  { w: 2.6, p: [[-66, 29], [-84, 33], [-96, 22], [-98, 4], [-108, -10], [-122, -16]] },
  { w: 2.6, p: [[-20, 94], [-38, 88], [-46, 74], [-40, 56], [-38, 40], [-34, 24]] },
  { w: 2.6, p: [[20, 94], [38, 86], [44, 70], [34, 52], [30, 34], [28, 22]] },
  { w: 2.4, p: [[-92, 108], [-60, 112], [-20, 110], [0, 108], [20, 110], [58, 112], [74, 106], [86, 94]] },
  { w: 2.4, p: [[86, 94], [104, 76], [100, 50], [88, 30], [76, 16]] },
  { w: 2.4, p: [[-46, -36], [-20, -56], [4, -62], [28, -62], [42, -46]] },
  { w: 2.2, p: [[-92, 108], [-106, 92], [-112, 70], [-108, 40], [-96, 22]] },
  { w: 2.2, p: [[40, 58], [56, 40], [70, 38], [76, 16]] },
  { w: 2.0, p: [[84, -58], [96, -48], [104, -40]] },
];
const PLAZAS = [
  { x: HUB.x, z: HUB.z, r: HUB.r + 1.5, style: 'hub' },
  { x: 66, z: -6, r: 28, style: 'tomorrow' },
  { x: 78, z: -78, r: 28, style: 'epcot' },
  { x: -122, z: -14, r: 15, style: 'studio' },
  { x: 88, z: 84, r: 25, style: 'resort' },
  { x: -72, z: -62, r: 7, style: 'jungle' },
];
const MAINST = { x0: -8.5, x1: 8.5, z0: 35.5, z1: 91, bx: 20.5 };

// reserved mask for scattering vegetation & guests: 1 water, 2 path, 3 building, 4 track
const MASK_W = 400, MASK_H = 400, MASK_OX = 200, MASK_OZ = 190;
const mask = new Uint8Array(MASK_W * MASK_H);
const maskAt = (x, z) => {
  const i = Math.floor(x) + MASK_OX, j = Math.floor(z) + MASK_OZ;
  return i < 0 || j < 0 || i >= MASK_W || j >= MASK_H ? 255 : mask[i + j * MASK_W];
};
const maskSet = (x, z, v, force = false) => {
  const i = Math.floor(x) + MASK_OX, j = Math.floor(z) + MASK_OZ;
  if (i >= 0 && j >= 0 && i < MASK_W && j < MASK_H && (force || !mask[i + j * MASK_W])) mask[i + j * MASK_W] = v;
};
const maskCircle = (cx, cz, r, v = 3) => {
  for (let z = Math.floor(cz - r); z <= cz + r; z++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++)
      if ((x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 <= r * r) maskSet(x, z, v);
};
const maskRect = (x0, z0, x1, z1, v = 3) => {
  for (let z = Math.floor(z0); z < z1; z++) for (let x = Math.floor(x0); x < x1; x++) maskSet(x, z, v);
};
const maskPath = (path, r, v = 4) => { for (const p of path.samples(1)) maskCircle(p.x, p.z, r, v); };
/** true if a disc of radius r is on the island and free of anything in `block` */
function isFree(x, z, r, block = [1, 2, 3, 4]) {
  if (islRN(x, z) > 0.975 - r / 400) return false;
  const pts = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]];
  for (const [dx, dz] of pts) { const m = maskAt(x + dx, z + dz); if (m && block.includes(m)) return false; }
  return true;
}

// footprints of the big landmarks (kept clear of trees)
function reserveLandmarks() {
  maskCircle(CASTLE.x, CASTLE.z, 30, 3);
  maskRect(-24, 36, -8, 88, 3); maskRect(8, 36, 24, 88, 3);   // Main Street blocks
  maskRect(-21, 91, 21, 104, 3);                                    // station
  maskCircle(66, -6, 24, 3);                                        // Space Mountain
  maskCircle(-82, 6, 25, 3);                                        // Big Thunder
  maskRect(-141, -44, -105, -19, 3);                                // Tower
  maskCircle(-77, -90, 21, 3);                                      // Tree of Life trunk
  maskCircle(78, -78, 21, 3);                                       // Spaceship Earth
}

// ── railway & monorail routes (shared with scattering) ──
const RAIL = new Path([
  [0, 0, 105.5], [24, 0, 105.5], [44, 0, 99], [59, 0, 82], [68, 0, 62], [82, 0, 46], [95, 0, 28], [95, 0, 4], [93, 0, -20],
  [80, 0, -38], [56, 0, -45], [30, 0, -53], [0, 0, -57], [-28, 0, -55], [-50, 0, -42], [-70, 0, -28], [-94, 0, -18],
  [-106, 0, 0], [-109, 0, 22], [-100, 0, 46], [-94, 0, 70], [-76, 0, 92], [-48, 0, 103], [-24, 0, 105.5],
]);
const MONO_Y = 11.5;
const MONO = new Path([
  [-96, MONO_Y, 100], [-62, MONO_Y, 112], [-24, MONO_Y, 113.5], [18, MONO_Y, 113.5], [48, MONO_Y, 113.5], [68, MONO_Y, 112],
  // dead straight through the Contemporary
  [79, MONO_Y, 106.25], [83.5, MONO_Y, 95.12], [88, MONO_Y, 84], [92.5, MONO_Y, 72.88], [97, MONO_Y, 61.75],
  [105, MONO_Y, 48], [112, MONO_Y, 30], [107, MONO_Y, 6], [96, MONO_Y, -26], [78, MONO_Y, -50], [50, MONO_Y, -56],
  [32, MONO_Y, -66], [22, MONO_Y, -92], [18, MONO_Y, -116], [-2, MONO_Y, -129], [-34, MONO_Y, -127], [-70, MONO_Y, -128],
  [-106, MONO_Y, -112], [-132, MONO_Y, -82], [-146, MONO_Y, -48], [-148, MONO_Y, -16], [-141, MONO_Y, 22],
  [-130, MONO_Y, 58], [-116, MONO_Y, 82],
]);

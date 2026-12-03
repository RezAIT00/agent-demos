// ---------------------------------------------------------------- layout
const LAKE = { rx: 25, rz: 18 };
function lakeIn(x, z) {
  const a = Math.atan2(z, x);
  const k = 1 + 0.07 * Math.sin(a * 3 + 1.3) + 0.05 * Math.sin(a * 5 + 0.4) + 0.03 * Math.sin(a * 9 + 2.2);
  return 1 - Math.hypot(x / LAKE.rx, z / LAKE.rz) / k;
}
function islandR(a) {
  return 63 + 3.2 * Math.sin(a * 3 + 0.7) + 2.4 * Math.sin(a * 5 + 2.1) + 1.4 * Math.sin(a * 9 + 4.2) + 0.9 * Math.sin(a * 23 + 1.0);
}
const STREAM_IN = [[-36, -46], [-31, -38], [-27, -31], [-23, -24], [-19, -17], [-15.4, -14.2]];
const STREAM_OUT = [[17.7, 12.7], [23, 18], [29, 24], [36, 31], [44, 44], [48, 48]];
const PROMENADE = [];
for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2; PROMENADE.push([Math.cos(a) * 30, Math.sin(a) * 23]); }
const PATHS = [
  { w: 2.4, pts: PROMENADE, closed: true },
  { w: 2.5, pts: [[0, 61], [0, 50], [0, 36], [0, 24]] },
  { w: 2.0, pts: [[-30, 0], [-40, 0]] },
  { w: 2.0, pts: [[29, -2], [37, -3]] },
  { w: 2.0, pts: [[-18, 17], [-23, 27], [-26, 35]] },
  { w: 2.0, pts: [[15, -19], [22, -26], [29, -30]] },
  { w: 1.8, pts: [[-8, -23], [-11, -33], [-9, -43]] },
  { w: 1.8, pts: [[8, -23], [12, -33], [10, -45]] },
  { w: 1.8, pts: [[-9, -43], [0, -47], [10, -45]] },
];
const TRACK_CTRL = [[0, -36], [22, -32], [36, -20], [41, -4], [38, 12], [30, 26], [14, 34], [-6, 36], [-22, 30], [-32, 16], [-34, 0], [-30, -16], [-16, -28]];
const TRACK = [];
{
  const n = TRACK_CTRL.length, sub = 28;
  for (let i = 0; i < n; i++) {
    const p0 = TRACK_CTRL[(i + n - 1) % n], p1 = TRACK_CTRL[i], p2 = TRACK_CTRL[(i + 1) % n], p3 = TRACK_CTRL[(i + 2) % n];
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      TRACK.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
}
const TRACK_LEN = [0];
for (let i = 0; i < TRACK.length; i++) {
  const a = TRACK[i], b = TRACK[(i + 1) % TRACK.length];
  TRACK_LEN.push(TRACK_LEN[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
}
const TRACK_TOTAL = TRACK_LEN[TRACK.length];
let _pd = 0, _ps = 0;
function polyDist(pts, px, pz, closed) {
  let best = 1e9, bs = 0, acc = 0;
  const n = pts.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    let t = l2 > 0 ? ((px - a[0]) * dx + (pz - a[1]) * dz) / l2 : 0;
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    const d = Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
    const l = Math.sqrt(l2);
    if (d < best) { best = d; bs = acc + l * t; }
    acc += l;
  }
  _pd = best; _ps = bs;
  return best;
}
const trackDist = (x, z) => polyDist(TRACK, x, z, true);
function trackAt(s, out) {
  s = ((s % TRACK_TOTAL) + TRACK_TOTAL) % TRACK_TOTAL;
  let lo = 0, hi = TRACK.length;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (TRACK_LEN[mid] <= s) lo = mid; else hi = mid; }
  const a = TRACK[lo], b = TRACK[(lo + 1) % TRACK.length];
  const l = TRACK_LEN[lo + 1] - TRACK_LEN[lo];
  const t = l > 0 ? (s - TRACK_LEN[lo]) / l : 0;
  out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t;
  out.tx = (b[0] - a[0]) / (l || 1); out.tz = (b[1] - a[1]) / (l || 1);
  return out;
}
function pathDist(x, z) {
  let best = 1e9;
  for (const p of PATHS) { const d = polyDist(p.pts, x, z, p.closed) - p.w * 0.5; if (d < best) best = d; }
  return best;
}

// ---------------------------------------------------------------- materials
const GRASS = defMat([0x3d7a44, 0x346b3c, 0x468a4a], { v: 0.10, pick: (x, y, z, h) => { const n = fbm2(x * 0.07 + 3, z * 0.07 + 11, 3); return n < 0.38 ? 1 : (n > 0.62 ? 2 : (h < 0.7 ? 0 : 1)); } });
const GRASS2 = defMat([0x4a8a48, 0x407d40, 0x569850], { v: 0.10, pick: (x, y, z, h) => { const n = fbm2(x * 0.06 + 13, z * 0.06 + 5, 3); return n < 0.4 ? 1 : (n > 0.6 ? 2 : (h < 0.7 ? 0 : 1)); } });
const SAND = defMat([0xc8b78a, 0xbda97c, 0xd2c296]);
const PATHM = defMat([0xb8a888, 0xa99a7c, 0xc4b596], { v: 0.06 });
const SOIL = defMat([0x6e4c36, 0x5f4130, 0x7a563c]);
const SOIL2 = defMat([0x54392b, 0x4a3226, 0x5e4132]);
const ROCK = defMat([0x55566b, 0x4a4b60, 0x61627a]);
const ROCK2 = defMat([0x3e3f52, 0x363749, 0x46475c]);
const ROCK3 = defMat([0x6b6a80, 0x5f5e74, 0x77768c]);
const LAKEBED = defMat([0x2a4a5e, 0x24404f, 0x30546a]);
const HEDGE = defMat([0x24553a, 0x1f4a33, 0x2a6042]);
const TRUNK = defMat([0x5c4030, 0x513728, 0x674937]);
const LEAF = defMat([0x2f7048, 0x28633f, 0x3a8052]);
const LEAF2 = defMat([0x3f8550, 0x367848, 0x4a925a]);
const LEAFP = defMat([0xe58fb4, 0xd97fa6, 0xf0a3c4]);
const PINE = defMat([0x1f5a44, 0x1a4e3b, 0x266650]);
const WOOD = defMat([0x8a6242, 0x7d573a, 0x966c4a]);
const WOODD = defMat([0x5a3f2c, 0x503726, 0x644733]);
const STEEL = defMat([0xc9d2e2, 0xbcc6d8, 0xd6deec], { v: 0.04 });
const STEELD = defMat([0x5a6478, 0x505a6e, 0x646e84]);
const RAIL = defMat([0x9aa3b5, 0x8d96a8, 0xa8b0c0]);
const SLEEPER = defMat([0x4a3a30, 0x41332a, 0x544338]);
const GRAVEL = defMat([0x6a6a72, 0x5e5e66, 0x76767e]);
const ARCH = defMat([0xd8dff0, 0xcbd3e6, 0xe4eaf8], { v: 0.03 });
const PLAZA = defMat([0x8d93a3, 0x818799, 0x999fb0]);
const CREAM = defMat([0xf0e6cf, 0xe6dcc4, 0xf7eedb]);
const RED = defMat([0xc8423c, 0xbb3a35, 0xd44c45]);
const BLUE = defMat([0x3f6fd0, 0x3765c2, 0x4a7ade]);
const YELLOW = defMat([0xe8c040, 0xdcb438, 0xf2cc50]);
const TEAL = defMat([0x2fa39a, 0x29958c, 0x37b0a6]);
const WHITEM = defMat([0xf2f2f2, 0xe8e8e8, 0xfafafa]);
const POLE = defMat([0x3a4252, 0x333b4a, 0x424a5c]);
const REED = defMat([0x6f8f4a, 0x64823f, 0x7c9c56]);
const REEDTIP = defMat([0x8a6a3c, 0x7d5f35, 0x977543]);
const VINE = defMat([0x2c6a40, 0x255c38, 0x35784a]);
const ROCKL = defMat([0x7b7c92, 0x6e6f85, 0x8889a0]);
const CRYS_C = defMat([0], { em: [0.22, 1.5, 2.1], kind: 1 });
const CRYS_M = defMat([0], { em: [1.9, 0.3, 1.5], kind: 1 });
const CRYS_V = defMat([0], { em: [1.05, 0.5, 2.2], kind: 1 });
const LAMP = defMat([0], { em: [2.9, 2.05, 1.05], kind: 0 });
const WARMEM = defMat([0], { em: [2.5, 1.6, 0.75], kind: 0 });
const COOLEM = defMat([0], { em: [0.7, 1.8, 2.5], kind: 0 });
const NEONP = defMat([0], { em: [2.6, 0.3, 1.6], kind: 0 });
const NEONC = defMat([0], { em: [0.3, 2.2, 2.4], kind: 0 });

// ---------------------------------------------------------------- terrain
const GT = new Int8Array(161 * 161).fill(-128);
const gtIdx = (x, z) => (x + 80) + (z + 80) * 161;
function setGT(x, z, v) { if (x >= -80 && x <= 80 && z >= -80 && z <= 80) GT[gtIdx(x, z)] = v; }
function getGT(x, z) { if (x < -80 || x > 80 || z < -80 || z > 80) return -128; return GT[gtIdx(x, z)]; }
function groundH(x, z) {
  const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0;
  const g = (i, j) => { const v = getGT(i, j); return v === -128 ? 0 : v + 1; };
  const a = g(x0, z0), b = g(x0 + 1, z0), c = g(x0, z0 + 1), d = g(x0 + 1, z0 + 1);
  return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
}
const WATER = [];
const SPIKES = [{ x: 2, z: 3, r: 17, len: 26 }];
for (let i = 0; i < 22; i++) { const a = rand() * 6.283, r = rr(8, 47); SPIKES.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, r: rr(5, 11), len: rr(9, 24) }); }
function underDepth(x, z, u) {
  let d = 3.5 + 38 * Math.pow(1 - u, 1.25);
  d += (fbm2(x * 0.11 + 31, z * 0.11 + 17, 3) - 0.5) * 10 * (1 - u * 0.7);
  for (const s of SPIKES) { const dd = Math.hypot(x - s.x, z - s.z); if (dd < s.r) d += s.len * Math.pow(1 - dd / s.r, 1.6); }
  return clamp(d, 2, 72);
}
const crystalPts = [];
function layerMat(y, top, x, z, surf) {
  if (y === top) return surf;
  const d = top - y;
  if (d <= 2) return SOIL;
  if (d <= 5) return hash3(x, y, z) < 0.5 ? SOIL2 : SOIL;
  if (y < -5) {
    const v = Math.abs(vnoise3(x * 0.13 + 5.1, y * 0.13 + 2.3, z * 0.13 + 9.7) - 0.5);
    if (v < 0.032) {
      const t = vnoise3(x * 0.05 + 1, y * 0.05 + 3, z * 0.05 + 7);
      const m = t < 0.42 ? CRYS_C : (t < 0.7 ? CRYS_M : CRYS_V);
      crystalPts.push(x, y, z, m);
      return m;
    }
  }
  const band = Math.floor((y + 100 + vnoise2(x * 0.05, z * 0.05) * 3) / 3.5);
  return band % 3 === 0 ? ROCK2 : (band % 3 === 1 ? ROCK : ROCK3);
}

function buildTerrain() {
  for (let z = -72; z <= 72; z++) for (let x = -72; x <= 72; x++) {
    const r = Math.hypot(x, z), a = Math.atan2(z, x);
    const R = islandR(a);
    if (r > R) continue;
    const u = r / R;
    const lake = lakeIn(x, z);
    let top = 0, surf = GRASS, water = false;
    if (r < 6.4) {
      top = r < 4.4 ? 2 : (r < 5.4 ? 1 : 0);
      surf = ROCKL;
    } else if (lake > 0) {
      top = -2; surf = LAKEBED; water = true;
    } else {
      const d = Math.hypot(x, z + 60);
      top = Math.round(10 * (1 - smoothstep(0, 42, d)) + (fbm2(x * 0.09 + 7.3, z * 0.09 + 3.1, 3) - 0.5) * 1.6);
      if (lake > -0.14) { surf = SAND; top = 0; }
      const ds = Math.min(polyDist(STREAM_IN, x, z, false), polyDist(STREAM_OUT, x, z, false));
      if (ds < 1.3 || Math.hypot(x + 36, z + 46) < 2.9) { top = -1; surf = LAKEBED; water = true; }
      else if (ds < 2.2) { surf = SAND; top = Math.min(top, 0); }
      if (!water) {
        const dt = trackDist(x, z);
        if (dt < 3.4) top = 0;
        const dp = pathDist(x, z);
        if (dp < 0) surf = PATHM;
        if (dp < 0 && top > 0 && Math.hypot(x, z + 60) > 30) top = Math.max(0, top - 1);
      }
    }
    setGT(x, z, top);
    if (water) WATER.push(x, z);
    const depth = underDepth(x, z, u);
    for (let y = top; y >= top - depth; y--) setV(x, y, z, layerMat(y, top, x, z, surf));
  }
}

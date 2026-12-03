// ───────────────────────── layout of the island ─────────────────────────
const L = {
  steward: { x: 2, y: 96, z: -22, R: 45, r: 5.6 },
  plateau: { x: 2, z: -20, r: 38, h: 12 },
  valley: { x: -128, z: -20, r: 44 },
  fusion: { x: -82, z: 2, r: 23, h: 3 },
  museum: { x: -106, z: 57, r: 22, h: 2 },
  solar: { x: -150, z: 32, rx: 23, rz: 17, h: 2 },
  amphi: { x: 73, z: 10, r: 22, h: 2 },
  chess: { x: 37, z: 19, r: 15, h: 3 },
  library: { x: 84, z: 61, r: 13, h: 3 },
  build: { x: 107, z: 38, r: 18, h: 2 },
  fab: { x: 130, z: 22, r: 11, h: 2 },
  elevator: { x: 156, z: 50, r: 18, h: 3 },
};
const ARCOLOGY = [
  { x: 61, z: -28, h: 52, s: 1 }, { x: 90, z: -54, h: 74, s: 2 }, { x: 116, z: -18, h: 58, s: 3 },
  { x: 146, z: -44, h: 56, s: 4 }, { x: 156, z: -2, h: 48, s: 5 }, { x: -94, z: -60, h: 56, s: 7 },
];
const PEAKS = [
  { x: -56, z: -78, H: 78, r: 52 }, { x: -12, z: -86, H: 60, r: 40 }, { x: 36, z: -88, H: 50, r: 38 },
  { x: -106, z: -80, H: 56, r: 34 }, { x: 74, z: -80, H: 26, r: 28 }, { x: -34, z: -92, H: 40, r: 28 },
];
const LAGOON = [[-78, 80], [-70, 58], [-55, 43], [-36, 38], [-18, 41], [-5, 53], [3, 70], [10, 92], [-34, 92], [-76, 96]].map(([x, z]) => ({ x, z }));
// river polylines: [x, z, waterLevel]
const RIVERS = [
  { w: 4.3, pts: [[-33, -60, 18], [-43, -50, 13], [-55, -36, 8], [-61, -18, 5], [-58, -2, 4], [-52, 12, 3], [-36, 25, 2], [-16, 31, 2], [4, 29, 1], [22, 37, 1], [33, 45, 1]] },
  { w: 3.4, pts: [[33, 45, 1], [30, 58, 1], [22, 70, 1], [19, 86, 1], [18, 112, 1]] },
  { w: 3.8, pts: [[33, 45, 1], [47, 53, 1], [61, 67, 1], [74, 80, 1], [80, 106, 1]] },
  { w: 2.6, pts: [[33, 45, 1], [42, 63, 1], [45, 80, 1], [47, 108, 1]] },
  { w: 2.2, pts: [[61, 67, 1], [64, 82, 1], [60, 107, 1]] },
];
const GLACIER = [[-58, -78, 66], [-50, -69, 44], [-40, -64, 29], [-33, -59, 19]];
const PATHS = [
  [[-2, 18], [-14, 24], [-34, 28], [-56, 32], [-72, 42], [-80, 60], [-90, 82], [-110, 86], [-130, 72], [-134, 52], [-128, 40]],
  [[-34, 27], [-62, 24], [-70, 16], [-84, 8], [-104, 4], [-118, -8]],
  [[18, 16], [24, 36], [46, 42], [66, 37], [86, 36], [94, 46], [107, 38], [132, 46], [156, 50]],
  [[34, -16], [60, -22], [88, -24], [114, -14], [140, -20], [150, -4], [146, 20], [130, 22]],
  [[86, 36], [98, 14], [94, -10], [90, -34], [110, -48], [134, -52]],
  [[-84, 8], [-96, -22], [-92, -46]],
  [[24, 36], [36, 48], [52, 46], [68, 46], [86, 43], [100, 54], [118, 62]],
];
const MASS_PTS = [[-86, 2.6, 84], [-111, 3, 91], [-136, 3.5, 86], [-156, 6, 73], [-172, 11, 57], [-185, 21, 41], [-193, 37, 29], [-197, 57, 21]];

// ───────────────────────── terrain columns ─────────────────────────
const BX0 = -200, BX1 = 200, BZ0 = -120, BZ1 = 116, BY0 = -112, BY1 = 100;
const W = BX1 - BX0, D = BZ1 - BZ0;
const SURF = { grass: 0, sand: 1, rock: 2, snow: 3, ice: 4, plaza: 5, soil: 6, path: 7, paving: 8, forest: 9, bed: 10 };

const OUTLINE_CTRL = [
  [-186, 8], [-189, 36], [-181, 62], [-163, 85], [-140, 99], [-116, 105], [-95, 100], [-80, 88], [-68, 75], [-52, 65], [-34, 62], [-16, 65], [-3, 75], [6, 90], [18, 102], [36, 106], [56, 100], [74, 103], [94, 101], [108, 90], [122, 79], [142, 79], [164, 87], [181, 74], [189, 52], [178, 31], [176, 9], [187, -12], [183, -31], [169, -46], [150, -61], [126, -72], [108, -85], [84, -97], [56, -96], [34, -107], [6, -112], [-24, -108], [-48, -113], [-76, -105], [-96, -102], [-120, -86], [-141, -73], [-157, -55], [-166, -34], [-182, -18],
];
const OUTLINE = crPoints(OUTLINE_CTRL, 10, true);
// arc-length parametrised outline with inward normals
const COAST = (() => {
  const pts = OUTLINE.slice(0, -1);
  const len = [0];
  for (let i = 1; i <= pts.length; i++) len.push(len[i - 1] + pts[i % pts.length].distanceTo(pts[i - 1]));
  const total = len[len.length - 1];
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a.x * b.z - b.x * a.z; }
  const sgn = area > 0 ? 1 : -1;
  const at = (u) => {
    const s = mod(u, 1) * total;
    let lo = 0, hi = len.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= s) lo = m; else hi = m; }
    const a = pts[lo % pts.length], b = pts[(lo + 1) % pts.length];
    const t = (s - len[lo]) / (len[lo + 1] - len[lo] || 1);
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), nx: (-dz / l) * sgn, nz: (dx / l) * sgn }; // inward
  };
  return { at, total };
})();

const H = new Int16Array(W * D).fill(-999);
const WL = new Int16Array(W * D).fill(-999);
const SF = new Uint8Array(W * D);
const CD = new Float32Array(W * D);
const RES = new Uint8Array(W * D); // 1 = reserved (no vegetation / people)
const BOT = new Int16Array(W * D);
const ci = (x, z) => {
  x = Math.floor(x) - BX0; z = Math.floor(z) - BZ0;
  return x < 0 || z < 0 || x >= W || z >= D ? -1 : x + W * z;
};
const groundY = (x, z) => { const i = ci(x, z); return i < 0 ? -999 : H[i]; };
const onLand = (x, z) => groundY(x, z) > -999;
const waterAt = (x, z) => { const i = ci(x, z); return i < 0 ? -999 : WL[i]; };
const coastDist = (x, z) => { const i = ci(x, z); return i < 0 ? 0 : CD[i]; };
function reserve(x, z, r, rz = r) {
  for (let k = Math.floor(z - rz); k <= z + rz; k++)
    for (let i = Math.floor(x - r); i <= x + r; i++) {
      if (((i + 0.5 - x) / r) ** 2 + ((k + 0.5 - z) / rz) ** 2 <= 1) { const q = ci(i, k); if (q >= 0) RES[q] = 1; }
    }
}
const isFree = (x, z) => { const i = ci(x, z); return i >= 0 && H[i] > -999 && !RES[i] && WL[i] === -999; };

function edt1d(f, n) {
  const d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  return d;
}

function distPoly(x, z, poly) {
  let best = 1e9;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) best = Math.min(best, segDist2(x, z, poly[j].x, poly[j].z, poly[i].x, poly[i].z).d);
  return best;
}
function polyline(x, z, pts) {
  let best = { d: 1e9, v: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const s = segDist2(x, z, a[0], a[1], b[0], b[1]);
    if (s.d < best.d) best = { d: s.d, v: lerp(a[2] ?? 0, b[2] ?? 0, s.t), i, t: s.t };
  }
  return best;
}

const PATH_LINES = PATHS.map((p) => crPoints(p, 8, false).map((q) => [q.x, q.z]));
const RIVER_LINES = RIVERS.map((r) => {
  const pts = [];
  for (let i = 0; i < r.pts.length - 1; i++) {
    const p0 = r.pts[Math.max(0, i - 1)], p1 = r.pts[i], p2 = r.pts[i + 1], p3 = r.pts[Math.min(r.pts.length - 1, i + 2)];
    for (let k = 0; k < 6; k++) {
      const t = k / 6, t2 = t * t, t3 = t2 * t;
      const cr = (j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
      pts.push([cr(0), cr(1), lerp(p1[2], p2[2], t)]);
    }
  }
  pts.push(r.pts[r.pts.length - 1].slice());
  return { w: r.w, pts };
});

function buildColumns() {
  // mask with a noisy coastline
  const mask = new Uint8Array(W * D);
  for (let k = 0; k < D; k++)
    for (let i = 0; i < W; i++) {
      const x = BX0 + i + 0.5, z = BZ0 + k + 0.5;
      const wx = x + (fbm2(x / 15, z / 15, 3) - 0.5) * 11;
      const wz = z + (fbm2(x / 15 + 40, z / 15 + 11, 3) - 0.5) * 11;
      mask[i + W * k] = pointInPoly(wx, wz, OUTLINE) ? 1 : 0;
    }
  // euclidean distance to the coast
  const tmp = new Float64Array(W * D);
  for (let i = 0; i < W; i++) {
    const f = new Float64Array(D);
    for (let k = 0; k < D; k++) f[k] = mask[i + W * k] ? 1e12 : 0;
    const d = edt1d(f, D);
    for (let k = 0; k < D; k++) tmp[i + W * k] = d[k];
  }
  for (let k = 0; k < D; k++) {
    const d = edt1d(tmp.subarray(k * W, (k + 1) * W), W);
    for (let i = 0; i < W; i++) CD[i + W * k] = Math.sqrt(d[i]);
  }

  const pads = [L.fusion, L.museum, L.amphi, L.chess, L.library, L.build, L.fab, L.elevator];
  for (let k = 0; k < D; k++)
    for (let i = 0; i < W; i++) {
      const q = i + W * k;
      if (!mask[q]) continue;
      const x = BX0 + i + 0.5, z = BZ0 + k + 0.5;
      let h = 1 + Math.max(0, fbm2(x / 34 + 3, z / 34, 4) - 0.34) * 9;
      let sf = SURF.grass;
      // central plateau with stepped edges
      const P = L.plateau;
      const dp = Math.hypot(x - P.x, (z - P.z) * 1.12) + (fbm2(x / 11, z / 11, 3) - 0.5) * 7;
      if (dp < P.r) h = P.h; else if (dp < P.r + 4) h = Math.max(h, 9); else if (dp < P.r + 8) h = Math.max(h, 6); else if (dp < P.r + 12) h = Math.max(h, 3.6);
      // mountains
      let m = 0;
      for (const pk of PEAKS) {
        const t = 1 - Math.hypot(x - pk.x, (z - pk.z) * 1.22) / pk.r;
        if (t > 0) m = Math.max(m, pk.H * Math.pow(t, 1.3));
      }
      if (m > 0) {
        const rid = 1 - Math.abs(fbm2(x / 17 + 9, z / 17, 4) * 2 - 1);
        m *= 0.72 + 0.5 * rid;
        h = Math.max(h, h + m - 1.5);
      }
      // vertical-farm terraces on the mountain flank
      const tz = z + 4 * Math.sin(x / 15);
      if (x > 14 && x < 84 && tz < -43 && tz > -84) {
        const edge = smooth(14, 22, x) * (1 - smooth(76, 84, x));
        const step = Math.min(7, Math.floor((-43 - tz) / 5.4));
        const th = 8 + step * 3.6;
        if (edge > 0.35) { h = Math.round(th); sf = SURF.soil; }
      }
      // rewilded valley: gentle, open floor
      const dv = Math.hypot(x - L.valley.x, (z - L.valley.z) * 1.15);
      if (dv < L.valley.r + 14) {
        const f = 1 - smooth(L.valley.r - 6, L.valley.r + 14, dv);
        h = lerp(h, 1 + fbm2(x / 19, z / 19, 3) * 2.4, f);
        if (dv < L.valley.r && fbm2(x / 8 + 5, z / 8, 3) > 0.56) sf = SURF.forest;
      }
      // flat pads for landmarks
      for (const pd of pads) {
        const d = Math.hypot(x - pd.x, z - pd.z);
        if (d < pd.r + 7) { h = lerp(pd.h, h, smooth(pd.r, pd.r + 7, d)); if (d < pd.r) sf = SURF.grass; }
      }
      {
        const s = L.solar, d = Math.hypot((x - s.x) / s.rx, (z - s.z) / s.rz);
        if (d < 1.35) { h = lerp(s.h, h, smooth(1, 1.35, d)); }
      }
      // mass-driver corridor stays low
      for (let j = 0; j < 5; j++) {
        const a = MASS_PTS[j], b = MASS_PTS[j + 1];
        const s = segDist2(x, z, a[0], a[2], b[0], b[2]);
        if (s.d < 9) h = lerp(2, h, smooth(4, 9, s.d));
      }
      // snow, rock
      if (h > 39 + (fbm2(x / 7, z / 7, 3) - 0.5) * 18) sf = SURF.snow;
      else if (h > 21 + (fbm2(x / 9 + 2, z / 9, 3) - 0.5) * 8 && sf !== SURF.soil) sf = SURF.rock;
      // white beach and lagoon
      const dl = distPoly(x, z, LAGOON), inL = pointInPoly(x, z, LAGOON);
      let wl = -999;
      if (inL && CD[q] >= 3.6) {
        wl = 1; h = 0 - Math.min(5, Math.floor(Math.min(dl, (CD[q] - 3.6) * 1.4) / 2.8)); sf = SURF.sand;
      } else if (inL) {
        h = 1; sf = SURF.sand;
      } else if (z > 27 && x > -92 && x < 18) {
        const bw = 7.5 + (fbm2(x / 9, z / 9, 2) - 0.5) * 4;
        if (dl < bw) { h = dl < bw * 0.7 ? 1 : Math.min(h, 2); sf = SURF.sand; }
        else if (dl < bw + 8) h = Math.min(h, 2);
      }
      // glacier tongue
      const g = polyline(x, z, GLACIER);
      if (g.d < 8.5 + (noise2(x / 4, z / 4) - 0.5) * 3.5) { h = Math.round(Math.max(g.v, Math.min(h, g.v + 3)) - (g.d < 3 ? 0 : 0)); sf = SURF.ice; }
      h = Math.round(h);
      // coast: soften rim
      if (CD[q] < 2.2 && sf !== SURF.snow && h <= 8) h = Math.min(h, 2);
      H[q] = h; SF[q] = sf; WL[q] = wl;
    }

  // river carving
  for (let k = 0; k < D; k++)
    for (let i = 0; i < W; i++) {
      const q = i + W * k;
      if (H[q] === -999 || WL[q] !== -999) continue;
      const x = BX0 + i + 0.5, z = BZ0 + k + 0.5;
      let best = null;
      for (const r of RIVER_LINES) {
        const p = polyline(x, z, r.pts);
        const m = p.d - r.w;
        if (!best || m < best.m) best = { m, lv: Math.round(p.v) };
      }
      if (best.m <= 0) {
        WL[q] = best.lv; H[q] = best.lv - (best.m < -1.8 ? 3 : 2); SF[q] = SURF.bed;
      } else if (best.m < 6) {
        const hi = best.lv + Math.floor(best.m * 1.1);
        H[q] = Math.max(best.lv, Math.min(H[q], hi));
        if (best.m < 1.6 && best.lv <= 2 && SF[q] === SURF.grass && hash2(i, k) < 0.7) SF[q] = SURF.sand;
      }
    }
  // contain the water
  for (let k = 1; k < D - 1; k++)
    for (let i = 1; i < W - 1; i++) {
      const q = i + W * k;
      if (WL[q] === -999) continue;
      for (const n of [q - 1, q + 1, q - W, q + W]) if (H[n] !== -999 && WL[n] === -999 && H[n] < WL[q]) H[n] = WL[q];
    }
  // paths
  for (let k = 0; k < D; k++)
    for (let i = 0; i < W; i++) {
      const q = i + W * k;
      if (H[q] === -999 || WL[q] !== -999 || SF[q] === SURF.ice || SF[q] === SURF.snow) continue;
      const x = BX0 + i + 0.5, z = BZ0 + k + 0.5;
      for (const p of PATH_LINES) {
        const s = polyline(x, z, p);
        if (s.d < 1.75) { SF[q] = SURF.path; break; }
      }
    }
}

// ───────────────────────── fill the voxel grid ─────────────────────────
const TC = {
  grass: ['#4ba534', '#54ae37', '#479f35', '#62b83a', '#4da83c', '#6fbd3e'].map((h) => col(h, { j: 0.045 })),
  grassWarm: ['#86ba3a', '#9cbf40'].map((h) => col(h, { j: 0.045 })),
  forest: ['#3f8a3a', '#4d9a3c', '#357a38'].map((h) => col(h)),
  sand: ['#f2e3c0', '#ecdaaf', '#f6ead0'].map((h) => col(h, { j: 0.02 })),
  rock: ['#8d8a96', '#7c7a88', '#9d98a0', '#726c7a'].map((h) => col(h)),
  snow: ['#e4ecfb', '#d6e2f8', '#eef3ff'].map((h) => col(h, { j: 0.02 })),
  ice: ['#86d4fa', '#5fc0f2', '#b8ecff'].map((h) => gloss(h, 0.05)),
  plaza: ['#e8dccb', '#ddd0bf'].map((h) => col(h, { j: 0.04 })),
  soil: ['#8a5a38', '#7a4e32'].map((h) => col(h)),
  path: ['#ead9b6', '#dfcba6', '#f1e4c6'].map((h) => col(h, { j: 0.05 })),
  paving: ['#e9e6e2', '#dcd8d5'].map((h) => col(h, { j: 0.03 })),
  bed: ['#d9c99b', '#b9ae8c', '#9fb2a0'].map((h) => col(h)),
  dirt: ['#8b5a3c', '#9a6642', '#7a4d35'].map((h) => col(h)),
  moss: ['#6aa83c', '#82bb44', '#4f8f38'].map((h) => col(h)),
};
const STRATA = {
  basalt: ['#6a7080', '#5c6272', '#767c8a'], rust: ['#b25a3a', '#9c4a30', '#c06a42'],
  tan: ['#d4a874', '#c59763', '#e0b886'], brown: ['#6f4a3a', '#5e3d31', '#7d5441'], cream: ['#ead2ac', '#e2c69c'],
};
for (const k in STRATA) STRATA[k] = STRATA[k].map((h) => col(h, { j: 0.08 }));
const BANDS = (() => {
  const r = mulberry32(77);
  const names = ['brown', 'tan', 'rust', 'basalt', 'tan', 'brown', 'basalt', 'rust', 'cream', 'basalt', 'brown', 'rust', 'tan', 'basalt'];
  const t = [];
  let y = 40, n = 0;
  while (y > -130) {
    const name = names[n++ % names.length];
    const th = name === 'cream' ? 2 : r.int(3, 7);
    for (let i = 0; i < th; i++) t[(y--) + 130] = name;
  }
  return t;
})();
function strataColor(x, y, z) {
  const yy = Math.round(y + (noise2(x / 29, z / 29) - 0.5) * 9 + (noise2(x / 8, z / 8) - 0.5) * 3);
  const s = STRATA[BANDS[clamp(yy + 130, 0, BANDS.length - 1)] || 'basalt'];
  return s[(hash3(x >> 1, y, z >> 1) * s.length) | 0];
}

const SPIKES = [];
const G = new Grid(BX0, BY0, BZ0, BX1, BY1, BZ1);

function fillTerrain() {
  const r = mulberry32(404);
  // stalactite spikes under the island
  for (let n = 0; n < 2000 && SPIKES.length < 110; n++) {
    const x = r.range(-180, 182), z = r.range(-100, 94);
    const cd = coastDist(x, z);
    if (cd < 8) continue;
    if (SPIKES.some((s) => Math.hypot(s.x - x, s.z - z) < 12)) continue;
    SPIKES.push({ x, z, r: r.range(6, 13), len: r.range(9, 26) * (0.5 + smooth(8, 50, cd)) });
  }
  for (let k = 0; k < D; k++)
    for (let i = 0; i < W; i++) {
      const q = i + W * k;
      const h = H[q];
      if (h === -999) continue;
      const x = BX0 + i, z = BZ0 + k, sf = SF[q], cd = CD[q];
      let sp = 0;
      for (const s of SPIKES) {
        const d = Math.hypot(x - s.x, z - s.z);
        if (d < s.r) sp = Math.max(sp, s.len * Math.pow(1 - d / s.r, 1.5));
      }
      let bot = -(27 + 24 * smooth(0, 52, cd) + 13 * (fbm2(x / 21, z / 21, 3) - 0.4)) - sp;
      bot = Math.round(Math.max(BY0 + 2, bot));
      BOT[q] = bot;
      for (let y = bot; y < h; y++) {
        if (y < h - 3 && cd < 13) {
          // ledges and overhangs on the cliff face
          const er = 0.6 + 11 * Math.max(0, noise3(x / 10, y / 3.4, z / 10) - 0.44) + Math.max(0, -y - 17) * 0.13;
          if (cd < er) continue;
        }
        let c;
        const depth = h - 1 - y;
        if (depth === 0) {
          if (sf === SURF.grass) {
            const n = fbm2(x / 13 + 31, z / 13, 3);
            if (n > 0.62 && hash2(x, z) < 0.6) c = TC.grassWarm[(hash2(z, x) * 2) | 0];
            else c = TC.grass[clamp(Math.floor((n - 0.28) * 10 + hash2(x, z) * 0.8), 0, TC.grass.length - 1)];
          } else if (sf === SURF.sand) c = TC.sand[(hash2(x, z) * 3) | 0];
          else if (sf === SURF.rock) c = TC.rock[(noise2(x / 3, z / 3) * 4) | 0];
          else if (sf === SURF.snow) c = TC.snow[(hash2(x, z) * 3) | 0];
          else if (sf === SURF.ice) c = TC.ice[(noise2(x / 2.5, z / 2.5) * 3) | 0];
          else if (sf === SURF.plaza) c = TC.plaza[((x >> 1) + (z >> 1)) & 1];
          else if (sf === SURF.soil) c = TC.soil[(hash2(x, z) * 2) | 0];
          else if (sf === SURF.path) c = TC.path[(hash2(x, z) * 3) | 0];
          else if (sf === SURF.paving) c = TC.paving[((x >> 1) + (z >> 1)) & 1];
          else if (sf === SURF.forest) c = TC.forest[(hash2(x, z) * 3) | 0];
          else c = TC.bed[(hash2(x, z) * 3) | 0];
        } else if (sf === SURF.snow && depth < 3) c = TC.snow[0];
        else if (sf === SURF.ice && depth < 5) c = TC.ice[(y & 1)];
        else if ((sf === SURF.rock || sf === SURF.snow) && y > 8) c = TC.rock[(noise3(x / 4, y / 3, z / 4) * 4) | 0];
        else if (sf === SURF.sand && depth < 3) c = TC.sand[1];
        else if (depth < 3) c = y > 14 ? TC.rock[1] : TC.dirt[(hash3(x, y, z) * 3) | 0];
        else c = strataColor(x, y, z);
        G.set(x, y, z, c);
      }
    }
  // mossy ledges on the cliff faces
  for (let k = 0; k < D; k++)
    for (let i = 0; i < W; i++) {
      const q = i + W * k;
      if (H[q] === -999 || CD[q] > 14) continue;
      const x = BX0 + i, z = BZ0 + k;
      for (let y = H[q] - 5; y > -42; y--)
        if (G.get(x, y, z) && !G.get(x, y + 1, z) && noise3(x / 7, y / 5, z / 7) > 0.4) {
          G.set(x, y, z, TC.moss[(hash3(x, y, z) * 3) | 0]);
        }
    }
}

// march from outside the coast inward until rock is found
function cliffHit(u, y) {
  const c = COAST.at(u);
  for (let s = -9; s < 22; s += 0.7) {
    const x = Math.floor(c.x + c.nx * s), z = Math.floor(c.z + c.nz * s);
    if (G.get(x, y, z)) return { x, y, z, nx: -c.nx, nz: -c.nz };
  }
  return null;
}

function buildVeins() {
  const r = mulberry32(5150);
  const cyan = glow('#37e8ff', 2.6), cyan2 = glow('#8ff6ff', 4);
  for (let v = 0; v < 24; v++) {
    const u0 = v / 24 + r.range(-0.02, 0.02);
    const y0 = r.range(-40, -7);
    const len = r.range(28, 78);
    const ph = r.range(0, 10);
    let prev = null;
    for (let s = 0; s < len; s += 0.8) {
      const u = u0 + s / COAST.total;
      const y = Math.round(y0 + (noise2(s / 13 + ph, v) - 0.5) * 12 + (noise2(s / 4, v + 9) - 0.5) * 3);
      const h = cliffHit(u, y);
      if (h) {
        const c = hash3(h.x, h.y, h.z) < 0.13 ? cyan2 : cyan;
        G.set(h.x, h.y, h.z, c);
        if (prev !== null && Math.abs(prev - y) > 1) for (let yy = Math.min(prev, y) + 1; yy < Math.max(prev, y); yy++) { const g = cliffHit(u, yy); if (g) G.set(g.x, g.y, g.z, cyan); }
        prev = y;
        if (r() < 0.045) { // branch downward
          let bu = u;
          for (let b = 1; b < r.int(4, 11); b++) { bu += (r() < 0.6 ? 0.7 : 0) / COAST.total; const g = cliffHit(bu, y - b); if (g) G.set(g.x, g.y, g.z, cyan); }
        }
      } else prev = null;
    }
  }
  // veins running down some of the stalactites
  for (let n = 0; n < SPIKES.length; n += 3) {
    const s = SPIKES[n];
    let x = s.x + r.range(-3, 3), z = s.z + r.range(1, 5);
    for (let y = -32; y > BY0 + 3; y--) {
      let zz = Math.floor(z + 9);
      while (zz > z - 6 && !G.get(Math.floor(x), y, zz)) zz--;
      if (G.get(Math.floor(x), y, zz)) G.set(Math.floor(x), y, zz, cyan);
      x += r.range(-0.7, 0.7) + (s.x - x) * 0.05; z += (s.z - z) * 0.07;
    }
  }
}

// frontmost solid z at (x, y)
function frontZ(x, y) {
  for (let z = BZ1 - 1; z > BZ0; z--) if (G.get(x, y, z)) return z + 1;
  return null;
}

// old-world server racks and circuit boards fossilised in the strata
function buildFossils() {
  const spots = [[-121, -14, 'rack'], [-34, -17, 'board'], [52, -16, 'rack'], [134, -15, 'board']];
  for (const [x, y, kind] of spots) {
    const zs = [];
    for (let dx = -7; dx <= 7; dx += 2) for (let dy = -5; dy <= 5; dy += 5) { const f = frontZ(x + dx, y + dy); if (f !== null) zs.push(f); }
    if (!zs.length) continue;
    zs.sort((a, b) => a - b);
    const z = zs[(zs.length * 0.6) | 0] - 1; // voxel layer of the rock face
    const w = kind === 'rack' ? 8 : 11, hh = kind === 'rack' ? 9 : 7;
    // rebuild the surrounding strata flush, then open a ragged pocket in it
    for (let dx = -w; dx <= w; dx++) for (let dy = -hh; dy <= hh; dy++) {
      const edge = Math.max(Math.abs(dx) / w, Math.abs(dy) / hh) + (hash2(dx + x, dy) - 0.5) * 0.35;
      if (edge > 1) continue;
      for (let dz = -5; dz <= 0; dz++) if (!G.get(x + dx, y + dy, z + dz)) G.set(x + dx, y + dy, z + dz, strataColor(x + dx, y + dy, z + dz));
      const px = Math.abs(dx + 0.5) - w / 2 - 0.6, py = Math.abs(dy + 0.5) - hh / 2 - 0.2;
      if (px < (hash2(dx, dy + x) - 0.5) * 1.8 && py < (hash2(dy, dx + 7) - 0.5) * 1.8) for (let dz = -1; dz <= 4; dz++) G.set(x + dx, y + dy, z + dz, 0);
    }
    const m = new VModel();
    if (kind === 'rack') {
      const frame = col('#6a6f80'), face = col('#8d94a6'), slot = col('#2b2f3d'), g1 = glow('#4dff9a', 1.6), g2 = glow('#ffb347', 1.6), rail = metal('#c2c9d6');
      m.box(-7, -9, 0, 7, 9, 2, frame);
      for (let u = -8; u < 7; u += 3) {
        m.box(-6, u, 2, 6, u + 2, 3, face);
        for (let k = -5; k < 1; k += 2) m.set(k, u, 2, slot);
        m.set(3, u + 1, 3, hash2(u, x) < 0.7 ? g1 : g2);
        if (hash2(u + 1, x) < 0.5) m.set(5, u + 1, 3, g2);
      }
      m.box(-7, -9, 2, -6, 9, 3, rail); m.box(6, -9, 2, 7, 9, 3, rail);
      modelMesh(m, 0.52, { origin: [x, y, z - 0.9] });
    } else {
      const pcb = col('#2f9a68'), pcb2 = col('#27855a'), gold = metal('#ffcc55'), chip = col('#262a38'), cap = metal('#c8cfdb');
      m.box(-10, -7, 0, 10, 7, 1, (a, b) => ((a + b) & 3 ? pcb : pcb2));
      const rr = mulberry32(x * 13 + 7);
      for (let t = 0; t < 11; t++) {
        let px = rr.int(-9, 8), py = rr.int(-6, 5);
        for (let s = 0; s < 12; s++) { m.set(px, py, 1, gold); if (s < 6) px = clamp(px + 1, -10, 9); else py = clamp(py + (t & 1 ? 1 : -1), -7, 6); }
      }
      m.box(-4, -3, 1, 3, 3, 3, chip); for (let a = -4; a < 3; a += 2) { m.set(a, 3, 1, cap); m.set(a, -4, 1, cap); }
      m.box(5, 1, 1, 9, 5, 3, chip); m.box(-8, -5, 1, -6, -3, 4, cap); m.box(-8, 2, 1, -6, 4, 4, cap);
      modelMesh(m, 0.55, { origin: [x, y, z - 0.4] });
    }
  }
}

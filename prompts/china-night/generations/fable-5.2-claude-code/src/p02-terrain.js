// ───────────────────────── terrain: heightmap island, rivers, strata, underside ─────────────────────────
const GX0 = -68, GX1 = 78, GZ0 = -54, GZ1 = 52, NX = GX1 - GX0, NZ = GZ1 - GZ0;
const TOP = new Int16Array(NX * NZ).fill(-999), BOT = new Int16Array(NX * NZ), MAT = new Uint8Array(NX * NZ), WLV = new Float32Array(NX * NZ);
const WH = 9.3, WL = 2.4;                       // water levels: Huangpu + moat, Li river + lake
const T = { GRASS: 0, PAVE: 1, ROCK: 2, KARST: 3, SAND: 4, ROAD: 5, PADDY: 6, BUND: 7, BED: 8, BALLAST: 9, PLAZA: 10, DIRT: 11 };
const ci = (x, z) => (Math.floor(x) - GX0) + (Math.floor(z) - GZ0) * NX;
const inGrid = (x, z) => x >= GX0 && x < GX1 && z >= GZ0 && z < GZ1;
const gy = (x, z) => inGrid(x, z) ? TOP[ci(x, z)] : -999;           // terrain top (y) at world x,z
const isLand = (x, z) => inGrid(x, z) && TOP[ci(x, z)] > -900;

// polyline helpers
function catmull(pts, per = 8) {
  const out = [], n = pts.length, D = pts[0].length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t, q = []; for (let d = 0; d < D; d++) q.push(0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)); out.push(q); }
  }
  out.push(pts[n - 1].slice()); return out;
}
function resample(pts, step) {   // even spacing along a polyline of [x,(y),z...] using all dims for interpolation, xz for length when 3D
  const D = pts[0].length, ix = 0, iz = D - 1, out = [pts[0].slice()]; let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    let a = pts[i - 1], b = pts[i]; let seg = Math.hypot(b[ix] - a[ix], b[iz] - a[iz]);
    while (acc + seg >= step) { const t = (step - acc) / seg; a = a.map((v, d) => v + (b[d] - v) * t); out.push(a); seg = Math.hypot(b[ix] - a[ix], b[iz] - a[iz]); acc = 0; }
    acc += seg;
  }
  return out;
}
function distPoly(x, z, pts) { let best = 1e9, bi = 0; const D = pts[0].length - 1; for (let i = 0; i < pts.length - 1; i++) { const ax = pts[i][0], az = pts[i][D], bx = pts[i + 1][0], bz = pts[i + 1][D]; const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1; const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1); const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) { best = d; bi = i + t; } } return [best, bi]; }

// Great Wall ridge: [x, y, z] – a serpentine climbing from the front-left rim to the peak and along the back
const RIDGE = resample(catmull([[-61, 17, 6], [-55, 21, -2], [-57, 26, -11], [-50, 33, -18], [-46, 38, -26], [-39, 33, -31], [-34, 30, -38], [-25, 34, -42], [-17, 28, -39], [-9, 31, -45], [0, 25, -42], [8, 19, -45]], 10), 0.5);
// Huangpu centreline [x,z], Li river [x,z,width]
const HUANGPU = catmull([[39.4, -60], [36.4, -50], [32.5, -37], [29.5, -27], [28.3, -22.5], [30.5, -18.5], [35, -16], [41, -15], [50, -15], [62, -14.5], [84, -14]], 8);
const LI = catmull([[-34.5, 13], [-34.5, 22], [-33, 28], [-27, 33], [-17, 35], [-7, 31.5], [3, 32], [9.5, 36.5], [13, 43], [13.5, 56]], 8);
const LI2 = catmull([[4, 32], [14, 29.5], [23, 28.5], [31, 27], [38, 26], [47, 24.5], [56, 22], [84, 21]], 8);
const LAKE = { x: 38, z: 25.5, rx: 11.5, rz: 8 };
const KARST = [[-45, 40.5, 25, 4.8], [-52, 39.5, 15, 3.8], [-37, 44, 16, 4.0], [-31, 39.5, 11, 3.4], [-56, 44, 9, 3.2], [-24, 43.5, 7, 3.2], [-13, 45, 5, 2.8], [-3, 44, 8, 3.4],
[44, 7, 13, 4.2], [51, 3, 17, 4.6], [58, 8, 13, 4.2], [64, 1, 10, 3.4], [37, 10, 8, 3.2], [59, 36, 21, 4.8], [65, 28, 14, 3.8], [53, 43, 11, 3.8], [26, 43, 7, 3], [3, 26, 4, 2.2], [-12, 25.5, 4, 2.4]];

function shapeR(x, z) { const dx = Math.abs(x - 2) / (x > 2 ? 73 : 67), dz = Math.abs(z + 1) / 50; return Math.pow(Math.pow(dx, 3.4) + Math.pow(dz, 3.4), 1 / 3.4); }
function edgeR(x, z) { const a = Math.atan2(z + 1, x - 2); return 0.97 + 0.07 * (fbm(Math.cos(a) * 3.1 + 7, Math.sin(a) * 3.1 + 3, 3) - 0.5) * 2 + 0.03 * (vnoise(x * 0.35, z * 0.35) - 0.5); }
function mountainH(x, z) { let m = -99; for (let i = 0; i < RIDGE.length; i += 2) { const s = RIDGE[i], d = Math.hypot(x - s[0], z - s[2]); const v = s[1] - 1.18 * Math.max(0, d - 0.8); if (v > m) m = v; } return m + (fbm(x * 0.13 + 5, z * 0.13 + 9, 3) - 0.5) * 3.2 * clamp((Math.abs(m - 20)) / 30 + 0.3, 0, 1); }

(function buildHeight() {
  for (let z = GZ0; z < GZ1; z++) for (let x = GX0; x < GX1; x++) {
    const cx = x + 0.5, cz = z + 0.5, r = shapeR(cx, cz), e = edgeR(cx, cz); if (r > e) continue;
    let h = 3, mat = T.GRASS, wl = 0;
    const inT = cx >= -29 && cx < 12 && cz >= -33 && cz < 19, inS = cx >= 12 && cz < -3;
    const inLr = cx >= 12 && cz >= -3 && cz < 18 + 6 * sstep(24, 14, cx);
    const inL = (cx >= -29 && cx < 13 && cz >= 19 && cz < 24) || inLr || (cx >= -50 && cx < -40 && cz >= 8 && cz < 24.5);
    const inG = (cx < -29 && cz < 13) || (cz < -33 && cx < 12);
    const inR = (cx < -50 && cz >= -8 && cz < 34) || (cx >= -50 && cx < -40 && cz >= 24.5 && cz < 33);
    if (inT) { h = 10; mat = T.PLAZA; }
    else if (inS) { h = 10; mat = T.PAVE; }
    else if (inL) { h = 6; mat = inLr && cx > 21 ? T.GRASS : T.BALLAST; }
    if (inG && !inL) { h = Math.max(7, Math.round(mountainH(cx, cz))); mat = T.ROCK; if (h < 16 && vnoise(cx * 0.4, cz * 0.4) > 0.45) mat = T.GRASS; }
    if (cx >= -40 && cx < -29 && cz >= 7 && cz < 13) { h = Math.max(h, 10); mat = T.ROCK; }      // bluff over the rail tunnel
    if (inR) {
      const tv = (30 - cz) / 3.0 + Math.max(0, -50 - cx) / 3.2 + (vnoise(cx * 0.2, cz * 0.2) - 0.5) * 1.6; const hr = 4 + Math.max(0, Math.floor(tv)); const mh = Math.round(mountainH(cx, cz));
      if (mh > hr + 1) { h = mh; mat = T.ROCK; } else { h = Math.min(hr, 17); mat = T.PADDY; }
    }
    // karst peaks in the valley / lower terrace
    if (!inT && !inS && !inG) {
      let kb = 0; for (const k of KARST) { const d = Math.hypot(cx - k[0], cz - k[1]) / k[3]; if (d < 1.25) { const f = Math.pow(Math.max(0, 1 - Math.pow(d / 1.25, 2.1)), 0.8); kb = Math.max(kb, k[2] * f * (0.82 + 0.36 * vnoise(cx * 0.55 + k[0], cz * 0.55))); } }
      if (kb > 1.2) { h = Math.max(h, Math.round((inLr ? 6 : 3) + kb)); mat = T.KARST; }
    }
    // rivers
    const dH = distPoly(cx, cz, HUANGPU)[0];
    if (inS && dH < 5.8) { h = 8; mat = T.BED; wl = WH; }
    const moat = cx >= -27 && cx < 9 && cz >= -31 && cz < 9 && !(cx >= -24 && cx < 6 && cz < 1);
    if (moat) { h = 8; mat = T.BED; wl = WH; }
    if (!inT && !inS && mat !== T.KARST) {
      const dl = distPoly(cx, cz, LI)[0], dl2 = distPoly(cx, cz, LI2)[0], lk = Math.hypot((cx - LAKE.x) / LAKE.rx, (cz - LAKE.z) / LAKE.rz);
      const chan = cx >= -40 && cx < -29 && cz >= 13 && cz < 25;
      const wet = (dl < 3.9 && cz > 13) || dl2 < 2.8 || lk < 1 || (chan && Math.abs(cx + 34.5) < 4);
      if (wet && !(inL && !chan) && !inG && !inR) { h = 1; mat = T.BED; wl = WL; }
      else if (chan) { h = 3; mat = T.SAND; }
      else if (h === 3 && (dl < 5.6 || dl2 < 4.4 || lk < 1.18)) mat = T.SAND;
    }
    const k = ci(x, z); TOP[k] = h; MAT[k] = mat; WLV[k] = wl;
    // jagged underside
    const depth = 3 + 30 * Math.pow(clamp(1 - r / e, 0, 1), 0.62) * (0.5 + 0.95 * fbm(cx * 0.07 + 3, cz * 0.07 + 8, 3)) + Math.pow(vnoise(cx * 0.31, cz * 0.31), 4) * 16 * clamp((1 - r) * 4, 0, 1);
    BOT[k] = Math.min(h - 3, Math.round(4 - depth));
  }
  // broken ledges: stepped fragments just outside the rim
  const LEDGE = new Int16Array(NX * NZ).fill(-999);
  for (let z = GZ0 + 2; z < GZ1 - 2; z++) for (let x = GX0 + 2; x < GX1 - 2; x++) {
    const k = ci(x, z); if (TOP[k] > -900) continue; const cx = x + 0.5, cz = z + 0.5, r = shapeR(cx, cz), e = edgeR(cx, cz);
    if (r < e + 0.045 && vnoise(cx * 0.23 + 40, cz * 0.23) > 0.56) {
      let nb = -999; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const kk = ci(x + dx, z + dz), t = TOP[kk]; if (t > -900 && WLV[kk] === 0) nb = Math.max(nb, Math.min(t, 12)); }
      if (nb > -900) LEDGE[k] = nb - 2 - Math.floor(hash2(x, z) * 5);
    }
  }
  for (let k = 0; k < TOP.length; k++) if (LEDGE[k] > -900) { TOP[k] = LEDGE[k]; BOT[k] = LEDGE[k] - 2 - Math.floor(hash2(k, 7) * 4); MAT[k] = T.ROCK; }
})();

const SURF = { [T.GRASS]: col('#3c6a47'), [T.PAVE]: col('#7c7f8e'), [T.ROCK]: col('#666b7a'), [T.KARST]: col('#56655e'), [T.SAND]: col('#8d8468'), [T.ROAD]: col('#3a3d4a'), [T.PADDY]: col('#2a4f66'), [T.BUND]: col('#59693f'), [T.BED]: col('#22344a'), [T.BALLAST]: col('#6a6670'), [T.PLAZA]: col('#8b8791'), [T.DIRT]: col('#6a5440') };
function strataCol(x, y, z) {
  const b = Math.floor((y + 3.2 * fbm(x * 0.09, z * 0.09, 2) + 60) / 2.6), h = hash2(b, 91); const pal = [P.strataA, P.strataB, P.strataC, P.strataD, P.stone, P.stoneD];
  return shade(pal[Math.floor(h * pal.length)], 0.86 + 0.28 * hash2(x * 31 + y, z * 17 + y));
}
(function emitTerrain() {
  const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let z = GZ0; z < GZ1; z++) for (let x = GX0; x < GX1; x++) {
    const k = ci(x, z), t = TOP[k]; if (t < -900) continue; const b = BOT[k], mat = MAT[k];
    // exposed range from neighbours
    let lo = t - 1, hiB = b + 1;           // side exposure down to lo; underside exposure up to hiB
    for (const [dx, dz] of nb) { const kk = ci(x + dx, z + dz), ok = inGrid(x + dx, z + dz) && TOP[kk] > -900; const nt = ok ? TOP[kk] : -999, nbm = ok ? BOT[kk] : 999; if (nt < lo) lo = Math.max(b, nt); if (!ok) lo = b; if (nbm > hiB) hiB = Math.min(t, nbm); }
    // surface voxel
    let sc = SURF[mat];
    if (mat === T.GRASS) sc = shade(sc, 0.8 + 0.45 * vnoise(x * 0.3, z * 0.3));
    else if (mat === T.KARST) sc = (t > 6 && hash2(x * 3, z * 5) < 0.55) ? shade(P.karstG, 0.8 + 0.5 * hash2(x, z)) : shade(sc, 0.85 + 0.3 * hash2(x, z));
    else if (mat === T.ROCK) sc = hash2(x * 7, z * 3) < 0.22 ? shade(P.grassD, 0.9 + 0.3 * hash2(x, z)) : shade(sc, 0.82 + 0.36 * hash2(x, z));
    else if (mat === T.PLAZA || mat === T.PAVE) sc = shade(sc, ((x + z) & 1) ? 0.94 : 1.04);
    else sc = shade(sc, 0.9 + 0.2 * hash2(x, z));
    if (mat === T.PADDY) {   // paddies: raised earth bund on the downhill edges, still water inside
      let edge = false; for (const [dx, dz] of nb) { const nt = gy(x + dx, z + dz); if (nt < t) edge = true; }
      if (edge) { bm(x, t - 1, z, 1, 1.25, 1, shade(SURF[T.BUND], 0.9 + 0.3 * hash2(x, z))); }
      else bm(x, t - 1, z, 1, 0.92, 1, sc, { e: 0.10, ec: col('#5a86c8'), m: M.PLAIN });
    } else bm(x, t - 1, z, 1, 1, 1, sc);
    // side strata runs (merge equal band colours)
    let y = t - 2; const top2 = y;
    while (y >= lo) { let y2 = y; const c = (top2 - y < 1 && mat !== T.BED && mat !== T.KARST && mat !== T.ROCK) ? shade(P.earth, 0.9 + 0.2 * hash2(x, z)) : (mat === T.KARST && y > 2 ? shade(P.karst, 0.8 + 0.4 * hash2(x * 3 + y, z)) : strataCol(x, y, z)); const band = Math.floor((y + 60) / 2); while (y2 - 1 >= lo && Math.floor((y2 - 1 + 60) / 2) === band) y2--; bm(x, y2, z, 1, y - y2 + 1, 1, c); y = y2 - 1; }
    // underside
    if (b < lo) { const yy = Math.min(hiB, lo - 1); let y3 = b; while (y3 <= yy) { const y4 = Math.min(yy, y3 + 1); bm(x, y3, z, 1, y4 - y3 + 1, 1, shade(strataCol(x, y3, z), 0.9)); y3 = y4 + 1; } }
  }
})();

// water surface cells per level (rendered by the reflective water shader)
const WATER_CELLS = { hi: [], lo: [] };
for (let z = GZ0; z < GZ1; z++) for (let x = GX0; x < GX1; x++) { const w = WLV[ci(x, z)]; if (Math.abs(w - WH) < 0.01) WATER_CELLS.hi.push(x, z); else if (Math.abs(w - WL) < 0.01) WATER_CELLS.lo.push(x, z); }

// roots hanging from the rim and the underside
(function roots() {
  for (let i = 0; i < 150; i++) {
    const a = rnd() * TAU, rad = rr(0.55, 1.0); let x = 2 + Math.cos(a) * 67 * rad, z = -1 + Math.sin(a) * 50 * rad; if (!isLand(x, z)) continue;
    const k = ci(x, z); let y = BOT[k]; const len = ri(3, 11), th = rr(0.3, 0.6);
    for (let j = 0; j < len; j++) { bc(Math.floor(x) + 0.5, y - 0.5, Math.floor(z) + 0.5, th, 1.05, th, shade(P.root, 0.8 + 0.5 * rnd())); y--; if (rnd() < 0.35) { x += ri(-1, 1) * 0.5; z += ri(-1, 1) * 0.5; } }
    if (rnd() < 0.3) bc(Math.floor(x) + 0.5, y - 0.2, Math.floor(z) + 0.5, 0.7, 0.5, 0.7, P.moss);
  }
  // floating rock crumbs around the rim
  for (let i = 0; i < 46; i++) { const a = rnd() * TAU, x = 2 + Math.cos(a) * 67 * rr(1.02, 1.14), z = -1 + Math.sin(a) * 50 * rr(1.02, 1.14), y = rr(-22, 4), s = rr(0.8, 2.6); bc(x, y, z, s, s * rr(0.6, 1), s * rr(0.7, 1), strataCol(x, y, z), { ry: rnd() * 1.5 }); if (s > 1.6) bc(x + 0.3, y + s * 0.5, z, s * 0.7, 0.4, s * 0.7, P.grassD, { ry: rnd() }); }
})();

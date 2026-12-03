
// ============================================================================
//  PARK: furniture, trees and the light installations
// ============================================================================
const SB_VOX = new StaticBatch(GEO_RBOX, matVox);
const SB_MET = new StaticBatch(GEO_BOX, matMetal);
const SB_LEAF = new StaticBatch(GEO_RBOX, matVox);
const BULBS = new BulbSet(GEO_BULB, matBulb);
const LANTS = new BulbSet(GEO_RBOX, matBulb);
const C_WOOD = [0.13, 0.065, 0.032], C_WOOD2 = [0.2, 0.11, 0.055], C_DARK = [0.03, 0.03, 0.036], C_TRUNK = [0.07, 0.04, 0.022];
const C_TOWER = [0.07, 0.07, 0.085];
const LEAF_COLS = [[0.03, 0.078, 0.024], [0.024, 0.062, 0.022], [0.042, 0.088, 0.03], [0.034, 0.072, 0.042], [0.05, 0.075, 0.025]];
const _c = [0, 0, 0], _c2 = [0, 0, 0];
const yawX = (tx, tz) => Math.atan2(-tz, tx);   // local +x along (tx,tz)
const yawZ = (tx, tz) => Math.atan2(tx, tz);    // local +z along (tx,tz)
const towerDist = (x, z) => Math.hypot(x - TOWER_X, z - TOWER_Z);

const WHEEL_X = -17, WHEEL_Z = -31, WHEEL_R = 11.5, HUB_Y = GROUND_Y + 14.4;
const CAR_X = 14, CAR_Z = -26, CAR_R = 5.2;
const CW_POLY = new Poly([[-34, -11], [-40, -15], [-45, -20], [-46, -26], [-41, -30], [-35, -32]], false, 80, 1.6);
const CW_Y = 9.6;
const FLOWER_SPOTS = [
  { x: 28, z: 8.6, h: 5.2, hue: 0.9 }, { x: 33.5, z: 13.5, h: 6.8, hue: 0.78 }, { x: 30.5, z: 3.5, h: 4.4, hue: 0.13 },
  { x: 36, z: 6.5, h: 7.4, hue: 0.96 }, { x: 24.5, z: 5.0, h: 3.9, hue: 0.55 }, { x: -24, z: 41, h: 5.6, hue: 0.7 },
];

// ---------------------------------------------------------------- bridges on the promenade
const BRIDGES = [];
(() => {
  const a = [0, 0, 0, 0]; let inW = false, s0 = 0;
  for (let s = 0; s <= PROM.L + 0.2; s += 0.2) {
    PROM.at(s, a); const w = isWater(a[0], a[1]);
    if (w && !inW) { s0 = s; inW = true; }
    if (!w && inW) { inW = false; BRIDGES.push({ s0: s0 - 1.8, s1: s + 1.8 }); }
  }
})();
const inBridge = (s, pad = 0) => BRIDGES.some(b => s > b.s0 - pad && s < b.s1 + pad);
function bridgeDeckY(s) {
  for (const b of BRIDGES) if (s > b.s0 && s < b.s1) { const u = (s - (b.s0 + b.s1) / 2) / ((b.s1 - b.s0) / 2); return GROUND_Y + 0.12 + 0.95 * (1 - u * u); }
  return null;
}
for (const b of BRIDGES) {
  const a = [0, 0, 0, 0];
  for (let s = b.s0; s <= b.s1; s += 0.45) {
    PROM.at(s, a); const y = bridgeDeckY(s) ?? GROUND_Y;
    SB_VOX.addYaw(a[0], y - 0.08, a[1], 0.42, 0.18, 3.6, C_WOOD2, yawX(a[2], a[3]));
    if (Math.abs(s - b.s0) < 0.4 || Math.abs(s - b.s1) < 0.4) continue;
    for (const sd of [-1, 1]) {
      const px = a[0] + a[3] * 1.75 * sd, pz = a[1] - a[2] * 1.75 * sd;
      SB_VOX.add(px, y + 0.45, pz, 0.12, 0.9, 0.12, C_WOOD);
      SB_VOX.addYaw(px, y + 0.92, pz, 0.5, 0.1, 0.14, C_WOOD, yawX(a[2], a[3]));
    }
  }
}

// ---------------------------------------------------------------- lamps
const LAMPS = [];
function addLamp(x, z, h = 2.9, y0 = null) {
  if (y0 === null) y0 = topAt(x, z);
  SB_MET.add(x, y0 + h / 2, z, 0.13, h, 0.13, C_DARK);
  SB_MET.add(x, y0 + 0.12, z, 0.34, 0.24, 0.34, C_DARK);
  SB_MET.add(x, y0 + h + 0.47, z, 0.44, 0.07, 0.44, C_DARK);
  const y = y0 + h + 0.2;
  const bi = BULBS.add(x, y, z, 0.24);
  LAMPS.push({ x, y, z, bi, seed: rnd(0, 100) });
}
const nearLamp = (x, z, r) => LAMPS.some(l => Math.hypot(l.x - x, l.z - z) < r);
(() => {
  const a = [0, 0, 0, 0];
  for (let s = 2; s < PROM.L; s += 7.4) {
    PROM.at(s, a);
    let nx = a[3], nz = -a[2];
    if ((a[0] - 2) * nx + (a[1] - 21) * nz < 0) { nx = -nx; nz = -nz; }
    const x = a[0] + nx * 2.3, z = a[1] + nz * 2.3;
    if (!isLand(x, z) || pathDist(x, z, PROM) < 0.8 || (z > 37 && x > -20 && x < 18) || inBridge(s, 1)) continue;
    addLamp(x, z);
  }
  for (const b of BRIDGES) for (const s of [b.s0 - 0.6, b.s1 + 0.6]) {
    PROM.at(s, a);
    for (const sd of [-1, 1]) { const x = a[0] + a[3] * 2.1 * sd, z = a[1] - a[2] * 2.1 * sd; if (isLand(x, z)) addLamp(x, z, 2.6); }
  }
  for (const P of [P_WEST, P_NW, P_WHEEL, P_CAROUSEL, P_HILL, P_EAST, P_NORTH]) {
    let side = 1;
    for (let s = 3; s < P.L - 1; s += 8.5) {
      P.at(s, a); side = -side;
      const x = a[0] + a[3] * (P.w / 2 + 0.6) * side, z = a[1] - a[2] * (P.w / 2 + 0.6) * side;
      if (!isLand(x, z) || pathDist(x, z) < 0.3 || nearLamp(x, z, 4) || towerDist(x, z) < 10) continue;
      addLamp(x, z);
    }
  }
})();
UPDATERS.push((t) => {
  for (const L of LAMPS) {
    const on = onAt(t, L.x, L.z, L.seed);
    BULBS.set(L.bi, 2.1 * on, 1.15 * on, 0.42 * on);
    if (on > 0) {
      LM.add(L.x, L.z, 4.4, 0.8 * on, 0.45 * on, 0.16 * on, L.y - 1);
      SPR_GLOW.add(L.x, L.y, L.z, 1.2, 1.0, 0.55, 0.2, 0.3 * on);
    }
  }
});

// ---------------------------------------------------------------- hedges
(() => {
  const a = [0, 0, 0, 0];
  for (let s = 0; s < PROM.L; s += 0.92) {
    PROM.at(s, a);
    let nx = a[3], nz = -a[2];
    if ((a[0] - 2) * nx + (a[1] - 21) * nz < 0) { nx = -nx; nz = -nz; }
    const x = a[0] + nx * 3.15, z = a[1] + nz * 3.15;
    if (!isLand(x, z) || pathDist(x, z, PROM) < 1.5 || (z > 36.5 && x > -21 && x < 19) || inBridge(s, 2.5) || nearLamp(x, z, 0.9) || TRACK.dist(x, z) < 2) continue;
    const y0 = topAt(x, z), h = ih3(Math.round(x * 3), 7, Math.round(z * 3));
    SB_LEAF.addYaw(x, y0 + 0.42, z, 0.98, 0.84, 0.92, [0.02 * (0.8 + 0.4 * h), 0.058 * (0.8 + 0.4 * h), 0.022], yawX(a[2], a[3]));
  }
  for (let k = 0; k < 64; k++) {
    const ang = k / 64 * TAU, x = TOWER_X + Math.cos(ang) * 9.6, z = TOWER_Z + Math.sin(ang) * 9.6;
    if (pathDist(x, z) < 1.3 || !isLand(x, z)) continue;
    SB_LEAF.addYaw(x, topAt(x, z) + 0.4, z, 1.0, 0.8, 0.9, [0.022, 0.06, 0.024], -ang + Math.PI / 2);
  }
})();

// ---------------------------------------------------------------- trees
const TREES = [];
function treeSpotOK(x, z, minSep, rad = 2.5) {
  if (islandF(x, z) > 0.88 || !isLand(x, z)) return false;
  const tp = topAt(x, z); if (tp < GROUND_Y || tp > GROUND_Y + 1) return false;
  if (pathDist(x, z) < rad || lakeV(x, z) < 1.35) return false;
  if (STREAM.dist(x, z) < 2.6 || CHANNEL.dist(x, z) < 2.8) return false;
  if (towerDist(x, z) < 12.5 || Math.hypot(x - HILL.x, z - HILL.z) < HILL.r + 1) return false;
  if (TRACK.dist(x, z) < 3.2) return false;
  if (Math.abs(x - WHEEL_X) < 9.5 && Math.abs(z - WHEEL_Z) < 5) return false;
  if (Math.hypot(x - CAR_X, z - CAR_Z) < 8.5) return false;
  if (TUNNEL_P.dist(x, z) < 5.8) return false;
  if (z > 35 && x > -21 && x < 19) return false;
  if (FLOWER_SPOTS.some(f => Math.hypot(x - f.x, z - f.z) < 3.8)) return false;
  if (Math.hypot(x - SPRING.x, z - SPRING.z) < 5) return false;
  if (nearLamp(x, z, 1.6)) return false;
  for (const t of TREES) if (Math.hypot(x - t.x, z - t.z) < minSep) return false;
  return true;
}
function canopyR(tr, y) {
  if (tr.style === 'pine') { const v = (y - (tr.cy - tr.ry)) / (2 * tr.ry); return v < 0 ? 0.4 : Math.max(0.4, tr.rx * (1 - clamp(v))); }
  const d = (y - tr.cy) / tr.ry; if (d < -0.85) return 0.4;
  return Math.max(0.4, tr.rx * Math.sqrt(Math.max(0, 1 - d * d)));
}
function buildTree(x, z, style) {
  const xi = Math.floor(x) + 0.5, zi = Math.floor(z) + 0.5, y0 = topAt(xi, zi);
  let trunkH, rx, ry;
  if (style === 'tall') { trunkH = rndi(6, 7); rx = rnd(2.7, 3.5); ry = rnd(2.4, 3.1); }
  else if (style === 'pine') { trunkH = rndi(1, 2); rx = rnd(1.9, 2.6); ry = rnd(3.2, 4.6); }
  else { trunkH = rndi(2, 4); rx = rnd(1.9, 2.9); ry = rnd(1.7, 2.5); }
  const rz = rx * rnd(0.85, 1.12);
  const cy = style === 'pine' ? y0 + trunkH + Math.round(ry) + 0.5 : Math.floor(y0 + trunkH + ry * 0.55) + 0.5;
  const th = style === 'pine' ? trunkH + Math.round(ry) : trunkH + 1;
  for (let y = 0; y < th; y++) SB_VOX.add(xi, y0 + y + 0.5, zi, 0.6, 1.0, 0.6, [C_TRUNK[0] * (0.85 + 0.3 * rnd()), C_TRUNK[1], C_TRUNK[2]]);
  const lc = pick(LEAF_COLS);
  const R = Math.ceil(Math.max(rx, ry, rz)) + 1;
  const inside = (dx, dy, dz) => {
    if (style === 'pine') {
      const v = (dy + ry) / (2 * ry); if (v < 0 || v > 1) return false;
      const rr = rx * (1 - v) * (Math.floor(v * 6) % 2 ? 0.8 : 1.05) + 0.35;
      return dx * dx + dz * dz <= rr * rr;
    }
    const q = (dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rz) ** 2;
    return q + (ih3(Math.floor(xi * 7) + dx, Math.floor(cy * 3) + dy, Math.floor(zi * 7) + dz) - 0.5) * 0.35 < 1;
  };
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
    if (!inside(dx, dy, dz)) continue;
    if (inside(dx + 1, dy, dz) && inside(dx - 1, dy, dz) && inside(dx, dy + 1, dz) && inside(dx, dy - 1, dz) && inside(dx, dy, dz + 1) && inside(dx, dy, dz - 1)) continue;
    const px = xi + dx, py = cy + dy, pz = zi + dz;
    if (py < y0 + 1.2) continue;
    if (CW_POLY.dist(px, pz) < 1.6 && py > CW_Y - 0.8 && py < CW_Y + 2.8) continue;
    const sh = (0.5 + 0.5 * clamp((dy + ry) / (2 * ry))) * (0.82 + 0.36 * ih3(px * 3, py * 5, pz * 7));
    SB_LEAF.add(px, py, pz, 1, 1, 1, [lc[0] * sh, lc[1] * sh, lc[2] * sh]);
  }
  const tr = { x: xi, z: zi, y0, trunkH, cy, rx, ry, rz, style };
  TREES.push(tr);
  return tr;
}
// forest in the north-west (canopy walk runs through it)
for (let i = 0; i < 400 && TREES.length < 30; i++) {
  const x = rnd(-56, -31), z = rnd(-39, -7);
  if (CW_POLY.dist(x, z) < 1.8) continue;
  if (!treeSpotOK(x, z, 4.1, 1.6)) continue;
  buildTree(x, z, rnd() < 0.22 ? 'pine' : 'tall');
}
// scattered park trees
for (let i = 0; i < 1500 && TREES.length < 82; i++) {
  const x = rnd(-62, 62), z = rnd(-50, 50);
  if (!treeSpotOK(x, z, 5.0, 2.3)) continue;
  buildTree(x, z, rnd() < 0.25 ? 'pine' : 'round');
}
// fairy-light wrapped trees
const FAIRY = [];
const FAIRY_PALS = [[2.3, 1.35, 0.5], [2.5, 1.7, 0.45], [1.2, 1.6, 2.7], [2.5, 0.55, 1.5], null, [0.6, 2.4, 1.3]];
(() => {
  const cand = TREES.slice().sort((a, b) => (pathDist(a.x, a.z) + CW_POLY.dist(a.x, a.z) * 0.3) - (pathDist(b.x, b.z) + CW_POLY.dist(b.x, b.z) * 0.3));
  let n = 0;
  for (const tr of cand) {
    if (n >= 20) break;
    if (FAIRY.some(f => Math.hypot(f.tr.x - tr.x, f.tr.z - tr.z) < 7)) continue;
    const start = BULBS.count, yTop = tr.cy + tr.ry * 0.95, yb = tr.y0 + 0.25;
    const N = 260, turns = 11;
    for (let k = 0; k < N; k++) {
      const u = k / (N - 1), y = yb + u * (yTop - yb);
      const r = (y < tr.cy - tr.ry * 0.85 && tr.style !== 'pine') ? 0.42 : canopyR(tr, y) + 0.62;
      const th = u * turns * TAU + tr.x;
      BULBS.add(tr.x + Math.cos(th) * r, y, tr.z + Math.sin(th) * r * (tr.rz / tr.rx), 0.085);
    }
    FAIRY.push({ start, count: N, tr, pal: FAIRY_PALS[n % FAIRY_PALS.length], seed: rnd(0, 100) });
    n++;
  }
})();
UPDATERS.push((t) => {
  for (const F of FAIRY) {
    const on = onAt(t, F.tr.x, F.tr.z, F.seed);
    let sr = 0, sg = 0, sb = 0;
    for (let k = 0; k < F.count; k++) {
      const u = k / F.count;
      const tw = 0.55 + 0.45 * Math.sin(t * 3.1 + k * 1.71 + F.seed);
      const chase = Math.pow(0.5 + 0.5 * Math.sin(u * 18 - t * 4), 6);
      const b = (0.45 * tw + 0.8 * chase) * on;
      if (F.pal) { _c[0] = F.pal[0] * b; _c[1] = F.pal[1] * b; _c[2] = F.pal[2] * b; }
      else hueRGB(u * 3 + t * 0.2 + F.seed, 0.9, 2.2 * b, _c);
      BULBS.set(F.start + k, _c[0], _c[1], _c[2]);
      sr += _c[0]; sg += _c[1]; sb += _c[2];
    }
    const s = 2.4 / F.count;
    if (on > 0) {
      LM.add(F.tr.x, F.tr.z, F.tr.rx + 4.5, sr * s, sg * s, sb * s, F.tr.cy - 1);
      SPR_GLOW.add(F.tr.x, F.tr.cy, F.tr.z, F.tr.rx * 2.6, sr * s * 0.2, sg * s * 0.2, sb * s * 0.2, 0.6);
    }
  }
});

// ---------------------------------------------------------------- THE LIGHT TOWER
const TWR = { x: TOWER_X, z: TOWER_Z, y0: GROUND_Y + 1, y1: GROUND_Y + 34, w0: 2.9, w1: 0.75, N: 14 };
const twW = (y) => lerp(TWR.w0, TWR.w1, (y - TWR.y0) / (TWR.y1 - TWR.y0));
const CORN = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const twPt = (ci, y) => [TWR.x + CORN[ci][0] * twW(y), y, TWR.z + CORN[ci][1] * twW(y)];
const TW_LEDS = [];
(() => {
  for (let k = 0; k < TWR.N; k++) {
    const ya = TWR.y0 + k * (TWR.y1 - TWR.y0) / TWR.N, yb = ya + (TWR.y1 - TWR.y0) / TWR.N;
    for (let ci = 0; ci < 4; ci++) {
      const cj = (ci + 1) % 4;
      SB_MET.addBeam(twPt(ci, ya), twPt(ci, yb), 0.36, C_TOWER);
      SB_MET.addBeam(twPt(ci, yb), twPt(cj, yb), 0.2, C_TOWER);
      SB_MET.addBeam(twPt(ci, ya), twPt(cj, yb), 0.11, C_TOWER);
      SB_MET.addBeam(twPt(cj, ya), twPt(ci, yb), 0.11, C_TOWER);
      for (let q = 1; q < 5; q++) {
        const p0 = twPt(ci, yb), p1 = twPt(cj, yb), u = q / 5;
        const bi = BULBS.add(lerp(p0[0], p1[0], u), yb - 0.18, lerp(p0[2], p1[2], u), 0.09);
        TW_LEDS.push({ bi, h: (yb - TWR.y0) / (TWR.y1 - TWR.y0), ci, ring: 1 });
      }
    }
  }
  for (let ci = 0; ci < 4; ci++) {
    SB_VOX.add(TWR.x + CORN[ci][0] * TWR.w0, TWR.y0 + 0.3, TWR.z + CORN[ci][1] * TWR.w0, 1.1, 0.6, 1.1, [0.2, 0.19, 0.22]);
    for (let y = TWR.y0 + 0.3; y < TWR.y1; y += 0.42) {
      const p = twPt(ci, y), o = 0.26;
      const bi = BULBS.add(p[0] + CORN[ci][0] * o, y, p[2] + CORN[ci][1] * o, 0.1);
      TW_LEDS.push({ bi, h: (y - TWR.y0) / (TWR.y1 - TWR.y0), ci, ring: 0 });
    }
  }
  // crown platform + cage
  SB_MET.add(TWR.x, TWR.y1 + 0.15, TWR.z, 3.0, 0.3, 3.0, C_TOWER);
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU;
    SB_MET.addBeam([TWR.x + Math.cos(a) * 1.7, TWR.y1 + 0.3, TWR.z + Math.sin(a) * 1.7], [TWR.x + Math.cos(a) * 0.3, TWR.y1 + 9.6, TWR.z + Math.sin(a) * 0.3], 0.1, C_TOWER);
  }
})();
const crystalGeo = (() => {
  const g = new THREE.OctahedronGeometry(1, 0).toNonIndexed(); g.computeVertexNormals();
  const n = g.getAttribute('normal'), col = [];
  for (let i = 0; i < n.count; i++) { const s = 0.5 + 0.5 * Math.abs(n.getX(i) * 0.55 + n.getY(i) * 0.35 + n.getZ(i) * 0.75); col.push(s, s, s); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
})();
const crystalMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(0, 0, 0), fog: false });
const crystal = new THREE.Mesh(crystalGeo, crystalMat);
const CRY_Y = TWR.y1 + 4.6;
crystal.position.set(TWR.x, CRY_Y, TWR.z); crystal.scale.set(1.7, 3.7, 1.7); scene.add(crystal);
const crystalCore = new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(0, 0, 0), fog: false, transparent: true, opacity: 0.0 }));
const SL_HEADS = [];
for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(GEO_RBOX, stdMat({ color: 0x1a1a22, metalness: 0.5, roughness: 0.4 })); m.scale.set(0.7, 0.5, 0.9); scene.add(m); SL_HEADS.push(m); }
const SEARCH = [0, 1, 2, 3].map(() => makeBeam(GEO_CONE, 1.5, 1.25, 0.012));
const LASERS = Array.from({ length: 9 }, (_, i) => makeBeam(GEO_LASER, 4.0, i < 5 ? 2.2 : 0.6, 0.0));
const LASER_COLS = [[0.15, 1.0, 0.25], [1.0, 0.12, 0.75], [0.1, 0.75, 1.0], [1.0, 0.25, 0.1], [0.75, 0.2, 1.0], [0.9, 0.85, 0.1]];
function crystalHue(t) { return 0.53 + 0.07 * Math.sin(t * 0.6) + 0.035 * t; }
UPDATERS.push((t) => {
  const charge = clamp((t - 0.04) / (WAVE_T0 - 0.04));
  const lit = t >= WAVE_T0 ? 1 : 0;
  const flash = lit ? Math.exp(-(t - WAVE_T0) * 4.5) : 0;
  const hue = crystalHue(t);
  const cc = hueRGB(hue, 0.5, 1);
  for (const L of TW_LEDS) {
    let b;
    if (!lit) { b = (t > 0.04 && L.h < charge) ? 0.35 + 2.8 * Math.exp(-(charge - L.h) * 12) : 0; }
    else b = 0.35 + 1.25 * Math.pow(0.5 + 0.5 * Math.sin(L.h * 16 - t * 6 + L.ci * 0.6), 6) + flash * 1.6;
    hueRGB(hue + L.h * 0.35, 0.7, b * 1.5, _c);
    BULBS.set(L.bi, _c[0], _c[1], _c[2]);
  }
  const cI = 0.25 * charge * charge + lit * (1.5 + 4.0 * flash);
  crystalMat.color.setRGB(cc[0] * cI, cc[1] * cI, cc[2] * cI);
  crystal.rotation.y = t * 0.6;
  const pc = hueRGB(hue, 0.45, 1);
  setPL(0, TWR.x, CRY_Y + 6, TWR.z, pc, lit * (2400 + 20000 * flash) + charge * 300, 170);
  const bc = hueRGB(hue + 0.12, 0.75, 1);
  setPL(1, TWR.x, GROUND_Y + 7, TWR.z + 8, bc, lit * 500, 22);
  if (lit) {
    LM.add(TWR.x, TWR.z, 12, bc[0] * 2.2, bc[1] * 2.2, bc[2] * 2.2, 5);
    LM.add(TWR.x, TWR.z, 4.2, cc[0] * 2.0, cc[1] * 2.0, cc[2] * 2.0, 20);
  }
  SPR_GLOW.add(TWR.x, CRY_Y, TWR.z, 5 + 10 * flash, cc[0], cc[1], cc[2], 0.55 * lit + 0.25 * charge);
  SPR_GLOW.add(TWR.x, CRY_Y, TWR.z, 26 + 40 * flash, cc[0] * 0.15, cc[1] * 0.15, cc[2] * 0.15, 0.6 * lit + 0.1 * charge);
  // searchlights
  for (let i = 0; i < 4; i++) {
    const ph = i * TAU / 4 + t * 0.5 + 0.4 * Math.sin(t * 0.37 + i);
    const el = 0.92 + 0.3 * Math.sin(t * 0.71 + i * 1.9);
    const dx = Math.cos(el) * Math.cos(ph), dy = Math.sin(el), dz = Math.cos(el) * Math.sin(ph);
    poseBeam(SEARCH[i], TWR.x + dx * 1.2, CRY_Y - 2.6 + dy * 1.2, TWR.z + dz * 1.2, dx, dy, dz, 260, 15, [0.62, 0.76, 1.0], lit * (0.1 + 0.35 * flash));
    const H = SL_HEADS[i]; H.position.set(TWR.x + Math.cos(ph) * 1.25, CRY_Y - 2.6, TWR.z + Math.sin(ph) * 1.25);
    quatFromDir(dx, dy, dz, H.quaternion); H.rotateX(Math.PI / 2);
  }
  // lasers
  for (let i = 0; i < LASERS.length; i++) {
    const col = LASER_COLS[i % LASER_COLS.length];
    let ph, el, len = 85;
    if (i < 5) { ph = i * TAU / 5 + 0.7 * Math.sin(t * 0.9 + i * 1.3) + t * 0.25; el = 0.32 + 0.22 * Math.sin(t * 1.3 + i * 0.8); }
    else {
      ph = i * 1.37 + 0.9 * Math.sin(t * 0.8 + i * 1.7) + t * 0.3;
      el = -0.62 - 0.16 * Math.sin(t * 0.9 + i);
      len = (CRY_Y - GROUND_Y) / Math.sin(-el);
    }
    const dx = Math.cos(el) * Math.cos(ph), dy = Math.sin(el), dz = Math.cos(el) * Math.sin(ph);
    const I = lit * (0.55 + 1.0 * flash) * (0.75 + 0.25 * Math.sin(t * 7 + i)) * (i < 5 ? 0.8 : 1.0);
    poseBeam(LASERS[i], TWR.x, CRY_Y, TWR.z, dx, dy, dz, len, 0.16, col, I);
    if (i >= 5 && lit) {
      const hx = TWR.x + dx * len, hz = TWR.z + dz * len, hy = Math.max(topAt(hx, hz), GROUND_Y) + 0.15;
      SPR_GLOW.add(hx, hy, hz, 1.3, col[0], col[1], col[2], 1.1);
      LM.add(hx, hz, 2.6, col[0] * 2.0, col[1] * 2.0, col[2] * 2.0, hy + 0.5);
    }
  }
});

// ---------------------------------------------------------------- TUNNEL OF LIGHT
const TUNL = (() => { const dx = TUN.bx - TUN.ax, dz = TUN.bz - TUN.az, L = Math.hypot(dx, dz); return { L, dx: dx / L, dz: dz / L, px: -dz / L, pz: dx / L }; })();
const TUN_R = 3.25, TUN_LEG = 1.3;
const TUN_B = [];
const tunPt = (s, a, r = TUN_R) => {
  const lat = Math.cos(a) * r, y = GROUND_Y + TUN_LEG + Math.sin(a) * r;
  return [TUN.ax + TUNL.dx * s + TUNL.px * lat, y, TUN.az + TUNL.dz * s + TUNL.pz * lat];
};
const TUN_ARCHES = Math.floor(TUNL.L / 1.5) + 1;
(() => {
  for (let k = 0; k < TUN_ARCHES; k++) {
    const s = k * TUNL.L / (TUN_ARCHES - 1);
    const N = 14;
    for (let q = 0; q < N; q++) SB_MET.addBeam(tunPt(s, q / N * Math.PI, TUN_R + 0.08), tunPt(s, (q + 1) / N * Math.PI, TUN_R + 0.08), 0.13, C_DARK);
    for (const a of [0, Math.PI]) {
      const top = tunPt(s, a, TUN_R + 0.08); SB_MET.add(top[0], GROUND_Y + TUN_LEG / 2, top[2], 0.13, TUN_LEG, 0.13, C_DARK);
      for (let y = 0.35; y < TUN_LEG; y += 0.42) { const p = tunPt(s, a, TUN_R - 0.05); TUN_B.push({ bi: BULBS.add(p[0], GROUND_Y + y, p[2], 0.08), s, a: a === 0 ? -0.3 : Math.PI + 0.3 }); }
    }
    for (let q = 0; q <= 30; q++) {
      const a = q / 30 * Math.PI, p = tunPt(s, a, TUN_R - 0.05);
      TUN_B.push({ bi: BULBS.add(p[0], p[1], p[2], 0.08), s, a });
    }
  }
  const sp = TUNL.L / (TUN_ARCHES - 1);
  for (let j = 1; j <= 11; j++) {
    const a = j * Math.PI / 12;
    for (let s = 0.12; s < TUNL.L; s += 0.25) {
      const p = tunPt(s, a, TUN_R - 0.12);
      p[1] -= 0.16 * Math.sin(Math.PI * fract(s / sp));
      TUN_B.push({ bi: BULBS.add(p[0], p[1], p[2], 0.065), s, a });
    }
  }
  for (const B of TUN_B) { const p = BULBS.P; B.d = towerDist(p[B.bi * 6], p[B.bi * 6 + 2]); B.seed = rnd(0, 50); }
})();
UPDATERS.push((t) => {
  const L = TUNL.L;
  for (const B of TUN_B) {
    const on = onD(t, B.d, B.seed);
    if (on <= 0) { BULBS.set(B.bi, 0, 0, 0); continue; }
    const h = B.s / L * 1.3 - t * 0.22 + B.a * 0.06;
    const p1 = Math.pow(0.5 + 0.5 * Math.cos((B.s - t * 10) * TAU / 9), 6);
    const p2 = Math.pow(0.5 + 0.5 * Math.cos((B.s + t * 5.5) * TAU / 13 + B.a * 2), 8);
    const b = (0.3 + 1.5 * p1 + 0.55 * p2) * on;
    hueRGB(h, 0.92 - 0.25 * p1, b * 1.25, _c);
    BULBS.set(B.bi, _c[0], _c[1], _c[2]);
  }
  let ar = 0, ag = 0, ab = 0;
  for (let k = 0; k < TUN_ARCHES; k++) {
    const s = k * L / (TUN_ARCHES - 1);
    const x = TUN.ax + TUNL.dx * s, z = TUN.az + TUNL.dz * s;
    const on = onD(t, towerDist(x, z), k);
    if (on <= 0) continue;
    const h = s / L * 1.3 - t * 0.22 + 0.1;
    const p1 = Math.pow(0.5 + 0.5 * Math.cos((s - t * 10) * TAU / 9), 6);
    hueRGB(h, 0.92, (0.6 + 1.3 * p1) * on, _c);
    LM.add(x, z, 6.0, _c[0] * 1.3, _c[1] * 1.3, _c[2] * 1.3, GROUND_Y + 2.2);
    if (k % 2 === 0) SPR_GLOW.add(x, GROUND_Y + 3.2, z, 5.5, _c[0] * 0.18, _c[1] * 0.18, _c[2] * 0.18, 1);
    ar += _c[0]; ag += _c[1]; ab += _c[2];
  }
  const n = TUN_ARCHES;
  for (const [li, f] of [[6, 0.3], [7, 0.72]]) {
    const s = f * L, x = TUN.ax + TUNL.dx * s, z = TUN.az + TUNL.dz * s;
    setPL(li, x, GROUND_Y + 3.4, z, [ar / n + 0.01, ag / n + 0.01, ab / n + 0.01], 380, 16);
  }
});

// ---------------------------------------------------------------- FIELD OF LIGHT
const FIELD = [];
(() => {
  for (let gx = HILL.x - HILL.r; gx <= HILL.x + HILL.r; gx += 0.64) for (let gz = HILL.z - HILL.r; gz <= HILL.z + HILL.r; gz += 0.64) {
    const x = gx + rnd(-0.24, 0.24), z = gz + rnd(-0.24, 0.24);
    const dh = Math.hypot(x - HILL.x, z - HILL.z);
    if (dh > HILL.r - 0.4 || !isLand(x, z) || islandF(x, z) > 0.955 || pathDist(x, z) < 0.15) continue;
    if (FLOWER_SPOTS.some(f => Math.hypot(x - f.x, z - f.z) < 1.6)) continue;
    const y0 = topAt(x, z), sh = rnd(0.7, 1.25);
    SB_MET.add(x, y0 + sh / 2, z, 0.035, sh, 0.035, [0.02, 0.03, 0.02]);
    const bi = BULBS.add(x, y0 + sh, z, 0.125);
    FIELD.push({ bi, x, z, y: y0 + sh, seed: rnd(0, 100), d: towerDist(x, z) });
  }
})();
UPDATERS.push((t) => {
  let ar = 0, ag = 0, ab = 0, n = 0;
  for (const F of FIELD) {
    const on = onD(t, F.d, F.seed);
    if (on <= 0) { BULBS.set(F.bi, 0, 0, 0); continue; }
    const x = F.x, z = F.z;
    const h = 0.62 + 0.3 * Math.sin(0.13 * x + 0.09 * z - 0.8 * t) + 0.22 * Math.sin(-0.11 * x + 0.17 * z - 0.45 * t + 1.7) + 0.04 * t;
    const w = 0.5 + 0.5 * Math.sin(0.45 * x - 0.32 * z - 2.2 * t);
    const b = (0.35 + 0.95 * w * w) * on;
    hueRGB(h, 0.9, b * 1.6, _c);
    BULBS.set(F.bi, _c[0], _c[1], _c[2]);
    LM.add(x, z, 1.9, _c[0] * 0.26, _c[1] * 0.26, _c[2] * 0.26, F.y);
    ar += _c[0]; ag += _c[1]; ab += _c[2]; n++;
  }
  if (n) { const s = 1 / n; setPL(8, HILL.x - 4, GROUND_Y + 12, HILL.z + 3, [ar * s + 0.01, ag * s + 0.01, ab * s + 0.01], 1300 * n / FIELD.length, 34); }
  else setPL(8, 0, 0, 0, [0, 0, 0], 0, 1);
});

// ---------------------------------------------------------------- DANCING FOUNTAINS
const JETS = Array.from({ length: 11 }, (_, i) => { const u = (i - 5) / 5; return { x: -14.5 + i * 3.2, z: 18.4 + 1.8 * u * u, i }; });
const LEAPS = Array.from({ length: 6 }, (_, k) => ({ x: -10 + k * 4.6, z: 25.4 }));
for (const J of JETS) SB_MET.add(J.x, WATER_Y - 0.02, J.z, 0.55, 0.12, 0.55, [0.05, 0.05, 0.06]);
for (const J of LEAPS) SB_MET.add(J.x, WATER_Y - 0.02, J.z, 0.4, 0.1, 0.4, [0.05, 0.05, 0.06]);
const jetMode = (t) => (t < 4.3 ? 0 : t < 7.7 ? 1 : t < 10.9 ? 2 : 3);
function jetH(i, t) {
  const u = (i - 5) / 5, m = jetMode(t);
  if (m === 0) return 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.4 - i * 0.7), 1.5);
  if (m === 1) return 0.22 + 0.75 * smooth(-0.4, 0.4, Math.sin(t * 4.2 + i * Math.PI));
  if (m === 2) return (1 - Math.abs(u) * 0.65) * (0.55 + 0.45 * Math.sin(t * 3.2 + Math.abs(u) * 4));
  return 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 6 - Math.abs(u) * 6), 2);
}
function jetHue(i, t) {
  const m = jetMode(t);
  if (m === 0) return i * 0.09 + t * 0.06;
  if (m === 1) return (i % 2 ? 0.92 : 0.52) + t * 0.02;
  if (m === 2) return 0.1 + 0.03 * Math.sin(t * 2 + i);
  return i * 0.13 + t * 0.35;
}
const JET_G = 24, JET_HMAX = 10.5, JET_N = 120;
UPDATERS.push((t) => {
  const acc = [[0, 0, 0, 0], [0, 0, 0, 0]];
  for (const J of JETS) {
    const tOn = WAVE_T0 + towerDist(J.x, J.z) / WAVE_SPEED;
    const ramp = clamp((t - tOn) / 0.7);
    const U4 = WU.uJets.value[J.i];
    if (ramp <= 0) { U4.set(J.x, J.z, 0, 0); continue; }
    const h = Math.max(0.3, jetH(J.i, t) * JET_HMAX * ramp);
    const col = hueRGB(jetHue(J.i, t), 0.78, 1);
    const v0 = Math.sqrt(2 * JET_G * h), Tf = 2 * v0 / JET_G;
    for (let k = 0; k < JET_N; k++) {
      const u = fract(k / JET_N + t * 0.85 + J.i * 0.37);
      const tau = u * Tf, y = v0 * tau - 0.5 * JET_G * tau * tau;
      if (y < -0.2) continue;
      const fall = Math.max(0, u - 0.42) / 0.58;
      const r = 0.05 + fall * fall * (0.5 + h * 0.17) * (0.55 + 0.45 * hash1(k + J.i * 31));
      const ang = k * 2.39996 + J.i;
      const br = (1.35 - 0.55 * y / h) * ramp;
      SPR_SPARK.add(J.x + Math.cos(ang) * r, WATER_Y + Math.max(y, 0), J.z + Math.sin(ang) * r, 0.24 + 0.2 * fall, col[0] * 0.9 + 0.08, col[1] * 0.9 + 0.08, col[2] * 0.9 + 0.1, br);
    }
    for (let q = 0; q < 6; q++) { const y = h * (q + 0.5) / 6; SPR_GLOW.add(J.x, WATER_Y + y, J.z, 0.75, col[0] * 0.35, col[1] * 0.35, col[2] * 0.35, ramp); }
    SPR_GLOW.add(J.x, WATER_Y + 0.2, J.z, 2.4, col[0] * 0.7, col[1] * 0.7, col[2] * 0.7, ramp);
    LM.add(J.x, J.z, 6.5, col[0] * 1.5 * ramp, col[1] * 1.5 * ramp, col[2] * 1.5 * ramp, 3.4);
    U4.set(J.x, J.z, (h / JET_HMAX) * ramp, J.i * 1.7);
    const A = acc[J.i < 6 ? 0 : 1]; A[0] += col[0] * ramp; A[1] += col[1] * ramp; A[2] += col[2] * ramp; A[3]++;
  }
  WU.uJets.value[11].set(0, 0, 0, 0); WU.uJets.value[12].set(0, 0, 0, 0); WU.uJets.value[13].set(0, 0, 0, 0);
  for (const [k, li, x] of [[0, 2, -7], [1, 3, 10]]) {
    const A = acc[k], n = Math.max(1, A[3]);
    setPL(li, x, WATER_Y + 4.5, 20, [A[0] / n + 0.01, A[1] / n + 0.01, A[2] / n + 0.01], 700 * A[3] / 6, 30);
  }
  // leaping arcs
  for (let k = 0; k < LEAPS.length - 1; k++) {
    const a = LEAPS[k], b = LEAPS[k + 1];
    const tOn = WAVE_T0 + towerDist(a.x, a.z) / WAVE_SPEED + 0.6;
    if (t < tOn) continue;
    const per = 2.6, T = 1.1;
    const tau = ((t - tOn - k * 0.42) % per + per) % per;
    const col = hueRGB(k * 0.16 + t * 0.1, 0.7, 1);
    for (let j = 0; j < 16; j++) {
      const tj = tau - j * 0.028; if (tj < 0 || tj > T) continue;
      const u = tj / T;
      SPR_SPARK.add(lerp(a.x, b.x, u), WATER_Y + 16.8 * u * (1 - u), lerp(a.z, b.z, u), 0.3, col[0] + 0.1, col[1] + 0.1, col[2] + 0.1, 1.4 * (1 - j / 18));
    }
    if (tau > T && tau < T + 0.4) SPR_GLOW.add(b.x, WATER_Y + 0.2, b.z, 1.6, col[0], col[1], col[2], (1 - (tau - T) / 0.4));
  }
});

// ---------------------------------------------------------------- FERRIS WHEEL
const wheelRot = new THREE.Group(); wheelRot.position.set(WHEEL_X, HUB_Y, WHEEL_Z); scene.add(wheelRot);
const WSB = new StaticBatch(GEO_BOX, matMetal);
const WBULB = new BulbSet(GEO_BULB, matBulb);
const W_LED = [];
const W_NS = 16;
(() => {
  const C_W = [0.32, 0.32, 0.38];
  for (const sd of [-1, 1]) {
    const zo = sd * 0.95;
    for (let k = 0; k < 64; k++) {
      const a0 = k / 64 * TAU, a1 = (k + 1) / 64 * TAU;
      WSB.addBeam([WHEEL_R * Math.cos(a0), WHEEL_R * Math.sin(a0), zo], [WHEEL_R * Math.cos(a1), WHEEL_R * Math.sin(a1), zo], 0.26, C_W);
      WSB.addBeam([WHEEL_R * 0.6 * Math.cos(a0), WHEEL_R * 0.6 * Math.sin(a0), zo], [WHEEL_R * 0.6 * Math.cos(a1), WHEEL_R * 0.6 * Math.sin(a1), zo], 0.14, C_W);
    }
    for (let k = 0; k < W_NS; k++) {
      const a = k / W_NS * TAU, ca = Math.cos(a), sa = Math.sin(a);
      WSB.addBeam([0.7 * ca, 0.7 * sa, zo * 0.7], [WHEEL_R * ca, WHEEL_R * sa, zo], 0.13, C_W);
      for (let q = 0; q < 20; q++) {
        const r = 1.1 + q / 19 * (WHEEL_R - 1.4);
        W_LED.push({ bi: WBULB.add(r * ca, r * sa, zo + sd * 0.12, 0.1), kind: 0, spoke: k, r, a });
      }
    }
    for (let k = 0; k < 96; k++) {
      const a = k / 96 * TAU;
      W_LED.push({ bi: WBULB.add((WHEEL_R + 0.22) * Math.cos(a), (WHEEL_R + 0.22) * Math.sin(a), zo + sd * 0.1, 0.11), kind: 1, spoke: 0, r: WHEEL_R, a });
    }
  }
  for (let k = 0; k < W_NS; k++) {
    const a = (k + 0.5) / W_NS * TAU;
    WSB.addBeam([WHEEL_R * Math.cos(a), WHEEL_R * Math.sin(a), -0.95], [WHEEL_R * Math.cos(a), WHEEL_R * Math.sin(a), 0.95], 0.14, C_W);
  }
  WSB.add(0, 0, 0, 1.5, 1.5, 2.6, [0.2, 0.2, 0.24]);
  for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; W_LED.push({ bi: WBULB.add(1.0 * Math.cos(a), 1.0 * Math.sin(a), 1.35, 0.1), kind: 2, spoke: k, r: 1, a }); W_LED.push({ bi: WBULB.add(1.0 * Math.cos(a), 1.0 * Math.sin(a), -1.35, 0.1), kind: 2, spoke: k, r: 1, a }); }
  WSB.build(wheelRot); WBULB.build(wheelRot);
  // supports
  for (const sd of [-1, 1]) {
    const z = WHEEL_Z + sd * 2.0;
    for (const lx of [-7.4, 7.4]) SB_MET.addBeam([WHEEL_X + lx, GROUND_Y, z + sd * 0.8], [WHEEL_X, HUB_Y, WHEEL_Z + sd * 1.45], 0.5, [0.26, 0.26, 0.3]);
    SB_MET.addBeam([WHEEL_X - 4.6, GROUND_Y + 5.2, z + sd * 0.55], [WHEEL_X + 4.6, GROUND_Y + 5.2, z + sd * 0.55], 0.3, [0.26, 0.26, 0.3]);
  }
  SB_MET.add(WHEEL_X, HUB_Y, WHEEL_Z, 0.5, 0.5, 4.4, [0.2, 0.2, 0.24]);
  for (let x = -5; x <= 5; x++) for (let z = -3; z <= 3; z++) SB_VOX.add(WHEEL_X + x, GROUND_Y + 0.12, WHEEL_Z + z, 1, 0.24, 1, ((x + z) & 1) ? [0.2, 0.18, 0.2] : [0.25, 0.23, 0.25]);
})();
const GONDOLA = new DynBatch(GEO_RBOX, matVox, 64, { cast: true });
const GONDOLA_W = new DynBatch(GEO_BOX, matBulb, 32);
const GOND_COLS = [[0.5, 0.06, 0.05], [0.05, 0.18, 0.5], [0.45, 0.35, 0.04], [0.06, 0.35, 0.12]];
UPDATERS.push((t) => {
  const ang = 0.3 - t * 0.17;
  wheelRot.rotation.z = ang;
  const on = onAt(t, WHEEL_X, WHEEL_Z, 7);
  const pat = Math.floor(t / 3.5) % 4;
  let ar = 0, ag = 0, ab = 0;
  for (const L of W_LED) {
    let h, b;
    if (L.kind === 0) {
      if (pat === 0) { h = L.spoke / W_NS + t * 0.12; b = Math.pow(0.5 + 0.5 * Math.sin(L.r * 0.9 - t * 8), 5) * 1.7 + 0.15; }
      else if (pat === 1) { let da = ((L.a - t * 2.4) % TAU + TAU) % TAU; if (da > Math.PI) da = TAU - da; b = Math.exp(-da * da * 5) * 1.9 + 0.12; h = 0.58 + t * 0.05 + L.r * 0.02; }
      else if (pat === 2) { h = (L.spoke % 2) ? 0.92 : 0.5; b = ((Math.floor(t * 4) + L.spoke) % 2) ? 1.5 : 0.2; }
      else { h = L.r / WHEEL_R * 0.6 + L.spoke / W_NS - t * 0.3; b = 1.0; }
    } else if (L.kind === 1) { h = L.a / TAU * 2 - t * 0.25; b = 0.4 + 1.2 * Math.pow(0.5 + 0.5 * Math.sin(L.a * 8 - t * 9), 4); }
    else { h = t * 0.2 + L.spoke / 24; b = 0.8; }
    b *= on;
    hueRGB(h, 0.85, b * 1.5, _c);
    WBULB.set(L.bi, _c[0], _c[1], _c[2]);
    ar += _c[0]; ag += _c[1]; ab += _c[2];
  }
  const n = W_LED.length;
  const avg = [ar / n * 1.3 + 0.01, ag / n * 1.3 + 0.01, ab / n * 1.3 + 0.01];
  setPL(4, WHEEL_X, GROUND_Y + 6, WHEEL_Z + 9, avg, 900 * on, 30);
  if (on > 0) {
    LM.add(WHEEL_X, WHEEL_Z, 13, avg[0] * 1.1, avg[1] * 1.1, avg[2] * 1.1, 7);
    SPR_GLOW.add(WHEEL_X, HUB_Y, WHEEL_Z, 26, avg[0] * 0.06, avg[1] * 0.06, avg[2] * 0.06, on);
  }
  // gondolas hang below the rim and stay upright
  GONDOLA.begin(); GONDOLA_W.begin();
  for (let k = 0; k < W_NS; k++) {
    const a = (k + 0.5) / W_NS * TAU + ang;
    const mx = WHEEL_X + WHEEL_R * Math.cos(a), my = HUB_Y + WHEEL_R * Math.sin(a);
    const sw = 0.06 * Math.sin(t * 1.3 + k);
    const gx = mx + Math.sin(sw) * 1.25, gy = my - Math.cos(sw) * 1.25;
    const gc = GOND_COLS[k % 4];
    GONDOLA.add(gx, gy, WHEEL_Z, 1.3, 1.05, 1.25, gc[0], gc[1], gc[2]);
    GONDOLA.add(gx, gy + 0.62, WHEEL_Z, 1.5, 0.18, 1.45, gc[0] * 0.6, gc[1] * 0.6, gc[2] * 0.6);
    GONDOLA.add(mx, my - 0.35, WHEEL_Z, 0.08, 0.7, 0.08, 0.1, 0.1, 0.1);
    const wb = on * (0.8 + 0.2 * Math.sin(k * 3.1));
    GONDOLA_W.add(gx, gy + 0.08, WHEEL_Z, 1.34, 0.36, 1.29, 2.2 * wb, 1.5 * wb, 0.7 * wb);
  }
  GONDOLA.end(); GONDOLA_W.end();
});

// ---------------------------------------------------------------- CAROUSEL
const carRot = new THREE.Group(); carRot.position.set(CAR_X, GROUND_Y + 0.5, CAR_Z); scene.add(carRot);
const CAR_BULB = new BulbSet(GEO_BULB, matBulb);
const CAR_LED = [];
const HORSES = [];
(() => {
  const base = new THREE.Mesh(new THREE.CylinderGeometry(5.7, 5.9, 0.5, 32), stdMat({ color: new THREE.Color(0.25, 0.05, 0.05), roughness: 0.6 }));
  base.position.set(CAR_X, GROUND_Y + 0.25, CAR_Z); base.castShadow = base.receiveShadow = true; scene.add(base);
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(5.35, 5.35, 0.22, 32), stdMat({ color: new THREE.Color(0.22, 0.13, 0.07) }));
  plat.position.y = 0.11; plat.receiveShadow = true; carRot.add(plat);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 4.2, 12), stdMat({ color: new THREE.Color(0.4, 0.06, 0.06), roughness: 0.5 }));
  col.position.y = 2.2; col.castShadow = true; carRot.add(col);
  const roofG = new THREE.ConeGeometry(6.1, 2.5, 16, 1).toNonIndexed();
  const rc = [], pa = roofG.getAttribute('position');
  for (let i = 0; i < pa.count; i += 3) {
    const cx = (pa.getX(i) + pa.getX(i + 1) + pa.getX(i + 2)) / 3, cz = (pa.getZ(i) + pa.getZ(i + 1) + pa.getZ(i + 2)) / 3;
    const seg = Math.floor(((Math.atan2(cz, cx) / TAU + 1) % 1) * 16);
    const c = seg % 2 ? [0.5, 0.42, 0.3] : [0.42, 0.04, 0.05];
    for (let v = 0; v < 3; v++) rc.push(c[0], c[1], c[2]);
  }
  roofG.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3)); roofG.computeVertexNormals();
  const roof = new THREE.Mesh(roofG, stdMat({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }));
  roof.position.y = 4.35 + 1.25; roof.castShadow = true; carRot.add(roof);
  const ceil = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 6.0, 0.15, 32), stdMat({ color: new THREE.Color(0.3, 0.22, 0.1) }));
  ceil.position.y = 4.35; carRot.add(ceil);
  const fin = new THREE.Mesh(GEO_RBOX, stdMat({ color: new THREE.Color(0.6, 0.45, 0.1), metalness: 0.7, roughness: 0.3 }));
  fin.position.y = 7.15; fin.scale.set(0.35, 0.6, 0.35); carRot.add(fin);
  const csb = new StaticBatch(GEO_RBOX, matVox);
  for (let k = 0; k < 32; k++) { const a = k / 32 * TAU; csb.addYaw(Math.cos(a) * 6.0, 4.15, Math.sin(a) * 6.0, 1.15, 0.45, 0.1, k % 2 ? [0.55, 0.45, 0.15] : [0.4, 0.05, 0.05], -a + Math.PI / 2); }
  csb.build(carRot);
  // horses
  const horseGeo = (() => {
    const parts = [];
    const box = (sx, sy, sz, x, y, z, c, rz = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (rz) g.rotateZ(rz); g.translate(x, y, z); const n = g.getAttribute('position').count; const cc = []; for (let i = 0; i < n; i++) cc.push(c[0], c[1], c[2]); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); parts.push(g); };
    const w = [0.65, 0.62, 0.58], s = [0.5, 0.06, 0.06], gd = [0.6, 0.45, 0.12];
    box(1.2, 0.48, 0.4, 0, 0, 0, w); box(0.3, 0.62, 0.3, 0.55, 0.38, 0, w, -0.45); box(0.55, 0.28, 0.28, 0.82, 0.68, 0, w);
    box(0.5, 0.14, 0.44, -0.05, 0.3, 0, s); box(0.4, 0.2, 0.12, 0.5, 0.55, 0, gd);
    for (const lx of [-0.42, 0.42]) for (const lz of [-0.13, 0.13]) box(0.12, 0.55, 0.12, lx, -0.45, lz, w, lx > 0 ? 0.35 : -0.35);
    box(0.45, 0.12, 0.1, -0.75, 0.05, 0, [0.3, 0.25, 0.2], 0.6);
    return mergeGeometries(parts);
  })();
  const horseMat = stdMat({ vertexColors: true, roughness: 0.45 });
  const poleMat = stdMat({ color: new THREE.Color(0.6, 0.45, 0.1), metalness: 0.8, roughness: 0.25 });
  for (let k = 0; k < 14; k++) {
    const outer = k < 9, a = outer ? k / 9 * TAU : (k - 9) / 5 * TAU + 0.3, r = outer ? 4.0 : 2.4;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.2, 6), poleMat); pole.position.set(Math.cos(a) * r, 2.25, Math.sin(a) * r); carRot.add(pole);
    const hm = new THREE.Mesh(horseGeo, horseMat); hm.castShadow = true;
    hm.position.set(Math.cos(a) * r, 1.6, Math.sin(a) * r); hm.rotation.y = -a; carRot.add(hm);
    HORSES.push({ m: hm, a, r, ph: k * 1.3, rider: outer && k % 2 === 0 });
  }
  for (let k = 0; k < 64; k++) { const a = k / 64 * TAU; CAR_LED.push({ bi: CAR_BULB.add(Math.cos(a) * 6.18, 4.0, Math.sin(a) * 6.18, 0.11), k, row: 0 }); CAR_LED.push({ bi: CAR_BULB.add(Math.cos(a) * 6.05, 4.55, Math.sin(a) * 6.05, 0.1), k, row: 1 }); }
  for (let rb = 0; rb < 16; rb++) { const a = rb / 16 * TAU; for (let q = 1; q <= 7; q++) { const u = q / 8; CAR_LED.push({ bi: CAR_BULB.add(Math.cos(a) * 6.1 * (1 - u), 4.4 + u * 2.5 + 0.1, Math.sin(a) * 6.1 * (1 - u), 0.09), k: rb * 4 + q, row: 2 }); } }
  for (const y of [0.9, 2.2, 3.5]) for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; CAR_LED.push({ bi: CAR_BULB.add(Math.cos(a) * 1.0, y, Math.sin(a) * 1.0, 0.08), k, row: 3 }); }
  CAR_BULB.build(carRot);
})();
const CAR_RIDERS = [];
UPDATERS.push((t) => {
  carRot.rotation.y = t * 0.55;
  const on = onAt(t, CAR_X, CAR_Z, 11);
  for (const H of HORSES) H.m.position.y = 1.55 + 0.38 * Math.sin(t * 2.6 + H.ph);
  for (const L of CAR_LED) {
    const ch = Math.pow(0.5 + 0.5 * Math.sin(L.k * 0.8 - t * 7), 3);
    const b = (0.65 + 0.75 * ch) * on;
    if (L.row === 3) { BULBS && CAR_BULB.set(L.bi, 2.4 * b, 0.7 * b, 0.35 * b); continue; }
    if (L.k % 8 === 0) CAR_BULB.set(L.bi, 2.4 * b, 0.4 * b, 0.25 * b);
    else CAR_BULB.set(L.bi, 2.5 * b, 1.55 * b, 0.55 * b);
  }
  setPL(5, CAR_X, GROUND_Y + 2.6, CAR_Z + 8.5, [1.0, 0.55, 0.22], 450 * on, 20);
  if (on > 0) {
    LM.add(CAR_X, CAR_Z, 10, 1.8 * on, 1.05 * on, 0.42 * on, GROUND_Y + 3);
    SPR_GLOW.add(CAR_X, GROUND_Y + 4.5, CAR_Z, 16, 0.2, 0.11, 0.04, on);
  }
  CAR_RIDERS.length = 0;
  const ca = Math.cos(carRot.rotation.y), sa = Math.sin(carRot.rotation.y);
  for (const H of HORSES) {
    if (!H.rider) continue;
    const lx = Math.cos(H.a) * H.r, lz = Math.sin(H.a) * H.r;
    CAR_RIDERS.push([CAR_X + ca * lx + sa * lz, GROUND_Y + 0.5 + H.m.position.y + 0.1, CAR_Z - sa * lx + ca * lz, -H.a - carRot.rotation.y + Math.PI / 2]);
  }
});

// ---------------------------------------------------------------- CANOPY WALK
const CW_LANT = [];
(() => {
  const a = [0, 0, 0, 0];
  for (let s = 0; s <= CW_POLY.L; s += 0.5) {
    CW_POLY.at(s, a); const yw = yawX(a[2], a[3]);
    SB_VOX.addYaw(a[0], CW_Y, a[1], 0.52, 0.16, 1.75, s % 1 < 0.5 ? C_WOOD2 : [C_WOOD2[0] * 0.85, C_WOOD2[1] * 0.85, C_WOOD2[2] * 0.85], yw);
  }
  for (let s = 0; s <= CW_POLY.L; s += 1.0) {
    CW_POLY.at(s, a);
    for (const sd of [-1, 1]) {
      const px = a[0] + a[3] * 0.85 * sd, pz = a[1] - a[2] * 0.85 * sd;
      SB_VOX.add(px, CW_Y + 0.55, pz, 0.1, 1.0, 0.1, C_WOOD);
      const b = [0, 0, 0, 0]; CW_POLY.at(Math.min(s + 1, CW_POLY.L), b);
      if (s + 1 <= CW_POLY.L) SB_MET.addBeam([px, CW_Y + 1.02, pz], [b[0] + b[3] * 0.85 * sd, CW_Y + 1.02, b[1] - b[2] * 0.85 * sd], 0.07, C_WOOD);
    }
  }
  for (let s = 0; s <= CW_POLY.L + 0.1; s += 3.6) {
    CW_POLY.at(s, a);
    for (const sd of [-1, 1]) {
      const px = a[0] + a[3] * 0.7 * sd, pz = a[1] - a[2] * 0.7 * sd, y0 = topAt(px, pz);
      SB_VOX.add(px, (y0 + CW_Y) / 2, pz, 0.26, CW_Y - y0, 0.26, C_WOOD);
      SB_VOX.add(px, CW_Y + 1.35, pz, 0.12, 2.7, 0.12, C_WOOD);
    }
  }
  // lantern strings above the deck
  const LC = [[2.6, 0.55, 0.12], [2.6, 1.1, 0.2], [2.4, 0.25, 0.2], [2.5, 1.6, 0.45]];
  for (let s = 0.3; s < CW_POLY.L; s += 1.05) {
    CW_POLY.at(s, a);
    for (const sd of [-1, 1]) {
      const px = a[0] + a[3] * 0.62 * sd, pz = a[1] - a[2] * 0.62 * sd;
      const y = CW_Y + 2.1 - 0.25 * Math.sin(Math.PI * fract(s / 3.6));
      CW_LANT.push({ bi: LANTS.add(px, y, pz, 0.3, 0.36, 0.3), c: pick(LC), seed: rnd(0, 100), x: px, z: pz });
    }
  }
  // ramps down to the ground at both ends
  for (const [s0, dir] of [[0, -1], [CW_POLY.L, 1]]) {
    CW_POLY.at(s0, a);
    const tx = a[2] * dir, tz = a[3] * dir;
    for (let u = 0; u <= 10; u += 0.5) {
      const x = a[0] + tx * u, z = a[1] + tz * u;
      const y = lerp(CW_Y, topAt(x, z) + 0.1, u / 10);
      SB_VOX.addYaw(x, y, z, 0.55, 0.16, 1.7, C_WOOD2, yawX(tx, tz));
      if (u % 2 === 0) SB_VOX.add(x, (y + topAt(x, z)) / 2, z, 0.22, Math.max(0.2, y - topAt(x, z)), 0.22, C_WOOD);
    }
  }
})();
UPDATERS.push((t) => {
  for (let i = 0; i < CW_LANT.length; i++) {
    const L = CW_LANT[i];
    const on = onAt(t, L.x, L.z, L.seed);
    const fl = 0.85 + 0.15 * Math.sin(t * 13 + L.seed * 3) * Math.sin(t * 7.3 + L.seed);
    LANTS.set(L.bi, L.c[0] * on * fl, L.c[1] * on * fl, L.c[2] * on * fl);
    if (i % 3 === 0 && on > 0) LM.add(L.x, L.z, 4.6, 1.3 * on, 0.6 * on, 0.18 * on, CW_Y + 1.2);
    if (i % 2 === 0 && on > 0) SPR_GLOW.add(L.x, CW_Y + 2.05, L.z, 1.1, 1.0, 0.45, 0.12, 0.5 * on);
  }
});

// ---------------------------------------------------------------- LIGHT TRAIN
(() => {
  const a = [0, 0, 0, 0];
  for (let s = 0; s < TRACK.L; s += 0.7) {
    TRACK.at(s, a);
    SB_VOX.addYaw(a[0], GROUND_Y + 0.06, a[1], 0.28, 0.12, 1.45, [0.09, 0.05, 0.03], yawX(a[2], a[3]));
  }
  const b = [0, 0, 0, 0];
  for (let i = 0; i < TRACK.P.length; i++) {
    const p = TRACK.P[i], q = TRACK.P[(i + 1) % TRACK.P.length];
    const tx = q[0] - p[0], tz = q[1] - p[1], l = Math.hypot(tx, tz), nx = tz / l, nz = -tx / l;
    for (const sd of [-0.45, 0.45]) SB_MET.addBeam([p[0] + nx * sd, GROUND_Y + 0.17, p[1] + nz * sd], [q[0] + nx * sd, GROUND_Y + 0.17, q[1] + nz * sd], 0.09, [0.25, 0.25, 0.28]);
  }
})();
const TRAIN_B = new DynBatch(GEO_RBOX, matVox, 64, { cast: true });
const TRAIN_W = new DynBatch(GEO_BOX, matBulb, 32);
const trainBeam = makeBeam(GEO_CONE, 1.3, 1.6, 0.03);
const TRAIN_COLS = [[0.35, 0.04, 0.04], [0.05, 0.16, 0.42], [0.05, 0.3, 0.12], [0.42, 0.3, 0.04], [0.3, 0.06, 0.32]];
UPDATERS.push((t) => {
  TRAIN_B.begin(); TRAIN_W.begin();
  const a = [0, 0, 0, 0];
  const s0 = 26 + 8.5 * t;
  for (let k = 0; k < 5; k++) {
    TRACK.at(s0 - k * 2.6, a);
    const x = a[0], z = a[1], tx = a[2], tz = a[3], yw = yawX(tx, tz), nx = -tz, nz = tx;
    const on = onAt(t, x, z, 20 + k);
    const at = (lx, lz) => [x + tx * lx + nx * lz, z + tz * lx + nz * lz];
    const y = GROUND_Y + 0.25;
    for (const lx of [-0.75, 0.75]) { const p = at(lx, 0); TRAIN_B.add(p[0], y + 0.12, p[1], 0.6, 0.28, 1.05, 0.04, 0.04, 0.05, yw); }
    if (k === 0) {
      const c = TRAIN_COLS[0];
      let p = at(0.35, 0); TRAIN_B.add(p[0], y + 0.72, p[1], 1.5, 0.75, 0.82, 0.06, 0.08, 0.07, yw);
      p = at(-0.65, 0); TRAIN_B.add(p[0], y + 0.95, p[1], 0.9, 1.25, 0.95, c[0], c[1], c[2], yw);
      TRAIN_B.add(p[0], y + 1.65, p[1], 1.1, 0.14, 1.1, 0.08, 0.08, 0.09, yw);
      p = at(0.85, 0); TRAIN_B.add(p[0], y + 1.3, p[1], 0.28, 0.45, 0.28, 0.05, 0.05, 0.05, yw);
      p = at(-0.65, 0); TRAIN_W.add(p[0], y + 1.12, p[1], 0.92, 0.34, 0.97, 2.3 * on, 1.5 * on, 0.6 * on, yw);
      p = at(1.12, 0); TRAIN_W.add(p[0], y + 0.8, p[1], 0.08, 0.22, 0.26, 3 * on, 2.6 * on, 1.8 * on, yw);
      const hx = x + tx * 1.2, hz = z + tz * 1.2;
      poseBeam(trainBeam, hx, y + 0.8, hz, tx, -0.07, tz, 13, 2.4, [1.0, 0.85, 0.6], 0.5 * on);
      if (on > 0) LM.add(x + tx * 4.5, z + tz * 4.5, 3.2, 1.6 * on, 1.3 * on, 0.8 * on, GROUND_Y + 0.8);
    } else {
      const c = TRAIN_COLS[k];
      TRAIN_B.add(x, y + 0.75, z, 2.25, 0.95, 1.0, c[0], c[1], c[2], yw);
      TRAIN_B.add(x, y + 1.3, z, 2.35, 0.14, 1.1, 0.07, 0.07, 0.08, yw);
      TRAIN_W.add(x, y + 0.92, z, 1.95, 0.34, 1.03, 2.3 * on, 1.45 * on, 0.55 * on, yw);
    }
    if (on > 0) LM.add(x, z, 3.6, 1.1 * on, 0.7 * on, 0.3 * on, GROUND_Y + 1.2);
  }
  TRAIN_B.end(); TRAIN_W.end();
});

// ---------------------------------------------------------------- FOOD STALLS + STRING LIGHTS
const STALLS = [-15, -8, -1, 6, 13].map((x, i) => ({ x, z: 41.7, i }));
const AWN = [[0.5, 0.05, 0.04], [0.05, 0.12, 0.45], [0.06, 0.3, 0.08], [0.6, 0.2, 0.02], [0.3, 0.06, 0.4]];
const SIGNS = [[2.6, 0.5, 0.15], [0.3, 1.2, 2.6], [0.4, 2.4, 0.6], [2.6, 1.4, 0.2], [2.0, 0.4, 2.4]];
const STRINGS = [];
(() => {
  for (const S of STALLS) {
    const x = S.x, z = S.z;
    for (const dx of [-1.75, 1.75]) for (const dz of [-1.25, 1.25]) SB_VOX.add(x + dx, GROUND_Y + 1.5, z + dz, 0.2, 3.0, 0.2, C_WOOD);
    SB_VOX.add(x, GROUND_Y + 0.5, z - 0.95, 3.5, 1.0, 0.75, C_WOOD2);
    SB_VOX.add(x, GROUND_Y + 1.1, z + 1.1, 3.4, 2.2, 0.35, [0.1, 0.06, 0.035]);
    SB_VOX.add(x - 0.6, GROUND_Y + 1.18, z - 0.95, 0.6, 0.36, 0.5, [0.06, 0.06, 0.07]);
    SB_VOX.add(x + 0.7, GROUND_Y + 1.08, z - 0.95, 0.9, 0.16, 0.5, [0.06, 0.05, 0.05]);
    for (let k = 0; k < 8; k++) {
      _e.set(-0.26, 0, 0); _q.setFromEuler(_e);
      SB_VOX.add(x - 1.75 + k * 0.5 + 0.25, GROUND_Y + 3.15, z, 0.5, 0.1, 3.3, k % 2 ? AWN[S.i] : [0.5, 0.47, 0.4], _q);
    }
    S.sign = LANTS.add(x, GROUND_Y + 3.75, z - 1.5, 2.0, 0.5, 0.08);
    S.glow = LANTS.add(x, GROUND_Y + 1.02, z - 1.34, 3.3, 0.1, 0.04);
  }
  const PX = [-18.6, -11.5, -4.5, 2.5, 9.5, 16.6];
  for (const x of PX) for (const z of [38.9, 44.4]) SB_MET.add(x, GROUND_Y + 2.6, z, 0.12, 5.2, 0.12, C_DARK);
  const addString = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 0.42), st = { list: [], mx: (x0 + x1) / 2, mz: (z0 + z1) / 2 };
    for (let k = 1; k < n; k++) {
      const u = k / n, y = GROUND_Y + 5.1 - 0.75 * Math.sin(Math.PI * u);
      st.list.push({ bi: BULBS.add(lerp(x0, x1, u), y, lerp(z0, z1, u), 0.085), k });
    }
    STRINGS.push(st);
  };
  for (let i = 0; i < PX.length - 1; i++) { addString(PX[i], 38.9, PX[i + 1], 38.9); addString(PX[i], 44.4, PX[i + 1], 44.4); addString(PX[i], 38.9, PX[i + 1], 44.4); }
})();
const PARTY = [[2.2, 1.2, 0.4], [2.4, 0.3, 0.2], [2.2, 1.2, 0.4], [0.3, 2.0, 0.4], [2.2, 1.2, 0.4], [0.3, 0.6, 2.6], [2.4, 1.8, 0.15], [2.2, 0.3, 1.6]];
UPDATERS.push((t) => {
  for (const S of STALLS) {
    const on = onAt(t, S.x, S.z, S.i * 5.1);
    const sc = SIGNS[S.i], fl = 0.9 + 0.1 * Math.sin(t * 9 + S.i);
    LANTS.set(S.sign, sc[0] * on * fl, sc[1] * on * fl, sc[2] * on * fl);
    LANTS.set(S.glow, 2.0 * on, 1.1 * on, 0.4 * on);
    if (on > 0) LM.add(S.x, S.z - 1.2, 5.0, 1.3 * on, 0.7 * on, 0.25 * on, GROUND_Y + 2.2);
    // steam
    for (let k = 0; k < 12; k++) {
      const ph = fract(t * 0.32 + k / 12 + S.i * 0.13);
      const x = S.x - 0.6 + Math.sin(k * 7.1 + S.i) * 0.2 + ph * 0.6 * Math.sin(t * 0.7 + k), z = S.z - 0.95 + ph * 0.4;
      const a = 0.22 * Math.sin(Math.PI * ph) * (0.4 + 0.6 * on);
      const lc = 0.08 + 0.3 * on;
      SPR_SMOKE.add(x, GROUND_Y + 1.45 + ph * 3.6, z, 0.35 + ph * 1.1, 0.55 * lc + 0.03, 0.42 * lc + 0.03, 0.3 * lc + 0.04, a);
    }
  }
  for (const st of STRINGS) {
    const on = onAt(t, st.mx, st.mz, st.mx);
    let sr = 0, sg = 0, sb = 0;
    for (const B of st.list) {
      const pc = PARTY[((B.k * 3 + Math.floor(st.mx)) % PARTY.length + PARTY.length) % PARTY.length];
      const tw = (0.85 + 0.15 * Math.sin(t * 4 + B.k * 2.3)) * on;
      BULBS.set(B.bi, pc[0] * tw, pc[1] * tw, pc[2] * tw);
      sr += pc[0] * tw; sg += pc[1] * tw; sb += pc[2] * tw;
    }
    const s = 0.6 / Math.max(1, st.list.length);
    if (on > 0) LM.add(st.mx, st.mz, 4.6, sr * s, sg * s, sb * s, GROUND_Y + 3.5);
  }
  const on = onAt(t, -1, 41, 2);
  setPL(11, -1, GROUND_Y + 5, 36, [1.0, 0.55, 0.25], 400 * on, 22);
});

// ---------------------------------------------------------------- GIANT GLOWING FLOWERS
const FLOWERS = [];
(() => {
  const petalGeo = new RoundedBoxGeometry(0.95, 0.1, 2.3, 1, 0.04).translate(0, 0, 1.2);
  const pc = petalGeo.getAttribute('position'), cc = [];
  for (let i = 0; i < pc.count; i++) { const u = clamp(pc.getZ(i) / 2.4); const v = 0.45 + 0.55 * u; cc.push(v, v, v); }
  petalGeo.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
  for (const F of FLOWER_SPOTS) {
    const y0 = topAt(F.x, F.z);
    const top = y0 + F.h;
    for (let y = y0; y < top; y += 0.5) SB_VOX.add(F.x, y + 0.25, F.z, 0.34, 0.5, 0.34, [0.03, 0.12, 0.035]);
    for (const [ly, ang] of [[y0 + F.h * 0.35, 0.4], [y0 + F.h * 0.55, 2.6]]) {
      _e.set(0.5, ang, 0); _q.setFromEuler(_e);
      SB_VOX.add(F.x + Math.sin(ang) * 0.8, ly, F.z + Math.cos(ang) * 0.8, 0.6, 0.08, 1.6, [0.03, 0.14, 0.04], _q);
    }
    const head = new THREE.Group(); head.position.set(F.x, top, F.z); scene.add(head);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(0, 0, 0) });
    const petals = [];
    for (let k = 0; k < 8; k++) {
      const piv = new THREE.Group(); piv.rotation.y = k / 8 * TAU; head.add(piv);
      const m = new THREE.Mesh(petalGeo, mat); piv.add(m); petals.push(m);
    }
    const core = BULBS.add(F.x, top + 0.15, F.z, 0.5);
    FLOWERS.push({ ...F, y0, top, head, petals, mat, core, ph: rnd(0, TAU), d: towerDist(F.x, F.z) });
  }
})();
UPDATERS.push((t) => {
  let ar = 0, ag = 0, ab = 0;
  for (const F of FLOWERS) {
    const on = onD(t, F.d, F.ph);
    const open = 0.5 + 0.5 * Math.sin(t * 0.8 + F.ph);
    const ang = lerp(1.3, 0.2, open);
    for (const p of F.petals) p.rotation.x = -ang;
    F.head.rotation.y = t * 0.15 + F.ph;
    const b = (0.9 + 0.8 * open) * on;
    hueRGB(F.hue + 0.04 * Math.sin(t * 0.5 + F.ph), 0.7, b, _c);
    F.mat.color.setRGB(_c[0] * 1.4, _c[1] * 1.4, _c[2] * 1.4);
    BULBS.set(F.core, 2.6 * on, 2.0 * on, 0.8 * on);
    if (on > 0) {
      LM.add(F.x, F.z, 7.5, _c[0] * 1.5, _c[1] * 1.5, _c[2] * 1.5, F.top - 1.2);
      SPR_GLOW.add(F.x, F.top + 0.6, F.z, 5.5, _c[0] * 0.22, _c[1] * 0.22, _c[2] * 0.22, 1);
    }
    ar += _c[0]; ag += _c[1]; ab += _c[2];
  }
  const n = FLOWERS.length;
  setPL(12, 30, GROUND_Y + 7, 9, [ar / n + 0.01, ag / n + 0.01, ab / n + 0.01], 900, 22);
});

// ---------------------------------------------------------------- LANTERN WHALE
const WHALE = new DynBatch(GEO_RBOX, matBulb, 160);
const WHALE_PANELS = [];
(() => {
  const HH = [0.95, 1.4, 1.65, 1.75, 1.72, 1.62, 1.45, 1.22, 0.98, 0.74, 0.54, 0.38, 0.28];
  for (let k = 0; k < HH.length; k++) {
    const lx = 6 - k * 1.0, hh = HH[k], hw = HH[k] * 0.92;
    for (let j = 0; j < 8; j++) {
      const al = j / 8 * TAU + TAU / 16;
      const cy = Math.cos(al), sz = Math.sin(al);
      const py = cy * hh, pz = sz * hw;
      const w = 2 * Math.PI * (hh + hw) / 2 / 8 * 0.84;
      let col;
      if (cy > 0.5) col = [0.12, 0.3, 1.25];
      else if (cy < -0.5) col = (k % 2) ? [0.55, 0.85, 1.45] : [0.4, 0.7, 1.3];
      else col = [0.15, 0.75, 1.45];
      if (k === 1 && Math.abs(cy) < 0.5) col = [0.02, 0.04, 0.08];
      WHALE_PANELS.push({ k, lx, py, pz, roll: Math.atan2(sz * hh, cy * hw), sx: 0.84, sy: 0.12, sz: w, col });
    }
  }
  // flukes and fins
  WHALE_PANELS.push({ k: 12, lx: -7.0, py: 0, pz: 1.0, yawL: 0.45, sx: 1.2, sy: 0.12, sz: 2.0, col: [0.2, 0.6, 1.5], fl: 1 });
  WHALE_PANELS.push({ k: 12, lx: -7.0, py: 0, pz: -1.0, yawL: -0.45, sx: 1.2, sy: 0.12, sz: 2.0, col: [0.2, 0.6, 1.5], fl: 1 });
  WHALE_PANELS.push({ k: 3, lx: 3.0, py: -1.2, pz: 1.9, yawL: 0.3, sx: 1.3, sy: 0.12, sz: 1.7, col: [0.25, 0.7, 1.5], fin: 1 });
  WHALE_PANELS.push({ k: 3, lx: 3.0, py: -1.2, pz: -1.9, yawL: -0.3, sx: 1.3, sy: 0.12, sz: 1.7, col: [0.25, 0.7, 1.5], fin: -1 });
})();
const _wm = new THREE.Matrix4(), _wm2 = new THREE.Matrix4(), _wq = new THREE.Quaternion(), _we = new THREE.Euler();
const WHALE_POS = new THREE.Vector3();
UPDATERS.push((t) => {
  const wx = lerp(-16, 10, t / DUR), wy = 17.5 + 0.7 * Math.sin(t * 0.6), wz = 22 + 1.2 * Math.sin(t * 0.35);
  WHALE_POS.set(wx, wy, wz);
  const yaw = 0.12 * Math.sin(t * 0.3) - 0.05;
  const on = onAt(t, wx, wz, 13);
  _we.set(0, yaw, 0.04 * Math.sin(t * 0.6 + 1)); _wq.setFromEuler(_we);
  _wm.compose(WHALE_POS, _wq, _s.set(1.75, 1.75, 1.75));
  WHALE.begin();
  const und = (k) => 0.55 * Math.pow(k / 12, 2) * Math.sin(t * 1.4 - k * 0.38);
  for (const P of WHALE_PANELS) {
    const dy = und(P.k), pitch = Math.atan(und(P.k + 1) - und(P.k)) * 1.2;
    const pulse = 0.85 + 0.3 * Math.pow(0.5 + 0.5 * Math.sin(P.k * 0.6 - t * 2.2), 3);
    const b = on * pulse;
    let lx = P.lx, py = P.py, pz = P.pz;
    if (P.fin) { _we.set(P.fin * (0.35 + 0.25 * Math.sin(t * 1.1)), P.yawL, -0.2); }
    else if (P.fl) { _we.set(0, P.yawL, pitch * 2.5 + 0.3 * Math.sin(t * 1.4 - 12 * 0.38 - 0.6)); }
    else _we.set(P.roll, 0, 0, 'XYZ');
    _wq.setFromEuler(_we);
    _wm2.compose(_v.set(lx, py + dy, pz), _wq, _s.set(P.sx, P.sy, P.sz));
    _m4.multiplyMatrices(_wm, _wm2);
    WHALE.addM(_m4, P.col[0] * b * 1.1, P.col[1] * b * 1.1, P.col[2] * b * 1.1);
  }
  WHALE.end();
  setPL(9, wx, wy - 5, wz, [0.25, 0.55, 1.0], 1500 * on, 34);
  if (on > 0) {
    LM.add(wx, wz, 18, 0.3 * on, 0.7 * on, 1.5 * on, wy - 9);
    SPR_GLOW.add(wx, wy, wz, 26, 0.02, 0.05, 0.13, on);
  }
});

// ---------------------------------------------------------------- LANTERN KOI
const KOI = new DynBatch(GEO_RBOX, matBulb, 14 * 8);
const KOI_PAT = [
  [[2.4, 0.9, 0.2], [2.3, 2.2, 2.0], [2.4, 0.9, 0.2], [2.3, 2.2, 2.0]],
  [[2.5, 0.25, 0.15], [2.4, 2.3, 2.1], [2.4, 2.3, 2.1], [2.5, 0.25, 0.15]],
  [[2.6, 1.8, 0.3], [2.6, 1.8, 0.3], [2.4, 1.2, 0.2], [2.6, 1.8, 0.3]],
  [[2.3, 2.2, 2.1], [2.5, 0.5, 0.1], [2.3, 2.2, 2.1], [2.3, 2.2, 2.1]],
];
const KOIS = Array.from({ length: 14 }, (_, i) => ({ th0: i / 14 * TAU + rnd(-0.2, 0.2), r: 12.5 + rnd(-2.5, 2.5), y: 10.5 + rnd(-1.6, 1.6), sp: 0.21 + rnd(-0.02, 0.02), pat: KOI_PAT[i % 4], ph: rnd(0, TAU) }));
UPDATERS.push((t) => {
  KOI.begin();
  for (const K of KOIS) {
    const th = K.th0 + t * K.sp;
    const r = K.r + 0.8 * Math.sin(t * 0.5 + K.ph);
    const x = TOWER_X + Math.cos(th) * r, z = TOWER_Z + Math.sin(th) * r, y = K.y + 0.5 * Math.sin(t * 0.8 + K.ph);
    const on = onAt(t, x, z, K.ph);
    const tx = -Math.sin(th), tz = Math.cos(th), nx = -tz, nz = tx;
    const yw = yawX(tx, tz);
    const segs = [[0.5, 0.5, 0.44, 0.38], [0.0, 0.62, 0.5, 0.44], [-0.5, 0.48, 0.38, 0.32], [-0.88, 0.32, 0.24, 0.2]];
    for (let p = 0; p < 4; p++) {
      const S = segs[p], wig = 0.16 * Math.sin(t * 5 + K.ph - p * 0.9) * (p / 3);
      const c = K.pat[p];
      KOI.add(x + tx * S[0] + nx * wig, y, z + tz * S[0] + nz * wig, S[1], S[2], S[3], c[0] * on * 0.75, c[1] * on * 0.75, c[2] * on * 0.75, yw + wig * 0.8);
    }
    const tw = 0.5 * Math.sin(t * 5 + K.ph - 3.2);
    const fx = x + tx * -1.22 + nx * tw * 0.4, fz = z + tz * -1.22 + nz * tw * 0.4;
    KOI.add(fx, y, fz, 0.5, 0.48, 0.06, 2.2 * on * 0.7, 1.1 * on * 0.7, 0.4 * on * 0.7, yw + tw);
    KOI.add(x + tx * 0.25 + nx * 0.32, y - 0.2, z + tz * 0.25 + nz * 0.32, 0.35, 0.05, 0.3, 1.6 * on, 1.3 * on, 1.0 * on, yw + 0.5);
    KOI.add(x + tx * 0.25 - nx * 0.32, y - 0.2, z + tz * 0.25 - nz * 0.32, 0.35, 0.05, 0.3, 1.6 * on, 1.3 * on, 1.0 * on, yw - 0.5);
    if (on > 0) LM.add(x, z, 3.8, 0.9 * on, 0.45 * on, 0.15 * on, y - 2);
  }
  KOI.end();
});

// ---------------------------------------------------------------- JELLYFISH LANTERNS (among the trees)
const JELLY_D = new DynBatch(GEO_RBOX, matBulb, 12 * 60);
const JELLY_T = new DynBatch(GEO_BULB0, matBulb, 12 * 60);
const JELLY_VOX = [];
for (let i = -3; i <= 3; i++) for (let j = 0; j <= 3; j++) for (let k = -3; k <= 3; k++) {
  const q = (i * i + k * k) / 9.6 + (j * j) / 7.5;
  if (q > 1) continue;
  const inner = ((i * i + k * k) / 4.6 + (j * j) / 3.3) < 1 && j < 3;
  if (inner) continue;
  JELLY_VOX.push([i * 0.36, j * 0.36, k * 0.36, j]);
}
const JELLIES = [];
(() => {
  const cand = TREES.filter(t => t.style !== 'pine').sort((a, b) => (a.x + a.z * 0.3) - (b.x + b.z * 0.3));
  const used = [];
  for (const tr of cand) {
    if (JELLIES.length >= 11) break;
    if (used.some(u => Math.hypot(u.x - tr.x, u.z - tr.z) < 9)) continue;
    const ang = rnd(0, TAU), rr = tr.rx + 1.9;
    const x = tr.x + Math.cos(ang) * rr, z = tr.z + Math.sin(ang) * rr;
    if (CW_POLY.dist(x, z) < 2) continue;
    used.push(tr);
    JELLIES.push({ x, z, y: tr.cy + rnd(-0.5, 1.8), hue: pick([0.83, 0.9, 0.52, 0.75, 0.95, 0.6]), ph: rnd(0, TAU), d: towerDist(x, z) });
  }
})();
UPDATERS.push((t) => {
  JELLY_D.begin(); JELLY_T.begin();
  for (const J of JELLIES) {
    const on = onD(t, J.d, J.ph);
    const pulse = Math.sin(t * 2.2 + J.ph);
    const y = J.y + 0.5 * Math.sin(t * 0.9 + J.ph) + 0.12 * pulse;
    const sy = 1 + 0.14 * pulse, sxz = 1 - 0.07 * pulse;
    hueRGB(J.hue, 0.6, 1, _c);
    for (const V of JELLY_VOX) {
      const rim = V[3] === 0 ? 1.4 : 1.0;
      const b = on * rim * 1.15;
      JELLY_D.add(J.x + V[0] * sxz, y + V[1] * sy, J.z + V[2] * sxz, 0.34, 0.34, 0.34, _c[0] * b, _c[1] * b, _c[2] * b);
    }
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * TAU, r0 = 0.55;
      for (let q = 0; q < 8; q++) {
        const sw = 0.22 * Math.sin(t * 1.7 + k + q * 0.5 + J.ph) * q / 7;
        const tx = J.x + Math.cos(a) * r0 * (1 - q * 0.05) + sw, tz = J.z + Math.sin(a) * r0 * (1 - q * 0.05) + sw * 0.5;
        const b = on * (0.6 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(q * 0.9 - t * 4 + k), 3));
        JELLY_T.add(tx, y - 0.2 - q * 0.32, tz, 0.07, 0.07, 0.07, (_c[0] * 0.7 + 0.5) * b, (_c[1] * 0.7 + 0.5) * b, (_c[2] * 0.7 + 0.6) * b);
      }
    }
    if (on > 0) {
      LM.add(J.x, J.z, 5, _c[0] * 1.0 * on, _c[1] * 1.0 * on, _c[2] * 1.0 * on, y - 1);
      SPR_GLOW.add(J.x, y + 0.4, J.z, 3.6, _c[0] * 0.25, _c[1] * 0.25, _c[2] * 0.25, on);
    }
  }
  JELLY_D.end(); JELLY_T.end();
});

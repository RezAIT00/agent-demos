// ================================================================ WORLD (coarse 1-unit voxels)
const GY = 1;                       // world height of the ground surface
const WG = new Grid(1, 0, 0, 0, -128, -64, -88, 256, 108, 194);
const idx2 = (x, z) => (x + 128) + (z + 88) * 256;
const MASK = { road: new Uint8Array(256 * 194), curb: new Uint8Array(256 * 194), bld: new Uint8Array(256 * 194), yard: new Float32Array(256 * 194), track: new Uint8Array(256 * 194), prop: new Uint8Array(256 * 194), park: new Uint8Array(256 * 194) };

const ISL = { rx: 119, rz: 90, cz: 8, p: 4 };
function islandS(x, z) {
  const ax = Math.abs(x / ISL.rx), az = Math.abs((z - ISL.cz) / ISL.rz);
  let s = Math.pow(Math.pow(ax, ISL.p) + Math.pow(az, ISL.p), 1 / ISL.p);
  const ang = Math.atan2(z - ISL.cz, x);
  s += (fbm2(Math.cos(ang) * 2.4 + 20, Math.sin(ang) * 2.4 + 20, 7, 3) - 0.5) * 0.12;
  s += (vn2(x * 0.16, z * 0.16, 4) - 0.5) * 0.035;
  return s;
}
function colDepth(x, z) {
  const s = islandS(x, z);
  if (s >= 1) return 0;
  const t = 1 - s;
  let d = 11 + 33 * Math.pow(t, 0.62);
  d += (fbm2(x * 0.06, z * 0.06, 3, 4) - 0.5) * 16;
  d += (vn2(x * 0.3, z * 0.3, 12) - 0.5) * 3.5;
  for (const st of STALAC) { const dd = Math.hypot(x - st.x, z - st.z); if (dd < st.r) d += st.l * Math.pow(1 - dd / st.r, 1.3); }
  return clamp(Math.floor(d), 3, 62);
}
const STALAC = [];
{
  const r0 = mulberry32(77);
  for (let i = 0; i < 16; i++) {
    const a = r0() * TAU, rad = 8 + r0() * 70;
    STALAC.push({ x: Math.cos(a) * rad * 1.3, z: ISL.cz + Math.sin(a) * rad * 0.9, r: 7 + r0() * 9, l: 8 + r0() * 16 });
  }
}

// ---------------------------------------------------------------- river
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az; const l2 = dx * dx + dz * dz;
  let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0; t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
const RIV = { cx: 24, zA: 44, zB: 74 };
function riverDist(x, z) {
  const wz = z - 2.2 * Math.sin(x * 0.05 + 0.7);
  const wx = x - 1.4 * Math.sin(z * 0.08 + 2.0);
  return Math.min(segDist(wx, wz, -150, RIV.zA, RIV.cx, RIV.zA), segDist(wx, wz, RIV.cx, RIV.zA, RIV.cx, RIV.zB), segDist(wx, wz, RIV.cx, RIV.zB, 150, RIV.zB));
}
const riverHW = (x, z) => 8.3 + (vn2(x * 0.07, z * 0.07, 9) - 0.5) * 1.6;
function riverCenterZ(x) { // centre-line z of band B (for boat)
  return RIV.zB + 2.2 * Math.sin(x * 0.05 + 0.7);
}

// ---------------------------------------------------------------- palettes
const GRASS = [0x6f9448, 0x648a41, 0x7a9c4e, 0x5d8239, 0x70964a];
const DIRT = [0xa9835a, 0x9c7a52, 0xb08c63, 0x937049, 0xa27d55];
const SOIL = [0x7b5b3b, 0x6f5236, 0x84633f];
const STRATA = [0xb9a07a, 0x5c4f47, 0x9c8466, 0x453e3b, 0xc4ab82, 0x6d5c4e, 0xa38c6c, 0x504640];
const COBBLE = [0x8d8a83, 0x96928a, 0x85827b, 0x9d988e];
const QUAY = [0xb6ae9c, 0xa9a190, 0xbdb5a3, 0x9f9786];
function rockColor(x, y, z, k, depth) {
  const w = k * 0.24 + (fbm2(x * 0.03 + 3, z * 0.03 + 9, 5, 2) - 0.5) * 1.1 + (vn3(x * 0.08, y * 0.5, z * 0.08, 2) - 0.5) * 0.35;
  const bi = Math.floor(w);
  let c = STRATA[((bi % 8) + 8) % 8];
  c = mixHex(c, 0x4c4a55, clamp((k / Math.max(depth, 8)) * 0.55, 0, 0.55));
  const edgeFrac = ihash(bi, 0, 0, 3);
  c = mulHex(c, 0.9 + edgeFrac * 0.16);
  return jitHex(c, 0.07, x, y, z, 3);
}

// ---------------------------------------------------------------- roads
function paintRoad(pts, hw, flag = 'road') {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const x0 = Math.floor(Math.min(ax, bx) - hw - 1), x1 = Math.ceil(Math.max(ax, bx) + hw + 1);
    const z0 = Math.floor(Math.min(az, bz) - hw - 1), z1 = Math.ceil(Math.max(az, bz) + hw + 1);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      if (x < -128 || x > 127 || z < -88 || z > 105) continue;
      const d = segDist(x + 0.5, z + 0.5, ax, az, bx, bz);
      if (d <= hw) {
        const ii = idx2(x, z);
        if (flag === 'road') { MASK.road[ii] = 1; if (d > hw - 1.1) MASK.curb[ii] = 1; }
        else MASK.track[ii] = 1;
      }
    }
  }
}
const ROADS = [
  [[[-96, -53], [96, -53]], 5],
  [[[-84.5, -53], [-84.5, 33]], 5],
  [[[84.5, -53], [84.5, 60]], 5],
  [[[-84, 30], [12, 30]], 3],
  [[[-92, 58.5], [14, 58.5]], 4.5],
  [[[34, 58.5], [91, 58.5]], 4.5],
  [[[60, -50], [60, 58]], 2.5],
  [[[-74, 90], [80, 90]], 4.2],
  [[[-60, 58], [-60, 90]], 2.5],
  [[[10, 60], [10, 90]], 2.5],
];
for (const [p, hw] of ROADS) paintRoad(p, hw);
// cart track ring around the tower
const TOWER = { x: 0, z: -8 };
const CART_RING = [[-46, -40], [0, -44], [46, -40], [50, -8], [46, 19], [0, 22], [-46, 19], [-50, -8]];
paintRoad([...CART_RING, CART_RING[0]], 2.1, 'track');

function inYard(x, z) {
  const edge = 4 + (vn2(x * 0.1, z * 0.1, 21) - 0.5) * 5;
  const dx = Math.max(-84 - x, x - 88), dz = Math.max(-50 - z, z - 34);
  return Math.max(dx, dz) < edge * 0.0 ? 1 : 0;
}

// ---------------------------------------------------------------- terrain fill
function buildTerrain() {
  for (let z = -88; z < 106; z++) for (let x = -128; x < 128; x++) {
    const xc = x + 0.5, zc = z + 0.5;
    const s = islandS(xc, zc);
    if (s >= 1) continue;
    const depth = colDepth(xc, zc);
    const rd = riverDist(xc, zc), hw = riverHW(xc, zc);
    let kind = 'land';
    if (rd < hw) kind = 'river'; else if (rd < hw + 2.4) kind = 'quay';
    const ii = idx2(x, z);
    const topY = kind === 'river' ? -4 : 0;
    // top colour
    let top;
    if (kind === 'quay') top = QUAY[(x * 7 + z * 13 + (x >> 2)) & 3];
    else if (kind === 'river') top = 0x7e7566;
    else if (MASK.road[ii]) {
      top = MASK.curb[ii] ? 0xb2ab9b : COBBLE[((x >> 0) + (z >> 0) * 3 + ((x ^ z) & 1)) & 3];
    } else if (MASK.track[ii]) top = DIRT[3];
    else {
      const yardDx = Math.max(-72 - xc, xc - 72), yardDz = Math.max(-46 - zc, zc - 26.5);
      const m = Math.max(yardDx, yardDz) + (vn2(xc * 0.12, zc * 0.12, 21) - 0.5) * 5;
      if (m < 0) { MASK.yard[ii] = 1; top = DIRT[Math.floor(vn2(xc * 0.5, zc * 0.5, 5) * 4.99)]; if (vn2(xc * 0.08, zc * 0.08, 6) > 0.62) top = mixHex(top, 0x7a5c3d, 0.4); }
      else { top = GRASS[Math.floor(vn2(xc * 0.7, zc * 0.7, 8) * 4.99)]; if (s > 0.9) top = mulHex(top, 0.92); }
    }
    for (let k = 0; k <= depth; k++) {
      const y = topY - k;
      let c;
      if (k === 0) c = top;
      else if (kind === 'quay' && y >= -4) c = QUAY[(x * 5 + z * 3 + y) & 3];
      else if (y > topY - 3 && kind !== 'quay') {
                c = jitHex(SOIL[Math.abs(x * 3 + z * 5 + y) % 3], 0.08, x, y, z, 4);
        if (s > 0.88 && ihash(x, y, z, 5) > 0.25 * (y === topY - 1 ? 1 : 2)) c = jitHex(GRASS[(x + z) & 3], 0.1, x, y, z, 6);
      } else {
        c = rockColor(xc, y, zc, -y, depth);
        if (s > 0.86 && y > -6 && ihash(x, y, z, 7) > 0.78 - (s - 0.86) * 3) c = jitHex(GRASS[(x + y) & 3], 0.12, x, y, z, 8); // ivy / moss
      }
      WG.set(x, y, z, c);
    }
    // quay coping
    if (kind === 'quay') WG.set(x, 0, z, rd < hw + 1.2 ? 0xd2cab8 : top);
  }
}
buildTerrain();

// river stairs & mooring posts handled later (props)

// ---------------------------------------------------------------- bridge (arches face +/-z)
const BR = { x0: 9, x1: 39, z0: 54, z1: 63, arches: [[10, 18], [20, 28], [30, 38]], rise: 2.9 };
function bridgeTop(x) { const u = Math.min(x - BR.x0, BR.x1 - x); return clamp(1 + Math.floor(u / 1.4), 1, 4); }
function buildBridge() {
  const openSet = new Set();
  for (let x = BR.x0; x <= BR.x1; x++) {
    const yTop = bridgeTop(x);
    for (let z = BR.z0; z <= BR.z1; z++) {
      const xc = x + 0.5;
      for (let y = -4; y <= yTop; y++) {
        const yc = y + 0.5;
        let open = false;
        for (const [a, b] of BR.arches) {
          const cx = (a + b) / 2, hw = (b - a) / 2;
          if (xc > a && xc < b) {
            const h = BR.rise * Math.sqrt(Math.max(0, 1 - ((xc - cx) / hw) ** 2));
            if (yc > -2 && yc <= h && y < yTop - 1) open = true;
          }
        }
        if (open) { if (y > -4) WG.clear(x, y, z); openSet.add(x + ',' + y); continue; }
        let inOpening = false;
        for (const [a, b] of BR.arches) if (xc > a && xc < b) inOpening = true;
        if (inOpening && y <= -2) continue;                 // water / bed stays
        if (y <= 0 && WG.has(x, y, z) && y < -1) continue; // keep existing ground/quay below
        let c;
        if (y === yTop) c = (z === BR.z0 || z === BR.z1) ? 0xd6cdb9 : COBBLE[(x + z) & 3];
        else c = jitHex(((x + y) & 1) ? 0xbfb5a0 : 0xb3a994, 0.06, x, y, z, 31);
        WG.set(x, y, z, c);
      }
      // parapet
      if (z === BR.z0 || z === BR.z1) {
        WG.set(x, yTop + 1, z, (x % 5 === 0) ? 0xe6dec9 : 0xcfc6b0);
        if (x % 5 === 0) WG.set(x, yTop + 2, z, 0xe9e1cd);
      }
    }
  }
  // lighter voussoir ring around each opening
  for (let x = BR.x0; x <= BR.x1; x++) for (let y = -2; y <= 4; y++) {
    if (openSet.has(x + ',' + y)) continue;
    let near = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (openSet.has((x + dx) + ',' + (y + dy))) near = true;
    if (!near) continue;
    for (const z of [BR.z0, BR.z1]) if (WG.has(x, y, z)) WG.set(x, y, z, jitHex(0xe6dec8, 0.04, x, y, z, 33));
  }
  // keystones
  for (const [a, b] of BR.arches) {
    const cx = Math.floor((a + b) / 2);
    for (const zz of [BR.z0, BR.z1]) { WG.set(cx, 3, zz, 0xcfc4a8); WG.set(cx - 1, 3, zz, 0xcfc4a8); }
  }
}
buildBridge();
function bridgeDeckY(x) { return bridgeTop(Math.floor(x)) + 1 + 0.02; } // world y of walking surface (top of deck cell)

// ---------------------------------------------------------------- Haussmann buildings
const WALLS = [0xece0c3, 0xe9d9a8, 0xded5c0, 0xe6d0b6, 0xf0e6cc, 0xe2d7b4];
const ZINC = [0x7f8a98, 0x6c7886, 0x8892a0, 0x74808e];
function mapU(facing, x0, z0, w, d) {
  switch (facing) {
    case '+z': return (u, v) => [x0 + u, z0 + d - 1 - v];
    case '-z': return (u, v) => [x0 + w - 1 - u, z0 + v];
    case '+x': return (u, v) => [x0 + d - 1 - v, z0 + u];
    default: return (u, v) => [x0 + v, z0 + w - 1 - u]; // '-x'
  }
}
const OUT = { '+z': [0, 1], '-z': [0, -1], '+x': [1, 0], '-x': [-1, 0] };
const BUILDINGS = [];
const BUILDINGS_CH = [];
function haussmann(x0, z0, w, d, F, facing, o = {}) {
  const wall = o.wall || pick(WALLS), zinc = o.zinc || pick(ZINC);
  const base = mixHex(wall, 0xb9ab8c, 0.55);
  const m = mapU(facing, x0, z0, w, d);
  const yW = 4 + 3 * (F - 1);
  const hip = o.hip || 0;
  const wnd = (s, y) => {
    // window column pattern on a face of length len, returns 0 wall, 1 window, 2 shutter
    return 0;
  };
  for (let v = 0; v < d; v++) for (let u = 0; u < w; u++) {
    const [X, Z] = m(u, v);
    MASK.bld[idx2(X, Z)] = 1;
    const faceFront = v === 0, faceBack = v === d - 1, sideL = u === 0, sideR = u === w - 1;
    const onFace = faceFront || faceBack;
    for (let y = 1; y <= yW; y++) {
      let c = wall;
      const fl = y <= 4 ? 0 : 1 + Math.floor((y - 5) / 3);
      const ry = y <= 4 ? y : (y - 5) % 3;     // 0,1 = window rows, 2 = spandrel
      const exposed = onFace || sideL || sideR;
      if (exposed) {
        const s = (faceFront || faceBack) ? u : v;
        if (y <= 4) {
          c = base;
          if (onFace && (u % 6 === 2 || u % 6 === 3) && y <= 3 && u > 0 && u < w - 1) c = (faceFront && (u % 6 === 2 || u % 6 === 3)) ? (y === 3 && (u % 6 === 2 || u % 6 === 3) ? 0x4a3a2e : 0x2f3640) : base; // shopfront / arches
          if (onFace && (u % 6 === 2 || u % 6 === 3) && y === 4) c = mulHex(base, 1.08);
          if (y === 4) c = mulHex(c, 1.05);
        } else {
          if (s % 3 === 1 && s > 0 && s < ((faceFront || faceBack) ? w - 1 : d - 1) && ry < 2) {
            c = ((ihash(X, y, Z, 41) > 0.82) ? 0xd9b46a : 0x3b4859);
            if (ry === 1 && fl === F - 1 && ihash(X, 0, Z, 43) > 0.5) c = 0x4d5b6e;
          } else if ((s % 3 === 0 || s % 3 === 2) && ry < 2 && o.shutters && s > 0 && s < ((faceFront || faceBack) ? w - 1 : d - 1)) c = o.shutters;
          else if (ry === 2) c = mulHex(wall, 1.04);
          else c = wall;
          if (y === 5) c = mulHex(c, 1.06);
        }
        if (y === yW) c = 0xf1e9d5;
      }
      WG.set(X, y, Z, jitHex(c, 0.03, X, y, Z, 51));
    }
    // balcony rails (outside facade) on floor 2 and top floor
    if (faceFront && u > 0 && u < w - 1) {
      const [bx, bz] = (() => { const o2 = OUT[facing]; return [X + o2[0], Z + o2[1]]; })();
      for (const fl of [2, F - 1]) {
        if (fl > F - 1 || fl < 1) continue;
        const y = 5 + 3 * (fl - 1);
        if (!WG.has(bx, y, bz)) WG.set(bx, y, bz, 0x2c2f36);
      }
      // cornice
      if (!WG.has(bx, yW, bz)) WG.set(bx, yW, bz, 0xe6dcc4);
      if (!WG.has(bx, 4, bz)) WG.set(bx, 4, bz, 0xcfc3a8);
    }
  }
  // mansard roof
  const insets = [1, 1, 2, 3];
  for (let k = 0; k < 4; k++) {
    const y = yW + 1 + k, ins = insets[k];
    for (let v = ins; v < d - ins; v++) for (let u = hip ? ins : 0; u < (hip ? w - ins : w); u++) {
      const [X, Z] = m(u, v);
      let c = zinc;
      if (k === 3) c = mulHex(zinc, 1.12);
      if (((u + v) & 7) === 0) c = mulHex(c, 0.93);
      if (k === 0 && v === ins) c = mulHex(zinc, 0.86);
      WG.set(X, y, Z, jitHex(c, 0.035, X, y, Z, 52));
    }
  }
  // dormers on the facade side + back side
  for (let u = 3; u < w - 2; u += 5) {
    for (const side of [0, 1]) {
      const v = side ? d - 1 : 0;
      for (const du of [-1, 0, 1]) {
        const [X, Z] = m(u + du, v);
        WG.set(X, yW + 1, Z, du === 0 ? 0x3b4859 : 0xece0c3);
        WG.set(X, yW + 2, Z, du === 0 ? 0xece0c3 : (du === -1 || du === 1 ? 0xe2d6bb : 0xece0c3));
      }
      const [X2, Z2] = m(u, v); WG.set(X2, yW + 3, Z2, 0x6a7482);
      // dormer window is in the front face of the roof (row v=side? facade) - add dark glass
      const [X3, Z3] = m(u, side ? d - 1 : 0); WG.set(X3, yW + 1, Z3, 0x3b4859);
    }
  }
  // chimneys
  const nch = Math.max(2, Math.floor(w / 9));
  for (let i = 0; i < nch; i++) {
    const u = Math.floor(((i + 0.5) / nch) * w) + ri(-1, 1);
    const vv = Math.floor(d / 2) + ri(-1, 1);
    const [X, Z] = m(clamp(u, 1, w - 2), vv);
    for (let y = yW + 5; y <= yW + 7; y++) WG.set(X, y, Z, jitHex(0xa5593d, 0.08, X, y, Z, 53));
    WG.set(X, yW + 8, Z, 0x4a3b36); BUILDINGS_CH.push([X + 0.5, yW + 9.2, Z + 0.5]);
    WG.set(X + 1, yW + 5, Z, 0xa5593d); WG.set(X + 1, yW + 6, Z, 0x964c34);
  }
  BUILDINGS.push({ x0, z0, w, d, F, facing, yTop: yW + 5 });
}

function footprintOK(x0, z0, w, d, lim = 0.9) {
  for (const [x, z] of [[x0, z0], [x0 + w, z0], [x0, z0 + d], [x0 + w, z0 + d], [x0 + w / 2, z0], [x0 + w / 2, z0 + d], [x0, z0 + d / 2], [x0 + w, z0 + d / 2]]) {
    if (islandS(x, z) > lim) return false;
    if (riverDist(x, z) < riverHW(x, z) + 3) return false;
  }
  return true;
}
function row(axis, fixed, from, to, depth, facing, floorsFn, opt) {
  // axis 'x': buildings along x at z=fixed ; axis 'z': along z at x=fixed
  let p = from;
  while (p < to - 12) {
    const w = ri(17, 27);
    const e = Math.min(p + w, to);
    const ww = e - p; if (ww < 12) break;
    const F = floorsFn();
    const x0 = axis === 'x' ? p : fixed, z0 = axis === 'x' ? fixed : p;
    const bw = axis === 'x' ? ww : depth, bd = axis === 'x' ? depth : ww;
    const lenAlong = ww, dep = depth;
    if (footprintOK(x0, z0, bw, bd, opt.lim || 0.88)) haussmann(x0, z0, lenAlong, dep, F, facing, opt.o ? opt.o() : {});
    p = e;
  }
}
const floorsRand = () => pick([5, 5, 6, 5, 4, 6, 5]);
function buildCity() {
  _rng = mulberry32(4242);
  row('x', -72, -108, 108, 14, '+z', floorsRand, { lim: 0.93, o: () => ({ shutters: _rng() > 0.55 ? 0x6e8a86 : 0 }) });
  row('z', -104, -56, 26, 14, '+x', floorsRand, { lim: 0.93, o: () => ({ shutters: _rng() > 0.55 ? 0x7a8a6e : 0 }) });
  row('z', 90, -56, 58, 14, '-x', floorsRand, { lim: 0.93, o: () => ({ shutters: _rng() > 0.55 ? 0x6e7e8a : 0 }) });
  // low riverside buildings far left, facing the river
  row('x', 64, -108, -50, 11, '-z', () => 3, { lim: 0.93, o: () => ({ shutters: 0x7a8a6e }) });
}
buildCity();

// ---------------------------------------------------------------- trees, lamps, props
const TREEGREENS = [0x4f7a3a, 0x5e8a41, 0x3f6a33, 0x6b9a4a, 0x587f3a];
const treeSpots = [];
function tree(x, z, h = 0) {
  if (MASK.prop[idx2(x, z)] || MASK.bld[idx2(x, z)]) return false;
  if (WG.get(x, 0, z) === 0) return false;
  const rd = riverDist(x + .5, z + .5); if (rd < riverHW(x, z) + 3) return false;
  if (x >= BR.x0 - 2 && x <= BR.x1 + 2 && z >= BR.z0 - 2 && z <= BR.z1 + 2) return false;
  h = h || ri(3, 4);
  const sc = rr(0.9, 1.25);
  for (let y = 1; y <= h; y++) WG.set(x, y, z, jitHex(0x6b4a2e, 0.1, x, y, z, 61));
  const R = 2.1 * sc, cy = h + 1.4;
  const gc = pick(TREEGREENS);
  for (let dz = -3; dz <= 3; dz++) for (let dy = -2; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const q = (dx * dx) / (R * R) + ((dy - 0.5) * (dy - 0.5)) / (R * R * 0.85) + (dz * dz) / (R * R);
    if (q < 1 && ihash(x + dx, cy + dy, z + dz, 62) > 0.12) {
      const yy = Math.round(cy + dy);
      if (!WG.has(x + dx, yy, z + dz)) WG.set(x + dx, yy, z + dz, mulHex(gc, 0.86 + 0.07 * dy + (ihash(x + dx, yy, z + dz, 63) - 0.5) * 0.18));
    }
  }
  MASK.prop[idx2(x, z)] = 1; treeSpots.push([x, z, h]);
  return true;
}
function treeLine(ax, az, bx, bz, step, jit = 0.8) {
  const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / step);
  for (let i = 0; i <= n; i++) {
    const t = i / n; const x = Math.round(lerp(ax, bx, t) + rr(-jit, jit)), z = Math.round(lerp(az, bz, t) + rr(-jit, jit));
    tree(x, z);
  }
}
function lamp(x, z, h = 5) {
  if (MASK.prop[idx2(x, z)] || MASK.bld[idx2(x, z)] || WG.get(x, 0, z) === 0) return;
  for (let y = 1; y <= h; y++) WG.set(x, y, z, 0x2a2d33);
  WG.set(x, h + 1, z, 0xf2e2a8); WG.set(x, h + 2, z, 0x2a2d33);
  MASK.prop[idx2(x, z)] = 1;
}
function crate(x, y, z, c = 0xa17a4a) { WG.set(x, y, z, jitHex(c, 0.1, x, y, z, 70)); }

function buildProps() {
  _rng = mulberry32(999);
  // boulevard trees
  treeLine(-96, -57.2, 96, -57.2, 7); treeLine(-96, -48.8, 96, -48.8, 7);
  treeLine(-89.3, -47, -89.3, 30, 7); treeLine(-79.8, -47, -79.8, 22, 7);
  treeLine(79.8, -47, 79.8, 56, 7); treeLine(89.3, -47, 89.3, 56, 7);
  treeLine(-84, 32.2, 8, 32.2, 6.5);                 // north quay promenade
  treeLine(-74, 86.5, 80, 86.5, 6.5); treeLine(-74, 93.5, 80, 93.5, 7);
  // bridge approach avenues
  treeLine(-80, 54.2, 5, 54.2, 7); treeLine(-80, 63.2, 5, 63.2, 7);
  treeLine(42, 54.2, 86, 54.2, 7); treeLine(42, 63, 86, 63, 7);
  // park in SW block: random trees
  for (let i = 0; i < 12; i++) { const x = ri(-100, 4), z = ri(66, 82); if (WG.get(x, 0, z)) tree(x, z); }
  // rim trees (back + sides)
  for (let i = 0; i < 70; i++) {
    const a = rnd() * TAU; const r = rr(0.86, 0.95);
    const x = Math.round(Math.cos(a) * ISL.rx * r), z = Math.round(ISL.cz + Math.sin(a) * ISL.rz * r);
    if (islandS(x, z) < 0.96 && !MASK.road[idx2(x, z)] && !MASK.yard[idx2(x, z)]) tree(x, z, ri(3, 5));
  }
  // east yard / lawn trees
  for (let i = 0; i < 25; i++) { const x = ri(64, 80), z = ri(-44, 50); if (!MASK.yard[idx2(x, z)] && !MASK.road[idx2(x, z)]) tree(x, z); }
  // lamps
  for (let x = -88; x <= 8; x += 12) lamp(x, 31);
  for (let x = -96; x <= 96; x += 16) { lamp(x, -53); }
  for (let z = -44; z <= 28; z += 14) { lamp(-84, z); }
  for (let z = -44; z <= 54; z += 14) { lamp(84, z); }
  for (let x = -70; x <= 78; x += 14) lamp(x, 90);
}

// girder stacks, sheds, engine, lumber
function girderStack(cx, cz, len, alongX, layers = 5) {
  for (let l = 0; l < layers; l++) {
    for (let r = -2; r <= 2; r++) {
      if ((r & 1) && l % 2) continue;
      for (let i = 0; i < len; i++) {
        const x = alongX ? cx - (len >> 1) + i : cx + r, z = alongX ? cz + r : cz - (len >> 1) + i;
        const c = (l % 2) ? 0x8a3b24 : 0xb04a26;
        WG.set(x, 1 + l * 2, z, jitHex(c, 0.1, x, l, z, 72));
        if (l > 0 || true) WG.set(x, 2 + l * 2, z, ((i % 5 === 1) || (i % 5 === 4)) ? 0x9a7a52 : 0x5e3324);
      }
    }
    // sleepers
    for (const i of [1, len - 2]) for (let r = -3; r <= 3; r++) {
      const x = alongX ? cx - (len >> 1) + i : cx + r, z = alongX ? cz + r : cz - (len >> 1) + i;
      WG.set(x, 2 + l * 2, z, 0xa07d52);
    }
  }
  for (let r = -3; r <= 3; r++) for (let i = 0; i < len; i++) { const x = alongX ? cx - (len >> 1) + i : cx + r, z = alongX ? cz + r : cz - (len >> 1) + i; MASK.prop[idx2(x, z)] = 1; }
}
function lumber(cx, cz, w, d, h) {
  for (let y = 1; y <= h; y++) for (let z = cz; z < cz + d; z++) for (let x = cx; x < cx + w; x++)
    WG.set(x, y, x === cx || x === cx + w - 1 ? z : z, jitHex(y % 2 ? 0xc3a070 : 0xb48e5e, 0.07, x, y, z, 73));
  for (let z = cz; z < cz + d; z++) for (let x = cx; x < cx + w; x++) MASK.prop[idx2(x, z)] = 1;
}
function shed(x0, z0, w, d, o = {}) {
  const wood = o.wood || 0xa5784b, roof = o.roof || 0x80868f;
  for (let z = z0; z < z0 + d; z++) for (let x = x0; x < x0 + w; x++) {
    MASK.prop[idx2(x, z)] = 1; MASK.bld[idx2(x, z)] = 1;
    const edge = (x === x0 || x === x0 + w - 1 || z === z0 || z === z0 + d - 1);
    if (!edge) continue;
    for (let y = 1; y <= 4; y++) {
      let c = ((x + z) & 1) ? wood : mulHex(wood, 0.88);
      if (y === 1) c = mulHex(c, 0.85);
      WG.set(x, y, z, jitHex(c, 0.05, x, y, z, 75));
    }
  }
  // door + windows
  const dx = x0 + (w >> 1);
  WG.set(dx, 1, z0 + d - 1, 0x3b2a1c); WG.set(dx, 2, z0 + d - 1, 0x3b2a1c); WG.set(dx, 3, z0 + d - 1, 0x3b2a1c);
  for (const wx of [x0 + 2, x0 + w - 3]) { WG.set(wx, 3, z0 + d - 1, 0xb9cfd8); WG.set(wx, 3, z0, 0xb9cfd8); }
  // gable roof with ridge along x
  const half = Math.ceil(d / 2);
  for (let k = 0; k < half; k++) for (let x = x0 - 1; x <= x0 + w; x++) for (const z of [z0 + k - 0, z0 + d - 1 - k]) {
    if (z < z0 - 0 || z > z0 + d - 1) continue;
    const y = 5 + k; const c = ((x & 1) ? roof : mulHex(roof, 0.9));
    WG.set(x, y, z, jitHex(c, 0.04, x, y, z, 76));
  }
  for (let k = 0; k < half; k++) for (let z = z0 + k; z <= z0 + d - 1 - k; z++) { WG.set(x0, 5 + k, z, mulHex(wood, 0.92)); WG.set(x0 + w - 1, 5 + k, z, mulHex(wood, 0.92)); }
  if (o.chimney) { const cx = x0 + w - 3, cz = z0 + (d >> 1); for (let y = 5 + half - 1; y <= 5 + half + 3; y++) WG.set(cx, y, cz, 0x403633); o.chimneyPos = [cx + .5, 5 + half + 4, cz + .5]; }
}
const SPOTS = { chimneys: [] };
function buildYardProps() {
  _rng = mulberry32(31337);
  const stacks = [[-39, -26, 11, true], [-40, 4, 11, true], [40, -28, 11, true], [44, 4, 10, true], [-16, -40, 10, false], [18, -39, 11, false], [-24, 21, 10, true], [26, 21, 10, true]];
  for (const [x, z, l, ax] of stacks) girderStack(x, z, l, ax);
  girderStack(0, 10, 7, true, 2); girderStack(0, -26, 7, true, 2); girderStack(0, -8, 6, true, 2);
  lumber(-66, -20, 8, 4, 3); lumber(-67, -14, 8, 4, 4); lumber(62, -6, 8, 4, 3); lumber(60, 18, 7, 4, 4); lumber(-60, 18, 6, 4, 3);
  const s1 = { chimney: true }; shed(-64, -42, 12, 8, s1); SPOTS.chimneys.push(s1.chimneyPos);
  shed(50, -44, 11, 7, { roof: 0x74604a }); shed(-60, 4, 9, 6); shed(56, 10, 9, 6, { wood: 0xb08a5c });
  shed(-30, 14, 8, 5, { roof: 0x74604a });
  // rope fence along south of tower area
  for (let x = -42; x <= 42; x += 6) { for (let y = 1; y <= 2; y++) WG.set(x, y, 26, 0x5a4330); MASK.prop[idx2(x, 26)] = 1; }
  for (let x = -42; x <= 42; x++) if (((x % 6) + 6) % 6 !== 0) WG.set(x, 2, 26, 0xc9b88e);
  // steam engine (locomobile) near east leg
  const ex = 33, ez = -34;
  for (let y = 2; y <= 5; y++) for (let z = ez - 3; z <= ez + 3; z++) for (let x = ex; x <= ex + 9; x++) {
    const dz = z - ez, dy = y - 3.6; if (dz * dz + dy * dy <= 5.2) WG.set(x, y, z, ((x - ex) % 4 === 3) ? 0xb79a45 : jitHex(0x35453a, 0.05, x, y, z, 80));
  }
  for (let y = 1; y <= 5; y++) for (let z = ez - 2; z <= ez + 2; z++) for (let x = ex - 3; x < ex; x++) WG.set(x, y, z, jitHex(y > 1 ? 0x4a3a2e : 0x2d2d30, 0.06, x, y, z, 81));
  for (let y = 6; y <= 7; y++) for (let x = ex - 3; x < ex; x++) for (let z = ez - 2; z <= ez + 2; z++) WG.set(x, y, z, 0x5a4a3a);
  for (let y = 6; y <= 12; y++) for (const [cx2, cz2] of [[ex + 8, ez], [ex + 9, ez], [ex + 8, ez + 1], [ex + 9, ez + 1]]) WG.set(cx2, y, cz2 - 0, y === 12 ? 0xb79a45 : 0x25262b);
  SPOTS.engineChimney = [ex + 9, 13.2, ez + 1];
  for (const wz of [ez - 4, ez + 4]) {
    for (let a = 0; a < 40; a++) { const t = a / 40 * TAU; for (const [r, wx] of [[2.3, ex + 1], [1.5, ex + 8]]) { const yy = Math.round(2.4 + Math.sin(t) * r), xx = Math.round(wx + Math.cos(t) * r); WG.set(xx, yy, wz, 0x6e2b24); } }
  }
  SPOTS.flywheel = [ex + 4.5, 6.8, ez + 4.8, 2.4];
  for (let z = ez - 5; z <= ez + 5; z++) for (let x = ex - 4; x <= ex + 10; x++) MASK.prop[idx2(x, z)] = 1;
  // barrels & crates scatter in yard
  for (let i = 0; i < 70; i++) {
    const x = ri(-68, 68), z = ri(-44, 24); if (!MASK.yard[idx2(x, z)] || MASK.prop[idx2(x, z)] || Math.abs(x) < 29 && Math.abs(z + 8) < 29) continue;
    crate(x, 1, z, pick([0xa17a4a, 0x8a6a40, 0x6e4e30])); if (rnd() > 0.6) crate(x, 2, z); MASK.prop[idx2(x, z)] = 1;
  }
  // dirt mounds
  for (const [mx, mz] of [[-48, -26], [50, 10], [-52, 14], [30, -46]]) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const h = Math.round(2.6 - Math.hypot(dx, dz) * 0.8); for (let y = 1; y <= h; y++) WG.set(mx + dx, y, mz + dz, jitHex(0x9a7448, 0.1, mx + dx, y, mz + dz, 82)); }
  // foundations: masonry piers under tower legs (coarse)
  // tower stone pad
  for (let z = -42; z <= 26; z++) for (let x = -34; x <= 34; x++) {
    const ii = idx2(x, z);
    if (Math.abs(x) < 33 && Math.abs(z - TOWER.z) < 35 && WG.get(x, 0, z)) WG.set(x, 0, z, jitHex(mixHex(0x8a6a45, 0x6d5338, vn2(x * 0.2, z * 0.2, 90)), 0.06, x, 0, z, 91));
  }
  // quay stairs + bollards
  for (let i = 0; i < 3; i++) for (const sx of [-60, -30, 56, 84]) { /* placeholder */ }
}
function buildPark() {
  _rng = mulberry32(2468);
  // fountain
  const fx = -24, fz = 75;
  for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
    const d = Math.hypot(dx, dz);
    if (d < 5.4) { MASK.prop[idx2(fx + dx, fz + dz)] = 1; WG.set(fx + dx, 0, fz + dz, d < 4.2 ? jitHex(0x5fa8c8, 0.06, dx, 0, dz, 140) : 0xcfc6b0); }
    if (d >= 4.2 && d < 5.4) { WG.set(fx + dx, 1, fz + dz, 0xd8cfba); if (d > 4.7) WG.set(fx + dx, 2, fz + dz, 0xe2dac6); }
  }
  for (let y = 1; y <= 5; y++) WG.set(fx, y, fz, 0xd8cfba);
  WG.set(fx, 6, fz, 0xece4d0);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { WG.set(fx + dx, 1, fz + dz, 0xd8cfba); WG.set(fx + dx, 2, fz + dz, 0xd8cfba); }
  SPOTS.fountain = [fx + 0.5, 7.2, fz + 0.5];
  // flowerbeds
  const FL = [0xd04a5a, 0xe8c24a, 0xe88ab0, 0xf2f0e8, 0x8a6ad0, 0xe8803a];
  for (const [bx, bz, w, d] of [[-42, 69, 9, 3], [-10, 69, 9, 3], [-42, 82, 9, 3], [-10, 82, 9, 3], [-24, 66, 7, 2], [-24, 84, 7, 2], [-3, 75, 3, 8], [-47, 75, 3, 8]]) {
    for (let z = bz; z < bz + d; z++) for (let x = bx; x < bx + w; x++) {
      const edge = (x === bx || x === bx + w - 1 || z === bz || z === bz + d - 1);
      MASK.prop[idx2(x, z)] = 1;
      if (edge) WG.set(x, 1, z, jitHex(0x3f6a33, 0.1, x, 1, z, 141));
      else WG.set(x, 1, z, FL[Math.floor(ihash(x >> 1, z, 0, 142) * FL.length)]);
    }
  }
}
buildPark();
buildYardProps();
buildProps();
// trees in the parks must come after props to avoid overlaps (already guarded by MASK.prop)

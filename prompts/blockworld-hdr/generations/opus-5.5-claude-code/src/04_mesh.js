// --------------------------------------------------------------- meshing ----
// Each face carries: layer, face index, edge flags (bevel kinds), per-block random, per-vertex AO.
const FACES = [
  { n: [1, 0, 0], t: [0, 0, -1], b: [0, 1, 0] },
  { n: [-1, 0, 0], t: [0, 0, 1], b: [0, 1, 0] },
  { n: [0, 1, 0], t: [1, 0, 0], b: [0, 0, -1] },
  { n: [0, -1, 0], t: [1, 0, 0], b: [0, 0, 1] },
  { n: [0, 0, 1], t: [1, 0, 0], b: [0, 1, 0] },
  { n: [0, 0, -1], t: [-1, 0, 0], b: [0, 1, 0] },
];

class FaceBuf {
  constructor() { this.n = 0; this.cap = 1 << 14; this.pos = new Float32Array(this.cap * 12); this.info = new Uint8Array(this.cap * 16); this.ao = new Uint8Array(this.cap * 4); }
  grow() {
    const cap = this.cap * 2;
    const p = new Float32Array(cap * 12); p.set(this.pos); this.pos = p;
    const i = new Uint8Array(cap * 16); i.set(this.info); this.info = i;
    const a = new Uint8Array(cap * 4); a.set(this.ao); this.ao = a;
    this.cap = cap;
  }
  // start cell (x,y,z), face f, extents w (along T) and h (along B), offset along N
  add(x, y, z, f, layer, ao4, edges, rnd, w = 1, h = 1, off = 0) {
    if (this.n >= this.cap) this.grow();
    const F = FACES[f];
    const cx = x + 0.5 + F.n[0] * (0.5 + off), cy = y + 0.5 + F.n[1] * (0.5 + off), cz = z + 0.5 + F.n[2] * (0.5 + off);
    const o = this.n * 12;
    const us = [0, w, w, 0], vs = [0, 0, h, h];
    for (let c = 0; c < 4; c++) {
      const u = us[c] - 0.5, v = vs[c] - 0.5;
      this.pos[o + c * 3] = cx + F.t[0] * u + F.b[0] * v;
      this.pos[o + c * 3 + 1] = cy + F.t[1] * u + F.b[1] * v;
      this.pos[o + c * 3 + 2] = cz + F.t[2] * u + F.b[2] * v;
      const io = this.n * 16 + c * 4;
      this.info[io] = layer; this.info[io + 1] = f; this.info[io + 2] = edges; this.info[io + 3] = rnd;
      this.ao[this.n * 4 + c] = ao4 ? ao4[c] * 85 : 255;
    }
    this.n++;
  }
  toGeometry() {
    const n = this.n;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 12), 3));
    g.setAttribute('aInfo', new THREE.BufferAttribute(this.info.slice(0, n * 16), 4));
    g.setAttribute('aAO', new THREE.BufferAttribute(this.ao.slice(0, n * 4), 1, true));
    const idx = new Uint32Array(n * 6);
    for (let q = 0; q < n; q++) {
      const b = q * 4, a = this.ao;
      const o = q * 6;
      if (a[b] + a[b + 2] >= a[b + 1] + a[b + 3]) { idx[o] = b; idx[o + 1] = b + 1; idx[o + 2] = b + 2; idx[o + 3] = b; idx[o + 4] = b + 2; idx[o + 5] = b + 3; }
      else { idx[o] = b + 1; idx[o + 1] = b + 2; idx[o + 2] = b + 3; idx[o + 3] = b + 1; idx[o + 4] = b + 3; idx[o + 5] = b; }
    }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 60, -150), 2000);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(-2000, -10, -2000), new THREE.Vector3(2000, 300, 2000));
    return g;
  }
}

function layerFor(b, f, x, y, z) {
  const top = f === 2, bot = f === 3;
  switch (b) {
    case B.STONE: return hash3i(x, y, z, 13) < 0.5 ? LY.STONE : LY.STONE2;
    case B.DIRT: return LY.DIRT;
    case B.GRASS: return top ? LY.GRASS_TOP : bot ? LY.DIRT : LY.GRASS_SIDE;
    case B.SAND: return LY.SAND;
    case B.GRAVEL: return LY.GRAVEL;
    case B.SNOW: return top ? LY.SNOW : bot ? LY.STONE : LY.SNOW_SIDE;
    case B.LOG: return (top || bot) ? LY.LOG_TOP : LY.BARK;
    case B.PINELOG: return (top || bot) ? LY.LOG_TOP : LY.PINEBARK;
    case B.LEAVES: return LY.LEAVES;
    case B.PINE: return LY.PINE;
    case B.PLANKS: return LY.PLANKS;
    case B.COBBLE: return LY.COBBLE;
    case B.GLASS: return LY.GLASS;
    case B.ROOF: return LY.ROOF;
    case B.FARM: return top ? LY.FARM : LY.DIRT;
    case B.ORE_B: return LY.ORE_B;
    case B.ORE_R: return LY.ORE_R;
    case B.ORE_G: return LY.ORE_G;
    case B.LAVA: return LY.LAVA;
    case B.BASALT: return LY.BASALT;
    case B.MOSSY: return LY.MOSSY;
    case B.LANTERN: return LY.LANTERN;
    case B.TIMBER: return LY.TIMBER;
    case B.PATH: return top ? LY.PATH : LY.DIRT;
    case B.DOOR: return LY.DOOR;
  }
  return LY.STONE;
}

const occAO = (x, y, z) => { const b = getB(x, y, z); return (isOpaqueB(b) || isLeaf(b)) ? 1 : 0; };
const AO4 = [3, 3, 3, 3];
function computeAO(x, y, z, F) {
  const fx = x + F.n[0], fy = y + F.n[1], fz = z + F.n[2];
  for (let c = 0; c < 4; c++) {
    const su = (c === 1 || c === 2) ? 1 : -1, sv = c >= 2 ? 1 : -1;
    const s1 = occAO(fx + F.t[0] * su, fy + F.t[1] * su, fz + F.t[2] * su);
    const s2 = occAO(fx + F.b[0] * sv, fy + F.b[1] * sv, fz + F.b[2] * sv);
    const cc = occAO(fx + F.t[0] * su + F.b[0] * sv, fy + F.t[1] * su + F.b[1] * sv, fz + F.t[2] * su + F.b[2] * sv);
    AO4[c] = (s1 && s2) ? 0 : 3 - (s1 + s2 + cc);
  }
  return AO4;
}
const EDGE_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
function computeEdges(x, y, z, F) {
  let e = 0;
  for (let q = 0; q < 4; q++) {
    const [a, b] = EDGE_DIRS[q];
    const dx = F.t[0] * a + F.b[0] * b, dy = F.t[1] * a + F.b[1] * b, dz = F.t[2] * a + F.b[2] * b;
    const fr = isOpaqueB(getB(x + F.n[0] + dx, y + F.n[1] + dy, z + F.n[2] + dz));
    const sd = isOpaqueB(getB(x + dx, y + dy, z + dz));
    e |= (fr ? 2 : (sd ? 0 : 1)) << (q * 2);
  }
  return e;
}

const MESH = {};
const GRASS_TOPS = [];   // [x, y, z, flags]
const FARM_TOPS = [];
function buildCoreMeshes() {
  const terrain = new FaceBuf(), leaves = new FaceBuf(), lava = new FaceBuf(), water = new FaceBuf(), falls = new FaceBuf();
  const NB = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (let k = 0; k < WZ; k++) for (let j = 0; j < WY; j++) {
    const row = WX * (j + WY * k);
    for (let i = 0; i < WX; i++) {
      const b = blocks[row + i];
      if (b === B.AIR) continue;
      const x = i + OX, y = j, z = k + OZ;
      const inner = i > 0 && i < WX - 1 && j > 0 && j < WY - 1 && k > 0 && k < WZ - 1;
      for (let f = 0; f < 6; f++) {
        const d = NB[f];
        const nb = inner ? blocks[row + i + d[0] + WX * (d[1] + WY * d[2])] : getB(x + d[0], y + d[1], z + d[2]);
        const F = FACES[f];
        const rnd = (hash3i(x, y, z, 7) * 255) | 0;
        if (b === B.WATER) {
          if (f === 2 && nb !== B.WATER && nb !== B.FALLS && !isOpaqueB(nb)) water.add(x, y, z, f, 0, null, 0, rnd, 1, 1, -0.12);
          else if (f !== 2 && f !== 3 && nb === B.AIR) water.add(x, y, z, f, 0, null, 0, rnd, 1, 1, 0);
          continue;
        }
        if (b === B.FALLS) {
          if (f !== 2 && f !== 3 && (nb === B.AIR || isLeaf(nb))) falls.add(x, y, z, f, 0, null, 0, rnd, 1, 1, 0.02);
          continue;
        }
        if (b === B.LAVA) {
          if (nb !== B.LAVA && !isOpaqueB(nb)) lava.add(x, y, z, f, LY.LAVA, computeAO(x, y, z, F), 0, rnd, 1, 1, f === 2 ? -0.06 : 0.0);
          continue;
        }
        if (isLeaf(b)) {
          if (!isOpaqueB(nb)) leaves.add(x, y, z, f, layerFor(b, f, x, y, z), computeAO(x, y, z, F), 0, rnd);
          continue;
        }
        if (isOpaqueB(nb)) continue;
        terrain.add(x, y, z, f, layerFor(b, f, x, y, z), computeAO(x, y, z, F), computeEdges(x, y, z, F), rnd);
        if (f === 2 && nb === B.AIR) {
          if (b === B.GRASS) GRASS_TOPS.push(x, y + 1, z);
          else if (b === B.FARM) FARM_TOPS.push(x, y + 1, z);
        }
      }
    }
  }
  MESH.terrainCore = terrain; MESH.leaves = leaves; MESH.lava = lava; MESH.water = water; MESH.falls = falls;
}

function buildFarMesh() {
  const far = new FaceBuf();
  const water = MESH.water;
  const H = (x, z) => HF[hfIdx(x, z)];
  const topLayerOf = (t, x, z) => t === 4 ? LY.SNOW : t === 1 ? (hash3i(x, 0, z, 13) < 0.5 ? LY.STONE : LY.STONE2) : t === 2 ? LY.GRAVEL : t === 3 ? LY.GRAVEL : LY.GRASS_TOP;
  const sideTopOf = (t) => t === 4 ? LY.SNOW_SIDE : t === 1 ? LY.STONE : t === 2 ? LY.GRAVEL : t === 3 ? LY.GRAVEL : LY.GRASS_SIDE;
  for (let z = EZ0; z < EZ1; z++) {
    let runStart = -1, runH = 0, runL = 0;
    const flush = (xEnd) => { if (runStart >= 0) far.add(runStart, runH - 1, z, 2, runL, null, 0, 128, xEnd - runStart, 1, 0); runStart = -1; };
    for (let x = EX0; x < EX1; x++) {
      if (inCoreXZ(x, z)) { flush(x); continue; }
      const id = hfIdx(x, z), h = HF[id], t = HT[id];
      const L = topLayerOf(t, x, z);
      if (runStart >= 0 && (h !== runH || L !== runL)) flush(x);
      if (runStart < 0) { runStart = x; runH = h; runL = L; }
      if (t === 3 && h <= WATER_TOP) water.add(x, WATER_TOP, z, 2, 0, null, 0, 128, 1, 1, -0.12);
      // sides
      for (const f of [0, 1, 4, 5]) {
        const F = FACES[f];
        const nx = x + F.n[0], nz = z + F.n[2];
        if (nx < EX0 || nx >= EX1 || nz < EZ0 || nz >= EZ1) continue;
        const hn = inCoreXZ(nx, nz) ? surfaceY(nx, nz, Math.min(WY - 1, h + 2)) : H(nx, nz);
        if (hn >= h) continue;
        // segments: top block, dirt band, stone below.  Side faces' B axis is +y.
        const top = h - 1;
        const grassy = t === 0;
        const segs = [];
        segs.push([top, top, sideTopOf(t)]);
        if (grassy) { const d0 = Math.max(hn, top - 3); if (d0 <= top - 1) segs.push([d0, top - 1, LY.DIRT]); if (hn <= d0 - 1) segs.push([hn, d0 - 1, LY.STONE]); }
        else if (t === 4) {
          // packed snow down the step face (deeper on the high summit), bare rock below
          const depth = h > 140 ? 40 : h > 124 ? 6 : 3;
          const s0 = Math.max(hn, top - depth);
          if (s0 <= top - 1) segs.push([s0, top - 1, LY.SNOW]);
          if (hn <= s0 - 1) segs.push([hn, s0 - 1, LY.STONE]);
        }
        else if (hn <= top - 1) segs.push([hn, top - 1, sideTopOf(t)]);
        for (const [y0, y1, L2] of segs) {
          if (y1 < y0 || y0 < hn) continue;
          // T of side faces runs horizontally; start cell is the column itself
          far.add(x, y0, z, f, L2, null, 0x05, 128, 1, y1 - y0 + 1, 0);
        }
      }
    }
    flush(EX1);
  }
  MESH.far = far;
}

function collectStats() {
  return { terrain: MESH.terrainCore.n, far: MESH.far.n, leaves: MESH.leaves.n, lava: MESH.lava.n, water: MESH.water.n, falls: MESH.falls.n, grass: GRASS_TOPS.length / 3, farm: FARM_TOPS.length / 3, ores: ORE_CELLS.length, trees: TREES.length };
}

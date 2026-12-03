// ---------------------------------------------------------------- bulbs (emissive instanced dots)
const ICO = new THREE.IcosahedronGeometry(1, 0);
class BulbSet {
  constructor(cap) {
    this.cap = cap; this.n = 0;
    this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.z = new Float32Array(cap); this.s = new Float32Array(cap);
    this.mode = new Uint8Array(cap); this.ph = new Float32Array(cap);
    this.c1 = new Float32Array(cap * 3); this.c2 = new Float32Array(cap * 3); this.g = new Float32Array(cap); this.on = new Float32Array(cap);
    this.col = new Float32Array(cap * 3);
    this.mesh = new THREE.InstancedMesh(ICO, new THREE.MeshBasicMaterial({ color: 0xffffff }), cap);
    this.mesh.frustumCulled = false;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(this.col, 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.m = this.mesh.instanceMatrix.array;
  }
  setPos(i, x, y, z, size) {
    this.x[i] = x; this.y[i] = y; this.z[i] = z; this.s[i] = size; this.on[i] = Math.hypot(x, z);
    const o = i * 16, m = this.m;
    m[o] = size; m[o + 1] = 0; m[o + 2] = 0; m[o + 3] = 0;
    m[o + 4] = 0; m[o + 5] = size; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = 0; m[o + 9] = 0; m[o + 10] = size; m[o + 11] = 0;
    m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
  }
  add(x, y, z, size, mode, phase, c1, c2, gain) {
    const i = this.n;
    if (i >= this.cap) return i - 1;
    this.n++;
    this.mode[i] = mode; this.ph[i] = phase;
    this.c1[i * 3] = c1[0]; this.c1[i * 3 + 1] = c1[1]; this.c1[i * 3 + 2] = c1[2];
    this.c2[i * 3] = c2[0]; this.c2[i * 3 + 1] = c2[1]; this.c2[i * 3 + 2] = c2[2];
    this.g[i] = gain;
    this.setPos(i, x, y, z, size);
    return i;
  }
  update(t) {
    const col = this.col, c1 = this.c1, c2 = this.c2;
    for (let i = 0; i < this.n; i++) {
      const k = i * 3;
      const on = onAt(t, this.on[i], i * 7 + 3);
      if (on <= 0) { col[k] = 0; col[k + 1] = 0; col[k + 2] = 0; continue; }
      const m = this.mode[i], ph = this.ph[i], gn = this.g[i] * on * BG;
      if (m === 0) {
        const f = (0.82 + 0.18 * Math.sin(t * 3.1 + ph * 6.283)) * gn;
        col[k] = c1[k] * f; col[k + 1] = c1[k + 1] * f; col[k + 2] = c1[k + 2] * f;
      } else if (m === 1) {
        const p = pal(ph - t * 0.3, gn);
        col[k] = p[0]; col[k + 1] = p[1]; col[k + 2] = p[2];
      } else if (m === 2) {
        const f = 0.5 + 0.5 * Math.sin(t * 2.2 + ph * 6.283), q = 1 - f;
        col[k] = (c1[k] * q + c2[k] * f) * gn; col[k + 1] = (c1[k + 1] * q + c2[k + 1] * f) * gn; col[k + 2] = (c1[k + 2] * q + c2[k + 2] * f) * gn;
      } else if (m === 3) {
        const h = hash3(Math.floor(t * 5 + ph * 40), i, 5);
        const f = (h > 0.35 ? 1 : 0.22) * gn;
        col[k] = c1[k] * f; col[k + 1] = c1[k + 1] * f; col[k + 2] = c1[k + 2] * f;
      } else {
        const p = pal(ph + t * 0.05, gn);
        col[k] = p[0]; col[k + 1] = p[1]; col[k + 2] = p[2];
      }
    }
    this.mesh.instanceColor.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const BULBS = new BulbSet(9000);
const LAMPS = [];   // x,y,z of lamp posts (lit by the CPU light list)

// ---------------------------------------------------------------- structures
const TOWER = { top: 41, crystalY: 45 };
const towerW = (y) => lerp(3.4, 0.9, (y - 3) / 37);
function buildTower() {
  fillBox(-2, 2, -2, 2, 2, 2, STEELD);
  for (let y = 3; y <= 40; y++) {
    const w = towerW(y);
    for (const s of [-1, 1]) for (const t of [-1, 1]) setV(s * w, y, t * w, STEEL);
  }
  const rings = [3, 8, 13, 18, 23, 28, 33, 38];
  for (let k = 0; k < rings.length; k++) {
    const y = rings[k], w = towerW(y), wi = Math.ceil(w);
    for (let i = -wi; i <= wi; i++) { setV(i, y, wi, STEEL); setV(i, y, -wi, STEEL); setV(wi, y, i, STEEL); setV(-wi, y, i, STEEL); }
    if (k + 1 < rings.length) {
      const y2 = rings[k + 1], w2 = towerW(y2);
      for (let s = 0; s <= 16; s++) {
        const f = s / 16, yy = lerp(y, y2, f), ww = towerW(yy);
        const a = lerp(-w, w2, f), b = lerp(w, -w2, f);
        setV(a, yy, ww, STEEL); setV(b, yy, ww, STEEL);
        setV(a, yy, -ww, STEEL); setV(b, yy, -ww, STEEL);
        setV(ww, yy, a, STEEL); setV(ww, yy, b, STEEL);
        setV(-ww, yy, a, STEEL); setV(-ww, yy, b, STEEL);
      }
    }
  }
  for (const [py, pr] of [[18, 3.7], [28, 2.9]]) {
    for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) if (Math.hypot(x, z) <= pr) setV(x, py, z, STEELD);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; BULBS.add(Math.cos(a) * (pr + 0.3), py + 0.3, Math.sin(a) * (pr + 0.3), 0.3, 1, i / 16, WARM, WARM, 2.2); }
  }
  fillBox(-1, 41, -1, 1, 41, 1, STEELD);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { setV(sx * 1.5, 42, sz * 1.5, STEEL); setV(sx * 1.5, 43, sz * 1.5, STEEL); }
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) setV(sx * 3, 3, sz * 3, COOLEM);
  for (let y = 4; y <= 40; y++) {
    const w = towerW(y) + 0.55;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) BULBS.add(sx * w, y + 0.5, sz * w, 0.26, 1, y / 46, WARM, WARM, 2.4);
  }
}

const TUNNEL = { n: 29, halfW: 3.2 };
const tunnelX = (z) => -42 - 4 * (1 - (z / 28) * (z / 28));
function tunnelFrame(z) {
  const dxdz = 8 * z / 784, tl = Math.hypot(dxdz, 1);
  return { x: tunnelX(z), tx: dxdz / tl, tz: 1 / tl, nx: 1 / tl, nz: -dxdz / tl };
}
function buildTunnel() {
  for (let k = 0; k < TUNNEL.n; k++) {
    const z = -28 + k * 2, F = tunnelFrame(z);
    for (let s = -1; s <= 1; s += 2) {
      for (let y = 1; y <= 4; y++) setV(F.x + s * 3.2 * F.nx, y, z + s * 3.2 * F.nz, ARCH);
      for (let j = 0; j < 3; j++) BULBS.add(F.x + s * 3.55 * F.nx, 1.6 + j * 1.1, z + s * 3.55 * F.nz, 0.3, 1, k * 0.045, WARM, WARM, 2.3);
    }
    for (let a = 0; a <= 26; a++) {
      const th = a / 26 * Math.PI;
      setV(F.x + Math.cos(th) * 3.2 * F.nx, 5 + Math.sin(th) * 3.2, z + Math.cos(th) * 3.2 * F.nz, ARCH);
    }
    for (let a = 0; a < 17; a++) {
      const th = (a + 0.5) / 17 * Math.PI;
      BULBS.add(F.x + Math.cos(th) * 3.5 * F.nx, 5 + Math.sin(th) * 3.5, z + Math.cos(th) * 3.5 * F.nz, 0.32, 1, k * 0.045, WARM, WARM, 2.5);
    }
    if (k + 1 < TUNNEL.n) {
      const F2 = tunnelFrame(z + 2);
      for (const deg of [22, 48, 74, 90, 106, 132, 158]) {
        const th = deg * Math.PI / 180, c = Math.cos(th) * 3.3, s = 5 + Math.sin(th) * 3.3;
        for (const f of [0.33, 0.67]) {
          BULBS.add(lerp(F.x + c * F.nx, F2.x + c * F2.nx, f), s, lerp(z + c * F.nz, z + 2 + c * F2.nz, f), 0.26, 1, (k + f) * 0.045, WARM, WARM, 2.2);
        }
      }
    }
  }
  for (let z = -30; z <= 30; z++) for (let x = -50; x <= -38; x++) {
    if (Math.abs(x - tunnelX(z)) < 3.0 && getGT(x, z) !== -128) setV(x, getGT(x, z), z, PATHM);
  }
}

function blob(cx, cy, cz, rx, ry, rz, m) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, dz = (z + 0.5 - cz) / rz;
        if (dx * dx + dy * dy + dz * dz < 1 - 0.3 * hash3(x, y, z)) setV(x, y, z, m);
      }
}
function tree(x, z, kind) {
  const g = getGT(x, z);
  if (g === -128) return 0;
  const y0 = g + 1;
  if (kind === 'round') {
    const th = ri(2, 4), cr = rr(2.3, 3.4);
    for (let y = 0; y < th; y++) setV(x, y0 + y, z, TRUNK);
    blob(x + 0.5, y0 + th + cr * 0.55, z + 0.5, cr, cr * 0.85, cr, pick([LEAF, LEAF2]));
    return th + cr;
  }
  if (kind === 'blossom') {
    const th = ri(2, 3), cr = rr(2.6, 3.4);
    for (let y = 0; y < th; y++) setV(x, y0 + y, z, TRUNK);
    blob(x + 0.5, y0 + th + cr * 0.55, z + 0.5, cr, cr * 0.85, cr, LEAFP);
    return th + cr;
  }
  if (kind === 'pine') {
    const th = ri(2, 3), hh = ri(6, 9);
    for (let y = 0; y < th; y++) setV(x, y0 + y, z, TRUNK);
    for (let y = 0; y < hh; y++) {
      const rr2 = 3.2 * (1 - y / hh) + 0.5;
      for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) if (Math.hypot(dx, dz) <= rr2) setV(x + dx, y0 + th + y, z + dz, PINE);
    }
    return th + hh;
  }
  if (kind === 'big') {
    const th = ri(5, 7), cr = rr(3.8, 4.8);
    for (let y = 0; y < th + 2; y++) { setV(x, y0 + y, z, TRUNK); setV(x + 1, y0 + y, z, TRUNK); setV(x, y0 + y, z + 1, TRUNK); setV(x + 1, y0 + y, z + 1, TRUNK); }
    blob(x + 1, y0 + th + cr * 0.6, z + 1, cr, cr * 0.8, cr, pick([LEAF, LEAF2]));
    blob(x + 1, y0 + th + cr * 1.25, z + 1, cr * 0.6, cr * 0.5, cr * 0.6, LEAF2);
    return th + cr * 1.4;
  }
  // tall (canopy walk)
  const th = ri(9, 10), cr = rr(3.2, 3.8);
  for (let y = 0; y < th + 2; y++) { setV(x, y0 + y, z, TRUNK); setV(x + 1, y0 + y, z, TRUNK); setV(x, y0 + y, z + 1, TRUNK); setV(x + 1, y0 + y, z + 1, TRUNK); }
  blob(x + 1, y0 + th + 1, z + 1, cr, cr * 0.7, cr, LEAF);
  blob(x + 1, y0 + th + 3.2, z + 1, cr * 0.65, cr * 0.5, cr * 0.65, LEAF2);
  return th + cr;
}

const CANOPY = { x: 22, z: 46, r: 7.5, y: 8 };
const FERRIS = { x: 46, y: 19, z: -6, r: 14 };
const CAROUSEL = { x: -30, z: 42, r: 7 };
const FIELD = { r0: 33, r1: 61, a0: -0.95, a1: 0.95 };
function inField(x, z) {
  const r = Math.hypot(x, z);
  if (r < FIELD.r0 || r > FIELD.r1) return false;
  const a = Math.atan2(x, -z);
  if (a < FIELD.a0 || a > FIELD.a1) return false;
  if (Math.hypot(x - 36, z + 34) < 13) return false;
  if (polyDist(STREAM_IN, x, z, false) < 3.6 || Math.hypot(x + 36, z + 46) < 5.5) return false;
  if (trackDist(x, z) < 3.0 || pathDist(x, z) < 0.8) return false;
  return true;
}

const EXCL = [
  [0, 0, 8], [46, -6, 9], [-30, 42, 9.5], [22, 46, 12], [-36, -46, 6], [44, 44, 6], [22, 34, 5],
  [36, -34, 8], [-44, 0, 6], [0, 30, 8], [0, 50, 4], [-20, 34, 3], [26, 24, 3], [-52, 22, 4], [-52, -18, 4],
];
function blocked(x, z, rad) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  if (r > islandR(a) - 2.5 - rad) return true;
  if (lakeIn(x, z) > -0.22 - rad * 0.03) return true;
  if (polyDist(STREAM_IN, x, z, false) < 2.6 + rad || polyDist(STREAM_OUT, x, z, false) < 2.6 + rad) return true;
  if (trackDist(x, z) < 3.0 + rad) return true;
  if (pathDist(x, z) < 1.2 + rad) return true;
  for (const e of EXCL) if (Math.hypot(x - e[0], z - e[1]) < e[2] + rad) return true;
  if (z < -28 && z > -64 && Math.abs(x) < 50 && r > 30) return true;   // field of light hillside
  if (Math.abs(x) < 15 && z > 23 && z < 32) return true;                // stalls
  if (z > 24 && Math.abs(x) < 34) return true;                         // keep the southern lawns open
  return false;
}

const FAIRY_INFO = [];
const FAIRY_TREES = [[35, 9], [32, -13], [-18, 40], [29, 37], [-38, 44], [-22, 54], [24, 47], [44, 30], [-51, 20], [-52, -18], [-9, 54], [5, 58]];
function buildTrees() {
  for (const [x, z] of FAIRY_TREES) {
    const h = tree(x, z, 'big');
    const g = getGT(x, z) + 1;
    const n = 110, c1 = pick([[1.0, 0.62, 0.22], [0.15, 1.0, 0.85], [1.0, 0.25, 0.7], [0.35, 0.45, 1.0]]), c2 = pick([[1.0, 0.35, 0.1], [1.0, 0.8, 0.3], [0.85, 0.2, 1.0]]);
    for (let i = 0; i < n; i++) {
      const f = i / n, y = g + 0.6 + f * (h + 1.5), rad = 1.9 + 3.0 * Math.pow(f, 1.4), ang = f * 26 + i * 0.3;
      BULBS.add(x + 1 + Math.cos(ang) * rad, y, z + 1 + Math.sin(ang) * rad, 0.24, 2, f, c1, c2, 2.1);
    }
    FAIRY_INFO.push({ x: x + 1, y: g + 4.5, z: z + 1, c1, c2 });
  }
  let placed = 0, tries = 0;
  const pts = [];
  while (placed < 118 && tries++ < 9000) {
    const a = rand() * 6.283, r = Math.sqrt(rand()) * 62;
    const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r);
    const kind = rand() < 0.16 ? 'pine' : (rand() < 0.07 ? 'blossom' : 'round');
    const rad = kind === 'pine' ? 3.2 : 3.0;
    if (blocked(x, z, rad)) continue;
    let ok = true;
    for (const p of pts) if (Math.hypot(p[0] - x, p[1] - z) < 5.2) { ok = false; break; }
    if (!ok) continue;
    pts.push([x, z]);
    tree(x, z, kind);
    placed++;
  }
  // canopy walk grove
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) / 8 * 6.283;
    tree(Math.round(CANOPY.x + Math.cos(a) * 9.2), Math.round(CANOPY.z + Math.sin(a) * 9.2), 'tall');
  }
  tree(CANOPY.x - 2, CANOPY.z + 1, 'tall');
  tree(CANOPY.x + 3, CANOPY.z - 2, 'tall');
}

function buildCanopyWalk() {
  const C = CANOPY;
  for (let a = 0; a < 360; a += 1.5) {
    const th = a * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
    for (const rr2 of [C.r - 0.5, C.r + 0.5]) setV(C.x + c * rr2, C.y, C.z + s * rr2, WOOD);
    if (a % 15 === 0) { setV(C.x + c * (C.r + 1.5), C.y + 1, C.z + s * (C.r + 1.5), WOODD); setV(C.x + c * (C.r + 1.5), C.y + 2, C.z + s * (C.r + 1.5), WOODD); }
    if (a % 45 === 0) for (let y = C.y - 1; y >= getGT(Math.round(C.x + c * (C.r + 1.5)), Math.round(C.z + s * (C.r + 1.5))) + 1; y--) setV(C.x + c * (C.r + 1.5), y, C.z + s * (C.r + 1.5), WOODD);
  }
  const cols = [[1.0, 0.55, 0.25], [1.0, 0.3, 0.45], [1.0, 0.85, 0.5], [0.4, 0.9, 1.0], [1.0, 0.6, 0.9]];
  for (let i = 0; i < 30; i++) {
    const th = i / 30 * 6.283, c = Math.cos(th), s = Math.sin(th);
    const col = cols[i % cols.length];
    BULBS.add(C.x + c * (C.r + 1.5), C.y + 3.2, C.z + s * (C.r + 1.5), 0.55, 0, i * 0.37, col, col, 1.9);
    BULBS.add(C.x + c * (C.r - 1.2), C.y + 0.3, C.z + s * (C.r - 1.2), 0.2, 0, i * 0.61, WARM, WARM, 2.0);
  }
}

function lampPost(x, z) {
  x = Math.round(x); z = Math.round(z);
  const g = getGT(x, z);
  if (g === -128) return;
  for (let y = 1; y <= 4; y++) setV(x, g + y, z, POLE);
  setV(x, g + 5, z, LAMP);
  setV(x, g + 6, z, POLE);
  LAMPS.push(x + 0.5, g + 5.5, z + 0.5);
}
function buildLampsAndHedges() {
  for (let k = 0; k < 12; k++) {
    const a = (k + 0.5) / 12 * 6.283;
    lampPost(Math.cos(a) * 32.3, Math.sin(a) * 25.3);
  }
  for (const z of [40, 48, 56]) { lampPost(-2.6, z); lampPost(2.6, z); }
  lampPost(-36, 2.6); lampPost(-37, -2.6); lampPost(35, -1); lampPost(36, -5.5);
  lampPost(-21, 30); lampPost(-27, 33); lampPost(24, -27); lampPost(-12, -30); lampPost(13, -30);
  // hedges
  const arcs = [[20, 68], [112, 158], [202, 248], [292, 338]];
  for (const [d0, d1] of arcs) for (let d = d0; d <= d1; d += 0.8) {
    const a = d * Math.PI / 180, x = Math.round(Math.cos(a) * 33.6), z = Math.round(Math.sin(a) * 26.6);
    const g = getGT(x, z);
    if (g === -128 || g < 0) continue;
    setV(x, g + 1, z, HEDGE); setV(x, g + 2, z, HEDGE);
  }
  for (let z = 38; z <= 58; z++) for (const x of [-3, 3]) {
    const g = getGT(x, z);
    if (g === -128) continue;
    setV(x, g + 1, z, HEDGE); setV(x, g + 2, z, HEDGE);
  }
  for (let x = -14; x <= 14; x++) {
    const g = getGT(x, 32);
    if (g === -128) continue;
    if (Math.abs(x) % 7 !== 0) { setV(x, g + 1, 32, HEDGE); setV(x, g + 2, 32, HEDGE); }
  }
  // benches
  for (const a of [35, 145, 215, 325]) {
    const x = Math.round(Math.cos(a * Math.PI / 180) * 31.5), z = Math.round(Math.sin(a * Math.PI / 180) * 24.5);
    const g = getGT(x, z);
    if (g === -128) continue;
    setV(x, g + 1, z, WOOD); setV(x + 1, g + 1, z, WOOD);
  }
  // reeds
  for (let z = -24; z <= 24; z++) for (let x = -30; x <= 30; x++) {
    const lk = lakeIn(x, z);
    if (lk > -0.12 && lk < 0.03 && getGT(x, z) === -128) continue;
    const a = Math.atan2(z, x) * 180 / Math.PI;
    const nearLake = lk > -0.1 && lk < 0.02 && (a > -70 && a < 40 || a > 150 && a < 200);
    const ds = Math.min(polyDist(STREAM_IN, x, z, false), polyDist(STREAM_OUT, x, z, false));
    const nearStream = ds > 1.3 && ds < 2.3;
    if ((nearLake && hash2(x, z) < 0.5) || (nearStream && hash2(x, z) < 0.3)) {
      const g = getGT(x, z);
      if (g === -128 || g < 0) continue;
      const h = hash2(x + 5, z) < 0.5 ? 1 : 2;
      for (let y = 1; y <= h; y++) setV(x, g + y, z, REED);
      if (h === 2) setV(x, g + 3, z, REEDTIP);
    }
  }
}

const STALLS = [];
function buildStalls() {
  const cols = [RED, BLUE, YELLOW, TEAL, RED];
  for (let i = 0; i < 5; i++) {
    const cx = -10 + i * 5, z0 = 26;
    STALLS.push([cx, z0]);
    for (const sx of [-2, 2]) for (const z of [z0, z0 + 3]) for (let y = 1; y <= 2; y++) setV(cx + sx, y, z, WOODD);
    for (let x = -1; x <= 1; x++) {
      setV(cx + x, 1, z0, WOODD); setV(cx + x, 2, z0, WARMEM);
      setV(cx + x, 1, z0 + 2, WOOD);
    }
    setV(cx - 2, 1, z0 + 2, WOOD); setV(cx + 2, 1, z0 + 2, WOOD);
    setV(cx + (i % 2 ? 1 : -1), 2, z0 + 2, cols[(i + 2) % 5]);
    for (let x = -2; x <= 2; x++) for (let z = z0; z <= z0 + 4; z++) setV(cx + x, 3, z, (x + z + i) % 2 === 0 ? cols[i] : WHITEM);
    setV(cx, 4, z0 + 1, WARMEM);
  }
  const poles = [-13, -6.5, 0, 6.5, 13];
  for (let i = 0; i < poles.length; i++) {
    const px = poles[i], pz = i % 2 ? 31 : 30;
    for (let y = 1; y <= 6; y++) setV(px, y, pz, POLE);
    if (i + 1 < poles.length) {
      const qx = poles[i + 1], qz = (i + 1) % 2 ? 30 : 29;
      const n = 13;
      for (let j = 0; j < n; j++) {
        const s = (j + 0.5) / n;
        const col = j % 3 === 0 ? [1.0, 0.8, 0.5] : PAL[(i * 3 + j) % PAL.length];
        BULBS.add(lerp(px, qx, s), 6.3 - 1.3 * 4 * s * (1 - s), lerp(pz, qz, s), 0.24, 0, j * 0.4, col, col, 2.2);
      }
    }
  }
}

function buildTrackAndBridges() {
  for (let z = -66; z <= 66; z++) for (let x = -66; x <= 66; x++) {
    let g = getGT(x, z);
    if (g === -128) continue;
    const dt = trackDist(x, z);
    if (dt < 1.7) {
      if (g < 0) { setV(x, 0, z, GRAVEL); g = 0; }
      if (dt < 0.6) setV(x, g, z, Math.floor(_ps / 1.6) % 2 === 0 ? SLEEPER : GRAVEL);
      else setV(x, g, z, RAIL);
    } else if (g < 0 && pathDist(x, z) < 0) {
      setV(x, 0, z, WOOD);
    }
  }
  // footbridge over the inflow stream on the promenade
  let bx = 0, bz = 0, bd = 1e9;
  for (let i = 0; i < 200; i++) {
    const t = i / 199, px = lerp(-23, -17, t), pz = lerp(-24, -16, t);
    const d = Math.abs(Math.hypot(px / 30, pz / 23) - 1);
    if (d < bd) { bd = d; bx = px; bz = pz; }
  }
  const tx = -0.66, tz = -0.75;
  for (let s = -4; s <= 4; s++) for (let p = -2; p <= 2; p++) {
    const x = Math.round(bx + tx * s + tz * p), z = Math.round(bz + tz * s - tx * p);
    if (Math.abs(p) <= 1) setV(x, 0, z, WOOD);
    else if (s % 2 === 0) setV(x, 1, z, WOODD);
  }
  for (const s of [-4.5, 4.5]) {
    const x = Math.round(bx + tx * s + tz * 2.4), z = Math.round(bz + tz * s - tx * 2.4);
    for (let y = 1; y <= 3; y++) setV(x, y, z, POLE);
    setV(x, 4, z, LAMP);
    LAMPS.push(x + 0.5, 4.5, z + 0.5);
  }
  FOOTBRIDGE.x = bx; FOOTBRIDGE.z = bz; FOOTBRIDGE.tx = tx; FOOTBRIDGE.tz = tz;
  // spring rocks
  for (let x = -44; x <= -30; x++) for (let z = -54; z <= -42; z++) {
    const d = Math.hypot(x + 39.5, z + 49.5);
    const h = Math.round(4.2 * (1 - d / 5.5) + (hash2(x, z) - 0.5) * 1.5);
    for (let y = 1; y <= h; y++) if (getGT(x, z) !== -128 && getGT(x, z) >= 0 && Math.hypot(x + 36, z + 46) > 2.6) setV(x, getGT(x, z) + y, z, y === h ? ROCKL : ROCK);
  }
  // station
  for (let x = 19; x <= 25; x++) for (let z = 33; z <= 35; z++) setV(x, 1, z, PLAZA);
  for (const x of [19, 25]) for (let y = 2; y <= 4; y++) setV(x, y, 35, POLE);
  for (let x = 18; x <= 26; x++) for (let z = 32; z <= 35; z++) setV(x, 5, z, (x % 2) ? RED : WHITEM);
  setV(21, 4, 35, WARMEM); setV(23, 4, 35, WARMEM);
  LAMPS.push(22, 4.5, 35.5);
}
const FOOTBRIDGE = { x: 0, z: 0, tx: 0, tz: 0 };

function buildFerrisAndCarousel() {
  const F = FERRIS;
  for (let x = 38; x <= 54; x++) for (let z = -12; z <= 0; z++) if (Math.hypot(x - 46, z + 6) < 7.5 && getGT(x, z) !== -128) setV(x, getGT(x, z), z, PLAZA);
  for (const dz of [-3.6, 3.6]) {
    for (let s = 0; s <= 60; s++) {
      const f = s / 60, y = 1 + f * (F.y - 1), x = F.x + (f - 0.5) * 13;
      setV(x, y, F.z + dz, STEEL);
      setV(F.x - (f - 0.5) * 13, y, F.z + dz, STEEL);
    }
  }
  for (let z = -10; z <= -2; z++) setV(F.x, F.y, z, STEELD);
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -10; z <= -2; z++) if (Math.abs(x) + Math.abs(y) < 2) setV(F.x + x, F.y + y, z, STEELD);
  for (let x = 39; x <= 53; x++) for (let z = -11; z <= -1; z++) if (getGT(x, z) !== -128 && getV(x, getGT(x, z), z) !== PLAZA && Math.hypot(x - 46, z + 6) < 7.2) setV(x, getGT(x, z), z, PLAZA);
  const C = CAROUSEL;
  for (let x = -9; x <= 9; x++) for (let z = -9; z <= 9; z++) {
    const d = Math.hypot(x, z);
    if (d <= C.r + 0.5 && getGT(C.x + x, C.z + z) !== -128) setV(C.x + x, getGT(C.x + x, C.z + z), C.z + z, (x + z) % 2 === 0 ? RED : CREAM);
    if (d <= 1.6) for (let y = 1; y <= 6; y++) setV(C.x + x, y, C.z + z, y % 3 === 0 ? YELLOW : CREAM);
  }
}

function buildRimVines() {
  const N = 72;
  for (let k = 0; k < N; k++) {
    const a0 = k / N * 6.2832, a1 = (k + 1) / N * 6.2832;
    const r0 = islandR(a0) + 0.45, r1 = islandR(a1) + 0.45;
    const A = [Math.cos(a0) * r0, Math.sin(a0) * r0], B = [Math.cos(a1) * r1, Math.sin(a1) * r1];
    const ya = Math.max(0, getGT(Math.round(A[0]), Math.round(A[1])));
    const yb = Math.max(0, getGT(Math.round(B[0]), Math.round(B[1])));
    const len = 2 + Math.floor(hash2(k, 5) * 5);
    for (let y = 0; y >= -len; y--) setV(A[0] + (hash2(k, y + 20) - 0.5) * 1.3, ya + y - 1, A[1] + (hash2(k + 9, y + 20) - 0.5) * 1.3, VINE);
    const dist = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const sag = 2.0 + hash2(k, 9) * 2.8, n = Math.max(3, Math.round(dist / 1.25));
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n;
      const col = hash2(k * 31 + i, 3) < 0.6 ? [1.0, 0.78, 0.45] : PAL[Math.floor(hash2(k, i) * 8)];
      BULBS.add(lerp(A[0], B[0], s), lerp(ya, yb, s) - 0.5 - sag * 4 * s * (1 - s), lerp(A[1], B[1], s), 0.27, 0, hash2(k, i), col, col, 2.2);
    }
  }
}

// crystal cluster lights under the island
const CRYSTAL_LIGHTS = [];
function clusterCrystals() {
  const cells = new Map();
  for (let i = 0; i < crystalPts.length; i += 4) {
    const key = Math.floor(crystalPts[i] / 16) + ',' + Math.floor(crystalPts[i + 1] / 16) + ',' + Math.floor(crystalPts[i + 2] / 16);
    let c = cells.get(key);
    if (!c) { c = { n: 0, x: 0, y: 0, z: 0, m: 0 }; cells.set(key, c); }
    c.n++; c.x += crystalPts[i]; c.y += crystalPts[i + 1]; c.z += crystalPts[i + 2]; c.m += crystalPts[i + 3];
  }
  for (const c of cells.values()) {
    if (c.n < 14) continue;
    const m = c.m / c.n;
    const col = m < CRYS_C + 0.5 ? [0.22, 1.5, 2.1] : (m < CRYS_M + 0.5 ? [1.9, 0.3, 1.5] : [1.05, 0.5, 2.2]);
    const x = c.x / c.n, y = c.y / c.n, z = c.z / c.n, l = Math.hypot(x, z) || 1;
    CRYSTAL_LIGHTS.push([x + x / l * 2, y - 1.5, z + z / l * 2, col[0], col[1], col[2], Math.min(18, 9 + c.n * 0.05)]);
  }
}

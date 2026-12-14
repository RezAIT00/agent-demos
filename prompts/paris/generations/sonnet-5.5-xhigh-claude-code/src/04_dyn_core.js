// ================================================================ DYNAMIC CORE (everything is a pure function of t)
const POOL = new DynPool(34000, matDyn);
const POOL_GLOW = new DynPool(6000, new THREE.MeshBasicMaterial({ color: 0xffffff }), { cast: false, receive: false, geo: BEVEL_GEO_SOFT });
const POOL_CLOUD = new DynPool(2400, new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), { cast: false, receive: true, geo: BEVEL_GEO_SOFT });
scene.add(POOL.mesh, POOL_GLOW.mesh, POOL_CLOUD.mesh);

const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4(), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4();
const tw = (lx, ly, lz) => [TOWER.x + lx, GY + ly, TOWER.z + lz];   // tower-local -> world

// axis-aligned or yawed box helper
function boxAt(pool, x, y, z, sx, sy, sz, hex, yaw = 0, k = 1) {
  rootMat(M1, x, y, z, yaw); M2.makeScale(sx, sy, sz); M1.multiply(M2); pool.push(M1, hex, k);
}
function glowAt(x, y, z, s, r, g, b, yaw = 0) {
  rootMat(M1, x, y, z, yaw, 0, 0, s); POOL_GLOW.pushRGB(M1, r, g, b);
}

// ---------------------------------------------------------------- water (voxel columns, animated colour + bob)
const WATER = { cells: [], mesh: null, edge: [] };
function buildWater() {
  for (let z = -88; z < 106; z++) for (let x = -128; x < 128; x++) {
    const xc = x + 0.5, zc = z + 0.5;
    if (islandS(xc, zc) >= 1) continue;
    const rd = riverDist(xc, zc), hw = riverHW(xc, zc);
    if (rd >= hw) continue;
    if (!WG.has(x, -4, z) || WG.has(x, -3, z)) continue;
    WATER.cells.push([x, z]);
    let out = false;
    for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (islandS(xc + dx, zc + dz) >= 1) out = true;
    if (out) WATER.edge.push([x, z]);
  }
  const n = WATER.cells.length;
  const mesh = new THREE.InstancedMesh(BEVEL_GEO_SOFT, new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.05 }), n);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
  WATER.mesh = mesh; scene.add(mesh);
}
buildWater();
// the boat's wake pushes the water, so the boat path is needed here
const BOAT = { x0: 38, speed: 3.9 };
function boatX(t) { return BOAT.x0 + BOAT.speed * t; }
function updateWater(t) {
  const m = WATER.mesh.instanceMatrix.array, c = WATER.mesh.instanceColor.array;
  const bx = boatX(t), bz = riverCenterZ(bx);
  const deep = [0.03, 0.17, 0.27], light = [0.10, 0.36, 0.46];
  for (let i = 0; i < WATER.cells.length; i++) {
    const [x, z] = WATER.cells[i];
    const a = Math.sin(x * 0.35 + t * 1.6 + z * 0.21) * 0.5 + Math.sin(z * 0.5 - t * 1.25 + x * 0.1) * 0.5;
    const b = vn2(x * 0.25 + t * 0.55, z * 0.25 - t * 0.35, 3);
    let wake = 0;
    const dx = x + 0.5 - bx, dz = z + 0.5 - bz;
    if (dx < 4 && dx > -34) { const spread = 1.5 + Math.max(0, -dx) * 0.25; const q = Math.abs(dz) / spread; if (q < 1.2) wake = (1 - q / 1.2) * (dx > 0 ? (1 - dx / 4) : Math.exp(dx / 18)); }
    const bob = a * 0.12 + wake * 0.12 * Math.sin(dx * 1.2 - t * 6);
    const o = i * 16;
    m[o] = 1; m[o + 1] = 0; m[o + 2] = 0; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = 1; m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = 0; m[o + 9] = 0; m[o + 10] = 1; m[o + 11] = 0;
    m[o + 12] = x + 0.5; m[o + 13] = -2.5 + bob; m[o + 14] = z + 0.5; m[o + 15] = 1;
    const k = clamp(0.35 + a * 0.28 + b * 0.55, 0, 1);
    let r = lerp(deep[0], light[0], k), g = lerp(deep[1], light[1], k), bl = lerp(deep[2], light[2], k);
    // glints
    const gl = Math.max(0, Math.sin(x * 1.7 + z * 2.3 + t * 3.1) * Math.sin(x * 0.9 - z * 1.3 - t * 2.3)) ** 6;
    r += gl * 0.5; g += gl * 0.45; bl += gl * 0.4;
    if (wake > 0.2) { const f = wake * 0.9; r = lerp(r, 0.85, f); g = lerp(g, 0.9, f); bl = lerp(bl, 0.92, f); }
    c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = bl;
  }
  WATER.mesh.instanceMatrix.needsUpdate = true; WATER.mesh.instanceColor.needsUpdate = true;
}
UPDATERS.push(updateWater);

// ---------------------------------------------------------------- waterfalls over the island rim
function drawWaterfalls(t) {
  for (let e = 0; e < WATER.edge.length; e++) {
    const [x, z] = WATER.edge[e];
    for (let d = 0; d < 7; d++) {
      const per = 2.6, off = ihash(e, d, 1, 5) * per;
      const age = ((t + off + d * per / 7) % per + per) % per;
      const u = age / per;
      const fall = 0.5 * 13 * age * age;
      // push outward from the island centre
      const ox = x - 0, oz = z - ISL.cz; const ol = Math.hypot(ox / ISL.rx, oz / ISL.rz) || 1;
      const out = age * 0.55;
      const px = x + 0.5 + (ox / ISL.rx) / ol * out + (ihash(e, d, 2, 6) - 0.5) * 0.8;
      const pz = z + 0.5 + (oz / ISL.rz) / ol * out + (ihash(e, d, 3, 6) - 0.5) * 0.8;
      const py = -2.2 - fall;
      if (py < -62) continue;
      const s = (1.0 - 0.5 * u) * (1 - sstep(0.85, 1, u));
      boxAt(POOL, px, py, pz, s * 0.85, s * 2.2, s * 0.85, mixHex(0xe6f4fa, 0xa8cde0, ihash(e, d, 4, 1)), 0, 1.12);
    }
  }
  // mist where the falls dissolve
  const seen = new Set();
  for (let e = 0; e < WATER.edge.length; e += 3) {
    const [x, z] = WATER.edge[e];
    for (let k = 0; k < 3; k++) {
      const per = 4, age = (((t + ihash(e, k, 9, 2) * per) % per) + per) % per, u = age / per;
      const ox = x - 0, oz = z - ISL.cz; const ol = Math.hypot(ox / ISL.rx, oz / ISL.rz) || 1;
      const px = x + 0.5 + (ox / ISL.rx) / ol * (6 + u * 6), pz = z + 0.5 + (oz / ISL.rz) / ol * (6 + u * 6);
      const s = (0.9 + u * 2.6) * (1 - sstep(0.55, 1, u));
      boxAt(POOL, px, -49 - u * 5, pz, s, s * 0.7, s, 0xe2ecf2, ihash(e, k, 5, 5) * 6, 1.0);
    }
  }
}
UPDATERS.push(drawWaterfalls);

// ---------------------------------------------------------------- smoke / steam puffs
const SMOKE = [];
function addSmoke(o) { SMOKE.push(Object.assign({ rate: 2, life: 4, rise: 1.6, wind: [0.5, -0.25], s0: 0.7, s1: 2.6, c0: 0x6a6a6e, c1: 0xb8b4b0, jit: 0.4, glow: false, id: SMOKE.length }, o)); }
function drawSmoke(t) {
  for (const s of SMOKE) {
    const kmin = Math.ceil((t - s.life) * s.rate), kmax = Math.floor(t * s.rate);
    for (let k = kmin; k <= kmax; k++) {
      const ts = k / s.rate, age = t - ts, u = age / s.life;
      if (u < 0 || u > 1) continue;
      const h1 = ihash(k, s.id, 1, 9) - 0.5, h2 = ihash(k, s.id, 2, 9) - 0.5, h3 = ihash(k, s.id, 3, 9);
      const rise = s.rise * age * (1 - 0.25 * u);
      let px = s.x + s.wind[0] * age + h1 * s.jit * (1 + age * 0.5);
      let pz = s.z + s.wind[1] * age + h2 * s.jit * (1 + age * 0.5);
      let py = s.y + rise;
      if (s.follow) { const o = s.follow(ts); px += o[0]; pz += o[1]; py += o[2] || 0; }
      const size = lerp(s.s0, s.s1, Math.sqrt(u)) * (1 - sstep(0.72, 1, u) * 0.95);
      const col = mixHex(s.c0, s.c1, sstep(0, 0.8, u));
      boxAt(POOL, px, py, pz, size, size * (0.8 + 0.3 * h3), size, col, h3 * 6, 1.1);
    }
  }
}
UPDATERS.push(drawSmoke);

// ---------------------------------------------------------------- voxel clouds
const CLOUDS = [];
function makeCloud(cx, cy, cz, sz, vx, seed) {
  const r = mulberry32(seed);
  const boxes = [];
  const n = 26 + Math.floor(r() * 16);
  for (let i = 0, tries = 0; i < n && tries < 400; tries++) {
    const u = (r() - 0.5) * 2, v = (r() - 0.5) * 2;
    const d = Math.hypot(u, v * 1.5); if (d > 1) continue;
    const h = (1 - d * d) * 11 * sz * (0.45 + r() * 0.7) + 2.5 * sz;
    const w = (5 + r() * 5) * sz;
    boxes.push([u * 17 * sz, h * 0.5, v * 8 * sz, w, h, w * (0.8 + r() * 0.5), clamp(h / (11 * sz), 0, 1)]);
    i++;
  }
  CLOUDS.push({ cx, cy, cz, vx, boxes });
}
{
  const r = mulberry32(2024);
  const spots = [[-235, -86, 90, 1.2], [-140, -100, 170, 1.2], [20, -108, 200, 1.4], [175, -92, 130, 1.2], [260, -78, 30, 1.3], [-270, -64, -30, 1.2], [-70, -94, -100, 1.3], [120, -102, -130, 1.2],
    [-300, 0, -150, 1.5], [-200, 40, -200, 1.4], [260, 20, -200, 1.5], [330, -30, 60, 1.3], [-320, -30, 80, 1.3], [-40, -118, 70, 1.5],
    [-205, 6, 10, 1.1], [215, -6, 30, 1.2], [-232, -52, 110, 1.2], [250, -56, 100, 1.2], [-180, 70, -80, 1.1], [190, 62, -60, 1.2]];
  spots.forEach((s, i) => makeCloud(s[0], s[1], s[2], s[3], 0.8 + r() * 1.1, 500 + i * 13));
}
function drawClouds(t) {
  for (const c of CLOUDS) {
    for (const b of c.boxes) {
      const x = c.cx + c.vx * t + b[0], y = c.cy + b[1], z = c.cz + b[2];
      rootMat(M1, x, y, z, 0); M2.makeScale(b[3], b[4], b[5]); M1.multiply(M2);
      POOL_CLOUD.push(M1, mixHex(0xc9bfd0, 0xfff6ea, Math.pow(b[6], 0.7)), 1.12);
    }
  }
}
UPDATERS.push(drawClouds);

// ---------------------------------------------------------------- pool housekeeping (must be first/last in UPDATERS order)
function beginPools() { POOL.begin(); POOL_GLOW.begin(); POOL_CLOUD.begin(); }
function endPools() { POOL.end(); POOL_GLOW.end(); POOL_CLOUD.end(); }
UPDATERS.unshift(beginPools);

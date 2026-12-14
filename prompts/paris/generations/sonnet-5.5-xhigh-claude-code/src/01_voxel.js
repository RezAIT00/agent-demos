// ---------------------------------------------------------------- rounded voxel geometry
function makeBevelBox(r = 0.09) {
  const h = 0.5 - r, co = [-0.5, -h, h, 0.5];
  const P = [], N = [], I = [];
  let base = 0;
  for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
    const b = (a + 1) % 3, c = (a + 2) % 3;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const v = [0, 0, 0]; v[a] = 0.5 * s; v[b] = co[i]; v[c] = co[j];
      const cl = v.map((x) => clamp(x, -h, h));
      const d = [v[0] - cl[0], v[1] - cl[1], v[2] - cl[2]];
      const l = Math.hypot(d[0], d[1], d[2]);
      const n = [d[0] / l, d[1] / l, d[2] / l];
      P.push(cl[0] + n[0] * r, cl[1] + n[1] * r, cl[2] + n[2] * r);
      N.push(n[0], n[1], n[2]);
    }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const i00 = base + i * 4 + j, i10 = base + (i + 1) * 4 + j, i01 = base + i * 4 + j + 1, i11 = base + (i + 1) * 4 + j + 1;
      if (s > 0) I.push(i00, i10, i11, i00, i11, i01); else I.push(i00, i11, i10, i00, i01, i11);
    }
    base += 16;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  g.computeBoundingSphere();
  return g;
}
const BEVEL_GEO = makeBevelBox(0.09);
const BEVEL_GEO_SOFT = makeBevelBox(0.16);

// ---------------------------------------------------------------- dense voxel grid
class Grid {
  constructor(size, ox, oy, oz, minX, minY, minZ, nx, ny, nz) {
    this.size = size; this.ox = ox; this.oy = oy; this.oz = oz;
    this.minX = minX; this.minY = minY; this.minZ = minZ;
    this.nx = nx; this.ny = ny; this.nz = nz;
    this.d = new Uint32Array(nx * ny * nz);
  }
  inb(x, y, z) { x -= this.minX; y -= this.minY; z -= this.minZ; return x >= 0 && y >= 0 && z >= 0 && x < this.nx && y < this.ny && z < this.nz; }
  idx(x, y, z) { return ((y - this.minY) * this.nz + (z - this.minZ)) * this.nx + (x - this.minX); }
  set(x, y, z, hex) { if (this.inb(x, y, z)) this.d[this.idx(x, y, z)] = (hex | 0x1000000) >>> 0; }
  get(x, y, z) { return this.inb(x, y, z) ? this.d[this.idx(x, y, z)] : 0; }
  has(x, y, z) { return this.inb(x, y, z) && this.d[this.idx(x, y, z)] !== 0; }
  clear(x, y, z) { if (this.inb(x, y, z)) this.d[this.idx(x, y, z)] = 0; }
  box(x0, y0, z0, x1, y1, z1, hex) { // inclusive
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, typeof hex === 'function' ? hex(x, y, z) : hex);
  }
  // world -> cell
  cx(wx) { return Math.floor((wx - this.ox) / this.size); }
  cy(wy) { return Math.floor((wy - this.oy) / this.size); }
  cz(wz) { return Math.floor((wz - this.oz) / this.size); }
}

const _NB = [];
for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
  if (!dx && !dy && !dz) continue;
  const l = Math.hypot(dx, dy, dz);
  _NB.push([dx, dy, dz, dx / l, dy / l, dz / l]);
}

// Turn exposed voxels into instance data, with baked directional occlusion.
function gridToInstances(g, aoStrength = 0.62, jitter = 0.05) {
  const { nx, ny, nz, d, size } = g;
  const M = [], C = [];
  const at = (x, y, z) => (x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz && d[(y * nz + z) * nx + x] !== 0);
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const v = d[(y * nz + z) * nx + x];
    if (!v) continue;
    let ex = 0, ey = 0, ez = 0;
    if (!at(x - 1, y, z)) ex -= 1;
    if (!at(x + 1, y, z)) ex += 1;
    if (!at(x, y - 1, z)) ey -= 1;
    if (!at(x, y + 1, z)) ey += 1;
    if (!at(x, y, z - 1)) ez -= 1;
    if (!at(x, y, z + 1)) ez += 1;
    // fully hidden, or a thin sheet exposed on both sides (no net normal) is still drawn
    const exposed = (!at(x - 1, y, z)) || (!at(x + 1, y, z)) || (!at(x, y - 1, z)) || (!at(x, y + 1, z)) || (!at(x, y, z - 1)) || (!at(x, y, z + 1));
    if (!exposed) continue;
    let ao = 1;
    const nl = Math.hypot(ex, ey, ez);
    if (nl > 0.01) {
      const nxn = ex / nl, nyn = ey / nl, nzn = ez / nl;
      let occ = 0, wsum = 0;
      for (let k = 0; k < 26; k++) {
        const nb = _NB[k];
        const w = nb[3] * nxn + nb[4] * nyn + nb[5] * nzn;
        if (w <= 0.05) continue;
        wsum += w;
        if (at(x + nb[0], y + nb[1], z + nb[2])) occ += w;
      }
      ao = 1 - aoStrength * (wsum > 0 ? occ / wsum : 0);
    }
    const j = 1 + (ihash(x + g.minX, y + g.minY, z + g.minZ, 11) - 0.5) * 2 * jitter;
    const f = ao * j;
    const r = SRGB_LUT[(v >> 16) & 255] * f, gg = SRGB_LUT[(v >> 8) & 255] * f, b = SRGB_LUT[v & 255] * f;
    C.push(r, gg, b);
    M.push(g.ox + (x + g.minX + 0.5) * size, g.oy + (y + g.minY + 0.5) * size, g.oz + (z + g.minZ + 0.5) * size);
  }
  return { n: C.length / 3, pos: M, col: C, size };
}
function instancesToMesh(data, material, geo = BEVEL_GEO, opts = {}) {
  const n = data.n;
  const mesh = new THREE.InstancedMesh(geo, material, n);
  const arr = mesh.instanceMatrix.array;
  const s = data.size;
  for (let i = 0; i < n; i++) {
    const o = i * 16;
    arr[o] = s; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
    arr[o + 4] = 0; arr[o + 5] = s; arr[o + 6] = 0; arr[o + 7] = 0;
    arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = s; arr[o + 11] = 0;
    arr[o + 12] = data.pos[i * 3]; arr[o + 13] = data.pos[i * 3 + 1]; arr[o + 14] = data.pos[i * 3 + 2]; arr[o + 15] = 1;
  }
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(data.col), 3);
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = opts.cast !== false; mesh.receiveShadow = opts.receive !== false;
  mesh.frustumCulled = false;
  return mesh;
}
function gridToMesh(g, material, aoStrength, jitter, geo) {
  return instancesToMesh(gridToInstances(g, aoStrength, jitter), material, geo);
}

// ---------------------------------------------------------------- dynamic box pool (animated parts)
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
class DynPool {
  constructor(max, material, opts = {}) {
    this.max = max; this.n = 0;
    this.mesh = new THREE.InstancedMesh(opts.geo || BEVEL_GEO, material, max);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = opts.cast !== false; this.mesh.receiveShadow = opts.receive !== false;
    this.mesh.count = 0;
    this.m = this.mesh.instanceMatrix.array; this.c = this.mesh.instanceColor.array;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  begin() { this.n = 0; }
  // push a 4x4 matrix (already includes scale) with sRGB hex colour (scaled by k) or raw linear rgb
  push(mat, hex, k = 1) {
    if (this.n >= this.max) return;
    const o = this.n * 16; const e = mat.elements;
    for (let i = 0; i < 16; i++) this.m[o + i] = e[i];
    const c = this.n * 3;
    this.c[c] = SRGB_LUT[(hex >> 16) & 255] * k; this.c[c + 1] = SRGB_LUT[(hex >> 8) & 255] * k; this.c[c + 2] = SRGB_LUT[hex & 255] * k;
    this.n++;
  }
  pushRGB(mat, r, g, b) {
    if (this.n >= this.max) return;
    const o = this.n * 16; const e = mat.elements;
    for (let i = 0; i < 16; i++) this.m[o + i] = e[i];
    const c = this.n * 3; this.c[c] = r; this.c[c + 1] = g; this.c[c + 2] = b; this.n++;
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}

// Part helper: world matrix = parent * T(pos) * R(euler) * T(pivotOffset) * S(size)
const _lm = new THREE.Matrix4(), _lm2 = new THREE.Matrix4(), _pm = new THREE.Matrix4();
function partMat(out, parent, px, py, pz, rx, ry, rz, ox, oy, oz, sx, sy, sz) {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
  _v.set(px, py, pz);
  _lm.compose(_v, _q, _s.set(1, 1, 1));
  _lm2.makeTranslation(ox, oy, oz);
  _pm.makeScale(sx, sy, sz);
  out.copy(parent).multiply(_lm).multiply(_lm2).multiply(_pm);
  return out;
}
function rootMat(out, x, y, z, yaw, pitch = 0, roll = 0, s = 1) {
  _e.set(pitch, yaw, roll, 'YXZ'); _q.setFromEuler(_e);
  out.compose(_v.set(x, y, z), _q, _s.set(s, s, s));
  return out;
}

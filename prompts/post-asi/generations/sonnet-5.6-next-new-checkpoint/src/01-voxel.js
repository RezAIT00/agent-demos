// ───────────────────────── voxel engine: palette, grids, mesher, materials ─────────────────────────
const PAL = [null];
const PALKEY = new Map();
// col(hex, {b:'matte'|'gloss'|'metal'|'glow', i:intensity, j:jitter})
function col(hex, opt) {
  const b = opt?.b || 'matte';
  const i = opt?.i ?? (b === 'glow' ? 3 : 1);
  const j = opt?.j ?? (b === 'glow' ? 0 : b === 'matte' ? 0.075 : 0.03);
  const key = hex + '|' + b + '|' + i + '|' + j;
  let id = PALKEY.get(key);
  if (id === undefined) {
    const c = new THREE.Color(hex);
    id = PAL.length;
    PAL.push({ r: c.r * i, g: c.g * i, b: c.b * i, bucket: b, j });
    PALKEY.set(key, id);
  }
  return id;
}
const glow = (hex, i = 3) => col(hex, { b: 'glow', i });
const gloss = (hex, j) => col(hex, { b: 'gloss', j });
const metal = (hex, j) => col(hex, { b: 'metal', j });

// shared shape helpers for dense and sparse voxel containers
class Vox {
  box(x0, y0, z0, x1, y1, z1, c) {
    for (let y = Math.round(y0); y < Math.round(y1); y++)
      for (let z = Math.round(z0); z < Math.round(z1); z++)
        for (let x = Math.round(x0); x < Math.round(x1); x++) this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c);
  }
  ellipsoid(cx, cy, cz, rx, ry, rz, c) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++)
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, dz = (z + 0.5 - cz) / rz;
          if (dx * dx + dy * dy + dz * dz <= 1) this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c);
        }
  }
  sphere(cx, cy, cz, r, c) { this.ellipsoid(cx, cy, cz, r, r, r, c); }
  // vertical cylinder / ring: voxels with rin < dist <= r
  cyl(cx, cz, r, y0, y1, c, rin = -1) {
    for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        if (d <= r && d > rin) for (let y = Math.round(y0); y < Math.round(y1); y++) this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c);
      }
  }
  // swept sphere along a segment
  line(a, b, ra, c, rb = ra) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(1, Math.ceil(len / 0.5));
    for (let i = 0; i <= n; i++) {
      const t = i / n, r = lerp(ra, rb, t);
      const x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), z = lerp(a[2], b[2], t);
      if (r <= 0.6) this.set(Math.floor(x), Math.floor(y), Math.floor(z), typeof c === 'function' ? c(x, y, z) : c);
      else this.sphere(x, y, z, r, c);
    }
  }
  tube(points, r0, r1, c) {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      this.line([a.x, a.y, a.z], [b.x, b.y, b.z], lerp(r0, r1, i / (points.length - 1)), c, lerp(r0, r1, (i + 1) / (points.length - 1)));
    }
  }
}

class Grid extends Vox {
  constructor(x0, y0, z0, x1, y1, z1) {
    super();
    this.x0 = x0; this.y0 = y0; this.z0 = z0;
    this.nx = x1 - x0; this.ny = y1 - y0; this.nz = z1 - z0;
    this.d = new Uint16Array(this.nx * this.ny * this.nz);
  }
  set(x, y, z, c) {
    x = Math.floor(x) - this.x0; y = Math.floor(y) - this.y0; z = Math.floor(z) - this.z0;
    if (x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz) return;
    this.d[x + this.nx * (z + this.nz * y)] = c;
  }
  get(x, y, z) {
    x = Math.floor(x) - this.x0; y = Math.floor(y) - this.y0; z = Math.floor(z) - this.z0;
    if (x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz) return 0;
    return this.d[x + this.nx * (z + this.nz * y)];
  }
  forEach(fn) {
    const { nx, ny, nz, d } = this;
    let i = 0;
    for (let y = 0; y < ny; y++)
      for (let z = 0; z < nz; z++)
        for (let x = 0; x < nx; x++, i++) if (d[i] !== 0) fn(x + this.x0, y + this.y0, z + this.z0, d[i]);
  }
}

const KO = 1024, KS = 2048;
class VModel extends Vox {
  constructor() { super(); this.m = new Map(); }
  static key(x, y, z) { return (x + KO) + KS * ((y + KO) + KS * (z + KO)); }
  set(x, y, z, c) {
    const k = VModel.key(Math.floor(x), Math.floor(y), Math.floor(z));
    if (c === 0) this.m.delete(k); else this.m.set(k, c);
  }
  get(x, y, z) { return this.m.get(VModel.key(Math.floor(x), Math.floor(y), Math.floor(z))) || 0; }
  forEach(fn) {
    for (const [k, c] of this.m) {
      const x = (k % KS) - KO, y = (Math.floor(k / KS) % KS) - KO, z = Math.floor(k / (KS * KS)) - KO;
      fn(x, y, z, c);
    }
  }
}

class GeoBuilder {
  constructor() {
    this.n = 0; this.cap = 4096;
    this.pos = new Float32Array(this.cap * 3); this.nor = new Float32Array(this.cap * 3);
    this.col = new Float32Array(this.cap * 3); this.ao = new Float32Array(this.cap);
    this.idx = [];
  }
  grow() {
    const c = this.cap * 2;
    const g = (a, k) => { const b = new Float32Array(c * k); b.set(a); return b; };
    this.pos = g(this.pos, 3); this.nor = g(this.nor, 3); this.col = g(this.col, 3); this.ao = g(this.ao, 1);
    this.cap = c;
  }
  vert(px, py, pz, nx, ny, nz, r, g, b, ao) {
    if (this.n >= this.cap) this.grow();
    const i = this.n * 3;
    this.pos[i] = px; this.pos[i + 1] = py; this.pos[i + 2] = pz;
    this.nor[i] = nx; this.nor[i + 1] = ny; this.nor[i + 2] = nz;
    this.col[i] = r; this.col[i + 1] = g; this.col[i + 2] = b;
    this.ao[this.n] = ao;
    return this.n++;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, this.n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, this.n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, this.n * 3), 3));
    g.setAttribute('ao', new THREE.BufferAttribute(this.ao.slice(0, this.n), 1));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx), 1));
    g.computeBoundingSphere();
    return g;
  }
}

const FACES = [
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
];
for (const f of FACES) {
  const dirs = [f.n.slice()];
  const add = (a) => { const l = Math.hypot(...a) || 1; dirs.push(a.map((q) => q / l)); };
  for (const [su, sv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add([0, 1, 2].map((k) => f.n[k] + su * f.u[k] + sv * f.v[k]));
  if (f.n[1] === 0) add([f.n[0], 1.2, f.n[2]]);
  f.dirs = dirs;
}
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const AO_LUT = [0.46, 0.66, 0.83, 1.0];

// mesh a voxel container into per-bucket geometries
function meshVox(src, { scale = 1, origin = [0, 0, 0], skyAO = false, jitterSeed = 0 } = {}) {
  const builders = {};
  const get = (x, y, z) => src.get(x, y, z);
  const ao4 = [0, 0, 0, 0];
  src.forEach((x, y, z, c) => {
    const p = PAL[c];
    let jit = 1;
    if (p.j) jit = 1 + (hash3(x + jitterSeed, y, z) - 0.5) * 2 * p.j;
    for (let fi = 0; fi < 6; fi++) {
      const f = FACES[fi];
      const n = f.n, u = f.u, v = f.v;
      const ax = x + n[0], ay = y + n[1], az = z + n[2];
      if (get(ax, ay, az)) continue;
      let b = builders[p.bucket];
      if (!b) b = builders[p.bucket] = new GeoBuilder();
      const isGlow = p.bucket === 'glow';
      let sky = 1;
      if (skyAO && !isGlow) {
        let occ = 0;
        const cx = x + 0.5 + n[0] * 0.55, cy = y + 0.5 + n[1] * 0.55, cz = z + 0.5 + n[2] * 0.55;
        for (const d of f.dirs) {
          for (let s = 1; s <= 4; s++) {
            const t = s === 1 ? 1.5 : s === 2 ? 3 : s === 3 ? 5.5 : 9;
            if (get(Math.floor(cx + d[0] * t), Math.floor(cy + d[1] * t), Math.floor(cz + d[2] * t))) { occ += 1 - (s - 1) * 0.21; break; }
          }
        }
        sky = 1 - 0.46 * (occ / f.dirs.length);
      }
      for (let k = 0; k < 4; k++) {
        if (isGlow) { ao4[k] = 3; continue; }
        const su = CORNERS[k][0], sv = CORNERS[k][1];
        const s1 = get(ax + su * u[0], ay + su * u[1], az + su * u[2]) ? 1 : 0;
        const s2 = get(ax + sv * v[0], ay + sv * v[1], az + sv * v[2]) ? 1 : 0;
        const cr = get(ax + su * u[0] + sv * v[0], ay + su * u[1] + sv * v[1], az + su * u[2] + sv * v[2]) ? 1 : 0;
        ao4[k] = s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
      }
      const base = b.n;
      for (let k = 0; k < 4; k++) {
        const su = CORNERS[k][0], sv = CORNERS[k][1];
        const px = origin[0] + (x + 0.5 + 0.5 * (n[0] + su * u[0] + sv * v[0])) * scale;
        const py = origin[1] + (y + 0.5 + 0.5 * (n[1] + su * u[1] + sv * v[1])) * scale;
        const pz = origin[2] + (z + 0.5 + 0.5 * (n[2] + su * u[2] + sv * v[2])) * scale;
        b.vert(px, py, pz, n[0], n[1], n[2], p.r * jit, p.g * jit, p.b * jit, AO_LUT[ao4[k]] * sky);
      }
      if (ao4[0] + ao4[2] >= ao4[1] + ao4[3]) b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else b.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    }
  });
  return Object.entries(builders).map(([bucket, b]) => ({ bucket, geo: b.geometry() }));
}

// ── materials ──
function patchAO(mat, extra) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float ao;\nvarying float vAO;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = ao;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAO;')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= vAO;
        reflectedLight.indirectSpecular *= vAO;
        reflectedLight.directDiffuse *= mix(1.0, vAO, 0.4);
        reflectedLight.directSpecular *= vAO;`);
    extra?.(sh);
  };
  return mat;
}
const MAT = {
  matte: patchAO(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, envMapIntensity: 0.55 })),
  gloss: patchAO(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.02, envMapIntensity: 0.75 })),
  metal: patchAO(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.88, envMapIntensity: 1.25 })),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  ceramic: patchAO(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.0, emissive: 0x2a2724, envMapIntensity: 0.9 })),
};

const SCENE = new THREE.Scene();

function voxMesh(parts, { cast = true, receive = true, parent = SCENE } = {}) {
  const g = new THREE.Group();
  for (const { bucket, geo } of parts) {
    const m = new THREE.Mesh(geo, MAT[bucket]);
    m.castShadow = cast && bucket !== 'glow';
    m.receiveShadow = receive && bucket !== 'glow';
    g.add(m);
  }
  parent.add(g);
  return g;
}
const modelMesh = (model, scale, opts = {}) => voxMesh(meshVox(model, { scale, origin: opts.origin || [0, 0, 0] }), opts);

// instanced voxel model: one InstancedMesh per material bucket, sharing transforms
class Inst {
  constructor(model, scale, count, { cast = true, receive = true, parent = SCENE, tint = false, origin = [0, 0, 0] } = {}) {
    const parts = model instanceof THREE.BufferGeometry ? [{ bucket: 'matte', geo: model }] : meshVox(model, { scale, origin });
    this.count = count;
    this.meshes = parts.map(({ bucket, geo }) => {
      const im = new THREE.InstancedMesh(geo, MAT[bucket], count);
      im.castShadow = cast && bucket !== 'glow';
      im.receiveShadow = receive && bucket !== 'glow';
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (tint) {
        im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
      }
      parent.add(im);
      return im;
    });
  }
  set(i, matrix) { for (const m of this.meshes) m.setMatrixAt(i, matrix); }
  put(i, x, y, z, ry, rx, rz, sx, sy, sz) { this.set(i, composeM(x, y, z, ry, rx, rz, sx, sy, sz)); }
  tint(i, color) { for (const m of this.meshes) m.setColorAt(i, color); }
  commit() { for (const m of this.meshes) m.instanceMatrix.needsUpdate = true; }
  commitColor() { for (const m of this.meshes) if (m.instanceColor) m.instanceColor.needsUpdate = true; }
}
const ZERO_M = new THREE.Matrix4().makeScale(0, 0, 0);

// a simple voxel cube geometry with the attributes our materials expect
function cubeGeo(size = 1, color = [1, 1, 1]) {
  const m = new VModel(); const id = col('#ffffff', { j: 0 });
  m.set(0, 0, 0, id);
  const g = meshVox(m, { scale: size, origin: [-size / 2, -size / 2, -size / 2] })[0].geo;
  const c = g.attributes.color.array;
  for (let i = 0; i < c.length; i += 3) { c[i] = color[0]; c[i + 1] = color[1]; c[i + 2] = color[2]; }
  return g;
}
function instancedCubes(count, size, material, { parent = SCENE, cast = false, color = true } = {}) {
  const im = new THREE.InstancedMesh(cubeGeo(size), material, count);
  im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = false;
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (color) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
  parent.add(im);
  return im;
}
const GLOWMAT_I = new THREE.MeshBasicMaterial({ vertexColors: true }); // instanced emissive (HDR instance colors)
const _c = new THREE.Color();
const hdr = (hex, i = 1) => new THREE.Color(hex).multiplyScalar(i);

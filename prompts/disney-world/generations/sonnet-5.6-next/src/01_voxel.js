// ───────────────────────────── voxel engine ─────────────────────────────
// material ids (stored in the top byte of every voxel)
const M = {
  MATTE: 0, FOLIAGE: 1, LAMP: 2, WINDOW: 3, GOLD: 4, METAL: 5, GLASS: 6,
  SOFT: 7, FLICKER: 8, HOT: 9, TINT: 10, GLOSS: 11, NEON: 12, GHOST: 13,
};

const CS = 32;
const ckey = (cx, cy, cz) => (cx + 512) + (cy + 512) * 1024 + (cz + 512) * 1048576;

class Vox {
  constructor(scale = 1) {
    this.s = scale;
    this.chunks = new Map();
    this._k = -1; this._c = null;
  }
  _chunk(cx, cy, cz, create) {
    const k = ckey(cx, cy, cz);
    if (k === this._k) return this._c;
    let c = this.chunks.get(k);
    if (!c) {
      if (!create) return null;
      c = { cx, cy, cz, d: new Uint32Array(CS * CS * CS) };
      this.chunks.set(k, c);
    }
    this._k = k; this._c = c;
    return c;
  }
  set(x, y, z, col, m = 0) {
    const c = this._chunk(x >> 5, y >> 5, z >> 5, true);
    c.d[(x & 31) | ((z & 31) << 5) | ((y & 31) << 10)] = ((m << 24) | (col || 0x010101)) >>> 0;
  }
  get(x, y, z) {
    const c = this._chunk(x >> 5, y >> 5, z >> 5, false);
    return c ? c.d[(x & 31) | ((z & 31) << 5) | ((y & 31) << 10)] : 0;
  }
  del(x, y, z) {
    const c = this._chunk(x >> 5, y >> 5, z >> 5, false);
    if (c) c.d[(x & 31) | ((z & 31) << 5) | ((y & 31) << 10)] = 0;
  }
  // set with colour value or colour function; null from the function skips the voxel
  put(x, y, z, col, m = 0) {
    if (typeof col === 'function') {
      const v = col(x, y, z);
      if (v === null || v === undefined) return;
      this.set(x, y, z, v, m);
    } else this.set(x, y, z, col, m);
  }
  // recolour only if solid
  paint(x, y, z, col, m = 0) { if (this.get(x, y, z)) this.put(x, y, z, col, m); }

  // half-open box [x0,x1) [y0,y1) [z0,z1)
  box(x0, y0, z0, x1, y1, z1, col, m = 0) {
    x0 = Math.round(x0); y0 = Math.round(y0); z0 = Math.round(z0);
    x1 = Math.round(x1); y1 = Math.round(y1); z1 = Math.round(z1);
    for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) this.put(x, y, z, col, m);
  }
  carve(x0, y0, z0, x1, y1, z1) {
    for (let y = Math.round(y0); y < Math.round(y1); y++)
      for (let z = Math.round(z0); z < Math.round(z1); z++)
        for (let x = Math.round(x0); x < Math.round(x1); x++) this.del(x, y, z);
  }
  // single voxel at float coordinates
  dot(x, y, z, col, m = 0) { this.put(Math.floor(x), Math.floor(y), Math.floor(z), col, m); }

  // vertical cylinder / tube centred on (cx,cz) in continuous voxel coordinates
  cyl(cx, cz, y0, y1, r, col, m = 0, rIn = -1) {
    const R = r * r, Ri = rIn > 0 ? rIn * rIn : -1;
    for (let z = Math.floor(cz - r - 1); z <= Math.ceil(cz + r); z++)
      for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r); x++) {
        const dx = x + 0.5 - cx, dz = z + 0.5 - cz, d = dx * dx + dz * dz;
        if (d > R || d <= Ri) continue;
        for (let y = Math.round(y0); y < Math.round(y1); y++) this.put(x, y, z, col, m);
      }
  }
  ecyl(cx, cz, y0, y1, rx, rz, col, m = 0, inner = 0) {
    for (let z = Math.floor(cz - rz - 1); z <= Math.ceil(cz + rz); z++)
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dz = (z + 0.5 - cz) / rz, d = dx * dx + dz * dz;
        if (d > 1 || d < inner * inner) continue;
        for (let y = Math.round(y0); y < Math.round(y1); y++) this.put(x, y, z, col, m);
      }
  }
  // cone / frustum from radius r0 at y0 to radius r1 at y1
  cone(cx, cz, y0, y1, r0, r1, col, m = 0) {
    y0 = Math.round(y0); y1 = Math.round(y1);
    const n = y1 - y0;
    for (let i = 0; i < n; i++) {
      const r = r0 + (r1 - r0) * (n <= 1 ? 0 : i / (n - 1));
      this.cyl(cx, cz, y0 + i, y0 + i + 1, Math.max(r, 0.72), col, m);
    }
  }
  ellipsoid(cx, cy, cz, rx, ry, rz, col, m = 0, noise = 0, nf = 0.35) {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry); y++)
      for (let z = Math.floor(cz - rz - 1); z <= Math.ceil(cz + rz); z++)
        for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx); x++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, dz = (z + 0.5 - cz) / rz;
          let d = dx * dx + dy * dy + dz * dz;
          if (noise) d += (vnoise3(x * nf, y * nf, z * nf) - 0.5) * noise;
          if (d <= 1) this.put(x, y, z, col, m);
        }
  }
  sphere(cx, cy, cz, r, col, m = 0) { this.ellipsoid(cx, cy, cz, r, r, r, col, m); }
  // tapered capsule between two points
  capsule(a, b, r0, r1, col, m = 0) {
    const [ax, ay, az] = a, [bx, by, bz] = b;
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const L2 = dx * dx + dy * dy + dz * dz || 1;
    const R = Math.max(r0, r1) + 1;
    for (let y = Math.floor(Math.min(ay, by) - R); y <= Math.ceil(Math.max(ay, by) + R); y++)
      for (let z = Math.floor(Math.min(az, bz) - R); z <= Math.ceil(Math.max(az, bz) + R); z++)
        for (let x = Math.floor(Math.min(ax, bx) - R); x <= Math.ceil(Math.max(ax, bx) + R); x++) {
          const px = x + 0.5 - ax, py = y + 0.5 - ay, pz = z + 0.5 - az;
          const h = clamp((px * dx + py * dy + pz * dz) / L2, 0, 1);
          const ex = px - dx * h, ey = py - dy * h, ez = pz - dz * h;
          const r = r0 + (r1 - r0) * h;
          if (ex * ex + ey * ey + ez * ez <= r * r) this.put(x, y, z, col, m);
        }
  }
  // thin 1-voxel line
  line(a, b, col, m = 0) {
    const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])) * 1.6) + 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      this.dot(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, col, m);
    }
  }
  // stepped gable roof over rect; ridge runs along 'x' or 'z'
  gable(x0, y0, z0, x1, z1, h, axis, col, m = 0, gableCol = null) {
    for (let i = 0; i < h; i++) {
      const t = i / h;
      if (axis === 'z') {
        const half = (x1 - x0) / 2, c = (x0 + x1) / 2, w = half * (1 - t);
        const a = Math.round(c - w), b = Math.max(Math.round(c + w), a + 1);
        this.box(a, y0 + i, z0, b, y0 + i + 1, z1, col, m);
        if (gableCol !== null && b - a > 3) {
          this.box(a + 1, y0 + i, z0, b - 1, y0 + i + 1, z0 + 1, gableCol);
          this.box(a + 1, y0 + i, z1 - 1, b - 1, y0 + i + 1, z1, gableCol);
        }
      } else {
        const half = (z1 - z0) / 2, c = (z0 + z1) / 2, w = half * (1 - t);
        const a = Math.round(c - w), b = Math.max(Math.round(c + w), a + 1);
        this.box(x0, y0 + i, a, x1, y0 + i + 1, b, col, m);
        if (gableCol !== null && b - a > 3) {
          this.box(x0, y0 + i, a + 1, x0 + 1, y0 + i + 1, b - 1, gableCol);
          this.box(x1 - 1, y0 + i, a + 1, x1, y0 + i + 1, b - 1, gableCol);
        }
      }
    }
  }
  // hip / pyramid roof shrinking on both axes
  hip(x0, y0, z0, x1, z1, h, col, m = 0, topW = 0) {
    for (let i = 0; i < h; i++) {
      const t = i / h;
      const sx = ((x1 - x0 - topW) / 2) * t, sz = ((z1 - z0 - topW) / 2) * t;
      const a = Math.round(x0 + sx), b = Math.max(Math.round(x1 - sx), a + 1);
      const c = Math.round(z0 + sz), d = Math.max(Math.round(z1 - sz), c + 1);
      this.box(a, y0 + i, c, b, y0 + i + 1, d, col, m);
    }
  }
}

// ── meshing ─────────────────────────────────────────────────────────────
class Grow {
  constructor(Type, cap = 1 << 14) { this.a = new Type(cap); this.n = 0; this.T = Type; }
  need(k) {
    if (this.n + k <= this.a.length) return;
    let cap = this.a.length * 2;
    while (cap < this.n + k) cap *= 2;
    const b = new this.T(cap); b.set(this.a.subarray(0, this.n)); this.a = b;
  }
  done() { return this.a.slice(0, this.n); }
}

const PW = CS + 2, PSX = 1, PSZ = PW, PSY = PW * PW;
const STR = [PSX, PSY, PSZ];
const FACE_DEFS = [];
for (let a = 0; a < 3; a++) {
  for (const s of [1, -1]) {
    let u = (a + 1) % 3, v = (a + 2) % 3;
    if (s < 0) { const t = u; u = v; v = t; }
    const n = [0, 0, 0]; n[a] = s;
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([cu, cv]) => {
      const p = [0, 0, 0];
      p[a] = s > 0 ? 1 : 0; p[u] = cu; p[v] = cv;
      const du = (cu ? 1 : -1) * STR[u], dv = (cv ? 1 : -1) * STR[v];
      return { p, du, dv };
    });
    FACE_DEFS.push({ a, s, n, off: s * STR[a], corners });
  }
}
const AO_LUT = [0.43, 0.62, 0.81, 1.0];

// baked point lights (lamps, castle uplights …) in world space
const bakedLights = [];
const LG = 16;
let lightGrid = null;
function addLight(x, y, z, color, radius, intensity = 1) {
  bakedLights.push({ x, y, z, r: radius, cr: ((color >> 16) / 255) * intensity, cg: (((color >> 8) & 255) / 255) * intensity, cb: ((color & 255) / 255) * intensity });
}
function buildLightGrid() {
  lightGrid = new Map();
  for (const L of bakedLights) {
    for (let x = Math.floor((L.x - L.r) / LG); x <= Math.floor((L.x + L.r) / LG); x++)
      for (let y = Math.floor((L.y - L.r) / LG); y <= Math.floor((L.y + L.r) / LG); y++)
        for (let z = Math.floor((L.z - L.r) / LG); z <= Math.floor((L.z + L.r) / LG); z++) {
          const k = ckey(x, y, z);
          let l = lightGrid.get(k);
          if (!l) lightGrid.set(k, (l = []));
          l.push(L);
        }
  }
}
const _lc = [0, 0, 0];
function sampleLights(x, y, z, nx, ny, nz) {
  _lc[0] = _lc[1] = _lc[2] = 0;
  if (!lightGrid) return _lc;
  const l = lightGrid.get(ckey(Math.floor(x / LG), Math.floor(y / LG), Math.floor(z / LG)));
  if (!l) return _lc;
  for (let i = 0; i < l.length; i++) {
    const L = l[i];
    const dx = L.x - x, dy = L.y - y, dz = L.z - z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= L.r * L.r) continue;
    const d = Math.sqrt(d2) || 0.001;
    let f = 1 - d / L.r; f *= f;
    const lam = clamp(((dx * nx + dy * ny + dz * nz) / d) * 0.65 + 0.35, 0, 1);
    f *= lam;
    _lc[0] += L.cr * f; _lc[1] += L.cg * f; _lc[2] += L.cb * f;
  }
  return _lc;
}

// coarse occupancy used for soft large-scale ambient occlusion
function buildDensity(vox) {
  const dens = new Map();
  for (const c of vox.chunks.values()) {
    const g = new Float32Array(512);
    const d = c.d;
    for (let i = 0; i < d.length; i++) {
      if (d[i]) {
        const x = (i & 31) >> 2, z = ((i >> 5) & 31) >> 2, y = (i >> 10) >> 2;
        g[x + z * 8 + y * 64] += 1 / 64;
      }
    }
    dens.set(ckey(c.cx, c.cy, c.cz), g);
  }
  const cell = (x, y, z) => {
    const g = dens.get(ckey(x >> 3, y >> 3, z >> 3));
    return g ? g[(x & 7) + (z & 7) * 8 + (y & 7) * 64] : 0;
  };
  return (px, py, pz) => {
    const fx = px / 4 - 0.5, fy = py / 4 - 0.5, fz = pz / 4 - 0.5;
    const x = Math.floor(fx), y = Math.floor(fy), z = Math.floor(fz);
    const u = fx - x, v = fy - y, w = fz - z;
    const a = lerp(lerp(cell(x, y, z), cell(x + 1, y, z), u), lerp(cell(x, y + 1, z), cell(x + 1, y + 1, z), u), v);
    const b = lerp(lerp(cell(x, y, z + 1), cell(x + 1, y, z + 1), u), lerp(cell(x, y + 1, z + 1), cell(x + 1, y + 1, z + 1), u), v);
    return lerp(a, b, w);
  };
}

let VOXEL_FACES = 0;
/**
 * Build a BufferGeometry (in world units, local to the voxel object) from a Vox.
 * opts.matrix : THREE.Matrix4 placing the mesh in the world (used for baked lights)
 * opts.bake   : apply baked lights + soft AO (static scenery)
 */
function voxGeometry(vox, opts = {}) {
  const bake = !!opts.bake;
  const aoK = opts.aoStrength ?? 1;
  const s = vox.s;
  const origin = opts.origin || [0, 0, 0]; // in voxel units
  const mtx = opts.matrix || null;
  const pos = new Grow(Float32Array), nor = new Grow(Int8Array), col = new Grow(Uint8Array), ex = new Grow(Uint8Array), idx = new Grow(Uint32Array);
  const density = bake ? buildDensity(vox) : null;
  const P = new Uint32Array(PW * PW * PW);
  const ao = [0, 0, 0, 0];
  const wp = new THREE.Vector3(), wn = new THREE.Vector3();
  const nm = mtx ? new THREE.Matrix3().getNormalMatrix(mtx) : null;
  let verts = 0;
  for (const c of vox.chunks.values()) {
    const d = c.d;
    let any = false;
    for (let i = 0; i < d.length; i++) if (d[i]) { any = true; break; }
    if (!any) continue;
    const bx = c.cx * CS, by = c.cy * CS, bz = c.cz * CS;
    // interior copy
    for (let y = 0; y < CS; y++)
      for (let z = 0; z < CS; z++)
        P.set(d.subarray((z << 5) | (y << 10), ((z << 5) | (y << 10)) + CS), 1 + (z + 1) * PSZ + (y + 1) * PSY);
    // shell from neighbours
    for (let y = -1; y <= CS; y++)
      for (let z = -1; z <= CS; z++) {
        const edge = y === -1 || y === CS || z === -1 || z === CS;
        for (let x = -1; x <= CS; x += edge ? 1 : CS + 1) P[x + 1 + (z + 1) * PSZ + (y + 1) * PSY] = vox.get(bx + x, by + y, bz + z);
      }
    for (let y = 0; y < CS; y++)
      for (let z = 0; z < CS; z++) {
        let pi = 1 + (z + 1) * PSZ + (y + 1) * PSY;
        for (let x = 0; x < CS; x++, pi++) {
          const v = P[pi];
          if (!v) continue;
          if (P[pi + 1] && P[pi - 1] && P[pi + PSY] && P[pi - PSY] && P[pi + PSZ] && P[pi - PSZ]) continue;
          const mat = v >>> 24, r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
          const vx = bx + x, vy = by + y, vz = bz + z;
          for (let f = 0; f < 6; f++) {
            const F = FACE_DEFS[f];
            const ni = pi + F.off;
            if (P[ni]) continue;
            for (let k = 0; k < 4; k++) {
              const C = F.corners[k];
              const s1 = P[ni + C.du] ? 1 : 0, s2 = P[ni + C.dv] ? 1 : 0;
              const cr = P[ni + C.du + C.dv] ? 1 : 0;
              ao[k] = s1 && s2 ? 0 : 3 - s1 - s2 - cr;
            }
            let big = 1, lr = 0, lg = 0, lb = 0;
            if (bake) {
              const fx = vx + 0.5 + F.n[0] * 0.5, fy = vy + 0.5 + F.n[1] * 0.5, fz = vz + 0.5 + F.n[2] * 0.5;
              const dn = density(fx + F.n[0] * 3.5, fy + F.n[1] * 3.5, fz + F.n[2] * 3.5);
              big = 1 - clamp((dn - 0.06) * 0.95, 0, 0.42) * aoK;
              wp.set((fx - origin[0]) * s, (fy - origin[1]) * s, (fz - origin[2]) * s);
              wn.set(F.n[0], F.n[1], F.n[2]);
              if (mtx) { wp.applyMatrix4(mtx); wn.applyMatrix3(nm).normalize(); }
              const L = sampleLights(wp.x + wn.x * 0.4, wp.y + wn.y * 0.4, wp.z + wn.z * 0.4, wn.x, wn.y, wn.z);
              lr = L[0]; lg = L[1]; lb = L[2];
            }
            pos.need(12); nor.need(12); col.need(16); ex.need(16); idx.need(6);
            for (let k = 0; k < 4; k++) {
              const C = F.corners[k];
              pos.a[pos.n++] = (vx + C.p[0] - origin[0]) * s;
              pos.a[pos.n++] = (vy + C.p[1] - origin[1]) * s;
              pos.a[pos.n++] = (vz + C.p[2] - origin[2]) * s;
              nor.a[nor.n++] = F.n[0] * 127; nor.a[nor.n++] = F.n[1] * 127; nor.a[nor.n++] = F.n[2] * 127; nor.a[nor.n++] = 0;
              const a = (1 - (1 - AO_LUT[ao[k]]) * aoK) * big;
              col.a[col.n++] = r; col.a[col.n++] = g; col.a[col.n++] = b; col.a[col.n++] = (a * 255 + 0.5) | 0;
              ex.a[ex.n++] = mat;
              ex.a[ex.n++] = Math.min(255, lr * 128); ex.a[ex.n++] = Math.min(255, lg * 128); ex.a[ex.n++] = Math.min(255, lb * 128);
            }
            const flip = ao[0] + ao[2] < ao[1] + ao[3];
            const q = flip ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3];
            for (let k = 0; k < 6; k++) idx.a[idx.n++] = verts + q[k];
            verts += 4;
          }
        }
      }
  }
  VOXEL_FACES += verts / 4;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos.done(), 3));
  geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor.done(), 4), 3, 0, true));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col.done(), 4, true));
  geo.setAttribute('aEx', new THREE.BufferAttribute(ex.done(), 4, false));
  geo.setIndex(new THREE.BufferAttribute(idx.done(), 1));
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

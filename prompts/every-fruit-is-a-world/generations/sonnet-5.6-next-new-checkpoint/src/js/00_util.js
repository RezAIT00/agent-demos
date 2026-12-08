// ---------------------------------------------------------------- utilities
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const V2 = (x = 0, y = 0) => new THREE.Vector2(x, y);
const C3 = (hex) => new THREE.Color(hex); // sRGB hex -> linear
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const fract = (x) => x - Math.floor(x);
const mod = (x, m) => ((x % m) + m) % m;
const angDist = (a, b) => Math.abs(mod(a - b + Math.PI, TAU) - Math.PI);

// Froude: the kitchen runs in 32x slow motion, world units are mm (1 mm = 1 m in a world).
const SLOWMO = 32;
const G_PHYS = 9810;                       // mm/s^2 on the physical clock
const G_FILM = G_PHYS / (SLOWMO * SLOWMO); // mm/s^2 on the film clock (9.58 ~ real g in world metres)

function rng(seed) {
  let a = (seed >>> 0) || 1;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  f.gauss = () => { const u = 1 - f(), v = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
  return f;
}

// ---------- JS value / gradient noise (for geometry)
const _perm = new Uint8Array(512);
(() => {
  const r = rng(1337), p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) _perm[i] = p[i & 255];
})();
const _grad3 = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const xf = x - X, yf = y - Y, zf = z - Z;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10), w = zf * zf * zf * (zf * (zf * 6 - 15) + 10);
  const xi = X & 255, yi = Y & 255, zi = Z & 255;
  const g = (i, j, k, dx, dy, dz) => { const h = _grad3[_perm[_perm[_perm[xi + i] + yi + j] + zi + k] % 12]; return h[0] * dx + h[1] * dy + h[2] * dz; };
  return lerp(
    lerp(lerp(g(0,0,0,xf,yf,zf), g(1,0,0,xf-1,yf,zf), u), lerp(g(0,1,0,xf,yf-1,zf), g(1,1,0,xf-1,yf-1,zf), u), v),
    lerp(lerp(g(0,0,1,xf,yf,zf-1), g(1,0,1,xf-1,yf,zf-1), u), lerp(g(0,1,1,xf,yf-1,zf-1), g(1,1,1,xf-1,yf-1,zf-1), u), v),
    w);
}
const noise2 = (x, y) => noise3(x, y, 0.37);
function fbm3(x, y, z, oct = 4, gain = 0.5) {
  let s = 0, a = 1, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise3(x * f, y * f, z * f); n += a; a *= gain; f *= 2.03; }
  return s / n;
}
const fbm2 = (x, y, oct = 4) => fbm3(x, y, 0.71, oct);

// ---------- curves
// Monotone-ish Hermite through keys [[t, v], ...] with Catmull-Rom tangents (C1).
function hermiteTrack(keys) {
  const n = keys.length;
  const dim = Array.isArray(keys[0][1]) ? keys[0][1].length : 1;
  const val = (i, d) => (dim === 1 ? keys[i][1] : keys[i][1][d]);
  const tan = [];
  for (let i = 0; i < n; i++) {
    const row = [];
    for (let d = 0; d < dim; d++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      const dt = keys[b][0] - keys[a][0] || 1;
      let m = (val(b, d) - val(a, d)) / dt;
      if (i === 0 || i === n - 1) m = 0;
      row.push(m);
    }
    tan.push(row);
  }
  return (t) => {
    let i = 0;
    if (t <= keys[0][0]) return dim === 1 ? keys[0][1] : keys[0][1].slice();
    if (t >= keys[n - 1][0]) return dim === 1 ? keys[n - 1][1] : keys[n - 1][1].slice();
    while (i < n - 2 && t > keys[i + 1][0]) i++;
    const t0 = keys[i][0], t1 = keys[i + 1][0], h = t1 - t0, s = (t - t0) / h;
    const s2 = s * s, s3 = s2 * s;
    const out = [];
    for (let d = 0; d < dim; d++) {
      out.push((2*s3 - 3*s2 + 1) * val(i, d) + (s3 - 2*s2 + s) * h * tan[i][d] + (-2*s3 + 3*s2) * val(i+1, d) + (s3 - s2) * h * tan[i+1][d]);
    }
    return dim === 1 ? out[0] : out;
  };
}
// Gaussian-smoothed version of a track: no kinks anywhere (C-infinity-like).
function smoothTrack(keys, width = 0.35) {
  const f = hermiteTrack(keys);
  const offs = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2];
  const w = offs.map((o) => Math.exp(-o * o / 2));
  const ws = w.reduce((a, b) => a + b, 0);
  return (t) => {
    let acc = null;
    for (let k = 0; k < offs.length; k++) {
      const v = f(t + offs[k] * width * 0.5);
      if (Array.isArray(v)) { if (!acc) acc = v.map(() => 0); for (let d = 0; d < v.length; d++) acc[d] += v[d] * w[k]; }
      else acc = (acc || 0) + v * w[k];
    }
    return Array.isArray(acc) ? acc.map((x) => x / ws) : acc / ws;
  };
}

// Poisson-disk sampling in a rectangle with a predicate, deterministic.
function poisson(r, x0, y0, x1, y1, minD, accept = () => true, tries = 12) {
  const cell = minD / Math.SQRT2;
  const gw = Math.ceil((x1 - x0) / cell), gh = Math.ceil((y1 - y0) / cell);
  const grid = new Int32Array(gw * gh).fill(-1);
  const pts = [];
  const n = Math.ceil(((x1 - x0) * (y1 - y0)) / (minD * minD) * tries);
  for (let k = 0; k < n; k++) {
    const x = r.range(x0, x1), y = r.range(y0, y1);
    if (!accept(x, y)) continue;
    const gx = Math.floor((x - x0) / cell), gy = Math.floor((y - y0) / cell);
    let ok = true;
    for (let j = Math.max(0, gy - 2); ok && j <= Math.min(gh - 1, gy + 2); j++)
      for (let i = Math.max(0, gx - 2); i <= Math.min(gw - 1, gx + 2); i++) {
        const q = grid[j * gw + i];
        if (q >= 0) { const dx = pts[q][0] - x, dy = pts[q][1] - y; if (dx * dx + dy * dy < minD * minD) { ok = false; break; } }
      }
    if (ok) { grid[gy * gw + gx] = pts.length; pts.push([x, y]); }
  }
  return pts;
}

// ---------- geometry helpers
function geomFrom(pos, nrm, idx, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nrm) g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  for (const [k, [arr, n]] of Object.entries(extra)) g.setAttribute(k, new THREE.Float32BufferAttribute(arr, n));
  if (idx) g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  if (!nrm) g.computeVertexNormals();
  return g;
}
// Parametric grid surface fn(u,v)->Vector3, u,v in [0,1].
function gridSurface(nu, nv, fn, { closedU = false, flip = false } = {}) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = fn(i / nu, j / nv);
    pos.push(p.x, p.y, p.z); uv.push(i / nu, j / nv);
  }
  const w = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = geomFrom(pos, null, idx, { uv: [uv, 2] });
  if (closedU) { // weld seam normals
    const n = g.attributes.normal;
    for (let j = 0; j <= nv; j++) {
      const a = j * w, b = j * w + nu;
      const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b);
      const l = Math.hypot(x, y, z) || 1;
      n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
    }
  }
  return g;
}
// Merge geometries (position, normal, uv, color + any listed attributes).
function mergeGeoms(list) {
  const names = new Set();
  for (const g of list) for (const k of Object.keys(g.attributes)) names.add(k);
  const out = {}; const idx = []; let base = 0;
  for (const k of names) out[k] = { arr: [], size: list.find((g) => g.attributes[k]).attributes[k].itemSize };
  for (const g of list) {
    const count = g.attributes.position.count;
    for (const k of names) {
      const a = g.attributes[k], size = out[k].size;
      if (a) for (let i = 0; i < count * size; i++) out[k].arr.push(a.array[i]);
      else for (let i = 0; i < count * size; i++) out[k].arr.push(0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.array[i] + base);
    else for (let i = 0; i < count; i++) idx.push(base + i);
    base += count;
  }
  const g = new THREE.BufferGeometry();
  for (const k of names) g.setAttribute(k, new THREE.Float32BufferAttribute(out[k].arr, out[k].size));
  g.setIndex(base > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  return g;
}
// Paint a flat vertex colour (linear) plus a per-vertex "material" vec4 onto a geometry.
function paint(g, color, mat = [0.6, 0, 0, 0]) {
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3), m = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { c[i*3] = color.r; c[i*3+1] = color.g; c[i*3+2] = color.b; m.set(mat, i * 4); }
  g.setAttribute('acol', new THREE.BufferAttribute(c, 3));
  g.setAttribute('amat', new THREE.BufferAttribute(m, 4));
  return g;
}
function xform(g, { p = null, r = null, s = null } = {}) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  if (r) q.setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'XYZ'));
  m.compose(p ? V3(...p) : V3(), q, s ? (Array.isArray(s) ? V3(...s) : V3(s, s, s)) : V3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}
// Tube along points with radius function.
function tubeGeom(points, radiusFn, radial = 6, caps = true) {
  const n = points.length;
  const pos = [], nrm = [], idx = [], uv = [];
  const T = [], N = [], B = [];
  for (let i = 0; i < n; i++) {
    const t = points[Math.min(n - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
    T.push(t);
  }
  let nrm0 = Math.abs(T[0].y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0);
  nrm0.sub(T[0].clone().multiplyScalar(nrm0.dot(T[0]))).normalize();
  for (let i = 0; i < n; i++) {
    const nn = (i === 0 ? nrm0 : N[i - 1]).clone();
    nn.sub(T[i].clone().multiplyScalar(nn.dot(T[i]))).normalize();
    N.push(nn); B.push(T[i].clone().cross(nn).normalize());
  }
  for (let i = 0; i < n; i++) {
    const r = radiusFn(i / (n - 1), i);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * TAU;
      const dir = N[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(B[i], Math.sin(a));
      const p = points[i].clone().addScaledVector(dir, r);
      pos.push(p.x, p.y, p.z); nrm.push(dir.x, dir.y, dir.z); uv.push(j / radial, i / (n - 1));
    }
  }
  const w = radial + 1;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
    const a = i * w + j, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  if (caps) {
    for (const end of [0, n - 1]) {
      const c = pos.length / 3;
      const p = points[end], t = T[end].clone().multiplyScalar(end === 0 ? -1 : 1);
      const r = radiusFn(end / (n - 1), end);
      pos.push(p.x + t.x * r * 0.6, p.y + t.y * r * 0.6, p.z + t.z * r * 0.6); nrm.push(t.x, t.y, t.z); uv.push(0, end / (n - 1));
      for (let j = 0; j < radial; j++) {
        const a = end * w + j, b = a + 1;
        if (end === 0) idx.push(c, b, a); else idx.push(c, a, b);
      }
    }
  }
  return geomFrom(pos, nrm, idx, { uv: [uv, 2] });
}
// Lathe with analytic-ish normals, profile = [[r, y], ...]
function latheGeom(profile, seg = 96) {
  const pts = profile.map(([r, y]) => V2(Math.max(0.0001, r), y));
  const g = new THREE.LatheGeometry(pts, seg);
  g.computeVertexNormals();
  return g;
}

// Instanced mesh from a list of {p, q, s, c?, a?}
function instanced(geom, material, list, { attrs = {}, cast = true } = {}) {
  const m = new THREE.InstancedMesh(geom.clone(), material, list.length);
  const mat = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = V3();
  list.forEach((it, i) => {
    q.identity();
    if (it.q) q.copy(it.q);
    else if (it.r) q.setFromEuler(new THREE.Euler(it.r[0], it.r[1], it.r[2], 'XYZ'));
    if (Array.isArray(it.s)) s.set(...it.s); else s.setScalar(it.s ?? 1);
    mat.compose(it.p, q, s);
    m.setMatrixAt(i, mat);
  });
  const nA = {};
  for (const [name, [size, fn]] of Object.entries(attrs)) {
    const arr = new Float32Array(list.length * size);
    list.forEach((it, i) => { const v = fn(it, i); if (size === 1) arr[i] = v; else arr.set(v, i * size); });
    m.geometry.setAttribute(name, new THREE.InstancedBufferAttribute(arr, size));
    nA[name] = arr;
  }
  m.instanceMatrix.needsUpdate = true;
  m.computeBoundingSphere();
  m.userData.cast = cast;
  return m;
}
// quaternion aligning +Y to a normal, then spinning by yaw around it
function orient(normal, yaw = 0) {
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), normal.clone().normalize());
  return q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw));
}

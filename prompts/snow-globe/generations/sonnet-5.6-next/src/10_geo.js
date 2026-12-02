// ── geometry toolkit ──────────────────────────────────────────────────────────
function M4(pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], order = 'XYZ') {
  const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
  return new THREE.Matrix4().compose(
    V3(pos[0], pos[1], pos[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], order)),
    V3(s[0], s[1], s[2]));
}
const mm = (a, b) => new THREE.Matrix4().multiplyMatrices(a, b);
// matrix that maps +Y onto direction (b - a), centred between the two points
function M4Between(a, b) {
  const d = V3().subVectors(b, a);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.divideScalar(len || 1));
  return new THREE.Matrix4().compose(V3().addVectors(a, b).multiplyScalar(0.5), q, V3(1, 1, 1));
}

function colorize(geo, color, jitter = 0) {
  const c = color instanceof THREE.Color ? color : new THREE.Color(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const k = 1 + (RND() * 2 - 1) * jitter;
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r * k; arr[i * 3 + 1] = c.g * k; arr[i * 3 + 2] = c.b * k; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
// per-vertex colour from a function of position/normal
function paintBy(geo, fn) {
  const p = geo.attributes.position, nr = geo.attributes.normal;
  const arr = new Float32Array(p.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    fn(tmp, p.getX(i), p.getY(i), p.getZ(i), nr ? nr.getX(i) : 0, nr ? nr.getY(i) : 1, nr ? nr.getZ(i) : 0);
    arr[i * 3] = tmp.r; arr[i * 3 + 1] = tmp.g; arr[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function normalizeAttrs(geo) {
  const n = geo.attributes.position.count;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!geo.attributes.color) colorize(geo, 0xffffff);
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
  if (!geo.index) {
    const idx = new Uint32Array(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
  } else if (!(geo.index.array instanceof Uint32Array)) {
    geo.setIndex(new THREE.BufferAttribute(Uint32Array.from(geo.index.array), 1));
  }
  geo.clearGroups();
  geo.morphAttributes = {};
  return geo;
}

// split edges longer than maxEdge so the refraction warp bends big faces smoothly (crack free)
function tessellate(geo, maxEdge) {
  const attrs = ['position', 'normal', 'uv', 'color'];
  const sizes = [3, 3, 2, 3];
  const data = attrs.map((a) => Array.from(geo.attributes[a].array));
  let idx = Array.from(geo.index.array);
  const P = data[0];
  const m2 = maxEdge * maxEdge;
  for (let pass = 0; pass < 7; pass++) {
    const cache = new Map();
    const out = [];
    let split = false;
    const len2 = (a, b) => {
      const dx = P[a * 3] - P[b * 3], dy = P[a * 3 + 1] - P[b * 3 + 1], dz = P[a * 3 + 2] - P[b * 3 + 2];
      return dx * dx + dy * dy + dz * dz;
    };
    const mid = (a, b) => {
      const key = a < b ? a * 4194304 + b : b * 4194304 + a;
      let v = cache.get(key);
      if (v !== undefined) return v;
      v = P.length / 3;
      for (let k = 0; k < 4; k++) {
        const d = data[k], s = sizes[k];
        for (let c = 0; c < s; c++) d.push((d[a * s + c] + d[b * s + c]) * 0.5);
      }
      cache.set(key, v);
      return v;
    };
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      const sab = len2(a, b) > m2, sbc = len2(b, c) > m2, sca = len2(c, a) > m2;
      const n = sab + sbc + sca;
      if (n === 0) { out.push(a, b, c); continue; }
      split = true;
      if (n === 3) {
        const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      } else if (n === 1) {
        if (sab) { const m = mid(a, b); out.push(a, m, c, m, b, c); }
        else if (sbc) { const m = mid(b, c); out.push(a, b, m, a, m, c); }
        else { const m = mid(c, a); out.push(a, b, m, m, b, c); }
      } else {
        if (!sab) { const bc = mid(b, c), ca = mid(c, a); out.push(a, b, bc, a, bc, ca, ca, bc, c); }
        else if (!sbc) { const ab = mid(a, b), ca = mid(c, a); out.push(a, ab, ca, ab, b, c, ab, c, ca); }
        else { const ab = mid(a, b), bc = mid(b, c); out.push(a, ab, c, ab, bc, c, ab, b, bc); }
      }
    }
    idx = out;
    if (!split) break;
  }
  const g = new THREE.BufferGeometry();
  attrs.forEach((a, k) => g.setAttribute(a, new THREE.Float32BufferAttribute(data[k], sizes[k])));
  g.setIndex(new THREE.BufferAttribute(Uint32Array.from(idx), 1));
  return g;
}

// collects parts per material key and merges them
class Builder {
  constructor() { this.buckets = new Map(); }
  add(mat, geo, color, matrix, jitter = 0) {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (color !== null && color !== undefined) colorize(geo, color, jitter);
    normalizeAttrs(geo);
    if (matrix) geo.applyMatrix4(matrix);
    let l = this.buckets.get(mat);
    if (!l) this.buckets.set(mat, (l = []));
    l.push(geo);
    return geo;
  }
  build(mats, { tess = 0, cast = true, receive = true } = {}) {
    const group = new THREE.Group();
    for (const [key, list] of this.buckets) {
      let g = mergeGeometries(list, false);
      if (tess > 0) g = tessellate(g, tess);
      const mat = mats[key];
      if (!mat) throw new Error('missing material ' + key);
      const mesh = new THREE.Mesh(g, mat);
      mesh.name = key;
      mesh.castShadow = cast && !mat.userData.noCast;
      mesh.receiveShadow = receive;
      mesh.frustumCulled = false;
      group.add(mesh);
    }
    return group;
  }
}

// ── primitive shorthands ─────────────────────────────────────────────────────
const Gbox = (w, h, d, r = 0, seg = 2) => (r > 0 ? new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w * 0.49, h * 0.49, d * 0.49)) : new THREE.BoxGeometry(w, h, d));
const Gcyl = (rt, rb, h, seg = 12, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
const Gsph = (r, ws = 14, hs = 10) => new THREE.SphereGeometry(r, ws, hs);
const Gcone = (r, h, seg = 10) => new THREE.ConeGeometry(r, h, seg, 1);
const Gtorus = (R, r, rs = 8, ts = 32, arc = TAU) => new THREE.TorusGeometry(R, r, rs, ts, arc);
const Glathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg);
function Gico(r, detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-6);
  m.computeVertexNormals();
  return m;
}
// lumpy blob (snow heaps, rocks); flat > 0 squashes everything below y = -flat*ry
function Gblob(rx, ry, rz, { detail = 2, noise = 0.15, freq = 2.2, flat = 1, seed = 0 } = {}) {
  const g = Gico(1, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + (fbm(x * freq + seed, y * freq + seed * 1.7, z * freq, 3) - 0.44) * 2 * noise;
    let yy = y * n;
    if (yy < -flat) yy = -flat + (yy + flat) * 0.15;
    p.setXYZ(i, x * n * rx, yy * ry, z * n * rz);
  }
  g.computeVertexNormals();
  return g;
}

// tube with radius as a function of u, with rounded-off end caps
function Gtube(points, radius, segs = 24, radial = 7, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  const frames = curve.computeFrenetFrames(segs, closed);
  const pos = [], nor = [], uv = [], idx = [];
  const rf = typeof radius === 'function' ? radius : () => radius;
  const p = V3();
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    curve.getPointAt(u, p);
    const r = rf(u);
    const N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * TAU;
      const nx = Math.cos(a) * N.x + Math.sin(a) * B.x;
      const ny = Math.cos(a) * N.y + Math.sin(a) * B.y;
      const nz = Math.cos(a) * N.z + Math.sin(a) * B.z;
      pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r);
      nor.push(nx, ny, nz);
      uv.push(u, j / radial);
    }
  }
  const row = radial + 1;
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * row + j, b = a + row;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  if (!closed) {
    for (const end of [0, 1]) {
      const i = end ? segs : 0;
      curve.getPointAt(end, p);
      const tg = frames.tangents[i].clone().multiplyScalar(end ? 1 : -1);
      const c = pos.length / 3;
      const r = rf(end);
      pos.push(p.x + tg.x * r * 0.6, p.y + tg.y * r * 0.6, p.z + tg.z * r * 0.6);
      nor.push(tg.x, tg.y, tg.z); uv.push(end, 0.5);
      for (let j = 0; j < radial; j++) {
        const a = i * row + j;
        if (end) idx.push(a, a + 1, c); else idx.push(a + 1, a, c);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// parametric surface; fn(u, v, outVec3)
function Gsurf(fn, nu, nv, flip = false) {
  const pos = [], uv = [], idx = [];
  const p = V3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    fn(i / nu, j / nv, p);
    pos.push(p.x, p.y, p.z); uv.push(i / nu, j / nv);
  }
  const row = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
    if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// extruded polygon prism; pts in XY, depth along Z, centred
function Gprism(pts, depth, bevel = 0) {
  const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 12,
  });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return g;
}

// ── SDF → mesh (surface nets) for organic characters ──────────────────────────
function smin(a, b, k) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
// part: { a:[x,y,z], b?:[x,y,z], r | ra,rb, s?:[sx,sy,sz] (ellipsoid), c: color, k: smooth }
function sdPart(pt, x, y, z) {
  const a = pt.a;
  if (pt.s) {
    const px = x - a[0], py = y - a[1], pz = z - a[2], s = pt.s;
    const k0 = Math.hypot(px / s[0], py / s[1], pz / s[2]);
    const k1 = Math.hypot(px / (s[0] * s[0]), py / (s[1] * s[1]), pz / (s[2] * s[2]));
    return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(s[0], s[1], s[2]);
  }
  const b = pt.b || a;
  const pax = x - a[0], pay = y - a[1], paz = z - a[2];
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const bb = bax * bax + bay * bay + baz * baz;
  const h = bb > 1e-12 ? clamp((pax * bax + pay * bay + paz * baz) / bb, 0, 1) : 0;
  const ra = pt.ra !== undefined ? pt.ra : pt.r;
  const rb = pt.rb !== undefined ? pt.rb : ra;
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - lerp(ra, rb, h);
}
function meshSDF(parts, cell, { blend = 0.0022, tint = 0.05 } = {}) {
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const p of parts) {
    for (const q of [p.a, p.b || p.a]) {
      const r = p.s ? Math.max(...p.s) : Math.max(p.ra || p.r || 0, p.rb || p.r || 0);
      for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], q[k] - r); mx[k] = Math.max(mx[k], q[k] + r); }
    }
  }
  for (let k = 0; k < 3; k++) { mn[k] -= cell * 2.3; mx[k] += cell * 2.3; }
  const nx = Math.ceil((mx[0] - mn[0]) / cell) + 1, ny = Math.ceil((mx[1] - mn[1]) / cell) + 1, nz = Math.ceil((mx[2] - mn[2]) / cell) + 1;
  const sdf = (x, y, z) => {
    let d = 1e9;
    for (const p of parts) d = smin(d, sdPart(p, x, y, z), p.k !== undefined ? p.k : cell * 2);
    return d;
  };
  const vals = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    vals[i + nx * (j + ny * k)] = sdf(mn[0] + i * cell, mn[1] + j * cell, mn[2] + k * cell);
  const vi = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], idx = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) {
      const o = corner[c];
      cv[c] = vals[i + o[0] + nx * (j + o[1] + ny * (k + o[2]))];
      if (cv[c] < 0) mask |= 1 << c;
    }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      if ((cv[a] < 0) === (cv[b] < 0)) continue;
      const t = cv[a] / (cv[a] - cv[b]);
      sx += lerp(corner[a][0], corner[b][0], t); sy += lerp(corner[a][1], corner[b][1], t); sz += lerp(corner[a][2], corner[b][2], t); n++;
    }
    vi[i + nx * (j + ny * k)] = pos.length / 3;
    pos.push(mn[0] + (i + sx / n) * cell, mn[1] + (j + sy / n) * cell, mn[2] + (k + sz / n) * cell);
  }
  const stride = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + nx * (j + ny * k);
    for (let ax = 0; ax < 3; ax++) {
      const o2 = o + stride[ax];
      if (ax === 0 && i >= nx - 1) continue;
      if ((vals[o] < 0) === (vals[o2] < 0)) continue;
      const s1 = stride[(ax + 1) % 3], s2 = stride[(ax + 2) % 3];
      const a = vi[o - s1 - s2], b = vi[o - s2], c = vi[o], d = vi[o - s1];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      if (vals[o] < 0) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c);
    }
  }
  const nv = pos.length / 3;
  const nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
  const e = cell * 0.5;
  const cols = parts.map((p) => COL(p.c));
  for (let v = 0; v < nv; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    let gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e);
    const gl = Math.hypot(gx, gy, gz) || 1;
    nor[v * 3] = gx / gl; nor[v * 3 + 1] = gy / gl; nor[v * 3 + 2] = gz / gl;
    let wr = 0, wg = 0, wb = 0, wt = 0, best = 1e9;
    const ds = parts.map((p) => sdPart(p, x, y, z) - (p.paint || 0));
    for (const d of ds) best = Math.min(best, d);
    for (let q = 0; q < parts.length; q++) {
      const w = Math.exp(-(ds[q] - best) / blend);
      wr += cols[q].r * w; wg += cols[q].g * w; wb += cols[q].b * w; wt += w;
    }
    const jit = 1 + (vnoise(x * 420, y * 420, z * 420) - 0.5) * tint * 3;
    col[v * 3] = (wr / wt) * jit; col[v * 3 + 1] = (wg / wt) * jit; col[v * 3 + 2] = (wb / wt) * jit;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

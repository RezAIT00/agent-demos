// ---------------------------------------------------------------- geometry primitives
class Tris {
  constructor() { this.p = []; this.n = []; this.uv = []; }
  tri(a, b, c, ref) {
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return;
    nx /= l; ny /= l; nz /= l;
    if (ref && nx * ref.x + ny * ref.y + nz * ref.z < 0) { const t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
    this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let i = 0; i < 3; i++) this.n.push(nx, ny, nz);
    this.uv.push(0, 0, 1, 0, 1, 1);
  }
  quad(a, b, c, d, ref) { this.tri(a, b, c, ref); this.tri(a, c, d, ref); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}

// a block with chamfered arrises; 'jit' knocks the corners about so no two read alike
function chamferBox(w, h, d, bevel = 0.04, jit = 0, rng = null) {
  const a = w / 2, b = h / 2, c = d / 2;
  const k = Math.min(bevel, a * 0.45, b * 0.45, c * 0.45);
  const P = [];
  for (let i = 0; i < 8; i++) {
    const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, sz = i & 4 ? 1 : -1;
    const ox = jit && rng ? rng.jitter(jit) : 0, oy = jit && rng ? rng.jitter(jit) : 0, oz = jit && rng ? rng.jitter(jit) : 0;
    P.push([
      V3(sx * a + ox, sy * (b - k) + oy, sz * (c - k) + oz),
      V3(sx * (a - k) + ox, sy * b + oy, sz * (c - k) + oz),
      V3(sx * (a - k) + ox, sy * (b - k) + oy, sz * c + oz),
    ]);
  }
  const T = new Tris();
  const id = (sx, sy, sz) => (sx > 0 ? 1 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 4 : 0);
  for (const s of [-1, 1]) {
    T.quad(P[id(s, -1, -1)][0], P[id(s, 1, -1)][0], P[id(s, 1, 1)][0], P[id(s, -1, 1)][0], V3(s, 0, 0));
    T.quad(P[id(-1, s, -1)][1], P[id(1, s, -1)][1], P[id(1, s, 1)][1], P[id(-1, s, 1)][1], V3(0, s, 0));
    T.quad(P[id(-1, -1, s)][2], P[id(1, -1, s)][2], P[id(1, 1, s)][2], P[id(-1, 1, s)][2], V3(0, 0, s));
  }
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    T.quad(P[id(s, t, -1)][0], P[id(s, t, 1)][0], P[id(s, t, 1)][1], P[id(s, t, -1)][1], V3(s, t, 0));
    T.quad(P[id(s, -1, t)][0], P[id(s, 1, t)][0], P[id(s, 1, t)][2], P[id(s, -1, t)][2], V3(s, 0, t));
    T.quad(P[id(-1, s, t)][1], P[id(1, s, t)][1], P[id(1, s, t)][2], P[id(-1, s, t)][2], V3(0, s, t));
  }
  for (let i = 0; i < 8; i++) T.tri(P[i][0], P[i][1], P[i][2], V3(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1));
  return T.geo();
}
const box = (w, h, d, bevel = 0.05) => chamferBox(w, h, d, bevel);

// sweep a closed 2D profile [[u,v],...] along a path. In the frame at each point:
// v runs along 'up' (the plane normal for arches), u along up x tangent.
function sweep(profile, path, o = {}) {
  const up = (o.up || V3(0, 0, 1)).clone().normalize();
  const closedPath = !!o.closed;
  const n = path.length;
  const frames = [];
  const segN = [];
  const segCount = closedPath ? n : n - 1;
  for (let i = 0; i < segCount; i++) {
    const t = V3().subVectors(path[(i + 1) % n], path[i]).normalize();
    segN.push(V3().crossVectors(up, t).normalize());
  }
  for (let i = 0; i < n; i++) {
    const a = closedPath ? segN[(i - 1 + n) % n] : segN[Math.max(i - 1, 0)];
    const b = closedPath ? segN[i % n] : segN[Math.min(i, segCount - 1)];
    const m = V3().addVectors(a, b).normalize();
    const mit = 1 / Math.max(0.42, m.dot(b));
    const B = V3().crossVectors(V3().crossVectors(m, up), m).normalize();
    if (B.dot(up) < 0) B.negate();
    frames.push({ N: m, B: up.clone(), mit });
  }
  const area = profile.reduce((s, p, i) => { const q = profile[(i + 1) % profile.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const wind = area >= 0 ? 1 : -1;
  const T = new Tris();
  const at = (i, k, sc) => {
    const f = frames[i];
    return V3().copy(path[i]).addScaledVector(f.N, profile[k][0] * f.mit * sc).addScaledVector(f.B, profile[k][1] * sc);
  };
  const scaleAt = o.scale || (() => 1);
  for (let k = 0; k < profile.length; k++) {
    const k2 = (k + 1) % profile.length;
    if (o.open && k2 === 0) continue;
    const eu = profile[k2][0] - profile[k][0], ev = profile[k2][1] - profile[k][1];
    const ou = ev * wind, ov = -eu * wind;
    for (let i = 0; i < segCount; i++) {
      const j = (i + 1) % n;
      const ref = V3().addScaledVector(segN[i], ou).addScaledVector(up, ov);
      T.quad(at(i, k, scaleAt(i)), at(j, k, scaleAt(j)), at(j, k2, scaleAt(j)), at(i, k2, scaleAt(i)), ref);
    }
  }
  if (!closedPath && o.caps !== false) {
    const contour = profile.map((p) => V2(p[0], p[1]));
    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const end of [0, n - 1]) {
      const t = V3().subVectors(path[end === 0 ? 0 : n - 1], path[end === 0 ? 1 : n - 2]).normalize();
      for (const f of faces) T.tri(at(end, f[0], scaleAt(end)), at(end, f[1], scaleAt(end)), at(end, f[2], scaleAt(end)), t);
    }
  }
  return T.geo();
}
const rectProfile = (w, h, u0 = -w / 2, v0 = -h / 2) => [[u0, v0], [u0 + w, v0], [u0 + w, v0 + h], [u0, v0 + h]];
const rollProfile = (r, sides = 8, cu = 0, cv = 0) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * TAU + PI / sides; return [cu + Math.cos(a) * r, cv + Math.sin(a) * r]; });
// moulding profile: a bold roll, a hollow and a fillet (u: away from the opening, v: forward)
const mouldProfile = (w, d) => [[0, -0.05], [0, d * 0.55], [w * 0.10, d * 0.9], [w * 0.28, d], [w * 0.46, d * 0.82], [w * 0.50, d * 0.46], [w * 0.62, d * 0.40], [w * 0.74, d * 0.70], [w * 0.9, d * 0.68], [w, d * 0.35], [w, -0.05]];

// points of a two-centred pointed arch from (-span/2,0) over (0,rise) to (span/2,0)
function archPts(span, rise, n = 12) {
  const hs = span / 2;
  const h = Math.max(rise, hs * 1.0005);
  const R = (h * h + hs * hs) / span;
  const cx = -hs + R;
  const end = Math.atan2(h, -cx);
  const left = [];
  for (let i = 0; i <= n; i++) { const a = PI + (end - PI) * (i / n); left.push(V2(cx + R * Math.cos(a), R * Math.sin(a))); }
  left[left.length - 1].set(0, h);
  const right = left.slice(0, -1).reverse().map((p) => V2(-p.x, p.y));
  return left.concat(right);
}
// full outline of a pointed opening: sill, jambs and arch (2D, anticlockwise from bottom-left)
function openingOutline(o, n = 10) {
  const pts = [];
  if (o.type === 'circle') {
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; pts.push(V2(o.x + Math.cos(a) * o.r, o.y + Math.sin(a) * o.r)); }
    return pts;
  }
  if (o.type === 'rect') return [V2(o.x - o.w / 2, o.y), V2(o.x + o.w / 2, o.y), V2(o.x + o.w / 2, o.y + o.h), V2(o.x - o.w / 2, o.y + o.h)];
  pts.push(V2(o.x - o.w / 2, o.y), V2(o.x + o.w / 2, o.y));
  const arch = archPts(o.w, o.rise, n);
  for (let i = arch.length - 1; i >= 0; i--) pts.push(V2(o.x + arch[i].x, o.y + o.jamb + arch[i].y));
  return pts;
}
// a wall slab in the XY plane (base y=0, centred on x and z) with openings cut through it
function wallGeo(width, height, thick, openings = [], o = {}) {
  const s = new THREE.Shape();
  const x0 = -width / 2, x1 = width / 2;
  const doors = openings.filter((p) => p.y <= 0.001 && p.type !== 'circle').sort((a, b) => a.x - b.x);
  s.moveTo(x0, 0);
  for (const d of doors) {
    const out = openingOutline(d, o.seg || 10);
    s.lineTo(d.x - d.w / 2, 0);
    // walk the outline backwards: up the left jamb, over the arch, down the right
    if (d.type === 'rect') { s.lineTo(d.x - d.w / 2, d.h); s.lineTo(d.x + d.w / 2, d.h); }
    else for (let i = out.length - 1; i >= 2; i--) s.lineTo(out[i].x, out[i].y);
    s.lineTo(d.x + d.w / 2, 0);
  }
  s.lineTo(x1, 0);
  const top = o.top || null;
  if (top) { for (const p of top) s.lineTo(p[0], p[1]); }
  else { s.lineTo(x1, height); s.lineTo(x0, height); }
  s.closePath();
  for (const w of openings) {
    if (doors.includes(w)) continue;
    const out = openingOutline(w, o.seg || 10);
    const h = new THREE.Path();
    h.setFromPoints(out);
    s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 1, steps: 1 });
  g.translate(0, 0, -thick / 2);
  return g;
}
function extrudeXY(points, depth, bevel = 0) {
  const s = new THREE.Shape(points.map((p) => (Array.isArray(p) ? V2(p[0], p[1]) : p)));
  const g = new THREE.ExtrudeGeometry(s, bevel > 0 ? { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 1 } : { depth, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -depth / 2 + bevel);
  return g;
}

// faceted lathe: crisp between profile points; smooth around when sides > 14
function lathe(profile, sides = 16, o = {}) {
  const T = new Tris();
  const smoothRound = o.smooth ?? sides > 14;
  const p = [], nn = [], uv = [], idx = [];
  let v = 0;
  const arc = o.arc ?? TAU, start = o.start ?? 0;
  for (let k = 0; k < profile.length - 1; k++) {
    const [r0, y0] = profile[k], [r1, y1] = profile[k + 1];
    const dr = r1 - r0, dy = y1 - y0;
    const l = Math.hypot(dr, dy) || 1;
    const nr = dy / l, ny = -dr / l;
    if (smoothRound) {
      for (let i = 0; i <= sides; i++) {
        const a = start + (i / sides) * arc, ca = Math.cos(a), sa = Math.sin(a);
        p.push(ca * r0, y0, sa * r0, ca * r1, y1, sa * r1);
        nn.push(ca * nr, ny, sa * nr, ca * nr, ny, sa * nr);
        uv.push(i / sides, y0, i / sides, y1);
      }
      for (let i = 0; i < sides; i++) { const q = v + i * 2; idx.push(q, q + 1, q + 3, q, q + 3, q + 2); }
      v += (sides + 1) * 2;
    } else {
      for (let i = 0; i < sides; i++) {
        const a0 = start + (i / sides) * arc, a1 = start + ((i + 1) / sides) * arc, am = (a0 + a1) / 2;
        const A = V3(Math.cos(a0) * r0, y0, Math.sin(a0) * r0), B = V3(Math.cos(a1) * r0, y0, Math.sin(a1) * r0);
        const C = V3(Math.cos(a1) * r1, y1, Math.sin(a1) * r1), D = V3(Math.cos(a0) * r1, y1, Math.sin(a0) * r1);
        T.quad(A, B, C, D, V3(Math.cos(am) * nr, ny, Math.sin(am) * nr));
      }
    }
  }
  if (!smoothRound) return T.geo();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
// closed n-sided frustum with caps
function prism(sides, r0, r1, h, o = {}) {
  const prof = [[0, 0], [r0, 0], [r1, h], [0, h]];
  return lathe(o.noBottom ? prof.slice(1) : prof, sides, { smooth: false, start: o.start ?? PI / sides });
}
const cylinder = (r, h, sides = 12) => lathe([[0, 0], [r, 0], [r, h], [0, h]], sides, { smooth: sides > 7 });

// tapered tube along a polyline, smooth shaded
function tube(points, radii, sides = 7, o = {}) {
  const p = [], nn = [], idx = [];
  const n = points.length;
  let ref = V3(1, 0, 0);
  for (let i = 0; i < n; i++) {
    const t = V3().subVectors(points[Math.min(i + 1, n - 1)], points[Math.max(i - 1, 0)]).normalize();
    let a = V3().crossVectors(t, ref);
    if (a.lengthSq() < 1e-4) a = V3().crossVectors(t, V3(0, 0, 1));
    a.normalize();
    const b = V3().crossVectors(t, a).normalize();
    ref = V3().crossVectors(a, t).normalize();
    const r = typeof radii === 'function' ? radii(i / (n - 1), i) : Array.isArray(radii) ? radii[i] : radii;
    for (let k = 0; k <= sides; k++) {
      const ang = (k / sides) * TAU;
      const dir = V3().addScaledVector(a, Math.cos(ang)).addScaledVector(b, Math.sin(ang));
      const wob = o.rough ? 1 + vnoise3(i * 1.7 + (o.seed || 0), k * 2.3, 0.5) * o.rough : 1;
      p.push(points[i].x + dir.x * r * wob, points[i].y + dir.y * r * wob, points[i].z + dir.z * r * wob);
      nn.push(dir.x, dir.y, dir.z);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) {
    const a = i * (sides + 1) + k, b = a + sides + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  if (o.caps !== false) {
    for (const end of [0, n - 1]) {
      const c = p.length / 3;
      const t = V3().subVectors(points[end], points[end === 0 ? 1 : n - 2]).normalize();
      p.push(points[end].x, points[end].y, points[end].z); nn.push(t.x, t.y, t.z);
      for (let k = 0; k < sides; k++) {
        const a = end * (sides + 1) + k;
        if (end === 0) idx.push(c, a, a + 1); else idx.push(c, a + 1, a);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
  g.setIndex(idx);
  return g;
}

// fractured rock: a displaced icosphere, flat shaded
function rockGeo(seed, detail = 1, rough = 0.38, flat = 1) {
  const base = new THREE.IcosahedronGeometry(1, detail);
  const pos = base.attributes.position;
  const T = new Tris();
  const get = (i) => {
    const v = V3().fromBufferAttribute(pos, i);
    const n = fbm3(v.x * 1.4 + seed, v.y * 1.4, v.z * 1.4, 3);
    const r = ridged3(v.x * 0.9, v.y * 0.9 + seed, v.z * 0.9, 2);
    v.multiplyScalar(1 + n * rough + (r - 0.5) * rough * 0.7);
    // a few flat cleavage faces
    for (let k = 0; k < 4; k++) {
      const d = V3(hash1(seed * 3 + k) - 0.5, hash1(seed * 5 + k) - 0.5, hash1(seed * 7 + k) - 0.5).normalize();
      const lim = 0.68 + hash1(seed + k * 9) * 0.28;
      const dd = v.dot(d);
      if (dd > lim) v.addScaledVector(d, lim - dd);
    }
    v.y *= flat;
    return v;
  };
  for (let i = 0; i < pos.count; i += 3) {
    const a = get(i), b = get(i + 1), c = get(i + 2);
    T.tri(a, b, c, V3().add(a).add(b).add(c));
  }
  return T.geo();
}

// merge geometries (optionally with per-part matrices, material layers and tints) into one
function mergeParts(parts) {
  let verts = 0, inds = 0;
  for (const part of parts) { const g = part.g; verts += g.attributes.position.count; inds += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(verts * 3), N = new Float32Array(verts * 3), C = new Float32Array(verts * 3), A = new Float32Array(verts * 2), UVs = new Float32Array(verts * 2);
  const I = verts > 65535 ? new Uint32Array(inds) : new Uint16Array(inds);
  let v = 0, ii = 0;
  const nm = new THREE.Matrix3(), tv = V3();
  for (const part of parts) {
    const g = part.g, m = part.m || null;
    const pos = g.attributes.position;
    if (!g.attributes.normal) g.computeVertexNormals();
    const nor = g.attributes.normal;
    if (m) nm.getNormalMatrix(m);
    const tint = part.tint || [1, 1, 1];
    for (let i = 0; i < pos.count; i++) {
      tv.fromBufferAttribute(pos, i); if (m) tv.applyMatrix4(m);
      P[(v + i) * 3] = tv.x; P[(v + i) * 3 + 1] = tv.y; P[(v + i) * 3 + 2] = tv.z;
      tv.fromBufferAttribute(nor, i); if (m) tv.applyMatrix3(nm).normalize();
      N[(v + i) * 3] = tv.x; N[(v + i) * 3 + 1] = tv.y; N[(v + i) * 3 + 2] = tv.z;
      const srcC = part.keepColor && g.attributes.color;
      C[(v + i) * 3] = (srcC ? srcC.getX(i) : 1) * tint[0]; C[(v + i) * 3 + 1] = (srcC ? srcC.getY(i) : 1) * tint[1]; C[(v + i) * 3 + 2] = (srcC ? srcC.getZ(i) : 1) * tint[2];
      if (part.keepMat && g.attributes.aMat) { A[(v + i) * 2] = g.attributes.aMat.getX(i); A[(v + i) * 2 + 1] = g.attributes.aMat.getY(i); }
      else { A[(v + i) * 2] = part.layer ?? L.ASHLAR; A[(v + i) * 2 + 1] = part.ao ?? 1; }
      if (g.attributes.uv) { UVs[(v + i) * 2] = g.attributes.uv.getX(i); UVs[(v + i) * 2 + 1] = g.attributes.uv.getY(i); }
    }
    const flip = m && m.determinant() < 0;
    if (g.index) for (let i = 0; i < g.index.count; i += 3) { I[ii++] = v + g.index.getX(i); I[ii++] = v + g.index.getX(i + (flip ? 2 : 1)); I[ii++] = v + g.index.getX(i + (flip ? 1 : 2)); }
    else for (let i = 0; i < pos.count; i += 3) { I[ii++] = v + i; I[ii++] = v + i + (flip ? 2 : 1); I[ii++] = v + i + (flip ? 1 : 2); }
    v += pos.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.setAttribute('aMat', new THREE.BufferAttribute(A, 2));
  out.setAttribute('uv', new THREE.BufferAttribute(UVs, 2));
  out.setIndex(new THREE.BufferAttribute(I, 1));
  return out;
}

// cached library of repeated parts
const GEO = new Map();
function lib(name, make) {
  let g = GEO.get(name);
  if (!g) { g = make(); GEO.set(name, g); }
  return g;
}
const blockGeo = (i = 0) => lib('block' + i, () => chamferBox(1, 1, 1, 0.07, 0.035, new RNG(900 + i)));
const rubbleGeo = (i = 0) => lib('rubble' + i, () => rockGeo(11.3 + i * 4.7, 0, 0.42, 0.7));
const boulderGeo = (i = 0) => lib('boulder' + i, () => rockGeo(3.1 + i * 7.9, 2, 0.34, 0.8));

// compose a child transform under a parent frame
function sub(parent, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().multiplyMatrices(parent, M(x, y, z, ry, rx, rz, sx, sy, sz));
}
const IDENT = new THREE.Matrix4();
const tintRand = (rng, base = 1, v = 0.18) => { const k = base * (1 + rng.jitter(v)); const w = rng.jitter(v * 0.35); return [k * (1 + w), k, k * (1 - w)]; };

// ---- geometry.js : mesh builders (bevelled prisms, lathe, threads, sweeps) ----
// Every geometry carries position, normal and "surf" (0 face, 1 bevel/polish,
// 2 wall/side, 3 floor/matte, 4 engraved).
import * as THREE from 'three';
import { PI, TAU2, clamp, DEG } from './math.js';
import { offsetLoop, area, circleLoop, dedupe } from './poly.js';

export class MeshBuilder {
  constructor() { this.pos = []; this.nrm = []; this.surf = []; this.idx = []; this.count = 0; }
  v(x, y, z, nx, ny, nz, s) {
    this.pos.push(x, y, z); this.nrm.push(nx, ny, nz); this.surf.push(s);
    return this.count++;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
  add(geo, matrix = null) {
    const p = geo.attributes.position, n = geo.attributes.normal, s = geo.attributes.surf;
    const base = this.count;
    const v = new THREE.Vector3(), m = new THREE.Vector3();
    const nm = matrix ? new THREE.Matrix3().getNormalMatrix(matrix) : null;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); m.fromBufferAttribute(n, i);
      if (matrix) { v.applyMatrix4(matrix); m.applyMatrix3(nm).normalize(); }
      this.v(v.x, v.y, v.z, m.x, m.y, m.z, s ? s.getX(i) : 0);
    }
    const ix = geo.index;
    const flip = matrix && matrix.determinant() < 0;
    for (let i = 0; i < ix.count; i += 3) {
      const a = ix.getX(i) + base, b = ix.getX(i + 1) + base, c = ix.getX(i + 2) + base;
      if (flip) this.tri(a, c, b); else this.tri(a, b, c);
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('surf', new THREE.Float32BufferAttribute(this.surf, 1));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    return g;
  }
}
export function merge(geos) { const b = new MeshBuilder(); for (const g of geos) b.add(g); return b.build(); }
export function moved(geo, x = 0, y = 0, z = 0, rz = 0) {
  const m = new THREE.Matrix4().makeRotationZ(rz); m.setPosition(x, y, z);
  return new MeshBuilder().add(geo, m).build();
}
export function transformed(geo, matrix) { return new MeshBuilder().add(geo, matrix).build(); }

function triangulate(outer, holes) {
  const c = outer.map((p) => new THREE.Vector2(p[0], p[1]));
  const h = holes.map((l) => l.map((p) => new THREE.Vector2(p[0], p[1])));
  const faces = THREE.ShapeUtils.triangulateShape(c, h);
  const all = outer.concat(...holes);
  return { faces, all };
}
export function cap(mb, region, z, up, surf) {
  const [outer, ...holes] = region;
  const { faces, all } = triangulate(outer, holes);
  if (globalThis.__capCheck) globalThis.__capCheck(region, faces, all, z);
  const base = mb.count;
  for (const p of all) mb.v(p[0], p[1], z, 0, 0, up ? 1 : -1, surf);
  for (const [a, b, c] of faces) {
    const A = all[a], B = all[b], C = all[c];
    const ar = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
    if ((ar > 0) === up) mb.tri(base + a, base + b, base + c); else mb.tri(base + a, base + c, base + b);
  }
}
// per-edge outward normals (material is on the LEFT of every loop)
function edgeNormals(loop) {
  const n = loop.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = loop[i], b = loop[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    out.push([dy / l, -dx / l]);
  }
  return out;
}
const SMOOTH_COS = Math.cos(34 * DEG);
function vertexNormal(en, i, edge) {
  // normal at the start (edge-1/edge) or end (edge/edge+1) vertex of `edge`
  const n = en.length;
  const other = i === edge ? (edge + n - 1) % n : (edge + 1) % n;
  const a = en[edge], b = en[other];
  if (a[0] * b[0] + a[1] * b[1] < SMOOTH_COS) return a;
  const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}
export function walls(mb, loop, z0, z1, surf) {
  const en = edgeNormals(loop), n = loop.length;
  for (let e = 0; e < n; e++) {
    const i = e, j = (e + 1) % n;
    const na = vertexNormal(en, i, e), nb = vertexNormal(en, j, e);
    const a = mb.v(loop[i][0], loop[i][1], z0, na[0], na[1], 0, surf);
    const b = mb.v(loop[j][0], loop[j][1], z0, nb[0], nb[1], 0, surf);
    const c = mb.v(loop[j][0], loop[j][1], z1, nb[0], nb[1], 0, surf);
    const d = mb.v(loop[i][0], loop[i][1], z1, na[0], na[1], 0, surf);
    mb.quad(a, b, c, d);
  }
}
// chamfer strip between `loop` at zLow and `inner` (offset) at zHigh
export function chamfer(mb, loop, off, zWall, zFace, up, surf) {
  const en = edgeNormals(loop), n = loop.length;
  const k = Math.SQRT1_2;
  for (let e = 0; e < n; e++) {
    const i = e, j = (e + 1) % n;
    const na = vertexNormal(en, i, e), nb = vertexNormal(en, j, e);
    const oi = off.pts[off.map[i]], oj = off.pts[off.map[j]];
    const s = up ? 1 : -1;
    const a = mb.v(loop[i][0], loop[i][1], zWall, na[0] * k, na[1] * k, s * k, surf);
    const b = mb.v(loop[j][0], loop[j][1], zWall, nb[0] * k, nb[1] * k, s * k, surf);
    const c = mb.v(oj[0], oj[1], zFace, nb[0] * k, nb[1] * k, s * k, surf);
    if (off.map[i] !== off.map[j]) {
      const d = mb.v(oi[0], oi[1], zFace, na[0] * k, na[1] * k, s * k, surf);
      if (up) mb.quad(a, b, c, d); else mb.quad(a, d, c, b);
    } else if (up) mb.tri(a, b, c); else mb.tri(a, c, b);
  }
}
// bevelled prism from regions
export function extrude(regions, z0, z1, opt = {}) {
  const { ct = 0, cb = 0, faceSurf = 0, wallSurf = 2, bevelSurf = 1, bottom = true, top = true, bottomSurf = 3 } = opt;
  const mb = opt.mb || new MeshBuilder();
  for (const region of regions) {
    const topLoops = [], botLoops = [];
    for (const loop of region) {
      if (ct > 0) {
        const off = offsetLoop(loop, ct);
        chamfer(mb, loop, off, z1 - ct, z1, true, bevelSurf);
        topLoops.push(off.pts);
      } else topLoops.push(loop);
      if (cb > 0) {
        const off = offsetLoop(loop, cb);
        chamfer(mb, loop, off, z0 + cb, z0, false, bevelSurf);
        botLoops.push(off.pts);
      } else botLoops.push(loop);
      walls(mb, loop, z0 + cb, z1 - ct, wallSurf);
    }
    if (top) cap(mb, topLoops, z1, true, faceSurf);
    if (bottom) cap(mb, botLoops, z0, false, bottomSurf);
  }
  return opt.mb ? mb : mb.build();
}

// surface of revolution about +Z.  profile: [[r, z, surf], ...] traced from the
// bottom of the outer surface to the top (outward normal = (dz,-dr)).
export function revolve(profile, opt = {}) {
  const { seg = 0, sharp = 30 * DEG, a0 = 0, a1 = TAU2, cx = 0, cy = 0, mb: into = null } = opt;
  const mb = into || new MeshBuilder();
  let rmax = 0; for (const p of profile) rmax = Math.max(rmax, p[0]);
  const n = seg || clamp(Math.ceil(TAU2 * rmax / 0.045), 20, 360);
  const segN = [];
  for (let i = 0; i + 1 < profile.length; i++) {
    const dr = profile[i + 1][0] - profile[i][0], dz = profile[i + 1][1] - profile[i][1];
    const l = Math.hypot(dr, dz) || 1;
    segN.push([dz / l, -dr / l]);
  }
  const cs = Math.cos(sharp);
  const at = (i, s) => {
    const a = segN[s], o = i === s ? segN[s - 1] : segN[s + 1];
    if (!o || a[0] * o[0] + a[1] * o[1] < cs) return a;
    const x = a[0] + o[0], y = a[1] + o[1], l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  };
  const full = Math.abs(a1 - a0 - TAU2) < 1e-6;
  for (let s = 0; s < segN.length; s++) {
    const p0 = profile[s], p1 = profile[s + 1];
    const n0 = at(s, s), n1 = at(s + 1, s);
    const surf = p1[2] ?? 0;
    const base = mb.count;
    for (let k = 0; k <= n; k++) {
      const th = a0 + (a1 - a0) * (k / n), c = Math.cos(th), si = Math.sin(th);
      mb.v(cx + p0[0] * c, cy + p0[0] * si, p0[1], n0[0] * c, n0[0] * si, n0[1], surf);
      mb.v(cx + p1[0] * c, cy + p1[0] * si, p1[1], n1[0] * c, n1[0] * si, n1[1], surf);
    }
    for (let k = 0; k < n; k++) {
      const a = base + k * 2, b = a + 2, c = a + 3, d = a + 1;
      if (p0[0] > 1e-6) mb.tri(a, b, c);
      if (p1[0] > 1e-6) mb.tri(a, c, d);
    }
  }
  return into ? mb : mb.build();
}

// helical thread surface: external (r between minor and major, normals out) or
// internal (a tapped hole, normals in).
export function thread({ rMajor, depth, pitch, z0, z1, internal = false, tip = 0, seg = 0, perPitch = 10, surf = 2, cx = 0, cy = 0 }) {
  const mb = new MeshBuilder();
  const na = seg || clamp(Math.ceil(TAU2 * rMajor / 0.05), 28, 96);
  const nz = Math.max(4, Math.ceil((z1 - z0) / pitch * perPitch));
  const radius = (th, z) => {
    let u = (z - z0) / pitch - th / TAU2;
    u -= Math.floor(u);
    const tri = 1 - Math.abs(2 * u - 1); // 0..1..0
    const prof = clamp((tri - 0.12) / 0.76, 0, 1);
    let r = rMajor - depth * (internal ? prof : 1 - prof);
    if (tip > 0) {
      const k = clamp((z - z0) / tip, 0, 1);
      r *= 0.55 + 0.45 * k;
    }
    return r;
  };
  const P = [];
  for (let j = 0; j <= nz; j++) {
    const z = z0 + (z1 - z0) * (j / nz);
    for (let i = 0; i <= na; i++) {
      const th = (i / na) * TAU2;
      const r = radius(th, z);
      P.push([cx + r * Math.cos(th), cy + r * Math.sin(th), z]);
    }
  }
  const W = na + 1;
  const N = P.map(() => [0, 0, 0]);
  const faces = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < na; i++) {
      const a = j * W + i, b = a + 1, c = a + W + 1, d = a + W;
      if (internal) faces.push([a, c, b], [a, d, c]); else faces.push([a, b, c], [a, c, d]);
    }
  }
  for (const [a, b, c] of faces) {
    const u = [P[b][0] - P[a][0], P[b][1] - P[a][1], P[b][2] - P[a][2]];
    const v = [P[c][0] - P[a][0], P[c][1] - P[a][1], P[c][2] - P[a][2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const k of [a, b, c]) { N[k][0] += n[0]; N[k][1] += n[1]; N[k][2] += n[2]; }
  }
  for (let j = 0; j <= nz; j++) { // stitch the seam
    const a = j * W, b = j * W + na;
    for (let k = 0; k < 3; k++) { const s = N[a][k] + N[b][k]; N[a][k] = s; N[b][k] = s; }
  }
  P.forEach((p, k) => {
    const l = Math.hypot(...N[k]) || 1;
    mb.v(p[0], p[1], p[2], N[k][0] / l, N[k][1] / l, N[k][2] / l, surf);
  });
  for (const [a, b, c] of faces) mb.tri(a, b, c);
  return mb.build();
}

// A tapped, countersunk screw hole liner: countersink cone + thread + floor.
export function holeLiner({ x, y, r, top, bottom, cs = 0.09, pitch = 0.22, threaded = true }) {
  const mb = new MeshBuilder();
  // countersink from (r+cs, top) down to (r, top-cs); normals face inward
  revolve([[r + cs, top, 1], [r, top - cs, 1]], { cx: x, cy: y, mb });
  if (threaded) {
    mb.add(thread({ rMajor: r, depth: pitch * 0.45, pitch, z0: bottom, z1: top - cs, internal: true, cx: x, cy: y, surf: 3, perPitch: 8 }));
  } else {
    revolve([[r, top - cs, 2], [r, bottom, 2]], { cx: x, cy: y, mb });
  }
  revolve([[r, bottom, 3], [0, bottom, 3]], { cx: x, cy: y, mb });
  return mb.build();
}

// ribbon swept along a 3D polyline with a rectangular section (w across, h in z)
export function ribbon(points, w, h, surf = 0, mbIn = null) {
  const mb = mbIn || new MeshBuilder();
  const n = points.length;
  const frames = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    return [-ty / l, tx / l];
  });
  const hw = w / 2, hh = h / 2;
  const corners = [
    // [offset sideways, offset z, normal side, normal z]
    [[-hw, hh], [hw, hh], [0, 1]],
    [[hw, hh], [hw, -hh], [1, 0]],
    [[hw, -hh], [-hw, -hh], [0, -1]],
    [[-hw, -hh], [-hw, hh], [-1, 0]],
  ];
  for (const [c0, c1, nn] of corners) {
    const base = mb.count;
    for (let i = 0; i < n; i++) {
      const p = points[i], s = frames[i];
      for (const c of [c0, c1]) {
        mb.v(p[0] + s[0] * c[0], p[1] + s[1] * c[0], p[2] + c[1], s[0] * nn[0], s[1] * nn[0], nn[1], surf);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      const a = base + i * 2;
      mb.quad(a, a + 1, a + 3, a + 2);
    }
  }
  for (const [i, dir] of [[0, -1], [n - 1, 1]]) {
    const p = points[i], s = frames[i], t = [s[1] * dir, -s[0] * dir];
    const v = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map((c) => mb.v(p[0] + s[0] * c[0], p[1] + s[1] * c[0], p[2] + c[1], t[0], t[1], 0, surf));
    if (dir > 0) mb.quad(v[0], v[1], v[2], v[3]); else mb.quad(v[0], v[3], v[2], v[1]);
  }
  return mbIn ? mb : mb.build();
}

// round tube along a 3D polyline
export function tube(points, radius, sides = 8, surf = 0) {
  const mb = new MeshBuilder();
  const n = points.length;
  const V = THREE.Vector3;
  let up = new V(0, 0, 1);
  const ring = [];
  for (let i = 0; i < n; i++) {
    const a = new V(...points[Math.max(0, i - 1)]), b = new V(...points[Math.min(n - 1, i + 1)]);
    const t = b.sub(a).normalize();
    let ref = Math.abs(t.dot(up)) > 0.95 ? new V(1, 0, 0) : up;
    const u = new V().crossVectors(ref, t).normalize(), v = new V().crossVectors(t, u);
    const r = typeof radius === 'function' ? radius(i / (n - 1)) : radius;
    const base = mb.count;
    for (let k = 0; k <= sides; k++) {
      const th = (k / sides) * TAU2;
      const nx = u.x * Math.cos(th) + v.x * Math.sin(th), ny = u.y * Math.cos(th) + v.y * Math.sin(th), nz = u.z * Math.cos(th) + v.z * Math.sin(th);
      mb.v(points[i][0] + nx * r, points[i][1] + ny * r, points[i][2] + nz * r, nx, ny, nz, surf);
    }
    ring.push(base);
  }
  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const a = ring[i] + k, b = ring[i] + k + 1, c = ring[i + 1] + k + 1, d = ring[i + 1] + k;
      mb.quad(a, b, c, d);
    }
  }
  return mb.build();
}

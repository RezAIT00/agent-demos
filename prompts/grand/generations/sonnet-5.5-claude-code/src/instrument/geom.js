// Geometry helpers for the piano. Everything is in world units (1 unit = 1 mm of piano).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
/** Matrix from position, YXZ euler angles and scale. */
export function T(x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ'));
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(sx, sy, sz));
}

/** Give a geometry an index and a uv attribute so any two can be merged. */
export function normalise(g) {
  if (!g.index) {
    const n = g.attributes.position.count;
    const idx = new (n > 65535 ? Uint32Array : Uint16Array)(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  g.groups.length = 0;
  return g;
}

export function setConstant(g, name, value) {
  const n = g.attributes.position.count;
  const a = new Float32Array(n);
  a.fill(value);
  g.setAttribute(name, new THREE.BufferAttribute(a, 1));
  return g;
}

export function merge(list) {
  const geos = list.map(normalise);
  const out = mergeGeometries(geos, false);
  if (!out) {
    const names = geos.map((g) => Object.keys(g.attributes).sort().join('+'));
    throw new Error(`instrument: merge failed (${[...new Set(names)].join(' | ')})`);
  }
  return out;
}

/**
 * Collects many small geometries into one mesh per material (and per spatial chunk).
 * add(materialKey, geometry, matrix?, attrs?) : attrs = {aNote: 3} constant attributes.
 */
export function createBins({ chunk = 0 } = {}) {
  const bins = new Map();
  return {
    add(key, geometry, matrix = null, attrs = null) {
      const g = geometry.clone();
      if (matrix) g.applyMatrix4(matrix);
      normalise(g);
      if (attrs) for (const k of Object.keys(attrs)) setConstant(g, k, attrs[k]);
      let id = key;
      if (chunk > 0) {
        g.computeBoundingBox();
        const c = g.boundingBox;
        id = `${key}@${Math.floor((c.min.x + c.max.x) / 2 / chunk)}_${Math.floor((c.min.z + c.max.z) / 2 / chunk)}`;
      }
      let b = bins.get(id);
      if (!b) bins.set(id, (b = { key, list: [] }));
      b.list.push(g);
    },
    /** make(key) -> material. Returns the meshes. */
    flush(group, make, { name = 'bin', onMesh = null } = {}) {
      const meshes = [];
      for (const [id, b] of bins) {
        const g = merge(b.list);
        g.computeBoundingSphere();
        const mesh = new THREE.Mesh(g, make(b.key));
        mesh.name = `${name}:${id}`;
        onMesh?.(mesh, b.key);
        group.add(mesh);
        meshes.push(mesh);
      }
      bins.clear();
      return meshes;
    },
  };
}

export const rbox = (w, h, d, r = 0.4, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

export const cyl = (rTop, rBottom, h, seg = 16, open = false) => new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1, open);

export const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg);

/** Extrude a polygon [[x,y]] along z (centred), with optional bevel and round holes. */
export function extrudeXY(points, depth, { bevel = 0, bevelSegments = 2, holes = [], curveSegments = 16 } = {}) {
  const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) {
    const path = new THREE.Path();
    if (Array.isArray(h)) path.setFromPoints(h.map((p) => new THREE.Vector2(p[0], p[1])));
    else path.absellipse(h.x, h.y, h.rx ?? h.r, h.ry ?? h.r, 0, Math.PI * 2, true);
    shape.holes.push(path);
  }
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel,
    bevelOffset: -bevel, bevelSegments, curveSegments,
  });
  g.translate(0, 0, -(depth - 2 * bevel) / 2);
  return g;
}

/** Plate-like slab: polygon [[x,z]] extruded upward from y0 to y1, bevelled edges. */
export function slabXZ(points, y0, y1, { bevel = 0, holes = [], bevelSegments = 2, curveSegments = 18 } = {}) {
  const g = extrudeXY(points.map((p) => [p[0], -p[1]]), y1 - y0, {
    bevel, bevelSegments, curveSegments,
    holes: holes.map((h) => (Array.isArray(h) ? h.map((p) => [p[0], -p[1]]) : { x: h.x, y: -h.z, rx: h.rx ?? h.r, ry: h.rz ?? h.r })),
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** Densify a polyline with a centripetal Catmull-Rom curve. */
export function smoothPath(pts, spacing = 12, { closed = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), closed, 'centripetal');
  const n = Math.max(2, Math.ceil(curve.getLength() / spacing));
  return curve.getSpacedPoints(n).map((v) => [v.x, v.y, v.z]);
}

// Profile vertices with normals: hard edges where the corner is sharper than `crease`.
function profileVerts(profile, closed, crease) {
  const n = profile.length;
  const edges = closed ? n : n - 1;
  const en = [];
  for (let i = 0; i < edges; i++) {
    const a = profile[i], b = profile[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    en.push([dy / l, -dx / l]); // outward for a counter-clockwise profile
  }
  const verts = [];
  const startOf = new Array(edges), endOf = new Array(edges);
  const cos = Math.cos(crease);
  for (let i = 0; i < n; i++) {
    const prev = closed ? (i - 1 + edges) % edges : i - 1;
    const next = i < edges ? i : -1;
    const a = prev >= 0 ? en[prev] : null;
    const b = next >= 0 ? en[next] : null;
    if (a && b && a[0] * b[0] + a[1] * b[1] >= cos) {
      const l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
      verts.push({ p: profile[i], n: [(a[0] + b[0]) / l, (a[1] + b[1]) / l], v: i / edges });
      endOf[prev] = startOf[next] = verts.length - 1;
    } else {
      if (a) { verts.push({ p: profile[i], n: a, v: i / edges }); endOf[prev] = verts.length - 1; }
      if (b) { verts.push({ p: profile[i], n: b, v: i / edges }); startOf[next] = verts.length - 1; }
    }
  }
  // the closing vertex gets v = 1 so uvs do not wrap backwards
  if (closed) {
    const e = edges - 1;
    const src = verts[endOf[e]];
    verts.push({ p: src.p, n: src.n, v: 1 });
    endOf[e] = verts.length - 1;
  }
  return { verts, strips: startOf.map((s, i) => [s, endOf[i]]) };
}

/**
 * Sweep a 2D profile [[side, up]] (counter-clockwise) along a path [[x,y,z]].
 * side = cross(worldUp, tangent), up = cross(tangent, side).
 * scale(i, u) -> [sSide, sUp] or null; offset(i, u) -> [side, up].
 */
export function sweep(path, profile, { closed = true, caps = true, crease = 0.6, scale = null, offset = null, flatUp = true } = {}) {
  const { verts, strips } = profileVerts(profile, closed, crease);
  const m = path.length;
  const pos = [], nor = [], uv = [], idx = [];
  const P = path.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const up = new THREE.Vector3(0, 1, 0);
  const Tn = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), v = new THREE.Vector3(), nn = new THREE.Vector3();
  let length = 0;
  const frames = [];
  for (let i = 0; i < m; i++) {
    if (i) length += P[i].distanceTo(P[i - 1]);
    Tn.subVectors(P[Math.min(m - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
    if (flatUp) {
      S.crossVectors(up, Tn);
      if (S.lengthSq() < 1e-8) S.set(1, 0, 0);
      S.normalize();
    } else S.set(1, 0, 0);
    U.crossVectors(Tn, S).normalize();
    const s = scale ? scale(i, length) : null;
    const o = offset ? offset(i, length) : null;
    const f = { P: P[i], S: S.clone(), U: U.clone(), T: Tn.clone(), sa: s ? s[0] : 1, sb: s ? s[1] : 1, oa: o ? o[0] : 0, ob: o ? o[1] : 0 };
    frames.push(f);
    for (const pv of verts) {
      v.copy(f.P).addScaledVector(f.S, pv.p[0] * f.sa + f.oa).addScaledVector(f.U, pv.p[1] * f.sb + f.ob);
      pos.push(v.x, v.y, v.z);
      nn.set(0, 0, 0).addScaledVector(f.S, pv.n[0] / f.sa).addScaledVector(f.U, pv.n[1] / f.sb).normalize();
      nor.push(nn.x, nn.y, nn.z);
      uv.push(length, pv.v);
    }
  }
  const w = verts.length;
  for (let i = 0; i < m - 1; i++) {
    for (const [a, b] of strips) {
      const A = i * w + a, B = i * w + b, C = (i + 1) * w + b, D = (i + 1) * w + a;
      idx.push(A, B, D, B, C, D);
    }
  }
  if (caps && closed) {
    const contour = profile.map((p) => new THREE.Vector2(p[0], p[1]));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const [f, dir] of [[frames[0], -1], [frames[m - 1], 1]]) {
      const base = pos.length / 3;
      for (const p of profile) {
        v.copy(f.P).addScaledVector(f.S, p[0] * f.sa + f.oa).addScaledVector(f.U, p[1] * f.sb + f.ob);
        pos.push(v.x, v.y, v.z);
        nor.push(f.T.x * dir, f.T.y * dir, f.T.z * dir);
        uv.push(p[0], p[1]);
      }
      for (const t of tris) {
        const [a, b, c] = t;
        const ccw = (contour[b].x - contour[a].x) * (contour[c].y - contour[a].y) - (contour[b].y - contour[a].y) * (contour[c].x - contour[a].x) > 0;
        if (ccw === dir > 0) idx.push(base + a, base + b, base + c);
        else idx.push(base + a, base + c, base + b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  return g;
}

/** Counter-clockwise rounded rectangle profile centred on (cx, cy). */
export function roundRect(w, h, r, cx = 0, cy = 0, seg = 4) {
  const pts = [];
  const hw = w / 2 - r, hh = h / 2 - r;
  for (const [sx, sy, a0] of [[1, -1, -Math.PI / 2], [1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI]]) {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push([cx + sx * hw + r * Math.cos(a), cy + sy * hh + r * Math.sin(a)]);
    }
  }
  return pts;
}

/** Tube through points with uv.x = length along it, uv.y = 0..1 around. */
export function tube(points, radius, radial = 8, segments = 0, { tension = 'centripetal', closedEnds = false } = {}) {
  const curve = points.length === 2
    ? new THREE.LineCurve3(new THREE.Vector3(...points[0]), new THREE.Vector3(...points[1]))
    : new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, tension);
  const segs = segments || (points.length === 2 ? 1 : points.length * 6);
  const g = new THREE.TubeGeometry(curve, segs, radius, radial, false);
  const length = curve.getLength();
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * length);
  return g;
}

/** A cylinder from a to b. */
export function rod(a, b, radius, seg = 10, radiusB = radius, open = false) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const len = d.length();
  const g = new THREE.CylinderGeometry(radiusB, radius, len, seg, 1, open);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(va.x, va.y, va.z);
  return g;
}

export function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Distance in plan from (x,z) to a 3D polyline; returns {d, y}. */
export function planDistance(x, z, path) {
  let best = Infinity, y = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const ex = b[0] - a[0], ez = b[2] - a[2];
    const t = clamp(((x - a[0]) * ex + (z - a[2]) * ez) / (ex * ex + ez * ez || 1), 0, 1);
    const d = Math.hypot(x - a[0] - ex * t, z - a[2] - ez * t);
    if (d < best) { best = d; y = a[1] + (b[1] - a[1]) * t; }
  }
  return { d: best, y };
}

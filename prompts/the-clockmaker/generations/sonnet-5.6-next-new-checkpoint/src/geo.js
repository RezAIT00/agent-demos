// Procedural geometry: gear profiles, bevelled extrusions, lathes, screws, jewels, tubes.
// 2D shapes live in (u, v) and map to 3D (x = u, z = v); height is +y.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FIN = { TOP: 0, BEVEL: 1, SIDE: 2, ALT: 3, ALT2: 4, BOTTOM: 5 };
const TAU = Math.PI * 2;

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- mesh builder
export class MB {
  constructor() { this.p = []; this.n = []; this.f = []; }
  tri(a, b, c, na, nb, nc, fa, fb = fa, fc = fa) {
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.n.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]);
    this.f.push(fa, fb, fc);
  }
  // triangle whose winding is fixed up so it faces along its normals
  triN(a, b, c, na, nb, nc, f) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    const d = gx * (na[0] + nb[0] + nc[0]) + gy * (na[1] + nb[1] + nc[1]) + gz * (na[2] + nb[2] + nc[2]);
    if (d >= 0) this.tri(a, b, c, na, nb, nc, f);
    else this.tri(a, c, b, na, nc, nb, f);
  }
  quad(a, b, c, d, na, nb, nc, nd, f) {
    this.triN(a, b, c, na, nb, nc, f);
    this.triN(a, c, d, na, nc, nd, f);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('finish', new THREE.Float32BufferAttribute(this.f, 1));
    g.computeBoundingSphere();
    return g;
  }
}

export function setFinish(g, fin) {
  const n = g.attributes.position.count;
  g.setAttribute('finish', new THREE.Float32BufferAttribute(new Float32Array(n).fill(fin), 1));
  return g;
}

// make any three primitive compatible (non indexed, position/normal/finish only)
export function prep(g, fin = 0) {
  let h = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(h.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'finish') h.deleteAttribute(k);
  if (!h.attributes.finish) setFinish(h, fin);
  return h;
}
export function merge(list) {
  const g = mergeGeometries(list.map((x) => prep(x)), false);
  g.computeBoundingSphere();
  return g;
}
export function xf(g, { p = [0, 0, 0], r = [0, 0, 0], s = 1, q = null } = {}) {
  const m = new THREE.Matrix4();
  const quat = q || new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2]));
  const sc = Array.isArray(s) ? s : [s, s, s];
  m.compose(new THREE.Vector3(...p), quat, new THREE.Vector3(...sc));
  const h = prep(g);
  h.applyMatrix4(m);
  return h;
}

// ---------------------------------------------------------------- 2D helpers
export function area(loop) {
  let a = 0;
  for (let i = 0; i < loop.length; i++) {
    const p = loop[i], q = loop[(i + 1) % loop.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}
export function circle(r, n = 48, cx = 0, cy = 0) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return out;
}
function dedupe(loop, eps) {
  const out = [];
  for (const p of loop) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > eps) out.push(p);
  }
  while (out.length > 3 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= eps) out.pop();
  return out;
}

// Closed Catmull-Rom through control points -> smooth loop
export function smoothLoop(ctrl, per = 12) {
  const out = [], n = ctrl.length;
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n], p1 = ctrl[i], p2 = ctrl[(i + 1) % n], p3 = ctrl[(i + 2) % n];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const f = (j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  return out;
}

// Per-vertex data for a loop with material on the left of the walking direction.
function loopData(loop, sharpDeg) {
  const n = loop.length, seg = [];
  for (let i = 0; i < n; i++) {
    const a = loop[i], b = loop[(i + 1) % n];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    seg.push({ inx: -dy, iny: dx });
  }
  const cosSharp = Math.cos((sharpDeg * Math.PI) / 180);
  const vert = [];
  for (let i = 0; i < n; i++) {
    const s0 = seg[(i - 1 + n) % n], s1 = seg[i];
    const dot = s0.inx * s1.inx + s0.iny * s1.iny;
    let mx = s0.inx + s1.inx, my = s0.iny + s1.iny;
    const k = 1 / Math.max(0.35, 1 + dot);
    mx *= k; my *= k; // miter offset per unit inset
    const smooth = dot > cosSharp;
    const ml = Math.hypot(s0.inx + s1.inx, s0.iny + s1.iny) || 1;
    vert.push({ mx, my, smooth, ax: (s0.inx + s1.inx) / ml, ay: (s0.iny + s1.iny) / ml });
  }
  return { seg, vert };
}

/**
 * Bevelled extrusion of a 2D shape with holes.
 * opts: h height, y base, b bevel width, bh bevel height, bk bevel segments, bottom (bool),
 *       fin {top, bevel, side}
 */
export function extrude(outer, holes = [], opts = {}) {
  const { h = 1, y = 0, b = 0.05, bh = b, bk = 3, bottom = true, sharp = 38 } = opts;
  const fin = { top: FIN.TOP, bevel: FIN.BEVEL, side: FIN.SIDE, ...(opts.fin || {}) };
  const loops = [];
  const eps = Math.max(1e-9, b * 0.02);
  let o = dedupe(outer, eps);
  if (area(o) < 0) o = o.slice().reverse();
  loops.push(o);
  for (const hh of holes) {
    let l = dedupe(hh, eps);
    if (area(l) > 0) l = l.slice().reverse();
    loops.push(l);
  }
  const mb = new MB();
  const data = loops.map((l) => loopData(l, sharp));
  const inset = (li, i, d) => {
    const p = loops[li][i], v = data[li].vert[i];
    return [p[0] + v.mx * d, p[1] + v.my * d];
  };
  // profile from top face down: {d: inset, y, nIn (inward component sign handled), ny}
  const prof = [];
  const K = Math.max(1, bk);
  for (let k = 0; k <= K; k++) {
    const a = (k / K) * (Math.PI / 2);
    prof.push({ d: b * (1 - Math.sin(a)), y: y + h - bh * (1 - Math.cos(a)), out: Math.sin(a) * bh, up: Math.cos(a) * b, fin: fin.bevel });
  }
  const strips = [];
  for (let k = 0; k < K; k++) strips.push([prof[k], prof[k + 1], fin.bevel, false]);
  // side wall
  const sideTop = { d: 0, y: y + h - bh, out: 1, up: 0 };
  const sideBot = { d: 0, y: y + (bottom ? bh : 0), out: 1, up: 0 };
  strips.push([sideTop, sideBot, fin.side, false]);
  if (bottom) {
    for (let k = 0; k < K; k++) {
      const a0 = (k / K) * (Math.PI / 2), a1 = ((k + 1) / K) * (Math.PI / 2);
      const q = (a) => ({ d: b * (1 - Math.cos(a)), y: y + bh * (1 - Math.sin(a)), out: Math.cos(a) * bh, up: -Math.sin(a) * b });
      strips.push([q(a0), q(a1), fin.bevel, false]);
    }
  }
  for (let li = 0; li < loops.length; li++) {
    const l = loops[li], n = l.length, { seg, vert } = data[li];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const dirI = vert[i].smooth ? [vert[i].ax, vert[i].ay] : [seg[i].inx, seg[i].iny];
      const dirJ = vert[j].smooth ? [vert[j].ax, vert[j].ay] : [seg[i].inx, seg[i].iny];
      for (const [p0, p1, f] of strips) {
        const nrm = (dir, pr) => {
          const x = -dir[0] * pr.out, z = -dir[1] * pr.out, yy = pr.up;
          const ll = Math.hypot(x, yy, z) || 1;
          return [x / ll, yy / ll, z / ll];
        };
        const a = inset(li, i, p0.d), bb = inset(li, j, p0.d), c = inset(li, j, p1.d), d = inset(li, i, p1.d);
        mb.quad([a[0], p0.y, a[1]], [bb[0], p0.y, bb[1]], [c[0], p1.y, c[1]], [d[0], p1.y, d[1]],
          nrm(dirI, p0), nrm(dirJ, p0), nrm(dirJ, p1), nrm(dirI, p1), f);
      }
    }
  }
  // caps
  const cap = (yy, ny, f) => {
    const pts = loops.map((l, li) => l.map((_, i) => inset(li, i, b)));
    const contour = pts[0].map((p) => new THREE.Vector2(p[0], p[1]));
    const hs = pts.slice(1).map((l) => l.map((p) => new THREE.Vector2(p[0], p[1])));
    const faces = THREE.ShapeUtils.triangulateShape(contour, hs);
    const all = contour.concat(...hs);
    for (const [i0, i1, i2] of faces) {
      const a = all[i0], bb = all[i1], c = all[i2];
      const nn = [0, ny, 0];
      mb.triN([a.x, yy, a.y], [bb.x, yy, bb.y], [c.x, yy, c.y], nn, nn, nn, f);
    }
  };
  cap(y + h, 1, fin.top);
  if (bottom) cap(y, -1, FIN.BOTTOM);
  return mb.build();
}

/**
 * Surface of revolution about +y. profile: [[r, y, finish?], ...] walked counter-clockwise in
 * (r, y): bottom-inner -> bottom-outer -> top-outer -> top-inner.
 */
export function lathe(profile, seg = 48, { sharp = 35, a0 = 0, arc = TAU } = {}) {
  const mb = new MB();
  const n = profile.length;
  const sn = [];
  for (let i = 0; i < n - 1; i++) {
    const dr = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1];
    const l = Math.hypot(dr, dy) || 1;
    sn.push([dy / l, -dr / l]);
  }
  const cs = Math.cos((sharp * Math.PI) / 180);
  const vn = (i, segIdx) => {
    const other = i === segIdx ? segIdx - 1 : segIdx + 1;
    const a = sn[segIdx], b = sn[other];
    if (b && a[0] * b[0] + a[1] * b[1] > cs) {
      const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    }
    return a;
  };
  for (let s = 0; s < seg; s++) {
    const t0 = a0 + (s / seg) * arc, t1 = a0 + ((s + 1) / seg) * arc;
    const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
    for (let i = 0; i < n - 1; i++) {
      const [r0, y0, f0] = profile[i], [r1, y1] = profile[i + 1];
      const na = vn(i, i), nb = vn(i + 1, i);
      const P = (r, y, c, sinv) => [r * c, y, r * sinv];
      const N = (nn, c, sinv) => [nn[0] * c, nn[1], nn[0] * sinv];
      mb.quad(P(r0, y0, c0, s0), P(r0, y0, c1, s1), P(r1, y1, c1, s1), P(r1, y1, c0, s0),
        N(na, c0, s0), N(na, c1, s1), N(nb, c1, s1), N(nb, c0, s0), f0 ?? 0);
    }
  }
  return mb.build();
}

// ---------------------------------------------------------------- gear outlines
export function cycloidWheel(z, m, { add = 1.28, ded = 1.55, thick = 1.54, steps = 7 } = {}) {
  const r = (m * z) / 2, ra = r + add * m, rf = r - ded * m;
  const half = thick * m / 2 / r;
  const out = [];
  const P = (rr, a) => out.push([rr * Math.cos(a), rr * Math.sin(a)]);
  for (let k = 0; k < z; k++) {
    const c = (k / z) * TAU;
    const prevGapMid = c - Math.PI / z;
    P(rf, prevGapMid);
    P(rf, c - half * 1.12);
    P(rf + 0.3 * m, c - half);
    P(r, c - half);
    for (let s = 1; s < steps; s++) { const a = (s / steps) * Math.PI / 2; P(r + (ra - r) * Math.sin(a), c - half * (0.12 + 0.88 * Math.cos(a))); }
    P(ra, c - half * 0.1);
    P(ra, c + half * 0.1);
    for (let s = steps - 1; s >= 1; s--) { const a = (s / steps) * Math.PI / 2; P(r + (ra - r) * Math.sin(a), c + half * (0.12 + 0.88 * Math.cos(a))); }
    P(r, c + half);
    P(rf + 0.3 * m, c + half);
    P(rf, c + half * 1.12);
  }
  return out;
}
export function pinion(z, m, { add = 0.62, ded = 1.5, thick = 1.1, steps = 6 } = {}) {
  const r = (m * z) / 2, rf = r - ded * m, ra = r + add * m;
  const half = thick * m / 2 / r;
  const out = [];
  const P = (rr, a) => out.push([rr * Math.cos(a), rr * Math.sin(a)]);
  for (let k = 0; k < z; k++) {
    const c = (k / z) * TAU;
    P(rf, c - Math.PI / z);
    P(rf, c - half * 1.15);
    P(r, c - half);
    for (let s = 1; s <= steps; s++) { const a = (s / steps) * Math.PI / 2; P(r + (ra - r) * Math.sin(a), c - half * Math.cos(a)); }
    for (let s = steps - 1; s >= 1; s--) { const a = (s / steps) * Math.PI / 2; P(r + (ra - r) * Math.sin(a), c + half * Math.cos(a)); }
    P(r, c + half);
    P(rf, c + half * 1.15);
  }
  return out;
}
export function involute(z, m, { alpha = 20, add = 1, ded = 1.25, steps = 6 } = {}) {
  const a0 = (alpha * Math.PI) / 180;
  const r = (m * z) / 2, rb = r * Math.cos(a0), ra = r + add * m, rf = r - ded * m;
  const inv = (a) => Math.tan(a) - a;
  const s = (Math.PI * m) / 2 * 0.96;
  const halfAt = (rho) => s / (2 * r) + inv(a0) - inv(Math.acos(Math.min(1, rb / rho)));
  const rs = Math.max(rb, rf);
  const out = [];
  const P = (rr, a) => out.push([rr * Math.cos(a), rr * Math.sin(a)]);
  for (let k = 0; k < z; k++) {
    const c = (k / z) * TAU;
    P(rf, c - Math.PI / z);
    if (rf < rb) P(rf, c - halfAt(rs));
    for (let i = 0; i <= steps; i++) { const rho = rs + (ra - rs) * (i / steps); P(rho, c - Math.max(0, halfAt(rho))); }
    for (let i = steps; i >= 0; i--) { const rho = rs + (ra - rs) * (i / steps); P(rho, c + Math.max(0, halfAt(rho))); }
    if (rf < rb) P(rf, c + halfAt(rs));
  }
  return out;
}

// Windows ("crossings") between spokes
export function crossings(n, rin, rout, width, { curve = 0, phase = 0, round = 0.18, steps = 20 } = {}) {
  const holes = [];
  for (let k = 0; k < n; k++) {
    const a0 = phase + (k / n) * TAU, a1 = phase + ((k + 1) / n) * TAU;
    const pts = [];
    const hw = (rho) => Math.asin(Math.min(0.9, width / 2 / rho));
    const off = (rho) => curve * Math.sin(((rho - rin) / (rout - rin)) * Math.PI);
    const rr = (rout - rin) * round;
    // outer arc
    const o0 = a0 + hw(rout) + rr / rout + off(rout), o1 = a1 - hw(rout) - rr / rout + off(rout);
    for (let i = 0; i <= steps; i++) { const a = o0 + (o1 - o0) * (i / steps); pts.push([rout * Math.cos(a), rout * Math.sin(a)]); }
    // down the far spoke
    for (let i = 0; i <= 8; i++) {
      const rho = rout - rr - (rout - rin - 2 * rr) * (i / 8);
      const a = a1 - hw(rho) + off(rho);
      pts.push([rho * Math.cos(a), rho * Math.sin(a)]);
    }
    const i0 = a1 - hw(rin) - rr / rin + off(rin), i1 = a0 + hw(rin) + rr / rin + off(rin);
    if (i0 > i1) for (let i = 0; i <= 8; i++) { const a = i0 + (i1 - i0) * (i / 8); pts.push([rin * Math.cos(a), rin * Math.sin(a)]); }
    for (let i = 0; i <= 8; i++) {
      const rho = rin + rr + (rout - rin - 2 * rr) * (i / 8);
      const a = a0 + hw(rho) + off(rho);
      pts.push([rho * Math.cos(a), rho * Math.sin(a)]);
    }
    holes.push(pts);
  }
  return holes;
}

// Club-toothed Swiss lever escape wheel; tips on radius R, teeth lean toward +angle.
export function escapeOutline(R, z = 20) {
  const out = [];
  const pitch = TAU / z, d = Math.PI / 180;
  const P = (rf, a) => out.push([R * rf * Math.cos(a), R * rf * Math.sin(a)]);
  for (let k = 0; k < z; k++) {
    const c = k * pitch;
    P(0.715, c - 12.0 * d);
    P(0.72, c - 9.0 * d);
    P(0.80, c - 5.6 * d);   // back of the tooth sweeping forward
    P(0.885, c - 3.0 * d);
    P(0.955, c - 1.9 * d);
    P(1.0, c - 1.6 * d);    // heel of the club
    P(1.0, c - 1.2 * d);
    P(0.972, c + 1.5 * d);  // impulse face
    P(0.944, c + 3.9 * d);  // toe / locking corner
    P(0.925, c + 3.5 * d);
    P(0.875, c + 1.4 * d);  // locking face
    P(0.80, c - 0.6 * d);
    P(0.735, c - 1.2 * d);
    P(0.715, c + 1.2 * d);
  }
  return out;
}

// ---------------------------------------------------------------- small parts
// Slotted screw head, radius 1, top at y = h. Finish: TOP polished, slot ALT.
export function screwHead(h = 0.55, slot = 0.22) {
  const half = slot / 2, a = Math.asin(half), parts = [];
  for (const sgn of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 28; i++) { const t = a + ((Math.PI - 2 * a) * i) / 28; pts.push([Math.cos(t), sgn * Math.sin(t)]); }
    parts.push(extrude(pts, [], { h: h, b: 0.09, bh: 0.09, bk: 3, bottom: false, fin: { top: FIN.TOP, bevel: FIN.BEVEL, side: FIN.SIDE } }));
  }
  parts.push(lathe([[0, 0, FIN.ALT], [0.9, 0, FIN.ALT], [0.9, h * 0.45, FIN.ALT], [0, h * 0.45, FIN.ALT]], 24));
  return merge(parts);
}

// Ruby bearing jewel of outer radius 1: domed ring with an oil sink and a hole.
export function jewelRing(hole = 0.2) {
  return lathe([
    [hole, -0.4], [1.0, -0.4], [1.0, 0.02], [0.985, 0.14], [0.93, 0.25], [0.83, 0.33], [0.70, 0.36],
    [0.62, 0.335], [0.52, 0.25], [0.40, 0.17], [0.30, 0.13], [hole * 1.15, 0.12], [hole, 0.08], [hole, -0.4],
  ], 56, { sharp: 50 });
}
// steel pivot end poking up through a jewel, radius 1
export function pivotEnd() {
  return lathe([[0, -1], [1, -1], [1, 0.55], [0.88, 0.8], [0.6, 0.93], [0.3, 0.99], [0, 1.0]], 24, { sharp: 50 });
}
// the oil held in the sink around the pivot
export function oilMeniscus(hole = 0.2) {
  return lathe([[hole * 0.95, 0.12], [0.5, 0.18], [0.47, 0.205], [0.36, 0.2], [0.26, 0.215], [hole * 0.95, 0.27]], 40, { sharp: 70 });
}
// polished gold chaton of outer radius 1 around a jewel of radius ri
export function chatonRing(ri = 0.62) {
  return lathe([
    [ri, -0.3], [1.0, -0.3], [1.0, 0.12, FIN.BEVEL], [0.9, 0.22], [ri + 0.12, 0.22, FIN.BEVEL], [ri, 0.1], [ri, -0.3],
  ], 56, { sharp: 30 });
}

// tube of circular (or elliptical) section along points
export function tube(points, radius, sides = 10, { closed = false, ry = radius, cap = true, finish = 0 } = {}) {
  const mb = new MB();
  const n = points.length;
  const V = points.map((p) => new THREE.Vector3(...p));
  const T = V.map((_, i) => {
    const a = closed ? V[(i - 1 + n) % n] : V[Math.max(0, i - 1)];
    const b = closed ? V[(i + 1) % n] : V[Math.min(n - 1, i + 1)];
    return b.clone().sub(a).normalize();
  });
  let U = new THREE.Vector3(0, 1, 0);
  if (Math.abs(T[0].dot(U)) > 0.95) U.set(1, 0, 0);
  const rings = [];
  for (let i = 0; i < n; i++) {
    const side = new THREE.Vector3().crossVectors(T[i], U).normalize();
    const up = new THREE.Vector3().crossVectors(side, T[i]).normalize();
    U = up;
    const rr = typeof radius === 'function' ? radius(i / (n - 1)) : radius;
    const rry = typeof ry === 'function' ? ry(i / (n - 1)) : typeof radius === 'function' ? rr : ry;
    const ring = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * TAU;
      const c = Math.cos(a), s = Math.sin(a);
      const p = V[i].clone().addScaledVector(side, c * rr).addScaledVector(up, s * rry);
      const nn = side.clone().multiplyScalar(c / rr).addScaledVector(up, s / rry).normalize();
      ring.push([p.toArray(), nn.toArray()]);
    }
    rings.push(ring);
  }
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const A = rings[i], B = rings[(i + 1) % n];
    for (let k = 0; k < sides; k++) {
      const k1 = (k + 1) % sides;
      mb.quad(A[k][0], A[k1][0], B[k1][0], B[k][0], A[k][1], A[k1][1], B[k1][1], B[k][1], finish);
    }
  }
  if (!closed && cap) {
    for (const [i, sgn] of [[0, -1], [n - 1, 1]]) {
      const nn = T[i].clone().multiplyScalar(sgn).toArray();
      const c = V[i].toArray();
      for (let k = 0; k < sides; k++) mb.triN(c, rings[i][k][0], rings[i][(k + 1) % sides][0], nn, nn, nn, finish);
    }
  }
  return mb.build();
}

// faceted gem (flat normals)
export function facetGem(radius = 1, detail = 1, squash = 0.75) {
  const g = new THREE.IcosahedronGeometry(radius, detail).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * squash);
  g.computeVertexNormals();
  return prep(g, 0);
}
export function sphere(r = 1, w = 64, h = 48) { return prep(new THREE.SphereGeometry(r, w, h), 0); }
export function box(x, y, z, b = 0) {
  if (!b) return prep(new THREE.BoxGeometry(x, y, z), 0);
  const o = [[-x / 2, -z / 2], [x / 2, -z / 2], [x / 2, z / 2], [-x / 2, z / 2]];
  return extrude(o, [], { h: y, y: -y / 2, b, bh: b, bk: 2 });
}
export function cyl(r, h, seg = 24, b = Math.min(r, h) * 0.12) {
  return lathe([[0, -h / 2], [r - b, -h / 2, FIN.BEVEL], [r, -h / 2 + b, FIN.SIDE], [r, h / 2 - b, FIN.BEVEL], [r - b, h / 2, FIN.TOP], [0, h / 2]], seg, { sharp: 60 });
}
export function torus(R, r, seg = 160, side = 10) { const g = prep(new THREE.TorusGeometry(R, r, side, seg), 0); g.rotateX(Math.PI / 2); return g; }

export function instanced(geo, mat, matrices, colors = null) {
  const m = new THREE.InstancedMesh(geo, mat, matrices.length);
  matrices.forEach((mm, i) => m.setMatrixAt(i, mm));
  if (colors) colors.forEach((c, i) => m.setColorAt(i, c));
  m.instanceMatrix.needsUpdate = true;
  m.computeBoundingSphere();
  return m;
}
export function M(p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const sc = Array.isArray(s) ? s : [s, s, s];
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YXZ')),
    new THREE.Vector3(...sc),
  );
}

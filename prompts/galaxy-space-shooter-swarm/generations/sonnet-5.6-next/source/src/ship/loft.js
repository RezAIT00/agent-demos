// WP-E geometry toolkit: lofted surfaces, samplers, plates, ribbons, tubes, merge helpers. Pure three.js, no globals.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const TILE = 6; // metres of hull covered by one texture tile
const V3 = THREE.Vector3;

/** Loft a surface through rings (arrays of Vector3, equal length M). closed: rings are closed loops. skip[j]: no faces on segment j->j+1 (crease). */
export function loftRings(rings, o = {}) {
  const closed = o.closed !== false;
  const tile = o.tile || TILE, us = o.us ?? 1, vs = o.vs ?? 1, ou = o.ou || 0, ov = o.ov || 0;
  const skip = o.skip || null;
  const R = rings.length, M = rings[0].length, W = closed ? M + 1 : M;
  const pos = new Float32Array(R * W * 3), uv = new Float32Array(R * W * 2), col = new Float32Array(R * W * 3);
  const tint = o.tint || [1, 1, 1];
  const cen = new V3(), prev = new V3();
  let uAcc = 0;
  for (let i = 0; i < R; i++) {
    cen.set(0, 0, 0);
    for (let j = 0; j < M; j++) cen.add(rings[i][j]);
    cen.multiplyScalar(1 / M);
    if (i > 0) uAcc += cen.distanceTo(prev);
    prev.copy(cen);
    let vAcc = 0;
    for (let j = 0; j < W; j++) {
      const p = rings[i][j % M];
      if (j > 0) vAcc += p.distanceTo(rings[i][(j - 1) % M]);
      const k = i * W + j;
      pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
      uv[k * 2] = (uAcc / tile) * us + ou; uv[k * 2 + 1] = (vAcc / tile) * vs + ov;
      let c = tint;
      if (o.shade) c = o.shade(i / (R - 1), j / (W - 1), p, tint);
      col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
    }
  }
  const idx = [];
  for (let i = 0; i < R - 1; i++) {
    for (let j = 0; j < W - 1; j++) {
      if (skip && skip[j % M]) continue;
      const a = i * W + j, b = a + 1, c = a + W + 1, d = a + W;
      idx.push(a, b, c, a, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (o.flip) flipWinding(g);
  else if (o.autoOrient !== false && closed) { autoOrient(g, pos, R * W); if (o.inward) flipWinding(g); }
  if (closed) fixSeam(g, R, W);
  g.userData.grid = { R, W, M, closed };
  if (o.capStart) addCap(g, rings[0], new V3().subVectors(rings[0][0], rings[1][0]), o.capTint || tint, o);
  if (o.capEnd) addCap(g, rings[R - 1], new V3().subVectors(rings[R - 1][0], rings[R - 2][0]), o.capTint || tint, o);
  return g;
}

function flipWinding(g) {
  const ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  g.index.needsUpdate = true;
  g.computeVertexNormals();
}

function autoOrient(g, pos, n) {
  const c = new V3();
  for (let i = 0; i < n; i++) c.x += pos[i * 3], c.y += pos[i * 3 + 1], c.z += pos[i * 3 + 2];
  c.multiplyScalar(1 / n);
  const nr = g.attributes.normal.array;
  let s = 0;
  for (let i = 0; i < n; i++) s += nr[i * 3] * (pos[i * 3] - c.x) + nr[i * 3 + 1] * (pos[i * 3 + 1] - c.y) + nr[i * 3 + 2] * (pos[i * 3 + 2] - c.z);
  if (s < 0) flipWinding(g);
}

function fixSeam(g, R, W) {
  const nr = g.attributes.normal.array;
  for (let i = 0; i < R; i++) {
    const a = (i * W) * 3, b = (i * W + W - 1) * 3;
    const x = nr[a] + nr[b], y = nr[a + 1] + nr[b + 1], z = nr[a + 2] + nr[b + 2];
    const l = Math.hypot(x, y, z) || 1;
    nr[a] = nr[b] = x / l; nr[a + 1] = nr[b + 1] = y / l; nr[a + 2] = nr[b + 2] = z / l;
  }
}

/** Flat cap (fan) closing a ring. outward = direction the cap should face. Appends to geometry g (must be indexed with position/normal/uv/color). */
function addCap(g, ring, outward, tint, o) {
  const M = ring.length, tile = o.tile || TILE;
  const c = new V3();
  for (const p of ring) c.add(p);
  c.multiplyScalar(1 / M);
  const n = new V3().crossVectors(new V3().subVectors(ring[1 % M], ring[0]), new V3().subVectors(ring[2 % M], ring[0])).normalize();
  if (n.dot(outward) < 0) n.negate();
  const base = g.attributes.position.count;
  const pos = Array.from(g.attributes.position.array), nr = Array.from(g.attributes.normal.array), uv = Array.from(g.attributes.uv.array), col = Array.from(g.attributes.color.array);
  const idx = Array.from(g.index.array);
  pos.push(c.x, c.y, c.z); nr.push(n.x, n.y, n.z); uv.push(0.5, 0.5); col.push(tint[0], tint[1], tint[2]);
  for (let j = 0; j < M; j++) { const p = ring[j]; pos.push(p.x, p.y, p.z); nr.push(n.x, n.y, n.z); uv.push(p.x / tile, p.y / tile); col.push(tint[0], tint[1], tint[2]); }
  for (let j = 0; j < M; j++) {
    const a = base, b = base + 1 + j, d = base + 1 + ((j + 1) % M);
    const pa = new V3(pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]), pb = new V3(pos[d * 3], pos[d * 3 + 1], pos[d * 3 + 2]);
    const fn = new V3().crossVectors(new V3().subVectors(pa, c), new V3().subVectors(pb, c));
    if (fn.dot(n) >= 0) idx.push(a, b, d); else idx.push(a, d, b);
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nr), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  g.setIndex(idx);
}

/** Bilinear sampler over a loft grid: point(rf 0..1 along rings, jf 0..1 around) -> {p, n, t(tangent along rings), uv} */
export function makeSampler(g) {
  const { R, W } = g.userData.grid;
  const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array;
  const s = {
    R, W,
    point(rf, jf, p, n, t, uvOut) {
      const x = Math.min(Math.max(rf, 0), 1) * (R - 1), y = Math.min(Math.max(jf, 0), 1) * (W - 1);
      const i0 = Math.min(R - 2, Math.floor(x)), j0 = Math.min(W - 2, Math.floor(y));
      const fx = x - i0, fy = y - j0;
      const a = i0 * W + j0, b = a + 1, c = a + W, d = a + W + 1;
      const w0 = (1 - fx) * (1 - fy), w1 = (1 - fx) * fy, w2 = fx * (1 - fy), w3 = fx * fy;
      if (p) p.set(P[a * 3] * w0 + P[b * 3] * w1 + P[c * 3] * w2 + P[d * 3] * w3, P[a * 3 + 1] * w0 + P[b * 3 + 1] * w1 + P[c * 3 + 1] * w2 + P[d * 3 + 1] * w3, P[a * 3 + 2] * w0 + P[b * 3 + 2] * w1 + P[c * 3 + 2] * w2 + P[d * 3 + 2] * w3);
      if (n) n.set(N[a * 3] * w0 + N[b * 3] * w1 + N[c * 3] * w2 + N[d * 3] * w3, N[a * 3 + 1] * w0 + N[b * 3 + 1] * w1 + N[c * 3 + 1] * w2 + N[d * 3 + 1] * w3, N[a * 3 + 2] * w0 + N[b * 3 + 2] * w1 + N[c * 3 + 2] * w2 + N[d * 3 + 2] * w3).normalize();
      if (t) { // tangent along ring direction (spine direction): difference between ring i0+1 and i0
        t.set(P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]).normalize();
      }
      if (uvOut) { uvOut.x = U[a * 2] * w0 + U[b * 2] * w1 + U[c * 2] * w2 + U[d * 2] * w3; uvOut.y = U[a * 2 + 1] * w0 + U[b * 2 + 1] * w1 + U[c * 2 + 1] * w2 + U[d * 2 + 1] * w3; }
    },
  };
  return s;
}

/** Raised armour plate over a sampler region. Returns geometry with position/normal/uv/color. h = plate thickness (m). */
export function surfacePlate(sm, r0, r1, j0, j1, h, o = {}) {
  const nr = o.nr || 6, nj = o.nj || 6, tint = o.tint || [1, 1, 1], tile = o.tile || TILE;
  const p = new V3(), n = new V3(), uvv = new THREE.Vector2();
  const pos = [], nrm = [], uv = [], col = [], idx = [];
  const ou = o.ou || 0, ov = o.ov || 0;
  const bevel = o.bevel ?? 0.2;
  for (let a = 0; a <= nr; a++) {
    for (let b = 0; b <= nj; b++) {
      const rf = r0 + (r1 - r0) * (a / nr), jf = j0 + (j1 - j0) * (b / nj);
      sm.point(rf, jf, p, n, null, uvv);
      const edge = (a === 0 || a === nr || b === 0 || b === nj) ? bevel : 1;
      p.addScaledVector(n, h * edge);
      pos.push(p.x, p.y, p.z); nrm.push(n.x, n.y, n.z); uv.push(uvv.x + ou, uvv.y + ov);
      const shade = 1 - 0.1 * (Math.abs(a / nr - 0.5) + Math.abs(b / nj - 0.5));
      col.push(tint[0] * shade, tint[1] * shade, tint[2] * shade);
    }
  }
  const W = nj + 1;
  for (let a = 0; a < nr; a++) for (let b = 0; b < nj; b++) { const i = a * W + b; idx.push(i, i + 1, i + W + 1, i, i + W + 1, i + W); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // make sure faces point along the host normal
  const t0 = new V3(), t1 = new V3(), t2 = new V3();
  const pa = g.attributes.position;
  t0.fromBufferAttribute(pa, idx[0]); t1.fromBufferAttribute(pa, idx[1]); t2.fromBufferAttribute(pa, idx[2]);
  const fn = new V3().crossVectors(t1.sub(t0), t2.sub(t0));
  const mid = Math.floor(nr / 2) * W + Math.floor(nj / 2);
  if (fn.dot(new V3(nrm[mid * 3], nrm[mid * 3 + 1], nrm[mid * 3 + 2])) < 0) flipWinding(g);
  return g;
}

/** Flat ribbon following points on a surface (for emissive strips). Returns geometry with position, aCol, aS (along dist), aE (across -1..1), aP (speed, phase). */
export function ribbon(points, normals, width, color, o = {}) {
  const n = points.length, off = o.offset ?? 0.02, speed = o.speed ?? 1, phase = o.phase ?? 0, taper = o.taper ?? 0;
  const pos = [], aCol = [], aS = [], aE = [], aP = [], idx = [];
  const side = new V3(), tan = new V3();
  let acc = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) acc += points[i].distanceTo(points[i - 1]);
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)];
    tan.subVectors(b, a).normalize();
    side.crossVectors(normals[i], tan).normalize();
    const f = i / (n - 1);
    const w = width * (1 - taper * Math.abs(f * 2 - 1)) * 0.5;
    for (let k = -1; k <= 1; k++) {
      const q = points[i].clone().addScaledVector(side, k * w).addScaledVector(normals[i], off + (k === 0 ? 0.012 : 0));
      pos.push(q.x, q.y, q.z); aCol.push(color[0], color[1], color[2]); aS.push(acc); aE.push(k); aP.push(speed, phase);
    }
  }
  for (let i = 0; i < n - 1; i++) { const a = i * 3; for (let k = 0; k < 2; k++) { idx.push(a + k, a + k + 1, a + k + 3, a + k + 1, a + k + 4, a + k + 3); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(aCol, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
  g.setAttribute('aE', new THREE.Float32BufferAttribute(aE, 1));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(aP, 2));
  g.setIndex(idx);
  return g;
}

/** Axis-aligned emissive quad/rect (screens, lens, light bars) as ribbon-compatible geometry. */
export function lightBar(center, right, up, w, h, color, o = {}) {
  const pts = [], nrm = [];
  const n = new V3().crossVectors(right, up).normalize();
  const g = ribbon([center.clone().addScaledVector(up, -h / 2), center.clone().addScaledVector(up, h / 2)], [n, n], w, color, { offset: o.offset ?? 0.0, speed: o.speed ?? 0, phase: o.phase ?? 0 });
  return g;
}

/** Make sure geometry has uv + color attributes (for merging) and convert to non-indexed-safe form. */
export function prep(g, tint = [1, 1, 1], uvScale = null) {
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  else if (uvScale) { const u = g.attributes.uv.array; for (let i = 0; i < u.length; i += 2) { u[i] *= uvScale[0]; u[i + 1] *= uvScale[1]; } }
  if (!g.index) { const n = g.attributes.position.count; const ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = i; g.setIndex(new THREE.BufferAttribute(ix, 1)); }
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  if (g.attributes.color) c.set(g.attributes.color.array.subarray(0, n * 3)); else for (let i = 0; i < n; i++) { c[i * 3] = tint[0]; c[i * 3 + 1] = tint[1]; c[i * 3 + 2] = tint[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv' && k !== 'color') g.deleteAttribute(k);
  return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3();
/** Apply position / euler rotation / scale to geometry. */
export function place(g, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  _p.set(pos[0], pos[1], pos[2]);
  _q.setFromEuler(_e.set(rot[0], rot[1], rot[2], 'YXZ'));
  _s.set(scale[0], scale[1], scale[2]);
  g.applyMatrix4(_m.compose(_p, _q, _s));
  return g;
}

/** Mirror geometry across X (negates x, flips winding). */
export function mirrorX(g, uvShift = [0, 0]) {
  const m = g.clone();
  const p = m.attributes.position.array, n = m.attributes.normal ? m.attributes.normal.array : null;
  for (let i = 0; i < p.length; i += 3) p[i] = -p[i];
  if (n) for (let i = 0; i < n.length; i += 3) n[i] = -n[i];
  if (m.index) { const ix = m.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
  if (m.attributes.uv && (uvShift[0] || uvShift[1])) { const u = m.attributes.uv.array; for (let i = 0; i < u.length; i += 2) { u[i] += uvShift[0]; u[i + 1] += uvShift[1]; } }
  for (const k of ['aD', 'aB', 'aU']) if (m.attributes[k]) { const a = m.attributes[k].array; for (let i = 0; i < a.length; i += 3) a[i] = -a[i]; }
  m.computeBoundingSphere();
  return m;
}

export function mergeList(list) {
  if (!list.length) return null;
  const g = mergeGeometries(list, false);
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

/** Cross-section helpers ------------------------------------------------------------------------------------------------ */
export function lerp(a, b, t) { return a + (b - a) * t; }
export function smooth(t) { return t * t * (3 - 2 * t); }
/** Piecewise-linear/smooth interpolation over a stations table: tbl = [[t, v0, v1...], ...] */
export function sampleTable(tbl, t, ease = true) {
  if (t <= tbl[0][0]) return tbl[0].slice(1);
  for (let i = 0; i < tbl.length - 1; i++) {
    const a = tbl[i], b = tbl[i + 1];
    if (t <= b[0]) {
      let f = (t - a[0]) / (b[0] - a[0] || 1);
      if (ease) f = smooth(f);
      const out = new Array(a.length - 1);
      for (let k = 1; k < a.length; k++) out[k - 1] = a[k] + (b[k] - a[k]) * f;
      return out;
    }
  }
  return tbl[tbl.length - 1].slice(1);
}
/** Catmull-Rom style smooth interpolation (C1) over a table (not clamped to monotone). */
export function sampleTableCR(tbl, t) {
  const n = tbl.length;
  if (t <= tbl[0][0]) return tbl[0].slice(1);
  if (t >= tbl[n - 1][0]) return tbl[n - 1].slice(1);
  let i = 0;
  while (i < n - 2 && t > tbl[i + 1][0]) i++;
  const p0 = tbl[Math.max(0, i - 1)], p1 = tbl[i], p2 = tbl[i + 1], p3 = tbl[Math.min(n - 1, i + 2)];
  const f = (t - p1[0]) / (p2[0] - p1[0] || 1), f2 = f * f, f3 = f2 * f;
  const out = new Array(p1.length - 1);
  for (let k = 1; k < p1.length; k++) {
    // tangents scaled by interval ratio for non-uniform spacing
    const m1 = (p2[k] - p0[k]) / ((p2[0] - p0[0]) || 1) * (p2[0] - p1[0]);
    const m2 = (p3[k] - p1[k]) / ((p3[0] - p1[0]) || 1) * (p2[0] - p1[0]);
    out[k - 1] = (2 * f3 - 3 * f2 + 1) * p1[k] + (f3 - 2 * f2 + f) * m1 + (-2 * f3 + 3 * f2) * p2[k] + (f3 - f2) * m2;
  }
  return out;
}

/** Superellipse ring in a frame. hw = half width, top/bot heights above/below cy. */
export function superRing(M, hw, top, bot, cy, nTop, nBot, z, out = []) {
  for (let j = 0; j < M; j++) {
    const th = (j / M) * Math.PI * 2;
    const c = Math.cos(th), s = Math.sin(th);
    const n = s >= 0 ? nTop : nBot;
    const e = 2 / n;
    const x = Math.sign(c) * Math.pow(Math.abs(c), e) * hw;
    const y = Math.sign(s) * Math.pow(Math.abs(s), e) * (s >= 0 ? top : bot) + cy;
    out.push(new V3(x, y, z));
  }
  return out;
}

/** Circular rings along Z for a radius table [[z, r], ...] (linear in z, CR smooth). */
export function tubeRings(tbl, nz, M, cx = 0, cy = 0, za = null, zb = null) {
  const z0 = za ?? tbl[0][0], z1 = zb ?? tbl[tbl.length - 1][0];
  const rings = [];
  for (let i = 0; i < nz; i++) {
    const z = z0 + (z1 - z0) * (i / (nz - 1));
    const r = sampleTableCR(tbl, z)[0];
    const ring = [];
    for (let j = 0; j < M; j++) { const a = (j / M) * Math.PI * 2; ring.push(new V3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z)); }
    rings.push(ring);
  }
  return rings;
}

/** Airfoil ring in the (chord, thickness) plane. Returns [[x,y]...] closed loop (upper TE -> LE -> lower TE). x in 0..1 chord fraction, y thickness fraction. */
export function airfoil(M, t, blunt = 0.01, camber = 0, ridge = 0) {
  const pts = [];
  const half = M / 2;
  for (let j = 0; j < M; j++) {
    const upper = j < half;
    const f = upper ? j / (half - 1) : (j - half) / (half - 1);
    const a = upper ? f : 1 - f;           // upper: TE->LE parameter 0..1 ; lower: LE->TE
    const beta = a * Math.PI;
    const x = upper ? 0.5 * (1 + Math.cos(beta)) : 0.5 * (1 - Math.cos(beta)); // upper starts at TE (x=1)
    const xx = Math.max(0, Math.min(1, x));
    let yt = 5 * t * (0.2969 * Math.sqrt(xx) - 0.126 * xx - 0.3516 * xx * xx + 0.2843 * xx * xx * xx - 0.1036 * xx * xx * xx * xx) + blunt * xx * 0.5;
    if (ridge) yt = yt * (1 - ridge) + ridge * t * 2.2 * Math.min(xx, (1 - xx) * 1.6) * 1.0;
    const yc = camber * xx * (1 - xx) * 4;
    pts.push([xx, (upper ? 1 : -1) * yt + yc]);
  }
  return pts;
}

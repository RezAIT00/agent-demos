import * as THREE from 'three';

/* Spatial cells, culling and level of detail for rigid instanced items.
 * Film mode: cells only give exact frustum culling, every object keeps its full geometry.
 * Live mode: far cells also use simplified geometry, and objects below about a pixel are skipped. */

const perVertex = g => Object.keys(g.attributes).filter(k => !g.attributes[k].isInstancedBufferAttribute);
const perInstance = g => Object.keys(g.attributes).filter(k => g.attributes[k].isInstancedBufferAttribute);

export function radiusOf(g) { const p = g.attributes.position, a = p.array, s = p.itemSize; let m = 0; for (let i = 0; i < p.count; i++) m = Math.max(m, a[i * s] ** 2 + a[i * s + 1] ** 2 + a[i * s + 2] ** 2); return Math.sqrt(m); }
function extent(g) { const p = g.attributes.position, a = p.array; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) { const v = a[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } return Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); }
const areaOf = (P, ix) => { let s = 0; for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; s += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); } return s / 2; };

/** Vertex clustering on a grid of size `cell`. Loose foliage, which clustering would erase, becomes fewer and larger leaves instead. */
export function simplify(g, cell, idAttr) {
  const keys = perVertex(g), P = g.attributes.position.array, N = g.attributes.normal && g.attributes.normal.array, n = g.attributes.position.count;
  const ix = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i); const [idN, idC] = (idAttr || '').split('.'), idA = idN && g.attributes[idN], idK = idC ? 'xyzw'.indexOf(idC) : 3; const map = new Map(), to = new Uint32Array(n), cnt = []; let m = 0;
  for (let i = 0; i < n; i++) {
    let o = 0; if (N) { const x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z); o = ax > ay && ax > az ? (x > 0 ? 0 : 1) : ay > az ? (y > 0 ? 2 : 3) : (z > 0 ? 4 : 5); }
    const id = idA ? Math.round(idA.array[i * idA.itemSize + idK]) : 0; const k = Math.floor(P[i * 3] / cell) + ',' + Math.floor(P[i * 3 + 1] / cell) + ',' + Math.floor(P[i * 3 + 2] / cell) + ',' + o + ',' + id; let q = map.get(k); if (q === undefined) { q = m++; map.set(k, q); cnt.push(0); } to[i] = q; cnt[q]++;
  }
  const out = {}; for (const k of keys) { const a = g.attributes[k], s = a.itemSize, r = new Float32Array(m * s); for (let i = 0; i < n; i++) for (let d = 0; d < s; d++) r[to[i] * s + d] += a.array[i * s + d]; for (let q = 0; q < m; q++) for (let d = 0; d < s; d++) r[q * s + d] /= cnt[q]; out[k] = [r, s]; }
  if (out.normal) { const r = out.normal[0]; for (let q = 0; q < m; q++) { const l = Math.hypot(r[q * 3], r[q * 3 + 1], r[q * 3 + 2]) || 1; r[q * 3] /= l; r[q * 3 + 1] /= l; r[q * 3 + 2] /= l; } }
  const seen = new Set(), tri = []; for (let i = 0; i < ix.length; i += 3) { const a = to[ix[i]], b = to[ix[i + 1]], c = to[ix[i + 2]]; if (a === b || b === c || a === c) continue; const k = a < b && a < c ? a + '_' + b + '_' + c : b < c ? b + '_' + c + '_' + a : c + '_' + a + '_' + b; if (seen.has(k)) continue; seen.add(k); tri.push(a, b, c); }
  const A0 = areaOf(P, ix), A1 = areaOf(out.position[0], tri); const h = new THREE.BufferGeometry();
  if (A1 > A0 * .55) { for (const k in out) h.setAttribute(k, new THREE.BufferAttribute(out[k][0], out[k][1])); h.setIndex(new THREE.BufferAttribute(m > 65535 ? new Uint32Array(tri) : new Uint16Array(tri), 1)); return h; }
  // foliage: keep one triangle in K and let it grow so the covered area stays the same
  const nt = ix.length / 3, want = Math.max(60, Math.min(nt, Math.round(A0 / (cell * cell * .9)))), K = Math.max(1, nt / want), M = Math.floor(nt / K), gr = Math.sqrt(K); const R = {}; for (const k of keys) R[k] = new Float32Array(M * 3 * g.attributes[k].itemSize);
  for (let t = 0; t < M; t++) { const f = Math.min(nt - 1, Math.floor((t + .5) * K)); const v = [ix[f * 3], ix[f * 3 + 1], ix[f * 3 + 2]]; for (const k of keys) { const a = g.attributes[k], s = a.itemSize; for (let j = 0; j < 3; j++) for (let d = 0; d < s; d++) { let x = a.array[v[j] * s + d]; if (k === 'position') { const c = (P[v[0] * 3 + d] + P[v[1] * 3 + d] + P[v[2] * 3 + d]) / 3; x = c + (x - c) * gr; } R[k][(t * 3 + j) * s + d] = x; } } }
  for (const k of keys) h.setAttribute(k, new THREE.BufferAttribute(R[k], g.attributes[k].itemSize)); const I = new Uint32Array(M * 3); for (let i = 0; i < I.length; i++) I[i] = i; h.setIndex(new THREE.BufferAttribute(I, 1)); return h;
}

const cache = new WeakMap(); // position attribute -> simplified base geometries (shared by all cells and all instance sets)
// Grid size (fraction of the object's size) and the on-screen size in pixels below which that level is used: the error stays near a pixel.
const LEVELS = [[.020, 72, .78], [.050, 28, .6], [.125, 11, .5]];
function levels(g, idAttr) { const key = g.attributes.position; let L = cache.get(key); if (!L) { const D = extent(g); let nt = (g.index ? g.index.count : key.count) / 3; L = []; if (nt > 60) for (const [c, px, gain] of LEVELS) { const a = simplify(g, D * c, idAttr), m = a.index.count / 3; if (m < nt * gain) { L.push([a, px]); nt = m; } } L.D = D; cache.set(key, L); } return L; }
function rebase(base, inst) { const h = new THREE.InstancedBufferGeometry(); h.setIndex(base.index); for (const k of perVertex(base)) h.setAttribute(k, base.attributes[k]); for (const k of perInstance(inst)) h.setAttribute(k, inst.attributes[k]); h.instanceCount = inst.instanceCount; h.boundingSphere = inst.boundingSphere; return h; }

/** LOD description for one instanced geometry with bounds: [{g, px}], px = largest on-screen diameter (pixels) at which it is used. */
export const sizeOf = (g, idAttr) => levels(g, idAttr).D;
export function lodChain(g, idAttr) { return levels(g, idAttr).map(([b, px]) => ({ g: rebase(b, g), px })); }

/** Largest world radius of one instance. */
export function instanceSize(g, R = radiusOf(g)) { const a = g.attributes.iM0.array, b = g.attributes.iM1.array, c = g.attributes.iM2.array; let m = 0; for (let i = 0; i < g.instanceCount * 4; i += 4) for (let k = 0; k < 3; k++) m = Math.max(m, a[i + k] ** 2 + b[i + k] ** 2 + c[i + k] ** 2); return Math.sqrt(m) * R; }

/** Split a rigid instanced geometry into cells in x and z: squares of size `cell`, or whatever groups cell(x, z) names. */
export function splitCells(g, cell) {
  const key = typeof cell === 'function' ? cell : (x, z) => Math.floor(x / cell) + ',' + Math.floor(z / cell);
  const keys = perInstance(g), n = g.instanceCount, a = g.attributes.iM0.array, b = g.attributes.iM1.array, c = g.attributes.iM2.array, R = radiusOf(g); const M = new Map(); for (let i = 0; i < n; i++) { const k = key(a[i * 4 + 3], c[i * 4 + 3]); if (!M.has(k)) M.set(k, []); M.get(k).push(i); }
  const out = []; for (const L of M.values()) {
    const h = new THREE.InstancedBufferGeometry(); h.setIndex(g.index); for (const k of perVertex(g)) h.setAttribute(k, g.attributes[k]); for (const k of keys) { const A = g.attributes[k], s = A.itemSize, r = new Float32Array(L.length * s); L.forEach((q, j) => { for (let d = 0; d < s; d++) r[j * s + d] = A.array[q * s + d]; }); h.setAttribute(k, new THREE.InstancedBufferAttribute(r, s)); } h.instanceCount = L.length;
    const sz = instanceSize(h, R), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const q of L) [a, b, c].forEach((m, k) => { lo[k] = Math.min(lo[k], m[q * 4 + 3]); hi[k] = Math.max(hi[k], m[q * 4 + 3]); }); const C = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2); out.push({ g: h, sz, bounds: [...C, Math.hypot(hi[0] - C[0], hi[1] - C[1], hi[2] - C[2]) + sz] });
  }
  return out;
}

/** A rigid instance set for the live page. Before every pass the instances in view are sorted into levels of detail, one draw call per level. */
export class LiveSet {
  constructor(g, idAttr, mk) {
    const n = this.n = g.instanceCount, xs = this.xs = perInstance(g).filter(k => !/^iM[012]$/.test(k)), A = [g.attributes.iM0.array, g.attributes.iM1.array, g.attributes.iM2.array]; const S = this.S = 12 + 4 * xs.length, R = radiusOf(g), L = levels(g, idAttr); this.src = new Float32Array(n * S); this.P = new Float32Array(n * 5);
    for (let i = 0; i < n; i++) { let q = 0; for (let k = 0; k < 3; k++) { for (let d = 0; d < 4; d++) this.src[i * S + k * 4 + d] = A[k][i * 4 + d]; this.P[i * 5 + k] = A[k][i * 4 + 3]; } for (let d = 0; d < 3; d++) q = Math.max(q, Math.hypot(A[0][i * 4 + d], A[1][i * 4 + d], A[2][i * 4 + d])); this.P[i * 5 + 3] = R * q; this.P[i * 5 + 4] = L.D * q; xs.forEach((k, e) => { for (let d = 0; d < 4; d++) this.src[i * S + 12 + e * 4 + d] = g.attributes[k].array[i * 4 + d]; }); }
    this.lv = [[g, 1e9], ...L].map(([b, px]) => { const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(n * S), S); buf.setUsage(THREE.DynamicDrawUsage); const h = new THREE.InstancedBufferGeometry(); h.setIndex(b.index); for (const k of perVertex(b)) h.setAttribute(k, b.attributes[k]); ['iM0', 'iM1', 'iM2', ...xs].forEach((k, e) => h.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, e * 4))); h.instanceCount = 0; const mesh = mk(h); mesh.frustumCulled = false; mesh.userData.set = this; return { px, buf, h, mesh, m: 0 }; });
  }
  fill(v, minPx) {
    const { n, P, S, src, lv } = this; for (const l of lv) l.m = 0; const o = v.o, r = v.right, u = v.up, f = v.fwd, kx = v.persp ? Math.hypot(1, v.tx) : 1, ky = v.persp ? Math.hypot(1, v.ty) : 1;
    for (let i = 0; i < n; i++) {
      const j = i * 5, x = P[j] - o.x, y = P[j + 1] - o.y, z = P[j + 2] - o.z, R = P[j + 3]; let px; const a = x * r.x + y * r.y + z * r.z, b = x * u.x + y * u.y + z * u.z;
      if (v.persp) { const d = x * f.x + y * f.y + z * f.z; if (d < -R) continue; px = P[j + 4] * v.k / Math.max(Math.hypot(x, y, z) - R, .01); if (px < minPx || Math.abs(a) - d * v.tx > R * kx || Math.abs(b) - d * v.ty > R * ky) continue; }
      else { px = P[j + 4] * v.k; if (px < minPx || Math.abs(a) > v.r + R || Math.abs(b) > v.r + R) continue; }
      let l = lv[0]; for (let q = 1; q < lv.length; q++) if (px < lv[q].px) l = lv[q]; const s = i * S, t = l.m++ * S, A = l.buf.array; for (let d = 0; d < S; d++) A[t + d] = src[s + d];
    }
    for (const l of lv) { l.h.instanceCount = l.m; l.mesh.visible = l.m > 0 && this.on !== false; if (l.m) { l.buf.clearUpdateRanges(); l.buf.addUpdateRange(0, l.m * S); l.buf.needsUpdate = true; } }
  }
}

/** Live mode: choose geometry and visibility for every item of a scene. view: {persp, o, right, up, fwd, tx, ty, k} (k = pixels per radian) or {o, right, up, r, k} (k = pixels per metre). */
export function selectLod(scene, v, minPx) {
  const done = scene.__sets = scene.__sets || new Set(); done.clear();
  for (const m of scene.children) { const u = m.userData; if (u.set) { if (!done.has(u.set)) { done.add(u.set); u.set.fill(v, minPx); } continue; } if (!u.sz) continue; const s = m.geometry.boundingSphere, k = v.persp ? v.k / Math.max(s.center.distanceTo(v.o) - s.radius, .01) : v.k; const d = u.D * k, small = d < minPx; if (small !== !!u.small) { u.small = small; m.layers.mask = small ? 0 : 1; } if (small) continue; let g = u.g0; for (const l of u.lods || []) if (d < l.px) g = l.g; if (m.geometry !== g) m.geometry = g; }
}

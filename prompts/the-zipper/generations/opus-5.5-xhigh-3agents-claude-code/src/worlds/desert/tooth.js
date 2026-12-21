import * as THREE from 'three';
import { merge } from '../../engine/util.js';
// Teeth of the desert zipper: three blocks cut from sun-bleached bone, with flat faces and narrow chamfers. They stay inside the envelope of the engine's rounded tooth, so the teeth mesh as before.
const K = .962; // flat faces of the same half size would stand a little proud of the rounded block; this keeps them inside it
/** Box with half sizes a, b, c and chamfers of width w. The faces are flat up to the chamfer, the chamfer blends from one face normal to the next. taper = how much narrower (z) the outer faces +-y are. */
export function hewn(a, b, c, w, taper = 0) {
  a *= K; b *= K; c *= K; const P = [], N = [], T = [], I = [], H = [a, b, c], id = new Map();
  const V = (s, ax) => { const k = s.join() + ax; if (id.has(k)) return id.get(k); const p = s.map((q, i) => q * (i === ax ? H[i] : H[i] - w)), n = [0, 0, 0]; n[ax] = s[ax]; p[2] *= 1 - taper * Math.abs(p[1]) / b; if (ax === 2) { n[1] = s[1] * taper * c / b; const l = Math.hypot(n[1], 1); n[1] /= l; n[2] /= l; } P.push(...p); N.push(...n); T.push(0, 0); id.set(k, P.length / 3 - 1); return P.length / 3 - 1; };
  const tri = (i, j, k) => { const q = n => [P[n * 3], P[n * 3 + 1], P[n * 3 + 2]], A = q(i), B = q(j), C = q(k), u = B.map((x, m) => x - A[m]), v = C.map((x, m) => x - A[m]), g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], o = A.map((x, m) => x + B[m] + C[m]); if (g[0] * o[0] + g[1] * o[1] + g[2] * o[2] < 0) I.push(i, k, j); else I.push(i, j, k); };
  const quad = (p, q, r, s) => { tri(p, q, r); tri(p, r, s); }; const S = [-1, 1];
  for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3, at = (s, i, j, x) => { const q = [0, 0, 0]; q[ax] = s; q[u] = i; q[v] = j; return V(q, x); };
    for (const s of S) quad(at(s, -1, -1, ax), at(s, 1, -1, ax), at(s, 1, 1, ax), at(s, -1, 1, ax));                                  // faces
    for (const i of S) for (const j of S) quad(at(-1, i, j, u), at(1, i, j, u), at(1, i, j, v), at(-1, i, j, v)); }                     // chamfers along ax
  for (const x of S) for (const y of S) for (const z of S) tri(V([x, y, z], 0), V([x, y, z], 1), V([x, y, z], 2));                      // corners
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
}
/** Same three parts and sizes as toothGeometry() in zip/parts.js: base in the tape, neck, head that locks. */
export function hewnTooth({ reach: r, engage: e, h, pitch: p, baseW = .31 }) {
  const base = hewn(r * .42, h * .5, p * baseW, .070, .05); base.translate(-r * .02, 0, 0); const neck = hewn(r * .5, h * .34, p * .15, .040); neck.translate(r * .42, 0, 0);
  const hw = e * .62, head = hewn(hw, h * .46, p * .205, .060, .07); head.translate(r - hw, 0, 0); return merge([base, neck, head]);
}

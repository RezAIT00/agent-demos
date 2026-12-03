// The ship's hull surface: a faceted loft along X. Everything on the hull is placed
// through these functions so plates, skeleton, windows and decals agree exactly.
import * as THREE from 'three';

// [x, half width, top height, bottom depth]
export const STATIONS = [
  [-262, 50, 35, 30],
  [-212, 56, 40, 34],
  [-150, 44, 32, 28],
  [-60, 46, 30, 28],
  [40, 40, 28, 26],
  [130, 32, 22, 22],
  [215, 22, 15, 16],
  [262, 13, 9, 10],
  [300, 5, 3.5, 4],
];

// +Z half of the cross-section, top centre to bottom centre: [z / W, y / T or B]
export const PROFILE = [
  [0.0, 1.0],
  [0.34, 1.0],
  [0.72, 0.62],
  [0.8, 0.22],
  [1.0, 0.1],
  [1.0, -0.12],
  [0.8, -0.22],
  [0.72, -0.62],
  [0.4, -1.0],
  [0.0, -1.0],
];

export const FACET_ROWS = [2, 2, 2, 1, 1, 1, 2, 2, 2];

export function station(x) {
  if (x <= STATIONS[0][0]) return { W: STATIONS[0][1], T: STATIONS[0][2], B: STATIONS[0][3] };
  for (let i = 1; i < STATIONS.length; i++) {
    const a = STATIONS[i - 1];
    const b = STATIONS[i];
    if (x <= b[0]) {
      const t = (x - a[0]) / (b[0] - a[0]);
      return { W: a[1] + (b[1] - a[1]) * t, T: a[2] + (b[2] - a[2]) * t, B: a[3] + (b[3] - a[3]) * t };
    }
  }
  const l = STATIONS[STATIONS.length - 1];
  return { W: l[1], T: l[2], B: l[3] };
}

const yOf = (p, s) => (p[1] >= 0 ? p[1] * s.T : p[1] * s.B);

export function point(x, k, u, side, out = new THREE.Vector3()) {
  const s = station(x);
  const a = PROFILE[k];
  const b = PROFILE[k + 1];
  const ay = yOf(a, s);
  const by = yOf(b, s);
  return out.set(x, ay + (by - ay) * u, (a[0] + (b[0] - a[0]) * u) * s.W * side);
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _tx = new THREE.Vector3();
const _tu = new THREE.Vector3();

// Outward unit normal of facet k at (x, u).
export function normal(x, k, side, u = 0.5, out = new THREE.Vector3()) {
  const x0 = Math.max(STATIONS[0][0], x - 0.5);
  const x1 = Math.min(STATIONS[STATIONS.length - 1][0], x + 0.5);
  _tx.copy(point(x1, k, u, side, _a)).sub(point(x0, k, u, side, _b));
  _tu.copy(point(x, k, 1, side, _a)).sub(point(x, k, 0, side, _b));
  return out.crossVectors(_tu, _tx).multiplyScalar(side).normalize();
}

export function facetWidth(x, k) {
  return point(x, k, 0, 1, _a).distanceTo(point(x, k, 1, 1, _b));
}

// Point on the surface pushed `off` metres along the facet normal.
export function surf(x, k, u, side, off = 0, out = new THREE.Vector3()) {
  point(x, k, u, side, out);
  if (off !== 0) out.addScaledVector(normal(x, k, side, u), off);
  return out;
}

// Local frame on the surface: X = forward along the hull, Y = outward normal, Z = X x Y.
export function frame(x, k, u, side, off = 0) {
  const x0 = Math.max(STATIONS[0][0], x - 1);
  const x1 = Math.min(STATIONS[STATIONS.length - 1][0], x + 1);
  const tx = point(x1, k, u, side).sub(point(x0, k, u, side)).normalize();
  const n = normal(x, k, side, u);
  n.addScaledVector(tx, -n.dot(tx)).normalize();
  const z = new THREE.Vector3().crossVectors(tx, n);
  const m = new THREE.Matrix4().makeBasis(tx, n, z);
  m.setPosition(surf(x, k, u, side, off));
  return m;
}

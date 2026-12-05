// ───────────────────────────────────────────────────────────────────────────
// World dimensions and the helix. All metres.
// Slice i: world = T(0, i*H, 0) · Ry(36°·i) · T(0, 0, R) · local
// local +x : toward the next (newer) slice, +y : up, +z : outward from the axis
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { DEG } from './util.js';

export const SLICES = 10;
export const R_HELIX = 2450;
export const STEP = 520;
export const R_SLICE = 1000;
export const THICK = 300;

export const ERA = {
  CRET: 0, ICE: 1, BRONZE: 2, ROME: 3, MEDIEVAL: 4,
  STEAM: 5, NOW: 6, NEAR: 7, FAR: 8, DEEP: 9,
};

export const YEARS = ['66,000,000 BC', '20,000 BC', '2500 BC', 'AD 100', '1350', '1890', '2025', '2200', '4000', '10,000'];

export function sliceMatrix(i) {
  const m = new THREE.Matrix4().makeTranslation(0, 0, R_HELIX);
  m.premultiply(new THREE.Matrix4().makeRotationY(36 * i * DEG));
  m.premultiply(new THREE.Matrix4().makeTranslation(0, i * STEP, 0));
  return m;
}
export const SLICE_M = [];
export const SLICE_INV = [];
export const SLICE_CENTER = [];
for (let i = 0; i < SLICES; i++) {
  const m = sliceMatrix(i);
  SLICE_M.push(m);
  SLICE_INV.push(m.clone().invert());
  SLICE_CENTER.push(new THREE.Vector3(0, 0, 0).applyMatrix4(m));
}

export function toWorld(i, x, y, z, out = new THREE.Vector3()) {
  return out.set(x, y, z).applyMatrix4(SLICE_M[i]);
}
export function toLocal(i, v, out = new THREE.Vector3()) {
  return out.copy(v).applyMatrix4(SLICE_INV[i]);
}

// One low warm sun for the whole spiral (late golden hour).
// 22°: still a long raking light, but the 200 m hill no longer shades a whole floodplain.
export const SUN_ELEV = 22 * DEG;
// Measured from world +z toward +x. Slice i faces outward at azimuth 36·i, so the
// bottom eras are back/side lit (lava, firelight) and the climb turns into the light.
export const SUN_AZIM = 250 * DEG;
export const SUN_DIR = new THREE.Vector3(
  Math.sin(SUN_AZIM) * Math.cos(SUN_ELEV),
  Math.sin(SUN_ELEV),
  Math.cos(SUN_AZIM) * Math.cos(SUN_ELEV),
).normalize();

export const CLOUD_TOP = -830;
export const CLOUD_BASE = -1380;

export const FPS = 30;
export const DURATION = 100;

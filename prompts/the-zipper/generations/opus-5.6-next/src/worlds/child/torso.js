import * as THREE from 'three';
/* The jacket's shell in its own rigid frame (origin at the pelvis, y toward the neck, x = the child's left, z = forward).
 * Shared by the swept torso mesh, the front zipper's cloth sheet and the pose code, so all three agree to the millimetre. */
export const TN = 10;
export const SPINE_Y = [-.085, -.03, .06, .15, .235, .300, .345, .375, .397, .43];
export const SPINE = SPINE_Y.map(y => { const k = Math.min(1, Math.max(0, y / .395)); return new THREE.Vector3(0, y, -.018 * Math.sin(k * Math.PI)); });
export const RINGS = [[.146, .121], [.160, .134], [.163, .136], [.160, .131], [.160, .128], [.157, .121], [.146, .108], [.116, .090], [.080, .078], [.068, .070]];
export const SUP = [2.2, 2.35, 2.4, 2.4, 2.45, 2.5, 2.5, 2.3, 2.05, 2];
export const TLEN = SPINE.reduce((s, p, i) => i ? s + p.distanceTo(SPINE[i - 1]) : 0, 0);
const cr = (p0, p1, p2, p3, t) => .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
const at = (f, a, clampEnd) => { const x = Math.min(Math.max(a, 0), 1) * (TN - 1), i = Math.min(Math.floor(x), TN - 2), t = x - i; const p1 = f(i), p2 = f(i + 1); let p0 = f(Math.max(i - 1, 0)), p3 = f(Math.min(i + 2, TN - 1)); if (!clampEnd) { if (i === 0) p0 = 2 * p1 - p2; if (i === TN - 2) p3 = 2 * p2 - p1; } return cr(p0, p1, p2, p3, t); };
/** point of the shell: a 0 (hem) .. 1 (neck); th 0 back, .25 the child's right, .5 front, .75 left */
export function shell(a, th) {
  const y = at(i => SPINE[i].y, a), z = at(i => SPINE[i].z, a), e = 1e-3, dy = at(i => SPINE[i].y, Math.min(1, a + e)) - at(i => SPINE[i].y, Math.max(0, a - e)), dz = at(i => SPINE[i].z, Math.min(1, a + e)) - at(i => SPINE[i].z, Math.max(0, a - e)); const l = Math.hypot(dy, dz), T = [0, dy / l, dz / l];
  const rx = at(i => RINGS[i][0], a, 1), rz = at(i => RINGS[i][1], a, 1), p = 2 / Math.max(at(i => SUP[i], a, 1), 1); // ring: b = back direction perpendicular to T, n = T x b = the child's right
  const b = [0, T[2], -T[1]]; // (0,0,-1) minus its part along T, normalised
  const c = Math.cos(th * 2 * Math.PI), s = Math.sin(th * 2 * Math.PI), x = Math.sign(c) * Math.pow(Math.abs(c), p), w = Math.sign(s) * Math.pow(Math.abs(s), p); return [-rx * w, y + b[1] * rz * x, z + b[2] * rz * x];
}
// ---- the jacket's zipper runs down the front centre line
export const ZA0 = .905, ZA1 = .045; // shell parameter at the collar end and at the hem
const N = 400, tab = [0]; { let q = shell(ZA0, .5); for (let i = 1; i <= N; i++) { const p = shell(ZA0 + (ZA1 - ZA0) * i / N, .5); tab.push(tab[i - 1] + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); q = p; } }
export const JL = tab[N];
export const aOf = u => { if (u <= 0) return ZA0 + (-u) / TLEN; if (u >= JL) return ZA1 - (u - JL) / TLEN; let l = 0, h = N; while (h - l > 1) { const m = (l + h) >> 1; if (tab[m] <= u) l = m; else h = m; } return ZA0 + (ZA1 - ZA0) * (l + (u - tab[l]) / (tab[h] - tab[l])) / N; };
const PN = 60, perT = []; for (let i = 0; i <= PN; i++) { const a = i / PN, row = [0]; let q = shell(a, .5); for (let j = 1; j <= 60; j++) { const p = shell(a, .5 + .25 * j / 60); row.push(row[j - 1] + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); q = p; } perT.push(row); }
/** shell angle for a point v metres across from the centre line (positive = the child's left) */
export const thOf = (a, v) => { const x = Math.min(Math.max(a, 0), 1) * PN, i = Math.min(PN - 1, Math.floor(x)), f = x - i, A = Math.abs(v); const look = r => { let l = 0, h = 60; while (h - l > 1) { const m = (l + h) >> 1; if (r[m] <= A) l = m; else h = m; } return .25 * (l + (A - r[l]) / (r[h] - r[l])) / 60; }; const t = look(perT[i]) * (1 - f) + look(perT[i + 1]) * f; return .5 + Math.sign(v) * t; };
export const front = (u, v) => { const a = aOf(u); return shell(a, thOf(a, v)); };

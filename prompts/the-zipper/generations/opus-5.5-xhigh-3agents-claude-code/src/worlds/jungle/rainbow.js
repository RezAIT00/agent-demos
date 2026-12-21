import * as THREE from 'three';
// Radiance of a rainbow from geometric optics of water drops (Descartes) with the refractive index of water per wavelength
// (IAPWS fit, 20 C), weighted with CIE 1931 fits (Wyman et al. 2013), smeared by the sun's 0.53 degree disc. Angle from the antisolar point.
const nW = l => { const x = l / 1000; return 1.31279 + .015762 / x - .004382 / (x * x) + .0011455 / (x * x * x) - .00017 * 0; }; // Cauchy-type fit: 1.3435 @ 400nm, 1.3330 @ 589, 1.3311 @ 656
const g = (x, m, a, b) => Math.exp(-.5 * ((x - m) * (x < m ? a : b)) ** 2);
export const cie = l => [1.056 * g(l, 599.8, .0264, .0323) + .362 * g(l, 442, .0624, .0374) - .065 * g(l, 501.1, .049, .0382), .821 * g(l, 568.8, .0213, .0247) + .286 * g(l, 530.9, .0613, .0322), 1.217 * g(l, 437, .0845, .0278) + .681 * g(l, 459, .0385, .0725)];
export const xyz2rgb = ([x, y, z]) => [3.2406 * x - 1.5372 * y - .4986 * z, -.9689 * x + 1.8758 * y + .0415 * z, .0557 * x - .204 * y + 1.057 * z];
export function rainbowTexture() {
  const N = 1024, A0 = 30, A1 = 62, a = new Float64Array(N * 3), bin = (ang, w, c) => { const q = (ang - A0) / (A1 - A0) * N; if (q < 0 || q >= N) return; const i = Math.floor(q); for (let k = 0; k < 3; k++) a[i * 3 + k] += w * c[k]; };
  const fres = (i, r) => { const s = ((Math.sin(i - r)) / Math.sin(i + r)) ** 2, p = (Math.tan(i - r) / Math.tan(i + r)) ** 2; return (s + p) / 2; };
  for (let l = 390; l <= 700; l += 2) { const n = nW(l), c = cie(l); for (let k = 0; k < 6000; k++) { const b = (k + .5) / 6000, i = Math.asin(b), r = Math.asin(b / n), R = fres(i, r), w = b * (1 - R) ** 2; bin((4 * r - 2 * i) * 57.29578, w * R, c); bin((Math.PI + 2 * i - 6 * r) * 57.29578, w * R * R, c); } }
  for (let i = 0; i < N; i++) { const th = (A0 + (i + .5) / N * (A1 - A0)) / 57.29578, q = 1 / Math.sin(th); for (let k = 0; k < 3; k++) a[i * 3 + k] *= q; }
  const R = .50 / (A1 - A0) * N, o = new Float32Array(N * 4); let mx = 0; // sun disc, and the spread that the small drops of spray add
  for (let i = 0; i < N; i++) { const s = [0, 0, 0]; let W = 0; for (let d = -Math.ceil(R * 1.6); d <= R * 1.6; d++) { const j = clampi(i + d, N), w = Math.max(1 - Math.abs(d) / (R * 1.6), 0); W += w; for (let k = 0; k < 3; k++) s[k] += a[j * 3 + k] * w; } const c = xyz2rgb(s.map(x => x / W)), m = Math.min(...c, 0); for (let k = 0; k < 3; k++) { o[i * 4 + k] = c[k] - m * .65; mx = Math.max(mx, o[i * 4 + k]); } }
  for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.max(0, o[i * 4 + k] / mx); const t = new THREE.DataTexture(o, N, 1, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; t.userData = { A0, A1, data: o }; return t;
}
const clampi = (i, n) => Math.max(0, Math.min(n - 1, i));

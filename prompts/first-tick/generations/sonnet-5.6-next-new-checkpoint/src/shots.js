// ---- shots.js : the film's camera, light and exposure, a function of time only -
import * as THREE from 'three';
import { DEG, clamp, smooth, smoother, prog, lerp } from './math.js';
import * as L from './layout.js';

// key fields (all optional after the first key of a shot; they carry forward):
//  tgt  look-at point (mm)          az, el  camera direction from tgt (deg)
//  dist camera distance             fov     vertical field of view
//  foc  focus point                 ap      lens aperture radius (mm)
//  rz   studio rotation (deg), relative to the camera azimuth
//  tilt studio tilt (deg)           exp     exposure
//  kaz, kel  key light direction (deg, relative to camera azimuth / absolute)
//  key  key light colour*intensity  env     environment intensity
//  roll camera roll (deg)           ext     shadow map half-extent (mm)
const T = L.TOURB, B = L.BARREL, H = L.THIRD;
const D = { fov: 18, ap: 0.30, rz: 0, tilt: 0, exp: 0.86, env: 0.95, roll: 0, key: [1.9, 1.82, 1.70], kaz: 125, kel: 48, ext: 12, bloom: 0.14, ks: 0.16 };

export const SHOTS = [
  // 0 - 8 : the plate ----------------------------------------------------------
  { name: 'dawn skim', t0: 0, t1: 4.6, keys: [
    { t: 0.0, tgt: [-9.6, 2.4, -0.1], az: -146, el: 13, dist: 25, fov: 21, ap: 0.55, kaz: 108, kel: 13, key: [4.2, 2.5, 1.25], env: 0.62, exp: 1.02, ext: 15, ks: 0.09, tilt: 0, rz: -20 },
    { t: 2.1, tgt: [-6.0, -3.0, -0.45], az: -122, el: 22, dist: 20.5, ap: 0.42, kel: 18, key: [3.7, 2.45, 1.4], env: 0.72 },
    { t: 4.6, tgt: [-4.75, -4.9, -0.65], az: -104, el: 37, dist: 15.5, ap: 0.26, kel: 26, key: [3.2, 2.4, 1.6], env: 0.85 },
  ] },
  { name: 'centre jewel', t0: 4.6, t1: 6.15, keys: [
    { t: 4.6, tgt: [0.05, 0.0, -2.35], az: -96, el: 62, dist: 19, fov: 17, ap: 0.30, kaz: 70, kel: 56, key: [2.2, 1.9, 1.5], env: 0.92, ext: 8, exp: 0.86, rz: 10 },
    { t: 6.15, tgt: [0.0, 0.0, -2.55], az: -86, el: 64, dist: 15.5 },
  ] },
  { name: 'barrel jewel', t0: 6.15, t1: 8.0, keys: [
    { t: 6.15, tgt: [B[0], B[1], -2.2], az: -112, el: 46, dist: 22, fov: 17, ap: 0.34, kaz: 95, kel: 40, key: [2.5, 2.1, 1.6], env: 0.95, ext: 10, exp: 0.9 },
    { t: 7.0, tgt: [B[0], B[1], -2.45], az: -98, el: 47, dist: 15.5, ap: 0.24 },
    { t: 8.0, tgt: [B[0] + 0.1, B[1], -2.5], az: -88, el: 48, dist: 14.0 },
  ] },
  // 8 - 18 : power -------------------------------------------------------------
  { name: 'mainspring', t0: 8.0, t1: 12.0, keys: [
    { t: 8.0, tgt: [B[0], B[1] - 0.2, -0.6], az: -104, el: 50, dist: 66, fov: 18, ap: 0.9, ext: 14, exp: 0.9 },
    { t: 9.4, tgt: [B[0], B[1], -1.3], az: -96, el: 53, dist: 49, ap: 0.7 },
    { t: 10.9, tgt: [B[0], B[1], -1.2], az: -84, el: 50, dist: 47 },
    { t: 12.0, tgt: [B[0], B[1], -0.9], az: -76, el: 46, dist: 52 },
  ] },
  { name: 'barrel bridge', t0: 12.0, t1: 15.2, keys: [
    { t: 12.0, tgt: [7.8, 6.2, 1.4], az: -112, el: 40, dist: 70, fov: 18, ap: 0.9, ext: 15, exp: 0.86 },
    { t: 13.3, tgt: [8.4, 6.8, 0.8], az: -100, el: 44, dist: 56, ap: 0.7 },
    { t: 15.2, tgt: [8.6, 7.0, 0.9], az: -82, el: 47, dist: 47, ap: 0.6 },
  ] },
  { name: 'click', t0: 15.2, t1: 18.0, keys: [
    { t: 15.2, tgt: [9.4, 6.6, 1.0], az: -66, el: 38, dist: 44, fov: 17, ap: 0.55, ext: 11 },
    { t: 16.1, tgt: [7.8, 9.35, 1.05], az: -64, el: 43, dist: 24, ap: 0.30, ext: 7 },
    { t: 18.0, tgt: [7.55, 9.5, 1.05], az: -80, el: 46, dist: 20.5, ap: 0.26 },
  ] },
  // 18 - 28 : train ------------------------------------------------------------
  { name: 'train', t0: 18.0, t1: 21.0, keys: [
    { t: 18.0, tgt: [-1.0, -0.6, 0.6], az: -112, el: 36, dist: 58, fov: 18, ap: 0.8, ext: 14 },
    { t: 21.0, tgt: [-2.6, -4.4, -0.1], az: -88, el: 42, dist: 46 },
  ] },
  { name: 'fixed wheel', t0: 21.0, t1: 23.0, keys: [
    { t: 21.0, tgt: [0.2, -9.4, 0.6], az: -72, el: 36, dist: 34, fov: 18, ap: 0.45, ext: 11 },
    { t: 23.0, tgt: [-0.1, -9.7, 0.45], az: -100, el: 44, dist: 27 },
  ] },
  { name: 'bridges', t0: 23.0, t1: 24.65, keys: [
    { t: 23.0, tgt: [-0.6, -1.2, 1.3], az: -122, el: 33, dist: 50, fov: 18, ap: 0.65, ext: 14 },
    { t: 24.65, tgt: [-1.6, -2.2, 0.9], az: -104, el: 39, dist: 41 },
  ] },
  { name: 'pivot in jewel', t0: 24.65, t1: 26.0, keys: [
    { t: 24.65, tgt: [H[0], H[1], 1.15], az: -128, el: 11, dist: 16, fov: 16, ap: 0.13, ext: 7, env: 1.1, exp: 1.0 },
    { t: 25.1, tgt: [H[0], H[1], 0.95], az: -120, el: 24, dist: 13.5 },
    { t: 25.5, tgt: [H[0], H[1], 0.85], az: -108, el: 52, dist: 12 },
    { t: 26.0, tgt: [H[0] - 0.1, H[1], 0.85], az: -100, el: 56, dist: 11.4 },
  ] },
  { name: 'motion works', t0: 26.0, t1: 28.0, keys: [
    { t: 26.0, tgt: [1.6, -0.8, 1.2], az: -58, el: 46, dist: 47, fov: 18, ap: 0.6, ext: 14 },
    { t: 28.0, tgt: [0.8, -1.2, 1.1], az: -84, el: 50, dist: 40 },
  ] },
  // 28 - 40 : heart ------------------------------------------------------------
  { name: 'cage and escape wheel', t0: 28.0, t1: 31.1, keys: [
    { t: 28.0, tgt: [T[0] - 0.4, T[1] - 0.4, 2.6], az: -132, el: 31, dist: 54, fov: 17, ap: 0.55, ext: 11 },
    { t: 29.8, tgt: [T[0] - 1.2, T[1] - 1.1, 1.8], az: -120, el: 40, dist: 40, ap: 0.42 },
    { t: 31.1, tgt: [T[0] - 3.5, T[1] - 2.7, 1.8], az: -112, el: 46, dist: 27, ap: 0.28 },
  ] },
  { name: 'pallet fork', t0: 31.1, t1: 34.5, keys: [
    { t: 31.1, tgt: [T[0] - 2.8, T[1] - 2.1, 2.4], az: -150, el: 38, dist: 31, fov: 17, ap: 0.28, ext: 8 },
    { t: 32.2, tgt: [T[0] - 2.9, T[1] - 2.2, 1.9], az: -138, el: 47, dist: 22, ap: 0.20 },
    { t: 34.5, tgt: [T[0] - 3.0, T[1] - 2.25, 1.95], az: -108, el: 50, dist: 19.5, ap: 0.18 },
  ] },
  { name: 'balance', t0: 34.5, t1: 36.5, keys: [
    { t: 34.5, tgt: [T[0], T[1], 4.8], az: -66, el: 24, dist: 55, fov: 17, ap: 0.55, ext: 11 },
    { t: 35.4, tgt: [T[0], T[1] - 0.6, 3.1], az: -80, el: 36, dist: 36, ap: 0.34 },
    { t: 36.5, tgt: [T[0], T[1] - 0.2, 3.0], az: -94, el: 44, dist: 33, ap: 0.30 },
  ] },
  { name: 'balance bridge', t0: 36.5, t1: 38.0, keys: [
    { t: 36.5, tgt: [T[0] + 0.3, T[1], 4.9], az: -122, el: 36, dist: 40, fov: 17, ap: 0.36, ext: 11 },
    { t: 37.3, tgt: [T[0] + 0.2, T[1] - 0.1, 4.3], az: -112, el: 44, dist: 31, ap: 0.26 },
    { t: 38.0, tgt: [T[0], T[1] - 0.2, 4.3], az: -104, el: 46, dist: 29 },
  ] },
  { name: 'silence', t0: 38.0, t1: 40.0, keys: [
    { t: 38.0, tgt: [T[0] - 0.3, T[1] - 2.2, 3.0], az: -92, el: 37, dist: 27, fov: 17, ap: 0.24, ext: 9, exp: 0.96 },
    { t: 40.0, tgt: [T[0] - 0.4, T[1] - 2.4, 3.0], az: -88, el: 36, dist: 24.5 },
  ] },
  // 40 - 52 : alive ------------------------------------------------------------
  { name: 'first tick', t0: 40.0, t1: 42.4, keys: [
    { t: 40.0, tgt: [T[0] - 0.4, T[1] - 0.8, 2.8], az: -90, el: 41, dist: 36, fov: 18, ap: 0.34, ext: 11, exp: 1.02 },
    { t: 42.4, tgt: [T[0] - 0.8, T[1] - 0.4, 2.7], az: -104, el: 35, dist: 31 },
  ] },
  { name: 'through the train', t0: 42.4, t1: 46.0, keys: [
    { t: 42.4, tgt: [H[0] + 0.6, H[1] - 0.8, 0.4], az: -158, el: 27, dist: 25, fov: 20, ap: 0.30, ext: 11, foc: [H[0] + 1.5, H[1] - 1.8, 0.5] },
    { t: 43.8, tgt: [T[0] - 2.6, T[1] + 0.6, 1.9], az: -136, el: 25, dist: 20, foc: [T[0] - 3.2, T[1] - 0.6, 2.2] },
    { t: 45.0, tgt: [T[0] - 2.6, T[1] - 0.5, 2.2], az: -108, el: 29, dist: 20, foc: [T[0] - 3.2, T[1] - 0.7, 2.0], ap: 0.20 },
    { t: 46.0, tgt: [T[0] - 3.1, T[1], 1.9], az: -116, el: 27, dist: 17.5, foc: [T[0] - 3.5, T[1] - 0.3, 1.85], ap: 0.13, fov: 17, exp: 1.12 },
  ] },
  { name: 'one beat', t0: 46.0, t1: 52.0, keys: [
    { t: 46.0, tgt: [T[0] - 3.1, T[1], 1.9], az: -116, el: 27, dist: 17.5, foc: [T[0] - 3.5, T[1] - 0.3, 1.85], fov: 17, ap: 0.13, ext: 8, exp: 1.38, env: 1.15, key: [3.2, 2.95, 2.65], kaz: 62, kel: 52, rz: 38 },
    { t: 47.4, tgt: [T[0] - 3.2, T[1] - 0.05, 1.86], az: -117, el: 25, dist: 14.2, ap: 0.085 },
    { t: 50.6, tgt: [T[0] - 3.2, T[1] - 0.05, 1.86], az: -112, el: 26, dist: 13.6 },
    { t: 52.0, tgt: [T[0] - 2.5, T[1], 2.2], az: -100, el: 36, dist: 24, ap: 0.22, exp: 1.05, rz: 10 },
  ] },
  // 52 - 60 : reveal -----------------------------------------------------------
  { name: 'dial', t0: 52.0, t1: 55.4, keys: [
    { t: 52.0, tgt: [T[0] + 0.5, T[1] + 2.2, 4.6], az: -90, el: 46, dist: 62, fov: 20, ap: 0.8, ext: 22, exp: 1.0 },
    { t: 53.6, tgt: [0, -2.6, 5.0], az: -88, el: 52, dist: 100, ap: 1.0, ext: 24 },
    { t: 55.4, tgt: [0, -1.2, 5.0], az: -86, el: 55, dist: 126, ap: 1.1, ext: 26 },
  ] },
  { name: 'wristwatch', t0: 55.4, t1: 60.0, keys: [
    { t: 55.4, tgt: [0, -1.2, 4.0], az: -112, el: 50, dist: 118, fov: 20, ap: 1.0, ext: 40, exp: 1.04, roll: 0, rz: 14 },
    { t: 57.2, tgt: [0, -3.0, 1.0], az: -128, el: 58, dist: 250, ap: 1.6, ext: 80, roll: -4 },
    { t: 58.9, tgt: [0, -5.0, 0.0], az: -140, el: 61, dist: 318, ap: 1.8, ext: 95, roll: -6, rz: 0 },
    { t: 60.0, tgt: [0, -5.0, 0.0], az: -141, el: 61, dist: 324, rz: -4 },
  ] },
];

const FIELDS = ['tgt', 'az', 'el', 'dist', 'fov', 'foc', 'ap', 'rz', 'tilt', 'exp', 'env', 'roll', 'key', 'kaz', 'kel', 'ext', 'bloom', 'ks'];
for (const s of SHOTS) {
  let prev = { ...D };
  s.full = s.keys.map((k) => {
    const out = { t: k.t };
    for (const f of FIELDS) out[f] = k[f] !== undefined ? k[f] : f === 'foc' ? (k.tgt ? undefined : prev.foc) : prev[f];
    if (out.foc === undefined) out.foc = out.tgt;
    prev = out;
    return out;
  });
}

export const shotAt = (t) => SHOTS.find((s) => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1];

// monotone cubic Hermite (no overshoot) through the keys
function curve(keys, f, i, t) {
  const get = f.length === 2 ? (k) => keys[k][f[0]][f[1]] : (k) => keys[k][f[0]];
  const n = keys.length;
  const slope = (k) => (get(k + 1) - get(k)) / (keys[k + 1].t - keys[k].t);
  const tangent = (k) => {
    if (k === 0) return slope(0) * 0.6;
    if (k === n - 1) return slope(n - 2) * 0.6;
    const a = slope(k - 1), b = slope(k);
    if (a * b <= 0) return 0;
    return 2 / (1 / a + 1 / b);
  };
  const t0 = keys[i].t, t1 = keys[i + 1].t, h = t1 - t0;
  const u = clamp((t - t0) / h, 0, 1), u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * get(i) + (u3 - 2 * u2 + u) * h * tangent(i) + (-2 * u3 + 3 * u2) * get(i + 1) + (u3 - u2) * h * tangent(i + 1);
}

function sample(shot, t) {
  const K = shot.full;
  let i = 0;
  while (i + 2 < K.length && t >= K[i + 1].t) i++;
  const out = {};
  for (const f of FIELDS) {
    if (Array.isArray(K[0][f])) out[f] = [0, 1, 2].map((j) => curve(K, [f, j], i, t));
    else out[f] = curve(K, [f], i, t);
  }
  return out;
}

// global fade: up over the first second, to black over the last half second
export function fadeAt(t) {
  return smooth(prog(t, 0.0, 1.0)) * (1 - smooth(prog(t, 59.5, 59.97)));
}

// camera for sample time ts, using the shot that contains the frame time t
export function cameraAt(ts, t) {
  const shot = shotAt(t);
  const s = sample(shot, clamp(ts, shot.t0, shot.t1));
  const az = s.az * DEG, el = s.el * DEG;
  const target = new THREE.Vector3(...s.tgt);
  const dir = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el));
  const pos = target.clone().addScaledVector(dir, s.dist);
  const up = new THREE.Vector3(0, 0, 1);
  if (s.roll) up.applyAxisAngle(dir, s.roll * DEG);
  const focus = Math.max(1, new THREE.Vector3(...s.foc).sub(pos).dot(dir.clone().negate()));
  // the studio turns with the camera so reflections stay composed
  const envEuler = new THREE.Euler(s.tilt * DEG, 0, -(s.az + 90 + s.rz) * DEG, 'ZYX');
  const kaz = (s.kaz + s.az + 90) * DEG, kel = s.kel * DEG;
  return {
    name: shot.name,
    pos, target, up, fov: s.fov, focus, aperture: s.ap, envEuler, envInt: s.env, key: s.key,
    keyDir: new THREE.Vector3(Math.cos(kel) * Math.cos(kaz), Math.cos(kel) * Math.sin(kaz), Math.sin(kel)),
    keySize: s.ks, exposure: s.exp, bloom: s.bloom, fade: fadeAt(t),
    shadowCentre: new THREE.Vector3(s.tgt[0], s.tgt[1], Math.min(1.5, s.tgt[2])), shadowExt: s.ext,
  };
}

// Small shared helpers. Everything random is seeded; nothing reads the clock.
import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function hashString(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// mulberry32 with a few conveniences. Each module uses its own named stream so that
// editing one part never reshuffles the others.
export function makeRng(seed, name = '') {
  let a = (hashString(name) ^ (seed >>> 0)) >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + r() * (hi - lo);
  r.int = (lo, hi) => Math.floor(lo + r() * (hi - lo + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.chance = (p) => r() < p;
  r.sign = () => (r() < 0.5 ? -1 : 1);
  return r;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();

// Matrix from position, euler rotation [x,y,z] and scale.
export function trs(pos, size = null, rot = null, out = new THREE.Matrix4()) {
  if (rot) _q.setFromEuler(_e.set(rot[0], rot[1], rot[2]));
  else _q.identity();
  const s = size ? _s.set(size[0], size[1], size[2]) : _s.set(1, 1, 1);
  const p = Array.isArray(pos) ? new THREE.Vector3(...pos) : pos;
  return out.compose(p, _q, s);
}

// Orthonormal basis matrix: columns X, Y, Z (given X and an up hint for Y).
export function basis(xAxis, yHint, origin = null) {
  _x.copy(xAxis).normalize();
  _y.copy(yHint);
  _y.addScaledVector(_x, -_y.dot(_x)).normalize();
  _z.crossVectors(_x, _y);
  _m.makeBasis(_x, _y, _z);
  if (origin) _m.setPosition(origin);
  return _m.clone();
}

export const toV = (p) => (Array.isArray(p) ? new THREE.Vector3(...p) : p);

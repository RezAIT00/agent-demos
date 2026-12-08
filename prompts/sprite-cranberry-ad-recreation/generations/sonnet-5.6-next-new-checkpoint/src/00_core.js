import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FPS = 24;
const DURATION = 30;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- deterministic randomness ----------
function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function hash3(x, y, z) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const a = hash3(ix, iy, iz), b = hash3(ix + 1, iy, iz), c = hash3(ix, iy + 1, iz), d = hash3(ix + 1, iy + 1, iz);
  const e = hash3(ix, iy, iz + 1), f = hash3(ix + 1, iy, iz + 1), g = hash3(ix, iy + 1, iz + 1), h = hash3(ix + 1, iy + 1, iz + 1);
  return lerp(lerp(lerp(a, b, ux), lerp(c, d, ux), uy), lerp(lerp(e, f, ux), lerp(g, h, ux), uy), uz);
}
// smooth 1D noise in [-1, 1], used for idle motion
function wob(t, seed = 0) {
  return (noise3(t, seed * 17.13, 0.5) - 0.5) * 2;
}

// ---------- maths ----------
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
function lerp(a, b, t) { return a + (b - a) * t; }
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const EASE = {
  lin: (x) => x,
  io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  sio: (x) => x * x * (3 - 2 * x),
  out: (x) => 1 - Math.pow(1 - x, 3),
  out2: (x) => 1 - (1 - x) * (1 - x),
  in: (x) => x * x * x,
  in2: (x) => x * x,
  back: (x) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
  step: (x) => (x >= 1 ? 1 : 0),
};
// keyframes: [[time, value, easeNameIntoThisKey?], ...]; value is a number or an array of numbers
function kf(t, keys) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1;
  while (t > keys[i][0]) i++;
  const [t0, v0] = keys[i - 1];
  const [t1, v1, e] = keys[i];
  const u = EASE[e || 'sio']((t - t0) / (t1 - t0));
  if (typeof v0 === 'number') return v0 + (v1 - v0) * u;
  return v0.map((a, k) => a + (v1[k] - a) * u);
}
// Catmull-Rom through keys, for camera moves and flight paths (continuous velocity)
function spline(t, keys) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1;
  while (t > keys[i][0]) i++;
  const k0 = keys[Math.max(0, i - 2)], k1 = keys[i - 1], k2 = keys[i], k3 = keys[Math.min(n - 1, i + 1)];
  const h = k2[0] - k1[0];
  const u = (t - k1[0]) / h, u2 = u * u, u3 = u2 * u;
  return k1[1].map((p1, c) => {
    const p2 = k2[1][c];
    const m1 = i - 2 >= 0 ? ((p2 - k0[1][c]) / (k2[0] - k0[0])) * h : 0;
    const m2 = i + 1 < n ? ((k3[1][c] - p1) / (k3[0] - k1[0])) * h : 0;
    return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2;
  });
}
// character animation is stepped on twos like stop motion
const onTwos = (t) => Math.floor(t * 12 + 1e-4) / 12;
// a blink curve: 0 open, 1 closed
function blinkAt(t, seed) {
  const period = 2.3 + hash1(seed) * 1.6;
  const ph = (t + hash1(seed + 9) * period) % period;
  return ph < 0.09 ? 0.75 : ph < 0.17 ? 1 : ph < 0.25 ? 0.4 : 0;
}

// ---------- camera and screen-space placement (1280x720 reference pixels) ----------
// A camera at distance D looking down -Z sees 12.8 x 7.2 world units on the z = 0 plane (100 px per unit).
function makeCam(D = 12) {
  const cam = new THREE.PerspectiveCamera((2 * Math.atan(3.6 / D) * 180) / Math.PI, 16 / 9, 0.1, 400);
  cam.position.set(0, 0, D);
  cam.userData.D = D;
  cam.updateMatrixWorld();
  return cam;
}
// world point on the plane z = const that lands on pixel (px, py)
function P(cam, px, py, z = 0) {
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  const p = V3(px / 640 - 1, 1 - py / 360, 0.5).unproject(cam);
  const o = cam.position;
  const t = (z - o.z) / (p.z - o.z);
  return V3(o.x + (p.x - o.x) * t, o.y + (p.y - o.y) * t, z);
}
// world length covered by `px` pixels on plane z
function S(cam, px, z = 0) {
  return (px / 100) * ((cam.userData.D - z) / cam.userData.D);
}
// put an object so its origin lands on pixel (px,py) at depth z, scaled so one local unit = unitPx pixels
function place(obj, cam, px, py, z, unitPx) {
  obj.position.copy(P(cam, px, py, z));
  if (unitPx !== undefined) obj.scale.setScalar(S(cam, unitPx, z));
  return obj;
}
// 2D camera move: make the z = zPlane layout appear zoomed by `zoom` with pixel (cx, cy) at screen centre (dolly + truck)
function frameCam(cam, cx, cy, zoom, zPlane = 0, roll = 0) {
  const D = cam.userData.D;
  const dist = (D - zPlane) / zoom;
  const wx = ((cx - 640) / 100) * ((D - zPlane) / D);
  const wy = ((360 - cy) / 100) * ((D - zPlane) / D);
  cam.position.set(wx, wy, zPlane + dist);
  cam.rotation.set(0, 0, roll);
  cam.updateMatrixWorld();
}

// ---------- small scene helpers ----------
function mesh(geo, mat, parent, x = 0, y = 0, z = 0, opts = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (opts.r) m.rotation.set(opts.r[0], opts.r[1], opts.r[2]);
  if (opts.s) typeof opts.s === 'number' ? m.scale.setScalar(opts.s) : m.scale.set(opts.s[0], opts.s[1], opts.s[2]);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.recv !== false;
  if (parent) parent.add(m);
  return m;
}
function group(parent, x = 0, y = 0, z = 0, s) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (s !== undefined) g.scale.setScalar(s);
  if (parent) parent.add(g);
  return g;
}
const SPH = (r, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h);
const BOX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const RBOX = (w, h, d, r = 0.05, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2, h / 2, d / 2));
const CYL = (rt, rb, h, seg = 24, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
const TOR = (R, r, rs = 10, ts = 36, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, rs, ts, arc);
const CAP = (r, len, cs = 6, rs = 14) => new THREE.CapsuleGeometry(r, len, cs, rs);
function curveTube(points, radius, tubular = 32, radial = 8, closed = false) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V3(...p))), closed);
  return new THREE.TubeGeometry(c, tubular, radius, radial, closed);
}

// the hero's one line, as syllables [start, length]: drives both the trombone "voice" and the lip movement
const HERO_LINE = [[17.74, 0.1], [17.86, 0.08], [17.96, 0.14], [18.12, 0.09], [18.22, 0.09], [18.32, 0.2]];
const heroLineJaw = (t) => {
  for (const [s, d] of HERO_LINE) if (t >= s && t < s + d) return Math.sin((Math.PI * (t - s)) / d);
  return 0;
};

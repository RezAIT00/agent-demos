import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';

/* ------------------------------------------------------------------ *
 *  LEVIATHAN ENGINE - everything below is procedural; the whole film is a
 *  pure function of time t (seconds).  All randomness comes from seeded PRNGs.
 * ------------------------------------------------------------------ */
const Q = new URLSearchParams(location.search);
const CAPTURE = Q.has('capture');
if (CAPTURE) document.body.classList.add('capture');
const OUT_W = CAPTURE ? +(Q.get('w') || 1920) : window.innerWidth;
const OUT_H = CAPTURE ? +(Q.get('h') || 1080) : window.innerHeight;
const SS = CAPTURE ? +(Q.get('ss') || 2) : 1;            // supersampling factor of the internal buffers
const DURATION = 30.0;
const TAU = Math.PI * 2;

// ---------- math helpers ----------
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sstep5 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
const frac = (x) => x - Math.floor(x);
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// monotone cubic (PCHIP) interpolant
function makePchip(pts) {
  const n = pts.length, h = [], d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h[i] = pts[i + 1][0] - pts[i][0]; d[i] = (pts[i + 1][1] - pts[i][1]) / h[i]; }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  }
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++;
    const t = (x - pts[i][0]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * pts[i + 1][1] + (t3 - t2) * h[i] * m[i + 1];
  };
}

// Non-uniform Catmull-Rom (Hermite with finite-difference tangents) through time-keyed vectors.
// keys: [{t, v:[...]}]  ->  C1-continuous in time, so speed never pops.
function keyInterp(keys, t) {
  const n = keys.length;
  if (t <= keys[0].t) return keys[0].v.slice();
  if (t >= keys[n - 1].t) return keys[n - 1].v.slice();
  let i = 0; while (t > keys[i + 1].t) i++;
  const k0 = keys[i], k1 = keys[i + 1];
  const km = keys[Math.max(0, i - 1)], kp = keys[Math.min(n - 1, i + 2)];
  const h = k1.t - k0.t, s = (t - k0.t) / h, s2 = s * s, s3 = s2 * s;
  const out = [];
  for (let c = 0; c < k0.v.length; c++) {
    const m0 = (k1.v[c] - km.v[c]) / Math.max(1e-6, (k1.t - km.t)) * h * (i === 0 ? 1.0 : 1.0);
    const m1 = (kp.v[c] - k0.v[c]) / Math.max(1e-6, (kp.t - k0.t)) * h;
    out.push((2 * s3 - 3 * s2 + 1) * k0.v[c] + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * k1.v[c] + (s3 - s2) * m1);
  }
  return out;
}
// scalar keyframes with smoothstep easing between keys
function keyScalar(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (t < keys[i + 1][0]) { const s = (t - keys[i][0]) / (keys[i + 1][0] - keys[i][0]); const e = s * s * (3 - 2 * s); return lerp(keys[i][1], keys[i + 1][1], e); }
  }
  return keys[keys.length - 1][1];
}

// ---------- the Leviathan's overall shape (body space: +x is the head, +y up, +z starboard) ----------
const WHALE_LEN = 2000, X_HEAD = 1000, X_TAIL = -1000;
const RY0 = 125, RZ0 = 140;                                  // max half height / half width of the hull
const relProfile = makePchip([[0.10, 0.10], [0.16, 0.14], [0.26, 0.28], [0.38, 0.62], [0.52, 0.93], [0.64, 1.0], [0.74, 0.97], [0.84, 0.86], [0.92, 0.66], [0.97, 0.42], [1.0, 0.30]]);
function hullRel(x) {
  const xn = (x - X_TAIL) / WHALE_LEN;
  if (xn <= 0.10) return 0.10;
  if (xn <= 0.97) return relProfile(xn);
  const u = (xn - 0.97) / 0.03;                            // rounded nose cap
  return relProfile(0.97) * Math.sqrt(Math.max(0, 1 - u * u));
}
const hullRY = (x) => RY0 * hullRel(x);
const hullRZ = (x) => RZ0 * hullRel(x);
// point on the hull surface at x, angle phi (0 = dorsal, +pi/2 = starboard), pushed out by off metres
function hullPoint(x, phi, off = 0, out = new THREE.Vector3()) {
  return out.set(x, (hullRY(x) + off) * Math.cos(phi), (hullRZ(x) + off) * Math.sin(phi));
}
function hullNormal(x, phi, out = new THREE.Vector3()) {
  const e = 0.5, a = hullPoint(x - e, phi), b = hullPoint(x + e, phi), c = hullPoint(x, phi - 0.002), d = hullPoint(x, phi + 0.002);
  const tx = b.sub(a), tp = d.sub(c);
  out.crossVectors(tp, tx).normalize();
  const p = hullPoint(x, phi);
  if (out.dot(new THREE.Vector3(0, p.y, p.z)) < 0) out.negate();
  return out;
}

// ---------- swimming: a travelling sine wave down the spine (identical maths in GLSL, see 10_materials.js) ----------
const SW = { k: TAU / 1750, w: TAU / 7.5, ph: 0.6 };
const swAmp = (x) => { const u = clamp((340 - x) / 1340, 0, 1); return 3.5 + 76 * Math.pow(u, 1.75); };
const swAmpD = (x) => { const u = clamp((340 - x) / 1340, 0, 1); return (u > 0 && u < 1) ? -76 * 1.75 * Math.pow(u, 0.75) / 1340 : 0; };
const swY = (x, t) => swAmp(x) * Math.sin(SW.k * x - SW.w * t + SW.ph);
const swSlope = (x, t) => swAmpD(x) * Math.sin(SW.k * x - SW.w * t + SW.ph) + swAmp(x) * SW.k * Math.cos(SW.k * x - SW.w * t + SW.ph);
// body-space point -> world point (whale rides at the origin; the world scrolls past it)
function warpPoint(p, t, out = new THREE.Vector3()) {
  const th = Math.atan(swSlope(p.x, t));
  return out.set(p.x - p.y * Math.sin(th), swY(p.x, t) + p.y * Math.cos(th), p.z);
}
function warpBasisAngle(x, t) { return Math.atan(swSlope(x, t)); }

// ---------- world constants ----------
const SUN_DIR = new THREE.Vector3(-0.93, 0.15, 0.33).normalize();   // direction TOWARD the sun (low, golden hour)
const CLOUD_BASE = -900, CLOUD_TOP = -420;                           // cloud sea slab (world y)
const SEA_SPEED = 210.0;                                             // m/s: how fast the cloud world slides past the whale
const STORM_X0 = 9400.0;                                             // storm wall face in cloud space (+x)
const WHALE_ALT = 0;

// shared uniform block, patched into every procedural material
const U = {
  uTime: { value: 0 }, uOpen: { value: 0 }, uElec: { value: 0 }, uStrike: { value: new THREE.Vector4(0, 0, 0, -10) },
  uSun: { value: SUN_DIR.clone() }, uCamRot: { value: new THREE.Matrix3() }, uFogD: { value: 0.0 },
  uIris: { value: 0.5 }, uGlow: { value: 1.0 }, uWinGlow: { value: 1.0 }, uInterior: { value: 1.0 },
};

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* =====================================================================
   MURMURATION OF BOOKS  -  every pixel and sample is generated here.
   Everything is a pure function of t (seconds): renderAt(t) can be
   called in any order and returns the same image.
   ===================================================================== */

const DUR = 60.0, FPS = 30;
const PARAMS = new URLSearchParams(location.search);
const CAPTURE = PARAMS.has('capture');
const PI = Math.PI, TAU = Math.PI * 2;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ---------- seeded randomness ---------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = (seed) => mulberry32(seed >>> 0);

/* ---------- math ---------- */
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const sat = (x) => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };

/* Non-uniform Catmull-Rom (Hermite) through [t, v0, v1, ...] keys. */
function spline(keys) {
  const n = keys.length, dim = keys[0].length - 1;
  return function (t, out) {
    out = out || new Array(dim);
    if (t <= keys[0][0]) { for (let c = 0; c < dim; c++) out[c] = keys[0][c + 1]; return out; }
    if (t >= keys[n - 1][0]) { for (let c = 0; c < dim; c++) out[c] = keys[n - 1][c + 1]; return out; }
    let i = 0; while (t > keys[i + 1][0]) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
    const h = k2[0] - k1[0], u = (t - k1[0]) / h, u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    for (let c = 1; c <= dim; c++) {
      let m1 = (k2[c] - k0[c]) / (k2[0] - k0[0]);
      let m2 = (k3[c] - k1[c]) / (k3[0] - k1[0]);
      const d = (k2[c] - k1[c]) / h;
      /* limit overshoot (monotone-ish) */
      if (d === 0) { m1 = 0; m2 = 0; }
      else { m1 = clamp(m1 / d, -0.5, 2.6) * d; m2 = clamp(m2 / d, -0.5, 2.6) * d; }
      out[c - 1] = h00 * k1[c] + h10 * h * m1 + h01 * k2[c] + h11 * h * m2;
    }
    return out;
  };
}

/* ---------- world layout ---------- */
const NAVE_HW = 9.0;                 // shelf faces at |x| = 9
const BAY = 8.0;
const PILLAR_X = 5.4;
const BALC_Y = [5.2, 10.2];
const BALC_IN = 7.8;                 // inner edge of balconies
const SHELF_TOP = 15.2;
const VAULT_SPRING = 17.0, VAULT_RISE = 7.0;
const ROT = { x: 0, z: -124, r: 24 };
const DOME = { y0: 26.0, a: 18.0, b: 16.0 };
const MOON = V3(-0.56, 0.47, -0.68).normalize();   // direction towards the moon
const PIT = 0.55;
/* shelf rows: [base y, max book height] */
const ROWS = [];
for (let i = 0; i < 9; i++) ROWS.push([0.25 + i * 0.55, i === 8 ? 0.41 : 0.50]);
for (let i = 0; i < 8; i++) ROWS.push([5.45 + i * 0.575, i === 7 ? 0.50 : 0.52]);
for (let i = 0; i < 8; i++) ROWS.push([10.45 + i * 0.575, 0.50]);

const HERO_HOME = V3(8.955, 2.73, 12.6);
const HERO_SIZE = { h: 0.52, w: 0.37, t: 0.115 };
const LAND = V3(2.2, 0.0, -117.8);   // where the last page comes to rest

/* ---------- renderer ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true, depth: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.autoClear = false;
THREE.ColorManagement.enabled = false;
document.body.appendChild(renderer.domElement);
const GL = renderer.getContext();
const MAXANISO = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 6000);
scene.matrixWorldAutoUpdate = true;

/* uniforms shared by (nearly) every material: one object, referenced everywhere */
const G = {
  uTime: { value: 0 },
  uMoon: { value: MOON.clone() },
  uNoise: { value: null },
  uNoise3: { value: null },
  uLF: { value: null },
  uLD: { value: null },
  uLFMin: { value: V3() },
  uLFInv: { value: V3(1, 1, 1) },
  uPL: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -100, 0, 0)) },
  uShatter: { value: 0 },          // 0 dome intact -> 1 burst
  uWind: { value: 0 },
  uPx: { value: 1080 },            // render height in pixels (point sizes)
  uCam: { value: V3() },
};
function mat(opts) {
  const u = Object.assign({}, G, opts.uniforms || {});
  const m = new THREE.ShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3 }, opts, { uniforms: u }));
  return m;
}

/* ---------- progress / yielding ---------- */
const yieldNow = () => new Promise((r) => setTimeout(r, 0));

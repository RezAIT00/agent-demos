import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';

// ------------------------------------------------------------------------------------------
// Mode, renderer
// ------------------------------------------------------------------------------------------
const QS = new URLSearchParams(location.search);
const CAPTURE = QS.has('capture');
const DBG = QS.get('dbg') || '';           // dev-only diagnostics (never used by the film itself)
const DBG_EXP = parseFloat(QS.get('exp') || '1');
const FILM_LEN = 30.0;
const RW = CAPTURE ? 1920 : Math.min(window.innerWidth, Math.round(window.innerHeight * 16 / 9));
const RH = CAPTURE ? 1080 : Math.round(RW * 9 / 16);
const RSCALE = CAPTURE ? 1.0 : Math.min(1.0, 1280 / RW) ; // realtime renders at <=1280 wide internally
const IW = Math.round(RW * RSCALE), IH = Math.round(RH * RSCALE);
const Q = CAPTURE ? { cloudSteps: 190, lightSteps: 6, hazeSteps: 56, dofTaps: 1.0, cloudScale: 1.0 }
                  : { cloudSteps: 96, lightSteps: 4, hazeSteps: 24, dofTaps: 2.2, cloudScale: 0.5 };

const renderer = new THREE.WebGLRenderer({
  antialias: false, logarithmicDepthBuffer: true, powerPreference: 'high-performance',
  preserveDrawingBuffer: CAPTURE, alpha: false, stencil: false
});
renderer.setPixelRatio(1);
renderer.setSize(IW, IH, false);
renderer.domElement.style.width = RW + 'px';
renderer.domElement.style.height = RH + 'px';
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = true;
document.body.appendChild(renderer.domElement);
const GL = renderer.getContext();
const GPU_INFO = (() => {
  const e = GL.getExtension('WEBGL_debug_renderer_info');
  return e ? GL.getParameter(e.UNMASKED_RENDERER_WEBGL) : GL.getParameter(GL.RENDERER);
})();
console.log('[leviathan] WebGL renderer:', GPU_INFO);

// ------------------------------------------------------------------------------------------
// Deterministic PRNG + math helpers  (no Math.random anywhere)
// ------------------------------------------------------------------------------------------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
class RNG {
  constructor(seed) { this.r = mulberry32(seed >>> 0); }
  next() { return this.r(); }
  range(a, b) { return a + (b - a) * this.r(); }
  int(a, b) { return Math.floor(a + (b - a + 1) * this.r()); }
  pick(arr) { return arr[Math.floor(this.r() * arr.length) % arr.length]; }
  sign() { return this.r() < 0.5 ? -1 : 1; }
  gauss() { const u = Math.max(1e-9, this.r()), v = this.r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * v); }
}
function hash1(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return s - Math.floor(s); }
const clamp = (x, a, b) => x < a ? a : (x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smoother = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
const easeInOut = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const DEG = Math.PI / 180;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// smooth deterministic 1D noise for handheld / flicker
function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  const a = hash1(i + seed * 17.13), b = hash1(i + 1 + seed * 17.13);
  const u = f * f * (3 - 2 * f);
  return (a + (b - a) * u) * 2 - 1;
}
function fbm1(x, seed = 0) { return noise1(x, seed) * 0.6 + noise1(x * 2.13, seed + 3) * 0.28 + noise1(x * 4.7, seed + 7) * 0.12; }

// ------------------------------------------------------------------------------------------
// The Leviathan: body definition (rest space).  x = body axis (head +X), y up, z lateral
// u = 0 at snout, 1 at tail tip.   phi = 0 dorsal, +90deg = +Z flank, 180 = belly
// ------------------------------------------------------------------------------------------
const BODY_L = 2000, HEAD_X = 1000, RMAX = 150;
const SWIM = { A0: 62, k: 2 * Math.PI / 2300, omega: 2 * Math.PI / 7.5, heaveA: 5.0 };
const U_OPEN0 = 0.305, U_OPEN1 = 0.555, PHI_OPEN = 57 * DEG;

function bodyR(u) {
  u = clamp(u, 0, 1);
  const a = Math.min(u / 0.27, 1);
  const f1 = Math.pow(Math.max(0, 1 - Math.pow(1 - a, 3.0)), 0.40);   // blunt, whale-like head
  let f2 = 1;
  if (u > 0.30) { const b = (u - 0.30) / 0.70; f2 = Math.pow(Math.max(0, 1 - b * b), 1.25); }
  return RMAX * f1 * f2 + 0.6;
}
function bodyDims(u) {
  const r = bodyR(u);
  const throat = Math.exp(-Math.pow((u - 0.22) / 0.16, 2));
  return {
    hTop: r * (0.86 + 0.06 * u) * (1 - 0.24 * Math.exp(-u * 13)),
    hBot: r * (0.98 + 0.13 * throat),
    w: r * (1.10 - 0.16 * u),
    yc: 6 * Math.sin(Math.PI * u) - 10 * Math.exp(-u * 12),
  };
}
const SE_N = 2.35;
function sePow(c) { return Math.sign(c) * Math.pow(Math.abs(c), 2 / SE_N); }
function surfPoint(u, phi, out = V3()) {
  const d = bodyDims(u);
  const c = Math.cos(phi), s = Math.sin(phi);
  const y = d.yc + (c > 0 ? d.hTop : d.hBot) * sePow(c);
  const z = d.w * sePow(s);
  return out.set(HEAD_X - u * BODY_L, y, z);
}
function surfFrame(u, phi) {
  const e = 1e-4;
  const p = surfPoint(u, phi);
  const pu = surfPoint(Math.min(u + e, 1), phi).sub(surfPoint(Math.max(u - e, 0), phi)).normalize(); // toward tail
  const pp = surfPoint(u, phi + e).sub(surfPoint(u, phi - e)).normalize();                             // around
  const n = new THREE.Vector3().crossVectors(pp, pu).normalize();
  // make sure normal points outward
  const d = bodyDims(u);
  const outward = V3(0, p.y - d.yc, p.z);
  if (outward.lengthSq() > 1e-6 && n.dot(outward) < 0) n.negate();
  return { p, tu: pu, tp: pp, n };
}

// ------------------------------------------------------------------------------------------
// Swim deformation, JS mirror of the GLSL in whaleDeform()
// ------------------------------------------------------------------------------------------
function swimAmp(u) { return SWIM.A0 * (0.06 + 0.94 * Math.pow(clamp(u, 0, 1.2), 2.2)); }
function swimAmpD(u) { return SWIM.A0 * 0.94 * 2.2 * Math.pow(Math.max(u, 1e-4), 1.2); }
function spineAt(x, t) {
  const s = HEAD_X - x, u = s / BODY_L;
  const ph = SWIM.k * s - SWIM.omega * t;
  const A = swimAmp(u), Ad = swimAmpD(u);
  const heave = SWIM.heaveA * Math.sin(0.37 * t + 0.4);
  const dy = A * Math.sin(ph) + heave;
  const sy = -(Ad / BODY_L * Math.sin(ph) + A * SWIM.k * Math.cos(ph));
  const Az = 0.10 * A;
  const dz = Az * Math.sin(ph + 1.3);
  const sz = -(0.10 * Ad / BODY_L * Math.sin(ph + 1.3) + Az * SWIM.k * Math.cos(ph + 1.3));
  return { dy, sy, dz, sz };
}
const _m3 = new THREE.Matrix3();
function deformBasis(x, t, m = new THREE.Matrix3()) {
  const { sy, sz } = spineAt(x, t);
  const cp = 1 / Math.sqrt(1 + sy * sy), sp = sy * cp;
  const cy = 1 / Math.sqrt(1 + sz * sz), syw = sz * cy;
  // Rp (pitch about z) columns: (cp,sp,0), (-sp,cp,0), (0,0,1)
  // Ry (yaw) columns: (cy,0,syw), (0,1,0), (-syw,0,cy);  R = Ry*Rp
  const Rp = new THREE.Matrix3().set(cp, -sp, 0, sp, cp, 0, 0, 0, 1);
  const Ry = new THREE.Matrix3().set(cy, 0, -syw, 0, 1, 0, syw, 0, cy);
  return m.multiplyMatrices(Ry, Rp);
}
function deformPoint(p, t, out = V3()) {
  const sp = spineAt(p.x, t);
  const R = deformBasis(p.x, t, _m3);
  const off = V3(0, p.y, p.z).applyMatrix3(R);
  return out.set(p.x, sp.dy, sp.dz).add(off);
}
function deformDir(p, d, t, out = V3()) { return out.copy(d).applyMatrix3(deformBasis(p.x, t, _m3)); }

// ------------------------------------------------------------------------------------------
// World constants
// ------------------------------------------------------------------------------------------
const SUN_ELEV = 6.2 * DEG, SUN_AZ = 21 * DEG;  // azimuth measured from -Z toward -X
const SUN_DIR = V3(-Math.sin(SUN_AZ) * Math.cos(SUN_ELEV), Math.sin(SUN_ELEV), -Math.cos(SUN_AZ) * Math.cos(SUN_ELEV)).normalize();
const WIND_V = 60;             // cloud field scrolls -X at this speed (whale swims +X)
const SEA_BOT = -1500, SEA_TOP = -170;
const STORM_X0 = 4300;         // storm front (cloud-space x) at its nearest point
const STORM_Z0 = -600;

// Timeline
const T_MACRO = 4, T_PULL = 9, T_REVEAL = 15, T_STORM = 21, T_UNFOLD = 26, T_CUT = 28.75;
const STRIKES = [ // time, duration, seed
  { t: 15.75, d: 0.55, s: 11 }, { t: 16.95, d: 0.42, s: 23 }, { t: 17.85, d: 0.70, s: 37 },
  { t: 18.9, d: 0.38, s: 41 }, { t: 19.55, d: 0.62, s: 53 }, { t: 20.45, d: 0.45, s: 67 }
];
function strikeEnvelope(t, st) {
  const x = (t - st.t) / st.d;
  if (x < 0 || x > 1) return 0;
  // a few return strokes with decays
  const r = new RNG(st.s * 977);
  let v = 0;
  const n = 3 + Math.floor(r.next() * 3);
  for (let i = 0; i < n; i++) {
    const t0 = i === 0 ? 0 : r.range(0.08, 0.8);
    const a = i === 0 ? 1 : r.range(0.35, 0.9);
    const dt = x - t0;
    if (dt >= 0) v = Math.max(v, a * Math.exp(-dt * r.range(9, 16)) * (dt < 0.015 ? dt / 0.015 : 1));
  }
  return v;
}
function lightningFlash(t) { let v = 0, idx = -1; for (let i = 0; i < STRIKES.length; i++) { const e = strikeEnvelope(t, STRIKES[i]); if (e > v) { v = e; idx = i; } } return { v, idx }; }

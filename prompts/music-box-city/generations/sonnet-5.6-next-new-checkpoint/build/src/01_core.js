import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Music Box City - everything on the cylinder is in "citizen metres" (1:10,000)
// ---------------------------------------------------------------------------
const Q = new URLSearchParams(location.search);
const RENDER_MODE = Q.get('render') === '1';

const TAU = Math.PI * 2, PI = Math.PI;
const R_CYL = 200;                       // cylinder radius
const HALF_L = 500;                      // cylinder half length
const CIRC = TAU * R_CYL;
const N_TEETH = 50, PITCH = 20;
const toothX = i => -490 + PITCH * i;
const R_PICK = 255;                      // tower pick tip radius (55 m)
const PLUCK_D = 9;                       // tip deflection at release
const R_TIP = R_PICK - PLUCK_D;          // rest radius of tooth tip underside
const BETA = 12 * PI / 180;              // tooth inclination
const TB = Math.tan(BETA), SB = Math.sin(BETA), CB = Math.cos(BETA);
const PERIOD = 42;                       // seconds per revolution
const OMEGA = TAU / PERIOD;
const DURATION = 45, FPS = 60;
const ROOF_MAX = 38.8;                   // nothing but pluck towers rises past 40

const SUN = new THREE.Vector3(-0.80, 0.47, -0.37).normalize();
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const fract = x => x - Math.floor(x);
const mod = (a, n) => ((a % n) + n) % n;
const wrapPi = a => mod(a + PI, TAU) - PI;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash1 = n => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453123);
const hash2 = (a, b) => fract(Math.sin(a * 127.1 + b * 269.5 + 17.3) * 43758.5453123);

function rngTools(seed) {
  const r = mulberry32(seed);
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.chance = p => r() < p;
  return r;
}

// linear colour from sRGB hex
function col(hex, mul = 1) {
  const c = new THREE.Color(hex);
  return [c.r * mul, c.g * mul, c.b * mul];
}

// cylinder-local position: x along axis, phi around, r radius.
// world angle theta = phi + Phi(t); theta = 0 is the top, increasing toward -Z.
function cylPos(x, phi, r, out = V3()) { return out.set(x, r * Math.cos(phi), -r * Math.sin(phi)); }

const yieldUI = () => new Promise(res => {
  // never depends on rAF so headless/background tabs still build
  const ch = new MessageChannel();
  ch.port1.onmessage = () => res();
  ch.port2.postMessage(0);
});
function setLoad(f) {
  const el = document.getElementById('fill');
  if (el) el.style.width = (f * 100).toFixed(0) + '%';
}

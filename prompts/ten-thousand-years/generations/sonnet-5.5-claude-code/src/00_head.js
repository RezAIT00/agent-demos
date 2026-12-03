import * as THREE from 'three';

// ------------------------------------------------------------------ config
const QS = new URLSearchParams(location.search);
const CAPTURE = QS.has('capture');
const SS = Math.max(0.25, Math.min(2, parseFloat(QS.get('ss') || (CAPTURE ? '2' : '1'))));
const DUR = 60;
const FPS = 30;
const OUT_W = 1920;
const OUT_H = 1080;

THREE.ColorManagement.enabled = true;

// ------------------------------------------------------------------ math
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const COL = (hex) => new THREE.Color(hex);

// ------------------------------------------------------------------ seeded random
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
function makeRng(seed) {
  const r = mulberry32(seed);
  const f = () => r();
  f.range = (a, b) => a + (b - a) * r();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  f.pick = (arr) => arr[Math.floor(r() * arr.length)];
  f.chance = (p) => r() < p;
  f.gauss = () => { const u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
  return f;
}
const hash2 = (x, y) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm2(x, y, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f + i * 17.31, y * f - i * 9.7); f *= 2.03; a *= 0.5; }
  return s / (1 - Math.pow(0.5, oct));
}
function ridged2(x, y, oct = 5) {
  let s = 0, a = 0.5, f = 1, prev = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(vnoise(x * f + i * 31.1, y * f + i * 13.3) * 2 - 1);
    n *= n;
    s += n * a * prev;
    prev = clamp(n * 1.6);
    f *= 2.07; a *= 0.55;
  }
  return s;
}

// ------------------------------------------------------------------ timeline (shared by picture and sound)
const BEATS = {
  fadeIn: 0.8,
  fadeOut: [59.5, 59.97],
  earFlick: 0.95,
  birds1: 0.9,            // flock enters; crosses the middle of frame at about 3 s
  deerLeave: [7.75, 9.2],
  eras: [0, 8, 16, 24, 32, 40, 48, 55],
  village: 8, medieval: 16, industrial: 24, modern: 32, future: 40, ruin: 48, forest: 55,
  spireDone: 22.0,
  trains: [25.5, 28.1, 30.5],
  trainDur: 1.9,
  whistles: [25.35, 28.0, 30.4],
  elevatorShoot: [40.9, 42.3],
  climbers: [[42.3, 45.4], [45.0, 48.3]],
  lightsOut: [48.0, 50.4],
  tetherDark: 48.7,
  tetherSnap: 49.55,
  collapses: [50.25, 51.45, 52.5],
  bridgeBreak: 50.9,
  floodUp: [49.8, 51.8],
  floodDown: [53.9, 55.6],
  deerReturn: [55.7, 57.95],
  birds2: 55.9,
};

// season flicker: short pulses of gold / bare / snow every couple of seconds
function seasonAt(t) {
  const frame = Math.round(t * FPS);
  const period = 66; // 2.2 s
  const k = ((frame - 44) % period + period) % period;
  let gold = 0, bare = 0, snow = 0;
  if (k < 3) gold = [0.36, 0.60, 0.46][k];
  else if (k < 5) bare = [0.38, 0.48][k - 3];
  else if (k < 8) snow = [0.30, 0.42, 0.22][k - 5];
  if (frame < 40 || frame > 1785) { gold = bare = snow = 0; }
  // strongest while the land is wooded, quieter in the city eras
  const w = t < 9 ? 1 : t < 16 ? 0.85 : t < 52 ? 0.55 : t < 56 ? 0.8 : 1;
  return [gold * w, bare * w, snow * w];
}

// ------------------------------------------------------------------ camera
const CAM_P0 = V3(0, 36, 0);
const CAM_P1 = V3(0, 36, -4.0);
const CAM_FOV0 = 32.3;
const CAM_FOV1 = 29.5;
const CAM_PITCH = Math.atan(0.40 * Math.tan(CAM_FOV0 * Math.PI / 360)); // horizon at 30% from top
const camera = new THREE.PerspectiveCamera(CAM_FOV0, 16 / 9, 2.0, 16000);
function poseCamera(t) {
  const k = clamp(t / DUR);
  camera.position.lerpVectors(CAM_P0, CAM_P1, k);
  camera.rotation.set(-CAM_PITCH, 0, 0);
  camera.fov = lerp(CAM_FOV0, CAM_FOV1, k);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

// ------------------------------------------------------------------ sun (never moves)
const SUN_AZ = 37 * Math.PI / 180;   // left of the view axis, beyond the site
const SUN_EL = 8.2 * Math.PI / 180;
const SUN_DIR = V3(-Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), -Math.cos(SUN_AZ) * Math.cos(SUN_EL)).normalize();

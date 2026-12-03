import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ============================ CORE ============================ */
const { Vector2, Vector3, Vector4, Matrix4, Quaternion, Euler, Color } = THREE;
const PI = Math.PI;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const randInt = (a, b) => (a + Math.random() * (b - a + 1)) | 0;
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const smooth = (t) => t * t * (3 - 2 * t);
const UP = new Vector3(0, 1, 0);
const ZERO3 = new Vector3();

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Every movement number lives here. The tuning panel (backquote) edits it live. */
const MOVE = {
  gravity: 25,
  sprint: 14,
  groundAccel: 120,
  groundFriction: 85,
  overDecel: 13,
  landGrace: 0.11,
  airAccel: 55,
  airWish: 9,
  airTurnRate: 3.4,
  airBrake: 20,
  softCap: 45,
  softCapDrag: 1.1,
  jump: 9.8,
  doubleJump: 9.4,
  coyote: 0.1,
  buffer: 0.12,
  dashSpeed: 30,
  dashTime: 0.15,
  dashExit: 19,
  dashCharges: 2,
  dashGroundRegen: 0.75,
  slideMin: 7,
  slideBoost: 7.5,
  slideBoostCap: 28,
  slideBoostCD: 0.9,
  slideFriction: 2.0,
  slideSlope: 1.4,
  slideSteer: 1.5,
  slideHopUp: 7.8,
  slideHopBoost: 3.5,
  wallMinSpeed: 6,
  wallAccel: 9,
  wallMax: 27,
  wallGravity: 4.5,
  wallTime: 1.7,
  wallKickOut: 9.5,
  wallKickUp: 10,
  mantleMax: 2.3,
  vaultMax: 1.2,
  grappleRange: 45,
  grappleSpeed: 260,
  grappleReel: 13,
  grapplePump: 17,
  grappleReelBoost: 0.55,
  grappleBonus: 6.5,
  grappleReleaseUp: 3,
  grappleTap: 0.18,
  zipSpeed: 40,
  zipAccel: 200,
  flingUp: 13,
  slamSpeed: 46,
  slamMinHeight: 3.0,
  bounceBase: 13,
  bounceScale: 3.0,
  railSnap: 1.3,
  railMin: 18,
  railAccel: 9,
  railMax: 36,
  railJump: 10.5,
  surfBoost: 8,
  surfMax: 31,
  kickRange: 2.9,
  dropkickSpeed: 24,
  railjumpPower: 24,
};

const SETTINGS = {
  sens: 1.0, master: 0.8, music: 0.65, sfx: 0.9, quality: 2,
  tilt: true, fovfx: true, blur: true, shake: true,
};

function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem('scrapgod.settings') || 'null');
    if (s) for (const k in SETTINGS) if (typeof s[k] === typeof SETTINGS[k]) SETTINGS[k] = s[k];
  } catch (e) { /* storage can be unavailable on file:// */ }
}
function saveSettings() {
  try { localStorage.setItem('scrapgod.settings', JSON.stringify(SETTINGS)); } catch (e) { /* ignore */ }
}

/* TIME.real advances only with simulation ticks, so input buffering is deterministic under test. */
const TIME = { real: 10, world: 0, frame: 0, rdt: 0.016 };

/* ============================ INPUT ============================ */
const KEYMAP = {
  KeyW: 'fwd', KeyS: 'back', KeyA: 'left', KeyD: 'right', Space: 'jump',
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyC: 'slide', KeyE: 'grapple',
  KeyV: 'kick', KeyR: 'vent', KeyF: 'overclock', Digit1: 'w1', Digit2: 'w2', Digit3: 'w3',
  ArrowUp: 'fwd', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right',
};
const Input = {
  held: {}, pressT: {}, releaseT: {},
  locked: false, testMode: false,
  down(name) {
    if (!this.held[name]) this.pressT[name] = TIME.real;
    this.held[name] = true;
  },
  up(name) {
    if (this.held[name]) this.releaseT[name] = TIME.real;
    this.held[name] = false;
  },
  buffered(name, win = MOVE.buffer) {
    const t = this.pressT[name];
    return t !== undefined && t >= 0 && TIME.real - t <= win + 1e-6;
  },
  consume(name) { this.pressT[name] = -1; },
  isDown(name) { return !!this.held[name]; },
  clear() {
    for (const k in this.held) this.held[k] = false;
    for (const k in this.pressT) this.pressT[k] = -1;
  },
};
for (const k of ['fwd', 'back', 'left', 'right', 'jump', 'dash', 'slide', 'grapple', 'kick', 'vent',
  'overclock', 'w1', 'w2', 'w3', 'fire', 'gaunt']) { Input.held[k] = false; Input.pressT[k] = -1; Input.releaseT[k] = -1; }

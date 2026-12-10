// ============================================================================
// ONE CUT 一太刀 — everything below is generated in code: meshes, textures,
// brush strokes, letters and sound. Only three.js is imported.
// ============================================================================
THREE.ColorManagement.enabled = false;

const QS = new URLSearchParams(location.search);
const RENDER_MODE = QS.get('render') === '1';
const RS = RENDER_MODE ? parseFloat(QS.get('scale') || '1.5') : 1;   // render scale vs 1080p
const W = Math.round(1920 * RS), H = Math.round(1080 * RS);
const PX = H / 1080;                       // one "1080p pixel" in render pixels

const FPS = 24, DUR = 9.0, NFRAMES = 216;
// beats (seconds)
const B = { tension: 2.75, cut: 4.0, after: 4.25, sheathe: 6.6, click: 7.4, flood: 8.2, end: 9.0 };

// ---------------------------------------------------------------- math
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, x) => clamp((x - a) / (b - a));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const easeOut3 = t => 1 - Math.pow(1 - t, 3);
const easeIn3 = t => t * t * t;
const easeIn2 = t => t * t;
const easeOut2 = t => 1 - (1 - t) * (1 - t);
const easeInOut3 = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOutBack = (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashi(x, y = 0, z = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}
const rnd = (seed) => mulberry32(seed * 7919 + 13);

// smooth value noise
function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hashi(i, seed), hashi(i + 1, seed), u) * 2 - 1;
}
function noise2(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hashi(ix, iy, seed), b = hashi(ix + 1, iy, seed), c = hashi(ix, iy + 1, seed), d = hashi(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy) * 2 - 1;
}
function noise3(x, y, z, seed = 0) {
  const iz = Math.floor(z), fz = z - iz, uz = fz * fz * (3 - 2 * fz);
  return lerp(noise2(x + iz * 17.13, y - iz * 7.7, seed), noise2(x + (iz + 1) * 17.13, y - (iz + 1) * 7.7, seed), uz);
}
const fbm1 = (x, s = 0) => noise1(x, s) * .6 + noise1(x * 2.1, s + 1) * .3 + noise1(x * 4.3, s + 2) * .1;

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- frame schedule
// Camera moves on ones (every 1/24 s). The character, ink and hand-drawn effects
// are drawn on twos (12 drawings a second) except the three smash drawings
// at the cut, the sheathe snap and the click hit, which are timed on ones.
function frameOf(t) { return Math.max(0, Math.min(NFRAMES - 1, Math.floor(t * FPS + 1e-4))); }
function scheduleOf(f) {
  if (f >= 96 && f <= 101) return { dn: 1000 + f, td: f / FPS, ones: true };      // smash drawings
  if (f === 176) return { dn: 1176, td: 176 / FPS, ones: true };                    // sheathe snap smear
  if (f === 177 || f === 178) return { dn: 1177, td: B.click, ones: true };        // click hit (one drawing)
  if (f === 179) return { dn: 1179, td: 179 / FPS, ones: true };
  const dn = Math.floor(f / 2);
  return { dn, td: dn * 2 / FPS, ones: false };
}

// ---------------------------------------------------------------- story curves
// rain speed: 1 = full rain, 0 = frozen in mid air
function rainSpeed(t) {
  if (t < B.tension) return 1;
  if (t < B.click) return Math.pow(1 - sstep(B.tension, 3.82, t), 1.6);
  return 1;
}
// integrated rain clock (seconds of "rain time"), deterministic numeric integral
function rainClock(t) {
  if (t <= B.tension) return t;
  const n = 400; let acc = B.tension;
  const a = B.tension, b = Math.min(t, B.click), h = (b - a) / n;
  for (let i = 0; i < n; i++) acc += rainSpeed(a + (i + .5) * h) * h;
  if (t > B.click) acc += (t - B.click);
  return acc;
}
// duel palette amount 0 = neon night, 1 = cream / ink / vermilion
function duelAmount(t) {
  if (t < B.tension + .1) return 0;
  if (t < B.cut) return sstep(B.tension + .1, 3.9, t);
  if (t < B.click) return 1;
  // snaps back to neon on the click, holds a beat, then drifts while the world falls
  return 0;
}
// tension 0..1 (halftone growth, focus lines, drone)
function tension(t) {
  if (t < B.tension) return 0;
  if (t < B.cut) return sstep(B.tension, B.cut, t);
  if (t < B.sheathe) return 1 - .6 * sstep(B.after, 5.6, t);
  if (t < B.click) return .4 + .3 * sstep(B.sheathe, B.click, t);
  return .5;
}
// the cut: how far the upper half has slid along the line (in 1080p pixels)
function slideAmount(t) {
  if (t < B.after) return 0;
  if (t < B.sheathe) { const u = (t - B.after) / (B.sheathe - B.after); return 3 + 67 * Math.pow(u, 1.25); }
  if (t < B.click) return 70 + 14 * (t - B.sheathe) / (B.click - B.sheathe);
  const u = t - B.click;
  return 84 + 200 * u + 5000 * u * u * u;
}

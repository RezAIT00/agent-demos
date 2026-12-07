// ---------------------------------------------------------------------------
// World nesting and the one continuous camera path.
//
// Seven worlds, indices 0..6:
//   0 marble  1 galaxy  2 solar  3 planet  4 coast  5 city  6 room  (7 == 0)
// World k+1 sits inside world k:  p_k = portal(k,t) + NEST[k] * p_{k+1}
// All worlds share one orientation, so one camera quaternion serves them all and
// each world keeps its own small, precise coordinates.
// ---------------------------------------------------------------------------
const HAND = [-2.5, 1.5, 6.0, 10.3, 14.6, 18.9, 23.2, 27.5];
const NEST = [0.0055, 0.55 / 58, 0.22, 1 / 3000, 0.001, 1.0, 0.008];
const PLANET_KM = 3000;

const SUN_DIR = V3(-0.955, 0.075, -0.285).normalize();          // dusk sun as seen on the blue world
const P4 = V3(0, -3.5 * 3.5 / 6000, -3.5);                        // city centre (sea level, on the curve), in coast km
const P5 = V3(22, 28.3, -34);                                   // the lit window, in city metres
const P6 = V3(0.05, -0.30, -2.80);                              // the marble, in room metres (origin = window)

// ---- galaxy disk frame ----
const GAL_N = V3(0.20, 0.92, 0.33).normalize();
const GAL_TILT = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), GAL_N);
const GAL_BAR = -0.90, GAL_PITCH = 18 * Math.PI / 180, GAL_RB = 18;
function galArmTheta(r, i) { return GAL_BAR + i * Math.PI + Math.log(Math.max(r, GAL_RB * 0.6) / GAL_RB) / Math.tan(GAL_PITCH); }
const GAL_STAR_R = 46;
const GAL_STAR_LOCAL = (() => { const th = galArmTheta(GAL_STAR_R, 0); return V3(Math.cos(th) * GAL_STAR_R, 0.15, Math.sin(th) * GAL_STAR_R); })();

// galaxy rotation: eases to rest once we are deep inside it; wraps while hidden (t = 15)
function galSpin(t) {
  let u = mod(t + 15, 30) - 15;
  if (u > 4) { const x = clamp01((u - 4) / 2); u = 4 + 2 * (x - x * x * x + 0.5 * x * x * x * x); }
  return -0.028 * u;
}
function galQuat(t) { return GAL_TILT.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), galSpin(t))); }

// ---- orbit of the blue world: moving while we watch, at rest as we arrive ----
function blueOrbitAngle(t) {
  const a = 7.0, b = 10.3;
  let I;
  if (t >= b) I = 0;
  else if (t <= a) I = (a - t) + (b - a) * 0.5;
  else { const u = (t - a) / (b - a); I = (b - a) * (0.5 - u + u * u * u - 0.5 * u * u * u * u); }
  return -0.055 * I;
}
const BLUE_ORBIT_R = 8;
function blueWorldPos(t) {
  return V3(-SUN_DIR.x, -SUN_DIR.y, -SUN_DIR.z).multiplyScalar(BLUE_ORBIT_R)
    .applyAxisAngle(V3(0, 1, 0), blueOrbitAngle(mod(t, 30)));
}

function portal(k, t) {
  switch (k) {
    case 0: return V3(0, 0, 0);
    case 1: return GAL_STAR_LOCAL.clone().applyQuaternion(galQuat(t));
    case 2: return blueWorldPos(t);
    case 3: return V3(0, 1, 0);
    case 4: return P4.clone();
    case 5: return P5.clone();
    default: return P6.clone();
  }
}

// ---- log-distance keys [time, distance, rate (e-folds per second)] ----
const ROOM_D0 = 0.8 + P6.length();
const DKEYS = [
  [[-2.5, 38, 0.85], [-1.2, 14, 0.8], [0, 4.8, 1.28], [1.5, 0.95, 1.05]],
  [[1.5, 0.95 / NEST[0], 1.05], [2.8, 82, 0.6], [4.0, 27, 1.2], [5.0, 4.8, 1.9], [6.0, 0.55, 1.7]],
  [[6.0, 58, 1.7], [7.6, 15, 0.65], [9.2, 4.1, 1.1], [10.3, 1.1, 0.9]],
  [[10.3, 1.1 / 0.22, 0.9], [11.6, 2.2, 0.8], [13.0, 0.2, 2.2], [14.0, 0.016, 2.4], [14.6, 11.5 / 3000, 1.9]],
  [[14.6, 11.5, 1.9], [15.5, 4.9, 0.7], [16.5, 3.0, 0.55], [17.8, 1.65, 0.6], [18.9, 0.75, 1.1]],
  [[18.9, 750, 1.1], [20.1, 360, 0.6], [21.3, 85, 1.7], [22.3, 10, 2.4], [23.2, 0.8, 1.8]],
  [[23.2, ROOM_D0, 1.8 * 0.8 / ROOM_D0], [24.1, 2.75, 0.32], [25.6, 1.72, 0.36], [26.6, 0.9, 0.85], [27.5, 38 * 0.008, 0.85]],
];
// The zoom is driven through its RATE: between keys the rate eases from one key
// value to the next, plus a single smooth bump that makes the distances exact.
// The result is C2, never reverses and never stops.
function zoomDist(k, u) {
  const keys = DKEYS[k];
  let i = 0;
  while (i < keys.length - 2 && u >= keys[i + 1][0]) i++;
  const [t0, d0, v0] = keys[i], [t1, d1, v1] = keys[i + 1];
  const h = t1 - t0, s = clamp01((u - t0) / h);
  const total = Math.log(d0 / d1);
  const B = 2 * (total / h - (v0 + v1) / 2);
  const intS = s * s * s - 0.5 * s * s * s * s;                       // integral of smoothstep
  const bump = 0.5 * s - Math.sin(TAU * s) / (4 * Math.PI);           // integral of sin^2
  return d0 * Math.exp(-h * (v0 * s + (v1 - v0) * intS + B * bump));
}
function segOf(t) {
  const u = mod(t, 30);
  if (u >= 27.5 || u < 1.5) return 0;
  for (let k = 1; k <= 6; k++) if (u >= HAND[k] && u < HAND[k + 1]) return k;
  return 0;
}
function segTime(k, t) { const u = mod(t, 30); return (k === 0 && u >= 15) ? u - 30 : u; }

// ---- orientation keys [t, azimuth, elevation, roll, frameX, frameY, fov] ----
const ROOM_AZ = Math.atan2(-P6.x, -P6.z) * 180 / Math.PI;
const ROOM_EL = Math.asin(-P6.y / P6.length()) * 180 / Math.PI;
const OKEYS = [
  [0.0, 2, 13.0, 0.0, 0, 0.010, 38],
  [1.5, -4, 20, -3.0, 0, 0, 45],
  [3.2, -15, 34, -6.0, 0, 0, 46],
  [4.8, -17, 31, -3.0, 0, 0, 43],
  [6.0, -12, 27, 0.5, 0, 0, 41],
  [8.0, 2, 21, 4.5, 0.02, 0.01, 40],
  [10.3, 14, 40, 2.0, 0, 0, 39],
  [12.0, 22, 47, -2.5, 0, 0, 39],
  [13.5, 19, 45, -4.0, 0, 0, 40],
  [14.6, 12, 36, -2.0, 0, 0.01, 42],
  [16.5, -5, 16.5, 3.0, 0, 0.05, 42],
  [18.9, -19, 19, 1.0, 0, 0.05, 41],
  [20.4, -20, 15.5, -2.0, 0, 0.04, 40],
  [22.1, -9, 8.5, -1.0, 0, 0.005, 42],
  [23.2, ROOM_AZ, ROOM_EL, 0.0, 0, 0, 46],
  [24.8, 3.5, 9.5, 2.2, 0, 0, 47],
  [26.2, 1.5, 11.0, 2.6, 0, 0, 43],
  [27.5, -0.5, 12.0, 1.5, 0, 0.004, 39],
  [28.8, 0.5, 12.6, 0.7, 0, 0.008, 38],
];
function orientAt(t) {
  const u = mod(t, 30), n = OKEYS.length;
  let i = 0;
  while (i < n - 1 && u >= OKEYS[i + 1][0]) i++;
  const key = j => { const m = mod(j, n), k = OKEYS[m]; return { t: k[0] + Math.floor(j / n) * 30, v: k }; };
  const a = key(i - 1), b = key(i), c = key(i + 1), d = key(i + 2);
  const h = c.t - b.t, s = (u - b.t) / h, s2 = s * s, s3 = s2 * s;
  const out = [];
  for (let c2 = 1; c2 <= 6; c2++) {
    const m1 = (c.v[c2] - a.v[c2]) / (c.t - a.t), m2 = (d.v[c2] - b.v[c2]) / (d.t - b.t);
    out.push((2 * s3 - 3 * s2 + 1) * b.v[c2] + (s3 - 2 * s2 + s) * h * m1 + (-2 * s3 + 3 * s2) * c.v[c2] + (s3 - s2) * h * m2);
  }
  return out; // az, el, roll, fx, fy, fov
}

// how the aim converges on the next world: [e-folds, sharpness]
const ZP = [null, [1.45, 2.2], [1.35, 2.0], [1.35, 2.0], [1.5, 2.0], [1.6, 2.0], null];
function cameraAt(t) {
  const k = segOf(t), u = segTime(k, t);
  const d = zoomDist(k, u);
  const [az, el, roll, fx, fy, fov] = orientAt(t);
  const A = az * Math.PI / 180, E = el * Math.PI / 180;
  const dir = V3(Math.cos(E) * Math.sin(A), Math.sin(E), Math.cos(E) * Math.cos(A));
  let z;
  if (k === 6) z = P6.clone();
  else if (k === 0) z = V3(0, 0, 0);
  else {
    const x = Math.max(0, Math.log(DKEYS[k][0][1] / d));
    const end = HAND[k + 1];
    const c = Math.exp(-Math.pow(x / ZP[k][0], ZP[k][1])) * (1 - smoother(end - 1.25, end - 0.02, u));
    z = portal(k, mod(t, 30)).multiplyScalar(1 - c);
  }
  const pos = z.clone().addScaledVector(dir, d);
  const m = new THREE.Matrix4().lookAt(dir, V3(0, 0, 0), V3(0, 1, 0));
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  const right = V3(1, 0, 0).applyQuaternion(q), up = V3(0, 1, 0).applyQuaternion(q);
  const look = dir.clone().multiplyScalar(-1).addScaledVector(right, fx).addScaledVector(up, fy).normalize();
  const m2 = new THREE.Matrix4().lookAt(V3(0, 0, 0), look, V3(0, 1, 0));
  q.setFromRotationMatrix(m2);
  q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), roll * Math.PI / 180));
  return { k, t: mod(t, 30), u, d, pos, quat: q, fov, dir, z };
}

// Camera position and unit scale expressed in world j. `scale` = length of one
// world-j unit measured in active-world units.
function inWorld(cam, j) {
  const p = cam.pos.clone();
  let k = cam.k, scale = 1;
  let up = mod(j - k, 7);                 // steps toward children
  if (up <= 3) {
    while (up-- > 0) { p.sub(portal(k, cam.t)).divideScalar(NEST[k]); scale *= NEST[k]; k = (k + 1) % 7; }
  } else {
    let down = 7 - up;                    // steps toward parents
    while (down-- > 0) { const pk = (k + 6) % 7; p.multiplyScalar(NEST[pk]).add(portal(pk, cam.t)); scale /= NEST[pk]; k = pk; }
  }
  return { pos: p, scale };
}

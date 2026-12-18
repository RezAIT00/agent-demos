import * as THREE from 'three';

// Frozen master trajectory for ABYSSAL EXPRESS (45.0 s, ~5,400 m total).
// Coordinate system: meters, Y is up. Ocean surface is strictly at Y = 0.
// Train travels monotonically from s = 0.00 -> 1.00 along +Z (curving gracefully in X and Y).

export const DURATION = 45.0;
export const TUNNEL_RADIUS = 7.2; // inner clear radius of glass tunnel in meters

export const ZONES = {
  coral:     { s0: 0.00, s1: 0.19, t0: 0.0,  t1: 8.5,  label: 'Coral Reef & Sunken Armada' },
  kelp:      { s0: 0.19, s1: 0.37, t0: 8.5,  t1: 16.5, label: 'Kelp Cathedral & Whale Pod' },
  vents:     { s0: 0.37, s1: 0.56, t0: 16.5, t1: 25.0, label: 'Hydrothermal Vent Megacity' },
  leviathan: { s0: 0.56, s1: 0.74, t0: 25.0, t1: 33.5, label: 'Bioluminescent Leviathan Trench' },
  breach:    { s0: 0.74, s1: 0.85, t0: 33.5, t1: 38.8, label: 'Spiral Ascent & Ocean Breach' },
  harbor:    { s0: 0.85, s1: 1.00, t0: 38.8, t1: 45.0, label: 'Golden Sunset Sky-Bridge & Harbor' }
};

// Control points (meters): ocean surface at Y = 0, plunges to Y = -350 m,
// spirals upward cleanly through Y = 0 near s ~= 0.825 (t ~= 37.5 s),
// then levels out onto the elevated sunset sky viaduct at Y = +46..+54 m.
const CONTROL_POINTS = [
  // Zone 1: Coral Reef & Sunken Armada (s ~ 0.00 .. 0.19)
  new THREE.Vector3(   0,  -26,    0),
  new THREE.Vector3(  38,  -40,  340),
  new THREE.Vector3(  95,  -66,  690),
  new THREE.Vector3(  40,  -98, 1040),

  // Zone 2: Kelp Cathedral & Whale Pod (s ~ 0.19 .. 0.37)
  new THREE.Vector3( -65, -135, 1390),
  new THREE.Vector3(-120, -170, 1740),
  new THREE.Vector3( -35, -205, 2090),

  // Zone 3: Hydrothermal Vent Megacity (s ~ 0.37 .. 0.56)
  new THREE.Vector3( 110, -248, 2440),
  new THREE.Vector3( 165, -295, 2790),
  new THREE.Vector3(  65, -330, 3140),

  // Zone 4: Bioluminescent Leviathan Trench (s ~ 0.56 .. 0.74)
  new THREE.Vector3( -95, -352, 3490),
  new THREE.Vector3(-165, -345, 3840),
  new THREE.Vector3( -70, -285, 4170),

  // Zone 5: Spiral Ascent & Ocean Breach (s ~ 0.74 .. 0.85)
  new THREE.Vector3(  95, -175, 4440),
  new THREE.Vector3( 150,  -55, 4660),
  new THREE.Vector3(  85,   22, 4870), // breaches Y = 0 between previous & this point (~s = 0.825)

  // Zone 6: Golden Sunset Sky-Bridge & Harbor (s ~ 0.85 .. 1.00)
  new THREE.Vector3(  15,   46, 5140),
  new THREE.Vector3( -20,   52, 5480),
  new THREE.Vector3( -10,   54, 5860)
];

export const TRACK_CURVE = new THREE.CatmullRomCurve3(CONTROL_POINTS, false, 'centripetal', 0.5);
export const TRACK_LENGTH = TRACK_CURVE.getLength();

// Precompute breach s where Y crosses 0 upward
function findBreachS() {
  let lo = 0.75, hi = 0.88;
  for (let i = 0; i < 32; i++) {
    const mid = 0.5 * (lo + hi);
    if (TRACK_CURVE.getPointAt(mid).y < 0) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

export const BREACH_S = findBreachS();
export const BREACH_POINT = TRACK_CURVE.getPointAt(BREACH_S);
export const BREACH_TIME = 37.5; // exact second when train nose punches Y = 0

// Monotonic smooth s(t) mapping t in [0, 45] -> s in [0.02, 0.975]
// Guarantees trainS(BREACH_TIME) === BREACH_S and strong speed feel throughout.
export function trainS(t) {
  const tc = Math.max(0, Math.min(DURATION, t));
  const u = tc / DURATION;
  // Piecewise smooth speed curve: fast steady dive, slight tense slow in Leviathan core,
  // powerful surge into breach at t=37.5, sweeping glide on sky-bridge.
  const knots = [
    [0.0,  0.020],
    [8.5,  0.190],
    [16.5, 0.370],
    [25.0, 0.560],
    [33.5, 0.735],
    [37.5, BREACH_S],
    [40.5, 0.895],
    [45.0, 0.975]
  ];
  for (let i = 0; i < knots.length - 1; i++) {
    const [t0, s0] = knots[i];
    const [t1, s1] = knots[i + 1];
    if (tc <= t1 || i === knots.length - 2) {
      const f = Math.max(0, Math.min(1, (tc - t0) / Math.max(1e-6, t1 - t0)));
      // Mild cubic ease only at endpoints; mostly linear high-speed flow
      const s = s0 + (s1 - s0) * f;
      return Math.max(0.001, Math.min(0.999, s));
    }
  }
  return 0.975;
}

export function getZoneAtS(s) {
  for (const [key, z] of Object.entries(ZONES)) {
    if (s >= z.s0 && s <= z.s1) return key;
  }
  return s < 0 ? 'coral' : 'harbor';
}

// Right-handed Frenet-like up-stabilized frame at normalized arc parameter s in [0, 1].
// Returns { s, pos, tangent, right, up, depth, zone, quaternion }
// Local convention on the track: +Z = forward (tangent), +Y = up, +X = right.
export function getFrame(s) {
  const sc = Math.max(0.0001, Math.min(0.9999, s));
  const pos = TRACK_CURVE.getPointAt(sc);
  const tangent = TRACK_CURVE.getTangentAt(sc).normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(worldUp, tangent);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  else right.normalize();
  const up = new THREE.Vector3().crossVectors(tangent, right).normalize();

  // Gentle banking into horizontal turns for thrilling train feel
  const ds = 0.003;
  const tPrev = TRACK_CURVE.getTangentAt(Math.max(0.0001, sc - ds));
  const tNext = TRACK_CURVE.getTangentAt(Math.min(0.9999, sc + ds));
  const turnVec = new THREE.Vector3().subVectors(tNext, tPrev);
  const bankAngle = THREE.MathUtils.clamp(-turnVec.dot(right) * 1.4, -0.22, 0.22);
  const bankQ = new THREE.Quaternion().setFromAxisAngle(tangent, bankAngle);
  right.applyQuaternion(bankQ).normalize();
  up.applyQuaternion(bankQ).normalize();

  const m = new THREE.Matrix4().makeBasis(right, up, tangent);
  const quaternion = new THREE.Quaternion().setFromRotationMatrix(m);

  return {
    s: sc,
    pos,
    tangent,
    right,
    up,
    depth: Math.max(0, -pos.y),
    zone: getZoneAtS(sc),
    quaternion
  };
}

// Helper: convert track-relative offset (s, rightOffset, upOffset) to world Vector3
export function trackPoint(s, rightOffset = 0, upOffset = 0) {
  const f = getFrame(s);
  return f.pos.clone()
    .addScaledVector(f.right, rightOffset)
    .addScaledVector(f.up, upOffset);
}

// Deterministic seeded PRNG (Mulberry32) shared across modules
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

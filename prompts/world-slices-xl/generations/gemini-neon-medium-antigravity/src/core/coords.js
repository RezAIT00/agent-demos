/**
 * Coordinate Conventions, Breathing Math, World <-> Wedge-Local Transforms,
 * and Shared Collider Registry.
 */

export const NUM_WEDGES = 8;
export const WEDGE_SPAN_ANGLE = Math.PI / 4; // 45 deg
export const WEDGE_HALF_ANGLE = Math.PI / 8; // 22.5 deg (phi in [-pi/8, +pi/8])

export const R_INNER_LOCAL = 25;
export const R_OUTER_LOCAL = 2200;
export const SLAB_BOTTOM = -560;
export const SLAB_TOP_MAX = 400;

export const D_MIN = 50;
export const D_MAX = 118;
export const BREATH_PERIOD = 50;
export const BREATH_PHASE = -23;

export const COUNTRY_NAMES = [
  'Japan',
  'Egypt',
  'Iceland',
  'Brazil',
  'United States',
  'India',
  'Australia',
  'Kenya',
];

export const COUNTRY_COLORS = [
  0xd64550, // Japan (crimson torii / sakura accent)
  0xd9a85e, // Egypt (limestone gold)
  0x4f8a9c, // Iceland (glacial blue-slate)
  0x2e9e68, // Brazil (emerald forest / sea)
  0xc85d38, // United States (red canyon)
  0xe3a84f, // India (saffron / marigold)
  0xb84c2a, // Australia (uluru ochre)
  0xc99c42, // Kenya (savannah gold)
];

const TWO_PI = Math.PI * 2;
const SIN_HALF_WEDGE = Math.sin(WEDGE_HALF_ANGLE);

/**
 * Breathing displacement D(t) in [D_MIN, D_MAX] over a 50-second cycle.
 * Matches SPEC.md §2.3:
 *   breath(t) = 0.5 * (1 - cos(2*pi*(t - 23)/50))
 */
export function getBreathingOffset(t = 0) {
  const breath = 0.5 * (1 - Math.cos((TWO_PI * (t + BREATH_PHASE)) / BREATH_PERIOD));
  return D_MIN + (D_MAX - D_MIN) * breath;
}

/**
 * Perpendicular gap width between adjacent parallel radial cut faces at time t.
 * Minimum = 38.3 m (D=50), Maximum = 90.3 m (D=118).
 */
export function getGapWidth(t = 0) {
  return 2 * D_MIN * SIN_HALF_WEDGE + 2 * (getBreathingOffset(t) - D_MIN) * SIN_HALF_WEDGE;
}

/**
 * Center azimuth angle theta_center(i) in radians, increasing clockwise from -Z (North = 0).
 */
export function getWedgeAngle(i) {
  const idx = ((i % NUM_WEDGES) + NUM_WEDGES) % NUM_WEDGES;
  return (idx + 0.5) * WEDGE_SPAN_ANGLE;
}

/**
 * Convert canonical wedge-local polar (r, phi) to Cartesian (xLocal, zLocal).
 * -Z_local points outward toward the rim, +X_local points clockwise (phi > 0).
 */
export function polarToLocal(r, phi, out = null) {
  const x = r * Math.sin(phi);
  const z = -r * Math.cos(phi);
  if (out) {
    out.x = x;
    out.z = z;
    return out;
  }
  return { x, z };
}

/**
 * Convert canonical wedge-local (xLocal, zLocal) to polar { r, phi }.
 */
export function localToPolar(xLocal, zLocal) {
  const r = Math.hypot(xLocal, -zLocal);
  const phi = Math.atan2(xLocal, -zLocal);
  return { r, phi };
}

/**
 * Transform a point from wedge i's canonical local space into world space at time t.
 * Root transform:
 *   pos = (sin(theta) * D(t), 0, -cos(theta) * D(t))
 *   rotY = -theta
 * Rotation around Y by -theta:
 *   wx = dx + lx * cos(theta) - lz * sin(theta)
 *   wy = ly
 *   wz = dz + lx * sin(theta) + lz * cos(theta)
 */
export function wedgeLocalToWorld(i, localVec3, t = 0, outVec3 = null) {
  const theta = getWedgeAngle(i);
  const d = getBreathingOffset(t);
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  const lx = localVec3.x;
  const ly = localVec3.y || 0;
  const lz = localVec3.z;

  const wx = sinT * d + lx * cosT - lz * sinT;
  const wy = ly;
  const wz = -cosT * d + lx * sinT + lz * cosT;

  if (outVec3) {
    outVec3.x = wx;
    outVec3.y = wy;
    outVec3.z = wz;
    return outVec3;
  }
  return { x: wx, y: wy, z: wz };
}

/**
 * Transform a world-space point into wedge i's canonical local space at time t.
 * Inverse rotation by +theta:
 *   lx =  dx * cos(theta) + dz * sin(theta)
 *   lz = -dx * sin(theta) + dz * cos(theta)
 */
export function worldToWedgeLocal(i, worldVec3, t = 0, outVec3 = null) {
  const theta = getWedgeAngle(i);
  const d = getBreathingOffset(t);
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  const dx = worldVec3.x - sinT * d;
  const dy = worldVec3.y || 0;
  const dz = worldVec3.z + cosT * d;

  const lx = dx * cosT + dz * sinT;
  const ly = dy;
  const lz = -dx * sinT + dz * cosT;

  if (outVec3) {
    outVec3.x = lx;
    outVec3.y = ly;
    outVec3.z = lz;
    return outVec3;
  }
  return { x: lx, y: ly, z: lz };
}

/**
 * Determine which wedge (or inter-wedge gap) a world position lies in at time t.
 * Returns { wedgeIdx, r, phi, xLocal, zLocal, inSolid, gapDist }.
 * - inSolid: true if inside wedge i's [R_INNER_LOCAL, R_OUTER_LOCAL] x [-pi/8, +pi/8]
 * - gapDist: perpendicular distance inside (> 0) or outside (< 0) the nearest cut boundary
 */
export function findWedgeAtWorldPos(worldVec3, t = 0) {
  const tmp = { x: 0, y: 0, z: 0 };
  let bestIdx = 0;
  let bestScore = -Infinity;
  let bestData = null;

  for (let i = 0; i < NUM_WEDGES; i++) {
    worldToWedgeLocal(i, worldVec3, t, tmp);
    const r = Math.hypot(tmp.x, -tmp.z);
    const phi = Math.atan2(tmp.x, -tmp.z);

    // Perpendicular signed distance from radial boundaries phi = +-pi/8
    // Positive = inside the wedge angular sector, Negative = outside in the gap
    const angleMargin = WEDGE_HALF_ANGLE - Math.abs(phi);
    const radialDistSide = r * Math.sin(angleMargin);
    const radialDistInner = r - R_INNER_LOCAL;
    const radialDistOuter = R_OUTER_LOCAL - r;
    const signedDist = Math.min(radialDistSide, radialDistInner, radialDistOuter);

    const inSolid =
      Math.abs(phi) <= WEDGE_HALF_ANGLE &&
      r >= R_INNER_LOCAL &&
      r <= R_OUTER_LOCAL;

    if (inSolid) {
      return {
        wedgeIdx: i,
        r,
        phi,
        xLocal: tmp.x,
        zLocal: tmp.z,
        inSolid: true,
        gapDist: signedDist,
      };
    }

    if (signedDist > bestScore) {
      bestScore = signedDist;
      bestIdx = i;
      bestData = {
        wedgeIdx: i,
        r,
        phi,
        xLocal: tmp.x,
        zLocal: tmp.z,
        inSolid: false,
        gapDist: signedDist,
      };
    }
  }

  return bestData || {
    wedgeIdx: bestIdx,
    r: 0,
    phi: 0,
    xLocal: 0,
    zLocal: 0,
    inSolid: false,
    gapDist: -Infinity,
  };
}

/**
 * Clamp local coordinates (xLocal, zLocal) strictly inside wedge polar bounds
 * with optional angular/radial margins.
 */
export function clampToWedge(xLocal, zLocal, rMargin = 0, phiMargin = 0, out = null) {
  const rMin = R_INNER_LOCAL + rMargin;
  const rMax = Math.max(rMin, R_OUTER_LOCAL - rMargin);
  const phiMax = Math.max(0.001, WEDGE_HALF_ANGLE - phiMargin);

  let r = Math.hypot(xLocal, -zLocal);
  let phi = Math.atan2(xLocal, -zLocal);

  if (r < rMin) r = rMin;
  if (r > rMax) r = rMax;
  if (phi < -phiMax) phi = -phiMax;
  if (phi > phiMax) phi = phiMax;

  return polarToLocal(r, phi, out);
}

// ---------------------------------------------------------------------------
// Shared Collider Registry (M1 <-> M3 <-> M4 <-> M5)
// ---------------------------------------------------------------------------

const _collidersByWedge = Array.from({ length: NUM_WEDGES }, () => []);

/**
 * Register a solid building/landmark collider volume in wedge-local coordinates.
 * desc: {
 *   wedgeIdx: number (0..7),
 *   type: 'box' | 'cylinder' | 'sphere',
 *   min?: { x, y, z }, max?: { x, y, z },       // for 'box'
 *   center?: { x, y, z }, radius?: number, height?: number // for 'cylinder' | 'sphere'
 *   tag?: string
 * }
 */
export function registerCollider(desc) {
  if (!desc || typeof desc.wedgeIdx !== 'number') return null;
  const idx = desc.wedgeIdx;
  if (idx < 0 || idx >= NUM_WEDGES) return null;
  const entry = { ...desc };
  _collidersByWedge[idx].push(entry);
  return entry;
}

export function getCollidersForWedge(wedgeIdx) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES) return [];
  return _collidersByWedge[wedgeIdx];
}

export function getAllColliders() {
  return _collidersByWedge;
}

export function clearColliders() {
  for (let i = 0; i < NUM_WEDGES; i++) {
    _collidersByWedge[i].length = 0;
  }
}

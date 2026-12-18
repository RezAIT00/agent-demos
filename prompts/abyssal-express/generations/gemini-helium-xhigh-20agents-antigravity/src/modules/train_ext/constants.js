// Shared envelope & car-layout constants for ABYSSAL EXPRESS exterior (AE-01).
// Strictly respects CONTRACT.md:
//   TUNNEL_RADIUS = 7.2 m
//   up (local Y)  in [-4.2, +0.8] m
//   half-width (|X|) <= 2.3 m
//   s extent within [trainS(t) - 0.022, trainS(t) + 0.004]

export const CAR_COUNT = 5;

// Longitudinal dimensions in car-local Z (+Z = forward along tangent)
export const BODY_HALF_LEN = 11.0;        // Standard bulkhead-to-bulkhead = 22.0 m
export const BELLOWS_GAP = 1.6;           // Articulated flexible coupler gap between cars
export const CAR_SPACING_M = BODY_HALF_LEN * 2 + BELLOWS_GAP; // 23.6 m center-to-center

export const LEAD_BODY_FRONT_Z = 5.2;     // Full glass dome transitions to cockpit canopy
export const LEAD_NOSE_TIP_Z = 16.0;      // Matches world/index.js default trainNose (+16 m)
export const TAIL_BODY_REAR_Z = -5.2;     // Rear dome transitions to ducktail cone
export const TAIL_TIP_Z = -16.0;          // Symmetric aerodynamic tail tip

// Cross-section vertical envelope (local Y = track frame "up")
export const Y_SKIRT_BOTTOM = -4.16;      // Strict >= -4.20 m clearance above guideway
export const Y_BELLY = -3.72;             // Carbon underbody floor tub bottom
export const Y_CHASSIS_SEAM = -2.84;      // Carbon-to-titanium lower crease
export const Y_BELT_BASE = -1.78;         // Window sill beltline
export const Y_CROWN_GLASS = 0.56;        // Panoramic tinted-glass dome apex
export const Y_CROWN_SPINE = 0.74;        // Dorsal titanium spine & antennas (<= +0.80 m)

// Cross-section half-width envelope (local X = track frame "right")
export const HW_BELLY = 1.48;
export const HW_CHASSIS = 2.04;
export const HW_WAIST_MAX = 2.10;         // Primary hull widest contour
export const HW_BELT = 1.98;
export const HW_SKIRT_OUTER = 2.20;       // Maglev induction skirts
export const HW_FIN_MAX = 2.28;           // Hydrodynamic strakes & winglets (<= 2.30 m)

// Car-by-car metadata (car 0 = lead, car 4 = tail)
export const CARS_SPEC = [
  { index: 0, role: 'lead',   label: 'CAR 01', code: 'AE-01', frontZ: LEAD_NOSE_TIP_Z, rearZ: -BODY_HALF_LEN, distBehind: 0 * CAR_SPACING_M },
  { index: 1, role: 'middle', label: 'CAR 02', code: 'AE-02', frontZ: BODY_HALF_LEN,   rearZ: -BODY_HALF_LEN, distBehind: 1 * CAR_SPACING_M },
  { index: 2, role: 'middle', label: 'CAR 03', code: 'AE-03', frontZ: BODY_HALF_LEN,   rearZ: -BODY_HALF_LEN, distBehind: 2 * CAR_SPACING_M },
  { index: 3, role: 'middle', label: 'CAR 04', code: 'AE-04', frontZ: BODY_HALF_LEN,   rearZ: -BODY_HALF_LEN, distBehind: 3 * CAR_SPACING_M },
  { index: 4, role: 'tail',   label: 'CAR 05', code: 'AE-05', frontZ: BODY_HALF_LEN,   rearZ: TAIL_TIP_Z,     distBehind: 4 * CAR_SPACING_M }
];

// Beltline subtle aerodynamic dip along mid-car window bay (z normalized in [-1, 1])
export function beltYAtZ(z, zRear, zFront) {
  const span = Math.max(0.01, zFront - zRear);
  const u = Math.max(0, Math.min(1, (z - zRear) / span));
  // Smooth arch dipping lower in passenger viewing bay (-1.86) and rising to -1.56 near ends
  const endRise = Math.pow(Math.abs(u * 2 - 1), 3.0);
  return -1.86 + 0.28 * endRise;
}

// Fast deterministic arc-length lookup on track.TRACK_CURVE to convert meters <-> s accurately
export function createArcTable(track, samples = 2048) {
  const curve = track.TRACK_CURVE;
  const totalLen = track.TRACK_LENGTH || curve.getLength();
  const sArr = new Float64Array(samples + 1);
  const lArr = new Float64Array(samples + 1);
  let prev = curve.getPointAt(0);
  let acc = 0;
  sArr[0] = 0;
  lArr[0] = 0;
  for (let i = 1; i <= samples; i++) {
    const s = i / samples;
    const p = curve.getPointAt(s);
    acc += p.distanceTo(prev);
    sArr[i] = s;
    lArr[i] = acc;
    prev = p;
  }

  function sToMeters(s) {
    const sc = Math.max(0, Math.min(1, s));
    const f = sc * samples;
    const i0 = Math.min(samples - 1, Math.floor(f));
    const frac = f - i0;
    return lArr[i0] + (lArr[i0 + 1] - lArr[i0]) * frac;
  }

  function metersToS(m) {
    const mc = Math.max(0, Math.min(acc, m));
    let lo = 0;
    let hi = samples;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (lArr[mid] <= mc) lo = mid;
      else hi = mid;
    }
    const seg = Math.max(1e-9, lArr[lo + 1] - lArr[lo]);
    const frac = (mc - lArr[lo]) / seg;
    return Math.max(0.0001, Math.min(0.9999, sArr[lo] + (sArr[lo + 1] - sArr[lo]) * frac));
  }

  function offsetS(sBase, deltaMeters) {
    return metersToS(sToMeters(sBase) + deltaMeters);
  }

  return { totalLen, sToMeters, metersToS, offsetS };
}

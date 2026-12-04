// ---- layout.js : single source of truth for the calibre (millimetres, Z up) ----
// 12 o'clock = +Y, 3 o'clock (crown) = +X.  The movement is viewed from +Z.
import { PI, DEG, polar } from './math.js';

// ---- going train -----------------------------------------------------------
export const M1 = 0.172;     // barrel -> centre pinion
export const M2 = 0.148;     // centre wheel -> third pinion
export const M3 = 0.16;      // third wheel -> tourbillon drive pinion
export const Z_BARREL = 96, Z_CPIN = 12, Z_CWHEEL = 80, Z_TPIN = 10, Z_TWHEEL = 75, Z_CAGEPIN = 10;
export const Z_FIXED = 72, Z_ESCPIN = 6, Z_ESCAPE = 15;

export const A1 = M1 * (Z_BARREL + Z_CPIN) / 2;   // 9.18
export const A2 = M2 * (Z_CWHEEL + Z_TPIN) / 2;   // 7.65
export const A3 = M3 * (Z_TWHEEL + Z_CAGEPIN) / 2; // 7.225

export const CENTRE = [0, 0];
export const BARREL = polar(A1, 40 * DEG);
export const TOURB = [0, -9.8];                   // tourbillon axis
// third wheel axis: distance A2 from centre, A3 from tourbillon, on the left
export const THIRD = (() => {
  const d = -TOURB[1];
  const y = (A3 * A3 - A2 * A2 - d * d) / (2 * d);
  return [-Math.sqrt(A2 * A2 - y * y), y];
})();

// ---- escapement (cage coordinates: balance at origin, escape on +X) --------
export const R_LOCK = 1.50;                       // escape wheel locking-corner radius
export const R_HEEL = 1.534;                      // club-tooth heel radius
export const D_EP = R_LOCK / Math.cos(30 * DEG);  // escape arbor - pallet arbor
export const D_BP = 3.38;                         // balance - pallet arbor
export const R_PIN = 0.1693 * D_BP;               // impulse pin radius on the roller
export const FORK_L = D_BP - R_PIN;
export const BAL_AX = [0, 0];
export const PAL_AX = [D_BP, 0];
export const ESC_AX = [D_BP + D_EP, 0];
export const A4 = D_BP + D_EP;                    // fixed wheel / escape pinion centres
export const M4 = 2 * A4 / (Z_FIXED + Z_ESCPIN);
export const BANK = 5.0 * DEG;                    // lever banking angle (each side)
export const LIFT_HALF = 26.0 * DEG;              // half the balance lift angle (52 deg total)

export const CAGE_R = 6.95;
export const BAL_R = 4.55;                        // balance rim outer radius
export const PILLAR_R = 6.28;
export const PILLAR_ANG = [118 * DEG, -62 * DEG];

// ---- winding ----------------------------------------------------------------
export const Z_RATCHET = 45, Z_INTW = 28, Z_CROWNW = 36, Z_WINDPIN = 9;
export const M_RAT = 0.132;
export const CROWNW = [13.37, 0];                 // crown wheel on the stem line
// intermediate winding wheel: meshes the crown wheel and the ratchet
export const INTW = (() => {
  const a = M_RAT * (Z_RATCHET + Z_INTW) / 2, b = M_RAT * (Z_CROWNW + Z_INTW) / 2;
  const dx = CROWNW[0] - BARREL[0], dy = CROWNW[1] - BARREL[1], d = Math.hypot(dx, dy);
  const p = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(a * a - p * p);
  return [BARREL[0] + (p * dx - h * dy) / d, BARREL[1] + (p * dy + h * dx) / d];
})();
export const STEM_Z = 0.40;

// ---- motion works -----------------------------------------------------------
export const Z_CANNON = 12, Z_MINW = 36, Z_MINPIN = 10, Z_HOURW = 40, Z_SETW = 24;
export const MW_A = 0.125;
export const MW_C = MW_A * (Z_CANNON + Z_MINW) / 2;        // 3.0
export const MW_B = 2 * MW_C / (Z_MINPIN + Z_HOURW);       // 0.12 : same centre distance
export const MINW = polar(MW_C, -8 * DEG);
export const SETW1 = (() => polar(MW_A * (Z_MINW + Z_SETW) / 2, -22 * DEG, MINW))();
export const SETW2 = (() => polar(MW_A * Z_SETW, -45 * DEG, SETW1))();

// ---- plate -------------------------------------------------------------------
export const PLATE_R = 18.4;
export const PLATE_Z0 = -3.0, PLATE_Z1 = 0.0;
export const FLOOR1 = -0.75;   // shallow sinks (wheels)
export const FLOOR2 = -2.55;   // deep sinks (barrel)

export const Z = {
  barrelTeeth: [-2.35, -1.95],
  barrelDrum: [-2.40, -0.80],
  centreWheel: [-0.68, -0.48],   // also third pinion
  thirdWheel: [-0.36, -0.14],    // also tourbillon drive pinion
  fixedWheel: [0.32, 0.56],      // also escape pinion
  bridge: [0.05, 0.90],
  ratchet: [0.95, 1.22],
  cannon: [1.00, 1.36],
  minuteWheel: [1.05, 1.30],
  minutePinion: [1.36, 1.74],
  hourWheel: [1.44, 1.68],
  lowerCock: [0.05, 0.25],
  carriage: [1.20, 1.45],
  safety: [1.50, 1.64],
  escLevel: [1.74, 1.88],
  roller: [1.97, 2.09],
  cocks: [2.12, 2.34],
  balance: [2.80, 3.12],
  hairspring: 3.46,
  balBridge: [3.95, 4.40],
  pointer: [4.70, 4.80],
  dial: [4.62, 5.02],
  index: [5.02, 5.30],
  hourHand: [5.40, 5.52],
  minuteHand: [5.64, 5.76],
};

export const DIAL_R = 17.9;
export const APERTURE_R = 7.38;

export const CASE_IN = 18.6;
export const CASE_OUT = 21.4;
export const CASEBACK_Z = -5.4;
export const SURFACE_Z = -5.4;

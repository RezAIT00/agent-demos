// Global dimensions of the disc world. All units are metres.
export const R_OUTER = 2200;                 // local radius of each wedge (disc is ~4.5 km across)
export const R_TIP = 24;                     // truncated tip radius (opens the central core hole)
export const HALF_ANGLE = Math.PI / 8;       // 22.5 degrees
export const TAN_HALF = Math.tan(HALF_ANGLE);
export const SIN_HALF = Math.sin(HALF_ANGLE);
export const THICKNESS = 600;

// disc-space height grid
export const GRID_N = 4096;
export const GRID_SIZE = 4480;
export const GRID_ORIGIN = -GRID_SIZE / 2;
export const GRID_STEP = GRID_SIZE / GRID_N;

export const COUNTRIES = ['Japan', 'Egypt', 'Iceland', 'Brazil', 'United States', 'India', 'Australia', 'Kenya'];

// wedge i: bearing from north (-Z) clockwise
export const bearing = (i) => i * Math.PI / 4;
export const rotY = (i) => Math.PI / 2 - bearing(i);

// gap breathing: 50 s period; minimum near t=28 and t=78, so the finale opens up
export const GAP_MIN = 40;
export const GAP_MAX = 90;
export function gapAt(t) {
  const mid = (GAP_MIN + GAP_MAX) / 2, amp = (GAP_MAX - GAP_MIN) / 2;
  return mid - amp * Math.cos(2 * Math.PI * (t - 78) / 50);
}
export function offsetAt(t) {                 // radial displacement of each wedge
  return gapAt(t) / (2 * SIN_HALF);
}

// golden-hour sun
export const SUN_BEARING = 292 * Math.PI / 180;
export const SUN_ELEVATION = 18.5 * Math.PI / 180;
export const SUN_DIR = [
  Math.sin(SUN_BEARING) * Math.cos(SUN_ELEVATION),
  Math.sin(SUN_ELEVATION),
  -Math.cos(SUN_BEARING) * Math.cos(SUN_ELEVATION),
];

export const CORE_POS = [0, -330, 0];
export const CLOUD_Y = -1500;

export const FLIGHT_SECONDS = 100;

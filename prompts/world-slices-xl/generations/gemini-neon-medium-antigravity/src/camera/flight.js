import * as THREE from 'three';
import {
  NUM_WEDGES,
  WEDGE_HALF_ANGLE,
  R_INNER_LOCAL,
  R_OUTER_LOCAL,
  polarToLocal,
  wedgeLocalToWorld,
  worldToWedgeLocal,
  getAllColliders,
  getBreathingOffset,
} from '../core/coords.js';
import { getRenderedMeshHeight, getWaterLevel } from '../terrain/heightfield.js';
import { getUndersideHeight } from '../terrain/cutfaces.js';

export const FLIGHT_DURATION = 100.0;

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const MAX_BANK_RAD = THREE.MathUtils.degToRad(12.0);
const HARD_BANK_RAD = THREE.MathUtils.degToRad(15.0);

// ---------------------------------------------------------------------------
// Waypoint Specification Helpers
// ---------------------------------------------------------------------------

const W = (x, y, z) => ({ type: 'world', x, y, z });
const L = (wedgeIdx, r, phi, y) => ({ type: 'wedge', wedgeIdx, r, phi, y });
const G = (leftWedgeIdx, r, offsetFrac, y) => ({ type: 'gap', leftWedgeIdx, r, offsetFrac, y });

// ---------------------------------------------------------------------------
// 100-Second Continuous Drone Flight Keyframes (SPEC.md §5)
// ---------------------------------------------------------------------------
export const FLIGHT_KEYFRAMES = [
  // 0.0 - 5.5 s: Opening wide overview -> descend toward Japan
  { t: 0.0, seg: 'Opening', pos: W(1650, 1550, -3860), look: W(0, -60, 0) },
  { t: 2.8, seg: 'Opening', pos: W(1480, 920, -2950), look: L(0, 1450, 0.0, 90) },
  { t: 5.2, seg: 'Opening', pos: L(0, 740, -0.14, 160), look: L(0, 1220, -0.02, 32) },

  // 5.5 - 15.5 s: Japan (rice paddies + Shinkansen -> town/torii -> pagoda + Fuji -> CW edge)
  { t: 6.4, seg: 'Japan', pos: L(0, 860, -0.12, 32), look: L(0, 1235, 0.03, 35) },
  { t: 8.6, seg: 'Japan', pos: L(0, 1020, -0.05, 36), look: L(0, 1235, 0.05, 36) },
  { t: 10.6, seg: 'Japan', pos: L(0, 1140, 0.14, 46), look: L(0, 1590, 0.18, 12) },
  { t: 12.2, seg: 'Japan', pos: L(0, 1455, 0.12, 48), look: L(0, 1605, 0.195, 10) },
  { t: 13.7, seg: 'Japan', pos: L(0, 1340, -0.14, 115), look: L(0, 1640, -0.10, 155) },
  { t: 14.7, seg: 'Japan', pos: L(0, 1480, 0.28, 72), look: L(0, 1800, 0.06, 180) },
  { t: 15.35, seg: 'Japan', pos: G(0, 1520, 0.0, 52), look: L(0, 1520, WEDGE_HALF_ANGLE, -20) },

  // 15.5 - 17.5 s: Cut Face #1 (Japan CW phi=+pi/8, r=1520, y=-75 hot-spring pocket)
  { t: 15.85, seg: 'Cut Face #1: Japan Hot Spring', pos: G(0, 1520, -0.12, -60), look: L(0, 1520, WEDGE_HALF_ANGLE, -75) },
  { t: 16.55, seg: 'Cut Face #1: Japan Hot Spring', pos: G(0, 1520, -0.12, -73), look: L(0, 1520, WEDGE_HALF_ANGLE, -75) },
  { t: 17.25, seg: 'Cut Face #1: Japan Hot Spring', pos: G(0, 1500, -0.05, 48), look: L(0, 1520, WEDGE_HALF_ANGLE, 20) },

  // 17.5 - 26.5 s: Egypt (Nile felucca + palms -> village/Sphinx -> Giza Pyramids -> CW edge)
  { t: 18.1, seg: 'Egypt', pos: L(1, 1340, -0.05, 68), look: L(1, 1340, 0.19, 10) },
  { t: 19.2, seg: 'Egypt', pos: L(1, 1320, 0.22, 28), look: L(1, 1480, 0.18, 12) },
  { t: 20.8, seg: 'Egypt', pos: L(1, 1520, 0.21, 26), look: L(1, 1660, 0.06, 48) },
  { t: 22.5, seg: 'Egypt', pos: L(1, 1580, 0.12, 72), look: L(1, 1660, 0.06, 52) },
  { t: 24.2, seg: 'Egypt', pos: L(1, 1540, -0.02, 165), look: L(1, 1780, -0.10, 115) },
  { t: 25.55, seg: 'Egypt', pos: L(1, 1580, 0.26, 75), look: L(1, 1660, 0.15, 35) },
  { t: 26.25, seg: 'Egypt', pos: G(1, 1560, 0.0, 48), look: L(1, 1560, WEDGE_HALF_ANGLE, -20) },

  // 26.5 - 28.5 s: Cut Face #2 (Egypt CW phi=+pi/8, r=1560, y=-65 painted tomb chamber)
  { t: 26.8, seg: 'Cut Face #2: Egypt Painted Tomb', pos: G(1, 1560, -0.06, -58), look: L(1, 1560, WEDGE_HALF_ANGLE, -65) },
  { t: 27.5, seg: 'Cut Face #2: Egypt Painted Tomb', pos: G(1, 1560, -0.08, -64), look: L(1, 1560, WEDGE_HALF_ANGLE, -65) },
  { t: 28.25, seg: 'Cut Face #2: Egypt Painted Tomb', pos: G(1, 1980, 0.0, 36), look: L(1, 1660, WEDGE_HALF_ANGLE, 15) },
  { t: 28.9, seg: 'Cut Face #2: Egypt Painted Tomb', pos: G(1, 2245, 0.0, 40), look: L(2, 2060, 0.14, 16) },

  // 28.5 - 37.5 s: Iceland (black beach surf & puffins -> waterfall & rainbow + erupting geyser -> church/lupins -> glacier)
  { t: 29.7, seg: 'Iceland', pos: L(2, 2235, -0.06, 40), look: L(2, 2040, 0.18, 16) },
  { t: 30.8, seg: 'Iceland', pos: L(2, 2090, 0.14, 34), look: L(2, 2015, 0.20, 16) },
  { t: 31.8, seg: 'Iceland', pos: L(2, 1975, 0.25, 36), look: L(2, 1910, 0.27, 14) },
  { t: 33.0, seg: 'Iceland', pos: L(2, 1465, 0.20, 66), look: L(2, 1360, 0.16, 48) },
  { t: 34.2, seg: 'Iceland', pos: L(2, 1310, 0.08, 110), look: L(2, 1040, -0.04, 48) },
  { t: 35.6, seg: 'Iceland', pos: L(2, 1140, 0.05, 108), look: L(2, 1220, 0.08, 44) },
  { t: 37.0, seg: 'Iceland', pos: L(2, 1640, 0.14, 190), look: L(2, 1780, -0.10, 135) },

  // 37.5 - 46.5 s: Brazil (Copacabana -> favela -> Corcovado Christ + Sugarloaf cable car -> CCW edge)
  { t: 38.3, seg: 'Brazil', pos: L(3, 1980, -0.25, 34), look: L(3, 1840, -0.12, 14) },
  { t: 39.7, seg: 'Brazil', pos: L(3, 1965, -0.06, 34), look: L(3, 1760, -0.14, 24) },
  { t: 40.9, seg: 'Brazil', pos: L(3, 1580, -0.29, 126), look: L(3, 1240, -0.16, 75) },
  { t: 42.0, seg: 'Brazil', pos: L(3, 1310, -0.15, 146), look: L(3, 1420, 0.14, 265) },
  { t: 43.3, seg: 'Brazil', pos: L(3, 1535, 0.05, 292), look: L(3, 1420, 0.14, 276) },
  { t: 44.3, seg: 'Brazil', pos: L(3, 1560, 0.02, 272), look: L(3, 1420, 0.14, 274) },
  { t: 45.1, seg: 'Brazil', pos: L(3, 1650, -0.02, 218), look: L(3, 1720, -0.10, 148) },
  { t: 45.85, seg: 'Brazil', pos: L(3, 1960, -0.31, 95), look: L(3, 1980, -WEDGE_HALF_ANGLE, -6) },
  { t: 46.35, seg: 'Brazil', pos: G(2, 1960, 0.25, 42), look: L(3, 1980, -WEDGE_HALF_ANGLE, -10) },

  // 46.5 - 48.5 s: Cut Face #3 (Brazil CCW ocean aquarium reef, sea turtle & fish school)
  { t: 47.0, seg: 'Cut Face #3: Brazil Ocean Aquarium', pos: G(2, 1980, 0.22, -10), look: L(3, 1980, -WEDGE_HALF_ANGLE, -10) },
  { t: 47.8, seg: 'Cut Face #3: Brazil Ocean Aquarium', pos: G(2, 2040, 0.22, -10), look: L(3, 2040, -WEDGE_HALF_ANGLE, -10) },
  { t: 48.55, seg: 'Cut Face #3: Brazil Ocean Aquarium', pos: G(2, 2060, 0.10, 125), look: L(3, 1980, -WEDGE_HALF_ANGLE, 10) },

  // 48.5 - 57.5 s: United States (Grand Canyon Colorado River & rafts -> switchback mule trail & watchtower -> CW Cut Face #4)
  { t: 49.4, seg: 'United States', pos: L(3, 1960, 0.18, 255), look: L(4, 1640, 0.02, 55) },
  { t: 50.25, seg: 'United States', pos: L(4, 1760, 0.035, 245), look: L(4, 1430, 0.0, 26) },
  { t: 51.3, seg: 'United States', pos: L(4, 1470, 0.006, 66), look: L(4, 1220, -0.04, 24) },
  { t: 52.3, seg: 'United States', pos: L(4, 1340, -0.015, 62), look: L(4, 1180, -0.045, 36) },
  { t: 53.2, seg: 'United States', pos: L(4, 1460, 0.09, 158), look: L(4, 1430, 0.10, 105) },
  { t: 54.2, seg: 'United States', pos: L(4, 1590, -0.06, 258), look: L(4, 1680, -0.17, 232) },
  { t: 55.05, seg: 'United States', pos: L(4, 1520, 0.28, 252), look: L(4, 1480, WEDGE_HALF_ANGLE, -25) },
  { t: 55.65, seg: 'United States', pos: G(4, 1480, -0.05, 235), look: L(4, 1480, WEDGE_HALF_ANGLE, -45) },

  // Cut Face #4 (USA CW canyon strata & fossils at r=1480, y=-45)
  { t: 56.3, seg: 'Cut Face #4: Canyon Strata & Fossils', pos: G(4, 1480, -0.10, -40), look: L(4, 1480, WEDGE_HALF_ANGLE, -45) },
  { t: 56.95, seg: 'Cut Face #4: Canyon Strata & Fossils', pos: G(4, 1480, -0.10, -45), look: L(4, 1480, WEDGE_HALF_ANGLE, -45) },
  { t: 57.6, seg: 'Cut Face #4: Canyon Strata & Fossils', pos: G(4, 1400, -0.05, 48), look: L(4, 1480, WEDGE_HALF_ANGLE, -10) },

  // 57.5 - 66.5 s: India (market town -> Taj Mahal reflecting pool under kites -> CW Cut Face #5 stepwell)
  { t: 58.9, seg: 'India', pos: L(5, 1080, -0.12, 52), look: L(5, 1180, 0.02, 24) },
  { t: 60.3, seg: 'India', pos: L(5, 1435, 0.0, 50), look: L(5, 1795, 0.0, 56) },
  { t: 61.4, seg: 'India', pos: L(5, 1555, 0.0, 34), look: L(5, 1795, 0.0, 58) },
  { t: 62.5, seg: 'India', pos: L(5, 1665, 0.03, 64), look: L(5, 1795, 0.0, 62) },
  { t: 63.65, seg: 'India', pos: L(5, 1420, 0.25, 68), look: L(5, 1220, WEDGE_HALF_ANGLE, -12) },
  { t: 64.35, seg: 'India', pos: G(5, 1220, -0.05, 45), look: L(5, 1220, WEDGE_HALF_ANGLE, -18) },

  // Cut Face #5 (India CW half-cut stepwell at r=1220, y=-20)
  { t: 65.05, seg: 'Cut Face #5: Half-Cut Stepwell', pos: G(5, 1220, -0.10, -14), look: L(5, 1220, WEDGE_HALF_ANGLE, -22) },
  { t: 65.85, seg: 'Cut Face #5: Half-Cut Stepwell', pos: G(5, 1220, -0.10, -24), look: L(5, 1220, WEDGE_HALF_ANGLE, -24) },
  { t: 66.65, seg: 'Cut Face #5: Half-Cut Stepwell', pos: G(5, 1800, 0.08, 36), look: L(6, 1930, -WEDGE_HALF_ANGLE, -8) },

  // 66.5 - 75.5 s: Australia (CCW harbour aquarium -> beside ferry under Harbour Bridge arch past Opera House -> outback & Uluru)
  { t: 67.5, seg: 'Australia', pos: G(5, 1950, 0.16, -9), look: L(6, 1950, -WEDGE_HALF_ANGLE, -10) },
  { t: 68.3, seg: 'Australia', pos: G(5, 2060, 0.18, 22), look: L(6, 1920, -0.14, 24) },
  { t: 69.0, seg: 'Australia', pos: L(6, 2040, -0.12, 24), look: L(6, 1900, -0.08, 28) },
  { t: 70.1, seg: 'Australia', pos: L(6, 1875, 0.01, 17), look: L(6, 1890, -0.14, 34) },
  { t: 70.85, seg: 'Australia', pos: L(6, 1825, 0.04, 22), look: L(6, 1840, -0.12, 42) },
  { t: 71.55, seg: 'Australia', pos: L(6, 1710, 0.06, 36), look: L(6, 1780, -0.12, 54) },
  { t: 72.35, seg: 'Australia', pos: L(6, 1560, 0.04, 72), look: L(6, 840, 0.06, 75) },
  { t: 73.4, seg: 'Australia', pos: L(6, 1220, -0.06, 72), look: L(6, 840, 0.06, 75) },
  { t: 74.8, seg: 'Australia', pos: L(6, 980, 0.20, 110), look: L(6, 840, 0.06, 78) },

  // 75.5 - 84.5 s: Kenya (Mara wildebeest crossing + hippos/croc -> elephants/giraffes/Maasai village -> balloon -> CW Cut Face #6)
  { t: 76.2, seg: 'Kenya', pos: L(7, 1720, -0.12, 54), look: L(7, 1575, 0.0, 6) },
  { t: 77.3, seg: 'Kenya', pos: L(7, 1620, -0.04, 30), look: L(7, 1575, 0.01, 4) },
  { t: 78.3, seg: 'Kenya', pos: L(7, 1610, 0.05, 30), look: L(7, 1565, 0.0, 6) },
  { t: 79.3, seg: 'Kenya', pos: L(7, 1340, -0.05, 52), look: L(7, 1140, -0.08, 32) },
  { t: 80.2, seg: 'Kenya', pos: L(7, 1180, -0.04, 54), look: L(7, 1460, 0.10, 56) },
  { t: 81.2, seg: 'Kenya', pos: L(7, 1445, 0.12, 62), look: L(7, 1560, 0.12, 60) },
  { t: 82.1, seg: 'Kenya', pos: L(7, 1260, 0.27, 52), look: L(7, 1140, WEDGE_HALF_ANGLE, -22) },
  { t: 82.65, seg: 'Kenya', pos: G(7, 1140, -0.05, 42), look: L(7, 1140, WEDGE_HALF_ANGLE, -28) },

  // Cut Face #6 (Kenya CW aardvark burrow at r=1140, y=-28)
  { t: 83.3, seg: 'Cut Face #6: Aardvark Burrow', pos: G(7, 1140, -0.08, -24), look: L(7, 1140, WEDGE_HALF_ANGLE, -28) },
  { t: 84.1, seg: 'Cut Face #6: Aardvark Burrow', pos: G(7, 1120, -0.08, -28), look: L(7, 1140, WEDGE_HALF_ANGLE, -28) },

  // 84.5 - 90.5 s: Core Dive (down 0 deg Kenya-Japan gap past mantle veins to 150 m molten core)
  { t: 85.4, seg: 'Core Dive', pos: G(7, 820, 0.0, -45), look: W(0, -165, 0) },
  { t: 87.2, seg: 'Core Dive', pos: G(7, 460, 0.0, -88), look: W(0, -172, 0) },
  { t: 88.8, seg: 'Core Dive', pos: G(7, 210, 0.0, -124), look: W(0, -178, 0) },
  { t: 90.0, seg: 'Core Dive', pos: W(0, -140, -104), look: W(0, -178, 0) },

  // 90.5 - 100.0 s: Finale pullback to wide overview as wedges breathe wide open (~90 m gaps)
  { t: 91.5, seg: 'Finale', pos: W(0, -55, -110), look: W(0, -155, 0) },
  { t: 93.4, seg: 'Finale', pos: W(-120, 220, -260), look: W(0, -80, 0) },
  { t: 95.8, seg: 'Finale', pos: W(-680, 760, -1450), look: W(0, -40, 0) },
  { t: 98.2, seg: 'Finale', pos: W(-1420, 1420, -3250), look: W(0, -30, 0) },
  { t: 100.0, seg: 'Finale', pos: W(-1780, 1700, -4020), look: W(0, -30, 0) },
];

// ---------------------------------------------------------------------------
// Dynamic Coordinate Resolver (Tracks D(t) Breathing Exactly)
// ---------------------------------------------------------------------------

const _tmpLocal = { x: 0, y: 0, z: 0 };
const _tmpW0 = { x: 0, y: 0, z: 0 };
const _tmpW1 = { x: 0, y: 0, z: 0 };

function resolveSpecToWorld(spec, tEval, out) {
  if (spec.type === 'world') {
    out.set(spec.x, spec.y, spec.z);
    return out;
  }
  if (spec.type === 'wedge') {
    const p = polarToLocal(spec.r, spec.phi);
    _tmpLocal.x = p.x;
    _tmpLocal.y = spec.y;
    _tmpLocal.z = p.z;
    wedgeLocalToWorld(spec.wedgeIdx, _tmpLocal, tEval, out);
    return out;
  }
  // 'gap': midpoint / offsetFrac across gap between leftWedgeIdx CW face and rightWedgeIdx CCW face
  const rightIdx = (spec.leftWedgeIdx + 1) % NUM_WEDGES;
  const pL = polarToLocal(spec.r, WEDGE_HALF_ANGLE);
  _tmpLocal.x = pL.x;
  _tmpLocal.y = spec.y;
  _tmpLocal.z = pL.z;
  wedgeLocalToWorld(spec.leftWedgeIdx, _tmpLocal, tEval, _tmpW0);

  const pR = polarToLocal(spec.r, -WEDGE_HALF_ANGLE);
  _tmpLocal.x = pR.x;
  _tmpLocal.y = spec.y;
  _tmpLocal.z = pR.z;
  wedgeLocalToWorld(rightIdx, _tmpLocal, tEval, _tmpW1);

  const alpha = 0.5 + 0.5 * (spec.offsetFrac || 0);
  out.set(
    _tmpW0.x + (_tmpW1.x - _tmpW0.x) * alpha,
    spec.y,
    _tmpW0.z + (_tmpW1.z - _tmpW0.z) * alpha
  );
  return out;
}

// ---------------------------------------------------------------------------
// Direct Time-Indexed Fritsch-Carlson PCHIP Evaluator (Zero Overshoot)
// ---------------------------------------------------------------------------

function pchipSlope(h0, h1, s0, s1) {
  // Strictly zero slope at local extrema or flat plateaus (prevents overshoot into walls!)
  if (s0 === 0 || s1 === 0 || (s0 > 0) !== (s1 > 0)) return 0;
  const w1 = 2 * h1 + h0;
  const w2 = h1 + 2 * h0;
  return (w1 + w2) / (w1 / s0 + w2 / s1);
}

function evalPchipComponent(tArr, vArr, idx, t) {
  const n = tArr.length;
  const t0 = tArr[idx];
  const t1 = tArr[idx + 1];
  const h = Math.max(1e-5, t1 - t0);
  const u = Math.max(0, Math.min(1, (t - t0) / h));
  const s = (vArr[idx + 1] - vArr[idx]) / h;

  let m0;
  if (idx === 0) {
    const hNext = Math.max(1e-5, tArr[2] - tArr[1]);
    const sNext = (vArr[2] - vArr[1]) / hNext;
    m0 = ((2 * h + hNext) * s - h * sNext) / (h + hNext);
    if (m0 * s <= 0) m0 = 0;
    else if (Math.abs(m0) > 3 * Math.abs(s)) m0 = 3 * s;
  } else {
    const hPrev = Math.max(1e-5, t0 - tArr[idx - 1]);
    const sPrev = (vArr[idx] - vArr[idx - 1]) / hPrev;
    m0 = pchipSlope(hPrev, h, sPrev, s);
  }

  let m1;
  if (idx + 1 === n - 1) {
    const hPrev = Math.max(1e-5, t0 - tArr[idx - 1]);
    const sPrev = (vArr[idx] - vArr[idx - 1]) / hPrev;
    m1 = ((2 * h + hPrev) * s - h * sPrev) / (h + hPrev);
    if (m1 * s <= 0) m1 = 0;
    else if (Math.abs(m1) > 3 * Math.abs(s)) m1 = 3 * s;
  } else {
    const hNext = Math.max(1e-5, tArr[idx + 2] - t1);
    const sNext = (vArr[idx + 2] - vArr[idx + 1]) / hNext;
    m1 = pchipSlope(h, hNext, s, sNext);
  }

  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;

  return h00 * vArr[idx] + h10 * h * m0 + h01 * vArr[idx + 1] + h11 * h * m1;
}

const _tCache = FLIGHT_KEYFRAMES.map((k) => k.t);
const _kfBufX = new Float64Array(FLIGHT_KEYFRAMES.length);
const _kfBufY = new Float64Array(FLIGHT_KEYFRAMES.length);
const _kfBufZ = new Float64Array(FLIGHT_KEYFRAMES.length);
const _tmpP = new THREE.Vector3();

function findSegmentIndex(t) {
  const n = _tCache.length;
  if (t <= _tCache[0]) return 0;
  if (t >= _tCache[n - 1]) return n - 2;
  let lo = 0;
  let hi = n - 2;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (t < _tCache[mid]) hi = mid - 1;
    else if (t > _tCache[mid + 1]) lo = mid + 1;
    else return mid;
  }
  return Math.max(0, Math.min(n - 2, lo));
}

function evalRawTrack(kind, tEval, dEvalTime, out) {
  const tClamped = Math.max(0, Math.min(FLIGHT_DURATION, tEval));
  const idx = findSegmentIndex(tClamped);
  const startK = Math.max(0, idx - 1);
  const endK = Math.min(FLIGHT_KEYFRAMES.length - 1, idx + 2);

  for (let k = startK; k <= endK; k++) {
    resolveSpecToWorld(FLIGHT_KEYFRAMES[k][kind], dEvalTime, _tmpP);
    _kfBufX[k] = _tmpP.x;
    _kfBufY[k] = _tmpP.y;
    _kfBufZ[k] = _tmpP.z;
  }

  out.set(
    evalPchipComponent(_tCache, _kfBufX, idx, tClamped),
    evalPchipComponent(_tCache, _kfBufY, idx, tClamped),
    evalPchipComponent(_tCache, _kfBufZ, idx, tClamped)
  );
  return out;
}

// ---------------------------------------------------------------------------
// Temporal Gaussian Smoothing (sigma = 0.65 s on lookAt, sigma = 0.45 s on bank)
// ---------------------------------------------------------------------------

// MOTIVAZIONE: 0.65 s mescolava nei varchi stretti le viste di salita/discesa con quella sul segreto.
const LOOK_SIGMA = 0.45;
const LOOK_HALF_SAMPLES = 10; // 21 taps over [-1.95s, +1.95s]
const LOOK_DT = (LOOK_SIGMA * 3.0) / LOOK_HALF_SAMPLES;
const LOOK_WEIGHTS = (() => {
  const arr = new Float64Array(LOOK_HALF_SAMPLES * 2 + 1);
  let sum = 0;
  for (let i = -LOOK_HALF_SAMPLES; i <= LOOK_HALF_SAMPLES; i++) {
    const dt = i * LOOK_DT;
    const w = Math.exp(-0.5 * (dt / LOOK_SIGMA) * (dt / LOOK_SIGMA));
    arr[i + LOOK_HALF_SAMPLES] = w;
    sum += w;
  }
  for (let i = 0; i < arr.length; i++) arr[i] /= sum;
  return arr;
})();

const _rawLookSample = new THREE.Vector3();

const _rawPosSample = new THREE.Vector3();
const _camPosNow = new THREE.Vector3();

// MOTIVAZIONE: si mediano le DIREZIONI di vista, non i punti guardati. Mediando i punti, un bersaglio
// lontano (es. il paese successivo a 2 km) pesava molto più di uno vicino (la tomba a 20 m) e girava
// la camera verso la parete opposta del varco, producendo fotogrammi neri.
function evalSmoothedLookAt(t, out) {
  evalRawTrack('pos', t, t, _camPosNow);
  let ax = 0, ay = 0, az = 0;
  for (let i = -LOOK_HALF_SAMPLES; i <= LOOK_HALF_SAMPLES; i++) {
    const tau = Math.max(0, Math.min(FLIGHT_DURATION, t + i * LOOK_DT));
    evalRawTrack('look', tau, t, _rawLookSample);
    evalRawTrack('pos', tau, t, _rawPosSample);
    _rawLookSample.sub(_rawPosSample);
    const len = _rawLookSample.length();
    if (len < 1e-6) continue;
    const w = LOOK_WEIGHTS[i + LOOK_HALF_SAMPLES] / len;
    ax += _rawLookSample.x * w;
    ay += _rawLookSample.y * w;
    az += _rawLookSample.z * w;
  }
  evalRawTrack('look', t, t, _rawLookSample);
  const dist = Math.max(5, _rawLookSample.distanceTo(_camPosNow));
  const alen = Math.hypot(ax, ay, az) || 1;
  out.set(
    _camPosNow.x + (ax / alen) * dist,
    _camPosNow.y + (ay / alen) * dist,
    _camPosNow.z + (az / alen) * dist
  );
  return out;
}

const _pPrev = new THREE.Vector3();
const _pCur = new THREE.Vector3();
const _pNext = new THREE.Vector3();

function evalBankAt(t) {
  const dt = 0.08;
  let sumLat = 0;
  let weightSum = 0;
  const taps = 5;
  const step = 0.22;
  const sigma = 0.45;

  for (let i = -taps; i <= taps; i++) {
    const tau = Math.max(dt, Math.min(FLIGHT_DURATION - dt, t + i * step));
    evalRawTrack('pos', tau - dt, tau, _pPrev);
    evalRawTrack('pos', tau, tau, _pCur);
    evalRawTrack('pos', tau + dt, tau, _pNext);

    const vx = (_pNext.x - _pPrev.x) / (2 * dt);
    const vz = (_pNext.z - _pPrev.z) / (2 * dt);
    const speedXZ = Math.hypot(vx, vz);

    if (speedXZ > 6.0) {
      const ax = (_pNext.x - 2 * _pCur.x + _pPrev.x) / (dt * dt);
      const az = (_pNext.z - 2 * _pCur.z + _pPrev.z) / (dt * dt);
      const fx = vx / speedXZ;
      const fz = vz / speedXZ;
      // Right wing vector = fwd x up = (-fz, fx)
      const rx = -fz;
      const rz = fx;
      const latAccel = ax * rx + az * rz;
      // Gentle turn roll damped at low speed / high overview altitude
      const speedRamp = Math.min(1.0, (speedXZ - 6.0) / 30.0);
      const altFade = 1.0 - Math.min(0.65, Math.max(0.0, (_pCur.y - 350.0) / 900.0));
      const w = Math.exp(-0.5 * ((i * step) / sigma) ** 2);
      sumLat += latAccel * speedRamp * altFade * w;
      weightSum += w;
    } else {
      const w = Math.exp(-0.5 * ((i * step) / sigma) ** 2);
      weightSum += w;
    }
  }

  const avgLat = weightSum > 0 ? sumLat / weightSum : 0;
  // ~0.0024 rad per m/s^2 lateral acceleration, clamped cleanly within +-12 deg (<= 15 deg hard cap)
  const bank = Math.max(-MAX_BANK_RAD, Math.min(MAX_BANK_RAD, avgLat * 0.0026));
  return Math.max(-HARD_BANK_RAD, Math.min(HARD_BANK_RAD, bank));
}

export function getSegmentName(t) {
  const tc = Math.max(0, Math.min(FLIGHT_DURATION, t));
  const idx = findSegmentIndex(tc);
  return FLIGHT_KEYFRAMES[idx].seg;
}

/**
 * Evaluate continuous 100 s flight at time t in [0, 100].
 * Returns { position: Vector3, lookAt: Vector3, bankRad: number, segmentName: string }.
 */
export function evaluateFlight(t = 0) {
  const tc = Math.max(0, Math.min(FLIGHT_DURATION, t));
  const position = evalRawTrack('pos', tc, tc, new THREE.Vector3());
  const lookAt = evalSmoothedLookAt(tc, new THREE.Vector3());
  const bankRad = evalBankAt(tc);
  const segmentName = getSegmentName(tc);
  return { position, lookAt, bankRad, segmentName };
}

// ---------------------------------------------------------------------------
// Comprehensive Clearance Evaluator (Terrain, Cut Faces, Colliders, Core)
// ---------------------------------------------------------------------------

const _chkLocal = { x: 0, y: 0, z: 0 };

function distToBox3D(x, y, z, min, max) {
  const dx = x < min.x ? min.x - x : x > max.x ? x - max.x : 0;
  const dy = y < min.y ? min.y - y : y > max.y ? y - max.y : 0;
  const dz = z < min.z ? min.z - z : z > max.z ? z - max.z : 0;
  if (dx === 0 && dy === 0 && dz === 0) {
    const ix = Math.min(x - min.x, max.x - x);
    const iy = Math.min(y - min.y, max.y - y);
    const iz = Math.min(z - min.z, max.z - z);
    return -Math.min(ix, iy, iz);
  }
  return Math.hypot(dx, dy, dz);
}

function distToCylinder3D(x, y, z, center, radius, height) {
  const dHoriz = Math.hypot(x - center.x, z - center.z) - radius;
  const minY = center.y;
  const maxY = center.y + height;
  const dVert = y < minY ? minY - y : y > maxY ? y - maxY : 0;
  if (dHoriz <= 0 && dVert === 0) {
    return Math.max(dHoriz, -Math.min(y - minY, maxY - y));
  }
  return Math.hypot(Math.max(0, dHoriz), dVert);
}

/**
 * Compute exact minimum clearance (in metres) from worldPos at time t to:
 * - All 8 wedges' rendered terrain surfaces, undersides & cut-face walls (accounting for D(t))
 * - All registered building/landmark colliders
 * - Central molten core sphere (radius 56 m at (0, -180, 0))
 */
export function evaluateWorldClearance(worldPos, t = 0) {
  let minClearance = Infinity;
  let nearestSource = 'none';

  const allColliders = getAllColliders();

  // 1. Check molten core sphere at (0, -180, 0), radius 56 m (incl. crust)
  const coreDist = Math.hypot(worldPos.x, worldPos.y + 180, worldPos.z) - 56.0;
  if (coreDist < minClearance) {
    minClearance = coreDist;
    nearestSource = 'molten_core';
  }

  // 2. Check all 8 wedges (solid slab + terrain + cut faces + colliders)
  const d = getBreathingOffset(t);
  const approxWorldR = Math.hypot(worldPos.x, worldPos.z);

  for (let w = 0; w < NUM_WEDGES; w++) {
    worldToWedgeLocal(w, worldPos, t, _chkLocal);
    const lx = _chkLocal.x;
    const ly = _chkLocal.y;
    const lz = _chkLocal.z;
    const r = Math.hypot(lx, -lz);
    const phi = Math.atan2(lx, -lz);

    // Quick reject if > 300 m away from wedge bounding envelope
    if (r > R_OUTER_LOCAL + 300 && approxWorldR > R_OUTER_LOCAL + d + 300) continue;

    // Angular distance outside the wedge sector [ -pi/8, +pi/8 ] (positive = outside in gap)
    const dPhiOut = Math.abs(phi) - WEDGE_HALF_ANGLE;
    const distOutsideAngle = dPhiOut > 0 ? r * Math.sin(dPhiOut) : -r * Math.sin(-dPhiOut);
    const distOutsideOuter = r - R_OUTER_LOCAL;
    const distOutsideInner = R_INNER_LOCAL - r;
    const horizDistOutside = Math.max(distOutsideAngle, distOutsideOuter, distOutsideInner);

    // Terrain & underside height at clamped point inside wedge
    const rClamp = Math.max(R_INNER_LOCAL, Math.min(R_OUTER_LOCAL, r));
    const phiClamp = Math.max(-WEDGE_HALF_ANGLE, Math.min(WEDGE_HALF_ANGLE, phi));
    const pClamp = polarToLocal(rClamp, phiClamp);
    const topY = getRenderedMeshHeight(w, pClamp.x, pClamp.z);
    const botY = getUndersideHeight(w, pClamp.x, pClamp.z);
    const waterY = getWaterLevel(w, pClamp.x, pClamp.z);
    const surfTopY = waterY !== null ? Math.max(topY, waterY) : topY;

    let vertDistOutside = 0;
    if (ly > surfTopY) vertDistOutside = ly - surfTopY;
    else if (ly < botY) vertDistOutside = botY - ly;
    else vertDistOutside = -Math.min(surfTopY - ly, ly - botY);

    let wedgeClearance;
    if (horizDistOutside > 0 && vertDistOutside > 0) {
      wedgeClearance = Math.hypot(horizDistOutside, vertDistOutside);
    } else {
      wedgeClearance = Math.max(horizDistOutside, vertDistOutside);
    }

    if (wedgeClearance < minClearance) {
      minClearance = wedgeClearance;
      nearestSource = horizDistOutside > vertDistOutside ? `wedge_${w}_cutface` : `wedge_${w}_terrain`;
    }

    // Colliders on this wedge
    const cols = allColliders[w];
    if (cols && cols.length) {
      for (let c = 0; c < cols.length; c++) {
        const col = cols[c];
        let cd = Infinity;
        if (col.type === 'box') {
          cd = distToBox3D(lx, ly, lz, col.min, col.max);
        } else if (col.type === 'cylinder') {
          cd = distToCylinder3D(lx, ly, lz, col.center, col.radius, col.height ?? 10);
        } else if (col.type === 'sphere') {
          cd = Math.hypot(lx - col.center.x, ly - col.center.y, lz - col.center.z) - col.radius;
        }
        if (cd < minClearance) {
          minClearance = cd;
          nearestSource = `collider_${w}_${col.tag || c}`;
        }
      }
    }
  }

  return { minClearance, nearestSource };
}

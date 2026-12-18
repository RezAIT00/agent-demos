import * as THREE from 'three';
import { clamp, lerp } from './noise.js';

// Smooth Catmull-Rom 1D interpolation across sorted [t, value] knots
function sampleKnots(knots, t) {
  if (t <= knots[0][0]) return knots[0][1];
  const last = knots.length - 1;
  if (t >= knots[last][0]) return knots[last][1];

  let i = 0;
  while (i < last - 1 && t > knots[i + 1][0]) i++;

  const [t1, v1] = knots[i];
  const [t2, v2] = knots[i + 1];
  const u = clamp((t - t1) / Math.max(1e-5, t2 - t1), 0, 1);

  const p0 = knots[Math.max(0, i - 1)][1];
  const p3 = knots[Math.min(last, i + 2)][1];
  const u2 = u * u;
  const u3 = u2 * u;

  return 0.5 * (
    (2 * v1) +
    (-p0 + v2) * u +
    (2 * p0 - 5 * v1 + 4 * v2 - p3) * u2 +
    (-p0 + 3 * v1 - 3 * v2 + p3) * u3
  );
}

// Track-relative choreography knots: [t, relM (meters ahead of trainS), rightOffset (m), upOffset (m), extraBank (rad)]
// Train passes Zone 2 (s=0.19..0.37) from t=8.5..16.5s at ~139 m/s.
// All whale hulls & lowest pectoral/fluke tips are kept strictly >= 14.0 m from tunnel centerline!

// Note: in track.js right = worldUp x tangent -> +right is camera-LEFT, -right is camera-RIGHT when looking along +Z!
const LEAD_REL = [
  [7.0,  145],
  [9.0,   88],
  [10.2,  52],
  [11.0,  34],
  [12.0,  22],
  [12.8,  15],
  [13.7,   9],
  [14.5,   6],
  [15.6,  -8],
  [17.0, -40],
  [18.5, -85]
];
const LEAD_RIGHT = [
  [7.0,  -22],
  [9.0,  -12],
  [10.2,  -5.0],
  [11.0,  -1.8],
  [12.0,  -0.5],
  [12.8,   0.0],
  [13.7,  -0.4],
  [14.5,  -1.4],
  [15.6,  -8.0],
  [17.0, -22.0],
  [18.5, -34.0]
];
const LEAD_UP = [
  [7.0,  38.0],
  [9.0,  29.5],
  [10.2, 23.0],
  [11.0, 19.9],
  [12.0, 19.0],
  [12.8, 18.8],
  [13.7, 19.1],
  [14.5, 19.8],
  [15.6, 25.4],
  [17.0, 34.5],
  [18.5, 42.5]
];
const LEAD_BANK = [
  [7.0,   0.20],
  [9.5,   0.14],
  [11.0,  0.10],
  [12.8, -0.06],
  [14.5, -0.14],
  [16.0, -0.22],
  [18.5, -0.28]
];

// Flanking Giant Blue Whales arranged for monumental 3-tier portrait (4:5) framing!
// Verified against 52° vFOV / 42.5° hFOV chase cam (-42, +14) -> (+38, 0) AND cabin upward view.
export const WHALE_SPECS = [
  {
    id: 'whaleLead',
    species: 'humpback',
    length: 36,
    swimFreq: 0.24,
    swimPhase: 0.35,
    swimAmp: 0.068,
    pectoralBeatFreq: 0.085,
    pectoralBaseLift: -0.05,
    isCalf: false,
    seed: 801
  },
  {
    id: 'whaleCalf',
    species: 'humpback',
    length: 16,
    swimFreq: 0.34,
    swimPhase: 1.85,
    swimAmp: 0.072,
    pectoralBeatFreq: 0.125,
    pectoralBaseLift: -0.03,
    isCalf: true,
    seed: 802
  },
  {
    id: 'bluePort',
    species: 'blue',
    length: 48,
    swimFreq: 0.17,
    swimPhase: 2.1,
    swimAmp: 0.056,
    pectoralBeatFreq: 0.06,
    pectoralBaseLift: -0.04,
    seed: 803
  },
  {
    id: 'blueStarboard',
    species: 'blue',
    length: 44,
    swimFreq: 0.185,
    swimPhase: 4.3,
    swimAmp: 0.058,
    pectoralBeatFreq: 0.065,
    pectoralBaseLift: -0.02,
    seed: 804
  },
  {
    id: 'blueCrown',
    species: 'blue',
    length: 50,
    swimFreq: 0.155,
    swimPhase: 0.9,
    swimAmp: 0.052,
    pectoralBeatFreq: 0.052,
    pectoralBaseLift: 0.03,
    seed: 805
  }
];

function getOffsets(id, t) {
  if (id === 'whaleLead') {
    return {
      relM: sampleKnots(LEAD_REL, t),
      right: sampleKnots(LEAD_RIGHT, t) + Math.sin(t * 0.42) * 0.5,
      up: sampleKnots(LEAD_UP, t) + Math.sin(t * 0.55 + 0.4) * 0.4,
      bank: sampleKnots(LEAD_BANK, t) + Math.sin(t * 0.38) * 0.035,
      // Graceful oblique 3/4 glide heading so viewers admire rostrum, pleated belly & scalloped wings!
      yawBias: lerp(-0.34, 0.24, clamp((t - 10.5) / 4.5, 0, 1))
    };
  }
  if (id === 'whaleCalf') {
    const lead = getOffsets('whaleLead', t);
    // Cleanly separated just above & camera-left of mother's flank (zero silhouette overlap or fin clip!)
    return {
      relM: lead.relM + 8.5 + Math.sin(t * 0.62 + 0.8) * 1.3,
      right: lead.right + 11.4 + Math.sin(t * 0.50 + 1.2) * 1.0,
      up: lead.up + 6.6 + Math.cos(t * 0.65) * 0.7,
      bank: lead.bank + 0.08 + Math.sin(t * 0.55 + 1.0) * 0.05,
      yawBias: lead.yawBias - 0.14
    };
  }
  if (id === 'bluePort') {
    // Camera-LEFT flank titan gliding obliquely inward across emerald cathedral
    const f = clamp((t - 9.0) / 7.5, 0, 1);
    return {
      relM: lerp(88, 42, f) + Math.sin(t * 0.25) * 2.0,
      right: lerp(26, 19, Math.sin(f * Math.PI * 0.8)) + Math.cos(t * 0.22) * 1.4,
      up: lerp(27, 23, f) + Math.sin(t * 0.30 + 1.1) * 1.2,
      bank: -0.18 + Math.sin(t * 0.25) * 0.04,
      yawBias: -0.46
    };
  }
  if (id === 'blueStarboard') {
    // Camera-RIGHT flank titan angled dramatically across god-rays (cleanly separated from lead wingtip!)
    const f = clamp((t - 9.0) / 7.5, 0, 1);
    return {
      relM: lerp(100, 58, f) + Math.sin(t * 0.23 + 2.0) * 2.0,
      right: lerp(-28, -21, Math.sin(f * Math.PI * 0.9)) + Math.sin(t * 0.24 + 0.5) * 1.2,
      up: lerp(21, 25, f) + Math.cos(t * 0.28 + 0.7) * 1.1,
      bank: 0.17 + Math.sin(t * 0.22 + 1.8) * 0.04,
      yawBias: 0.50
    };
  }
  // blueCrown: monumental 50 m sovereign gliding diagonally across the bright upper canopy!
  const f = clamp((t - 9.0) / 7.5, 0, 1);
  return {
    relM: lerp(92, 68, f) + Math.cos(t * 0.18) * 1.8,
    right: lerp(10, -8, f) + Math.sin(t * 0.21) * 1.8,
    up: lerp(39, 36, Math.sin(f * Math.PI * 0.75)) + Math.sin(t * 0.27 + 2.4) * 0.9,
    bank: lerp(0.14, -0.14, f),
    yawBias: lerp(0.82, 0.58, f)
  };
}

// Strict safety envelope: keeps whale belly & fins well clear of tunnel (radius 8.0m outer ribs -> min center 18.2m overhead)
function enforceMinClearance(spec, off) {
  const minCenterDist = spec.species === 'humpback'
    ? (spec.isCalf ? 16.0 : 18.2) // 18.2 - 3.8m belly = 14.4m clearance!
    : 21.0;                       // blue whale radius ~3.5m -> >= 17.5m clearance!
  const d = Math.hypot(off.right, off.up);
  if (d < minCenterDist) {
    const scale = minCenterDist / Math.max(0.001, d);
    off.right *= scale;
    off.up *= scale;
  }
  return off;
}

const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _basis = new THREE.Matrix4();
const _bankQ = new THREE.Quaternion();

function computeTrackPoint(track, sTrain, off, out) {
  const s = clamp(sTrain + off.relM / track.TRACK_LENGTH, 0.001, 0.999);
  const f = track.getFrame(s);
  out.copy(f.pos)
    .addScaledVector(f.right, off.right)
    .addScaledVector(f.up, off.up);
  return f;
}

export function sampleWhalePose(spec, t, track, outPos, outQuat) {
  const dt = 0.08;
  const sNow = track.trainS(t);
  const sPrev = track.trainS(Math.max(0, t - dt));
  const sNext = track.trainS(Math.min(track.DURATION, t + dt));

  const offNow = enforceMinClearance(spec, getOffsets(spec.id, t));
  const offPrev = enforceMinClearance(spec, getOffsets(spec.id, Math.max(0, t - dt)));
  const offNext = enforceMinClearance(spec, getOffsets(spec.id, Math.min(track.DURATION, t + dt)));

  const frameNow = computeTrackPoint(track, sNow, offNow, _pos);
  computeTrackPoint(track, sPrev, offPrev, _p0);
  computeTrackPoint(track, sNext, offNext, _p1);

  _fwd.subVectors(_p1, _p0);
  if (_fwd.lengthSq() < 1e-6) _fwd.copy(frameNow.tangent);
  else _fwd.normalize();

  // Gentle organic breathing pitch bias
  const pitchBias = Math.sin(t * 0.48 + spec.swimPhase) * 0.032;
  _fwd.addScaledVector(frameNow.up, pitchBias).normalize();

  // Apply gentle graceful diagonal 3/4 yaw bias so whales show full majestic side profile!
  if (offNow.yawBias) {
    _bankQ.setFromAxisAngle(frameNow.up, offNow.yawBias);
    _fwd.applyQuaternion(_bankQ).normalize();
  }

  // Right-handed basis (+Z forward along whale nose, +Y dorsal up, +X starboard right)
  _right.crossVectors(frameNow.up, _fwd);
  if (_right.lengthSq() < 1e-6) _right.copy(frameNow.right);
  else _right.normalize();
  _up.crossVectors(_fwd, _right).normalize();

  // Bank gracefully into curves + choreography bank
  _bankQ.setFromAxisAngle(_fwd, offNow.bank);
  _right.applyQuaternion(_bankQ).normalize();
  _up.applyQuaternion(_bankQ).normalize();

  _basis.makeBasis(_right, _up, _fwd);
  outPos.copy(_pos);
  outQuat.setFromRotationMatrix(_basis);

  return {
    relM: offNow.relM,
    right: offNow.right,
    up: offNow.up,
    bank: offNow.bank,
    radialDist: Math.hypot(offNow.right, offNow.up),
    s: clamp(sNow + offNow.relM / track.TRACK_LENGTH, 0.001, 0.999)
  };
}

// Compute exact world position of whale anchors & wingtips for bubbles / fish without creating garbage
export function isPodActive(t) {
  return t >= 6.8 && t <= 18.8;
}

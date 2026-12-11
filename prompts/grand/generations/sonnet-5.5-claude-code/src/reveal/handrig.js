// The child's hand: joint layout (mm), finger inverse kinematics, and the bone frames that
// drive both the skinned mesh and the contact check. Pure (no three.js).
// Hand space: wrist at the origin, fingers toward -z, back of the hand +y, right thumb at -x.
// The left hand mirrors x.
import { add, sub, mul, mad, dot, len, norm, frame, toWorld, dirToWorld, clamp } from './vec.js';

export const FINGERS = [
  // thumb: CMC base; bends toward its own nail direction
  { base: [-19, -6, -18], L: [32, 26, 20], r: [12.0, 9.6, 7.8, 6.2], kappa: 0.9, bend: [0.0, 1.45] },
  { base: [-20, 2, -65], L: [25, 17, 14], r: [8.3, 7.2, 6.2, 5.3], kappa: 0.65, bend: [0.02, 1.85], splay: -0.07 },
  { base: [-3.5, 3.5, -69], L: [28, 19, 15], r: [8.5, 7.4, 6.4, 5.4], kappa: 0.65, bend: [0.02, 1.85], splay: 0.01 },
  { base: [12.5, 2.5, -66], L: [26, 18, 15], r: [8.1, 7.0, 6.1, 5.2], kappa: 0.65, bend: [0.02, 1.85], splay: 0.10 },
  { base: [26, 0, -58], L: [22, 15, 13.5], r: [7.1, 6.1, 5.3, 4.6], kappa: 0.65, bend: [0.02, 1.85], splay: 0.23 },
];
export const THUMB_UP = norm([-0.4, 0.916, 0.0]);
const THUMB_DIR = norm([-0.67, -0.19, -0.72]);
export const REST = { a1: -0.22, b: 0.52, thumbA: 0.04, thumbB: 0.26 };
export const BONES = 17; // 0 palm, 1..15 finger segments (3 each), 16 forearm

const mirrorX = (p, m) => (m < 0 ? [-p[0], p[1], p[2]] : p);

/** Chain end relative to its base in (along, up) for middle-joint flexion b. */
function chain(L, k, b) {
  return [L[0] + L[1] * Math.cos(b) + L[2] * Math.cos(b * (1 + k)), -(L[1] * Math.sin(b) + L[2] * Math.sin(b * (1 + k)))];
}

/** Joints and segment frames for base flexion a (positive up) and middle flexion b. */
function pose(base, h, U, a, b, f) {
  const angles = [a, a - b, a - b * (1 + f.kappa)];
  const joints = [base];
  const frames = [];
  for (let i = 0; i < 3; i++) {
    const c = Math.cos(angles[i]), s = Math.sin(angles[i]);
    const fwd = mad(mul(h, c), U, s);
    const up = mad(mul(h, -s), U, c);
    frames.push(frame(joints[i], fwd, up));
    joints.push(mad(joints[i], fwd, f.L[i]));
  }
  return { joints, frames, a, b };
}

/** Squared length of the base-to-tip chord at middle-joint flexion b. */
function reach2(f, b) {
  const L = f.L, c = b * (1 + f.kappa);
  const x = L[0] + L[1] * Math.cos(b) + L[2] * Math.cos(c);
  const y = L[1] * Math.sin(b) + L[2] * Math.sin(c);
  return x * x + y * y;
}

/**
 * The angles that put the tip sphere's centre at `target`, without building the joints: base
 * flexion a, middle flexion b, forward direction h and what is left over (error).
 */
export function aimFinger(f, base, target, U, F) {
  const dx = target[0] - base[0], dy = target[1] - base[1], dz = target[2] - base[2];
  const vb = dx * U[0] + dy * U[1] + dz * U[2];
  const px = dx - U[0] * vb, py = dy - U[1] * vb, pz = dz - U[2] * vb;
  let along = Math.sqrt(px * px + py * py + pz * pz);
  let h;
  if (along < 1e-4 || px * F[0] + py * F[1] + pz * F[2] < 0) {
    h = norm(mad(F, U, -dot(F, U)));
    along = dx * h[0] + dy * h[1] + dz * h[2];
  } else h = [px / along, py / along, pz / along];
  const D2 = along * along + vb * vb;
  let lo = f.bend[0], hi = f.bend[1];
  let b;
  if (D2 >= reach2(f, lo)) b = lo;
  else if (D2 <= reach2(f, hi)) b = hi;
  else {
    for (let i = 0; i < 28; i++) {
      const m = (lo + hi) / 2;
      if (reach2(f, m) > D2) lo = m;
      else hi = m;
    }
    b = (lo + hi) / 2;
  }
  const v = chain(f.L, f.kappa, b);
  const a = Math.atan2(vb, along) - Math.atan2(v[1], v[0]);
  const c = Math.cos(a), s = Math.sin(a);
  const ex = along - (v[0] * c - v[1] * s), ey = vb - (v[0] * s + v[1] * c);
  const out2 = Math.max(0, dx * dx + dy * dy + dz * dz - D2); // off the finger's plane
  return { a, b, h, error: Math.sqrt(ex * ex + ey * ey + out2) };
}

/**
 * Solve one finger so the tip sphere's centre is at `target`. U is the finger's dorsal
 * direction, F its natural forward direction (both world, unit).
 */
export function solveFinger(f, base, target, U, F) {
  const s = aimFinger(f, base, target, U, F);
  const out = pose(base, s.h, U, s.a, s.b, f);
  out.error = len(sub(out.joints[3], target));
  return out;
}

/** Finger directions in hand space for hand `m` (+1 right, -1 left). */
export function fingerAxes(i, m) {
  if (i === 0) {
    const U = mirrorX(THUMB_UP, m);
    const F = mirrorX(THUMB_DIR, m);
    return { U, F: norm(mad(F, U, -dot(F, U))) };
  }
  const s = FINGERS[i].splay;
  return { U: [0, 1, 0], F: mirrorX([Math.sin(s), 0, -Math.cos(s)], m) };
}

/** Relaxed, slightly curled finger i in hand space (tip centre), with optional extra curl. */
export function relaxedTip(i, m, curl = 0, lift = 0) {
  const f = FINGERS[i];
  const base = mirrorX(f.base, m);
  const { U, F } = fingerAxes(i, m);
  const a = (i === 0 ? REST.thumbA : REST.a1) + lift - curl * 0.35;
  const b = (i === 0 ? REST.thumbB : REST.b) + curl * 0.55;
  return pose(base, F, U, a, b, f).joints[3];
}

/**
 * Tip centre of finger i of an arm hanging at the side (hand space): fingers together and
 * gently curled, a little more toward the little finger, the thumb lying along the index.
 */
export function hangTip(i, m) {
  if (i === 0) return mirrorX([-31, -17, -83], m);
  const f = FINGERS[i];
  const base = mirrorX(f.base, m);
  const tip = pose(base, [0, 0, -1], [0, 1, 0], -0.1 - 0.035 * (i - 1), 0.3 + 0.08 * (i - 1), f).joints[3];
  return [tip[0] * 0.86, tip[1], tip[2]];
}

/** Palm frame and finger bases for a hand pose {wrist, fwd, up}. */
export function handFrame(p) {
  return frame(p.wrist, p.fwd, p.up);
}

/**
 * Full hand: targets[i] = world tip-centre target for finger i. forearm = direction from the
 * elbow to the wrist. Returns the bone frames (17) and each finger's solution.
 */
export function solveHand(p, m, targets) {
  const H = handFrame(p);
  const bones = [H];
  const fingers = [];
  for (let i = 0; i < 5; i++) {
    const f = FINGERS[i];
    const base = toWorld(H, mirrorX(f.base, m));
    const ax = fingerAxes(i, m);
    const sol = solveFinger(f, base, targets[i], dirToWorld(H, ax.U), dirToWorld(H, ax.F));
    fingers.push(sol);
    bones.push(...sol.frames);
  }
  bones.push(frame(p.wrist, p.forearm ?? p.fwd, p.up));
  return { H, bones, fingers };
}

/** Bind pose in hand space: the same bone frames with relaxed angles. */
export function restHand(m) {
  const H = frame([0, 0, 0], [0, 0, -1], [0, 1, 0]);
  const targets = [0, 1, 2, 3, 4].map((i) => relaxedTip(i, m));
  const r = solveHand({ wrist: [0, 0, 0], fwd: [0, 0, -1], up: [0, 1, 0] }, m, targets);
  return { H, bones: r.bones, fingers: r.fingers, targets };
}

export const tipRadius = (finger) => FINGERS[finger - 1].r[3];
export { mirrorX, clamp, add };

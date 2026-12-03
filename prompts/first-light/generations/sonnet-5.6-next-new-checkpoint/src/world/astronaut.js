// Close-range suited worker: the few that stand beside the weld are seen from a
// few metres away, so they get joints, rings, gloves, hoses and a full backpack.
// Faces +Z, feet at y = 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, trs } from './util.js';

const sphere = new THREE.SphereGeometry(1, 28, 20);
const small = new THREE.SphereGeometry(1, 14, 10);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 20);
const cone = new THREE.CylinderGeometry(0.55, 1, 1, 12);
const box = new THREE.BoxGeometry(1, 1, 1);
const rb = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r);
const Z = V(0, 0, 1);

// pose: joint positions for legs and arms, plus a lean of the upper body about the hips
const POSES = {
  stand: {
    hip: V(0, 0.93, 0),
    lean: 0.06,
    legs: [
      { knee: V(-0.17, 0.52, 0.03), ankle: V(-0.19, 0.12, -0.01) },
      { knee: V(0.18, 0.52, 0.06), ankle: V(0.21, 0.12, 0.05) },
    ],
    // elbows and wrists are given in the torso frame (origin at the hips)
    arms: [
      { elbow: V(-0.45, 0.24, 0.02), wrist: V(-0.46, 0.02, 0.2) },
      { elbow: V(0.46, 0.27, 0.1), wrist: V(0.3, 0.14, 0.43) },
    ],
    head: 0.05,
  },
  crouch: {
    hip: V(0, 0.55, -0.08),
    lean: 0.5,
    legs: [
      { knee: V(-0.19, 0.12, 0.1), ankle: V(-0.2, 0.14, -0.36) },
      { knee: V(0.22, 0.55, 0.32), ankle: V(0.23, 0.12, 0.28) },
    ],
    arms: [
      { elbow: V(-0.43, 0.2, 0.16), wrist: V(-0.2, 0.02, 0.42) },
      { elbow: V(0.43, 0.22, 0.18), wrist: V(0.18, 0.08, 0.48) },
    ],
    head: 0.16,
  },
};

export function buildHeroAstronaut(model, M, poseName) {
  const P = POSES[poseName];
  const suit = M.suit;
  const bellows = M.suitShade;
  const metal = M.droneWhite;
  const dark = M.droneDark;
  const stripe = M.suitOrange;

  const capsule = (mat, a, b, r) => {
    const d = b.clone().sub(a);
    const len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize());
    model.put(mat, new THREE.CapsuleGeometry(r, len, 6, 18), new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(1, 1, 1)));
  };
  const ring = (mat, p, dir, R, tube) => {
    const q = new THREE.Quaternion().setFromUnitVectors(Z, dir.clone().normalize());
    model.put(mat, new THREE.TorusGeometry(R, tube, 8, 28), new THREE.Matrix4().compose(p, q, V(1, 1, 1)));
  };
  const hose = (mat, pts, r) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    model.put(mat, new THREE.TubeGeometry(curve, 24, r, 8), new THREE.Matrix4());
  };
  const joint = (a, b, f, r, n) => {
    const dir = b.clone().sub(a).normalize();
    for (let i = 0; i < n; i++) ring(bellows, a.clone().lerp(b, f).addScaledVector(dir, (i - (n - 1) / 2) * 0.038), dir, r, 0.017);
  };

  // ---- legs
  P.legs.forEach((leg, i) => {
    const s = i === 0 ? -1 : 1;
    const hip = P.hip.clone().add(V(s * 0.14, -0.04, 0));
    capsule(suit, hip, leg.knee, 0.12);
    capsule(suit, leg.knee, leg.ankle, 0.1);
    joint(hip, leg.knee, 0.86, 0.12, 2);
    joint(leg.knee, leg.ankle, 0.14, 0.104, 2);
    ring(stripe, hip.clone().lerp(leg.knee, 0.45), leg.knee.clone().sub(hip), 0.123, 0.016);
    model.add(suit, rb(0.15, 0.16, 0.1, 0.045), [leg.knee.x, leg.knee.y, leg.knee.z + 0.085]);
    ring(metal, leg.ankle, leg.knee.clone().sub(leg.ankle), 0.108, 0.022);
    const foot = V(leg.ankle.x, leg.ankle.y - 0.045, leg.ankle.z + 0.055);
    model.add(dark, rb(0.2, 0.15, 0.34, 0.06), [foot.x, foot.y, foot.z]);
    model.add(M.rubber, rb(0.22, 0.05, 0.37, 0.02), [foot.x, foot.y - 0.075, foot.z]);
    for (let k = 0; k < 4; k++) model.add(metal, box, [foot.x, foot.y - 0.102, foot.z - 0.12 + k * 0.08], [0.18, 0.016, 0.025]);
  });

  // ---- pelvis and belt
  model.add(suit, rb(0.44, 0.24, 0.31, 0.1), [P.hip.x, P.hip.y - 0.01, P.hip.z]);
  model.add(dark, rb(0.47, 0.07, 0.34, 0.03), [P.hip.x, P.hip.y + 0.1, P.hip.z]);
  for (const [x, z] of [
    [-0.22, 0.12],
    [-0.09, 0.19],
    [0.1, 0.19],
    [0.23, 0.1],
  ])
    model.add(bellows, rb(0.1, 0.12, 0.08, 0.025), [P.hip.x + x, P.hip.y + 0.04, P.hip.z + z]);

  // ---- upper body, leaning from the hips
  model.xform.copy(trs([P.hip.x, P.hip.y, P.hip.z], null, [P.lean, 0, 0]));
  ring(metal, V(0, 0.14, 0), V(0, 1, 0), 0.2, 0.025);
  model.add(suit, rb(0.46, 0.2, 0.31, 0.09), [0, 0.2, 0]);
  model.add(suit, rb(0.6, 0.42, 0.37, 0.15), [0, 0.43, 0]);
  for (const s of [-1, 1]) {
    model.add(stripe, rb(0.07, 0.3, 0.025, 0.01), [s * 0.2, 0.46, 0.185]);
    model.add(metal, cyl, [s * 0.2, 0.58, 0.2], [0.028, 0.02, 0.028], [Math.PI / 2, 0, 0]);
  }
  // chest control unit
  model.add(metal, rb(0.27, 0.18, 0.1, 0.025), [0, 0.36, 0.22]);
  model.add(dark, box, [0, 0.39, 0.274], [0.16, 0.07, 0.01]);
  for (let i = 0; i < 4; i++) model.add(dark, cyl, [-0.09 + i * 0.06, 0.31, 0.28], [0.017, 0.028, 0.017], [Math.PI / 2, 0, 0]);
  model.add(M.red, cyl, [0.1, 0.43, 0.275], [0.018, 0.02, 0.018], [Math.PI / 2, 0, 0]);

  // neck ring, helmet and visor
  const neck = V(0, 0.66, 0);
  ring(metal, neck, V(0, 1, 0), 0.17, 0.032);
  ring(dark, V(0, 0.695, 0), V(0, 1, 0), 0.165, 0.012);
  const head = V(0, 0.85, P.head * 0.5);
  model.add(suit, sphere, [head.x, head.y, head.z], [0.225, 0.22, 0.225]);
  const face = V(0, -P.head * 0.9, 1).normalize();
  const visorAt = head.clone().addScaledVector(face, 0.085);
  model.add(M.visor, sphere, [visorAt.x, visorAt.y, visorAt.z], [0.168, 0.14, 0.168]);
  ring(metal, head.clone().addScaledVector(face, 0.158), face, 0.162, 0.016);
  for (const s of [-1, 1]) {
    model.add(dark, rb(0.075, 0.1, 0.13, 0.022), [s * 0.215, head.y + 0.045, head.z + 0.02]);
    model.add(metal, cyl, [s * 0.215, head.y + 0.045, head.z + 0.095], [0.028, 0.025, 0.028], [Math.PI / 2, 0, 0]);
    model.add(metal, cyl, [s * 0.23, head.y - 0.05, head.z - 0.02], [0.035, 0.025, 0.035], [0, 0, Math.PI / 2]);
  }
  model.beam(dark, [-0.12, head.y + 0.17, head.z - 0.08], [-0.17, head.y + 0.4, head.z - 0.12], 0.007);
  model.add(suit, rb(0.1, 0.045, 0.3, 0.02), [0, head.y + 0.21, head.z - 0.03]);

  // backpack
  model.add(suit, rb(0.5, 0.68, 0.26, 0.07), [0, 0.46, -0.3]);
  model.add(metal, rb(0.46, 0.1, 0.24, 0.035), [0, 0.83, -0.3]);
  model.add(dark, box, [0, 0.46, -0.432], [0.34, 0.42, 0.012]);
  for (let i = 0; i < 6; i++) model.add(metal, box, [0, 0.3 + i * 0.06, -0.442], [0.3, 0.018, 0.014]);
  model.add(stripe, box, [0, 0.73, -0.434], [0.44, 0.055, 0.012]);
  for (const s of [-1, 1]) {
    model.add(metal, cyl, [s * 0.3, 0.43, -0.31], [0.07, 0.46, 0.07]);
    model.add(metal, small, [s * 0.3, 0.66, -0.31], [0.07, 0.07, 0.07]);
    model.add(metal, small, [s * 0.3, 0.2, -0.31], [0.07, 0.07, 0.07]);
    for (const y of [0.32, 0.54]) ring(dark, V(s * 0.3, y, -0.31), V(0, 1, 0), 0.073, 0.012);
    for (const [y, rz] of [
      [0.8, -s * 1.25],
      [0.13, -s * 1.9],
    ]) {
      model.add(dark, rb(0.1, 0.1, 0.1, 0.025), [s * 0.28, y, -0.4]);
      model.add(metal, cone, [s * 0.36, y, -0.4], [0.032, 0.07, 0.032], [0, 0, rz]);
      model.add(metal, cone, [s * 0.28, y, -0.48], [0.028, 0.06, 0.028], [-Math.PI / 2, 0, 0]);
    }
  }
  hose(dark, [V(-0.13, 0.36, 0.2), V(-0.33, 0.24, 0.16), V(-0.36, 0.2, -0.08), V(-0.2, 0.22, -0.3)], 0.026);
  hose(M.blue, [V(0.12, 0.3, 0.21), V(0.31, 0.18, 0.18), V(0.36, 0.2, -0.1), V(0.2, 0.28, -0.3)], 0.02);
  hose(M.copper, [V(0.06, 0.45, 0.25), V(0.14, 0.62, 0.24), V(0.19, 0.67, 0.08), V(0.17, 0.72, -0.2)], 0.013);

  // arms and gloves
  P.arms.forEach((arm, i) => {
    const s = i === 0 ? -1 : 1;
    const shoulder = V(s * 0.36, 0.55, 0);
    model.add(suit, sphere, [shoulder.x, shoulder.y, shoulder.z], [0.125, 0.125, 0.125]);
    ring(metal, shoulder.clone().lerp(arm.elbow, 0.2), arm.elbow.clone().sub(shoulder), 0.108, 0.02);
    capsule(suit, shoulder, arm.elbow, 0.093);
    capsule(suit, arm.elbow, arm.wrist, 0.083);
    joint(shoulder, arm.elbow, 0.86, 0.094, 2);
    joint(arm.elbow, arm.wrist, 0.14, 0.085, 2);
    ring(stripe, shoulder.clone().lerp(arm.elbow, 0.55), arm.elbow.clone().sub(shoulder), 0.095, 0.015);
    const dir = arm.wrist.clone().sub(arm.elbow).normalize();
    ring(metal, arm.wrist, dir, 0.084, 0.022);
    const palm = arm.wrist.clone().addScaledVector(dir, 0.085);
    capsule(dark, arm.wrist.clone().addScaledVector(dir, 0.02), palm, 0.057);
    const side = V(-s, 0, 0);
    for (let f = 0; f < 3; f++) {
      const base = palm.clone().add(V(0, (f - 1) * 0.036, 0));
      const mid = base.clone().addScaledVector(dir, 0.055);
      capsule(dark, base, mid, 0.017);
      capsule(dark, mid, mid.clone().addScaledVector(dir, 0.025).addScaledVector(side, 0.038), 0.016);
    }
    capsule(dark, palm.clone().add(V(-s * 0.04, 0.03, -0.02)), palm.clone().add(V(-s * 0.08, 0.02, 0.045)), 0.019);
  });

  // hand tool in the right hand, with its lead back to the pack
  const w = P.arms[1].wrist;
  const d = w.clone().sub(P.arms[1].elbow).normalize();
  const grip = w.clone().addScaledVector(d, 0.13);
  model.add(M.ochre, rb(0.09, 0.11, 0.2, 0.025), [grip.x, grip.y + 0.03, grip.z + 0.05]);
  model.add(dark, cyl, [grip.x, grip.y + 0.045, grip.z + 0.2], [0.028, 0.12, 0.028], [Math.PI / 2, 0, 0]);
  model.add(M.copper, cone, [grip.x, grip.y + 0.045, grip.z + 0.29], [0.022, 0.06, 0.022], [Math.PI / 2, 0, 0]);
  hose(M.rubber, [V(grip.x, grip.y - 0.03, grip.z), V(0.44, w.y - 0.12, grip.z - 0.2), V(0.36, 0.08, -0.2), V(0.18, 0.18, -0.34)], 0.017);
  model.xform.identity();

  // safety tether to a ring on the hull behind
  hose(M.suitOrange, [V(P.hip.x + 0.2, P.hip.y + 0.1, P.hip.z - 0.12), V(0.42, P.hip.y * 0.45, -0.4), V(0.58, 0.06, -0.55), V(0.9, 0.03, -0.8)], 0.012);
  model.add(metal, new THREE.TorusGeometry(0.06, 0.016, 8, 20), [0.93, 0.04, -0.82], null, [Math.PI / 2, 0, 0]);

  // where the helmet lamps and beacon sit, in model space
  const lean = trs([P.hip.x, P.hip.y, P.hip.z], null, [P.lean, 0, 0]);
  return {
    lamps: [V(-0.215, head.y + 0.045, head.z + 0.112), V(0.215, head.y + 0.045, head.z + 0.112), V(0, 0.9, -0.32)].map((p) => p.applyMatrix4(lean)),
  };
}

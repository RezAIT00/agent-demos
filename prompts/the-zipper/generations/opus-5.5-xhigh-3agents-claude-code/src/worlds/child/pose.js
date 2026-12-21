import * as THREE from 'three';
import { curve, smooth, smoother, clamp, mix } from '../../engine/util.js';
import { front, JL } from './torso.js';
export { JL };
/* The performance of a seven-year-old (1.22 m), as a pure function of time.
 * Body frame: x = the child's LEFT, y = up, z = forward; origin on the roof between the feet. tau runs from -6.2 s (coming
 * out of the jacket) through 0 (the film's first frame) to about +3 s (camera leaves).                                   */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const K = (...k) => curve(k);
export const YAW0 = -62 * Math.PI / 180, YAW1 = -180 * Math.PI / 180;
export const BONES = { upper: .205, fore: .185, thigh: .30, shin: .30 };

const C = {
  yaw: K([-9, YAW0], [-6, YAW0], [-4, YAW0], [-3.2, YAW0], [-2.8, YAW0 - .06], [-2.2, YAW0 - .75], [-1.6, YAW1 + .16], [-1.1, YAW1], [1.0, YAW1], [1.35, YAW1 + .10], [2.2, YAW1 + .04], [4, YAW1]),
  tip: K([-9, 0], [-2, 0], [-1.35, 0], [-.95, .052], [-.6, .062], [-.35, .060], [.12, .058], [.42, .012], [.62, 0], [4, 0]),      // heels off the ground
  crouch: K([-9, 0], [-6, .006], [-5, .012], [-3.4, .018], [-2.6, .0], [-1.2, 0], [.35, .015], [.62, .065], [.95, .055], [1.35, .02], [2, .0], [4, 0]),
  lean: K([-9, .02], [-6.6, .05], [-5.6, .07], [-4.2, .13], [-3.2, .08], [-2.6, 0], [-1.2, -.02], [-.6, .05], [0, .03], [.35, .06], [.6, -.10], [.9, -.16], [1.3, -.06], [2, -.05], [4, -.05]),   // + = forward
  side: K([-9, 0], [-2, 0], [-1.2, 0], [-.5, .055], [0, .05], [.5, .01], [.85, -.05], [1.4, .0], [4, 0]),                                                    // + = toward the left
  back: K([-9, 0], [-1, 0], [.35, 0], [.62, -.05], [.95, -.14], [1.4, -.17], [4, -.17]),                                                                        // the stagger: steps back
  nod: K([-9, .34], [-5.6, .36], [-4.9, .22], [-4.5, .34], [-3.9, .37], [-3.3, .28], [-2.75, .10], [-2.2, -.30], [-1.2, -.42], [0, -.36], [.5, -.12], [.9, -.42], [1.6, -.52], [4, -.5]),     // + = looks down
  turn: K([-9, 0], [-4, 0], [-3.2, 0], [-2.9, -.05], [-2.55, -.45], [-2.0, -.30], [-1.3, 0], [4, 0]),                                                                         // head leads the body
  shrug: K([-9, .012], [-7, .012], [-5.6, .022], [-4.6, .004], [-1.3, 0], [-.4, .008], [0, .008], [.6, .016], [1.5, 0], [4, 0]),
};
/** Two-bone IK; pole = direction the joint prefers to point to. */
export function ik(S, H, a, b, pole) { const d = H.clone().sub(S); let L = d.length(); const m = (a + b) * .999; if (L > m) { d.multiplyScalar(m / L); L = m; } const n = d.clone().normalize(); const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(a * a - x * x, 0)); const p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(); return { E: S.clone().addScaledVector(n, x).addScaledVector(p, h), H: S.clone().add(d), p }; }

/** The child acts a little earlier than the keys were written for, so that the sky is already wide open at the first frame. */
const warp = t => t + .45 * smooth(0, -.6, t);
/** body, pelvis, chest frame T (jacket shell) for tau; everything that does not depend on the hands */
export function stance(tau, base) {
  tau = warp(tau);
  const c = {}; for (const k in C) c[k] = C[k](tau); const breath = Math.sin(tau * 2.1 + .4) * .0022;
  const yaw = c.yaw, body = new THREE.Matrix4().makeRotationY(yaw).setPosition(base.x - Math.sin(yaw) * -c.back, base.y, base.z - Math.cos(yaw) * -c.back); // c.back<0 moves against the facing direction
  const P = { body, c, yaw }; const hipY = .60 + c.tip - c.crouch, pelvis = V(c.side * .7, hipY, -c.lean * .12 - c.crouch * .35); const up = V(c.side * .9, 1, c.lean * 1.25).normalize();
  P.pelvis = pelvis; P.neck = pelvis.clone().addScaledVector(up, .395 + breath); P.chest = pelvis.clone().addScaledVector(up, .25); P.up = up;
  const x = V(1, 0, 0).addScaledVector(up, -up.x).normalize(), z = x.clone().cross(up); P.T = new THREE.Matrix4().makeBasis(x, up, z).setPosition(pelvis); P.tor = body.clone().multiply(P.T); return P; // P.tor: shell frame -> world
}
/** Interface ice -> jacket: the ice plane is tangent to the jacket front where the camera comes out. */
export const CHILD_BASE = [.02, 62, 0], UOUT = .27;
export function jacketCross(tau) {
  const M = stance(tau, V(...CHILD_BASE)).tor, f = (u, v) => V(...front(u, v)).applyMatrix4(M); const p = f(UOUT, 0), dn = f(UOUT + .01, 0).sub(f(UOUT - .01, 0)).normalize(); let lf = f(UOUT, .01).sub(f(UOUT, -.01)).normalize(); const out = dn.clone().cross(lf).normalize(); lf = out.clone().cross(dn).normalize();
  // ice x = the child's left, ice y = into the jacket, ice z = up the jacket:  q maps Manhattan directions to ice directions
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(lf, out.clone().negate(), dn.clone().negate())).invert(); return { q: [q.x, q.y, q.z, q.w], b: [p.x, p.y, p.z] };
}
/** Hand axes: y fingers, z palm normal. */
export const HAND_UP = { y: V(.06, .90, .40).normalize(), z: V(.70, -.28, .62).normalize() };
export const HAND_ZIP = { y: V(.62, .10, -.62).normalize(), z: V(.10, -.80, -.45).normalize() };
/** offset from the wrist to the pinch point for a right hand with these axes (body frame) */
export function pinch(H) { const y = H.y.clone(), z = H.z.clone(); z.addScaledVector(y, -z.dot(y)).normalize(); const x = y.clone().cross(z); return x.multiplyScalar(.018).addScaledVector(y, .112).addScaledVector(z, .058); }

/** gripWorld: where the mitten holds the sky's pull. jack(P): the jacket slider's pull tip, in the body frame. */
export function pose(tau, base, gripWorld, jack) {
  const P = stance(tau, base), c = P.c; tau = warp(tau); const pelvis = P.pelvis, up = P.up, body = P.body, inv = body.clone().invert();
  // head: nod about the ear line, turn about y
  const hq = new THREE.Quaternion().setFromEuler(new THREE.Euler(c.nod * .8, c.turn, -c.side * 1.2, 'YXZ')); P.headQ = hq; P.head = P.neck.clone().add(V(0, .115, .012).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(c.nod * .55, c.turn * .4, 0, 'YXZ')))); P.headM = new THREE.Matrix4().compose(P.head, hq, V(1, 1, 1));
  // arms -------------------------------------------------------------------------------------------
  const sh = s => P.neck.clone().add(V(s * .128, -.052 + c.shrug, 0)); const SL = sh(1), SR = sh(-1);
  // right hand targets (body frame): hanging, at the jacket's slider, reaching
  const rest = s => V(s * .235, .60 - c.crouch, .075);
  const J = jack ? jack(P) : null, hem = V(...front(JL - .03, .055)).applyMatrix4(P.T); // the jacket's pull, and the hem the left hand holds taut
  let HR = rest(-1), HL = rest(1), wR = 0; const surprise = smooth(-6.2, -5.5, tau) * (1 - smooth(-4.9, -4.5, tau));
  const toZip = smoother(-4.95, -4.25, tau) * (1 - smoother(-3.0, -2.2, tau)); if (J) HR.lerp(J.clone().sub(pinch(HAND_ZIP)), toZip); HL.lerp(hem.clone().add(V(.055, .035, .050)), toZip);
  HR.lerp(V(-.20, .80, .20), surprise * .9); HL.lerp(V(.21, .79, .20), surprise * .9);
  const raise = smoother(-1.75, -.80, tau) * (1 - smoother(.86, 1.35, tau)); const hang = smooth(.86, 1.4, tau);
  let grip = null; if (gripWorld) { grip = gripWorld.clone().applyMatrix4(inv).sub(pinch(HAND_UP)); }
  const hover = V(-.10, 1.40, .30); const onPull = smoother(-1.05, -.72, tau) * (1 - smooth(.80, .96, tau)); const air = hover.clone(); if (grip) air.lerp(grip.clone().add(V(0, -.0, -.0)), onPull); if (tau > .80 && grip) air.copy(grip).lerp(V(-.30, .93, .16), smoother(.80, 1.30, tau));
  HR.lerp(air, raise > 0 || tau > .8 && tau < 1.35 ? Math.max(raise, tau > .8 && tau < 1.35 ? 1 - smooth(1.1, 1.35, tau) : 0) : 0);
  if (tau > .8) { const w = V(-.34, .86 + .05 * Math.sin(tau * 3), .10); HR.lerp(w, smooth(.95, 1.4, tau) * (1 - smooth(1.9, 3, tau) * .7)); }
  // the left arm balances: out and back on tiptoe, flung up in the stagger
  const bal = smoother(-1.7, -.7, tau) * (1 - smooth(1.6, 2.8, tau)); HL.lerp(V(.36, .64 + .03 * Math.sin(tau * 2.3), -.06), bal); HL.lerp(V(.40, .98, .06), smooth(.35, .75, tau) * (1 - smooth(.95, 1.8, tau)));
  const armR = ik(SR, HR, BONES.upper, BONES.fore, V(-.8, -.45, -.5 + .3 * toZip)), armL = ik(SL, HL, BONES.upper, BONES.fore, V(.8, -.5, -.5 + .3 * toZip));
  if (raise > .05) { const q = ik(SR, HR, BONES.upper, BONES.fore, V(-.95, .05, .25)); const k = smooth(.05, .8, raise); armR.E.lerp(q.E, k); }
  P.SR = SR; P.SL = SL; P.ER = armR.E; P.EL = armL.E; P.HR = armR.H; P.HL = armL.H; P.raise = raise; P.hold = Math.max(onPull, toZip * smooth(-4.5, -4.2, tau)); P.gripL = toZip;
  // legs: feet planted, with a small step back in the stagger
  const stepR = smooth(.45, .72, tau), liftR = Math.sin(clamp((tau - .45) / .27) * Math.PI) * .045, stepL = smooth(.72, 1.02, tau), liftL = Math.sin(clamp((tau - .72) / .30) * Math.PI) * .04; const bz = -c.back;
  const turnStep = smooth(-2.6, -1.4, tau); const foot = (s, st, lift) => { const z = s > 0 ? .035 : -.02; return V(s * .078, lift, z + bz - st * .15 * (s > 0 ? 1 : 1.05)); };
  P.FR = foot(-1, stepR, liftR + Math.sin(clamp((tau + 2.3) / .4) * Math.PI) * .03); P.FL = foot(1, stepL, liftL + Math.sin(clamp((tau + 1.95) / .4) * Math.PI) * .03); P.tip = c.tip;
  const ank = f => f.clone().add(V(0, .085 + c.tip * 1.25, -c.tip * .25)); P.AR = ank(P.FR); P.AL = ank(P.FL); const hip = s => pelvis.clone().add(V(s * .068, -.015, 0)); P.hipR = hip(-1); P.hipL = hip(1); P.KR = ik(P.hipR, P.AR, BONES.thigh, BONES.shin, V(-.12, 0, 1)).E; P.KL = ik(P.hipL, P.AL, BONES.thigh, BONES.shin, V(.12, 0, 1)).E;
  return P;
}
/** Slider position on the jacket's zipper (metres from the collar): open at first, then zipped up. */
export const zipShut = t0 => { const tau = warp(t0); return mix(.43, .014, smoother(-4.05, -2.95, tau) * .9 + .1 * smooth(-3.8, -2.85, tau)); };

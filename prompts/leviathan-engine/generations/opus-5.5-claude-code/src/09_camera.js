
// ------------------------------------------------------------------------------------------
// Camera rig: one continuous non-uniform Catmull-Rom move (time knots), log-space focus,
// attachment to the swimming body near the porthole and the eye, gentle handheld noise.
// ------------------------------------------------------------------------------------------
const G = (x, y, z) => G2R(x, y, z);       // gallery frame -> rest
const W = (x, y, z) => V3(x, y, z);
// finale keys were authored around the eye at (716, -34.53, -141.60); follow the eye if the head shape changes
// (mirrored to the +Z eye: z -> -z)
const EYE_SHIFT = EYE_FR[HERO_EYE].p.clone().sub(V3(716, -34.53, 141.60));
const WE = (x, y, z) => V3(x, y, -z).add(EYE_SHIFT);
const CAM_KEYS = [
  // t,     position,                       look target,                   fov, fstop
  [0.0,  G(-0.905, 1.505, -50.71),  G(-0.700, 1.130, -51.12), 23, 2.0],
  [1.6,  G(-0.880, 1.470, -50.70),  G(-0.660, 1.080, -51.12), 23, 2.0],
  [3.0,  G(-0.840, 1.420, -50.66),  G(-0.420, 0.720, -51.10), 23.5, 2.0],
  [4.0,  G(-0.770, 1.330, -50.52),  G(-0.150, 0.330, -51.10), 25, 2.2],
  [5.0,  G(-0.470, 0.880, -49.40),  G(0.00, 0.10, -51.3), 30, 2.8],
  [6.0,  G(-0.120, 0.280, -44.80),  G(0.0, 0.0, -52.5), 36, 3.5],
  [6.9,  G(0.0, 0.08, -34.0),       G(0.0, 0.0, -53.0), 42, 4.0],
  [7.65, G(0.0, 0.02, -19.0),       G(0.0, 0.0, -51.0), 46, 4.5],
  [8.35, G(0.0, 0.0, -1.5),         G(0.0, 0.0, -46.0), 46, 5.0],
  [9.0,  G(0.35, 0.55, 21.0),       G(0.0, 0.0, -30.0), 44, 5.6],
  [9.8,  G(2.4, 4.0, 74.0),         G(-8.0, 0.0, -22.0), 43, 5.6],
  [10.7, G(9.0, 16.0, 220.0),       G(-70.0, 0.0, -70.0), 42, 5.6],
  [11.8, W(560, 110, 800),          W(250, 0, -10), 40, 5.6],
  [13.0, W(330, 380, 1680),         W(40, -40, 0), 38, 5.6],
  [14.2, W(80, 560, 2620),          W(-60, -90, -60), 37, 5.6],
  [15.2, W(-160, 560, 3250),        W(-60, -60, -60), 37, 5.6],
  [16.4, W(-750, 320, 3300),        W(300, 60, -20), 38, 5.6],
  [17.6, W(-1500, 370, 2520),       W(700, 120, -150), 40, 5.6],
  [18.8, W(-1880, 430, 1820),       W(880, 170, -250), 40, 5.6],
  [20.0, W(-1700, 640, 1320),       W(700, 100, -200), 40, 5.6],
  [21.3, W(-1120, 900, 1060),       W(250, 0, 0), 40, 5.6],
  [22.6, W(-520, 1040, 720),        W(160, -10, 0), 40, 5.6],
  [23.9, W(-90, 1000, 470),         W(150, -10, -10), 40, 5.6],
  [25.1, W(330, 900, 280),          W(190, 20, -20), 40, 5.0],
  [26.3, W(960, 660, 330),          W(720, 0, 130), 38, 4.5],
  [27.2, WE(980, 230, -262),         WE(728, -25, -140), 35, 4.0],
  [27.6, WE(860, 50, -268),          WE(720, -30, -141), 33, 3.6],
  [28.0, WE(800, -18, -250),         WE(717, -32, -141), 32, 3.2],
  [28.4, WE(774, -35, -241),         WE(716, -32, -141), 31.5, 3.0],
  [28.75, WE(765, -40, -238),        WE(716, -32, -141), 31.5, 3.0],
];
function cr1(t, ts, vs) {
  // non-uniform (Barry-Goldman) Catmull-Rom over scalar or vector arrays
  const n = ts.length;
  let i = 0; while (i < n - 2 && t > ts[i + 1]) i++;
  const get = (k) => {
    if (k < 0) return { t: 2 * ts[0] - ts[1], v: vs[0].clone ? vs[0].clone().multiplyScalar(2).sub(vs[1]) : 2 * vs[0] - vs[1] };
    if (k >= n) return { t: 2 * ts[n - 1] - ts[n - 2], v: vs[n - 1].clone ? vs[n - 1].clone().multiplyScalar(2).sub(vs[n - 2]) : 2 * vs[n - 1] - vs[n - 2] };
    return { t: ts[k], v: vs[k] };
  };
  const P0 = get(i - 1), P1 = get(i), P2 = get(i + 1), P3 = get(i + 2);
  t = clamp(t, P1.t, P2.t);
  const L = (a, b, ta, tb) => {
    const w = (t - ta) / (tb - ta);
    if (a.clone) return a.clone().multiplyScalar(1 - w).add(b.clone().multiplyScalar(w));
    return a * (1 - w) + b * w;
  };
  const A1 = L(P0.v, P1.v, P0.t, P1.t), A2 = L(P1.v, P2.v, P1.t, P2.t), A3 = L(P2.v, P3.v, P2.t, P3.t);
  const B1 = L(A1, A2, P0.t, P2.t), B2 = L(A2, A3, P1.t, P3.t);
  return L(B1, B2, P1.t, P2.t);
}
const _ts = CAM_KEYS.map(k => k[0]);
const _ps = CAM_KEYS.map(k => k[1]);
const _ls = CAM_KEYS.map(k => k[2]);
const _fovs = CAM_KEYS.map(k => k[3]);
const _fst = CAM_KEYS.map(k => Math.log(k[4]));
// focus: explicit rack early, auto (distance to target) afterwards
function focusDistance(t, pos, look) {
  const auto = pos.distanceTo(look);
  const rack = Math.exp(lerp(Math.log(0.55), Math.log(1.32), smoother(2.15, 3.35, t)));
  return lerp(rack, auto, smooth(3.6, 4.6, t));
}
function rigidAttach(p, O, t) {
  const D = deformPoint(O, t), R = deformBasis(O.x, t);
  return D.add(p.clone().sub(O).applyMatrix3(R));
}
const EYE_ANCHOR = EYE_FR[HERO_EYE].p;
function attachWeights(t) { return [1 - smoother(9.6, 13.5, t), smoother(26.4, 27.6, t)]; }
function cameraRestPose(t) {
  const tt = clamp(t, 0, T_CUT);
  return { p: cr1(tt, _ts, _ps), l: cr1(tt, _ts, _ls), fov: cr1(tt, _ts, _fovs), fstop: Math.exp(cr1(tt, _ts, _fst)) };
}
function attachPoint(p, t) {
  const [wa, wb] = attachWeights(t);
  let out = p.clone();
  if (wa > 0) out.add(rigidAttach(p, PORT.p, t).sub(p).multiplyScalar(wa));
  if (wb > 0) out.add(rigidAttach(p, EYE_ANCHOR, t).sub(p).multiplyScalar(wb));
  return out;
}
function handheld(t) {
  // amplitude (radians) by shot
  const a = lerp(0.0012, 0.0024, smooth(4, 8, t)) * (1 - smooth(9, 11, t)) + 0.0036 * smooth(9, 11, t);
  const storm = smooth(15.2, 16.5, t) * (1 - smooth(20.4, 21.6, t));
  const amp = a * (1 - smooth(25.5, 27.5, t) * 0.5) + storm * 0.0045;
  return { yaw: amp * fbm1(t * 0.55, 1), pitch: amp * fbm1(t * 0.63, 2), roll: amp * 0.8 * fbm1(t * 0.41, 3) + storm * 0.004 * fbm1(t * 1.3, 4) };
}
function cameraPose(t) {
  const r = cameraRestPose(t);
  const p = attachPoint(r.p, t), l = attachPoint(r.l, t);
  const focus = focusDistance(t, p, l);
  return { pos: p, look: l, fov: r.fov, fstop: r.fstop, focus, hh: handheld(t) };
}
function applyCamera(cam, t) {
  const c = cameraPose(t);
  cam.position.copy(c.pos);
  cam.up.set(0, 1, 0);
  // during attachment the up vector follows the body pitch
  const [wa, wb] = attachWeights(t);
  if (wa > 0) cam.up.lerp(V3(0, 1, 0).applyMatrix3(deformBasis(PORT.p.x, t)), wa);
  cam.lookAt(c.look);
  cam.rotateY(c.hh.yaw); cam.rotateX(c.hh.pitch); cam.rotateZ(c.hh.roll);
  cam.fov = c.fov;
  cam.near = t < 9.5 ? 0.004 : (t < 12 ? 0.05 : 0.5);
  cam.far = 200000;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  return c;
}

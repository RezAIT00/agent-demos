// ============================================================================
// Record-frame geometry. Record frame = world frame at t = 0.
//   angle a: measured from the needle's start, in the direction it travels
//   groove j: revolution index (j = 0 the needle's own turn at t = 0,
//             j = 1 the turn on which the music begins)
//   s = a * r0  (metres along), c = radius - r0 (metres outward)
// ============================================================================
const World = (() => {
  const W = {};
  W.init = (data) => {
    W.data = data;                      // { dL, dR, yL, yR, g0, spiralTable, phiE, ... }
    W.spiral = Rec.makeSpiral(data.spiralTable, data.phiE, data.phiT1, data.phiProgEnd);
    W.phi0 = data.phiE - K.OMEGA * TM.TAU_E;
    W.r0 = W.spiral.rOfPhi(W.phi0);
    W.spindle = new THREE.Vector3(0, 0, -W.r0);
    W.trackPeriod = data.trackSeconds || 0;
    W.edgeA = K.OMEGA * TM.TAU_E - 2 * Math.PI;      // angle of the Edge of the Song on turn 1
    W.edgeS = W.edgeA * W.r0;
    W.jMax = Math.floor((W.spiral.phiMax - W.phi0 - Math.PI) / (2 * Math.PI));
    W.jMin = -Math.floor((W.phi0 - Math.PI) / (2 * Math.PI));
  };
  W.R = (j, a) => W.spiral.rOfPhi(W.phi0 + a + 2 * Math.PI * j);
  W.gOf = (j, a) => a / K.OMEGA + j * K.TREV - TM.TAU_E;
  // wall displacements (um) at groove time g
  const sample = (arr, g) => {
    const d = W.data;
    const x = (g - d.g0) * K.FSG;
    if (x < 2) return 0;
    if (x < arr.length - 3) return Rec.cubic(arr, x);
    // beyond the film's data: later takes of the same master are cut onto the side
    const span = (arr.length - 4) / K.FSG + d.g0 - 3;
    const gg = 3 + (((g - 3) % span) + span) % span;
    const v = Rec.cubic(arr, (gg - d.g0) * K.FSG);
    const w = (gg - (3 + span - 0.05)) / 0.05;                  // splice: 50 ms crossfade
    return w > 0 ? v + (Rec.cubic(arr, (gg - span - d.g0) * K.FSG) - v) * w : v;
  };
  W.dL = (g) => sample(W.data.dL, g);
  W.dR = (g) => sample(W.data.dR, g);
  W.yL = (g) => sample(W.data.yL, g);
  W.yR = (g) => sample(W.data.yR, g);
  // box-filtered wall sample for coarse level of detail
  W.walls = (g, spanG, out) => {
    if (spanG < 2.5e-6) { out[0] = W.dL(g); out[1] = W.dR(g); return out; }
    const n = Math.min(24, Math.max(2, Math.round(spanG / 4e-6)));
    let l = 0, r = 0;
    for (let i = 0; i < n; i++) {
      const gg = g + ((i + 0.5) / n - 0.5) * spanG;
      l += W.dL(gg); r += W.dR(gg);
    }
    out[0] = l / n; out[1] = r / n;
    return out;
  };
  // record-frame position of (angle, radius, height)
  W.pos = (a, radius, y, v = new THREE.Vector3()) => v.set(radius * Math.sin(a), y, -W.r0 + radius * Math.cos(a));
  // position from surface coordinates (s, c)
  W.sc = (s, c, y, v) => W.pos(s / W.r0, W.r0 + c, y, v);
  // land j lies outward of groove j: its extent in c at angle a
  W.land = (j, a) => {
    const g = W.gOf(j, a), gOut = W.gOf(j - 1, a);
    const rimIn = W.R(j - 1, a) - W.r0 - K.D0 + Math.SQRT2 * W.dL(gOut);   // inner rim of groove j-1
    const rimOut = W.R(j, a) - W.r0 + K.D0 + Math.SQRT2 * W.dR(g);         // outer rim of groove j
    return [rimOut, rimIn];                                                // c from .. to
  };
  W.recordAngle = (t) => K.OMEGA * TM.tau(t);
  W.recordMatrix = (t, out = new THREE.Matrix4(), angle = null) => {
    const th = angle ?? W.recordAngle(t);
    const R = new THREE.Matrix4().makeRotationY(-(th % (2 * Math.PI)));
    return out.makeTranslation(W.spindle.x, 0, W.spindle.z).multiply(R).multiply(new THREE.Matrix4().makeTranslation(-W.spindle.x, 0, -W.spindle.z));
  };
  // the stylus at groove time g
  W.needleAtG = (g) => {
    const phi = W.spiral.phiOfG(g);
    const radius = W.spiral.rOfPhi(phi);
    const yl = W.yL(g), yr = W.yR(g);
    const u = (yl + yr) / Math.SQRT2, v = (yl - yr) / Math.SQRT2;
    const a = phi - W.phi0;
    return { g, a, radius, u, v, s: a * W.r0, c: radius - W.r0 + u, y: -K.D0 + v + K.ST_R * Math.SQRT2 };
  };
  return W;
})();

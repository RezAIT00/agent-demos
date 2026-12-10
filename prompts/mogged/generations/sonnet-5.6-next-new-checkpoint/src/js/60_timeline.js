// ---------- film timeline ----------
// u = story time in [-2.5, 37.5): the dive (t 37.5..40) is u -2.5..0, so the loop closes on frame 0.
const FILM = 40, FPS = 60;
const wrapT = (t) => { let u = ((t % FILM) + FILM) % FILM; if (u >= 37.5) u -= FILM; return u; };
const RING_W = TAU * 3 / 60;                      // 3 rpm at r = 99.4 m gives 1 g

// hero drive: ignites across the loop point, shuts down once docked
const driveI = makeSpline([[-2.5, 0], [-0.3, 0], [0, 0.46], [0.14, 0.55], [0.46, 1.28], [1.1, 1.0], [7.6, 1.0], [8.8, 0.0], [37.5, 0]]);
const driveFront = makeSpline([[-2.5, 0], [-0.3, 0], [0, 230], [0.15, 300], [0.75, 760], [37.5, 760]]);
// attitude: a roll that starts with one thruster pair and is stopped by the opposite pair
const rollAngle = makeSpline([[-2.5, -0.085, 0], [-1.3, -0.085, 0], [-0.7, -0.067], [2.6, 0.075], [3.3, 0.095, 0], [8.0, 0.095, 0], [9.6, 0, 0], [30, 0, 0], [33, -0.085, 0], [37.5, -0.085, 0]]);
// RCS firing schedule: [time, duration, pod z, pod nozzle kind]
const PUFFS = [
  [-1.35, 0.35, 157, 'px'], [-1.35, 0.35, -25, 'px'], [-0.2, 0.45, -1000, 'mod'], [-0.14, 0.3, -25, 'mx'], [0.72, 0.3, -1000, 'modx'], [1.4, 0.25, -1000, 'modz'],
  [0.35, 0.22, -73, 'px'], [0.92, 0.2, -25, 'up'], [1.55, 0.18, -73, 'mz'], [2.05, 0.25, 157, 'up'],
  [2.65, 0.35, 157, 'mx'], [2.65, 0.35, -25, 'mx'], [4.0, 0.5, -73, 'mz'], [4.45, 0.4, 157, 'mz'], [6.9, 0.35, 157, 'pz'], [8.0, 0.5, 157, 'pz'],
];

// ---------- where the big things are ----------

// the dreadnought: belly height above the hero's flight line, a gentle turn, then its drive
const bellyY = makeSpline([[-2.5, 9000, 0], [3.0, 9000, 0], [4.0, 7000], [5.0, 3900], [6.0, 2300], [7.0, 1400], [8.0, 850], [9.0, 560], [9.8, 520, 0], [37.5, 520, 0]]);
const DREAD_TURN = new Quat().setFromUnitVectors(v3(0, 0, -1), WS.dir);
// the empty berth on the world-ship and the attitude a hull has when docked there
const BERTH_M = wsBerth(BERTH_LAT, BERTH_LON, 3000);
const BERTH_P = v3().setFromMatrixPosition(BERTH_M).add(WS.center);
const BERTH_Q = new Quat().setFromRotationMatrix(BERTH_M);
const FLIP_Q = DREAD_TURN.clone().multiply(new Quat().setFromAxisAngle(v3(0, 1, 0), PI));
function dreadNear(u) {
  const pos = v3(0, bellyY(u) + 2800, 9000);
  if (u > 11.9) { const s = u - 11.9; pos.addScaledVector(WS.dir, 900 * s * s); }
  return pos;
}
const P13 = dreadNear(13.2);
const V13 = 900 * 2 * (13.2 - 11.9);
// distance still to run to the berth (time is compressed on this leg: see NOTES)
const runLog = makeSpline([[13.2, Math.log(P13.distanceTo(BERTH_P)), -V13 / P13.distanceTo(BERTH_P)], [14.2, Math.log(2.2e7)], [15.2, Math.log(2.6e6)], [16.0, Math.log(2.4e5)], [16.7, Math.log(3.4e4)], [17.5, Math.log(300), -1.0], [18.2, Math.log(60), 0]]);
function dreadPose(u) {
  if (u <= 13.2) return { pos: dreadNear(u), quat: new Quat().slerp(DREAD_TURN, sstep5(10.8, 13.2, u)) };
  const d = Math.max(0, Math.exp(runLog(Math.min(u, 18.2))) - 60);
  const dir = vn(vsub(P13, BERTH_P)).lerp(WSG.n, sstep(15.0, 16.5, u)).normalize();
  const pos = BERTH_P.clone().addScaledVector(dir, d);
  // flip and burn to brake, then roll into the berth
  const quat = DREAD_TURN.clone().slerp(FLIP_Q, sstep5(13.9, 15.0, u)).slerp(BERTH_Q, sstep5(15.7, 17.2, u));
  return { pos, quat };
}
const dreadPoint = (u, local) => { const p = dreadPose(u); return local.clone().applyQuaternion(p.quat).add(p.pos); };
const driveDreadI = (u) => sstep(11.7, 12.5, u) * (1 - sstep(13.75, 13.95, u)) + sstep(14.95, 15.15, u) * (1 - sstep(15.55, 15.75, u));

// the hero climbs into the gallery on its thrusters, then rides with the dreadnought
const heroY = makeSpline([[-2.5, 0, 0], [5.4, 0, 0], [7.0, 150], [8.0, 390], [9.0, 680], [9.9, 800, 0], [37.5, 800, 0]]);
function heroPose(u) {
  const roll = rollAngle(u);
  const q = new Quat().setFromAxisAngle(v3(0, 0, 1), roll);
  const pos = v3(0, heroY(u), 0);
  if (u > 10.0) {
    const a = dreadPose(10.0), b = dreadPose(u);
    const inv = a.quat.clone().invert();
    pos.sub(a.pos).applyQuaternion(inv).applyQuaternion(b.quat).add(b.pos);
    q.premultiply(inv).premultiply(b.quat);
  }
  return { pos, quat: q };
}

// ---------- cosmic frame ----------
const LY = 9.4607e15, R_UNIVERSE = 46.5e9 * LY;          // comoving radius of the observable universe
const GV = vn(v3(0.298, -0.669, 0.678));                  // from home towards the lens at cosmic scales
const AU = vn(v3(0.275, -0.627, -0.731));                 // the alien's up
const AR = new V3().crossVectors(AU, GV).normalize();     // and right
const DIR0 = vn(v3(24.1, 24.3, 97.8));                    // lens direction at frame 0
const T0 = v3(3.0, -5.8, -146.0);                         // lens target at frame 0

// ---------- camera ----------
// keys: [u, anchor, target offset, camera offset from target, up, vertical fov, near]
// anchors: O world origin, H hero, Y shipyard (dread frame), C dreadnought centre (world axes), K the world-ship centre,
// an optional eighth entry shifts the target by that fraction of the camera distance (cosmic scales),
// and, with offsets as [east, up, north] at the berth: D dreadnought centre, S the berth, W world-ship centre
const camKeys = [
  // the dive (t 37.5..40) runs as u -2.5..0, from the alien back to frame 0
  [-2.5, 'K', [0, 0, 0], [7.3010e+26, -1.6391e+27, 1.6611e+27], [0.275, -0.627, -0.731], 40, 2.0e22, [0.0363, -0.0828, -0.0965]],
  [-2.22, 'K', [0, 0, 0], [1.1200e+25, -1.6000e+25, 3.2800e+25], [0.30, -0.35, -0.80], 50, 5.0e21],
  [-2.02, 'O', [0, 0, 0], [3.2400e+21, -2.1600e+21, 1.1160e+22], [0.38, 0.55, -0.50], 56, 1.0e19],
  [-1.80, 'O', [0, 0, 0], [1.8200e+20, -1.4000e+19, 6.7900e+20], [0.40, 0.90, -0.1], 58, 5.0e17],
  [-1.55, 'O', [3.0, -5.8, -146.0], [4.5800e+11, 4.6200e+11, 1.8580e+12], [0.44, 0.9, 0], 62, 6.0e8],
  [-1.28, 'O', [3.0, -5.8, -146.0], [1.8320e+7, 1.8480e+7, 7.4320e+7], [0.44, 0.9, 0], 66, 4.0e5],
  [-1.00, 'O', [3.0, -5.8, -146.0], [7.7860e+6, 7.8540e+6, 3.1586e+7], [0.44, 0.9, 0], 66, 1.0e5],
  [-0.80, 'O', [3.0, -5.8, -146.0], [3.4350e+4, 3.4650e+4, 1.3935e+5], [0.44, 0.9, 0], 66, 300],
  [-0.55, 'O', [3.0, -5.8, -146.0], [1.0534e+4, 1.0626e+4, 4.2734e+4], [0.44, 0.9, 0], 66, 60],
  [-0.30, 'O', [3.0, -5.8, -146.0], [2.0610e+2, 2.0790e+2, 8.3610e+2], [0.44, 0.9, 0], 66, 3],
  [-0.10, 'O', [3.0, -5.8, -146.0], [2.7450e+1, 2.7680e+1, 1.1140e+2], [0.44, 0.9, 0], 66, 1.0],
  // frame 0: an astronaut on a robot-arm foot restraint beside a lit crew module, looking aft along the hull
  [0.0, 'O', [3.0, -5.8, -146.0], [24.1, 24.3, 97.8], [0.44, 0.9, 0], 66, 0.4],
  [1.0, 'O', [2.0, -5.6, -150.0], [26.2, 25.1, 104.2], [0.42, 0.908, 0], 66, 0.4],
  [2.0, 'O', [-2.0, -1.0, -140.0], [42.0, 34.0, 120.0], [0.26, 0.965, 0], 65, 1.0],
  [3.0, 'O', [-6.0, -4.0, -90.0], [60.0, 54.0, 146.0], [0.12, 0.993, 0], 63, 3.0],
  [4.0, 'O', [-6.0, 8.0, -20.0], [106.0, 32.0, 238.0], [0.03, 1, 0], 59, 8.0],
  [5.0, 'O', [-6.0, 80.0, -10.0], [166.0, -112.0, 390.0], [0, 1, 0], 57, 12.0],
  [6.0, 'H', [0, 130, -60], [185, -215, 430], [0, 1, 0], 58, 18],
  [7.4, 'H', [0, 175, -90], [140, -250, 400], [0, 1, 0], 59, 18],
  [8.6, 'H', [0, 95, -60], [75, -185, 330], [0, 1, 0], 58, 9],
  [9.8, 'H', [30, -10, -160], [-185, -75, 860], [0, 1, 0], 62, 5],
  [10.35, 'H', [90, -40, -260], [-300, -50, 760], [0, 1, 0], 66, 5],
  [11.0, 'Y', [0, -5, -10], [-300, -120, -270], [0, 1, 0], 58, 4, 0, 'hold'],
  [11.55, 'Y', [0, -5, 30], [-370, -120, -140], [0, 1, 0], 56, 5, 0, 'hold'],
  [12.35, 'C', [0, 0, 3500], [-31000, 8000, 38000], [0, 1, 0], 46, 900],
  [13.4, 'C', [0, 0, 6000], [-40000, 13000, 62000], [0, 1, 0], 43, 1500],
  [14.5, 'C', [-8000, 1500, -37800], [0, -9750, 118000], [0, 1, 0], 46, 2000],
  [15.5, 'D', [0, 0, 0], [-34000, 105000, 70000], [0, 1, 0], 46, 3000],
  [16.8, 'D', [0, -4000, 0], [-34000, 44000, 46000], [-0.12, 0.49, 0.86], 46, 1500],
  [17.7, 'D', [-15000, -6000, -8000], [-52000, 66000, 84000], [-0.12, 0.49, 0.86], 50, 3000],
  [18.8, 'S', [-150000, -150000, 560000], [230000, 400000, -520000], [-0.12, 0.49, 0.86], 58, 20000],
  [20.2, 'W', [0, -200000, 600000], [2800000, 7400000, -700000], [0.398, -0.899, 0.186], 48, 3.0e5],
  [21.8, 'W', [0, -750000, 2200000], [6800000, 17800000, -1800000], [0.398, -0.899, 0.186], 46, 1.2e6],
  // the armada: hundreds of world-ships streaming away from their star
  [23.4, 'K', [7.2e6, -1.62e7, 3.3e6], [5.0660e+7, -1.1373e+8, 1.1526e+8], [0.398, -0.899, 0.186], 54, 3.0e6],
  [24.6, 'K', [0, 0, 0], [1.0430e+9, -2.3415e+9, 2.3730e+9], [0.398, -0.899, 0.186], 52, 3.0e7],
  [25.6, 'K', [0, 0, 0], [5.9600e+16, -1.3380e+17, 1.3560e+17], [0.398, -0.899, 0.186], 48, 1.0e14],
  [26.5, 'K', [0, 0, 0], [8.9400e+17, -2.0070e+18, 2.0340e+18], [0.398, -0.899, 0.186], 47, 1.0e15],
  [27.15, 'K', [0, 0, 0], [2.0860e+20, -4.6830e+20, 4.7460e+20], [0.275, -0.627, -0.731], 46, 6.0e17],
  [27.85, 'K', [0, 0, 0], [4.0230e+20, -9.0315e+20, 9.1530e+20], [0.275, -0.627, -0.731], 46, 1.0e18],
  [28.65, 'K', [0, 0, 0], [9.5360e+23, -2.1408e+24, 2.1696e+24], [0.275, -0.627, -0.731], 46, 1.0e21],
  [29.25, 'K', [0, 0, 0], [2.5330e+24, -5.6865e+24, 5.7630e+24], [0.275, -0.627, -0.731], 46, 2.0e21],
  [30.0, 'K', [0, 0, 0], [4.3210e+26, -9.7005e+26, 9.8310e+26], [0.275, -0.627, -0.731], 42, 2.0e22],
  // the twist: the universe in the palm
  [31.7, 'K', [0, 0, 0], [8.6420e+26, -1.9401e+27, 1.9662e+27], [0.275, -0.627, -0.731], 40, 2.0e22, [0.0363, -0.0828, -0.0965]],
  [34.2, 'K', [0, 0, 0], [9.3870e+26, -2.1074e+27, 2.1357e+27], [0.275, -0.627, -0.731], 40, 2.0e22, [0.0363, -0.0828, -0.0965]],
  [36.6, 'K', [0, 0, 0], [9.0890e+26, -2.0405e+27, 2.0679e+27], [0.275, -0.627, -0.731], 40, 2.0e22, [0.0363, -0.0828, -0.0965]],
  [37.5, 'K', [0, 0, 0], [7.3010e+26, -1.6391e+27, 1.6611e+27], [0.275, -0.627, -0.731], 40, 2.0e22, [0.0363, -0.0828, -0.0965]],
];

const berthVec = (a) => v3().addScaledVector(WSG.e, a[0]).addScaledVector(WSG.n, a[1]).addScaledVector(WSG.t, a[2]);
const anchorPoint = {
  D: (u) => dreadPose(u).pos,
  S: () => BERTH_P.clone(),
  W: () => WS.center.clone(),
  K: () => WS.center.clone(),
  O: () => v3(),
  H: (u) => heroPose(u).pos,
  Y: (u) => dreadPoint(u, DREAD.yard),
  C: (u) => dreadPose(u).pos,
};
function keyTarget(k, u) {
  const off = 'DSW'.includes(k[1]) ? berthVec(k[2]) : v3(...k[2]);
  if (k[1] === 'Y') off.applyQuaternion(dreadPose(u).quat);
  return anchorPoint[k[1]](u).add(off);
}
function keyDir(k, u) {
  const off = ('DSW'.includes(k[1]) ? berthVec(k[3]) : v3(...k[3])).normalize();
  if (k[1] === 'Y') off.applyQuaternion(dreadPose(u).quat);
  return off;
}
const camLogD = makeSpline(camKeys.map((k) => { const e = [k[0], Math.log(Math.hypot(...k[3]))]; if (k[0] === 37.5 || k[0] === -2.5) e.push(-1.0, -1.0); if (k[0] === 0) e.push(0, 0); return e; }), { monotone: true });
const camFrac = makeSpline(camKeys.map((k) => [k[0], k[7] || [0, 0, 0]]), { monotone: true });
const camUp = makeSpline(camKeys.map((k) => [k[0], k[4]]));
const camFov = makeSpline(camKeys.map((k) => [k[0], k[5]]));
const camNear = makeSpline(camKeys.map((k) => [k[0], Math.log(k[6])]));

// Catmull-Rom over points that may themselves move with u
function crPoint(u, fn) {
  const n = camKeys.length;
  let i = 0;
  while (i < n - 2 && u > camKeys[i + 1][0]) i++;
  const t0 = camKeys[i][0], t1 = camKeys[i + 1][0], h = t1 - t0, s = (u - t0) / h;
  const P0 = fn(camKeys[i], u), P1 = fn(camKeys[i + 1], u);
  const tangent = (j) => {
    const a = Math.max(0, j - 1), b = Math.min(n - 1, j + 1);
    const m = fn(camKeys[b], u).sub(fn(camKeys[a], u)).multiplyScalar(1 / (camKeys[b][0] - camKeys[a][0]));
    // keys flagged 'hold' may not overshoot: limit the tangent by the nearer neighbour
    if (camKeys[j][8] && a < j && b > j) {
      const p = fn(camKeys[j], u);
      const lim = 2.0 * Math.min(p.distanceTo(fn(camKeys[a], u)) / (camKeys[j][0] - camKeys[a][0]), p.distanceTo(fn(camKeys[b], u)) / (camKeys[b][0] - camKeys[j][0]));
      m.clampLength(0, lim);
    }
    return m;
  };
  const M0 = tangent(i), M1 = tangent(i + 1);
  if (s < 0) return P0.addScaledVector(M0, u - t0);
  if (s > 1) return P1.addScaledVector(M1, u - t1);
  const s2 = s * s, s3 = s2 * s;
  return P0.multiplyScalar(2 * s3 - 3 * s2 + 1).addScaledVector(M0, (s3 - 2 * s2 + s) * h).addScaledVector(P1, -2 * s3 + 3 * s2).addScaledVector(M1, (s3 - s2) * h);
}
// the target slides to the galaxy's centre while the lens is far enough out to see all of it
function timelineCamera(u) {
  const tgt = crPoint(u, keyTarget);
  const dir = crPoint(u, keyDir).normalize();
  const d = Math.exp(camLogD(u));
  const fr = camFrac(u);
  tgt.x += fr[0] * d; tgt.y += fr[1] * d; tgt.z += fr[2] * d;
  const ld = Math.log10(d);
  const wg = sstep(19.6, 21.0, ld) * (1 - sstep(22.0, 23.6, ld));
  if (wg > 0) tgt.addScaledVector(GAL.centre, wg);
  return { pos: tgt.clone().addScaledVector(dir, d), tgt, up: vn(v3(...camUp(u))), fov: camFov(u), near: Math.exp(camNear(u)), far: Math.max(1e9, d * 60), dist: d };
}

// ---------------------------------------------------------------------------
// One continuous camera move.  Keys are in cylinder coordinates
// (x along the axis, h = height above the cylinder, theta = world angle in
// degrees, 0 = top, + toward the back) and interpolated with a C1 spline.
// ---------------------------------------------------------------------------
const DEG_PER_S = 360 / PERIOD;
// world angle of a spot fixed to the cylinder, for keys that ride with it
const ride = (phiDeg, t) => mod(phiDeg + DEG_PER_S * t + 180, 360) - 180;
const polar = (x, y, z) => [x, Math.hypot(y, z) - R_CYL, Math.atan2(-z, y) * 180 / PI];

const FINAL_POS = polar(1360, 3150, 2760), FINAL_TGT = polar(0, 430, -150);

//  t, camera [x,h,theta], target [x,h,theta], fov, upW (0 radial, 1 world), near, exposure
const CAM_KEYS = [
  // 1 hook: just below the tip of the bent tooth, the straining tower between
  [0.00, polar(275.8, 242.0, -22.0), polar(269.2, 251.4, 8.0), 50, 1, 1.0, 1.02],
  [0.45, polar(277.0, 241.4, -31.0), polar(269.8, 250.8, 4.0), 50, 1, 1.0, 1.02],
  [1.30, polar(284.0, 244.5, -58.0), polar(268.2, 250.0, -10.0), 47, 1, 1.6, 1.00],
  [2.50, polar(293.0, 261.0, -108.0), polar(256.0, 239.0, -34.0), 50, 1, 3, 1.00],
  // 2 reveal: pull back and rise; the comb as a range of blades
  [4.70, [40, 170, 27.0], [112, 40, -8], 52, 1, 8, 0.98],
  [7.30, [-500, 204, 29.0], [-170, 34, -11], 52, 1, 8, 0.98],
  [9.40, [-690, 152, 21.0], [-150, 30, -12], 52, 1, 8, 0.98],
  [11.20, [-420, 118, 31.0], [-60, 18, 20], 54, 1, 5, 1.00],
  // down into ring street 24 from behind, above its own roofline
  [12.50, [-15.0, 56, ride(285.0, 12.5)], [-10.2, 6, ride(305.0, 12.5)], 62, 0, 2, 1.02],
  [13.05, [-10.9, 20.5, ride(296.4, 13.05)], [-9.6, 3, ride(309.0, 13.05)], 66, 0, 1, 1.22],
  // 3 city: low beside a tram, then left into the avenue, through the market
  [13.65, [-12.1, 4.4, ride(301.6, 13.65)], [-9.0, 2.5, ride(309.6, 13.65)], 70, 0, 0.45, 1.42],
  [14.80, [-12.4, 3.3, ride(305.0, 14.8)], [-8.9, 2.4, ride(313.0, 14.8)], 70, 0, 0.45, 1.45],
  [16.00, [-12.45, 2.75, ride(309.2, 16.0)], [-9.8, 2.4, ride(317.0, 16.0)], 70, 0, 0.45, 1.42],
  [16.75, [-12.0, 3.6, ride(315.9, 16.75)], [-19.0, 2.4, ride(319.4, 16.75)], 68, 0, 0.45, 1.32],
  [17.35, [-19.5, 4.0, ride(317.0, 17.35)], [-46.0, 3.0, ride(316.86, 17.35)], 66, 0, 0.45, 1.22],
  [17.95, [-35.0, 3.8, ride(316.86, 17.95)], [-62.0, 3.6, ride(316.86, 17.95)], 66, 0, 0.45, 1.08],
  // through the legs of a pluck tower, over the canal, up between the needles
  [18.45, [-51.0, 3.8, ride(316.86, 18.45)], [-78.0, 3.4, ride(317.2, 18.45)], 66, 0, 0.45, 1.10],
  [19.10, [-68.0, 9.0, ride(317.6, 19.1)], [-84.0, 8.0, ride(327.0, 19.1)], 64, 0, 0.6, 1.14],
  [19.80, [-66.0, 31.0, ride(319.5, 19.8)], [-20.0, 28.0, ride(330.0, 19.8)], 62, 0, 0.9, 1.22],
  // into the shadow side, riding the neighbourhood; great gear and governor ahead
  [20.80, [-47.0, 53.0, ride(320.5, 20.8)], [70.0, 8.0, ride(327.0, 20.8)], 62, 0, 1.2, 1.40],
  [21.80, [-24.0, 59.0, ride(319.5, 21.8)], [110.0, 10.0, ride(324.0, 21.8)], 60, 0, 1.4, 1.48],
  [22.55, [-14.0, 63.0, ride(317.5, 22.55)], [180.0, 26.0, ride(321.0, 22.55)], 60, 0, 1.5, 1.45],
  // back over the top to the bass end of the comb, dipping beneath it
  [23.65, [-330, 138, 62], [-220, 45, 20], 58, 0, 5, 1.20],
  [24.70, [-482, 66, 8.0], [-440, 50, -14.0], 58, 0.5, 2, 1.12],
  // 4 crescendo: the lead tuning weights, then just above the ringing tips
  [25.15, [-479, 41, 4.2], [-442, 57, -16.0], 59, 1, 1.0, 1.15],
  [25.65, [-473, 40.5, -2.0], [-436, 58, -19.5], 60, 1, 1.0, 1.18],
  [26.35, [-446, 41.5, -0.8], [-408, 57, -17.5], 60, 1, 1.0, 1.15],
  [26.90, [-431, 41.5, 4.6], [-380, 54, -8.0], 60, 1, 1.0, 1.08],
  [27.45, [-411, 58, 5.4], [-368, 50, -4.0], 60, 1, 1.0, 1.04],
  [28.10, [-380, 63.5, 3.6], [-322, 47, -2.4], 62, 1, 1.0, 1.00],
  [29.80, [-262, 63.5, 3.4], [-204, 47, -2.6], 62, 1, 1.0, 1.00],
  [31.60, [-116, 64.0, 3.5], [-58, 47, -2.5], 62, 1, 1.0, 1.00],
  [33.50, [38, 64.0, 3.3], [96, 47, -2.7], 62, 1, 1.0, 1.00],
  [35.60, [205, 66.0, 4.0], [262, 45, -2.8], 62, 1, 1.4, 1.00],
  [37.30, [335, 100, 8.0], [215, 34, -1.0], 57, 1, 3, 1.02],
  // 5 pull back: rise over the city, out through the glass, to the windowsill
  [39.30, [430, 238, 18.0], [60, 14, 16.0], 52, 1, 4, 1.06],
  [40.70, [850, 880, -4.0], [30, 60, 12.0], 44, 1, 40, 1.10],
  [42.20, [1330, 2500, -34.0], [10, 110, 20.0], 38, 1, 140, 1.14],
  [43.90, FINAL_POS, FINAL_TGT, 41.5, 1, 220, 1.12],
  [45.00, FINAL_POS, FINAL_TGT, 41.5, 1, 220, 1.12],
];

// flatten into channels; radius is interpolated logarithmically
const CH_T = CAM_KEYS.map(k => k[0]);
const lr = h => Math.log(h + 20);
const CHANNELS = (() => {
  const rows = CAM_KEYS.map(([t, c, g, fov, up, near, exp]) => [c[0], lr(c[1]), c[2], g[0], lr(g[1]), g[2], fov, up, Math.log(near), exp]);
  // unwrap angles
  for (const j of [2, 5]) for (let i = 1; i < rows.length; i++) {
    while (rows[i][j] - rows[i - 1][j] > 180) rows[i][j] -= 360;
    while (rows[i][j] - rows[i - 1][j] < -180) rows[i][j] += 360;
  }
  const n = rows.length, m = rows[0].length;
  const tan = rows.map(() => new Array(m).fill(0));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    if (i === n - 1 || i === n - 2) continue;              // come to rest and hold
    if (i === 0) { tan[i][j] = (rows[1][j] - rows[0][j]) / (CH_T[1] - CH_T[0]); continue; }
    const h0 = CH_T[i] - CH_T[i - 1], h1 = CH_T[i + 1] - CH_T[i];
    const d0 = (rows[i][j] - rows[i - 1][j]) / h0, d1 = (rows[i + 1][j] - rows[i][j]) / h1;
    if (d0 * d1 <= 0) { tan[i][j] = 0; continue; }          // no overshoot at turning points
    let v = (d0 * h1 + d1 * h0) / (h0 + h1);
    const lim = 3 * Math.min(Math.abs(d0), Math.abs(d1));
    if (Math.abs(v) > lim) v = Math.sign(v) * lim;
    tan[i][j] = v;
  }
  return { rows, tan };
})();

function sampleChannels(t, out) {
  const { rows, tan } = CHANNELS;
  let i = 0;
  while (i < CH_T.length - 2 && t >= CH_T[i + 1]) i++;
  const h = CH_T[i + 1] - CH_T[i];
  const u = clamp((t - CH_T[i]) / h), u2 = u * u, u3 = u2 * u;
  const a = 2 * u3 - 3 * u2 + 1, b = u3 - 2 * u2 + u, c = -2 * u3 + 3 * u2, d = u3 - u2;
  for (let j = 0; j < rows[0].length; j++) out[j] = a * rows[i][j] + b * h * tan[i][j] + c * rows[i + 1][j] + d * h * tan[i + 1][j];
  return out;
}

const polarToWorld = (x, h, thDeg, out) => cylPos(x, thDeg * PI / 180, R_CYL + h, out);

function makeView() {
  return { pos: V3(), target: V3(), up: V3(0, 1, 0), fov: 50, near: 1, far: 8000, roomness: 0, dof: 0, focus: 1000, focusRange: 800, exposure: 1, shadowFocus: V3(), shadowSize: 80, persp: 0 };
}

// derived quantities shared by the film and explore cameras
function finishView(v) {
  const dist = v.pos.length();
  const hSurf = Math.max(1, Math.hypot(v.pos.y, v.pos.z) - R_CYL);
  v.roomness = smooth(900, 3000, dist);
  v.persp = smooth(0, 1, clamp((Math.log(hSurf) - Math.log(80)) / (Math.log(3000) - Math.log(80))));
  v.far = dist + 9000;
  v.dof = smooth(0.35, 0.92, v.roomness);
  v.focus = Math.hypot(v.pos.x, v.pos.y - 260, v.pos.z - 160);
  v.focusRange = 800;
  const dir = V3().subVectors(v.target, v.pos);
  const dl = dir.length(); dir.divideScalar(dl || 1);
  v.shadowSize = clamp(hSurf * 0.9, 48, 170);
  v.shadowFocus.copy(v.pos).addScaledVector(dir, Math.min(dl, v.shadowSize * 0.7));
  if (v.roomness > 0.02) {
    v.shadowFocus.lerp(V3(0, 150, 0), smooth(0.02, 0.5, v.roomness));
    v.shadowSize = lerp(v.shadowSize, 420, smooth(0.02, 0.5, v.roomness));
  }
  return v;
}

const _ch = new Array(10).fill(0);
function filmView(t, v) {
  t = clamp(t, 0, DURATION);
  sampleChannels(t, _ch);
  const hOf = q => Math.exp(q) - 20;
  polarToWorld(_ch[0], hOf(_ch[1]), _ch[2], v.pos);
  polarToWorld(_ch[3], hOf(_ch[4]), _ch[5], v.target);
  v.fov = _ch[6];
  const upW = clamp(_ch[7]);
  const th = _ch[2] * PI / 180;
  v.up.set(0, Math.cos(th), -Math.sin(th)).multiplyScalar(1 - upW).add(V3(0, upW, 0)).normalize();
  v.near = Math.exp(_ch[8]);
  v.exposure = _ch[9];
  // the jolt of the first great note
  const age = t - 0.4;
  if (age > 0 && age < 1.4) {
    const k = Math.exp(-age / 0.2) * 0.17;
    v.target.x += Math.sin(age * 83) * k; v.target.y += Math.sin(age * 67 + 1.3) * k * 1.4;
    v.pos.y += Math.sin(age * 59) * k * 0.35;
  }
  return finishView(v);
}

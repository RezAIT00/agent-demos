// ---------------------------------------------------------------------------
// one continuous camera move. Distances are interpolated in log space, targets
// follow a "zoom spine" indexed by distance so framing stays smooth across
// seven orders of magnitude. 24 x 30 mm gate (4:5).
// ---------------------------------------------------------------------------
const T_SWAP = 30.15;      // inside the far-off giant's head the cradle changes hands

// monotone cubic Hermite (Fritsch-Carlson) with optional pinned slopes
function monoSpline(xs, ys, pin = {}) {
  const n = xs.length, d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * (xs[i + 1] - xs[i]) + (xs[i] - xs[i - 1]), w2 = (xs[i + 1] - xs[i]) + 2 * (xs[i] - xs[i - 1]);
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (const k in pin) m[+k] = pin[k];
  return (x) => {
    if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]);
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], s = (x - xs[i]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * ys[i] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * ys[i + 1] + (s3 - s2) * h * m[i + 1];
  };
}
// smooth periodic spline for angles, lens and exposure
function loopSpline(keys) {
  const n = keys.length;
  const get = (i) => { const k = Math.floor(i / n), j = ((i % n) + n) % n; return [keys[j][0] + k * LOOP, keys[j][1]]; };
  return (x) => {
    x = ((x % LOOP) + LOOP) % LOOP;
    let i = 0; while (i < n - 1 && x >= keys[i + 1][0]) i++;
    const [x0, y0] = get(i - 1), [x1, y1] = get(i), [x2, y2] = get(i + 1), [x3, y3] = get(i + 2);
    const m1 = (y2 - y0) / (x2 - x0), m2 = (y3 - y1) / (x3 - x1);
    const lim = (m, a, b) => ((b - a) === 0 ? 0 : Math.sign(m) === Math.sign(b - a) ? Math.sign(m) * Math.min(Math.abs(m), Math.abs((b - a) / (x2 - x1)) * 3) : 0);
    const a = lim(m1, y1, y2), b = lim(m2, y1, y2);
    const h = x2 - x1, s = (x - x1) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y1 + (s3 - 2 * s2 + s) * h * a + (-2 * s3 + 3 * s2) * y2 + (s3 - s2) * h * b;
  };
}

const EYE_R = EYE_Z;
const eyeAt = (t) => { const y = pilotHeadYaw(t); return V3(P_HEAD.x + Math.sin(y) * EYE_R, P_HEAD.y, P_HEAD.z + Math.cos(y) * EYE_R); };
const capG = (k, x, y, z) => V3(x, y, z).multiplyScalar(SCALE[k]).add(ORIGIN[k]);
const PLANET_T = V3(ORIGIN[4].x, MECH4_FEET_Y + 7.8e5, ORIGIN[4].z);

function makeCamera() {
  // time -> distance (metres)
  const DK = [
    [0.0, 3.0], [0.55, 3.08], [1.1, 3.4], [2.05, 5.6], [3.0, 8.4], [4.0, 13.0], [5.0, 44], [6.2, 100], [7.4, 150], [8.8, 196], [10.0, 224], [11.0, 262],
    [12.6, 900], [14.5, 2800], [16.1, 4300], [17.0, 5400], [18.5, 16500], [20.4, 46000], [22.4, 78000], [24.6, 90000], [26.0, 112000],
    [27.4, 560000], [28.9, 2.6e6], [30.2, 3.2e6], [31.4, 3.35e6],
    [32.4, 5.2e5], [33.2, 1.05e5], [33.9, 1.9e4], [34.5, 3.6e3], [35.1, 800], [35.7, 210], [36.3, 74], [36.9, 28], [37.6, 8.2], [38.5, 4.4], [39.3, 3.2], [40.0, 3.0],
  ];
  const xs = DK.map((k) => k[0]), ys = DK.map((k) => Math.log(k[1]));
  const logD = monoSpline(xs, ys, { 0: 0.0, [xs.length - 1]: 0.0 });

  // zoom spines: target as a function of distance, outbound and inbound
  const spine = (pts) => {
    const X = pts.map((p) => p[0]);
    const fx = monoSpline(X, pts.map((p) => p[1].x)), fy = monoSpline(X, pts.map((p) => p[1].y)), fz = monoSpline(X, pts.map((p) => p[1].z));
    return (d) => { const c = clamp(d, X[0], X[X.length - 1]); return V3(fx(c), fy(c), fz(c)); };
  };
  const E0 = V3(0, 1.0, -1.31); // the pilot's iris
  const out = spine([
    [3.0, E0], [3.6, V3(0, 0.86, -1.33)], [5.6, V3(0, -0.4, -1.42)], [8.1, V3(0, -0.75, -1.45)], [13, V3(0, -0.7, -1.4)],
    [44, V3(0, -2.5, -0.5)], [100, V3(0, -22, 2)], [150, V3(0, -33, 4)], [196, V3(0, -46, 6)], [262, V3(0, -52, 8)],
    [900, V3(0, -55, 30)], [2800, capG(3, 0, -0.5, -1.6)], [4300, capG(3, 0, -0.55, -1.5)], [5400, capG(3, 0, -0.5, -1.5)],
    [16500, capG(3, 0, -0.4, 0)], [46000, capG(4, 0, -1.0, -1.5)], [78000, capG(4, 0, -1.35, -1.4)], [112000, capG(4, 0, -1.2, -1.2)],
    [560000, ORIGIN[4].clone().add(V3(0, -20000, 0))], [2.6e6, V3(ORIGIN[4].x, MECH4_FEET_Y + 8.6e5, ORIGIN[4].z)], [3.8e6, PLANET_T],
  ]);
  const pod = (x, y, z) => POD_G.clone().add(V3(x, y, z));
  const inn = spine([
    [3.0, pod(0, 1.0, -1.31)], [4.4, pod(0, 0.2, -1.4)], [8.2, pod(0, -0.75, -1.45)], [36, pod(0, -1.2, -0.5)], [260, pod(0, -2, 0)],
    [4200, pod(0, 0, 0)], [2.4e4, pod(0, 1500, 0)], [1.05e5, V3(0, lerp(POD_G.y, ORIGIN[4].y, 0.65), lerp(POD_G.z, ORIGIN[4].z, 0.65))],
    [5.2e5, ORIGIN[4].clone()], [3.75e6, PLANET_T],
  ]);

  const K = (arr) => loopSpline(arr);
  const yaw = K([[0, 41], [1.1, 38], [2.1, 32], [3.1, 30], [4.0, 30], [5.0, 30], [7.0, 31], [9.0, 24], [10.4, 20], [11.6, 20], [13, 8], [14.8, -20], [16.3, -29], [17.4, -30], [18.4, -14], [20.4, 17], [22.6, 29], [24.8, 13], [26.4, 11.25], [28.2, -12], [29.6, -28], [31.2, -24], [32.6, -4], [33.7, 11.25], [35.2, 22], [36.4, 29], [37.4, 30], [38.4, 33], [39.3, 39.5]]);
  const pitch = K([[0, 3], [1.1, 4], [2.1, 13], [3.1, 11], [4.0, 8], [5.0, 8], [7.0, 5], [9.0, 8], [10.4, 10], [11.6, 8], [13, 5], [14.8, 1], [16.3, -1], [18.4, 4], [20.4, 8], [22.6, 11], [24.8, 7], [26.4, 12], [27.2, 46], [28.2, 52], [29.6, 45], [31.2, 44], [32.6, 46], [33.7, 28], [35.2, 38], [36.4, 30], [37.4, 14], [38.4, 8], [39.3, 4]]);
  const focal = K([[0, 55], [1.1, 52], [2.1, 33], [3.1, 29], [4.0, 28], [5.0, 38], [7.0, 34], [9.0, 28], [10.4, 25], [11.6, 28], [13, 40], [14.8, 30], [16.3, 24], [18.4, 34], [20.4, 29], [22.6, 25], [24.8, 25], [26.4, 30], [28.2, 38], [29.6, 40], [31.2, 40], [32.6, 40], [33.7, 32], [35.2, 30], [36.4, 34], [37.4, 31], [38.4, 40], [39.3, 52]]);
  const fstop = K([[0, 1.8], [1.1, 2.1], [2.1, 3.5], [3.1, 5.6], [4.0, 8], [10, 8], [20, 8], [30, 8], [36.4, 8], [37.4, 6.3], [38.4, 3.2], [39.3, 1.9]]);
  // vertical lens shift: >0 moves the subject up in the frame (NDC units)
  const shift = K([[0, 0.09], [1.1, 0.11], [2.1, 0.10], [3.1, 0.14], [4.0, 0.16], [5.0, 0.14], [7.0, 0.12], [9.0, 0.10], [11.6, 0.12], [13, 0.12], [14.8, 0.06], [16.3, 0.02], [18.4, 0.08], [20.4, 0.08], [22.6, 0.08], [24.8, 0.10], [26.4, 0.10], [28.2, 0.09], [29.6, 0.10], [31.2, 0.11], [32.6, 0.08], [34, 0.06], [36.4, 0.10], [37.4, 0.12], [38.4, 0.13], [39.3, 0.09]]);
  const expo = K([[0, 0.80], [2, 0.82], [4, 0.88], [5.5, 0.9], [11, 1.0], [13, 1.0], [16, 1.02], [18.5, 0.95], [22, 0.95], [25, 0.95], [26.9, 1.0], [27.15, 1.18], [27.5, 1.22], [28.3, 1.06], [29, 1.08], [31, 1.08], [32.3, 1.2], [33, 0.94], [35, 0.9], [36.5, 0.96], [38, 1.02], [39.3, 0.80]]);

  return function camera(t) {
    t = ((t % LOOP) + LOOP) % LOOP;
    const d = Math.exp(logD(t));
    const inbound = t >= 31.4;
    const wIn = smooth(30.9, 31.9, t);   // blend the two zoom spines: a hard switch at 31.4 s doubled the frame
    let target = wIn <= 0 ? out(d) : wIn >= 1 ? inn(d) : out(d).lerp(inn(d), wIn);
    // near the pilot the target is its eye, which turns toward us
    if (d < 6.5) {
      const eg = eyeAt(t);
      if (inbound) eg.add(POD_G);
      target = eg.lerp(target, smooth(3.1, 6.5, d));
    }
    const yw = yaw(t) * DEG, pt = pitch(t) * DEG;
    const dir = V3(Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt));
    const pos = target.clone().addScaledVector(dir, d);
    const f = focal(t);
    // gentle operator drift (periodic)
    const w = TAU / LOOP;
    const jx = 0.0011 * Math.sin(w * 17 * t + 1.0) + 0.0007 * Math.sin(w * 41 * t);
    const jy = 0.0009 * Math.sin(w * 23 * t + 2.0) + 0.0005 * Math.sin(w * 53 * t + 0.4);
    const fwd = dir.clone().negate();
    const right = new THREE.Vector3().crossVectors(fwd, V3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd);
    fwd.addScaledVector(right, jx).addScaledVector(up, jy).normalize();
    right.crossVectors(fwd, V3(0, 1, 0)).normalize();
    up.crossVectors(right, fwd);
    // focus sits on the iris when we are close, on the subject otherwise
    const focus = d + 0.16 * (1 - smooth(3.4, 6.0, d));
    return {
      t, d, pos, target, fwd, right, up, inbound,
      focal: f, tanY: 15 / f, tanX: 12 / f,
      focus, aperture: (f / 1000) / fstop(t) / 2, shiftY: shift(t), exposure: expo(t),
    };
  };
}

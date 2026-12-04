// ---------------------------------------------------------------- choreography: every function is a pure function of t
// Site frame: origin on the sea below the opening, x east, y up, z south (north = -z). Planet centre (0,-R,0).
const CENTER = [0, -PHYS.R, 0];
const WIND_DIR = [1, 0, 0]; // the storm wind blows east

// ------------------------------------------------ light front (ignition comes from `let there = light`)
const FRONT = {
  // the star ignites exactly where the cursor stands when Enter is pressed: at the end of the typed line
  get p0() {
    if (!this.cache) {
      const text = PROGRAM[0].code, s = TEXT_BIG;
      const w = (FONT.widthUnits(text) + 3.4) * s;
      const cx = 960 - w / 2 + text.length * FONT.ADV * s - 0.6 * s;
      const b = eulerBasis(0, 3, 0), tanX = Math.tan(26 * DEG) * 16 / 9; // the camera of the first second
      const d = [0, 1, 2].map(i => b.f[i] + b.r[i] * ((cx - 960) / 960) * tanX);
      this.cache = [d[0] * 340, 6000 + d[1] * 340, d[2] * 340];
    }
    return this.cache;
  },
  // (time, log10 radius in metres): the first metres are slow enough to watch the sphere swallow the camera,
  // then it races to the sky. The WGSL frontArrive() is the inverse of this same table.
  LAW: [[1.0, -0.5], [1.10, 1.35], [1.27, 2.10], [1.45, 2.62], [1.52, 3.55], [1.66, 4.5], [1.86, 5.6], [2.20, 7.0], [2.85, 8.75]],
  radius(t) {
    const t0 = useValue(t, 'light');
    if (t0 === null || t < t0) return 0;
    const L = this.LAW, u = t - t0 + 1.0;
    let i = 0;
    while (i < L.length - 2 && L[i + 1][0] <= u) i++;
    const [a, ra] = L[i], [b, rb] = L[i + 1];
    return Math.pow(10, ra + (rb - ra) * (u - a) / (b - a));
  },
  arrive(d) {
    const L = this.LAW, x = Math.log10(Math.max(d, 0.32));
    let i = 0;
    while (i < L.length - 2 && L[i + 1][1] <= x) i++;
    const [a, ra] = L[i], [b, rb] = L[i + 1];
    return PROGRAM[0].enter - 1.0 + a + (b - a) * (x - ra) / (rb - ra);
  },
};

// ------------------------------------------------ when each line of the program is written in galaxies (picture and bells)
const LINE_TIMES = [43.0, 43.17, 43.34, 43.51, 43.68, 43.85, 44.02, 44.15];

// ------------------------------------------------ storm weather
const stormCenter = spline([[0, [200, -4200]], [8.2, [200, -4200]], [10.0, [3500, 600]], [11.6, [12500, 8500]], [27, [16000, 11000]]], { startFlat: true, endFlat: true });
const stormAmount = spline([[0, 1], [8.5, 1], [11.5, 0.8], [15, 0.7], [27, 0.7]], { mono: true });
const nearCover = spline([[0, 0.64], [8.5, 0.64], [11.5, 0.36], [19, 0.38], [27, 0.45]], { mono: true });

// ------------------------------------------------ wind
function windRamp(t) { // the wind arrives at the Enter of sea.wind
  const w = useValue(t, 'seaWind');
  if (w <= 3) return 0;
  return smoother(PROGRAM[1].enter - 0.05, PROGRAM[1].enter + 1.1, t);
}

// ------------------------------------------------ camera, near-surface part (t < 19)
const posKeys = spline([
  [0.0, [0, 6000, 0]], [1.0, [0, 6000, 0]], [1.22, [0, 6000, 0]],
  [1.50, [0, 6130, 420]], [1.90, [60, 6050, 1000]], [2.30, [150, 5250, 850]],
  [2.70, [230, 3700, 200]], [3.20, [200, 2550, -520]], [3.70, [90, 1650, -1080]],
  [4.30, [10, 780, -1560]], [4.85, [-8, 120, -1960]], [5.50, [-30, 40, -2050]],
  [6.30, [14, 30, -2170]], [7.10, [4, 24, -2290]], [8.00, [0, 23, -2420]],
  [8.45, [4, 40, -2490]], [9.20, [-20, 700, -2660]], [10.10, [-10, 3000, -3000]],
  [11.00, [0, 4350, -3420]], [12.30, [60, 2650, -3680]], [13.60, [110, 1500, -3860]],
  [15.00, [150, 1180, -3990]], [16.40, [165, 1330, -4130]], [17.60, [235, 1700, -4750]], [19.00, [200, 2300, -5500]],
], { startFlat: true });

// yaw (right positive), pitch (up positive), roll, vertical fov
const angKeys = spline([
  [0.0, [0, 3, 0, 52]], [1.0, [0, 3, 0, 52]], [1.22, [0, 3, 0, 52]],
  [1.50, [-2, 1, 5, 57]], [1.90, [-9, -8, -9, 60]], [2.30, [-12, -38, -24, 62]],
  [2.70, [-7, -52, -9, 62]], [3.20, [5, -34, 20, 62]], [3.70, [9, -22, -16, 60]],
  [4.30, [2, -17, 9, 58]], [4.85, [-1, -5, -3, 58]], [5.50, [-34, -2, -12, 62]],
  [6.30, [-27, -1, 12, 60]], [7.10, [-5, -1, 4, 60]], [8.00, [1, 1, -9, 64]],
  [8.45, [5, 12, -13, 62]], [9.20, [-2, 40, 8, 58]], [10.10, [-8, 14, 12, 52]],
  [11.00, [-9, 3.0, 0, 46]], [12.30, [-9, 7, -1.5, 34]], [13.60, [-8.5, 11, -2, 29]],
  [15.00, [-8, 12.6, 0, 27]], [15.70, [-7, 13.5, 0.8, 30]], [16.40, [-5, 14.5, 1.8, 44]], [17.40, [1, 17, 8, 58]], [18.30, [-8, 20, -7, 62]], [19.00, [-4, 22, 0, 62]],
]);

// ------------------------------------------------ Moon
// apparent direction from a fixed reference observer; distance from the program value
const MOON_OBS = [0, 2700, -3900];
const moonAz = spline([[0, -33], [5, -33], [10, -13], [11, -10.5], [12.5, -10], [14, -9], [15, -8], [19, -8]], { mono: true });
const moonEl = spline([[0, 4.6], [5, 4.6], [10, 5.2], [11, 5.8], [12.3, 8.5], [14, 16], [15, 19.5], [19, 19.5]], { mono: true });
const ENTER_MOON = PROGRAM[2].enter;
const BREAK_T = 15.0; // Roche crossing, on a downbeat
function moonDistance(t) { // metres, centre to centre
  const start = 384400e3;
  if (t < ENTER_MOON) return useValue(t, 'moonDistance') * 1000;
  const goal = useValue(t, 'moonDistance') * 1000;
  if (goal >= start) return start;
  const inside = goal < PHYS.roche;
  const cross = inside ? PHYS.roche : goal;
  if (t <= BREAK_T) {
    const s = clamp((t - ENTER_MOON) / (BREAK_T - ENTER_MOON));
    return start * Math.pow(cross / start, 1 - Math.pow(1 - s, 1.6)); // fast at first, so the swollen Moon lingers
  }
  return lerp(cross, goal, smooth(BREAK_T, BREAK_T + 0.7, t));
}
function moonPosAt(t) { // planet-site coordinates
  const d = moonDistance(t);
  if (t >= BREAK_T) return V.add(CENTER, V.mul(ORBIT.er, d));
  const a = dirAzEl(moonAz(t), moonEl(t));
  const o = V.sub(MOON_OBS, CENTER);
  const b = V.dot(o, a);
  const lam = -b + Math.sqrt(Math.max(0, b * b + d * d - V.dot(o, o)));
  return V.add(MOON_OBS, V.mul(a, lam));
}
const moonBreaks = t => moonDistance(t) <= PHYS.roche + 1;

// ------------------------------------------------ orbit frame of the debris (ring plane)
// radial axis points at the Moon when it breaks; tangent chosen so the arc climbs the sky at ~60 degrees
const ORBIT = (() => {
  const finalGoal = FINAL().moonDistance * 1000;
  const a = dirAzEl(-8, 19.5);
  const o = V.sub(MOON_OBS, CENTER);
  const b = V.dot(o, a);
  const lam = -b + Math.sqrt(b * b + PHYS.roche * PHYS.roche - V.dot(o, o));
  const er = V.norm(V.sub(V.add(MOON_OBS, V.mul(a, lam)), CENTER));
  const fwd = dirAzEl(-7.5, 15);
  const right = V.norm(V.cross(fwd, [0, 1, 0]));
  const up = V.cross(right, fwd);
  const beta = 58 * DEG;
  let et = V.add(V.mul(right, Math.cos(beta)), V.mul(up, Math.sin(beta)));
  et = V.norm(V.sub(et, V.mul(er, V.dot(et, er))));
  const n = V.norm(V.cross(er, et));
  return { er, et, n, a: finalGoal };
})();

// debris clock: compressed seconds of orbital time since the breakup
const TAU_K = 20000; // maximum time compression of the Keplerian shear
function debrisTau(t) {
  // d(tau)/dt = TAU_K * smooth(15.6, 17.0, t), integrated in closed form
  const a = 15.6, b = 17.0;
  if (t <= a) return 0;
  const u = clamp((t - a) / (b - a));
  let v = (b - a) * (u * u * u - 0.5 * u * u * u * u);
  if (t > b) v += t - b;
  return TAU_K * v;
}

// quadrupole coherence of the debris (drives how much tide is left): |<exp(2 i theta)>|
const quadTable = (() => {
  const rng = mulberry32(5);
  const pts = [];
  while (pts.length < 1500) {
    const x = rng() * 2 - 1, y = rng() * 2 - 1, z = rng() * 2 - 1;
    if (x * x + y * y + z * z <= 1) pts.push([x * PHYS.Rm, y * PHYS.Rm]);
  }
  const a = FINAL().moonDistance * 1000;
  const n = r => Math.sqrt(PHYS.muE / (r * r * r));
  const nA = n(a);
  const at = tau => {
    let c = 0, s = 0;
    for (const [x, y] of pts) {
      const th = y / a + (n(a + x) - nA) * tau;
      c += Math.cos(2 * th); s += Math.sin(2 * th);
    }
    return Math.hypot(c, s) / pts.length;
  };
  const a0 = at(0), out = [];
  for (let i = 0; i <= 400; i++) out.push(at(i * 500) / a0);
  return out;
})();
function tideCoherence(t) {
  const x = clamp(debrisTau(t) / 500, 0, 399.999), i = Math.floor(x);
  return lerp(quadTable[i], quadTable[i + 1], x - i);
}

// ------------------------------------------------ tide: a real displacement of the ocean
const tideCentreDist = spline([[11, 70e3], [13, 34e3], [14, 24e3], [15, 18e3], [17, 14e3], [19, 13e3], [27, 13e3]], { mono: true });
function tideAt(t) {
  const d = moonDistance(t);
  const h0 = t < ENTER_MOON ? 0 : PHYS.tide(d) * (1 - smooth(21.0, 22.0, t) * 0.0);
  const dir = dirAzEl(-9, 0);
  const coh = t > BREAK_T ? 0.22 + 0.78 * tideCoherence(t) : 1;
  return { h0: h0 * coh, full: h0, dir: [dir[0], dir[2]], centre: tideCentreDist(Math.max(11, t)), along: 7e3, across: 10.5e3 };
}
function tideHeight(T, x, z) {
  const along = x * T.dir[0] + z * T.dir[1], across = -x * T.dir[1] + z * T.dir[0];
  const g = Math.exp(-Math.pow((along - T.centre) / T.along, 2) - Math.pow(across / T.across, 2));
  return T.h0 * (0.04 + 0.96 * g);
}

// ------------------------------------------------ launch trajectory: integrated from `camera.speed`
const ASCENT = (() => {
  const P19 = posKeys(19.0);
  const p0 = V.sub(P19, CENTER);
  const r0 = V.len(p0), up = V.norm(p0);
  const n = ORBIT.n;
  const off = V.dot(up, n);
  const heading = V.norm(V.mul(V.sub(n, V.mul(up, off)), -Math.sign(off)));
  const delta = Math.asin(Math.abs(off));
  const rc = ORBIT.a;
  const h0 = r0 - PHYS.R;
  // The stated time compression of the climb, as [film second, second of flight]: about 1x at lift-off, 7x through
  // the clouds and aurora, up to about 2,300x on the way to the ring, 80x while looking back. Where the camera is
  // at that flight time is not written anywhere: it comes out of integrating the typed speed.
  const CLOCK = [[19.0, 0], [19.1, 0.1186], [19.22, 0.3111], [19.32, 0.454], [19.43, 0.581], [19.52, 0.6286], [19.62, 0.7003],
    [19.71, 0.9274], [19.8, 1.2662], [20.07, 2.741], [20.35, 5.164], [20.62, 7.569], [20.9, 9.85], [21.2, 10.93], [21.5, 13.5],
    [21.77, 28.9], [22.05, 84.45], [22.32, 257.25], [22.6, 740.6], [22.8, 1200.6], [23.0, 1512.8], [23.25, 1560.2],
    [23.5, 1575.7], [24.0, 1634.4], [24.5, 1687.3], [25.75, 1776.6], [27.0, 1833.5], [29.0, 1901.0], [31.0, 1949.3]];
  const logClock = spline(CLOCK.map(([t, s]) => [t, Math.log(s + 0.5)]), { mono: true });
  const flightTime = t => t <= 19 ? 0 : Math.max(0, Math.exp(logClock(t)) - 0.5);
  // 2D two-body flight from the launch point at the given speed and flight-path angle (RK4)
  function fly(speed, gamma) {
    let x = 0, y = r0, vx = Math.cos(gamma) * speed, vy = Math.sin(gamma) * speed, tau = 0;
    const acc = (x, y) => { const r = Math.hypot(x, y), k = -PHYS.muE / (r * r * r); return [k * x, k * y]; };
    const samples = [[0, r0 - PHYS.R, 0]];
    let guard = 0;
    while (guard++ < 40000) {
      const r = Math.hypot(x, y);
      const dt = clamp((r - PHYS.R + 3000) / speed * 0.01, 0.02, 20);
      const k1 = acc(x, y);
      const k2 = acc(x + vx * dt / 2, y + vy * dt / 2);
      const k3 = acc(x + (vx + k1[0] * dt / 2) * dt / 2, y + (vy + k1[1] * dt / 2) * dt / 2);
      const k4 = acc(x + (vx + k2[0] * dt / 2) * dt, y + (vy + k2[1] * dt / 2) * dt);
      const nx = x + dt * (vx + dt / 6 * (k1[0] + k2[0] + k3[0]));
      const ny = y + dt * (vy + dt / 6 * (k1[1] + k2[1] + k3[1]));
      vx += dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      vy += dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      x = nx; y = ny; tau += dt;
      const rr = Math.hypot(x, y);
      samples.push([tau, rr - PHYS.R, Math.atan2(x, y)]);
      if (rr > PHYS.R + 40000e3) break;
    }
    return samples;
  }
  const interp = (table, col, val, out) => { // lookup column `out` by monotone column `col`
    let a = 0, b = table.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (table[m][col] <= val) a = m; else b = m; }
    const f = clamp((val - table[a][col]) / (table[b][col] - table[a][col] || 1));
    return lerp(table[a][out], table[b][out], f);
  };
  const flights = new Map();
  function flightFor(speed) {
    let hit = flights.get(speed);
    if (!hit) {
      // the flight-path angle is the one that crosses the ring plane at the ring's radius
      const sweepAtRing = g => { const s = fly(speed, g); for (const q of s) if (q[1] + PHYS.R >= rc) return q[2]; return s[s.length - 1][2]; };
      let lo = 35 * DEG, hi = 88 * DEG;
      for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (sweepAtRing(m) > delta) lo = m; else hi = m; }
      const gamma = (lo + hi) / 2;
      hit = { gamma, table: fly(speed, gamma) };
      flights.set(speed, hit);
    }
    return hit;
  }
  const stateAt = t => {
    // camera.speed is read from the executed program; before its Enter there is no climb
    const speed = t >= 19 ? useValue(t, 'cameraSpeed') : 0;
    let alt = h0, phi = 0;
    if (speed > 0) {
      const table = flightFor(speed).table, tau = flightTime(t);
      alt = Math.max(h0, interp(table, 0, tau, 1));
      phi = interp(table, 0, tau, 2);
    }
    const dir = V.add(V.mul(up, Math.cos(phi)), V.mul(heading, Math.sin(phi)));
    // after the ring crossing the climb leans out of the ring plane, so the whole system opens up below
    const lift = 5200e3 * smoother(23.3, 26.3, t);
    // the look back is flown, not parked: the camera sweeps round the planet and falls away, arriving at 27 s
    const swing = smoother(23.5, 24.5, t) * (1 - smoother(24.3, 27.0, t));
    const rel = V.add(V.mul(dir, PHYS.R + alt), V.mul(ORBIT.n, lift));
    const pos = V.add(CENTER, V.mul(V.rot(rel, ORBIT.n, 30 * DEG * swing), 1 - 0.22 * swing));
    return { pos, up: dir, alt: alt };
  };
  // planning (the world is built before the line is typed, so it asks the finished program)
  const planned = flightFor(FINAL().cameraSpeed);
  const altAt = t => t <= 19 ? h0 : Math.max(h0, interp(planned.table, 0, flightTime(t), 1));
  // the deck the camera punches through stands where the climb passes 8.4 km (site coordinates: x, z)
  let lo2 = 19.0, hi2 = 21.0;
  for (let i = 0; i < 40; i++) { const m = (lo2 + hi2) / 2; if (altAt(m) < 8400) lo2 = m; else hi2 = m; }
  const at = stateAt(lo2).pos;
  const deck = [at[0] + heading[0] * 700, at[2] + heading[2] * 700];
  return { gamma: planned.gamma, delta, heading, up, altAt, flightTime, stateAt, flightFor, h0, deck };
})();

// ------------------------------------------------ orientation helpers
const basisFrom = (fwd, upHint) => {
  const f = V.norm(fwd);
  const r = V.norm(V.cross(f, upHint));
  return { f, r, u: V.cross(r, f) };
};
function eulerBasis(yaw, pitch, roll) {
  const f = dirAzEl(yaw, pitch);
  const r0 = [Math.cos(yaw * DEG), 0, Math.sin(yaw * DEG)];
  const u0 = V.cross(r0, f);
  const c = Math.cos(roll * DEG), s = Math.sin(roll * DEG);
  const r = V.sub(V.mul(r0, c), V.mul(u0, s));
  const u = V.add(V.mul(u0, c), V.mul(r0, s));
  return { f, r, u };
}
// quaternions from a basis (columns r, u, -f)
function quatFrom(b) {
  const m00 = b.r[0], m10 = b.r[1], m20 = b.r[2], m01 = b.u[0], m11 = b.u[1], m21 = b.u[2], m02 = -b.f[0], m12 = -b.f[1], m22 = -b.f[2];
  const tr = m00 + m11 + m22;
  let q;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; }
  else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; q = [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; q = [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; }
  else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; q = [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s]; }
  return q;
}
function quatSlerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) { b = b.map(x => -x); d = -d; }
  if (d > 0.9995) { const q = a.map((x, i) => x + (b[i] - x) * t); const l = Math.hypot(...q); return q.map(x => x / l); }
  const om = Math.acos(d), s = Math.sin(om);
  return a.map((x, i) => (x * Math.sin((1 - t) * om) + b[i] * Math.sin(t * om)) / s);
}
function basisFromQuat(q) {
  const [x, y, z, w] = q;
  const r = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)];
  const u = [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)];
  const back = [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
  return { r, u, f: V.mul(back, -1) };
}
const slerpBasis = (a, b, t) => basisFromQuat(quatSlerp(quatFrom(a), quatFrom(b), t));

// ------------------------------------------------ the orbital vantage (24-27 s) and the sun for it
const VANTAGE = (() => {
  const st = ASCENT.stateAt(25.2);
  const p = st.up; // planet -> camera
  const east = V.norm(V.cross([0, 1, 0], p));
  const sunsetDir = dirAzEl(96, -8);
  let side = V.norm(V.sub(sunsetDir, V.mul(p, V.dot(sunsetDir, p))));
  // swung toward the ring plane so that the rings lay their shadow across a hemisphere
  const turn = -30 * DEG, w = V.cross(p, side);
  side = V.norm(V.add(V.mul(side, Math.cos(turn)), V.mul(w, Math.sin(turn))));
  const phase = 103 * DEG;
  let sun = V.norm(V.add(V.mul(p, Math.cos(phase)), V.mul(side, Math.sin(phase))));
  // low over the ring plane: the shadow then falls across the face of the planet and not behind the ring
  sun = V.norm(V.add(V.sub(sun, V.mul(ORBIT.n, V.dot(sun, ORBIT.n))), V.mul(ORBIT.n, -0.14)));
  return { p, side, sun, east };
})();

const sunKeys = [
  [0, dirAzEl(37, 5.5)], [2.6, dirAzEl(34, 7)], [5, dirAzEl(24, 10)], [8.5, dirAzEl(48, 15)], [10.3, dirAzEl(66, 11)],
  [12, dirAzEl(96, 7)], [15, dirAzEl(114, 4)], [19, dirAzEl(113, 3.2)], [20.6, dirAzEl(110, -4)], [22.2, dirAzEl(104, -8)],
  [24.6, VANTAGE.sun], [60, VANTAGE.sun],
];
function sunDirAt(t) {
  let i = 0;
  while (i < sunKeys.length - 2 && sunKeys[i + 1][0] <= t) i++;
  const [t0, a] = sunKeys[i], [t1, b] = sunKeys[i + 1];
  return V.slerp(a, b, smooth(t0, t1, t));
}

// ------------------------------------------------ the star (30 solar masses)
function starAt(t) {
  const mass = useValue(t, 'sunMass');
  const S = PHYS.star(mass);
  // ease-out: the Enter is felt at once
  const g = t < 27 ? 0 : 1 - Math.pow(1 - clamp((t - 27.0) / 0.95), 2.6);
  const base = PHYS.star(1);
  const swell = 1 + 2.1 * smoother(27.5, 28.9, t);
  // radius in solar radii, temperature from constant luminosity while swelling
  const R = lerp(base.R, S.R, g) * swell;
  const L = Math.exp(lerp(Math.log(base.L), Math.log(S.L), g));
  const T = 5772 * Math.pow(L / (R * R), 0.25);
  const collapses = S.collapses;
  let radius = R * PHYS.Rsun, visible = 1, infall = 0, shrink = 1, hot = T;
  if (collapses && t >= 29.0) {
    if (t < SN_T) {
      // core collapse in sight: the surface falls in, ever faster, to a pinpoint by 29.45 and heats as it goes
      infall = clamp((t - 29.0) / 0.45);
      shrink = Math.max(0.02, 1 - Math.pow(infall, 1.55));
      radius *= shrink;
      hot = T * (1 + 1.6 * infall * infall);
    } else {
      radius *= 0.0005; visible = 0; infall = 1; shrink = 0.0005;
    }
  }
  const pos = V.add(CENTER, V.mul(VANTAGE.sun, PHYS.AU));
  return { pos, radius, L, T: hot, visible, collapses, mass, infall, shrink };
}
// supernova shock radius (m)
const SN_T = 29.5, SN_HIT = 31.0;
const nebLog = spline([[31.0, Math.log10(1.496e11)], [31.6, 11.46], [32.4, 12.9], [33.4, 15.02], [34.4, 16.14], [35.0, 16.33], [36.0, 16.45], [38.0, 16.5], [60, 16.5]], { mono: true });
function shockRadius(t) {
  if (t < SN_T) return 0;
  if (t <= SN_HIT) return PHYS.AU * Math.pow((t - SN_T) / (SN_HIT - SN_T), 0.62);
  return Math.pow(10, nebLog(t));
}

// ------------------------------------------------ galaxies (restricted N-body, units kpc, Myr, 1e10 Msun)
const GAL = (() => {
  const G = 4.498e-12 * 1e10; // G in kpc^3 Msun^-1 Myr^-2, times 1e10 because masses are in 1e10 Msun
  const M1 = 14, M2 = 9;     // 1e10 Msun
  const SOFT1 = 1.7, SOFT2 = 1.4;
  const mu = G * (M1 + M2);
  const rp = 9.5;            // pericentre, kpc
  const tPeri = 92;          // Myr after the clock starts
  // near-parabolic relative orbit integrated outward from pericentre
  const DT = 0.5, T0 = -20, T1 = 640;
  const orbitN = Math.ceil((T1 - T0) / DT) + 2;
  const rel = new Float64Array(orbitN * 4);
  const soft2 = SOFT1 * SOFT1 + SOFT2 * SOFT2;
  const acc = (x, y) => { const r2 = x * x + y * y + soft2; const k = -mu / (r2 * Math.sqrt(r2)); return [k * x, k * y]; };
  const vp = Math.sqrt(2 * mu / Math.sqrt(rp * rp + soft2)) * 0.985;
  const integrate = (dir) => {
    let x = rp, y = 0, vx = 0, vy = vp, tm = tPeri;
    const idx = tt => Math.round((tt - T0) / DT);
    while (tm >= T0 - DT && tm <= T1 + DT) {
      const i = idx(tm);
      if (i >= 0 && i < orbitN) { rel[i * 4] = x; rel[i * 4 + 1] = y; rel[i * 4 + 2] = vx; rel[i * 4 + 3] = vy; }
      const h = DT * dir;
      const a0 = acc(x, y);
      x += vx * h + 0.5 * a0[0] * h * h; y += vy * h + 0.5 * a0[1] * h * h;
      const a1 = acc(x, y);
      vx += 0.5 * (a0[0] + a1[0]) * h; vy += 0.5 * (a0[1] + a1[1]) * h;
      tm += h;
    }
  };
  integrate(1); integrate(-1);
  // orbit plane basis in galaxy coordinates (disk 1 lies in x-z, normal +y)
  const e1 = V.norm([0.86, 0.12, -0.5]);
  let e2 = V.norm([0.47, 0.30, 0.83]);
  e2 = V.norm(V.sub(e2, V.mul(e1, V.dot(e1, e2))));
  function cores(T) {
    const x = clamp((T - T0) / DT, 0, orbitN - 2), i = Math.floor(x), f = x - i;
    const get = k => lerp(rel[i * 4 + k], rel[(i + 1) * 4 + k], f);
    const r = V.add(V.mul(e1, get(0)), V.mul(e2, get(1)));
    const v = V.add(V.mul(e1, get(2)), V.mul(e2, get(3)));
    const f1 = M2 / (M1 + M2), f2 = M1 / (M1 + M2);
    return { p1: V.mul(r, -f1), p2: V.mul(r, f2), v1: V.mul(v, -f1), v2: V.mul(v, f2) };
  }
  // the host star of the planet: a test particle at 8.2 kpc in disk 1, integrated with the same equations
  const sunPath = (() => {
    const c = cores(0);
    const R0 = 7.6;
    const dir = V.norm([-0.267, 0, 0.964]); // on a spiral arm
    let p = V.add(c.p1, V.mul(dir, R0));
    const vc = Math.sqrt(G * M1 * R0 * R0 / Math.pow(R0 * R0 + SOFT1 * SOFT1, 1.5));
    let v = V.add(c.v1, V.mul(V.norm(V.cross(dir, [0, 1, 0])), vc)); // spin axis -y: prograde with the encounter
    const step = 1, out = [];
    const accel = (q, T) => {
      const k = cores(T);
      let a = [0, 0, 0];
      for (const [cp, m, s] of [[k.p1, M1, SOFT1], [k.p2, M2, SOFT2]]) {
        const d = V.sub(cp, q), r2 = V.dot(d, d) + s * s;
        a = V.add(a, V.mul(d, G * m / (r2 * Math.sqrt(r2))));
      }
      return a;
    };
    for (let T = 0; T <= 620; T += step) {
      out.push(p.slice());
      const a0 = accel(p, T);
      p = V.add(p, V.add(V.mul(v, step), V.mul(a0, 0.5 * step * step)));
      v = V.add(v, V.mul(V.add(a0, accel(p, T + step)), 0.5 * step));
    }
    return out;
  })();
  const sunAtT = T => { const x = clamp(T, 0, 619.999), i = Math.floor(x); return V.lerp(sunPath[i], sunPath[i + 1], x - i); };
  // galaxy coordinates -> world directions, chosen so that the home galaxy's core and band stand behind the planet
  // in the look-back shot (about 25 s)
  const view = orbitLook(ASCENT.stateAt(25.5).pos, 25.5);
  const cw = V.norm(V.add(view.f, V.add(V.mul(view.r, -0.30), V.mul(view.u, 0.24))));
  let band = V.norm(V.add(view.r, V.mul(view.u, 0.55)));
  band = V.norm(V.sub(band, V.mul(cw, V.dot(band, cw))));
  const nw = V.norm(V.cross(cw, band));
  const cg = V.norm([0.267, 0, -0.964]), ng = [0, 1, 0], mg = V.cross(cg, ng), mw = V.cross(cw, nw);
  const col = e => V.add(V.mul(cw, V.dot(cg, e)), V.add(V.mul(nw, V.dot(ng, e)), V.mul(mw, V.dot(mg, e))));
  const ax = col([1, 0, 0]), ay = col([0, 1, 0]), az = col([0, 0, 1]);
  const toWorld = g => [ax[0] * g[0] + ay[0] * g[1] + az[0] * g[2], ax[1] * g[0] + ay[1] * g[1] + az[1] * g[2], ax[2] * g[0] + ay[2] * g[1] + az[2] * g[2]];
  const toGal = w => [V.dot(ax, w), V.dot(ay, w), V.dot(az, w)];
  return { G, M1, M2, SOFT1, SOFT2, cores, sunAtT, toWorld, toGal, axes: [ax, ay, az] };
})();
// simulated time since the clock was set, in Myr
function galaxyTime(t) {
  const scale = useValue(t, 'timeScale');
  if (scale <= 1) return 0;
  const a = PROGRAM[5].enter, ramp = 0.7;
  const u = t - a;
  if (u <= 0) return 0;
  const x = clamp(u / ramp);
  const integ = u < ramp ? ramp * (x * x * x - 0.5 * x * x * x * x) : ramp * 0.5 + (u - ramp);
  return scale * integ / PHYS.Myr;
}

// ------------------------------------------------ camera for the whole film
const KPC = PHYS.kpc;
function surfaceCamera(t) { // t in [0, 19]
  const a = angKeys(t);
  const p = posKeys(t);
  return { pos: p, basis: eulerBasis(a[0], a[1], a[2]), fov: a[3] };
}

let CAMERA_Y_FIX = null; // filled by the wave evaluator (sea-skimming height)

function shake(t, amp) {
  const n = k => Math.sin(t * (17.3 + 3 * k) + k * 1.7) * 0.5 + Math.sin(t * (31.9 + 5 * k) + k * 4.1) * 0.3 + Math.sin(t * (7.1 + k) + k) * 0.2;
  return [n(0) * amp, n(1) * amp, n(2) * amp];
}

const lookBackStart = 22.45, lookBackEnd = 24.95;
// on the way round, look down across the ring sheet instead of into empty sky
function ringSkim(pos) {
  const radial = V.norm(V.sub(pos, CENTER)), n = ORBIT.n;
  const tang = V.norm(V.cross(n, radial));
  const f = V.norm(V.add(tang, V.add(V.mul(radial, -0.4), V.mul(n, -0.46))));
  const u = V.norm(V.sub(V.mul(f, V.dot(n, f)), n));
  return { f, u, r: V.norm(V.cross(f, u)) };
}
function ascentCamera(t) { // t in [19, 27]
  const st = ASCENT.stateAt(t);
  const start = surfaceCamera(19.0);
  // climbing attitude: look up along the flight, horizon still low in the frame
  const radial = st.up;
  const head = V.norm(V.sub(ASCENT.heading, V.mul(radial, V.dot(ASCENT.heading, radial))));
  const f0 = dirAzEl(-8, 0);
  const forwardH = V.norm(V.sub(f0, V.mul(radial, V.dot(f0, radial))));
  const look = (pitch, mixHead) => {
    const hdir = V.norm(V.lerp(forwardH, head, mixHead));
    const f = V.add(V.mul(hdir, Math.cos(pitch * DEG)), V.mul(radial, Math.sin(pitch * DEG)));
    const u = V.add(V.mul(hdir, -Math.sin(pitch * DEG)), V.mul(radial, Math.cos(pitch * DEG)));
    return basisFrom(f, u);
  };
  const pitch = spline([[19, 22], [19.5, 62], [20.2, 48], [20.9, 12], [21.5, 9], [22.1, 40], [22.7, 66], [23.4, 62], [27, 62]], { mono: true })(t);
  const mixHead = smooth(19.8, 22.4, t);
  let b = look(pitch, mixHead);
  if (t < 19.55) b = slerpBasis(start.basis, b, smoother(19.0, 19.55, t));
  // turn back to the planet, smoothly, at a bounded rate
  if (t > lookBackStart) b = slerpBasis(b, ringSkim(st.pos), smoother(lookBackStart, 23.75, t));
  if (t > 23.45) b = slerpBasis(b, orbitLook(st.pos, t), smoother(23.45, lookBackEnd, t));
  const fov = spline([[19, 62], [20, 72], [21.5, 70], [22.6, 68], [23.7, 56], [25.0, 43], [27, 41]], { mono: true })(t);
  const roll = Math.sin((t - 19) * 1.3) * 9 * smooth(19.2, 20.5, t) * (1 - smooth(23.2, 24.8, t));
  if (roll) b = { f: b.f, r: V.rot(b.r, b.f, roll * DEG), u: V.rot(b.u, b.f, roll * DEG) };
  return { pos: st.pos, basis: b, fov };
}
function orbitLook(pos, t) { // planet a little left of centre, sunlit limb to the right
  const toC = V.norm(V.sub(CENTER, pos));
  const sun = VANTAGE.sun;
  let right = V.norm(V.sub(sun, V.mul(toC, V.dot(sun, toC))));
  const upv = V.norm(V.cross(right, toC));
  const off = lerp(7, 9, smooth(25, 27, t)) * DEG;
  const f = V.norm(V.add(V.mul(toC, Math.cos(off)), V.add(V.mul(right, Math.sin(off)), V.mul(upv, -0.02))));
  const r = V.norm(V.cross(f, upv));
  return { f, r, u: V.cross(r, f) };
}
function starLook(pos, t, w) { // planet on the left third, star on the right
  const toC = V.norm(V.sub(CENTER, pos));
  const toS = V.norm(V.sub(starAt(t).pos, pos));
  const f = V.slerp(toC, toS, w);
  const base = orbitLook(pos, t);
  let u = base.u;
  u = V.norm(V.sub(u, V.mul(f, V.dot(u, f))));
  return { f, r: V.norm(V.cross(f, u)), u };
}
// frozen: the deep-space path (and every frame after 33 s) is built from this exact pose
function starCameraAt31() {
  const t = 31.0;
  const st = ASCENT.stateAt(t);
  const a = orbitLook(st.pos, 27.0);
  const swing = smoother(27.0, 28.9, t);
  const fov = spline([[27, 41], [28.5, 66], [29.5, 70], [31, 66]], { mono: true })(t);
  const back = 1 + 0.52 * swing;
  const radial = V.sub(st.pos, CENTER);
  const away = V.norm(V.sub(CENTER, starAt(27.0).pos));
  const pos = V.add(CENTER, V.mul(V.slerp(V.norm(radial), away, 0.22 * swing), V.len(radial) * back));
  const basis = slerpBasis(a, starLook(pos, Math.max(27, t), 0.47), smoother(27.0, 28.5, t));
  const j = t > SN_T ? shake(t, 0.006 * Math.exp(-(t - SN_T) * 2.2)) : [0, 0, 0];
  return { pos, basis: { f: V.norm(V.add(basis.f, j)), r: basis.r, u: basis.u }, fov };
}
// star and planet stand far apart: the camera falls back and swings behind the planet, away from the star,
// until both fit without a very wide lens (which would stretch the star into an egg). It begins before the
// Enter at 27, so that the star is already in the frame when its mass is rewritten
const starFov = spline([[25.4, 43], [26.2, 51], [27.0, 61], [27.8, 65], [28.9, 69], [29.5, 70], [31, 66]], { mono: true });
// how far the camera swings back toward the lit side while the blast lights it (0 again before the shock arrives)
const LIT_SWING = 0.28;
function starRig(t) {
  const st = ASCENT.stateAt(t);
  const swing = smoother(25.7, 28.7, t);
  const back = 1 + 0.52 * swing;
  const radial = V.sub(st.pos, CENTER);
  const away = V.norm(V.sub(CENTER, starAt(27.0).pos));
  const lit = LIT_SWING * smoother(29.55, 30.2, t) * (1 - smoother(30.35, 31.0, t));
  const pos = V.add(CENTER, V.mul(V.slerp(V.norm(radial), away, 0.22 * swing - lit), V.len(radial) * back));
  return { pos, basis: starLook(pos, t, 0.47), fov: starFov(t) };
}
function starCamera(t) { // t in [25.4, 31]
  let c = starRig(t);
  const w = smoother(25.4, 26.95, t);
  if (w < 1) {
    const a = ascentCamera(t);
    c = { pos: V.lerp(a.pos, c.pos, w), basis: slerpBasis(a.basis, c.basis, w), fov: lerp(a.fov, c.fov, w) };
  }
  if (t > SN_T) {
    // the light of the detonation kicks the camera; it settles before the shock itself arrives at 31
    const u = t - SN_T;
    const kick = smooth(0, 0.07, u) * Math.exp(-u * 3.4) * (1 - smoother(30.5, 30.95, t));
    const j = shake(t * 1.7, 0.016 * kick);
    const dist = V.len(V.sub(c.pos, CENTER));
    const push = 0.07 * smoother(SN_T, SN_T + 0.22, t) * (1 - smoother(29.9, 30.95, t));
    c = {
      pos: V.add(c.pos, V.mul(c.basis.f, -dist * push)),
      basis: { f: V.norm(V.add(c.basis.f, j)), r: c.basis.r, u: c.basis.u },
      fov: c.fov + 2.5 * kick,
    };
  }
  return c;
}

// deep space: focus point + distance (logarithmic) + direction
const DEEP = (() => {
  const T = 31.0;
  let cache = null;
  function build() {
    const c31 = starCameraAt31();
    const S = starAt(T).pos;
    const rel = V.sub(c31.pos, S);
    const d31 = V.len(rel), n31 = V.norm(rel);
    cache = { c31, S, d31, n31 };
    return cache;
  }
  return { T, get: () => cache || build() };
})();

const logD = spline([
  [31.0, Math.log10(1.496e11)], [31.6, 11.62], [32.4, 13.1], [33.4, 15.3], [34.4, 16.62], [35.0, 16.86],
  [35.7, 18.15], [36.4, 20.2], [37.2, 20.62], [38.2, 20.80], [39.6, 20.90], [40.6, 21.02], [41.0, 21.2],
  [41.5, 22.75], [42.0, 24.2], [42.5, 25.35], [43.05, 25.93], [43.5, 26.0], [45.0, 26.0], [60, 26.0],
], { mono: true });

// distance from the planet while the camera leaves it (log10 metres)
const STRIP_END = 34.0;
const leave = (() => {
  let f = null;
  return t => {
    if (!f) {
      const c31 = DEEP.get().c31;
      const rel = V.sub(c31.pos, CENTER);
      const L0 = V.len(rel), end = remnantCamera(STRIP_END);
      const L1 = V.len(V.sub(end.pos, CENTER));
      const S = DEEP.get().S;
      const away = V.norm(V.sub(CENTER, S));                         // the direction the tail streams
      const n0 = V.norm(rel);
      let side = V.norm(V.sub(n0, V.mul(away, V.dot(n0, away))));    // seen from the side
      const n1 = V.norm(V.sub(end.pos, CENTER));
      // the remnant grows by orders of magnitude: pace the way out in remnant radii, so that its shell
      // takes half a second to pass and does not snap by in a few frames
      const logL = spline([[31.0, Math.log10(L0)], [31.5, 7.50], [32.0, 7.66], [32.45, 8.0], [32.8, nebLog(32.8) - 1.45], [33.2, nebLog(33.2) - 0.55],
        [33.6, nebLog(33.6) - 0.12], [STRIP_END, Math.log10(L1)]], { mono: true });
      f = { c31, L0, away, n0, side, n1, logL };
    }
    return f;
  };
})();
function deepCamera(t) {
  const rc = remnantCamera(t);
  if (t >= STRIP_END) return rc;
  const q = leave(t);
  const ld = q.logL(t), L = Math.pow(10, ld);
  let n = V.slerp(q.n0, q.side, smoother(31.0, 32.2, t) * 0.8);
  n = V.slerp(n, q.n1, smoother(32.3, STRIP_END, t));
  const pos = V.add(CENTER, V.mul(n, L));
  // look at the planet and a little way down its tail; once planet and star are a speck apart, at the remnant
  const target = V.add(CENTER, V.mul(q.away, PHYS.R * 3.1 * smoother(31.0, 32.2, t)));
  const upHint = V.slerp(q.c31.basis.u, rc.basis.u, smoother(31.4, STRIP_END, t));
  let basis = basisFrom(V.sub(target, pos), upHint);
  basis = slerpBasis(q.c31.basis, basis, smoother(31.0, 31.75, t));
  basis = slerpBasis(basis, rc.basis, smoother(31.95, STRIP_END + 0.05, t));
  let fov = lerp(64, rc.fov, smoother(31.6, STRIP_END, t));
  let at = pos;
  if (t < 32.8) {
    const u = t - 30.99;
    if (u > 0) {
      const gate = 1 - smoother(32.2, 32.8, t);
      const hit = smooth(0, 0.05, u) * Math.exp(-u * 3.6) * gate;
      const push = smoother(0, 0.2, u) * Math.exp(-Math.max(0, u - 0.2) * 2.2) * gate;
      const j = shake(t * 1.9, 0.045 * hit);
      basis = basisFrom(V.add(basis.f, j), V.add(basis.u, V.mul(basis.r, j[2] * 0.7)));
      at = V.add(pos, V.mul(basis.f, -0.30 * push * V.len(V.sub(pos, CENTER))));
      fov += 7 * hit;
    }
  }
  return { pos: at, basis, fov, focus: rc.focus, dist: V.len(V.sub(at, rc.focus)), focusOff: rc.focusOff };
}

function remnantCamera(t) { // framed on the remnant, then the galaxy, then everything
  const D = DEEP.get();
  const timeNow = galaxyTime(t);
  // focus: the star (and its remnant) -> the home galaxy -> the barycentre -> origin of the web
  const sunG = GAL.sunAtT(timeNow);
  const c = GAL.cores(timeNow);
  const mid = V.add(V.mul(c.p1, 0.52), V.mul(c.p2, 0.48));
  const toWorldRel = g => V.mul(GAL.toWorld(V.sub(g, sunG)), KPC); // offset from the star
  // only slide toward the galaxy once the camera is far enough out to keep the star in frame
  const wGal = smoother(19.85, 21.0, logD(t));
  // first the home galaxy, then the pair as they meet
  const focusOff = V.mul(toWorldRel(V.lerp(c.p1, mid, smoother(37.8, 40.2, t))), wGal);
  const focus = V.add(D.S, focusOff);
  // viewing directions
  const nHome = V.norm(GAL.toWorld([0.28, 0.9, 0.34]));
  const nCollide = V.norm(GAL.toWorld([-0.18, 0.86, 0.48]));
  const nNeb = V.norm(V.add(D.n31, V.mul(VANTAGE.side, 0.42)));
  let dir = V.slerp(D.n31, nNeb, smoother(31.2, STRIP_END, t));
  dir = V.slerp(dir, nHome, smoother(35.0, 37.0, t));
  dir = V.slerp(dir, nCollide, smoother(37.6, 41.0, t));
  // slow orbit so that the camera never rests
  dir = V.rot(dir, GAL.axes[1], (smooth(33, 41, t) * 26 + smooth(41, 45, t) * 5 + 3 * smooth(43, 47, t)) * DEG);
  const dist = Math.pow(10, logD(t));
  let ld = logD(t);
  const w = useValue(t, 'viewWidth');
  const fov = spline([[31, 66], [32.5, 55], [35, 46], [41, 46], [43, 50], [60, 50]], { mono: true })(t);
  if (t >= PROGRAM[6].enter) {
    // final frame width equals view.width exactly
    const dEnd = w / (2 * Math.tan(fov * DEG / 2) * (16 / 9));
    const k = smoother(41.0, 43.1, t);
    ld = lerp(logD(t), Math.log10(dEnd), k);
  }
  const d = Math.pow(10, ld);
  const pos = V.add(focus, V.mul(dir, d));
  // orientation: look at the focus; up carried from the handover
  const upSeed = (() => { const b = D.c31.basis; return b.u; })();
  const upGal = V.norm(GAL.toWorld([0.2, 0.05, -1]));
  const upHint = V.slerp(upSeed, upGal, smoother(34.0, 37.5, t));
  const f = V.norm(V.sub(focus, pos));
  let basis = basisFrom(f, upHint);
  const roll = Math.sin((t - 31) * 0.42) * 7 * smooth(33.4, 35, t) * (1 - smooth(41.5, 43.0, t));
  basis = { f: basis.f, r: V.rot(basis.r, basis.f, roll * DEG), u: V.rot(basis.u, basis.f, roll * DEG) };
  return { pos, basis, fov, focus, dist: d, focusOff };
}

// ------------------------------------------------ the ride through the breaker, 5.0-11.2 s
// Blended over the sea-skimming path with a weight that is exactly 0 outside the window. Inside the tube the camera
// moves about 57 m/s toward the opening while the break peels at 22 m/s, so it overtakes the lip and comes out at 8.6 s.
const RIDE_POS = spline([
  [5.0, [-14, 14, -2009]], [5.5, [-5, 19, -2060]], [6.0, [5, 14, -2110]], [6.4, [6, 16, -2143]], [6.75, [5, 17, -2166]],
  [7.5, [4, 17, -2196]], [8.25, [5, 18, -2225]], [8.7, [13, 22, -2268]], [8.95, [46, 29, -2308]], [9.2, [74, 37, -2338]], [9.4, [88, 47, -2352]], [9.65, [108, 94, -2368]],
  [9.85, [140, 300, -2395]], [10.1, [215, 900, -2480]], [10.6, [205, 2650, -2900]], [11.2, [7, 4290, -3480]],
]);
const RIDE_ANG = spline([ // yaw (right positive), pitch, roll, vertical fov
  [5.0, [-7, -3, -4, 59]], [5.5, [-12, -1, -6, 64]], [6.0, [-6, 3, -5, 70]], [6.4, [0, 5, -4, 74]], [6.75, [3, 5, -4, 76]],
  [7.5, [2, 6, -3, 76]], [8.25, [1, 6, -2, 76]], [8.6, [-3, 3, 0, 74]], [8.95, [-64, -3, 3, 71]], [9.2, [-118, -7, 3, 67]], [9.45, [-138, -10, 3, 63]],
  [9.75, [-138, -19, 2, 59]], [10.15, [-92, -34, 2, 54]], [10.6, [-30, -8, 0, 50]], [11.2, [-9, 2, 0, 44]],
]);
const rideWeight = t => smoother(5.0, 6.2, t) * (1 - smoother(9.5, 11.2, t));
function waveRide(t, c) {
  const w = rideWeight(t);
  if (w <= 0) return c;
  const p = RIDE_POS(t), a = RIDE_ANG(t);
  // the wave module may raise the camera over a swell of its own (metres)
  if (typeof WAVE !== 'undefined' && WAVE.cameraLift) p[1] += WAVE.cameraLift(t);
  return { pos: V.lerp(c.pos, p, w), basis: slerpBasis(c.basis, eulerBasis(a[0], a[1], a[2]), w), fov: lerp(c.fov, a[3], w) };
}

function cameraAt(t) {
  t = ((t % DURATION) + DURATION) % DURATION;
  let c;
  if (t < 19) {
    c = surfaceCamera(t);
    if (CAMERA_Y_FIX) c.pos = [c.pos[0], CAMERA_Y_FIX(t, c.pos[1]), c.pos[2]];
    c = waveRide(t, c);
    // buffeting inside the storm and beside the waterspouts
    const amp = 0.012 * smooth(2.7, 3.1, t) * (1 - smooth(4.3, 5.0, t)) + 0.0045 * smooth(4.9, 5.6, t) * (1 - smooth(8.7, 9.8, t)) + 0.004 * Math.exp(-Math.pow((t - 15.1) / 0.5, 2)) + 0.008 * Math.exp(-Math.pow((t - 1.3) / 0.18, 2));
    if (amp > 0) {
      const j = shake(t, amp);
      c.basis = basisFrom(V.add(c.basis.f, j), V.add(c.basis.u, [j[2] * 0.6, 0, j[0] * 0.6]));
    }
  } else if (t < 25.4) c = ascentCamera(t);
  else if (t < 31) c = starCamera(t);
  else c = deepCamera(t);
  return c;
}

// ------------------------------------------------ exposure (a defined curve, never driven by buffers)
const exposureKeys = spline([
  [0, 0], [1.0, -1.4], [1.35, -2.0], [2.2, -1.75], [2.8, -0.75], [3.3, 0.35], [4.0, 1.05], [4.5, 0.5], [5.5, -0.1], [8.0, -0.05],
  [9.2, 0.05], [10.2, -0.85], [11, -1.05], [13, -0.95], [14.8, -0.95], [15.4, -1.25], [17, -0.9], [19, -0.75], [20.3, -0.6], [21.2, 0.6], [22.0, 0.2],
  [23.0, -0.9], [24.5, -1.45], [27, -1.5], [28, -2.2], [28.9, -2.6], [29.0, -2.6], [29.45, -2.7], [29.5, -3.4], [30.0, -3.8],
  [30.9, -3.1], [31.4, -2.6], [32.5, -0.45], [34, -0.2], [35, 0.0], [36.5, 0.25], [38.2, 0.55], [40.4, 0.5], [41.3, 0.05], [47, 0.0], [60, 0.0],
], { mono: true });
// a module may add stops inside its own window; each entry must return exactly 0 outside it
const EXPOSURE_STOPS = [];
const exposureAt = t => { let s = exposureKeys(t); for (const f of EXPOSURE_STOPS) s += f(t); return Math.pow(2, s); };

// ------------------------------------------------ lightning: deterministic strokes with a bounded flash rate
const STRIKES = [
  { t: 2.80, at: [-260, -1000], top: 3300, sea: false, power: 1.0, seed: 3 },
  { t: 3.42, at: [520, -1350], top: 2700, sea: false, power: 1.1, seed: 11 },
  { t: 4.02, at: [-420, -2150], top: 2400, sea: true, power: 1.0, seed: 23 },
  { t: 4.56, at: [380, -2900], top: 900, sea: true, power: 1.1, seed: 31 },
  { t: 5.52, at: [-900, -3100], top: 900, sea: true, power: 0.7, seed: 41 },
  { t: 6.55, at: [620, -3000], top: 900, sea: true, power: 0.8, seed: 53 },
  { t: 7.50, at: [-300, -3300], top: 900, sea: true, power: 0.65, seed: 61 },
  { t: 9.30, at: [1400, -3600], top: 2600, sea: false, power: 0.8, seed: 71 },
  { t: 10.35, at: [4200, -1500], top: 2800, sea: false, power: 0.7, seed: 83 },
];
function strikeIntensity(s, t) {
  const u = t - s.t;
  if (u < 0 || u > 0.32) return 0;
  // one flash per stroke: a fast rise, a flickering decay that never returns to full dark in between
  const I = Math.exp(-u / 0.085) * (0.82 + 0.18 * Math.cos(u * 190));
  return I * s.power * (1 - smooth(0.26, 0.32, u));
}
function boltSegments(s) { // list of [ax,ay,az, bx,by,bz, width]
  const rng = mulberry32(1000 + s.seed);
  const segs = [];
  const bottom = s.sea ? 4 : s.top - 1100 - 600 * rng();
  const walk = (start, end, n, width, jag, depth) => {
    let prev = start;
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const base = V.lerp(start, end, u);
      const amp = jag * Math.sin(Math.PI * Math.min(u, 0.95));
      const next = i === n && depth === 0 ? end : V.add(base, [(rng() - 0.5) * amp, (rng() - 0.5) * amp * 0.35, (rng() - 0.5) * amp]);
      segs.push([...prev, ...next, width * (1 - 0.55 * u * (depth > 0 ? 1 : 0.2))]);
      if (depth < 2 && rng() < (depth === 0 ? 0.28 : 0.16)) {
        const len = V.len(V.sub(end, start)) * (0.22 + 0.25 * rng()) * (1 - u * 0.5);
        const dir = V.norm([(rng() - 0.5) * 2, -0.35 - rng() * 0.7, (rng() - 0.5) * 2]);
        walk(next, V.add(next, V.mul(dir, len)), Math.max(4, Math.round(n * 0.4)), width * 0.45, jag * 0.6, depth + 1);
      }
      prev = next;
    }
  };
  const top = [s.at[0] + (rng() - 0.5) * 300, s.top, s.at[1] + (rng() - 0.5) * 300];
  const end = [s.at[0] + (rng() - 0.5) * (s.sea ? 200 : 1300), bottom, s.at[1] + (rng() - 0.5) * (s.sea ? 200 : 1300)];
  walk(top, end, 26, 3.4, (s.top - bottom) * 0.16, 0);
  // every leg is itself crooked: midpoint displacement, three levels deep, with fine hair-like forks
  const out = [];
  const crook = (a, b, w, depth) => {
    if (depth === 0) { out.push([...a, ...b, w]); return; }
    const len = V.len(V.sub(b, a));
    const m = V.add(V.lerp(a, b, 0.4 + 0.2 * rng()), [(rng() - 0.5) * len * 0.34, (rng() - 0.5) * len * 0.16, (rng() - 0.5) * len * 0.34]);
    crook(a, m, w, depth - 1); crook(m, b, w, depth - 1);
    if (depth === 2 && w > 1.2 && rng() < 0.2) {
      const tip = V.add(m, [(rng() - 0.5) * len * 1.6, -len * (0.3 + 0.9 * rng()), (rng() - 0.5) * len * 1.6]);
      crook(m, tip, w * 0.24, 2);
    }
  };
  for (const q of segs) crook(q.slice(0, 3), q.slice(3, 6), q[6], q[6] > 2.0 ? 3 : 2);
  return out.slice(0, 1900);
}

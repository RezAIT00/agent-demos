// ───────────────────────── the one continuous camera move ─────────────────────────
// Azimuth convention everywhere: az = atan2(x, -z), 0 looks down the fan (-Z), + to the right.
function polar(azDeg, r, h) { const a = azDeg * DEG; return [r * Math.sin(a), h, -r * Math.cos(a)]; }

const FILM_T = 40;
// [t, position, yaw°, pitch°, roll°, vfov°, focus m, f-number, shutter fraction of a frame]
const CAM_KEYS = [
  [0.00, [-30, 324, 420], 0.6, -14.8, 0.0, 31.5, 460, 4.5, 0.45],
  [0.40, [-46, 304, 292], 4.0, -17.0, -1.2, 41, 340, 2.8, 0.45],
  [0.92, [-74, 240, 0], 6.0, -23.0, -5.0, 53, 240, 2.8, 0.4],
  [1.35, [-60, 296, -320], 2.0, -27.0, -5.0, 57, 600, 4, 0.35],
  [1.85, [-44, 398, -800], -1.0, -28.0, -2.0, 62, 1200, 4, 0.3],
  [2.45, polar(-2.6, 1650, 505), -5.0, -29.0, 1.0, 62, 1400, 5.6, 0.3],
  [3.22, polar(-6.35, 3720, 170), -7.2, -14.5, 2.0, 54, 700, 4, 0.3],
  [3.85, polar(-6.96, 4400, 50), 14.5, -11.0, 1.0, 57, 120, 6.3, 0.24],
  [4.80, polar(-6.86, 4536, 40), 18.5, -9.5, -3.0, 57, 100, 6.3, 0.28],
  [5.65, polar(-6.62, 4603, 38), 13.0, -10.5, -4.5, 54, 100, 5.6, 0.35],
  [6.60, polar(-6.30, 4664, 47), 11.0, -19.0, 0.0, 51, 90, 4, 0.5],
  [7.80, polar(-6.135, 4731, 34), 5.0, -17.0, 2.0, 50, 75, 4, 0.5],
  [9.00, polar(-5.87, 4792, 35), 9.0, -13.0, 0.0, 50, 90, 4, 0.5],
  [10.35, polar(-5.665, 4848, 24), 1.0, -8.0, -2.0, 52, 80, 4, 0.5],
  [11.65, polar(-5.49, 4906, 35), 14.0, -12.0, 0.0, 51, 100, 4, 0.5],
  [13.05, polar(-5.14, 4968, 50), 11.0, -17.0, 2.5, 54, 110, 4, 0.5],
  [14.65, polar(-4.74, 5034, 46), 6.0, -11.0, 0.0, 54, 120, 4, 0.5],
  [16.20, polar(-4.42, 5103, 33), 3.0, -3.0, -2.0, 52, 90, 4, 0.5],
  [17.65, polar(-3.95, 5136, 44), 31.0, -10.0, -3.5, 52, 70, 4, 0.5],
  [19.15, polar(-3.17, 5163, 30), 52.0, -15.0, 0.0, 55, 80, 4, 0.5],
  [20.60, polar(-2.68, 5190, 9.5), 47.0, -6.0, 2.0, 56, 50, 4, 0.5],
  [22.30, polar(-2.07, 5214, 7.0), 40.0, -0.5, 0.0, 56, 26, 3.2, 0.5],
  [23.80, polar(-1.47, 5231, 17), 33.0, -7.0, -2.5, 55, 60, 4, 0.5],
  [25.40, polar(-0.76, 5245, 84), 27.0, -21.0, 0.0, 54, 160, 4, 0.5],
  [27.00, polar(0.06, 5258, 76), 22.0, -18.0, 2.5, 55, 150, 4, 0.5],
  [28.60, polar(0.95, 5283, 66), 22.0, -17.0, 0.0, 55, 140, 4, 0.5],
  [30.00, polar(1.66, 5325, 13), 39.0, -7.0, 0.0, 58, 30, 5.6, 0.3],
  [30.55, polar(1.89, 5345, 6.1), 48.0, -0.5, 0.0, 62, 13, 5.6, 0.2],
  [31.30, polar(2.18, 5371, 5.9), 45.0, 0.5, 0.0, 62, 14, 5.6, 0.2],
  [31.75, polar(2.37, 5393, 10.8), 39.0, -2.0, 1.0, 57, 60, 5.6, 0.35],
  [32.40, polar(2.72, 5434, 27), 35.0, -3.5, 2.0, 53, 200, 4, 0.5],
  [33.40, polar(3.08, 5494, 92), -34.0, -18.0, -9.0, 54, 300, 5.6, 0.4],
  [34.40, polar(2.60, 5190, 270), -124.0, -23.0, -7.0, 52, 900, 5.6, 0.35],
  [35.35, polar(2.05, 3150, 322), -177.5, -17.0, -1.0, 46, 1600, 5.6, 0.3],
  [36.20, polar(1.35, 800, 226), -178.4, -13.0, 0.0, 50, 700, 4, 0.3],
  [36.85, [4.0, 181, -105], -184.0, -10.0, -2.0, 58, 90, 2.8, 0.35],
  [37.45, [2.0, 176.5, -26], -196.0, 0.0, -4.0, 72, 25, 2.2, 0.5],
  [38.00, [3.5, 175.5, -2], -266.0, 0.0, 0.0, 78, 20, 2.2, 0.5],
  [38.32, [1.0, 197, 8], -328.0, -8.0, 3.0, 74, 30, 2.2, 0.5],
  [38.60, [-6, 249, 33], -353.0, -23.0, 3.0, 64, 90, 2.8, 0.45],
  [39.15, [-17, 296, 196], -357.0, -23.0, 2.0, 47, 260, 2.8, 0.45],
  [39.60, [-18, 312, 360], -357.6, -14.6, 1.2, 34.5, 420, 2.8, 0.45],
  [40.00, [-30, 324, 420], -359.4, -14.8, 0.0, 31.5, 460, 4.5, 0.45],
];

const CAM = (() => {
  const t = CAM_KEYS.map((k) => k[0]);
  const col = (f) => CAM_KEYS.map(f);
  const per = (f) => cubicSpline(t, col(f), true);
  const mono = (f) => monotoneSpline(t, col(f));
  const px = per((k) => k[1][0]), py = per((k) => k[1][1]), pz = per((k) => k[1][2]);
  // yaw keys are unwrapped: take out the whole turns so the spline can close the loop
  const wind = CAM_KEYS[CAM_KEYS.length - 1][2] - CAM_KEYS[0][2];
  const yawS = cubicSpline(t, col((k) => k[2] - wind * k[0] / FILM_T), true);
  const pitch = per((k) => k[3]), roll = per((k) => k[4]);
  const fov = mono((k) => k[5]), foc = mono((k) => k[6]), fn = mono((k) => k[7]), sh = mono((k) => k[8]);
  return (time) => {
    const tt = ((time % FILM_T) + FILM_T) % FILM_T;
    let y = py(tt);
    // aerial gimbal: a very small deterministic wander, periodic over the film
    const w = TAU * tt / FILM_T;
    const wy = 0.12 * Math.sin(w * 29 + 1.3) + 0.07 * Math.sin(w * 53 + 4.1);
    const wp = 0.09 * Math.sin(w * 31 + 0.4) + 0.05 * Math.sin(w * 61 + 2.2);
    return {
      pos: [px(tt), y, pz(tt)],
      yaw: (yawS(tt) + wind * tt / FILM_T + wy) * DEG,
      pitch: (pitch(tt) + wp) * DEG,
      roll: roll(tt) * DEG,
      fov: fov(tt),
      focus: foc(tt),
      fnum: fn(tt),
      shutter: sh(tt),
    };
  };
})();

// Forward / right / up unit vectors of a camera pose.
function camBasis(p) {
  const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
  const f = [sy * cp, sp, -cy * cp];
  let r = [cy, 0, sy];
  let u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const cr = Math.cos(p.roll), sr = Math.sin(p.roll);
  const r2 = [r[0] * cr + u[0] * sr, r[1] * cr + u[1] * sr, r[2] * cr + u[2] * sr];
  const u2 = [u[0] * cr - r[0] * sr, u[1] * cr - r[1] * sr, u[2] * cr - r[2] * sr];
  return { f, r: r2, u: u2 };
}

// A world point placed relative to the camera at time t: metres forward, right, and absolute height.
function relToCam(t, fwd, right, height) {
  const p = CAM(t), b = camBasis(p);
  const fx = b.f[0], fz = b.f[2], l = Math.hypot(fx, fz) || 1;
  return [p.pos[0] + fx / l * fwd - fz / l * right, height, p.pos[2] + fz / l * fwd + fx / l * right];
}

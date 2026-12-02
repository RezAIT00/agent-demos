// ═══════════════════════════════════════════════════════════════════════════
//  The 20-second cinematic: globe choreography and camera, pure functions of t
// ═══════════════════════════════════════════════════════════════════════════
const CINE_LEN = 20;

function cinePose(t, outP, outQ) {
  // lift off the sill, hold, then set down with a little settle
  const up = smoother(4.0, 5.15, t), down = smoother(10.45, 11.62, t);
  let y = 0.80 * (up - down);
  let x = 0, z = 0, roll = 0, pitch = 0, yaw = 0;
  // turn fully upside down, later turn back the same way
  const f1 = smoother(4.42, 6.22, t), f2 = smoother(10.02, 11.42, t);
  roll = PI * (f1 - f2);
  yaw = 0.62 * Math.sin(PI * f1) - 0.30 * Math.sin(PI * f2);
  pitch = -0.20 * Math.sin(PI * f1) + 0.12 * Math.sin(PI * f2);
  // while it is upside down, tip it toward us, the way anyone would to watch the snow
  pitch += 0.55 * smoother(4.75, 6.2, t) * (1 - smoother(10.02, 10.95, t));
  // vigorous shaking while upside down
  const env = smoother(6.42, 6.95, t) * (1 - smoother(9.62, 10.08, t));
  if (env > 0) {
    const s = t - 6.42;
    y += env * (0.150 * Math.sin(TAU * 2.95 * s) + 0.034 * Math.sin(TAU * 4.7 * s + 1.0));
    x += env * (0.100 * Math.sin(TAU * 2.2 * s + 0.6) + 0.022 * Math.sin(TAU * 4.1 * s));
    z += env * 0.035 * Math.sin(TAU * 1.7 * s + 2.0);
    roll += env * (0.22 * Math.sin(TAU * 2.45 * s + 1.1) + 0.05 * Math.sin(TAU * 4.3 * s));
    pitch += env * 0.11 * Math.sin(TAU * 1.85 * s);
    yaw += env * 0.14 * Math.sin(TAU * 1.3 * s + 0.4);
  }
  // sharp sideways jolts
  for (const [tj, a] of [[7.98, 0.27], [8.68, -0.31], [9.34, 0.29]]) {
    const u = (t - tj) / 0.1;
    if (Math.abs(u) < 5) { const g = Math.exp(-u * u); x += a * g; roll -= a * 0.5 * g; }
  }
  // the soft settle
  if (t > 11.56) {
    const s = t - 11.56;
    const ramp = sstep(0, 0.05, s);
    y += ramp * 0.020 * Math.exp(-s * 6.5) * Math.abs(Math.sin(s * 15.5));
    roll += ramp * 0.032 * Math.exp(-s * 3.8) * Math.sin(s * 13.0);
    pitch += ramp * 0.016 * Math.exp(-s * 4.2) * Math.sin(s * 10.0 + 1.0);
  }
  outP.set(x, y, z);
  outQ.setFromEuler(new THREE.Euler(pitch, yaw, roll, 'ZXY'));
}

// globe kinematics (orientation, centre acceleration, angular velocity) for the simulation
const _kp = [V3(), V3(), V3()], _kq = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
const _kin = { q: new THREE.Quaternion(), a: V3(), w: V3() };
function cineKinematics(t) {
  const h = DT;
  for (let i = 0; i < 3; i++) cinePose(t + (i - 1) * h, _kp[i], _kq[i]);
  _kin.q.copy(_kq[1]);
  _kin.a.copy(_kp[2]).addScaledVector(_kp[1], -2).add(_kp[0]).divideScalar(h * h);
  const dq = _kq[2].clone().multiply(_kq[0].clone().invert());
  if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
  const s = Math.sqrt(Math.max(0, 1 - dq.w * dq.w));
  const ang = 2 * Math.atan2(s, dq.w);
  if (s > 1e-7) _kin.w.set(dq.x / s, dq.y / s, dq.z / s).multiplyScalar(ang / (2 * h)); else _kin.w.set(0, 0, 0);
  return _kin;
}

// monotone cubic through keyframes (no overshoot, so the camera never wobbles)
function track(keys) {
  const n = keys.length;
  const t = keys.map((k) => k[0]), v = keys.map((k) => k[1]);
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((v[i + 1] - v[i]) / (t[i + 1] - t[i]));
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  m[0] = d[0] * 0.55; m[n - 1] = 0;
  return (x) => {
    if (x <= t[0]) return v[0];
    if (x >= t[n - 1]) return v[n - 1];
    let i = 0; while (x > t[i + 1]) i++;
    const h = t[i + 1] - t[i], s = (x - t[i]) / h, s2 = s * s, s3 = s2 * s;
    return v[i] * (2 * s3 - 3 * s2 + 1) + m[i] * h * (s3 - 2 * s2 + s) + v[i + 1] * (-2 * s3 + 3 * s2) + m[i + 1] * h * (s3 - s2);
  };
}
const CAM = {
  dist: track([[0, 12.55], [4.0, 11.45], [5.4, 12.62], [7.0, 12.85], [9.9, 12.78], [11.7, 12.1], [12.8, 11.65], [14.6, 10.55], [16.8, 7.9], [18.6, 6.18], [20, 5.7]]),
  tx: track([[0, 0], [4, 0], [5.18, 0.15], [6.5, 0], [9.9, 0], [10.72, 0.13], [11.7, 0], [12.8, -0.010], [14.6, -0.065], [16.8, -0.180], [18.6, -0.245], [20, -0.262]]),
  ty: track([[0, 0.11], [4.0, 0.09], [5.4, 0.47], [7.0, 0.56], [9.9, 0.52], [11.7, 0.13], [12.8, 0.09], [14.6, -0.035], [16.8, -0.200], [18.6, -0.272], [20, -0.285]]),
  tz: track([[0, 0], [12.8, 0], [14.6, 0.07], [16.8, 0.22], [20, 0.30]]),
  az: track([[0, -5.2], [4.0, -1.2], [5.4, 0.2], [9.9, 1.0], [11.7, 0.3], [12.8, 0.0], [14.6, -1.8], [16.8, -5.0], [20, -7.6]]),
  el: track([[0, 20.2], [4.0, 19.2], [5.4, 15.8], [7.0, 15.0], [9.9, 15.2], [11.7, 18.6], [12.8, 18.8], [16.8, 16.6], [20, 14.8]]),
  fov: track([[0, 26], [12.8, 26], [20, 25]]),
};
function cineCamera(t, cam) {
  const target = V3(CAM.tx(t), CAM.ty(t), CAM.tz(t));
  const d = CAM.dist(t), az = CAM.az(t) * PI / 180, el = CAM.el(t) * PI / 180;
  cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(target);
  cam.up.set(0, 1, 0);
  cam.lookAt(target);
  return CAM.fov(t);
}
// focus rides the front of the globe, then racks gently onto the cottage window
function cineFocus(t, cam) {
  const a = cam.position.distanceTo(V3(0, 0.1, 0.55));
  const b = cam.position.distanceTo(V3(-0.36, -0.38, 0.42));
  return lerp(a, b, smoother(13.5, 18.5, t));
}

// flicker of the three warm sources
function flickerAt(t) {
  return {
    fire: 1 + 0.17 * wobble(t * 4.3, 3) + 0.10 * wobble(t * 11.7, 4) + 0.04 * Math.sin(t * 19.3),
    candle: 1 + 0.085 * wobble(t * 6.1, 5) + 0.055 * wobble(t * 15.9, 6),
    window: 1 + 0.055 * wobble(t * 5.2, 7) + 0.035 * wobble(t * 13.1, 8),
  };
}

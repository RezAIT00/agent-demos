// ---------- the 40 s film: one continuous camera through four spaces ----------
const FILM_DUR = 40;
const simTimeAt = (t) => (t <= 32 ? t : t - FILM_DUR);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const ramp = (a, b, t) => smooth(a, b, t);

// keys: [{t, v:[...]}] -> Catmull-Rom style Hermite; keys may be rebuilt every call (moving targets)
function spline(keys, t) {
  const n = keys.length;
  if (t <= keys[0].t) return keys[0].v.slice();
  if (t >= keys[n - 1].t) return keys[n - 1].v.slice();
  let i = 0;
  while (t > keys[i + 1].t) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
  const h = k2.t - k1.t, u = (t - k1.t) / h, u2 = u * u, u3 = u2 * u;
  return k1.v.map((p1, c) => {
    const p2 = k2.v[c];
    const m1 = i === 0 ? 0 : ((p2 - k0.v[c]) / (k2.t - k0.t)) * h;
    const m2 = i + 2 >= n ? 0 : ((k3.v[c] - p1) / (k3.t - k1.t)) * h;
    return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2;
  });
}

// ---- 1. down the tube (0 - 10.4 s) ----
const KC = {
  z: makeTrack([[0, 0, 'flat'], [2.4, 1.0], [3.4, 10], [4.6, 40], [5.8, 73], [7.0, 94], [8.2, 105], [9.2, 110], [10.4, 115.5], [16, 116]]),
  off: makeTrack([[0, 0, 'flat'], [3.4, 0], [5.8, 1.1], [7.0, 2.6], [8.2, 5.0], [9.2, 8.0], [10.4, 10.5], [16, 10.5]]),
  vfov: makeTrack([[0, 15.0, 'flat'], [3.0, 14.6], [4.6, 16], [5.8, 19], [7.0, 25], [8.2, 33], [9.4, 42], [10.4, 48], [16, 48]]),
  shift: makeTrack([[0, 0.17, 'flat'], [5.8, 0.15], [8.2, 0.08], [10.4, 0.04], [16, 0.04]]),
};
function tubeCamera(t, kal) {
  const u = Math.max(t, 0);
  const z = KC.z(u), off = KC.off(u), th = -PI / 2 + kal.roll(simTimeAt(t));
  return { pos: V3(Math.cos(th) * off, Math.sin(th) * off, -z), quat: new THREE.Quaternion(), vfov: KC.vfov(u), shiftY: KC.shift(u), focus: Math.max(KAL.Z0 + 3 - z, 5), aperture: 0.12 };
}

// ---- 2. among the pieces and into the tulip field (9.2 - 16 s) ----
const CHAMBER_FROM = 9.2;
function pieceFrame(kal, place, s) {
  const body = kal.placeBody(place);
  const tmp = { p: [0, 0, 0], q: [0, 0, 0, 1] };
  const roll = kal.roll(s);
  const qr = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), roll);
  const p = V3(0, 0, 0), a = V3(0, 0, 0);
  for (const d of [-0.18, 0, 0.18]) { simSample(kal.sim, body, s + d, tmp); a.add(V3(tmp.p[0], tmp.p[1], tmp.p[2])); }
  p.copy(a.multiplyScalar(1 / 3)).applyQuaternion(qr);
  simSample(kal.sim, body, s, tmp);
  const q = new THREE.Quaternion(tmp.q[0], tmp.q[1], tmp.q[2], tmp.q[3]).premultiply(qr);
  return { p, q, n: V3(0, 0, 1).applyQuaternion(q), up: V3(0, 1, 0).applyQuaternion(q) };
}
const lookQuat = (pos, target, up) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, target, up));
function chamberCamera(t, kal) {
  const s = simTimeAt(t);
  const key = (kt, pos, tgt, up, fov, shift) => ({ t: kt, v: [...pos.toArray(), ...tgt.toArray(), ...up.toArray(), fov, shift] });
  const fromTube = (kt) => { const c = tubeCamera(kt, kal); return key(kt, c.pos, c.pos.clone().add(V3(0, 0, -9)), V3(0, 1, 0), c.vfov, c.shiftY); };
  const start = fromTube(CHAMBER_FROM);
  const around = (kt, place, off, fov, shift) => {
    const f = pieceFrame(kal, place, s);
    return key(kt, f.p.clone().add(V3(...off)), f.p, V3(0, 1, 0), fov, shift);
  };
  const tu = pieceFrame(kal, 0, s);
  const alongGem = (kt, d, fov) => {
    const n = tu.n.clone().lerp(V3(0, 0, 1), 0.3).normalize();
    return key(kt, tu.p.clone().addScaledVector(n, d), tu.p, tu.up, fov, 0);
  };
  // slip out of the mirrors through the gap between the beads, turning towards the reef
  const reef = pieceFrame(kal, 1, s).p;
  const gap = reef.clone().add(V3(0.63, -1.44, 13.0));
  const way = key(10.1, gap, gap.clone().add(V3(0, 0, -10)).lerp(reef, 0.55), V3(0, 1, 0), 47, 0.06);
  // a leading key that gives the curve the tube's own speed where the two meet
  const prev = fromTube(CHAMBER_FROM - 0.05);
  const lead = { t: CHAMBER_FROM - 0.9, v: way.v.map((v, i) => v - ((start.v[i] - prev.v[i]) / 0.05) * (way.t - (CHAMBER_FROM - 0.9))) };
  // each place gets a short, slow look: arrive, drift closer, leave
  const keys = [
    lead,
    start,
    way,
    around(11.05, 1, [1.9, 3.2, 11.5], 52, 0.07),
    around(11.55, 1, [1.4, 2.4, 10.5], 52, 0.07),
    around(12.1, 2, [-2.5, 1.55, 11.7], 52, 0.07),
    around(12.6, 2, [-1.9, 1.15, 10.7], 52, 0.07),
    around(13.15, 3, [4.9, -0.1, 11.0], 52, 0.07),
    around(13.65, 3, [3.9, 0.0, 10.2], 52, 0.07),
    alongGem(14.35, 13.0, 50),
    alongGem(15.0, 7.2, 50),
    alongGem(15.5, 4.7, 50),
    alongGem(16.0, 3.5, 50),
  ];
  const v = spline(keys, t);
  const pos = V3(v[0], v[1], v[2]), tgt = V3(v[3], v[4], v[5]), up = V3(v[6], v[7], v[8]).normalize();
  const dist = pos.distanceTo(tgt);
  const k = ramp(14.5, 15.5, t);
  return { pos, quat: lookQuat(pos, tgt, up), vfov: v[9], shiftY: v[10], focus: mix(tubeCamera(CHAMBER_FROM, kal).focus, Math.max(dist - 1.2, 2), ramp(CHAMBER_FROM, 10.2, t)), aperture: mix(0.12, mix(0.24, 0.0, k), ramp(10.0, 11.2, t)) };
}

// ---- 3. up through the mirrored sky, back through the tube (25.4 - 29.4 s) ----
const KR = {
  z: makeTrack([[25.2, 2, 'flat'], [26.2, 14], [27.0, 52], [27.7, 100], [28.2, 121], [28.8, 131.8], [29.4, 133.4]]),
  off: makeTrack([[25.2, 0, 'flat'], [27.4, 0], [27.8, 1.4], [28.2, 4.0], [29.4, 4.0]]),
  vfov: makeTrack([[25.2, 17, 'flat'], [26.4, 17], [27.2, 24], [28.0, 44], [28.8, 56], [29.4, 60]]),
};
function returnCamera(t, kal) {
  const z = KR.z(t), off = KR.off(t), th = -PI / 2 + kal.roll(simTimeAt(t));
  return { pos: V3(Math.cos(th) * off, Math.sin(th) * off, -z), quat: new THREE.Quaternion(), vfov: KR.vfov(t), shiftY: 0, focus: Math.max(KAL.Z0 + 4 - z, 2.5), aperture: 0.12 };
}

function kaleidoCamera(t, kal) {
  if (t < CHAMBER_FROM) return tubeCamera(t, kal);
  if (t < 20) return chamberCamera(t, kal);
  if (t < 34) return returnCamera(t, kal);
  // the loop: looking into the eyepiece again, a wider view of the mandala closing to the opening one
  const c = tubeCamera(t - FILM_DUR, kal);
  c.vfov += 9 * (1 - ramp(39.2, 40.0, t));
  return c;
}

// ---- the tulip field flight (15.6 - 26.8 s), metres ----
const TULIP_KEYS = [
  // t, position, look target, fov, focus, blur
  [16.0, [2.6, 9.6, 31], [-5.2, -2.0, -30], 52, 30, 0.0],
  [17.4, [0.4, 3.4, 15], [-5.0, 0.6, -22], 54, 14, 7.0],
  [18.8, [-3.2, 1.75, 0.5], [-13, 2.6, -30], 56, 12, 8.0],
  [20.3, [-6.5, 4.8, -19], [-24, 10.2, -52], 54, 36, 3.5],
  [21.9, [1.5, 6.4, -31], [17.5, 2.6, -50], 54, 24, 5.0],
  [23.2, [4.5, 9.5, -40], [-3, 13, -76], 56, 40, 2.0],
  [24.6, [1.0, 15, -39], [-0.5, 52, -58], 60, 60, 0.0],
  [25.7, [0, 25, -37.6], [0, 75, -40], 60, 60, 0.0],
  [27.0, [0, 33, -37.9], [0, 75, -40], 50, 60, 0.0],
].map(([t, p, tg, fov, focus, blur]) => {
  const d = [tg[0] - p[0], tg[1] - p[1], tg[2] - p[2]];
  return { t, v: [...p, Math.atan2(d[0], -d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2])), fov, focus, blur] };
});
function tulipShot(t) {
  const v = spline(TULIP_KEYS, t);
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.min(v[4], 1.53), -v[3], 0, 'YXZ'));
  // a slow turn of the view as it rises, like turning the tube
  quat.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), 0.5 * ramp(23.4, 27.0, t)));
  return { pos: V3(v[0], v[1], v[2]), quat, vfov: v[5], focus: v[6], blur: Math.max(v[7], 0) };
}

// ---- 4. the fair (27.6 - 40 s), metres ----
const FKEY = (t, p, tg, fov, focus, blur) => {
  const d = [tg[0] - p[0], tg[1] - p[1], tg[2] - p[2]];
  return { t, v: [...p, Math.atan2(d[0], d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2])), fov, focus, blur] };
};
const EYE = { pos: [0.03, 1.052, 0.118], dir: [0, 0.1593, 0.9872] };
const eyeAt = (d) => [EYE.pos[0] - EYE.dir[0] * d, EYE.pos[1] - EYE.dir[1] * d, EYE.pos[2] - EYE.dir[2] * d];
const FAIR_KEYS = [
  FKEY(28.4, [0.028, 0.945, 0.352], [-0.55, 1.75, 9.0], 62, 6.0, 30),
  FKEY(29.25, [0.07, 1.01, 0.4], [-0.6, 1.65, 9.0], 58, 6.0, 9),
  FKEY(30.45, [0.27, 1.11, -0.3], [-0.03, 0.9, 0.62], 50, 0.55, 15),
  FKEY(31.45, [0.34, 1.16, -0.38], [-0.06, 0.93, 0.7], 49, 0.65, 15),
  FKEY(32.55, [0.46, 1.25, -0.56], [-0.09, 0.95, 0.8], 47, 0.82, 15),
  FKEY(34.1, [0.6, 1.4, -1.1], [-0.2, 0.9, 1.6], 46, 1.3, 11),
  FKEY(36.0, [0.5, 1.55, -1.75], [-0.3, 0.55, 6.0], 47, 1.9, 8),
  FKEY(37.3, [0.55, 1.36, -0.75], [-0.04, 0.98, 0.8], 44, 0.92, 12),
  FKEY(38.3, [0.37, 1.16, 0.15], [0.01, 1.055, 0.205], 40, 0.36, 15),
  FKEY(38.95, [0.19, 1.085, 0.078], eyeAt(-0.02), 40, 0.17, 17),
  FKEY(39.17, [EYE.pos[0] + 0.058, EYE.pos[1] + 0.004, EYE.pos[2] - 0.078], eyeAt(-0.004), 40, 0.097, 17),
  FKEY(39.4, eyeAt(0.047), eyeAt(-0.2), 40, 0.049, 18),
  FKEY(40.0, eyeAt(0.0115), eyeAt(-0.2), 40, 0.014, 18),
];
// the yaw must turn the short way from key to key
for (let i = 1; i < FAIR_KEYS.length; i++) {
  const prev = FAIR_KEYS[i - 1].v[3];
  while (FAIR_KEYS[i].v[3] - prev > PI) FAIR_KEYS[i].v[3] -= TAU;
  while (FAIR_KEYS[i].v[3] - prev < -PI) FAIR_KEYS[i].v[3] += TAU;
}
function fairShot(t) {
  const v = spline(FAIR_KEYS, t);
  // yaw measured from +z towards +x
  const dir = V3(Math.sin(v[3]) * Math.cos(v[4]), Math.sin(v[4]), Math.cos(v[3]) * Math.cos(v[4]));
  const pos = V3(v[0], v[1], v[2]);
  const quat = lookQuat(pos, pos.clone().add(dir), V3(0, 1, 0));
  // breathing and a slight hand-held drift
  quat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.002 * Math.sin(t * 1.7), 0.0025 * Math.sin(t * 1.13 + 1), 0)));
  const lift = ramp(36.5, 38.35, t);
  return { pos, quat, vfov: v[5], focus: Math.max(v[6], 0.01), blur: Math.max(v[7], 0), lift };
}

// ---- which layers make up the frame at time t ----
const GRADE_KAL = { exposure: 1.0, bloom: 0.07, sat: 1.15, vig: 0.14, ca: 0.003, contrast: 1.03, vib: 0.12 };
// the opening second runs a little richer; the loop ends on the same grade
const GRADE_OPEN = { ...GRADE_KAL, sat: 1.26, vib: 0.55 };
const GRADE_TULIP = { exposure: 1.0, bloom: 0.06, sat: 1.08, vig: 0.14, ca: 0.003, contrast: 1.03, vib: 0.12 };
const GRADE_FAIR = { exposure: 0.9, bloom: 0.11, sat: 1.12, vig: 0.22, ca: 0.0035, contrast: 1.07, vib: 0.12 };
const mixGrade = (a, b, k) => { const o = {}; for (const key in a) o[key] = mix(a[key], b[key], k); return o; };

function filmPlan(t) {
  if (t < 15.55) return { layers: ['kaleido'], grade: mixGrade(GRADE_OPEN, GRADE_KAL, ramp(1.0, 1.9, t)) };
  if (t < 16.0) { const k = ramp(15.55, 16.0, t); return { layers: ['kaleido', 'tulip'], mix: k, grade: mixGrade(GRADE_KAL, GRADE_TULIP, k) }; }
  if (t < 25.55) return { layers: ['tulip'], grade: GRADE_TULIP };
  if (t < 26.75) {
    const k = clamp((t - 25.55) / 1.2);
    const r = 1.75 * Math.pow(k, 1.7);
    return { layers: ['tulip', 'kaleido'], circle: { x: 0.5, y: 0.5, r, soft: 0.03 + 0.09 * k, scaleB: mix(0.5, 1.0, smoother(0, 1, k)), rim: Math.sin(k * PI) * 0.9 }, grade: mixGrade(GRADE_TULIP, GRADE_KAL, k) };
  }
  if (t < 28.5) return { layers: ['kaleido'], grade: GRADE_KAL };
  if (t < 29.05) { const k = ramp(28.5, 29.05, t); return { layers: ['kaleido', 'fair'], mix: k, grade: mixGrade(GRADE_KAL, GRADE_FAIR, k) }; }
  if (t < 39.0) return { layers: ['fair'], grade: GRADE_FAIR };
  return { layers: ['fair', 'kaleido'], eyepiece: true, grade: mixGrade(GRADE_FAIR, GRADE_OPEN, ramp(39.1, 39.85, t)) };
}

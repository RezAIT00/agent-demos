/* =====================================================================
   Timeline: camera, flock guide, whale, hero book, the last page.
   Every function here is a pure function of t.
   ===================================================================== */
const T = {
  heroStir: 10.5, heroSlide: 10.95, heroFall: 11.46, heroThump: 12.19, heroAir: 12.5,
  dozen: 13.0, wave: 15.0, murmur: 20.0, vortex: 35.0, shatter: 38.5,
  whale0: 40.0, whale1: 44.0, dive: 48.0, impact: 53.5, land: 57.5,
};

/* ---------- whale ---------- */
const WH = {
  W0: V3(-72, 215, -390),
  H0: V3(-0.773, 0, 0.636).normalize(),
  N: V3(0.636, 0, 0.773).normalize(),
  speed: 12,
  hit: V3(-15, 90, -130),
};
function whaleCruise(t, out) {
  out = out || V3();
  out.copy(WH.W0).addScaledVector(WH.H0, WH.speed * (t - 44));
  out.y += 3.0 * Math.sin((t - 44) * 0.55);
  return out;
}
WH.R48 = whaleCruise(48);
WH.C48 = WH.R48.clone().addScaledVector(WH.N, 70).addScaledVector(WH.H0, 20).add(V3(0, -75, 0));
WH.F = WH.hit.clone().sub(WH.R48.clone().addScaledVector(WH.H0, 150)).normalize();
WH.P1 = WH.hit.clone().addScaledVector(WH.F, -150);

function whaleState(t) {
  const root = V3(), fwd = V3();
  if (t <= 48) {
    whaleCruise(t, root);
    fwd.copy(WH.H0); fwd.y = 0.035 * Math.cos((t - 44) * 0.55);
    fwd.normalize();
  } else {
    const h = T.impact - 48, u = (t - 48) / h;
    if (u <= 1) {
      const u2 = u * u, u3 = u2 * u;
      const v0 = WH.H0.clone().multiplyScalar(WH.speed * h), v1 = WH.F.clone().multiplyScalar(52 * h);
      v0.y += 3.0 * 0.55 * Math.cos(4 * 0.55) * h;
      root.copy(WH.R48).multiplyScalar(2 * u3 - 3 * u2 + 1)
        .addScaledVector(v0, u3 - 2 * u2 + u)
        .addScaledVector(WH.P1, -2 * u3 + 3 * u2)
        .addScaledVector(v1, u3 - u2);
    } else root.copy(WH.P1).addScaledVector(WH.F, 52 * (t - T.impact));
    const k = smoother(48.0, 51.2, t);
    const q = new THREE.Quaternion().setFromUnitVectors(WH.H0, WH.F);
    q.slerp(new THREE.Quaternion(), 1 - k);
    fwd.copy(WH.H0).applyQuaternion(q);
    fwd.y += 0.035 * Math.cos(4 * 0.55) * (1 - k);
    fwd.normalize();
  }
  const right = V3().crossVectors(fwd, V3(0, 1, 0)).normalize();
  const up = V3().crossVectors(right, fwd).normalize();
  /* bank into the turn */
  const roll = 0.32 * Math.sin(PI * sat((t - 48) / 4.2)) + 0.03 * Math.sin(t * 0.6);
  const q = new THREE.Quaternion().setFromAxisAngle(fwd, roll);
  right.applyQuaternion(q); up.applyQuaternion(q);
  return { root, fwd, up, right, matrix: new THREE.Matrix4().makeBasis(fwd, up, right).setPosition(root) };
}
const whaleHead = (t, off) => { const w = whaleState(t); return w.root.addScaledVector(w.fwd, off === undefined ? 140 : off); };

/* ---------- camera keys: t, position, target, vertical fov ---------- */
function buildCameraSpline() {
  const R = (t) => whaleCruise(t);
  const A = (v, dx, dy, dz) => [v.x + (dx || 0), v.y + (dy || 0), v.z + (dz || 0)];
  const c46 = R(46).addScaledVector(WH.N, 150).add(V3(0, -52, 0)).addScaledVector(WH.H0, 30);
  const c47 = R(47.1).addScaledVector(WH.N, 108).add(V3(0, -68, 0)).addScaledVector(WH.H0, 34);
  const mid = (a, b, k, bulge) => a.clone().lerp(b, k).add(bulge || V3());
  const inside = spline([
    [0.0, 0.35, 1.68, 26.0, 0.10, 3.00, -20, 42],
    [3.0, 0.24, 1.665, 24.55, 0.04, 3.08, -20, 42],
    /* one long, unhurried turn from the nave to the shelf that is about to stir */
    [5.0, 0.22, 1.655, 23.55, 0.24, 2.39, -0.36, 42],
    [5.8, 0.37, 1.671, 23.08, 2.49, 2.54, 1.12, 42],
    [6.6, 0.78, 1.711, 21.84, 5.99, 2.75, 4.09, 41.6],
    [7.4, 1.36, 1.766, 20.14, 8.50, 2.86, 7.90, 38.6],
    [8.2, 2.04, 1.824, 18.25, 9.12, 2.83, 11.15, 34.1],
    [9.0, 2.74, 1.876, 16.47, 8.67, 2.72, 12.75, 29.4],
    [9.7, 3.32, 1.908, 15.21, 8.81, 2.71, 12.79, 26.3],
    [10.4, 3.80, 1.92, 14.45, 8.90, 2.68, 12.52, 25],
    [11.4, 4.55, 1.95, 14.05, 8.70, 2.20, 12.6, 26],
    [12.2, 4.60, 1.92, 14.05, 8.30, 0.45, 12.6, 33],
    [13.0, 4.30, 1.92, 14.20, 6.60, 1.30, 12.4, 42],
    [13.8, 4.15, 1.94, 14.55, 4.90, 1.90, 13.4, 46],
    [15.0, 2.70, 2.35, 17.0, 0.20, 3.30, 0, 54],
    [16.6, 0.90, 2.80, 18.2, -0.30, 4.20, -8, 57],
    [18.5, 0.15, 3.30, 16.4, 0.00, 4.90, -12, 57],
    [20.0, 0.00, 3.85, 11.0, 0.00, 5.20, -20, 58],
    [22.0, -1.30, 4.70, 0.0, 0.50, 5.80, -18, 62],
    [24.0, 2.70, 6.30, -13.0, 1.00, 7.50, -30, 64],
    [26.0, 3.30, 8.10, -28.0, -1.00, 7.20, -44, 64],
    [28.0, -2.00, 6.60, -42.0, -4.50, 7.60, -56, 64],
    [28.8, -3.70, 7.15, -48.0, -4.31, 8.32, -61.73, 65.1],   /* passes inboard of the pillar at z=-48 */
    [29.6, -6.70, 8.00, -54.0, -3.00, 9.00, -68, 66],
    [30.3, -6.40, 8.85, -59.7, -0.02, 8.98, -73.75, 65.2],   /* ...and clear of the next */
    [31.0, -2.20, 9.60, -65.0, 2.50, 8.80, -80, 64],
    [33.0, 2.60, 8.00, -82.0, 0.50, 7.00, -100, 62],
    [34.5, 1.60, 6.00, -96.0, -0.50, 8.00, -118, 64],
    [35.8, 1.30, 3.60, -110.0, -0.50, 15.0, -126, 70],
    [37.0, 2.30, 2.60, -119.0, -0.30, 28.0, -125.5, 74],
    [38.45, 1.60, 6.50, -120.5, -0.30, 42.0, -124.5, 74],
    [39.4, 1.00, 12.0, -121.5, -0.30, 52.0, -124.5, 74],
  ]);
  const outside = spline([
    [38.45, 9.0, 45.0, -80.0, -2.0, 47.0, -124, 64],
    [39.4, 12.0, 50.0, -77.0, -4.0, 62.0, -128, 66],
    [40.4, 24.0, 74.0, -80.0, -22.0, 100.0, -180, 64],
    [41.6, 30.0, 106.0, -100.0, ...A(R(41.6), 14, -26, 26), 62],
    [43.0, 16.0, 136.0, -150.0, ...A(R(43.0), 4, -8, 0), 60],
    [44.4, 2.0, 156.0, -192.0, ...A(R(44.4), 0, 0, 0), 59],
    [46.0, ...A(c46), ...A(R(46).addScaledVector(WH.H0, 26), 0, -4, 0), 55],
    [47.1, ...A(c47), ...A(R(47.1).addScaledVector(WH.H0, 42), 0, -4, 0), 57],
    [48.2, ...A(WH.C48), ...A(R(48.2).addScaledVector(WH.H0, 62), 0, -8, 0), 62],
    [49.2, ...A(mid(WH.C48, WH.hit, 0.48, V3(4, -6, 6))), ...A(whaleHead(49.2, 104)), 64],
    [50.2, ...A(mid(WH.C48, WH.hit, 0.95, V3(0, -7, 0))), ...A(whaleHead(50.2, 120)), 63],
    [51.4, ...A(WH.hit, -1.0, -10.0, 0.0), ...A(whaleHead(51.4, 125), 0, -6, 0), 62],
    [52.4, ...A(WH.hit, -2.0, -10.0, -1.0), ...A(whaleHead(52.4, 138), 0, -8, 0), 62],
    [53.5, ...A(WH.hit, -3.0, -8.0, -2.0), ...A(whaleHead(53.5, 118), 0, -9, 0), 60],
    [54.4, ...A(WH.hit, 3.0, -4.0, 2.5), ...A(WH.hit, -22, -4, -8), 58],
    [55.2, -7.0, 76.0, -124.0, -10.0, 66.0, -130, 55],
    [60.0, -7.0, 76.0, -124.0, -10.0, 66.0, -130, 55],
  ]);
  return (t, out) => (t < CUT_T ? inside(t, out) : outside(t, out));
}
/* falls between two frames, so no motion-blur sample straddles it */
const CUT_T = 38.45;
let camSpline;

/* ---------- the flock's guide path (the camera flies inside the flock) ---------- */
let guideSpline;
function buildGuide() {
  const k = [[8, 0, 5, 8], [13, 0.5, 5, 5], [15, 0, 5.4, 1], [17, 0.3, 6.2, -5], [19, -0.8, 5.8, -8], [20.6, -0.6, 5.2, -7]];
  for (const t of [22, 24, 26, 28, 29.6, 31, 33, 34.5]) { const c = camSpline(t); k.push([t, c[0] * (t === 29.6 ? 0.75 : 1), c[1], c[2]]); }
  k.push([36, 2, 9, -116], [38, 0, 18, -124], [40, 0, 40, -128], [44, -30, 80, -170]);
  guideSpline = spline(k);
}
const guideAt = (t, out) => { const g = guideSpline(t); return (out || V3()).set(g[0], g[1], g[2]); };

/* ---------- the hero book ---------- */
let heroSpline;
function buildHeroPath() {
  const k = [
    [12.50, 8.20, 0.10, 12.6], [12.90, 7.25, 0.95, 12.35], [13.30, 6.05, 1.60, 12.55], [13.75, 5.02, 1.88, 13.40],
    [14.20, 3.95, 2.12, 13.95], [14.70, 2.40, 2.42, 13.0], [15.4, 1.15, 2.95, 9.6], [16.4, -0.9, 3.7, 5.0],
    [17.8, -1.6, 4.5, -1.0], [19.2, 0.6, 4.9, -5.0], [20.4, 1.6, 4.9, -7.5],
  ];
  heroSpline = spline(k);
}
function heroFlightPos(t, out) {
  out = out || V3();
  if (t < 20.0) { const p = heroSpline(t); return out.set(p[0], p[1], p[2]); }
  const c = camSpline(Math.min(t + 0.62, 35.2));
  const q = out.set(c[0] * 0.9 + 1.15 * Math.sin(t * 1.35), c[1] - 0.35 + 0.65 * Math.sin(t * 1.9 + 1), c[2]);
  if (t < 21.0) { const p = heroSpline(t); q.lerp(V3(p[0], p[1], p[2]), 1 - smooth(20.0, 21.0, t)); }
  /* it swerves round the pillar it would otherwise fly into */
  const swerve = smooth(28.2, 28.8, t) * (1 - smooth(29.8, 30.4, t));
  if (swerve > 0) {
    const dx = q.x + PILLAR_X, dz = q.z + 56, d = Math.max(0.05, Math.hypot(dx, dz));
    const push = swerve * 1.0 * Math.exp(-d * d / 0.8) / d;
    q.x += dx * push; q.z += dz * push;
  }
  if (t > 34.0) {
    const s = t - 34;
    const v = V3(Math.cos(s * 2.1) * 6, 7 + s * s * 1.45, ROT.z + Math.sin(s * 2.1) * 6);
    q.lerp(v, smooth(34.0, 36.0, t));
  }
  return q;
}
const HERO_F = 3.35;
const heroFlapPhase = (t) => (t - T.heroAir) * HERO_F;
function heroState(t) {
  const S = { pos: V3(), quat: new THREE.Quaternion(), theta: PI / 2, thetaPage: PI / 2, visible: t < 39.6, speed: 0 };
  const basis = (fwd, up) => {
    const z = fwd.clone().normalize(); const x = V3().crossVectors(up, z).normalize(); const y = V3().crossVectors(z, x).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  };
  const shelfQ = basis(V3(0, 1, 0), V3(1, 0, 0));
  const lieQ = basis(V3(0.10, 0, 1), V3(0, 1, 0));
  const restX = HERO_HOME.x;
  if (t < T.heroFall) {
    const stir = smooth(T.heroStir, T.heroStir + 0.2, t);
    const out = smoother(T.heroSlide, T.heroFall, t);
    const j = stir * (1 - smooth(11.3, 11.46, t));
    S.pos.set(restX - 0.40 * out - 0.012 * stir * Math.max(0, Math.sin(t * 31)) , HERO_HOME.y + 0.004 * j * Math.abs(Math.sin(t * 47)), HERO_HOME.z + 0.007 * j * Math.sin(t * 38));
    S.quat.copy(shelfQ);
    const wob = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), 0.055 * j * Math.sin(t * 29) * (0.6 + 0.4 * Math.sin(t * 7)));
    S.quat.premultiply(wob);
    const tip = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), 0.22 * smooth(11.28, 11.46, t));
    S.quat.premultiply(tip);
    S.theta = S.thetaPage = PI / 2;
  } else if (t < T.heroThump) {
    const u = (t - T.heroFall) / (T.heroThump - T.heroFall);
    const y = lerp(HERO_HOME.y, 0.075, u * u);
    S.pos.set(lerp(restX - 0.40, 8.2, u), y, HERO_HOME.z);
    const tip = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), 0.22);
    const q0 = shelfQ.clone().premultiply(tip);
    S.quat.copy(q0).slerp(lieQ, smooth(0.05, 1.0, u));
    S.theta = lerp(PI / 2, PI / 2 - 0.5, smooth(0.3, 1, u));
    S.thetaPage = S.theta + 0.1 * u;
  } else if (t < T.heroAir) {
    const s = t - T.heroThump;
    S.pos.set(8.2, 0.075 + 0.11 * Math.max(0, Math.sin(s / 0.17 * PI)) * Math.exp(-s * 4), HERO_HOME.z);
    S.quat.copy(lieQ);
    S.theta = lerp(PI / 2 - 0.5, 0.05, smooth(0.0, 0.17, s)) - 0.1 * Math.sin(s * 22) * Math.exp(-s * 9);
    S.thetaPage = lerp(PI / 2 - 0.4, 0.25, smooth(0.02, 0.28, s));
  } else {
    heroFlightPos(t, S.pos);
    const a = heroFlightPos(t + 0.06, V3()), b = heroFlightPos(Math.max(T.heroAir, t - 0.06), V3());
    const vel = a.sub(b);
    const speed = vel.length() / 0.12; S.speed = speed;
    let fwd = vel.normalize();
    const c = heroFlightPos(t + 0.3, V3()).sub(S.pos).normalize();
    const turn = c.x * fwd.z - c.z * fwd.x;
    const take = smooth(T.heroAir, T.heroAir + 0.45, t);
    const right = V3().crossVectors(V3(0, 1, 0), fwd).normalize();
    const up = V3().crossVectors(fwd, right).normalize().applyAxisAngle(fwd, clamp(turn * 1.5, -0.7, 0.7));
    /* it shows its back to the lens as it passes */
    const show = smooth(13.15, 13.55, t) * (1 - smooth(13.9, 14.5, t));
    up.applyAxisAngle(fwd, 0.75 * show);
    fwd.y *= 0.6; fwd.normalize();
    S.quat.copy(lieQ).slerp(basis(fwd, up), take);
    const ph = heroFlapPhase(t) * TAU;
    const amp = lerp(0.35, 0.68, take);
    S.theta = lerp(0.1, 0.26 + amp * Math.sin(ph), smooth(T.heroAir - 0.001, T.heroAir + 0.12, t));
    S.thetaPage = lerp(0.25, S.theta + 0.08 + 0.22 * (0.5 + 0.5 * Math.sin(ph - 1.4)), take);
    S.pos.y -= 0.035 * Math.sin(ph) * take;
  }
  return S;
}

/* ---------- the last page ---------- */
const pageSpline = spline([
  [53.9, -19.0, 92.0, -132.5], [54.4, -13.5, 81.0, -129.5], [54.9, -7.5, 62.0, -126.6], [55.4, -2.8, 40.0, -125.0],
  [55.9, -0.2, 22.0, -123.4], [56.4, 0.9, 10.5, -121.6], [56.85, 1.65, 4.0, -119.8], [57.2, 2.05, 1.05, -118.4],
  [57.5, LAND.x, 0.018, LAND.z], [60, LAND.x, 0.018, LAND.z],
]);
function pageState(t) {
  const p = pageSpline(t);
  const settle = smoother(56.1, 57.5, t);
  const pos = V3(p[0], p[1], p[2]);
  const sway = (1 - settle) * 1.0;
  pos.x += sway * 0.55 * Math.sin(t * 4.3);
  pos.z += sway * 0.35 * Math.sin(t * 3.1 + 1.0);
  if (t >= T.land) pos.set(LAND.x, 0.018, LAND.z);
  const o = pageCamOffset(t);
  const away = V3(-o[0], -o[1], -o[2]).normalize();          /* back of the leaf towards the lens */
  const air = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), away);
  const wob = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55 * Math.sin(t * 5.1), 0, 0.55 * Math.sin(t * 3.7 + 0.8)));
  const spin = new THREE.Quaternion().setFromAxisAngle(away, 0.9 * Math.sin(t * 1.9 + 0.4));
  air.premultiply(spin).multiply(wob);
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.07, 0));
  const quat = air.slerp(flat, smoother(56.5, 57.38, t));
  return { pos, quat, curl: 0.55 + 0.45 * settle, visible: t > 53.85 };
}
const pageCamOffset = spline([
  [53.9, 1.2, 1.9, 3.0], [54.5, 0.5, 1.1, 1.7], [55.05, 0.35, 1.45, 1.2], [55.75, 0.6, 0.35, 1.8], [56.6, 0.45, 0.45, 1.75],
  [57.1, 0.22, 0.80, 1.30], [57.5, 0.03, 1.05, 0.80], [58.6, 0.025, 0.93, 0.68], [60.0, 0.02, 0.80, 0.57],
]);

/* ---------- full camera ---------- */
const _cn = new Array(7), _cm = new Array(7);
function cameraBase(t) {
  const c = camSpline(t, _cn);
  return { pos: V3(c[0], c[1], c[2]), tgt: V3(c[3], c[4], c[5]), fov: c[6] };
}
function cameraAt(t) {
  const c = cameraBase(t);
  const pos = c.pos, tgt = c.tgt; let fov = c.fov;
  let roll = 0, focus = 12, aperture = 3.0;
  /* follow the hero book through its first flight */
  const hw = smooth(11.5, 12.0, t) * (1 - smooth(14.25, 15.1, t));
  const hs = t < 15.6 ? heroState(t) : null;
  if (hw > 0) {
    const hp = hs.pos.clone(); hp.y += 0.04;
    tgt.lerp(hp, hw * (t < 12.4 ? 0.75 : 0.93));
  }
  /* looking ahead while flying */
  const fly = smooth(20.6, 22.4, t) * (1 - smooth(33.0, 34.8, t));
  if (fly > 0) {
    const a = camSpline(t + 0.85, _cm);
    const ahead = V3(a[0], a[1] + 0.25, a[2]).sub(pos).normalize().multiplyScalar(14).add(pos);
    tgt.lerp(ahead, fly * 0.72);
    const p0 = camSpline(t - 0.35, _cm), v0 = V3(p0[0], p0[1], p0[2]);
    const p1 = camSpline(t + 0.35, _cm), v1 = V3(p1[0], p1[1], p1[2]);
    const acc = v0.clone().add(v1).addScaledVector(pos, -2).multiplyScalar(1 / (0.35 * 0.35));
    const f = v1.clone().sub(v0).normalize(), right = V3().crossVectors(f, V3(0, 1, 0)).normalize();
    roll = clamp(acc.dot(right) * 0.030, -0.34, 0.34) * fly;
  }
  /* follow the last page */
  const pw = smoother(54.0, 55.25, t);
  if (pw > 0) {
    const ps = pageState(t);
    const o = pageCamOffset(t);
    const pc = ps.pos.clone().add(V3(o[0], o[1], o[2]));
    pos.lerp(pc, pw);
    const look = ps.pos.clone(); look.z -= 0.012 * smooth(56.8, 57.5, t);
    tgt.lerp(look, smoother(54.0, 54.85, t));
    fov = lerp(fov, 40, smooth(55.0, 57.4, t));
  }
  /* handheld breath */
  const amp = 0.006 + 0.03 * fly + 0.05 * smooth(37.8, 38.6, t) * (1 - smooth(39.6, 40.8, t)) + 0.5 * smooth(41, 43, t) * (1 - smooth(52, 53, t));
  const calm = 1 - smooth(56.6, 57.5, t);
  pos.x += amp * calm * (Math.sin(t * 1.7) * 0.6 + Math.sin(t * 4.1 + 2) * 0.25);
  pos.y += amp * calm * (Math.sin(t * 2.3 + 1) * 0.5 + Math.sin(t * 5.3) * 0.2);
  /* shudder when the dome breaks */
  const sh = Math.exp(-Math.max(0, t - T.shatter) * 3.2) * (t >= T.shatter ? 1 : 0);
  pos.x += sh * 0.16 * Math.sin(t * 71); pos.y += sh * 0.12 * Math.sin(t * 57 + 1);
  roll += sh * 0.02 * Math.sin(t * 43);
  /* roll while spiralling up */
  roll += (t < CUT_T ? 0.16 * Math.sin(PI * sat((t - 35.2) / 4.0)) : 0) + 0.07 * Math.sin(PI * sat((t - 48.0) / 5.5));

  /* lens */
  const dist = pos.distanceTo(tgt);
  if (t < 15.6) {
    const d = pos.distanceTo(hs.pos);
    const k = smooth(8.0, 10.6, t) * (1 - smooth(14.3, 15.5, t));
    focus = lerp(12, d, k); aperture = lerp(3.0, t > 12.6 ? 17 : 11, k);
  } else if (t < 36) { const k = smooth(15.6, 21, t); focus = lerp(11, 8, k); aperture = lerp(3.0, 1.7, k); }
  else if (t < 53.0) { focus = dist; aperture = 0; }
  else {
    const k = smooth(54.2, 55.4, t);
    focus = lerp(7.0, dist, k);
    aperture = smooth(53.0, 53.8, t) * (lerp(6.0, 13, smooth(56.0, 57.8, t)) + 5.0 * smooth(54.6, 55.4, t) * (1 - smooth(55.9, 56.6, t)));
  }
  const near = t > 39.5 && t < 53.2 ? 0.8 : 0.06;
  return { pos, tgt, fov, roll, focus, aperture, near };
}

const exposureSpline = spline([
  [0, 1.2], [9, 1.2], [13, 1.2], [16, 1.15], [20, 1.38], [34, 1.38], [37.5, 1.34], [38.45, 1.3], [38.5, 1.12], [39.4, 1.04],
  [41, 1.0], [47, 1.02], [53.2, 1.08], [53.75, 1.0], [54.9, 1.08], [55.7, 1.75], [56.7, 1.6], [57.15, 1.4], [57.5, 1.0], [60, 1.0],
]);
const windAt = (t) => smooth(13.0, 14.0, t) * 0.18 + smooth(15.0, 19.5, t) * 0.82 + smooth(37.6, 38.6, t) * 0.5 - smooth(39.6, 41.5, t) * 1.2 - smooth(52, 54, t) * 0.26 + 0.28 * smooth(54.5, 55.5, t) * (1 - smooth(56, 57.6, t));
const fadeAt = (t) => smooth(0.0, 1.05, t) * (1 - smooth(59.48, 59.965, t));

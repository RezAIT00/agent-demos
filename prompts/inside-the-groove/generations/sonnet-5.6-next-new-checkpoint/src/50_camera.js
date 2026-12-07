// ============================================================================
// One continuous camera move, 60 s, no cuts.
// Early keys live in the record frame (the camera rides the city); beside the
// needle they live in the room frame (the city streams past); the final move
// is an orbit that pulls back from the stylus to the whole room.
// ============================================================================
const Cam = (() => {
  const D2R = Math.PI / 180;

  // non-uniform Catmull-Rom with no overshoot at extrema
  const spline = (keys, field, t) => {
    const n = keys.length;
    if (t <= keys[0].t) return keys[0][field];
    if (t >= keys[n - 1].t) return keys[n - 1][field];
    let i = 0;
    while (t > keys[i + 1].t) i++;
    const slope = (a) => (keys[a + 1][field] - keys[a][field]) / (keys[a + 1].t - keys[a].t);
    const tangent = (a) => {
      if (a <= 0) return slope(0);
      if (a >= n - 1) return slope(n - 2);
      const s0 = slope(a - 1), s1 = slope(a);
      if (s0 * s1 <= 0) return 0;
      const h0 = keys[a].t - keys[a - 1].t, h1 = keys[a + 1].t - keys[a].t;
      const m = (s0 * h1 + s1 * h0) / (h0 + h1);
      return Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(s0), 3 * Math.abs(s1));
    };
    const h = keys[i + 1].t - keys[i].t, u = (t - keys[i].t) / h;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * keys[i][field] + (u3 - 2 * u2 + u) * h * tangent(i)
      + (-2 * u3 + 3 * u2) * keys[i + 1][field] + (u3 - u2) * h * tangent(i + 1);
  };

  let A, B, canyonKeys, surveyA, surveyCanyon, viewTarget, right, front;

  const rotatedByRecord = (v, ang) => {
    const s = World.spindle, c = Math.cos(ang), sn = Math.sin(ang);
    const x = v.x - s.x, z = v.z - s.z;
    v.x = s.x + x * c - z * sn;
    v.z = s.z + x * sn + z * c;
    return v;
  };

  // smoothed centre line of a turn (so the camera follows the bends, not the ripples)
  const centreC = (j, s, half = 140) => {
    let sum = 0, w = 0;
    for (let i = -12; i <= 12; i++) {
      const ss = s + (i / 12) * half, a = ss / World.r0, g = World.gOf(j, a), k = 1 - Math.abs(i) / 13;
      sum += ((World.dL(g) + World.dR(g)) / Math.SQRT2) * k; w += k;
    }
    return World.R(j, s / World.r0) - World.r0 + sum / w;
  };

  function init() {
    const eS = World.edgeS, c1 = centreC(1, eS, 20);
    // phase A: camera position + heading + pitch
    const key = (t, x, y, z, hd, pit, fov) => ({ t, x, y, z, hd, pit, fov });
    const rk = (t, s, c, y, hd, pit, fov) => { const p = World.sc(s, c, y, new THREE.Vector3()); return key(t, p.x, p.y, p.z, hd, pit, fov); };
    A = [
      rk(0.0, 735, -18, 6.4, 201.5, 7.0, 40),
      rk(3.0, 790, -34, 21, 196, 4.5, 40),
      rk(6.0, 880, -120, 200, 171, -8, 45),
      rk(9.5, 1010, -270, 780, 216, -17, 49),
      rk(12.6, 1180, -540, 2100, 260, -16, 50),
      rk(15.2, 1700, -1050, 950, 318, -21, 46),
      rk(17.4, eS - 620, c1 + 45, 250, 356, -17, 46),
      rk(19.6, eS - 150, c1, 22, 360, -11, 48),
      rk(26.0, eS + 1330, c1, 8, 372, -8, 50),
      rk(28.4, eS + 880, c1 + 40, 105, 262, -12, 46),
      // room frame from here: the needle is at the origin, growing in the lens
      key(29.7, 1450, 105, -135, 187, -1, 44),
      key(31.0, 205, 34, -66, 184, 1.5, 40),
      key(33.0, 72, 9.5, -47, 145, -6, 40),
      key(34.3, 6, 13, -50, 96, -19, 46),
      key(35.5, -43, 1.0, -13, 17, -13, 46),        // behind the tip: both contacts
      key(36.6, -37, -2.5, -9.5, 14, -9, 48),
      key(37.15, -28, 21, -31, 47, -11, 50),        // up and over the roofs
      key(37.7, -5, 21, -70, 84, 5, 52),
      key(38.8, 62, 15, -128, 116, 13, 53),
      key(40.0, 108, 34, -185, 120, 13, 53),
      key(41.5, 120, 80, -300, 112, 13, 52),
    ];

    canyonKeys = [
      { t: 18.2, s: eS - 520, off: 0, y: 40, hd: 0, pit: -12, fov: 48 },
      { t: 19.4, s: eS - 190, off: -3, y: 3, hd: -4, pit: -10, fov: 52 },
      // down below the hanging lanterns, so none passes close to the lens, and
      // slow enough (about 40 m/s) that their light never flickers
      { t: 20.4, s: eS + 430, off: -7, y: -8, hd: -13, pit: -18, fov: 56 },
      { t: 21.4, s: eS + 840, off: -9, y: -11, hd: -16, pit: -22, fov: 58 },
      { t: 23.2, s: eS + 912, off: -9, y: -11, hd: -17, pit: -22, fov: 58 },
      { t: 24.6, s: eS + 1000, off: 9, y: -11, hd: 17, pit: -22, fov: 58 },
      { t: 26.6, s: eS + 1078, off: 9, y: -11, hd: 15, pit: -21, fov: 56 },
      { t: 27.8, s: eS + 1260, off: 0, y: 18, hd: -10, pit: -11, fov: 50 },
    ];

    // The survey path: the town and its crowds keep clear of these keys. It is
    // the flight as first laid out; the refinements above only lift the lens over
    // the roofs, or take it down the unbuilt canyon of the song.
    surveyA = A.filter((k) => k.t !== 37.15).map((k) => (k.t === 37.7 ? key(37.7, -4, 12, -70, 86, 11, 52) : k));
    const first = { 20.4: [340, -12, -2, -21], 21.4: [800, -14, -3, -26], 23.2: [1010, -14, -3, -26], 24.6: [1150, 14, -3, -26], 26.6: [1380, 14, -3, -23], 27.8: [1500, 0, 24, -11] };
    surveyCanyon = canyonKeys.map((k) => (first[k.t] ? { ...k, s: eS + first[k.t][0], off: first[k.t][1], y: first[k.t][2], pit: first[k.t][3] } : k));

    // phase B: orbit about a moving target
    right = new THREE.Vector3(Math.cos(43.4 * D2R), 0, Math.sin(43.4 * D2R));
    front = new THREE.Vector3(-Math.sin(43.4 * D2R), 0, Math.cos(43.4 * D2R));
    viewTarget = World.spindle.clone().addScaledVector(right, -55000).addScaledVector(front, -5000);
    viewTarget.y = 62000;
    const ok = (t, x, y, z, az, el, dist, fov) => ({ t, x, y, z, az, el, ld: Math.log(dist), fov });
    B = [
      ok(39.0, 0, 90, 0, 300, -14, 205, 53),
      ok(41.2, 0, 60, 0, 236, 11, 430, 52),          // the canyon begins to stream
      ok(43.0, 500, 330, 0, 197, 19, 1900, 50),      // the whole ribbon city rushing at the lens
      ok(45.0, 2600, 1000, 0, 112, 12, 13800, 46),   // up the shank and along the cantilever
      ok(47.2, 9500, 4300, 0, 130, 19, 46000, 40),   // the cartridge in profile
      ok(50.0, 13000, 5600, -3000, 146, 24, 74000, 37),
      ok(52.4, 8000, 0, -45000, 135, 27, 235000, 35),
      ok(55.2, viewTarget.x * 0.8, viewTarget.y * 0.7, viewTarget.z * 0.92, 133.5, 25, 760000, 34),
      ok(58.8, viewTarget.x, viewTarget.y, viewTarget.z, 133.4, 21.5, 1520000, 33),
      ok(60.0, viewTarget.x, viewTarget.y, viewTarget.z, 133.4, 21.5, 1520000, 33),
    ];
  }

  const dirOf = (az, el) => new THREE.Vector3(Math.cos(el * D2R) * Math.cos(az * D2R), Math.sin(el * D2R), Math.cos(el * D2R) * Math.sin(az * D2R));
  const recWeight = (t) => 1 - U.smooth(27.4, 31.0, t);

  function phaseA(t, A, canyonKeys) {
    let pos = new THREE.Vector3(spline(A, 'x', t), spline(A, 'y', t), spline(A, 'z', t));
    let hd = spline(A, 'hd', t), pit = spline(A, 'pit', t), fov = spline(A, 'fov', t);
    const wc = U.smooth(18.3, 20.0, t) * (1 - U.smooth(26.5, 28.2, t));
    if (wc > 0) {
      const s = spline(canyonKeys, 's', t), off = spline(canyonKeys, 'off', t);
      const p = World.sc(s, centreC(1, s) + off, spline(canyonKeys, 'y', t), new THREE.Vector3());
      pos.lerp(p, wc);
      const h = spline(canyonKeys, 'hd', t) + 360 - (s / World.r0) / D2R;
      hd = U.lerp(hd, h, wc);
      pit = U.lerp(pit, spline(canyonKeys, 'pit', t), wc);
      fov = U.lerp(fov, spline(canyonKeys, 'fov', t), wc);
    }
    const w = recWeight(t);
    if (w > 0) {
      const ang = w * World.recordAngle(t);
      rotatedByRecord(pos, ang);
      hd += ang / D2R;
    }
    const target = pos.clone().addScaledVector(dirOf(hd, pit), Math.max(20, pos.length() * 0.2));
    return { pos, target, fov };
  }

  function phaseB(t) {
    const T = new THREE.Vector3(spline(B, 'x', t), spline(B, 'y', t), spline(B, 'z', t));
    const dist = Math.exp(spline(B, 'ld', t));
    const pos = T.clone().addScaledVector(dirOf(spline(B, 'az', t), spline(B, 'el', t)), dist);
    return { pos, target: T, fov: spline(B, 'fov', t) };
  }

  // gentle hand-held life: a slow, small float that stops for the final second
  function breathe(p, t) {
    const d = p.pos.distanceTo(p.target);
    const k = 0.0016 * (1 - U.smooth(57.5, 59.0, t));
    p.target.x += U.noise1(t * 0.9, 11) * d * k;
    p.target.y += U.noise1(t * 1.1, 23) * d * k;
    p.target.z += U.noise1(t * 0.8, 37) * d * k;
    return p;
  }

  function pose(t) { return flight(t, A, canyonKeys); }
  const survey = (t) => flight(t, surveyA, surveyCanyon);

  function flight(t, a0, c0) {
    const wb = U.smoother((t - 39.2) / 2.0);
    let p;
    if (wb <= 0) p = phaseA(t, a0, c0);
    else if (wb >= 1) p = phaseB(t);
    else {
      const a = phaseA(t, a0, c0), b = phaseB(t);
      const da = a.target.clone().sub(a.pos).normalize(), db = b.target.clone().sub(b.pos).normalize();
      const pos = a.pos.lerp(b.pos, wb);
      const dir = da.lerp(db, wb).normalize();
      p = { pos, target: pos.clone().addScaledVector(dir, 200), fov: U.lerp(a.fov, b.fov, wb) };
    }
    breathe(p, t);
    // near plane follows the distance to whatever is closest
    const h = Math.max(1, Math.abs(p.pos.y));
    p.near = U.clamp(t < 18 || t > 28 ? h * 0.06 : 0.35, 0.35, 20000);
    if (t > 28 && t < 41) p.near = 0.8;
    if (t >= 41) p.near = U.clamp(p.pos.distanceTo(p.target) * 0.012, 2, 12000);
    p.far = 6e6;
    return p;
  }

  // depth of field: only once the picture is the size of a room
  function lens(t) {
    return { aperture: 5200 * U.smooth(50.8, 55.5, t), focus: new THREE.Vector3(0, 0, 0).lerp(World.spindle, 0.45 * U.smooth(53, 58, t)) };
  }

  return { init, pose, survey, lens, recWeight, centreC, get viewTarget() { return viewTarget; }, get right() { return right; }, get front() { return front; }, dirOf };
})();

// ------------------------------------------------------------------ scene: Manhattan, 15:30 (m)
const MANHATTAN = (() => {
  const ANT = [-52, 34.55, 176];
  const WIN = [0, 14.9, 0];
  const D = V.len(V.sub(WIN, ANT));
  // the phone's screen centre in city coordinates; apartment space has its origin there
  const PH = [0.05, 13.956, -0.72];
  const yaw = 0.18;
  const EX = [-Math.cos(yaw), 0, Math.sin(yaw)], EY = [Math.sin(yaw), 0, Math.cos(yaw)];
  const W = (p) => V.add(p, PH);                  // apartment -> city
  // the spot on the heart's edge we go down to, 4.55 mm right of its point and 2.4 mm above
  const TGT = V.add(V.mul(EX, 0.00455), V.mul(EY, -0.0114));
  const OVER = V.add(TGT, [0, 0.0055, -0.0004]);
  const UP = [0, 1, 0], MID = V.norm([0.12, 0.5, 0.86]);
  const city = [
    { t: 45.35, p: [-100.2, 2.3, 258], q: [-97.4, 9, 160], f: 60 },
    { t: 45.72, p: [-99.4, 13, 238], q: [-92, 21, 80], f: 58 },
    { t: 46.15, p: [-104, 45, 228], q: [-52, 37, -150], f: 52 },
    { t: 46.80, p: [-120, 58, 252], q: [-4, 40, -300], f: 48 },
    { t: 47.40, p: [-74, 41.5, 200], q: [-48, 33.6, 166], f: 46 },
    { t: 47.80, p: [-56.0, 35.7, 180.8], q: [-52.1, 34.35, 176], f: 42 },
    { t: 48.55, p: [-49.2, 35.3, 179.3], q: [-52, 34.4, 175.8], f: 42 },
    { t: 48.95, p: [-52.9, 35.15, 178.5], q: [-49.4, 33.5, 168], f: 50 },
    { t: 49.18, p: [-51.2, 35.45, 176.9], q: [-30, 26, 106], f: 52 },
    { t: 49.40, p: [-26, 26.2, 88], q: [0, 15, 0], f: 50 },
    { t: 49.54, p: [-2.9, 15.4, 8.2], q: [-0.15, 14.78, -1], f: 48 },
    { t: 49.66, p: [-0.40, 14.76, 1.22], q: [-0.2, 14.62, -1], f: 46 },
  ];
  const room = [
    { t: 49.80, p: W([-0.42, 0.73, 0.66]), q: W([-0.1, 0.38, -0.3]), f: 48, up: UP },
    { t: 50.15, p: W([-0.46, 0.50, 0.28]), q: W([0.02, 0.07, -0.17]), f: 46, up: UP },
    { t: 50.65, p: W([-0.50, 0.37, -0.10]), q: W([0.03, 0.02, -0.02]), f: 40, up: UP },
    { t: 51.15, p: W([-0.23, 0.35, -0.36]), q: W([0.0, 0.0, 0.02]), f: 40, up: UP },
    { t: 51.60, p: W([-0.05, 0.17, -0.09]), q: W([-0.004, 0, -0.008]), f: 40, up: MID },
    { t: 51.90, p: W(V.add(TGT, [0, 0.036, -0.005])), q: W(TGT), f: 40, up: EY },
    { t: 52.12, p: W(OVER), q: W(TGT), f: 40, up: EY },
  ];
  const after = [
    { t: 52.88, p: W(OVER), q: W(TGT), f: 40, up: EY },
    { t: 53.30, p: W([-0.008, 0.075, -0.055]), q: W([-0.002, 0, -0.008]), f: 40, up: MID },
    { t: 53.80, p: W([-0.14, 0.27, -0.27]), q: W([0.0, 0.0, -0.01]), f: 40, up: UP },
    { t: 54.35, p: W([-0.24, 0.37, -0.22]), q: W([0.0, 0.06, -0.06]), f: 42, up: UP },
    { t: 54.80, p: W([-0.39, 0.62, 0.22]), q: W([-0.02, 0.1, -0.2]), f: 46, up: UP },
    { t: 55.07, p: W([-0.41, 0.73, 0.74]), q: W([-0.05, 0.17, -0.34]), f: 48, up: UP },
    { t: 55.45, p: [-1.5, 16.1, 3.8], q: [-0.1, 14.15, -1.4], f: 50, up: UP },
  ];
  const trackA = track(city.map((k) => ({ ...k, up: UP })));
  const trackB = track([city[city.length - 1], ...room].map((k) => ({ up: UP, ...k })));
  const trackC = track(after);
  // the climb: distance from the apartment grows exponentially, the view tips straight down
  const climbT = [55.45, 55.9, 56.35, 56.8, 57.2];
  const logD = catmull(climbT, [Math.log(5.9), Math.log(42), Math.log(260), Math.log(1150), Math.log(3500)]);
  const elev = catmull(climbT, [0.40, 0.46, 0.62, 1.12, 1.55]);
  const azim = catmull(climbT, [-0.25, -0.38, -0.30, -0.42, -0.507]);
  const north = [-0.485, 0, -0.875];
  const climb = (t) => {
    const k = smooth(56.05, 56.8, t);
    const tgt = V.lerp([-0.1, 14.15, -1.4], [-10, 12, -60], k);
    const d = Math.exp(logD(t)), e = elev(t), a = azim(t);
    const p = V.add(tgt, [Math.sin(a) * Math.cos(e) * d, Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d]);
    const up = V.norm(V.lerp(UP, north, smooth(56.3, 57.0, t)));
    return { p, q: tgt, f: lerp(50, 46, smooth(56.0, 57.2, t)), up };
  };
  // down to the glass and back at a steady rate of magnification, matching the pixel shot
  const spot = W(TGT);
  const dist = (p) => V.len(V.sub(p, spot));
  const inLog = catmull([50.65, 51.15, 51.60, 51.88, 52.12], [dist(room[2].p), dist(room[3].p), dist(room[4].p), 0.0288, dist(W(OVER))].map(Math.log));
  const outLog = catmull([52.88, 53.12, 53.30, 53.80, 54.35], [dist(W(OVER)), 0.027, dist(after[1].p), dist(after[2].p), dist(after[3].p)].map(Math.log));
  const reach = (c, d) => { c.p = V.add(spot, V.mul(V.norm(V.sub(c.p, spot)), d)); };
  // The last stretch to the window runs along the same path, re-timed into one steady braking: the two
  // tracks that meet there would otherwise slow, surge and slow again.
  const arrive = (() => {
    const A = 49.50, B = 49.80, BEHIND = -1.5;
    const path = (t) => (t < 49.66 ? trackA(t) : trackB(t));
    const u = (t) => Math.log(path(t).p[2] - BEHIND);
    const u0 = u(A), u1 = u(B), m0 = (u(A) - u(A - 1e-4)) / 1e-4 * (B - A), m1 = (u(B + 1e-4) - u(B)) / 1e-4 * (B - A);
    const run = (t) => {
      const s = (t - A) / (B - A), s2 = s * s, s3 = s2 * s;
      const z = BEHIND + Math.exp((2 * s3 - 3 * s2 + 1) * u0 + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * u1 + (s3 - s2) * m1);
      let lo = A, hi = B;
      for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (path(mid).p[2] > z) lo = mid; else hi = mid; }
      return path(lo);
    };
    return { A, B, run };
  })();
  const nyCam = (t) => {
    let c;
    if (t > arrive.A && t < arrive.B) c = arrive.run(t);
    else if (t < 49.66) c = trackA(t);
    else if (t < 52.5) c = trackB(Math.min(t, 52.12));
    else if (t < 55.45) c = trackC(Math.max(t, 52.88));
    else c = climb(t);
    if (t > 50.65 && t < 52.12) reach(c, Math.exp(inLog(t)));
    else if (t > 52.88 && t < 54.35) reach(c, Math.exp(outLog(t)));
    c.up = V.norm(c.up || UP);
    const ph = V.add(PH, V.mul([0.012, 0.165, -0.13], smoother(54.16, 55.15, t)));     // follows the phone as it is lifted
    // where the lens is focused
    const dq = V.len(V.sub(c.q, c.p));
    if (t < 47.3) c.d = 90;
    else if (t < 48.8) c.d = lerp(90, V.len(V.sub(ANT, c.p)), smooth(47.3, 47.7, t));
    else if (t < 49.2) c.d = V.len(V.sub(ANT, c.p)) + 0.4;
    else if (t < 49.66) c.d = Math.min(60, dq);
    else if (t < 54.2) c.d = lerp(Math.min(60, dq), V.len(V.sub(ph, c.p)), smooth(49.66, 49.8, t));      // on the table: the face stays soft
    else if (t < 55.45) c.d = lerp(V.len(V.sub(ph, c.p)), dq, smooth(55.05, 55.4, t));
    else c.d = Math.max(dq, 1);
    // close over the glass the lens follows what it looks at
    const near = smooth(51.35, 51.75, t) * (1 - smooth(53.25, 53.75, t));
    if (near > 0) c.d = lerp(c.d, dq, near);
    return c;
  };
  const camAt = nyCam;
  const frontAt = (t) => {
    if (t < 48.86) return 0;
    const base = Math.max(0, Math.min(t, 49.2) - 48.86) * 7;
    if (t < 49.2) return base;
    const ride = V.len(V.sub(camAt(t).p, ANT)) + 2.0 + 9 * smooth(49.2, 49.38, t) * (1 - smooth(49.46, 49.56, t));
    return Math.min(D + (t - 49.5) * 6, Math.max(base, lerp(base, ride, smooth(49.2, 49.32, t))));
  };

  // pigeons wheeling over the water towers
  const birds = () => {
    const N = 26;
    const A = new Float32Array(N * 4);
    const r = rng(91);
    for (let i = 0; i < N; i++) A.set([r(), r(), r(), r()], i * 4);
    const geo = quadGeometry(N, { aA: A });
    const mat = overlayMaterial(`
      in vec3 position; in vec4 aA;
      out vec2 vUv; out float vZ, vFlap, vSun;
      void main() {
        float ph = uTime * (0.55 + 0.1 * aA.y) + aA.x * 1.1;
        vec3 c = vec3(-52.0 + 20.0 * cos(ph) + (aA.z - 0.5) * 11.0, 38.0 + 4.0 * sin(ph * 1.7) + (aA.w - 0.5) * 6.0, 92.0 + 17.0 * sin(ph) + (aA.y - 0.5) * 10.0);
        vec3 v = toView(c);
        float px = 2.0 * uTanFov * max(v.z, 0.5) / uRes.y;
        float s = max(0.34, px * 2.2);
        v.xy += position.xy * s;
        vUv = position.xy; vZ = v.z;
        vFlap = sin(uTime * 17.0 + aA.x * 31.0);
        vSun = aA.w;
        gl_Position = project(v);
      }`, `
      in vec2 vUv; in float vZ, vFlap, vSun;
      void main() {
        float x = abs(vUv.x);
        float wing = vUv.y - vFlap * 0.5 * x + 0.18 * x * x;
        float a = smoothstep(0.13 * (1.0 - x) + 0.035, 0.0, abs(wing)) * step(x, 0.97);
        a = max(a, smoothstep(0.17, 0.1, length(vUv * vec2(1.4, 1.0))));
        a *= visible(vZ, 1.0);
        vec3 col = mix(vec3(0.05, 0.045, 0.055), vec3(0.75, 0.48, 0.3), step(0.72, vSun));
        o = vec4(col * a, a);
      }`, {});
    return new THREE.Mesh(geo, mat);
  };

  let overlay;
  registerScene('manhattan', {
    tiles: 8,
    uniforms: () => ({ uFront: { value: 0 }, uWaveGain: { value: 0 }, uLanding: { value: 0 } }),
    init() { overlay = makeOverlayScene([birds()]); },
    update(u, layer) {
      const t = layer.t;
      u.uFront.value = frontAt(t);
      u.uWaveGain.value = smooth(48.88, 49.02, t) * (1 - smooth(49.6, 49.66, t)) * (t < 52 ? 1 : 0);
      u.uLanding.value = smooth(49.5, 49.57, t) * (t < 52 ? 1 : 0);
    },
    overlay(engine, layer, target, jitter) { return drawOverlay(engine, overlay, layer, target, jitter); },
  });
  // the window as an opening that one scene can be seen through from the other
  const portal = () => ({ c: [0, 14.9, 0.001], n: [0, 0, 1], tx: [1, 0, 0], ty: [0, 1, 0], shape: 1, rect: [0.80, 1.0], r: 1 });
  return { camAt, ANT, WIN, PH, EX, EY, TGT, portal };
})();

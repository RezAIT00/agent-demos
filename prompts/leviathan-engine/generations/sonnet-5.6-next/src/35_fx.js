/* ================= life and weather: boid flock, dust motes, rain, lightning, lantern drones ================= */

/* ---------- boids: simulated once from a seeded state with a fixed step, then sampled at any t ---------- */
const FLOCK = { N: 1700, NA: 300, t0: -3, dt: 1 / 30, steps: 0, pos: null };
function flockLeader(g, t) {
  if (g === 0) { const a = 0.35 + t * 0.12; return V3(100 + 1450 * Math.cos(a), 70 + 150 * Math.sin(a * 0.8), 760 * Math.sin(a)); }
  if (g === 1) { const b = 1.2 + t * 0.16; return V3(-620 + 520 * Math.cos(b), 40 + 140 * Math.sin(b * 1.3), 480 * Math.sin(2 * b)); }
  if (g === 2) {
    const keys = [[-3, 1300, 120, 2300], [6, 800, 160, 1800], [10.5, 380, 230, 1330], [12.2, 160, 250, 1040], [13.8, -300, 290, 700], [17, -1000, 230, 1100], [22, -500, 380, -700], [27, 900, 360, -900], [31, 1500, 300, 600]].map(k => ({ t: k[0], v: [k[1], k[2], k[3]] }));
    const v = keyInterp(keys, t); return V3(v[0], v[1], v[2]);
  }
  const a = 1.0 - t * 0.27; return V3(210 + 380 * Math.cos(a), 230 + 40 * Math.sin(a * 2.0), 330 * Math.sin(a));
}
function simulateFlock() {
  const N = FLOCK.N, dt = FLOCK.dt, steps = Math.ceil((DURATION + 0.8 - FLOCK.t0) / dt) + 2; FLOCK.steps = steps;
  const rnd = mulberry32(555), P = new Float32Array(steps * N * 3);
  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N);
  const grp = new Uint8Array(N); for (let i = 0; i < N; i++) grp[i] = (i % 10 < 4) ? 0 : (i % 10 < 7 ? 1 : 3);
  for (let i = 0; i < N; i++) { const L = flockLeader(grp[i], FLOCK.t0); px[i] = L.x + (rnd() - 0.5) * 260; py[i] = L.y + (rnd() - 0.5) * 120; pz[i] = L.z + (rnd() - 0.5) * 260; const a = rnd() * TAU; vx[i] = Math.cos(a) * 50; vy[i] = (rnd() - 0.5) * 6; vz[i] = Math.sin(a) * 50; }
  const CELL = 60, G = 128, head = new Int32Array(G * G * G), next = new Int32Array(N);
  const cellOf = (x, y, z) => ((Math.floor(x / CELL) & 127) * G + (Math.floor(y / CELL) & 127)) * G + (Math.floor(z / CELL) & 127);
  const ax = new Float32Array(N), ay = new Float32Array(N), az = new Float32Array(N);
  for (let s = 0; s < steps; s++) {
    const t = FLOCK.t0 + s * dt;
    for (let i = 0; i < N; i++) { const o = (s * N + i) * 3; P[o] = px[i]; P[o + 1] = py[i]; P[o + 2] = pz[i]; }
    if (s === steps - 1) break;
    head.fill(-1);
    for (let i = 0; i < N; i++) { const c = cellOf(px[i], py[i], pz[i]); next[i] = head[c]; head[c] = i; }
    const Ls = [flockLeader(0, t), flockLeader(1, t), flockLeader(2, t), flockLeader(3, t)];
    for (let i = 0; i < N; i++) {
      let sx = 0, sy = 0, sz = 0, alx = 0, aly = 0, alz = 0, cx = 0, cy = 0, cz = 0, n = 0;
      const gx = Math.floor(px[i] / CELL), gy = Math.floor(py[i] / CELL), gz = Math.floor(pz[i] / CELL);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        let j = head[(((gx + dx) & 127) * G + ((gy + dy) & 127)) * G + ((gz + dz) & 127)]; let cap = 0;
        while (j >= 0 && cap++ < 24) { if (j !== i) { const ddx = px[i] - px[j], ddy = py[i] - py[j], ddz = pz[i] - pz[j], d2 = ddx * ddx + ddy * ddy + ddz * ddz; if (d2 < 3600) { n++; alx += vx[j]; aly += vy[j]; alz += vz[j]; cx += px[j]; cy += py[j]; cz += pz[j]; if (d2 < 196) { const k = 1 / (d2 + 1); sx += ddx * k; sy += ddy * k; sz += ddz * k; } } } j = next[j]; }
      }
      let fx = 0, fy = 0, fz = 0;
      if (n > 0) { fx += (alx / n - vx[i]) * 0.9 + (cx / n - px[i]) * 0.07 + sx * 260; fy += (aly / n - vy[i]) * 0.9 + (cy / n - py[i]) * 0.07 + sy * 260; fz += (alz / n - vz[i]) * 0.9 + (cz / n - pz[i]) * 0.07 + sz * 260; }
      const L = Ls[grp[i]], tx = L.x - px[i], ty = L.y - py[i], tz = L.z - pz[i], td = Math.hypot(tx, ty, tz) + 1e-3, gk = Math.min(1, td / 500) * 1.05;
      fx += tx / td * gk * 42; fy += ty / td * gk * 42; fz += tz / td * gk * 42;
      // keep clear of the hull (elliptical tube of varying radius)
      const xx = px[i]; if (xx > -980 && xx < 1030) { const r = hullRel(clamp(xx, -800, 1000)), ry = RY0 * r + 60, rz = RZ0 * r + 60, yy = py[i] - swY(clamp(xx, -1000, 1000), t); const k = Math.hypot(yy / ry, pz[i] / rz); if (k < 1.25) { const push = (1.25 - k) * 260; const nyv = yy / (ry * ry), nzv = pz[i] / (rz * rz), nl = Math.hypot(nyv, nzv) + 1e-6; fy += nyv / nl * push; fz += nzv / nl * push; } }
      if (py[i] < -330) fy += (-330 - py[i]) * 0.8;
      // wander
      const h = (Math.sin(t * 1.7 + i * 12.9898) * 43758.5453); fx += (h - Math.floor(h) - 0.5) * 6; fy += (Math.sin(t * 1.3 + i * 7.13) * 0.5) * 3; fz += (Math.cos(t * 1.1 + i * 3.77) * 0.5) * 6;
      ax[i] = fx; ay[i] = fy; az[i] = fz;
    }
    for (let i = 0; i < N; i++) {
      vx[i] += ax[i] * dt; vy[i] += ay[i] * dt; vz[i] += az[i] * dt;
      const sp = Math.hypot(vx[i], vy[i], vz[i]) + 1e-6, tgt = clamp(sp, 46, 74); const k = tgt / sp; vx[i] *= k; vy[i] *= k; vz[i] *= k;
      px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
    }
  }
  FLOCK.pos = P;
}
function flockAt(i, t, out) {
  const f = (t - FLOCK.t0) / FLOCK.dt, s = clamp(Math.floor(f), 1, FLOCK.steps - 3), u = f - s, N = FLOCK.N, P = FLOCK.pos;
  const g = (k, c) => P[((s + k) * N + i) * 3 + c];
  for (let c = 0; c < 3; c++) { const p0 = g(-1, c), p1 = g(0, c), p2 = g(1, c), p3 = g(2, c); out.p[c] = 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u); out.v[c] = 0.5 * ((-p0 + p2) + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * u + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * u * u) / FLOCK.dt; }
}
function birdGeometry() {
  const gb = new GB(); gb.col = [0.02, 0.2, 0.7];
  const quad = (a, b, c, d, n) => { const i = [a, b, c, d].map(p => gb.v(p, n, 0, 0)); gb.q(i[0], i[1], i[2], i[3]); };
  const up = V3(0, 1, 0), dn = V3(0, -1, 0);
  for (const side of [-1, 1]) {                                       // wing: 6 spanwise strips so the flap bends smoothly
    const S = 6; for (let k = 0; k < S; k++) {
      const z0 = side * k / S * 1.0, z1 = side * (k + 1) / S * 1.0, c0 = 0.52 * (1 - 0.55 * (k / S)), c1 = 0.52 * (1 - 0.55 * ((k + 1) / S)), sw0 = -0.22 * (k / S), sw1 = -0.22 * ((k + 1) / S);
      const a = V3(0.15 + sw0, 0.02, z0), b = V3(0.15 + sw0 - c0, 0.0, z0), c = V3(0.15 + sw1 - c1, 0.0, z1), d = V3(0.15 + sw1, 0.02, z1);
      quad(a, b, c, d, up); quad(a, d, c, b, dn);
    }
  }
  const body = new THREE.SphereGeometry(1, 10, 6).scale(0.34, 0.1, 0.1).translate(0.02, 0, 0), head = new THREE.SphereGeometry(0.075, 8, 6).translate(0.36, 0.01, 0), beak = new THREE.ConeGeometry(0.03, 0.16, 6).rotateZ(-Math.PI / 2).translate(0.47, 0.0, 0), tail = new THREE.ConeGeometry(0.1, 0.34, 4).rotateZ(Math.PI / 2).scale(1, 0.12, 1).translate(-0.46, 0, 0);
  const wing = gb.geo(); const others = [body, head, beak, tail].map(g => { const q = g.toNonIndexed(); const n = q.attributes.position.count; const col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = 0.3; col[i * 3 + 1] = 0.2; col[i * 3 + 2] = 0.7; } q.setAttribute('color', new THREE.BufferAttribute(col, 3)); return q; });
  const w2 = wing.toNonIndexed(); return BGU.mergeGeometries([w2, ...others]);
}
const BIRDS = {};
function buildBirds(group) {
  simulateFlock();
  const geo = birdGeometry(); geo.deleteAttribute('color');
  const mat = MATS.bird = makeMat({ anim: true, warp: false, feat: 0.04, bump: 0.6, oil: 0.4, rmin: 0.28, env: 2.2 });
  const N = FLOCK.N + FLOCK.NA, rnd = mulberry32(31337); const items = [];
  for (let i = 0; i < N; i++) items.push({ M: new THREE.Matrix4(), col: [rnd() < 0.7 ? rnd() * 0.12 : 0.3 + rnd() * 0.1, 0.2 + rnd() * 0.4, 0.5], anim: [6, 11 + rnd() * 5, rnd() * TAU, 0.55 + rnd() * 0.2] });
  const mesh = makeInst(geo, mat, items, { cast: false, receive: false }); mesh.castShadow = false; mesh.customDepthMaterial = undefined; group.add(mesh); BIRDS.mesh = mesh; BIRDS.tmp = { p: [0, 0, 0], v: [0, 0, 0] };
}
const PASS_KEYS = [[-3, 1800, 200, 2800], [9.5, 520, 240, 1700], [11.6, 220, 215, 1180], [12.25, 60, 205, 1040], [12.9, -150, 230, 880], [14.5, -600, 300, 500], [17, -1500, 320, -500], [24, -2200, 400, -1800], [31, -2600, 450, -2400]].map(k => ({ t: k[0], v: [k[1], k[2], k[3]] }));
function passAt(j, t, out) {                       // analytic wheeling sub-flock that sweeps past the lens around t = 12.2
  const c = keyInterp(PASS_KEYS, t), r = 14 + (j * 37 % 120), a = j * 2.399 + t * (0.9 + (j % 5) * 0.12), b = j * 1.713 + t * 0.7;
  out[0] = c[0] + Math.cos(a) * r * 1.6; out[1] = c[1] + Math.sin(b) * r * 0.5; out[2] = c[2] + Math.sin(a) * r * 1.6;
}
const _bm = new THREE.Matrix4(), _bx = V3(), _by = V3(), _bz = V3(), _bp = V3();
function updateBirds(t) {
  const mesh = BIRDS.mesh, tmp = BIRDS.tmp, N = FLOCK.N, arr = mesh.instanceMatrix.array;
  const NT = FLOCK.N + FLOCK.NA, pa = [0, 0, 0], pb = [0, 0, 0];
  for (let i = 0; i < NT; i++) {
    if (i < FLOCK.N) flockAt(i, t, tmp);
    else { const j = i - FLOCK.N; passAt(j, t, pa); passAt(j, t + 0.05, pb); for (let c = 0; c < 3; c++) { tmp.p[c] = pa[c]; tmp.v[c] = (pb[c] - pa[c]) / 0.05; } }
    _bx.set(tmp.v[0], tmp.v[1], tmp.v[2]); const sp = _bx.length() + 1e-6; _bx.multiplyScalar(1 / sp);
    _bz.set(0, 1, 0).cross(_bx).normalize(); if (_bz.lengthSq() < 1e-6) _bz.set(0, 0, 1); _by.copy(_bx).cross(_bz).normalize();
    const bank = 0.35 * Math.sin(i * 12.9 + t * 0.7); const cb = Math.cos(bank), sb = Math.sin(bank);
    const ty = _by.clone().multiplyScalar(cb).addScaledVector(_bz, sb), tz = _bz.clone().multiplyScalar(cb).addScaledVector(_by, -sb);
    const sc = 4.2 + (i % 7) * 0.35;
    _bm.makeBasis(_bx.clone().multiplyScalar(sc), ty.multiplyScalar(sc), tz.multiplyScalar(sc)); _bm.setPosition(tmp.p[0], tmp.p[1], tmp.p[2]); _bm.toArray(arr, i * 16);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

/* ---------- dust motes in light shafts ---------- */
const DUST = {};
function buildDust(group) {
  const N = 9000, rnd = mulberry32(2718), base = new Float32Array(N * 3), rr = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { base[i * 3] = rnd(); base[i * 3 + 1] = rnd(); base[i * 3 + 2] = rnd(); rr[i * 2] = 0.4 + rnd() * 1.4; rr[i * 2 + 1] = rnd() * TAU; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aBase', new THREE.BufferAttribute(base, 3)); g.setAttribute('aR', new THREE.BufferAttribute(rr, 2));
  DUST.u = { uTime: U.uTime, uCam: { value: new THREE.Vector3() }, uBox: { value: 1.5 }, uRad: { value: 0.003 }, uPx: { value: 800 }, uAmt: { value: 1 }, uSunCol: U.uSunCol, uShO: { value: new THREE.Vector3() }, uShD: { value: new THREE.Vector3(0, 0, -1) }, uShW: { value: 1.0 }, uInterior: U.uInterior, uDrift: { value: new THREE.Vector3(0.02, -0.01, 0.0) } };
  const m = new THREE.ShaderMaterial({
    uniforms: DUST.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uTime, uBox, uRad, uPx, uAmt; uniform vec3 uCam, uShO, uShD, uDrift; uniform float uShW, uInterior;
      attribute vec3 aBase; attribute vec2 aR; varying float vI;
      void main(){
        vec3 q = aBase*uBox + uDrift*uTime*(0.6 + 0.8*aR.x) + vec3(sin(uTime*0.7 + aR.y*3.0), cos(uTime*0.55 + aR.y*5.0), sin(uTime*0.4 + aR.y))*uBox*0.012;
        vec3 w = uCam + (fract((q - uCam)/uBox) - 0.5)*uBox;
        vec3 rel = w - uShO; float ax = dot(rel, uShD); vec3 rad = rel - uShD*ax; float rd = length(rad);
        float shaft = smoothstep(uShW, uShW*0.25, rd)*smoothstep(-0.5*uBox, 0.0, ax);
        float lit = mix(0.22, shaft, uInterior);
        float tw = 0.35 + 0.65*pow(0.5 + 0.5*sin(uTime*(1.5 + aR.x*2.0) + aR.y*7.0), 3.0);
        vI = lit*tw*uAmt*(0.4 + 0.6*aR.x);
        vec4 mv = viewMatrix*vec4(w, 1.0);
        gl_PointSize = clamp(uRad*aR.x*uPx/max(-mv.z, 1e-3), 1.5, 90.0);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform vec3 uSunCol; varying float vI;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d)*4.0; if (r > 1.0) discard; float a = (1.0 - r)*(1.0 - r);
        gl_FragColor = vec4(mix(vec3(1.0, 0.78, 0.45), uSunCol*1.6, 0.35)*a*vI*1.6, 1.0); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; group.add(pts); DUST.pts = pts;
}

/* ---------- rain streaks (instanced billboards stretched along the fall velocity) ---------- */
const RAIN = [];
function buildRain(group, o) {
  const N = o.count, rnd = mulberry32(o.seed), g = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  const base = new Float32Array(N * 4); for (let i = 0; i < N; i++) { base[i * 4] = rnd(); base[i * 4 + 1] = rnd(); base[i * 4 + 2] = rnd(); base[i * 4 + 3] = 0.6 + rnd() * 0.8; }
  g.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 4)); g.instanceCount = N;
  const u = { uTime: U.uTime, uCam: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...o.box) }, uVel: { value: new THREE.Vector3(...o.vel) }, uLen: { value: o.len }, uW: { value: o.width }, uAmt: { value: 0 }, uFlash: { value: 0 }, uFar: { value: o.far } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uTime, uLen, uW, uAmt, uFar, uFlash; uniform vec3 uCam, uBox, uVel; attribute vec4 aBase; varying float vA; varying vec2 vUv2;
      void main(){
        vec3 q = aBase.xyz*uBox + uVel*uTime*aBase.w;
        vec3 w = uCam + (fract((q - uCam)/uBox) - 0.5)*uBox;
        vec3 d = normalize(uVel); vec3 toC = w - cameraPosition; float dist = length(toC);
        vec3 right = normalize(cross(d, toC));
        float len = length(uVel)*uLen*aBase.w; float wd = max(uW, dist*0.00085);
        vec3 p = w + d*(position.y)*len + right*position.x*wd;
        vA = uAmt*(0.5 + 0.5*aBase.w)*smoothstep(uFar, uFar*0.35, dist)*(0.25 + uFlash*3.0)*smoothstep(0.0, 0.15, dist - 0.05);
        vUv2 = uv; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
      }`,
    fragmentShader: `varying float vA; varying vec2 vUv2; void main(){ float x = abs(vUv2.x - 0.5)*2.0; float y = vUv2.y; float a = (1.0 - x*x)*smoothstep(0.0, 0.25, y)*smoothstep(1.0, 0.5, y); gl_FragColor = vec4(vec3(0.62, 0.74, 1.0)*a*vA*0.35, 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; group.add(mesh); RAIN.push(mesh); return mesh;
}

/* ---------- procedural lightning: recursive midpoint displacement bolts ---------- */
const BOLTS = { list: [], mesh: null };
function genBolt(rnd, a, b, opt) {
  const segs = [];
  const rec = (p0, p1, disp, depth, u0, u1, w, inten) => {
    if (depth <= 0 || p0.distanceTo(p1) < 14) { segs.push({ a: p0, b: p1, w, u0, u1, I: inten }); return; }
    const mid = p0.clone().add(p1).multiplyScalar(0.5), d = p1.clone().sub(p0), len = d.length(); d.normalize();
    const ref = Math.abs(d.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0), t1 = d.clone().cross(ref).normalize(), t2 = d.clone().cross(t1);
    const ang = rnd() * TAU, m = (rnd() - 0.5) * 2 * disp * len; mid.addScaledVector(t1, Math.cos(ang) * m).addScaledVector(t2, Math.sin(ang) * m);
    const um = (u0 + u1) / 2; rec(p0, mid, disp * 0.62, depth - 1, u0, um, w, inten); rec(mid, p1, disp * 0.62, depth - 1, um, u1, w, inten);
    if (opt.branch && depth > 2 && depth < opt.depth - 0.5 && rnd() < opt.branch) {          // side branches grow later and thinner
      const bd = p1.clone().sub(p0).normalize(), rot = (0.45 + rnd() * 0.5) * (rnd() < 0.5 ? -1 : 1), q = new THREE.Quaternion().setFromAxisAngle(t1.clone().multiplyScalar(Math.cos(ang)).addScaledVector(t2, Math.sin(ang)), rot);
      bd.applyQuaternion(q); const bl = len * (1.4 + rnd() * 1.4); const end = mid.clone().addScaledVector(bd, bl); end.y -= bl * 0.25;
      rec(mid, end, disp * 0.9, depth - 2, um, Math.min(1.6, um + 0.55), w * 0.42, inten * 0.55);
    }
  };
  rec(a, b, opt.disp, opt.depth, 0, 1, opt.w, 1);
  return segs;
}
function buildLightning(group) {
  const rnd = mulberry32(60606); const P = [], Nn = [], Sd = [], En = [], Wd = [], Ut = [], It = [], Tt = [], Wp = [], Cm = [];
  const push = (segs, t0, warp, colMix) => { for (const s of segs) {
      for (const [side, end] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(s.a.x, s.a.y, s.a.z); Nn.push(s.b.x, s.b.y, s.b.z); Sd.push(side); En.push(end); Wd.push(s.w); Ut.push(end ? s.u1 : s.u0); It.push(s.I); Tt.push(t0); Wp.push(warp); Cm.push(colMix); }
  } };
  const sx = (t) => STORM_X0 - SEA_SPEED * t;
  const strikes = [
    { t: 15.55, kind: 'cloud', a: V3(sx(15.55) + 1300, 2600, -600), b: V3(sx(15.55) + 1100, 500, -400) },
    { t: 16.80, kind: 'ant' }, { t: 17.95, kind: 'cloud', a: V3(sx(17.95) + 1500, 3000, 900), b: V3(sx(17.95) + 1200, 600, 700) },
    { t: 19.10, kind: 'ant' }, { t: 20.25, kind: 'cloud', a: V3(sx(20.25) + 1200, 2400, -200), b: V3(sx(20.25) + 1000, 400, 300) },
  ];
  BOLTS.strikes = strikes;
  for (const s of strikes) {
    if (s.kind === 'ant') {
      const top = KEEP.antTip.clone().add(V3(260 + rnd() * 140, 1900 + rnd() * 200, -180 + rnd() * 400));
      push(genBolt(rnd, top, KEEP.antTip.clone(), { disp: 0.2, depth: 9, branch: 0.34, w: 4.2 }), s.t, 1, 0);
      push(genBolt(rnd, top.clone().add(V3(40, 0, 20)), KEEP.antTip.clone(), { disp: 0.16, depth: 8, branch: 0.16, w: 1.5 }), s.t + 0.0, 1, 0);
      s.pos = KEEP.antTip.clone().add(V3(0, 260, 0)); s.flashPos = V3(KEEP.antTip.x + 700, 700, KEEP.antTip.z);
    } else {
      push(genBolt(rnd, s.a, s.b, { disp: 0.24, depth: 9, branch: 0.4, w: 12 }), s.t, 0, 1);
      push(genBolt(rnd, s.a.clone().add(V3(200, 100, 100)), s.b.clone().add(V3(150, 0, -80)), { disp: 0.2, depth: 8, branch: 0.3, w: 7 }), s.t + 0.05, 0, 1);
      s.pos = s.b.clone(); s.flashPos = s.b.clone().add(V3(500, 600, 0));
    }
  }
  // arcs crawling over the hull, starting at the antenna base; they follow the hull surface in body space
  const arcSegs = [];
  const walk = (x, phi, dirx, dphi, len, w, I, u, depth) => {
    let p = hullPoint(x, phi, 1.6 + 0.6 * rnd()), s = 0; const pts = [p.clone()];
    for (let k = 0; k < 28 && s < len; k++) {
      x += dirx * (7 + rnd() * 9); phi += dphi * (4 + rnd() * 6) / Math.max(hullRZ(x), 20) + (rnd() - 0.5) * 0.05; dirx += (rnd() - 0.5) * 0.4; if (x < -790 || x > 990) break;
      const q = hullPoint(x, phi, 1.5 + 1.2 * rnd()); s += q.distanceTo(p); arcSegs.push({ a: p.clone(), b: q.clone(), w, S: s + u, I }); p = q;
      if (depth > 0 && rnd() < 0.2) walk(x, phi, dirx * (rnd() < 0.5 ? 1 : -0.3), (rnd() - 0.5) * 3, len * 0.45, w * 0.7, I * 0.75, s + u, depth - 1);
    }
  };
  for (let k = 0; k < 40; k++) { const ph = (rnd() - 0.5) * 3.6; walk(640 + (rnd() - 0.5) * 30, ph, -1 + (rnd() - 0.5) * 0.4, (rnd() - 0.5) * 3.0, 900 + rnd() * 700, 0.85, 1, 0, 2); }
  for (let k = 0; k < 12; k++) { const ph = (rnd() - 0.5) * 3.0; walk(640 + 15, ph, 1, (rnd() - 0.5) * 3.0, 300 + rnd() * 160, 0.8, 0.9, 0, 1); }
  // geometry
  const mk = (segs, isArc) => {
    const n = segs.length * 4; const pos = new Float32Array(n * 3), b = new Float32Array(n * 3), sd = new Float32Array(n), en = new Float32Array(n), meta = new Float32Array(n * 4), idx = [];
    segs.forEach((s, i) => { [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([side, end], k) => { const v = i * 4 + k; pos.set([s.a.x, s.a.y, s.a.z], v * 3); b.set([s.b.x, s.b.y, s.b.z], v * 3); sd[v] = side; en[v] = end; meta.set([s.w, isArc ? s.S : (end ? s.u1 : s.u0), s.I, isArc ? 1 : s.t0], v * 4); }); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.BufferAttribute(b, 3)); g.setAttribute('aSide', new THREE.BufferAttribute(sd, 1)); g.setAttribute('aEnd', new THREE.BufferAttribute(en, 1)); g.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4)); g.setIndex(idx); return g;
  };
  // bolts: need warp + t0 per vertex
  const segs = []; // flatten from push() arrays
  const boltSegs = []; for (let i = 0; i < P.length / 12; i++) { /* 4 verts per segment in P order */ }
  // rebuild from the raw arrays (keep generation simple: one record per quad)
  const boltGeo = (() => {
    const n = P.length / 3; const pos = new Float32Array(P), b = new Float32Array(Nn), sd = new Float32Array(Sd), en = new Float32Array(En), meta = new Float32Array(n * 4), warp = new Float32Array(Wp), cm = new Float32Array(Cm), idx = [];
    for (let v = 0; v < n; v++) meta.set([Wd[v], Ut[v], It[v], Tt[v]], v * 4);
    for (let i = 0; i < n / 4; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.BufferAttribute(b, 3)); g.setAttribute('aSide', new THREE.BufferAttribute(sd, 1)); g.setAttribute('aEnd', new THREE.BufferAttribute(en, 1)); g.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4)); g.setAttribute('aWarp', new THREE.BufferAttribute(warp, 1)); g.setAttribute('aCol', new THREE.BufferAttribute(cm, 1)); g.setIndex(idx); return g;
  })();
  const arcGeo = mk(arcSegs, true);
  const vs = (arc) => `
    ${GL_SWIM}
    uniform float uTime, uStrikeT; attribute vec3 aB; attribute float aSide, aEnd; attribute vec4 aMeta;
    ${arc ? '' : 'attribute float aWarp; attribute float aCol;'}
    varying float vSide; varying float vI; varying float vCol;
    float pulse(float a, float t0, float dec){ float x = a - t0; return x < 0.0 ? 0.0 : exp(-x/dec)*smoothstep(0.0, 0.006, x); }
    vec3 warpP(vec3 p){ float th = atan(swSlope(p.x, uTime)); return vec3(p.x - p.y*sin(th), swY(p.x, uTime) + p.y*cos(th), p.z); }
    void main(){
      float age = ${arc ? 'uTime - uStrikeT' : 'uTime - aMeta.w'};
      vec3 pa = position, pb = aB;
      ${arc ? '' : 'if (aWarp > 0.5) { pa = warpP(pa); pb = warpP(pb); }'}
      ${arc ? 'pa = warpP(pa); pb = warpP(pb);' : ''}
      vec3 p = mix(pa, pb, aEnd); vec3 d = pb - pa; vec3 toC = p - cameraPosition; float dist = length(toC);
      vec3 right = normalize(cross(normalize(d + 1e-4), toC));
      float vis = 0.0, I = 0.0;
      ${arc ? `
        float reach = age*320.0; float grow = smoothstep(reach - 40.0, reach, aMeta.y);
        vis = step(0.0, age)*(1.0 - grow)*exp(-max(age, 0.0)*0.7)*step(0.0, uStrikeT);
        I = aMeta.z*vis*(0.55 + 0.45*sin(uTime*71.0 + aMeta.y*0.37))*0.16;
      ` : `
        float lead = smoothstep(0.0, 0.07, age)*step(age, 0.075)*step(aMeta.y, age/0.07*1.15)*0.18;
        float ret = pulse(age, 0.07, 0.055) + 0.55*pulse(age, 0.15, 0.04) + 0.85*pulse(age, 0.235, 0.06) + 0.35*pulse(age, 0.36, 0.05);
        I = aMeta.z*(lead + ret*step(aMeta.y, 1.0 + age*4.0))*step(0.0, age)*step(age, 0.8);
      `}
      float wd = max(aMeta.x, dist*0.0018)*(${arc ? '1.0' : '1.0'});
      vec3 pos = p + right*aSide*wd*${arc ? '1.0' : '1.0'};
      vSide = aSide; vI = I; vCol = ${arc ? '0.0' : 'aCol'};
      gl_Position = (I > 1e-4) ? projectionMatrix*viewMatrix*vec4(pos, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
    }`;
  const fs = `varying float vSide; varying float vI; varying float vCol; void main(){ float c = exp(-vSide*vSide*2.8); vec3 col = mix(vec3(0.55, 0.78, 1.0), vec3(1.0, 0.95, 0.92), c*c); col = mix(col, vec3(0.75, 0.82, 1.0), vCol*0.5); gl_FragColor = vec4(col*c*vI*14.0, 1.0); }`;
  const mB = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uStrikeT: { value: -100 } }, vertexShader: vs(false), fragmentShader: fs, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const mA = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uStrikeT: mB.uniforms.uStrikeT }, vertexShader: vs(true), fragmentShader: fs, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  BOLTS.mesh = new THREE.Mesh(boltGeo, mB); BOLTS.arcs = new THREE.Mesh(arcGeo, mA); BOLTS.mat = mB; BOLTS.matArc = mA;
  for (const m of [BOLTS.mesh, BOLTS.arcs]) { m.frustumCulled = false; m.renderOrder = 8; group.add(m); }
}
function boltEnvelope(age) {
  const pulse = (a, t0, dec) => { const x = a - t0; return x < 0 ? 0 : Math.exp(-x / dec) * sstep(0, 0.006, x); };
  if (age < 0 || age > 1.2) return 0;
  return clamp(pulse(age, 0.07, 0.07) + 0.6 * pulse(age, 0.15, 0.05) + 0.9 * pulse(age, 0.235, 0.09) + 0.4 * pulse(age, 0.36, 0.08), 0, 1.6);
}

/* ---------- ~5000 lantern drones rising out of the opened hull ---------- */
const LANT = {};
function buildLanterns(group) {
  const N = 5000, rnd = mulberry32(51515), g = new THREE.InstancedBufferGeometry(); const oct = new THREE.OctahedronGeometry(1, 0);
  const pos = oct.attributes.position.array.slice(); for (let i = 0; i < pos.length; i += 3) pos[i + 1] *= 1.45;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', oct.attributes.normal);
  const st = new Float32Array(N * 3), rr = new Float32Array(N * 4);
  const tw = KEEP.cityTowers; const hw = (x) => cityWidth(x);
  for (let i = 0; i < N; i++) {
    const x = lerp(CITY.x0 + 20, CITY.x1 - 20, rnd()), z = (rnd() - 0.5) * 2 * Math.max(hw(x) - 8, 4), y = CITY.floorY + 8 + rnd() * 58;
    st[i * 3] = x; st[i * 3 + 1] = y; st[i * 3 + 2] = z;
    const open = 21.1 + ((OPEN_X1 - x) / (OPEN_X1 - OPEN_X0) * 0.50 + 0.30) * 4.0;                  // earliest time hull plates over x are open
    rr[i * 4] = open + 0.2 + Math.pow(rnd(), 1.3) * 3.4; rr[i * 4 + 1] = 30 + rnd() * 34; rr[i * 4 + 2] = rnd() * TAU; rr[i * 4 + 3] = 2.4 + rnd() * 2.6;
  }
  g.setAttribute('aStart', new THREE.InstancedBufferAttribute(st, 3)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(rr, 4)); g.instanceCount = N;
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uSea: { value: SEA_SPEED } },
    vertexShader: `
      ${GL_SWIM}
      uniform float uTime, uSea; attribute vec3 aStart; attribute vec4 aR; varying vec3 vCol;
      void main(){
        float age = uTime - aR.x;
        if (age < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec3(0.0); return; }
        vec3 b = aStart; float th = atan(swSlope(b.x, aR.x));
        vec3 w0 = vec3(b.x - b.y*sin(th), swY(b.x, aR.x) + b.y*cos(th), b.z);
        float tau = 1.6;
        float yr = aR.y*(age - tau*(1.0 - exp(-age/tau)));
        float xr = -uSea*0.55*(age - 5.0*(1.0 - exp(-age/5.0)));
        float zr = sign(b.z + 0.001)*abs(b.z)*0.10*age*0.2;
        vec3 p = w0 + vec3(xr + 7.0*sin(age*0.6 + aR.z*2.0), yr, zr + 8.0*sin(age*0.7 + aR.z*3.0));
        float s = aR.w*smoothstep(0.0, 0.5, age);
        float dist = length(p - cameraPosition); s = max(s, dist*0.0026);
        vec3 wp = p + position*s;
        float hue = fract(aR.z*7.31);
        vec3 c0 = vec3(1.0, 0.55, 0.16), c1 = vec3(1.0, 0.34, 0.26), c2 = vec3(1.0, 0.78, 0.38);
        vCol = (hue < 0.5 ? mix(c0, c2, hue*2.0) : mix(c2, c1, (hue - 0.5)*2.0))*(10.0 + 5.0*sin(uTime*2.6 + aR.z*40.0))*(1.0 + 2.0*exp(-age*1.6));
        gl_Position = projectionMatrix*viewMatrix*vec4(wp, 1.0);
      }`,
    fragmentShader: `varying vec3 vCol; void main(){ gl_FragColor = vec4(vCol, 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; group.add(mesh); LANT.mesh = mesh; LANT.count = N;
}

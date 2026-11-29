
// ------------------------------------------------------------------------------------------
// Life: brass bird flock (boids, precomputed deterministically), dust motes, lantern drones,
// rain, procedural lightning + hull arcs.   FX sprites render after DOF with their own CoC.
// ------------------------------------------------------------------------------------------
const N_BIRDS = 2000, BIRD_FPS = 60, BIRD_FRAMES = Math.round(FILM_LEN * BIRD_FPS) + 2;
function flockGoal(t) {
  // the flock idles far off, then sweeps past the lens during the reveal, then orbits the whale
  const orbit = (tt, R, y, w, ph) => V3(Math.cos(w * tt + ph) * R + 100, y + 60 * Math.sin(tt * 0.4), Math.sin(w * tt + ph) * R * 0.75);
  // the pull-back camera travels ~700 m/s, far faster than any bird, so the murmuration waits on
  // the camera path: it wheels around a point just beside the lens line, the camera bursts through
  // it at T_FLOCK and the flock recedes between lens and whale, then drifts back toward the whale
  const T_FLOCK = 12.75;
  const cp = cameraPose(T_FLOCK);
  const fwd = cp.look.clone().sub(cp.pos).normalize();
  const right = fwd.clone().cross(V3(0, 1, 0)).normalize();
  const up = right.clone().cross(fwd).normalize();
  const tt = t - T_FLOCK, amp = 70 * smooth(0, 3.0, Math.abs(tt));
  const near = cp.pos.clone().addScaledVector(right, 34).addScaledVector(up, -12).addScaledVector(fwd, 18 * tt)
    .add(V3(Math.cos(t * 0.9) * amp, Math.sin(t * 1.3) * amp * 0.3, Math.sin(t * 0.9) * amp));
  const far = orbit(t, 1150, 380, 0.22, 0.5);
  return far.lerp(near, 1 - smooth(15.0, 21.0, t));
}
let CAM_LINE = null;
function simulateFlock() {
  const rng = new RNG(2024);
  { const a = cameraPose(12.55).pos, b = cameraPose(12.95).pos; CAM_LINE = { p: a.clone().add(b).multiplyScalar(0.5), v: b.clone().sub(a).normalize() }; }
  const P = new Float32Array(N_BIRDS * 3), Vv = new Float32Array(N_BIRDS * 3), off = new Float32Array(N_BIRDS * 3);
  const g0 = flockGoal(0);
  for (let i = 0; i < N_BIRDS; i++) {
    const r = 140 * Math.cbrt(rng.next()), a = rng.range(0, 6.283), b = Math.acos(rng.range(-1, 1));
    P[i * 3] = g0.x + r * Math.sin(b) * Math.cos(a); P[i * 3 + 1] = g0.y + r * Math.cos(b) * 0.5; P[i * 3 + 2] = g0.z + r * Math.sin(b) * Math.sin(a);
    Vv[i * 3] = rng.range(-1, 1) * 10; Vv[i * 3 + 1] = 0; Vv[i * 3 + 2] = 30;
    off[i * 3] = rng.gauss() * 40; off[i * 3 + 1] = rng.gauss() * 18; off[i * 3 + 2] = rng.gauss() * 40;
  }
  const out = new Float32Array(BIRD_FRAMES * N_BIRDS * 3);
  const CELL = 24, R_N = 20, R_S = 6.5;
  const grid = new Map();
  const key = (x, y, z) => ((Math.floor(x / CELL) * 73856093) ^ (Math.floor(y / CELL) * 19349663) ^ (Math.floor(z / CELL) * 83492791));
  const dt = 1 / BIRD_FPS;
  const SUB = 2;
  for (let f = 0; f < BIRD_FRAMES; f++) {
    out.set(P, f * N_BIRDS * 3);
    for (let sub = 0; sub < SUB; sub++) {
      const t = (f + sub / SUB) * dt;
      const goal = flockGoal(t);
      grid.clear();
      for (let i = 0; i < N_BIRDS; i++) { const k = key(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(i); }
      const h = dt / SUB;
      for (let i = 0; i < N_BIRDS; i++) {
        const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2];
        let sx = 0, sy = 0, sz = 0, ax = 0, ay = 0, az = 0, cx = 0, cy = 0, cz = 0, n = 0;
        const gx = Math.floor(px / CELL), gy = Math.floor(py / CELL), gz = Math.floor(pz / CELL);
        for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (let oz = -1; oz <= 1; oz++) {
          const c = grid.get((((gx + ox) * 73856093) ^ ((gy + oy) * 19349663) ^ ((gz + oz) * 83492791)));
          if (!c) continue;
          for (let q = 0; q < c.length && n < 14; q++) {
            const j = c[q]; if (j === i) continue;
            const dx = P[j * 3] - px, dy = P[j * 3 + 1] - py, dz = P[j * 3 + 2] - pz;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > R_N * R_N) continue;
            n++;
            ax += Vv[j * 3]; ay += Vv[j * 3 + 1]; az += Vv[j * 3 + 2];
            cx += dx; cy += dy; cz += dz;
            if (d2 < R_S * R_S) { const k = 1 / (d2 + 0.5); sx -= dx * k; sy -= dy * k; sz -= dz * k; }
          }
        }
        let fx = 0, fy = 0, fz = 0;
        const vx = Vv[i * 3], vy = Vv[i * 3 + 1], vz = Vv[i * 3 + 2];
        if (n > 0) {
          fx += (ax / n - vx) * 1.2 + cx / n * 0.55 + sx * 26; fy += (ay / n - vy) * 1.2 + cy / n * 0.55 + sy * 26; fz += (az / n - vz) * 1.2 + cz / n * 0.55 + sz * 26;
        }
        // goal
        let tx = goal.x + off[i * 3] - px, ty = goal.y + off[i * 3 + 1] - py, tz = goal.z + off[i * 3 + 2] - pz;
        const tl = Math.hypot(tx, ty, tz) + 1e-6;
        const desired = Math.min(52, 18 + tl * 0.2);
        fx += (tx / tl * desired - vx) * 1.1; fy += (ty / tl * desired - vy) * 1.1; fz += (tz / tl * desired - vz) * 1.1;
        // avoid the whale (ellipsoid around the swimming body)
        const sp = spineAt(clamp(px, -HEAD_X, HEAD_X), t);
        const u = clamp((HEAD_X - px) / BODY_L, 0, 1);
        const rr = bodyR(u) + 70;
        const ex = 0, ey = py - sp.dy, ez = pz - sp.dz;
        const inside = (px < HEAD_X + 80 && px > -HEAD_X - 60) ? (ey * ey + ez * ez) / (rr * rr) : 9;
        if (inside < 1) { const k = (1 - inside) * 140 / Math.sqrt(ey * ey + ez * ez + 1); fy += ey * k; fz += ez * k; }
        // keep a clear tube around the camera's flight line so no bird ever clips the lens
        {
          const rx = px - CAM_LINE.p.x, ry = py - CAM_LINE.p.y, rz = pz - CAM_LINE.p.z;
          const al = rx * CAM_LINE.v.x + ry * CAM_LINE.v.y + rz * CAM_LINE.v.z;
          const qx = rx - al * CAM_LINE.v.x, qy = ry - al * CAM_LINE.v.y, qz = rz - al * CAM_LINE.v.z;
          const dq = Math.hypot(qx, qy, qz) + 1e-3;
          if (dq < 14 && Math.abs(al) < 600) { const k = (14 - dq) * 30 / dq; fx += qx * k; fy += qy * k; fz += qz * k; }
        }
        // gentle wander
        fx += Math.sin(t * 0.9 + i * 0.37) * 3; fy += Math.sin(t * 1.3 + i * 1.7) * 2.5; fz += Math.cos(t * 0.7 + i * 0.91) * 3;
        const fl = Math.hypot(fx, fy, fz), fmax = 70;
        if (fl > fmax) { fx *= fmax / fl; fy *= fmax / fl; fz *= fmax / fl; }
        let nvx = vx + fx * h, nvy = vy + fy * h, nvz = vz + fz * h;
        const s = Math.hypot(nvx, nvy, nvz), smin = 22, smax = 55;
        const sc = s < smin ? smin / s : (s > smax ? smax / s : 1);
        nvx *= sc; nvy *= sc; nvz *= sc;
        Vv[i * 3] = nvx; Vv[i * 3 + 1] = nvy; Vv[i * 3 + 2] = nvz;
      }
      for (let i = 0; i < N_BIRDS * 3; i++) P[i] += Vv[i] * h;
    }
  }
  return out;
}
function birdGeometry() {
  // brass sparrow: faceted body, two segmented wings (aWing: side * span), tail fan
  // brass swift: smooth spindle body + head, covert panel, fanned primary and secondary feathers
  // (each feather a tapered, cambered blade), forked tail.  aWing = signed spanwise station 0..1.
  const pos = [], wing = [];
  const SPAN = 2.6, Wd = 0.27;
  const wOf = (p) => Math.sign(p[0]) * clamp((Math.abs(p[0]) - Wd * 0.6) / SPAN, 0, 1);
  const quad2 = (A, B, C, D, wing_ = true) => {   // double-sided quad A-B-C-D
    for (const [a, b, c] of [[A, B, C], [A, C, D], [A, C, B], [A, D, C]]) { pos.push(...a, ...b, ...c); for (const p of [a, b, c]) wing.push(wing_ ? wOf(p) : 0); }
  };
  // body: lathe spindle along z (nose +z), slightly flattened
  {
    const prof = [];
    for (let i = 0; i <= 14; i++) { const s = i / 14; const z = lerp(-0.95, 1.0, s); const r = 0.30 * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.75)), 0.7) + 0.004; prof.push(new THREE.Vector2(r, z)); }
    const body = new THREE.LatheGeometry(prof, 12).toNonIndexed();
    body.rotateX(Math.PI / 2); body.scale(1, 0.82, 1);
    const bp = body.attributes.position.array;
    for (let i = 0; i < bp.length; i += 3) { pos.push(bp[i], bp[i + 1], bp[i + 2]); wing.push(0); }
  }
  for (const s of [-1, 1]) {
    const camber = (x) => 0.06 * Math.sin(Math.PI * clamp(Math.abs(x) / SPAN, 0, 1));
    // inner covert panel (shoulder -> wrist), 4 spanwise strips
    const xs = [Wd * 0.6, 0.55, 0.9, 1.2, 1.45];
    for (let k = 0; k < 4; k++) {
      const x0 = xs[k], x1 = xs[k + 1];
      const le0 = 0.38 - 0.05 * k, le1 = 0.38 - 0.05 * (k + 1), te0 = -0.30 + 0.04 * k, te1 = -0.30 + 0.04 * (k + 1);
      quad2([s * x0, 0.02 + camber(x0), le0], [s * x1, 0.02 + camber(x1), le1], [s * x1, camber(x1) * 0.5, te1], [s * x0, camber(x0) * 0.5, te0]);
    }
    // secondaries along the trailing edge of the inner wing
    for (let k = 0; k < 6; k++) {
      const x = lerp(0.45, 1.4, k / 5), w = 0.10, L = 0.42 - 0.03 * k;
      const r0 = [s * (x - w), 0.005, -0.18], r1 = [s * (x + w), 0.005, -0.18];
      const t0 = [s * (x - w * 0.6 + 0.04), -0.01, -0.18 - L], t1 = [s * (x + w * 0.4 + 0.04), -0.01, -0.18 - L * 0.92];
      quad2(r0, r1, t1, t0);
    }
    // primaries fanned from the wrist, sweeping back progressively
    for (let k = 0; k < 7; k++) {
      const ang = (8 - k * 9.5) * DEG;           // 8 deg forward .. -49 deg back
      const len = 1.30 - 0.07 * Math.abs(k - 1.5), wr = 0.13, wt = 0.035;
      const dir = [Math.cos(ang), 0, Math.sin(ang)], nrm = [-Math.sin(ang), 0, Math.cos(ang)];
      const root = [1.35, 0.03 - 0.008 * k, 0.22 - 0.07 * k];
      const P = (f, side) => { const w = lerp(wr, wt, f) * side; return [s * (root[0] + dir[0] * len * f + nrm[0] * w), root[1] + camber(root[0] + len * f) * 0.6 - 0.05 * f * f, root[2] + dir[2] * len * f + nrm[2] * w]; };
      for (let q = 0; q < 3; q++) { const f0 = q / 3, f1 = (q + 1) / 3; quad2(P(f0, 1), P(f1, 1), P(f1, -1), P(f0, -1)); }
    }
  }
  // forked tail: 5 blades
  for (let k = 0; k < 5; k++) {
    const ang = (k - 2) * 11 * DEG, len = 0.95 + 0.25 * Math.abs(k - 2);
    const dz = -Math.cos(ang), dx = Math.sin(ang);
    const r0 = [-0.07, 0.03, -0.75], r1 = [0.07, 0.03, -0.75];
    quad2(r0, r1, [dx * len + 0.04, 0.02, -0.75 + dz * len], [dx * len - 0.04, 0.02, -0.75 + dz * len], false);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  g.computeVertexNormals();
  g.scale(1.6, 1.6, 1.6);
  return g;
}
function buildBirds() {
  const geo = birdGeometry();
  const o = Object.assign({}, STRUCT_INST, {
    key: 'bird', deform: false,
    vtxHead: 'attribute vec4 aInst; attribute float aWing;',
    local: `
      float ph = uTime * (9.0 + aInst.y*0.04) + aInst.y;
      float flap = sin(ph) * 0.85 + 0.15;
      float sw = aWing;
      float ang = flap * sw * 0.9;
      float c = cos(ang), s = sin(ang);
      vec3 q = lp; float ax = abs(q.x);
      if (abs(sw) > 0.0) { lp.y = q.y + sin(ang)*ax*0.9; lp.x = sign(q.x) * (ax*cos(ang*0.6)); }
      ln = normalize(vec3(ln.x*c - ln.y*s*sign(sw+1e-5), ln.y*c + ln.x*s*sign(sw+1e-5), ln.z));
    `,
  });
  const mesh = deformedMesh(geo, o, N_BIRDS);
  mesh.castShadow = true;
  const ai = new Float32Array(N_BIRDS * 4);
  const rng = new RNG(5);
  for (let i = 0; i < N_BIRDS; i++) ai.set([0, rng.range(0, 100), rng.next() < 0.8 ? 0 : 1, 0.45], i * 4);
  mesh.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(ai, 4));
  return mesh;
}
let FLOCK = null;
const _bm = new THREE.Matrix4(), _bx = V3(), _by = V3(), _bz = V3();
function updateBirds(mesh, t) {
  const f = clamp(t * BIRD_FPS, 0, BIRD_FRAMES - 3);
  const i0 = Math.floor(f), fr = f - i0;
  const A = i0 * N_BIRDS * 3, B = (i0 + 1) * N_BIRDS * 3, C = (i0 + 2) * N_BIRDS * 3;
  for (let i = 0; i < N_BIRDS; i++) {
    const k = i * 3;
    const x = lerp(FLOCK[A + k], FLOCK[B + k], fr), y = lerp(FLOCK[A + k + 1], FLOCK[B + k + 1], fr), z = lerp(FLOCK[A + k + 2], FLOCK[B + k + 2], fr);
    _bz.set(FLOCK[C + k] - FLOCK[A + k], FLOCK[C + k + 1] - FLOCK[A + k + 1], FLOCK[C + k + 2] - FLOCK[A + k + 2]).normalize();
    _bx.set(0, 1, 0).cross(_bz).normalize();
    // bank into turns (from lateral acceleration proxy)
    const bank = Math.sin(t * 1.7 + i) * 0.25;
    _by.copy(_bz).cross(_bx).normalize();
    _bx.applyAxisAngle(_bz, bank); _by.applyAxisAngle(_bz, bank);
    _bm.makeBasis(_bx, _by, _bz).setPosition(x, y, z);
    mesh.setMatrixAt(i, _bm);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

// ---- FX sprites (after DOF; manual depth test; physical CoC sizing) -------------------------
const FX_COMMON = /* glsl */`
uniform sampler2D tDepth; uniform vec2 uRes; uniform float uLogFar; uniform vec4 uDof;
float sceneW(vec2 uv){ float d = texture2D(tDepth, uv).x; return exp2(d*uLogFar) - 1.0; }
float cocPx(float z){ return min(uDof.z, uDof.y * abs(z - uDof.x) / max(z, 1e-4)); }
`;
const FX_UNI = { tDepth: { value: null }, uRes: { value: new THREE.Vector2(IW, IH) }, uLogFar: { value: Math.log2(200001) }, uDof: { value: new THREE.Vector4(10, 1, 30, 0) }, uTime: SU.uTime };
function spriteMaterial(o) {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({}, FX_UNI, SU, o.uniforms || {}),
    vertexShader: `${GLSL_DEFORM} ${FX_COMMON} ${GLSL_NOISE_V}
      attribute vec4 aP; attribute vec4 aQ;
      varying vec2 vQ; varying vec3 vCol; varying float vI; varying float vZ; varying vec2 vSUv; varying float vSize;
      ${o.vhead || ''}
      void main(){
        vec3 wpos; float size; vec3 col; float inten;
        ${o.vmain}
        vec4 vp = viewMatrix * vec4(wpos, 1.0);
        float z = -vp.z;
        if (z < 0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec4 cp = projectionMatrix * vp;
        float px = size * projectionMatrix[1][1] * 0.5 * uRes.y / z;     // physical size in px (radius)
        float coc = cocPx(z) * 0.5;
        float r = max(max(px, coc), 0.9);
        inten *= clamp(px*px + 0.006, 0.0, 1.0) / max(r*r, 0.81);        // radiance x covered area, spread into the bokeh disc
        inten = clamp(inten, 0.0, 12.0);
        vec2 off = position.xy * r * 2.0 / uRes * cp.w;
        cp.xy += off;
        gl_Position = cp;
        vQ = position.xy; vCol = col; vI = inten; vZ = z; vSUv = (cp.xy/cp.w)*0.5 + 0.5; vSize = r;
      }`,
    fragmentShader: `${FX_COMMON}
      varying vec2 vQ; varying vec3 vCol; varying float vI; varying float vZ; varying vec2 vSUv; varying float vSize;
      void main(){
        float d = length(vQ);
        if (d > 1.0) discard;
        float sw = sceneW(gl_FragCoord.xy / uRes);
        float occ = smoothstep(-0.02, 0.02, (sw - vZ) / vZ);
        float disc = vSize > 2.5 ? smoothstep(1.0, 0.86, d) * (0.82 + 0.18*smoothstep(0.55, 0.95, d)) : exp(-d*d*4.0);
        gl_FragColor = vec4(vCol * vI * disc * occ, 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true,
  });
}
const GLSL_NOISE_V = GLSL_NOISE;
function spriteGeometry(n, fillFn) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const aP = new Float32Array(n * 4), aQ = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) fillFn(i, aP, aQ);
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4));
  g.setAttribute('aQ', new THREE.InstancedBufferAttribute(aQ, 4));
  g.instanceCount = n;
  return g;
}
// dust motes in the gallery (rest space, deformed with the body)
function buildMotes() {
  const rng = new RNG(808);
  const N = 3200;
  const g = spriteGeometry(N, (i, aP, aQ) => {
    // distribute around the hero region and along the corridor
    let x, y, z;
    if (i < 2200) { x = rng.range(-1.8, 1.2); y = rng.range(-0.6, 2.2); z = rng.range(-51.0, -49.2); }
    else { const r = 2.4 * Math.sqrt(rng.next()), a = rng.range(0, 6.28); x = r * Math.cos(a); y = r * Math.sin(a); z = rng.range(-49, -2); }
    const p = G2R(x, y, z);
    aP.set([p.x, p.y, p.z, rng.range(0.00025, 0.0007)], i * 4);
    aQ.set([rng.range(0, 100), rng.range(0.4, 2.2), rng.range(0, 1), rng.range(0.6, 1.4)], i * 4);
  });
  const mat = spriteMaterial({
    uniforms: { uSpotPos: { value: V3() }, uSpotDir: { value: V3() }, uMoteI: { value: 1 } },
    vhead: 'uniform vec3 uSpotPos; uniform vec3 uSpotDir; uniform float uMoteI;',
    vmain: `
      vec3 rp = aP.xyz;
      float ph = aQ.x;
      rp += vec3(sin(uTime*0.21*aQ.w + ph), sin(uTime*0.17*aQ.w + ph*1.3) - uTime*0.004, cos(uTime*0.19*aQ.w + ph*0.7)) * 0.05 * aQ.y;
      mat3 R; wpos = whaleDeform(rp, R);
      vec3 toP = wpos - uSpotPos; float dl = length(toP);
      float cone = smoothstep(0.93, 0.985, dot(toP/dl, uSpotDir));
      float glint = pow(max(0.0, sin(uTime*aQ.y*2.3 + ph*5.0)), 18.0) * 3.0 + 0.25;
      size = aP.w;
      col = mix(vec3(1.0, 0.78, 0.5), vec3(1.0, 0.9, 0.75), aQ.z);
      inten = uMoteI * (cone * 40.0 + 0.6) * glint;
    `
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
  return m;
}
// lantern drones
const N_DRONES = 5000;
function buildDrones() {
  const rng = new RNG(9001);
  const g = spriteGeometry(N_DRONES, (i, aP, aQ) => {
    const c = CITY_POINTS[i % CITY_POINTS.length];
    const jx = rng.range(-8, 8), jz = rng.range(-8, 8);
    // launch time: staggered with the opening wave (front to back)
    const u = (HEAD_X - c.x) / BODY_L;
    const wave = (u - U_OPEN0) / (U_OPEN1 - U_OPEN0);
    const tl = 22.0 + wave * 2.4 + rng.range(0, 2.2);
    aP.set([c.x + jx, c.y + rng.range(0, 12), c.z + jz, tl], i * 4);
    aQ.set([rng.range(0, 100), rng.range(7, 17), rng.range(0, 1), rng.range(0.5, 1.6)], i * 4);
  });
  const mat = spriteMaterial({
    vmain: `
      float dt = uTime - aP.w;
      float alive = step(0.0, dt);
      dt = max(dt, 0.0);
      float ph = aQ.x;
      float up = aQ.y*1.6*dt + 5.5*dt*dt;
      float rad = 4.0 + 16.0*dt;
      vec3 rp = aP.xyz + vec3(cos(ph + dt*0.6*aQ.w)*rad - 6.0*dt*dt, up, sin(ph + dt*0.6*aQ.w)*rad*0.8);
      rp.x += 18.0*sin(dt*0.3 + ph);
      rp.z += sign(rp.z) * 4.0*dt*dt;
      mat3 R; wpos = whaleDeform(rp, R);
      size = 1.6;
      float fl = 0.82 + 0.18*sin(uTime*11.0 + ph*7.0) * sin(uTime*7.3 + ph);
      col = mix(vec3(1.0, 0.50, 0.14), vec3(1.0, 0.72, 0.36), aQ.z);
      inten = alive * smoothstep(0.0, 0.6, dt) * 26.0 * fl;
    `
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
  return m;
}
// rain streaks around the camera
function buildRain() {
  const rng = new RNG(77);
  const N = 9000;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const near = i < 600; a.set([rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1), near ? 1 : 0], i * 4); }
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = N;
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, FX_UNI, { uRain: { value: 0 }, uCam: { value: V3() }, uCamVel: { value: V3() }, uRainCol: { value: V3(1, 1, 1) } }),
    vertexShader: `${FX_COMMON}
      attribute vec4 aP; uniform float uTime; uniform float uRain; uniform vec3 uCam; uniform vec3 uCamVel; varying float vA; varying vec2 vQ; varying float vZ;
      void main(){
        float box = aP.w > 0.5 ? 6.0 : 60.0;
        vec3 vel = vec3(9.0, -26.0, -4.0);
        vec3 p = aP.xyz * box + vel * uTime;
        p = mod(p - uCam + box, 2.0*box) - box + uCam;
        vec3 rel = vel * 1.6 - uCamVel * 0.035;
        vec3 p2 = p + rel * (1.0/60.0) * 2.2;
        vec4 c1 = projectionMatrix * viewMatrix * vec4(p, 1.0), c2 = projectionMatrix * viewMatrix * vec4(p2, 1.0);
        if (c1.w < 0.05 || c2.w < 0.05) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
        vec2 s1 = c1.xy/c1.w, s2 = c2.xy/c2.w;
        vec2 dir = s2 - s1; vec2 nrm = normalize(vec2(-dir.y, dir.x) + 1e-6);
        float z = c1.w;
        float w = max(1.2, cocPx(z)*0.5 + 0.022*uRes.y/z);
        vec2 sp = mix(s1, s2, position.y) + nrm * position.x * w / uRes * 2.0;
        gl_Position = vec4(sp * c1.w, 0.0, c1.w);
        vA = uRain * 2.2 / (1.0 + w*0.25); vQ = position.xy; vZ = z;
      }`,
    fragmentShader: `${FX_COMMON} uniform vec3 uRainCol; varying float vA; varying vec2 vQ; varying float vZ;
      void main(){
        float sw = sceneW(gl_FragCoord.xy / uRes);
        if (sw < vZ) discard;
        float a = (1.0 - abs(vQ.x)) * smoothstep(0.0, 0.2, vQ.y) * smoothstep(1.0, 0.6, vQ.y);
        gl_FragColor = vec4(uRainCol * a * vA, 1.0);
      }`,
    // streak quads are built in screen space; falling streaks wind clockwise, so draw both faces
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
  return m;
}
// lightning: recursive midpoint displacement + branches, drawn as camera-facing ribbons
const MAX_BOLT_SEG = 9000;
function buildBoltMesh() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const a0 = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BOLT_SEG * 4), 4), a1 = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BOLT_SEG * 4), 4);
  a0.setUsage(THREE.DynamicDrawUsage); a1.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aA', a0); g.setAttribute('aB', a1);
  g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, FX_UNI),
    vertexShader: `${FX_COMMON}
      attribute vec4 aA; attribute vec4 aB; varying float vI; varying float vX; varying float vZ; varying float vGlow;
      void main(){
        vec4 c1 = projectionMatrix * viewMatrix * vec4(aA.xyz, 1.0), c2 = projectionMatrix * viewMatrix * vec4(aB.xyz, 1.0);
        if (c1.w < 0.5 || c2.w < 0.5) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
        vec2 s1 = c1.xy/c1.w, s2 = c2.xy/c2.w;
        vec2 dir = (s2 - s1) * uRes; vec2 nrm = normalize(vec2(-dir.y, dir.x) + 1e-6);
        float w1 = max(aA.w * projectionMatrix[1][1] * 0.5 * uRes.y / c1.w, 0.7);
        float w2 = max(aA.w * projectionMatrix[1][1] * 0.5 * uRes.y / c2.w, 0.7);
        float w = mix(w1, w2, position.x);
        vec4 c = mix(c1, c2, position.x);
        vec2 sp = c.xy/c.w + nrm * position.y * w / uRes * 2.0;
        gl_Position = vec4(sp * c.w, 0.0, c.w);
        vI = aB.w * (0.7*0.7) / (min(w, 0.7)*0.0 + max(w,0.7)*0.7) * 1.0; vX = position.y; vZ = c.w; vGlow = 0.0;
        vI = aB.w;
      }`,
    fragmentShader: `${FX_COMMON} varying float vI; varying float vX; varying float vZ;
      void main(){
        float sw = sceneW(gl_FragCoord.xy / uRes);
        if (sw < vZ*0.995) discard;
        float core = exp(-vX*vX*5.0);
        gl_FragColor = vec4(vec3(0.62, 0.76, 1.0) * vI * core + vec3(1.0)*vI*0.6*exp(-vX*vX*30.0), 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
  return m;
}
function midpointBolt(a, b, depth, rough, rng, out, inten, width, branchProb, level = 0) {
  // recursive midpoint displacement; returns list of points
  let pts = [a.clone(), b.clone()];
  for (let d = 0; d < depth; d++) {
    const np = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      const len = p.distanceTo(q);
      const dir = q.clone().sub(p).normalize();
      const n1 = V3(rng.gauss(), rng.gauss(), rng.gauss()); n1.sub(dir.clone().multiplyScalar(n1.dot(dir)));
      const m = p.clone().add(q).multiplyScalar(0.5).addScaledVector(n1, len * rough * 0.5);
      np.push(m, q);
    }
    pts = np;
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const f = i / (pts.length - 1);
    out.push({ a: pts[i], b: pts[i + 1], w: width * (1 - 0.35 * f), I: inten * (0.75 + 0.25 * rng.next()) });
    if (level < 2 && rng.next() < branchProb && f > 0.05 && f < 0.9) {
      const dir = pts[i + 1].clone().sub(pts[i]).normalize();
      const remain = pts[i].distanceTo(pts[pts.length - 1]);
      const bdir = dir.clone().add(V3(rng.gauss(), rng.gauss() * 0.5 - 0.4, rng.gauss()).multiplyScalar(0.8)).normalize();
      const end = pts[i].clone().addScaledVector(bdir, remain * rng.range(0.15, 0.4));
      midpointBolt(pts[i], end, Math.max(3, depth - 3), rough * 1.1, rng, out, inten * 0.35, width * 0.5, branchProb * 0.6, level + 1);
    }
  }
  return pts;
}
function boltStart(st, t) {
  const r = new RNG(st.s * 131);
  // a point inside the storm front, 1.5-2.6 km up, ahead of the head
  const zc = r.range(-900, 400);
  const front = STORM_X0 + 0.000045 * (zc - STORM_Z0) ** 2 - WIND_V * t;
  return V3(front + r.range(150, 600), r.range(1700, 2700), zc);
}
function buildLightningSegments(t) {
  const segs = [];
  const { v, idx } = lightningFlash(t);
  const tip = deformPoint(ANT_TIP, t);
  if (idx >= 0 && v > 0.01) {
    const st = STRIKES[idx];
    const rng = new RNG(st.s * 7919);
    const a = boltStart(st, st.t);
    midpointBolt(a, tip, 8, 0.30, rng, segs, 70 * v, 5.0, 0.05);
    // glow pass (wide, dim)
    const n = segs.length;
    for (let i = 0; i < n; i++) segs.push({ a: segs[i].a, b: segs[i].b, w: segs[i].w * 6, I: segs[i].I * 0.035 });
  }
  // electric arcs crawling over the hull after each strike
  let arcI = 0;
  for (const st of STRIKES) { const d = t - st.t; if (d > 0 && d < 1.6) arcI = Math.max(arcI, Math.exp(-d * 1.8)); }
  if (arcI > 0.02) {
    const frame = Math.floor(t * 40);
    const rng = new RNG(frame * 31 + 7);
    const nArc = 16;
    for (let k = 0; k < nArc; k++) {
      const u0 = ANT_U + rng.range(-0.02, 0.06) + rng.range(0, 0.3) * (1 - arcI);
      const p0 = rng.range(-70, 70) * DEG;
      const u1 = u0 + rng.range(-0.012, 0.012), p1 = p0 + rng.range(-10, 10) * DEG;
      const fa = surfFrame(u0, p0), fb = surfFrame(u1, p1);
      const A = deformPoint(fa.p.clone().addScaledVector(fa.n, 1.5), t), B = deformPoint(fb.p.clone().addScaledVector(fb.n, 1.5), t);
      const pts = [];
      midpointBolt(A, B, 5, 0.45, rng, pts, 30 * arcI, 0.8, 0.15);
      for (const s of pts) segs.push(s);
    }
    // a few arcs straight off the antenna
    for (let k = 0; k < 5; k++) {
      const A = tip.clone(), B = deformPoint(ANT_BASE.clone().add(V3(rng.range(-30, 30), rng.range(20, 120), rng.range(-30, 30))), t);
      const pts = []; midpointBolt(A, B, 6, 0.4, rng, pts, 40 * arcI, 1.1, 0.2);
      for (const s of pts) segs.push(s);
    }
  }
  return { segs, flash: v, arcI };
}
function writeBolts(mesh, segs) {
  const a0 = mesh.geometry.attributes.aA, a1 = mesh.geometry.attributes.aB;
  const n = Math.min(segs.length, MAX_BOLT_SEG);
  for (let i = 0; i < n; i++) { const s = segs[i]; a0.array.set([s.a.x, s.a.y, s.a.z, s.w], i * 4); a1.array.set([s.b.x, s.b.y, s.b.z, s.I], i * 4); }
  a0.needsUpdate = a1.needsUpdate = true;
  mesh.geometry.instanceCount = n;
}

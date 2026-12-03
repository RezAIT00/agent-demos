// ------------------------------------------------------------------ walkers: people, carts, cars, aircraft
// each kind has its own little model; "part" picks the colour in the shader
function walkerGeometry(kind) {
  const P = [], N = [], T = [];
  const add = (g, part, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    const pa = n.attributes.position, na = n.attributes.normal;
    for (let i = 0; i < pa.count; i++) {
      P.push(pa.getX(i), pa.getY(i), pa.getZ(i));
      N.push(na.getX(i), na.getY(i), na.getZ(i));
      T.push(part);
    }
  };
  const box = (part, x, y0, z, sx, sy, sz, rx = 0) => add(new THREE.BoxGeometry(sx, sy, sz), part, x, y0 + sy / 2, z, rx);
  const wheel = (x, z, r) => add(new THREE.CylinderGeometry(r, r, 0.16, 9), 3, x, r, z, 0, 0, Math.PI / 2);
  if (kind === 0) {
    box(0, -0.11, 0, 0.04, 0.15, 0.7, 0.19, 0.12);
    box(0, 0.11, 0, -0.04, 0.15, 0.7, 0.19, -0.12);
    add(new THREE.CylinderGeometry(0.17, 0.31, 0.74, 7), 1, 0, 1.02, 0);
    add(new THREE.IcosahedronGeometry(0.17, 1), 2, 0, 1.54, 0);
    box(4, 0, 0.9, -0.26, 0.34, 0.34, 0.2);
  } else if (kind === 1) {
    wheel(-0.82, -0.7, 0.55); wheel(0.82, -0.7, 0.55);
    box(1, 0, 0.55, -0.6, 1.45, 0.42, 2.3);
    add(new THREE.CylinderGeometry(0.62, 0.62, 1.7, 8, 1, false, 0, Math.PI), 4, 0, 0.97, -0.75, 0, 0, Math.PI / 2);
    box(5, 0, 0.78, 1.75, 0.52, 0.62, 1.4);
    for (const [x, z] of [[-0.18, 1.2], [0.18, 1.2], [-0.18, 2.3], [0.18, 2.3]]) box(5, x, 0, z, 0.13, 0.8, 0.13);
    box(5, 0, 1.2, 2.52, 0.28, 0.75, 0.32, 0.5);
    box(5, 0, 1.72, 2.9, 0.27, 0.28, 0.55, 0.3);
    box(3, -0.3, 0.8, 0.75, 0.07, 0.07, 1.3); box(3, 0.3, 0.8, 0.75, 0.07, 0.07, 1.3);
    add(new THREE.CylinderGeometry(0.15, 0.27, 0.65, 7), 0, 0, 1.36, 0.35);
    add(new THREE.IcosahedronGeometry(0.16, 1), 2, 0, 1.82, 0.35);
  } else if (kind === 2) {
    for (const x of [-0.82, 0.82]) { wheel(x, -1.15, 0.42); wheel(x, 1.15, 0.42); }
    box(1, 0, 0.42, 0, 1.55, 0.5, 3.4);
    box(1, 0, 0.9, 1.15, 1.2, 0.3, 1.0);
    box(4, 0, 0.92, -0.35, 1.45, 0.55, 1.6);
    box(1, 0, 1.47, -0.35, 1.55, 0.12, 1.75);
    for (const x of [-0.5, 0.5]) { box(6, x, 0.62, 1.72, 0.26, 0.22, 0.08); box(7, x, 0.62, -1.72, 0.3, 0.16, 0.08); }
  } else {
    const hull = new THREE.IcosahedronGeometry(1, 1);
    hull.scale(1.05, 0.46, 2.5);
    hull.computeVertexNormals();
    add(hull, 1, 0, 0.3, 0);
    box(4, 0, 0.55, 0.5, 0.85, 0.28, 1.2);
    box(6, 0, -0.14, -0.2, 0.45, 0.08, 3.0);
    box(1, -1.35, 0.2, -1.2, 1.3, 0.1, 0.7); box(1, 1.35, 0.2, -1.2, 1.3, 0.1, 0.7);
    box(6, 0, 0.2, -2.5, 0.5, 0.3, 0.2);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(T, 1));
  return g;
}

function buildWalkers() {
  const rng = makeRng(6262);
  const segs = [];
  for (const w of WALKERS) {
    let pts;
    if (w.path3) pts = w.path3;
    else {
      const rs = polyResample(w.path, w.y ? 5 : 9);
      let s = 0;
      pts = rs.map((p, i) => {
        if (i) s += Math.hypot(p.x - rs[i - 1].x, p.z - rs[i - 1].z);
        return [p.x, w.y ? w.y(s) + 0.05 : terrainHeight(p.x, p.z) + 0.02, p.z];
      });
    }
    const lens = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2]); lens.push(total += l); }
    for (let k = 0; k < w.n; k++) {
      const at = rng() * total;
      let i = 0;
      while (i < lens.length - 1 && lens[i] < at) i++;
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1;
      const off = (rng() - 0.5) * (w.width ?? 2.2);
      const ox = -dz / L * off, oz = dx / L * off;
      segs.push({ a: [a[0] + ox, a[1], a[2] + oz], b: [b[0] + ox, b[1], b[2] + oz], from: w.from + rng() * 0.6, to: w.to - rng() * 0.6, speed: rng.range(w.speed[0], w.speed[1]), phase: rng() * 400, kind: w.kind, hue: rng() });
    }
  }
  const mat = shaderMat({
    uniforms: { ...G },
    vertexShader: /* glsl */`
      attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute float iG; attribute float aPart;
      uniform float uTime; uniform float uGhostPass;
      varying vec3 vP; varying vec3 vN; varying vec4 vD; varying float vGhost;
      void main() {
        float t = uTime;
        if (t < iA.w || t > iB.w || (iG > 0.5) != (uGhostPass > 0.5)) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
        vec3 a = iA.xyz, b = iB.xyz;
        vec3 d = b - a; float L = max(length(d), 0.1); vec3 f = d / L;
        float s = mod(iC.x * (t - iG * 0.055) + iC.y, L * 2.0);
        float dirSign = 1.0;
        if (s > L) { s = 2.0 * L - s; dirSign = -1.0; }
        vec3 p = a + f * s;
        float kind = iC.z;
        float grow = smoothstep(0.0, 0.3, t - iA.w) * (1.0 - smoothstep(-0.3, 0.0, t - iB.w));
        vec3 fwd = normalize(f * dirSign);
        vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
        vec3 up = cross(fwd, rt);
        vec3 lp = position * grow * (kind < 0.5 ? 1.12 : 1.05);
        float bob = kind < 0.5 ? abs(sin((t - iG * 0.055) * 17.0 + iC.y)) * 0.14 : 0.0;
        vP = p + rt * lp.x + up * (lp.y + bob) + fwd * lp.z;
        vN = rt * normal.x + up * normal.y + fwd * normal.z;
        vD = vec4(kind, iC.w, aPart, 0.0); vGhost = iG;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: GLSL_COMMON + /* glsl */`
      varying vec3 vP; varying vec3 vN; varying vec4 vD; varying float vGhost;
      void main() {
        if (vP.y < uClipY) discard;
        float kind = vD.x, h = vD.y, part = vD.z;
        vec3 col; vec3 emis = vec3(0.0);
        vec3 cloth = h < 0.2 ? vec3(0.30, 0.055, 0.032) : h < 0.4 ? vec3(0.045, 0.075, 0.17) : h < 0.6 ? vec3(0.38, 0.29, 0.15) : h < 0.8 ? vec3(0.13, 0.082, 0.045) : vec3(0.085, 0.14, 0.075);
        if (part < 0.5) col = kind < 0.5 ? vec3(0.055, 0.040, 0.032) : cloth;
        else if (part < 1.5) {
          if (kind < 0.5) col = cloth;
          else if (kind < 1.5) col = vec3(0.135, 0.080, 0.040);
          else if (kind < 2.5) col = h < 0.45 ? vec3(0.018, 0.018, 0.022) : h < 0.6 ? vec3(0.28, 0.03, 0.02) : h < 0.75 ? vec3(0.03, 0.075, 0.05) : vec3(0.45, 0.40, 0.32);
          else col = vec3(0.58, 0.60, 0.65);
        } else if (part < 2.5) col = vec3(0.42, 0.235, 0.135);
        else if (part < 3.5) col = vec3(0.022, 0.017, 0.014);
        else if (part < 4.5) col = kind < 0.5 ? vec3(0.20, 0.14, 0.07) : kind < 1.5 ? mix(vec3(0.46, 0.37, 0.22), vec3(0.30, 0.12, 0.05), step(0.6, h)) : vec3(0.030, 0.045, 0.065);
        else if (part < 5.5) col = mix(vec3(0.090, 0.043, 0.020), vec3(0.020, 0.016, 0.014), step(0.65, h));
        else if (part < 6.5) {
          col = vec3(0.1);
          emis = kind < 2.5 ? vec3(2.6, 2.0, 1.1) : (h < 0.5 ? vec3(0.25, 2.0, 2.7) : vec3(2.4, 2.4, 2.6));
        } else { col = vec3(0.1, 0.0, 0.0); emis = vec3(2.2, 0.12, 0.05); }
        float die = 48.1 + h * 1.2;
        if (uTime > die) emis *= 0.0;
        vec3 N = normalize(vN);
        vec3 V = normalize(uCamPos - vP);
        vec3 c = col * (uSunCol * max(dot(N, uSunDir), 0.0) * 0.8 + mix(uGndAmb, uSkyAmb, N.y * 0.5 + 0.5) * 1.25);
        c += uSunCol * pow(1.0 - abs(dot(N, V)), 3.0) * 0.09 * (col + 0.12);
        gl_FragColor = vec4(c + emis, vGhost > 1.5 ? 0.17 : vGhost > 0.5 ? 0.36 : 1.0);
      }`,
  });
  mat.uniforms.uGhostPass = { value: 0 };
  const trailMat = mat.clone();
  trailMat.uniforms = { ...mat.uniforms, uGhostPass: { value: 1 } };
  trailMat.transparent = true;
  trailMat.depthWrite = false;
  let total = 0;
  for (const kind of [0, 1, 2, 3]) {
    const list = segs.filter((q) => q.kind === kind);
    if (!list.length) continue;
    // faint trailing copies give the timelapse streak
    const ghosts = kind === 1 ? 2 : 3;
    const n = list.length * ghosts;
    const iA = new Float32Array(n * 4), iB = new Float32Array(n * 4), iC = new Float32Array(n * 4), iG = new Float32Array(n);
    let i = 0;
    for (const s of list) for (let gh = 0; gh < ghosts; gh++, i++) {
      iA.set([...s.a, s.from], i * 4);
      iB.set([...s.b, s.to], i * 4);
      iC.set([s.speed, s.phase, s.kind, s.hue], i * 4);
      iG[i] = gh;
    }
    const g = walkerGeometry(kind);
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(iA, 4));
    g.setAttribute('iB', new THREE.InstancedBufferAttribute(iB, 4));
    g.setAttribute('iC', new THREE.InstancedBufferAttribute(iC, 4));
    g.setAttribute('iG', new THREE.InstancedBufferAttribute(iG, 1));
    g.instanceCount = n;
    registerMesh(new THREE.Mesh(g, mat), { shadow: false });
    registerMesh(new THREE.Mesh(g, trailMat), { shadow: false });
    total += list.length;
  }
  return total;
}

// ------------------------------------------------------------------ long-exposure light ribbons
let laneMaterial = null;
function buildLanes() {
  const pos = [], tan = [], a1 = [], a2 = [], col = [], idx = [];
  let base = 0;
  LANES.forEach((L, li) => {
    const raw = L.aerial ? L.pts : (L.pts.length > 3 ? L.pts : (() => {
      const o = [];
      for (let i = 0; i <= 20; i++) o.push([0, 1, 2].map((k) => lerp(L.pts[0][k], L.pts[L.pts.length - 1][k], i / 20)));
      return o;
    })());
    let s = 0;
    for (let i = 0; i < raw.length; i++) {
      const p = raw[i], q = raw[Math.min(i + 1, raw.length - 1)], o = raw[Math.max(i - 1, 0)];
      let tx = q[0] - o[0], ty = q[1] - o[1], tz = q[2] - o[2];
      const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      if (i) s += Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1], p[2] - raw[i - 1][2]);
      const ox = -tz * (L.offset ?? 0), oz = tx * (L.offset ?? 0);
      for (const side of [-1, 1]) {
        pos.push(p[0] + ox, p[1], p[2] + oz);
        tan.push(tx, ty, tz);
        a1.push(side, s, L.width * (L.aerial ? 0.86 : 0.78), (li * 0.1731 % 1) + (L.aerial ? 1 : 0));
        a2.push(L.speed * L.dir, L.spacing, L.from, L.to);
        col.push(...L.color);
      }
      if (i < raw.length - 1) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    base += raw.length * 2;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aTan', new THREE.Float32BufferAttribute(tan, 3));
  g.setAttribute('a1', new THREE.Float32BufferAttribute(a1, 4));
  g.setAttribute('a2', new THREE.Float32BufferAttribute(a2, 4));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  laneMaterial = shaderMat({
    uniforms: { ...G },
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec3 aTan; attribute vec4 a1; attribute vec4 a2; attribute vec3 aCol;
      uniform float uPx;
      varying vec3 vP; varying vec4 v1; varying vec4 v2; varying vec3 vC; varying float vW;
      void main() {
        vec3 toCam = normalize(cameraPosition - position);
        vec3 sd = normalize(cross(aTan, toCam) + vec3(0.0, 1e-4, 0.0));
        float dist = length(cameraPosition - position);
        float w = max(a1.z, 1.6 * uPx * dist);
        vP = position + sd * a1.x * w * 1.35;
        v1 = a1; v2 = a2; vC = aCol; vW = a1.z / w;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: GLSL_COMMON + GLSL_DEPTH + /* glsl */`
      varying vec3 vP; varying vec4 v1; varying vec4 v2; varying vec3 vC; varying float vW;
      void main() {
        float t = uTime;
        float on = smoothstep(v2.z, v2.z + 0.7, t);
        if (t > v2.w - 0.7) on *= step(0.5, hash12(vec2(floor(t * 19.0), floor(fract(v1.w) * 91.0))));
        if (t > v2.w) on = 0.0;
        if (on <= 0.0) discard;
        float dir = v2.x < 0.0 ? -1.0 : 1.0;
        float aerial = step(1.0, v1.w);
        float lseed = fract(v1.w);
        float u = (v1.y * dir - abs(v2.x) * t) / v2.y + lseed * 37.0;
        float cell = floor(u), f = fract(u);
        float r = hash12(vec2(cell, floor(lseed * 977.0)));
        float len = 0.45 + 0.50 * hash12(vec2(cell + 7.0, lseed * 13.0));
        float streak = r < 0.86 ? smoothstep(0.0, len, f) * (1.0 - smoothstep(len, len + 0.05, f)) : 0.0;
        float ax = abs(v1.x);
        float twin = 1.0 - smoothstep(0.08, 0.42, abs(ax - 0.52));
        float single = 1.0 - smoothstep(0.15, 0.9, ax);
        float prof = mix(max(twin, single * 0.22), single, aerial);
        float I = (mix(0.045, 0.012, aerial) + streak * (0.45 + r) * mix(1.0, 0.55, aerial)) * prof;
        float vis = softDepth(1.4);
        vec3 c = vC * I * on * vis * clamp(vW * 1.4, 0.35, 1.0);
        c *= 1.0 - hazeAmount(uCamPos, vP) * 0.6;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const m = new THREE.Mesh(g, laneMaterial);
  m.frustumCulled = false;
  sceneFx.add(m);
  // little flying craft riding the aerial lanes
  for (const L of LANES.filter((q) => q.aerial)) {
    WALKERS.push({ path3: L.pts, from: L.from + 0.2, to: L.to + 0.2, n: 9, speed: [L.speed * 0.5, L.speed * 0.8], kind: 3, width: 2.0 });
  }
}

// ------------------------------------------------------------------ thin cables (kept at least a pixel wide)
function buildCables() {
  const pos = [], tan = [], a1 = [], st = [], col = [], idx = [];
  let base = 0;
  for (const C0 of CABLES) {
    const pts = C0.points;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
      let tx = q[0] - o[0], ty = q[1] - o[1], tz = q[2] - o[2];
      const l = Math.hypot(tx, ty, tz) || 1;
      for (const side of [-1, 1]) {
        pos.push(p[0], p[1], p[2]);
        tan.push(tx / l, ty / l, tz / l);
        a1.push(side, C0.width, i / (pts.length - 1), C0.death[1]);
        st.push(C0.stage[0], C0.stage[1], C0.death[0], 0);
        col.push(...C0.color);
      }
      if (i < pts.length - 1) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    base += pts.length * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aTan', new THREE.Float32BufferAttribute(tan, 3));
  g.setAttribute('a1', new THREE.Float32BufferAttribute(a1, 4));
  g.setAttribute('aSt', new THREE.Float32BufferAttribute(st, 4));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const mat = shaderMat({
    uniforms: { ...G },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 aTan; attribute vec4 a1; attribute vec4 aSt; attribute vec3 aCol;
      uniform float uPx; uniform float uTime;
      varying vec3 vP; varying vec3 vC; varying float vK;
      void main() {
        float t = uTime;
        float born = mix(aSt.x, aSt.y, a1.z);
        float dk = clamp((t - aSt.z) / max(a1.w, 0.01), 0.0, 1.0);
        if (t < born || dk >= 1.0) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
        vec3 p = position;
        p.y -= dk * dk * (5.0 + 14.0 * sin(3.14159 * a1.z));
        p.x += sin(a1.z * 9.0 + t * 12.0) * dk * 1.5;
        vec3 toCam = normalize(cameraPosition - p);
        vec3 sd = normalize(cross(aTan, toCam) + vec3(1e-4));
        float w = max(a1.y, 1.35 * uPx * length(cameraPosition - p));
        vP = p + sd * a1.x * w * 0.5;
        vC = aCol; vK = a1.y / w;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: GLSL_COMMON + /* glsl */`
      varying vec3 vP; varying vec3 vC; varying float vK;
      void main() {
        if (vP.y < uClipY) discard;
        vec3 c = vC * (uSunCol * 0.14 + uSkyAmb * 0.8);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  registerMesh(new THREE.Mesh(g, mat), { shadow: false });
}

// ------------------------------------------------------------------ boats and trains (placed per frame, pure functions of t)
const WAKES = Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 0));
function riverAtX(x) {
  // river sample with this x (the river runs monotonically in x)
  let lo = 0, hi = RIVER.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (RIVER[m].x < x) lo = m; else hi = m; }
  const a = RIVER[lo], b = RIVER[hi];
  const k = clamp((x - a.x) / ((b.x - a.x) || 1));
  return { x, z: lerp(a.z, b.z, k), hw: lerp(a.hw, b.hw, k), tx: a.tx, tz: a.tz };
}
function boatPose(B, t) {
  const span = 330, x0 = -220;
  let u = (B.x0 - x0) + B.speed * (t - B.from);
  u = ((u % span) + span) % span;
  const r = riverAtX(x0 + u);
  const nx = -r.tz, nz = r.tx;
  const fade = smooth(B.from, B.from + 0.5, t) * (1 - smooth(B.to - 0.5, B.to, t)) * smooth(0, 14, u) * smooth(0, 14, span - u);
  const sgn = Math.sign(B.speed);
  return { x: r.x + nx * r.hw * B.lane, z: r.z + nz * r.hw * B.lane, tx: r.tx * sgn, tz: r.tz * sgn, fade };
}
function boatGeometry(type) {
  const b = new Batch(type);
  // a rounded plan with a pointed bow (+x), flared from the waterline to the gunwale
  const plan = (len, wid) => [[-len / 2, wid * 0.22], [-len * 0.40, wid * 0.44], [-len * 0.18, wid / 2], [len * 0.14, wid / 2], [len * 0.34, wid * 0.34], [len / 2, 0], [len * 0.34, -wid * 0.34], [len * 0.14, -wid / 2], [-len * 0.18, -wid / 2], [-len * 0.40, -wid * 0.44], [-len / 2, -wid * 0.22]];
  const hull = (len, wid, h, color, mat, deck = MAT.TIMBER) => {
    b.set({ mat, color });
    const top = plan(len, wid);
    const lo = top.map(([x, z]) => [x * 0.84, z * 0.55]);
    b.loft([{ y: -0.2, pts: lo }, { y: h * 0.45, pts: top.map(([x, z]) => [x * 0.95, z * 0.92]) }, { y: h, pts: top }], { capMat: deck });
    b.set({ mat: MAT.TIMBER, color: C(0x8a6a44) });
    for (let i = 0; i < top.length; i++) {
      const p = top[i], q = top[(i + 1) % top.length];
      b.beam([p[0], h + 0.04, p[1]], [q[0], h + 0.04, q[1]], 0.16);
    }
  };
  if (type === 'dugout') {
    hull(7.5, 1.45, 0.55, C(0x5a3d22), MAT.TIMBER);
    b.set({ mat: MAT.PLAIN, color: C(0x2a1c10) });
    b.box(-0.2, 0.52, 0, 5.2, 0.06, 0.8);
    const tunics = [C(0x7a5434), C(0x8a2f22), C(0x6d6a48)];
    [-2.0, 0.1, 1.9].forEach((x, i) => {
      b.set({ mat: MAT.CLOTH, color: tunics[i] });
      b.cylinder(x, 0.5, 0, 0.32, 0.2, 0.85, 7, { cap: true });
      b.set({ mat: MAT.PLAIN, color: C(0xb9815a) });
      b.cylinder(x + 0.04, 1.36, 0, 0.17, 0.17, 0.32, 7, { cap: true });
      b.set({ mat: MAT.TIMBER, color: C(0x6b4a2a) });
      const side = i % 2 ? -1 : 1;
      b.beam([x + 0.1, 1.35, side * 0.1], [x + 0.75, -0.15, side * 1.1], 0.09);
      b.box(x + 0.82, -0.25, side * 1.2, 0.28, 0.42, 0.07);
    });
    b.set({ mat: MAT.CLOTH, color: C(0xb09668) });
    b.box(-3.0, 0.55, 0, 0.8, 0.42, 0.75);
  } else if (type === 'cog') {
    hull(11, 3.6, 1.4, C(0x6a4526), MAT.TIMBER);
    b.set({ mat: MAT.TIMBER, color: C(0x4a3320) });
    b.box(-3.6, 1.4, 0, 2.6, 1.0, 2.6);
    b.beam([0.4, 1.2, 0], [0.4, 10.5, 0], 0.34);
    b.beam([0.4, 9.6, -2.8], [0.4, 9.6, 2.8], 0.22);
    b.beam([0.4, 10.4, 0], [5.4, 1.5, 0], 0.07);
    b.beam([0.4, 10.4, 0], [-4.6, 2.4, 0], 0.07);
    b.set({ mat: MAT.CLOTH, color: C(0xe8d8b0), anim: [0, 0, 0, 0] });
    for (let i = 0; i < 6; i++) {
      const z0 = -2.6 + i * 0.87, z1 = z0 + 0.87;
      const bulge = (z) => 0.4 + 1.2 * (1 - (z / 2.8) ** 2);
      b.quad([0.4 + bulge(z0), 4.2, z0], [0.4 + bulge(z1), 4.2, z1], [0.5, 9.5, z1], [0.5, 9.5, z0], [z0 + 3, 0], [z1 + 3, 0], [z1 + 3, 5], [z0 + 3, 5]);
    }
    b.set({ mat: MAT.CLOTH, color: C(0xb02020) });
    b.quad([0.4, 10.4, 0], [2.6, 10.1, 0], [2.6, 9.9, 0], [0.4, 9.9, 0], [0, 0], [2, 0], [2, 0.5], [0, 0.5]);
  } else if (type === 'tug') {
    // a small river steamer
    hull(12.5, 3.5, 1.25, C(0x231d1b), MAT.IRON);
    b.set({ mat: MAT.PLAIN, color: C(0x8e2e20) });
    b.loft([{ y: -0.05, pts: plan(12.0, 3.25) }, { y: 0.2, pts: plan(12.2, 3.35) }], { cap: false });
    b.set({ mat: MAT.PLASTER, color: C(0xd8ccb0) });
    b.box(-1.2, 1.25, 0, 5.6, 1.25, 2.2, { topMat: MAT.TIMBER });
    b.box(1.7, 2.5, 0, 1.7, 1.15, 1.7);
    b.set({ mat: MAT.PLAIN, color: C(0x3a3432) });
    b.box(1.7, 3.65, 0, 2.0, 0.14, 2.0);
    b.box(-1.2, 2.5, 0, 5.9, 0.1, 2.4);
    for (let i = 0; i < 6; i++) for (const z of [1.12, -1.12]) {
      b.set(i % 3 === 1 ? { mat: MAT.LAMP, color: [0.75, 0.46, 0.18] } : { mat: MAT.DARK, color: C(0x1d2630) });
      b.box(-3.5 + i * 0.85, 1.6, z, 0.46, 0.55, 0.05);
    }
    b.set({ mat: MAT.PLAIN, color: C(0x171412) });
    b.cylinder(-0.6, 2.55, 0, 0.46, 0.42, 3.2, 12, { cap: true });
    b.set({ mat: MAT.PLAIN, color: C(0xb83c26) });
    b.cylinder(-0.6, 4.7, 0, 0.5, 0.5, 0.45, 12);
    b.set({ mat: MAT.TIMBER, color: C(0x4a3320) });
    b.beam([4.2, 1.2, 0], [4.2, 5.2, 0], 0.13);
    b.beam([4.2, 5.0, 0], [-0.6, 5.7, 0], 0.045);
  } else {
    hull(10, 2.8, 0.9, C(0xe8e8ea), MAT.PLAIN, MAT.CONCRETE);
    b.set({ mat: MAT.GLASS, color: C(TINT.blue) });
    b.box(-0.6, 0.9, 0, 3.8, 0.95, 1.9, { topMat: MAT.CONCRETE });
    b.set({ mat: MAT.PLAIN, color: C(0xf2f2f0) });
    b.box(-1.0, 1.85, 0, 2.2, 0.14, 1.7);
    b.set({ mat: MAT.LAMP, color: [0.6, 0.9, 1.0] });
    b.box(2.9, 1.0, 0, 0.3, 0.3, 0.3);
  }
  return b.geometry();
}
const boatMeshes = [];
function buildBoats() {
  const rng = makeRng(1717);
  // medieval sailing barges
  for (let i = 0; i < 5; i++) BOATS.push({ type: 'cog', from: 17.2 + i * 0.5, to: 24.2 + (i % 3) * 0.3, x0: -190 + i * 66 + rng() * 22, speed: (i % 2 ? 1 : -1) * rng.range(8, 13), lane: (i % 2 ? -0.3 : 0.35) });
  const mat = structMaterial();
  const geos = {};
  for (const B of BOATS) {
    geos[B.type] ||= boatGeometry(B.type);
    const mesh = new THREE.Mesh(geos[B.type], mat);
    registerMesh(mesh, { shadow: false });
    boatMeshes.push({ mesh, B });
    if (B.type === 'tug') {
      for (let t = B.from; t < B.to; t += 0.11) {
        const p = boatPose(B, t);
        if (p.fade < 0.5) continue;
        puff(p.x - p.tx * 0.6, 6.0, p.z - p.tz * 0.6, t, 2.0, WIND.x * 4, 1.8, WIND.z * 3, 0.9, 5, [0.20, 0.17, 0.16], 0.34, 0);
      }
    }
  }
}
function updateBoats(t, waterY) {
  let w = 0;
  for (const { mesh, B } of boatMeshes) {
    const on = t >= B.from && t <= B.to;
    mesh.visible = on;
    if (!on) continue;
    const p = boatPose(B, t);
    mesh.visible = p.fade > 0.02;
    mesh.position.set(p.x, waterY + 0.05 + Math.sin(t * 6 + B.x0) * 0.06 - (1 - p.fade) * 1.8, p.z);
    mesh.rotation.set(0, Math.atan2(-p.tz, p.tx), Math.sin(t * 5 + B.x0) * 0.02);
    mesh.scale.setScalar(0.4 + 0.6 * p.fade);
    mesh.updateMatrix();
    if (w < WAKES.length) WAKES[w++].set(p.x, p.z, p.tx * p.fade, p.tz * p.fade);
  }
  for (; w < WAKES.length; w++) WAKES[w].set(0, 0, 0, 0);
}

// trains: head position along the rail as a function of t
const TRAIN_RUNS = [];
function railPoint(s) {
  const p = polyAt(RAIL.pts, clamp(s, 0, polyLength(RAIL.pts)));
  return p;
}
function trainHead(run, t) {
  const k = (t - run.t0) / run.dur;
  const s = run.dir > 0 ? lerp(run.sStart, run.sEnd, k) : lerp(run.sEnd, run.sStart, k);
  return s;
}
function trainGeometry(kind) {
  const b = new Batch('train');
  const car = (i) => {
    const out = new Batch('c' + i);
    if (kind === 'steam' && i === 0) {
      out.set({ mat: MAT.STEEL, color: C(0x1c1a1c) });
      out.box(0, 0.9, 0, 7.5, 0.8, 2.4, { bottom: true });
      const n = 10;
      for (let k = 0; k < n; k++) {
        const a = k / n * TAU, c = (k + 1) / n * TAU;
        out.quad([-1.2, 2.6 + Math.sin(a) * 1.05, Math.cos(a) * 1.05], [3.8, 2.6 + Math.sin(a) * 1.05, Math.cos(a) * 1.05], [3.8, 2.6 + Math.sin(c) * 1.05, Math.cos(c) * 1.05], [-1.2, 2.6 + Math.sin(c) * 1.05, Math.cos(c) * 1.05]);
      }
      out.box(-2.5, 1.7, 0, 2.6, 2.6, 2.5);
      out.cylinder(2.8, 3.4, 0, 0.42, 0.62, 1.7, 8, { cap: true });
      out.set({ mat: MAT.PLAIN, color: C(0xa02818) });
      out.box(3.9, 0.7, 0, 0.4, 0.7, 2.7);
      out.set({ mat: MAT.LAMP, color: [1.0, 0.75, 0.35] });
      out.box(4.0, 2.5, 0, 0.2, 0.6, 0.6);
      out.box(-2.5, 2.6, 1.28, 1.2, 0.8, 0.05);
    } else if (kind === 'steam') {
      out.set({ mat: MAT.PLAIN, color: C(i % 3 === 0 ? 0x3d5a3a : 0x6a2a20) });
      out.box(0, 1.2, 0, 7.6, 2.4, 2.4, { bottom: true });
      out.set({ mat: MAT.SLATE, color: C(0x2e2a2c) });
      out.box(0, 3.6, 0, 7.9, 0.35, 2.6);
      out.set({ mat: MAT.LAMP, color: [1.0, 0.68, 0.28] });
      for (let x = -2.8; x <= 2.8; x += 1.4) { out.box(x, 2.1, 1.22, 0.75, 0.85, 0.04); }
    } else {
      out.set({ mat: MAT.PLAIN, color: C(0xdfe2e6) });
      out.box(0, 0.9, 0, 9.2, 2.5, 2.5, { bottom: true });
      out.set({ mat: MAT.LAMP, color: [0.75, 0.92, 1.0] });
      out.box(0, 1.9, 1.27, 8.4, 0.75, 0.04);
      out.set({ mat: MAT.PLAIN, color: C(0x2456a0) });
      out.box(0, 1.2, 1.27, 9.2, 0.3, 0.04);
    }
    out.set({ mat: MAT.PLAIN, color: C(0x141214) });
    for (const x of [-2.6, -1.2, 1.2, 2.6]) { out.box(x, 0.1, 1.0, 0.9, 0.9, 0.3); out.box(x, 0.1, -1.0, 0.9, 0.9, 0.3); }
    return out.geometry();
  };
  const geos = [];
  for (let i = 0; i < (kind === 'steam' ? 7 : 5); i++) geos.push(car(i));
  return geos;
}
function ghostMaterial(alpha) {
  const m = structMaterial();
  if (alpha < 1) {
    // trailing copies are truly transparent, so the smear stays smooth
    m.fragmentShader = m.fragmentShader.replace('gl_FragColor = vec4(c, 1.0);', 'gl_FragColor = vec4(c, ' + alpha.toFixed(3) + ');');
    m.transparent = true;
    m.depthWrite = false;
  }
  return m;
}
function buildTrains() {
  const total = polyLength(RAIL.pts);
  let sStart = 0;
  while (sStart < total && polyAt(RAIL.pts, sStart).x < -235) sStart += 2;
  let sEnd = total;
  while (sEnd > 0 && polyAt(RAIL.pts, sEnd).x > 230) sEnd -= 2;
  BEATS.trains.forEach((t0, i) => TRAIN_RUNS.push({ t0, dur: BEATS.trainDur, dir: i % 2 ? -1 : 1, sStart, sEnd, kind: 'steam' }));
  [[33.9, 1], [36.6, -1], [38.9, 1]].forEach(([t0, dir]) => TRAIN_RUNS.push({ t0, dur: 1.5, dir, sStart, sEnd, kind: 'electric' }));
  const ghosts = [1, 0.46, 0.32, 0.22, 0.14, 0.08];
  const mats = ghosts.map(ghostMaterial);
  const geos = { steam: trainGeometry('steam'), electric: trainGeometry('electric') };
  for (const run of TRAIN_RUNS) {
    run.sets = ghosts.map((_, g) => geos[run.kind].map((geo) => {
      const mesh = new THREE.Mesh(geo, mats[g]);
      mesh.visible = false;
      registerMesh(mesh, { shadow: false });
      return mesh;
    }));
    if (run.kind === 'steam') {
      for (let t = run.t0; t < run.t0 + run.dur; t += 0.011) {
        const p = railPoint(trainHead(run, t) + run.dir * 3);
        puff(p.x, RAIL.y + 5.6, p.z, t, 1.3 + fxRng() * 0.8, WIND.x * 5, 2.6, WIND.z * 3 + (fxRng() - 0.5), 1.2, 6.0, [0.74, 0.70, 0.68], 0.27, 1);
      }
    }
  }
}
function updateTrains(t) {
  for (const run of TRAIN_RUNS) {
    run.sets.forEach((set, g) => {
      const tt = t - g * 0.021;
      const k = (tt - run.t0) / run.dur;
      const on = k > -0.12 && k < 1.12 && t >= run.t0 - 0.2;
      set.forEach((mesh, c) => {
        if (!on) { mesh.visible = false; return; }
        const s = trainHead(run, tt) - run.dir * c * (run.kind === 'steam' ? 8.6 : 9.8);
        const total = polyLength(RAIL.pts);
        const p = polyAt(RAIL.pts, clamp(s, 0, total));
        mesh.visible = s > run.sStart && s < run.sEnd;
        mesh.position.set(p.x, RAIL.y + 0.1, p.z);
        mesh.rotation.set(0, Math.atan2(-p.tz * run.dir, p.tx * run.dir), 0);
        mesh.updateMatrix();
      });
    });
  }
}

// ------------------------------------------------------------------ birds
function buildBirds() {
  const rng = makeRng(333);
  // body diamond + two flexing wings (x = span, z = forward)
  const P = [], W = [], idx = [];
  const v = (x, y, z, wing) => { P.push(x, y, z); W.push(wing); return P.length / 3 - 1; };
  const tri = (a, b, c) => idx.push(a, b, c);
  const nose = v(0, 0, 0.75, 0), tail = v(0, 0, -0.8, 0), l = v(-0.16, 0, 0, 0), r = v(0.16, 0, 0, 0), top = v(0, 0.14, 0.05, 0);
  tri(nose, top, l); tri(nose, r, top); tri(tail, l, top); tri(tail, top, r);
  for (const s of [-1, 1]) {
    const a = v(s * 0.12, 0.02, 0.28, 0), b = v(s * 0.12, 0.02, -0.18, 0), m1 = v(s * 0.8, 0.02, 0.22, 0.5), m2 = v(s * 0.75, 0.02, -0.22, 0.5), tip = v(s * 1.6, 0.02, -0.28, 1);
    tri(a, m1, b); tri(b, m1, m2); tri(m1, tip, m2);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 1));
  g.setIndex(idx);
  const flocks = [
    { t0: BEATS.birds1, dur: 4.6, from: [-122, 50, -158], to: [112, 60, -196], n: 46 },
    { t0: BEATS.birds2, dur: 4.6, from: [-122, 50, -158], to: [112, 60, -196], n: 46 },
  ];
  const iO = [], iF = [], iT = [], iM = [];
  flocks.forEach((fl) => {
    const frng = makeRng(99); // both flocks fly the same formation
    for (let i = 0; i < fl.n; i++) {
      const arm = i % 2 ? 1 : -1, k = Math.floor(i / 2);
      const x = -k * 1.55 + (frng() - 0.5) * 7 - (frng() < 0.3 ? frng() * 14 : 0);
      iO.push(x, arm * k * 0.28 + (frng() - 0.5) * 5, arm * k * 0.95 + (frng() - 0.5) * 6, frng() * 6.28);
      iF.push(...fl.from, fl.t0);
      iT.push(...fl.to, fl.dur);
      iM.push(0.85 + frng() * 0.45, 13 + frng() * 6);
    }
  });
  g.setAttribute('iO', new THREE.InstancedBufferAttribute(new Float32Array(iO), 4));
  g.setAttribute('iF', new THREE.InstancedBufferAttribute(new Float32Array(iF), 4));
  g.setAttribute('iT', new THREE.InstancedBufferAttribute(new Float32Array(iT), 4));
  g.setAttribute('iM', new THREE.InstancedBufferAttribute(new Float32Array(iM), 2));
  g.instanceCount = iM.length / 2;
  const mat = shaderMat({
    uniforms: { ...G },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute float aW; attribute vec4 iO; attribute vec4 iF; attribute vec4 iT; attribute vec2 iM;
      uniform float uTime;
      varying vec3 vP;
      void main() {
        float k = (uTime - iF.w) / iT.w;
        if (k < -0.02 || k > 1.12) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
        vec3 d = iT.xyz - iF.xyz;
        vec3 fwd = normalize(d);
        vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
        vec3 c = iF.xyz + d * k + fwd * iO.x + vec3(0.0, iO.y, 0.0) + rt * iO.z;
        c.y += sin(uTime * 1.7 + iO.w) * 0.9 + sin(k * 6.0) * 2.0;
        vec3 p = position * iM.x * 1.55;
        float flap = sin(uTime * iM.y + iO.w);
        p.y += aW * aW * flap * 1.5 * iM.x + aW * 0.15;
        vP = c + rt * p.x + vec3(0.0, p.y, 0.0) + fwd * p.z;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: GLSL_COMMON + /* glsl */`
      varying vec3 vP;
      void main() {
        if (vP.y < uClipY) discard;
        gl_FragColor = vec4(vec3(0.035, 0.026, 0.026), 1.0);
      }`,
  });
  registerMesh(new THREE.Mesh(g, mat), { shadow: false });
}

// ------------------------------------------------------------------ smoke, steam, dust, cloud wisps
function buildParticles() {
  const cam = CAM_P0;
  FX.sort((a, b) => {
    const da = (a[0] - cam.x) ** 2 + (a[1] - cam.y) ** 2 + (a[2] - cam.z) ** 2;
    const db = (b[0] - cam.x) ** 2 + (b[1] - cam.y) ** 2 + (b[2] - cam.z) ** 2;
    return db - da;
  });
  const n = FX.length;
  const iPos = new Float32Array(n * 4), iVel = new Float32Array(n * 4), iSize = new Float32Array(n * 4), iCol = new Float32Array(n * 4);
  FX.forEach((p, i) => {
    iPos.set([p[0], p[1], p[2], p[3]], i * 4);
    iVel.set([p[5], p[6], p[7], p[4]], i * 4);
    iSize.set([p[8], p[9], p[13], p[14]], i * 4);
    iCol.set([p[10], p[11], p[12], p[15]], i * 4);
  });
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(iPos, 4));
  g.setAttribute('iVel', new THREE.InstancedBufferAttribute(iVel, 4));
  g.setAttribute('iSize', new THREE.InstancedBufferAttribute(iSize, 4));
  g.setAttribute('iCol', new THREE.InstancedBufferAttribute(iCol, 4));
  g.instanceCount = n;
  const mat = shaderMat({
    uniforms: { ...G },
    transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec4 iPos; attribute vec4 iVel; attribute vec4 iSize; attribute vec4 iCol;
      uniform float uTime;
      varying vec2 vC; varying vec3 vP; varying vec4 vCol; varying vec3 vD; // age01, kind, size
      varying vec2 vRot;
      void main() {
        float age = uTime - iPos.w;
        float life = iVel.w;
        if (age < 0.0 || age > life) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
        float k = age / life;
        float seed = iCol.w;
        float kind = iSize.w;
        vec3 v = iVel.xyz;
        vec3 p = iPos.xyz;
        float size = mix(iSize.x, iSize.y, sqrt(k));
        if (kind < 1.5) {
          // hot gas rises quickly then is carried off by the wind
          p.y += v.y * (1.0 - exp(-age * 1.1)) * 1.7;
          p.xz += v.xz * (age - 0.55 * (1.0 - exp(-age * 1.8)));
        } else if (kind < 2.5) {
          p += v * (1.0 - exp(-age * 1.9)) * 0.9;
          p.xz += v.xz * age * 0.15;
        } else {
          p += v * age;
        }
        p += vec3(sin(age * 3.1 + seed * 40.0), cos(age * 2.3 + seed * 17.0), sin(age * 2.7 + seed * 23.0)) * size * 0.16 * k;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float a = seed * 6.28 + age * (seed - 0.5) * 1.6;
        vec2 corner = position.xy;
        float stretch = kind > 2.5 ? 2.4 : 1.0;
        mv.xy += corner * size * 0.62 * vec2(stretch, kind > 2.5 ? 0.62 : 1.0);
        vC = corner;
        vP = (inverse(viewMatrix) * mv).xyz;
        vCol = vec4(iCol.rgb, iSize.z);
        vD = vec3(k, kind, size);
        vRot = vec2(a, seed);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: GLSL_COMMON + GLSL_DEPTH + /* glsl */`
      varying vec2 vC; varying vec3 vP; varying vec4 vCol; varying vec3 vD; varying vec2 vRot;
      void main() {
        float r = length(vC);
        if (r > 1.0) discard;
        float k = vD.x, kind = vD.y, seed = vRot.y;
        float c = cos(vRot.x), s = sin(vRot.x);
        vec2 q = mat2(c, s, -s, c) * vC;
        float n1 = texture(uNoise, q * 0.17 + seed * 7.3 + k * 0.08).g;
        float n2 = texture(uNoise, q * 0.43 + seed * 3.1 - k * 0.12).b;
        float dens = smoothstep(1.0, 0.18, r + (n1 - 0.5) * 1.15 + (n2 - 0.5) * 0.7);
        float fade = smoothstep(0.0, 0.10, k) * (1.0 - smoothstep(0.45, 1.0, k));
        if (kind > 2.5) fade = smoothstep(0.0, 0.2, k) * (1.0 - smoothstep(0.75, 1.0, k));
        float alpha = dens * fade * vCol.a * softDepth(max(vD.z * 0.45, 1.2));
        if (alpha < 0.004) discard;
        vec3 V = normalize(uCamPos - vP);
        vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), V));
        vec3 up = cross(V, rt);
        vec3 N = normalize(rt * vC.x + up * vC.y + V * sqrt(max(1.0 - r * r, 0.0)) + (vec3(n1, n2, n1) - 0.5) * 1.2);
        float ndl = sat(dot(N, uSunDir) * 0.6 + 0.4);
        float back = pow(max(dot(-V, uSunDir), 0.0), 3.0);
        vec3 amb = mix(uGndAmb, uSkyAmb, sat(N.y * 0.5 + 0.5)) * 1.15;
        vec3 col = vCol.rgb * (amb + uSunCol * ndl * 0.42);
        col += uSunCol * back * (1.0 - dens * 0.65) * (0.10 + vCol.rgb * 0.55);
        if (kind > 2.5) col = mix(vec3(0.85, 0.62, 0.62), vec3(1.75, 1.18, 0.76), sat(ndl + back * 0.5 + (n1 - 0.5)));
        col = applyHaze(col, vP);
        gl_FragColor = vec4(col * alpha, alpha);
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 1;
  sceneFx.add(m);
  return n;
}

// cloud wisps the tether climbs through
function addElevatorClouds() {
  const rng = makeRng(7171);
  for (let t = 39.4; t < 51.5; t += 0.16) {
    const y = 69 + (rng() - 0.5) * 6 + (rng() < 0.4 ? 5 : 0);
    const z = ELEV.z + 6 + (rng() - 0.35) * 26;
    puff(ELEV.x - 78 + rng() * 22, y, z, t, 6.5, 17 + rng() * 5, 0, 0, 12 + rng() * 9, 18 + rng() * 11, [0.9, 0.75, 0.7], 0.20 + rng() * 0.16, 3);
  }
}

// collapse dust, demolition dust
function addDust() {
  const c = BEATS.collapses;
  const base = (id) => TOWERS.find((t) => t.id === id);
  [['A', c[0]], ['G', c[1]], ['D', c[2]]].forEach(([id, t]) => {
    const T = base(id);
    const y = terrainHeight(T.x, T.z);
    dust(T.x, y, T.z, t + 0.25, 70, 13, { life: 2.6, s0: 4, s1: 17, rise: 3.5, spread: 1.0, out: 1.6, alpha: 0.5 });
    dust(T.x, y, T.z, t + 1.05, 110, 20, { life: 3.1, s0: 5, s1: 24, rise: 4.5, spread: 0.8, out: 2.1, alpha: 0.52, height: 6 });
    dust(T.x, y + T.h * 0.55, T.z, t + 0.1, 28, 7, { life: 1.6, s0: 2, s1: 9, rise: 0.5, spread: 0.6, alpha: 0.4, height: 8 });
  });
  const rng = makeRng(8181);
  const field = (t0, t1, n, cx, cz, rx, rz, o) => {
    for (let i = 0; i < n; i++) {
      const x = cx + (rng() - 0.5) * 2 * rx, z = cz + (rng() - 0.5) * 2 * rz;
      if (!onLand(x, z, 4)) continue;
      dust(x, terrainHeight(x, z) + 0.5, z, rng.range(t0, t1), 6, 4, o);
    }
  };
  const soft = { life: 1.4, s0: 1.4, s1: 6, rise: 1.8, alpha: 0.34 };
  field(15.6, 17.6, 40, -30, -208, 52, 36, soft);                 // huts coming down
  field(23.7, 26.4, 90, -34, -232, 108, 66, soft);                // walls and old town
  field(31.9, 34.2, 80, -50, -262, 140, 90, { ...soft, s1: 8, alpha: 0.32, color: [0.38, 0.30, 0.25] });
  field(39.8, 41.8, 40, -40, -265, 130, 80, { ...soft, alpha: 0.26, color: [0.55, 0.50, 0.46] });
  field(50.8, 53.8, 90, -45, -268, 150, 100, { life: 1.8, s0: 2.5, s1: 9, rise: 1.8, alpha: 0.28 });
  dust(CATH.x, 22, CATH.z, 52.3, 40, 9, { life: 2.0, s0: 3, s1: 12, rise: 1.5, alpha: 0.42 });
  dust(CATH.x, 6, CATH.z, 53.5, 50, 18, { life: 1.6, s0: 3, s1: 10, rise: 2.0, alpha: 0.36 });
  // the broken bridge hits the water
  dust(BRIDGE.mx, 0.2, BRIDGE.mz, BEATS.bridgeBreak + 0.55, 520, 8, { life: 0.62, s0: 0.12, s1: 0.75, rise: 7.5, spread: 0.45, out: 1.5, height: 0.3, color: [0.58, 0.56, 0.54], alpha: 0.34 });
  dust(BRIDGE.mx, 0.1, BRIDGE.mz, BEATS.bridgeBreak + 0.62, 70, 7, { life: 1.1, s0: 0.8, s1: 3.0, rise: 0.5, spread: 0.5, out: 2.0, height: 0.2, color: [0.52, 0.48, 0.42], alpha: 0.12 });
  // sparks of the tether parting
  dust(ELEV.x, 58, ELEV.z, BEATS.tetherSnap, 24, 2, { life: 1.1, s0: 0.8, s1: 5, rise: 1.0, color: [0.9, 0.9, 1.0], alpha: 0.55, height: 1 });
}

// ------------------------------------------------------------------ the space elevator tether and climber pods
const tetherUniforms = { uPod: { value: new THREE.Vector4(-100, -100, 0, 0) } };
function buildTether() {
  const ys = [];
  const y0 = ELEV.anchor + 2;
  for (let y = y0; y < 120; y += 1.0) ys.push(y);
  for (let y = 120; y < 400; y += 10) ys.push(y);
  for (let y = 400; y <= 2600; y += 100) ys.push(y);
  const pos = [], a = [], idx = [];
  let base = 0;
  for (const layer of [0, 1]) {   // 0 = broad glow, 1 = bright core
    ys.forEach((y, i) => {
      for (const side of [-1, 1]) { pos.push(ELEV.x, y, ELEV.z); a.push(side, layer); }
      if (i < ys.length - 1) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    });
    base += ys.length * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(a, 2));
  g.setIndex(idx);
  const mat = shaderMat({
    uniforms: { ...G, ...tetherUniforms, uAnchor: { value: y0 } },
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec2 aS;
      uniform float uTime; uniform float uPx; uniform float uAnchor;
      varying vec3 vP; varying vec3 vD; varying float vY; // side, layer, alpha
      const float SNAP = ${BEATS.tetherSnap.toFixed(3)};
      const float YS = 60.0;
      void main() {
        float t = uTime;
        float k = clamp((t - ${BEATS.elevatorShoot[0].toFixed(2)}) / ${(BEATS.elevatorShoot[1] - BEATS.elevatorShoot[0]).toFixed(2)}, 0.0, 1.0);
        float tip = uAnchor + 75.0 * k + 2600.0 * pow(max(k - 0.55, 0.0) / 0.45, 2.0);
        vec3 p = position;
        float y = min(p.y, max(tip, uAnchor));
        p.y = y;
        float alpha = k > 0.0 ? 1.0 : 0.0;
        float since = t - SNAP;
        if (since > 0.0) {
          if (position.y <= YS) {
            // the lower length whips over and falls toward the city
            float h = (y - uAnchor) / (YS - uAnchor);
            float th = min(since * since * 0.75, 1.95) * (0.35 + 0.65 * h);
            float L = y - uAnchor;
            p.x += sin(th) * L * 0.95 + sin(h * 9.0 + t * 9.0) * h * min(since, 1.0) * 1.6;
            p.y = uAnchor + cos(th) * L;
            p.y = max(p.y, 4.0);
            alpha *= 1.0 - smoothstep(1.5, 2.5, since);
          } else {
            // the upper length recoils upward and dissolves into the haze
            float h = y - YS;
            p.y += since * 9.0 + since * since * 4.0 + 1.5;
            p.x += sin(h * 0.07 + t * 5.0) * since * 3.2 + since * since * 1.6;
            alpha *= (1.0 - smoothstep(0.15, 2.0, since)) * (1.0 - 0.6 * smoothstep(20.0, 140.0, h) * smoothstep(0.0, 0.6, since));
          }
        }
        vec3 toCam = normalize(cameraPosition - p);
        vec3 sd = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
        float dist = length(cameraPosition - p);
        float w = aS.y > 0.5 ? max(1.25, 3.8 * uPx * dist) : max(14.0, 40.0 * uPx * dist);
        vP = p + sd * aS.x * w * 0.5;
        vD = vec3(aS.x, aS.y, alpha);
        vY = position.y;
        if (alpha <= 0.0 || (position.y > tip + 4.0)) alpha = 0.0;
        vD.z = alpha;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: GLSL_COMMON + GLSL_DEPTH + /* glsl */`
      uniform vec4 uPod;
      varying vec3 vP; varying vec3 vD; varying float vY;
      void main() {
        if (vD.z <= 0.0) discard;
        float t = uTime;
        float dark = smoothstep(${BEATS.tetherDark.toFixed(2)}, ${(BEATS.tetherDark + 0.55).toFixed(2)}, t);
        float flick = (t > ${(BEATS.tetherDark - 0.35).toFixed(2)} && dark < 1.0) ? step(0.45, hash11(floor(t * 23.0))) : 1.0;
        float live = (1.0 - dark) * flick;
        float x = abs(vD.x);
        float vis = softDepth(2.0);
        float pulse = smoothstep(0.86, 1.0, fract((vY - t * 78.0) / 31.0));
        float podGlow = exp(-abs(vY - uPod.x) / 6.0) * uPod.z + exp(-abs(vY - uPod.y) / 6.0) * uPod.w;
        vec4 o;
        if (vD.y > 0.5) {
          float prof = 1.0 - smoothstep(0.55, 1.0, x);
          vec3 lit = vec3(2.6, 4.6, 5.6) * (1.0 + pulse * 1.3 + podGlow);
          vec3 dead = vec3(0.07, 0.075, 0.09) + uSunCol * 0.035;
          vec3 c = mix(dead, lit, live);
          float a = prof * vD.z * vis;
          o = vec4(c * a, a);
        } else {
          float prof = pow(1.0 - x, 3.4) * 1.25 + pow(1.0 - x, 12.0) * 0.8;
          vec3 c = vec3(0.10, 0.66, 1.0) * (0.72 + pulse * 0.6 + podGlow * 1.5) * live * prof;
          // the broad glow darkens the sky a touch so the cable reads against bright cloud
          o = vec4(c * vD.z * vis, pow(1.0 - x, 2.0) * 0.20 * live * vD.z * vis);
        }
        float far = smoothstep(150.0, 1500.0, vY);
        o.rgb *= 1.0 - far * 0.45;
        // leave a gap in the cable where a climber sits, so the pod itself shows
        float gap = max((1.0 - smoothstep(5.0, 7.0, abs(vY - uPod.x))) * step(0.1, uPod.z), (1.0 - smoothstep(5.0, 7.0, abs(vY - uPod.y))) * step(0.1, uPod.w));
        o *= 1.0 - gap * (vD.y > 0.5 ? 1.0 : 0.82);
        gl_FragColor = o;
      }`,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 2;
  sceneFx.add(m);
}

// a collar of cloud, wrapped round the cable high above the city
function buildCollar() {
  const mat = shaderMat({
    uniforms: { ...G, uPos: { value: V3(ELEV.x, 63, ELEV.z) } },
    transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      uniform vec3 uPos; varying vec2 vU; varying vec3 vP;
      void main() {
        vec4 mv = viewMatrix * vec4(uPos, 1.0);
        mv.xy += position.xy * vec2(96.0, 24.0);
        mv.z += 6.0;
        vU = position.xy * 2.0;
        vP = uPos;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: GLSL_COMMON + GLSL_DEPTH + /* glsl */`
      varying vec2 vU; varying vec3 vP;
      void main() {
        float t = uTime;
        float on = smoothstep(41.0, 42.6, t) * (1.0 - smoothstep(49.6, 51.8, t));
        if (on <= 0.0) discard;
        vec2 q = vU * vec2(3.2, 1.0);
        float n = texture(uNoise, q * vec2(0.17, 0.33) + vec2(t * 0.055, 0.0)).g * 0.62
                + texture(uNoise, q * vec2(0.55, 1.1) - vec2(t * 0.11, 0.013 * t)).b * 0.38;
        float ring = length(vec2(vU.x * 1.05, (vU.y + 0.12 * (1.0 - vU.x * vU.x)) * 1.5));
        float d = smoothstep(0.40, 0.72, n + 0.30 * (1.0 - ring)) * (1.0 - smoothstep(0.55, 1.0, ring));
        float glow = exp(-vU.x * vU.x * 70.0) + exp(-vU.x * vU.x * 8.0) * 0.28;
        vec3 col = mix(vec3(0.62, 0.52, 0.56), vec3(1.25, 0.98, 0.72), smoothstep(-0.5, 0.6, vU.y - vU.x * 0.6));
        float live = 1.0 - smoothstep(48.7, 49.3, t);
        col += vec3(0.12, 0.95, 1.35) * glow * live;
        float a = min(d * 1.15, 1.0) * on * 0.94 * softDepth(8.0);
        gl_FragColor = vec4(col * a, a);
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  m.frustumCulled = false;
  m.renderOrder = 4;
  sceneFx.add(m);
}

const pods = [];
function buildPods() {
  const mat = structMaterial();
  for (let i = 0; i < BEATS.climbers.length; i++) {
    const b = new Batch('pod');
    b.set({ mat: MAT.STEEL, color: C(0x4a5568) });
    const rings = [];
    for (const [y, r] of [[-3.2, 0.4], [-2.4, 1.35], [-0.8, 1.75], [1.2, 1.7], [2.6, 1.2], [3.4, 0.3]]) rings.push({ y, pts: ngon(0, 0, 14, r) });
    b.loft(rings, { smooth: true });
    b.set({ mat: MAT.ENERGY, color: [0.35, 0.95, 1.1] });
    b.cylinder(0, -0.45, 0, 1.86, 1.86, 0.5, 16);
    b.cylinder(0, 1.5, 0, 1.75, 1.72, 0.3, 16);
    b.set({ mat: MAT.LAMP, color: [1.0, 0.72, 0.3] });
    b.box(0, 0.45, 1.72, 1.4, 0.5, 0.1);
    const mesh = new THREE.Mesh(b.geometry(), mat);
    mesh.visible = false;
    mesh.scale.setScalar(1.9);
    registerMesh(mesh, { shadow: false });
    // soft halo and exhaust streak
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      shaderMat({
        uniforms: { ...G, uPos: { value: V3() }, uA: { value: 0 } },
        transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */`
          uniform vec3 uPos; varying vec2 vU;
          void main() {
            vec4 mv = viewMatrix * vec4(uPos, 1.0);
            mv.xy += position.xy * vec2(21.0, 46.0) - vec2(0.0, 11.0);
            mv.z += 3.0;
            vU = position.xy * vec2(21.0, 46.0) - vec2(0.0, 11.0);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: GLSL_COMMON + GLSL_DEPTH + /* glsl */`
          uniform float uA; varying vec2 vU;
          void main() {
            float rr = length(vU * vec2(1.0, 0.78));
            float halo = exp(-dot(vU, vU) / 60.0) * 0.30 * smoothstep(2.0, 6.5, rr)
              + exp(-vU.y * vU.y / 0.22) * exp(-vU.x * vU.x / 38.0) * smoothstep(2.6, 4.0, abs(vU.x)) * 1.6;
            float trail = vU.y < -5.0 ? exp(-vU.x * vU.x / 0.8) * exp((vU.y + 5.0) / 10.0) : 0.0;
            vec3 c = vec3(0.45, 1.9, 2.5) * (halo * 0.8 + trail * 1.6) * uA * softDepth(4.0);
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    );
    glow.frustumCulled = false;
    glow.renderOrder = 3;
    sceneFx.add(glow);
    pods.push({ mesh, glow });
  }
}
function updatePods(t) {
  const U = tetherUniforms.uPod.value;
  U.set(-100, -100, 0, 0);
  pods.forEach((p, i) => {
    const [t0, t1] = BEATS.climbers[i];
    const k = (t - t0) / (t1 - t0);
    const on = k >= 0 && k <= 1 && t < BEATS.tetherDark;
    const y = ELEV.anchor + 3 + 62 * (0.55 * k + 0.45 * k * k) + 80 * Math.max(0, k - 0.82) / 0.18;
    p.mesh.visible = on;
    p.glow.visible = on;
    if (!on) return;
    p.mesh.position.set(ELEV.x, y, ELEV.z);
    p.mesh.rotation.set(0, t * 2.4 + i, 0);
    p.mesh.updateMatrix();
    p.glow.material.uniforms.uPos.value.set(ELEV.x, y, ELEV.z);
    p.glow.material.uniforms.uA.value = smooth(0, 0.08, k) * (t > 48.35 ? 0.5 : 1);
    if (i === 0) { U.x = y; U.z = 1.6; } else { U.y = y; U.w = 1.6; }
  });
}

/* rivers of the page's own source in glass channels, the visitor's arrow and its warm light */
const Extras = (() => {
  const RIVER_VERT = `
    in vec3 position, aBloom; in vec3 aUv;
    uniform float uGather, uSpin, uShut, uWave;
    uniform vec3 uCentre;
    out vec3 vUv, vW;
    void main(){
      float g = clamp(uGather * 1.35 - aUv.x * 0.35, 0.0, 1.0);
      g = g * g * (3.0 - 2.0 * g);
      float c = cos(uSpin), s = sin(uSpin);
      float k = (1.0 - 0.45 * uShut) * (1.0 + 0.024 * uWave);
      vec3 b = uCentre + vec3((c * aBloom.x - s * aBloom.y) * k, (s * aBloom.x + c * aBloom.y) * k, aBloom.z + uShut * 895.0 + uWave * 26.0);
      vec3 p = mix(position, b, g);
      p.y += sin(3.14159 * g) * 500.0;
      vW = p; vUv = aUv;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`;
  const RIVER_FRAG = `
    in vec3 vUv, vW;
    ${Shade.COMMON}
    uniform sampler2D uCode; uniform float uAmount, uGather;
    void main(){
      float along = vUv.x, across = vUv.y;
      float side = abs(across - 0.5) * 2.0;
      // the source runs as threads of light, smeared by its own speed
      float lane = floor(across * 11.0);
      float speed = 0.021 + 0.012 * fract(lane * 0.37);
      vec2 uv = vec2(along * 2.4 - uTime * speed + lane * 0.173 + vUv.z * 0.41, (lane * 7.0 + vUv.z * 31.0 + fract(across * 11.0) * 0.9) / 97.0);
      vec3 col = vec3(0.0);
      float w = 0.0;
      for (int i = 0; i < 9; i++) {
        float k = 1.0 - float(i) / 9.0;
        col += texture(uCode, uv + vec2(float(i) * 0.0036, 0.0)).rgb * k;
        w += k;
      }
      col = col / w * 3.4;
      vec3 V = normalize(uCamPos - vW);
      vec3 N = vec3(0.0, 1.0, 0.0);
      float F = fresnel(max(dot(N, V), 0.0), 0.05);
      vec3 glass = envColor(reflect(-V, N), 0.05) * (F * 0.9 + 0.03) + vec3(0.018, 0.024, 0.09);
      float rim = exp(-pow((side - 0.9) * 22.0, 2.0)) + 0.35 * exp(-pow((side - 0.72) * 30.0, 2.0));
      // in the flower the channel itself fades, leaving the thread of source
      vec3 c = glass * (1.0 - 0.9 * uGather) + col * (1.0 - smoothstep(0.7, 0.9, side)) * (1.0 + 0.6 * uGather) + vec3(0.25, 0.38, 1.0) * rim * mix(0.7, 0.18, uGather);
      c = applyFog(c, vW);
      float a = (1.0 - smoothstep(0.92, 1.0, side)) * uAmount * smoothstep(0.0, 0.03, along) * mix(smoothstep(1.0, 0.8, along), 1.0, uGather);
      outColor = vec4(c * a * mix(1.0, 0.75, uGather), a * mix(0.9, 0.08, uGather));
    }`;

  function rivers(THREE, dir, shared, codeTex) {
    const paths = [
      [[-160, -8300], [-700, -6700], [-1900, -5200], [-900, -3500], [-1850, -1900], [-1450, -300], [-2500, 1300], [-2300, 3300]],
      [[220, -8300], [900, -6900], [700, -5100], [2050, -3300], [950, -1900], [1800, -200], [1350, 1500], [2500, 3400]],
      [[-60, -8450], [-1600, -7600], [-2900, -6300], [-2600, -4400], [-4100, -2700], [-3700, -600], [-5200, 1400], [-5600, 3200]],
    ];
    const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
    const SEG = 220, ACROSS = 2;
    const pos = [], bloom = [], uv = [], idx = [];
    paths.forEach((pts, r) => {
      const at = u => { const x = u * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)), f = x - i; const g = k => pts[Math.max(0, Math.min(pts.length - 1, k))]; return [cr(g(i - 1)[0], g(i)[0], g(i + 1)[0], g(i + 2)[0], f), cr(g(i - 1)[1], g(i)[1], g(i + 1)[1], g(i + 2)[1], f)]; };
      const base = pos.length / 3;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG, a = at(Math.max(0, u - 0.004)), b = at(Math.min(1, u + 0.004)), p = at(u);
        let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
        const width = (r === 2 ? 190 : 265) * (0.35 + 0.65 * Math.min(1, u * 3));
        for (let j = 0; j <= ACROSS; j++) {
          const v = j / ACROSS, off = (v - 0.5) * width;
          pos.push(p[0] + nx * off, dir.GROUND + 7 + r, p[1] + nz * off);
          // in the flower: three arcs of an outer ring
          const ang = (u + r) / 3 * U.TAU + Math.PI / 2, rad = 1790 + (v - 0.5) * 46 + Math.sin(u * 3 * U.TAU * 4) * 24;
          bloom.push(Math.cos(ang) * rad, Math.sin(ang) * rad, -470);
          uv.push(u, v, r);
        }
      }
      for (let i = 0; i < SEG; i++) for (let j = 0; j < ACROSS; j++) { const a = base + i * (ACROSS + 1) + j, b = a + ACROSS + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aBloom', new THREE.Float32BufferAttribute(bloom, 3));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 3));
    g.setIndex(idx);
    const u = { ...shared, uCode: { value: codeTex }, uAmount: { value: 0 }, uGather: { value: 0 }, uSpin: { value: 0 }, uShut: { value: 0 }, uWave: { value: 0 }, uCentre: { value: new THREE.Vector3(...dir.BLOOM) } };
    return { mesh: GL.mesh(THREE, g, GL.mat(THREE, RIVER_VERT, RIVER_FRAG, u, { ...Shade.premultiplied(THREE), depthWrite: false }), 8), u };
  }

  /* ---------- the arrow ---------- */
  const OUTLINE = [[0, 0], [0, -25.2], [6.1, -19.3], [10, -28.4], [15.1, -26.2], [11.2, -17.3], [19.8, -17.3]];
  function offset(loop, d) {
    const n = loop.length;
    return loop.map((p, i) => {
      const a = loop[(i + n - 1) % n], b = loop[(i + 1) % n];
      const e = (u, v) => { const dx = v[0] - u[0], dy = v[1] - u[1], L = Math.hypot(dx, dy); return [dy / L, -dx / L]; };
      const n1 = e(a, p), n2 = e(p, b);
      let x = n1[0] + n2[0], y = n1[1] + n2[1]; const L = Math.hypot(x, y) || 1; x /= L; y /= L;
      const m = d / Math.max(0.35, x * n1[0] + y * n1[1]);
      return [p[0] + x * m, p[1] + y * m];
    });
  }

  const SOLID_VERT = `
    in vec3 position, normal; uniform mat4 modelMatrix; out vec3 vW, vN;
    void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const SOLID_FRAG = `
    in vec3 vW, vN;
    ${Shade.COMMON}
    uniform vec3 uColor; uniform float uAlpha;
    void main(){
      vec3 N = normalize(vN), V = normalize(uCamPos - vW);
      if (dot(N, V) < 0.0) N = -N;
      vec3 col = uColor * (0.8 + 0.28 * max(dot(N, normalize(vec3(-0.4, 0.7, 0.6))), 0.0));
      col += envColor(reflect(-V, N), 0.05) * fresnel(max(dot(N, V), 0.0), 0.05);
      col += vec3(1.0) * pow(max(dot(reflect(-V, N), normalize(vec3(-0.5, 0.65, 0.57))), 0.0), 60.0) * 0.6;
      col = mix(uColor, col, uLit);
      outColor = vec4(col * uAlpha, uAlpha);
    }`;

  const GLOW_VERT = `
    in vec3 position; uniform vec3 uAt; uniform float uSize; out vec2 vP;
    void main(){
      vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      vP = position.xy * 2.0 - 1.0;
      gl_Position = projectionMatrix * viewMatrix * vec4(uAt + (right * vP.x + up * vP.y) * uSize, 1.0);
    }`;
  const GLOW_FRAG = `
    in vec2 vP; uniform vec3 uColor; uniform float uAmount;
    void main(){
      float r2 = dot(vP, vP);
      float a = max(0.0, exp(-r2 * 4.0) - 0.0183) + 0.35 * exp(-r2 * 30.0);
      outColor = vec4(uColor * a * uAmount, 0.0);
    }`;

  function arrow(THREE, shared) {
    const group = [];
    const mk = (loop, depth, bevel, color, z, order) => {
      const e = Paint.extrude(THREE, [{ outer: loop, holes: [] }], depth, bevel);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(e.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(e.nor, 3));
      g.setIndex(new THREE.BufferAttribute(e.idx, 1));
      g.translate(0, 0, z);
      const u = { ...shared, uColor: { value: new THREE.Vector3(...color) }, uAlpha: { value: 1 } };
      const m = GL.mesh(THREE, g, GL.mat(THREE, SOLID_VERT, SOLID_FRAG, u, { ...Shade.premultiplied(THREE), depthTest: true }), order);
      m.matrixAutoUpdate = false;
      group.push(m);
      return m;
    };
    mk(offset(OUTLINE, 1.9), 3.6, 1.1, [0.006, 0.006, 0.01], 0, 60);
    mk(offset(OUTLINE, -0.35), 3.6, 1.0, [0.92, 0.92, 0.95], 1.35, 61);
    // a soft shadow it casts on the air behind
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const x = c.getContext('2d');
    x.filter = 'blur(5px)'; x.fillStyle = '#000'; x.beginPath();
    offset(OUTLINE, 1.6).forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](40 + p[0] * 2, 30 - p[1] * 2)); x.fill();
    const tex = new THREE.CanvasTexture(c); tex.flipY = false;
    const sg = new THREE.PlaneGeometry(64, 64); sg.translate(32 - 20, -32 + 15, 0);
    const su = { uMap: { value: tex }, uAlpha: { value: 0.3 } };
    const shadow = GL.mesh(THREE, sg, GL.mat(THREE, `in vec3 position; in vec2 uv; uniform mat4 modelMatrix; out vec2 vUv; void main(){ vUv = vec2(uv.x, 1.0 - uv.y); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
      `in vec2 vUv; uniform sampler2D uMap; uniform float uAlpha; void main(){ float a = texture(uMap, vUv).a * uAlpha; outColor = vec4(0.0, 0.0, 0.0, a); }`, su, { ...Shade.premultiplied(THREE), depthTest: false, depthWrite: false }), 59);
    shadow.matrixAutoUpdate = false;
    return { meshes: group, shadow, shadowU: su };
  }

  function glow(THREE, color, order) {
    const u = { uAt: { value: new THREE.Vector3() }, uSize: { value: 1 }, uColor: { value: new THREE.Vector3(...color) }, uAmount: { value: 0 } };
    return { mesh: GL.mesh(THREE, GL.grid(THREE, 1, 1, false), GL.mat(THREE, GLOW_VERT, GLOW_FRAG, u, { ...Shade.additive(THREE), depthTest: false }), order), u };
  }

  function create(core, dir, shared, sheets, story) {
    const { THREE } = core;
    const river = rivers(THREE, dir, shared, sheets.code.texture);
    const ptr = arrow(THREE, shared);
    const warm = glow(THREE, U.hexLin('#ffb938'), 55), notice = glow(THREE, U.hexLin('#ff7a59'), 44), heart = glow(THREE, U.hexLin('#ffd9a0'), 43);
    const K = dir.K;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), tilt = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), r = new THREE.Vector3(), up = new THREE.Vector3();
    tilt.setFromEuler(new THREE.Euler(-0.28, -0.42, 0.05));
    const lean = new THREE.Quaternion();

    // a point in front of the eye that appears at viewport pixel (x, y)
    function onRay(camera, x, y, dist, out) {
      const th = Math.tan(camera.fov * Math.PI / 360);
      out.set((x / (V.w / 2) - 1) * th * (V.w / V.h), -(y / (V.h / 2) - 1) * th, -1).multiplyScalar(dist);
      return out.applyQuaternion(camera.quaternion).add(camera.position);
    }

    function update(t, st, camera) {
      const T = K;
      river.u.uAmount.value = U.smooth(T.tOut + 4.0, T.tOut + 8.5, t) * (1 - U.smooth(T.home0, T.home0 + 1.4, t));
      river.u.uGather.value = U.smooth(T.gather0 + 0.3, T.gather0 + 3.4, t);
      river.u.uSpin.value = dir.spinAt(1790, t);
      river.u.uShut.value = 1 - dir.openAt(1790, t);
      river.u.uWave.value = dir.waveAt(1790, t);
      river.mesh.visible = river.u.uAmount.value > 0.001;

      const c = story.cursorAt(t);
      const on = c.present ? 1 : 0;
      const dist = 560;
      const px = 2 * dist * Math.tan(camera.fov * Math.PI / 360) / V.h;       // world units per screen pixel
      onRay(camera, c.x, c.y, dist, p);
      // flat while it is still the page's own arrow, turned into the light as depth arrives
      q.copy(camera.quaternion).multiply(lean.identity().slerp(tilt, st.lit));
      const k = px * (1 - 0.1 * c.press) * (1 + 0.08 * st.lit);
      s.set(k, k, k);
      m.compose(p, q, s);
      for (const mesh of ptr.meshes) { mesh.matrix.copy(m); mesh.matrixWorld.copy(m); mesh.visible = on > 0; }
      r.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      p.addScaledVector(r, 7 * px * st.lit).addScaledVector(up, -10 * px * st.lit);
      m.compose(p, camera.quaternion, s);
      ptr.shadow.matrix.copy(m); ptr.shadow.matrixWorld.copy(m); ptr.shadow.visible = on > 0;
      ptr.shadowU.uAlpha.value = 0.34 * st.lit;

      onRay(camera, c.x + 6, c.y + 10, dist + 4, warm.u.uAt.value);
      warm.u.uSize.value = 120 * px;
      warm.u.uAmount.value = on * st.cine * 0.36;
      warm.mesh.visible = warm.u.uAmount.value > 0.001;

      const ax = story.at(story.trace.att, t, 3, 0), ay = story.at(story.trace.att, t, 3, 1), ai = story.at(story.trace.att, t, 3, 2);
      onRay(camera, U.clamp(ax, 0, V.w), U.clamp(ay, 0, V.h), dist + 10, notice.u.uAt.value);
      notice.u.uSize.value = 330 * px;
      notice.u.uAmount.value = on * ai * st.cine * 0.13;
      notice.mesh.visible = notice.u.uAmount.value > 0.001;

      // the heart of the flower
      heart.u.uAt.value.set(dir.BLOOM[0], dir.BLOOM[1], dir.BLOOM[2] + 220);
      heart.u.uSize.value = 760;
      heart.u.uAmount.value = U.smooth(T.gather0 + 1.0, T.gather1 + 0.6, t) * (1 - U.smooth(T.home0, T.home0 + 1.0, t)) * (0.34 + 0.05 * Math.sin(t * 2.2));
      heart.mesh.visible = heart.u.uAmount.value > 0.001;
    }
    return { meshes: [river.mesh, ...ptr.meshes, ptr.shadow, warm.mesh, notice.mesh, heart.mesh], river: river.mesh, update, onRay };
  }
  return { create };
})();

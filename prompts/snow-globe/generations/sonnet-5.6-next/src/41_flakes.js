// ── drawing the snow: soft sorted impostors, each oriented by its own tumble ─
function flakeAtlas() {
  const rnd = mulberry32(5150);
  return canvasTex(640, 512, (g) => {
    for (let k = 0; k < 20; k++) {
      const cx = (k % 5) * 128 + 64, cy = Math.floor(k / 5) * 128 + 64;
      g.save(); g.translate(cx, cy);
      if (k < 11) {
        // irregular crumbs, like real snow-globe flakes
        const n = 7 + Math.floor(rnd() * 5);
        const pts = [];
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU, r = 30 + rnd() * 22; pts.push([Math.cos(a) * r * (k % 3 === 0 ? 1.12 : 1), Math.sin(a) * r * (k % 3 === 0 ? 0.74 : 1)]); }
        g.shadowColor = 'rgba(255,255,255,0.9)'; g.shadowBlur = 9;
        g.fillStyle = 'rgba(255,255,255,0.96)';
        g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill();
        g.shadowBlur = 0;
        for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(190,205,230,${0.2 + rnd() * 0.3})`; g.beginPath(); g.arc((rnd() - 0.5) * 50, (rnd() - 0.5) * 50, 3 + rnd() * 8, 0, TAU); g.fill(); }
      } else if (k < 16) {
        // six-armed crystals
        const gr = g.createRadialGradient(0, 0, 4, 0, 0, 44); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.42)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 44, 0, TAU); g.fill();
        g.strokeStyle = '#fff'; g.lineCap = 'round';
        for (let a = 0; a < 6; a++) {
          g.save(); g.rotate((a / 6) * TAU);
          g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(54, 0); g.stroke();
          g.lineWidth = 5.5;
          for (const s of [18 + (k % 3) * 4, 34 + (k % 2) * 4]) { g.beginPath(); g.moveTo(s, 0); g.lineTo(s + 11, 12); g.moveTo(s, 0); g.lineTo(s + 11, -12); g.stroke(); }
          g.restore();
        }
      } else {
        // glitter: crisp little polygons
        const n = [6, 4, 6, 5][k - 16];
        g.fillStyle = '#fff'; g.beginPath();
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.3, r = 50; i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.closePath(); g.fill();
      }
      g.restore();
    }
  }, { srgb: false });
}

class FlakeRenderer {
  constructor(sim) {
    this.sim = sim;
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(NP * 4), 4);
    this.aNrm = new THREE.InstancedBufferAttribute(new Float32Array(NP * 4), 4);
    this.aMeta = new THREE.InstancedBufferAttribute(new Float32Array(NP * 3), 3);
    for (const a of [this.aPos, this.aNrm, this.aMeta]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', this.aPos); geo.setAttribute('iNrm', this.aNrm); geo.setAttribute('iMeta', this.aMeta);
    geo.instanceCount = NP;
    const NL = 8;
    this.uniforms = Object.assign({
      uMap: { value: flakeAtlas() }, uGlobe: { value: new THREE.Matrix4() }, uViewH: { value: 1000 },
      uPL: { value: Array.from({ length: NL }, () => new THREE.Vector4()) },
      uPLc: { value: Array.from({ length: NL }, () => new THREE.Color(0, 0, 0)) },
      uKeyDir: { value: V3(-0.74, 0.6, 0.42).normalize() }, uKeyCol: { value: new THREE.Color(0.86, 0.80, 0.74) },
      uMoonDir: { value: V3(0.62, 0.55, -0.56).normalize() }, uMoonCol: { value: new THREE.Color(0.32, 0.5, 0.95) },
      uFireDir: { value: V3(-0.92, 0.12, 0.35).normalize() }, uFireCol: { value: new THREE.Color(1.0, 0.45, 0.16) },
    }, WARP);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: GLSL_WARP + /* glsl */`
        #define NL ${NL}
        attribute vec4 iPos;   // xyz, size
        attribute vec4 iNrm;   // xyz, shade
        attribute vec3 iMeta;  // shape, in-plane rotation, resting
        uniform mat4 uGlobe; uniform float uViewH;
        uniform vec4 uPL[NL]; uniform vec3 uPLc[NL];
        uniform vec3 uKeyDir, uKeyCol, uMoonDir, uMoonCol, uFireDir, uFireCol;
        varying vec2 vUv; varying vec3 vCol; varying vec3 vGlint; varying float vAlpha; varying float vGl;
        float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
        void main() {
          float shape = iMeta.x;
          bool glit = shape > 15.5;
          vec3 c = (uGlobe * vec4(iPos.xyz, 1.0)).xyz;
          vec3 n = normalize(mat3(uGlobe) * iNrm.xyz);
          vec3 V = normalize(uWarpCam - c);
          float ndv = dot(n, V);
          if (ndv < 0.0) { n = -n; ndv = -ndv; }
          vec3 a1 = cross(V, n);
          float al = length(a1);
          a1 = al > 1e-4 ? a1 / al : normalize(cross(V, vec3(0.0, 1.0, 0.0)));
          vec3 a2 = cross(V, a1);
          float squash = max(ndv, glit ? 0.22 : mix(0.46, 0.2, iMeta.z));
          float size = iPos.w * (glit ? 1.0 : mix(1.08, 0.86, iMeta.z));
          // keep sub-pixel flakes stable by widening and fading them
          float pxPerUnit = uViewH * projectionMatrix[1][1] * 0.5 / length(uWarpCam - c) * 1.25;
          float minR = 1.15 / pxPerUnit;
          float grow = max(1.0, minR / size);
          size *= grow;
          vAlpha = (glit ? 1.0 : 0.94) / grow;
          vec3 offs = (a1 * position.x + a2 * position.y * squash) * size * 1.2;
          float cr = cos(iMeta.y), sr = sin(iMeta.y);
          vec2 q = mat2(cr, sr, -sr, cr) * position.xy;
          q = clamp(q, -1.0, 1.0) * 0.5 + 0.5;
          vec2 cell = vec2(mod(shape, 5.0), floor(shape / 5.0));
          vUv = vec2((cell.x + q.x) / 5.0, 1.0 - (cell.y + 1.0 - q.y) / 4.0);

          // lighting: flakes are thin and translucent, so both faces collect light
          float shade = iNrm.w;
          vec3 Rf = reflect(-V, n);
          vec3 diff = mix(vec3(0.17, 0.13, 0.12), vec3(0.27, 0.34, 0.52), n.y * 0.5 + 0.5) * (0.45 + 0.55 * shade);
          diff += uKeyCol * (0.28 + 0.52 * abs(dot(n, uKeyDir))) * shade;
          float back = pow(max(dot(-V, uMoonDir), 0.0), 3.0);
          diff += uMoonCol * (0.14 + 0.34 * abs(dot(n, uMoonDir)) + back * 0.8) * (0.4 + 0.6 * shade);
          diff += uFireCol * (0.05 + 0.2 * abs(dot(n, uFireDir))) * shade;
          float spec = 0.0; vec3 specC = vec3(0.0);
          for (int i = 0; i < NL; i++) {
            vec3 L = uPL[i].xyz - c;
            float d = length(L); L /= max(d, 1e-4);
            float fall = clamp(1.0 - d / uPL[i].w, 0.0, 1.0);
            float att = fall * fall / (0.18 + d * d * 38.0);
            diff += uPLc[i] * att * (0.4 + 0.6 * abs(dot(n, L)));
            specC += uPLc[i] * att * pow(max(dot(Rf, L), 0.0), 18.0) * 2.2;
          }
          spec = pow(max(dot(Rf, uKeyDir), 0.0), 46.0) * 1.5 + pow(max(dot(Rf, uMoonDir), 0.0), 60.0) * 1.1;
          if (glit) {
            float k = floor(h1(float(gl_InstanceID) * 0.37 + iMeta.y) * 4.0);
            float id = fract(iMeta.y * 3.17);
            vec3 tint = id < 0.4 ? vec3(1.0, 0.76, 0.34) : id < 0.68 ? vec3(0.82, 0.88, 1.0) : id < 0.84 ? vec3(1.0, 0.5, 0.42) : vec3(0.45, 0.82, 1.0);
            float g = pow(max(dot(Rf, uKeyDir), 0.0), 38.0) * 9.0 + pow(max(dot(Rf, uMoonDir), 0.0), 38.0) * 5.0
                    + pow(max(dot(Rf, uFireDir), 0.0), 26.0) * 6.0 + pow(max(dot(Rf, normalize(vec3(0.55, 0.45, 0.7))), 0.0), 55.0) * 14.0
                    + pow(max(dot(Rf, normalize(vec3(-0.35, 0.75, 0.55))), 0.0), 70.0) * 14.0
                    + pow(max(dot(Rf, normalize(vec3(0.1, -0.25, 0.96))), 0.0), 90.0) * 12.0;
            vCol = mix(tint, vec3(0.9, 0.93, 1.0), 0.62 * iMeta.z) * (diff * mix(0.38, 0.55, iMeta.z) + 0.05 + 0.5 * pow(max(dot(Rf, uKeyDir), 0.0), 5.0) * (1.0 - 0.7 * iMeta.z));
            vGlint = tint * g * (0.35 + 0.65 * shade) * 1.55 + specC * tint * 2.2;
            vGl = 1.0;
            offs *= mix(1.0, 0.78, iMeta.z);
          } else {
            vec3 albedo = vec3(0.9, 0.935, 1.0) * (0.93 + 0.12 * h1(iMeta.y * 7.0));
            vCol = albedo * diff * 0.79;
            vGlint = (vec3(0.9, 0.94, 1.0) * spec * shade + specC) * 0.7;
            vGl = 0.0;
          }
          vec3 wc = sgWarp(c);
          vec3 ray = normalize(wc - uWarpCam);
          float impact = length(cross(uWarpCtr - uWarpCam, ray));
          vAlpha *= 1.0 - 0.68 * smoothstep(0.835, 0.905, impact);
          vec4 mv = viewMatrix * vec4(wc, 1.0);
          mv.xyz += mat3(viewMatrix) * offs;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uMap;
        varying vec2 vUv; varying vec3 vCol; varying vec3 vGlint; varying float vAlpha; varying float vGl;
        void main() {
          vec4 t = texture2D(uMap, vUv);
          float a = t.a * vAlpha;
          if (a < 0.03) discard;
          vec3 col = (vCol * mix(0.8 + 0.2 * t.r, 1.0, vGl) + vGlint) * a;
          gl_FragColor = vec4(col, a);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this._keys = new Uint16Array(NP);
    this._count = new Uint32Array(1025);
    this._order = new Uint32Array(NP);
  }

  // camLocal: camera position in globe coordinates; sorts back-to-front and uploads
  update(camLocal) {
    const s = this.sim, pos = s.pos;
    const keys = this._keys, count = this._count, order = this._order;
    const cl = Math.hypot(camLocal.x, camLocal.y, camLocal.z);
    const dx = camLocal.x / cl, dy = camLocal.y / cl, dz = camLocal.z / cl;
    count.fill(0);
    for (let i = 0; i < NP; i++) {
      const d = pos[i * 3] * dx + pos[i * 3 + 1] * dy + pos[i * 3 + 2] * dz; // larger = nearer
      let k = ((d + 1.05) * 487) | 0;
      k = k < 0 ? 0 : k > 1023 ? 1023 : k;
      keys[i] = k; count[k + 1]++;
    }
    for (let k = 1; k <= 1024; k++) count[k] += count[k - 1];
    for (let i = 0; i < NP; i++) order[count[keys[i]]++] = i;
    const P = this.aPos.array, N = this.aNrm.array, M = this.aMeta.array;
    for (let j = 0; j < NP; j++) {
      const i = order[j], o = i * 3, q = j * 4;
      P[q] = pos[o]; P[q + 1] = pos[o + 1]; P[q + 2] = pos[o + 2]; P[q + 3] = s.size[i];
      const since = s.time - s.since[i];
      const blend = s.state[i] === 1 ? Math.min(1, since / 0.28) : Math.max(0, 1 - since / 0.22);
      if (blend >= 1) {
        N[q] = s.nrm[o]; N[q + 1] = s.nrm[o + 1]; N[q + 2] = s.nrm[o + 2];
      } else {
        const a = s.ang[i], c = Math.cos(a), sn = Math.sin(a), tilt = 0.55 * Math.sin(a * 0.61 + i);
        const free = 1 - blend;
        N[q] = (s.n0[o] * c + s.n1[o] * sn + s.axis[o] * tilt) * free + s.nrm[o] * blend;
        N[q + 1] = (s.n0[o + 1] * c + s.n1[o + 1] * sn + s.axis[o + 1] * tilt) * free + s.nrm[o + 1] * blend;
        N[q + 2] = (s.n0[o + 2] * c + s.n1[o + 2] * sn + s.axis[o + 2] * tilt) * free + s.nrm[o + 2] * blend;
      }
      N[q + 3] = s.shade[i];
      M[j * 3] = s.shape[i];
      M[j * 3 + 1] = s.rot[i] + s.ang[i] * 0.27;
      M[j * 3 + 2] = blend;
    }
    this.aPos.needsUpdate = this.aNrm.needsUpdate = this.aMeta.needsUpdate = true;
  }
}

// ── air bubble: total internal reflection gives it a silvery rim ─────────────
function makeBubbleMaterial(envCube) {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({ uEnv: { value: envCube } }, WARP),
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: GLSL_WARP + /* glsl */`
      varying vec3 vN; varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * vec4(sgWarp(w.xyz), 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform samplerCube uEnv; uniform vec3 uWarpCam;
      varying vec3 vN; varying vec3 vW;
      float spot(vec3 r, vec3 d, float p) { return pow(max(dot(r, normalize(d)), 0.0), p); }
      void main() {
        vec3 N = normalize(vN), V = normalize(uWarpCam - vW);
        float c = clamp(dot(N, V), 0.0, 1.0);
        float s = sqrt(1.0 - c * c);
        // water → air: everything past the critical angle (48.6°) reflects totally
        float tir = smoothstep(0.64, 0.80, s);
        vec3 R = reflect(-V, N);
        vec3 env = textureCube(uEnv, vec3(-R.x, R.y, R.z)).rgb;
        vec3 rim = env * 1.3 + vec3(0.34, 0.46, 0.66) * (0.35 + 0.65 * smoothstep(-0.4, 0.9, -N.y));
        rim += vec3(1.0, 0.7, 0.4) * smoothstep(0.2, 1.0, -N.y) * 0.5;
        float darkRing = smoothstep(0.80, 0.9, s) * (1.0 - smoothstep(0.93, 0.985, s));
        vec3 col = rim * tir * (1.0 - darkRing * 0.82);
        float a = tir * 0.9 + 0.035;
        vec3 glint = vec3(1.0, 0.97, 0.92) * (spot(R, vec3(-0.5, 0.75, 0.5), 150.0) * 9.0 + spot(R, vec3(0.7, 0.2, 0.6), 400.0) * 5.0 + spot(-R, vec3(-0.45, 0.7, 0.5), 60.0) * 1.2)
                   + vec3(1.0, 0.55, 0.2) * spot(R, vec3(-0.9, 0.0, 0.3), 90.0) * 3.0;
        float edge = smoothstep(0.995, 0.93, s);
        gl_FragColor = vec4((col + glint) * mix(0.6, 1.0, edge), a * mix(0.5, 1.0, edge));
      }`,
  });
}

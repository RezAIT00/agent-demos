// ============================================================================
// Light threads. While time races toward real speed, every lantern row of the
// ribbon city draws a line, as it would on a long exposure.
// ============================================================================
MODULES.push({
  name: 'stringing light along the streets',
  build(stage) {
    const S0 = -3840, S1 = 7680, STEP = 24, n = Math.round((S1 - S0) / STEP) + 1;
    const rnd = U.rng(90217);
    const pos = [], tan = [], side = [], arc = [], col = [], idx = [];
    const P = new THREE.Vector3(), Q = new THREE.Vector3();
    for (let j = -1; j <= 15; j++) {
      // [edge (0 = rim over groove j, 1 = rim over groove j-1, 2 = spine), inset, height, strength]
      const rows = [[0, 1.0, 1.2, 1.0], [1, 1.0, 1.2, 1.0], [0, 7.4, 3.1, 0.55], [1, 7.4, 3.1, 0.55], [2, 0, 5.0, 0.4], [0, 21.5, 6.0, 0.35]];
      for (const [edge, inset, y, strength] of rows) {
        const roll = rnd(), hue = rnd();
        const c = hue > 0.9 ? [1.0, 0.16, 0.06] : hue > 0.82 ? [0.55, 0.66, 0.9] : [1.0, 0.40 + 0.28 * rnd(), 0.09 + 0.2 * rnd()];
        const k = strength * (0.45 + 1.1 * roll * roll);
        const base = pos.length / 3;
        for (let i = 0; i < n; i++) {
          const s = S0 + i * STEP, a = s / World.r0, [rimOut, rimIn] = World.land(j, a);
          if (rimIn - rimOut < 2 * inset + 4) { /* narrow land: rows crowd toward the middle */ }
          const w = rimIn - rimOut;
          const cc = edge === 2 ? rimOut + w * 0.5 : edge === 0 ? rimOut + Math.min(inset, w * 0.46) : rimIn - Math.min(inset, w * 0.46);
          World.sc(s, cc, y, P);
          World.sc(s + 8, cc, y, Q).sub(P).normalize();
          for (const sd of [-1, 1]) {
            pos.push(P.x, P.y, P.z); tan.push(Q.x, Q.y, Q.z); side.push(sd); arc.push(s + j * 5231.7 + inset * 97);
            col.push(c[0] * k, c[1] * k, c[2] * k);
          }
          if (i) { const v = base + i * 2; idx.push(v - 2, v - 1, v, v, v - 1, v + 1); }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aTan', new THREE.Float32BufferAttribute(tan, 3));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
    g.setAttribute('aS', new THREE.Float32BufferAttribute(arc, 1));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { tD: { value: null }, uRes: { value: new THREE.Vector2() }, uK: { value: 0 } },
      vertexShader: /* glsl */`
        attribute vec3 aTan, aCol; attribute float aSide, aS;
        uniform vec2 uRes;
        varying vec3 vC; varying float vV, vS, vDist;
        void main(){
          vec4 wp = modelMatrix*vec4(position, 1.0);
          vec4 mv = viewMatrix*wp;
          vec4 mv2 = viewMatrix*vec4(wp.xyz + mat3(modelMatrix)*aTan*4.0, 1.0);
          vec4 c0 = projectionMatrix*mv, c1 = projectionMatrix*mv2;
          if(c0.w <= 1.0 || c1.w <= 1.0){ gl_Position = vec4(2.0,2.0,2.0,1.0); vC = vec3(0.0); return; }
          vec2 d = c1.xy/c1.w*uRes*0.5 - c0.xy/c0.w*uRes*0.5;
          vec2 nrm = normalize(vec2(-d.y, d.x) + 1e-6);
          float dist = length(mv.xyz);
          float px = dist*2.0/(projectionMatrix[1][1]*uRes.y);     // one buffer pixel here
          float halfW = 1.5;                                      // metres of glowing street
          float hp = max(halfW/px, 1.6);
          c0.xy += nrm*aSide*hp*2.0/uRes*c0.w;
          gl_Position = c0;
          float energy = min(1.0, (halfW/px)/hp);
          vC = aCol*pow(energy, 0.55)*exp(-dist/60000.0)*smoothstep(60.0, 420.0, dist);
          vV = aSide; vS = aS; vDist = dist;
        }`,
      fragmentShader: /* glsl */`
        precision highp float; precision highp sampler2D;
        uniform sampler2D tD; uniform vec2 uRes; uniform float uK;
        varying vec3 vC; varying float vV, vS, vDist;
        layout(location=0) out vec4 oC;
        float h1(float x){ return fract(sin(x*12.9898)*43758.5453); }
        float n1(float x){ float i = floor(x), f = x - i; f = f*f*(3.0-2.0*f); return mix(h1(i), h1(i+1.0), f); }
        void main(){
          float d = texture(tD, gl_FragCoord.xy/uRes).r;
          float soft = d <= 0.0 ? 1.0 : clamp((d - vDist + 6.0 + vDist*0.004)/(4.0 + vDist*0.003), 0.0, 1.0);
          if(soft <= 0.0) discard;
          float across = exp(-vV*vV*4.5);
          float flow = 0.18 + 1.6*pow(n1(vS*0.0046), 2.0) + 0.5*n1(vS*0.019);
          oC = vec4(vC*across*flow*soft*uK, 0.0);
        }`,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    stage.fwdRec.add(mesh);
    stage.world.fwdMats.push(mat);
    stage.parts.push({
      update(t, cam, info) {
        const k = info.look.trails;
        mat.uniforms.uK.value = k;
        mesh.visible = k > 0.003;
      },
    });
  },
});

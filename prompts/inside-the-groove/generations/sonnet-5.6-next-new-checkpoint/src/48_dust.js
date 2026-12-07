// ============================================================================
// Dust at 1,000,000 : 1. The boulders the stylus strikes are exactly the grains
// cut into the playback signal (Rec.GRAINS): each bursts on the frame of the
// click you hear. Also: grit on the walls and streets, motes in the air, cotton
// fibres, a 70 m hair, quarries, and the oil lake of an old fingerprint.
// ============================================================================
const Dust = (() => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const P = new THREE.Vector3();

  // a lumpy grain: an icosphere pushed about by a few random planes and noise
  function rock(seed, detail) {
    const r = U.rng(seed);
    const g = new THREE.IcosahedronGeometry(1, detail);
    const pos = g.attributes.position;
    const cuts = Array.from({ length: 9 }, () => ({ n: V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), d: 0.62 + r() * 0.35 }));
    const f = [1.7 + r(), 3.1 + r(), 5.3 + r()];
    const v = V(0, 0, 0);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      let k = 1 + 0.16 * Math.sin(v.x * f[0] * 3 + 1) * Math.sin(v.y * f[1] * 2) + 0.09 * Math.sin(v.z * f[2] * 4 + v.x * 7);
      v.multiplyScalar(k);
      for (const c of cuts) { const h = v.dot(c.n) - c.d; if (h > 0) v.addScaledVector(c.n, -h); }
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }
  const STONE = { c: [0.20, 0.165, 0.125], r: 0.62, t: 2 };
  const STONE2 = { c: [0.30, 0.27, 0.23], r: 0.4, t: 2 };
  const STONE3 = { c: [0.10, 0.075, 0.055], r: 0.75, t: 2 };
  const rockMesh = (seed, detail, mat) => {
    const g = new GB(), geo = rock(seed, detail);
    g.add(geo, new THREE.Matrix4(), mat);
    geo.dispose();
    return g.build();
  };

  // ----------------------------------------------------------- struck boulders
  function strikes(stage, puffs) {
    const decl = /* glsl */`
      attribute vec3 aFrag, aVel;
      uniform float uHit;
    `;
    const anim = /* glsl */`
      float dt = uTime - uHit;
      if(dt > 0.0){
        float T = 1.35;
        float k = T*(1.0 - exp(-dt/T));
        vec3 q = p - aFrag;
        vec3 ax = normalize(cross(aVel, vec3(0.31, 0.87, 0.38)) + 1e-4);
        float a = k*(1.5 + fract(aFrag.x*3.7)*4.0);
        q = q*cos(a) + cross(ax, q)*sin(a) + ax*dot(ax, q)*(1.0 - cos(a));
        n = n*cos(a) + cross(ax, n)*sin(a) + ax*dot(ax, n)*(1.0 - cos(a));
        p = aFrag + q*(1.0 - 0.35*smoothstep(0.5, 6.0, dt)) + aVel*k + vec3(0.0, -0.45*dt*dt/(1.0 + dt*0.35), 0.0);
      }
    `;
    const geos = [rock(5, 1), rock(6, 1), rock(7, 1)];
    let seed = 300;
    for (const gr of Rec.GRAINS) {
      if (gr.tag === 'song') continue;
      const hit = TM.tOfG(gr.g);
      const r = U.rng(seed++);
      const n = World.needleAtG(gr.g);
      const side = gr.wall === 1 ? 1 : -1;                       // outer wall carries the right channel
      const centre = World.pos(n.a, World.r0, 0, V(0, 0, 0));
      const rad = V(Math.sin(n.a), 0, Math.cos(n.a)), tan = V(Math.cos(n.a), 0, -Math.sin(n.a));
      const R = gr.size * 0.5;
      const base = n.radius - World.r0 + n.u;
      // seated on the wall where the tip rides, just ahead of the contact point
      const at = World.sc(n.s + 13 + R * 0.5, base + side * (13.5 - R * 0.62), -13.5 + R * 0.55, V(0, 0, 0));
      const p = [], nor = [], col = [], am = [], id = [], frag = [], vel = [];
      const parts = gr.tag === 'ramp' ? 24 : 70;
      for (let i = 0; i < parts; i++) {
        const dir = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
        const rr = i === 0 ? 0 : Math.cbrt(r()) * R * 0.78;
        const fc = dir.clone().multiplyScalar(rr);
        const sz = i === 0 ? R * 0.72 : R * (0.12 + 0.34 * r() * r() + (i < 8 ? 0.16 : 0));
        const geo = geos[i % 3].index ? geos[i % 3].toNonIndexed() : geos[i % 3];
        const m = new THREE.Matrix4().compose(fc, new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), V(sz, sz, sz));
        const nm = new THREE.Matrix3().getNormalMatrix(m);
        // burst away from the stylus: up, outward from the wall, and forward
        const out = dir.clone().multiplyScalar(0.8 + r())
          .addScaledVector(tan, 0.9 + r() * 1.4)
          .addScaledVector(rad, -side * (0.2 + r() * 0.8))
          .add(V(0, 0.7 + r() * 1.5, 0))
          .multiplyScalar((9 + 20 * r() * (i === 0 ? 0.3 : 1)) * (gr.tag === 'passing' ? 2.2 : 1));
        const shade = r() < 0.2 ? STONE2 : r() < 0.5 ? STONE3 : STONE;
        const a = geo.attributes.position, b = geo.attributes.normal, v = V(0, 0, 0), w = V(0, 0, 0);
        for (let k = 0; k < a.count; k++) {
          v.fromBufferAttribute(a, k).applyMatrix4(m);
          w.fromBufferAttribute(b, k).applyMatrix3(nm).normalize();
          p.push(v.x, v.y, v.z); nor.push(w.x, w.y, w.z); col.push(...shade.c); am.push(shade.r, 0, 0, shade.t); id.push(0);
          frag.push(fc.x, fc.y, fc.z); vel.push(out.x, out.y, out.z);
        }
      }
      const g = new THREE.BufferGeometry();
      const F = (arr, k) => new THREE.Float32BufferAttribute(arr, k);
      g.setAttribute('position', F(p, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('color', F(col, 3));
      g.setAttribute('aMat', F(am, 4)); g.setAttribute('aId', F(id, 1)); g.setAttribute('aFrag', F(frag, 3)); g.setAttribute('aVel', F(vel, 3));
      g.computeBoundingSphere();
      g.boundingSphere.radius += 90;
      const mat = objectMaterial({ decl, anim, uniforms: { uHit: { value: hit } } });
      const mesh = new THREE.Mesh(g, mat);
      mesh.position.copy(at);
      stage.add(mesh, stage.record, { cast: true });
      // the cloud of grit and the first bright chips
      for (let i = 0; i < (gr.tag === 'ramp' ? 20 : 90); i++) {
        const dir = V(r() - 0.5, r() - 0.2, r() - 0.5).normalize().addScaledVector(tan, 0.8).add(V(0, 0.5, 0));
        const chip = i < 26;
        // the first three burst far ahead of the opening lens: throw them wider
        const far = gr.tag === 'passing' ? 2.4 : 1;
        puffs.add(at.x + dir.x * R * 0.3, at.y + dir.y * R * 0.3, at.z + dir.z * R * 0.3,
          dir.x, dir.y, dir.z, (chip ? 22 + 40 * r() : 6 + 18 * r()) * far, hit, (chip ? 0.25 + r() * 0.35 : R * (0.35 + 0.65 * r())) * far, chip ? 1 : 0, r());
      }
    }
  }

  // ------------------------------------------------------------ puffs & motes
  class Puffs {
    constructor() { this.a = []; this.b = []; this.c = []; }
    add(x, y, z, vx, vy, vz, speed, hit, size, kind, seed) { this.a.push(x, y, z, hit); this.b.push(vx * speed, vy * speed, vz * speed, size); this.c.push(kind, seed); }
    build() {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(this.a), 4));
      g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(this.b), 4));
      g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(this.c), 2));
      g.instanceCount = this.c.length / 2;
      const mat = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms: { tD: { value: null }, uRes: { value: new THREE.Vector2() }, uTime: SHARED.uTime },
        vertexShader: /* glsl */`
          attribute vec4 aA, aB; attribute vec2 aC;
          uniform float uTime;
          varying vec2 vQ; varying vec3 vC; varying float vDist, vSize, vKind, vSeed;
          void main(){
            float dt = uTime - aA.w;
            vQ = position.xy; vKind = aC.x; vSeed = aC.y;
            if(dt <= 0.0 || dt > 9.0){ gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
            float T = aC.x > 0.5 ? 0.8 : 1.1;
            vec3 p = aA.xyz + aB.xyz*T*(1.0 - exp(-dt/T));
            if(aC.x > 0.5) p.y -= 1.2*dt*dt;
            float size = aC.x > 0.5 ? aB.w : aB.w*(0.35 + 1.7*(1.0 - exp(-dt/1.4)));
            vec4 mv = viewMatrix*modelMatrix*vec4(p, 1.0);
            vDist = length(mv.xyz); vSize = size;
            mv.xy += position.xy*size;
            gl_Position = projectionMatrix*mv;
            vC = aC.x > 0.5 ? vec3(4.0, 2.2, 0.8)*exp(-dt/0.5)*step(0.4, fract(dt*(2.0 + aC.y*2.0) + aC.y))
                            : vec3(0.19, 0.125, 0.07)*smoothstep(0.0, 0.07, dt)*exp(-dt/1.9)*(1.0 + 2.4*exp(-dt/0.12));
          }`,
        fragmentShader: /* glsl */`
          precision highp float; precision highp sampler2D;
          uniform sampler2D tD; uniform vec2 uRes;
          varying vec2 vQ; varying vec3 vC; varying float vDist, vSize, vKind, vSeed;
          layout(location=0) out vec4 oC;
          ${GLSL_COMMON}
          void main(){
            float r2 = dot(vQ, vQ);
            if(r2 > 1.0) discard;
            float d = texture(tD, gl_FragCoord.xy/uRes).r;
            float soft = d <= 0.0 ? 1.0 : sat((d - vDist)/(vSize*1.2) + 0.5);
            float a = (1.0 - r2)*(1.0 - r2);
            if(vKind < 0.5) a *= smoothstep(0.18, 0.75, fbm(vQ*2.6 + vSeed*37.0) + 0.1);
            oC = vec4(vC*a*soft, 0.0);
          }`,
        transparent: true, depthTest: false, depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      });
      const mesh = new THREE.Mesh(g, mat);
      mesh.frustumCulled = false;
      return mesh;
    }
  }

  // dust adrift in the lamp light (these hang in the room's air, not on the record)
  function motes() {
    const r = U.rng(8844);
    const N = 14000;
    const a = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const near = i < N * 0.55;
      const x = near ? -900 + 3800 * r() : -6000 + 14000 * r();
      const y = near ? -8 + 190 * r() * r() : 20 + 2400 * r() * r();
      const z = near ? -420 + 700 * r() : -5000 + 8000 * r();
      a.set([x, Math.max(1.5, y), z, near ? 0.025 + 0.12 * r() * r() * r() : 0.25 + 2.2 * r() * r() * r()], i * 4);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4));
    g.instanceCount = N;
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { tD: { value: null }, uRes: { value: new THREE.Vector2() }, uTime: SHARED.uTime, uLamp: SHARED.uLamp, uPix: { value: 0.001 }, uGain: { value: 1 } },
      vertexShader: /* glsl */`
        attribute vec4 aA;
        uniform float uTime, uPix, uGain; uniform vec3 uLamp;
        varying vec2 vQ; varying vec3 vC; varying float vDist, vSize;
        void main(){
          float ph = fract(aA.x*0.1731 + aA.z*0.0917)*6.2831;
          vec3 p = aA.xyz + vec3(sin(uTime*0.11 + ph)*4.0 + uTime*0.35, sin(uTime*0.17 + ph*2.0)*1.6, cos(uTime*0.09 + ph)*3.0);
          vec4 wp = modelMatrix*vec4(p, 1.0);
          vec4 mv = viewMatrix*wp;
          float dist = length(mv.xyz);
          float px = dist*uPix;
          float size = max(aA.w, px*1.3);
          vec3 vd = normalize(wp.xyz - cameraPosition);
          float forward = pow(max(dot(vd, normalize(uLamp - cameraPosition)), 0.0), 8.0);
          float k = min(1.0, aA.w*aA.w/(size*size));
          vC = vec3(1.0, 0.66, 0.36)*(0.035 + 0.5*forward)*pow(k, 0.7)*uGain*smoothstep(2.0, 9.0, dist)*exp(-dist/30000.0)
             *(0.7 + 0.3*sin(uTime*1.7 + ph*3.0));
          vDist = dist; vSize = size; vQ = position.xy;
          mv.xy += position.xy*size;
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */`
        precision highp float; precision highp sampler2D;
        uniform sampler2D tD; uniform vec2 uRes;
        varying vec2 vQ; varying vec3 vC; varying float vDist, vSize;
        layout(location=0) out vec4 oC;
        void main(){
          float r2 = dot(vQ, vQ);
          if(r2 > 1.0) discard;
          float d = texture(tD, gl_FragCoord.xy/uRes).r;
          if(d > 0.0 && d < vDist) discard;
          oC = vec4(vC*(1.0 - r2), 0.0);
        }`,
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    return mesh;
  }

  // --------------------------------------------------------------- big dust ---
  // a human hair: 70 m thick, sheathed in overlapping cuticle scales
  function hair(stage) {
    const pts = [[-2900, 1250], [-1900, 780], [-1050, 520], [-300, 420], [330, 315], [900, 330], [1500, 520], [2200, 960]]
      .map(([s, c]) => World.sc(s, c, 33, V(0, 0, 0)));
    const curve = new THREE.CatmullRomCurve3(pts);
    const len = curve.getLength();
    const g = new THREE.TubeGeometry(curve, 900, 35, 56, false);
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { uLen: { value: len } },
      vertexShader: `varying vec2 vUv; varying vec3 vW, vN, vT;
        void main(){ vUv = uv; vec4 wp = modelMatrix*vec4(position,1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix)*normal);
          vT = normalize(mat3(modelMatrix)*cross(normal, vec3(0.0,1.0,0.0))); gl_Position = projectionMatrix*viewMatrix*wp;
          #ifdef SHADOW_PASS
          vW = (viewMatrix*wp).xyz;
          #endif
        }`,
      fragmentShader: `uniform float uLen; varying vec2 vUv; varying vec3 vW, vN, vT;
        ${GLSL_COMMON}
        ${GBUF_OUT}
        void main(){
          vec3 N = normalize(vN);
          float s = vUv.x*uLen, a = vUv.y*6.2831;
          // overlapping cuticle scales with ragged free edges
          float wob = vnoise(vec2(a*4.0, s*0.05))*11.0 + vnoise(vec2(a*12.0, s*0.2))*5.0 + vnoise(vec2(a*37.0, s*0.5))*1.8;
          float f = fract((s + wob)/12.0);
          float edge = smoothstep(0.84, 0.985, f);
          float lip = smoothstep(0.975, 1.0, f) + smoothstep(0.07, 0.0, f);
          float fp = length(fwidth(vW));
          float k = sat(1.0 - fp*0.12);
          vec3 alb = vec3(0.044, 0.023, 0.012)*(0.6 + 0.9*vnoise(vec2(a*40.0, s*0.03)))*(1.0 - 0.6*edge*k) + vec3(0.055, 0.040, 0.026)*lip*k;
          N = normalize(N + normalize(vT)*(f - 0.55)*0.62*k);
          float rough = 0.34 + 0.2*edge + 0.1*(vnoise(vec2(a*9.0, s*0.4)) - 0.5);
          writeG(alb, rough, N, 0.0, vec3(0.0), 0.0, vW);
        }`,
    });
    mat.userData.shadow = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: mat.vertexShader, fragmentShader: SHADOW_FRAG, uniforms: { uShadowRange: SHADOW_RANGE }, defines: { SHADOW_PASS: 1 }, side: THREE.DoubleSide });
    stage.add(new THREE.Mesh(g, mat), stage.record, { cast: true });
    return curve;
  }

  // an old fingerprint: ridges of skin oil, thin enough to shimmer
  function fingerprint(stage) {
    const cs = -1250, cc = 870, hs = 800, hc = 480;
    const n = 90;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) for (let k = 0; k <= n; k++) {
      const u = (i / n) * 2 - 1, v = (k / n) * 2 - 1;
      World.sc(cs + u * hs, cc + v * hc, 0.14, P);
      pos.push(P.x, P.y, P.z); uv.push(u, v);
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
      const a = i * (n + 1) + k, b = a + n + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 wp = modelMatrix*vec4(position,1.0); vW = wp.xyz; gl_Position = projectionMatrix*viewMatrix*wp; }',
      fragmentShader: `varying vec2 vUv; varying vec3 vW;
        ${GLSL_COMMON}
        ${GBUF_OUT}
        void main(){
          vec2 q = vUv*vec2(1.0, 0.62);
          float edge = length(vUv) + 0.28*(fbm(vUv*3.0) - 0.5);
          if(edge > 0.96) discard;
          vec2 w = q + (vec2(fbm(q*3.0), fbm(q*3.0 + 9.0)) - 0.5)*0.34 + (vec2(fbm(q*9.0 + 3.0), fbm(q*9.0 + 17.0)) - 0.5)*0.07;
          // a whorl: ridges curl about a core and open into loops below it
          vec2 core = w - vec2(0.05, 0.05);
          core.y *= core.y < 0.0 ? 0.55 : 1.35;
          float d = length(core) + 0.07*sin(atan(w.y, w.x) + w.x*3.0) - 0.10*smoothstep(0.25, 0.0, length(w - vec2(-0.45, -0.22)));
          float ridge = sin(d*130.0 + fbm(w*14.0)*9.0);
          float broken = smoothstep(0.30, 0.55, fbm(w*23.0 + 4.0));
          float oil = smoothstep(-0.1, 0.5, ridge)*(0.45 + 0.55*broken)*smoothstep(0.96, 0.7, edge);
          if(oil < 0.04) discard;
          vec3 V = normalize(cameraPosition - vW);
          float thick = 2.2 + 3.5*fbm(w*3.0 + 2.0) + ridge*0.5;
          float path = thick*(1.0 + 0.45*(1.0 - sat(V.y)));
          vec3 film = 0.5 + 0.5*cos(6.2831*(path*vec3(1.0, 1.22, 1.46)));
          vec3 N = normalize(vec3(0.0, 1.0, 0.0) + vec3(cos(d*130.0)*w.x, 0.0, cos(d*130.0)*w.y)*0.06);
          writeG(mix(vec3(0.03, 0.022, 0.014), film*0.30, 0.75)*oil, mix(0.2, 0.045, oil), N, 0.65, vec3(0.0), 0.0, vW);
        }`,
    });
    stage.add(new THREE.Mesh(g, mat), stage.record);
  }

  function build(stage) {
    const r = U.rng(31337);
    const R = (a, b) => a + (b - a) * r();
    const I = City.info;
    const { cA, cB, inset } = I;
    const eS = World.edgeS;
    const puffs = new Puffs();
    strikes(stage, puffs);
    const puffMesh = puffs.build();
    stage.fwdRec.add(puffMesh);
    stage.world.fwdMats.push(puffMesh.material);

    const mote = motes();
    stage.fwdRoot.add(mote);
    stage.world.fwdMats.push(mote.material);
    stage.parts.push({
      update(t, cam, info) {
        if (!cam) return;
        mote.material.uniforms.uPix.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / stage.p.size.y;
        mote.material.uniforms.uGain.value = info.look.motes;
      },
    });

    // ---- grit on the streets and the canyon walls
    const mat = objectMaterial({ tint: true, surf: 'if(type == 2.0){ alb *= 0.22 + 0.5*vTint.x; alb = mix(alb, alb*vec3(0.8,0.9,1.25), step(0.8, vTint.y)); }' });
    const grit = [11, 12, 13].map((k) => new Scatter({ geos: [rockMesh(k, 1, STONE), rockMesh(k, 0, STONE), null], mat, dist: [130, 520, 0], cast: [true, false], cell: 110, keepNear: 150, pad: 10 }));
    const put = (s, c, y, size) => {
      World.sc(s, c, y, P);
      grit[Math.floor(r() * 3)].add(P.x, P.y, P.z, R(0, 6.3), [size, size * R(0.55, 1), size * R(0.7, 1.1)], [r(), r(), r(), r()]);
    };
    // on the lands the camera passes close to
    for (const [s0, s1, lands] of [[560, 900, [0, 1, 2]], [1450, 2350, [0, 1, 2]], [eS - 120, eS + 1700, [1, 2]]]) {
      for (const j of lands) {
        for (let s = s0; s < s1; s += R(0.6, 1.9)) {
          const A = cA(j, s), B = cB(j, s);
          const edge = r() < 0.5;
          const c = edge ? (r() < 0.5 ? A + R(0.3, 8) : B - R(0.3, 8)) : R(A + 1, B - 1);
          put(s, c, 0.05, 0.07 + 0.55 * Math.pow(r(), 4));
          if (r() < 0.01) put(s, c, 0.6, R(1.0, 2.2));
        }
      }
    }
    // clinging to the walls above the contact line, and drifted in the groove bottom
    const wall = (g, side, s, y) => (side > 0 ? cA(g, s) + y : cB(g + 1, s) - y);
    for (const [g, s0, s1] of [[0, 300, 2600], [1, eS - 500, eS + 1750], [1, 1200, eS - 500]]) {
      for (const side of [1, -1]) {
        for (let s = s0; s < s1; s += R(0.7, 2.4)) {
          const y = r() < 0.85 ? -R(0.8, 8.5) : -R(21.0, 24.5);
          put(s, wall(g, side, s, y) - side * 0.12, y, 0.05 + 0.42 * Math.pow(r(), 5) + (r() < 0.006 ? R(0.8, 1.6) : 0));
        }
      }
    }
    for (const s of grit) { s.finalize(stage, stage.record); stage.scatters.push(s); }

    // ---- boulders and quarries on the outer plain
    const boulders = [21, 22, 23, 24].map((k) => rockMesh(k, 4, k % 2 ? STONE : STONE3));
    const big = (s, c, size, y = null) => {
      const m = new THREE.Mesh(boulders[Math.floor(r() * 4)], mat);
      World.sc(s, c, y ?? size * 0.55, m.position);
      m.scale.set(size, size * R(0.6, 0.85), size * R(0.75, 1));
      m.rotation.y = R(0, 6.3);
      stage.add(m, stage.record, { cast: true });
    };
    const scaffold = new GB();
    const M = Kit.M;
    for (const q of I.quarries) {
      big(q.s, q.c, q.r);
      const n = 12;
      const ring = q.r * 1.16, top = q.r * 1.2;
      for (let i = 0; i < n * 0.6; i++) {
        const a = (i / n) * 6.283 + 2.2, b = ((i + 1) / n) * 6.283 + 2.2;
        const at = (th, y) => World.sc(q.s + Math.cos(th) * ring, q.c + Math.sin(th) * ring, y, V(0, 0, 0));
        scaffold.beam(at(a, 0), at(a, top), 0.28, M.woodDark, 5);
        for (let h = 4; h < top; h += 4.5) {
          scaffold.beam(at(a, h), at(b, h), 0.2, M.wood, 4);
          scaffold.beam(at(a, h + 0.2), at(b, h + 0.2), 0.5, M.wood, 4);
          if ((i + h) % 2 < 1) { const p = at(a, h + 2.4); Kit.paperLantern(scaffold, p.x, p.y, p.z, 0.45, M.lantern, 1); stage.glows.add(p.x, p.y, p.z, 1.3, 0.6, 0.2, 0.45); }
        }
        scaffold.beam(at(a, 0), at(b, 4), 0.12, M.wood, 4);
        const p = at(a, 5.5);
        stage.lights.add(p.x, p.y, p.z, 0, 26, [22, 10, 3, r()]);
      }
      // dressed blocks waiting to be hauled
      for (let i = 0; i < 40; i++) {
        const s = q.s + R(-1, 1) * q.r * 1.5 - q.r * 1.9, c = q.c + R(-1, 1) * q.r;
        const p = World.sc(s, c, 1.0 + (i % 5 === 0 ? 2 : 0), V(0, 0, 0));
        scaffold.box(p.x, p.y, p.z, R(2, 3.6), 1.9, R(1.8, 2.8), { c: STONE.c, r: 0.65, t: 2 }, { bevel: 0.2, q: Kit.yawQ(R(-0.3, 0.3)) });
      }
    }
    stage.add(new THREE.Mesh(scaffold.build(), objectMaterial({ side: THREE.DoubleSide })), stage.record, { cast: true });
    for (let i = 0; i < 160; i++) {
      const s = R(-6000, 8000), c = R(cA(-1, U.clamp(s, I.S0, I.S1)) + 70, 1380);
      if (I.quarries.some((q) => Math.hypot(s - q.s, c - q.c) < q.r * 3)) continue;
      big(s, c, 1.0 + 20 * Math.pow(r(), 4));
    }

    // ---- cotton fibres, lying like fallen timber
    const cotton = { c: [0.30, 0.27, 0.22], r: 0.85, t: 3 };
    const fibres = new GB();
    const fibre = (pts, rad) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const seg = Math.ceil(curve.getLength() / 5);
      const g = new THREE.TubeGeometry(curve, seg, 1, 10, false);
      const pos = g.attributes.position, nor = g.attributes.normal;
      // flattened and twisted like a cotton ribbon
      for (let i = 0; i <= seg; i++) {
        const c = curve.getPointAt(i / seg), t = curve.getTangentAt(i / seg);
        const side = V(0, 1, 0).cross(t).normalize(), up = t.clone().cross(side).normalize();
        const tw = i * 0.23;
        for (let k = 0; k <= 10; k++) {
          const a = (k / 10) * 6.283, idx = i * 11 + k;
          const x = Math.cos(a) * rad * 1.35, y = Math.sin(a) * rad * 0.55;
          const rx = x * Math.cos(tw) - y * Math.sin(tw), ry = x * Math.sin(tw) + y * Math.cos(tw);
          const p = c.clone().addScaledVector(side, rx).addScaledVector(up, ry);
          pos.setXYZ(idx, p.x, p.y, p.z);
        }
      }
      g.computeVertexNormals();
      fibres.add(g, new THREE.Matrix4(), cotton);
      g.dispose();
    };
    for (let i = 0; i < 26; i++) {
      const s = R(-2200, 4800), c = R(240, 1380), a = R(0, 6.3), L = R(70, 330), rad = R(2.2, 6);
      const pts = [];
      for (let k = 0; k <= 5; k++) {
        const u = k / 5 - 0.5;
        pts.push(World.sc(s + Math.cos(a) * L * u + R(-20, 20), c + Math.sin(a) * L * u + R(-20, 20), rad + R(0, 7), V(0, 0, 0)));
      }
      fibre(pts, rad);
    }
    // one fibre has fallen across a canyon; the citizens lit it as a bridge
    {
      const s = 1520, o = cA(3, s), i = cB(4, s);
      const pts = [i - 85, i - 8, (i + o) / 2, o + 8, o + 95].map((c, k) => World.sc(s + (k - 2) * 34, c, [3.4, 5.6, 7.6, 5.6, 3.4][k], V(0, 0, 0)));
      fibre(pts, 4.2);
      const curve = new THREE.CatmullRomCurve3(pts);
      for (let k = 1; k < 20; k++) {
        const p = curve.getPoint(k / 20).add(V(0, 5.2, 0));
        fibres.beam(p.clone().add(V(0, -3.5, 0)), p, 0.12, M.woodDark, 4);
        Kit.paperLantern(fibres, p.x, p.y, p.z, 0.4, k % 3 ? M.lantern : M.lanternRed, 1);
        stage.glows.add(p.x, p.y, p.z, 1.3, 0.6, 0.2, 0.4);
        stage.lights.add(p.x, p.y, p.z, 0, 16, [16, 7.5, 2.2, r()]);
      }
    }
    stage.add(new THREE.Mesh(fibres.build(), objectMaterial({ side: THREE.DoubleSide })), stage.record, { cast: true });

    hair(stage);
    fingerprint(stage);
  }

  MODULES.push({ name: 'settling the dust', build });
  return {};
})();

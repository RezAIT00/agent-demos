// ---------------------------------------------------------------- deferred renderer
const HALF = THREE.HalfFloatType;
const MAX_POINT_INSTANCES = 512;
const POINT_FACE = 384;

class Pipeline {
  constructor(canvas) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false, depth: true });
    r.autoClear = false;
    r.info.autoReset = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.setPixelRatio(1);
    this.r = r;
    const gl = r.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpuName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    this.targets = {};
    this.W = 0; this.H = 0; this.outW = 0; this.outH = 0;
    this.frameCount = 0;
    this.historyValid = false;
    this.prevViewProj = new THREE.Matrix4();
    this.cascadeCams = [0, 1, 2, 3].map(() => new THREE.OrthographicCamera());
    this.pointCam = new THREE.PerspectiveCamera(90, 1, 0.06, 20);
    this.flashCam = new THREE.OrthographicCamera(-130, 130, 130, -130, 1, 900);
    this.winCam = new THREE.OrthographicCamera();
    this.pointSlots = [null, null, null, null];
    this.windowDirty = true;
    this.flashKey = '';
    this.envKey = '';
    this._v = V3(); this._v2 = V3(); this._m = new THREE.Matrix4();
    this.stats = { calls: 0, triangles: 0 };
  }

  initResources(noise3) {
    this.noise3 = noise3;
    this.bakeGobos();
    this.createShadowTargets();
    this.createMaterials();
    this.createPointLightMesh();
  }

  // pre-render the stained-glass patterns used for the coloured light shafts
  bakeGobos() {
    const mk = (w, h) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, type: HALF, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.goboRose = mk(512, 512);
    this.goboLancet = mk(1280, 512);
    fsPass(this.r, fsMaterial(GLSL_GLASS + `in vec2 vUv; layout(location=0) out vec4 o; void main(){ float open; vec3 c = glassRose(vUv * 2.0 - 1.0, open); o = vec4(c * open, 1.0); }`), this.goboRose);
    fsPass(this.r, fsMaterial(GLSL_GLASS + `in vec2 vUv; layout(location=0) out vec4 o; void main(){ float k = floor(vUv.x * 5.0); float open; vec3 c = glassLancet(vec2(fract(vUv.x * 5.0), vUv.y), 4.2, k * 3.1 + 1.0, open); o = vec4(c * open, 1.0); }`), this.goboLancet);
  }

  createShadowTargets() {
    const mkDepth = (w, h) => {
      const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, type: THREE.UnsignedByteType, format: THREE.RedFormat });
      const dt = new THREE.DepthTexture(w, h, THREE.FloatType);
      dt.compareFunction = THREE.LessEqualCompare;
      dt.magFilter = THREE.LinearFilter; dt.minFilter = THREE.LinearFilter;
      rt.depthTexture = dt;
      return rt;
    };
    this.targets.shadow = mkDepth(Q.shadow * 2, Q.shadow * 2);
    this.targets.winShadow = mkDepth(2048, 2048);
    this.targets.flashShadow = mkDepth(2048, 2048);
    this.targets.pointAtlas = new THREE.WebGLRenderTarget(POINT_FACE * 6, POINT_FACE * 4, { type: HALF, format: THREE.RedFormat, depthBuffer: true, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    this.targets.env = new THREE.WebGLCubeRenderTarget(128, { type: HALF, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    // allocate everything now: a shadow sampler must never see an unborn texture
    this.r.setClearColor(0xffffff, 1);
    for (const rt of [this.targets.shadow, this.targets.winShadow, this.targets.flashShadow, this.targets.pointAtlas]) {
      this.r.setRenderTarget(rt);
      this.r.clear(true, true, false);
    }
    this.r.setClearColor(0x000000, 0);
    this.r.setRenderTarget(null);
  }

  setSize(outW, outH, scale) {
    const W = Math.max(2, Math.round(outW * scale)), H = Math.max(2, Math.round(outH * scale));
    if (W === this.W && H === this.H && outW === this.outW && outH === this.outH) return;
    this.W = W; this.H = H; this.outW = outW; this.outH = outH;
    this.r.setSize(outW, outH, false);
    const T = this.targets;
    const keep = ['shadow', 'winShadow', 'flashShadow', 'pointAtlas', 'env'];
    for (const k of Object.keys(T)) {
      if (keep.includes(k)) continue;
      const v = T[k];
      (Array.isArray(v) ? v : [v]).forEach((t) => { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); });
      delete T[k];
    }
    const HW = Math.ceil(W / 2), HH = Math.ceil(H / 2);
    this.HW = HW; this.HH = HH;
    const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, Object.assign({ type: HALF, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }, o));
    const nearest = { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter };
    const gbuf = new THREE.WebGLRenderTarget(W, H, { count: 3, type: HALF, depthBuffer: true, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
    gbuf.textures[0].type = THREE.UnsignedByteType;
    gbuf.depthTexture = new THREE.DepthTexture(W, H, THREE.FloatType);
    gbuf.depthTexture.magFilter = gbuf.depthTexture.minFilter = THREE.NearestFilter;
    T.gbuf = gbuf;
    T.linDepth = rt(W, H, Object.assign({ type: THREE.FloatType, format: THREE.RedFormat }, nearest));
    T.halfDepth = rt(HW, HH, Object.assign({ type: THREE.FloatType, format: THREE.RedFormat }, nearest));
    T.ao = rt(HW, HH, { type: HALF, format: THREE.RGFormat });
    T.aoTmp = rt(HW, HH, { type: HALF, format: THREE.RGFormat });
    T.lit = rt(W, H);
    T.comp = rt(W, H, { depthBuffer: true });
    T.ssr = rt(HW, HH);
    T.atmo = new THREE.WebGLRenderTarget(HW, HH, { count: 2, type: HALF, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    T.dofHalf = rt(HW, HH);
    T.dofOut = rt(W, H);
    T.history = [rt(W, H), rt(W, H)];
    T.accum = rt(W, H);
    T.accumRes = rt(W, H);
    T.ldr = rt(W, H, { type: THREE.UnsignedByteType });
    T.bloomDown = []; T.bloomUp = [];
    let bw = HW, bh = HH;
    for (let i = 0; i < 6; i++) {
      T.bloomDown.push(rt(Math.max(bw, 1), Math.max(bh, 1)));
      T.bloomUp.push(rt(Math.max(bw, 1), Math.max(bh, 1)));
      bw = Math.ceil(bw / 2); bh = Math.ceil(bh / 2);
    }
    this.historyValid = false;
    this.bindTargets();
  }

  createMaterials() {
    const sky = () => ({
      uSunDir: U(V3(0, 1, 0)), uMoonDir: U(V3(0, 1, 0)), uSkyZen: U(rgb(0, 0, 0)), uSkyHor: U(rgb(0, 0, 0)), uSkyHorSun: U(rgb(0, 0, 0)),
      uSkyGlow: U(rgb(0, 0, 0)), uSkyGnd: U(rgb(0, 0, 0)), uFogCol: U(rgb(0, 0, 0)), uFogSunCol: U(rgb(0, 0, 0)), uDiskCol: U(rgb(0, 0, 0)), uMoonDisk: U(rgb(0, 0, 0)),
      uDiskRadius: U(0.05), uDiskVis: U(1), uMoonRadius: U(0.03), uStars: U(0), uFlashCol: U(rgb(0.55, 0.65, 1.0)), uFlashDir: U(new THREE.Vector4(0, 1, 0, 0)), uTimeSky: U(0),
    });
    this.skyU = sky();
    const S = this.skyU;
    const shadowU = {
      uShadow: U(null), uCascadeMat: U([0, 1, 2, 3].map(() => new THREE.Matrix4())), uCascadeEnd: U(new THREE.Vector4(14, 48, 170, 700)),
      uCascadeTexel: U(new THREE.Vector4()), uShadowTexel: U(new THREE.Vector2()), uCascadeCount: U(Q.cascades), uCamFwd: U(V3()),
    };
    this.shadowU = shadowU;
    const cloudU = { uNoise3: G.uNoise3, uCover: U(0.5), uCloudTime: U(0), uSunBreak: U(0), uCloudDrift: U(new THREE.Vector2()) };
    this.cloudU = cloudU;
    const winU = {
      uWinWorldToLocal: U(new THREE.Matrix4()), uWinL: U(V3(0, 1, 0)), uWinDirW: U(V3(0, 1, 0)), uWinCol: U(rgb(0, 0, 0)),
      uGoboRose: U(this.goboRose.texture), uGoboLancet: U(this.goboLancet.texture), uWinShadow: U(this.targets.winShadow.depthTexture),
      uWinShadowMat: U(new THREE.Matrix4()), uWinBox: U(new THREE.Vector4(16, 32, -84, 1)),
    };
    this.winU = winU;
    this.nearU = {
      uInteriorCount: U(0), uIntA: U(Array.from({ length: MAX_INTERIORS }, () => new THREE.Vector4())),
      uIntB: U(Array.from({ length: MAX_INTERIORS }, () => new THREE.Vector4())), uIntC: U(Array.from({ length: MAX_INTERIORS }, () => new THREE.Vector4())),
    };
    const interiorU = this.nearU;
    const depthU = () => ({ uInvViewProj: U(new THREE.Matrix4()), uNearFar: U(new THREE.Vector2(0.2, 9000)) });
    this.depthU = depthU();
    const DU = this.depthU;

    const M_ = {};
    M_.linDepth = fsMaterial(FS_LINDEPTH, { ...DU, uDepth: U(null) });
    M_.halfDepth = fsMaterial(FS_HALFDEPTH, { uSrc: U(null), uSrcSize: U(new THREE.Vector2()) });
    M_.ao = fsMaterial(FS_AO, { ...DU, uHalfZ: U(null), uGNormal: U(null), uView: U(new THREE.Matrix4()), uInvProj: U(new THREE.Matrix4()), uProjScale: U(new THREE.Vector2()), uHalfRes: U(new THREE.Vector2()), uNoiseRot: U(0) });
    M_.aoBlur = fsMaterial(FS_AOBLUR, { uSrc: U(null), uDir: U(new THREE.Vector2()) });
    M_.light = fsMaterial(FS_LIGHT, {
      ...DU, ...interiorU, ...shadowU, ...cloudU, ...winU,
      gAlb: U(null), gNrm: U(null), gEm: U(null), uDepth: U(null), uAO: U(null), uEnv: U(this.targets.env.texture), uCamPos: U(V3()),
      uLightDir: U(V3()), uLightCol: U(rgb(0, 0, 0)), uAmbUp: U(rgb(0, 0, 0)), uAmbSide: U(rgb(0, 0, 0)), uAmbDown: U(rgb(0, 0, 0)), uAmbSun: U(rgb(0, 0, 0)), uSunDirH: U(V3(0, 0, -1)),
      uFlashCol: S.uFlashCol, uFlashDir: S.uFlashDir, uFlashShadow: U(this.targets.flashShadow.depthTexture), uFlashMat: U(new THREE.Matrix4()),
      uInteriorFill: U(rgb(0.012, 0.012, 0.014)), uAOOn: U(1), uFillCol: U(rgb(0, 0, 0)), uFillDir: U(V3(0, 1, 0)),
    });
    M_.ssr = fsMaterial(FS_SSR, { ...DU, gNrm: U(null), gEm: U(null), uDepth: U(null), uLinZ: U(null), uHdr: U(null), uViewProj: U(new THREE.Matrix4()), uCamPos: U(V3()), uNoiseRot: U(0), uFarDist: U(220) });
    M_.atmo = fsMaterial(FS_ATMO, {
      ...S, ...interiorU, ...shadowU, ...cloudU, ...winU,
      uHalfZ: U(null), uInvViewProj: DU.uInvViewProj, uCamPos: U(V3()), uLightDir: U(V3()), uLightCol: U(rgb(0, 0, 0)), uAmbUp: U(rgb(0, 0, 0)),
      uCLit: U(rgb(0, 0, 0)), uCShade: U(rgb(0, 0, 0)), uCDens: U(1), uDark: U(0), uFogDensity: U(0.001), uFogFalloff: U(0.012), uMist: U(0.01), uNoiseRot: U(0), uVolFar: U(420), uTime: U(0), uAshAmt: U(0), uRainAmt: U(0),
      uWindVec: U(V3(1, 0, 0)), uCloudSteps: U(Q.cloudSteps), uVolSteps: U(Q.volSteps),
      uGlowPos: U(Array.from({ length: 28 }, () => new THREE.Vector4())), uGlowCol: U(Array.from({ length: 28 }, () => rgb(0, 0, 0))), uGlowCount: U(0), uClear: U(new THREE.Vector4()),
    });
    M_.composite = fsMaterial(FS_COMPOSITE, {
      ...S, ...DU, ...interiorU,
      uHdr: U(null), uDepth: U(null), uCloud: U(null), uFog: U(null), uHalfZ: U(null), uSSR: U(null), gAlb: U(null), gNrm: U(null), gEm: U(null), uAO: U(null),
      uEnv: U(this.targets.env.texture), uNoise3: G.uNoise3, uCamPos: U(V3()), uCamFwd: shadowU.uCamFwd, uHalfRes: U(new THREE.Vector2()),
      uSSROn: U(1), uVolFar: U(420), uFogDensity: U(0.001), uFogFalloff: U(0.012), uAerial: U(0.00022), uAOOn: U(1),
    }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    M_.dof = fsMaterial(FS_DOF, { uSrc: U(null), uLinZ: U(null), uTexel: U(new THREE.Vector2()), uFocus: U(10), uAperture: U(0), uMaxR: U(8), uRot: U(0) });
    M_.dofMix = fsMaterial(FS_DOFMIX, { uSharp: U(null), uBlur: U(null), uLinZ: U(null), uFocus: U(10), uAperture: U(0), uMaxR: U(16) });
    M_.taa = fsMaterial(FS_TAA, { uCur: U(null), uHist: U(null), uDepth: U(null), uInvViewProj: U(new THREE.Matrix4()), uPrevViewProj: U(new THREE.Matrix4()), uTexel: U(new THREE.Vector2()), uBlend: U(0.1) });
    M_.accum = fsMaterial(FS_ACCUM, { uSrc: U(null) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });
    M_.accumRes = fsMaterial(FS_ACCUMRES, { uSrc: U(null) });
    M_.bloomDown = fsMaterial(FS_BLOOMDOWN, { uSrc: U(null), uTexel: U(new THREE.Vector2()), uFirst: U(0) });
    M_.bloomUp = fsMaterial(FS_BLOOMUP, { uSrc: U(null), uBase: U(null), uTexel: U(new THREE.Vector2()) });
    M_.final = fsMaterial(FS_FINAL, {
      uSrc: U(null), uBloom: U(null), uExposure: U(1), uBloomAmt: U(0.055), uSat: U(1), uContrast: U(1), uVignette: U(0.3), uGrain: U(0.028), uFrameSeed: U(0), uFade: U(1),
      uLift: U(V3()), uGamma: U(V3(1, 1, 1)), uGain: U(V3(1, 1, 1)), uShadowTint: U(V3(1, 1, 1)), uHighTint: U(V3(1, 1, 1)), uRes: U(new THREE.Vector2()),
    });
    M_.present = fsMaterial(FS_PRESENT, { uSrc: U(null), uSrcTexel: U(new THREE.Vector2()), uRatio: U(1), uSharp: U(0.12) });
    M_.env = fsMaterial(FS_ENVFACE, { ...S, uFaceF: U(V3()), uFaceR: U(V3()), uFaceU: U(V3()), uNoise3: G.uNoise3, uCover: cloudU.uCover, uCLit: U(rgb(0, 0, 0)), uCShade: U(rgb(0, 0, 0)) });
    for (const [name, m] of Object.entries(M_)) m.name = name;
    this.mat = M_;
  }

  bindTargets() {
    const T = this.targets, m = this.mat;
    const g = T.gbuf;
    m.linDepth.uniforms.uDepth.value = g.depthTexture;
    m.halfDepth.uniforms.uSrc.value = T.linDepth.texture;
    m.halfDepth.uniforms.uSrcSize.value.set(this.W, this.H);
    m.ao.uniforms.uHalfZ.value = T.halfDepth.texture;
    m.ao.uniforms.uGNormal.value = g.textures[1];
    m.ao.uniforms.uHalfRes.value.set(this.HW, this.HH);
    const L_ = m.light.uniforms;
    L_.gAlb.value = g.textures[0]; L_.gNrm.value = g.textures[1]; L_.gEm.value = g.textures[2]; L_.uDepth.value = g.depthTexture; L_.uAO.value = T.ao.texture;
    this.shadowU.uShadow.value = T.shadow.depthTexture;
    this.shadowU.uShadowTexel.value.set(1 / (Q.shadow * 2), 1 / (Q.shadow * 2));
    const S_ = m.ssr.uniforms;
    S_.gNrm.value = g.textures[1]; S_.gEm.value = g.textures[2]; S_.uDepth.value = g.depthTexture; S_.uLinZ.value = T.linDepth.texture; S_.uHdr.value = T.lit.texture;
    m.atmo.uniforms.uHalfZ.value = T.halfDepth.texture;
    const C_ = m.composite.uniforms;
    C_.uHdr.value = T.lit.texture; C_.uDepth.value = g.depthTexture; C_.uCloud.value = T.atmo.textures[0]; C_.uFog.value = T.atmo.textures[1]; C_.uHalfZ.value = T.halfDepth.texture;
    C_.uSSR.value = T.ssr.texture; C_.gAlb.value = g.textures[0]; C_.gNrm.value = g.textures[1]; C_.gEm.value = g.textures[2]; C_.uAO.value = T.ao.texture;
    C_.uHalfRes.value.set(this.HW, this.HH);
    if (this.pointMesh) {
      const P_ = this.pointMesh.material.uniforms;
      P_.gAlb.value = g.textures[0]; P_.gNrm.value = g.textures[1]; P_.gEm.value = g.textures[2]; P_.uDepth.value = g.depthTexture; P_.uAO.value = T.ao.texture;
      P_.uInvRes.value.set(1 / this.W, 1 / this.H);
    }
  }

  createPointLightMesh() {
    const ico = new THREE.IcosahedronGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = ico.index;
    g.setAttribute('position', ico.getAttribute('position'));
    this.plPosR = new THREE.InstancedBufferAttribute(new Float32Array(MAX_POINT_INSTANCES * 4), 4);
    this.plColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_POINT_INSTANCES * 4), 4);
    this.plClip = new THREE.InstancedBufferAttribute(new Float32Array(MAX_POINT_INSTANCES), 1);
    for (const a of [this.plPosR, this.plColor, this.plClip]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPosR', this.plPosR); g.setAttribute('iColor', this.plColor); g.setAttribute('iClip', this.plClip);
    g.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VS_POINTLIGHT,
      fragmentShader: GLSL_COMMON + FS_POINTLIGHT,
      uniforms: {
        ...this.depthU, uInteriorCount: G.uInteriorCount, uIntA: G.uIntA, uIntB: G.uIntB, uIntC: G.uIntC,
        gAlb: U(null), gNrm: U(null), gEm: U(null), uDepth: U(null), uAO: U(null), uInvRes: U(new THREE.Vector2()), uCamPos: U(V3()), uAOOn: U(1),
        uPointAtlas: U(this.targets.pointAtlas.texture), uPointMat: U(Array.from({ length: 24 }, () => new THREE.Matrix4())), uAtlasTexel: U(new THREE.Vector2(1 / (POINT_FACE * 6), 1 / (POINT_FACE * 4))),
      },
      side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.pointMesh = new THREE.Mesh(g, mat);
    this.pointMesh.frustumCulled = false;
    this.pointScene = new THREE.Scene();
    this.pointScene.add(this.pointMesh);
  }

  // ------------------------------------------------------------ shadow helpers
  withDepthMaterials(world, kind, filter, fn) {
    const list = world.casters;
    const saved = this._saved || (this._saved = []);
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      const keep = m.visible && filter(m);
      saved[n++] = m.visible; saved[n++] = m.material;
      if (keep) m.material = m.material.userData[kind];
      else m.visible = false;
    }
    const hidden = world.nonCasters;
    for (let i = 0; i < hidden.length; i++) { saved[n++] = hidden[i].visible; hidden[i].visible = false; }
    fn();
    n = 0;
    for (let i = 0; i < list.length; i++) { list[i].visible = saved[n++]; list[i].material = saved[n++]; }
    for (let i = 0; i < hidden.length; i++) hidden[i].visible = saved[n++];
  }

  updateCascades(camera, env, world, force) {
    const r = this.r, S = this.shadowU, size = Q.shadow;
    const ends = Q.cascades === 3 ? [20, 85, 520, 520] : [15, 52, 180, 760];
    S.uCascadeEnd.value.set(...ends);
    S.uCascadeCount.value = Q.cascades;
    const L = env.lightDir;
    const right = this._v.crossVectors(UP, L).normalize().clone();
    const up = this._v2.crossVectors(L, right).normalize().clone();
    const inv = camera.projectionMatrixInverse;
    let prev = camera.near;
    for (let i = 0; i < Q.cascades; i++) {
      // every frame in the film; staggered while playing live
      const period = [1, 2, 5, 11][i];
      const stale = force || !this.cascadeValid?.[i] || this.frameCount % period === [0, 1, 2, 4][i] % period || this.lastLightDir?.angleTo(L) > 0.004 || (i > 0 && this.lastShadowVersion !== world.shadowVersion && this.frameCount % 2 === 0);
      const near = prev, far = ends[i];
      prev = far * 0.92;
      if (!stale) continue;
      const corners = [];
      for (const z of [near, far]) {
        for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const p = V3(x, y, 0.5).applyMatrix4(inv);
          p.multiplyScalar(z / -p.z);
          corners.push(p.applyMatrix4(camera.matrixWorld));
        }
      }
      const center = V3();
      corners.forEach((c) => center.add(c));
      center.multiplyScalar(1 / 8);
      let radius = 0;
      corners.forEach((c) => { radius = Math.max(radius, c.distanceTo(center)); });
      radius = Math.ceil(radius * 2) / 2;
      const texel = (radius * 2) / size;
      const cx = Math.round(center.dot(right) / texel) * texel;
      const cy = Math.round(center.dot(up) / texel) * texel;
      const cz = center.dot(L);
      const snapped = V3().addScaledVector(right, cx).addScaledVector(up, cy).addScaledVector(L, cz);
      const cam = this.cascadeCams[i];
      cam.left = -radius; cam.right = radius; cam.top = radius; cam.bottom = -radius;
      cam.near = 1; cam.far = radius * 2 + 1300;
      cam.position.copy(snapped).addScaledVector(L, radius + 800);
      cam.up.copy(up);
      cam.lookAt(snapped);
      cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const m = S.uCascadeMat.value[i];
      // x/y end up in 0..1 of the tile (halved when sampling the 2x2 atlas)
      m.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      S.uCascadeTexel.value.setComponent(i, texel);
      const T = this.targets.shadow;
      const ox = (i & 1) * size, oy = (i >> 1) * size;
      T.viewport.set(ox, oy, size, size);
      T.scissor.set(ox, oy, size, size);
      T.scissorTest = true;
      r.setRenderTarget(T);
      r.clear(true, true, false);
      this.withDepthMaterials(world, 'depth', (mesh) => (mesh.userData.maxCascade ?? 3) >= i, () => r.render(world.scene, cam));
      (this.cascadeValid || (this.cascadeValid = []))[i] = true;
    }
    this.lastLightDir = (this.lastLightDir || V3()).copy(L);
    this.lastShadowVersion = world.shadowVersion;
  }

  updatePointShadows(shadowLights, world, force) {
    const r = this.r, T = this.targets.pointAtlas;
    const U_ = this.pointMesh.material.uniforms.uPointMat.value;
    let budget = force ? 4 : 1;
    const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    const ups = [[0, 1, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, 1, 0]];
    for (let s = 0; s < 4; s++) {
      const l = shadowLights[s];
      if (!l) { this.pointSlots[s] = null; continue; }
      const key = l.id + ':' + world.shadowVersion;
      if (!force && this.pointSlots[s] === key) continue;
      if (budget <= 0) continue;
      budget--;
      this.pointSlots[s] = key;
      const cam = this.pointCam;
      cam.far = l.radius; cam.updateProjectionMatrix();
      SHADOW_U.uLightPos.value.copy(l.shadowPos);
      SHADOW_U.uLightRadius.value = l.radius;
      for (let f = 0; f < 6; f++) {
        cam.position.copy(l.shadowPos);
        cam.up.set(...ups[f]);
        cam.lookAt(l.shadowPos.x + dirs[f][0], l.shadowPos.y + dirs[f][1], l.shadowPos.z + dirs[f][2]);
        cam.updateMatrixWorld();
        U_[s * 6 + f].multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
        T.viewport.set(f * POINT_FACE, s * POINT_FACE, POINT_FACE, POINT_FACE);
        T.scissor.copy(T.viewport);
        T.scissorTest = true;
        r.setRenderTarget(T);
        r.setClearColor(0xffffff, 1);
        r.clear(true, true, false);
        r.setClearColor(0x000000, 0);
        this.withDepthMaterials(world, 'point', (mesh) => {
          if (mesh.userData.noPointShadow) return false;
          const bs = mesh.userData.worldSphere;
          return !bs || bs.center.distanceTo(l.shadowPos) < bs.radius + l.radius;
        }, () => r.render(world.scene, cam));
      }
    }
    // slots that have not been refreshed yet must not be sampled
    return shadowLights.map((l, s) => (l && this.pointSlots[s] === l.id + ':' + world.shadowVersion ? s : -1));
  }

  invalidateShadows() { this.cascadeValid = []; this.pointSlots = [null, null, null, null]; this.windowDirty = true; this.flashKey = ''; this.envKey = ''; }

  updateWindowShadow(info, world) {
    if (!this.windowDirty || !info) return;
    this.windowDirty = false;
    const cam = this.winCam;
    const c = info.center, R = info.radius;
    cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.near = 1; cam.far = R * 4;
    cam.position.copy(c).addScaledVector(info.dirWorld, R * 2);
    cam.up.set(0, 1, 0);
    cam.lookAt(c);
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    this.winU.uWinShadowMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    const T = this.targets.winShadow;
    this.r.setRenderTarget(T);
    this.r.clear(true, true, false);
    const vis = world.forceAllVisible();
    this.withDepthMaterials(world, 'depth', (m) => !m.userData.noWindowShadow, () => this.r.render(world.scene, cam));
    world.restoreVisible(vis);
  }

  updateFlashShadow(flash, camera, world, force) {
    if (!flash || flash.amount <= 0.002) return;
    const key = flash.id + ':' + Math.round(camera.position.x / 25) + ':' + Math.round(camera.position.z / 25);
    if (!force && key === this.flashKey) return;
    this.flashKey = key;
    const cam = this.flashCam;
    const fwd = camera.getWorldDirection(V3());
    const c = camera.position.clone().addScaledVector(fwd, 70);
    c.y = clamp(c.y, 0, 150);
    cam.position.copy(c).addScaledVector(flash.dir, 450);
    cam.up.set(0, 0, 1);
    cam.lookAt(c);
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    this.mat.light.uniforms.uFlashMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    this.r.setRenderTarget(this.targets.flashShadow);
    this.r.clear(true, true, false);
    this.withDepthMaterials(world, 'depth', (m) => (m.userData.maxCascade ?? 3) >= 2, () => this.r.render(world.scene, cam));
  }

  updateEnv(env, force) {
    const key = [env.zen, env.hor, env.horSun, env.cLit].map((c) => c.r.toFixed(3) + c.g.toFixed(3)).join() + env.cover.toFixed(2) + env.sunDir.y.toFixed(2);
    if (!force && key === this.envKey) return;
    this.envKey = key;
    const faces = [
      [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]],
      [[0, -1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]],
    ];
    const u = this.mat.env.uniforms;
    for (let f = 0; f < 6; f++) {
      u.uFaceF.value.set(...faces[f][0]); u.uFaceR.value.set(...faces[f][1]); u.uFaceU.value.set(...faces[f][2]);
      fsPass(this.r, this.mat.env, this.targets.env, f);
    }
  }

  applyEnvironment(frame) {
    const env = frame.env, S = this.skyU, m = this.mat;
    S.uSunDir.value.copy(env.sunDir); S.uMoonDir.value.copy(env.moonDir);
    S.uSkyZen.value.copy(env.zen); S.uSkyHor.value.copy(env.hor); S.uSkyHorSun.value.copy(env.horSun); S.uSkyGlow.value.copy(env.glow); S.uSkyGnd.value.copy(env.gnd);
    S.uFogCol.value.copy(env.fog); S.uFogSunCol.value.copy(env.fogSun); S.uDiskCol.value.copy(env.disk); S.uMoonDisk.value.copy(env.moonDisk);
    S.uDiskRadius.value = env.diskRadius; S.uDiskVis.value = env.diskVis * (1 - env.dark * 0.5 * (1 - env.sunBreak)); S.uMoonRadius.value = env.moonRadius; S.uStars.value = env.stars;
    S.uTimeSky.value = frame.time;
    const flash = frame.flash;
    if (flash) { S.uFlashDir.value.set(flash.dir.x, flash.dir.y, flash.dir.z, flash.amount); } else S.uFlashDir.value.w = 0;
    this.cloudU.uCover.value = env.cover;
    this.cloudU.uCloudTime.value = frame.time;
    this.cloudU.uSunBreak.value = env.sunBreak;
    this.cloudU.uCloudDrift.value.set(frame.time * 0.00115 + 0.13, frame.time * 0.00048 + 0.57);
    const l = m.light.uniforms;
    l.uLightDir.value.copy(env.lightDir); l.uLightCol.value.copy(env.lightColor);
    l.uAmbUp.value.copy(env.ambUp).multiplyScalar(1.55); l.uAmbSide.value.copy(env.ambSide).multiplyScalar(1.38); l.uAmbDown.value.copy(env.ambDown).multiplyScalar(1.5);
    l.uFillCol.value.copy(env.ambSide).multiplyScalar(0.7).add(env.fog.clone().multiplyScalar(0.6));
    {
      const sh = V3(env.lightDir.x, 0, env.lightDir.z).normalize();
      const ang = 2.25;
      l.uFillDir.value.set(sh.x * Math.cos(ang) - sh.z * Math.sin(ang), 0.42, sh.x * Math.sin(ang) + sh.z * Math.cos(ang)).normalize();
    }
    // warm fill from the glowing half of the sky
    const warm = env.horSun.clone().multiplyScalar(0.085);
    l.uAmbSun.value.copy(warm);
    l.uSunDirH.value.set(env.sunDir.x, 0, env.sunDir.z).normalize();
    l.uInteriorFill.value.setRGB(0.033, 0.0285, 0.030).multiplyScalar(0.62 + 0.38 * (1 - env.night));
    const a = m.atmo.uniforms;
    a.uLightDir.value.copy(env.lightDir); a.uLightCol.value.copy(env.lightColor); a.uAmbUp.value.copy(env.ambUp);
    a.uCLit.value.copy(env.cLit); a.uCShade.value.copy(env.cShade);
    a.uCDens.value = env.cdens; a.uDark.value = env.dark; a.uFogDensity.value = env.fogDensity; a.uFogFalloff.value = env.fogFalloff; a.uMist.value = env.mist;
    a.uTime.value = frame.time; a.uAshAmt.value = env.ash; a.uRainAmt.value = env.rain;
    a.uWindVec.value.set(G.uWind.value.x, 0.06, G.uWind.value.y);
    const c = m.composite.uniforms;
    c.uFogDensity.value = env.fogDensity; c.uFogFalloff.value = env.fogFalloff;
    c.uAerial.value = 0.00016 + 0.00016 * (env.fogDensity / 0.00105 - 1) * 0.35;
    m.env.uniforms.uCLit.value.copy(env.cLit); m.env.uniforms.uCShade.value.copy(env.cShade);
  }

  nearInteriors(world, camera, reach) {
    const p = camera.position, N = this.nearU;
    let n = 0;
    for (const it of world.interiors) {
      const d = Math.hypot(it.x - p.x, it.z - p.z) - Math.hypot(it.hx, it.hz);
      if (d > reach || n >= MAX_INTERIORS) continue;
      N.uIntA.value[n].set(it.x, it.y, it.z, Math.cos(it.yaw));
      N.uIntB.value[n].set(it.hx, it.hy, it.hz, Math.sin(it.yaw));
      N.uIntC.value[n].set(it.sky, it.haze, it.warm, it.feather);
      n++;
    }
    N.uInteriorCount.value = n;
  }

  // ------------------------------------------------------------ one image of the scene
  renderScene(frame) {
    const r = this.r, T = this.targets, m = this.mat, camera = frame.camera, world = frame.world;
    const env = frame.env, film = frame.deterministic, reuse = !!frame.reuseShadows;
    this.frameCount++;
    r.info.reset();
    this.applyEnvironment(frame);
    this.nearInteriors(world, camera, frame.deterministic ? 420 : 230);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    const unjittered = this._unj || (this._unj = new THREE.Matrix4());
    unjittered.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.shadowU.uCamFwd.value.set(0, 0, -1).applyQuaternion(camera.quaternion);

    world.detailBoost = frame.deterministic ? 2.6 : 1;
    world.updateVisibility(camera);
    this.updateEnv(env, film && !reuse);
    if (!reuse) this.updateCascades(camera, env, world, film);
    this.updateWindowShadow(frame.windowInfo, world);
    this.updateFlashShadow(frame.flash, camera, world, film && !reuse);
    const shadowSlots = Q.pointShadows > 0 ? this.updatePointShadows(frame.lights.shadowLights, world, film && !reuse) : [-1, -1, -1, -1];
    frame.lights.write(this.plPosR, this.plColor, this.plClip, shadowSlots);
    this.pointMesh.geometry.instanceCount = frame.lights.count;

    // sub-pixel jitter
    const jx = frame.jitter ? frame.jitter[0] : 0, jy = frame.jitter ? frame.jitter[1] : 0;
    camera.projectionMatrix.elements[8] += (jx * 2) / this.W;
    camera.projectionMatrix.elements[9] += (jy * 2) / this.H;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const viewProj = this._vp || (this._vp = new THREE.Matrix4());
    viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.depthU.uInvViewProj.value.copy(viewProj).invert();
    this.depthU.uNearFar.value.set(camera.near, camera.far);

    // 1. geometry
    r.setRenderTarget(T.gbuf);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, false);
    r.render(world.scene, camera);

    // 2. depth pyramid + ambient occlusion
    fsPass(r, m.linDepth, T.linDepth);
    fsPass(r, m.halfDepth, T.halfDepth);
    const noiseRot = frame.noiseRot ?? 0;
    const aoOn = Q.ssao ? 1 : 0;
    if (aoOn) {
      const au = m.ao.uniforms;
      au.uView.value.copy(camera.matrixWorldInverse);
      au.uInvProj.value.copy(camera.projectionMatrixInverse);
      au.uProjScale.value.set(camera.projectionMatrix.elements[0] * this.HW * 0.5, camera.projectionMatrix.elements[5] * this.HH * 0.5);
      au.uNoiseRot.value = noiseRot;
      fsPass(r, m.ao, T.ao);
      m.aoBlur.uniforms.uSrc.value = T.ao.texture; m.aoBlur.uniforms.uDir.value.set(1 / this.HW, 0);
      fsPass(r, m.aoBlur, T.aoTmp);
      m.aoBlur.uniforms.uSrc.value = T.aoTmp.texture; m.aoBlur.uniforms.uDir.value.set(0, 1 / this.HH);
      fsPass(r, m.aoBlur, T.ao);
    }

    // 3. lighting
    const wi = frame.windowInfo;
    const wu = this.winU;
    if (wi) {
      wu.uWinWorldToLocal.value.copy(wi.worldToLocal); wu.uWinL.value.copy(wi.dirLocal); wu.uWinDirW.value.copy(wi.dirWorld);
      wu.uWinCol.value.copy(wi.color); wu.uWinBox.value.copy(wi.box);
    } else wu.uWinCol.value.setRGB(0, 0, 0);
    m.light.uniforms.uCamPos.value.copy(camera.position);
    m.light.uniforms.uAOOn.value = aoOn;
    fsPass(r, m.light, T.lit);
    // 4. torches, candles, braziers
    const pu = this.pointMesh.material.uniforms;
    pu.uCamPos.value.copy(camera.position); pu.uAOOn.value = aoOn;
    r.setRenderTarget(T.lit);
    r.render(this.pointScene, camera);

    // 5. reflections
    if (Q.ssr) {
      const su = m.ssr.uniforms;
      su.uViewProj.value.copy(viewProj); su.uCamPos.value.copy(camera.position); su.uNoiseRot.value = noiseRot;
      fsPass(r, m.ssr, T.ssr);
    }

    // 6. clouds + volumetric fog
    const au = m.atmo.uniforms;
    au.uCamPos.value.copy(camera.position); au.uNoiseRot.value = noiseRot;
    au.uCloudSteps.value = frame.cloudSteps || Q.cloudSteps;
    au.uVolSteps.value = frame.volSteps || Q.volSteps;
    au.uGlowCount.value = frame.lights.writeGlow(au.uGlowPos.value, au.uGlowCol.value);
    fsPass(r, m.atmo, T.atmo);

    // 7. composite (also rebuilds the depth buffer for the transparent pass)
    const cu = m.composite.uniforms;
    cu.uCamPos.value.copy(camera.position); cu.uSSROn.value = Q.ssr ? 1 : 0; cu.uAOOn.value = aoOn;
    r.setRenderTarget(T.comp);
    r.clear(false, true, false);
    fsPass(r, m.composite, T.comp);

    // 8. transparent effects
    if (frame.transparent) {
      frame.transparent.prepare(this, frame);
      r.setRenderTarget(T.comp);
      r.render(frame.transparent.scene, camera);
    }

    let out = T.comp;
    // 9. depth of field
    if (frame.dof && frame.dof.aperture > 0.001) {
      const du = m.dof.uniforms;
      const maxR = frame.dof.maxR * (this.H / 1080);
      du.uSrc.value = T.comp.texture; du.uLinZ.value = T.linDepth.texture; du.uTexel.value.set(1 / this.W, 1 / this.H);
      du.uFocus.value = frame.dof.focus; du.uAperture.value = frame.dof.aperture; du.uMaxR.value = maxR; du.uRot.value = noiseRot * TAU;
      fsPass(r, m.dof, T.dofHalf);
      const mu = m.dofMix.uniforms;
      mu.uSharp.value = T.comp.texture; mu.uBlur.value = T.dofHalf.texture; mu.uLinZ.value = T.linDepth.texture;
      mu.uFocus.value = frame.dof.focus; mu.uAperture.value = frame.dof.aperture; mu.uMaxR.value = maxR;
      fsPass(r, m.dofMix, T.dofOut);
      out = T.dofOut;
    }
    this.currentViewProj = (this.currentViewProj || new THREE.Matrix4()).copy(unjittered);
    this.currentInvViewProj = this.depthU.uInvViewProj.value;
    return out;
  }

  // live path: temporal anti-aliasing then post
  renderLive(frame) {
    const T = this.targets, m = this.mat;
    const HALTON = [[0.5, 0.333], [0.25, 0.667], [0.75, 0.111], [0.125, 0.444], [0.625, 0.778], [0.375, 0.222], [0.875, 0.556], [0.0625, 0.889]];
    const h = HALTON[this.frameCount % 8];
    frame.jitter = [h[0] - 0.5, h[1] - 0.5];
    frame.noiseRot = (this.frameCount % 16) / 16;
    const src = this.renderScene(frame);
    const a = T.history[this.frameCount & 1], b = T.history[(this.frameCount + 1) & 1];
    const tu = m.taa.uniforms;
    tu.uCur.value = src.texture; tu.uHist.value = b.texture; tu.uDepth.value = T.gbuf.depthTexture;
    tu.uInvViewProj.value.copy(this.currentInvViewProj); tu.uPrevViewProj.value.copy(this.prevViewProj);
    tu.uTexel.value.set(1 / this.W, 1 / this.H);
    tu.uBlend.value = this.historyValid && !frame.resetHistory ? 0.09 : 1.0;
    fsPass(this.r, m.taa, a);
    this.historyValid = true;
    this.prevViewProj.copy(this.currentViewProj);
    this.post(a.texture, frame);
  }

  // film path: average jittered sub-frames of the same instant (fully deterministic)
  renderDeterministic(frame, samples = 2) {
    const T = this.targets, m = this.mat, r = this.r;
    const JIT = samples === 1 ? [[0, 0]] : samples === 2 ? [[-0.25, -0.25], [0.25, 0.25]] : samples === 3 ? [[-0.3, -0.17], [0.05, 0.33], [0.3, -0.2]] : [[-0.125, -0.375], [0.375, -0.125], [-0.375, 0.125], [0.125, 0.375]];
    frame.deterministic = true;
    frame.reuseShadows = false;
    r.setRenderTarget(T.accum);
    r.setClearColor(0x000000, 0);
    r.clear(true, false, false);
    for (let i = 0; i < samples; i++) {
      frame.jitter = JIT[i % JIT.length];
      frame.noiseRot = ((frame.frameSeed * 0.6180339887) % 1 + i / samples) % 1;
      const src = this.renderScene(frame);
      m.accum.uniforms.uSrc.value = src.texture;
      fsPass(r, m.accum, T.accum);
      // shadows are identical for the remaining sub-frames
      frame.reuseShadows = true;
    }
    m.accumRes.uniforms.uSrc.value = T.accum.texture;
    fsPass(r, m.accumRes, T.accumRes);
    this.historyValid = false;
    this.post(T.accumRes.texture, frame);
  }

  post(tex, frame) {
    const r = this.r, T = this.targets, m = this.mat, env = frame.env, g = env.grade;
    let src = tex;
    const bd = m.bloomDown.uniforms;
    let sw = this.W, sh = this.H;
    for (let i = 0; i < T.bloomDown.length; i++) {
      bd.uSrc.value = src; bd.uTexel.value.set(1 / sw, 1 / sh); bd.uFirst.value = i === 0 ? 1 : 0;
      fsPass(r, m.bloomDown, T.bloomDown[i]);
      src = T.bloomDown[i].texture; sw = T.bloomDown[i].width; sh = T.bloomDown[i].height;
    }
    const bu = m.bloomUp.uniforms;
    let low = T.bloomDown[T.bloomDown.length - 1];
    for (let i = T.bloomDown.length - 2; i >= 0; i--) {
      bu.uSrc.value = low.texture; bu.uBase.value = T.bloomDown[i].texture; bu.uTexel.value.set(1 / low.width, 1 / low.height);
      fsPass(r, m.bloomUp, T.bloomUp[i]);
      low = T.bloomUp[i];
    }
    const f = m.final.uniforms;
    f.uSrc.value = tex; f.uBloom.value = low.texture;
    f.uExposure.value = env.exposure * (frame.exposureMul ?? 1);
    f.uBloomAmt.value = g.bloom * (1 + env.fogDensity * 40);
    f.uSat.value = g.sat; f.uContrast.value = g.contrast; f.uVignette.value = g.vignette;
    f.uGrain.value = frame.grain ?? 0.024;
    f.uFrameSeed.value = frame.frameSeed % 997;
    f.uFade.value = frame.fade ?? 1;
    f.uLift.value.set(...g.lift); f.uGamma.value.set(...g.gamma); f.uGain.value.set(...g.gain);
    f.uShadowTint.value.set(...g.shadowTint); f.uHighTint.value.set(...g.highTint);
    f.uRes.value.set(this.W, this.H);
    fsPass(r, m.final, T.ldr);
    const p = m.present.uniforms;
    p.uSrc.value = T.ldr.texture; p.uSrcTexel.value.set(1 / this.W, 1 / this.H); p.uRatio.value = this.W / this.outW;
    p.uSharp.value = this.W >= this.outW ? 0.10 : 0.16;
    fsPass(r, m.present, null);
  }

  // compile every program up front so nothing hitches later
  async warmup(frame, world) {
    const vis = world.forceAllVisible();
    const r = this.r;
    r.setRenderTarget(this.targets.gbuf);
    await r.compileAsync(world.scene, frame.camera);
    r.setRenderTarget(this.targets.shadow);
    const list = world.casters;
    for (const kind of ['depth', 'point']) {
      const saved = list.map((m) => m.material);
      list.forEach((m) => { m.material = m.material.userData[kind]; });
      await r.compileAsync(world.scene, this.cascadeCams[0]);
      list.forEach((m, i) => { m.material = saved[i]; });
    }
    if (frame.transparent) { r.setRenderTarget(this.targets.comp); await r.compileAsync(frame.transparent.scene, frame.camera); }
    world.restoreVisible(vis);
    r.setRenderTarget(null);
  }
}

// ------------------------------------------------------------------ renderer, passes and camera finish
const VERT_FS = `precision highp float; in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const SCENES = {};
function registerScene(name, def) { SCENES[name] = def; def.name = name; }

class Engine {
  constructor(canvas, { width = 1920, height = 1080, ss = 1.5, live = false } = {}) {
    this.W = width; this.H = height; this.ss = ss; this.live = live;
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.setPixelRatio(1);
    r.setSize(width, height, false);
    r.autoClear = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.debug.checkShaderErrors = true;
    this.renderer = r;
    this.gl = r.getContext();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.fsCam = new THREE.Camera();
    this.fsScene = new THREE.Scene();
    this.fsMesh = new THREE.Mesh(g);
    this.fsMesh.frustumCulled = false;
    this.fsScene.add(this.fsMesh);
    this.targets = {};
    this.allocate(Math.round(width * ss), Math.round(height * ss));
    this.buildPost();
    this.overlay = new TextOverlay(width, height);
    this.stats = { syncs: 0 };
  }

  rt(w, h, filter = THREE.LinearFilter, type = THREE.HalfFloatType) {
    const t = new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, minFilter: filter, magFilter: filter, depthBuffer: false, stencilBuffer: false });
    t.texture.generateMipmaps = false;
    t.texture.wrapS = t.texture.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }

  allocate(w, h) {
    this.w = w; this.h = h;
    for (const k in this.targets) this.targets[k].dispose();
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
    const T = this.targets = {};
    T.layerA = this.rt(w, h); T.layerB = this.rt(w, h); T.over = this.rt(w, h);
    T.sample = this.rt(w, h); T.accum = this.rt(w, h);
    T.dofIn = this.rt(hw, hh); T.dofOut = this.rt(hw, hh); T.dof = this.rt(w, h);
    T.ldr = this.rt(w, h, THREE.LinearFilter, THREE.HalfFloatType);
    let bw = hw, bh = hh;
    for (let i = 0; i < 6; i++) {
      T['down' + i] = this.rt(bw, bh); T['up' + i] = this.rt(bw, bh);
      bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1);
    }
  }

  fsMaterial(fragmentShader, uniforms, extra = {}) {
    return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT_FS, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...extra });
  }

  // Full-screen pass. `tiles` splits heavy shaders into separate submissions in render mode.
  pass(material, target, tiles = 1) {
    const r = this.renderer;
    this.fsMesh.material = material;
    r.setRenderTarget(target);
    if (tiles <= 1) { r.render(this.fsScene, this.fsCam); return; }
    const w = target.width, h = target.height, th = Math.ceil(h / tiles);
    target.scissorTest = true;
    for (let i = 0; i < tiles; i++) {
      target.scissor.set(0, i * th, w, Math.min(th, h - i * th));
      r.setRenderTarget(target);
      r.render(this.fsScene, this.fsCam);
      this.sync();
    }
    target.scissorTest = false;
    r.setRenderTarget(target);
  }

  // Block until the GPU has finished, so no single submission can grow too long.
  sync() {
    const gl = this.gl;
    const target = this.renderer.getRenderTarget();
    if (target) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, this._px || (this._px = new Float32Array(4)));
    else gl.finish();
    this.stats.syncs++;
  }

  // Shared uniforms every scene shader receives.
  sceneUniforms(extra = {}) {
    return {
      uRes: { value: new THREE.Vector2() }, uJitter: { value: new THREE.Vector2() }, uRo: { value: new THREE.Vector3() },
      uCamM: { value: new THREE.Matrix3() }, uTanFov: { value: 0.5 }, uTime: { value: 0 }, uEvent: { value: 0 },
      uFocus: { value: 1 }, uZero: { value: 0 }, uLive: { value: this.live ? 1 : 0 }, ...extra,
    };
  }

  setCamera(u, layer, w, h, jitter) {
    const c = layer.cam;
    const b = camBasis(c.p, c.q, c.r || 0, c.up || [0, 1, 0]);
    u.uRes.value.set(w, h);
    u.uJitter.value.set(jitter[0], jitter[1]);
    u.uRo.value.set(c.p[0], c.p[1], c.p[2]);
    u.uCamM.value.set(b.r[0], b.u[0], b.f[0], b.r[1], b.u[1], b.f[1], b.r[2], b.u[2], b.f[2]);
    u.uTanFov.value = Math.tan((c.f * DEG) / 2);
    u.uTime.value = layer.t;
    u.uEvent.value = layer.ev;
    u.uFocus.value = c.d || V.len(V.sub(c.q, c.p));
    if (u.uLive) u.uLive.value = this.live ? 1 : 0;
    layer.basis = b;
  }

  // Render one scene layer (shader plus optional particle/geometry overlay) into `target`.
  renderLayer(layer, target, jitter) {
    const scene = SCENES[layer.scene];
    if (!scene.material) this.initScene(layer.scene);
    const u = scene.material.uniforms;
    this.setCamera(u, layer, target.width, target.height, jitter);
    scene.update(u, layer, this);
    this.pass(scene.material, target, this.live ? 1 : (layer.tiles || scene.tiles || 1));
    return scene.overlay ? scene.overlay(this, layer, target, jitter) : false;
  }

  initScene(name) {
    const s = SCENES[name];
    if (s.material) return;
    const uniforms = this.sceneUniforms(s.uniforms ? s.uniforms(this) : {});
    s.material = this.fsMaterial(GLSL.common + '\n' + GLSL[s.glsl || name] + '\n' + GLSL.main, uniforms);
    if (s.init) s.init(this);
  }

  // Compile every shader up front (in parallel where the driver allows).
  async compileAll(names, onProgress) {
    const list = names || Object.keys(SCENES);
    let done = 0;
    const jobs = list.map(async (n) => {
      this.initScene(n);
      const sc = new THREE.Scene();
      const m = new THREE.Mesh(this.fsMesh.geometry, SCENES[n].material);
      sc.add(m);
      await this.renderer.compileAsync(sc, this.fsCam);
      done++; onProgress && onProgress(done / list.length, n);
    });
    await Promise.all(jobs);
  }

  // The small shaders too (overlays and camera finish), so none is compiled in the middle of playback.
  async compileExtras() {
    const post = new THREE.Scene();
    for (const m of [this.mAccum, this.mPortal, this.mDofPre, this.mDof, this.mDofMix, this.mDown, this.mUp, this.mTone, this.mFinal]) {
      post.add(new THREE.Mesh(this.fsMesh.geometry, m));
    }
    await Promise.all([post, ...OVERLAY_SCENES].map((s) => this.renderer.compileAsync(s, this.fsCam)));
  }

  buildPost() {
    const U = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
    this.mAccum = this.fsMaterial(GLSL.post_accum, U({ tA: null, tOver: null, uWeight: 1, uHasOver: 0, uMembrane: 0, uMemAmt: 0, uMemPhase: 0, uMemGain: 1, uRes: new THREE.Vector2(), uCool: 0 }),
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    this.mPortal = this.fsMaterial(GLSL.post_portal, U({ tA: null, tB: null, uRes: new THREE.Vector2(), uC: new THREE.Vector3(), uN: new THREE.Vector3(), uTx: new THREE.Vector3(), uTy: new THREE.Vector3(), uRad: 1, uRect: new THREE.Vector2(), uShape: 0, uTanFov: 0.5 }));
    this.mDofPre = this.fsMaterial(GLSL.post_dofpre, U({ tHdr: null, uTexel: new THREE.Vector2(), uAperture: 0, uMaxR: 20 }));
    this.mDof = this.fsMaterial(GLSL.post_dof, U({ tHalf: null, uTexel: new THREE.Vector2(), uMaxR: 20, uTaps: 64 }));
    this.mDofMix = this.fsMaterial(GLSL.post_dofmix, U({ tHdr: null, tBlur: null, uAperture: 0, uMaxR: 20 }));
    this.mDown = this.fsMaterial(GLSL.post_down, U({ tSrc: null, uTexel: new THREE.Vector2(), uKaris: 0 }));
    this.mUp = this.fsMaterial(GLSL.post_up, U({ tSrc: null, tBase: null, uTexel: new THREE.Vector2(), uMix: 0.6 }));
    this.mTone = this.fsMaterial(GLSL.post_tone, U({ tHdr: null, tBloom: null, uExposure: 1, uBloom: 0.05, uSat: 1, uContrast: 1, uTint: new THREE.Vector3(1, 1, 1), uVig: 0.25, uRes: new THREE.Vector2(), uFade: 1 }));
    this.mFinal = this.fsMaterial(GLSL.post_final, U({ tLdr: null, tText: null, uSrc: new THREE.Vector2(), uDst: new THREE.Vector2(), uFrame: 0, uGrain: 1, uSharp: 0 }));
  }

  // Render the film at time t. `samples` sub-frames are averaged for motion blur and antialiasing.
  renderFrame(t, { samples, shutter = 0.5 / 60, view = null, output = null } = {}) {
    const T = this.targets;
    const base = director(t, view);
    const N = samples ?? (this.live ? 1 : base.samples);
    const r = this.renderer;
    r.setRenderTarget(T.accum);
    r.setClearColor(0x000000, 0);
    r.clear(true, false, false);
    for (let k = 0; k < N; k++) {
      let tk = N > 1 ? t + (base.shutter ?? shutter) * ((k + 0.5) / N - 0.5) : t;
      // Never blur across a hand-off between scales.
      let st = N > 1 ? director(tk, view) : base;
      if (st.key !== base.key) { tk = t; st = base; }
      const j = N > 1 ? [halton(k + 1, 2) - 0.5, halton(k + 1, 3) - 0.5] : [0, 0];
      const hasOverA = this.renderLayer(st.a, T.layerA, j);
      let src = T.layerA.texture, over = hasOverA ? T.over.texture : null;
      if (st.b) {
        // composite the overlay of A first so B's overlay target is free
        if (over) { this.compose(src, over, T.sample, 0); src = T.sample.texture; over = null; }
        const hasOverB = this.renderLayer(st.b, T.layerB, j);
        let bsrc = T.layerB.texture;
        if (hasOverB) { this.compose(bsrc, T.over.texture, T.dof, 0); bsrc = T.dof.texture; }
        const p = st.portal, m = this.mPortal.uniforms;
        m.tA.value = src; m.tB.value = bsrc; m.uRes.value.set(this.w, this.h);
        m.uC.value.set(...p.c); m.uN.value.set(...p.n); m.uTx.value.set(...p.tx); m.uTy.value.set(...p.ty); m.uRad.value = p.r; m.uShape.value = p.shape || 0;
        m.uRect.value.set(...(p.rect || [1, 1])); m.uTanFov.value = p.tanFov;
        this.pass(this.mPortal, T.ldr);
        src = T.ldr.texture;
      }
      const a = this.mAccum.uniforms;
      a.tA.value = src; a.tOver.value = over; a.uHasOver.value = over ? 1 : 0; a.uWeight.value = 1 / N;
      a.uMembrane.value = st.mem ? st.mem.kind : 0; a.uMemAmt.value = st.mem ? st.mem.amt : 0;
      a.uMemPhase.value = st.mem ? st.mem.phase : 0; a.uMemGain.value = st.mem ? st.mem.gain : 1; a.uRes.value.set(this.w, this.h);
      this.pass(this.mAccum, T.accum);
      if (!this.live) this.sync();
    }
    this.post(t, base, output);
    return base;
  }

  compose(base, over, target, mem) {
    const a = this.mAccum.uniforms;
    this.renderer.setRenderTarget(target); this.renderer.clear(true, false, false);
    a.tA.value = base; a.tOver.value = over; a.uHasOver.value = 1; a.uWeight.value = 1; a.uMembrane.value = mem; a.uMemAmt.value = 0; a.uRes.value.set(this.w, this.h);
    this.pass(this.mAccum, target);
  }

  post(t, st, output) {
    const T = this.targets, look = st.look;
    let hdr = T.accum.texture;
    if (look.aperture > 0.0001) {
      const maxR = Math.min(look.maxCoc ?? 0.03, 0.05) * this.h * 0.5;
      const p = this.mDofPre.uniforms;
      p.tHdr.value = hdr; p.uTexel.value.set(1 / this.w, 1 / this.h); p.uAperture.value = look.aperture * this.h * 0.5; p.uMaxR.value = maxR;
      this.pass(this.mDofPre, T.dofIn);
      const d = this.mDof.uniforms;
      d.tHalf.value = T.dofIn.texture; d.uTexel.value.set(1 / T.dofIn.width, 1 / T.dofIn.height); d.uMaxR.value = maxR; d.uTaps.value = this.live ? 24 : 110;
      this.pass(this.mDof, T.dofOut);
      const m = this.mDofMix.uniforms;
      m.tHdr.value = hdr; m.tBlur.value = T.dofOut.texture; m.uAperture.value = look.aperture * this.h; m.uMaxR.value = maxR * 2;
      this.pass(this.mDofMix, T.dof);
      hdr = T.dof.texture;
    }
    // bloom pyramid
    let src = hdr, sw = this.w, sh = this.h;
    const levels = this.live ? 5 : 6;
    for (let i = 0; i < levels; i++) {
      const d = this.mDown.uniforms;
      d.tSrc.value = src; d.uTexel.value.set(1 / sw, 1 / sh); d.uKaris.value = i === 0 ? 1 : 0;
      this.pass(this.mDown, T['down' + i]);
      src = T['down' + i].texture; sw = T['down' + i].width; sh = T['down' + i].height;
    }
    let acc = T['down' + (levels - 1)];
    for (let i = levels - 2; i >= 0; i--) {
      const u = this.mUp.uniforms;
      u.tSrc.value = acc.texture; u.tBase.value = T['down' + i].texture; u.uTexel.value.set(1 / acc.width, 1 / acc.height); u.uMix.value = look.bloomSpread ?? 0.62;
      this.pass(this.mUp, T['up' + i]);
      acc = T['up' + i];
    }
    const tm = this.mTone.uniforms;
    tm.tHdr.value = hdr; tm.tBloom.value = acc.texture; tm.uExposure.value = Math.pow(2, look.ev ?? 0); tm.uBloom.value = look.bloom ?? 0.04;
    tm.uSat.value = look.sat ?? 1; tm.uContrast.value = look.contrast ?? 1; tm.uTint.value.set(...(look.tint || [1, 1, 1])); tm.uVig.value = look.vig ?? 0.22;
    tm.uRes.value.set(this.w, this.h); tm.uFade.value = look.fade ?? 1;
    this.pass(this.mTone, T.ldr);
    this.overlay.draw(t, st);
    const f = this.mFinal.uniforms;
    f.tLdr.value = T.ldr.texture; f.tText.value = this.overlay.texture; f.uSrc.value.set(this.w, this.h);
    f.uDst.value.set(output ? output.width : this.W, output ? output.height : this.H);
    f.uFrame.value = Math.floor(t * 60 + 0.5); f.uGrain.value = look.grain ?? 1; f.uSharp.value = this.live && this.w < this.W ? 0.35 : 0;
    this.pass(this.mFinal, output);
  }
}

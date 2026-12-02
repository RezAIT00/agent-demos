// ---------------------------------------------------------------------------
// One lighting sample of the scene: shadows -> reflection -> G-buffer -> AO ->
// lighting -> wet reflections -> ocean -> atmosphere -> transparent things.
// ---------------------------------------------------------------------------
const QUALITY = {
  performance: { scale: 0.75, dome: [1536, 384], cloudSteps: 40, shadow: [1536, 2048], pointTile: 192, aoSamples: 7, ssr: 0, volSteps: 14, ocean: 'performance', reflScale: 0.33, amortize: 16, taa: true, fx: 0.45 },
  high: { scale: 1.0, dome: [2048, 560], cloudSteps: 52, shadow: [2048, 3072], pointTile: 256, aoSamples: 10, ssr: 20, volSteps: 22, ocean: 'high', reflScale: 0.5, amortize: 16, taa: true, fx: 1.0 },
  ultra: { scale: 1.3, dome: [3072, 800], cloudSteps: 72, shadow: [3072, 4096], pointTile: 384, aoSamples: 14, ssr: 28, volSteps: 28, ocean: 'ultra', reflScale: 0.5, amortize: 12, taa: true, fx: 1.0 },
  film: { scale: 1.5, dome: [4096, 1024], cloudSteps: 96, shadow: [4096, 4096], pointTile: 512, aoSamples: 14, ssr: 30, volSteps: 30, ocean: 'film', reflScale: 0.5, amortize: 1, taa: false, fx: 1.0 },
};

class Pipeline {
  constructor(world, sky, ocean) {
    this.world = world; this.skySys = sky; this.ocean = ocean;
    this.shadows = new Shadows();
    this.gbufU = makeGbufUniforms();
    this.mAO = fsPass(FS_AO, Object.assign({ uRes: { value: new THREE.Vector2() }, uSamples: { value: 10 }, uProjScale: { value: 1000 } }, this.gbufU));
    this.mBlur = fsMat(FS_AOBLUR, { uTex: { value: null }, uDir: { value: new THREE.Vector2() } });
    const lu = Object.assign({ uAO: { value: blackTex }, uReflPass: { value: 0 }, uHasSky: { value: 1 } }, this.gbufU);
    this.mLight = fsPass(FS_LIGHT, lu, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    this.mSSR = fsPass(FS_SSR, Object.assign({ uColor: { value: null }, uAO: { value: null }, uRes: { value: new THREE.Vector2() }, uSteps: { value: 20 } }, this.gbufU));
    this.mCopy = fsMat(`out vec4 o; uniform sampler2D uTex; void main(){ o = textureLod(uTex, vUv, 0.0); }`, { uTex: { value: null } });
    this.mFog = fsPass(FS_FOG, {
      uColor: { value: null }, uDepthT: { value: null }, uInvViewProj: this.gbufU.uInvViewProj,
      uLHPos: { value: V3() }, uLHDir: { value: V3(1, 0, 0) }, uLHInfo: { value: new THREE.Vector4() },
      uRoomInfo: { value: new THREE.Vector4() }, uPrism: { value: vec4Array(12) }, uPrismCount: { value: 0 }, uPrismCol: { value: V3() },
      uUnderState: { value: 0 }, uSteps: { value: 20 }, uShafts: { value: blackTex }, uRays: { value: 0 }, uRayMean: { value: 0.5 }, uCloudBaseY: { value: 900 },
    }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    const fu = this.mFog.uniforms;
    this.mShafts = fsPass(FS_SHAFTS, { uDepthT: { value: null }, uInvViewProj: this.gbufU.uInvViewProj, uRoomInfo: fu.uRoomInfo, uPrism: fu.uPrism, uPrismCount: fu.uPrismCount, uPrismCol: fu.uPrismCol, uSteps: fu.uSteps });
    this.mShaftBlur = fsMat(FS_SHAFTBLUR, { uTex: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.reflCam = new THREE.PerspectiveCamera();
    this.w = 0; this.h = 0;
  }
  setQuality(q) {
    this.q = q;
    this.shadows.setQuality(q);
    this.skySys.setQuality(q);
    this.ocean.setDetail(q.ocean);
    this.mAO.uniforms.uSamples.value = q.aoSamples;
    this.mSSR.uniforms.uSteps.value = q.ssr;
    this.mFog.uniforms.uSteps.value = q.volSteps;
  }
  resize(w, h) {
    if (this.w === w && this.h === h && this.rq === this.q.reflScale) return;
    this.w = w; this.h = h; this.rq = this.q.reflScale;
    if (this.targets) this.targets.forEach(t => t.dispose());
    const hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1);
    const rw = Math.max(2, Math.round(w * this.q.reflScale)), rh = Math.max(2, Math.round(h * this.q.reflScale));
    this.gbuf = new GBuffer(w, h);
    this.rgbuf = new GBuffer(rw, rh);
    this.lit = makeRT(w, h, { depthTex: true });
    this.tmp = makeRT(w, h);
    this.behind = makeRT(w, h);
    this.out = makeRT(w, h, { depthTex: true });
    this.ao = [makeRT(hw, hh), makeRT(hw, hh)];
    this.refl = makeRT(rw, rh, { mip: true, depth: true });
    this.shafts = [makeRT(hw, hh), makeRT(hw, hh)];
    this.targets = [this.gbuf.rt, this.rgbuf.rt, this.lit, this.tmp, this.behind, this.out, this.ao[0], this.ao[1], this.refl, this.shafts[0], this.shafts[1]];
  }
  copy(src, dst) { this.mCopy.uniforms.uTex.value = src; runPass(this.mCopy, dst); }

  renderReflection(camera) {
    const rc = this.reflCam, world = this.world;
    rc.fov = camera.fov; rc.aspect = camera.aspect; rc.near = camera.near; rc.far = camera.far;
    rc.projectionMatrix.copy(camera.projectionMatrix); rc.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    const e = camera.matrixWorld.elements;
    const right = V3(e[0], -e[1], e[2]), up = V3(-e[4], e[5], -e[6]), back = V3(e[8], -e[9], e[10]);
    const m = new THREE.Matrix4().makeBasis(right, up, back);
    m.setPosition(camera.position.x, -camera.position.y, camera.position.z);
    rc.matrixAutoUpdate = false; rc.matrixWorldAutoUpdate = false;
    rc.matrix.copy(m); rc.matrixWorld.copy(m); rc.matrixWorldInverse.copy(m).invert();
    rc.position.set(camera.position.x, -camera.position.y, camera.position.z);
    U.uClipPlane.value.set(0, 1, 0, 0.12);
    const camSave = U.uCamPos.value.clone();
    U.uCamPos.value.copy(rc.position);
    world.setPass('refl');
    renderer.setRenderTarget(this.rgbuf.rt);
    renderer.setClearColor(0x000000, 0); renderer.clear();
    renderer.render(world.scene, rc);
    U.uClipPlane.value.set(0, 0, 0, 1e9);
    const lu = this.mLight.uniforms;
    this.rgbuf.bindTo(this.gbufU); setCamUniforms(this.gbufU, rc);
    lu.uReflPass.value = 1; lu.uHasSky.value = 0;
    runPass(this.mLight, this.refl);
    lu.uReflPass.value = 0; lu.uHasSky.value = 1;
    U.uCamPos.value.copy(camSave);
  }

  // frame: per-sample state prepared by the director
  render(camera, frame) {
    const q = this.q, world = this.world;
    renderer.autoClear = false;
    U.uCamPos.value.copy(camera.position);
    U.uViewport.value.set(this.w, this.h);
    U.uPixelAngle.value = 2 * Math.tan(camera.fov * DEG / 2) / this.h;
    // shadows
    this.shadows.renderKey(world, frame.keyDir, frame.shadowFocus, frame.shadowHalf0, frame.shadowCenter, 50);
    this.shadows.renderPoints(world, frame.shadowLamps);
    // planar reflection of the ship (skipped when the lens is under water or below decks)
    const o = this.ocean.extra;
    if (frame.reflection) {
      o.uReflTex.value = blackTex;
      this.renderReflection(camera);
    }
    // opaque G-buffer
    world.setPass('gbuf');
    renderer.setRenderTarget(this.gbuf.rt);
    renderer.setClearColor(0x000000, 0); renderer.clear();
    renderer.render(world.scene, camera);
    this.gbuf.bindTo(this.gbufU); setCamUniforms(this.gbufU, camera);
    // ambient occlusion
    const ao = this.mAO.uniforms;
    ao.uRes.value.set(this.ao[0].width, this.ao[0].height);
    ao.uProjScale.value = this.ao[0].height / (2 * Math.tan(camera.fov * DEG / 2));
    runPass(this.mAO, this.ao[0]);
    this.mBlur.uniforms.uTex.value = this.ao[0].texture; this.mBlur.uniforms.uDir.value.set(1 / this.ao[0].width, 0);
    runPass(this.mBlur, this.ao[1]);
    this.mBlur.uniforms.uTex.value = this.ao[1].texture; this.mBlur.uniforms.uDir.value.set(0, 1 / this.ao[0].height);
    runPass(this.mBlur, this.ao[0]);
    // lighting
    this.mLight.uniforms.uAO.value = this.ao[0].texture;
    runPass(this.mLight, this.lit);
    // wet reflections
    if (q.ssr > 0 && frame.wet > 0.08) {
      const s = this.mSSR.uniforms;
      s.uColor.value = this.lit.texture; s.uAO.value = this.ao[0].texture; s.uRes.value.set(this.w, this.h);
      runPass(this.mSSR, this.tmp);
      this.copy(this.tmp.texture, this.lit);
    }
    // ocean over the opaque scene, refracting what lies below the surface
    this.copy(this.lit.texture, this.behind);
    if (frame.ocean !== false) {
      this.ocean.setCamera(camera);
      o.uSceneColor.value = this.behind.texture; o.uSceneDepth.value = this.gbuf.depth; o.uReflTex.value = frame.reflection ? this.refl.texture : clearTex;
      o.uRes.value.set(this.w, this.h); o.uNearFar.value.set(camera.near, camera.far);
      renderer.setRenderTarget(this.lit);
      renderer.render(this.ocean.scene, camera);
      o.uSceneColor.value = blackTex; o.uSceneDepth.value = blackTex;
    }
    // light shafts below decks
    const f = this.mFog.uniforms;
    f.uShafts.value = blackTex;
    if (f.uRoomInfo.value.x > 0.5 && f.uRoomInfo.value.y > 0) {
      this.mShafts.uniforms.uDepthT.value = this.lit.depthTexture;
      runPass(this.mShafts, this.shafts[0]);
      const b = this.mShaftBlur.uniforms;
      b.uTex.value = this.shafts[0].texture; b.uDir.value.set(1.4 / this.shafts[0].width, 0);
      runPass(this.mShaftBlur, this.shafts[1]);
      b.uTex.value = this.shafts[1].texture; b.uDir.value.set(0, 1.4 / this.shafts[0].height);
      runPass(this.mShaftBlur, this.shafts[0]);
      f.uShafts.value = this.shafts[0].texture;
    }
    // atmosphere
    f.uColor.value = this.lit.texture; f.uDepthT.value = this.lit.depthTexture;
    runPass(this.mFog, this.out);
    // forward: glass, ropes, spray, rain, splashes, bolts
    this.copy(this.out.texture, this.behind);
    U.uSoftDepth.value = this.lit.depthTexture; U.uSceneBehind.value = this.behind.texture;
    renderer.setRenderTarget(this.out);
    renderer.render(world.fx, camera);
    U.uSoftDepth.value = blackTex; U.uSceneBehind.value = blackTex;
    return this.out;
  }
}

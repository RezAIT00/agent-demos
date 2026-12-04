// ---------------------------------------------------------------------------
// engine.js — the frame pipeline. For every shutter sub-sample:
//   analytic sky/planet/rings -> stars -> G-buffer (reversed Z) -> half-res AO
//   -> deferred lighting -> forward effects -> refractive shields ->
//   distortion -> accumulate. Post-processing runs once per frame.
// Everything is rendered camera-relative; `root` carries minus the camera
// position so that sector coordinates stay in metres.
// ---------------------------------------------------------------------------
const LAYER_OPAQUE = 0, LAYER_FWD = 1, LAYER_LAMP = 2, LAYER_REFRACT = 3, LAYER_DISTORT = 4;

// uniforms shared by all effect materials
const FX_U = {
  uTime: GLOBAL_U.uTime, uNoise3: GLOBAL_U.uNoise3,
  uCamPos: { value: new THREE.Vector3() }, uShutter: { value: 1 / 120 },
  uPixAng: { value: 0.001 },
};

class Engine {
  constructor(canvas, opts = {}) {
    initRenderer(canvas);
    this.canvas = canvas;
    const t0 = performance.now();
    NOISE3 = makeNoise3D(128);
    GLOBAL_U.uNoise3.value = NOISE3;
    const bandTex = makeBandTexture();
    this.ringTex = makeRingTexture();
    const planetTex = bakePlanet(opts.planetRes || 8192, bandTex);
    const skyCube = bakeSkyCube(opts.skyRes || 1536);
    MOON.pos.set(-90000, 52000, 40000);
    this.bg = makeBackgroundPass({ planetTex, ringTex: this.ringTex, skyCube });
    this.bg.u.uNoise3.value = NOISE3;
    this.stars = makeStars(70000);
    const s = this.stars.u;
    s.uRingTex.value = this.ringTex;
    s.uRingRange.value.set(RING_IN, RING_OUT);
    s.uPlanetR.value = PLANET_R;
    s.uOblate.value = OBLATE;
    s.uSunDir.value.copy(SUN_DIR);
    this.aoPass = makeAOPass();
    this.aoBlur = makeAOBlur();
    this.light = makeLightingPass();
    this.lights = new LightList();
    this.post = new PostChain();
    this.shadowSize = 0;
    this.setShadowSize(opts.shadowSize || 4096);
    this.envRT = new THREE.WebGLCubeRenderTarget(256, {
      type: THREE.HalfFloatType, generateMipmaps: true, depthBuffer: false,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    });
    this.envKm = null;
    this.copyPass = makePass('precision highp float; in vec2 vUv; uniform sampler2D uTex; layout(location=0) out vec4 o; void main(){ o = texture(uTex, vUv); }', { uTex: { value: null } });

    this.camera = new THREE.Camera();
    this.camera.matrixAutoUpdate = false;
    this.camera.matrixWorldAutoUpdate = false;
    this.scene = new THREE.Scene();
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.casters = [];
    this.rw = 0; this.rh = 0;
    this.view = {
      pos: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(), fwd: new THREE.Vector3(),
      camKm: new THREE.Vector3(), tanx: 1, tany: 1, jx: 0, jy: 0, pixAng: 0.001,
    };
    this.stats = { calls: 0, tris: 0 };
    gl.finish();
    console.log('init engine ms', (performance.now() - t0).toFixed(0), GPU_INFO);
  }

  setShadowSize(n) {
    if (n === this.shadowSize) return;
    if (this.shadows) this.shadows.dispose();
    this.shadows = new ShadowCascades(n);
    this.shadowSize = n;
  }

  setSize(rw, rh) {
    if (rw === this.rw && rh === this.rh) return;
    this.rw = rw; this.rh = rh;
    const drop = [this.bgRT, this.gbuf, this.aoRT, this.aoRT2, this.hdr, this.copyRT, this.distRT];
    drop.forEach((r) => r && r.dispose());
    this.bgRT = makeRT(rw, rh);
    const depth = new THREE.DepthTexture(rw, rh, THREE.FloatType);
    this.gbuf = new THREE.WebGLRenderTarget(rw, rh, {
      count: 4, type: THREE.HalfFloatType, format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, depthTexture: depth,
    });
    this.gbuf.textures[3].type = THREE.FloatType;
    for (const t of this.gbuf.textures) t.generateMipmaps = false;
    const hw = Math.max(2, rw >> 1), hh = Math.max(2, rh >> 1);
    this.aoRT = makeRT(hw, hh);
    this.aoRT2 = makeRT(hw, hh);
    this.hdr = makeRT(rw, rh, { depthBuffer: false });
    this.copyRT = makeRT(rw, rh);
    this.distRT = makeRT(hw, hh);
    this.post.resize(rw, rh);
  }

  // assign layers and collect shadow casters; call after building the world
  register(object) {
    this.root.add(object);
    object.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      const m = o.material;
      if (m.userData.lamp) o.layers.set(LAYER_LAMP);
      else if (o.userData.layer !== undefined) o.layers.set(o.userData.layer);
      else if (m.transparent) o.layers.set(LAYER_FWD);
      else if (m.userData.depth) this.casters.push(o);
      else o.layers.set(LAYER_LAMP);   // opaque but casts no shadow
      if (o.userData.order !== undefined) o.renderOrder = o.userData.order;
    });
  }

  // The reflection cube belongs to the sector, never to the previous frame:
  // fixed position and fixed time keep renderAt(t) independent of history.
  updateEnv(sectorKm) {
    if (this.envKm && this.envKm.distanceToSquared(sectorKm) < 1e-6) return;
    this.envKm = sectorKm.clone();
    const u = this.bg.u;
    u.uCamKm.value.copy(sectorKm);
    u.uTime.value = 20;
    u.uSample.value = 0;
    u.uSweepCol.value.set(0, 0, 0, 0);
    u.uDawn.value.set(0, 0);
    u.uNoSun.value = 1;
    u.uPixAng.value = 2 / this.envRT.width;
    u.uSteps.value = 12;
    u.uHaze.value = 0;
    u.uRingNear.value = 0.01;
    for (let f = 0; f < 6; f++) {
      u.uCubeFace.value = f;
      this.bg.render(this.envRT, f);
    }
    u.uCubeFace.value = -1;
    u.uNoSun.value = 0;
  }

  // cam: {pos, fwd, up, focal (mm on a 36 mm gate), sectorKm}
  computeView(cam, px, py) {
    const v = this.view;
    v.pos.copy(cam.pos);
    v.fwd.copy(cam.fwd).normalize();
    v.right.crossVectors(v.fwd, cam.up).normalize();
    v.up.crossVectors(v.right, v.fwd).normalize();
    v.tanx = 18 / cam.focal;
    v.tany = v.tanx * this.rh / this.rw;
    v.jx = (-2 * px) / this.rw;
    v.jy = (-2 * py) / this.rh;
    v.pixAng = (2 * v.tanx) / this.rw;
    v.camKm.copy(cam.pos).multiplyScalar(0.001).add(cam.sectorKm);
    const c = this.camera;
    const near = 0.5;
    c.projectionMatrix.set(1 / v.tanx, 0, v.jx, 0, 0, 1 / v.tany, v.jy, 0, 0, 0, 0, near, 0, 0, -1, 0);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const back = v.fwd.clone().negate();
    c.matrixWorld.makeBasis(v.right, v.up, back);
    c.matrixWorldInverse.copy(c.matrixWorld).transpose();
    return v;
  }

  // project a sector-space point; returns {x, y (uv), z (view depth)}
  project(p) {
    const v = this.view;
    const d = V3().copy(p).sub(v.pos);
    const z = d.dot(v.fwd);
    return {
      x: (d.dot(v.right) / z / v.tanx - v.jx) * 0.5 + 0.5,
      y: (d.dot(v.up) / z / v.tany - v.jy) * 0.5 + 0.5,
      z,
    };
  }

  _setViewUniforms(state, sampleIndex) {
    const v = this.view;
    const proj = [v.tanx, v.tany, v.jx, v.jy];
    GLOBAL_U.uPixAng.value = v.pixAng * Math.max(1, this.rw / 1920);
    FX_U.uCamPos.value.copy(v.pos);
    FX_U.uPixAng.value = v.pixAng;

    const u = this.bg.u;
    u.uCamKm.value.copy(v.camKm);
    u.uRight.value.copy(v.right); u.uUp.value.copy(v.up); u.uFwd.value.copy(v.fwd);
    u.uProj.value.set(...proj);
    u.uPixAng.value = v.pixAng;
    u.uTime.value = state.worldTime;
    u.uHaze.value = state.haze || 0;
    u.uRingNear.value = state.ringNear || 0.01;
    u.uSteps.value = this.quality.bgSteps;
    u.uSample.value = sampleIndex;
    if (state.dawn) u.uDawn.value.set(state.dawn[0], state.dawn[1]);
    else u.uDawn.value.set(0, 0);
    if (state.sweep) u.uSweep.value.copy(state.sweep);
    if (state.sweepCol) u.uSweepCol.value.copy(state.sweepCol);
    else u.uSweepCol.value.set(0, 0, 0, 0);

    const s = this.stars.u;
    s.uRight.value.copy(v.right); s.uUp.value.copy(v.up); s.uFwd.value.copy(v.fwd);
    s.uProj.value.set(...proj);
    s.uRes.value.set(this.rw, this.rh);
    s.uPxScale.value = Math.max(0.75, this.rw / 1920);
    s.uCamKm.value.copy(v.camKm);
    s.uMoon.value.set(MOON.pos.x, MOON.pos.y, MOON.pos.z, MOON.radius);
    s.uGain.value = state.starGain ?? 1;

    FWD_U.uRightF.value.copy(v.right); FWD_U.uUpF.value.copy(v.up); FWD_U.uFwdF.value.copy(v.fwd);
    FWD_U.uProjF.value.set(...proj);
    FWD_U.uResT.value.set(this.rw, this.rh);
    FWD_U.uGDt.value = this.gbuf.textures[3];
    FWD_U.uEnvF.value = this.envRT.texture;
    FWD_U.uSceneCopy.value = this.copyRT.texture;
  }

  _planetShine(L) {
    const km = this.view.camKm;
    const dist = km.length();
    const toPlanet = km.clone().multiplyScalar(-1 / dist);
    const phase = 0.5 * (1 + SUN_DIR.dot(km) / dist);
    L.uPlanetDir.value.copy(toPlanet);
    L.uPlanetSin.value = clamp(PLANET_R / dist, 0, 0.98);
    L.uPlanetCol.value.set(0.30, 0.215, 0.135).multiplyScalar(0.15 + 0.85 * phase);
    FWD_U.uPlanetDirF.value.copy(toPlanet);
    FWD_U.uPlanetColF.value.copy(L.uPlanetCol.value);
  }

  _renderSample(state, sampleIndex) {
    const v = this.view;
    this.root.position.copy(v.pos).negate();
    this.scene.updateMatrixWorld(true);

    // sky, planet, rings, stars
    this.bg.render(this.bgRT);
    renderer.setRenderTarget(this.bgRT);
    renderer.render(this.stars.mesh, fsCamera);

    // G-buffer
    const cam = this.camera;
    renderer.setRenderTarget(this.gbuf);
    renderer.setClearColor(0x000000, 0);
    renderer.state.buffers.depth.setClear(0);
    renderer.clear(true, true, false);
    cam.layers.set(LAYER_OPAQUE);
    cam.layers.enable(LAYER_LAMP);
    renderer.render(this.scene, cam);
    renderer.state.buffers.depth.setClear(1);

    // ambient occlusion
    const a = this.aoPass.u;
    a.uNormal.value = this.gbuf.textures[1];
    a.uDepth.value = this.gbuf.textures[3];
    a.uRight.value.copy(v.right); a.uUp.value.copy(v.up); a.uFwd.value.copy(v.fwd);
    a.uProj.value.set(v.tanx, v.tany, v.jx, v.jy);
    a.uTexel.value.set(1 / this.rw, 1 / this.rh);
    a.uSample.value = sampleIndex;
    a.uSteps.value = this.quality.aoSteps;
    this.aoPass.render(this.aoRT);
    const b = this.aoBlur.u;
    b.uTex.value = this.aoRT.texture;
    b.uDir.value.set(1 / this.aoRT.width, 0);
    this.aoBlur.render(this.aoRT2);
    b.uTex.value = this.aoRT2.texture;
    b.uDir.value.set(0, 1 / this.aoRT.height);
    this.aoBlur.render(this.aoRT);

    // deferred lighting
    const L = this.light.u;
    L.uGA.value = this.gbuf.textures[0];
    L.uGB.value = this.gbuf.textures[1];
    L.uGC.value = this.gbuf.textures[2];
    L.uGD.value = this.gbuf.textures[3];
    L.uBg.value = this.bgRT.texture;
    L.uAO.value = this.aoRT.texture;
    L.uEnv.value = this.envRT.texture;
    const sh = this.shadows;
    L.uShadow0.value = sh.targets[0].depthTexture;
    L.uShadow1.value = sh.targets[1].depthTexture;
    L.uShadow2.value = sh.targets[2].depthTexture;
    L.uShadowM0.value.copy(sh.matrices[0]);
    L.uShadowM1.value.copy(sh.matrices[1]);
    L.uShadowM2.value.copy(sh.matrices[2]);
    L.uTexelW.value.fromArray(sh.texel);
    L.uRangeW.value.fromArray(sh.range);
    L.uShadowShift.value.copy(v.pos).sub(this.shadowPos);
    L.uRight.value.copy(v.right); L.uUp.value.copy(v.up); L.uFwd.value.copy(v.fwd);
    L.uProj.value.set(v.tanx, v.tany, v.jx, v.jy);
    L.uCamKm.value.copy(v.camKm);
    L.uHaze.value = state.haze || 0;
    L.uSample.value = sampleIndex;
    L.uContact.value = this.quality.contact ? 1 : 0;
    L.uTime.value = state.worldTime;
    L.uAspect.value = this.rw / this.rh;
    this._planetShine(L);
    this.lights.upload(this.light, v.pos);
    let n = 0;
    for (const l of state.lenses || []) {
      if (n >= MAX_LENS) break;
      const p = this.project(l.pos);
      if (p.z <= l.radius * 0.2) continue;
      const r = l.radius / p.z / (2 * v.tany);
      if (p.x < -1 || p.x > 2 || p.y < -1 || p.y > 2) continue;
      L.uLens.value[n++].set(p.x, p.y, r, l.type || 0);
    }
    L.uNumLens.value = n;
    this.light.render(this.hdr);

    // forward effects
    renderer.setRenderTarget(this.hdr);
    cam.layers.set(LAYER_FWD);
    renderer.render(this.scene, cam);

    if (state.refract) {
      this.copyPass.u.uTex.value = this.hdr.texture;
      this.copyPass.render(this.copyRT);
      renderer.setRenderTarget(this.hdr);
      cam.layers.set(LAYER_REFRACT);
      renderer.render(this.scene, cam);
    }
    if (state.distort) {
      clearTarget(this.distRT, 0x000000, 0);
      cam.layers.set(LAYER_DISTORT);
      renderer.setRenderTarget(this.distRT);
      renderer.render(this.scene, cam);
      return this.distRT.texture;
    }
    return null;
  }

  // visibility of the star disc against the planet (analytic, a few samples)
  _sunInfo() {
    const v = this.view;
    const z = SUN_DIR.dot(v.fwd);
    if (z < 0.25) return null;
    const x = (SUN_DIR.dot(v.right) / z / v.tanx) * 0.5 + 0.5;
    const y = (SUN_DIR.dot(v.up) / z / v.tany) * 0.5 + 0.5;
    const edge = Math.max(0, Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5)) - 0.5);
    let vis = 1 - clamp(edge / 0.22);
    const e1 = V3(0, 1, 0).cross(SUN_DIR).normalize(), e2 = SUN_DIR.clone().cross(e1);
    const ro = V3(v.camKm.x, v.camKm.y / OBLATE, v.camKm.z);
    let seen = 0;
    const N = 24, R = 0.0052;
    for (let i = 0; i < N; i++) {
      const r = Math.sqrt((i + 0.5) / N) * R, a = i * 2.39996;
      const d = SUN_DIR.clone().addScaledVector(e1, Math.cos(a) * r).addScaledVector(e2, Math.sin(a) * r);
      const rd = V3(d.x, d.y / OBLATE, d.z).normalize();
      const bb = ro.dot(rd), cc = ro.lengthSq() - PLANET_R * PLANET_R, h = bb * bb - cc;
      if (!(h > 0 && -bb - Math.sqrt(h) > 0)) seen++;
    }
    vis *= seen / N;
    return { x, y, vis };
  }

  // Render one frame of `world` at time t.
  // q: {samples, shutter, shadows, bgSteps, aoSteps, contact, fxaa, jitter}
  renderFrame(world, t, q, output = null) {
    this.quality = q;
    const range = world.shotRange(t);
    const N = q.samples;
    const shutter = q.shutter ?? 1 / 120;
    this.baseShutter = shutter / N;
    FX_U.uShutter.value = Math.max(1e-4, shutter / N);

    // shadow maps once, at the centre of the exposure
    let state = world.pose(t, this);
    this.computeView(state.cam, 0, 0);
    this.updateEnv(state.cam.sectorKm);
    this.root.position.copy(this.view.pos).negate();
    this.scene.updateMatrixWorld(true);
    this.shadowPos = (this.shadowPos || V3()).copy(this.view.pos);
    this.shadows.setup(state.shadow, this.view.pos);
    this.shadows.render(this.scene, this.casters.filter((m) => m.visible));

    this.post.beginAccum();
    const baseSeed = Math.round(t * 600);
    for (let i = 0; i < N; i++) {
      let ti = t;
      if (N > 1) ti = clamp(t + ((i + 0.5) / N - 0.5) * shutter, range[0], range[1] - 1e-4);
      if (N > 1) state = world.pose(ti, this);
      const jx = N > 1 ? halton(i + 1, 2) - 0.5 : 0;
      const jy = N > 1 ? halton(i + 1, 3) - 0.5 : 0;
      this.computeView(state.cam, jx, jy);
      this._setViewUniforms(state, i + (q.seedFrames ? baseSeed % 64 : 0));
      const dist = this._renderSample(state, i);
      this.post.addSample(this.hdr.texture, dist, 1 / N);
    }
    const g = state.grade || {};
    const sun = this._sunInfo();
    if (sun) sun.vis *= state.sunVis ?? 1;
    let dof = null;
    const cam = state.cam;
    if (cam.fstop && cam.focus) {
      const f = cam.focal, focusMm = cam.focus * 1000;
      const coc = (f / cam.fstop) * (f / Math.max(focusMm - f, 1)); // mm on the gate
      const px = (coc / 36) * this.rw * 0.5;
      dof = { focus: cam.focus, cocScale: px, maxPx: Math.min(px * 1.5, 18 * this.rw / 1920), depth: this.gbuf.textures[3] };
    }
    this.post.finish(Object.assign({
      exposure: 1, sun, dof, frame: Math.round(t * 60), fxaa: q.fxaa, occlusion: this.gbuf.textures[3],
    }, g), output);
  }
}

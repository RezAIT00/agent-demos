// Owns the render targets and runs one view through the passes. The film adds many
// jittered sub-frames (anti-aliasing, lens aperture, shutter); the live page uses one
// sample per frame with temporal reprojection.
import * as THREE from 'three';
import { makePasses } from './passes.js';

export const NPL = 48;

export function sharedUniforms() {
  const v = (x) => ({ value: x });
  const black3d = new THREE.Data3DTexture(new Uint16Array(4), 1, 1, 1);
  black3d.format = THREE.RGBAFormat; black3d.type = THREE.HalfFloatType; black3d.needsUpdate = true;
  const forest = new THREE.DataArrayTexture(new Float32Array(8), 1, 1, 8);
  forest.format = THREE.RedFormat; forest.type = THREE.FloatType; forest.needsUpdate = true;
  return {
    uTime: v(0), uFrame: v(0), uPixel: v(0.001), uResolution: v(new THREE.Vector2(1, 1)), uReversed: v(1),
    uCam: v(new THREE.Vector3()), uProjInv: v(new THREE.Matrix4()), uViewInv: v(new THREE.Matrix4()),
    uViewProj: v(new THREE.Matrix4()), uView: v(new THREE.Matrix4()),
    uDepth: v(null), uAlbedo: v(null),
    // height haze: density at ground, scale height, ground mist density, mist height
    uFog: v(new THREE.Vector4(0.00017, 700, 0.00055, 24)),
    uSkyZenith: v(new THREE.Vector3(0.0038, 0.0090, 0.0200)), uSkyHorizon: v(new THREE.Vector3(0.0145, 0.0265, 0.0420)),
    uDawn: v(new THREE.Vector3(0.062, 0.029, 0.0095)), uDawnDir: v(new THREE.Vector2(-0.6, -0.8)), uSkyGain: v(1),
    uTowers: v(null), uTowerLight: v(null), uClusters: v(null), uResid: v(null), uMono: v(null),
    uTowerCount: v(0), uClusterCount: v(0), uTowerX0: v(0), uTowerDX: v(40), uShaftGain: v(2.2), uVolGain: v(1),
    uVolG: v(black3d), uVolF: v(black3d), uVolGMin: v(new THREE.Vector3()), uVolGSize: v(new THREE.Vector3(1, 1, 1)),
    uVolFMin: v(new THREE.Vector3()), uVolFSize: v(new THREE.Vector3(1, 1, 1)),
    uForestMaps: v(forest), uForestCentre: v(new THREE.Vector2()), uForestSize: v(540), uForestGain: v(1),
    uPL: v(Array.from({ length: NPL }, () => new THREE.Vector4())), uPLC: v(Array.from({ length: NPL }, () => new THREE.Vector3())),
    uPLCount: v(0), uHazeScatter: v(0.62), uResidScale: v(0.2), uFocusTower: v(0),
    uFire: v(new Array(8).fill(-100)), uLayerGain: v(new Array(8).fill(1)), uForestFire: v(new Array(8).fill(-100)),
  };
}

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export class Pipeline {
  constructor(canvas, shared, { preserve = false } = {}) {
    const renderer = new THREE.WebGLRenderer({
      canvas, antialias: false, alpha: false, depth: false, stencil: false,
      powerPreference: 'high-performance', reversedDepthBuffer: true, preserveDrawingBuffer: preserve,
    });
    renderer.autoClear = false;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setPixelRatio(1);
    renderer.debug.checkShaderErrors = true;
    this.renderer = renderer;
    this.shared = shared;
    this.reversed = renderer.capabilities.reversedDepthBuffer === true;
    shared.uReversed.value = this.reversed ? 1 : 0;
    this.passes = makePasses(shared, NPL);
    this.quad = new THREE.BufferGeometry();
    this.quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.fsMesh = new THREE.Mesh(this.quad, this.passes.add);
    this.fsMesh.frustumCulled = false;
    this.fsScene = new THREE.Scene();
    this.fsScene.add(this.fsMesh);
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fsCam._reversedDepth = this.reversed;
    this.fsCam.updateProjectionMatrix();
    this.captionTex = null;
    this.size = null;
    this.historyValid = false;
  }

  makeCamera(fov, aspect) {
    const cam = new THREE.PerspectiveCamera(fov, aspect, 0.35, 40000);
    cam._reversedDepth = this.reversed;      // set up front so three never rebuilds our jittered matrix
    cam.updateProjectionMatrix();
    return cam;
  }

  resize(w, h, outW, outH) {
    if (this.size && this.size.w === w && this.size.h === h && this.size.outW === outW && this.size.outH === outH) return;
    this.dispose();
    this.size = { w, h, outW, outH };
    this.renderer.setSize(outW, outH, false);
    const rt = (W, H, opts = {}) => new THREE.WebGLRenderTarget(W, H, {
      type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...opts });
    const depth = new THREE.DepthTexture(w, h, THREE.FloatType);
    depth.minFilter = depth.magFilter = THREE.NearestFilter;
    const g = new THREE.WebGLRenderTarget(w, h, {
      count: 3, depthTexture: depth, depthBuffer: true, stencilBuffer: false,
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    g.textures[0].type = THREE.UnsignedByteType;
    g.textures[1].type = THREE.HalfFloatType;
    g.textures[2].type = THREE.HalfFloatType;
    this.g = g;
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    this.ao = rt(hw, hh, { format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.lit = rt(w, h);
    this.refl = rt(w, h);
    this.haze = rt(hw, hh);
    this.hdr = rt(w, h);
    this.accum = [rt(w, h), rt(w, h)];
    this.bloom = [];
    let bw = hw, bh = hh;
    for (let i = 0; i < 7 && Math.min(bw, bh) > 4; i++) { this.bloom.push(rt(bw, bh)); bw = Math.ceil(bw / 2); bh = Math.ceil(bh / 2); }
    this.shared.uDepth.value = depth;
    this.shared.uAlbedo.value = g.textures[0];
    this.shared.uResolution.value.set(w, h);
    this.historyValid = false;
  }

  dispose() {
    if (!this.size) return;
    for (const t of [this.g, this.ao, this.lit, this.refl, this.haze, this.hdr, ...this.accum, ...this.bloom]) t.dispose();
    this.size = null;
  }

  pass(material, target, clear = false) {
    this.fsMesh.material = material;
    this.renderer.setRenderTarget(target);
    if (clear) this.renderer.clear(true, false, false);
    this.renderer.render(this.fsScene, this.fsCam);
  }

  // Pose the camera for one sub-sample: sub-pixel jitter and a point on the lens aperture,
  // with the focus plane held still.
  prepareCamera(camera, sample, total, aperture, focus) {
    const { w, h } = this.size;
    camera.updateProjectionMatrix();
    const jx = total > 1 ? halton(sample + 1, 2) - 0.5 : 0, jy = total > 1 ? halton(sample + 1, 3) - 0.5 : 0;
    const e = camera.projectionMatrix.elements;
    e[8] += -2 * jx / w;
    e[9] += -2 * jy / h;
    if (aperture > 0 && total > 1) {
      const a = sample * 2.399963229728653, r = Math.sqrt((sample + 0.5) / total) * aperture;
      const ox = Math.cos(a) * r, oy = Math.sin(a) * r;
      camera.updateMatrixWorld();
      const m = camera.matrixWorld.elements;
      camera.position.x += m[0] * ox + m[4] * oy;
      camera.position.y += m[1] * ox + m[5] * oy;
      camera.position.z += m[2] * ox + m[6] * oy;
      e[8] -= e[0] * ox / focus;
      e[9] -= e[5] * oy / focus;
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  }

  // One complete view of the world into this.hdr.
  renderSample(world, camera) {
    const r = this.renderer, p = this.passes, s = this.shared, { w, h } = this.size;
    camera.updateMatrixWorld();
    s.uCam.value.copy(camera.position);
    s.uProjInv.value.copy(camera.projectionMatrixInverse);
    s.uViewInv.value.copy(camera.matrixWorld);
    s.uView.value.copy(camera.matrixWorldInverse);
    s.uViewProj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    s.uPixel.value = 2 * Math.tan(camera.fov * Math.PI / 360) / h;

    // 1. geometry
    r.setRenderTarget(this.g);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, false);
    r.render(world.opaque, camera);

    const g = this.g;
    // 2. ambient occlusion
    p.ao.uniforms.tDepth.value = g.depthTexture;
    p.ao.uniforms.tNormal.value = g.textures[1];
    p.ao.uniforms.uSize.value.set(w, h);
    p.ao.uniforms.uProjY.value = h / (2 * Math.tan(camera.fov * Math.PI / 360));
    this.pass(p.ao, this.ao);
    // 3. lighting
    const L = p.light.uniforms;
    L.tAlbedo.value = g.textures[0]; L.tNormal.value = g.textures[1]; L.tEmissive.value = g.textures[2];
    L.tDepth.value = g.depthTexture; L.tAO.value = this.ao.texture;
    this.pass(p.light, this.lit);
    // 4. reflections
    const R = p.ssr.uniforms;
    R.tColor.value = this.lit.texture; R.tAlbedo.value = g.textures[0]; R.tNormal.value = g.textures[1]; R.tDepth.value = g.depthTexture;
    this.pass(p.ssr, this.refl);
    // 5. haze
    p.haze.uniforms.tDepth.value = g.depthTexture;
    this.pass(p.haze, this.haze);
    const C = p.compose.uniforms;
    C.tColor.value = this.refl.texture; C.tHaze.value = this.haze.texture; C.tDepth.value = g.depthTexture;
    this.pass(p.compose, this.hdr);
    // 6. everything that is light or glass
    r.setRenderTarget(this.hdr);
    r.render(world.forward, camera);
    return this.hdr;
  }

  beginAccumulation() {
    this.renderer.setRenderTarget(this.accum[0]);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, false, false);
  }

  accumulate(weight) {
    const p = this.passes.add;
    p.uniforms.tColor.value = this.hdr.texture;
    p.uniforms.uWeight.value = weight;
    this.pass(p, this.accum[0]);
  }

  // temporal reprojection for the live page; returns the new history texture
  temporal(camera, blend, still = false) {
    const p = this.passes.taa.uniforms;
    const [cur, prev] = this.accum;
    p.tColor.value = this.hdr.texture; p.tHistory.value = prev.texture; p.tDepth.value = this.g.depthTexture;
    p.uBlend.value = this.historyValid ? blend : 1;
    p.uStill.value = still ? 1 : 0;
    p.uTexel.value.set(1 / this.size.w, 1 / this.size.h);
    this.pass(this.passes.taa, cur);
    p.uPrevViewProj.value.copy(this.shared.uViewProj.value);
    this.accum = [prev, cur];
    this.historyValid = true;
    return cur.texture;
  }

  // wait for the GPU: keeps each submission short so the desktop stays responsive
  sync(target) {
    this._px ||= new Float32Array(4);
    const gl = this.renderer.getContext();
    this.renderer.setRenderTarget(target ?? this.accum[0]);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, this._px);
  }

  present(source, { exposure = 1, bloom = 0.07, grain = 0.022, seed = 0, caption = null, fade = 1, sharpen = 0.45 } = {}) {
    const p = this.passes, { w, h, outW, outH } = this.size;
    let src = source, sw = w, sh = h;
    for (let i = 0; i < this.bloom.length; i++) {
      p.down.uniforms.tColor.value = src;
      p.down.uniforms.uTexel.value.set(1 / sw, 1 / sh);
      p.down.uniforms.uFirst.value = i === 0 ? 1 : 0;
      this.pass(p.down, this.bloom[i]);
      src = this.bloom[i].texture; sw = this.bloom[i].width; sh = this.bloom[i].height;
    }
    for (let i = this.bloom.length - 1; i > 0; i--) {
      const b = this.bloom[i];
      p.up.uniforms.tColor.value = b.texture;
      p.up.uniforms.uTexel.value.set(1 / b.width, 1 / b.height);
      p.up.uniforms.uWeight.value = 0.85;
      this.pass(p.up, this.bloom[i - 1]);
    }
    const F = p.final.uniforms;
    F.tColor.value = source; F.tBloom.value = this.bloom[0].texture;
    F.tCaption.value = caption; F.uCaptionOn.value = caption ? 1 : 0;
    F.uOutSize.value.set(outW, outH);
    F.uExposure.value = exposure;
    F.uBloom.value = bloom / 4;
    F.uGrain.value = grain;
    F.uSeed.value = seed % 4096;
    F.uFade.value = fade;
    F.uSharpen.value = sharpen;
    this.pass(p.final, null);
  }
}

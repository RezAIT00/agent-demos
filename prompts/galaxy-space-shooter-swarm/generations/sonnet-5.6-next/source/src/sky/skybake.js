// D2 sky baker: renders the static sky (Milky Way, nebulae, galaxies, faint stars) into a HalfFloat cubemap ONCE per skySeed, a few tiles per frame.
//   const b = new SkyBaker(renderer, domeUniforms, faintGeometry, 1536); b.step(5) each frame; b.pending(); b.texture when b.done.
import * as THREE from 'three';
import { BAKE_VS, BAKE_FS, BAKESTAR_VS, BAKESTAR_FS } from './domeshader.js';

const TILE = 512;

export class SkyBaker {
  constructor(renderer, domeUniforms, faintGeo, size = 1536) {
    this.renderer = renderer; this.size = size; this.done = false; this.idx = 0;
    this.rt = new THREE.WebGLCubeRenderTarget(size, {
      type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      depthBuffer: false, stencilBuffer: false,
    });
    this.texture = this.rt.texture;
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.tri = tri;
    this.bakeMat = new THREE.ShaderMaterial({
      vertexShader: BAKE_VS, fragmentShader: BAKE_FS, uniforms: { ...domeUniforms, uSize: { value: size }, uFace: { value: 0 } },
      depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const mesh = new THREE.Mesh(tri, this.bakeMat); mesh.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(mesh);
    this.cam = new THREE.Camera();
    this.starMat = new THREE.ShaderMaterial({
      vertexShader: BAKESTAR_VS, fragmentShader: BAKESTAR_FS, uniforms: { uFace: { value: 0 }, uSize: { value: size }, uSigmaA: { value: 0.0009 } },
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, transparent: false,
    });
    this.starScene = new THREE.Scene();
    if (faintGeo) { const pts = new THREE.Points(faintGeo, this.starMat); pts.frustumCulled = false; this.starScene.add(pts); }
    // job list: per face 3x3 tiles, then its stars; finally the mip chain
    this.jobs = [];
    const nt = Math.ceil(size / TILE);
    for (let f = 0; f < 6; f++) {
      for (let ty = 0; ty < nt; ty++) for (let tx = 0; tx < nt; tx++) {
        const x = tx * TILE, y = ty * TILE;
        this.jobs.push({ f, x, y, w: Math.min(TILE, size - x), h: Math.min(TILE, size - y) });
      }
      if (faintGeo) this.jobs.push({ f, stars: true });
    }
    this.jobs.push({ mips: true });
  }

  pending() { return this.done ? 0 : this.jobs.length - this.idx; }

  /** run up to n jobs (tiles) this frame */
  step(n = 5) {
    if (this.done) return;
    const r = this.renderer, rt = this.rt;
    const prev = r.getRenderTarget(), prevFace = r.getActiveCubeFace(), prevMip = r.getActiveMipmapLevel();
    for (let k = 0; k < n && this.idx < this.jobs.length; k++, this.idx++) {
      const j = this.jobs[this.idx];
      if (j.mips) { this._mips(); continue; }
      if (j.stars) {
        rt.scissorTest = false; rt.viewport.set(0, 0, this.size, this.size);
        this.starMat.uniforms.uFace.value = j.f;
        r.setRenderTarget(rt, j.f); r.render(this.starScene, this.cam);
      } else {
        rt.viewport.set(j.x, j.y, j.w, j.h); rt.scissor.set(j.x, j.y, j.w, j.h); rt.scissorTest = true;
        this.bakeMat.uniforms.uFace.value = j.f;
        r.setRenderTarget(rt, j.f); r.render(this.scene, this.cam);
      }
    }
    rt.scissorTest = false;
    r.setRenderTarget(prev, prevFace, prevMip);
    if (this.idx >= this.jobs.length) this.done = true;
  }

  _mips() {
    const r = this.renderer, gl = r.getContext(), p = r.properties.get(this.texture);
    if (!p || !p.__webglTexture) return;
    r.state.bindTexture(gl.TEXTURE_CUBE_MAP, p.__webglTexture);
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    r.state.unbindTexture();
  }

  dispose() {
    this.rt.dispose(); this.tri.dispose(); this.bakeMat.dispose(); this.starMat.dispose();
  }
}

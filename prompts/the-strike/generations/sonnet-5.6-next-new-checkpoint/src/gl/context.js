// Renderer set-up, full-screen passes, render targets and the camera model.
import * as THREE from 'three';
import { FSQ_VERT } from './glsl.js';
import { v3 } from '../util.js';

export let CLIP_ZERO = false;

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.autoClear = false;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  const gl = renderer.getContext();
  gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('OES_texture_float_linear');
  const clip = gl.getExtension('EXT_clip_control');
  if (clip) {
    clip.clipControlEXT(clip.LOWER_LEFT_EXT, clip.ZERO_TO_ONE_EXT);
    CLIP_ZERO = true;
  }
  // reversed depth: 1 at the near plane, 0 at infinity
  renderer.state.buffers.depth.setClear(0);
  return renderer;
}

const quad = new THREE.BufferGeometry();
quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
export const dummyCamera = new THREE.Camera();

export class Pass {
  constructor(fragmentShader, uniforms, { blending = null, premultiplied = false } = {}) {
    this.material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms, vertexShader: FSQ_VERT, fragmentShader, depthTest: false, depthWrite: false,
    });
    if (blending === 'add') {
      this.material.blending = THREE.CustomBlending;
      this.material.blendSrc = THREE.OneFactor;
      this.material.blendDst = THREE.OneFactor;
      this.material.blendSrcAlpha = THREE.ZeroFactor;
      this.material.blendDstAlpha = THREE.OneFactor;
      this.material.transparent = true;
    } else if (blending === 'over') {
      this.material.blending = THREE.CustomBlending;
      this.material.blendSrc = THREE.OneFactor;
      this.material.blendDst = premultiplied ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor;
      this.material.transparent = true;
    } else this.material.blending = THREE.NoBlending;
    this.uniforms = this.material.uniforms;
    this.mesh = new THREE.Mesh(quad, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
  }
  render(renderer, target, layer = 0) {
    renderer.setRenderTarget(target, layer);
    renderer.render(this.mesh, dummyCamera);
  }
}

export function target(w, h, { type = THREE.HalfFloatType, format = THREE.RGBAFormat, filter = THREE.LinearFilter, depth = false, depthTexture = false, count = 1, mip = false } = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type, format, minFilter: mip ? THREE.LinearMipmapLinearFilter : filter, magFilter: filter,
    depthBuffer: depth || depthTexture, stencilBuffer: false, count, generateMipmaps: mip,
  });
  if (depthTexture) {
    rt.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
  }
  return rt;
}

export class ViewCam {
  constructor() {
    this.pos = [0, 2, 0];
    this.look = [0, 2, -1];
    this.vfov = 46;
    this.aspect = 16 / 9;
    this.near = 0.05;
    this.roll = 0;
    this.jitter = [0, 0];
    this.right = [1, 0, 0];
    this.up = [0, 1, 0];
    this.fwd = [0, 0, -1];
    this.tan = [1, 1];
    this.viewProj = new THREE.Matrix4();
    this.camPos = new THREE.Vector3();
    this.mirrored = false;
  }
  copy(o) {
    this.pos = o.pos.slice(); this.look = o.look.slice(); this.vfov = o.vfov; this.aspect = o.aspect;
    this.near = o.near; this.roll = o.roll; this.jitter = o.jitter.slice();
    return this;
  }
  basis(fwd, right, up) {
    this.fwd = fwd; this.right = right; this.up = up;
    return this;
  }
  update() {
    const f = v3.norm(v3.sub(this.look, this.pos));
    let r = v3.norm(v3.cross(f, [0, 1, 0]));
    let u = v3.cross(r, f);
    if (this.roll) {
      const c = Math.cos(this.roll), s = Math.sin(this.roll);
      const r2 = v3.add(v3.mul(r, c), v3.mul(u, s));
      u = v3.add(v3.mul(u, c), v3.mul(r, -s));
      r = r2;
    }
    this.fwd = f; this.right = r; this.up = u;
    return this.compose();
  }
  // matrix from pos + basis + tan
  compose(explicitTan = null) {
    const t = Math.tan((this.vfov * Math.PI) / 360);
    this.tan = explicitTan || [t * this.aspect, t];
    const r = this.right, u = this.up, f = this.fwd, p = this.pos;
    const m = this.mirrored ? -1 : 1;
    const view = new THREE.Matrix4().set(
      r[0], r[1] * m, r[2], -v3.dot(r, p),
      u[0], u[1] * m, u[2], -v3.dot(u, p),
      -f[0], -f[1] * m, -f[2], v3.dot(f, p),
      0, 0, 0, 1,
    );
    const n = this.near;
    const proj = new THREE.Matrix4().set(
      1 / this.tan[0], 0, -this.jitter[0], 0,
      0, 1 / this.tan[1], -this.jitter[1], 0,
      0, 0, CLIP_ZERO ? 0 : 1, CLIP_ZERO ? n : 2 * n,
      0, 0, -1, 0,
    );
    this.viewProj.multiplyMatrices(proj, view);
    this.camPos.set(p[0], p[1] * m, p[2]);
    return this;
  }
  // the camera reflected in the ground plane, for puddles
  mirror() {
    const c = new ViewCam().copy(this);
    c.fwd = this.fwd; c.right = this.right; c.up = this.up;
    c.mirrored = true;
    return c.compose();
  }
  // world position of the camera seen by shading (reflected when mirrored)
  eye() { return [this.pos[0], this.mirrored ? -this.pos[1] : this.pos[1], this.pos[2]]; }
  // does an axis-aligned box intersect the view volume
  sees(lo, hi) {
    const e = this.viewProj.elements;
    const row = (i) => [e[i], e[i + 4], e[i + 8], e[i + 12]];
    const r0 = row(0), r1 = row(1), r3 = row(3);
    const planes = [
      [r3[0] + r0[0], r3[1] + r0[1], r3[2] + r0[2], r3[3] + r0[3]],
      [r3[0] - r0[0], r3[1] - r0[1], r3[2] - r0[2], r3[3] - r0[3]],
      [r3[0] + r1[0], r3[1] + r1[1], r3[2] + r1[2], r3[3] + r1[3]],
      [r3[0] - r1[0], r3[1] - r1[1], r3[2] - r1[2], r3[3] - r1[3]],
      r3,
    ];
    for (const p of planes) {
      const x = p[0] > 0 ? hi[0] : lo[0], y = p[1] > 0 ? hi[1] : lo[1], z = p[2] > 0 ? hi[2] : lo[2];
      if (p[0] * x + p[1] * y + p[2] * z + p[3] < 0) return false;
    }
    return true;
  }
  // set the camera uniforms every screen-space shader declares
  apply(u) {
    u.uCamPos.value.set(...this.eye());
    const m = this.mirrored ? -1 : 1;
    u.uCamRight.value.set(this.right[0], this.right[1] * m, this.right[2]);
    u.uCamUp.value.set(this.up[0], this.up[1] * m, this.up[2]);
    u.uCamFwd.value.set(this.fwd[0], this.fwd[1] * m, this.fwd[2]);
    u.uTan.value.set(...this.tan);
    u.uJitter.value.set(...this.jitter);
    u.uNear.value = this.near;
  }
}

export function cameraUniforms() {
  return {
    uCamPos: { value: new THREE.Vector3() },
    uCamRight: { value: new THREE.Vector3(1, 0, 0) },
    uCamUp: { value: new THREE.Vector3(0, 1, 0) },
    uCamFwd: { value: new THREE.Vector3(0, 0, -1) },
    uTan: { value: new THREE.Vector2(1, 1) },
    uJitter: { value: new THREE.Vector2() },
    uNear: { value: 0.05 },
  };
}

// geometry from one of our growable meshes
export function toGeometry(m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.pos.slice(0, m.n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.nor.slice(0, m.n * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(m.uv.slice(0, m.n * 2), 2));
  g.setAttribute('acolor', new THREE.BufferAttribute(m.col.slice(0, m.n * 4), 4, true));
  g.setAttribute('amat', new THREE.BufferAttribute(m.mat.slice(0, m.n * 4), 4));
  g.setIndex(new THREE.BufferAttribute(m.idx.slice(0, m.ni), 1));
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < m.n; i++) {
    for (let k = 0; k < 3; k++) {
      const v = m.pos[i * 3 + k];
      if (v < lo[k]) lo[k] = v;
      if (v > hi[k]) hi[k] = v;
    }
  }
  g.userData = { lo, hi };
  return g;
}

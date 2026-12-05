// ───────────────────────────────────────────────────────────────────────────
// Renderer set-up (reversed-Z float depth), global + per-slice uniforms,
// shadow cameras, material factory.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { SUN_DIR, SLICES, SLICE_M, SLICE_INV } from './config.js';
import { DEG } from './util.js';

export const ctx = {
  renderer: null,
  gl: null,
  reversed: true,
};

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    depth: true,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  renderer.sortObjects = true;
  const gl = renderer.getContext();
  const clip = gl.getExtension('EXT_clip_control');
  ctx.reversed = !!clip;
  if (clip) {
    clip.clipControlEXT(clip.LOWER_LEFT_EXT, clip.ZERO_TO_ONE_EXT);
    renderer.state.buffers.depth.setClear(0);
  }
  gl.getExtension('OES_texture_float_linear');
  gl.getExtension('EXT_color_buffer_float');
  ctx.renderer = renderer;
  ctx.gl = gl;
  return renderer;
}

export const depthFunc = () => (ctx.reversed ? THREE.GreaterEqualDepth : THREE.LessEqualDepth);
export const shadowCompare = () => (ctx.reversed ? THREE.GreaterEqualCompare : THREE.LessEqualCompare);

// Reversed infinite-far perspective: depth = near / viewDistance.
export function setPerspective(camera, fovY, aspect, near) {
  camera.fov = fovY;
  camera.aspect = aspect;
  camera.near = near;
  camera.far = 1e6;
  const f = 1 / Math.tan((fovY * DEG) / 2);
  const m = camera.projectionMatrix;
  if (ctx.reversed) {
    m.set(f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, 0, near, 0, 0, -1, 0);
  } else {
    m.makePerspective(-near / f * aspect, near / f * aspect, near / f, -near / f, near, 90000);
  }
  camera.projectionMatrixInverse.copy(m).invert();
}

export function setOrtho(camera, hw, hh, near, far) {
  const m = camera.projectionMatrix;
  if (ctx.reversed) {
    // z_ndc = 1 at near, 0 at far
    const d = far - near;
    m.set(1 / hw, 0, 0, 0, 0, 1 / hh, 0, 0, 0, 0, 1 / d, far / d, 0, 0, 0, 1);
  } else {
    m.makeOrthographic(-hw, hw, hh, -hh, near, far);
  }
  camera.projectionMatrixInverse.copy(m).invert();
}

// Matrix taking world position → shadow map (u, v, depth) in [0,1].
export function shadowMatrixFor(cam, out) {
  const bias = ctx.reversed
    ? new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1)
    : new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  return out.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
}

export function makeShadowTarget(size) {
  const depth = new THREE.DepthTexture(size, size, THREE.FloatType);
  depth.format = THREE.DepthFormat;
  depth.compareFunction = shadowCompare();
  depth.magFilter = THREE.LinearFilter;
  depth.minFilter = THREE.LinearFilter;
  const rt = new THREE.WebGLRenderTarget(size, size, {
    type: THREE.UnsignedByteType,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    depthTexture: depth,
  });
  rt.texture.minFilter = THREE.NearestFilter;
  rt.texture.magFilter = THREE.NearestFilter;
  return rt;
}

function emptyShadow() {
  const rt = makeShadowTarget(4);
  const r = ctx.renderer;
  r.setRenderTarget(rt);
  // lit everywhere: stored depth = farthest
  r.clear(true, true, false);
  r.setRenderTarget(null);
  return rt;
}

export const G = {};      // global uniforms (shared by reference)
export const SU = [];     // per-slice uniforms

export function initUniforms(noise) {
  const dummyShadow = emptyShadow();
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  black.needsUpdate = true;
  const cube = new THREE.CubeTexture(
    new Array(6).fill(0).map(() => {
      const d = new THREE.DataTexture(new Uint8Array([90, 110, 150, 255]), 1, 1);
      d.needsUpdate = true;
      return d;
    }),
  );
  cube.needsUpdate = true;
  Object.assign(G, {
    uTime: { value: 0 },
    uSunDir: { value: SUN_DIR.clone() },
    uSunColor: { value: new THREE.Vector3(1.0, 0.645, 0.37).multiplyScalar(3.9) },
    uNoise: { value: noise.noise },
    uNoiseN: { value: noise.noiseN },
    uShadowNear0: { value: dummyShadow.depthTexture },
    uShadowNear1: { value: dummyShadow.depthTexture },
    uShadowMat0: { value: new THREE.Matrix4() },
    uShadowMat1: { value: new THREE.Matrix4() },
    uFocusSlice: { value: -5 },
    uPointPos: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
    uPointCol: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
    uClipY: { value: -1e9 },
    uExposure: { value: 1 },
    uCamRight: { value: new THREE.Vector3(1, 0, 0) },
    uCamUp: { value: new THREE.Vector3(0, 1, 0) },
    uSceneColor: { value: black },
    uSceneDepth: { value: black },
    uReflection: { value: black },
    uReflectionMat: { value: new THREE.Matrix4() },
    uReflectY: { value: -1e9 },
    uReflectWeight: { value: 0 },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
    uNear: { value: 0.5 },
    uPixelScale: { value: 0.001 }, // world metres per pixel at 1 m distance
    uViewPos: { value: new THREE.Vector3() },   // viewer position used for level of detail
    uBake: { value: 0 },                        // 1 while baking static shadows / env maps
  });
  for (let i = 0; i < SLICES; i++) {
    SU.push({
      uSliceId: { value: i },
      uShadowSlice: { value: dummyShadow.depthTexture },
      uShadowMatSlice: { value: new THREE.Matrix4() },
      uLightMap: { value: black },
      uHeightMap: { value: black },
      uEnvMap: { value: cube },
      uHaze: { value: new THREE.Vector4(0, 0, 0, 0) },
      uSliceInv: { value: SLICE_INV[i] },
      uSliceM: { value: SLICE_M[i] },
    });
  }
  ctx.dummyShadow = dummyShadow;
  ctx.black = black;
}

// A ShaderMaterial bound to the shared uniforms of one slice.
export function material(slice, { vertex, fragment, uniforms = {}, defines = {}, side = THREE.FrontSide, transparent = false, depthWrite = true, depthTest = true, blending = THREE.NormalBlending, alphaToCoverage = false, depthFragment = null, name = '' }) {
  const u = Object.assign({}, G, slice >= 0 ? SU[slice] : SU[0], uniforms);
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: u,
    defines,
    side,
    transparent,
    depthWrite,
    depthTest,
    blending,
    name,
  });
  m.depthFunc = depthFunc();
  m.alphaToCoverage = alphaToCoverage;
  m.toneMapped = false;
  if (blending === THREE.CustomBlending) {
    m.blendSrc = THREE.OneFactor;
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
  }
  m.userData.depthFragment = depthFragment;
  return m;
}

// Depth-only twin of a material (same vertex stage and uniforms) for shadow passes.
export function depthVariant(m) {
  if (m.userData.depthMat) return m.userData.depthMat;
  const d = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: m.vertexShader,
    fragmentShader: m.userData.depthFragment || 'void main(){}',
    defines: m.defines,
    side: m.side,
    name: `${m.name}-depth`,
  });
  d.uniforms = m.uniforms;
  d.depthFunc = depthFunc();
  d.colorWrite = false;
  d.toneMapped = false;
  m.userData.depthMat = d;
  return d;
}

// Standard vertex preamble: world-space varyings. three supplies position/normal
// and modelMatrix etc. for ShaderMaterial.
export const VS_WORLD = /* glsl */ `
vec3 worldNormal(vec3 n){ return normalize(mat3(modelMatrix)*n); }
`;

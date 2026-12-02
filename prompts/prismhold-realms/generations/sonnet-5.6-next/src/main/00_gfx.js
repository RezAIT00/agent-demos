// ---------------------------------------------------------------------------------------------
// GRAPHICS CORE: renderer, shared uniforms, render targets, full-screen passes, cascaded
// shadows and the GLSL shared by every Lens.
// ---------------------------------------------------------------------------------------------
THREE.ColorManagement.enabled = false;

const G = window.PH_GAME = { ready: false };
const U = {}; G.U = U; // uniforms shared (by reference) between all materials
const uni = (v) => ({ value: v });

const GFX = G.gfx = {};
GFX.init = function (canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true, stencil: false });
  r.outputColorSpace = THREE.LinearSRGBColorSpace;
  r.toneMapping = THREE.NoToneMapping;
  r.autoClear = false;
  r.info.autoReset = false;
  r.debug.checkShaderErrors = true;
  GFX.r = r;
  GFX.gl = r.getContext();
  const gl = GFX.gl;
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  GFX.rendererName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
  GFX.aniso = r.capabilities.getMaxAnisotropy();
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  GFX.tri = tri;
  GFX.fsMesh = new THREE.Mesh(tri, null); GFX.fsMesh.frustumCulled = false;
  GFX.fsScene = new THREE.Scene(); GFX.fsScene.add(GFX.fsMesh);
  GFX.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
};

const GLSL_PRELUDE = `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler2DShadow; precision highp sampler3D;
uniform int uZero;
#define sat(x) clamp(x, 0.0, 1.0)
const float PI = 3.14159265359;
float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3){ p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
vec3 hash33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y); }
float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i), hash13(i+vec3(1,0,0)), f.x), mix(hash13(i+vec3(0,1,0)), hash13(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)), hash13(i+vec3(1,0,1)), f.x), mix(hash13(i+vec3(0,1,1)), hash13(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm2(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s / 0.9375; }
float fbm3(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a * vnoise3(p); p = p * 2.02 + 11.7; a *= 0.5; } return s / 0.9375; }
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float bayer4(vec2 p){ ivec2 q = ivec2(mod(p, 4.0)); int i = q.x + q.y * 4;
  const float m[16] = float[16](0.0,8.0,2.0,10.0,12.0,4.0,14.0,6.0,3.0,11.0,1.0,9.0,15.0,7.0,13.0,5.0); return (m[i] + 0.5) / 16.0; }
`;

const GLSL_ENV = `
uniform float uTime, uAnimTime, uDay, uDayTime, uRain, uSnowfall, uWet, uSnowCover, uFlash, uUnderwater, uFogNear, uFogFar, uSunVis, uStars, uMoonPhase, uDim, uRenderDist, uBossDark;
uniform vec3 uSunDir, uMoonDir, uLightDir, uSkyTop, uSkyHorizon, uSunColor, uAmbSky, uAmbGround, uFogColor, uWaterColor, uCamPos, uPlayerPos;
uniform vec4 uLantern;
`;

Object.assign(U, {
  uTime: uni(0), uAnimTime: uni(0), uDay: uni(1), uDayTime: uni(0.3), uRain: uni(0), uSnowfall: uni(0), uWet: uni(0), uSnowCover: uni(0), uFlash: uni(0), uUnderwater: uni(0),
  uFogNear: uni(100), uFogFar: uni(190), uSunVis: uni(1), uStars: uni(0), uMoonPhase: uni(0), uDim: uni(0), uRenderDist: uni(192), uBossDark: uni(0),
  uSunDir: uni(new THREE.Vector3(0.4, 0.8, 0.3).normalize()), uMoonDir: uni(new THREE.Vector3(-0.4, -0.8, -0.3).normalize()), uLightDir: uni(new THREE.Vector3(0.4, 0.8, 0.3).normalize()),
  uSkyTop: uni(new THREE.Vector3(0.3, 0.5, 0.9)), uSkyHorizon: uni(new THREE.Vector3(0.7, 0.8, 0.95)), uSunColor: uni(new THREE.Vector3(1, 0.95, 0.85)),
  uAmbSky: uni(new THREE.Vector3(0.5, 0.6, 0.8)), uAmbGround: uni(new THREE.Vector3(0.3, 0.28, 0.24)), uFogColor: uni(new THREE.Vector3(0.7, 0.8, 0.95)),
  uWaterColor: uni(new THREE.Vector3(0.1, 0.3, 0.5)), uCamPos: uni(new THREE.Vector3()), uPlayerPos: uni(new THREE.Vector3()), uLantern: uni(new THREE.Vector4(0, 0, 0, 0)),
  uFlip: uni(new THREE.Vector4(0, 0, 0, 0)), uFlipMode: uni(0),
  // camera
  uView: uni(new THREE.Matrix4()), uProj: uni(new THREE.Matrix4()), uInvViewProj: uni(new THREE.Matrix4()), uViewProj: uni(new THREE.Matrix4()),
  uPrevViewProj: uni(new THREE.Matrix4()), uInvView: uni(new THREE.Matrix4()), uInvProj: uni(new THREE.Matrix4()),
  uRes: uni(new THREE.Vector2(1280, 720)),
  // shadows
  uShadow0: uni(null), uShadow1: uni(null), uShadow2: uni(null), uShadowMat0: uni(new THREE.Matrix4()), uShadowMat1: uni(new THREE.Matrix4()), uShadowMat2: uni(new THREE.Matrix4()),
  uShadowSplit: uni(new THREE.Vector3(20, 56, 150)), uShadowOn: uni(0), uShadowTexel: uni(1 / 2048),
});

function rawMat(vs, fs, uniforms, opts = {}) {
  return new THREE.RawShaderMaterial(Object.assign({
    glslVersion: THREE.GLSL3, vertexShader: GLSL_PRELUDE + vs, fragmentShader: GLSL_PRELUDE + fs, uniforms,
    depthTest: true, depthWrite: true,
  }, opts));
}

const FS_VERT = `
in vec3 position; out vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
// a full-screen pass material
function fsMat(fs, uniforms, opts = {}) {
  return rawMat(FS_VERT, 'in vec2 vUv;\n' + fs, uniforms, Object.assign({ depthTest: false, depthWrite: false }, opts));
}
GFX.pass = function (mat, target, clear) {
  const r = GFX.r;
  r.setRenderTarget(target || null);
  if (clear) r.clear(true, true, false);
  GFX.fsMesh.material = mat;
  r.render(GFX.fsScene, GFX.fsCam);
};
function makeRT(w, h, o = {}) {
  const rt = new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), {
    type: o.type || THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: o.filter || THREE.LinearFilter, magFilter: o.filter || THREE.LinearFilter,
    depthBuffer: !!o.depth, stencilBuffer: false, count: o.count || 1, generateMipmaps: false,
  });
  if (o.depth) { rt.depthTexture = new THREE.DepthTexture(Math.max(1, w | 0), Math.max(1, h | 0), THREE.FloatType); rt.depthTexture.minFilter = THREE.NearestFilter; rt.depthTexture.magFilter = THREE.NearestFilter; }
  return rt;
}
// a set of render targets sized to one internal resolution, created on demand and cached
class TargetSet {
  constructor() { this.map = new Map(); this.w = 0; this.h = 0; }
  get(name, w, h, o) {
    let t = this.map.get(name);
    if (t && (t.width !== Math.max(1, w | 0) || t.height !== Math.max(1, h | 0))) { t.dispose(); if (t.depthTexture) t.depthTexture.dispose(); t = null; }
    if (!t) { t = makeRT(w, h, o); this.map.set(name, t); }
    // realms: while one Lens renders only the part of the screen it owns, its targets are scissored to that rectangle
    const s = GFX.sc;
    if (s) { const W = t.width, H = t.height, x0 = Math.max(0, Math.floor(s[0] * W)), y0 = Math.max(0, Math.floor(s[1] * H)), x1 = Math.min(W, Math.ceil(s[2] * W)), y1 = Math.min(H, Math.ceil(s[3] * H)); t.scissor.set(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)); t.scissorTest = true; } else if (t.scissorTest) t.scissorTest = false;
    return t;
  }
  dispose() { for (const t of this.map.values()) { t.dispose(); if (t.depthTexture) t.depthTexture.dispose(); } this.map.clear(); }
}

// reconstructs world position from the depth buffer
const GLSL_DEPTH = `
uniform mat4 uInvViewProj, uViewProj, uView, uProj, uInvProj, uInvView;
vec3 worldFromDepth(vec2 uv, float d){ vec4 p = uInvViewProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
vec3 viewDir(vec2 uv){ vec4 p = uInvViewProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0); return normalize(p.xyz / p.w - uCamPos); }
`;

// ---- cascaded shadow maps -------------------------------------------------------------------
const SHADOWS = {
  size: 2048, enabled: true,
  init() {
    this.targets = []; this.cams = [];
    for (let i = 0; i < 3; i++) {
      this.cams.push(new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600));
    }
    this.resize(this.size);
  },
  resize(size) {
    this.size = size;
    for (const t of this.targets) { t.depthTexture.dispose(); t.dispose(); }
    this.targets = [];
    for (let i = 0; i < 3; i++) {
      const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, type: THREE.UnsignedByteType, format: THREE.RedFormat, generateMipmaps: false });
      const d = new THREE.DepthTexture(size, size, THREE.FloatType);
      d.compareFunction = THREE.LessEqualCompare; d.minFilter = THREE.LinearFilter; d.magFilter = THREE.LinearFilter;
      rt.depthTexture = d; this.targets.push(rt);
    }
    U.uShadow0.value = this.targets[0].depthTexture; U.uShadow1.value = this.targets[1].depthTexture; U.uShadow2.value = this.targets[2].depthTexture;
    U.uShadowTexel.value = 1 / size;
  },
  // fit three boxes around the camera frustum slices, snapped to texels to stop shimmer
  update(camera, lightDir, splits) {
    U.uShadowSplit.value.set(splits[0], splits[1], splits[2]);
    const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
    const tanH = Math.tan(camera.fov * Math.PI / 360), asp = camera.aspect;
    let near = 0;
    const mats = [U.uShadowMat0, U.uShadowMat1, U.uShadowMat2];
    for (let i = 0; i < 3; i++) {
      const far = splits[i];
      const mid = (near + far) / 2;
      const center = camera.position.clone().addScaledVector(fwd, mid * 0.92);
      const hh = far * tanH, hw = hh * asp;
      const radius = Math.ceil(Math.sqrt(hw * hw + hh * hh + (far - mid) * (far - mid)));
      const cam = this.cams[i];
      cam.left = -radius; cam.right = radius; cam.top = radius; cam.bottom = -radius; cam.near = 1; cam.far = 700;
      const ld = lightDir.clone().normalize();
      const upv = Math.abs(ld.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(upv, ld).normalize(), up = new THREE.Vector3().crossVectors(ld, right);
      const texel = radius * 2 / this.size;
      const cx = Math.round(center.dot(right) / texel) * texel, cy = Math.round(center.dot(up) / texel) * texel, cz = center.dot(ld);
      const snapped = new THREE.Vector3().addScaledVector(right, cx).addScaledVector(up, cy).addScaledVector(ld, cz);
      cam.position.copy(snapped).addScaledVector(ld, 320);
      cam.up.copy(up); cam.lookAt(snapped);
      cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      mats[i].value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      near = far;
    }
  },
};
const GLSL_SHADOW = `
uniform sampler2DShadow uShadow0, uShadow1, uShadow2;
uniform mat4 uShadowMat0, uShadowMat1, uShadowMat2;
uniform vec3 uShadowSplit; uniform float uShadowOn, uShadowTexel;
float pcf(sampler2DShadow map, vec3 c, float radius, float rot){
  float s = 0.0;
  const vec2 P[8] = vec2[8](vec2(-0.613,0.617), vec2(0.170,-0.040), vec2(-0.299,-0.791), vec2(0.645,0.493), vec2(-0.651,-0.159), vec2(0.536,-0.640), vec2(0.038,0.795), vec2(0.912,-0.036));
  float cr = cos(rot), sr = sin(rot);
  for (int i = 0; i < 8; i++){ vec2 o = mat2(cr, sr, -sr, cr) * P[i] * radius * uShadowTexel; s += textureGrad(map, vec3(c.xy + o, c.z), vec2(0.0), vec2(0.0)); }
  return s / 8.0;
}
float sunShadow(vec3 wp, vec3 n, float viewDist, float softness){
  if (uShadowOn < 0.5) return 1.0;
  float ndl = dot(n, uLightDir);
  float rot = hash12(gl_FragCoord.xy) * 6.28;
  if (viewDist < uShadowSplit.x){
    vec4 c = uShadowMat0 * vec4(wp + n * 0.035, 1.0); c.z -= 0.00012;
    if (all(greaterThan(c.xy, vec2(0.002))) && all(lessThan(c.xy, vec2(0.998)))) return pcf(uShadow0, c.xyz, softness * 1.9, rot);
  }
  if (viewDist < uShadowSplit.y){
    vec4 c = uShadowMat1 * vec4(wp + n * 0.09, 1.0); c.z -= 0.00022;
    if (all(greaterThan(c.xy, vec2(0.002))) && all(lessThan(c.xy, vec2(0.998)))) return pcf(uShadow1, c.xyz, softness * 1.3, rot);
  }
  vec4 c = uShadowMat2 * vec4(wp + n * 0.24, 1.0); c.z -= 0.0004;
  if (all(greaterThan(c.xy, vec2(0.002))) && all(lessThan(c.xy, vec2(0.998)))){
    float s = pcf(uShadow2, c.xyz, softness, rot);
    return mix(s, 1.0, smoothstep(uShadowSplit.z * 0.85, uShadowSplit.z, viewDist));
  }
  return 1.0;
}
`;

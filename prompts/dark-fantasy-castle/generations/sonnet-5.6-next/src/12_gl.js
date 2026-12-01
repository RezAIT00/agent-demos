// ---------------------------------------------------------------- shared GLSL
const GLSL_COMMON = /* glsl */`
precision highp float; precision highp int;
precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray; precision highp sampler2DShadow; precision highp samplerCube;
#define PI 3.14159265359
#define TAU 6.28318530718
#define saturate(x) clamp(x, 0.0, 1.0)
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float hash13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec3 hash33(vec3 p3) { p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
float fbm2(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s / 0.9375; }
`;

const GLSL_BRDF = /* glsl */`
float D_GGX(float NoH, float a) { float a2 = a * a; float d = (NoH * a2 - NoH) * NoH + 1.0; return a2 / (PI * d * d + 1e-7); }
float V_Smith(float NoV, float NoL, float a) {
  float gv = NoL * (NoV * (1.0 - a) + a);
  float gl = NoV * (NoL * (1.0 - a) + a);
  return 0.5 / (gv + gl + 1e-5);
}
vec3 F_Schlick(float u, vec3 f0) { float f = pow(1.0 - u, 5.0); return f0 + (1.0 - f0) * f; }
// radiance for unit irradiance from direction L
vec3 shadeBRDF(vec3 N, vec3 V, vec3 L, vec3 albedo, float rough, float metal) {
  float NoL = saturate(dot(N, L)); if (NoL <= 0.0) return vec3(0.0);
  vec3 H = normalize(V + L);
  float NoV = abs(dot(N, V)) + 1e-4, NoH = saturate(dot(N, H)), LoH = saturate(dot(L, H));
  float a = max(rough * rough, 0.002);
  vec3 f0 = mix(vec3(0.04), albedo, metal);
  vec3 F = F_Schlick(LoH, f0);
  vec3 spec = D_GGX(NoH, a) * V_Smith(NoV, NoL, a) * F;
  vec3 diff = albedo * (1.0 - metal) * (1.0 - F) / PI;
  return (diff + spec) * NoL * PI;
}
`;

// view-space / world-space reconstruction from the depth buffer
const GLSL_DEPTH = /* glsl */`
uniform mat4 uInvViewProj;
uniform vec2 uNearFar;
vec3 worldFromDepth(vec2 uv, float d) {
  vec4 p = uInvViewProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}
float linearDepth(float d) {
  float n = uNearFar.x, f = uNearFar.y;
  return (2.0 * n * f) / (f + n - (d * 2.0 - 1.0) * (f - n));
}
`;

// oriented boxes that mark roofed / enclosed spaces (used for ambient, weather and haze)
const MAX_INTERIORS = 32;
const GLSL_INTERIOR = /* glsl */`
#define MAX_INTERIORS ${MAX_INTERIORS}
uniform int uInteriorCount;
uniform vec4 uIntA[MAX_INTERIORS]; // centre.xyz, cos(yaw)
uniform vec4 uIntB[MAX_INTERIORS]; // half.xyz, sin(yaw)
uniform vec4 uIntC[MAX_INTERIORS]; // sky visibility, haze density, haze warmth, feather
float interiorWeight(int i, vec3 p) {
  vec3 d = p - uIntA[i].xyz;
  float c = uIntA[i].w, s = uIntB[i].w;
  vec3 q = vec3(c * d.x - s * d.z, d.y, s * d.x + c * d.z);
  vec3 e = abs(q) - uIntB[i].xyz;
  float m = max(e.x, max(e.y, e.z));
  return 1.0 - smoothstep(-uIntC[i].w, 0.02, m);
}
// returns (sky visibility, haze density, haze warmth, inside amount)
vec4 interiorAt(vec3 p) {
  float vis = 1.0, haze = 0.0, warm = 0.0, inside = 0.0;
  for (int i = 0; i < MAX_INTERIORS; i++) {
    if (i >= uInteriorCount) break;
    float w = interiorWeight(i, p);
    if (w <= 0.0) continue;
    vis = min(vis, mix(1.0, uIntC[i].x, w));
    if (uIntC[i].y * w > haze) { haze = uIntC[i].y * w; warm = uIntC[i].z; }
    inside = max(inside, w);
  }
  return vec4(vis, haze, warm, inside);
}
`;

// ---------------------------------------------------------------- fullscreen passes
const _fsGeo = new THREE.BufferGeometry();
_fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const _fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const _fsMesh = new THREE.Mesh(_fsGeo, undefined);
_fsMesh.frustumCulled = false;
const _fsScene = new THREE.Scene();
_fsScene.add(_fsMesh);
const FS_VERT = /* glsl */`out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function fsMaterial(fragment, uniforms = {}, opts = {}) {
  return new THREE.ShaderMaterial(Object.assign({
    glslVersion: THREE.GLSL3,
    vertexShader: FS_VERT,
    fragmentShader: GLSL_COMMON + fragment,
    uniforms,
    depthTest: false,
    depthWrite: false,
  }, opts));
}
function fsPass(renderer, material, target, layer = 0) {
  _fsMesh.material = material;
  renderer.setRenderTarget(target, layer);
  renderer.render(_fsScene, _fsCam);
  if (window.__glcheck) {
    const e = renderer.getContext().getError();
    if (e) console.log('[vm] glerr ' + e + ' in pass: ' + material.name);
  }
}
const U = (v) => ({ value: v });

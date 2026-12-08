// Shared GLSL.

export const HEAD = /* glsl */ `precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
precision highp sampler2DArray;
#define PI 3.14159265359
#define TAU 6.28318530718
float saturate1(float x) { return clamp(x, 0.0, 1.0); }
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
vec3 hash32(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
`;

export const FSQ_VERT = /* glsl */ `precision highp float;
in vec3 position;
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// camera reconstruction shared by every screen-space pass
export const CAMERA = /* glsl */ `
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform vec2 uTan;
uniform vec2 uJitter;
uniform float uNear;
// ray with unit length along the view axis
vec3 viewRay(vec2 uv) {
  vec2 n = uv * 2.0 - 1.0 - uJitter;
  return uCamFwd + uCamRight * (n.x * uTan.x) + uCamUp * (n.y * uTan.y);
}
vec3 projectUv(vec3 p) {
  vec3 d = p - uCamPos;
  float z = dot(d, uCamFwd);
  vec2 n = vec2(dot(d, uCamRight) / (z * uTan.x), dot(d, uCamUp) / (z * uTan.y)) + uJitter;
  return vec3(n * 0.5 + 0.5, z);
}
`;

export const GBUFFER_READ = /* glsl */ `
uniform sampler2D uG0;
uniform sampler2D uG1;
uniform sampler2D uG2;
uniform sampler2D uDepth;
struct Surf { vec3 P; vec3 N; vec3 albedo; vec3 emit; float rough; float wet; float cls; float viewZ; bool sky; };
Surf readSurf(vec2 uv) {
  Surf s;
  float d = texture(uDepth, uv).r;
  s.sky = d <= 0.0;
  s.viewZ = s.sky ? 1e6 : uNear / d;
  s.P = uCamPos + viewRay(uv) * s.viewZ;
  vec4 a = texture(uG0, uv);
  vec4 n = texture(uG1, uv);
  vec4 e = texture(uG2, uv);
  s.albedo = a.rgb * a.rgb;
  s.wet = a.a;
  s.N = normalize(n.xyz + 1e-6);
  s.rough = clamp(n.w, 0.02, 1.0);
  s.emit = e.rgb;
  s.cls = floor(e.a + 0.5);
  return s;
}
`;

export const BRDF = /* glsl */ `
float D_GGX(float NoH, float a) {
  float a2 = a * a;
  float d = NoH * NoH * (a2 - 1.0) + 1.0;
  return a2 / max(1e-7, PI * d * d);
}
float V_Smith(float NoV, float NoL, float a) {
  float k = a * 0.5;
  return 0.25 / max(1e-5, (NoV * (1.0 - k) + k) * (NoL * (1.0 - k) + k));
}
vec3 F_Schlick(vec3 f0, float u) { float f = pow(1.0 - u, 5.0); return f0 + (1.0 - f0) * f; }

// Radiance leaving towards V from irradiance E arriving along L, for the layered
// wet surface described by the G-buffer. widen enlarges the highlight for
// sources with size.
vec3 shadeLight(Surf s, vec3 V, vec3 L, vec3 E, float widen) {
  float NoL = dot(s.N, L);
  float NoV = max(1e-3, abs(dot(s.N, V)));
  float cls = s.cls;
  vec3 out_ = vec3(0.0);
  if (cls == 2.0) {
    // thin or fuzzy things: wrapped diffuse plus light through them
    float wrap = saturate1((NoL + 0.45) / 1.45);
    float through = pow(saturate1(dot(-V, L)), 4.0) * 0.7 + saturate1(-NoL) * 0.18;
    out_ += s.albedo * E * (wrap * 0.8 + through) / PI;
  } else if (cls != 1.0 && cls != 3.0 && cls != 5.0) {
    out_ += s.albedo * E * saturate1(NoL) / PI;
  }
  if (NoL <= 0.0) return out_;
  vec3 H = normalize(L + V);
  float NoH = saturate1(dot(s.N, H));
  float VoH = saturate1(dot(V, H));
  if (cls != 3.0) {
    vec3 f0 = cls == 1.0 ? s.albedo : vec3(cls == 5.0 ? 0.05 : 0.035);
    float a = clamp(s.rough * s.rough + widen, 0.004, 1.0);
    vec3 F = F_Schlick(f0, VoH);
    out_ += E * NoL * D_GGX(NoH, a) * V_Smith(NoV, NoL, a) * F * (cls == 1.0 ? 1.0 : (1.0 - s.wet * 0.5));
  }
  if (s.wet > 0.01 || cls == 3.0) {
    float aw = clamp((cls == 3.0 ? 0.004 : 0.018 + s.rough * s.rough * 0.12) + widen, 0.003, 1.0);
    float Fw = 0.02 + 0.98 * pow(1.0 - VoH, 5.0);
    out_ += E * NoL * D_GGX(NoH, aw) * V_Smith(NoV, NoL, aw) * Fw * max(s.wet, cls == 3.0 ? 1.0 : 0.0);
  }
  return out_;
}
`;

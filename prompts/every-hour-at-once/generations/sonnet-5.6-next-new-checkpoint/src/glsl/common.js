// GLSL shared by every pass.
import { SKY_W, SKY_H } from '../atmosphere.js';

export const PRELUDE = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
precision highp sampler2DShadow;
#define PI 3.14159265359
#define TAU 6.28318530718
#define SAT(x) clamp(x, 0.0, 1.0)
`;

export const WEDGE_DATA = /* glsl */`
uniform sampler2D uWD;      // 16 x 24 floats: one row of light per hour
uniform sampler2D uSkyTab;  // ${SKY_W} x ${SKY_H * 24}
#define WD(c, k) texelFetch(uWD, ivec2(c, k), 0)

float elToV(float el) { return 0.5 + 0.5 * sign(el) * sqrt(min(1.0, abs(el) / 1.57079632679)); }

// radiance of the sky of hour k in direction d (already exposed)
vec3 skyTabSample(int k, vec3 d) {
  vec3 sd = WD(0, k).xyz;
  if (WD(1, k).w < 0.5) sd = WD(2, k).xyz;
  vec2 a = d.xz, b = sd.xz;
  float la = max(length(a), 1e-5), lb = max(length(b), 1e-5);
  float u = acos(clamp(dot(a / la, b / lb), -1.0, 1.0)) / PI;
  float v = elToV(asin(clamp(d.y, -1.0, 1.0)));
  u = clamp(u, 0.5 / ${SKY_W}.0, 1.0 - 0.5 / ${SKY_W}.0);
  v = clamp(v, 0.5 / ${SKY_H}.0, 1.0 - 0.5 / ${SKY_H}.0);
  return texture(uSkyTab, vec2(u, (float(k) + v) / 24.0)).rgb;
}
`;

export const NOISE = /* glsl */`
uniform sampler2D uNoise;
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 hash32(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
vec4 noiseT(vec2 uv) { return texture(uNoise, uv); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
`;

export const PACK = /* glsl */`
vec2 octEncode(vec3 n) {
  n /= (abs(n.x) + abs(n.y) + abs(n.z));
  vec2 e = n.y >= 0.0 ? n.xz : (1.0 - abs(n.zx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.z >= 0.0 ? 1.0 : -1.0);
  return e;
}
vec3 octDecode(vec2 e) {
  vec3 n = vec3(e.x, 1.0 - abs(e.x) - abs(e.y), e.y);
  if (n.y < 0.0) n.xz = (1.0 - abs(n.zx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.z >= 0.0 ? 1.0 : -1.0);
  return normalize(n);
}
vec3 toLinear(vec3 c) { return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }
`;

// material classes stored in the G-buffer
export const MC = { DEFAULT: 0, WATER: 1, FOLIAGE: 2, GLASS: 3, SKIN: 4, WETGROUND: 5, METAL: 6 };

export const GBUFFER_OUT = /* glsl */`
layout(location = 0) out vec4 gAlbedo;
layout(location = 1) out vec4 gNormal;
layout(location = 2) out vec4 gEmissive;
layout(location = 3) out float gDepth;
void writeG(vec3 albedo, float rough, vec3 N, float metal, int wedge, int mclass, vec3 emissive, float extra) {
  gAlbedo = vec4(sqrt(SAT(albedo)), SAT(rough));
  gNormal = vec4(octEncode(N), metal, float(wedge + 32 * mclass));
  gEmissive = vec4(max(emissive, vec3(0.0)), extra);
  gDepth = vViewDist;
}
`;

// dithered distance fade so detail arrives without popping
export const FADE = /* glsl */`
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

export const VS_HEAD = /* glsl */`
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform vec3 uCamPos;
uniform float uTime;
`;

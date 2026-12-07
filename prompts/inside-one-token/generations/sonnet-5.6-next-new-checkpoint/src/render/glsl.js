// Shared GLSL.

export const FSQ_VERT = /* glsl */`
in vec3 position;
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const PRECISION = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
precision highp usampler2D;
precision highp sampler2DArray;
`;

export const HASH = /* glsl */`
float hash11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float hash13(vec3 p3) { p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
float vnoise3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
`;

// periodic (tileable) noise for texture baking; uv in lattice units, per = lattice period
export const PNOISE = /* glsl */`
float pnoise(vec2 uv, vec2 per) {
  vec2 i = floor(uv), f = fract(uv); vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 i0 = mod(i, per), i1 = mod(i + 1.0, per);
  return mix(mix(hash12(i0), hash12(vec2(i1.x, i0.y)), u.x), mix(hash12(vec2(i0.x, i1.y)), hash12(i1), u.x), u.y);
}
float pfbm(vec2 uv, vec2 per, int oct) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < oct; i++) { s += a * pnoise(uv, per); uv *= 2.0; per *= 2.0; a *= 0.5; }
  return s;
}
// periodic worley: returns (distance to nearest, distance to second, random of nearest)
vec3 pworley(vec2 uv, vec2 per) {
  vec2 i = floor(uv), f = fract(uv);
  float d1 = 9.0, d2 = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), c = mod(i + g, per);
    vec2 o = hash22(c + 13.1);
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; id = hash12(c + 71.7); } else if (d < d2) d2 = d;
  }
  return vec3(d1, d2, id);
}
`;

// Height-fog shared by the haze march and every forward-rendered light.
export const FOG = /* glsl */`
uniform vec4 uFog;       // base density, scale height, ground-mist density, mist height
float fogDensity(float y) {
  return uFog.x * exp(-max(y, 0.0) / uFog.y) + uFog.z * exp(-max(y, 0.0) / uFog.w);
}
float expInt(float y0, float y1, float H) {
  float a = exp(-max(y0, 0.0) / H), b = exp(-max(y1, 0.0) / H);
  float d = (y1 - y0) / H;
  return abs(d) < 1e-3 ? a : (a - b) / d;
}
float transmittance(vec3 cam, vec3 p) {
  float dist = length(p - cam);
  float tau = dist * (uFog.x * expInt(cam.y, p.y, uFog.y) + uFog.z * expInt(cam.y, p.y, uFog.w));
  return exp(-max(tau, 0.0));
}
`;

// linear view distance from the (possibly reversed) depth buffer
export const DEPTH = /* glsl */`
uniform mat4 uProjInv;
uniform float uReversed;
float viewDistZ(vec2 uv, float d) {
  vec4 ndc = vec4(uv * 2.0 - 1.0, uReversed > 0.5 ? d : d * 2.0 - 1.0, 1.0);
  vec4 v = uProjInv * ndc;
  return -v.z / v.w;
}
vec3 viewPos(vec2 uv, float d) {
  vec4 ndc = vec4(uv * 2.0 - 1.0, uReversed > 0.5 ? d : d * 2.0 - 1.0, 1.0);
  vec4 v = uProjInv * ndc;
  return v.xyz / v.w;
}
bool isSky(float d) { return uReversed > 0.5 ? d <= 0.0 : d >= 1.0; }
`;

export const AGX = /* glsl */`
// AgX tone mapping (Troy Sobotka's transform, minimal fit)
vec3 agxContrast(vec3 x) {
  vec3 x2 = x * x, x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agx(vec3 col) {
  const mat3 inset = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                          0.0784335999999992, 0.878468636469772, 0.0784336,
                          0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 outset = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                           -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                           -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  const float minEv = -12.47393, maxEv = 4.026069;
  col = inset * max(col, vec3(1e-10));
  col = clamp(log2(col), minEv, maxEv);
  col = (col - minEv) / (maxEv - minEv);
  col = agxContrast(col);
  return col;
}
vec3 agxLook(vec3 c) {
  // a warm, slightly punchy grade on the AgX base
  const vec3 lw = vec3(0.2126, 0.7152, 0.0722);
  float l = dot(c, lw);
  c = pow(max(c, 0.0), vec3(1.16, 1.19, 1.22));
  c = l * 0.0 + c;
  float l2 = dot(c, lw);
  c = l2 + 1.18 * (c - l2);
  return clamp(c, 0.0, 1.0);
}
vec3 agxEotf(vec3 c) {
  const mat3 outset = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                           -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                           -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  return outset * c;   // already display-encoded (about sRGB)
}
`;

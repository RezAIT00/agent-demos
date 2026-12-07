precision highp float;
precision highp int;
precision highp sampler2D;

#define PI 3.14159265359
#define TAU 6.28318530718

uniform vec2 uRes;        // render target size in pixels
uniform vec2 uJitter;     // sub-pixel jitter (pixels)
uniform vec3 uRo;         // camera position (scene units)
uniform mat3 uCamM;       // columns: right, up, forward
uniform float uTanFov;    // tan(vertical fov / 2)
uniform float uTime;      // film time (s)
uniform float uEvent;     // event time (ms)
uniform float uFocus;     // focus distance (scene units)
uniform int uZero;        // always 0: stops the compiler unrolling loops
uniform int uLive;        // 1 in the live page (cheaper settings)

out vec4 fragColor;

// ---------------------------------------------------------------- hashing and noise
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
vec3 hash32(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
vec3 hash33(vec3 p3) { p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }

float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
float vnoise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// gradient noise with analytic derivative (value in [-1,1], xy derivative)
vec3 noised(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec2 ga = hash22(i) * 2.0 - 1.0, gb = hash22(i + vec2(1, 0)) * 2.0 - 1.0;
  vec2 gc = hash22(i + vec2(0, 1)) * 2.0 - 1.0, gd = hash22(i + vec2(1, 1)) * 2.0 - 1.0;
  float va = dot(ga, f), vb = dot(gb, f - vec2(1, 0)), vc = dot(gc, f - vec2(0, 1)), vd = dot(gd, f - vec2(1, 1));
  float v = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * (va - vb - vc + vd);
  vec2 d = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * (va - vb - vc + vd) + vec2(vb, vc) - va);
  return vec3(v, d);
}
float fbm(vec2 p, int oct) {
  float a = 0.5, s = 0.0;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = uZero; i < oct; i++) { s += a * vnoise(p); p = m * p; a *= 0.5; }
  return s;
}
float fbm3(vec3 p, int oct) {
  float a = 0.5, s = 0.0;
  for (int i = uZero; i < oct; i++) { s += a * vnoise3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
// cellular noise: returns F1, F2, cell id
vec3 worley2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float f1 = 8.0, f2 = 8.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y);
    vec2 o = hash22(i + g);
    float d = length(g + o - f);
    if (d < f1) { f2 = f1; f1 = d; id = hash12(i + g + 7.7); } else if (d < f2) f2 = d;
  }
  return vec3(f1, f2, id);
}

// ---------------------------------------------------------------- rotations and ops
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float saturate(float x) { return clamp(x, 0.0, 1.0); }
vec3 saturate3(vec3 x) { return clamp(x, 0.0, 1.0); }
float linstep(float a, float b, float x) { return clamp((x - a) / (b - a), 0.0, 1.0); }

// ---------------------------------------------------------------- signed distance primitives
float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float sdRBox(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
float sdTaper(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
float sdEllipsoid(vec3 p, vec3 r) { float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
float sdTorus(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }
float sdCylY(vec3 p, float r, float h) { vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float sdRRect(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r; }

// ---------------------------------------------------------------- analytic ray intersections
// returns (tNear, tFar); tNear > tFar means miss
vec2 iBox(vec3 ro, vec3 invRd, vec3 bmin, vec3 bmax) {
  vec3 t0 = (bmin - ro) * invRd, t1 = (bmax - ro) * invRd;
  vec3 tn = min(t0, t1), tf = max(t0, t1);
  return vec2(max(max(tn.x, tn.y), tn.z), min(min(tf.x, tf.y), tf.z));
}
vec3 boxNormal(vec3 p, vec3 bmin, vec3 bmax) {
  vec3 c = 0.5 * (bmin + bmax), h = 0.5 * (bmax - bmin);
  vec3 d = (p - c) / h;
  vec3 a = abs(d);
  if (a.x > a.y && a.x > a.z) return vec3(sign(d.x), 0.0, 0.0);
  if (a.y > a.z) return vec3(0.0, sign(d.y), 0.0);
  return vec3(0.0, 0.0, sign(d.z));
}
vec2 iSphere(vec3 ro, vec3 rd, vec3 c, float r) {
  vec3 oc = ro - c; float b = dot(oc, rd), h = b * b - dot(oc, oc) + r * r;
  if (h < 0.0) return vec2(1e20, -1e20);
  h = sqrt(h); return vec2(-b - h, -b + h);
}
// infinite cylinder along y
vec2 iCylY(vec3 ro, vec3 rd, vec2 c, float r) {
  vec2 oc = ro.xz - c; float a = dot(rd.xz, rd.xz), b = dot(oc, rd.xz), cc = dot(oc, oc) - r * r;
  float h = b * b - a * cc;
  if (h < 0.0 || a < 1e-9) return vec2(1e20, -1e20);
  h = sqrt(h); return vec2((-b - h) / a, (-b + h) / a);
}

// ---------------------------------------------------------------- physically based shading
float D_GGX(float NoH, float a) { float a2 = a * a; float d = NoH * NoH * (a2 - 1.0) + 1.0; return a2 / (PI * d * d + 1e-7); }
float V_Smith(float NoV, float NoL, float a) {
  float a2 = a * a;
  float gv = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2);
  float gl = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2);
  return 0.5 / (gv + gl + 1e-6);
}
vec3 F_Schlick(float c, vec3 F0) { float m = 1.0 - c; float m2 = m * m; return F0 + (1.0 - F0) * m2 * m2 * m; }
// direct light from a punctual/directional source of irradiance E
vec3 brdf(vec3 N, vec3 V, vec3 L, vec3 albedo, float rough, vec3 F0, float metal, vec3 E) {
  float NoL = dot(N, L); if (NoL <= 0.0) return vec3(0);
  float NoV = abs(dot(N, V)) + 1e-4;
  vec3 H = normalize(V + L);
  float NoH = saturate(dot(N, H)), VoH = saturate(dot(V, H));
  float a = max(rough * rough, 0.002);
  vec3 F = F_Schlick(VoH, F0);
  vec3 spec = D_GGX(NoH, a) * V_Smith(NoV, NoL, a) * F;
  vec3 diff = albedo * (1.0 - metal) * (1.0 - F) / PI;
  return (diff + spec) * E * NoL;
}
// Karis analytic environment BRDF approximation
vec3 envBRDF(vec3 F0, float rough, float NoV) {
  vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022), c1 = vec4(1.0, 0.0425, 1.04, -0.04);
  vec4 r = rough * c0 + c1;
  float a004 = min(r.x * r.x, exp2(-9.28 * NoV)) * r.x + r.y;
  vec2 ab = vec2(-1.04, 1.04) * a004 + r.zw;
  return F0 * ab.x + ab.y;
}

// ---------------------------------------------------------------- camera
vec3 camRay(vec2 fc, out vec2 ndc) {
  vec2 p = (fc + uJitter - 0.5 * uRes) / (0.5 * uRes.y);
  ndc = p;
  return normalize(uCamM * vec3(p * uTanFov, 1.0));
}
// world-space size of one pixel at distance d
float pxAt(float d) { return 2.0 * uTanFov * d / uRes.y; }

// blackbody-ish warm colour helper (linear)
vec3 kelvin(float k) {
  vec3 warm = vec3(1.0, 0.55, 0.22), neutral = vec3(1.0, 0.93, 0.85), cool = vec3(0.72, 0.82, 1.0);
  return k < 4800.0 ? mix(warm, neutral, linstep(2200.0, 4800.0, k)) : mix(neutral, cool, linstep(4800.0, 9000.0, k));
}

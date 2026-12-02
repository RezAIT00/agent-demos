// ---------------------------------------------------------------- shared GLSL
const GLSL_COMMON = /* glsl */`
precision highp float;
precision highp sampler3D;
#define PI 3.141592653589793
uniform sampler2D uNoise;
uniform float uTime;
uniform vec4 uClip;
uniform float uBoxOn;
uniform vec3 uBoxMin, uBoxMax;
uniform vec3 uSunDir, uSunCol;
uniform vec3 uSkyZen, uSkyHor, uSkyGnd;
uniform float uSkyMode;

void portalClip(vec3 p){
  if (dot(vec4(p,1.0), uClip) < 0.0) discard;
  if (uBoxOn > 0.5 && (any(lessThan(p, uBoxMin)) || any(greaterThan(p, uBoxMax)))) discard;
}
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 hash32(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); q += dot(q, q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec4 nz(vec2 p){ return texture(uNoise, p); }

// Procedural sky + a far landscape seen over the walls and through windows.
vec3 skyBase(vec3 d){
  float y = d.y;
  vec3 col = mix(uSkyHor, uSkyZen, pow(clamp(y, 0.0, 1.0), 0.55));
  float s = max(dot(d, uSunDir), 0.0);
  col += vec3(1.0, 0.72, 0.42) * (pow(s, 6.0) * 0.20 + pow(s, 48.0) * 0.35);
  if (y < 0.0) col = mix(uSkyHor, uSkyGnd, smoothstep(0.0, 0.25, -y));
  return col;
}
vec3 skyFull(vec3 d){
  vec3 col = skyBase(d);
  float az = atan(d.z, d.x) / (2.0 * PI);
  if (d.y > 0.02) {
    vec2 cp = d.xz / (d.y + 0.22);
    float drift = uTime / 40.0;
    float c = nz(cp * 0.11 + vec2(drift, 0.0)).r * 0.65 + nz(cp * 0.31 + vec2(drift, 0.37)).g * 0.35;
    float cl = smoothstep(0.52, 0.78, c) * smoothstep(0.02, 0.2, d.y);
    col = mix(col, vec3(1.08, 0.96, 0.86), cl * 0.72);
  }
  float s = max(dot(d, uSunDir), 0.0);
  col += vec3(14.0, 10.5, 6.5) * smoothstep(0.99985, 0.99995, s);
  // hills, three layers, then a strip of distant sea
  float aw = fwidth(d.y) * 1.2 + 0.0008;
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    float h = (textureLod(uNoise, vec2(az * (2.0 + f), 0.13 + f * 0.29), 0.0).r - 0.5) * (0.17 - f * 0.035) + 0.075 - f * 0.036;
    float m = smoothstep(h + aw, h - aw, d.y);
    vec3 hc = i == 0 ? vec3(0.42, 0.45, 0.56) : i == 1 ? vec3(0.30, 0.34, 0.30) : vec3(0.19, 0.23, 0.13);
    hc = mix(hc, uSkyHor, 0.42 - f * 0.15);
    // cypress spikes and village specks on the nearer ridges
    if (i == 2) {
      float cx = az * 190.0; float id = floor(cx); float fx = fract(cx) - 0.5;
      vec3 r = hash32(vec2(id, 7.0));
      float th = h + step(0.62, r.x) * (0.012 + 0.028 * r.y) * clamp(1.0 - abs(fx) * 3.2, 0.0, 1.0);
      float tm = smoothstep(th + aw, th - aw, d.y);
      col = mix(col, vec3(0.07, 0.11, 0.06), tm);
      vec2 vc = vec2(az * 320.0, d.y * 240.0); vec3 vr = hash32(floor(vc));
      if (d.y < h - 0.006 && d.y > h - 0.04 && vr.x > 0.9) hc = mix(vec3(0.86,0.78,0.66), vec3(0.55,0.28,0.18), step(0.6, fract(vc.y)));
    }
    col = mix(col, hc, m);
  }
  if (d.y < -0.07) col = mix(col, uSkyGnd, smoothstep(-0.07, -0.16, d.y));
  return col;
}
`;

const GLSL_SHADOW = /* glsl */`
uniform sampler2D uShadowMap;
uniform mat4 uShadowMat;
uniform vec4 uShadowPar;   // x: uv per metre, y: depth per metre, z: softness, w: on
float sunShadow(vec3 p, vec3 ng, float rot){
  vec3 q = p + ng * 0.018 + uSunDir * 0.012;
  vec4 c = uShadowMat * vec4(q, 1.0);
  vec3 s = c.xyz;
  if (any(lessThan(s, vec3(0.0))) || any(greaterThan(s, vec3(1.0)))) return 1.0;
  float zr = s.z - 0.012 * uShadowPar.y;
  float search = 0.16 * uShadowPar.x;
  float bsum = 0.0, bn = 0.0;
  for (int i = 0; i < 10; i++) {
    float r = sqrt((float(i) + 0.5) / 10.0), a = float(i) * 2.39996323 + rot * 6.2831853;
    float z = textureLod(uShadowMap, s.xy + vec2(cos(a), sin(a)) * r * search, 0.0).r;
    if (z < zr) { bsum += z; bn += 1.0; }
  }
  if (bn < 0.5) return 1.0;
  float dist = (zr - bsum / bn) / uShadowPar.y;                 // metres between blocker and receiver
  float rad = clamp(dist * uShadowPar.z, 0.006, 0.11) * uShadowPar.x;
  float lit = 0.0;
  for (int i = 0; i < 20; i++) {
    float r = sqrt((float(i) + 0.5) / 20.0), a = float(i) * 2.39996323 + rot * 6.2831853;
    vec2 o = vec2(cos(a), sin(a)) * r * rad;
    lit += step(zr, textureLod(uShadowMap, s.xy + o, 0.0).r);
  }
  return lit / 20.0;
}
float sunShadowHard(vec3 p){
  vec4 c = uShadowMat * vec4(p, 1.0);
  if (any(lessThan(c.xyz, vec3(0.0))) || any(greaterThan(c.xyz, vec3(1.0)))) return 1.0;
  return step(c.z - 0.02 * uShadowPar.y, texture(uShadowMap, c.xy).r);
}
`;

const GLSL_PROBE = /* glsl */`
uniform sampler3D uProbe;
uniform vec3 uProbeMin, uProbeInv, uProbeRes;
// Ambient-cube irradiance from the volume baked at start-up.
vec3 probeFace(vec3 g, float face){
  vec3 c = clamp(g, vec3(0.5), uProbeRes - 0.5);
  return texture(uProbe, vec3((c.x + face * uProbeRes.x) / (6.0 * uProbeRes.x), c.y / uProbeRes.y, c.z / uProbeRes.z)).rgb;
}
vec3 probeIrr(vec3 p, vec3 n){
  vec3 g = (p + n * 0.18 - uProbeMin) * uProbeInv * (uProbeRes - 1.0) + 0.5;
  vec3 n2 = n * n;
  return probeFace(g, n.x >= 0.0 ? 0.0 : 1.0) * n2.x
       + probeFace(g, n.y >= 0.0 ? 2.0 : 3.0) * n2.y
       + probeFace(g, n.z >= 0.0 ? 4.0 : 5.0) * n2.z;
}
`;

const MAX_SHAFTS = 12;
const GLSL_MASK = /* glsl */`
uniform int uShaftN;
uniform mat4 uShaftW2L[${MAX_SHAFTS}];
uniform vec4 uShaftP[${MAX_SHAFTS}];     // x: kind (0 rect, 1 arched), y: density, z: mullions across, w: transoms
float shaftMask(vec3 q, vec4 P){
  vec2 w = q.xy;
  float m = smoothstep(0.0, 0.10, w.x) * smoothstep(1.0, 0.90, w.x) * smoothstep(0.0, 0.07, w.y);
  if (P.x > 0.5) {
    float ax = (w.x - 0.5) * 2.0;
    float top = 0.62 + 0.38 * sqrt(max(0.0, 1.0 - ax * ax));
    m *= smoothstep(top, top - 0.09, w.y);
  } else m *= smoothstep(1.0, 0.93, w.y);
  if (P.z > 0.5) m *= smoothstep(0.03, 0.13, abs(fract(w.x * (P.z + 1.0) + 0.5) - 0.5));
  if (P.w > 0.5) m *= smoothstep(0.03, 0.13, abs(fract(w.y * (P.w + 1.0) + 0.5) - 0.5));
  m *= smoothstep(0.0, 0.05, q.z) * (1.0 - 0.55 * smoothstep(0.45, 1.0, q.z));
  return m;
}
`;
const GLSL_SHAFT = /* glsl */`
${GLSL_MASK}
uniform vec3 uShaftCol;
uniform vec4 uHaze;                      // rgb, density
// In-scattered sunlight along ro + rd*t for t in [t0, t1].
vec3 inscatter(vec3 ro, vec3 rd, float t0, float t1, float jit){
  float sum = 0.0;
  for (int i = 0; i < ${MAX_SHAFTS}; i++) {
    if (i >= uShaftN) break;
    vec3 o = (uShaftW2L[i] * vec4(ro, 1.0)).xyz;
    vec3 d = (uShaftW2L[i] * vec4(rd, 0.0)).xyz;
    vec3 inv = 1.0 / (d + vec3(1e-6));
    vec3 a = -o * inv, b = (1.0 - o) * inv;
    vec3 lo = min(a, b), hi = max(a, b);
    float ta = max(max(lo.x, lo.y), max(lo.z, t0));
    float tb = min(min(hi.x, hi.y), min(hi.z, t1));
    if (tb <= ta) continue;
    float acc = 0.0;
    for (int k = 0; k < 10; k++) {
      float t = ta + (tb - ta) * (float(k) + jit) / 10.0;
      vec3 q = o + d * t;
      vec3 wp = ro + rd * t;
      // explicit mip level: an implicit derivative inside this loop is undefined, and was not bit-repeatable
      float swirl = 0.72 + 0.56 * textureLod(uNoise, vec2(wp.x * 0.19 + wp.y * 0.11, wp.z * 0.17 - wp.y * 0.07) + vec2(sin(uTime * PI / 20.0), cos(uTime * PI / 20.0)) * 0.035, 2.0).r;
      acc += shaftMask(q, uShaftP[i]) * swirl;
    }
    sum += acc / 10.0 * (tb - ta) * uShaftP[i].y;
  }
  float mu = dot(rd, uSunDir);
  float g = 0.35;
  float phase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5);
  return uShaftCol * sum * (0.45 + 0.55 * phase);
}
// Where does this view ray enter the cell? (just past the portal plane it came through)
float entryT(vec3 ro, vec3 rd){
  float s = dot(vec4(ro, 1.0), uClip);
  if (s >= 0.0) return 0.0;
  float k = dot(uClip.xyz, rd);
  return k > 1e-6 ? -s / k : 0.0;
}
vec3 atmosphere(vec3 col, vec3 ro, vec3 wp, float jit){
  vec3 v = wp - ro; float dist = length(v); vec3 rd = v / dist;
  float t0 = entryT(ro, rd);
  // haze begins 27 m from the eye; written as a difference so the pieces either side of a doorway add up
  if (uHaze.a > 0.0) col = mix(col, uHaze.rgb, 1.0 - exp(-(max(dist - 27.0, 0.0) - max(t0 - 27.0, 0.0)) * uHaze.a));
  if (uShaftN > 0) col += inscatter(ro, rd, t0, dist, jit);
  return col;
}
`;

// Terrain (forest, grass, granite), foliage clumps and the water surface.
import { PRELUDE, NOISE, PACK, GBUFFER_OUT, VS_HEAD, WEDGE_DATA, FADE } from './common.js';

export const TERRAIN_VS = PRELUDE + VS_HEAD + /* glsl */`
in vec3 position;
in vec3 normal;
in vec3 color;
out vec3 vObj;
out vec3 vN;
out vec3 vColor;
out float vViewDist;
void main() {
  vObj = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = mat3(modelMatrix) * normal;
  vColor = color;
  vec4 mv = viewMatrix * wp;
  vViewDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

export const TERRAIN_FS = PRELUDE + /* glsl */`
uniform int uWedge;
uniform mat4 modelMatrix;
in vec3 vObj;
in vec3 vN;
in vec3 vColor;
in float vViewDist;
` + WEDGE_DATA + NOISE + PACK + GBUFFER_OUT + /* glsl */`
void main() {
  vec3 N = normalize(vN);
  vec2 uv = vObj.xz;
  float px = max(max(fwidth(uv.x), fwidth(uv.y)), 1e-3);
  float forest = vColor.r, rocky = vColor.g, sandy = vColor.b;
  float slope = 1.0 - N.y;
  vec4 n1 = noiseT(uv * 0.0071);
  vec4 n2 = noiseT(uv * 0.043);
  vec4 n3 = noiseT(uv * 0.31);
  // lush sub-tropical canopy
  vec3 g1 = vec3(0.030, 0.062, 0.014), g2 = vec3(0.058, 0.105, 0.024), g3 = vec3(0.085, 0.10, 0.026);
  vec3 veg = mix(g1, g2, smoothstep(0.35, 0.7, n2.r));
  veg = mix(veg, g3, smoothstep(0.55, 0.8, n1.b) * 0.7);
  veg *= 0.75 + 0.55 * n3.g;
  // grass lawns where not forest
  vec3 grass = vec3(0.085, 0.13, 0.03) * (0.7 + 0.6 * n2.g) * (0.8 + 0.4 * noiseT(uv * 1.3).a);
  vec3 albedo = mix(grass, veg, forest);
  float rk = SAT(rocky + smoothstep(0.38, 0.56, slope + (n2.b - 0.5) * 0.35) * (1.0 - sandy));
  if (rk > 0.01) {
    // weathered granite: jointed blocks, vertical rain streaks, green in the cracks.
    // Cliff coordinates run along the face (q.x) and up it (q.y) so nothing bands like contour lines.
    vec2 q = vec2(uv.x * 0.83 + uv.y * 0.56, vObj.y + (n2.r - 0.5) * 9.0);
    float blocks = noiseT(q * vec2(0.023, 0.017)).r;
    float joints = 1.0 - smoothstep(0.008, 0.03 + px * 0.02, abs(noiseT(q * vec2(0.041, 0.011)).g - 0.5));
    float joints2 = 1.0 - smoothstep(0.006, 0.022 + px * 0.02, abs(noiseT(q * vec2(0.014, 0.047) + 0.37).r - 0.5));
    vec3 rock = mix(vec3(0.2, 0.19, 0.17), vec3(0.4, 0.37, 0.31), smoothstep(0.3, 0.72, blocks));
    rock = mix(rock, vec3(0.36, 0.2, 0.1), smoothstep(0.6, 0.78, n1.r) * 0.5);
    rock *= 0.78 + 0.44 * n3.r;
    rock *= 1.0 - 0.45 * smoothstep(0.52, 0.8, noiseT(q * vec2(0.09, 0.006)).g);
    rock *= 1.0 - 0.6 * max(joints, joints2 * 0.7);
    float crevice = smoothstep(0.58, 0.7, noiseT(q * vec2(0.031, 0.052) + 0.71).b + joints * 0.12) * (1.0 - smoothstep(0.55, 0.8, slope));
    rock = mix(rock, veg * (0.7 + 0.8 * n3.a), crevice);
    albedo = mix(albedo, rock, rk);
    float e = 2.2;
    float h0 = noiseT(q * vec2(0.023, 0.017)).r, hu = noiseT((q + vec2(e, 0.0)) * vec2(0.023, 0.017)).r, hv = noiseT((q + vec2(0.0, e)) * vec2(0.023, 0.017)).r;
    vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N) + vec3(1e-4));
    N = normalize(N + (T * (h0 - hu) + vec3(0.0, 1.0, 0.0) * (h0 - hv)) * 5.0 * rk * (1.0 - smoothstep(1.5, 6.0, px)));
  }
  albedo = mix(albedo, vec3(0.3, 0.22, 0.12) * (0.8 + 0.4 * n3.a), sandy);
  // bumpy canopy: tilt the normal by clumps so hills read as thousands of crowns
  float canopy = forest * (1.0 - rk);
  if (canopy > 0.05) {
    float k = 1.0 - smoothstep(1.2, 4.0, px);
    vec2 e = vec2(1.6, 0.0);
    float h0 = noiseT(uv * 0.019).g, hx = noiseT((uv + e.xy) * 0.019).g, hz = noiseT((uv + e.yx) * 0.019).g;
    vec3 bump = mat3(modelMatrix) * vec3(h0 - hx, 0.0, h0 - hz);
    N = normalize(N + bump * 5.0 * canopy * k);
    albedo *= mix(1.0, 0.55 + h0 * 0.9, canopy * k);
  }
  float wet = WD(9, uWedge).y;
  albedo *= 1.0 - 0.3 * wet;
  writeG(albedo, mix(0.92, 0.5, wet), N, 0.0, uWedge, canopy > 0.5 ? 2 : 0, vec3(0.0), 0.0);
}
`;

// leaf clumps: displaced lumpy shells carry procedural leaves; cards are cut to leaf shapes
export const FOLIAGE_VS = PRELUDE + VS_HEAD + /* glsl */`
in vec3 position;
in vec3 normal;
in vec3 color;
in vec2 uv;
in float aKind;
#ifdef USE_INSTANCING
in mat4 instanceMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
in vec3 instanceColor;
#endif
uniform vec2 uFade;
uniform vec2 uNear;
out vec3 vObj;
out vec3 vN;
out vec3 vColor;
out vec2 vUv;
flat out float vKind;
out float vViewDist;
out float vFadeF;
void main() {
  vec3 p = position;
  vec3 n = normal;
  vec3 origin = vec3(0.0);
  float seed = 0.0;
#ifdef USE_INSTANCING
  origin = instanceMatrix[3].xyz;
  seed = fract(origin.x * 0.113 + origin.z * 0.271);
  p = (instanceMatrix * vec4(p, 1.0)).xyz;
  n = mat3(instanceMatrix) * n;
#endif
  if (aKind > 0.5) { // leaves tremble
    p.x += sin(uTime * TAU * 0.47 + seed * 30.0 + position.y * 2.0 + position.x * 3.0) * 0.045;
    p.y += sin(uTime * TAU * 0.61 + seed * 50.0 + position.z * 2.5) * 0.03;
  }
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vObj = p;
  vN = mat3(modelMatrix) * n;
  vec3 c = color;
#ifdef USE_INSTANCING_COLOR
  c *= instanceColor;
#endif
  vColor = c;
  vUv = uv;
  vKind = aKind;
  vec4 mv = viewMatrix * wp;
  vViewDist = -mv.z;
  vec3 wo = (modelMatrix * vec4(origin, 1.0)).xyz;
#ifndef USE_INSTANCING
  wo = wp.xyz;
#endif
  float d = distance(wo, uCamPos);
  vFadeF = 1.0;
  if (uFade.y > 0.0) vFadeF = 1.0 - smoothstep(uFade.x, uFade.y, d);
  if (uNear.y > 0.0) vFadeF *= smoothstep(uNear.x, uNear.y, d);
  gl_Position = projectionMatrix * mv;
  if (vFadeF <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const FOLIAGE_FS = PRELUDE + /* glsl */`
uniform int uWedge;
uniform vec3 uCamPos;
in vec3 vObj;
in vec3 vN;
in vec3 vColor;
in vec2 vUv;
flat in float vKind;
in float vViewDist;
in float vFadeF;
` + WEDGE_DATA + NOISE + PACK + GBUFFER_OUT + FADE + /* glsl */`
void main() {
  if (vFadeF < 0.999 && vFadeF <= ign(gl_FragCoord.xy)) discard;
  vec3 N = normalize(vN);
  vec3 albedo = toLinear(vColor);
  if (vKind > 0.5) { // a card of leaves
    vec2 q = vUv * 5.0;
    vec2 i = floor(q);
    float hit = 0.0;
    float shade = 1.0;
    for (int a = 0; a <= 1; a++) for (int b = 0; b <= 1; b++) {
      vec2 c = i + vec2(a, b);
      vec3 h = hash32(c + floor(vKind * 7.0));
      vec2 d = q - c - (h.xy - 0.5) * 0.8;
      float ang = h.z * TAU;
      d = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * d;
      float leaf = 1.0 - (d.x * d.x * 2.4 + d.y * d.y * 8.0);
      if (leaf > 0.0 && leaf > hit) { hit = leaf; shade = 0.65 + 0.7 * h.x + 0.25 * step(abs(d.y), 0.03); }
    }
    if (hit <= 0.0 || length(vUv - 0.5) > 0.52) discard;
    albedo *= shade;
    if (!gl_FrontFacing) N = -N;
  } else {
    vec2 uv = vObj.xz + vObj.y * vec2(0.71, 0.53);
    float k = 1.0 - smoothstep(0.06, 0.3, max(fwidth(uv.x), fwidth(uv.y)));
    float n = noiseT(uv * 0.42).g;
    float f = noiseT(uv * 1.7).a;
    albedo *= mix(1.0, (0.5 + 1.0 * n) * (0.7 + 0.6 * f), k);
    N = normalize(N + (noiseT(uv * 0.9).rgb - 0.5) * 1.1 * k);
  }
  float wet = WD(9, uWedge).y;
  albedo *= 1.0 - 0.2 * wet;
  writeG(albedo, mix(0.75, 0.35, wet), N, 0.0, uWedge, 2, vec3(0.0), 0.0);
}
`;

export const FOLIAGE_DEPTH_FS = PRELUDE + /* glsl */`
in vec2 vUv;
flat in float vKind;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  if (vKind > 0.5) {
    if (length(vUv - 0.5) > 0.46 || hash12(floor(vUv * 11.0) + floor(vKind * 7.0)) < 0.35) discard;
  }
}
`;

export const WATER_VS = PRELUDE + VS_HEAD + /* glsl */`
in vec3 position;
out vec3 vObj;
out vec3 vWorld;
out float vViewDist;
void main() {
  vObj = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vViewDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

export const MAX_WAKES = 14;

export const WATER_FS = PRELUDE + /* glsl */`
uniform int uWedge;
uniform float uTime;
uniform vec3 uCamPos;
uniform mat4 modelMatrix;
uniform vec4 uBoatA[${MAX_WAKES}]; // x, z, dirx, dirz (wedge local)
uniform vec4 uBoatB[${MAX_WAKES}]; // length, beam, speed, wake length
in vec3 vObj;
in vec3 vWorld;
in float vViewDist;
` + WEDGE_DATA + NOISE + PACK + GBUFFER_OUT + /* glsl */`
// every wave repeats exactly over the 100 s loop
vec2 waveGrad(vec2 p, vec2 dir, float len, float amp, float cycles) {
  float k = TAU / len;
  float ph = dot(p, dir) * k - TAU * cycles * uTime / 100.0;
  return dir * k * amp * cos(ph);
}
void main() {
  vec2 p = vObj.xz;
  float px = max(max(fwidth(p.x), fwidth(p.y)), 1e-3);
  vec2 g = vec2(0.0);
  float chop = 1.0 - 0.5 * WD(9, uWedge).z;
  g += waveGrad(p, normalize(vec2(0.92, 0.39)), 23.0, 0.12, 26.0);
  g += waveGrad(p, normalize(vec2(-0.55, 0.83)), 13.7, 0.075, 34.0);
  g += waveGrad(p, normalize(vec2(0.21, -0.98)), 8.3, 0.045, 44.0) * (1.0 - smoothstep(1.5, 5.0, px));
  g += waveGrad(p, normalize(vec2(-0.97, -0.24)), 4.9, 0.026, 57.0) * (1.0 - smoothstep(0.8, 3.0, px));
  // scrolling noise ripples, an integer number of tiles per loop
  vec2 s1 = vec2(uTime / 100.0 * 3.0, uTime / 100.0 * 2.0);
  vec2 s2 = vec2(-uTime / 100.0 * 4.0, uTime / 100.0 * 5.0);
  vec2 a = noiseT(p * 0.037 + s1).rg - 0.5;
  vec2 b = noiseT(p.yx * 0.093 + s2).rg - 0.5;
  vec2 c = noiseT(p * 0.41 + s2 * 3.0).rg - 0.5;
  vec2 sw = noiseT(p * 0.0113 + vec2(uTime / 100.0 * 2.0, uTime / 100.0)).rg - 0.5;
  g += sw * 0.11 * (1.0 - smoothstep(14.0, 40.0, px));
  // long swell and tide streaks that still read from a kilometre away
  g += waveGrad(p, normalize(vec2(0.55, 0.835)), 61.0, 0.1, 16.0) * (0.4 + 1.2 * sw.x + 0.6) * (1.0 - smoothstep(10.0, 30.0, px));
  g += a * 0.19 * (1.0 - smoothstep(4.0, 14.0, px));
  g += b * 0.15 * (1.0 - smoothstep(1.5, 6.0, px));
  g += c * 0.09 * (1.0 - smoothstep(0.2, 1.2, px));

  float foam = 0.0;
  for (int i = 0; i < ${MAX_WAKES}; i++) {
    vec4 A = uBoatA[i], B = uBoatB[i];
    if (B.x <= 0.0) continue;
    vec2 d = p - A.xy;
    float along = -dot(d, A.zw);           // behind the boat is positive
    float lat = d.x * A.w - d.y * A.z;
    float L = B.w;
    if (along < -B.x * 0.62 || along > L || abs(lat) > B.y + along * 0.45 + 4.0) continue;
    float spd = B.z;
    float behind = along - B.x * 0.45;
    if (behind > 0.0 && spd > 0.3) {
      float f = 1.0 - behind / L;
      float core = 1.0 - smoothstep(B.y * 0.35, B.y * (0.6 + behind * 0.02), abs(lat));
      foam += core * f * f * smoothstep(0.35, 0.75, noiseT(p * 0.11 + s1 * 6.0).g + f * 0.25);
      float arm = abs(lat) - (B.y * 0.5 + behind * 0.34);
      float armK = exp(-arm * arm / (1.0 + behind * 0.05)) * f * SAT(spd / 5.0);
      vec2 side = vec2(A.w, -A.z) * sign(lat);
      g += side * cos(arm * 2.1) * armK * 0.35;
      foam += armK * 0.25 * step(0.55, noiseT(p * 0.2 - s2 * 5.0).g);
    }
    // water pushed up around the hull
    float hull = length(vec2(along / (B.x * 0.55), lat / (B.y * 0.62)));
    foam += (1.0 - smoothstep(0.95, 1.3, hull)) * smoothstep(0.9, 1.05, hull) * 0.7 * SAT(0.3 + spd * 0.15);
  }
  foam = SAT(foam);
  // rain pocks the surface
  if (WD(9, uWedge).z > 0.5 && px < 0.5) {
    vec2 q = p * 1.3;
    vec2 i = floor(q), f = fract(q) - 0.5;
    vec3 h = hash32(i);
    float ph = fract(uTime * (1.0 + floor(h.z * 3.0) * 0.5) + h.x);
    float r = length(f - (h.xy - 0.5) * 0.4);
    float w = sin((r - ph * 0.55) * 36.0) * smoothstep(0.1, 0.0, abs(r - ph * 0.55)) * (1.0 - ph);
    g += (f / max(r, 1e-3)) * w * 0.5;
    foam += w * 0.1;
  }

  // wind slicks: broad streaks of calm glassy water between ruffled patches
  float slick = noiseT(vec2(p.x * 0.0042 + p.y * 0.0013, p.y * 0.019) + s1).g;
  float slick2 = noiseT(vec2(p.x * 0.011 - p.y * 0.004, p.y * 0.047 + p.x * 0.006) - s1).g;
  float windy = smoothstep(0.38, 0.66, slick * 0.64 + slick2 * 0.36);
  g *= mix(0.72, 1.2, windy);
  vec3 n = normalize(vec3(-g.x * chop, 1.0, -g.y * chop));
  vec3 N = normalize(mat3(modelMatrix) * n);
  // jade-grey harbour water
  vec3 body = vec3(0.006, 0.028, 0.034);
  body = mix(body, vec3(0.012, 0.042, 0.036), noiseT(p * 0.0031).b);
  body *= mix(1.1, 0.9, windy);
  vec3 albedo = mix(body, vec3(0.62, 0.66, 0.68), SAT(foam));
  float rough = mix(0.05 + 0.22 * smoothstep(0.6, 6.0, px) + 0.24 * windy, 0.8, SAT(foam));
  writeG(albedo, rough, N, 0.0, uWedge, foam > 0.55 ? 0 : 1, vec3(0.0), foam);
}
`;

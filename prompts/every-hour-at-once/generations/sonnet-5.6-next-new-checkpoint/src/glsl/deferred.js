// Full-screen passes: ambient occlusion, per-wedge lighting, local light volumes, sky,
// cloud sea, reflections, bloom and the final grade.
import { PRELUDE, NOISE, PACK, WEDGE_DATA } from './common.js';

export const FSQ_VS = /* glsl */`
precision highp float;
in vec3 position;
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// reconstruct world position from linear view depth
export const VIEWPOS = /* glsl */`
uniform mat4 uCamWorld;
uniform vec3 uCamPos;
uniform vec4 uProj;   // 1/P00, 1/P11, P02, P12
vec3 viewRay(vec2 uv) {  // view space ray with z = -1
  vec2 ndc = uv * 2.0 - 1.0;
  return vec3((ndc.x + uProj.z) * uProj.x, (ndc.y + uProj.w) * uProj.y, -1.0);
}
vec3 worldFromDepth(vec2 uv, float d) {
  vec3 v = viewRay(uv) * d;
  return (uCamWorld * vec4(v, 1.0)).xyz;
}
`;

export const SSAO_FS = PRELUDE + /* glsl */`
uniform sampler2D tNormal;
uniform sampler2D tDepth;
uniform mat4 uView;
uniform vec2 uRes;
uniform float uFocal;   // pixels per unit at distance 1
in vec2 vUv;
out vec4 o;
` + VIEWPOS + PACK + /* glsl */`
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  float d = texture(tDepth, vUv).r;
  if (d <= 0.0 || d > 900.0) { o = vec4(1.0); return; }
  vec3 P = viewRay(vUv) * d;
  vec3 Nw = octDecode(texture(tNormal, vUv).xy);
  vec3 N = normalize(mat3(uView) * Nw);
  float ang = ign(gl_FragCoord.xy) * TAU;
  float occ = 0.0;
  const int S = 16;
  // two radii: contact detail and broader occlusion between buildings
  for (int i = 0; i < S; i++) {
    float fi = (float(i) + 0.5) / float(S);
    float R = i % 2 == 0 ? 1.2 : 7.0;
    float rpx = min(R * uFocal / d, 220.0);
    float a = ang + fi * TAU * 3.0;
    vec2 off = vec2(cos(a), sin(a)) * rpx * sqrt(fi) / uRes;
    vec2 uv = vUv + off;
    float sd = texture(tDepth, uv).r;
    if (sd <= 0.0) continue;
    vec3 Q = viewRay(uv) * sd;
    vec3 v = Q - P;
    float l2 = dot(v, v);
    float nd = dot(N, v) / sqrt(l2 + 1e-4);
    float fall = max(0.0, 1.0 - l2 / (R * R * 2.0));
    occ += max(0.0, nd - 0.08) * fall;
  }
  float ao = SAT(1.0 - occ / float(S) * 3.0);
  o = vec4(ao, d, 0.0, 1.0);
}
`;

export const SSAO_BLUR_FS = PRELUDE + /* glsl */`
uniform sampler2D tAO;
uniform sampler2D tDepth;
uniform vec2 uDir;
in vec2 vUv;
out vec4 o;
void main() {
  float d0 = texture(tDepth, vUv).r;
  float sum = 0.0, w = 0.0;
  for (int i = -3; i <= 3; i++) {
    vec2 uv = vUv + uDir * float(i);
    float d = texture(tDepth, uv).r;
    float k = exp(-float(i * i) / 8.0) * exp(-abs(d - d0) / (0.03 * d0 + 0.05));
    sum += texture(tAO, uv).r * k; w += k;
  }
  o = vec4(sum / max(w, 1e-4), 0.0, 0.0, 1.0);
}
`;

export const SHADOW_LOOKUP = /* glsl */`
uniform sampler2DShadow tNearShadow;   // 2x2 atlas: [near A, mid A, near B, mid B]
uniform sampler2DShadow tFarShadow;    // 6x4 atlas, one tile per wedge
uniform mat4 uNearMat[4];
uniform vec4 uNearInfo[4];             // wedge, texel size (m), depth range (m), unused
uniform mat4 uFarMat[24];
uniform vec4 uFarInfo[24];             // wedge offset x, z at bake, texel size, range
uniform vec4 uWedgeOff[24];            // current radial offset x, z

const vec2 POISSON[12] = vec2[](vec2(-0.326,-0.406), vec2(-0.84,-0.074), vec2(-0.696,0.457), vec2(-0.203,0.621),
  vec2(0.962,-0.195), vec2(0.473,-0.48), vec2(0.519,0.767), vec2(0.185,-0.893), vec2(0.507,0.064),
  vec2(0.896,0.412), vec2(-0.322,-0.933), vec2(-0.792,-0.598));

float pcf(sampler2DShadow tex, vec2 uv, float z, vec2 texel, float radius, float rot, vec2 lo, vec2 hi) {
  float c = cos(rot), s = sin(rot);
  mat2 R = mat2(c, s, -s, c);
  float sum = 0.0;
  for (int i = 0; i < 12; i++) {
    vec2 q = clamp(uv + R * POISSON[i] * texel * radius, lo, hi);
    sum += texture(tex, vec3(q, z));
  }
  return sum / 12.0;
}

// 1 = lit. Only the surface's own wedge is ever consulted: shadows cannot cross a gap.
float sunShadow(int k, vec3 P, vec3 N, float rot) {
  for (int i = 0; i < 4; i++) {
    if (int(uNearInfo[i].x) != k) continue;
    float texel = uNearInfo[i].y;
    vec4 q = uNearMat[i] * vec4(P + N * texel * 1.6, 1.0);
    vec3 s = q.xyz / q.w;
    if (s.x < 0.015 || s.x > 0.985 || s.y < 0.015 || s.y > 0.985 || s.z > 1.0 || s.z < 0.0) continue; // reversed depth: 1 = nearest the light
    vec2 off = vec2(float(i % 2), float(i / 2)) * 0.5;
    vec2 uv = off + s.xy * 0.5;
    vec2 ts = 1.0 / vec2(textureSize(tNearShadow, 0));
    float radius = clamp(0.22 / texel, 1.2, 4.0);
    float sl = SAT(1.0 - dot(N, WD(3, k).xyz) * 1.4);
    float v = pcf(tNearShadow, uv, s.z + (0.35 + 2.2 * sl) * texel / uNearInfo[i].z, ts, radius, rot, off + ts * 2.0, off + 0.5 - ts * 2.0);
    return v;
  }
  float texel = uFarInfo[k].z;
  vec3 Pb = P - vec3(uWedgeOff[k].x - uFarInfo[k].x, 0.0, uWedgeOff[k].y - uFarInfo[k].y);
  float slope = SAT(1.0 - dot(N, WD(3, k).xyz) * 1.4);   // grazing sun needs a wider bias or hills chequer
  vec4 q = uFarMat[k] * vec4(Pb + N * texel * (1.5 + 4.0 * slope), 1.0);
  vec3 s = q.xyz / q.w;
  if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0 || s.z > 1.0 || s.z < 0.0) return 1.0;
  vec2 tile = vec2(float(k % 6), float(k / 6));
  vec2 scale = vec2(1.0 / 6.0, 1.0 / 4.0);
  vec2 uv = (tile + s.xy) * scale;
  vec2 ts = scale / 2048.0;
  return pcf(tFarShadow, uv, s.z + (0.9 + 5.0 * slope) * texel / uFarInfo[k].w, ts, 1.4 + 1.6 * slope, rot, tile * scale + ts * 2.0, (tile + 1.0) * scale - ts * 2.0);
}
`;

export const FOG = /* glsl */`
// aerial perspective with the haze of the surface's own hour
vec3 applyFog(vec3 col, int k, vec3 P, vec3 camPos, vec3 camToP) {
  vec4 f = WD(8, k);
  float haze = WD(9, k).x;
  float dist = length(camToP);
  // haze is a shallow layer: integrate its density along the ray
  float a = max(0.0, camPos.y) / 190.0, b = max(0.0, P.y) / 190.0;
  float integ = abs(b - a) > 1e-3 ? (exp(-a) - exp(-b)) / (b - a) : exp(-a);
  // the shower's own murk belongs to the street; from far off it is drawn as cloud and curtains
  float murk = WD(9, k).z * 0.0003;
  float od = (f.w - murk * (1.0 - exp(-max(0.0, camPos.y) / 220.0))) * dist * (0.07 + 0.93 * integ);
  // seen from high above, the hours must read crisp and saturated, not under one milky sheet
  od *= mix(1.0, 0.2, smoothstep(320.0, 1800.0, camPos.y));
  // morning mist lies low over the harbour ring
  vec3 Pl = P; Pl.xz -= uWedgeOff[k].xy;
  float r = length(Pl.xz);
  float harbour = smoothstep(940.0, 1120.0, r) * (1.0 - smoothstep(1390.0, 1560.0, r));
  float low = exp(-max(0.0, P.y) / 34.0);
  // it drifts in banks, so the water shows through between them
  float bank = noiseT(Pl.xz * vec2(0.0009, 0.0027) + vec2(uTime / 100.0, 0.0)).r;
  od += haze * haze * 0.38 * low * (harbour * 0.85 + 0.15) * (0.55 + 0.9 * smoothstep(0.25, 0.8, bank)) * smoothstep(30.0, 500.0, dist) * mix(1.0, 0.2, smoothstep(200.0, 1400.0, camPos.y));
  float t = 1.0 - exp(-od);
  vec3 dir = camToP / max(dist, 1e-3);
  vec3 sky = skyTabSample(k, normalize(vec3(dir.x, 0.035, dir.z)));
  vec3 fogCol = mix(f.rgb, sky, 0.65);
  // looking into the light, the haze glows
  float toSun = max(0.0, dot(dir, WD(3, k).xyz));
  fogCol += WD(4, k).rgb * pow(toSun, 7.0) * 0.07 * (0.4 + haze);
  return mix(col, fogCol, t);
}
`;

export const LIGHT_FS = PRELUDE + /* glsl */`
uniform sampler2D tAlbedo;
uniform sampler2D tNormal;
uniform sampler2D tEmissive;
uniform sampler2D tDepth;
uniform sampler2D tAO;
uniform vec2 uRes;
uniform float uTime;
in vec2 vUv;
out vec4 o;
` + WEDGE_DATA + VIEWPOS + PACK + NOISE + SHADOW_LOOKUP + FOG + /* glsl */`
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

float ggx(float NoH, float a) { float a2 = a * a; float d = NoH * NoH * (a2 - 1.0) + 1.0; return a2 / max(PI * d * d, 1e-6); }
float vis(float NoL, float NoV, float a) { float k = a * 0.5; return 0.25 / max((NoL * (1.0 - k) + k) * (NoV * (1.0 - k) + k), 1e-4); }

void main() {
  float d = texture(tDepth, vUv).r;
  if (d <= 0.0) { o = vec4(0.0); return; }
  vec3 P = worldFromDepth(vUv, d);
  vec4 g0 = texture(tAlbedo, vUv);
  vec4 g1 = texture(tNormal, vUv);
  vec4 g2 = texture(tEmissive, vUv);
  int id = int(g1.w + 0.5);
  int k = id % 32, mc = id / 32;
  vec3 N = octDecode(g1.xy);
  vec3 albedo = g0.rgb * g0.rgb;
  float rough = max(g0.a, 0.03);
  float metal = g1.z;
  vec3 V = normalize(uCamPos - P);
  float ao = texture(tAO, vUv).r;

  vec4 key = WD(3, k);
  vec4 keyI = WD(4, k);
  vec3 L = key.xyz;
  float NoL = dot(N, L);
  float NoV = max(dot(N, V), 1e-3);

  float sh = 1.0;
  bool lit = dot(keyI.rgb, keyI.rgb) > 1e-8;
  if (lit && (NoL > 0.0 || mc == 2 || mc == 4)) {
    vec3 Ls = L; // shadow maps already clamp very low light
    sh = sunShadow(k, P, N, ign(gl_FragCoord.xy) * TAU);
  }
  // soft cloud shadows drifting over the hills in the day
  vec3 up = vec3(0.0, 1.0, 0.0);

  vec3 amb = N.y >= 0.0 ? mix(WD(6, k).rgb, WD(5, k).rgb, N.y) : mix(WD(6, k).rgb, WD(7, k).rgb, -N.y);
  // a touch of directionality so forms keep their shape in shade
  amb *= 1.0 + 0.22 * dot(N, normalize(vec3(L.x, 0.2, L.z)));
  float aoK = mix(1.0, ao, 0.92);

  vec3 F0 = mix(vec3(0.04), albedo, metal);
  vec3 diffCol = albedo * (1.0 - metal);
  vec3 col = vec3(0.0);

  if (lit) {
    float nl = SAT(NoL);
    if (mc == 2) nl = SAT((NoL + 0.45) / 1.45);              // leaves let light through
    if (mc == 4) nl = SAT((NoL + 0.25) / 1.25);
    // water barely takes a shadow: its colour comes from inside it (the glint below is still cut off)
    col += diffCol * keyI.rgb * nl * (mc == 1 ? mix(1.0, sh, 0.1) : sh);
    if (mc == 2) col += albedo * vec3(1.1, 1.25, 0.4) * keyI.rgb * pow(SAT(dot(-V, L)), 4.0) * 0.55 * sh;
    if (NoL > 0.0) {
      vec3 H = normalize(L + V);
      float a = max(rough * rough, 0.003);
      float D = ggx(SAT(dot(N, H)), a);
      vec3 F = F0 + (1.0 - F0) * pow(1.0 - SAT(dot(V, H)), 5.0);
      vec3 spec = D * vis(NoL, NoV, a) * F * PI;
      float cap = 18.0;
      if (mc == 1) { // glitter, not a white sheet: far away the sun path breaks into patches
        vec2 wp = P.xz - uWedgeOff[k].xy;
        float farK = smoothstep(180.0, 2400.0, length(uCamPos - P));
        float patchy = noiseT(vec2(wp.x * 0.0061 + wp.y * 0.0017, wp.y * 0.017)).g;
        cap = mix(30.0, 0.05 + 0.9 * smoothstep(0.52, 0.8, patchy), farK);
      }
      col += min(spec, vec3(cap)) * keyI.rgb * NoL * sh;
    }
  }
  col += diffCol * amb * aoK;

  // reflection of the hour's own sky
  vec3 R = reflect(-V, N);
  vec3 Fa = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - NoV, 5.0);
  if (mc == 3 || mc == 1) {
    float base = mc == 3 ? 0.065 + 0.17 * WD(14, k).z : 0.022; // coated curtain walls read as mirrors in daylight
    Fa = vec3(base) + (1.0 - base) * pow(1.0 - NoV, 5.0) * (mc == 3 ? 0.85 : 1.0);
  }
  if (mc == 5 && g2.a > 0.3) Fa = vec3(0.03) + 0.97 * pow(1.0 - NoV, 5.0);
  float specAmt = (mc == 3 || mc == 1 || mc == 5 || mc == 6) ? 1.0 : (1.0 - rough) * (1.0 - rough);
  if (specAmt > 0.004) {
    vec3 Rr = normalize(mix(R, N, rough * rough));
    vec3 env;
    if (Rr.y > -0.02 || mc == 1) { // water never reflects the ground: a steep wave face still sees sky
      // wind-ruffled water mirrors a higher, darker part of the sky than the glassy slicks do
      float ruf = mc == 1 ? smoothstep(0.14, 0.46, rough) : 0.0;
      env = skyTabSample(k, vec3(Rr.x, mc == 1 ? max(abs(Rr.y), 0.015) + ruf * 0.3 : max(Rr.y, 0.0), Rr.z));
      Fa *= 1.0 - 0.42 * ruf;
      // the lower part of a reflection is other buildings, not sky
      if (mc == 3 || mc == 6) {
        float az = atan(Rr.z, Rr.x);
        float sky_ = noiseT(vec2(az * 0.9, 0.37)).r * 0.34 - 0.05 + noiseT(vec2(az * 3.7, 0.81)).g * 0.16;
        float city = 1.0 - smoothstep(sky_, sky_ + 0.03 + rough, Rr.y);
        // the towers opposite: dim, cool and broken into blocks and floors, never one flat tone
        float blockK = hash11(floor(az * 21.0) + 3.0);
        vec3 cityCol = (WD(6, k).rgb * mix(0.3, 0.12, WD(14, k).z) + keyI.rgb * 0.007) * mix(vec3(0.75, 0.9, 1.18), vec3(1.1, 1.0, 0.86), step(0.78, blockK));
        cityCol *= 0.6 + 0.55 * step(0.3, fract(az * 150.0));
        cityCol *= (0.45 + 1.1 * blockK) * (0.72 + 0.5 * step(0.45, fract(Rr.y * 62.0))) * (0.8 + 0.4 * noiseT(vec2(az * 9.0, floor(Rr.y * 40.0) * 0.07)).a);
        float lamps = step(0.86, noiseT(vec2(floor(az * 170.0), floor(Rr.y * 190.0)) / 512.0 + 0.003).a);
        // in daylight the neighbours are a darker, busier version of the sky behind them
        vec3 byDay = env * (0.22 + 0.42 * blockK) * (0.7 + 0.45 * step(0.3, fract(az * 150.0))) * (0.75 + 0.45 * step(0.45, fract(Rr.y * 62.0)));
        cityCol = mix(cityCol, byDay, WD(14, k).z);
        cityCol += vec3(1.0, 0.72, 0.42) * lamps * 0.5 * (1.0 - WD(14, k).z) * max(WD(10, k).x, 0.12);
        env = mix(env, cityCol, city);
      }
    } else {
      env = WD(7, k).rgb;
      if (mc == 3 || mc == 6) { // looking down into the glass you see shaded streets and facades, not a bright floor
        float az = atan(Rr.z, Rr.x);
        env *= (0.14 + 0.3 * hash11(floor(az * 21.0) + 3.0)) * (0.7 + 0.5 * step(0.3, fract(az * 150.0))) * (0.7 + 0.55 * step(0.45, fract(Rr.y * 44.0))) * vec3(0.85, 0.95, 1.12);
      }
    }
    float horizonOcc = SAT(1.0 + R.y * 1.5);
    vec3 refl = env * Fa * specAmt * mix(1.0, horizonOcc, 0.5) * (mc == 1 ? 1.0 : mix(0.4, 1.0, aoK));
    if (mc == 3) refl *= 0.92;
    col += refl;
  }
  if (mc == 1) { // light scattered back from inside the water, brighter on the faces of waves
    float crest = SAT(1.0 - N.y) * 6.0;
    col += vec3(0.002, 0.015, 0.016) * (keyI.rgb * 0.35 + WD(5, k).rgb) * (1.0 + crest);
  }

  col += g2.rgb;
  // below sea level inside the harbour: we are looking into the aquarium wall
  if (P.y < -0.02) {
    vec2 lp = P.xz - uWedgeOff[k].xy;
    float lr = length(lp);
    bool inlet = (k == 0 || k == 22 || k == 23) && lr > 2155.0 && lr < 2398.0;
    if (((lr > 1054.0 && lr < 1446.0) || inlet) && P.y > -43.5) {
      float phi = atan(lp.x, -lp.y) - float(k) * TAU / 24.0;
      phi = mod(phi + PI, TAU) - PI;
      float depthIn = max(0.0, lr * sin(7.5 * PI / 180.0 - abs(phi)) - 10.0);
      float path = depthIn + max(0.0, -P.y) * 0.22;
      vec3 trans = exp(-vec3(0.07, 0.022, 0.028) * path);
      vec3 sunW = WD(4, k).rgb * 0.16 + WD(5, k).rgb * 0.9 + vec3(0.004, 0.012, 0.022);
      vec3 scatter = sunW * vec3(0.025, 0.2, 0.26) * exp(P.y / 24.0);
      // light dancing down from the surface
      float shaft = noiseT(vec2((lp.x + P.y * 0.35) * 0.021 + uTime * 0.03, 0.4)).r * noiseT(vec2((lp.x - P.y * 0.2) * 0.05 - uTime * 0.02, 0.7)).g;
      float caust = 1.0 - abs(noiseT(vec2(lp.x, lr) * 0.07 + uTime * vec2(0.02, 0.01)).r - noiseT(vec2(lr, lp.x) * 0.055 - uTime * vec2(0.01, 0.02)).g) * 3.0;
      col = col * trans * (1.0 + pow(SAT(caust), 3.0) * 1.2 * exp(P.y / 12.0)) + scatter * (1.0 - exp(-path * 0.07)) + sunW * vec3(0.14, 0.7, 0.62) * pow(shaft * 1.5, 4.0) * exp(P.y / 26.0) * smoothstep(0.5, 7.0, depthIn);
      // the bright, restless underside of the surface along the top of the tank
      float line = exp(P.y / 0.9) * (0.4 + 1.4 * pow(noiseT(vec2(lp.x * 0.19 + uTime * 0.12, lr * 0.07 - uTime * 0.09)).g, 3.0));
      col += sunW * vec3(0.35, 0.8, 0.8) * line;
    }
  }
  col = applyFog(col, k, P, uCamPos, P - uCamPos);
  o = vec4(col, 1.0);
}
`;

// thousands of local lights, each confined to its own wedge
export const LAMP_VS = PRELUDE + /* glsl */`
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
in vec3 position;
in vec4 iPos;    // xyz (wedge local), radius
in vec4 iCol;    // rgb, light group
in vec4 iDir;    // spot direction, cone cos (<= -1 for omni)
flat out vec3 vCenter;
flat out float vRadius;
flat out vec4 vCol;
flat out vec4 vDir;
void main() {
  vec4 c = modelMatrix * vec4(iPos.xyz, 1.0);
  vCenter = c.xyz;
  vRadius = iPos.w;
  vCol = iCol;
  vDir = vec4(mat3(modelMatrix) * iDir.xyz, iDir.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(c.xyz + position * iPos.w * 1.12, 1.0);
}
`;

export const LAMP_FS = PRELUDE + /* glsl */`
uniform sampler2D tAlbedo;
uniform sampler2D tNormal;
uniform sampler2D tEmissive;
uniform sampler2D tDepth;
uniform vec2 uRes;
uniform int uWedge;
flat in vec3 vCenter;
flat in float vRadius;
flat in vec4 vCol;
flat in vec4 vDir;
out vec4 o;
` + WEDGE_DATA + VIEWPOS + PACK + /* glsl */`
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float d = texture(tDepth, uv).r;
  if (d <= 0.0) discard;
  vec3 P = worldFromDepth(uv, d);
  vec3 Lv = vCenter - P;
  float dist2 = dot(Lv, Lv);
  float r2 = vRadius * vRadius;
  if (dist2 > r2) discard;
  vec4 g1 = texture(tNormal, uv);
  int id = int(g1.w + 0.5);
  int k = id % 32, mc = id / 32;
  if (k != uWedge) discard;     // light never leaks into the neighbouring hour
  vec3 N = octDecode(g1.xy);
  float dist = sqrt(dist2);
  vec3 L = Lv / max(dist, 1e-3);
  float x = dist2 / r2;
  float win = SAT(1.0 - x * x);
  float att = win * win / (1.0 + dist2 * 0.14);
  if (vDir.w > -1.0) {
    float c = dot(-L, vDir.xyz);
    att *= smoothstep(vDir.w - 0.18, vDir.w + 0.12, c);
  }
  if (att <= 0.0005) discard;
  vec4 g0 = texture(tAlbedo, uv);
  vec3 albedo = g0.rgb * g0.rgb;
  float rough = max(g0.a, 0.04);
  float metal = g1.z;
  vec3 V = normalize(uCamPos - P);
  float NoL = dot(N, L);
  float diff = SAT(NoL);
  if (mc == 2 || mc == 4) diff = SAT((NoL + 0.4) / 1.4);
  vec3 col = albedo * (1.0 - metal) * diff;
  // glossy and wet surfaces catch long streaks of light
  float a = max(rough * rough, 0.006);
  vec3 H = normalize(L + V);
  float NoH = SAT(dot(N, H));
  float a2 = a * a;
  float dd = NoH * NoH * (a2 - 1.0) + 1.0;
  float D = a2 / max(PI * dd * dd, 1e-6);
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  float F = pow(1.0 - SAT(dot(V, H)), 5.0);
  if (mc == 1) F0 = vec3(0.025);
  vec3 spec = (F0 + (1.0 - F0) * F) * min(D * 0.2, 22.0) * SAT(NoL);
  if (mc == 1) { col *= 0.2; spec *= 1.6; }
  col += spec;
  float on = 1.0;
  int grp = int(vCol.w + 0.5);
  if (grp == 1) on = WD(6, k).w;
  else if (grp == 2) on = WD(7, k).w;
  else if (grp == 3) on = WD(10, k).y;
  else if (grp == 4) on = max(WD(6, k).w, WD(9, k).z);
  else if (grp == 6) on = WD(12, k).w;
  vec3 lc = vCol.rgb * on * WD(5, k).w;
  vec4 f = WD(8, k);
  float fogT = exp(-f.w * length(P - uCamPos) * (0.08 + 0.92 * exp(-max(0.0, uCamPos.y) / 300.0)));
  o = vec4(col * lc * att * fogT, 0.0);
}
`;

// glowing points so that far-away lamps still sparkle (never smaller than a pixel)
export const GLOW_VS = PRELUDE + /* glsl */`
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform vec3 uCamPos;
uniform float uFocal;
uniform vec2 uRes;
uniform int uWedge;
uniform sampler2D tDepthG;
in vec3 position;
in vec4 iPos;
in vec4 iCol;
in vec4 iDir;
out vec2 vQ;
flat out vec3 vC;
` + WEDGE_DATA + /* glsl */`
void main() {
  vec4 c = modelMatrix * vec4(iPos.xyz, 1.0);
  vec4 mv = viewMatrix * c;
  float dist = max(1.0, -mv.z);
  int grp = int(iCol.w + 0.5);
  int k = uWedge;
  float on = 1.0;
  if (grp == 1) on = WD(6, k).w;
  else if (grp == 2) on = WD(7, k).w;
  else if (grp == 3) on = WD(10, k).y;
  else if (grp == 4) on = max(WD(6, k).w, WD(9, k).z);
  else if (grp == 6) on = WD(12, k).w;
  float day = WD(14, k).z;
  float size = 0.28;                       // physical radius of the glowing part
  float px = size * uFocal / dist;
  float minPx = 1.4;
  float drawPx = max(px, minPx);
  // from far above, each lamp still has to count or the night hours read as dead
  float energy = max(mix(0.13, 0.62, smoothstep(500.0, 3000.0, dist)), min(1.0, (px * px) / (minPx * minPx) * 5.0));
  float far = smoothstep(60.0, 260.0, dist);  // near lamps already show their own geometry
  vC = iCol.rgb * on * WD(5, k).w * 0.16 * energy * far * (1.0 - day * 0.85);
  vec4 f = WD(8, k);
  vC *= exp(-f.w * dist * 0.15);
  mv.z += 0.6;
  gl_Position = projectionMatrix * mv;
  // lamps hide behind walls: look at the scene depth around the lamp
  vec2 centre = gl_Position.xy / gl_Position.w * 0.5 + 0.5;
  float lampDist = -mv.z, bias = 1.2 + lampDist * 0.003, seen = 0.0;
  for (int i = 0; i < 5; i++) {
    vec2 o = i == 0 ? vec2(0.0) : vec2(i < 3 ? float(2 * i - 3) : 0.0, i > 2 ? float(2 * i - 7) : 0.0) * 2.0 / uRes;
    float sd = texture(tDepthG, centre + o).r;
    seen += (sd <= 0.0 || sd > lampDist - bias) ? 0.2 : 0.0;
  }
  vC *= seen;
  gl_Position.xy += position.xy * drawPx * 2.0 * gl_Position.w / uRes;
  vQ = position.xy;
  if (dot(vC, vC) < 1e-8) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const GLOW_FS = PRELUDE + /* glsl */`
in vec2 vQ;
flat in vec3 vC;
out vec4 o;
void main() {
  float r2 = dot(vQ, vQ);
  if (r2 > 1.0) discard;
  o = vec4(vC * (1.0 - r2) * (1.0 - r2) * 2.2, 0.0);
}
`;

// ---------------------------------------------------------------- deferred pipeline shaders
const GLSL_SHADOW = /* glsl */`
uniform sampler2DShadow uShadow;
uniform mat4 uCascadeMat[4];
uniform vec4 uCascadeEnd;    // view depth where each cascade stops
uniform vec4 uCascadeTexel;  // world size of one texel
uniform vec2 uShadowTexel;   // atlas texel in uv
uniform int uCascadeCount;
uniform vec3 uCamFwd;
float cascadeTap(int i, vec3 p, vec2 off) {
  vec4 c = uCascadeMat[i] * vec4(p, 1.0);
  if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  vec2 tile = vec2(float(i & 1), float(i >> 1)) * 0.5;
  vec2 uv = tile + clamp(c.xy * 0.5 + off, vec2(0.0015), vec2(0.4985));
  return texture(uShadow, vec3(uv, c.z - 0.00006));
}
`;

const GLSL_CLOUDSHADOW = /* glsl */`
uniform sampler3D uNoise3;
uniform float uCover, uCloudTime, uSunBreak;
uniform vec2 uCloudDrift;
// the same large-scale cloud pattern the sky uses, projected down the light direction
float cloudShadow(vec3 p, vec3 L) {
  float t = (1050.0 - p.y) / max(L.y, 0.09);
  vec3 q = p + L * t;
  vec3 s = vec3(q.x * 0.00019 + uCloudDrift.x, 0.37, q.z * 0.00019 + uCloudDrift.y);
  float b = texture(uNoise3, s).r * 0.72 + texture(uNoise3, s * 2.9 + 0.2).r * 0.28;
  float cov = smoothstep(1.02 - uCover * 0.92, 1.20 - uCover * 0.92, b);
  return 1.0 - cov * 0.82 * (1.0 - uSunBreak * 0.8);
}
`;

// coloured light thrown by the cathedral's windows, evaluated analytically
const GLSL_WINDOW = /* glsl */`
uniform mat4 uWinWorldToLocal;
uniform vec3 uWinL;          // direction toward the light, cathedral-local
uniform vec3 uWinDirW;       // same, world
uniform vec3 uWinCol;
uniform sampler2D uGoboRose, uGoboLancet;
uniform sampler2DShadow uWinShadow;
uniform mat4 uWinShadowMat;
uniform vec4 uWinBox;        // half width, height, zEnd, length
vec3 windowGobo(vec3 q, float lod) {
  vec3 acc = vec3(0.0);
  if (uWinL.z < -0.01) {            // great rose and the five lancets under it (altar wall)
    float s = (uWinBox.z - q.z) / uWinL.z;
    if (s > 0.0) {
      vec2 h = q.xy + uWinL.xy * s;
      vec2 r = (h - vec2(0.0, 20.6)) / 6.3;
      if (dot(r, r) < 1.0) acc += textureLod(uGoboRose, r * 0.5 + 0.5, lod).rgb;
      if (h.y > 4.6 && h.y < 12.4 && abs(h.x) < 7.2) {
        float k = floor((h.x + 7.2) / 2.88);
        float lx = (h.x + 7.2 - k * 2.88 - 0.54) / 1.8;
        float v = (h.y - 4.6) / 7.8;
        float arch = v > 0.78 ? 1.0 - (v - 0.78) / 0.22 : 1.0;
        if (lx > 0.0 && lx < 1.0 && abs(lx - 0.5) < 0.5 * pow(saturate(arch), 0.6)) acc += textureLod(uGoboLancet, vec2((lx + k) * 0.2, v), lod).rgb;
      }
    }
  }
  if (uWinL.x < -0.01) {            // clerestory on the sunward side
    float s = (-8.9 - q.x) / uWinL.x;
    if (s > 0.0) {
      vec3 h = q + uWinL * s;
      if (h.y > 19.0 && h.y < 27.2 && h.z < -1.0 && h.z > uWinBox.z + 2.0) {
        float k = floor(-h.z / 7.0);
        float lx = (-h.z - k * 7.0 - 2.0) / 3.0;
        float v = (h.y - 19.0) / 8.2;
        float arch = v > 0.72 ? 1.0 - (v - 0.72) / 0.28 : 1.0;
        if (lx > 0.0 && lx < 1.0 && abs(lx - 0.5) < 0.5 * pow(saturate(arch), 0.6)) acc += textureLod(uGoboLancet, vec2((lx + mod(k, 4.0)) * 0.2, v), lod).rgb * 0.75;
      }
    }
  }
  return acc;
}
float windowShadow(vec3 p) {
  vec4 c = uWinShadowMat * vec4(p, 1.0);
  if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  return texture(uWinShadow, vec3(c.xy, c.z - 0.0006));
}
// returns local-space position test + gobo colour; zero outside the building
vec3 windowLight(vec3 p, float lod) {
  vec3 q = (uWinWorldToLocal * vec4(p, 1.0)).xyz;
  if (abs(q.x) > uWinBox.x || q.y < -0.5 || q.y > uWinBox.y || q.z < uWinBox.z - 0.5 || q.z > uWinBox.w) return vec3(0.0);
  return windowGobo(q, lod);
}
`;

const GLSL_ENVBRDF = /* glsl */`
vec3 envBRDF(vec3 f0, float rough, float NoV) {
  vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022), c1 = vec4(1.0, 0.0425, 1.04, -0.04);
  vec4 r = rough * c0 + c1;
  float a004 = min(r.x * r.x, exp2(-9.28 * NoV)) * r.x + r.y;
  vec2 ab = vec2(-1.04, 1.04) * a004 + r.zw;
  return f0 * ab.x + ab.y;
}
float specOcclusion(float NoV, float ao, float rough) { return saturate(pow(NoV + ao, exp2(-16.0 * rough - 1.0)) - 1.0 + ao); }
`;

const FS_LINDEPTH = GLSL_DEPTH + /* glsl */`
in vec2 vUv; uniform sampler2D uDepth; layout(location = 0) out vec4 o;
void main() { float d = texelFetch(uDepth, ivec2(gl_FragCoord.xy), 0).r; o = vec4(d >= 1.0 ? 100000.0 : linearDepth(d)); }`;

const FS_HALFDEPTH = /* glsl */`
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uSrcSize; layout(location = 0) out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) * 2;
  ivec2 mx = ivec2(uSrcSize) - 1;
  float a = texelFetch(uSrc, min(p, mx), 0).r, b = texelFetch(uSrc, min(p + ivec2(1, 1), mx), 0).r;
  o = vec4(((int(gl_FragCoord.x) + int(gl_FragCoord.y)) & 1) == 0 ? min(a, b) : max(a, b));
}`;

// ground-truth style horizon ambient occlusion
const FS_AO = GLSL_DEPTH + /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o;
uniform sampler2D uHalfZ, uGNormal;
uniform mat4 uView, uInvProj; uniform vec2 uProjScale; uniform vec2 uHalfRes; uniform float uNoiseRot;
vec3 viewPos(vec2 uv, float z) {
  vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 r = p.xyz / p.w;
  return r * (z / -r.z);
}
void main() {
  float z = texture(uHalfZ, vUv).r;
  if (z > 900.0) { o = vec4(1.0, z, 0.0, 1.0); return; }
  vec3 P = viewPos(vUv, z);
  vec3 Nw = texture(uGNormal, vUv).xyz;
  vec3 N = normalize(mat3(uView) * Nw);
  vec3 V = normalize(-P);
  float radius = 1.25 + smoothstep(20.0, 200.0, z) * 3.0;
  float rpx = clamp(radius * uProjScale.y / z, 3.0, uHalfRes.y * 0.16);
  float n0 = fract(ign(gl_FragCoord.xy) + uNoiseRot), n1 = fract(ign(gl_FragCoord.yx + 17.0) + uNoiseRot * 1.7);
  float acc = 0.0;
  const int SL = 3, ST = 5;
  for (int s = 0; s < SL; s++) {
    float phi = (float(s) + n0) / float(SL) * PI;
    vec2 dir = vec2(cos(phi), sin(phi));
    vec3 dv = vec3(dir, 0.0);
    vec3 ortho = dv - V * dot(dv, V);
    vec3 axis = normalize(cross(ortho, V));
    vec3 pn = N - axis * dot(N, axis);
    float pnl = length(pn);
    float sgn = sign(dot(ortho, pn));
    float cn = saturate(dot(pn, V) / max(pnl, 1e-4));
    float gamma = sgn * acos(cn);
    vec2 hz = vec2(-1.0, -1.0);
    for (int side = 0; side < 2; side++) {
      float sg = side == 0 ? 1.0 : -1.0;
      for (int i = 0; i < ST; i++) {
        float t = (float(i) + n1) / float(ST); t = t * t;
        vec2 uv = vUv + dir * sg * (t * rpx + 1.2) / uHalfRes;
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
        float sz = texture(uHalfZ, uv).r;
        vec3 D = viewPos(uv, sz) - P;
        float l = length(D);
        float c = dot(D / max(l, 1e-4), V);
        float fall = saturate(1.0 - l * l / (radius * radius * 2.2));
        float cc = mix(-1.0, c, fall);
        if (side == 0) hz.x = max(hz.x, cc); else hz.y = max(hz.y, cc);
      }
    }
    float h1 = gamma + min(acos(clamp(hz.x, -1.0, 1.0)) - gamma, PI * 0.5);
    float h0 = gamma + max(-acos(clamp(hz.y, -1.0, 1.0)) - gamma, -PI * 0.5);
    float a = 0.25 * (-cos(2.0 * h1 - gamma) + cos(gamma) + 2.0 * h1 * sin(gamma))
            + 0.25 * (-cos(2.0 * h0 - gamma) + cos(gamma) + 2.0 * h0 * sin(gamma));
    acc += pnl * a;
  }
  float ao = saturate(acc / float(SL));
  o = vec4(pow(ao, 1.35), z, 0.0, 1.0);
}`;

const FS_AOBLUR = /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o; uniform sampler2D uSrc; uniform vec2 uDir;
void main() {
  vec2 c = texture(uSrc, vUv).rg; float sum = c.r, ws = 1.0;
  for (int i = -4; i <= 4; i++) {
    if (i == 0) continue;
    vec2 s = texture(uSrc, vUv + uDir * float(i)).rg;
    float w = exp(-float(i * i) / 12.0) * exp(-abs(s.g - c.g) * 18.0 / max(c.g, 1.0));
    sum += s.r * w; ws += w;
  }
  o = vec4(sum / ws, c.g, 0.0, 1.0);
}`;

const FS_LIGHT = GLSL_DEPTH + GLSL_BRDF + GLSL_INTERIOR + GLSL_SHADOW + GLSL_CLOUDSHADOW + GLSL_WINDOW + GLSL_ENVBRDF + /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o;
uniform sampler2D gAlb, gNrm, gEm, uDepth, uAO;
uniform samplerCube uEnv;
uniform vec3 uCamPos;
uniform vec3 uLightDir, uLightCol, uAmbUp, uAmbSide, uAmbDown, uAmbSun, uSunDirH;
uniform vec3 uFlashCol; uniform vec4 uFlashDir;
uniform sampler2DShadow uFlashShadow; uniform mat4 uFlashMat;
uniform vec3 uInteriorFill;
uniform vec3 uFillCol, uFillDir;
uniform float uAOOn;

float sunShadow(vec3 P, vec3 Ng, float vz) {
  int i = 0;
  if (vz > uCascadeEnd.x) i = 1;
  if (vz > uCascadeEnd.y) i = 2;
  if (vz > uCascadeEnd.z) i = 3;
  if (i >= uCascadeCount || vz > uCascadeEnd.w) return 1.0;
  float tx = uCascadeTexel[i];
  vec3 p = P + Ng * tx * 1.7 + uLightDir * tx * 0.8;
  float ang = ign(gl_FragCoord.xy) * TAU;
  mat2 R = mat2(cos(ang), sin(ang), -sin(ang), cos(ang));
  float radius = i == 0 ? 3.2 : (i == 1 ? 2.2 : 1.5);
  float s = 0.0;
  for (int k = 0; k < 12; k++) {
    float r = sqrt((float(k) + 0.5) / 12.0);
    float th = float(k) * 2.39996323;
    s += cascadeTap(i, p, R * vec2(cos(th), sin(th)) * r * radius * uShadowTexel);
  }
  s /= 12.0;
  float fadeStart = uCascadeEnd.w * 0.86;
  if (vz > fadeStart) s = mix(s, 1.0, saturate((vz - fadeStart) / (uCascadeEnd.w - fadeStart)));
  return s;
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  float d = texelFetch(uDepth, px, 0).r;
  if (d >= 1.0) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec3 P = worldFromDepth(vUv, d);
  vec4 ga = texelFetch(gAlb, px, 0), gn = texelFetch(gNrm, px, 0), ge = texelFetch(gEm, px, 0);
  vec3 albedo = ga.rgb * ga.rgb; float metal = ga.a;
  vec3 N = normalize(gn.xyz); float rough = gn.a;
  float flag = floor(ge.a * 0.5 + 0.001); float ao = ge.a - flag * 2.0;
  vec3 V = normalize(uCamPos - P);
  float NoV = saturate(dot(N, V)) + 1e-4;
  float ssao = uAOOn > 0.5 ? texture(uAO, vUv).r : 1.0;
  float vz = dot(P - uCamPos, uCamFwd);
  // geometric normal estimate for shadow offsets
  vec3 Ng = normalize(cross(dFdx(P), dFdy(P)));
  if (dot(Ng, V) < 0.0) Ng = -Ng;
  if (dot(Ng, N) < 0.2) Ng = N;
  vec4 inr = interiorAt(P + Ng * 0.25);

  vec3 col = vec3(0.0);
  float NoL = dot(N, uLightDir);
  if ((NoL > 0.0 || flag > 1.5) && dot(uLightCol, vec3(1.0)) > 0.0005) {
    float sh = sunShadow(P, Ng, vz);
    if (inr.x < 0.5 && vz > uCascadeEnd.w * 0.9) sh *= inr.x * 2.0;
    if (sh > 0.001) {
      sh *= cloudShadow(P, uLightDir);
      col += shadeBRDF(N, V, uLightDir, albedo, rough, metal) * uLightCol * sh;
      if (flag > 1.5) col += albedo * uLightCol * sh * (saturate(-NoL) * 0.55 + 0.05);
    }
  }
  col *= mix(1.0, ssao, 0.28);

  // ---- ambient: sky irradiance outdoors, a dim fill indoors
  vec3 sky = mix(uAmbSide, N.y > 0.0 ? uAmbUp : uAmbDown, abs(N.y));
  float toSun = saturate(dot(vec2(N.x, N.z), uSunDirH.xz) * 0.62 + 0.38);
  sky += uAmbSun * toSun * toSun * (1.0 - 0.5 * abs(N.y));
  float vis = inr.x;
  // open ground far below the parapets receives less sky
  float deep = mix(1.0, 0.45, saturate((-P.y - 6.0) / 70.0));
  vec3 fill = uInteriorFill * mix(vec3(1.0), vec3(1.18, 0.98, 0.78), inr.z) * (0.72 + 0.28 * saturate(N.y * 0.5 + 0.5));
  vec3 irr = sky * vis * deep + fill * (1.0 - vis);
  float occ = ao * ssao;
  // a soft second bounce from the far side of the sky gives shadowed walls their shape
  float fd = saturate(dot(N, uFillDir) * 0.58 + 0.42);
  irr += uFillCol * fd * fd * vis * deep;
  vec3 diffAmb = albedo * (1.0 - metal) * irr * occ;
  vec3 R = reflect(-V, N);
  vec3 env = textureLod(uEnv, R, rough * 6.0).rgb;
  vec3 f0 = mix(vec3(0.04), albedo, metal);
  vec3 spec = env * envBRDF(f0, rough, NoV) * specOcclusion(NoV, occ, rough) * mix(0.05, 1.0, vis);
  if (metal > 0.3) spec += f0 * fill * (1.0 - vis) * occ * 1.6 * metal;
  col += diffAmb + spec;

  // ---- coloured window light inside the cathedral
  if (dot(uWinCol, vec3(1.0)) > 0.001 && inr.w > 0.0) {
    vec3 gc = windowLight(P + Ng * 0.05, 3.15 + rough * 1.8);
    if (dot(gc, gc) > 0.0) {
      float ws = 0.0;
      vec3 wp = P + Ng * 0.12;
      float ang = ign(gl_FragCoord.xy + 31.0) * TAU;
      for (int k = 0; k < 4; k++) {
        float th = ang + float(k) * 1.5708;
        ws += windowShadow(wp + vec3(cos(th), sin(th * 1.3), sin(th)) * 0.09);
      }
      col += shadeBRDF(N, V, uWinDirW, albedo, max(rough, 0.32), metal) * gc * uWinCol * ws * 0.155;
    }
  }

  // ---- lightning
  if (uFlashDir.w > 0.001) {
    vec4 c = uFlashMat * vec4(P + Ng * 0.35, 1.0);
    float fs = 1.0;
    if (c.x > 0.0 && c.y > 0.0 && c.x < 1.0 && c.y < 1.0 && c.z < 1.0) {
      fs = 0.0;
      for (int k = 0; k < 4; k++) fs += texture(uFlashShadow, vec3(c.xy + (vec2(float(k & 1), float(k >> 1)) - 0.5) * 0.0012, c.z - 0.0008));
      fs *= 0.25;
    }
    col += shadeBRDF(N, V, uFlashDir.xyz, albedo, rough, metal) * uFlashCol * uFlashDir.w * fs * mix(0.04, 1.0, vis);
    col += albedo * uFlashCol * uFlashDir.w * 0.045 * vis * occ * (0.6 + 0.4 * N.y);
  }

  col += ge.rgb;
  o = vec4(col, 1.0);
}`;

const VS_POINTLIGHT = /* glsl */`
in vec4 iPosR; in vec4 iColor; in float iClip;
flat out vec4 vPosR; flat out vec4 vColor; flat out int vClip;
void main() {
  vPosR = iPosR; vColor = iColor; vClip = int(floor(iClip + 0.5));
  gl_Position = projectionMatrix * viewMatrix * vec4(iPosR.xyz + position * iPosR.w * 1.09, 1.0);
}`;

const FS_POINTLIGHT = GLSL_DEPTH + GLSL_BRDF + GLSL_INTERIOR + /* glsl */`
layout(location = 0) out vec4 o;
flat in vec4 vPosR; flat in vec4 vColor; flat in int vClip;
uniform sampler2D gAlb, gNrm, gEm, uDepth, uAO;
uniform vec2 uInvRes; uniform vec3 uCamPos; uniform float uAOOn;
uniform sampler2D uPointAtlas; uniform mat4 uPointMat[24]; uniform vec2 uAtlasTexel;
float pointShadow(int slot, vec3 P, vec3 Lp, float radius) {
  vec3 v = P - Lp; vec3 a = abs(v);
  int face = a.x >= a.y && a.x >= a.z ? (v.x > 0.0 ? 0 : 1) : (a.y >= a.z ? (v.y > 0.0 ? 2 : 3) : (v.z > 0.0 ? 4 : 5));
  vec4 c = uPointMat[slot * 6 + face] * vec4(P, 1.0);
  vec2 uv = c.xy / c.w * 0.5 + 0.5;
  vec2 base = vec2(float(face), float(slot));
  float ref = length(v) / radius - 0.012;
  float ang = ign(gl_FragCoord.xy + 7.0) * TAU, s = 0.0;
  for (int k = 0; k < 6; k++) {
    float th = ang + float(k) * 2.39996, r = sqrt((float(k) + 0.5) / 6.0) * 2.1;
    vec2 q = clamp(uv + vec2(cos(th), sin(th)) * r * uAtlasTexel * vec2(6.0, 4.0), 0.004, 0.996);
    s += step(ref, texture(uPointAtlas, (base + q) / vec2(6.0, 4.0)).r);
  }
  return s / 6.0;
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  float d = texelFetch(uDepth, px, 0).r;
  if (d >= 1.0) discard;
  vec3 P = worldFromDepth(gl_FragCoord.xy * uInvRes, d);
  vec3 Lv = vPosR.xyz - P; float dist = length(Lv); float radius = vPosR.w;
  if (dist >= radius) discard;
  // keep indoor lights from bleeding through walls
  float clipW = 1.0;
  if (vClip >= 0) {
    vec3 dd = P - uIntA[vClip].xyz; float c = uIntA[vClip].w, s = uIntB[vClip].w;
    vec3 q = vec3(c * dd.x - s * dd.z, dd.y, s * dd.x + c * dd.z);
    vec3 e = abs(q) - uIntB[vClip].xyz - 0.35;
    clipW = 1.0 - smoothstep(0.0, 0.5, max(e.x, max(e.y, e.z)));
    if (clipW <= 0.0) discard;
  }
  vec4 gn = texelFetch(gNrm, px, 0); vec3 N = normalize(gn.xyz);
  vec3 L = Lv / dist;
  vec4 ga = texelFetch(gAlb, px, 0), ge = texelFetch(gEm, px, 0);
  vec3 albedo = ga.rgb * ga.rgb;
  float flag = floor(ge.a * 0.5 + 0.001), ao = ge.a - flag * 2.0;
  float x = dist / radius; float win = saturate(1.0 - x * x * x * x);
  float att = win * win / (dist * dist + 0.55);
  float sh = 1.0;
  if (vColor.a > -0.5 && dot(N, L) > -0.1) sh = pointShadow(int(vColor.a + 0.5), P + N * (0.03 + dist * 0.006), vPosR.xyz, radius);
  vec3 V = normalize(uCamPos - P);
  vec3 brdf = shadeBRDF(N, V, L, albedo, max(gn.a, 0.06), ga.a);
  if (flag > 1.5) brdf += albedo * saturate(-dot(N, L)) * 0.5;
  float occ = uAOOn > 0.5 ? mix(1.0, texture(uAO, gl_FragCoord.xy * uInvRes).r, 0.55) : 1.0;
  o = vec4(brdf * vColor.rgb * att * sh * clipW * occ * mix(1.0, ao, 0.5), 0.0);
}`;

const FS_SSR = GLSL_DEPTH + /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o;
uniform sampler2D gNrm, gEm, uDepth, uLinZ, uHdr;
uniform mat4 uViewProj; uniform vec3 uCamPos; uniform float uNoiseRot; uniform float uFarDist;
void main() {
  float d = texture(uDepth, vUv).r;
  o = vec4(0.0);
  if (d >= 1.0) return;
  vec4 gn = texture(gNrm, vUv); float rough = gn.a;
  float flag = floor(texture(gEm, vUv).a * 0.5 + 0.001);
  if (rough > 0.34 && flag != 1.0) return;
  vec3 N = normalize(gn.xyz);
  vec3 P = worldFromDepth(vUv, d);
  vec3 V = normalize(uCamPos - P);
  vec3 R = reflect(-V, N);
  if (flag == 1.0 || N.y > 0.9) R.y = abs(R.y);
  float jit = fract(ign(gl_FragCoord.xy) + uNoiseRot);
  float distCam = length(P - uCamPos);
  float t = 0.05 + distCam * 0.004, stepLen = 0.14 + distCam * 0.012, prevT = 0.0;
  vec3 origin = P + N * (0.025 + distCam * 0.0016);
  for (int i = 0; i < 40; i++) {
    float tt = t + stepLen * jit;
    vec4 c = uViewProj * vec4(origin + R * tt, 1.0);
    if (c.w <= 0.05) break;
    vec2 uv = c.xy / c.w * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float sz = texture(uLinZ, uv).r;
    float diff = c.w - sz;
    if (diff > 0.0 && diff < max(stepLen * 1.7, 0.5)) {
      float lo = prevT, hi = tt;
      for (int k = 0; k < 5; k++) {
        float m = 0.5 * (lo + hi);
        vec4 cm = uViewProj * vec4(origin + R * m, 1.0);
        vec2 um = cm.xy / cm.w * 0.5 + 0.5;
        if (cm.w > texture(uLinZ, um).r) hi = m; else lo = m;
      }
      vec4 ch = uViewProj * vec4(origin + R * hi, 1.0);
      vec2 uh = ch.xy / ch.w * 0.5 + 0.5;
      vec2 e = smoothstep(vec2(0.0), vec2(0.09, 0.12), uh) * (1.0 - smoothstep(vec2(0.91, 0.9), vec2(1.0), uh));
      float conf = e.x * e.y * saturate(1.0 - float(i) / 44.0 * 0.5);
      o = vec4(min(texture(uHdr, uh).rgb, vec3(30.0)), conf);
      return;
    }
    prevT = tt; t += stepLen; stepLen *= 1.11;
    if (t > uFarDist) break;
  }
}`;

// half-resolution clouds, cloud sea and volumetric fog
const FS_ATMO = GLSL_SKY + GLSL_INTERIOR + GLSL_SHADOW + GLSL_CLOUDSHADOW + GLSL_WINDOW + /* glsl */`
in vec2 vUv;
layout(location = 0) out vec4 oCloud;
layout(location = 1) out vec4 oFog;
uniform sampler2D uHalfZ;
uniform mat4 uInvViewProj; uniform vec3 uCamPos;
uniform vec3 uLightDir, uLightCol, uAmbUp;
uniform vec3 uCLit, uCShade;
uniform float uCDens, uDark, uFogDensity, uFogFalloff, uMist, uNoiseRot, uVolFar, uTime, uAshAmt, uRainAmt;
uniform vec3 uWindVec;
uniform int uCloudSteps, uVolSteps;
#define GLOW_MAX 28
uniform vec4 uGlowPos[GLOW_MAX]; uniform vec3 uGlowCol[GLOW_MAX]; uniform int uGlowCount;
uniform vec4 uClear; // local clearing in the cloud sea around the fortress is unused (xyz), w radius

float remap01(float v, float a, float b) { return saturate((v - a) / (b - a)); }
float hg(float mu, float g) { float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * mu, 1.5)); }

// ---------- high clouds ----------
const float C_LO = 820.0, C_HI = 1420.0;
float cloudDensity(vec3 p, bool detail) {
  float h = (p.y - C_LO) / (C_HI - C_LO);
  if (h <= 0.0 || h >= 1.0) return 0.0;
  vec3 s = vec3(p.x * 0.00019 + uCloudDrift.x, p.y * 0.00038 + uCloudTime * 0.0011, p.z * 0.00019 + uCloudDrift.y);
  float base = texture(uNoise3, s).r * 0.72 + texture(uNoise3, s * 2.9 + 0.2).r * 0.28;
  float cover = uCover;
  if (uSunBreak > 0.0) {
    float toward = dot(normalize(p - uCamPos), uSunDir);
    cover -= uSunBreak * 0.62 * smoothstep(0.62, 0.985, toward);
  }
  float prof = smoothstep(0.0, 0.14, h) * smoothstep(1.0, 0.38, h);
  float d = remap01(base * (0.78 + 0.22 * prof), 1.02 - cover * 0.92, 1.30 - cover * 0.62) * prof;
  if (detail && d > 0.0) {
    vec4 n = texture(uNoise3, s * 8.3 + vec3(0.0, uCloudTime * 0.004, 0.0));
    d = remap01(d, (n.g * 0.65 + n.b * 0.35) * 0.42 * (1.0 - d * 0.6), 1.0);
  }
  return d * uCDens;
}
vec4 highClouds(vec3 ro, vec3 rd, float jit) {
  if (rd.y < 0.004) return vec4(0.0, 0.0, 0.0, 1.0);
  // curve the layer so it closes in at the horizon
  float Rc = 52000.0;
  float h0 = C_LO - ro.y, h1 = C_HI - ro.y;
  float t0 = sqrt(Rc * Rc * rd.y * rd.y + 2.0 * Rc * h0 + h0 * h0) - Rc * rd.y;
  float t1 = sqrt(Rc * Rc * rd.y * rd.y + 2.0 * Rc * h1 + h1 * h1) - Rc * rd.y;
  int N = uCloudSteps;
  float span = min(t1 - t0, 4200.0);
  float dt = span / float(N);
  float mu = dot(rd, uSunDir);
  float phase = mix(hg(mu, 0.62), hg(mu, -0.18), 0.28) * 4.0 * PI;
  float T = 1.0; vec3 C = vec3(0.0);
  for (int i = 0; i < 64; i++) {
    if (i >= N || T < 0.015) break;
    float t = t0 + (float(i) + jit) * dt;
    vec3 p = ro + rd * t;
    float py = ro.y + sqrt(Rc * Rc + t * t + 2.0 * Rc * t * rd.y) - Rc;
    p.y = py;
    float d = cloudDensity(p, true);
    if (d < 0.004) continue;
    float od = 0.0, ls = 55.0; vec3 lp = p;
    for (int k = 0; k < 4; k++) { lp += uSunDir * ls; od += cloudDensity(lp, false) * ls; ls *= 1.75; }
    float h = saturate((p.y - C_LO) / (C_HI - C_LO));
    float sunT = exp(-od * 0.0125) + 0.22 * exp(-od * 0.0028);
    float powder = 1.0 - exp(-d * 5.0) * 0.55;
    vec3 lit = uCLit * sunT * powder * (0.30 + 0.34 * phase) * (1.0 - uDark * 0.35 * (1.0 - uSunBreak));
    vec3 amb = uCShade * (0.55 + 0.95 * h) + mix(uSkyZen, uSkyHor, 0.5) * 0.16 * h;
    vec3 sc = lit + amb;
    sc += uFlashCol * uFlashDir.w * 0.7 * pow(saturate(dot(normalize(p - uCamPos), uFlashDir.xyz) * 0.5 + 0.5), 9.0) * (0.3 + d);
    float a = 1.0 - exp(-d * dt * 0.0145);
    float haze = exp(-max(t - 2500.0, 0.0) * 0.000105);
    sc = mix(skyGradient(rd), sc, haze);
    C += T * a * sc;
    T *= 1.0 - a;
  }
  float horizonFade = smoothstep(0.004, 0.075, rd.y);
  return vec4(C * horizonFade, mix(1.0, T, horizonFade));
}

// ---------- the sea of clouds below the fortress ----------
const float SEA_TOP = -78.0, SEA_BOT = -205.0;
float seaHeight(vec2 xz) {
  vec3 s = vec3(xz.x * 0.00142 + uCloudTime * 0.0023, 0.21, xz.y * 0.00142 + uCloudTime * 0.0009);
  vec4 a = texture(uNoise3, s);
  vec4 b = texture(uNoise3, s * 3.7 + vec3(0.0, uCloudTime * 0.002, 0.3));
  return -140.0 + a.r * 56.0 + b.g * 20.0 - 9.0;
}
float seaDensity(vec3 p, float top) {
  if (p.y > top + 9.0) return 0.0;
  float d = saturate((top - p.y) / 17.0 + 0.12);
  vec4 n = texture(uNoise3, p * 0.0118 + vec3(uCloudTime * 0.012, -uCloudTime * 0.004, uCloudTime * 0.005));
  d = remap01(d, (1.0 - n.r) * 0.62 + n.g * 0.2 - 0.18, 1.0);
  return d;
}
vec4 cloudSea(vec3 ro, vec3 rd, float maxT, float jit, out float hitT) {
  hitT = -1.0;
  float tIn = 0.0, tOut = 14000.0;
  if (abs(rd.y) < 1e-4) { if (ro.y > SEA_TOP) return vec4(0.0, 0.0, 0.0, 1.0); }
  else {
    float a = (SEA_TOP - ro.y) / rd.y, b = (SEA_BOT - ro.y) / rd.y;
    tIn = max(min(a, b), 0.0); tOut = max(a, b);
  }
  tOut = min(tOut, maxT);
  if (tOut <= tIn) return vec4(0.0, 0.0, 0.0, 1.0);
  float T = 1.0; vec3 C = vec3(0.0);
  float mu = dot(rd, uSunDir);
  float phase = mix(hg(mu, 0.55), hg(mu, -0.2), 0.3) * 4.0 * PI;
  float dt = max(5.0, tIn * 0.018);
  float t = tIn + dt * jit;
  vec2 sh = normalize(uSunDir.xz + 1e-5);
  for (int i = 0; i < 44; i++) {
    if (t >= tOut || T < 0.02) break;
    vec3 p = ro + rd * t;
    float top = seaHeight(p.xz);
    float d = seaDensity(p, top);
    if (d > 0.003) {
      if (hitT < 0.0) hitT = t;
      // self shadowing from the neighbouring billow toward the sun
      float topS = seaHeight(p.xz + sh * 26.0);
      float shade = saturate((topS - (p.y + 26.0 * max(uSunDir.y, 0.10))) / 20.0);
      float depthBelow = saturate((top - p.y) / 34.0);
      float sunT = (1.0 - shade * 0.86) * exp(-depthBelow * 2.1);
      vec3 sc = uCShade * 0.78 + uAmbUp * 0.62 * (1.0 - depthBelow * 0.75);
      sc += uCLit * sunT * (0.17 + 0.23 * phase);
      sc += uFlashCol * uFlashDir.w * 0.10 * (1.0 - depthBelow);
      float haze = exp(-max(t - 350.0, 0.0) * 0.00036);
      sc = mix(skyGradient(normalize(vec3(rd.x, 0.012, rd.z))), sc, haze);
      float a = 1.0 - exp(-d * dt * 0.062);
      C += T * a * sc;
      T *= 1.0 - a;
    }
    t += dt;
    dt *= 1.062;
  }
  // whatever is still transparent far out fades into the horizon colour
  float far = smoothstep(1800.0, 5200.0, tIn) * step(rd.y, 0.0);
  if (far > 0.0) { C = mix(C, skyGradient(normalize(vec3(rd.x, 0.012, rd.z))) * (1.0 - T) + C * 0.0, far * 0.7); }
  return vec4(C, T);
}

// ---------- local fog ----------
float fogDensityAt(vec3 p) {
  float base = uFogDensity * exp(-clamp(p.y, -35.0, 500.0) * uFogFalloff);
  float mist = uMist * smoothstep(-6.0, -58.0, p.y);
  return base + mist;
}

void main() {
  float z = texture(uHalfZ, vUv).r;
  vec4 far = uInvViewProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rd = normalize(far.xyz / far.w - uCamPos);
  float cosF = max(dot(rd, uCamFwd), 0.05);
  bool isSky = z > 9000.0;
  float dist = isSky ? 1e6 : z / cosF;
  float jit = fract(ign(gl_FragCoord.xy) + uNoiseRot);
  float jit2 = fract(ign(gl_FragCoord.yx * 1.37 + 11.0) + uNoiseRot * 0.61803);

  vec4 cl = vec4(0.0, 0.0, 0.0, 1.0);
  if (isSky && rd.y > 0.0) cl = highClouds(uCamPos, rd, jit);
  if (rd.y < 0.06 || uCamPos.y < SEA_TOP) {
    float hitT;
    vec4 sea = cloudSea(uCamPos, rd, min(dist, 14000.0), jit2, hitT);
    cl = vec4(sea.rgb + sea.a * cl.rgb, sea.a * cl.a);
  }
  oCloud = cl;

  // ---- volumetric fog with shadowed in-scattering
  float tEnd = min(dist, uVolFar);
  float T = 1.0; vec3 S = vec3(0.0);
  float mu = dot(rd, uLightDir);
  float phase = (hg(mu, 0.68) * 0.78 + hg(mu, 0.15) * 0.22) * 4.0 * PI;
  float toward = pow(saturate(dot(normalize(rd.xz + 1e-5), normalize(uSunDir.xz + 1e-5)) * 0.5 + 0.5), 4.0);
  vec3 ambFog = mix(uFogCol, uFogSunCol * 0.62, toward * smoothstep(0.55, -0.1, abs(rd.y)));
  int N = uVolSteps;
  float prev = 0.0;
  for (int i = 0; i < 64; i++) {
    if (i >= N || T < 0.01) break;
    float f = (float(i) + 1.0) / float(N);
    float tn = tEnd * pow(f, 1.75);
    float seg = tn - prev;
    float t = prev + seg * jit;
    prev = tn;
    vec3 p = uCamPos + rd * t;
    float dens = fogDensityAt(p);
    if (dens > 0.0004) {
      vec3 q = p * 0.0165 + uWindVec * uTime * 0.021;
      float wisp = texture(uNoise3, q).a * 0.68 + texture(uNoise3, q * 3.1 + 0.4).g * 0.32;
      dens *= 0.25 + 1.55 * smoothstep(0.30, 0.78, wisp);
    }
    vec4 inr = interiorAt(p);
    float outdoor = 1.0 - inr.w;
    float haze = 0.0;
    if (inr.w > 0.0) {
      float sm = texture(uNoise3, p * 0.062 + vec3(uTime * 0.008, -uTime * 0.012, uTime * 0.005)).a;
      haze = inr.y * (0.35 + 1.35 * smoothstep(0.35, 0.75, sm));
    }
    float ext = dens * outdoor + haze;
    if (ext <= 1e-6) continue;
    // sun visibility from the cascades
    float vz = t * cosF;
    int ci = vz > uCascadeEnd.x ? (vz > uCascadeEnd.y ? (vz > uCascadeEnd.z ? 3 : 2) : 1) : 0;
    float vis = (ci >= uCascadeCount || vz > uCascadeEnd.w) ? 1.0 : cascadeTap(ci, p, vec2(0.0));
    float cs = outdoor > 0.0 ? cloudShadow(p, uLightDir) : 1.0;
    cs = cs * cs;
    vec3 lin = ambFog * outdoor + uFogCol * 0.07 * inr.w * inr.x;
    lin += uLightCol * vis * cs * phase * 0.052 * (outdoor + inr.w * 0.55);
    if (inr.w > 0.0) {
      vec3 hazeAmb = mix(vec3(0.007, 0.010, 0.018), vec3(0.022, 0.014, 0.0085), inr.z);
      lin += hazeAmb * inr.w;
      if (dot(uWinCol, vec3(1.0)) > 0.001) {
        vec3 gc = windowLight(p, 4.4);
        if (dot(gc, gc) > 0.0) lin += gc * uWinCol * windowShadow(p) * (0.50 + phase * 0.10) * inr.w;
      }
    }
    lin += uFlashCol * uFlashDir.w * 0.055 * outdoor;
    float a = 1.0 - exp(-ext * seg);
    S += T * a * lin;
    T *= 1.0 - a;
  }
  // analytic glow around torches, candles and braziers
  for (int k = 0; k < GLOW_MAX; k++) {
    if (k >= uGlowCount) break;
    vec3 lp = uGlowPos[k].xyz; float r = uGlowPos[k].w;
    vec3 oc = lp - uCamPos;
    float b = dot(oc, rd);
    float h2 = max(dot(oc, oc) - b * b, 0.05);
    if (h2 > r * r) continue;
    float h = sqrt(h2), reach = sqrt(r * r - h2);
    float ta = max(b - reach, 0.0), tb = min(b + reach, dist);
    if (tb <= ta) continue;
    float integ = (atan((tb - b) / h) - atan((ta - b) / h)) / h;
    float fall = 1.0 - h / r;
    S += uGlowCol[k] * integ * fall * fall;
  }
  oFog = vec4(S, T);
}`;

const FS_COMPOSITE = GLSL_DEPTH + GLSL_SKY + GLSL_INTERIOR + GLSL_ENVBRDF + /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o;
uniform sampler2D uHdr, uDepth, uCloud, uFog, uHalfZ, uSSR, gAlb, gNrm, gEm, uAO;
uniform samplerCube uEnv;
uniform sampler3D uNoise3;
uniform vec3 uCamPos, uCamFwd; uniform vec2 uHalfRes;
uniform float uSSROn, uVolFar, uFogDensity, uFogFalloff, uAerial, uAOOn;
void upsample(float z, out vec4 cloud, out vec4 fog) {
  vec2 hp = vUv * uHalfRes - 0.5; vec2 base = floor(hp); vec2 f = hp - base;
  vec4 cs = vec4(0.0), fs = vec4(0.0); float ws = 0.0;
  float best = 1e9; ivec2 bestP = ivec2(base);
  ivec2 mx = ivec2(uHalfRes) - 1;
  for (int i = 0; i < 4; i++) {
    ivec2 off = ivec2(i & 1, i >> 1);
    ivec2 p = clamp(ivec2(base) + off, ivec2(0), mx);
    float hz = texelFetch(uHalfZ, p, 0).r;
    float dz = abs(min(hz, 12000.0) - min(z, 12000.0)) / max(min(z, 12000.0), 1.0);
    float w = (off.x == 0 ? 1.0 - f.x : f.x) * (off.y == 0 ? 1.0 - f.y : f.y) / (0.02 + dz * dz * 60.0);
    cs += texelFetch(uCloud, p, 0) * w; fs += texelFetch(uFog, p, 0) * w; ws += w;
    if (dz < best) { best = dz; bestP = p; }
  }
  if (ws < 1e-4) { cloud = texelFetch(uCloud, bestP, 0); fog = texelFetch(uFog, bestP, 0); }
  else { cloud = cs / ws; fog = fs / ws; }
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  float d = texelFetch(uDepth, px, 0).r;
  vec4 far = uInvViewProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rd = normalize(far.xyz / far.w - uCamPos);
  vec3 col; float z = 100000.0; float dist = 1e6;
  if (d >= 1.0) {
    col = skyGradient(rd) + sunAndMoon(rd, uNoise3);
  } else {
    col = texelFetch(uHdr, px, 0).rgb;
    z = linearDepth(d);
    dist = z / max(dot(rd, uCamFwd), 0.05);
    if (uSSROn > 0.5) {
      vec4 gn = texelFetch(gNrm, px, 0); float rough = gn.a;
      vec4 ge = texelFetch(gEm, px, 0);
      float flag = floor(ge.a * 0.5 + 0.001);
      if (rough < 0.34 || flag == 1.0) {
        vec4 r = texture(uSSR, vUv);
        // a small cross filter hides the half-resolution stipple
        vec2 e = 1.2 / uHalfRes * (0.4 + rough * 5.0);
        r = r * 0.4 + 0.15 * (texture(uSSR, vUv + vec2(e.x, 0.0)) + texture(uSSR, vUv - vec2(e.x, 0.0)) + texture(uSSR, vUv + vec2(0.0, e.y)) + texture(uSSR, vUv - vec2(0.0, e.y)));
        if (r.a > 0.001) {
          vec4 ga = texelFetch(gAlb, px, 0);
          vec3 P = worldFromDepth(vUv, d), N = normalize(gn.xyz), V = normalize(uCamPos - P);
          float NoV = saturate(dot(N, V)) + 1e-4;
          vec3 f0 = mix(vec3(0.04), ga.rgb * ga.rgb, ga.a);
          if (flag == 1.0) f0 = vec3(0.06);
          float occ = (ge.a - flag * 2.0) * (uAOOn > 0.5 ? texture(uAO, vUv).r : 1.0);
          float vis = interiorAt(P + N * 0.25).x;
          vec3 F = envBRDF(f0, rough, NoV);
          vec3 had = textureLod(uEnv, reflect(-V, N), rough * 6.0).rgb * specOcclusion(NoV, occ, rough) * mix(0.05, 1.0, vis);
          vec3 refl = r.rgb / max(r.a, 0.001);
          float w = r.a * (flag == 1.0 ? 1.0 : 1.0 - smoothstep(0.18, 0.34, rough));
          col = max(col + F * (refl - had) * w, 0.0);
        }
      }
    }
  }
  vec4 cloud, fog;
  upsample(z, cloud, fog);
  col = col * cloud.a + cloud.rgb;
  // beyond the ray-marched range: analytic height fog and aerial perspective
  if (d < 1.0 && dist > uVolFar) {
    vec3 hdir = normalize(vec3(rd.x, clamp(rd.y, 0.008, 1.0), rd.z));
    vec3 air = skyGradient(hdir);
    float t1 = min(dist, 7000.0);
    float b = uFogFalloff, y0 = clamp(uCamPos.y + rd.y * uVolFar, -35.0, 500.0), y1 = clamp(uCamPos.y + rd.y * t1, -35.0, 500.0);
    float avg = abs(y1 - y0) > 1.0 ? (exp(-b * y0) - exp(-b * y1)) / (b * (y1 - y0)) : exp(-b * y0);
    float od = uFogDensity * avg * (t1 - uVolFar) * 0.62 + (t1 - uVolFar) * uAerial;
    float k = 1.0 - exp(-od);
    vec3 toCol = mix(uFogCol, air, saturate((t1 - uVolFar) / 1500.0 + 0.25));
    k = max(k, smoothstep(1700.0, 3600.0, dist) * 0.80);
    col = mix(col, toCol, k * cloud.a);
  }
  col = col * fog.a + fog.rgb;
  o = vec4(col, 1.0);
  gl_FragDepth = d;
}`;

const FS_DOF = /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o;
uniform sampler2D uSrc, uLinZ; uniform vec2 uTexel; uniform float uFocus, uAperture, uMaxR, uRot;
float cocAt(float z) { return clamp(uAperture * (z - uFocus) / max(z, 0.1), -1.0, 1.0) * uMaxR; }
void main() {
  float z = texture(uLinZ, vUv).r; float c = cocAt(min(z, 20000.0));
  vec3 acc = texture(uSrc, vUv).rgb; float ws = 1.0;
  float search = max(abs(c), uMaxR * 0.55);
  float rot = ign(gl_FragCoord.xy) * TAU + uRot;
  for (int i = 1; i < 48; i++) {
    float r = sqrt(float(i) / 48.0) * search;
    float a = float(i) * 2.39996323 + rot;
    vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uTexel;
    float sz = texture(uLinZ, uv).r; float sc = abs(cocAt(min(sz, 20000.0)));
    if (sz > z) sc = min(sc, abs(c) * 1.6);
    float w = smoothstep(r - 1.4, r + 1.4, sc);
    vec3 s = texture(uSrc, uv).rgb;
    w *= 1.0 + lum(s) * 0.35;
    acc += s * w; ws += w;
  }
  o = vec4(acc / ws, abs(c));
}`;
const FS_DOFMIX = /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o;
uniform sampler2D uSharp, uBlur, uLinZ; uniform float uFocus, uAperture, uMaxR;
void main() {
  float z = min(texture(uLinZ, vUv).r, 20000.0);
  float c = abs(clamp(uAperture * (z - uFocus) / max(z, 0.1), -1.0, 1.0) * uMaxR);
  vec4 b = texture(uBlur, vUv);
  float k = smoothstep(0.35, 1.7, max(c, b.a * 0.75));
  o = vec4(mix(texture(uSharp, vUv).rgb, b.rgb, k), 1.0);
}`;

const FS_TAA = /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o;
uniform sampler2D uCur, uHist, uDepth; uniform mat4 uInvViewProj, uPrevViewProj; uniform vec2 uTexel; uniform float uBlend;
vec3 toY(vec3 c) { c = c / (1.0 + lum(c)); return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 fromY(vec3 y) { vec3 c = vec3(y.x + y.y - y.z, y.x + y.z, y.x - y.y - y.z); return c / max(1.0 - lum(c), 0.02); }
void main() {
  float d = texture(uDepth, vUv).r;
  vec4 wp = uInvViewProj * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); wp /= wp.w;
  vec4 pc = uPrevViewProj * wp;
  vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
  vec3 cur = toY(texture(uCur, vUv).rgb);
  vec3 m1 = cur, m2 = cur * cur;
  for (int i = 0; i < 8; i++) {
    vec2 off = i < 3 ? vec2(float(i - 1), -1.0) : (i < 5 ? vec2(i == 3 ? -1.0 : 1.0, 0.0) : vec2(float(i - 6), 1.0));
    vec3 s = toY(texture(uCur, vUv + off * uTexel).rgb); m1 += s; m2 += s * s;
  }
  m1 /= 9.0; m2 /= 9.0;
  vec3 sig = sqrt(max(m2 - m1 * m1, 0.0));
  float blend = uBlend;
  if (puv.x < 0.0 || puv.x > 1.0 || puv.y < 0.0 || puv.y > 1.0) blend = 1.0;
  vec3 hist = toY(max(texture(uHist, puv).rgb, 0.0));
  vec3 lo = m1 - sig * 1.15, hi = m1 + sig * 1.15;
  vec3 ctr = 0.5 * (lo + hi), ext = 0.5 * (hi - lo) + 1e-4;
  vec3 dh = hist - ctr; vec3 a = abs(dh / ext); float ma = max(a.x, max(a.y, a.z));
  if (ma > 1.0) hist = ctr + dh / ma;
  float motion = length((puv - vUv) / uTexel);
  blend = max(blend, saturate(motion * 0.006));
  o = vec4(fromY(mix(hist, cur, blend)), 1.0);
}`;

// weighted accumulation of jittered sub-frames (deterministic anti-aliasing for the film)
const FS_ACCUM = /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o; uniform sampler2D uSrc;
void main() { vec3 c = max(texelFetch(uSrc, ivec2(gl_FragCoord.xy), 0).rgb, 0.0); float w = 1.0 / (1.0 + lum(c) * 0.8); o = vec4(c * w, w); }`;
const FS_ACCUMRES = /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o; uniform sampler2D uSrc;
void main() { vec4 a = texelFetch(uSrc, ivec2(gl_FragCoord.xy), 0); o = vec4(a.rgb / max(a.w, 1e-5), 1.0); }`;

const FS_BLOOMDOWN = /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o; uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uFirst;
vec3 S(vec2 d) { vec3 c = texture(uSrc, vUv + d * uTexel).rgb; return min(max(c, 0.0), vec3(60.0)); }
float K(vec3 c) { return 1.0 / (1.0 + lum(c)); }
void main() {
  vec3 a = S(vec2(-2, 2)), b = S(vec2(0, 2)), c = S(vec2(2, 2)), d = S(vec2(-2, 0)), e = S(vec2(0, 0)), f = S(vec2(2, 0)),
       g = S(vec2(-2, -2)), h = S(vec2(0, -2)), i = S(vec2(2, -2)), j = S(vec2(-1, 1)), k = S(vec2(1, 1)), l = S(vec2(-1, -1)), m = S(vec2(1, -1));
  vec3 r;
  if (uFirst > 0.5) {
    vec3 g0 = (j + k + l + m) * 0.25, g1 = (a + b + d + e) * 0.25, g2 = (b + c + e + f) * 0.25, g3 = (d + e + g + h) * 0.25, g4 = (e + f + h + i) * 0.25;
    float w0 = K(g0) * 0.5, w1 = K(g1) * 0.125, w2 = K(g2) * 0.125, w3 = K(g3) * 0.125, w4 = K(g4) * 0.125;
    r = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  } else r = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  o = vec4(r, 1.0);
}`;
const FS_BLOOMUP = /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o; uniform sampler2D uSrc, uBase; uniform vec2 uTexel;
vec3 S(vec2 d) { return texture(uSrc, vUv + d * uTexel).rgb; }
void main() {
  vec3 u = S(vec2(0)) * 4.0 + (S(vec2(-1, 0)) + S(vec2(1, 0)) + S(vec2(0, -1)) + S(vec2(0, 1))) * 2.0 + S(vec2(-1, -1)) + S(vec2(1, -1)) + S(vec2(-1, 1)) + S(vec2(1, 1));
  o = vec4(texture(uBase, vUv).rgb + u / 16.0 * 0.82, 1.0);
}`;

const FS_FINAL = /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o;
uniform sampler2D uSrc, uBloom; uniform float uExposure, uBloomAmt, uSat, uContrast, uVignette, uGrain, uFrameSeed, uFade;
uniform vec3 uLift, uGamma, uGain, uShadowTint, uHighTint; uniform vec2 uRes;
vec3 aces(vec3 v) {
  mat3 inM = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  mat3 outM = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  v = inM * v;
  vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return saturate(outM * (a / b));
}
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() {
  vec2 cc = vUv - 0.5;
  vec3 hdr = max(texture(uSrc, vUv).rgb, 0.0);
  vec3 bloom = texture(uBloom, vUv).rgb / 4.2;
  hdr = mix(hdr, bloom, uBloomAmt) + max(bloom - 1.4, 0.0) * 0.045;
  vec3 c = aces(hdr * uExposure * 1.12);
  c = pow(max(c * uGain + uLift * (1.0 - c), 0.0), 1.0 / uGamma);
  float l = lum(c);
  c = mix(vec3(l), c, uSat);
  c *= mix(uShadowTint, uHighTint, smoothstep(0.0, 0.52, l));
  vec3 s = toSRGB(saturate(c));
  s = saturate((s - 0.42) * uContrast + 0.42);
  float r2 = dot(cc * vec2(1.0, uRes.y / uRes.x) , cc * vec2(1.0, uRes.y / uRes.x));
  s *= 1.0 - uVignette * smoothstep(0.08, 0.55, r2 * 1.55);
  float g = hash13(vec3(floor(gl_FragCoord.xy), uFrameSeed)) - 0.5;
  float g2 = hash13(vec3(floor(gl_FragCoord.xy * 0.5), uFrameSeed + 91.0)) - 0.5;
  s += (g * 0.75 + g2 * 0.5) * uGrain * (1.0 - 0.65 * lum(s));
  s += (hash13(vec3(gl_FragCoord.xy, 3.0)) - 0.5) / 255.0;
  o = vec4(saturate(s) * uFade, 1.0);
}`;

const FS_PRESENT = /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o; uniform sampler2D uSrc; uniform vec2 uSrcTexel; uniform float uRatio, uSharp;
void main() {
  vec3 c;
  if (uRatio > 1.05) {
    // area-style downsample from the supersampled image
    vec2 e = uSrcTexel * (uRatio * 0.25);
    c = (texture(uSrc, vUv + vec2(-e.x, -e.y)).rgb + texture(uSrc, vUv + vec2(e.x, -e.y)).rgb + texture(uSrc, vUv + vec2(-e.x, e.y)).rgb + texture(uSrc, vUv + vec2(e.x, e.y)).rgb) * 0.25;
    c = c * 0.78 + texture(uSrc, vUv).rgb * 0.22;
  } else c = texture(uSrc, vUv).rgb;
  vec2 t = uSrcTexel * max(uRatio, 1.0);
  vec3 n = texture(uSrc, vUv + vec2(0, t.y)).rgb, s = texture(uSrc, vUv - vec2(0, t.y)).rgb, w = texture(uSrc, vUv - vec2(t.x, 0)).rgb, ea = texture(uSrc, vUv + vec2(t.x, 0)).rgb;
  vec3 mn = min(c, min(min(n, s), min(w, ea))), mx = max(c, max(max(n, s), max(w, ea)));
  vec3 sh = c + (c * 4.0 - n - s - w - ea) * uSharp;
  o = vec4(clamp(sh, mn, mx), 1.0);
}`;

const FS_ENVFACE = GLSL_SKY + /* glsl */`
in vec2 vUv; layout(location = 0) out vec4 o;
uniform vec3 uFaceF, uFaceR, uFaceU; uniform sampler3D uNoise3; uniform float uCover; uniform vec3 uCLit, uCShade;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  vec3 d = normalize(uFaceF + uFaceR * p.x + uFaceU * p.y);
  vec3 c = skyGradient(d);
  if (d.y > 0.0) {
    vec2 q = d.xz / (d.y + 0.16);
    float n = texture(uNoise3, vec3(q * 0.17, 0.37)).r * 0.72 + texture(uNoise3, vec3(q * 0.49, 0.2)).r * 0.28;
    float cov = smoothstep(1.02 - uCover * 0.92, 1.24 - uCover * 0.82, n) * smoothstep(0.0, 0.16, d.y);
    float cs = pow(saturate(dot(d, uSunDir)), 4.0);
    c = mix(c, uCShade * 1.25 + uCLit * (0.10 + 0.55 * cs), cov);
  }
  float sa = saturate(dot(d, uSunDir));
  c += uDiskCol * pow(sa, 900.0) * 0.22 * uDiskVis;
  c += uMoonDisk * pow(saturate(dot(d, uMoonDir)), 700.0) * 0.18;
  if (d.y < 0.0) c = mix(c, uSkyGnd * 0.55, smoothstep(0.0, -0.35, d.y));
  o = vec4(c, 1.0);
}`;

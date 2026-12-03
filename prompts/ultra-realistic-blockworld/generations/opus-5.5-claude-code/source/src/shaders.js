// ===================== shaders: GLSL library for world surfaces =====================
const MAX_LIGHTS = 16;
// Shared uniforms (same objects referenced by all materials -> update once per frame)
const U = {
  uTime: { value: 0 }, uFrame: { value: 0 }, uCamPos: { value: V3() }, uSunDir: { value: V3(0, 1, 0) }, uLightDir: { value: V3(0, 1, 0) }, uLightCol: { value: V3(1, 1, 1) },
  uSkyUp: { value: V3(0.3, 0.4, 0.6) }, uSkyHor: { value: V3(0.4, 0.45, 0.5) }, uSkyDown: { value: V3(0.1, 0.1, 0.1) }, uFogCol: { value: V3(0.5, 0.6, 0.7) },
  uWet: { value: 0 }, uSnowLine: { value: SEA + 100 }, uWind: { value: new THREE.Vector4(1, 0, 0.5, 0) },
  uShadowMap: { value: null }, uShadowMat: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] }, uCascadeFar: { value: new THREE.Vector4(10, 30, 80, 200) },
  uCascadeTexel: { value: new THREE.Vector4(0.01, 0.03, 0.08, 0.2) }, uCascadeDepth: { value: new THREE.Vector4(500, 500, 500, 500) }, uShadowOn: { value: 1 },
  uCloudShadow: { value: new THREE.Vector4(0, 0, 0.5, 1) }, uCloudOff: { value: new THREE.Vector2() },
  uAOTex: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTexA: { value: null }, uTexN: { value: null }, uTexC: { value: null }, uMatTable: { value: null }, uTexRes: { value: 256 },
  uLights: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4(0, -1000, 0, 1)) }, uLightCols: { value: Array.from({ length: MAX_LIGHTS }, () => V3()) }, uNumLights: { value: 0 },
  uLightning: { value: 0 }, uDebug: { value: 0 }, uBlockK: { value: 3.0 }, uPom: { value: 1 }, uSkyK: { value: 1 }, uNight: { value: 0 }, uAOOn: { value: 1 },
  uCaustic: { value: 1 }, uSeaLevel: { value: SEA + 14 / 16 }, uExpo: { value: 1 }, uSunIrr: { value: V3(1, 1, 1) }, uBounce: { value: V3(0.3, 0.25, 0.2) },
};
const GLSL_COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler3D;
#define PI 3.14159265
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform float uTime; uniform int uFrame; uniform vec3 uCamPos; uniform vec3 uSunDir; uniform vec3 uLightDir; uniform vec3 uLightCol;
uniform vec3 uSkyUp, uSkyHor, uSkyDown, uFogCol; uniform float uWet, uSnowLine; uniform vec4 uWind;
uniform sampler2D uShadowMap; uniform mat4 uShadowMat[4]; uniform vec4 uCascadeFar, uCascadeTexel, uCascadeDepth; uniform float uShadowOn;
uniform vec4 uCloudShadow; uniform vec2 uCloudOff;
uniform sampler2D uAOTex; uniform vec2 uRes; uniform sampler2DArray uTexA, uTexN, uTexC; uniform sampler2D uMatTable; uniform float uTexRes;
uniform vec4 uLights[${MAX_LIGHTS}]; uniform vec3 uLightCols[${MAX_LIGHTS}]; uniform int uNumLights;
uniform int uDebug; uniform float uLightning, uBlockK, uPom, uSkyK, uNight, uAOOn, uCaustic, uSeaLevel; uniform vec3 uSunIrr, uBounce;
float sat(float x){ return clamp(x, 0., 1.); }
vec3 sat3(vec3 x){ return clamp(x, 0., 1.); }
float h11(float p){ p = fract(p*.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
float h31(vec3 p3){ p3 = fract(p3*.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y)*p3.z); }
vec3 h33(vec3 p3){ p3 = fract(p3*vec3(.1031,.1030,.0973)); p3 += dot(p3, p3.yxz+33.33); return fract((p3.xxy + p3.yxx)*p3.zyx); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float ignT(vec2 p){ return fract(ign(p) + float(uFrame % 64)*0.61803398875); }
float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float vnoise2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm2(vec2 p){ float a = 0.5, s = 0.; for (int i=0;i<4;i++){ s += a*vnoise2(p); p = p*2.03 + 17.1; a *= 0.5; } return s/0.9375; }
float fbm3(vec3 p){ float a = 0.5, s = 0.; for (int i=0;i<3;i++){ s += a*vnoise3(p); p = p*2.03 + 17.1; a *= 0.5; } return s/0.875; }
// ---- wind field shared by grass, leaves, particles
vec3 windAt(vec3 p, float flex){
  vec2 d = uWind.xy; float t = uTime;
  float gust = fbm2(p.xz*0.045 - d*t*0.55) ; gust = smoothstep(0.35, 0.85, gust);
  float wave = sin(dot(p.xz, d)*0.35 - t*2.1 + vnoise2(p.xz*0.2)*3.)*0.5+0.5;
  float s = uWind.z*(0.25 + 0.55*gust + 0.2*wave);
  float flutter = (vnoise3(p*3.1 + t*vec3(4.1,3.3,3.7)) - 0.5)*0.35*uWind.z;
  return vec3(d.x*s + flutter*0.4, -s*0.25*flex, d.y*s + flutter*0.4) * flex;
}
// ---- PBR
float D_GGX(float NoH, float a){ float a2 = a*a; float d = NoH*NoH*(a2-1.)+1.; return a2/(PI*d*d + 1e-7); }
float V_SmithGGX(float NoV, float NoL, float a){ float k = a*0.5; return 0.25/((NoV*(1.-k)+k)*(NoL*(1.-k)+k) + 1e-5); }
vec3 F_Schlick(vec3 f0, float VoH){ return f0 + (1.-f0)*pow(1.-VoH, 5.); }
vec3 skyIrr(vec3 n){ return n.y > 0. ? mix(uSkyHor, uSkyUp, n.y) : mix(uSkyHor, uSkyDown, -n.y); }
vec3 envSpec(vec3 r, float rough){ vec3 c = r.y > 0. ? mix(uSkyHor, uSkyUp*1.15, pow(r.y, 0.6)) : mix(uSkyHor*0.6, uSkyDown, sat(-r.y*3.)); return mix(c, skyIrr(r), rough); }
// ---- cascaded shadows (soft PCF with blocker search)
const vec2 POISSON[16] = vec2[](vec2(-0.94201624,-0.39906216), vec2(0.94558609,-0.76890725), vec2(-0.094184101,-0.92938870), vec2(0.34495938,0.29387760),
  vec2(-0.91588581,0.45771432), vec2(-0.81544232,-0.87912464), vec2(-0.38277543,0.27676845), vec2(0.97484398,0.75648379), vec2(0.44323325,-0.97511554),
  vec2(0.53742981,-0.47373420), vec2(-0.26496911,-0.41893023), vec2(0.79197514,0.19090188), vec2(-0.24188840,0.99706507), vec2(-0.81409955,0.91437590),
  vec2(0.19984126,0.78641367), vec2(0.14383161,-0.14100790));
float shadowCascade(int c, vec3 wp, float rnd, float soft){
  vec4 sc = uShadowMat[c] * vec4(wp, 1.);
  vec2 tile = vec2(float(c % 2), float(c / 2)) * 0.5;
  vec2 lo = tile + 0.002, hi = tile + 0.498;
  if (sc.x < lo.x || sc.y < lo.y || sc.x > hi.x || sc.y > hi.y || sc.z > 1.) return -1.;
  float texel = uCascadeTexel[c]; float depthRange = uCascadeDepth[c];
  float bias = 0.00025 + texel*0.6/depthRange;
  float z = sc.z - bias;
  float ca = cos(rnd*6.2832), sa = sin(rnd*6.2832); mat2 R = mat2(ca, sa, -sa, ca);
  // blocker search
  float searchW = soft * 0.006 / 2.; // atlas units
  float bsum = 0., bn = 0.;
  for (int i=0;i<8;i++){ vec2 uv = clamp(sc.xy + R*POISSON[i*2]*searchW, lo, hi); float d = texture(uShadowMap, uv).r; if (d < z){ bsum += d; bn += 1.; } }
  if (bn < 0.5) return 1.;
  float dB = bsum/bn; float pen = (z - dB) * depthRange; // metres between receiver and blocker
  float worldTexel = texel; // metres per texel of this cascade
  float radiusM = clamp(pen * 0.022 * soft, worldTexel*1.2, 0.9);
  float rUV = radiusM / (worldTexel) / (2.0/ (1.0/ (uCascadeTexel.x*0. + 1.))) ;
  rUV = radiusM / worldTexel * (0.5 / uTexRes); // placeholder replaced below
  rUV = radiusM / worldTexel / float(textureSize(uShadowMap, 0).x);
  float s = 0.;
  for (int i=0;i<16;i++){ vec2 uv = clamp(sc.xy + R*POISSON[i]*rUV, lo, hi); s += step(z, texture(uShadowMap, uv).r); }
  return s/16.;
}
float shadowAt(vec3 wp, vec3 n, float viewZ, float NoL, vec2 fc){
  if (uShadowOn < 0.5) return 1.;
  float rnd = ignT(fc);
  int c = viewZ < uCascadeFar.x ? 0 : viewZ < uCascadeFar.y ? 1 : viewZ < uCascadeFar.z ? 2 : viewZ < uCascadeFar.w ? 3 : 4;
  if (c == 4) return 1.;
  // dithered transition into next cascade
  float cf = uCascadeFar[c], cn = c==0 ? 0. : uCascadeFar[c-1];
  if (c < 3 && (viewZ - cn)/(cf - cn) > 0.85 + 0.15*rnd) c++;
  float texel = uCascadeTexel[c];
  vec3 p = wp + n*texel*(1.5 + 2.0*(1.-NoL)) + uLightDir*texel*0.5;
  float s = shadowCascade(c, p, rnd, c < 2 ? 1. : 0.6);
  if (s < 0.) return 1.;
  float fade = smoothstep(uCascadeFar.w*0.85, uCascadeFar.w, viewZ);
  return mix(s, 1., fade);
}
float cloudShadow(vec3 wp){
  // project along light onto cloud layer and evaluate coverage field cheaply
  if (uLightDir.y < 0.02) return 1.;
  vec2 q = wp.xz + uLightDir.xz/uLightDir.y*(1400. - wp.y);
  q = q*0.00035 + uCloudOff;
  float n = fbm2(q*3.0) * 0.75 + fbm2(q*9.) * 0.25;
  float cov = smoothstep(1.0 - uCloudShadow.z, 1.0 - uCloudShadow.z + 0.25, n);
  return mix(1., 1. - 0.85*uCloudShadow.w, cov);
}
// ---- dynamic point lights (flickering torches, lava, lamps)
vec3 pointLights(vec3 wp, vec3 n, vec3 v, vec3 alb, float rough, vec3 f0){
  vec3 acc = vec3(0.);
  for (int i=0;i<${MAX_LIGHTS};i++){
    if (i >= uNumLights) break;
    vec3 d = uLights[i].xyz - wp; float r = uLights[i].w; float dl = length(d);
    if (dl > r) continue;
    vec3 l = d/dl; float NoL = sat(dot(n, l));
    float att = 1./(1. + dl*dl*1.6); att *= sat(1. - pow(dl/r, 4.)); att *= att > 0. ? 1. : 0.;
    vec3 h = normalize(l+v); float NoH = sat(dot(n,h)), NoV = sat(dot(n,v)) + 1e-3;
    float a = max(rough*rough, 0.02);
    vec3 spec = D_GGX(NoH, a)*V_SmithGGX(NoV, NoL, a)*F_Schlick(f0, sat(dot(v,h)));
    acc += uLightCols[i] * att * NoL * (alb/PI + spec);
  }
  return acc;
}
`;

// ---------------- terrain (opaque cubes) ----------------
const TERRAIN_VS = /* glsl */`
in vec4 aPos; in vec4 aLit; in vec4 aTint;
out vec3 vWorld; out vec4 vLight; out vec3 vTint; out float vAO; out float vViewZ;
flat out int vFace; flat out int vLayer; flat out int vEdge; flat out int vFlags;
vec3 s2l(vec3 c){ return pow(c, vec3(2.2)); }
void main(){
  int bits = int(aPos.w + 0.5);
  vFace = bits & 7; vAO = float((bits >> 3) & 3) / 3.; vEdge = (bits >> 5) & 15; vFlags = (bits >> 9) & 15;
  vec4 wp = modelMatrix * vec4(aPos.xyz / 16., 1.);
  vWorld = wp.xyz; vLight = aLit / 240.; vTint = s2l(aTint.rgb / 255.); vLayer = int(aTint.a + 0.5);
  vec4 vp = viewMatrix * wp; vViewZ = -vp.z;
  gl_Position = projectionMatrix * vp;
}`;
const TERRAIN_FACE_GLSL = /* glsl */`
const vec3 FN[6] = vec3[](vec3(1,0,0), vec3(-1,0,0), vec3(0,1,0), vec3(0,-1,0), vec3(0,0,1), vec3(0,0,-1));
const vec3 FU[6] = vec3[](vec3(0,0,-1), vec3(0,0,1), vec3(1,0,0), vec3(1,0,0), vec3(1,0,0), vec3(-1,0,0));
const vec3 FV[6] = vec3[](vec3(0,1,0), vec3(0,1,0), vec3(0,0,1), vec3(0,0,1), vec3(0,1,0), vec3(0,1,0));
vec4 matP0(int L){ return texelFetch(uMatTable, ivec2(0, L), 0); }
vec4 matP1(int L){ return texelFetch(uMatTable, ivec2(1, L), 0); }
// per-block random rotation / flip (breaks tiling, keeps 1 m tiles aligned to block faces)
mat2 blockRot(vec3 cell, int face){ float r = h31(cell*1.31 + float(face)*7.7); int k = int(r*8.); mat2 R = mat2(1,0,0,1); int m = k%4; if (m==1) R = mat2(0,1,-1,0); else if (m==2) R = mat2(-1,0,0,-1); else if (m==3) R = mat2(0,-1,1,0); if (k>=4) R = R*mat2(-1,0,0,1); return R; }
`;
const TERRAIN_FS = /* glsl */`
in vec3 vWorld; in vec4 vLight; in vec3 vTint; in float vAO; in float vViewZ;
flat in int vFace; flat in int vLayer; flat in int vEdge; flat in int vFlags;
layout(location = 0) out vec4 oColor;
${TERRAIN_FACE_GLSL}
#define L_LAVA ${TX.lava}
void main(){
  vec3 N = FN[vFace], T = FU[vFace], Bv = FV[vFace];
  bool model = (vFlags & 4) != 0;
  vec3 cell = floor(vWorld - N*(model ? 0.001 : 0.5));
  vec3 lp = vWorld - cell;
  vec2 fuv = vec2(dot(lp, T) + (T.x+T.y+T.z < 0. ? 1. : 0.), dot(lp, Bv) + (Bv.x+Bv.y+Bv.z < 0. ? 1. : 0.));
  vec4 P0 = matP0(vLayer), P1 = matP1(vLayer);
  float mode = P0.w; bool cont = mode > 0.5 && mode < 1.5; float uvScale = cont ? 0.5 : 1.;
  mat2 R = mat2(1.); vec2 baseUV;
  if (cont) baseUV = vec2(dot(vWorld, T), dot(vWorld, Bv)) * 0.5;
  else { R = model ? mat2(1.) : (mode > 1.5 ? (h31(cell*1.7 + float(vFace)) > 0.5 ? mat2(-1,0,0,1) : mat2(1.)) : blockRot(cell, vFace)); baseUV = R*(fuv - 0.5) + 0.5; }
  vec2 dUVx = dFdx(baseUV), dUVy = dFdy(baseUV);
  vec3 V = normalize(uCamPos - vWorld);
  float dist = length(uCamPos - vWorld);
  // ---- parallax occlusion mapping (face-local, clamped within the block)
  vec2 uv = baseUV; float pomShadowF = 1.;
  float pomDepth = P0.x * uPom * smoothstep(32., 14., dist);
  vec3 vts = vec3(dot(V, T), dot(V, Bv), dot(V, N));
  if (pomDepth > 0.001 && vts.z > 0.05) {
    vec2 vdir = vts.xy / vts.z * pomDepth * uvScale;
    if (!cont) vdir = R * vdir;
    float steps = mix(28., 8., vts.z) * (uPom > 1.5 ? 1.5 : 1.);
    float dz = 1. / steps; float layer = 0.; vec2 duv = -vdir * dz;
    vec2 cur = uv; float hgt = 1. - textureGrad(uTexA, vec3(cur, vLayer), dUVx, dUVy).a;
    float prevH = hgt, prevL = 0.; vec2 prevUV = cur;
    for (int i = 0; i < 42; i++) {
      if (layer >= hgt || float(i) >= steps) break;
      prevUV = cur; prevH = hgt; prevL = layer;
      cur += duv; layer += dz;
      hgt = 1. - textureGrad(uTexA, vec3(cur, vLayer), dUVx, dUVy).a;
    }
    float a = hgt - layer, b = prevH - prevL; float w = a / (a - b + 1e-5);
    uv = mix(cur, prevUV, w);
    if (!cont) { vec2 loc = transpose(R)*(uv - 0.5) + 0.5; loc = clamp(loc, 0.002, 0.998); uv = R*(loc - 0.5) + 0.5; }
    // self shadow toward the light
    vec3 lts = vec3(dot(uLightDir, T), dot(uLightDir, Bv), dot(uLightDir, N));
    if (lts.z > 0.05) {
      float h0 = 1. - textureGrad(uTexA, vec3(uv, vLayer), dUVx, dUVy).a;
      vec2 ldir = lts.xy / lts.z * pomDepth * uvScale; if (!cont) ldir = R*ldir;
      float sh = 0.;
      for (int i = 1; i <= 6; i++) { float t = float(i)/6. * h0; float hh = 1. - textureGrad(uTexA, vec3(uv + ldir*t, vLayer), dUVx, dUVy).a; sh = max(sh, (h0 - t - hh) * 6.); }
      pomShadowF = 1. - sat(sh) * 0.85;
    }
  }
  vec4 A = textureGrad(uTexA, vec3(uv, vLayer), dUVx, dUVy);
  vec4 Nm = textureGrad(uTexN, vec3(uv, vLayer), dUVx, dUVy);
  vec4 C = textureGrad(uTexC, vec3(uv, vLayer), dUVx, dUVy);
  if (P1.z > 0.5 && A.a < 0.5) discard;
  vec3 alb = A.rgb; float rough = Nm.a, metal = C.r, emis = C.g, spark = C.b;
  // anti-tiling for continuous materials: second sample at a rotated, larger scale modulates albedo
  if (cont && dist < 120.) { vec2 uv2 = mat2(0.8, 0.6, -0.6, 0.8) * baseUV * 0.37 + 0.31; vec3 a2 = textureGrad(uTexA, vec3(uv2, vLayer), dUVx*0.37, dUVy*0.37).rgb; alb *= mix(vec3(1.), a2 / max(vec3(0.02), alb*0.5 + a2*0.5), 0.35); }
  // biome tint (grass tops, leaves, moss)
  alb = mix(alb, alb * vTint * 2.4, C.a);
  vec2 nxy = Nm.xy*2. - 1.; if (!cont) nxy = transpose(R) * nxy;
  vec3 nT = normalize(vec3(nxy, sqrt(sat(1. - dot(nxy, nxy)))));
  // macro variation (world-space) so neighbouring blocks never look identical
  float mac = fbm2(vWorld.xz*0.035 + vWorld.y*0.02), mac2 = vnoise3(vWorld*0.23);
  alb *= 0.86 + 0.26*mac + 0.1*(mac2 - 0.5);
  alb *= mix(vec3(1.), vec3(1.05, 1.0, 0.93), sat(mac2*1.6 - 0.4));
  rough = sat(rough + (mac2 - 0.5)*0.12);
  // ---- bevelled edges and joints (face-local)
  float ao2 = 1.;
  if (!model) {
    float bev = 0.04 * P0.z, grooveK = P0.y;
    vec4 d = vec4(fuv.x, 1. - fuv.x, fuv.y, 1. - fuv.y);
    vec2 outD[4] = vec2[](vec2(-1,0), vec2(1,0), vec2(0,-1), vec2(0,1));
    float chip = vnoise2(vWorld.xz*9.1 + vWorld.y*7.3);
    for (int k = 0; k < 4; k++) {
      bool convex = (vEdge & (1 << k)) != 0;
      float e = d[k];
      if (convex) { float t = smoothstep(bev*(0.7 + 0.6*chip), 0., e); nT.xy += outD[k]*t*1.1; alb *= 1. + 0.12*t*P0.z; rough = mix(rough, min(1., rough + 0.15), t); ao2 *= 1. - 0.0*t; }
      else if (grooveK > 0.) { float t = smoothstep(0.03*grooveK + 0.004, 0., e); nT.xy -= outD[k]*t*0.6*grooveK; alb *= 1. - 0.45*t*grooveK; ao2 *= 1. - 0.5*t*grooveK; rough = mix(rough, 1., t*0.5); }
    }
    nT = normalize(nT);
  }
  vec3 n = normalize(T*nT.x + Bv*nT.y + N*nT.z);
  float sky = vLight.w;
  // ---- moss on shaded north faces / cave ceilings, snow on tops at altitude, wetness near water & in rain
  float mossK = P1.x;
  if (mossK > 0.) {
    float shade = max(0., -N.z)*0.7 + max(0., N.y)*0.35 + (N.y < -0.5 ? (1. - sky)*0.9 : 0.) + (1. - sky)*0.25;
    float humid = smoothstep(uSeaLevel + 16., uSeaLevel, vWorld.y)*0.4 + 0.25;
    float mn = fbm2(vWorld.xz*0.21 + vWorld.y*0.17 + N.xz*3.);
    float m = smoothstep(0.62, 0.78, mn*shade*humid*2.6 + (1. - A.a)*0.35) * mossK;
    vec3 mc = vec3(0.05, 0.09, 0.018) * (0.6 + 0.8*vnoise2(vWorld.xz*21.+vWorld.y*13.));
    alb = mix(alb, mc, m); rough = mix(rough, 0.95, m); n = normalize(mix(n, N, m*0.5));
  }
  bool cold = (vFlags & 2) != 0;
  if (N.y > 0.5 && vLayer != ${TX.snow} && vLayer != L_LAVA) {
    float sn = cold ? 1. : smoothstep(uSnowLine, uSnowLine + 14., vWorld.y + fbm2(vWorld.xz*0.1)*10.);
    sn *= smoothstep(0.55, 0.85, sky);
    float s = smoothstep(0.35, 0.65, sn + A.a*0.35 - 0.2 + vnoise2(vWorld.xz*3.)*0.15);
    if (s > 0.) { alb = mix(alb, vec3(0.82, 0.85, 0.9), s); rough = mix(rough, 0.6, s); n = normalize(mix(n, N, s*0.7)); spark = max(spark, s*step(0.97, h21(floor(uv*uTexRes)))); metal *= 1. - s; }
  }
  float wet = 0.;
  bool uw = (vFlags & 1) != 0;
  float shoreY = vWorld.y - uSeaLevel;
  wet = max(wet, smoothstep(1.4, 0.1, shoreY) * step(-3., shoreY) * smoothstep(0.4, 0.8, sky));
  if (uw) wet = 1.;
  float rainExp = uWet * smoothstep(0.75, 0.95, sky) * (0.5 + 0.5*max(0., N.y));
  wet = max(wet, rainExp);
  float puddle = 0.;
  if (uWet > 0.3 && N.y > 0.5 && !uw) { puddle = smoothstep(0.62, 0.52, A.a + fbm2(vWorld.xz*0.6)*0.45 - (uWet - 0.3)*0.35) * rainExp; }
  if (wet > 0.) { float por = 1. - metal; alb *= mix(1., 0.5 + 0.2*rough, wet*por); rough = mix(rough, 0.12, wet*0.85); }
  if (puddle > 0.) { alb *= 1. - 0.4*puddle; rough = mix(rough, 0.02, puddle); n = normalize(mix(n, N, puddle)); }
  // ---- lighting
  float NoL = dot(n, uLightDir); float NoLg = dot(N, uLightDir);
  float sh = 1.;
  if (NoLg > 0. && NoL > -0.2) { sh = shadowAt(vWorld, N, vViewZ, NoLg, gl_FragCoord.xy); sh *= cloudShadow(vWorld); }
  float farOcc = mix(1., smoothstep(0.5, 0.95, sky), smoothstep(uCascadeFar.w*0.8, uCascadeFar.w, vViewZ));
  sh *= farOcc * pomShadowF;
  float NoV = max(dot(n, V), 1e-3);
  vec3 f0 = mix(vec3(0.04), alb, metal); vec3 dif = alb*(1. - metal);
  vec3 H = normalize(V + uLightDir); float NoH = sat(dot(n, H)); float a = max(rough*rough, 0.002);
  vec3 F = F_Schlick(f0, sat(dot(V, H)));
  float NoLc = sat(NoL);
  // wrap/sss for snow and sand
  float sss = P1.y; float wrapL = sat((NoL + sss*0.4)/(1. + sss*0.4));
  vec3 direct = uLightCol * sh * (dif/PI * mix(NoLc, wrapL, sss) * (1. - F*0.) + D_GGX(NoH, a)*V_SmithGGX(NoV, NoLc, a)*F*NoLc);
  // caustics on submerged surfaces: animated light network projected along the sun direction
  if (uw && uLightDir.y > 0.05) {
    float depthW = max(uSeaLevel - vWorld.y, 0.);
    vec2 cp = (vWorld.xz - uLightDir.xz/uLightDir.y*depthW)*0.85; float ct = uTime*0.8; float cs = 0.;
    vec2 q = cp; for (int i = 0; i < 3; i++) { q += vec2(sin(q.y*1.31 + ct + float(i)*1.7), cos(q.x*1.17 - ct*0.8 + float(i)*2.3))*0.55; cs += 1./(1. + 9.*abs(sin(q.x*1.9)*sin(q.y*1.9))); }
    cs = pow(cs/3., 2.2) * 2.6;
    direct += uLightCol * sh * dif * cs * NoLc * exp(-depthW*0.22) * 0.9;
  }
  // grain sparkle (snow/sand/quartz/metal flecks)
  if (spark > 0.01 && NoLc > 0.) { float g = h31(floor(vWorld*uTexRes*0.5) + floor(dot(V, vec3(13.1, 7.7, 5.3))*6.)); direct += uLightCol * sh * spark * step(0.985, g) * 6. * NoLc; }
  // ambient
  float vao = mix(0.28, 1., vAO); vao = vao*vao*(3. - 2.*vao);
  float ssao = uAOOn > 0.5 ? texture(uAOTex, gl_FragCoord.xy / uRes).r : 1.;
  float occ = vao * ao2 * mix(1., Nm.b, 0.8) * ssao;
  float skyV = sky*sky*(3. - 2.*sky); skyV *= skyV;
  vec3 amb = skyIrr(n) * skyV * uSkyK;
  // bounce light from sunlit ground (warm under overhangs)
  amb += uBounce * skyV * sat(-n.y*0.7 + 0.35);
  vec3 ambient = amb * dif * occ;
  vec3 Fr = F_Schlick(f0, NoV);
  vec3 spec = envSpec(reflect(-V, n), rough) * skyV * Fr * occ * (1. - rough*0.7) * mix(1., 0.4, rough);
  // block light (voxel propagated RGB): warm, soft falloff
  vec3 bl = vLight.rgb; vec3 blk = pow(bl, vec3(2.4)) * uBlockK;
  vec3 blockL = blk * dif * occ;
  vec3 pl = pointLights(vWorld, n, V, dif, rough, f0) * occ;
  vec3 col = direct + ambient + spec + blockL + pl;
  // lightning flash
  col += uLightning * vec3(0.7, 0.75, 1.0) * dif * skyV * (0.5 + 0.5*sat(n.y));
  // emissive
  if (vLayer == L_LAVA) {
    // molten rock: dark cooling crust plates drifting, incandescent cracks, glowing hot spots
    vec2 q = vWorld.xz*0.45 + vec2(uTime*0.03, uTime*0.019);
    float flow = fbm2(q*1.3 + fbm2(q*0.7 + uTime*0.035)*2.2);
    float veins = 1. - abs(fbm2(q*2.6 - fbm2(q*1.1)*1.5)*2. - 1.);
    float crack = smoothstep(0.86, 0.99, veins*0.78 + flow*0.4 + emis*0.12);
    float heat = 0.75 + 0.25*sin(uTime*1.1 + flow*9.);
    float hotSpot = smoothstep(0.55, 0.8, flow);
    vec3 crustC = vec3(0.025, 0.018, 0.015) * (0.6 + 0.8*A.r);
    vec3 crustGlow = vec3(1.0, 0.14, 0.012) * (0.05 + 1.6*hotSpot*hotSpot*hotSpot) * heat;
    vec3 crackC = mix(vec3(1.0, 0.32, 0.04), vec3(1.0, 0.72, 0.28), crack*heat) * 38.;
    col = crustC*(direct + ambient)*0.5 + crustGlow + crackC*crack;
    blockL = vec3(0.);
  } else if (emis > 0.01) {
    col += alb * emis * 22.;
  }
  if (uDebug == 1) col = alb*2.;
  else if (uDebug == 2) col = n*0.5+0.5;
  else if (uDebug == 3) col = vec3(float(vLayer % 8)/8., float((vLayer/8)%8)/8., float(vLayer/64)) ;
  else if (uDebug == 4) col = vec3(rough);
  float reflK = (vLayer == L_LAVA || model) ? 0. : sat(puddle*0.95 + wet*(1. - rough)*0.55 + (1. - rough)*(1. - rough)*metal*0.0);
  oColor = vec4(col, reflK);
}`;
// prepass: view normal + linear depth (+ alpha test for cutout layers)
const TERRAIN_PRE_FS = /* glsl */`
in vec3 vWorld; in vec4 vLight; in vec3 vTint; in float vAO; in float vViewZ;
flat in int vFace; flat in int vLayer; flat in int vEdge; flat in int vFlags;
layout(location = 0) out vec4 oN;
${TERRAIN_FACE_GLSL}
void main(){
  vec3 N = FN[vFace];
  vec4 P1 = matP1(vLayer);
  if (P1.z > 0.5) { bool model = (vFlags & 4) != 0; vec3 cell = floor(vWorld - N*(model ? 0.001 : 0.5)); vec3 lp = vWorld - cell; vec3 T = FU[vFace], Bv = FV[vFace];
    vec2 fuv = vec2(dot(lp, T) + (T.x+T.y+T.z < 0. ? 1. : 0.), dot(lp, Bv) + (Bv.x+Bv.y+Bv.z < 0. ? 1. : 0.));
    if (texture(uTexA, vec3(fuv, vLayer)).a < 0.5) discard; }
  vec3 vn = normalize((viewMatrix * vec4(N, 0.)).xyz);
  oN = vec4(vn, vViewZ);
}`;
const SHADOW_TERRAIN_FS = /* glsl */`
in vec3 vWorld; in vec4 vLight; in vec3 vTint; in float vAO; in float vViewZ;
flat in int vFace; flat in int vLayer; flat in int vEdge; flat in int vFlags;
layout(location = 0) out vec4 oC;
void main(){ oC = vec4(1.); }`;

// ---------------- detail geometry (leaf cards, grass blades, plants, crystals) ----------------
const DETAIL_VS = /* glsl */`
in vec3 position; in vec4 aNrm; in vec4 aUV; in vec4 aLit; in vec4 aTint;
out vec3 vWorld; out vec3 vN; out vec2 vUv; out vec4 vLight; out vec3 vTint; out float vViewZ;
flat out int vType; flat out int vLayer; out float vRnd; out float vBend;
vec3 s2l(vec3 c){ return pow(c, vec3(2.2)); }
void main(){
  vType = int(aUV.z + 0.5); vRnd = aUV.w / 255.; vUv = aUV.xy / 255.; vBend = aNrm.w / 127.;
  vec3 n = aNrm.xyz / 127.;
  vec4 wp = modelMatrix * vec4(position, 1.);
  // wind animation
  if (vType == 0 || vType == 3 || vType == 4 || vType == 5 || vType == 11) { wp.xyz += windAt(wp.xyz, vBend*vBend) * 0.55; }
  else if (vType == 1 || vType == 12) { vec3 w = windAt(wp.xyz*0.5, 1.); wp.xyz += w*0.06 + (vec3(vnoise3(wp.xyz*1.7 + uTime*2.3), vnoise3(wp.xyz*1.9 - uTime*2.1), vnoise3(wp.xyz*1.5 + uTime*2.7)) - 0.5) * 0.05 * (0.4 + uWind.z); }
  else if (vType == 13) { wp.xyz += vec3(sin(uTime*1.3 + wp.x*0.7), 0., cos(uTime*1.1 + wp.z*0.8)) * 0.12 * vBend*vBend; }
  // distance fade for grass blades (density falloff)
  float d = length(wp.xyz - uCamPos);
  if (vType == 0) { float keep = smoothstep(${'64.'}, 40., d + vRnd*22.); wp.y -= (1. - keep) * 1.2 * vBend; }
  vWorld = wp.xyz; vN = normalize(mat3(modelMatrix) * n);
  vLight = aLit / 240.; vTint = s2l(aTint.rgb / 255.); vLayer = int(aTint.a + 0.5);
  vec4 vp = viewMatrix * wp; vViewZ = -vp.z;
  gl_Position = projectionMatrix * vp;
}`;
const DETAIL_SHAPE_GLSL = /* glsl */`
// returns alpha coverage for procedural shapes, -1 when texture driven
float detailAlpha(int type, vec2 uv, float rnd, int layer, out vec4 tex){
  tex = vec4(1.);
  if (type == 1 || type == 12) { tex = texture(uTexA, vec3(uv, layer)); vec2 du = dFdx(uv)*uTexRes, dv = dFdy(uv)*uTexRes; float lod = 0.5*log2(max(dot(du,du), dot(dv,dv))); return tex.a * (1. + max(lod, 0.)*0.38); }
  if (type == 2) { if (rnd > 0.98) return 1.; vec2 p = uv*2. - 1.; float r = length(vec2(p.x, p.y*1.15)); float notch = smoothstep(0.15, 0.0, abs(p.y))*smoothstep(0.75, 1.0, p.x)*0.3; return smoothstep(1.0, 0.85, r + notch + 0.12*(1. - abs(p.y))*0.); }
  if (type == 4) { // fern frond leaflets
    float v = uv.y; float n = 16.; float f = fract(v*n); float w = (1. - v*0.85) * 0.5 * smoothstep(0.0, 0.1, v);
    float lf = abs(uv.x - 0.5) * 2.; float shape = w * (0.55 + 0.45*sin(f*PI)); float rib = step(lf, 0.06);
    return max(rib, step(lf, shape*1.9) * step(0.05, v)); }
  if (type == 6) { vec2 p = uv*2. - 1.; float r = length(p); float a = atan(p.y, p.x); float notch = step(abs(a - 0.3), 0.18) * step(0.2, r); return step(r, 0.98) * (1. - notch); }
  return 1.;
}
float alphaThresh(vec2 fc){ return 0.5 + (ignT(fc) - 0.5)*0.36; }
`;
const DETAIL_FS = /* glsl */`
in vec3 vWorld; in vec3 vN; in vec2 vUv; in vec4 vLight; in vec3 vTint; in float vViewZ;
flat in int vType; flat in int vLayer; in float vRnd; in float vBend;
layout(location = 0) out vec4 oColor;
${DETAIL_SHAPE_GLSL}
void main(){
  vec4 tex; float al = detailAlpha(vType, vUv, vRnd, vLayer, tex);
  if (al < alphaThresh(gl_FragCoord.xy)) discard;
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 V = normalize(uCamPos - vWorld);
  float sky = vLight.w; float skyV = sky*sky*(3. - 2.*sky); skyV *= skyV;
  vec3 alb = vec3(0.2); float rough = 0.6, trans = 0., ao = 1., emis = 0., metal = 0.;
  if (vType == 0) { // grass blade
    float v = vUv.y; vec3 t = vTint * 2.2;
    alb = t * (0.42 + 0.55*v) * (0.8 + 0.4*vRnd);
    alb = mix(alb, alb*vec3(1.4, 1.15, 0.55), smoothstep(0.65, 1.0, v)*0.45*vRnd);
    if (vLayer == 1) alb = vec3(0.35, 0.3, 0.18) * (0.6 + 0.6*v);
    ao = mix(0.3, 1., pow(v, 0.7)); rough = 0.45; trans = 0.7;
  } else if (vType == 1 || vType == 12) { // leaf cards
    alb = tex.rgb; vec4 C = texture(uTexC, vec3(vUv, vLayer)); alb = mix(alb, alb * vTint * 2.4, C.a);
    vec4 Nm = texture(uTexN, vec3(vUv, vLayer)); rough = Nm.a; trans = 0.85; ao = mix(0.55, 1., sky);
    // snow resting on upward facing leaves in cold biomes
    if ((int(vRnd*255.+0.5) & 1) == 1 && vType == 1) { float s = smoothstep(0.2, 0.7, n.y + vnoise2(vWorld.xz*4.)*0.4); alb = mix(alb, vec3(0.85, 0.88, 0.92), s*0.85); trans *= 1. - s*0.7; }
  } else if (vType == 2) { alb = vTint * (0.75 + 0.25*smoothstep(0.0, 1.0, vUv.x)); if (vRnd > 0.98) alb = vTint; rough = 0.5; trans = 0.6; }
  else if (vType == 3) { alb = vTint * 1.6 * vec3(0.9, 1.0, 0.7); rough = 0.5; trans = 0.4; ao = mix(0.4, 1., vUv.y); }
  else if (vType == 4) { alb = vTint * 2.0 * (0.6 + 0.4*vUv.y) * vec3(0.85, 1.0, 0.75); rough = 0.5; trans = 0.75; ao = mix(0.45, 1., vUv.y); }
  else if (vType == 5) { alb = vLayer == 2 ? vec3(0.17, 0.09, 0.05) : vTint * 1.8 * mix(vec3(0.9, 1.0, 0.7), vec3(1.2, 1.0, 0.6), vUv.y); rough = 0.55; trans = 0.5; ao = mix(0.4, 1., vUv.y); }
  else if (vType == 6) { vec2 p = vUv*2. - 1.; float vein = smoothstep(0.03, 0.0, abs(fract(atan(p.y, p.x)*3.) - 0.5) - 0.47); alb = vTint * (0.9 + 0.2*length(p)) * (1. - vein*0.25); rough = 0.25; trans = 0.2; }
  else if (vType == 7) { float nn = vnoise3(vWorld*40.); alb = vTint * (0.55 + 0.45*nn) * (0.8 + 0.4*vRnd); rough = 0.75; ao = 0.85; }
  else if (vType == 8) { alb = vTint * (0.8 + 0.2*vnoise3(vWorld*30.)); rough = 0.6; }
  else if (vType == 9) { // lumen crystal: glowing faceted
    float fres = pow(1. - sat(dot(n, V)), 2.);
    alb = vTint * 0.5; rough = 0.08; emis = 1.;
    vec3 ct = vTint*vTint*vec3(0.9, 0.5, 1.3);
    vec3 glow = ct * (0.35 + 1.4*vUv.y*vUv.y + 1.2*fres) * (0.85 + 0.15*sin(uTime*1.7 + vRnd*30.));
    vec3 refl = envSpec(reflect(-V, n), 0.05)*0.0 + pow(vLight.rgb, vec3(2.2))*uBlockK*0.2;
    oColor = vec4(glow*2.2 + refl + vec3(0.5,0.4,1.0)*fres*1.5, 0.); return;
  } else if (vType == 10) { float cap = step(0.75, vUv.y); alb = cap > 0.5 ? vTint : vec3(0.6, 0.65, 0.6); emis = cap; rough = 0.4; }
  else if (vType == 11) { alb = vec3(0.32, 0.24, 0.17) * (0.7 + 0.5*vUv.y); rough = 0.85; }
  else if (vType == 13) { alb = vTint * 1.4 * (0.6 + 0.4*vUv.y); rough = 0.5; trans = 0.5; ao = mix(0.4, 1., vUv.y); }
  // lighting
  float NoL = dot(n, uLightDir);
  float sh = 1.;
  if (uLightDir.y > 0.) sh = shadowAt(vWorld, n*0.0 + uLightDir*0.15, vViewZ, 0.8, gl_FragCoord.xy) * cloudShadow(vWorld);
  sh *= mix(1., smoothstep(0.5, 0.95, sky), smoothstep(uCascadeFar.w*0.8, uCascadeFar.w, vViewZ));
  float diffuse = sat(NoL);
  // translucency: light passing through thin leaves/blades (strong when backlit)
  float back = sat(-NoL) * trans;
  float VoL = sat(dot(-V, uLightDir));
  float scatter = pow(VoL, 6.) * 2.2 + 0.35;
  vec3 transCol = alb * vec3(1.05, 1.15, 0.6) * back * scatter * trans;
  vec3 H = normalize(V + uLightDir); float NoH = sat(dot(n, H)); float NoV = max(abs(dot(n, V)), 1e-3); float a = max(rough*rough, 0.01);
  vec3 spec = D_GGX(NoH, a)*V_SmithGGX(NoV, sat(NoL), a)*F_Schlick(vec3(0.04), sat(dot(V, H))) * sat(NoL);
  vec3 direct = uLightCol * sh * (alb/PI*diffuse + spec + transCol/PI*1.6);
  float ssao = uAOOn > 0.5 ? texture(uAOTex, gl_FragCoord.xy / uRes).r : 1.;
  vec3 amb = (skyIrr(n)*0.6 + skyIrr(vec3(0,1,0))*0.4) * skyV * uSkyK * ao * ssao * alb;
  amb += uBounce * skyV * alb * 0.5 * ao;
  vec3 blk = pow(vLight.rgb, vec3(2.4)) * uBlockK * alb * ao;
  vec3 col = direct + amb + blk + pointLights(vWorld, n, V, alb, rough, vec3(0.04)) * ao;
  col += uLightning * vec3(0.7, 0.75, 1.0) * alb * skyV * 0.6;
  if (emis > 0.) col += vTint * emis * 14. * (0.8 + 0.2*sin(uTime*2. + vRnd*20.));
  oColor = vec4(col, 0.);
}`;
const DETAIL_PRE_FS = /* glsl */`
in vec3 vWorld; in vec3 vN; in vec2 vUv; in vec4 vLight; in vec3 vTint; in float vViewZ;
flat in int vType; flat in int vLayer; in float vRnd; in float vBend;
layout(location = 0) out vec4 oN;
${DETAIL_SHAPE_GLSL}
void main(){
  vec4 tex; float al = detailAlpha(vType, vUv, vRnd, vLayer, tex);
  if (al < alphaThresh(gl_FragCoord.xy)) discard;
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  oN = vec4(normalize((viewMatrix*vec4(n, 0.)).xyz), vViewZ);
}`;
const DETAIL_SHADOW_FS = /* glsl */`
in vec3 vWorld; in vec3 vN; in vec2 vUv; in vec4 vLight; in vec3 vTint; in float vViewZ;
flat in int vType; flat in int vLayer; in float vRnd; in float vBend;
layout(location = 0) out vec4 oC;
${DETAIL_SHAPE_GLSL}
void main(){ vec4 tex; float al = detailAlpha(vType, vUv, vRnd, vLayer, tex); if (al < 0.5) discard; oC = vec4(1.); }`;

function makeMat(vs, fs, opts = {}) {
  const m = new THREE.RawShaderMaterial(Object.assign({
    glslVersion: THREE.GLSL3, vertexShader: GLSL_COMMON + vs, fragmentShader: GLSL_COMMON + fs, uniforms: U,
  }, opts));
  return m;
}
const MATS = {};
function buildWorldMaterials() {
  MATS.terrain = makeMat(TERRAIN_VS, TERRAIN_FS, { depthFunc: THREE.LessEqualDepth });
  MATS.terrainPre = makeMat(TERRAIN_VS, TERRAIN_PRE_FS);
  MATS.terrainShadow = makeMat(TERRAIN_VS, SHADOW_TERRAIN_FS, { side: THREE.DoubleSide });
  MATS.detail = makeMat(DETAIL_VS, DETAIL_FS, { side: THREE.DoubleSide, depthFunc: THREE.LessEqualDepth });
  MATS.detailPre = makeMat(DETAIL_VS, DETAIL_PRE_FS, { side: THREE.DoubleSide });
  MATS.detailShadow = makeMat(DETAIL_VS, DETAIL_SHADOW_FS, { side: THREE.DoubleSide });
}

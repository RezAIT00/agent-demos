// All surface shading. Every material writes: direct light, ambient light (gets occlusion),
// and view normal + depth. Environments are analytic so highlights stay crisp at any scale.
import * as THREE from 'three';

export const NDOM = 4; // lighting domains: 0 watch A, 1 tower + city, 2 planet, 3 watch B / orrery
const v3 = () => new THREE.Vector3();

export const G = {
  uKeyDir: { value: [v3(), v3(), v3(), v3()] },
  uKeyColor: { value: [v3(), v3(), v3(), v3()] },
  uEnvW: { value: [v3(), v3(), v3(), v3()] },
  uEnvRot: { value: [new THREE.Matrix3(), new THREE.Matrix3(), new THREE.Matrix3(), new THREE.Matrix3()] },
  uGlowPos: { value: [v3(), v3(), v3(), v3()] },
  uGlowCol: { value: [v3(), v3(), v3(), v3()] },
  uGlowRange: { value: [1, 1, 1, 1] },
  uShadowMap: { value: null },
  uShadowMat: { value: new THREE.Matrix4() },
  uShadowInfo: { value: new THREE.Vector4(1 / 4096, 0.01, 1, 0) }, // texel, normal bias, strength
  uJit: { value: new THREE.Vector4(0, 0, 0, 0) },       // per-sample random numbers
  uAccum: { value: 0 },                                  // 1 when accumulating samples
  uSunLocal: { value: new THREE.Vector3(0, 1, 0) },      // sun in the sky env's frame
  uSkyZen: { value: new THREE.Vector3(0.05, 0.16, 0.45) },
  uSkyHor: { value: new THREE.Vector3(0.55, 0.62, 0.75) },
  uSkyGround: { value: new THREE.Vector3(0.18, 0.13, 0.09) },
  uSkyGlow: { value: new THREE.Vector3(1.2, 0.6, 0.25) },
  uWorldTime: { value: 0 },                              // wrapped world seconds
  uFilmTime: { value: 0 },
  uDusk: { value: 0 },
  uFog: { value: new THREE.Vector4(0.5, 0.62, 0.82, 0) }, // rgb, density per render unit
  uSpot: { value: new THREE.Vector4(0, 0, 0, 10) },        // final watch: lit sphere centre and radius
  uSpotAmt: { value: 0 },
  uZero: { value: 0 },                                    // keeps shader loops as loops (faster to compile)
};

export const COMMON = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2DShadow;
#define PI 3.14159265359
#define NDOM ${NDOM}
uniform vec3 uKeyDir[NDOM];
uniform vec3 uKeyColor[NDOM];
uniform vec3 uEnvW[NDOM];
uniform mat3 uEnvRot[NDOM];
uniform vec3 uGlowPos[NDOM];
uniform vec3 uGlowCol[NDOM];
uniform float uGlowRange[NDOM];
uniform int uDomain;
uniform sampler2DShadow uShadowMap;
uniform mat4 uShadowMat;
uniform vec4 uShadowInfo;
uniform vec4 uJit;
uniform float uAccum;
uniform vec3 uSunLocal, uSkyZen, uSkyHor, uSkyGround, uSkyGlow;
uniform float uWorldTime, uFilmTime, uDusk;
uniform vec4 uFog;
uniform vec4 uSpot;
uniform float uSpotAmt;
uniform int uZero;

float sq(float x){ return x*x; }
// falling edge: 1 below lo, 0 above hi (D3D leaves smoothstep with reversed edges undefined)
float sstepr(float hi, float lo, float x){ return 1.0 - smoothstep(lo, hi, x); }
float pow5(float x){ float x2=x*x; return x2*x2*x; }
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec3 hash33(vec3 p3){ p3 = fract(p3*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float vnoise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i+vec3(0,0,0)),hash13(i+vec3(1,0,0)),f.x), mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x), mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y), f.z);
}
float fbm3(vec3 p){ return 0.55*vnoise(p) + 0.3*vnoise(p*2.13+7.1) + 0.15*vnoise(p*4.37+3.7); }
float fbm5(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<5+uZero;i++){ s+=a*vnoise(p); p=p*2.07+vec3(11.3,5.1,7.7); a*=0.5; } return s; }
// fade a periodic detail out once it gets finer than the pixel
float aaFade(float coord){ float w = fwidth(coord); return 1.0 - smoothstep(0.35, 0.9, w); }

// ------------------------------------------------------------ environments
float boxLight(vec3 d, vec3 c, vec3 u, vec2 hs, float soft){
  float w = dot(d,c);
  if (w <= 0.05) return 0.0;
  vec3 v = cross(c,u);
  float x = dot(d,u)/w, y = dot(d,v)/w;
  vec2 s = vec2(0.015 + soft);
  float fx = 1.0 - smoothstep(hs.x-s.x, hs.x+s.x, abs(x));
  float fy = 1.0 - smoothstep(hs.y-s.y, hs.y+s.y, abs(y));
  float norm = min(1.0, hs.x/(s.x*0.8+1e-4)) * min(1.0, hs.y/(s.y*0.8+1e-4));
  float fall = 1.0 - 0.35*clamp(x*x/(hs.x*hs.x),0.0,1.0)*0.5 - 0.35*clamp(y*y/(hs.y*hs.y),0.0,1.0);
  return fx*fy*mix(1.0,norm,0.6)*fall;
}
const vec3 B0c = vec3(-0.5345,0.7482,-0.3928); const vec3 B0u = vec3(0.5920,0.0000,-0.8059);
const vec3 B1c = vec3(0.8829,0.4155,0.2181);  const vec3 B1u = vec3(-0.2398,0.0000,0.9708);
const vec3 B2c = vec3(0.1048,0.9435,0.3145);  const vec3 B2u = vec3(0.9487,0.0000,-0.3162);
const vec3 B3c = vec3(0.1962,0.2453,-0.9494); const vec3 B3u = vec3(0.9793,0.0000,0.2024);
const vec3 B4c = vec3(-0.6930,0.2310,0.6830); const vec3 B4u = vec3(0.7019,0.0000,0.7123);
const vec3 B5c = vec3(0.6963,0.1990,-0.6897); const vec3 B5u = vec3(0.7037,0.0000,0.7105);
#define C0 (vec3(1.00,0.93,0.82)*4.2)
#define C1 (vec3(0.30,0.55,1.00)*3.2)
#define C2 (vec3(0.95,0.97,1.00)*1.35)
#define C3 (vec3(0.22,0.46,1.00)*1.9)
#define C4 (vec3(1.00,0.50,0.12)*2.0)
#define C5 (vec3(0.95,0.12,0.50)*3.2)
vec3 envStudio(vec3 d, float rough){
  float h = d.y;
  vec3 col = mix(vec3(0.010,0.012,0.022), vec3(0.045,0.060,0.115), smoothstep(-0.6,0.15,h));
  col = mix(col, vec3(0.16,0.17,0.23), smoothstep(0.1,0.95,h));
  float s = rough*rough*1.1 + rough*0.18;
  col += C0*boxLight(d,B0c,B0u,vec2(0.52,0.36),s);
  col += C1*boxLight(d,B1c,B1u,vec2(0.13,0.62),s);
  col += C2*boxLight(d,B2c,B2u,vec2(0.34,0.30),s);
  col += C3*boxLight(d,B3c,B3u,vec2(0.85,0.12),s);
  col += C4*boxLight(d,B4c,B4u,vec2(0.28,0.28),s);
  col += C5*boxLight(d,B5c,B5u,vec2(0.30,0.60),s);
  return col;
}
vec3 irrStudio(vec3 n){
  vec3 col = mix(vec3(0.025,0.028,0.05), vec3(0.12,0.13,0.19), n.y*0.5+0.5);
  col += C0*0.19*max(0.0,dot(n,B0c)*0.8+0.2);
  col += C1*0.085*max(0.0,dot(n,B1c)*0.8+0.2);
  col += C2*0.10*max(0.0,dot(n,B2c)*0.8+0.2);
  col += C3*0.085*max(0.0,dot(n,B3c)*0.8+0.2);
  col += C4*0.07*max(0.0,dot(n,B4c)*0.8+0.2);
  col += C5*0.045*max(0.0,dot(n,B5c)*0.8+0.2);
  return col;
}
vec3 skyColor(vec3 d, float rough){
  float h = d.y;
  float up = pow(clamp(h,0.0,1.0), 0.42);
  vec3 col = mix(uSkyHor, uSkyZen, up);
  float sd = max(dot(d, uSunLocal), 0.0);
  col += uSkyGlow * (pow(sd, 6.0)*0.35 + pow(sd, 60.0)*0.7*(1.0-rough)) * (1.0 - 0.6*up);
  col = mix(col, uSkyGround, 1.0 - smoothstep(-0.06 - rough*0.4, 0.02 + rough*0.4, h));
  return col;
}
vec3 irrSky(vec3 n){
  vec3 up = mix(uSkyHor, uSkyZen, 0.65);
  vec3 col = mix(uSkyGround*1.1, up, n.y*0.5+0.5);
  col += uSkyGlow * 0.10 * max(dot(n, uSunLocal), 0.0);
  return col;
}
vec3 envSpace(vec3 d, float rough){
  vec3 col = mix(vec3(0.004,0.010,0.045), vec3(0.015,0.040,0.150), smoothstep(-0.8,0.9,d.y));
  // soft clouds of colour from a few interfering waves (noise here dominated shader compile time)
  vec3 a = d*2.6 + vec3(3.1);
  a += sin(a.yzx*1.7 + vec3(0.4,2.1,4.3))*0.9;
  float n = 0.5 + 0.19*(sin(a.x*1.3 + a.y) + sin(a.z*1.7 - a.x*0.6) + sin(a.y*2.1 + a.z*1.1)*0.6);
  float n2 = 0.5 + 0.19*(sin(a.z*2.3 + a.x*1.4) + sin(a.y*2.9 - a.z*0.8) + sin(a.x*3.1 - a.y*1.3)*0.6);
  col += vec3(0.05,0.03,0.16)*smoothstep(0.45,0.85,n) + vec3(0.0,0.07,0.11)*smoothstep(0.5,0.9,n2);
  float s = rough*rough*1.1 + rough*0.2;
  col += vec3(1.0,0.82,0.55)*3.0*boxLight(d,B0c,B0u,vec2(0.3,0.22),s);
  col += vec3(0.30,0.55,1.0)*1.7*boxLight(d,B1c,B1u,vec2(0.10,0.5),s);
  col += vec3(0.10,0.80,0.85)*0.9*boxLight(d,B3c,B3u,vec2(0.7,0.08),s);
  col += vec3(1.0,0.45,0.2)*0.8*boxLight(d,B4c,B4u,vec2(0.2,0.2),s);
  return col;
}
vec3 irrSpace(vec3 n){
  return vec3(0.012,0.025,0.085) + vec3(1.0,0.82,0.55)*0.16*max(0.0,dot(n,B0c)) + vec3(0.30,0.55,1.0)*0.07*max(0.0,dot(n,B1c)*0.8+0.2);
}
vec3 envAt(vec3 dW, float rough){
  vec3 d = uEnvRot[uDomain]*dW;
  vec3 w = uEnvW[uDomain];
  vec3 c = vec3(0.0);
  if (w.x > 0.001) c += w.x*envStudio(d, rough);
  if (w.y > 0.001) c += w.y*skyColor(d, rough);
  if (w.z > 0.001) c += w.z*envSpace(d, rough);
  return c;
}
vec3 irrAt(vec3 nW){
  vec3 d = uEnvRot[uDomain]*nW;
  vec3 w = uEnvW[uDomain];
  vec3 c = vec3(0.0);
  if (w.x > 0.001) c += w.x*irrStudio(d);
  if (w.y > 0.001) c += w.y*irrSky(d);
  if (w.z > 0.001) c += w.z*irrSpace(d);
  return c;
}

// ------------------------------------------------------------ BRDF
float D_ggx(float NoH, float a){ float a2=a*a; float f=(NoH*a2-NoH)*NoH+1.0; return a2/(PI*f*f+1e-7); }
float V_smith(float NoV, float NoL, float a){
  float a2=a*a;
  float gv = NoL*sqrt(NoV*NoV*(1.0-a2)+a2);
  float gl = NoV*sqrt(NoL*NoL*(1.0-a2)+a2);
  return 0.5/(gv+gl+1e-5);
}
float D_aniso(float NoH, float ToH, float BoH, float at, float ab){
  float d = sq(ToH/at) + sq(BoH/ab) + NoH*NoH;
  return 1.0/(PI*at*ab*d*d + 1e-7);
}
vec3 F_schlick(vec3 f0, float u){ return f0 + (1.0-f0)*pow5(1.0-u); }
vec3 envBRDF(vec3 f0, float rough, float NoV){
  vec4 c0 = vec4(-1.0,-0.0275,-0.572,0.022), c1 = vec4(1.0,0.0425,1.04,-0.04);
  vec4 r = rough*c0 + c1;
  float a004 = min(r.x*r.x, exp2(-9.28*NoV))*r.x + r.y;
  vec2 ab = vec2(-1.04,1.04)*a004 + r.zw;
  return f0*ab.x + ab.y;
}

float shadowAt(vec3 wp, vec3 N){
  vec4 sc = uShadowMat*vec4(wp + N*uShadowInfo.y, 1.0);
  vec3 c = sc.xyz/sc.w*0.5+0.5;
  if (c.x <= 0.0 || c.x >= 1.0 || c.y <= 0.0 || c.y >= 1.0 || c.z >= 1.0) return 1.0;
  float a = hash12(gl_FragCoord.xy + uJit.xy*97.0)*6.2831;
  vec2 r = vec2(cos(a), sin(a))*uShadowInfo.x*1.4;
  vec2 z = vec2(0.0);
  float s = textureGrad(uShadowMap, vec3(c.xy + r, c.z), z, z) + textureGrad(uShadowMap, vec3(c.xy - r, c.z), z, z)
          + textureGrad(uShadowMap, vec3(c.xy + vec2(-r.y, r.x), c.z), z, z) + textureGrad(uShadowMap, vec3(c.xy - vec2(-r.y, r.x), c.z), z, z);
  return mix(1.0, s*0.25, uShadowInfo.z);
}

// Standard lit surface. T = grain direction (world), aniso 0..1.
struct Surf { vec3 albedo; vec3 f0; float rough; float metal; vec3 N; vec3 Ng; vec3 T; float aniso; float coat; vec3 emit; float occ; };

float gaussFrom(float u){ // inverse-CDF style gaussian from a uniform value
  u = clamp(u, 0.002, 0.998);
  float x = 2.0*u - 1.0;
  float l = log(1.0 - x*x);
  float a = 0.147;
  float t = 2.0/(PI*a) + l*0.5;
  return sign(x)*sqrt(sqrt(t*t - l/a) - t)*1.41421356;
}

void shadeSurf(Surf s, vec3 wp, out vec3 direct, out vec3 ambient){
  vec3 V = normalize(cameraPosition - wp);
  vec3 N = s.N;
  float NoV = clamp(dot(N,V), 0.02, 1.0);
  vec3 L = uKeyDir[uDomain];
  vec3 H = normalize(V+L);
  float NoL = clamp(dot(N,L), 0.0, 1.0);
  float NoH = clamp(dot(N,H), 0.0, 1.0);
  float VoH = clamp(dot(V,H), 0.0, 1.0);
  float sh = NoL > 0.0 || s.coat > 0.0 ? shadowAt(wp, s.Ng) : 0.0;
  float geo = smoothstep(-0.05, 0.12, dot(s.Ng, L));
  sh *= geo;
  float a = max(s.rough*s.rough, 0.002);
  vec3 F = F_schlick(s.f0, VoH);
  vec3 spec;
  vec3 T = s.T, B = vec3(0.0);
  if (s.aniso > 0.01) {
    T = normalize(T - N*dot(N,T));
    B = cross(N,T);
    float at = max(a*(1.0 - 0.75*s.aniso), 0.004);
    float ab = clamp(a + s.aniso*0.32, 0.004, 1.0);
    spec = F * D_aniso(NoH, dot(T,H), dot(B,H), at, ab) * V_smith(NoV, NoL, sqrt(at*ab));
  } else spec = F * D_ggx(NoH, a) * V_smith(NoV, NoL, a);
  vec3 kd = (1.0 - s.metal) * s.albedo;
  direct = (kd/PI*(1.0-F) + spec) * uKeyColor[uDomain] * NoL * sh + s.emit;

  // small warm light from the citrine sun
  vec3 gp = uGlowPos[uDomain] - wp;
  float gd = length(gp);
  if (uGlowRange[uDomain] > 0.0) {
    vec3 gl = gp/max(gd,1e-5);
    float att = 1.0/(1.0 + sq(gd/uGlowRange[uDomain]*2.2));
    att *= sstepr(1.0, 0.35, gd/(uGlowRange[uDomain]*2.0));
    float gnl = max(dot(N,gl),0.0);
    vec3 gh = normalize(V+gl);
    direct += (kd/PI + F_schlick(s.f0, clamp(dot(V,gh),0.0,1.0))*D_ggx(clamp(dot(N,gh),0.0,1.0), max(a,0.08))*0.25) * uGlowCol[uDomain]*gnl*att;
  }

  // image based light
  vec3 Nr = N; float er = s.rough;
  if (s.aniso > 0.01) {
    if (uAccum > 0.5) {
      float u = fract(hash12(gl_FragCoord.xy) + uJit.z);
      float spread = clamp(a + s.aniso*0.22, 0.0, 0.6);
      Nr = normalize(N + B*gaussFrom(u)*spread*0.55);
      er = s.rough*0.6;
    } else {
      vec3 bt = cross(B, V);
      Nr = normalize(mix(N, normalize(cross(bt, B)), s.aniso*0.55));
      er = mix(s.rough, 0.45, s.aniso*0.6);
    }
  }
  vec3 R = reflect(-V, Nr);
  float horizon = clamp(1.0 + 1.3*dot(R, s.Ng), 0.0, 1.0);
  // one call site for the environment (mirror direction, then the lacquer coat): compiles far faster
  vec3 e0 = vec3(0.0), e1 = vec3(0.0);
  vec3 Rc = reflect(-V, s.Ng);
  int looks = (s.coat > 0.0 ? 2 : 1) + uZero;
  for (int i = 0; i < looks; i++) {
    vec3 e = envAt(i == 0 ? R : Rc, i == 0 ? er : 0.03);
    if (i == 0) e0 = e; else e1 = e;
  }
  vec3 eSpec = e0 * envBRDF(s.f0, s.rough, NoV) * horizon*horizon;
  vec3 eDiff = irrAt(N) * kd;
  ambient = (eSpec + eDiff) * s.occ;
  if (s.coat > 0.0) {
    float NgV = clamp(dot(s.Ng,V),0.02,1.0);
    float Fc = 0.04 + 0.96*pow5(1.0-NgV);
    ambient = ambient*(1.0 - Fc*s.coat) + e1*Fc*s.coat*s.occ;
    float cH = clamp(dot(s.Ng,H),0.0,1.0);
    direct += uKeyColor[uDomain]*sh*clamp(dot(s.Ng,L),0.0,1.0)*D_ggx(cH, 0.01)*0.25*(0.04+0.96*pow5(1.0-VoH))*s.coat;
  }
}

vec3 applyFog(vec3 c, vec3 wp){
  if (uFog.a <= 0.0) return c;
  float d = length(cameraPosition - wp);
  float f = 1.0 - exp(-d*uFog.a);
  return mix(c, uFog.rgb, f);
}
`;

export const VERT = /* glsl */ `
precision highp float;
in float finish;
out vec3 vW;
out vec3 vN;
out vec3 vObj;
out vec3 vObjN;
out float vFin;
out vec3 vM0, vM1, vM2;
out vec3 vSeed;
out vec3 vTint;
uniform float uWorldTime, uFilmTime;
#ifdef VHOOK
VHOOK
#endif
void main(){
  vec3 pos = position;
  vec3 nrm = normal;
  #ifdef VHOOK
  vhook(pos, nrm);
  #endif
  mat4 M = modelMatrix;
  vSeed = vec3(0.37, 0.61, 0.83);
  vTint = vec3(1.0);
  #ifdef USE_INSTANCING
  M = modelMatrix * instanceMatrix;
  vSeed = fract(vec3(instanceMatrix[3].x*0.173 + instanceMatrix[3].z*0.911, instanceMatrix[3].z*0.317 + instanceMatrix[3].y*0.73, instanceMatrix[3].x*0.593 + 0.11*float(gl_InstanceID)));
  #endif
  #ifdef USE_INSTANCING_COLOR
  vTint = instanceColor;
  vSeed = fract(instanceColor*vec3(97.31, 61.17, 43.73) + vec3(0.13, 0.71, 0.37));   // stays put when instances move
  #endif
  vec4 wp = M * vec4(pos, 1.0);
  vW = wp.xyz;
  mat3 m3 = mat3(M);
  vM0 = normalize(m3[0]); vM1 = normalize(m3[1]); vM2 = normalize(m3[2]);
  vN = normalize(m3 * (nrm / vec3(dot(m3[0],m3[0]), dot(m3[1],m3[1]), dot(m3[2],m3[2]))));
  vObj = pos;
  vObjN = nrm;
  vFin = finish;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const FRAG_HEAD = /* glsl */ `
${COMMON}
in vec3 vW;
in vec3 vN;
in vec3 vObj;
in vec3 vObjN;
in float vFin;
in vec3 vM0, vM1, vM2;
in vec3 vSeed;
in vec3 vTint;
layout(location = 0) out highp vec4 oColor;
layout(location = 1) out highp vec4 oAmbient;
layout(location = 2) out highp vec4 oNormalDepth;
vec3 toW(vec3 o){ return vM0*o.x + vM1*o.y + vM2*o.z; }
vec3 toObj(vec3 w){ return vec3(dot(vM0,w), dot(vM1,w), dot(vM2,w)); }
uniform float uHi;
void writeOut(vec3 direct, vec3 ambient, vec3 Nw){
  direct = max(direct, vec3(0.0)); ambient = max(ambient, vec3(0.0));
  if (uFog.a > 0.0) {
    float f = 1.0 - exp(-length(cameraPosition - vW)*uFog.a);
    direct = mix(direct, uFog.rgb, f);
    ambient *= 1.0 - f;
  }
  if (uDomain == 3 && uSpotAmt > 0.0) {
    float k = 1.0 - uSpotAmt*smoothstep(uSpot.w, uSpot.w*1.35, length(vW - uSpot.xyz));
    direct *= k*k; ambient *= k*k;
  }
  if (uHi > 0.0) {
    // explore mode: a faint ice-blue light along the chain of wheels
    float rim = 1.0 - abs(dot(normalize(Nw), normalize(cameraPosition - vW)));
    float g = dot(direct + ambient, vec3(0.2126, 0.7152, 0.0722));
    direct = mix(direct, vec3(0.05, 0.50, 0.85)*(0.35 + g), clamp(uHi, 0.0, 0.75)); ambient *= 1.0 - clamp(uHi, 0.0, 0.75);
    direct += uHi*vec3(0.25, 0.80, 1.0)*(0.15 + 1.2*rim*rim);
  }
  oColor = vec4(min(direct, vec3(48.0)), 1.0);
  oAmbient = vec4(min(ambient, vec3(48.0)), 1.0);
  vec3 nv = normalize(mat3(viewMatrix)*Nw);
  oNormalDepth = vec4(nv, -(viewMatrix*vec4(vW,1.0)).z);
}
vec3 faceN(){ return normalize(gl_FrontFacing ? vN : -vN); }
`;

// ------------------------------------------------------------ metal with watchmaking finishes
// uPat: 0 polished, 1 sunray, 2 Geneva stripes, 3 perlage, 4 snailing (circular grain), 5 straight grain,
//       6 cast / lacquer, 7 turned rings
export const FRAG_METAL = /* glsl */ `
uniform vec3 uColor;
uniform float uRough;
uniform int uPat;
uniform vec4 uPatArg;   // scale, angle, strength, side grain
uniform float uCoat;
uniform float uWear;
void main(){
  vec3 Ng = faceN();
  vec3 p = vObj;
  vec3 nO = normalize(vObjN);
  Surf s;
  s.albedo = uColor; s.f0 = uColor; s.metal = 1.0; s.rough = uRough; s.N = Ng; s.Ng = Ng;
  s.T = vM0; s.aniso = 0.0; s.coat = uCoat; s.emit = vec3(0.0); s.occ = 1.0;
  float fin = floor(vFin + 0.5);
  vec2 q = p.xz;
  vec3 tilt = vec3(0.0);
  float scale = uPatArg.x;
  if (fin == 1.0) {            // mirror polished bevel
    s.rough = 0.055; s.f0 = mix(uColor, vec3(1.0), 0.06);
  } else if (fin == 2.0) {     // flanks: straight grain
    vec3 t = normalize(cross(nO, vec3(0.0,1.0,0.0)) + vec3(1e-4,0.0,0.0));
    s.T = toW(t); s.aniso = 0.55*uPatArg.w; s.rough = max(uRough, 0.22);
  } else if (fin == 3.0) {     // recess / slot
    s.rough = 0.38; s.f0 = uColor*0.55; s.occ = 0.55;
  } else if (abs(nO.y) > 0.7 && uPat > 0) {
    if (uPat == 1) {                       // sunray brushing
      vec2 r = normalize(q + 1e-6);
      s.T = toW(vec3(r.x, 0.0, r.y)); s.aniso = 0.82*uPatArg.z; s.rough = uRough;
      float ang = atan(q.y, q.x)*220.0;
      s.rough += 0.05*(vnoise(vec3(ang, 0.3, 0.0))-0.5)*aaFade(ang);
    } else if (uPat == 2) {                // Cotes de Geneve
      float ca = cos(uPatArg.y), sa = sin(uPatArg.y);
      vec2 r = vec2(ca*q.x + sa*q.y, -sa*q.x + ca*q.y);
      float st = r.y/scale;
      float f = fract(st) - 0.5;
      float arc = f*1.15;
      vec2 tl = vec2(cos(arc), sin(arc));
      vec2 tw = vec2(ca*tl.x - sa*tl.y, sa*tl.x + ca*tl.y);
      s.T = toW(vec3(tw.x, 0.0, tw.y)); s.aniso = 0.72*uPatArg.z;
      vec2 across = vec2(-sa, ca);
      tilt = vec3(across.x, 0.0, across.y)*(f*0.34 + 0.02);
      float edge = smoothstep(0.44, 0.5, abs(f));
      tilt += vec3(across.x, 0.0, across.y)*(-sign(f)*edge*0.10);
      float rc = length(vec2(fract(r.x/scale*0.9) - 0.5, f*0.8 - 1.2))*90.0;
      float gr = (vnoise(vec3(rc, floor(st)*3.1, r.x*1.7/scale))-0.5)*aaFade(rc);
      s.rough = uRough + 0.10*gr;
      s.f0 *= 1.0 + 0.10*gr - 0.10*edge;
    } else if (uPat == 3) {                // perlage: overlapping pearls
      vec2 g = q/scale;
      vec2 cell = vec2(0.72, 0.66);
      vec2 best = vec2(0.0); float bestKey = -1e9; float bestD = 1.0;
      float row0 = floor(g.y/cell.y);
      for (int j = -1; j <= 1+uZero; j++) {
        float row = row0 + float(j);
        float off = mod(row, 2.0)*cell.x*0.5;
        float col0 = floor((g.x - off)/cell.x);
        for (int i = -1; i <= 1+uZero; i++) {
          float col = col0 + float(i);
          vec2 c = vec2((col+0.5)*cell.x + off, (row+0.5)*cell.y);
          c += (hash22(vec2(col,row)) - 0.5)*0.05;
          vec2 d = g - c; float dd = length(d);
          float key = row*1000.0 + col;
          if (dd < 0.56 && key > bestKey) { bestKey = key; best = d; bestD = dd; }
        }
      }
      if (bestKey > -1e8) {
        vec2 rd = best/max(bestD,1e-5);
        s.T = toW(vec3(-rd.y, 0.0, rd.x)); s.aniso = 0.78*uPatArg.z;
        float rings = bestD*95.0;
        float rr = sin(rings)*aaFade(rings);
        tilt = vec3(rd.x,0.0,rd.y)*(0.11*bestD/0.56 - 0.045 + 0.025*rr);
        float rim = smoothstep(0.50, 0.56, bestD);
        s.rough = uRough + 0.05*rr + 0.1*rim;
        s.f0 *= 1.0 - 0.18*rim + 0.06*rr;
      }
    } else if (uPat == 4 || uPat == 7) {   // snailing / turned
      float rr = length(q);
      vec2 r = q/max(rr,1e-5);
      s.T = toW(vec3(-r.y, 0.0, r.x)); s.aniso = 0.8*uPatArg.z;
      float k = rr/scale;
      float w = (vnoise(vec3(k*42.0, 2.0, 0.0))-0.5)*aaFade(k*42.0);
      s.rough = uRough + 0.12*w;
      s.f0 *= 1.0 + 0.10*w;
      if (uPat == 4) { float sn = fract(atan(q.y,q.x)/6.2831*1.0 + k*0.55); tilt = vec3(r.x,0.0,r.y)*(sn-0.5)*0.05; }
    } else if (uPat == 5) {                // straight grain on faces
      float ca = cos(uPatArg.y), sa = sin(uPatArg.y);
      s.T = toW(vec3(ca, 0.0, sa)); s.aniso = 0.75*uPatArg.z;
      float k = (-sa*q.x + ca*q.y)/scale*60.0;
      s.rough = uRough + 0.12*(vnoise(vec3(k, 1.0, 0.0))-0.5)*aaFade(k);
    } else if (uPat == 6) {                // cast, then painted or patinated
      float n = fbm3(p/scale*3.0);
      s.rough = uRough + 0.18*(n-0.5);
      tilt = (hash33(floor(p/scale*40.0))-0.5)*0.10*aaFade(length(p)/scale*40.0);
      s.f0 *= 0.88 + 0.24*n;
    }
  }
  if (uWear > 0.0) {                       // faint scratches and dust on the polish
    float sc = vnoise(vec3(p.x*uWear*38.0 + p.z*uWear*7.0, p.z*uWear*2.2, p.y*uWear*3.0));
    s.rough += smoothstep(0.82, 0.95, sc)*0.10*aaFade(p.x*uWear*38.0);
    float m = fbm3(p*uWear*1.3);
    s.rough *= 0.85 + 0.3*m;
  }
  vec3 tw = toW(tilt);
  tw -= Ng*dot(tw,Ng);
  s.N = normalize(Ng + tw);
  vec3 tint = vTint;
  s.f0 *= tint; s.albedo = s.f0;
  vec3 d, a;
  shadeSurf(s, vW, d, a);
  writeOut(d, a, s.N);
}
`;

// ------------------------------------------------------------ heat blued steel (thin film LUT)
export const FRAG_BLUED = /* glsl */ `
uniform vec3 uFilm[16];
uniform float uRough;
vec3 film(float c){
  float x = clamp(c, 0.0, 1.0)*15.0;
  int i = int(floor(x)); int j = min(i+1, 15);
  return mix(uFilm[i], uFilm[j], fract(x));
}
void main(){
  vec3 Ng = faceN();
  vec3 V = normalize(cameraPosition - vW);
  float NoV = clamp(dot(Ng,V),0.0,1.0);
  vec3 f = film(NoV*0.92+0.08);
  float fin = floor(vFin+0.5);
  Surf s;
  s.f0 = f*vTint; s.albedo = s.f0; s.metal = 1.0; s.rough = fin == 3.0 ? 0.35 : uRough;
  s.N = Ng; s.Ng = Ng; s.T = vM0; s.aniso = 0.0; s.coat = 0.0; s.emit = vec3(0.0); s.occ = fin == 3.0 ? 0.5 : 1.0;
  float n = vnoise(vObj*60.0);
  s.rough *= 0.8 + 0.4*n;
  vec3 d, a; shadeSurf(s, vW, d, a);
  // grazing angles stay saturated: the oxide colours the whole reflection
  writeOut(d, a, s.N);
}
`;

// ------------------------------------------------------------ ruby bearings and pallet stones
export const FRAG_RUBY = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uDeep;
uniform float uGlow;
void main(){
  vec3 N = faceN();
  vec3 V = normalize(cameraPosition - vW);
  float NoV = clamp(dot(N,V),0.0,1.0);
  float F = 0.077 + 0.923*pow5(1.0-NoV);
  vec3 L = uKeyDir[uDomain];
  vec3 H = normalize(V+L);
  float sh = shadowAt(vW, N);
  vec3 R = reflect(-V,N);
  vec3 refl = envAt(R, 0.02)*F;
  vec3 T = refract(-V, N, 1.0/1.77);
  vec3 up = toW(vec3(0.0,1.0,0.0));
  vec3 Tb = reflect(T, up);                       // bounce off the seat under the stone
  vec3 trans = envAt(Tb, 0.12)*0.55 + irrAt(-N)*0.5 + irrAt(up)*0.35;
  float caust = pow(max(dot(Tb, L),0.0), 3.0);    // light focused through to the far side
  float body = 0.30 + 0.70*max(dot(N,L)*0.5+0.5, 0.0);
  float depth = pow(1.0 - NoV, 1.5);
  vec3 deep = uColor*mix(vec3(1.0), uDeep, depth);
  vec3 glow = deep*(trans*1.1 + uKeyColor[uDomain]*(0.075*body*(0.45+0.55*sh) + caust*0.32*sh));
  vec3 fl = hash33(floor(vObj*38.0));
  vec3 fn = normalize(N + (fl-0.5)*0.9);
  float spark = pow(max(dot(reflect(-V,fn), L),0.0), 90.0)*step(0.93, fl.x)*sh;
  vec3 d = glow*(1.0-F)*uGlow + uColor*spark*5.0 + vec3(D_ggx(clamp(dot(N,H),0.0,1.0), 0.012))*uKeyColor[uDomain]*0.02*sh*clamp(dot(N,L),0.0,1.0);
  writeOut(d, refl, N);
}
`;

// ------------------------------------------------------------ gem spheres (traced through)
// uGem: 0 hematite 1 pearl 2 lapis 3 moonstone 4 carnelian 5 agate 6 smoky quartz 7 aquamarine
//       8 sapphire 9 citrine 10 malachite
export const FRAG_GEM = /* glsl */ `
uniform int uGem;
uniform float uSpin;
vec3 rotY(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z); }
void main(){
  vec3 N = faceN();
  vec3 V = normalize(cameraPosition - vW);
  float NoV = clamp(dot(N,V),0.0,1.0);
  vec3 L = uKeyDir[uDomain];
  vec3 H = normalize(V+L);
  float sh = shadowAt(vW, N);
  float NoL = clamp(dot(N,L),0.0,1.0);
  vec3 p = rotY(normalize(vObj), uSpin);
  vec3 vo = toObj(V);
  vec3 no = normalize(vObj);
  vec3 R = reflect(-V,N);
  vec3 eR = vec3(0.0);
  if (!(uGem == 0 || uGem == 2 || uGem == 5 || uGem == 10)) eR = envAt(R, uGem == 1 ? 0.08 : 0.015);
  if (uGem == 0 || uGem == 2 || uGem == 5 || uGem == 10) {
    Surf s; s.N=N; s.Ng=N; s.T=vM0; s.aniso=0.0; s.emit=vec3(0.0); s.occ=1.0; s.coat=0.0; s.metal=0.0; s.f0=vec3(0.05); s.rough=0.12; s.albedo=vec3(0.2);
    if (uGem == 0) {            // hematite: dark mirror, faint banding
      float n = fbm5(p*5.0);
      s.metal = 1.0; s.f0 = mix(vec3(0.23,0.22,0.23), vec3(0.36,0.30,0.30), smoothstep(0.45,0.75,n)); s.albedo=s.f0;
      s.rough = 0.07 + 0.12*smoothstep(0.55,0.8,fbm3(p*13.0));
    } else if (uGem == 2) {     // lapis lazuli with pyrite and calcite
      float n = fbm5(p*3.2); float m = fbm5(p*7.0+4.0);
      vec3 c = mix(vec3(0.004,0.016,0.17), vec3(0.02,0.08,0.52), smoothstep(0.35,0.7,n));
      c = mix(c, vec3(0.42,0.45,0.58), smoothstep(0.66,0.8,m)*0.8);
      s.albedo = c; s.coat = 1.0; s.rough = 0.3;
      vec3 cell = floor(p*38.0); vec3 h = hash33(cell);
      float py = step(0.955, h.x)*sstepr(0.55, 0.25,length(fract(p*38.0)-0.5));
      s.f0 = mix(vec3(0.04), vec3(0.95,0.72,0.28), py); s.metal = py; s.albedo = mix(s.albedo, s.f0, py); s.rough = mix(s.rough, 0.2, py);
    } else if (uGem == 5) {     // banded agate (Jupiter)
      float w = fbm3(p*3.0)*0.55 + fbm3(p*9.0)*0.14;
      float y = p.y*4.6 + w*2.1;
      float b = vnoise(vec3(y*2.2, 0.0, 0.0)); float b2 = vnoise(vec3(y*6.5, 3.0, 0.0));
      vec3 c = mix(vec3(0.32,0.09,0.028), vec3(0.80,0.50,0.22), smoothstep(0.3,0.7,b));
      c = mix(c, vec3(0.90,0.80,0.62), smoothstep(0.58,0.8,b2));
      c = mix(c, vec3(0.50,0.17,0.05), smoothstep(0.62,0.8,vnoise(vec3(y*3.7,7.0,0.0))));
      float spot = sstepr(0.23, 0.12,length((p - normalize(vec3(0.62,-0.36,0.69)))*vec3(1.0,1.7,1.0)));
      c = mix(c, vec3(0.62,0.10,0.04), spot);
      s.albedo = c*0.9; s.coat = 1.0; s.rough = 0.35;
    } else {                    // malachite
      vec3 c1 = normalize(vec3(0.5,0.3,0.8)), c2 = normalize(vec3(-0.8,0.1,0.3)), c3 = normalize(vec3(0.1,-0.9,-0.4));
      float d = min(min(distance(p,c1), distance(p,c2)*1.2), distance(p,c3)*0.9);
      float band = sin(d*34.0 + fbm3(p*4.0)*5.0)*0.5+0.5;
      s.albedo = mix(vec3(0.004,0.11,0.065), vec3(0.06,0.50,0.30), smoothstep(0.25,0.8,band));
      s.coat = 1.0; s.rough = 0.3;
    }
    vec3 d, a; shadeSurf(s, vW, d, a);
    writeOut(d, a, N);
    return;
  }
  if (uGem == 1) {              // pearl: a warm body, soft deep lustre, only a breath of orient
    float F = 0.045 + 0.955*pow5(1.0-NoV);
    float t = (1.0-NoV)*1.8 + fbm3(p*7.0)*0.5;
    vec3 irid = 0.5 + 0.5*cos(6.2831*(t + vec3(0.0,0.33,0.67)));
    vec3 body = vec3(0.96,0.86,0.73)*mix(vec3(1.0), irid, 0.12)*(0.93 + 0.14*fbm3(p*23.0));
    float wrap = clamp((dot(N,L)+0.6)/1.6, 0.0, 1.0);
    vec3 d = body*uKeyColor[uDomain]*wrap*wrap*(0.4+0.6*sh)*0.34 + vec3(D_ggx(clamp(dot(N,H),0.0,1.0),0.05))*uKeyColor[uDomain]*0.016*sh;
    vec3 lustre = envStudio(uEnvRot[uDomain]*R, 0.3);
    vec3 a = body*(irrAt(N)*1.3 + vec3(0.16,0.09,0.06)*(1.0 - 0.6*NoV)) + (eR + lustre*0.6)*mix(vec3(1.0),irid,0.3)*(F*1.5 + 0.14);
    writeOut(d, a, N);
    return;
  }
  // transparent stones: refract in, cross the sphere, refract out
  float ior = uGem == 8 ? 1.77 : uGem == 7 ? 1.575 : uGem == 3 ? 1.52 : 1.54;
  vec3 absorb; vec3 body;
  if (uGem == 3) { absorb = vec3(0.35,0.30,0.22); body = vec3(0.55,0.60,0.66); }
  else if (uGem == 4) { absorb = vec3(0.16,1.25,2.9); body = vec3(0.85,0.16,0.015); }
  else if (uGem == 6) { absorb = vec3(0.45,0.85,1.5); body = vec3(0.35,0.17,0.07); }
  else if (uGem == 7) { absorb = vec3(1.15,0.12,0.07); body = vec3(0.16,0.72,0.74); }
  else if (uGem == 8) { absorb = vec3(2.4,1.15,0.10); body = vec3(0.02,0.17,1.0); }
  else { absorb = vec3(0.04,0.28,2.2); body = vec3(1.0,0.62,0.03); }
  float F = sq((ior-1.0)/(ior+1.0)); F = F + (1.0-F)*pow5(1.0-NoV);
  vec3 rd = refract(-normalize(vo), no, 1.0/ior);
  float len = max(-2.0*dot(no, rd), 0.0);
  vec3 q = no + rd*len;
  vec3 t2 = refract(rd, -q, ior);
  float len2 = 0.0;
  if (dot(t2,t2) < 0.5) {
    vec3 r1 = reflect(rd, -q); len2 = max(-2.0*dot(q, r1), 0.0); q = q + r1*len2; t2 = refract(r1, -q, ior);
    if (dot(t2,t2) < 0.5) t2 = r1;
  }
  vec3 through = exp(-absorb*(len+len2)*0.9);
  float incl = 0.0, bands = 0.0;
  for (int i = 1; i <= 4+uZero; i++) {
    vec3 sp = rotY(no + rd*len*(float(i)/5.0), uSpin);
    incl += smoothstep(0.66,0.86,fbm3(sp*vec3(5.0,11.0,5.0) + float(uGem)*3.0));
    bands += vnoise(vec3(dot(sp, vec3(0.4,0.9,0.2))*9.0 + fbm3(sp*2.0)*2.0, 0.0, 0.0));
  }
  incl *= 0.25; bands *= 0.25;
  vec3 back = envAt(toW(normalize(t2)), 0.06);
  vec3 lightIn = uKeyColor[uDomain]*(0.075 + 0.075*sh);
  float caust = pow(max(dot(toW(normalize(rd)), -L)*0.5+0.5, 0.0), 5.0);
  vec3 inner = through*(back*1.25 + irrAt(-N)*0.9 + lightIn*(0.55 + 1.6*caust*sh));
  inner += body*lightIn*0.35;
  if (uGem == 4) inner *= 0.75 + 0.55*smoothstep(0.35,0.65,bands);
  if (uGem == 6 || uGem == 7 || uGem == 8) inner += body*incl*lightIn*1.4;
  if (uGem == 3) {              // moonstone adularescence: a floating blue sheen
    vec3 ax = toW(normalize(vec3(0.25,0.9,0.35)));
    float sheen = pow(max(dot(H, ax),0.0), 5.0)*0.8 + pow(max(dot(reflect(-V,ax), L),0.0), 3.0)*0.5;
    inner = mix(inner, body*(irrAt(N)*1.3 + lightIn*NoL), 0.28)*(0.75 + 0.9*incl) + vec3(0.16,0.42,1.0)*sheen*(0.5+2.0*incl)*uKeyColor[uDomain]*0.30;
  }
  vec3 emit = vec3(0.0);
  if (uGem != 9) {              // light gathered by the far side of the stone, in the stone's own colour
    vec3 lo = toObj(L);
    float focus = pow(max(dot(no, normalize(-lo + vec3(0.0,0.25,0.0)))*0.5 + 0.5, 0.0), 9.0);
    float silk = 0.0;
    for (int i = 0; i < 3+uZero; i++) {
      vec3 qq = no + rd*len*(0.3 + 0.22*float(i));
      silk += pow(1.0 - abs(2.0*vnoise(qq*vec3(3.0,9.0,5.0) + float(uGem)) - 1.0), 12.0)*vnoise(qq*14.0);
    }
    emit += body*uKeyColor[uDomain]*(focus*0.20 + silk*0.07)*(0.4 + 0.6*sh);
    emit += envStudio(uEnvRot[uDomain]*R, 0.015)*F*0.9;
  }
  if (uGem == 9) {              // the citrine sun glows from within: veins of fire at depth
    vec3 fire = vec3(0.0);
    for (int i = 0; i < 4+uZero; i++) {
      float d = len*(0.12 + 0.2*float(i));
      vec3 qq = (no + rd*d)*(2.4 + 0.7*float(i)) + float(i)*7.3;
      qq += 0.8*vec3(vnoise(qq*1.9), vnoise(qq*1.9+11.0), vnoise(qq*1.9+23.0));
      float vein = pow(1.0 - abs(2.0*fbm3(qq) - 1.0), 7.0);
      float fl = pow(vnoise(qq*5.5), 6.0)*5.0;
      fire += mix(vec3(1.0,0.26,0.0), vec3(1.0,0.80,0.14), vnoise(qq*0.8+3.0))*(vein*0.55 + vein*fl)*(1.0 - 0.15*float(i));
    }
    float swirl = fbm3((no + rd*len*0.45)*3.0);
    float core = pow(NoV, 2.2);
    emit = vec3(1.0,0.40,0.012)*(0.24 + 0.85*core)*(0.55 + 0.9*swirl) + fire*(0.4 + 0.8*NoV)
         + vec3(1.0,0.86,0.46)*pow(NoV,14.0)*1.7 + vec3(1.0,0.45,0.02)*pow(1.0-NoV, 3.0)*0.9;
    inner *= 0.4;
  }
  vec3 spec = vec3(D_ggx(clamp(dot(N,H),0.0,1.0), 0.015))*uKeyColor[uDomain]*0.015*NoL*sh;
  writeOut(inner*(1.0-F) + spec*(uGem == 9 ? 6.0 : 1.0) + emit, eR*F*(uGem == 9 ? 4.0 : 1.2), N);
}
`;

export const FRAG_VELVET = /* glsl */ `
uniform vec3 uColor, uSheen;
uniform float uScale;
void main(){
  vec3 Ng = faceN();
  vec3 p = vObj*uScale;
  float weave = vnoise(p*14.0)*aaFade(p.x*14.0);
  float clump = fbm3(p*0.55);
  float fold = sin(p.x*0.55 + p.z*0.31 + 2.6*fbm3(p*0.11));
  vec3 N = normalize(Ng + toW((hash33(floor(p*22.0))-0.5)*0.5*aaFade(p.x*22.0) + vec3(clump-0.5, 0.0, fbm3(p*0.55+5.0)-0.5)*0.7 + vec3(0.87,0.0,0.49)*fold*0.42));
  vec3 V = normalize(cameraPosition - vW);
  vec3 L = uKeyDir[uDomain];
  float NoV = clamp(dot(N,V),0.0,1.0), NoL = clamp(dot(N,L),0.0,1.0);
  float sh = shadowAt(vW, Ng);
  vec3 H = normalize(V+L);
  float sinH = sqrt(max(1.0 - sq(dot(N,H)), 0.0));
  float sheenD = pow(sinH, 3.0);
  float edge = pow(1.0-NoV, 1.8);
  vec3 d = uColor*uKeyColor[uDomain]*NoL*sh*0.32*(0.8+0.4*weave) + uSheen*uKeyColor[uDomain]*sheenD*0.11*sh*(0.3+0.7*NoL);
  vec3 a = uColor*irrAt(N)*(0.85+0.3*weave) + uSheen*irrAt(N)*edge*1.3;
  writeOut(d, a, N);
}
`;

// ------------------------------------------------------------ blue aventurine glass: the night sky under the balance
export const FRAG_AVENTURINE = /* glsl */ `
uniform float uScale, uBright;
void main(){
  vec3 Ng = faceN();
  vec3 V = normalize(cameraPosition - vW);
  float NoV = clamp(dot(Ng,V),0.05,1.0);
  vec3 L = uKeyDir[uDomain];
  vec3 H = normalize(V+L);
  float sh = shadowAt(vW, Ng);
  vec3 vo = toObj(V);
  vec3 rv = refract(-vo, vec3(0.0,1.0,0.0), 1.0/1.52);
  vec2 par = rv.xz/max(-rv.y, 0.3);
  vec2 base = vObj.xz*uScale;
  float cloud = fbm3(vec3(base*0.35, 0.7));
  float cloud2 = fbm3(vec3(base*0.8+11.0, 2.0));
  vec3 deep = mix(vec3(0.004,0.015,0.085), vec3(0.010,0.060,0.30), smoothstep(0.3,0.75,cloud));
  deep = mix(deep, vec3(0.16,0.035,0.44), smoothstep(0.42,0.70,cloud2));
  vec3 col = deep*(uKeyColor[uDomain]*0.16*(0.45+0.55*sh) + irrAt(Ng)*1.7);
  vec3 spark = vec3(0.0);
  for (int i = 0; i < 4+uZero; i++) {
    float depth = 0.06 + 0.17*float(i);
    float sc = 4.2 + float(i)*2.3;
    vec2 g = (base + par*depth*uScale)*sc;
    vec2 id = floor(g); vec3 h = hash33(vec3(id, float(i)*7.0+1.0));
    vec2 c = 0.18 + 0.64*h.xy;
    float dist = length(fract(g) - c);
    float size = 0.025 + 0.13*pow(h.z, 3.0);
    float aa = fwidth(g.x)*0.8;
    float dot_ = (1.0 - smoothstep(max(size-aa, 0.0), size+aa, dist))*min(1.0, sq(size/max(aa,1e-4)));
    if (dot_ <= 0.0) continue;
    vec3 h2 = hash33(vec3(id.yx, float(i)*3.0+5.0));
    vec3 fn = normalize(Ng + toW(vec3(h2.x-0.5, 0.0, h2.y-0.5)*0.9));
    float glint = pow(max(dot(fn,H),0.0), 60.0)*9.0 + pow(max(dot(fn,H),0.0), 8.0)*0.5;
    vec3 tint = h2.z < 0.5 ? vec3(0.55,0.75,1.0) : h2.z < 0.8 ? vec3(1.0,0.72,0.35) : h2.z < 0.92 ? vec3(0.35,0.95,0.9) : vec3(1.0,0.45,0.7);
    spark += tint*dot_*(0.10 + 0.55*step(0.9,h.z) + glint*(0.4+0.6*sh))*(1.0 - float(i)*0.17);
  }
  col += spark*uBright;
  float F = 0.043 + 0.957*pow5(1.0-NoV);
  vec3 refl = envAt(reflect(-V,Ng), 0.01)*F;
  writeOut(col, refl, Ng);
}
`;

// ------------------------------------------------------------ lacquer, enamel, paint, wood, cloth
export const FRAG_PAINT = /* glsl */ `
uniform vec3 uColor;
uniform float uRough, uCoat, uMottle, uScale;
void main(){
  vec3 Ng = faceN();
  float n = fbm3(vObj*uScale);
  Surf s;
  s.albedo = uColor*vTint*(1.0 + (n-0.5)*uMottle);
  s.f0 = vec3(0.04); s.metal = 0.0; s.rough = uRough; s.N = Ng; s.Ng = Ng; s.T = vM0; s.aniso = 0.0;
  s.coat = uCoat; s.emit = vec3(0.0); s.occ = 1.0;
  vec3 d, a; shadeSurf(s, vW, d, a);
  writeOut(d, a, Ng);
}
`;

export const FRAG_EMIT = /* glsl */ `
uniform vec3 uColor;
void main(){
  vec3 N = faceN();
  vec3 V = normalize(cameraPosition - vW);
  float k = 0.7 + 0.6*pow(clamp(dot(N,V),0.0,1.0), 2.0);
  writeOut(uColor*vTint*k, vec3(0.0), N);
}
`;

export const FRAG_GLASS = /* glsl */ `
uniform vec3 uTint;
uniform float uOpacity;
void main(){
  vec3 N = faceN();
  vec3 V = normalize(cameraPosition - vW);
  float NoV = clamp(abs(dot(N,V)),0.0,1.0);
  float F = 0.04 + 0.96*pow5(1.0-NoV);
  vec3 R = reflect(-V,N);
  float rip = vnoise(vObj*1.7)*0.02;
  vec3 refl = envAt(normalize(R + rip), 0.01)*F;
  vec3 L = uKeyDir[uDomain];
  refl += uKeyColor[uDomain]*D_ggx(clamp(dot(N,normalize(V+L)),0.0,1.0), 0.012)*0.01;
  float a = clamp(F*0.8 + uOpacity, 0.0, 1.0);
  oColor = vec4(refl + uTint*uOpacity, a);
  oAmbient = vec4(0.0, 0.0, 0.0, a);
  oNormalDepth = vec4(0.0);
}
`;

// ------------------------------------------------------------ pale limestone ashlar (object space in metres)
export const FRAG_STONE = /* glsl */ `
uniform vec3 uColor;
uniform vec4 uCourse;   // course height, block length, mortar width, weathering
void main(){
  vec3 Ng = faceN();
  vec3 p = vObj;
  vec3 n = normalize(vObjN);
  vec2 uv = abs(n.y) > 0.7 ? p.xz : (abs(n.x) > abs(n.z) ? vec2(p.z, p.y) : vec2(p.x, p.y));
  float row = floor(uv.y/uCourse.x);
  float u = uv.x/uCourse.y + hash11(row*7.31)*0.9;
  vec2 f = vec2(fract(u), fract(uv.y/uCourse.x));
  vec2 edge = vec2(min(f.x, 1.0-f.x)*uCourse.y, min(f.y, 1.0-f.y)*uCourse.x);
  float w = max(fwidth(uv.x), fwidth(uv.y));
  float joint = 1.0 - smoothstep(uCourse.z, uCourse.z + w*1.2, min(edge.x, edge.y));
  joint *= clamp(uCourse.z/max(w,1e-5)*2.0, 0.0, 1.0);
  float h = hash12(vec2(floor(u), row));
  float grain = fbm3(p*7.0)*aaFade(p.x*7.0 + p.y*7.0);
  float streak = fbm3(vec3(uv.x*3.0, uv.y*0.25, 2.0));
  vec3 col = uColor*(0.86 + 0.26*h + 0.14*(grain-0.4));
  col = mix(col, col*vec3(1.06,0.98,0.86), step(0.7, fract(h*7.7)));
  col *= 1.0 - uCourse.w*smoothstep(0.52, 0.85, streak)*0.45;
  col *= 1.0 - joint*0.42;
  vec3 tilt = toW(vec3(vnoise(p*11.0)-0.5, vnoise(p*11.0+5.0)-0.5, vnoise(p*11.0+9.0)-0.5))*0.35*aaFade(p.x*11.0+p.y*11.0);
  Surf s;
  s.albedo = col; s.f0 = vec3(0.035); s.metal = 0.0; s.rough = 0.82; s.Ng = Ng; s.N = normalize(Ng + tilt);
  s.T = vM0; s.aniso = 0.0; s.coat = 0.0; s.emit = vec3(0.0); s.occ = 1.0 - joint*0.3;
  vec3 d, a; shadeSurf(s, vW, d, a);
  writeOut(d, a, s.N);
}
`;

// ------------------------------------------------------------ standing seam copper with verdigris
export const FRAG_COPPER = /* glsl */ `
uniform vec4 uArg;   // seams around, verdigris amount, seam height spacing, tile mode
void main(){
  vec3 Ng = faceN();
  vec3 p = vObj;
  float ang = atan(p.z, p.x);
  float u = ang/6.2831853*uArg.x;
  float seam = 1.0 - smoothstep(0.02, 0.02 + fwidth(u)*1.5, abs(fract(u) - 0.5)*0.0 + min(fract(u), 1.0-fract(u)));
  seam *= aaFade(u*2.0);
  float v = p.y/uArg.z + step(0.5, fract(u*0.5))*0.5;
  float lap = (1.0 - smoothstep(0.0, 0.05 + fwidth(v), fract(v)))*aaFade(v*2.0);
  float blot = fbm5(p*0.9);
  float streak = fbm3(vec3(u*2.6, p.y*0.35, 4.0));
  float green = smoothstep(0.40, 0.62, blot*0.55 + streak*0.55 + (uArg.y - 0.5));
  green = clamp(green + lap*0.3, 0.0, 1.0);
  vec3 copper = vec3(0.86,0.42,0.24)*(0.55 + 0.6*vnoise(p*3.0));
  vec3 verd = mix(vec3(0.045,0.30,0.235), vec3(0.17,0.55,0.44), fbm3(p*2.6+3.0));
  Surf s;
  s.metal = 1.0 - green; s.albedo = mix(copper, verd, green); s.f0 = mix(copper, vec3(0.04), green);
  s.rough = mix(0.30, 0.72, green); s.Ng = Ng;
  vec3 tang = vec3(-sin(ang), 0.0, cos(ang));
  float side = fract(u + 0.5) - 0.5;
  s.N = normalize(Ng + toW(tang)*sign(side)*seam*0.6 + toW(vec3(0.0,1.0,0.0))*lap*0.35);
  s.T = vM0; s.aniso = 0.0; s.coat = 0.0; s.emit = vec3(0.0); s.occ = 1.0;
  vec3 d, a; shadeSurf(s, vW, d, a);
  writeOut(d, a, s.N);
}
`;

// ------------------------------------------------------------ oiled wood boards and beams
export const FRAG_WOOD = /* glsl */ `
uniform vec3 uColor;
uniform vec4 uArg;   // board width, coat, rough, unused
void main(){
  vec3 Ng = faceN();
  vec3 p = vObj;
  vec3 n = normalize(vObjN);
  vec2 uv = abs(n.y) > 0.7 ? p.xz : (abs(n.x) > abs(n.z) ? vec2(p.z, p.y) : vec2(p.x, p.y));
  float b = uv.y/uArg.x;
  float id = floor(b);
  float gap = (1.0 - smoothstep(0.0, 0.025 + fwidth(b), min(fract(b), 1.0-fract(b))))*aaFade(b*1.5);
  float g = vnoise(vec3(uv.x*2.2 + id*13.0, uv.y*38.0 + 2.0*vnoise(vec3(uv*3.0, id)), id));
  float ring = fract(g*5.0);
  vec3 col = uColor*(0.65 + 0.7*hash11(id*3.7) )*(0.72 + 0.5*mix(g, ring, 0.35*aaFade(uv.y*190.0)));
  col *= 1.0 - gap*0.6;
  Surf s;
  s.albedo = col; s.f0 = vec3(0.04); s.metal = 0.0; s.rough = uArg.z; s.N = Ng; s.Ng = Ng;
  s.T = vM0; s.aniso = 0.0; s.coat = uArg.y; s.emit = vec3(0.0); s.occ = 1.0 - gap*0.4;
  vec3 d, a; shadeSurf(s, vW, d, a);
  writeOut(d, a, Ng);
}
`;

const DEPTH_FRAG = /* glsl */ `
precision highp float;
void main(){}
`;

const matCache = new Map();
export function makeMaterial(frag, uniforms = {}, opts = {}) {
  const u = { ...G, uDomain: { value: opts.domain ?? 0 }, uHi: { value: 0 } };
  for (const k in uniforms) u[k] = { value: uniforms[k] };
  const defines = { ...(opts.defines || {}) };
  let vert = VERT;
  if (opts.vhook) vert = VERT.replace(/#ifdef VHOOK\nVHOOK\n#endif/, opts.vhook).replace(/#ifdef VHOOK\n  vhook\(pos, nrm\);\n  #endif/, 'vhook(pos, nrm);');
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: u,
    defines,
    vertexShader: vert,
    fragmentShader: FRAG_HEAD + frag,
    side: opts.side ?? THREE.FrontSide,
  });
  if (opts.transparent) {
    m.transparent = true;
    m.depthWrite = false;
    m.blending = THREE.CustomBlending;
    m.blendEquation = THREE.AddEquation;
    m.blendSrc = THREE.OneFactor;
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = THREE.OneFactor;
    m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    m.userData.noShadow = true;
  } else {
    const du = {};
    for (const k in u) if (!k.startsWith('uShadow')) du[k] = u[k];
    const dm = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: du, defines, vertexShader: vert, fragmentShader: DEPTH_FRAG,
      side: opts.side ?? THREE.FrontSide,
    });
    dm.colorWrite = false;
    dm.polygonOffset = true;
    dm.polygonOffsetFactor = 1.2;
    dm.polygonOffsetUnits = 2;
    m.userData.depth = dm;
  }
  return m;
}

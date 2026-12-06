// Shared GLSL chunks.

export const COMMON = /* glsl */ `
#ifndef WS_COMMON
#define WS_COMMON
#define PI 3.14159265359
#define TAU 6.28318530718
uniform float uTime;
uniform vec3 uViewPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uOffset;
uniform sampler2D uNoise;

float saturate1(float x){ return clamp(x,0.0,1.0); }
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3, p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float hash13(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }

// tiling noise texture: r/g = two independent fbm fields, b = fine value noise, a = cellular
vec4 noiseT(vec2 p){ return texture(uNoise, p); }
float nz(vec2 p){ return texture(uNoise, p).r; }
float nz2(vec2 p){ return texture(uNoise, p).g; }
float nz3(vec3 p){ return (texture(uNoise, p.xy*0.97+vec2(p.z*0.31,0.0)).r + texture(uNoise, p.zy*1.03+vec2(0.0,p.x*0.17)).g)*0.5; }

vec2 sectorDir(vec2 xz){
  float a = atan(xz.x, -xz.y);
  float b = floor(a/(PI*0.25)+0.5)*(PI*0.25);
  return vec2(sin(b), -cos(b));
}
float sectorIndex(vec2 xz){
  float a = atan(xz.x, -xz.y);
  return mod(floor(a/(PI*0.25)+0.5), 8.0);
}
vec3 discFromWorld(vec3 P){ vec2 d = sectorDir(P.xz); return vec3(P.x - d.x*uOffset, P.y, P.z - d.y*uOffset); }
vec3 worldFromDisc(vec3 D){ vec2 d = sectorDir(D.xz); return vec3(D.x + d.x*uOffset, D.y, D.z + d.y*uOffset); }

// interleaved gradient noise, for dithered LOD cross-fades
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }

mat2 rot2(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
#endif
`;

export const SKY = /* glsl */ `
#ifndef WS_SKY
#define WS_SKY
vec3 skyColor(vec3 d){
  float sunAz = clamp(dot(normalize(d.xz+vec2(1e-5)), normalize(uSunDir.xz))*0.5+0.5, 0.0, 1.0);
  vec3 horizon = mix(vec3(0.66,0.58,0.70), vec3(1.42,0.78,0.40), pow(sunAz, 2.4));
  vec3 low = mix(vec3(0.46,0.52,0.78), vec3(0.98,0.70,0.56), pow(sunAz, 3.0));
  vec3 mid = mix(vec3(0.17,0.31,0.66), vec3(0.34,0.42,0.68), pow(sunAz, 3.0));
  vec3 zen = vec3(0.045,0.115,0.34);
  float h = max(d.y, 0.0);
  vec3 col = mix(horizon, low, smoothstep(0.0, 0.10, h));
  col = mix(col, mid, smoothstep(0.07, 0.30, h));
  col = mix(col, zen, smoothstep(0.24, 0.85, h));
  float mu = max(dot(d, uSunDir), 0.0);
  col += vec3(1.5,0.80,0.34)*pow(mu, 7.0)*0.30 + vec3(2.2,1.35,0.66)*pow(mu, 90.0)*0.6;
  if (d.y < 0.0) col = mix(col, horizon*0.72, clamp(-d.y*2.6, 0.0, 1.0));
  return col;
}
vec3 skyIrradiance(vec3 N){
  float up = N.y*0.5+0.5;
  vec3 c = mix(vec3(0.200,0.170,0.180), vec3(0.330,0.475,0.820), up*up*(3.0-2.0*up));
  float side = max(dot(normalize(N.xz+vec2(1e-5)), normalize(uSunDir.xz)), 0.0)*(1.0-abs(N.y));
  c += vec3(0.30,0.17,0.075)*side;
  c += vec3(0.125,0.12,0.155)*(1.0-abs(N.y));
  return c;
}
// aerial perspective: height-dependent haze plus a thin uniform component
vec3 applyFog(vec3 col, vec3 P){
  vec3 v = P - cameraPosition;
  float dist = length(v);
  vec3 dir = v/max(dist,1e-4);
  const float c = 1.0/430.0;
  float y0 = max(cameraPosition.y, -260.0);
  float dy = clamp(dir.y*c*dist, -6.0, 60.0);
  float k = abs(dy) > 1e-3 ? (1.0-exp(-dy))/dy : 1.0;
  float optical = 0.000135*exp(-y0*c)*k*dist + 0.0000165*dist;
  float T = exp(-optical);
  vec3 hd = normalize(vec3(dir.x, abs(dir.y)*0.22+0.035, dir.z));
  vec3 ins = skyColor(hd)*0.92;
  float mu = max(dot(dir, uSunDir), 0.0);
  ins = mix(vec3(0.40,0.50,0.74), ins, 0.45+0.55*pow(mu, 2.0));
  ins += vec3(1.0,0.55,0.22)*pow(mu, 12.0)*0.35;
  vec3 ext = vec3(pow(T,0.92), pow(T,1.0), pow(T,1.14));
  return col*ext + ins*(1.0-T);
}
#endif
`;

export const SHADOWS = /* glsl */ `
#ifndef WS_SHADOWS
#define WS_SHADOWS
precision highp sampler2DShadow;
uniform sampler2DShadow uShadow0;
uniform sampler2DShadow uShadow1;
uniform sampler2DShadow uShadow2;
uniform sampler2DShadow uShadow3;
uniform mat4 uShadowMat[4];
uniform vec4 uShadowTexel;     // world size of one texel per cascade
uniform vec4 uShadowBias;
uniform vec4 uShadowRes;       // 1/resolution per cascade
uniform sampler2D uSunHeight;  // terrain shadow-plane height in disc space

#define TAP(MAP, R, U, V) texture(MAP, vec3(base + vec2(U, V)*(R), z))
#define PCF9(MAP, R) { \
  vec2 st = uv/(R); vec2 base = floor(st + 0.5); vec2 f = st + 0.5 - base; base = (base - 0.5)*(R); \
  vec2 w0 = 4.0 - 3.0*f, w2 = 1.0 + 3.0*f; \
  vec2 o0 = (3.0 - 2.0*f)/w0 - 2.0, o1 = (3.0 + f)/7.0, o2 = f/w2 + 2.0; \
  s  = w0.x*w0.y*TAP(MAP, R, o0.x, o0.y) + 7.0*w0.y*TAP(MAP, R, o1.x, o0.y) + w2.x*w0.y*TAP(MAP, R, o2.x, o0.y); \
  s += w0.x*7.0*TAP(MAP, R, o0.x, o1.y) + 49.0*TAP(MAP, R, o1.x, o1.y) + w2.x*7.0*TAP(MAP, R, o2.x, o1.y); \
  s += w0.x*w2.y*TAP(MAP, R, o0.x, o2.y) + 7.0*w2.y*TAP(MAP, R, o1.x, o2.y) + w2.x*w2.y*TAP(MAP, R, o2.x, o2.y); \
  s /= 144.0; }

#define TRY(I, MAP, SWZ) if (res < 0.0) { \
  vec4 sc = uShadowMat[I]*vec4(P + N*uShadowTexel.SWZ*1.4 + uSunDir*uShadowTexel.SWZ*0.6, 1.0); \
  vec2 uv = sc.xy*0.5+0.5; \
  if (uv.x > 0.004 && uv.x < 0.996 && uv.y > 0.004 && uv.y < 0.996) { \
    float z = clamp(sc.z + uShadowBias.SWZ, 0.0, 1.0); float s = 0.0; PCF9(MAP, uShadowRes.SWZ) res = s; } }

float cascadeShadow(vec3 P, vec3 N){
  float res = -1.0;
  TRY(0, uShadow0, x)
  TRY(1, uShadow1, y)
  TRY(2, uShadow2, z)
  TRY(3, uShadow3, w)
  return res < 0.0 ? 1.0 : res;
}
float terrainSun(vec3 P){
  vec3 D = discFromWorld(P);
  vec2 uv = D.xz/4480.0 + 0.5;
  float h = textureLod(uSunHeight, uv, 0.0).r;
  return smoothstep(h - 3.5, h + 2.5, P.y);
}
float sunShadow(vec3 P, vec3 N){
  float s = cascadeShadow(P, N);
  if (s <= 0.0) return 0.0;
  return min(s, terrainSun(P + N*1.5));
}
#endif
`;

export const LIGHT = /* glsl */ `
#ifndef WS_LIGHT
#define WS_LIGHT
uniform vec3 uCorePos;
uniform vec3 uCoreColor;
uniform sampler2D uLamp;
uniform float uLampGain;
uniform float uNearFill;

vec3 coreLight(vec3 P, vec3 N){
  vec3 L = uCorePos - P;
  float d = length(L);
  L /= d;
  float att = 1.0/(1.0 + pow(d/235.0, 2.6));
  float below = smoothstep(14.0, -34.0, P.y);
  float wrap = max(dot(N, L)*0.72 + 0.28, 0.0);
  float flick = 0.93 + 0.07*sin(uTime*2.3 + P.x*0.01) * sin(uTime*3.7 + P.z*0.013);
  return uCoreColor*att*wrap*below*flick;
}
vec3 lampLight(vec3 P, vec3 N){
  vec3 D = discFromWorld(P);
  vec4 l = textureLod(uLamp, D.xz/4480.0 + 0.5, 0.0);
  if (l.r + l.g + l.b <= 0.0) return vec3(0.0);
  float base = l.a*512.0 - 256.0;
  float h = P.y - base;
  float vert = smoothstep(-5.0, -2.0, h)*smoothstep(11.0, 3.0, h);
  return l.rgb*l.rgb*uLampGain*vert*(0.62 + 0.38*N.y);
}
float D_ggx(float NoH, float a){ float a2 = a*a; float d = NoH*NoH*(a2-1.0)+1.0; return a2/(PI*d*d + 1e-7); }

// standard surface shading; sh = sun visibility
vec3 shadeSurface(vec3 P, vec3 N, vec3 V, vec3 albedo, float rough, float metal, float ao, float sh){
  float NoL = max(dot(N, uSunDir), 0.0);
  float NoV = max(dot(N, V), 1e-4);
  vec3 H = normalize(uSunDir + V);
  float NoH = max(dot(N, H), 0.0), VoH = max(dot(V, H), 0.0);
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  vec3 F = F0 + (1.0-F0)*pow(max(1.0-VoH, 0.0), 5.0);
  float a = max(rough*rough, 0.012);
  float k = (rough+1.0)*(rough+1.0)/8.0;
  float G = 1.0/((NoL*(1.0-k)+k)*(NoV*(1.0-k)+k)*4.0);
  vec3 spec = min(D_ggx(NoH, a)*G, 60.0)*F*PI;
  vec3 diff = albedo*(1.0-metal);
  vec3 col = (diff + spec)*uSunColor*NoL*sh;
  vec3 irr = skyIrradiance(N);
  col += diff*irr*ao;
  if (uNearFill > 0.0) col += diff*irr*ao*uNearFill*smoothstep(32.0, 4.0, distance(cameraPosition, P))*(1.0 - 0.85*sh*NoL);
  vec3 R = reflect(-V, N);
  vec3 env = mix(skyColor(normalize(vec3(R.x, max(R.y, -0.1)+rough*0.3, R.z))), irr, rough*rough);
  vec3 Fr = F0 + (max(vec3(1.0-rough), F0) - F0)*pow(max(1.0-NoV, 0.0), 5.0);
  col += env*Fr*ao*(1.0 - rough*0.65)*mix(0.55 + 0.45*sh, 1.0, 0.4);
  // warm light bounced up from sunlit ground
  col += diff*vec3(0.150,0.095,0.050)*(0.5-0.5*N.y)*ao;
  // inside the Grand Canyon the sunlit walls throw warm light into their own shade
  vec3 Dd = discFromWorld(P);
  float canyon = smoothstep(34.0, -70.0, P.y)*step(abs(Dd.x), Dd.z*0.416)*step(250.0, Dd.z);
  col += diff*vec3(0.58,0.315,0.172)*canyon*(0.45 + 0.55*ao);
  // the Icelandic fall faces away from the sun: its spray and pool throw cool light back up the cliff
  float gorge = smoothstep(1160.0, 1178.0, Dd.x)*(1.0 - smoothstep(1200.0, 1250.0, Dd.x))*(1.0 - smoothstep(90.0, 240.0, abs(Dd.z + 62.0)))*step(P.y, 90.0);
  col += diff*vec3(0.52,0.58,0.70)*gorge*(0.5 + 0.5*ao)*(0.42 + 0.58*max(N.x, 0.0));
  col += diff*(coreLight(P, N) + lampLight(P, N));
  return col;
}
// thin translucent materials (leaves, cloth, paper)
vec3 transmit(vec3 V, vec3 albedo, float amount, float sh){
  float back = pow(saturate1(dot(-V, uSunDir)*0.5+0.5), 5.0);
  return albedo*uSunColor*amount*(0.22 + 1.25*back)*sh;
}
// perturb a normal from a procedural height value (screen-space derivatives)
vec3 bumpN(vec3 N, vec3 P, float h, float strength){
  vec3 dPdx = dFdx(P), dPdy = dFdy(P);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dPdy, N), r2 = cross(N, dPdx);
  float det = dot(dPdx, r1);
  vec3 g = sign(det)*(hx*r1 + hy*r2);
  return normalize(abs(det)*N - strength*g);
}
#endif
`;

export const LIB = COMMON + SKY + SHADOWS + LIGHT;

// antialiased pattern helpers
export const AA = /* glsl */ `
#ifndef WS_AA
#define WS_AA
float aaStep(float edge, float x){ float w = max(fwidth(x), 1e-5); return smoothstep(edge-w, edge+w, x); }
// line of half width hw centred on integer multiples of period
float gridLine(float x, float period, float hw){
  float w = fwidth(x);
  float d = abs(mod(x + period*0.5, period) - period*0.5);
  float l = 1.0 - smoothstep(hw - w, hw + w, d);
  return mix(l, min(2.0*hw/period, 1.0), smoothstep(period*0.25, period*0.8, w));
}
#endif
`;

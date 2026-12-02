// ---------------------------------------------------------------------------
// Shared lighting GLSL: key-light shadow cascades (contact hardening), local
// lights with optics (running-light arcs, beams), lantern cube shadows,
// cloud shadows and BRDF helpers.
// ---------------------------------------------------------------------------
const GLSL_SHADOW = `
uniform sampler2D uShadowAtlas;
uniform vec4 uAtlas0, uAtlas1;
uniform mat4 uShadowMat0, uShadowMat1;
uniform vec4 uShadowInfo, uShadowDepthRange;
uniform float uSubSample;
vec2 vogel(int i, int n, float rot){ float r = sqrt((float(i)+0.5)/float(n)); float a = float(i)*2.39996323 + rot; return r*vec2(cos(a), sin(a)); }
float shadowTexel(vec4 at, vec2 uv){ return textureLod(uShadowAtlas, at.xy + clamp(uv, 0.0005, 0.9995)*at.zw, 0.0).r; }
float gShadowMaxR = 0.30;   // widest penumbra filter (m); tightened below decks
float shadowCascade(vec4 at, vec3 s, float texel, float halfExt, float range, float rot, int taps, float softAng){
  float worldPerUV = halfExt*2.0;
  float searchUV = 0.35/worldPerUV;
  float bsum=0.0, bn=0.0;
  float bias = max(0.014, texel*worldPerUV*1.7)/range;
  for(int i=0;i<8;i++){ vec2 o = vogel(i,8,rot)*searchUV; float d = shadowTexel(at, s.xy+o); if(d < s.z - bias - min(length(o)*worldPerUV*0.35, gShadowMaxR*0.12)/range){ bsum+=d; bn+=1.0; } }
  if(bn < 0.5) return 1.0;
  float zb = bsum/bn;
  float pen = max(0.0, (s.z - zb)*range)*softAng;
  float rUV = clamp(pen/worldPerUV, texel*0.9, max(gShadowMaxR/worldPerUV, texel*0.9));
  float sum=0.0;
  for(int i=0;i<taps;i++){ vec2 o = vogel(i,taps,rot+1.7)*rUV; float d = shadowTexel(at, s.xy+o); sum += d >= s.z - bias - min(length(o)*worldPerUV*0.55, gShadowMaxR*0.16)/range ? 1.0 : 0.0; }
  return sum/float(taps);
}
float keyShadow(vec3 p, vec3 n, float rot, int taps){
  vec3 q = p + n*0.022;
  vec4 s0 = uShadowMat0*vec4(q,1.0);
  vec3 a = s0.xyz;
  float e0 = max(abs(a.x-0.5), abs(a.y-0.5));
  if(e0 < 0.48 && a.z < 1.0){
    return shadowCascade(uAtlas0, a, uShadowInfo.x, uShadowInfo.z, uShadowDepthRange.x, rot, taps, 0.018);
  }
  vec4 s1 = uShadowMat1*vec4(p + n*0.09,1.0);
  vec3 b = s1.xyz;
  if(max(abs(b.x-0.5), abs(b.y-0.5)) < 0.495 && b.z < 1.0){
    return shadowCascade(uAtlas1, b, uShadowInfo.y, uShadowInfo.w, uShadowDepthRange.y, rot, taps, 0.012);
  }
  return 1.0;
}
`;

const GLSL_CLOUDSHADOW = `
uniform sampler2D uCloudShadow; uniform vec4 uCloudShadowXf;
float cloudShadowAt(vec3 p, vec3 L){
  vec2 w = p.xz - L.xz/max(L.y,0.08)*p.y;
  vec2 uv = (w - uCloudShadowXf.xy)/uCloudShadowXf.z + 0.5;
  float s = textureLod(uCloudShadow, clamp(uv,0.001,0.999), 0.0).r;
  float edge = smoothstep(0.38,0.5, max(abs(uv.x-0.5),abs(uv.y-0.5)));
  return mix(s, 0.75, edge*uCloudShadowXf.w);
}
`;

const GLSL_LIGHTS = `
#define MAX_LIGHTS ${MAX_LIGHTS}
uniform vec4 uLightPos[MAX_LIGHTS], uLightCol[MAX_LIGHTS], uLightAxis[MAX_LIGHTS], uLightMeta[MAX_LIGHTS];
uniform int uNumLights;
uniform mat4 uShipInv;
uniform sampler2D uPointShadow;
uniform vec4 uPointShadowInfo;
// cube faces: forward, right, up (matches the CPU cameras)
const vec3 PF[6] = vec3[6](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1));
const vec3 PR[6] = vec3[6](vec3(0,0,1),vec3(0,0,-1),vec3(1,0,0),vec3(1,0,0),vec3(-1,0,0),vec3(1,0,0));
const vec3 PU[6] = vec3[6](vec3(0,1,0),vec3(0,1,0),vec3(0,0,1),vec3(0,0,-1),vec3(0,1,0),vec3(0,1,0));
float pointShadow(int slot, vec3 lp, vec3 p, vec3 n, float rot){
  vec3 d = p + n*(0.035 + 0.012*length(p-lp)) - lp; float dist = length(d);
  vec3 ad = abs(d); int f;
  if(ad.x>=ad.y && ad.x>=ad.z) f = d.x>0.0?0:1; else if(ad.y>=ad.z) f = d.y>0.0?2:3; else f = d.z>0.0?4:5;
  float z = dot(d, PF[f]);
  vec2 uv = vec2(dot(d,PR[f]), dot(d,PU[f]))/z*0.5+0.5;
  vec2 tile = vec2(1.0/6.0, 0.25);
  float texel = 1.0/uPointShadowInfo.y;
  float sum = 0.0;
  for(int i=0;i<8;i++){
    vec2 o = vogel(i,8,rot)*(texel*(1.2+dist*0.25));
    vec2 q = clamp(uv+o, vec2(texel*0.6), vec2(1.0-texel*0.6));
    vec2 a = (vec2(float(f), float(slot)) + q)*tile;
    float sd = textureLod(uPointShadow, a, 0.0).r;
    sum += (sd <= 0.0 || sd > dist - 0.07 - dist*0.028) ? 1.0 : 0.0;
  }
  return sum/8.0;
}
// optical mask: 1 = omni, 2 = horizontal arc fixed to the ship, 3 = cone
float lightMask(int i, vec3 fromLight){
  float type = uLightCol[i].w;
  if(type < 1.5) return 1.0;
  vec3 ax = uLightAxis[i].xyz;
  if(type < 2.5){
    vec3 d = mat3(uShipInv)*fromLight;
    vec2 h = normalize(d.xz + vec2(1e-5,0.0));
    float c = dot(h, normalize(ax.xz));
    float vert = 1.0 - smoothstep(0.55, 0.95, abs(d.y)/max(length(d),1e-4));
    return smoothstep(uLightAxis[i].w-0.025, uLightAxis[i].w+0.025, c)*mix(0.12,1.0,vert);
  }
  float c = dot(normalize(fromLight), ax);
  if(type > 3.5) return smoothstep(uLightAxis[i].w - 0.006, uLightAxis[i].w + 0.003, c);
  return smoothstep(uLightAxis[i].w - 0.12, uLightAxis[i].w + 0.10, c);
}
float lightAtten(float d2, float size, float range){
  float x = d2/(range*range); float w = clamp(1.0 - x*x, 0.0, 1.0);
  return w*w/(d2 + size*size);
}
`;

const GLSL_BRDF = `
float D_GGX(float NoH, float a){ float a2=a*a; float d=NoH*NoH*(a2-1.0)+1.0; return a2/(PI*d*d); }
float V_SmithGGX(float NoV, float NoL, float a){ float a2=a*a; float gv=NoL*sqrt(NoV*NoV*(1.0-a2)+a2); float gl=NoV*sqrt(NoL*NoL*(1.0-a2)+a2); return 0.5/max(gv+gl,1e-5); }
vec3 F_Schlick(vec3 f0, float u){ float f=pow(clamp(1.0-u,0.0,1.0),5.0); return f0 + (vec3(1.0)-f0)*f; }
// analytic approximation of the split-sum environment BRDF
vec3 envBRDF(vec3 f0, float rough, float NoV){
  vec4 c0=vec4(-1.0,-0.0275,-0.572,0.022), c1=vec4(1.0,0.0425,1.04,-0.04);
  vec4 r = rough*c0+c1; float a004 = min(r.x*r.x, exp2(-9.28*NoV))*r.x + r.y; vec2 ab = vec2(-1.04,1.04)*a004 + r.zw;
  return f0*ab.x + ab.y;
}
vec3 brdfLight(vec3 N, vec3 V, vec3 L, vec3 albedo, float rough, float metal, vec3 E){
  float NoL = clamp(dot(N,L),0.0,1.0); if(NoL<=0.0) return vec3(0.0);
  vec3 H = normalize(V+L); float NoV = max(abs(dot(N,V)),1e-3), NoH = clamp(dot(N,H),0.0,1.0), VoH = clamp(dot(V,H),0.0,1.0);
  vec3 f0 = mix(vec3(0.04), albedo, metal);
  float a = max(rough*rough, 0.012);
  vec3 F = F_Schlick(f0, VoH);
  vec3 spec = F*(D_GGX(NoH,a)*V_SmithGGX(NoV,NoL,a));
  spec = min(spec, vec3(40.0));
  vec3 diff = albedo*(1.0-metal)*(vec3(1.0)-F)/PI;
  return (diff + spec)*E*NoL;
}
`;

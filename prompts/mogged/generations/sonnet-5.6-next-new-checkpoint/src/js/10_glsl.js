// ---------- shared GLSL ----------
const GLSL_NOISE = /* glsl */`
uint uhash(uint x){ x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
float h11(float p){ return float(uhash(uint(int(floor(p)) + 1000003))) / 4294967295.0; }
float h21(vec2 p){ uvec2 q = uvec2(ivec2(floor(p)) + 1000003); return float(uhash(q.x ^ uhash(q.y))) / 4294967295.0; }
float h31(vec3 p){ uvec3 q = uvec3(ivec3(floor(p)) + 1000003); return float(uhash(q.x ^ uhash(q.y ^ uhash(q.z)))) / 4294967295.0; }
vec3 h33(vec3 p){ uvec3 q = uvec3(ivec3(floor(p)) + 1000003); uint a = uhash(q.x ^ uhash(q.y ^ uhash(q.z))); uint b = uhash(a ^ 0x68bc21ebu); uint c = uhash(b ^ 0x02e5be93u); return vec3(uvec3(a,b,c)) / 4294967295.0; }
vec2 h22(vec2 p){ uvec2 q = uvec2(ivec2(floor(p)) + 1000003); uint a = uhash(q.x ^ uhash(q.y)); uint b = uhash(a ^ 0x68bc21ebu); return vec2(uvec2(a,b)) / 4294967295.0; }
float noise3(vec3 p){
  vec3 i = floor(p), f = fract(p); vec3 u = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),u.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),u.x),u.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),u.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),u.x),u.y), u.z)*2.0-1.0;
}
float noise2(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y)*2.0-1.0;
}
float fbm3(vec3 p, int oct){ float s=0.0, a=0.5; for(int i=0;i<oct;i++){ s+=a*noise3(p); p = p*2.03 + vec3(17.1,3.7,9.2); a*=0.5; } return s; }
float fbm2(vec2 p, int oct){ float s=0.0, a=0.5; for(int i=0;i<oct;i++){ s+=a*noise2(p); p = p*2.03 + vec2(17.1,3.7); a*=0.5; } return s; }
// voronoi: returns (f1, f2, id)
vec3 vor2(vec2 p){
  vec2 i = floor(p), f = fract(p); float d1=9.0, d2=9.0, id=0.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g = vec2(x,y); vec2 o = h22(i+g); vec2 r = g+o-f; float d = dot(r,r);
    if(d<d1){ d2=d1; d1=d; id = h21(i+g+vec2(31.0,57.0)); } else if(d<d2) d2=d;
  }
  return vec3(sqrt(d1), sqrt(d2), id);
}
vec4 vor3(vec3 p){
  vec3 i = floor(p), f = fract(p); float d1=9.0, d2=9.0, id=0.0, d=0.0;
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec3 g = vec3(x,y,z); vec3 o = h33(i+g); vec3 r = g+o-f; d = dot(r,r);
    if(d<d1){ d2=d1; d1=d; id = h31(i+g+vec3(31.0,57.0,11.0)); } else if(d<d2) d2=d;
  }
  return vec4(sqrt(d1), sqrt(d2), id, 0.0);
}
`;

const GLSL_COMMON = /* glsl */`
#define PI 3.14159265359
#define sat(x) clamp(x, 0.0, 1.0)
vec3 srgb2lin(vec3 c){ return pow(c, vec3(2.2)); }
float luma(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
mat2 rot2(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
`;

// lighting: sun with two shadow cascades + analytic occluder, image-based light from the sky, point lights
const GLSL_LIGHT = /* glsl */`
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform highp sampler2DShadow uShadow0;
uniform highp sampler2DShadow uShadow1;
uniform mat4 uShadowMat0;
uniform mat4 uShadowMat1;
uniform vec4 uShadowInfo;     // texelWorld0, texelWorld1, enabled0, enabled1
uniform vec4 uOcc;            // shadow edge z, belly y (camera relative), strength, softness
// half width, bow z, stern z, softness
uniform samplerCube uEnv;
uniform vec3 uSH[9];
uniform float uEnvScale;
uniform vec4 uPL[10];         // xyz position, w = radius
uniform vec3 uPLC[10];
uniform int uPLN;
uniform float uSampleRot;
uniform vec3 uFillDir, uFillCol;   // planetshine: broad, soft, unshadowed

const vec2 POISSON[12] = vec2[12](vec2(-0.326,-0.406),vec2(-0.840,-0.074),vec2(-0.696,0.457),vec2(-0.203,0.621),
  vec2(0.962,-0.195),vec2(0.473,-0.480),vec2(0.519,0.767),vec2(0.185,-0.893),vec2(0.507,0.064),vec2(0.896,0.412),vec2(-0.322,-0.933),vec2(-0.792,-0.598));

vec3 irradianceSH(vec3 n){
  return max(vec3(0.0), uSH[0] + uSH[1]*n.y + uSH[2]*n.z + uSH[3]*n.x + uSH[4]*n.x*n.y + uSH[5]*n.y*n.z
    + uSH[6]*(3.0*n.z*n.z-1.0) + uSH[7]*n.x*n.z + uSH[8]*(n.x*n.x-n.y*n.y));
}
float shadowMapPCF(highp sampler2DShadow map, vec3 s, float rad){
  vec2 ts = 1.0/vec2(textureSize(map, 0));
  mat2 R = rot2(uSampleRot);
  float sum = 0.0;
  for(int k=0;k<12;k++){ sum += texture(map, vec3(s.xy + R*POISSON[k]*rad*ts, s.z)); }
  return sum/12.0;
}
float occluderShadow(vec3 p){
  // the dreadnought's shadow edge sweeping along the hero: uOcc = (edge z, belly y, strength, softness), camera-relative
  if(uOcc.z <= 0.0 || p.y > uOcc.y) return 1.0;
  return 1.0 - uOcc.z*smoothstep(-uOcc.w, uOcc.w, p.z - uOcc.x);
}
float sunVisibility(vec3 p, vec3 N){
  float vis = 1.0;
  bool done = false;
  if(uShadowInfo.z > 0.5){
    vec3 s = (uShadowMat0*vec4(p + N*uShadowInfo.x*1.6, 1.0)).xyz;
    if(s.x>0.004 && s.x<0.996 && s.y>0.004 && s.y<0.996 && s.z<1.0){ vis = shadowMapPCF(uShadow0, s, 1.8); done = true; }
  }
  if(!done && uShadowInfo.w > 0.5){
    vec3 s = (uShadowMat1*vec4(p + N*uShadowInfo.y*1.6, 1.0)).xyz;
    if(s.x>0.002 && s.x<0.998 && s.y>0.002 && s.y<0.998 && s.z<1.0){ vis = shadowMapPCF(uShadow1, s, 1.2); }
  }
  return vis*occluderShadow(p);
}
vec3 envBRDF(vec3 F0, float rough, float NoV){
  vec4 r = rough*vec4(-1.0,-0.0275,-0.572,0.022) + vec4(1.0,0.0425,1.04,-0.04);
  float a004 = min(r.x*r.x, exp2(-9.28*NoV))*r.x + r.y;
  vec2 AB = vec2(-1.04,1.04)*a004 + r.zw;
  return F0*AB.x + AB.y;
}
vec3 ggx(vec3 N, vec3 V, vec3 L, float rough, vec3 F0){
  vec3 H = normalize(V+L);
  float NoL = sat(dot(N,L)), NoV = max(dot(N,V), 1e-3), NoH = sat(dot(N,H)), VoH = sat(dot(V,H));
  float a = max(rough*rough, 0.002); float a2 = a*a;
  float d = NoH*NoH*(a2-1.0)+1.0; float D = a2/(PI*d*d);
  float gv = NoL*sqrt(NoV*NoV*(1.0-a2)+a2), gl = NoV*sqrt(NoL*NoL*(1.0-a2)+a2);
  float Vis = 0.5/max(gv+gl, 1e-5);
  vec3 F = F0 + (1.0-F0)*pow(1.0-VoH, 5.0);
  return D*Vis*F*NoL;
}
// full surface shading; writes direct and ambient separately
void shadeSurface(vec3 p, vec3 N, vec3 Ng, vec3 V, vec3 albedo, float rough, float metal, vec3 F0diel, out vec3 direct, out vec3 ambient){
  vec3 F0 = mix(F0diel, albedo, metal);
  vec3 diffC = albedo*(1.0-metal);
  float NoV = max(dot(N,V), 1e-3);
  float NoL = sat(dot(N,uSunDir));
  float vis = NoL > 0.0 ? sunVisibility(p, Ng) * smoothstep(-0.03, 0.08, dot(Ng,uSunDir)) : 0.0;
  direct = (diffC/PI*NoL + ggx(N,V,uSunDir,rough,F0))*uSunCol*vis;
  for(int i=0;i<10;i++){
    if(i>=uPLN) break;
    vec3 Lv = uPL[i].xyz - p; float d2 = dot(Lv,Lv); float r2 = uPL[i].w*uPL[i].w;
    vec3 L = Lv*inversesqrt(max(d2,1e-6));
    float att = 1.0/(d2 + r2);
    float nl = sat((dot(N,L)+0.15)/1.15);
    direct += (diffC/PI*nl + ggx(N,V,L,min(1.0,rough+0.15),F0))*uPLC[i]*att;
  }
  vec3 R = reflect(-V, N);
  // horizon occlusion for bumped normals
  float hor = sat(1.0 + 1.2*dot(R, Ng));
  float lod = sqrt(rough)*7.0;
  vec3 spec = textureLod(uEnv, R, lod).rgb * envBRDF(F0, rough, NoV) * hor*hor;
  vec3 diff = diffC * irradianceSH(N);
  float wrap = sat(dot(N, uFillDir)*0.65 + 0.35);
  ambient = (spec + diff)*uEnvScale + (diffC + F0*0.35)*uFillCol*wrap*wrap;
}
// perturb geometric normal by a height gradient given in uv units (dh/du, dh/dv), uv in metres
vec3 bumpUV(vec3 p, vec3 N, vec2 uv, vec2 dh){
  vec3 dpx = dFdx(p), dpy = dFdy(p); vec2 dux = dFdx(uv), duy = dFdy(uv);
  float det = dux.x*duy.y - duy.x*dux.y;
  if(abs(det) < 1e-12) return N;
  vec3 T = (dpx*duy.y - dpy*dux.y)/det;
  vec3 B = (dpy*dux.x - dpx*duy.x)/det;
  T = T - N*dot(N,T); B = B - N*dot(N,B);
  float tl = length(T), bl = length(B);
  if(tl<1e-6||bl<1e-6) return N;
  T/=tl; B/=bl;
  return normalize(N - T*dh.x - B*dh.y);
}
`;

const GLSL_OUT = /* glsl */`
layout(location = 0) out highp vec4 gDirect;
layout(location = 1) out highp vec4 gAmbient;
layout(location = 2) out highp vec4 gNormal;
`;

// GLSL shared chunks: hash noise (written for this project), BRDF, environment, shadows.
export const NOISE = /* glsl */`
float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); vec3 u = f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(mix(h13(i), h13(i+vec3(1,0,0)), u.x), mix(h13(i+vec3(0,1,0)), h13(i+vec3(1,1,0)), u.x), u.y),
             mix(mix(h13(i+vec3(0,0,1)), h13(i+vec3(1,0,1)), u.x), mix(h13(i+vec3(0,1,1)), h13(i+vec3(1,1,1)), u.x), u.y), u.z);
}
float gnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); vec3 u = f*f*(3.0-2.0*f);
  #define GD(o) dot(h33(i+o)*2.0-1.0, f-o)
  return mix(mix(mix(GD(vec3(0,0,0)), GD(vec3(1,0,0)), u.x), mix(GD(vec3(0,1,0)), GD(vec3(1,1,0)), u.x), u.y),
             mix(mix(GD(vec3(0,0,1)), GD(vec3(1,0,1)), u.x), mix(GD(vec3(0,1,1)), GD(vec3(1,1,1)), u.x), u.y), u.z) * 1.4;
}
float fbm(vec3 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*gnoise(p); p=p*2.03+vec3(1.7,9.2,4.1); a*=0.5; } return s; }
float fbm2o(vec3 p){ return 0.66*gnoise(p) + 0.34*gnoise(p*2.1+3.7); }
// cellular: returns (F1, F2, cell id)
vec3 cells(vec3 p){
  vec3 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0, id = 0.0;
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec3 g = vec3(x,y,z); vec3 o = h33(i+g); vec3 r = g + o - f; float d = dot(r,r);
    if(d<d1){ d2=d1; d1=d; id=h13(i+g+7.0); } else if(d<d2){ d2=d; }
  }
  return vec3(sqrt(d1), sqrt(d2), id);
}
`;

export const LIGHT_UNIFORMS = /* glsl */`
uniform vec3 uKeyDir, uKeyColor, uSkyDir, uSkyColor, uSkyAxis;
uniform mat4 uKeyMat, uSkyMat;
uniform sampler2D uKeyMap, uSkyMap;
uniform vec3 uAmbTop, uAmbBot, uEnvTop, uEnvHor, uEnvBot;
uniform vec4 uBoxD[6]; uniform vec4 uBoxT[6]; uniform vec3 uBoxC[6];
uniform int uNBox;
uniform vec4 uPtPos[4]; uniform vec3 uPtCol[4];
uniform float uSeed, uTime;
uniform vec3 uFillDir, uFillColor;
uniform vec4 uShadow;   // x: key pcf texels, y: depth bias, z: normal offset, w: sky pcf texels
`;

export const CURVE = /* glsl */`
uniform float uLut[27];
float lutCh(float v, int o){ float x = clamp(v, 0.0, 1.0)*8.0; int i = int(min(floor(x), 7.0)); return mix(uLut[o+i], uLut[o+i+1], x - float(i)); }
vec3 shotCurve(vec3 c){ return vec3(lutCh(c.r, 0), lutCh(c.g, 9), lutCh(c.b, 18)); }
`;

export const BRDF = /* glsl */`
#define PI 3.14159265
float sat(float x){ return clamp(x,0.0,1.0); }
float D_GGX(float NoH, float a){ float a2=a*a; float d=NoH*NoH*(a2-1.0)+1.0; return a2/(PI*d*d+1e-7); }
float V_Sm(float NoV, float NoL, float a){ float k=a*0.5; return 0.25/((NoV*(1.0-k)+k)*(NoL*(1.0-k)+k)+1e-5); }
vec3 F_Sch(float c, vec3 f0){ return f0 + (1.0-f0)*pow(1.0-c,5.0); }
vec3 envBRDF(vec3 f0, float rough, float NoV){
  vec4 c0=vec4(-1.0,-0.0275,-0.572,0.022), c1=vec4(1.0,0.0425,1.04,-0.04);
  vec4 r=rough*c0+c1; float a004=min(r.x*r.x, exp2(-9.28*NoV))*r.x+r.y;
  vec2 AB=vec2(-1.04,1.04)*a004+r.zw; return f0*AB.x+AB.y;
}
vec3 envRadiance(vec3 d, float rough){
  float h=d.y;
  vec3 c = h>0.0 ? mix(uEnvHor,uEnvTop,pow(h,0.7)) : mix(uEnvHor,uEnvBot,pow(-h,0.45));
  for(int i=0;i<6;i++){
    if(i>=uNBox) break;
    vec3 bd=uBoxD[i].xyz; float z=dot(d,bd); if(z<=0.05) continue;
    vec3 tx=uBoxT[i].xyz; vec3 ty=cross(bd,tx);
    vec2 q=vec2(dot(d,tx),dot(d,ty))/z;
    vec2 hs=vec2(uBoxD[i].w,uBoxT[i].w);
    float soft=0.025+rough*rough*1.3;
    vec2 m=1.0-smoothstep(hs-soft,hs+soft,abs(q));
    float e = (hs.x/(hs.x+soft*0.6))*(hs.y/(hs.y+soft*0.6));
    c+=uBoxC[i]*m.x*m.y*mix(1.0,e,0.85);
  }
  return c;
}
float shTap(sampler2D m, vec2 uv, float z){ return step(z, texture(m,uv).r); }
float shadowPCF(sampler2D m, mat4 M, vec3 wp, vec3 n, float rad, vec3 ld){
  float graze = 1.0 - abs(dot(n, normalize(ld)));
  vec4 p=M*vec4(wp+n*uShadow.z*(0.8 + 1.8*graze),1.0); vec3 sc=p.xyz/p.w*0.5+0.5;
  if(sc.x<0.001||sc.x>0.999||sc.y<0.001||sc.y>0.999||sc.z>1.0) return 1.0;
  vec2 tx=1.0/vec2(textureSize(m,0));
  float a=h12(gl_FragCoord.xy+uSeed*17.13)*6.2831; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  float z=sc.z-uShadow.y, s=0.0;
  s+=shTap(m,sc.xy+R*vec2(-0.71,-0.29)*tx*rad,z); s+=shTap(m,sc.xy+R*vec2(0.39,-0.67)*tx*rad,z);
  s+=shTap(m,sc.xy+R*vec2(0.66,0.47)*tx*rad,z);  s+=shTap(m,sc.xy+R*vec2(-0.34,0.71)*tx*rad,z);
  return s*0.25;
}
`;

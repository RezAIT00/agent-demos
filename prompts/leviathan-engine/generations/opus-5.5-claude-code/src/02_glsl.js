
// ------------------------------------------------------------------------------------------
// Shared GLSL
// ------------------------------------------------------------------------------------------
const GLSL_NOISE = /* glsl */`
float hash11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3 = fract(p3*.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec3 hash33(vec3 p3){ p3 = fract(p3*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
float vnoise2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x), f.y); }
float vnoise3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  float a=hash13(i), b=hash13(i+vec3(1,0,0)), c=hash13(i+vec3(0,1,0)), d=hash13(i+vec3(1,1,0));
  float e=hash13(i+vec3(0,0,1)), g=hash13(i+vec3(1,0,1)), h=hash13(i+vec3(0,1,1)), k=hash13(i+vec3(1,1,1));
  return mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y), mix(mix(e,g,f.x),mix(h,k,f.x),f.y), f.z); }
float fbm3(vec3 p){ float s=0.0, a=0.5; for(int i=0;i<4;i++){ s+=a*vnoise3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } return s/0.9375; }
float fbm2(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<4;i++){ s+=a*vnoise2(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s/0.9375; }
// cellular: returns (F1, cell id hash)
vec2 voronoi2(vec2 p){ vec2 i=floor(p), f=fract(p); float md=8.0; float id=0.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=hash22(i+g); vec2 r=g+o-f; float d=dot(r,r); if(d<md){md=d; id=hash12(i+g);} }
  return vec2(sqrt(md), id); }
// distance to cell border (for leaded glass)
vec3 voronoiBorder(vec2 x){ vec2 n=floor(x), f=fract(x); vec2 mg, mr; float md=8.0;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec2 o=hash22(n+g); vec2 r=g+o-f; float d=dot(r,r); if(d<md){md=d; mr=r; mg=g;} }
  md=8.0;
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j); vec2 o=hash22(n+g); vec2 r=g+o-f;
    if(dot(mr-r,mr-r)>0.00001) md=min(md, dot(0.5*(mr+r), normalize(r-mr))); }
  return vec3(md, hash12(n+mg), hash12(n+mg+7.3)); }
`;

const GLSL_DEFORM = /* glsl */`
uniform float uTime;
uniform vec4 uSwim;   // A0, k, omega, heaveA
const float HEAD_X = ${HEAD_X.toFixed(1)};
const float BODY_L = ${BODY_L.toFixed(1)};
float swimAmp(float u){ return uSwim.x*(0.06+0.94*pow(clamp(u,0.0,1.2),2.2)); }
float swimAmpD(float u){ return uSwim.x*0.94*2.2*pow(max(u,1e-4),1.2); }
vec3 whaleDeform(vec3 p, out mat3 R){
  float s = HEAD_X - p.x; float u = s/BODY_L;
  float ph = uSwim.y*s - uSwim.z*uTime;
  float A = swimAmp(u), Ad = swimAmpD(u);
  float heave = uSwim.w*sin(0.37*uTime+0.4);
  float dy = A*sin(ph) + heave;
  float sy = -(Ad/BODY_L*sin(ph) + A*uSwim.y*cos(ph));
  float Az = 0.10*A;
  float dz = Az*sin(ph+1.3);
  float sz = -(0.10*Ad/BODY_L*sin(ph+1.3) + Az*uSwim.y*cos(ph+1.3));
  float cp = inversesqrt(1.0+sy*sy), sp = sy*cp;
  float cy = inversesqrt(1.0+sz*sz), syw = sz*cy;
  mat3 Rp = mat3(cp, sp, 0.0,  -sp, cp, 0.0,  0.0, 0.0, 1.0);
  mat3 Ry = mat3(cy, 0.0, syw,  0.0, 1.0, 0.0,  -syw, 0.0, cy);
  R = Ry*Rp;
  return vec3(p.x, dy, dz) + R*vec3(0.0, p.y, p.z);
}
`;

// metal palette (linear) + procedural surface helpers for the fragment stage
const GLSL_SURF = /* glsl */`
vec3 metalColor(float t){
  if(t < 0.5) return vec3(0.86, 0.62, 0.30);      // brass
  if(t < 1.5) return vec3(0.82, 0.46, 0.30);      // copper
  if(t < 2.5) return vec3(0.075, 0.07, 0.068);    // blackened steel
  if(t < 3.5) return vec3(0.60, 0.60, 0.62);      // polished steel
  if(t < 4.5) return vec3(0.25, 0.22, 0.19);      // gunmetal / bronze-dark
  if(t < 5.5) return vec3(0.98, 0.80, 0.45);      // gilt
  return vec3(0.46, 0.30, 0.15);                  // aged bronze
}
const vec3 VERDIGRIS = vec3(0.045, 0.26, 0.18);
const vec3 GRIME = vec3(0.025, 0.018, 0.012);
vec3 perturbH(vec3 surf_pos, vec3 surf_norm, float h, float fDir){
  vec3 vSigmaX = dFdx(surf_pos); vec3 vSigmaY = dFdy(surf_pos);
  vec3 R1 = cross(vSigmaY, surf_norm); vec3 R2 = cross(surf_norm, vSigmaX);
  float fDet = dot(vSigmaX, R1) * fDir;
  vec2 dH = vec2(dFdx(h), dFdy(h));
  vec3 vGrad = sign(fDet) * (dH.x * R1 + dH.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
`;

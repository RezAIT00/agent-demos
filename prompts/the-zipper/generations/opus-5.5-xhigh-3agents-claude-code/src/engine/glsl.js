// Shared GLSL library. Everything here is available in every material, sky, air and volume shader.
export const GL_HEAD = /* glsl */`
precision highp float; precision highp int;
precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray;
precision highp samplerCube; precision highp sampler2DShadow;
#define PI 3.14159265359
#define TAU 6.28318530718
#define sat(x) clamp(x,0.0,1.0)
#define rot2(a) mat2(cos(a),sin(a),-sin(a),cos(a))
`;

export const GL_NOISE = /* glsl */`
uniform sampler3D uN3;              // tiling 64^3: r perlin, g worley F1 inverted, b perlin2, a white-ish value noise (all 0..1)
uvec3 pcg3(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 h33(vec3 p){ uvec3 u=pcg3(uvec3(ivec3(floor(p))+ivec3(100000))); return vec3(u)*(1.0/4294967295.0); }
vec3 h31(float p){ return h33(vec3(p,17.0,3.0)); }
vec2 h21(float p){ return h33(vec3(p,5.0,91.0)).xy; }
float h11(float p){ return h33(vec3(p,7.0,31.0)).x; }
float h12(vec2 p){ return h33(vec3(p,11.0)).x; }
vec2 h22(vec2 p){ return h33(vec3(p,23.0)).xy; }
vec3 h32(vec2 p){ return h33(vec3(p,41.0)); }
float h13(vec3 p){ return h33(p).x; }
// gradient noise, -1..1
float gn3(vec3 p){ vec3 i=floor(p),f=p-i; vec3 u=f*f*f*(f*(f*6.0-15.0)+10.0);
  #define G(o) dot(h33(i+o)*2.0-1.0,f-o)
  float r=mix(mix(mix(G(vec3(0,0,0)),G(vec3(1,0,0)),u.x),mix(G(vec3(0,1,0)),G(vec3(1,1,0)),u.x),u.y),
              mix(mix(G(vec3(0,0,1)),G(vec3(1,0,1)),u.x),mix(G(vec3(0,1,1)),G(vec3(1,1,1)),u.x),u.y),u.z);
  return r*1.15; }
float gn2(vec2 p){ vec2 i=floor(p),f=p-i; vec2 u=f*f*f*(f*(f*6.0-15.0)+10.0);
  #define G2(o) dot(h22(i+o)*2.0-1.0,f-o)
  return 1.4*mix(mix(G2(vec2(0,0)),G2(vec2(1,0)),u.x),mix(G2(vec2(0,1)),G2(vec2(1,1)),u.x),u.y); }
float vn1(float x){ float i=floor(x),f=x-i; f=f*f*(3.-2.*f); return mix(h11(i),h11(i+1.),f); }
float vn2(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float fbm3(vec3 p,int o){ float a=.5,s=0.; for(int i=0;i<o;i++){ s+=a*gn3(p); p=p*2.03+vec3(17.1,3.7,9.2); a*=.5; } return s; }
float fbm2(vec2 p,int o){ float a=.5,s=0.; for(int i=0;i<o;i++){ s+=a*gn2(p); p=mat2(1.62,1.21,-1.21,1.62)*p+vec2(7.1,3.7); a*=.5; } return s; }
float ridge2(vec2 p,int o){ float a=.5,s=0.; for(int i=0;i<o;i++){ s+=a*(1.-abs(gn2(p))*2.); p=mat2(1.62,1.21,-1.21,1.62)*p+vec2(7.1,3.7); a*=.5; } return s; }
// cheap texture noise: period 8 units; r/b perlin-like 0..1, g worley
vec4 tn(vec3 p){ return texture(uN3,p*(1.0/8.0)); }
float tfbm(vec3 p){ return (tn(p).r*.5333+tn(p*2.03+.31).r*.2667+tn(p*4.07+.77).r*.1333+tn(p*8.15+.13).r*.0667)*2.-1.; } // ~-1..1
// worley: x=F1, y=F2, z=cell hash
vec3 wor2(vec2 p){ vec2 n=floor(p),f=p-n; vec3 r=vec3(9.,9.,0.); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec3 h=h32(n+g); vec2 d=g+h.xy-f; float q=dot(d,d); if(q<r.x){r.y=r.x;r.x=q;r.z=h.z;} else if(q<r.y) r.y=q; } return vec3(sqrt(r.xy),r.z); }
vec3 wor3(vec3 p){ vec3 n=floor(p),f=p-n; vec3 r=vec3(9.,9.,0.); for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec3 g=vec3(i,j,k); vec3 h=h33(n+g); vec3 d=g+h-f; float q=dot(d,d); if(q<r.x){r.y=r.x;r.x=q;r.z=h.x;} else if(q<r.y) r.y=q; } return vec3(sqrt(r.xy),r.z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715)))); }
float luma(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
vec3 hsv(float h,float s,float v){ vec3 k=abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.; return v*mix(vec3(1.),sat(k),s); }
vec3 srgb(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }           // sRGB -> linear
vec3 srgb(float r,float g,float b){ return srgb(vec3(r,g,b)/255.); }                               // 0..255 sRGB -> linear
mat3 basis(vec3 n){ float s=n.z>=0.?1.:-1.; float a=-1./(s+n.z),b=n.x*n.y*a; return mat3(vec3(1.+s*n.x*n.x*a,s*b,-s*n.x),vec3(b,s+n.y*n.y*a,-n.y),n); }
vec3 rotAxis(vec3 v,vec3 k,float a){ float c=cos(a),s=sin(a); return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c); }
float remap(float x,float a,float b){ return sat((x-a)/(b-a)); }
// perturb normal by a height field given its screen-space value (Mikkelsen). Fragment shaders only.
#ifndef VERT
vec3 bumpN(vec3 N,vec3 P,float h,float k){ vec3 dx=dFdx(P),dy=dFdy(P); vec3 r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); float hx=dFdx(h),hy=dFdy(h); vec3 g=sign(det)*(hx*r1+hy*r2)*k; return normalize(abs(det)*N-g); }
#else
vec3 bumpN(vec3 N,vec3 P,float h,float k){ return N; }
#define fwidth(x) ((x)*0.)
#define dFdx(x) ((x)*0.)
#define dFdy(x) ((x)*0.)
#endif
`;

// World uniforms, shadows, environment, BRDF.  Included in all lit materials and in volumes.
export const GL_WORLD = /* glsl */`
uniform float uTime;        // film time in seconds (sub-frame accurate)
uniform float uFilm;        // 1 = film quality (accumulation), 0 = live
uniform vec4  uJit;         // xy per-subframe random, z = subframe index, w = subframe count
uniform vec3  uCam;         // camera position, this world's metres
uniform vec4  uView;        // xy render resolution, z = metres per pixel at 1 m distance, w = world scale relative to the camera's world
uniform vec3  uSunDir; uniform vec3 uSunCol;
uniform mat4  uShM[3]; uniform sampler2DShadow uSh0; uniform sampler2DShadow uSh1; uniform sampler2DShadow uSh2; uniform vec4 uShP; // x=cascades on, yzw=texel world size
uniform mat4  uVsM; uniform sampler2DShadow uVs; uniform vec4 uVsDir; uniform vec4 uVsCol;  // film: one random sky direction per sub-frame. VsDir.w=on
uniform samplerCube uEnv;   // prefiltered radiance, mip = roughness * 6
uniform samplerCube uIrr;   // irradiance / PI
uniform vec4 uSheet;        // this world's OWN zipper sheet plane (n,d): n.x+d>0 is the side the camera lives on
uniform vec4 uEntry;        // plane through which the camera looks INTO this world (air starts there). w=1e9 -> camera is inside
uniform vec4 uPortA[10];    // portal light samples along this world's opening: xyz = centre, w = area (m^2)
uniform vec4 uPortB[10];    // xyz = emission direction (unit), w = half width
uniform vec3 uPortCol;      // radiance coming through the opening
uniform mat4 uPsM; uniform sampler2DShadow uPs; uniform vec4 uPsP; // portal shadow: x=on, yzw light pos
uniform sampler2D uMir; uniform vec4 uMirP;  // planar mirror colour (rgb, a=valid); uMirP.x = on
uniform sampler2D uDist;    // distance (a) of the opaque scene of this world, for transparents
`;

export const GL_SHADOW = /* glsl */`
float cmpSh(sampler2DShadow s,vec3 c){ return texture(s,c); }
float pcfK(sampler2DShadow s,vec3 c,float r,float a){ // rotated 8-tap disc, r in uv
  float o=0.; float f=uFilm>.5?.35:1.; for(int i=0;i<8;i++){ float k=(float(i)+.5)/8.; float th=float(i)*2.399963+a; o+=texture(s,vec3(c.xy+sqrt(k)*r*f*vec2(cos(th),sin(th)),c.z)); } return o*.125; }
float sunShadow(vec3 p,vec3 n,vec2 fc){
  if(uShP.x<.5) return 1.;
  float a=TAU*fract(ign(fc)+uJit.x);
  float ndl=sat(1.-dot(n,uSunDir));
  for(int i=0;i<3;i++){
    if(float(i)>=uShP.x) break;
    float tx=(i==0?uShP.y:(i==1?uShP.z:uShP.w));
    vec4 c=uShM[i]*vec4(p+n*tx*(1.+2.*ndl),1.);
    vec3 q=c.xyz;
    if(all(lessThan(abs(q.xy-.5),vec2(.485)))&&q.z>0.&&q.z<1.){
      float r=(i==0?1.8:(i==1?1.5:1.3))/float(textureSize(uSh0,0).x);
      float v=i==0?pcfK(uSh0,q,r,a):(i==1?pcfK(uSh1,q,r,a):pcfK(uSh2,q,r,a));
      if(i+1>=int(uShP.x)){ vec2 e=smoothstep(.485,.42,abs(q.xy-.5)); v=mix(1.,v,e.x*e.y); }
      return v;
    }
  }
  return 1.;
}
float skyVis(vec3 p,vec3 n){ // film only: visibility toward this sub-frame's sky direction
  vec4 c=uVsM*vec4(p+n*uVsCol.w*2.,1.); if(any(greaterThan(abs(c.xy-.5),vec2(.49)))||c.z<=0.||c.z>=1.) return 1.;
  float v=texture(uVs,c.xyz); vec2 e=smoothstep(.49,.43,abs(c.xy-.5)); return mix(1.,v,e.x*e.y); }
`;

export const GL_BRDF = /* glsl */`
struct Surf {
  vec3 pos;      // position, world metres
  vec3 N;        // shading normal (unit, facing the viewer)
  vec3 Ng;       // geometric normal (unit, facing the viewer)
  vec3 V;        // toward the viewer
  vec3 albedo;   // linear diffuse reflectance (or metal F0 tint when metal=1)
  float rough;   // perceptual roughness
  float metal;
  float spec;    // dielectric F0, default 0.04
  vec3 emit;     // emitted radiance
  float ao;      // authored cavity occlusion 0..1
  vec3 sheen;    // cloth / fuzz sheen colour, 0 = off
  float sheenRough;
  vec3 trans;    // thin-surface transmittance colour (leaf, cloth, petal, fin), 0 = off
  vec3 sss;      // subsurface tint (soft wrap; skin, coral, ice), 0 = off
  float coat;    // clear coat weight (nylon gloss, wet film, lacquer)
  float coatRough;
  float shadow;  // out: sun visibility that was used
  float noPortal;// 1 = ignore portal light
};
float D_GGX(float a,float nh){ float a2=a*a; float d=(nh*a2-nh)*nh+1.; return a2/(PI*d*d+1e-7); }
float V_SG(float a,float nv,float nl){ float a2=a*a; return .5/(nl*sqrt((nv-a2*nv)*nv+a2)+nv*sqrt((nl-a2*nl)*nl+a2)+1e-5); }
vec3 F_S(vec3 f0,float u){ float f=pow(1.-u,5.); return f+f0*(1.-f); }
float D_Charlie(float r,float nh){ float i=1./max(r,.05); float s=sqrt(max(1.-nh*nh,0.)); return (2.+i)*pow(s,i)/(TAU); }
vec2 dfg(float r,float nv){ vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04); vec4 q=r*c0+c1; float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y; return vec2(-1.04,1.04)*a+q.zw; }
vec3 envSpec(vec3 r,float rough){ return textureLod(uEnv,r,rough*6.).rgb; }
vec3 irr(vec3 n){ return texture(uIrr,n).rgb; }
// one directional light of illuminance E from direction L
void litDir(Surf s,vec3 L,vec3 E,float sh,inout vec3 dif,inout vec3 spc){
  float nl=dot(s.N,L), nlc=sat(nl); vec3 H=normalize(L+s.V); float nv=abs(dot(s.N,s.V))+1e-4, nh=sat(dot(s.N,H)), vh=sat(dot(s.V,H));
  vec3 f0=mix(vec3(s.spec),s.albedo,s.metal); vec3 da=s.albedo*(1.-s.metal);
  float a=max(s.rough*s.rough,.0025);
  vec3 F=F_S(f0,vh);
  float coatF=0.; if(s.coat>0.){ float ac=max(s.coatRough*s.coatRough,.0016); coatF=(.04+.96*pow(1.-vh,5.))*s.coat; spc+=E*sh*nlc*coatF*D_GGX(ac,nh)*V_SG(ac,nv,nlc); }
  spc+=E*sh*nlc*F*D_GGX(a,nh)*V_SG(a,nv,nlc)*(1.-coatF);
  // diffuse (Burley) + soft subsurface wrap
  float fd90=.5+2.*vh*vh*s.rough; float bd=(1.+(fd90-1.)*pow(1.-nlc,5.))*(1.+(fd90-1.)*pow(1.-nv,5.));
  vec3 wrap=s.sss; vec3 dl=mix(vec3(nlc),sat((vec3(nl)+wrap)/((1.+wrap)*(1.+wrap))),step(1e-4,dot(wrap,wrap)));
  dif+=E*sh*da*dl*bd/PI*(1.-coatF);
  if(dot(s.sheen,s.sheen)>0.) spc+=E*sh*nlc*s.sheen*D_Charlie(s.sheenRough,nh)/(4.*(nlc+nv-nlc*nv)+1e-3);
  if(dot(s.trans,s.trans)>0.) dif+=E*sh*s.trans*sat(-nl*.85+.15)/PI*(.6+.8*pow(sat(dot(-s.V,L)),4.));
}
#ifndef PORTAL_PATTERN
vec3 portalPattern(vec3 p,vec3 n){ return vec3(1.); }
#endif
// light from the next world, through the opening (strip of discs). Returns irradiance-like E and mean direction.
vec3 portalE(vec3 p,vec3 n,out vec3 Lm){
  vec3 e=vec3(0.); Lm=vec3(0.); if(dot(uPortCol,uPortCol)<=0.) return e;
  float s=0.; for(int i=0;i<10;i++){ vec4 A=uPortA[i]; if(A.w<=0.) continue; vec3 d=A.xyz-p; float r2=dot(d,d); vec3 l=d*inversesqrt(r2+1e-6); float c2=sat(dot(-l,uPortB[i].xyz)); float f=A.w*c2/(PI*r2+A.w); float nl=sat(dot(n,l)*.85+.15); s+=f*nl; Lm+=l*f; }
  Lm=normalize(Lm+1e-5);
  float sh=1.; if(uPsP.x>.5){ vec4 c=uPsM*vec4(p+n*.002*length(uPsP.yzw-p),1.); vec3 q=c.xyz/c.w; if(c.w>0.&&all(lessThan(abs(q.xy-.5),vec2(.49)))&&q.z>0.&&q.z<1.) sh=texture(uPs,q); }
  return uPortCol*s*PI*sh;
}
`;
// the final assembly lives in material.js

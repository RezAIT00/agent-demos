// ===================================================================================
// 09e GLSL — one-time bakes: tileable noise, sky/dock environment cubes, GGX prefilter, BRDF LUT
// ===================================================================================
const FS_NOISEGEN = `
in vec2 vUV; out vec4 oCol;
float hp(vec2 p, float per){ p=mod(p,per); vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vn(vec2 p, float per){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hp(i,per),hp(i+vec2(1,0),per),u.x),mix(hp(i+vec2(0,1),per),hp(i+vec2(1,1),per),u.x),u.y); }
float fbm(vec2 p, float per, int oct, float seed){ float s=0., a=0.5, n=0.; for(int i=0;i<8;i++){ if(i>=oct) break; s+=a*vn(p+seed*17.0,per); n+=a; p*=2.0; per*=2.0; a*=0.5; } return s/n; }
void main(){
  vec2 p=vUV;
  float r=fbm(p*8.0, 8.0, 6, 0.0);
  float g=fbm(p*16.0, 16.0, 5, 3.0);
  float b=fbm(p*4.0, 4.0, 7, 7.0); b=smoothstep(0.2,0.8,b);
  float a=fbm(p*32.0, 32.0, 4, 11.0);
  oCol=vec4(r,g,b,a);
}`;
const VS_CUBE = `out vec3 vDir; uniform int uFace; uniform float uTexel;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2)*2.0-1.0; gl_Position=vec4(p,0,1);
  vec3 d; if(uFace==0) d=vec3(1,-p.y,-p.x); else if(uFace==1) d=vec3(-1,-p.y,p.x); else if(uFace==2) d=vec3(p.x,1,p.y); else if(uFace==3) d=vec3(p.x,-1,-p.y); else if(uFace==4) d=vec3(p.x,-p.y,1); else d=vec3(-p.x,-p.y,-1);
  vDir=d; }`;
const FS_SKYCUBE = `
${GLSL_COMMON}
${GLSL_SKY}
in vec3 vDir; out vec4 oCol; uniform int uMode;
vec3 dockEnv(vec3 d){
  d=normalize(d); vec3 c=vec3(0.010,0.009,0.008);
  // sodium lamp rows on walls (bands at elevations), warm
  float el=d.y; float az=atan(d.z,d.x);
  float rows=exp(-pow((el-0.15)/0.05,2.0))+exp(-pow((el-0.42)/0.05,2.0))*0.8+exp(-pow((el-0.7)/0.06,2.0))*0.5;
  float lamps=pow(0.5+0.5*cos(az*14.0),24.0);
  c+=vec3(1.0,0.5,0.14)*rows*lamps*6.0+vec3(0.5,0.25,0.08)*rows*0.18;
  // ceiling skylight slots (storm grey)
  if(el>0.75){ float sl=step(0.6,fract(d.x/max(d.y,0.1)*1.5)); c+=vec3(0.04,0.045,0.06)*sl*0.8; }
  // wet floor glow
  if(el<0.0) c=vec3(0.02,0.012,0.006)+vec3(0.3,0.14,0.04)*exp(-pow((el+0.1)/0.08,2.0))*0.4;
  // door opening (bright, towards +x)
  c+=vec3(0.9,0.4,0.15)*smoothstep(0.85,0.97,d.x)*smoothstep(0.5,0.0,abs(el-0.1))*0.6;
  return c;
}
void main(){ oCol=vec4(uMode==0?skyColor(vDir,true):dockEnv(vDir),1.0); }`;
const GLSL_IMPORTANCE = `
vec2 hammersley(uint i, uint N){ uint b=i; b=(b<<16u)|(b>>16u); b=((b&0x55555555u)<<1u)|((b&0xAAAAAAAAu)>>1u); b=((b&0x33333333u)<<2u)|((b&0xCCCCCCCCu)>>2u); b=((b&0x0F0F0F0Fu)<<4u)|((b&0xF0F0F0F0u)>>4u); b=((b&0x00FF00FFu)<<8u)|((b&0xFF00FF00u)>>8u); return vec2(float(i)/float(N), float(b)*2.3283064365386963e-10); }
vec3 importanceGGX(vec2 xi, vec3 n, float a){ float phi=2.0*PI*xi.x; float ct=sqrt((1.0-xi.y)/(1.0+(a*a-1.0)*xi.y)); float st=sqrt(1.0-ct*ct);
  vec3 h=vec3(st*cos(phi),st*sin(phi),ct); vec3 up=abs(n.z)<0.999?vec3(0,0,1):vec3(1,0,0); vec3 tx=normalize(cross(up,n)); vec3 ty=cross(n,tx); return normalize(tx*h.x+ty*h.y+n*h.z); }
`;
const FS_PREFILTER = `
#define PI 3.14159265359
${GLSL_IMPORTANCE}
float D_GGX2(float NoH, float a){ float a2=a*a; float f=(NoH*a2-NoH)*NoH+1.0; return a2/(PI*f*f); }
in vec3 vDir; out vec4 oCol; uniform samplerCube uSrc; uniform float uRough; uniform float uSrcRes;
void main(){ vec3 N=normalize(vDir); vec3 V=N; vec3 acc=vec3(0); float w=0.0; float a=max(uRough*uRough,0.002);
  const uint NS=256u;
  for(uint i=0u;i<NS;i++){ vec2 xi=hammersley(i,NS); vec3 H=importanceGGX(xi,N,a); vec3 L=normalize(2.0*dot(V,H)*H-V); float NoL=dot(N,L);
    if(NoL>0.0){ float NoH=max(dot(N,H),0.0); float pdf=D_GGX2(NoH,a)*0.25+1e-4; float saTexel=4.0*PI/(6.0*uSrcRes*uSrcRes); float saSample=1.0/(float(NS)*pdf);
      float mip=uRough==0.0?0.0:0.5*log2(saSample/saTexel)+1.0; acc+=min(textureLod(uSrc,L,mip).rgb,vec3(80.0))*NoL; w+=NoL; } }
  oCol=vec4(acc/max(w,1e-4),1.0); }`;
const FS_IRRAD = `
#define PI 3.14159265359
in vec3 vDir; out vec4 oCol; uniform samplerCube uSrc;
void main(){ vec3 N=normalize(vDir); vec3 up=abs(N.y)<0.999?vec3(0,1,0):vec3(1,0,0); vec3 r=normalize(cross(up,N)); up=cross(N,r);
  vec3 acc=vec3(0); float n=0.0;
  for(float phi=0.0;phi<2.0*PI;phi+=0.08){ for(float th=0.0;th<0.5*PI;th+=0.06){ vec3 t=vec3(sin(th)*cos(phi),sin(th)*sin(phi),cos(th)); vec3 s=t.x*r+t.y*up+t.z*N;
    acc+=min(textureLod(uSrc,s,4.0).rgb,vec3(30.0))*cos(th)*sin(th); n+=1.0; } }
  oCol=vec4(PI*acc/n,1.0); }`;
const FS_BRDFLUT = `
#define PI 3.14159265359
${GLSL_IMPORTANCE}
in vec2 vUV; out vec4 oCol;
float G1(float NoV, float k){ return NoV/(NoV*(1.0-k)+k); }
void main(){ float NoV=max(vUV.x,1e-3), rough=vUV.y; vec3 V=vec3(sqrt(1.0-NoV*NoV),0.0,NoV); vec3 N=vec3(0,0,1); float A=0.0,B=0.0; float a=rough*rough; float k=a/2.0;
  const uint NS=512u; for(uint i=0u;i<NS;i++){ vec2 xi=hammersley(i,NS); vec3 H=importanceGGX(xi,N,a); vec3 L=normalize(2.0*dot(V,H)*H-V);
    float NoL=max(L.z,0.0), NoH=max(H.z,0.0), VoH=max(dot(V,H),0.0); if(NoL>0.0){ float G=G1(NoV,k)*G1(NoL,k); float Gv=G*VoH/(NoH*NoV); float Fc=pow(1.0-VoH,5.0); A+=(1.0-Fc)*Gv; B+=Fc*Gv; } }
  oCol=vec4(A/float(NS),B/float(NS),0,1); }`;

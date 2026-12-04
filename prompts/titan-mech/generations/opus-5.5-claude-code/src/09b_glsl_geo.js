// ===================================================================================
// 09b GLSL — geometry passes: skinned rigid meshes, terrain, instanced rocks, shadows
// ===================================================================================
const GLSL_BONES = `
uniform sampler2D uBones;
mat4 boneMat(int i){ return mat4(texelFetch(uBones,ivec2(i*4,0),0),texelFetch(uBones,ivec2(i*4+1,0),0),texelFetch(uBones,ivec2(i*4+2,0),0),texelFetch(uBones,ivec2(i*4+3,0),0)); }
`;
const GLSL_GBUF_OUT = `
layout(location=0) out vec4 oAlb;   // albedo, ssr/wet
layout(location=1) out vec4 oNrm;   // normal, rough
layout(location=2) out vec4 oEmi;   // emissive, metal
layout(location=3) out vec4 oDep;   // linear depth, ao
vec3 perturbN(vec3 n, vec3 pos, float h){ vec3 dpx=dFdx(pos), dpy=dFdy(pos); float dhx=dFdx(h), dhy=dFdy(h);
  vec3 r1=cross(dpy,n), r2=cross(n,dpx); float det=dot(dpx,r1); vec3 g=sign(det)*(dhx*r1+dhy*r2); return normalize(abs(det)*n-g); }
`;

// ---------------- rigid-skinned mesh (mech, dock, cockpit) ----------------
const VS_MESH = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUV;
layout(location=3) in vec4 aMatA; layout(location=4) in vec4 aMatB; layout(location=5) in float aBone;
${GLSL_BONES}
uniform mat4 uViewProj; uniform mat4 uView;
out vec3 vW; out vec3 vN; out vec3 vL; out vec2 vUV; flat out vec4 vMA; out vec4 vMB; out float vVD; flat out int vBone;
void main(){
  int b=int(aBone+0.5); mat4 m=boneMat(b);
  vec4 w=m*vec4(aPos,1.0); vW=w.xyz; vN=normalize(mat3(m)*aNrm); vL=aPos; vUV=aUV; vMA=aMatA; vMB=aMatB; vBone=b;
  vVD=-(uView*w).z;
  gl_Position=uViewProj*w;
}`;
const FS_MESH = `
${GLSL_COMMON}
${GLSL_GBUF_OUT}
in vec3 vW; in vec3 vN; in vec3 vL; in vec2 vUV; flat in vec4 vMA; in vec4 vMB; in float vVD; flat in int vBone;
uniform sampler2D uNoise; uniform sampler2D uDecals; uniform sampler2D uInstr;
uniform vec4 uEmitG[12]; uniform float uTime; uniform float uDust; uniform vec4 uDockBox;
float tn(vec3 p, float s){ // triplanar noise from texture (object space)
  vec3 w=abs(normalize(vN)); w=pow(w,vec3(4.0)); w/=w.x+w.y+w.z;
  return texture(uNoise,p.yz*s).r*w.x+texture(uNoise,p.xz*s).r*w.y+texture(uNoise,p.xy*s).r*w.z; }
vec4 tn4(vec3 p, float s){ vec3 w=abs(normalize(vN)); w=pow(w,vec3(4.0)); w/=w.x+w.y+w.z;
  return texture(uNoise,p.yz*s)*w.x+texture(uNoise,p.xz*s)*w.y+texture(uNoise,p.xy*s)*w.z; }
void main(){
  int type=int(vMA.w+0.5); vec3 base=vMA.rgb; float rough=vMB.x, metal=vMB.y, edge=vMB.z, seed=vMB.w;
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  vec3 alb=base; vec3 emi=vec3(0); float wet=0.0; float h=0.0; float ao=1.0;
  vec4 N1=tn4(vL+seed*3.7, 0.11); vec4 N2=tn4(vL*1.0+seed*1.3, 0.47); vec4 N3=tn4(vL, 1.9);
  if(type==0 || type==5){ // painted armour / hazard
    vec3 paint=base;
    if(type==5){ float st=step(0.5,fract((vUV.x+vUV.y)*0.55)); paint=mix(vec3(0.02,0.02,0.02),vec3(0.62,0.45,0.04),st); }
    // panel lines from face uv (metres)
    vec2 pu=vUV/vec2(2.7+hash11(seed)*1.5, 1.9+hash11(seed+3.)*1.4)+hash11(seed+7.); vec2 fp=abs(fract(pu)-0.5);
    float pl=smoothstep(0.485,0.495,max(fp.x,fp.y)*(1.0-edge)); h-=pl*0.6;
    // rivets along panel lines
    vec2 rv=fract(vUV*1.6+0.5)-0.5; float riv=(1.0-smoothstep(0.06,0.09,length(rv)))*smoothstep(0.42,0.47,max(fp.x,fp.y)); h+=riv*0.5;
    // wear
    float chip=smoothstep(0.56,0.62, N2.r*0.7+N3.g*0.45+edge*0.42 - (1.0-edge)*0.12);
    float scuff=smoothstep(0.55,0.75,N1.b)*0.5;
    float grime=smoothstep(0.3,0.9,N1.g*0.8+ (0.5-vL.y*0.02))*0.55;
    float streak=texture(uNoise,vec2(vL.x*0.6+vL.z*0.6,vL.y*0.05)+seed).g; grime=max(grime, smoothstep(0.55,0.85,streak)*0.4);
    alb=paint*(1.0-grime*0.45)*(0.88+0.24*N3.r);
    alb=mix(alb, paint*0.6+vec3(0.03), pl*0.8);
    rough=mix(0.45+N1.a*0.25, 0.75, grime*0.6); rough=mix(rough,0.3,scuff*0.4);
    metal=0.0;
    if(chip>0.0){ alb=mix(alb, vec3(0.42,0.41,0.40)*(0.7+0.3*N3.b), chip); metal=mix(0.,1.,chip); rough=mix(rough,0.32+N3.a*0.2,chip); h-=chip*0.25; }
    ao=1.0-pl*0.5;
  } else if(type==1){ // dark steel
    alb=base*(0.75+0.5*N2.r); rough=clamp(rough+(N1.g-0.5)*0.3,0.15,0.9); metal=1.0;
    float rr=smoothstep(0.6,0.8,N1.r*0.6+N3.b*0.5); alb=mix(alb,vec3(0.18,0.1,0.06),rr*0.4); rough=mix(rough,0.85,rr*0.5);
    h=N3.r*0.15;
  } else if(type==2){ // chrome piston rod
    alb=vec3(0.9,0.9,0.92); metal=1.0; rough=0.06+N3.g*0.06;
    float oil=smoothstep(0.55,0.8,texture(uNoise,vec2(vUV.x*0.3,vUV.y*0.08)+seed).r); alb*=1.0-oil*0.55; rough+=oil*0.12;
  } else if(type==3){ // rubber / hose
    alb=vec3(0.025)+base*0.2; rough=0.75+N2.r*0.15; metal=0.0;
    h=sin(vUV.y*18.0)*0.3;
  } else if(type==4 || type==14){ // emissive group
    int g=int(rough+0.5); vec4 eg=uEmitG[g]; emi=base*eg.rgb*eg.a; alb=base*0.2; rough=0.25; metal=0.0;
    if(type==14){ emi*=0.6+0.4*smoothstep(0.0,0.8,N3.r+0.5); }
  } else if(type==7){ // concrete
    float n1=N1.r, n2=N2.g; alb=base*(0.62+0.5*n1)*(0.9+0.2*N3.r); rough=0.82+0.1*n2; metal=0.0;
    float stain=smoothstep(0.5,0.85,N1.b*0.9+N2.a*0.3); alb*=1.0-stain*0.45;
    // formwork lines
    vec2 fp=abs(fract(vUV/vec2(4.0,2.4))-0.5); float fl=smoothstep(0.488,0.497,max(fp.x,fp.y)); alb*=1.0-fl*0.35; h-=fl*0.4;
    h+=n2*0.25;
    // wet floor & puddles (inside dock, near y=0, facing up)
    if(n.y>0.9 && vW.y<0.3 && seed>0.5){
      float pud=smoothstep(0.48,0.56, texture(uNoise,vW.xz*0.018).r*0.8+texture(uNoise,vW.xz*0.07).g*0.35);
      float damp=0.55+0.45*pud; alb*=mix(0.75,0.45,pud); rough=mix(0.45,0.03,pud); wet=mix(0.45,1.0,pud); h*=1.0-pud;
      // painted floor markings
      float lines=step(abs(vW.z-18.0),0.25)+step(abs(vW.z+18.0),0.25)+step(abs(fract(vW.x/16.0)-0.5)*16.0,0.2)*step(abs(vW.z),18.0)*0.0;
      float hz=step(0.5,fract((vW.x+vW.z)*0.35))*step(abs(abs(vW.z)-19.5),1.0);
      alb=mix(alb, vec3(0.55,0.4,0.05)*(0.6+0.4*N3.r), clamp(lines+hz,0.,1.)*(1.0-pud*0.5)*0.85);
    }
  } else if(type==8){ // oily joint metal
    alb=base*(0.6+0.6*N2.r); metal=1.0; float oil=smoothstep(0.45,0.7,N1.r*0.7+N3.g*0.4); alb=mix(alb,vec3(0.02,0.018,0.015),oil*0.85); rough=mix(0.45,0.12,oil); h=N3.b*0.2;
  } else if(type==9){ // decal (alpha tested glyph strips)
    int cell=int(seed+0.5); vec2 cuv=(vec2(cell%8, 7-cell/8)+clamp(vUV,0.002,0.998))/8.0; float a=texture(uDecals,cuv).r;
    float wear=N3.r*0.6+N2.g*0.5; if(a<0.5 || wear>0.82) discard; alb=base*(0.85+0.15*N2.r); rough=0.5; metal=0.0;
  } else if(type==10){ // grating
    vec2 g=fract(vUV*vec2(3.0,8.0)); if(g.y>0.22 && g.x>0.12) discard; alb=base*(0.8+0.4*N2.r); metal=1.0; rough=0.55;
  } else if(type==12){ // rusty structural steel
    float r1=smoothstep(0.4,0.75,N1.r*0.7+N2.b*0.5+edge*0.2); alb=mix(base,vec3(0.22,0.11,0.05)*(0.7+0.6*N3.r),r1); metal=mix(0.85,0.2,r1); rough=mix(0.45,0.9,r1);
    vec2 pu=abs(fract(vUV/vec2(3.0,3.0))-0.5); float pl=smoothstep(0.485,0.495,max(pu.x,pu.y)); alb*=1.0-pl*0.5; h=N3.r*0.3-pl*0.4;
  } else if(type==13){ // instrument screen
    int cell=int(seed+0.5); vec2 cuv=(vec2(cell%4, 3-cell/4)+clamp(vUV,0.002,0.998))/4.0; vec3 sc=texture(uInstr,cuv).rgb;
    emi=sc*uEmitG[6].a*2.2; alb=vec3(0.01); rough=0.15; metal=0.0;
  } else if(type==6){ discard; }
  // dust coat: upward facing and low parts (mech feet), plus fine ash
  float up=smoothstep(0.55,0.95,n.y);
  float dustAmt=uDust*(up*0.6+smoothstep(7.0,0.0,vW.y- (vBone>0?0.0:0.0))*0.0)*smoothstep(0.35,0.7,N1.g+0.2);
  if(type!=4 && type!=13 && type!=14 && type!=7){ alb=mix(alb,vec3(0.22,0.2,0.18),dustAmt); rough=mix(rough,0.9,dustAmt); metal*=1.0-dustAmt; }
  if(h!=0.0) n=perturbN(n, vW, h*0.04);
  oAlb=vec4(alb, wet); oNrm=vec4(n, clamp(rough,0.02,1.0)); oEmi=vec4(emi, metal); oDep=vec4(vVD, ao, 0, 1);
}`;

// ---------------- terrain ----------------
const GLSL_TERRAIN_H = `
uniform sampler2D uHNear; uniform sampler2D uHFar; uniform vec4 uNearXf; uniform vec4 uFarXf; // x0,z0,1/size,N
uniform vec4 uCrA[48]; uniform vec4 uCrB[48]; uniform int uNCr; uniform float uTime; uniform vec4 uShock[8];
float hBil(sampler2D t, vec2 uv, float N){ vec2 p=uv*(N-1.0); vec2 i=floor(p); vec2 f=p-i; ivec2 ii=ivec2(i);
  float a=texelFetch(t,ii,0).r, b=texelFetch(t,ii+ivec2(1,0),0).r, c=texelFetch(t,ii+ivec2(0,1),0).r, d=texelFetch(t,ii+ivec2(1,1),0).r;
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float nearW(vec2 xz){ vec2 uv=(xz-uNearXf.xy)*uNearXf.z; vec2 e=min(uv,1.0-uv); return smoothstep(0.0,0.03,min(e.x,e.y)); }
float baseH(vec2 xz){
  vec2 uvn=(xz-uNearXf.xy)*uNearXf.z; vec2 uvf=clamp((xz-uFarXf.xy)*uFarXf.z,0.0,0.9999);
  float hf=hBil(uHFar,uvf,uFarXf.w);
  if(uvn.x>0.0 && uvn.y>0.0 && uvn.x<0.9999 && uvn.y<0.9999){ float hn=hBil(uHNear,uvn,uNearXf.w); return mix(hf,hn,nearW(xz)); }
  return hf; }
float craters(vec2 xz){ float s=0.0; for(int i=0;i<48;i++){ if(i>=uNCr) break; s+=craterH(uCrA[i],uCrB[i],xz,uTime);} return s; }
float shock(vec2 xz){ float s=0.0; for(int i=0;i<8;i++){ vec4 k=uShock[i]; float age=uTime-k.z; if(age<0.0||age>2.5||k.w<=0.0) continue;
   float r=length(xz-k.xy); float R=6.0+70.0*age; float df=r-R; float env=exp(-df*df/(10.0+age*30.0));
   s+=k.w*0.16*env*sin(df*0.9)*exp(-age*1.4)*smoothstep(5.0,9.0,r)/(1.0+r*0.02); } return s; }
float terrH(vec2 xz){ return baseH(xz)+craters(xz)+shock(xz); }
`;
const VS_TERRAIN = `
layout(location=0) in vec3 aPos;
${GLSL_COMMON}
${GLSL_TERRAIN_H}
uniform mat4 uViewProj; uniform mat4 uView; uniform vec4 uGrid; // x0,z0,step, yOffset
out vec3 vW; out float vVD;
void main(){
  vec2 xz=uGrid.xy+aPos.xz*uGrid.z; float h=terrH(xz)+uGrid.w; vec4 w=vec4(xz.x,h,xz.y,1.0);
  vW=w.xyz; vVD=-(uView*w).z; gl_Position=uViewProj*w;
}`;
const FS_TERRAIN = `
${GLSL_COMMON}
${GLSL_TERRAIN_H}
${GLSL_GBUF_OUT}
in vec3 vW; in float vVD;
uniform sampler2D uNNear; uniform sampler2D uNFar; uniform sampler2D uNoise; uniform vec4 uHole; uniform vec4 uHole2; uniform vec3 uCamPos;
vec3 craterNormal(vec2 xz, out float crMask, out float crack, out float fresh){
  crMask=0.0; crack=0.0; fresh=0.0; float e=0.12; vec2 g=vec2(0);
  for(int i=0;i<48;i++){ if(i>=uNCr) break; vec4 A=uCrA[i], B=uCrB[i]; vec2 dd=xz-A.xy; float r=length(dd); if(r>34.0 || uTime<B.y) continue;
    float c0=craterH(A,B,xz,uTime); g.x+=craterH(A,B,xz+vec2(e,0),uTime)-c0; g.y+=craterH(A,B,xz+vec2(0,e),uTime)-c0;
    float cs=cos(-A.z), sn=sin(-A.z); vec2 l=vec2(dd.x*cs-dd.y*sn, dd.x*sn+dd.y*cs)/A.w; float d=footSDF(l)*A.w;
    float age=uTime-B.y; float gr=smoothstep(0.0,0.16,age);
    crMask=max(crMask, smoothstep(0.6,-0.6,d)*gr);
    fresh=max(fresh, smoothstep(3.5,0.0,d)*gr);
    // radial cracks
    float ang=atan(dd.y,dd.x); float wob=fbmv(vec2(r*0.25,ang*3.0)+B.z*10.0,3)*0.35;
    float nA=14.0+floor(B.z*6.0); float a2=(ang+wob)*nA/(2.0*PI)+B.z*5.0; float fa=abs(fract(a2)-0.5)*2.0*PI*r/nA;
    float len=(9.0+B.x*13.0)*(0.5+0.8*hash11(floor(a2)+B.z*31.0)); float wdt=mix(0.16,0.02,smoothstep(0.0,len,r));
    float rc=(1.0-smoothstep(0.0,wdt,fa))*smoothstep(len,len*0.6,r)*smoothstep(-0.5,1.2,d);
    // concentric fractures
    float cc=(1.0-smoothstep(0.0,0.06,abs(fract(d*0.42+fbmv(vec2(ang*4.0,r*0.2),2)*0.3)-0.5)))*smoothstep(7.0,1.0,d)*smoothstep(0.0,0.8,d)*0.7;
    crack=max(crack,max(rc,cc)*gr);
  }
  return vec3(-g.x/e,1.0,-g.y/e);
}
void main(){
  vec2 xz=vW.xz;
  if(uHole.z>0.0 && all(greaterThan(xz,uHole.xy)) && all(lessThan(xz,uHole.zw))) discard;
  if(uHole2.z>0.0 && all(greaterThan(xz,uHole2.xy)) && all(lessThan(xz,uHole2.zw))) discard;
  vec2 uvn=(xz-uNearXf.xy)*uNearXf.z; vec2 uvf=clamp((xz-uFarXf.xy)*uFarXf.z,0.0,1.0);
  vec3 nf=texture(uNFar,uvf).xyz*2.0-1.0; vec3 nb=nf;
  if(uvn.x>0.0&&uvn.y>0.0&&uvn.x<1.0&&uvn.y<1.0){ vec3 nn=texture(uNNear,uvn).xyz*2.0-1.0; nb=normalize(mix(nf,nn,nearW(xz))); }
  float crMask, crack, fresh; vec3 cg=craterNormal(xz,crMask,crack,fresh);
  vec3 n=normalize(vec3(nb.x/nb.y+cg.x-1.0+1.0, 1.0, nb.z/nb.y+cg.z)*vec3(1,1,1));
  n=normalize(vec3(nb.x/max(nb.y,0.2)+cg.x, 1.0, nb.z/max(nb.y,0.2)+cg.z));
  // ---- material ----
  float dist=vVD;
  vec3 vo=voronoiEdge(xz/6.5); float slabEdge=1.0-smoothstep(0.0,0.06,vo.x);
  vec3 vo2=voronoiEdge(xz/2.1+vec2(31.0,-7.0)); float fine=1.0-smoothstep(0.0,0.04,vo2.x);
  vec4 T1=texture(uNoise,xz*0.013), T2=texture(uNoise,xz*0.11), T3=texture(uNoise,xz*0.6), T4=texture(uNoise,xz*2.7);
  float slope=1.0-n.y;
  // ash where flat & in dunes (lighter), basalt on slopes & slabs
  float ash=smoothstep(0.35,0.65,T1.r*0.7+T2.g*0.4+0.1-slope*1.8);
  ash*=1.0-fresh*0.6;
  vec3 basalt=vec3(0.052,0.048,0.046)*(0.75+0.5*T2.b)*(0.85+0.3*T3.r);
  basalt=mix(basalt, vec3(0.085,0.06,0.045), smoothstep(0.6,0.9,T1.g)*0.6); // iron oxide
  vec3 ashc=vec3(0.16,0.15,0.14)*(0.8+0.35*T2.a)*(0.9+0.2*T4.r);
  vec3 alb=mix(basalt, ashc, ash);
  float rough=mix(0.78,0.95,ash);
  // slab cracks (columnar jointing)
  float jc=max(slabEdge,fine*0.6)*(1.0-ash*0.85);
  alb*=1.0-jc*0.6;
  // gravel speckle
  float grav=smoothstep(0.6,0.8,T4.g)*(0.4+ash*0.6); alb=mix(alb, vec3(0.03), grav*0.5);
  float h=(T3.r*0.6+T4.b*0.4)*0.5 - jc*0.5 + grav*0.3;
  // crater: exposed fresh rock (lighter, crushed), darker crack lines
  alb=mix(alb, vec3(0.11,0.1,0.095)*(0.8+0.4*T3.g), crMask*0.6);
  alb=mix(alb, alb*1.25+0.015, fresh*(1.0-crMask)*0.5);
  alb*=1.0-crack*0.8; h-=crack*0.8;
  // ash on everything far away to reduce aliasing
  // dock apron concrete near door (graded gravel)
  if(dist<90.0) n=perturbN(n, vW, h*0.05*(1.0-smoothstep(30.0,90.0,dist)));
  oAlb=vec4(alb,0.0); oNrm=vec4(n,rough); oEmi=vec4(0,0,0,0); oDep=vec4(vVD,1.0-jc*0.35-crack*0.4,1,1);
}`;

// ---------------- instanced rocks / debris ----------------
const VS_ROCK = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm;
layout(location=6) in vec4 aIPos; layout(location=7) in vec4 aIRot; layout(location=8) in vec4 aIScl;
uniform mat4 uViewProj; uniform mat4 uView;
out vec3 vW; out vec3 vN; out vec3 vL; out float vVD; flat out vec4 vInfo;
vec3 qrot(vec4 q, vec3 v){ return v+2.0*cross(q.xyz, cross(q.xyz,v)+q.w*v); }
void main(){
  vec3 lp=aPos*aIScl.xyz; vec3 w=aIPos.xyz+qrot(aIRot,lp); vN=normalize(qrot(aIRot,aNrm/aIScl.xyz)); vL=aPos*2.0+aIPos.w*17.0; vInfo=vec4(aIPos.w,aIScl.w,0,0);
  vW=w; vVD=-(uView*vec4(w,1)).z; gl_Position=uViewProj*vec4(w,1);
}`;
const FS_ROCK = `
${GLSL_COMMON}
${GLSL_GBUF_OUT}
in vec3 vW; in vec3 vN; in vec3 vL; in float vVD; flat in vec4 vInfo;
uniform sampler2D uNoise;
void main(){
  vec3 n=normalize(vN);
  vec3 w=pow(abs(n),vec3(4.0)); w/=w.x+w.y+w.z;
  vec4 a=texture(uNoise,vL.yz*0.4)*w.x+texture(uNoise,vL.xz*0.4)*w.y+texture(uNoise,vL.xy*0.4)*w.z;
  vec4 b=texture(uNoise,vL.yz*1.7)*w.x+texture(uNoise,vL.xz*1.7)*w.y+texture(uNoise,vL.xy*1.7)*w.z;
  float hue=hash11(vInfo.x);
  vec3 alb=mix(vec3(0.05,0.047,0.045),vec3(0.075,0.058,0.046),hue)*(0.7+0.6*a.r)*(0.85+0.3*b.g);
  float dusty=smoothstep(0.3,0.9,n.y)*smoothstep(0.4,0.7,a.g)*vInfo.y; alb=mix(alb,vec3(0.15,0.14,0.13),dusty);
  float h=b.r*0.5+a.b*0.5; n=perturbN(n,vW,h*0.03);
  oAlb=vec4(alb,0); oNrm=vec4(n,0.8+0.15*b.a); oEmi=vec4(0); oDep=vec4(vVD,0.85,0,1);
}`;

// ---------------- shadow passes ----------------
const VS_MESH_SHADOW = `
layout(location=0) in vec3 aPos; layout(location=3) in vec4 aMatA; layout(location=5) in float aBone;
${GLSL_BONES}
uniform mat4 uViewProj; flat out int vType;
void main(){ vType=int(aMatA.w+0.5); gl_Position=uViewProj*(boneMat(int(aBone+0.5))*vec4(aPos,1.0)); }`;
const FS_MESH_SHADOW = `flat in int vType; void main(){ if(vType==6||vType==9) discard; }`;
const VS_TERRAIN_SHADOW = `
layout(location=0) in vec3 aPos;
${GLSL_COMMON}
${GLSL_TERRAIN_H}
uniform mat4 uViewProj; uniform vec4 uGrid;
void main(){ vec2 xz=uGrid.xy+aPos.xz*uGrid.z; gl_Position=uViewProj*vec4(xz.x,terrH(xz)+uGrid.w,xz.y,1.0); }`;
const VS_ROCK_SHADOW = `
layout(location=0) in vec3 aPos; layout(location=6) in vec4 aIPos; layout(location=7) in vec4 aIRot; layout(location=8) in vec4 aIScl;
uniform mat4 uViewProj; vec3 qrot(vec4 q, vec3 v){ return v+2.0*cross(q.xyz, cross(q.xyz,v)+q.w*v); }
void main(){ gl_Position=uViewProj*vec4(aIPos.xyz+qrot(aIRot,aPos*aIScl.xyz),1.0); }`;
const FS_EMPTY = `void main(){}`;

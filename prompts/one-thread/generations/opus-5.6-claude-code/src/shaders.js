// ---------------------------------------------------------------------------
// shaders.js
// 1. LAY   : evaluates where every point of the thread is at time t (closed form, no history)
// 2. STRIP : draws the thread. One gl.TRIANGLE_STRIP, one drawArrays call, start to end.
// ---------------------------------------------------------------------------
const GL_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
const int TW=2048; const int NP=TW*TW; const float PI=3.14159265359, TAU=6.28318530718;
ivec2 tc(int i){return ivec2(i&2047,i>>11);}
float sat(float x){return clamp(x,0.,1.);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h11(i),h11(i+1.),f);}
float vn2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;

const VS_FULL = GL_HEAD + `out vec2 vUV;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUV=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

// ---------------------------------------------------------------- LAY
const FS_LAY = GL_HEAD + `
uniform sampler2D uPA,uCA,uMA,uGA,uPB,uCB,uMB,uGB,uTL;
uniform int uKA,uKB,uStride; const int uFly=@FLYK; uniform float uT,uRad;
uniform mat4 uSA,uSB; uniform float uSAr,uSBr;
uniform vec4 uK[14]; uniform vec4 uF[8];
uniform vec4 uHero; uniform vec4 uL[5]; uniform vec4 uGrab,uHand,uHandN; // grab: index, half-width, strength, -
layout(location=0) out vec4 oP; layout(location=1) out vec4 oQ; layout(location=2) out vec4 oC;
vec3 octD(vec2 e){e=(e*255.-128.)/127.;vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.);return normalize(v);}
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);}
struct S{vec3 p;vec3 n;float m;float g;};
//@DEFORM
S form(sampler2D tp,sampler2D tm,sampler2D tg,int kind,mat4 sim,int i){
  i=clamp(i,0,NP-1); ivec2 q=tc(i); vec4 P=texelFetch(tp,q,0),M=texelFetch(tm,q,0);
  int gi=int(floor(P.w)),g0=gi&1023,g1=(gi>>10)&1023; float w=(floor(M.z*255.+.5)*16.+fract(P.w)*16.)/4095.;
  S s; s.p=P.xyz; s.n=octD(M.xy); s.m=M.w; s.g=float(g0);
  vec3 p0=s.p,n0=s.n; vec4 e0=texelFetch(tg,ivec2(3,g0),0),f0=texelFetch(tg,ivec2(4,g0),0); predeform(kind,p0,n0,e0,f0,s.m,i);
  vec4 a=texelFetch(tg,ivec2(0,g0),0),b=texelFetch(tg,ivec2(1,g0),0),c=texelFetch(tg,ivec2(2,g0),0);
  vec4 p4=vec4(p0,1.); vec3 r=vec3(dot(a,p4),dot(b,p4),dot(c,p4)),n=vec3(dot(a.xyz,n0),dot(b.xyz,n0),dot(c.xyz,n0));
  if(g1!=g0){ vec3 p1=s.p,n1=s.n; vec4 e1=texelFetch(tg,ivec2(3,g1),0),f1=texelFetch(tg,ivec2(4,g1),0); predeform(kind,p1,n1,e1,f1,s.m,i);
    a=texelFetch(tg,ivec2(0,g1),0);b=texelFetch(tg,ivec2(1,g1),0);c=texelFetch(tg,ivec2(2,g1),0); p4=vec4(p1,1.);
    r=mix(r,vec3(dot(a,p4),dot(b,p4),dot(c,p4)),w); n=mix(n,vec3(dot(a.xyz,n1),dot(b.xyz,n1),dot(c.xyz,n1)),w); }
  postdeform(kind,r,n,s.m,i);
  s.p=(sim*vec4(r,1.)).xyz; s.n=normalize(mat3(sim)*n+1e-9); return s; }
float heroR(int k,int i){if(k!=4)return 1.;float x=float(i);return mix(1.,41.,smoothstep(uHero.x-90.,uHero.x-8.,x)*smoothstep(uHero.y+90.,uHero.y+8.,x));}
float matEm(int k,float m){return k==0?-m:(k==1?0.:max(0.,m-.6)*2.5);}
S A(int i){return form(uPA,uMA,uGA,uKA,uSA,i);}
S B(int i){return form(uPB,uMB,uGB,uKB,uSB,i);}
vec2 TL(int i){int k=i>>6;float f=float(i&63)/64.;return mix(texelFetch(uTL,ivec2(k&255,k>>8),0).xy,texelFetch(uTL,ivec2(min(k+1,65535)&255,min(k+1,65535)>>8),0).xy,f);}
// pulled straight: a running average of the stitch, i.e. where the slack thread hangs before/after it is stitched
vec3 As(int i,int st){vec3 s=vec3(0);for(int k=-3;k<=3;k++)s+=A(i+k*st).p;return s/7.;}
vec3 Bs(int i,int st){vec3 s=vec3(0);for(int k=-3;k<=3;k++)s+=B(i+k*st).p;return s/7.;}
// uniform cubic B-spline through n control points (xyz + coil radius)
vec4 bsp(float x,int n){x=clamp(x,0.,1.)*float(n-3);int k=int(min(floor(x),float(n-4)));float u=x-float(k),v=1.-u,u2=u*u,u3=u2*u;
  return (uK[k]*v*v*v+uK[k+1]*(3.*u3-6.*u2+4.)+uK[k+2]*(-3.*u3+3.*u2+3.*u+1.)+uK[k+3]*u3)/6.;}
void frame(vec3 t,out vec3 U,out vec3 V){vec3 r=abs(t.y)>.9?vec3(1,0,0):vec3(0,1,0);U=normalize(cross(r,t));V=cross(t,U);}
//@FLY
void main(){
  ivec2 fc=ivec2(gl_FragCoord.xy); int i=min((fc.y*TW+fc.x)*uStride,NP-1);
  vec2 T=TL(i); float tt=uT; vec3 p,n; vec4 c; float r,u=0.,fl=0.,em=0.,pi2=float(i&65535)*.5;
  if(uKB<0||tt<=T.x){ S s=A(i); vec4 cc=texelFetch(uCA,tc(i),0); p=s.p;n=s.n;c=vec4(cc.rgb,0);r=cc.a*255./64.*uSAr*heroR(uKA,i);em=matEm(uKA,s.m);u=pi2; }
  else if(tt>=T.y){ S s=B(i); vec4 cc=texelFetch(uCB,tc(i),0); p=s.p;n=s.n;c=vec4(cc.rgb,0);r=cc.a*255./64.*uSBr*heroR(uKB,i);em=matEm(uKB,s.m);u=pi2; }
  else { float ph=(tt-T.x)/(T.y-T.x); vec4 ca=texelFetch(uCA,tc(i),0),cb=texelFetch(uCB,tc(i),0);
    S a=A(i),b=B(i); vec3 col; float gl; fly(i,ph,tt,T,a,b,ca,cb,p,n,col,r,u,fl,gl); c=vec4(col,0); em=max(gl,mix(matEm(uKA,a.m),matEm(uKB,b.m),ph)); }
  if(uL[0].w>0.){ // the strand that sweeps past the lens: L0 + L1 x + L2 x^2, a taut line with a travelling shiver
    float s=(float(i)-uL[3].x)/uL[3].y; if(abs(s)<1.){ float k=smoothstep(1.,.55,abs(s))*uL[0].w,x=s/.55*uL[4].w; vec3 q=uL[0].xyz+uL[1].xyz*x+uL[2].xyz*x*x; float w=uL[3].z; q+=uL[4].xyz*(sin(x*2.1-uT*34.)*w+sin(x*5.3+uT*51.)*w*.35+sin(x*.7-uT*9.)*w*1.4); p=mix(p,q,k); fl=max(fl,k); if(k>.5){u=x*uL[1].w-uT*uL[2].w;} r=mix(r,uL[3].w,k); n=normalize(mix(n,uL[4].xyz,k)+1e-5); vec3 lc=.52+.48*cos(TAU*((x*uL[1].w-uT*uL[2].w)*.075+vec3(.02,.36,.68))); c.rgb=mix(c.rgb,lc*lc*.92+.06,k); em=mix(em,.10,k); } }
  if(uGrab.z>0.){ float x=abs(float(i)-uGrab.x)/max(uGrab.y,1.); if(x<1.){
      float e=1.-x,side=float(i)<uGrab.x?-1.:1.; int ie=int(clamp(uGrab.x+side*uGrab.y,0.,float(NP-1)));
      S s; if(uKB<0||tt<TL(ie).x) s=A(ie); else s=B(ie); vec3 h=uHand.xyz; float L=length(h-s.p); vec3 dv=(h-s.p)/max(L,1e-3),U,V; frame(dv,U,V);
      float th=(float(i)-uGrab.x)*uGrab.w; float R=uHand.w*sin(PI*pow(x,.7))*(.12+1.5*pow(vn1(th*.021+side*7.),2.)); vec3 q=mix(h,s.p,x*x*(3.-2.*x))+(U*cos(th+tt*2.*side)+V*sin(th+tt*2.*side))*R*(.7+.3*sin(th*.13))+dv*R*.5*sin(th*.5); q.y-=.5*L*x*(1.-x)*.6;
      float k=smoothstep(0.,.08,e); p=mix(p,q,k); n=normalize(mix(n,uHandN.xyz,k)); fl=max(fl,k); u=mix(u,L*x*60.,step(.5,k)); r=mix(r,uHandN.w,k);} }
  oP=vec4(p,r*uRad); oQ=vec4(octE(n),u,fl); float dye=vn1(float(i)*.021)*.6+vn1(float(i)*.0071+77.)*.4; oC=vec4(pow(c.rgb,vec3(2.2))*mix(.62,1.30,dye),em); // no two turns of hand-dyed silk match
}`;

// ---------------------------------------------------------------- STRIP (vertex stage shared by all passes)
const VS_STRIP = GL_HEAD + `
uniform sampler2D uP,uQ,uC; uniform int uLast; uniform mat4 uVP; uniform vec3 uEye; uniform float uPx,uOrtho,uMinPx,uFuzz; uniform vec4 uWarp; uniform float uFat;
centroid out float vX,vU,vPw,vEm,vFl; centroid out vec3 vPos,vT,vS,vN,vCol;
vec3 octD(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.);return normalize(v);}
void main(){
  int j=gl_VertexID>>1; float sd=float((gl_VertexID&1)*2-1); vec4 P=texelFetch(uP,tc(j),0),Q=texelFetch(uQ,tc(j),0),C=texelFetch(uC,tc(j),0);
  vec3 a=texelFetch(uP,tc(max(j-1,0)),0).xyz,b=texelFetch(uP,tc(min(j+1,uLast)),0).xyz; vec3 T=b-a; float l=length(T);
  if(l<P.w*.15){a=texelFetch(uP,tc(max(j-9,0)),0).xyz;b=texelFetch(uP,tc(min(j+9,uLast)),0).xyz;T=b-a;l=length(T);}
  if(l<P.w*.05){a=texelFetch(uP,tc(max(j-90,0)),0).xyz;b=texelFetch(uP,tc(min(j+90,uLast)),0).xyz;T=b-a;l=length(T);}
  T=l>0.?T/l:vec3(0,1,0);
  vec3 V=uOrtho>.5?uEye:uEye-P.xyz; float dist=uOrtho>.5?1.:max(length(V),1e-6); V/=uOrtho>.5?1.:dist;
  vec3 Sd=cross(T,V); float sl=length(Sd); Sd=sl>1e-4?Sd/sl:normalize(cross(T,vec3(.3,.8,.5)));
  float r=P.w*uFat,pw=r*uPx/dist; float ex=1.+uFuzz*1.5*smoothstep(3.5,9.,pw); if(uMinPx>0.){float k=max(1.,uMinPx/max(pw,1e-5));r*=k;}
  vec3 p=P.xyz+Sd*(sd*r*ex);
  vX=sd*ex;vU=Q.z;vPw=pw;vEm=C.a;vFl=Q.w;vPos=p;vT=T;vS=Sd;vN=octD(Q.xy);vCol=C.rgb;
  gl_Position=uVP*vec4(p,1.);
  if(uWarp.x>0.){vec2 q=gl_Position.xy;gl_Position.xy=q/(length(q)*uWarp.x+1.-uWarp.x);}
}`;

const FS_DEPTH = GL_HEAD + `void main(){}`;

const GLSL_ENV = `
uniform vec3 eZen,eMid,eHor,eGnd,eSide,eGlow,eGlowD,eSideD,eUp; uniform vec4 eP; // eP: horizon sharpness, side power, glow power, horizon offset
vec3 env(vec3 d){ float y=dot(d,eUp)+eP.w; float ya=1.-exp(-max(y,0.)*eP.x); vec3 c=y>0.?mix(mix(eHor,eMid,smoothstep(0.,.55,ya)),eZen,smoothstep(.40,1.,ya)):mix(eHor,eGnd,1.-exp(y*eP.x*4.));
  c=mix(c,eSide,pow(sat(dot(d,eSideD)*.5+.5),eP.y)*.75); c+=eGlow*(pow(sat(dot(d,eGlowD)*.5+.5),eP.z)+.35*pow(sat(dot(d,eGlowD)*.5+.5),eP.z*.18)); float M=max(c.r,max(c.g,c.b)),s=1.-min(c.r,min(c.g,c.b))/max(M,1e-4); return max(vec3(0),M-(M-c)*clamp(mix(s,.88,.75)/max(s,.05),1.,2.2)); }
`;

// the dome map: what the sky would see of the thread from a random direction, with its colour (one-bounce colour bleed)
const FS_DOME = GL_HEAD + `
uniform vec3 kDir,kCol,uAmb; uniform sampler2DShadow sKey; uniform mat4 uKeyVP; uniform vec4 uKeyW;
centroid in float vX,vU,vPw,vEm,vFl; centroid in vec3 vPos,vT,vS,vN,vCol; layout(location=0) out vec4 o;
void main(){ vec4 q=uKeyVP*vec4(vPos,1.); vec2 k=q.xy; k=k/(length(k)*uKeyW.x+1.-uKeyW.x); float s=texture(sKey,vec3(k*.5+.5,q.z*.5+.5-uKeyW.y*3.)); if(max(abs(k.x),abs(k.y))>.99)s=1.;
  o=vec4(vCol*(uAmb+kCol*s*sat(dot(vN,kDir)*.7+.3)*.8)+vCol*vEm*2.,1.); }`;

const FS_SILK = GL_HEAD + GLSL_ENV + `
uniform vec3 uCam,kDir,kCol,dDir,dCol; uniform sampler2DShadow sKey; uniform sampler2D sDomeC; uniform sampler2DShadow sDomeD; uniform mat4 uKeyVP,uDomVP; uniform vec4 uKeyW,uDomW; uniform float uFog,uFogS,uIrid,uAO,uSpec; uniform vec3 uBack;
centroid in float vX,vU,vPw,vEm,vFl; centroid in vec3 vPos,vT,vS,vN,vCol; layout(location=0) out vec4 o;
vec3 hue(vec3 c,float a){ const vec3 k=vec3(.57735); float s=sin(a),co=cos(a); return max(vec3(0),c*co+cross(k,c)*s+k*dot(k,c)*(1.-co)); }
void main(){
  vec3 V=normalize(uCam-vPos),T=normalize(vT),Sd=normalize(vS); float ax=abs(vX); float det=smoothstep(3.,8.,vPw); vec3 alb=clamp(vCol,0.,1.); float fz=0.;
  if(ax>1.){ // stray filaments standing off the core
    float h=(ax-1.)/1.5,sg=sign(vX),best=0.; for(int k=0;k<3;k++){ float fk=float(k),f=1.1+fk*.63,x=vU*f+fk*3.7+sg*11.3,c=floor(x),rn=h21(vec2(c,fk+sg*2.)); float rn2=h11(c*1.7+fk*9.+sg);
      float cx=.5+(rn-.5)*.5+(rn2-.5)*1.5*h+.25*sin(h*5.+rn*20.)*h; float d=abs(fract(x)-cx)/max(fwidth(x),1e-5); if(h<.25+.75*rn2*rn) best=max(best,smoothstep(1.1,.2,d)*(1.-h*.6)); }
    if(best<.35) discard; fz=1.; }
  float x=clamp(vX,-.985,.985); vec3 F=normalize(V-T*dot(V,T)); vec3 Nc=Sd*x+F*sqrt(1.-x*x); vec3 Tp=T; float groove=1.,fib=1.;
  if(det>0.){ // three plies twisted together, each a bundle of finer filaments
    float al=asin(x)/PI, ph=al*1.55+vU, q=fract(ph)-.5, id=floor(ph); float b=2.*q; Nc=normalize(Nc+Sd*b*.62*det-T*b*.25*det); Tp=normalize(T+Sd*.55*cos(al*PI)*det);
    groove=mix(1.,smoothstep(1.02,.62,abs(b))*.8+.2,det); float f1=vn2(vec2(q*22.+id*7.,vU*2.2+ph*1.5)),f2=vn2(vec2(q*60.+id*3.,vU*5.)); fib=mix(1.,.72+.36*f1+.24*f2,det); Nc=normalize(Nc+Sd*(f1-.5)*.5*det);
    float mac=smoothstep(14.,42.,vPw); if(mac>0.){ float f3=vn2(vec2(q*30.+id*5.,vU*1.1+ph)),f4=vn2(vec2(q*74.+id*9.,vU*2.6+ph*2.)); fib*=mix(1.,.42+.72*f3+.55*f4,mac); Nc=normalize(Nc+Sd*((f3-.5)*1.3+(f4-.5)*.9)*mac); Tp=normalize(Tp+Sd*(f3-.5)*.35*mac); } }
  vec3 Nm=normalize(vN); if(dot(Nm,V)<0.&&vFl>.5) Nm=-Nm; float mw=.55*(1.-vFl); vec3 Nn=normalize(mix(Nc,Nm,mw));
  if(uIrid!=0.&&vEm<0.){ float a=dot(Tp,V)*.9+(1.-abs(dot(Nn,V)))*.9-.35; alb=hue(alb,vEm*uIrid*a); }
  // key (or rim) light with its own shadow map
  vec4 kq=uKeyVP*vec4(vPos+Nn*uKeyW.z*(1.+3.*smoothstep(12.,40.,vPw)*vFl),1.); vec2 k=kq.xy; k=k/(length(k)*uKeyW.x+1.-uKeyW.x); float sh=texture(sKey,vec3(k*.5+.5,kq.z*.5+.5-uKeyW.y)); if(max(abs(k.x),abs(k.y))>.99)sh=1.;
  vec3 L=kDir,H=normalize(L+V); float nl=dot(Nn,L),wr=sat((nl+.18)/1.18); float th=dot(Tp,H),st=sqrt(max(0.,1.-th*th)); float tl=dot(Tp,L);
  float s1=pow(st,110.),s2=pow(max(0.,1.-(th+.12)*(th+.12)),8.); float vis=smoothstep(-.12,.35,nl);
  float dk=.30+.70*smoothstep(.01,.25,max(alb.r,max(alb.g,alb.b))); vec3 spc=dk*(mix(vec3(1),normalize(alb+.01)*1.6,.72)*s1*.50+normalize(alb+.01)*1.3*sqrt(alb+.004)*s2*.26)*vis*uSpec;
  float tr=pow(sat(dot(-V,L)),4.); vec3 trn=alb*tr*(.5+1.3*ax*ax);
  vec3 c=kCol*sh*(alb*(wr*groove)*fib+spc*groove*fib+trn+fz*(alb*.6+.12)*(.25+tr*2.5));
  // sky dome sample: either open sky in direction dDir, or the colour of the thread in the way
  vec4 dq=uDomVP*vec4(vPos+Nn*uDomW.z*(1.+3.*smoothstep(12.,40.,vPw)*vFl),1.); vec2 e=dq.xy; e=e/(length(e)*uDomW.x+1.-uDomW.x); vec2 eu=e*.5+.5; float open=texture(sDomeD,vec3(eu,dq.z*.5+.5-uDomW.y)); vec3 blk=texture(sDomeC,eu).rgb; if(max(abs(e.x),abs(e.y))>.99){open=1.;}
  float nd=sat(dot(Nn,dDir)*.85+.15); vec3 amb=mix(blk*1.15,dCol,open)*nd; c+=alb*amb*mix(1.,groove,.8)*fib*uAO;
  // sheen of the sky along the fibre
  vec3 Hd=normalize(dDir+V); float td=dot(Tp,Hd); c+=dCol*open*pow(max(0.,1.-td*td),20.)*.10*smoothstep(-.1,.4,dot(Nn,dDir))*uSpec*groove;
  if(vEm>0.) c+=alb*vEm*(3.2*groove);
  float dist=length(uCam-vPos); float fg=1.-exp(-pow(dist*uFog,1.5)); c=mix(c,env(-V),fg*uFogS*(vEm>0.?1.-.8*smoothstep(0.,.25,vEm):1.));
  o=vec4(c,1.); }`;

const FS_BACK = GL_HEAD + GLSL_ENV + `in vec2 vUV; uniform mat4 uIVP; uniform vec3 uCam; layout(location=0) out vec4 o;
void main(){ vec4 a=uIVP*vec4(vUV*2.-1.,1.,1.); vec3 d=normalize(a.xyz/a.w-uCam); o=vec4(env(d),1.); }`;
const FS_COPY = GL_HEAD + `in vec2 vUV; uniform sampler2D uS; uniform float uW; layout(location=0) out vec4 o; void main(){ vec4 c=texelFetch(uS,ivec2(gl_FragCoord.xy),0); c=min(c,vec4(24.)); o=vec4(c.rgb*uW,uW);}`;
const FS_DOWN = GL_HEAD + `in vec2 vUV; uniform sampler2D uS; uniform vec2 uD; uniform float uW; layout(location=0) out vec4 o; void main(){ vec3 c=vec3(0); float w=0.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){float g=exp(-float(x*x+y*y)*.35);c+=texture(uS,vUV+vec2(x,y)*uD).rgb*g;w+=g;} o=vec4(c/w*uW,1.);}`;
const FS_GRADE = GL_HEAD + `in vec2 vUV; uniform sampler2D uS,uB0,uB1,uB2,uB3; uniform float uExp,uBloom,uSat,uVig,uSeed; uniform vec2 uRes; layout(location=0) out vec4 o;
void main(){ vec4 s=texture(uS,vUV); vec3 c=s.rgb/max(s.a,1e-6); vec3 b=texture(uB0,vUV).rgb*.35+texture(uB1,vUV).rgb*.3+texture(uB2,vUV).rgb*.2+texture(uB3,vUV).rgb*.15; c=mix(c,b,uBloom);
  vec2 q=vUV-.5; c*=1.-uVig*dot(q,q)*1.3; c*=uExp;
  float l=dot(c,vec3(.25,.6,.15)); c=max(vec3(0),mix(vec3(l),c,uSat));
  // shoulder that keeps hue: compress by the brightest channel, let a little through to white
  float m=max(c.r,max(c.g,c.b)); float t=m<.5?m:.5+.5*(1.-exp(-(m-.5)/.5*.85)); vec3 h=c*(t/max(m,1e-5)); c=mix(h,vec3(t),.45*smoothstep(1.2,6.,m));
  c=pow(max(c,vec3(0)),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.62); c+=(h21(gl_FragCoord.xy+uSeed*17.)-.5)/255.*1.2; o=vec4(c,1.); }`;

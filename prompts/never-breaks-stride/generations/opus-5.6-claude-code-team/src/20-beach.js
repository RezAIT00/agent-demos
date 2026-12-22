// BEACH — owned by agent REAL. Photoreal slow-motion gallop through ankle-deep water, sun behind the horse.
// Frame: the horse root stays at x=0 and the world scrolls by clock.dist. All physics runs in "physical" seconds tau = phase/HZ,
// so slow motion slows droplets, ripples and gait together. Everything is closed form in t.
(() => { const {V,M,chunks,clock,ss,lerp,keys}=RUN;
const HZ=2.1,U=clock.STRIDE_M*HZ,TOT=clock.strides,WL=.045;            // stride rate, ground speed m/s, loop length, water level
const SUN=V.norm([-.2079,.098,-.978]);
const NS=44,ND=24,MN=52;                                                          // strikes kept alive
const f3=a=>`vec3(${a.map(x=>x.toFixed(6)).join(',')})`;
chunks['beach-common']=`
const vec3 SUN=${f3(SUN)};const float WL=${WL.toFixed(4)};const float PI=3.14159265;
const vec3 SUNC=vec3(1.,.55,.235);          // colour of direct sunlight at this elevation
const float AZ0=-1.75,AZW=3.15;             // azimuth window of the big sky texture (0 = -z, + = +x)
vec2 skyUV(vec3 d){float az=atan(d.x,-d.z),el=asin(clamp(d.y,0.,1.));return vec2((az-AZ0)/AZW,sqrt(el/(PI*.5)));}
vec2 envUV(vec3 d){float az=atan(d.x,-d.z),el=asin(clamp(d.y,0.,1.));return vec2(az/(2.*PI)+.5,sqrt(el/(PI*.5)));}
vec3 envL(sampler2D s,vec3 d,float lod){vec3 c=textureLod(s,envUV(vec3(d.x,abs(d.y),d.z)),lod).rgb;return d.y<0.?c*mix(vec3(1.),vec3(.42,.36,.33),smoothstep(0.,.35,-d.y)):c;}
float hg(float c,float g){return (1.-g*g)/(12.566*pow(max(1.+g*g-2.*g*c,1e-4),1.5));}
`;
chunks['beach-reveal']=`
uniform float uHorse;
#ifdef HREV
#include <horsereveal>
float revealN(vec3 b){return horseReveal(b);}
#else
float revealN(vec3 b){return clamp((.62*vnoise(b*7.)+.28*vnoise(b*21.)+.10*vnoise(b*55.))*1.5-.25,0.,1.);}
#endif
`;
// ---------- baked textures ----------
const ATM_FS=`#include <beach-common>
in vec2 vUV;out vec4 o;
const vec3 bR=vec3(5.8,13.5,33.1)*1e-3;const float bM=9e-3;const vec3 bO=vec3(.65,1.881,.085)*1.4e-3;const float R0=6360.,R1=6460.;
float sph(vec3 p,vec3 d,float r){float b=dot(p,d),c=dot(p,p)-r*r,h=b*b-c;return h<0.?-1.:-b+sqrt(h);}
vec3 dens(float h){return vec3(exp(-h/8.),exp(-h/1.3),max(0.,1.-abs(h-25.)/15.));}
void main(){float az=(vUV.x-.5)*2.*PI,el=vUV.y*vUV.y*PI*.5+.002;vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)),p0=vec3(0.,R0+.02,0.);
 float L=sph(p0,d,R1),ds=L/28.;vec3 od=vec3(0.),sR=vec3(0.),sM=vec3(0.);
 for(int i=0;i<28;i++){vec3 p=p0+d*(float(i)+.5)*ds;float h=length(p)-R0;vec3 dn=dens(h)*ds;od+=dn;float l2=sph(p,SUN,R1)/8.;vec3 o2=vec3(0.);for(int j=0;j<8;j++)o2+=dens(length(p+SUN*(float(j)+.5)*l2)-R0)*l2;
  vec3 T=exp(-(bR*(od.x+o2.x)+bM*1.1*(od.y+o2.y)+bO*(od.z+o2.z)));sR+=T*dn.x;sM+=T*dn.y;}
 float c=dot(d,SUN);vec3 col=15.*(sR*bR*(.0597*(1.+c*c))+sM*bM*(.55*hg(c,.76)+.12*hg(c,.93)));
 col+=22.*sR*bR*.035*vec3(1.1,1.,1.05);col*=mix(vec3(1.10,.80,.66),vec3(.92,.90,1.08),smoothstep(.0,.42,d.y));
 o=vec4(max(col,0.),1.);}`;
const SKY_FS=`#include <noise>
#include <beach-common>
in vec2 vUV;out vec4 o;uniform sampler2D uAtm;uniform float uFull;uniform int uI;
float cd1(vec2 p){vec2 q=vec2(fbm(p*.5+3.1,4*uI),fbm(p*.5+9.7,4*uI));return fbm(p+2.1*q,7*uI)+.16*(fbm(p*vec2(7.,11.)+4.*q,5*uI)-.48)+.07*(fbm(p*31.+9.*q,4*uI)-.46);}
float strat(vec2 p){vec2 q=vec2(fbm(p*.35+31.,3*uI),fbm(p*.35+17.,3*uI));return fbm(p*vec2(.5,1.6)+1.7*q,7*uI)+.10*(fbm(p*vec2(5.,13.)+3.*q,5*uI)-.48);}
void main(){float az=uFull>.5?(vUV.x-.5)*2.*PI:AZ0+vUV.x*AZW,el=vUV.y*vUV.y*PI*.5;vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
 vec3 atm=textureLod(uAtm,envUV(d),0.).rgb;float c=dot(d,SUN);vec3 col=atm;
 vec3 hz=textureLod(uAtm,envUV(normalize(vec3(d.x,.03,d.z))),0.).rgb;
 vec2 S2=normalize(SUN.xz);
 // high altocumulus / cirrus, 7 km
 {float R=6360.,h=7.,sd=d.y*R,s=sqrt(sd*sd+2.*R*h)-sd;vec2 p=d.xz*s/9.;float D=cd1(p),e=smoothstep(.47,.80,D);
  float l=cd1(p+S2*.22),l2=cd1(p+S2*.6);float lit=exp(-2.6*max(0.,l-.40)-2.2*max(0.,l2-.42));lit=lit*lit*1.5;
  vec3 sunny=vec3(1.75,.72,.34)*(.55+1.5*hg(c,.45)*4.+hg(c,.86)*1.2),shade=mix(atm*.75,vec3(.23,.15,.20),.6);
  vec3 cc=mix(shade,sunny,clamp(lit,0.,1.));float a=e*exp(-s/260.)*.93;col=mix(col,mix(hz,cc,exp(-s/120.)),a);}
 // lower broken stratocumulus banks, 1.7 km, gathering towards the horizon
 {float R=6360.,h=1.7,sd=d.y*R,s=sqrt(sd*sd+2.*R*h)-sd;vec2 p=d.xz*s/5.2;float cov=smoothstep(.42,.03,d.y)*.13;float D=strat(p),e=smoothstep(.56-cov,.74-cov,D);
  float l=strat(p+S2*.18),l2=strat(p+S2*.5);float lit=exp(-4.*max(0.,l-.40)-3.*max(0.,l2-.42));
  vec3 sunny=vec3(1.9,.70,.29)*(.40+1.3*hg(c,.5)*4.+hg(c,.88)*1.3),shade=mix(atm*.55,vec3(.17,.11,.14),.65);
  vec3 cc=mix(shade,sunny,clamp(lit*1.25-.12,0.,1.));cc+=vec3(1.6,.75,.35)*smoothstep(.0,.5,e)*smoothstep(1.,.5,e)*(.25+hg(c,.8)*1.2);
  float a=e*exp(-s/85.)*.96;col=mix(col,mix(hz,cc,exp(-s/42.)),a);}
 float lm=max(col.r,max(col.g,col.b));col*=1./(1.+max(lm-.95,0.)*.40);o=vec4(max(col,0.),1.);}`;
const RIP_FS=`#include <noise>
in vec2 vUV;out vec4 o;void main(){vec2 s=vec2(0.);float w=0.;for(int i=0;i<56;i++){float f=float(i),q=pow(f/56.,1.25),m=mix(3.,46.,q),a=1.35+(hash11(f+3.7)-.5)*2.9*mix(.6,1.,q);vec2 k=floor(m*vec2(cos(a),sin(a))+.5);float A=pow(max(length(k),1.),-.28)*mix(.6,1.4,hash11(f*1.7+8.));float ph=6.2831853*(dot(k,vUV)+hash11(f+91.));s+=normalize(k+1e-4)*A*(cos(ph)+.28*cos(2.*ph));w+=A*A*.54;}
 s/=sqrt(w);o=vec4(s,s*s);}`;
const FOAM_FS=`#include <noise>
in vec2 vUV;out vec4 o;
vec2 wor(vec2 p,float P){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),h=hash22(mod(i+g,P)+P*1.37)*.86+.07;float d=length(g+h-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b-a);}
float tn(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
#define H(x,y) hash21(mod(i+vec2(x,y),P)+P*2.1)
 return mix(mix(H(0,0),H(1,0),f.x),mix(H(0,1),H(1,1),f.x),f.y);}
float tf(vec2 u,float P){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*tn(u*P,P);P*=2.;a*=.5;}return s;}
void main(){vec2 u=vUV,w=vec2(tf(u,5.),tf(u+.37,5.))-.5;float l1=1.-smoothstep(.0,.20,wor((u+w*.10)*13.,13.).y),l2=1.-smoothstep(0.,.22,wor((u+w*.05)*34.,34.).y),l3=1.-smoothstep(0.,.3,wor(u*90.,90.).y);
 float lace=max(l1*.95,max(l2*.70*smoothstep(.35,.6,tf(u+.11,7.)),0.));o=vec4(lace*(.55+.45*l3),l3*.6+.4*l2,tf(u+.6,3.),tf(u+.21,6.));}`;
// ---------- background: sky, headlands, surf, water ----------
const BG_FS=`#include <noise>
#include <beach-common>
#include <shadow>
in vec2 vUV;out vec4 o;
uniform vec3 uEye,uFwd,uRt,uUp;uniform vec4 uTan;uniform vec2 uPz;uniform mat4 uVP,uSVP;uniform sampler2D uSky,uEnv,uRip,uFoam,uWake,uRefl,uShadow;uniform float uDist,uTau,uHz,uPx;uniform vec4 uWk;
float ridge(float a){return .55*vnoise(vec2(a*9.,1.))+.28*vnoise(vec2(a*23.,4.))+.12*vnoise(vec2(a*61.,7.))+.05*vnoise(vec2(a*170.,9.));}
vec3 headlands(vec3 d,vec3 c){float a=atan(d.x,-d.z),e=d.y;vec3 hz=textureLod(uSky,skyUV(normalize(vec3(d.x,.012,d.z))),3.).rgb;float w=fwidth(e)*.7+1e-5;
 float h2=(.006+.026*ridge(a*.7+3.))*max(smoothstep(-.42,-.95,a),smoothstep(.10,.55,a)*.8);
 float h1=(.004+.036*ridge(a+11.))*max(smoothstep(-.62,-1.35,a),smoothstep(.20,.95,a));
 c=mix(c,hz*vec3(.62,.58,.66)+vec3(.012,.012,.02),smoothstep(w,-w,e-h2)*step(.0005,h2));c=mix(c,hz*vec3(.34,.31,.37)+vec3(.012,.012,.02),smoothstep(w,-w,e-h1)*step(.0005,h1));return c;}
vec3 skyC(vec3 d,float lod){vec3 c=textureLod(uSky,skyUV(d),lod).rgb;return c;}
vec3 sunC(vec3 d){float c=dot(d,SUN),a=acos(min(c,1.));return vec3(1.,.62,.30)*(130.*pow(smoothstep(.0150,.0050,a),1.5)+3.6*exp(-a*40.)+.32*exp(-a*13.));}
void main(){vec2 nd=vUV*2.-1.+uTan.zw;vec3 rd=normalize(uFwd+uRt*uTan.x*nd.x+uUp*uTan.y*nd.y);
 float tP=rd.y<-1e-5?(WL-uEye.y)/rd.y:1e5;bool wat=tP<6e3;tP=min(tP,6e3);vec3 P=uEye+rd*tP;vec2 wp=P.xz+vec2(uDist,0.);
 // ripple slopes (LEAN: mean + second moment, so far water turns into a rough glitter road instead of aliasing)
 vec2 g1=wp/2.3+vec2(.021,.055)*uTau,g2=mat2(.8,.6,-.6,.8)*wp/7.3-vec2(.012,.03)*uTau,g3=mat2(.28,-.96,.96,.28)*wp/.71+vec2(-.06,.09)*uTau,g4=mat2(.6,-.8,.8,.6)*wp/31.;
 vec4 a=texture(uRip,g1),b=texture(uRip,g2),c=texture(uRip,g3),e4=texture(uRip,g4);vec4 fo=texture(uFoam,wp/5.3),fl=texture(uFoam,wp/61.);
 vec2 dd=vec2(dFdx(vUV.x),dFdy(vUV.y));
 vec3 col;float dep=2e4;
 vec3 hz=skyC(normalize(vec3(rd.x,.008,rd.z)),3.);
 if(!wat){col=skyC(rd,0.);col=headlands(rd,col);col+=sunC(rd);}
 else{dep=tP*dot(rd,uFwd);
  float calm=smoothstep(.30,.62,fl.b*.75+.25*fo.b);vec4 am=vec4(.030,.022,.026,.016)*mix(.40,1.45,calm)*mix(.45,1.,smoothstep(6.,16.,abs(P.z-1.)));
  vec4 wk=textureLod(uWake,(P.xz-uWk.xy)/uWk.zw+.5,0.);vec2 wq=abs((P.xz-uWk.xy)/uWk.zw);if(max(wq.x,wq.y)>.495)wk=vec4(0.);
  vec2 s=a.xy*am.x+(b.xy*mat2(.8,.6,-.6,.8))*am.y+(c.xy*mat2(.28,-.96,.96,.28))*am.z+(e4.xy*mat2(.6,-.8,.8,.6))*am.w;
  vec4 v4=vec4(dot(a.zw,vec2(1.))-dot(a.xy,a.xy),dot(b.zw,vec2(1.))-dot(b.xy,b.xy),dot(c.zw,vec2(1.))-dot(c.xy,c.xy),dot(e4.zw,vec2(1.))-dot(e4.xy,e4.xy));
  float var=max(0.,dot(v4,am*am))*.5+.00006+wk.a*.02;s+=wk.xy;
  vec3 n=normalize(vec3(-s.x,1.,-s.y));float nv=max(dot(n,-rd),.0);float sg=sqrt(var);
  float F=.02+.98*pow(1.-max(nv,sg*.75),5.);
  vec3 R=reflect(rd,n);R.y=abs(R.y)+.35*sg*.5;R=normalize(R);
  vec3 sk=skyC(R,clamp(log2(sg*2600.),0.,7.));sk=headlands(R,sk);
  // planar reflection: walk the reflected ray to the horse's plane, look that point up in the mirrored render
  float zq=P.z;if(zq>-.45&&R.z<-.02){vec4 acc=vec4(0.);float W=0.;for(int i=0;i<5;i++){float k=(float(i)-2.)*.8;vec3 ni=normalize(n+vec3(rd.x,0.,rd.z)*k*sg*1.2);vec3 Ri=reflect(rd,ni);Ri.y=abs(Ri.y);float sc=max(zq-.05,0.)/max(-Ri.z,.03);vec3 Q=P+Ri*sc;vec4 q=uVP*vec4(Q.x,2.*WL-Q.y,Q.z,1.);vec2 uv=q.xy/q.w*.5+.5;float w=exp(-.5*k*k);if(all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.))))acc+=w*textureLod(uRefl,uv,clamp(log2(1.+sg*sc*uPx*.5/max(dep,.1)),0.,5.));W+=w;}acc/=W;sk=sk*(1.-acc.a)+acc.rgb;}
  // wet sand under a few centimetres of water
  float sh=shadowPCF(uShadow,uSVP*vec4(P,1.),.004,1./2048.);vec3 amb=envL(uEnv,vec3(0.,1.,0.),6.)*1.6;
  float grain=fo.a*.5+fl.a*.5;vec3 sand=mix(vec3(.105,.070,.045),vec3(.17,.12,.078),grain);
  vec3 body=sand*(amb+SUNC*2.0*mix(.55,1.,sh))*.55;
  col=mix(body,sk,F);
  // sun glitter in slope space
  vec4 ab=texture(uRip,g1,-2.),bb=texture(uRip,g2,-2.5),cb=texture(uRip,g3,-1.5);vec2 sb=ab.xy*am.x+(bb.xy*mat2(.8,.6,-.6,.8))*am.y+(cb.xy*mat2(.28,-.96,.96,.28))*am.z+wk.xy;
  float vb=dot(max(vec3(dot(ab.zw,vec2(1.))-dot(ab.xy,ab.xy),dot(bb.zw,vec2(1.))-dot(bb.xy,bb.xy),dot(cb.zw,vec2(1.))-dot(cb.xy,cb.xy)),0.),am.xyz*am.xyz)*.5+.00012+am.w*am.w*.35;vec3 h=normalize(SUN-rd);vec2 hs=-h.xz/h.y-(-n.xz/n.y)*-1.*-1.;hs=(-h.xz/h.y)-sb;float s2=vb;float D=exp(-dot(hs,hs)/(2.*s2))/(2.*PI*s2);float vh=dot(h,-rd);float Fh=.02+.98*pow(1.-max(vh,0.),5.);
  vec3 gl=SUNC*6.*Fh*D/(4.*max(nv,.07));gl*=mix(1.,sh,.6*step(-.3,P.z)*exp(-max(P.z,0.)*.5));gl*=.34*mix(.10,1.,exp(-tP/75.))*mix(1.,.03,smoothstep(14.,60.,tP));col+=gl/(1.+gl.r/20.);
  // thin foam lines left by the last wave, and churned water behind the hooves
  float wv=2.6*(texture(uFoam,wp/47.+.3).b-.5)*5.+.7*(fo.b-.5)*4.;float ln=abs(fract((wp.y+wv)/13.)-.5)*13.;float band=exp(-ln*ln*2.2)*smoothstep(.38,.62,fl.a+.12);
  float dif=clamp(fo.r*1.25-(1.-band)*1.2,0.,1.)*smoothstep(220.,30.,tP);
  float churn=min(wk.b,1.05);vec4 fc4=texture(uFoam,wp/1.9);float pat=fc4.r*.62+fo.r*.22+fc4.g*.30;float fm=max(dif*.45*smoothstep(2.5,7.,tP),smoothstep(1.02-churn*.72,1.30-churn*.62,pat+.10)*min(churn*1.8,1.)*.8);
  vec3 fc=vec3(.80,.80,.80)*(amb*.95+SUNC*(.55+2.2*hg(dot(rd,SUN),.55)*2.)*sh);col=mix(col,fc,clamp(fm,0.,1.)*.85);
  float fog=1.-exp(-tP/1500.);col=mix(col,hz,fog);col+=SUNC*.5*exp(-acos(min(dot(rd,SUN),1.))*13.)*fog;}
 // low surf far out: three curtains with rolling height profiles
 if(rd.z<-.02)for(int i=2;i>=0;i--){float f=float(i),Z=-62.-f*34.-f*f*9.;float s=(Z-uEye.z)/rd.z;float Y=uEye.y+rd.y*s-WL,X=uEye.x+rd.x*s+uDist;if(Y<0.||Y>1.2)continue;
  float seg=smoothstep(.42,.70,vnoise(vec2(X*.027+f*7.3,uTau*.05+f))*.75+.25*vnoise(vec2(X*.13,f*5.)));float hh=(.16+.36*seg)*(.75+.5*vnoise(vec2(X*.35,uTau*.4+f*3.)))+.05*vnoise(vec2(X*2.3,uTau*1.1));float w=s*uHz;float al=smoothstep(hh+w,hh-w,Y);
  if(al>0.&&seg>.02){float r=Y/hh;float wn=vnoise(vec2(X*1.7+uTau*.5,Y*7.-uTau*.8))*.6+.4*vnoise(vec2(X*6.,Y*22.));float wh=smoothstep(.95,.35,r+.9*(1.-seg)-wn*.5);
   vec3 am2=hz*.75,face=mix(hz*.22,hz*.6+SUNC*.3,r*r);vec3 foam=am2*(.55+.5*wn)+SUNC*(.25+.9*smoothstep(.55,1.,r))*(.5+min(1.6*hg(dot(rd,SUN),.6)+.8*hg(dot(rd,SUN),.9),1.1))*(.35+1.1*wn);
   vec3 cs=mix(face,foam,wh);cs=mix(cs,hz,1.-exp(-s/420.));col=mix(col,cs,al*smoothstep(.02,.2,seg));dep=min(dep,s*dot(rd,uFwd));}}
 o=vec4(min(col,vec3(120.)),dep);gl_FragDepth=clamp((uPz.x+uPz.y/dep)*.5+.5,0.,1.);}`;
// ---------- horse ----------
const HORSE_VS=`#include <horse>
uniform mat4 uVP,uModel;uniform float uShell,uFur;out vec3 vP,vN,vT,vB;out vec4 vR;out float vAc;flat out float vId;
vec3 flowB(vec3 b){float leg=smoothstep(1.04,.80,b.y),neck=smoothstep(.55,.9,b.x)*smoothstep(1.35,1.6,b.y),head=smoothstep(1.10,1.25,b.x)*smoothstep(1.4,1.6,b.y);
 vec3 f=vec3(-1.,-.30,0.);f=mix(f,vec3(-.5,-.85,0.),neck);f=mix(f,vec3(.70,-.70,0.),head);f=mix(f,vec3(-.12,-1.,0.),leg);return normalize(f);}
void main(){vec3 P,N;horseSkin(P,N);mat3 m=mat3(aBW.x*uBones[int(aBI.x)]+aBW.y*uBones[int(aBI.y)]+aBW.z*uBones[int(aBI.z)]+aBW.w*uBones[int(aBI.w)]);
 vec3 f=flowB(aPos);f=normalize(f-aNor*dot(f,aNor)+1e-4);vec3 T=normalize(m*f);
 if(uShell>0.)P+=(N*.75+T*.9)*uFur*uShell*(aReg.x<.5?1.:0.);
 vec4 w=uModel*vec4(P,1.);vP=w.xyz;vN=mat3(uModel)*N;vT=mat3(uModel)*T;vB=aPos;vR=aReg;vId=aReg.x;vAc=float(gl_VertexID&1);gl_Position=uVP*w;}`;
const HORSE_FS=`#include <noise>
#include <beach-common>
#include <shadow>
#include <beach-reveal>
in vec3 vP,vN,vT,vB;in vec4 vR;in float vAc;flat in float vId;out vec4 o;
uniform vec3 uEye,uFwd,uNose,uEyeB;uniform sampler2D uEnv,uShadow;uniform mat4 uSVP;uniform float uShell,uMirror,uPxW;
const vec3 KEY=vec3(.436,.768,.469);
vec3 bump(vec3 P,vec3 n,float h){vec3 dx=dFdx(P),dy=dFdy(P),r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(det)*n-g);}
float strand(vec3 T,vec3 h,float e){float d=dot(T,h),s=sqrt(max(0.,1.-d*d));return smoothstep(-1.,0.,d)*pow(s,e);}
void main(){if(uMirror>.5&&vP.y<WL)discard;float rv=0.;if(uHorse<.999){rv=revealN(vB);if(rv>uHorse)discard;}
 int id=int(vId+.5);float hh1=0.;if(id==1||id==2){float hv=vR.z,xa=clamp(vAc,0.,.999)+(vnoise(vec2(hv*4.,vR.y*371.))-.5)*.35*hv,c=xa*8.,hc=floor(c);hh1=hash21(vec2(hc+3.,floor(vR.y*977.)));float gap=.36*smoothstep(.15,.95,hv);if(hv>.55+.47*hh1||abs(fract(c)-.5)>.5-gap*(.6+.8*hh1))discard;}vec3 v=normalize(uEye-vP),n=normalize(vN);float bf=dot(n,v);if(bf<0.)n=-n;float dist=length(uEye-vP),px=dist*uPxW;
 float ao=clamp(vR.w,0.,1.);vec3 T=normalize(vT);vec3 b=vB;
 float sh=shadowPCF(uShadow,uSVP*vec4(vP+n*.012,1.),.0022,1./2048.);
 vec3 col;vec3 L=SUN;vec3 sunE=SUNC*8.5;float fw=max(dot(-v,L),0.);
 vec3 fl=normalize(vec3(-1.,-.3,0.));{float leg=smoothstep(1.04,.80,b.y),neck=smoothstep(.55,.9,b.x)*smoothstep(1.35,1.6,b.y),head=smoothstep(1.10,1.25,b.x)*smoothstep(1.4,1.6,b.y);fl=mix(vec3(-1.,-.3,0.),vec3(-.5,-.85,0.),neck);fl=mix(fl,vec3(.7,-.7,0.),head);fl=normalize(mix(fl,vec3(-.12,-1.,0.),leg));}
 vec3 q=b-fl*dot(b,fl)*.93;float dF=smoothstep(.0035,.0008,px);
 float f1=vnoise(q*520.),f2=vnoise(q*210.+7.),f3=vnoise((b-fl*dot(b,fl)*.8)*62.+3.);
 if(uShell>0.){if(id!=0)discard;float k=vnoise(q*430.+19.);if(k<.30+.62*uShell)discard;}
 float low=smoothstep(1.45,.60,b.y+.10*(f3-.5)+.05*(vnoise(b*5.)-.5));                      // wet from the spray
 if(id==0||id==5||id==6){
  float nose=smoothstep(.27,.10,distance(b,uNose));float pt=clamp(vR.y*1.15,0.,1.);pt=max(pt,nose*.90);if(id==5)pt=1.;float wm=clamp(vR.z,0.,1.);
  float dap=vnoise(b*13.)*.5+vnoise(b*4.7)*.5;vec3 alb=mix(vec3(.098,.038,.0155),vec3(.175,.074,.030),smoothstep(.35,.75,dap)*.65+.25*smoothstep(1.25,1.0,b.y));alb*=mix(1.,.62,smoothstep(1.42,1.62,b.y)*smoothstep(.6,.2,b.x));
  alb=mix(alb,vec3(.013,.0105,.0095),pt);alb*=mix(1.,.50,low)*mix(1.,.55+.90*mix(f2,f1,.65),.30+.60*dF);alb=mix(alb,vec3(.50,.43,.37)*mix(.8,1.1,f2),wm);if(id==6)alb=vec3(.035,.018,.013);
  float mus=vnoise(b*vec3(7.,8.,7.))*.55+vnoise(b*vec3(17.,15.,17.))*.10;float vr=vnoise(b*vec3(11.,14.,11.)+vnoise(b*21.)*.8);float vein=smoothstep(.10,.0,abs(vr-.5))*smoothstep(1.12,.95,b.y)*smoothstep(.35,.6,vnoise(b*3.1+5.));
  float clp=vnoise((b-fl*dot(b,fl)*.86)*105.+9.);float hgt=mus*.013+vein*.0007+(f3-.5)*.0012*(.4+low)+(clp-.5)*.0007*(.3+low)*smoothstep(.004,.0015,px)+((f1-.5)*.00022+(f2-.5)*.00055)*dF;n=bump(vP,n,hgt);if(dot(n,v)<0.)n=normalize(n-v*dot(n,v)*1.05);
  float nl=dot(n,L),nv=max(dot(n,v),.001);
  float dir=max(nl,0.)*.75+max(nl*.6+.4,0.)*.12;
  vec3 amb=envL(uEnv,normalize(n+vec3(0.,.15,0.)),6.)*1.15+vec3(.09,.08,.095)*(.6+.4*n.z)+vec3(.37,.39,.47)*pow(max(dot(n,KEY)*.55+.45,0.),2.4);
  col=alb*(amb*ao*1.35+sunE*dir*sh*.62);
  // short coat: two shifted strand lobes along the flow, wetter = tighter
  vec3 Tj=normalize(T+n*((f2-.5)*.12+(f1-.5)*.20*dF+(f3-.5)*.10-.06)),Tk=normalize(T+n*((f2-.5)*.14+(f1-.5)*.22*dF+.16));vec3 h=normalize(L+v);float e1=mix(42.,120.,low);
  vec3 sp=vec3(.055)*strand(Tj,h,e1)*mix(1.,1.6,low)+alb*1.3*strand(Tk,h,14.);col+=sunE*sp*sh*smoothstep(-.25,.35,nl)*ao;
  // sky mirrored in the wet, combed coat (stretched along the hair)
  vec3 bt=normalize(cross(T,n)),na=normalize(mix(n,cross(bt,v)*sign(dot(cross(bt,v),n)+1e-4)*1.,.0)+Tj*0.);vec3 Rr=reflect(-v,normalize(n+T*(f2-.5)*.22+bt*(f3-.5)*.10));float fr=.044+.80*pow(1.-nv,5.);
  vec3 er=envL(uEnv,Rr,mix(4.2,2.6,low));float wetp=mix(.55,1.25,low)*(id==5?1.3:1.);col+=er*fr*wetp*mix(ao,1.,.25);
  col+=envL(uEnv,Rr,1.5)*low*.030*smoothstep(.45,.8,f3+.25*f2)*ao;                               // beads of water
  // backlit fuzz: light leaking through hair tips at the outline
  float hd=pt*smoothstep(1.35,1.5,b.y)*smoothstep(.95,1.1,b.x);{vec3 kh=normalize(KEY+v);float kn=smoothstep(-.1,.6,dot(n,KEY));vec3 kc=mix(vec3(1.22,1.24,1.36),vec3(.42,.38,.36),hd)*(1.-.45*pt);col+=kc*ao*kn*(vec3(.050)*strand(Tj,kh,mix(70.,190.,low))*mix(1.,1.7,low)+(alb*.9+.006)*strand(Tk,kh,20.)+vec3(.060)*pow(max(dot(n,kh),0.),mix(16.,46.,low))*(.55+.9*mix(.5,f1,dF)));}
  float crest=smoothstep(.075,.035,abs(b.z))*smoothstep(1.45,1.58,b.y)*smoothstep(.42,.55,b.x)*smoothstep(1.16,1.06,b.x);float rim=pow(1.-nv,3.2)*(1.-.88*crest)*(1.-.8*hd*(1.-nose));float shr=mix(sh,1.,.12);col+=sunE*vec3(1.,.62,.36)*rim*(.14+2.0*pow(fw,2.5))*shr*smoothstep(-.55,.25,nl)*mix(.75,1.,ao)*(.85+.3*f2);
  if(uShell>0.){float g=(.35+2.2*pow(fw,2.))*sh;col=mix(col,(alb*2.2+vec3(.10,.045,.02))*sunE*g*.30+col*.8,.6);}
  if(id==6)col=col*.6+sunE*vec3(.30,.085,.03)*fw*.20*smoothstep(.55,.05,nv)*(.5+f2);
 }else if(id==3){float st=vnoise(vec3(b.x*260.,b.y*14.,b.z*260.));vec3 alb=mix(vec3(.030,.024,.020),vec3(.075,.058,.042),st);n=bump(vP,n,st*.0006);float nl=max(dot(n,L),0.),nv=max(dot(n,v),.001);
  vec3 Rr=reflect(-v,n);col=alb*(envL(uEnv,n,6.)*ao+sunE*nl*sh*.5)+envL(uEnv,Rr,1.5)*(.045+.9*pow(1.-nv,5.));vec3 h=normalize(L+v);col+=sunE*pow(max(dot(n,h),0.),180.)*1.2*sh;}
 else if(id==4){n=normalize(vN);if(dot(n,v)<0.)n=-n;float nv=max(dot(n,v),.001),ev=vR.z;vec3 Rr=reflect(-v,n);vec2 ep=vec2(cos(vR.y*6.2832),sin(vR.y*6.2832))*ev;float pup=smoothstep(.02,-.05,length(ep*vec2(1.,1.65))-.40);
  col=mix(vec3(.060,.024,.009)*(.5+.9*smoothstep(.5,-.6,ep.y)),vec3(.0015),pup)*(envL(uEnv,KEY,6.)*1.6+.35)*smoothstep(1.02,.62,ev)*ao*1.4;
  col+=envL(uEnv,Rr,3.5)*(.030+.30*pow(1.-nv,5.))*ao*smoothstep(1.,.75,ev);vec3 kk=normalize(vec3(.10,.86,.50));col+=vec3(1.15,1.0,.92)*(smoothstep(.955,.985,dot(Rr,normalize(vec3(-.25,.72,.62))))*.9+pow(max(dot(n,normalize(v+kk)),0.),40.)*.05);}
 else{// mane, tail: strand tangent = surface gradient of v (root to tip)
  vec3 dx=dFdx(vP),dy=dFdy(vP);float vx=dFdx(vR.z),vy=dFdy(vR.z);vec3 r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);vec3 g=sign(det)*(vx*r1+vy*r2);vec3 Th=length(g)>1e-9?normalize(g):T;
  float rn=vR.y,fine=mix(hash11(floor(rn*977.)+3.),hh1,.65);Th=normalize(Th+n*(fine-.5)*.25);vec3 h=normalize(L+v);
  vec3 base=mix(vec3(.011,.0075,.006),vec3(.050,.022,.010),.55*fine+.45*vR.z);float tl=dot(Th,L),kd=sqrt(max(0.,1.-tl*tl));
  float shh=mix(sh,1.,.18);col=base*(envL(uEnv,normalize(n+vec3(0.,.4,0.)),6.)*1.3*ao+sunE*kd*.35*shh);
  col+=sunE*shh*(vec3(.045)*strand(normalize(Th-n*.08),h,90.)+vec3(.10,.045,.018)*strand(normalize(Th+n*.13),h,22.));
  float az=pow(fw,5.);col+=sunE*vec3(.58,.27,.105)*az*shh*(.05+.95*smoothstep(.2,1.,vR.z))*(.20+1.1*fine*fine)*.46;     // transmitted lobe
  float nv=max(dot(n,v),0.);col+=envL(uEnv,reflect(-v,n),3.5)*(.02+.18*pow(1.-nv,4.))*ao;}
 o=vec4(min(col,vec3(60.)),uMirror>.5?1.:dot(vP-uEye,uFwd));}`;
const HSH_VS=`#include <horse>
uniform mat4 uVP,uModel;out vec3 vB;void main(){vec3 P,N;horseSkin(P,N);vB=aPos;gl_Position=uVP*uModel*vec4(P,1.);}`;
const HSH_FS=`#include <noise>
#include <beach-reveal>
in vec3 vB;out vec4 o;void main(){if(uHorse<.999&&revealN(vB)>uHorse)discard;o=vec4(1.);}`;
// ---------- wake map: ripple slopes + foam, seen from above, riding with the horse ----------
const WAKE_VS=`#include <noise>
uniform vec4 uS[${NS}];uniform vec4 uS2[${NS}];uniform vec4 uWk;uniform int uKind;out vec2 vQ;flat out vec4 vA;flat out vec4 vB2;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;int si=uKind==0?gl_InstanceID:gl_InstanceID/90;vec4 S=uS[si],E=uS2[si];float R;vec2 p=S.xy;vA=vec4(S.z,S.w,E.y,E.x);vB2=vec4(0.);
 if(uKind==0){R=2.1;}
 else{float i=float(gl_InstanceID%90)+E.y*91.7;vec2 h=hash22(vec2(i,E.y*7.1)),h2=hash22(vec2(i*1.7,3.+E.y));float land=.22+.62*h.x;float a=6.2832*h.y;float ra=(.25+1.75*h2.x)*land*1.7;p+=vec2(cos(a)*ra+E.x*land*.8,sin(a)*ra);float ag=S.z-land;vA=vec4(ag,S.w*(.3+.7*h2.y),h.x,0.);R=ag<0.||ag>.9?0.:.05+.55*ag+.03;}
 if(S.w<=0.)R=0.;vQ=c*R;vec2 q=(p+c*R-uWk.xy)/uWk.zw;gl_Position=vec4(R==0.?vec2(9.):q*2.,0.,1.);}`;
const WAKE_FS=`#include <noise>
in vec2 vQ;flat in vec4 vA;flat in vec4 vB2;out vec4 o;uniform int uKind;
void main(){float r=length(vQ),t=vA.x;vec2 d=vQ/max(r,1e-3);
 if(uKind==0){float an=atan(vQ.y,vQ.x),wob=.82+.36*vnoise(vec2(an*2.2+vA.z*9.,vA.z*31.));r/=wob;float c=.95*t+.10;float x=r-c;float s=.42*exp(-x*x*60.)*sin(x*42.)*exp(-t*1.5)+.20*exp(-(r-.62*t)*(r-.62*t)*30.)*sin((r-.62*t)*74.)*exp(-t*1.9);
  float cav=exp(-r*r*18.)*exp(-t*7.);float ch=vnoise(vQ*17.+vA.z*50.+t*2.)-.5,ch2=vnoise(vQ.yx*19.+vA.z*20.-t*2.)-.5;float churn=exp(-r*r/(.055+.30*min(t,1.2)))*exp(-t*1.05);
  float foam=churn*1.0+.75*exp(-(r-c*.62)*(r-c*.62)*70.)*exp(-t*3.);float ed=smoothstep(2.0,1.4,length(vQ));
  o=vec4(d*s+d*cav*2.2+vec2(ch,ch2)*churn*1.5,foam,churn*.55)*vA.y*ed;}
 else{float c=.42*t+.012,x=r-c;float s=.34*exp(-x*x*2600.)*sin(x*230.)*exp(-t*4.5);o=vec4(d*s,exp(-r*r*900.)*exp(-t*9.)*.6,0.)*min(vA.y*1.5,1.);}}`;
// ---------- droplets (strike bursts + water flung off the hooves) ----------
const DROP_VS=`#include <noise>
#include <beach-common>
uniform vec4 uS[${NS}];uniform vec4 uS2[${NS}];uniform mat4 uVP,uSVP;uniform vec3 uEye,uFwd,uRt,uUp;uniform vec3 uRes;uniform vec2 uFoc;uniform int uKind,uPer,uB0;uniform vec4 uTr;uniform float uSps,uStr,uMir,uAmt;uniform sampler2D uTrail,uShadow,uEnv;
out vec2 vQ;flat out vec4 vC;flat out vec3 vSk,vLo;flat out vec4 vS;flat out vec3 vAx;
const float U=${U.toFixed(4)};
#define KILL {gl_Position=vec4(9.,9.,9.,1.);vQ=vec2(0.);vC=vec4(0.);vSk=vec3(0.);vLo=vec3(0.);vS=vec4(0.);vAx=vec3(0.);return;}
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 p0,v0;float age,r,seed,lig=0.;
 if(uKind==0){int si=gl_InstanceID/uPer,k=gl_InstanceID%uPer;vec4 S=uS[si],E=uS2[si];if(S.w<=0.)KILL
  seed=float(k)+E.y*523.7;vec3 h=hash33(vec3(seed,E.y*17.,1.3)),g=hash33(vec3(seed*1.31,2.7,E.y*5.)),e=hash33(vec3(seed*.77,E.y,9.1));if(e.z>S.w*uAmt)KILL
  float nj=17.+floor(E.y*9.),jet=floor(h.x*nj);vec3 jh=hash33(vec3(jet,E.y*91.,4.)),jg=hash33(vec3(jet,E.y*47.,8.));float kind=e.x;  // <.46 crown finger, <.80 low fan, else loose spray
  float th,q,vr,vu;float fwd=E.x;
  if(kind<.46){th=(jet+.5+(jh.x-.5)*.9)/nj*6.2832+(h.y-.5)*(.07+.10*g.y);q=mix(.22,1.,pow(g.x,.75))*mix(.60,1.2,jh.y);vr=mix(.9,2.7,jh.z)*q;vu=mix(2.4,6.4,pow(jh.y,1.2))*q;lig=e.y>.90?mix(1.5,3.5,g.y):0.;}
  else if(kind<.80){th=(jet+.5+(jg.x-.5))/nj*6.2832+(h.y-.5)*(.05+.13*g.y);q=mix(.25,1.,pow(g.x,.7))*mix(.55,1.15,jg.y);vr=mix(2.4,5.8,jg.z)*q;vu=mix(1.0,3.6,jg.y)*q;lig=e.y>.90?mix(1.5,3.5,g.y):0.;}
  else{th=h.x*6.2832*7.;q=mix(.15,1.1,g.x);vr=mix(.4,3.6,g.y)*q;vu=mix(.8,5.6,g.z*g.z)*q;}
  vec2 dd=vec2(cos(th),sin(th));if(E.z>.5){vr*=.62;vu*=.92;}                                      // E.z: the hoof tearing out again
  vr*=1.+.40*dd.x*sign(fwd);v0=vec3(dd.x*vr+fwd*(.40+.60*q),vu,dd.y*vr);v0+=(e-.5)*mix(.75,1.3,step(.8,kind))*(.5+g.x);p0=vec3(S.x,WL,S.y)+vec3(dd.x,0.,dd.y)*.055;
  float del=h.z*h.z*(E.z>.5?.10:.05);age=S.z-del;r=.00092*pow(max(fract(g.z*7.3+h.y*3.1),.002),-.52)*mix(.75,1.9,e.y*e.y*e.y);r=clamp(r,.0008,.0115);if(lig>0.)r=max(r*.8,.0016);
 }else{int j=gl_InstanceID/4,hf=gl_InstanceID%4;float b=float((uB0-j)&8191);seed=b*4.+float(hf);age=(float(j)+uTr.x)/uTr.y;
  vec3 h=hash33(vec3(seed*.173,1.9,seed*.031)),g=hash33(vec3(seed*.231,7.7,seed*.017));
  float x=(float(j)+uTr.x)/uTr.z+uTr.w;int i0=int(floor(x));float f=x-float(i0);if(i0>124)KILL
  vec4 A=texelFetch(uTrail,ivec2(i0,hf),0),B=texelFetch(uTrail,ivec2(i0+1,hf),0);p0=mix(A.xyz,B.xyz,f);vec3 hv=(A.xyz-B.xyz)*uSps;
  float w=smoothstep(.75,.06,p0.y)*smoothstep(1.2,4.5,length(hv))*mix(A.w,B.w,f);w=max(w,.085*smoothstep(2.1,.3,p0.y));if(h.x>w*uAmt)KILL
  vec3 s=normalize(h.yzx-.5+1e-3)*pow(g.x,.5);v0=hv*mix(.28,.80,g.y)+s*mix(.25,1.1,g.z)+vec3(0.,.35,0.);p0+=s*.045;p0.y=max(p0.y,WL+.005);r=.0009*pow(max(h.z,.006),-.55);r=min(r,.0065);}
 if(age<0.)KILL
 float k=clamp(.0011/r,.10,1.6)*1.15,ek=exp(-k*age);vec3 vi=vec3(0.,-9.81/k,0.);vec3 p=p0+(v0-vi)*(1.-ek)/k+vi*age,vel=(v0-vi)*ek+vi;if(p.y<WL)KILL
 vec3 pr=p;vec3 sd=SUN;if(uMir>.5){p.y=2.*WL-p.y;vel.y=-vel.y;sd.y=-sd.y;}
 vec3 rel=p-uEye;float d=dot(rel,uFwd);if(d<.12)KILL
 vec4 C=uVP*vec4(p,1.);vec3 vv=vel-vec3(U,0.,0.);vec4 C2=uVP*vec4(p+(lig>0.?normalize(vv*uStr*30.+vel*vec3(1.,uMir>.5?-1.:1.,1.)*.0+vel)*r*lig*exp(-age*3.):vv*uStr),1.);
 vec2 a=C.xy/C.w*uRes.xy*.5,b2=C2.xy/max(C2.w,.05)*uRes.xy*.5;vec2 ax=b2-a;float L=length(ax);ax=L>1e-4?ax/L:vec2(1.,0.);L=min(L,uRes.y*.06);
 float rp=r*(1.+.45*smoothstep(3.,9.,d))*uRes.z/d,coc=uFoc.x*uRes.y*abs(1.-uFoc.y/d);float al=1.,rr=sqrt(rp*rp+coc*coc);al*=rp*rp/(rr*rr);float sharp=rp/rr;float mn=.62;if(rr<mn){al*=rr*rr/(mn*mn);rr=mn;}
 al*=(rr*1.5)/(rr*1.5+L*.5);if(al<.003)KILL
 vQ=vec2(c.x*(rr*1.2+L*.5+1.),c.y*(rr*1.2+1.));vec2 off=ax*vQ.x+vec2(-ax.y,ax.x)*vQ.y;gl_Position=vec4(C.xy+off*2./uRes.xy*C.w,C.z,C.w);
 vC=vec4(rr,L*.5,min(al,1.),d);vAx=vec3(ax,sharp);vec3 rd=normalize(rel);
 float sh=1.;{vec3 q=(uSVP*vec4(pr,1.)).xyz*.5+.5;if(all(greaterThan(q.xy,vec2(0.)))&&all(lessThan(q.xy,vec2(1.))))sh=step(q.z-.002,textureLod(uShadow,q.xy,0.).r);}
 vec2 sv=vec2(dot(sd,uRt),dot(sd,uUp))/max(dot(sd,uFwd),.2)-vec2(dot(rd,uRt),dot(rd,uUp))/dot(rd,uFwd);
 float gk=fract(seed*.61803+r*917.);vS=vec4(dot(sv,ax),dot(sv,vec2(-ax.y,ax.x)),sh*(.45+4.5*pow(gk,7.)),dot(rd,sd));vec3 up=rd;up.y=abs(rd.y)+.16;vSk=envL(uEnv,normalize(up),2.5);up.y=.45;vLo=envL(uEnv,normalize(up),4.)*vec3(.46,.42,.42);}`;
const DROP_FS=`#include <beach-common>
in vec2 vQ;flat in vec4 vC;flat in vec3 vSk,vLo;flat in vec4 vS;flat in vec3 vAx;out vec4 o;uniform sampler2D uScene;uniform float uSoft,uMir;
void main(){float rr=vC.x,x=max(abs(vQ.x)-vC.y,0.)*sign(vQ.x),ds=length(vec2(x,vQ.y));float wa=atan(vQ.y,x);float rb=rr*(1.+smoothstep(2.,5.,rr)*vAx.z*(.16*sin(2.*wa+vC.w*90.)+.10*sin(3.*wa+vC.w*170.)));float cov=clamp(rb-ds+.5,0.,1.);if(uSoft>.5)cov*=smoothstep(-.02,.03,texelFetch(uScene,ivec2(gl_FragCoord.xy),0).a-vC.w);if(cov<=0.)discard;
 vec2 nn=vec2(x,vQ.y)/rr;float rn=min(dot(nn,nn),1.);vec2 ns=nn.x*vAx.xy+nn.y*vec2(-vAx.y,vAx.x);if(uMir>.5)ns.y=-ns.y;float sharp=vAx.z*smoothstep(1.2,3.,rr);
 vec3 c=mix(vLo,vSk,mix(.62,smoothstep(.30,-.45,ns.y),sharp));c*=1.18-.62*rn*rn*sharp;c+=vSk*.9*pow(rn,5.)*sharp*step(0.,ns.y);                // upside-down world in the drop, dark limb, bright grazing edge
 float ph=min(hg(vS.w,.72)*1.25,.55)+.05;float s=mix(1.2,11.,sharp);vec2 sp=clamp(vS.xy*1.1,-.55,.55);vec2 e=nn+sp;c+=SUNC*8.5*ph*vS.z*s*exp(-dot(e,e)*s)*.95;
 float a=cov*vC.z;o=vec4(min(c,vec3(60.,40.,24.))*a,a*.92);}`;
// ---------- thin sheets of the crown splash ----------
const SHEET_VS=`#include <noise>
#include <beach-common>
uniform vec4 uS[${NS}];uniform vec4 uS2[${NS}];uniform mat4 uVP;uniform vec3 uEye,uFwd;uniform float uMir;out vec3 vP;out vec4 vK;out vec2 vG;
void main(){int cell=gl_VertexID/6,cv=gl_VertexID%6;ivec2 cc=ivec2(cell%80,cell/80);cc+=ivec2(cv==1||cv==2||cv==4?1:0,cv==2||cv==4||cv==5?1:0);float u=float(cc.x)/80.,v=float(cc.y)/14.;int si=gl_InstanceID/2;bool fan=(gl_InstanceID&1)==1;vec4 S=uS[si],E=uS2[si];if(fan)E.y=fract(E.y*7.31+.2);
 float s=E.y*40.,th=u*6.2831853,nj=8.+floor(E.y*5.);float f=.62+.17*sin(nj*th+s*9.)+.09*sin((nj*2.+1.)*th+s*23.);float am=.80+.22*sin(th+s)+.16*sin(3.*th+s*3.);
 float q=mix(.10,1.,v);th+=.10*sin(q*6.+s*3.)+.07*sin(q*11.+th*5.+s);float vr=mix(.9,1.8,f)*am*q*mix(1.,.82,v),vu=mix(1.7,4.1,f)*am*q;if(fan){vr=mix(2.2,4.4,f)*am*q;vu=mix(.7,2.0,f)*am*q;}if(E.z>.5){vr*=.6;}vec2 d=vec2(cos(th),sin(th));vr*=1.+.35*d.x*sign(E.x);float t=max(S.z-(E.z>.5?.0:.004),0.);
 vec3 p=vec3(S.x,WL,S.y)+vec3(d.x,0.,d.y)*.06+vec3(d.x*vr+E.x*(.40+.60*q),vu,d.y*vr)*t-vec3(0.,4.905*t*t,0.);if(S.w<.35||t>.34)p=vec3(0.,-90.,0.);
 p+=vec3(d.x,.3,d.y)*.03*v*sin(th*13.+s+t*20.)*min(t*8.,1.);if(uMir>.5)p.y=2.*WL-p.y;vP=p;vK=vec4(t,E.y,v,S.w);vG=vec2(th,q);gl_Position=uVP*vec4(p,1.);}`;
const SHEET_FS=`#include <noise>
#include <beach-common>
in vec3 vP;in vec4 vK;in vec2 vG;out vec4 o;uniform vec3 uEye,uFwd;uniform sampler2D uEnv,uScene;uniform float uSoft,uMir;
void main(){if(uMir<.5?vP.y<WL:vP.y>WL)discard;float t=vK.x;vec2 g=vec2(cos(vG.x),sin(vG.x))*2.4;float n1=vnoise(vec3(g*1.9,vG.y*2.2+vK.y*60.)),n2=vnoise(vec3(g*6.5,vG.y*5.+vK.y*90.)),n3=vnoise(vec3(g*17.,vG.y*7.+vK.y*30.));float nn=n1*.5+n2*.33+n3*.17;
 float th=mix(.12,.74,smoothstep(.02,.40,t))+.42*vG.y*vG.y*smoothstep(.0,.16,t);float e=nn-th;if(e<0.)discard;float rim=smoothstep(.055,.0,e);
 vec3 rd=normalize(vP-uEye),n=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(n,rd)>0.)n=-n;float ed=smoothstep(.04,.38,-dot(n,rd));n=normalize(n+(vec3(n2,n3,n1)-.5)*.9);float nv=max(dot(n,-rd),0.);float F=.03+.97*pow(1.-nv,4.);
 vec3 L=SUN;if(uMir>.5)L.y=-L.y;vec3 rf=normalize(rd+n*-.28),re=reflect(rd,n);vec3 c=envL(uEnv,rf,1.5)*.62*(1.-F)+envL(uEnv,re,1.5)*F;float cs=dot(rd,L);
 float str=pow(n3,3.)*2.6+rim*1.5;c+=SUNC*8.5*(min(hg(cs,.66),.42)*(.15+str)+pow(max(dot(re,L),0.),120.)*3.+pow(max(dot(rf,L),0.),160.)*2.);
 float a=clamp(.26+F*.5+rim*.55+str*.22,0.,.95)*smoothstep(.34,.12,t)*ed*.85;if(uSoft>.5)a*=smoothstep(-.02,.05,texelFetch(uScene,ivec2(gl_FragCoord.xy),0).a-dot(vP-uEye,uFwd));o=vec4(min(c,vec3(30.))*a,a);}`;
// ---------- mist ----------
const MIST_VS=`#include <noise>
#include <beach-common>
uniform vec4 uS[${NS}];uniform vec4 uS2[${NS}];uniform mat4 uVP,uSVP;uniform vec3 uEye,uFwd,uRt,uUp;uniform sampler2D uShadow;out vec2 vQ;flat out vec4 vC;flat out vec3 vS;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;int si=gl_InstanceID/${MN},k=gl_InstanceID%${MN};vec4 S=uS[si],E=uS2[si];vec3 h=hash33(vec3(float(k),E.y*77.,2.)),g=hash33(vec3(float(k)*3.1,5.,E.y*31.));float t=S.z-h.x*.05;
 if(S.w<=0.||t<0.||t>1.9){gl_Position=vec4(9.,9.,9.,1.);vQ=vec2(0.);vC=vec4(0.);vS=vec3(0.);return;}
 float a=6.2832*h.y,kd=3.4,ek=(1.-exp(-kd*t))/kd;vec3 v=vec3(cos(a)*mix(.6,4.6,g.x)+E.x*1.25,mix(1.0,6.6,g.y*g.y),sin(a)*mix(.6,4.4,g.x));vec3 p=vec3(S.x,WL+.03,S.y)+v*ek-vec3(0.,1.7*t*t,0.);float R=.05+.30*(1.-exp(-3.*t))*(.5+.9*g.z);
 p.y=max(p.y,WL+R*.25);vec3 vl=v*exp(-kd*t)-vec3(0.,3.4*t,0.);vec2 ax=normalize(vec2(dot(vl,uRt),dot(vl,uUp))+1e-3);vec2 q=ax*c.x*R*1.9+vec2(-ax.y,ax.x)*c.y*R*.85;vec3 w=p+uRt*q.x+uUp*q.y;gl_Position=uVP*vec4(w,1.);vQ=c;float d=dot(p-uEye,uFwd);
 float sh=0.;for(int i=0;i<4;i++){vec3 o2=(hash33(vec3(float(i),h.xy*9.))-.5)*R*1.6;vec3 s=(uSVP*vec4(p+o2,1.)).xyz*.5+.5;sh+=(any(lessThan(s.xy,vec2(0.)))||any(greaterThan(s.xy,vec2(1.))))?.25:.25*step(s.z-.002,textureLod(uShadow,s.xy,0.).r);}
 vC=vec4(.36*mix(1.,.45,g.y*g.y)*S.w*exp(-t*2.5)*smoothstep(0.,.03,t)*smoothstep(1.6,.9,t)*smoothstep(.15,.7,d),d,R,h.x*7.);vS=vec3(sh,h.yz);}`;
const MIST_FS=`#include <beach-common>
in vec2 vQ;flat in vec4 vC;flat in vec3 vS;out vec4 o;uniform sampler2D uFoam,uScene,uEnv;uniform vec3 uEye,uFwd,uRt,uUp;uniform vec4 uTan;uniform vec2 uInv;
void main(){float r=length(vQ);if(r>1.)discard;vec2 tq=vQ*vec2(.55,1.);float n=texture(uFoam,tq*.12+vS.yz).a,m=texture(uFoam,tq*.40+vS.zy).a,f=texture(uFoam,tq*1.1+vS.yy).a;float a=vC.x*smoothstep(1.,.1,r+(.5-n)*1.5)*smoothstep(.36,.66,n*.40+m*.38+f*.22)*(.55+1.3*smoothstep(.5,.72,f));float sd=texelFetch(uScene,ivec2(gl_FragCoord.xy),0).a;a*=smoothstep(-.3,1.,(sd-vC.y)/max(vC.z,.05));if(a<.002)discard;
 vec2 nd=gl_FragCoord.xy*uInv*2.-1.;vec3 rd=normalize(uFwd+uRt*uTan.x*nd.x+uUp*uTan.y*nd.y);float cs=dot(rd,SUN);vec3 c=envL(uEnv,vec3(rd.x,.35,rd.z),5.)*.55+vec3(1.,.62,.32)*8.5*(min(hg(cs,.74)*1.25,.26)+.022)*vS.x*(.40+1.1*smoothstep(.42,.70,f));o=vec4(min(c,vec3(24.))*a,a);}`;
// ---------- lens: depth of field gather + veiling glare ----------
const DOF_FS=`#include <noise>
in vec2 vUV;out vec4 o;uniform sampler2D uT;uniform vec4 uD;uniform vec2 uPx;uniform float uSeed;uniform vec4 uSunS;
float coc(float d){return clamp(uD.x*(1.-uD.y/d),-uD.z,uD.z);}
void main(){vec4 c0=textureLod(uT,vUV,0.);float cc=coc(c0.a),R=uD.z;vec3 s=c0.rgb;float W=1.;
 if(R>.6){float rot=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy+uSeed*5.588,vec2(.06711056,.00583715))));
  for(int i=0;i<44;i++){float fr=(float(i)+.5)/44.,r=sqrt(fr)*R,a=float(i)*2.39996323+rot;vec4 q=textureLod(uT,vUV+vec2(cos(a),sin(a))*r*uPx,0.);float ci=coc(q.a);float ca=abs(ci);if(q.a>c0.a)ca=min(ca,abs(cc)+.35);float w=smoothstep(r-.8,r+.8,ca)/max(ca*ca,1.)*max(cc*cc,1.);w=min(w,3.)*(1.-.0);s+=q.rgb*w;W+=w;}}
 o=vec4(s/W,1.);}`;
// ---------- CPU side ----------
const timeOf=p=>{const w=Math.floor(p/TOT);return clock.timeOfPhase(p-w*TOT)+w*90};
const m90=t=>((t%90)+90)%90,liftAt=t=>RUN.lift(m90(t))*(m90(t)<40?1:0);
const pcache=new Map();const hoofAt=(key,p)=>{let r=pcache.get(key);if(r)return r;const t=timeOf(p),ps=RUN.Horse.pose(p,{leap:RUN.leap(m90(t)),t}),l=liftAt(t);r=ps.hooves.map(h=>[h.pos[0],h.pos[1]+l,h.pos[2],h.name]);if(pcache.size>6000)pcache.clear();pcache.set(key,r);return r};
const SPS=40,TR=128;let landing=null;
const findLanding=()=>{landing=[];const T0=16.9,dt=1/90;let pr=null;for(let t=T0;t<18.6;t+=dt){const p=clock.phase(t),h=hoofAt('L'+t.toFixed(4),p);if(pr)h.forEach((q,i)=>{if(pr[i][1]>.10&&q[1]<=.10&&liftAt(t)>.01)landing.push({p,x:q[0]+p*clock.STRIDE_M,z:q[2],fore:/^f/.test(q[3]),seed:RUN.hash(i+77),k:1})});pr=h}};
const strikes=(t,amt)=>{if(!landing)findLanding();const ph=clock.phase(t),F=RUN.Horse.FALLS,L=[];
  for(const n in F){const f=F[n];for(let k=Math.floor(ph-f),i=0;i<9;i++,k--){const p=k+f,hs=hoofAt(n+k,p),h=hs.find(q=>q[3]===n);const sd=RUN.hash((((k%TOT)+TOT)%TOT)*4.13+f*17.7),tk=timeOf(p);if(!h||liftAt(tk)>.06)continue;L.push({p,x:h[0]+p*clock.STRIDE_M,z:h[2],fore:n[0]==='f',seed:sd,k:1,kick:0});const p2=p+((RUN.Horse.DUTY&&RUN.Horse.DUTY[n])||.21)+.006;if(p2<=ph&&liftAt(timeOf(p2))<.10){const g=hoofAt(n+k+'k',p2).find(q=>q[3]===n);L.push({p:p2,x:g[0]+p2*clock.STRIDE_M,z:g[2],fore:n[0]==='f',seed:RUN.hash(sd*91.7+3),k:.62,kick:1})}}}
  for(const q of landing)if(q.p<=ph&&ph-q.p<4)L.push(q);
  L.sort((a,b)=>b.p-a.p);const S=new Float32Array(NS*4),E=new Float32Array(NS*4);
  L.slice(0,NS).forEach((q,i)=>{S.set([q.x-ph*clock.STRIDE_M,q.z,(ph-q.p)/HZ,q.k*amt],i*4);E.set([q.kick?(q.fore?2.6:3.2):(q.fore?3.1:1.5),q.seed,q.kick||0,0],i*4)});return{S,E}};
const trailData=new Float32Array(TR*4*4);
const trail=(ph)=>{const J=Math.ceil(ph*SPS);for(let i=0;i<TR;i++){const p=(J-i)/SPS,h=hoofAt('T'+(J-i),p);for(let j=0;j<4;j++)trailData.set([h[j][0]+(p-ph)*clock.STRIDE_M,h[j][1],h[j][2],1],(j*TR+i)*4)}return J-ph*SPS};
// ---------- camera: one move. [eye, target, fov, focus point, aperture] ----------
const K=[[-10,[5.6,1.5,9.4, .1,1.25,0, 31]],[-6,[5.0,1.30,8.6, .1,1.2,0, 31]],[-3,[4.1,.66,6.6, .22,1.17,0, 33]],[0,[3.25,.30,4.75, .30,1.13,0, 36.5]],[1.2,[2.60,.26,3.5, .32,.78,0, 36.5]],[2.45,[1.85,.20,1.98, .42,.33,0, 34]],[3.85,[2.75,.70,3.10, .50,1.16,0, 39.5]],[5.7,[2.75,1.62,2.05, 1.08,1.56,0, 33]],[7.3,[4.1,1.45,5.0, .50,1.40,0, 32]],[9,[4.9,1.16,7.9, .25,1.16,0, 30]],[12,[3.9,1.02,9.8, .10,1.12,0, 27.5]]];
const spec0=t=>{const k=keys(K,t),e=ss(11.2,17,t),w=1-ss(13,17,t),n=(f,s)=>Math.sin(t*f+s)*.6+Math.sin(t*f*2.17+s*1.9)*.3+Math.sin(t*f*4.3+s*3.1)*.12;
  const near=ss(-3,1.5,t)*(1-ss(5,9,t)),a=w*lerp(.024,.012,near);let s={eye:[k[0]+n(1.1,.3)*a,k[1]+n(1.45,1.7)*a*.8,k[2]+n(.9,2.2)*a],target:[k[3]+n(1.3,4.)*a*1.3,k[4]+n(1.75,.9)*a*1.2,k[5]],up:[0,1,0],fov:k[6],near:.05,far:400,roll:n(.8,5.)*.006*w};
  const side=RUN.kit.sideSpec(16/9);if(e>=1)return{...side,near:.05,far:400,up:[0,1,0],roll:0};if(e>0){s=RUN.kit.camMix(s,{...side,near:.05,far:400},e)}return s};
// 7–16.5: the horse surges past, then the camera catches up low over the water and arcs from 3/4 rear to 3/4 front, sun sliding behind the horse to its head. [azimuth deg (+ = ahead), distance, eye y, target x, target y, fov]
const A=[[7,[-6,6.4,.85, .22,1.10, 32]],[9.1,[-33,6.35,.40, .10,1.17, 32]],[10.5,[-17,6.5,.42, .12,1.15, 32]],[12,[11,6.6,.86, .22,1.13, 32]],[13.5,[28,6.7,1.10, .30,1.13, 32]],[16.5,[24,8.5,1.15, .20,1.15, 31]]];
const spec=t=>{const s=spec0(t);if(t<=7||t>=16.5)return s;const k=keys(A,t),q=k[0]*Math.PI/180,w=ss(7,9.1,t)*(1-ss(13.2,16.5,t)),h=.55*(1-ss(13,16,t)),n=(f,p)=>(Math.sin(t*f+p)*.6+Math.sin(t*f*2.17+p*1.9)*.3+Math.sin(t*f*4.3+p*3.1)*.12)*h;
  return RUN.kit.camMix(s,{eye:[k[3]+Math.sin(q)*k[1]+n(1.1,.3)*.05,k[2]+n(1.45,1.7)*.035,Math.cos(q)*k[1]],target:[k[3]+n(1.3,4.)*.05,k[4]+n(1.75,.9)*.035,0],up:[0,1,0],fov:k[5],near:.05,far:400,roll:n(.8,5.)*.012},w)};
const AP=[[-10,.004],[-6,.004],[-3,.005],[0,.0068],[1.2,.010],[2.7,.013],[3.75,.0115],[5.7,.0125],[7.3,.007],[9,.0045],[13,.003],[17,.0018],[19,.0018]];
const FP=[[-10,[.3,1.1,.1]],[-3,[.3,1.1,.2]],[0,[.4,1.0,.2]],[1.2,[.45,.7,.22]],[2.7,[.5,.35,.24]],[3.75,[.7,1.15,.22]],[5.7,[1.25,1.6,.1]],[7.3,[.8,1.4,.2]],[9,[.5,1.2,.2]],[14,[.2,1.15,.15]]];
let R={},DEF={};
const init=kit=>{const gl=kit.gl,c0=kit.compileMs;kit.state();if(chunks.horsereveal)DEF={HREV:1};else chunks['beach-reveal']=chunks['beach-reveal'].replace('#include <horsereveal>\n','');
  const atm=kit.target('beach.atm',512,256,{});kit.quad(kit.program('beach.atm',null,ATM_FS),{},atm);
  const P=kit.program('beach.sky',null,SKY_FS),sky=kit.target('beach.skyT',4096,1024,{mips:true}),env=kit.target('beach.envT',1024,256,{mips:true});kit.quad(P,{uAtm:atm.tex[0],uFull:0,uI:1},sky);kit.genMips(sky);kit.quad(P,{uAtm:atm.tex[0],uFull:1,uI:1},env);kit.genMips(env);
  const rip=kit.target('beach.rip',1024,1024,{mips:true,wrap:'repeat'});kit.quad(kit.program('beach.ripB',null,RIP_FS),{},rip);kit.genMips(rip);
  const foam=kit.target('beach.foam',1024,1024,{mips:true,wrap:'repeat'});kit.quad(kit.program('beach.foamB',null,FOAM_FS),{},foam);kit.genMips(foam);
  R={sky:sky.tex[0],env:env.tex[0],rip:rip.tex[0],foam:foam.tex[0],vao:gl.createVertexArray(),trail:kit.dataTex(TR,4,trailData,'rgba32f',{filter:'nearest'})};
  // compile everything up front
  kit.program('beach.bg',null,BG_FS);kit.program('beach.horse',HORSE_VS,HORSE_FS,DEF);kit.program('beach.hsh',HSH_VS,HSH_FS,DEF);kit.program('beach.wake',WAKE_VS,WAKE_FS);kit.program('beach.drop',DROP_VS,DROP_FS);kit.program('beach.sheet',SHEET_VS,SHEET_FS);kit.program('beach.mist',MIST_VS,MIST_FS);kit.program('beach.dof',null,DOF_FS);RUN.scenes.beach.compileMs=Math.round(kit.compileMs-c0)};
const render=(ctx,T,o={})=>{const{kit}=ctx,gl=kit.gl,t=ctx.t,W=T.w,H=T.h,horse=o.horse??1,ph=clock.phase(t),dist=ph*clock.STRIDE_M,tau=ph/HZ;
  const sp=o.cam||o.spec||RUN.scenes.beach.spec(t),cam=kit.cam(ctx,sp),lift=liftAt(t),model=M.trans(0,lift,0),Hs=RUN.Horse,pose=ctx.pose;
  const amt=horse,st=strikes(t,amt),pad=trail(ph);gl.bindTexture(gl.TEXTURE_2D,R.trail);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,TR,4,gl.RGBA,gl.FLOAT,trailData);
  const inst=(mode,n,cnt)=>{gl.bindVertexArray(R.vao);gl.drawArraysInstanced(mode,0,n,cnt)};
  // sun shadow
  const shw=kit.shadow('beach.sh',2048,{dir:SUN,center:[0,1.05+lift*.6,0],radius:2.15},vp=>{if(horse<=.001)return;const P=kit.program('beach.hsh',HSH_VS,HSH_FS,DEF);kit.set(P,{uVP:vp,uModel:model,uHorse:horse});Hs.draw(kit,P,pose)});
  // wake map
  const wk=[-4,0,16,4],wake=kit.target('beach.wakeT',2048,512,{mips:false});kit.bind(wake,[0,0,0,0]);kit.state(false,'add');{const P=kit.program('beach.wake',WAKE_VS,WAKE_FS),u={uS:st.S,uS2:st.E,uWk:wk};kit.set(P,{...u,uKind:0});inst(gl.TRIANGLE_STRIP,4,NS);kit.set(P,{...u,uKind:1});inst(gl.TRIANGLE_STRIP,4,NS*90)}
  const nose=Hs.bindTip[Hs.bone.head]||[1.5,1.7,0];const foc=keys(FP,t),fd=Math.max(.3,V.dot(V.sub([foc[0],foc[1]+lift,foc[2]],cam.eye),cam.fwd)),ap=keys(AP,t);
  const jx=ctx.jitter&&!sp.noJitter?ctx.jitter[0]*2/ctx.w:0,jy=ctx.jitter&&!sp.noJitter?ctx.jitter[1]*2/ctx.h:0,tan=[cam.tanX,cam.tanY,jx,jy];
  const hu={uModel:model,uEye:cam.eye,uFwd:cam.fwd,uNose:nose,uEnv:R.env,uShadow:shw.tex,uSVP:shw.vp,uHorse:horse,uFur:.006};const HP=kit.program('beach.horse',HORSE_VS,HORSE_FS,DEF);
  const DP=kit.program('beach.drop',DROP_VS,DROP_FS),SP=kit.program('beach.sheet',SHEET_VS,SHEET_FS),NB=4200;
  const drops=(vp,w,h,mir,per,nd,sceneTex)=>{const u={uS:st.S,uS2:st.E,uVP:vp,uSVP:shw.vp,uEye:cam.eye,uFwd:cam.fwd,uRt:cam.right,uUp:cam.upv,uRes:[w,h,h/(2*cam.tanY)],uFoc:[mir?0:ap,fd],uTr:[ph*NB-Math.floor(ph*NB),NB*HZ,NB/SPS,pad],uB0:((Math.floor(ph*NB)%(TOT*NB))+TOT*NB)%(TOT*NB),uSps:SPS*HZ,uStr:ctx.rate*(ctx.live?1/120:1/420),uMir:mir,uAmt:amt,uTrail:R.trail,uShadow:shw.tex,uEnv:R.env,uScene:sceneTex||kit.white,uSoft:sceneTex?1:0};
    kit.set(SP,u);inst(gl.TRIANGLES,80*14*6,20);kit.set(DP,{...u,uKind:0,uPer:per});inst(gl.TRIANGLE_STRIP,4,per*ND);kit.set(DP,{...u,uKind:1});inst(gl.TRIANGLE_STRIP,4,nd*4)};
  // mirrored world for the water
  const mvp=M.mul(cam.vp,M.mul(M.trans(0,2*WL,0),M.scale(1,-1,1))),rf=kit.target('beach.reflT',W>>1,H>>1,{depth:true,mips:true});kit.bind(rf,[0,0,0,0]);kit.state(true);
  if(horse>.001){kit.set(HP,{...hu,uVP:mvp,uShell:0,uMirror:1,uPxW:4*cam.tanY/H});Hs.draw(kit,HP,pose)}
  kit.state(true,'premul');gl.depthMask(false);drops(cam.vp,W>>1,H>>1,1,1100,1500,null);kit.genMips(rf);
  // scene
  const sc=kit.target('beach.scene',W,H,{depth:true});kit.bind(sc,[0,0,0,2e4]);kit.state(true);
  if(horse>.001){const u={...hu,uVP:cam.vp,uMirror:0,uPxW:2*cam.tanY/H};kit.set(HP,{...u,uShell:0});Hs.draw(kit,HP,pose);
    const px=2*cam.tanY/H*V.len(V.sub(cam.eye,[.5,1.2,0]));const ns=px<.0022?6:0;for(let i=1;i<=ns;i++){kit.set(HP,{...u,uShell:i/ns});Hs.draw(kit,HP,pose,'body')}}
  kit.quad(kit.program('beach.bg',null,BG_FS),{uEye:cam.eye,uFwd:cam.fwd,uRt:cam.right,uUp:cam.upv,uTan:tan,uPz:[-cam.proj[10],cam.proj[14]],uVP:cam.vp,uSVP:shw.vp,uSky:R.sky,uEnv:R.env,uRip:R.rip,uFoam:R.foam,uWake:wake.tex[0],uRefl:rf.tex[0],uShadow:shw.tex,uDist:dist,uTau:tau,uHz:2*cam.tanY/H,uPx:H/(2*cam.tanY),uWk:wk});
  // lens into T, depth carried over so others can composite
  if(T.depth){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,sc.fbo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,T.fbo);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.DEPTH_BUFFER_BIT,gl.NEAREST)}
  kit.state();gl.depthMask(false);const cocI=ap*H;kit.quad(kit.program('beach.dof',null,DOF_FS),{uT:sc.tex[0],uD:[cocI,fd,Math.min(cocI*1.05,H*.02),0],uPx:[1/W,1/H],uSeed:ctx.jitter?ctx.jitter[0]*37+ctx.jitter[1]*91:0},T);
  // spray, in front of it all
  kit.state(false,'premul');gl.depthMask(false);
  {const MP=kit.program('beach.mist',MIST_VS,MIST_FS);kit.set(MP,{uS:st.S,uS2:st.E,uVP:cam.vp,uSVP:shw.vp,uEye:cam.eye,uFwd:cam.fwd,uRt:cam.right,uUp:cam.upv,uShadow:shw.tex,uFoam:R.foam,uScene:sc.tex[0],uEnv:R.env,uTan:tan,uInv:[1/W,1/H]});inst(gl.TRIANGLE_STRIP,4,MN*ND)}
  drops(cam.vp,W,H,0,7000,8000,sc.tex[0]);gl.depthMask(true);kit.state();return cam};
RUN.scenes.beach={init,spec,render,SUN,WL};
})();

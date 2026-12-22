// DRAWN — owned by agent DRAWN. Styles ink, comic, anime: three hands, three worlds, one gallop.
(() => { 'use strict';
const {V,M,clock,ss,lerp,hash,clamp,chunks}=RUN;
let kit,gl,noiseT,fibT,nullVAO,STR;
const FRAG='#include <noise>\n#include <color>\n#include <drawn-body>\nin vec2 vUV;out vec4 o;\n';
// ---------------------------------------------------------------- shared GLSL
chunks['drawn-body']=`
uniform sampler2D uN;uniform vec4 uF;uniform vec2 uRes;uniform float uPx; // uF: centre x, centre y, half w, half h (metres on the horse plane)
vec2 plane(vec2 uv){return uF.xy+(uv*2.-1.)*uF.zw;}
vec2 toUV(vec2 w){return (w-uF.xy)/uF.zw*.5+.5;}
float sat(float x){return clamp(x,0.,1.);}
vec3 zones(vec3 b){float lg=smoothstep(1.04,.84,b.y),nk=smoothstep(.62,.86,b.x+(b.y-1.5)*.35)*smoothstep(1.25,1.45,b.y);nk*=1.-lg;return vec3(lg,nk,(1.-nk)*(1.-lg));}
// (along, across) of the muscle flow, three charts blended by the caller
vec2 chLeg(vec3 b){return vec2(b.y,b.x+b.z*.6+(b.z>0.?0.:.4));}
vec2 chNeck(vec3 b){return vec2(dot(b.xy,vec2(.62,.78)),dot(b.xy,vec2(-.78,.62))+b.z*.4);}
vec2 chBody(vec3 b){float hq=smoothstep(-.15,-.45,b.x),sh=smoothstep(.15,.5,b.x);vec2 h=b.xy-vec2(-.25,.95),s=b.xy-vec2(.95,1.1);float an=b.y+abs(b.z)*-.55;return vec2(b.x-an*.2,mix(mix(an+b.x*.12,length(h*vec2(.8,1.))*1.1,hq),length(s)*1.05,sh));}
float bristle(vec3 b,float f){vec3 z=zones(b);vec2 l=chLeg(b),n=chNeck(b),m=chBody(b);return texture(uN,vec2(l.x*.5,l.y*f*1.6)).b*z.x+texture(uN,vec2(n.x*.45+.3,n.y*f)).b*z.y+texture(uN,vec2(m.x*.3+.6,m.y*f)).b*z.z;}
`;
const NOISE_FS=`#include <noise>
in vec2 vUV;out vec4 o;
float pn(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(mod(i,per)),hash21(mod(i+vec2(1,0),per)),f.x),mix(hash21(mod(i+vec2(0,1),per)),hash21(mod(i+vec2(1,1),per)),f.x),f.y);}
float pf(vec2 u,float b,int n){float a=.5,s=0.,t=0.;for(int i=0;i<n;i++){s+=a*pn(u*b,vec2(b));t+=a;a*=.52;b*=2.;}return s/t;}
void main(){vec2 u=vUV;float br=pn(u*vec2(6.,96.),vec2(6,96))*.45+pn(u*vec2(12.,220.)+7.,vec2(12,220))*.55;
 float w=1.;vec2 q=u*64.,i=floor(q);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);w=min(w,length(c+hash22(mod(c,64.))-q));}
 o=vec4(smoothstep(.2,.8,pf(u,4.,6)),smoothstep(.2,.8,pf(u+.37,32.,4)),smoothstep(.14,.86,br),w);}`;
const FIB_FS=`#include <noise>
in vec2 vUV;out vec4 o;
void main(){float f=0.,g=0.;for(int k=0;k<2;k++){float C=k==0?14.:26.;vec2 q=vUV*C,i=floor(q);for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 c=i+vec2(x,y),h=hash22(mod(c,C)+float(k)*31.),h2=hash22(mod(c,C)+7.7+float(k)*13.);float a=h2.x*6.283;vec2 d=vec2(cos(a),sin(a)),r=q-(c+h);float t=clamp(dot(r,d),-1.3,1.3);float bend=(h2.y-.5)*.9;float dd=length(r-d*t-vec2(-d.y,d.x)*bend*(t*t-.4));float w=.018+.02*h.x;f=max(f,(1.-smoothstep(w,w*3.2,dd))*(1.-abs(t)/1.35)*(.35+.65*h.y));}}
 vec2 q=vUV*40.,i=floor(q);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y),h=hash22(mod(c,40.)+91.);if(h.x>.8)g=max(g,1.-smoothstep(.04,.1,length(c+hash22(mod(c,40.)+3.)-q)));}
 o=vec4(f,g,0,1);}`;
// contour seeds: sub-pixel edge position + the width this spot of line wants (px)
const EDGE_FS=FRAG+`uniform sampler2D uG0,uG1,uS;uniform float uBoil;
void main(){ivec2 sz=textureSize(uG0,0);vec2 ra=vec2(sz)/uRes;ivec2 c=ivec2(vUV*vec2(sz));o=vec4(0);
 vec2 acc=vec2(0);float n=0.,sil=0.;vec4 A0=vec4(0,0,0,1e3),A1=vec4(0);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 p=c+ivec2(x,y);vec4 a=texelFetch(uG0,p,0);vec4 a1=texelFetch(uG1,p,0);
  for(int k=0;k<2;k++){ivec2 q=p+(k==0?ivec2(1,0):ivec2(0,1));vec4 b=texelFetch(uG0,q,0);float e=0.,s=0.;
   if((a.w>0.)!=(b.w>0.)){e=1.;s=1.;}else if(a.w>0.){vec4 b1=texelFetch(uG1,q,0);bool ha=a1.w>.5&&a1.w<2.5,hb=b1.w>.5&&b1.w<2.5;float dd=abs(a.w-b.w);
     if(ha&&hb){if(dd>HAIRD)e=.6;}else if(ha!=hb){e=dd>.02?.7:.35;}else{if(dd>.05)e=1.;if(abs(a1.w-b1.w)>.5)e=max(e,.6);if(dot(a.xyz,b.xyz)<.35)e=max(e,.5);}}
   if(e>0.){acc+=vec2(q+p)*.5+.5-(vUV*vec2(sz));n+=1.;sil=max(sil,max(s,e*.8));bool nb=b.w>0.&&(a.w==0.||b.w<a.w);vec4 m0=nb?b:a;if(m0.w<A0.w){A0=m0;A1=nb?texelFetch(uG1,q,0):a1;}}}}
 if(n>0.){vec3 N=A0.xyz*.2,B=A1.xyz;for(int i=0;i<12;i++){float g=float(i)*2.39996;vec4 q=texture(uS,vUV+vec2(cos(g),sin(g))*(1.5+float(i)*.45)*uPx/uRes);N+=q.xyz*q.w;}N=normalize(N+1e-5);float id=A1.w;float w=WIDTH;o=vec4(acc/n/ra,max(w*uPx,.2),sil>.95?1.:.5);}}`;
const JFA_FS=`in vec2 vUV;out vec4 o;uniform sampler2D uT;uniform int uS;void main(){ivec2 p=ivec2(gl_FragCoord.xy),sz=textureSize(uT,0);float b=1e9;o=vec4(99,99,0,0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 d=ivec2(x,y)*uS,q=p+d;if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,sz)))continue;vec4 v=texelFetch(uT,q,0);if(v.w<=0.)continue;vec2 f=v.xy+vec2(d);float s=length(f)-v.z;if(s<b){b=s;o=vec4(f,v.zw);}}}`;
// smoothed normals (bilateral) + anti-aliased coverage
const NBLUR_FS=`in vec2 vUV;out vec4 o;uniform sampler2D uG0;uniform float uR;uniform vec2 uRes;void main(){vec4 c=texture(uG0,vUV);ivec2 s=textureSize(uG0,0);ivec2 p=ivec2(vUV*vec2(s));float a=0.;for(int i=0;i<4;i++)a+=step(.01,texelFetch(uG0,p-ivec2(i&1,i>>1),0).w)*.25;
 vec4 z=texelFetch(uG0,p,0);vec3 n=z.xyz*1.5;if(z.w>0.)for(int i=0;i<20;i++){float g=float(i)*2.39996,r=sqrt((float(i)+.5)/20.)*uR;vec4 q=texelFetch(uG0,p+ivec2(vec2(cos(g),sin(g))*r),0);if(q.w>0.&&abs(q.w-z.w)<.14)n+=q.xyz;}o=vec4(normalize(n+1e-5),a);}`;
// generic instanced brush ribbon (cubic bezier on the horse plane, metres)
const STR_VS=`in vec3 aPos;in vec4 aI0,aI1,aI2,aI3;uniform vec4 uF;uniform vec2 uJit;uniform float uPxM,uExp;out vec3 vS;flat out vec4 vA,vB;
void main(){float u=aPos.x,k=1.-u;vec2 p=k*k*k*aI0.xy+3.*k*k*u*aI0.zw+3.*k*u*u*aI1.xy+u*u*u*aI1.zw;vec2 d=3.*k*k*(aI0.zw-aI0.xy)+6.*k*u*(aI1.xy-aI0.zw)+3.*u*u*(aI1.zw-aI1.xy);
 vec2 n=normalize(vec2(-d.y,d.x)+1e-6);float pr=pow(clamp(u/max(aI3.z,1e-3),0.,1.),.6)*pow(clamp(k/max(aI3.w,1e-3),0.,1.),.7);float w=aI2.x*pr+uExp,ww=w+uPxM*1.5;p+=n*aPos.y*ww;
 vS=vec3(u,aPos.y*ww/max(w,1e-5),max(w,1e-5));vA=aI2;vB=vec4(aI3.xy,length(aI0.zw-aI0.xy)+length(aI1.xy-aI0.zw)+length(aI1.zw-aI1.xy),0.);gl_Position=vec4((p-uF.xy)/uF.zw+uJit,0.,1.);}`;
// particles thrown by hoof strikes. uK[i] = x, y, age, seed ; instance -> strike + random
const PART_VS=`#include <noise>
uniform vec4 uF;uniform vec4 uK[16];uniform int uNK,uPer;uniform vec2 uJit;uniform vec4 uP;uniform vec4 uQ;uniform float uOut;out vec2 vP;flat out vec4 vR,vI;
void main(){int s=gl_InstanceID/uPer,j=gl_InstanceID-s*uPer;vec4 k=uK[s];vec3 h=hash33(vec3(float(j)*1.37+k.w*17.,k.w*3.1,float(j)*.71)),h2=hash33(vec3(k.w*5.,float(j)*2.3,1.7));float a=k.z;
 vec2 v=vec2(mix(uP.x,uP.y,h.x),mix(uP.z,uP.w,h.y*h.y));vec2 c=k.xy+vec2((h2.x-.5)*.16,.02)+v*(uQ.w>0.?(1.-exp(-a*uQ.w))/uQ.w:a)+vec2(0,-.5*uQ.x*a*a);vec2 vel=v*(uQ.w>0.?exp(-a*uQ.w):1.)+vec2(0,-uQ.x*a);
 float r=mix(uQ.y,uQ.z,pow(h.z,3.));vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=q*1.25;vR=vec4(h,h2.y);vI=vec4(a,k.w,h2.z,r);
 vec2 dir=normalize(vel+1e-4);float sl=1.+min(length(vel)*STRETCH,3.);vec2 e=SPIN>0.?vec2(q.x*cos(a*SPIN*(h2.y-.5)+h2.x*6.)-q.y*sin(a*SPIN*(h2.y-.5)+h2.x*6.),q.x*sin(a*SPIN*(h2.y-.5)+h2.x*6.)+q.y*cos(a*SPIN*(h2.y-.5)+h2.x*6.)):dir*q.x*sl+vec2(-dir.y,dir.x)*q.y;
 r=r*(GROW)+uOut*step(.004,r*(GROW));bool dead=a<=0.||c.y<-.06-.1*h2.z||a>LIFE;gl_Position=dead?vec4(2,2,2,1):vec4((c+e*r*1.25-uF.xy)/uF.zw+uJit,0.,1.);}`;
// ---------------------------------------------------------------- shared JS
const tg=(n,w,h,o)=>kit.target('drawn.'+n+'.'+w+'x'+h,w,h,o);
const prog=(n,fs,def,vs)=>kit.program('drawn.'+n,vs||null,fs,def);
const memo=(f,max=64)=>{const c=new Map();return k=>{let v=c.get(k);if(v===undefined){v=f(k);if(c.size>max)c.delete(c.keys().next().value);c.set(k,v)}return v}};
const wrap=t=>((t%90)+90)%90;
const poseAt=memo(t=>RUN.Horse.pose(clock.phase(t),{leap:RUN.leap(wrap(t)),t}),40);
const q12=t=>Math.floor(t*12+.3),stepT=t=>q12(t)/12; // +.3: a step never falls on a 1/60 frame, so shutter samples agree
const landX=memo(n=>{const p=RUN.Horse.pose(RUN.Horse.FALLS[n]+.02,{leap:0,t:0});const h=p.hooves.find(h=>h.name===n);return[h.pos[0]+.02*clock.STRIDE_M,h.pos[2]]});
const landT=memo(p=>clock.timeOfPhase(p),200);
// the last hoof strikes before t, newest first: {x (horse frame, now), z, age s, k (integer id), hoof}
const strikes=(t,n)=>{const ph=clock.phase(t),d=clock.dist(t),out=[];const F=RUN.Horse.FALLS;for(const h in F){for(let k=0;k<4;k++){const s=Math.floor(ph-F[h])-k,p=s+F[h];if(p<0)continue;const tl=landT(p);const[lx,lz]=landX(h);out.push({x:lx-(d-p*clock.STRIDE_M),z:lz,age:t-tl,k:s*4+Object.keys(F).indexOf(h),hoof:h})}}return out.sort((a,b)=>a.age-b.age).slice(0,n)};
const frameOf=(ctx,T,o)=>{const asp=T.w/T.h,cam=kit.sideCam(ctx,asp,-(o.x||0));return{w:T.w,h:T.h,asp,cam,px:T.w/1408,F:[RUN.SIDE.cx-(o.x||0),RUN.SIDE.cy,4.5,4.5/asp],J:ctx.jitter?[ctx.jitter[0]*2/ctx.w,ctx.jitter[1]*2/ctx.h]:[0,0]}};
const proj=(cam,F,p)=>{const q=M.proj(cam.vp,p);return[F[0]+q[0]*F[2],F[1]+q[1]*F[3]]};
const base=f=>({uN:noiseT.tex[0],uF:f.F,uRes:[f.w,f.h],uPx:f.px});
// body only (hair is drawn as brush locks). tex0 normal+view depth, tex1 bind pos+region, tex2 dark points, white marks, ao
const gbuf=(tag,f,cam,pose)=>{const k=f.w>1500?1.5:2,T=tg('g'+tag,Math.round(f.w*k),Math.round(f.h*k),{color:['rgba16f','rgba16f','rgba8'],depth:true,filter:'nearest'});kit.bind(T,[0,0,0,0]);kit.state(true);
  const P=kit.program('drawn.gbuf','#include <horse>\nuniform mat4 uVP;out vec3 vN,vB,vW;out vec4 vR;flat out float vId;void main(){vec3 P,N;horseSkin(P,N);vW=P;vN=N;vB=aPos;vR=aReg;vId=aReg.x;gl_Position=uVP*vec4(P,1.);}','in vec3 vN,vB,vW;in vec4 vR;flat in float vId;layout(location=0)out vec4 a;layout(location=1)out vec4 b;layout(location=2)out vec4 c;uniform vec3 uEye,uFw;void main(){vec3 n=normalize(vN);if(dot(n,uEye-vW)<0.)n=-n;a=vec4(n,dot(vW-uEye,uFw));b=vec4(vB,vId);c=vId<.5?vec4(vR.yzw,1.):vec4(0.,0.,vR.w,1.);}');
  kit.set(P,{uVP:cam.vp,uEye:cam.eye,uFw:cam.fwd});RUN.Horse.draw(kit,P,pose,'body');return T};
// weighted distance to the nearest contour. Result: xy offset to the line, z half width; sd = length(xy)-z
const contour=(tag,f,G,S,style,WIDTH,HAIRD,boil=0,reach=32)=>{let A=tg('jA'+tag,f.w,f.h,{filter:'nearest'}),B=tg('jB'+tag,f.w,f.h,{filter:'nearest'});kit.state();kit.quad(prog('edge.'+style,EDGE_FS,{WIDTH,HAIRD}),{...base(f),uG0:G.tex[0],uG1:G.tex[1],uS:S.tex[0],uBoil:boil},A);
  const P=prog('jfa',JFA_FS);for(let s=reach;s>=1;s>>=1){kit.quad(P,{uT:A.tex[0],uS:s},B);[A,B]=[B,A]}return A};
const nblur=(tag,f,G,r)=>{const T=tg('n'+tag,f.w,f.h,{});kit.state();kit.quad(prog('nblur',NBLUR_FS),{uG0:G.tex[0],uR:r*f.px*(G.w/f.w),uRes:[f.w,f.h]},T);return T};
const MAXS=700;class Batch{constructor(){this.n=0;this.a=[0,1,2,3].map(()=>new Float32Array(MAXS*4))}
  // p0..p3 [x,y]; w half width; dry 0..1; dens; seed; kind, col; taper in/out (fraction of length)
  add(p0,p1,p2,p3,w,dry,dens,seed,kind=0,col=0,ti=.1,to=.4){if(this.n>=MAXS)return;const i=this.n++*4,[a,b,c,d]=this.a;a[i]=p0[0];a[i+1]=p0[1];a[i+2]=p1[0];a[i+3]=p1[1];b[i]=p2[0];b[i+1]=p2[1];b[i+2]=p3[0];b[i+3]=p3[1];c[i]=w;c[i+1]=dry;c[i+2]=dens;c[i+3]=seed;d[i]=kind;d[i+1]=col;d[i+2]=ti;d[i+3]=to}
  draw(P,f,u,blend){if(!this.n)return;this.a.forEach((d,i)=>STR.update('aI'+i,d.subarray(0,this.n*4)));kit.state(false,blend);kit.set(P,{...base(f),uJit:f.J,uPxM:2*f.F[2]/f.w,uExp:0,...u});STR.draw(gl.TRIANGLE_STRIP,50,0,this.n)}}
const parts=(P,f,K,per,u,blend)=>{if(!K.length)return;const a=new Float32Array(64);K.slice(0,16).forEach((s,i)=>a.set([s.x,.02+(s.y||0),s.age,s.k%977+.5],i*4));kit.state(false,blend);kit.set(P,{...base(f),uJit:f.J,uK:a,uNK:K.length,uPer:per,...u});gl.bindVertexArray(nullVAO);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,per*Math.min(16,K.length))};
let ready=false;const init=k=>{kit=k;gl=k.gl;if(ready)return;ready=true;nullVAO=gl.createVertexArray();
  noiseT=kit.target('drawn.noise',1024,1024,{wrap:'repeat',mips:true});kit.state();kit.quad(prog('bakeN',NOISE_FS),{},noiseT);kit.genMips(noiseT);
  fibT=kit.target('drawn.fib',1024,1024,{wrap:'repeat',mips:true});kit.quad(prog('bakeF',FIB_FS),{},fibT);kit.genMips(fibT);
  const s=[];for(let i=0;i<25;i++)s.push(i/24,-1,0,i/24,1,0);const z=()=>[new Float32Array(MAXS*4),4,1];STR=kit.mesh({attribs:{aPos:[new Float32Array(s),3],aI0:z(),aI1:z(),aI2:z(),aI3:z()},dynamic:true})};
// hair as locks: calls cb([p0..p3], half width, index, isTail, view depth, scale)
const thru=(a,b,c,d)=>[a,[0,1].map(k=>(-5*a[k]+18*b[k]-9*c[k]+2*d[k])/6),[0,1].map(k=>(2*a[k]-9*b[k]+18*c[k]-5*d[k])/6),d];
const locks=(pose,f,o,cb)=>{const J=pose.joints,P=p=>proj(f.cam,f.F,p),dep=p=>V.dot(V.sub(p,f.cam.eye),f.cam.fwd),row=q=>{const a=[];for(let i=0;J[q+i];i++)a.push(J[q+i]);return a},at=(A,k)=>{const x=clamp(k)*(A.length-1),i=Math.min(A.length-2,Math.floor(x));return V.mix(A[i],A[i+1],x-i)};
  const h=(i,a)=>hash(i*3.17+a*11.3+(o.salt||0)),A=row('mane'),Bm=row('manb'),C=row('manc'),F=row('fore'),T=row('tail'),e0=o.ext||1;const c0=A.length?A[2]||A[0]:[0,1.5,0],sc=Math.hypot(...V.sub([...P(V.add(c0,V.mul(f.cam.upv,.1))),0],[...P(c0),0]))/.1;
  const put=(a,b,c,d,w,i,tail)=>cb(thru(P(a),P(b),P(c),P(d)),w*sc,i,tail,dep(V.mix(a,c,.5)),sc);
  if(T.length>3)for(let q=0;q<o.nt;q++){const i=q%2?o.nt-1-(q>>1):q>>1,s=(i+.5)/o.nt*2-1,L=.35+.85*h(i,1)*(1-.35*Math.abs(s)),n=T.length-1,e=V.sub(T[n],T[n-2]),sp=(o.spread||1)*s*.17;const off=(p,k)=>[p[0]+k*.25,p[1]+k,p[2]+s*.05];
      put(off(T[0],s*.018),off(at(T,.36),sp*.42+.02),off(at(T,.74),sp*.9+.01),V.add(off(T[n],sp*1.5+(h(i,2)-.5)*.10),V.mul(e,L*e0)),.052*(.75+.5*h(i,3))*(1-.25*Math.abs(s)),i+50,1)}
  if(o.long&&A.length>1)put(V.add(at(A,0),[-.10,-.01,.03]),V.add(at(A,.30),[-.03,.0,.04]),V.add(at(A,.68),[-.03,.0,.04]),V.add(at(A,1),[.03,-.02,.03]),.042,97,0);
  if(A.length>1&&Bm.length&&C.length)for(let i=0;i<o.nm;i++){const k=(i+.5+(h(i,4)-.5)*.5)/o.nm,a=at(A,k),b=at(Bm,k),c0=at(C,k),c=o.long?V.mix(c0,V.add(b,[-.17,.01,0]),.45):c0,l0=V.len(V.sub(c,b)),e=o.long?V.mix(V.sub(c,b),[-l0*1.15,-.02,0],.65):V.sub(c,b),L=o.long?1.5+.8*h(i,5):(.20+1.5*h(i,5))*e0,z=.045;const j=(h(i,6)-.5)*.10*(o.spread||1);put([a[0]+.02,a[1]-.015,z],[b[0],b[1]+j*.4,z*1.4],[c[0],c[1]+j,z*1.2],[c[0]+e[0]*L,c[1]+e[1]*L+j*2.0-.03*L,z],.050*(o.long?.85+.35*h(i,7):.55+.95*h(i,7)),i,0)}
  if(F.length>1){const e=V.sub(F[1],F[0]);for(let i=0;i<(o.nf||2);i++){const j=(h(i,8)-.5)*.05;put([F[0][0]+.02,F[0][1]-.01,.02],V.add(F[0],V.add(V.mul(e,.6),[0,.035+j,0])),V.add(F[1],[-.02,.01+j,0]),V.add(F[1],V.add(V.mul(e,(.9+.6*h(i,9))*e0),[0,j*2,0])),.026,i+90,0)}}};
const joints=(pose,re)=>Object.keys(pose.joints).filter(n=>re.test(n)).map(n=>pose.joints[n]);

// ================================================================ INK
const INK_HORSE=FRAG+`uniform sampler2D uG0,uG1,uS,uJ;uniform float uBoil;
void main(){ivec2 sz=textureSize(uG0,0),p=ivec2(vUV*vec2(sz));vec4 g0=texelFetch(uG0,p,0),g1=texelFetch(uG1,p,0),s=texture(uS,vUV);vec4 j=texture(uJ,vUV);
 float sd=length(j.xy)-j.z;if(j.w<=0.)sd=99.;float blk=0.,wash=0.,cov=0.;
 vec2 w=plane(vUV);float n1=texture(uN,w*.33+uBoil*.17).r,n2=texture(uN,w*1.1+uBoil*.31).g;
 // calligraphic contour: ragged, breaks into bristles where the brush runs dry
 float lb=texture(uN,vec2(dot(w,vec2(.3,.2))+uBoil*.11,(w.x*.5-w.y)*2.3)).b;float dry=smoothstep(.35,.7,texture(uN,w*.23+3.1+uBoil*.07).r);
 float ln=1.-smoothstep(-.8*uPx,.9*uPx,sd+(n2-.5)*1.5*uPx+(texture(uN,w*.62+uBoil*.2).r-.45)*2.2*uPx);ln*=mix(1.,smoothstep(.25,.6,lb+.12),dry);
 if(g0.w>0.){vec3 N=s.xyz,B=g1.xyz;float id=g1.w;vec3 z=zones(B);cov=1.;bool hair=id>.5&&id<2.5;float far=step(B.z,0.)*z.x;
  float nl=dot(N,normalize(vec3(.1,.85,.5)));float br=bristle(B,2.2);float br2=bristle(B+.37,4.6);
  // where a painter would load the brush
  float heavy=0.;heavy+=.55*smoothstep(.45,.8,B.x)*smoothstep(1.55,1.2,B.y)*z.z;                // chest
  heavy+=.42*z.y*smoothstep(.02,-.10,dot(B.xy-vec2(.9,1.75),vec2(-.78,.62)));                     // underside of the neck
  heavy+=.38*smoothstep(-.62,-.95,B.x)*z.z;heavy+=.30*smoothstep(1.2,1.0,B.y)*z.z;               // buttock, belly line
  heavy+=z.x*mix(.10,.42,smoothstep(.75,.25,B.y));heavy+=.45*z.y*smoothstep(1.32,1.5,B.x);       // legs darken downwards, muzzle
  float tone=(1.-nl)*.62-.16+heavy*.85+(n1-.5)*.35;
  float dryb=smoothstep(-.10,.16,tone-.30-(1.-br)*.60);                                           // bristle lines
  float solid=smoothstep(.78,1.0,tone+(br2-.5)*.35);blk=max(dryb*.8*smoothstep(.2,.6,tone),solid*1.25);
  wash=smoothstep(.08,.58,tone+(n1-.5)*.34)*.46+smoothstep(.5,.9,tone)*.25;
  if(far>.5){blk=smoothstep(.45,.9,tone+(br-.5)*.5)*.25;wash=.30+.35*n1;ln*=.55;}
  if(hair){vec2 hc=id<1.5?vec2(B.x*.5,B.y*1.3+B.x*.2):vec2(dot(B.xy,vec2(-.91,-.42))*.32,dot(B.xy,vec2(.42,-.91))*2.4);float st=texture(uN,hc+uBoil*.13).b;float dr=id<1.5?.62:mix(.80,.42,smoothstep(-.9,-1.6,B.x));blk=1.15*smoothstep(dr+.12,dr-.12,st);wash=.35*(1.-.6*smoothstep(dr-.1,dr+.1,st));ln*=.5;}
  if(id>2.5&&id<3.5){blk=1.35;wash=.3;}
  if(id>3.5&&id<4.5){blk=1.6;}if(id>4.5&&id<5.5)blk=max(blk,1.);
 }
 o=vec4(max(blk,ln*1.45),wash*(1.-ln),max(cov,ln),1.);}`;
const INK_STR=FRAG.replace('in vec2 vUV;','in vec3 vS;flat in vec4 vA,vB;')+`
void main(){float u=vS.x,v=vS.y,w=vS.z,sd=vA.w;float cnt=clamp(vA.x*90.,1.5,14.)*.045;vec2 q=vec2(u*vB.z*.22+sd*7.31,v*cnt+sd*3.17);float b=texture(uN,q).b,b2=texture(uN,q*vec2(2.3,2.1)+.4).b,n=texture(uN,vec2(u*vB.z*.8+sd,v*.03+sd*2.)).g;
 float load=1.12-vA.y*(.42+.62*u)-vA.y*.22*abs(v);float a=smoothstep(-.10,.10,load-(b*.65+b2*.35));float e=1.-smoothstep(.72,1.05,abs(v)+(n-.5)*.7);
 float d=a*e*vA.z;float pool=smoothstep(.35,.0,u)*(1.-vA.y);if(vB.x>.5){o=vec4(0.,d,0.,0.);}else o=vec4(d*(1.+pool*.3),0.,d*.5,0.);}`;
const INK_DROP=`#include <noise>
in vec2 vP;flat in vec4 vR,vI;out vec4 o;void main(){float r=length(vP)+(vnoise(vP*2.3+vR.xy*40.)-.5)*.45;float d=1.-smoothstep(.72,.98,r);if(d<=0.)discard;o=vec4(d*(1.1+.4*vR.w)*(1.-smoothstep(.5,.75,vI.x)*.4),0.,0.,0.);}`;
const INK_COMP=FRAG+`uniform sampler2D uD,uFib;uniform float uDist,uK,uBoil,uAsp,uBd;
float ridge(float x,float s,float f){float a=texture(uN,vec2(x*f,s)).r,b=texture(uN,vec2(x*f*3.1+.3,s+.31)).r,c=texture(uN,vec2(x*f*9.,s+.17)).r;return a*a*1.25+(b-.5)*.32*a+(c-.5)*.07;}
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a,q=p-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
void main(){vec2 w=plane(vUV);vec2 pw=w*.28;vec2 fb=texture(uFib,pw*1.6).rg;float gr=texture(uN,pw*3.7).g,gr2=texture(uN,pw*.6).r,wo=texture(uN,w*2.9).a;
 vec3 paper=vec3(.925,.885,.80)*(1.-.05*(gr2-.4)-.045*(gr-.5));paper+=fb.r*vec3(.035,.032,.024)-fb.g*vec3(.10,.12,.13);paper*=1.-.10*dot(vUV-.5,vUV-.5)*2.;
 // paper drinks the ink: warp lookups along the fibres
 vec2 wp=(vec2(texture(uN,w*.9).g,texture(uN,w*.9+.43).g)-.5)*vec2(2.2)*uPx/uRes;vec2 wp2=(vec2(texture(uN,w*.55).r,texture(uN,w*.55+.43).r)-.5)*22.*uPx/uRes;
 vec4 d0=texture(uD,vUV+wp),d2=textureLod(uD,vUV+wp2*.4,2.6),d4=textureLod(uD,vUV+wp2,4.2);
 // ink spreading as the page opens
 float arrive=1.-sat(textureLod(uD,vUV+wp2*2.,5.5).x*1.1+.25*textureLod(uD,vUV+wp2,3.5).x);float fr=uK*1.75-arrive-(texture(uN,w*.45).r-.3)*.55-(texture(uN,w*2.3).g-.5)*.25;float rev=smoothstep(-.03,.10,fr);float rim=rev*(1.-smoothstep(.08,.30,fr))*step(uK,.98);
 float blk=d0.x*rev,wash=d0.y*rev;
 float bleed=smoothstep(.10,.75,d4.x)*.20+smoothstep(.12,.6,d2.x)*.22;bleed*=(.45+.9*texture(uN,w*.9).r)*rev;
 float edge=sat((d0.y-d2.y)*1.6)*.35*rev;                                                           // pigment dries darker on the rim of a wash
 // mountains: wet ridge line, body dissolving into mist
 float mist=texture(uN,vec2(w.x*.05+uDist*.0016,w.y*.18)).r;float bg=0.;
 for(int i=0;i<3;i++){float fi=float(i),pr=uDist*mix(.004,.016,fi*.5);float h=1.18+ridge(w.x+pr+fi*13.7,.13+fi*.29,mix(.052,.075,fi*.5))*mix(2.7,1.15,fi*.5);float n=texture(uN,vec2(w.x+pr,w.y)*.9).r;float dd=h-w.y+(n-.5)*.10;
  float cun=texture(uN,vec2((w.y+(w.x+pr)*.55)*.42,((w.x+pr)*.9-w.y*.4)*1.1)).b;float a=smoothstep(-.015,.045,dd);float f=exp(-max(dd,0.)*mix(1.5,2.6,fi*.5));float line=smoothstep(.10,.0,abs(dd-.03))*.25;
  bg=max(bg*(1.-a*.55),a*(f*(.60+.5*smoothstep(.45,.75,cun)*smoothstep(.0,.25,dd)*smoothstep(.35,.65,texture(uN,vec2(w.x+pr,w.y)*.31+.7).r))+line)*mix(.24,.50,fi*.5)*(1.12-.7*mist));}
 bg*=smoothstep(.62,1.35,w.y);
 // ground: a breath of wash under the horse, with one long dry sweep
 float gx=w.x+uDist;float gy=w.y+.05;float gn=texture(uN,vec2(gx*.055,w.y*.42+.2)).r;float gw=smoothstep(.30,.62,gn+.42*exp(-gy*gy*9.)-.25)*exp(-gy*gy*5.)*smoothstep(4.7,1.5,abs(w.x+.4));bg+=gw*.28*(.55+.7*texture(uN,vec2(gx*.16,w.y*.9)).r);
 bg*=smoothstep(-.25,.9,uK*1.4-(1.-texture(uN,w*.21).r)*.5);bg*=1.-sat(d0.z)*.92;
 float D=blk*2.7+wash*1.05+bleed+edge+rim*.35*sat(d2.x+d2.y)+bg*1.35;D*=1.-.22*smoothstep(.35,.1,wo)*smoothstep(.03,.4,D)*(1.-smoothstep(1.3,2.4,D))+.10*(gr-.5)*4.*smoothstep(.02,.2,D)*(1.-smoothstep(1.,2.,D));D=max(D-fb.r*.12*smoothstep(.1,.5,D),0.);
 vec3 c=paper*exp(-D*vec3(1.02,.985,.93))+vec3(.010,.010,.013)*(1.-exp(-D));
 // seal
 vec2 sp=(w-vec2(uF.x+3.62,max(uF.y-uF.w+.62,-.86)))/.30;float rn=(texture(uN,w*1.9).g-.5)*.16;float bx=max(abs(sp.x),abs(sp.y)*.86);float se=1.-smoothstep(.93,.99,bx+rn*.6);
 if(bx<1.2){float m=1e3;m=min(m,abs(length(sp-vec2(-.1,.18))-.42));m=max(m,-(sp.x+.55-sp.y*.2));m=min(m,seg(sp,vec2(-.62,-.62),vec2(.62,-.62)));m=min(m,seg(sp,vec2(-.38,-.62),vec2(-.18,-.22)));m=min(m,seg(sp,vec2(.10,-.62),vec2(.22,-.18)));m=min(m,seg(sp,vec2(.60,-.62),vec2(.50,.62)));m=min(m,seg(sp,vec2(.18,.70),vec2(.62,.66)));m=min(m,seg(sp,vec2(-.12,.16),vec2(.12,.30)));se*=smoothstep(.055,.10,m+rn*.35);
  se*=.80+.35*smoothstep(.2,.5,texture(uN,w*4.1+.2).g);c=mix(c,c*vec3(.86,.135,.085),sat(se)*.93);}
 o=vec4(c*c*.55+c*.45,1.);}`;
// brush strokes pinned to the anatomy: bind-space points (x,y) on the near or far flank, skinned every drawing
const INKS=[ // points, half width, dry, density, taper in, out, far leg too
 [[1.13,1.60,1.02,1.44,.89,1.25,.75,1.09],.034,.45,1.0,.2,.3],[[1.12,1.84,.97,1.62,.82,1.42,.72,1.22],.052,.86,.55,.2,.6],[[.98,1.82,.86,1.64,.70,1.50,.48,1.40],.040,.92,.40,.3,.7],
 [[.38,1.58,.50,1.44,.64,1.28,.71,1.08],.052,.80,.62,.25,.6],[[.24,1.46,.27,1.24,.34,1.06,.47,.92],.046,.88,.48,.3,.6],[[.70,1.22,.66,1.10,.58,1.00,.50,.93],.045,.70,.9,.2,.4],
 [[.51,1.00,.47,.84,.45,.68,.46,.52],.046,.62,1.0,.1,.25,1],[[.46,.52,.45,.41,.45,.30,.45,.18],.024,.30,1.1,.1,.1,1],[[.44,.17,.46,.11,.50,.07,.57,.03],.040,.05,1.3,.2,.1,1],
 [[-.46,1.55,-.64,1.40,-.62,1.16,-.44,.94],.068,.86,.55,.25,.6],[[-.24,1.40,-.29,1.20,-.33,1.02,-.42,.86],.040,.86,.48,.3,.6],[[-.44,1.42,-.54,1.30,-.52,1.12,-.40,1.02],.050,.95,.38,.3,.7],[[-.72,1.42,-.76,1.26,-.70,1.08,-.60,.94],.034,.72,.9,.2,.4],
 [[-.40,.98,-.52,.84,-.64,.71,-.75,.58],.052,.66,1.0,.12,.25,1],[[-.76,.60,-.76,.47,-.76,.34,-.76,.22],.027,.30,1.1,.1,.1,1],[[-.77,.19,-.75,.11,-.70,.07,-.63,.03],.040,.05,1.3,.2,.1,1],
 [[.36,.90,.12,.89,-.10,.94,-.30,1.00],.036,.80,.95,.15,.45],[[.24,1.08,.06,1.02,-.12,1.05,-.28,1.16],.060,.95,.40,.3,.6],[[.30,1.58,.08,1.53,-.2,1.56,-.52,1.58],.014,.75,.9,.15,.5],
 [[1.24,1.86,1.21,1.75,1.26,1.66,1.36,1.60],.013,.55,.75,.2,.5],[[1.33,1.88,1.41,1.77,1.49,1.68,1.56,1.58],.012,.60,.8,.2,.4],[[1.50,1.63,1.56,1.60,1.59,1.54,1.55,1.49],.026,.25,1.0,.3,.3]];
let anch=null;const findAnchors=()=>{const m=RUN.Horse.mesh,n=m.reg.length/4;const near=(x,y,s)=>{let b=1e9,k=0;for(let i=0;i<n;i++){const g=m.reg[i*4];if(g>.5&&g<2.5)continue;const z=m.pos[i*3+2]*s;if(z<0)continue;const dx=m.pos[i*3]-x,dy=m.pos[i*3+1]-y,q=dx*dx+dy*dy-z*.01;if(q<b){b=q;k=i}}return k};
  anch=[];for(const S of INKS)for(const s of S[6]?[1,-1]:[1]){const q=S[0];anch.push({S,s,i:[0,2,4,6].map(k=>near(q[k],q[k+1],s))})}};
const inkBody=(B,pose,f,boil)=>{if(!anch)findAnchors();anch.forEach((A,n)=>{const P=A.i.map(i=>proj(f.cam,f.F,RUN.Horse.skin(pose,i))),S=A.S,j=k=>(hash(n*3.7+k+boil*1.9)-.5)*.010;const c=thru(...P.map((p,k)=>[p[0]+j(k),p[1]+j(k+9)]));B.add(...c,S[1]*(A.s<0?.9:1),S[2],S[3]*(A.s<0?.42:1),hash(n*7.1+Math.floor(boil/2))*9,A.s<0&&S[1]>.03?1:0,0,S[4],S[5])})};
const inkHair=(B,pose,f,boil)=>{const r=(i,a)=>hash(i*1.93+a*5.1+boil*7.7);
  locks(pose,f,{nm:15,nt:9,nf:2,ext:1.5,spread:1.1},(c,w,i,tl)=>B.add(...c,w*(tl?1.0:.95),.66+.14*r(i,1),1.15,r(i,2)*9,0,0,.05,.62));
  locks(pose,f,{nm:22,nt:18,nf:2,ext:2.7,spread:2.0,salt:4.4},(c,w,i,tl)=>B.add(...c,w*.36,.88+.16*r(i,3),1.0,r(i,4)*9,0,0,.08,.6))};
const reeds=(B,d,f)=>{for(let c=Math.floor((d-8)/6.3);c<=Math.floor((d+8)/6.3);c++){const x0=(c*6.3+hash(c*3.3)*3-d)*1.75;if(x0<-6.2||x0>6.2)continue;const n=4+Math.floor(hash(c+.5)*4);for(let i=0;i<n;i++){const h=a=>hash(c*31.7+i*5.13+a),x=x0+(h(1)-.5)*.8,H=.55+h(2)*.95,ln=-.15-.5*h(3),y=-1.50-.35*h(4);
    B.add([x,y],[x+ln*.1,y+H*.4],[x+ln*.45,y+H*.8],[x+ln*1.25,y+H],.010+.006*h(5),.45,.62,h(6)*9,0,0,.05,.6);
    if(h(7)>.35){const k=.35+.3*h(8),a=[x+ln*k*.5,y+H*k];const s=h(9)>.4?-1:1;B.add(a,[a[0]+s*.12,a[1]+.18],[a[0]+s*.34,a[1]+.18],[a[0]+s*.55,a[1]-.02-.2*h(10)],.022,.55,.55,h(11)*9,0,0,.3,.7)}
    if(h(12)>.6)for(let q=0;q<5;q++)B.add([x+ln*1.2,y+H*.97],[x+ln*1.3-.03*q,y+H*1.02],[x+ln*1.4-.05*q,y+H*(1.02-.02*q)],[x+ln*1.5-.07*q,y+H*(.98-.05*q)],.012,.8,.5,h(q)*9,0,0,.2,.6)}}};
RUN.styles.ink={init,render(ctx,T,o={}){const f=frameOf(ctx,T,o),t=ctx.t,tq=stepT(t),boil=(q12(t)>>1)%8,pose=o.pose||poseAt(tq),d=clock.dist(tq);
  const G=gbuf('i',f,f.cam,pose),S=nblur('i',f,G,9),J=contour('i',f,G,S,'ink','(sil>.95?mix(.8,3.6,smoothstep(.55,-.65,N.y))*(.35+1.25*texture(uN,vec2(dot(B.xy,vec2(.7,.3)),B.y*.6)+uBoil*.05).r):1.7)*(id>.5&&id<2.5?.4:1.)*(B.y<.5?.8:1.)','.5',boil,16);
  const D=tg('inkD',f.w,f.h,{mips:true});kit.state();kit.quad(prog('ink.horse',INK_HORSE),{...base(f),uG0:G.tex[0],uG1:G.tex[1],uS:S.tex[0],uJ:J.tex[0],uBoil:boil},D);
  const B=new Batch();inkBody(B,pose,f,boil);inkHair(B,pose,f,boil);reeds(B,d,f);
  // flying ground strokes: planted in the world, so they pass exactly under the hooves
  for(let i=Math.floor((d-6)/1.7);i<=Math.floor((d+6)/1.7);i++){const h=a=>hash(i*7.7+a),x=i*1.7+h(1)*1.2-d,L=.5+1.5*h(2),y=-.06-.42*h(3)*h(3);B.add([x-L/2,y],[x-L/6,y+.03*(h(4)-.5)],[x+L/6,y+.05*(h(5)-.5)],[x+L/2,y+.02],.014+.045*h(6),.80,.50,h(7)*9,0,0,.15,.5)}
  B.draw(prog('ink.str',INK_STR,{},STR_VS),f,{},'add');
  const K=strikes(tq,12).filter(s=>s.age<.9);parts(prog('ink.drop',INK_DROP,{STRETCH:'.22',SPIN:'0.',GROW:'smoothstep(.0,.09,a)',LIFE:'.9'},PART_VS),f,K,34,{uP:[-3.4,1.6,.4,4.4],uQ:[9,.006,.050,0],uOut:0},'add');
  kit.genMips(D);kit.state();const k=clamp((t-24.35)/2.3,.12,1);
  kit.quad(prog('ink.comp',INK_COMP),{...base(f),uD:D.tex[0],uFib:fibT.tex[0],uDist:clock.dist(t),uK:k,uBoil:boil,uAsp:f.asp},T)}};
// ================================================================ COMIC
chunks['drawn-comic']=`
const vec3 CREAM=vec3(.985,.945,.84),YEL=vec3(1.,.78,.13),ORG=vec3(.965,.47,.10),RED=vec3(.86,.17,.12),MAR=vec3(.33,.06,.13),TEAL=vec3(.05,.49,.55),INK=vec3(.055,.035,.06);
float ht(vec2 px,float tone,float ang,float pitch){float c=cos(ang),s=sin(ang);vec2 q=mat2(c,s,-s,c)*px/pitch;vec2 f=fract(q)-.5;float r=sqrt(sat(tone))*.74;return smoothstep(.75/pitch,-.75/pitch,length(f)-r)*step(.004,tone);}
float wedge(vec2 v,float n,float seed,float r0,float r1,float th){float a=atan(v.y,v.x)/6.28318+.5,c=floor(a*n),f=abs(fract(a*n)-.5);float h=hash21(vec2(c,seed)),h2=hash21(vec2(c+.5,seed*1.7));float r=length(v)-mix(r0,r1,h*h);float w=th*h2*sat(r*.9);float px=n/(6.28318*max(length(v),.01))*uF.z*2./uRes.x;return smoothstep(px*.6,-px*.6,f-w)*step(0.,r);}
`;
const CMF=FRAG.replace('in vec2','#include <drawn-comic>\nin vec2');
const COMIC_PLATE=FRAG+`uniform sampler2D uG0,uG1,uG2,uS,uJ;uniform vec3 uL,uRim;uniform vec4 uEyeC;uniform float uHat;
void main(){ivec2 sz=textureSize(uG0,0),p=ivec2(vUV*vec2(sz));vec4 g2=texelFetch(uG2,p,0);vec4 g0=texelFetch(uG0,p,0),g1=texelFetch(uG1,p,0),s=texture(uS,vUV),j=texture(uJ,vUV);float sd=j.w>0.?length(j.xy)-j.z:99.;
 float ln=1.-smoothstep(-.7,.7,sd);float blk=0.,tone=0.,kind=0.;
 if(g0.w>0.){vec3 N=normalize(mix(s.xyz,g0.xyz,.25)),B=g1.xyz;float id=g1.w;vec3 z=zones(B);bool hair=id>.5&&id<2.5;
  float nl=dot(N,uL);float al=z.x*(B.y*1.15+B.x*.25)+z.y*(chNeck(B).x*1.0)+z.z*(B.x*.95+B.y*.35);float tri=abs(fract(al*uHat+texture(uN,B.xy*.6).r*.8)-.5)*2.;
  float occ=.34*z.x*step(B.z,0.)+.10*smoothstep(1.15,.98,B.y)*z.z;float v=nl-occ+(tri-.5)*.46*(.6+.8*texture(uN,B.xy*.9+.3).r)+(texture(uN,B.xy*1.3).r-.5)*.22;
  float aa=.05;blk=1.-smoothstep(-aa,aa,v-.10);tone=1.-smoothstep(.10,.62,nl-occ-g2.x*.55+(texture(uN,B.xy*.8+.7).r-.5)*.25);if(g2.y>.5){kind=.75;tone=0.;blk*=step(v,-.06);}blk=max(blk,g2.x*step(v,.34));
  float rim=dot(g0.xyz,uRim);float rv=rim+(tri-.5)*.18;if(rv>.80&&z.x*step(B.z,0.)<.5){blk=0.;kind=1.;tone=0.;}
  if(hair){kind=.25;vec2 hc=id<1.5?vec2(B.x*.4,B.y*.55+B.x*.1):vec2(dot(B.xy,vec2(-.91,-.42))*.3,dot(B.xy,vec2(.42,-.91))*.9);float band=texture(uN,hc).b*.6+texture(uN,hc*vec2(1.,.45)+.3).b*.4;blk=smoothstep(.585,.555,band+.10*nl-.05);tone=.5;}
  if(id>2.5&&id<3.5){kind=.5;blk=smoothstep(.25,.2,nl);}
  if(id>5.5){tone=1.;blk=max(blk,.0);}if(id>4.5&&id<5.5)blk=1.;
  if(uEyeC.w>0.&&B.z>0.&&(id<.5||(id>3.5&&id<4.5))){vec2 e=(B.xy-uEyeC.xy)/uEyeC.w;e=vec2(e.x*.80-e.y*.60,e.x*.60+e.y*.80);float R=length(e);if(R<3.6){float up=.95*sqrt(max(1.-e.x*e.x/2.6,0.))-.10*e.x,dn=-.75*sqrt(max(1.-e.x*e.x/2.4,0.));float al2=smoothstep(1.7,2.4,R);ln*=al2;blk*=al2;if(e.y<up&&e.y>dn&&abs(e.x)<1.6){kind=.75;tone=0.;blk=step(length(e*vec2(.9,1.)-vec2(.15,.05)),.86);if(length(e-vec2(.5,.35))<.30){blk=0.;kind=1.;}}
   float lid=abs(e.y-up)-mix(.22,.55,smoothstep(1.4,-1.6,e.x));if(lid<0.&&abs(e.x)<1.85)blk=1.;if(abs(e.y-dn)<.17&&abs(e.x)<1.5)blk=1.;float br=abs(e.y-1.75-.28*e.x)-.30*(1.-e.x*e.x/4.4);if(br<0.&&abs(e.x)<2.1)blk=1.;}}
 }
 o=vec4(max(blk,ln),tone,s.w,kind);}`;
const COMIC_BG=CMF+`uniform sampler2D uMask;uniform float uKind,uDist,uDistQ,uSeed;uniform vec2 uSun;uniform float uAsp;
void main(){vec2 px=gl_FragCoord.xy/uPx;vec3 c;vec2 w=plane(vUV);
 if(uKind<.5){vec2 sv=w-uSun;float r=length(sv);
  float hz=1.15;float up=sat((w.y-hz)/2.4);c=mix(YEL,ORG,ht(px,smoothstep(.0,.75,up)*.95+.03,.785,7.5));c=mix(c,RED,ht(px,smoothstep(.45,1.25,up+.25*sat(r*.3-.7)),.262,7.5));
  float ray=wedge(sv,64.,7.,2.05,2.3,.36);c=mix(c,mix(YEL,CREAM,.35),ray*.8*smoothstep(4.6,2.2,r));                    // sun rays
  float edge=smoothstep(.012,-.012,r-1.98);c=mix(c,INK,0.);c=mix(c,mix(CREAM,YEL,ht(px,smoothstep(1.35,2.3,r)*.5+.25*smoothstep(.9,-.4,sv.y),.785,7.5)),edge);
  float ring=smoothstep(.010,.0,abs(r-2.10)-.022*smoothstep(-1.,1.,sin(atan(sv.y,sv.x)*3.+1.)));c=mix(c,CREAM,ring);
  // mesas
  for(int i=0;i<2;i++){float fi=float(i);float X=w.x+uDist*mix(.010,.03,fi)+fi*31.;float q=texture(uN,vec2(X*.045,.3+fi*.4)).r;float pl=smoothstep(.50,.56,q)*.55+smoothstep(.62,.66,q)*.42+smoothstep(.3,.5,q)*.12;pl*=mix(1.,.6,fi)*smoothstep(2.25,2.75,abs(w.x-uSun.x-.2*fi)+.3*q);float n=texture(uN,vec2(X*.9,w.y*.25)).g;float h=hz+.03+pl+(n-.5)*.05;float m=smoothstep(.008,-.008,w.y-h);
   float lit=step(.50,texture(uN,vec2(w.y*.10+fi*.3,X*.42)).b*.75+.45*smoothstep(.0,.5,h-w.y)-.02);vec3 mc=mix(mix(ORG,RED,.75),MAR,fi*.75);mc=mix(mc,mix(RED,MAR,.55+.45*fi),lit);c=mix(c,mc,m);}
  if(w.y<hz){float d=13.*1.15/max(hz-w.y,.004);vec2 g=vec2(w.x*d/13.+uDistQ,d);float lod=0.;float s1=texture(uN,vec2(g.x*.022,d*.21)).b,s2=texture(uN,vec2(g.x*.055+.5,d*.63)).b,n=texture(uN,g*vec2(.35,.6)).r;float nr=smoothstep(12.5,5.5,d);
   float gl=smoothstep(4.4,.6,abs(w.x-uSun.x)+.5*max(-.2-w.y,0.));c=mix(ORG,mix(YEL,CREAM,.25),smoothstep(.05,.10,gl));c=mix(c,ORG,ht(px,sat(1.05-gl*1.15+.35*smoothstep(-.1,-1.6,w.y)+(n-.5)*.5),.785,7.5));
   float cr=step(.68-.10*nr-.06*smoothstep(1.5,4.,abs(w.x-uSun.x)),s1*.6+s2*.4+(n-.5)*.3);c=mix(c,RED,cr);float bk=smoothstep(.64,.655,s2*.62+s1*.38+nr*.13+(n-.5)*.22);c=mix(c,MAR,bk);c=mix(c,INK,smoothstep(.70,.715,s2*.55+s1*.45+nr*.16+(n-.5)*.25));
   // the horse throws its shadow at us
   float zz=13.-d-.12,sy=zz*.42;vec2 sw=vec2(w.x*d/13.-zz*.16,sy);if(zz>-.12&&sy<2.7){vec2 su=toUV(sw+vec2((s1-.5)*.12*sy,0.));if(su.x>0.&&su.x<1.)c=mix(c,INK,smoothstep(.35,.6,textureLod(uMask,su,0.).w));}}
  vec2 fv=(w-vec2(.3,1.1))/vec2(1.45,1.);float wd=wedge(fv,150.,uSeed,2.25,3.4,.62);c=mix(c,INK,wd*smoothstep(1.9,2.6,length(fv))*smoothstep(-.35,.45,w.y));
 }else if(uKind<1.5){vec2 v=(vUV-vec2(.62,.5))*vec2(uAsp,1.);float r=length(v);c=mix(RED,YEL,smoothstep(.02,-.02,r-.62-.12*sin(atan(v.y,v.x)*14.+uSeed)));c=mix(c,CREAM,ht(px,smoothstep(.7,.1,r),.785,7.));vec4 sv=vec4(0);float a=atan(v.y,v.x)/6.28318+.5,cc=floor(a*90.),f=abs(fract(a*90.)-.5),h=hash21(vec2(cc,uSeed)),rr=r-.55-.8*h;c=mix(c,INK,smoothstep(.04,-.04,f-.45*sat(rr*1.4)*hash21(vec2(cc,uSeed+3.)))*step(0.,rr));
 }else{vec2 q=vec2(vUV.x*uAsp,vUV.y);float d=q.y-q.x*.12;float s=texture(uN,vec2(q.x*.05+uSeed*.21,d*.55)).b,s2=texture(uN,vec2(q.x*.03+uSeed*.37,d*1.3+.4)).b;c=mix(TEAL,CREAM,ht(px,sat(vUV.y*1.1-.35)*.8,.785,7.));c=mix(c,CREAM,smoothstep(.66,.68,s));c=mix(c,INK,smoothstep(.68,.70,s2));if(vUV.y<.16+.02*s)c=mix(MAR,ORG,step(.5,s2));}
 o=vec4(c,0.);}`;
const COMIC_FIG=CMF+`uniform sampler2D uP,uJ;uniform vec2 uOff;uniform float uHalo;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 k=texelFetch(uP,p,0),q=texelFetch(uP,clamp(p+ivec2(uOff*uPx),ivec2(0),ivec2(uRes)-1),0);vec4 j=texelFetch(uJ,p,0);float sd=j.w>0.?length(j.xy)-j.z:99.;vec2 px=gl_FragCoord.xy/uPx;
 vec3 coat=mix(RED,MAR,.30)*vec3(1.02,1.25,.95);vec3 c=mix(coat,MAR,ht(px,q.y*1.02-.04,1.31,6.2));c=mix(c,mix(ORG,RED,.25),ht(px,sat(.40-q.y)*1.9,.785,6.2));
 if(q.w>.2&&q.w<.3)c=mix(TEAL,CREAM,.12);else if(q.w>.45&&q.w<.55)c=mix(TEAL,INK,.45);else if(q.w>.55&&q.w<.65)c=ORG;else if(q.w>.7&&q.w<.8)c=CREAM;else if(q.w>.95)c=mix(CREAM,YEL,.35);
 float cov=q.z;float halo=1.-smoothstep(uHalo-.7,uHalo+.7,sd/uPx);float a=max(max(cov,k.x),max(halo,k.z));vec3 r=mix(CREAM,c,max(cov,k.z));r=mix(r,INK,k.x);o=vec4(r*a,a);}`;
const COMIC_PART=`#include <noise>
#include <color>
#include <drawn-body>
#include <drawn-comic>
in vec2 vP;flat in vec4 vR,vI;out vec4 o;uniform float uPass;
void main(){float e=fwidth(vP.x)*.8+1e-4;float a=0.;vec3 c;
#if KIND==0
 float r=length(vP);a=smoothstep(1.+e,1.-e,r);c=INK;if(uPass>.5){float l=dot(vP,vec2(.45,.80))+.25*sin(vP.x*5.+vR.x*9.);c=mix(CREAM,mix(ORG,YEL,.55),ht(gl_FragCoord.xy/uPx,sat(.55-l*.9),.785,6.));c=mix(c,mix(ORG,RED,.35),smoothstep(e,-e,l+.52));}
#elif KIND==1
 vec2 q=vP;float an=atan(q.y,q.x),n=3.+floor(vR.x*3.);float k=6.28318/n,b=mod(an+vR.y*6.,k)-k*.5;float d=length(q)*cos(b)/cos(k*.5)*mix(.8,1.25,vnoise(vec2(an*1.2,vR.z*30.)));a=smoothstep(1.+e,1.-e,d);c=mix(INK,vR.w<.35?ORG:vR.w<.7?RED:MAR,smoothstep(.70+e,.70-e,d)*step(.3,vR.z));
#else
 vec2 q=vP*vec2(1.,1.75);float an=atan(q.y,q.x)/6.28318+.5,N=11.;float cc=floor(an*N),f=abs(fract(an*N)-.5)*2.;float h=hash21(vec2(cc,vI.y*13.));float R=mix(mix(.55,1.,h),.34,pow(f,.75));float d=length(q)/R;a=smoothstep(1.+e*2.,1.-e*2.,d);c=INK;c=mix(c,RED,smoothstep(.90+e,.90-e,d));c=mix(c,YEL,smoothstep(.70+e,.70-e,d));c=mix(c,CREAM,smoothstep(.42+e,.42-e,d));
#endif
 if(a<=.002)discard;o=vec4(c,a);}`;
const COMIC_HAIR=CMF.replace('in vec2 vUV;','in vec3 vS;flat in vec4 vA,vB;')+`uniform sampler2D uG0;uniform float uStage;void main(){float d=texture(uG0,gl_FragCoord.xy/uRes).w;if(d>0.&&d<vA.z-.16)discard;float u=vS.x,v=vS.y,e=fwidth(v)*.75+1e-4;float a=smoothstep(1.+e,1.-e,abs(v));if(a<=0.)discard;vec3 c=uStage<.5?CREAM:INK;
 if(uStage>1.5){float h=hash11(vA.w*3.1);vec2 q=vec2(u,v*.5+.5);float tri=abs(fract(v*2.2+h)-.5)*2.;float m=smoothstep(e*1.5,-e*1.5,abs(v+.22-.25*h)-.44*smoothstep(.10,.30,u)*smoothstep(.72-.25*h,.36,u)*(.35+.65*tri));c=mix(INK,TEAL,m);float m2=smoothstep(e*1.5,-e*1.5,abs(v+.30-.2*h)-.17*smoothstep(.20,.32,u)*smoothstep(.52,.36,u));c=mix(c,mix(TEAL,CREAM,.75),m2);}
 o=vec4(c*a,a);}`;
const SFX_BAKE=`in vec2 vUV;out float o;uniform vec4 uSeg[40];uniform int uCnt;uniform float uW;void main(){vec2 p=vec2(vUV.x*uW,vUV.y*1.9)-vec2(.35);float m=9.;for(int i=0;i<40;i++){if(i>=uCnt)break;vec4 s=uSeg[i];vec2 d=s.zw-s.xy,q=p-s.xy;float t=clamp(dot(q,d)/dot(d,d),0.,1.);vec2 r=abs(q-d*t);m=min(m,mix(length(r),max(r.x,r.y),.55));}o=m;}`;
const SFX_VS=`uniform vec4 uF;uniform vec4 uBox;uniform vec2 uRot,uJit;uniform float uW;out vec2 vT;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vT=q;vec2 e=(q-.5)*uBox.zw;e.x+=e.y*.18;e=vec2(e.x*uRot.x-e.y*uRot.y,e.x*uRot.y+e.y*uRot.x);gl_Position=vec4((uBox.xy+e-uF.xy)/uF.zw+uJit,0.,1.);}`;
const SFX_FS=CMF.replace('in vec2 vUV;','in vec2 vT;')+`uniform sampler2D uT;uniform float uHue;void main(){float d=texture(uT,vT).r,e=fwidth(d)*.8+1e-4;float d2=texture(uT,vT+vec2(-.012,.05)).r;float a=smoothstep(.275+e,.275-e,min(d,d2+.03));if(a<=.002)discard;vec3 hot=uHue<.5?YEL:CREAM,lo=uHue<.5?RED:YEL;vec3 c=CREAM;c=mix(c,INK,smoothstep(.235+e,.235-e,min(d,d2)));vec3 f=mix(hot,lo,ht(gl_FragCoord.xy/uPx,smoothstep(.75,.15,vT.y)*.95,.785,6.5));f=mix(f,CREAM,smoothstep(.02,.0,d-.02)*step(.52,vT.y));c=mix(c,f,smoothstep(.145+e,.145-e,d));o=vec4(c,a);}`;
const COMIC_PAGE=CMF+`uniform sampler2D uM,uA,uB;uniform vec2 uTop;uniform vec4 uBA,uBB;uniform sampler2D uFib;
void main(){vec2 w=plane(vUV);float m=.15,g=.055;vec2 wob=(vec2(texture(uN,w*.21).r,texture(uN,w*.21+.4).r)-.5)*.03;vec2 q=w+wob;
 float yl=uTop.x-uTop.y*(q.x-uF.x);float nrm=1./sqrt(1.+uTop.y*uTop.y);float L=uF.x-uF.z+m,R=uF.x+uF.z-m,Bo=max(uF.y-uF.w+m,-1.28),To=min(uF.y+uF.w-m,3.58);
 float dM=max(max(L-q.x,q.x-R),max(Bo-q.y,(q.y-yl)*nrm+g));float sx=(q.x-uF.x-.42)-(q.y-3.)*.30;float dA=max(max(L-q.x,sx+g),max(q.y-To,(yl-q.y)*nrm+g));float dB=max(max(q.x-R,g-sx),max(q.y-To,(yl-q.y)*nrm+g));
 float e=uF.z*2./uRes.x;float bw=2.1*e*uPx;vec3 pap=vec3(.965,.935,.865)-.03*(texture(uN,w*.9).g-.5)-texture(uFib,w*.3).g*.05;vec3 c=pap;vec4 M=texture(uM,vUV);
 vec3 a=texture(uA,(w-uBA.xy)/uBA.zw).rgb,b=texture(uB,(w-uBB.xy)/uBB.zw).rgb;
 c=mix(c,M.rgb,smoothstep(e,-e,dM));c=mix(c,a,smoothstep(e,-e,dA));c=mix(c,b,smoothstep(e,-e,dB));float bd=min(min(abs(dM),abs(dA)),abs(dB));c=mix(c,INK,smoothstep(bw+e*.7,bw-e*.7,bd));
 if(q.y<Bo-.1||q.y>To+.1){float oy=q.y>To?q.y-To:Bo-q.y;vec2 cm=vec2(min(abs(q.x-L),abs(q.x-R)),oy);c=mix(c,INK,smoothstep(e*1.3,e*.4,cm.x)*step(.14,oy)*step(oy,.36)*.8);vec2 rg=vec2(q.x-uF.x,oy-.27);float rr=length(rg);c=mix(c,INK,.8*max(smoothstep(e*1.3,e*.4,abs(rr-.07)),smoothstep(e*1.2,e*.3,min(abs(rg.x),abs(rg.y)))*step(rr,.12)));for(int i=0;i<4;i++){vec2 b=abs(vec2(q.x-uF.x-3.2-float(i)*.15,oy-.27))-.055;if(max(b.x,b.y)<0.)c=mix(c,i==0?TEAL:i==1?RED:i==2?YEL:INK,.9);}}
 float out1=smoothstep(-e,e,dM);c=mix(c,M.rgb,M.a*max(out1,smoothstep(bw+e*2.,bw,abs(dM))));
 // pulp stock: ink sits slightly unevenly
 c=mix(c,pap*c,.55);c*=1.-.05*(texture(uN,w*2.3).g-.5);c=mix(c,pap,.05+.05*smoothstep(.55,.8,texture(uN,w*3.1).g));o=vec4(toLinear(c),1.);}`;
const GLY={T:[[0,1,1,1],[.5,1,.5,0]],H:[[0,0,0,1],[1,0,1,1],[0,.5,1,.5]],O:[[0,.15,.1,.9],[.1,.9,.9,1],[.9,1,1,.1],[1,.1,0,.15]],M:[[0,0,.05,1],[.05,1,.5,.3],[.5,.3,.95,1],[.95,1,1,0]],K:[[0,0,0,1],[0,.38,.95,1],[.32,.56,1,0]],R:[[0,0,0,1],[0,1,.95,.8],[.95,.8,0,.45],[.25,.45,1,0]],A:[[0,0,.5,1],[.5,1,1,0],[.25,.36,.75,.36]],D:[[0,0,0,1],[0,1,.9,.7],[.9,.7,.9,.3],[.9,.3,0,0]],U:[[0,1,.08,.05],[.08,.05,.92,0],[.92,0,1,1]]};
const WORDS=['THOOM','KRAKK','DADUM'];let sfxT=[];
const bakeWords=()=>{WORDS.forEach((wd,i)=>{const S=[];let x=0;[...wd].forEach((ch,k)=>{const s=.92+.10*Math.abs(k-1.2)+.08*hash(i*9+k),a=(hash(i*5+k*3.1)-.5)*.20,y=(hash(i*7+k*1.7)-.5)*.14;for(const g of GLY[ch]){const f=(u,v)=>{const X=(u-.5)*.62*s,Y=(v-.5)*s;return[x+.35+X*Math.cos(a)-Y*Math.sin(a),.6+y+X*Math.sin(a)+Y*Math.cos(a)]};S.push(...f(g[0],g[1]),...f(g[2],g[3]))}x+=.98});
  const W=x+.42,T=kit.target('drawn.sfx'+i,Math.round(W*200),380,{color:['r16f']});kit.state();const u=new Float32Array(160);u.set(S);kit.quad(prog('sfxbake',SFX_BAKE),{uSeg:u,uCnt:S.length/4,uW:W},T);sfxT.push({tex:T.tex[0],W})})};
let eyeC=[0,0,0,0];const findEye=()=>{const m=RUN.Horse.mesh;if(!m)return;let a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9],n=0;for(let i=0;i<m.reg.length/4;i++)if(Math.abs(m.reg[i*4]-4)<.3&&m.pos[i*3+2]>0){n++;for(let k=0;k<3;k++){a[k]=Math.min(a[k],m.pos[i*3+k]);b[k]=Math.max(b[k],m.pos[i*3+k])}}if(n)eyeC=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,Math.max(b[0]-a[0],b[1]-a[1])/2]};
const comicFig=(tag,f,cam,pose,L,rim,W,hat,T,mid,halo)=>{const G=gbuf('c'+tag,f,cam,pose),S=nblur('c'+tag,f,G,6),J=contour('c'+tag,f,G,S,'comic',`(sil>.95?mix(1.3,5.2,smoothstep(.5,-.6,dot(N,normalize(vec3(.45,.8,.2)))))*(.55+.95*texture(uN,vec2(dot(B.xy,vec2(.8,.3)),B.y*.7)).r):mix(1.,2.3,texture(uN,B.xy*.8).r))*(id>.5&&id<2.5?.55:1.)`,'.35',0,16);
  const P=tg('cP'+tag,f.w,f.h,{filter:'nearest'});kit.state();kit.quad(prog('comic.plate',COMIC_PLATE),{...base(f),uG0:G.tex[0],uG1:G.tex[1],uG2:G.tex[2],uS:S.tex[0],uJ:J.tex[0],uL:V.norm(L),uRim:V.norm(rim),uEyeC:eyeC,uHat:hat},P);
  mid&&mid(S);kit.state(false,'premul');kit.quad(prog('comic.fig',COMIC_FIG),{...base(f),uP:P.tex[0],uJ:J.tex[0],uOff:[2,-2],uHalo:halo},T);
  const H=new Batch();locks(pose,f,{nm:11,nt:8,nf:2,ext:.95},(c,w,i,tl,dp)=>H.add(...c,w*1.02,0,dp,hash(i*2.7)*9,tl,i,tl?.05:.15,.66));const e=2*f.F[2]/f.w*f.px,hp=prog('comic.hair',COMIC_HAIR,{},STR_VS);for(const[k,x]of[[0,(2.6+halo)*e],[1,2.6*e],[2,0]])H.draw(hp,f,{uG0:G.tex[0],uStage:k,uExp:x},'premul');return S};
const insetCam=(ctx,i,pose,asp)=>{const J=pose.joints,h=J.head||[1.2,2,0],e=eyeC[3]?null:h;const tip=[h[0]+.2,h[1]-.16,0];
  return kit.cam(ctx,{...[{eye:[tip[0]+.75,tip[1]+.02,2.3],target:[tip[0]-.12,tip[1]+.05,0],fov:15},{eye:[2.7,.22,2.1],target:[.25,.55,0],fov:30},{eye:[4.6,1.35,1.5],target:[.42,h[1]-.30,0],fov:16.5},{eye:[-3.3,.35,2.3],target:[-.3,.85,0],fov:26}][i],near:.1,far:60,aspect:asp})};
RUN.styles.comic={init(k){init(k);if(!sfxT.length){bakeWords()}findEye()},render(ctx,T,o={}){const f=frameOf(ctx,T,o),t=ctx.t,tq=stepT(t),pose=o.pose||poseAt(tq),seed=q12(t)%11+1,dq=clock.dist(tq),cx=f.F[0];
  const topY=Math.min(f.F[1]+f.F[3],3.73),ys=2.13,sl=.165,cut=Math.floor((tq-29.2)/1.25+1e-4);const boxes=[[cx-4.35,ys-.10,5.0,topY-.15-ys+.10],[cx+.05,ys-4.35*sl-.02,4.3,topY-.15-ys+4.35*sl+.02]];
  const ins=boxes.map((b,i)=>{const w=Math.round(b[2]/9*f.w),h=Math.max(16,Math.round(b[3]/9*f.w)),asp=w/h,shot=i?[1,3][((cut%2)+2)%2]:[0,2][(((cut+1)>>1)%2+2)%2];const cam=insetCam(ctx,shot,pose,asp),fi={w,h,asp,cam,px:f.px,F:[0,1,1,1/asp],J:f.J},I=tg('cI'+i,w,h,{});
    kit.state();kit.quad(prog('comic.bg',COMIC_BG),{...base(fi),uKind:shot===1||shot===3?2:1,uAsp:asp,uSeed:seed,uMask:kit.white},I);comicFig('i'+i,fi,cam,pose,shot===0?[.45,.85,.16]:[.6,.7,.45],[.1,.95,-.35],1,shot===0?9:5.5,I,null,3);return I});
  const M=tg('cM',f.w,f.h,{});const K=strikes(tq,14);
  const PT=k=>prog('comic.part',COMIC_PART,{KIND:k,STRETCH:'0.',SPIN:k===1?'16.':'0.',GROW:k===0?'((.45+3.4*a)*smoothstep(.62,.30,a+.12*h2.z))':k===1?'1.':'(smoothstep(.0,.07,a+.035)*(1.+a))',LIFE:k===2?'.17':'.62'},PART_VS);
  const sun=[cx+.35,1.45];
  comicFig('m',f,f.cam,pose,[.62,.62,.40],[-.05,.93,-.36],1,5,M,S=>{kit.state();kit.quad(prog('comic.bg',COMIC_BG),{...base(f),uKind:0,uAsp:f.asp,uSeed:seed,uMask:S.tex[0],uSun:sun,uDist:clock.dist(t),uDistQ:dq},M);
    const du={uP:[-2.2,.7,.05,1.7],uQ:[.2,.05,.17,3.2]};for(const p of[0,1])parts(PT(0),f,K,11,{...du,uPass:p,uOut:p?0:.028},'alpha')},3.2);
  const du={uP:[-1.7,.5,.0,.7],uQ:[.1,.03,.10,3.4]};for(const p of[0,1])parts(PT(0),f,K.map(s=>({...s,k:s.k+401,y:-.10})),6,{...du,uPass:p,uOut:p?0:.024},'alpha');
  parts(PT(1),f,K,9,{uP:[-4.2,1.8,.8,5.2],uQ:[10,.012,.055,0],uOut:0},'alpha');
  parts(PT(2),f,K.filter(s=>s.age<.17),1,{uP:[0,0,0,0],uQ:[0,.42,.62,0],uOut:0},'alpha');
  // lettering lands with the hooves
  const big=K.filter(s=>s.hoof==='hhoofL'||s.hoof==='fhoofR');for(const s of big.slice(0,2).reverse()){const a=s.age;if(a>.46)continue;const left=s.hoof==='hhoofL',st=Math.floor(s.k/4),wd=sfxT[(st+(left?0:2))%3];const pop=(1+.55*Math.exp(-a*26))*(1-.75*ss(.36,.47,a)),h=(left?.86:.70)*pop,r=(left?.13:-.10)+(hash(st)-.5)*.12;const jx=(hash(st*3.3)-.5)*.5;
    kit.state(false,'alpha');kit.set(prog('comic.sfx',SFX_FS,{},SFX_VS),{...base(f),uJit:f.J,uT:wd.tex,uBox:[cx+(left?-2.95:3.05)+jx,(left?-.62:-.55),h*wd.W/1.9*1.0,h],uRot:[Math.cos(r),Math.sin(r)],uHue:left?0:1});gl.bindVertexArray(nullVAO);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  kit.state();kit.quad(prog('comic.page',COMIC_PAGE),{...base(f),uM:M.tex[0],uA:ins[0].tex[0],uB:ins[1].tex[0],uTop:[ys,sl],uBA:boxes[0],uBB:boxes[1],uFib:fibT.tex[0]},T)}};
// ================================================================ ANIME
const PUFF_VS=`in vec4 aI0,aI1;uniform float uShift;out vec2 vP;flat out vec4 vA,vB;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=q*1.15;vA=aI0;vB=aI1;vec2 c=aI0.xy+q*1.15*aI0.zw;gl_Position=vec4((c.x+uShift)*2.-1.,c.y*2.-1.,0.,1.);}`;
const PUFF_FS=`in vec2 vP;flat in vec4 vA,vB;out vec4 o;uniform sampler2D uN;void main(){vec2 q=vP;float s=vB.x;vec2 tx=q*vA.zw*vec2(2.5,1.)+vec2(s*7.7,s*3.3);float n=textureLod(uN,tx*.9,3.).r-.45,n2=textureLod(uN,tx*2.6+.3,2.5).r-.45;float r=length(q)+n*.34+n2*.16;
 float a=smoothstep(1.,.965,r)*smoothstep(-.95,.0,q.y+n*.18);if(a<=.003)discard;float l=dot(q+vec2(n,n2)*.12,normalize(vec2(.50,.86)))*.95+vB.y*.62-.24+n*.10;
 vec3 deep=vec3(.50,.64,.85),sh=vec3(.69,.79,.94),mid=vec3(.875,.92,.985),hi=vec3(1.,.985,.945);vec3 c=mix(deep,sh,smoothstep(-.22,-.16,l+vB.y*.4));c=mix(c,mid,smoothstep(.14,.18,l));c=mix(c,hi,smoothstep(.36,.40,l));o=vec4(c*a,a);}`;
const GRASS=`
uniform float uT,uDist;uniform sampler2D uMask;
float shade(vec2 w){float X=w.x+uDist;float y=w.y+(texture(uN,vec2(X*1.3,.37)).b-.5)*.07+(texture(uN,vec2(X*.4,.8)).g-.5)*.03;float t=(.02-y)/.40;if(t<0.||t>1.)return 0.;float a=0.;for(int i=0;i<8;i++){float g=float(i)*2.39996,q=sqrt((float(i)+.5)/8.);vec2 su=toUV(vec2(w.x-.10-t*.55,.04+t*2.35)+vec2(cos(g)*.07,sin(g)*.16)*q*(.35+t));if(su.x>0.&&su.x<1.)a+=textureLod(uMask,su,0.).w;}return smoothstep(.12,.75,a/8.)*smoothstep(1.,.75,t);}
// one row of grass: returns alpha; c gets the paint
float row(vec2 w,float y0,float seed,float H,inout vec3 c,float front){float d=13.*1.15/(1.15-y0),k=13./d;float X=w.x/k+uDist,dy=(w.y-y0)/k-(texture(uN,vec2(X*.045,seed*.137)).r-.45)*.22*step(front,.5);if(dy>H*1.35)return 0.;
 float gust=texture(uN,vec2(X*.045-uT*.16,d*.045+.2)).r;float a=0.,tip=0.,pick=0.;float cs=.030*sqrt(max(d,6.)/9.);
 if(dy>-.02)for(int m=0;m<2;m++){float fm=float(m);float u=X/cs+fm*.5+seed*17.;float ci=floor(u);for(int n=-2;n<=2;n++){vec2 h=hash22(vec2(ci+float(n),seed*7.1+fm*3.));float hh=H*(.35+.95*h.x*h.x);float t=dy/hh;if(t>1.)continue;float lean=(-.9-1.5*gust+(h.y-.5)*1.3+.35*sin(uT*7.+X*2.+h.x*6.))*hh/cs*.45;float cx=ci+float(n)+.5+(h.y-.5)*.8+lean*t*t;float e=abs(u-cx)-.62*(1.-t*t);float px=uF.z*2./uRes.x/k/cs;float v=smoothstep(px*.7,-px*.7,e);if(v>a){a=v;pick=h.y;tip=t;}else if(v>.5&&t>tip){tip=t;pick=h.y;}}}
 if(dy<=0.){a=1.;tip=0.;}if(a<=0.)return 0.;
 float far=smoothstep(12.,34.,d),near=smoothstep(12.,6.,d);float wave=smoothstep(.48,.62,gust);float pt=texture(uN,vec2(X*.8,d*.5+w.y*.7)).r;
 vec3 lo=mix(vec3(.20,.50,.27),vec3(.42,.70,.38),far),hi=mix(vec3(.52,.78,.30),vec3(.70,.85,.46),far);lo=mix(lo,vec3(.05,.27,.24),near);hi=mix(hi,vec3(.22,.55,.27),near);
 vec3 g=mix(lo,hi,sat(tip*.95+(pt-.45)*.5+wave*.28));g=mix(g,vec3(.90,.95,.55),wave*sat(tip*1.1)*.42*(1.-near*.6));g*=.95+.1*pick;

 vec2 fc=vec2(floor(X/.085),seed*3.);vec2 fh=hash22(fc);if(fh.x>.955&&front<.5){vec2 fp=(vec2(fract(X/.085)-.5,(dy-H*(.45+.5*fh.y))/.085));float fr=length(fp);if(fr<.26){vec3 fcL=fh.y<.5?vec3(1.,.98,.92):fh.y<.75?vec3(1.,.83,.32):vec3(.98,.62,.66);g=mix(fcL,vec3(1.,.75,.2),step(fr,.08));a=1.;}}
 c=mix(c,g,a);return a;}
`;
const ANIME_BG=FRAG+GRASS+`uniform sampler2D uCl;uniform float uFront;
void main(){vec2 w=plane(vUV);vec2 px=gl_FragCoord.xy/uPx;
 if(uFront>.5){vec3 c=vec3(0);float A=0.;for(int i=0;i<int(uFront);i++){float fi=float(i);float y0=-.075-fi*.125*(1.+fi*.13);A=max(A,row(w,y0,fi+20.,.115+.028*fi,c,1.));}
  float nb=smoothstep(uF.y-uF.w+.42,uF.y-uF.w-.1,w.y+.22*texture(uN,vec2((w.x*.4+uDist)*.12,.3)).r+.10*sin(w.x*1.7+uDist*.5));c=mix(c,vec3(.03,.20,.22),nb*.75);if(A<=0.)discard;c=mix(c,c*vec3(.36,.50,.68),shade(w)*.85);o=vec4(toLinear(c)*A,A);return;}
 float hz=1.15,y=w.y-hz;vec3 c=mix(vec3(.80,.93,.96),vec3(.36,.70,.93),smoothstep(0.,1.1,y));c=mix(c,vec3(.13,.42,.82),smoothstep(.7,3.0,y));c=mix(c,vec3(.98,.95,.82),.35*exp(-dot(w-vec2(uF.x+3.3,3.5),w-vec2(uF.x+3.3,3.5))*.16));
 float pg=texture(uN,w*vec2(.12,.35)).r;c+=(pg-.5)*.045;                                                       // gouache unevenness
 vec2 cq=vec2(w.x*.05+uDist*.0003,(w.y-w.x*.16)*.16);float ci=texture(uN,cq+texture(uN,cq*1.7).r*.06).r*.7+texture(uN,cq*vec2(2.,5.)).r*.3;c=mix(c,vec3(.93,.97,1.),smoothstep(.56,.86,ci)*smoothstep(.9,2.2,y)*.55);
 vec4 k2=texture(uCl,vec2(w.x/9.5+.37+uDist*.00045,(y+.02)/2.1));k2*=step(0.,y+.02)*step(y,2.05);c=c*(1.-k2.a*.8)+mix(k2.rgb,vec3(.74,.88,.97)*k2.a,.5)*.8;
 vec4 k1=texture(uCl,vec2(w.x/14.+uDist*.0011+.05,(y+.12)/4.3));k1*=step(0.,y+.12)*step(y,4.1);c=c*(1.-k1.a)+k1.rgb;
 // ranges and hills
 for(int i=0;i<4;i++){float fi=float(i);float par=i==0?.004:i==1?.010:i==2?.030:.075;float X=w.x+uDist*par+fi*23.;float fr=mix(.055,.034,fi/3.);float h0=texture(uN,vec2(X*fr,.17+fi*.23)).r,h1=texture(uN,vec2(X*fr*4.3,.6+fi*.13)).r;
  float h=hz+(i==0?h0*1.25+h1*.20:i==1?h0*.80+h1*.10:i==2?.02+h0*.55+h1*.04:-.04+h0*.34);float e=h-w.y;
  if(i==1||i==2){float tr=texture(uN,vec2(X*.42,fi*.3)).g,tb=texture(uN,vec2(X*1.1,w.y*.9+fi)).g;float wood=smoothstep(.52,.60,texture(uN,vec2(X*.16,.9-fi*.2)).r);e+=wood*(.04+.12*tr*tr+.05*tb)*(i==1?.7:1.);}
  if(e<-.01)continue;float a=smoothstep(-.006,.006,e);float lit=texture(uN,vec2(X*.22+w.y*.35,w.y*.6+fi*.37)).r;vec3 g;
  if(i==0){g=mix(vec3(.50,.70,.89),vec3(.62,.80,.93),smoothstep(.45,.55,texture(uN,vec2(X*.35+w.y*.9,w.y*.9)).r));g=mix(g,vec3(.80,.90,.93),smoothstep(.0,1.,1.-e/.9)*0.+smoothstep(.5,.0,w.y-hz)*.55);}
  else if(i==1){g=mix(vec3(.36,.62,.66),vec3(.52,.76,.62),smoothstep(.42,.56,lit));g=mix(g,vec3(.76,.89,.82),smoothstep(.45,.0,w.y-hz)*.5);}
  else{float wood=smoothstep(.52,.60,texture(uN,vec2(X*.16,.9-fi*.2)).r)*step(i==2?0.:2.,1.);float cs=smoothstep(.50,.58,texture(uN,vec2(X*.07-uT*.02,.4+w.y*.2)).r);g=i==2?mix(vec3(.40,.67,.35),vec3(.62,.82,.40),smoothstep(.40,.52,lit)):mix(vec3(.46,.73,.33),vec3(.72,.87,.42),smoothstep(.38,.5,lit));g=mix(g,g*vec3(.66,.80,.92),cs*.8);
   float tb=texture(uN,vec2(X*1.1,w.y*1.4)).g;float te=smoothstep(.17,.13,e);g=mix(g,mix(vec3(.13,.38,.30),vec3(.36,.60,.32),smoothstep(.50,.60,tb+.35*(1.-e/.16))),wood*te);
   float bl=texture(uN,vec2(w.y*3.+X*.4,X*2.2)).b;g+=(bl-.5)*.05;}
  c=mix(c,g,a);}
 // meadow rows, far to near, up to the horse
 float my=1.15-w.y;if(my>.0){float d=15./my;float X=w.x*d/13.+uDist;float st=texture(uN,vec2(X*.05+uT*.0,d*.05)).r;vec3 f=mix(vec3(.60,.80,.40),vec3(.76,.88,.46),smoothstep(.45,.55,st));float a=smoothstep(.0,.03,my);c=mix(c,f,a);}
 for(int i=0;i<11;i++){float fi=float(i);float y0=.98-fi*.088-fi*fi*.0012;row(w,y0,fi,.10+.006*fi,c,0.);}
 c=mix(c,c*vec3(.36,.50,.68),shade(w)*.85);
 o=vec4(toLinear(c),1.);}`;
const ANIME_FIG=FRAG+`uniform sampler2D uG0,uG1,uG2,uS,uJ;uniform vec3 uL,uRim;uniform vec4 uEyeC;
float cut(float v,float t){float e=clamp(fwidth(v),.004,.05);return smoothstep(t-e,t+e,v);}
void main(){ivec2 sz=textureSize(uG0,0),p=ivec2(vUV*vec2(sz));vec4 g0=texelFetch(uG0,p,0),g1=texelFetch(uG1,p,0),s=texture(uS,vUV),j=texture(uJ,vUV);float sd=j.w>0.?length(j.xy)-j.z:99.;float ln=1.-smoothstep(-.6,.75,sd);vec4 g2=texelFetch(uG2,p,0);
 // paint lookup for pixels that are only half covered: take the nearest covered texel
 if(g0.w<=0.&&s.w>0.){for(int i=0;i<8;i++){ivec2 q=p+ivec2((i%3)-1,(i/3)-1)*1;vec4 z=texelFetch(uG0,q,0);if(z.w>0.){g0=z;g1=texelFetch(uG1,q,0);g2=texelFetch(uG2,q,0);break;}}}
 if(s.w<=0.&&ln<=0.)discard;vec3 c=vec3(.2),lc=vec3(.23,.075,.085);float id=g1.w;vec3 B=g1.xyz,N=normalize(s.xyz+1e-5);vec3 z=zones(B);vec2 w=plane(vUV);
 float nl=dot(N,uL),n=texture(uN,B.xy*.8+.2).r-.45;float farleg=z.x*step(B.z,0.);
 vec3 lit=vec3(.80,.45,.235),sh=vec3(.515,.235,.215),dp=vec3(.33,.135,.195),hi=vec3(.965,.70,.42);
 float pts=g2.x;                                      // dark points: lower legs, muzzle
 vec3 pl=vec3(.33,.19,.18),ps=vec3(.20,.105,.145);lit=mix(lit,pl,pts*.92);sh=mix(sh,ps,pts*.92);dp=mix(dp,vec3(.13,.07,.12),pts);hi=mix(hi,vec3(.62,.44,.40),pts);float wh=cut(g2.y,.5);lit=mix(lit,vec3(.985,.95,.89),wh);sh=mix(sh,vec3(.72,.70,.80),wh);dp=mix(dp,vec3(.50,.48,.64),wh);hi=mix(hi,vec3(1.),wh);
 float v=nl+n*.10-farleg*.7-.12*smoothstep(1.12,1.0,B.y)*z.z;float k1=cut(v,.25),k2=cut(v,-.20);c=mix(dp,sh,k2);c=mix(c,lit,k1);
 c=mix(c,mix(sh,lit,.55),(1.-cut(v,.44))*k1);c=mix(c,mix(lit,hi,.38),smoothstep(.72,.98,v)*k1);float sp=dot(N,normalize(uL*vec3(.6,1.5,1.)+vec3(0,0,.55)));c=mix(c,hi,cut(sp+n*.02,.982)*k1*(1.-pts*.5)*(1.-farleg)*z.z*.85);
 c+=(1.-k1)*vec3(.0,.055,.05)*smoothstep(.2,-.7,N.y);                                                                         // meadow bounce
 c+=(texture(uN,w*.5).r-.45)*.02;
 if(id>.5&&id<2.5){lc=vec3(.07,.035,.085);vec2 h2=id<1.5?vec2(dot(B.xy-vec2(.46,1.55),vec2(-.58,.81))*4.,dot(B.xy,vec2(.81,.58))):vec2(dot(B.xy-vec2(-.8,1.48),vec2(-.91,-.42)),dot(B.xy,vec2(.42,-.91)));float st=texture(uN,vec2(h2.x*.12,h2.y*.8)).b;
  float zz=(st-.5)*.16;c=mix(vec3(.12,.065,.12),vec3(.225,.13,.17),step(.5,st)*step(-.1,nl));float a1=id<1.5?.42:.30,b1=a1+(id<1.5?.26:.13);float g=h2.x+zz;c=mix(c,vec3(.50,.35,.44),step(a1,g)*step(g,b1));c=mix(c,vec3(.95,.82,.80),step(a1+.05,g)*step(g,b1-.07)*step(.35,st));if(id>1.5)c=mix(c,vec3(.46,.32,.42),step(.66,g)*step(g,.72));}
 if(id>2.5&&id<3.5){c=mix(vec3(.13,.09,.12),vec3(.30,.225,.235),cut(nl,.15));c=mix(c,vec3(.60,.52,.50),cut(nl,.72));}
 if(id>4.5&&id<5.5)c=vec3(.14,.07,.10);if(id>5.5)c=vec3(.45,.22,.22);
 if(uEyeC.w>0.&&B.z>0.&&(id<.5||(id>3.5&&id<4.5))){vec2 e=(B.xy-uEyeC.xy)/uEyeC.w;e=vec2(e.x*.80-e.y*.60,e.x*.60+e.y*.80);float aa=uF.z*2./uRes.x/uEyeC.w*.7;float R=length(e);
  if(R<3.2){float up=1.05*sqrt(max(1.-e.x*e.x/2.6,0.)),dn=-.80*sqrt(max(1.-e.x*e.x/2.4,0.));float ins=smoothstep(-aa,aa,min(up-e.y,e.y-dn))*step(abs(e.x),1.6);
   c=mix(c,c*vec3(.62,.52,.58),smoothstep(2.5,1.2,length(e*vec2(.8,1.1)-vec2(0,.25)))*.75);
   vec3 ec=mix(vec3(.11,.05,.07),vec3(.42,.20,.10),smoothstep(.15,-.75,e.y));ec=mix(vec3(.55,.44,.44),ec,smoothstep(1.42+aa,1.42-aa,length(e*vec2(1.,1.05)-vec2(.12,0.))));ec=mix(ec,vec3(.04,.02,.05),smoothstep(.62+aa,.62-aa,length((e-vec2(.12,.05))*vec2(.8,1.25))));ec*=mix(1.,.6,smoothstep(.25,.8,e.y));ec=mix(ec,vec3(1.),smoothstep(.34+aa,.34-aa,length(e-vec2(.48,.42))));ec=mix(ec,vec3(.55,.50,.62),smoothstep(.15+aa,.15-aa,length(e-vec2(-.40,-.36)))*.7);
   c=mix(c,ec,ins);float lid=abs(e.y-up)-mix(.16,.42,smoothstep(-1.6,1.2,-e.x));c=mix(c,vec3(.075,.025,.05),smoothstep(aa,-aa,lid)*step(abs(e.x),1.72));c=mix(c,vec3(.20,.07,.08),smoothstep(aa,-aa,abs(e.y-dn)-.12)*step(abs(e.x),1.5)*.8);ln*=smoothstep(1.7,2.3,R);}}
 vec2 od=N.xy/max(length(N.xy),.05);float rim=j.w>.9?smoothstep(-.1,.5,dot(od,vec2(.35,.94)))*(.55+.45*smoothstep(-.3,.4,nl)):0.;float rw=(1.6+3.6*texture(uN,B.xy*.55+.6).r)*uPx*smoothstep(.15,.75,rim);float ed=smoothstep(rw+.7,rw-.7,length(j.xy)-j.z);c=mix(c,(id>.5&&id<2.5)?vec3(.86,.70,.62):vec3(1.,.90,.68),ed*step(.2,rw/uPx)*(1.-farleg)*(id<3.5?1.:0.)*.9);
 lc=mix(lc,lc+vec3(.16,.07,.04),k1);if(farleg>.5)lc*=.9;
 float A=max(s.w,ln);c=mix(c,lc,ln);o=vec4(toLinear(c)*A,A);}`;
const ANIME_STR=FRAG.replace('in vec2 vUV;','in vec3 vS;flat in vec4 vA,vB;')+`uniform vec3 uCol[12];uniform sampler2D uG0;uniform float uStage;void main(){float u=vS.x,v=vS.y,w=vS.z;float e=fwidth(v)*.8+1e-4;float a;vec3 c=vB.x>2.5?vec3(0.):uCol[int(vB.y+.5)];
 if(vB.x<.5){float bn=floor((v*.5+.5)*6.),h=hash21(vec2(bn,floor(vA.w*97.)));a=smoothstep(1.+e,1.-e,abs(v))*smoothstep(.03,-.03,u-(.30+.70*h*(1.-.35*abs(v))))*vA.y;c=mix(c,vec3(.93,.72,.52),step(.62,h)*.55);}
 else if(vB.x>2.5){float d=texture(uG0,gl_FragCoord.xy/uRes).w;if(d>0.&&d<vA.z-.16)discard;a=smoothstep(1.+e,1.-e,abs(v));float h=hash11(vA.w*3.1),px=e*1.3;
  if(uStage<.5)c=vec3(.075,.03,.075);else{float tone=smoothstep(-px,px,v*.9+.10+.22*sin(u*7.+h*6.)-.25*h);c=mix(vec3(.175,.095,.145),vec3(.30,.17,.20),tone);float st=.5+.5*sin(v*5.+h*20.)*sin(v*11.+h*31.+u*3.);float c0=(vB.y>.5?.30:.36)+.05*(h-.5)+.05*v,bw=(vB.y>.5?.13:.15)*(1.-.5*v*v)*(.75+.35*st);float b=smoothstep(bw,bw*.45,abs(u-c0));c=mix(c,vec3(.56,.37,.43),b*.85);b=smoothstep(bw*.62,bw*.12,abs(u-c0-.01))*smoothstep(.92,.45,abs(v+.12))*(.45+.55*st);c=mix(c,vec3(.98,.86,.80),b*.9);b=smoothstep(.07,.02,abs(u-.68-.04*v))*(1.-v*v);c=mix(c,vec3(.44,.28,.36),b*.7);}}
 else if(vB.x<1.5){a=smoothstep(1.+e,1.-e,abs(v))*vA.y;c=mix(c,c*vec3(.86,.70,.80),step(0.,v)*.8);}
 else{a=smoothstep(1.,.3,abs(v))*vA.y;}
 o=vec4(toLinear(c)*a,a);}`;
const ANIME_CLOD=`#include <noise>
#include <color>
in vec2 vP;flat in vec4 vR,vI;out vec4 o;void main(){vec2 q=vP*vec2(1.,vR.w<.6?2.6:1.2);float r=length(q)+(vnoise(vP*2.+vR.xy*30.)-.5)*.4,e=fwidth(vP.x);float a=smoothstep(1.+e,1.-e,r);if(a<=.01)discard;vec3 c=vR.w<.6?mix(vec3(.17,.45,.22),vec3(.70,.86,.36),vR.x):mix(vec3(.30,.18,.13),vec3(.55,.36,.22),step(.1,vP.y));o=vec4(toLinear(c)*a,a);}`;
const ANIME_FLARE=FRAG+`uniform vec2 uSunP;uniform float uAsp;void main(){vec2 w=plane(vUV);vec2 v=w-uSunP;float r=length(v);float a=atan(v.y,v.x);float g=.80*exp(-r*r*16.)+.15*exp(-r*1.25);float st=pow(textureLod(uN,vec2(a*.3183099,.31),0.).r,3.)*exp(-r*1.1)*.30;vec3 c=vec3(1.,.86,.60)*(g+st);
 vec2 ax=vec2(uF.x,uF.y)-uSunP;for(int i=0;i<5;i++){float k=.45+.33*float(i)+.12*sin(float(i)*4.1);vec2 q=w-(uSunP+ax*k);float R=.10+.13*hash11(float(i)*3.7);float h=max(abs(q.x)*.866+abs(q.y)*.5,abs(q.y));float d=mix(length(q),h,.7);vec3 tc=mix(vec3(1.,.6,.3),vec3(.35,.9,.7),fract(float(i)*.37));c+=tc*(smoothstep(R,R*.94,d)*.055+.05*smoothstep(.02,.0,abs(d-R)));}
 float sh=pow(sat(textureLod(uN,vec2(a*.4774648,.77),0.).r*1.3-.35),2.)*exp(-r*.32)*.16*smoothstep(.3,1.5,r);c+=vec3(1.,.90,.66)*sh;o=vec4(c,0.);}`;
let cloudT=null;const bakeClouds=()=>{const R=RUN.rng(5),I=[];const tower=(x,w,h,n)=>{const L=[];for(let i=0;i<n;i++){const k=Math.pow(R(),.8),a=(R()+R()-1);const prof=Math.sqrt(Math.max(0,1-Math.pow(Math.abs(a),1.7)));const y=.055+h*k*prof*(.78+.3*R());const s=(.050+.085*Math.pow(R(),1.4))*(.65+.6*(1-k))*(h/.6+.35);L.push({x:x+a*w*(1-.45*k),y,s,l:clamp((y-.05)/h*.62+a*.22),d:y+s*.4})}L.sort((p,q)=>q.d-p.d);for(const p of L)I.push([p.x,p.y,p.s*.62,p.s*1.55,R()*9,p.l,0,0])};
  for(let i=0;i<26;i++)tower(R(),.04+.05*R(),.05+.09*R(),9);tower(.18,.15,.50,70);tower(.42,.10,.26,34);tower(.70,.17,.72,86);tower(.93,.11,.33,40);tower(.56,.08,.16,24);for(let i=0;i<9;i++)tower(R(),.07,.09,14);
  const a=new Float32Array(I.length*4),b=new Float32Array(I.length*4);I.forEach((p,i)=>{a.set(p.slice(0,4),i*4);b.set(p.slice(4),i*4)});const m=kit.mesh({attribs:{aPos:[new Float32Array(12),3],aI0:[a,4,1],aI1:[b,4,1]}});
  cloudT=kit.target('drawn.clouds',2560,1024,{wrap:'repeat',mips:true});kit.bind(cloudT,[0,0,0,0]);kit.state(false,'premul');for(const s of[0,-1,1]){kit.set(prog('puff',PUFF_FS,{},PUFF_VS),{uN:noiseT.tex[0],uShift:s});m.draw(gl.TRIANGLE_STRIP,4,0,I.length)}kit.genMips(cloudT);kit.state()};
const COLS=new Float32Array([.30,.16,.15, .99,.80,.86, 1,.97,.95, .55,.76,.32, 1,1,1, .80,.45,.24, .96,.62,.70, .2,.5,.3, .03,.20,.20, .07,.30,.24, .40,.23,.20, .5,.5,.5]);
RUN.styles.anime={init(k){init(k);if(!cloudT)bakeClouds();findEye()},render(ctx,T,o={}){const f=frameOf(ctx,T,o),t=ctx.t,tq=stepT(t),pose=o.pose||poseAt(tq),d=clock.dist(t),cx=f.F[0];
  const L=V.norm([.50,.74,.44]),rim=V.norm([.42,.80,-.42]);
  const G=gbuf('a',f,f.cam,pose),S=nblur('a',f,G,5),J=contour('a',f,G,S,'anime','(sil>.95?mix(.55,1.35,smoothstep(.6,-.6,N.y))*(.7+.6*texture(uN,B.xy*.7).r):.55)*(id>.5&&id<2.5?.8:1.)','.22',0,8);
  const bg=prog('anime.bg',ANIME_BG),bu={...base(f),uT:t,uDist:d,uCl:cloudT.tex[0],uMask:S.tex[0]};kit.state();kit.quad(bg,{...bu,uFront:0},T);
  // smears: where hoof and fetlock have been since the last drawing
  const B=new Batch(),lp=RUN.leap(wrap(t));if(!o.pose)for(const n of['fhoofL','fhoofR','hhoofL','hhoofR']){if(pose.hooves.find(h=>h.name===n)?.contact)continue;const P=[0,1,2,3].map(i=>{const j=poseAt(tq-i*.022).joints[n];return j?proj(f.cam,f.F,j):null});if(P.some(p=>!p))continue;const L2=Math.hypot(P[0][0]-P[3][0],P[0][1]-P[3][1]);if(L2<.36)continue;const nx=-(P[0][1]-P[3][1])/L2,ny=(P[0][0]-P[3][0])/L2;for(let q=0;q<4;q++){const o1=(q-1.5)*.030,h1=hash(q*3.3+P[0][0]*7),e=.55+.45*h1,sh=.05+.10*hash(q+P[0][1]*5);const g=k=>{const x=(sh+(1-sh)*e*k)*3,i=Math.min(2,Math.floor(x)),m=x-i;return[lerp(P[i][0],P[i+1][0],m)+nx*o1*(1+k*.6),lerp(P[i][1],P[i+1][1],m)+ny*o1*(1+k*.6)]};B.add(...thru(g(0),g(1/3),g(2/3),g(1)),q===1?.011:.0065,.9*(1-lp*.6),0,h1,1,q===2?10:4,.12,.75)}}
  for(let i=0;i<13;i++){const y=.1+2.6*hash(i*3.3),sp=1.6+1.2*hash(i*5.1),W=13,x=((((hash(i*1.7)*W-d*sp)%W)+W)%W)-W/2+cx,l=.7+1.4*hash(i+.3);B.add([x-l/2,y],[x-l/6,y],[x+l/6,y],[x+l/2,y],.006+.006*hash(i),.42,0,i,2,4,.5,.5)}
  B.draw(prog('anime.str',ANIME_STR,{},STR_VS),f,{uCol:COLS},'premul');
  kit.state(false,'premul');kit.quad(prog('anime.fig',ANIME_FIG),{...base(f),uG0:G.tex[0],uG1:G.tex[1],uG2:G.tex[2],uS:S.tex[0],uJ:J.tex[0],uL:L,uRim:rim,uEyeC:eyeC},T);
  const H=new Batch();locks(pose,f,{nm:7,nt:6,nf:2,ext:1.0,long:1},(c,w,i,tl,dp)=>H.add(...c,w*(tl?1.2:1.55),0,dp,hash(i*2.7)*9,3,tl,tl?.05:.12,i===97?.12:.66));const hp=prog('anime.str',ANIME_STR,{},STR_VS);for(const k of[0,1])H.draw(hp,f,{uCol:COLS,uG0:G.tex[0],uStage:k,uExp:k?0:1.7*9/f.w*f.px},'premul');
  kit.bind(T);parts(prog('anime.clod',ANIME_CLOD,{STRETCH:'.16',SPIN:'0.',GROW:'1.',LIFE:'.8'},PART_VS),f,strikes(tq,12).filter(s=>s.age<.8),16,{uP:[-3.6,1.2,.8,4.4],uQ:[9.5,.010,.034,0],uOut:0},'premul');
  kit.state(false,'premul');kit.quad(bg,{...bu,uFront:9},T);
  const C=new Batch();for(let i=0;i<54;i++){const h=a=>hash(i*13.7+a),z=h(1),par=.35+1.9*z*z,W=12,sc=.022+.050*z*z*z+.012*h(2);let x=((((h(3)*W-d*par*.62-t*.8+.25*Math.sin(t*2.1+i))%W)+W)%W)-W/2+cx;const y=f.F[1]-f.F[3]*.9+f.F[3]*1.95*h(4)+.16*Math.sin(t*(1.6+h(5))+i*2.1);const a=t*(3+3*h(6))+i,fl=.35+.65*Math.abs(Math.sin(t*(4+3*h(7))+i*1.3)),dx=Math.cos(a)*sc,dy=Math.sin(a)*sc,g=h(8)>.74;
    if(g)C.add([x-dx*2,y-dy*2],[x-dx,y-dy+sc*.5],[x+dx,y+dy+sc*.5],[x+dx*2,y+dy*2],sc*.22,.95,0,i,1,3,.4,.6);else C.add([x-dx,y-dy],[x-dx*.4-dy*.3,y-dy*.4+dx*.3],[x+dx*.4-dy*.3,y+dy*.4+dx*.3],[x+dx,y+dy],sc*.72*fl,.97,0,i,1,h(9)>.5?1:h(9)>.2?2:6,.45,.3)}
  const by=f.F[1]-f.F[3]-.12,up=Math.max(0,-1.62-by);for(let i=0;i<46;i++){const h=a=>hash(i*9.1+a),k=1.9+1.5*h(1),W=14,x=(((h(2)*W-d*k)%W)+W)%W-W/2+cx,H2=(.25+.5*h(3)*h(3))*k*.55+up,ln=-(.25+.35*h(4))*k*.6;C.add([x,by],[x+ln*.12,by+H2*.45],[x+ln*.5,by+H2*.9],[x+ln*1.25,by+H2*1.02],.020*k,.94,0,i,1,h(5)>.45?8:9,.0,.8)}
  C.draw(prog('anime.str',ANIME_STR,{},STR_VS),f,{uCol:COLS},'premul');
  kit.state(false,'add');kit.quad(prog('anime.flare',ANIME_FLARE),{...base(f),uSunP:[cx+3.55,f.F[1]+f.F[3]*.90],uAsp:f.asp},T);kit.state()}};

})();

// DIGITAL — neon world: a horse of light, its skin streaming with this film's own source code.
(() => {
const {V,M,clock,ss,lin,clamp,lerp,chunks}=RUN, D=RUN.digital;
let code,wire,segM;
// ---- glyph atlas: 64 rows x 128 characters of real source text
const buildCode=kit=>{const gl=kit.gl;let src=[...document.scripts].map(s=>s.text||'').join('\n').split('\n').map(s=>s.trim()).filter(s=>s.length>24&&!s.startsWith('//')&&!s.startsWith('<')).map(s=>s.replace(/[^\x20-\x7e]/g,' ').replace(/\s+/g,' '));
  const pick=src.filter(s=>/pose|stride|hoof|gallop|horse|leap|clock|phase|mane|bones/i.test(s));const L=pick.length>80?pick:src;const c=document.createElement('canvas');c.width=c.height=2048;const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#000';g.fillRect(0,0,2048,2048);g.fillStyle='#fff';g.font='bold 26px Consolas,"DejaVu Sans Mono",Menlo,monospace';g.textBaseline='middle';
  const all=L.join('  ');for(let r=0;r<64;r++){const o=Math.floor(RUN.hash(r+3)*Math.max(1,all.length-140));for(let i=0;i<128;i++){const ch=all[o+i]||' ';if(ch!==' ')g.fillText(ch,i*16+1,r*32+16)}}
  const d=g.getImageData(0,0,2048,2048).data,a=new Uint8Array(2048*2048);for(let i=0;i<a.length;i++)a[i]=d[i*4];
  code=D.code=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,code);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,2048,2048,0,gl.RED,gl.UNSIGNED_BYTE,a);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,4);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,8)};
const CORN=new Float32Array([0,-1,1,-1,0,1,0,1,1,-1,1,1]);
// ---- low-poly cage of the real mesh by vertex clustering → unique edges, both ends skinned
const buildWire=kit=>{const m=RUN.Horse.mesh,n=m.pos.length/3,cl=new Map(),of=new Int32Array(n).fill(-1);const used=new Uint8Array(n);for(let i=0;i<m.bodyCount;i++)used[m.index[i]]=1;
  const C=[];for(let v=0;v<n;v++){if(!used[v])continue;const x=m.pos[v*3],y=m.pos[v*3+1],z=m.pos[v*3+2];const s=y<.22?.055:y<.98?.088:x>1.0?.078:x>.62?.15:.205;const k=s+':'+Math.round(x/s)+':'+Math.round(y/s)+':'+Math.round(z/s*(y<.98?1:1));let c=cl.get(k);if(c===undefined){c=C.length;cl.set(k,c);C.push([0,0,0,0,-1,1e9])}const q=C[c];q[0]+=x;q[1]+=y;q[2]+=z;q[3]++;of[v]=c}
  for(let v=0;v<n;v++){const c=of[v];if(c<0)continue;const q=C[c],d=(m.pos[v*3]-q[0]/q[3])**2+(m.pos[v*3+1]-q[1]/q[3])**2+(m.pos[v*3+2]-q[2]/q[3])**2;if(d<q[5]){q[5]=d;q[4]=v}}
  const E=new Set(),N=C.length;for(let i=0;i<m.bodyCount;i+=3){const t=[of[m.index[i]],of[m.index[i+1]],of[m.index[i+2]]];if(t[0]===t[1]||t[1]===t[2]||t[0]===t[2])continue;for(let j=0;j<3;j++){const a=Math.min(t[j],t[(j+1)%3]),b=Math.max(t[j],t[(j+1)%3]);E.add(a*N+b)}}
  const A={aPos:[],aNor:[],aBI:[],aBW:[],aI0:[],aI1:[],aI2:[],aI3:[]};let id=0;for(const e of E){const a=C[Math.floor(e/N)][4],b=C[e%N][4],g=(k,v,s)=>Array.from(m[k].subarray(v*s,v*s+s));A.aPos.push(...g('pos',a,3));A.aNor.push(...g('nor',a,3));A.aBI.push(...g('bi',a,4));A.aBW.push(...g('bw',a,4));A.aI0.push(...g('pos',b,3),0);A.aI1.push(...g('bi',b,4));A.aI2.push(...g('bw',b,4));A.aI3.push(...g('nor',b,3),RUN.hash(id++))}
  const at={aUV:[CORN,2]};for(const k in A)at[k]=[new Float32Array(A[k]),k==='aPos'||k==='aNor'?3:4,1];wire=kit.mesh({attribs:at});wire.n=E.size};
const NEON_BG=`#include <dgcam>
#include <noise>
in vec2 vUV;out vec4 o;uniform vec3 uE;uniform float uHx,uSunAz,uT,uK;uniform vec4 uRing[10];
vec3 sky(vec3 d,float soft){float hl=max(length(d.xz),1e-4),el=d.y/hl,az=atan(d.x,-d.z),da=az-uSunAz;da=mod(da+3.14159,6.28318)-3.14159;
 vec3 c=mix(vec3(.012,.003,.040),vec3(.0015,.001,.010),smoothstep(0.,.6,el));c+=vec3(.36,.025,.24)*exp(-el*11.)*(.12+.88*exp(-da*da*1.3));c+=vec3(.03,.05,.26)*exp(-el*4.5)*.32;
 // synth sun
 vec2 q=vec2(da,el-.155)/.205;float r=length(q);float w=soft>0.?soft:max(fwidth(q.y),.004);float disc=smoothstep(1.+w,1.-w,r);float y=q.y;float n=(-y+.42)*5.2;float cut=y<.42?smoothstep(-w*6.,w*6.,fract(n)-(.10+.085*n)):1.;
 vec3 sc=mix(vec3(1.55,.07,.66),vec3(1.9,.92,.13),smoothstep(-.75,.85,y));c=mix(c,sc,disc*cut);c+=vec3(1.1,.16,.52)*exp(-max(r-1.,0.)*4.2)*.30*(1.-disc);
 // stars
 if(soft<.02){vec2 g=vec2(az,el)*95.,i=floor(g);float h=hash21(i+31.);vec2 f=fract(g)-.5-(hash22(i)-.5)*.6;c+=vec3(.7,.85,1.)*step(.965,h)*smoothstep(.13,.0,length(f))*(1.-disc)*1.6*smoothstep(.02,.2,el)*(.5+.5*sin(uT*5.+h*400.));}
 // distant wire range
 float u=az*9.,s=0.,a=.5;for(int i=0;i<3;i++){s+=a*abs(vnoise(vec2(u*(1.+float(i)*1.1),float(i)*5.))*2.-1.);a*=.5;u*=1.9;}
 float hgt=.012+.13*s*smoothstep(.12,.75,abs(da));if(el<hgt){float k=el/hgt;c=vec3(.006,.003,.022);vec2 gg=vec2(az*34.+sin(k*9.)*.2,k*4.);vec2 fw=fwidth(gg)+1e-3;vec2 l=smoothstep(fw*1.3,vec2(0.),abs(fract(gg)-.5));float e=max(l.x,l.y);c+=vec3(.55,.10,.95)*e*(.25+.5*k);c+=vec3(1.2,.25,1.1)*smoothstep(.012,.0,hgt-el);}
 return c;}
float grd(vec2 p,vec2 fw,float w){vec2 a=abs(fract(p-.5)-.5);vec2 l=clamp((w+fw-a)/fw,0.,1.)*min(vec2(1.),(w*2.+fw*.6)/fw);return max(l.x,l.y);}
void main(){vec3 d=normalize(dgDir(vUV));vec3 c;
 if(d.y>0.)c=sky(d,0.);
 else{float t=-uE.y/d.y;vec3 p=uE+d*t;vec2 g=vec2(p.x+uHx,p.z);vec2 fw=vec2(length(vec2(dFdx(g.x),dFdy(g.x))),length(vec2(dFdx(g.y),dFdy(g.y))))+1e-5;if(t>300.)fw=vec2(9.);
  float far=exp(-t*.012);float big=grd(g,fw,.012),fine=grd(g*4.,fw*4.,.02)*exp(-t*.10);
  // black mirror
  float fr=.10+.9*pow(1.-abs(d.y),4.);vec3 rd=normalize(vec3(d.x,abs(d.y)+.02*(fbm(g*vec2(.9,2.),2)-.5)*far,d.z));c=vec3(.003,.002,.010)+sky(rd,.09)*fr*.34;
  float ring=0.;for(int i=0;i<10;i++){float a=uRing[i].z;if(a<=0.)continue;float r=length(p.xz-uRing[i].xy);float q=(r-a*4.2)*3.4;ring+=exp(-q*q)*exp(-a*3.2)+.6*exp(-r*r*18.)*exp(-a*9.);}
  float body=exp(-dot(p.xz*vec2(.75,1.),p.xz*vec2(.75,1.))*.55);
  vec3 lc=mix(vec3(.10,.30,1.25),vec3(1.05,.10,.85),smoothstep(3.,40.,t));
  c+=lc*big*(.62+2.2*ring+1.1*body)*mix(.55,1.,far);c+=vec3(.05,.22,.75)*fine*(.22+3.*ring+.5*body);c+=vec3(.10,.55,1.)*ring*.20+vec3(.10,.22,.55)*body*.16;
  c=mix(c,vec3(.15,.016,.13)+vec3(.30,.03,.2)*exp(-pow(mod(atan(d.x,-d.z)-uSunAz+3.14159,6.28318)-3.14159,2.)*1.3),1.-exp(-t*.0036));}
 o=vec4(c*uK,1.);}`;
const HV=`#include <horse>
uniform mat4 uVP,uM;out vec3 vP,vN,vB,vNB;out vec4 vR;void main(){vec3 P,N;horseSkin(P,N);vec4 w=uM*vec4(P,1.);vP=w.xyz;vN=mat3(uM)*N;vB=aPos;vNB=aNor;vR=aReg;gl_Position=uVP*w;}`;
const HF_=`#include <noise>
#include <horsereveal>
in vec3 vP,vN,vB,vNB;in vec4 vR;out vec4 o;uniform vec3 uE;uniform float uT,uGain,uDiss,uMir,uIn;uniform sampler2D uCode;
void main(){float f=1.-horseReveal(vB);if(f<uDiss)discard;if(uIn<1.&&horseReveal(vB)>uIn)discard;vec3 N=normalize(vN),v=normalize(uE-vP);float nv=abs(dot(N,v));float reg=floor(vR.x+.5);vec3 c;
 if(reg>.5&&reg<2.5){float k=vR.z,u=vR.y;vec3 hc=mix(vec3(.10,.55,1.9),vec3(2.1,.14,1.15),smoothstep(.0,.55,k));hc=mix(hc,vec3(2.6,.85,.15),smoothstep(.6,1.,k));float st=.35+.65*step(.45,hash11(u*917.));float p=fract(k*1.3-uT*1.6+u*13.);c=hc*(.16+.34*st)+hc*2.6*smoothstep(.86,1.,p)*st;}
 else{ // text: planar by dominant bind normal, vertical streams on the legs
  bool leg=vB.y<.93&&reg<.5;bool side=abs(vNB.z)>.55;vec2 q=side?vec2(vNB.z>0.?vB.x:-vB.x,vB.y):vec2(vNB.x>0.?-vB.z:vB.z,vB.y);if(abs(vNB.y)>.8)q=vec2(vB.x,vB.z*1.2);
  if(leg)q=vec2(-vB.y,side?vB.x:vB.z);
  bool brl=!leg&&vB.x<.95;float rh=brl?.112:.080,cw=brl?.060:.042;float row=floor(q.y/rh+.5);float h=hash11(row*3.71+(side?0.:17.)+(leg?71.:0.));float sp=(h>.5?1.:-1.)*(1.6+3.*h);if(leg)sp=-(2.+4.*h);
  float cx=q.x/cw+uT*sp;float fy=q.y/rh+.5-row;vec2 uv=vec2(cx/128.,(floor(h*63.99)+1.-clamp(fy,.02,.98))/64.);vec2 g0=vec2(q.x/cw/128.,-q.y/rh/64.);
  float tx=textureGrad(uCode,uv,dFdx(g0),dFdy(g0)).r;float cell=floor(cx);float tw=hash21(vec2(cell,row+floor(uT*7.+h*7.)));float head=smoothstep(.72,1.,fract(cx/46.+h*7.));
  vec3 tc=mix(vec3(1.5,.16,.95),vec3(1.7,.62,.14),smoothstep(.4,1.9,vB.y+vB.x*.35));tc=mix(tc,vec3(.25,1.1,1.6),step(.72,h)*.85);
  c=vec3(.003,.003,.012)+tc*tx*(1.55+2.4*head+3.*step(.955,tw))*(.45+.55*nv);
  c+=vec3(.10,.55,1.25)*pow(1.-nv,2.6)*1.9;
  if(reg>2.5&&reg<3.5)c+=vec3(.2,1.,1.5)*.5;if(reg>3.5&&reg<4.5)c=vec3(2.6,3.2,3.6);}
 float ed=exp(-(f-uDiss)*34.)*step(.0001,uDiss);c+=vec3(1.9,2.6,3.2)*ed*1.6;if(uIn<1.)c+=vec3(1.,2.4,3.)*exp(-(uIn-horseReveal(vB))*22.)*(1.-smoothstep(.85,1.,uIn));
 if(uMir>.5)c*=.42*exp(vP.y*.85);
 o=vec4(c*uGain,1.);}`;
const WV=`#include <horsereveal>
in vec2 aUV;in vec3 aPos,aNor;in vec4 aBI,aBW,aI0,aI1,aI2,aI3;uniform mat4 uBones[80],uVP,uM;uniform vec2 uRes;uniform float uPx,uT,uDiss,uIn;out float vS,vL;out vec3 vC;
mat4 sk(vec4 i,vec4 w){return w.x*uBones[int(i.x)]+w.y*uBones[int(i.y)]+w.z*uBones[int(i.z)]+w.w*uBones[int(i.w)];}
void main(){vec3 a=(uM*sk(aBI,aBW)*vec4(aPos+aNor*.006,1.)).xyz,b=(uM*sk(aI1,aI2)*vec4(aI0.xyz+aI3.xyz*.006,1.)).xyz;vec4 A=uVP*vec4(a,1.),B=uVP*vec4(b,1.);vec4 c=mix(A,B,aUV.x);vec2 d=(B.xy/B.w-A.xy/A.w)*uRes;d=normalize(d+1e-5);vec2 n=vec2(-d.y,d.x);float wpx=clamp(uPx*5.2/c.w,uPx*.55,uPx*2.2);c.xy+=n*aUV.y*(wpx+1.)/uRes*2.*.5*c.w;c.z-=.0006*c.w;gl_Position=c;vS=aUV.y*(wpx+1.);vL=wpx;
 vec3 bp=mix(aPos,aI0.xyz,aUV.x);float hr=horseReveal(bp);if(1.-hr<uDiss||hr>uIn)gl_Position=vec4(2,2,2,1);float pu=pow(.5+.5*sin(bp.x*4.2+bp.y*2.-uT*8.),10.);vC=mix(vec3(.07,.62,1.05),vec3(.50,.18,1.25),smoothstep(-.3,-1.2,bp.x))*(.75+.5*aI3.w)+vec3(1.6,2.2,2.6)*pu*.9;vC*=1.+1.4*exp(-(1.-hr-uDiss)*18.)*step(.001,uDiss);}`;
const WF=`in float vS,vL;in vec3 vC;out vec4 o;uniform float uGain;void main(){float a=clamp((vL+1.-abs(vS))*.5+.0,0.,1.)*min(1.,vL);o=vec4(vC*a*uGain,0.);}`;
chunks.dgseg=`in vec2 aUV;in vec4 aI0,aI1,aI2,aI3;uniform mat4 uVP;uniform vec2 uRes;uniform float uFl;out vec4 vC;out float vS,vL;
void main(){vec4 A=uVP*vec4(aI0.xyz*vec3(1,uFl,1),1.),B=uVP*vec4(aI1.xyz*vec3(1,uFl,1),1.);if(A.w<.06||B.w<.06){gl_Position=vec4(2,2,2,1);vC=vec4(0);vS=vL=0.;return;}vec4 c=mix(A,B,aUV.x);vec2 d=(B.xy/B.w-A.xy/A.w)*uRes;d=normalize(d+1e-5);vec2 n=vec2(-d.y,d.x);float w=mix(aI0.w,aI1.w,aUV.x)*uRes.y/c.w;float wp=max(w,.7);c.xy+=n*aUV.y*(wp+1.)/uRes*c.w;gl_Position=c;vC=mix(aI2,aI3,aUV.x)*min(1.,w/.7);vS=aUV.y*(wp+1.);vL=wp;}`;
const SF=`in vec4 vC;in float vS,vL;out vec4 o;uniform float uGain;void main(){float x=abs(vS)/(vL+1.);o=vec4(vC.rgb*exp(-x*x*3.5)*smoothstep(1.,.7,x)*uGain,0.);}`;
// additive light segments: list of [ax,ay,az,wa, bx,by,bz,wb, ra,ga,ba,1, rb,gb,bb,1]
D.segs=(ctx,cam,L,gain=1,flip=1)=>{if(!L.length)return;const{kit,gl}=ctx,n=L.length/16,A=[0,1,2,3].map(()=>new Float32Array(n*4));for(let i=0;i<n;i++)for(let k=0;k<4;k++)for(let j=0;j<4;j++)A[k][i*4+j]=L[i*16+k*4+j];A.forEach((a,k)=>segM.update('aI'+k,a));
  kit.set(kit.program('digital.seg','#include <dgseg>\n',SF),{uVP:cam.vp,uRes:[ctx.w,ctx.h],uGain:gain,uFl:flip});segM.draw(gl.TRIANGLES,6,0,n)};
D.trails=(t,pose,len=34,col)=>{const L=[],hx=D.hx(t),tk=Math.floor(t*60+1e-4),lift=RUN.lift(t);const P=[0,1,2,3].map(()=>[]);const add=(p,x,l)=>p.hooves.forEach((h,i)=>P[i].push([h.pos[0]+x,Math.max(h.pos[1]+l+.02,.02),h.pos[2]]));add(pose,0,lift);
  for(let j=0;j<len;j++){const tj=(tk-j)/60;if(t-tj<1e-3)continue;add(D.poseAt(tj),D.hx(tj)-hx,RUN.lift(((tj%90)+90)%90))}
  const C=[[.10,1.0,1.7],[.35,.5,2.0],[1.9,.22,1.2],[2.1,.65,.2]];P.forEach((p,i)=>{const n=p.length-1;for(let j=0;j<n;j++){const f=k=>{const a=1-k/n;return a*a*1.15},w=k=>.034*Math.pow(1-k/n,.7)+.004,c=C[i],a=f(j),b=f(j+1);L.push(...p[j],w(j),...p[j+1],w(j+1),c[0]*a+a*a*a*.8,c[1]*a+a*a*a*.8,c[2]*a+a*a*a*.8,1,c[0]*b+b*b*b*.8,c[1]*b+b*b*b*.8,c[2]*b+b*b*b*.8,1)}});return L};
const streaks=t=>{const L=[],X=D.hx(t);for(let i=0;i<70;i++){const per=46,h=k=>RUN.hash(i*7.13+k),z=(h(1)<.5?-1:1)*(1.6+h(2)*9)-1,y=.15+h(3)*h(3)*6.5,sp=1.15+h(4)*.8;const x=((h(5)*per-X*sp)%per+per)%per-per/2;const l=.7+h(6)*2.4,c=h(7)<.5?[.12,.7,1.3]:[1.2,.15,.9],a=.55*(1-Math.abs(x)/(per/2));L.push(x,y,z,.004,x+l,y,z,.009,0,0,0,1,c[0]*a,c[1]*a,c[2]*a,1)}return L};
const HALO=`#include <dgcam>
in vec2 vUV;out vec4 o;uniform vec3 uE,uA,uB,uC1,uC2;uniform float uG;void main(){vec3 d=normalize(dgDir(vUV));vec3 u=uB-uA,w=uA-uE;float b=dot(u,d),c=dot(u,u),e=dot(u,w),f=dot(d,w);float s=clamp((b*f-e)/(c-b*b),0.,1.);vec3 q=w+u*s;float r=length(q-d*max(dot(q,d),0.));o=vec4((uC1*exp(-r*2.6)+uC2*exp(-r*.95)*.45)*uG,0.);}`;
D.halo=(ctx,cam,g,a=[-.9,1.3,0],b=[1.3,1.6,0],c1=[.10,.20,.42],c2=[.26,.05,.30])=>{const{kit}=ctx;kit.state(false,'add');kit.quad(kit.program('digital.halo',null,HALO),{...D.setCam(cam,ctx.w,ctx.h),uA:a,uB:b,uC1:c1,uC2:c2,uG:g})};
// neon horse into the bound target
D.HV=HV;
D.neonHorse=(ctx,cam,o={})=>{const{kit,gl,t}=ctx,pose=o.pose||ctx.pose,H=RUN.Horse;const lift=M.trans(0,o.lift??RUN.lift(t),0),m=o.mirror?M.mul(M.scale(1,-1,1),lift):lift,g=o.gain??1;
  const u={uVP:cam.vp,uM:m,uE:cam.eye,uT:t,uGain:g,uDiss:o.diss||0,uIn:o.in??1,uMir:o.mirror?1:0,uCode:code};kit.state(true);const P=kit.program('digital.nh',HV,HF_);kit.set(P,u);H.draw(kit,P,pose);
  const W=kit.program('digital.nw',WV,WF);kit.state(true,'add');gl.depthMask(false);const w={uVP:cam.vp,uM:m,uRes:[ctx.w,ctx.h],uPx:ctx.h/1080*1.55,uT:t,uDiss:o.diss||0,uIn:o.in??1,uBones:pose.bones};
  kit.set(W,{...w,uGain:g*(o.mirror?.28:1)});wire.draw(gl.TRIANGLES,6,0,wire.n);
  if(!o.mirror){gl.depthFunc(gl.GREATER);kit.set(W,{...w,uGain:g*.07});wire.draw(gl.TRIANGLES,6,0,wire.n);gl.depthFunc(gl.LEQUAL)}gl.depthMask(true)};
// whole world. o.k = brightness of the environment (fade in), o.in = 0..1 horse assembling
D.neon=(ctx,T,cam,o={})=>{const{kit,gl,t}=ctx;kit.bind(T,[0,0,0,1]);kit.state();const rings=new Float32Array(40);D.landings(t,1.1).slice(0,10).forEach((e,i)=>rings.set([e.x,e.z,Math.max(e.age,.001),1],i*4));
  const P=kit.program('digital.nbg',null,NEON_BG);kit.quad(P,{...D.setCam(cam,ctx.w,ctx.h),uHx:D.hx(t)%64,uSunAz:D.sunAz(t),uT:t,uK:o.k??1,uRing:rings});
  const horse=o.horse!==false,hin=o.in??1;const tr=horse?D.trails(t,o.pose||ctx.pose):[],st=streaks(t);
  if(horse&&hin>0){D.neonHorse(ctx,cam,{mirror:1,in:hin});kit.state(false,'add');D.segs(ctx,cam,tr,.32*hin,-1);gl.depthMask(true);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);D.halo(ctx,cam,.8*hin);D.neonHorse(ctx,cam,{in:hin,pose:o.pose});}
  kit.state(true,'add');gl.depthMask(false);D.segs(ctx,cam,tr,hin);D.segs(ctx,cam,st,(o.k??1));gl.depthMask(true)};
D.neonScene=(ctx,T)=>{const{t}=ctx,asp=T.w/T.h,cam=D.fromSpec(D.camSpec(t,asp),asp,...D.jit(ctx));if(t<76&&D.voxelOver)return D.voxelOver(ctx,T,cam);D.neon(ctx,T,cam)};
RUN.styles.neon={init(kit){buildCode(kit);buildWire(kit);const z=()=>[new Float32Array(4),4,1];segM=kit.mesh({dynamic:true,attribs:{aUV:[CORN,2],aI0:z(),aI1:z(),aI2:z(),aI3:z()}})},
 render(ctx,T,o={}){const asp=T.w/T.h,c2=ctx.w===T.w&&ctx.h===T.h?ctx:Object.create(ctx,{w:{value:T.w},h:{value:T.h}});D.neon(c2,T,D.fromSpec(RUN.kit.sideSpec(asp),asp,...D.jit(ctx)))}};
})();

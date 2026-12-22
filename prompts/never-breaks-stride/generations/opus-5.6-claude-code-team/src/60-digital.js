// DIGITAL — owned by agent DIGITAL. Shared digital-world helpers, the `pixel` style, the dive through the monitor, scene dispatch.
// Siblings: 61-burst.js (80-90), 62-voxel.js, 63-neon.js. World here = horse root frame: x relative to the horse, track on z=0.
(() => {
const {V,M,clock,ss,lin,clamp,lerp,chunks}=RUN, D=RUN.digital={};
const DK=RUN.DESK, TZ=DK.trackZ;
const h1=RUN.hash, h2=(a,b)=>RUN.hash(a*1.37+b*57.13+3.1);
// ---- palette: 8-step hue-shifted ramps
const PAL=D.PAL=[
 '1b1440 2d1b5e 4a2377 752d86 a83a86 d94f78 f67c5f ffc46b', // 0 sky
 '5b2a78 7d3789 b04a8e dd6590 f78d8f ffb898 ffdcae fff3d6', // 1 cloud
 '3b2268 4a2a78 5c3388 743d95 9b4b97 c9608f ee8a86 ffbe8c', // 2 far mountains
 '21164a 2c1c5a 3a2469 4c2d78 653685 8a4389 b95886 e88379', // 3 near mountains
 '0f1233 141b42 1b274f 23365a 2d4a61 3d6664 5c8863 93ad62', // 4 dusk forest
 '10213a 173447 1d4c4c 2b6b4d 468c4b 76ae4a b5cf57 f0ec85', // 5 grass
 '1d1029 301836 4b2340 6b3345 8e4a48 b16a50 d29465 efc488', // 6 dirt
 '260d2a 4a1932 742a33 a2402f cc6230 ea8e3e fbc263 fff0b8', // 7 coat
 '1a0b26 2b1130 431936 5c2438 773338 91463b aa5e43 c27c50', // 8 coat, far side
 '140a24 20102f 33183f 4f2850 7a3f62 b4626f f0967a ffd6a0', // 9 mane
 '5a1f2a 8d3526 c4581f f08a1d ffbb2e ffe25e fff6ae ffffff', // 10 gold
 '1a1550 271f6b 3c2c85 5c3c99 8d4f9f cc6b9a ffa384 ffe0a0', // 11 water
 '15122b 2a2547 443d66 665f87 8d88a8 b5b2c6 dbd9e2 ffffff', // 12 stone
 '3a1030 6a1a3c a02a44 d8434c f7685a ff9a7a ffc9a6 fff0dc', // 13 flower red
].map(r=>r.split(' ').map(h=>[0,2,4].map(i=>{const c=parseInt(h.substr(i,2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4})));
let palTex,atTex,sprMesh;const SPR=D.SPR={};
chunks.dgpal=`
uniform sampler2D uPal;
float bayer(ivec2 p){p&=3;int x=p.x^p.y;return (float(((x&1)<<3)|((p.y&1)<<2)|((x&2))|((p.y&2)>>1))+.5)/16.;}
vec3 ramp(float row,float v){return texelFetch(uPal,ivec2(int(clamp(v,0.,7.)),int(row)),0).rgb;}
vec3 rampD(float row,float v,ivec2 c,float amt){return ramp(row,floor(v+mix(.5,bayer(c),amt)));}
`;
// shared dusk panorama: sky, sun, clouds, mountains, sea. d = view direction, c = dither cell
chunks.dgdusk=`
#include <noise>
#include <dgpal>
uniform float uScr,uSunAz,uTm,uCalm;uniform vec3 uE;
float ridge(float u){float a=.5,s=0.,f=1.;for(int i=0;i<5;i++){float n=vnoise(vec2(u*f+float(i)*7.3,float(i)*3.7));s+=a*(1.-abs(n*2.-1.));a*=.48;f*=2.07;}return s;}
vec3 dusk(vec3 d,ivec2 c){
  float hl=length(d.xz),az=atan(d.x,-d.z),el=d.y/max(hl,1e-4),da=az-uSunAz;
  float sunD=length(vec2(da,el-.082));
  if(el<0.){ // sea of dusk water far below
    float dist=(uE.y+5.)/max(-el,1e-3);vec2 w=vec2(uScr+uE.x+d.x/hl*dist,uE.z+d.z/hl*dist);
    float v=6.2-3.6*smoothstep(0.,.35,-el)-min(abs(da),2.)*.9;float g=vnoise(vec2(w.x*.35,w.y*1.4+uTm*.6))+.6*vnoise(vec2(w.x*.9,w.y*3.1-uTm));
    v+=(g-.8)*(3.2-2.1*uCalm)*smoothstep(0.,.06,-el);v+=3.*smoothstep(.16+.25*-el,0.,abs(da))*step(.75,g);return rampD(11.,v,c,.9-.55*uCalm);}
  float v=7.1-5.6*pow(clamp(el/.30,0.,1.),.72)-1.1*smoothstep(.2,1.8,abs(da))+1.6*exp(-sunD*sunD*55.);
  vec3 col=rampD(0.,v,c,1.-.65*uCalm);
  // stars in the dark part
  if(v<1.6&&hash21(vec2(c)+floor(uScr*.0))>.9965)col=ramp(1.,5.);
  // sun
  if(sunD<.066){float k=(el-.082)/.066;col=ramp(10.,floor(5.4+1.6*k+bayer(c)));if(k<.1&&fract(k*6.5-.1)<.26-.3*k)col=rampD(0.,6.6,c,1.);}
  // clouds: two decks, lit from the sun side, flat undersides
  for(int i=0;i<2;i++){float fi=float(i),Dd=i==0?700.:420.;vec2 q=vec2((az*Dd+uScr*1.)/(i==0?84.:66.),el*(i==0?27.:15.)-(i==0?1.2:.9));
    float base=fi*3.7,n=fbm(q+vec2(base,base*2.),3);float cover=smoothstep(i==0?.02:.10,i==0?.07:.16,el)*(1.-smoothstep(.34,.6,el)*.6);
    float m=n*cover-.535+.02*fi;if(m>0.){float n2=fbm(q+vec2(base,base*2.)+vec2(-.10*clamp(da*5.,-1.,1.),-.34),4);float lv=2.3+fi*.3+(n-n2)*15.+m*9.;lv-=smoothstep(.1,1.6,abs(da));col=rampD(1.,lv,c,.7);}}
  // mountains
  float u=az*300.+uScr;float r=ridge(u/74.),h=-.022+.165*r;
  if(el<h){float k=(h-el);float f=fbm(vec2(u/17.+el*21.*clamp(da*4.,-1.,1.),el*17.),3)+.05;float dr=(ridge((u+16.)/74.)-r)*.26;float lv=3.6+dr*60.*clamp(-da*4.,-1.,1.)+(f-.55)*5.-k*8.;if(k<.018+.03*(f-.45))lv+=2.4;lv+=clamp((.05-el)*30.,0.,1.6);col=rampD(2.,lv,c,.8);}
  u=az*130.+uScr+500.;r=ridge(u/40.);h=-.035+.115*r;
  if(el<h){float k=h-el;float f=fbm(vec2(u/8.+el*18.*clamp(da*4.,-1.,1.),el*15.),3)+.05;float dr=(ridge((u+8.)/40.)-r)*.24;float lv=1.8+dr*45.*clamp(-da*4.,-1.,1.)+(f-.55)*4.;if(k<.007)lv+=1.8;lv+=clamp((.03-el)*60.,0.,1.8);col=rampD(3.,lv,c,.8);}
  u=az*58.+uScr+90.;float tr=abs(fract(u*.62)-.5)*2.;float j=hash11(floor(u*.62));h=.004+.020*vnoise(vec2(u*.09,2.))+(.018+.012*j)*(1.-tr)*(.7+.3*step(.5,fract(el*160.)));
  if(el<h)col=rampD(4.,1.3+(h-el)*30.+1.4*step(tr,.4)*step(.5,j),c,.8);
  return col;}
`;
chunks.horsereveal=`
float hrH(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float hrN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hrH(i),hrH(i+vec3(1,0,0)),f.x),mix(hrH(i+vec3(0,1,0)),hrH(i+vec3(1,1,0)),f.x),f.y),mix(mix(hrH(i+vec3(0,0,1)),hrH(i+vec3(1,0,1)),f.x),mix(hrH(i+vec3(0,1,1)),hrH(i+vec3(1,1,1)),f.x),f.y),f.z);}
float horseReveal(vec3 b){float g=clamp((1.7-b.x)/3.6,0.,1.);float n=hrN(b*4.+20.)*.6+hrN(b*13.+5.)*.4;return clamp(.68*g+.42*(n-.2)+.06*hrH(floor(b*90.)+300.),.01,.98);}
`;
// ---- sprite atlas painted in code (R = ramp row, G = level, A = cover)
const paint=()=>{const A=256,px=new Uint8Array(A*A*4);let cx=0,cy=0,rh=0;const N=(x,y,s=0)=>h2(x*3.1+s,y*7.7+s*1.7);
  const add=(name,w,h,fn,line=1)=>{if(cx+w+1>A){cx=0;cy+=rh+1;rh=0}const g=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++)g.push(fn(x+.5,y+.5));
    const at=(x,y)=>x<0||y<0||x>=w||y>=h?null:g[y*w+x];
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=at(x,y);if(!c)continue;let[r,l]=c;if(line&&(!at(x-1,y)||!at(x+1,y)||!at(x,y+1)||(y>0&&!at(x,y-1))))l=Math.max(0,l*.35-.4);const o=((cy+y)*A+cx+x)*4;px[o]=r;px[o+1]=clamp(Math.floor(l),0,7);px[o+3]=255}
    SPR[name]=[cx,cy,w,h];cx+=w+1;rh=Math.max(rh,h)};
  const L=V.norm([.6,.62,.5]);
  const blobs=(C,row,seed,x,y)=>{let b=null,bz=-1e9;for(const[a,c,r,z=0]of C){const dx=(x-a)/r,dy=(y-c)/r,q=dx*dx+dy*dy;if(q<1){const nz=Math.sqrt(1-q),Z=nz*r+z;if(Z>bz){bz=Z;b=[dx,dy,nz,r]}}}
    if(!b)return null;const l=Math.max(0,V.dot([b[0],b[1],b[2]],L));return[row,1+5.6*Math.pow(l,1.2)+(N(x>>1,y>>0,seed)-.5)*2.2-(b[1]<-.55?1.2:0)]};
  const trunk=(x,y,c,w,h)=>{const q=w*(1+.7*Math.max(0,1-y/6));if(y<h&&Math.abs(x-c)<q)return[6,2.4+2.4*((x-c)/q)+(N(x,y>>1)-.5)*1.6];return null};
  for(let s=0;s<3;s++){const C=[];const R=RUN.rng(77+s*13);for(let i=0;i<11;i++){const a=R()*6.28,q=Math.sqrt(R());C.push([30+Math.cos(a)*q*18,48+s*2+Math.sin(a)*q*15,8+R()*6,R()*8])}add('tree'+s,60,78,(x,y)=>blobs(C,5,s,x,y)||trunk(x,y,30,3,40))}
  for(let s=0;s<2;s++)add('pine'+s,34,70-s*8,(x,y)=>{const H=70-s*8,k=y/H;if(k<.1)return trunk(x,y,17,2,9);const tiers=6-s,q=((k-.1)/.9)*tiers,f=q-Math.floor(q),W=15.5*(1-Math.floor(q)/tiers*.86)*(1-f*.72)+(N(y,s,4)-.5)*2;const dx=x-17;if(Math.abs(dx)>W)return null;return[4,2.6+3*(dx/15)+(1-f)*-.9+f*1.9+(N(x>>1,y>>1,s)-.5)*1.8]});
  for(let s=0;s<2;s++){const C=[];const R=RUN.rng(5+s);for(let i=0;i<6;i++)C.push([5+i*5+R()*3,5+R()*4,5+R()*3.4,R()*4]);add('bush'+s,38,18,(x,y)=>blobs(C,5,9+s,x,y))}
  add('rock',24,14,(x,y)=>{const e=((x-12)/11.5)**2+(y/13.5)**2;if(e>1+.15*(N(x>>2,1)-.5))return null;return[12,1.5+(x-12)/12*1.4+y/14*3.2+(N(x>>1,y>>1,3)-.5)*1.3]});
  for(let s=0;s<2;s++)add('tuft'+s,18,13,(x,y)=>{for(let i=0;i<7;i++){const b=2+i*2.3,le=6+N(i,s)*6,be=(N(i,s,3)-.5)*8,k=y/le;if(k<1&&Math.abs(x-(b+be*k*k))<1.1-k*.5)return k>.82&&s&&i%2?[13,5]:[5,2.2+k*4.4]}return null},0);
  add('fence',44,19,(x,y)=>{if(Math.abs(x-5)<2.6&&y<18||Math.abs(x-27)<2.6&&y<17)return[6,3.2+((x%22)-5)*.8+(N(x,y>>2)-.5)];if((Math.abs(y-13)<1.7||Math.abs(y-7)<1.7))return[6,3.8+(y%6>3?1:-.5)+(N(x>>2,y,2)-.5)*1.4];return null});
  for(let f=0;f<4;f++)add('apple'+f,13,14,(x,y)=>{const w=[1,.78,.3,.78][f];if(Math.abs(x-6.5-(y-10)*.3)<1&&y>10&&y<14)return[6,3];if(y>10&&y<13&&(x-9)*w>0&&(x-9)*w<3*w)return[5,6];const dx=(x-6.5)/(5.8*w),dy=(y-5.6)/5.6,e=dx*dx+dy*dy;if(e>1)return null;return[10,2.6+2*dx+2.2*dy+((dx-.25)**2+(dy-.35)**2<.09?3:0)]});
  {const C=[];const R=RUN.rng(91);for(let i=0;i<12;i++)C.push([8+i*6.2+R()*4,4+R()*9,7+R()*6,R()*5]);add('fg0',84,26,(x,y)=>{const b=blobs(C,4,2,x,y);return b?[4,b[1]*.36]:null})}
  add('fg1',56,40,(x,y)=>{for(let i=0;i<11;i++){const b=6+i*4.2,le=20+N(i,7)*19,be=(N(i,8)-.5)*34,k=y/le;if(k<1&&Math.abs(x-(b+be*k*k))<2.2-k*1.8)return[4,.4+k*2]}return null},0);
  add('dot',1,1,()=>[10,0],0);
  add('puff',7,7,(x,y)=>{const d=(x-3.5)**2+(y-3.5)**2;return d>12?null:[6,5+(y-3.5)*.6]},0);
  const F={0:'757 575 757',x:0};const G={'0':'01110 10001 10011 10101 11001 10001 01110','1':'00100 01100 00100 00100 00100 00100 01110','2':'01110 10001 00001 00110 01000 10000 11111','3':'11110 00001 00001 01110 00001 00001 11110','4':'00010 00110 01010 10010 11111 00010 00010','5':'11111 10000 11110 00001 00001 10001 01110','6':'00110 01000 10000 11110 10001 10001 01110','7':'11111 00001 00010 00100 01000 01000 01000','8':'01110 10001 10001 01110 10001 10001 01110','9':'01110 10001 10001 01111 00001 00010 01100','x':'00000 00000 10001 01010 00100 01010 10001'};
  for(const k in G){const r=G[k].split(' ');add('c'+k,8,9,(x,y)=>{const f=(X,Y)=>Y>=0&&Y<7&&X>=0&&X<5&&r[6-Y][X]==='1';const X=Math.floor(x)-1,Y=Math.floor(y)-1;if(f(X,Y))return[10,y>5?6:5];for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)if(f(X+a,Y+b))return[7,0];return null},0)}
  return px};
// ---- time helpers
const pc=new Map();
D.poseAt=t=>{const k=Math.round(t*9600);let p=pc.get(k);if(!p){const w=((t%90)+90)%90;p=RUN.Horse.pose(clock.phase(t),{leap:RUN.leap(w),t});pc.set(k,p);if(pc.size>220)pc.delete(pc.keys().next().value)}return p};
D.hx=RUN.deskX;D.fps=15;
D.q60=t=>Math.round(t*60)/60;D.q15=t=>Math.floor(t*D.fps+1e-4)/D.fps;
const lc=new Map(),HF=['hhoofL','hhoofR','fhoofL','fhoofR'];
D.land=(h,k)=>{const key=h*1000+k;let e=lc.get(key);if(!e){const p=k+RUN.Horse.FALLS[HF[h]],t=clock.timeOfPhase(p);const q=D.poseAt(t).hooves.find(x=>x.name===HF[h]).pos;e={t,X:D.hx(t)+q[0],z:q[2],h,seed:key,air:RUN.leap(t)>.25};lc.set(key,e)}return e};
D.landings=(t,age=1.2)=>{const o=[],ph=clock.phase(t);for(let h=0;h<4;h++)for(let j=0;j<5;j++){const k=Math.floor(ph-RUN.Horse.FALLS[HF[h]])-j;const e=D.land(h,k);if(!e.air&&t>=e.t&&t-e.t<age)o.push({...e,age:t-e.t,x:e.X-D.hx(t)})}return o};
// ---- cameras: any frustum, horse-relative
D.mk=(eye,F,up,fr,near=.1,far=1500)=>{const R=V.norm(V.cross(F,up)),U=V.cross(R,F),view=M.look(eye,V.add(eye,F),up);const[cx,hx,cy,hy]=fr;
  const proj=new Float32Array([1/hx,0,0,0,0,1/hy,0,0,cx/hx,cy/hy,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);const vp=M.mul(proj,view);return{eye,fwd:F,right:R,upv:U,fr,near,far,view,proj,vp,ivp:M.inv(vp)}};
D.fromSpec=(s,asp,sx=0,sy=0,near=.1,far=1500)=>{const ty=Math.tan(s.fov*Math.PI/360),tx=ty*asp;let F=V.norm(V.sub(s.target,s.eye)),up=s.up||[0,1,0];if(s.roll){const r=V.norm(V.cross(F,up)),u=V.cross(r,F);up=V.add(V.mul(u,Math.cos(s.roll)),V.mul(r,Math.sin(s.roll)))}return D.mk(s.eye,F,up,[-sx*tx,tx,-sy*ty,ty],near,far)};
D.jit=ctx=>ctx.jitter?[ctx.jitter[0]*2/ctx.w,ctx.jitter[1]*2/ctx.h]:[0,0];
const S=a=>{const s=RUN.kit.sideSpec(a);return[...s.eye,...s.target,s.fov]};
// one camera path for the whole digital world, horse-relative: [eye, target, fov]
D.camKeys=a=>[[65.35,S(a)],[69.1,S(a)],[70.5,[4.6,2.5,8.6,.5,1.05,0,33]],[72.1,[6.3,1.0,3.9,.3,1.25,0,37]],[73.4,[2.2,2.6,7.6,.4,1.05,0,36]],[74.7,[-3.4,2.5,6.9,.7,1.05,0,37]],[76.2,[-6.0,1.7,4.2,1.0,1.25,0,40]],[77.6,[-1.2,.8,6.6,.5,1.25,0,37]],[79,[4.9,.8,4.9,.35,1.3,0,36]],[80.3,[5.2,.95,1.45,.45,1.36,0,37]],[81,[4.65,1.0,.95,.55,1.46,0,39]]];
const spec7=k=>({eye:k.slice(0,3),target:k.slice(3,6),fov:k[6]});
const push=D.push=t=>{const k=ss(63.3,64.15,t);return[4.9*k,-1.75*k]};
D.camSpec=(t,a)=>{const s=RUN.deskCam(Math.min(t,64)),x=D.hx(t),e0=[s.eye[0]-x,s.eye[1],s.eye[2]-TZ],T0=[s.target[0]-x,s.target[1],s.target[2]-TZ];if(t<64)return{eye:e0,target:T0,fov:s.fov};
  if(t<65.35){ // the frame is the picture now: chase the horse into it and swing round to the side view on an arc
    const sd=RUN.kit.sideSpec(a),k0=lin(63.9,65.35,t),k=(k0*k0*k0*(k0*(k0*6-15)+10)-.0024)/.9976,pu=push(t),r=lerp(-e0[0]-pu[0],13,ss(0,.8,k)),aa=lerp(Math.PI,Math.PI/2,k),cy=lerp(e0[1]+pu[1],1.15,ss(0,.85,k));
    return{eye:[Math.cos(aa)*r,cy+Math.sin(k*Math.PI)*.35,Math.sin(aa)*r],target:[0,cy,0],fov:lerp(s.fov,sd.fov,k)}}
  return spec7(RUN.keys(D.camKeys(a),t))};
const SUN=[[64,1.36],[65.35,.17],[69.3,.17],[72.1,-.5],[73.4,.0],[74.7,.72],[76.2,.98],[77.6,.42],[79,-.58],[80.3,-1.18],[81.2,-1.3]];D.sunAz=t=>RUN.keys(SUN,t);
const sideK=t=>ss(64.05,65.05,t);
const scroll=t=>{ // panorama scroll: 0 while we look down the track, then true distance (eased in)
  const a=D.hx(64);return Math.max(0,D.hx(t)-a)*lerp(.25,1,sideK(t))};D.scroll=scroll;
// ---- low-res pixel world → target with colour + linear depth
D.BG=BG_();const setCam=(c,W,H)=>({uE:c.eye,uF:c.fwd,uR:c.right,uU:c.upv,uFr:c.fr,uVP:c.vp,uRes:[W,H],uNF:[c.near,c.far],uPal:palTex});D.setCam=setCam;
chunks.dgcam=`uniform vec3 uF,uR,uU;uniform vec4 uFr;uniform vec2 uRes,uNF;vec3 dgDir(vec2 uv){vec2 q=uv*2.-1.;return uF+uR*(uFr.x+uFr.y*q.x)+uU*(uFr.z+uFr.w*q.y);}
float dgZ(float w){return ((uNF.y+uNF.x)/(uNF.y-uNF.x)-2.*uNF.y*uNF.x/(uNF.y-uNF.x)/w)*.5+.5;}
`;
function BG_(){return `#include <dgcam>
#include <dgdusk>
in vec2 vUV;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform float uHx,uSideK,uVox;
float tx(vec2 p,float s){return hash21(floor(p)+s);}
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec3 d=dgDir(vUV);vec3 col;float dep=900.;bool hit=false;float cg=1.;
  if(uVox>.5){float hl=length(d.xz),q=.0068;vec2 a=vec2(atan(d.x,-d.z),d.y/hl),k=floor(a/q),m=(k+.5)*q,f=abs(a/q-k-.5);d=vec3(sin(m.x),m.y,-cos(m.x));c=ivec2(k)+4096;cg=1.-.10*smoothstep(.36,.5,max(f.x,f.y));}else{
  float ex=uSideK>.5?floor(mod(uHx,1024.)/.0216)*.0216:mod(uHx,1024.);
  if(d.z!=0.){ // cliff face z=1
    float t=(1.-uE.z)/d.z;vec3 p=uE+d*t;if(t>0.&&p.y<0.&&uE.z>1.){hit=true;dep=t;vec2 q=vec2(p.x+ex,-p.y)/.021634;vec2 tl=floor(q/16.),f=q-tl*16.;f=floor(f);float r=hash21(tl+7.);
      float lv=3.1+(tx(q/2.,1.)-.5)*1.5-tl.y*.55;lv+=f.x<1.||f.y<1.?1.1:0.;lv-=f.x>14.||f.y>14.?1.5:0.;
      vec2 s=floor(vec2(4.+r*7.,5.+fract(r*7.)*6.));float sd=length((f-s)/vec2(3.6,2.5));if(r>.35&&sd<1.){lv=5.-sd*1.4-(f.y-s.y)*.5;}
      float row=6.;if(r>.88&&tl.y>0.&&tl.y<5.){float g=abs(f.x-7.5)+abs(f.y-7.5);if(g<5.5){row=10.;lv=5.6-g*.5+(f.x>7.?1.:0.);}else if(g<7.)lv=.5;}
      float gr=3.+floor(hash11(floor(q.x))*4.)+floor(2.*sin(q.x*.4)+.5);if(q.y<gr+1.){row=5.;lv=q.y<1.?6.6:q.y<2.?5.2:4.6-(q.y/gr)*2.+(hash11(floor(q.x)+9.)-.5)*1.4;if(q.y>=gr)lv=0.;}
      col=rampD(row,lv,c,.35);}}
  if(!hit&&d.y<0.){float t=-uE.y/d.y;vec3 p=uE+d*t;if(p.z<1.&&t>0.){hit=true;dep=t;float X=p.x+ex;float lod=smoothstep(14.,80.,t);
      float path=smoothstep(1.02,.86,abs(p.z)+.12*(vnoise(vec2(X*1.3,p.z*2.))-.5));vec2 q=vec2(X,p.z)/.0234;
      float chk=mod(floor(X/1.5)+floor(p.z/1.5),2.);float lv=4.1+chk*.55*(1.-lod)+(tx(q/vec2(3.,1.),2.)-.5)*1.3*(1.-lod);lv+=.7*(vnoise(vec2(X,p.z)*.35)-.5)*2.;lv+=smoothstep(20.,300.,t)*1.5;float row=5.;
      if(path>.5){row=6.;lv=4.7+(tx(q/vec2(4.,1.),3.)-.5)*1.6+(path<.75?-1.6:0.);if(tx(q/vec2(5.,2.),5.)>.965)lv=6.8;}else if(tx(q/vec2(2.,1.),6.)>.985&&t<26.){row=13.;lv=5.;}
      if(p.z>.93)lv=6.6;
      if(t>45.){row=4.;lv=3.6+chk*.5+smoothstep(60.,400.,t)*2.4;}
      col=rampD(row,lv,c,.55);}}
  }
  if(!hit)col=dusk(d,c)*cg;
  o0=vec4(col,1.);o1=vec4(dep);gl_FragDepth=clamp(dgZ(dep),0.,1.);}`}
const BG=D.BG;
const SPV=`#include <dgcam>
in vec2 aUV;in vec4 aI0,aI1,aI2;uniform mat4 uVP;out vec2 q;flat out vec4 vR;flat out vec2 vMode;out float vW;
void main(){vec2 p;vec4 c;if(aI2.w>.5){p=aI0.xy+aUV*aI1.zw*aI0.w;gl_Position=vec4(p/uRes*2.-1.,-1.,1.);vW=.1;}
 else{c=uVP*vec4(aI0.xyz,1.);float w=max(c.w,1e-3),ppm=uRes.y/(2.*uFr.w)/w,sc=aI0.w*ppm;if(abs(sc-1.)<.07)sc=1.;if(aI1.z<1.5)sc=max(1.,floor(sc+.5));vec2 b=floor((c.xy/w*.5+.5)*uRes+.5);p=b+vec2((aUV.x-.5)*aI1.z,aUV.y*aI1.w)*sc;gl_Position=vec4((p/uRes*2.-1.)*w,c.z,w);if(c.w<.4)gl_Position=vec4(2,2,2,1);vW=w;}
 vec2 u=aUV;if(aI2.z>.5)u.x=1.-u.x;q=u*aI1.zw;vR=aI1;vMode=aI2.xy;}`;
const SPF=`#include <dgpal>
uniform sampler2D uAt;in vec2 q;flat in vec4 vR;flat in vec2 vMode;in float vW;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;
void main(){ivec2 i=ivec2(vR.xy+min(floor(q),vR.zw-1.));vec4 a=texelFetch(uAt,i,0)*255.;if(a.a<1.)discard;float row=vMode.x>=0.?(a.r==5.||vR.z<1.5||a.r==4.?vMode.x:a.r):a.r;o0=vec4(ramp(row,floor(a.g+vMode.y+.5)),1.);o1=vec4(vW);}`;
const HSF=`#include <dgcam>
#include <dgpal>
uniform sampler2D uG,uB,uV;uniform float uClip;uniform vec3 uE;in vec2 vUV;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;
int cov(ivec2 p,out float md){int n=0;md=1e3;for(int y=0;y<3;y++)for(int x=0;x<3;x++){float w=texelFetch(uG,p*3+ivec2(x,y),0).w;if(w>0.){n++;md=min(md,w);}}return n;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);float md;int n=cov(p,md);float e[4];int cn=0;float nearest=1e3;for(int i=0;i<4;i++){ivec2 o=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1);float m;int k=cov(p+o,m);if(k>=4){cn++;nearest=min(nearest,m);}}
 vec3 d=dgDir(vUV);
 if(n<4){if(cn==0)discard;if(uE.x+d.x*nearest<uClip)discard;o0=vec4(ramp(9.,0.),1.);o1=vec4(nearest);gl_FragDepth=dgZ(nearest+.02);return;}
 if(uE.x+d.x*md<uClip)discard;
 vec3 N=vec3(0);vec4 b=vec4(0);float ao=0.,k=0.;for(int y=0;y<3;y++)for(int x=0;x<3;x++){ivec2 q=p*3+ivec2(x,y);vec4 g=texelFetch(uG,q,0);if(g.w>0.&&g.w<md+.09){N+=g.xyz;ao+=texelFetch(uV,q,0).z;k++;if(g.w<md+.05)b=texelFetch(uB,q,0);}}
 N=normalize(N);ao/=k;float reg=floor(b.w+.5);float l=dot(N,normalize(vec3(.42,.72,.55)));
 float lv=1.7+3.9*max(l,0.)+1.1*max(0.,l-.75)*4.-(1.-ao)*2.4,row=7.;bool far=b.z<0.&&b.y<1.05&&N.z>-.2;
 if(reg<.5){lv-=smoothstep(.75,.45,b.y)*1.5;if(b.z<-.02&&b.y<1.08)row=8.;if(N.y>.45&&cn<4)lv+=1.4;}
 else if(reg<2.5){row=9.;lv=1.5+3.2*max(l,0.)+(fract(b.w*0.+(b.x*1.7+b.y*2.3)*9.)<.32?1.7:0.);if(cn<4&&N.y>.2)lv+=1.;}
 else if(reg<3.5){row=12.;lv=1.6+2.*max(l,0.);if(b.z<-.02)lv-=1.;}
 else if(reg<4.5){row=9.;lv=0.;}
 else{row=7.;lv=1.+l;}
 if(nearest<md-.10){lv=min(lv,.9);}
 o0=vec4(rampD(row,clamp(lv,0.,7.),p,.38),1.);o1=vec4(md);gl_FragDepth=dgZ(md);}`;
const PIX=9/384; // world size of one low-res pixel on the track in the side view
D.pixelLO=(ctx,cam,W,H,name,o={})=>{const{kit,gl}=ctx,t=o.t??ctx.t,hx=D.hx(t);const T=kit.target(name,W,H,{color:['rgba16f','r16f'],depth:true,filter:'nearest'});
  let G=null;if(o.horse!==false)G=kit.gbuffer('digital.gbuf',cam,{w:W*3,h:H*3,pose:o.pose||ctx.pose,model:M.trans(0,o.lift||0,0),filter:'nearest'});
  kit.bind(T,[0,0,0,1]);kit.state(true);const U={...setCam(cam,W,H),uHx:hx,uScr:scroll(t),uSunAz:D.sunAz(t),uTm:Math.floor(t*8)/8,uSideK:sideK(t)>=1?1:0,uVox:0,uCalm:0};
  kit.quad(kit.program('digital.bg',null,BG),U);
  // sprites
  const I0=[],I1=[],I2=[];const put=(n,x,y,z,px,row=-1,lv=0,flip=0,scr=0)=>{const r=SPR[n];I0.push(x,y,z,px);I1.push(...r);I2.push(row,lv,flip,scr)};
  const at=z=>PIX*(13-z)/13,sk=sideK(t);
  const layer=(z,sp,lo,hi,fn)=>{const a=Math.floor((hx+lo)/sp),b=Math.ceil((hx+hi)/sp);for(let i=a;i<=b;i++)fn(i,(i+h2(i,z)*.7)*sp-hx)};
  const fw=o.far??(sk<1?1:0);
  layer(-34,1.35,fw?-4:-22,fw?90:22,(i,x)=>put('pine'+(i&1),x,-.05,-34+h2(i,5)*3,at(-34),4,-.6+h2(i,3)*.8,h2(i,1)>.5));
  layer(-19,3.1,fw?-4:-15,fw?70:15,(i,x)=>h2(i,8)>.18&&put(h2(i,2)>.45?'pine'+(i&1):'tree'+(((i%3)+3)%3),x,-.03,-19+h2(i,6)*2.6,at(-19),4,.6,h2(i,1)>.5));
  layer(-7.4,4.3,fw?-3:-10,fw?60:10,(i,x)=>h2(i,9)>.25&&put('tree'+(((i*7%3)+3)%3),x,-.02,-7.4+h2(i,4)*1.2,at(-7.4),-1,0,h2(i,1)>.5));
  layer(-4.6,2.3,fw?-3:-9,fw?46:9,(i,x)=>put(['bush0','rock','bush1','tuft1'][Math.floor(h2(i,7)*4)],x,0,-4.6+h2(i,4)*.8,at(-4.6),-1,0,h2(i,1)>.5));
  layer(-2.1,1.03,fw?-3:-7,fw?34:7,(i,x)=>put(((i%9)+9)%9<5?'fence':'tuft'+(i&1),((i%9)+9)%9<5?(i*1.03-hx):x,0,-2.1,at(-2.1)));
  layer(.95,.71,fw?-3:-6,fw?24:6,(i,x)=>h2(i,77)>.45&&put('tuft'+(i&1),x,-.02,.95,at(.95),-1,0,h2(i,1)>.5));
  if(sk>=1)layer(5,2.7,-5,5,(i,x)=>put(h2(i,3)>.45?'fg0':'fg1',x,-.98+h2(i,2)*.16,5,at(5)*1,4,0,h2(i,1)>.5));
  // golden apples along the track, popping as the chest reaches them
  let got=0;layer(0,1.02,-14,fw?60:7,(i,x0)=>{const g=((i%11)+11)%11;if(g>6)return;const X=i*1.02,x=X-hx;const y=1.42+Math.sin(g/6*Math.PI)*.95,reach=1.42-Math.max(0,y-1.8)*.35;const f=[0,1,2,3][Math.floor(t*10+i)&3];
    if(X<DK.monitorX+4)return;if(x>reach){put('apple'+f,x,y+Math.sin(t*5+i)*.05-.15,.02,PIX);return}
    const tc=clock.timeOfPhase((X-reach-4)/clock.STRIDE_M+clock.phase(42.4)),a=t-tc;if(a<.55)for(let j=0;j<12;j++){const an=j/12*6.283+h1(i),v=1.5+1.6*h2(i,j),r=v*a*(1-a*.7);if(a<.55-h2(j,i)*.2)put('dot',x+Math.cos(an)*r,y+Math.sin(an)*r-1.6*a*a,.3,PIX*(j&1&&a<.2?3:j%3?2:1),10,a<.12?7:j&1?6:4)}
    if(a<.13)for(let q=-4;q<=4;q++){const L=Math.abs(q);if(L<4||a<.07){put('dot',x+q*PIX*1.0,y,.35,PIX,10,L<2?7:6);put('dot',x,y+q*PIX,.35,PIX,10,L<2?7:6)}}});
  // hoof dust
  if(t>63.2)for(const e of D.landings(t,.6)){for(let j=0;j<9;j++){const a=e.age,r1=h2(e.seed,j),r2=h2(e.seed,j+40);if(a>.25+r1*.35)continue;const x=e.x-.1-(r1-.2)*2.1*a,y=.02+r2*2.6*a-4.2*a*a*(.4+r1);if(y<0)continue;j<3?put('puff',x,y,.25+e.z,PIX*(a<.18?1:.6),6,a<.12?1:-1):put('dot',x,y,.3+e.z,PIX*(1+(j&1)+(a<.1?1:0)),j%3?6:10,j%3?5:6)}}
  // sparks thrown from the glass as the horse comes through
  if(t<64.6&&o.clip!==undefined){const te=D.enterT();for(let j=0;j<70;j++){const a=t-te-h1(j)*.75;if(a<0||a>.7)continue;const an=h2(j,3)*6.283,v=1+2.6*h2(j,5),x=DK.monitorX-hx+.1+v*a*1.6;put('dot',x,1.7+Math.sin(an)*(.75+v*a),Math.cos(an)*(.55+v*a),PIX*(1.6+h2(j,9)*2.2)*(1-a),j%3?11:10,j%3?7:6)}}
  // little counter
  const hud=ss(65.4,65.75,t)*(1-ss(68.4,68.7,t));if(hud>0&&!o.noHud){const n0=Math.floor((D.hx(t)+1.4)/1.02),s0=Math.floor((D.hx(65.4)+1.4)/1.02);for(let i=s0;i<n0;i++)if(((i%11)+11)%11<=6)got++;const y=H-12-Math.floor(12*hud)+4,x=12;put('apple0',x,y-3,0,1,-1,0,0,1);put('cx',x+15,y,0,1,-1,0,0,1);String(got).padStart(2,'0').split('').forEach((c,i)=>put('c'+c,x+23+i*7,y,0,1,-1,0,0,1))}
  sprMesh.update('aI0',new Float32Array(I0));sprMesh.update('aI1',new Float32Array(I1));sprMesh.update('aI2',new Float32Array(I2));
  kit.state(true);kit.set(kit.program('digital.spr',SPV,SPF),{...U,uAt:atTex});sprMesh.draw(gl.TRIANGLES,6,0,I0.length/4);
  if(G){kit.state(true);kit.quad(kit.program('digital.hspr',null,HSF),{...U,uG:G.tex[0],uB:G.tex[1],uV:G.tex[2],uClip:o.clip??-1e3})}
  return T};
// low-res picture → screen, with soft-edged pixels, faint scanlines and phosphor glow
const UP=`in vec2 vUV;out vec4 o;uniform sampler2D uL;uniform vec2 uRes,uOut;uniform float uCrt;
vec3 px(vec2 uv){vec2 p=uv*uRes,s=uOut/uRes;vec2 i=floor(p),f=clamp((fract(p)-.5)*s+.5*sign(fract(p)-.5)*0.,-.5,.5);vec2 e=fract(p);vec2 w=clamp(e*s,0.,.5)+clamp((e-1.)*s+.5,0.,.5);vec2 q=i-.5+w+0.;ivec2 a=ivec2(floor(q));vec2 k=q-vec2(a);ivec2 m=ivec2(uRes)-1;
 #define F(X,Y) texelFetch(uL,clamp(a+ivec2(X,Y),ivec2(0),m),0).rgb
 return mix(mix(F(0,0),F(1,0),k.x),mix(F(0,1),F(1,1),k.x),k.y);}
void main(){vec3 c=px(vUV);vec2 t=1./uRes;vec3 g=vec3(0);for(int i=0;i<8;i++){float a=float(i)*.785398;g+=texture(uL,vUV+vec2(cos(a),sin(a))*t*(i%2==0?1.5:3.2)).rgb;}g/=8.;
 c+=max(g-.25,0.)*.16*uCrt;float row=fract(vUV.y*uRes.y);float sl=.5-.5*cos(6.28318*row);float amp=smoothstep(2.,4.,uOut.y/uRes.y);c*=1.+uCrt*amp*(mix(.80,1.09,sl)-1.);
 o=vec4(c,1.);}`;
D.shake=t=>{let s=0;for(const e of D.landings(t,.22))s-=Math.exp(-e.age*18)*(e.h>1?1.5:1.9);return Math.round(s)};
D.pixelSide=(ctx,T,o={})=>{const asp=T.w/T.h,H=216,W=Math.round(H*asp/2)*2,t=D.q60(ctx.t),tp=D.q15(t);const sh=D.shake(tp+.001);
  const spec=o.spec||RUN.kit.sideSpec(asp);const cam=D.fromSpec(spec,asp,0,sh*2/H);
  const L=D.pixelLO(ctx,cam,W,H,'digital.lo',{t,pose:t<64.4?ctx.pose:D.poseAt(tp),lift:RUN.lift(t),...o});L.cam=cam;
  if(T.fbo)D.blit(ctx,L,T,o.crt??1);return L};
D.blit=(ctx,L,T,crt=1)=>{const{kit}=ctx;kit.state();kit.quad(kit.program('digital.up',null,UP),{uL:L.tex[0],uRes:[L.w,L.h],uOut:[T.w,T.h],uCrt:crt},T)};
// ---- the dive: portal picture seen through the monitor
let eT;D.enterT=()=>eT??(eT=clock.timeOfPhase((DK.monitorX-1.5-4)/clock.STRIDE_M+clock.phase(42.4)));
const portal=(spec,mx,asp,full)=>{const c=D.fromSpec(spec,asp);const dv=mx-spec.eye[0];const y0=DK.monitorY0,y1=y0+DK.monitorH,hw=DK.monitorW/2;let W=hw,cy=(y0+y1)/2,cz=0,foot=null;
  if(!full){let a=[1e9,1e9],b=[-1e9,-1e9];for(const[u,v]of[[-1,-1],[1,-1],[-1,1],[1,1]]){const d=V.add(c.fwd,V.add(V.mul(c.right,c.fr[0]+c.fr[1]*u),V.mul(c.upv,c.fr[2]+c.fr[3]*v)));const k=dv/Math.max(d[0],.05);const p=[spec.eye[2]+d[2]*k,spec.eye[1]+d[1]*k];a=[Math.min(a[0],p[0]),Math.min(a[1],p[1])];b=[Math.max(b[0],p[0]),Math.max(b[1],p[1])]}
    W=Math.min(hw,(b[0]-a[0])/2);const Hh=Math.min(W/asp,DK.monitorH/2);cz=clamp((a[0]+b[0])/2,-hw+W,hw-W);cy=clamp((a[1]+b[1])/2,y0+Hh,y1-Hh);return{W,H:W/asp,cy,cz,dv}}
  return{W,H:DK.monitorH/2,cy,cz,dv}};
const portalCam=(eye,p)=>D.mk(eye,[1,0,0],[0,1,0],[(p.cz-eye[2])/p.dv,p.W/p.dv,(p.cy-eye[1])/p.dv,p.H/p.dv]);
// picture for the monitor while the horse is still on the desk (t 40..62): call with the camera spec of the shot
RUN.pixelScreen=(ctx,spec)=>{const t=D.q60(ctx.t),x=D.hx(ctx.t),mx=DK.monitorX-x;let e=spec?[spec.eye[0]-x,spec.eye[1],spec.eye[2]-TZ]:[mx-11,2.6,.4];const d=clamp(mx-e[0],2,15.39);e=[mx-d,clamp(e[1],1.4,3.2),clamp(e[2],-3,3)];const p=portal({eye:e,target:[e[0]+1,e[1],e[2]],fov:40},mx,16/9,true);
  return D.pixelLO(ctx,portalCam(e,p),384,216,'digital.screen',{t,horse:false,far:1,noHud:1}).tex[0]};
const DIVE=`#include <color>
#include <noise>
#include <dgcam>
#include <dgpal>
in vec2 vUV;out vec4 o;uniform sampler2D uC,uDp,uL;uniform mat4 uIVP;uniform vec3 uE;uniform vec4 uWin,uRect;uniform vec2 uLr,uOut;uniform float uMx,uTone,uTau,uAll,uHasC,uDv,uIn0;uniform vec2 uImp;
float wav(vec2 p){float r=length(p);float h=0.;for(int i=0;i<3;i++){float T=uTau-float(i)*.17;if(T<=0.)continue;float f=r-T*5.2-.35;h+=sin(f*8.5)*exp(-f*f*1.7)*exp(-T*2.1)*(1.-.22*float(i));}return h+.35*sin(r*17.-uTau*30.)*exp(-r*1.5)*smoothstep(0.,.1,uTau)*exp(-max(uTau-.55,0.)*4.);}
vec3 lo(vec2 uv){vec2 p=uv*uLr;vec2 fw=max(fwidth(p),1e-4);vec2 i=floor(p),f=fract(p);vec2 w=clamp(f/fw,0.,.5)+clamp((f-1.)/fw+.5,0.,.5);vec2 q=i-.5+w;ivec2 a=ivec2(floor(q)),m=ivec2(uLr)-1;vec2 k=q-vec2(a);
 #define F(X,Y) texelFetch(uL,clamp(a+ivec2(X,Y),ivec2(0),m),0).rgb
 return mix(mix(F(0,0),F(1,0),k.x),mix(F(0,1),F(1,1),k.x),k.y);}
void main(){vec3 d=dgDir(vUV);float k=(uMx-uE.x)/max(d.x,1e-3);vec2 hit=uE.zy+d.zy*k;if(uAll>.5)hit=vec2(0.,.5*(uRect.z+uRect.w))+(vUV*2.-1.)*uFr.yw*uDv;
 vec2 e=vec2(.02,0);vec2 q=hit-uImp;float h=wav(q);vec2 g=vec2(wav(q+e.xy)-h,wav(q+e.yx)-h)/e.x;
 bool scr=uAll>.5;vec3 c=vec3(0);vec3 P=vec3(0);
 if(!scr){float z=texture(uDp,vUV).r;vec4 w=uIVP*vec4(vUV*2.-1.,z*2.-1.,1.);P=w.xyz/w.w;bool in_=hit.x>uRect.x&&hit.x<uRect.y&&hit.y>uRect.z&&hit.y<uRect.w;scr=in_&&P.x>uMx-.10;}
 vec2 luv=uAll>.5?vUV:(hit-uWin.xy)/(2.*uWin.zw)+.5;
 if(scr){vec2 cell=(floor(luv*uLr)+.5)/uLr;vec2 off=g*.0065;c=lo(luv+floor(off*uLr+.5)/uLr);
  vec3 n=normalize(vec3(-g*.16,1.));float sp=pow(max(dot(n,normalize(vec3(-.35,.62,.62))),0.),46.);float body=1.-exp(-length(g)*.45);c+=vec3(.75,.95,1.)*sp*body*1.7;c+=vec3(.25,.5,.9)*body*.13;
  c*=mix(1.,.86+.14*(.5-.5*cos(6.28318*luv.y*uLr.y)),.8*(1.-clamp(fwidth(luv.y)*uLr.y*1.6,0.,1.)));
  float ring=exp(-pow((length(q)-uTau*5.2-.35)*2.2,2.))*exp(-uTau*2.6)*step(0.,uTau);c+=vec3(.6,.9,1.)*ring*.35;if(uHasC>.5&&uIn0<1.){vec3 k0=texture(uC,vUV).rgb;if(uTone>.5)k0=aces(k0);c=mix(k0,c,uIn0);}
 }else if(uHasC>.5){vec2 uv=vUV;float hz=smoothstep(uMx-1.15,uMx-.05,P.x)*step(.22,P.y)*step(length(vec2((P.z-uImp.x)*1.1,P.y-uImp.y)),1.75)*step(P.x,uMx+.05)*step(0.,uTau+.25);
  if(hz>0.){vec2 cs=vec2(uWin.z*2./uLr.x/(uDv*uFr.y*2.))*uOut.x*1.6;vec2 cl=floor(vUV*uOut/cs);if(hash21(cl)<hz*1.35){uv=(cl+.5)*cs/uOut;}}
  c=texture(uC,uv).rgb;if(uTone>.5)c=aces(c);if(uv!=vUV){c=floor(toSRGB(c)*7.+.5)/7.;c=toLinear(c)*(1.+.5*hz);c+=vec3(.2,.75,1.)*pow(hz,4.)*.8;}
  float ed=exp(-abs(P.x-uMx+.02)*22.)*step(length(P.zy-uImp),1.8)*step(0.,uTau)*exp(-max(uTau-.8,0.)*4.)*step(.4,P.y);c+=vec3(.5,.95,1.)*ed*1.6;}
 o=vec4(c,1.);}`;
D.dive=(ctx,T)=>{const{kit,t}=ctx,asp=T.w/T.h,hx=D.hx(t),mx=DK.monitorX-hx;const spec=D.camSpec(t,asp),J=D.jit(ctx);const c=D.fromSpec(spec,asp,...J,.05,300);const lift=RUN.lift(t);
  const all=t>=64;let p,LO;const H=216,W=Math.round(H*asp/2)*2;const imp=[0,1.45+RUN.lift(D.enterT()+.1)];const dv=Math.max(mx-spec.eye[0],.5);
  const opt={clip:mx,lift,far:1,noHud:1,pose:ctx.pose};
  if(all){p={W:1,H:1,cy:0,cz:0,dv:DK.monitorX-RUN.deskCam(64).eye[0]};LO=D.pixelLO(ctx,D.fromSpec(spec,asp),W,H,'digital.lo',opt)}
  else{p=portal(spec,mx,asp);const pc=portalCam(spec.eye,p),pu=push(t);LO=D.pixelLO(ctx,D.mk([spec.eye[0]+pu[0],spec.eye[1]+pu[1],spec.eye[2]],[1,0,0],[0,1,0],pc.fr),W,H,'digital.lo',opt)}
  let A=null,tone=0;if(!all){A=kit.target('digital.craft',T.w,T.h,{depth:true});ctx.out.tonemap=1;try{RUN.scenes.craft.render(ctx,A,{screen:LO.tex[0]})}catch(e){RUN.err('craft inside digital',e);kit.bind(A,[.02,.02,.03,1])}tone=ctx.out.tonemap;ctx.out.tonemap=0}
  kit.state();kit.quad(kit.program('digital.dive',null,DIVE),{...setCam(c,W,H),uC:A?A.tex[0]:kit.white,uDp:A?A.depth:kit.white,uL:LO.tex[0],uIVP:c.ivp,uWin:[p.cz,p.cy,p.W,p.H],uRect:[-DK.monitorW/2,DK.monitorW/2,DK.monitorY0,DK.monitorY0+DK.monitorH],uLr:[W,H],uOut:[T.w,T.h],uMx:mx,uTone:tone,uTau:t-D.enterT(),uAll:all?1:0,uHasC:A?1:0,uDv:all?p.dv:dv,uImp:imp,uIn0:ss(62.02,62.75,t)},T)};
RUN.styles.pixel={init(kit){palTex=D.palTex=kit.dataTex(8,PAL.length,new Float32Array(PAL.flat().flatMap(c=>[...c,1])),'rgba32f',{filter:'nearest'});atTex=kit.dataTex(256,256,paint(),'rgba8',{filter:'nearest'});
   sprMesh=kit.mesh({dynamic:true,attribs:{aUV:[new Float32Array([0,0,1,0,0,1,0,1,1,0,1,1]),2],aI0:[new Float32Array(4),4,1],aI1:[new Float32Array(4),4,1],aI2:[new Float32Array(4),4,1]}})},
 render(ctx,T,o={}){D.pixelSide(ctx,T,{lift:0,...o})}};
RUN.scenes.digital={init(kit){},render(ctx,T){const t=ctx.t;ctx.out.tonemap=0;const asp=T.w/T.h;
  if(t<64.6)D.dive(ctx,T);
  else if(t<69)D.pixelSide(ctx,T,t<65.35?{spec:D.camSpec(D.q60(t),asp),lift:RUN.lift(t),crt:ss(64.55,65.2,t)}:{crt:1-ss(68.6,69,t)});
  else if(t<74.3||!D.neon)D.voxel?D.voxel(ctx,T):D.pixelSide(ctx,T);
  else D.neonScene(ctx,T);
  ctx.out.tonemap=0}};
if(!RUN.styles.voxel)RUN.styles.voxel=RUN.styles.neon=RUN.styles.pixel;
})();

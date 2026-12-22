// DIRECTOR — owned by agent MOTION. Scene scheduling, seams, bloom, tonemap, grade, lens. Output = display-LINEAR 0..1 (main applies sRGB).
//
// What a scene can say through ctx.out (all optional, multiply the look table below unless noted):
//   tonemap 1|0 (any value between mixes the two)   bloom, grain, vignette, ca (chromatic aberration), exposure, sat
//   threshold  tonemap=0 only: bloom starts above this linear value (default 1, so write >1 or lower it to glow)
//   flash      add white light, 0..n      shock [u,v,radius,strength] ring-shaped lens distortion (uv units, radius in picture heights)
(() => {
const {ss,lin,clamp,lerp,M}=RUN;
// ---- looks: bloom = share of light scattered (energy conserving) when tonemapped, additive gain when not
const LOOK={
  beach:{bloom:.075,vignette:.42,ca:.55,grain:1,exposure:1,sat:1.04,con:1.05,lo:[.985,1.0,1.03],hi:[1.03,1.0,.965]},
  desk:{bloom:.04,vignette:.26,ca:.22,grain:.38,exposure:1,sat:1.02,con:1.03,lo:[.995,1.0,1.01],hi:[1.012,1.0,.985]},
  craft:{bloom:.045,vignette:.28,ca:.22,grain:.34,exposure:1,sat:1.03,con:1.03,lo:[.995,1.0,1.01],hi:[1.012,1.0,.985]},
  digital:{bloom:.55,vignette:0,ca:0,grain:0,exposure:1,sat:1,con:1,lo:[1,1,1],hi:[1,1,1]},
};
const mixL=(a,b,k)=>{const o={};for(const n in a)o[n]=Array.isArray(a[n])?a[n].map((x,i)=>lerp(x,b[n][i],k)):lerp(a[n],b[n],k);return o};
const look=(id,t)=>{
  if(id==='digital'){const L={...LOOK.digital,cling:0};const n=ss(74.3,75,t);L.vignette=.22*n;L.ca=.5*n;                                       // the oil's lens stays on until the horse is through the glass
    const d=1-ss(62.8,63.6,t);return d>0?{...mixL(L,{...look('craft',t),cling:1},d),bloom:lerp(L.bloom,look('craft',t).bloom,d>.5?1:d*2)}:L}
  if(id==='burst'){const k=ss(81.0,81.3,t);return mixL(look('digital',79.9),{...LOOK.beach,cling:1},k)}                                         // neon's lens until the glass goes
  const L={...LOOK[id],cling:1};
  if(id==='beach'){const k=ss(11.5,14,t);L.bloom*=lerp(1,.42,k);L.vignette*=lerp(1,.8,k)}                                                       // side view into the sun: keep the silhouette dark
  if(id==='desk'){const k=ss(18.7,20.6,t);L.vignette*=lerp(.35,1,k);L.ca*=k;L.bloom*=lerp(.3,1,k);L.grain*=lerp(.4,1,k)}                        // flat page: barely a lens
  if(id==='craft'){const k=ss(54.5,58,t);L.ca*=1-k;L.grain*=1-.7*k}                                                                             // the oil painting is not a photograph
  return L};

const DOWN=`in vec2 vUV;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uFirst,uThr;
vec3 s(vec2 d){vec3 c=texture(uT,vUV+d*uPx).rgb;c=min(max(c,vec3(0.)),vec3(400.));if(uThr>0.){float m=max(c.r,max(c.g,c.b));float k=max(m-uThr,0.);k=min(k*k*2.+k*.0,k);c*=k/max(m,1e-4);}return c;}
float w(vec3 c){return uFirst>.5?1./(1.+.25*max(c.r,max(c.g,c.b))):1.;}
void main(){vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2)),j=s(vec2(-1,1)),k=s(vec2(1,1)),l=s(vec2(-1,-1)),m=s(vec2(1,-1));
vec3 q0=(j+k+l+m)*.25,q1=(a+b+d+e)*.25,q2=(b+c+e+f)*.25,q3=(d+e+g+h)*.25,q4=(e+f+h+i)*.25;
float w0=.5*w(q0),w1=.125*w(q1),w2=.125*w(q2),w3=.125*w(q3),w4=.125*w(q4);o=vec4((q0*w0+q1*w1+q2*w2+q3*w3+q4*w4)/(w0+w1+w2+w3+w4),1.);}`;
const UP=`in vec2 vUV;out vec4 o;uniform sampler2D uT,uD;uniform vec2 uPx;uniform float uK;
void main(){vec3 c=texture(uT,vUV).rgb*4.;for(int i=0;i<4;i++){vec2 d=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1);c+=texture(uT,vUV+d*uPx).rgb*2.;vec2 e=i==0?vec2(1,1):i==1?vec2(-1,1):i==2?vec2(1,-1):vec2(-1,-1);c+=texture(uT,vUV+e*uPx).rgb;}
o=vec4(mix(texture(uD,vUV).rgb,c/16.,uK),1.);}`;
const FIN=`#include <color>
#include <noise>
in vec2 vUV;out vec4 o;uniform sampler2D uT,uB;uniform vec2 uRes;uniform float uTone,uMix,uAdd,uExp,uVig,uCA,uGrain,uSat,uCon,uFlash,uSeed;uniform vec3 uLo,uHi;uniform vec4 uShock;uniform vec2 uShake;
vec3 T(vec2 p){return max(texture(uT,p).rgb,vec3(0.));}
void main(){float asp=uRes.x/uRes.y;vec2 uv=.5+(vUV-.5)*(1.-2.*length(uShake))+uShake;float ca=uCA;
 if(uShock.w!=0.){vec2 d=(uv-uShock.xy)*vec2(asp,1.);float r=length(d),x=(r-uShock.z)/.07,w=exp(-x*x)*uShock.w;uv-=d/max(r,1e-3)*w*vec2(1./asp,1.);ca+=abs(w)*60.;}
 vec2 d=(uv-.5)*vec2(asp,1.)/asp*2.;float r2=dot(d,d);vec3 c;
 if(ca>0.){vec2 e=(uv-.5)*r2*ca*.0042;c=vec3(T(uv+e).r,T(uv).g,T(uv-e).b);}else c=T(uv);
 vec3 b=texture(uB,uv).rgb;c=mix(c,b,uMix)+b*uAdd;c*=uExp;
 float v=1.+r2*uVig*.62;c/=v*v;c+=uFlash*(1.6-.8*r2);
 vec3 t0=clamp(c,0.,1.);c=uTone>0.?mix(t0,aces(c),uTone):t0;
 // grade, in a perceptual space so the pivot sits at mid grey
 vec3 g=sqrt(c);float l=dot(g,vec3(.3,.59,.11));g=mix(vec3(l),g,uSat);g*=mix(uLo,uHi,smoothstep(.05,.85,l));g=clamp(g,0.,1.);g=mix(g,g*g*(3.-2.*g),(uCon-1.)*2.);c=clamp(g*g,0.,1.);
 if(uGrain>0.){vec2 q=floor(gl_FragCoord.xy*min(1.,1080./uRes.y));float n=hash21(q+uSeed*vec2(17.31,9.17))+hash21(q*1.7+uSeed*vec2(3.7,31.3)+91.)-1.;float n2=vnoise(q*.55+uSeed*13.7)-.5;vec3 s=sqrt(c);float m=dot(s,vec3(.333));s+=(n*.6+n2*.8)*uGrain*.022*(.35+m*(1.-m)*2.6);c=s*s*step(0.,s);}
 o=vec4(clamp(c,0.,1.),1.);}`;

// ---- seam 17.0–18.4: the photograph freeze-dries into a drawing.  A = beach (finished), B = pencil page (finished), G = horse g-buffer from the shared side camera
const DRY=`#include <color>
#include <noise>
in vec2 vUV;out vec4 o;uniform sampler2D uA,uB,uG,uR;uniform vec2 uRes;uniform float uS,uBoil,uAsp,uFoot;uniform vec2 uC;
float L(vec2 p){return sqrt(luma(texture(uA,p).rgb));}
float stroke(vec2 p,float a,float f){float c=cos(a),s=sin(a);p=mat2(c,-s,s,c)*p;p.y+=(vnoise(p*vec2(1.7,.6)*3.)-.5)*.02;float row=floor(p.y*f);float y=fract(p.y*f)-.5;float len=vnoise(vec2(p.x*5.+row*7.31,row*3.7));return smoothstep(.5,.1,abs(y)+.22*(1.-len));}
void main(){vec2 uv=vUV,p=vec2((uv.x-.5)*uAsp,uv.y-.5);float px=1./uRes.y;
 vec3 A=texture(uA,uv).rgb,B=texture(uB,uv).rgb;
 float bo=uBoil;vec2 wob=(vec2(vnoise(p*7.+bo*3.1),vnoise(p*7.+40.+bo*1.7))-.5)*.0036;vec2 wv=uv+wob/vec2(uAsp,1.);
 vec4 g=texture(uG,wv);float hm=step(.01,texture(uG,uv).w);
 // --- when does each place turn?  0 = first (corners), 1 = last (the horse, tail to nose)
 vec2 q=p-uC;float rr=length(p*vec2(.86,1.25));float n=fbm(p*3.2+4.,4)-.5,nf=fbm(p*vec2(16.,15.)+9.,3)-.5;
 float ord=clamp(1.-rr/1.02,0.,1.)*.62+n*.34+nf*.10+.06;
 float ho=.62+.30*clamp((q.x+.62)/1.25,0.,1.)+n*.10;ord=mix(ord,ho,hm);
 float s=uS;                                                       // seconds since 17.0
 float fc=smoothstep(-.10,.16,s*1.26-.10-ord),                       // colour leaves
       fl=smoothstep(-.05,.12,s*1.36-.05-ord*1.02),                  // contours arrive, ahead of everything
       fs=smoothstep(-.06,.10,s*1.16-.16-ord),                      // tone becomes graphite on paper
       fb=smoothstep(0.,.30,s*1.02-.30-ord*.78);                     // photograph is gone, the page remains
 // --- contours of the world (from the picture) and of the horse (from its surface)
 float e=1.35*px*max(1.,uRes.y/900.);vec2 dx=vec2(e/uAsp,0.),dy=vec2(0.,e);
 float a=L(wv-dx-dy),b=L(wv-dy),c=L(wv+dx-dy),d=L(wv-dx),f=L(wv+dx),h=L(wv-dx+dy),i=L(wv+dy),j=L(wv+dx+dy);
 vec2 gr=vec2(c+2.*f+j-a-2.*d-h,h+2.*i+j-a-2.*b-c);float ew=smoothstep(.16,.62,length(gr))*(1.-.75*hm);
 vec2 ex=dx*1.5,ey=dy*1.5;vec4 g1=texture(uG,wv+ex),g2=texture(uG,wv-ex),g3=texture(uG,wv+ey),g4=texture(uG,wv-ey);
 float cov=step(.01,g1.w)+step(.01,g2.w)+step(.01,g3.w)+step(.01,g4.w);float sil=(cov>.5&&cov<3.5)?1.:0.;
 float dz=max(abs(g1.w-g2.w),abs(g3.w-g4.w));float dn=length(g1.xyz-g2.xyz)+length(g3.xyz-g4.xyz);
 float eh=max(sil,hm*max(smoothstep(.05,.13,dz),smoothstep(.75,1.5,dn)*.75));
 // the pencil runs round the horse: hind hoof, back, neck, head, chest, belly
 float an=fract(atan(q.y,-q.x)/6.2831853+.62);float run=smoothstep(0.,.10,s*2.05-.01-an*.92-n*.08);
 float tooth=.62+.55*fbm(uv*uRes/3.1,2);float press=.55+.45*vnoise(p*9.+3.);
 float line=clamp(ew*fl*press*1.0+eh*run*1.15,0.,1.)*tooth;line=clamp(line,0.,.94);
 // --- tone: bright light is left as bare paper, shade is hatched
 float l=L(uv+wob*.5/vec2(uAsp,1.));l=clamp((l-.05)/mix(.80,.40,hm),0.,1.);float dk=1.-l;vec2 hp=p*1.;
 float ha=stroke(hp,.72,120.)*smoothstep(.22,.55,dk)*.50+stroke(hp+3.,.95,128.)*smoothstep(.45,.75,dk)*.42+stroke(hp+7.,-.55,118.)*smoothstep(.62,.95,dk)*.40;
 float shade=clamp((ha+.10*smoothstep(.1,.9,dk))*tooth*mix(1.05,.82,hm),0.,.86);
 // --- layers
 vec3 grey=vec3(luma(A))*vec3(1.02,1.,.965);vec3 ph=mix(A,grey,fc);float wet=fc*(1.-fc)*4.;ph+=wet*vec3(.10,.095,.085)*(.5+nf*1.6);      // the front bleaches a little as it dries
 ph=mix(ph,sqrt(ph)*.86,fc*.45*(1.-hm*.5));
 vec3 graph=vec3(.030,.030,.035);vec3 dr=mix(B,graph,shade*(1.-fb));
 vec3 col=mix(ph,dr,fs);
 float lk=line*(1.-fb);col=mix(col,graph,lk);
 col=mix(col,B,fb);
 o=vec4(col,1.);}`;

const inScene=t=>RUN.TL.find(s=>t<s.t1)||RUN.TL[4];
const SEAM={a:17,b:18.4};
const D=RUN.director={SEAM,
 init(kit){this.progs(kit)},
 progs(kit){return this.P||(this.P={down:kit.program('dir.down',null,DOWN),up:kit.program('dir.up',null,UP),fin:kit.program('dir.fin',null,FIN),dry:kit.program('dir.dry',null,DRY)})},
 // render one scene into its own HDR target
 shoot(ctx,s,name){const{kit}=ctx,T=kit.target(name,ctx.w,ctx.h,{depth:true});ctx.out={tonemap:1,bloom:1,grain:1};ctx.enter(s);
  try{RUN.scenes[s.scene].render(ctx,T)}catch(e){RUN.err('scene '+s.scene,e);kit.bind(T,[1,0,1,1])}
  return{T,out:ctx.out,id:s.scene}},
 bloom(ctx,tex,w,h,thr){const{kit}=ctx,P=this.progs(kit),N=Math.max(4,Math.min(7,Math.floor(Math.log2(h))-3));kit.state();const d=[];let src=tex,sw=w,sh=h,cw=w,ch=h;
  for(let i=0;i<N;i++){cw=Math.max(2,Math.ceil(cw/2));ch=Math.max(2,Math.ceil(ch/2));const T=kit.target('dir.d'+i,cw,ch,{});kit.quad(P.down,{uT:src,uPx:[1/sw,1/sh],uFirst:i?0:1,uThr:i?0:thr},T);d.push(T);src=T.tex[0];sw=cw;sh=ch}
  let up=d[N-1];for(let i=N-2;i>=0;i--){const T=kit.target('dir.u'+i,d[i].w,d[i].h,{});kit.quad(P.up,{uT:up.tex[0],uD:d[i].tex[0],uPx:[1/up.w,1/up.h],uK:i?.62:.72},T);up=T}
  return up.tex[0]},
 // HDR → display-linear with lens, bloom, tonemap, grade
 finish(ctx,S,out,o={}){const{kit,t}=ctx,x=S.out,L=look(S.id,t),P=this.progs(kit),tone=clamp(+x.tonemap),m=k=>x[k]===undefined?1:x[k];
  const bk=L.bloom*m('bloom'),sc=tone>.5||L.cling>.5;const B=bk>0?this.bloom(ctx,S.T.tex[0],ctx.w,ctx.h,sc?0:(x.threshold??1)):kit.black||(kit.black=kit.dataTex(1,1,new Uint8Array([0,0,0,255])));
  kit.state();kit.quad(P.fin,{uT:S.T.tex[0],uB:B,uRes:[ctx.w,ctx.h],uTone:tone,uMix:sc?Math.min(.5,bk):0,uAdd:sc?0:bk,uExp:L.exposure*m('exposure'),uVig:L.vignette*m('vignette'),uCA:L.ca*m('ca')+(o.ca||0),
   uGrain:o.noGrain?0:L.grain*m('grain'),uSat:L.sat*m('sat'),uCon:L.con,uLo:L.lo,uHi:L.hi,uFlash:(x.flash||0)+(o.flash||0),uShock:x.shock||o.shock||[0,0,0,0],uShake:o.shake||[0,0],uSeed:Math.round(t*60)%997},out);return out},
 render(ctx,out){const{kit,t}=ctx;
  if(t>=SEAM.a&&t<SEAM.b)return this.dry(ctx,out);
  const S=this.shoot(ctx,inScene(t),'dir.hdr');this.finish(ctx,S,out,this.hit(t,S.out))},
 // the glass goes at 81.05 (DIGITAL's cue): a short flash, a ring of bent glass and a knock on the camera. Zero everywhere else.
 hit(t,x){const d=t-81.05;if(d<-.02||d>.9)return{};const k=Math.exp(-Math.max(0,d)*9),r=Math.max(0,d);
  return{flash:x.flash===undefined?.9*Math.exp(-Math.max(0,d)*16)*ss(-.02,0,d):0,shock:[.5,.5,.05+1.5*r,.05*Math.exp(-r*4.5)*ss(0,.03,d)],ca:3*k*ss(-.02,.01,d),shake:[.006*k*Math.sin(d*71),.007*k*Math.sin(d*93+1)]}},
 dry(ctx,out){const{kit,t}=ctx,P=this.progs(kit),w=ctx.w,h=ctx.h,s=t-SEAM.a;
  const FA=kit.target('dir.fa',w,h,{}),FB=kit.target('dir.fb',w,h,{});
  this.finish(ctx,this.shoot(ctx,RUN.TL[0],'dir.hdr'),FA);
  this.finish(ctx,this.shoot(ctx,RUN.TL[1],'dir.hdrB'),FB);
  const cam=kit.sideCam(ctx),y=RUN.lift(t),G=kit.gbuffer('dir.g',cam,{w,h,pose:ctx.pose,model:M.trans(0,y,0)});const c=M.proj(cam.vp,[.25,1.25+y,0]);
  kit.state();kit.quad(P.dry,{uA:FA.tex[0],uB:FB.tex[0],uG:G.tex[0],uR:G.tex[1],uRes:[w,h],uS:s,uBoil:Math.floor(t*12),uAsp:w/h,uC:[c[0]*.5*w/h,c[1]*.5]},out)},
};
})();

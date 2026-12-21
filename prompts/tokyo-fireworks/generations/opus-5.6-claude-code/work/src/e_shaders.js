// ============================================================================
//  SHADERS
// ============================================================================
const NB = 8;                        // shadowed burst lights alive at once
const G_COMMON = /* glsl */`precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DShadow;
#define TAU 6.28318530718
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
vec3 h31(float p){vec3 q=fract(vec3(p)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
vec3 hsv(float h,float s,float v){vec3 k=abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.);return v*mix(vec3(1.),clamp(k-1.,0.,1.),s);}
`;
// ---- voxel geometry -----------------------------------------------------------
const VS_GEO = inst => G_COMMON + /* glsl */`
in vec4 aPos; in vec4 aNrm; in vec4 aCol; in vec4 aLoc;
${inst ? 'in vec4 iA; in vec4 iB; in vec4 iC; in vec4 iD; uniform vec3 uPiv;' : ''}
uniform mat4 uVP; uniform float uT;
#ifndef SHADOW
out vec3 vW; out vec3 vL; out float vAO; flat out vec3 vN; flat out vec3 vC; flat out float vE; flat out int vFx; flat out float vG; flat out float vSeed;
#endif
vec3 rx(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
vec3 rz(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
void main(){
  vec3 p=aPos.xyz/64.; vec3 n=normalize(aNrm.xyz); int aw=int(aNrm.w+.5); int part=aw>>2; float fxg=aPos.w; int fx=int(mod(fxg,256.)+.5); vec3 col=aCol.rgb;
${inst ? `
  if(part==1){vec3 q=vec3(uPiv.x,uPiv.y,0.);p-=q;p=rx(p,iB.w);p+=q;n=rx(n,iB.w);}
  else if(part==2){vec3 q=vec3(-uPiv.x,uPiv.y,0.);p-=q;p=rx(p,iD.w);p+=q;n=rx(n,iD.w);}
  else if(part==3){vec3 q=vec3(0.,uPiv.z,0.);p-=q;p=rx(p,iC.w);p+=q;}
  else if(part==4){vec3 q=vec3(0.,uPiv.z,0.);p-=q;p=rx(p,-iC.w);p+=q;}
  else if(part==5){vec3 q=vec3(0.,uPiv.y+.12,0.);p-=q;p=rx(p,-.42);p+=q;n=rx(n,-.42);}
  p*=iB.x; p=rx(rz(p,iB.y),iB.z); n=rx(rz(n,iB.y),iB.z); p=ry(p,iA.w); n=ry(n,iA.w); p+=iA.xyz;
  if(fx==1){col=iC.rgb;} else if(fx==2){col=iD.rgb;}` : `
  if(part>0){float w=float(part)/15.; float a=sin(TAU*(uT*4./16.)+dot(p.xz,vec2(.11,.07)))+.6*sin(TAU*(uT*9./16.)+dot(p.xz,vec2(-.23,.31))); p.x+=w*a*.34; p.z+=w*.22*sin(TAU*uT*5./16.+p.x*.2+1.); p.y+=w*.08*sin(TAU*uT*7./16.+p.z*.3);}`}
  gl_Position=uVP*vec4(p,1.);
#ifndef SHADOW
  vW=p; vL=aLoc.xyz; vN=n; vC=col; vE=aCol.a*aCol.a*12.; vFx=fx; vG=floor(fxg/256.)/100.; vAO=float(aw&3)/3.; vSeed=${inst ? 'aLoc.w+iA.x*0.+float(gl_InstanceID)*17.' : 'aLoc.w'};
#endif
}`;
const FS_SHADOW = `precision highp float; void main(){}`;
const FS_GEO = G_COMMON + /* glsl */`
in vec3 vW; in vec3 vL; in float vAO; flat in vec3 vN; flat in vec3 vC; flat in float vE; flat in int vFx; flat in float vG; flat in float vSeed;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
uniform vec3 uCam,uFwd; uniform float uT; uniform float uClipY; uniform sampler2D uNoise; uniform vec4 uFlash; uniform vec3 uSky;
#define W(k) (TAU*uT*float(k)/16.)
vec3 L(vec3 c){return pow(c,vec3(2.2));}
vec3 pal(float x){return .55+.45*cos(TAU*(x+vec3(0.,.33,.67)));}
void main(){
  if(vW.y<uClipY) discard;
  vec3 n=normalize(vN), a=L(vC), e=vec3(0.); vec3 q=floor(vL-n*.5+.001); float r=h13(q+vSeed*.37); float gl=vG;
  vec3 fw=fwidth(vL); float fk=max(fw.x,max(fw.y,fw.z));
  a*=1.+(r-.5)*.17;                                   // every voxel is its own block
  vec3 ed=abs(fract(vL)-.5); ed*=1.-abs(vec3(n)); float g=max(ed.x,max(ed.y,ed.z)); a*=1.-.20*smoothstep(.40,.5,g)*clamp(1.4-fk*2.6,0.,1.);
  if(vFx==33){ // waterfall: vL = across, down, layer
    float u=floor(vL.x), v=vL.y, ly=vL.z; float hu=h11(u*1.7+ly*31.), sp=5.+floor(hu*4.); float y=v-uT*sp*8.; float ds=12.+4.*floor(h11(u*3.1+ly)*3.); float per=floor(sp*128./ds); float cyc=y/(sp*128.)*per; float s1=h12(vec2(u+ly*57.,mod(floor(cyc),per))), fc=fract(cyc); float body=texture(uNoise,vec2(u*.031+ly*.37,.13+ly*.2)).r, s2=texture(uNoise,vec2(u*.011+ly*.37,v*.004-uT*2./16.)).g;
    float fall=smoothstep(6.,112.,v+40.*(s2-.5)+22.*(hu-.5)); if(s1*.45+(1.-body)*.55>1.02-ly*.17*smoothstep(0.,16.,v)-fall*.92) discard;
    float w=smoothstep(.35,1.,s1)*smoothstep(0.,.25,fc)*smoothstep(1.,.45,fc)*.8+body*.42; float lip=exp(-v*.20); w=clamp(w+lip*.75,0.,1.); a=mix(vec3(.050,.105,.27),vec3(.80,.90,1.),w*w); float mx=max(uSky.r,max(uSky.g,uSky.b)); vec3 sk=mx*pow(uSky/mx,vec3(1.55)); e=a*(sk*(.62+1.05*w)+vec3(.010,.022,.070)); gl=.35; n=normalize(n+vec3((h11(u+ly*9.)-.5)*.9,.45,0.)); }
  else if(vE>0.){
    e=a*vE;
    if(vFx==3){ vec3 wq=floor((q+vSeed)/3.); float h=h13(wq), h2=h13(wq+7.); float k=.45+.95*h; if(h2>.93) k*=.7+.3*sin(W(30.+floor(h*20.))+h*40.); vec3 tint=mix(vec3(1.12,.92,.70),vec3(.80,1.,1.25),step(.68,h2)); e*=k*tint; }
    else if(vFx>=10&&vFx<16){ // big screens: moving abstract colour and shapes
      vec2 uv=(abs(n.x)>.5?vec2(vW.z,vW.y):vec2(vW.x,vW.y)); uv=floor(uv*2.)/2.; float s=float(vFx-10); vec3 c;
      if(vFx==10){ vec2 p=(uv-vec2(56.,22.))*.16; float d=length(p+vec2(.9*sin(W(1.)),.6*cos(W(2.)))); float b=fract(d*.8-uT/16.*8.); c=mix(vec3(.04,.02,.45),pal(floor(d*.8-uT/16.*8.)*.375+.1),smoothstep(.35,.45,b)); c=mix(c,vec3(1.,.9,.25),smoothstep(.62,.55,length(p-vec2(1.2*cos(W(2.)),.8*sin(W(2.)))))); }
      else if(vFx==11){ float x=uv.x*.18+uv.y*.10; float b=sin(uv.y*.55+W(3.)+2.*sin(uv.x*.3+W(1.))); c=mix(vec3(1.,.05,.35),vec3(.05,.75,1.),smoothstep(-.2,.2,b)); c=mix(c,vec3(1.,.95,.2),step(.82,fract(x+uT/16.*4.))); }
      else if(vFx==12){ vec2 p=uv*.42; vec2 id=floor(p); float k=h12(id+floor(uT*1.)); c=pal(h12(id)*.4+floor(uT*.5)*.125+.5); c*=step(.25,k)*(.4+.8*k); c+=vec3(.0,.02,.12); }
      else if(vFx==13){ float w=uv.y*.35-uT*10./16.; float b=fract(w); c=mix(vec3(.0,.55,.35),vec3(.1,1.,.75),step(.5,b)); c=mix(c,vec3(1.,.25,.65),step(.0,sin(uv.x*.6+uv.y*.35+W(4.))-.55)); }
      else if(vFx==14){ float an=atan(uv.y-17.,uv.x-44.); float b=step(0.,sin(an*8.+W(4.))); c=mix(vec3(1.,.22,.05),vec3(1.,.78,.1),b); float d=length(uv-vec2(44.,17.)); c=mix(c,vec3(.95,.98,1.),smoothstep(2.4,1.9,d)); }
      else { float b=smoothstep(.0,.1,sin(uv.y*1.1-W(6.)+sin(uv.x*.7+W(2.))*1.5)); c=mix(vec3(.25,.05,.8),vec3(.2,.7,1.),b); c=mix(c,vec3(1.),step(.93,h12(floor(uv*1.)+floor(uT*4.)))); }
      e=c*c*vE; a=vec3(.02); gl=.5; }
    else if(vFx==20){ // Skytree lattice: "Iki" pale blue rising into "Miyabi" violet, slow breathing sparkle
      float y=vW.y/156.; float m=smoothstep(-.25,.25,sin(W(1.)+y*2.2-1.2)); vec3 iki=vec3(.16,.62,1.45), miy=vec3(.66,.16,1.50); vec3 c=mix(iki,miy,clamp(m*.75+.25*smoothstep(.25,.9,y),0.,1.)); float tw=step(.965,h13(q+floor(uT*8.)))*.9; float up=.75+.55*smoothstep(.62,1.,fract(y*1.4-uT/16.*2.)); e=c*vE*(up+tw)*(.45+.55*max(a.g*1.3,.4)); }
    else if(vFx==21){ // light running round the decks
      float an=atan(vW.z+38.,vW.x-56.)/TAU; float k=fract(an-uT/16.*6.), k2=fract(-an-uT/16.*4.+.3); vec3 c=mix(vec3(.45,.75,1.2),vec3(1.,.55,1.25),.5+.5*sin(W(1.)+an*TAU)); e=c*vE*(.35+2.4*pow(k,9.)+1.5*pow(k2,14.)); }
    else if(vFx==22){ // Tokyo Tower: warm sodium lamps, hotter near the lamps
      float y=vW.y/80.; float b=.72+.40*sin(vW.y*1.7)*sin(vW.y*1.7); e=mix(vec3(1.25,.36,.04),vec3(1.35,.62,.13),smoothstep(.1,.75,y))*vE*b*(.55+.75*vC.g+.25*r)*(1.+.05*sin(W(5.)+vW.y*.2)); }
    else if(vFx==23){ // Rainbow Bridge cables: white, green, coral pink
      float ph=fract(uT/16.+vW.x*.004); vec3 c=mix(vec3(1.,1.02,1.1),vec3(.35,1.15,.55),smoothstep(.22,.34,ph)-smoothstep(.55,.67,ph)); c=mix(c,vec3(1.25,.45,.5),smoothstep(.55,.67,ph)-smoothstep(.88,1.,ph)); float run=.65+.9*pow(.5+.5*sin(vW.x*.35-W(8.)),6.); e=c*vE*run; }
    else if(vFx==24){ float k=.86+.14*sin(W(floor(9.+r*12.))+r*50.)+.05*sin(W(37.)+vSeed); e*=k; }
    else if(vFx==25){ float hs=h11(vSeed*1.3); float k=1.; if(hs>.8) k=.35+.65*step(.12,fract(uT*(8.+floor(hs*30.))/16.+hs*7.)); e*=k*(1.+.12*sin(W(6.)+hs*40.)); }
    else if(vFx==26){ e*=.7+.5*sin(W(41.)+vW.x*2.)*sin(W(29.)+vW.y*3.); }
    else if(vFx==28){ e*=.85+.3*smoothstep(40.,0.,vW.y); }
    else if(vFx==29){ e*=pow(.5+.5*sin(W(8.)+vSeed),4.)*1.8; }
    else if(vFx==30){ float an=atan(vW.y-uFlash.y,vW.x-uFlash.x)/TAU; }
  }
  a*=mix(1.,.62+.38*vAO,1.); float ao=mix(.42,1.,vAO);
  o0=vec4(sqrt(clamp(a,0.,1.)),ao); o1=vec4(n*.5+.5,gl); o2=vec4(e,1.); o3=vec4(dot(vW-uCam,uFwd),0.,0.,1.);
}`;
const VS_FS = `precision highp float; in vec3 position; out vec2 vUv; void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
// ---- the sky, shared by the main view, the river mirror and the fill light ----
const G_SKY = /* glsl */`
uniform sampler2D uNoise; uniform vec3 uSunD; uniform vec4 uBL[${NB}]; uniform vec3 uBC[${NB}]; uniform vec4 uNg; uniform vec3 uNgC;
float nfbm(vec2 p){return texture(uNoise,p).r*.55+texture(uNoise,p*2.+.37).g*.28+texture(uNoise,p*4.+.11).b*.17;}
float bil(vec2 p,float d){ float a=abs(texture(uNoise,p).r*2.-1.), b=abs(texture(uNoise,p*2.3+.31).g*2.-1.), c=abs(texture(uNoise,p*5.1+.17).b*2.-1.), e=texture(uNoise,p*.37+.6).a; return mix(.4,(1.-a)*.0+a*.62+b*.30*d+c*.16*d,1.)*(.45+1.0*e); }
vec3 skyGrad(float el,float sun){ // el: 0 at the painted horizon, about .27 at the top of the picture
  vec3 c=mix(vec3(.24,.042,.150),vec3(.115,.030,.215),smoothstep(.008,.050,el)); c=mix(c,vec3(.026,.021,.165),smoothstep(.036,.105,el)); c=mix(c,vec3(.007,.017,.110),smoothstep(.085,.21,el)); c=mix(c,vec3(.005,.012,.085),smoothstep(.24,.60,el));
  float band=exp(-max(el,0.)*max(el,0.)*2600.); c+=vec3(1.05,.28,.028)*band*(.10+1.0*sun); c+=vec3(.36,.070,.085)*exp(-max(el,0.)*34.)*(.12+.88*sun); return c; }
vec3 sky(vec3 ro,vec3 rd,float hz,float mir){
  float el=mir>.5?(asin(clamp(rd.y,-1.,1.))-.08)*.55:asin(clamp(rd.y,-1.,1.))-hz; float az=atan(rd.x,-rd.z); float sun=pow(max(dot(normalize(vec2(rd.x,rd.z)),normalize(uSunD.xz)),0.),26.);
  vec3 c=skyGrad(max(el,0.),sun);
  // burst glow scattered in the air
  vec3 gl=vec3(0.); for(int i=0;i<${NB};i++){ if(uBL[i].w<=0.) continue; vec3 d=uBL[i].xyz-ro; float l=length(d); d/=l; float an=acos(clamp(dot(d,rd),-1.,1.))*l/uBL[i].w; gl+=uBC[i]*(.0125*exp(-an*an*.7)+.0034/(1.+an*an*.8)); } 
  if(el>0.){
    // high thin streaks catching the last light and the shells
    vec2 p=vec2(az*1.6,el*13.); float s=nfbm(p*vec2(.23,.55)+vec2(uT_/16.,0.)); float s2=nfbm(p*vec2(.12,.9)+vec2(.3,.1)); float m=smoothstep(.50,.74,s*.6+s2*.5)*exp(-el*7.)*smoothstep(0.,.03,el);
    c=mix(c,skyGrad(el*.55,sun)*1.05+vec3(.010,.004,.016),m*.5); c+=gl*(1.+2.2*m);
    vec2 sp=vec2(az*190.,el*190.); vec2 id=floor(sp); float h=h12(id+91.); float st=step(.9925,h)*smoothstep(.05,.20,el)*(1.-m); vec2 f=abs(fract(sp)-.5); float tw=.55+.45*sin(TAU*uT_*floor(2.+h12(id)*7.)/16.+h12(id+3.)*40.); c+=vec3(.75,.85,1.15)*st*tw*step(max(f.x,f.y),.07+.10*h12(id+7.))*.80;
  } else {
    // a sea of cloud far below, lit by the afterglow and by every burst
    float dn=max(-el,.0008); float dist=min(150./tan(dn+.030),4200.); vec3 q=ro+vec3(rd.x,0.,rd.z)/length(rd.xz)*dist; vec2 w=.018*vec2(sin(TAU*uT_/16.),cos(TAU*uT_/16.)); vec2 u=q.xz*.00105+w;
    float hz1=smoothstep(0.,.11,dn); vec2 lx=normalize(uSunD.xz+vec2(.5,.2))*.011;
    float h0=bil(u,hz1), h1=bil(u+lx,hz1); float sh=clamp(.42+(h0-h1)*3.6,0.,1.5); float th=smoothstep(.16,.62,h0);
    float far=exp(-dn*10.); vec3 lo=mix(vec3(.007,.008,.050),vec3(.085,.022,.105),far), hi=mix(vec3(.080,.045,.290),vec3(.72,.20,.20),far*(.25+.75*sun)); vec3 cl=mix(lo,hi,mix(.45,th*(.25+.80*sh),hz1));
    vec3 bl=vec3(0.); for(int i=0;i<${NB}; i++){ if(uBL[i].w<=0.) continue; float r=length(q.xz-uBL[i].xz)/300.; bl+=uBC[i]/(1.+r*r*2.4); } if(uNg.w>0.){ float r=length(q.xz-vec2(12.,90.))/110.; bl+=uNgC*1.3/(1.+r*r); } cl+=bl*vec3(1.,.66,.95)*.030*(.10+1.25*th*sh);
    c=mix(c,cl,smoothstep(0.,.030,-el)); c+=gl*.7; }
  return c;
}`;
const FS_LIGHT = G_COMMON + /* glsl */`
in vec2 vUv; out vec4 o; uniform float uT; 
#define uT_ uT
uniform sampler2D uG0,uG1,uG2,uG3; uniform sampler3D uOcc,uLvA,uLvD; uniform sampler2DShadow uSh,uMoonSh; uniform vec3 uCam,uR00,uR10,uR01,uR11; uniform float uHz,uMir; uniform mat4 uBM[${NB}]; uniform mat4 uMoonM; uniform vec3 uGO,uGS,uLO,uLS; uniform vec3 uMoonD,uMoonC; uniform float uAmb,uShTx; uniform vec4 uBurstAmb; uniform int uTaps; uniform float uLvK;
${G_SKY}
float occ(vec3 p,float l){vec3 u=(p-uGO)/uGS; if(any(lessThan(u,vec3(0.)))||any(greaterThan(u,vec3(1.)))) return 0.; return textureLod(uOcc,u,l).r;}
vec3 ambD(vec3 d){ float sun=max(dot(d,uSunD),0.); vec3 c=mix(vec3(.115,.055,.235),vec3(.040,.070,.270),smoothstep(-.1,.8,d.y)); c=mix(c,vec3(.060,.030,.120),smoothstep(0.,-.8,d.y)); c+=vec3(.52,.15,.085)*sun*sun*sun*.8; return c; }
const vec2 PD[12]=vec2[](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
float shade(sampler2DShadow s,vec3 q,vec2 lo,vec2 hi,float rad,float rot){ float c=cos(rot),z=sin(rot),a=0.; mat2 m=mat2(c,z,-z,c); for(int i=0;i<uTaps;i++){ vec2 u=clamp(q.xy+m*PD[i]*rad,lo,hi); a+=textureLod(s,vec3(u,q.z),0.);} return a/float(uTaps); }
void main(){
  float d=texture(uG3,vUv).r; vec3 rd=mix(mix(uR00,uR10,vUv.x),mix(uR01,uR11,vUv.x),vUv.y);
  if(d<=0.){ o=vec4(sky(uCam,normalize(rd),uHz,uMir),1.); return; }
  vec3 P=uCam+rd*d, V=-normalize(rd); vec4 g0=texture(uG0,vUv), g1=texture(uG1,vUv); vec3 N=normalize(g1.xyz*2.-1.), A=g0.rgb*g0.rgb, E=texture(uG2,vUv).rgb; float ao=g0.a, gl=g1.a;
  float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  // --- directional ambient through five voxel cones ---
  vec3 t1=normalize(abs(N.y)<.9?cross(N,vec3(0.,1.,0.)):vec3(1.,0.,0.)), t2=cross(N,t1); vec3 amb=vec3(0.); float vis=0.; vec3 P1=P+N*.55;
  for(int i=0;i<5;i++){ vec3 dir=i==0?N:normalize(N*.75+(i==1?t1:i==2?-t1:i==3?t2:-t2)); float tr=1.; tr*=1.-min(1.,occ(P1+dir*1.0,0.)*.85); tr*=1.-min(1.,occ(P1+dir*2.8,1.)*.95); tr*=1.-min(1.,occ(P1+dir*6.5,2.)*1.05); tr*=1.-min(1.,occ(P1+dir*14.,3.)*1.1); float w=i==0?.28:.18; amb+=ambD(dir)*tr*w; vis+=tr*w; }
  vec3 bounce=vec3(.030,.024,.056); amb=(amb+bounce*(1.-vis))*uAmb*ao; amb+=uBurstAmb.rgb*(.34+.66*(N.y*.5+.5))*(.22+.78*vis)*ao;
  vec3 dif=amb, spc=vec3(0.);
  // --- moon ---
  { float nl=max(dot(N,uMoonD),0.); if(nl>0.){ vec4 q=uMoonM*vec4(P+N*.35,1.); vec3 u=q.xyz*.5+.5; u.z-=.0006; float s=shade(uMoonSh,u,vec2(0.),vec2(1.),1.6/4096.,ign*TAU); dif+=uMoonC*nl*s; spc+=uMoonC*s*pow(max(dot(N,normalize(uMoonD+V)),0.),40.)*gl*1.2; } }
  // --- lanterns, neon, floodlights: baked coloured light volume ---
  { vec3 u=(P+N*.72-uLO)/uLS; if(all(greaterThan(u,vec3(0.)))&&all(lessThan(u,vec3(1.)))){ vec3 li=texture(uLvA,u).rgb; vec4 dv=texture(uLvD,u); vec3 dd=dv.xyz*2.-1.; float ln=length(dd); float co=clamp(ln*1.15,0.,1.); dd/=max(ln,1e-3); float nl=mix(.62,max(dot(N,dd)*.82+.18,0.)*1.25,co); dif+=li*nl*mix(.55,1.,ao)*uLvK; spc+=li*pow(max(dot(N,normalize(dd+V)),0.),24.)*gl*.8*co*uLvK; } }
  // --- the fireworks ---
  for(int i=0;i<${NB};i++){ if(uBL[i].w<=0.) continue; vec3 l=uBL[i].xyz-P; float d2=dot(l,l), dl=sqrt(d2); l/=dl; float at=1./(1.+d2/(95.*95.)); float nl=clamp((dot(N,l)+.30)/1.30,0.,1.); 
    float s=1.; vec4 q=uBM[i]*vec4(P+N*(.3+dl*.0022),1.); if(q.w>1.){ vec3 u=q.xyz/q.w; if(all(lessThan(abs(u.xy),vec2(.995)))){ u=u*.5+.5; vec2 tl=vec2(float(i&3),float(i>>2)); vec2 uv=(u.xy+tl)*vec2(.25,.5); float e=uShTx; vec2 lo=tl*vec2(.25,.5)+e, hi=(tl+1.)*vec2(.25,.5)-e; s=shade(uSh,vec3(uv,u.z-.00012),lo,hi,uShTx*(2.2+1.2*ign),ign*TAU); } }
    vec3 c=uBC[i]*at; dif+=c*nl*s*mix(.6,1.,ao); float sp=pow(max(dot(N,normalize(l+V)),0.),mix(14.,70.,gl)); spc+=c*sp*s*gl*2.6; }
  // --- the Niagara: a long line of fire ---
  if(uNg.w>0.){ vec3 a=vec3(uNg.x,uNg.y*.62,uNg.z), b=vec3(uNg.x+uNg.w,uNg.y*.62,uNg.z); float k=clamp(dot(P-a,b-a)/dot(b-a,b-a),0.,1.); vec3 l=mix(a,b,k)-P; float d2=dot(l,l); l/=sqrt(d2); float nl=clamp((dot(N,l)+.25)/1.25,0.,1.); dif+=uNgC*nl/(1.+d2/420.)*mix(.6,1.,ao); spc+=uNgC*pow(max(dot(N,normalize(l+V)),0.),30.)*gl*1.4/(1.+d2/600.); }
  vec3 c=A*dif+spc*.22+E;
  // haze swallows the tips of the rock below
  float hz=smoothstep(-22.,-104.,P.y)*.72; vec3 hc=vec3(.045,.026,.115)+uBurstAmb.rgb*.35; c=mix(c,hc,hz);
  float far=smoothstep(560.,900.,d)*.06; c=mix(c,vec3(.09,.035,.14)+uBurstAmb.rgb*.25,far);
  o=vec4(c,1.);
}`;
// ---- small moving lights drawn as additive boxes ---------------------------------
const VS_PL = G_COMMON + `in vec3 position; in vec4 iP; in vec3 iK; uniform mat4 uVP; flat out vec4 vP; flat out vec3 vK; void main(){vP=iP;vK=iK;gl_Position=uVP*vec4(iP.xyz+position*2.*iP.w,1.);}`;
const FS_PL = G_COMMON + /* glsl */`flat in vec4 vP; flat in vec3 vK; out vec4 o; uniform sampler2D uG0,uG1,uG3; uniform vec3 uCam,uR00,uR10,uR01,uR11; uniform vec2 uRes;
void main(){ vec2 uv=gl_FragCoord.xy/uRes; float d=texture(uG3,uv).r; if(d<=0.) discard; vec3 P=uCam+mix(mix(uR00,uR10,uv.x),mix(uR01,uR11,uv.x),uv.y)*d; vec3 l=vP.xyz-P; float d2=dot(l,l),r2=vP.w*vP.w; if(d2>r2) discard; vec4 g0=texture(uG0,uv); vec3 N=normalize(texture(uG1,uv).xyz*2.-1.); float w=1.-d2/r2; w*=w; float nl=dot(N,l/sqrt(d2))*.65+.35; o=vec4(g0.rgb*g0.rgb*vK*max(nl,0.)*w/(1.+d2*.35),0.); }`;
// ---- the river ----------------------------------------------------------------
const VS_WATER = G_COMMON + `in vec3 position; uniform mat4 uVP; out vec3 vW; out vec4 vQ; void main(){vW=position;vQ=uVP*vec4(position,1.);gl_Position=vQ;}`;
const FS_WATER = G_COMMON + /* glsl */`in vec3 vW; in vec4 vQ; out vec4 o; uniform sampler2D uMirT,uNoise; uniform float uT; uniform vec3 uCam; uniform vec4 uBL[${NB}]; uniform vec3 uBC[${NB}]; uniform vec4 uNg; uniform vec3 uNgC; uniform vec4 uBurstAmb; uniform sampler3D uLvA; uniform vec3 uLO,uLS; uniform float uLvK; uniform int uWs;
#define W(k) (TAU*uT*float(k)/16.)
vec2 wave(vec2 p){ vec2 g=vec2(0.);
  #define WV(dx,dz,f,k,a) g+=vec2(dx,dz)*a*cos(dot(p,vec2(dx,dz))*f+W(k));
  WV(.31,.95,.62,-9,.50) WV(-.62,.78,.95,-11,.42) WV(.86,.50,1.35,-14,.34) WV(-.95,.30,1.9,17,.28) WV(.12,.99,2.7,-21,.30) WV(.70,-.71,3.6,24,.22)
  return g; }
void main(){
  vec2 cell=(floor(vW.xz*2.)+.5)*.5; vec2 g=wave(cell); vec2 tx=texture(uNoise,cell*.021+vec2(0.,uT/16.)).rg-.5, ty=texture(uNoise,cell*.043+vec2(uT/16.,0.)).ba-.5; g+=tx*2.4+ty*1.9; float jt=h12(cell*2.+3.);
  vec3 V=normalize(uCam-vW); float dist=length(uCam-vW); vec2 uv=vQ.xy/vQ.w*.5+.5; float sc=520./dist;
  vec3 r=vec3(0.); float ws=0.; vec2 base=uv+vec2(g.x*.0036,g.y*.0050)*sc;
  for(int i=0;i<uWs;i++){ float k=(float(i)+jt)/float(uWs)*2.-1.; vec2 of=vec2(k*k*k*.0010*(jt-.5)*4.,k*.0135)*sc; float w=exp(-k*k*2.2); vec3 s=textureLod(uMirT,clamp(base+of,vec2(.001),vec2(.999)),.6).rgb; s=s/(1.+.05*max(s.r,max(s.g,s.b))); r+=s*w; ws+=w; } r/=ws;
  vec3 N=normalize(vec3(-g.x*.10,1.,-g.y*.13)); float fr=.50+.42*pow(1.-max(dot(N,V),0.),3.); vec3 body=vec3(.010,.032,.088)+vec3(.012,.030,.040)*(.5+g.y*.3);
  vec3 li=texture(uLvA,(vW+vec3(0.,.8,0.)-uLO)/uLS).rgb*uLvK; body+=li*vec3(.05,.07,.09)+uBurstAmb.rgb*vec3(.05,.07,.10);
  if(uNg.w>0.){ float na=min(1.,uNgC.x*.45)*smoothstep(-10.,40.,vW.z), lu=dot(r,vec3(.3,.5,.2)); r=mix(r,r*vec3(1.05,.86,.62)*min(1.25,lu*1.25),na*.85); } vec3 c=mix(body,r*vec3(.95,.98,1.03)*1.08,fr);
  // glitter path of every burst: the broad lobe of a choppy surface
  for(int i=0;i<${NB};i++){ if(uBL[i].w<=0.) continue; vec3 l=normalize(uBL[i].xyz-vW), h=normalize(l+V); vec3 Nr=normalize(vec3(-g.x*.26,1.,-g.y*.30)); float s=pow(max(dot(Nr,h),0.),26.); float gls=step(.86,jt)*2.2+.22; c+=uBC[i]*s*gls*.10; }
  if(uNg.w>0.){ float x=clamp(vW.x,uNg.x,uNg.x+uNg.w); float dz=vW.z-uNg.z, dx=vW.x-x; float d=length(vec2(dx,dz)); c+=uNgC*(.035*exp(-d*.13)+.30*exp(-d*d*.16))*(.20+1.5*step(.72,h12(cell+floor(uT*20.)))); }
  float cr=smoothstep(1.35,2.3,g.y+g.x*.4); c+=(c*.9+vec3(.03,.045,.085))*cr*.55;
  o=vec4(c,1.);
}`;
// ---- sparks: every cube is a pure function of time ---------------------------------
const VS_SPARK = G_COMMON + /* glsl */`
in vec3 position; in vec3 normal; uniform mat4 uVP; uniform float uAge,uLife,uR,uSeed,uSize,uRise,uFxT; uniform vec3 uC,uC0,uC1,uC2,uFrom,uWind; uniform int uType,uStars,uTr; uniform float uClipY; uniform vec4 uNg;
flat out vec4 vCol; 
vec3 sph(float i,float n){ float y=1.-(i+.5)*2./n, r=sqrt(max(0.,1.-y*y)), a=i*2.39996323+uSeed; return vec3(cos(a)*r,y,sin(a)*r); }
vec3 rot(vec3 p){ float a=uSeed*1.7,b=uSeed*2.3; p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy; p.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*p.yz; return p; }
// drag k, terminal fall vt
vec3 fly(vec3 d,float R,float k,float vt,float a){ float e=1.-exp(-k*a); return d*R*e-vec3(0.,vt*(a-e/k),0.)+uWind*a*.35*(1.-exp(-a)); }
void main(){
  int id=gl_InstanceID, st=id/uTr, tj=id-st*uTr; float s=float(st), j=float(tj), tr=float(uTr), a=uAge; vec3 rnd=h31(s*1.37+uSeed*13.1), rj=h33(vec3(s,j,uSeed)); vec3 p=vec3(0.),c=uC0; float br=0., sz=uSize;
  if(uType==0){ // kiku: long trails, tips change colour. every 5th star forms the inner pistil
    bool pis=(st%5)==4; float R=uR*(pis?.46:1.)*(.985+.03*rnd.x); float ns=float(uStars), gi=float(st/5); vec3 d=rot(pis?sph(gi,floor(ns/5.)):sph(s-gi,ns-floor(ns/5.))); float k=2.25, L=uLife*(pis?.62:.80+.16*rnd.y); float u=j/tr; float em=tj==0?a:mix(-log(1.-u*(1.-exp(-k*L)))/k,u*L,.22)+rj.x*.03; 
    if(tj==0){ em=min(a,L); br=a<L?1.:0.; br*=1.-smoothstep(L-.35,L,a)*.6; c=pis?uC2:mix(uC0,uC1,smoothstep(.40,.62,a)); sz*=1.3-.75*smoothstep(1.1,L,a); if(a>1.5) br*=.45+.8*step(.4,h12(vec2(s,floor(a*20.)))); br*=1.25; }
    else if(a>em&&em<L){ float q=(a-em)/(.62+.45*rj.y); br=q<1.?pow(1.-q,1.35)*.80:0.; c=pis?uC2:mix(uC0,uC1,smoothstep(.55,.95,em/L)*.85); sz*=mix(.55,1.,br); }
    p=uC+fly(d,R,k,3.4,em)+(tj==0?vec3(0.):vec3((rj-.5)*1.6*(a-em))-vec3(0.,2.2*(a-em),0.)); }
  else if(uType==1){ // botan: clean points, no trails
    bool pis=(st%4)==3; float ns=float(uStars), gi=float(st/4); float R=uR*(pis?.48:1.)*(.985+.03*rnd.x), k=2.5, L=uLife*(.84+.16*rnd.y); vec3 d=rot(pis?sph(gi,floor(ns/4.)):sph(s-gi,ns-floor(ns/4.))); float em=max(a-j*.022*exp(-a*1.2),0.); br=a<L?pow(1.-j/tr,1.5):0.; br*=1.-smoothstep(L*.72,L,a)*.75; c=pis?uC2:mix(uC0,uC1,smoothstep(.38,.62,a/uLife)); if(a>L*.7) br*=.45+.75*step(.35,h12(vec2(s,floor(a*22.)))); p=uC+fly(d,R,k,3.6,em); sz*=(1.45-.5*j/tr)*(1.-.62*smoothstep(L*.45,L,a)); }
  else if(uType==2||uType==3){ // yanagi / kamuro: golden domes that weep to the water
    bool yan=uType==2; vec3 d=rot(sph(s,float(uStars))); d.y=yan?d.y*.72+.22:d.y*.92+.06; float k=yan?1.25:1.55, vt=yan?14.5:12.5, L=uLife*(.70+.18*rnd.y), R=uR*(.90+.16*rnd.x); float u=(j+rj.z*.6)/tr; float em=tj==0?min(a,L):mix(-log(1.-u*(1.-exp(-k*L)))/k,u*L,.52);
    float TL=yan?1.75:1.45; if(tj==0){ br=a<L?1.1:0.; sz*=1.15; c=mix(uC1,uC0,smoothstep(0.,.8,a)); } else if(a>em&&em<L){ float q=(a-em)/(TL*(.5+.95*rj.y)); br=q<1.?pow(1.-q,1.1):0.; float gl=h12(vec2(s*61.+j,floor(mod(floor(uFxT*18.+rj.x*18.)+.5,288.)))); br*=mix(.38,1.55,step(.55,gl)); c=mix(uC0,uC2,smoothstep(.2,1.,q)); sz*=mix(.50,.95,min(br,1.)); }
    p=uC+fly(d,R,k,vt,em); if(tj>0){ float q=a-em; p+=(rj-.5)*1.5*q-vec3(0.,(yan?3.2:2.6)*q,0.)+uWind*q*.25; } br*=1.-smoothstep(uLife*.80,uLife,a)*.8; }
  else if(uType==4){ // senrin: carriers fly out, then dozens of small flowers
    float M=float(uStars), per=tr; vec3 m=h31(s*3.11+uSeed*7.); vec3 d=normalize(m-.5)*pow(m.x*.6+.4*rnd.y,.45); vec3 q=d*uR*vec3(1.,.82,1.); float tb=.50+.30*h11(s*7.7+uSeed); vec3 o=uC+q*(1.-exp(-3.2*a))-vec3(0.,1.6*a*a*.5,0.); float b=a-tb; float hu=floor(h11(s*2.9+uSeed*3.)*6.); vec3 cc=hu<1.?vec3(1.,.16,.10):hu<2.?vec3(1.,.62,.08):hu<3.?vec3(.15,.55,1.):hu<4.?vec3(.95,.18,.75):hu<5.?vec3(.16,1.,.40):vec3(.95,.92,.75);
    if(b<0.){ br=tj<2?.35:0.; p=o; c=vec3(1.,.7,.35); sz*=.6; } else { float Rb=uR*(.17+.10*rnd.z); int ns=26; int si=tj%ns, tk=tj/ns; vec3 dd=sph(float(si),float(ns)); float bb=max(b-float(tk)*.045,0.); float L=1.15+.5*rnd.x; p=o+dd*Rb*(1.-exp(-3.8*bb))-vec3(0.,2.6*bb*bb*.6,0.); br=b<L?(1.-float(tk)*.32)*(1.-smoothstep(L*.5,L,b)*.8):0.; if(b>L*.55) br*=.35+.9*step(.4,h12(vec2(s*31.+float(si),floor(b*24.)))); c=cc; sz*=1.12-.18*float(tk); } }
  else if(uType==5){ // fan of comets from a barge: volleys sweep across the fan
    float fan=float(uStars); float vol=mod(s,4.), ix=floor(s/4.), nF=fan/4.; float off=vol*.42+(mod(vol,2.)<.5?ix:nF-1.-ix)*.055; float b=a-off; float an=(ix/(nF-1.)-.5)*1.75; vec3 d=normalize(vec3(sin(an),cos(an)*1.25,(vol-1.5)*.10)); float k=1.15,L=1.5+.25*rnd.x; float u=j/tr; float em=tj==0?min(b,L):u*L; c=mod(ix+vol,2.)<.5?uC0:uC1; if(b>0.){ if(tj==0){ br=b<L?1.5:0.; sz*=1.75; } else if(b>em){ float q=(b-em)/(.50+.4*rj.y); br=q<1.?pow(1.-q,1.4)*.85:0.; sz*=mix(.5,1.,br); c=mix(c,uC2,.35+.4*q); } } p=uFrom+fly(d,uR*(1.+.08*rnd.y),k,9.,em)+(tj==0?vec3(0.):(rj-.5)*2.6*max(b-em,0.)-vec3(0.,3.*max(b-em,0.),0.)); }
  else if(uType==6){ // the shell climbing, silver-gold tail behind it
    float u=j/tr; float em=tj==0?a:u*uRise; float f=1.-pow(1.-clamp(em/uRise,0.,1.),1.75); vec3 ax=uC-uFrom; p=uFrom+ax*f; float wb=sin(em*17.+uSeed*9.)*.55; p.x+=wb*(1.-f*.4)*f; p.z+=cos(em*17.+uSeed*9.)*.55*f; if(tj==0){ br=a<uRise?1.6:0.; sz*=1.35; c=vec3(1.,.82,.5); } else if(a>em){ float q=(a-em)/(.34+.42*rj.y); br=q<1.?pow(1.-q,1.5)*.9:0.; p+=(rj-.5)*vec3(3.4,1.,3.4)*q; p.y-=4.*q; c=mix(vec3(1.,.74,.38),vec3(1.,.42,.12),q); sz*=mix(.4,.85,br); } }
  else if(uType==7){ // Niagara: lances along the whole bridge deck, each pouring its own strand of silver-gold fire
    float fid=float(id); vec3 r1=h31(fid*.731+3.), r2=h31(fid*1.913+11.); float nz=48.; bool fine=r2.z>.90; float z0=floor(r1.x*nz), x=uNg.x+uNg.w*(z0+.5)/nz; if(fine) x+=(r2.x-.5)*1.3; float hz=h11(z0*3.7+.4), hb=h11(z0*9.1+2.); float ig=abs(x-(uNg.x+uNg.w*.5))/(uNg.w*.5)*.95+hz*.12; float P=1.15+.55*r1.y*(.6+.4*hb)+.25*hb; float ph=(uAge-ig)/P+r1.z; float cy=floor(ph), f=fract(ph); float birth=(cy-r1.z)*P+ig; vec3 r3=h33(vec3(fid,cy,5.)); float en=uLife-.6*hz;
    if(birth>=ig-.02&&birth<en&&uAge>=ig){ float q=f*P; float kd=1.5, vt=20.+4.*hb; float fall=vt*(q-(1.-exp(-kd*q))/kd)+1.2*q; float sp=q*q*(fine?1.1:.26+.22*hz); p=vec3(x+(r3.x-.5)*.20+(r3.y-.5)*1.5*sp,uNg.y-fall,uNg.z+4.6+(r2.y-.5)*.4+(r3.z-.5)*2.2*sp);
      float pulse=.55+.45*sin(p.y*.55+uFxT*(TAU*42./16.)+hz*40.); br=(.60+.80*hb)*mix(1.25,.60,f)*mix(.6,1.25,pulse); br*=.45+1.0*step(.45,h12(vec2(fid,floor(uFxT*20.)))); if(fine) br*=.55; c=mix(vec3(1.,.84,.56),mix(uC0,uC1,smoothstep(.20,.85,f)),smoothstep(.02,.40,f)); sz*=(fine?.55:.80+.55*r3.x*r3.x)*mix(1.,.80,f);
      if(p.y<.2){ float hq=h11(fid*.37+cy), over=(.2-p.y); p.y=.2+abs(sin(over*.9))*2.0*hq*exp(-over*.25); p.z+=over*.35*(hq-.2); p.x+=over*.3*(r3.x-.5); br*=.75*exp(-over*.12); } } }
  if(p.y<uClipY) br=0.;
  sz*=step(.02,br); vec3 w=p+position*sz; vCol=vec4(c*br*(.80+.20*normal.y+.12*normal.z),clamp(br*1.25-.10,0.,.88));
  gl_Position=br>.02?uVP*vec4(w,1.):vec4(2.,2.,2.,1.);
}`;
const FS_SPARK = `precision highp float; flat in vec4 vCol; uniform float uGain; out vec4 o; void main(){o=vec4(vCol.rgb*uGain,vCol.a);}`;
// ---- smoke, steam and mist: soft puffs relit by every burst ---------------------------
const VS_SMOKE = G_COMMON + /* glsl */`in vec3 position; in vec4 sA; in vec4 sB; in vec4 sC; uniform mat4 uVP; uniform vec3 uRt,uUp,uCam; uniform float uT; uniform vec4 uBL[${NB}]; uniform vec3 uBC[${NB}]; uniform vec4 uNg; uniform vec3 uNgC; uniform vec4 uBurstAmb; uniform vec3 uFwd; uniform float uClipY;
out vec2 vQ; flat out float vA; flat out vec3 vL0; flat out vec3 vLD; flat out vec3 vTop; flat out float vS; out float vDp; flat out float vSz;
// sA: origin xyz, birth ; sB: velocity xyz, life ; sC: size0,size1,alpha,kind(0 smoke,1 steam,2 mist)
void main(){ float a=mod(uT-sA.w,16.); float k=a/sB.w; vec3 c=sA.xyz+sB.xyz*a; if(sC.w<.5) c=sA.xyz+sB.xyz*a+vec3(3.2,.55,-.7)*a; float sz=mix(sC.x,sC.y,1.-exp(-2.4*k)); float al=sC.w>2.5?sC.z*sin(3.14159*k)*sin(3.14159*k):sC.z*smoothstep(0.,sC.w<.5?.09:.2,k)*pow(max(1.-k,0.),sC.w<.5?1.5:1.1); if(k>=1.||c.y+sz*.5<uClipY) al=0.;
  vec3 L=vec3(0.), D=vec3(0.); for(int i=0;i<${NB};i++){ if(uBL[i].w<=0.) continue; vec3 l=uBL[i].xyz-c; float d2=dot(l,l); vec3 e=uBC[i]/(1.+d2/2600.); L+=e; D+=normalize(l)*dot(e,vec3(.33)); } if(uNg.w>0.){ float x=clamp(c.x,uNg.x,uNg.x+uNg.w); vec3 l=vec3(x,uNg.y*.6,uNg.z)-c; vec3 e=uNgC/(1.+dot(l,l)/520.); L+=e*.8; D+=normalize(l)*dot(e,vec3(.33)); }
  vL0=L; vLD=vec3(dot(D,uRt),dot(D,uUp),-dot(D,uFwd))/max(length(D),1e-4); vTop=vec3(.034,.030,.120)+vec3(.075,.024,.026)*exp(-max(c.y,0.)*.03); if(sC.w>2.5) { vTop=vec3(.046,.026,.170); vL0*=vec3(1.,.62,.95); } if(sC.w>.5&&sC.w<1.5) vTop+=vec3(.20,.13,.08); vA=al; vS=h11(sA.x*3.1+sA.w*7.7+sA.z); float ro=vS*TAU+a*.06*(vS-.5); vec2 q=position.xy*2.; vQ=q; q=mat2(cos(ro),sin(ro),-sin(ro),cos(ro))*q; vec3 w=c+(uRt*q.x+uUp*q.y)*sz; vSz=sz; vDp=dot(w-uCam,uFwd); vS=vS+floor(vS*16.)*3.; vLD.xy=mat2(cos(ro),-sin(ro),sin(ro),cos(ro))*vLD.xy; gl_Position=al>.001?uVP*vec4(w,1.):vec4(2.,2.,2.,1.); }`;
const FS_SMOKE = G_COMMON + /* glsl */`in vec2 vQ; flat in float vA; flat in vec3 vL0; flat in vec3 vLD; flat in vec3 vTop; flat in float vS; in float vDp; flat in float vSz; out vec4 o; uniform sampler2D uNoise,uG3; uniform vec2 uRes; uniform float uSmK;
float den(vec2 q){ vec2 u=q*.115+vec2(fract(vS*.618),fract(vS*.377)); float n=texture(uNoise,u).r*.6+texture(uNoise,u*2.3+.3).g*.4; float r=length(q); return smoothstep(1.,.12,r+(.5-n)*1.05); }
void main(){ float r=length(vQ); if(r>1.) discard; float d=den(vQ); if(d<.004) discard; float sd=texture(uG3,gl_FragCoord.xy/uRes).r; float sf=sd<=0.?1.:clamp((sd-vDp)/(vSz*.45)+.25,0.,1.); vec2 e=vLD.xy*.16; float d2=den(vQ+e); float lit=clamp(.55+(d-d2)*2.3+.30*dot(vQ,vLD.xy)+.10*vLD.z,.10,1.7); vec3 c=vTop*(.75+.5*(1.-d))+vL0*lit*uSmK; float a=vA*d*sf; o=vec4(c*a,a); }`;
// ---- post ------------------------------------------------------------------------
const FS_COPY = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uA; void main(){o=texture(uA,vUv);}`;
const FS_DOWN = /* glsl */`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uFirst; 
vec3 S(vec2 d){vec3 c=texture(uA,vUv+d*uPx).rgb; if(uFirst>.5){ c=min(c,vec3(24.)); float m=max(c.r,max(c.g,c.b)); c*=smoothstep(.35,1.6,m)*.92+.08; } return c;} float K(vec3 c){return uFirst>.5?1./(1.+max(c.r,max(c.g,c.b))*.25):1.;}
void main(){ vec3 e=S(vec2(0.)); vec3 a=S(vec2(-2.,2.)),b=S(vec2(0.,2.)),c=S(vec2(2.,2.)),d=S(vec2(-2.,0.)),f=S(vec2(2.,0.)),g=S(vec2(-2.,-2.)),h=S(vec2(0.,-2.)),i=S(vec2(2.,-2.)),j=S(vec2(-1.,1.)),k=S(vec2(1.,1.)),l=S(vec2(-1.,-1.)),m=S(vec2(1.,-1.));
  vec3 g0=(j+k+l+m)*.25,g1=(a+b+d+e)*.25,g2=(b+c+e+f)*.25,g3=(d+e+g+h)*.25,g4=(e+f+h+i)*.25; float w0=K(g0)*.5,w1=K(g1)*.125,w2=K(g2)*.125,w3=K(g3)*.125,w4=K(g4)*.125; o=vec4((g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4),1.); }`;
const FS_UP = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uW; void main(){ vec3 c=texture(uA,vUv).rgb*4.; for(int i=-1;i<=1;i+=2){ c+=texture(uA,vUv+vec2(float(i),0.)*uPx).rgb*2.+texture(uA,vUv+vec2(0.,float(i))*uPx).rgb*2.; for(int j=-1;j<=1;j+=2) c+=texture(uA,vUv+vec2(float(i),float(j))*uPx).rgb; } o=vec4(c/16.*uW,1.); }`;
const FS_TONE = G_COMMON + /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D uA,uB; uniform float uExp,uBloom; uniform vec2 uRes;
float cv(float x){ x=max(x,0.); return (x*(1.36*x+.045))/(x*(1.30*x+.62)+.16); }
void main(){ vec3 c=texture(uA,vUv).rgb; vec3 b=texture(uB,vUv).rgb; c=c+b*uBloom; c*=uExp; c=max(c,vec3(0.));
  // hue-keeping filmic curve: bright sparks saturate toward their own colour, never to a white blob
  float m0=max(c.r,max(c.g,c.b)); c*=m0>1e-5?pow(m0/.20,.30)*(m0<.20?1.:1./(1.+.30*log(m0/.20))):1.; float m=max(c.r,max(c.g,c.b)); vec3 pc=vec3(cv(c.r),cv(c.g),cv(c.b)); vec3 hp=m>1e-5?c/m*cv(m):vec3(0.); vec3 r=mix(pc,hp,.74); float hot=smoothstep(2.6,14.,m); r=mix(r,vec3(cv(m)),hot*.22);
  float l=dot(r,vec3(.2126,.7152,.0722)); r=mix(vec3(l),r,1.13); r=max(r,vec3(0.)); 
  r=mix(r,r*vec3(.93,.97,1.10),(1.-smoothstep(0.,.32,l))*.6); vec2 q=vUv-.5; r*=1.-dot(q,q)*.34; r=pow(clamp(r,0.,1.),vec3(1./2.2)); r+=(h12(gl_FragCoord.xy)-.5)/255.; o=vec4(r,1.); }`;
// 4x4 Kaiser-ish resolve from the 2x supersampled frame
const FS_RESOLVE = /* glsl */`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uA; uniform vec2 uSrc; uniform float uSs; void main(){ if(uSs<1.5){ o=vec4(texture(uA,vUv).rgb,1.); return; } vec2 c=vUv*uSrc; vec3 s=vec3(0.); float w=0.; int R=int(uSs*1.5+.5); for(int y=-R;y<R;y++) for(int x=-R;x<R;x++){ vec2 p=floor(c)+vec2(float(x),float(y))+.5; vec2 d=(p-c)/uSs; float k=max(0.,1.-dot(d,d)/2.1); k*=k*k; s+=texelFetch(uA,clamp(ivec2(p),ivec2(0),ivec2(uSrc)-1),0).rgb*k; w+=k; } o=vec4(s/w,1.); }`;

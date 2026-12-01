/* =====================================================================
   One "uber" surface material (built on MeshStandardMaterial so it gets
   real lights, soft shadows and image-based reflections) with every
   texture computed procedurally in the shader, plus GPU limb animation.
   ===================================================================== */
const ANIM_GLSL = /* glsl */`
attribute vec4 aPivot;
attribute vec4 iAnim; attribute vec3 iC1; attribute vec3 iC2; attribute vec3 iC3;
mat3 rX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
mat3 rY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rZ(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
mat3 gR; mat3 gB; vec3 gOff; float gHip;
void animSetup(float tm){
  float part = floor(mod(aPivot.w+.25, 32.)), mode = floor(iAnim.z+0.5);
  float ph = iAnim.x + tm*iAnim.y; float w = sin(ph), w2 = cos(ph);
  gR = mat3(1.); gB = mat3(1.); gOff = vec3(0.); gHip = 0.45;
  if(part==9.){ gR = rX(ph); return; }
  bool lL=part==2., lR=part==3., aL=part==4.||part==7., aR=part==5.||part==6., hd=part==1.;
  if(mode==0.||mode==8.||mode==12.){
    float A = mode==8. ? .95 : .55;
    if(lL) gR=rX(w*A); if(lR) gR=rX(-w*A);
    if(aL) gR=rX(-w*A*.7); if(aR) gR=rX(w*A*.7);
    if(mode==12. && aR) gR=rX(-.55+w*.05);
    gOff.y = abs(w2)*(mode==8.?.055:.028);
    if(mode==8.) gB=rX(.2);
  } else if(mode==1.){
    if(aL) gR=rX(sin(ph*.7)*.14);
    if(aR) gR=rX(sin(ph*.9+1.)*.22 - .55*smoothstep(.6,.9,sin(ph*.23+iAnim.x)));
    if(hd) gR=rY(sin(ph*.31+iAnim.x*3.)*.55);
    gB=rZ(sin(ph*.5)*.025);
  } else if(mode==2.){
    if(lL) gR=rX(-max(w,0.)*.95); if(lR) gR=rX(-max(-w,0.)*.95);
    if(part==4.||part==7.) gR=rZ(2.25+.55*sin(ph*2.))*rX(-.35*w2);
    if(part==5.||part==6.) gR=rZ(-2.25-.55*sin(ph*2.+1.7))*rX(.35*w2);
    gOff.y = abs(w)*.1; gB = rY(sin(ph*.5)*.55)*rX(.12*sin(ph*2.))*rZ(w*.14);
  } else if(mode==3.){
    if(lL||lR) gR=rX(-1.5); if(aL||aR) gR=rX(-.55+sin(ph*.6+part)*.1);
    if(hd) gR=rY(sin(ph*.4+iAnim.x)*.45);
    gOff.y=-.36;
  } else if(mode==4.){
    if(lL||lR) gR=rX(-1.5); if(aL) gR=rX(-1.05+.5*sin(ph*2.)); if(aR) gR=rX(-1.05-.5*sin(ph*2.));
    if(hd) gR=rX(.18*sin(ph));
    gOff.y=-.36; gB=rX(.08*sin(ph*2.));
  } else if(mode==5.){
    if(aR) gR=rX(-1.45+.85*w); if(aL) gR=rX(-.85);
    gB=rX(.22+.1*w);
  } else if(mode==6.){
    if(aR) gR=rX(-1.85+sin(ph*.8)*.06); if(aL) gR=rX(-1.65);
    if(hd) gR=rX(-.15);
  } else if(mode==7.){
    if(lL) gR=rZ(.42)*rX(-.85); if(lR) gR=rZ(-.42)*rX(-.85);
    if(aL||aR) gR=rX(-.8);
    gOff.y=abs(w)*.06;
  } else if(mode==9.){
    if(aR) gR=rX(-2.35+.15*w); if(hd) gR=rX(-.4); if(aL) gR=rX(.1*w2);
  } else if(mode==10.){
    if(lL||lR) gR=rX(-1.25); if(aL||aR) gR=rX(-1.0+.3*sin(ph*3.+part*1.7));
    if(hd) gR=rX(.3); gOff.y=-.27; gB=rX(.3);
  } else if(mode==11.){
    if(aR) gR=rZ(-2.55+.4*sin(ph*3.)); if(hd) gR=rY(.3*w2);
  } else if(mode==30.){
    if(part==4.) gR=rZ(sin(ph)*.75+.12); if(part==5.) gR=rZ(-sin(ph)*.75-.12);
  } else if(mode>=20.){
    /* quadrupeds: 2 front-left, 3 front-right, 4 back-left, 5 back-right, 1 head, 6 tail, 8 trunk */
    if(mode==20.){
      if(part==2.||part==5.) gR=rX(w*.42); if(part==3.||part==4.) gR=rX(-w*.42);
      if(hd||part==8.) gR=rX(sin(ph*2.)*.05); gOff.y=abs(w2)*.02;
    } else if(mode==21.){
      if(hd) gR=rX(.85+sin(ph*.6)*.12);
    } else if(mode==22.){
      if(hd) gR=rY(sin(ph*.35)*.5)*rX(sin(ph*.55)*.15);
    } else {
      if(part==2.||part==3.) gR=rX(w*.85+(part==3.?.2:0.)); if(part==4.||part==5.) gR=rX(-w*.8+(part==5.?.18:0.));
      if(hd) gR=rX(.12*w2); gOff.y=abs(w)*.12; gB=rX(.07*w2); gHip=.6;
    }
    if(part==6.) gR=rZ(sin(ph*1.7+1.)*.35)*rX(.1);
    if(part==8.) gR=rX(sin(ph*.55)*.28)*rZ(sin(ph*.37)*.12);
  }
}
`;

const SURF_GLSL = /* glsl */`
uniform float uTime, uWinLit, uWinGain, uEmitGain, uPulse;
uniform vec3 uWinCol, uWinCol2, uAccent;
varying float vMat, vEmit; varying vec2 vUVa; varying vec3 vObj; varying vec3 vObjN; varying float vInst;
${GLSL_NOISE}
float lineAA(float x, float w){ float fw=fwidth(x)*1.1+1e-5; float d=abs(fract(x+.5)-.5); return 1.-smoothstep(w-fw, w+fw, d); }
float aaFade(vec2 p){ vec2 f=fwidth(p); return 1.-smoothstep(.28,.85,max(f.x,f.y)); }
float rectAA(vec2 f, vec2 lo, vec2 hi, vec2 fw){ vec2 a=smoothstep(lo-fw, lo+fw, f)*(1.-smoothstep(hi-fw, hi+fw, f)); return a.x*a.y; }
float gRough, gMetal, gHeight, gBump; vec3 gEmis;
void surface(inout vec3 alb){
  float id = floor(vMat+0.5);
  vec2 uv = vUVa; vec3 p = vObj;
  gRough=.84; gMetal=0.; gHeight=0.; gBump=0.; gEmis=vec3(0.);
  if(id==0.){ alb*=.93+.14*vn3(p*2.3); }
  else if(id==1.){
    vec2 q=uv/vec2(.34,.17); q.x+=.5*mod(floor(q.y),2.); vec2 c=floor(q);
    float f=aaFade(q); float mort=max(lineAA(q.y,.09), lineAA(q.x,.045));
    vec3 br=alb*(.72+.55*h21(c))*(.9+.2*vn(uv*7.));
    alb=mix(alb*.97, mix(br, vec3(.42,.37,.30)*(.6+alb.r), mort), f);
    alb*=.8+.35*vn(uv*.45+3.); gHeight=(1.-mort)*f; gBump=.02; gRough=.92;
  } else if(id==2.){
    vec2 q=uv/vec2(.85,.42); float row=floor(q.y); q.x+=h11(row*7.31); vec2 c=floor(q);
    float f=aaFade(q); float mort=max(lineAA(q.y,.055), lineAA(q.x,.03));
    vec3 s=alb*(.74+.46*h21(c+3.))*(.82+.36*fbm2l(uv*3.));
    alb=mix(alb, mix(s, alb*.5, mort), f); alb*=.85+.3*vn(uv*.37);
    gHeight=((1.-mort)+.5*vn(uv*6.))*f; gBump=.03; gRough=.93;
  } else if(id==3.){
    vec2 q=uv/vec2(.28,.24); float row=floor(q.y); q.x+=.5*mod(row,2.); vec2 c=floor(q); vec2 fr=fract(q);
    float f=aaFade(q); float sc=fr.y+ .22*pow(abs(fr.x-.5)*2.,2.);
    vec3 t=alb*(.72+.5*h21(c))*(.62+.55*smoothstep(0.,.75,sc))*(1.-.35*lineAA(q.x,.05));
    alb=mix(alb*.92, t, f); gHeight=(1.-fr.y)*f; gBump=.035; gRough=.68;
  } else if(id==4.){
    float s1=vn(uv*vec2(19.,2.6)), s2=vn(uv*vec2(41.,5.5)+7.);
    float f=aaFade(uv*14.); float lay=fract(uv.y*1.9+.18*vn(uv*vec2(3.,.5)));
    alb*=mix(1., (.52+.62*s1+.34*s2)*(.7+.42*smoothstep(0.,.55,lay)), .35+.65*f);
    alb*=.8+.4*vn(uv*.8+11.); gHeight=(s1+lay)*f; gBump=.045; gRough=1.;
  } else if(id==5.){
    float pl=floor(uv.x/.2); float f=aaFade(uv/.2);
    float gr=vn(vec2(uv.x*17.+pl*3.1, uv.y*1.8+pl*11.));
    alb*=mix(1., (.72+.5*gr)*(.8+.35*h11(pl))*(1.-.5*lineAA(uv.x/.2,.05)), f); gHeight=gr*f; gBump=.012; gRough=.88;
  } else if(id==6.){
    /* modern curtain wall: mullions, tinted reflective panes, lit offices */
    vec2 cell=vec2(.62,.9); vec2 q=uv/cell; vec2 c=floor(q), fr=fract(q);
    float f=aaFade(q); vec2 fw=fwidth(q)+1e-4;
    float pane=rectAA(fr, vec2(.07,.14), vec2(.93,.94), fw);
    float seed=h21(c+vInst*37.+floor(vObjN.x*7.+vObjN.z*13.)*.0);
    float zone=h21(floor(c/vec2(5.,1.))+3.7+vInst*9.);
    float lit=step(seed*.72+zone*.28, uWinLit);
    vec3 frame=mix(vec3(.36,.38,.40), alb*1.5+.08, .35);
    vec3 glass=alb*(.55+.18*h21(c*1.7))*(.9+.2*vn(uv*.15));
    alb=mix(mix(frame, glass, .82), mix(frame, glass, pane), f);
    gMetal=mix(.7, mix(.35,.86,pane), f); gRough=mix(.18, mix(.5,.07,pane), f);
    vec3 wc=mix(uWinCol, uWinCol2, step(.62,h21(c*3.1+1.3)));
    float inner=(.55+.45*smoothstep(.95,.2,fr.y))*(.7+.5*h21(c+9.));
    gEmis += wc*uWinGain*mix(uWinLit*.42, lit*pane*inner, f);
    gHeight=pane*f; gBump=.006;
  } else if(id==7.){
    vec2 q=uv/vec2(.17,.23); float f=aaFade(q);
    float mu=max(lineAA(q.x,.07),lineAA(q.y,.06))*f;
    alb=vec3(.035,.045,.06); gRough=.14; gMetal=.4;
    float fl=1.+.06*sin(uTime*7.+h31(floor(p*1.7))*40.)*vn(vec2(uTime*3.,p.x));
    gEmis += uWinCol*max(vEmit,0.)*uWinGain*(1.-mu*.85)*(.75+.5*vn3(p*3.1))*fl;
  } else if(id==8.){ alb*=.85+.3*vn3(p*3.); gMetal=.82; gRough=.38+.18*vn3(p*5.); }
  else if(id==9.){
    float a=fbm2l(p.xz*.19), b=vn(p.xz*2.7), c=vn(p.xz*11.);
    float f=aaFade(p.xz*6.);
    alb*=(.62+.75*a)*(1.+(b-.5)*.35)*mix(1.,.72+.56*c,f);
    alb=mix(alb, alb*vec3(1.35,1.12,.62), smoothstep(.5,.72,vn(p.xz*.43+9.))*.55);
    gHeight=(c*f+b)*.5; gBump=.05; gRough=.97;
  } else if(id==10.){
    vec2 q=p.xz/.3; q+=vec2(vn(q*.9),vn(q*.9+17.))*.55; q.x+=.5*mod(floor(q.y),2.); vec2 c=floor(q); vec2 fr=fract(q)-.5-(h22(c)-.5)*.22;
    float d=length(max(abs(fr)-.2,0.));
    float f=aaFade(q); float gap=1.-smoothstep(.17,.3,d);
    alb*=mix(1., (.55+.7*h21(c))*(.45+.55*gap), f); gHeight=gap*(1.-dot(fr,fr))*f; gBump=.045; gRough=.86;
  } else if(id==11.){ float f=aaFade(p.xz*9.); alb*=(.85+.3*vn(p.xz*.7))*mix(1.,.82+.36*vn(p.xz*13.),f); gRough=.82; }
  else if(id==12.){
    float warp=fbm3(p*.23)*2.6; float band=vn(vec2(p.y*1.35+warp, 2.));
    float f=fbm3(p*1.25); float pit=vn3(p*4.3+warp); float big=vn3(p*.46+3.);
    alb*=(.74+.38*band)*(.66+.66*f)*(.86+.28*big)*(.93+.14*pit);
    gHeight=f*1.4+band*.35+pit*.18*aaFade(p.xz*4.); gBump=.14; gRough=.96;
  } else if(id==13.){
    vec2 q=uv/.62+vec2(vn(uv*1.3),vn(uv*1.3+9.))*.75; q.x+=.45*mod(floor(q.y),2.); vec2 c=floor(q); vec2 fr=abs(fract(q)-.5);
    float seam=smoothstep(.43,.49,max(fr.x,fr.y)); float stitch=seam*step(.5,fract((q.x+q.y)*7.));
    float f=aaFade(q*3.);
    alb*=(.68+.6*h21(c))*(.78+.44*vn(uv*9.));
    alb=mix(alb, mix(alb*.42, vec3(.5,.38,.24), stitch*.8), seam*f);
    gHeight=(1.-seam)*f+vn(uv*14.)*.25; gBump=.02; gRough=.95;
  } else if(id==14.){
    /* living crystal: pearl surface, faceted light veins */
    float band=lineAA(p.y*.72+.35*vn3(p*.22), .035);
    float vein=lineAA(vn3(p*.34)*4.5,.025);
    float flow=.5+.5*sin(p.y*1.1-uTime*3.2+h21(floor(p.xz*.12))*6.28);
    vec2 q=vec2(atan(vObjN.x,vObjN.z)*5.5, p.y*1.55); float lit=step(h21(floor(q)+floor(p.xz*.2)),.2)*rectAA(fract(q),vec2(.12,.28),vec2(.88,.72),fwidth(q)+1e-4)*aaFade(q);
    gMetal=.68; gRough=.1+.12*vn3(p*1.4);
    float facet=vn3(floor(p*vec3(1.1,.55,1.1))*7.3);
    alb*=(.62+.34*vn3(p*.8))*(.74+.52*facet);
    gEmis += uAccent*(band*(.14+1.15*pow(flow,4.))+vein*.16)*max(vEmit,0.) + mix(uWinCol,uWinCol2,step(.55,h21(floor(q)+7.)))*lit*1.9*max(vEmit,0.);
  } else if(id==15.){
    float e=vEmit; if(e<0.){ e=-e*(.72+.28*vn(vec2(uTime*9.+p.x*3.1, p.z*2.7))); }
    gEmis += alb*e*uEmitGain; alb*=.12; gRough=.5;
  } else if(id==16.){
    vec2 q=uv/vec2(1.35,.9); float f=aaFade(q); float seam=max(lineAA(q.x,.012),lineAA(q.y,.016))*f;
    alb*=(.92+.12*h21(floor(q)))*(1.-.35*seam); gMetal=.35; gRough=.24;
    float strip=lineAA(p.y*.9,.03)*step(.55,h21(vec2(floor(p.y*.9+.5),floor((p.x+p.z)*.2))));
    gEmis += uAccent*strip*max(vEmit,0.)*1.4;
  } else if(id==17.){
    float a=vn3(p*5.2), b=vn3(p*13.); float f=aaFade(p.xz*8.);
    alb*=mix(1., (.55+.9*a)*(.78+.44*b), f); gHeight=(a+b*.5)*f; gBump=.09; gRough=.95;
    gEmis += alb*.035;
  } else if(id==18.){ alb*=.92+.12*vn3(p*2.); gRough=.62; gHeight=fbm3(p*1.7); gBump=.05; }
  else if(id==19.){ float f=aaFade(p.xz*7.); alb*=(.7+.58*fbm2l(p.xz*.55))*mix(1.,.78+.44*vn(p.xz*9.),f); gHeight=vn(p.xz*5.)*f; gBump=.03; gRough=.98; }
  else if(id==20.){
    float v=fbm3(p*.8); float vein=1.-smoothstep(.0,.06,abs(vn3(p*1.1+v*2.4)-.5));
    alb*=(.92+.14*v)*(1.-.22*vein); gRough=.28; gMetal=.08;
  } else if(id==21.){ alb*=.82+.34*fbm3(p*3.4); gMetal=1.; gRough=.24+.22*vn3(p*6.); }
  else if(id==22.){
    /* future ground: dark ceramic plates with light travelling along traces */
    vec2 q=p.xz/2.4; vec2 c=floor(q); float f=aaFade(q*2.);
    float seam=max(lineAA(q.x,.012),lineAA(q.y,.012));
    alb*=(.75+.4*h21(c))*(1.-.4*seam*f);
    float r=length(p.xz-vec2(-10.,-18.)); float ring=lineAA(r/7.5,.008);
    float hx=lineAA(q.y*2.+.5,.025)*step(.72,h21(vec2(floor(q.y*2.+1.),floor(q.x*.5))));
    float hz=lineAA(q.x*2.+.5,.025)*step(.72,h21(vec2(floor(q.x*2.+1.),floor(q.y*.5)+31.)));
    float tr=max(hx,hz);
    float pul=pow(.5+.5*sin(r*.55-uTime*5.),10.);
    float pul2=pow(fract(-(q.x+q.y)*.35+uTime*.7+h21(c)),6.);
    gEmis += uAccent*(ring*(.25+2.4*pul)+tr*(.12+1.7*pul2))*mix(.35,1.,f)*max(vEmit,0.) + uAccent*pul*.035*max(vEmit,0.);
    gRough=.34; gMetal=.45;
  } else if(id==23.){
    float q=uv.x/.55; float f=aaFade(vec2(q)); float fur=.5+.5*cos(q*6.28318);
    alb*=mix(1., .62+.62*fur, f)*(.8+.4*fbm2l(p.xz*.7))*mix(1.,.8+.4*vn(p.xz*8.),f); gHeight=fur*f; gBump=.07; gRough=.97;
  } else if(id==24.){ gRough=.26; gMetal=.42; alb*=.96+.08*vn3(p*4.); }
  else if(id==25.){ gRough=.055; gMetal=.92; }
  else if(id==26.){
    vec2 q=uv/vec2(.74,.95); vec2 c=floor(q), fr=fract(q); float f=aaFade(q); vec2 fw=fwidth(q)+1e-4;
    float win=rectAA(fr, vec2(.2,.2), vec2(.8,.82), fw)*step(abs(vObjN.y),.5);
    float frm=rectAA(fr, vec2(.15,.15), vec2(.85,.87), fw)*step(abs(vObjN.y),.5)-win;
    float lit=step(h21(c+vInst*53.), uWinLit);
    vec3 wall=alb*(.9+.18*vn(uv*2.2))*(1.-.14*lineAA(q.y,.035));
    vec3 col=mix(wall, wall*1.35+.03, clamp(frm,0.,1.)); col=mix(col, vec3(.045,.065,.09), win);
    alb=mix(mix(wall,vec3(.05,.06,.08),.28), col, f);
    gRough=mix(.7, mix(.86,.09,win), f); gMetal=mix(.12,win*.7,f);
    vec3 wc=mix(uWinCol,uWinCol2,step(.7,h21(c*2.3+4.)));
    gEmis += wc*uWinGain*mix(uWinLit*.2*step(abs(vObjN.y),.5), win*lit*(.5+.7*h21(c+2.))*(.6+.4*smoothstep(.8,.25,fr.y)), f);
    gHeight=(1.-win)*f; gBump=.02;
  } else if(id==27.){
    /* industrial brick with tall round-headed windows */
    vec2 q=uv/vec2(.30,.145); q.x+=.5*mod(floor(q.y),2.); float bf=aaFade(q); float mort=max(lineAA(q.y,.09),lineAA(q.x,.05));
    vec3 br=alb*(.72+.55*h21(floor(q)));
    vec3 wall=mix(alb*.96, mix(br, vec3(.34,.29,.23), mort), bf)*(.62+.55*fbm2l(uv*.35));
    vec2 w=uv/vec2(1.05,1.55); vec2 c=floor(w), fr=fract(w); float f=aaFade(w); vec2 fw=fwidth(w)+1e-4;
    vec2 d=vec2((fr.x-.5)*1.05, (fr.y-.62)*1.55);
    float body=rectAA(fr, vec2(.26,.18), vec2(.74,.62), fw);
    float head=(1.-smoothstep(.25-.02,.25+.02,length(d)))*step(.62,fr.y);
    float win=clamp(body+head,0.,1.)*step(abs(vObjN.y),.5);
    float sill=rectAA(fr, vec2(.22,.12), vec2(.78,.18), fw)*step(abs(vObjN.y),.5);
    float arc=(smoothstep(.25,.26,length(d))-smoothstep(.33,.34,length(d)))*step(.62,fr.y)*step(abs(vObjN.y),.5);
    float bars=max(lineAA(w.x*6.3,.05),lineAA(w.y*7.,.05));
    float lit=step(h21(c+vInst*31.), uWinLit);
    vec3 col=mix(wall, vec3(.42,.36,.27), clamp(sill+arc,0.,1.));
    col=mix(col, mix(vec3(.05,.055,.06), vec3(.02), bars), win);
    alb=mix(wall*.8, col, f); gRough=mix(.9, mix(.92,.2,win), f); gMetal=win*.25*f;
    gEmis += uWinCol*uWinGain*mix(uWinLit*.14, win*lit*(1.-bars*.8)*(.4+.8*h21(c+5.)), f);
    gHeight=(1.-win)*(1.-mort*.4)*max(f,bf); gBump=.025;
  } else if(id==28.){ gRough=.07; gMetal=.12; }
  else if(id==29.){
    vec2 q=uv/vec2(.28,.42); float f=aaFade(q); float ln=max(lineAA(q.x,.05),lineAA(q.y,.035))*f;
    alb=mix(alb, vec3(.42,.46,.52), ln); gMetal=.72; gRough=mix(.12,.4,ln);
  } else if(id==30.){
    float s=vn3(vec3(p.x*13.,p.y*3.6,p.z*13.)); float f=aaFade(p.xz*9.);
    alb*=mix(1., .55+.95*s, f); gHeight=s*f; gBump=.05; gRough=1.;
  } else if(id==31.){ float f=aaFade(uv*14.); alb*=(.9+.16*vn(uv*2.))*mix(1.,.9+.2*vn(uv*vec2(30.,14.)),f); gRough=.93; }
  if(id!=15. && id!=7. && id!=14. && vEmit>0.) gEmis += alb*vEmit*uEmitGain;
}
vec3 bumpNormal(vec3 vp, vec3 N, float h, float sc){
  vec3 dx=dFdx(vp), dy=dFdy(vp); float hx=dFdx(h)*sc, hy=dFdy(h)*sc;
  vec3 r1=cross(dy,N), r2=cross(N,dx); float det=dot(dx,r1);
  vec3 g=sign(det)*(hx*r1+hy*r2);
  return normalize(abs(det)*N-g);
}
float waveH(vec2 p, float t){
  return vn(p*.55+vec2(t*.55,t*.31))*.55 + vn(p*1.35-vec2(t*.43,-t*.72))*.28 + vn(p*3.3+vec2(-t*.9,t*.8))*.11;
}
`;

function makeUniforms(over = {}) {
  return {
    uTime: { value: 0 }, uWinLit: { value: 0.3 }, uWinGain: { value: 2.2 }, uEmitGain: { value: 1 }, uPulse: { value: 0 },
    uWinCol: { value: new THREE.Color(0xffb866) }, uWinCol2: { value: new THREE.Color(0xffe3b0) },
    uAccent: { value: new THREE.Color(0x49e8ff) }, uWave: { value: 0.35 }, uClipY: { value: 1e5 }, ...over
  };
}

function patchVertex(shader, o) {
  let vs = shader.vertexShader;
  vs = vs.replace('#include <common>', `#include <common>
attribute vec4 aData;
#define aUV aData.xy
#define aMat aData.z
#define aEmit aData.w
varying float vMat; varying float vEmit; varying vec2 vUVa; varying vec3 vObj; varying vec3 vObjN; varying float vInst;
uniform float uTime;
${o.anim ? ANIM_GLSL : ''}`);
  vs = vs.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
${o.anim ? 'animSetup(uTime); objectNormal = gB*(gR*objectNormal);' : ''}`);
  vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>
${o.anim ? `{ ${o.depthOnly ? 'animSetup(uTime);' : ''} vec3 q = gR*(transformed-aPivot.xyz)+aPivot.xyz; q = gB*(q-vec3(0.,gHip,0.))+vec3(0.,gHip,0.); transformed = q+gOff; }` : ''}
vec3 ipos = vec3(0.);
#ifdef USE_INSTANCING
  ipos = vec3(instanceMatrix[3]);
#endif
${o.wind ? `{ float k=max(position.y-.25,0.)*.045; float ph=uTime*1.35+ipos.x*.31+ipos.z*.23;
  transformed.x += (sin(ph)+.4*sin(ph*2.7+position.y*3.))*k; transformed.z += cos(ph*.83)*k*.7; }` : ''}
${o.cloth ? `if(aMat>30.5){ float d=aUV.x; float ph=d*4.2-uTime*7.5+ipos.x+ipos.z+modelMatrix[3].x; transformed.z += sin(ph)*d*.13; transformed.x += cos(ph*.7)*d*.03; transformed.y += sin(ph*.8+1.)*d*.05; }` : ''}
`);
  if (!o.depthOnly) {
    vs = vs.replace('#include <fog_vertex>', `#include <fog_vertex>
vMat=aMat; vEmit=aEmit; vUVa=aUV; vInst=fract(sin(dot(ipos.xz,vec2(12.9898,78.233))+ipos.y*3.1)*43758.5453);
vObj = ${o.anim || o.localTex ? 'position' : '(modelMatrix*vec4(position,1.)).xyz'};
vObjN = normal;
${o.anim ? '{ float sl=floor((aPivot.w+.25)/32.); if(sl>.5){ vColor.rgb = color * (sl<1.5 ? iC1 : (sl<2.5 ? iC2 : iC3)); } }' : ''}`);
  }
  shader.vertexShader = vs;
}

/* standard lit surface; U is the owning world's uniform block */
function uberMat(U, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: o.side ?? THREE.FrontSide });
  m.envMapIntensity = o.env ?? 1;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    patchVertex(shader, o);
    let fs = shader.fragmentShader;
    fs = fs.replace('#include <common>', `#include <common>
${SURF_GLSL}
uniform float uWave;
uniform float uClipY;`);
    fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
${o.clip ? 'if(vObj.y>uClipY) discard;' : ''}
surface(diffuseColor.rgb);
${o.clip ? 'gEmis += uAccent*(exp(-(uClipY-vObj.y)*3.4)*2.6 + exp(-(uClipY-vObj.y)*.7)*.28*step(.5,fract(vObj.y*5.)));' : ''}`);
    fs = fs.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;');
    fs = fs.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;');
    fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(floor(vMat+.5)==28.){
  vec2 wp=vObj.xz; float e=.09;
  float h0=waveH(wp,uTime), hx=waveH(wp+vec2(e,0.),uTime), hz=waveH(wp+vec2(0.,e),uTime);
  float fa=uWave*(1.-smoothstep(.25,1.6,length(fwidth(wp))));
  vec3 nw=normalize(vec3(-(hx-h0)/e*fa, 1., -(hz-h0)/e*fa));
  normal=normalize((viewMatrix*vec4(nw,0.)).xyz);
} else if(gBump>0.){
  normal=bumpNormal(-vViewPosition, normal, gHeight, gBump);
}`);
    fs = fs.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if(floor(vMat+.5)==14.){
  float ndv=clamp(dot(normal, normalize(vViewPosition)),0.,1.);
  vec3 irid=.5+.5*cos(6.28318*(vec3(0.,.33,.67)+ndv*.85+vObj.y*.025));
  gEmis += (uAccent*.42+irid*.3)*pow(1.-ndv,3.)*max(vEmit,0.)*.62 + diffuseColor.rgb*.018*max(vEmit,0.);
}
totalEmissiveRadiance += gEmis;`);
    shader.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => `uber-${o.anim ? 1 : 0}${o.wind ? 1 : 0}${o.cloth ? 1 : 0}${o.localTex ? 1 : 0}${o.clip ? 1 : 0}`;
  return m;
}

/* matching shadow-pass materials so animated limbs cast animated shadows */
function shadowMats(U, o) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  const dist = new THREE.MeshDistanceMaterial();
  for (const m of [d, dist]) {
    m.onBeforeCompile = (shader) => { shader.uniforms.uTime = U.uTime; patchVertex(shader, { ...o, depthOnly: true }); };
    m.customProgramCacheKey = () => `sh-${o.anim ? 1 : 0}${o.wind ? 1 : 0}${o.cloth ? 1 : 0}`;
  }
  return { depth: d, dist };
}

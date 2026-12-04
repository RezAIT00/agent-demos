// ===================================================================================
// 09d GLSL — analytic GPU particles, canopy glass, heat haze, post (bloom, DOF, grade)
// ===================================================================================
// particle instance: aIPos(origin.xyz,t0) aIRot(vel.xyz, -) aIScl(size,life,type,seed) aIExtra(floorY, drag, bright, extra)
const VS_PART = `
layout(location=0) in vec3 aPos;
layout(location=6) in vec4 aIPos; layout(location=7) in vec4 aIRot; layout(location=8) in vec4 aIScl; layout(location=9) in vec4 aIExtra;
${GLSL_COMMON}
${GLSL_SHADOW}
${GLSL_LIGHTS}
uniform mat4 uViewProj, uView; uniform vec3 uCamPos, uCamRight, uCamUp; uniform float uTime, uSunI, uShutter; uniform vec3 uSunDir, uSunCol, uAmb; uniform int uPass;
uniform vec3 uWind;
out vec2 vQ; out vec4 vCol; out float vVD; flat out int vType; out float vSeed; out vec2 vStretch;
const float G=9.81;
vec3 ballistic(vec3 o, vec3 v, float t, float floorY, float rest, out vec3 vel){
  // gravity + one bounce
  float a=-0.5*G, b=v.y, c=o.y-floorY; float disc=b*b-4.0*a*c; float th=disc>0.0?(-b-sqrt(disc))/(2.0*a):1e9; if(th<0.0) th=1e9;
  if(t<th){ vel=v+vec3(0,-G*t,0); return o+v*t+vec3(0,-0.5*G*t*t,0); }
  vec3 ph=o+v*th+vec3(0,-0.5*G*th*th,0); vec3 vh=v+vec3(0,-G*th,0); vh=vec3(vh.x*0.45,-vh.y*rest,vh.z*0.45); float t2=t-th;
  float th2=2.0*vh.y/G; if(t2>th2){ vel=vec3(0); return ph+vec3(vh.x,0,vh.z)*th2; }
  vel=vh+vec3(0,-G*t2,0); return ph+vh*t2+vec3(0,-0.5*G*t2*t2,0);
}
void main(){
  int type=int(aIScl.z+0.5); vType=type; vSeed=aIScl.w; float age=uTime-aIPos.w; float life=aIScl.y; vQ=aPos.xy; vStretch=vec2(1);
  bool hazePass=uPass==1; if(hazePass!=(type==7)){ gl_Position=vec4(2,2,2,1); return; }
  if(age<0.0 || age>life){ gl_Position=vec4(2,2,2,1); return; }
  float u=age/life; vec3 o=aIPos.xyz; vec3 v=aIRot.xyz; float size=aIScl.x; vec3 p; vec3 vel=vec3(0); float alpha=1.0; vec3 emis=vec3(0); vec3 alb=vec3(0.5);
  float h1=hash11(aIScl.w*13.1), h2=hash11(aIScl.w*7.7+1.0), h3=hash11(aIScl.w*3.3+2.0);
  if(type==1){ // spark
    p=ballistic(o,v,age,aIExtra.x,0.3,vel); float temp=exp(-age*aIExtra.y)*aIExtra.z; emis=vec3(1.0,0.45,0.12)*temp*14.0+vec3(1.0,0.9,0.6)*pow(temp,3.0)*20.0; alpha=0.0; size*=(0.7+0.3*temp);
  } else if(type==3){ // gravel / chips
    p=ballistic(o,v,age,aIExtra.x,0.25,vel); alb=vec3(0.06,0.055,0.05)*(0.7+0.6*h1); alpha=1.0-smoothstep(0.85,1.0,u);
  } else if(type==0){ // dust puff
    float k=aIExtra.y; vec3 dir=v; float R=(1.0-exp(-k*age))/k; p=o+dir*R+vec3(0,1,0)*(age*aIExtra.w+0.6*age*age*0.2)+uWind*age;
    p.y=max(p.y,aIExtra.x+size*0.3);
    size*=1.0+age*0.9+age*age*0.08; alpha=smoothstep(0.0,0.08,age)*pow(1.0-u,1.6)*0.55*aIExtra.z; alb=vec3(0.2,0.185,0.17)*(0.85+0.3*h2);
  } else if(type==2){ // steam
    float k=aIExtra.y; vec3 dir=v; float R=(1.0-exp(-k*age))/k; vec3 sw=vec3(sin(age*1.7+h1*6.0),0.0,cos(age*1.3+h2*6.0))*age*0.5;
    p=o+dir*R+vec3(0,1,0)*(age*aIExtra.w*(0.6+0.4*h3)+age*age*0.4)+uWind*age*0.7+sw;
    size*=1.0+age*1.8; alpha=smoothstep(0.0,0.06,age)*pow(1.0-u,1.3)*0.3*aIExtra.z; alb=vec3(0.8,0.81,0.83);
  } else if(type==4){ // ambient drifting motes
    vec3 box=vec3(60.0,30.0,60.0); vec3 wp=o+uWind*uTime*(0.8+0.4*h1)+vec3(sin(uTime*0.3+h2*6.0),sin(uTime*0.2+h3*6.0)*0.5,cos(uTime*0.25+h1*6.0))*1.5;
    vec3 rel=mod(wp-uCamPos+box*0.5,box)-box*0.5; p=uCamPos+rel; vec3 e=abs(rel)/(box*0.5); alpha=(1.0-smoothstep(0.7,1.0,max(e.x,max(e.y,e.z))))*0.5*aIExtra.z; alb=vec3(0.25,0.23,0.21);
    float dc=length(rel); alpha*=smoothstep(0.5,3.0,dc);
  } else if(type==5){ // debris dust trail / falling grit puff
    p=o+v*age+vec3(0,-0.5*G*0.15*age*age,0); size*=1.0+age*2.0; alpha=(1.0-u)*0.4*aIExtra.z; alb=vec3(0.18,0.17,0.16);
  } else if(type==6){ // ember / glow (weld point flicker)
    p=o; float fl=0.5+0.5*sin(uTime*60.0+h1*10.0)*sin(uTime*37.0); emis=vec3(0.6,0.75,1.0)*aIExtra.z*(0.6+0.8*fl); alpha=0.0; size*=0.8+0.4*fl;
  } else { // 7 heat haze
    float k=1.0; p=o+vec3(0,1,0)*(age*aIExtra.w)+uWind*age+vec3(sin(age*2.0+h1*6.0),0,cos(age*1.6+h2*6.0))*0.4*age; size*=1.0+age*1.2; alpha=sin(u*PI)*aIExtra.z;
  }
  // lighting at particle center (vertex)
  vec3 lit=vec3(0);
  if(type==0||type==2||type==3||type==4||type==5){
    float sh=sunShadowFast(p); float cs=dot(normalize(p-uCamPos),uSunDir); float fwd=(type==2||type==0)? (0.35+1.6*pow(max(cs,0.0),4.0)) : 0.6;
    float inter=interiorF(p);
    lit=uSunCol*uSunI*sh*fwd*0.25 + uAmb*(1.0-inter*0.5);
    for(int k2=0;k2<40;k2++){ if(k2>=uNL) break; vec3 L=uL0[k2].xyz-p; float r2=dot(L,L); float rg=uL0[k2].w; if(r2>rg*rg) continue; float dl=sqrt(r2); L/=dl;
      float spot=1.0; if(uL1[k2].w>-1.5) spot=smoothstep(uL1[k2].w,uL2[k2].w,dot(-L,uL2[k2].xyz)); float win=pow(clamp(1.0-pow(dl/rg,4.0),0.0,1.0),2.0);
      lit+=uL1[k2].rgb*spot*win/(r2+1.0)*0.16; }
  }
  vec3 col=alb*lit+emis;
  vCol=vec4(col,alpha);
  vec3 right=uCamRight, up=uCamUp;
  if(type==1 || type==3){
    // velocity-stretched quad (sparks), covers shutter interval to avoid dotted trails
    vec3 vv=vel; float sp=length(vv);
    if(sp>0.01 && type==1){ vec3 fwd=normalize(p-uCamPos); vec3 ax=vv/sp; vec3 side=normalize(cross(ax,fwd)); float L=max(size, sp*uShutter*1.3); right=side; up=ax; p+=up*aPos.y*L*0.5+right*aPos.x*size*0.5; vStretch=vec2(1.0, L/size);
      vVD=-(uView*vec4(p,1)).z; gl_Position=uViewProj*vec4(p,1); return; }
    float r=h1*6.28+age*(3.0+h2*8.0)*step(0.01,length(vel)); float c=cos(r), s=sin(r); vec3 r2=right*c+up*s; vec3 u2=-right*s+up*c; right=r2; up=u2;
  }
  vec3 wp=p+right*aPos.x*size*0.5+up*aPos.y*size*0.5;
  vVD=-(uView*vec4(wp,1)).z; gl_Position=uViewProj*vec4(wp,1);
}`;
const FS_PART = `
${GLSL_COMMON}
in vec2 vQ; in vec4 vCol; in float vVD; flat in int vType; in float vSeed; in vec2 vStretch;
uniform sampler2D uDepthLin, uNoise; uniform vec2 uRes; uniform float uTime;
out vec4 oCol;
void main(){
  float sd=texelFetch(uDepthLin,ivec2(gl_FragCoord.xy),0).r; float r=length(vQ);
  if(vType==7){ // haze: write distortion offsets
    if(r>1.0) discard; float n1=texture(uNoise,vQ*0.3+vec2(vSeed,uTime*0.4)).r-0.5, n2=texture(uNoise,vQ*0.3+vec2(uTime*0.3,vSeed)).g-0.5;
    float a=(1.0-r*r)*vCol.a*smoothstep(0.0,2.0,sd-vVD); oCol=vec4(n1*a,n2*a,0,a); return; }
  float a;
  if(vType==1){ float rr=length(vec2(vQ.x, vQ.y*0.0)); a=(1.0-smoothstep(0.2,1.0,abs(vQ.x)))*(1.0-smoothstep(0.6,1.0,abs(vQ.y))); oCol=vec4(vCol.rgb*a,0.0);
    if(vVD>sd+0.2) discard; return; }
  if(vType==6){ a=exp(-r*r*4.0); if(vVD>sd+0.5) discard; oCol=vec4(vCol.rgb*a,0.0); return; }
  if(vType==3){ float ang=atan(vQ.y,vQ.x); float rr=r*(1.0+0.26*sin(ang*3.0+vSeed*7.0)+0.14*sin(ang*5.0+vSeed*3.0)); if(rr>1.0) discard; vec3 fn=normalize(vec3(vQ+0.35*vec2(sin(ang*2.0+vSeed),cos(ang*3.0-vSeed)),0.6)); float sh=0.45+0.55*clamp(dot(fn,normalize(vec3(-0.4,0.6,0.7))),0.0,1.0); if(vVD>sd) discard; float na=vCol.a*smoothstep(0.9,3.0,vVD); oCol=vec4(vCol.rgb*sh*na,na); return; }
  // soft billboards
  float n=texture(uNoise,vQ*0.25+vec2(vSeed*0.37,vSeed*0.71)+uTime*0.01).r; float n2=texture(uNoise,vQ*0.6+vec2(vSeed,0.3)).g;
  float n3=texture(uNoise,vQ*1.3+vec2(vSeed*1.7,uTime*0.05)).b;
  float shape=(1.0-smoothstep(0.2+0.3*n,1.0,r+(n2-0.5)*0.5))*(0.45+0.55*smoothstep(0.25,0.75,n3));
  float soft=clamp((sd-vVD)/max(0.6,vVD*0.04),0.0,1.0);
  float nearFade=smoothstep(0.3,2.5,vVD);
  a=clamp(vCol.a*shape*soft*nearFade,0.0,1.0);
  float shade=0.75+0.35*(1.0-r)+0.2*(n-0.5);
  oCol=vec4(vCol.rgb*shade*a,a);
}`;

// canopy glass (forward, transparent)
const VS_GLASS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUV; layout(location=5) in float aBone;
${GLSL_BONES}
uniform mat4 uViewProj; out vec3 vW; out vec3 vN; out vec2 vUV;
void main(){ mat4 m=boneMat(int(aBone+0.5)); vec4 w=m*vec4(aPos,1.0); vW=w.xyz; vN=normalize(mat3(m)*aNrm); vUV=aUV; gl_Position=uViewProj*w; }`;
const FS_GLASS = `
${GLSL_COMMON}
in vec3 vW; in vec3 vN; in vec2 vUV; out vec4 oCol;
uniform samplerCube uEnvSpec; uniform sampler2D uNoise; uniform vec3 uCamPos, uSunDir, uSunCol; uniform float uSunI, uEnvI, uTime; uniform vec4 uInterior; // cockpit glow color, intensity
void main(){
  vec3 n=normalize(vN); vec3 V=normalize(uCamPos-vW); if(dot(n,V)<0.0) n=-n;
  float NoV=max(dot(n,V),0.0); float F=0.04+0.96*pow(1.0-NoV,5.0);
  vec3 R=reflect(-V,n); vec3 env=textureLod(uEnvSpec,R,0.5).rgb*uEnvI;
  // grime: smudges, streaks, ash specks, scratches
  vec2 uv=vUV;
  float sm=smoothstep(0.45,0.8,texture(uNoise,uv*0.35).r*0.7+texture(uNoise,uv*1.3).g*0.4);
  float streak=smoothstep(0.55,0.9,texture(uNoise,vec2(uv.x*2.5,uv.y*0.18)).b)*smoothstep(0.2,0.9,1.0-uv.y*0.4);
  vec2 sp=uv*14.0; vec2 ip=floor(sp); float spk=0.0; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 c=ip+vec2(i,j); vec2 o=hash22(c); float rr=hash12(c+3.0)*0.12+0.02; spk+=(1.0-smoothstep(rr*0.5,rr,length(sp-c-o)))*step(0.55,hash12(c+9.0)); }
  float scr=0.0; { vec2 q=uv*vec2(3.0,3.0); float a=hash12(floor(q)); vec2 f=fract(q)-0.5; vec2 dir=vec2(cos(a*6.28),sin(a*6.28)); float dd=abs(dot(f,vec2(-dir.y,dir.x))); scr=(1.0-smoothstep(0.0,0.004,dd))*step(abs(dot(f,dir)),0.35)*step(0.7,hash12(floor(q)+5.0)); }
  float grime=clamp(sm*0.22+streak*0.25+spk*0.5,0.0,0.85);
  // grime lit by sun (forward scatter) and cockpit interior
  float fs=pow(max(dot(-V,uSunDir),0.0),6.0);
  vec3 gl=vec3(0.16,0.14,0.12)*(uSunCol*uSunI*(0.06+fs*0.9)+env*0.6) + uInterior.rgb*uInterior.a*0.15;
  vec3 sc=uSunCol*uSunI*fs*scr*0.6;
  float a=clamp(grime+F*0.9,0.0,1.0);
  vec3 col=env*F*(1.0-grime)+gl*grime+sc;
  oCol=vec4(col, a*0.92);
}`;

// ---- post ----
const FS_COPY = `in vec2 vUV; out vec4 oCol; uniform sampler2D uSrc; uniform float uScale; void main(){ vec4 c=texture(uSrc,vUV); if(any(isnan(c))||any(isinf(c))) c=vec4(0.0); oCol=c*uScale; }`;
const FS_HAZE_APPLY = `in vec2 vUV; out vec4 oCol; uniform sampler2D uSrc, uHaze; uniform float uAmt;
void main(){ vec4 h=texture(uHaze,vUV); vec2 off=h.xy*uAmt; oCol=vec4(texture(uSrc,vUV+off).rgb,1.0); }`;
const FS_BLOOM_DOWN = `in vec2 vUV; out vec4 oCol; uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uFirst; uniform float uThresh;
vec3 s(vec2 o){ return texture(uSrc,vUV+o*uTexel).rgb; }
vec3 karis(vec3 c){ return c/(1.0+max(c.r,max(c.g,c.b))*0.25); }
void main(){
  vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0,0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2)),j=s(vec2(-1,1)),k=s(vec2(1,1)),l=s(vec2(-1,-1)),m=s(vec2(1,-1));
  vec3 r;
  if(uFirst>0.5){ vec3 g0=karis((a+b+d+e)*0.25), g1=karis((b+c+e+f)*0.25), g2=karis((d+e+g+h)*0.25), g3=karis((e+f+h+i)*0.25), g4=karis((j+k+l+m)*0.25); r=g4*0.5+(g0+g1+g2+g3)*0.125;
    if(any(isnan(r))||any(isinf(r))) r=vec3(0.0); float br=max(r.r,max(r.g,r.b)); r*=smoothstep(uThresh*0.5,uThresh*1.5,br); }
  else r=e*0.125+(a+c+g+i)*0.03125+(b+d+f+h)*0.0625+(j+k+l+m)*0.125;
  oCol=vec4(r,1); }`;
const FS_BLOOM_UP = `in vec2 vUV; out vec4 oCol; uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uRadius;
void main(){ vec2 t=uTexel*uRadius; vec3 r=texture(uSrc,vUV+vec2(-t.x,t.y)).rgb+texture(uSrc,vUV+vec2(0,t.y)).rgb*2.0+texture(uSrc,vUV+t).rgb
 +texture(uSrc,vUV+vec2(-t.x,0)).rgb*2.0+texture(uSrc,vUV).rgb*4.0+texture(uSrc,vUV+vec2(t.x,0)).rgb*2.0
 +texture(uSrc,vUV-t).rgb+texture(uSrc,vUV+vec2(0,-t.y)).rgb*2.0+texture(uSrc,vUV+vec2(t.x,-t.y)).rgb; oCol=vec4(r/16.0,1); }`;
// DOF gather (half res output: rgb blurred, a = coc)
const FS_COC = `in vec2 vUV; out vec4 oCol; uniform sampler2D uSrc, gDep; uniform vec4 uLens; // focusDist, aperture mm coc scale, maxCoC px, -
void main(){ float d=texture(gDep,vUV).r; float coc=uLens.y*(d-uLens.x)/max(d,0.01); coc=clamp(coc,-uLens.z,uLens.z); oCol=vec4(texture(uSrc,vUV).rgb, coc); }`;
const FS_DOF = `
in vec2 vUV; out vec4 oCol; uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uMaxCoC;
const float GA=2.39996323;
void main(){
  vec4 c0=texture(uSrc,vUV); float coc0=abs(c0.a); vec3 acc=c0.rgb; float wsum=1.0;
  if(uMaxCoC<0.5){ oCol=c0; return; }
  float rad=0.5;
  for(int i=0;i<64;i++){ float fi=float(i)+0.5; float r=sqrt(fi/64.0)*uMaxCoC; float a=fi*GA; vec2 o=vec2(cos(a),sin(a))*r;
    vec4 s=texture(uSrc,vUV+o*uTexel); float cs=abs(s.a);
    // sample contributes if its CoC reaches us; background samples can't bleed over sharper foreground
    float w=smoothstep(r-1.0,r+1.0,cs); if(s.a>c0.a+1.0 && c0.a<0.0) w*=1.0; if(s.a>c0.a && c0.a>=0.0) w*=smoothstep(r-1.0,r+1.0,coc0);
    acc+=s.rgb*w; wsum+=w; }
  oCol=vec4(acc/wsum, c0.a);
}`;
const FS_FINAL = `
${GLSL_COMMON}
in vec2 vUV; out vec4 oCol;
uniform sampler2D uSrc, uBloom, uDof; uniform vec2 uSrcTexel; uniform float uExposure, uBloomI, uFrame, uGrain, uVignette, uCA, uDofOn, uMaxCoC; uniform vec4 uGrade; uniform vec3 uLift, uGain;
uniform float uFlash;
vec3 fetchCA(vec2 uv){
  vec3 c=texture(uSrc,uv).rgb;
  if(uDofOn>0.5){ vec4 d=texture(uDof,uv); float coc=abs(d.a); c=mix(c,d.rgb,smoothstep(0.5,2.0,coc)); }
  return c; }
vec3 tonemap(vec3 c){ c*=uExposure; return acesFit(c); }
void main(){
  vec2 uv=vUV; vec2 cc=uv-0.5;
  // chromatic aberration (lateral)
  float ca=uCA*dot(cc,cc);
  vec3 c; vec2 t=uSrcTexel*0.5;
  vec3 s=vec3(0);
  for(int i=0;i<4;i++){ vec2 o=vec2((i&1)==0?-t.x:t.x,(i&2)==0?-t.y:t.y); vec2 u2=uv+o;
    vec3 x=vec3(fetchCA(u2+cc*ca).r, fetchCA(u2).g, fetchCA(u2-cc*ca).b);
    x+=texture(uBloom,u2).rgb*uBloomI;
    s+=tonemap(x); }
  c=s*0.25;
  // grade: lift/gamma/gain + saturation + split tone
  float l=luma(c);
  c=mix(vec3(l),c,uGrade.x);
  c=pow(max(c,0.0),vec3(uGrade.y));
  c=c*uGain+uLift*(1.0-c);
  c=mix(c, c*vec3(1.04,1.0,0.94), smoothstep(0.3,0.9,l)*uGrade.z); // warm highlights
  c=mix(c, c*vec3(0.92,1.0,1.06), (1.0-smoothstep(0.0,0.35,l))*uGrade.w); // cool shadows
  // contrast s-curve
  c=clamp(c,0.0,1.0); c=c*c*(3.0-2.0*c)*0.25+c*0.75;
  // vignette
  float vg=1.0-uVignette*pow(length(cc*vec2(1.0,0.8))*1.35,2.5); c*=clamp(vg,0.0,1.0);
  c+=uFlash;
  // grain (luma dependent)
  float g=(hash13(vec3(gl_FragCoord.xy,uFrame))+hash13(vec3(gl_FragCoord.xy+17.0,uFrame*1.3))-1.0);
  c+=g*uGrain*(0.35+0.65*(1.0-l))*0.04;
  // to sRGB
  c=pow(clamp(c,0.0,1.0),vec3(1.0/2.2));
  // dither
  c+=(hash12(gl_FragCoord.xy+uFrame)-0.5)/255.0;
  oCol=vec4(c,1);
}`;
// debug lines
const VS_LINE = `layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; uniform mat4 uViewProj; out vec3 vC; void main(){ vC=aNrm; gl_Position=uViewProj*vec4(aPos,1); }`;
const FS_LINE = `in vec3 vC; out vec4 oCol; void main(){ oCol=vec4(vC,1); }`;

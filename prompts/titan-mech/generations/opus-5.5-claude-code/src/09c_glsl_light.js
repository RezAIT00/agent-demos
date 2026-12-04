// ===================================================================================
// 09c GLSL — deferred lighting, PCSS shadows, SSAO, SSR, volumetric fog
// ===================================================================================
const VS_FSQ = `out vec2 vUV; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUV=p; gl_Position=vec4(p*2.0-1.0,0.0,1.0); }`;

const GLSL_SHADOW = `
uniform sampler2D uShadow0; uniform sampler2D uShadow1; uniform mat4 uShadowM0; uniform mat4 uShadowM1;
uniform vec4 uShadowP; // x: texel world size c0, y: c1, z: depth range scale c0, w: c1
const vec2 POIS[16]=vec2[](vec2(-0.94201624,-0.39906216),vec2(0.94558609,-0.76890725),vec2(-0.094184101,-0.92938870),vec2(0.34495938,0.29387760),
 vec2(-0.91588581,0.45771432),vec2(-0.81544232,-0.87912464),vec2(-0.38277543,0.27676845),vec2(0.97484398,0.75648379),vec2(0.44323325,-0.97511554),
 vec2(0.53742981,-0.47373420),vec2(-0.26496911,-0.41893023),vec2(0.79197514,0.19090188),vec2(-0.24188840,0.99706507),vec2(-0.81409955,0.91437590),
 vec2(0.19984126,0.78641367),vec2(0.14383161,-0.14100790));
float pcss(sampler2D sm, vec3 sc, float texW, float depthScale, float rot, float minPen){
  // blocker search
  mat2 R=mat2(cos(rot),sin(rot),-sin(rot),cos(rot));
  float search=0.9/texW*0.5; float bsum=0.0, bn=0.0; // world 0.45m search radius... scaled below
  float searchUV=max(minPen*3.0, 0.004);
  for(int i=0;i<8;i++){ vec2 o=R*POIS[i*2]*searchUV; float d=texture(sm,sc.xy+o).r; if(d<sc.z-0.0002){ bsum+=d; bn+=1.0; } }
  if(bn<0.5) return 1.0;
  float avgB=bsum/bn; float dz=(sc.z-avgB)*depthScale; // world distance occluder->receiver
  float pen=clamp(dz*0.0094/(texW*4096.0), minPen, searchUV*1.5); // sun angular diameter ~0.54 deg
  float s=0.0; for(int i=0;i<16;i++){ vec2 o=R*POIS[i]*pen; float d=texture(sm,sc.xy+o).r; s+=(sc.z-0.00012<=d)?1.0:0.0; }
  return s/16.0;
}
float sunShadow(vec3 wp, vec3 n, float rot){
  vec3 p0=wp+n*0.08; vec4 s0=uShadowM0*vec4(p0,1.0); s0.xyz=s0.xyz*0.5+0.5;
  if(all(greaterThan(s0.xy,vec2(0.02))) && all(lessThan(s0.xy,vec2(0.98))) && s0.z<1.0){
    return pcss(uShadow0, s0.xyz, uShadowP.x, uShadowP.z, rot, 0.6/4096.0);
  }
  vec3 p1=wp+n*0.6; vec4 s1=uShadowM1*vec4(p1,1.0); s1.xyz=s1.xyz*0.5+0.5;
  if(all(greaterThan(s1.xy,vec2(0.0))) && all(lessThan(s1.xy,vec2(1.0))) && s1.z<1.0){
    return pcss(uShadow1, s1.xyz, uShadowP.y, uShadowP.w, rot, 0.7/4096.0);
  }
  return 1.0;
}
float sunShadowFast(vec3 wp){
  vec4 s0=uShadowM0*vec4(wp,1.0); s0.xyz=s0.xyz*0.5+0.5;
  if(all(greaterThan(s0.xy,vec2(0.01))) && all(lessThan(s0.xy,vec2(0.99))) && s0.z<1.0) return (s0.z-0.0004<=texture(uShadow0,s0.xy).r)?1.0:0.0;
  vec4 s1=uShadowM1*vec4(wp,1.0); s1.xyz=s1.xyz*0.5+0.5;
  if(all(greaterThan(s1.xy,vec2(0.0))) && all(lessThan(s1.xy,vec2(1.0))) && s1.z<1.0) return (s1.z-0.0006<=texture(uShadow1,s1.xy).r)?1.0:0.0;
  return 1.0;
}
`;
const GLSL_LIGHTS = `
uniform vec4 uL0[40]; uniform vec4 uL1[40]; uniform vec4 uL2[40]; uniform int uNL;
uniform vec4 uDockBox; // x0,z0,x1,z1
uniform float uDoorOpen; uniform float uInteriorAmb;
float interiorF(vec3 p){
  float ex=max(max(uDockBox.x-p.x,p.x-uDockBox.z),max(uDockBox.y-p.z,p.z-uDockBox.w));
  float m=smoothstep(3.0,-6.0,ex)*smoothstep(75.0,60.0,p.y);
  return m*(1.0-0.55*uDoorOpen*smoothstep(-30.0,24.0,p.x));
}
`;

const FS_LIGHT = `
${GLSL_COMMON}
${GLSL_SKY}
${GLSL_SHADOW}
${GLSL_LIGHTS}
in vec2 vUV; out vec4 oCol;
uniform sampler2D gAlb, gNrm, gEmi, gDep, uDepth, uAO; uniform samplerCube uEnvSpec, uEnvDiff, uDockSpec, uDockDiff; uniform sampler2D uBRDF;
uniform mat4 uInvVP; uniform vec3 uCamPos; uniform float uSunI; uniform vec2 uRes; uniform float uFrame; uniform float uEnvI;
uniform float uSkyI;
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy);
  float dz=texelFetch(uDepth,px,0).r;
  vec4 ndc=vec4(vUV*2.0-1.0, dz*2.0-1.0, 1.0); vec4 wp4=uInvVP*ndc; vec3 wp=wp4.xyz/wp4.w;
  vec3 V=normalize(uCamPos-wp);
  if(dz>=1.0){ vec3 d=normalize(wp-uCamPos); oCol=vec4(skyColor(d,true)*uSkyI,1.0); return; }
  vec4 A=texelFetch(gAlb,px,0), N=texelFetch(gNrm,px,0), E=texelFetch(gEmi,px,0), D=texelFetch(gDep,px,0);
  vec3 alb=A.rgb; vec3 n=normalize(N.xyz); float rough=N.w; float metal=E.w; float ao=texture(uAO,vUV).r*D.y;
  float rot=ign(gl_FragCoord.xy+uFrame*7.123)*6.2831;
  vec3 col=vec3(0);
  // sun
  float NoL=dot(n,uSunDir);
  if(NoL>0.0){ float sh=sunShadow(wp,n,rot); col+=shadePBR(n,V,uSunDir,alb,rough,metal)*uSunCol*uSunI*sh; }
  // sky / dock IBL
  float inter=interiorF(wp);
  float NoV=max(dot(n,V),1e-3); vec3 f0=mix(vec3(0.04),alb,metal);
  vec2 ab=texture(uBRDF,vec2(NoV,rough)).rg; vec3 F=F_SchlickR(f0,NoV,rough);
  vec3 R=reflect(-V,n); float lod=rough*6.0;
  vec3 specE=mix(textureLod(uEnvSpec,R,lod).rgb*uEnvI, textureLod(uDockSpec,R,lod).rgb*uInteriorAmb, inter);
  vec3 diffE=mix(texture(uEnvDiff,n).rgb*uEnvI, texture(uDockDiff,n).rgb*uInteriorAmb, inter);
  vec3 kd=(1.0-F)*(1.0-metal);
  float specOcc=clamp(pow(NoV+ao,exp2(-16.0*rough-1.0))-1.0+ao,0.0,1.0);
  // horizon occlusion for reflections pointing into the surface
  float hor=clamp(1.0+dot(R,n),0.0,1.0); hor*=hor;
  col+=kd*alb*diffE*ao + specE*(F*ab.x+ab.y)*specOcc*hor;
  // local lights
  for(int i=0;i<40;i++){ if(i>=uNL) break;
    vec3 lp=uL0[i].xyz; float range=uL0[i].w; vec3 L=lp-wp; float d2=dot(L,L); if(d2>range*range) continue;
    float d=sqrt(d2); L/=d; float att=1.0/(d2+1.0); float win=pow(clamp(1.0-pow(d/range,4.0),0.0,1.0),2.0); att*=win;
    float spot=1.0; if(uL1[i].w>-1.5){ float cd=dot(-L,uL2[i].xyz); spot=smoothstep(uL1[i].w,uL2[i].w,cd); }
    if(spot*att<=0.0) continue;
    float rr=clamp(rough+0.15/(d+0.5),0.0,1.0);
    col+=shadePBR(n,V,L,alb,rr,metal)*uL1[i].rgb*att*spot;
  }
  col+=E.rgb;
  oCol=vec4(col,1.0);
}`;

const FS_SSAO = `
${GLSL_COMMON}
in vec2 vUV; out vec4 oCol;
uniform sampler2D gNrm, gDep; uniform mat4 uView, uProj; uniform vec2 uRes; uniform float uFrame; uniform vec2 uTanHalf;
vec3 viewPos(vec2 uv){ float d=textureLod(gDep,uv,0.0).r; return vec3((uv*2.0-1.0)*uTanHalf*d, -d); }
void main(){
  float d=textureLod(gDep,vUV,0.0).r; if(d>5000.0||d<=0.0){ oCol=vec4(1); return; }
  vec3 P=viewPos(vUV); vec3 n=normalize(mat3(uView)*textureLod(gNrm,vUV,0.0).xyz);
  float rnd=ign(gl_FragCoord.xy+uFrame*5.7)*6.2831; float occ=0.0; float tot=0.0;
  for(int s=0;s<2;s++){
    float rad=s==0?0.9:5.0; rad*=clamp(d/20.0,0.6,2.5)*(s==0?1.0:1.0);
    for(int i=0;i<10;i++){
      float fi=float(i)+0.5; float a=rnd+fi*2.39996; float r=sqrt(fi/10.0);
      vec3 h=hash33(vec3(gl_FragCoord.xy, fi+float(s)*13.0+uFrame));
      vec3 dir=normalize(vec3(cos(a)*r, sin(a)*r, sqrt(max(0.0,1.0-r*r))));
      vec3 t=normalize(abs(n.y)<0.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))); vec3 b=cross(n,t);
      vec3 sv=P+(t*dir.x+b*dir.y+n*dir.z)*rad*(0.15+0.85*h.x);
      vec4 cp=uProj*vec4(sv,1.0); vec2 suv=cp.xy/cp.w*0.5+0.5; if(any(lessThan(suv,vec2(0)))||any(greaterThan(suv,vec2(1)))) continue;
      float sd=textureLod(gDep,suv,0.0).r; float diff=sd-(-sv.z);
      float range=smoothstep(0.0,1.0,rad/abs(d-sd));
      occ+=(sd< -sv.z-0.05*rad ? 1.0:0.0)*range; tot+=1.0;
    }
  }
  float ao=1.0-occ/max(tot,1.0)*0.95; oCol=vec4(pow(clamp(ao,0.0,1.0),1.3));
}`;
const FS_BLUR_AO = `
in vec2 vUV; out vec4 oCol; uniform sampler2D uSrc, gDep; uniform vec2 uDir;
void main(){ float d0=textureLod(gDep,vUV,0.0).r; float s=0.0, w=0.0;
  for(int i=-4;i<=4;i++){ vec2 uv=vUV+uDir*float(i); float d=textureLod(gDep,uv,0.0).r; float wt=exp(-float(i*i)/8.0)*exp(-abs(d-d0)/(0.03*d0+0.05)*2.0); s+=texture(uSrc,uv).r*wt; w+=wt; }
  oCol=vec4(s/max(w,1e-4)); }`;

// screen-space reflections for wet floor & glossy surfaces
const FS_SSR = `
${GLSL_COMMON}
in vec2 vUV; out vec4 oCol;
uniform sampler2D uLit, gAlb, gNrm, gEmi, gDep, uBRDF; uniform samplerCube uEnvSpec, uDockSpec;
uniform mat4 uView, uProj, uInvVP; uniform vec2 uTanHalf, uRes; uniform vec3 uCamPos; uniform float uFrame; uniform vec4 uDockBox; uniform float uDoorOpen, uEnvI, uInteriorAmb;
vec3 viewPos(vec2 uv, float d){ return vec3((uv*2.0-1.0)*uTanHalf*d, -d); }
float interiorF2(vec3 p){ float ex=max(max(uDockBox.x-p.x,p.x-uDockBox.z),max(uDockBox.y-p.z,p.z-uDockBox.w)); return smoothstep(3.0,-6.0,ex)*smoothstep(75.0,60.0,p.y)*(1.0-0.55*uDoorOpen*smoothstep(-30.0,24.0,p.x)); }
void main(){
  vec3 lit=texture(uLit,vUV).rgb; vec4 A=texture(gAlb,vUV); vec4 N=texture(gNrm,vUV); float d=texture(gDep,vUV).r; float metal=texture(gEmi,vUV).w;
  float rough=N.w; float want=max(A.a, metal*step(rough,0.25)); if(want<0.01 || rough>0.5 || d>3000.0){ oCol=vec4(lit,1); return; }
  vec3 P=viewPos(vUV,d); vec3 n=normalize(mat3(uView)*N.xyz); vec3 v=normalize(-P);
  // jitter normal by roughness
  vec3 h=hash33(vec3(gl_FragCoord.xy,uFrame)); vec3 nj=normalize(n+(h-0.5)*rough*0.6);
  vec3 r=reflect(-v,nj); if(r.z>0.0 && false){ oCol=vec4(lit,1); return; }
  float maxD=min(d*1.5+40.0,400.0); vec3 hit=vec3(0); bool found=false; float stepL=maxD/40.0; float t=stepL*(0.3+0.7*h.z);
  vec2 huv=vec2(0);
  for(int i=0;i<48;i++){
    vec3 q=P+r*t; if(q.z>-0.05) break; vec4 cp=uProj*vec4(q,1.0); vec2 suv=cp.xy/cp.w*0.5+0.5;
    if(any(lessThan(suv,vec2(0)))||any(greaterThan(suv,vec2(1)))) break;
    float sd=textureLod(gDep,suv,0.0).r; float thick=max(0.6, t*0.08);
    if(-q.z>sd && -q.z<sd+thick){
      // refine
      float t0=t-stepL, t1=t; for(int k=0;k<5;k++){ float tm=(t0+t1)*0.5; vec3 qm=P+r*tm; vec4 cm=uProj*vec4(qm,1.0); vec2 um=cm.xy/cm.w*0.5+0.5; float dm=textureLod(gDep,um,0.0).r; if(-qm.z>dm){ t1=tm; huv=um; } else t0=tm; }
      if(huv==vec2(0)) huv=suv; found=true; break; }
    t+=stepL; stepL*=1.04;
  }
  // world-space reflection dir for env fallback
  vec3 Rw=normalize((inverse(uView)*vec4(r,0.0)).xyz);
  vec4 wp4=uInvVP*vec4(vUV*2.0-1.0, 0.0, 1.0); // unused depth, approximate position via view
  vec3 wpos=(inverse(uView)*vec4(P,1.0)).xyz;
  float inter=interiorF2(wpos);
  vec3 env=mix(textureLod(uEnvSpec,Rw,rough*6.0).rgb*uEnvI, textureLod(uDockSpec,Rw,rough*6.0).rgb*uInteriorAmb, inter);
  vec3 refl=env; float conf=0.0;
  if(found){ vec2 e=smoothstep(vec2(0.0),vec2(0.08),huv)*smoothstep(vec2(1.0),vec2(0.92),huv); conf=e.x*e.y; refl=mix(env, textureLod(uLit,huv,rough*3.0).rgb, conf); }
  vec3 alb=A.rgb; vec3 f0=mix(vec3(0.04),alb,metal); float NoV=max(dot(n,v),1e-3); vec2 ab=texture(uBRDF,vec2(NoV,rough)).rg; vec3 F=F_SchlickR(f0,NoV,rough);
  vec3 add=(refl-env)*(F*ab.x+ab.y)*want;
  oCol=vec4(lit+max(add,vec3(-lit*0.9)),1.0);
}`;

// volumetric fog: half-res ray march; out rgb inscatter, a transmittance
const FS_FOG = `
${GLSL_COMMON}
${GLSL_SKY}
${GLSL_SHADOW}
${GLSL_LIGHTS}
in vec2 vUV; out vec4 oCol;
uniform sampler2D gDep; uniform sampler3D uNoise3; uniform mat4 uInvVP; uniform vec3 uCamPos; uniform float uFrame, uSunI, uTime;
uniform vec4 uFog; // dens, base height, falloff height, march distance
uniform vec4 uDustA[12]; uniform vec4 uDustB[12]; uniform int uNDust; // A: x,y,z,t0  B: energy, radius scale, type, seed
uniform vec3 uAmbFog; uniform float uDockHaze, uDustK; uniform vec3 uTanHalfFwd; uniform mat4 uViewInv; uniform vec2 uTanHalf;
float dustDensity(vec3 p, out vec3 tint){
  float s=0.0; tint=vec3(0);
  for(int i=0;i<12;i++){ if(i>=uNDust) break; vec4 A=uDustA[i], B=uDustB[i]; float age=uTime-A.w; if(age<0.0||age>14.0) continue;
    vec3 q=p-A.xyz; float r=length(q.xz);
    float E=B.x; float R=(2.0+E*8.0)*(1.0-exp(-age*1.2))+age*1.0*E + 2.5; // ring radius
    float rise=1.0+age*1.6+E*1.5; float thick=1.6+age*1.3+E*1.2;
    float ring=exp(-pow((r-R)/(thick*1.3),2.0)-pow(max(q.y-rise*0.35,0.0)/(rise),2.0))*step(-1.0,q.y);
    float core=exp(-pow(r/(R*0.6),2.0)-pow(max(q.y,0.0)/(rise*1.5+2.0),2.0))*0.45;
    float n=texture(uNoise3,(p*0.07+vec3(0.0,-uTime*0.05,0.0)+B.w)).r; float n2=texture(uNoise3,p*0.21+B.w*3.0).r;
    float d=(ring+core)*smoothstep(0.3,0.75,n*0.75+n2*0.4)*E*0.6*exp(-age*0.3)*smoothstep(0.0,0.12,age);
    d*=uDustK; s+=d; tint+=d*vec3(0.17,0.155,0.14);
  }
  return s;
}
float phaseHG(float c, float g){ float g2=g*g; return (1.0-g2)/(4.0*PI*pow(1.0+g2-2.0*g*c,1.5)); }
void main(){
  float d=textureLod(gDep,vUV,0.0).r; bool sky=d<=0.0||d>1e5;
  vec4 far4=uInvVP*vec4(vUV*2.0-1.0,1.0,1.0); vec3 far=far4.xyz/far4.w; vec3 rd=normalize(far-uCamPos);
  // view-depth -> distance along ray
  vec3 vdir=(uViewInv*vec4((vUV*2.0-1.0)*uTanHalf, -1.0, 0.0)).xyz; float rayLen=sky?1e6:d*length(vdir);
  float maxT=min(rayLen,uFog.w);
  float jit=ign(gl_FragCoord.xy+uFrame*3.17);
  const int STEPS=56; vec3 scat=vec3(0); float Tr=1.0;
  float cosS=dot(rd,uSunDir); float phS=mix(phaseHG(cosS,0.5),phaseHG(cosS,-0.2),0.25)*1.25;
  float t0=0.0;
  for(int i=0;i<STEPS;i++){
    float a=(float(i)+jit)/float(STEPS); float t=maxT*a*a; float tn=maxT*pow((float(i)+1.0+jit)/float(STEPS),2.0); float dt=max(tn-t,0.0);
    vec3 p=uCamPos+rd*t;
    float hf=uFog.x*exp(-max(p.y-uFog.y,-20.0)/uFog.z);
    float nn=texture(uNoise3,p*0.012+vec3(uTime*0.01,0.0,uTime*0.004)).r;
    hf*=0.45+1.1*nn;
    float inter=interiorF(p); float dh=uDockHaze*inter*(0.5+0.9*texture(uNoise3,p*0.03+vec3(0.0,uTime*0.02,0.0)).r);
    vec3 dtint; float dd=dustDensity(p,dtint);
    float sig=hf+dh+dd; if(sig<1e-6){ continue; }
    float sh=sunShadowFast(p);
    vec3 Ls=uSunCol*uSunI*sh*phS*(1.0-inter*0.0);
    vec3 Lamb=uAmbFog*(1.0-inter*0.6);
    vec3 Ll=vec3(0);
    for(int k=0;k<40;k++){ if(k>=uNL) break; vec3 L=uL0[k].xyz-p; float r2=dot(L,L); float rg=uL0[k].w; if(r2>rg*rg) continue; float dl=sqrt(r2); L/=dl;
      float spot=1.0; if(uL1[k].w>-1.5){ spot=smoothstep(uL1[k].w,uL2[k].w,dot(-L,uL2[k].xyz)); }
      float win=pow(clamp(1.0-pow(dl/rg,4.0),0.0,1.0),2.0);
      Ll+=uL1[k].rgb*spot*win/(r2+1.0)*phaseHG(dot(rd,-L),0.35)*1.4; }
    vec3 alb=sig>0.0?(hf*vec3(0.9,0.85,0.8)+dh*vec3(0.95,0.9,0.85)+dtint*2.6)/sig:vec3(1);
    vec3 S=(Ls+Lamb+Ll)*alb*sig;
    float Tstep=exp(-sig*dt); scat+=Tr*(S-S*Tstep)/max(sig,1e-6); Tr*=Tstep;
    if(Tr<0.01) break;
  }
  // analytic aerial perspective beyond march distance
  if(rayLen>uFog.w){
    float L=min(rayLen,60000.0)-uFog.w; vec3 pm=uCamPos+rd*uFog.w;
    float k=uFog.x*0.55*exp(-max(pm.y-uFog.y,-20.0)/uFog.z); float hk=clamp(rd.y*L/uFog.z,-12.0,60.0); float integ=abs(hk)>1e-3? k*L*(1.0-exp(-hk))/hk : k*L; // exact height-fog integral, overflow-safe for downward rays
    float far_k=0.00006*exp(-max(pm.y,0.0)/1800.0); integ+=far_k*L*(sky?0.35:1.0);
    float T2=exp(-integ);
    vec3 hor=skyColor(normalize(vec3(rd.x,max(rd.y,0.0)*0.5+0.035,rd.z)),false);
    vec3 fc=hor*0.9+uSunCol*uSunI*0.02*phS;
    scat+=Tr*fc*(1.0-T2); Tr*=T2;
  }
  oCol=vec4(scat,Tr);
}`;
const FS_FOG_APPLY = `
in vec2 vUV; out vec4 oCol; uniform sampler2D uSrc, uFogT, gDep, uFogDepth; uniform vec2 uLowRes;
void main(){
  vec3 c=texture(uSrc,vUV).rgb; float d0=texture(gDep,vUV).r;
  // depth-aware upsample from half res
  vec2 p=vUV*uLowRes-0.5; vec2 f=fract(p); vec2 b=(floor(p)+0.5)/uLowRes; vec4 acc=vec4(0); float wsum=0.0;
  for(int j=0;j<2;j++) for(int i=0;i<2;i++){ vec2 uv=b+vec2(i,j)/uLowRes; float dl=texture(uFogDepth,uv).r; float w=(i==0?1.0-f.x:f.x)*(j==0?1.0-f.y:f.y);
    w*=1.0/(abs(dl-d0)/(0.02*d0+0.2)+0.05); acc+=texture(uFogT,uv)*w; wsum+=w; }
  vec4 fg=acc/max(wsum,1e-5);
  vec3 o=c*fg.a+fg.rgb; if(any(isnan(o))||any(isinf(o))) o=vec3(0.0);
  oCol=vec4(o,1.0);
}`;
const FS_DOWN_DEPTH = `in vec2 vUV; out vec4 oCol; uniform sampler2D gDep; uniform vec2 uSrcTexel;
void main(){ float a=texture(gDep,vUV+uSrcTexel*vec2(-0.5,-0.5)).r, b=texture(gDep,vUV+uSrcTexel*vec2(0.5,-0.5)).r, c=texture(gDep,vUV+uSrcTexel*vec2(-0.5,0.5)).r, d=texture(gDep,vUV+uSrcTexel*vec2(0.5,0.5)).r;
  oCol=vec4(min(min(a,b),min(c,d)),0,0,1); }`;

// ---------- world engine: shared shaders, lighting, sky, shadows, water, particles ----------
const GLSL_COMMON = /* glsl */`
#define PI 3.14159265359
#define saturate_(x) clamp(x,0.0,1.0)
float hash11(float p){ p=fract(p*0.1031); p*=p+33.33; p*=p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*0.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3=fract(p3*0.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec3 hash33(vec3 p3){ p3=fract(p3*vec3(0.1031,0.1030,0.0973)); p3+=dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
float vnoise(vec3 x){
  vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i+vec3(0,0,0)),hash13(i+vec3(1,0,0)),f.x), mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x), mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float vnoise2(vec2 x){
  vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y);
}
float fbm_(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*vnoise2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=0.5; } return s; }
float fbm3_(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } return s; }
vec2 voronoi2(vec2 x){ vec2 n=floor(x), f=fract(x); float F1=8.0, F2=8.0;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 o=hash22(n+g); vec2 r=g+o-f; float d=dot(r,r);
    if(d<F1){F2=F1;F1=d;} else if(d<F2){F2=d;} }
  return vec2(sqrt(F1), sqrt(F2)); }
vec3 qrot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
`;

const GLSL_SKY = /* glsl */`
uniform vec3 uSunDir, uSunColor, uZen, uHor, uSkyGnd;
uniform vec4 uGlow;   // wide, tight, disk, skyPow
uniform vec4 uCloud;  // coverage, scale, speed, height-fade
uniform vec3 uCloudLit, uCloudDark;
uniform float uStars, uTime;
vec3 skyBase(vec3 d){
  float h=d.y;
  vec3 col=mix(uHor, uZen, pow(clamp(h,0.0,1.0), uGlow.w));
  col=mix(col, uSkyGnd, smoothstep(0.0,-0.12,h));
  float s=max(dot(d,uSunDir),0.0);
  col+=uSunColor*(pow(s,6.0)*uGlow.x + pow(s,48.0)*uGlow.y);
  return col;
}
vec3 skyColor(vec3 d){
  vec3 col=skyBase(d);
  float h=d.y;
  float s=max(dot(d,uSunDir),0.0);
  col+=uSunColor*smoothstep(0.99985,0.99995,s)*uGlow.z;
  if(uStars>0.0 && h>0.05){ vec3 c=floor(d*190.0); float r=hash13(c); float sd=length(fract(d*190.0)-0.5); col+=vec3(1.0,0.95,0.85)*uStars*smoothstep(0.994,1.0,r)*smoothstep(0.05,0.4,h)*smoothstep(0.34,0.06,sd)*2.0; }
  if(uCloud.x>0.0 && h>0.0){
    vec2 p=d.xz/(h+0.16)*uCloud.y + vec2(uTime*uCloud.z, 0.0);
    float n=fbm_(p) + 0.18*fbm_(p*4.1);
    float cov=smoothstep(1.0-uCloud.x, 1.0-uCloud.x+0.28, n);
    float n2=fbm_(p + uSunDir.xz*0.22);
    float lit=clamp((n - n2)*3.0+0.55,0.0,1.0);
    vec3 cc=mix(uCloudDark,uCloudLit,lit) + uSunColor*pow(s,10.0)*0.25;
    col=mix(col,cc,cov*smoothstep(0.0,uCloud.w,h));
  }
  return col;
}
`;

const GLSL_LIGHT = /* glsl */`
uniform vec3 uSkyAmb, uGndAmb, uFogColor, uFogSun;
uniform vec4 uFog;       // density, heightFalloff, start, max
uniform sampler2D uShadowMap;
uniform mat4 uShadowMat;
uniform vec4 uShadow;    // on, texel, softness, bias(world)
uniform float uSeed, uCaustic, uClipY;
uniform vec4 uLamp0, uLamp1, uLamp2, uLamp3;      // xyz position, radius
uniform vec3 uLampC0, uLampC1, uLampC2, uLampC3;  // colour*intensity
const vec2 POISSON[12]=vec2[12](vec2(-0.326,-0.406),vec2(-0.840,-0.074),vec2(-0.696,0.457),vec2(-0.203,0.621),vec2(0.962,-0.195),vec2(0.473,-0.480),vec2(0.519,0.767),vec2(0.185,-0.893),vec2(0.507,0.064),vec2(0.896,0.412),vec2(-0.322,-0.933),vec2(-0.792,-0.598));
float sunShadow(vec3 P, vec3 N){
  if(uShadow.x<0.5) return 1.0;
  vec4 s=uShadowMat*vec4(P+N*uShadow.w,1.0);
  vec3 c=s.xyz/s.w;
  if(c.x<0.001||c.x>0.999||c.y<0.001||c.y>0.999||c.z>1.0) return 1.0;
  float a=hash12(gl_FragCoord.xy+uSeed*17.31)*6.2831; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  float sum=0.0;
  for(int i=0;i<12;i++){ vec2 o=R*POISSON[i]*uShadow.y*uShadow.z; sum+=step(c.z-0.0006, textureLod(uShadowMap,c.xy+o,0.0).r); }
  vec2 e=abs(c.xy-0.5)*2.0; float edge=smoothstep(0.85,1.0,max(e.x,e.y));
  return mix(sum/12.0, 1.0, edge);
}
float caustic(vec2 p, float t){
  vec2 q=mod(p*6.2831,6.2831)-250.0; vec2 i=q; float c=1.0;
  for(int n=0;n<4;n++){ float tt=t*(1.0-(3.2/float(n+1)));
    i=q+vec2(cos(tt-i.x)+sin(tt+i.y), sin(tt-i.y)+cos(tt+i.x));
    c+=1.0/length(vec2(q.x/(sin(i.x+tt)/0.005), q.y/(cos(i.y+tt)/0.005))); }
  c/=4.0; c=1.17-pow(clamp(c,0.0,2.0),1.4); return clamp(pow(abs(c),8.0),0.0,1.0);
}
float D_GGX(float NoH, float a){ float a2=a*a; float d=NoH*NoH*(a2-1.0)+1.0; return a2/(PI*d*d+1e-6); }
float V_Smith(float NoV, float NoL, float a){ float k=a*0.5; return 0.25/((NoV*(1.0-k)+k)*(NoL*(1.0-k)+k)+1e-4); }
vec3 lampLight(vec3 P, vec3 N, vec4 L, vec3 C){
  if(L.w<=0.0) return vec3(0.0);
  vec3 d=L.xyz-P; float r2=dot(d,d); float r=sqrt(r2);
  float att=1.0/(1.0+r2/(L.w*L.w)*4.0); att*=smoothstep(L.w*3.0, L.w, r);
  return C*att*clamp(dot(N,d/r)*0.8+0.2,0.0,1.0);
}
vec3 shadeSurface(vec3 P, vec3 N, vec3 V, vec3 alb, float rough, float metal, float trans, float ao){
  vec3 L=uSunDir;
  float NoL=dot(N,L), NoV=max(dot(N,V),1e-3);
  float sh=sunShadow(P,N);
  vec3 sun=uSunColor;
  if(uCaustic>0.0){ float k=caustic(P.xz*0.22+P.y*0.07, uTime*0.9); sun*=mix(0.55, 0.45+3.2*k, uCaustic*clamp(N.y*0.8+0.4,0.0,1.0)); }
  vec3 F0=mix(vec3(0.04),alb,metal);
  vec3 diffC=alb*(1.0-metal);
  float wrap=trans*0.6;
  float diffN=clamp((NoL+wrap)/(1.0+wrap),0.0,1.0);
  vec3 col=diffC*sun*diffN*sh/PI;
  if(trans>0.0){
    float back=clamp(-NoL,0.0,1.0)*0.75 + pow(clamp(dot(V,-L),0.0,1.0),5.0)*0.9;
    col+=diffC*sqrt(diffC+0.02)*sun*back*trans*(0.35+0.65*sh)/PI*1.6;
  }
  float a=max(rough*rough,0.015);
  if(NoL>0.0){
    vec3 H=normalize(L+V); float NoH=max(dot(N,H),0.0), VoH=max(dot(V,H),0.0);
    vec3 F=F0+(1.0-F0)*pow(1.0-VoH,5.0);
    col+=F*D_GGX(NoH,a)*V_Smith(NoV,NoL,a)*sun*NoL*sh;
  }
  float up=N.y*0.5+0.5;
  vec3 amb=mix(uGndAmb,uSkyAmb,up);
  col+=diffC*amb*ao;
  vec3 R=reflect(-V,N);
  vec3 env=mix(skyBase(normalize(mix(R,N,rough*rough))), amb, rough);
  env=mix(env, uGndAmb, smoothstep(0.1,-0.4,R.y)*(1.0-rough*0.5));
  vec3 Fr=F0+(max(vec3(1.0-rough),F0)-F0)*pow(1.0-NoV,5.0);
  col+=env*Fr*ao*mix(0.6,1.0,metal);
  col+=diffC*(lampLight(P,N,uLamp0,uLampC0)+lampLight(P,N,uLamp1,uLampC1)+lampLight(P,N,uLamp2,uLampC2)+lampLight(P,N,uLamp3,uLampC3));
  return col;
}
vec3 applyFog(vec3 col, vec3 P, vec3 camP){
  vec3 d=P-camP; float dist=length(d); vec3 dir=d/max(dist,1e-4);
  float h=exp(-max(P.y,0.0)*uFog.y);
  float f=(1.0-exp(-max(dist-uFog.z,0.0)*uFog.x*h))*uFog.w;
  float s=pow(max(dot(dir,uSunDir),0.0),8.0);
  vec3 fc=uFogColor+uFogSun*s;
  return mix(col,fc,f);
}
`;

const GLSL_UBER_VERT = /* glsl */`
attribute vec3 aColor; attribute vec4 aMat; attribute vec4 aExt; attribute vec2 aUv;
#ifdef INST
attribute vec4 iPos; attribute vec4 iRot; attribute vec4 iTint; attribute vec3 iScl;
#endif
uniform vec4 uWind; uniform float uTime;
#ifdef FADE
uniform vec3 uFadeC; uniform vec2 uFadeR; // near fade-in distance, far fade-out distance
#endif
varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vM; varying vec4 vE; varying vec2 vUv; varying vec3 vL;
${GLSL_COMMON}
#ifdef VERT_FN
VERT_FN_BODY
#endif
void main(){
  vec3 p=position; vec3 n=normal; vC=aColor; vM=aMat; vE=aExt; vUv=aUv; vL=position;
  float phase=0.0;
  #ifdef INST
    p*=iScl*iPos.w; n=normalize(n/iScl);
    p=qrot(iRot,p)+iPos.xyz; n=qrot(iRot,n); vC*=mix(iTint.rgb, vec3(1.0), step(0.5,aExt.z)); phase=iTint.w;
  #endif
  #ifdef VERT_FN
    vertFn(p,n,phase);
  #endif
  #ifdef FADE
    #ifdef INST
    float dd=length((modelMatrix*vec4(iPos.xyz,1.0)).xz-uFadeC.xz);
    float kIn = uFadeR.x>0.0 ? smoothstep(uFadeR.x*0.92, uFadeR.x*1.04, dd+ hash11(phase*13.1)*uFadeR.x*0.1) : 1.0;
    float kOut = 1.0-smoothstep(uFadeR.y*0.94, uFadeR.y*1.04, dd+ hash11(phase*7.7)*uFadeR.y*0.08);
    float kk=kIn*kOut;
    p=mix(iPos.xyz, p, kk);
    #endif
  #endif
  vec4 wp=modelMatrix*vec4(p,1.0);
  if(aExt.x>0.0){
    float ph=phase*6.28+wp.x*0.23+wp.z*0.19;
    float gust=0.65+0.55*sin(wp.x*0.07+wp.z*0.05-uTime*1.1)+0.2*sin(uTime*0.7+wp.z*0.13);
    float s=(sin(uTime*uWind.w+ph)*0.6+sin(uTime*uWind.w*2.31+ph*1.7)*0.25+0.45)*gust;
    wp.x+=uWind.x*aExt.x*uWind.z*s; wp.z+=uWind.y*aExt.x*uWind.z*s;
    wp.y-=aExt.x*uWind.z*s*s*0.12;
  }
  vW=wp.xyz; vN=normalize(mat3(modelMatrix)*n);
  gl_Position=projectionMatrix*viewMatrix*wp;
}
`;

const GLSL_UBER_FRAG = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vM; varying vec4 vE; varying vec2 vUv; varying vec3 vL;
${GLSL_COMMON}
${GLSL_SKY}
${GLSL_LIGHT}
vec3 noiseGrad(vec3 p){ float e=0.12; float n=vnoise(p); return vec3(vnoise(p+vec3(e,0,0))-n, vnoise(p+vec3(0,e,0))-n, vnoise(p+vec3(0,0,e))-n)/e; }
void bump(inout vec3 N, vec3 g, float k){ N=normalize(N - k*(g - N*dot(g,N))); }
uniform float uDetail; // world->detail scale
#ifdef FRAG_FN
FRAG_FN_BODY
#endif
void main(){
  if(uClipY>-1e5 && vW.y<uClipY) discard;
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  vec3 V=normalize(cameraPosition-vW);
  vec3 alb=max(vC,vec3(0.0)); float rough=clamp(vM.x,0.03,1.0), metal=clamp(vM.y,0.0,1.0), trans=clamp(vM.z,0.0,1.0), emit=max(vM.w,0.0); float ao=clamp(vE.w,0.0,1.0);
  int tex=int(vE.y+0.5);
  vec3 q=vW*uDetail;
  float lod=clamp(1.5-length(fwidth(q))*2.0,0.0,1.0);
  vec3 emitC=vec3(0.0);
  if(tex==1){ // bark / rough wood
    vec3 s=vec3(q.x*9.0,q.y*1.4,q.z*9.0); float n=fbm3_(s); alb*=0.6+0.8*n; bump(N,noiseGrad(s),0.25*lod);
  } else if(tex==2){ // brick courses
    float row=floor(vW.y*uDetail*4.0); float ang=atan(vL.z,vL.x)*6.0 + vL.x*2.0*uDetail;
    vec2 b=vec2(fract(ang*2.0+row*0.5), fract(vW.y*uDetail*4.0));
    float m=step(0.06,b.x)*step(0.14,b.y); alb*=mix(1.25, 0.75+0.5*hash12(vec2(floor(ang*2.0+row*0.5),row)), m*lod+(1.0-lod)*0.9);
  } else if(tex==3){ // sand ripples
    vec2 w=q.xz + vec2(fbm_(q.xz*0.7), fbm_(q.zx*0.7+3.0))*1.4;
    float f=sin(w.x*7.0+w.y*2.0); vec3 g=vec3(cos(w.x*7.0+w.y*2.0)*7.0, 0.0, cos(w.x*7.0+w.y*2.0)*2.0);
    bump(N,g,0.018*lod*clamp(N.y,0.0,1.0));
    alb*=0.93+0.14*vnoise(q*3.0) + 0.03*f*lod; alb*=0.96+0.08*hash13(floor(q*40.0));
  } else if(tex==4){ // grass / soil
    float n=fbm3_(q*1.7); float m=vnoise(q*14.0); alb*=0.65+0.7*n; alb*=1.0+(m-0.5)*0.5*lod; bump(N,noiseGrad(q*8.0),0.12*lod);
  } else if(tex==5){ // rock
    float n=fbm3_(q*1.3); float n2=fbm3_(q*6.0); alb*=0.55+0.7*n+0.3*(n2-0.5); bump(N,noiseGrad(q*3.0),0.35); bump(N,noiseGrad(q*11.0),0.2*lod); rough*=0.85+0.3*n2;
  } else if(tex==6){ // cobbles
    vec2 v=voronoi2(q.xz*2.2); float edge=smoothstep(0.03,0.16,v.y-v.x);
    alb*=mix(0.45,0.8+0.5*hash12(floor(q.xz*2.2)),edge); alb*=0.85+0.3*vnoise(q*9.0);
    vec3 g=noiseGrad(vec3(q.xz*4.4,0.0).xzy); bump(N,g,0.2*lod); rough=mix(0.9,rough,edge);
  } else if(tex==7){ // knit / weave fabric
    float u=vUv.x*uDetail*160.0, v=vUv.y*uDetail*110.0;
    float k=abs(sin(u+ (fract(v/6.2831)>0.5?1.2:-1.2)*cos(v)));
    float l=clamp(1.5-length(fwidth(vec2(u,v)))*0.5,0.0,1.0);
    alb*=mix(1.0, 0.72+0.45*k, l); alb*=0.9+0.2*vnoise(q*25.0); bump(N,noiseGrad(q*60.0),0.2*l);
  } else if(tex==9){ // lacquered turned wood
    float r=vL.x*0.9+vL.z*0.9; vec3 s=vec3(vL.x*70.0, vL.y*70.0, vL.z*6.0);
    float n=fbm3_(s*0.5); float rings=abs(fract((length(vL.xy-vec2(0.013,0.006))*900.0)+n*2.2)-0.5)*2.0;
    alb*=0.55+0.75*smoothstep(0.0,0.8,rings)+0.35*(n-0.5); alb*=0.9+0.2*vnoise(vec3(vL.x*1500.0,vL.y*1500.0,vL.z*90.0));
  } else if(tex==10){ // knurled / brushed brass
    float a=atan(vL.y,vL.x)*90.0, z=vL.z*1600.0;
    float k=sin(a+z)*sin(a-z); float l=clamp(1.5-length(fwidth(vec2(a,z)))*0.6,0.0,1.0);
    bump(N,noiseGrad(vL*2200.0),0.04); bump(N, vec3(cos(a+z),sin(a-z),k), 0.12*l);
  } else if(tex==11){ // roof tiles
    float u=vUv.x*60.0, v=vUv.y*9.0; float s=abs(sin(u*PI)); float row=fract(v);
    float l=clamp(1.5-length(fwidth(vec2(u,v)))*2.0,0.0,1.0);
    alb*=mix(1.0,(0.55+0.55*s)*(0.7+0.45*row),l); alb*=0.85+0.3*hash12(vec2(floor(u),floor(v)));
  } else if(tex==12){ // paint / plaster speckle
    alb*=0.9+0.2*fbm3_(q*3.0); bump(N,noiseGrad(q*20.0),0.05*lod);
  } else if(tex==13){ // foliage clumps
    float n=vnoise(q*7.0); alb*=0.55+0.9*n; bump(N,noiseGrad(q*6.0),0.5);
  } else if(tex==15){ // knitted wool: rows of stitches, loose fibres
    vec3 s=vec3(vL.x, vL.y, vL.z*0.35);
    float u=(s.x+s.z)*900.0, v=s.y*760.0+s.z*400.0;
    float st=abs(sin(u+1.1*sign(sin(u*0.5))*sin(v)))*(0.6+0.4*abs(sin(v*0.5)));
    float l=clamp(1.5-length(fwidth(vec2(u,v)))*0.55,0.0,1.0);
    alb*=mix(0.92, 0.62+0.62*st, l);
    alb*=0.86+0.28*fbm3_(s*140.0);
    bump(N,noiseGrad(s*260.0),0.22); bump(N,noiseGrad(s*620.0),0.2*l);
    vec3 fz=normalize(cameraPosition-vW);
    emitC+=alb*uSunColor*pow(1.0-clamp(dot(N,fz),0.0,1.0),3.0)*0.09;
  } else if(tex==14){ // skin: pores, fine creases, uneven warmth
    float l=clamp(1.5-length(fwidth(vL))*1400.0,0.0,1.0);
    float n=fbm3_(vL*260.0); alb*=0.9+0.2*n; alb.r*=1.0+0.06*(vnoise(vL*90.0)-0.5);
    bump(N,noiseGrad(vL*750.0),0.1*l); bump(N,noiseGrad(vec3(vL.x*220.0,vL.y*220.0,vL.z*900.0)),0.06*l); rough*=0.85+0.3*vnoise(vL*500.0);
  }
  #ifdef FRAG_FN
    fragFn(alb, N, rough, metal, trans, emit, emitC, ao);
  #endif
  vec3 col=shadeSurface(vW,N,V,alb,rough,metal,trans,ao);
  col+=max(vC,vec3(0.0))*emit+emitC; col=max(col,vec3(0.0));
  col=applyFog(col,vW,cameraPosition);
  float depth=-(viewMatrix*vec4(vW,1.0)).z;
  gl_FragColor=vec4(col,depth);
}
`;

const GLSL_DEPTH_FRAG = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vM; varying vec4 vE; varying vec2 vUv; varying vec3 vL;
void main(){ gl_FragColor=vec4(gl_FragCoord.z); }
`;

const SKY_VERT = /* glsl */`
varying vec2 vNdc; void main(){ vNdc=position.xy; gl_Position=vec4(position.xy,0.0,1.0); }
`;

const FSQ_GEO = (() => {
  let g = null;
  return () => {
    if (!g) {
      g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    }
    return g;
  };
})();

const FSQ_CAM = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function fsqScene(material) {
  const s = new THREE.Scene();
  const m = new THREE.Mesh(FSQ_GEO(), material);
  m.frustumCulled = false;
  s.add(m);
  return s;
}
function runPass(renderer, scene, target, clear = false) {
  renderer.setRenderTarget(target);
  if (clear) renderer.clear();
  renderer.render(scene, FSQ_CAM);
}

const WHITE_TEX = (() => {
  let t = null;
  return () => {
    if (!t) { t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; }
    return t;
  };
})();

class World {
  constructor(opts = {}) {
    this.name = opts.name || 'world';
    this.scene = new THREE.Scene();
    this.scene.matrixAutoUpdate = true;
    this.animators = [];
    this.casters = [];
    this.waters = [];
    const sun = new THREE.Vector3(...(opts.sunDir || [0.4, 0.6, 0.5])).normalize();
    const v3 = (c) => ({ value: new THREE.Vector3(...c) });
    const v4 = (c) => ({ value: new THREE.Vector4(...c) });
    const f = (x) => ({ value: x });
    this.u = {
      uTime: f(0), uSeed: f(0), uClipY: f(-1e9), uCaustic: f(opts.caustic || 0), uDetail: f(opts.detail || 1),
      uSunDir: { value: sun }, uSunColor: v3(opts.sunColor || [3, 2.8, 2.5]),
      uZen: v3(opts.zen || [0.12, 0.3, 0.72]), uHor: v3(opts.hor || [0.55, 0.72, 0.9]), uSkyGnd: v3(opts.skyGnd || [0.25, 0.22, 0.18]),
      uGlow: v4(opts.glow || [0.12, 0.4, 20, 0.55]),
      uCloud: v4(opts.cloud || [0.0, 1.0, 0.01, 0.2]), uCloudLit: v3(opts.cloudLit || [1.1, 1.05, 1.0]), uCloudDark: v3(opts.cloudDark || [0.5, 0.56, 0.68]),
      uStars: f(opts.stars || 0),
      uSkyAmb: v3(opts.skyAmb || [0.32, 0.45, 0.65]), uGndAmb: v3(opts.gndAmb || [0.22, 0.18, 0.12]),
      uFogColor: v3(opts.fogColor || [0.55, 0.68, 0.85]), uFogSun: v3(opts.fogSun || [0.1, 0.07, 0.03]),
      uFog: v4(opts.fog || [0.002, 0.0, 0, 1]),
      uWind: v4(opts.wind || [1, 0.3, 1, 2.0]),
      uShadowMap: { value: WHITE_TEX() }, uShadowMat: { value: new THREE.Matrix4() }, uShadow: v4([0, 1 / 2048, 1.5, 0.02]),
      uLamp0: v4([0, 0, 0, 0]), uLamp1: v4([0, 0, 0, 0]), uLamp2: v4([0, 0, 0, 0]), uLamp3: v4([0, 0, 0, 0]),
      uLampC0: v3([0, 0, 0]), uLampC1: v3([0, 0, 0]), uLampC2: v3([0, 0, 0]), uLampC3: v3([0, 0, 0]),
    };
    this.matCache = new Map();
    // sky
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { ...this.u, uInvVP: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() }, ...(opts.skyUniforms || {}) },
      vertexShader: SKY_VERT,
      fragmentShader: `varying vec2 vNdc; uniform mat4 uInvVP; uniform vec3 uCamPos;\n${GLSL_COMMON}\n${GLSL_SKY}\n${opts.skyExtra || ''}
      void main(){ vec4 a=uInvVP*vec4(vNdc,1.0,1.0); vec3 d=normalize(a.xyz/a.w-uCamPos);
        vec3 c=skyColor(d);
        ${opts.skyMain || ''}
        gl_FragColor=vec4(c, 5000.0); }`,
      depthTest: false, depthWrite: false,
    });
    this.skyScene = fsqScene(this.skyMat);
    this.shadowRT = null;
    this.reflRT = null;
  }

  // variants: {inst, fade, vertFn, fragFn, uniforms, side}
  material(o = {}) {
    const key = JSON.stringify([!!o.inst, !!o.fade, o.vertFn || '', o.fragFn || '', o.side ?? 2, o.key || '']);
    if (!o.uniforms && this.matCache.has(key)) return this.matCache.get(key);
    const defines = {};
    if (o.inst) defines.INST = 1;
    if (o.fade) defines.FADE = 1;
    let vs = GLSL_UBER_VERT, fs = GLSL_UBER_FRAG;
    if (o.vertFn) { defines.VERT_FN = 1; vs = vs.replace('VERT_FN_BODY', o.vertFn); }
    if (o.fragFn) { defines.FRAG_FN = 1; fs = fs.replace('FRAG_FN_BODY', o.fragFn); }
    const uniforms = { ...this.u, ...(o.uniforms || {}) };
    if (o.fade) { uniforms.uFadeC = o.fadeC; uniforms.uFadeR = { value: new THREE.Vector2(...o.fade) }; }
    const mat = new THREE.ShaderMaterial({ defines, uniforms, vertexShader: vs, fragmentShader: fs, side: o.side ?? THREE.DoubleSide });
    mat.userData.depth = new THREE.ShaderMaterial({ defines, uniforms, vertexShader: vs, fragmentShader: GLSL_DEPTH_FRAG, side: THREE.DoubleSide });
    if (!o.uniforms) this.matCache.set(key, mat);
    return mat;
  }

  add(geo, o = {}) {
    if (geo instanceof GB) geo = geo.build();
    const mesh = new THREE.Mesh(geo, o.material || this.material(o));
    if (o.pos) mesh.position.set(...o.pos);
    mesh.frustumCulled = o.cull ?? true;
    (o.parent || this.scene).add(mesh);
    if (o.shadow !== false) this.casters.push(mesh);
    return mesh;
  }

  // list: [{p:[x,y,z], q:Quaternion|yaw, s:number, sc:[sx,sy,sz], c:[r,g,b], ph:number}]
  instances(geo, list, o = {}) {
    if (geo instanceof GB) geo = geo.build();
    const g = new THREE.InstancedBufferGeometry();
    for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    g.setIndex(geo.index);
    const n = list.length;
    const P = new Float32Array(n * 4), R = new Float32Array(n * 4), T = new Float32Array(n * 4), S = new Float32Array(n * 3);
    const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const box = new THREE.Box3();
    for (let i = 0; i < n; i++) {
      const it = list[i];
      P.set([it.p[0], it.p[1], it.p[2], it.s ?? 1], i * 4);
      if (typeof it.q === 'number' || it.q === undefined) q.setFromAxisAngle(up, it.q || 0); else q.copy(it.q);
      R.set([q.x, q.y, q.z, q.w], i * 4);
      const c = it.c || [1, 1, 1];
      T.set([c[0], c[1], c[2], it.ph ?? (i * 0.6180339) % 1], i * 4);
      S.set(it.sc || [1, 1, 1], i * 3);
      box.expandByPoint(_v.set(it.p[0], it.p[1], it.p[2]));
    }
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(P, 4));
    g.setAttribute('iRot', new THREE.InstancedBufferAttribute(R, 4));
    g.setAttribute('iTint', new THREE.InstancedBufferAttribute(T, 4));
    g.setAttribute('iScl', new THREE.InstancedBufferAttribute(S, 3));
    g.instanceCount = n;
    const sph = new THREE.Sphere(); box.getBoundingSphere(sph);
    geo.computeBoundingSphere();
    sph.radius += geo.boundingSphere.radius * 3 + 1;
    g.boundingSphere = sph;
    const mesh = new THREE.Mesh(g, o.material || this.material({ ...o, inst: true }));
    mesh.frustumCulled = o.cull ?? true;
    (o.parent || this.scene).add(mesh);
    if (o.shadow !== false) this.casters.push(mesh);
    return mesh;
  }

  setShadow(center, radius, size = 2048, { soft = 1.6, bias = null, depth = 4 } = {}) {
    const cam = new THREE.OrthographicCamera(-radius, radius, radius, -radius, radius * 0.1, radius * (depth + 2));
    this.shadow = { cam, center: new THREE.Vector3(...center), radius, size, soft, bias: bias ?? radius * 0.0015, depth };
  }
  _renderShadow(renderer) {
    const s = this.shadow;
    if (!this.shadowRT || this.shadowRT.width !== s.size) {
      this.shadowRT?.dispose();
      this.shadowRT = new THREE.WebGLRenderTarget(s.size, s.size, { type: THREE.UnsignedByteType, depthBuffer: true });
      this.shadowRT.depthTexture = new THREE.DepthTexture(s.size, s.size, THREE.UnsignedIntType);
      this.shadowRT.depthTexture.minFilter = this.shadowRT.depthTexture.magFilter = THREE.NearestFilter;
    }
    const cam = s.cam;
    cam.position.copy(this.u.uSunDir.value).multiplyScalar(s.radius * (s.depth * 0.5 + 1)).add(s.center);
    cam.up.set(0, 1, 0); if (Math.abs(this.u.uSunDir.value.y) > 0.99) cam.up.set(0, 0, 1);
    cam.lookAt(s.center); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    this.u.uShadow.value.x = 0;
    const saved = [];
    const casterSet = new Set(this.casters);
    this.scene.traverse((o) => {
      if (o.isMesh || o.isPoints) {
        saved.push([o, o.material, o.visible]);
        if (casterSet.has(o)) o.material = o.material.userData.depth || o.material;
        else o.visible = false;
      }
    });
    this.u.uShadowMap.value = WHITE_TEX();
    renderer.setRenderTarget(this.shadowRT);
    renderer.clear();
    renderer.render(this.scene, cam);
    for (const [o, m, v] of saved) { o.material = m; o.visible = v; }
    const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.u.uShadowMat.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    this.u.uShadowMap.value = this.shadowRT.depthTexture;
    this.u.uShadow.value.set(1, 1 / s.size, s.soft, s.bias);
  }

  update(t) {
    this.u.uTime.value = t;
    for (const a of this.animators) a(t);
  }

  // render into target with camera. Assumes update(t) already called.
  render(renderer, camera, target, { shadow = true, seed = 0 } = {}) {
    camera.updateMatrixWorld();
    this.u.uSeed.value = seed;
    if (this.shadow && shadow) this._renderShadow(renderer);
    // planar reflections for water surfaces
    for (const w of this.waters) if (w.planar) this._renderReflection(renderer, camera, target, w);
    renderer.setRenderTarget(target);
    renderer.clear();
    const ac = renderer.autoClear; renderer.autoClear = false;
    this._renderSky(renderer, camera);
    renderer.render(this.scene, camera);
    renderer.autoClear = ac;
  }
  _renderSky(renderer, camera) {
    const su = this.skyMat.uniforms;
    su.uInvVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    su.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
    renderer.render(this.skyScene, FSQ_CAM);
  }
  _renderReflection(renderer, camera, target, w) {
    const W = Math.max(64, Math.round((target?.width || 1024) * 0.6)), H = Math.max(64, Math.round((target?.height || 1024) * 0.6));
    if (!w.rt || w.rt.width !== W || w.rt.height !== H) {
      w.rt?.dispose();
      w.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    }
    const y = w.y;
    const mc = this._mirrorCam || (this._mirrorCam = new THREE.PerspectiveCamera());
    camera.updateMatrixWorld();
    // mirrored view (V*R) with a flipped projection y so triangle winding stays correct
    const R = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1);
    const F = new THREE.Matrix4().makeScale(1, -1, 1);
    mc.matrixAutoUpdate = false; mc.matrixWorldAutoUpdate = false;
    mc.matrixWorld.multiplyMatrices(R, camera.matrixWorld);
    mc.matrixWorldInverse.copy(mc.matrixWorld).invert();
    mc.projectionMatrix.multiplyMatrices(F, camera.projectionMatrix);
    mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
    const hidden = this.waters.map((x) => { const v = x.mesh.visible; x.mesh.visible = false; return v; });
    this.u.uClipY.value = y - 0.02;
    renderer.setRenderTarget(w.rt);
    renderer.clear();
    const ac = renderer.autoClear; renderer.autoClear = false;
    this._renderSky(renderer, mc);
    renderer.render(this.scene, mc);
    renderer.autoClear = ac;
    this.u.uClipY.value = -1e9;
    this.waters.forEach((x, i) => (x.mesh.visible = hidden[i]));
    w.mat.uniforms.uRefl.value = w.rt.texture;
  }

  // water surface at height y. geo defaults to a large plane. o: {deep, shallow, ripple, speed, flow, planar, foam (glsl), alpha}
  water(o = {}) {
    const size = o.size || [200, 200];
    const g = o.geo || new THREE.PlaneGeometry(size[0], size[1], 1, 1).rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        ...this.u,
        uDeep: { value: new THREE.Vector3(...(o.deep || [0.01, 0.07, 0.09])) },
        uShallow: { value: new THREE.Vector3(...(o.shallow || [0.03, 0.18, 0.16])) },
        uRip: { value: new THREE.Vector4(o.scale || 1, o.ripple ?? 0.08, o.speed ?? 0.6, o.reflect ?? 1) },
        uFlow: { value: new THREE.Vector2(...(o.flow || [0, 0])) },
        uRefl: { value: WHITE_TEX() }, uHasRefl: { value: o.planar ? 1 : 0 },
        uFoamC: { value: new THREE.Vector3(...(o.foamColor || [0.75, 0.8, 0.82])) },
      },
      vertexShader: `varying vec3 vW; varying vec4 vClip; varying vec3 vL; void main(){ vL=position; vec4 wp=modelMatrix*vec4(position,1.0); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; vClip=gl_Position; }`,
      fragmentShader: `varying vec3 vW; varying vec4 vClip; varying vec3 vL;
        ${GLSL_COMMON}\n${GLSL_SKY}\n${GLSL_LIGHT}
        uniform vec3 uDeep,uShallow,uFoamC; uniform vec4 uRip; uniform vec2 uFlow; uniform sampler2D uRefl; uniform float uHasRefl;
        float H(vec2 p){ p*=uRip.x; float t=uTime*uRip.z; p-=uFlow*uTime;
          return fbm_(p*0.9+vec2(t*0.31,t*0.17))+0.5*fbm_(p*2.3-vec2(t*0.43,-t*0.23))+0.16*vnoise2(p*7.0+t*1.3); }
        ${o.foam || 'float foamMask(vec2 p){ return 0.0; }'}
        ${o.surf || 'void surfFn(vec2 p, inout vec3 N, inout float F, inout vec3 body, inout float blur){}'}
        void main(){
          vec3 V=normalize(cameraPosition-vW);
          float dist=length(cameraPosition-vW);
          vec2 p=vW.xz; float e=0.12/uRip.x;
          float h=H(p); vec3 N=normalize(vec3(-(H(p+vec2(e,0))-h)/e, 1.0/(uRip.y/uRip.x+1e-4), -(H(p+vec2(0,e))-h)/e));
          float nov=clamp(dot(N,V),0.0,1.0);
          float F=0.02+0.98*pow(1.0-nov,5.0);
          float blur=0.6; vec3 bodyC=mix(uDeep,uShallow,pow(nov,1.5));
          surfFn(p,N,F,bodyC,blur);
          vec3 R=reflect(-V,N); R.y=abs(R.y);
          vec3 refl=skyColor(R);
          if(uHasRefl>0.5){ vec2 uv=vClip.xy/vClip.w*0.5+0.5; vec2 off=N.xz*0.09;
            refl=textureLod(uRefl, vec2(uv.x, 1.0-uv.y)+off, blur).rgb;
            if(blur>1.0){ vec2 o2=vec2(0.0,0.004*(blur-1.0)); refl=(refl+textureLod(uRefl, vec2(uv.x,1.0-uv.y)+off+o2*2.0, blur).rgb+textureLod(uRefl, vec2(uv.x,1.0-uv.y)+off-o2*2.0, blur).rgb)/3.0; } }
          float sh=sunShadow(vW,vec3(0,1,0));
          vec3 body=bodyC*(uSkyAmb+uSunColor*0.25*sh);
          body+=bodyC*(lampLight(vW,vec3(0,1,0),uLamp0,uLampC0)+lampLight(vW,vec3(0,1,0),uLamp1,uLampC1)+lampLight(vW,vec3(0,1,0),uLamp2,uLampC2)+lampLight(vW,vec3(0,1,0),uLamp3,uLampC3));
          vec3 col=mix(body, refl*uRip.w, F);
          vec3 Hh=normalize(V+uSunDir); col+=uSunColor*pow(max(dot(N,Hh),0.0),420.0)*3.0*sh;
          float f=foamMask(p);
          if(f>0.001){ float n=fbm_(p*uRip.x*3.0+uTime*0.25)+0.35*vnoise2(p*uRip.x*17.0-uTime); float m=smoothstep(0.85-f*0.75, 1.15-f*0.6, n);
            col=mix(col, uFoamC*(uSunColor*0.28*sh+uSkyAmb), m*min(f*1.5,1.0)); }
          col=applyFog(col,vW,cameraPosition);
          gl_FragColor=vec4(col, -(viewMatrix*vec4(vW,1.0)).z);
        }`,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(...(o.pos || [0, 0, 0]));
    this.scene.add(mesh);
    const w = { mesh, mat, planar: !!o.planar, y: (o.pos || [0, 0, 0])[1] };
    this.waters.push(w);
    return w;
  }

  // soft particles. motion: GLSL body setting `vec3 pos; float size; float alpha;` from seed vec4 s, time t
  particles(count, o) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const r = rng(o.seed || 7);
    const S = new Float32Array(count * 4), A = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      S.set([r(), r(), r(), r()], i * 4);
      A.set(o.attr ? o.attr(i, r) : [0, 0, 0, 0], i * 4);
    }
    g.setAttribute('iS', new THREE.InstancedBufferAttribute(S, 4));
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4));
    g.instanceCount = count;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...this.u, uColor: { value: new THREE.Vector3(...(o.color || [1, 1, 1])) }, uAlpha: { value: o.alpha ?? 1 }, ...(o.uniforms || {}) },
      vertexShader: `attribute vec4 iS; attribute vec4 iA; uniform float uTime; uniform vec3 uSunDir; varying vec2 vQ; varying float vA; varying vec3 vW; varying vec4 vSeed; varying vec3 vTint;
        ${GLSL_COMMON}
        ${o.vertPre || ''}
        void main(){
          vec4 s=iS; vec4 a=iA; float t=uTime; vec3 pos=vec3(0.0); float size=0.1; float alpha=1.0; float stretch=1.0; float spin=0.0; vec3 tint=vec3(1.0); vec3 axis=vec3(0.0,1.0,0.0);
          ${o.motion}
          vec4 wp=modelMatrix*vec4(pos,1.0);
          vec4 mv=viewMatrix*wp;
          vec2 q=position.xy;
          float c=cos(spin), sn=sin(spin);
          vec2 rq=mat2(c,sn,-sn,c)*q;
          if(stretch!=1.0){ vec3 va=(viewMatrix*vec4(axis,0.0)).xyz; vec2 d=normalize(va.xy+vec2(1e-5)); mv.xy+=d*q.y*size*stretch + vec2(-d.y,d.x)*q.x*size; }
          else mv.xy+=rq*size;
          vQ=q; vA=alpha; vW=wp.xyz; vSeed=s; vTint=tint;
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: `varying vec2 vQ; varying float vA; varying vec3 vW; varying vec4 vSeed; varying vec3 vTint;
        ${GLSL_COMMON}\n${GLSL_SKY}\n${GLSL_LIGHT}
        uniform vec3 uColor; uniform float uAlpha;
        void main(){
          float r=length(vQ); vec3 col=uColor*vTint; float al=vA*uAlpha;
          ${o.frag || `al*=smoothstep(1.0,0.2,r); col*=uSkyAmb+uSunColor*0.35;`}
          if(al<0.002) discard;
          col=applyFog(col,vW,cameraPosition);
          gl_FragColor=vec4(col, al);
        }`,
      transparent: true, depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: o.additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = o.order ?? 5;
    (o.parent || this.scene).add(mesh);
    return mesh;
  }
}

// terrain grid over [x0,x1]x[z0,z1], heights from h(x,z), material from mat(x,z,y,slope)
function terrain(x0, x1, z0, z1, nx, nz, h, mat) {
  const gb = new GB();
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
  const H = new Float32Array((nx + 3) * (nz + 3));
  for (let j = -1; j <= nz + 1; j++) for (let i = -1; i <= nx + 1; i++) H[(j + 1) * (nx + 3) + i + 1] = h(x0 + i * dx, z0 + j * dz);
  const at = (i, j) => H[(j + 1) * (nx + 3) + i + 1];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * dx, z = z0 + j * dz, y = at(i, j);
    const sx = (at(i + 1, j) - at(i - 1, j)) / (2 * dx), sz = (at(i, j + 1) - at(i, j - 1)) / (2 * dz);
    const n = [-sx, 1, -sz];
    const slope = Math.hypot(sx, sz);
    const curv = (at(i + 1, j) + at(i - 1, j) + at(i, j + 1) + at(i, j - 1)) / 4 - y;
    gb.vert([x, y, z], n, mat(x, z, y, slope, curv), x, z);
  }
  const row = nx + 1;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * row + i;
    gb.quad(a, a + row, a + row + 1, a + 1);
  }
  return gb;
}

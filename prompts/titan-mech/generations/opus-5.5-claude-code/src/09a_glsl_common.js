// ===================================================================================
// 09a GLSL — shared chunks: hashing, noise, PBR, sky model, crater SDF
// ===================================================================================
const GLSL_COMMON = `
#define PI 3.14159265359
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3=fract(p3*.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec3 hash33(vec3 p3){ p3=fract(p3*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
float hash11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float ign(vec2 px){ return fract(52.9829189*fract(dot(px,vec2(0.06711056,0.00583715)))); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  float a=hash12(i), b=hash12(i+vec2(1,0)), c=hash12(i+vec2(0,1)), d=hash12(i+vec2(1,1));
  return mix(mix(a,b,u.x),mix(c,d,u.x),u.y)*2.-1.; }
float vnoise3(vec3 p){ vec3 i=floor(p), f=fract(p); vec3 u=f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),u.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),u.x),u.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),u.x),mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),u.x),u.y),u.z)*2.-1.; }
float fbmv(vec2 p, int oct){ float s=0., a=0.5; for(int i=0;i<8;i++){ if(i>=oct) break; s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(3.1,1.7); a*=0.5; } return s; }
// voronoi: returns (F1, F2-F1, cell id)
vec3 voronoi(vec2 x){ vec2 n=floor(x), f=fract(x); float f1=8., f2=8.; float id=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec2 o=hash22(n+g)*0.85+0.075; vec2 r=g+o-f; float d=dot(r,r);
    if(d<f1){ f2=f1; f1=d; id=hash12(n+g+7.3); } else if(d<f2) f2=d; }
  f1=sqrt(f1); f2=sqrt(f2); return vec3(f1, f2-f1, id); }
// accurate voronoi edge distance
vec3 voronoiEdge(vec2 x){ vec2 n=floor(x), f=fract(x); vec2 mg, mr; float md=8.; float id=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec2 o=hash22(n+g)*0.85+0.075; vec2 r=g+o-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; id=hash12(n+g+7.3);} }
  md=8.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j); vec2 o=hash22(n+g)*0.85+0.075; vec2 r=g+o-f; if(dot(mr-r,mr-r)>0.00001) md=min(md, dot(0.5*(mr+r), normalize(r-mr))); }
  return vec3(md, length(mr), id); }

// ---- PBR ----
float D_GGX(float NoH, float a){ float a2=a*a; float f=(NoH*a2-NoH)*NoH+1.0; return a2/(PI*f*f+1e-7); }
float V_Smith(float NoV, float NoL, float a){ float a2=a*a; float gv=NoL*sqrt(NoV*NoV*(1.0-a2)+a2); float gl=NoV*sqrt(NoL*NoL*(1.0-a2)+a2); return 0.5/(gv+gl+1e-5); }
vec3 F_Schlick(vec3 f0, float VoH){ float f=pow(1.0-VoH,5.0); return f0+(1.0-f0)*f; }
vec3 F_SchlickR(vec3 f0, float NoV, float r){ return f0+(max(vec3(1.0-r),f0)-f0)*pow(1.0-NoV,5.0); }
// returns radiance contribution factor (multiply by light radiance)
vec3 shadePBR(vec3 n, vec3 v, vec3 l, vec3 albedo, float rough, float metal){
  vec3 h=normalize(v+l); float NoL=max(dot(n,l),0.0); if(NoL<=0.0) return vec3(0);
  float NoV=max(dot(n,v),1e-3), NoH=max(dot(n,h),0.0), VoH=max(dot(v,h),0.0);
  float a=max(rough*rough,0.002); vec3 f0=mix(vec3(0.04),albedo,metal);
  vec3 F=F_Schlick(f0,VoH); vec3 spec=D_GGX(NoH,a)*V_Smith(NoV,NoL,a)*F;
  vec3 diff=(1.0-F)*(1.0-metal)*albedo/PI;
  return (diff+spec)*NoL;
}
// ---- tone ----
vec3 acesFit(vec3 c){
  const mat3 inM=mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
  const mat3 outM=mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
  c=inM*c; vec3 a=c*(c+0.0245786)-0.000090537; vec3 b=c*(0.983729*c+0.4329510)+0.238081; c=a/b; return clamp(outM*c,0.,1.); }
float luma(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }

// ---- foot crater SDF (must match JS) ----
float sdCap(vec2 p, vec2 a, vec2 b, float r){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
float sminf(float a, float b, float k){ float h=clamp(0.5+0.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float footSDF(vec2 p){
  float d=sdCap(p,vec2(-2.3,0.),vec2(0.7,0.),1.75);
  d=sminf(d,sdCap(p,vec2(0.9,0.),vec2(5.3,-2.55),0.92),0.5);
  d=sminf(d,sdCap(p,vec2(1.0,0.),vec2(6.0,0.),1.0),0.5);
  d=sminf(d,sdCap(p,vec2(0.9,0.),vec2(5.3,2.55),0.92),0.5);
  d=sminf(d,sdCap(p,vec2(-2.6,0.),vec2(-4.5,0.),0.72),0.5);
  return d; }
// A=(x,z,yaw,s) B=(e,t0,seed,-)
float craterH(vec4 A, vec4 B, vec2 xz, float t){
  float age=t-B.y; if(age<0.0) return 0.0; vec2 dd=xz-A.xy; float r2=dot(dd,dd); if(r2>900.0) return 0.0;
  float cs=cos(-A.z), sn=sin(-A.z); vec2 l=vec2(dd.x*cs-dd.y*sn, dd.x*sn+dd.y*cs)/A.w;
  float d=footSDF(l)*A.w; float g=smoothstep(0.0,0.16,age); float e=B.x;
  float ang=atan(dd.y,dd.x); float r=sqrt(r2);
  float rimN=0.65+0.7*(0.5+0.5*sin(ang*7.0+B.z*13.0)*cos(ang*3.0-B.z*5.0));
  float h=-0.85*e*smoothstep(0.35,-0.9,d);
  h+=0.42*e*rimN*exp(-pow((d-0.75)/0.75,2.0));
  h-=0.22*e*exp(-max(d,0.0)/5.5)*smoothstep(-0.5,1.5,d)*smoothstep(30.0,10.0,r);
  h+=0.12*e*exp(-pow((d-2.2)/1.4,2.0))*max(0.0,sin(ang*11.0+B.z*7.0));
  return h*g; }
`;

// sky model: shared between env-map baking, background, and fog
const GLSL_SKY = `
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uSkyTime; uniform vec4 uVolc[6];
vec3 skyColor(vec3 d, bool withSun){
  d=normalize(d); vec3 s=uSunDir; float y=d.y;
  float cosS=dot(d,s); vec2 dh=normalize(d.xz+1e-6), sh=normalize(s.xz); float az=dot(dh,sh);
  // base clear-sky gradient (dusky)
  float hz=exp(-max(y,0.0)*7.0);
  vec3 zenith=vec3(0.035,0.045,0.075), horizon=vec3(0.42,0.24,0.14);
  vec3 col=mix(zenith,horizon,hz);
  float sunGlow=pow(max(az,0.0),6.0)*exp(-max(y,0.0)*9.0);
  col+=vec3(1.4,0.55,0.18)*sunGlow*1.2 + vec3(1.0,0.45,0.15)*pow(max(cosS,0.0),180.0)*8.0;
  col+=vec3(0.9,0.38,0.12)*pow(max(cosS,0.0),12.0)*0.8;
  // storm ceiling: cloud plane
  if(y>0.0){
    float H=2600.0; float t=H/max(y,0.02); vec2 p=d.xz*t*0.00055 + vec2(uSkyTime*0.004, uSkyTime*0.0015);
    float n=fbmv(p,6)+0.5*fbmv(p*2.7+3.1,4);
    float cov=smoothstep(-0.32,0.22,n+0.12-0.25*smoothstep(0.0,0.5,y)*0.0);
    float thin=smoothstep(-0.35,0.05,n+0.12)*(1.0-cov);
    float dist=t; float fade=exp(-dist*0.00003);
    // underside lighting from low sun: copper near sun azimuth, cold slate elsewhere
    float lit=pow(max(az*0.5+0.5,0.0),3.0);
    vec3 under=mix(vec3(0.055,0.05,0.055), vec3(0.75,0.30,0.10), lit*0.9);
    under+=vec3(1.2,0.5,0.16)*pow(max(az,0.0),10.0)*0.9;
    // cloud relief
    float relief=fbmv(p*5.0+7.0,3)*0.5+0.5; under*=0.55+0.8*relief;
    // volcano glow on cloud base
    vec2 cp=d.xz*t; for(int i=0;i<6;i++){ float vd=length(cp-uVolc[i].xy); under+=vec3(1.0,0.22,0.04)*uVolc[i].w*0.55*exp(-vd*vd/(uVolc[i].z*uVolc[i].z*1.5)); }
    vec3 cloud=under*(1.0+thin*0.6);
    float cloudA=mix(cov, cov*0.7, 1.0-fade)*smoothstep(0.0,0.06,y);
    // silver lining at edges near sun
    cloud+=vec3(1.3,0.6,0.25)*thin*pow(max(cosS,0.0),8.0)*2.0;
    col=mix(col, cloud, cloudA);
    // horizon haze blend
    col=mix(col, horizon*0.8+vec3(1.1,0.45,0.15)*sunGlow*0.7, exp(-y*10.0)*0.6);
  } else {
    // below horizon: hazy ground
    vec3 g=mix(horizon*0.5, vec3(0.05,0.04,0.035), smoothstep(0.0,-0.25,y));
    g+=vec3(0.8,0.3,0.1)*sunGlow*0.5;
    col=g;
  }
  if(withSun){ float sd=smoothstep(0.99994,0.99998,cosS); col+=vec3(60.0,28.0,11.0)*sd; }
  return col;
}
`;

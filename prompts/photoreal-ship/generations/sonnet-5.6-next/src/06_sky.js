// ---------------------------------------------------------------------------
// Sky composition, raymarched volumetric clouds, cloud shadows, night sky
// and the image-based-lighting probes built from the live sky.
// ---------------------------------------------------------------------------
const GLSL_SKY = `
#ifndef HAS_SKYLUT
#define HAS_SKYLUT
uniform sampler2D uSkyLUT;
#endif
uniform sampler2D uCloudDome;
uniform vec3 uSunDir, uMoonDir, uSunE, uMoonE, uNightSky;
uniform float uOvercast;
vec2 domeUV(vec3 d){ float el = asin(clamp(d.y,-1.0,1.0)); return vec2(atan(d.z,d.x)/TAU+0.5, sqrt(clamp(el/(PI*0.5),0.0,1.0))); }
vec3 skyViewS(float row, vec3 dir, vec3 L){
  float el = asin(clamp(dir.y,-1.0,1.0));
  vec2 h = normalize(dir.xz + vec2(1e-5,0.0)), hl = normalize(L.xz + vec2(1e-5,0.0));
  float az = acos(clamp(dot(h,hl),-1.0,1.0));
  float v = 0.5 + 0.5*sign(el)*sqrt(abs(el)/(PI*0.5));
  float y = (row + clamp(v*160.0, 0.5, 159.5))/321.0;
  return textureLod(uSkyLUT, vec2(az/PI*(255.0/256.0)+0.5/256.0, y), 0.0).rgb;
}
vec3 skyAtmos(vec3 dir){
  vec3 c = skyViewS(0.0, dir, uSunDir)*uSunE + skyViewS(160.0, dir, uMoonDir)*uMoonE;
  c += uNightSky*(1.0 + 1.4*pow(1.0-clamp(dir.y,0.0,1.0), 6.0));
  float l = dot(c, vec3(0.2126,0.7152,0.0722));
  return mix(c, vec3(l)*vec3(0.92,0.97,1.05)*0.42, uOvercast);
}
vec3 skyEnv(vec3 dir, float lod){
  vec3 d = dir; d.y = max(d.y, 0.002); d = normalize(d);
  vec4 c = textureLod(uCloudDome, domeUV(d), lod);
  return skyAtmos(d)*c.a + c.rgb;
}
`;

const GLSL_NIGHT = `
uniform float uStarVis, uMoonPhase, uPixelAngle;
uniform vec3 uMoonTrans, uSunTrans;
vec3 starField(vec3 d, float t){
  vec3 a = abs(d); vec2 uv; float face;
  if(a.x>a.y && a.x>a.z){ uv=d.yz/a.x; face = d.x>0.0?0.0:1.0; } else if(a.y>a.z){ uv=d.xz/a.y; face=d.y>0.0?2.0:3.0; } else { uv=d.xy/a.z; face=d.z>0.0?4.0:5.0; }
  vec3 col = vec3(0.0);
  for(int L=0; L<2; L++){
    float N = L==0 ? 130.0 : 310.0;
    vec2 g = uv*N; vec2 cell = floor(g);
    vec3 h = hash33(vec3(cell, face*17.0+float(L)*91.0));
    if(h.z > (L==0?0.55:0.72)){
      vec2 sp = cell + 0.2 + 0.6*hash22(cell+face*7.0+float(L)*3.0);
      vec2 df = (g - sp)/N; float dist = length(df)/(1.0+dot(uv,uv)*0.35);
      float sig = max(uPixelAngle*0.62, 0.00032);
      float m = pow(hash12(cell*1.7+face+float(L)), L==0?9.0:6.0)*(L==0?1.0:0.22) + 0.012;
      float tw = 1.0 + 0.35*sin(t*(7.0+9.0*h.x)+h.y*40.0)*(1.0-clamp(d.y*2.0,0.0,1.0));
      vec3 tint = mix(vec3(0.72,0.82,1.0), vec3(1.0,0.84,0.66), smoothstep(0.2,0.9,h.x));
      col += tint*m*tw*exp(-dist*dist/(2.0*sig*sig))*(0.0007*0.0007)/(sig*sig)*0.55;
    }
  }
  return col;
}
float mwNoise(vec3 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*vnoise3(p); p*=2.13; a*=0.55; } return s; }
vec3 milkyWay(vec3 d){
  vec3 pole = normalize(vec3(0.42,0.34,-0.84));
  vec3 e1 = normalize(cross(pole, vec3(0.0,1.0,0.0))), e2 = cross(pole,e1);
  float lat = asin(clamp(dot(d,pole),-1.0,1.0)); float lon = atan(dot(d,e2), dot(d,e1));
  float band = exp(-lat*lat/0.018);
  float bulge = 1.0 + 1.6*exp(-pow(lon-1.9,2.0)/0.5 - lat*lat/0.03);
  float n = mwNoise(d*9.0), n2 = mwNoise(d*23.0+7.0);
  float dust = smoothstep(0.42,0.68, mwNoise(d*14.0+vec3(3.0))) * exp(-pow(lat+0.015*sin(lon*3.0),2.0)/0.0025);
  float v = band*bulge*(0.25+1.2*n*n2*2.0)*(1.0-0.82*dust);
  float grain = pow(vnoise3(d*520.0),6.0)*2.4;
  return mix(vec3(0.62,0.70,0.92), vec3(1.0,0.86,0.68), clamp(bulge-1.0,0.0,1.0))*v*(1.0+grain*band);
}
float lunarH(vec3 p){ return vnoise3(p*3.1)*0.6+vnoise3(p*7.3)*0.3+vnoise3(p*17.0)*0.14; }
vec4 moonDisk(vec3 d){
  float R = 0.0088;
  float c = dot(d, uMoonDir); if(c < 0.99) return vec4(0.0);
  vec3 right = normalize(cross(uMoonDir, vec3(0.0,1.0,0.0))), up = cross(right, uMoonDir);
  vec2 q = vec2(dot(d,right), dot(d,up))/R; float r2 = dot(q,q);
  float aa = uPixelAngle/R;
  if(r2 > 1.0+2.0*aa) return vec4(0.0);
  float cov = clamp((1.0-sqrt(r2))/aa+0.5, 0.0, 1.0);
  vec3 n = vec3(q, sqrt(max(0.0,1.0-r2)));
  vec3 sp = vec3(n.x*0.97+n.z*0.22, n.y, n.z*0.97-n.x*0.22);
  float maria = smoothstep(0.50,0.62, lunarH(sp*0.9+11.0));
  float alb = mix(0.95, 0.48, maria) * (0.86 + 0.28*vnoise3(sp*14.0)) ;
  float cr = vnoise3(sp*26.0+3.0); alb *= 1.0 + 0.35*smoothstep(0.76,0.84,cr) - 0.12*smoothstep(0.2,0.14,cr);
  float rays = exp(-length(sp-vec3(-0.2,-0.68,0.70))*3.0)*(0.5+vnoise3(sp*31.0)); alb += rays*0.35;
  float ph = uMoonPhase*TAU;
  vec3 L = vec3(sin(ph), 0.12*sin(ph), -cos(ph)); L = normalize(L);
  vec3 bump = n + 0.06*(vec3(vnoise3(sp*40.0),vnoise3(sp*40.0+9.0),vnoise3(sp*40.0+21.0))-0.5);
  float mu0 = max(0.0, dot(normalize(bump), L)), mu = max(n.z, 0.04);
  float refl = 2.0*mu0/(mu0+mu+1e-4);
  vec3 col = alb*vec3(1.0,0.965,0.91)*(refl*0.30 + 0.0035);
  return vec4(col, cov);
}
`;

const GLSL_CLOUDDENS = `
uniform sampler3D uCloudShape, uCloudDetail;
uniform sampler2D uWeatherMap;
uniform vec4 uCloudP, uCloudP2;
uniform vec3 uCloudOff;
float remap01(float v, float a, float b){ return clamp((v-a)/max(1e-4,b-a), 0.0, 1.0); }
float cloudDensity(vec3 p, float alt, bool detail, float lod){
  float h = (alt - uCloudP.x)/uCloudP.y;
  if(h<=0.0 || h>=1.0) return 0.0;
  vec3 q = p + uCloudOff;
  vec4 wm = textureLod(uWeatherMap, q.xz/21000.0, 0.0);
  float type = clamp(uCloudP.w + (wm.g-0.5)*0.4, 0.0, 1.0);
  float cover = uCloudP.z;
  float th = 1.06 - cover*0.92;
  float c = smoothstep(th, th+0.30, wm.r + (wm.a-0.5)*0.12);
  vec4 wm2 = textureLod(uWeatherMap, q.xz/6100.0 + vec2(0.37,0.11), 0.0);
  c = mix(c, max(c, clamp(0.30 + 0.55*wm.b + 0.75*(wm2.r-0.40), 0.12, 1.0)), uCloudP2.y);
  if(c<=0.002) return 0.0;
  float stratus = smoothstep(0.0,0.10,h)*(1.0-smoothstep(0.22,0.55,h));
  float cumulus = smoothstep(0.0,0.07,h)*(1.0-smoothstep(0.28,0.92,h));
  float cb = smoothstep(0.0,0.05,h)*(1.0-smoothstep(0.72,1.0,h));
  float prof = type<0.5 ? mix(stratus,cumulus,type*2.0) : mix(cumulus, cb, (type-0.5)*2.0);
  prof = max(prof, cb*smoothstep(0.55,0.95,type)*smoothstep(0.35,0.9,wm.b));
  vec4 sh = textureLod(uCloudShape, q/4300.0 + vec3(0.0, uCloudP2.w*0.002, 0.0), lod);
  float wf = sh.g*0.625 + sh.b*0.25 + sh.a*0.125;
  float base = remap01(sh.r, wf*0.9 - 0.62, 1.0);
  float d = remap01(base*mix(1.0, prof, 0.82)*smoothstep(0.0,0.05,prof), 1.0 - c, 1.0)*mix(0.55,1.0,c);
  if(d<=0.0) return 0.0;
  if(detail){
    vec3 dn = textureLod(uCloudDetail, q/640.0 + vec3(uCloudP2.w*0.003, -uCloudP2.w*0.006, 0.0), lod).rgb;
    float df = dn.r*0.625+dn.g*0.25+dn.b*0.125;
    df = mix(df, 1.0-df, clamp(h*5.0,0.0,1.0));
    d = remap01(d, df*0.38*(1.0-0.5*uCloudP2.y), 1.0);
  }
  return d*uCloudP2.x*(0.55+0.45*smoothstep(0.0,0.45,h));
}
const float RM = 6360000.0;
float shellHit(float y0, float dirY, float H){ float r0=RM+y0; float b=r0*dirY; float c=(y0-H)*(2.0*RM+y0+H); float disc=b*b-c; if(disc<0.0) return -1.0; return -b+sqrt(disc); }
float altOf(vec3 p){ return p.y + (p.x*p.x+p.z*p.z)/(2.0*RM); }
`;

const FS_CLOUDDOME = GLSL_COMMON + GLSL_ATM + GLSL_SKY + GLSL_CLOUDDENS + `
out vec4 o;
uniform vec3 uCamPos, uBoltPos;
uniform float uBoltI;
uniform vec3 uCloudLightDir, uCloudLightE;
uniform sampler2D uNoiseTex;
uniform float uSteps, uCurtain;
uniform vec2 uDomeSize;
vec3 domeDir(vec2 uv){ float az=(uv.x-0.5)*TAU; float el=uv.y*uv.y*PI*0.5; return vec3(cos(el)*cos(az), sin(el), cos(el)*sin(az)); }
float hgx(float c, float g){ float g2=g*g; return (1.0-g2)/(4.0*PI*pow(1.0+g2-2.0*g*c,1.5)); }
const float SIGMA = 0.055;
void main(){
  vec3 dir = domeDir(vUv);
  float y0 = max(uCamPos.y, 2.0);
  vec3 ro = vec3(uCamPos.x, y0, uCamPos.z);
  float base = uCloudP.x, top = uCloudP.x+uCloudP.y;
  float t0 = shellHit(y0, max(dir.y,0.0012), base), t1 = shellHit(y0, max(dir.y,0.0012), top);
  vec3 L = vec3(0.0); float T = 1.0; float wT = 0.0, wD = 0.0;
  vec3 ambOut = skyAtmos(vec3(0.0,1.0,0.0));
  vec3 skyHere = skyAtmos(normalize(vec3(dir.x, max(dir.y,0.0), dir.z)));
  if(t0>0.0 && t1>t0){
    vec3 ambTop = skyAtmos(vec3(0.0,1.0,0.0))*1.15 + skyAtmos(normalize(vec3(uSunDir.x,0.35,uSunDir.z)))*0.35;
    vec3 ambBot = skyAtmos(normalize(vec3(-uSunDir.x,0.06,-uSunDir.z)))*0.42;
    float span = min(t1-t0, 5200.0 + (t1-t0)*0.12); span = min(span, 17000.0);
    float N = floor(mix(uSteps*1.35, uSteps, clamp(dir.y*3.0,0.0,1.0)));
    float ds = span/N;
    float jit = ign(gl_FragCoord.xy);
    float cosT = dot(dir, uCloudLightDir);
    float p0 = mix(hgx(cosT,0.80), hgx(cosT,-0.22), 0.30) + 0.18*hgx(cosT, 0.95);
    float p1 = mix(hgx(cosT,0.48), hgx(cosT,-0.14), 0.35), p2 = mix(hgx(cosT,0.24), hgx(cosT,-0.07), 0.4);
    float distLod = clamp(log2(max(t0,1.0)/6000.0), 0.0, 3.0);
    float t = t0 + ds*jit;
    float empty = 0.0;
    for(float i=0.0;i<N;i+=1.0){
      if(T<0.006 || t>t0+span) break;
      vec3 p = ro + dir*t;
      float alt = altOf(vec3(p.x-ro.x, p.y, p.z-ro.z));
      float d = cloudDensity(p, alt, true, distLod);
      if(d>0.002){
        float tau = 0.0; float step = 55.0; vec3 lp = p;
        for(int k=0;k<6;k++){ lp += uCloudLightDir*step; float la = altOf(vec3(lp.x-ro.x, lp.y, lp.z-ro.z)); tau += cloudDensity(lp, la, k<2, distLod+float(k)*0.4)*step*SIGMA; step *= 1.75; }
        float h = clamp((alt-base)/uCloudP.y, 0.0, 1.0);
        float powder = 1.0 - 0.55*exp(-d*SIGMA*140.0 - tau*0.5);
        float ms = p0*exp(-tau)*mix(1.0,powder,clamp(0.5-cosT*0.5,0.0,1.0)) + 0.62*p1*exp(-tau*0.34) + 0.40*p2*exp(-tau*0.10) + 0.010*exp(-tau*0.025);
        float over = 0.0;
        if(uCloudP2.y > 0.05){ vec3 up1 = p + vec3(0.0,260.0,0.0), up2 = p + vec3(0.0,820.0,0.0); over = cloudDensity(up1, alt+260.0, false, distLod+1.0)*0.9 + cloudDensity(up2, alt+820.0, false, distLod+1.5)*1.4; }
        float column = mix(1.0, 0.16 + 1.15*exp(-over*2.1), uCloudP2.y);
        vec3 amb = mix(ambBot, ambTop, sqrt(h)) * mix(1.0, 0.42, uCloudP2.y*(1.0-h)) * (0.80 - 0.34*clamp(d*2.0,0.0,1.0)*(1.0-h)) * column;
        vec3 S = uCloudLightE*ms*1.6 + amb*0.62;
        if(uBoltI > 0.0){ vec3 bd = p - uBoltPos; float r2 = dot(bd.xz,bd.xz) + bd.y*bd.y*0.35; S += vec3(0.62,0.68,1.0)*uBoltI*(exp(-r2/(650.0*650.0))*3.2 + exp(-r2/(2600.0*2600.0))*0.28)*(0.35+0.65*exp(-tau*0.15)); }
        float stepT = exp(-d*SIGMA*ds);
        L += T*S*(1.0-stepT);
        wD += t*T*(1.0-stepT); wT += T*(1.0-stepT);
        T *= stepT;
        t += ds;
        empty = 0.0;
      } else { t += ds*(empty>3.0?1.6:1.0); empty += 1.0; }
    }
  }
  float dist = wT>0.0 ? wD/wT : max(t0, 1000.0);
  // aerial perspective on the clouds themselves
  float fogA = 1.0 - exp(-dist/(52000.0/(1.0+uHaze*0.35)));
  L = mix(L, skyHere*(1.0-T), fogA);
  // high cirrus behind
  if(uCloudP2.z > 0.001 && dir.y > 0.004){
    float tc = shellHit(y0, dir.y, 7800.0);
    vec2 cp = (ro.xz + dir.xz*tc + uCloudOff.xz*0.55);
    vec2 r = vec2(cp.x*0.83+cp.y*0.56, -cp.x*0.56+cp.y*0.83);
    vec2 warp = textureLod(uNoiseTex, r/52000.0, 0.0).rg - 0.5;
    float s = textureLod(uNoiseTex, vec2(r.x/36000.0, r.y/6800.0) + warp*0.35, 0.0).b;
    float s2 = textureLod(uNoiseTex, vec2(r.x/11000.0, r.y/2100.0) + warp*0.9, 0.0).a;
    float patchy = smoothstep(0.42, 0.70, textureLod(uNoiseTex, r/61000.0+0.37, 0.0).r);
    float dens = smoothstep(0.44, 0.78, s*0.62 + s2*0.38)*patchy*uCloudP2.z*exp(-tc/90000.0);
    float cosT = dot(dir, uCloudLightDir);
    vec3 cc = uCloudLightE*(hgx(cosT,0.72)*0.9+0.052) + skyAtmos(vec3(0.0,1.0,0.0))*0.7 + skyHere*0.35;
    float a = clamp(dens*0.85,0.0,0.9);
    L += T*cc*a; T *= (1.0 - a*0.8);
  }
  if(uCurtain > 0.001 && dir.y < 0.16){
    // sample the cloud field far out along this bearing: heavy cells let fall their rain
    vec2 h = normalize(dir.xz + vec2(1e-5));
    float shaft = 0.0;
    for(int k=0;k<3;k++){
      float R = 5200.0 + float(k)*4300.0;
      vec2 q = ro.xz + h*R + uCloudOff.xz;
      float cell = textureLod(uWeatherMap, q/21000.0, 0.0).b;
      float az = atan(h.y, h.x);
      float lean = dir.y*(2.6 + float(k));
      float streaks = textureLod(uNoiseTex, vec2((az + lean*0.35)*(7.0 + 3.0*float(k)), dir.y*1.4 - uCloudP2.w*0.004), 0.0).g;
      float body = smoothstep(0.52, 0.86, cell);
      float top = 1.0 - smoothstep(0.55, 1.05, dir.y*R/max(base, 400.0));
      shaft = max(shaft, body*smoothstep(0.28, 0.75, streaks)*top*(1.0 - 0.18*float(k)));
    }
    float a = clamp(shaft*uCurtain*smoothstep(-0.01, 0.012, dir.y)*1.1, 0.0, 0.86);
    vec3 rainC = skyAtmos(normalize(vec3(dir.x, 0.12, dir.z)))*0.30 + uCloudLightE*0.006 + vec3(luma(ambOut))*0.20;
    // over what is behind it the shaft both hides and darkens
    L = mix(L, rainC*(1.0 - T), a*0.6) + rainC*T*a;
    T *= 1.0 - a;
  }
  o = vec4(L, T);
}`;

const FS_CLOUDSHADOW = GLSL_COMMON + GLSL_CLOUDDENS + `
out vec4 o; uniform vec4 uCloudShadowXf; uniform vec3 uCloudLightDir;
void main(){
  vec2 w = uCloudShadowXf.xy + (vUv-0.5)*uCloudShadowXf.z;
  vec3 L = uCloudLightDir; float ly = max(L.y, 0.06);
  float tau = 0.0; const int N=14; float len = uCloudP.y/ly/float(N); len = min(len, 420.0);
  for(int i=0;i<N;i++){ float hh = uCloudP.x + uCloudP.y*(float(i)+0.5)/float(N); vec3 p = vec3(w.x,0.0,w.y) + L*(hh/ly); p.y = hh; tau += cloudDensity(p, hh, false, 1.0)*len*0.055; }
  o = vec4(vec3(mix(exp(-tau), 1.0, 0.04)), 1.0);
}`;

const FS_ENV = GLSL_COMMON + GLSL_SKY + `
out vec4 o;
void main(){
  float az=(vUv.x-0.5)*TAU, el=(vUv.y-0.5)*PI;
  vec3 d = vec3(cos(el)*cos(az), sin(el), cos(el)*sin(az));
  if(d.y>0.0){ o = vec4(skyEnv(d, 2.0), 1.0); }
  else {
    vec3 r = vec3(d.x, max(-d.y,0.06), d.z); r = normalize(r);
    float f = 0.02 + 0.98*pow(1.0-clamp(-d.y,0.0,1.0),5.0); f = min(f, 0.55);
    vec3 amb = skyAtmos(vec3(0.0,1.0,0.0));
    vec3 sea = amb*vec3(0.035,0.10,0.115) + skyEnv(r, 3.0)*f;
    o = vec4(sea, 1.0);
  }
}`;

const FS_SH = GLSL_COMMON + `
out vec4 o; uniform sampler2D uEnvMap;
void main(){
  int idx = int(gl_FragCoord.x);
  vec3 sum = vec3(0.0); const int W=64, H=32;
  for(int y=0;y<H;y++){ float v=(float(y)+0.5)/float(H); float el=(v-0.5)*PI; float ce=cos(el);
    for(int x=0;x<W;x++){ float u=(float(x)+0.5)/float(W); float az=(u-0.5)*TAU;
      vec3 d=vec3(ce*cos(az), sin(el), ce*sin(az)); vec3 c = textureLod(uEnvMap, vec2(u,v), 3.0).rgb;
      float Y;
      if(idx==0) Y=0.282095; else if(idx==1) Y=0.488603*d.y; else if(idx==2) Y=0.488603*d.z; else if(idx==3) Y=0.488603*d.x;
      else if(idx==4) Y=1.092548*d.x*d.y; else if(idx==5) Y=1.092548*d.y*d.z; else if(idx==6) Y=0.315392*(3.0*d.z*d.z-1.0);
      else if(idx==7) Y=1.092548*d.x*d.z; else Y=0.546274*(d.x*d.x-d.y*d.y);
      sum += c*Y*ce; } }
  o = vec4(sum*(TAU/float(W))*(PI/float(H)), 1.0);
}`;

const GLSL_IBL = `
uniform sampler2D uEnvMap;
#ifndef HAS_SKYLUT
#define HAS_SKYLUT
uniform sampler2D uSkyLUT;
#endif
#define SHF(i) texelFetch(uSkyLUT,ivec2(i,320),0).rgb
vec3 shIrradiance(vec3 n){
  vec3 c0=SHF(0), c1=SHF(1), c2=SHF(2), c3=SHF(3), c4=SHF(4), c5=SHF(5), c6=SHF(6), c7=SHF(7), c8=SHF(8);
  vec3 r = c0*0.282095*PI + (c1*0.488603*n.y + c2*0.488603*n.z + c3*0.488603*n.x)*(TAU/3.0)
    + (c4*1.092548*n.x*n.y + c5*1.092548*n.y*n.z + c6*0.315392*(3.0*n.z*n.z-1.0) + c7*1.092548*n.x*n.z + c8*0.546274*(n.x*n.x-n.y*n.y))*(PI*0.25);
  return max(r, vec3(0.0));
}
vec3 envRadiance(vec3 r, float rough){
  float az = atan(r.z, r.x); float el = asin(clamp(r.y,-1.0,1.0));
  return textureLod(uEnvMap, vec2(az/TAU+0.5, el/PI+0.5), clamp(rough*7.0, 0.0, 7.0)).rgb;
}
`;

const FS_DOMEBOX = `out vec4 o; uniform sampler2D uTex;
void main(){
  ivec2 s = textureSize(uTex, 0), p = ivec2(gl_FragCoord.xy); vec4 a = vec4(0.0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) a += texelFetch(uTex, ivec2((p.x+x+s.x)%s.x, clamp(p.y+y, 0, s.y-1)), 0);
  o = a/9.0;
}`;

class SkySystem {
  constructor(quality) {
    this.mBox = fsMat(FS_DOMEBOX, { uTex: { value: null } });
    this.atm = new Atmosphere();
    this.setQuality(quality);
    this.env = makeRT(512, 256, { mip: true, wrap: THREE.ClampToEdgeWrapping });
    this.env.texture.wrapS = THREE.RepeatWrapping;
    this.cloudShadow = makeRT(384, 384, { type: THREE.HalfFloatType });
    U.uCloudShape.value = TEX.cloudShape; U.uCloudDetail.value = TEX.cloudDetail; U.uWeatherMap.value = TEX.weather;
    const common = { uCloudLightDir: { value: V3(0, 1, 0) }, uCloudLightE: { value: V3() }, uSteps: { value: 72 }, uDomeSize: { value: new THREE.Vector2() }, uCurtain: { value: 0 } };
    this.mDome = fsPass(FS_CLOUDDOME, common);
    this.mShadow = fsPass(FS_CLOUDSHADOW, { uCloudLightDir: common.uCloudLightDir });
    this.mEnv = fsPass(FS_ENV);
    this.mSH = fsPass(FS_SH);
    this.mCopy = fsMat(`out vec4 o; uniform sampler2D uTex; void main(){ o = texture(uTex, vUv); }`, { uTex: { value: null } });
    this.cloudU = common;
    U.uEnvMap.value = this.env.texture; U.uCloudShadow.value = this.cloudShadow.texture;
    this.tile = 0;
  }
  setQuality(q) {
    if (this.dome && this.dome.width === q.dome[0] && this.dome.height === q.dome[1]) { this.steps = q.cloudSteps; return; }
    if (this.dome) { this.dome.dispose(); this.domeNext.dispose(); this.domeRaw.dispose(); }
    const make = () => { const rt = makeRT(q.dome[0], q.dome[1], { mip: true }); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.anisotropy = 4; return rt; };
    this.dome = make(); this.domeNext = make();
    this.domeRaw = makeRT(q.dome[0], q.dome[1], { nearest: true });
    this.steps = q.cloudSteps; this.tile = 0; this.primed = false;
  }
  // Full evaluation (film): every product is a pure function of the uniforms.
  // Live mode amortises the cloud dome over several frames.
  update(sunDir, moonDir, haze, lightDir, lightE, amortize) {
    this.atm.update(sunDir, moonDir, haze);
    this.cloudU.uCloudLightDir.value.copy(lightDir);
    this.cloudU.uCloudLightE.value.copy(lightE);
    this.cloudU.uSteps.value = this.steps;
    const N = amortize || 1;
    if (N <= 1 || !this.primed) {
      U.uCloudDome.value = blackTex;
      this.mDome.uniforms.uDomeSize.value.set(this.dome.width, this.dome.height);
      runPass(this.mDome, this.domeRaw);
      this.mBox.uniforms.uTex.value = this.domeRaw.texture;
      runPass(this.mBox, this.dome);
      U.uCloudDome.value = this.dome.texture;
      this.primed = true; this.tile = 0;
    } else {
      // march one vertical strip at a time; when all are done, resolve into the back buffer and swap
      const w = this.domeRaw.width, tw = Math.ceil(w / N);
      const x = this.tile * tw;
      this.domeRaw.scissorTest = true;
      this.domeRaw.scissor.set(x, 0, Math.min(tw, w - x), this.domeRaw.height);
      U.uCloudDome.value = this.dome.texture;
      runPass(this.mDome, this.domeRaw);
      this.domeRaw.scissorTest = false;
      this.tile++;
      if (this.tile >= N) {
        this.tile = 0;
        this.mBox.uniforms.uTex.value = this.domeRaw.texture;
        runPass(this.mBox, this.domeNext);
        const t = this.dome; this.dome = this.domeNext; this.domeNext = t;
      }
      U.uCloudDome.value = this.dome.texture;
    }
    runPass(this.mShadow, this.cloudShadow);
    U.uEnvMap.value = blackTex;
    runPass(this.mEnv, this.env);
    U.uEnvMap.value = this.env.texture;
    const lut = this.atm.lut;
    lut.viewport.set(0, 320, 9, 1); lut.scissor.set(0, 320, 9, 1); lut.scissorTest = true;
    runPass(this.mSH, lut);
    lut.scissorTest = false; lut.viewport.set(0, 0, 256, 321);
  }
}

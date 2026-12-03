"""Cel-shaded rasteriser: shadow map -> G-buffer (colour, normal/depth/id) -> ink outlines.
Also draws toon smoke puffs (sphere impostors) and additive streaks/glows."""
import numpy as np
import moderngl
from .core import W, H, NOISE_GLSL, set_uniforms, ortho, look_at, norm

SS = 2  # supersampling

SCENE_VS = """
#version 430
in vec3 in_pos; in vec3 in_nrm;
in vec4 i_r0; in vec4 i_r1; in vec4 i_r2; in vec3 i_col; in vec3 i_emis; in vec4 i_par;
uniform mat4 uVP;
out vec3 vW; out vec3 vN; out vec3 vL; out vec3 vLN; out vec3 vScale;
flat out vec3 vCol; flat out vec3 vEmis; flat out vec4 vPar;
void main(){
  vec4 p = vec4(in_pos,1.0);
  vec3 w = vec3(dot(i_r0,p), dot(i_r1,p), dot(i_r2,p));
  vec3 c0 = vec3(i_r0.x,i_r1.x,i_r2.x), c1 = vec3(i_r0.y,i_r1.y,i_r2.y), c2 = vec3(i_r0.z,i_r1.z,i_r2.z);
  vec3 s2 = max(vec3(dot(c0,c0), dot(c1,c1), dot(c2,c2)), vec3(1e-10));
  vec3 n = in_nrm / s2;
  vN = normalize(c0*n.x + c1*n.y + c2*n.z);
  vW = w; vL = in_pos; vLN = in_nrm; vScale = sqrt(s2);
  vCol = i_col; vEmis = i_emis; vPar = i_par;
  gl_Position = uVP * vec4(w,1.0);
}
"""

SHADOW_VS = """
#version 430
in vec3 in_pos;
in vec4 i_r0; in vec4 i_r1; in vec4 i_r2; in vec4 i_par;
uniform mat4 uVP;
void main(){
  vec4 p = vec4(in_pos,1.0);
  vec3 w = vec3(dot(i_r0,p), dot(i_r1,p), dot(i_r2,p));
  gl_Position = uVP * vec4(w,1.0);
  if (int(i_par.x+0.5)==6) gl_Position = vec4(2.0,2.0,2.0,1.0);
}
"""
SHADOW_FS = """
#version 430
void main(){}
"""

SCENE_FS = """
#version 430
""" + NOISE_GLSL + """
in vec3 vW; in vec3 vN; in vec3 vL; in vec3 vLN; in vec3 vScale;
flat in vec3 vCol; flat in vec3 vEmis; flat in vec4 vPar;
layout(location=0) out vec4 oCol;
layout(location=1) out vec4 oGeo;

uniform vec3 uCamPos, uCamFwd;
uniform vec3 uLightDir, uLightCol, uShadowCol, uMidCol;
uniform vec3 uRimCol, uRimDir; uniform float uRimPow;
uniform vec3 uRim2Col, uRim2Dir;
uniform float uBoxRim;   // rim light on windowed buildings; 0 where walls fill the lens
uniform vec3 uFogCol, uFogColHi; uniform float uFogDensity, uFogStart, uFogHeight;
uniform vec3 uBounce;
uniform vec4 uPtPos[4];   // xyz, range
uniform vec3 uPtCol[4];
uniform sampler2DShadow uShadow;
uniform mat4 uShadowMat; uniform float uShadowOn;
uniform float uTime;
uniform vec3 uWinCol, uWinCol2; uniform float uWinLit;
uniform vec3 uCrackCenter; uniform float uCrackRadius; uniform vec3 uCrackCol; uniform float uCrackGlow;
uniform vec3 uMagmaCol, uMagmaHot; uniform float uMagma;
uniform vec3 uGroundCol; uniform float uCrater; uniform float uWaveR; uniform vec3 uWaveCol;
uniform vec3 uEnergyCol; uniform float uEnergy;

vec2 octEnc(vec3 n){ n/= (abs(n.x)+abs(n.y)+abs(n.z)); vec2 o = n.xy; if(n.z<0.0) o=(1.0-abs(n.yx))*vec2(n.x>=0.0?1.0:-1.0, n.y>=0.0?1.0:-1.0); return o; }

float shadowAt(vec3 w, vec3 n){
  if(uShadowOn<0.5) return 1.0;
  vec4 s = uShadowMat * vec4(w + n*0.6 + uLightDir*0.6,1.0);
  vec3 p = s.xyz/s.w*0.5+0.5;
  if(p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0||p.z>1.0) return 1.0;
  float a=0.0; vec2 ts = 1.0/vec2(textureSize(uShadow,0));
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) a+=texture(uShadow, vec3(p.xy+vec2(i,j)*ts*1.2, p.z-0.0006));
  return smoothstep(0.35,0.65,a/9.0);
}

float smooth_far(float r){ return smoothstep(2000.0,2500.0,r); }

// distance to nearest voronoi edge, 3d, cheap
float voroEdge(vec3 x){
  vec3 p=floor(x), f=fract(x);
  float d1=8.0,d2=8.0;
  for(int k=-1;k<=1;k++) for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec3 b=vec3(i,j,k);
    vec3 r=b+vec3(hash13(p+b), hash13(p+b+11.7), hash13(p+b+23.3))-f;
    float d=dot(r,r);
    if(d<d1){d2=d1;d1=d;} else if(d<d2){d2=d;}
  }
  return sqrt(d2)-sqrt(d1);
}

void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(uCamPos - vW);
  int mat = int(vPar.x+0.5);
  float oid = vPar.y, seed = vPar.z, extra = vPar.w;
  if(mat==7 && dot(N,V)<0.0) N=-N;
  vec3 alb = vCol;
  vec3 emis = vEmis;
  float spec = 0.0;
  float dist = length(uCamPos - vW);
  vec3 L = uLightDir;

  if(mat==1){ // basalt rock with painted facets, scratches and cracks
    vec3 q = vL*vScale*0.16 + seed*17.0;
    float n = fbm3(q*0.9);
    alb *= 0.82 + 0.36*smoothstep(0.42,0.58,n);
    float sp = vnoise3(q*5.0);
    alb *= 1.0 - 0.16*step(0.74,sp);
    float vein = abs(fbm3(q*1.7+3.0)-0.5);
    float line = 1.0-smoothstep(0.006,0.017,vein);
    alb *= 1.0 - 0.45*line*smoothstep(1500.0,200.0,dist);
    // top faces catch ash/dust light
    alb *= 1.0 + 0.16*smoothstep(0.5,0.9,N.y);
    // impact cracks spreading from a world point
    if(uCrackRadius>0.0){
      float d = distance(vW, uCrackCenter);
      float front = uCrackRadius*(0.75+0.5*vnoise3(vW*0.05));
      if(d<front){
        float e = voroEdge(vW*0.085 + vec3(fbm3(vW*0.12)*1.3));
        float w = 0.025 + 0.11*smoothstep(front,0.0,d);
        float c = 1.0-smoothstep(w*0.6,w,e);
        float hot = smoothstep(front*0.7,0.0,d);
        emis += c*mix(uCrackCol, vec3(1.0,0.96,0.85), hot)*uCrackGlow*(0.9+1.5*hot);
        emis += uCrackCol*0.12*hot*uCrackGlow;
      }
    }
    if(extra>0.0){ // living magma seams on the titan
      vec3 q2 = vL*vScale*0.11 + seed*5.0;
      float v = abs(fbm3(q2)-0.5);
      float c = (1.0-smoothstep(0.004,0.016,v))*step(0.56, vnoise3(q2*0.7+9.0));
      emis += c*uMagmaCol*uMagma*extra*(0.8+0.2*sin(uTime*3.0+seed*40.0));
    }
  }
  else if(mat==2){ // building facade with window grid
    vec3 ln = vLN;
    vec3 sp = (vL+0.5)*vScale;
    if(abs(ln.y)<0.5){
      float u = abs(ln.x)>0.5 ? sp.z : sp.x;
      float side = abs(ln.x)>0.5 ? vScale.z : vScale.x;
      float v = sp.y;
      float cw = 3.2 + hash11(seed*7.0)*2.4, ch = 3.6;
      vec2 cell = vec2(floor(u/cw), floor(v/ch));
      vec2 f = vec2(fract(u/cw), fract(v/ch));
      float style = hash11(seed*3.3);
      float inwin = style<0.65 ? step(0.18,f.x)*step(f.x,0.82)*step(0.22,f.y)*step(f.y,0.78)
                               : step(0.04,f.x)*step(f.x,0.96)*step(0.3,f.y)*step(f.y,0.74);
      inwin *= step(0.8,u)*step(u,side-0.8)*step(v, vScale.y-1.6);
      float r = hash13(vec3(cell, seed*91.0 + (abs(ln.x)>0.5?3.0:9.0)*sign(ln.x+ln.z)));
      float lodfade = smoothstep(2400.0,700.0,dist);
      if(inwin>0.5){
        alb *= mix(1.0, 0.55, lodfade);
        float refl = smoothstep(0.55,0.75,vnoise(vec2(u*0.12+v*0.08, v*0.02+seed)));
        alb += uBounce*0.18*refl*lodfade;
        if(r < uWinLit){ emis += (hash11(r*77.0)<0.7?uWinCol:uWinCol2) * (0.45+0.55*hash11(r*13.0)) * mix(0.35,1.0,lodfade); }
      } else {
        // floor slabs and weathering
        alb *= 1.0 - 0.18*step(0.93,f.y)*lodfade;
        alb *= 0.9 + 0.2*smoothstep(0.4,0.6,fbm(vec2(u*0.07+seed*10.0, v*0.025)));
        alb *= 1.0 + 0.25*step(vScale.y-1.2, v);
      }
    } else {
      vec2 t = sp.xz;
      vec2 rc = floor(t/4.0);
      if(hash13(vec3(rc, seed*57.0)) < uWinLit*0.45) emis += (hash12(rc+seed)<0.6?uWinCol2:uWinCol)*smoothstep(0.2,0.08,length(fract(t/4.0)-0.5))*1.4;
      alb *= 0.85 + 0.3*step(0.62, vnoise(t*0.25+seed*30.0));
      float border = step(t.x,0.9)+step(vScale.x-0.9,t.x)+step(t.y,0.9)+step(vScale.z-0.9,t.y);
      alb *= 1.0 + 0.3*min(border,1.0);
    }
  }
  else if(mat==3){ // magma core
    vec3 q = vW*0.045 + vec3(0.0,-uTime*0.5,0.0);
    float v = fbm3(q + fbm3(q*1.7)*1.4);
    float hot = smoothstep(0.5,0.44,abs(v-0.5)+0.43);
    float vein = 1.0-smoothstep(0.02,0.09,abs(v-0.5));
    emis += (uMagmaCol*(0.25+0.6*smoothstep(0.35,0.7,v)) + uMagmaHot*vein*1.3)*uMagma;
    alb = vec3(0.08,0.02,0.02);
  }
  else if(mat==4){ // ground: streets and blocks
    vec2 p = vW.xz;
    float r = length(p);
    vec2 g = abs(fract(p/62.0)-0.5)*62.0;
    float street = 1.0-step(5.5, 31.0-max(g.x,g.y));
    alb = uGroundCol * (1.0 + 0.5*street);
    float lane = step(abs(31.0-max(g.x,g.y)),0.35)*step(0.5,fract((p.x+p.y)/9.0));
    emis += uWinCol*lane*0.18*step(0.0,uWinLit-0.01);
    alb *= 0.8+0.4*step(0.55,fbm(p*0.045));
    // far districts: a carpet of lights out to the hills
    vec2 cl = floor(p/23.0);
    float far_ = smooth_far(r);
    emis += (hash12(cl+7.0)<0.5?uWinCol:uWinCol2)*step(1.0-uWinLit*0.6, hash12(cl))*far_*0.9;
    alb *= 1.0 + far_*0.7*step(0.6, hash12(floor(p/140.0)));
    // street lamps
    vec2 lp = fract(p/15.5)-0.5;
    emis += uWinCol2*street*smoothstep(0.1,0.02,length(lp))*uWinLit*5.0;
    if(uCrater>0.0){
      vec3 q = vec3(p*0.024, 0.0);
      float e = voroEdge(q + vec3(fbm(p*0.03),fbm(p*0.03+7.0),0.0)*0.8);
      float reach = uCrater*(0.7+0.6*vnoise(p*0.01));
      if(r<reach){
        float c = 1.0-smoothstep(0.015,0.07,e);
        float hot = smoothstep(reach,0.0,r);
        emis += c*uCrackCol*(0.5+2.2*hot)*uCrackGlow;
        alb *= 0.55;
      }
    }
    if(uWaveR>0.0){
      float d = r-uWaveR;
      emis += uWaveCol*exp(-d*d/(d>0.0?30.0:900.0))*0.9;
    }
  }
  else if(mat==5){ // polished metal
    vec3 H = normalize(L+V);
    float s = pow(max(dot(N,H),0.0), 36.0);
    spec = smoothstep(0.35,0.45,s);
    vec3 q = vL*vScale*3.0+seed*7.0;
    alb *= 0.9+0.2*step(0.55,fbm3(q*0.8));
    alb *= 1.0 - 0.35*(1.0-smoothstep(0.004,0.012,abs(fbm3(q*2.2)-0.5)));
  }
  else if(mat==8){ // energy-seamed gauntlet plate
    vec3 H = normalize(L+V);
    spec = smoothstep(0.35,0.45,pow(max(dot(N,H),0.0), 30.0));
    vec3 a = abs(vL);
    float edge = 0.0;
    if(abs(vLN.x)>0.8) edge = step(abs(a.y-0.27),0.025)*step(a.z,0.34) + step(abs(a.z-0.2),0.018)*step(a.y,0.27);
    if(abs(vLN.y)>0.8) edge = step(abs(a.x-0.24),0.025)*step(a.z,0.36) + step(abs(vL.z-0.08),0.018)*step(a.x,0.24);
    if(abs(vLN.z)>0.8) edge = step(abs(max(a.x,a.y)-0.24),0.025);
    float flow = 0.7+0.3*sin(vL.z*18.0 - uTime*14.0 + seed*30.0);
    emis += uEnergyCol*min(edge,1.0)*uEnergy*extra*flow*2.2;
    alb *= 0.92+0.16*step(0.5,fbm3(vL*vScale*5.0+seed));
  }

  float ndl = dot(N,L);
  float sh = shadowAt(vW, N);
  float lit = smoothstep(0.28,0.33,ndl)*sh;
  float mid = smoothstep(-0.08,-0.03,ndl)*mix(0.55,1.0,sh);
  vec3 tone = mix(uShadowCol, uMidCol, mid);
  tone = mix(tone, uLightCol, lit);
  // ambient occlusion-ish downward faces
  tone *= 0.82 + 0.18*smoothstep(-0.7,0.1,N.y);
  vec3 c = alb*tone;
  c += uBounce*alb*smoothstep(0.35,0.4,-N.y)*0.5;
  if(spec>0.0) c += uLightCol*spec*0.55*sh;

  for(int i=0;i<4;i++){
    if(uPtPos[i].w<=0.0) continue;
    vec3 d = uPtPos[i].xyz - vW; float len = length(d); d/=max(len,1e-4);
    float att = clamp(1.0 - len/uPtPos[i].w, 0.0, 1.0); att*=att;
    float k = dot(N,d);
    float step1 = smoothstep(0.02,0.07,k)*0.55 + smoothstep(0.55,0.6,k)*0.45;
    c += uPtCol[i]*step1*att*(alb*0.85+0.12);
    float rimp = smoothstep(0.55,0.62,1.0-max(dot(N,V),0.0))*smoothstep(-0.25,0.2,k);
    c += uPtCol[i]*rimp*att*0.45*(1.0 - smoothstep(0.9,0.975,N.y))*(mat==2 ? uBoxRim : 1.0);
  }

  float fres = 1.0 - max(dot(N,V),0.0);
  float rim = smoothstep(uRimPow-0.035, uRimPow+0.035, fres) * smoothstep(-0.1,0.35,dot(N,uRimDir));
  float rim2 = smoothstep(uRimPow-0.035, uRimPow+0.035, fres) * smoothstep(0.0,0.45,dot(N,uRim2Dir));
  float rimScale = (mat==4) ? 0.0 : (mat==2 ? 0.25*uBoxRim : 1.0);
  rimScale *= 1.0 - smoothstep(0.9,0.975,N.y);
  c += (uRimCol*rim + uRim2Col*rim2)*rimScale;
  c += emis;

  // aerial perspective: farther = sky coloured, thicker near the ground
  float d = max(dist-uFogStart,0.0);
  float hf = exp(-max(vW.y,0.0)/uFogHeight);
  float f = 1.0-exp(-d*uFogDensity*(0.35+0.65*hf));
  vec3 fog = mix(uFogColHi, uFogCol, hf);
  c = mix(c, fog + emis*0.35, clamp(f,0.0,0.97));

  oCol = vec4(c,1.0);
  oGeo = vec4(octEnc(N), dot(vW-uCamPos,uCamFwd), oid);
}
"""

# toon smoke / debris-cloud / energy puffs
PUFF_VS = """
#version 430
in vec2 in_pos;
in vec4 i_pr;     // centre xyz, radius
in vec3 i_c0; in vec3 i_c1; in vec3 i_c2;  // shadow, mid, light
in vec4 i_p;      // seed, glow, oid, dissolve
uniform mat4 uView, uProj;
out vec2 vUV; out vec3 vVC; flat out float vR;
flat out vec3 c0, c1, c2; flat out vec4 par; flat out vec3 vWC;
void main(){
  vec4 vc = uView*vec4(i_pr.xyz,1.0);
  float r = i_pr.w;
  vUV = in_pos*1.3;
  vVC = vc.xyz; vR = r; vWC = i_pr.xyz;
  c0=i_c0; c1=i_c1; c2=i_c2; par=i_p;
  gl_Position = uProj*(vc + vec4(in_pos*r*1.3, 0.0, 0.0));
  if(vc.z > -r*0.3) gl_Position = vec4(2.0,2.0,2.0,1.0);
}
"""
PUFF_FS = """
#version 430
""" + NOISE_GLSL + """
in vec2 vUV; in vec3 vVC; flat in float vR;
flat in vec3 c0, c1, c2; flat in vec4 par; flat in vec3 vWC;
layout(location=0) out vec4 oCol;
layout(location=1) out vec4 oGeo;
uniform mat4 uView, uProj;
uniform vec3 uHotPos; uniform vec3 uHotCol; uniform float uHotRange;
uniform vec3 uLightDirV;
uniform vec3 uFogCol, uFogColHi; uniform float uFogDensity, uFogStart, uFogHeight;
uniform vec3 uCamPos, uCamFwd;
void main(){
  float seed = par.x;
  vec2 u = vUV;
  float ang = atan(u.y,u.x);
  // lumpy cauliflower silhouette
  vec2 q = u*2.3 + seed*31.0;
  float bump = (vnoise(q*1.4)-0.5)*0.34 + (vnoise(q*3.3)-0.5)*0.16;
  float lobes = 0.11*abs(sin(ang*3.0+seed*20.0)) + 0.07*abs(sin(ang*7.0+seed*9.0));
  float r = 0.9 + lobes + bump - 0.1;
  float rr = length(u)/r;
  if(rr>1.0) discard;
  // dissolve: eaten from inside as the puff ages
  if(par.w>0.0){
    float h = fbm(u*2.2+seed*13.0);
    if(h < par.w*0.85) discard;
  }
  float z = sqrt(max(1.0-rr*rr,0.0));
  vec3 n = normalize(vec3(u/r, z));
  // inner clumps: secondary normals
  vec2 w = u*3.1+seed*7.0;
  float e=0.08;
  float h0=vnoise(w), hx=vnoise(w+vec2(e,0)), hy=vnoise(w+vec2(0,e));
  n = normalize(n - vec3((hx-h0)/e, (hy-h0)/e, 0.0)*0.45);
  float ndl = dot(n, uLightDirV);
  float m = smoothstep(-0.14,-0.08,ndl), l = smoothstep(0.42,0.48,ndl);
  vec3 col = mix(c0,c1,m); col = mix(col,c2,l);
  // underlight from the hot centre
  vec3 hv = (uView*vec4(uHotPos,1.0)).xyz;
  vec3 pv = vVC + vec3(u*vR, z*vR);
  vec3 hd = hv - pv; float hl = length(hd); hd/=max(hl,1e-3);
  float att = clamp(1.0-hl/max(uHotRange,1e-3),0.0,1.0);
  float hk = smoothstep(0.1,0.16,dot(n,hd))*0.6 + smoothstep(0.62,0.68,dot(n,hd))*0.4;
  col += uHotCol*hk*att;
  col += col*par.y*(0.6+0.8*smoothstep(0.55,0.95,z));
  if(par.y>0.5){ col = mix(col, c2*(1.0+par.y), smoothstep(0.78,0.84,z+(vnoise(u*4.0+seed)-0.5)*0.4)); }
  vec4 clip = uProj*vec4(pv,1.0);
  gl_FragDepth = clamp(clip.z/clip.w*0.5+0.5, 0.0, 1.0);
  vec3 wp = vWC;
  float dist = length(vVC);
  float dd = max(dist-uFogStart,0.0);
  float hf = exp(-max(wp.y,0.0)/uFogHeight);
  float f = 1.0-exp(-dd*uFogDensity*(0.35+0.65*hf));
  col = mix(col, mix(uFogColHi,uFogCol,hf)+col*par.y*0.4, clamp(f,0.0,0.95));
  oCol = vec4(col,1.0);
  oGeo = vec4(2.0,2.0, -pv.z, -abs(par.z));
}
"""

OUTLINE_FS = """
#version 430
in vec2 uv; out vec4 o;
uniform sampler2D uCol, uGeo;
uniform float uWidth, uLineFade, uLine;
uniform vec3 uInk;
vec3 dec(vec2 f){ vec3 n=vec3(f, 1.0-abs(f.x)-abs(f.y)); float t=max(-n.z,0.0); n.x+= n.x>=0.0?-t:t; n.y+= n.y>=0.0?-t:t; return normalize(n); }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 sz = textureSize(uCol,0);
  vec4 c = texelFetch(uCol,p,0);
  vec4 g = texelFetch(uGeo,p,0);
  float edge = 0.0, crease = 0.0;
  vec3 nearCol = c.rgb; float nearD = g.z;
  vec3 N = g.x<1.5 ? dec(g.xy) : vec3(0);
  float w = uWidth * clamp(1.35 - g.z/2500.0, 0.6, 1.35);
  const vec2 dirs[8] = vec2[](vec2(1,0),vec2(-1,0),vec2(0,1),vec2(0,-1),vec2(.7,.7),vec2(-.7,.7),vec2(.7,-.7),vec2(-.7,-.7));
  for(int i=0;i<8;i++){
    ivec2 q = clamp(p+ivec2(round(dirs[i]*w)), ivec2(0), sz-1);
    vec4 gn = texelFetch(uGeo,q,0);
    float dc = g.z, dn = gn.z;
    if(abs(gn.w-g.w)>0.5 && dn < dc*1.002){
      // puff-to-puff boundaries only get lines on real depth steps
      if(!(g.w<0.0 && gn.w<0.0 && (dc-dn) < dc*0.03)){
        edge += 1.0; if(dn<nearD){ nearD=dn; nearCol=texelFetch(uCol,q,0).rgb; }
      }
    } else if(g.w>0.0 && dc-dn > dc*0.012+0.15){
      edge += 1.0; if(dn<nearD){ nearD=dn; nearCol=texelFetch(uCol,q,0).rgb; }
    } else if(g.w>0.0 && gn.x<1.5 && g.x<1.5 && abs(gn.w-g.w)<0.5 && i<4){
      if(dot(N, dec(gn.xy))<0.55) crease += 1.0;
    }
  }
  float a = c.a;
  vec3 col = c.rgb;
  float fade = 1.0/(1.0+pow(max(nearD,0.0)/uLineFade,2.0));
  if(edge>0.5){
    float k = clamp(edge/2.0,0.0,1.0)*fade*uLine;
    vec3 ink = nearCol*0.16 + uInk*0.8;
    col = mix(col, ink, k);
    a = max(a, k);
  }
  if(crease>0.5){
    col = mix(col, col*0.45+uInk*0.3, 0.6*fade*uLine*clamp(crease/2.0,0.0,1.0));
  }
  o = vec4(col*a, a);
}
"""

DOWN_FS = """
#version 430
in vec2 uv; out vec4 o;
uniform sampler2D uTex;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy)*2;
  o = (texelFetch(uTex,p,0)+texelFetch(uTex,p+ivec2(1,0),0)+texelFetch(uTex,p+ivec2(0,1),0)+texelFetch(uTex,p+ivec2(1,1),0))*0.25;
}
"""

DEPTH_FS = """
#version 430
in vec2 uv; out vec4 o;
uniform sampler2D uTex;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy)*2;
  float d = min(min(texelFetch(uTex,p,0).z, texelFetch(uTex,p+ivec2(1,0),0).z), min(texelFetch(uTex,p+ivec2(0,1),0).z, texelFetch(uTex,p+ivec2(1,1),0).z));
  o = vec4(d,0,0,1);
}
"""

STREAK_VS = """
#version 430
in vec2 in_pos;
in vec4 i_a;    // start xyz, width (world)
in vec4 i_b;    // end xyz, soft
in vec4 i_c;    // rgb, alpha
uniform mat4 uView, uProj;
out vec2 vUV; out float vD; flat out vec4 vC; flat out float vSoft;
void main(){
  vec3 a = (uView*vec4(i_a.xyz,1.0)).xyz;
  vec3 b = (uView*vec4(i_b.xyz,1.0)).xyz;
  if(a.z>-1.0 && b.z>-1.0){ gl_Position=vec4(2,2,2,1); return; }
  if(a.z>-1.0) a = mix(b,a,(-1.0-b.z)/(a.z-b.z));
  if(b.z>-1.0) b = mix(a,b,(-1.0-a.z)/(b.z-a.z));
  vec2 d = b.xy/max(-b.z,1.0) - a.xy/max(-a.z,1.0);
  d = length(d)>1e-7 ? normalize(d) : vec2(0.0,1.0);
  vec2 side = vec2(-d.y,d.x);
  float t = in_pos.y*0.5+0.5;
  vec3 p = mix(a,b,t);
  float w = i_a.w;
  p.xy += side*in_pos.x*w + d*(in_pos.y)*w*(i_b.w<-0.5 ? 0.0 : 1.0);
  vUV = in_pos; vD = -p.z; vC = i_c; vSoft = i_b.w;
  gl_Position = uProj*vec4(p,1.0);
}
"""
STREAK_FS = """
#version 430
in vec2 vUV; in float vD; flat in vec4 vC; flat in float vSoft;
out vec4 o;
uniform sampler2D uDepth;
uniform vec2 uRes;
void main(){
  float scene = texture(uDepth, gl_FragCoord.xy/uRes).r;
  float vis = clamp((scene - vD)/max(vD*0.01,0.5)+0.5, 0.0, 1.0);
  float x = abs(vUV.x), y = abs(vUV.y);
  float a;
  if(vSoft>0.5){ float r2 = dot(vUV,vUV); a = exp(-r2*4.0)*(1.0-smoothstep(0.7,1.0,sqrt(r2))); }
  else if(vSoft<-0.5){ a = 1.0-smoothstep(0.45,1.0,x); }   // chained segments (rings): no caps, no beads
  else { a = (1.0-smoothstep(0.45,1.0,x/(1.0-0.75*y*y+1e-3)))*(1.0-smoothstep(0.8,1.0,y)); }
  o = vec4(vC.rgb*vC.a*a*vis, 0.0);
}
"""


SPRITE_VS = """
#version 430
in vec2 in_pos;
in vec4 i_pr; in vec4 i_p; in vec4 i_c;   // pos,radius | seed,alpha,rot,stretch | rgb dark packed
in vec3 i_l;
uniform mat4 uView, uProj;
out vec2 vUV; out float vD; flat out vec4 par; flat out vec3 cD, cL;
void main(){
  vec4 vc = uView*vec4(i_pr.xyz,1.0);
  float c=cos(i_p.z), s=sin(i_p.z);
  vec2 q = in_pos*vec2(i_p.w,1.0);
  q = mat2(c,s,-s,c)*q;
  vUV = in_pos; vD = -vc.z; par = i_p; cD = i_c.rgb; cL = i_l;
  gl_Position = uProj*(vc + vec4(q*i_pr.w,0.0,0.0));
  if(vc.z > -0.5) gl_Position = vec4(2,2,2,1);
}
"""
SPRITE_FS = """
#version 430
""" + NOISE_GLSL + """
in vec2 vUV; in float vD; flat in vec4 par; flat in vec3 cD, cL;
out vec4 o;
uniform sampler2D uDepth; uniform vec2 uRes; uniform float uHard;
void main(){
  vec2 u = vUV;
  float seed = par.x;
  vec2 w = vec2(fbm(u*3.1+seed*13.0), fbm(u*3.1+seed*29.0))-0.5;
  vec2 q = u + w*0.2;
  float best=-1.0, edge=-1.0; vec3 n=vec3(0,0,1);
  for(int i=0;i<9;i++){
    float fi=float(i);
    vec2 c = vec2(hash12(vec2(fi,seed))-0.5, hash12(vec2(seed,fi+3.0))-0.5)*vec2(1.15,0.72);
    float r = 0.2+0.22*hash12(vec2(fi+7.0,seed*2.0))*(1.0-length(c)*0.6);
    if(i==0){ c=vec2(0); r=0.46; }
    vec2 d = q-c; float l=length(d);
    edge = max(edge, r-l);
    if(l<r){ float h = sqrt(r*r-l*l) + hash11(fi+seed)*0.12; if(h>best){best=h; n=vec3(d/r, sqrt(r*r-l*l)/r);} }
  }
  float soft = mix(0.16,0.012,uHard);
  float a = smoothstep(-soft*0.25, soft, edge + (fbm(q*7.0+seed)-0.5)*0.12);
  a *= 1.0-smoothstep(0.86,1.0,length(u));
  if(a<=0.001) discard;
  float ndl = dot(n, normalize(vec3(-0.45,0.75,0.5))) + (fbm(q*5.0+seed*3.0)-0.5)*0.55 + u.y*0.3;
  float k = smoothstep(0.28,0.36,ndl)*0.7 + smoothstep(-0.4,0.9,ndl)*0.3;
  vec3 col = mix(cD, cL, k);
  col = mix(col, cL*1.12, smoothstep(0.82,0.9,ndl)*0.7);
  float scene = texture(uDepth, gl_FragCoord.xy/uRes).r;
  a *= clamp((scene - vD)/ (vD*0.04+2.0), 0.0, 1.0);
  a *= par.y * smoothstep(0.3, 2.0, vD);
  o = vec4(col*a, a);
}
"""


class Env(dict):
    """Lighting / palette uniforms for the scene shader."""
    def __getattr__(self, k):
        return self[k]


def default_env(**kw):
    e = Env(
        uLightDir=tuple(norm([-0.5, 0.65, 0.55])), uLightCol=(0.9, 0.9, 1.0), uMidCol=(0.5, 0.52, 0.72),
        uShadowCol=(0.22, 0.22, 0.42), uRimCol=(0.4, 0.55, 0.9), uRimDir=tuple(norm([0.8, 0.5, -0.3])), uRimPow=0.66,
        uRim2Col=(0, 0, 0), uRim2Dir=(-1, 0, 0), uBounce=(0.2, 0.15, 0.3),
        uFogCol=(0.34, 0.32, 0.52), uFogColHi=(0.1, 0.13, 0.3), uFogDensity=0.0005, uFogStart=300.0, uFogHeight=200.0,
        uWinCol=(0.45, 0.95, 0.95), uWinCol2=(1.0, 0.75, 0.35), uWinLit=0.12,
        uCrackCenter=(0, 0, 0), uCrackRadius=0.0, uCrackCol=(1.0, 0.45, 0.08), uCrackGlow=1.0,
        uMagmaCol=(1.0, 0.13, 0.06), uMagmaHot=(1.0, 0.62, 0.15), uMagma=1.0,
        uGroundCol=(0.07, 0.08, 0.14), uCrater=0.0, uWaveR=0.0, uWaveCol=(1.0, 0.8, 0.5),
        uEnergyCol=(0.35, 0.95, 1.0), uEnergy=1.0,
        pt_pos=[(0, 0, 0, 0)] * 4, pt_col=[(0, 0, 0)] * 4,
        ink=(0.015, 0.012, 0.035), line=1.0, line_width=2.2, line_fade=900.0,
        hot_pos=(0, 0, 0), hot_col=(0, 0, 0), hot_range=1.0,
        shadow_center=(0, 150, 0), shadow_radius=450.0, shadows=True, uBoxRim=1.0,
    )
    e.update(kw)
    return e


class Renderer3D:
    INST = 22 * 4

    def __init__(self, gl):
        self.gl = gl
        ctx = gl.ctx
        self.prog = gl.program(SCENE_VS, SCENE_FS)
        self.sprog = gl.program(SHADOW_VS, SHADOW_FS)
        self.pprog = gl.program(PUFF_VS, PUFF_FS)
        self.kprog = gl.program(STREAK_VS, STREAK_FS)
        self.cprog = gl.program(SPRITE_VS, SPRITE_FS)
        self.outline = gl.pass_prog(OUTLINE_FS)
        self.down = gl.pass_prog(DOWN_FS)
        self.depthdown = gl.pass_prog(DEPTH_FS)
        sw, sh = W * SS, H * SS
        self.col = gl.tex(sw, sh, 4, 'f2', linear=False)
        self.geo = gl.tex(sw, sh, 4, 'f4', linear=False)
        self.zb = ctx.depth_renderbuffer((sw, sh))
        self.gfbo = ctx.framebuffer(color_attachments=[self.col, self.geo], depth_attachment=self.zb)
        self.ofbo = gl.fbo(sw, sh)
        self.out = gl.fbo(W, H)
        self.depth = gl.fbo(W, H, 4, 'f4', linear=False)
        self.shadow_tex = ctx.depth_texture((4096, 4096))
        self.shadow_tex.compare_func = '<='
        self.shadow_tex.filter = (moderngl.LINEAR, moderngl.LINEAR)
        self.shadow_tex.repeat_x = self.shadow_tex.repeat_y = False
        self.shadow_fbo = ctx.framebuffer(depth_attachment=self.shadow_tex)
        self.meshes = {}
        self._dyn = []

    def add_mesh(self, name, verts):
        vbo = self.gl.ctx.buffer(verts.astype('f4').tobytes())
        self.meshes[name] = {'vbo': vbo, 'n': len(verts), 'inst': None, 'cap': 0, 'vao': None, 'svao': None}

    def _bind_instances(self, m, data):
        ctx = self.gl.ctx
        n = len(data)
        if n > m['cap']:
            if m['inst'] is not None:
                m['inst'].release()
                m['vao'].release()
                m['svao'].release()
            cap = max(int(n * 1.5), 64)
            m['cap'] = cap
            m['inst'] = ctx.buffer(reserve=cap * self.INST, dynamic=True)
            m['vao'] = ctx.vertex_array(self.prog, [
                (m['vbo'], '3f 3f', 'in_pos', 'in_nrm'),
                (m['inst'], '4f 4f 4f 3f 3f 4f/i', 'i_r0', 'i_r1', 'i_r2', 'i_col', 'i_emis', 'i_par')], skip_errors=True)
            m['svao'] = ctx.vertex_array(self.sprog, [
                (m['vbo'], '3f 12x', 'in_pos'),
                (m['inst'], '4f 4f 4f 24x 4f/i', 'i_r0', 'i_r1', 'i_r2', 'i_par')], skip_errors=True)
        m['inst'].orphan()
        m['inst'].write(np.ascontiguousarray(data, 'f4').tobytes())

    def render(self, cam, batches, env, puffs=None, dynamic=None, time=0.0):
        """batches: dict name -> list of instance arrays. dynamic: list of (verts, instance).
        puffs: (N,17) array. Returns nothing; result in self.out (premultiplied) and self.depth."""
        ctx = self.gl.ctx
        merged = []
        for name, arrs in batches.items():
            if not arrs:
                continue
            data = np.concatenate(arrs) if isinstance(arrs, list) else arrs
            if len(data):
                merged.append((self.meshes[name], data))
        tmp = []
        for verts, inst in (dynamic or []):
            if len(verts) == 0:
                continue
            key = '__dyn%d' % len(tmp)
            self.add_mesh(key, verts)
            tmp.append(key)
            merged.append((self.meshes[key], inst))
        for m, data in merged:
            self._bind_instances(m, data)
            m['count'] = len(data)

        # --- shadow
        ldir = norm(env['uLightDir'])
        sc = np.asarray(env['shadow_center'], float)
        sr = env['shadow_radius']
        lview = look_at(sc + ldir * sr * 3.0, sc)
        lproj = ortho(sr, 1.0, sr * 6.0)
        lvp = lproj @ lview
        self.shadow_fbo.use()
        ctx.clear(depth=1.0)
        ctx.enable(moderngl.DEPTH_TEST)
        ctx.disable(moderngl.BLEND)
        if env['shadows']:
            self.sprog['uVP'].write(lvp.T.astype('f4').tobytes())
            for m, data in merged:
                m['svao'].render(moderngl.TRIANGLES, vertices=m['n'], instances=m['count'])

        # --- g-buffer
        self.gfbo.use()
        ctx.enable(moderngl.DEPTH_TEST)
        self.gfbo.clear(0, 0, 0, 0, depth=1.0)
        # clear geometry buffer to "infinitely far"
        self.gfbo.color_mask = (False, False, False, False), (True, True, True, True)
        self.gfbo.clear(2.0, 2.0, 1e7, 0.0, depth=1.0)
        self.gfbo.color_mask = (True, True, True, True), (True, True, True, True)
        ctx.clear_samplers()
        self.col_clear()
        p = self.prog
        uni = {k: v for k, v in env.items() if k.startswith('u')}
        uni.update(uCamPos=tuple(cam.eye), uCamFwd=tuple(cam.fwd), uTime=float(time), uVP=cam.vp,
                   uShadowMat=lvp, uShadowOn=1.0 if env['shadows'] else 0.0, uShadow=0)
        set_uniforms(p, uni)
        if 'uPtPos' in p:
            p['uPtPos'].write(np.array(env['pt_pos'], 'f4').tobytes())
        if 'uPtCol' in p:
            p['uPtCol'].write(np.array(env['pt_col'], 'f4').tobytes())
        self.shadow_tex.use(0)
        for m, data in merged:
            m['vao'].render(moderngl.TRIANGLES, vertices=m['n'], instances=m['count'])

        if puffs is not None and len(puffs):
            self._puffs(cam, env, puffs)

        for key in tmp:
            m = self.meshes.pop(key)
            m['vao'].release()
            m['svao'].release()
            m['inst'].release()
            m['vbo'].release()

        # --- outlines
        ctx.disable(moderngl.DEPTH_TEST)
        self.gl.fullscreen(self.outline, self.ofbo, {'uCol': self.col, 'uGeo': self.geo},
                           uWidth=float(env['line_width']), uLineFade=float(env['line_fade']),
                           uLine=float(env['line']), uInk=env['ink'])
        self.gl.fullscreen(self.down, self.out, {'uTex': self.ofbo.color_attachments[0]})
        self.gl.fullscreen(self.depthdown, self.depth, {'uTex': self.geo})

    def col_clear(self):
        """colour target must start transparent."""
        self.gfbo.color_mask = (True, True, True, True), (False, False, False, False)
        self.gfbo.clear(0.0, 0.0, 0.0, 0.0, depth=1.0)
        self.gfbo.color_mask = (True, True, True, True), (True, True, True, True)

    def _puffs(self, cam, env, puffs):
        ctx = self.gl.ctx
        buf = ctx.buffer(np.ascontiguousarray(puffs, 'f4').tobytes())
        vao = ctx.vertex_array(self.pprog, [
            (self.gl.quad, '2f', 'in_pos'),
            (buf, '4f 3f 3f 3f 4f/i', 'i_pr', 'i_c0', 'i_c1', 'i_c2', 'i_p')], skip_errors=True)
        ldv = norm(cam.view[:3, :3] @ norm(env['uLightDir']))
        set_uniforms(self.pprog, dict(
            uView=cam.view, uProj=cam.proj, uHotPos=env['hot_pos'], uHotCol=env['hot_col'], uHotRange=env['hot_range'],
            uLightDirV=tuple(ldv), uFogCol=env['uFogCol'], uFogColHi=env['uFogColHi'], uFogDensity=env['uFogDensity'],
            uFogStart=env['uFogStart'], uFogHeight=env['uFogHeight'], uCamPos=tuple(cam.eye), uCamFwd=tuple(cam.fwd)))
        vao.render(moderngl.TRIANGLE_STRIP, instances=len(puffs))
        vao.release()
        buf.release()

    def streaks(self, cam, target_fbo, data, use_depth=True):
        """data (N,12): start xyz, width, end xyz, soft, rgb, alpha. Additive."""
        if data is None or len(data) == 0:
            return
        ctx = self.gl.ctx
        buf = ctx.buffer(np.ascontiguousarray(data, 'f4').tobytes())
        vao = ctx.vertex_array(self.kprog, [
            (self.gl.quad, '2f', 'in_pos'), (buf, '4f 4f 4f/i', 'i_a', 'i_b', 'i_c')])
        target_fbo.use()
        ctx.disable(moderngl.DEPTH_TEST)
        ctx.enable(moderngl.BLEND)
        ctx.blend_func = moderngl.ONE, moderngl.ONE
        set_uniforms(self.kprog, dict(uView=cam.view, uProj=cam.proj, uRes=(W, H), uDepth=0))
        if use_depth:
            self.depth.color_attachments[0].use(0)
        else:
            self.far_depth().use(0)
        vao.render(moderngl.TRIANGLE_STRIP, instances=len(data))
        ctx.disable(moderngl.BLEND)
        vao.release()
        buf.release()

    def sprites(self, cam, target_fbo, data, use_depth=True, hard=0.5):
        """soft/painted cloud billboards, (N,15), drawn back to front, premultiplied."""
        if data is None or len(data) == 0:
            return
        ctx = self.gl.ctx
        d = ((data[:, :3] - cam.eye) @ cam.fwd)
        data = data[np.argsort(-d)]
        buf = ctx.buffer(np.ascontiguousarray(data, 'f4').tobytes())
        vao = ctx.vertex_array(self.cprog, [(self.gl.quad, '2f', 'in_pos'), (buf, '4f 4f 4f 3f/i', 'i_pr', 'i_p', 'i_c', 'i_l')], skip_errors=True)
        target_fbo.use()
        ctx.disable(moderngl.DEPTH_TEST)
        ctx.enable(moderngl.BLEND)
        ctx.blend_func = moderngl.ONE, moderngl.ONE_MINUS_SRC_ALPHA
        set_uniforms(self.cprog, dict(uView=cam.view, uProj=cam.proj, uRes=(W, H), uDepth=0, uHard=float(hard)))
        (self.depth.color_attachments[0] if use_depth else self.far_depth()).use(0)
        vao.render(moderngl.TRIANGLE_STRIP, instances=len(data))
        ctx.disable(moderngl.BLEND)
        vao.release()
        buf.release()

    def far_depth(self):
        if not hasattr(self, '_far'):
            self._far = self.gl.tex(1, 1, 4, 'f4')
            self._far.write(np.array([1e8, 0, 0, 1], 'f4').tobytes())
        return self._far


def puffs(pos, radius, c0, c1, c2, seed, glow=0.0, oid=1000.0, dissolve=0.0):
    n = len(pos)
    out = np.zeros((n, 17), 'f4')
    out[:, 0:3] = pos
    out[:, 3] = radius
    out[:, 4:7] = c0
    out[:, 7:10] = c1
    out[:, 10:13] = c2
    out[:, 13] = seed
    out[:, 14] = glow
    out[:, 15] = oid
    out[:, 16] = dissolve
    return out


def sprite(pos, radius, dark, light, seed, alpha=1.0, rot=0.0, stretch=1.0):
    n = len(pos)
    out = np.zeros((n, 15), 'f4')
    out[:, 0:3] = pos
    out[:, 3] = radius
    out[:, 4] = seed
    out[:, 5] = alpha
    out[:, 6] = rot
    out[:, 7] = stretch
    out[:, 8:11] = dark
    out[:, 12:15] = light
    return out


def streak(a, b, width, color, alpha, soft=0.0):
    n = len(a)
    out = np.zeros((n, 12), 'f4')
    out[:, 0:3] = a
    out[:, 3] = width
    out[:, 4:7] = b
    out[:, 7] = soft
    out[:, 8:11] = color
    out[:, 11] = alpha
    return out

"""Painted anime sky: gradient, stars, moon, glow, wind clouds, cel-shaded cumulus
(painted once into mask textures, coloured live so the palette can flip on impact),
cloud-parting rings and a ray-marched cloud sea."""
import math
import numpy as np
import moderngl
from .core import W, H, NOISE_GLSL, set_uniforms, norm

CUMULUS_FS = """
#version 430
""" + NOISE_GLSL + """
in vec2 uv; out vec4 o;
uniform sampler2D uS;   // N x 1 : x,y,r,z
uniform int uN;
uniform float uSeed;
void main(){
  vec2 p = vec2(uv.x*2.0, uv.y);
  vec2 w = vec2(fbm(p*9.0+uSeed), fbm(p*9.0+uSeed+31.0))-0.5;
  vec2 w2 = vec2(fbm(p*30.0+uSeed+7.0), fbm(p*30.0+uSeed+57.0))-0.5;
  vec2 q = p + w*0.055 + w2*0.022;
  float best=-1e3; vec3 nsum=vec3(0); float wsum=0.0; vec3 ntop=vec3(0,0,1);
  float cover=0.0;
  for(int i=0;i<uN;i++){
    vec4 s = texelFetch(uS, ivec2(i,0), 0);
    vec2 d = q - s.xy;
    float d2 = dot(d,d), r2=s.z*s.z;
    if(d2<r2){
      float h = sqrt(r2-d2) + s.w;
      vec3 nn = vec3(d/s.z, sqrt(r2-d2)/s.z);
      cover = max(cover, smoothstep(s.z, s.z-0.0035, sqrt(d2)));
      float wk = exp(min(h*55.0, 60.0));
      nsum += nn*wk; wsum += wk;
      if(h>best){ best=h; ntop=nn; }
    }
  }
  float base = 0.085 + (fbm(vec2(p.x*7.0,uSeed))-0.5)*0.05;
  cover *= smoothstep(base-0.012, base+0.012, q.y);
  if(cover<=0.0){ o=vec4(0); return; }
  vec3 n = normalize(mix(normalize(nsum/max(wsum,1e-20)), ntop, 0.3));
  vec3 L = normalize(vec3(-0.55,0.74,0.38));
  float tex = fbm(q*16.0+uSeed)-0.5;
  float ndl = dot(n,L) + tex*0.55;
  // height shading: bases in shadow, crowns lit
  float hs = smoothstep(0.08,0.66,q.y + (fbm(q*4.0+3.0)-0.5)*0.45);
  float light = ndl*0.62 + hs*0.62 - 0.22;
  float k = smoothstep(0.12,0.17,light)*0.42 + smoothstep(0.52,0.56,light)*0.42 + smoothstep(-0.2,0.9,light)*0.16;
  k = mix(k, k*0.4, smoothstep(0.3,0.06,q.y));
  float rim = smoothstep(0.62,0.3,ntop.z) * smoothstep(0.25,0.75,dot(normalize(ntop.xy+1e-5), vec2(-0.6,0.8))) * smoothstep(0.2,0.5,light);
  o = vec4(k, cover, rim*cover, hs);
}
"""

SKY_FS = """
#version 430
""" + NOISE_GLSL + """
in vec2 uv; out vec4 o;
uniform vec3 uCamPos, uRight, uUp, uFwd;
uniform float uTanFov, uAspect, uTime;
uniform vec3 uZenith, uMid, uHorizon, uBelow;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uSunSize, uSunGlow;
uniform vec3 uMoonDir; uniform float uMoonR; uniform vec3 uMoonCol;
uniform float uStars;
uniform vec3 uCloudShadow, uCloudMid, uCloudLight, uCloudRim;
uniform float uCirrus; uniform vec2 uWind;
uniform sampler2D uCu0, uCu1, uCu2;
uniform vec4 uCuA[16];  // azimuth, base elevation, width, height
uniform vec4 uCuB[16];  // texture index, haze, flip, opacity
uniform int uCuN;
uniform vec3 uRingDir; uniform float uRingR, uRingW, uRingStr; uniform vec3 uRingCol;
uniform float uSea, uSeaY; uniform float uStreakCloud;
uniform float uMount; uniform vec3 uMountCol;

float seaH(vec2 p){
  vec2 w = vec2(vnoise(p*0.7), vnoise(p*0.7+9.0))*0.8;
  float s=0.0,a=0.55; vec2 q=p+w;
  for(int i=0;i<5;i++){ float n=vnoise(q); s+=a*(1.0-abs(n*2.0-1.0)); q=mat2(1.7,1.1,-1.1,1.7)*q; a*=0.46; }
  return s*vnoise(p*0.23+3.0)*1.5;
}

void main(){
  vec2 s = uv*2.0-1.0;
  vec3 d = normalize(uFwd + uRight*s.x*uTanFov*uAspect + uUp*s.y*uTanFov);
  float e = d.y;
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0,0.22,e));
  col = mix(col, uZenith, smoothstep(0.18,0.75,e));
  col = mix(col, uBelow, smoothstep(0.0,-0.18,e));
  // painterly banding variation
  float az = atan(d.x,-d.z);
  col *= 0.965 + 0.07*fbm(vec2(az*3.0, e*22.0));

  // stars
  if(uStars>0.0 && e>-0.02){
    for(int layer=0; layer<2; layer++){
      float sc = layer==0 ? 90.0 : 220.0;
      vec2 g = vec2(az, asin(clamp(e,-1.0,1.0))) * sc;
      vec2 c = floor(g), f = fract(g)-0.5;
      float h = hash12(c+float(layer)*17.0);
      if(h>0.92){
        vec2 off = vec2(hash12(c+3.1), hash12(c+7.7))-0.5;
        float r = length(f-off*0.6);
        float b = smoothstep(layer==0?0.12:0.16, 0.0, r) * (0.4+0.6*hash12(c+1.3));
        b *= 0.85+0.15*sin(uTime*2.5+h*60.0);
        col += vec3(0.8,0.87,1.0)*b*uStars*smoothstep(0.0,0.25,e);
      }
    }
    float mw = exp(-pow(dot(d, normalize(vec3(0.6,-0.55,0.35))),2.0)*22.0);
    col += vec3(0.10,0.09,0.18)*mw*fbm(vec2(az*9.0,e*14.0))*uStars*1.6*smoothstep(0.0,0.3,e);
  }
  // moon
  if(uMoonR>0.0){
    vec3 md = normalize(uMoonDir);
    float a = acos(clamp(dot(d,md),-1.0,1.0));
    vec3 mx = normalize(cross(md, vec3(0,1,0))), my = cross(mx,md);
    vec2 q = vec2(dot(d,mx), dot(d,my))/uMoonR;
    if(a<uMoonR*1.004){
      float cr = fbm(q*2.4+5.0), cr2 = fbm(q*6.0);
      vec3 m = uMoonCol * (1.0 - 0.17*smoothstep(0.46,0.52,cr) - 0.08*smoothstep(0.55,0.6,cr2));
      m *= 0.9+0.1*smoothstep(1.0,0.2,length(q+vec2(0.3,-0.3)));
      col = mix(col, m*1.25, smoothstep(uMoonR*1.004, uMoonR*0.99, a));
    }
    col += uMoonCol*(0.28*exp(-max(a-uMoonR,0.0)/(uMoonR*0.55)) + 0.09*exp(-a/(uMoonR*5.0)))*(1.0-smoothstep(uMoonR, uMoonR*0.985, a));
  }
  // sun / blast glow
  {
    float a = acos(clamp(dot(d,normalize(uSunDir)),-1.0,1.0));
    col += uSunCol*(smoothstep(uSunSize, uSunSize*0.8, a)*2.0*step(1e-4,uSunSize) + exp(-a/max(uSunGlow,1e-3))*0.8 + exp(-a/max(uSunGlow*3.5,1e-3))*0.25)*step(1e-4,uSunGlow);
  }

  // ring-shaped parting of the clouds
  float ringHole = 0.0; vec3 dd = d;
  if(uRingStr>0.0){
    float a = acos(clamp(dot(d,normalize(uRingDir)),-1.0,1.0));
    vec3 rc = normalize(uRingDir);
    vec3 tx = normalize(cross(rc, vec3(0.1,0.0,1.0))), ty = cross(rc,tx);
    float th = atan(dot(d,ty), dot(d,tx));
    float wob = (fbm(vec2(th*5.0, 3.0))-0.5)*uRingW*2.2;
    ringHole = smoothstep(uRingR+wob, uRingR+wob-uRingW, a)*uRingStr;
    dd = normalize(d - (rc - d*dot(rc,d))*uRingR*0.5*uRingStr*smoothstep(uRingR*2.2,uRingR,a));
  }

  // high wind-swept clouds
  if(uCirrus>0.0 && dd.y>0.0){
    vec2 p = dd.xz/(dd.y+0.16);
    p += uWind*uTime;
    vec2 q = vec2(p.x*0.8 + p.y*0.35, p.y*2.6 - p.x*0.5);
    float n = fbm(q*1.15 + fbm(q*2.6)*1.5);
    float n2 = fbm(q*3.4 + 11.0);
    float c = smoothstep(0.52,0.60,n) * (0.65+0.35*smoothstep(0.35,0.65,n2));
    float lit = smoothstep(0.60,0.66,n + (n2-0.5)*0.18);
    float fade = smoothstep(0.0,0.14,dd.y)*(1.0-ringHole);
    vec3 cc = mix(uCloudShadow, uCloudMid, smoothstep(0.55,0.58,n));
    cc = mix(cc, uCloudLight, lit);
    col = mix(col, cc, c*fade*uCirrus*0.85);
  }
  // long horizontal stratus bands near the horizon
  if(uStreakCloud>0.0 && dd.y>-0.02 && dd.y<0.3){
    vec2 q = vec2(az*3.2 + uTime*uWind.x*0.2, dd.y*38.0);
    float n = fbm(q + vec2(fbm(q*2.0)*1.3,0.0));
    float c = smoothstep(0.55,0.58,n)*smoothstep(0.3,0.08,dd.y)*smoothstep(-0.02,0.02,dd.y);
    float lit = smoothstep(0.0,0.05, n - fbm(q+vec2(0.0,0.35)+vec2(fbm(q*2.0)*1.3,0.0)));
    col = mix(col, mix(uCloudShadow, uCloudRim, lit*0.8), c*uStreakCloud*(1.0-ringHole));
  }

  // cumulus towers
  for(int i=0;i<uCuN;i++){
    vec4 A=uCuA[i], B=uCuB[i];
    float el = asin(clamp(dd.y,-1.0,1.0));
    float a2 = atan(dd.x,-dd.z);
    float da = a2-A.x; da -= 6.2831853*floor(da/6.2831853+0.5);
    vec2 t = vec2(da/A.z+0.5, (el-A.y)/A.w);
    if(t.x<=0.0||t.x>=1.0||t.y<=0.0||t.y>=1.0) continue;
    if(B.z>0.5) t.x=1.0-t.x;
    int ti=int(B.x+0.5);
    vec4 m = ti==0 ? textureLod(uCu0,t,0.0) : (ti==1 ? textureLod(uCu1,t,0.0) : textureLod(uCu2,t,0.0));
    if(m.g<=0.0) continue;
    float k=m.r;
    vec3 cc = mix(uCloudShadow, uCloudMid, smoothstep(0.0,0.5,k));
    cc = mix(cc, uCloudLight, smoothstep(0.5,1.0,k));
    cc = mix(cc, uCloudRim, m.b*smoothstep(0.35,0.75,k));
    cc = mix(cc, uHorizon, clamp(B.y + (1.0-smoothstep(0.0,0.45,t.y))*0.45,0.0,1.0));
    float sunA = acos(clamp(dot(d,normalize(uSunDir)),-1.0,1.0));
    cc += uSunCol*exp(-sunA/max(uSunGlow*2.5,1e-3))*0.4*(0.3+m.b)*step(1e-4,uSunGlow);
    col = mix(col, cc, m.g*B.w*(1.0-ringHole));
  }

  // distant mountain ranges
  if(uMount>0.0 && d.y<0.09 && d.y>-0.06){
    for(int i=0;i<3;i++){
      float fi=float(i);
      float h = 0.010 + 0.040*(1.0-fi*0.3)*pow(fbm(vec2(az*(4.0+fi*2.3)+fi*7.0, fi)),1.6)*1.6 - fi*0.007;
      h += 0.006*(fbm(vec2(az*40.0, fi*3.0))-0.5);
      if(d.y < h){
        vec3 mc = mix(uHorizon, uMountCol, 0.35+0.3*fi);
        mc = mix(mc, uHorizon, smoothstep(0.015,-0.03,d.y)*0.7);
        col = mix(col, mc, uMount*smoothstep(0.0,0.0012,h-d.y));
      }
    }
  }
  // a rolled-up bank of cumulus pushed to the rim of the hole: two tiers of cel lobes
  if(uRingStr>0.0){
    vec3 rc = normalize(uRingDir);
    float a = acos(clamp(dot(d,rc),-1.0,1.0));
    if(a<uRingR+uRingW*3.5 && a>uRingR-uRingW*3.0){
      vec3 tx = normalize(cross(rc, vec3(0.1,0.0,1.0))), ty = cross(rc,tx);
      vec2 p = vec2(dot(d,tx), dot(d,ty));
      p = p/max(length(p),1e-5)*a;
      p += (vec2(fbm(p*2.4/uRingW), fbm(p*2.4/uRingW+7.0))-0.5)*uRingW*0.55;
      vec2 up = vec2(dot(vec3(0,1,0),tx), dot(vec3(0,1,0),ty));
      float best=-1e3, cover=0.0; vec2 bn=vec2(0); float bz=1.0; float bsd=0.0;
      int N = int(clamp(6.2831853*uRingR/(uRingW*0.62), 14.0, 80.0));
      for(int tier=0; tier<2; tier++){
        int M = tier==0 ? N : N*2;
        for(int i=0;i<M;i++){
          float fi=float(i)+float(tier)*131.0;
          float h1=hash12(vec2(fi,1.7)), h2=hash12(vec2(fi,5.3)), h3=hash12(vec2(fi,9.1));
          float ang=(float(i)+(h1-0.5)*0.9)*6.2831853/float(M);
          float rr = uRingR + (tier==0 ? (h2-0.5)*uRingW*0.7 : uRingW*(0.25+1.1*h2*h2));
          float sz = tier==0 ? uRingW*(0.42+0.7*h3*h3) : uRingW*(0.16+0.34*h3);
          vec2 q = p - rr*vec2(cos(ang),sin(ang));
          float d2=dot(q,q);
          if(d2<sz*sz){
            float h = sqrt(sz*sz-d2) + (tier==0?0.0:uRingW*0.28) + h1*uRingW*0.2;
            cover = max(cover, smoothstep(sz, sz-0.0016, sqrt(d2)));
            if(h>best){ best=h; bn=q/sz; bz=sqrt(sz*sz-d2)/sz; bsd=h2; }
          }
        }
      }
      if(cover>0.0){
        vec2 inward = -p/max(length(p),1e-5);
        vec3 L = normalize(vec3(inward*0.85 + up*0.55, 0.42));
        vec3 n = normalize(vec3(bn, bz));
        float ndl = dot(n,L) + (fbm(p*5.0/uRingW)-0.5)*0.5;
        vec3 cc = mix(uCloudShadow, uCloudMid, smoothstep(0.1,0.15,ndl));
        cc = mix(cc, uCloudLight, smoothstep(0.52,0.56,ndl));
        float lip = smoothstep(0.35,-0.9,(a-uRingR)/uRingW);
        cc = mix(cc, uRingCol, smoothstep(0.66,0.7,ndl)*smoothstep(0.1,0.6,lip));
        col = mix(col, cc, cover*uRingStr*smoothstep(-0.02,0.05,d.y));
      }
    }
  }
  col += uRingCol*ringHole*0.04;

  // sea of clouds below
  if(uSea>0.0 && d.y<0.04){
    float scale = 0.0021;
    float H = 260.0;
    float ro = uCamPos.y - uSeaY;
    float t0 = d.y<-0.001 ? max((ro - H)/(-d.y), 0.0) : 1e6;
    float t1 = d.y<-0.001 ? (ro + 30.0)/(-d.y) : -1.0;
    if(t1>0.0 && t0<60000.0){
      t1 = min(t1, t0+9000.0);
      float t=t0, dt=(t1-t0)/70.0; float hit=-1.0;
      float prevT=t0;
      for(int i=0;i<72;i++){
        vec3 p = uCamPos + d*t;
        float h = seaH((p.xz+uWind*uTime*900.0)*scale)*H;
        if(p.y-uSeaY < h){ hit=t; break; }
        prevT=t; t+=dt*(1.0+float(i)*0.012);
      }
      if(hit<0.0) hit = t1;
      else { for(int i=0;i<5;i++){ float mid=0.5*(prevT+hit); vec3 p=uCamPos+d*mid;
               if(p.y-uSeaY < seaH((p.xz+uWind*uTime*900.0)*scale)*H) hit=mid; else prevT=mid; } }
      vec3 p = uCamPos + d*hit;
      vec2 q = (p.xz+uWind*uTime*900.0)*scale;
      float h = seaH(q);
      vec2 ld = normalize(uSunDir.xz+1e-4);
      float hl = seaH(q + ld*0.16);
      float slope = h - hl;
      vec3 cc = mix(uCloudShadow, uCloudMid, smoothstep(-0.07,-0.02,slope + (h-0.55)*0.25));
      cc = mix(cc, uCloudLight, smoothstep(0.07,0.11,slope + (h-0.6)*0.2));
      cc = mix(cc, uCloudRim, smoothstep(0.19,0.22,slope + (h-0.7)*0.2));
      cc *= 0.8+0.3*smoothstep(0.1,0.9,h);
      float fog = 1.0-exp(-hit/16000.0);
      cc = mix(cc, uHorizon, fog);
      col = mix(col, cc, uSea*smoothstep(0.02,-0.012,d.y));
    }
  }
  o = vec4(col,1.0);
}
"""


def cumulus_spheres(seed, tower=1.0):
    """Hierarchical cauliflower cluster in a 2x1 canvas: base lobes, crown lobes, small buds."""
    rng = np.random.default_rng(seed)
    S = []
    for i in range(14):
        x = rng.uniform(0.38, 1.62)
        S.append((x, rng.uniform(0.11, 0.2), rng.uniform(0.09, 0.17) * (1 - abs(x - 1) * 0.35), rng.uniform(0, 0.05)))
    cx = rng.uniform(0.8, 1.2)
    y = 0.22
    x = cx
    while y < 0.30 + 0.42 * tower:
        r = max(0.1, 0.24 - (y - 0.2) * 0.22) * rng.uniform(0.85, 1.1)
        S.append((x, y, r, rng.uniform(0.0, 0.04)))
        S.append((x + rng.uniform(-0.2, 0.2), y - rng.uniform(0.02, 0.09), r * 0.8, rng.uniform(0.0, 0.07)))
        x += rng.uniform(-0.09, 0.09)
        y += r * 0.55
    for side in (-1, 1):
        sx = cx + side * rng.uniform(0.28, 0.45)
        S.append((sx, rng.uniform(0.24, 0.36), rng.uniform(0.13, 0.18), 0.02))
    level = list(S)
    for gen, (k, scale) in enumerate(((5, 0.46), (3, 0.46))):
        nxt = []
        for (x, y, r, z) in level:
            if r < 0.03:
                continue
            for j in range(k):
                a = rng.uniform(-0.25, math.pi + 0.25)
                rr = r * scale * rng.uniform(0.7, 1.25)
                nx = x + math.cos(a) * r * 0.86
                ny = y + math.sin(a) * r * 0.86
                if ny + rr > 0.97 or nx - rr < 0.04 or nx + rr > 1.96:
                    continue
                nxt.append((nx, ny, rr, z + r * rng.uniform(0.1, 0.55)))
        S += nxt
        level = nxt
    return np.array(S[:1400], 'f4')


class Sky:
    def __init__(self, gl):
        self.gl = gl
        self.prog = gl.pass_prog(SKY_FS)
        cprog = gl.pass_prog(CUMULUS_FS)
        self.cu = []
        for i, (seed, tower) in enumerate(((3, 1.0), (11, 0.75), (27, 0.35))):
            S = cumulus_spheres(seed, tower)
            st = gl.ctx.texture((len(S), 1), 4, S.tobytes(), dtype='f4')
            st.filter = (moderngl.NEAREST, moderngl.NEAREST)
            fbo = gl.fbo(2048, 1024, 4, 'f1')
            gl.fullscreen(cprog, fbo, {'uS': st}, uN=len(S), uSeed=float(seed))
            self.cu.append(fbo.color_attachments[0])
            st.release()

    def draw(self, cam, fbo, p, time):
        d = dict(
            uZenith=(0.04, 0.06, 0.17), uMid=(0.11, 0.2, 0.42), uHorizon=(0.55, 0.45, 0.6), uBelow=(0.07, 0.08, 0.16),
            uSunDir=(0.0, 0.1, -1.0), uSunCol=(0, 0, 0), uSunSize=0.0, uSunGlow=0.2,
            uMoonDir=(0.4, 0.4, -1.0), uMoonR=0.0, uMoonCol=(0.9, 0.93, 1.0), uStars=0.0,
            uCloudShadow=(0.13, 0.15, 0.33), uCloudMid=(0.28, 0.33, 0.58), uCloudLight=(0.55, 0.63, 0.85),
            uCloudRim=(1.0, 0.82, 0.76), uCirrus=0.6, uWind=(0.012, 0.004),
            uMount=1.0, uMountCol=(0.08, 0.1, 0.22),
            uRingDir=(0.0, 1.0, 0.0), uRingR=0.0, uRingW=0.08, uRingStr=0.0, uRingCol=(1.0, 0.9, 0.7),
            uSea=0.0, uSeaY=0.0, uStreakCloud=0.8)
        clouds = p.get('cumulus', [])
        d.update({k: v for k, v in p.items() if k.startswith('u')})
        A = np.zeros((16, 4), 'f4')
        B = np.zeros((16, 4), 'f4')
        for i, c in enumerate(clouds[:16]):
            az, el, wdt, hgt, tex, haze, flip, op = c
            A[i] = (az, el, wdt, hgt)
            B[i] = (tex, haze, flip, op)
        d.update(uCamPos=tuple(cam.eye), uRight=tuple(cam.right), uUp=tuple(cam.up), uFwd=tuple(cam.fwd),
                 uTanFov=math.tan(math.radians(cam.fov) / 2), uAspect=W / H, uTime=float(time), uCuN=len(clouds[:16]))
        pr = self.prog
        if 'uCuA' in pr:
            pr['uCuA'].write(A.tobytes())
        if 'uCuB' in pr:
            pr['uCuB'].write(B.tobytes())
        self.gl.fullscreen(pr, fbo, {'uCu0': self.cu[0], 'uCu1': self.cu[1], 'uCu2': self.cu[2]}, **d)


def cloud_ring(seed=5, base=-0.02, n=11, hscale=1.0, haze=0.12):
    """A standard horizon of towering cumulus all around."""
    rng = np.random.default_rng(seed)
    out = []
    for i in range(n):
        az = -math.pi + (i + rng.uniform(-0.3, 0.3)) * 2 * math.pi / n
        w = rng.uniform(0.7, 1.15)
        h = w * 0.5 * rng.uniform(0.75, 1.15) * hscale
        out.append((az, base + rng.uniform(-0.015, 0.01), w, h, int(rng.integers(0, 3)),
                    haze + rng.uniform(0.0, 0.18), int(rng.integers(0, 2)), 1.0))
    out.sort(key=lambda c: -c[5])
    return out

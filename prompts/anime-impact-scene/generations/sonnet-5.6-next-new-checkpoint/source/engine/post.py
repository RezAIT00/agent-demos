"""Compositing: layer stacking, bloom, anamorphic streaks, god rays, shockwave refraction,
zoom blur, chromatic aberration, grade, grain, letterbox."""
import numpy as np
import moderngl
import skia
from .core import W, H, NOISE_GLSL

LAYER_FS = """
#version 430
in vec2 uv; out vec4 o;
uniform sampler2D uTex; uniform float uGain, uAlpha; uniform float uFlip;
uniform vec2 uOffset; uniform float uScale;
void main(){
  vec2 t = uFlip>0.5 ? vec2(uv.x, 1.0-uv.y) : uv;
  t = (t-0.5)/uScale+0.5 - uOffset;
  vec4 c = texture(uTex,t);
  o = vec4(c.rgb*uGain, c.a)*uAlpha;
}
"""

BRIGHT_FS = """
#version 430
in vec2 uv; out vec4 o;
uniform sampler2D uTex; uniform float uThresh;
void main(){
  vec2 px = 1.0/vec2(textureSize(uTex,0));
  vec3 c = (texture(uTex,uv+px*vec2(-.5,-.5)).rgb + texture(uTex,uv+px*vec2(.5,-.5)).rgb
          + texture(uTex,uv+px*vec2(-.5,.5)).rgb + texture(uTex,uv+px*vec2(.5,.5)).rgb)*0.25;
  float m = max(c.r,max(c.g,c.b));
  float k = max(m-uThresh,0.0)/max(m,1e-4);
  o = vec4(min(c*k, vec3(8.0)),1.0);
}
"""

DOWN_FS = """
#version 430
in vec2 uv; out vec4 o; uniform sampler2D uTex;
void main(){
  vec2 p = 1.0/vec2(textureSize(uTex,0));
  vec3 c = texture(uTex,uv).rgb*4.0;
  c += texture(uTex,uv+p*vec2(1,1)).rgb + texture(uTex,uv+p*vec2(-1,1)).rgb + texture(uTex,uv+p*vec2(1,-1)).rgb + texture(uTex,uv+p*vec2(-1,-1)).rgb;
  o = vec4(c/8.0,1.0);
}
"""
UP_FS = """
#version 430
in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform float uW;
void main(){
  vec2 p = 1.0/vec2(textureSize(uTex,0));
  vec3 c = vec3(0);
  c += texture(uTex,uv+p*vec2(-1,0)).rgb*2.0 + texture(uTex,uv+p*vec2(1,0)).rgb*2.0 + texture(uTex,uv+p*vec2(0,1)).rgb*2.0 + texture(uTex,uv+p*vec2(0,-1)).rgb*2.0;
  c += texture(uTex,uv+p*vec2(1,1)).rgb + texture(uTex,uv+p*vec2(-1,1)).rgb + texture(uTex,uv+p*vec2(1,-1)).rgb + texture(uTex,uv+p*vec2(-1,-1)).rgb;
  o = vec4(c/12.0*uW,1.0);
}
"""
STREAKH_FS = """
#version 430
in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform float uStep;
void main(){
  float px = 1.0/float(textureSize(uTex,0).x);
  vec3 c = vec3(0); float tot=0.0;
  for(int i=-8;i<=8;i++){ float w=exp(-float(i*i)/24.0); c+=texture(uTex,uv+vec2(float(i)*px*uStep,0)).rgb*w; tot+=w; }
  o = vec4(c/tot,1.0);
}
"""

FINAL_FS = """
#version 430
""" + NOISE_GLSL + """
in vec2 uv; out vec4 o;
uniform sampler2D uScene, uBloom, uStreak, uSoft;
uniform float uTime, uGrainSeed;
uniform float uBloomStr, uStreakStr, uDiffuse, uCA, uZoom, uVig, uGrain, uExposure, uContrast, uSat;
uniform vec2 uZoomC;
uniform vec4 uWave;   // centre uv, radius, width
uniform float uWaveStr;
uniform vec4 uWave2; uniform float uWave2Str;
uniform vec3 uShadowTint, uHighTint, uStreakCol;
uniform vec2 uRayPos; uniform float uRayStr; uniform vec3 uRayCol;
uniform vec3 uFlashCol; uniform float uFlash;
uniform float uFade, uBars;
uniform float uHeat; uniform vec2 uHeatC; uniform float uHeatR;

const float ASP = 16.0/9.0;

vec2 wave(vec2 t, vec4 w, float str, inout float ring){
  if(str==0.0) return t;
  vec2 d = (t-w.xy)*vec2(ASP,1.0);
  float r = length(d);
  float x = (r-w.z)/max(w.w,1e-3);
  float g = exp(-x*x);
  ring += g*abs(str);
  return t - normalize(d+1e-6)/vec2(ASP,1.0)*g*str*(x*0.5+0.5);
}

void main(){
  vec2 t = uv;
  float ring = 0.0;
  t = wave(t, uWave, uWaveStr, ring);
  t = wave(t, uWave2, uWave2Str, ring);
  if(uHeat>0.0){
    float r = length((t-uHeatC)*vec2(ASP,1.0));
    float m = exp(-r*r/(uHeatR*uHeatR));
    t += (vec2(vnoise(t*vec2(40,24)+uTime*7.0), vnoise(t*vec2(34,28)-uTime*6.0))-0.5)*uHeat*m;
  }
  vec2 cd = t-0.5;
  float ca = uCA*(0.35+dot(cd,cd)*2.6) + ring*0.12;
  vec3 col = vec3(0);
  if(uZoom>0.0005){
    float jit = hash12(uv*vec2(1920,1080)+uGrainSeed);
    for(int i=0;i<24;i++){
      float k = (float(i)+jit)/24.0;
      float s = 1.0 - uZoom*k;
      vec2 q = uZoomC + (t-uZoomC)*s;
      vec2 off = (q-0.5)*ca;
      col.r += texture(uScene,q+off).r; col.g += texture(uScene,q).g; col.b += texture(uScene,q-off).b;
    }
    col/=24.0;
  } else {
    vec2 off = cd*ca;
    col = vec3(texture(uScene,t+off).r, texture(uScene,t).g, texture(uScene,t-off).b);
  }
  vec3 bloom = texture(uBloom,t).rgb;
  col += bloom*uBloomStr;
  col += texture(uStreak,t).rgb*uStreakCol*uStreakStr;
  if(uRayStr>0.0){
    vec2 dlt = (uRayPos - t)/48.0;
    vec2 q = t; float jit = hash12(uv*911.0+uGrainSeed); q += dlt*jit;
    vec3 acc = vec3(0); float w=1.0;
    for(int i=0;i<48;i++){
      vec3 s = texture(uScene, clamp(q,0.001,0.999)).rgb;
      acc += max(s-0.55,0.0)*w; w*=0.962; q+=dlt;
    }
    col += acc/16.0*uRayCol*uRayStr;
  }
  // diffusion filter: soft screen of the blurred frame
  vec3 soft = texture(uSoft,t).rgb;
  vec3 sc = 1.0 - (1.0-clamp(col,0.0,1.0))*(1.0-clamp(soft,0.0,1.0)*uDiffuse);
  col = max(col, sc);

  col *= uExposure;
  float lum = dot(col, vec3(0.2126,0.7152,0.0722));
  col = mix(vec3(lum), col, uSat);
  col = (col-0.45)*uContrast+0.45;
  col = max(col,0.0);
  col += uShadowTint*(1.0-smoothstep(0.0,0.5,lum));
  col *= mix(vec3(1.0), uHighTint, smoothstep(0.35,1.0,lum));
  // hue-preserving shoulder, hot cores roll to white
  float m = max(col.r,max(col.g,col.b));
  if(m>0.82){
    float nm = 0.82 + 0.18*(1.0-exp(-(m-0.82)/0.35));
    vec3 hp = col*(nm/m);
    col = mix(hp, vec3(nm), smoothstep(1.3,4.0,m));
  }
  vec2 v = cd*vec2(1.0,0.82);
  col *= 1.0 - uVig*smoothstep(0.28,0.82,length(v));
  // film grain, held on twos
  float g = hash12(floor(uv*vec2(1920,1080)/1.4)+uGrainSeed*13.7)-0.5;
  float g2 = vnoise(uv*vec2(960,540)+uGrainSeed*31.0)-0.5;
  col += (g*0.6+g2*0.7)*uGrain*(1.0-0.6*smoothstep(0.4,1.0,lum));
  col = mix(col, uFlashCol, uFlash);
  col *= 1.0-uFade;
  if(uBars>0.0){ float b = smoothstep(uBars, uBars-0.0012, min(uv.y,1.0-uv.y)); col *= 1.0-b; }
  col += (hash12(uv*vec2(1733,977)+uGrainSeed)-0.5)/255.0;
  o = vec4(clamp(col,0.0,1.0),1.0);
}
"""


class Layer:
    """A skia canvas backed by a premultiplied RGBA array."""

    def __init__(self):
        self.arr = np.zeros((H, W, 4), np.uint8)
        self.surface = skia.Surface(self.arr, colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kPremul_AlphaType)

    def begin(self):
        self.arr[:] = 0
        c = self.surface.getCanvas()
        c.restoreToCount(1)
        c.resetMatrix()
        return c


class Compositor:
    def __init__(self, gl):
        self.gl = gl
        ctx = gl.ctx
        self.scene = gl.fbo(W, H)
        self.scene.color_attachments[0].repeat_x = False
        self.p_layer = gl.pass_prog(LAYER_FS)
        self.p_bright = gl.pass_prog(BRIGHT_FS)
        self.p_down = gl.pass_prog(DOWN_FS)
        self.p_up = gl.pass_prog(UP_FS)
        self.p_streak = gl.pass_prog(STREAKH_FS)
        self.p_final = gl.pass_prog(FINAL_FS)
        self.mips = [gl.fbo(W >> i, H >> i) for i in range(1, 7)]
        self.softm = [gl.fbo(W >> i, H >> i) for i in range(1, 4)]
        self.st = [gl.fbo(W // 4, H // 4), gl.fbo(W // 4, H // 4)]
        self.out = ctx.framebuffer(color_attachments=[ctx.texture((W, H), 3)])
        self.layer = Layer()
        self.ltex = ctx.texture((W, H), 4)
        self.ltex.repeat_x = self.ltex.repeat_y = False

    def clear(self, color=(0, 0, 0)):
        self.scene.use()
        self.scene.clear(color[0], color[1], color[2], 1.0)

    def over(self, tex, gain=1.0, alpha=1.0, blend='premul', flip=False, offset=(0, 0), scale=1.0):
        self.gl.fullscreen(self.p_layer, self.scene, {'uTex': tex}, blend=blend, uGain=float(gain), uAlpha=float(alpha),
                           uFlip=1.0 if flip else 0.0, uOffset=offset, uScale=float(scale))

    def draw2d(self, fn, gain=1.0, alpha=1.0, blend='premul'):
        """fn(canvas) draws a layer which is composited over the scene."""
        c = self.layer.begin()
        fn(c)
        self.layer.surface.flushAndSubmit()
        self.ltex.write(self.layer.arr.tobytes())
        self.over(self.ltex, gain, alpha, blend, flip=True)

    def finish(self, frame, **p):
        gl = self.gl
        ctx = gl.ctx
        d = dict(bloom=0.55, thresh=0.82, streak=0.12, streak_col=(0.55, 0.7, 1.0), diffuse=0.22, ca=0.0016, zoom=0.0,
                 zoom_c=(0.5, 0.5), vig=0.38, grain=0.035, exposure=1.0, contrast=1.04, sat=1.06,
                 shadow_tint=(0.0, 0.0, 0.0), high_tint=(1.0, 1.0, 1.0), wave=(0.5, 0.5, 0.0, 0.05), wave_str=0.0,
                 wave2=(0.5, 0.5, 0.0, 0.05), wave2_str=0.0, ray_pos=(0.5, 0.5), ray_str=0.0, ray_col=(1.0, 0.9, 0.7),
                 flash=0.0, flash_col=(1.0, 1.0, 1.0), fade=0.0, bars=0.0, heat=0.0, heat_c=(0.5, 0.5), heat_r=0.2)
        d.update(p)
        scene = self.scene.color_attachments[0]
        m = self.mips
        gl.fullscreen(self.p_bright, m[0], {'uTex': scene}, uThresh=d['thresh'])
        for i in range(1, len(m)):
            gl.fullscreen(self.p_down, m[i], {'uTex': m[i - 1].color_attachments[0]})
        # anamorphic streak from the bright pass
        gl.fullscreen(self.p_streak, self.st[0], {'uTex': m[1].color_attachments[0]}, uStep=2.0)
        gl.fullscreen(self.p_streak, self.st[1], {'uTex': self.st[0].color_attachments[0]}, uStep=7.0)
        gl.fullscreen(self.p_streak, self.st[0], {'uTex': self.st[1].color_attachments[0]}, uStep=18.0)
        for i in range(len(m) - 1, 0, -1):
            gl.fullscreen(self.p_up, m[i - 1], {'uTex': m[i].color_attachments[0]}, blend='add', uW=0.82)
        # soft copy for diffusion
        src = scene
        for f in self.softm:
            gl.fullscreen(self.p_down, f, {'uTex': src})
            src = f.color_attachments[0]
        gl.fullscreen(self.p_final, self.out,
                      {'uScene': scene, 'uBloom': m[0].color_attachments[0], 'uStreak': self.st[0].color_attachments[0],
                       'uSoft': src},
                      uTime=frame / 24.0, uGrainSeed=float((frame // 2) % 97), uBloomStr=d['bloom'] * 0.33,
                      uStreakStr=d['streak'], uStreakCol=d['streak_col'], uDiffuse=d['diffuse'], uCA=d['ca'],
                      uZoom=d['zoom'], uZoomC=d['zoom_c'], uVig=d['vig'], uGrain=d['grain'], uExposure=d['exposure'],
                      uContrast=d['contrast'], uSat=d['sat'], uShadowTint=d['shadow_tint'], uHighTint=d['high_tint'],
                      uWave=d['wave'], uWaveStr=d['wave_str'], uWave2=d['wave2'], uWave2Str=d['wave2_str'],
                      uRayPos=d['ray_pos'], uRayStr=d['ray_str'], uRayCol=d['ray_col'], uFlash=d['flash'],
                      uFlashCol=d['flash_col'], uFade=d['fade'], uBars=d['bars'], uHeat=d['heat'],
                      uHeatC=d['heat_c'], uHeatR=d['heat_r'])

    def read(self):
        """Final frame as (H,W,3) uint8, top row first."""
        data = self.out.read(components=3, alignment=1)
        return np.frombuffer(data, np.uint8).reshape(H, W, 3)[::-1]

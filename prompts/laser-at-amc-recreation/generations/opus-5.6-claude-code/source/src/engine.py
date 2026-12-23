"""Shared HDR renderer: moderngl (OpenGL 4.3) float targets, additive ribbons/sprites with analytic
depth of field, sub-frame accumulation for motion blur, and one film-wide post chain."""
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lib'))
import numpy as np, moderngl
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/')
FPS = 24.0

GLSL = """
#version 430
#define PI 3.14159265359
#define pow(a,b) pow(max(abs(a),1e-9),b)
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm2(vec2 p,int o){float a=.5,s=0.;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<o;i++){s+=a*n2(p);p=m*p*2.03+7.1;a*=.5;}return s;}
float fbm3(vec3 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*n3(p);p=p*2.03+vec3(7.1,3.3,1.7);p.xy=mat2(.8,.6,-.6,.8)*p.xy;a*=.5;}return s;}
vec3 hsv(float h,float s,float v){vec3 k=clamp(abs(mod(h*6.+vec3(0,4,2),6.)-3.)-1.,0.,1.);return v*mix(vec3(1),k,s);}
vec3 spectrum(float x){ // 0 red .. 1 violet, smooth
 return clamp(vec3(exp(-pow((x-.12)/.22,2.))+.45*exp(-pow((x-.98)/.13,2.)),exp(-pow((x-.42)/.2,2.)),exp(-pow((x-.78)/.2,2.))),0.,1.);}
"""
FSQ = "#version 430\nout vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}"

def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def ease(a, b, x, p=2.0):
    """ease-out interpolation parameter"""
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return 1 - (1 - t) ** p
def keys(x, *kv):
    """monotone-cubic key interpolation: keys(t, (t0,v0),(t1,v1)...)"""
    from scipy.interpolate import PchipInterpolator
    k = [a for a, _ in kv]; v = np.array([b for _, b in kv], float)
    r = PchipInterpolator(k, v, axis=0)(np.clip(x, k[0], k[-1])); return r if np.ndim(r) else float(r)

def look_at(eye, at, up=(0, 0, 1)):
    eye, at, up = (np.array(v, float) for v in (eye, at, up))
    f = at - eye; f /= np.linalg.norm(f); s = np.cross(f, up); s /= np.linalg.norm(s); u = np.cross(s, f)
    m = np.eye(4); m[0, :3], m[1, :3], m[2, :3] = s, u, -f; m[:3, 3] = -m[:3, :3] @ eye; return m
def persp(fovx, asp, n=.01, f=1000.):
    x = 1 / math.tan(math.radians(fovx) / 2); return np.array([[x, 0, 0, 0], [0, x * asp, 0, 0], [0, 0, (f + n) / (n - f), 2 * f * n / (n - f)], [0, 0, -1, 0.]])

class Pass:
    def __init__(s, e, fs):
        s.e = e; s.p = e.ctx.program(vertex_shader=FSQ, fragment_shader=GLSL + "in vec2 uv;out vec4 o;uniform vec2 res;\n" + fs)
        s.v = e.ctx.vertex_array(s.p, [])
    def __call__(s, dst, tex={}, **u):
        dst.use(); s.e.ctx.viewport = (0, 0, *dst.size)
        i = 0
        for k, t in tex.items():
            if k in s.p: t.use(i); s.p[k].value = i
            i += 1
        s.e.setu(s.p, res=dst.size, **u); s.v.render(moderngl.TRIANGLES, 3)

class Eng:
    def __init__(s, w=2560, h=1072):
        s.ctx = moderngl.create_standalone_context(require=430); s.w, s.h = w, h; s.asp = w / h
        s.px = w / 2560.  # scale factor for pixel sizes given at full res
        s._cache = {}
        c = s.ctx; c.enable(moderngl.PROGRAM_POINT_SIZE)
        s.copy = s.fs("uniform sampler2D t;uniform vec3 g;void main(){o=vec4(texture(t,uv).rgb*g,1);}")
        s._initprims(); s._initpost()
    # -- helpers
    def setu(s, p, **u):
        for k, v in u.items():
            if k not in p: continue
            if isinstance(v, np.ndarray):
                if v.shape == (4, 4): p[k].write(v.T.astype('f4').tobytes())
                elif v.shape == (3, 3): p[k].write(v.T.astype('f4').tobytes())
                elif getattr(p[k], 'array_length', 1) > 1: p[k].write(v.astype('f4').tobytes())
                else: p[k].value = tuple(float(x) for x in v.ravel())
            elif isinstance(v, (bool, np.bool_)): p[k].value = bool(v)
            else: p[k].value = v if not isinstance(v, np.generic) else v.item()
    def tex(s, w=None, h=None, c=4, dt='f2', data=None, rep=False, mip=False):
        t = s.ctx.texture((w or s.w, h or s.h), c, data, dtype=dt); t.filter = (moderngl.LINEAR, moderngl.LINEAR)
        t.repeat_x = t.repeat_y = rep
        if mip: t.build_mipmaps(); t.filter = (moderngl.LINEAR_MIPMAP_LINEAR, moderngl.LINEAR); t.anisotropy = 16
        return t
    def fbo(s, w=None, h=None, c=4, dt='f2', key=None):
        if key and key in s._cache: return s._cache[key]
        f = s.ctx.framebuffer([s.tex(w, h, c, dt)]); f.t = f.color_attachments[0]; f.clear()
        if key: s._cache[key] = f
        return f
    def fs(s, src):
        return Pass(s, src)
    def add(s):  s.ctx.enable(moderngl.BLEND); s.ctx.blend_func = moderngl.ONE, moderngl.ONE
    def over(s): s.ctx.enable(moderngl.BLEND); s.ctx.blend_func = moderngl.ONE, moderngl.ONE_MINUS_SRC_ALPHA
    def opaque(s): s.ctx.disable(moderngl.BLEND)
    def read(s, f, c=3): return np.frombuffer(f.read(components=c, dtype='f4'), 'f4').reshape(f.size[1], f.size[0], c)[::-1]
    def upload(s, img, key='up'):
        """numpy HxWx(3|4) top-down float -> texture"""
        a = np.ascontiguousarray(img[::-1].astype('f2')); k = (key, a.shape)
        if k not in s._cache: s._cache[k] = s.tex(a.shape[1], a.shape[0], a.shape[2], 'f2')
        s._cache[k].write(a.tobytes()); return s._cache[k]
    def flat(s):
        """V,P for 2D drawing: x 0..1 across, y up 0..1/aspect, sizes in screen widths"""
        V = np.eye(4); V[2, 3] = -1.; return V, np.array([[2, 0, 1, 0], [0, 2 * s.asp, 1, 0], [0, 0, 0, 0.], [0, 0, -1, 0.]])
    # -- ribbons & sprites
    def _initprims(s):
        # ribbon vertex: pos3 tan3 | u,sid,side,width | rgb,phase
        s.rib = s.ctx.program(vertex_shader="""#version 430
in vec3 p,tn;in vec4 a;in vec4 c;uniform mat4 V,P;uniform vec2 res;uniform float focus,ap,minpx,wscale,maxcoc;
out vec4 C;out float v,U,S,W,B,Z;
void main(){vec4 q=V*vec4(p,1);vec4 r=V*vec4(p+tn*1e-3,1);vec4 cp=P*q,cr=P*r;
 vec2 d=(cr.xy/cr.w-cp.xy/cp.w)*res;float l=length(d);d=l>1e-9?d/l:vec2(1,0);vec2 n=vec2(-d.y,d.x);
 float z=-q.z;float k=P[0][0]*res.x*.5/max(z,1e-3);
 float w=a.w*wscale*k*.5;float coc=min(ap*abs(1./focus-1./max(z,.02))*P[0][0]*res.x*.5,maxcoc*res.x);
 float hw=max(w,minpx*.5);float tot=sqrt(hw*hw+coc*coc)+1.;
 C=c;C.rgb*=w/hw*hw/tot*2.;v=a.z;U=a.x;S=a.y;W=tot;B=coc/tot;Z=z;
 cp.xy+=n*a.z*tot/res*2.*cp.w;gl_Position=cp;}""", fragment_shader=GLSL + """
in vec4 C;in float v,U,S,W,B,Z;out vec4 o;uniform float t,gain,bead,beadn,beadspd,fogd,opac;
void main(){float Sd=floor(S+.5);float x=abs(v);float sharp=exp(-x*x*5.);float disc=sqrt(max(1.-x*x,0.))*.85;float pr=mix(sharp,disc,smoothstep(.3,.9,B))*clamp((1.-x)*W,0.,1.);
 float b=1.;if(bead>0.){float q=U*beadn+C.a*37.-t*beadspd*(.6+.8*h11(Sd));float i=floor(q),f=fract(q)-.5;float r=h21(vec2(i,Sd*17.));
  float on=smoothstep(.35,.9,r);float ln=mix(9.,60.,h21(vec2(i*1.7,Sd)));b=1.-bead+bead*(on*exp(-f*f*mix(ln,14.,B))*5.5+.10);}
 o=vec4(C.rgb*pr*b*gain*exp(-Z*fogd),pr*opac*clamp(1.-B,0.,1.));}""")
        s.spr = s.ctx.program(vertex_shader="""#version 430
in vec3 p;in float r;in vec3 c;uniform mat4 V,P;uniform vec2 res;uniform float focus,ap,minpx,rscale,maxcoc;out vec3 C;out vec2 q;out float B,W;
void main(){vec4 e=V*vec4(p,1);float z=-e.z;float k=P[0][0]*res.x*.5/max(z,1e-3);float w=r*rscale*k;
 float coc=min(ap*abs(1./focus-1./max(z,.02))*P[0][0]*res.x*.5,maxcoc*res.x);float hw=max(w,minpx*.5);float tot=sqrt(hw*hw+coc*coc)+.75;
 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec4 cp=P*e;if(z<.02)cp=vec4(9,9,9,1);cp.xy+=q*tot/res*2.*cp.w;
 C=c*(w*w)/(hw*hw)*(hw*hw)/(tot*tot);B=coc/tot;W=tot;gl_Position=cp;}""", fragment_shader="""#version 430
in vec3 C;in vec2 q;in float B,W;out vec4 o;uniform float gain;void main(){float d=length(q);if(d>1.)discard;
 float s=exp(-d*d*4.5)*1.6;float disc=(.75+.5*smoothstep(.6,.95,d))*clamp((1.-d)*W*.7,0.,1.);o=vec4(C*mix(s,disc,smoothstep(.35,.85,B))*gain,0);}""")
    def ribbon(s, P, col, width, sid=None, phase=None, u=None):
        """P: (S,N,3) strands. col: (3,)|(S,3)|(S,N,3). width: scalar|(S,)|(S,N). returns a drawable"""
        P = np.asarray(P, 'f4'); S, N, _ = P.shape
        T = np.gradient(P, axis=1); T /= np.linalg.norm(T, axis=2, keepdims=True) + 1e-9
        seg = np.linalg.norm(np.diff(P, axis=1), axis=2); U = np.concatenate([np.zeros((S, 1)), np.cumsum(seg, 1)], 1) if u is None else np.broadcast_to(u, (S, N))
        col = np.asarray(col, 'f4'); col = col[None, None] if col.ndim == 1 else (col[:, None] if col.ndim == 2 else col); col = np.broadcast_to(col, (S, N, 3))
        wd = np.asarray(width, 'f4'); wd = wd[:, None] if wd.ndim == 1 else wd; wd = np.broadcast_to(wd, (S, N))
        sid = np.arange(S) if sid is None else sid; ph = np.random.RandomState(5).rand(S) if phase is None else phase
        A = np.zeros((S, N, 2, 14), 'f4'); A[..., 0:3] = P[:, :, None]; A[..., 3:6] = T[:, :, None]; A[..., 6] = U[:, :, None]
        A[..., 7] = np.asarray(sid)[:, None, None]; A[..., 8] = [-1, 1]; A[..., 9] = wd[:, :, None]; A[..., 10:13] = col[:, :, None]; A[..., 13] = np.asarray(ph)[:, None, None]
        b = (np.arange(S)[:, None] * N + np.arange(N - 1)[None]).ravel() * 2
        I = np.stack([b, b + 1, b + 2, b + 2, b + 1, b + 3], 1).astype('i4')
        vb, ib = s.ctx.buffer(A.tobytes()), s.ctx.buffer(I.tobytes())
        va = s.ctx.vertex_array(s.rib, [(vb, '3f 3f 4f 4f', 'p', 'tn', 'a', 'c')], ib)
        return Geo(s, s.rib, va, (vb, ib), 'tri')
    def sprites(s, P, r, col):
        P = np.asarray(P, 'f4').reshape(-1, 3)
        if not len(P): P, r, col = np.array([[9., 9, 1]], 'f4'), 1e-6, np.zeros((1, 3))      # nothing to draw
        n = len(P); A = np.empty((n, 7), 'f4'); A[:, :3] = P; A[:, 3] = r; A[:, 4:] = col
        vb = s.ctx.buffer(A.tobytes()); va = s.ctx.vertex_array(s.spr, [(vb, '3f 1f 3f/i', 'p', 'r', 'c')]); g = Geo(s, s.spr, va, (vb,), 'spr'); g.n = n; return g
    # -- post
    def _initpost(s):
        s.pdown = s.fs("uniform sampler2D t;uniform vec2 px;uniform float karis;vec3 T(vec2 d){vec3 c=min(texture(t,uv+d*px).rgb,vec3(4000));return c;}"
            "void main(){vec3 a=T(vec2(0))*.125;a+=(T(vec2(-1,-1))+T(vec2(1,-1))+T(vec2(-1,1))+T(vec2(1,1)))*.125;"
            "a+=(T(vec2(-2,0))+T(vec2(2,0))+T(vec2(0,2))+T(vec2(0,-2)))*.0625;a+=(T(vec2(-2,-2))+T(vec2(2,-2))+T(vec2(-2,2))+T(vec2(2,2)))*.03125;o=vec4(a,1);}")
        s.pup = s.fs("uniform sampler2D t,b;uniform vec2 px;uniform float wa,wb;vec3 T(vec2 d){return texture(t,uv+d*px).rgb;}"
            "void main(){vec3 a=T(vec2(0))*4.+(T(vec2(1,0))+T(vec2(-1,0))+T(vec2(0,1))+T(vec2(0,-1)))*2.+T(vec2(1,1))+T(vec2(-1,1))+T(vec2(1,-1))+T(vec2(-1,-1));"
            "o=vec4(a/16.*wa+texture(b,uv).rgb*wb,1);}")
        s.psx = s.fs("uniform sampler2D t;uniform float px;void main(){vec3 a=vec3(0);for(int i=-3;i<=3;i++)a+=texture(t,uv+vec2(float(i)*px,0)).rgb*(4.-abs(float(i)));o=vec4(a/16.,1);}")
        s.pfin = s.fs("""uniform sampler2D t,bl,st;uniform float expo,bloom,streak,vig,ca,grain,seed,fade,sat,hot;uniform vec3 tint,stint;
vec3 tm(vec3 c){c=max(c,0.);float m=max(c.r,max(c.g,c.b))+1e-6;const float a=.55;
 float y=m<a?m:a+(1.-a)*(1.-exp(-(m-a)/(1.-a)*.62));            // shoulder on the peak channel
 vec3 r=c/m;float w=1.-exp(-max(m-1.1,0.)*hot);                  // keep hue, go white only when really hot
 vec3 hp=y*mix(r,vec3(1),w*w);
 vec3 pc=mix(c,a+(1.-a)*(1.-exp(-(c-a)/(1.-a)*.62)),step(a,c));
 return mix(hp,pc,.42);}
void main(){vec2 d=(uv-.5);vec3 c;if(ca>0.){float k=ca*dot(d,d);c=vec3(texture(t,uv+d*k).r,texture(t,uv).g,texture(t,uv-d*k).b);}else c=texture(t,uv).rgb;
 c+=texture(bl,uv).rgb*bloom*tint+texture(st,uv).rgb*streak*stint;c*=expo*fade;
 c*=1.-vig*smoothstep(.12,.62,dot(d*vec2(1.,.75),d*vec2(1.,.75))*2.2);
 float L=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(L),c,sat),0.);
 c=tm(c);vec3 e=mix(12.92*c,1.055*pow(max(c,1e-7),vec3(1./2.4))-.055,step(.0031308,c));
 ivec2 q=ivec2(gl_FragCoord.xy);vec3 g1=h33(vec3(q,seed*7.+1.)),g2=h33(vec3(q,seed*7.+3.));
 vec2 gq=gl_FragCoord.xy*.62;float gs=(n2(gq+seed*17.3)+n2(gq*1.7+seed*31.7+50.)-1.)*1.5;
 float lum=dot(e,vec3(.3,.59,.11));float ga=grain*(smoothstep(0.,.09,lum))*(1.-.62*lum);
 e+=(gs*.75+(g1-.5)*.4)*ga;e+=(g1+g2-1.)/255.*smoothstep(-.001,.012,lum);            // film grain, then triangular dither
 o=vec4(clamp(e,0.,1.),1);}""")
        s.b8 = s.ctx.framebuffer([s.ctx.texture((s.w, s.h), 4, dtype='f1')])
    def post(s, src, expo=1., bloom=.09, streak=0., vig=.22, ca=.0012, grain=.018, seed=0, fade=1., sat=1., hot=.16, tint=(1, 1, 1), stint=(.35, .6, 1.), wide=.62):
        s.opaque(); L = 8; w, h = s.w, s.h; ps = []; t = src
        for i in range(L):
            w, h = max(w // 2, 2), max(h // 2, 2); f = s.fbo(w, h, 3, 'f2', key=('pd', i)); t.repeat_x = t.repeat_y = False
            s.pdown(f, dict(t=t), px=(1 / t.size[0], 1 / t.size[1]), karis=0.); ps.append(f); t = f.t
        u = ps[-1].t
        for i in range(L - 2, -1, -1):
            f = s.fbo(*ps[i].size, 3, 'f2', key=('pu', i)); s.pup(f, dict(t=u, b=ps[i].t), px=(1 / u.size[0], 1 / u.size[1]), wa=wide, wb=1 - wide); u = f.t
        st = s.fbo(8, 8, 3, 'f2', key='black').t
        if streak > 0:
            a = ps[2]; k = 1
            for i in range(6):
                f = s.fbo(*a.size, 3, 'f2', key=('sx', i)); s.psx(f, dict(t=a.t), px=k / a.size[0]); a = f; k *= 2.4
            st = a.t
        s.pfin(s.b8, dict(t=src, bl=u, st=st), expo=expo, bloom=bloom, streak=streak, vig=vig, ca=ca, grain=grain, seed=float(seed % 997), fade=fade, sat=sat, hot=hot, tint=tint, stint=stint)
        return np.frombuffer(s.b8.read(components=3), 'u1').reshape(s.h, s.w, 3)[::-1]

class Geo:
    def __init__(s, e, p, va, bufs, kind): s.e, s.p, s.va, s.bufs, s.kind = e, p, va, bufs, kind
    def draw(s, V, P, gain=1., focus=10., ap=0., minpx=1.6, wscale=1., rscale=1., t=0., bead=0., beadn=6., beadspd=1., fogd=0., maxcoc=.06, opac=0.):
        e = s.e; e.setu(s.p, V=V, P=P, res=(e.w, e.h), gain=gain, focus=focus, ap=ap, minpx=minpx * e.px, wscale=wscale, rscale=rscale, t=t, bead=bead, beadn=beadn, beadspd=beadspd, fogd=fogd, maxcoc=maxcoc, opac=opac)
        if s.kind == 'tri': s.va.render(moderngl.TRIANGLES)
        else: s.va.render(moderngl.TRIANGLE_STRIP, vertices=4, instances=s.n)
    def free(s):
        s.va.release(); [b.release() for b in s.bufs]

# ---- 2.5D strand kit: control points in screen units (x 0..1, y down 0..0.4245 like the reference), z = depth (1 = focus)
from scipy.interpolate import CubicSpline
def spline(pts, n=240, scale=1.):
    p = np.asarray(pts, float) * scale; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, :2], axis=0), axis=1) ** .6)]; c = CubicSpline(d / d[-1], p, axis=0)
    u = np.linspace(0, 1, n * 2); q = c(u); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q[:, :2], axis=0), axis=1))]; return c(np.interp(np.linspace(0, s[-1], n), s, u))
YS = .41875 / .4245            # reference pixels are 1280x544; the master is 2560x1072
def world(x, y, z): z = np.broadcast_to(z, np.shape(x)).astype(float); return np.stack([x * z, (.41875 - y * YS) * z, 1. - z], -1)
def hairs(rng, base, k, spread, freq=(1.5, 4.), z=None, twist=0.):
    """k strands around one spline (N,2|3): smooth offsets that open up according to spread(u)"""
    N = len(base); u = np.linspace(0, 1, N); t = np.gradient(base[:, :2], axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; nrm = np.stack([-t[:, 1], t[:, 0]], 1)
    f = rng.uniform(*freq, (k, 2)); ph = rng.rand(k, 2) * 6.283; a = rng.uniform(-1, 1, (k, 1)); w = a * .75 + .35 * np.sin(f[:, :1] * u * 3 + ph[:, :1]) + .2 * np.sin(f[:, 1:] * u * 7 + ph[:, 1:]); sp = spread(u) if callable(spread) else spread
    P = base[None, :, :2] + nrm[None] * (w * sp)[..., None]; zz = (base[:, 2] if base.shape[1] > 2 else np.ones(N))[None] + .0 * w; return P, zz * np.ones((k, 1))

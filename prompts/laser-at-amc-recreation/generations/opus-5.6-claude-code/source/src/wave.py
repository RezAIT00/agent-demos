"""The particle wave, 19.6-21.8 s: a dense mass of lit grains, drawn back to front so near grains cover far ones.
Two bodies share one set of ground coordinates (a floor seen from low down, horizon at row 172, vanishing over the flower):
  sheet  runs out over the floor to the left, piles up into billows and thins out again
  crown  starts as a mound under the butterfly, opens into a ring around the flower and rolls out past the camera
Every grain follows a closed formula of the frame number, so any frame can be rendered alone."""
from engine import *
import os, hashlib
CACHE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/work/grains'; TAG = hashlib.md5(open(os.path.abspath(__file__), 'rb').read()).hexdigest()[:8]      # python src/wave.py works the grains out beforehand, on the CPU
U = 1204.
st = lambda a, b, x: smooth(a, b, x)
class Wave:
    def __init__(s, e, ns=780000, nc=640000):
        s.e = e; r = np.random.RandomState(23); F = lambda a: np.asarray(a, 'f4'); s.r_ = r
        s.th = F(r.uniform(0, 2 * np.pi, (12, 7))); s.fr = F(np.exp(r.uniform(np.log(.55), np.log(2.1), (12, 7)))); s.ph = F(r.uniform(0, 6.283, (12, 7))); s.am = 1 / s.fr ** .8; s.am /= np.sqrt((s.am ** 2).sum(1, keepdims=True) / 2)
        q = np.random.RandomState(77); s.ct = (np.arange(5)[None] * 1.2566 + q.uniform(0, 1.1, (8, 5))); s.cf = q.uniform(.6, 1.5, (8, 5)); s.cp = q.uniform(0, 6.283, (8, 5)); s.cs = q.uniform(-1, 1, (8, 5))
        # sheet: screen-uniform over the floor
        s.X0 = F(r.uniform(-110, 800, ns)); y0 = 231 + 337 * r.rand(ns) ** 1.05; s.D0 = F(238 / (y0 - 172)); s.sb = F(r.rand(ns)); s.sq = F(1 - .55 * r.rand(ns) ** 2.2); s.sx = F(r.exponential(1., ns) * (r.rand(ns) < .13)); s.sl = F(r.rand(ns)); s.sr = F(r.rand(ns)); s.jt = F(r.normal(0, 1, (ns, 3)))
        # crown: ring angle, radial fill, height
        s.ps = F(r.uniform(0, 2 * np.pi, nc)); s.cu = F(r.rand(nc)); s.cq = F(r.beta(1.25, 1.05, nc)); s.cb = F(r.rand(nc)); s.cl = F(r.rand(nc)); s.cr = F(r.rand(nc)); s.cj = F(r.normal(0, 1, (nc, 3)))
        n = ns + nc; s.ns = ns; s.h = F(r.rand((n))); s.h2 = F(r.rand(n)); s.sz = F(np.exp(r.normal(0, .38, n))); s.br = F(np.exp(r.normal(-.10, .42, n)))
        if e is None: return
        s.prog = e.ctx.program(vertex_shader="""#version 430
in vec2 p,v;in float r,a,z;in vec3 c;uniform vec2 res;uniform vec4 fly;uniform sampler2D lt;uniform float ltk;out vec4 C;out vec2 q;out float S,L,R;
void main(){float px=res.x/1204.;vec2 w=v*px;float l=length(w);vec2 t=l>1e-4?w/l:vec2(1,0);vec2 n=vec2(-t.y,t.x);float R0=r*px;
 float dz=1./z-1.;float coc=min(max(abs(dz)-.12,0.)*(dz>0.?6.5:.9)*px,12.*px);float rr=sqrt(R0*R0+coc*coc);S=clamp(coc/(rr+1e-3),0.,1.);float A=a*(R0*R0)/(rr*rr);A=min(A*mix(1.,2.6,S),1.);
 A*=rr*3.14159/(rr*3.14159+2.*l*.5);rr=max(rr,.8);R=rr;L=l*.5/rr;q=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*vec2(1.+L+1./rr,1.+1./rr);vec2 o=(t*q.x+n*q.y)*rr;
 vec2 uv=vec2(p.x/1204.,1.-p.y/511.68);vec3 li=texture(lt,uv).rgb;float ll=max(li.r,max(li.g,li.b));float k=clamp(ll*ltk,0.,.78);vec2 fd=(p-fly.xy)/fly.z;float fk=fly.w*exp(-dot(fd,fd));
 float lum=dot(c,vec3(.35,.45,.2));vec3 tint=mix(vec3(.13,.95,.50),li/(ll+1e-4),.22);vec3 cc=mix(c,tint*(lum*1.08+.05),clamp(k+fk,0.,.94));
 C=vec4(cc,A);gl_Position=vec4(uv*2.-1.+vec2(o.x,-o.y)/res*2.,0,1);}""", fragment_shader="""#version 430
in vec4 C;in vec2 q;in float S,L,R;out vec4 o;void main(){vec2 d=vec2(max(abs(q.x)-L,0.),q.y);float r=length(d);float e=clamp((1.-r)*R+.5,0.,1.);float ball=mix(1.22-.60*r*r-.26*q.y,.88+.22*smoothstep(.6,.95,r),S);
 float A=C.a*e;o=vec4(C.rgb*ball*A,A);}""")
        s.back, s.front = e.fbo(key='wvb', dt='f2'), e.fbo(key='wvf', dt='f2')
        s.lt = [e.fbo(e.w // 8, e.h // 8, 4, 'f2', key=('wvl', i)) for i in range(2)]; s.lb = e.fs("uniform sampler2D t;uniform float r;void main(){vec3 c=vec3(0);float w=0.;for(int i=0;i<36;i++){float a=float(i)*2.39996,q=sqrt((float(i)+.5)/36.);vec2 d=vec2(cos(a),sin(a)*res.x/res.y)*q*r;float k=exp(-q*q*1.5);c+=min(max(texture(t,uv+d).rgb,0.),vec3(2.))*k;w+=k;}o=vec4(c/w,1);}")
        s.sm = [e.fbo(e.w // 3, e.h // 3, 4, 'f2', key=('wvs', i)) for i in range(2)]
        s.smp = e.fs("uniform sampler2D t;uniform vec2 d;void main(){vec4 c=vec4(0);float w=0.;for(int i=-6;i<=6;i++){float x=float(i)/6.;float k=exp(-x*x*3.);c+=texture(t,uv+d*x)*k;w+=k;}o=c/w;}")
        # where grains lie thick they melt into a smooth cream body; at the rims every grain stands alone
        # and the grade: peach where the light falls, violet-blue in the folds; grains lit by the river keep their teal
        s.mixp = e.fs("uniform sampler2D t,w,m;uniform float g,th,cr,gd;void main(){vec4 a=texture(w,uv),q=texture(m,uv);vec3 b=texture(t,uv).rgb;float d=smoothstep(.62,.97,q.a)*cr;vec3 body=q.rgb/max(q.a,.02);a=mix(a,vec4(body*1.16,1.)*max(q.a,a.a),d);vec3 u=a.rgb/max(a.a,.02);float l=dot(u,vec3(.35,.45,.2)),lb=dot(body,vec3(.35,.45,.2));float wm=smoothstep(-.05,.16,(u.r-u.g)/(u.r+u.g+.01))*gd;float hi=smoothstep(.16,.62,mix(l,lb,.6));a.rgb*=mix(vec3(1.),mix(vec3(.50,.56,1.30),vec3(1.17,.97,.86),hi),wm);o=vec4(a.rgb*g+b*(1.-th*a.a),1);}")
    def N(s, k, u, v):
        o = 0
        for j in range(7): o = o + s.am[k, j] * np.sin(s.fr[k, j] * (u * math.cos(s.th[k, j]) + v * math.sin(s.th[k, j])) + s.ph[k, j])
        return o * .62
    def curl(s, X, Y, f, a, wl, k):
        """divergence-free push from a random stream function, wavelength wl, strength a (screen units)"""
        g = 6.283 / wl; dx = dy = 0; k = int(k)
        for j in range(5):
            c, d, w = math.cos(s.ct[k, j]), math.sin(s.ct[k, j]), s.cf[k, j]; v = np.cos((X * c + Y * d) * g * w + s.cp[k, j] + f * .10 * s.cs[k, j]); dx = dx - v * d; dy = dy + v * c
        return X + a * .75 * dx, Y + a * .75 * dy
    def sheet(s, f):
        K = lambda *k: float(np.interp(f, [a for a, _ in k], [b for _, b in k])); X0, D = s.X0, s.D0; dist = np.clip((720 - X0) / 720, 0, 1.2); T = 473.5 + 12.5 * dist ** 1.25 + 19 * s.sb ** .8 - 2. + 7 * st(1.25, 3.2, D); age = f - T; on = st(0, 3, age)
        X0 = X0 - 70 * np.clip(s.N(8, s.D0 * 7, X0 * .012), -.4, 1.6); X = X0 + 70 * np.exp(-np.clip(age, 0, 99) / 9.) - .9 * (f - 490); wx, wz = (X - 915) / 1400 * D, D - 1.; fl = f * .035
        n0 = s.N(0, wx * 9 + fl, wz * 4.2); n0b = s.N(0, wx * 9 + fl + .28, wz * 4.2 + .10); n1 = s.N(1, wx * 24 + fl * 2, wz * 9); amp = K((476, .0), (484, .014), (490, .040), (496, .075), (503, .085), (512, .10)); H = amp * np.clip(.55 + .50 * n0 + .16 * n1, .02, 2.) ** 1.25
        g = H * s.sq + .006 * s.sb + s.sx * st(.85, 1.7, D) * K((476, .008), (486, .018), (498, .024), (512, .040)) * st(-.5, .9, s.N(7, wx * 13 + fl * 2, wz * 3)) * 1.6; Y = 172 + (238 - 1400 * g) / D
        ridge = s.N(2, wx * 11 + wz * 3. + fl, wz * 34 - wx * 6. + n0 * 1.2); thr = K((474, .9), (482, .55), (487, .0), (492, -.7), (496, -1.5), (501, -1.2), (505, -.35), (509, .45), (514, .95), (520, 1.6))
        hole = K((484, 0.), (490, 1.2), (496, 2.8), (502, 3.8), (510, 2.8)) * np.exp(-((X - K((490, 565), (512, 490))) / 112) ** 2 - ((Y - 375) / 78) ** 2) + K((494, 0.), (500, .25), (506, .7), (512, 1.3)) * st(300, 420, Y); pr = st(-.75, .75, ridge - thr - hole); keep = st(-.03, .10, pr - s.sr)
        left = 498 + 19 * s.sl - 5 * st(330, 430, Y); keep = keep * on * (1 - st(0, 5, f - left)); keep = np.where(s.sx > 0, keep * .8, keep)
        X, Y = s.curl(X, Y, f, K((478, 5), (490, 9), (500, 13), (515, 20)) / D ** .6, 170, 0); X, Y = s.curl(X, Y, f, 5.0 / D ** .6, 60, 1); X, Y = s.curl(X, Y, f, 2.4 / D ** .4, 24, 2); X, Y = s.curl(X, Y, f, 1.2, 11, 3); X = X + s.jt[:, 0] * 2.4; Y = Y + s.jt[:, 1] * .8
        sh = np.clip(.80 + 1.25 * (n0b - n0) + .30 * n1 + .20 * n0, .16, 1.6) * (.62 + .38 * st(.45, 1., s.sq)); return X, Y, np.clip(D, .5, 6), keep, sh, K((474, 1.), (484, .8), (491, .25), (499, .12), (507, .55), (514, .9)) * np.ones_like(X)
    def crown(s, f):
        t = f - 2.2 * s.cb; I = lambda k: np.interp(t, [a for a, _ in k], [b for _, b in k]).astype('f4'); ps, q = s.ps, s.cq
        cx = I(((472, 610), (475, 660), (478, 725), (482, 800), (486, 818), (490, 880), (494, 915))); cz = I(((474, -.20), (480, -.19), (486, -.13), (491, -.03), (495, 0.)))
        R = I(((472, .02), (475, .09), (478, .095), (482, .095), (486, .128), (490, .155), (494, .205), (498, .272), (500, .305), (504, .37), (508, .43), (514, .51), (524, .62))); rin = I(((486, 0.), (490, .42), (494, .72), (498, .80), (508, .80)))
        lo = I(((486, .0), (490, .004), (494, .020), (497, .055), (500, .095), (504, .145), (508, .195), (514, .27), (524, .38))); hi = I(((472, .0), (475, .020), (478, .038), (482, .072), (486, .100), (490, .138), (494, .180), (498, .228), (500, .258), (504, .34), (508, .42), (514, .56), (524, .68)))
        side = st(.2, .95, -np.cos(ps)); up = st(-.45, .35, np.sin(ps)); up = up + (1 - up) * I(((486, 1.), (492, .26), (500, .22), (508, .22))); c, s_ = np.cos(ps), np.sin(ps); fil0 = s.N(5, c * 34 + q * 4.4, s_ * 34 - q * 3.); lob = s.N(3, c * 3.6, s_ * 3.6 + f * .02); lb2 = s.N(4, c * 9 + 3, s_ * 9 + q * .8); ri = rin * (.38 + .62 * st(-.5, .2, s_)); r = R * (ri + (1 - ri) * np.sqrt(s.cu)) * (1 + .35 * side * st(490, 498, t)) * (1 + .10 * lob) * (.90 + .24 * q ** 1.6)
        wh = st(.55, 1., q) * np.clip(fil0, -.2, 1.6) * st(486, 496, t); r = r * (1 + .10 * wh); g = (lo * up + (hi - lo) * q * (1 + .06 * lob + .08 * lb2 + .16 * wh)) * (1 - .30 * side * st(490, 498, t)); g = g * up
        # the filled mound is highest in the middle
        g = g * (1 - (1 - st(484, 492, t)) * .55 * s.cu); z = cz + r * s_ * 1.05; D = np.maximum(1 + z, .45); X = cx + 1400 * r * c / D; Y = 172 + (238 - 1400 * g) / D
        fil = fil0; fi2 = s.N(6, c * 90 + q * 5, s_ * 90 + f * .05); K = lambda *k: float(np.interp(f, [a for a, _ in k], [b for _, b in k]))
        K2 = float(np.interp(f, (499, 505, 511), (0, .8, 1.5))); thr = -1.55 + 2.15 * st(.45, 1.02, q) + 1.15 * st(.62, .0, q) * st(491, 497, f) + (1 - st(-.45, .35, s_)) * K2 + K((474, .25), (479, .10), (486, .55), (491, .55), (498, .55), (503, .75), (508, .95), (514, 1.6), (522, 2.4)); ea = K((487, 1.), (497, 0.)); lump = 1.25 * s.N(9, X * K((480, .080), (486, .082)) + .010 * Y, Y * K((480, .075), (486, .042)) + f * .06) + .95 * s.N(10, X * .27, Y * .15 + f * .1); big = s.N(11, c * 6.5 + q * 1.2 + 2., s_ * 6.5 - q)
        gap = K((492, 0.), (497, 2.2), (502, 4.)) * np.exp(-((X - 560) / 105) ** 2 - ((Y - 378) / 90) ** 2)          # the wave opens round the butterfly
        pr = st(-.95, .95, 1.15 * fil + .85 * fi2 + .75 * big - thr - gap) * (1 - ea) + ea * st(-.95, 1.05, 1.25 * lump - K((474, -.1), (479, -.1), (484, -.2), (494, -.2)) - .8 * st(.5, 1.05, np.sqrt(s.cu))); keep = st(-.03, .10, pr - s.cr) * st(472, 475, t) * (1 - st(0, 6, f - 500 - 18 * s.cl))
        A = K((474, .3), (482, .6), (490, 1.), (500, 1.25), (515, 1.7)); X, Y = s.curl(X, Y, f, 14 * A, 190, 4); X, Y = s.curl(X, Y, f, 5 * A, 84, 5); X, Y = s.curl(X, Y, f, 1.7 * A, 31, 6); X, Y = s.curl(X, Y, f, 1.2, 13, 7); X = X + s.cj[:, 0] * 1.3; Y = Y + s.cj[:, 1] * 1.3
        sh = np.clip(np.float32(.80) + .15 * lob + .24 * lb2 + .24 * fil + .20 * (q - .5), .22, 1.6); lt = st(680, 980, X) * K((500, 0.), (507, 1.)); sh = sh * (1 - .50 * lt); return X, Y, D, keep, sh, z, .25 * lt + K((474, .75), (480, .25), (496, .24), (502, .5), (508, .82), (514, .95)) * np.ones_like(X)
    def grains(s, f):
        a, b = s.sheet(f), s.crown(f); X, Y, D, k, sh, sp = [np.r_[i, j] for i, j in zip(a, b[:5] + (b[6],))]; X2, Y2 = [np.r_[i, j].astype('f4') for i, j in zip(s.sheet(f + .5)[:2], s.crown(f + .5)[:2])]
        z = np.r_[s.D0 - .86, np.where(s.cr * 7 % 1 < float(np.interp(f, (488, 494, 499), (.6, .30, 0.))), -1., b[5] - .02)]; ok = (k > .02) & (X > -30) & (X < 1234) & (Y > -30) & (Y < 542); i = np.nonzero(ok)[0]; i = i[np.argsort(-D[i], kind='stable')]; h, sp = s.h[i], sp[i]
        # colour: peach and cream where the mass is thick, pink / teal / lavender where grains fly alone
        late = float(np.interp(f, (499, 509), (0, 1))); P = np.array([[1.30, .66, .35], [1.34, .86, .55], [1.05, .30, .32], [.90, .07, .20], [.10, .62, .42], [.34, .24, .80]], 'f4'); P[0] = P[0] * (1 - late) + np.array([1., .60, .46]) * late; w0 = np.array([.52, .28, .13, .03, .03, .01]); w1 = np.array([.17, .15, .24, .19, .17, .08]) * (1 - late) + np.array([.14, .16, .20, .14, .20, .16]) * late
        c0, c1 = np.cumsum(w0), np.cumsum(w1); j = np.where(s.h2[i] < sp, np.searchsorted(c1, h * .9999), np.searchsorted(c0, h * .9999)); sq = np.clip(sh[i], .12, 1.6)[:, None]; col = P[np.minimum(j, 5)] * sq ** np.array([.80, 1.14, .92], 'f4') * s.br[i][:, None]
        v = np.stack([X2[i] - X[i], Y2[i] - Y[i]], 1); l = np.linalg.norm(v, axis=1, keepdims=True); v = v * .13 * np.minimum(1, 7 / np.maximum(l, 1e-3)); fine = np.r_[np.ones(s.ns, 'f4'), np.full(len(s.ps), float(np.interp(f, (484, 496, 512), (1., .74, .66))), 'f4')][i]; rad = .64 * fine * s.sz[i] / np.clip(D[i], .62, 2.6) ** .75 * np.minimum(1, k[i] * 1.6)
        return np.c_[X[i], Y[i], v, rad, np.minimum(1, k[i] * 1.4) * .93, np.clip(D[i], .4, 3.), col].astype('f4'), z[i] > 0
    def cached(s, f):
        p = '%s/%s_%04d.npz' % (CACHE, TAG, f)
        if os.path.exists(p): z = np.load(p); return z['A'], z['b']
        return s.grains(f)
    def draw(s, tgt, A, light, fly, ltk):
        e = s.e; tgt.clear(0, 0, 0, 0); tgt.use(); e.ctx.viewport = (0, 0, *tgt.size)
        if not len(A): return
        e.ctx.enable(moderngl.BLEND); e.ctx.blend_func = moderngl.ONE, moderngl.ONE_MINUS_SRC_ALPHA; light.use(0); light.repeat_x = light.repeat_y = False; e.setu(s.prog, res=(e.w, e.h), fly=fly, lt=0, ltk=ltk); vb = e.ctx.buffer(np.ascontiguousarray(A).tobytes()); va = e.ctx.vertex_array(s.prog, [(vb, '2f 2f 1f 1f 1f 3f/i', 'p', 'v', 'r', 'a', 'z', 'c')]); va.render(moderngl.TRIANGLE_STRIP, vertices=4, instances=len(A)); va.release(); vb.release(); e.opaque()
    def render(s, f, world, fly, ltk=1.6):
        """fills s.back (behind the flower) and s.front, both premultiplied"""
        e = s.e; e.opaque(); s.lb(s.lt[0], dict(t=world), r=.016); s.lb(s.lt[1], dict(t=s.lt[0].t), r=.010); A, b = s.cached(f); s.draw(s.back, A[b], s.lt[1].t, fly, ltk); s.draw(s.front, A[~b], s.lt[1].t, fly, ltk); e.opaque(); s.count = (int(b.sum()), int((~b).sum()))
    def onto(s, o, tmp, layer, g=1., th=.80, cr=.62, gd=0.):
        """layer over o; the light world still glows through the grains"""
        s.e.opaque(); s.e.copy(tmp, dict(t=o.t), g=(1, 1, 1)); [s.smp(s.sm[i], dict(t=(layer, s.sm[0])[i].t), d=((3.2 / U, 0.), (0., 3.2 / 511.7))[i]) for i in (0, 1)]; s.mixp(o, dict(t=tmp.t, w=layer.t, m=s.sm[1].t), g=g, th=th, cr=cr, gd=gd)
def _job(f):
    global _W
    if '_W' not in globals(): _W = Wave(None)
    A, b = _W.grains(f); np.savez('%s/%s_%04d.npz' % (CACHE, TAG, f), A=A, b=b); return f
if __name__ == '__main__':
    import multiprocessing as mp, shutil; shutil.rmtree(CACHE, ignore_errors=True); os.makedirs(CACHE)
    with mp.Pool(6) as p: print('grains for', len(p.map(_job, range(473, 524), chunksize=3)), 'frames')

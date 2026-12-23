"""Golden spark -> hyperspace streaks -> ink/fibre explosion, 8.46-11.5 s (frames 203-275).
Everything lives in 'settled' coordinates and is scaled by exp(-E(t)): a huge log-expansion that decelerates to a drift.
Ink is domain-warped noise integrated over the shutter; ~9k curled fibres and ~14k grains ride the same expansion."""
from engine import *
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter
CX, CY = .507, .218       # centre: x 0..1, y up 0..0.419
_E = PchipInterpolator([203, 205, 206, 208, 210, 212, 216, 222, 232, 244, 260, 276], [5.0, 4.2, 3.6, 2.75, 2.15, 1.72, 1.12, .70, .37, .19, .075, 0.])
def E(f): return float(_E(np.clip(f, 203, 276)))
class Shot:
    def __init__(s, e):
        s.e = e
        s.ink = e.fs("""uniform vec2 c;uniform float f,E0,E1,amt,core,glow,tealk,slow,red;uniform vec4 W[9],Wk[9],T[3],Tk[3];
float S(vec2 d,float lr,float k,float s,float z){float a=atan(d.y,d.x),b=atan(-d.y,-d.x);return mix(fbm2(vec2(a*k+z,lr*s+z*.7),4),fbm2(vec2(b*k+z+31.,lr*s+z*.7),4),smoothstep(.25,-.25,d.x/(length(d)+1e-5)));}
float cap(vec2 p,vec4 l){vec2 ab=l.zw-l.xy;float h=clamp(dot(p-l.xy,ab)/(dot(ab,ab)+1e-6),0.,1.);return length(p-l.xy-ab*h);}
vec3 field(vec2 d,float E,out float fib){vec2 q=d*exp(E);vec2 w=vec2(fbm2(q*4.+3.+f*.004,4),fbm2(q*4.+19.-f*.004,4))-.47;vec2 dw=d+w*.10*slow*exp(-E);float r=length(dw)+1e-4,lr=log(r)+E;float st=mix(.55,2.3,slow),ks=mix(1.,.62,slow);
 float n1=S(dw,lr,3.2*ks,st*.8,2.),n2_=S(dw,lr,5.5*ks,st,11.),n3_=S(dw,lr,4.4*ks,st*.9,23.),fi=S(dw,lr,26.*ks,st*1.7,5.),ff=S(dw,lr,70.*ks,st*2.6,41.);fib=ff;
 float dn=d.y*1.9;float m=smoothstep(.40,.60,n1+.24*exp(-r*r*10.)-.30*dn-.10*smoothstep(.1,.45,abs(d.x)));float te=smoothstep(.44,.64,n2_+.55*smoothstep(.12,.52,abs(d.x)+max(d.y,0.)*.5)-.16);float vi=smoothstep(.36,.60,n3_+.10);
 float gap=smoothstep(.36,.60,S(dw,lr,13.*ks,st*1.2,83.));float g2_=smoothstep(.40,.58,S(dw,lr,7.*ks,st*.9,97.));
 vec3 k=vec3(.010,.002,.030);k=mix(k,mix(vec3(.045,.010,.42),vec3(.16,.006,.36),g2_),vi*.9);k=mix(k,vec3(.004,.05,.50),smoothstep(.16,.5,abs(d.x))*(.75-.35*slow)*(.4+.6*g2_));
 k=mix(k,vec3(.0,.50,.52),te*tealk*.60*gap);vec3 mg=mix(vec3(.72,.004,.34),vec3(.80,.006,.075),clamp(red+smoothstep(.45,.62,S(dw,lr,3.8*ks,st,57.))*.7,0.,1.));float low=smoothstep(.02,-.10,d.y);
 k=mix(k,mg*(.30+1.1*fi),m*mix(.35+.5*gap,.95,low*slow));k*=.10+1.9*pow(fi,1.5)*(.30+1.35*ff)*mix(.25+.95*gap,.95,low*slow);return k;}
void main(){vec2 d=vec2(uv.x,uv.y*res.y/res.x)-c;float r=length(d);vec3 k=vec3(0);float jt=h21(gl_FragCoord.xy+f),ff=0.,x;int N=E0-E1>.05?10:(E0-E1>.012?5:3);
 for(int i=0;i<N;i++){k+=field(d,mix(E0,E1,(float(i)+jt)/float(N)),x);ff+=x;}k/=float(N);ff/=float(N);o=vec4(k*amt,1);}""")
        s.fg = e.fs("""uniform vec2 c;uniform float f,E1,core,glow;uniform vec4 W[9],Wk[9],T[3],Tk[3];
float S(vec2 d,float lr,float k,float s,float z){float a=atan(d.y,d.x),b=atan(-d.y,-d.x);return mix(fbm2(vec2(a*k+z,lr*s+z*.7),4),fbm2(vec2(b*k+z+31.,lr*s+z*.7),4),smoothstep(.25,-.25,d.x/(length(d)+1e-5)));}
vec2 cap(vec2 p,vec4 l){vec2 ab=l.zw-l.xy;float h=clamp(dot(p-l.xy,ab)/(dot(ab,ab)+1e-6),0.,1.);return vec2(length(p-l.xy-ab*h),h);}
void main(){vec2 d=vec2(uv.x,uv.y*res.y/res.x)-c;float r=length(d);vec3 k=vec3(0);float al=0.;
 vec2 q=d*exp(E1);float g1=fbm2(q*13.+7.,5),g2=fbm2(q*46.+17.,4),g3=fbm2(q*4.5+f*.01,4);
 // the teal mass: one body of ink, soft and grainy at the rim, lit from the core
 float td=1e3;vec2 wt=vec2(g3-.47,fbm2(q*4.5+9.,4)-.47);for(int i=0;i<3;i++){float z=cap(d+wt*.13+(g1-.47)*.03,T[i]).x/Tk[i].x;td=min(td,z);}
 float den=smoothstep(1.45,.35,td+(g1-.47)*1.6*Tk[0].z+(g2-.47)*1.2);float body=clamp(den*1.25*Tk[0].y,0.,.97);float sh=fbm2(q*13.+7.+normalize(d+1e-5)*.35,5)-g1;
 vec3 tc=mix(vec3(.0,.20,.34),vec3(.02,.92,.72),clamp(.10+1.0*den*(.35+g1)+.30*smoothstep(.30,.0,r)+sh*2.2,0.,1.))*(.55+.9*g2);k=mix(k,tc,body);al=body;
 // white-hot matter in torn lobes, dissolving at the rim, fringed with orange and rose
 float lr=log(r+1e-4)+E1;float n1=S(d,lr,7.,1.3,3.),n2_=S(d,lr,26.,2.2,9.);float wm=0.,rim=0.;vec2 wd=vec2(fbm2(q*6.+41.,4)-.47,fbm2(q*6.+77.,4)-.47);
 for(int i=0;i<9;i++){if(Wk[i].y<.01)continue;vec2 cc=cap(d+wd*.10*Wk[i].z,W[i]);float R=Wk[i].x*(.70+.75*sin(3.14*clamp(cc.y*.8+.12,0.,1.)));float z=cc.x/max(R,1e-3)+(n1-.47)*Wk[i].z*1.7+(n2_-.47)*Wk[i].z*.8+(g1-.47)*1.6*Wk[i].z;
  float bd=pow(smoothstep(1.95,.15,z),1.7)*1.12*Wk[i].y;bd=min(bd,1.);wm=1.-(1.-wm)*(1.-bd);rim=max(rim,smoothstep(2.3,.9,z)*Wk[i].y*Wk[i].w);}
 float ra=clamp(rim*(1.-wm)*.62,0.,1.)*(.4+1.2*n2_);k=mix(k,mix(vec3(1.0,.05,.26),vec3(1.25,.36,.03),smoothstep(.42,.58,n1+(g1-.47)))*(.25+.9*n2_),clamp(ra,0.,1.));al=1.-(1.-al)*(1.-clamp(ra,0.,1.));
 wm=clamp(wm*1.1,0.,1.);k=mix(k,mix(vec3(1.15,.36,.34),vec3(1.62,1.30,1.16),smoothstep(.25,.9,wm))*(.86+.22*g2),wm);al=1.-(1.-al)*(1.-wm);
 // the core: a grainy cloud, not a ball
 float rr=r*(1.+(n1-.47)*.4*smoothstep(.02,.05,r)+(g1-.47)*1.15);float ca=exp(-pow(rr/(core*1.25),2.4));float cg=clamp(ca*(.25+1.6*g2)*glow,0.,1.);vec3 cc_=mix(vec3(1.1,.10,.22),mix(vec3(1.05,.36,.26),vec3(1.45,1.08,.98),clamp((glow-.62)*1.7+(g2-.5)*.8,0.,1.)),smoothstep(.15,.75,ca*(.6+g2)));k=mix(k,cc_,cg);al=1.-(1.-al)*(1.-cg);
 vec3 ad=vec3(1.,.09,.26)*exp(-r*r/(core*core*7.))*glow*.34+vec3(.9,.05,.30)*exp(-r/(core*3.5))*glow*.10;
 o=vec4(k*(al>0.?1.:0.)+ad,al);}""")
        s.gold = e.fs("""uniform vec2 c;uniform float f,amp,len,wd,haze,gh;
void main(){vec2 p=vec2(uv.x,uv.y*res.y/res.x)-c;float an=.30;vec2 q=mat2(cos(an),-sin(an),sin(an),cos(an))*p;
 float r=length(p);vec3 k=vec3(0);float n=fbm2(q*vec2(26.,60.)+f,4)-.5;vec2 e=vec2(q.x/len,q.y/wd);float d=pow(pow(abs(e.x),1.5)+pow(abs(e.y)*(1.+.55*abs(e.x)),1.7),.62)+n*.35;
 k+=vec3(1.7,1.12,.66)*smoothstep(1.25,.25,d)*amp*2.6;
 k+=vec3(1.1,.55,.18)*exp(-r*r/(len*len*2.2+.0006))*amp*.75;k+=vec3(.52,.27,.10)*exp(-r*4.6)*haze+vec3(.15,.082,.036)*haze;
 vec2 g=p-mix(vec2(.262,.075),vec2(.262,.082),smoothstep(203.,204.,f));float gr=length(g);float R=mix(.170,.040,smoothstep(203.,204.,f));
 k+=vec3(.34,.17,.075)*(exp(-pow((gr-R)/.0075,2.))+.35*smoothstep(R,R*.6,gr)*smoothstep(R*.2,R,gr))*smoothstep(-.35,1.,g.x/gr)*gh*.7;
 k+=vec3(.22,.025,.34)*exp(-pow(gr/mix(.056,.0135,smoothstep(203.,204.,f)),4.))*gh*.8;k+=vec3(.10,.06,.03)*exp(-dot(g-vec2(.045,.012),g-vec2(.045,.012))*900.)*gh;
 k+=vec3(.0,.13,.08)*exp(-pow(length((mat2(.96,.28,-.28,.96)*(p-vec2(.468,.135)))*vec2(1.,3.))/.02,2.))*gh;
 o=vec4(k,1);}""")
        r = np.random.RandomState(4)

        s.SP = 1.7; M = 1024
        def nz(sig, seed): return gaussian_filter(np.random.RandomState(seed).randn(M, M), sig / (2 * s.SP) * M, mode='wrap')
        def rank(a): o = np.empty(a.size); o[np.argsort(a.ravel())] = np.linspace(0, 1, a.size); return o.reshape(a.shape)
        def smp(t, q): i = ((q + s.SP) / (2 * s.SP) * M).astype(int) % M; return t[i[..., 1], i[..., 0]]
        mA, mB, mC, mD = (rank(nz(sg, sd)) for sg, sd in ((.030, 1), (.034, 2), (.018, 3), (.017, 4)))
        def curl(sg, sd): a = nz(sg, sd); gy, gx = np.gradient(a); k = 1 / np.sqrt((gx ** 2 + gy ** 2).mean()); return np.stack([gy * k, -gx * k], -1)
        c1, c2 = curl(.11, 5), curl(.028, 6)
        def hue(q, rnd):          # colour travels in clumps: teal at the sides, crimson-magenta low, violet between, orange flecks
            x, y = q[:, 0], q[:, 1]; rad = np.hypot(x, y)
            t = smp(mA, q) + .95 * np.clip(np.abs(x) - .22, 0, .3) + .5 * np.clip(y - .02, 0, .2) - 1.6 * np.clip(-y - .03, 0, .2) * (np.abs(x) < .30) - .35 * np.exp(-(rad / .12) ** 2) + .10 * rnd[:, 0]
            o = smp(mC, q) + .12 * (x > .1) * (y > .02) + .10 * rnd[:, 1]; m_ = smp(mB, q) + 1.2 * np.clip(-y, 0, .2) + .10 * rnd[:, 2]
            col = np.where((t > .84)[:, None], [.01, .66, .52], np.where((o > .93)[:, None], [1.25, .40, .03], np.where((m_ > .52)[:, None], [.95, .008, .20], [.07, .02, .72])))
            return col, t > .84
        n = 40000; u = r.rand(n, 2); q = np.stack([(u[:, 0] - .5) * 1.16, (u[:, 1] - .5) * .56], 1); far = r.rand(n) < .45; q[far] = q[far] * np.exp(r.uniform(.2, 1.25, far.sum()))[:, None]
        keep = (smp(mD, q) + .12 * r.randn(n) > .50) & (np.hypot(q[:, 0], q[:, 1]) > .05); q = q[keep]; n = len(q); rnd = r.randn(n, 3)
        s.fc, tl = hue(q, rnd); s.fc = s.fc * (np.exp(r.normal(-.25, .60, n)) * (.05 + 1.25 * smp(mD, q) ** 2))[:, None]; s.hw = np.exp(r.normal(.18, .48, n)) * np.where(tl, 1.15, .95) * (1 + 1.3 * (r.rand(n) < .07))
        ln = np.exp(r.normal(math.log(.024), .60, n)) * np.where(tl, 1.5, 1.); P_ = [q]; st = 13
        for j in range(st):       # comb each fibre along radial flow bent by two scales of curl
            p = P_[-1]; rh = p / (np.linalg.norm(p, axis=1, keepdims=True) + 1e-6); v = rh * .80 + smp(c1, p) * .62 + smp(c2, p) * .36; v /= np.linalg.norm(v, axis=1, keepdims=True) + 1e-6; P_.append(p - v * (ln / st)[:, None])
        s.fq = np.stack(P_, 1); s.ff = np.linspace(0, 1, st + 1); s.fph = smp(mA, q) * 40
        m = 46000; a = r.rand(m) * 6.283; rr = (.015 + .60 * r.rand(m) ** 1.15) * np.exp(1.5 * r.rand(m) * (r.rand(m) < .45)); s.gq = np.stack([np.cos(a) * rr, np.sin(a) * rr * .85], 1); s.gs = np.exp(r.normal(-.15, .50, m)); s.gph = r.rand(m, 2) * 6.283
        gc, _ = hue(s.gq, r.randn(m, 3)); c = r.rand(m); nr = np.exp(-(rr / .16) ** 2)
        s.gcol = np.where((c < .10 + .45 * nr)[:, None], [1.5, .85, .80], np.where((c < .22 + .55 * nr)[:, None], [1.35, .42, .04], np.where((c < .40 + .5 * nr)[:, None], [1.2, .04, .22], gc))) * s.gs[:, None] * (.20 + .9 * smp(mD, s.gq) ** 2)[:, None]
        # grains shed by the white lobes
        m = 9 * 1500; s.lb = np.repeat(np.arange(9), 1500); s.lh = r.rand(m) ** .8; s.lo = r.randn(m, 2); s.ls = np.exp(r.normal(-.1, .5, m)); c = r.rand(m); s.lc = np.where((c < .60)[:, None], [1.6, 1.0, .95], np.where((c < .84)[:, None], [1.4, .45, .05], [1.3, .06, .30])) * s.ls[:, None]
        # hyperspace bundles: strands gathered into sheaves like light through a tunnel
        k = 170; B = r.rand(k) * 6.283; n = 2600; b = r.randint(0, k, n); s.sa = B[b] + r.normal(0, .013, n); s.sr = np.exp(r.normal(0, .55, k))[b] * r.uniform(.85, 1.15, n)
        s.sw = np.exp(r.normal(0, .45, n)); cc = r.rand(k)[b]; s.scol = np.where((cc < .50)[:, None], [1.5, .90, .80], np.where((cc < .66)[:, None], [1.35, .55, .08], np.where((cc < .80)[:, None], [1.1, .02, .30], np.where((cc < .92)[:, None], [.05, .30, 1.0], [.05, 1., .70]))))
        s.sb = r.uniform(.35, 1.3, n); s.sl = r.uniform(.5, 1.1, n)
    def P3(s, q): return np.stack([CX + q[..., 0], CY + q[..., 1], 0 * q[..., 0]], -1)
    def linear(s, f):
        e = s.e; o = e.fbo(key='s04', dt='f4'); V, P = e.flat(); e.opaque()
        E0, E1 = E(f - .30), E(f + .30); K = lambda *k: float(keys(f, *k))
        A4 = lambda *k: np.array(keys(f, *[(q[0], np.array(q[1:], float)) for q in k]))
        # white lobes: ax ay bx by (offsets from the centre), then radius, density, raggedness, coloured rim
        LB = [(A4((206, -.07, -.022, .07, .022), (208, -.11, -.034, .11, .034), (212, -.20, -.062, .20, .062), (215, -.16, -.05, .16, .05), (222, -.04, -.01, .04, .01)), A4((205, .030, 0, .5, .6), (206, .040, 1, .5, .6), (208, .050, 1, .7, .8), (212, .072, 1, .9, 1.), (215, .060, .9, 1.2, 1.), (219, .04, .4, 1.4, 1.), (222, .03, 0, 1.4, 1.))),
              (A4((211, .10, .03, .22, .068), (214, .12, .038, .32, .10), (218, .12, .045, .46, .13), (224, .16, .10, .56, .17), (230, .26, .15, .62, .22)), A4((211, 0, 0, .8, .8), (213, .055, .8, .8, .8), (218, .070, 1, .8, .7), (224, .034, .95, 1.3, .9), (229, .022, .7, 1.8, 1.), (233, .02, 0, 1.8, 1.))),
              (A4((212, -.10, -.02, -.24, -.07), (218, -.09, .035, -.42, -.075), (224, -.14, .065, -.50, .0), (232, -.22, .10, -.60, .02), (240, -.06, .205, -.60, .13), (248, .06, .235, -.6, .16)), A4((212, .03, 0, 1., 1.), (215, .018, .9, 1.7, 1.), (224, .024, .95, 1.2, 1.), (232, .024, .9, 1.1, .8), (240, .024, .9, .9, .7), (247, .02, 0, .9, .7))),
              (A4((212, -.06, -.06, -.2, -.10), (218, -.03, -.05, -.40, -.17), (224, -.06, -.06, -.40, -.12), (230, -.1, -.09, -.5, -.16)), A4((212, .03, 0, 1.4, 1.), (216, .024, .8, 1.9, 1.), (222, .018, .7, 2.2, 1.), (228, .014, 0, 2.2, 1.))),
              (A4((214, .0, -.02, .03, -.06), (218, .0, -.03, .10, -.09), (224, .01, .0, .055, -.10), (230, .005, .01, .058, -.105), (236, .0, .0, .035, -.06), (242, .0, .0, .01, -.01)), A4((214, .03, 0, .9, 1.), (217, .040, .9, 1.1, 1.), (224, .040, 1, .9, .8), (230, .040, 1, .75, .7), (237, .040, .8, .8, .8), (243, .035, 0, .9, .8))),
              (A4((216, -.02, .05, -.10, .18), (224, -.02, .06, -.04, .22), (232, -.02, .08, -.03, .26)), A4((214, .01, 0, 1.6, 1.), (217, .012, .9, 1.6, 1.), (226, .013, .7, 1.8, 1.), (232, .01, 0, 1.8, 1.))),
              (A4((224, .10, .09, .20, .11), (230, .10, .105, .27, .125), (238, .16, .15, .40, .19)), A4((223, .01, 0, 2., 1.), (227, .024, .85, 1.9, 1.), (232, .022, .7, 2.2, 1.), (238, .015, 0, 2.2, 1.))),
              (A4((222, .06, -.10, .16, -.20), (228, .08, -.12, .22, -.26), (236, .12, -.17, .3, -.36)), A4((221, .01, 0, 1.8, 1.), (224, .013, .8, 1.8, 1.), (231, .011, .6, 2., 1.), (236, .01, 0, 2., 1.))),
              (A4((226, -.12, .0, -.05, -.005), (240, -.10, -.005, -.04, -.0)), A4((225, .01, 0, 1.6, 1.), (229, .020, .8, 1.5, 1.), (240, .018, .7, 1.6, 1.), (248, .015, 0, 1.6, 1.)))]
        TP = [A4((220, -.10, .04), (224, -.125, .075), (230, -.175, .015), (240, -.43, -.17), (250, -.36, -.10), (276, -.38, -.13)), A4((220, -.09, .04), (224, -.11, .055), (230, -.15, .07), (240, -.27, .02), (250, -.34, .04), (276, -.36, .02)), A4((220, -.09, .03), (224, -.10, .03), (230, -.10, .075), (240, -.13, .135), (250, -.21, .13), (276, -.24, .15)), A4((220, -.09, .03), (224, -.10, .02), (230, -.08, .07), (240, -.10, .15), (250, -.16, .16), (276, -.17, .19))]
        tr = K((217, .008), (220, .016), (224, .030), (230, .044), (240, .070), (250, .058), (276, .048)); td = K((216, 0), (219, .8), (224, 1.), (240, .97), (250, .80), (262, .62), (276, .48)); rg = K((220, .6), (230, .6), (240, .8), (250, 1.4), (276, 2.0))
        W = np.array([w for w, _ in LB]); Wk = np.array([k for _, k in LB]); Wk[:, 2] *= .55; Wk[:, 0] *= 1.12
        s.ink(o, c=(CX, CY), f=float(f), E0=E0, E1=E1, amt=K((205.5, 0), (207, .5), (209, 1.7), (212, 1.6), (224, 1.45), (276, 1.4)), slow=K((206, 0.), (216, .15), (230, .55), (250, 1.)), tealk=K((206, .15), (210, .3), (214, .75), (240, .8), (276, .8)), red=K((206, .0), (224, .10), (236, .45), (250, .75), (276, .85)))
        import os
        now = E(f)
        if f > 208 and 'NOFIB' not in os.environ:
            stretch = np.clip(np.array([E(max(f - u * 2.6, 205.5)) for u in s.ff]) - now, 0, .40)
            Q = s.fq * np.exp(-now - stretch)[None, :, None]; Q[..., 0] += .0022 * np.sin(s.fph[:, None] + f * .06 + s.ff * 5); Q[..., 1] += .0022 * np.cos(s.fph[:, None] * 1.3 + f * .05 + s.ff * 4)
            on = (np.abs(Q[:, 0, 0]) < .60) & (np.abs(Q[:, 0, 1]) < .29) & (np.hypot(Q[:, 0, 0], Q[:, 0, 1]) > .045); fade = np.sin(np.pi * (s.ff * .86 + .12)) ** .8
            g = e.ribbon(s.P3(Q[on]), s.fc[on][:, None] * fade[None, :, None], .00105 * s.hw[on] * K((208, 1.7), (224, 1.2), (276, 1.1))); e.over(); g.draw(V, P, gain=K((208, 0), (211, .8), (224, .95), (276, 1.0)), minpx=1.5, opac=K((208, 0), (214, .4), (232, .72), (276, .75))); g.free()
        e.over(); s.fg(o, c=(CX, CY), f=float(f), E1=E1, core=K((206, .05), (212, .050), (226, .050), (240, .068), (250, .060), (276, .054)), glow=K((205, 0), (208, 1.2), (216, 1.1), (236, 1.25), (246, 1.0), (256, .72), (276, .60)), W=W, Wk=Wk, T=np.array([np.r_[TP[i], TP[i + 1]] for i in range(3)]), Tk=np.array([[tr * m_, td, rg, 0] for m_ in (1.05, 1., .72)]))
        e.add()
        amp = K((206, 0), (211, .8), (276, .9))
        if amp > 0 and 'NOFIB' not in os.environ:
            def dots(p0, p1, sz, col, am):
                R = np.linalg.norm(p1, axis=1); L = np.linalg.norm(p1 - p0, axis=1); on = (np.abs(p1[:, 0]) < .55) & (np.abs(p1[:, 1]) < .26) & (R > .004); fast = on & (L > .0012); slow = on & (L <= .003); w = .00080 * sz
                if fast.any(): g = e.ribbon(s.P3(np.stack([p0, (p0 + p1) / 2, p1], 1)[fast]), col[fast] * np.clip(L[fast, None] / .003, .3, 1), w[fast] * 1.5); g.draw(V, P, gain=.7 * am, minpx=1.6); g.free()
                if slow.any(): g = e.sprites(s.P3(p1[slow]), w[slow] * 1.15, col[slow] * np.clip(1.25 - L[slow, None] / .003, 0, 1)); g.draw(V, P, gain=1.0 * am, minpx=1.9); g.free()
            wob = lambda x: .004 * np.stack([np.sin(s.gph[:, 0] + x * .05), np.cos(s.gph[:, 1] + x * .05)], 1); dots(s.gq * math.exp(-E(f - .28)) + wob(f), s.gq * math.exp(-E(f + .28)) + wob(f), s.gs, s.gcol, amp)
            w_ = W[s.lb]; kk = Wk[s.lb]; p = w_[:, :2] + (w_[:, 2:] - w_[:, :2]) * s.lh[:, None] + s.lo * (kk[:, :1] * (.55 + .5 * kk[:, 2:3]) + .004); v = p * (math.exp(E(f) - E(f + .5)) - 1); dots(p - v * .5, p + v * .5, s.ls, s.lc * (kk[:, 1:2] * kk[:, 3:4]), amp * .9)
        # hyperspace sheaves
        amp = K((204, 0), (205, .10), (206, .40), (207, .50), (211, .42), (214, .14), (218, .0))
        if amp > .005:
            grow = K((204, .12), (205, .28), (206, .42), (207, .55), (209, .72), (212, .95), (220, 1.5)); fr = (s.sr * 1.0 + .55 * max(0, f - 209) * .10) % 1.6 if f > 209 else s.sr
            r1 = np.minimum(fr * grow * .42, .75); r0 = r1 * (1 - .55 * s.sl) * K((206, .5), (212, .9), (232, 1.)); r0 = np.maximum(r0, .02); D = np.stack([np.cos(s.sa), np.sin(s.sa) * .92], 1)
            u = np.linspace(0, 1, 5)[None, :, None]; X = s.P3(D[:, None] * (r0[:, None, None] * (1 - u) + r1[:, None, None] * u)); hue = s.scol[:, None] * (s.sb[:, None, None]) * np.array([.9, 1., .9, .55, .0])[None, :, None]
            keep = (np.arange(len(s.sa)) % 97) < K((205, 3), (206, 9), (207, 26), (208, 60), (300, 70)); wd = (.0010 + .0016 * s.sw) * K((205, .9), (208, 1.25), (216, .8), (246, .5))
            g = e.ribbon(X[keep], hue[keep], (wd[:, None] * np.linspace(.6, 1.25, 5)[None])[keep]); g.draw(V, P, gain=amp, minpx=1.6); g.free()
        gold = K((202.4, 0), (203, .55), (204, 1.0), (205, 1.5), (206, 1.6), (208, 1.2), (211, .35), (214, 0))
        if gold > 0:
            s.gold(o, c=(CX - .003, CY - .008), f=float(f), amp=gold, len=K((203, .034), (204, .075), (205, .105), (206, .125), (208, .16)), wd=K((203, .009), (204, .022), (205, .036), (206, .048), (208, .065)), haze=K((202.4, 0), (203, .42), (204, .55), (205, 1.0), (206, .8), (208, .16), (210, 0)), gh=K((202.4, 0), (203, .8), (205, 1.), (207, .3), (208, 0)))
            if 204.5 < f < 209.5:      # first red needles
                a = np.radians([52, 66, 81, 97, 112, 128, -50, -62, -80, -98, -113, -130, 40, 143]); L = K((204.5, .10), (205, .34), (206, .5), (209, .6)); D = np.stack([np.cos(a), np.sin(a)], 1); u = np.linspace(0, 1, 4)[None, :, None]
                g = e.ribbon(s.P3(D[:, None] * (.10 + (L - .10) * u)), np.array([1.2, .02, .05]) * np.array([.2, 1, 1, .8])[None, :, None], .0022); g.draw(V, P, gain=1.1); g.free()
        return o.t
    def post(s, f): return dict(bloom=.10, ca=.003, vig=.28, fade=float(keys(f, (262, 1.), (276, .72))), sat=1.12, hot=.06, wide=.45)

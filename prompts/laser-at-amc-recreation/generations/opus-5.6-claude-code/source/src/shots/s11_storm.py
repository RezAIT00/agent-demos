"""Prism storm, 28.2-30.3 s (680-728).  Glass: Cycles plate (src/bl/prism.py).  Here: colour field, the leaf arriving through displaced facets, flares, spectral streaks, and the caption cut up by its own set of facets."""
from engine import *
import exrio, moderngl as mgl
U = 1204.; NF = 260
class Shot:
    def __init__(s, e):
        s.e = e; s.src = e.fbo(key='s11s', dt='f2'); s.lay = e.fbo(key='s11', dt='f4'); s.leaf = None; s.text = None
        s.src.t.repeat_x = s.src.t.repeat_y = True
        s.field = e.fs("""uniform float t,g,kg;uniform vec3 a0,a1,a2,a3;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 q=p/430.+vec2(t*.25,0.);vec2 w=vec2(fbm2(q*1.1+3.,4),fbm2(q*1.1+9.,4));float n=fbm2(q*.9+w*1.4,4);float x=p.x/1204.;vec3 c=mix(a0,a1,smoothstep(.28,.62,n));c=mix(c,a2,smoothstep(.55,.95,x*.75+w.x*.55));c+=a3*exp(-pow(length((p-vec2(840.,40.))/vec2(330.,190.)),2.))*(.6+.8*w.y);
 c+=vec3(.01,.60,.16)*kg*exp(-pow(length((p-vec2(900.,265.))/vec2(330.,72.)),2.6))*(.7+.6*n);o=vec4(c*g,1);}""")
        s.facets = e.fs("""uniform sampler2D t,D;uniform int n;uniform float g,ga,disp,edg,hard;
vec4 F(int i,int k){return texelFetch(D,ivec2(k,i),0);}
void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 off=vec2(0);vec3 T=vec3(1),A=vec3(0);float dz=1.;
 // back to front; each facet: 0 cx cy rot fade | 1 half-plane distances 0-3 | 2 angles 0-3 | 3 offset xy, disp, soft | 4 tint, fillmix | 5 fill, gradient phase | 6 edge rgb, d4 | 7 a4 ...
 for(int i=0;i<n;i++){vec4 h0=F(i,0);vec2 d=p-h0.xy;vec4 h3=F(i,3);float R=F(i,7).y;if(dot(d,d)>R*R)continue;float cr=cos(h0.z),sr=sin(h0.z);d=vec2(cr*d.x+sr*d.y,-sr*d.x+cr*d.y);vec4 h1=F(i,1),h2=F(i,2),h6=F(i,6),h7=F(i,7);float m=1e9;float m2=1e9;int mi=0;
  for(int j=0;j<5;j++){float dj=j<4?h1[j]:h6.w,aj=j<4?h2[j]:h7.x;float q=dj-dot(d,vec2(cos(aj),sin(aj)));if(q<m){m2=m;m=q;mi=j;}else if(q<m2)m2=q;}
  float so=h3.w;float cov=smoothstep(-so,so,m)*h0.w;if(cov<.002)continue;vec4 h4=F(i,4),h5=F(i,5);
  float bev=smoothstep(h7.z+so,h7.z-so,m);vec2 o2=h3.xy*(1.+bev*1.6*(mi%2==0?1.:-1.));off=mix(off,off*.6+o2,cov);dz=mix(dz,dz*.5+h3.z,cov);
  float gr=clamp(.5+dot(d,vec2(cos(h5.w),sin(h5.w)))/(R*1.1),0.,1.);gr=mix(gr*gr,1.,.08);vec3 fill=h5.rgb*gr*(1.+.5*bev);
  T=T*mix(vec3(1),h4.rgb*(1.-h4.w),cov);A=A*mix(vec3(1),h4.rgb*(1.-h4.w),cov)+fill*cov;
  float e1=exp(-pow(m/(.75+so*.8),2.)),e2=exp(-pow((m-h7.z)/(.6+so*.8),2.))*.45;float eg=(e1+e2)*(.05+1.3*pow(fract(float(mi)*.37+h5.w*1.7),4.))*h0.w/(1.+so*.6);A+=h6.rgb*eg*edg;}
 vec2 k=vec2(1./1204.,-res.x/res.y/1204.);vec3 c;for(int j=0;j<3;j++){float w=1.+(float(j)-1.)*disp*dz;c[j]=max(texture(t,uv+off*k*w)[j],0.);}
 o=vec4(c*T*g+A*ga,1);}""")
        s.streak = e.fs("""uniform float g,t;uniform vec2 v;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 d=p-v;float r=length(d),a=atan(d.y,d.x);float s=pow(n2(vec2(a*34.,r*.004-t*3.)),7.)*2.2+pow(n2(vec2(a*90.+4.,r*.006-t*4.)),9.)*3.;vec3 c=mix(vec3(.35,.9,1.),vec3(1.,.5,.9),n2(vec2(a*5.,2.)));o=vec4(c*s*g*smoothstep(20.,240.,r)*exp(-r/700.),1);}""")
        s.flare = e.fs("""uniform float g,t;uniform vec2 a;uniform float ang;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 d=p-a;float r=length(d*vec2(.8,1.));vec3 c=vec3(1.,.96,.78)*(exp(-pow(r/70.,1.6))*1.6+exp(-r/150.)*.6);for(int i=0;i<4;i++){float q=ang+float(i)*.62+.1*sin(float(i)*3.);vec2 n=vec2(-sin(q),cos(q));float x=abs(dot(d,n));c+=mix(vec3(1.,.95,.8),vec3(.5,.95,1.),float(i%2))*exp(-x/mix(1.5,6.,fract(float(i)*.4)))*exp(-r/260.)*.8;}o=vec4(c*g,1);}""")
        s.D = e.ctx.texture((8, NF), 4, dtype='f4'); s.D.filter = (mgl.NEAREST, mgl.NEAREST)
        s.build(); s.txt = e.fbo(key='s11t', dt='f2'); s.cut = e.fbo(key='s11c', dt='f2'); s.bow = e.fs("""uniform vec2 a,b;uniform float w,g;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 ab=b-a;float L=length(ab);vec2 d=ab/L;float s=dot(p-a,d)/L,x=dot(p-a,vec2(-d.y,d.x))/w;if(s<0.||s>1.||abs(x)>1.){o=vec4(0,0,0,1);return;}float e=smoothstep(0.,.12,s)*smoothstep(1.,.8,s)*(1.-x*x);o=vec4(spectrum(x*.5+.5)*e*g*(.6+.6*n2(vec2(s*7.,1.))),1);}""")
        s.line = e.fs("""uniform vec2 a,b;uniform vec3 c;uniform float w;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 ab=b-a;float L=length(ab);vec2 d=ab/L;float s=dot(p-a,d)/L,x=dot(p-a,vec2(-d.y,d.x));if(s<0.||s>1.){o=vec4(0,0,0,1);return;}o=vec4(c*(exp(-x*x/(w*w))+.12*exp(-abs(x)/(w*4.)))*(.35+.9*n2(vec2(s*9.,a.x)))*smoothstep(0.,.05,s)*smoothstep(1.,.9,s),1);}""")
        s.gls = e.fs("""uniform sampler2D t;uniform float g,cov,late,warm,lo,rt;void main(){vec4 x=texture(t,uv);x*=mix(1.,smoothstep(.46,.66,uv.x+.22*(n2(uv*vec2(7.,4.))-.5)),rt);vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 q=(p-vec2(370.,330.))/vec2(330.,190.);x*=1.-lo*smoothstep(1.25,.75,length(q)+.7*(fbm2(p*.012+3.,4)-.5));vec3 c=max(x.rgb,0.);float L=dot(c,vec3(.25,.6,.15));c=max(mix(vec3(L),c,1.28),0.);c*=.80+1.0*smoothstep(.04,.60,L);
 vec3 k=vec3(c.r*.42+c.g*.10,c.g*.80+c.b*.30,c.b*.62+c.g*.12);float Lk=dot(k,vec3(.25,.6,.15));k=max(mix(vec3(Lk),k,1.35),0.);k=mix(k,vec3(1.,.92,.68)*L*1.25,smoothstep(.55,1.5,L)*.9);c=mix(c,k,late);float a=x.a*cov;o=vec4(c*g*x.a,a);}""")
        s.txc = e.fs("uniform sampler2D t;uniform float g;void main(){vec4 c=texture(t,uv);float a=max(c.r,max(c.g,c.b));o=vec4(c.rgb*g,min(a,1.)*.8*g);}")
        s.soft = e.fs("""uniform vec2 a,r;uniform vec3 c;uniform float ang,pw,g;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 d=p-a;d=vec2(cos(ang)*d.x+sin(ang)*d.y,-sin(ang)*d.x+cos(ang)*d.y)/r;float q=max(abs(d.x)*.9+abs(d.y)*.35,abs(d.y)*.95);q=mix(length(d),q,.55);o=vec4(c*g*exp(-pow(q,pw)),1);}""")
    def build(s):
        """two sets of cutting facets (reference pixels at frame 700): big ones for the leaf, small ones for the words"""
        r = np.random.RandomState(8); s.sets = {}
        def poly(c, R, m, st, th, a0): a = np.sort((np.arange(m) + r.uniform(-.28, .28, m)) / m * 6.283) + a0; q = np.stack([np.cos(a) * R * st, np.sin(a) * R], 1); return np.array(c) + q @ np.array([[math.cos(th), math.sin(th)], [-math.sin(th), math.cos(th)]])
        big = [(poly((r.uniform(20, 1180), r.uniform(20, 480)), r.uniform(60, 170), r.choice([3, 4, 4, 5]), r.uniform(1.1, 2.2), r.uniform(-.2, .7), r.uniform(0, 6)), r.rand(6)) for _ in range(34)]
        # words: hand-placed quads that lift, drop and overlap whole letters
        W = [((676, 384, 738, 440), (2, 17)), ((738, 380, 900, 432), (0, -2)), ((900, 380, 1006, 432), (-15, 7)), ((846, 431, 930, 500), (0, 0)), ((930, 428, 1012, 504), (-9, -9)), ((1078, 426, 1216, 512), (9, 19))]
        txt = []
        for (x0, y0, x1, y1), of in W: j = r.uniform(-4, 4, (4, 2)); k = r.uniform(-8, 8); txt.append((np.array([(x0 + k, y0), (x1 + k, y0), (x1 - k, y1), (x0 - k, y1)], float) + j, np.r_[of, r.rand(4)]))
        for key, L in (('leaf', big), ('text', txt)):
            P = []
            for V, h in L:
                c = V.mean(0); v = V - c; m = len(v); ar = sum(v[i][0] * v[(i + 1) % m][1] - v[(i + 1) % m][0] * v[i][1] for i in range(m)); v = v if ar > 0 else v[::-1]; an, ds = [], []
                for i in range(m): e_ = v[(i + 1) % m] - v[i]; nn = np.array([e_[1], -e_[0]]) / (np.linalg.norm(e_) + 1e-6); an.append(math.atan2(nn[1], nn[0])); ds.append(nn @ v[i])
                P.append((c, an + [0.] * (5 - m), ds + [1e4] * (5 - m), np.linalg.norm(v, axis=1).max(), h))
            s.sets[key] = P
    def cutup(s, key, src, dst, f, amt, fade, edg, disp):
        e = s.e; P = s.sets[key]; D = np.zeros((NF, 8, 4), 'f4'); vp = np.array([540., 200.]); z = 1 + .0045 * (f - 700)
        for j, (c, an, ds, R, h) in enumerate(P):
            al = np.clip(fade * 1.6 - .6 * h[2], 0, 1); pos = vp + (c - vp) * z; of = h[:2] * amt if key == 'text' else (h[:2] - .5) * 150 * amt
            D[j, 0] = (*pos, (h[4] - .5) * .006 * (f - 700), al); D[j, 1] = np.array(ds[:4]) * z; D[j, 2] = an[:4]; D[j, 3] = (*of, .4 + 1.4 * h[3], 1.); D[j, 4] = (1., 1., 1., 0.) if key == 'text' else (.86, .97, 1., 0.); D[j, 5] = (0, 0, 0, h[4] * 6.28); D[j, 6] = (*(np.array([.7, .9, 1.]) * (1. if key == 'leaf' else .0)), ds[4] * z); D[j, 7] = (an[4], R * z * 1.02, 5. if key == 'leaf' else 0., 0)
        s.D.write(D.tobytes()); e.opaque(); s.facets(dst, dict(t=src, D=s.D), n=len(P), g=1., ga=1., disp=disp, edg=edg, hard=1.)
    def linear(s, f):
        e = s.e; K = lambda *k: float(keys(f, *k)); t = f / 24.; V, P = e.flat(); e.opaque(); A = lambda *k: keys(f, *[(q[0], np.array(q[1:])) for q in k]); o = s.lay
        late = K((700, 0.), (706, .30), (712, .80), (718, 1.)); wl = K((699, 0.), (705, .30), (711, .75), (718, 1.))
        s.field(s.src, t=t, g=K((680, .55), (690, .50), (704, .55), (712, 1.0), (720, 1.)), a0=A((680, .10, .0, .04), (690, .040, .0, .06), (702, .008, .003, .05), (710, .008, .04, .06), (720, .02, .05, .03)), a1=A((680, .18, .0, .07), (690, .17, .004, .26), (702, .10, .005, .34), (710, .02, .16, .26), (720, .10, .16, .06)), a2=A((680, .02, .10, .16), (690, .02, .14, .30), (702, .01, .10, .40), (710, .02, .34, .40), (720, .30, .22, .04)), a3=A((680, 0, 0, 0), (700, .05, .05, .20), (708, .50, .50, .35), (714, .9, .82, .52), (720, .6, .5, .25)), kg=K((683, .0), (687, 1.1), (691, 1.2), (697, .25), (702, 0.)))
        if wl > 0:
            if s.leaf is None: import film; s.leaf = film.shot(e, 's12_leaf')
            s.mixin(s.leaf.linear(max(f, 718)), wl)
        if f < 692:
            if not hasattr(s, 'sh'): import film; s.sh = film.shot(e, 's10_shards')
            s.mixin(s.sh.linear(min(f, 690)), K((680, 1.), (685, .90), (692, 0.)))
        # cream light: at first in front of the block, then inside it, where the cutting facets give it hard edges
        cream = [dict(zip(('a', 'r_', 'c', 'g', 'ang', 'pw'), ((800, 40), (float(K((702, 175), (710, 235))), float(K((702, 78), (710, 104)))), (1., .92, .62), K((692, 0), (699, .30), (704, .9), (710, 1.9), (716, 2.0), (721, .6), (726, 0)), .3, 3.2))), dict(zip(('a', 'r_', 'c', 'g', 'ang', 'pw'), ((640, 250), (70, 34), (.9, 1., .85), K((704, 0), (710, 1.0), (715, 1.1), (720, .3), (725, 0)), .4, 3.))), dict(zip(('a', 'r_', 'c', 'g', 'ang', 'pw'), ((610, 60), (44, 70), (1., .95, .75), K((703, 0), (709, 1.3), (715, 1.4), (720, .3), (725, 0)), .2, 3.2))), dict(zip(('a', 'r_', 'c', 'g', 'ang', 'pw'), ((760, 20), (330, 170), (.75, .80, .62), K((700, 0), (708, .15), (714, .22), (720, .10), (726, 0)), .2))), dict(zip(('a', 'r_', 'c', 'g', 'ang', 'pw'), ((1120, 95), (120, 46), (.8, .95, 1.), K((694, 0), (700, .85), (707, 1.0), (714, .5), (720, 0)), .45))), dict(zip(('a', 'r_', 'c', 'g', 'ang', 'pw'), ((560, 130), (60, 120), (1., .95, .72), K((704, 0), (710, .5), (715, .7), (720, .2), (725, 0)), .5))), dict(zip(('a', 'r_', 'c', 'g', 'ang', 'pw'), ((1050, 250), (80, 150), (1., .93, .70), K((706, 0), (712, 1.1), (717, 1.2), (721, .45), (725, 0)), .75, 3.4))), dict(zip(('a', 'r_', 'c', 'g', 'ang', 'pw'), ((330, 210), (90, 40), (.8, 1., .92), K((704, 0), (710, .6), (716, .5), (722, 0)), .1)))]
        wc = K((699, 0.), (706, 1.))
        if wc > 0:
            e.add()
            for q in cream: q['g'] > .001 and s.soft(s.src, a=np.array([540., 200.]) + (np.array(q['a'], float) - [540., 200.]) * (1 + .0045 * (f - 700)), r=np.array(q['r_'], float) * 1.15, c=np.array(q['c'], float), g=q['g'] * wc * 1.6, ang=q.get('ang', 0.), pw=max(q.get('pw', 1.7), 2.4))
            e.opaque()
        if wl > 0: s.cutup('leaf', s.src.t, o, f, K((700, 1.), (712, .8), (720, .35), (727, 0.)), K((716, 1.), (727, 0.)), K((702, .2), (712, .38), (722, .30), (727, 0.)), .22)
        else: e.copy(o, dict(t=s.src.t), g=(1., 1., 1.))
        # the glass itself
        x = exrio.frame('prism', max(f, 682)); T = e.upload(np.nan_to_num(np.clip(x, 0, 30)), 'prism'); cov = K((679, .0), (681, .30), (684, .62), (688, .70), (691, .80), (694, 1.), (702, .90), (707, .56), (712, .36), (718, .20), (724, .04), (727, 0.)); gg = K((679, .0), (681, .30), (684, .70), (688, .85), (691, .90), (694, 1.0), (700, 1.05), (710, 1.05), (716, .90), (722, .42), (727, 0.))
        e.over(); s.gls(o, dict(t=T), g=gg, cov=cov, late=late, warm=0., lo=K((701, 0.), (706, .55), (711, .92), (716, 1.)), rt=K((687, 1.), (692, 0.))); e.add(); zm = 1 + .0045 * (f - 700); Q = lambda a, b: np.array([540., 200.]) + (np.array([a, b], float) - np.array([540., 200.])) * zm
        # light inside the block: violet core, then cream masses blooming from the upper right
        S = lambda a, r_, c, g, ang=0., pw=1.7: g > .001 and s.soft(o, a=Q(*a), r=np.array(r_, float), c=np.array(c, float), g=g, ang=ang, pw=pw)
        S((520, 160), (150, 62), (.62, .20, 1.), K((684, 0), (692, .34), (700, .46), (708, .28), (714, 0)), .36); S((520, 150), (46, 26), (1., .85, 1.), K((686, 0), (693, .55), (700, .6), (708, .3), (714, 0)), .36); S((180, 90), (120, 150), (.0, .16, .75), K((690, 0), (700, .45), (710, .25), (716, 0)))
        for q in cream: S(q['a'], q['r_'], q['c'], q['g'] * (1 - wc * .72), q.get('ang', 0.), q.get('pw', 1.7))
        # soft shapes rushing past the lens
        for (x0, y0, vx, vy, r_, c, ang, f0) in ((960, 215, 26, 3, (210, 62), (.02, .85, .30), .05, 689), (120, 110, -16, -8, (150, 46), (.05, .80, .16), .75, 688), (1130, 330, 22, 12, (170, 260), (.02, .42, .70), .55, 688), (300, 95, -9, -10, (30, 78), (1., .45, .38), -.35, 690), (640, 350, 8, 26, (26, 64), (1., .12, .28), .2, 690), (420, 200, -3, 6, (22, 90), (1., .02, .30), .7, 691)):
            g = math.exp(-((f - f0) / 3.4) ** 2); g > .01 and s.soft(o, a=np.array([x0 + vx * (f - f0), y0 + vy * (f - f0)]), r=np.array(r_, float) * (1 + .05 * (f - f0)), c=np.array(c), g=g * .85, ang=ang, pw=2.4)
        # long hairlines and beams along the bar edges, spectral bows on its faces
        lg = K((688, 0.), (694, 1.), (708, 1.1), (718, .5), (725, 0.)); dr = .8 * (f - 700)
        for x0, y0, x1, y1, w, c, gn in ((-40, 40, 1240, 372, 1.0, (.55, .65, 1.), .7), (-40, 66, 900, 316, .8, (.6, .4, 1.), .5), (640, 176, 1000, -10, 1.1, (.7, .95, 1.), 1.0), (820, 70, 1260, 205, 9., (.18, .42, 1.), .65), (820, 74, 1260, 208, 2.2, (.75, .9, 1.), .9), (-30, 470, 190, 335, 2.4, (1., .95, 1.), 1.1), (180, 215, 470, 120, 1.3, (.5, .8, 1.), .6), (1000, 10, 1130, 470, .9, (.4, .6, 1.), .6)): s.line(o, a=Q(x0 + dr, y0), b=Q(x1 + dr, y1), c=np.array(c) * lg * gn, w=w)
        rb = K((694, 0.), (700, .8), (709, 1.), (717, .3), (722, 0.)); s.bow(o, a=Q(440 + dr, 128), b=Q(840 + dr, 262), w=10 * zm, g=rb); s.bow(o, a=Q(430 + dr, 236), b=Q(700 + dr, 322), w=6 * zm, g=rb * .7)
        # sparks: splinters catching the light, streaked along the dive
        cz = K((676, -2.2), (684, -.6), (692, .55), (700, 1.35), (708, 1.95), (716, 2.32), (728, 2.6)); r = np.random.RandomState(23); n = 340; X = np.c_[r.normal(0, 520, n), r.normal(0, 260, n)]; Z = r.uniform(.2, 5., n); z_ = np.maximum(Z - cz, .06); b_ = np.exp(r.normal(-.6, 1.1, n)) * (r.rand(n) < .8); col = np.array([[.5, .95, 1.], [1., .95, 1.], [.25, 1., .45], [1., .35, .6], [.45, .35, 1.]])[r.randint(0, 5, n)]; vp = np.array([530., 190.]); p0 = vp + X / z_[:, None]; dz = .028 if f > 694 else .05; p1 = vp + X / np.maximum(z_ + dz, .06)[:, None]; ok = (z_ > .08) & (np.abs(p0[:, 0] - 602) < 700) & (np.abs(p0[:, 1] - 252) < 360); I = b_ * np.clip(z_ * 2.5, 0, 1) * K((680, .3), (690, 1.), (706, .8), (720, .2), (726, 0.)); q = np.stack([p0, (p0 + p1) / 2, p1], 1)[ok]; g = e.ribbon(world(q[..., 0] / U, q[..., 1] / U, np.ones(q.shape[:2])), (col * I[:, None])[ok], np.clip(.0011 / z_[ok], .0008, .006)); g.draw(V, P, gain=1.1, focus=1., minpx=1.8); g.free()
        s.streak(o, g=K((684, 0.), (690, .030), (700, .018), (712, .006), (720, 0.)), t=t, v=np.array([530., 180.])); e.opaque()
        if s.text and f < 724:
            s.txt.clear(); s.text(s.txt, f); s.cutup('text', s.txt.t, s.cut, f, K((690, 0.), (694, .22), (702, .55), (716, 1.1)), K((689, 0.), (697, 1.)), 0., .10); e.over(); s.txc(o, dict(t=s.cut.t), g=K((706, 1.), (716, .75), (723, 0.))); e.opaque()
        return o.t
    def mixin(s, T, a):
        if not hasattr(s, 'mx'): s.mx = s.e.fs("uniform sampler2D t;uniform float a;void main(){o=vec4(max(texture(t,uv).rgb,0.)*a,a);}")
        s.e.over(); s.mx(s.src, dict(t=T), a=a); s.e.opaque()
    def post(s, f):
        own = dict(bloom=float(keys(f, (680, .2), (692, .24), (706, .26), (726, .13))), ca=.0030, vig=.26, wide=.48, hot=.06, expo=1., sat=1.12)
        if f < 712: return own
        import film; return film.mixpost(own, film.shot(s.e, 's12_leaf').post(f), float(keys(f, (712, 0.), (726, 1.))))

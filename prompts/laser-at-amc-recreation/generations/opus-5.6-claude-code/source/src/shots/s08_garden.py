"""Particle wave washes the light world away and leaves the garden: 19.6-23.9 s (470-573).  Cycles render of flower/butterfly/blossoms (src/bl/garden.py) + GL haze, wave, bokeh, rays."""
from engine import *
import exrio, s07_world, os
from wave import Wave
U = 1204.
class Shot:
    def __init__(s, e):
        s.e = e; s.bg = e.fs("""uniform float en,f,t,gr,push;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 q=(p-vec2(700.,380.))*(1.-push*.45)+vec2(700.,380.);vec3 c=vec3(0);
 float n=fbm2(q*.004+vec2(t*.05,0),5),n2_=fbm2(q*vec2(.011,.007)+9.,5);
 vec3 warm=mix(vec3(.040,.010,.0003),vec3(.090,.032,.0006),smoothstep(.30,.72,n));warm*=.55+.80*exp(-pow((q.y-300.)/170.,2.));warm*=smoothstep(560.,360.,q.y)*.75+.25;warm+=vec3(.085,.012,.001)*exp(-dot(q-vec2(1000.,240.),q-vec2(1000.,240.))/70000.);warm=mix(warm,warm*vec3(.85,1.25,.8),exp(-dot(q-vec2(560.,80.),q-vec2(560.,80.))/90000.));
 warm*=.55+.85*n2_;warm+=vec3(.21,.060,.002)*exp(-pow((q.y-310.)/95.,2.))*(.25+fbm2(q*.012+3.,4))*smoothstep(1100.,300.,q.x)*.75;
 c+=warm*en;                                                                     // amber night haze
 vec3 tl=mix(vec3(.0020,.0130,.0270),vec3(.0005,.030,.026),smoothstep(512.,523.,f))*exp(-pow((q.y-250.)/190.,2.))+vec3(.004,.010,.05)*exp(-pow((q.y-420.)/120.,2.))*n2_*2.;c+=tl*gr*(1.-smoothstep(.1,.9,en));      // teal phase before the lights come on
 // green lit leaf, upper left of centre
 vec2 L=q-vec2(428.-(f-512.)*.9,118.+(f-512.)*.10);float a=L.x*.93-L.y*.36,b=L.x*.36+L.y*.93;float leaf=exp(-pow(b/(7.+.09*abs(a)),2.))*smoothstep(-62.,-40.,a)*smoothstep(92.,20.,a);
 float fing=0.;for(int i=0;i<6;i++){float x0=-44.+float(i)*17.;float w=5.+2.5*sin(float(i)*2.3);float yy=L.y-10.;float xx=L.x-x0+yy*(.22-.03*float(i));fing+=exp(-xx*xx/(w*w))*smoothstep(2.,26.,yy)*smoothstep(118.+12.*sin(float(i)*4.),30.,yy);}
 float fan=0.;for(int i=0;i<7;i++){float an=-.2-.34*float(i);vec2 d=vec2(cos(an),sin(an));float al=dot(L-vec2(40.,-6.),d),ac=dot(L-vec2(40.,-6.),vec2(-d.y,d.x));fan+=exp(-ac*ac/(30.+max(al,0.)*.7))*smoothstep(5.,30.,al)*exp(-max(al,0.)/80.);}
 vec3 gcol=mix(vec3(.03,.95,.22),vec3(.55,.80,.015),smoothstep(.0,.9,en));c+=gcol*(leaf*1.7+fing*.34+fan*.10)*gr*(.6+.7*n2(L*.08));c+=gcol*.030*exp(-dot(L,L)/26000.)*gr;
 // far lotus blossoms, white-hot, out of focus
 for(int i=0;i<4;i++){vec3 F=i==0?vec3(262.,268.,.75):i==1?vec3(474.,262.,1.15):i==2?vec3(676.,246.,1.1):vec3(585.,300.,.5);vec2 d=(q-F.xy+vec2((f-512.)*.8,0))/(F.z*62.);float r=length(d);float b=0.,bs=0.;for(int k=0;k<11;k++){float a0=mix(.16,2.98,float(k)/10.)+.10*sin(float(k)*5.+float(i));vec2 ax=vec2(cos(a0),-sin(a0)*.80);vec2 e=d-vec2(0.,.16);float al=dot(e,normalize(ax))/(.98+.14*sin(float(k)*3.1+float(i)*2.)),ac=dot(e,vec2(-normalize(ax).y,normalize(ax).x));float wd=.21*pow(max(al*(1.-al)*4.,0.),.6)*(1.1-al*.45);float pp=smoothstep(wd+.07,wd-.10,abs(ac))*step(0.,al)*step(al,1.);b=max(b,pp*(.45+.55*al));bs+=pp;}b*=.8+.35*sin(bs*2.4);
  float core=exp(-r*r*5.);c+=(vec3(1.35,.40,.26)*b+vec3(1.9,1.05,.80)*core*1.2+vec3(.75,.24,.02)*exp(-r*r*.7)*.42)*max(en-.12,0.)*(i==3?.35:1.);}
 // dark foliage silhouettes
 float fo=smoothstep(.50,.72,fbm2(q*vec2(.010,.020)+vec2(3.,8.),4))*smoothstep(520.,420.,abs(q.y-60.)+300.);c*=1.-.0*fo;c*=1.-.35*smoothstep(.55,1.,abs(uv.x-.5)*2.);o=vec4(c,1);}""")
        s.rays = e.fs("""uniform vec2 c0;uniform float g,t,mg,cool;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 d=p-c0;float r=length(d),a=atan(-d.y,d.x);vec3 c=vec3(0);
 for(int i=0;i<44;i++){float h=h11(float(i)*3.7+1.),h2=h11(float(i)*9.1+2.),h3=h11(float(i)*5.3+7.);float a0=mix(-.35,3.5,h)+.05*sin(t*(1.+h2*2.)+h3*6.)+(h2-.5)*.10*t;float w=mix(.0022,.060,pow(h2,1.35));float da=mod(a-a0+PI,2.*PI)-PI;
  float I=exp(-da*da/(w*w))+.10*exp(-abs(da)/(w*3.));I*=(.35+.65*n2(vec2(r*.012-t*3.,float(i)*7.)))*mix(1.5,.5,smoothstep(.002,.03,w));
  vec3 k=h3<.42?vec3(1.,.035,.045):h3<.70?vec3(1.,.30,.03):h3<.9?vec3(1.,.08,.20):vec3(1.,.62,.45);c+=k*I*mix(1.,1.7,h2)*smoothstep(0.,.12,mg-h11(float(i)*2.9+5.));}
 c*=smoothstep(18.,90.,r)*exp(-r*.0008);vec3 core=mix(vec3(1.6,.75,.20),vec3(1.7,1.15,1.65),cool)*(exp(-r*r/(1500.+2000.*cool))*1.6+.16*exp(-r/(70.+80.*cool)));o=vec4((c*1.25+core)*g,1);}""")
        s.cmp = e.fs("uniform sampler2D t;uniform vec3 g,ht;uniform float a,cr;uniform float x0,x1,lx;void main(){vec4 c=texture(t,uv);vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;float rd=smoothstep(.16,.05,c.g/(c.r+.03))*smoothstep(.01,.08,c.r)*cr;c.rgb=mix(c.rgb*mix(vec3(1.),vec3(.62,.66,.6),cr*smoothstep(.1,.3,c.r-c.b)),vec3(c.r*.92,c.g*.28,c.b*.55+c.r*.075),rd);c.rgb*=1.+1.5*rd;{vec2 h=(p-ht.xy)/vec2(74.,44.);float k=ht.z*smoothstep(1.25,.8,length(h))*smoothstep(.05,.2,c.g/(c.r+.02));float L=dot(c.rgb,vec3(.3,.55,.15));c.rgb=mix(c.rgb,vec3(.95,.74,.07)*pow(max(L,0.),1.7)*1.5,k);vec2 b=(p-vec2(715.,300.))/vec2(140.,150.);float kb=ht.z*smoothstep(1.2,.9,length(b))*(1.-rd);c.rgb=mix(c.rgb,max(mix(vec3(L),c.rgb,1.9),0.)*vec3(.80,1.,.96),kb*.9);}float m=x1>x0?smoothstep(x0,x1,uv.x+.18*(n2(uv*vec2(9.,5.))-.5)):1.;if(lx>0.)m*=smoothstep(lx+.06,lx-.06,uv.x);o=vec4(c.rgb*g*m,c.a*a*m);}")
        s.dim = e.fs("uniform sampler2D t;uniform float r,g,x0,gn,hz;void main(){vec3 a=vec3(0);float w=0.,j=h21(gl_FragCoord.xy)*6.28*step(.004,r);for(int i=0;i<90;i++){float q=sqrt((float(i)+.5)/90.);float an=float(i)*2.39996+j*.12;float k=.8+.5*q;a+=min(texture(t,uv+vec2(cos(an),sin(an)*res.x/res.y)*q*r).rgb,vec3(mix(6.,1.6,smoothstep(.001,.008,r))))*k;w+=k;}a/=w;a*=mix(vec3(1.),vec3(.42,1.,.66),gn*smoothstep(.03,.25,a.g)*smoothstep(1.9,1.2,a.b/(a.g+.01)));vec2 p=(vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.-vec2(540.,300.))/vec2(560.,260.);a+=vec3(.0065,.0125,.0290)*hz*exp(-dot(p,p))*(.6+.8*n2(uv*vec2(5.,3.)+2.));o=vec4(a*g*smoothstep(x0+.25,x0-.15,uv.x+.2*(n2(uv*vec2(7.,4.)+3.)-.5)),1);}")
        s.lay = e.fbo(key='s08', dt='f4'); s.tmp = e.fbo(key='s08t', c=4, dt='f2'); s.wld = e.fbo(key='s08w', c=4, dt='f2'); s.wv = None; r = np.random.RandomState(31)
        n = 330; cl = np.array([(255, 238, 38, 13), (150, 330, 60, 38), (228, 300, 30, 50), (500, 340, 55, 45), (670, 218, 34, 14), (475, 236, 30, 10), (330, 350, 130, 60)]); c_ = cl[r.choice(len(cl), n, p=[.13, .2, .13, .2, .08, .06, .2])]; s.bx = np.c_[c_[:, 0] + r.normal(0, 1, n) * c_[:, 2], c_[:, 1] + r.normal(0, 1, n) * c_[:, 3], r.uniform(.8, 2.4, n)]; s.br = np.exp(r.normal(0, .7, n)); s.bp = r.rand(n) * 6.28
        m = 70; s.fx = np.c_[r.uniform(1130, 1290, m), r.uniform(150, 540, m), r.uniform(.7, 2.0, m)]; s.fr = np.exp(r.normal(0, .6, m)); s.fp = r.rand(m) * 6.28
    def heart(s, f): return np.array(keys(f, *[(a, b) for a, b in ((490, (915, 372)), (530, (898, 384)), (556, (872, 388)), (562, (868, 392)), (566, (872, 396)), (569, (862, 372)), (572, (836, 338)))]))
    def linear(s, f):
        e = s.e; o = s.lay; K = lambda *k: float(keys(f, *k)); t = f / 24.; V, P = e.flat(); e.opaque()
        en = K((505, 0), (513, .10), (518, .38), (524, .75), (532, 1.), (556, 1.05), (566, 1.15), (573, .85)); W_ = s07_world.Shot; w7 = s.w7 = getattr(s, 'w7', None) or REGW(e)
        s.bg(o, en=en, f=float(f), t=t, gr=K((500, 0), (512, 1.), (522, .85), (545, .75), (560, .6), (568, .2)), push=K((560, 0), (567, .5), (573, 1.2)))
        if f < 516:                                                         # what is left of the light world
            w7.flyon = False; L = w7.linear(f); e.opaque(); s.dim(s.wld, dict(t=L), r=K((480, 0), (486, .0010), (490, .0026), (494, .0070), (498, .0130), (503, .0220), (508, .0300)), g=K((470, 1.), (486, 1.), (494, 1.), (500, .50), (507, .38), (515, 0)), gn=K((478, 0.), (490, .60), (498, .15), (503, 0.)), hz=K((478, 0.), (488, 1.), (507, 1.6)), x0=K((470, 2.), (486, 2.), (494, 1.6), (503, .9), (515, .45))); e.add(); e.copy(o, dict(t=s.wld.t), g=(1, 1, 1))
        x = exrio.frame('garden', f) if f >= 487 else None
        # distant string lights
        e.add(); g_ = K((505, 0), (514, .25), (524, .8), (534, 1.15), (560, 1.1), (572, 1.0)); shift = np.array([-(f - 512) * .55, 0.])
        if g_ > 0:
            tw = .55 + .45 * np.sin(t * 5 * (1 + s.bp / 6) + s.bp); pu = K((560, 1.), (566, 1.25), (573, 1.9)); X = (s.bx[:, :2] + shift - [700, 380]) * pu + [700, 380]; g = e.sprites(world(X[:, 0] / U, X[:, 1] / U, 1.), (.007 + .010 * s.bx[:, 2]) * pu, np.array([1., .26, .010]) * (s.br * tw)[:, None]); g.draw(V, P, gain=.055 * g_, focus=1.0, ap=.0); g.free(); g = e.sprites(world(X[:, 0] / U, X[:, 1] / U, 1.), (.0011 + .0011 * s.bx[:, 2]) * pu, np.array([1., .36, .035]) * (s.br * tw)[:, None]); g.draw(V, P, gain=2.0 * g_, focus=1.0, ap=.0); g.free()
        # the wave: what is behind the flower first, then the flower, then the rest
        wv = 473 <= f <= 523
        if wv:
            s.wv = s.wv or Wave(e)
            if f >= 516: s.wld.clear()
            s.wv.render(f, s.wld.t, (K((474, 690), (486, 735), (500, 720)), K((474, 330), (486, 330), (500, 300)), K((478, 190), (488, 180), (496, 150)), K((472, .0), (479, .60), (487, .80), (494, .55), (502, .45), (512, .15)))); th = K((476, .60), (486, .72), (493, .84), (499, .96)); wk = dict(th=th, cr=K((484, .62), (494, .84), (504, .84), (512, .6)), gd=K((476, .35), (486, .7), (494, 1.), (508, 1.), (516, .5), (522, 0.))); s.wv.onto(o, s.tmp, s.wv.back, **wk)
        if x is not None:
            T = e.upload(np.nan_to_num(np.clip(x, 0, 400)), 'gard'); e.over(); hp = s.heart(f); s.cmp(o, dict(t=T), g=(1., 1., 1.), a=1., lx=0., ht=(hp[0], hp[1], K((490, 1.), (505, .85), (516, .35), (524, 0.))), cr=K((490, 1.), (506, .9), (514, .45), (522, 0.)), x0=K((487, .95), (490, .68), (493, .56), (503, .42), (512, -.4), (516, -2.)), x1=K((487, 1.25), (490, .92), (493, .74), (503, .60), (512, .05), (516, -2.1)))
        lv = K((489, 0.), (495, .62), (503, .55), (508, .3), (512, 0.))
        if x is not None and lv > 0: e.over(); s.cmp(o, dict(t=T), g=np.array([1.35, .34, 2.6]) * lv, a=lv, cr=0., ht=(0., 0., 0.), x0=0., x1=0., lx=.30)      # petals of the bed standing in the wave, still violet
        if wv: s.wv.onto(o, s.tmp, s.wv.front, **wk)
        # hologram butterfly over it, handing over to the coloured one
        ho = K((465, 1.25), (488, 1.2), (493, 1.10), (497, .72), (503, .42), (508, .16), (511, 0))
        if ho > 0: w7.flylayer(f, t); (e.over()); s.cmp(o, dict(t=w7.flyb.t), lx=0., cr=0., x0=0., x1=0., ht=(0., 0., 0.), g=(ho * K((470, .9), (486, .34), (497, .40), (508, .80)), ho * K((470, 1.), (488, 1.02)), ho * K((470, 1.), (488, .72), (506, .85))), a=K((465, 1.), (492, .94), (497, .55), (503, .25), (509, 0)))
        e.add()
        g_ = K((514, 0), (526, .55), (540, 1.), (556, 1.3), (566, .6), (573, 0))
        if g_ > 0: h_ = s.heart(f); X = np.array([[h_[0], h_[1]], [h_[0] + 10, h_[1] - 24], [h_[0] + 20, h_[1] - 40]]); g = e.sprites(world(X[:, 0] / U, X[:, 1] / U, 1.), np.array([.062, .115, .20]), np.array([[1., .62, .02], [1., .40, .012], [1., .16, .010]]) * [[.55], [.30], [.13]]); g.draw(V, P, gain=.62 * g_, focus=1.); g.free()
        # foreground string lights on the right edge
        g_ = K((516, 0), (524, .8), (534, 1.1), (560, 1.), (568, .5), (572, 0))
        if g_ > 0: tw = .6 + .4 * np.sin(t * 4 + s.fp); X = s.fx[:, :2] + shift * .8; g = e.sprites(world(X[:, 0] / U, X[:, 1] / U, 1.), .0018 + .0030 * s.fx[:, 2] ** 2 * .7, np.array([1., .40, .05]) * (s.fr * tw)[:, None]); g.draw(V, P, gain=.95 * g_, focus=1.); g.free()
        g_ = K((540, 0), (552, .10), (557, .55), (562, 1.05), (567, 1.7), (571, 2.5), (573, 2.9)); 
        if g_ > 0: s.rays(o, c0=s.heart(f), g=g_ * .62, t=(f - 540) / 24., mg=K((540, .10), (554, .30), (560, .62), (568, .95), (573, 1.)), cool=K((554, 0), (562, .30), (568, .85), (573, 1.)))
        e.opaque(); return o.t
    def post(s, f):
        own = dict(bloom=float(keys(f, (470, .30), (512, .30), (530, .30), (556, .32), (572, .38))), ca=.0022, vig=.28, wide=.34, hot=float(keys(f, (470, .12), (512, .10), (556, .10), (572, .3))), expo=float(keys(f, (470, 1.05), (512, 1.0), (560, 1.0), (566, .76), (572, .50))), tint=(1., .92, .92))
        if f >= 505: return own
        import film; return film.mixpost(REGW(s.e).post(f), own, float(keys(f, (470, 0.), (505, 1.))))      # the grade of the light world hands over with the wave
def REGW(e):
    import film; return film.shot(e, 's07_world')

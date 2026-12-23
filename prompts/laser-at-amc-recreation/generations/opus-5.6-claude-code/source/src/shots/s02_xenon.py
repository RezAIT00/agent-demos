"""Xenon arc, 5.2-8.0 s.  Coordinates: x 0..1 across, y 0..0.419 down (screen widths)."""
from engine import *
TIP = [(125,(.40,-.60)),(136,(.40,-.22)),(140,(.405,-.05)),(143,(.420,.028)),(146,(.4435,.088)),(150,(.460,.166)),(154,(.477,.229)),(158,(.483,.261)),(162,(.492,.276)),(166,(.497,.274)),(172,(.501,.275)),(178,(.503,.262)),(182,(.502,.244)),(186,(.502,.224)),(190,(.502,.21))]
class Shot:
    def __init__(s, e):
        s.e = e
        s.bg = e.fs("""uniform vec2 tip;uniform float f,t,power,haze,ftop,fluid,ga;
float col(vec2 p,out float edge){float dy=p.y-tip.y;float w=mix(.0060,.0205,smoothstep(0.,.10,dy))*mix(1.,1.12,fluid)*(1.+.35*smoothstep(.13,.4,dy)*(1.-fluid));
 w*=mix(1.,.95,fluid);float tp=smoothstep(tip.y,tip.y+.02,ftop),hh=p.y-ftop;w*=mix(1.,mix(.10,.85,smoothstep(0.,.10,hh)),tp);float x=(p.x-tip.x+.0035*sin(p.y*22.+t*3.)+tp*.007*sin(p.y*95.+t*9.)*smoothstep(.06,.0,hh))/w;   // the last of it is sucked down to a point
 vec2 q=vec2(p.x*46.,p.y*15.-t*(7.+3.*fluid));vec2 wr=vec2(fbm2(q*1.3+3.,4),fbm2(q*1.3+19.,4))-.47;
 float n=fbm2(q*vec2(1.6,1.)+wr*3.6,5);float rough=mix(.42,1.55,fluid)*smoothstep(.01,.10,dy);
 float d=abs(x)+ (n-.5)*2.6*rough; edge=d; return smoothstep(1.02,.72,d)*smoothstep(-.002,.004,p.y-ftop)*smoothstep(-.004,.006,dy);}
void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x);vec2 d=p-tip;float r=length(d),a=atan(d.y,d.x);vec3 c=vec3(0);
 // haze inside the lamp
 float hz=fbm2(p*3.5+vec2(t*.15,-t*.3),4);vec3 hc=mix(vec3(.010,.011,.020),vec3(.040,.027,.050),smoothstep(.1,.4,p.y+.25*(p.x-.5)));
 c+=hc*(.55+hz)*haze;c+=vec3(.006,.020,.026)*haze*exp(-r*r*9.);
 c+=vec3(.060,.085,.095)*exp(-r*r*(9.+40.*(1.-power)))*power*.26;
 // star flare: soft petals, longer upwards
 vec2 ca=vec2(cos(a),sin(a));float up=mix(.62,1.30,smoothstep(.5,-.9,sin(a)));float R=(.006+.098*pow(power,1.2))*up;
 float ra=1.05*pow(n2(ca*4.1+vec2(f*.010,3.)),2.0)+.85*pow(n2(ca*8.7+vec2(7.,f*.014)),2.4)+.14*pow(n2(ca*21.+vec2(f*.02,1.)),3.);
 float fl=exp(-pow(r/R,1.45))*(.10+ra*1.75)+exp(-r/R*2.6)*.35;c+=mix(vec3(.03,.42,.42),vec3(.03,.26,.52),n2(ca*1.7+5.)*.8)*fl*.62*(.22+.78*power);c+=vec3(.25,.70,.70)*exp(-r*r/(R*R*.030+1e-6))*.7*(.2+.8*power);
 // plasma column / fluid
 float ed;float k=col(p,ed);vec3 cc=mix(vec3(.26,.86,.66),vec3(.03,.74,.26),smoothstep(.01,.12,d.y)*fluid);
 float core=smoothstep(.95,.05,ed);c=mix(c,c*.35,k*.8);
 float tx=fbm2(vec2(p.x*160.,p.y*60.-t*16.),4);c+=cc*k*(.36+1.0*core*core)*(mix(1.,.35+1.5*tx,fluid*.9))*ga;c+=vec3(1.,.92,.62)*k*pow(core,3.)*.70*(1.-.8*fluid*smoothstep(.02,.12,d.y))*ga;
 c+=vec3(.08,.42,.42)*exp(-abs(d.x)*38.)*smoothstep(0.,.12,d.y)*.30*(1.-fluid*.7)*smoothstep(ftop-.02,ftop+.03,p.y)*ga;
 // hot spot
 c+=vec3(1.,.72,.42)*exp(-r*r*21000.)*7.*power+vec3(1.,.50,.18)*exp(-r*r*3000.)*1.0*power;
 o=vec4(c,1);}""")
        s.gh = e.fs("""uniform vec2 tip,dir;uniform float g,leak1,leak2,leak3,leak4,t;
float disc(vec2 p,vec2 c,float r,float s){return smoothstep(r,r*(1.-s),length(p-c));}
float bar(vec2 p,vec2 a,vec2 b,float w){vec2 d=b-a;float h=clamp(dot(p-a,d)/dot(d,d),0.,1.);return exp(-pow(length(p-a-d*h)/w,2.));}
void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x);vec3 c=vec3(0);vec2 n=vec2(-dir.y,dir.x);
 c+=vec3(.62,.12,.26)*disc(p,tip+dir*.232,.032,.75)*.36;c+=vec3(.6,.16,.26)*disc(p,tip+dir*.214+n*.004,.019,.6)*.20;
 c+=vec3(.95,.045,.07)*disc(p,tip+dir*.288,.021,.8)*.40;c+=vec3(.95,.02,.12)*disc(p,tip+dir*.328,.027,.75)*.44;
 c+=vec3(.75,.05,.20)*disc(p,tip+dir*.316-n*.004,.016,.7)*.2;
 c+=vec3(.12,.11,.09)*disc(p,tip+dir*.155,.030,.5)*.40;c+=vec3(.10,.10,.08)*disc(p,tip+dir*.125,.022,.5)*.35;
 vec2 q=p-tip;float al=dot(q,dir),pe=dot(q,n);c+=vec3(.9,.18,.35)*exp(-pow(al-.045,2.)*900.-pe*pe*26000.)*.35;
 c+=vec3(.25,.35,.5)*exp(-al*14.)*step(0.,al)*exp(-pe*pe*pow(7./(.02+max(al,0.)),2.))*.12; c*=g*.72;
 // light leaks swinging through during the tilt
 {vec2 g0=p-tip;float ga_=atan(g0.y+.012,-g0.x);float tri=smoothstep(-.10,.10,ga_)*smoothstep(.70,.46,ga_)*smoothstep(-.02,.10,-g0.x)*(.75+.5*fbm2(vec2(ga_*7.,t*3.),3));c+=vec3(.03,.46,.32)*tri*leak1*1.35;}
 {vec2 b0=p-vec2(.56,.0);vec2 bd=normalize(vec2(.44,.345));float bp=dot(b0,vec2(-bd.y,bd.x));c+=mix(vec3(.42,.03,.52),vec3(.75,.10,.38),smoothstep(0.,.5,dot(b0,bd)))*exp(-pow(bp/.042,2.))*smoothstep(-.12,.05,dot(b0,bd))*leak4;}
 float mv=fbm2(vec2(p.x*26.,p.y*2.6-t*5.),4);
 c+=vec3(.70,.01,.15)*pow(mv,3.)*7.5*exp(-pow((p.x-.83)/.060,2.))*leak2*smoothstep(.5,-.05,p.y);
 c+=vec3(.34,.02,.36)*pow(fbm2(vec2(p.x*22.+9.,p.y*2.-t*4.),4),3.)*4.5*exp(-pow((p.x-.68)/.09,2.))*leak2;
 c+=vec3(.72,.02,.20)*pow(fbm2(vec2(p.x*30.+4.,p.y*2.-t*4.),4),1.6)*2.6*exp(-pow((p.x-.405-.16*p.y)/.034,2.))*leak3*smoothstep(.42,.02,p.y);
 o=vec4(c,1);}""")
        r = np.random.RandomState(11); n = 520
        s.x = r.rand(n) * 1.1 - .05; s.y = r.rand(n); s.sp = r.uniform(.45, 1.0, n); s.d = r.rand(n) ** 2.2
        s.c = np.where((r.rand(n) < .22)[:, None], [.80, .06, .24], np.where((r.rand(n) < .62)[:, None], [.10, .62, .40], [.30, .62, .62])) * r.uniform(.25, 1, (n, 1))
        # spatter around the column
        m = 900; s.mx = r.randn(m); s.my = r.rand(m); s.ms = r.uniform(.5, 1.6, m); s.mv = r.uniform(.3, 1.2, m)
    def _px(s, x, y): return np.stack([x, .419 - y, np.zeros_like(x)], -1)
    def linear(s, f):
        e = s.e; o = e.fbo(key='s02', dt='f4'); t = f / 24.; tip = np.array(keys(f, *TIP)); tx, ty = float(tip[0]), float(tip[1])
        power = keys(f, (125, 1.), (160, 1.), (170, .95), (174, .66), (177, .50), (182, .28), (186, .12), (188.5, .04), (190, 0.)); haze = keys(f, (125, 1.25), (150, 1.), (164, .55), (172, .22), (177, .03), (181, 0))
        fluid = float(smooth(150, 166, f)); ftop = keys(f, (125, -1.), (172, ty - .01), (174, ty + .015), (177, .325), (180, .375), (183, .425), (184, .5))
        ang = math.radians(keys(f, (140, 62), (146, 40), (150, 32), (154, 13), (158, -2), (164, -9), (170, -10), (174, -7), (178, 1), (182, 5), (186, 15), (190, 22)))
        e.opaque(); s.bg(o, f=float(f), t=t, tip=(tx, ty), power=power, haze=haze, fluid=fluid, ftop=ftop, ga=float(keys(f, (125, 1.0), (165, 1.), (183, .45))))
        e.add(); s.gh(o, tip=(tx, ty), dir=(math.cos(ang), math.sin(ang)), t=t, g=float(keys(f, (138, 0), (145, .45), (156, .8), (170, 1.), (182, 1.), (187, .6), (190, 0))),
            leak4=float(math.exp(-((f - 134) / 2.4) ** 2) * .62), leak1=float(math.exp(-((f - 143) / 1.6) ** 2) * .55), leak2=float(math.exp(-((f - 143) / 2.6) ** 2) * .9 + .25 * math.exp(-((f - 137) / 4.) ** 2)), leak3=float(math.exp(-((f - 150) / 1.7) ** 2) * .8))
        # falling streaks
        vis = float(keys(f, (125, .5), (135, 1.), (160, .85), (170, .35), (175, 0.)))
        if vis > .01:
            tr = keys(f, (120, 0), (140, 1.25), (160, 1.85), (178, 2.25)); sp = keys(f, (120, 1.8), (140, 1.0), (155, .7), (175, .55))
            y = ((s.y + tr * s.sp * 1.3) % 1.0) * .62 - .1; L = (.020 + .045 * s.sp) * sp; sl = -.045
            keep = r0 = (np.arange(len(y)) % 520) < int(80 + 130 * math.exp(-((f - 138) / 9.) ** 2))
            P = np.stack([s._px(s.x + sl * (y - .2) + sl * L * k, y + L * k) for k in (0, .5, 1)], 1)[keep]
            g = e.ribbon(P, s.c[keep], (.0017 + .0060 * s.d ** 3)[keep]); g.draw(*e.flat(), gain=.36 * vis, minpx=2.2); g.free()
        # spatter beads flung from the column
        a = float(keys(f, (136, .9), (150, 1.), (160, .7), (170, .4), (175, .25), (180, 0)))
        lo, hi = max(ty + .035, ftop), max(ty + .035, ftop) + keys(f, (138, .30), (146, .17), (158, .12), (176, .12))
        yy = lo + (hi - lo) * ((s.my + t * s.mv * .8) % 1.); sd = (.0175 + .0035 * np.sin(yy * 190 + s.my * 5)) * (np.interp(yy - ftop, (0, .10), (.12, 1.)) if ftop > ty else 1.)
        xx = tx + np.sign(s.mx) * (sd * (.80 + .30 * np.abs(s.mx) ** 1.5))
        g = e.sprites(s._px(xx, yy), .0011 * s.ms, np.array([.45, .85, .60]) * (.15 + .5 * s.ms[:, None] ** 2)); g.draw(*e.flat(), gain=.50 * a, minpx=2.); g.free()
        return o.t
    def post(s, f): return dict(bloom=.10, streak=.03, sat=1.1, ca=.002, vig=.25)

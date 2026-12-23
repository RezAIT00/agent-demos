"""Opening: projector lens and the fan of light, 2.4-5.8 s (56-140). Cycles projector (src/bl/lens.py); beams, haze and flare in GL."""
from engine import *
import exrio
from wingpose import Pchip
U = 1204.
LC = Pchip([56, 62, 66, 72, 80, 90, 100, 110, 118, 124, 127, 130, 134, 138, 142], np.array([(1108, 316), (1096, 314), (1090, 312), (1078, 310), (1062, 304), (1040, 300), (1020, 297), (998, 292), (984, 288), (974, 286), (970, 303), (967, 373), (964, 664), (962, 1395), (962, 2000)], float))
class Shot:
    def __init__(s, e):
        s.e = e; s.lay = e.fbo(key='s01', dt='f4')
        CONE = """uniform vec2 c;uniform float t,m0,m1,m2,lo,me,cx;const float up=.54;
vec2 pp(){return vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;}
vec2 pol(vec2 p){float dx_=c.x+cx-p.x,yU=c.y-34.-.60*dx_,yL=c.y+46.+tan(-lo)*dx_;float v=(yL-p.y)/max(yL-yU,18.);if(dx_<0.)v=.5+(c.y-p.y)/90.;return vec2(mix(lo,up,v),length(p-c-vec2(cx+40.,0.)));}                       // 0 = straight left, + = up
float cone(vec2 q){float s=.020+.045*smoothstep(0.,900.,q.y);return smoothstep(lo-s,lo+s*1.2,q.x)*smoothstep(up+s,up-s*1.2,q.x)*smoothstep(-22.,14.,c.x+cx-pp().x);}
float rays(vec2 q){float a=q.x,n=n2(vec2(a*6.+2.,t*.22))*.50+n2(vec2(a*17.+8.,t*.34+q.y*.0004))*.36+n2(vec2(a*41.+3.,t*.5+q.y*.0008))*.11+n2(vec2(a*95.,t*.7))*.03;return smoothstep(.27,.86,n);}
vec3 ramp(float n,vec3 a,vec3 b,vec3 c_,vec3 d){return n<.35?mix(a,b,n/.35):(n<.68?mix(b,c_,(n-.35)/.33):mix(c_,d,(n-.68)/.32));}
vec3 pal(float n,float a){float T=smoothstep(.16,.44,a);
 vec3 A=mix(ramp(n,vec3(.07,.01,.10),vec3(.55,.01,.26),vec3(.95,.08,.36),vec3(1.,.62,.62)),ramp(n,vec3(.06,.05,.30),vec3(.26,.10,.72),vec3(.75,.12,.62),vec3(.80,.70,1.)),T);
 A=mix(A,ramp(n,vec3(.0,.10,.30),vec3(.01,.30,.50),vec3(.85,.04,.40),vec3(1.,.50,.70)),me);
 vec3 B=mix(ramp(n,vec3(.10,.008,.13),vec3(.42,.006,.38),vec3(.78,.05,.56),vec3(1.,.58,.80)),ramp(n,vec3(.10,.03,.26),vec3(.30,.10,.62),vec3(.56,.36,.92),vec3(.90,.84,1.)),T);
 vec3 C=mix(ramp(n,vec3(.10,.01,.22),vec3(.30,.05,.34),vec3(.09,.56,.44),vec3(1.,.80,.50)),ramp(n,vec3(.02,.12,.18),vec3(.05,.42,.42),vec3(.86,.26,.30),vec3(.80,.95,.74)),T);return A*m0+B*m1+C*m2;}
"""
        s.fan = e.fs(CONE + """uniform float g,bg,hot;void main(){vec2 p=pp(),q=pol(p);float a=q.x,r=q.y,n=rays(q),cn=cone(q);float wide=exp(-pow(max(abs(a-.13)-.40,0.)/.30,2.))*step(abs(a),1.9);
 n=pow(n,1.25);float I=.20+.95*pow(n,1.4);float fall=mix(exp(-r/520.)*1.25,exp(-r/1100.),bg);vec3 col=pal(n,a)*I*fall*mix(cn,max(cn,wide*(.45*(m1+m2)+.75*m0)),bg);
 col=mix(col,vec3(.04,.46,.32)*fall*1.3,m2*smoothstep(-6.,30.,c.x+cx-p.x)*.62*exp(-pow((a-.155)/.050,2.))*(.35+n));col=mix(col,vec3(.62,.12,.16)*fall*1.2,m2*smoothstep(-6.,30.,c.x+cx-p.x)*.50*exp(-pow((a-.33)/.035,2.))*(.35+n));
 float eU=exp(-pow((a-up+.050)/.046,2.)),eL=exp(-pow((a-lo-.050)/.042,2.));vec3 ve=vec3(.36,.0,.66)*m2+vec3(.44,.0,.42)*m1;col=mix(col,ve*fall*1.05,smoothstep(-6.,30.,c.x+cx-p.x)*clamp((eU+eL)*(.80*m2+.55*m1),0.,.92)*mix(1.,.45,bg*smoothstep(500.,1000.,r)));
 vec3 wt=mix(vec3(1.,.91,.89),vec3(1.,.80,.50),m2*.9);col+=wt*exp(-r/120.)*cn*hot*(.30+.8*n);
 vec2 d=p-c-vec2(cx,2.);float w=mix(34.,56.,smoothstep(-34.,8.,d.x))+30.*smoothstep(-28.,-100.,d.x);float bl=smoothstep(w+12.,w-16.,abs(d.y-4.))*smoothstep(-150.,-10.,d.x)*smoothstep(36.,4.,d.x+.006*d.y*d.y);col+=wt*bl*hot*1.9+vec3(.55,.05,.45)*hot*.34*exp(-pow(length(d*vec2(1.1,.62))/52.,2.));
 o=vec4(col*g,1);}""")
        # the big front glass: a pale disc lit from inside, chromatic rim
        s.disc = e.fs(CONE + """uniform float g,al,dx;uniform vec3 rc;void main(){vec2 p=pp(),q=pol(p);vec2 d=(p-c-vec2(dx,8.))/vec2(93.,115.);float r=length(d);float in_=smoothstep(1.008,.990,r);float cn=cone(q),n=rays(q);
 vec3 k=mix(vec3(.24,.22,.30)*(.6+.7*smoothstep(.9,-.6,d.y)),pal(.60+.4*n,q.x)*.75+vec3(.45,.40,.42),cn*.88);k*=.62+.38*smoothstep(1.,.2,r);
 k=mix(k,rc*(.75+.5*n),smoothstep(.80,.97,r+.10*(d.x-d.y*.4))*smoothstep(-.35,.55,d.x)*.80);k+=rc*exp(-pow((r-.965)/.030,2.))*.55;k=mix(k,vec3(.05,.36,.34),smoothstep(.75,1.,r)*smoothstep(.1,.8,d.y-d.x*.7)*.55*m2)+vec3(.42,.05,.55)*exp(-pow((r-.93)/.04,2.))*smoothstep(.1,-.8,d.x)*.35;
 float aa=in_*al*mix(.62,.97,cn);o=vec4(k*g*in_*al*mix(.7,1.,cn),aa);}""")
        s.haze = e.fs("""uniform vec2 c,e0;uniform float g,t;uniform vec3 c1,c2;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 d=p-e0;float f=.75+.5*fbm2(p/260.+vec2(t*.12,-t*.05),5);vec3 k=c1*exp(-length(d*vec2(1.,.62))/120.)*1.25+c2*exp(-length((p-vec2(e0.x-260.,300.))*vec2(.7,1.))/360.)*.50;k*=smoothstep(560.,330.,p.y)*.75+.25;k+=c1*.35*exp(-pow(length((p-vec2(e0.x+190.,-40.))*vec2(.55,1.))/110.,2.));o=vec4(k*f*g,1);}""")
        s.star = e.fs("""uniform vec2 c;uniform float g,R,t,fld;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 d=p-c;float r=length(d),a=atan(d.y,d.x);vec2 ca=vec2(cos(a),sin(a));
 float s=.55*pow(n2(ca*4.3+vec2(t*.5,3.)),1.6)+.8*pow(n2(ca*10.+vec2(7.,t*.8)),2.2)+.5*pow(n2(ca*23.+vec2(t,1.)),3.);vec3 k=mix(vec3(.0,.80,.60),vec3(.02,.45,.95),n2(ca*1.3+3.)*.62);
 vec3 col=k*(s*2.0+.18)*exp(-pow(r/(R*1.25),1.3));col+=vec3(1.,.95,.92)*(exp(-pow(r/(R*.50),2.2))*2.2+exp(-r/(R*.55))*.35);col+=vec3(1.,.05,.25)*pow(n2(ca*5.+7.),5.)*exp(-pow((r-R*1.5)/(R*.6),2.))*1.6;
 col+=fld*mix(vec3(.0,.42,.44),vec3(.0,.20,.50),smoothstep(100.,900.,r))*(.6+.6*fbm2(p/240.,4));o=vec4(col*g,1);}""")
        s.grade = e.fs(CONE + """uniform sampler2D x_;uniform float g,dx;uniform vec3 k;void main(){vec4 x=texture(x_,uv);vec2 p=pp(),q=pol(p);float cn=cone(q);float L=dot(x.rgb,vec3(.3,.5,.2));L=L/(1.+L*.55);
 float hr=length(p-c-vec2(dx,8.));vec3 dk=max(mix(vec3(L),x.rgb/(1.+L),1.3),0.)*vec3(.70,.92,.96)*.30*mix(.22,1.,smoothstep(196.,214.,hr));vec3 li=pal(.45+.55*rays(q),q.x)*L*(.06+1.5*pow(smoothstep(560.,250.,q.y),2.))*mix(.25,1.,smoothstep(196.,214.,hr));o=vec4(mix(dk,li,cn)*k*g,x.a);}""")
        r = np.random.RandomState(6); s.d = r.rand(900, 5)
    def linear(s, f):
        e = s.e; o = s.lay; K = lambda *k: float(keys(f, *k)); A = lambda *k: tuple(keys(f, *[(q[0], np.array(q[1:])) for q in k])); t = f / 24.; V, P = e.flat(); c = np.array(LC(f)); dy = c[1] - 297; e0 = np.array([K((60, 610), (100, 545), (127, 505), (138, 500)), 175 + dy]); m0, m1, m2 = K((62, 1.), (70, .55), (80, .0)), K((62, .15), (72, .85), (84, 1.), (98, .55), (110, .16), (124, .12)), K((84, 0.), (98, .50), (110, .9), (124, 1.)); on = K((60, 0.), (62, .15), (64, 1.25), (68, 1.1), (76, .95), (124, 1.), (130, 1.05), (136, .5), (139, 0.))
        kw = dict(c=c, t=t, m0=m0, m1=m1, m2=m2, lo=K((62, -.27), (74, -.25), (88, -.135), (130, -.125)), me=K((62, 1.), (67, .85), (72, .12), (76, 0.)), cx=K((62, 0), (72, 2), (90, 30), (118, 26), (138, 26)), dx=K((62, -70), (72, -60), (90, -38), (118, -40), (138, -40))); rc = A((72, .50, .05, .30), (80, .55, .06, .26), (86, .50, .50, .05), (94, .32, .52, .05), (99, .10, .46, .10), (103, .62, .06, .22), (108, .80, .03, .24), (113, .50, .46, .06), (118, .50, .44, .05), (123, .70, .03, .16), (138, .7, .03, .16)); e.opaque(); s.fan(o, g=on * K((62, .40), (66, .34), (72, .36), (90, .30), (127, .30)), bg=1., hot=0., **kw); e.add()
        s.haze(o, c=c, e0=e0, t=t, g=on * K((62, .10), (74, .10), (84, .24), (100, .36), (127, .44)), c1=A((62, .05, .60, .85), (74, .95, .42, .76), (90, .86, .78, 1.), (104, .94, .93, .84), (116, 1., .86, .62), (126, 1., .80, .54)), c2=A((62, .02, .35, .60), (74, .30, .02, .34), (100, .26, .10, .32), (126, .46, .16, .34)))
        x = exrio.frame('lens', f); e.over(); s.grade(o, dict(x_=e.upload(np.nan_to_num(np.clip(x, 0, 40)), 'lens')), g=K((59, 0.), (62, .20), (64, .8), (72, .8), (138, .9)), k=np.array([1.02, 1., 1.]), **kw)
        s.disc(o, g=on * K((62, .5), (72, .55), (84, .72), (127, .80)), al=K((60, 0.), (62, .3), (70, .55), (80, 1.), (138, 1.)), rc=rc, **kw); e.add()
        s.fan(o, g=on * K((62, .40), (72, .42), (80, .46), (100, .46), (127, .46)), bg=0., hot=K((62, 1.6), (72, 1.5), (80, 1.15), (124, 1.1)), **kw)
        s.star(o, c=c, g=K((60, 0.), (62, .5), (63.5, 1.0), (66, .75), (70, .55), (74, .38), (80, .06), (86, 0.)), R=K((61, 60), (63.5, 250), (66, 165), (70, 92), (74, 62), (86, 40)), t=t, fld=K((61, .1), (63.5, .42), (66, .30), (70, .06), (74, 0.)))
        # dust in the light
        d = s.d; x = np.mod(d[:, 0] - t * .012 * (d[:, 3] - .2), 1.); y = np.mod(d[:, 1] + t * .010 * (d[:, 4] - .5), 1.) * .42 + dy / U; px, py = x * U, y * U; a = np.arctan2(-(py - c[1]), -(px - c[0])); inc = np.exp(-(np.maximum(np.abs(a - .13) - .38, 0) / .08) ** 2) * (px < c[0]); I = inc * d[:, 2] ** 6 * .8 * on
        g = e.sprites(world(x, y, .7 + .9 * d[:, 3]), .0007 + .0009 * d[:, 4], np.array([[1., .85, .8]]) * I[:, None]); g.draw(V, P, gain=1., focus=1., ap=.008, minpx=1.6); g.free()
        # little cyan ghost of the lens
        if f < 84: g = e.sprites(world(np.array([(598 - (f - 66) * 1.2) / U]), np.array([(338 - (f - 66) * .3) / U]), np.ones(1)), np.array([.0042]), np.array([[.05, .9, 1.]]) * K((62, 0.), (65, 1.6), (74, .9), (83, 0.))); g.draw(V, P, gain=1., focus=1., ap=.001, minpx=2.); g.free()
        e.opaque(); return o.t
    def post(s, f): return dict(bloom=float(keys(f, (60, .16), (66, .14), (80, .10), (138, .11))), ca=.0024, vig=.32, wide=.5, hot=.08, expo=1., sat=1.22)

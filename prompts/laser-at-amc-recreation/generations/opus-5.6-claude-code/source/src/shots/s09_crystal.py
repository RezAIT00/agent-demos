"""Crystal flower from above, 23.9-26.4 s (572-634): Cycles glass (src/bl/crystal.py) + GL core, radial light, coloured rays, lasers, dust."""
from engine import *
import exrio, tracks
U = 1204.
class Shot:
    def __init__(s, e):
        s.e = e; s.grade = e.fs("uniform sampler2D t;uniform vec2 c0;uniform float r0,g;void main(){vec3 c=texture(t,uv).rgb;vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;float r=length(p-c0)/r0;float L=dot(c,vec3(.3,.5,.2));c*=mix(.42,1.35,smoothstep(.02,.50,L))*mix(.62,1.12,smoothstep(1.1,2.3,r))*mix(.75,1.,smoothstep(3.6,1.4,r));c=max(mix(vec3(L),c,1.10),0.);float lf=smoothstep(-1.2,-2.6,(p.x-c0.x)/r0);float lw=smoothstep(-.5,1.2,(p.y-c0.y)/r0+.45*abs(p.x-c0.x)/r0);c=mix(c,vec3(c.r*.86,c.g*.45,c.b*mix(.34,.78,lw)+c.r*.03),(1.-.6*lf)*smoothstep(.01,.12,c.r)*smoothstep(1.,.4,c.g/(c.r+.01)));c+=vec3(.10,.16,.42)*L*lf*1.3;o=vec4(c*g,1);}")
        s.god = e.fs("""uniform sampler2D t;uniform vec2 c0;uniform float r0,g,len;void main(){vec2 c=vec2(c0.x/1204.,1.-c0.y/1204.*res.x/res.y);vec2 d=uv-c;float j=h21(gl_FragCoord.xy);vec3 a=vec3(0);float w=0.;
 for(int i=0;i<40;i++){float k=(float(i)+j)/40.;vec2 q=c+d*(1.-k*len);vec3 s=texture(t,q).rgb;float m=max(s.r,max(s.g,s.b));float wi=1.-k*.6;vec2 z=(q-c)*vec2(1.,res.y/res.x)*1204./r0;a+=min(s,vec3(6.))*smoothstep(.10,.9,m)*wi*smoothstep(.86,1.05,length(z));w+=wi;}o=vec4(a/w*g,1);}""")
        s.rays = e.fs("""uniform vec2 c0;uniform float r0,t,g,rain,las,edge,edgeh;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 d=p-c0;float r=length(d)/r0,a=atan(-d.y,d.x);vec3 c=vec3(0);
 // fine fibre streaks all round
 float n1=n2(vec2(a*44.,r*.55-t*.7)),n2_=n2(vec2(a*130.+7.,r*.8-t*1.2)),n3_=n2(vec2(a*11.+3.,t*.4));float f=pow(n1,5.)*3.2+pow(n2_,6.)*3.4;float len=mix(.15,.70,pow(n3_,1.8))*(.75+.40*rain);
 float fall=exp(-max(r-1.,0.)/len*1.7);c+=mix(vec3(.62,.008,.12),vec3(.95,.82,1.0),clamp(f*.55*fall*1.6,0.,1.))*f*fall*1.35*smoothstep(3.4,1.8,r);
 c+=vec3(.42,.52,.95)*exp(-max(r-.95,0.)*3.6)*(.42+.5*rain)*(.35+1.5*n1);
 float a1_=n2(vec2(a*2.6+4.,t*.3));c+=mix(vec3(.17,.004,.045),vec3(.11,.006,.12),a1_)*exp(-max(r-1.,0.)*.50)*(.35+.9*n3_+.5*n1)*smoothstep(-1.02,-.55,cos(a)-.25*smoothstep(1.4,3.,r)+.10*sin(a)*r*.0)*edgeh;
 // separate beams
 for(int i=0;i<46;i++){float h=h11(float(i)*3.17+1.),h2=h11(float(i)*7.7+2.),h3=h11(float(i)*5.9+4.);float a0=h*2.*PI+(h2-.5)*.14*t;float da=mod(a-a0+PI,2.*PI)-PI;float w=mix(.0016,.010,h2*h2*h2);float x=da/w;float I=exp(-x*x)*mix(1.4,.45,h2)*exp(-(r-1.)*mix(.35,1.8,h3));
  vec3 k=h3<.30?vec3(1.,.50,.80):h3<.7?vec3(1.,.05,.38):h3<.80?vec3(1.,.95,1.):vec3(.65,.25,1.);c+=k*I*.62*smoothstep(.95,1.1,r);}
 // green fans, upper right
 float ga=exp(-pow((a-.50)/.030,2.))+.7*exp(-pow((a-.20)/.040,2.))*exp(-pow((r-1.55)/.45,2.))+.45*exp(-pow((a+.72)/.035,2.))+.35*exp(-pow((a-1.98)/.02,2.));c+=vec3(.02,.60,.22)*ga*exp(-pow((r-1.9)/1.1,2.))*(.45+.8*n1)*edge*.75;
 float wl=exp(-pow((a-.262)/.0035,2.));c+=vec3(.95,.90,1.05)*wl*.65*smoothstep(1.,1.2,r);
 // rainbow wedges once the light gets hot
 for(int i=0;i<13;i++){float h=h11(float(i)*2.3+11.),h2=h11(float(i)*4.1+3.);float a0=i<5?mix(.55,2.35,float(i)/4.+.08*h):h*2.*PI;float w=i<5?mix(.085,.135,h2):mix(.045,.110,h2);float da=mod(a-a0-.05*sin(t*.8+h*6.)+PI,2.*PI)-PI;float x=da/w;if(abs(x)>1.5)continue;float sp=clamp(x*.5+.5,0.,1.);vec3 k=spectrum(fract(sp*.9+h*.15));k=mix(k,mix(vec3(1.,.42,.03),vec3(.95,.04,.75),h2),.65);if(i<5){vec3 q0=i==0?vec3(.0,.50,1.):i==1?vec3(1.,.30,.0):i==2?vec3(.0,.85,.50):i==3?vec3(1.,.40,.0):vec3(.95,.24,.0);vec3 q1=i==0?vec3(.55,.12,.95):i==1?vec3(.95,.62,.10):i==2?vec3(.75,.55,.05):i==3?vec3(.90,.22,.05):vec3(.85,.60,.08);k=mix(q0,q1,smoothstep(.35,.75,sp+.25*(n2(vec2(a*40.,3.))-.5)))*.9;}float I=smoothstep(1.3,.5,abs(x))*(.5+.8*n2(vec2(a*70.,r*.9-t)));c+=k*I*exp(-pow((r-1.55)/1.05,2.))*rain*.80*smoothstep(1.0,1.45,r);}
 // lasers fanning to the left edge
 for(int i=0;i<18;i++){float h=h11(float(i)*6.1+21.),h2=h11(float(i)*3.3+8.);float a0=PI+mix(-.02,.36,pow(h,.8))+.012*sin(t*2.+h2*6.);float da=mod(a-a0+PI,2.*PI)-PI;float dist=abs(da)*r*r0;float w=mix(.55,1.5,h2*h2);float on=smoothstep(h*.8,h*.8+.2,las);float I=exp(-dist*dist/(w*w))+.10*exp(-dist/(w*4.));vec3 k=h2<.40?vec3(1.,.07,.32):h2<.7?vec3(.75,.05,.75):h2<.88?vec3(1.,.14,.12):vec3(1.,.55,.70);c+=k*I*on*smoothstep(1.,2.2,r)*(.55+.5*h)*1.5;}
 o=vec4(c*g*smoothstep(.80,1.0,r),1);}""")
        s.core = e.fs("""uniform vec2 c0;uniform float r0,t,cool,g;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x)*1204.;vec2 d=(p-c0)/r0;float a=atan(d.y,d.x),r=length(d);
 float s1=n2(vec2(a*13.,t*1.2)),s2=n2(vec2(a*41.+5.,t*2.)),s3=n2(vec2(a*110.,t*3.));float rag=.26*(s1-.45)+.16*(s2-.5)+.07*(s3-.5);float m=smoothstep(1.13+rag,.84+rag*.4,r);                       // light spills over the petals unevenly
 float g1=fbm2(d*7.+3.,5),g2=n2(d*30.),g3=n2(d*74.),g4=fbm2(vec2(a*2.6,r*9.),4);
 vec3 edge=mix(vec3(1.35,1.15,1.0),vec3(.72,1.05,1.60),cool),mid=mix(vec3(1.75,1.32,.82),vec3(1.25,1.55,1.85),cool);vec3 c=mix(mid,edge,smoothstep(.45,1.,r))*(.80+.42*g1);
 // the eye of the flower: gold rings of pollen
 float hr=r*(1.+.75*(g1-.5)+.22*(fbm2(d*17.,4)-.5));float disc=smoothstep(.50,.28,hr);float ring=exp(-pow((hr-.30)/.050,2.))+.75*exp(-pow((hr-.155)/.032,2.)),dip=exp(-pow((hr-.225)/.035,2.));float eye=smoothstep(.075,.035,hr);
 vec3 gold=mix(vec3(.92,.36,.10),vec3(.92,.66,.50),cool*.78);vec3 h=gold*(.55+.85*g2)*(1.+.8*(g3-.5));h=mix(h,mix(vec3(.50,.13,.035),vec3(.74,.48,.40),cool*.75),clamp(ring*(.10+1.5*smoothstep(.35,.75,g1*.6+g2*.4)),0.,1.)*.80);h+=mix(vec3(1.1,.70,.26),vec3(.9,.85,.8),cool)*dip*.45*(.5+g2);h=mix(h,vec3(1.35,1.02,.72),eye*.75);h+=vec3(1.5,1.2,.8)*smoothstep(.80,.92,g3)*(1.-.5*cool);
 c=mix(c,h,disc*(1.-.34*cool));c+=mix(vec3(.9,.45,.12),vec3(.2,.2,.2),cool)*exp(-pow((r-.55)/.16,2.))*pow(g1,2.)*1.2*(1.-cool);
 vec3 sp=vec3(.42,.62,1.05)*exp(-max(r-.95,0.)*2.1)*(.22+1.2*pow(s1,2.)+1.3*pow(s2,3.))*.80*(.4+.6*cool)*smoothstep(.7,1.1,r);o=vec4(c*m*g+sp*g,m);}""")
        s.lay = e.fbo(key='s09', dt='f4'); s.tm = e.fbo(key='s09t', dt='f4'); s.half = e.fbo(e.w // 2, e.h // 2, 4, 'f2', key='s09g')
        r = np.random.RandomState(8); n = 5200; s.da = r.rand(n) * 6.283; s.dr = 1.15 + 3.2 * r.rand(n) ** 1.15; s.dv = r.uniform(.002, .014, n); s.db = np.exp(r.normal(-1.1, 1.05, n)); s.dp = r.rand(n) * 6.28; s.dz = r.uniform(.7, 1.35, n); s.dt = r.uniform(566, 612, n); s.dh = r.rand(n); s.clump = r.rand(n) < .45; ca = r.rand(40) * 6.283; cr = r.uniform(1.8, 3.6, 40); j = r.randint(0, 40, n); s.da = np.where(s.clump, ca[j] + r.normal(0, .06, n), s.da); s.dr = np.where(s.clump, cr[j] + r.normal(0, .16, n), s.dr)
    def linear(s, f):
        e = s.e; o = s.lay; K = lambda *k: float(keys(f, *k)); t = f / 24.; V, P = e.flat(); e.opaque(); x, y, r0 = tracks.core(f); c0 = np.array([x, y]); x_ = exrio.frame('crystal', f)
        T = e.upload(np.nan_to_num(np.clip(x_, 0, 60)), 'crys'); rain = K((572, 0), (596, .05), (606, .45), (616, .85), (634, 1.25)); cool = K((572, .0), (584, .35), (594, .75), (606, 1.), (622, 1.), (634, .62))
        s.grade(s.tm, dict(t=T), c0=c0, r0=r0, g=K((572, 1.4), (577, .66), (600, .58), (614, .50), (634, .42))); s.god(s.half, dict(t=s.tm.t), c0=c0, r0=r0, g=1., len=.38); e.copy(o, dict(t=s.tm.t), g=(1., 1., 1.)); e.add(); e.copy(o, dict(t=s.half.t), g=tuple(np.array([1.0, .9, 1.1]) * K((572, .9), (578, .10), (604, .15), (634, .24))))
        s.rays(o, c0=c0, r0=r0, t=t, g=K((572, 1.1), (577, .52), (600, .62), (634, .80)), rain=rain, las=K((574, .05), (584, .25), (592, .5), (606, .85), (620, 1.)), edge=K((572, 1.), (604, 1.), (614, .35), (634, .5)), edgeh=K((572, .8), (590, 1.), (634, 1.5)))
        # dust and glints
        ag = f - s.dt; r_ = s.dr + s.dv * np.clip(ag, 0, 99); q = c0 + (np.stack([np.cos(s.da), -np.sin(s.da)], 1) * (r_ * 115)[:, None]); tw = np.clip(np.sin(t * (3 + 9 * s.dh) + s.dp), 0, 1) ** 3 * 1.6 + .25; I = s.db * tw * smooth(0, 8, ag); le = np.cos(s.da) < -.5; pal = np.where(s.dh[:, None] < .5, [[1.1, .62, .85]], np.where(s.dh[:, None] < .8, [[1.1, .95, 1.05]], [[1.1, .25, .45]])); pal = np.where((le & (s.dh > .35))[:, None], [[.35, .60, 1.25]], pal)
        g = e.sprites(world(q[:, 0] / U, q[:, 1] / U, s.dz), .0008 + .0009 * s.dh ** 3, pal * I[:, None]); g.draw(V, P, gain=1.7, focus=1., ap=.0055, minpx=1.7); g.free()
        e.over(); s.core(o, c0=c0, r0=r0, t=t, cool=cool, g=K((572, 1.6), (578, 1.), (604, .92), (634, 1.0))); e.opaque(); return o.t
    def post(s, f): return dict(bloom=float(keys(f, (572, .4), (578, .15), (604, .20), (634, .22))), ca=.0026, vig=.30, wide=.58, hot=.10, expo=1., tint=(1., .96, 1.02))

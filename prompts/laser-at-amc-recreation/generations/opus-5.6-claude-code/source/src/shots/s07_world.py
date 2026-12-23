"""The light world, 14.3-19.7 s (343-475+): river of light over castle, car, winged creatures, gondola in rings, rider on a looping ring, graveyard, butterfly.
Units: u = 1/1204 of the frame width, y down (measured from the reference); every object follows its own screen track."""
from engine import *
from s05_green import h01
import models as md, wingart as wa, wingpose as wp, cv2
U = 1204.; KF = np.array([343, 362, 380, 405, 430, 465, 505.])
NA = None
RIV = [  # knots x: (outer xy, inner xy) per key
 [(420,505,400,450),(-50,480,130,425),(-10,330,112,330),(26,180,160,190),(105,75,185,118),(295,28,335,110),(600,58,600,140),(822,143,822,163),(940,196,940,204),(1060,242,1060,248),(1140,232,1140,264),(1240,222,1240,284),(1400,235,1400,310),(1700,260,1700,340)],
 [(400,540,430,480),(-80,520,120,480),(-70,330,42,320),(-22,170,62,180),(58,75,90,118),(230,27,240,108),(480,68,480,145),(680,150,680,172),(800,204,800,212),(935,252,935,260),(1040,257,1040,290),(1204,262,1204,325),(1380,290,1380,350),(1650,320,1650,370)],
 [(300,550,330,470),(-200,530,0,440),(-200,330,-110,310),(-160,170,-80,180),(-90,70,-60,120),(90,20,80,100),(360,78,360,147),(590,158,590,186),(740,226,740,234),(885,300,885,310),(990,298,990,342),(1204,290,1204,365),(1400,320,1400,385),(1600,350,1600,400)],
 [(170,560,200,460),(-330,530,-130,420),(-350,330,-260,300),(-330,170,-240,170),(-250,60,-220,110),(-20,18,-30,90),(210,53,210,132),(425,140,425,180),(610,250,610,260),(745,320,745,332),(870,324,870,364),(1080,326,1080,397),(1400,365,1400,425),(1560,390,1560,425)],
 [(40,560,70,480),(-450,530,-250,420),(-500,330,-420,300),(-480,150,-400,150),(-420,30,-400,90),(-180,0,-190,70),(90,46,90,122),(265,128,265,174),(480,258,480,268),(610,325,610,338),(740,331,740,378),(980,362,980,432),(1290,415,1290,445),(1480,420,1480,445)],
 [(-200,560,-170,480),(-650,530,-450,420),(-760,330,-680,300),(-740,120,-660,120),(-650,0,-630,50),(-420,-60,-430,20),(-130,5,-130,90),(50,90,50,140),(240,200,240,216),(410,305,410,318),(600,350,600,395),(850,372,850,432),(1060,425,1060,437),(1300,425,1300,445)],
 [(-500,560,-470,480),(-950,530,-750,420),(-1060,330,-980,300),(-1040,100,-960,100),(-950,-40,-930,10),(-720,-100,-730,-20),(-400,-60,-400,30),(-210,30,-210,90),(-20,130,-20,150),(170,260,170,276),(370,330,370,390),(640,380,640,440),(860,440,860,452),(1100,440,1100,462)]]
CROSS = [[(1040,180),(1075,225),(1130,275),(1200,325),(1320,420),(1450,520),(1600,640)],[(905,150),(935,195),(985,245),(1050,300),(1160,385),(1290,510),(1420,640)],[(832,55),(792,140),(820,205),(890,275),(985,360),(1110,480),(1250,620)],[(800,-10),(690,65),(668,130),(745,290),(840,375),(920,450),(990,525)],[(735,0),(590,90),(548,165),(625,310),(690,385),(745,450),(800,520)],[(500,0),(400,90),(385,150),(430,250),(500,360),(575,445),(640,520)],[(260,-10),(170,80),(150,150),(195,250),(270,360),(350,450),(420,530)]]
LOOP = [[(1300,-80),(1290,-20),(1200,15),(1120,20),(1050,-10),(1040,-60),(1100,-110)]]*3+[[(1140,-60),(1115,5),(1060,45),(960,60),(860,52),(790,30),(770,-20)],[(1030,-60),(1005,10),(950,58),(860,78),(770,80),(695,72),(660,40)],[(880,-60),(858,5),(800,58),(710,84),(630,86),(584,60),(590,10)],[(660,-60),(640,5),(590,58),(500,86),(410,88),(360,60),(370,10)]]
TAIL = [[(1120,560),(1230,480),(1330,440),(1300,390),(1180,350),(1050,315)],[(1000,570),(1110,520),(1170,470),(1140,430),(1060,385),(930,350)],[(860,560),(1000,512),(1062,480),(1040,440),(955,392),(850,360)],[(760,570),(900,530),(925,500),(890,455),(815,400),(710,362)],[(640,570),(760,540),(800,505),(765,455),(680,400),(575,362)],[(470,570),(560,540),(610,505),(580,450),(500,395),(400,352)],[(240,570),(330,540),(380,505),(350,450),(270,395),(170,352)]]
def trk(f, *kv): return np.array(keys(f, *[(a, b) for a, *b in kv]))
RINGC = ((343,935,393,218,93),(362,825,412,215,92),(380,722,424,213,88),(405,590,433,207,90),(430,455,428,210,82),(465,280,423,213,88),(505,55,418,215,90))
class Shot:
    def __init__(s, e):
        s.e = e; H = md.Human(); r = np.random.RandomState(12); s.r = r
        rider = md.rider(H); rider.merge(md.robe(), md.TRS((0, 0, 0)), 20)
        hd = md.hand(H)
        graves = md.M(); graves.merge(md.mound(3), md.TRS((0, 0, 0)), 0); graves.merge(md.grave(), md.TRS((-1.15, -.35, .22), (0, .05, .35), 1.05), 10); graves.merge(md.grave(), md.TRS((1.25, .1, .33), (0, -.1, -.2), .8), 20); graves.merge(md.grave(), md.TRS((.75, .75, .30), (0, .12, .1), .6), 30)
        s.ob = {k: s.mesh(m) for k, m in dict(castle=md.castle(), car=md.car(), gond=md.gondola(H), rider=rider, dr0=md.dragon(.0), dr1=md.dragon(.55), dr2=md.dragon(1.0), dr3=md.dragon(-.45), hand=hd, graves=graves).items()}
        s.gp = e.ctx.program(vertex_shader="""#version 430
in vec3 p,n;in float i;uniform mat4 M;uniform mat3 R;uniform float layer,zs;out vec3 N,O;flat out float I;out float Z;
void main(){vec4 q=M*vec4(p,1);Z=q.z;N=R*n;I=i;O=p;gl_Position=vec4(q.xy,(layer+clamp(q.z*zs,-.45,.45))/16.*q.w,q.w);}""", fragment_shader="""#version 430
in vec3 N,O;flat in float I;in float Z;layout(location=0)out vec4 a;layout(location=1)out vec4 b;layout(location=2)out vec4 c;uniform float oid,peel;uniform sampler2D dz;
void main(){if(peel>.5){float d=texelFetch(dz,ivec2(gl_FragCoord.xy),0).r;if(gl_FragCoord.z<=d+2e-5)discard;}a=vec4(normalize(N)*(gl_FrontFacing?1.:-1.),I+1.+oid*64.);b=vec4(Z,oid,gl_FragCoord.z,1);c=vec4(O,1);}""")
        s.gb = []
        for k in range(2):
            t = [e.tex(c=4, dt='f4'), e.tex(c=4, dt='f4'), e.tex(c=4, dt='f2')]; d = e.ctx.depth_texture((e.w, e.h)); d.compare_func = ''; d.filter = (moderngl.NEAREST,) * 2
            for q in t: q.filter = (moderngl.NEAREST,) * 2
            s.gb.append((e.ctx.framebuffer(t, d), t, d))
        s.edge = e.fs("""uniform sampler2D A,B,C;uniform float t,wpx,k,back;uniform vec4 gain[16];uniform vec4 lit[16];
vec3 ramp(float x,float gr){vec3 a=vec3(.012,.05,.62),b=mix(vec3(.03,.40,1.),vec3(.03,.66,.60),gr),c=mix(vec3(.18,.95,.90),vec3(.20,1.,.48),gr);return x*mix(mix(a,b,smoothstep(.05,.45,x)),c,smoothstep(.35,1.1,x));}
void main(){vec2 u0=uv;vec4 bb=texture(B,uv);float wob=lit[int(bb.y+.5)].w;vec2 np=gl_FragCoord.xy/res.x*2560.;u0+=(vec2(n2(np*.045+t*3.),n2(np*.045+40.-t*3.))-.5+.5*(vec2(n2(np*.15+t*5.),n2(np*.15+70.))-.5))*wob/res;
 vec4 b0=texture(B,u0),a0=texture(A,u0),b1,b2;float eg=0.,sil=0.,soft=0.,oid=b0.y;vec2 D[4]=vec2[4](vec2(1,0),vec2(0,1),vec2(.71,.71),vec2(.71,-.71));
 for(int w=0;w<2;w++)for(int i=0;i<4;i++){vec2 d=D[i]*wpx*(w==0?1.:3.2)/res;b1=texture(B,u0+d);b2=texture(B,u0-d);vec4 a1=texture(A,u0+d),a2=texture(A,u0-d);if(a0.w>0.||a1.w>0.||a2.w>0.){
  float dn=max(1.-dot(a0.xyz,a1.xyz),1.-dot(a0.xyz,a2.xyz));float id=float(a1.w!=a0.w||a2.w!=a0.w);float s=float(b1.w!=b2.w||b1.w!=b0.w||b1.y!=b2.y);
  float zz=abs(b1.x+b2.x-2.*b0.x);float g=max(smoothstep(.06,.9,dn),max(id*.5,smoothstep(.02,.14,zz)*.9));
  if(w==0){eg=max(eg,g);sil=max(sil,s);}else soft=max(soft,max(g,s)*.5);if(oid<.5)oid=max(b1.y,b2.y);}}
 if(oid<.5){o=vec4(0);return;}int q=int(oid+.5);vec4 g=gain[q];vec4 lt=lit[q];vec3 O=texture(C,u0).xyz;vec3 n=a0.xyz;float in_=step(.5,a0.w);
 float fr=pow(clamp(1.-abs(n.z),0.,1.),1.4)*in_;float I=mod(a0.w-1.,64.);
 float cl=fbm3(O*lt.z+vec3(t*.35,0,-t*.6),4);float fl=smoothstep(.28,.72,cl);float sp=smoothstep(.60,.92,n3(O*lt.z*7.+vec3(t*2.,0,t)));
 float key=.25+.75*smoothstep(-.25,.95,dot(n,normalize(vec3(.55,.62,.45))));                       // light mostly from upper right
 float x=(eg*.78+sil*.62+soft*.30)*(.16+1.05*fl*key)*(1.+1.6*sp)*g.y;                             // line light, uneven
 x+=in_*g.x*(.03+.34*fr*(.3+fl)+.16*fl*fl*key);float near_=0.;
 if(g.w>.5&&g.w<1.5){vec3 v=O-vec3(.85,1.0,.35);near_=exp(-dot(v,v)*.42);x*=.55+1.5*near_;x+=in_*near_*(.22+.5*fl);}
 vec3 c=ramp(x,g.z);
 if(g.w>.5&&g.w<1.5){float roof=step(1.5,I)*step(I,2.5)+(step(8.5,I)*step(I,9.5)+step(10.5,I)*step(I,13.5))*.35;c+=vec3(1.1,.36,.24)*roof*(pow(max(n.x*.85+n.y*.25,0.),4.)*.45+(eg+sil)*max(n.x,0.)*.9)*in_*(.3+fl);
   c+=vec3(.5,.24,.14)*step(5.5,I)*step(I,6.5)*in_*.14*fl*(1.-back);vec3 v=O-vec3(.60,1.05,.42);c+=vec3(1.6,.62,.25)*exp(-dot(v,v)*11.)*1.1*in_*(1.-back);}
 if(g.w>1.5&&g.w<2.5){float gl=step(4.5,I)*step(I,5.5);c+=vec3(.05,.55,.75)*gl*(.12+.9*fr+.5*fl*key);c+=vec3(.012,.02,.55)*(1.-gl)*in_*(.30+.5*key);c+=vec3(.10,.95,.72)*(1.-gl)*in_*smoothstep(.25,.95,n.y*.8+n.z*.35)*(.5+.6*fl);c+=vec3(.6,1.,1.)*step(8.5,I)*in_*1.5;}
 if(g.w>2.5&&I<1.5&&I>.5){float st=pow(.5+.5*sin(O.y*40.+O.z*46.+fbm2(O.xy*vec2(2.,4.),4)*22.),7.);c+=ramp(st*(.15+fl),1.)*in_*.75;}
 if(q==4||q==8||q==1){float ky=q==1?.45:1.;c+=vec3(.010,.030,.40)*in_*ky*(.10+.55*(1.-key)+.3*fl)*(1.-back);c+=vec3(.10,.75,.62)*in_*ky*fl*fl*key*key*.55*(1.-back);}c+=ramp(1.,g.z)*lt.y*exp(-dot(O-vec3(0,0,lt.x),O-vec3(0,0,lt.x))*7.)*in_;
 float al=max(in_*(g.w>1.5&&g.w<2.5?.92:.66),sil*.5)*(1.-back);o=vec4(c*k*mix(1.,g.w>1.5&&g.w<2.5?.05:.40,back),al*min(k,1.));}""")
        s.bgp = e.fs("""uniform float t,pan,f;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x);vec3 c=vec3(.0004,.0008,.0022)+vec3(.0008,.0048,.0125)*exp(-length((p-vec2(.16+pan*.15,.20))*vec2(1.1,1.7))*2.6);
 float n=fbm2(p*vec2(3.,4.)+vec2(pan*.3,t*.02),5);c+=vec3(.0002,.0040,.0072)*smoothstep(.35,.85,n)*exp(-length((p-vec2(.25,.16))*vec2(1.,1.6))*2.);c+=vec3(.0,.0018,.0026)*smoothstep(.4,.9,fbm2(p*5.+vec2(pan*.6,3.),4))*.8;
 vec2 g=(p+vec2(pan*.12,0))*95.;vec2 i=floor(g);vec2 h=h22(i);float d=length(fract(g)-.2-.6*h);float s=step(.93,h21(i+7.))*exp(-d*d*130.)*pow(h.x,3.);c+=vec3(.06,.18,.26)*s;
 g=(p+vec2(pan*.35,0))*38.;i=floor(g);h=h22(i+31.);d=length(fract(g)-.2-.6*h);c+=vec3(.02,.08,.11)*step(.90,h21(i+3.))*exp(-d*d*150.)*h.y;o=vec4(c,1);}""")
        s.glow = e.fs("""uniform vec4 L[24];uniform vec4 C[24];uniform int n;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x);vec3 c=vec3(0);
 for(int i=0;i<n;i++){vec2 d=p-L[i].xy;float r=length(d)/L[i].z;float ty=L[i].w;float a;
  if(ty<.5)a=exp(-r*r)+.18/(1.+r*r*6.)*exp(-r*.6);else if(ty<1.5){a=exp(-abs(d.y)/(L[i].z*.018))*exp(-abs(d.x)/L[i].z);}
  else if(ty<2.5){float an=atan(d.y,d.x)+1.;a=exp(-abs(r-1.)*9.)*(.25+.75*pow(.5+.5*cos(an*2.),3.));}
  else{float dn=max(d.y,0.);a=exp(-pow(d.x-.10*dn,2.)/pow(.006+.30*dn,2.))*exp(-dn/L[i].z)*step(0.,d.y+.004);}
  c+=C[i].rgb*a*C[i].a;}o=vec4(c,1);}""")
        s.cloud = e.fs("""uniform float t;uniform vec4 Q[8];uniform vec4 K[8];void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x);vec3 c=vec3(0);float al=0.;
 for(int i=0;i<8;i++){if(K[i].w<=0.)continue;vec2 d=(p-Q[i].xy)/Q[i].zw;if(dot(d,d)>4.)continue;vec2 w=d*K[i].z;w+=1.3*(vec2(fbm2(w*1.4+t*.12+float(i)*9.,4),fbm2(w*1.4+20.-t*.1,4))-.5);
  float n=fbm2(w*2.2+float(i)*17.,6);float b=n-.30-.42*dot(d,d);
  if(K[i].x<.5){float m=smoothstep(.0,.05,b);float rim=exp(-abs(b-.03)*34.);float in2=pow(1.-abs(fbm2(w*4.+3.,5)*2.-1.),5.);vec3 q=vec3(.03,.36,.34)*m*(.12+.7*in2)+vec3(.14,.85,.60)*rim*.55*step(0.,b);c+=q*K[i].w;al=max(al,m*.6*min(K[i].w,1.));}
  else{float m=smoothstep(.0,.35,b);float f=pow(1.-abs(fbm2(w*3.+5.,5)*2.-1.),6.);c+=(vec3(.006,.05,.13)*m+vec3(.02,.22,.36)*f*m)*K[i].w;}}o=vec4(c,al);}""")
        s.cmp = e.fs("uniform sampler2D t;uniform float g,a;void main(){vec4 c=texture(t,uv);o=vec4(c.rgb*g,c.a*a);}")
        s.blur = e.fs("""uniform sampler2D t;uniform float r;void main(){vec4 a=vec4(0);float w=0.;float j=h21(gl_FragCoord.xy)*6.28;for(int i=0;i<48;i++){float q=sqrt((float(i)+.5)/48.);float an=float(i)*2.39996+j;a+=texture(t,uv+vec2(cos(an),sin(an)*res.x/res.y)*q*r);w+=1.;}o=a/w;o.a=clamp(o.a,0.,1.);}""")
        s.initfly(); s.sub = e.fbo(c=4, dt='f4', key='s07sub'); s.flyf = e.fbo(c=4, dt='f2', key='s07fly'); s.flyb = e.fbo(c=4, dt='f2', key='s07flyb')
        k = 30; s.sj = np.clip(np.linspace(0, 1, k) + r.uniform(-.018, .018, k), 0, 1); s.sw = r.uniform(.45, 1.25, k); s.sf = r.uniform(1, 4, (k, 2)); s.sp = r.rand(k, 2) * 6.28
    def mesh(s, m):
        T, N, I = m.arr(); c = (T.reshape(-1, 3).min(0) + T.reshape(-1, 3).max(0)) / 2; A = np.concatenate([T.reshape(-1, 3), N.reshape(-1, 3), np.repeat(I, 3)[:, None]], 1).astype('f4'); return s.e.ctx.buffer(A.tobytes()), c, len(A)
    def put(s, o, xy, scale, rot, oid, layer, piv=None, jit=(0, 0), persp_=.045, roll=0.):
        """draw object with pivot at screen xy (u units), scale u per model unit, rot=(az,el) degrees"""
        b, c, n = s.ob[o]; c = np.array(c if piv is None else piv, float); a, e_ = math.radians(rot[0]), math.radians(rot[1]); ro = math.radians(roll)
        R = np.array([[math.cos(a), math.sin(a), 0], [-math.sin(a) * math.sin(e_), math.cos(a) * math.sin(e_), math.cos(e_)], [math.sin(a) * math.cos(e_), -math.cos(a) * math.cos(e_), math.sin(e_)]]); R = np.array([[math.cos(ro), -math.sin(ro), 0], [math.sin(ro), math.cos(ro), 0], [0, 0, 1]]) @ R
        k = 2 * scale / U; e = s.e; M = np.eye(4); M[:3, :3] = R; M[:3, 3] = -R @ c; X = np.zeros((4, 4)); X[0, 0] = k; X[1, 1] = k * e.asp; X[2, 2] = 1.; X[3, 2] = -persp_; X[3, 3] = 1.
        nx, ny = xy[0] / U * 2 - 1 + jit[0], 1 - xy[1] / U * YS * 2 * e.asp + jit[1]; X[0] += nx * X[3]; X[1] += ny * X[3]
        if not hasattr(s, 'va'): s.va = {}
        if o not in s.va: s.va[o] = e.ctx.vertex_array(s.gp, [(b, '3f 3f 1f', 'p', 'n', 'i')])
        s.calls.append((o, X @ M, R, oid, layer))
    def flush(s, peel):
        e = s.e; f, t, d = s.gb[peel]; f.use(); e.ctx.viewport = (0, 0, e.w, e.h); f.clear(0, 0, 0, 0, depth=1.); e.opaque(); e.ctx.enable(moderngl.DEPTH_TEST)
        if peel: s.gb[0][2].use(5); s.gp['dz'].value = 5
        for o, M, R, oid, layer in s.calls: e.setu(s.gp, M=M, R=R, oid=float(oid), layer=float(layer), zs=-.06, peel=float(peel)); s.va[o].render(moderngl.TRIANGLES)
        e.ctx.disable(moderngl.DEPTH_TEST)
    # ---- butterfly
    def initfly(s):
        e = s.e; w = wa.make(); s.wt = {}
        for k, m in w.items():
            c = wa.cells(m); X = np.stack([m['cov'], m['vein'], np.clip(m['dist'] / .12, 0, 1), np.clip(c / .06, 0, 1)], -1)
            s.wt[k] = e.tex(X.shape[1], X.shape[0], 4, 'f2', X[::-1].astype('f2').tobytes(), mip=True)
        n = 26; g = np.linspace(0, 1, n); A = []
        for i in range(n - 1):
            for j in range(n - 1):
                for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j), (i + 1, j + 1), (i, j + 1)): A.append((g[a], g[b]))
        s.fb = e.ctx.buffer(np.array(A, 'f4').tobytes()); s.fp = e.ctx.program(vertex_shader="""#version 430
in vec2 g;uniform mat4 M;uniform float ang,side,bend,sweep,hind,aff;uniform mat3 AF;out vec2 T;out vec3 N;
void main(){vec2 px=g*vec2(1560.,2000.);T=g;vec2 w=vec2(px.x-40.,px.y-1000.)/1440.;float cs=cos(sweep),sn=sin(sweep);w=mat2(cs,sn,-sn,cs)*w;
 float r=max(w.x,0.);float a=ang+bend*r*r+hind;vec3 p=vec3(w.y,side*(cos(a)*w.x),sin(a)*w.x+.02*sin(w.y*9.)*r);N=normalize(vec3(0.,-side*sin(a),cos(a)));if(aff>.5){vec2 q=vec2(px.x-40.,px.y-1000.)/1440.;float R=length(q);p=AF*vec3(q,.055*sin(R*2.6)+.012*sin(atan(q.y,q.x+.05)*22.)*min(R*1.4,1.)+hind*.2);N=vec3(0,0,1);}gl_Position=M*vec4(p,1);}""", fragment_shader=GLSL + """
in vec2 T;in vec3 N;out vec4 o;uniform sampler2D W;uniform float gain,t,hind,aw,warm;
float ln(float x,float c,float w){float a=fwidth(x)*.75;return smoothstep(w+a,w*.35,abs(x-c))*min(1.,w/(a+1e-5)*1.6);}
void main(){vec4 w=texture(W,T);if(w.x<.02)discard;float H=step(hind,-.001);vec2 q=(T*vec2(1560.,2000.)-vec2(40.,1000.))/1440.;float r=length(q),an=atan(q.y,q.x+.10);float D=w.z*.12,C=w.w*.06;
 const vec3 DEEP=vec3(.010,.050,.150),TEAL=vec3(.050,.36,.42),GRN=vec3(.075,.62,.27),ICE=vec3(.22,.95,.82);
 vec2 qw=q+(vec2(n2(q*6.),n2(q*6.+31.))-.5)*.05;float aw_=atan(qw.y,qw.x+.10);
 float s1=n2(vec2(aw_*36.,r*2.2+3.)),s2=n2(vec2(aw_*15.+5.,r*2.4+2.)),s3=n2(vec2(aw_*84.,r*5.));float mot=n2(q*8.+3.)*.55+n2(q*21.+7.)*.45;float sc=.25+1.5*pow(n2(vec2(q.x*70.+n2(q*30.)*2.,q.y*240.)),1.5);
 float br=.40+1.0*n2(q*5.+t*.12);float fan=(.10+1.9*pow(smoothstep(.22,.85,s1),1.6))*(.45+1.0*s3);float pat=smoothstep(.36,.62,n2(vec2(aw_*8.,r*7.)+n2(q*9.)*1.6+11.)*.6+mot*.4);
 float ov=smoothstep(.42,.56,n2(vec2(aw_*10.5+2.,r*5.5+n2(q*12.)*.6)))*smoothstep(.16,.26,r);
 // forewing: fan of light at the root, dark lozenges, a ragged green band, clear tip with bright veins
 float R=r+(mot-.5)*.16;float root=smoothstep(.66,.30,R),band=smoothstep(.44,.54,R)*smoothstep(.82,.70,R),tip=smoothstep(.68,.80,R);
 vec3 cf=DEEP*(.5+.6*mot)+root*(TEAL*.25+ICE*fan*.60)*(.18+1.0*pat);cf=mix(cf,DEEP*1.6,ov*smoothstep(.66,.54,r)*.9);cf+=band*pat*(GRN*(.05+1.35*sc*mot)+ICE*.14*fan);cf=mix(cf,DEEP*.9,tip*.85)+tip*(ICE*.34*pow(smoothstep(.30,.85,s2),3.)+vec3(.03,.10,.42)*.22*s1);
 // hindwing: streaked and mottled all over, greener towards the edge
 float edge=smoothstep(.40,.62,R);vec3 ch=DEEP*(.5+.6*mot)+(TEAL*.35+ICE*fan*mix(.52,.24,edge))*(.12+1.05*pat)+edge*GRN*pat*(.05+1.2*sc*mot);ch=mix(ch,DEEP*1.5,ov*smoothstep(.74,.58,r)*.8);
 vec3 c=mix(cf,ch,H);float am=mix(.38,.80,pat*(1.-.6*ov));
 float cr=warm*smoothstep(.35,.62,n2(vec2(aw_*7.+9.,r*2.))+.25*(s1-.5)),pk=warm*smoothstep(.56,.72,n2(q*4.6+17.))*smoothstep(.2,.4,r);float Y=dot(c,vec3(.25,.6,.15));c=mix(c,Y*vec3(1.55,1.02,.74)*1.25,cr*.55);c=mix(c,Y*vec3(2.0,.35,.78)*1.2,pk*.70);
 // lines: double rim, veins, scalloped nests in the tip
 float rim=ln(D,.005,.0042)*1.15+ln(D,.021,.0032)*.60*br+ln(D,.036,.0026)*.32*br;float nest=(ln(C,.010,.0030)+.5*ln(C,.021,.0026))*(.10+.80*tip)*br*step(.02,D);float v=smoothstep(.2,.9,w.y)*(.40+.6*smoothstep(.8,.1,r))*br;
 c*=mix(.22,1.,smoothstep(.015,.13,r));float L=rim+nest*.55+v*.50;vec3 lc=mix(ICE,vec3(1.,.74,.62),warm*.6);c+=lc*L*.62;
 float al=clamp(aw*(am+.4*max(rim,v)+.25*root+.2*band-.25*tip*(1.-H)),0.,.92);o=vec4(c*gain*w.x,w.x*al);}"""); s.fva = e.ctx.vertex_array(s.fp, [(s.fb, '2f', 'g')])
        # body: head, thorax, abdomen, legs, antennae
        m = md.M(); m.ball((.0, 0, 0), .055, 18, 1, (1.7, 1, 1.05)); m.ball((.125, 0, .012), .036, 14, 2, (1.1, 1.05, 1)); k = np.linspace(0, 1, 12); m.tube(np.c_[-.06 - .34 * k, 0 * k, -.01 - .05 * k ** 2], .040 * np.sin(np.pi * np.clip(.16 + k * .82, 0, 1)) ** .6, 12, 3)
        for d in (-1, 1):
            m.tube(np.c_[.15 + .30 * k, d * (.02 + .13 * k), .03 + .13 * k ** .8], .0045, 5, 4); m.ball((.45, d * .15, .16), .011, 8, 4, (1.8, 1, 1)); m.ball((.142, d * .028, .018), .020, 10, 5)
            for j, x in enumerate((.05, .0, -.05)): m.tube([(x, d * .03, -.04), (x + .05 - .05 * j, d * .11, -.09), (x + .07 - .08 * j, d * .13, -.20)], .006, 5, 6)
        s.ob['body'] = s.mesh(m)
    def flymat(s, xy, scale, R, persp_=.25):
        e = s.e; k = 2 * scale / U; M = np.eye(4); M[:3, :3] = R; X = np.zeros((4, 4)); X[0, 0] = k; X[1, 1] = k * e.asp; X[2, 2] = -.1; X[3, 2] = -persp_; X[3, 3] = 1.; nx, ny = xy[0] / U * 2 - 1, 1 - xy[1] / U * YS * 2 * e.asp; X[0] += nx * X[3]; X[1] += ny * X[3]; return X @ M
    def fly(s, f, gain=1.):
        """butterfly state at (fractional) frame f: body position, scale, axes, wing angle"""
        h, A0, A1 = wp.pose(f); sc = float(keys(f, (374, 105), (396, 135), (416, 200), (440, 265), (465, 290)))
        dw = np.clip(-(A0 @ wp.AP)[1] / 160., 0, 1); hd = np.array([.86, float(keys(f, (374, .30), (424, .42), (444, .34), (465, .12))), .25]); hd /= np.linalg.norm(hd); up = np.array([-.35, .9, .25]); up -= hd * up.dot(hd); up /= np.linalg.norm(up)
        return tuple(h), sc, np.stack([hd, np.cross(up, hd), up], 1), 1.
    def drawfly(s, f, t):
        e = s.e
        h, Wm = wp.wings(f); M = s.flymat(h, 1., np.eye(3), persp_=.0); M[2] *= .002; s.flyf.use(); e.ctx.viewport = (0, 0, e.w, e.h); G = float(keys(f, (384, .62), (440, .72), (456, .80), (462, .85), (468, 1.5), (480, 1.5), (490, 1.15), (500, 1.0))); wm = float(keys(f, (486, 0.), (494, .45), (502, .85), (508, 1.)))
        for i, (k, g_, a_) in ((3, ('hind', .55, .7)), (2, ('fore', .55, .7)), (1, ('hind', 1., 1.)), (0, ('fore', 1., 1.))):
            A3 = np.zeros((3, 3)); A3[:2, :2] = Wm[i]; A3[2, 2] = 1.; s.wt[k].use(0); e.over(); e.setu(s.fp, M=M, AF=A3, aff=1., hind=0. if k == 'fore' else -.02, gain=g_ * G, aw=a_, t=t, warm=wm); s.fva.render(moderngl.TRIANGLES)
        e.opaque(); return h, 290., None
    # ----
    def river(s, f, t):
        N = 420; k = np.linspace(0, 1, N); A = np.array([[(o[0], o[1], o[2], o[3]) for o in K] for K in RIV], float); q = keys(f, *[(KF[i], A[i]) for i in range(len(KF))]); dv = (q[-1] - q[-2]).reshape(2, 2).mean(0); q = np.r_[q, [q[-1] + np.tile(dv / max(dv[0], 1.) * max(1360. - q[-1][[0, 2]].min(), 60.), 2)]]      # always runs out of the frame on the right
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff((q[:, :2] + q[:, 2:]) / 2, axis=0), axis=1) ** .7)]; c = CubicSpline(d / d[-1], q, axis=0)(k); kn = d / d[-1]
        j = s.sj[:, None]; j = np.clip(j + .05 * np.sin(s.sf[:, :1] * k * 7 + s.sp[:, :1]) * (np.linspace(0, 1, 30)[:, None] * (1 - np.linspace(0, 1, 30)[:, None]) * 4), 0, 1); P = c[None, :, :2] * (1 - j[..., None]) + c[None, :, 2:] * j[..., None]; P = P + np.stack([0 * j * k, 1.6 * np.sin(s.sf[:, 1:] * k * 16 + s.sp[:, 1:] + t * .8)], -1); return P, c, kn, k
    def linear(s, f):
        e = s.e; out = e.fbo(key='s07', dt='f4'); NS = getattr(s, 'ns', 8); e.opaque(); out.clear(); t = f / 24.; V, P = e.flat(); acc = e.fbo(key='s07acc', dt='f4'); acc.clear(); r = np.random.RandomState(9)
        pan = float(keys(f, *[(KF[i], -RIV[i][7][0] / U) for i in range(len(KF))])); s.bgp(out, t=t, pan=pan, f=float(f)); W = lambda p, z=1.: world(p[..., 0] / U, p[..., 1] / U, z)
        # ---- river, ribbons
        e.add(); Q, c, kn, k = s.river(f, t); N = len(k); at = lambda *kv: np.interp(k, [np.interp(a, np.arange(len(kn)), kn) for a, _ in kv], [b for _, b in kv])
        grad = np.stack([np.interp(k, [kn[a] for a, _ in g], [b for _, b in g]) for g in (((0,.006),(2,.02),(3,.07),(4,.012),(5,.015),(6,.015),(7,.12),(8,.20),(9,.16),(10,.035),(13,.05)), ((0,.16),(2,.20),(3,.42),(4,.10),(5,.085),(6,.22),(7,.80),(8,.95),(9,.95),(10,.72),(13,.85)), ((0,.13),(2,.28),(3,.66),(4,.78),(5,.95),(6,1.05),(7,.95),(8,.70),(9,.62),(10,.50),(13,.50)))], -1)
        gw = float(keys(f, (343,.30),(366,.45),(392,1.),(505,1.))); G2_ = np.stack([np.interp(k, [kn[a] for a, _ in g_], [b for _, b in g_]) for g_ in (((0,.006),(3,.05),(4,.03),(5,.07),(6,.13),(7,.22),(8,.26),(9,.22),(10,.10),(13,.10)), ((0,.16),(3,.42),(4,.30),(5,.52),(6,.88),(7,1.),(8,.98),(9,.95),(10,.80),(13,.88)), ((0,.13),(3,.66),(4,.86),(5,.92),(6,.86),(7,.74),(8,.62),(9,.60),(10,.62),(13,.60)))], -1); mid = np.exp(-((s.sj - .60) / .46) ** 2)[:, None, None] * gw
        hot = float(keys(f, (343,.6),(362,.75),(380,1.25),(405,1.5),(430,1.3),(465,1.0),(505,.9))); near = np.exp(-((k - kn[6] - .035) / .05) ** 2) * hot + np.exp(-((k - kn[7]) / .03) ** 2) * hot; I = at((0,.0),(.35,.12),(.9,.6),(1.3,.75),(2,.55),(3,1.),(4,.95),(5,.9),(6,.95),(7,1.5),(8,1.5),(9,1.5),(10,1.05),(11,.95),(12,1.2),(13,1.))
        for lo, hi, w, g, off in ((0, 1, 62., .030, -10), (0, 1, 120., .012, -16)):       # blue haze around the river
            cc = (c[:, :2] + c[:, 2:]) / 2 + [0, off]; g_ = e.ribbon(W(cc[None]), (np.array([.006 + .03 * gw, .055 + .16 * gw, .55 - .30 * gw]) * (I * at((0,.0),(2,.15),(3,.9),(5,1.1),(7,1.8),(9,1.1),(10,.8),(13,.7)) * (.45 + .55 * hot))[:, None])[None], w * 2 / U); g_.draw(V, P, gain=g * 4.2, focus=1.); g_.free()
        C = (grad[None] * (1 - mid) + G2_[None] * mid) * (I * (1 + near * 1.3))[None, :, None] * s.sw[:, None, None]; wd = np.linalg.norm(c[:, 2:] - c[:, :2], axis=1) / U; g = e.ribbon(W(Q[::2]), C[::2] * np.array([.8 + .5 * gw, .8 + .35 * gw, 1.25 - .45 * gw]), (wd * .10 + .0012)[None]); g.draw(V, P, gain=.055, focus=1.); g.free()
        g = e.ribbon(W(Q), C, .00075); g.draw(V, P, gain=.62, focus=1., minpx=1.5, t=t, bead=.72, beadn=22., beadspd=2.6); g.free()
        g = e.ribbon(W(Q), C * np.array([2.2, 1.25, 1. - .15 * gw]) + .02 * at((0,0),(.35,.1),(1.2,1.),(2,1.))[None, :, None], .0009, phase=s.sw * 3.7); g.draw(V, P, gain=.85, focus=1., minpx=1.9, t=t, bead=1., beadn=30., beadspd=5.); g.free()
        rq = np.random.RandomState(21); m_ = 1500; js = rq.randint(0, 30, m_); ks = (rq.rand(m_) + t * .035) % 1; ii = (ks * (N - 1)).astype(int); br = np.exp(rq.normal(-.9, 1., m_)) * (.35 + .65 * np.sin(t * rq.uniform(4, 13, m_) + rq.rand(m_) * 6) ** 2); g = e.sprites(W(Q[js, ii] + rq.randn(m_, 2) * 1.2), .0011, (np.array([.45, .85, 1.]) * (I[ii] * br)[:, None])); g.draw(V, P, gain=.9, focus=1., minpx=1.7); g.free()
        warm = np.exp(-((k - kn[3] + .012) / .035) ** 2) * float(keys(f, (343,1.),(362,.9),(375,.2),(380,0))) + at((6,0),(6.6,0),(7,.5),(8,1.),(9,1.),(9.6,.35),(10,0)) * (.7 + .5 * gw) + at((11,0),(12,.8),(13,.6)); core = c[:, 2:] * .97 + c[:, :2] * .03; g = e.ribbon(W(core[None]), (np.array([1., .62, .42]) * warm[:, None])[None], .0024); g.draw(V, P, gain=2.3, focus=1.); g.free()
        def rib(K, n, wd, col, I_, seed, lo=0., hi=1., bead=.75, w=.0007, beadn=16., gain=1., taper=True, core_=0., fade=.05):
            q = keys(f, *[(KF[i], np.array(K[i], float)) for i in range(len(KF))]) if isinstance(K, list) else K; b = spline(q / U, 300) if len(q) < 60 else q / U; u = np.linspace(0, 1, len(b)); rr = np.random.RandomState(seed); m = smooth(lo - .01, lo + fade, u) * smooth(hi + .005, hi - .03, u); tg = np.gradient(b, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None] + 1e-9; nr = np.stack([-tg[:, 1], tg[:, 0]], 1); wdv = (wd(u) if callable(wd) else np.full(len(u), wd)) / U; j = np.linspace(-1, 1, n)[:, None]; pp = b[None] + nr[None] * ((j + .12 * np.sin(u * 9 + rr.rand(n, 1) * 6)) * wdv * .5)[..., None]; cl = np.asarray(col(u) if callable(col) else np.array(col, float)[None]) * (I_(u) if callable(I_) else I_ * np.ones(len(u)))[:, None] * m[:, None]
            g = e.ribbon(world(pp[..., 0], pp[..., 1], 1.), cl[None] * rr.uniform(.4, 1.3, (n, 1, 1)), w); g.draw(V, P, gain=gain, focus=1., minpx=1.5, t=t, bead=bead, beadn=beadn, beadspd=1.6); g.free()
            if core_ > 0: g = e.ribbon(world(b[None, :, 0], b[None, :, 1], 1.), cl[None], wdv[None] * .55 + .0006); g.draw(V, P, gain=core_, focus=1.); g.free()
            return b
        rib(CROSS, 30, 40., [.03, .26, .46], .62, 3, lo=float(keys(f, (343,.02),(400,.02),(414,-.26))), fade=.24, gain=.30, w=.0008, core_=.085)
        rib(LOOP, 5, lambda u: 7 - 4.5 * u, lambda u: np.stack([.16 + .75 * np.exp(-((u - .93) / .07) ** 2), .90 - .1 * u, .72 - .12 * u], -1), lambda u: .5 + 1.3 * u, 4, hi=float(keys(f, (380,.25),(405,.64),(430,.93),(450,1.02))), gain=.8, bead=.25, core_=.62)
        cx, cy, rx, ry = trk(f, *RINGC); a0 = math.radians(-62); TQ = keys(f, *[(KF[i], np.array(TAIL[i], float)) for i in range(len(KF))]); TQ[-1] = (cx + rx * math.cos(a0 + .30) , cy + ry * math.sin(a0 + .30)); TQ = np.r_[TQ, [[cx + rx * math.cos(a0 - .02), cy + ry * math.sin(a0 - .02)]]]
        rib(TQ, 9, lambda u: 42 - 31 * u ** .8, lambda u: np.stack([.03 + .02 * u, .30 + .15 * u, .16 + .30 * u], -1), lambda u: .40 + .5 * u, 5, gain=.8)
        cx, cy, rx, ry = trk(f, *RINGC); th = np.radians(np.linspace(-62, -62 - 720, 520)); a = np.linspace(0, 1, 520) * 640; th = np.radians(-62 - a); sh = 1 - .45 * smooth(230, 460, a); tip = float(keys(f, (343,.47),(362,.68),(380,.81),(405,.965),(430,1.02),(465,1.02))); q = np.c_[cx + rx * sh * np.cos(th) + 38 * smooth(230, 460, a), cy + ry * sh * np.sin(th) + 34 * smooth(230, 460, a)]
        rib(q, 9, lambda u: 12 + 4 * np.sin(u * 14), lambda u: np.stack([.05 + .75 * np.exp(-((u - .80) / .05) ** 2) + .35 * np.exp(-((u - .44) / .035) ** 2), .34 + .45 * np.sin(u * 9.5 + 1.2) ** 2, .74 - .30 * np.sin(u * 9.5 + 1.2) ** 2], -1), lambda u: .75 + .55 * np.sin(u * 12.5 + 1) ** 2, 6, hi=tip, gain=.62, bead=.55, core_=.30)
        # ---- objects
        q, k_ = [], []
        def cl(x, y, w, h, ty, zz, a): q.append((x / U, y / U * YS, w / U, h / U)); k_.append((ty, 0, zz, a))
        gx, gy = trk(f, (410,1400,360),(430,1277,372),(465,1100,372),(505,880,384)); 
        if f > 400: cl(gx - 205, gy - 12, 88, 24, 0, 2.2, .85); cl(gx - 120, gy + 2, 60, 20, 0, 1.6, .7); cl(gx + 190, gy + 0, 80, 46, 0, 1.6, 1.1); cl(gx + 70, gy - 60, 60, 26, 1, 1.4, .8)
        x, y = trk(f, (343,392,130),(362,300,140),(380,176,215),(405,80,230),(430,-20,200)); cl(x - 15, y + 12, 95, 60, 1, 1.8, 1.0)
        x, y = trk(f, (343,1000,190),(380,745,236),(405,600,236),(430,440,220),(465,205,168),(505,-60,90)); cl(x, y, 80, 30, 1, 1.6, 1.1)
        x, y = trk(f, (343,850,300),(380,625,392),(405,430,420),(465,170,440),(505,-60,440)); cl(x, y, 32, 40, 1, 1.2, 1.0)
        q += [(9, 9, 1, 1)] * (8 - len(q)); k_ += [(0, 0, 0, 0)] * (8 - len(k_)); p = s.cloud.p; p['Q'].write(np.array(q, 'f4').tobytes()); p['K'].write(np.array(k_, 'f4').tobytes()); e.over(); s.cloud(out, t=t); e.add()
        shut = .5; cam = lambda *kv: float(keys(ff, *kv))
        for i in range(NS):
            ff = f + (i + .5) / NS * shut; jit = ((r.rand() - .5) * 2 / e.w * 1.2, (r.rand() - .5) * 2 / e.h * 1.2); s.calls = []; T2 = ff / 24.
            x, y = trk(ff, (343,302,296),(362,185,298),(380,72,303),(405,-68,305),(430,-240,308)); 
            if ff < 432: s.put('castle', (x, y - 4), 49.5, (2 + (ff - 343) * .10, 33), 1, 8, jit=jit)
            x, y = trk(ff, (343,898,166),(362,766,170),(380,646,176),(405,478,176),(430,315,150),(465,92,124),(505,-170,60)); s.put('car', (x, y), cam((343,40),(380,37),(405,38),(465,46)), (cam((343,30),(405,38),(465,36)), 17), 2, 7, jit=jit, roll=-cam((343,20),(405,17),(465,20)))
            x, y = trk(ff, (343,858,207),(350,838,226),(362,765,246),(380,671,274),(405,547,299),(430,417,308),(465,262,323),(505,30,320)); bob = 1.2 * math.sin(T2 * 2.); s.put('gond', (x, y + bob), 38.5, (40 + 1.5 * math.sin(T2 * 1.1) + (ff - 400) * .03, 23), 3, 5, piv=(-2.48, 0, 3.62), jit=jit, roll=1.2 * math.sin(T2 * 1.7))
            x, y = trk(ff, (362,1180,-40),(380,1074,70),(405,942,134),(430,820,160),(465,656,166),(505,440,168)); 
            if ff > 362: s.put('rider', (x, y), 86, (-14 + 6 * math.sin(T2), 6), 4, 9, piv=(-.13, 0, .06), jit=jit, roll=3 * math.sin(T2 * .9))
            fl = lambda ph: 'dr' + str([0, 1, 2, 1, 0, 3][int((T2 * 9 + ph) % 6)])
            if ff < 436: x, y = trk(ff, (343,392,180),(362,304,205),(380,176,242),(405,86,258),(430,-6,214),(440,-60,190)); s.put(fl(0), (x, y), cam((343,30),(405,36)), (-62, 14), 5, 9, jit=jit)
            for j, (dx, dy, z, ph) in enumerate(((0, 0, 10.5, 1), (34, 18, 8., 3), (18, -14, 6.5, 5))): x, y = trk(ff, (343,1050,196),(362,905,214),(380,775,236),(405,632,240),(430,476,226),(465,232,172),(505,-40,90)); s.put(fl(ph), (x + dx + 4 * math.sin(T2 * 3 + j), y + dy + 3 * math.sin(T2 * 4 + j * 2)), z, (30, 20), 6, 9, jit=jit, roll=-22)
            for j, (dx, dy, z, ph) in enumerate(((0, 0, 9, 2), (-78, 8, 7, 4), (-48, 40, 8, 0))): x, y = trk(ff, (343,392,120),(362,290,122),(380,190,118),(405,62,104),(430,-60,80)); s.put(fl(ph), (x + dx, y + dy), z, (-40, 15), 6, 9, jit=jit)
            if ff > 415: x, y = trk(ff, (415,1392,362),(430,1277,372),(465,1100,372),(505,880,384)); s.put('graves', (x, y), 62, (6, 15), 7, 6, piv=(0, 0, .18), jit=jit, roll=11); s.put('hand', (x - 4, y - 12), cam((415,35),(465,38)), (-25 + 10 * math.sin(T2 * 1.3), 8), 8, 6.2, piv=(0, 0, 0), jit=jit, roll=6 * math.sin(T2 * 2.1))
            s.flush(0); s.flush(1); G = [(0, 0, 0, 0)] * 16; Lt = [(9, 0, 3, 0)] * 16; G[1] = (1.15, .72, .60, 1); Lt[1] = (9, 0, 2.2, 1.2); G[2] = (.9, .62, .35, 2); Lt[2] = (9, 0, 1.8, 1.); G[3] = (.8, 1.05, 1., 0); Lt[3] = (9, 0, 2.2, 1.6); G[4] = (2.2, 1.05, .8, 0); Lt[4] = (1.12, .55, 5., 3.); G[5] = (.45, .75, .8, 0); Lt[5] = (0, .30, 4., 9.); G[6] = (.35, .55, .7, 0); Lt[6] = (0, .10, 3., 12.); G[7] = (.95, .95, 1., 3); Lt[7] = (9, 0, 2.4, 3.); G[8] = (1.6, 1.1, .8, 0); Lt[8] = (9, 0, .9, 3.)
            for b in (0, 1):
                acc.use(); e.add() if b else e.over(); e.add(); t0 = s.gb[b][1]; s.setg(G, Lt); s.edge(acc, dict(A=t0[0], B=t0[1], C=t0[2]), t=T2, wpx=1.55 * e.px, k=1. / NS, back=float(b)); 
        # objects dim what is behind them, then add their light
        e.over(); s.cmp(out, dict(t=acc.t), g=1., a=1.); e.add()
        # ---- lights, flares, star
        L, C = [], []
        def li(x, y, r_, ty, col, a): L.append((x / U, y / U * YS, r_ / U, ty)); C.append((*col, a))
        gx, gy = trk(f, (343,858,207),(350,838,226),(362,765,246),(380,671,274),(405,547,299),(430,417,308),(465,262,323),(505,30,320)); li(gx, gy, 5, 0, (1.2, 1.3, 1.2), 1.6); li(gx, gy, 62, 3, (.02, .16, .75), .30); li(gx, gy, 34, 0, (.02, .25, .6), .10)
        fl2 = float(keys(f, (380,0),(395,.3),(405,1.),(418,.2),(430,0))); li(gx, gy, 38, 2, (.02, .5, .10), .22 * fl2); li(gx, gy, 170, 1, (.05, .65, .40), .20 * fl2)
        cx, cy = trk(f, (343,820,148),(362,690,155),(380,592,160),(405,428,158),(430,268,148),(465,45,110),(505,-210,60)); fl3 = float(keys(f, (360,0),(372,.4),(380,1.),(392,.35),(405,.25),(430,.1),(465,0))); li(cx, cy, 90, 0, (.04, .62, .30), .16 * fl3); li(cx, cy, 78, 2, (.03, .50, .08), .22 * fl3); li(cx, cy, 260, 1, (.06, .60, .36), .20 * fl3); li(cx, cy, 24, 0, (.35, 1., 1.), .42 * hot); li(cx - 30, cy - 6, 70, 0, (.02 + .06 * gw, .22 + .42 * gw, .85 - .30 * gw), .26 * hot)
        x, y = trk(f, (343,378,190),(362,304,205),(380,176,242),(405,86,258),(430,-6,214)); fl4 = float(keys(f, (343,.5),(362,1.),(374,.3),(380,0))); li(x, y, 5, 0, (.4, 1.3, .9), .9 * fl4); li(x, y, 44, 0, (.02, .5, .30), .22 * fl4); li(x, y, 40, 1, (.05, .7, .35), .22 * fl4)
        x, y = trk(f, (362,1180,-70),(380,1062,-5),(405,922,55),(430,795,30),(465,650,60),(505,430,60)); fl5 = float(keys(f, (405,.4),(430,1.),(445,.3),(465,.15))); li(x, y, 60, 0, (.02, .34, .42), .30); li(x, y, 58, 2, (.03, .5, .10), .20 * fl5); li(x, y, 230, 1, (.05, .6, .40), .18 * fl5)
        x, y = trk(f, (410,1240,262),(430,1121,282),(465,952,299),(505,720,318)); st = float(keys(f, (405,.4),(430,.8),(465,1.),(505,1.))); li(x, y, 4., 0, (.5, 1.7, 1.8), 1.5 * st); li(x, y, 15, 0, (.10, .28, 1.4), .7 * st); li(x, y, 52, 0, (.02, .05, .75), .30 * st); li(x, y, 46, 1, (.15, .35, 1.3), .28 * st)
        x, y = trk(f, (343,293,385),(362,196,388),(380,86,382),(405,-50,385)); li(x, y, 11, 0, (1.4, .55, .30), 1.0); li(x, y, 48, 0, (.05, .5, .62), .22)
        L += [(9, 9, 1, 0)] * (24 - len(L)); C += [(0, 0, 0, 0)] * (24 - len(C)); p = s.glow.p; p['L'].write(np.array(L, 'f4').tobytes()); p['C'].write(np.array(C, 'f4').tobytes()); s.glow(out, n=24)
        # leftover bokeh from the previous shot, top left
        rb = float(keys(f, (343,1.),(352,.75),(364,.25),(372,0)))
        if rb > 0: rr = np.random.RandomState(3); pp = np.c_[rr.uniform(-10, 240, 26), rr.uniform(-6, 210, 26)]; pp[:, 0] = pp[:, 0] * (1 - pp[:, 1] / 330) - (f - 343) * 5.; g = e.sprites(W(pp), rr.uniform(8, 17, 26) / U, np.array([.85, .01, .10]) * (rr.rand(26, 1) ** 2)); g.draw(V, P, gain=.55 * rb, focus=1.0, ap=.006, maxcoc=.02); e.ctx; g.free()
        # ---- butterfly (translucent, out of focus until close)
        if f > 374 and getattr(s, 'flyon', True):
            s.flylayer(f, t); e.over(); s.cmp(out, dict(t=s.flyb.t), g=float(keys(f, (374,.0),(384,.45),(400,.70),(430,.95),(465,1.15))), a=1.)
        e.opaque(); return out.t
    def bodyglow(s, fb, xy, sc, R, g):
        """soft blue light inside the body, with brighter knots"""
        e = s.e; V, P = e.flat(); fb.use(); e.add(); k = np.linspace(0, 1, 15); X = np.c_[.15 - .52 * k, 0 * k, .01 - .05 * k ** 2] @ R.T; r_ = (.050 * np.sin(np.pi * np.clip(.12 + k * .84, 0, 1)) ** .7 + .008) * sc / U
        p = np.c_[xy[0] / U + X[:, 0] * sc / U, (YS - (xy[1] / U * YS - X[:, 1] * sc / U)) if False else (e.h / e.w - (xy[1] * YS / U - X[:, 1] * sc / U)), 0 * k]
        c = np.array([.02, .10, .42])[None] * (.5 + .5 * np.sin(k * 40)[:, None] ** 2) + np.array([.10, .45, .50])[None] * (np.sin(k * 23 + 1)[:, None] ** 8)
        q = e.sprites(p, r_ * 1.5, c); q.draw(V, P, gain=g * .5, minpx=2.); q.free()
    def body_(s, fb, f, g):
        """head, thorax and abdomen as soft dark-blue light with bright spots; short feathery antennae"""
        e = s.e; V, P = e.flat(); h, _ = wp.wings(f); sc = float(keys(f, (374, 105), (396, 135), (416, 200), (440, 265), (465, 290))); r = np.random.RandomState(5); X, S, C = [], [], []
        k = np.linspace(0, 1, 34); ax = np.c_[.115 - .355 * k, .010 - .150 * k ** .9]; w = .030 * np.sin(np.pi * np.clip(.10 + .86 * k, 0, 1)) ** .6 + .004; X.append(ax); S.append(w * 1.5); C.append(np.array([[.006, .022, .085]]) * (.8 + .5 * np.sin(k * 60)[:, None] ** 2))
        n = 26; u = r.rand(n); p = np.c_[.10 - .32 * u, .008 - .145 * u ** .9] + (r.rand(n, 2) - .5) * .046; X.append(p); S.append(.0040 + .0070 * r.rand(n) ** 2); C.append(np.array([[.16, .80, .74]]) * (.25 + .9 * r.rand(n, 1) ** 2))
        for d, a0 in ((0, .52), (1, .28)):
            m = 18; q = np.linspace(0, 1, m); X.append(np.c_[.125 + .125 * q * np.cos(a0), .018 + .125 * q * np.sin(a0) + .02 * q * q]); S.append(.0022 + .0030 * (q > .45)); C.append(np.array([[.10, .75, .55]]) * ((np.sin(q * 19 + d) > -.2) * (.15 + .85 * q))[:, None])
        X, S, C = np.concatenate(X), np.concatenate(S), np.concatenate(C); x = h[0] / U + X[:, 0] * sc / U; y = h[1] * YS / U - X[:, 1] * sc / U; fb.use(); e.add(); q = e.sprites(np.c_[x, e.h / e.w - y, 0 * x], S * sc / U, C); q.draw(V, P, gain=g * float(keys(f, (484, 1.), (494, 0.))) , focus=1., ap=0., minpx=1.2); q.free()
    def flylayer(s, f, t):
        e = s.e; co = float(keys(f, (374, .010), (400, .0055), (416, .0034), (432, .0022), (446, .0013), (456, .0005), (505, .0006))); fa = e.fbo(key='s07fa', c=4, dt='f4'); fa.clear(); n = 28
        for i in range(n):
            fi = f + (i + .5) / n * .5; s.flyf.use(); s.flyf.clear(); s.drawfly(fi, t); e.add(); s.cmp(fa, dict(t=s.flyf.t), g=1. / n, a=1. / n); s.body_(fa, fi, 1. / n)
        e.opaque(); s.blur(s.flyb, dict(t=fa.t), r=co)

    def setg(s, G, Lt): s.edge.p['gain'].write(np.array(G, 'f4').tobytes()); s.edge.p['lit'].write(np.array(Lt, 'f4').tobytes())
    def post(s, f): return dict(bloom=.30, streak=.03, ca=.0022, wide=.62, hot=.10, expo=1.05, tint=tuple(float(keys(f, (366, a), (395, b))) for a, b in ((.75, .88), (.95, 1.04), (1.15, .96))))

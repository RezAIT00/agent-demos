"""nine big features in the deep cut faces of the canyon wedge (CONTRACT point 11), all in us_MAIN, fine parts in us_CUT"""
import a4deepkit as K,a4finds as FD,a4deep as DP,a4mod as D4
from math import pi
# ---------------- deep: materials
g=A.mat('usd2_wave');p=g.obj();q=g.noise(p,.10,5,.6);t_=(p.z*.16+q*3.2+g.noise(p,.02,3)*4.);b_=((t_*6.283).sin()*.5+.5);c=g.mix(g.ramp(b_,[(0,(.24,.066,.026)),(.35,(.38,.13,.048)),(.62,(.52,.24,.10)),(.80,(.29,.085,.032)),(1,(.45,.185,.075))]),(.58,.34,.19),((t_*23.).sin()).ss(.55,.95)*.5);WV=g.out(g.bsdf(c,.85,g.bump(t_.frac()+g.noise(p,3.,5,.6)*.3,.06,.6)))
g=A.mat('usd2_goldrock');p=g.obj();q=g.noise(p,.35,7,.68);v=(g.noise(p,.16,6,.72)-.5).abs();v2=(g.noise(p,.55,6,.72)-.5).abs();c=g.mix(g.ramp(q,[(.25,(.085,.062,.052)),(.5,(.19,.135,.10)),(.75,(.28,.20,.145))]),(.74,.70,.62),v.ss(.022,.008));gm=v.ss(.013,.004)*g.noise(p,.9,4).ss(.38,.52)+v2.ss(.010,.003)*.8;c=g.mix(c,(1.,.60,.12),gm.clamp() if hasattr(gm,'clamp') else gm);GR=g.out(g.bsdf(c,g.mix(.9,.25,gm) if False else .7,g.bump(q,.2,.9)))
g=A.mat('usd2_tan');p=g.obj();q=g.noise(p,.25,6,.65);w_=g.noise(g.xyz(p.x*.7,p.y*.7,p.z*.10),1.,5,.6);TN=g.out(g.bsdf(g.mix(g.ramp((p.z*.11+q).frac(),[(0,(.33,.20,.11)),(.4,(.42,.28,.165)),(.7,(.29,.16,.082)),(1,(.33,.20,.11))]),(.16,.10,.07),w_.ss(.56,.70)),.92,g.bump(q,.15,.8)))
g=A.mat('usd2_cave');p=g.obj();q=g.noise(p,.5,7,.65);w_=g.noise(g.xyz(p.x*2,p.y*2,p.z*.3),1.,5);CVR=g.out(g.bsdf(g.mix((.095,.062,.042),(.235,.158,.105),q.ss(.35,.65))*g.map(w_,.3,.7,.7,1.15),.8,g.bump(q,.2,.8)))
g=A.mat('usd2_adobe');p=g.obj();q=g.noise(p,.9,6,.68);br=g.noise(g.xyz(p.x*1.6,p.y*1.6,p.z*5.2),1.,3,.5);ADB=g.out(g.bsdf(g.mix(g.mix((.38,.24,.135),(.50,.335,.205),g.attr('rnd')),(.32,.19,.105),q.ss(.52,.74))*g.map(br,.3,.7,.80,1.12),.95,g.bump(br,.05,.8)))
KM=K.mats('us',NIT,dict(wave=WV,goldrock=GR,tan=TN,cave=CVR,adobe=ADB,pine=A.flat('usd2_pine',(.10,.058,.034),.85)));DM,I=K.index(KM);cM_,cK_=bpy.data.collections['us_MAIN'],bpy.data.collections['us_CUT'];BG={b.name:b for b in PL.BIG}
W=(1.,.62,.30);CO=(.70,.85,1.)
def new(n): b=BG[n];return DP.Set('us',b,DM,CUT_[b.side])
def beam(S,a,b,w=.35,m='wood',B=None): (B or S.m).cyl(a,b,w*.62,w*.62,4,I[m],False,M=S.M,smooth=False)
def ladder(S,x,y,z0,z1,m='wood',B=None): B=B or S.c;[beam(S,(x+e*.28,y,z0),(x+e*.28,y+.5,z1),.1,m,B) for e in(-1,1)];[beam(S,(x-.28,y+.5*k,z0+(z1-z0)*k),(x+.28,y+.5*k,z0+(z1-z0)*k),.07,m,B) for k in np.linspace(.03,.97,max(3,int((z1-z0)/.42)))]
def flood(S,x,y,z,p=260.,c=W,h=3.,m='lampw'): S.m.box((x,y,z+h/2),(.10,.10,h),I['steel'],M=S.M);S.m.box((x,y,z+h),(.9,.35,.5),I[m],M=S.M);S.lamp(x,y+.2,z+h+.2,p,c,1.)
def sq(b,x): return float(b.lo(x)),float(b.hi(x))
# ----- deep 1: cathedral cavern with a lake, a waterfall and a lit walkway
S=new('cathedral');b=S.b;S.shell(I['lime'],None,1.15);fx=-6.;y0_=float(S.depth(fx));zt=float(b.hi(fx))
lake=lambda x,y:((x+4)/36)**2+((y-20)/13.5)**2<1.;wz=float(np.median([S.floor(x,20) for x in range(-34,28,3)]))+.95
S.m.add(np.r_[[(-4,20,wz)],[(-4+39*math.cos(a)*(1+.10*math.sin(a*3+1)),20+14.6*math.sin(a)*(1+.09*math.sin(a*4)),wz) for a in np.linspace(0,2*pi,49)]],tris=[(0,j,j+1) for j in range(1,49)],mat=I['water'],M=S.M,smooth=True)
K.fallsheet(S,fx,y0_-1.5,zt-3,wz,7.5,I['fall'],3,2.6);K.fallsheet(S,fx+13,y0_-1.,zt-9,wz,2.4,I['fall'],2,1.8);S.lamp(fx-7,y0_-7,wz+2.,900,CO,1.5);S.lamp(fx+8,y0_-8,wz+12.,700,CO,1.5);S.lamp(fx,y0_-10,zt-10,420,CO,1.5)
K.forest(S,I['drip'],150,26,lambda x,y:lake(x,y) or abs(y-6.5)<1.6 or (abs(x-fx)<11 and y>y0_-14))
for x,r_,k in((-52,4.2,.80),(39,5.2,.72),(63,3.2,.66),(-70,2.6,.6)):
    y=min(15.,float(S.depth(x))*.55);zf=float(S.floor(x,y));H=float(b.hi(x))-zf;K.mite(S,S.m,x,y,zf-.6,H*k,r_,I['drip'],20);[K.mite(S,S.m,x+r_*1.5*math.cos(a),y+r_*1.3*math.sin(a),zf-.4,H*k*S.r.uniform(.25,.55),r_*.5,I['drip'],12) for a in(.4,2.,3.6,5.1)];S.lamp(x-r_*1.6,y-r_*1.9,zf+1.2,300,W,.8);S.lamp(x+r_*2.,y+2,zf+1.,160,(1.,.45,.22),.8)
for a in((-60,10,-38,17,.0),(22,20,40,11,.0),(-30,9,-12,14,.0)): z=min(float(b.hi(a[0])),float(b.hi(a[2])));K.curtain(S,S.m,*a[:4],z+1.5,z*.30,I['drip'])
P=[(x,6.5+1.6*math.sin(x/11.),max(float(S.floor(x,6.5)),wz+.1)+1.0+.6*math.sin(x/17.)) for x in np.linspace(-80,82,30)];K.walk(S,P,2.6,I['conc'],I['steel'],I['lampw'],6.5,46.)
for i in range(46): j=S.r.uniform(1,28);k=int(j);q=np.array(P[k])*(1-j+k)+np.array(P[k+1])*(j-k);S.fig(q[0],q[1]+S.r.uniform(-.8,.8),q[2],S.r.normal(0,.9),I['cloth'],I['skin'],I['trous'],S.r.uniform(1.5,1.86),('stand','walk','point','stand')[i%4])
for x,z in((-14,.15),(12,.15),(-24,.1)): S.m.box((x,19,wz+z),(1.7,5.5,.5),I['wood'],rz=.5+x*.02,M=S.M);[S.fig(x+.2*k,18+k,wz+.3,1.5,I['cloth'],I['skin'],I['trous'],1.7,'sit') for k in range(3)];S.lamp(x,16.4,wz+1.3,60,W);S.m.box((x,16.4,wz+1.1),(.25,.25,.35),I['lampw'],M=S.M)
S.rubble(130,I['lime'],.4,3.);S.out('cathedral',cM_,cK_,.34)
# ----- deep 2: slot canyon hall, walls like waves, light through cracks in the roof
S=new('slots');b=S.b
def wav(x,z,y): u=x/7.5+1.5*np.sin(z/9.+x/21.);return np.maximum(5.,y-9.5*np.abs(np.sin(u+.55*np.sin(z/5.3+1.3)))**1.4+3.2*np.sin(z/6.5+x/9.)-.25*(z-b.z*0)*.12)
S.shell(I['wave'],I['sand'],.85,.35,True,wav)
for x,w,y,k in((-50,7,8.,.93),(-27,8.5,10.,1.),(-4,6.,7.5,1.),(19,9.5,11.,1.),(45,7.5,8.,.95)):      # fins that stand free in the hall, leaning and twisted
    z0,z1=sq(b,x);v=np.linspace(0,1,26);t=np.linspace(0,2*pi,30);R=[]
    for a in v: q=w*(.42+.60*abs(a-.55)**1.3*1.6+.16*math.sin(a*8.5+x));tw=1.1*a+x*.05;c_,s_=np.cos(t),np.sin(t);rr=q*(1+.13*np.sin(3*t+a*7)+.07*np.sin(7*t+a*13));X=rr*c_*1.35;Y=rr*s_*.62;R.append(np.c_[x+X*math.cos(tw)-Y*math.sin(tw)+2.6*math.sin(a*4.6+x),np.maximum(y+X*math.sin(tw)*.5+Y*math.cos(tw),1.2),0*t+z0-1+(z1-z0+3)*a])
    S.m.grid(np.stack(R),I['wave'],smooth=True,flip=True,M=S.M)
for x,y in((-38,13),(-14,15),(8,14),(33,14),(56,9),(-60,8)): S.lamp(x,y,float(b.hi(x))-3.,620,(1.,.80,.52),1.5);S.lamp(x+4,y-5,float(b.lo(x))+4.,130,(1.,.50,.22),1.5)
S.string([(x,2.4,float(S.floor(x,2.4))+3.2) for x in range(-66,68,6)],I['lampw'],I['black'],6.,55,1);K.crowd(S,30,(-60,60),(2.2,8.),I);S.rubble(60,I['wave'],.3,1.8);S.out('slots',cM_,cK_,.42)
# ----- deep 3: sauropod graveyard on a tilted bed, excavation hall
S=new('bonebed');b=S.b;an=math.radians(50);ca,sa=math.cos(an),math.sin(an)
def bw(x,z,y): d=S.depth(x);return np.minimum(d+1,np.maximum(3.,d-(b.lo(x)+27-np.minimum(z,b.lo(x)+27))*ca/sa*.92))+.4*wd.fbm(x/3.,z/3.,4,5)
S.shell(I['matrix'],I['sand'],1.1,.45,False,bw)
def bed(x,v,h): x,v,h=float(x),float(v),float(h);d=float(S.depth(x));z=float(b.lo(x))+.6+v*sa;y=min(d+1,max(3.,d-(27.6-.6-v*sa)*ca/sa*.92));return (x,y-(h+.10)*sa,z+(h+.10)*ca)
for x,v,a,L,kd,fl in((-26,15,.10,62,'sauropod',1),(36,17.5,2.98,50,'sauropod',1),(50,6.5,.22,24,'raptor',1),(-60,9,-.35,22,'raptor',-1),(6,6.8,3.05,30,'sauropod',-1),(-40,4.6,.1,15,'raptor',1)): K.skeleton(S,S.m,bed,x,v,a,L,I['boneb'],kd,fl)
for i in range(420): x,v=S.r.uniform(-80,80),S.r.uniform(.5,29);l=S.r.gamma(2.,.55);a=S.r.uniform(0,pi);B=S.m if l>1.6 else S.c;B.tube([bed(x,v,.12),bed(x+l*.5*math.cos(a),v+l*.5*math.sin(a),.2),bed(x+l*math.cos(a),v+l*math.sin(a),.12)],np.array([1.5,.8,1.4])*l*.075,5,I['boneb'],M=S.M)
for x,n_,lv in((-66,3,3),(-6,3,4),(23,3,3),(68,3,2)):      # scaffolds on the slope
    for k in range(lv):
        z=float(b.lo(x))+4.2+4.6*k;y=float(np.clip(S.depth(x)-(27-4.2-4.6*k)*ca/sa*.92-1.4,2.4,b.D));S.m.box((x,y,z),(8.5,2.2,.18),I['wood'],M=S.M)
        for e in(-4,0,4): beam(S,(x+e,y-1,float(S.floor(x+e,y-1))),(x+e,y-1,z+1.1),.13,'steel')
        beam(S,(x-4,y-1,z+1.05),(x+4,y-1,z+1.05),.08,'steel');[S.fig(x+S.r.uniform(-3.6,3.6),y+.4,z+.1,pi/2-1.57+S.r.normal(0,.4),I['cloth'],I['skin'],I['trous'],1.72,('sit','stand','point')[int(S.r.integers(3))]) for _ in range(2)];S.m.box((x+3.9,y-.6,z+1.9),(.5,.3,.3),I['lampw'],M=S.M);S.lamp(x+3.9,y-1.8,z+2.4,150,(1.,.80,.55),.8)
        if k: ladder(S,x+3.2,y-1.1,z-4.6,z+.8,'wood')
for x in range(-76,78,17): flood(S,x,2.6,float(S.floor(x,2.6)),420,(1.,.84,.62),4.5)
P=[(x,2.4,float(S.floor(x,2.4))+1.6) for x in np.linspace(-82,82,22)];K.walk(S,P,1.8,I['wood'],I['steel'],I['lampw'],9.,24.,1.05,(-1,));K.crowd(S,16,(-74,74),(2.1,2.7),I,z=float(b.lo(0))+1.6+.0,act=('stand','point'))
for i in range(26): x=S.r.uniform(-70,70);y=S.r.uniform(3.4,5.5);S.c.box((x,y,float(S.floor(x,y))+.35),(S.r.uniform(.6,1.4),.7,.7),I['wood'],rz=S.r.uniform(0,3),M=S.M)
S.rubble(60,I['matrix'],.3,1.3,8.);S.out('bonebed',cM_,cK_,.40)
# ----- deep 4: missile silo with control dome, tunnel and power hall
S=new('silo');b=S.b;S.shell(I['conc'],None,1.,.12,True);S.band(1.7,I['conc']);z0=-3.+.6;H=77.
def ring(B,x,y,z,r0,r1,h,m,a0=0.,a1=2*pi,n=40): t=np.linspace(a0,a1,n);c_,s_=np.cos(t),np.sin(t);B.grid(np.stack([np.c_[x+r*c_,y+r*s_,0*t+q] for r,q in((r0,z),(r1,z),(r1,z+h),(r0,z+h),(r0,z))]),I[m],smooth=False,M=S.M)
prof=[(1.2,z0+3.),(1.9,z0+3.6),(1.3,z0+5.),(2.3,z0+5.6),(2.55,z0+6.),(2.55,z0+24),(2.62,z0+24.2),(2.62,z0+24.8),(2.55,z0+25),(2.55,z0+39),(2.3,z0+39.6),(2.3,z0+43),(1.9,z0+46.),(1.25,z0+49.),(.5,z0+51.2),(.05,z0+51.9)];D4.lathe(S.m,prof,I['white'],28,M=S.M@K.T(0,10.5))
for z in(z0+13,z0+30,z0+38.2): ring(S.m,0,10.5,z,2.5,2.60,.9,'red')
for z in np.arange(z0+8,H-6,8.6):      # platforms around the missile with railings, lamps, crew
    ring(S.m,0,10.5,z,4.,9.,.28,'steel',pi*.02,pi*.98+pi,36) if False else ring(S.m,0,10.5,z,4.,9.2,.28,'steel',-pi*.18,pi*1.18,30);t=np.linspace(-pi*.18,pi*1.18,16);[S.c.box((4.05*math.cos(a),10.5+4.05*math.sin(a),z+.8),(.06,.06,1.1),I['steel'],M=S.M) for a in t];S.m.tube([(4.05*math.cos(a),10.5+4.05*math.sin(a),z+1.35) for a in t],.05,4,I['steel'],M=S.M)
    for a in(-.25,.9,2.2,3.4): S.m.box((8.6*math.cos(a),10.5+8.6*math.sin(a),z+3.0),(.5,.5,.3),I['lampc'],M=S.M);S.lamp(8.*math.cos(a),10.5+8.*math.sin(a),z+3.0,110,(.86,.93,1.),.6)
    for q in range(3): a=S.r.uniform(-.3,3.4);S.fig(6.5*math.cos(a),10.5+6.5*math.sin(a),z+.28,S.r.uniform(0,6),I['white'] if q else I['red'],I['skin'],I['white'],1.76,('stand','point','walk')[q])
for a in np.linspace(.15,pi-.15,9): S.m.box((10.4*math.cos(a),11.+9.*math.sin(a),H/2-2),(.6,.6,H-6),I['steel' if int(a*9)%2 else 'rust'],M=S.M)      # pipes and rails up the shaft
for x in(-12.6,12.4): S.m.tube([(x,4.5,-2),(x,4.5,30),(x+.6,4.6,34),(x+.6,4.6,H-4)],.45,8,I['red' if x<0 else 'steel'],M=S.M);ladder(S,x*.88,3.4,z0,H-8,'steel',S.m)
ring(S.m,0,10.5,H-4.5,0.05,11.,3.2,'conc');S.lamp(0,3.,z0+5,300,(1.,.55,.25),1.);S.lamp(0,4,H-9,260,CO,1.)
zc=float(S.floor(-44,8))      # control dome on three floors, left
for k in range(3):
    R=(12.5,12.5,10.)[k];z=zc+.2+7.*k;ring(S.m,-44,11.5,z,.1,R,.35,'steel',0,2*pi,30)
    for a in np.linspace(.4,2.7,8): x,y=-44+R*.78*math.cos(a),11.5+R*.62*math.sin(a);S.m.box((x,y,z+1.1),(1.7,.9,1.8),I['green'],rz=a+pi/2,M=S.M);S.m.box((x-.5*math.cos(a),y-.5*math.sin(a),z+1.45),(1.2,.9,.7),I['screen'],rz=a+pi/2,M=S.M)
    for x in(-52,-44,-36): S.m.box((x,9,z+5.7),(2.6,.35,.16),I['lampc'],M=S.M);S.lamp(x,8.5,z+5.4,170,(.88,.94,1.),.8)
    for q in range(6): a=S.r.uniform(0,2*pi);S.fig(-44+6*math.cos(a),11.+4.5*math.sin(a),z+.35,S.r.uniform(0,6),I['cloth'] if q%3==0 else I['green'],I['skin'],I['trous'],1.75,('sit','stand','walk')[q%3])
for a in np.linspace(0,pi,9)[1:-1]: S.m.tube([(-44+13.4*math.cos(a)*math.cos(e),11.+12*math.sin(a)*math.cos(e)*.8,zc+22.4*math.sin(e)) for e in np.linspace(0,pi/2,9)],.28,5,I['steel'],M=S.M)
zg=float(S.floor(44,8))      # power hall right
for i,x in enumerate((29,38,47,56)): S.m.box((x,11,zg+3.),(4.4,9,4.6),I['green'],bev=.3,M=S.M);S.m.cyl((x,5.6,zg+3.),(x,6.6,zg+3.),1.7,1.7,18,I['steel'],M=S.M);S.m.tube([(x,12,zg+5),(x,12,zg+10),(x+1.5,13,zg+14),(x+1.5,18,zg+16)],.6,8,I['rust'],M=S.M);S.m.box((x+4.4,8,zg+12.5),(2.6,.35,.2),I['lampc'],M=S.M);S.lamp(x+4.4,7.5,zg+12,260,(1.,.86,.62),.8);S.fig(x+2.9,5.+i%2,zg+.6,1.+i,I['cloth'],I['skin'],I['trous'],1.75)
S.m.box((44,17.5,zg+17),(34,1.6,1.2),I['rust'],M=S.M);S.m.box((41,15,zg+15.6),(2.,3.,1.6),I['red'],M=S.M);beam(S,(41,15,zg+15),(41,15,zg+9),.1,'steel');S.out('silo',cM_,cK_,.30)
# ----- deep 5: steam train lost in a collapsed tunnel
S=new('train');b=S.b;S.shell(I['cave'],None,1.,1.1);yr=10.;zr=lambda x:float(S.floor(x,yr))+.9
def loco(x,z,a,til):
    M=S.M@np.array([[math.cos(a),0,-math.sin(a),x],[0,1,0,yr],[math.sin(a),0,math.cos(a),z],[0,0,0,1.]])@np.array([[1,0,0,0],[0,math.cos(til),-math.sin(til),0],[0,math.sin(til),math.cos(til),0],[0,0,0,1.]]);B=S.m;bx=lambda c,d,m,**k:B.box(c,d,I[m],M=M,**k);cy=lambda p,q,r,m,n=16,r1=None:B.cyl(p,q,r,r if r1 is None else r1,n,I[m],True,M=M)
    cy((2,0,4.1),(17,0,4.1),1.75,'black',24);cy((17,0,4.1),(19.2,0,4.1),1.9,'black',24);cy((19.2,0,4.1),(19.5,0,4.1),1.5,'steel',20)
    [cy((q,0,4.1),(q+.18,0,4.1),1.82,'gold',24) for q in(4,7,10,13,16)];cy((17.8,0,5.6),(17.8,0,8.1),.55,'black',14,.85);cy((17.8,0,8.1),(17.8,0,8.6),1.35,'black',14,.95);cy((12.5,0,5.6),(12.5,0,7.0),.75,'gold',14);cy((8.,0,5.6),(8.,0,6.8),.65,'gold',14);bx((-.3,0,5.0),(4.2,4.2,4.6),'green',bev=.1);bx((-.3,0,7.5),(5.4,4.9,.35),'black');[bx((-.3,e*2.12,6.0),(2.2,.1,1.5),'lampw') for e in(-1,1)];bx((8.5,0,2.1),(20,2.2,.6),'red');bx((20.4,0,1.6),(1.4,4.2,1.8),'red')
    cy((19.6,0,6.5),(20.5,0,6.5),.62,'lampw',14);[cy((q,e*1.75,1.35),(q,e*2.15,1.35),1.35,'red',22) for q in(3.2,6.6,10.) for e in(-1,1)];[cy((q,e*1.6,.8),(q,e*1.95,.8),.78,'red',16) for q in(14.2,17.4) for e in(-1,1)];[bx((6.6,e*2.3,1.35),(7.6,.2,.3),'steel') for e in(-1,1)];[bx((13.6,e*2.3,1.9),(3.6,1.1,1.3),'black') for e in(-1,1)]
    S.lamp(x+math.cos(a)*24,yr,z+6.4,900,(1.,.82,.50),1.2);S.lamp(x,yr-5,z+6,140,W,.8)
def car(x,z,a,til,m,L=15.,kind=0):
    M=S.M@np.array([[math.cos(a),0,-math.sin(a),x],[0,1,0,yr],[math.sin(a),0,math.cos(a),z],[0,0,0,1.]])@np.array([[1,0,0,0],[0,math.cos(til),-math.sin(til),0],[0,math.sin(til),math.cos(til),0],[0,0,0,1.]]);B=S.m;bx=lambda c,d,m_,**k:B.box(c,d,I[m_],M=M,**k);bx((L/2,0,1.7),(L,3.6,.5),'black');[B.cyl((q,e*1.5,.8),(q,e*1.85,.8),.8,.8,16,I['rust'],True,M=M) for q in(1.8,3.8,L-3.8,L-1.8) for e in(-1,1)]
    if kind==0:
        bx((L/2,0,2.7),(L,3.9,1.6),m);bx((L/2,0,5.6),(L,3.9,.5),m);bx((L/2,0,6.1),(L+.6,4.4,.5),'black',bev=.2);bx((L/2,0,6.6),(L-1.,2.,.6),'black');n=8;[bx((L*(k+.5)/n+L/n*.42,e*1.86,4.4),(.45,.2,2.),m) for k in range(-1,n) if 0<L*(k+.5)/n+L/n*.42<L for e in(-1,1)];[bx((L*(k+.5)/n,e*1.80,4.4),(1.3,.06,1.6),'lampw' if (k*7+int(x))%5<3 else 'glass') for k in range(n) for e in(-1,1)];S.lamp(x+L/2,yr-4,z+4.5,130,W,.8)
    else:
        [bx((L/2,e*1.85,3.3),(L,.2,2.8),'wood') for e in(-1,1)];[bx((q,0,3.3),(.2,3.8,2.8),'wood') for q in(.1,L-.1)]
        for _ in range(46): B.box((S.r.uniform(1,L-1),S.r.uniform(-1.4,1.4),S.r.uniform(4.2,5.4)),S.r.uniform(.5,1.1,3),I['coal' if kind==1 else 'gold'],rz=S.r.uniform(0,3),M=M)
loco(22,zr(22)+.0,-.02,.05);car(5.5,zr(8),.03,-.05,'wood',15.,1);car(-11.5,zr(-6),-.05,.10,'red');car(-29,zr(-22)+.4,.09,-.24,'green');car(-47,zr(-42)+1.4,-.13,.34,'red');car(-66,zr(-58)+.6,.10,.10,'wood',15,2)
for x in np.arange(-84,88,1.1): S.m.box((x,yr,zr(x)-.35),(.32,4.6,.28),I['wood'],M=S.M)
for e in(-1.6,1.6): S.m.tube([(x,yr+e,zr(x)-.1) for x in range(-84,88,4)],.10,4,I['rust'],M=S.M)
for i,x in enumerate(np.arange(-82,84,6.2)):      # timber sets, some broken
    z=zr(x)-.8;h=min(12.5,float(b.hi(x))-z-.5);br=S.r.random()<.28;[beam(S,(x,yr+e*5.6,z),(x+S.r.normal(0,.3),yr+e*4.9,z+h),.62) for e in(-1,1)];beam(S,(x,yr-6,z+h),(x+(2.5 if br else 0),yr+6,z+h-(5.5 if br else 0)),.62);[beam(S,(x,yr+e*5.0,z+h*.72),(x,yr+e*2.8,z+h),.4) for e in(-1,1) if not br]
    if i%2: S.m.box((x,yr-4.6,z+h*.62),(.35,.35,.5),I['lampw'],M=S.M);S.lamp(x,yr-5.2,z+h*.62,120,W,.5)
for x,n_ in((-73,60),(-37,45),(64,60),(80,30)):
    for _ in range(n_): q=S.r.uniform(.6,2.9);x_,y_=x+S.r.normal(0,5.5),S.r.uniform(2.,18.);d=max(0,1-abs(x_-x)/11.);p_=(S.M@np.array([x_,y_,float(S.floor(np.clip(x_,b.x0,b.x1),y_))+d*S.r.uniform(0,6),1.]))[:3];D4.rock(S.m,*p_,q,S.r,I['cave'])
K.crowd(S,22,(-70,60),(2.2,5.),I,('stand','point','walk'));[flood(S,x,3.,zr(x)-.9,300,W,3.6) for x in(-54,-20,12,50)];S.out('train',cM_,cK_,.30)
# ----- deep 6: hall of giant crystals
S=new('crystals');b=S.b;S.shell(I['dark'],None,1.1,1.3);S.band(1.5,I['drip'])
def cry(n,r0,r1,l0,l1,B):
    for i in range(n):
        x=S.r.uniform(b.x0*.88,b.x1*.88);D=float(S.depth(x));y=S.r.uniform(3.,D*.92);zf,zt=float(S.floor(x,y)),float(b.hi(x));r=S.r.uniform(r0,r1);l=min(S.r.uniform(l0,l1),(zt-zf)*1.1);u=S.r.random();a=S.r.uniform(-1.,1.)*1.05;d=np.array([math.sin(a),S.r.normal(0,.28),math.cos(a)*(1 if u<.68 else -1)]);d[1]=min(d[1],.5);p_=np.array([x,y,zf-.5 if u<.68 else zt+.5]);e=p_+d/np.linalg.norm(d)*(l+r*1.5)
        if e[1]<1.: d[1]=abs(d[1]);d[1]+=.1
        if abs(e[0])>b.x1*.97: d[0]=-d[0]
        K.prism(S,B,p_,d,l,r,I['crystal'])
cry(46,1.1,2.4,18,44,S.m);cry(150,.35,1.1,5,17,S.m);cry(420,.10,.35,1.,4.5,S.c)
for i in range(16):
    x=S.r.uniform(-70,70);y=S.r.uniform(4,float(S.depth(x))*.8);zf=float(S.floor(x,y));[K.prism(S,S.m,(x,y,zf-.3),(math.cos(a)*S.r.uniform(.5,1.1),math.sin(a)*.6,1.),S.r.uniform(3,11),S.r.uniform(.3,.8),I['crystal']) for a in np.linspace(0,2*pi,9)[:-1]];S.lamp(x,y-1.5,zf+2.4,240,(1.,.70,.38) if i%3 else (.55,.80,1.),1.)
for x,y,z,p_,c in((-46,12,24,1100,(1.,.80,.52)),(-14,18,34,1500,(.78,.90,1.)),(22,16,36,1500,(1.,.84,.58)),(56,12,26,900,(.72,.88,1.))): S.lamp(x,y,z,p_,c,2.)
P=[(x,5.+1.2*math.sin(x/9.),float(S.floor(x,5.))+2.2) for x in np.linspace(-74,76,26)];K.walk(S,P,1.9,I['steel'],I['steel'],I['lampw'],8.,30.)
for i in range(24): j=S.r.uniform(1,24);k=int(j);q=np.array(P[k])*(1-j+k)+np.array(P[k+1])*(j-k);S.fig(q[0],q[1]+S.r.uniform(-.5,.5),q[2],S.r.normal(0,1.),I['red'] if i%3 else I['cloth'],I['skin'],I['red'] if i%3 else I['trous'],1.74,('stand','point','walk','up')[i%4])
S.rubble(70,I['dark'],.4,2.4);S.out('crystals',cM_,cK_,.26)
# ----- deep 7: cliff palace under an overhang (rim)
S=new('palace');b=S.b;S.shell(I['tan'],None,1.15,.9)
def house(x,y,w,d,h,B,rnd=.5,T=0):
    zf=float(S.floor(x,y+d*.2))-1.;S.m.box((x,y+d/2,zf+h/2+.5),(w,d,h+1),I['adobe'],bev=.12,M=S.M,rnd=rnd);S.m.box((x,y+.15,zf+h+1.15),(w+.1,.4,.5),I['adobe'],M=S.M,rnd=rnd*.7);n=max(1,int(w/2.4));lv=max(1,int(h/2.9))
    for k in range(lv):
        [S.m.cyl((x-w/2+.5+q*.85,y-.75,zf+2.9*k+3.15),(x-w/2+.5+q*.85,y+.2,zf+2.9*k+3.15),.10,.10,5,I['pine'],M=S.M) if (q+k)%1==0 and q%2==0 else None for q in range(int(w/.85))]
        for q in range(n):
            u=x-w/2+w*(q+.5)/n+S.r.normal(0,.15);dr=k==0 and q%2==0;hh=1.55 if dr else .75;lit=S.r.random()<.55;S.m.box((u,y-.02,zf+2.9*k+1.05+(hh/2 if dr else 1.25)),(.75 if dr else .6,.10,hh),I['lampw' if lit else 'black'],M=S.M);S.c.box((u,y-.08,zf+2.9*k+1.05+(hh if dr else 1.7)+.05),(1.05,.16,.16),I['pine'],M=S.M)
            if lit and (q+k)%2==0: S.lamp(u,y-1.1,zf+2.9*k+2.4,26,(1.,.55,.22),.4)
    return zf+h+1.
def tower(x,y,r,h): zf=float(S.floor(x,y))-1.;n=18;B=S.m;u=np.linspace(0,1,9);D4.lathe(B,[(r*(1.06-.14*a+.015*math.sin(a*30)),zf+h*a) for a in u]+[(r*.80,zf+h),(r*.78,zf+h-.8),(.05,zf+h-.8)],I['adobe'],n,M=S.M@K.T(x,y));[B.box((x+r*.97*math.sin(a),y-r*.97*math.cos(a),zf+2.+2.9*k),(.55,.3,.8),I['lampw' if (k+j)%2 else 'black'],rz=a,M=S.M) for k in range(int(h/2.9)) for j,a in enumerate((-.6,.35))];S.lamp(x,y-r-1.5,zf+h*.6,60,(1.,.55,.22),.5);return zf+h
x=-64.
while x<64.:
    D=float(S.depth(x));w=S.r.uniform(4.2,8.);H=float(b.hi(x+w/2)-b.lo(x+w/2))
    if D>13: house(x+w/2,D*.66,w*1.04,6.,min(H*.62,S.r.uniform(8.,17.)),0,S.r.random())
    if D>17 and S.r.random()<.86: w2=w*S.r.uniform(.6,1.);house(x+w/2+S.r.normal(0,.6),D*.40,w2,5.,S.r.uniform(3.2,8.6),0,S.r.random())
    x+=w*S.r.uniform(.98,1.18)
for x,r_,h in((-34,2.7,17),(-3,3.2,20),(27,2.6,15.5),(48,2.2,12)): tower(x,float(S.depth(x))*.38,r_,h)
for x in(-48,-20,11,38):      # round kivas on the front terrace
    y=6.2;zf=float(S.floor(x,y));t=np.linspace(0,2*pi,25);S.m.grid(np.stack([np.c_[x+q*np.cos(t),y+q*np.sin(t)*.8,0*t+zf+z] for q,z in((4.3,-.4),(4.3,.75),(3.6,.75),(3.6,-1.4),(.05,-1.4))]),I['adobe'],smooth=False,M=S.M);S.lamp(x,y,zf+.5,190,(1.,.42,.14),.6);S.m.add([(x-.4,y-.3,zf-.7),(x+.4,y-.3,zf-.7),(x+.4,y+.4,zf-.7),(x-.4,y+.4,zf-.7),(x,y,zf+1.0)],tris=[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],mat=I['ember'],M=S.M);[S.fig(x+3.0*math.cos(a),y+2.2*math.sin(a),zf-1.35,a+pi/2,I['cloth'],I['skin'],I['cloth'],1.7,'sit') for a in(.6,1.9,3.3,4.5)]
for i in range(12): x=S.r.uniform(-54,56);y=float(S.depth(x))*S.r.choice([.38,.63])-.5;z=float(S.floor(x,y));ladder(S,x,y-1.0,z,z+S.r.uniform(4,8.),'pine',S.m)
for i in range(38): x=S.r.uniform(-60,60);y=S.r.uniform(2.6,7.);S.c.cyl((x,y,float(S.floor(x,y))),(x,y,float(S.floor(x,y))+.55),.22,.30,9,I['adobe'],M=S.M)
K.crowd(S,44,(-60,60),(2.4,9.),I,('stand','walk','sit','point'));S.rubble(70,I['tan'],.3,2.2,8.);S.out('palace',cM_,cK_,.60)
# ----- deep 8: underground river that pours out over the rim
S=new('rivercave');b=S.b;S.shell(I['lime'],None,1.,1.2);xc=lambda y:2.+9*math.sin(y/13.);wzr=lambda y:float(b.lo(0))+1.9+.085*y
Y=np.r_[np.linspace(.05,34,40)];U=np.linspace(-1,1,33);hw=lambda y:17-.16*y;Pv=np.stack([np.c_[xc(y)+U*hw(y),0*U+y,wzr(y)+.35*np.sin(U*7+y*.9)*np.exp(-((y-9)/9)**2)+.25*wd.fbm(U*5,0*U+y/2.,3,8)] for y in Y]);S.m.grid(Pv,I['water'],smooth=True,M=S.M)
S.m.grid(Pv+[0,0,.10],I['fall'],uv=np.stack([np.stack([(U+1)/2,0*U+60-y],-1) for y in Y]),smooth=True,M=S.M,rnd=.35)
z0r=wzr(0.)      # the fall over the edge of the slab: three curtains that thin out below
for k in range(3): u=np.linspace(-1,1,30);v=np.linspace(0,1,20);W_=hw(0)*(.98-.10*k);S.m.grid(np.stack([np.c_[xc(0)+a*W_*(1+.10*v),-(.3+k*.5)-3.6*v**.5-.4*np.sin(a*11+k)*v,z0r-(52+k*16)*v**1.15] for a in u]),I['fall'],uv=np.stack([np.stack([0*v+(a+1)/2,v*62+k*29],-1) for a in u]),smooth=True,M=S.M,rnd=np.tile(np.clip(v,0,1)**1.3*.95,30))
K.fallsheet(S,xc(30)-1,float(S.depth(0))-2.,float(b.hi(0))-3,wzr(30),12,I['fall'],3,2.);K.forest(S,I['drip'],90,14,lambda x,y:abs(x-xc(y))<hw(y)+1.5)
for x,y,p_,c in((-34,9,420,W),(33,10,420,W),(-22,24,420,CO),(24,26,420,CO),(2,31,900,CO),(-48,6,170,W),(52,6,170,W),(0,14,260,(.6,.85,.9))): S.lamp(x,y,float(S.floor(x,y))+(9. if y<20 else 7.),p_,c,1.2)
for e in(-1,1): P=[(xc(y)+e*(hw(y)+2.6),y,float(S.floor(xc(y)+e*(hw(y)+2.6),y))+1.2) for y in np.linspace(1.8,28,12)];K.walk(S,P,1.8,I['wood'],I['wood'],I['lampw'],5.,40.);[S.fig(*(np.array(P[int(i)])+[S.r.uniform(-.5,.5),S.r.uniform(-.5,.5),0]),-e*1.57+S.r.normal(0,.5),I['cloth'],I['skin'],I['trous'],1.72,('stand','point')[int(i)%2]) for i in S.r.integers(0,11,8)]
for x in(-46,48): K.crowd(S,5,(x-6,x+6),(3,8),I)
S.rubble(120,I['lime'],.4,2.8);S.out('rivercave',cM_,cK_,.36)
# ----- deep 9: gold mine on five levels with timber sets, rails and a lift
S=new('goldmine');b=S.b;S.shell(I['goldrock'],None,1.,1.5);LV=[1.2,17.5,33.5,49.,63.5];xs=np.arange(-44,46,4.6);xl=3.
for k,z in enumerate(LV):
    X=[x for x in xs if b.lo(x)-1.5<z<b.hi(x)-5.5]
    if len(X)<2: continue
    xa,xb=X[0]-1.8,X[-1]+1.8;y=5.2;D=float(S.depth((xa+xb)/2));dy=min(9.5,D-5.)
    if k:
        for u,v in((xa,xl-2.8),(xl+2.8,xb)):
            if v-u>1.: S.m.box(((u+v)/2,y+dy/2-1.8,z-.2),(v-u,dy,.35),I['wood'],M=S.M);[beam(S,(q,y-2,z-.55),(q,y+dy-1.5,z-.55),.5) for q in np.arange(u+.4,v,2.3)]
    zz=(lambda x:max(z,float(S.floor(x,y))+.15)) if not k else (lambda x:z)
    for i,x in enumerate(X):
        h=min(7.,float(b.hi(x))-z-.6)
        for yy in(y-1.5,y+3.6): [beam(S,(x+e*2.0,yy,zz(x)-.2),(x+e*1.7,yy,z+h),.55) for e in(-1,1)];beam(S,(x-2.4,yy,z+h),(x+2.4,yy,z+h),.6)
        beam(S,(x-1.7,y-1.5,z+h),(x-1.7,y+3.6,z+h),.45);beam(S,(x+1.7,y-1.5,z+h),(x+1.7,y+3.6,z+h),.45);beam(S,(x-2,y+3.6,zz(x)),(x+1.7,y+3.6,z+h),.35)
        if i%2==k%2: S.m.box((x+.6,y-.6,z+h-1.2),(.35,.35,.5),I['lampw'],M=S.M);S.lamp(x+.6,y-.6,z+h-1.4,120,W,.5)
        if S.r.random()<.62: S.fig(x+S.r.uniform(-1.4,1.4),y+S.r.uniform(0,2.6),zz(x),S.r.uniform(0,6),I['cloth'],I['skin'],I['trous'],1.72,('stand','walk','sit','up')[int(S.r.integers(4))])
    for e in(.0,1.1): S.m.tube([(x,y+.6+e,zz(x)+.12) for x in np.linspace(xa,xb,9)],.07,4,I['rust'],M=S.M)
    for x in np.arange(xa+.5,xb,.9): S.c.box((x,y+1.15,zz(x)+.04),(.2,1.9,.12),I['wood'],M=S.M)
    for j in range(4):
        x=S.r.uniform(xa+2,xb-2)
        if abs(x-xl)<4: continue
        zc=zz(x);S.m.box((x,y+1.15,zc+.95),(1.9,1.25,1.),I['rust'],bev=.08,M=S.M);[S.c.cyl((x+a,y+.5+c_,zc+.32),(x+a,y+.62+c_,zc+.32),.26,.26,10,I['steel'],M=S.M) for a in(-.6,.6) for c_ in(0,1.2)];[S.m.box((x+S.r.uniform(-.7,.7),y+1.15+S.r.uniform(-.4,.4),zc+1.5+S.r.uniform(0,.3)),S.r.uniform(.3,.6,3),I['gold' if S.r.random()<.55 else 'goldrock'],rz=S.r.uniform(0,3),M=S.M) for _ in range(9)]
    if k: ladder(S,X[0]+3.2,y-1.6,LV[k-1],z+1.,'wood',S.m);ladder(S,X[-1]-3.2,y-1.6,LV[k-1],z+1.,'wood',S.m)
top=float(b.hi(xl))-1.;z=0.      # lift shaft with cage and rope wheel
for e in(-2.2,2.2):
    for yy in(4.,8.): beam(S,(xl+e,yy,0),(xl+e,yy,top),.55)
for z in np.arange(3,top,4.2): [beam(S,(xl-2.2,yy,z),(xl+2.2,yy,z),.38) for yy in(4.,8.)];beam(S,(xl-2.2,4.,z),(xl+2.2,4.,z+4.2),.22)
S.m.box((xl,6,LV[2]+1.6),(3.4,3.2,3.4),I['red'],M=S.M);S.m.box((xl,4.35,LV[2]+1.6),(2.4,.12,2.4),I['lampw'],M=S.M);S.lamp(xl,2.6,LV[2]+1.8,160,W,.6);[S.m.cyl((xl+e,6,LV[2]+3),(xl+e,6,top-3),.07,.07,5,I['steel'],M=S.M) for e in(-.4,.4)];S.m.cyl((xl,5.7,top-3),(xl,6.3,top-3),1.9,1.9,20,I['rust'],M=S.M)
for i in range(120): x=S.r.uniform(-42,42);y=S.r.uniform(2.,float(S.depth(x))-.5);p_=(S.M@np.array([x,y,float(S.floor(x,y))+.15,1.]))[:3];D4.rock(S.m if i%3==0 else S.c,*p_,S.r.uniform(.3,1.6),S.r,I['gold' if i%4==0 else 'goldrock'])
S.out('goldmine',cM_,cK_,.34)
# ----- deep 10: middle-sized things in the beds
RK=[I['lime'],I['stone'],I['cave'],I['matrix'],I['drip'],I['dark']]
def mid(k,seed): sd,r,z,l,h,d=PL.LENS[k];return DP.Mid('us',sd,r,z,CUT_[sd],seed),l,h
for k in(0,5,10): S,l,h=mid(k,k+3);K.bedplate(S,l*1.02,h*1.05,I['matrix'],k);K.boulders(S,l*.93,h*.80,430,RK,.35,2.9);S.out(f'boulders{k}',DM,cM_,cK_)
for k in(1,11): S,l,h=mid(k,k+3);K.forest_f(S,l*.92,h*1.15,15,I['rust'],I['stone'],I['coal']);S.out(f'fossilforest{k}',DM,cM_,cK_)
for k in(2,13): S,l,h=mid(k,k+3);K.bedplate(S,l,h*1.05,I['dark'],k);K.spirals(S,l*.9,h*.8,110,I['boneb'],I['stone'],(.4,3.2));S.out(f'ammonites{k}',DM,cM_,cK_)
for k in(3,7,12): S,l,h=mid(k,k+3);K.seep(S,l*.95,15.,I['cave'],I['leaf'],I['stone'],I['fall'],S.r);S.out(f'seep{k}',DM,cM_,cK_)
for k,P in((4,[(-50,-9),(-22,1),(4,-3),(27,8),(50,6)]),(9,[(-42,10),(-15,2),(9,5),(42,-9)])): S,l,h=mid(k,k+3);K.vein(S,P,1.1,I['drip'],I['crystal'],I['gold'],90);[K.vein(S,[(a,P[j][1]),(a+13*e,P[j][1]+9*f),(a+30*e,P[j][1]+13*f)],.55,I['drip'],I['crystal'],I['gold'],26) for j,a,e,f in((1,P[1][0],1,1),(2,P[2][0],-1,-1),(3,P[3][0]-6,1,-1))];S.out(f'vein{k}',DM,cM_,cK_)
S,l,h=mid(8,11);K.bedplate(S,l*1.02,h*1.05,I['dark'],8);K.fossilbed(S,[(-22,1,.12,34,'raptor',1),(18,3.5,2.9,30,'raptor',1),(36,-4,.3,15,'raptor',-1),(-42,-4,.2,14,'raptor',1),(2,-6,-.1,13,'raptor',1)],I['boneb'],l,h);S.out('seabed',DM,cM_,cK_)
S,l,h=mid(6,9);K.logjam(S,l*.9,h*.8,44,I['rust'],I['stone']);S.out('logjam',DM,cM_,cK_)
# ----- deep done
log('deep features',A.tris())

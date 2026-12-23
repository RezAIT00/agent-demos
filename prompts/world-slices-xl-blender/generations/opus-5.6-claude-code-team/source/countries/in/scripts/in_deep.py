"""nine big features in the deep cut faces of the India wedge (CONTRACT point 11), all in in_MAIN, fine parts in in_CUT"""
import a4deepkit as K,a4finds as FD,a4deep as DP,a4mod as D4
from math import pi
# ------------ deep: materials
g=A.mat('ind2_kimb');p=g.obj();q=g.noise(p,.30,7,.68);v=g.voro(p,.55);vc=g.voro(p,.55,out='Color');c=g.mix(g.ramp(q,[(.25,(.050,.066,.070)),(.5,(.105,.128,.125)),(.75,(.175,.185,.165))]),g.mix((.07,.05,.045),(.26,.30,.25),vc.x),v.lt(.32)*.8);KB=g.out(g.bsdf(c,.85,g.bump(q,.2,.9)))
g=A.mat('ind2_coalburn');p=g.obj();q=g.noise(p,.5,7,.7);r1=(g.noise(p,.13,5,.7)-.5).abs();r2=(g.noise(p,.42,5,.7)-.5).abs();hot=g.noise(p,.045,3,.6).ss(.44,.62);e=(r1.ss(.030,.004)+r2.ss(.026,.004)*.7)*hot;lay=g.noise(g.xyz(p.x*.06,p.y*.06,p.z*1.3),1.,5,.7);c=g.mix(g.mix((.010,.010,.011),(.055,.050,.048),q.ss(.4,.7)),(.16,.075,.045),lay.ss(.60,.68)*.8);CB=g.out(g.adds(g.bsdf(c,g.map(q,.3,.7,.35,.8),g.bump(q,.2,.9)),g.shader('Emission',Color=g.mix((1.,.10,.012),(1.,.42,.08),e.ss(.4,1.)),Strength=e*(2.2+NIT.val(g,'in')*3.))))
g=A.mat('ind2_plaster');p=g.obj();q=g.noise(p,.5,6,.68);w_=g.noise(g.xyz(p.x*1.2,p.y*1.2,p.z*.12),1.,5,.6);PLS=g.out(g.bsdf(g.mix(g.mix((.48,.29,.17),(.60,.42,.27),g.attr('rnd')),(.13,.095,.07),(w_.ss(.52,.70)*.7+q.ss(.58,.72)*.5).clamp() if hasattr(q,'clamp') else w_.ss(.52,.70)*.8),.85,g.bump(q,.05,.7)))
g=A.mat('ind2_carved');p=g.obj();q=g.noise(p,.35,7,.68);w_=g.noise(g.xyz(p.x*.9,p.y*.9,p.z*.09),1.,5,.6);CV_=g.out(g.bsdf(g.mix(g.ramp((p.z*.07+q).frac(),[(0,(.25,.155,.095)),(.5,(.33,.215,.135)),(1,(.25,.155,.095))]),(.075,.055,.045),w_.ss(.54,.70)*.85),.92,g.bump(q,.16,.9)))
g=A.mat('ind2_ice');p=g.obj();q=g.noise(p,.35,6,.6);c=g.mix((.50,.60,.64),(.80,.84,.84),q.ss(.35,.65));ICE=g.out(g.mixs(g.bsdf(c,.18,g.bump(q,.12,.6),Specular_IOR_Level=.6),g.shader('BsdfTranslucent',Color=c),.3))
DMD=NIT.emit('ind2_diamond','in',(.75,.92,1.),5.,day=1.6);GEM=NIT.emit('ind2_ruby','in',(1.,.10,.12),4.,day=1.0)
KM=K.mats('in',NIT,dict(kimb=KB,burn=CB,plaster=PLS,carved=CV_,ice=ICE,diamond=DMD,ruby=GEM,basalt=M_bas,yellow=A.flat('ind2_yellow',(.62,.34,.03),.5),beryl=A.flat('ind2_beryl',(.05,.42,.24),.12)));DM,I=K.index(KM);cM_,cK_=cM,cC;BG={b.name:b for b in PL.BIG}
WA=(1.,.60,.27);CO_=(.70,.85,1.);GD=(1.,.74,.36)
def new(n): b=BG[n];return DP.Set('in',b,DM,CUT_[b.side])
def beam(S,a,b,w=.35,m='wood',B=None): (B or S.m).cyl(a,b,w*.62,w*.62,4,I[m],False,M=S.M,smooth=False)
def flood(S,x,y,z,p=260.,c=GD,h=3.,m='lampw'): S.m.box((x,y,z+h/2),(.10,.10,h),I['steel'],M=S.M);S.m.box((x,y,z+h),(.9,.35,.5),I[m],M=S.M);S.lamp(x,y-.3,z+h+.2,p,c,1.)
def diya(S,x,y,z,p=14.,s=.3): S.m.box((x,y,z+s*.8),(s*.55,s*.55,s*.9),I['lampw'],M=S.M);S.c.cyl((x,y,z),(x,y,z+s*.4),s*.5,s*.9,7,I['brick'],False,M=S.M);p and S.lamp(x,y-.3,z+.8,p,WA,.4)
def fg(S,x,y,z,yaw,act='stand',c=None,big=1.): S.fig(x,y,z,yaw,I['cloth'],I['skin'],I['cloth'] if S.r.random()<.55 else I['white'],S.r.uniform(1.5,1.78),act,c,big)
# ------------ deep 1: buried stepwell city, ten storeys around a round shaft
S=new('stepcity');b=S.b;S.shell(I['stone'],I['stone'],1.3,.8);ST=7.4;zb=1.2;yb=13.
for k in range(10):
    z=zb+ST*k;xs=[x for x in np.arange(-80,81,1.) if b.hi(x)>z+ST*.92 and b.lo(x)<z+1.2]
    if len(xs)<14: continue
    xa,xb=min(xs)+1,max(xs)-1;m=I['plaster'] if k%3==2 else I['stone']
    for u,v in((xa,-12.),(12.,xb)):
        if v-u<4: continue
        n=max(1,int(round((v-u)/4.7)));S.m.box(((u+v)/2,yb+2.6,z-.25),(v-u,8.2,.5),I['stone'],M=S.M,rnd=.4);K.archrow(S,S.m,u,v,yb,z,ST-.9,n,m,I['brick'],.8);S.m.box(((u+v)/2,yb-1.55,z+.55),(v-u,.14,.75),m,M=S.M)
        for i in range(n):
            x=u+(v-u)*(i+.5)/n
            if (i+k)%2==0: S.m.box((x,yb+1.7,z+3.3),(.4,.4,.6),I['lampw'],M=S.M);S.lamp(x,yb+1.2,z+3.2,34,WA,.4)
            if S.r.random()<.42: fg(S,x+S.r.uniform(-1.4,1.4),yb-.9,z,S.r.normal(0,.6),('stand','stand','point','walk')[int(S.r.integers(4))])
        for q in range(2): e=1 if u>0 else -1;x=S.r.uniform(u+3,v-3);h=1.5;S.m.box((x,yb-1.65,z-.7),(2.4,.08,1.9),I['cloth'],M=S.M) if k else None
t=np.linspace(0,2*pi,41)      # the shaft: ringed galleries, water, ropes and pots
for k in range(10):
    z=zb+ST*k
    if z>b.hi(0)-5: break
    S.m.grid(np.stack([np.c_[r_*np.cos(t),17.+r_*np.sin(t)*.95,0*t+z+h_] for r_,h_ in((8.2,-.5),(11.6,-.5),(11.6,.0),(8.2,.0),(8.0,.9),(8.25,.9),(8.2,-.5))]),I['stone'],smooth=False,flip=True,M=S.M)
    for a in np.linspace(.05*pi,.95*pi,8): S.m.cyl((9.6*math.cos(a),17+9.2*math.sin(a),z),(9.6*math.cos(a),17+9.2*math.sin(a),z+ST-.5),.42,.36,6,I['plaster'],False,M=S.M)
    for a in(.25*pi,.75*pi): S.m.box((9*math.cos(a),17+8.6*math.sin(a),z+3.6),(.4,.4,.6),I['lampw'],M=S.M);S.lamp(8.4*math.cos(a),17+8*math.sin(a),z+3.6,60,WA,.5)
S.m.add(np.r_[[(0,17,zb+1.6)],[(8.6*math.cos(a),17+8.4*math.sin(a),zb+1.6) for a in np.linspace(0,2*pi,25)]],tris=[(0,j,j+1) for j in range(1,25)],mat=I['water'],M=S.M);S.lamp(0,14,zb+3.5,200,(.45,.95,.9),1.)
for e in(-1,1):      # stairs that zigzag down in front of the galleries
    for k in range(9):
        z=zb+ST*k;n=19;x0,x1=(16,33) if k%2 else (33,16)
        if b.hi(e*33)<z+ST+2 or b.hi(e*16)<z+ST+2: break
        y=6.2+1.8*(k%2)
        for i in range(n): u=(i+.5)/n;S.m.box((e*(x0+(x1-x0)*u),y,z+ST*(i+1)/n-.35),(abs(x1-x0)/n+.06,2.6,.75),I['stone'],M=S.M,rnd=(i*.31)%1)
        S.m.box((e*x1+e*(1.6 if x1>x0 else -1.6),7.2,z+ST-.25),(3.6,5.8,.5),I['stone'],M=S.M);S.m.box((e*x1+e*(1.6 if x1>x0 else -1.6),10.9,z+ST-.25),(3.6,3.2,.5),I['stone'],M=S.M)
        for q in range(4): u=S.r.random();fg(S,e*(x0+(x1-x0)*u),y+S.r.uniform(-.8,.8),z+ST*u+.02,S.r.uniform(0,6),'walk')
        diya(S,e*x1,4.6,z+ST+.05,40,.5)
S.rubble(90,I['stone'],.4,2.2,10.);[fg(S,S.r.uniform(-70,70),S.r.uniform(3,6),float(S.floor(0,4))+.3,S.r.uniform(0,6)) for _ in range(0)]
for x in np.arange(-72,74,6.): D=S.floor(x,5.);diya(S,x,4.2,float(S.floor(x,4.2)),46,.5);fg(S,x+2,5.,float(S.floor(x+2,5.)),S.r.uniform(0,6),('sit','stand')[int(x)%2])
S.out('stepcity',cM_,cK_,.34)
# ------------ deep 2: rock-cut temple hall with two rows of carved pillars, ribs, a stupa and a seated giant
S=new('cavetemple');b=S.b;S.shell(I['carved'],None,1.1,.45);fl=.6
S.m.box((0,17,fl-.6),(150,33,1.2),I['carved'],M=S.M)
for x in np.arange(-67.5,68,7.5):
    H=float(b.hi(x))-1.
    if H<16: continue
    h=min(H-3.,19.+0.*x)
    for y,w in((5.2,1.75),(19.5,1.6)):
        if abs(x)<14 and y>10: continue
        if y>S.depth(x)-3: continue
        K.pillar(S,S.m,x,y,fl,fl+h,w,I['carved'])
    a=np.linspace(0,pi,13);R=[(x,12.4-7.8*math.cos(q),fl+h+min(8.5,H-h-1.)*math.sin(q)) for q in a];S.m.tube(R,.42,5,I['wood'],M=S.M)
    diya(S,x+3.7,4.,fl,62,.55);diya(S,x,8.,fl,0,.55);S.lamp(x+3.7,15.,fl+4.,120,WA,1.)
for e in(-1,1): S.m.box((e*41,5.2,fl+20.2),(54,2.4,1.5),I['carved'],M=S.M);S.m.box((e*41,19.5,fl+20.2),(54,2.2,1.5),I['carved'],M=S.M)
K.seated(S,0,25.,fl+3.,25.,I['gold'],I['carved'],I['gold'],I['carved']);S.m.box((0,25,fl+1.5),(32,16,3.),I['carved'],M=S.M);S.lamp(-9,12,fl+7,900,GD,1.5);S.lamp(9,12,fl+7,900,GD,1.5);S.lamp(0,16,fl+27,300,(1.,.5,.25),1.)
for e in(-1,1):
    K.elephant(S,S.m,e*21,9.5,fl,pi+e*.35,2.1,I['carved'],I['boneb'],I['red']);K.seated(S,e*30,27.5,fl+1.,11.,I['carved'],I['carved'],None,I['carved']);S.lamp(e*30,20.,fl+4,260,WA,1.);K.seated(S,e*52,24.,fl+1.,9.,I['carved'],I['carved'],None,I['carved']);S.lamp(e*52,17.,fl+4,220,WA,1.)
for i in range(70): x=S.r.uniform(-60,60);y=S.r.uniform(7.5,17);fg(S,x,y,fl,S.r.normal(pi if abs(x)<20 else 0,.7)+pi*0,('sit','sit','stand','walk')[i%4],.18 if i%3 else None)
for i in range(60): a=i/60*2*pi;diya(S,15*math.cos(a),12+4.4*math.sin(a),fl,26 if i%4==0 else 0,.42)
S.rubble(40,I['carved'],.4,1.8,4.);S.out('cavetemple',cM_,cK_,.30)
# ------------ deep 3: diamond pipe with benches, trucks and a hoist
S=new('diamonds');b=S.b;S.shell(I['kimb'],None,1.05,1.2);BN=[(-58,171),(-45,148.5),(-33,117.5),(-22.5,81),(-12.5,41),(0,0),(14.5,47),(25.5,91),(37.5,129),(50.5,158)]
def truck(S,x,y,z,a,s=1.):
    M=S.M@A.rotz(a,(x,y,z),s);B=S.m;[B.cyl((e*1.9,q,1.1),(e*2.7,q,1.1),1.1,1.1,14,I['black'],True,M=M) for e in(-1,1) for q in(-2.3,2.5)];B.box((0,0,1.6),(3.2,8.,.8),I['yellow'],M=M);B.box((0,3.2,3.2),(4.4,2.2,2.6),I['yellow'],bev=.2,M=M);B.box((.9,4.35,3.6),(1.8,.1,1.),I['glass'],M=M);B.add([(-2.4,-4.4,2.4),(2.4,-4.4,2.4),(2.4,2.,2.4),(-2.4,2.,2.4),(-2.9,-5.,4.6),(2.9,-5.,4.6),(2.9,3.8,4.9),(-2.9,3.8,4.9)],quads=[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(0,3,2,1)],mat=I['yellow'],M=M);K.blob(S,B,(0,-1.,4.5),(2.4,3.6,1.2),I['kimb'],M=M,n=(6,10));[B.box((e*1.6,4.4,2.1),(.6,.15,.4),I['lampw'],M=M) for e in(-1,1)]
for i,(x,l) in enumerate(BN):
    y=7.;z=float(S.floor(x,y));flood(S,x-3.,3.5,float(S.floor(x-3,3.5)),700,(1.,.86,.62),5.);S.lamp(x+2,9.,z+9.,420,GD,1.2)
    if i!=5: truck(S,x,y,z+.1,pi/2 if i%2 else -pi/2,1.05)
    for _ in range(4): fg(S,x+S.r.uniform(-4,4),S.r.uniform(2.6,5),z+.1,S.r.uniform(0,6),('stand','point','walk')[_%3],.18)
for i in range(520):      # diamonds in the blue ground
    x=S.r.uniform(-64,64);D=float(S.depth(x));y=S.r.uniform(1.5,D-.6);zf=float(S.floor(x,y));up=S.r.random()<.55;r_=S.r.uniform(.16,.55)+(1.1*S.r.random() if i%14==0 else 0);z=zf+r_*.4 if not up else S.r.uniform(zf+1,float(b.hi(x))-1);y=y if not up else D-S.r.uniform(-.4,.6);B=S.m if r_>.42 else S.c;B.add([(x,y,z+r_),(x,y,z-r_),(x+r_*.8,y,z),(x-r_*.8,y,z),(x,y+r_*.8,z),(x,y-r_*.8,z)],tris=[(0,2,4),(0,4,3),(0,3,5),(0,5,2),(1,4,2),(1,3,4),(1,5,3),(1,2,5)],mat=I['diamond' if i%9 else 'ruby'],M=S.M);i%26==0 and S.lamp(x,y-1.,z,34,CO_ if i%9 else (1.,.3,.3),.5)
hx=0.;top=float(b.hi(hx))-2.      # hoist tower through the middle
for e in(-2.6,2.6):
    for y in(12.,17.): beam(S,(hx+e,y,0),(hx+e,y,top),.6,'steel')
for z in np.arange(4,top,7.): [beam(S,(hx-2.6,y,z),(hx+2.6,y,z),.35,'steel') for y in(12.,17.)];beam(S,(hx-2.6,12.,z),(hx+2.6,12.,z+7),.25,'steel');int(z/7)%3==0 and (S.m.box((hx+2.9,11.6,z),(.5,.5,.6),I['lampw'],M=S.M),S.lamp(hx+3.4,10.6,z,130,WA,.6))
S.m.box((hx,14.5,64),(4.4,4.2,5.),I['yellow'],M=S.M);S.lamp(hx,11,64,160,WA,.7)
for (xa,la),(xb_,lb) in((BN[3],BN[4]),(BN[7],BN[6]),(BN[1],BN[2])): P=[(xa+(xb_-xa)*u,10.5,float(la+(lb-la)*u)+3.2) for u in np.linspace(0,1,9)];S.m.grid(np.stack([[(p_[0],p_[1]+e,p_[2]) for p_ in P] for e in(-1.1,1.1)]),I['black'],smooth=False,M=S.M);[S.m.tube([(p_[0],p_[1]+e,p_[2]-.4) for p_ in P],.22,5,I['yellow'],M=S.M) for e in(-1.2,1.2)]
S.rubble(150,I['kimb'],.4,2.4);S.out('diamonds',cM_,cK_,.30)
# ------------ deep 4: flooded palace, boats, lamps on the water
S=new('floodpalace');b=S.b;S.shell(I['cave'] if 'cave' in I else I['stone'],I['sand'],1.2,1.);WZ=7.
xs=[x for x in np.arange(-86,86.5,.5) if b.lo(x)<WZ-.1 and b.hi(x)>WZ+.5];xa,xb=min(xs),max(xs);K.pool(S,(xa,xb),(.45,38.),WZ,I['water'],(60,20))
X=np.linspace(xa,xb,90);S.m.grid(np.stack([[(x,max(float(S.y0(np.array([x]),np.array([z_]))[0]),.25)+.15,z_) for x,z_ in zip(X,WZ+(np.minimum(b.lo(X)-.2,WZ)-WZ)*v)] for v in np.linspace(0,1,5)]),I['water'],smooth=True,M=S.M)
for lv,(hw,h,y,n) in enumerate(((56,8.2,22.,19),(44,7.2,24.,15),(26,6.6,26.,9))):
    z=WZ-1.4+(0,8.4,15.8)[lv];S.m.box((0,y+6,z+h/2),(2*hw-.6,9.,h),I['plaster'],M=S.M);K.archrow(S,S.m,-hw,hw,y,z,h,n,I['plaster' if lv%2 else 'white'],None,1.3)
    for i in range(n): x=-hw+2*hw*(i+.5)/n;S.m.box((x,y+1.45,z+h*.36),(1.5,.1,h*.42),I['lampw' if (i*5+lv)%3 else 'black'],M=S.M);(i+lv)%2==0 and S.lamp(x,y-1.6,z+h*.5,70,WA,.6);S.r.random()<.4 and fg(S,x+.9,y+.5,z+.15,S.r.normal(0,.5))
    for x in np.linspace(-hw,hw,5 if lv<2 else 3): K.chhatri(S,x,y+2.4,z+h+.3,4.2 if lv<2 else 5.,7.,I['white'],I['gold' if lv==2 else 'white'],I['gold'])
D4.lathe(S.m,[(6.6,WZ+21),(6.8,WZ+23.5),(7.4,WZ+26.5),(7.0,WZ+30),(5.2,WZ+33.5),(2.4,WZ+36),(.7,WZ+37.2),(.3,WZ+38)],I['white'],28,M=S.M@K.T(0,31));D4.lathe(S.m,[(.3,WZ+37.6),(.9,WZ+38.6),(.3,WZ+39.6),(.05,WZ+41)],I['gold'],10,M=S.M@K.T(0,31));S.lamp(-8,21,WZ+27,420,GD,1.);S.lamp(8,21,WZ+27,420,GD,1.)
S.m.box((0,11.,WZ-.2),(15,8.,1.4),I['white'],M=S.M);K.chhatri(S,0,11.,WZ+.5,7.5,12.5,I['white'],I['gold'],I['gold']);S.lamp(0,8.,WZ+4,200,WA,.7);[K.chhatri(S,e*6.2,11.,WZ+.5,2.6,5.,I['white'],I['white'],I['gold']) for e in(-1,1)];S.m.box((0,17.5,WZ+.1),(3.4,7.,.7),I['white'],M=S.M);[fg(S,S.r.uniform(-6,6),S.r.uniform(8,14),WZ+.5,S.r.uniform(0,6),('sit','stand')[i%2]) for i in range(12)]
for i in range(16):      # boats
    x=S.r.uniform(-62,62);y=S.r.uniform(3.,17.)
    if abs(x)<11 and y>4.5: continue
    a=S.r.uniform(-.5,.5)+pi/2*(i%2);M=S.M@A.rotz(a,(x,y,WZ-.1));u=np.linspace(-1,1,9);S.m.grid(np.stack([[(e*.95*(1-t_**4)**.5*q,t_*3.6,.75+.7*t_**4-(1-q)*.65) for t_ in u] for e,q in((-1,1.),(-1,.72),(-1,.25),(1,.25),(1,.72),(1,1.))]),I['cloth'],smooth=False,M=M,rnd=S.r.random());p_=(np.linalg.inv(S.M)@M@np.array([0,0,0,1.]))[:3]
    for q in(-1.3,.2,1.6): fg(S,p_[0]-q*math.sin(-a)*-1,p_[1]+q*math.cos(a),WZ+.25,a+S.r.normal(0,.5),'sit')
    diya(S,p_[0],p_[1],WZ+.8,60,.5)
for i in range(150): x=S.r.uniform(xa+2,xb-2);y=S.r.uniform(1.5,20);(abs(x)>9 or y<6) and diya(S,x,y,WZ+.02,13 if i%4==0 else 0,.36)
for e in(-1,1):
    for k in range(9): S.m.box((e*(63+k*1.5),12+0*k,WZ-1.2+k*.8),(3.,16.,.8),I['stone'],M=S.M,rnd=(k*.37)%1);k%2==0 and [fg(S,e*(63+k*1.5),S.r.uniform(5,18),WZ-.8+k*.8,-e*pi/2,('sit','stand','walk')[int(S.r.integers(3))]) for _ in range(3)]
K.forest(S,I['drip'],40,0,lambda x,y:y<30 or abs(x)<30,hk=(.05,.2));S.out('floodpalace',cM_,cK_,.32)
# ------------ deep 5: treasure vaults
S=new('treasure');b=S.b;S.shell(I['brick'],I['stone'],1.1,.35);XW=[-70,-47,-24,0,24,47,69]
def heap(S,x,y,rx,ry,h,m='gold'):
    u=np.linspace(-1,1,25);v=np.linspace(-1,1,13);U,V=np.meshgrid(u,v,indexing='ij');q=np.clip(1-np.sqrt(U*U+V*V),0,1);Z=h*q**.85+(q>0)*(.35*wd.fbm(U*7+x,V*7,4,5)+.12*wd.fbm(U*25,V*25,2,6));Xg,Yg=x+U*rx,y+V*ry;S.m.grid(np.stack([Xg,Yg,S.floor(Xg,Yg)-.12+Z],-1),I[m],smooth=False,flip=False,M=S.M)
    for _ in range(int(16*h)):
        a,q_=S.r.uniform(-1,1),S.r.uniform(-1,1);k=max(0,1-math.hypot(a,q_));X_,Y_=x+a*rx,y+q_*ry;Z_=float(S.floor(X_,Y_))+h*k**.85;(S.m if _%3==0 else S.c).box((X_,Y_,Z_+.15),S.r.uniform(.25,.8,3),I[('gold','gold','ruby','gold','diamond','beryl')[int(S.r.integers(6))]],rz=S.r.uniform(0,3),M=S.M)
for i,x in enumerate(XW):
    H=float(b.hi(x))
    if H<14: continue
    S.m.box((x,14.,H*.5),(3.2,22.,H+2),I['stone'],M=S.M);[S.m.box((x,1.6+0*k,2+k*1.6),(3.5,1.2,1.35),I['stone'],M=S.M,rnd=(k*.41)%1) for k in range(int(H/1.6))]
for i,(u,v) in enumerate(zip(XW[:-1],XW[1:])):
    c=(u+v)/2;w=v-u;H=float(b.hi(c));f0=float(S.floor(c,14));S.lamp(c-4,4.,f0+7,360,GD,1.);S.lamp(c+5,12.,f0+9,300,WA,1.);a=np.linspace(0,pi,15)
    for y in(3.,11.,19.): S.m.tube([(c+(w*.5-1.8)*math.cos(q),y,f0+H*.50+(H*.40)*math.sin(q)) for q in a],.62,5,I['stone'],M=S.M)
    if i in(0,3): heap(S,c-1,12,9.5,9.,7.5);K.seated(S,c,20.5,f0+1.5,13.,I['gold'],I['gold'],I['gold'],I['gold'])
    elif i==1: K.elephant(S,S.m,c-4.5,15,f0,pi+.2,2.3,I['gold'],I['boneb'],I['ruby']);K.elephant(S,S.m,c+5,15,f0,pi-.2,2.3,I['gold'],I['boneb'],I['ruby']);heap(S,c,6,8.,3.6,2.6)
    elif i==2:      # the sealed door with two cobras
        S.m.cyl((c,21.5,f0+9),(c,20.4,f0+9),8.2,8.2,40,I['gold'],True,M=S.M);[S.m.tube([(c+r_*math.cos(q),20.2,f0+9+r_*math.sin(q)) for q in np.linspace(0,2*pi,41)],.28,5,I['steel'],M=S.M) for r_ in(7.4,5.2,3.)];[S.m.tube([(c+e*(1.2+1.3*math.sin(q*1.7)),19.6-.05*q,f0+3.+q*1.15) for q in np.linspace(0,9.4,26)],np.linspace(.30,.62,26),7,I['steel'],M=S.M) for e in(-1,1)];[K.blob(S,S.m,(c+e*1.3,19.2,f0+14.4),(1.5,.45,1.7),I['steel']) for e in(-1,1)];heap(S,c-6,9,4.2,4.5,3.);heap(S,c+6.5,8,4.,4.,2.6)
    else:
        for k in range(16): x_=c+S.r.uniform(-w*.36,w*.36);y_=S.r.uniform(4,20);s=S.r.uniform(1.,2.);z_=float(S.floor(x_,y_));(S.m.box((x_,y_,z_+.5*s),(1.7*s,1.1*s,1.*s),I['wood'],M=S.M),S.m.box((x_,y_,z_+1.05*s),(1.5*s,.9*s,.35*s),I['gold'],M=S.M)) if k%2 else D4.lathe(S.m,[(.3*s,0),(.8*s,.5*s),(.85*s,1.*s),(.4*s,1.7*s),(.5*s,1.9*s),(0,1.95*s)],I['gold'],12,M=S.M@K.T(x_,y_,z_))
        heap(S,c,15,8.,6.,5.)
    [fg(S,c+S.r.uniform(-7,7),S.r.uniform(2.4,4.5),float(S.floor(c,3)),S.r.uniform(0,6),('stand','point','up')[_%3]) for _ in range(3)];[diya(S,c+q,2.6,float(S.floor(c+q,2.6)),40,.5) for q in(-w*.33,0,w*.33)]
S.rubble(50,I['brick'],.3,1.4,6.);S.out('treasure',cM_,cK_,.24)
# ------------ deep 6: ice linga in a cave with a lake of lamps
S=new('linga');b=S.b;S.shell(I['basalt'],None,1.25,1.4);WZ=float(np.median([S.floor(x,14) for x in range(-50,54,4)]))+1.0
S.m.add(np.r_[[(0,17,WZ)],[(60*math.cos(a)*(1+.08*math.sin(a*5)),17+14.5*math.sin(a)*(1+.06*math.sin(a*3)),WZ) for a in np.linspace(0,2*pi,61)]],tris=[(0,j,j+1) for j in range(1,61)],mat=I['water'],M=S.M,smooth=True)
D4.lathe(S.m,[(15,WZ-.5),(15,WZ+.8),(13.6,WZ+.8),(13.6,WZ+2.),(12.2,WZ+2.),(12.2,WZ+3.2),(8.6,WZ+3.4),(9.6,WZ+5.),(9.8,WZ+6.),(7.2,WZ+6.2)],I['stone'],36,smooth=False,M=S.M@K.T(3,21));u=np.linspace(0,1,18);D4.lathe(S.m,[(6.2*(1+.05*math.sin(a*19)+.03*math.sin(a*41))*(1 if a<.72 else math.sqrt(max(0,1-((a-.72)/.28)**2))+.001),WZ+5.8+33*a) for a in u],I['ice'],30,M=S.M@K.T(3,21))
for k,(z,c_) in enumerate(((WZ+14,0),(WZ+17.5,1),(WZ+21,0))): a=np.linspace(0,2*pi,29);S.m.tube([(3+6.7*math.cos(q),21+6.7*math.sin(q),z-1.2*abs(math.sin(q*3))) for q in a],.42,6,I['cloth' if c_ else 'gold'],M=S.M)
S.lamp(-9,9,WZ+8,900,(.62,.85,1.),1.5);S.lamp(15,9,WZ+8,900,(.62,.85,1.),1.5);S.lamp(3,8,WZ+30,500,(.8,.9,1.),1.5);S.lamp(3,30,WZ+20,300,(1.,.5,.2),1.)
for i in range(330): a=S.r.uniform(0,2*pi);q=S.r.uniform(.2,.96)**.6;x,y=60*q*math.cos(a),17+14*q*math.sin(a);math.hypot(x-3,y-21)>15.6 and diya(S,x,y,WZ+.02,17 if i%6==0 else 0,.42)
for i in range(40): a=i/40*2*pi;diya(S,3+13*math.cos(a),21+13*math.sin(a),WZ+2.,24 if i%4==0 else 0,.45)
K.walk(S,[(3,2.4,WZ+.9),(3,6.4,WZ+.9)],3.4,I['stone'],I['gold'],I['lampw'],3.,40.);[fg(S,3+S.r.uniform(-9,9),21-S.r.uniform(9.4,11.5),WZ+3.2,S.r.normal(0,.4),('stand','sit','up')[i%3],.18 if i%2 else None) for i in range(18)];[fg(S,x,3.2+S.r.uniform(-.6,1.2),float(S.floor(x,3.2)),S.r.normal(0,.8),('sit','stand','walk')[i%3]) for i,x in enumerate(np.linspace(-70,72,30))]
K.forest(S,I['drip'],150,18,lambda x,y:math.hypot(x-3,y-19)<17 or (y<20 and abs(x)<48))
for x in(-26,-13,19,32): zt=float(b.hi(x));S.m.cyl((x,12,zt),(x,12,WZ+13),.08,.08,4,I['steel'],M=S.M);D4.lathe(S.m,[(2.,WZ+9.4),(1.8,WZ+10.2),(1.3,WZ+11.6),(.9,WZ+12.8),(0,WZ+13.2)],I['gold'],16,M=S.M@K.T(x,12))
S.rubble(90,I['basalt'],.4,2.8);S.out('linga',cM_,cK_,.22)
# ------------ deep 7: reclining giant (rim)
S=new('buddha');b=S.b;S.shell(I['carved'],None,1.2,.5);B=S.m;zf=float(np.median(S.floor(np.arange(-50,50,5.),16.)))+3.;S.m.box((0,17,zf-1.8),(132,13,3.6),I['carved'],M=S.M)
u=np.linspace(0,1,60);X=-34+92*u;R=np.interp(u,[0,.05,.16,.30,.46,.60,.75,.90,.97,1.],[3.6,6.4,7.4,6.6,7.3,6.0,4.9,3.9,3.4,2.9])*(1+.016*np.sin(u*190));Y_=17+.6*np.sin(u*6);t=np.linspace(0,2*pi,22);B.grid(np.stack([np.c_[0*t+x,y+r_*.80*np.cos(t),zf+r_*.92+r_*np.sin(t)*.95] for x,y,r_ in zip(X,Y_,R)]),I['gold'],smooth=True,flip=True,M=S.M,rnd=.5)
B.tube([(-32,13.5,zf+12.4),(-14,10.8,zf+12.6),(6,10.8,zf+12.4),(22,11.5,zf+11.)],[2.4,2.3,1.9,1.5],12,I['gold'],M=S.M);K.blob(S,B,(25,11.6,zf+10.6),(3.6,1.3,1.2),I['gold']);B.tube([(-31,14,zf+4),(-40,11,zf+1.8),(-47,12,zf+5.5)],[2.6,2.2,1.8],12,I['gold'],M=S.M)
K.blob(S,B,(-47,16.5,zf+10.),(6.4,6.2,6.8),I['gold'],n=(16,24));K.blob(S,B,(-49.5,17.6,zf+11.4),(6.8,6.6,7.),I['dark'],n=(14,22),f=lambda a,q:1+.025*np.sin(a*26)*np.sin(q*26));K.blob(S,B,(-56.8,17.6,zf+13.),(2.6,2.8,2.8),I['dark']);B.tube([(-45.5,10.8,zf+11.8),(-44.,9.4,zf+10.2),(-43.6,10.,zf+9.6)],[.4,.9,.6],7,I['gold'],M=S.M);[K.blob(S,B,(-46.4+e*2.0*0-.4,10.6,zf+11.+e*2.2),(.5,.4,1.25),I['black'],n=(6,10)) for e in(-1,1)];K.blob(S,B,(-42.4,11.1,zf+10.),(.4,.5,1.5),I['red'],n=(6,10));S.m.box((-49,17,zf+1.6),(16,9,3.4),I['cloth'],bev=1.,M=S.M,rnd=.2)
for e in(-1,1): K.blob(S,B,(60.5,16.4+e*1.9,zf+5.4),(1.5,1.7,4.6),I['gold'])
for x in(-62,-20,18,62): h=float(b.hi(x))-float(S.floor(x,5.))-.5;h>12 and K.pillar(S,S.m,x,5.,float(S.floor(x,5.)),float(S.floor(x,5.))+h,1.7,I['carved'])
for x in(-50,-28,-6,16,38,58): S.lamp(x,6.,zf+8.,560,GD,1.5);S.lamp(x,24.,zf+20,150,(1.,.45,.2),1.5)
for i in range(110): x=-66+i*1.2;diya(S,x,8.2+.8*(i%2),float(S.floor(x,8.2)),24 if i%6==0 else 0,.42)
for i in range(60): x=S.r.uniform(-64,64);y=S.r.uniform(2.4,7.4);fg(S,x,y,float(S.floor(x,y)),S.r.normal(0,.5),('sit','sit','stand','up')[i%4],.18 if i%2 else None)
S.rubble(30,I['carved'],.3,1.6,4.);S.out('buddha',cM_,cK_,.52)
# ------------ deep 8: temple cut from one rock, standing in its pit (rim)
S=new('kailasa');b=S.b;S.shell(I['basalt'],None,1.2,.7);fl=.4;B=S.m;y=18.
for i,x in enumerate(np.arange(-39,40,6.)): K.elephant(S,B,x,y-9.6,fl,pi,1.55,I['carved'],I['carved'])
bx=lambda c,d,m='carved',**k:B.box((c[0],c[1],c[2]+fl),d,I[m],M=S.M,**k)
bx((0,y,4.2),(86,17,8.4));bx((0,y,8.8),(88,18.4,.9));[bx((x,y-8.6,6.4),(1.1,1.4,4.),rnd=.3) for x in np.arange(-42,43,3.)]
bx((-14,y,13.),(44,14,8.));K.archrow(S,B,-35,7,y-8.2,fl+9.2,7.4,10,I['carved'],None,1.2);bx((-14,y,17.6),(47,16.6,1.));[K.chhatri(S,x,y-6.4,fl+18.,3.2,4.6,I['carved'],I['carved'],I['gold'],S.m) for x in np.arange(-34,8,5.8)];bx((-14,y+1,20.),(30,9,4.))
z=9.
for k in range(8): w=24-2.45*k;h_=4.6-.18*k;bx((22,y,z+h_/2),(w,w*.74,h_));bx((22,y,z+h_-.35),(w+1.5,w*.74+1.3,.7),rnd=.3);[bx((22+e*(w/2-1.2)*q,y-w*.37-.35,z+h_*.42),(1.7,1.,h_*.72),rnd=.6) for e in(-1,1) for q in(1.,.5,.02)][:0];[K.blob(S,B,(22+q*w*.5,y-w*.37-.2,fl+z+h_*.9),(1.05,.8,1.5),I['carved'],n=(6,8)) for q in(-.95,-.6,-.2,.2,.6,.95)];z+=h_
D4.lathe(B,[(4.2,fl+z),(5.2,fl+z+1.4),(4.8,fl+z+3.),(2.4,fl+z+4.6),(.8,fl+z+5.2)],I['carved'],16,M=S.M@K.T(22,y));D4.lathe(B,[(.6,fl+z+5.),(1.2,fl+z+5.9),(.4,fl+z+6.8),(.05,fl+z+7.8)],I['gold'],10,M=S.M@K.T(22,y))
for x in(-50,50): h=min(24.,float(b.hi(x))-6.);[bx((x,8.,h*(k+.5)/5),(3.4-.3*k,3.4-.3*k,h/5-.4)) for k in range(5)];[bx((x,8.,h*(k+1)/5-.2),(4.-.3*k,4.-.3*k,.5),rnd=.3) for k in range(5)];K.blob(S,B,(x,8.,fl+h+1.),(1.3,1.3,1.5),I['gold'])
for lv in range(2):
    for u,v in((-60,-44),(44,62)): K.archrow(S,B,u,v,22.+0*lv,fl+7.5*lv,6.6,4,I['carved'],I['black'],1.4)
for x in(-46,-30,-14,2,18,34,48): S.lamp(x,3.6,fl+6.,420,GD,1.2);S.lamp(x,30.,fl+14,200,(1.,.5,.24),1.2)
S.lamp(22,4.,fl+26,700,GD,1.5);S.lamp(-14,5.,fl+24,420,GD,1.5);S.lamp(22,6.,fl+44,260,WA,1.)
for x in np.arange(-42,43,3.): diya(S,x,y-9.,fl+9.25,22 if int(x)%2 else 0,.5)
for i in range(70): x=S.r.uniform(-62,64);y_=S.r.uniform(2.4,6.6);fg(S,x,y_,float(S.floor(x,y_)),S.r.uniform(0,6),('stand','walk','point','sit')[i%4])
S.rubble(60,I['basalt'],.3,2.);S.out('kailasa',cM_,cK_,.62)
# ------------ deep 9: burning coal seam (rim)
S=new('coalfire');b=S.b;S.shell(I['burn'],None,1.15,1.3)
for x in(-58,-40,-23,-5,13,31,50):
    y=S.r.uniform(8,15);zf=float(S.floor(x,y));zt=float(b.hi(x));u=np.linspace(0,1,8);w=S.r.uniform(3.2,5.);t=np.linspace(0,2*pi,15);B=S.m;B.grid(np.stack([np.c_[x+w*(.7+.9*abs(a-.5)**1.6*2)*np.cos(t)*(1+.14*np.sin(3*t+a*5)),y+w*.8*(.7+.9*abs(a-.5)**1.6*2)*np.sin(t)*(1+.12*np.sin(4*t)),0*t+zf-.5+(zt-zf+1.5)*a] for a in u]),I['burn'],smooth=False,flip=True,M=S.M)
    S.lamp(x+w*1.5,y-3,zf+2.,240,(1.,.22,.04),1.5)
for i in range(26): x=S.r.uniform(-66,66);y=S.r.uniform(6,float(S.depth(x))*.9);zf=float(S.floor(x,y));q=S.r.uniform(.8,2.6);K.blob(S,S.m,(x,y,zf),(q*1.5,q*1.2,q*.6),I['burn'],n=(6,10));S.m.box((x,y,zf+q*.5),(q*.9,q*.7,.3),I['ember'],rz=S.r.uniform(0,3),M=S.M);S.lamp(x,y-1,zf+q+1.,110,(1.,.24,.04),.8)
P=[(x,4.6,float(S.floor(x,4.6))+.2) for x in np.linspace(-72,72,37)]
for e in(-.7,.7): S.m.tube([(a,c_+e,z_) for a,c_,z_ in P],.08,4,I['rust'],M=S.M)
for x in np.arange(-72,72,1.): S.c.box((x,4.6,float(S.floor(x,4.6))+.1),(.22,2.2,.14),I['wood'],M=S.M)
for i,x in enumerate(np.arange(-46,30,3.3)): z=float(S.floor(x,4.6));S.m.box((x,4.6,z+1.1),(2.6,1.7,1.2),I['rust'],bev=.08,M=S.M);K.blob(S,S.m,(x,4.6,z+1.7),(1.15,.75,.55),I['coal'],n=(5,9));[S.c.cyl((x+a,3.85,z+.35),(x+a,3.98,z+.35),.32,.32,9,I['steel'],M=S.M) for a in(-.8,.8)]
for i in range(56):
    x=S.r.uniform(-66,66);y=S.r.uniform(2.3,9.);z=float(S.floor(x,y));fg(S,x,y,z,S.r.uniform(0,6),('walk','stand','up','sit')[i%4])
    if i%4==2: S.m.cyl((x,y,z+1.95),(x,y,z+2.3),.28,.42,8,I['wood'],True,M=S.M);K.blob(S,S.m,(x,y,z+2.35),(.38,.38,.25),I['coal'],n=(4,7))
for i,x in enumerate(np.arange(-66,68,9.)): zt=float(b.hi(x));z=float(S.floor(x,7.));beam(S,(x-2.6,7,z),(x-2.2,7,zt),.6);beam(S,(x+2.6,7,z),(x+2.2,7,zt),.6);beam(S,(x-3,7,zt-1.2),(x+3,7,zt-1.2),.6);S.m.box((x,6.5,zt-2.),(.35,.35,.5),I['lampw'],M=S.M);S.lamp(x,5.8,zt-2.4,130,WA,.6)
S.rubble(150,I['coal'],.3,2.2);S.out('coalfire',cM_,cK_,.18)
# ------------ deep 10: middle-sized things in the beds
RK=[I['stone'],I['brick'],I['lime'],I['carved'],I['drip'],I['basalt']]
def mid(k,seed): sd,r,z,l,h,d=PL.LENS[k];return DP.Mid('in',sd,r,z,CUT_[sd],seed),l,h
for k in(0,7,10): S,l,h=mid(k,k+3);K.bedplate(S,l*1.02,h*1.05,I['matrix'],k);K.boulders(S,l*.93,h*.80,400,RK,.35,2.9);S.out(f'boulders{k}',DM,cM_,cK_)
for k in(1,5): S,l,h=mid(k,k+3);K.forest_f(S,l*.92,h*1.15,16,I['rust'],I['stone'],I['coal']);S.out(f'fossilforest{k}',DM,cM_,cK_)
for k in(2,12): S,l,h=mid(k,k+3);K.bedplate(S,l,h*1.05,I['matrix'],k);K.eggs(S,l*.95,h*.8,15,I['boneb'],I['white']);S.out(f'eggs{k}',DM,cM_,cK_)
for k in(3,8): S,l,h=mid(k,k+3);K.bedplate(S,l,h*1.05,I['dark'],k);K.spirals(S,l*.9,h*.8,110,I['boneb'],I['stone'],(.4,3.2));S.out(f'ammonites{k}',DM,cM_,cK_)
for k,P in((4,[(-44,-9),(-20,1),(4,-3),(24,7),(44,5)]),(9,[(-42,10),(-15,2),(9,5),(42,-9)])): S,l,h=mid(k,k+3);K.vein(S,P,1.1,I['drip'],I['beryl'],I['crystal'],90);[K.vein(S,[(a,P[j][1]),(a+13*e,P[j][1]+9*f),(a+30*e,P[j][1]+13*f)],.55,I['drip'],I['beryl'],I['crystal'],26) for j,a,e,f in((1,P[1][0],1,1),(2,P[2][0],-1,-1))];S.out(f'vein{k}',DM,cM_,cK_)
S,l,h=mid(6,11);K.bedplate(S,l*1.02,h*1.05,I['matrix'],8);K.fossilbed(S,[(-18,1,.08,46,'sauropod',1),(26,2.5,2.95,26,'raptor',1),(38,-4,.3,13,'raptor',-1)],I['boneb'],l,h);S.out('dino',DM,cM_,cK_)
S,l,h=mid(11,9);K.logjam(S,l*.9,h*.8,40,I['rust'],I['stone']);S.out('logjam',DM,cM_,cK_)
S,l,h=mid(13,9);K.seep(S,l*.8,15.,I['stone'],I['leaf'],I['stone'],I['fall'],S.r);S.out('seep',DM,cM_,cK_)
for i,(sd,r,l,h,n) in enumerate((('in',540,16,30,7),('out',704,17,30,7),('rim',-96,15,26,6),('out',420,10,22,4))): S=DP.Mid('in',sd,r,topz(sd,r),CUT_[sd],i+21);K.roots(S,l,h,n,I['wood']);S.out(f'roots{i}',DM,cM_,cK_)
# ------------ deep done
log('deep features',A.tris())

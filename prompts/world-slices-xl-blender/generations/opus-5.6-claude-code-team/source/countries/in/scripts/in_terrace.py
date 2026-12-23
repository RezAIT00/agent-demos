"""CP2: life on the big sandstone terrace beside the Taj, on the forecourt and along the garden walls. Runs after in_water.py (needs MI slots of in_fill1, cast() of in_life)"""
rt=np.random.default_rng(515);TF=lambda s,q,z=0.,h=0.: (lambda x,y:np.array([[math.cos(RA+h),-math.sin(RA+h),0,x],[math.sin(RA+h),math.cos(RA+h),0,y],[0,0,1,z],[0,0,0,1.]]))(*Y.xy(s,q))      # local x along the axis of the garden
GF=Y.GZ-.12;nT=0;S0,S1,HQ=SG-60,SG+60,165.;cd2=lambda x,y:np.hypot(CAMD[:,0]-x,CAMD[:,1]-y).min()
def clear_(s,q): return not(abs(s-SG)<50 and abs(q)<51) and not(abs(s-SG)<34 and abs(abs(q)-130)<21)      # Taj platform, mosque and guest house
# ---------------- inlaid paving: eight-pointed stars in a grid, dark border bands, worn paths
def floorm():
    g=A.mat('in_star_floor');uv=g.uv();x,y=uv.x,uv.y;p=g.obj();c=4.2;fx=((x/c).frac()-.5).abs();fy=((y/c).frac()-.5).abs();a_=fx.max(fy);b_=(fx+fy)*.7071;st=a_.min(b_);ln=(st-.30).abs().lt(.012).max((a_-.5).abs().lt(.010)).max((b_-.52).abs().lt(.010)*a_.gt(.32));ins=st.lt(.30);cen=(fx*fx+fy*fy).__pow__(.5).lt(.09)
    j=g.voro(g.xyz(x*1.15,y*1.15,0.),1.,out='Color').x;w=g.noise(p,1/7.,5,.65);w2=g.noise(p,1.6,5,.7);col=g.mix((.36,.165,.105),(.27,.098,.058),ins);col=col*g.map(j,0,1,.80,1.20);col=g.mix(col,(.62,.55,.44),ln*.75*w2.ss(.25,.45));col=g.mix(col,(.60,.53,.43),cen*.8)
    e=g.attr('eb');bd=(e-2.2).abs().lt(.9);col=g.mix(col,(.13,.052,.036),bd);tr=((x*.55).frac()-.5).abs()+((y*.55).frac()-.5).abs();col=g.mix(col,(.62,.55,.44),bd*tr.lt(.27)*.8);col=col*g.map(w,.3,.7,.74,1.16);col=g.mix(col,(.40,.30,.21),w.ss(.52,.68)*.45);r=g.mixf(.82,.55,w.ss(.5,.7));return g.out(g.bsdf(col,r,g.bump(w2*.3-ln*.4+j*.2,.02,.6)))
u=np.linspace(S0+.4,S1-.4,61);v=np.linspace(-HQ+.4,HQ-.4,111);U,V_=np.meshgrid(u,v,indexing='ij');X,Y_=Y.xy(U,V_);E_=np.minimum(np.minimum(U-S0,S1-U),HQ-np.abs(V_));A.mesh('in_star_paving',np.stack([X,Y_,0*X+Y.TZ+.013],-1).reshape(-1,3),quads=wd._quads(61,111,False),uv=np.stack([U,V_],-1).reshape(-1,2),attrs=dict(eb=E_.ravel()),mats=[floorm()],coll=cM)
_o=bpy.data.objects['in_star_paving'];_o.data.polygons[0].normal.z<0 and _o.data.flip_normals()
# ---------------- flower mandalas
PTM=[A.flat(f'in_petal_{i}',c,.85) for i,c in enumerate(((.86,.30,.012),(.88,.56,.03),(.62,.02,.10),(.80,.78,.70),(.10,.26,.05),(.42,.06,.40)))]
def mandala(B,M,R,seed):
    r=np.random.default_rng(seed);k=0;rad=0.;ring=0
    while rad<R:
        w=r.uniform(.28,.62)*R/5;n=int(r.choice([12,16,24,32]));c=int(r.integers(0,6));c2=(c+int(r.integers(1,5)))%6;kind=ring%3;a=np.linspace(0,2*np.pi,n+1)
        for i in range(n):
            t0,t1=a[i],a[i+1];tm=(t0+t1)/2;ro=rad+w*(1.35 if kind==1 else 1.)
            if kind==1: P=[(rad*math.cos(t0),rad*math.sin(t0)),(rad*1.02*math.cos(t0)+w*.6*math.cos(t0),(rad*1.02+w*.6)*math.sin(t0)),(ro*math.cos(tm),ro*math.sin(tm)),((rad*1.02+w*.6)*math.cos(t1),(rad*1.02+w*.6)*math.sin(t1)),(rad*math.cos(t1),rad*math.sin(t1))];T=[(0,1,2),(0,2,4),(2,3,4)]
            else: P=[(q*math.cos(t),q*math.sin(t)) for q,t in((rad,t0),(ro,t0),(ro,t1),(rad,t1))];T=[(0,1,2),(0,2,3)]
            z=.055+.02*(ring%2);B.add([(x,y,z) for x,y in P],tris=T,mat=c if (i%2 or kind==2) else c2,M=M,rnd=r.random())
        rad+=w;ring+=1
    for i in range(int(60*R)): t,q=r.uniform(0,6.28),R*1.05*math.sqrt(r.random());s=.07;B.add([(q*math.cos(t)+s*math.cos(b),q*math.sin(t)+s*math.sin(b),.10+.03*(j%2)) for j,b in enumerate(np.linspace(0,6.28,6)[:-1])],tris=[(0,1,2),(0,2,3),(0,3,4)],mat=int(r.integers(0,3)),M=M,rnd=r.random())
B=A.Build();MD=[(206,74,6.),(226,80,4.2),(196,112,4.6),(262,88,5.),(206,-74,6.),(262,-92,5.),(196,-114,4.4),(-26,34,4.5),(-30,-44,4.5)]
for i,(s,q,R) in enumerate(MD): mandala(B,TF(s,q,Y.TZ if s>100 else GF),R,50+i)
B.out('in_mandalas',PTM,cM)
# ---------------- planters with clipped shrubs and marigolds, lamps on posts, benches, prayer carpets
B=A.Build();FL_=[]
def planter(s,q,z,big):
    M=TF(s,q,z);B.box((0,0,.38),(1.9,1.9,.76),CRE,M=M,bev=.06);B.box((0,0,.80),(2.1,2.1,.12),WHT,M=M,bev=.03);c=(M@np.array([0,0,.86,1]))[:3]
    if big:
        for k in range(5): D4.bush(B,c[0],c[1],c[2]+k*.62,1.0*(1-k/5.6)+.1,rt,GRN,60,.24)
    else: D4.bush(B,*c,.85,rt,GRN,70,.24);D4.leaves(B,np.c_[c[0]+rt.normal(0,.42,60),c[1]+rt.normal(0,.42,60),c[2]+rt.uniform(.35,.75,60)],3,.17,MUS,rt,1.,.6)
for sg in(-1,1):
    for k,q in enumerate(np.arange(62,160,9.8)): planter(S0+4.5,sg*q,Y.TZ,k%2);planter(S1-5.,sg*q,Y.TZ,k%2==0)
    for k,s in enumerate(np.arange(S0+16,S1-10,11.)): planter(s,sg*56.5,Y.TZ,True)
    for s,q in((S0+9,70),(S0+9,96),(S0+9,122),(S0+9,148),(S1-10,70),(S1-10,96),(S1-10,150),(205,58.5),(265,58.5)):
        M=TF(s,sg*q,Y.TZ);B.cyl((M@np.array([0,0,0,1]))[:3],(M@np.array([0,0,3.4,1]))[:3],.07,.05,8,IRN);D4.lathe(B,[(.02,3.35),(.24,3.5),(.28,3.95),(.12,4.15),(0,4.3)],BUL,10,M=M);D4.lathe(B,[(.34,0),(.30,.35),(.12,.5)],CRE,10,M=M)
    for s in np.arange(190,290,14.): M=TF(s,sg*61.,Y.TZ);B.box((0,0,.46),(2.6,.6,.12),CRE,M=M);[B.box((a,0,.2),(.3,.5,.42),CRE,M=M) for a in(-.9,.9)]
    for k in range(6):
        for i in range(30):
            s,q=SG-24+i*1.6,96.+k*2.05
            if rt.random()<.93: B.box((0,0,.03),(1.05,1.85,.035),[RED,BLU,GRN][k%3],M=TF(s,sg*q,Y.TZ,rt.normal(0,.03)),rnd=rt.random());B.box((0,.62*sg,.05),(.55,.3,.012),MUS,M=TF(s,sg*q,Y.TZ))
outm(B,'in_terrace_things',cM)
for sg in(-1,1):
    P_=[(SG-24+i*1.6,96.+k*2.05) for k in range(6) for i in range(30) if rt.random()<.42];h=az(*(Y.p*sg));xy=np.array([Y.xy(s,sg*q) for s,q in P_]);pp.crowd([(float(a),float(b),Y.TZ+.05) for a,b in xy],[h+float(rt.normal(0,5)) for _ in P_],'in',610+sg,{'sit':4,'stand':3,'squat':1,'stoop':1.5},only=['in_kurta','eg_galab'],lod=2,coll=cM,name=f'in_prayers{sg}');nT+=len(P_)
# ---------------- festival tents: striped canopies on poles, dancers, a drummers' stage; parasols with sweets and toys; balloon sellers
def canopy(B,M,w,l,h,c1,c2):
    n=14;x=np.linspace(-w/2,w/2,n+1);y=np.linspace(-l/2,l/2,13)
    for i in range(n): xx=x[[i,i+1]];zz=np.array([[h+1.6*(1-abs(2*a/w))**.8+.9*(1-abs(2*b/l))-.12*math.sin(9*b/l*math.pi)**2 for a in xx] for b in y]);G=np.stack([np.repeat(xx[None],13,0),np.repeat(y[:,None],2,1),zz],-1);B.grid(G,[c1,c2][i%2],smooth=True,M=M);B.grid(G[::-1]-[0,0,.04],[c1,c2][i%2],smooth=True,M=M)
    for a in(-w/2,w/2): [B.cyl((M@np.array([a,b,0,1]))[:3],(M@np.array([a,b,h+.3,1]))[:3],.07,None,7,GLD) for b in np.linspace(-l/2,l/2,4)];[B.tube([(M@np.array([a,b+(t-.5)*l/3,h+.15-.35*math.sin(math.pi*t),1]))[:3] for t in np.linspace(0,1,7)],.09,5,MUS) for b in np.linspace(-l/3,l/3,3)]
    for i in range(8): B.box((x[1+i*13//8],0,h-.4),(.12,.12,.16),BUL,M=M)
B=A.Build();TN=[(272,74,14,10,RED,MUS),(268,-76,14,10,BLU,CRE),(200,140,9,8,GRN,CRE),(-32,92,12,9,RED,CRE),(-32,-104,12,9,MUS,BLU)]
for s,q,w,l,a,b in TN:
    z=Y.TZ if s>100 else GF;M=TF(s,q,z);canopy(B,M,w,l,3.6,a,b);B.box((0,l/2-1.4,.35),(w*.7,2.4,.7),RED,M=M);B.box((0,0,.035),(w*.94,l*.94,.03),RED,M=M)
    x,y=Y.xy(s,q)
    if cd2(x,y)>4: grp('dance',x,y,rt.uniform(0,360),.06,False,z);grp('audience',*Y.xy(s-9,q),az(*Y.a),.02,False,z);nT+=70
def parasol(B,s,q,z,c):
    M=TF(s,q,z,rt.uniform(0,6));P=lambda *v:(M@np.array([*v,1]))[:3];B.cyl(P(0,0,0),P(0,0,2.75),.03,None,6,IRN);t=np.linspace(0,2*np.pi,13);[B.add([P(0,0,2.8),P(1.5*math.cos(t[i]),1.5*math.sin(t[i]),2.25),P(1.5*math.cos(t[i+1]),1.5*math.sin(t[i+1]),2.25)],tris=[(0,1,2),(0,2,1)],mat=[c,CRE][i%2]) for i in range(12)]
    B.box((0,0,.8),(1.7,.95,.09),WOD,M=M);[B.cyl(P(a,b,0),P(a,b,.8),.03,None,4,WOD) for a in(-.75,.75) for b in(-.4,.4)]
    for i in range(16): a,b=rt.uniform(-.7,.7),rt.uniform(-.35,.35);B.box((a,b,.92),(.16,.16,rt.uniform(.08,.22)),int(rt.choice([MUS,RED,GRN,CRE,GLD])),M=M,rnd=rt.random())
def balloons(B,s,q,z):
    M=TF(s,q,z);c=(M@np.array([0,0,3.3,1]))[:3];g0=(M@np.array([0,0,1.2,1]))[:3]
    for i in range(26): d=rt.normal(size=3);d/=np.linalg.norm(d);p=c+d*rt.uniform(.4,1.15)*[1,1,1.1];B.tube([g0,p-[0,0,.2]],.006,3,CRE);u=np.linspace(0,np.pi,7);mt=int(rt.choice([RED,BLU,MUS,GRN,CRE,BAL]));D4.lathe(B,[(.23*math.sin(a),p[2]-.29*math.cos(a)) for a in u],mt,9,c=(p[0],p[1]),rnd=rt.random())
VN=[(184,64),(187,79),(183,101),(188,127),(214,60),(243,60),(284,66),(286,103),(282,140),(184,-66),(187,-88),(183,-118),(284,-70),(283,-128),(-20,58),(-22,74),(-19,112),(-22,140),(-20,-62),(-18,-80),(-23,-128),(-19,-146),(40,150),(82,149),(122,151),(40,-150),(90,-149),(140,-151)];PV=[]
for i,(s,q) in enumerate(VN):
    x,y=Y.xy(s,q);z=Y.TZ if s>174 else GF
    if cd2(x,y)<5 or Y.edge(x,y)<4: continue
    (balloons if i%4==1 else parasol)(B,s,q,z,*(() if i%4==1 else (int([RED,BLU,MUS,GRN][i%4]),)));PV+=[(*Y.xy(s+rt.normal(0,1.5),q+rt.normal(0,1.5)),z+.02) for _ in range(5)]
outm(B,'in_fairthings',cM);PV=np.array(PV);nT+=cast('in_buyers',PV[:,:2],PV[:,2],list(rt.uniform(0,360,len(PV))),{'stand':3,'talk':3,'squat':.6},620,cM,.1,2)
# ---------------- people strolling over the terrace, a school class in two rows, pigeons
P_=[]
while len(P_)<430:
    s,q=rt.uniform(S0+3,S1-3),rt.uniform(46,HQ-4)*rt.choice([-1,1])
    if not clear_(s,q) or (abs(s-SG)<27 and 93<abs(q)<110) or any(np.hypot(s-a,q-b)<R+.8 for a,b,R in MD) or any(abs(s-a)<w/2+1 and abs(q-b)<l/2+1 for a,b,w,l,*_ in TN): continue
    k=int(rt.choice([1,1,2,3,4]));f=rt.uniform(0,360)
    for j in range(k): t=j*6.28/k;P_.append((*Y.xy(s+.62*math.cos(t)*(k>1),q+.62*math.sin(t)*(k>1)),0.))
P_=np.array(P_);nT+=cast('in_strollers',P_[:,:2],Y.TZ+.02,list(rt.uniform(0,360,len(P_))),{'stand':4,'talk':4,'carry':1,'wave':.4,'stoop':.4},630,cM,.12,'auto')
pp.walkers([[(*Y.xy(a,sg*b),Y.TZ+.02),(*Y.xy(c,sg*b),Y.TZ+.02)] for sg in(-1,1) for a,b,c in((178,64,290),(180,92,204),(182,152,290),(181,112,208),(288,118,268))],'in',631,coll=cM,camera=cam,at_frame=1005,many=6,only=NOJ,name='in_terracewalk');nT+=60
for (s,q,n) in((184,84,22),(188,-60,20)):
    xy=np.array([Y.xy(s+k%2*1.1,q+(k//2)*1.15) for k in range(n*2)]);kid=rt.random(len(xy))<.55
    for m_,(kd,ids) in((kid,('in',['eg_girl'])),(~kid,('br',['br_boy']))): pp.crowd([(float(a),float(b),Y.TZ+.02) for a,b in xy[m_]],[az(*Y.a)+float(rt.normal(0,14)) for _ in range(int(m_.sum()))],kd,640+int(s),{'stand':5,'wave':1},only=ids,coll=cM,camera=cam,name=f'in_class{int(s)}_{kd}')
    nT+=len(xy)
g=A.mat('in_pigeon');M_pg=g.out(g.bsdf(g.mix(g.mix((.16,.17,.19),(.36,.37,.40),g.attr('rnd')),(.05,.06,.07),g.noise(g.obj(),14.,3).ss(.5,.62)),.6));B=A.Build()
for i in range(70):
    a,b=rt.normal(0,2.6,2);h=rt.uniform(0,6.28);M=A.rotz(h,(a,b,0));c=rt.random();up=rt.random()<.4;[B.tube([(M@np.array([*p,1]))[:3] for p in pts],rr_,5,0,rnd=c) for pts,rr_ in((((0,-.15,.10),(0,-.02,.12),(0,.09,.14)),[.02,.065,.045]),(((0,.09,.15),(0,.13,.19 if up else .07),(0,.17,.19 if up else .05)),[.03,.028,.008]),(((0,-.28,.09),(0,-.12,.11)),[.03,.03]))]
PGN=bpy.data.collections.new('in_src_pigeon');PGN.objects.link(B.out('in_pigeons',[M_pg]));q_=np.array([(*Y.xy(s,q),Y.TZ+.02) for s,q in((197,86),(214,110),(248,66),(278,116),(200,-94),(276,-108),(254,-62))]+[(*Y.xy(-28,20),GF)]);A.scatter('in_pigeonflocks',PGN,q_,None,1.,None,cM)
# ---------------- forecourt and the walks outside the garden walls: shade trees with round seats, parked buses and rickshaws, handcarts
SEAT=A.Build();D4.lathe(SEAT,[(2.1,0),(2.1,.48),(1.55,.5),(1.5,.42),(0,.40)],CRE,18);D4.lathe(SEAT,[(1.49,.43),(0,.47)],MUD,18);so=SEAT.out('in_treeseat',MI,None);SO=bpy.data.collections.new('in_src_seat');SO.objects.link(so);TT=[]
for sg in(-1,1):
    TT+=[(s,sg*q) for q in np.arange(44,160,16.5) for s in(-40,-12)]+[(s,sg*(143+(k%2)*13)) for k,s in enumerate(np.arange(26,172,12.5))]
TT=np.array([(*Y.xy(s+rt.normal(0,.5),q+rt.normal(0,.5)),GF) for s,q in TT]);k=np.array([Y.edge(a,b)>6 and cd2(a,b)>11 for a,b,_ in TT]);TT=TT[k]
b_=np.array([PL.busy(np.array([a]),np.array([b]),1.)[0] if Y.sq(a,b)[0]<-30 else False for a,b,_ in TT],bool);TT=TT[~b_];A.scatter('in_treeseats',SO,TT,None,1.,None,cM);A.scatter('in_trees3',GT,TT+[0,0,.35],None,rt.uniform(.75,1.1,len(TT)),rt.choice([0,1,3],len(TT)),cM)
def standing(names,spots,n0):
    obs=TR.vehicles(names,1)
    for i,(s,q,h,k) in enumerate(spots):
        x,y=Y.xy(s,q)
        if Y.edge(x,y)<5 or cd2(x,y)<7: continue
        e=bpy.data.objects.new(f'{n0}_{i}',obs[k].data);cM.objects.link(e);e.location=(x,y,GF+.02);e.rotation_euler[2]=RA+h
sp=[]
for sg in(-1,1): sp+=[(-27,sg*(66+i*4.6),pi/2+rt.normal(0,.03),i%2) for i in range(6)]+[(-26,sg*(122+i*3.1),pi/2+rt.normal(0,.06),2+i%2) for i in range(5)]+[(-24+rt.normal(0,.4),sg*(28+i*2.1),rt.normal(1.57,.2),4) for i in range(6)]
standing(['in_bus','bus_coach','car_minivan','car_oldsedan','rickshaw'],sp,'in_parked');P_=[]
for sg in(-1,1): P_+=[(rt.uniform(-46,-6),sg*rt.uniform(24,160)) for _ in range(75)]+[(rt.uniform(24,172),sg*rt.uniform(138,162)) for _ in range(55)]
P_=np.array([Y.xy(*q) for q in P_]);P_=P_[np.array([Y.edge(a,b)>3 and cd2(a,b)>3 and np.hypot(TT[:,0]-a,TT[:,1]-b).min()>2.4 for a,b in P_])];nT+=cast('in_forecourt',P_,GF+.02,list(rt.uniform(0,360,len(P_))),{'stand':3,'talk':4,'carry':1,'sit':0,'squat':.6},650,cM,.08,2)
log('terrace life',nT,A.tris())

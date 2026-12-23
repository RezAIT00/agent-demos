"""CP2: the river going over the rim, and the clearings between the pines of the entry plateau (us_plan GLADES, DIRT). Runs inside build.py after us_fill2.py"""
import a4mod as D4,a4veh as VH,us_plan as PL
rk=np.random.default_rng(4242);_n0=len(MU);MU+=[F_('usr_wetrock',(.060,.046,.040),.42),leaf('usr_meadow',(.105,.140,.038),(.33,.29,.115),.30),leaf('usr_reed',(.13,.17,.05),(.30,.27,.11),.35),F_('usr_flower_y',(.72,.47,.03),.8),F_('usr_flower_r',(.62,.085,.035),.8),F_('usr_flower_v',(.26,.13,.46),.8),F_('usr_sawdust',(.58,.40,.20),.95),F_('usr_cut',(.62,.42,.22),.9),F_('usr_barn',(.27,.045,.030),.8),F_('usr_arena',(.40,.265,.165),.98)]
WR_,MW,RE,FY,FR_,FV,SD,CUT_E,BN,AR=range(_n0,_n0+10);GLD={k:(a,b,G1(a,b),r) for k,(a,b,r) in PL.GLADES.items()}
# ---------------- the lip: ledges that break the river, and spray that drifts off the fall below (the fall itself hangs in world/around.blend)
B=A.Build();a0_,a1_,zl_=LIPA;ac_=.5*(a0_+a1_);wl_=a1_-a0_
def onarc(a,r): return r*math.sin(a/1200),r*math.cos(a/1200)
for i in range(30):
    a=rk.uniform(a0_-1.,a1_+1.);r=1199.2-26*rk.random()**1.6;u,v=onarc(a,r);s=rk.uniform(.7,2.1)*(1.25 if i%5==0 else 1.);zw=-146.75-.85*max(0,(r-1172)/28)**1.7;D4.rock(B,u,v,zw-s*.42+rk.uniform(-.1,.3),s,rk,WR_,.62)
for s_,z_ in((a0_-1.8,.5),(a0_-.3,-.2),(a1_+.4,-.1),(a1_+2.2,.6),(ac_-3.,-.75),(ac_+5.,-.8)): u,v=onarc(s_,1198.6);D4.rock(B,u,v,zl_+z_,rk.uniform(1.9,2.7),rk,WR_,.7)
B.out('us_lip_rocks',MU,cM);sys.path.append(ROOT+'/shared/gen');from stagekit import stage_fall
u,v=onarc(ac_,1201.);W.fall('us_lipspray',cM,(u,v,zl_),math.degrees(ac_/1200),wl_*.92,330.,v0=5.,layers=0,clumps=0,mist=30,to_mist=170.,density=.55,seed=5);stage_fall('us_lipspray',cM,(u,v,zl_),math.degrees(ac_/1200),.7);log('river lip: arc %.0f, %.0f m wide, level %.1f'%(ac_,wl_,zl_))
# ---------------- forest roads
for i,q in enumerate(PL.DIRT): P=drape(q,2.);B=A.Build();D4.ribbon(B,P,5,DI,gz=gz,h=.05,prof=[(-2.9,-.5),(-2.2,.03),(-1.5,.0),(-1.05,.0),(-.5,.07),(.5,.07),(1.05,.0),(1.5,.0),(2.2,.03),(2.9,-.5)]);outm(B,f'us_dirt_{i}',cM)
# ---------------- grass: tiles of bunch grass and flowers wherever the ground is meadow
MT=[]
for k in range(6):
    B=A.Build();n=[300,240,340,200,280,320][k];c=np.c_[rk.uniform(-4.6,4.6,(n,2)),np.zeros(n)];h=rk.uniform(.16,.46,n);D4.leaves(B,c+np.c_[0*h,0*h,h*.1],4,h,MW,rk,5.,.95,.10)
    m=[40,90,0,130,30,60][k];c=np.c_[rk.uniform(-4.6,4.6,(m,2)) if m%4 else rk.normal(0,1.9,(m,2)),rk.uniform(.22,.42,m)];m and D4.leaves(B,c,3,.13,[FY,FR_,FY,FV,FR_,FY][k],rk,1.,.6)
    for j in range(3): q=rk.uniform(-4,4,2);D4.bush(B,*q,0,rk.uniform(.25,.6),rk,[SA,RE,MW][j],16,.26)
    MT.append(B.out(f'us_meadowtile_{k}',MU,None))
a,b=np.meshgrid(np.arange(-460,460,7.6),np.arange(260,1190,7.6),indexing='ij');x=(a+rk.uniform(-3,3,a.shape)).ravel();y=(b+rk.uniform(-3,3,a.shape)).ravel();k=(np.abs(x)<y*.4142-3)&(np.hypot(x,y)<1190);x,y=x[k],y[k];z=gz(x,y);k=(z>-6)&(wood_(x,y,z)>.40)&(edge(x,y)>5)&(slope(x,y,3.5)<.3)&(dl(RALL[:,:2],x,y)>8.5)&(dl(VS3,x,y)>9)&(dl(PL.RAIL,x,y)>6)&(np.min([dl(q,x,y) for q in PL.DIRT],0)>6.2)&(camd(x,y)>9)
for g_ in('mill','rodeo'): k&=np.hypot(x-GLD[g_][0],y-GLD[g_][1])>GLD[g_][3]*.9
k&=np.hypot(x-GLD['pond'][0],y-GLD['pond'][1])>16.5;x,y,z=x[k],y[k],z[k];gx_=(gz(x+3,y)-gz(x-3,y))/6;gy_=(gz(x,y+3)-gz(x,y-3))/6
A.scatter('us_meadow',A.group('us_src_meadow',MT),np.c_[x,y,z-.03],np.c_[np.arctan(gy_),-np.arctan(gx_),0*x],rk.uniform(.85,1.2,len(x)),None,cM);log('meadow tiles',len(x),A.tris())
# ---------------- fire lookout on its steel legs
B=A.Build();H=19.;b0,b1=3.6,1.9;L=lambda t:b0+(b1-b0)*t
for sx in(-1,1):
    for sy in(-1,1): B.cyl((sx*b0,sy*b0,-.8),(sx*b1,sy*b1,H),.16,.13,6,TRM);B.box((sx*b0,sy*b0,-.2),(.9,.9,.8),CO)
for i in range(5):
    t0,t1=i/5,(i+1)/5;l0,l1=L(t0),L(t1);z0,z1=H*t0,H*t1
    for s in(-1,1):
        for p_,q_ in(((-l0,s*l0,z0),(l1,s*l1,z1)),((l0,s*l0,z0),(-l1,s*l1,z1)),((s*l0,-l0,z0),(s*l1,l1,z1)),((s*l0,l0,z0),(s*l1,-l1,z1)),((-l1,s*l1,z1),(l1,s*l1,z1)),((s*l1,-l1,z1),(s*l1,l1,z1))): B.tube([p_,q_],.055,4,TRM)
    s=1 if i%2 else -1;a_,b_=np.array([-s*1.25,(.55 if i%2 else -.55),z0+.1]),np.array([s*1.25,(.55 if i%2 else -.55),z1+.1])
    for j in range(14): c=a_+(b_-a_)*(j+.5)/14;B.box(tuple(c),(.28,.95,.05),PK)
    for w_ in(-.5,.5): B.tube([a_+[0,w_,.0],b_+[0,w_,.0]],.05,4,TRM);B.tube([a_+[0,w_,.95],b_+[0,w_,.95]],.025,4,IR)
    B.box((s*1.55,0,z1+.08),(.8,2.1,.07),PK)
B.box((0,0,H+.1),(6.2,6.2,.18),PK);B.box((0,0,H+.75),(4.3,4.3,1.2),LOG);B.box((0,0,H+1.95),(4.15,4.15,1.3),GL);D4.lathe(B,[(4.3,H+2.6),(4.35,H+2.72),(.0,H+4.4)],RG,4,M=A.rotz(pi/4,(0,0,0)),smooth=False)
for q in range(4):
    M=A.rotz(q*pi/2,(0,0,0));[B.box((x,2.12,H+1.95),(.09,.1,1.35),WH,M=M) for x in np.linspace(-2.1,2.1,6)];B.tube([M[:3,:3]@np.array([x,3.05,H+1.15]) for x in(-3.05,3.05)],.035,4,IR);[B.tube([M[:3,:3]@np.array([x,3.05,H+.1]),M[:3,:3]@np.array([x,3.05,H+1.15])],.025,4,IR) for x in np.linspace(-3.05,3.05,7)]
B.cyl((0,0,H+4.3),(0,0,H+7.2),.035,None,5,IR);B.box((0,.0,H+1.),(.8,.8,.9),BU)
x,y,z,r=GLD['tower'];outm(B,'us_firelookout',cM,(x,y),.4);place(HS[1],x+12,y-13,1.2)
# ---------------- beaver pond: water, reeds, lodge, dock, canoes
x,y,z,r=GLD['pond'];th=np.linspace(0,2*pi,65);R=lambda f:np.stack([x+f*17*(1+.20*wd.fbm(np.cos(th)*1.3+4,np.sin(th)*1.3,3,31))*np.cos(th),y+f*12.5*(1+.22*wd.fbm(np.cos(th)*1.3,np.sin(th)*1.3+9,3,32))*np.sin(th)],1)
def closed(q): q=q.copy();q[-1]=q[0];return q
zp=float(np.percentile(gz(*closed(R(1.)).T),70))+.10;ee=np.linspace(0,1,12);G_=np.stack([closed(R(e)) for e in ee]);A.mesh('us_pond',np.concatenate([G_,np.full(G_.shape[:2]+(1,),zp)],-1).reshape(-1,3),quads=wd._quads(12,65,True),uv=G_.reshape(-1,2),attrs=dict(foam=np.zeros(12*65),depth=np.repeat((1-ee**2)*2.4+.05,65)),mats=[W.pool('us_pondwater',color=(.030,.042,.022),clear=.9,ripple=.22)],coll=cM)
B=A.Build();rows=[]
for f,dz in((.93,-.45),(.99,.05),(1.05,.20),(1.16,.16),(1.34,None)): q=closed(R(f));g_=gz(*q.T);rows.append(np.c_[q,(np.maximum(zp+dz,g_-.02) if dz is not None else g_-.35)])
B.grid(np.stack(rows),DI,smooth=True);t=rk.uniform(0,2*pi,150);t=t[(np.abs(t-3.9)>.35)];q=np.stack([np.interp(t,th,closed(R(.97))[:,i]) for i in(0,1)],1)
for (u,v) in q: c=np.c_[u+rk.normal(0,.35,7),v+rk.normal(0,.35,7),np.full(7,zp)];D4.leaves(B,c,3,rk.uniform(.9,1.7,7),RE,rk,9.,.97,.05);[B.cyl((c[j,0],c[j,1],zp),(c[j,0]+.05,c[j,1],zp+1.5),.012,None,3,RE) or B.cyl((c[j,0]+.05,c[j,1],zp+1.4),(c[j,0]+.05,c[j,1],zp+1.72),.035,None,5,TRM) for j in range(2)]
lx,ly=x+6.,y+3.;[B.cyl((lx+2.9*math.cos(a_),ly+2.9*math.sin(a_),zp-.2),(lx+.6*math.cos(a_+w_),ly+.6*math.sin(a_+w_),zp+rk.uniform(.7,1.5)),rk.uniform(.04,.09),None,5,[BK,TRM,PK][j%3]) for j,(a_,w_) in enumerate(zip(rk.uniform(0,6.28,130),rk.normal(0,1.4,130)))]
dx_,dy_=math.cos(3.9),math.sin(3.9);e0_=np.array([np.interp(3.9,th,closed(R(1.12))[:,i]) for i in(0,1)]);M=A.rotz(3.9+pi/2,(*e0_,zp+.45));B.box((0,4.,0),(1.7,10.5,.09),PK,M=M)
for s in(-1,1): [B.cyl(tuple((M@np.array([s*.8,b,-1.6,1]))[:3]),tuple((M@np.array([s*.8,b,.55,1]))[:3]),.09,None,6,TRM) for b in(0.,3.,6.,9.)]
def canoe(B,M,col):
    t=np.linspace(-1,1,13);w_=.42*np.sqrt(np.clip(1-t**2,0,1))**.8+.01;sh=.16*np.abs(t)**3;a=np.linspace(-pi/2,pi/2,7);B.grid(np.stack([np.stack([w_*np.sin(q),2.4*t,sh+.36*(1-np.cos(q)**.7 if 1 else 0)],-1) for q in a],1),col,smooth=True,M=M);[B.box((0,b,.26),(.66,.18,.03),PK,M=M) for b in(-1.2,0,1.2)]
for i,(a,b,rz) in enumerate(((1.7,6.5,.1),(1.75,2.2,-.15),(-1.7,7.5,.05))): c=(M@np.array([a,b,-.47,1]))[:3];canoe(B,A.rotz(3.9+pi/2+rz,tuple(c)),[RD,TE,GN][i])
for i in range(3): D4.leafy(B,x-19+i*3.5,y+13+i*2.2,z-.2,rk.uniform(6,10),3.4,rk,BK,CW,60,.6)
[D4.rock(B,*np.array([np.interp(t_,th,closed(R(1.13))[:,i]) for i in(0,1)]),zp-.1,rk.uniform(.35,1.1),rk,ST_) for t_ in rk.uniform(0,6.28,22)];outm(B,'us_pondside',cM);place(HS[0],x-14,y-19,2.4)
pp.group('plaza',(*(e0_-np.array([dx_,dy_])*-4),G1(*(e0_+np.array([dx_,dy_])*4))+.05),200,kind='us',lod=2,coll=cM,seed=301,fit=lambda a,b:G1(a,b)+.05)
# ---------------- sawmill: open shed, saw bench, log decks, lumber, the rust-red burner
def logpile(B,cx,cy,rz,L,n,r0,M0=None):
    for row in range(n):
        for j in range(n-row): r_=r0*rk.uniform(.8,1.12);M=A.rotz(rz,(cx,cy,0));p=(M@np.array([(j-(n-row-1)/2)*r0*2.02,0,r0*(.95+row*1.74),1]))[:3];d=M[:3,:3]@np.array([rk.normal(0,.01),L/2*rk.uniform(.93,1.04),0]);B.cyl(tuple(p-d),tuple(p+d),r_,r_*.9,8,BK,True,smooth=True);[B.cyl(tuple(p+s*d*1.0),tuple(p+s*d*1.004),r_*.9,None,8,CUT_E) for s in(-1,1)]
def lumber(B,cx,cy,rz,h): M=A.rotz(rz,(cx,cy,0));[B.box((0,0,.25+k*.16),(1.3*(1-.02*(k%3)),4.2,.13),[CUT_E,PK][k%2],M=M,rnd=rk.random()) for k in range(h)]
x,y,z,r=GLD['mill'];B=A.Build()
for i in range(5): [B.box((a,-12+i*6,2.4),(.32,.32,5.4),TRM) for a in(-4.6,4.6)]
for i in range(9): B.tube([(-5.2,-12.6+i*3.15,4.9),(0,-12.6+i*3.15,7.1),(5.2,-12.6+i*3.15,4.9)],.09,4,TRM)
B.add([(-5.8,-13.4,4.75),(0,-13.4,7.3),(0,13.4,7.3),(-5.8,13.4,4.75),(5.8,-13.4,4.75),(5.8,13.4,4.75)],quads=[(0,3,2,1),(1,2,5,4)],mat=RU);B.add([(-5.8,-13.4,4.70),(0,-13.4,7.25),(0,13.4,7.25),(-5.8,13.4,4.70),(5.8,-13.4,4.70),(5.8,13.4,4.70)],quads=[(0,1,2,3),(1,4,5,2)],mat=PK);B.box((0,0,.1),(10,26,.3),SD)
B.box((-.6,0,.85),(1.6,20,.18),TRM);[B.box((-.6,b,.42),(1.3,.3,.85),TRM) for b in np.linspace(-9,9,7)];B.cyl((.45,1.,1.1),(.52,1.,1.1),.85,None,24,CH);B.cyl((-.6,-6,1.5),(-.6,-1.,1.5),.52,.47,10,BK);B.box((2.6,1.2,1.),(2.,3.,1.8),TE);B.tube([(2.6,1.2,1.8),(2.6,1.2,8.6)],.2,8,RU);[B.box((a,b,4.6),(.3,.3,.18),BU) for a in(-3.,3.) for b in(-9,-3,3,9)]
D4.lathe(B,[(4.1,-.3),(2.55,7.2),(2.75,7.25),(2.7,7.5),(1.9,9.0),(.0,9.9)],RU,20,c=(15.,-11.));B.tube([(4.,-9,4.),(12.4,-11,6.6)],.35,6,RU);D4.lathe(B,[(3.8,-.2),(2.6,1.1),(1.2,2.3),(0,2.9)],SD,16,c=(11.,1.));D4.lathe(B,[(2.4,-.2),(1.2,1.1),(0,1.7)],SD,14,c=(12.6,5.2))
for c in((-11.,-8.,.1,9.,6,.34),(-11.5,3.,-.1,8.,5,.36),(-12,13.,.15,9.,6,.32),(9.5,14.5,1.4,7.,5,.30)): logpile(B,*c)
for i in range(9): lumber(B,14.5+(i%3)*2.0,9.5-6*(i//3)*.95,0.,int(rk.integers(5,13)))
for i in range(26): a=rk.uniform(0,6.28);q=rk.uniform(18,23);B.cyl((q*math.cos(a),q*math.sin(a),-.2),(q*math.cos(a),q*math.sin(a),rk.uniform(.25,.6)),rk.uniform(.18,.4),None,8,BK);B.cyl((q*math.cos(a),q*math.sin(a),.6),(q*math.cos(a),q*math.sin(a),.61),.1,None,6,CUT_E)
for i in range(7): c=rk.uniform(-15,15,2);D4.lathe(B,[(rk.uniform(3,6),.045),(0,.10)],SD,14,c=tuple(c))
outm(B,'us_sawmill',cM,(x,y),.5);place(HS[2],x-20,y-9,1.9)
# ---------------- ranch: house, red barn, corral with horses, wind pump, hay, washing
x,y,z,r=GLD['ranch'];place(HS[4],x-13,y+12,-2.2);B=house(10,16,4.8,4.6,BN,RB_,porch=False,chim=False,seed=71)
B.box((0,8.12,2.0),(4.2,.14,4.0),WH);B.box((0,8.2,2.0),(3.9,.12,3.7),BN);[B.tube([(a,8.3,.2),(-a,8.3,3.8)],.09,4,WH) for a in(-1.9,1.9)];B.box((0,8.15,6.4),(1.7,.14,1.7),WH);B.box((0,8.22,6.4),(1.4,.12,1.4),BL);D4.lathe(B,[(1.0,8.9),(1.0,10.1),(1.25,10.1),(0,11.2)],WH,6);outm(B,'us_barn',cM,(x+13,y+9),2.5)
B=A.Build();t=np.linspace(0,2*pi,25);D4.fence(B,np.c_[1+10*np.cos(t),-9+8*np.sin(t)],PK,1.5,2.,(.35,.65,.95),.07);D4.lathe(B,[(10,.05),(0,.09)],AR,24,c=(1,-9),sx=1.);D4.fence(B,[(-22,-4),(-22,20),(-4,23)],PK);D4.fence(B,[(12,-16),(22,-4),(23,14)],PK)
for i in range(18): a,b,c=rk.uniform(17,21),rk.uniform(-8,4),.62;B.cyl((a-.6,b,c),(a+.6,b,c),.62,None,12,CR_ if i%2 else SD)
for i in range(4): B.box((-6+i*1.6,20.,.6),(1.4,2.2,1.2),SD)
T=11.;[B.tube([(sx*1.3-8,sy*1.3-2,-.2),(sx*.12-8,sy*.12-2,T)],.055,4,IR) for sx in(-1,1) for sy in(-1,1)];[B.tube([(sx*(1.3-1.18*k/6)-8,-(1.3-1.18*k/6)-2,T*k/6),(-sx*(1.3-1.18*(k+1)/6)-8,-(1.3-1.18*(k+1)/6)-2,T*(k+1)/6)],.03,3,IR) for sx in(-1,1) for k in range(6)];[B.tube([(sx*(1.3-1.18*k/6)-8,(1.3-1.18*k/6)-2,T*k/6),(-sx*(1.3-1.18*(k+1)/6)-8,(1.3-1.18*(k+1)/6)-2,T*(k+1)/6)],.03,3,IR) for sx in(-1,1) for k in range(6)]
B.box((-8,-3.6,T+.1),(.04,1.7,.9),RD);D4.lathe(B,[(2.,-.1),(2.05,1.5),(1.85,1.5),(1.85,1.2),(0,1.2)],RU,18,c=(-12.5,-3.));D4.lathe(B,[(1.84,1.25),(0,1.25)],PO,18,c=(-12.5,-3.))
B.tube([(-20,6,2.1),(-17,9,1.95),(-14.5,11.5,2.1)],.012,3,IR);[B.box((-20+k*.62,6+k*.62,1.55),(.75,.03,1.0),[WH,TE,RD,YE,CV,BN,WH,TE][k],rz=.78) for k in range(1,9) if k<9 and (k-1)<8 for k in(k-1,)]
D4.crops(B,9,7,CR_,rk,.45,1.,.8);outm(B,'us_ranchyard',cM,(x,y),.3)
for i,(a,b,h_) in enumerate(((x+1,y-7,.4),(x-3,y-11,2.2))): inst(AH['HERD_HORSE_'+'AB'[i]],a,b,h_,.62)
B=A.Build()
for k in range(16): a=k*pi/8;c,s=math.cos(a),math.sin(a);B.add([(c*.35-s*.05,0.05,s*.35+c*.05),(c*1.55-s*.24,.12,s*1.55+c*.24),(c*1.55+s*.24,-.02,s*1.55-c*.24),(c*.35+s*.05,-.03,s*.35-c*.05)],quads=[(0,1,2,3)],mat=CH)
D4.lathe(B,[(1.05,-.02),(1.05,.02)],IR,20,M=np.array([[1,0,0,0],[0,0,1,0],[0,1,0,0],[0,0,0,1.]]));c_,s_=math.cos(.3),math.sin(.3);o=outm(B,'us_windpump',cM,(x-8*c_+2*s_+.25*-s_,y-8*s_-2*c_+.25*c_,z+T+.1),.3);o.rotation_mode='XYZ';dv=o.driver_add('rotation_euler',1).driver;dv.type='SCRIPTED';dv.expression='frame*.052'
pp.group('plaza',(x-6,y+4,G1(x-6,y+4)+.04),30,kind='us',lod=2,coll=cM,seed=302,fit=lambda a,b:G1(a,b)+.04)
# ---------------- rodeo: arena, stands full of people, chutes, trailers, strings of lamps
x,y,z,r=GLD['rodeo'];B=A.Build();t=np.linspace(0,2*pi,41);el=lambda f:np.c_[f*19*np.cos(t),f*12.5*np.sin(t)];ra=.35
D4.fence(B,el(1.),WH,1.9,2.2,(.25,.5,.75,.98),.06);ST=[]
for sd in(-1,1):
    for k in range(6): B.box((0,sd*(15.2+k*.85),.45+k*.42),(24,.8,.08),PK);B.box((0,sd*(15.0+k*.85),.2+k*.42),(24,.05,.5),TRM)
    [B.tube([(a,sd*14.8,0),(a,sd*20,3.1)],.07,4,IR) for a in np.linspace(-12,12,7)];[B.box((a,sd*20.2,3.),(.1,.1,6.),IR) for a in(-12,-4,4,12)];B.add([(-12.6,sd*20.6,6.1),(12.6,sd*20.6,6.1),(12.6,sd*15.6,5.6),(-12.6,sd*15.6,5.6)],quads=[(0,1,2,3)],mat=[RD,TE][sd>0])
    ST+=[(a,sd*(15.2+k*.85),.50+k*.42,0 if sd<0 else 180) for k in range(6) for a in np.arange(-11.5,11.6,.72) if rk.random()<.72]
for k in range(5): B.box((-20.6,-4+k*2.,1.),(3.2,.10,2.),WH);B.box((-22.2,-3+k*2.,1.),(.1,2.,2.),RD)
D4.sign(B,A.rotz(-pi/2,(20.5,0,0)),0,5.6,7.,1.5,SG,uvs(3),PK,.12);[B.cyl((20.5,s*3.4,0),(20.5,s*3.4,6.4),.16,None,6,TRM) for s in(-1,1)]
for s in(-1,1): P=np.stack([np.linspace(-19,19,40),np.full(40,s*13.2),5.6-1.0*np.sin(np.linspace(0,3*pi,40))**2],1);B.tube(P,.015,3,IR);[B.box(tuple(p),(.13,.13,.16),BU) for p in P[::2]]
[B.cyl((a,s*13.2,0),(a,s*13.2,5.9),.08,None,6,TRM) for a in np.linspace(-19,19,4) for s in(-1,1)];outm(B,'us_rodeo',cM,(x,y),ra);ca_,sa_=math.cos(ra),math.sin(ra);Lr=lambda a,b:(x+a*ca_-b*sa_,y+a*sa_+b*ca_)
B=A.Build();tt_=np.linspace(0,2*pi,57);ff_=np.linspace(0,1.,12);q=np.stack([np.stack(Lr(f*18.9*np.cos(tt_),f*12.4*np.sin(tt_)),-1) for f in ff_]);zq=gz(q[...,0].ravel(),q[...,1].ravel()).reshape(q.shape[:2]);zq=np.maximum(zq,np.median(zq))+.10+.05*wd.fbm(q[...,0]/2.2,q[...,1]/2.2,4,8);zq[:,-1]=zq[:,0];zq[0]=zq[0].mean();B.grid(np.concatenate([q,zq[...,None]],-1)[::-1],AR);B.out('us_arena',MU,cM)
SM_=[s for s in ST];pp.crowd([(*Lr(a,b),z+c) for a,b,c,_ in SM_],[h-math.degrees(ra) for *_,h in SM_],'us',303,{'sit':5,'cheer':1,'wave':.6},lod=2,coll=cM,name='us_rodeocrowd');npe+=len(SM_)
B=A.Build()
for i,(a,b,h_) in enumerate(((0,1,.8),(-7,-4,2.4),(6,5,4.1),(9,-3,5.4))): u,v=Lr(a,b);D4.beast(B,u,v,G1(u,v)+.1,h_,'horse',rk,[BI,TN_,RU,BI][i],HO,1.,graze=False,step=.9);M=D4.rot(u,v,G1(u,v)+.1,h_);p=(M@np.array([0,-.05,1.45,1]))[:3];VH.rider(B,*p,1,.1,[RD,TE,YE,BN][i],[TN_,CV,BL,BU][i%3])
for i in range(3): u,v=Lr(-13+i*2.4,6-i*5);D4.beast(B,u,v,G1(u,v)+.1,i*2.1,'cow',rk,[RU,BI,TN_][i],HO,.8)
outm(B,'us_rodeoriders',cM);parked('us_parked3',[(*Lr(-30+ (k%4)*4.2+rk.normal(0,.3),-16+9*(k//4)),ra+rk.normal(0,.05),[4,3,4,0][k%4]) for k in range(8) if G1(*Lr(-30+(k%4)*4.2,-16+9*(k//4)))>-2]+[(*Lr(24+(k//5)*8.,-10+(k%5)*3.4),ra+pi/2+rk.normal(0,.05)) for k in range(10)],7)
# ---------------- cabins by the edge, and the observatory above the canyon
x,y,z,r=GLD['cabins']
for i,(a,b,h_) in enumerate(((-3,8,-1.8),(5,-4,1.2),(12,7,2.6))): place(HS[(i*2+1)%6],x+a,y+b,h_)
B=A.Build();[B.tube([(math.cos(a)*.9,math.sin(a)*.9,.14),(-math.cos(a)*.2,-math.sin(a)*.2,.35)],.09,5,BK) for a in np.arange(0,6.28,.9)];B.box((0,0,.25),(.5,.5,.3),BU);[B.cyl((2.6*math.cos(a)-.8*math.sin(a),2.6*math.sin(a)+.8*math.cos(a),.28),(2.6*math.cos(a)+.8*math.sin(a),2.6*math.sin(a)-.8*math.cos(a),.28),.26,None,7,BK) for a in np.arange(.3,6.28,1.25)];logpile(B,-6,-5,.4,2.2,5,.16);D4.fence(B,[(-12,-10),(-14,2),(-10,13)],PK);outm(B,'us_campfire',cM,(x+3,y+2));pp.group('cafe',(x+3,y+2,G1(x+3,y+2)+.04),0,kind='us',lod=2,coll=cM,seed=304,fit=lambda a,b:G1(a,b)+.04)
x,y,z,r=GLD['dome'];B=A.Build();t=np.linspace(0,pi/2,10);D4.lathe(B,[(5.,-1.5),(5.,4.4),(5.25,4.4),(5.25,4.8)]+[(5.1*math.cos(a),4.8+5.1*math.sin(a)) for a in t],WH,30);[B.tube([(5.12*math.cos(a)*math.cos(b),5.12*math.cos(a)*math.sin(b),4.8+5.12*math.sin(a)) for a in np.linspace(0,1.5,9)],.035,3,CO) for b in np.arange(0,6.28,.524)]
S_g=np.stack([np.stack([w_*np.ones(12),5.19*np.cos(np.linspace(.25,1.75,12)),4.8+5.19*np.sin(np.linspace(.25,1.75,12))],-1) for w_ in(-.75,.75)]);B.grid(S_g,BL,smooth=False);B.grid(S_g[::-1],BL,smooth=False);[B.tube(q+[s*.1,0,0],.10,5,CH) for q,s in zip(S_g,(-1,1))];B.cyl((0,1.6,6.6),(0,5.9,9.3),.62,.66,14,WH);B.cyl((0,5.88,9.29),(0,5.96,9.34),.58,None,14,BL);D4.door(B,A.rotz(0,(0,4.96,0)),0,1.4,2.3,TE,CO)
for q in(-1.2,1.2,2.4,-2.4): D4.window(B,A.rotz(q,(-4.98*math.sin(q),4.98*math.cos(q),0)),0,2.6,1.2,1.2,GL,CO)
outm(B,'us_observatory',cM,(x,y),-2.4);place(HS[5],x-13,y+3,.6);pp.group('queue',(x-3,y+9,G1(x-3,y+9)+.05),60,kind='us',lod=2,coll=cM,seed=305,fit=lambda a,b:G1(a,b)+.05);npe+=120
B=A.Build();[B.box((x+9*math.cos(a),y+9*math.sin(a),G1(x+9*math.cos(a),y+9*math.sin(a))+.5),(.16,.16,1.),BU if k%2 else CO) for k,a in enumerate(np.arange(0,6.28,.45))];outm(B,'us_domelamps',cM)
TR.road(drape(np.r_[PL.DIRT[0],[(-352,1090)]][:-1],2.)+[0,0,.10],cM,{'car_pickup':3,'lt_suv':1},n=3,speed=6.,off=.0,left=False,joined=True,ends='fade',night='us',name='us_trd',seed=9);log('clearings',A.tris())

"""the filled canyon wedge: places, roads, rails, forest, herds. Runs inside build.py (needs gz, cols, log, CAM, PR)"""
import a4mod as D4,a4traffic as TR,a4veh as VH,us_plan as PL,people as pp
cF=bpy.data.collections.get('us_FAR') or bpy.data.collections.new('us_FAR')
if cF.name not in bpy.data.collections['WEDGE_us'].children: bpy.data.collections['WEDGE_us'].children.link(cF)
rf=np.random.default_rng(66);G1=lambda x,y:float(gz(x,y)[0]);pi=math.pi;TS=ROOT+'/countries/us/assets/tex/signs_us.jpg'
def edge(x,y): r=np.hypot(x,y);return r*np.sin(np.clip(HALF-np.abs(np.arctan2(x,y)),0,1.5))
# ---------------- materials, one list for every module
def bark():
    g=A.mat('usf_bark');p=g.obj();n=g.noise(g.xyz(p.x*3,p.y*3,p.z*.7),1.3,5,.7);return g.out(g.bsdf(g.mix((.20,.085,.040),(.050,.030,.022),n.ss(.45,.62)),.95))
def leaf(n,a,b,tr=.35):
    g=A.mat(n);r=g.attr('rnd');q=(r+g.rand()*.35).frac();c=g.mix(a,b,q)*g.map(g.noise(g.pos(),.045,3),.3,.7,.72,1.25);return g.out(g.mixs(g.bsdf(c,.62,Specular_IOR_Level=.3),g.shader('BsdfTranslucent',Color=c*1.25),tr))
def logw(n,a,b,s=3.1):
    g=A.mat(n);p=g.obj();z=(p.z*s).frac();r=g.white(g.xyz((p.z*s)._m('FLOOR'),g.attr('rnd')*9,0));c=g.mix(a,b,r)*(z*(1-z)*4).ss(.05,.5).ln(0,1,.35,1.);return g.out(g.bsdf(c*g.map(g.noise(g.xyz(p.x,p.y,p.z*9),1.2,4),.3,.7,.8,1.2),.85))
def roof(n,a,b):
    g=A.mat(n);u=g.uv();q=g.white(g.xyz((u.x*2.6)._m('FLOOR'),(g.obj().z*5)._m('FLOOR'),g.attr('rnd')));return g.out(g.bsdf(g.mix(a,b,q),.85))
def glassn(n):
    g=A.mat(n);r=(g.attr('rnd')*13.7+g.rand()*5.1).frac();on=r.gt(.32);return g.out(g.adds(g.bsdf((.014,.018,.022),.06,Specular_IOR_Level=.8),g.shader('Emission',Color=g.mix((1.,.50,.17),(1.,.72,.42),r),Strength=on*(NIT.val(g,'us')*9.+.05))))
def neon(n):
    g=A.mat(n);r=g.attr('rnd');c=g.ramp(r,[(0,(1.,.05,.04)),(.35,(1.,.18,.42)),(.6,(.10,.75,1.)),(.8,(1.,.62,.10))],'CONSTANT');return g.out(g.shader('Emission',Color=c,Strength=NIT.val(g,'us')*26.+.6))
def signm(n):
    g=A.mat(n);c=g.img(TS,g.uv());return g.out(g.adds(g.bsdf(c,.5),g.shader('Emission',Color=c,Strength=NIT.val(g,'us')*3.)))
def rusty(n):
    g=A.mat(n);p=g.obj();s=((p.x+p.y)*7.).sin();q=g.noise(p,.55,9,.72)*.75+g.noise(g.xyz(p.x*2.6,p.y*2.6,p.z*.35),1.,5,.7)*.25;q2=g.noise(p,4.,5,.7);return g.out(g.bsdf(g.mix(g.mix((.185,.150,.130),(.27,.115,.052),q.ss(.36,.58)),(.105,.040,.022),q2.ss(.50,.74)*.7),.72,g.bump(s*.5,.03,.8),Metallic=.3))
def strata(n):
    g=A.mat(n);p=g.obj();z=p.z+g.noise(p,.12,3)*2.;c=g.ramp((z*.10+g.noise(p*g.xyz(.05,.05,1.),.7,4)*.35).frac(),[(0,(.52,.20,.085)),(.22,(.62,.30,.14)),(.38,(.74,.56,.40)),(.5,(.58,.24,.11)),(.72,(.48,.165,.075)),(.88,(.68,.40,.24)),(1,(.52,.20,.085))]);q=g.noise(g.xyz(p.x,p.y,p.z*2.2),.8,7,.65);return g.out(g.bsdf(c*g.map(q,.3,.7,.62,1.2),.95,g.bump(q,.35,.9),Specular_IOR_Level=.25))
F_=A.flat
MU=[bark(),leaf('usf_needle',(.050,.085,.030),(.115,.155,.055)),F_('usf_trim',(.10,.058,.034),.8),logw('usf_log',(.115,.060,.032),(.20,.11,.06)),roof('usf_roofg',(.035,.075,.050),(.060,.105,.070)),roof('usf_roofb',(.085,.055,.040),(.16,.11,.08)),glassn('usf_glass'),F_('usf_white',(.62,.60,.55),.6),F_('usf_chrome',(.55,.56,.58),.18,Metallic=.95),F_('usf_red',(.42,.035,.025),.4),F_('usf_conc',(.36,.34,.31),.9),F_('usf_asph',(.075,.070,.066),.88),signm('usf_sign'),M_st,F_('usf_iron',(.045,.042,.040),.5,Metallic=.5),neon('usf_neon'),
 F_('usf_adobe',(.48,.29,.17),.95),leaf('usf_cotton',(.080,.135,.030),(.190,.225,.060),.45),F_('usf_bison',(.050,.028,.017),.95),F_('usf_horn',(.33,.27,.19),.6),F_('usf_canvas',(.52,.46,.34),.9),F_('usf_teal',(.05,.24,.25),.5),F_('usf_yellow',(.60,.38,.03),.5),F_('usf_plank',(.30,.21,.13),.9),rusty('usf_rust'),F_('usf_dirt',(.36,.235,.145),.95),leaf('usf_crop',(.065,.105,.030),(.125,.165,.055),.25),F_('usf_tan',(.27,.17,.095),.9),F_('usf_ballast',(.20,.175,.155),.95),F_('usf_coach',(.035,.085,.055),.35),NIT.emit('usf_bulb','us',(1.,.62,.28),45.,day=.01),strata('usf_strata'),F_('usf_black',(.016,.015,.015),.45),F_('usf_pool',(.03,.30,.36),.05),leaf('usf_sage',(.16,.17,.115),(.27,.25,.16),.15)]
BK,ND,TRM,LOG,RG,RB_,GL,WH,CH,RD,CO,AS,SG,ST_,IR,NE,AD,CW,BI,HO,CV,TE,YE,PK,RU,DI,CR_,TN_,BA,GN,BU,SR,BL,PO,SA=range(35)
def outm(B,n,c,at=None,rz=0.,s=1.,dz=0.):
    o=B.out(n,MU,c)
    if at is not None: o.location=(at[0],at[1],(at[2] if len(at)>2 else G1(*at[:2]))+dz);o.rotation_euler[2]=rz;o.scale=(s,)*3
    return o
def uvs(i): return D4.uvbox(i,4,8)
RZ2=lambda dx,dy:math.atan2(-dx,dy)
def place(o,x,y,rz=0.,s=1.,dz=0.,coll=None,name=None,z=None):
    e=bpy.data.objects.new((name or o.name+'_i'),o.data);(coll or cM).objects.link(e);e.location=(x,y,(G1(x,y) if z is None else z)+dz);e.rotation_euler[2]=rz;e.scale=(s,)*3;return e
def dl(L,x,y):      # distance to a polyline
    L=np.asarray(L,float)[:,:2];d=np.full(np.shape(x),1e9)
    for a,b in zip(L[:-1],L[1:]): u=b-a;t=np.clip(((x-a[0])*u[0]+(y-a[1])*u[1])/max(u@u,1e-9),0,1);d=np.minimum(d,np.hypot(x-a[0]-u[0]*t,y-a[1]-u[1]*t))
    return d
def drape(L,step=2.,sm=3):
    q=np.array(L,float)[:,:2];t=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];tt=np.arange(0,t[-1]+.01,step);P=np.stack([np.interp(tt,t,q[:,i]) for i in(0,1)],1)
    for _ in range(12): P[1:-1]=(P[:-2]+2*P[1:-1]+P[2:])/4
    return np.c_[P,gz(*P.T)]
# ---------------- roads
g=A.mat('usf_road');uv=g.uv();p_=g.obj();n=g.noise(p_,.8,7,.65);c=g.mix((.085,.080,.075),(.13,.12,.11),n.ss(.35,.65));ax=uv.y.abs();c=g.mix(c,(.58,.38,.05),(ax-.10).abs().lt(.045)*.85);c=g.mix(c,(.55,.53,.48),(ax-3.2).abs().lt(.05)*.8);c=g.mix(c,(.36,.25,.155),(ax+(n-.5)*1.4).ss(3.4,4.2));M_road=g.out(g.bsdf(c,.86))
def roadmesh(name,L,w=8.6,dz=.07):
    B=A.Build();P,T=D4.ribbon(B,np.asarray(L,float)[:,:3],w,0,h=dz,prof=[(-w/2,-.02),(-w/4,.03),(0,.06),(w/4,.03),(w/2,-.02)]);B.out(name,[M_road],cM);return P
WR3=drape(PL.W_ROAD);ER3=drape(PL.E_ROAD);VS3=drape(PL.VILLAGE_ST);DK=np.stack([np.linspace(-97,97,60),np.full(60,PL.NAVAJO),np.full(60,1.6)],1)
WR3[:6,2]=np.linspace(1.6,WR3[6,2],6);ER3[:6,2]=np.linspace(1.6,ER3[6,2],6);RALL=np.concatenate([WR3[::-1],DK[1:-1],ER3]);RALL=np.c_[np.stack([np.convolve(np.pad(RALL[:,i],6,mode='edge'),np.hanning(13)/np.hanning(13).sum(),'valid') for i in range(3)],1)]
for n_ in('us_road',): 
    if n_ in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n_])
roadmesh('us_rimroad',RALL);roadmesh('us_street',VS3,7.4)
TR.road(RALL[4:-4]+[0,0,.10],cM,'US',n=54,speed=13.,off=1.75,left=False,joined=True,ends='loop',turn=3.6,night='us',name='us_trf',seed=4)
log('roads',len(RALL)*2)
# ---------------- Navajo bridge: steel arch over the inner gorge
B=A.Build();y0=PL.NAVAJO;xa,xb=-70.,66.;zs=(G1(xa,y0)-1,G1(xb,y0)-1);X=np.linspace(-1,1,29);arc=lambda t,u:np.where(True,-5.5-u-(( -zs[0]-5.5) if 0 else 1)*0,0)
za=lambda x,u:(-5.-u)+np.where(x<(xa+xb)/2,zs[0]+5.,zs[1]+5.)*(np.abs(2*(x-(xa+xb)/2)/(xb-xa))**2.0)
xs_=np.linspace(xa,xb,27)
for s in(-1,1):
    yy=y0+s*4.2;t_=np.c_[xs_,0*xs_+yy,za(xs_,0.)];b_=np.c_[xs_,0*xs_+yy,za(xs_,3.4+1.6*np.abs(2*(xs_-(xa+xb)/2)/(xb-xa)))];B.tube(t_,.42,4,IR);B.tube(b_,.42,4,IR)
    for i in range(27):
        B.tube([t_[i],b_[i]],.18,4,IR);B.tube([t_[i],(xs_[i],yy,.6)],.20,4,IR)
        if i<26: B.tube([t_[i],b_[i+1]] if i%2 else [b_[i],t_[i+1]],.16,4,IR);B.tube([(xs_[i],yy,.4),t_[i+1]] if i<13 else [t_[i],(xs_[i+1],yy,.4)],.12,4,IR)
for i in range(0,27): B.tube([(xs_[i],y0-4.2,za(xs_[i],0.)),(xs_[i],y0+4.2,za(xs_[i],0.))],.16,4,IR)
B.box((0,y0,.95),(196,9.6,.9),CO)
for s in(-1,1):
    for x in np.arange(-96,97,3.): B.cyl((x,y0+s*4.7,1.3),(x,y0+s*4.7,2.5),.05,None,4,CH)
    for z in(1.9,2.45): B.tube([(-96,y0+s*4.7,z),(96,y0+s*4.7,z)],.045,4,CH)
for x in np.arange(-88,90,22.): B.cyl((x,y0+4.6,1.3),(x,y0+4.6,6.5),.07,None,5,IR);B.tube([(x,y0+4.6,6.5),(x,y0+2.6,6.9)],.05,4,IR);B.box((x,y0+2.6,6.8),(.3,.7,.12),BU)
for s,xx in((0,-84),(1,83)): B.box((xx,y0,-2.),(9,11.,7.),ST_)
outm(B,'us_navajo_bridge',cM);log('bridge')
# ---------------- forest: 26 m tiles of ponderosa
TILES=[]
for k in range(8):
    B=A.Build();n=int(rf.integers(8,13));Q=[]
    while len(Q)<n:
        q=rf.uniform(-12,12,2)
        if all(np.hypot(*(q-w_))>3.6 for w_ in Q): Q.append(q);D4.pine(B,q[0],q[1],-.6,rf.uniform(11,25)*(1 if rf.random()<.8 else .45),rf,BK,ND)
    for i in range(10): q=rf.uniform(-12,12,2);D4.bush(B,q[0],q[1],0,rf.uniform(.4,1.),rf,[SA,ND][i%3==0],10,.32)
    for i in range(4): q=rf.uniform(-12,12,2);D4.rock(B,q[0],q[1],0,rf.uniform(.3,.9),rf,ST_)
    q=rf.uniform(-9,9,2);a=rf.uniform(0,6.28);B.cyl((q[0],q[1],.2),(q[0]+7*math.cos(a),q[1]+7*math.sin(a),.25),.24,.12,6,BK);TILES.append(B.out(f'us_pines_{k}',MU,None))
GP=A.group('us_src_pines',TILES);KEEP=[(PL.LOG if False else -232,722,34),(*PL.HELI,20),(PL.DEPOT[0],PL.DEPOT[1],24),(-300,1030,40),(-352,872,30),(PL.CAMP[0],PL.CAMP[1],27),(-262,741,26),(-284,908,16),(-250,905,18),(-312,880,18)]+[(a,b,c+6) for a,b,c in PL.GLADES.values()]
P_=[]
for i,x in enumerate(np.arange(-450,-90,12.8)):
    for y in np.arange(265,1180,12.8):
        x_,y_=x+rf.uniform(-5,5),y+rf.uniform(-5,5)
        if edge(x_,y_)<13 or np.hypot(x_,y_)>1184: continue
        q=gz(np.array([x_,x_+9,x_-9,x_,x_]),np.array([y_,y_,y_,y_+9,y_-9]))
        if q.min()<-2.2: continue
        if min(dl(RALL[:,:2],x_,y_),dl(VS3,x_,y_))<13.5 or dl(PL.RAIL,x_,y_)<13 or min(dl(q_,x_,y_) for q_ in PL.DIRT)<9 or any(np.hypot(x_-a,y_-b)<c for a,b,c in KEEP): continue
        dc=np.hypot(CAM[:,0]-x_,CAM[:,1]-y_);k_=int(dc.argmin())
        if dc[k_]<30 and CAM[k_,2]<34: continue
        if wd.fbm(np.array(x_/90),np.array(y_/90),3,14)<-.36: continue
        P_.append((x_,y_,q.min()+.25))
P_=np.array(P_);A.scatter('us_forest_w',GP,P_,None,rf.uniform(.85,1.12,len(P_)),None,cM);FOREST=P_;log('forest tiles',len(P_))
# small pine groups on the narrow rims
SM=[]
for k in range(4):
    B=A.Build()
    for i in range(3): q=rf.uniform(-3.4,3.4,2);D4.pine(B,q[0],q[1],-.8,rf.uniform(7,14),rf,BK,ND)
    for i in range(6): q=rf.uniform(-5,5,2);D4.bush(B,q[0],q[1],0,rf.uniform(.4,.9),rf,SA,10,.3)
    SM.append(B.out(f'us_pines_s{k}',MU,None))
GS=A.group('us_src_pines_s',SM);y_=rf.uniform(262,1170,1700);x_=rf.uniform(-1,1,1700)*y_*.4142;z_=gz(x_,y_);dc=np.min(np.hypot(CAM[:,None,0]-x_,CAM[:,None,1]-y_),0);ok=(z_>-1.6)&(edge(x_,y_)>6.5)&(np.hypot(x_,y_)<1190)&(dl(RALL[:,:2],x_,y_)>8.5)&(dl(VS3,x_,y_)>9)&(dl(PL.RAIL,x_,y_)>7)&(dc>16)
for a,b,c in KEEP+[(243,722,22)]: ok&=np.hypot(x_-a,y_-b)>c*.8
strip=(x_>0)&(y_>745);ok&=~strip|(rf.random(1700)<.25);ok&=np.min([dl(q_,x_,y_) for q_ in PL.DIRT],0)>6;ok&=seat(x_,y_,3.6,.9)[2];P_=np.c_[x_,y_,z_][ok];P_[:,2]=ground(*P_.T,1.5);A.scatter('us_forest_s',GS,P_,None,rf.uniform(.7,1.15,len(P_)),None,cM);log('small groups',len(P_))
# ---------------- houses
def house(w,l,h,rise,wall,rf_,porch=True,chim=True,sgn=None,seed=0,trim=TRM,door=RD):
    r=np.random.default_rng(seed);B=A.Build();B.box((0,0,-.35),(w+.3,l+.3,1.1),ST_);B.box((0,0,h/2+.2),(w,l,h),wall);W=D4.walls(w,l)
    for k,(M,L) in enumerate(W):
        M=M.copy();M[2,3]=.2;n=max(1,int(L/2.6))
        for i in range(n):
            x=-L/2+(i+.5)*L/n
            if k==0 and i==n//2: D4.door(B,M,x,1.1,2.1,door,trim);continue
            for zz in(1.55,4.2):
                if zz+.8<h: D4.window(B,M,x,zz,1.05,1.15,GL,trim)
    D4.gable(B,w,l,h+.2,rise,rf_,trim,.55,None,wall,.55)
    if porch:
        B.box((0,l/2+1.2,.12),(w,2.4,.2),PK);B.add([(-w/2-.3,l/2,2.9),(w/2+.3,l/2,2.9),(w/2+.3,l/2+2.7,2.45),(-w/2-.3,l/2+2.7,2.45)],quads=[(3,2,1,0)],mat=rf_)
        for x in np.linspace(-w/2+.15,w/2-.15,4): B.cyl((x,l/2+2.4,.1),(x,l/2+2.4,2.5),.08,None,6,trim)
        for x in(-w*.3,w*.28): B.box((x,l/2+1.,.55),(.6,.6,.1),PK);B.box((x,l/2+.75,.85),(.6,.08,.6),PK)
    if chim: D4.chimney(B,w*.22,-l*.18,h,h+rise+1.,ST_)
    for i in range(14): B.cyl((-w/2-.75+.0,-l/2+.3+(i%5)*.26,.12+(i//5)*.24),(-w/2-.15,-l/2+.3+(i%5)*.26,.12+(i//5)*.24),.12,None,5,BK)
    B.cyl((w/2+.7,-l*.3-.7,.75),(w/2+.7,-l*.3+.7,.75),.42,None,8,WH);B.cyl((w/2+.45,l*.42,0),(w/2+.45,l*.42,.85),.3,None,8,RU)
    B.tube([(w*.3,l*.1,h+rise*.4),(w*.3,l*.1,h+rise+1.5)],.02,3,CH);B.tube([(w*.3-.5,l*.1,h+rise+1.4),(w*.3+.5,l*.1,h+rise+1.4)],.015,3,CH);B.box((-w/2-.03,l*.2,1.3),(.1,.35,.45),IR)
    if sgn is not None: M=W[0][0].copy();D4.sign(B,M,0,h+.9,min(w*.8,6),min(w*.2,1.5),SG,uvs(sgn),trim,.25)
    return B
HS=[house(*a,seed=i).out(f'us_house_{i}',MU,None) for i,a in enumerate([(7,9,3.0,2.6,LOG,RG),(6,8,2.8,2.8,LOG,RB_),(8,11,5.4,3.0,PK,RG),(7,8,3.0,2.4,AD,RB_),(9,12,5.6,3.4,LOG,RB_),(6.5,9,3.0,3.0,ST_,RG)])]
st=house(11,13,5.4,2.6,LOG,RG,sgn=9,seed=11).out('us_store',MU,None);po=house(8,10,3.4,2.4,ST_,RB_,sgn=10,seed=12).out('us_postoffice',MU,None);vc=house(12,18,4.6,3.6,ST_,RG,sgn=29,seed=13).out('us_visitors',MU,None)
B=house(8,15,5.2,4.6,WH,RB_,porch=False,chim=False,seed=14);B.box((0,8.1,5.),(3.2,3.,10.),WH);D4.gable(B,3.2,3.2,10,1.2,RB_,WH,.2,A.rotz(0,(0,8.1,0)));D4.lathe(B,[(2.0,11.),(0.05,18.)],RB_,4,c=(0,8.1));B.box((0,8.1,18.7),(.12,.12,1.5),CH);B.box((0,8.1,18.9),(.8,.12,.12),CH);ch_=B.out('us_church',MU,None)
def on_road(L,s,side,off):      # point beside a line, heading towards the line
    L=np.asarray(L,float);t=np.r_[0,np.cumsum(np.hypot(*np.diff(L[:,:2],axis=0).T))];q=np.array([np.interp(s,t,L[:,i]) for i in(0,1)]);d=np.array([np.interp(min(s+2,t[-1]),t,L[:,i])-np.interp(max(s-2,0),t,L[:,i]) for i in(0,1)]);d/=np.hypot(*d);n=np.array([d[1],-d[0]])*side;p=q+n*off;return p[0],p[1],RZ2(*(-n)),d
nh=0
for s,sd,o_,ob_ in((8,1,13,HS[0]),(8,-1,14,ch_),(28,1,14,st),(30,-1,12,HS[2]),(47,1,13,po),(48,-1,14,vc),(66,1,12,HS[4]),(70,-1,13,HS[1]),(84,1,13,HS[5]),(88,-1,13,HS[3]),(20,1,32,HS[3]),(42,1,33,HS[1]),(62,1,31,HS[0]),(18,-1,34,HS[5]),(38,-1,33,HS[4]),(60,-1,34,HS[3]),(80,-1,31,HS[0])):
    x,y,a,_=on_road(VS3,s,sd,o_);place(ob_,x,y,a);nh+=1
for i in range(30):      # cabins between the pines along the rim road
    s=rf.uniform(330,730);sd=rf.choice([-1,1]);x,y,a,_=on_road(WR3,s,sd,rf.uniform(14,19))
    if edge(x,y)>8 and G1(x,y)>-.5 and np.hypot(x+232,y-722)>42 and np.min(np.hypot(CAM[:,0]-x,CAM[:,1]-y))>26 and np.hypot(x+262,y-741)>24: place(HS[i%6],x,y,a);nh+=1
log('houses',nh,A.tris())
# water tower, flag
def tank(h,r,col,sgn=None):
    B=A.Build()
    for i in range(6): a=i*pi/3;B.tube([(r*1.05*math.cos(a),r*1.05*math.sin(a),-.4),(r*.8*math.cos(a),r*.8*math.sin(a),h)],.16,5,TRM);B.tube([(r*.98*math.cos(a),r*.98*math.sin(a),h*.3),(r*.86*math.cos(a+pi/3),r*.86*math.sin(a+pi/3),h*.75)],.06,3,TRM)
    D4.lathe(B,[(0,h),(r,h),(r*1.02,h+r*1.3),(r*1.1,h+r*1.3),(0,h+r*1.9)],col,18);B.cyl((0,0,0),(0,0,h),.12,None,6,IR)
    for z in np.linspace(h+.3,h+r*1.2,5): D4.lathe(B,[(r*1.03,z-.05),(r*1.05,z),(r*1.03,z+.05)],IR,18)
    if sgn is not None: D4.sign(B,np.eye(4),0,h+r*.7,r*1.6,r*.5,SG,uvs(sgn),TRM,r*1.06)
    return B
place(tank(9,2.6,PK,8).out('us_watertower',MU,None),-206,1012,.6);place(tank(13,3.4,WH,9).out('us_villagetank',MU,None),-352,925,.2)
# ---------------- steam railway
RL3=drape(PL.RAIL[:-1]+[PL.RAIL[-1]],2.);RL3=TR.smooth_line(RL3,2.,6,True);B=A.Build();D4.track(B,RL3,BA,TRM,CH);outm(B,'us_track',cM)
def loco():
    B=A.Build();n=16;Y=lambda p,m:D4.lathe(B,p,m,n,M=np.array([[1,0,0,0],[0,0,1,0],[0,1,0,2.45],[0,0,0,1.]]))
    Y([(0,5.4),(.72,5.35),(.80,5.1),(.80,-.6),(.95,-.7),(.95,-2.2)],BL);Y([(.83,4.1),(.83,4.2)],CH);Y([(.83,1.6),(.83,1.7)],CH);B.box((0,1.4,1.45),(1.5,8.4,.35),BL);B.box((0,-3.4,2.7),(2.7,2.6,2.6),GN);B.box((0,-3.5,4.1),(3.0,3.2,.16),BL);B.box((0,-2.08,3.2),(1.9,.05,.8),GL)
    for s in(-1,1): B.box((s*1.36,-3.3,3.1),(.04,1.3,.9),GL);B.box((s*1.05,4.3,1.2),(.6,1.5,.75),BL);B.tube([(s*1.12,4.0,1.1),(s*1.12,-.6,.95)],.06,5,CH)
    for y,R in((4.6,.42),(3.7,.42),(2.2,.78),(.5,.78),(-1.2,.78)):
        for s in(-1,1): VH_wheel(B,y,s*.80,R,.14)
    D4.lathe(B,[(.0,3.1),(.26,3.1),(.24,3.9),(.42,4.3),(.42,4.45),(.0,4.45)],BL,12,c=(0,4.6));D4.lathe(B,[(.36,3.1),(.36,3.65),(0,3.9)],YE,12,c=(0,2.4));D4.lathe(B,[(.36,3.1),(.36,3.6),(0,3.85)],BL,12,c=(0,.6));B.cyl((0,5.35,3.5),(0,5.75,3.5),.26,.30,12,BU);B.box((0,-.6,3.5),(.12,.12,.5),YE)
    for i in range(9): x=-1.1+i*.275;B.tube([(x,5.5,1.2),(x*.25,6.6,.25)],.05,4,RD)
    B.box((0,5.4,1.25),(2.5,.25,.35),RD);return B
def VH_wheel(B,y,x,R,w):
    t=np.linspace(0,2*pi,15);B.grid(np.stack([np.stack([np.full(15,x+k*w/2),y+q*np.cos(t),R+.52+q*np.sin(t)-.0],-1) for k,q in((-1,R*.3),(-1,R),(1,R),(1,R*.3))]),RD if R>.6 else BL,smooth=False)
def tender():
    B=A.Build();B.box((0,0,1.9),(2.6,6.2,1.9),GN);B.box((0,0,2.95),(2.3,5.6,.5),BL)
    for y in(-2.,-1.,1.,2.):
        for s in(-1,1): VH_wheel(B,y,s*.80,.42,.14)
    for s in(-1,1): D4.sign(B,D4.walls(2.6,6.2)[1 if s>0 else 3][0],0,2.0,4.6,1.15,SG,uvs(8),YE,.03)
    return B
def coach(col=GN):
    B=A.Build();L=17.;VH.shell(B,[(-L/2,1.05),(L/2,1.05),(L/2,3.5),(L/2-.3,3.95),(-L/2+.3,3.95),(-L/2,3.5)],1.42,.35,col,0);VH.shell(B,[(-L/2+1.5,3.9),(L/2-1.5,3.9),(L/2-1.9,4.35),(-L/2+1.9,4.35)],.7,.15,BL,1);B.box((0,0,.95),(2.3,L-1,.3),BL)
    for i in range(12): y=-L/2+1.2+i*(L-2.4)/11;VH.side(B,VH.rect(y-.45,y+.45,2.2,3.05),1.42,GL,.012);VH.side(B,VH.rect(y-.53,y+.53,2.12,3.13),1.42,YE,.006)
    for z in(1.9,3.3): VH.side(B,VH.rect(-L/2+.2,L/2-.2,z-.03,z+.03),1.42,YE,.012)
    for y in(-L/2+2,-L/2+3.6,L/2-3.6,L/2-2):
        for s in(-1,1): VH_wheel(B,y,s*.80,.42,.14)
    return B
TRN=[loco().out('us_loco',MU,None),tender().out('us_tender',MU,None),coach().out('us_coach',MU,None),coach(RD).out('us_coach_r',MU,None)]
LL=float(np.linalg.norm(np.diff(RL3,axis=0),axis=1).sum());s0=[LL*.62];s0.append(s0[0]-8.4)
for i in range(6): s0.append(s0[1]-12.2-i*17.9)
TR.run('us_train',cM,TRN,RL3+[0,0,.0],s0,8.,0.,[0,1,2,2,3,2,2,3]);
import importlib.util as _iu;_s=_iu.spec_from_file_location('wisps',ROOT+'/shared/gen/wisps.py');WI=_iu.module_from_spec(_s);_s.loader.exec_module(WI);M_steam=WI.material('us_steam',(.86,.86,.88),.75,.35,1.6,cut=(.40,.70));k=9
stm=WI.cards('us_steam_c',cM,np.c_[rf.normal(0,.4,k),4.6-np.arange(k)*4.2,4.4+np.arange(k)*.75],3.+np.arange(k)*1.0,3.2+np.arange(k)*.9,rf.uniform(-.5,.5,k)+pi/2,M_steam,rf);cM.objects.unlink(stm);o_=TR.run('us_train_steam',cM,[stm],RL3,[s0[0]],8.,0.,[0]);o_.visible_shadow=False
# depot: long log station, platform, freight shed, crowd
dx,dy=PL.DEPOT;dep=house(9,26,4.6,3.6,LOG,RG,porch=False,sgn=8,seed=21);
for s in(-1,1): dep.add([(s*4.4,-14,3.7),(s*4.4,14,3.7),(s*8.6,14,3.1),(s*8.6,-14,3.1)],quads=[(0,1,2,3) if s>0 else (3,2,1,0)],mat=RG);[dep.cyl((s*8.2,y,0),(s*8.2,y,3.2),.11,None,6,TRM) for y in np.linspace(-13,13,8)]
dep=dep.out('us_depot',MU,None);place(dep,-201,1028,0.,dz=.2);B=A.Build();B.box((0,0,0),(5.,62,.8),PK);[B.box((rf.uniform(-1.5,1.5),y,.6),(.6,1.6,.45),TRM) for y in np.arange(-26,28,9)];[B.cyl((1.9,y,.4),(1.9,y,4.),.06,None,5,IR) or B.box((1.9,y,4.1),(.35,.35,.4),BU) for y in np.arange(-28,30,14)];outm(B,'us_platform',cM,(-191.4,1028),0.,dz=.25)
# ---------------- Route 66 strip on the east rim
def lot(w,l): B=A.Build();B.box((0,0,-.35),(w,l,.8),AS);[B.box((x,0,.052),(.1,l*.8,.004),WH) for x in np.arange(-w/2+2,w/2,2.8)];return B
def diner():
    B=lot(26,20);w,l=16.,6.5;z=.05;t=np.linspace(0,pi,9);sec=[(-l/2,0),(-l/2,2.7)]+[(-l/2*math.cos(a),2.7+1.1*math.sin(a)) for a in t[1:-1]]+[(l/2,2.7),(l/2,0)];VH.shell(B,[(a,b+z) for a,b in sec],w/2,1.2,CH,0,0.)
    for sgn_,Mx in((1,D4.walls(w,l)[0][0]),(-1,D4.walls(w,l)[2][0])):
        for x in np.arange(-w/2+1.6,w/2-1,1.55): D4.window(B,Mx,x,1.95,1.35,1.1,GL,CH,False)
        B.box((0,.08,.75),(w-1.5,.05,.18),RD,M=Mx);B.box((0,.08,1.12),(w-1.5,.05,.18),RD,M=Mx);B.box((0,.08,2.95),(w-1.5,.05,.12),NE,M=Mx,rnd=.1)
    M=D4.walls(w,l)[0][0];D4.door(B,M,0,1.4,2.2,GL,RD);D4.sign(B,M,0,4.6,7,1.75,SG,uvs(0),CH,-.6);B.box((0,-.6,5.6),(7.2,.12,.1),NE,M=M,rnd=.1);B.box((3,0,4.1),(1.6,1.3,.8),CH);B.cyl((-4,0,3.8),(-4,0,5.),.2,None,8,CH);return B
def pylon(i,j,h=13.,w=5.4,rn=.1):
    B=A.Build();[B.cyl((x,0,-.5),(x,0,h),.16,None,6,IR) for x in(-w*.32,w*.32)]
    for z,q,hh in((h-1.2,i,1.5),(h-3.2,j,1.1)):
        for f in(0,1): D4.sign(B,A.rotz(pi*f),0,z,w,hh*w/5.4*1.1,SG,uvs(q),IR,.16);
        B.box((0,0,z+hh*.62),(w+.3,.34,.09),NE,rnd=rn);B.box((0,0,z-hh*.62),(w+.3,.34,.09),NE,rnd=rn)
    t=np.linspace(0,2*pi,11)[:-1];[B.box((.95*math.cos(a),0,h+.9+.95*math.sin(a)),(.16,.2,.16),NE,rnd=rn) for a in t];return B
def gas():
    B=lot(28,20);B.box((0,-5.6,1.9),(13,6,3.6),WH);B.box((0,-5.6,3.75),(13.5,6.5,.3),RD);M=np.eye(4);M[1,3]=-2.6
    for x in(-4.4,-1.4,2.): D4.window(B,M,x,1.7,2.2,1.9,GL,RD,False)
    D4.door(B,M,4.8,1.2,2.2,GL,RD);D4.sign(B,M,0,3.15,5,1.0,SG,uvs(5),RD,.1);B.box((0,3.,4.5),(12,8,.5),WH);B.box((0,3.,4.5),(12.2,8.2,.18),RD);B.box((0,3,4.22),(9,.5,.06),BU);D4.sign(B,A.rotz(0,(0,7.05,0)),0,4.6,3,.75,SG,uvs(3),RD,.1)
    for x in(-4.6,4.6): B.cyl((x,3,0),(x,3,4.4),.16,None,8,RD)
    for x in(-2.4,0,2.4): B.box((x,3,.15),(1.2,2.2,.25),CO);B.box((x,3,1.05),(.55,.45,1.6),RD,bev=.06);B.cyl((x,3,1.95),(x,3,2.0),.32,None,12,WH);B.box((x,3.24,1.4),(.4,.02,.4),WH)
    for i in range(6): B.cyl((-9+i*.7,-6,.05),(-9+i*.7,-6,.95),.29,None,8,[RU,TE,YE][i%3])
    return B
def motel():
    B=lot(44,34)
    for (cx,cy,a,n) in((0,-12,0,10),(-18,2,pi/2*-1,6)):
        M0=A.rotz(a,(cx,cy,0));w=n*3.9;B.box((0,0,1.5),(w,6,3.),AD,M=M0);B.box((0,.9,3.15),(w+.8,8.4,.25),WH,M=M0);B.box((0,4.9,.1),(w,1.8,.15),CO,M=M0);W=M0@np.array([[1,0,0,0],[0,1,0,3.0],[0,0,1,0],[0,0,0,1.]])
        for i in range(n): x=-w/2+(i+.5)*3.9;D4.door(B,W,x-1.1,.95,2.1,TE,WH);D4.window(B,W,x+.6,1.55,1.5,1.1,GL,WH);B.box((x-1.1,.12,2.5),(.2,.15,.2),BU,M=W);B.box((x+.6,.25,.55),(.8,.4,.4),WH,M=W);B.cyl((x-1.9,1.8,0),(x-1.9,1.8,3.),.06,None,5,WH,M=W);B.box((x+.9,-3.,3.5),(.8,.8,.5),CH,M=W)
    B.box((9,5,.12),(13,8,.2),CO);B.box((9,5,.2),(10,5.4,.06),PO);[B.box((9+x,5+y,.45),(.7,1.8,.1),[YE,TE,RD][i%3]) for i,(x,y) in enumerate(((-4,3.4),(-2,3.4),(0,3.4),(2,3.4),(4,3.4)))];return B
def teepee():
    B=A.Build();n=14;D4.lathe(B,[(3.2,-.4),(3.1,.3),(1.8,4.4),(.35,8.6)],WH,n);D4.lathe(B,[(3.02,.75),(2.72,1.7)],RD,n,sx=1.005);D4.lathe(B,[(1.35,6.0),(1.02,7.)],TE,n)
    for i in range(7): a=i*.9;B.tube([(.3*math.cos(a),.3*math.sin(a),8.2),(-.7*math.cos(a),-.7*math.sin(a),10.)],.06,4,TRM)
    D4.door(B,A.rotz(0,(0,2.75,0)),0,1.,1.9,RD,TRM);D4.window(B,A.rotz(-1.1,(2.45,1.3,0)),0,1.9,.7,.7,GL,TRM);return B
def dino():
    B=A.Build();t=np.linspace(0,1,22);y=-9+20*t;z=3.4+np.where(t<.45,-2.6*(1-t/.45)**1.5,0)+np.where(t>.62,8.2*np.clip((t-.62)/.38,0,1)**1.25,0);r=1.65*np.exp(-((t-.45)/.20)**2)+.30+.25*(t>.93);B.tube(np.c_[0*t+.5*np.sin(t*5),y,z],r,12,GN)
    B.tube([(.5*math.sin(5),11,11.6),(.5*math.sin(5),12.6,11.2)],[.55,.3],8,GN)
    for sx in(-1,1):
        for yy in(-2.4,2.6): B.tube([(sx*.8,yy,3.2),(sx*1.25,yy+.2,1.7),(sx*1.25,yy,-.3)],[.72,.55,.5],8,GN)
    return B
def drivein():
    B=lot(46,40);B.box((0,-19,8.2),(22,.6,10.5),WH);[B.box((x,-20,5.5),(.4,.4,12),IR) for x in np.linspace(-10,10,6)];[B.tube([(x,-20,10),(x,-24,0)],.12,4,IR) for x in np.linspace(-10,10,6)];B.box((0,14,1.6),(8,5,3.),TE);B.box((0,14,3.3),(9,6,.25),RD);D4.sign(B,A.rotz(pi,(0,11.4,0)),0,2.4,5,1.2,SG,uvs(27),RD,.1)
    for i in range(3):
        for x in np.arange(-18,19,6): B.cyl((x,-8+i*7,0),(x,-8+i*7,1.2),.05,None,5,CH)
    return B
def windpump():
    B=A.Build();[B.tube([(sx*1.3,sy*1.3,-.3),(0,0,11)],.06,4,IR) for sx in(-1,1) for sy in(-1,1)]
    for z in(3,6,8.5): q=1.3*(1-z/11);B.tube([(-q,-q,z),(q,-q,z),(q,q,z),(-q,q,z),(-q,-q,z)],.035,3,IR)
    for i in range(16): a=i*pi/8;c,s=math.cos(a),math.sin(a);B.add([(c*.5-s*.05,.5,11.2+s*.5+c*.05),(c*1.7-s*.28,.62,11.2+s*1.7+c*.28),(c*1.7+s*.28,.42,11.2+s*1.7-c*.28)],tris=[(0,1,2)],mat=CH)
    B.box((0,-1.5,11.2),(.04,1.7,.9),RD);D4.lathe(B,[(0,0),(2.2,0),(2.2,.8),(2.1,.8),(2.1,.65),(0,.65)],CH,16,c=(3.6,0));return B
def billboard(i,j):
    B=A.Build();[B.box((x,0,2.6),(.25,.25,6),TRM) for x in(-4,-1.4,1.4,4)];D4.sign(B,np.eye(4),0,5.2,10,2.5,SG,uvs(i),TRM,.2);D4.sign(B,A.rotz(pi),0,5.2,10,2.5,SG,uvs(j),TRM,.2);[B.box((x,1.1,3.7),(.4,.3,.15),BU) for x in(-3,0,3)];return B
def shop(i,col,w=12,l=9): B=lot(w+8,l+10);B2=house(w,l,3.8,.6,col,RU,False,False,None,int(i)+40);B.merge(B2,A.rotz(0,(0,-2,0)));M=A.rotz(0,(0,-2+l/2,0));B.box((0,.0,4.7),(w+.2,.3,2.2),col,M=M);D4.sign(B,M,0,4.8,w*.8,w*.2,SG,uvs(i),TRM,.22);B.add([(-w/2,l/2-2,3.2),(w/2,l/2-2,3.2),(w/2,l/2+.6,2.7),(-w/2,l/2+.6,2.7)],quads=[(3,2,1,0)],mat=RD);return B
yR=lambda y:float(np.interp(y,ER3[:,1],np.r_[0,np.cumsum(np.hypot(*np.diff(ER3[:,:2],axis=0).T))]))
ITEMS=[(792,-1,21,windpump()),(808,-1,17,diner()),(800,-1,8.5,pylon(0,30)),(846,-1,18,gas()),(838,1,9,pylon(3,5,11,4.6,.9)),(893,-1,27,motel()),(884,-1,8.8,pylon(1,2,14,5.6,.5)),(958,-1,8.5,pylon(15,7,12,5.4,.7)),(985,-1,17,shop(4,AD,15,10)),(1011,-1,21,dino()),(1004,-1,9,billboard(13,6)),(1050,-1,28,drivein()),(873,1,15,shop(25,WH,9,7)),(915,1,14,shop(12,RU,10,8)),(963,1,14,shop(6,PK,9,7)),(1012,1,14,shop(24,TE,11,8)),(780,1,11,billboard(5,23)),(935,1,10.5,billboard(11,26)),(1040,1,10.5,billboard(27,4)),(1078,1,13,shop(14,AD,10,7))]
for i,(y,sd,o_,B) in enumerate(ITEMS): x,y_,a,_=on_road(ER3,yR(y),sd,o_);outm(B,f'us_r66_{i:02d}',cM,(x,y_),a,dz=.12)
tp=teepee().out('us_teepee',MU,None)
for i in range(7): x,y_,a,_=on_road(ER3,yR(942+i*4.6-abs(i-3)*0),-1,20+9*math.sin(i*pi/6));place(tp,x,y_,a+.2*(i-3))
B=A.Build();pq=[on_road(ER3,s,1,6.6)[:2] for s in np.arange(150,yR(1094),34.)];ok_=[np.min(np.hypot(CAM[:,0]-q[0],CAM[:,1]-q[1]))>24 for q in pq];i0=0      # the line ends before the flight path and starts again behind it
for i1 in range(len(pq)+1):
    if i1==len(pq) or not ok_[i1]:
        if i1-i0>1: D4.poles(B,[(a,b,G1(a,b)) for a,b in pq[i0:i1]],TRM,IR,8.6,1,.7)
        i0=i1+1
outm(B,'us_poles_e',cM);B=A.Build();pq=[on_road(WR3,s,-1 if s<300 else 1,6.4)[:2] for s in np.arange(120,720,33.)];pq=[q for q in pq if np.min(np.hypot(CAM[:,0]-q[0],CAM[:,1]-q[1]))>14];D4.poles(B,[(a,b,G1(a,b)) for a,b in pq],TRM,IR,8.6,1,.7);outm(B,'us_poles_w',cM);log('route 66',A.tris())
# parked cars: joined in groups
def parked(name,spots,seed=1,mix=('lt_suv','lt_estate','car_minivan','lt_suv','lt_estate')):
    r=random.Random(seed);obs=TR.vehicles(['lt_suv','lt_estate','car_minivan','car_rv','car_pickup','car_sedan'],1);nm=['lt_suv','lt_estate','car_minivan','car_rv','car_pickup','car_sedan'];c=bpy.data.collections.get('us_src_parked') or bpy.data.collections.new('us_src_parked')
    if not c.objects:
        for i,o in enumerate(obs): e=bpy.data.objects.new(f'us_pk_{i}',o.data);c.objects.link(e)
    P=np.array([s[:2] for s in spots]);A.scatter(name,c,np.c_[P,gz(*P.T)+.14],np.array([s[2] for s in spots]),1.,np.array([s[3] if len(s)>3 else r.choice([0,1,4,5,0,1]) for s in spots]),cM)
SP=[]
for y,sd,o_,n,w in((808,-1,9.5,6,3.0),(893,-1,14,9,3.4),(985,-1,8.6,4,3.2),(873,1,8.5,5,3.),(1012,1,8.4,3,3.)):
    for k in range(n):
        if rf.random()<.85: x,y_,a,_=on_road(ER3,yR(y)+(k-n/2)*w,sd,o_);SP.append((x,y_,a))
for i in range(3):
    for k in range(7):
        if rf.random()<.8: x,y_,a,_=on_road(ER3,yR(1050)+(k-3)*5.6,-1,20+i*7);SP.append((x,y_,a+pi))
cx,cy=PL.CAMP
for k in range(9): a=k*.7;SP.append((cx+19*math.cos(a),cy+15*math.sin(a),a+1.1,3 if k%2 else 4))
for k in range(12): x,y_,a,_=on_road(VS3,8+k*7,1 if k%2 else -1,5.6);SP.append((x,y_,a+pi/2))
parked('us_parked',SP);log('parked',len(SP))
# ---------------- canyon floor and ledges
def leafytile(k,n,R=11,h=(7,13)):
    B=A.Build()
    for i in range(n): q=rf.uniform(-R,R,2);hh=rf.uniform(*h);D4.leafy(B,q[0],q[1],-.3,hh,hh*.42,rf,BK,CW,90,.55,7)
    for i in range(8): q=rf.uniform(-R,R,2);D4.bush(B,q[0],q[1],0,rf.uniform(.5,1.2),rf,CW,12,.35)
    return B.out(f'us_cotton_{k}',MU,None)
CT=[leafytile(k,n) for k,n in enumerate((4,5,6))]+[leafytile(3,2,3),leafytile(4,1,1)]
def tent(col):
    B=A.Build();B.add([(-1.3,-1.6,0),(1.3,-1.6,0),(1.3,1.6,0),(-1.3,1.6,0),(0,-1.2,1.5),(0,1.2,1.5)],quads=[(0,3,5,4),(1,4,5,2)],tris=[(0,4,1),(3,2,5)],mat=col);B.box((1.9,0,.2),(.5,.8,.35),TE);return B
TNT=[tent(c).out(f'us_tentl_{i}',MU,None) for i,c in enumerate((YE,RD,TE,CV))]
def table(): B=A.Build();B.box((0,0,.75),(1.9,.8,.07),PK);[B.box((0,s*.75,.45),(1.9,.3,.06),PK) for s in(-1,1)];[B.tube([(x,-.7,0),(x,.35,.74)],.04,4,PK) or B.tube([(x,.7,0),(x,-.35,.74)],.04,4,PK) for x in(-.7,.7)];return B
tb=table().out('us_table',MU,None)
# Phantom Ranch
px,py,pz=PL.PHANTOM;PH=house(6,8,2.8,2.2,ST_,RG,seed=31).out('us_ph_cabin',MU,None);PC=house(9,16,3.2,2.8,ST_,RG,sgn=16,seed=32).out('us_ph_hall',MU,None);ax_p=np.array([math.cos(math.radians(68)),math.sin(math.radians(68))]);nx_p=np.array([-ax_p[1],ax_p[0]]);pp_=lambda a,b:(px+ax_p[0]*a+nx_p[0]*b,py+ax_p[1]*a+nx_p[1]*b);rzp=math.radians(68-90)
place(PC,*pp_(2,-7),rzp+pi/2,dz=.1)
for a,b,c in((-20,-7,1.2),(-19,6,-1.4),(-9,8,-1.5),(13,8,-1.6),(21,-6,1.5),(22,5,-1.5)): place(PH,*pp_(a,b),rzp+pi/2+(0 if b<0 else pi),dz=.1)
for a,b,k,s in((-24,0,0,.8),(-13,-1,1,.7),(10,-1,2,.75),(24,0,1,.75),(2,9,3,1.),(-3,-13,3,1.),(16,-12,4,1.)): place(CT[k],*pp_(a,b),a,s)
for i,(a,b) in enumerate(((5,4),(8,6.5),(4.5,8),(-4,4),(-14,3.4),(-16,10))): place(TNT[i%4],*pp_(a,b),i*1.3);place(tb,*pp_(a+2.6,b-1.5),i)
B=A.Build();q=[pp_(a,b) for a,b in((-9,-12),(1,-12.5),(1,-16),(-9,-16),(-9,-12))];D4.fence(B,q,PK,1.3,2.2,(.4,.75,1.),.05,gz);[D4.beast(B,*pp_(a,b),G1(*pp_(a,b)),a,'horse',rf,[TN_,BI][i%2],HO,.85) for i,(a,b) in enumerate(((-7,-14),(-5,-13.4),(-3,-14.6),(-1,-13.6)))];outm(B,'us_ph_corral',cM)
# suspension bridge
(ax0,ay0),(bx0,by0),zd=PL.BRIDGE;a_=np.array([ax0,ay0]);b_=np.array([bx0,by0]);u=np.linspace(0,1,34);L_=np.outer(1-u,a_)+np.outer(u,b_);T_=(b_-a_)/np.hypot(*(b_-a_));N_b=np.array([T_[1],-T_[0]]);zz=zd+1.6*(1-(2*u-1)**2);B=A.Build();D4.ribbon(B,np.c_[L_,zz],1.7,PK,prof=[(-.85,-.1),(-.85,.05),(.85,.05),(.85,-.1)]);cab=zd+3.0+8.2*(2*u-1)**2
for s in(-1,1):
    e=L_+N_b*s*1.05;B.tube(np.c_[e,cab],.07,5,IR);B.tube(np.c_[e,zz+1.1],.035,4,IR);[B.tube([(*e[i],zz[i]),(*e[i],cab[i])],.022,3,IR) for i in range(1,33)]
    for p,q,d in((a_,cab[0],-1),(b_,cab[-1],1)): f=p+N_b*s*1.25;B.tube([(*f,G1(*p)-3),(*(p+N_b*s*1.05),q+.4)],.22,6,IR);g_=p+T_*d*13+N_b*s*1.4;B.tube([(*(p+N_b*s*1.05),q),(*g_,G1(*g_)+.2)],.07,5,IR)
for p,q in((a_,cab[0]),(b_,cab[-1])): B.tube([(*(p-N_b*1.1),q-.4),(*(p+N_b*1.1),q-.4)],.14,5,IR);B.box((*p,zd-1.3),(4,4,2.6),ST_,rz=math.atan2(T_[1],T_[0]))
outm(B,'us_suspension',cM);log('phantom')
# creeks and falls
import water as W
WC=W.river('us_creek_w',color=(.020,.30,.29),speed=1.6,clear=.7,chop=.4,foam=1.0)
def cling(name,p0,hd,H,reach):
    """lays the curtains of a W.fall over the rock below the lip: steep where it drops, sliding where it slopes. Heights come from the real terrain and wall meshes"""
    from mathutils import Vector
    a=math.radians(hd);fw=np.array([math.sin(a),math.cos(a)]);rt=np.array([math.cos(a),-math.sin(a)]);p0=np.array(p0,float);Bv=list(ground(None,0,0).values());dn=Vector((0,0,-1));obs=[o for o in cM.objects if o.name.startswith(name+'_curtain')]
    wmax=max(np.abs(((np.array([v.co for v in o.data.vertices])[:,:2]-p0[:2])@rt)).max() for o in obs)*.92;nc=13;us=np.linspace(-wmax,wmax,nc);dt=.2;t=np.arange(-.5,reach+1.01,dt)
    def top(x,y): h=[b.ray_cast(Vector((x,y,p0[2]+2.)),dn,H+30)[0] for b in Bv];h=[q.z for q in h if q is not None];return max(h) if h else p0[2]-H
    h=np.array([[top(*(p0[:2]+fw*q+rt*u)) for u in us] for q in t]);lo=p0[2]-H-.4;zc=np.empty(len(t));hc=h[:,4:9].mean(1);zc[0]=p0[2]
    for i in range(1,len(t)): zc[i]=min(zc[i-1]+.02,max(hc[i]+.10,zc[i-1]-7.*dt,lo))
    z=np.empty(h.shape);z[0]=p0[2]
    for i in range(1,len(t)): z[i]=np.minimum(z[i-1]+.05,np.maximum(np.minimum(h[i]+.10,zc[i]+.6),np.maximum(z[i-1]-7.*dt,zc[i]-.5)))
    z[1:-1]=(z[:-2]+2*z[1:-1]+z[2:])/4;z[:,1:-1]=(z[:,:-2]+2*z[:,1:-1]+z[:,2:])/4;zm=z.mean(1);arc=np.r_[0,np.cumsum(np.hypot(dt,np.diff(zm)))];nr=int(arc[-1]/.40)+2;q=np.linspace(0,arc[-1],nr);G=np.stack([np.interp(q,arc,z[:,k]) for k in range(nc)],1);St=np.interp(q,arc,t)
    nu=max(13,int(wmax*2/.30));U=np.linspace(-1,1,nu);J=(U+1)/2*(nc-1);j0=np.clip(J.astype(int),0,nc-2);f=(J-j0)[None];Zg=G[:,j0]*(1-f)+G[:,j0+1]*f;Zm=G.mean(1);tx=np.gradient(St);tz=np.gradient(Zm);l=np.maximum(np.hypot(tx,tz),1e-6);nx,nz=-tz/l,tx/l;V=np.cumsum(np.gradient(q)/(2.+7.*np.abs(tz)/l));ql=q[:,None]
    for k,o in enumerate(obs):
        lift=.02+.09*k+.05*(k+1)*np.sin(U*11+k*2.+ql*.35)*np.clip(ql/3,0,1);w_=wmax*U[None]*(.86+.14*np.clip(ql/6,0,1));S_=St[:,None]+nx[:,None]*lift;Z_=Zg+nz[:,None]*lift
        co=np.stack([p0[0]+fw[0]*S_+rt[0]*w_,p0[1]+fw[1]*S_+rt[1]*w_,Z_],-1).reshape(-1,3);m=o.data.materials[0];nm=o.name;bpy.data.objects.remove(o)
        W._mesh(nm,co,W._grid(nr,nu),cM,[m],dict(drop=np.repeat(np.clip(p0[2]-Zm,0,H)[:,None],nu,1).ravel(),u=np.repeat(U[None],nr,0).ravel()),np.stack([w_+31*k,np.repeat(V[:,None],nu,1)],-1).reshape(-1,2))
    log('clings',name,'%.1f m high, %.1f m out, %.1f m of water, foot %.1f under the lip'%(H,reach,arc[-1],p0[2]-Zm[-1]))
def creek_path(C,gz):
    """water that lies on the ground: dense line, level, half width, split into stretches where it drops over a ledge"""
    C=np.array(C,float);t=np.r_[0,np.cumsum(np.hypot(*np.diff(C[:,:2],axis=0).T))];q=np.arange(0,t[-1],.5);X=np.stack([np.interp(q,t,C[:,j]) for j in range(4)],1)
    for j in(0,1,3): X[2:-2,j]=np.convolve(X[:,j],np.ones(5)/5,'valid')
    g=np.minimum.reduce([gz(X[:,0]+a,X[:,1]+b) for a,b in((0,0),(.6,0),(-.6,0),(0,.6),(0,-.6))]);lev=np.where(X[:,2]-g>1.6,g+.35,X[:,2]);lev=np.minimum.accumulate(lev);n=len(q);k=8;S=[];i=0;s0=0
    while i<n-k:
        if lev[i]-lev[i+k]>5.:      # a ledge: find where it starts and where the water stands again
            while i<n-2 and lev[i]-lev[i+1]<.35: i+=1
            j=i+1
            while j<n-k and lev[j]-lev[j+k]>1.6: j+=1
            j=min(j+2,n-3);S.append((s0,i,j));s0=j;i=j
        else: i+=1
    S.append((s0,n-1,None));T=np.gradient(X[:,:2],axis=0);T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-6);N=np.c_[T[:,1],-T[:,0]];W_=np.zeros((n,2))
    for e,sd in enumerate((-1,1)):
        w=np.linspace(.25,1.,10)[:,None]*X[None,:,3];gg=gz((X[None,:,0]+sd*N[None,:,0]*w).ravel(),(X[None,:,1]+sd*N[None,:,1]*w).ravel()).reshape(w.shape);ok=np.minimum.accumulate(gg>lev[None]-1.5,0);W_[:,e]=np.maximum(ok.sum(0)/10*.75+.25*ok[0],.12)*X[:,3]
        W_[:,e]=np.convolve(np.pad(W_[:,e],3,mode='edge'),np.ones(7)/7,'valid')
    return q,X[:,:2],lev,W_,N,S
def creek(name,C,wide=1.):
    q,X,lev,W_,N,S=creek_path(C,gz);mz_=ground(X[:,0],X[:,1],lev-.3,1.0,far=70.);S=[list(v) for v in S]
    for k_,v in enumerate(S):      # the water must not run on where the real rock has already dropped away under it
        if v[2] is not None:
            while v[1]>v[0]+4 and lev[v[1]]-min(mz_[v[1]-1:v[1]+1])>1.5: v[1]-=1
    V=[];Q=[];Uv=[];Fo=[];De=[];n0=0;v=np.linspace(-1,1,13);kk=0
    for a,b,_ in S:
        if b-a<4: continue
        r=np.arange(a,b+1);z0=lev[r].copy();z0[1:-1]=np.convolve(np.pad(z0,3,mode='edge'),np.ones(7)/7,'valid')[1:-1];w=np.where(v[None]<0,W_[r,0:1],W_[r,1:2])*v[None];X_=X[r][:,None]+N[r][:,None]*w[...,None];sl=np.abs(np.gradient(z0,q[r]));z=np.repeat(z0[:,None],13,1)+.12*np.minimum(sl,1.5)[:,None]*wd.fbm(X_[...,0],X_[...,1],3,5);i_=np.arange(z.size).reshape(z.shape)+n0;n0+=z.size
        V.append(np.concatenate([X_,z[...,None]],-1).reshape(-1,3));Q.append(np.stack([i_[:-1,:-1],i_[1:,:-1],i_[1:,1:],i_[:-1,1:]],-1).reshape(-1,4));Uv.append(np.stack([np.repeat(q[r][:,None],13,1),w],-1).reshape(-1,2));fo=np.clip(sl[:,None]*1.6,0,1)*.9+.35*np.clip(np.abs(v)[None]-.8,0,1)*4*(1-np.abs(v)[None])
        if kk: fo=fo+.9*np.exp(-(q[r]-q[a])/3.)[:,None]
        if _ is not None: fo=np.maximum(fo,np.clip(1-(q[b]-q[r])/2.2,0,1)[:,None]*.85)
        Fo.append(fo.clip(0,1).ravel());De.append(np.repeat(((1-v**2)*1.1+.06)[None],len(r),0).ravel());kk+=1
    A.mesh(name,np.concatenate(V),quads=np.concatenate(Q),uv=np.concatenate(Uv),attrs=dict(foam=np.concatenate(Fo),depth=np.concatenate(De)),mats=[WC],coll=cM);m=0
    for a,b,e in S:
        if e is None: continue
        d=X[e]-X[b];H_=float(lev[b]-lev[e]);L_=float(np.hypot(*d));W.fall(f'{name}_fall{m}',cM,(float(X[b,0]),float(X[b,1]),float(lev[b]+.05)),math.degrees(math.atan2(d[0],d[1])),float(W_[b].sum()*1.02*wide**.3),H_,v0=1.4,layers=3,clumps=0,mist=3,density=.25,strands=.5);cling(f'{name}_fall{m}',(float(X[b,0]),float(X[b,1]),float(lev[b]+.05)),math.degrees(math.atan2(d[0],d[1])),H_,L_);log(name,'fall',m,'at',X[b].round(1),'drop %.1f m, out %.1f m, %.1f m wide'%(H_,L_,W_[b].sum()));m+=1
creek('us_creek_a',PL.CREEK_A);creek('us_creek_b',PL.CREEK_B,1.25);log('creeks',A.tris())
# Supai village on the mesa
sx,sy=PL.SUPAI;hg=A.Build();D4.lathe(hg,[(3.4,-.5),(3.3,2.2)],LOG,8,smooth=False);D4.lathe(hg,[(3.8,2.1),(2.2,3.6),(.4,4.2),(0,4.2)],DI,8,smooth=False);D4.door(hg,A.rotz(0,(0,3.05,0)),0,1.,1.8,PK,TRM);hg.cyl((0,0,4.),(0,0,5.),.15,None,6,IR);hg=hg.out('us_hogan',MU,None)
CRP=[];
for k,(m,h,g_) in enumerate(((CR_,1.6,1.1),(CR_,.5,.8),(CW,.35,1.),(YE,.7,.7))): B=A.Build();D4.crops(B,16,24,m,rf,h,g_,1.5,DI);D4.fence(B,[(-8.6,-12.6),(8.6,-12.6),(8.6,12.6),(-8.6,12.6),(-8.6,-12.6)],PK,1.1,3.4,(.5,.9),.045);CRP.append(B.out(f'us_plot_{k}',MU,None))
HH=[HS[1],HS[3],hg,HS[0],hg,HS[5],HS[3]];k=0
for i in range(17):
    a=i*2.4;r=9+11.5*math.sqrt(i);x,y=sx-4+r*math.cos(a)*1.15,sy+r*math.sin(a)*.72
    if G1(x,y)>-68 and dl(np.array(PL.CREEK_B)[:3,:2],x,y)>6 and x<292: place(HH[i%7],x,y,rf.uniform(0,6.28),.95);k+=1
for i,(x,y,a) in enumerate(((186,1062,.3),(206,1072,.3),(226,1082,.25),(180,1090,.3),(272,1072,.1),(200,1046,.2))): place(CRP[i%4],x,y,a)
for i,(x,y) in enumerate(((252,1032),(230,1014),(246,1060),(216,1028),(268,1050),(262,1018),(224,1052),(280,1034),(196,1082),(172,1074),(240,1090),(212,1056))): place(CT[i%5],x,y,i,.8)
B=A.Build();D4.fence(B,[(252,1078),(268,1086),(262,1100),(246,1092),(252,1078)],PK,1.3,2.4,(.45,.85,1.15),.05,gz);[D4.beast(B,x,y,G1(x,y),a,'horse',rf,[TN_,BI,TN_][i%3],HO,.95) for i,(x,y,a) in enumerate(((254,1086,.4),(258,1090,2.),(256,1093,1.),(261,1088,3.),(250,1089,5.)))];outm(B,'us_corral',cM)
place(house(8,10,3.6,2.4,ST_,RB_,sgn=28,seed=51).out('us_supai_store',MU,None),232,1034,2.6);log('supai houses',k)
# cliff dwellings in the alcove
x0,y0,z0=PL.ALCOVE;B=A.Build();W4=lambda x,y,w,d:A.rotz(pi/2,(x,y,0))      # +y of the frame looks west, out of the alcove
def room(x,y,w,d,h,tone=AD):
    B.box((x,y,h/2-.4),(d,w,h+.8),tone,bev=.06);B.box((x,y,h+.12),(d+.05,w+.05,.24),ST_);M=A.rotz(pi/2,(x-d/2,y,0))
    for f in range(int(h/2.3)):
        for q in np.arange(-w/2+.8,w/2-.4,1.7):
            if rf.random()<.62: ww,hh=(.55,.6) if f or rf.random()<.5 else (.75,1.35);B.box((q,.0,.15+f*2.3+(hh/2+(.9 if hh<1 else 0))),(ww,.08,hh),BL,M=M)
        for q in np.arange(-w/2+.4,w/2,.75): B.cyl((q,-.1,2.15+f*2.3),(q,.42,2.15+f*2.3),.06,None,5,TRM,M=M)
for r_,(xx,hs) in enumerate(((x0+6.,(4.8,7.2,9.4,7.,4.7,7.1,4.8,9.2,6.9)),(x0+1.8,(2.4,4.8,4.7,2.5,4.9,2.4,4.6,4.8,2.4)),(x0-2.4,(2.3,0,2.4,2.3,0,2.4,2.4,0,2.3)))):
    y=y0-19.5
    for h in hs:
        w=rf.uniform(3.6,4.9)
        if h: room(xx,y+w/2,w-.15,4.1,h*rf.uniform(.95,1.08),AD if rf.random()<.7 else ST_)
        y+=w
D4.lathe(B,[(2.3,-.5),(2.1,6.5),(1.9,10.8),(2.05,10.8),(2.05,11.3),(0,11.3)],AD,16,c=(x0+3.2,y0-3.));B.box((x0+4.,y0+13.,5.6),(3.6,3.6,11.2),AD,bev=.08)
for yk in(-14,-6.5,3,11,17): D4.lathe(B,[(2.0,.05),(2.0,.55),(1.7,.55),(1.7,.02),(0,.02)],ST_,16,c=(x0-6.2,y0+yk));B.tube([(x0-6.2,y0+yk,.1),(x0-6.9,y0+yk+.3,3.2)],.06,4,TRM)
for i in range(9): yy=y0-17+i*4.3;xx=x0-.4;[B.tube([(xx-1.3,yy+e,0),(xx-.1,yy+e,4.6)],.05,4,TRM) for e in(-.25,.25)];[B.tube([(xx-1.3+1.2*t,yy-.25,4.6*t),(xx-1.3+1.2*t,yy+.25,4.6*t)],.035,3,TRM) for t in np.linspace(.1,.9,8)]
outm(B,'us_cliff_dwellings',cM,(0,0,z0));vy=np.linspace(-27,27,55);pr=np.array([(19.,16.5),(9,17.),(-1,16.8),(-8,15.6),(-9.6,14.4),(-9.2,13.0),(-6,13.4),(0,13.9),(5,13.2),(9.,11.),(11.5,7.),(12.5,1.),(13.5,-2)],float);K_=np.clip(1-(np.abs(vy)/27)**4,0,1)[:,None]
XX=x0+pr[None,:,0]*(1-.0*K_)+(1-K_)*(12-pr[None,:,0])*.95;ZZ=z0+pr[None,:,1]-(1-K_)*np.where(pr[None,:,1]>11,(pr[None,:,1]-8)*.5,0);YY=np.repeat(y0+vy[:,None],len(pr),1);nz_=wd.fbm(YY/5,ZZ/4+XX/6,4,7);A.mesh('us_alcove_roof',np.stack([XX+1.2*nz_,YY,ZZ+.8*wd.fbm(YY/4,XX/4,4,8)],-1).reshape(-1,3),quads=wd._quads(55,len(pr),True),mats=[M_face],coll=cM,attrs=dict(cl=np.ones(YY.size),dr=np.full(YY.size,60.),cav=np.zeros(YY.size),talus=np.zeros(YY.size),depth=np.full(YY.size,20.)));log('alcove')
# hoodoos and the arch
hx,hy=PL.HOODOO
for q_ in range(3):
    B=A.Build()
    for i in range(20):
        a,r=rf.uniform(0,6.28),46*math.sqrt(rf.random());x,y=hx+r*math.cos(a)*.62,hy+r*math.sin(a)
        if edge(x,y)<34 or G1(x,y)>-35: continue
        z=G1(x,y);h=rf.uniform(7,25)*(1-.4*r/46);R=rf.uniform(1.5,3.1)*(h/16)**.4;t=np.linspace(0,1,15);k_=rf.integers(1,999);pr=R*(1.35-.75*t+.42*wd.fbm(t*6+k_,0*t+i,3,3)+.30*(np.abs(t-.90)<.07))*np.where(t>.97,.45,1.);th=np.linspace(0,2*pi,13);d=1+.22*wd.fbm(np.cos(th)*1.2+k_,np.sin(th)*1.2,3,4);d[-1]=d[0];t=np.r_[t,1.012];pr=np.r_[pr,.0];B.grid(np.stack([np.c_[x+pr*d[j]*math.cos(b),y+pr*d[j]*math.sin(b),z-1.5+(h+1.5)*t] for j,b in enumerate(th)]),SR,smooth=True)
    if B.V: outm(B,f'us_hoodoos_{q_}',cM)
ax1,ay1=PL.ARCH;B=A.Build();t=np.linspace(0,1,30);a=pi*t;c=np.c_[-14.5*np.cos(a),1.5*np.sin(3*a),21*np.sin(a)**.8];r=3.1+2.7*np.abs(2*t-1)**2.2+.5*wd.fbm(t*7,0*t,3,3);th=np.linspace(0,2*pi,15);rad=np.stack([-np.cos(a),0*a,np.sin(a)],1)
P=np.stack([c+rad*(r*math.cos(b)*(1+.2*wd.fbm(t*9+math.cos(b),0*t+math.sin(b),3,4)))[:,None]+np.array([0,1,0])*(r*.8*math.sin(b))[:,None] for b in th]);P[-1]=P[0];B.grid(P,SR,flip=True);zA=G1(ax1,ay1);outm(B,'us_arch',cM,(ax1,ay1,min(G1(ax1-12*math.cos(.9),ay1-12*math.sin(.9)),zA)-1.5),.9)
B=A.Build()
for i in range(26): a=rf.uniform(0,6.28);r=rf.uniform(6,26);x,y=ax1+r*math.cos(a),ay1+r*math.sin(a);D4.rock(B,x,y,G1(x,y),rf.uniform(.5,2.2),rf,SR)
outm(B,'us_arch_rocks',cM);log('hoodoos')
# gold mine camp and the cable way
mx,my=PL.MINE;mz=G1(mx,my);B=A.Build();[B.tube([(sx*3.6,sy*2.6,-1),(sx*.8,sy*.8,15)],.22,5,TRM) for sx in(-1,1) for sy in(-1,1)];[B.tube([(-3.6,-2.6,0),(-9.5,-2,-1)],.2,5,TRM)]
for z in(3.5,7,10.5): q=1-z/19;B.tube([(-3.6*q,-2.6*q,z),(3.6*q,-2.6*q,z),(3.6*q,2.6*q,z),(-3.6*q,2.6*q,z),(-3.6*q,-2.6*q,z)],.12,4,TRM)
[B.tube([(0,x,15.3)+0*np.array([0]) if 0 else (.0+1.25*math.cos(a),x,15.6+1.25*math.sin(a)) for a in np.linspace(0,2*pi,13)],.09,4,IR) for x in(-.3,.3)];B.box((0,0,1.),(2.6,2.6,2.),PK);B.tube([(1.25,0,15.6),(13,0,2.6)],.04,3,IR);B.merge(house(6,8,3.,1.8,RU,RU,False,False,None,61),A.rotz(pi/2,(15,0,0)));B.merge(house(5,6,2.6,1.6,PK,RU,True,True,None,62),A.rotz(.4,(6,15,0)));B.merge(house(5,7,2.6,1.6,PK,RU,True,True,None,63),A.rotz(-.3,(-5,17,0)));B.box((-11,0,3.2),(4,5,4),PK);[B.box((-11+x,y,.6),(.3,.3,2.4),TRM) for x in(-1.7,1.7) for y in(-2.2,2.2)];D4.lathe(B,[(9,-1.5),(3.4,3.4),(0,4.6)],DI,18,c=(-20,-7));D4.sign(B,A.rotz(0,(0,1.4,0)),0,5.4,4.4,1.1,SG,uvs(20),TRM,1.6)
tk=np.array([(-12,-3.4,.0),(-4,-3.6,0),(6,-5.,0),(14,-9,0)]);[B.tube(tk+[0,s*.4,.12],.05,4,IR) for s in(-1,1)];[B.box((x,-4.2-.02*x*x/6,.02),(.2,1.3,.1),TRM) for x in np.arange(-11,14,1.1)];[B.box((x,-3.5-.05*max(x,0),.75),(1.5,1.,.8),RU) or [B.cyl((x+e,-4.05,.3),(x+e,-2.95,.3),.2,None,8,IR) for e in(-.45,.45)] for x in(-8,-5.6,3,5.4)]
outm(B,'us_mine',cM,(mx,my),.35);e1=np.array([mx-6,my+4,mz+9.]);e2=np.array([152.,430.,G1(152,430)+8.]);u=np.linspace(0,1,30)[:,None];cb=e1*(1-u)+e2*u-np.c_[0*u,0*u,14*u*(1-u)];B=A.Build();[B.tube(cb+[0,s,0],.045,4,IR) for s in(-1.2,1.2)]
for e in(e1,e2): zg=G1(e[0],e[1]);[B.tube([(e[0]+sx*1.5,e[1]+sy*1.5,zg-1),(e[0]+sx*.6,e[1]+sy*1.2,e[2]+.4)],.15,4,TRM) for sx in(-1,1) for sy in(-1,1)];B.box((e[0],e[1],e[2]+.4),(1.4,3.2,.3),TRM)
outm(B,'us_cableway',cM);B=A.Build();B.box((0,0,-2.4),(1.,1.4,.9),RU);[B.tube([(0,s*.6,-2.),(0,0,-.1)],.03,3,IR) for s in(-1,1)];bk=B.out('us_bucket',MU,None);C_=TR.smooth_line(TR.loop_line(cb[1:-1],1.2,1.2,False),1.5,1,True);LC=float(np.linalg.norm(np.diff(C_,axis=0),axis=1).sum());TR.run('us_buckets',cM,[bk],C_,np.arange(0,LC,17.),2.2,0.,[0]*len(np.arange(0,LC,17.)),joined=True);log('mine')
# skywalk, helipad, helicopter
sx,sy=PL.SKYWALK;d=np.array([.98,-.10]);d/=np.hypot(*d);n_=np.array([d[1],-d[0]]);t=np.linspace(0,pi,19);U_=np.r_[[(-16,7.5),(-10,7.5),(-4,7.5)],np.c_[7.5*np.sin(t)*1.7,7.5*np.cos(t)],[(-4,-7.5),(-10,-7.5),(-16,-7.5)]];z=2.2;P=np.array([[sx+d[0]*a+n_[0]*b,sy+d[1]*a+n_[1]*b,z] for a,b in U_]);B=A.Build();D4.ribbon(B,P,3.4,GL,prof=[(-1.7,0),(1.7,0)]);[D4.ribbon(B,P,.7,CH,prof=[(s*1.9-.3,-1.),(s*1.9-.3,.05),(s*1.9+.3,.05),(s*1.9+.3,-1.)]) for s in(-1,1)]
for s in(-1,1): T=np.gradient(P[:,:2],axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);N=np.c_[T[:,1],-T[:,0]];e=np.c_[P[:,:2]+N*s*1.75,P[:,2]];B.tube(e+[0,0,1.2],.05,5,CH);[B.tube([q,q+[0,0,1.2]],.04,4,CH) for q in e]
outm(B,'us_skywalk',cM);place(house(14,10,4.4,.8,AD,RU,False,False,29,71).out('us_skyhouse',MU,None),sx-26,sy+4,-pi/2,dz=.1)
hx,hy=PL.HELI;B=A.Build();D4.lathe(B,[(0,.1),(8,.1),(8.6,-.6)],CO,24);D4.lathe(B,[(6.2,.13),(6.8,.13)],WH,24);[B.box((x,0,.135),(.7,4.,.01),WH) for x in(-1.4,1.4)];B.box((0,0,.135),(2.4,.7,.01),WH);B.tube([(9,3,0),(9,3,5)],.05,4,CH);B.add([(9,3,5),(9,3,4.2),(11.4,3,4.4)],tris=[(0,1,2)],mat=RD);outm(B,'us_helipad',cM,(hx,hy),0,dz=.1);place(house(6,7,3,.6,WH,RU,False,False,18,72).out('us_helihut',MU,None),hx-6,hy+13,pi)
HB=TR.vehicles(['heli_body','heli_rotor'],1);place(HB[0],hx,hy,1.,dz=.1,name='us_heli_parked');place(HB[1],hx,hy,1.,dz=3.6,name='us_heli_parked_r')
hp=np.array([(-150,905,28),(-60,860,22),(30,900,14),(110,985,20),(120,1080,30),(40,1130,34),(-60,1090,30),(-120,1010,26),(-165,950,28)],float);hc=TR.smooth_line(np.r_[hp,hp[:1]],3.,60,True);tH=np.r_[0,np.cumsum(np.linalg.norm(np.diff(hc,axis=0),axis=1))];he=bpy.data.objects.new('us_heli',None);cM.objects.link(he)
for f in range(-20,1841,10):
    s=(f/30*17.)%tH[-1];p=np.array([np.interp(s,tH,hc[:,i]) for i in range(3)]);q=np.array([np.interp((s+4)%tH[-1],tH,hc[:,i]) for i in range(3)])-p;a=RZ2(q[0],q[1]);
    if f>-20: a=a0_+(a-a0_+pi)%(2*pi)-pi
    a0_=a;he.location=p;he.rotation_euler=(-.09,.12,a);he.keyframe_insert('location',frame=f);he.keyframe_insert('rotation_euler',frame=f)
for i,o in enumerate(HB): e=bpy.data.objects.new(f'us_heli_{i}',o.data);cM.objects.link(e);e.parent=he;e.location=(0,.1*i,3.5*i-.0);
dv=e.driver_add('rotation_euler',2).driver;dv.type='SCRIPTED';dv.expression='frame*1.13';log('helicopter')
# campground
for i in range(11): a=i*2.39;r=5+3.6*math.sqrt(i)*1.4;x,y=cx+r*math.cos(a)*1.2,cy+r*math.sin(a);place(TNT[i%4],x,y,a,1.15);place(tb,x+2.8,y+1.4,a*2)
B=A.Build();B.merge(house(7,6,2.8,1.4,LOG,RB_,False,False,None,81),A.rotz(0,(-20,10,0)));D4.sign(B,A.rotz(pi,(16,-13,0)),0,2.,4.,1.,SG,uvs(19),TRM,.1);[B.box((16+x,-13,1.),(.2,.2,2.4),TRM) for x in(-1.8,1.8)];outm(B,'us_camp_house',cM,(cx,cy),.3)
# ---------------- herds
AH=A.linkcol('shared/animals.blend',['HERD_HORSE_A','HERD_HORSE_B','HERD_HORSE_C','HERD_CATTLE_B','MARCH_HORSE_A'])
def inst(c,x,y,rz=0.,s=1.,coll=None,name=None,dz=0.,z=None): e=bpy.data.objects.new(name or 'us_i_'+c.name.lower(),None);e.instance_type='COLLECTION';e.instance_collection=c;(coll or cM).objects.link(e);e.location=(x,y,(G1(x,y) if z is None else z)+dz);e.rotation_euler[2]=rz;e.scale=(s,)*3;return e
def herdg(kind,n,x,y,gap,mat,s=1.,face=None):      # each animal stands on the ground
    P=[];t=0;B=A.Build();R=gap*math.sqrt(n)*.7;f=rf.uniform(0,6.28) if face is None else face
    while len(P)<n and t<4000:
        t+=1;q=np.array([x,y])+rf.normal(0,.55,2)*[R*1.2,R];sl=np.ptp(gz(np.array([q[0]-1,q[0]+1,q[0],q[0]]),np.array([q[1],q[1],q[1]-1,q[1]+1])))
        if sl<1.1 and edge(*q)>3 and all(np.hypot(*(q-w_))>gap*.6 for w_ in P): P.append(q);D4.beast(B,q[0],q[1],G1(*q)-.03,f+rf.normal(0,.8),kind,rf,mat,HO,s*(1 if rf.random()>.2 else .62),dark=BI if kind in('elk','bison') else None)
    if P: outm(B,f'us_{kind}_{int(x)}_{int(y)}',cM)
    return len(P)
na=herdg('bison',30,-352,872,3.4,BI,1.15)+herdg('bison',16,-330,1040,3.4,BI,1.15)+herdg('elk',18,-294,1030,4.,TN_,1.15)+herdg('elk',7,-288,1076,3.6,TN_,1.15,2.2)+herdg('elk',9,-205,870,4.,TN_,1.15)+herdg('deer',12,268,762,3.,TN_)+herdg('sheep',34,150,1086,1.8,WH)+herdg('sheep',26,120,1040,1.8,WH)+herdg('goat',14,280,1090,1.8,WH)
for x,y in((120,690),(146,742),(-128,742),(212,836),(-60,800),(60,870),(26,640),(-20,455),(112,560),(236,930),(140,1112),(-30,1060)): na+=herdg('bighorn',5,x,y,2.2,TN_,1.05)
for i,(x,y,a) in enumerate(((150,1064,.4),(70,556,1.2),(110,1010,2.),(-30,1100,.8),(-10,780,2.2),(40,285,1.))): inst(AH['HERD_HORSE_'+'ABC'[i%3]],x,y,a,.9);na+=18
log('animals',na)
# ---------------- people: joined groups (agent 6)
PE=[('plaza',-300,906,20,0),('plaza',-262,898,120,0),('market',-282,912,100,0),('queue',-193,1040,0,.65),('queue',-193,1012,180,.65),('plaza',-212,1050,40,0),('cafe',-246,822,60,0),('plaza',-272,836,10,0),('plaza',-146,978,90,0),('queue',-136,980,90,0),('plaza',204,1030,0,0),('field',206,1072,-15,0),('market',236,1046,60,0),('plaza',int(px-3),int(py+4),0,0),('cafe',int(px+4),int(py-6),70,0)]
npe=0
for i,(k,x,y,h,dz) in enumerate(PE): pp.group(k,(x,y,G1(x,y)+dz),h,kind='us',lod=2,coll=cM,seed=i,fit=(lambda a,b:G1(a,b)) if k not in('queue','baseball') and i>8 else None);npe+=24
for y,sd,o_,k in((806,-1,10,'plaza'),(893,-1,18,'plaza'),(984,-1,9,'plaza'),(1046,-1,22,'audience'),(1012,1,9,'plaza')): x,y_,a,_=on_road(ER3,yR(y),sd,o_);pp.group(k,(x,y_,G1(x,y_)+.15),-math.degrees(a),kind='us',lod=2,coll=cM,seed=int(y));npe+=24
log('people groups',len(PE)+5,'about',npe)
# hikers on every trail
TRL=[np.array(t_) for t_ in json.load(open(CA+'trail.json'))]
if len(TRL)>1:
    pt=[]
    for q in TRL[1:]:
        B=A.Build();D4.ribbon(B,q[::2],1.9,DI,h=.06,prof=[(-1.9,-2.2),(-1.15,-.05),(-.8,.03),(.8,.03),(1.15,-.05),(1.9,-2.2)]);outm(B,f'us_trail_{int(q[0,0])}_{int(q[0,1])}',cM);pt+=[[tuple(map(float,p)) for p in q[i:i+46:5,:3]] for i in range(5,len(q)-48,38)]
    pp.walkers(pt,'us',seed=15,coll=cM,lod=2,at_frame=800,many=2,name='us_hikers2');log('trails',len(TRL),'hikers',2*len(pt));npe+=2*len(pt)
# rafts all along the river
SK,OR=len(MU),len(MU)+1;MU+=[F_('usf_skin',(.44,.235,.145),.6),F_('usf_orange',(.72,.17,.015),.6)]
def raft_():
    B=A.Build();a=np.linspace(0,2*np.pi,33);q=np.sign(np.sin(a))*np.abs(np.sin(a))**.62;x=.88*np.sign(np.cos(a))*np.abs(np.cos(a))**.55;y=2.25*q;B.tube(np.stack([x,y,.30+.26*np.clip(np.abs(y)/2.25,0,1)**4],-1),.285,10,YE)
    B.tube(np.stack([x*1.20,y*1.075,.44+.26*np.clip(np.abs(y)/2.25,0,1)**4+.02*np.sin(a*16)],-1),.012,3,WH);B.box((0,0,.17),(1.5,3.7,.08),IR)
    for y in(-1.0,.05,1.1): B.tube([(-.66,y,.40),(0,y,.44),(.66,y,.40)],.19,9,TE)
    return B
def rafter_(B,x,y,z,v,h,sd):      # seated figure with vest, helmet, bare arms and a paddle
    c=float(np.random.random());le=.10;B.tube([(x,y-.03,z-.06),(x,y,z+.10),(x,y+le*.7,z+.34),(x,y+le,z+.47)],[.15,.175,.185,.12],9,v,rnd=c)
    for t in(.12,.30): B.tube([(x+.182*math.cos(a),y+le*t*1.6+.182*math.sin(a),z+t) for a in np.linspace(0,2*np.pi,10)],.012,3,IR)
    B.tube([(x,y+le,z+.46),(x,y+le+.015,z+.58)],[.058,.052],7,SK);cx,cy,cz=x,y+le+.03,z+.68
    for r_,k0,k1,m in((.098,0,math.pi,SK),(.122,0,math.pi*.53,h)): B.grid(np.stack([np.stack([cx+r_*np.sin(t)*np.cos(np.linspace(0,2*np.pi,11)),cy+r_*1.12*np.sin(t)*np.sin(np.linspace(0,2*np.pi,11)),cz+r_*1.22*np.cos(t)+0*np.linspace(0,1,11)],-1) for t in np.linspace(k0+.01,k1,8)]),m,flip=True,rnd=c)
    g_=[(x+sd*.10,y+.40,z+.44),(x+sd*.38,y+.34,z+.12)]
    for q,gp in zip((-sd,sd),g_): B.tube([(x+q*.17,y+le,z+.42),(x+q*.25,y+le+.10,z+.24)],[.055,.045],6,v,rnd=c);B.tube([(x+q*.25,y+le+.10,z+.24),gp],[.040,.030],6,SK)
    for q in(-1,1): B.tube([(x+q*.09,y,z+.02),(x+q*.13,y+.40,z+.05)],[.085,.065],6,IR);B.tube([(x+q*.13,y+.40,z+.05),(x+q*.12,y+.46,z-.32)],[.055,.04],6,SK)
    a0,a1=np.array(g_[0]),np.array(g_[1]);u=(a1-a0)/np.linalg.norm(a1-a0);B.tube([tuple(a0-u*.10),tuple(a1+u*.55)],.016,5,PK);B.tube([tuple(a1+u*.52),tuple(a1+u*.62),tuple(a1+u*.98)],[.03,.095,.085],5,YE)
np.random.seed(3);B=raft_()
for k,(x,y) in enumerate(((-.68,1.1),(.68,1.1),(-.68,.05),(.68,.05),(-.68,-1.0),(.68,-1.0),(0,-1.75))): rafter_(B,x,y,.62,[RD,OR,TE,OR,RD,TE,OR][k],[WH,YE,RD,YE,WH,TE,RD][k],1 if x>=0 else -1)
rl=B.out('us_raft_l',MU,None);B=raft_()      # moored: nobody on board, coolers, dry bags, oars
B.box((0,.55,.46),(.9,.45,.36),WH,bev=.03);B.box((0,-.45,.44),(1.0,.5,.32),TE,bev=.03);[B.tube([(x,y,.36),(x+.04,y+.28,.42),(x,y+.6,.36)],[.13,.17,.10],8,m) for x,y,m in((-.35,-1.7,RD),(.0,-1.75,OR),(.36,-1.7,TE),(.3,1.2,RD),(-.25,1.2,IR))]
for q in(-1,1): B.tube([(q*.95,-.9,.62),(q*1.02,1.7,.70)],.022,5,PK);B.tube([(q*1.02,1.6,.70),(q*1.03,1.75,.70),(q*1.05,2.3,.72)],[.03,.09,.08],5,PK)
rm=B.out('us_raft_m',MU,None)
RP=RIV if RIV[0,1]<RIV[-1,1] else RIV[::-1];RW=drape(RP[:,:2],3.);RW[:,2]=-146.6;rr_=np.hypot(RW[:,0],RW[:,1]);RW=RW[(rr_>72)&(rr_<1186)];_l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(RW,axis=0),axis=1))];LR_=float(_l[-1])
s0=np.arange(30,LR_-20,58.);_m=_l[np.argmin(np.hypot(RW[:,0]-62,RW[:,1]-718))];_p=(s0+3.1*820/30)%LR_;s0=s0[np.abs(_p-_m-5)>92]      # the six full rafts have this stretch for themselves
TR.run('us_rafts_far',cM,[rl],RW,s0,3.1,np.tile([1.5,-2.,.4],len(s0))[:len(s0)],[0]*len(s0),fade=6.,joined=True);log('rafts',len(s0),'of the light kind, the six full ones round arc',round(float(_m)))
# ---------------- pinyon and juniper on the red benches, river camps, roadside stalls
PJ=[]
for k in range(6):
    B=A.Build();n=int(rf.integers(4,8))
    for i in range(n): q=rf.uniform(-7,7,2);hh=rf.uniform(2.2,5.);D4.leafy(B,q[0],q[1],-.3,hh,hh*.55,rf,BK,ND,42,.42,5,.22,.9)
    for i in range(16): q=rf.uniform(-9,9,2);D4.bush(B,q[0],q[1],-.05,rf.uniform(.3,.8),rf,SA,11,.27)
    for i in range(5): q=rf.uniform(-8,8,2);D4.rock(B,q[0],q[1],-.1,rf.uniform(.3,1.1),rf,SR)
    PJ.append(B.out(f'us_pinyon_{k}',MU,None))
GJ=A.group('us_src_pinyon',PJ);y=rf.uniform(75,1190,9000);x=rf.uniform(-1,1,9000)*y*.4142;z=gz(x,y);sl=np.maximum(np.abs(gz(x+3,y)-gz(x-3,y)),np.abs(gz(x,y+3)-gz(x,y-3)))/6;RVX=RP[:,:2];dr_=np.min(np.hypot(RVX[::4,None,0]-x,RVX[::4,None,1]-y),0);ok=(z<-9)&(z>-143)&(sl<.42)&(edge(x,y)>5)&(np.hypot(x,y)<1192)&(dr_>24)&(wd.fbm(x/60,y/60,3,77)>-.12)&(np.min(np.hypot(CAM[:,None,0]-x,CAM[:,None,1]-y),0)>13)
for a,b,c in((px,py,27),(PL.ALCOVE[0]-4,PL.ALCOVE[1],26),(*PL.MINE,17),(*PL.SUPAI,34),(37,722,20)): ok&=np.hypot(x-a,y-b)>c
for C in(PL.CREEK_A,PL.CREEK_B,*PL.SLOTS): ok&=dl(np.array(C)[:,:2],x,y)>7
for q in TRL: ok&=dl(q[::8],x,y)>5
Pj=[]
for i in np.nonzero(ok)[0]:
    if all((x[i]-a)**2+(y[i]-b)**2>10.5**2 for a,b,_ in Pj): Pj.append((x[i],y[i],z[i]-.1))
    if len(Pj)>=620: break
Pj=np.array(Pj);Pj=Pj[seat(Pj[:,0],Pj[:,1],4.4,.6)[2]];Pj[:,2]=ground(*Pj.T,1.2)-.1;A.scatter('us_pinyons',GJ,Pj,None,rf.uniform(.75,1.2,len(Pj)),None,cM);log('pinyon tiles',len(Pj));nc=0;rc=[]
# sand bars with camps on the bank line, tamarisk and willow along the water
def bank(i,sd):
    d=RW[i+3,:2]-RW[i-3,:2];d/=np.hypot(*d);n=np.array([d[1],-d[0]])*sd;o=np.arange(5,34,.5);q=RW[i,:2]+n*o[:,None];zz=gz(q[:,0],q[:,1]);k=np.nonzero(zz>-146.3)[0]
    return (None,d,n) if not len(k) or k[0]==0 else (o[k[0]],d,n)
MU+=[F_('usf_barrock',(.20,.150,.118),.92)]
def wil(B,x,y,z,R,leaf):
    """willow or tamarisk: arching stems from one foot, narrow leaves along them (the rafts pass within a few metres)"""
    n=int(9+6*R);a=rf.uniform(0,2*pi,n);o=rf.uniform(.25,.95,n)*R;h=R*rf.uniform(.55,1.05,n);t=np.linspace(0,1,5)
    for i in range(n):
        P=np.c_[x+np.cos(a[i])*o[i]*t**1.4,y+np.sin(a[i])*o[i]*t**1.4,z+h[i]*np.sin(t*1.75)/math.sin(1.75)*.95];B.tube(P,[.016,.013,.010,.007,.003],3,leaf);q=np.linspace(.22,1.,int(8+7*R))
        C=np.stack([np.interp(q,t,P[:,j]) for j in range(3)],1);D4.leaves(B,C,5,.17,leaf,rf,3.2,.30,.62)
def bar_():
    B=A.Build();u=np.linspace(-1,1,23);v=np.linspace(0,1,9);U,V=np.meshgrid(u,v,indexing='ij');w=np.sqrt(np.clip(1-U**2,0,1));X_=U*17;Y_=6.-V*(15.5*w+.3);Z_=(1-V**2.2)*1.35*w**.8-.75+.16*wd.fbm(X_/3,Y_/3,3,5);B.grid(np.stack([X_,Y_,Z_],-1),DI,flip=True)
    for j in range(16): D4.rock(B,rf.uniform(-14,14),rf.uniform(-4,5),-.3,rf.uniform(.2,.9),rf,len(MU)-1)
    for j in range(9): wil(B,rf.uniform(-15,15),rf.uniform(3,5.5),.25,rf.uniform(.6,1.4),CW)
    return B.out('us_sandbar',MU,None)
SBR=bar_();TMK=[]
for k in range(4):
    B=A.Build()
    for j in range(9): x_=rf.uniform(-6,6);h_=rf.uniform(.8,2.6);wil(B,x_,rf.normal(.3,.5),-.2,h_,[CW,SA,CW][j%3])
    D4.leaves(B,np.c_[rf.uniform(-7,7,330),rf.normal(-.7,.3,330),rf.uniform(0,.35,330)],4,.34,CW,rf,8.,.95,.25)
    TMK.append(B.out(f'us_tamarisk_{k}',MU,None))
GTK=A.group('us_src_tamarisk',TMK);Tk=[]
for i in range(14,len(RW)-14):
    for sd in(-1,1):
        o,d,n=bank(i,sd)
        if o is None: continue
        q=RW[i,:2]+n*o;cd=np.min(np.hypot(CAM[:,0]-q[0],CAM[:,1]-q[1]));e_=edge(*q);far_=min([1e9]+[np.hypot(*(q-w)) for w in rc])
        if nc<9 and i%4==0 and far_>95 and cd>14 and e_>22 and np.hypot(*q)<1165 and np.hypot(q[0]-px,q[1]-py)>70:
            zs=gz(*(RW[i,:2]+n*o+np.outer(np.linspace(-14,14,7),d)).T)
            if zs.max()-zs.min()>16: continue
            rz=math.atan2(-n[0],n[1]);c=RW[i,:2]+n*(o+1.);place(SBR,*c,rz,1.,z=-146.75);loc=lambda a,b: c+d*a*(1)+n*b
            for j,(a,b) in enumerate(((-9,1.5),(-5.5,3),(6,3),(9.5,1.5))): t_=loc(a,b);place(TNT[j%4],*t_,rf.uniform(0,6.3),z=-146.35)
            t_=loc(0,1);place(tb,*t_,rz,z=-146.35);[place(rm,*loc(a,-6.8-abs(a)*.1),rz+rf.normal(0,.15),1.,z=-146.6) for a in(-6,-2.8,.6,4.)];pp.group('cafe' if nc%2 else 'plaza',(*loc(0,0),-146.3),(float(d[0]),float(d[1])),kind='us',lod=2,coll=cM,seed=i,fit=lambda a,b:np.full(np.shape(a),-146.3) if np.ndim(a) else -146.3);npe+=28;rc.append(q);nc+=1
        elif i%3==0 and far_>21 and cd>7 and e_>8 and np.hypot(*q)<1186 and rf.random()<.62: Tk.append((*(q+n*.6),-146.35,math.atan2(-n[0],n[1])+rf.normal(0,.15)))
Tk=np.array(Tk);A.scatter('us_tamarisks',GTK,Tk[:,:3],Tk[:,3],rf.uniform(.7,1.25,len(Tk)),None,cM);log('tamarisk strips',len(Tk))
log('river camps',nc,[tuple(int(v) for v in q) for q in rc])
def stalls(w): 
    B=A.Build();B.box((0,0,-.3),(30,9,.7),DI)
    for i in range(6): x=-11+i*4.4;[B.cyl((x+a,b,0),(x+a,b,2.5),.06,None,5,PK) for a in(-1.7,1.7) for b in(-1.2,1.2)];B.add([(x-2,-1.6,2.5),(x+2,-1.6,2.5),(x+2,1.6,2.9),(x-2,1.6,2.9)],quads=[(0,1,2,3)],mat=[CV,RD,TE,WH,YE,CV][i]);B.box((x,.3,.8),(3.2,1.,.1),PK);[B.box((x+rf.uniform(-1.4,1.4),.3+rf.uniform(-.3,.3),.95),(.25,.25,.2),int(rf.choice([TE,RD,YE,SR]))) for _ in range(9)]
    D4.sign(B,A.rotz(0,(0,1.7,0)),0,3.6,5,1.2,SG,uvs(w),PK,.1);return B
SP=[]
for R_,s,sd,w in((ER3,96,-1,7),(ER3,228,-1,4),(ER3,372,-1,6),(WR3,92,1,7),(WR3,214,1,4),(WR3,330,1,29)):
    x,y_,a,_=on_road(R_,s,sd,13.5)
    if np.ptp(gz(x+np.array([-9,0,9,0]),y_+np.array([0,-9,0,9])))>2.6: x,y_,a,_=on_road(R_,s,sd,10.5)
    outm(stalls(w),f'us_stalls_{int(y_)}_{sd}',cM,(x,y_),a,dz=.15);pp.group('plaza',(x,y_,G1(x,y_)+.2),-math.degrees(a),kind='us',lod=2,coll=cM,seed=int(y_));npe+=24;SP+=[(*on_road(R_,s+k*3.6-9,sd,7.2)[:2],a) for k in range(6) if rf.random()<.8]
parked('us_parked2',SP);log('people about',npe);log('fill done, tris',A.tris())

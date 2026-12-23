"""the filled plain, part 1: materials, roads, water, fields, trees, villages. Runs inside build.py (needs gz, cols, CAM, K, Y, TOWN, HS, MAR, SAN)"""
import a4mod as D4,a4traffic as TR,a4veh as VH,in_plan as PL,people as pp,water as W
cF=bpy.data.collections.get('in_FAR') or bpy.data.collections.new('in_FAR')
if cF.name not in bpy.data.collections['WEDGE_in'].children: bpy.data.collections['WEDGE_in'].children.link(cF)
rf=np.random.default_rng(91);G1=lambda x,y:float(gz(x,y)[0]);pi=math.pi;SGN=TI+'signs_hi.jpg';RZ2=lambda dx,dy:math.atan2(-dx,dy);F_=A.flat
# ---------------- materials, one list for every module
def leaf(n,a,b,tr=.45,var=(.78,1.25)):
    g=A.mat(n);q=(g.attr('rnd')+g.rand()*.35).frac();c=g.mix(a,b,q)*g.map(g.noise(g.pos(),.045,3),.3,.7,*var);return g.out(g.mixs(g.bsdf(c,.62,Specular_IOR_Level=.3),g.shader('BsdfTranslucent',Color=c*(2.1,1.75,.75)),tr))
def mudm(n,a,b,stain=.5):
    g=A.mat(n);p=g.obj();r=(g.attr('rnd')*3.1+g.rand()).frac();q=g.noise(p,.9,6,.65);c=g.mix(a,b,r)*g.map(q,.3,.7,.72,1.18);c=g.mix(c,c*(.45,.40,.36),g.map(p.z+q*1.2,1.5,.2,0,stain));return g.out(g.bsdf(c,.95,g.bump(q,.05,.6)))
def thatch():
    g=A.mat('inf_thatch');p=g.obj();u=g.uv();q=g.noise(g.xyz(p.x*2.,p.y*9.,p.z*3.),1.,6,.7);c=g.mix((.24,.17,.095),(.44,.33,.19),q.ss(.35,.65))*g.map(g.rand(),0,1,.7,1.1);return g.out(g.bsdf(c,.95,g.bump(q,.10,.9)))
def tilem():
    g=A.mat('inf_tile');u=g.uv();s=((u.x*24.).sin()*.5+.5);q=g.white(g.xyz((u.x*3.8)._m('FLOOR'),(g.obj().z*6)._m('FLOOR'),g.attr('rnd')));c=g.mix((.36,.115,.055),(.52,.21,.10),q)*g.map(s,0,1,.55,1.1);return g.out(g.bsdf(c,.85,g.bump(s,.05,.8)))
def brickm():
    g=A.mat('inf_brick');p=g.obj();t=nt(g,'brick_wall_02',p,2.4,(.384,.296,.198));return g.out(g.bsdf(t*g.mix((.36,.125,.065),(.46,.19,.10),g.attr('rnd')),.9))
def palm_(n,cols_):
    g=A.mat(n);r=(g.attr('rnd')*7.7+g.rand()*5.).frac();c=g.ramp(r,[(i/len(cols_),c_) for i,c_ in enumerate(cols_)],'CONSTANT');q=g.noise(g.obj(),.8,6,.66);st=g.noise(g.xyz(g.obj().x*1.4,g.obj().y*1.4,g.obj().z*.12),1.,5).ss(.5,.72);c=c*g.map(q,.3,.7,.75,1.12);return g.out(g.bsdf(g.mix(c,(.10,.08,.06),st*.4),.9))
def signm():
    g=A.mat('inf_sign');c=g.img(SGN,g.uv());return g.out(g.adds(g.bsdf(c,.55),g.shader('Emission',Color=c,Strength=NIT.val(g,'in')*2.4)))
def buff():
    g=A.mat('inf_fortstone');p=g.obj();w=g.noise(p,.09,5,.6);r=g.white(g.xyz(((p.x+p.y)*.9)._m('FLOOR'),(p.z*1.7)._m('FLOOR'),2.));c=g.mix((.46,.27,.135),(.58,.38,.21),w.ss(.35,.65))*g.map(r,0,1,.80,1.1);z=(p.z*1.7).frac();c=c*(z*(1-z)*4).ss(.02,.25).ln(0,1,.72,1.);st=g.noise(g.xyz(p.x*.8,p.y*.8,p.z*.05),1.,6).ss(.5,.72);return g.out(g.bsdf(g.mix(c,(.13,.085,.055),st*.55),.92,g.bump(g.noise(p,3.,6,.7),.08,.7)))
MI=[mudm('inf_mud',(.36,.235,.135),(.47,.33,.20)),thatch(),tilem(),brickm(),palm_('inf_paint',[(.56,.50,.40),(.20,.36,.46),(.55,.33,.15),(.50,.24,.20),(.33,.42,.28),(.60,.55,.46),(.52,.42,.18)]),palm_('inf_white',[(.68,.65,.58),(.62,.57,.48)]),F_('inf_wood',(.17,.10,.06),.8),F_('inf_iron',(.06,.055,.05),.6,Metallic=.4),M_win,M_cl,M_gold,signm(),
 mudm('inf_conc',(.34,.31,.27),(.44,.40,.35),.3),F_('inf_asph',(.085,.078,.07),.9),leaf('inf_mango',(.060,.120,.022),(.135,.200,.042),.46),leaf('inf_neem',(.095,.165,.032),(.195,.250,.065),.5),mudm('inf_bark',(.13,.09,.06),(.20,.15,.10),.2),leaf('inf_wheat',(.46,.33,.12),(.60,.45,.19),.3),leaf('inf_green',(.080,.170,.030),(.165,.255,.055),.45),leaf('inf_mustard',(.50,.37,.035),(.62,.48,.07),.3),mudm('inf_soil',(.19,.125,.075),(.26,.175,.105),0.),leaf('inf_hay',(.40,.29,.13),(.50,.38,.19),.1),
 F_('inf_trainblue',(.022,.085,.26),.4),F_('inf_cream',(.62,.52,.34),.55),F_('inf_red',(.46,.035,.022),.5),mudm('inf_buffalo',(.022,.020,.019),(.045,.038,.034),0.),mudm('inf_cow',(.44,.36,.27),(.60,.54,.45),0.),F_('inf_horn',(.12,.10,.08),.6),NIT.emit('inf_bulb','in',(1.,.60,.24),42.,day=.01),mudm('inf_goat',(.10,.065,.04),(.38,.29,.20),0.),leaf('inf_palm',(.090,.145,.034),(.180,.225,.065),.42),F_('inf_steel',(.42,.43,.44),.35,Metallic=.8),buff(),F_('inf_black',(.014,.013,.012),.6),F_('inf_ballast',(.23,.19,.155),.95),F_('inf_dirt',(.40,.285,.175),.95)]
MUD,THA,TIL,BRK,PLA,WHI,WOD,IRN,DRK,CLO,GLD,SGM,CON,ASP,MNG,NEE,BAR,WHT,GRN,MUS,SOI,HAY,BLU,CRE,RED,BUF,COW,HOR,BUL,GOA,PLM,STE,FST,BLK,BAL,DIR=range(36)
def outm(B,n,c,at=None,rz=0.,s=1.,dz=0.):
    o=B.out(n,MI,c)
    if at is not None: o.location=(at[0],at[1],(at[2] if len(at)>2 else G1(*at[:2]))+dz);o.rotation_euler[2]=rz;o.scale=(s,)*3
    return o
def place(o,x,y,rz=0.,s=1.,dz=0.,coll=None,name=None,z=None):
    e=bpy.data.objects.new((name or o.name+'_i'),o.data);(coll or cM).objects.link(e);e.location=(x,y,(G1(x,y) if z is None else z)+dz);e.rotation_euler[2]=rz;e.scale=(s,)*3;return e
uvs=lambda i:D4.uvbox(i,4,8);SI={k:i for i,k in enumerate('kirana saree medical paan petha mithai juta book zari halwai cloth marble hotel dhaba lassi bartan chudi phool tel cycle photo barber chai masale up rajsthan school mandir cricket ghat agra station'.split())}
def lay(L,dz=0.,step=2.): P=PL.sline([p[:2] for p in L],step);return np.c_[P,gz(*P.T)+dz]
def on_line(L,s,side,off):
    L=np.asarray(L,float);t=np.r_[0,np.cumsum(np.hypot(*np.diff(L[:,:2],axis=0).T))];q=np.array([np.interp(s,t,L[:,i]) for i in(0,1)]);d=np.array([np.interp(min(s+2,t[-1]),t,L[:,i])-np.interp(max(s-2,0),t,L[:,i]) for i in(0,1)]);d/=np.hypot(*d);n=np.array([d[1],-d[0]])*side;p=q+n*off;return p[0],p[1],RZ2(*(-n)),d
CAMP=CAMD[:,:3]
def camfree(x,y,r,zmax=99.): d=np.hypot(CAMP[:,0]-x,CAMP[:,1]-y);return not ((d<r)&(CAMP[:,2]<zmax)).any()
# ---------------- roads and tracks
g=A.mat('inf_road');uv=g.uv();p_=g.obj();n=g.noise(p_,.8,7,.65);c=g.mix((.095,.088,.080),(.15,.135,.115),n.ss(.35,.65));ax=uv.y.abs();c=g.mix(c,(.55,.52,.45),(ax-.0).abs().lt(.07)*(uv.x*.11).frac().lt(.5)*.8);c=g.mix(c,(.38,.27,.165),(ax+(n-.5)*2.0).ss(3.4,4.4));M_hwy=g.out(g.bsdf(c,.88))
g=A.mat('inf_lane');uv=g.uv();p_=g.obj();n=g.noise(p_,1.1,7,.65);ax=uv.y.abs();tr=((ax-.75).abs()).ss(.55,.15);c=g.mix((.33,.235,.145),(.46,.34,.22),n.ss(.35,.65));c=g.mix(c,c*(1.22,1.2,1.18),tr*.7);c=g.mix(c,(.17,.16,.07),((.30-ax).ss(0,.25)*n.ss(.45,.6)*.5));M_lane=g.out(g.bsdf(c,.95,g.bump(n,.05,.6)))
RL_={k:lay(v[0]) for k,v in PL.ROADS.items()}
for k_,P in RL_.items():
    B=A.Build();w=PL.ROADS[k_][1];D4.ribbon(B,P,w,0,h=.10,prof=[(-w/2,-.10),(-w/4,.0),(0,.03),(w/4,.0),(w/2,-.10)]);B.out('in_road_'+k_.lower(),[M_hwy if k_=='HWY' else M_lane],cM)
B=A.Build();P=np.c_[PL.RAMP,PL.RZ_];D4.ribbon(B,P,5.6,0,h=.12,step=2.,prof=[(-2.8,-.1),(0,.03),(2.8,-.1)]);B.out('in_road_fort',[M_lane],cM);RAMP3=TR.smooth_line(P+[0,0,.1],2.,3)
TR.road(RL_['HWY'][6:-6]+[0,0,.12],cM,'IN',n=46,speed=10.,off=2.0,left=True,joined=True,ends='fade',night='in',name='in_trf',seed=8)
SLOW=dict(tractor=1.2,moto_a=3,moto_b=2,bicycle=3,rickshaw=2.5,car_minivan=.8,car_hatch=.6)
for k_,n_,v_ in(('R_TAJ',22,5.),('R_STN',9,4.),('R_NW',18,5.),('R_ISL',7,4.)): TR.road(RL_[k_][1:-1]+[0,0,.12],cM,SLOW,n=n_,speed=v_,off=1.1,left=True,joined=True,ends='fade',night='in',name='in_trf_'+k_.lower(),seed=n_)
TR.road(RAMP3,cM,dict(moto_a=2,rickshaw=3,car_minivan=1),n=9,speed=3.6,off=1.2,left=True,joined=True,ends='fade',night='in',name='in_trf_fort',seed=6);log('roads and traffic')
# ---------------- canal and ponds
WCn=W.river('in_canal_w',color=(.055,.075,.045),speed=.5,clear=.9,chop=.15,foam=.1);CNL=PL.sline(PL.CANAL,2.);T=np.gradient(CNL,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);N=np.c_[T[:,1],-T[:,0]];v=np.linspace(-1,1,9);w=PL.CW+1.4;X=CNL[:,None]+N[:,None]*(v[None]*w)[...,None];s_=np.r_[0,np.cumsum(np.hypot(*np.diff(CNL,axis=0).T))]
_c,_q,_a,_u=_clipmesh(X[...,0],X[...,1],0*X[...,0]+PL.CL,wd._quads(len(CNL),9,False),{'depth':np.repeat((1.6*(1-v**2)+.05)[None],len(CNL),0),'foam':0*X[...,0]},np.stack([np.repeat(s_[:,None],9,1),np.repeat((v*w)[None],len(CNL),0)],-1));wd._mesh('in_canal',_c,_q,cM,WCn,_u,_a)
B=A.Build()
for s in(-1,1): D4.ribbon(B,np.c_[CNL,0*CNL[:,0]],0,BRK,h=0.,gz=lambda x,y:0*x+PL.CL,prof=[(s*(PL.CW-1.2),-1.4),(s*(PL.CW+1.6),1.85),(s*(PL.CW+2.1),1.85),(s*(PL.CW+2.1),1.3)][::s])
outm(B,'in_canal_lining',cM)
for i,(x,y) in enumerate(((-205,1122),(-330,1088),(-75,1150))):       # hump bridges
    B=A.Build();t=np.linspace(-1,1,15);z=1.55+1.5*(1-t*t);k=int(np.hypot(CNL[:,0]-x,CNL[:,1]-y).argmin());a=RZ2(*N[k]);D4.ribbon(B,np.c_[0*t,t*10,z],3.6,BRK,prof=[(-1.9,-1.),(-1.9,.8),(-1.6,.8),(-1.6,0),(1.6,0),(1.6,.8),(1.9,.8),(1.9,-1.)]);B.box((0,0,.55),(3.6,2.,3.),BRK);[B.box((0,q,1.2),(3.6,3.,2.4),BRK) for q in(-6,6)];o=outm(B,f'in_canal_bridge_{i}',cM,(CNL[k,0],CNL[k,1],0.),a)
WP=W.pool('in_pond_w',color=(.045,.075,.028),clear=.8,ripple=.5)
for i,(x,y,p,q) in enumerate(PL.PONDS):
    lvp=G1(x+p*1.6,y)-1.0;W.sheet(f'in_pond_{i}',np.linspace(x-p*1.5,x+p*1.5,34),np.linspace(y-q*1.5,y+q*1.5,26),lvp,lambda a,b:gz(a,b),cM,WP);B=A.Build()
    for k in range(70): a=rf.uniform(0,6.28);r=rf.uniform(.35,.95)**.7;xx,yy=x+p*r*math.cos(a)*1.02,y+q*r*math.sin(a)*1.02;R_=rf.uniform(.18,.42);t=np.linspace(0,2*pi,8)[:-1];B.add(np.r_[[[xx,yy,lvp+.015]],np.c_[xx+R_*np.cos(t),yy+R_*np.sin(t),0*t+lvp+.02]],tris=[(0,j+1,(j+1)%7+1) for j in range(7)],mat=NEE)
    for sg in range(5): B.box((x+p*1.02+sg*.45,y,lvp-.35+sg*.28),(.5,q*.9,.3),BRK)
    outm(B,f'in_pond_edge_{i}',cM)
log('water',A.tris())
# ---------------- trees
def treemod(n,k,R,h,lf,rat=.45,nn=52,s=.85,bush_=4):
    B=A.Build();Q=[]
    t=0
    while len(Q)<k and t<900:
        t+=1;q=rf.uniform(-R,R,2)
        if all(np.hypot(*(q-w_))>h[0]*rat*1.25 for w_ in Q): Q.append(q)
    for q in Q: hh=rf.uniform(*h);D4.leafy(B,q[0],q[1],-.3,hh,hh*rat,rf,BAR,lf,nn,s,6)
    for i in range(bush_): q=rf.uniform(-R,R,2);D4.bush(B,q[0],q[1],0,rf.uniform(.5,1.1),rf,NEE,12,.36)
    return B.out(n,MI,None)
def palmtree(B,x,y,h):
    b=np.array([x,y,-.3]);tp=b+[rf.normal(0,.5),rf.normal(0,.5),h];B.tube([b,(b+tp)/2+[.15,0,0],tp],[.24,.19,.16],6,BAR)
    for i in range(24):
        a=i*2.4;e=rf.uniform(-.7,1.1);t=np.linspace(0,1,5);L=rf.uniform(1.7,2.3);d=np.array([math.cos(a),math.sin(a)]);C=np.c_[tp[0]+d[0]*L*t*math.cos(e),tp[1]+d[1]*L*t*math.cos(e),tp[2]+L*t*math.sin(e)-1.1*t*t];u=np.array([-d[1],d[0],0]);w=np.array([.10,.42,.55,.36,.02])[:,None];B.tube(C,[.035,.03,.025,.02,.01],3,PLM);tl=np.linspace(.10,1.,19);cl=np.stack([np.interp(tl,t,C[:,j]) for j in range(3)],1);dc=np.gradient(cl,axis=0);dc/=np.linalg.norm(dc,axis=1,keepdims=True);ll=(.72*np.sin(np.clip(tl*2.6+.35,0,3.05))+.12)[:,None]
        V=np.concatenate([np.stack([cl-dc*.055,cl+dc*.055,cl+u*sg*ll*.82+dc*ll*.55+[0,0,-.22]*ll],1).reshape(-1,3) for sg in(-1,1)]);B.add(V,tris=np.arange(len(V)).reshape(-1,3),mat=PLM,rnd=rf.random())
GRV=[treemod(f'in_grove_{k}',7,12,(8,12),MNG,.48,300,.50,3) for k in range(3)];TRE=[treemod(f'in_tree_{k}',1,.1,h,m,rt,420,.42,1) for k,(h,m,rt) in enumerate(((( 9,10),NEE,.42),((12,13),NEE,.40),((8,9),MNG,.50),((6,7),NEE,.45),((14,15),MNG,.42)))]
for k in range(3):
    B=A.Build();[palmtree(B,*rf.uniform(-3.5,3.5,2)*(1 if i else 0),rf.uniform(8,15)) for i in range(4 if k<2 else 1)];TRE.append(B.out(f'in_palms_{k}',MI,None))
for k in range(2):
    B=A.Build()
    for i in range(16): q=rf.uniform(-5.5,5.5,2);D4.bush(B,q[0],q[1],-.1,rf.uniform(.35,1.1),rf,[NEE,HAY,NEE][i%3],13,.34)
    D4.leaves(B,np.c_[rf.uniform(-6,6,(260,2)),np.full(260,.15)],3,.34,HAY,rf,2.2,.9,.25);TRE.append(B.out(f'in_scrub_{k}',MI,None))
GT=A.group('in_src_trees',TRE);GG=A.group('in_src_groves',GRV);P_=[]
for x,y,R in PL.GROVES:
    q=[(x+a*17+rf.normal(0,2),y+b*17+rf.normal(0,2)) for a in range(-1,2) for b in range(-1,2) if math.hypot(a,b)*17<R+4]
    P_+=[(a,b,G1(a,b)) for a,b in q if Y.edge(a,b)>12 and not PL.busy(a,b,4.)[0] and camfree(a,b,17,26)]
P_=[tuple(q)[:3] for q in P_]+[(x_+o_,y_+o_*.4,.9) for x_,y_,q_,k_ in COURT for o_ in((0.,) if k_=='tree' else (9.5,))]      # court trees
P_=np.array(P_);A.scatter('in_groves',GG,P_,None,rf.uniform(.85,1.1,len(P_)),None,cM);GROV=P_;log('groves',len(P_))
# ---------------- villages
def hut(k,w,l,h,wall,roof_,rise,flat_=False,ver=True,st2=False):
    B=A.Build();B.box((0,0,-.1),(w+1.6,l+1.6,.7),MUD);H=h*(2 if st2 else 1);B.box((0,0,H/2+.2),(w,l,H),wall,rnd=(k*.37)%1);W_=D4.walls(w,l)
    for j,(M,L) in enumerate(W_):
        M=M.copy();M[2,3]=.2
        if j==0: D4.door(B,M,0,1.05,1.95,WOD,WOD)
        for x in((-L*.32,L*.32) if j==0 else (0,)):
            for f in range(2 if st2 else 1): D4.window(B,M,x,1.55+f*h,.75,.85,DRK,WOD,False)
        if st2 and j==0:
            for x in(0.,): D4.window(B,M,x,1.4+h,1.,1.7,DRK,WOD,False)
    if flat_:
        for a,b,c,d in((0,l/2-.1,w,.22),(0,-l/2+.1,w,.22),(w/2-.1,0,.22,l),(-w/2+.1,0,.22,l)): B.box((a,b,H+.5),(c,d,.8),wall,rnd=(k*.37)%1)
        for i in range(9): B.box((w/2+.45,-l/2+.5+i*.55,.2+i*H/9*.5+H/18),(.9,.55,.2+i*H/9),wall,rnd=(k*.37)%1)
        B.tube([(-w/2+.5,-l/2+.6,H+2.1),(0,-l/2+.6,H+1.9),(w/2-.5,-l/2+.6,H+2.1)],.015,3,IRN);[B.cyl((s*(w/2-.5),-l/2+.6,H),(s*(w/2-.5),-l/2+.6,H+2.1),.03,None,4,WOD) for s in(-1,1)]
        for i in range(4): U,V=np.meshgrid(np.linspace(-.4,.4,4),np.linspace(0,1,4),indexing='ij');B.grid(np.stack([-w*.3+i*w*.2+U,-l/2+.6+.05*np.sin(V*3+U*5),H+1.95-V*1.3],-1),CLO,uv=np.stack([U,V],-1),rnd=rf.random())
        if k%2: B.box((w*.2,l*.2,H+1.),(1.1,.8,.5),HAY);D4.lathe(B,[(0,H+.2),(.55,H+.2),(.55,H+1.2),(0,H+1.3)],BLK,10,c=(-w*.25,l*.2))
    else: D4.gable(B,w,l,H+.2,rise,roof_,WOD,.6,None,wall,.45 if roof_==TIL else .7)
    if ver:
        B.add([(-w/2-.4,l/2-.05,H*.5+1.5 if st2 else h+.05),(w/2+.4,l/2-.05,H*.5+1.5 if st2 else h+.05),(w/2+.4,l/2+2.2,2.0),(-w/2-.4,l/2+2.2,2.0)],quads=[(3,2,1,0)],mat=roof_ if not flat_ else THA,uv=[(0,0),(w,0),(w,2),(0,2)]);[B.cyl((x,l/2+2.05,0),(x,l/2+2.05,2.),.05,None,5,WOD) for x in np.linspace(-w/2,w/2,4)]
        B.box((w*.2,l/2+1.1,.55),(1.9,.9,.08),HAY);[B.box((w*.2+a,l/2+1.1+b,.3),(.07,.07,.5),WOD) for a in(-.85,.85) for b in(-.4,.4)]
    B.box((0,l/2+4.6,.45),(w+4,.25,1.1),MUD);B.box((-w/2-2,l/2+1.5,.45),(.25,6.3,1.1),MUD);B.box((w*.34,l/2+4.6,.45),(1.6,.35,1.3),MUD)       # yard wall
    for i in range(3): x=-w/2-1.1;D4.lathe(B,[(0,0),(.22,.02),(.30,.22),(.20,.42),(.12,.46),(.15,.52)],TIL,9,c=(x,l/2-1-i*.7))
    for i in range(26): a=i*.9;q=math.sqrt(i)*.17;B.cyl((w/2+2.+q*math.cos(a),l/2-1.5+q*math.sin(a),.02+.10*(i%5)),(w/2+2.+q*math.cos(a),l/2-1.5+q*math.sin(a),.09+.10*(i%5)),.16,None,7,MUD)
    D4.leaves(B,np.c_[rf.normal(w/2+2.4,.75,150),rf.normal(-l*.3,.75,150),abs(rf.normal(.2,.75,150))],2,.5,HAY,rf,1.8,.3,.3);D4.lathe(B,[(1.5,0),(1.4,.9),(.8,1.7),(0,2.2)],HAY,10,c=(w/2+2.4,-l*.3));return B.out(f'in_hut_{k}',MI,None)
HU=[hut(0,5.5,7,2.5,MUD,THA,1.9),hut(1,4.6,6,2.4,MUD,THA,1.7),hut(2,6,8,2.8,PLA,TIL,1.8),hut(3,6.5,7.5,3.,BRK,TIL,1.5,True),hut(4,7,8,3.,PLA,TIL,1.5,True,True,True),hut(5,5.5,6.5,2.9,WHI,TIL,1.5,True,False),hut(6,5,9,2.6,WHI,THA,1.7)]
def shikhara(B,x,y,z,w,h,mat=FST,M=None):
    """curved temple tower: square plan with offsets"""
    pl=np.array([(1,.34),(1,-.34),(.86,-.34),(.86,-.62),(.70,-.62),(.70,-.70),(.62,-.70),(.62,-.86),(.34,-.86),(.34,-1)]);ring=np.concatenate([pl@np.array([[math.cos(a),math.sin(a)],[-math.sin(a),math.cos(a)]]) for a in(0,-pi/2,-pi,-3*pi/2)]);ring=np.r_[ring,ring[:1]];t=np.linspace(0,1,13);s=np.where(t<.02,1.,(1-t**2.4*.66));zz=z+h*t;R=np.stack([np.c_[x+ring[:,0]*w/2*k,y+ring[:,1]*w/2*k,0*ring[:,0]+q] for k,q in zip(s,zz)],1);B.grid(R,mat,smooth=False,M=M,flip=True)
    for q in t[1:-1]: k=1-q**2.4*.66;R=np.stack([np.c_[x+ring[:,0]*w/2*k*f,y+ring[:,1]*w/2*k*f,0*ring[:,0]+z+h*q+dz] for f,dz in((1.,-.07),(1.05,-.05),(1.05,.05),(1.,.07))],1);B.grid(R,mat,smooth=False,M=M,flip=True)
    D4.lathe(B,[(0,z+h),(w*.17,z+h),(w*.17,z+h+w*.05),(w*.26,z+h+w*.09),(w*.26,z+h+w*.17),(w*.12,z+h+w*.21),(0,z+h+w*.21)],mat,16,M=M,c=(x,y));D4.lathe(B,[(.0,z+h+w*.2),(w*.07,z+h+w*.25),(w*.09,z+h+w*.32),(w*.03,z+h+w*.38),(w*.045,z+h+w*.42),(0,z+h+w*.55)],GLD,10,M=M,c=(x,y));B.cyl((x,y,z+h),(x,y,z+h+w*1.05),.04,None,4,IRN,M=M);B.add([(x,y,z+h+w*1.05),(x+w*.55,y+.1,z+h+w*.92),(x,y,z+h+w*.78)],tris=[(0,1,2)],mat=RED,M=M)
def temple(k,w,h,mat,porch=True):
    B=A.Build();L=w*2.6
    for i in range(3): B.box((0,-w*.0,.2+i*.35),(w*1.5-i*.6,L+1.6-i*.6,.35),mat)
    for i in range(6): B.box((0,L/2+1.6+(.35*(5-i)),.0+i*.2),(w*.7,.42,.4),mat)
    z=1.2;shikhara(B,0,-L/2+w*.62,z,w,h,mat);B.box((0,w*.22,z+w*.32),(w*.86,w*1.0,w*.64),mat);[B.box((0,w*.22,z+w*.64+i*w*.11),(w*(.98-i*.17),w*(1.12-i*.18),w*.10),mat) for i in range(5)];D4.lathe(B,[(w*.12,z+w*1.15),(w*.14,z+w*1.25),(0,z+w*1.4)],GLD,8,c=(0,w*.22))
    for s in(-1,1):
        for y in(w*.85,w*1.25): B.cyl((s*w*.34,y,z),(s*w*.34,y,z+w*.55),.17,None,8,mat)
        M=D4.walls(w*.86,1.)[1 if s>0 else 3][0].copy();M[1,3]+=w*.22;B.box((0,.03,z+w*.3),(w*.32,.1,w*.38),DRK,M=M)
    B.box((0,w*1.05,z+w*.60),(w*.95,w*.62,w*.09),mat);[B.box((0,w*1.05,z+w*.68+i*w*.09),(w*(.8-i*.2),w*(.52-i*.12),w*.08),mat) for i in range(3)];B.box((0,w*.75,z+w*.26),(w*.34,.12,w*.5),DRK);B.cyl((0,w*.95,z+w*.40),(0,w*.95,z+w*.5),.16,.08,8,GLD)
    for s in(-1,1): t=np.linspace(0,1,14);x=np.linspace(-w*.36,w*.36,14);D4.leaves(B,np.c_[x,0*x+w*1.38,z+w*.56-.5*np.sin(t*pi)],4,.22,MUS,rf,1.,0.)
    return B.out(f'in_temple_{k}',MI,None)
TEM=[temple(0,5.,9.5,FST),temple(1,4.,7.,WHI),temple(2,7.,15.,FST),temple(3,3.2,5.2,PLA)]
def wellm():
    B=A.Build();D4.lathe(B,[(2.6,0),(2.6,.25),(1.6,.25),(1.6,.95),(1.25,.95),(1.25,-1.6),(0,-1.6)],BRK,16);[B.box((s*1.45,0,1.7),(.3,.3,1.6),WHI) for s in(-1,1)];B.cyl((-1.5,0,2.45),(1.5,0,2.45),.09,None,6,WOD);D4.lathe(B,[(.22,2.25),(.28,2.3),(.28,2.6),(.22,2.65)],WOD,10);B.tube([(0,0,2.3),(0,0,-1.)],.02,3,HAY);[D4.lathe(B,[(0,.25),(.14,.27),(.19,.42),(.08,.56),(.11,.6)],GLD if i%2 else TIL,9,c=(2.0*math.cos(i),2.0*math.sin(i))) for i in range(5)];return B.out('in_wellm',MI,None)
WEL=wellm();HUTS=[]
def small_mosque():
    B=A.Build();W,D,H=15.,9.5,6.4;B.box((0,0,H/2),(W,D,H),WHI);B.box((0,0,H+.1),(W+.5,D+.5,.25),PLA);[B.box((x,D/2-.1,H+.65),(.55,.22,.9),WHI) for x in np.arange(-W/2+.4,W/2,.95)]
    for x,w,h in((0,3.6,5.2),(-4.9,2.6,4.),(4.9,2.6,4.)):
        t=np.linspace(-1,1,13);z=h*.62+h*.36*np.maximum(0,1-abs(t)**1.7)**.6;P=np.c_[x+t*w/2,0*t+D/2+.04,z];B.grid(np.stack([P,np.c_[P[:,:2],0*z+.1]]),DRK,smooth=False);B.tube(np.c_[x+t*w/2*1.06,0*t+D/2+.08,z+.12],.13,5,PLA)
    for x,y,q in((0,-.5,3.3),(-4.9,-.5,2.),(4.9,-.5,2.)): z0=H+.2;D4.lathe(B,[(q*.9,z0),(q*.9,z0+q*.32),(q*1.04,z0+q*.55),(q*1.08,z0+q*.85),(q*.95,z0+q*1.22),(q*.62,z0+q*1.6),(q*.24,z0+q*1.9),(q*.06,z0+q*2.08)],GRN_,24,c=(x,y));D4.lathe(B,[(.05,z0+q*2.05),(q*.10,z0+q*2.2),(.04,z0+q*2.35),(0,z0+q*2.7)],GLD,8,c=(x,y))
    for x in(-W/2-.6,W/2+.6):
        D4.lathe(B,[(1.15,0),(1.05,6.),(1.35,6.2),(1.35,6.9),(1.0,7.),(.9,12.6),(1.5,13.),(1.5,13.9),(.75,14.)],WHI,12,c=(x,D/2-.5));[B.cyl((x+.72*math.cos(a),D/2-.5+.72*math.sin(a),14.),(x+.72*math.cos(a),D/2-.5+.72*math.sin(a),16.4),.07,None,5,WHI) for a in np.linspace(0,2*pi,9)[:-1]];D4.lathe(B,[(1.15,16.4),(1.0,16.7),(1.02,17.2),(.6,18.),(.12,18.6),(0,19.4)],GRN_,14,c=(x,D/2-.5));B.box((x,D/2+.6,13.6),(.5,.5,.5),IRN)
    for x in(-9.8,9.8): B.box((x,D/2+5.5,1.1),(.35,13.,2.2),WHI)
    B.box((-6.2,D/2+12.,1.1),(7.4,.35,2.2),WHI);B.box((6.2,D/2+12.,1.1),(7.4,.35,2.2),WHI);[B.box((e*2.3,D/2+12.,2.2),(.8,.8,4.4),WHI) for e in(-1,1)];B.box((0,D/2+12.,4.5),(5.6,.9,.6),GRN_);B.box((0,D/2+5.5,.12),(19,12.6,.24),PLA);D4.lathe(B,[(1.9,.2),(1.9,.75),(1.6,.75),(1.6,.5),(0,.5)],WHI,16,c=(0,D/2+6.));return B.out('in_small_mosque',MI,None)
GRN_=len(MI);MI.append(A.flat('in_domegreen',(.045,.20,.12),.45));MSQ=small_mosque()
for x_,y_,q_,k_ in COURT:
    a_=math.atan2(Y.SB[1],Y.SB[0])
    if k_=='temple': place(TEM[2],x_,y_,a_+.25,1.25,name='in_town_temple');[place(TEM[3],x_+10.5*math.cos(v),y_+10.5*math.sin(v),v,.75,name='in_town_shrine') for v in(1.2,3.9)]
    elif k_=='mosque': place(MSQ,x_-2.*math.cos(a_),y_-2.*math.sin(a_),a_+pi-.2,.95,name='in_town_mosque')
def village(cx,cy,R,n,tem=0,big=.25,seed=1):
    r=np.random.default_rng(seed);k=0;place(TEM[tem],cx+3,cy+4,r.uniform(0,6.28),.9);HUTS.append((cx+3,cy+4,9.));place(WEL,cx-8,cy-3);HUTS.append((cx-8,cy-3,3.5))
    for i in range(900):
        if k>=n: break
        a=r.uniform(0,6.28);q=R*math.sqrt(r.uniform(.05,1.));x,y=cx+q*math.cos(a),cy+q*math.sin(a)
        if Y.edge(x,y)<7 or PL.busy(x,y,3.5)[0] or any(math.hypot(x-a_,y-b_)<c_+5.6 for a_,b_,c_ in HUTS): continue
        j=int(r.choice(7,p=[.2,.16,.16,.14,.1,.12,.12]));f=math.atan2(-(cx-x),cy-y)+r.normal(0,.35);place(HU[j],x,y,f,r.uniform(.95,1.12));HUTS.append((x,y,5.6));k+=1
    for i in range(int(n*.7)):
        for t in range(40):
            x,y=cx+r.normal(0,R*.75),cy+r.normal(0,R*.75)
            if Y.edge(x,y)>5 and not PL.busy(x,y,1.)[0] and all(math.hypot(x-a_,y-b_)>c_+1.6 for a_,b_,c_ in HUTS): VT.append((x,y));break
    return k
VT=[];nh=[village(*PL.VA,17,0,seed=1),village(*PL.VB,19,1,seed=2),village(*PL.VC,30,2,seed=3),village(*PL.VD,20,1,seed=4),village(*PL.VE,15,3,seed=5),village(-165.,505.,24.,10,3,seed=6),village(-205.,1040.,28.,14,1,seed=7),village(152.,545.,16.,5,3,seed=9),village(-228.,900.,1.,0,0,seed=8) if 0 else 0];log('huts',nh,A.tris())
# ---------------- fields: joined plots with real rows, in blocks that follow the lay of the land
def rice(B,w,l): B.add([(-w/2,-l/2,.10),(w/2,-l/2,.10),(w/2,l/2,.10),(-w/2,l/2,.10)],quads=[(0,1,2,3)],mat=WAT);x,y=np.meshgrid(np.arange(-w/2+.4,w/2,.62),np.arange(-l/2+.4,l/2,.62));D4.leaves(B,np.c_[x.ravel(),y.ravel(),0*x.ravel()+.2],2,.36,GRN,rf,1.8,.9,.1)
g=A.mat('inf_paddy');MI.append(g.out(g.bsdf((.07,.075,.05),.06,Specular_IOR_Level=.6)));WAT=len(MI)-1;MI.append(mudm('inf_turf',(.085,.135,.035),(.135,.185,.050),0.));TUR=len(MI)-1;PLT=[]
for k,(m,h,gp,top) in enumerate(((WHT,.75,.62,None),(GRN,.55,.62,None),(GRN,.85,.62,MUS),(GRN,2.3,1.25,None),(GRN,.38,.9,NEE),(SOI,.20,.8,None),(None,0,0,None),(WHT,.45,.7,None),(GRN,1.0,.7,MUS),(GRN,.65,1.1,WHT))):
    B=A.Build();w,l=22.6,28.6;h=h*(.74 if h<2 else .84);px=rf.uniform(-.28,.28)*w;pa=rf.uniform(-.22,.22);pw=lambda y,k_=k:px+pa*y+1.1*wd.fbm(np.asarray(y)/7.+k_*3,0*np.asarray(y),2,9);wt=[(rf.uniform(-.4,.4)*w,rf.uniform(-.42,.42)*l,rf.uniform(1.,2.3)) for q in range(3)]
    def inside(x,y,k_=k):      # 0 outside the ragged edge, on the footpath and in the wet hollows, 1 where the crop stands
        x,y=np.asarray(x,float),np.asarray(y,float);d=np.minimum(w/2-abs(x),l/2-abs(y))-.55-.9*np.clip(.5+1.5*wd.fbm(x/2.6+k_*5,y/2.6,3,k_+11),0,1);o=(d>0)&(abs(x-pw(y))>.62)
        for wx_,wy_,wr_ in wt[:2 if k_!=6 else 0]: o&=np.hypot((x-wx_)/1.3,y-wy_)>wr_*(1.+.35*wd.fbm(x/1.1,y/1.1,2,5))
        return o
    if m is None: rice(B,w-1.2,l-1.2)
    else:
        gx=int(w/gp);yy=np.linspace(-l/2,l/2,int(l/1.05))
        for i in range(gx):
            x=-w/2+(i+.5)*gp;ok_=inside(0*yy+x,yy);hh=h*(.50 if h>1.5 else .72)*(.8+.5*wd.fbm(yy/3+i*.37,yy*0+i*1.3,3,k+20))*ok_*(rf.random(len(yy))>.05);ww=gp*.40*(.75+.45*rf.random(len(yy)));X=np.stack([x-ww,x-ww*.4,x+ww*.4,x+ww],1)+rf.normal(0,.05,(len(yy),1));Z=np.stack([0*hh-.05,hh-.03,hh*.9-.03,0*hh-.05],1);B.grid(np.stack([X,np.repeat(yy[:,None],4,1)+rf.normal(0,.12,(len(yy),4)),Z],-1),SOI if h>1.5 or m==SOI else m,smooth=False,flip=True,rnd=np.repeat(rf.random(len(yy)),4))
        k_=int(w*l*(3.8 if m!=SOI else .6)*(1.9 if h>1.5 else 1.));xx=(rf.integers(0,gx,k_)+.5)*gp-w/2+rf.normal(0,.12 if h<1.5 else .22,k_);yq=rf.uniform(-l/2,l/2,k_);o_=inside(xx,yq);xx,yq=xx[o_],yq[o_];n_=len(xx)
        if h>1.5: [D4.leaves(B,np.c_[xx,yq,zz_*h/2.3+rf.uniform(-.2,.35,n_)],q_,1.3,m,rf,6.,.93,.16) for zz_,q_ in((.55,4),(1.25,5))]
        else: D4.leaves(B,np.c_[xx,yq,np.full(n_,h*.55)+rf.uniform(-.1,.12,n_)],3 if m!=SOI else 2,max(.30,min(.62,h*.80)),m if m!=SOI else HAY,rf,4.,.9,.22)
        if top is not None: o_=rf.random(n_)<.42;D4.leaves(B,np.c_[xx[o_],yq[o_],h*rf.uniform(.8,1.3,o_.sum())],2,.19,top,rf,1.,.6)
        yy=np.linspace(-l/2-.5,l/2+.5,15);D4.ribbon(B,np.c_[pw(yy),yy,0*yy+.035],0,DIR,prof=[(-.55,-.05),(-.30,.0),(.30,.0),(.55,-.05)])
        for wx_,wy_,wr_ in wt[:2]: a_=np.linspace(0,2*pi,19)[:-1];q=wr_*(.80+.35*wd.fbm(np.cos(a_)*1.5+wx_,np.sin(a_)*1.5,3,7));B.add(np.r_[[[wx_,wy_,.045]],np.c_[wx_+q*1.3*np.cos(a_),wy_+q*np.sin(a_),0*a_+.045]],tris=[(0,j+1,(j+1)%18+1) for j in range(18)],mat=WAT);D4.leaves(B,np.c_[wx_+q*1.42*np.cos(a_),wy_+q*1.1*np.sin(a_),0*a_+.12],5,.45,GRN,rf,5.,.95,.25)
    if m is None or k%3==1: yy=np.linspace(-l/2,l/2,13);xd=(-1)**k*(w/2-.75)+.35*wd.fbm(yy/5+k,0*yy,2,4);B.grid(np.stack([np.c_[xd-.28,yy,0*yy+.05],np.c_[xd+.28,yy,0*yy+.05]],1),WAT)
    for s in(-1,1):      # banks: trodden earth, never straight, grassed over
        for ax in(0,1):
            L_=(l,w)[ax];v=np.linspace(-L_/2-.6,L_/2+.6,12);o_=s*((w,l)[ax]/2+.30)+.45*wd.fbm(v/4.+k*3+s,0*v+ax*7,2,k+5);z_=.02+.10*wd.fbm(v/3.+k,0*v+s,2,k+6);D4.ribbon(B,np.c_[o_,v,z_] if ax==0 else np.c_[v,o_,z_],0,SOI if (k+ax)%2 else DIR,prof=[(-1.05,-.16),(-.40,.09),(.0,.15),(.40,.09),(1.05,-.16)])
            n_=int(L_*9);q=rf.uniform(-L_/2,L_/2,n_);o2=np.interp(q,v,o_)+rf.normal(0,.42,n_);D4.leaves(B,np.c_[o2,q,0*q+.10] if ax==0 else np.c_[q,o2,0*q+.10],3,rf.uniform(.22,.55,n_),[HAY,GRN,NEE][(k+ax)%3],rf,4.5,.95,.25)
    for i in range(7): q=rf.uniform(-l/2,l/2);D4.bush(B,rf.choice([-1,1])*(w/2+.3)+rf.normal(0,.2),q,.0,rf.uniform(.25,.7),rf,NEE,12,.3)
    PLT.append(B.out(f'in_plot_{k}',MI,None))
GPL=A.group('in_src_plots',PLT);TX=TOWN[:,:2];HX=np.array([h[:2] for h in HUTS]);P_=[];Rr=[];Ii=[];TRP=[]
def okfield(x,y,hw,hl,a):
    c,s=math.cos(a),math.sin(a);u=np.array([(p*hw,q*hl) for p in(-1,0,1) for q in(-1,0,1)]);X=x+u[:,0]*c-u[:,1]*s;Q=y+u[:,0]*s+u[:,1]*c;r=np.hypot(X,Q)
    if (Y.edge(X,Q)<1.6).any() or (r>1194).any() or r.min()<96: return False
    s_,q_=Y.sq(X,Q);wi_,wl_=Y.well(X,Q)
    if ((s_>-52)&(s_<306)&(np.abs(q_)<174)).any() or ((wi_>-9)&(wi_<Y.WD+12)&(np.abs(wl_)<Y.WW+12)).any() or (Y.rdist(X,Q)<Y.RHW+25).any() or PL.busy(X,Q,.8).any(): return False
    if np.hypot(TX[:,0]-x,TX[:,1]-y).min()<max(hw,hl)+6 or np.hypot(HX[:,0]-x,HX[:,1]-y).min()<max(hw,hl)*.8+5.5 or np.hypot(GROV[:,0]-x,GROV[:,1]-y).min()<max(hw,hl)*.8+8: return False
    return np.ptp(gz(X,Q))<1.6
BX=[]
def clash(x,y,w,l,a):
    if not BX: return False
    b=np.array(BX);dx,dy=b[:,0]-x,b[:,1]-y;c,s=math.cos(a),math.sin(a);return bool(((np.abs(dx*c+dy*s)<(w+b[:,2])/2-.4)&(np.abs(-dx*s+dy*c)<(l+b[:,3])/2-.4)).any())
for sz in(1.,.62,.42):      # big plots first, smaller ones into the gaps
  for (x0,y0,x1,y1,a) in((-460,880,-20,1196,-.10),(-200,300,200,460,.13),(-215,450,60,640,.27),(40,430,260,660,.36),(180,630,320,800,.40),(110,900,420,1196,.62),(-140,110,140,330,.05),(-330,840,-240,1000,-.35)):
    c,s=math.cos(a),math.sin(a);cx_,cy_=(x0+x1)/2,(y0+y1)/2;R=math.hypot(x1-x0,y1-y0)/2;v=-R
    while v<R:
        kv=rf.choice([.72,.9,1.05])*sz;l=30.4*kv;u=-R+rf.uniform(0,20)
        while u<R:
            ku=rf.choice([.6,.8,1.,1.2])*(sz if sz==1 else sz*1.1);w=24.4*ku;x=cx_+(u+w/2)*c-(v+l/2)*s;y=cy_+(u+w/2)*s+(v+l/2)*c
            if not(x0<x<x1 and y0<y<y1) or clash(x,y,w,l,a) or not okfield(x,y,w/2-.6,l/2-.6,a): u+=w if sz==1 else 4.;continue
            u+=w;BX.append((x,y,w,l));f=wd.fbm(np.array(x/75.),np.array(y/75.),3,61);k=int(np.clip((float(f)+.42)/.84*10+rf.normal(0,1.3),0,9));P_.append((x,y,G1(x,y)+.03));Rr.append(a);Ii.append((k,ku,kv))
            if rf.random()<.34*sz: q=rf.choice([-1,1]);TRP.append((x+(w/2)*c*q-(rf.uniform(-.4,.4)*l)*s,y+(w/2)*s*q+(rf.uniform(-.4,.4)*l)*c))
        v+=l if sz==1 else 5.
FLD=np.array(P_);ORD=[0,7,1,2,8,4,9,5,6,3];B_=bpy.data.collections['in_src_plots']
for (x,y,z),a,(k,ku,kv) in zip(P_,Rr,Ii): e=bpy.data.objects.new('in_field',PLT[ORD[k]].data);cM.objects.link(e);e.location=(x,y,z);e.rotation_euler[2]=a+(pi if rf.random()<.5 else 0);e.scale=(ku,kv,1)
k_=[i for i,(q,ku,kv) in enumerate(Ii) if ku>=.8 and kv>=.7 and ORD[q] not in(6,)];k_=[i for i in k_ if rf.random()<.46];pp.groups('field',[(P_[i][0],P_[i][1],P_[i][2]+.05) for i in k_],[-math.degrees(Rr[i])+(180 if rf.random()<.5 else 0) for i in k_],'in',2,cM,seed=71,obname='in_field_hands');log('fields',len(P_),'with people',len(k_),A.tris())
# ---------------- trees on the bunds, along roads and canal, in the villages, and scrub on what is still bare
for k_ in('HWY','R_TAJ','R_EAST','R_NW'):
    P=RL_[k_];L_=np.hypot(*np.diff(P[:,:2],axis=0).T).sum()
    for s in np.arange(8,L_-6,13.):
        for sd in(-1,1):
            if rf.random()<.62: x,y,_,_=on_line(P,s+rf.uniform(-3,3),sd,PL.ROADS[k_][1]/2+rf.uniform(3.4,5.2));TRP.append((x,y))
for s in np.arange(6,s_[-1]-60,12.):
    for sd in(-1,1):
        if rf.random()<.6: x,y,_,_=on_line(np.c_[CNL,0*CNL[:,0]],s,sd,PL.CW+4.6);TRP.append((x,y))
Q=np.array(TRP+VT);k=(Y.edge(*Q.T)>5.5)&(np.hypot(*Q.T)<1190);sq_,qq_=Y.sq(*Q.T);k&=~((sq_>-50)&(sq_<304)&(np.abs(qq_)<172))&(Y.rdist(*Q.T)>Y.RHW+16)
k&=np.array([camfree(x,y,11,22) for x,y in Q])&(PL.near(PL.RAIL,Q[:,0],Q[:,1],20)[0]>6)&(np.array([min(PL.near(PL._S[n_],np.array([x]),np.array([y]),14)[0][0]-w_*.5 for n_,(_,w_) in PL.ROADS.items()) for x,y in Q])>2.2)&np.array([np.hypot(HX[:,0]-x,HX[:,1]-y).min()>5.2 and np.hypot(TX[:,0]-x,TX[:,1]-y).min()>6.5 for x,y in Q]);Q=Q[k]
A.scatter('in_trees',GT,np.c_[Q,gz(*Q.T)],None,rf.uniform(.75,1.2,len(Q)),rf.choice([0,1,2,3,4,5,6,7],len(Q),p=[.2,.17,.17,.15,.09,.09,.08,.05]),cM);TRQ=Q
q=rf.uniform(-1,1,5200);y=rf.uniform(66,1190,5200);x=q*y*.4142;sq_,qq_=Y.sq(x,y);k=(Y.edge(x,y)>3)&(np.hypot(x,y)<1194)&~((sq_>-54)&(sq_<306)&(np.abs(qq_)<174))&(Y.rdist(x,y)>Y.RHW+10)&~PL.busy(x,y,-1.);x,y=x[k],y[k];wi_,wl_=Y.well(x,y);k=~((wi_>-9)&(wi_<Y.WD+10)&(np.abs(wl_)<Y.WW+10))&(np.hypot(TX[:,None,0]-x,TX[:,None,1]-y).min(0)>8.5)&(np.hypot(HX[:,None,0]-x,HX[:,None,1]-y).min(0)>7.5)&(np.maximum(np.abs(FLD[:,None,0]-x)-9,np.abs(FLD[:,None,1]-y)-11).min(0)>6.);x,y=x[k],y[k];dF=np.hypot(x-PL.FORT[0],y-PL.FORT[1]);kk=rf.random(len(x))<np.where(dF<105,.9,.42);x,y=x[kk],y[kk];kk=np.array([camfree(a_,b_,12.,24.) for a_,b_ in zip(x,y)],bool);x,y=x[kk],y[kk]
A.scatter('in_scrub',GT,np.c_[x,y,gz(x,y)-.05],None,rf.uniform(.5,1.05,len(x)),np.where(rf.random(len(x))<.86,rf.choice([8,9],len(x)),rf.choice([0,3,7],len(x))),cM);log('trees',len(Q),'scrub',len(x),A.tris())

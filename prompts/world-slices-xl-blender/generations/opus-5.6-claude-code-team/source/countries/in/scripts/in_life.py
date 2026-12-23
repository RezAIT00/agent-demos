import people as pp,a4move as MV
cam=[tuple(c) for c in CAM];r_=np.random.default_rng(31);RIMZ=Y.RIM+.23
# nobody stands closer than 2.3 m to the camera path
if not hasattr(pp,'_crowd0'): pp._crowd0=pp.crowd
def _guard(points,headings=None,*b,**k):
    q=np.array(points,float);d=np.min([np.where((c[2]>q[:,2]-1.5)&(c[2]<q[:,2]+3.6),np.hypot(q[:,0]-c[0],q[:,1]-c[1]),99) for c in CAMD],axis=0);m=d>2.3
    if (~m).any(): print('GUARD',k.get('name'),int((~m).sum()),'people moved out of the camera path')
    if headings is not None and hasattr(headings,'__len__'): headings=[h for h,o in zip(headings,m) if o]
    b=list(b);kd=b[0] if b else k.get('kind')
    if kd=='in' and not k.get('only'):      # no hooded sports jackets here
        k['only']=NOJ
        for w_ in([b[2]] if len(b)>2 else [])+([k['action']] if 'action' in k else []):
            if isinstance(w_,dict): w_.pop('photo',None)
    return pp._crowd0([tuple(map(float,v)) for v in q[m]],headings,*b,**k)
pp.crowd=_guard
NOJ=['eg_galab','eg_girl','in_kurta','in_man','in_salwar','in_sari1','in_shirt'];_ids={kd:{a_:set(n[4:].rsplit('_',3)[0] for q in v.values() for n in q) for a_,v in K_.items()} for kd,K_ in pp.META['kinds'].items()}
CAST=[('in','in_sari1',25),('in','in_salwar',20),('in','in_kurta',13),('in','in_shirt',11),('in','in_man',8),('in','eg_galab',4),('in','eg_girl',9),('br','br_boy',5),('ke_safari','us_polo',1.2),('us','us_hiker',1.2),('au','au_pink',1.2),('jp','jp_woman',1.2)]
def cast(name,xy_,z,hd_,act,seed,coll=None,look=.22,lod='auto'):      # a mixed crowd: saris, kurtas, shirts, children, a few visitors with cameras; some look towards the camera
    rr=random.Random(seed);xy_=np.asarray(xy_,float);z=np.broadcast_to(np.asarray(z,float),(len(xy_),));G={};last=None
    for i,((x,y),zz_) in enumerate(zip(xy_,z)):
        kd,p,_=rr.choices(CAST,[c[2] for c in CAST])[0]
        if p==last: kd,p,_=rr.choices(CAST,[c[2] for c in CAST])[0]
        last=p;w=dict(act);w['photo']=6 if kd!='in' and p!='br_boy' else 0;w={a_:v for a_,v in w.items() if v and p in _ids[kd].get(a_,())} or {'stand':1};a_=rr.choices(list(w),list(w.values()))[0];h=hd_[i]
        if rr.random()<look: j=int(np.argmin(np.hypot(CAMD[:,0]-x,CAMD[:,1]-y)));c=CAMD[max(j-14,0)];h=az(c[0]-x,c[1]-y)+rr.gauss(0,16)
        G.setdefault((kd,p,a_),[]).append((x,y,zz_,h))
    for j,((kd,p,a_),r) in enumerate(G.items()): pp.crowd([q[:3] for q in r],[q[3] for q in r],kd,seed*50+j,a_,only=[p],coll=coll or cN,camera=cam,name=f'{name}_{p}',lod=lod)
    return len(xy_)
az=lambda dx,dy:math.degrees(math.atan2(dx,dy))
PR=ROOT+'/countries/in/assets/props/'
# ---- marigolds: heaps, garlands, petals
def head(B,x,y,z,s,rr,mat=0,tilt=None):
    n=9;t0=rr.uniform(0,6.28)
    for k,(rd,zz) in enumerate(((1.,0),(.80,.28),(.52,.50))):
        t=t0+k*.35+np.linspace(0,2*np.pi,n+1)[:-1];j=1+.12*rr.standard_normal(n);v=np.r_[[[x,y,z+(zz+.30)*s]],np.c_[x+rd*s*np.cos(t)*j,y+rd*s*np.sin(t)*j,z+(zz-.06*k)*s+0*t]];B.add(v,tris=[(0,j_+1,(j_+1)%n+1) for j_ in range(n)],mat=mat,smooth=False)
g=A.mat('in_marigold');q=g.attr('rnd');M_mg=g.out(g.bsdf(g.ramp(q,[(0,(.86,.22,.006)),(.45,(.90,.33,.010)),(.7,(.92,.50,.015)),(1,(.80,.16,.005))]),.75))
def pom_(rr,n):      # a full marigold: ruffled petals all around a ball, each with a fold and a wavy edge. Points and triangles for size 1
    i=np.arange(n);z=1-2*(i+.5)/n;a=i*2.39996;d=np.stack([np.sqrt(1-z*z)*np.cos(a),np.sqrt(1-z*z)*np.sin(a),z],1);u=np.cross(d,np.where(np.abs(z)[:,None]<.9,(0,0,1.),(1.,0,0)));u/=np.linalg.norm(u,axis=1)[:,None];w=np.cross(d,u);b=rr.uniform(0,6.28,(n,1));u,w=u*np.cos(b)+w*np.sin(b),w*np.cos(b)-u*np.sin(b)
    L=rr.uniform(.46,.60,(n,1));W=rr.uniform(.30,.40,(n,1))*math.sqrt(74/n);t=(d*.80+w*.62)/1.012;h=rr.standard_normal((n,2))*.05;e=lambda x_,y_,h_=0.:d*.52+u*x_*W+t*y_*L+w*np.reshape(h_,(-1,1))
    V=np.stack([e(-.35,0),e(.35,0),e(-1,.75,h[:,0]),e(0,.62,-.12),e(1,.75,h[:,1]),e(-.55,1.05,.10),e(.1,.92,-.02),e(.62,1.08,.10)],1).reshape(-1,3);T=np.array([(0,1,3),(0,3,2),(1,4,3),(2,3,5),(3,6,5),(3,7,6),(3,4,7)]);return V,(T[None]+8*i[:,None,None]).reshape(-1,3)
def pom(B,s,rr,n=74): V,T=pom_(rr,n);B.add(V*s,tris=T,mat=0,smooth=False)
PO5=[pom_(r_,36) for _ in range(6)]
HP=bpy.data.collections.new('in_src_heaps')
for k in range(4):
    B=A.Build();R=.55+.12*k;hh=R*.72
    for i in range(420): a=r_.uniform(0,6.28);q=math.sqrt(r_.random());V,T=PO5[i%6];e=np.linalg.qr(r_.standard_normal((3,3)))[0];e=e*np.sign(np.linalg.det(e));B.add(V@e*(.043+.012*r_.random())+(R*q*math.cos(a),R*q*math.sin(a),hh*(1-q**1.4)+.12),tris=T,mat=0,smooth=False)
    K.lathe(B,None,[(0,.02),(R*.95,.02),(R*1.12,.17),(R*1.08,.18),(R*.9,.06)],20,1);HP.objects.link(B.out(f'in_heap_{k}',[M_mg,M_leaf if k%2 else M_brick]))
P_=[]
for sg in(-1,1):
    for t in np.arange(4.2,Y.SLEN-26,1.55):
        if r_.random()<.62: x,y=Y.C0+Y.SB*t+Y.SN*sg*r_.uniform(3.2,4.7);P_.append((x,y,1.0))
for l in np.arange(-19,19.1,1.35):
    if abs(l)>3.4: x,y=Y.E0+Y.m*(Y.WD+2.0+r_.uniform(0,.5))+Y.e*l;P_.append((x,y,RIMZ))
P_=np.array(P_);_n=len(P_);P_=P_[np.min([np.where(abs(c[2]-P_[:,2])<4.5,np.hypot(P_[:,0]-c[0],P_[:,1]-c[1]),99) for c in CAMD],axis=0)>3.5];log('heaps',len(P_),'of',_n);A.scatter('in_heaps',HP,P_,None,r_.uniform(.8,1.25,len(P_)),None,cN)
HD1=bpy.data.collections.new('in_src_head')
for k_ in range(3): B=A.Build();pom(B,.052,r_);HD1.objects.link(B.out(f'in_head_{"abc"[k_]}',[M_mg]))
Q=[]
def garland(a,b,sag,n):
    t=np.linspace(0,1,n);return np.outer(1-t,a)+np.outer(t,b)-np.outer(4*sag*t*(1-t),(0,0,1))
for t in np.arange(8,Y.SLEN-30,7.):
    a=np.r_[Y.C0+Y.SB*t-Y.SN*5.3,5.0+r_.uniform(-.4,.4)];b=np.r_[Y.C0+Y.SB*(t+r_.uniform(-2,2))+Y.SN*5.3,5.0+r_.uniform(-.4,.4)];Q.append(garland(a,b,.9,190))
    for k in range(9): c=garland(a,b,.9,190)[10+k*20];Q.append(c+np.c_[0*np.arange(9),0*np.arange(9),-np.arange(9)*.075])
for l in np.arange(-20,20,2.75): Q.append(garland(np.r_[Y.E0+Y.m*(Y.WD+.35)+Y.e*l,1.95],np.r_[Y.E0+Y.m*(Y.WD+.35)+Y.e*(l+2.75),1.95],.42,42))
Q=np.concatenate(Q);A.scatter('in_garlands',HD1,Q,r_.uniform(0,6.28,(len(Q),3)),r_.uniform(.9,1.2,len(Q)),None,cN);log('garland heads',len(Q))
# ---- sacks of spice
SP=bpy.data.collections.new('in_src_sacks');g=A.mat('in_jute');p_=g.obj();n=g.noise(p_,30,3);M_ju=g.out(g.bsdf(g.mix((.30,.21,.115),(.42,.31,.18),n.ss(.4,.6)),.95,g.bump(n,.006,.8)))
for k,c in enumerate([(.62,.09,.02),(.80,.42,.02),(.35,.10,.03),(.55,.30,.08),(.16,.20,.05),(.70,.60,.42)]):
    B=A.Build();K.lathe(B,None,K.spl(np.array([(.02,0),(.27,.02),(.33,.2),(.31,.46),(.30,.55),(.345,.58),(.34,.63),(.28,.60)]),20),16,0);K.lathe(B,None,[(.29,.56),(.18,.70),(.08,.80),(0,.83)],16,1);g=A.mat(f'in_spice_{k}');n=g.noise(g.obj(),40,4);m_=g.out(g.bsdf(g.mix(c,tuple(v_*.6 for v_ in c),n.ss(.4,.65)),.95,g.bump(n,.01,.6)));SP.objects.link(B.out(f'in_sack_{k}',[M_ju,m_]))
P_=[]
for sg in(-1,1):
    for t in np.arange(2,Y.SLEN-28,.78):
        if r_.random()<.42: x,y=Y.C0+Y.SB*t+Y.SN*sg*r_.uniform(4.6,5.1);P_.append((x,y,.98))
A.scatter('in_sacks',SP,np.array(P_),None,r_.uniform(.8,1.1,len(P_)),None,cN)
# ---- paper kites
KT=bpy.data.collections.new('in_src_kites')
for k in range(9):
    B=A.Build();U,V=np.meshgrid(np.linspace(-1,1,9),np.linspace(-1,1,9),indexing='ij');X=(U+V)/2*.42;Z=(V-U)/2*.42;B.grid(np.stack([X,.10*(X/.42)**2*1.2,Z],-1),0,uv=np.stack([X/.42,Z/.42],-1));B.cyl((0,-.01,-.43),(0,-.01,.43),.004,.004,4,1);t=np.linspace(-1,1,9);B.tube(np.stack([t*.42,.12*t**2-.008,.10*(1-t**2)],-1),.004,4,1)
    q=np.linspace(0,1,14);B.add(np.r_[np.c_[-.025+0*q,.05*np.sin(q*9),-.42-q*1.1],np.c_[.025+0*q,.05*np.sin(q*9)+.01,-.42-q*1.1]],quads=[(i,i+1,i+15,i+14) for i in range(13)],mat=0,uv=np.zeros((28,2)))
    c1=[(.80,.03,.05),(.85,.42,.02),(.05,.30,.55),(.10,.45,.15),(.75,.08,.38),(.90,.75,.10),(.35,.08,.45),(.95,.90,.80),(.02,.42,.45)][k];c2=[(.95,.80,.2),(.7,.05,.1),(.95,.9,.8),(.9,.65,.05),(.95,.85,.3),(.1,.25,.6),(.95,.6,.1),(.8,.1,.1),(.95,.3,.1)][k]
    g=A.mat(f'in_kite_{k}');uv=g.uv();pt=[uv.x.gt(0.),uv.y.gt(0.),(uv.x.abs()+uv.y.abs()).lt(.5),(uv.x*uv.y).gt(0.)][k%4];c=g.mix(c1,c2,pt);KT.objects.link(B.out(f'in_kite_{k}',[g.out(g.mixs(g.bsdf(c,.5),g.shader('BsdfTranslucent',Color=c),.5)),M_ju]))
n=170;t=r_.uniform(-25,Y.SLEN+20,n);w_=r_.normal(0,46,n);h=9+r_.gamma(2.2,9.,n);x,y=(Y.C0[:,None]+Y.SB[:,None]*t+Y.SN[:,None]*w_);K1=np.c_[x,y,h];dm=np.min(np.linalg.norm(K1[:,None]-CAM[None],axis=2),1);K1=K1[(dm>4.2)&(Y.edge(x,y)>4)]
A.scatter('in_kites',KT,K1,np.c_[r_.normal(-.5,.25,len(K1)),r_.normal(0,.35,len(K1)),r_.normal(math.radians(-60),.7,len(K1))],r_.uniform(1.1,1.9,len(K1)),None,cM,sway=.12)
B=A.Build()
for k in K1[:]:
    a=k+np.array([0,0,0.]);b=TOWN[r_.integers(0,len(TOWN))]+[0,0,8.];
    if np.hypot(*(a-b)[:2])<70:
        q=garland(a,b,2.5,12);ql=np.concatenate([q[:-1]+(q[1:]-q[:-1])*u_ for u_ in np.linspace(0,1,12)])
        if min(np.min(np.linalg.norm(ql-c_,axis=1)) for c_ in CAMD)>4.5: B.tube(q,.004,3,0)
B.out('in_kite_strings',[M_trim],cN)
# ---- animals and traffic
AN={k:A.linkcol(PR+k+'.blend',[k])[k] for k in('cow_brown','cow_black','bull','goat_w','goat_b','tuktuk','cyclerick')};AL_=[MV.local(AN[k].objects[0],f'in_an{i_}_{k}') for i_,k in enumerate(('bull','cow_brown','goat_b','goat_w','bull'))];[MV.swing(o_,MV.ends(o_,.13 if i_ in(0,1,4) else .07),f'.7*sin(frame*{.045+.011*i_:.3f}+{i_})+.3*sin(frame*{.11+.013*i_:.3f})') for i_,o_ in enumerate(AL_)];AG=A.group('in_src_animals',AL_);VG=A.group('in_src_rick',[AN['tuktuk']])
P_=[];Rr=[];I_=[]
for t,n,h_,i in((13,1.6,.4,0),(24,-2.2,2.6,1),(38,1.0,1.5,4),(39.5,2.3,1.9,2),(52,-1.6,.2,0),(60,2.4,2.9,3),(61,1.8,2.2,2),(66,-2.6,1.2,1),(76,3.5,.4,4)): x,y=Y.C0+Y.SB*t+Y.SN*n;P_.append((x,y,1.));Rr.append(h_);I_.append(i)
A.scatter('in_cows',AG,np.array(P_),np.array(Rr),1.,np.array(I_),cN)
P_=[];Rr=[];sa=math.atan2(Y.SB[1],Y.SB[0])+math.pi/2
for t,n,f in((8,-2.4,1),(19,2.4,0),(31,-1.9,1),(45,2.2,0),(57,.3,1),(70,-2.8,1),(83,6,0),(86,9,0),(85,-9,1),(88,-12.5,1),(88,14,0)): x,y=Y.C0+Y.SB*t+Y.SN*n;P_.append((x,y,1.));Rr.append(sa+(0 if f else math.pi)+r_.normal(0,.12))
TTK=[(p_,r_a) for p_,r_a in zip(P_,Rr)]
for i_,(p_,r_a) in enumerate(TTK):      # rickshaws creep through the crowd while the camera is over the bazaar
    fw=np.array([-math.sin(r_a),math.cos(r_a)])*(1 if True else 1);v_=(1.5 if i_<6 else 2.6)
    ps=lambda f,p_=p_,r_a=r_a,fw=fw,v_=v_,i_=i_:Matrix.Translation((p_[0]+fw[0]*v_*(min(max(f,896),962)-927)/30,p_[1]+fw[1]*v_*(min(max(f,896),962)-927)/30,p_[2]+.006*math.sin(f*1.9+i_)))@Matrix.Rotation(r_a+.02*math.sin(f*.04+i_),4,'Z')@Matrix.Rotation(.008*math.sin(f*1.3+i_),4,'Y')
    mv=MV.mover(f'in_tuktuk_mv{i_}',cN,ps,927,range(890,968,2))
    for o_ in AN['tuktuk'].objects: e=bpy.data.objects.new(f'in_tuktuk{i_}_{o_.name}',o_.data);cN.objects.link(e);e.parent=mv
def offcars(q,m=1.35):      # nobody stands where a rickshaw drives
    k=np.ones(len(q),bool)
    for p_,r_a in TTK: d=np.asarray(q)[:,:2]-np.array(p_[:2]);fw=np.array([-math.sin(r_a),math.cos(r_a)]);k&=~((np.abs(d@fw)<4.3)&(np.abs(d@np.array([fw[1],-fw[0]]))<m))
    return k
# ---- people
def folk(name,xy_,z,hd,act,seed): return cast(name,xy_,z,hd,act,seed)
n=230;t=r_.uniform(3.6,Y.SLEN-4,n);w_=np.clip(r_.normal(0,2.4,n),-4.4,4.4);pt=np.array([Y.C0+Y.SB*a+Y.SN*b for a,b in zip(t,w_)]);pt=pt[offcars(pt)];n=len(pt);folk('in_street',pt,1.,list(r_.uniform(0,360,n)),{'stand':3,'talk':3,'phone':1,'wave':.5},1)
pp.walkers([[(*(Y.C0+Y.SB*a+Y.SN*b),1.),(*(Y.C0+Y.SB*c+Y.SN*b),1.)] for a,b,c in [(r_.uniform(4,20),r_.uniform(-3.6,3.6),r_.uniform(60,Y.SLEN+8)) for _ in range(26)]],'in',2,coll=cN,camera=cam,at_frame=930,many=3,only=NOJ)
n=90;s_=r_.uniform(-42,-19,n);q=r_.uniform(-36,36,n);folk('in_fore',np.stack(Y.xy(s_,q),1),Y.GZ+.0,list(r_.uniform(0,360,n)),{'stand':3,'talk':3,'photo':1},3)
n=150;s_=r_.uniform(29,166,n);q=r_.choice([-1,1],n)*r_.uniform(5.4,10.4,n);folk('in_poolside',np.stack(Y.xy(s_,q),1),Y.GZ+.045,[az(*(Y.a*c-Y.p*b*.3)) for c,b in zip(r_.choice([1,1,-1],n),q/6)],{'stand':2,'talk':2,'photo':2,'phone':.5},4)
pp.walkers([[(*Y.xy(a,b),Y.GZ+.045),(*Y.xy(c,b),Y.GZ+.045)] for a,b,c in [(r_.uniform(30,60),s*r_.uniform(5.6,10),r_.uniform(120,165)) for s in(-1,1) for _ in range(9)]],'in',5,coll=cN,camera=cam,at_frame=965,many=3,only=NOJ)
n=130;s_=r_.uniform(SG-58,SG-49,n);q=r_.uniform(-60,60,n);folk('in_terr',np.stack(Y.xy(s_,q),1),Y.TZ+.02,list(r_.uniform(0,360,n)),{'stand':3,'talk':3,'photo':1},6)
n=70;s_=r_.uniform(SG-46,SG-32,n);q=r_.uniform(-44,44,n);folk('in_plinth',np.stack(Y.xy(s_,q),1),Y.TZ+5.7,list(r_.uniform(0,360,n)),{'stand':3,'talk':2,'photo':1},7)
# on the stepwell: standing on the terraces, sitting on the flights, brass pots beside them
P_=[];H_=[];PO=[]
for i in range(64):
    k=int(r_.integers(0,NL-2));side=r_.integers(0,3);off=Y.WW-k*SBK;dp=Y.WD-k*SBK;z=Y.RIM-(k+1)*LH
    if side<2: sg=-1 if side else 1;l=sg*(off-SBK+.22);ii=r_.uniform(2,dp-2);h_=az(*(-sg*Y.e))
    else: ii=dp-SBK+.22;l=r_.uniform(-off+2,off-2);h_=az(*(-Y.m))
    c=Y.E0+Y.m*ii+Y.e*l;P_.append((*c,z));H_.append(h_+r_.normal(0,40));PO.append((*(c+r_.normal(0,.22,2)+Y.e*.3*r_.choice([-1,1])),z))
pp.crowd([tuple(map(float,p)) for p in P_],H_,'in',8,{'stand':4,'talk':2},coll=cC,camera=cam,name='in_wellfolk')
n=46;l=r_.uniform(-20,20,n);ii=Y.WD+r_.uniform(1.2,2.4,n);folk('in_rimfolk',np.array([Y.E0+Y.m*a+Y.e*b for a,b in zip(ii,l)]),RIMZ,list(r_.uniform(0,360,n)),{'stand':3,'talk':3,'wave':1},9)
B=A.Build();K.lathe(B,None,K.spl(np.array([(.02,0),(.10,.01),(.17,.09),(.155,.19),(.075,.25),(.07,.29),(.115,.32),(.10,.325),(.06,.30)]),24),20,0);g=A.mat('in_brass');M_br=g.out(g.bsdf((.72,.46,.16),g.map(g.noise(g.obj(),9,4),.3,.7,.16,.4),Metallic=1.));PC=bpy.data.collections.new('in_src_pot');PC.objects.link(B.out('in_brasspot',[M_br]));A.scatter('in_pots',PC,np.array(PO),None,r_.uniform(.9,1.3,len(PO)),None,cC)
# boats on the Yamuna
BO=A.linkcol('shared/boats.blend',['boat_rowing_wood','boat_rowing_green']);BG=A.group('in_src_boats',[BO[k] for k in BO]);import a4traffic as TR;BL_=Y.RP[60:680];BL_=BL_[(np.hypot(*BL_.T)<1186)&(np.abs(BL_[:,0])<.4142*BL_[:,1]-6)];BL_=np.c_[BL_,np.full(len(BL_),Y.RL)];LB=float(np.linalg.norm(np.diff(BL_,axis=0),axis=1).sum());n=26;_b=(np.sort(r_.uniform(10,LB-10,n)),r_.choice([-1,1],n)*r_.uniform(.5,1.3,n),r_.uniform(-23,23,n),r_.integers(0,2,n),r_.uniform(1.,1.45,n));TR.run('in_boats',cM,[BO[k].objects[0] for k in BO],BL_,*_b,fade=6.)
import water as W;WKC=bpy.data.collections.new('in_src_wake');WK_=[W.wake(f'in_wake{q}',WKC,l_,1.3,.9,.85) for q,l_ in enumerate((17.,24.))];BLW=BL_.copy();BLW[:,2]+=.035;TR.run('in_wakes',cM,WK_,BLW,*_b,fade=6.)

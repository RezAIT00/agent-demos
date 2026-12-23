RZ=lambda dx,dy:math.atan2(-dx,dy)        # rotation that turns local +Y to (dx,dy)
def put(name,b,mats,s,q,z,d,coll=cM): x,y=Y.xy(s,q);o=b.out(name,mats,coll);o.location=(x,y,z);o.rotation_euler[2]=RZ(*d);return o
SG=float(np.dot(Y.T-Y.G,Y.a))
put('in_taj',K.taj(),MAR,SG,0,Y.TZ,-Y.a);put('in_gateway',K.gateway(),SAN,0,0,Y.GZ-.25,-Y.a)
mq=put('in_mosque',K.mosque(),SAN,SG,130,Y.TZ,-Y.p);o=bpy.data.objects.new('in_guesthouse',mq.data);cM.objects.link(o);o.location=(*Y.xy(SG,-130),Y.TZ);o.rotation_euler[2]=RZ(*Y.p)
PF=lambda s,q,z=0.:(*Y.xy(s,q),z);RA=math.atan2(Y.a[1],Y.a[0])     # local x along the axis
FR=np.array([[Y.a[0],-Y.p[0],0,Y.G[0]],[Y.a[1],-Y.p[1],0,Y.G[1]],[0,0,1,0],[0,0,0,1.]])      # x=s, y=-q
B=A.Build();bx=lambda c,d,mat=0,bev=0.,**k:B.box(c,d,mat,bev=bev,M=FR,**k)
# sandstone terrace of the mausoleum, river front with blind arches and corner towers
s0,s1,hq=SG-60,SG+60,165.;bx(((s0+s1)/2,0,Y.TZ-3.),(s1-s0,2*hq,6.),0)
bx((s0-.1,0,Y.TZ-.12),(.5,2*hq+.6,.3),8,.05)
for sg,n in((1,60),):
    for i in range(n): w=2*hq/n;K.panel(B,FR@K.T(s1+.05,-hq+(i+.5)*w,-3.2,-math.pi/2),w*.98,5.4,w*.62,2.6,4.2,0,8)
for q in(-hq,hq): K.tower(B,FR@K.T(s1,q,-5.),4.2,12.,hc=3.6,bands=2);K.tower(B,FR@K.T(18.,q*.80,0),3.6,10.,hc=3.2,bands=2)
# garden walls with arcades, side pavilions
for sg in(-1,1):
    q=sg*132.;bx((97,q,3.2),(156,1.6,5.2),0,.05);bx((97,q,6.0),(156.4,2.1,.35),8,.06)
    for i in range(32): K.panel(B,FR@K.T(21.5+i*4.87,q-sg*.86,Y.GZ,0 if sg<0 else math.pi),4.7,4.2,2.9,1.9,3.2,0,8);K.merlons(B,FR@K.T(21.5+i*4.87,q-sg*.8,6.1,0 if sg<0 else math.pi),-2.4,2.4,0,0,.8,.8)
for sg in(-1,1):
    bx((19.,sg*77,3.2),(1.6,111,5.2),0,.05);bx((19.,sg*77,6.0),(2.1,111,.35),8,.06)
    for i in range(23): K.panel(B,FR@K.T(19.86,sg*(23.5+i*4.75),Y.GZ,-math.pi/2),4.6,4.2,2.9,1.9,3.2,0,8)
B.out('in_terrace',SAN,cM)
# causeway of the long pool: marble kerb, sandstone walks, flower beds
B=A.Build();L0,L1=30.,165.;PW=4.4;TK=98.
for sg in(-1,1):
    for x0,x1 in((L0,TK-9.5),(TK+9.5,L1)): bx(((x0+x1)/2,sg*(PW+.32),Y.GZ-.18),(x1-x0,.64,.66),8,.05);bx(((x0+x1)/2,sg*(PW+3.7),Y.GZ-.02),(x1-x0,6.0,.12),9);bx(((x0+x1)/2,sg*(PW+6.85),Y.GZ+.02),(x1-x0,.32,.30),8,.04);bx(((x0+x1)/2,sg*(PW+11.2),Y.GZ+.02),(x1-x0,.32,.30),8,.04);bx(((x0+x1)/2,sg*(PW+14.4),Y.GZ-.04),(x1-x0,5.6,.12),9)
    bx((TK,sg*(PW+4.7),Y.GZ-.18),(19.,.64,.66),8,.05);bx((TK,sg*(PW+8.7),Y.GZ-.02),(26,7.,.14),9)
    for e_ in(-1,1): bx((TK+e_*9.5,sg*(PW+2.35),Y.GZ-.18),(.64,4.8,.66),8,.05);bx((TK+e_*12.,sg*(PW+2.5),Y.GZ-.02),(4.2,5.,.14),9)
for x in(L0,L1): bx((x,0,Y.GZ-.18),(.64,2*PW+1.28,.66),8,.05)
bx((TK,0,-.35),(142,24,.3),8)
bx((L0-5,0,Y.GZ-.02),(9.4,40,.14),9);bx((L1+5,0,Y.GZ-.02),(9.4,60,.14),9)
# cross walks
for sg in(-1,1): bx((TK,sg*75,Y.GZ-.03),(9.,116,.12),9);bx((TK,sg*75,Y.GZ-.0),(1.2,112,.16),8)
B.out('in_pool_stone',MAR[:9]+[SAN[9]]+MAR[10:],cM)
import water as W
MP=W.pool('in_poolwater',color=(.012,.040,.036),clear=1.4,ripple=.10)
V=[];Q=[]
for s_0,s_1,h_ in((L0+.3,TK-9.3,PW+.05),(TK-9.3,TK+9.3,PW+4.45),(TK+9.3,L1-.3,PW+.05)):
    xs=np.linspace(s_0,s_1,int((s_1-s_0)/2)+1);i0=len(V)
    for x in xs:
        for y in(-h_,h_): V.append((*Y.xy(x,y),Y.WL))
    n=len(xs);Q+=[(i0+2*i,i0+2*i+1,i0+2*i+3,i0+2*i+2) for i in range(n-1)]
V=np.array(V);n_=np.cross(V[Q[0][1]]-V[Q[0][0]],V[Q[0][2]]-V[Q[0][0]]);Q=[q[::-1] for q in Q] if n_[2]<0 else Q
A.mesh('in_poolwater',V,quads=Q,uv=V[:,:2],attrs=dict(depth=np.full(len(V),1.1),foam=np.zeros(len(V))),mats=[MP],coll=cM)
# planting
D=A.linkcol('shared/desert_plants.blend',['cypress_a','cypress_b']);CY=A.group('in_src_cyp',[A.tinted(D[k_],1.7,.485,.95,'in') for k_ in('cypress_a','cypress_b')])
BL=A.linkcol('shared/broadleaf.blend',['TREE_oak_MID','TREE_camphor_MID','TREE_maple_MID','TREE_slim_MID','TREE_young_MID','TREE_CLUMP_DARK_A','TREE_CLUMP_MIXED_A','TREE_CLUMP_OLIVE_A']);BL={k_:A.tinted(v_,2.1,.480,.92,'in') for k_,v_ in BL.items()};TR_=A.group('in_src_tree',[BL[k] for k in('TREE_camphor_MID','TREE_oak_MID','TREE_maple_MID','TREE_young_MID')]);CLP=A.group('in_src_clump',[BL[k] for k in('TREE_CLUMP_DARK_A','TREE_CLUMP_MIXED_A','TREE_CLUMP_OLIVE_A')])
SH=A.linkcol('shared/shrubs.blend',['SHRUB_A_MID','SHRUB_B_MID','SHRUB_C_MID','SHRUB_D_MID']);SHR=A.group('in_src_shrub',[A.tinted(SH[k],1.8,.485,.95,'in') for k in SH]);DP=A.linkcol('shared/datepalm.blend',['PALM_date_A_MID','PALM_date_B_MID','PALM_date_C_MID']);PLM=A.group('in_src_palm',[A.tinted(DP[k],1.7,.485,.95,'in') for k in DP])
P_=[];r_=np.random.default_rng(12)
for sg in(-1,1):
    for x in np.arange(L0+3,L1-1,4.6):
        if abs(x-TK)>13.5: P_.append(PF(x,sg*(PW+9.),Y.GZ-.1))
    for x in np.arange(L0+3,L1-1,7.): P_.append(PF(x,sg*(PW+19.5),Y.GZ-.1))
    for q in np.arange(30,128,7.): P_+= [PF(TK+e_*6.6,sg*q,Y.GZ-.1) for e_ in(-1,1)]
P_=np.array(P_,float);_c=json.load(open(CA+'cam.json'));_f=np.array([k_['f'] for k_ in _c]);_q=np.arange(_f[0],_f[-1],.1);_p=np.stack([np.interp(_q,_f,[k_['pos'][i] for k_ in _c]) for i in range(3)],1);_p=_p[_p[:,2]<16]
for i_ in range(len(P_)):      # keep 4 m between trunk and camera path
    v_=P_[i_,:2]-_p[:,:2];k_=np.hypot(*v_.T).argmin();d_=float(np.hypot(*v_[k_]))
    if d_<4.: log('cypress moved',P_[i_].round(1),round(d_,1));P_[i_,:2]+=v_[k_]/max(d_,.1)*(4.-d_)
A.scatter('in_cypress',CY,P_,None,r_.uniform(.62,.88,len(P_)),r_.choice([0,1],len(P_),p=[.35,.65]),cM)
P_=[]
for sg in(-1,1):
    for x in np.arange(L0,L1+2,9.5):
        for q in np.arange(32,126,9.5):
            if abs(x-TK)>9 and r_.random()<.78: P_.append(PF(x+r_.normal(0,1.6),sg*(q+r_.normal(0,1.6)),Y.GZ-.1))
P_=np.array(P_);A.scatter('in_garden_trees',TR_,P_,None,r_.uniform(.42,.74,len(P_)),None,cM);log('garden trees',len(P_))
P_=[]
for sg in(-1,1):
    for x in np.arange(L0+1,L1,1.15):
        if abs(x-TK)>13: P_+=[PF(x,sg*(PW+o_),Y.GZ-.05) for o_ in(7.5,10.7)]
P_=np.array(P_);A.scatter('in_hedge',SHR,P_,None,r_.uniform(.30,.46,len(P_)),np.zeros(len(P_),int)+3,cM)
# flowers: marigold and rose beds as small instanced heads
def flowercol(name,cs,sd):
    c=bpy.data.collections.new(name);rr_=np.random.default_rng(sd)
    for k,cc in enumerate(cs):
        B=A.Build()
        for i in range(26):
            x,y=rr_.normal(0,.24,2);h=rr_.uniform(.22,.42);B.cyl((x*.6,y*.6,0),(x,y,h),.006,.005,3,1,caps=False)
            for ring_,(rr1,zz) in enumerate(((.055,0),(.038,.022),(.018,.034))):
                t=np.linspace(0,2*np.pi,9)[:-1]+ring_*.4;w_=np.r_[[[x,y,h+zz+.012]],np.c_[x+rr1*np.cos(t),y+rr1*np.sin(t),0*t+h+zz]];B.add(w_,tris=[(0,j+1,(j+1)%8+1) for j in range(8)],mat=0,smooth=True)
            for j in range(5): t=rr_.uniform(0,6.28);l=rr_.uniform(.06,.14);z_=rr_.uniform(.04,h*.8);B.add([(x*.8,y*.8,z_),(x*.8+l*math.cos(t-.25),y*.8+l*math.sin(t-.25),z_+.03),(x*.8+l*1.5*math.cos(t),y*.8+l*1.5*math.sin(t),z_+.01),(x*.8+l*math.cos(t+.25),y*.8+l*math.sin(t+.25),z_+.03)],quads=[(0,1,2,3)],mat=1)
        g=A.mat(f'{name}_{k}');M1=g.out(g.bsdf(g.mix(cc,tuple(v_*.55 for v_ in cc),g.attr('rnd')),.7,Subsurface_Weight=.0));c.objects.link(B.out(f'{name}_{k}',[M1,M_leaf]))
    return c
g=A.mat('in_leaf');M_leaf=g.out(g.mixs(g.bsdf(g.mix((.080,.145,.032),(.145,.205,.050),g.attr('rnd')),.6),g.shader('BsdfTranslucent',Color=g.mix((.17,.25,.03),(.30,.36,.05),g.attr('rnd'))),.4))
FLW=flowercol('in_src_flowers',[(.80,.27,.012),(.83,.45,.015),(.62,.05,.07),(.75,.62,.60)],5);n=9000
s_=r_.uniform(L0+1,L1-1,n);sg=r_.choice([-1,1],n);q=PW+r_.uniform(7.2,11.,n);k=(np.abs(s_-TK)>13.2);s_,sg,q=s_[k],sg[k],q[k];blk=(np.floor(s_/6.)%4).astype(int);x,y=Y.xy(s_,sg*q);A.scatter('in_beds',FLW,np.c_[x,y,0*x+Y.GZ-.06],None,r_.uniform(.8,1.25,len(x)),np.where(r_.random(len(x))<.86,blk,r_.integers(0,4,len(x))),cN)
MG=A.linkcol('shared/meadow_grass.blend',['WS_MEADOW_SHORT'])['WS_MEADOW_SHORT'];n=5200;s_=r_.uniform(L0,L1,n);q=r_.choice([-1,1],n)*r_.uniform(21.8,58,n);k=np.abs(s_-TK)>5.5;x,y=Y.xy(s_[k],q[k]);A.scatter('in_lawn',MG,np.c_[x,y,0*x+Y.GZ-.13],None,r_.uniform(.8,1.2,len(x)),None,cN)

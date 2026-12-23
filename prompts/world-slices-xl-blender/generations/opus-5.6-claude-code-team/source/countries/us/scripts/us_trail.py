CAMX=np.array(CAM);TDIST=np.load(CA+'trail_dist.npy');MULE_FRONT=math.pi
# ---- the rim to river trail: bench, banks, edge stones, hikers, a mule train; loose rock on the slopes
def rocks(name,mats,k=6,n=9):
    """k rough boulders from a cube sphere, about 1 m across, as a collection"""
    r=[];u=np.linspace(-1,1,n);a,b=np.meshgrid(u,u,indexing='ij')
    for i in range(k):
        V_=[];F_=[]
        for f in range(6):
            s=1 if f%2 else -1;ax=f//2;p=np.stack([np.roll(np.array([s*np.ones_like(a),a,b],dtype=object),ax)[j].astype(float) for j in range(3)],-1).reshape(-1,3);ix=np.arange(n*n).reshape(n,n)+len(V_)*n*n;q=np.stack([ix[:-1,:-1],ix[1:,:-1],ix[1:,1:],ix[:-1,1:]],-1).reshape(-1,4);F_.append(q if s>0 else q[:,::-1]);V_.append(p)
        v=np.concatenate(V_);v=v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True)**.62,1e-6);o=i*17.3
        for c_ in range(7): d_=rng.normal(0,1,3);d_/=np.linalg.norm(d_);t_=v@d_;lim=rng.uniform(.55,.85);v=v-np.maximum(t_-lim,0)[:,None]*d_*.9      # flat broken faces
        v=v*(1+.10*wd.fbm(v[:,0]*2+o,v[:,1]*2+v[:,2]*1.7,4,5+i))[:,None]*np.array([.5,.40,.32])*rng.uniform(.85,1.2,3);F2=np.concatenate(F_);key=np.round(v,4);_,fi,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);v=v[fi];F2=inv.ravel()[F2]
        ob_=A.mesh(f'{name}_{i}',v,quads=F2,mats=mats,coll=None);r.append(ob_)
    return A.group(name,r)
g=A.mat('us_loose');p_=g.obj()
q=p_+g.xyz(3.1,1.7,.4);n1_=g.noise(q,2.2,7,.66);c=g.mix(g.mix((.30,.155,.085),(.42,.30,.19),g.noise(p_*1.,.6,3).ss(.4,.6)),(.20,.10,.06),n1_.ss(.52,.72)*.7)*g.mix((1,1,1),tx(g,'marble_cliff_02',q,3.),.8);M_loose=g.out(g.bsdf(c,.93,g.bump(n1_,.6,.05),Specular_IOR_Level=.25))
RK=rocks('us_src_rock',[M_loose])
if os.path.exists(CA+'trail.json'):
    TT=np.array(json.load(open(CA+'trail.json'))[0]);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(TT[:,:2],axis=0),axis=1))];sq=np.arange(0,t[-1],.45);C3=np.stack([np.interp(sq,t,TT[:,i]) for i in range(3)],1)
    D_=np.gradient(C3[:,:2],axis=0);D_/=np.maximum(np.linalg.norm(D_,axis=1,keepdims=True),1e-6);N_=np.stack([-D_[:,1],D_[:,0]],1);v=np.array([-4.4,-3.2,-2.2,-1.45,-1.0,-.78,-.4,0,.4,.78,1.0,1.45,2.2,3.2,4.4])
    X_=C3[:,None,0]+N_[:,None,0]*v;Y_=C3[:,None,1]+N_[:,None,1]*v;G=gz(X_.ravel(),Y_.ravel()).reshape(X_.shape);a_=np.abs(v)[None];w=wd.smooth(.85,3.0,a_);zp=C3[:,2:3]-.05*(np.abs(v)[None]/.8)**2*0+.05*wd.fbm(X_/1.3,Y_/1.3,4,3)
    zt=zp*(1-w)+w*(G+.25-1.5*wd.smooth(2.4,4.4,a_))+.28*wd.fbm(X_/2.1,Y_/2.1,5,9)*wd.smooth(.8,1.6,a_);zt=np.where(a_<1.05,zp,zt)
    Q_=wd._quads(len(sq),len(v),False);g=A.mat('us_trail_m');p_=g.obj();c=g.mix((.47,.33,.215),(.36,.225,.135),g.noise(p_,1/2.4,6,.65).ss(.35,.65))*g.mix((1,1,1),tx(g,'rocky_trail',p_,3.2),.8);M_tr=g.out(g.bsdf(c,.95,g.bump(g.noise(p_,3.,7,.7),.5,.05),Specular_IOR_Level=.2))
    cc_=v[Q_%len(v)].mean(1);A.mesh('us_trail',np.stack([X_,Y_,zt],-1).reshape(-1,3),quads=Q_,qmat=(np.abs(cc_)>.95).astype(int),attrs=dict(cl=np.full(X_.size,.35),dr=np.full(X_.size,60.),cav=np.zeros(X_.size),talus=np.zeros(X_.size)),mats=[M_tr,M_rock],coll=cN)
    n=1500;k=rng.integers(0,len(sq),n);sd=rng.choice([-1,1],n);of=sd*rng.normal(1.05,.10,n);P_=np.c_[C3[k,:2]+N_[k]*of[:,None],C3[k,2]+.02];A.scatter('us_trail_stones',RK,P_,rng.uniform(0,6.28,(n,3)),rng.uniform(.18,.55,n),rng.integers(0,6,n),cN)
    gnd=lambda x,y:float(C3[int(np.argmin((C3[:,0]-x)**2+(C3[:,1]-y)**2)),2])
    pt=[];
    for s0 in np.arange(24,t[-1]-60,34.): m=(sq>=s0)&(sq<s0+30);pt.append([tuple(map(float,q)) for q in (C3[m][::4,:2]+N_[m][::4]*rng.uniform(-.35,.35))])
    pp.walkers(pt,'us',seed=5,coll=cN,camera=cam,at_frame=785,ground=gnd,many=2,name='us_hikers')
    # mule train coming up the bench, right under the plunge
    s0=sq[int(np.argmin(np.hypot(C3[:,0]+137,C3[:,1]-722)))];ML=A.linkcol(PR+'mule.blend',['mule'])['mule'];HL=A.linkcol(PR+'horse.blend',['horse'])['horse'];MG=A.group('us_src_mule',[ML,HL]);P_=[];Rr=[];Rd=[];hd=[];B=A.Build()
    import a4move as MV;AM=[ML.objects[0],HL.objects[0]];who_=['us_polo','au_green','au_red']
    def mpose(f,j):
        q=float(np.clip((s0+(j-3.5)*3.6-1.05*(f-820)/30)/.45,3,len(sq)-5));k=int(q);u=q-k;a=C3[k]*(1-u)+C3[k+1]*u;b=C3[max(k-3,0)]*(1-u)+C3[max(k-2,0)]*u;c=C3[k+3]*(1-u)+C3[k+4]*u;d=b-c;ph=2*math.pi*(q*.45)/1.45+j*1.9;return Matrix.Translation((a[0],a[1],a[2]+.018*math.sin(2*ph)))@Matrix.Rotation(math.atan2(-d[0],d[1])+.03*math.sin(ph),4,'Z')@Matrix.Rotation(math.atan2(d[2],math.hypot(d[0],d[1]))*.8+.02*math.sin(2*ph+1),4,'X')
    for j in range(8):
        mv=MV.mover(f'us_mule_mv{j}',cN,lambda f,j=j:mpose(f,j),820,[*range(690,932,5)]);o=MV.local(AM[1 if j else 0] if False else AM[0 if j else 1],f'us_mule_{j}');cN.objects.link(o);o.rotation_euler[2]=MULE_FRONT;MV.swing(o,MV.legs(o),f'sin(frame*{2*math.pi*1.05/30/1.45:.5f}+{j*1.9:.2f})');kids=[o]
        if j%4!=3: r_q=pp.place(who_[j%3],'sit',(0,0,.68 if j else .98),0.,lod=0,coll=cN,name=f'us_mule_rider{j}');kids.append(r_q)
        else: B=A.Build();[B.box((sd*.42,0,.92),(.36,.7,.46),0,bev=.06) for sd in(-1,1)];kids.append(B.out(f'us_mule_pack{j}',[A.flat('us_canvas',(.30,.27,.17),.85)],cN))
        for o in kids: o.parent=mv
    for j in range(0):
        i_=int(np.clip((s0+(j-3.5)*3.6)/.45,2,len(sq)-3));a=C3[i_];d=-D_[i_];P_.append(a);h_=math.degrees(math.atan2(d[0],d[1]));Rr.append(math.radians(-h_)+MULE_FRONT)
        if j%4!=3: Rd.append((float(a[0]),float(a[1]),float(a[2]+.68)));hd.append(h_)
        else:
            for sd in(-1,1): B.box(a+np.r_[N_[i_]*sd*.42,.92],(.36,.7,.46),0,rz=math.radians(-h_),bev=.06)
    log('trail',len(sq),'mules at',[round(v,1) for v in mpose(820,4).translation])
# talus: blocks under the cliffs, thinning out down the slope
n=90000;x=rng.uniform(-285,330,n);y=rng.uniform(560,900,n);z=gz(x,y);e_=2.;sx,sy=(gz(x+e_,y)-gz(x-e_,y))/4,(gz(x,y+e_)-gz(x,y-e_))/4;sl=np.hypot(sx,sy);up=np.maximum.reduce([gz(x+sx/np.maximum(sl,.01)*r_h,y+sy/np.maximum(sl,.01)*r_h)-z for r_h in(9.,)]);dc=np.min(np.hypot(x[:,None]-CAMX[None,::4,0],y[:,None]-CAMX[None,::4,1]),1)
den=np.clip((up-5)/9,0,1)*.8+.05;ok=(sl>.12)&(sl<.95)&(z<-6)&(z>-145.6)&(dc<190)&(np.abs(np.arctan2(x,y))<HALF-.03)&(rng.random(n)<den*np.interp(dc,[40,190],[.42,.14]))&(samp(TDIST,x,y)>2.2);x,y,z=x[ok],y[ok],z[ok];s=np.minimum(np.exp(rng.normal(-.25,.62,len(x))),4.2)
z=ground(x,y,z,.42*s);A.scatter('us_talus',RK,np.c_[x,y,z-.10*s],np.c_[rng.normal(0,.35,(len(x),2)),rng.uniform(0,6.28,len(x))],s,rng.integers(0,6,len(x)),cM);log('talus',len(x))

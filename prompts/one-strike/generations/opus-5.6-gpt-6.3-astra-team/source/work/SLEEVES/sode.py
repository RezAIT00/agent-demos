from mats import *
def build_sode(suit,side,seed,M,tag):
    R=np.random.RandomState(seed); np.random.seed(seed); km=K.MB()
    prof=K.smooth(np.array([(.200,1.497),(.219,1.484),(.245,1.453),(.264,1.411),(.296,1.339),(.331,1.259),(.363,1.189),(.393,1.12)]),.002,3)
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(prof,axis=0),axis=1))]
    Rc=.185
    def surf(y,v,h):
        """y = arc length front(-)..back(+) , v = metres down the shield, h = height off it"""
        y,v,h=np.broadcast_arrays(np.asarray(y,float),np.asarray(v,float),np.asarray(h,float)); x=np.interp(v,d,prof[:,0]); z=np.interp(v,d,prof[:,1]); x2=np.interp(v+.012,d,prof[:,0]); z2=np.interp(v+.012,d,prof[:,1]); x1=np.interp(v-.012,d,prof[:,0]); z1=np.interp(v-.012,d,prof[:,1])
        tx,tz=x2-x1,z2-z1; l=np.hypot(tx,tz); nx,nz_=-tz/l,tx/l; a=y/Rc; dep=(Rc+h)*np.cos(a)-Rc
        return np.stack([x+nx*dep,(Rc+h)*np.sin(a)+.004,z+nz_*dep*.75],-1)
    HL,SP,CAP=.0465,.0352,.043; lames=[]; n=6
    for i in range(n):
        W=.232+.0042*i; y=np.linspace(-W/2,W/2,41)+R.normal(0,.0012); v0=CAP-.004+i*SP+R.normal(0,.0006); v=np.linspace(0,HL,7); Y,V=np.meshgrid(y,v,indexing='ij'); sk=R.normal(0,.0012)*(Y/W*2); bow=.0020*(Y/W*2)**2
        h=.0062*(1-V/HL)**1.0+.0004*R.normal()
        C=surf(Y,v0+V+sk+bow,h); fl=np.cross(C[20,4]-C[20,3],C[21,3]-C[20,3]); flip=fl[0]<0
        L=K.Lame(C,thick=.0022,curl=.0024,pitch=None if suit=='A' else .0088,top=None if suit=='A' else 'kozane',seed=seed*10+i,flip=flip,dent=1.2); L.add(km,M['lacquer']); lames.append(L)
    for i in range(n-1):
        if suit=='A': K.lace_sugake(km,M['lace'],lames[i],lames[i+1],cols=[.045,.27,.5,.73,.955],seed=seed+i,broken=.03)
        else: K.lace_kebiki(km,M['lace'],lames[i],lames[i+1],seed=seed+i,broken=.02,k=7)
    for tt in ((.020,.031) if suit=='A' else (.023,.033)): K.stitches(km,M['lace'],lames[-1],t=tt,step=.0105,slant=.0045,w=.0050,seed=seed)
    # cap plate: iron, leather covered, rolled outwards, gilt rim
    W=.226; y=np.linspace(-W/2,W/2,61); v=np.linspace(0,CAP+.004,22); Y,V=np.meshgrid(y,v,indexing='ij'); q=np.abs(Y)/(W/2); corner=.012*np.clip((q-.88)/.12,0,1)**2.2; V2=corner+(V)*(1-corner/(CAP+.004)); h=.0085*(1-V/CAP)**2.0+.0038+.0006*np.sin(Y*60)*np.sin(V*120+1)
    P_=surf(Y,V2,h); Nn=K._normals(P_); s=1 if Nn[30,10,0]>0 else -1; PP=P_ if s>0 else P_[::-1]; UV=np.stack([Y,V],-1); e=np.minimum(np.minimum(np.arange(61),np.arange(61)[::-1])[:,None]*.004,np.minimum(V,CAP+.004-V)); K.solid(km,M['leather'],PP,.0030,wear=K.sst(.004,0,e)[::s],rnd=.3,uv=UV[::s])
    N_=surf(Y,V2,h+.001)-P_; N_=K.nz(N_)
    rim=np.concatenate([P_[0,::-1],P_[1:,0],P_[-1,1:]]); rn=np.concatenate([N_[0,::-1],N_[1:,0],N_[-1,1:]]); cen=P_.mean((0,1)); K.tube(km,M['gold'],rim-rn*.0012,.0021,12,step=.002,sm=2)      # fukurin
    bt=P_[:,-2]; bn=N_[:,-2]; Dn=K.nz(P_[:,-2]-P_[:,-4])
    K.braid(km,M['lace'],bt+bn*.0013+Dn*-.0010,bn,w=.0052,h=.0022)                                                                                                        # padded band under the cap
    K.braid(km,M['cord'] if False else M['lace'],bt+bn*.0010-Dn*.0062,bn,w=.0040,h=.0016)
    def dome(p,n,r,hh,mat,pet=0):
        t=K.nz(np.cross(n,[0,1,.1])); b=np.cross(n,t); rr=np.linspace(0,1,9)[:,None]; a=np.arange(28)/28*2*np.pi; f=1+(.09*np.abs(np.sin(a*pet/2)) if pet else 0); z=hh*np.sqrt(np.clip(1-rr**2.2,0,1))*(1+(.10*np.abs(np.sin(a*pet/2))*rr if pet else 0))
        G=p+(rr*r*f*np.cos(a))[...,None]*t+(rr*r*f*np.sin(a))[...,None]*b+z[...,None]*n; km.grid(G,mat,wear=np.repeat(rr*.6,28,1),rnd=float(R.rand()),close=True) if np.dot(np.cross(t,b),n)<0 else km.grid(G[:,::-1],mat,wear=np.repeat(rr*.6,28,1),rnd=float(R.rand()),close=True)
    for c in (-.43,-.215,0,.215,.43):                                  # chrysanthemum studs
        i=int((c+.5)*60); j=10; dome(P_[i,j]+N_[i,j]*.0001,N_[i,j],.0062,.0011,M['gold'],12); dome(P_[i,j]+N_[i,j]*.0008,N_[i,j],.0026,.0022,M['gold'])
    ends=[]
    for c in (-.36,.0,.36):                                            # rings on staples along the top edge + silk cords to the shoulder strap
        i=int((c+.5)*60); p=P_[i,3]; nn=N_[i,3]; tt=K.nz(P_[i+1,3]-P_[i-1,3]); upv=K.nz(P_[i,0]-P_[i,4]); q=np.linspace(0,2*np.pi,25)
        for sg in (-1,1): K.tube(km,M['gold'],p+tt*sg*.0020+nn*np.array([-.001,.003,.0045,.003,-.001])[:,None]+upv*np.array([-.0035,-.003,0,.003,.0035])[:,None],.0009,7,step=.001)
        rc=p+nn*.0030+upv*.0065; e2=K.nz(upv*.9+nn*.35); K.tube(km,M['gold'],rc+.0072*(np.cos(q)[:,None]*tt+np.sin(q)[:,None]*e2),.00115,9,step=.0012); ends.append((rc+e2*.0062,tt,nn,e2))
    # rear ring plate on the third lame
    L=lames[2]; a=np.linspace(L.L*.80,L.L-.004,18); b=np.linspace(.0225,.0375,7); f=(L.at(np.array([a[0]]),np.array([.02]))[0][0,1]>0); a=a if f else L.L-a[::-1]; Aq,Bq=np.meshgrid(a,b,indexing='ij'); G,Gn=L.at(Aq,Bq); G=G+Gn*.0022; Gs=1 if (K._normals(G)*Gn).sum()>0 else -1; K.solid(km,M['gold'],G[::Gs],.0012,wear=np.full(Aq.shape,.3),uv=np.stack([Aq,Bq],-1)[::Gs])
    i=15 if f else 2; p=G[i,3]; nn=Gn[i,3]; dome(p,nn,.0040,.0030,M['gold'],8); q=np.linspace(0,2*np.pi,25); tt=K.nz(G[i+1,3]-G[i-1,3]); e2=K.nz(np.array([0,0,-1.])-nn*(-nn[2])); K.tube(km,M['gold'],p+nn*.0042+e2*.0085+.0088*(np.cos(q)[:,None]*tt+np.sin(q)[:,None]*e2),.0013,9,step=.0013)
    piv=surf(0,.004,.004); obs=[kit_obj(km,f'SLEEVES_{suit}_sode{tag}',side,bone='clav'+tag,pivot=[float(x) for x in piv])]
    o=obs[0]; n=len(o.data.vertices); co=np.empty(n*3,'f'); o.data.vertices.foreach_get('co',co); co=co.reshape(-1,3); dn=np.array([.394*side,0,-.919]); ou=np.array([.919*side,0,.394]); vv=np.clip((co-np.array(o['pivot']))@dn-.035,0,None); H=.225
    o.shape_key_add(name='Basis',from_mix=False)
    for nm,dr,a in (('bend_out',ou,.36),('bend_fore',np.array([0,-1.,0]),.30)):
        k=o.shape_key_add(name=nm,from_mix=False); k.slider_min=-1.5; k.slider_max=1.5; k.data.foreach_set('co',(co+dr*(a*vv**2/(2*H))[:,None]-dn*(a*a*vv**3/(6*H*H))[:,None]).astype('f').ravel()); k.value=0.
    # cords up to the shoulder strap (watagami)
    kc=K.MB()
    for (p,tt,nn,e2),tg in zip(ends,((.113,-.108,1.434),(.118,.0,1.520),(.128,.050,1.507))):
        tg=np.array(tg)
        for sg in (-1,1):
            o_=tt*sg*.0022; mid=(p+tg)/2+np.array([0,0,.012+.002*sg]); K.cord(kc,M['cord'],np.array([p-e2*.004-nn*.002+o_,p+nn*.001+o_,p+e2*.004+o_*1.1,p*.8+tg*.2+[0,0,.007]+o_,mid+o_,tg+o_*1.5+[0,0,.004],tg+o_-[.004,0,.004]]),.0022,3,k=11,step=.0017)
        q=np.linspace(0,2*np.pi,49); kn=np.stack([np.sin(q)+2*np.sin(2*q),np.cos(q)-2*np.cos(2*q),-np.sin(3*q)],1)*.0019; K.cord(kc,M['cord'],p*.72+tg*.28+[0,0,.0095]+kn,.0022,3,k=11,step=.0017)
        for sg in (-1,1): b=p*.72+tg*.28+[0,0,.0095]; l=R.uniform(.03,.05); e=[b,b+tt*sg*.008+[0,0,.004],b+tt*sg*.014+[.006,0,-.002],b+tt*sg*.018+[.014,0,-l*.6]]; K.cord(kc,M['cord'],e,.0021,3,k=11,step=.0017); K.fray(kc,M['cord'],e[-1],(.1,0,-1),20,.012,spread=.3)
    obs.append(kit_obj(kc,f'SLEEVES_{suit}_sodecords{tag}',side,bone='clav'+tag)); c_=obs[-1]; n=len(c_.data.vertices); co=np.empty(n*3,'f'); c_.data.vertices.foreach_get('co',co); wr=np.round(ss(.132,.176,np.abs(co.reshape(-1,3)[:,0])),2)
    g=c_.vertex_groups.new(name='ring')
    for x in np.unique(wr):
        if x>0: g.add(np.nonzero(wr==x)[0].tolist(),float(x),'REPLACE')
    h=c_.modifiers.new('RING','HOOK'); h.object=obs[0]; h.vertex_group='ring'; h.matrix_inverse=Matrix.Identity(4); return obs

import sys,json,time; sys.path.insert(0,'work/HANDS'); from rig import *
rig=Rig(); m=rig.m1; W=rig.weights(m); d2r=np.pi/180
use=np.where(m.v[:,2]<-.012)[0]; V=m.v[use]; Wu=W[use]; lab=m.lab[use]
def basis(theta,phi):
    """hand->katana rotation. theta=obliquity of grip across the palm, phi=roll of the hand round the grip (0: back of hand up)"""
    zk=np.array([np.cos(theta),0,-np.sin(theta)])      # blade dir in hand frame
    n=np.array([0,-1.,0]); w=np.cross(zk,n)            # n=dorsal
    H=np.stack([n,w,zk],1)                             # hand coords of (dorsal, w, blade)
    nk=np.array([-np.sin(phi),np.cos(phi),0]); zz=np.array([0,0,1.]); wk=np.cross(zz,nk)
    return np.stack([nk,wk,zz],1)@H.T
def solve(theta,phi,zidx,tight,cmc=(.1,.5,.0),curl=.8,verbose=True,ab=(GA,GB,GN),push=None,fix=None):
    B=basis(theta,phi); n=np.array([-np.sin(phi),np.cos(phi),0])
    x0=np.zeros(29); x0[6]=.05; x0[7]=.15
    pri=np.zeros(29); sig=np.full(29,.25); sig[:3]=.16; sig[3:6]=.03; sig[6]=.06; sig[7]=.08
    x0[8:11]=cmc; pri[8:11]=[.6,.3,0]; sig[8:11]=.6; x0[11]=.3; x0[12]=.35; pri[11]=.35; pri[12]=.45; sig[11]=.25; sig[12]=.3
    for i,f in enumerate(FN):
        q=tight[f]; x0[13+4*i:17+4*i]=np.array([q[0]*curl,0,q[1]*curl,q[2]*curl])*d2r; pri[13+4*i:17+4*i]=np.array([q[0],q[3],q[1],q[2]])*d2r; sig[13+4*i:17+4*i]=[.16,.09,.3,.15]
    pc=np.array([.004,.006,-.085])*SC*1.0                   # palm centre in hand frame
    x0[3:6]=n*(.011+(ab[0]+ab[1])/2)+np.array([0,0,zidx-.045])-B@pc
    pri[3:6]=x0[3:6]
    segs=[(f,i) for f in FS for i in range(3)]
    heads=[np.where((V[:,1]>.002)&(np.linalg.norm(V-rig.J[f][0],axis=1)<.020))[0] for f in FN]; w_head=(900,1100,1100,900)
    sidx={(f,i):np.where(lab==FS[f][i])[0] for f,i in segs}
    pads={}
    for f in FS:
        for i in range(3):
            a,b=rig.J[f][i],rig.J[f][i+1]; dd=nrm(b-a); pd=np.cross(rig.ax[f][i],dd); q=V[sidx[f,i]]-a; t_=q@dd/np.linalg.norm(b-a); pads[f,i]=sidx[f,i][(t_>.25)&(t_<.8)&(q@pd>.35*rig.rad[f,i])]
    allow=np.where(lab==24,.0032,.0010); allow[np.isin(lab,FS['thumb'][:1])]=.003
    def res(p,full=False):
        Rm,T=rig.fk(p,B); X=lbs(V,Wu,Rm,T); d=sdf_grip(X,*ab); J=rig.joints(Rm,T); r=[]
        pen=np.minimum(d+allow,0); r.append(pen*900)
        for f in FN:
            for i in range(3):
                q=d[pads[f,i]]; sm=np.sort(q)[:6].mean(); r.append([max(sm,0)*(2600 if i else 1800)])
        if push is None: r.append([max(np.sort(d[pads['thumb',2]])[:8].mean(),0)*2200, max(np.sort(d[sidx['thumb',1]])[:8].mean(),0)*700])
        pl=np.where((lab==24)&(V[:,1]>.004)&(V[:,2]<-.03))[0]; r.append([(np.sort(d[pl])[:160].mean()+.0008)*2600])
        for i,f in enumerate(FN): r.append([max(np.sort(d[heads[i]])[:12].mean()-.0005,0)*w_head[i]])
        # fingers side by side
        for a,b in zip(FN[:-1],FN[1:]):
            for i in range(3):
                D_=min(segdist(J[a][i],J[a][i+1],J[b][k],J[b][k+1]) for k in range(3)); g=D_-(rig.rad[a,i]+rig.rad[b,i])*.93
                r.append([min(g,0)*1500, max(g,0)*(330 if a!='index' or push is not None else 110)])
        for i in (1,2):
            for f in ('index','middle','ring'):
                for k in range(3):
                    D_=segdist(J['thumb'][i],J['thumb'][i+1],J[f][k],J[f][k+1]); r.append([min(D_-(rig.rad['thumb',i]+rig.rad[f,k])*.93,0)*1500])
        if push is None:
            D_=min(segdist(J['thumb'][2],J['thumb'][3],J['middle'][k],J['middle'][k+1]) for k in (1,2)); r.append([(D_-(rig.rad['thumb',2]+rig.rad['middle',2]))*420])
        else:
            th,dz=push; pc_=X[pads['thumb',2]].mean(0); ta=np.arctan2(pc_[1],pc_[0]); o_=np.array([np.cos(ta),np.sin(ta),0]); pn=nrm(-o_*.80+np.array([0,0,.60])); tv=X[sidx['thumb',2]]; rr=np.hypot(tv[:,0],tv[:,1]); cd=np.hypot(rr-.039,tv[:,2]-(-.0025+dz)); pd_=X[pads['thumb',2]]; pr=np.hypot(pd_[:,0],pd_[:,1]); r.append((np.sort(np.hypot(pr-.039,pd_[:,2]-(-.0025+dz)))[:8]-.0006)*2500)
            ins=np.minimum(np.maximum(rr-.039,np.abs(tv[:,2]-dz)-.0025)+.0008,0); r.append(ins*1500); r.append([(pd_[:,2].mean()-(-.0055+dz))*250]); r.append([(np.angle(np.exp(1j*(ta-th))))*7.]); dn=Rm[6]@np.cross(rig.ax['thumb'][2],nrm(rig.J['thumb'][3]-rig.J['thumb'][2])); r.append((dn-pn)*4)
            hi_=X[(lab!=21)&(lab!=22)][:,2]; r.append(np.maximum(np.sort(hi_)[-40:]+.0045,0)*1500)   # nothing but the thumb above the scabbard mouth
        iz=max((X[np.isin(lab,FS['index'])][:,2]).max(),X[np.isin(lab,FS['thumb'])][:,2].max() if push is None else -9); r.append([(iz-zidx)*1500 if iz>zidx else (iz-zidx)*500])
        r.append((p-pri)/sig*.55)
        # joint limits
        q=p[11:].copy(); r.append(np.maximum(-q[[0,1,2,4,5,6,8,9,10,12,13,14,16,17]],0)*20); r.append([max(p[12+4*i+4]-75*d2r,0)*20 for i in range(4)])
        if full: return X,d,J,Rm,T
        return np.concatenate([np.atleast_1d(np.asarray(a,float)).ravel() for a in r])
    t=time.time(); lo=np.full(29,-2.); hi=np.full(29,2.); lo[6:8]=0; hi[6]=.2; hi[7]=.4; lo[11:13]=-.1; hi[11]=1.0; hi[12]=1.4
    lo[8:11]=[-.5,-.6,-.55]; hi[8:11]=[1.35,1.1,1.4]
    for i in range(4): lo[13+4*i:17+4*i]=np.array([-5,-13,0,0])*d2r; hi[13+4*i:17+4*i]=np.array([95,13,112,72])*d2r
    if fix is not None:
        x0=fix.copy(); free=np.r_[8:13]; lo_,hi_=x0-2e-3,x0+2e-3; lo_[free]=lo[free]; hi_[free]=hi[free]; lo,hi=lo_,hi_; pri=fix.copy(); sig=np.full(29,.6)
    if push is not None: lo[12]=-.55; lo[11]=-.25; pri[12]=-.25; pri[11]=0.
    if push is not None and fix is None: sig[:3]=.08
    s=least_squares(res,np.clip(x0,lo+1e-3,hi-1e-3),bounds=(lo,hi),max_nfev=70,diff_step=1e-4,x_scale=sig); X,d,J,Rm,T=res(s.x,True)
    if not verbose: return s.x,B,J,s.cost
    print(f'cost {s.cost:.1f} nfev {s.nfev} {time.time()-t:.1f}s  pen max {d.min()*1e3:.2f} mm; index z max {X[np.isin(lab,FS["index"])][:,2].max():.4f}, low z {X[lab!=24][:,2].min():.4f}')
    for f in FS: print(f, 'ang',(s.x[11:13] if f=='thumb' else s.x[13+4*FN.index(f):17+4*FN.index(f)]).__truediv__(d2r).round(0),'gap mm',[round(float(np.sort(d[sidx[f,i]])[:10].mean()*1e3),1) for i in range(3)])
    return s.x,B,J,s.cost
def one(a): return solve(*a[0],cmc=a[1],curl=a[2],verbose=False,**(a[3] if len(a)>3 else {}))
if __name__=='__main__':
    tR=dict(index=(50,68,32,2),middle=(56,82,42,0),ring=(64,90,46,0),pinky=(68,88,48,0)); tL=dict(index=(54,74,36,2),middle=(60,86,44,0),ring=(68,92,48,0),pinky=(74,92,52,0))
    import itertools; from multiprocessing import Pool
    out=json.load(open('work/HANDS/grasp.json')) if __import__('os').path.exists('work/HANDS/grasp.json') else {}
    tS=dict(index=(38,58,26,2),middle=(44,64,30,0),ring=(48,66,32,0),pinky=(50,66,32,0)); wh=[a for a in sys.argv[1:] if a[0]!='-'] or ['R','L','SAYA_L']
    push=lambda dz:(np.radians(-98),dz)
    jobs=dict(R=((30*d2r,112*d2r,-.0165,tR),{}),L=((33*d2r,116*d2r,-.160,tL),{}),SAYA_L=((20*d2r,-104*d2r,-.0062,tS),dict(ab=(.0140,.0200,2.3),push=push(.0055))))
    mirs=dict(R=np.array([1,1,1.]),L=np.array([-1,1,1.]),SAYA_L=np.array([1,1,-1.]))
    with Pool(4) as P_:
      for side in wh:
        a,kw=jobs[side]; T=[(a,c,k,kw) for c in itertools.product((.5,1.1),(-.2,.5),(0,.7)) for k in (.55,)]
        r=P_.map(one,T,chunksize=1); c=[q[3] for q in r]; i=int(np.argmin(c)); print(side,sorted(np.round(c,1))[:8],T[i][1:3])
        x,B,J,_=r[i]; out[side]=dict(p=x.tolist(),B=B.tolist()); mir=mirs[side]
        for f in FS: print(f,(x[8:13] if f=='thumb' else x[13+4*FN.index(f):17+4*FN.index(f)]).__truediv__(d2r).round(0))
        print(side,'wrist',(J['wrist']*mir).round(4),'handdir',nrm((J['middle'][0]-J['wrist'])*mir).round(3))
        F=nrm(np.array([-.38,-.20,.9]) if push is None or side!='SAYA_L' else np.array([-.52,-.20,.85])); fd=-(B@R.from_rotvec(x[:3]).as_matrix()@F)*mir
        out[side]['wrist']=(J['wrist']*mir).round(4).tolist(); out[side]['fdir']=fd.round(4).tolist(); out[side]['mir']=mir.tolist(); print(side,'forearm_dir',fd.round(3))
        if side=='SAYA_L':
            K=[]; q=x
            for dz in (.0055,.0036,.0018,0.):
                q,_,J_,c=solve(*a,verbose=False,ab=kw['ab'],push=push(dz),fix=q); K.append(q.tolist()); print('dz',dz,'cost',round(c,1),'thumb',(q[8:13]/d2r).round())
            K=K[::-1]
            out[side]['keys']=K
    json.dump(out,open('work/HANDS/grasp.json','w'))
    if '--write' in sys.argv:
        json.dump({k:dict(wrist=out[k]['wrist'],forearm_dir=out[k]['fdir']) for k in out},open('core/grip.json','w'),indent=1)

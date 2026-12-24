"""Garment patterns: grids in metres + a first placement round the rest-pose body."""
import numpy as np
from scipy.spatial import cKDTree
R=np.random.default_rng
class Piece:
    # x: (n,3) start pos, uv: (n,2) pattern metres, quads (m,4), cons {kind:(k,2)}, pin idx/pos, layer
    pass
def smooth_noise(x,seed,f):
    r=R(seed); x=np.asarray(x)*f; i=np.floor(x).astype(int); t=x-i; t=t*t*(3-2*t); h=r.random(4096)*2-1
    return h[i%4096]*(1-t)+h[(i+1)%4096]*t
def grid_cons(idx,uv,wrap_ok=None):
    """idx (rows,cols) of vertex ids or -1 (cut). Returns quads and constraint lists."""
    a,b,c,d=idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]
    ok=(a>=0)&(b>=0)&(c>=0)&(d>=0); q=np.stack([a,b,c,d],-1)[ok]
    st=[];sh=[];be=[];lr=[];b4=[];b8=[]
    def pairs(s,ax,lst):
        I=idx if ax==0 else idx.T; Q=ok if ax==0 else ok.T   # cells: need solid path
        if I.shape[0]<=s: return
        solid=np.ones((I.shape[0]-s,I.shape[1]),bool)
        for k in range(s): solid&=(I[k:I.shape[0]-s+k]>=0)&(I[k+1:I.shape[0]-s+k+1]>=0)
        A=I[:-s][solid]; B=I[s:][solid]; lst.append(np.stack([A,B],-1))
    for ax in (0,1):
        pairs(1,ax,st); pairs(2,ax,be); pairs(4,ax,b4); pairs(10,ax,b8); pairs(20,ax,b8)
        for s in (4,12,36): pairs(s,ax,lr)
    sh.append(np.stack([a,c],-1)[ok]); sh.append(np.stack([b,d],-1)[ok])
    return q,dict(st=np.concatenate(st),sh=np.concatenate(sh),be=np.concatenate(be),b4=np.concatenate(b4),b8=np.concatenate(b8),lr=np.concatenate(lr) if lr else np.zeros((0,2),int))
def rest_len(cons,X): return {k:np.linalg.norm(X[v[:,0]]-X[v[:,1]],axis=1) for k,v in cons.items()}

def trousers(body,h,seed,Ltot=.86,Wmax=.92,ztop=1.045,zhem=.425):
    """two legs, joined at the front and back rise. col 0 = centre front, last col = centre back."""
    r=R(seed); nr=int(Ltot/h)+1; nc=int(Wmax/h)+1; rise=int(.30/h)
    v=np.arange(nr)*h; u=np.linspace(0,1,nc)
    W=np.interp(v,[0,.12,.30,.55,Ltot],[.66,.80,Wmax,Wmax,.80*Wmax])
    V=body['v']; out=[]
    X=[];UV=[];IDX=np.full((2,nr,nc),-1); n=0
    # shin / thigh centre line from joints
    J=body['J']
    def leg_c(z):  # centre of the leg at height z (left)
        zs=[.09,.5,.80,.92]; return np.interp(z,zs,[.178,.135,.118,.105]),np.interp(z,zs,[.055,.008,0.0,0.0])
    for s,side in enumerate((1,-1)):
        ids=np.zeros((nr,nc),int)
        for i in range(nr):
            t=v[i]/Ltot; z=np.interp(v[i],[0,.30,Ltot*.75,Ltot],[ztop,.80,.52,zhem])
            cx,cy=leg_c(z)
            ph=2*np.pi*u   # 0 = front centre(inner), goes outwards
            # closed ring: starts at the inner side, goes front -> outside -> back
            amp=1.0; np_=11; rr0=np.interp(z,[zhem,.50,.62,.80,.92,1.05],[.064,.085,.110,.122,.13,.13])
            def pleat(per,w):  # radial pleat so the arc length fits
                ratio=max(w/per,1.0); a=per/(np_*2*np.pi)*np.sqrt(max(2*(ratio**2-1),0))*.9
                return min(a,.035 if v[i]<Ltot-.05 else .0035)*np.sin(2*np.pi*np_*u+seed+s+3*smooth_noise(np.array([v[i]]),seed+s,6)[0]*.4)*np.minimum(1,np.minimum(u,1-u)*20)
            ang=np.pi-2*np.pi*u if True else 0      # direction angle measured from +x: pi (inner) -> 0? handled below
            # inner(-x) -> front(-y) -> outer(+x) -> back(+y) -> inner
            a_=np.pi+2*np.pi*u; rad=rr0+pleat(2*np.pi*rr0,W[i])
            px=cx+rad*np.cos(a_); py=cy+rad*np.sin(a_); px=np.where(px<.006,.006+(px-.006)*.02,px)
            # half pelvis curve for the rise
            if i<=rise:
                k=i/rise; hw=np.interp(z,[.80,.92,1.05],[.205,.200,.175]); hd=np.interp(z,[.80,.92,1.05],[.135,.150,.135])
                b_=-np.pi/2+np.pi*u; rp=1+pleat(np.pi*.17,W[i])/.17
                qx=hw*np.cos(b_)*rp; qy=hd*np.sin(b_)*rp+.0; m=k**4
                px=qx*(1-m)+px*m; py=qy*(1-m)+py*m
                if i<rise: px[0]=px[-1]=0
            P=np.stack([side*px,py,np.full(nc,z)],1)
            if i<rise:
                if s==0: ids[i]=np.arange(n,n+nc); X.append(P); UV.append(np.stack([(u-.5)*W[i],np.full(nc,v[i])],1)); n+=nc
                else:
                    ids[i,1:-1]=np.arange(n,n+nc-2); ids[i,0]=IDX[0,i,0]; ids[i,-1]=IDX[0,i,-1]
                    X.append(P[1:-1]); UV.append(np.stack([(u-.5)*W[i],np.full(nc,v[i])],1)[1:-1]+[2,0]); n+=nc-2
            else:   # closed: last col = first col
                ids[i,:-1]=np.arange(n,n+nc-1); ids[i,-1]=ids[i,0]
                X.append(P[:-1]); UV.append(np.stack([(u-.5)*W[i],np.full(nc,v[i])],1)[:-1]+[2*s,0]); n+=nc-1
        IDX[s]=ids
    X=np.concatenate(X); UV=np.concatenate(UV); quads=[];cons={k:[] for k in('st','sh','be','b4','b8','lr')};rl={k:[] for k in cons};quv=[]
    for s in range(2):
        Xp=np.stack(np.broadcast_arrays((u[None]-.5)*W[:,None],v[:,None]),-1)   # pattern coords per grid cell
        lin=np.arange(nr*nc).reshape(nr,nc); q,c=grid_cons(lin,None); m=IDX[s].ravel(); Xl=Xp.reshape(-1,2)
        qq=m[q]; quads.append(qq if s==0 else qq[:,::-1]); quv.append((Xl[q]+[2*s,0]) if s==0 else (Xl[q]+[2*s,0])[:,::-1])
        for k in c:
            cons[k].append(m[c[k]]); rl[k].append(np.linalg.norm(Xl[c[k][:,0]]-Xl[c[k][:,1]],axis=1))
        # constraints across the closed inseam (wrap): bend + long
        I=IDX[s][rise:,:-1]; ncw=I.shape[1]
        for st_,k in ((2,'be'),(4,'lr'),(12,'lr')):
            for j in range(1,st_):
                A=I[:,(ncw-j)]; B=I[:,(st_-j)]; cons[k].append(np.stack([A,B],-1)); rl[k].append(st_*W[rise:]/(nc-1))
    p=Piece(); p.x=X; p.uv=UV; p.quads=np.concatenate(quads); p.quv=np.concatenate(quv)
    p.cons={k:np.concatenate(v_) for k,v_ in cons.items()}; p.rl={k:np.concatenate(v_) for k,v_ in rl.items()}
    top=np.unique(IDX[:,:3].ravel()); hem=np.unique(IDX[:,-8:].ravel())
    p.pin=np.concatenate([top,hem]); p.pinbone=None; p.layer=0; p.name='trousers'; p.rows=IDX
    return p

def cut_sheet(nr,nc,h,keep):
    idx=np.full((nr,nc),-1); idx[keep]=1
    # keep only verts that belong to a full cell
    ok=(idx[:-1,:-1]>=0)&(idx[:-1,1:]>=0)&(idx[1:,1:]>=0)&(idx[1:,:-1]>=0); k=np.zeros((nr,nc),bool)
    for a,b in((0,0),(0,1),(1,0),(1,1)): k[a:nr-1+a,b:nc-1+b]|=ok
    # drop islands not connected with the top
    from scipy.ndimage import label
    lab,_=label(k); top=set(np.unique(lab[0]))-{0}; k&=np.isin(lab,list(top))
    idx=np.full((nr,nc),-1); idx[k]=np.arange(k.sum()); return idx
def relax_edges(idx,uv,h,it=6):
    q,_=grid_cons(idx,uv); e=np.concatenate([q[:,[0,1]],q[:,[1,2]],q[:,[2,3]],q[:,[3,0]]]); es=np.sort(e,1)
    un,c=np.unique(es,axis=0,return_counts=True); be=un[c==1]; n=len(uv); cnt=np.bincount(be.ravel(),minlength=n).astype(float)
    uv=uv.copy(); m=cnt==2
    for _ in range(it):
        s=np.zeros_like(uv); np.add.at(s,be[:,0],uv[be[:,1]]); np.add.at(s,be[:,1],uv[be[:,0]])
        uv[m]=uv[m]*.5+.5*(s[m]/cnt[m][:,None])
    return uv,be
def strip_mask(U,Vv,W,L,seed,ntear,depth,ragged):
    """torn lower edge: strips of different length, tears run along the threads, a few holes"""
    r=R(seed); cuts=np.sort(r.uniform(.06,.94,ntear))*W; dep=r.uniform(*depth,ntear)*L; wd=r.uniform(.002,.012,ntear)
    n=ntear+1; ln=L*(1-r.uniform(0,1,n)**1.6*ragged); lens=ln[np.searchsorted(cuts,U)]
    slope=r.uniform(-.35,.35,n)[np.searchsorted(cuts,U)]; mid=np.concatenate([[0],cuts,[W]]); mc=(mid[:-1]+mid[1:])/2
    e=lens+slope*(U-mc[np.searchsorted(cuts,U)])+.016*smooth_noise(U,seed+1,38)+.010*smooth_noise(U,seed+2,110)+.03*smooth_noise(U,seed+3,14)
    k=Vv<e
    for c,d,w in zip(cuts,dep,wd):
        x=c+.006*smooth_noise(Vv,int(c*9999),22)+.0025*smooth_noise(Vv,int(c*999),90); t=(Vv-(L-d))/d
        k&=~((t>0)&(np.abs(U-x)<.003+w*np.clip(t,0,1)*2.2))
    return k
def tail_A(h,seed=5,W0=.66,W1=1.08,L=1.16):
    nr=int(L/h)+1; nc=int(W1/h)+1; v=np.arange(nr)*h; u=np.linspace(0,1,nc); U,Vv=np.meshgrid(u*W1,v)
    k=strip_mask(U,Vv,W1,L,seed,2,(.20,.34),.16)
    side=.02*smooth_noise(Vv,seed+7,9)+.012*smooth_noise(Vv,seed+8,45)+.02; k&=(U>side*np.clip(Vv*6,0,1))&(U<W1-side*np.clip(Vv*6,0,1))
    r=R(seed+20)
    for _ in range(2):
        cu,cv=r.uniform(.2,.8)*W1,r.uniform(.5,.85)*L; a,b=r.uniform(.004,.010),r.uniform(.008,.02)
        k&=((U-cu)/a)**2+((Vv-cv)/b)**2>1+.5*smooth_noise(U+Vv*3,seed+30,60)
    idx=cut_sheet(nr,nc,h,k); m=idx>=0; Wv=np.interp(v,[0,.25,L],[W0,.90,W1]); s=Wv[:,None]/W1
    uv=np.stack([(U-W1/2)*s,Vv],-1)[m]; uv,be=relax_edges(idx,uv,h)
    # placement: arc round the back of the waist
    t=(U-W1/2)/W1*2; a=np.pi/2-t*np.radians(82); amp=np.interp(Vv,[0,.3,1],[.016,.012,.006]); pl=amp*np.sin(U*2*np.pi*7)
    rx=.192+np.minimum(Vv,.06)*.35+Vv*.14+pl; ry=.166+np.minimum(Vv,.06)*.35+Vv*.14+pl
    x=np.stack([rx*np.cos(a),-.05+ry*np.sin(a),1.055-Vv*.96],-1)[m]
    p=Piece(); p.x=x; p.uv=uv; p.quads,p.cons=grid_cons(idx,uv); p.quads=p.quads[:,::-1]; p.quv=uv[p.quads]; p.rl=rest_len(p.cons,uv)
    p.pin=np.unique(idx[:3][idx[:3]>=0]); p.pinbone=None; p.layer=1; p.name='tailA'; p.edge=be; return p
def sash(h,seed,L,W,ang,off,zt=1.02,name='sash'):
    nr=int(L/h)+1; nc=int(W/h)+1; v=np.arange(nr)*h; u=np.linspace(0,1,nc); U,Vv=np.meshgrid(u*W,v)
    k=strip_mask(U,Vv,W,L,seed,1,(.10,.22),.10); s1=.012*smooth_noise(Vv,seed+7,7)+.006*smooth_noise(Vv,seed+8,60)+.012
    k&=(U>s1*np.clip(Vv*3,0,1))&(U<W-s1[::-1]*np.clip(Vv*3,0,1))
    idx=cut_sheet(nr,nc,h,k); m=idx>=0; uv=np.stack([U-W/2,Vv],-1)[m]; uv,be=relax_edges(idx,uv,h)
    t=(U-W/2)/W; g=np.interp(Vv,[0,.05,.5,2],[.045,.07,.16,.20]); pd=np.interp(Vv,[0,.05,.5,2],[.016,.02,.018,.012])
    d=np.array([np.cos(ang),np.sin(ang)]); tv=np.array([-d[1],d[0]]); a=t*g; b=off+Vv*.10+pd*np.sin(2*np.pi*U/W*3+seed)
    c0=np.array([.196*np.cos(ang),-.05+.170*np.sin(ang)])
    x=np.stack([c0[0]+tv[0]*a+d[0]*b,c0[1]+tv[1]*a+d[1]*b,zt-Vv*.985],-1)[m]
    p=Piece(); p.x=x; p.uv=uv; p.quads,p.cons=grid_cons(idx,uv); p.quads=p.quads[:,::-1]; p.quv=uv[p.quads]; p.rl=rest_len(p.cons,uv)
    p.pin=np.unique(idx[:4][idx[:4]>=0]); p.pinbone=None; p.layer=1; p.name=name; p.edge=be; return p
def robe(body,seed):
    """second skin: torso + sleeves + neck + calves, a bit too large so that it wrinkles"""
    V=body['v']; Q=body['q']; B=list(body['bones']); W=body['W']; dom=np.array(B)[W.argmax(1)]
    hand=np.char.startswith(dom,'hand'); foot=np.char.startswith(dom,'foot')|np.char.startswith(dom,'toe'); z=V[:,2]
    face=(z>1.565)
    leg=np.char.startswith(dom,'shin')&(z<.47)&(z>.085); up=(z>.955)&~hand&~face&~np.char.startswith(dom,'thigh')
    ax_=np.abs(V[:,0]); up&=~np.char.startswith(dom,'forearm')&~(np.char.startswith(dom,'upperarm')&(z<1.235)); up&=z<1.492+.45*np.clip(V[:,1]+.03,0,.08); k=up
    q=Q[k[Q].all(1)]; use=np.unique(q); mp=np.full(len(V),-1); mp[use]=np.arange(len(use)); q=mp[q]
    N=body['n']; x=V[use]+N[use]*np.where(np.char.startswith(dom[use],'upperarm'),-.0012,.004)[:,None]; 
    # one linear subdivision
    e=np.concatenate([q[:,[0,1]],q[:,[1,2]],q[:,[2,3]],q[:,[3,0]]]); es=np.sort(e,1); un,inv=np.unique(es,axis=0,return_inverse=True); inv=inv.ravel(); n0=len(x); ne=len(un); nq=len(q)
    x=np.concatenate([x,x[un].mean(1),x[q].mean(1)]); em=(inv+n0).reshape(4,nq).T; fc=np.arange(nq)+n0+ne
    qs=np.concatenate([np.stack([q[:,i],em[:,i],fc,em[:,(i+3)%4]],1) for i in range(4)])
    e=np.concatenate([qs[:,[0,1]],qs[:,[1,2]],qs[:,[2,3]],qs[:,[3,0]]]); es=np.sort(e,1); st,cnt=np.unique(es,axis=0,return_counts=True)
    sh=np.concatenate([qs[:,[0,2]],qs[:,[1,3]]])
    # bend: opposite vertices over an edge, along the grid
    from collections import defaultdict
    f=np.concatenate([np.stack([qs[:,i],qs[:,(i+1)%4],qs[:,(i+3)%4]],1) for i in range(4)]) # corner,next,prev
    a=np.lexsort((np.sort(e,1)[:,1],np.sort(e,1)[:,0])); E=np.sort(e,1)[a]; opp=np.concatenate([qs[:,[3,2]],qs[:,[0,3]],qs[:,[1,0]],qs[:,[2,1]]]) # neighbours of edge ends on the far side
    flip=(e[:,0]>e[:,1]); opp[flip]=opp[flip][:,::-1]; opp=opp[a]; same=(E[1:]==E[:-1]).all(1); i=np.where(same)[0]; be=np.concatenate([np.stack([opp[i,0],opp[i+1,0]],1),np.stack([opp[i,1],opp[i+1,1]],1)]); be=np.unique(np.sort(be,1),axis=0)
    p=Piece(); p.x=x; p.quads=qs; p.cons=dict(st=st,sh=sh,be=be,b4=np.zeros((0,2),int),lr=np.zeros((0,2),int))
    # scale: loose sleeves, more length on arms and calves
    def L(c,s): return np.linalg.norm(x[c[:,0]]-x[c[:,1]],axis=1)*s
    bn=np.array(B); d2=np.concatenate([dom[use],dom[use][un[:,0]],dom[use][q[:,0]]]); arm=np.char.startswith(d2,'upperarm')|np.char.startswith(d2,'forearm'); lg=np.char.startswith(d2,'shin')
    s=np.where(arm,1.0,1.03); p.rl={k:L(c,(s[c[:,0]]+s[c[:,1]])/2) for k,c in p.cons.items()}
    p.x=x+r_n(len(x),seed)*.0006
    wa_=W[use][:,[i for i,b in enumerate(B) if b.startswith('upperarm') or b.startswith('clav')]].sum(1); wa_=np.concatenate([wa_,wa_[un].mean(1),wa_[q].mean(1)]); b=st[cnt==1]; p.pin=np.unique(np.concatenate([b.ravel(),np.where(wa_>.3)[0]])); p.pinbone=None; p.layer=-1; p.name='robe'
    # cylindrical uv in metres
    c=np.zeros((len(x),2)); 
    c[:,1]=x[:,2]; 
    ax=np.where(arm,np.sign(x[:,0])*np.interp(x[:,2],[.92,1.13,1.41],[.385,.305,.185]),np.where(lg,np.sign(x[:,0])*.155,0)); cy=np.where(lg,.03,0)
    an=np.arctan2(x[:,1]-cy,x[:,0]-ax); rr=np.where(arm,.05,np.where(lg,.06,.15)); c[:,0]=an*rr+ax*3; p.uv=c; qv=c[p.quads]
    # seam fix
    per=2*np.pi*rr[p.quads[:,0]]; df=qv[:,:,0]-qv[:,:1,0]; qv[:,:,0]-=np.where(df>per[:,None]/2,per[:,None],0)-np.where(df<-per[:,None]/2,per[:,None],0); p.quv=qv
    return p
def r_n(n,s): return R(s).normal(size=(n,3))

def collar(body,seed):
    """crossed kimono collar: two folded bands from the back of the neck, left over right on the chest"""
    V=body['v']; m=(np.abs(V[:,0])<.17)&(V[:,2]>1.28)&(V[:,2]<1.56); Vb=V[m]; ax=np.array([0,.0]); th=np.arctan2(Vb[:,0],Vb[:,1]-ax[1]); rad=np.hypot(Vb[:,0],Vb[:,1]-ax[1]); tr=cKDTree(np.stack([th*.08,Vb[:,2]],1))
    def rb(t,z):
        t=(t+np.pi)%(2*np.pi)-np.pi; d,i=tr.query(np.stack([t.ravel()*.08,z.ravel()],1),k=10); w=1/(d+.003); return ((rad[i]*w).sum(1)/w.sum(1)).reshape(t.shape)
    X=[];UV=[];Q=[];n=0; nu,nw=170,18; u=np.linspace(0,1,nu)
    for k,s in enumerate((1,-1)):
        t=s*u*np.radians(180+34); a=np.abs(t); zt=np.interp(a,np.radians([0,60,110,150,180,214]),[1.525,1.512,1.488,1.448,1.405,1.345]); zt=np.convolve(np.pad(zt,12,'edge'),np.ones(25)/25,'valid')
        # folded cross-section: outer face down->up, rolled edge, inner face
        w=np.linspace(0,1,nw); h=np.where(w<.62,w/.62,np.where(w<.74,1,1-(w-.74)/.26*.55)); o=np.where(w<.62,.0085,np.where(w<.74,.0085-.006*(w-.62)/.12,.0025)); roll=np.where((w>.56)&(w<.78),.0018*np.sin((w-.56)/.22*np.pi),0)
        T,H=np.meshgrid(t,h,indexing='ij'); Z=zt[:,None]-.046*(1-H)+roll[None]; wr=.0011*smooth_noise(u*6+k*3.3,seed+k,9)[:,None]+.0009*smooth_noise(u*9+k,seed+5+k,21)[:,None]*np.sin(H*3)
        over=(.0055 if s>0 else 0.)*np.clip((np.abs(T)-np.radians(120))/np.radians(40),0,1); r=rb(T,Z)+o[None]+.002+over+wr+.004*(1-H)*0
        r=(r+np.roll(r,1,0)+np.roll(r,-1,0))/3 if False else r
        X.append(np.stack([r*np.sin(T),ax[1]+r*np.cos(T),Z],-1).reshape(-1,3)); UV.append(np.stack(np.broadcast_arrays(u[:,None]*.42+k,w[None]*.09),-1).reshape(-1,2))
        I=np.arange(nu*nw).reshape(nu,nw)+n; q=np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:],I[1:,:-1]],-1).reshape(-1,4); Q.append(q if s<0 else q[:,::-1]); n+=nu*nw
    p=Piece(); p.x=np.concatenate(X); p.uv=np.concatenate(UV); p.quads=np.concatenate(Q); p.quv=p.uv[p.quads]; e=np.zeros((0,2),int); p.cons={k:e for k in('st','sh','be','b4','lr')}; p.rl={k:np.zeros(0) for k in p.cons}
    p.pin=np.arange(len(p.x)); p.pinbone=None; p.layer=-1; p.name='collar'; return p

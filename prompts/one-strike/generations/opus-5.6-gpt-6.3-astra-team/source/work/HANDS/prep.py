"""geometry of tekko plates, cord paths, mail in numpy -> work/HANDS/parts.npz (plain python: scipy available)"""
import sys,json; sys.path.insert(0,'work/HANDS'); from rig import *
from scipy.spatial import cKDTree; from scipy.ndimage import gaussian_filter, minimum_filter; from scipy.interpolate import CubicSpline
G=dict(np.load('work/HANDS/glove.npz')); rig=Rig(); rest=G['rest']; lab=G['lab']; F=G['f']; o={}
tree=cKDTree(rest); J=rig.J
def vn(v,f):
    n=np.cross(v[f[:,2]]-v[f[:,0]],v[f[:,3]]-v[f[:,1]]); a=np.zeros_like(v)
    for i in range(4): np.add.at(a,f[:,i],n)
    return a/(np.linalg.norm(a,axis=1,keepdims=True)+1e-12)
def surf(v,n,q,k=6):
    d,i=tree.query(q,k); w=1/(d+2e-4)**2; w/=w.sum(-1,keepdims=True); p=(v[i]*w[...,None]).sum(-2); m=(n[i]*w[...,None]).sum(-2); return p,m/np.linalg.norm(m,axis=-1,keepdims=True)
def restring(c,d,e,r,n,a0=0,a1=2*np.pi):
    d=nrm(d); e=nrm(e-d*(e@d)); g=np.cross(d,e); a=np.linspace(a0,a1,n); return c+r*(np.outer(np.cos(a),e)+np.outer(np.sin(a),g))
def plate(V,ex,ey,ez,org,outline,clear,sig,bumps=(),nph=160,nr=30,rim=.0009,edge_ext=0.):
    """V glove points in world; local frame ex across, ez along, ey outward. outline (n,2) closed control points -> front grid (nph,nr,3)"""
    q=(V-org)@np.stack([ex,ey,ez],1); s=.0015; lo=np.array([-.075,-.09]); n=np.array([100,120]); H=np.full(n,-.05)
    i=((q[:,[0,2]]-lo)/s).astype(int); ok=((i>=0)&(i<n)).all(1); np.maximum.at(H,(i[ok,0],i[ok,1]),q[ok,1])
    H=np.maximum(H,-minimum_filter(-H,3)); H=np.maximum(H,-.02); H0=H.copy(); H=-minimum_filter(-H,5); H=gaussian_filter(H,sig/s); H=np.maximum(H,gaussian_filter(H0,1.2)-.0004); H=gaussian_filter(H,2.2)
    c=np.array(outline,float); a=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[c,c[:1]],axis=0),axis=1))]; cs=CubicSpline(a,np.r_[c,c[:1]],bc_type='periodic'); b=cs(np.linspace(0,a[-1],nph,endpoint=False)); ctr=b.mean(0)
    t=np.r_[np.linspace(.03,.90,nr-9),.925,.945,.96,.972,.981,.988,.994,.998,1.]; xy=ctr+(b-ctr)[:,None]*t[None,:,None]
    from scipy.ndimage import map_coordinates
    h=map_coordinates(H,[(xy[...,0]-lo[0])/s-.5,(xy[...,1]-lo[1])/s-.5],order=1,mode='nearest')+clear
    for bx,bz,bh,br in bumps: h+=bh*np.exp(-(((xy[...,0]-bx)**2+(xy[...,1]-bz)**2)/br**2))
    dist=(1-t)[None]*np.linalg.norm(b-ctr,axis=1)[:,None]; h+=rim*np.exp(-((dist-.0012)/.0011)**2)+.0005*np.exp(-((dist-.0048)/.0007)**2)
    P=org+xy[...,:1]*ex+h[...,None]*ey+xy[...,1:]*ez; return P
for k in ('R','L','SAYA_L'):
    mi=G[k+'_mir']; variants=[('',G[k+'_v'],G[k+'_Rm'],G[k+'_T'])]
    j=1
    while f'{k}_k{j}' in G: variants.append((f'_k{j}',G[f'{k}_k{j}'],G[f'{k}_Rm{j}'],G[f'{k}_T{j}'])); j+=1
    for sfx,v,Rm,T in variants:
        vv=v*mi; f=F; n=vn(vv,f); K=k+sfx
        R0=Rm[0]; T0=T[0]; w=lambda p:R0@np.asarray(p,float)+T0
        hand=(lab==24)|np.isin(lab,[19,18,17,13,22,23]); hand&=rest[:,2]<.012
        # ---- main plate: over the metacarpals and just past the knuckles
        ex,ey,ez=R0@[1.,0,0],R0@[0,-1.,0],R0@[0,0,1.]
        ol=np.array([[.004,-.004],[.018,-.006],[.0275,-.018],[.0335,-.040],[.0395,-.066],[.0425,-.086],[.0395,-.1005],[.0300,-.1045],[.0205,-.1015],[.0105,-.1055],[.0000,-.1040],[-.0105,-.1080],[-.0205,-.1045],[-.0305,-.1020],[-.0385,-.0940],[-.0385,-.078],[-.0335,-.055],[-.0290,-.034],[-.0250,-.016],[-.0140,-.006]])
        dors=hand&(np.isin(lab,[24,19,18,17,13]))&~((rest[:,0]>.034)&(rest[:,2]>-.075))
        bumps=[(J[q][0][0],J[q][0][2]-.002,b,.0088) for q,b in (('index',.0024),('middle',.0028),('ring',.0024),('pinky',.0022))]+[(.002,-.045,.0016,.022)]
        o[K+'_plate']=plate(vv[dors],ex,ey,ez,T0,ol,.0026,.0075,bumps)*mi
        # ---- thumb plate, rigid to the proximal phalanx
        b=5; d=nrm(Rm[b]@nrm(J['thumb'][2]-J['thumb'][1])); pal=Rm[b]@np.cross(rig.ax['thumb'][1],nrm(J['thumb'][2]-J['thumb'][1])); ey=nrm(-(pal-d*(pal@d))); ez=-d; ex=np.cross(ey,ez); org=Rm[b]@J['thumb'][1]+T[b]
        ol=np.array([[0,.0130],[.0075,.0112],[.0112,.0050],[.0118,-.006],[.0105,-.0185],[.0055,-.0245],[0,-.0262],[-.0055,-.0245],[-.0105,-.0185],[-.0118,-.006],[-.0112,.0050],[-.0075,.0112]])
        tv=np.isin(lab,[23,22])|((lab==24)&(np.linalg.norm(rest-J['thumb'][1],axis=1)<.03)); o[K+'_tplate']=plate(vv[tv],ex,ey,ez,org,ol,.0020,.004,[(0,-.0005,.0012,.007)],nph=110,nr=24)*mi
        # ---- cords
        def loop(fi,j0,t,r,cr,n_=40):
            a,b_=J[fi][j0],J[fi][j0+1]; c=a+(b_-a)*t; dd=nrm(b_-a); pd=np.cross(rig.ax[fi][j0],dd); q=restring(c,dd,-pd,r,n_,.35,2*np.pi-.35); p,m=surf(vv,n,q); return p+m*cr,m
        P=o[K+'_plate']*mi; nph=len(P); front=P[np.argmin(np.linalg.norm(P[:,-6]-(Rm[7+3]@(J['middle'][0]+[0,0,-.012])+T[10]),axis=1)),-7]
        p,m=loop('middle',0,.50,.0125,.0013); up=nrm(R0@[0,-1.,0]); hl=front+up*.0024; hb=front-up*.0040; ce=R0@[1.,0,0]; ce=ce if (p[0]-p[-1])@ce>0 else -ce
        s1=[p[0],(p[0]*.55+front*.45)+up*.0035+ce*.0022,hl+ce*.0030,front+ce*.0034-up*.0002,hb+ce*.0034]; s2=[p[-1],(p[-1]*.55+front*.45)+up*.0035-ce*.0022,hl-ce*.0030,front-ce*.0034-up*.0002,hb-ce*.0034]
        o[K+'_cord0']=np.concatenate([np.array(s1)[::-1],p[1:-1],np.array(s2)])*mi
        q,m=loop('thumb',1,.40,.0122,.0012); tP=o[K+'_tplate']*mi; tc=tP[:,0].mean(0)-ey*.0034; q=np.concatenate([[tc*.35+q[0]*.65],q,[tc*.35+q[-1]*.65]]); o[K+'_cord1']=q*mi
        # wrist tie: two turns, in rest space round the wrist
        a=np.linspace(0,4*np.pi,150); c=np.array([.0010,.0015,-.002]); q=c+np.stack([.034*np.cos(a),.026*np.sin(a),.0030*np.linspace(-1,1,150)],1); p,m=surf(vv,n,q); o[K+'_cord2']=(p+m*.0034)*mi
        # ---- mail on the wrist, between the plate and the sleeve, 300 degrees
        rows,cols=5,40; pc=[]; pn=[]
        for r_ in range(rows):
            a=np.linspace(-np.pi*.92,np.pi*.92,cols)-np.pi/2+(r_%2)*0; q=np.stack([.001+.034*np.cos(a),.0015+.027*np.sin(a),0*a+.0165-r_*.0062],1); p,m=surf(vv,n,q); pc.append(p+m*.0022); pn.append(m)
        pc,pn=np.array(pc),np.array(pn); o[K+'_mailp']=pc*mi; o[K+'_mailn']=pn*mi
from scipy.ndimage import gaussian_filter1d
for k_ in o:
    if '_cord' in k_:
        p=o[k_]; d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; q=np.linspace(0,d[-1],int(d[-1]/.0008)); r=np.stack([np.interp(q,d,p[:,i]) for i in range(3)],1); o[k_]=gaussian_filter1d(r,2.6,axis=0,mode='nearest')[::2]
np.savez('work/HANDS/parts.npz',**o); print({k:v.shape for k,v in o.items() if k.startswith('R_')})

"""Hand rig in numpy. Right hand template: dorsal -Y, fingers -Z, thumb +X. All metres."""
import numpy as np, scipy.sparse as sp
from scipy.spatial.transform import Rotation as R
from scipy.optimize import least_squares
D=np.load('work/HANDS/tmpl.npz'); SC=0.935; OFF=0.0016
FS=dict(index=(19,16,3),middle=(18,15,4),ring=(17,14,5),pinky=(13,12,11),thumb=(23,22,21)); FN=['index','middle','ring','pinky']
nrm=lambda a:a/np.linalg.norm(a)
class Mesh:
    def __init__(s,L):
        s.v0=D[f'v{L}'].astype(float); s.n0=D[f'n{L}'].astype(float); s.f=D[f'lv{L}'].reshape(-1,4); s.fs=D[f'fs{L}']; s.uv=D[f'uv{L}']; s.nv=len(s.v0)
        e=np.concatenate([s.f[:,[i,(i+1)%4]] for i in range(4)]); e=np.unique(np.sort(e,1),axis=0); s.e=e
        A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(s.nv,s.nv)).tocsr(); s.L=sp.diags(1/np.asarray(A.sum(1)).ravel())@A
        s.lab=np.zeros(s.nv,int); 
        for k in np.unique(s.fs): s.lab[np.unique(s.f[s.fs==k])]=k
        nail=s.lab==10; v=s.v0.copy(); 
        w=nail.astype(float); 
        for _ in range(3*4**(L-1)): w=s.L@w
        w=np.clip(w*6,0,1)
        for _ in range(3*4**(L-1)): w=s.L@w
        w=w[:,None]                      # smooth nails away: gloves have none
        vs=v.copy()
        for _ in range(14*4**(L-1)): vs=vs*(1-w)+(s.L@vs)*w
        s.v=(vs)*SC+s.n0*(OFF+.0007*w); s.nail=nail
def loopc(m,a,b):
    A=set(m.f[m.fs==a].ravel()); B=set(m.f[m.fs==b].ravel()); return m.v[list(A&B)].mean(0)
class Rig:
    """bones: 0 palm, 1 forearm, 2 meta4, 3 meta5, then thumb cmc,mcp,ip, then 3 per finger"""
    def __init__(s):
        m=s.m1=Mesh(1); s.J={}; s.ax={}; pal=np.array([0,1.,0])
        for f in FN:
            a,b,c=FS[f]; pip=loopc(m,a,b); dip=loopc(m,b,c); tip=m.v[m.lab==c]; 
            web=loopc(m,a,24); r=dict(index=1.72,middle=1.66,ring=1.6,pinky=1.72)[f]; Lm=np.linalg.norm(pip-dip)
            d=nrm(web-pip); mcp=pip+d*Lm*r; mcp[1]+=.001
            tipc=dip+nrm(tip.mean(0)-dip)*Lm*.85
            s.J[f]=np.array([mcp,pip,dip,tipc]); s.ax[f]=[nrm(np.cross(nrm(s.J[f][i+1]-s.J[f][i]),pal)) for i in range(3)]
        mcp=loopc(m,23,22); ip=loopc(m,22,21); tv=m.v[m.lab==21]; tip=ip+nrm(tv.mean(0)-ip)*.028
        cmc=np.array([.024,.010,-.026])*SC
        nl=m.v[m.nail]; nl=nl[np.linalg.norm(nl-tv.mean(0),axis=1)<.02].mean(0); dors=nrm(nl-tv.mean(0)); s.tpal=-dors
        s.J['thumb']=np.array([cmc,mcp,ip,tip]); s.ax['thumb']=[nrm(np.cross(nrm(s.J['thumb'][i+1]-s.J['thumb'][i]),s.tpal)) for i in range(3)]
        s.wr=np.array([.001,.001,.004]); s.nb=4+15; s.bi={'thumb':4,'index':7,'middle':10,'ring':13,'pinky':16}
        s.rad={}
        for f in FS:
            for i,k in enumerate(FS[f]):
                p=m.v[(m.lab==k)]; a,b=s.J[f][i],s.J[f][i+1]; d=nrm(b-a); q=p-a; q=q-np.outer(q@d,d); s.rad[f,i]=np.median(np.linalg.norm(q,axis=1))
    def weights(s,m,blend=.0055):
        W=np.zeros((m.nv,s.nb)); v=m.v; lab=m.lab.copy()
        # palm: metacarpals by lateral position
        x=v[:,0]; z=v[:,2]
        own=np.zeros(m.nv,int)
        t=lambda a,b,y:np.clip((y-a)/(b-a),0,1)
        J=s.J; finger=np.full(m.nv,-1)
        names=['thumb']+FN
        for i,f in enumerate(names):
            for k in FS[f]: finger[lab==k]=i
        nl=np.where(m.nail)[0]
        for i in nl: finger[i]=np.argmin([np.linalg.norm(v[i]-J[f][3]) for f in names])
        for i,f in enumerate(names):
            b=s.bi[f]; idx=np.where(finger==i)[0]
            for q in idx:
                p=v[q]; k=0
                for j in (1,2):
                    d=nrm(nrm(J[f][j]-J[f][j-1])+nrm(J[f][j+1]-J[f][j]))
                    if (p-J[f][j])@d>0: k=j
                own[q]=b+k
        # palm verts in front of MCP planes -> proximal bone
        P=np.where(finger<0)[0]; mc=np.array([J[f][0] for f in FN]); order=np.argsort(mc[:,0])
        for q in P:
            p=v[q]
            if z[q]>s.wr[2]: own[q]=1; continue
            i=np.argmin(np.abs(mc[:,0]+(p[2]-mc[:,2])*np.array([(J[f][1]-J[f][0])[0]/(J[f][1]-J[f][0])[2] for f in FN])-p[0])); f=FN[i]
            d=nrm(J[f][1]-J[f][0])
            own[q]=s.bi[f] if (p-J[f][0])@d>(0.004 if p[1]>0.004 else 0) else (3 if f=='pinky' else 2 if f=='ring' else 0)
        # thumb metacarpal region
            T=J['thumb']; dt=nrm(T[1]-T[0]); h=(p-T[0])@dt; r=np.linalg.norm(p-T[0]-dt*np.clip(h,0,.05))
            if r<.0185 and h>0 and p[0]>.018: own[q]=4
        W[np.arange(m.nv),own]=1
        el=np.linalg.norm(v[m.e[:,0]]-v[m.e[:,1]],axis=1).mean(); n=int((blend/el)**2*2)+1
        for _ in range(n): W=.5*W+.5*(m.L@W)
        # palm-side joints (palm<->meta, thumb cmc, wrist) blend wider
        Wp=W.copy(); 
        for _ in range(int((.012/el)**2*2)): Wp=.5*Wp+.5*(m.L@Wp)
        k=(finger<0)*1.0
        for _ in range(n): k=m.L@k
        k=k[:,None]*np.clip((np.linalg.norm(v[:,None]-mc[None],axis=2).min(1)-.012)/.012,0,1)[:,None]
        W=W*(1-k)+Wp*k; W[W<1e-3]=0; return W/W.sum(1,keepdims=True)
    # p: root rotvec3, trans3, [meta4,meta5], thumb: cmc rot3, mcp, ip ; finger: flex mcp, abd, pip, dip ; wrist rot3 (fixed)
    def fk(s,p,base,wrist=np.zeros(3)):
        J=s.J; Rm=np.zeros((s.nb,3,3)); T=np.zeros((s.nb,3))
        def put(b,Rr,piv,par=None):
            t=piv-Rr@piv
            if par is not None: T[b]=Rm[par]@t+T[par]; Rm[b]=Rm[par]@Rr
            else: Rm[b]=Rr; T[b]=t
        r=lambda a,t:R.from_rotvec(np.asarray(a)*t).as_matrix()
        Rm[0]=np.eye(3); put(1,R.from_rotvec(wrist).as_matrix(),s.wr,0)
        put(2,r([1,0,0],p[6]),np.array([-.004,0,-.02]),0); put(3,r(nrm(np.array([1,0,.35])),p[7]),np.array([-.018,0,-.02]),0)
        put(4,R.from_rotvec(p[8:11]).as_matrix(),J['thumb'][0],0); put(5,r(s.ax['thumb'][1],p[11]),J['thumb'][1],4); put(6,r(s.ax['thumb'][2],p[12]),J['thumb'][2],5)
        for i,f in enumerate(FN):
            q=p[13+4*i:17+4*i]; b=s.bi[f]; par={'ring':2,'pinky':3}.get(f,0)
            put(b,r([0,1,0],q[1])@r(s.ax[f][0],q[0]),J[f][0],par); put(b+1,r(s.ax[f][1],q[2]),J[f][1],b); put(b+2,r(s.ax[f][2],q[3]),J[f][2],b+1)
        G=base@R.from_rotvec(p[:3]).as_matrix(); t=p[3:6]
        return np.einsum('ij,bjk->bik',G,Rm),(G@T.T).T+t
    def joints(s,Rm,T):
        o={}
        for f in FS:
            b=s.bi[f]; o[f]=np.array([Rm[b+min(i,2)]@s.J[f][i]+T[b+min(i,2)] for i in range(4)])
        o['wrist']=Rm[0]@s.wr+T[0]; o['fore']=Rm[1]@(s.wr+[0,0,.08])+T[1]; return o
def lbs(v,W,Rm,T): 
    M=np.einsum('vb,bij->vij',W,Rm); return np.einsum('vij,vj->vi',M,v)+W@T
def dqs(v,W,Rm,T):
    q=R.from_matrix(Rm).as_quat(); q=q[:,[3,0,1,2]]
    # align signs along hierarchy to bone 0
    q[(q@q[0])<0]*=-1
    par={1:0,2:0,3:0,4:0,5:4,6:5,7:0,8:7,9:8,10:0,11:10,12:11,13:2,14:13,15:14,16:3,17:16,18:17}
    for b in range(1,len(q)):
        if q[b]@q[par[b]]<0: q[b]*=-1
    t=T; w,x,y,z=q.T; tx,ty,tz=t.T
    d=.5*np.stack([-tx*x-ty*y-tz*z, tx*w+ty*z-tz*y, -tx*z+ty*w+tz*x, tx*y-ty*x+tz*w],1)
    Q=W@q; E=W@d; n=np.linalg.norm(Q,axis=1,keepdims=True); Q/=n; E/=n
    w=Q[:,:1]; u=Q[:,1:]; w2=E[:,:1]; u2=E[:,1:]
    rv=v+2*np.cross(u,np.cross(u,v)+w*v); return rv+2*(w*u2-w2*u+np.cross(u,u2))
GA,GB,GN=.012,.015,2.25     # grip half axes: x, y (edge dir)
def sdf_grip(p,a=GA,b=GB,n=GN):
    X=np.abs(p[...,0])/a+1e-9; Y=np.abs(p[...,1])/b+1e-9; h=(X**n+Y**n); f=h**(1/n)
    gx=f**(1-n)*X**(n-1)/a; gy=f**(1-n)*Y**(n-1)/b; return (f-1)/np.sqrt(gx*gx+gy*gy)
def segdist(a0,a1,b0,b1):
    d1=a1-a0; d2=b1-b0; r=a0-b0; a=d1@d1; e=d2@d2; f=d2@r; c=d1@r; b=d1@d2; den=a*e-b*b
    s=np.clip((b*f-c*e)/max(den,1e-12),0,1); t=(b*s+f)/e
    if t<0: t=0; s=np.clip(-c/a,0,1)
    elif t>1: t=1; s=np.clip((b-c)/a,0,1)
    return np.linalg.norm(a0+d1*s-b0-d2*t)

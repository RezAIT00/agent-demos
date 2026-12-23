"""Agent 4: real stones and bricks as geometry. masonry(surface, L, H, ...) returns (verts, quads, rnd): every stone is a pillowed block with its own size, tilt and shade.
surface(s, z, d) -> xyz, s along the wall, z up, d outward (metres). hole(s0,s1,z0,z1)->bool drops a stone."""
import numpy as np
def masonry(surface,L,H,h=(.16,.34),w=(.25,.75),gap=.018,depth=.16,bulge=.035,jit=.5,seed=0,hole=None,z0=0.,rough=.02,closed=False,res=3,proud=.05):
    r=np.random.default_rng(seed);S=[];z=z0
    while z<z0+H-1e-3:
        c=min(r.uniform(*h),z0+H-z);c=H+z0-z if H+z0-z-c<h[0]*.5 else c;s=-r.uniform(0,w[1]) if not closed else 0.
        ws=r.uniform(w[0],w[1],int(L/w[0])+4)
        for q in ws:
            a,b=max(s,0),min(s+q,L)
            if L-b<w[0]*.6: b=L
            if b-a>.05 and not(hole and hole(a,b,z,z+c)): S.append((a,b,z,z+c))
            s+=q
            if b>=L: break
        z+=c
    S=np.array(S);n=len(S);g=gap/2;k=res;t=np.linspace(0,1,k);U,V=np.meshgrid(t,t,indexing='ij');cs=[(U,V)]
    # front grid k x k pillowed, plus a skirt ring going back into the wall
    a,b,c,d=S[:,0]+g,S[:,1]-g,S[:,2]+g,S[:,3]-g;pj=r.normal(0,rough,(n,k,k));pj2=r.normal(0,rough*.6,(n,k,k));pr=r.uniform(-.2,1,n)**2*proud;tl=r.normal(0,rough*1.4,(n,2))
    ss=a[:,None,None]+(b-a)[:,None,None]*U[None]+pj2*(jit);zz=c[:,None,None]+(d-c)[:,None,None]*V[None]+pj*(jit)
    pil=(1-np.abs(2*U-1)**3)*(1-np.abs(2*V-1)**3);dd=pil[None]*bulge+pj*.7+pr[:,None,None]+tl[:,0,None,None]*(U-.5)[None]*2+tl[:,1,None,None]*(V-.5)[None]*2
    ring=[(i,0) for i in range(k)]+[(k-1,j) for j in range(1,k)]+[(i,k-1) for i in range(k-2,-1,-1)]+[(0,j) for j in range(k-2,0,-1)];ri=np.array([i*k+j for i,j in ring]);m=len(ri)
    sR,zR=ss.reshape(n,-1)[:,ri],zz.reshape(n,-1)[:,ri];s_=np.c_[ss.reshape(n,-1),sR];z_=np.c_[zz.reshape(n,-1),zR];d_=np.c_[dd.reshape(n,-1),np.full((n,m),-depth)]
    P=np.stack(surface(s_.ravel(),z_.ravel(),d_.ravel()),-1);per=k*k+m;ix=np.arange(k*k).reshape(k,k)
    q=np.stack([ix[:-1,:-1],ix[1:,:-1],ix[1:,1:],ix[:-1,1:]],-1).reshape(-1,4);sk=np.array([[ri[i],k*k+i,k*k+(i+1)%m,ri[(i+1)%m]] for i in range(m)])
    Q=np.r_[q,sk];Q=(Q[None]+np.arange(n)[:,None,None]*per).reshape(-1,4);return P,Q,np.repeat(r.random(n),per)
def add(B,P,Q,rnd,mat=0,flip=False,smooth=True): return B.add(P,quads=Q[:,::-1] if flip else Q,mat=mat,smooth=smooth,rnd=rnd,uv=np.zeros((len(P),2)))

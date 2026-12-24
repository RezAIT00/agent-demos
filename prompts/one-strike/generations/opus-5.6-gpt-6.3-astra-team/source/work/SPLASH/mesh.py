"""Particles -> smooth thin-sheet mesh (Yu & Turk anisotropic kernels, tiled marching cubes on the GPU).
mesh.py indir outdir --vox .001 --frames 0-40 [--part i/n]   writes outdir/mNNN.ply (binary, pos + velocity)"""
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
import warp as wp,warp.geometry,numpy as np,argparse,json,os,time
ap=argparse.ArgumentParser();A=ap.add_argument;A('src');A('dst');A('--vox',type=float,default=.001);A('--frames',default='');A('--part',default='0/1');A('--iso',type=float,default=.30);A('--rs',type=float,default=1.0);A('--taubin',type=int,default=6);A('--pre',type=int,default=2);A('--fade',default='');A('--lam',type=float,default=.9)
a=ap.parse_args();wp.config.quiet=True;wp.init();wp.set_device('cuda:0');D='cuda:0';info=json.load(open(a.src+'/info.json'));dx=info['dx'];ar=info['args'];os.makedirs(a.dst,exist_ok=True)
n=len(info['poses']);fr=range(n)
if a.frames: 
    fr=[]
    for t in a.frames.split(','): 
        l,_,h=t.partition('-'); fr+=range(int(l),int(h or l)+1)
i,k=map(int,a.part.split('/'));fr=list(fr)[i::k]
SGN=-1.;R=3.0*dx; vox=a.vox; NT=160; SUP=2.0*dx*a.rs
@wp.kernel
def aniso(g:wp.uint64,x:wp.array(dtype=wp.vec3),R:float,lam:float,h:float,xo:wp.array(dtype=wp.vec3),G:wp.array(dtype=wp.mat33),dt:wp.array(dtype=float),rad:wp.array(dtype=float),mu:wp.array(dtype=float),cmin:float):
    i=wp.hash_grid_point_id(g,wp.tid());p=x[i];W=float(0.0);m=wp.vec3(0.0,0.0,0.0);n=int(0)
    for j in wp.hash_grid_query(g,p,R):
        l=wp.length(x[j]-p)
        if l<R: q=l/R;w=1.0-q*q*q;W+=w;m+=x[j]*w;n+=1
    m=m/W;C=wp.mat33(0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0)
    for j in wp.hash_grid_query(g,p,R):
        d=x[j]-m;l=wp.length(x[j]-p)
        if l<R: q=l/R;w=1.0-q*q*q;C+=wp.outer(d,d)*w
    C=C*(1.0/W);xo[i]=p*(1.0-lam)+m*lam
    if n<7:
        G[i]=wp.identity(n=3,dtype=float)*(1.0/(h*0.62)); sm=wp.pow(wp.max(mu[i],0.02),0.33333); G[i]=wp.identity(n=3,dtype=float)*(1.0/(h*0.62*sm)); dt[i]=1.0/mu[i]; rad[i]=h*0.62*sm; xo[i]=p*0.5+m*0.5
        return
    U=wp.mat33();sg=wp.vec3();Vv=wp.mat33();wp.svd3(C,U,sg,Vv)
    a=wp.sqrt(wp.max(sg[0],1e-14));kr=0.28
    b=wp.max(wp.sqrt(wp.max(sg[1],0.0)),a*kr);c=wp.max(wp.sqrt(wp.max(sg[2],0.0)),a*kr)
    k=wp.pow(a*b*c,1.0/3.0); a=wp.clamp(a/k,0.5,1.45);b=wp.clamp(b/k,0.5,1.45);c=wp.clamp(c/k,0.42,1.45)
    c0=c; c=wp.max(c*mu[i],wp.min(c,cmin)); gain=(c/c0)/mu[i]
    S=wp.mat33(1.0/a,0.0,0.0,0.0,1.0/b,0.0,0.0,0.0,1.0/c)
    G[i]=U@S@wp.transpose(U)*(1.0/h);dt[i]=gain/(a*b*c);rad[i]=h*wp.max(a,wp.max(b,c))
@wp.kernel
def presm(g:wp.uint64,x:wp.array(dtype=wp.vec3),R:float,xo:wp.array(dtype=wp.vec3)):
    i=wp.hash_grid_point_id(g,wp.tid());p=x[i];W=float(0.0);m=wp.vec3(0.0,0.0,0.0);n=int(0);C=wp.mat33(0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0)
    if p[2]<0.002: 
        xo[i]=p
        return
    for j in wp.hash_grid_query(g,p,R):
        l=wp.length(x[j]-p)
        if l<R: w=1.0-(l/R)*(l/R);W+=w;m+=x[j]*w;n+=1
    m=m/W
    if n<10:
        xo[i]=p
        return
    for j in wp.hash_grid_query(g,p,R):
        d=x[j]-m
        if wp.length(x[j]-p)<R: C+=wp.outer(d,d)
    U=wp.mat33();s=wp.vec3();Vv=wp.mat33();wp.svd3(C,U,s,Vv);nn=wp.vec3(U[0,2],U[1,2],U[2,2]);k=1.0-wp.smoothstep(0.15,0.5,s[2]/wp.max(s[1],1e-12))   # film: move only across the sheet
    xo[i]=p+nn*(wp.dot(m-p,nn)*k*0.9)
@wp.kernel
def splat(ids:wp.array(dtype=int),x:wp.array(dtype=wp.vec3),G:wp.array(dtype=wp.mat33),dt:wp.array(dtype=float),rad:wp.array(dtype=float),mu:wp.array(dtype=float),o:wp.vec3,vox:float,n:int,k:float,F:wp.array3d(dtype=float)):
    i=ids[wp.tid()];p=(x[i]-o)/vox;r=rad[i]/vox;g=G[i]*vox
    a0=wp.max(int(wp.ceil(p[0]-r)),0);a1=wp.min(int(wp.floor(p[0]+r)),n-1);b0=wp.max(int(wp.ceil(p[1]-r)),0);b1=wp.min(int(wp.floor(p[1]+r)),n-1);c0=wp.max(int(wp.ceil(p[2]-r)),0);c1=wp.min(int(wp.floor(p[2]+r)),n-1)
    for u in range(a0,a1+1):
        for v in range(b0,b1+1):
            for w in range(c0,c1+1):
                q=g@(wp.vec3(float(u),float(v),float(w))-p);l=wp.dot(q,q)
                if l<1.0: e=1.0-l;wp.atomic_add(F,u,v,w,k*mu[i]*dt[i]*e*e*e)
@wp.kernel
def interp(g:wp.uint64,q:wp.array(dtype=wp.vec3),x:wp.array(dtype=wp.vec3),v:wp.array(dtype=wp.vec3),R:float,o:wp.array(dtype=wp.vec3)):
    p=q[wp.tid()];W=float(1e-9);s=wp.vec3(0.0,0.0,0.0)
    for j in wp.hash_grid_query(g,p,R):
        l=wp.length(x[j]-p)
        if l<R: w=(1.0-l/R)*(1.0-l/R);W+=w;s+=v[j]*w
    o[wp.tid()]=s/W
@wp.kernel
def lap(off:wp.array(dtype=int),nb:wp.array(dtype=int),x:wp.array(dtype=wp.vec3),l:float,y:wp.array(dtype=wp.vec3)):
    i=wp.tid();a=off[i];b=off[i+1];m=wp.vec3(0.0,0.0,0.0)
    for k in range(a,b): m+=x[nb[k]]
    y[i]=x[i]+(m/float(wp.max(b-a,1))-x[i])*l
def ply(path,v,f,vel):
    d=np.empty(len(v),dtype=[('p','<f4',3),('v','<f4',3)]);d['p']=v;d['v']=vel;g=np.empty(len(f),dtype=[('n','u1'),('i','<i4',3)]);g['n']=3;g['i']=f
    with open(path+'.tmp','wb') as o:
        o.write((f'ply\nformat binary_little_endian 1.0\nelement vertex {len(v)}\nproperty float x\nproperty float y\nproperty float z\nproperty float vx\nproperty float vy\nproperty float vz\nelement face {len(f)}\nproperty list uchar int vertex_indices\nend_header\n').encode());o.write(d.tobytes());o.write(g.tobytes())
    os.replace(path+'.tmp',path)
grid=wp.HashGrid(256,256,128,device=D);mc=wp.geometry.IsoSurfaceMarchingCubes(NT,NT,NT,wp.vec3(0.,0.,0.),wp.vec3(NT-1.,NT-1.,NT-1.))
F=wp.zeros((NT,NT,NT),dtype=float,device=D);kn=dx**3*315/(64*np.pi)/SUP**3
for fn in fr:
    t0=time.time();z=np.load(f'{a.src}/p{fn:03d}.npz');X=z['x'].astype(np.float32);Ve=z['v'].astype(np.float32);N=len(X);mu=wp.array(z['mu'].astype(np.float32) if 'mu' in z else np.ones(N,np.float32),dtype=float,device=D)
    x=wp.array(X,dtype=wp.vec3,device=D);ve=wp.array(Ve,dtype=wp.vec3,device=D);xo=wp.empty_like(x);G=wp.empty(N,dtype=wp.mat33,device=D);dt=wp.empty(N,dtype=float,device=D);rad=wp.empty(N,dtype=float,device=D)
    
    grid.build(x,R)
    for _ in range(a.pre): wp.launch(presm,N,[grid.id,x,R,xo],device=D);wp.copy(x,xo);grid.build(x,R)
    wp.launch(aniso,N,[grid.id,x,R,a.lam,SUP,xo,G,dt,rad,mu,1.1*vox/SUP],device=D);Xo=xo.numpy()
    L=(NT-1)*vox;pad=1.5*SUP;lo=Xo.min(0)-pad;c0=np.floor((Xo-pad-lo)/L).astype(int);c1=np.floor((Xo+pad-lo)/L).astype(int)
    keys={}
    for da in (0,1):
        for db in (0,1):
            for dc in (0,1):
                s=np.array([da,db,dc]);c=np.where(s,c1,c0);ok=np.all((s==0)|(c1!=c0),1);idx=np.nonzero(ok)[0];key=c[idx]@np.array([1<<20,1<<10,1]);o=np.argsort(key,kind='stable');key=key[o];idx=idx[o];u,st=np.unique(key,return_index=True)
                for kk,ch in zip(u,np.split(idx,st[1:])): keys.setdefault(int(kk),[]).append(ch)
    VV=[];FF=[];nv=0
    for kk,ch in keys.items():
        c=np.array([kk>>20,(kk>>10)&1023,kk&1023]);ids=np.concatenate(ch).astype(np.int32);o=lo+c*L;F.zero_()
        wp.launch(splat,len(ids),[wp.array(ids,dtype=int,device=D),xo,G,dt,rad,mu,wp.vec3(*o),vox,NT,kn,F],device=D)
        mc.surface(F,a.iso);v=mc.verts.numpy()
        if len(v): VV.append(v+c*(NT-1));FF.append(mc.indices.numpy().reshape(-1,3)+nv);nv+=len(v)
    v=np.concatenate(VV);f=np.concatenate(FF);q=np.round(v*256).astype(np.int64);key=(q[:,0]<<42)|(q[:,1]<<21)|q[:,2];_,ui,inv=np.unique(key,return_index=True,return_inverse=True);v=v[ui]*vox+lo;f=inv[f];f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
    # drop pool floor and side walls
    m=dx*1.6;px,py,dep=ar['px'],ar['py'],ar['depth'];low=v[:,2]<.0045
    mb=4*dx;hx,hy=px-mb,py-mb;bad=(v[:,2]<-dep+m)|(low&((np.abs(v[:,0])>hx)|(np.abs(v[:,1])>hy)))|((v[:,2]<-.004)&((np.abs(v[:,0])>hx-.006)|(np.abs(v[:,1])>hy-.006)))
    json.dump(dict(hx=hx-1.5*vox,hy=hy-1.5*vox),open(a.dst+'/meta.json','w'));f=f[~bad[f].any(1)]
    u,inv=np.unique(f,return_inverse=True);v=v[u];f=inv.reshape(-1,3)
    nc,lb=connected_components(csr_matrix((np.ones(len(f)*2,np.int32),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),shape=(len(v),len(v))),directed=False)
    cnt=np.bincount(lb);cen=np.stack([np.bincount(lb,v[:,k],nc)/cnt for k in range(3)],1);w=v-cen[lb]
    tv=np.einsum('ij,ij->i',w[f[:,0]],np.cross(w[f[:,1]],w[f[:,2]]))/6;vol=np.bincount(lb[f[:,0]],tv,nc)*SGN
    big=np.argmax(cnt);cav=(cnt<20000)&(vol<(.45*dx)**3);cav[big]=False
    if fn==fr[0]: print('  comps',nc,'neg',(vol<0).sum(),'pos',(vol>0).sum(),'mean z neg',cen[vol<0,2].mean(),'pos',cen[vol>0,2].mean())
    f=f[~cav[lb[f[:,0]]]]
    if SGN<0:f=f[:,::-1]
    u,inv=np.unique(f,return_inverse=True);v=v[u];f=inv.reshape(-1,3)
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);e=np.concatenate([e,e[:,::-1]]);e=np.unique(e[:,0]*len(v)+e[:,1]);s,t=e//len(v),e%len(v);off=np.searchsorted(s,np.arange(len(v)+1))
    vv=wp.array(v.astype(np.float32),dtype=wp.vec3,device=D);y=wp.empty_like(vv);O=wp.array(off.astype(np.int32),dtype=int,device=D);T=wp.array(t.astype(np.int32),dtype=int,device=D)
    for _ in range(a.taubin):
        wp.launch(lap,len(v),[O,T,vv,.5,y],device=D);wp.launch(lap,len(v),[O,T,y,-.52,vv],device=D)
    grid.build(x,2.5*dx);vo=wp.empty_like(vv);wp.launch(interp,len(v),[grid.id,vv,x,ve,2.5*dx,vo],device=D)
    V_=vv.numpy();e=np.minimum(hx-np.abs(V_[:,0]),hy-np.abs(V_[:,1]))
    flat=(np.abs(V_[:,2])<.004)&(e<.02)&(e>.008);z0=np.median(V_[flat,2]) if flat.sum()>50 else 0.
    w=np.clip(e/.035,0,1);w=w*w*(3-2*w);k=np.clip((.0075-np.abs(V_[:,2]))/.0035,0,1);V_[:,2]=np.where(e<.035,V_[:,2]*(1-k)+k*((V_[:,2]-z0)*w+.00015),V_[:,2]-z0*k)
    if a.fade:
        f0,f1=map(float,a.fade.split(','));q=np.clip((fn-f0)/(f1-f0),0,1);V_[:,2]=np.where(V_[:,2]<.03,V_[:,2]*(1-q*q*(3-2*q)),V_[:,2])+.0001
    ply(f'{a.dst}/m{fn:03d}.ply',V_,f,vo.numpy());print(fn,f'{len(v)/1e6:.2f}M verts {len(f)/1e6:.2f}M tris {len(keys)} tiles {time.time()-t0:.1f}s',flush=True)

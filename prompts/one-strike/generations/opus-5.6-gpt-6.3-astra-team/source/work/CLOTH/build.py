"""blender: build.py -- A CLASH [--test]   sim npz -> publish/CLOTH_A_CLASH.blend"""
import sys; sys.path.insert(0,'core'); sys.path.insert(0,'work/CLOTH'); from common import *; import numpy as np, mats, extra
def normals(X,Q):
    a=np.cross(X[Q[:,2]]-X[Q[:,0]],X[Q[:,3]]-X[Q[:,1]]); N=np.zeros_like(X); [np.add.at(N,Q[:,i],a) for i in range(4)]; return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
def mk(name,X,Q,uv,mat,keys,c,sub=1):
    me=bpy.data.meshes.new(name); me.vertices.add(X.shape[1]); me.vertices.foreach_set('co',X[list(keys).index(0) if len(X)>1 else 0].astype(np.float32).ravel()); m=len(Q); k=Q.shape[1]
    me.loops.add(m*k); me.loops.foreach_set('vertex_index',Q.astype(np.int32).ravel()); me.polygons.add(m); me.polygons.foreach_set('loop_start',np.arange(m,dtype=np.int32)*k); me.update(calc_edges=True)
    if uv is not None: l=me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv',uv.astype(np.float32).ravel())
    me.polygons.foreach_set('use_smooth',np.ones(m,bool)); me.materials.append(mat); o=bpy.data.objects.new(name,me); c.objects.link(o); o['world']=1; o['wet']='none'
    if len(X)>1:
        for i in range(len(X)): kb=o.shape_key_add(name=f't{keys[i]*1000:.0f}ms',from_mix=False); kb.data.foreach_set('co',X[i].astype(np.float32).ravel()); kb.interpolation='KEY_CARDINAL' if len(X)>3 else 'KEY_LINEAR'
        sk=me.shape_keys; sk.use_relative=False; sk.eval_time=sk.key_blocks[list(keys).index(0)].frame; me['keys_ms']=[float(k*1000) for k in keys]
    if sub: s=o.modifiers.new('sub','SUBSURF'); s.levels=0; s.render_levels=sub; s.boundary_smooth='ALL'; s.uv_smooth='PRESERVE_BOUNDARIES'
    return o
def frays(X,Q,edge,h,seed,grav):
    """loose threads on the torn edges, per key, in the local frame of the edge"""
    r=np.random.default_rng(seed); E={}
    for i in range(4):
        for a,b,q in zip(Q[:,i],Q[:,(i+1)%4],range(len(Q))): E[(min(a,b),max(a,b))]=q
    qi=np.array([E.get((min(a,b),max(a,b)),-1) for a,b in edge]); e=edge[qi>=0]; qi=qi[qi>=0]
    per=3; per=per if len(X)<20 else 1; n=len(e)*per; ei=np.repeat(np.arange(len(e)),per); f=r.random(n); clump=np.sin(ei*.37)+np.sin(ei*.113+1)
    L=np.clip(r.lognormal(np.log(.0045),.65,n)*(1+.5*clump).clip(.25),.001,.03); lg=r.random(n)<.007; L[lg]=r.uniform(.025,.075,lg.sum()); tw=r.normal(0,.55,n); up=r.normal(0,.35,n); cu=r.normal(0,1.1,(n,2)); S=8
    out=[]
    for K in range(len(X)):
        x=X[K]; N=normals(x,Q); A,B=x[e[ei,0]],x[e[ei,1]]; p=A+(B-A)*f[:,None]; cen=x[Q[qi]].mean(1)[ei]; T=B-A; T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9; nn=(N[e[ei,0]]+N[e[ei,1]])/2
        o=p-cen; o-=T*(o*T).sum(1,keepdims=True); o/=np.linalg.norm(o,axis=1,keepdims=True)+1e-9
        d=o+T*tw[:,None]+nn*up[:,None]; d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9; s=np.linspace(0,1,S)[None,:,None]; Lx=L[:,None,None]
        sag=np.clip(L/.03,0,1)[:,None,None]; c=p[:,None]-o[:,None]*.0015+d[:,None]*s*Lx+(T[:,None]*cu[:,None,:1]+nn[:,None]*cu[:,None,1:])*np.sin(s*4.2)*Lx*.30*s+grav[None,None]*s**2*Lx*sag*1.1
        rad=(.00016*(1-.5*s)); a1=T[:,None]; a2=nn[:,None]; rg=np.stack([c+rad*(a1*np.cos(q)+a2*np.sin(q)) for q in (0,2.094,4.189)],2); out.append(rg.reshape(-1,3))
    b=np.arange(n*S*3).reshape(n,S,3); q=np.concatenate([np.stack([b[:,:-1,i],b[:,:-1,(i+1)%3],b[:,1:,(i+1)%3],b[:,1:,i]],-1).reshape(-1,4) for i in range(3)]); return np.array(out),q
def build(F,PO):
    d=np.load(P(f'work/CLOTH/data/sim_{F}_{PO}.npz')); nm=f'CLOTH_{F}_{PO}'; c=coll(nm); M=mats.fighter(F); W=mats.water(); X=d['X'].astype(np.float64); keys=d['keys']; names=[str(x) for x in d['names']]; k0=list(keys).index(0)
    fw=1 if F=='A' else -1; grav=np.array([-fw*.8,0,.05]) if PO=='CLASH' else np.array([0,0,-1.]); off=np.searchsorted(d['pid'],np.arange(len(names)+1)); ed=d['edge']; ob=[]
    for i,n in enumerate(names):
        q=d['Q'][d['QP']==i]-off[i]; qu=d['QUV'][d['QP']==i]
        if n=='robe':     # nothing under the closed front and back plates: the plates bend less than the body
            uv4=np.abs(d['UV'][d['pid']==i][q][:,:,0]); seam=np.ptp(uv4,1)>.06; uu=d['UV'][d['pid']==i][q].mean(1); au=np.abs(uu[:,0]); bk=uu[:,0]>0; kp=~(((au>.105)&(au<.366)&(uu[:,1]<1.335))|((au>.065)&(au<.406)&(uu[:,1]<1.17))|(bk&(au>.085)&(au<.386)&(uu[:,1]<1.30))|(bk&(au>.125)&(au<.346)&(uu[:,1]<1.43)))|seam; q,qu=q[kp],qu[kp]
        x=X[:,off[i]:off[i+1]]; x=x[[k0]] if n in('robe','collar') else x
        ed_=ed[(ed[:,0]>=off[i])&(ed[:,0]<off[i+1])]-off[i]; loose=n[:4] in('tail','sash')
        if loose: x=extra.iron(x,q,ed_); x=extra.curl(x,d['UV'][d['pid']==i],ed_,normals,q,i)
        if n=='robe': x=extra.shrink(x,q,d['UV'][d['pid']==i],normals)[0]; kp=extra.behind(x,q,P(f'work/CLOTH/data/armp_{F}_{PO}.npz'),normals,d['UV'][d['pid']==i]); q,qu=q[kp],qu[kp]; x=x[None]
        ob.append(mk(f'{nm}_{n}',x,q,qu,M[n],keys,c,0 if n=='robe' else 1))
        if loose:
            hx,hq,hu=extra.hem(x,q,d['UV'][d['pid']==i],ed_,normals,.0021 if F=='A' else .0018,i); ob.append(mk(f'{nm}_{n}_hem',hx,hq,hu,M[n],keys,c,0))
        if loose or (n=='trousers' and PO!='STANCE'):
            if loose: b=np.unique(ed_); b=b[d['UV'][d['pid']==i][b,1]>.75*d['UV'][d['pid']==i][:,1].max()]
            else: vv=d['UV'][d['pid']==i][:,1]; b=np.where(vv>vv.max()-.05)[0]
            dx,dq=extra.drips(x,keys,b,{'AFTER':70,'CLASH':90,'STANCE':14}[PO] if loose else 26,i+3,PO,fw); ob.append(mk(f'{nm}_{n}_drip_sash' if F=='B' and loose else f'{nm}_{n}_drip',dx,dq,None,W,keys,c,0))
        e=ed[(ed[:,0]>=off[i])&(ed[:,0]<off[i+1])]-off[i]
        if len(e): fx,fq=frays(x,q,e,float(d['h']),i,grav); ob.append(mk(f'{nm}_{n}_fray',fx,fq,None,M['fray'],keys,c,0))
    if F=='B': v,f,u=extra.knot(dict(np.load(P('work/CLOTH/data/body.npz'))),F,PO); ob.append(mk(f'{nm}_sash_knot',v[None],f,u,M['sash1'],keys,c,0))
    c['keys_ms']=[float(k*1000) for k in keys]; return c,ob
if __name__=='__main__':
    for k in args(): reset(); build(k[0],k[2:]); publish(f'CLOTH_{k}')
